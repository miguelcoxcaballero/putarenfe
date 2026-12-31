"""Ejes de obra con procedencia por tramo.

Se elige una de las dos vías del eje para medir el recorrido una vez. Se
respetan los cruces sin nudo. Los saltos sin cartografía quedan marcados
para que el planificador de relieve resuelva el tramo en estudio.
python tools/red/estudio_osm.py /ruta/cache
"""
import sys, json, math, heapq, collections, unicodedata
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree

ROOT = Path(sys.argv[1])
OUT = ROOT / 'proyectos'
BASE = json.loads((OUT / 'base.json').read_text())
NODES = {
 'yb-s': [-2.537539,43.070606,'Nudo de Bergara · Sur'],
 'yb-o': [-2.565832,43.125042,'Nudo de Bergara · Oeste'],
 'yb-e': [-2.461214,43.109688,'Nudo de Bergara · Este']
}
# Cada lado del triángulo se conecta a dos bifurcaciones. Una única
# intersección introduciría un falso retroceso al cambiar de sentido.
for row in BASE:
 if row['plan'] != 'basque':continue
 k={'vit-ber-av':'yb-s','ber-bil-av':'yb-o','ber-don-av':'yb-e'}[row['id']]
 ix=-1 if row['b']=='ber' else 0
 row['b' if ix else 'a']=k
 row['pts'][ix]=NODES[k][:2]
for a,b in [('s','o'),('s','e'),('o','e')]:
 a,b='yb-'+a,'yb-'+b
 BASE.append(dict(id=a+'-'+b,a=a,b=b,plan='basque',connector=True,
                  pts=[NODES[a][:2],NODES[b][:2]],gauge='std',speed=230,power='25kv'))

def ways(directory):
 data={}
 for f in sorted((ROOT/directory).glob('*.ndjson')):
  for line in f.open():
   row=json.loads(line)
   data[row[0]]=row[1:]+[f.stem]
 return data

def norm(s):
 return ''.join(c for c in unicodedata.normalize('NFD',s.lower()) if unicodedata.category(c)!='Mn')

def requested(row,f,key,k,g,name):
 n=norm(name or '')
 rule=row['plan']
 if rule=='basque':
  # Ocho segmentos de la conexión este-oeste no están rotulados.
  # También se separa por geometría el acceso en estudio a Gasteiz.
  x,y=work[key][4][0]
  return 'euskal y' in n or (not n and f=='pais-vasco' and g=='1435' and
   (-2540000<x<-2450000 and 43094000<y<43120000 or -2720000<x<-2590000 and 42830000<y<42880000))
 if rule=='almeria':return 'murcia' in n and 'almeria' in n
 if rule=='cartagena':return 'murcia' in n and 'cartagena' in n
 if rule=='burgosvitoria':return 'burgos' in n and ('vitoria' in n or 'gasteiz' in n or 'valladolid' in n)
 if rule=='navarra':
  if row['a']=='zar':return f in ('aragon','navarra') and (1491582000<=key<1491582300 or 1491275700<=key<1491276000)
  return f=='navarra' and ('pamplona' in n or 'lav navarra' in n or 'iruneko' in n or 'landaben' in n or 'nafarroako' in n)
 if rule=='extremadura':
  x,y=work[key][4][0]
  if f=='extremadura' and not n and g=='1435' and -6130000<x<-5400000 and 39830000<y<40030000:return True
  return ('madrid' in n and any(t in n for t in ('oropesa','badajoz','extremadura'))) or 'plasencia-madrid' in n or f=='castilla-la-mancha' and 1523549400<=key<1523549600
 if rule=='huelva':return 'huelva' in n and 'sevilla' in n
 if rule=='cantabria':return 'palencia' in n and ('campoo' in n or 'reinosa' in n) or 'duplicacion via' in n and f=='cantabria'
 return False

track=ways('red')
work=ways('obra')
# Una preselección por caja impide mezclar bifurcaciones lejanas.
bbox={}
for key,(g,e,speed,main,ty,pts,f) in track.items():
 x,y=zip(*pts)
 bbox[key]=(min(x)/1e6,min(y)/1e6,max(x)/1e6,max(y)/1e6)

def line(row):
 ref=row['pts']
 start,end=ref[0],ref[-1]
 bounds=np.array(ref)
 mid=np.mean(bounds[:,1])
 sc=np.array([111.195*math.cos(math.radians(mid)),111.195])
 x1,y1=bounds.min(0)-.155
 x2,y2=bounds.max(0)+.155
 segments=[]
 def append(id,ty,pts,source,rate):
  segments.append((id,ty,[(int(x),int(y))for x,y in pts],source,rate))
 for key,(k,g,n,ty,p,f) in work.items():
  if requested(row,f,key,k,g,n):append(key,ty,p,'obra' if k=='construction' else 'propuesta',1 if k=='construction' else 1.15)
 # Se usan tramos existentes en los accesos o en corredores históricos.
 # Una vía convencional en paralelo no acredita una futura LAV.
 A=np.array(start)*sc
 B=np.array(end)*sc
 for key,(xx,yy,xxx,yyy) in bbox.items():
  if xx>x2 or xxx<x1 or yy>y2 or yyy<y1:continue
  g,e,v,m,ty,p,f=track[key]
  if g==4:continue
  want=row['gauge']
  if row['plan']:
   if row['plan']=='cerdedo' or row.get('connector'):continue
   maxrange={'extremadura':57 if row['a']=='mad' else 7,'navarra':25 if row['a']=='zar' else 6,
             'cantabria':8,'basque':7,'almeria':4,'burgosvitoria':9,'huelva':6,'cartagena':5}.get(row['plan'],4)
   q=((xx+xxx)*.5*sc[0],(yy+yyy)*.5*sc[1])
   if min(math.dist(q,A),math.dist(q,B))>maxrange:continue
   if row['a']=='mad' and not(g&2) and math.dist(q,A)>3:continue
   cost=2.85 if g&2 else 4.7
  else:
   if want=='std':cost=1 if g&2 else 3.8
   elif want=='mixto':cost=1 if g&2 else 1.9
   else:cost=1.1 if g&1 else 2
   if v>=160:cost*=.9
  append(key,ty,p,'via',cost)
 if not segments:return [[start,end,'calculo',0,0]]
 adj=collections.defaultdict(list)
 scale=tuple(sc*1e-6)
 def dist(a,b):return math.hypot((a[0]-b[0])*scale[0],(a[1]-b[1])*scale[1])
 def connect(a,b,source,kind,key,cost):
  d=dist(a,b)
  if d<1e-8:return
  adj[a].append((b,d*cost,source,kind,key))
  adj[b].append((a,d*cost,source,kind,key))
 endpoints=set()
 for key,ty,pts,source,cost in segments:
  for a,b in zip(pts,pts[1:]):connect(a,b,source,ty,key,cost)
  if source!='via':endpoints.update([pts[0],pts[-1]])
 points=list(adj)
 coords=np.array(points)*scale
 tree=cKDTree(coords)
 for a in points:
  if len(adj[a])!=1 and a not in endpoints:continue
  for i in tree.query_ball_point(np.array(a)*scale,.075):
   b=points[i]
   if math.dist(a,b)>0:connect(a,b,'calculo',0,0,14)
 # Unir las islas de obra al punto físico más próximo. Solo los pares sin
 # continuidad pueden recibir el coste de un enlace de plataforma modelado.
 roots={}
 def get(x):
  if x not in roots:roots[x]=x
  if roots[x]!=x:roots[x]=get(roots[x])
  return roots[x]
 for a,v in adj.items():
  for b,*_ in v:
   x,y=get(a),get(b)
   if x!=y:roots[y]=x
 clouds=collections.defaultdict(list)
 for a in points:clouds[get(a)].append(a)
 source_points={a for a in points if any(w[2]!='via' for w in adj[a])}
 starts=[tuple(round(c*1e6)for c in t)for t in (start,end)]
 if row['plan']:
  # Solo incluir manchas de obra y accesos que tengan continuidad o
  # empalmen con una cabecera.
  groups=[pts for pts in clouds.values() if any(a in source_points or min(dist(a,k)for k in starts)<1 for a in pts)]
 else:groups=[pts for pts in clouds.values() if len(pts)>30 or any(min(dist(a,k)for k in starts)<1 for a in pts)]
 groups.extend([[t]for t in starts])
 # Evitar que quede fuera una cabecera si una vía acaba a poca distancia.
 for a in starts:
  for i in tree.query(np.array(a)*scale,k=min(len(points),50))[1].reshape(-1):
   if dist(a,points[int(i)])<1:connect(a,points[int(i)],'calculo',0,0,13)
 coords=[np.array(pts)*scale for pts in groups]
 trees=[cKDTree(pts)for pts in coords]
 for i,group in enumerate(groups):
  for j in range(i):
   di,ix=trees[j].query(coords[i])
   k=int(np.argmin(di))
   if di[k]>.08 and not row['plan']:continue
   if di[k]>12 and j<len(groups)-2 and i<len(groups)-2:
    # Permitir saltos largos solo entre dos islas de la misma propuesta.
    if not any(a in source_points for a in group)or not any(a in source_points for a in groups[j]):continue
   connect(group[k],groups[j][int(ix[k])],'calculo',0,0,10.5)
 src,dst=starts
 prev={};costs={src:0};heap=[(0,src)]
 while heap:
  d,p=heapq.heappop(heap)
  if d!=costs[p]:continue
  if p==dst:break
  for b,c,k,ty,wid in adj[p]:
   if d+c<costs.get(b,math.inf):
    prev[b]=(p,k,ty,wid)
    costs[b]=d+c
    heapq.heappush(heap,(d+c,b))
 if dst not in prev:
  return [[a,b,'base' if not row['plan'] else 'calculo',0,0] for a,b in zip(ref,ref[1:])]
 plain=lambda a:[a[0]/1e6,a[1]/1e6]
 out=[]
 while dst in prev:
  a,k,ty,wid=prev[dst]
  out.append([plain(a),plain(dst),k,ty,wid])
  dst=a
 return out[::-1]

for row in BASE:
 edges=line(row)
 row['edges']=edges
 totals=collections.Counter()
 for a,b,k,ty,wid in edges:
  d=math.hypot((a[0]-b[0])*111.195*math.cos(math.radians((a[1]+b[1])*.5)),(a[1]-b[1])*111.195)
  totals[k]+=d
  if ty:totals[['','tun','viaD'][ty]]+=d
 print(row['id'],len(edges),{k:round(v,2)for k,v in totals.items()},flush=True)
(OUT/'ejes.json').write_text(json.dumps({'nodes':NODES,'rows':BASE},separators=(',',':'),ensure_ascii=False))
