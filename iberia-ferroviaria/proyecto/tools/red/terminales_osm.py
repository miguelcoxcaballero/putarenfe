"""Separar haces y ramales de carga de los ficheros OSM del mapa.
python tools/red/terminales_osm.py <directorio PBF> <trabajo>
Mismas fuentes y atribución ODbL que en ferrocarriles.py.
"""
import json,sys,os
from pathlib import Path
import osmium as osm

root=Path(sys.argv[1])
work=Path(sys.argv[2])/'logistica'
work.mkdir(exist_ok=True,parents=True)
for f in sorted(root.glob('*.osm.pbf'),key=lambda f:f.stat().st_size):
    name=f.name.split('.')[0]
    cache=work/(name+'.ndjson')
    if cache.exists():continue
    tmp=cache.with_suffix('.partial')
    source=osm.FileProcessor(f).with_locations("sparse_mem_array").with_filter(osm.filter.KeyFilter('railway'))
    records=0
    with tmp.open('w') as out:
        for obj in source:
            tag=obj.tags
            typ=tag.get('railway','')
            if typ in ('yard','station','terminal','freight_terminal','loading_ramp','railway_station','halt','container_terminal','siding','service_station'):
                if obj.is_node():
                    coords=[[obj.location.lon,obj.location.lat]]
                elif obj.is_way():
                    coords=[[q.lon,q.lat] for q in obj.nodes if q.location.valid()]
                else:continue
                if not coords:continue
                x,y=map(lambda a:round(sum(a)/len(a),6),zip(*coords))
                record=['p',obj.id,x,y,dict(tag)]
            elif obj.is_way() and typ=='rail':
                if tag.get('usage') in ('military','test'):continue
                if tag.get('service','') not in ('yard','spur','siding','workshop','industrial','storage') and tag.get('usage')!='industrial':continue
                coords=[[round(q.lon*1e6),round(q.lat*1e6)] for q in obj.nodes if q.location.valid()]
                if len(coords)<2:continue
                record=['v',obj.id,tag.get('gauge',''),tag.get('voltage',''),coords,tag.get('service',''),tag.get('name',''),tag.get('electrified','')]
            else:continue
            out.write(json.dumps(record,ensure_ascii=False,separators=(',',':'))+'\n')
            records+=1
    tmp.replace(cache)
    print(name,records,flush=True)
