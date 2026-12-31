"""Contraste de los huecos de la malla de horarios con la IGR de Transportes.
Se conserva cada vía de origen. Se publica la geometría del recorrido elegido.
python tools/red/enlaces_ign.py /ruta/cache [--publicar]
"""
from pathlib import Path
import math,sys,hashlib,heapq,gzip,json,collections,time,urllib.request,urllib.parse
import numpy as np
from scipy.spatial import cKDTree
TOOLS=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(TOOLS))
from build_timetable import hav,encode_polyline,simplify,length_km
api='https://api-features.idee.es/collections/railwaylink/items?f=json&limit=1000'
root=Path(sys.argv[1])/'igr'
root.mkdir(exist_ok=True,parents=True)
atlas=TOOLS.parent/'dist/red/atlas'
feed=json.loads(gzip.decompress((atlas/'calendario.bin').read_bytes()))
data=json.loads(gzip.decompress((atlas/'trayectos.bin').read_bytes()))
st=feed['stations']
for s in st:
 if s[0] in data['corrections']:s[2:]=data['corrections'][s[0]]
# Ancho, alimentación y máximo de referencia de la simulación. El
# inventario IGR solo se utiliza para obtener la geometría de cada enlace.
pairs={
 (98,178):(1,0,120), (117,118):(1,0,80), (117,119):(1,0,140),
 (227,228):(1,1,100), (345,346):(1,0,80),(346,757):(1,0,80),
 (885,886):(4,0,70), (1397,1398):(1,1,100), (35,86):(1,1,200),
 (150,153):(2,2,300)
}
def get(url):
 key=hashlib.sha256(url.encode()).hexdigest()
 p=root/(key+'.geojson')
 if not p.exists():
  for i in range(3):
   try:
    with urllib.request.urlopen(url,timeout=40) as r:b=r.read()
    assert 'features' in json.loads(b)
    p.write_bytes(b);break
   except Exception as e:
    if i==2:raise
    time.sleep(1+i)
 raw=p.read_bytes()
 return json.loads(raw),hashlib.sha256(raw).hexdigest()

def content(a,b):
 p,q=st[a][2:],st[b][2:]
 margin=max(.056,min(.42,hav(*p,*q)/500))
 if a==35:margin=.555
 west,south=np.minimum(p,q)-margin
 east,north=np.maximum(p,q)+margin
 bbox=[round(c,4)for c in [west,south,east,north]]
 url=api+'&bbox='+','.join(map(str,bbox))
 features=[];hashes=[]
 for i in range(25):
  item,checksum=get(url+('&offset='+str(len(features)) if features else ''))
  if checksum in hashes:raise ValueError('Offset ignorado')
  hashes.append(checksum)
  features.extend(item['features'])
  if len(features)>=item.get('numberMatched',0):break
 print(a,b,'tramos',len(features),'capas',len(hashes),flush=True)
 (root/(str(a)+'-'+str(b)+'.json')).write_text(json.dumps({'url':url,'sha256':hashes}))
 return features
if __name__=='__main__' and '--descargar' in sys.argv:
 for a,b in pairs:
  try:content(a,b)
  except Exception as error:print(a,b,error,flush=True)

def trace(a,b,fs,debug=False):
 adj=collections.defaultdict(dict)
 general=set()
 def point(p):return (round(p[0],7),round(p[1],7))
 for f in fs:
  geom=f.get('geometry')
  if not geom:continue
  # El índice INSPIRE también contiene enlaces generalizados de la red.
  # Se distingue esta geometría de una vía física levantada en OSM.
  if str(f['properties'].get('fictitious','')).lower()=='true':general.add(f['id'])
  if geom['type']=='LineString':lines=[geom['coordinates']]
  elif geom['type']=='MultiLineString':lines=geom['coordinates']
  else:continue
  for line in lines:
   prev=point(line[0])
   for v in line[1:]:
    p=point(v)
    if p==prev:continue
    cost=hav(*p,*prev)
    adj[p][prev]=adj[prev][p]=(cost,f['id'])
    prev=p
 if not adj:return
 nodes=list(adj)
 # Distancia en km a la estación de referencia, ajustada a la latitud.
 scale=np.array([111.195*math.cos(math.radians(st[a][3])),111.195])
 tree=cKDTree(np.array(nodes)*scale)
 near={}
 for i in [a,b]:
  ds,ix=tree.query(np.array(st[i][2:])*scale,k=min(len(nodes),72))
  near[i]={nodes[j]:d for d,j in zip(ds,ix) if d<min(.88,max(.235,ds[0]+.135))}
  if not near[i]:print('Fuera de eje',i,round(ds[0],3));return
 # Empalmes pequeños entre hojas: sólo terminales de un enlace y
 # distancia limitada, sin conectar arbitrariamente vías que se cruzan.
 for u in [p for p in nodes if len(adj[p])==1]:
  ds,ix=tree.query(np.array(u)*scale,k=6,distance_upper_bound=.018)
  for d,j in zip(ds,ix):
   if not math.isfinite(d):break
   v=nodes[j]
   if v==u or v in adj[u]:continue
   adj[u][v]=adj[v][u]=(d+.7,'');break
 pq=[];score={}
 for p,d in near[a].items():
  score[p]=(d*4,None,'')
  pq.append((d*4,p))
 heapq.heapify(pq)
 best=(float('inf'),None)
 while pq:
  d,p=heapq.heappop(pq)
  if d>score[p][0]:continue
  if d>best[0]:break
  if p in near[b]:best=min(best,(d+4*near[b][p],p))
  for q,(cost,wid) in adj[p].items():
   if q in score and d+cost>=score[q][0]:continue
   score[q]=(d+cost,p,wid)
   heapq.heappush(pq,(d+cost,q))
 if not best[1]:
  print('Sin unión IGR',a,b,len(score),len(nodes));return
 p=best[1];points=[];ids=set();seams=0;derived=0
 while p:
  points.append(p)
  _,p,wid=score[p]
  if wid:
   ids.add(wid)
   if wid in general:derived+=hav(*p,*points[-1])
  elif p:seams+=hav(*p,*points[-1])
 points.reverse()
 km=length_km(points)
 air=hav(*st[a][2:],*st[b][2:])
 gap=near[a][points[0]]+near[b][points[-1]]
 if not .6*air-.45<km<air*2.15+8 or km<.035:
  print('Longitud fuera de rango',a,b,round(km,2),round(air,2));return
 payload={'km':km,'gap':gap,'seams':seams,'general':derived,'ids':sorted(ids),'points':points}
 (root/(str(a)+'-'+str(b)+'.eje')).write_text(json.dumps(payload))
 print(a,b,'longitud',round(km,3),'terminales',round(gap,3),'empalmes',round(seams,3),'IGR',len(ids),'derivados',round(derived,2))
 g,e,v=pairs[(a,b)]
 return [encode_polyline(simplify(points,.00004)),round(km,3),g,e,v,0,0,round(gap,2),'IGN IGR-RT',round(derived,3)]

def add():
 found={};missing=[]
 for item in data['missing']:
  k,a,b,*_=item
  if st[a][2:]==st[b][2:] and any(st[i][0] in ('99117','99161','99159') for i in [a,b]):
   # El punto de control turístico de la propia estación no es otra vía.
   data.setdefault('sameStation',[]).append([a,b,k])
   continue
  if (a,b) not in pairs:
   missing.append(item)
   continue
  if (a,b) not in found:
   found[(a,b)]=trace(a,b,content(a,b))
  if not found[(a,b)]:missing.append(item)
  else:data['links'].append([a,b,k,*found[(a,b)]])
 sources=data.setdefault('igr',[])
 for (a,b),path in found.items():
  if not path:continue
  meta=json.loads((root/(str(a)+'-'+str(b)+'.json')).read_text())
  meta['from']=st[a][0];meta['to']=st[b][0];sources.append(meta)
 data['missing']=missing
 print(len(data['links']),'tramos',len(data.get('sameStation',[])),'sin desplazamiento',len(data['missing']),'pendientes')
 if '--publicar' in sys.argv:
  raw=json.dumps(data,ensure_ascii=False,separators=(',',':')).encode()
  (atlas/'trayectos.bin').write_bytes(gzip.compress(raw,compresslevel=7,mtime=0))
if __name__=='__main__' and '--descargar' not in sys.argv:add()
