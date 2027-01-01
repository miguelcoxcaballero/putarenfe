"""Muestrario de pavimentos del modo construir: reúne los suelos de todos los modelos y dibuja su muestra.
   python3 tools/estaciones/suelos.py   →  dist/complementos/suelos/catalogo.json y <id>.webp"""
import gzip,json,os,struct
import numpy as np
from PIL import Image
D=os.path.join(os.path.dirname(__file__),'../../dist/complementos/');S=D+'suelos/';os.makedirs(S,exist_ok=True)
LISTA='''
serie terrazo|Terrazo claro|De serie
serie granito-pulido|Granito pulido|De serie
serie marmol-crema|Mármol crema|De serie
serie marmol-rojo|Mármol rojo|De serie
serie granito|Granito de andén|De serie
serie roble|Tarima de roble|De serie
serie asfalto|Asfalto|De serie
serie hormigon|Hormigón|De serie
serie podotactil|Botones podotáctiles|De serie
17000 suelo-cercanias|Granito de Cercanías|Chamartín
17000 suelo-rojo|Hormigón rojo|Chamartín
17000 piedra-pasarela|Piedra blanca|Chamartín
17000 piedra-clara|Piedra clara|Chamartín
17000 garbancillo|Garbancillo|Chamartín
17000 terrazo-pasillo|Terrazo del pasillo|Chamartín
17000 terrazo-ave|Terrazo de alta velocidad|Chamartín
17000 pavimento-oscuro|Adoquín oscuro|Chamartín
17000 pavimento-claro|Adoquín claro|Chamartín
60000 suelo-vestibulo|Piedra del vestíbulo|Atocha
60000 suelo-anden|Gran losa de andén|Atocha
60000 solado-exterior|Solado de la plaza|Atocha
60000 suelo-nave|Granito de la nave|Atocha
71801 plaza-sants|Losa de la plaza|Sants
71801 terrazo-anden|Terrazo de andén|Sants
71801 crema-sants|Mármol crema|Sants
71801 rojo-sants|Mármol rojo|Sants
71801 moqueta|Moqueta de sala|Sants
71801 goma|Goma de botones|Sants
79400 fr-marmol|Mármol del vestíbulo|França
79400 fr-anden|Terrazo de andén|França
79400 fr-hueso|Terrazo hueso|França
79400 fr-verde|Terrazo verde|França
79400 fr-basalto|Terrazo negro|França
65000 nord-mosaico|Mosaico|València Nord
65000 nord-piedra|Piedra blanca|València Nord
65000 nord-gris|Caliza gris|València Nord
65000 nord-pavimento|Terrazo crema|València Nord
03216 js-losa|Granito gris|Joaquín Sorolla
03216 js-anden|Granito de andén|Joaquín Sorolla
03216 js-porche|Granito del porche|Joaquín Sorolla
04040 cuarcita|Cuarcita|Zaragoza Delicias
51003 sj-vestibulo|Piedra del vestíbulo|Santa Justa
51003 sj-anden|Piedra de andén|Santa Justa
51003 adoquin|Adoquín|Santa Justa
54413 mz-marfil|Losa marfil|María Zambrano
54413 mz-gris|Losa gris|María Zambrano
54413 mz-rosa|Losa rojiza|María Zambrano
54413 mz-verde|Losa verde|María Zambrano
54413 mz-anden|Granito de andén|María Zambrano
54413 mz-plaza|Piedra de la plaza|María Zambrano
54413 mz-losa|Granito gris|María Zambrano
13200 ab-recinto|Granito del vestíbulo|Abando
13200 ab-anden|Granito de andén|Abando
13200 ab-fondo|Granito dorado|Abando
13200 ab-plaza|Piedra de la plaza|Abando
13200 ab-taracea|Granito negro|Abando
92102 to-barro|Barro cocido|Toledo
92102 to-borde|Granito claro|Toledo
92102 to-acera|Piedra de la acera|Toledo'''.strip().split('\n')
comun=json.load(open(D+'estaciones3d/materiales.json'))
comun['roble']={'tex':'madera','mapas':'cno','lado':[.6,2.4],'losa':[.14,1.6],'traba':0,'junta':.0016,'rejunte':[.05,.035,.022],'rug':[.3,.6],'color':[1.25,1.1,.92],'relieve':.5,'macro':.06,'tono_losa':.14,'pisado':.08}
_c={}
def fichas(c):
    if c=='serie':return comun
    if c not in _c:
        b=open(D+f'estaciones3d/modelos/{c}/geo.bin','rb').read()
        if b[:2]==b'\x1f\x8b':b=gzip.decompress(b)
        cab=json.loads(b[8:8+struct.unpack('<I',b[4:8])[0]])
        _c[c]={**comun,**cab.get('materiales',{}),**json.load(open(D+f'estaciones3d/modelos/{c}/ficha.json')).get('materiales',{})}
    return _c[c]
_t={}
def tex(n):
    if n not in _t:_t[n]=(np.asarray(Image.open(D+f'acabados/texturas/{n}_c.webp').convert('RGB'),float)/255)**2.2
    return _t[n]
def muestra(f,W=208,H=132,ancho=2.6):
    k=2;w,h=W*k,H*k;L=f.get('losa')
    if L and max(L)<.1:ancho=.5
    elif L and max(L)>2.3:ancho=max(L)*1.25
    u,v=np.meshgrid((np.arange(w)+.5)/w*ancho,(np.arange(h)+.5)/w*ancho);l=f.get('lado') or 1;l=l if isinstance(l,list) else [l,l]
    qu,qv=u.copy(),v.copy();tono=np.ones_like(u);J=np.zeros_like(u)
    if L:
        fila=np.floor(v/L[1]);g=u/L[0]+fila*f.get('traba',0);col=np.floor(g)
        az=lambda a,b:np.modf(np.abs(np.sin(col*a+fila*b)*43758.5453))[0]
        qu+=az(127.1,311.7)*13.7;qv+=az(269.5,183.3)*13.7;tono+=(az(419.2,371.9)-.5)*2*f.get('tono_losa',.03)
        d=np.minimum((.5-np.abs(np.modf(g)[0]-.5))*L[0],(.5-np.abs(np.modf(v/L[1])[0]-.5))*L[1]);a=max(f.get('junta',.003)/2,ancho/w*.55)
        J=np.clip(1-d/a*.8,0,1)*(.45 if f.get('junta',.003)<.004 else .8)
    if f.get('tex'):
        t=tex(f['tex']);c=t[((qv/l[1])%1*t.shape[0]).astype(int)%t.shape[0],((qu/l[0])%1*t.shape[1]).astype(int)%t.shape[1]]
    else:c=np.ones((h,w,3))
    c=c*np.array(f.get('color',[1,1,1]))*tono[...,None]
    c=c*(1-J[...,None])+np.array(f.get('rejunte',[.2,.2,.2]))*J[...,None]
    c*=(1.12-.22*(u/ancho+v/ancho))[...,None]*1.15
    im=Image.fromarray((np.clip(c,0,1)**(1/2.2)*255).astype('uint8')).resize((W,H),Image.LANCZOS)
    return im
sale=[]
for l in LISTA:
    c,r=l.split(' ',1);k,n,lugar=r.split('|');f=dict(fichas(c)[k]);f.pop('media',None);i=(c+'-' if c!='serie' else 's-')+k
    sale.append({'id':i,'nombre':n,'lugar':lugar,'material':k,'ficha':f});muestra(f).save(S+i+'.webp',quality=78,method=6)
json.dump({'suelos':sale},open(S+'catalogo.json','w'),ensure_ascii=False,separators=(',',':'))
print(len(sale),sum(os.path.getsize(S+x) for x in os.listdir(S))//1024,'KB')
