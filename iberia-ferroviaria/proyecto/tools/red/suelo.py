"""Malla de ocupación para los estudios de corredor. Requiere GDAL, SciPy y NumPy.
Ejecutar «python3 tools/red/suelo.py /directorio/de/cache». Solo se distribuye
suelo.bin. Véanse las licencias y las limitaciones en docs/SUELO.md.
"""
import argparse
import concurrent.futures
import gzip
import hashlib
import json
import math
from pathlib import Path
import shutil
import struct
import time
from urllib.request import Request, urlopen

from osgeo import gdal, ogr, osr
import numpy as np
from scipy import ndimage

gdal.UseExceptions()
gdal.SetCacheMax(96 << 20)
ATLAS = Path(__file__).resolve().parents[2] / 'dist/red/atlas'
TILES = [(lat, lon) for lat in [39, 36, 42] for lon in [-6, -3, 0, -9, 3, -12]
         if (lat, lon) not in [(36, 3), (36, -12)]] + [(33, -6), (33, -3), (27, -21), (27, -18), (27, -15)]
USER = 'Iberia-Ferroviaria / cartografía de ocupación (github.com/miguelcoxcaballero/putarenfe)'
ESA = 'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{}_Map.tif'
IGN = 'https://api-features.ign.es/collections/nuc/items?limit=250&offset={}&sortby=enidpob&f=json'
SIDE = 6000
RATIO = 6


def name(lat, lon):
    return f'N{lat:02d}{"W" if lon < 0 else "E"}{abs(lon):03d}'


def download(url, dest, transform=None):
    if dest.exists():
        return dest
    tmp = dest.with_suffix('.partial')
    dest.parent.mkdir(parents=True, exist_ok=True)
    for i in range(5):
        try:
            request = Request(url, headers={'User-Agent': USER, 'Accept-Encoding': 'gzip' if transform else 'identity'})
            with urlopen(request, timeout=160) as response, tmp.open('wb') as out:
                if transform:
                    data = response.read()
                    raw = gzip.decompress(data) if data.startswith(b'\x1f\x8b') else data
                    out.write(transform(json.loads(raw)))
                else:
                    shutil.copyfileobj(response, out, 262144)
                    if response.headers.get('Content-Length') and int(response.headers['Content-Length']) != out.tell():
                        raise ValueError(f'GeoTIFF incompleto {dest}')
            return tmp.replace(dest)
        except Exception:
            if i == 4:
                raise
            time.sleep(2 + i * 2)


def built(cache, lat, lon):
    # 36 píxeles de la clase 50 de WorldCover 2021 v200 por celda de juego.
    tile = name(lat, lon)
    dst = cache / f'{tile}.npy'
    if dst.exists():
        return np.load(dst, mmap_mode='r')
    src = download(ESA.format(tile), cache / f'{tile}.tif')
    raster = gdal.Open(str(src))
    assert raster.RasterXSize == raster.RasterYSize == SIDE * RATIO
    assert np.allclose(raster.GetGeoTransform(), [lon, 1/12000, 0, lat + 3, 0, -1/12000])
    band = raster.GetRasterBand(1)
    result = np.empty((SIDE, SIDE), dtype=np.uint8)
    # Primero horizontal y luego vertical para no acumular 1.300 millones de muestras.
    step = 100
    for y in range(0, SIDE, step):
        area = band.ReadAsArray(0, y * RATIO, SIDE * RATIO, step * RATIO)
        area = (area == 50).reshape(step * RATIO, SIDE, RATIO).sum(axis=2, dtype=np.uint8)
        result[y:y+step] = area.reshape(step, RATIO, SIDE).sum(axis=1, dtype=np.uint8)
    tmp = dst.with_suffix('.partial.npy')
    np.save(tmp, result)
    tmp.replace(dst)
    print(tile, int(result.astype(np.uint64).sum()), flush=True)
    return result


def census(cache):
    # La API del IGN devuelve algunos registros fuera de orden aun con sortby.
    # Se exige la cardinalidad de la edición y la unicidad global de los ID.
    count = 37497

    def get(offset):
        def encode(reply):
            if reply['numberMatched'] != count or len(reply['features']) != min(250, count-offset):
                raise ValueError('Ha cambiado el catálogo de núcleos del IGN')
            rows = json.dumps(reply['features'], ensure_ascii=False, separators=(',', ':')).encode()
            return gzip.compress(rows, compresslevel=3, mtime=0)
        return download(IGN.format(offset), cache/'nuc'/f'{offset}.json.gz', encode)

    groups = {pair: [] for pair in TILES}
    seen = set()
    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        for path in pool.map(get, range(0, count, 250)):
            for f in json.loads(gzip.decompress(path.read_bytes())):
                key = int(f['id'])
                if key in seen:
                    raise ValueError(f'Núcleo IGN repetido {key} en {path}')
                seen.add(key)
                if not f['geometry']:
                    continue
                props = f['properties']
                poly = ogr.CreateGeometryFromJson(json.dumps(f['geometry']))
                x0, x1, y0, y1 = poly.GetEnvelope()
                data = poly.ExportToWkb()
                attached = False
                for lat, lon in TILES:
                    if lon <= x1 and lon + 3 >= x0 and lat <= y1 and lat + 3 >= y0:
                        groups[lat, lon].append((max(0, int(props.get('habitantes') or 0)), data))
                        attached = True
                if not attached:
                    raise ValueError(f'Falta sector para {props["nombre"]} {x0:.3f} {y0:.3f}')
            if len(seen) % 2500 == 0: print(len(seen), "núcleos IGN")
    assert len(seen) == count
    return groups


def limits(polys, lat, lon):
    # La clasificación retiene los núcleos del IGN y pondera los píxeles
    # edificados fuera del núcleo. No identifica fincas.
    mem = ogr.GetDriverByName('Memory').CreateDataSource('')
    projection = osr.SpatialReference()
    projection.ImportFromEPSG(4326)
    projection.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    layer = mem.CreateLayer("nucleos", projection, ogr.wkbUnknown)
    layer.CreateField(ogr.FieldDefn('grado', ogr.OFTInteger))
    for pop, data in sorted(polys, key=lambda x:x[0]):
        obj = ogr.Feature(layer.GetLayerDefn())
        obj.SetGeometry(ogr.CreateGeometryFromWkb(bytes(data)))
        obj.SetField('grado', 1+sum(pop >= v for v in [500,3000,12000,50000,150000,400000,1000000]))
        layer.CreateFeature(obj)
    raster = gdal.GetDriverByName('MEM').Create('', SIDE, SIDE, 1, gdal.GDT_Byte)
    raster.SetProjection(projection.ExportToWkt())
    raster.SetGeoTransform([lon, .0005, 0, lat + 3, 0, -.0005])
    gdal.RasterizeLayer(raster, [1], layer, options=['ATTRIBUTE=grado','ALL_TOUCHED=TRUE'])
    return raster.ReadAsArray()


def encode(surface, rank):
    # Precio de diseño en 15 bandas. En el campo se contabiliza la franja
    # rural base del presupuesto. Vecindad de 9 × 9 para detectar continuidad.
    coverage = ndimage.uniform_filter(surface, size=9, mode='nearest', output=np.float32)
    pixel = np.zeros_like(rank)
    for y in range(0, SIDE, 240):
        sl = slice(y, y+240)
        b, d, p = surface[sl], coverage[sl], rank[sl]
        occupied = (p>0) | ((b>=3) & ((d>=.75) | (b>=12)))
        builtup = np.minimum(7, np.floor(d*.157+b*.052))
        pixel[sl] = np.where(occupied, np.minimum(15, np.maximum(1,p)+builtup), 0)
    blocks = pixel.reshape(500,12,500,12).transpose(0,2,1,3).reshape(-1,144)
    nz = np.flatnonzero(blocks.any(axis=1))
    records = np.empty(nz.size,dtype=[('index','<u4'),('values','u1',72)])
    records['index'] = nz
    data = blocks[nz]
    records['values'] = data[:,0::2] | data[:,1::2] << 4
    return records, np.bincount(pixel.ravel(), minlength=16)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache',type=Path)
    parser.add_argument('--destino',type=Path, default=ATLAS/'suelo.bin')
    args = parser.parse_args()
    groups = census(args.cache)
    totals = np.zeros(16,dtype=np.int64)
    tmp = args.destino.with_suffix('.partial')
    with tmp.open('wb') as out, gzip.GzipFile(fileobj=out,filename='',mode='wb',mtime=0,compresslevel=7) as f:
        f.write(struct.pack('<4sHHI',b'TFSU',1,SIDE,len(TILES)))
        for lat, lon in TILES:
            data = built(args.cache, lat,lon)
            rank = limits(groups[lat,lon],lat,lon)
            records, hist = encode(data,rank)
            totals += hist
            f.write(struct.pack('<hI',lat//3*64+32+lon//3,len(records)))
            f.write(records.tobytes())
            print(name(lat,lon),len(groups[lat,lon]),int((rank>0).sum()),len(records),flush=True)
    tmp.replace(args.destino)
    print(totals, args.destino.stat().st_size, hashlib.sha256(args.destino.read_bytes()).hexdigest())


if __name__ == '__main__':
    main()
