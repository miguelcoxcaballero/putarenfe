"""Public OSM track sections under construction, for proposed lines only.
A 2026 extraction is not authoritative evidence of commissioning.
"""
import json,sys,collections
from pathlib import Path
import osmium as osm
osmroot,root=map(Path,sys.argv[1:3])
target=root/'obra'
target.mkdir(exist_ok=True,parents=True)
selected='pais-vasco murcia andalucia madrid navarra galicia extremadura cantabria aragon castilla-la-mancha castilla-y-leon valencia'.split()
for key in selected:
 src=osmroot/(key+'.osm.pbf')
 dest=target/(key+'.ndjson')
 if not src.exists() or dest.exists():continue
 processor=osm.FileProcessor(src).with_locations('sparse_mem_array').with_filter(osm.filter.EntityFilter(osm.osm.WAY)).with_filter(osm.filter.KeyFilter('railway'))
 count=collections.Counter()
 with dest.with_suffix('.partial').open('w') as f:
  for w in processor:
   t=w.tags;rail=t.get('railway')
   if rail not in ('construction','proposed') or t.get(rail,'rail') not in ('rail','narrow_gauge'):continue
   if t.get('service') in ('yard','spur','siding'):continue
   coords=[(round(p.lon*1e6),round(p.lat*1e6)) for p in w.nodes if p.location.valid()]
   if len(coords)<2:continue
   t0=1 if t.get('tunnel','no')!='no' else 2 if t.get('bridge','no')!='no' else 0
   data=[w.id,rail,t.get('gauge'),t.get('name') or t.get('ref'),t0,coords]
   f.write(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n');count[rail]+=1
 dest.with_suffix('.partial').replace(dest)
 print(key,count,flush=True)
