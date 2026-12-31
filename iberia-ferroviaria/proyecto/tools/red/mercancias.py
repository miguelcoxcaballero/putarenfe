"""Conectar las zonas de carga del juego a vías existentes del ancho ibérico.

Genera atlas/logistica.bin. Necesita los intermedios de ferrocarriles.py y
terminales_osm.py para los mismos PBF y las coordenadas de pulso.js. Un puerto
sin acceso queda en el catálogo, con el fin de poder construirle el acceso.
Uso: python tools/red/mercancias.py <directorio de trabajo>
"""
import os,math,sys,subprocess,json,gzip,collections
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra
TOOLS=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(TOOLS),str(TOOLS/'planos')]
from build_timetable import encode_polyline,simplify,hav,length_km
from vigencias import vigencia
DIST=TOOLS.parent/'dist'
cache=Path(sys.argv[1])
work=cache/'logistica'
out=DIST/'red/atlas/logistica.bin'
sources=json.loads(subprocess.check_output(['node','--input-type=module','-e',
 'import {_interno} from "./complementos/proposito/pulso.js";console.log(JSON.stringify(_interno.CARGA))'],cwd=DIST))
extra=[
 ('Madrid · Vicálvaro',-3.579407,40.422014,7,9),('Madrid · Abroñigal',-3.677716,40.388930,6,6),
 ('Torrejón de Ardoz · Cargas',-3.478697,40.442494,3,3),('Murcia · Mercancías',-1.192812,37.968906,5,4),
 ('Lleida · Pla de Vilanoveta',.6592,41.6179,4,4),('León · Clasificación',-5.5907,42.5825,4,5),
 ('Teruel',-1.1130,40.3426,2,2),('Lugo',-7.5535,43.0165,2,2),
 ('Granada',-3.6171,37.1842,3,3),('Palencia',-4.5371,42.0185,3,3),
 ('Mérida · Expacio',-6.358157,38.825161,3,3),('Barcelona · Can Tunis',2.126176,41.344371,5,8),
 ('Sevilla · La Negrilla',-5.935434,37.380512,4,5),('Tarragona · Clasificación',1.2273,41.1193,4,5),
 ('Irun',-1.8016,43.342,4,6),('Burgos · Villafría',-3.6154,42.3645,3,4),
 ('Portbou',3.1591,42.424,4,5),('Noáin · Terminal',-1.6375,42.7556,3,5),
 ('Castejón de Ebro',-1.6892,42.1749,2,3),('València · Fuente de San Luis',-.3681,39.4412,7,10),
 ('Bilbao · Santurtzi',-3.0253,43.3301,4,4),('Valladolid · Campo Grande',-4.7271,41.6387,3,4),
 ('Sevilla · Majarabique',-5.958427,37.458967,4,6),('San Roque · Mercancías',-5.435583,36.232852,4,5),
 ('La Llagosta · Mercaderies',2.200305,41.51025,5,6),('Alcázar de San Juan · Mercancías',-3.211299,39.400745,4,5),
 ('Monzón · Intermodal',.157053,41.914328,4,4),('Silla · Base',-.416742,39.361916,4,5)]
for name,x,y,w,t in extra:sources.append(dict(i=len(sources),nombre=name,lon=x,lat=y,peso=w,trenes=t))
# Identificadores y puntos de carga comprobados sobre los haces OSM. En las
# zonas industriales se representa el intercambio ferroviario, no una empresa.
anchors={
 0:(-5.4370,36.1316),1:(-.3301,39.447),2:(2.169721,41.363006),3:(-3.060723,43.344724),7:(-.925823,37.574919),
 8:(-6.911878,37.266593),9:(-5.990624,37.366072),10:(-6.2383,36.5347),11:(-4.4292,36.7066),14:(-5.7002,43.5615),
 16:(-3.844126,43.421743),17:(-1.9151,43.3192),18:(-8.7061,42.2468),
 21:(-8.2520,43.4852),22:(-1.040846,41.640293),23:(-3.570279,40.431159),25:(-2.741931,42.851648),
 27:(-4.6950,37.0810),29:(-2.940439,42.691823),32:(-4.850473,37.867031),36:(-.418901,39.316942),40:(-5.722605,43.541762)
}
titles={0:'Algeciras · Puerto',1:'València · Puerto',2:'Barcelona · Morrot',3:'Bilbao · Mercancías',
 4:'Sagunt · Puerto',5:'Castelló · Puerto',6:'Tarragona · Puerto',7:'Cartagena · Escombreras',8:'Huelva · Puerto',
 9:'Sevilla · Puerto',10:'Bahía de Cádiz',11:'Málaga · Puerto',12:'Motril · Puerto',13:'Almería · Puerto',14:'Gijón · El Musel',
 15:'Avilés · Puerto',16:'Santander · Muriedas',17:'Pasaia · Puerto',18:'Vigo · Guixar',19:'Marín · Puerto',
 20:'A Coruña · Puerto exterior',21:'Ferrol · Puerto',22:'Zaragoza · PLAZA',23:'Coslada · Puerto seco',24:'Azuqueca · Puerto seco',
 25:'Vitoria · Júndiz',26:'Badajoz · Plataforma',27:'Antequera · Bobadilla',28:'Illescas',29:'Miranda de Ebro',
 30:'Venta de Baños',31:'Monforte de Lemos',32:'Córdoba · El Higuerón',33:'Linares · Vadollano',
 34:'Figueruelas · Automoción',35:'Martorell · Automoción',36:'Almussafes · Automoción',37:'Pamplona · Landaben',
 38:'Valladolid · Automoción',39:'Palencia · Villamuriel',40:'Gijón · Veriña',41:'Puertollano · Complejo industrial',
 42:'Vila-real · Cerámica',43:'Zaragoza · El Burgo de Ebro'}
allways={}
for f in sorted((cache/'red').glob('*.ndjson')):
 for line in f.open():
  row=json.loads(line)
  if row[1] and not row[1]&1:continue
  allways[row[0]]=row[1:]+[False]
for f in sorted(work.glob('*.ndjson')):
 for line in f.open():
  if not line.startswith('["v"'):continue
  _,ident,gauge,v,pts,typ,name,cat=json.loads(line)
  if gauge and '1668' not in gauge and '167' not in gauge:continue
  allways[ident]=[1,1 if '3000' in v else 0,25 if typ=='yard' else 40,0,0,pts,True]
idx={};nodes=[];yards=set();arcs={}
def node(p):
 key=tuple(p)
 if key in idx:return idx[key]
 i=len(idx);idx[key]=i;nodes.append([key[0]*1e-6,key[1]*1e-6]);return i
for wid,(g,e,speed,main,ty,pts,yard) in allways.items():
 seq=[node(p) for p in pts]
 if yard:yards.update(seq)
 for a,b in zip(seq,seq[1:]):
  if a==b:continue
  km=hav(*nodes[a],*nodes[b])
  if km<=0:continue
  key=(min(a,b),max(a,b))
  arcs[key]=(km,int(e==1),max(15,min(120,speed or 105)),ty,int(yard),float(not main))
del idx,allways
scale=np.array([85,111.2]);xy=np.asarray(nodes)*scale
tree=cKDTree(xy)
yard_nodes=sorted(yards)
yard_tree=cKDTree(xy[yard_nodes])
# Uniones entre las dos vías de la misma plataforma, y pequeños cortes por
# límites de extractos. No se crean enlaces rectos entre localidades.
degree=collections.Counter()
for a,b in arcs:degree[a]+=1;degree[b]+=1
for i in [i for i in degree if degree[i]==1]:
 dd,jj=tree.query(xy[i],k=5,distance_upper_bound=.028)
 for d,j in zip(dd,jj):
  if not math.isfinite(d):break
  j=int(j);key=min(i,j),max(i,j)
  if i==j or key in arcs:continue
  arcs[key]=(d,0,22,0,int(i in yards),2.)
  break
v=np.array(list(arcs),np.int32)
k=np.array(list(arcs.values()),np.float64)
km,e,vmax,ty,yard,branch=k.T
def network(electric):
 base=km*(120/vmax)**.48*(1+.1*branch+yard*2.15)
 price=base+km*(1-e)*(0 if not electric else 17)
 return csr_matrix((price,(v[:,0],v[:,1])),shape=(len(nodes),len(nodes)))
print('arcos',len(arcs),'vértices',len(nodes),'patio',len(yards),flush=True)
diesel=network(False);wire=network(True)
hubs=[]
for q in sources:
 i=q['i']
 name=titles.get(i,q['nombre'])
 target=anchors.get(i,(q['lon'],q['lat']))
 d,h=yard_tree.query(np.array(target)*scale)
 near=tree.query(np.array(target)*scale)
 if d<2.8 and d<near[0]+1.6:h=yard_nodes[int(h)]
 else:d,h=near
 h=int(h) if d<4.2 and i!=12 else -1
 point=nodes[h] if h!=-1 else target
 hubs.append(dict(id='mg'+str(i),name=name,lon=round(point[0],6),lat=round(point[1],6),weight=q['peso'],trains=q['trenes'],
                  node=h,source=i if i<44 else None,spur=h in yards))
 print(i,name,*point,'d',round(d,2),'carga' if h in yards else 'línea' if h!=-1 else 'sin vía',flush=True)
targets=[]
# Las conexiones de andén comparten la misma lista y correcciones que
# los viajeros. Un traslado de estación no puede dejar un ramal colgando.
stations=json.loads(gzip.decompress((DIST/'red/atlas/calendario.bin').read_bytes()))['stations']
corrections=json.loads(gzip.decompress((DIST/'red/atlas/trayectos.bin').read_bytes()))['corrections']
for idx,s in enumerate(stations):
 pt=corrections.get(s[0],s[2:])[:2]
 d,h=tree.query(np.array(pt)*scale)
 if d<=.22 and h not in yards:targets.append((int(h),idx))
# Misma estructura para las rutas de acercamiento a la red jugable y los
# corredores puerto a puerto. El coste real del tren lo modela el motor JS.
def route(a,b,A,D,pred,kind):
 if not math.isfinite(D[b]) or b==a:return None
 seq=[b]
 while pred[seq[-1]]>=0:seq.append(int(pred[seq[-1]]))
 if seq[-1]!=a:return None
 seq.reverse()
 if len(seq)<2:return None
 pts=[nodes[i] for i in seq]
 d0=hav(*pts[0],*pts[-1])
 dist=0;deck=0;tunnel=0;shunt=0;off=0;mins=0;yard=0;seam=0
 for u,v in zip(seq,seq[1:]):
  km,e,speed,ty,y,branch=arcs[min(u,v),max(u,v)]
  dist+=km;deck+=km*(ty==2);tunnel+=km*(ty==1)
  mins+=60*km/speed
  if branch==2:seam+=km
  if not e:
   if y:shunt+=km
   elif branch!=2:off+=km
  if y:yard+=km
 if dist<.03 or dist>d0*2.8+14:return None
 if kind=='hub' and dist>90:return None
 if yard>dist*.38+12:return None
 if seam>max(.25,dist*.008):return None
 electric=off<=max(.055,dist*.002) and shunt<12 and dist>shunt
 pts=simplify(pts,.000068)
 return dict(geom=encode_polyline(pts),km=round(dist,3),v=max(25,min(120,round(dist*60/mins))),
      tunnel=round(tunnel,2),bridge=round(deck,2),shunt=round(shunt,3),yards=round(yard,3),e='3kv' if electric else 'no',
      gap=round(seam,3),off=round(off,2),**vigencia(pts))
links=[]
for i,h in enumerate(hubs):
 a=h['node']
 if a<0:continue
 opts=[]
 for j,g in enumerate(hubs):
  if i>=j or g['node']<0:continue
  d=hav(*nodes[a],*nodes[g['node']])
  opts.append((d,g))
 wanted=sorted(opts,key=lambda pair:pair[0])[:5]
 for d,g in opts:
  other=int(g['id'][2:])
  if d<220 or any('dlon' in s and hav(s['dlon'],s['dlat'],t['lon'],t['lat'])<16 for s,t in ((sources[i],g),(sources[other],h))):
   if (d,g) not in wanted:wanted.append((d,g))
 # Los accesos al grafo de viajeros permiten encaminar trenes por las obras del jugador.
 junctions=sorted((hav(*nodes[a],*nodes[b]),b,idx)for b,idx in targets if b!=a)[:24]
 day,prev=dijkstra(diesel,directed=False,indices=a,return_predecessors=True)
 dc,prevc=dijkstra(wire,directed=False,indices=a,return_predecessors=True)
 def link(b,target,kind):
  val=route(a,b,diesel,day,prev,kind)
  if val is None:return
  val.update(a=h['id'],b=target);links.append(val)
  if val['e']=='3kv':return
  alt=route(a,b,wire,dc,prevc,kind)
  if alt and alt['e']=='3kv' and alt['km']<1.6*val['km']+8:
   alt.update(a=h['id'],b=target);links.append(alt)
 count=0
 for d,b,idx in junctions:
  before=len(links)
  link(b,idx,'hub')
  if len(links)>before:count+=1
  if count>=7:break
 for d,g in wanted:link(g['node'],g['id'],'pair')
 print('listo',i,len(links),flush=True)
for h in hubs:
 del h['node']
 h['linked']=any(h['id'] in [l['a'],l['b']] for l in links)
data={'v':1,'terminals':hubs,'links':links}
raw=json.dumps(data,ensure_ascii=False,separators=(',',':')).encode()
(work/'red.json').write_bytes(raw)
compressed=gzip.compress(raw,compresslevel=7,mtime=0)
print('zonas enlazadas',sum(h['linked']for h in hubs),'enlaces',len(links),'eléctricos',sum(k['e']=='3kv'for k in links),len(compressed))
if len(sys.argv)>2 and sys.argv[2]=='--publicar':out.write_bytes(compressed)
else:(work/'logistica.bin').write_bytes(compressed)
