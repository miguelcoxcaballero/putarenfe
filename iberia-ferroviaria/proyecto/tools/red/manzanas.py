"""Calles exteriores de las visitas 3D.

python tools/red/manzanas.py /datos/osm /cache/manzanas
node tools/red/periferia.mjs --manzanas /cache/manzanas

Usa los mismos extractos de OpenStreetMap que ferrocarriles.py. Se distribuye
el papel resultante. Los extractos, muy voluminosos, son sólo para edición.
"""
from pathlib import Path
import collections
import gzip
import hashlib
import json
import math
import sys
import osmium as osm

dist = Path(__file__).resolve().parents[2] / "dist"
atlas = dist / "red" / "atlas"
plans = dist / "estaciones" / "planos"
source, cache = map(Path, sys.argv[1:3])
areas = sys.argv[3:]
cache.mkdir(parents=True, exist_ok=True)
read = lambda file: json.loads(file.read_text())
refs = {row["sha256"]: row["pbf"] for row in read(atlas / "fuentes-vias.json")}
cells = collections.defaultdict(list)
origins = {}
for item in read(plans / "index.json"):
    code = item["id"]
    payload = read(plans / item.get("file", code + ".json"))
    origin = payload.get("origin") or item
    x, y = origin["lon"], origin["lat"]
    origins[code] = [x, y]
    scale = math.cos(math.radians(y)) * 111.32
    # Incluye el recorte de 4.608 km en cualquier orientación.
    for i in range(math.floor((x - .062)*32), math.floor((x + .062)*32)+1):
        for j in range(math.floor((y - .045)*32), math.floor((y + .045)*32)+1):
            cells[i,j].append((code,x,y,scale))

def category(t):
    use = t.get('landuse')
    if use=='railway': return 10
    rail = t.get('railway')
    if rail in ('rail','narrow_gauge'):
        if t.get('tunnel','no')!='no' or t.get('layer','0').startswith('-'): return
        if t.get('service','') in ('yard','spur','siding','workshop','industrial','storage') or t.get('usage','') in ('industrial','military','test'):
            return 11
        return
    if rail=='platform': return 15
    build = t.get('building')
    if not build or build in ('no','hut','garage','garages','greenhouse','service','ruins','kiosk','carport'): return
    if build in ('train_station','transportation') or rail in ('station','halt'): return 14
    if build in ('industrial','warehouse','hangar','depot','industrial_shed','commercial','retail','roof'): return 12
    return 13

def convert(pbf):
    name = pbf.name.split('.')[0]
    folder = cache / name
    folder.mkdir(exist_ok=True)
    with pbf.open('rb') as f:
        digest=hashlib.file_digest(f,'sha256').hexdigest()
    if digest not in refs:
        raise ValueError(f"{name} no coincide con fuentes-vias.json")
    meta = folder / 'indice.json'
    rev = hashlib.sha256(Path(__file__).read_bytes()+json.dumps(origins).encode()).hexdigest()[:16]
    if meta.exists() and read(meta).get('rev')==rev and read(meta).get('source')==digest:
        return
    stream = (osm.FileProcessor(pbf).with_locations('sparse_mem_array')
              .with_filter(osm.filter.EntityFilter(osm.osm.WAY))
              .with_filter(osm.filter.KeyFilter('railway','building','landuse')))
    files, count = {}, collections.Counter()
    try:
        for way in stream:
            nodes = way.nodes
            if len(nodes)<2 or not nodes[0].location.valid(): continue
            x,y = nodes[0].lon,nodes[0].lat
            group = cells.get((math.floor(x*32),math.floor(y*32)))
            if not group: continue
            role = category(way.tags)
            if not role: continue
            nearby = [code for code,lon,lat,k in group if ((x-lon)*k)**2+((y-lat)*111.05)**2<(4.25 if role in (10,11) else 3.42)**2]
            if not nearby: continue
            points = [(round(n.lon*1e5),round(n.lat*1e5)) for n in nodes if n.location.valid()]
            if len(points)<2: continue
            if role!=11:
                if points[0]!=points[-1] or len(points)<4: continue
                if role in (12,13):
                    xs,ys=zip(*points)
                    if max(xs)-min(xs)+max(ys)-min(ys)<14: continue
            line = (json.dumps([way.id,role,points],separators=(',',':'))+'\n').encode()
            for code in nearby:
                if code not in files:
                    files[code]=gzip.open(folder/(code+'.tmp'),'wb',compresslevel=2)
                files[code].write(line)
            count[role]+=1
    finally:
        for file in files.values(): file.close()
    for code in files:
        (folder/(code+'.tmp')).replace(folder/(code+'.jsonl.gz'))
    meta.write_text(json.dumps(dict(source=digest,rev=rev,stations=sorted(files))))
    print(name,len(files),dict(count),flush=True)

for filename in sorted(source.glob('*.osm.pbf'), key=lambda p:p.stat().st_size):
    if not areas or filename.name.split('.')[0] in areas:
        convert(filename)
