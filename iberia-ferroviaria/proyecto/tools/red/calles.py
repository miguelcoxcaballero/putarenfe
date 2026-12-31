"""Small-scale street traces under the railway map. OSM from Geofabrik.
Usage: python tools/red/calles.py /path/to/osm /path/to/cache
Run after ferrocarriles.py. Quantization and tile selections are indicative.
"""
from pathlib import Path
import math,sys,os,gzip,collections,json,re,hashlib
import osmium as osm
TOOLS=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(TOOLS))
from build_timetable import encode_polyline,simplify
D=TOOLS.parent/'dist'
OUT=D/'red/atlas/calles'
OUT.mkdir(exist_ok=True,parents=True)
sites=json.loads((D/'assets/renfe.json').read_text())['stations']
plans=json.loads((D/'estaciones/planos/index.json').read_text())
main={c['id'] for c in plans}
cache=Path(sys.argv[2])/('calles-'+hashlib.sha256(','.join(sorted(main)).encode()).hexdigest()[:10])
cache.mkdir(exist_ok=True,parents=True)
neighbour={}
for sid,name,x,y in sites:
 # 250 m grid surrounding stations. Store 3 levels of detail.
 mainhub=sid in main
 r=22 if mainhub else 6
 for i in range(math.floor(x*400)-r,math.floor(x*400)+r+1):
  for j in range(math.floor(y*400)-r,math.floor(y*400)+r+1):
   d2=((x-(i+.5)/400)*82)**2+((y-(j+.5)/400)*111)**2
   kind=3 if mainhub and d2<.68**2 else 2 if d2<(3.85 if mainhub else 1.05)**2 else 1 if d2<4.7**2 else 0
   if kind>0:neighbour[(i,j)]=max(neighbour.get((i,j),0),kind)
def getcell(x,y):return neighbour.get((math.floor(x*400),math.floor(y*400)),0)
def tile(x,y):return str(int(math.floor(x*2)))+'_'+str(int(math.floor(y*2)))
def ingest(path):
 key=path.name.split('.')[0]
 target=cache/(key+'.jsonl')
 if target.exists():return target
 partial=target.with_suffix('.partial')
 worker=osm.FileProcessor(path).with_locations('sparse_mem_array').with_filter(osm.filter.EntityFilter(osm.osm.WAY)).with_filter(osm.filter.KeyFilter('highway','waterway','leisure','building','natural','amenity'))
 total=collections.Counter()
 with partial.open('w') as f:
  for w in worker:
   t=w.tags;hw=t.get('highway')
   role=-1
   if hw in ('motorway','trunk','motorway_link','trunk_link'):role=0
   elif hw in ('primary','primary_link','secondary','secondary_link','tertiary','tertiary_link'):role=1
   elif hw in ('residential','living_street','unclassified'):role=2
   elif hw in ('pedestrian','cycleway','footway','steps'):role=3
   elif t.get('waterway') in ('river','canal','riverbank'):role=4
   elif t.get('natural') in ('water','bay'):role=5
   elif t.get('natural') in ('wood','grassland') or t.get('leisure') in ('park','garden','pitch','recreation_ground','common'):role=6
   elif t.get('building') and t.get('building') not in ('shed','hut','roof','garage','garages','greenhouse','service','ruins','industrial_shed'):role=7
   elif t.get('amenity') in ('hospital','university','college','parking','bus_station'):role=8
   if role<0 or len(w.nodes)<2:continue
   p=w.nodes[0]
   if not p.location.valid():continue
   x,y=p.lon,p.lat
   near=getcell(x,y)
   if role==7 and near<3:continue
   if role in [2,3,6,8] and near<2:continue
   if role==3 and hw!='pedestrian' and near<3:continue
   if role in [1,5] and near<1:continue
   if role in [0,4] and near<1:
    if role==0 and hw.endswith('_link') or role==4 and t.get('waterway')!='river':continue
   line=[(p.lon,p.lat) for p in w.nodes if p.location.valid()]
   if len(line)<2:continue
   if role==7 and (len(line)<4 or line[0]!=line[-1]):continue
   if role in (5,6,8) and line[0]!=line[-1]:continue
   tol=(.00014 if not near else .000037 if near<2 else .000012)
   if len(line)>5:line=simplify(line,tol)
   if len(line)<2:continue
   if len(line)<4 and role in (5,6,7,8):continue
   code=encode_polyline(line)
   label=None
   if role in (1,4,5,6,8) and near>=2:
    label=t.get('name')
    if label and (len(label)>40 or role==1 and not hw.startswith(('primary','secondary','tertiary'))):label=None
   row=[w.id,tile(x,y),role,code]
   if label:row.append(label)
   total[role]+=1
   f.write(json.dumps(row,separators=(',',':'),ensure_ascii=False)+'\n')
 partial.replace(target)
 print(key,'size',round(target.stat().st_size/1e6,2),'million bytes',dict(total),flush=True)
 return target
files=list(Path(sys.argv[1]).glob('*.osm.pbf'))
files.sort(key=lambda f:(0 if f.name.startswith('madrid') else 1,f.stat().st_size))
allways=set()
tiles=collections.defaultdict(list)
records={}
def write():
 size=0
 for key,rows in tiles.items():
  blob=gzip.compress(json.dumps(rows,ensure_ascii=False,separators=(',',':')).encode(),compresslevel=7,mtime=0)
  (OUT/(key+'.bin')).write_bytes(blob)
  size+=len(blob);records[key]=[len(rows),len(blob)]
 (OUT/'index.json').write_text(json.dumps(records,separators=(',',':')))
 print('tiles',len(records),'ways',len(allways),'total',size,flush=True)
for path in files:
 input=ingest(path)
 with input.open() as f:
  for row in f:
   id,key,*data=json.loads(row)
   if id in allways:continue
   allways.add(id)
   tiles[key].append(data)
write()
