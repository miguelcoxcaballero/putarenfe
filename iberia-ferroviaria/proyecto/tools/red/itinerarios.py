"""Match published GTFS stop pairs to the most likely physical railway.
Run after ferrocarriles.py. Paths are simulations: the timetable does not
specify which switch, running line, gauge or platform a particular train uses.
No unresolved gap is filled in by a fictitious direct track.
"""
import json,gzip,collections,sys,math,hashlib
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra
TOOLS=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(TOOLS),str(TOOLS/'planos')]
from build_timetable import encode_polyline,simplify,hav,length_km
from catalog import CENTRE_CORRECTIONS
# Las coordenadas GTFS 03412 identifican el edificio de vía convencional
# (Callosa de Segura), no la parada de AV Callosa de Segura–Cox. Las de
# 77003 están en el centro del municipio y no en el andén de La Florida.
# Nodos de parada OSM 11393157285, 11393157286 y 1734683183.
CENTRE_CORRECTIONS={**CENTRE_CORRECTIONS,
 '03412':[-.87516305,38.13707155],'77003':[2.194264,41.5217381]}
DEST=TOOLS.parent/'dist/red/atlas'
CACHE=Path(sys.argv[1])/'red'
source=(DEST/'calendario.bin').read_bytes()
gt=json.loads(gzip.decompress(source))
stations=gt['stations']
for s in stations:
 if s[0] in CENTRE_CORRECTIONS:s[2:]=CENTRE_CORRECTIONS[s[0]][:2]
# Conserve original order to keep calls in both schedules unmodified.
pairs=collections.defaultdict(set)
for day in [gt['templates']]:
 for line,no,local,calls in day:
  if line=='BUS':continue
  kind=2 if line.startswith(('AVE','AVLO','AVANT')) else 0 if line=='Intercity' else 1
  for i in range(0,len(calls)-4,4):
   a,b=sorted([calls[i],calls[i+4]])
   if a!=b:pairs[(kind,a)].add(b)
outside='--exterior' in sys.argv
domestic=sorted(CACHE.glob('*.ndjson'))
files=domestic[:]
foreign_dir=CACHE.parent/'exterior'
if outside:
 previous=json.loads(gzip.decompress((DEST/'trayectos.bin').read_bytes()))
 assert previous['sha256']==hashlib.sha256(source).hexdigest()
 foreign_files=sorted(foreign_dir.glob('*-trenes.txt'))
 if not foreign_files:raise FileNotFoundError('Preparar los extractos con fronterizas.py')
 files+=foreign_files
 pairs.clear()
 # Eliminar sólo el resultado de una pasada anterior por el extranjero.
 # Así un segundo pase produce las mismas vías y el mismo fichero.
 previous['links']=[r for r in previous['links'] if r[:3] not in previous.get('foreignPairs',[])]
 for k,a,b,*reason in previous['missing']:pairs[(k,a)].add(b)
 for a,b,k in previous.get('foreignPairs',[]):pairs[(k,a)].add(b)
ways={}; foreign=set()
for f in files:
 for line in f.open():
  row=json.loads(line)
  if f.parent==foreign_dir:
   if row[0] in ways:continue
   foreign.add(row[0])
  ways[row[0]]=row[1:]
def write(name,data):
 raw=json.dumps(data,ensure_ascii=False,separators=(',',':')).encode()
 enc=gzip.compress(raw,compresslevel=7,mtime=0)
 (DEST/(name+'.bin')).write_bytes(enc)
 print(name,len(raw),len(enc),flush=True)
# Encode the physical lines once for background layers and inspection.
lines=[];by_way={};arc_way={};include=set()
points,ids,edges=[],{},{}
def node(p):
 key=tuple(p)
 if key in ids:return ids[key]
 n=ids[key]=len(points)
 points.append((p[0]*1e-6,p[1]*1e-6))
 return n
for wid,(g,e,speed,main,ty,coords) in ways.items():
 ix=[node(p) for p in coords]
 line=[points[i]for i in ix]
 if len(line)>1:
  saved=[g,e,speed,ty,encode_polyline(simplify(line,.000011))]
  if wid in foreign:by_way[wid]=saved
  else:lines.append(saved)
 for a,b in zip(ix,ix[1:]):
  if a==b:continue
  d=hav(*points[a],*points[b])
  if d<=0:continue
  edges[(a,b)]=edges[(b,a)]=(d,g,e,speed,main,ty)
  if wid in foreign:arc_way[(a,b)]=arc_way[(b,a)]=wid
print('nodes / arcs / station pairs',len(points),len(edges),sum(map(len,pairs.values())),flush=True)
# Find candidate rail nodes near platforms. Also reconnect short extraction
# seams between ways and opposite tracks. Connected rails retain their gauge.
sc=np.array([85,111.2])
xy=np.array(points)*sc; tree=cKDTree(xy)
deg=collections.Counter(a for a,b in edges)
for a in [i for i in deg if deg[i]==1]:
 dd,ii=tree.query(xy[a],k=7,distance_upper_bound=.049)
 for d,b in zip(dd,ii):
  if not math.isfinite(d):break
  if b==a or (a,b) in edges:continue
  edges[(a,b)]=edges[(b,a)]=(d*1.35,0,0,50,1,0)
  break
N=len(points)
near=[]
for i,stop in enumerate(stations):
 dd,ii=tree.query(np.array(stop[2:])*sc,k=38,distance_upper_bound=.92)
 candidates=[(d,int(j))for d,j in zip(dd,ii) if math.isfinite(d) and d<=max(.34,dd[0]+.13)]
 near.append(candidates)
 for d,j in candidates:
  edges[(N+i,j)]=(d,0,0,0,2,0)
v=np.array(list(edges.keys()),np.int32)
k=np.array(list(edges.values()),np.float64)
del ways,ids
out=[];missing=[]
for kind in [0,1,2]:
 l,g,e,speed,main,ty=k.T
 pref=np.where(speed>0,speed,np.where(g==2,240,np.where(g==4,75,120)))
 base=l*(1 if kind==1 else 1.15)*150/np.clip(pref,55,315 if kind!=1 else 165)
 penalty=np.choose(kind,[np.where(g==4,4.2,1),np.where(g==2,2.75,1),np.where((g==2)|(g==3),1,np.where(g==0,1.3,3.8))])
 costs=np.where(main==2,l*5+.0001,base*penalty*np.where(main==0,1.14,1))
 A=csr_matrix((costs,(v[:,0],v[:,1])),shape=(N+len(near),N+len(near)))
 for (mode,a),targets in sorted(pairs.items()):
  if mode!=kind:continue
  p=stations[a][2:]
  bounds={b:hav(*p,*stations[b][2:])for b in targets}
  best=max(bounds.values())
  dist,prev=dijkstra(A,indices=N+a,directed=True,limit=best*4.5+17,return_predecessors=True)
  for b in sorted(targets):
   bestnode=min(((dist[i]+d*5,i)for d,i in near[b]),default=(math.inf,-1))
   if not math.isfinite(bestnode[0]):
    missing.append([kind,a,b,'sin continuidad']);continue
   path=[bestnode[1]]
   while prev[path[-1]]!=N+a:
    path.append(int(prev[path[-1]]))
   path.reverse()
   seq=[points[i] for i in path]
   km=length_km(seq)
   if len(seq)<2 or km<.035 or (km>bounds[b]*2.05+9) or km<bounds[b]*.6-.4:
    missing.append([kind,a,b,'rodeo',round(km,1),round(bounds[b],1)]);continue
   gs=collections.Counter();volts=collections.Counter();vel=collections.Counter();tunnel=0;deck=0
   for left,right in zip(path,path[1:]):
    d,g0,e0,v0,m0,t=edges[(left,right)]
    if (left,right) in arc_way:include.add(arc_way[(left,right)])
    gs[g0]+=d;volts[e0]+=d;vel[v0]+=d
    if t==1:tunnel+=d
    if t==2:deck+=d
   gauge=gs.most_common(1)[0][0];power=volts.most_common(1)[0][0]
   vs=[v0 for v0,run in vel.items() if run>=km*.11 and v0]
   speed0=max(vs) if vs else 0
   gap=hav(*p,*seq[0])+hav(*stations[b][2:],*seq[-1])
   code=encode_polyline(simplify(seq,.000075))
   out.append([a,b,kind,code,round(km,3),gauge,power,speed0,round(tunnel,2),round(deck,2),round(gap,2)])
 print(kind,'matched',len(out),'pending',len(missing),flush=True)
corrections={s[0]:s[2:] for s in stations if s[0] in CENTRE_CORRECTIONS}
result={'schema':1,'sha256':hashlib.sha256(source).hexdigest(),'corrections':corrections,'links':out,'missing':missing}
if outside:
 lines.extend(by_way[k] for k in sorted(include))
 result['links']=previous['links']+out
 result['foreignPairs']=[r[:3] for r in out]
 result['foreign']=[json.loads((foreign_dir/(f.name.split('-trenes')[0]+'.json')).read_text()) for f in foreign_files]
 for a,b,_,_,km,*rest in out:print(stations[a][1],stations[b][1],km,rest)
 print('Nuevas vías de Portugal y Francia',len(include))
if '--prueba' not in sys.argv:
 write('vias',lines)
 write('trayectos',result)
(CACHE/'sin-enlace.json').write_text(json.dumps([[mode,a,b,stations[a][1],stations[b][1],*reason] for mode,a,b,*reason in missing],ensure_ascii=False,indent=1))
