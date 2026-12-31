"""Fill missing stops from the actual Renfe shapes and the rail geometry
already documented by timetable.js. Never infer a straight track over a gap.
Usage: python tools/red/servicios.py /path/to/cer.zip
"""
import sys,json,hashlib,gzip,collections,math,io,zipfile,csv
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
TOOLS=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(TOOLS))
from build_timetable import encode_polyline,simplify,hav,length_km
from import_renfe import read
dist=TOOLS.parent/'dist'
gh=json.loads(gzip.decompress((dist/'red/atlas/calendario.bin').read_bytes()))
src=Path(sys.argv[1])
assert hashlib.sha256(src.read_bytes()).hexdigest()==gh['sources'][1]['sha256']
destination=dist/'red/atlas/trayectos.bin'
data=json.loads(gzip.decompress(destination.read_bytes()))
stations=gh['stations']
for s in stations:
 if s[0] in data['corrections']:s[2:]=data['corrections'][s[0]]
groups=collections.defaultdict(list)
with zipfile.ZipFile(src) as f:
 for row in read(f,'shapes'):
  groups[row['shape_id']].append((int(row['shape_pt_sequence']),float(row['shape_pt_lon']),float(row['shape_pt_lat'])))
paths={n:[(x,y)for _,x,y in sorted(seq)]for n,seq in groups.items()}
# A point-to-segment projection avoids a gap at sparsely sampled stations.
def project(p,seq):
 xy=np.array(seq)
 a=xy[:-1]
 d=xy[1:]-a
 vec=np.array(p)-a
 t=np.clip((vec*d).sum(axis=1)/np.maximum(1e-14,(d*d).sum(axis=1)),0,1)
 pt=a+d*t[:,None]
 err=(pt-np.array(p))*np.array([85,111])
 ds=(err*err).sum(axis=1)
 ix=np.argmin(ds)
 return (float(np.sqrt(ds[ix])),int(ix),tuple(pt[ix]))
def nearest(p,key):
 return project(p,paths[key])
def shape(a,b):
 p=stations[a][2:];q=stations[b][2:];air=hav(*p,*q)
 options=[]
 for key,seq in paths.items():
  if len(seq)<2:continue
  if abs(seq[0][0]-p[0])>3 or abs(seq[0][1]-p[1])>3:continue
  da,i,x=nearest(p,key)
  if da>.68:continue
  db,j,y=nearest(q,key)
  if db>.68:continue
  pts=[x]+(seq[i+1:j+1] if i<=j else list(reversed(seq[j+1:i+1])))+[y]
  km=length_km(pts)
  if len(pts)<3 or km<max(.04,air*.78) or km>2.65*air+3:continue
  options.append((da+db+.015*km,km,da+db,key,pts))
 if not options:return None
 _,km,gap,key,pts=min(options)
 g=4 if key.startswith(('10_C9','20_C4','20_C5','20_C6','20_C7','20_C8','45_','46_','47_','62_')) else 1
 return [encode_polyline(simplify(pts,.000045)),round(km,3),g,1,80 if g==4 else 120,0,0,round(gap,2),'GTFS']
def old():
 t=(dist/'assets/timetable.js').read_text()
 raw=json.JSONDecoder().raw_decode(t[t.index('{',t.index('const TT')):])[0]
 idx={s[0]:i for i,s in enumerate(stations)}
 matches={}
 for a,b,poly,km,flag in raw['edges']:
  if flag:continue
  i,j=map(lambda k:idx.get(raw['stations'][k][0]),(a,b))
  if i is None or j is None or i==j:continue
  matches[(min(i,j),max(i,j))]=[poly,km,2,2,225,0,0,.2,'OSM-R' if j<i else 'OSM']
 return matches
old_edges=old()
lookup={(a,b):rest for a,b,k,*rest in data['links']}
missing=[]
for entry in data['missing']:
 kind,a,b,*reason=entry
 alt=lookup.get((a,b)) or shape(a,b) or old_edges.get((a,b))
 if alt:
  data['links'].append([a,b,kind,*alt]);lookup[(a,b)]=alt
 else:missing.append(entry)
data['missing']=missing
print('Total matches',len(data['links']),'remaining',len(missing))
for mode,a,b,*reason in missing:print(stations[a][1],stations[b][1])
raw=json.dumps(data,ensure_ascii=False,separators=(',',':')).encode()
destination.write_bytes(gzip.compress(raw,compresslevel=7,mtime=0))
