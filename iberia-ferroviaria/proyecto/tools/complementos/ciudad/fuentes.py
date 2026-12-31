#!/usr/bin/env python3
"""Descarga con caché de los datos abiertos de la maqueta de ciudad.

  python3 fuentes.py catastro [codigo …]   volúmenes de edificio (INSPIRE BU.BuildingPart)
  python3 fuentes.py usos     [codigo …]   edificios con su uso (INSPIRE BU.Building)
  python3 fuentes.py foral    [codigo …]   lo mismo en Bizkaia, Gipuzkoa, Álava y Navarra
  python3 fuentes.py osm      [codigo …]   OpenStreetMap por Overpass

Una petición a la vez por servidor, con pausas. Todo queda en /home/user/cache
(o en CACHE_CIUDAD) y no se repite si ya está. Sin códigos, todas las estaciones.
"""
import gzip, json, math, os, re, sys, time, urllib.parse, urllib.request
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parents[1] / 'planos'))
from catalog import STATIONS  # noqa: E402

CACHE = Path(os.environ.get('CACHE_CIUDAD', '/home/user/cache'))
UA = {'User-Agent': 'Mozilla/5.0 (compatible; cliente-cartografia/1.0)'}
MARGEN = 850          # m: algo más que el radio útil, por si el plano desplaza el centro

# Segunda estación (o tercera) de las ciudades en que queda lejos de la principal.
SEGUNDAS = '''17000 79400 65000 10000 18002 78805 71500 79309 70807 51100 12100 70200 10500
02003 22308 62103 15218 66202 30110'''.split()
# Estaciones pegadas a otra: comparten fichero.
VECINAS = {'18000': '60000', '54500': '54413', '05451': '13200', '05951': '61307'}
FORAL = {'bil': 'bizkaia', 'don': 'gipuzkoa', 'iru': 'gipuzkoa', 'vit': 'araba', 'pam': 'navarra'}

ORDEN = 'mad bcn vlc sev zar mal bil ali cor vll san don gra ovi leo tol cad gir tar vig aco scq'.split()

def estaciones():
    """Principal de cada ciudad y segundas lejanas, con las ciudades más vistas delante."""
    prin = [c for c, s in STATIONS.items() if s['priority'] == 0]
    peso = lambda c: ORDEN.index(STATIONS[c]['city']) if STATIONS[c]['city'] in ORDEN else 99
    return sorted(prin + SEGUNDAS, key=lambda c: (peso(c), STATIONS[c]['priority']))

def pedir(url, datos=None, espera=5, intentos=9, limite=280, cabeceras=None, fija=False):
    for i in range(intentos):
        try:
            r = urllib.request.urlopen(urllib.request.Request(url, datos, {**UA, **(cabeceras or {})}), timeout=limite)
            return r.read()
        except urllib.error.HTTPError as e:
            cuerpo = e.read()
            if e.code == 302 and cuerpo: return cuerpo      # el Catastro contesta así algunas respuestas buenas
            fallo = 'HTTP %d' % e.code
            if e.code in (400, 404): raise
        except Exception as e:
            fallo = str(e)[:80]
        t = espera if fija and i < 12 else min(90, espera * (i + 1))
        if not fija or i % 6 == 5: print('   ·', fallo, '· intento', i + 1, flush=True)
        time.sleep(t)
    raise RuntimeError('sin respuesta: ' + url[:120])

def guarda(f, b):
    f.parent.mkdir(parents=True, exist_ok=True)
    t = f.with_suffix('.tmp'); t.write_bytes(gzip.compress(b, 6)); t.replace(f)

# ---------------------------------------------------------------- proyección UTM (ETRS89 = WGS84 a esta escala)
A, F, K0 = 6378137.0, 1 / 298.257222101, 0.9996
_n = F / (2 - F)
_A = A / (1 + _n) * (1 + _n**2 / 4 + _n**4 / 64)
_al = (_n / 2 - 2 * _n**2 / 3 + 5 * _n**3 / 16, 13 * _n**2 / 48 - 3 * _n**3 / 5, 61 * _n**3 / 240)
_be = (_n / 2 - 2 * _n**2 / 3 + 37 * _n**3 / 96, _n**2 / 48 + _n**3 / 15, 17 * _n**3 / 480)
_de = (2 * _n - 2 * _n**2 / 3 - 2 * _n**3, 7 * _n**2 / 3 - 8 * _n**3 / 5, 56 * _n**3 / 15)

def huso(lon): return int((lon + 180) // 6) + 1

def a_utm(lon, lat, z):
    f, l = math.radians(lat), math.radians(lon - (z * 6 - 183))
    k = 2 * math.sqrt(_n) / (1 + _n)
    t = math.sinh(math.atanh(math.sin(f)) - k * math.atanh(k * math.sin(f)))
    x, y = math.atan2(t, math.cos(l)), math.atanh(math.sin(l) / math.sqrt(1 + t * t))
    E = y + sum(a * math.cos(2 * j * x) * math.sinh(2 * j * y) for j, a in enumerate(_al, 1))
    N = x + sum(a * math.sin(2 * j * x) * math.cosh(2 * j * y) for j, a in enumerate(_al, 1))
    return 500000 + K0 * _A * E, K0 * _A * N

def de_utm(E, N, z):
    x, y = N / (K0 * _A), (E - 500000) / (K0 * _A)
    X = x - sum(b * math.sin(2 * j * x) * math.cosh(2 * j * y) for j, b in enumerate(_be, 1))
    Y = y - sum(b * math.cos(2 * j * x) * math.sinh(2 * j * y) for j, b in enumerate(_be, 1))
    c = math.asin(math.sin(X) / math.cosh(Y))
    f = c + sum(d * math.sin(2 * j * c) for j, d in enumerate(_de, 1))
    return z * 6 - 183 + math.degrees(math.atan2(math.sinh(Y), math.cos(X))), math.degrees(f)

# ---------------------------------------------------------------- Catastro (D. G. del Catastro)
WFS = 'https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx?service=wfs&version=2&request=getfeature&typenames=%s&bbox=%.0f,%.0f,%.0f,%.0f&SRSname=EPSG::258%02d'

def ruta_catastro(code, tipo, i, j): return CACHE / 'catastro' / ('%s-%s-%d%d.xml.gz' % (code, tipo, i, j))

def catastro(code, tipo='BuildingPart'):
    """Cuatro teselas de 850 m. El servicio admite como mucho 1 km² por petición; bbox en metros UTM, E y N."""
    s = STATIONS[code]
    if s['city'] in FORAL: return
    z = huso(s['lon']); E, N = a_utm(s['lon'], s['lat'], z)
    for i in (0, 1):
        for j in (0, 1):
            f = ruta_catastro(code, tipo, i, j)
            if f.exists(): continue
            x, y = E - MARGEN + i * MARGEN, N - MARGEN + j * MARGEN
            t = time.time()
            for k in range(6):
                b = pedir(WFS % ('BU.' + tipo, x, y, x + MARGEN, y + MARGEN, z), fija=True, intentos=24)
                if b.rstrip().endswith(b'FeatureCollection>'): break
                if b'ExceptionReport' in b:
                    print('   aviso', b[-260:].decode('latin-1').strip(), flush=True)
                    if b'No records' in b or b'no records' in b: break
                time.sleep(8 * (k + 1))
            else:
                print('   !!', code, i, j, 'incompleta', flush=True); continue
            guarda(f, b)
            print(code, s['name'], tipo, i, j, len(b) // 1024, 'KB', b.count(b'<bu-ext2d:' + tipo.encode() + b' '), 'en', round(time.time() - t), 's', flush=True)
            time.sleep(5)

# ---------------------------------------------------------------- catastros forales
def ruta_foral(code): return CACHE / 'catastro' / (code + '-foral.json.gz')

def foral(code):
    """Bizkaia, Gipuzkoa, Álava y Navarra llevan su propio catastro. Se guarda ya normalizado:
    [{"a": [anillos lon/lat], "p": plantas, "h": metros, "u": uso, "n": nombre}]."""
    s = STATIONS[code]; quien = FORAL.get(s['city']); f = ruta_foral(code)
    if not quien or f.exists(): return
    E, N = a_utm(s['lon'], s['lat'], 30); L = []
    def anillos(rs): return [[[round(v, 8) for v in de_utm(x, y, 30)] for x, y, *_ in r] for r in rs]
    vistos = set()
    for i in range(4):
        for j in range(4):
            q = MARGEN / 2; x, y = E - MARGEN + i * q, N - MARGEN + j * q; desde = 0
            while True:
                if quien == 'bizkaia':
                    u = ('https://geo.bizkaia.eus/arcgisserverinspire/rest/services/Catastro/Buildings/MapServer/2/query?where=1%%3D1'
                         '&geometry=%.0f,%.0f,%.0f,%.0f&geometryType=esriGeometryEnvelope&inSR=25830&outSR=25830&f=json&resultOffset=%d'
                         '&outFields=OBJECTID,numberOfFloorsAboveGround,hag_value1,currentUse_label1,geographicalName1') % (x, y, x + q, y + q, desde)
                    d = json.loads(pedir(u)); fs = d.get('features', [])
                    for o in fs:
                        a = o['attributes']
                        if a['OBJECTID'] in vistos: continue
                        vistos.add(a['OBJECTID'])
                        # ArcGIS mezcla exteriores (horario) y patios (antihorario) en la misma lista.
                        L.append({'r': anillos(o['geometry']['rings']), 'p': a['numberOfFloorsAboveGround'], 'h': a['hag_value1'],
                                  'u': (a['currentUse_label1'] or '').strip(), 'n': a['geographicalName1']})
                    if d.get('exceededTransferLimit'): desde += len(fs); time.sleep(1); continue
                elif quien == 'araba':
                    u = ('https://geo.araba.eus/geoserver/INSPIRE_BU/wfs?service=WFS&request=GetFeature&version=2.0.0&typenames=INSPIRE_BU:BU.Building'
                         '&outputFormat=application/json&bbox=%.0f,%.0f,%.0f,%.0f,EPSG:25830') % (x, y, x + q, y + q)
                    for o in json.loads(pedir(u))['features']:
                        if o['id'] in vistos: continue
                        vistos.add(o['id']); a, g = o['properties'], o['geometry']
                        for p in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']):
                            L.append({'a': anillos(p), 'p': a['numberOfFloorsAboveGround'], 'h': a['heightAboveGround'], 'u': a['currentUse'], 'n': a['name']})
                elif quien == 'navarra':
                    u = ('https://idena.navarra.es/ogc/wfs?service=WFS&request=GetFeature&version=2.0.0&typenames=IDENA:DIRECC_Pol_Edifaltura'
                         '&outputFormat=application/json&bbox=%.0f,%.0f,%.0f,%.0f,EPSG:25830') % (x, y, x + q, y + q)
                    for o in json.loads(pedir(u))['features']:
                        if o['id'] in vistos: continue
                        vistos.add(o['id']); a, g = o['properties'], o['geometry']
                        for p in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']):
                            L.append({'a': anillos(p), 'e': a['ETIQUETA'], 'h': a['ALTURA'], 'k': a['FEATURE']})
                else:
                    (lo0, la0), (lo1, la1) = de_utm(x, y, 30), de_utm(x + q, y + q, 30)
                    c = 'http://www.opengis.net/def/crs/EPSG/0/4258'
                    u = ('https://b5m.gipuzkoa.eus/inspire/wfs/gipuzkoa_wfs_bu?service=WFS&request=GetFeature&version=2.0.0&typenames=bu-ext2d:Building'
                         '&bbox=%.6f,%.6f,%.6f,%.6f,%s') % (la0, lo0, la1, lo1, c)
                    t = pedir(u).decode('utf-8')
                    for m in re.split(r'<wfs:member>', t)[1:]:
                        k = re.search(r'gml:id="([^"]+)"', m).group(1)
                        if k in vistos: continue
                        vistos.add(k)
                        g1 = lambda e: (re.search(e, m, re.S) or [None, None])[1]
                        nom = re.search(r'<gn:language>spa</gn:language>.*?<gn:text>(.*?)</gn:text>', m.split('<bu-ext2d:buildingInfo>')[0], re.S)
                        for p in re.findall(r'<gml:Polygon.*?</gml:Polygon>|<gml:PolygonPatch.*?</gml:PolygonPatch>', m, re.S):
                            a = []
                            for r in re.findall(r'<gml:posList[^>]*>(.*?)</gml:posList>', p, re.S):
                                v = list(map(float, r.split())); a.append([[v[z + 1], v[z]] for z in range(0, len(v), 2)])
                            L.append({'a': a, 'p': g1(r'numberOfFloorsAboveGround[^>]*>(\d+)<'), 'h': g1(r'heightAboveGround.*?<bu-base:value uom="m">([\d.]+)<'),
                                      'u': g1(r'CurrentUseValue/(\w+)'), 'n': nom and nom[1]})
                break
            time.sleep(1.5)
    guarda(f, json.dumps(L, ensure_ascii=False).encode())
    print(code, s['name'], quien, len(L), 'edificios', flush=True)

# ---------------------------------------------------------------- OpenStreetMap
OVERPASS = 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
CONSULTA = '''[out:json][timeout:170][maxsize:400000000];
( way[building]({b}); relation[building]({b}); way["building:part"]({b}); relation["building:part"]({b});
  node[natural=tree]({b}); way[natural=tree_row]({b});
  way[leisure~"^(park|garden|playground|pitch|stadium|sports_centre|bleachers|swimming_pool)$"]({b}); relation[leisure~"^(park|garden|stadium)$"]({b});
  way[landuse]({b}); relation[landuse]({b});
  way[natural~"^(water|wood|scrub|grassland|beach|sand|coastline)$"]({b}); relation[natural~"^(water|wood|beach)$"]({b});
  way[waterway]({b}); relation[waterway=riverbank]({b});
  way[highway]({b}); relation[highway=pedestrian]({b}); way[place=square]({b}); relation[place=square]({b});
  way[railway]({b}); relation[railway~"^(platform|station)$"]({b}); way[public_transport]({b}); node[railway~"^(station|halt|stop|platform)$"]({b});
  nwr[historic]({b}); nwr[tourism~"^(museum|attraction|hotel|gallery|artwork)$"]({b}); nwr[man_made~"^(tower|water_tower|chimney|pier|bridge|storage_tank|silo|breakwater|lighthouse|obelisk)$"]({b});
  nwr[amenity~"^(place_of_worship|townhall|theatre|university|hospital|marketplace|courthouse|college|library|arts_centre|cinema|school|parking)$"]({b});
  way[barrier~"^(city_wall)$"]({b}); way[power=tower]({b}); way[man_made=wall]({b});
);
out body geom({b});'''

def ruta_osm(code): return CACHE / 'osm' / (code + '.json.gz')

def osm(code):
    f = ruta_osm(code)
    if f.exists(): return
    s = STATIONS[code]; m = MARGEN + 60
    dy, dx = m / 111050, m / (111320 * math.cos(math.radians(s['lat'])))
    b = '%.6f,%.6f,%.6f,%.6f' % (s['lat'] - dy, s['lon'] - dx, s['lat'] + dy, s['lon'] + dx)
    # «out geom(bbox)» recortaría la geometría de las relaciones grandes; se piden enteras.
    q = CONSULTA.replace('geom({b})', 'geom').replace('{b}', b)
    t = time.time()
    for k in range(8):
        r = pedir(OVERPASS, urllib.parse.urlencode({'data': q}).encode(), espera=12)
        try: d = json.loads(r)
        except ValueError: d = {}
        if d.get('elements') and not d.get('remark'): break
        print('   ·', code, (d.get('remark') or r[:160].decode('utf-8', 'replace')), flush=True); time.sleep(20 * (k + 1))
    else:
        print('   !!', code, 'sin OSM', flush=True); return
    guarda(f, r)
    print(code, s['name'], 'osm', len(r) // 1024, 'KB', len(d['elements']), 'en', round(time.time() - t), 's', flush=True)
    time.sleep(6)

if __name__ == '__main__':
    que, cods = sys.argv[1], sys.argv[2:] or estaciones()
    for c in cods:
        try:
            if que == 'catastro': catastro(c)
            elif que == 'usos': catastro(c, 'Building')
            elif que == 'foral': foral(c)
            elif que == 'osm': osm(c)
        except Exception as e: print('!!', c, repr(e)[:200], flush=True)
