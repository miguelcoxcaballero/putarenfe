"""Graba la megafonía por fragmentos con voces sintéticas libres.

  python voces.py es|en|ca|va|gl|eu  nombres.json  carpeta_de_voces  salida  [--muestra]
  … --solo=p:ouigo,p:iryo   regraba esas claves y las añade a la salida existente

Español: es_ES-sharvard-medium, locutora F (Sharvard, CC BY 3.0). Inglés: en_GB-cori-high
(LibriVox, dominio público). Ambas de rhasspy/piper-voices. El inglés dice los nombres con
la fonética española, adaptada a los sonidos que conoce esa voz.
Las demás lenguas, en regionales.py. El tono sube un poco sobre la voz original para acercarse al
registro claro y plano de una megafonía ferroviaria.
Cada fragmento es un MP3 dentro de un único .bin; el .json guarda dónde empieza y cuánto mide.
"""
import sys,json,re,subprocess,unicodedata,io
import numpy as np
from scipy.signal import butter,sosfilt
from piper_tts import PiperVoice
from piper_tts.config import SynthesisConfig
from regionales import textos,clave as _c
LANG,NOMBRES,VOCES,SALIDA=sys.argv[1:5];MUESTRA='--muestra' in sys.argv
es=PiperVoice.load(f'{VOCES}/es_ES-sharvard-medium.onnx')
en=PiperVoice.load(f'{VOCES}/en_GB-cori-high.onnx') if LANG=='en' else None
propia=PiperVoice.load(f'{VOCES}/'+{'ca':'ca_ES-upc_ona-medium','va':'ca_ES-upc_ona-medium','eu':'eu_ES-maider-medium'}[LANG]+'.onnx') if LANG in('ca','va','eu') else None
if LANG=='va': propia.config.espeak_voice='ca-va'
# Tono: se sintetiza más despacio y se remuestrea, así no aparecen artefactos.
TONO=dict(es=1.1,gl=1.1,en=1.07,ca=1.13,va=1.13,eu=1.11)[LANG]
CFG=SynthesisConfig(speaker_id=1 if LANG=='es' else None,length_scale=dict(es=1.07,gl=1.08,en=1.05,ca=1.06,va=1.06,eu=1.06)[LANG]*TONO,noise_scale=.3,noise_w_scale=.22)
SR=22050
# Gallego: voz Celtia del Proxecto Nós (Apache 2.0, modelo VITS que lee letras, siempre en minúscula).
if LANG=='gl':
    import onnxruntime
    from scipy.signal import resample_poly
    NOS=onnxruntime.InferenceSession(f'{VOCES}/gl_ES-celtia.onnx');LETRAS=json.load(open(f'{VOCES}/gl_ES-celtia.json'))['phoneme_id_map']
def celtia(t):
    t=''.join(c if c in LETRAS else unicodedata.normalize('NFD',c)[0] for c in t.lower());ids=[77]
    for c in t:
        if c in LETRAS: ids+=[LETRAS[c],77]
    a=NOS.run(None,{'input':np.array([ids],np.int64),'input_lengths':np.array([len(ids)],np.int64),'scales':np.array([.5,1.1*TONO,.5],np.float32)})[0].squeeze()
    return resample_poly(a,441,320).astype(np.float32)
def clave(s): return re.sub(r'[^a-z0-9]+',' ',unicodedata.normalize('NFD',s.lower()).encode('ascii','ignore').decode()).strip()
def dicho(n):
    s=re.sub(r'([^\s/-]+(?: [^\s/-]+)?)/[^\s-]+',r'\1',n)
    for a,b in [('M.Z.','María Zambrano'),(' J. ',' Joaquín '),(' P.V.',''),(' N. Langreo-N. Llangréu',''),('Polidep.','Polideportivo'),('Intermod.','Intermodal'),
        ('TGV','te ge uve'),('T4','te cuatro'),('Sector 3','Sector tres'),('Pta.','Puerta'),('Avda.','Avenida')]: s=s.replace(a,b)
    s=re.sub(r'\bAV$','Alta Velocidad',s)
    s=re.sub(r"\b([LlDd])'",lambda m:m[1],s)
    for a,b in [('l·l','l'),('ny','ñ'),('ç','s'),('tx','ch'),('Tx','Ch'),('tz','ts'),('à','á'),('è','é'),('ò','ó'),('Puig','Puch'),('Xàt','Chát'),('Xát','Chát'),('ï','i')]: s=s.replace(a,b)
    return re.sub(r'\s+',' ',s.replace('-',' ')).strip()
UN='cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve'.split()
def nes(n,f=False):
    s=UN[n] if n<30 else ['treinta','cuarenta','cincuenta','sesenta'][n//10-3]+(' y '+UN[n%10] if n%10 else '')
    return re.sub(r'uno$','una',s) if f else s
EU='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
def nen(n): return EU[n] if n<20 else ['twenty','thirty','forty','fifty','sixty'][n//10-2]+(' '+EU[n%10] if n%10 else '')
d=json.load(open(NOMBRES));fin=[n for n,_ in d['fin']];todas=d['todas']
LINEAS=['C1','C2','C3','C4','C4a','C4b','C5','C5a','C6','C7','C8','C8a','C8b','C9','C10']+['R%d'%i for i in (1,2,3,4,8,11,13,14,15,16,17)]+['RG1','RT1','RT2','RL3','RL4','T1']
def letra(l):
    m=re.match(r'([A-Z]+)(\d+)([a-z]?)',l);t={'C':'ce','R':'erre','RG':'erre ge','RT':'erre te','RL':'erre ele','T':'te'}[m[1]]
    return f'{t} {nes(int(m[2]))}'+({'a':' a','b':' be'}.get(m[3],''))
c={}
def parte(l): m=re.match(r'([A-Z]+)(\d+)([a-z]?)',l);return m[1],int(m[2]),m[3]
if LANG in('ca','va','gl','eu'): c=textos(LANG,fin,LINEAS,parte,dicho)
elif LANG=='es':
    for k,t in dict(ave='Tren ave,',avlo='Tren avmi,',avant='Tren Avánt,',alvia='Tren alvia,',intercity='Tren intersiti,',euromed='Tren euroméd,',md='Tren de Media Distancia,',regional='Tren regional,',cercanias='Tren de Cercanías,',ouigo='Tren uí uí,',iryo='Tren yá iré,',tren='Tren,').items(): c['p:'+k]=t
    for l in LINEAS: c['l:'+l]=('Tren de Retardíes, línea ' if l[0]=='R' else 'Tren de Cercanías, línea ')+letra(l)+','
    for h in range(24):
        c[f'h:{h}']='efectuará su salida a '+('las ' if h!=1 else 'la ')+nes(h,True)+' horas'
    for m in range(1,60): c[f'm:{m}']='y '+nes(m)+' minutos,' if m>1 else 'y un minuto,'
    for v in range(1,41): c[f'v:{v}']=f'por la vía {nes(v)}.';c[f'V:{v}']=f'estacionado en vía {nes(v)},'
    for r in list(range(5,61,5)): c[f'r:{r}']=f'circula con un retraso aproximado de {nes(r)} minutos.'
    c.update({'f:atencion':'Atención, por favor.','f:proximo':'Próxima salida.','f:llegada':'va a efectuar su entrada','f:enbreve':'va a efectuar su salida.','f:entra':'Próximo tren.',
      'f:disculpas':'Disculpen las molestias.','f:acceso':'Rogamos a los señores viajeros se dirijan al control de acceso.','f:cierre':'El acceso al tren se cerrará dos minutos antes de la salida.',
      'f:fin':'Este tren finaliza aquí su recorrido.','f:borde':'Por su seguridad, no rebasen la línea amarilla del andén.','f:puertas':'Permitan la salida antes de entrar.',
      'f:equipaje':'Por su seguridad, mantengan su equipaje siempre controlado.','f:humo':'Les recordamos que no está permitido fumar en la estación.','f:abandono':'Si observan algún objeto abandonado, comuníquenlo al personal de la estación.','f:gracias':'Muchas gracias.'})
    for n in todas: c['d:'+clave(n)]=f'con destino {dicho(n)},'
    for n in fin: c['o:'+clave(n)]=f'procedente de {dicho(n)},'
else:
    for k,t in dict(ave=('The','ˈɑːveɪ','train'),avlo=('The','ˈavmiː','train'),avant=('The','avˈant','train'),alvia='The alvia train',intercity='The intercity train',euromed=('The','jˈʊəɹəʊmˌɛd','train'),md='The regional train',regional='The regional train',cercanias='The commuter train',ouigo=('The','wˈiːwˈiː','train'),iryo=('The','jˌɑːiːɹˈeɪ','train'),tren='The train').items(): c['p:'+k]=t
    for h in range(24): c[f'h:{h}']='will depart at '+nen(h) if h else 'will depart at zero hours'
    c['m:0']='hundred hours,'
    for m in range(1,60): c[f'm:{m}']=('oh ' if m<10 else '')+nen(m)+','
    for v in range(1,41): c[f'v:{v}']=f'from platform {nen(v)}.';c[f'V:{v}']=f'now standing at platform {nen(v)},';c[f'w:{v}']=f'at platform {nen(v)}.'
    for r in list(range(5,61,5)): c[f'r:{r}']=f'is running approximately {nen(r)} minutes late.'
    c.update({'f:atencion':'Attention, please.','f:llegada':'is now arriving','f:enbreve':'is about to depart.','f:disculpas':'We apologise for any inconvenience.','f:acceso':'Passengers are kindly requested to proceed to the access control.','f:cierre':'Access to the train closes two minutes before departure.',
      'f:fin':'This train terminates here.','f:equipaje':'For your safety, please keep your luggage with you at all times.','f:humo':'Please remember that smoking is not permitted in the station.','f:abandono':'If you see any unattended items, please inform a member of staff.','f:gracias':'Thank you.'})
    for n in todas: c['d:'+clave(n)]=('to',dicho(n))
    for n in fin: c['o:'+clave(n)]=('from',dicho(n))
if MUESTRA:
    q=['p:ave','d:barcelona sants','h:15','m:30','v:4','f:atencion','d:xativa','d:malaga maria zambrano','p:cercanias','V:12','f:equipaje','d:valencia j sorolla','r:15','p:ouigo','p:iryo','d:sevilla santa justa','d:zaragoza delicias','d:gijon sanz crespo','d:alcala de henares'];c={k:c[k] for k in q if k in c}
SOLO=next((a[7:].split(',') for a in sys.argv if a.startswith('--solo=')),None)
if SOLO: c={k:c[k] for k in SOLO}
MAPA={'θ':'s','x':'h','ɲ':'nj','ʎ':'j','ʝ':'j','β':'b','ɣ':'ɡ','ð':'d','r':'ɹ','ɾ':'ɹ','e':'ɛ','o':'ɒ','u':'uː','i':'iː','ŋ':'ŋ'}
def fonemas(t):
    if propia: return sum(propia.phonemize(t),[])
    if isinstance(t,str): return sum((en or es).phonemize(t),[])
    if len(t)==3:
        l=lambda q:[p for p in sum(en.phonemize(q),[]) if p not in '.,']
        return l(t[0])+[' ']+list(t[1])+[' ']+l(t[2])
    pre=[p for p in sum(en.phonemize(t[0]),[]) if p not in '.,'];nom=[p for p in sum(es.phonemize(t[1]+','),[])]
    out=[]
    for p in nom:
        out+=list(MAPA.get(p,p))
    # Diptongos como los diría una locutora inglesa.
    s=''.join(out).replace('aiː','aɪ').replace('ɛiː','eɪ').replace('iːɛ','jɛ').replace('iːa','jɐ').replace('uːɛ','wɛ').replace('uːa','wɑː')
    s=re.sub(r'ˈa(?=[^nmŋ])','ˈɑː',s);s=re.sub(r'a(?=[, ]|$)','ɐ',s);s=re.sub(r'ɒ(?=[, ]|$)','əʊ',s);s=re.sub(r'ɛ(?=[, ]|$)','eɪ',s)
    return pre+[' ']+list(s)
def recorta(a):
    p=np.abs(a);w=np.convolve(p,np.ones(220)/220,'same');i=np.where(w>.006)[0]
    if not len(i): return a
    a=a[max(0,i[0]-330):i[-1]+880].copy();n=110;a[:n]*=np.linspace(0,1,n);a[-n:]*=np.linspace(1,0,n);return a
sos=butter(2,90/(SR/2),'high',output='sos')
def voz(t):
    if LANG=='gl': a=celtia(t)
    else: v=propia or en or es;f=fonemas(t);a=v.phoneme_ids_to_audio(v.phonemes_to_ids(f),syn_config=CFG)
    a=np.asarray(a[0] if isinstance(a,tuple) else a,dtype=np.float32).squeeze()
    n=int(len(a)/TONO);a=np.interp(np.arange(n)*TONO,np.arange(len(a)),a).astype(np.float32);a=sosfilt(sos,a);a=recorta(a)
    r=np.sqrt(np.mean(a[np.abs(a)>.01]**2));a=np.tanh(a*(.13/max(r,1e-4))*1.02);return a
idx={};blob=io.BytesIO();tot=0
for i,(k,t) in enumerate(c.items()):
    a=voz(t);tot+=len(a)/SR
    if MUESTRA:
        import soundfile as sf;sf.write(f'{SALIDA}-{re.sub("[^a-z0-9]","_",k.lower())}.wav',a,SR)
    m=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','24k','-f','mp3','-'],input=a.astype('<f4').tobytes(),capture_output=True,check=True).stdout
    idx[k]=[blob.tell(),len(m)];blob.write(m)
    if i%300==0: print(i,len(c),round(tot),flush=True)
if SOLO:
    # Se añade al final y se actualiza el índice; lo demás no se toca.
    viejo=open(SALIDA+'.bin','rb').read();todo=json.load(open(SALIDA+'.json'))
    todo.update({k:[a+len(viejo),n] for k,(a,n) in idx.items()});idx=todo;nuevo=blob.getvalue();blob=io.BytesIO();blob.write(viejo+nuevo)
open(SALIDA+'.bin','wb').write(blob.getvalue());json.dump(idx,open(SALIDA+'.json','w'),separators=(',',':'))
print('hecho',LANG,len(idx),round(tot),'s',round(blob.tell()/1e6,1),'MB')
