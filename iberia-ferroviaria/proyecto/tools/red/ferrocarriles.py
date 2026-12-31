"""Extract the national OSM passenger infrastructure. Geofabrik Spain region
files, © OpenStreetMap contributors ODbL. Temporary PBF files stay outside Git.
Usage: python tools/red/ferrocarriles.py /path/to/osm /path/to/cache
Requires pyosmium, numpy and scipy. See CARTOGRAFIA-8.md.
"""
import json,sys,math,os,gzip,collections,re,hashlib,time
from pathlib import Path
import osmium as osm
OSM=Path(sys.argv[1])
WORK=Path(sys.argv[2])/'red'
DEST=Path(__file__).resolve().parents[2]/'dist/red/atlas'
WORK.mkdir(exist_ok=True,parents=True)
def extract(file):
 name=file.name.split('.')[0]
 cache=WORK/(name+'.ndjson')
 if cache.exists():return cache
 partial=cache.with_suffix('.partial')
 worker=osm.FileProcessor(file).with_locations("sparse_mem_array").with_filter(osm.filter.KeyFilter('railway'))
 accepted={'rail','narrow_gauge'}
 n=0
 with partial.open('w') as f:
  for w in worker:
   if not w.is_way():continue
   tag=w.tags
   if tag.get('railway') not in accepted:continue
   if tag.get('service','') in ('yard','spur','siding','workshop','industrial','storage'):continue
   if tag.get('usage','') in ('industrial','military','test'):continue
   coords=[(round(p.lon*1e6),round(p.lat*1e6)) for p in w.nodes if p.location.valid()]
   if len(coords)<2:continue
   # [gauge mask (1=ib, 2=standard, 4=metre), electrification mask
   # (1=3kV, 2=25kV, 4=other), speed, main, structure, tracks]
   gauge=tag.get('gauge','')
   g=(1 if '1668' in gauge else 0)|(2 if '1435' in gauge else 0)|(4 if '1000' in gauge or tag['railway']=='narrow_gauge' else 0)
   v=tag.get('voltage','')
   e=(1 if re.search(r'\b3000\b',v) else 0)|(2 if '25000' in v else 0)
   if not e and tag.get('electrified') in ('yes','contact_line','rail'):e=4
   try:speed=int(float(tag.get('maxspeed','0').split(';')[0]))
   except ValueError:speed=0
   main=1 if tag.get('usage') in ('main','branch') else 0
   bridge=2 if tag.get('bridge','no')!='no' else 0
   ty=1 if tag.get('tunnel','no')!='no' else bridge
   f.write(json.dumps([w.id,g,e,speed,main,ty,coords],separators=(',',':'))+'\n')
   n+=1
 partial.rename(cache)
 print(name,n,flush=True)
 return cache

if __name__=='__main__':
 sources=[]
 for f in sorted(OSM.glob('*.osm.pbf'),key=lambda f:f.stat().st_size):
  item=extract(f)
  origin=f.with_name(f.name.split('.')[0]+'.download')
  sources.append({'pbf':origin.read_text().split()[0] if origin.exists() else f.name,'sha256':hashlib.sha256(f.read_bytes()).hexdigest()})
 (DEST/'fuentes-vias.json').write_text(json.dumps(sources,indent=2))
