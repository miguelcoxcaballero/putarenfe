"""Plano de La Sagrera: andenes de alta velocidad con sus ejes de OpenStreetMap, vestíbulo intermedio y Cercanías debajo.
   python3 -I sagrera.py osm.json salida.json"""
import json,math,sys
LAT,LON,B=41.42302,2.19447,193.45;R=math.radians(B);K=111320*math.cos(math.radians(LAT));X0=11.15
d=json.load(open(sys.argv[1]));roads=[];blocks=[];parks=[]
def conv(w):
    o=[]
    for g in w['geometry']:
        e,n=(g['lon']-LON)*K,(g['lat']-LAT)*111050;p=[round(-e*math.cos(R)+n*math.sin(R)-X0),round(e*math.sin(R)+n*math.cos(R))]
        if not o or o[-1]!=p:o.append(p)
    return o
area=lambda p:abs(sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(p,p[1:])))/2
T={'primary','secondary','tertiary','residential','living_street','unclassified','trunk','primary_link','secondary_link','tertiary_link'}
caja=lambda p:any(-48<x<48 and -235<z<235 for x,z in p)
for w in d['elements']:
    t=w.get('tags') or {}
    if w['type']!='way':continue
    p=conv(w)
    if t.get('highway') in T and not t.get('tunnel') and len(p)>1 and min(math.hypot(*q) for q in p)<480 and not caja(p):roads.append(dict(type=t['highway'],points=p))
    elif 'building' in t and len(p)>3 and area(p)>90 and not caja(p):blocks.append(p)
    elif t.get('leisure')=='park' and len(p)>3 and not caja(p):parks.append(p)
for s in(-1,1):print(s,'manzanas junto al patio',len([b for b in blocks if any(46<s*x<125 and abs(z)<75 for x,z in b)]),'calles',len([b for b in roads if any(46<s*x<125 and abs(z)<75 for x,z in b['points'])]))
V=[('1',-32.35),('2',-28.25),('3',-12.25),('4',-8.15),('5',7.85),('6',12.25),('7',27.85),('8',32.35)]
via=lambda n,x,l,t,g,L=205:dict(n=n,x=x,z0=-L,z1=L,level=l,type=t,through=True,gauge=g)
C=[('11',-16),('12',-5),('13',5),('14',16)]
an=lambda t,x,w,l,dd=400:dict(tracks=t,x=x,z=0,w=w,d=dd,level=l)
F=[]
f=lambda k,n,x,z,w,dd,l,**m:F.append(dict(kind=k,name=n,x=x,z=z,w=w,d=dd,level=l,**m))
AV=[('Andén de la vía 1',-37.6,2.6),('Andén de las vías 2 y 3',-20.25,2.8),('Andén de las vías 4 y 5',-.15,2.8),('Andén de las vías 6 y 7',20.05,2.8),('Andén de la vía 8',37.6,2.6)]
for n,x,a in AV:
    f('escalator',n,x-1.7,-22,1.6,14,'N1',to='P0');f('escalator',n,x+.2,-22,1.6,14,'N1',to='P0');f('stairs',n,x,20,a,13,'N1',to='P0',angle=180);f('lift','Ascensor',x,0,2.4,2.4,'N1',to='P0')
for n,x in [('Cercanías, vías 11 y 12',-10.5),('Cercanías, vías 13 y 14',10.5)]:
    f('escalator',n,x-1,-44,1.6,14,'N2',to='N1');f('stairs',n,x,44,2.8,13,'N2',to='N1',angle=180);f('lift','Ascensor',x,-31,2.4,2.4,'N2',to='N1')
S=-1
f('entry','Patio intermodal',S*88.4,0,8,1.8,'P0',angle=90);f('entry','Acceso norte',S*72,33.4,6,1.8,'P0',angle=180);f('entry','Acceso sur',S*72,-33.4,6,1.8,'P0')
f('escalator','Vestíbulo',S*66,-10,1.8,14,'N1',to='P0',angle=90);f('escalator','Vestíbulo',S*66,-13,1.8,14,'N1',to='P0',angle=90);f('stairs','Vestíbulo',S*66,8,4,13,'N1',to='P0',angle=90);f('lift','Ascensor del vestíbulo',S*60,16,2.6,2.6,'N1',to='P0')
f('ticket','Billetes',S*74,24,9,3,'P0');f('cafe','Cafetería',S*78,-23,9,8,'P0');f('info','Información',S*80,8,3,2,'P0')
f('cafe','Cafetería',30,-52,10,8,'N1');f('wc','Aseos',34,52,7,5,'N1');f('info','Información',-48,0,3,2,'N1')
p=dict(id='sagrera',city='bcn',codes=['sagrera'],name='Barcelona La Sagrera',lat=41.42302,lon=2.19447,file='sagrera.json',source='https://www.openstreetmap.org/#map=17/41.42302/2.19447',tier='plan',
 sources=[dict(title='Vías y calles de La Sagrera',url='https://www.openstreetmap.org/#map=17/41.42302/2.19447')],
 notes='Ejes de las vías de alta velocidad según OpenStreetMap. El reparto de andenes, las escaleras y el vestíbulo son orientativos: el proyecto de detalle no está publicado.',
 bearing=B,kind='through',style='modern',levels=[dict(id='N2',name='Cercanías',y=-14.5),dict(id='N1',name='Vestíbulo',y=-7),dict(id='P0',name='Andenes de alta velocidad y patio',y=0)],
 tracks=[via(n,x,'P0','av',1435) for n,x in V]+[via(n,x,'N2','cer',1668,130) for n,x in C],
 platforms=[an(['1'],-37.9,7.8,'P0'),an(['2','3'],-20.25,12.7,'P0'),an(['4','5'],-.15,12.7,'P0'),an(['6','7'],20.05,12.3,'P0'),an(['8'],37.9,7.8,'P0'),an(['11','12'],-10.5,7.7,'N2',240),an(['13','14'],10.5,7.7,'N2',240)],
 halls=[dict(name='Pabellón del patio intermodal',x=S*70,z=0,w=36,d=66,level='P0',h=6.4,style='modern'),dict(name='Vestíbulo de La Sagrera',x=-16,z=0,w=118,d=128,level='N1',h=6,style='modern')],
 roofs=[],features=F,origin=dict(lat=LAT+(-0)/111050,lon=LON),attribution='© OpenStreetMap contributors · ODbL 1.0',license='https://opendatacommons.org/licenses/odbl/1-0/',urban=dict(roads=roads,rails=[],blocks=blocks,parks=parks,water=[]))
# El origen se corre hasta el centro de la caja.
e,n=-X0*math.cos(R),X0*math.sin(R);p['origin']=dict(lat=round(LAT+n/111050,7),lon=round(LON+e/K,7))
json.dump(p,open(sys.argv[2],'w'),ensure_ascii=False,separators=(',',':'));print(len(roads),len(blocks),len(parks),len(json.dumps(p)))
