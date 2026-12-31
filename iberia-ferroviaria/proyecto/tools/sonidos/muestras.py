#!/usr/bin/env python3
"""Recorta las grabaciones libres de Freesound que dan voz a los trenes.
Uso: python3 -I muestras.py CARPETA_ORIGINALES CARPETA_SALIDA
Los originales son las vistas previas en mp3, con nombre ID.mp3."""
import sys, json, subprocess, pathlib
import numpy as np
from scipy.ndimage import median_filter, maximum_filter1d, uniform_filter1d
from scipy.signal import stft, istft
ORI, SAL = map(pathlib.Path, sys.argv[1:3]); SR = 44100
AUT = {415021:('Hal9000','CC0'),718046:('LG','CC0'),718034:('LG','CC0'),718043:('LG','CC0'),692936:('iainmccurdy','CC BY 4.0'),
 218178:('qubodup','CC BY 3.0'),174023:('HolophonicAudioLab','CC0'),528427:('C-V','CC0'),678245:('ujonathan','CC0'),678241:('ujonathan','CC0'),678091:('ujonathan','CC0'),
 678092:('ujonathan','CC0'),350643:('av1985_','CC BY 3.0'),580465:('newlocknew','CC BY 4.0'),684656:('Fercraft64','CC0'),850682:('Shuhmi','CC BY 4.0'),
 165122:('ultradust','CC BY 4.0'),351383:('YleArkisto','CC BY 4.0'),807399:('TheFastMario','CC0'),854373:('Shuhmi','CC BY 4.0'),349140:('Yoyodaman234','CC0'),
 430992:('be_a_hero_not_a_patriot','CC0'),543822:('Profispiesser','CC0'),412313:('InspectorJ','CC BY 4.0'),750185:('noisymichael','CC0'),745896:('bruno.auzet','CC0'),
 244963:('bpayri','CC BY 4.0'),66618:('susoooo','CC BY 4.0'),569650:('PierreBl','CC0'),412477:('idioteca','CC0'),87317:('Sailor55','CC BY 4.0')}
# nombre: (tipo, id, desde, hasta, ajustes). 'hito' es el segundo de la toma en que el tren arranca o se para.
T = {
 # Arranques
 'sale-ave':('toma',415021,9.5,46.2,{'hito':1.5}), 'sale-ice':('toma',718046,4.6,22.6,{'hito':1}), 'sale-cercanias':('toma',692936,67.5,104,{'hito':1.5}),
 'sale-civia':('toma',174023,.3,14.9,{'hito':.4}), 'sale-sbahn':('toma',218178,.3,14.7,{'hito':1.5}), 'sale-regional':('toma',528427,0,16.2,{'hito':.2}),
 'sale-veterano':('toma',580465,77,118,{'hito':1.5}), 'sale-iryo':('toma',678245,95,127,{'hito':2}),
 'sale-automotor':('toma',850682,13,30.4,{'hito':1.2}), 'sale-locomotora':('toma',165122,26,62,{'hito':1.5}), 'sale-pesado':('toma',351383,105,149,{'hito':1.5}),
 # Llegadas
 'llega-ave':('toma',718034,.5,14.2,{'hito':13}), 'llega-iryo':('toma',678092,.2,19.5,{'hito':18.5}), 'llega-cercanias':('toma',692936,16,44.6,{'hito':27.4}),
 'llega-metro':('toma',350643,1,22,{'hito':20.2}), 'llega-veterano':('toma',580465,.2,9.2,{'hito':8.6}), 'llega-locomotora':('toma',351383,32,58.6,{'hito':25.6}),
 # Parados, en bucle
 'espera-ave':('bucle',415021,.6,8.4,{}), 'espera-iryo':('bucle',678091,72,92,{}), 'espera-tgv':('bucle',750185,2,27,{}), 'espera-cercanias':('bucle',692936,45.5,59.5,{}),
 'espera-regional':('bucle',678241,40,62,{}), 'espera-veterano':('bucle',580465,22,42,{}),
 'espera-594':('bucle',684656,.12,2.42,{'cruce':.35}), 'espera-automotor':('bucle',850682,.4,12.8,{}), 'espera-locomotora':('bucle',165122,5,25,{}), 'espera-pesado':('bucle',351383,66,96,{}),
 # Marcha
 'rueda':('bucle',569650,7,14.6,{}), 'dentro-ave':('bucle',745896,30,58,{}), 'dentro-rapido':('bucle',244963,40,70,{}), 'dentro-cercanias':('bucle',66618,91,112,{}),
 # Puertas, aire y pantógrafo
 'aviso-civia':('bucle',807399,.02,1.97,{'cruce':.03,'paso':500}), 'aviso-moderno':('toma',854373,6.5,11.45,{'paso':500}),
 'abre-moderna':('toma',854373,1.2,4.45,{}), 'cierra-moderna':('toma',854373,8.5,12.4,{}), 'abre-alta':('toma',718043,.05,3.4,{}), 'abre-talgo':('toma',349140,.55,3,{}),
 'abre-neumatica':('toma',430992,8.4,11.3,{}), 'cierra-neumatica':('toma',430992,20,22.8,{}), 'abre-ancha':('toma',543822,17.6,20.2,{}), 'cierra-ancha':('toma',543822,25.6,28.2,{}),
 'chispa':('toma',412313,5.05,6.6,{'paso':200}), 'chasquido':('toma',412313,8.2,8.75,{'paso':200}), 'aire':('toma',580465,8.9,10.9,{'paso':180}),
}
def lee(i, a, b, paso):
    f = f'highpass=f={paso},afftdn=nr=6:nf=-45'
    q = subprocess.run(['ffmpeg','-v','error','-ss',str(max(0,a)),'-t',str(b-a),'-i',str(ORI/f'{i}.mp3'),'-af',f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True)
    return np.frombuffer(q.stdout,np.float32).astype(float)
N, H = 2048, 512
fondos = {}
def fondo(i):
    # El ambiente del lugar: los tres segundos más callados de la grabación original.
    if i in fondos: return fondos[i]
    q = subprocess.run(['ffmpeg','-v','error','-t','200','-i',str(ORI/f'{i}.mp3'),'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True)
    x = np.frombuffer(q.stdout,np.float32); x = x[int(.3*SR):len(x)-int(.3*SR)]
    M = np.abs(stft(x,SR,nperseg=N,noverlap=N-H)[2]); e = np.log(M[8:]**2+1e-12).mean(0); w = max(1,min(int(3*SR/H),len(e)//2)); m = uniform_filter1d(e,w)
    k = int(np.argmin(m[w//2:len(m)-w//2 or None]))+w//2; q = M[:,max(0,k-w//2):k+w//2]
    # Si ni en lo más callado se va el tren, no hay ambiente que restar.
    fondos[i] = np.median(q,1) if np.median(e)-e[max(0,k-w//2):k+w//2].mean() > 1.6 else None
    return fondos[i]
def limpia(x, i, bucle):
    # Un tren cambia despacio; voces, pasos y pájaros van y vienen. Se queda lo que perdura.
    f, t, X = stft(x,SR,nperseg=N,noverlap=N-H); M = np.abs(X)
    lento = median_filter(M,size=(1,81 if bucle else 45),mode='nearest'); lento = maximum_filter1d(lento,3 if bucle else 13,axis=0)
    g = np.minimum(1,(1.35*lento/(M+1e-9)))**2
    a = fondo(i)
    if a is not None: g *= np.clip(1-(1.7*a[:,None]/(M+1e-9))**2,.03,1)
    g = uniform_filter1d(uniform_filter1d(g,3,axis=0),3,axis=1)
    return istft(X*g,SR,nperseg=N,noverlap=N-H)[1][:len(x)]
def nivel(x, meta=.13):
    n = SR//5; r = np.sqrt(np.array([np.mean(x[k:k+n]**2) for k in range(0,max(1,len(x)-n),n)])+1e-12)
    g = meta/np.percentile(r,90); x = x*g; p = np.max(np.abs(x))
    return np.tanh(x*1.0)*.98 if p>.95 else x
fichas = {}
for k,(tipo,i,a,b,o) in T.items():
    x = lee(i,a,b,o.get('paso',38))
    if len(x) < SR*.3: print('VACÍO',k); continue
    f = {'id':i}
    if b-a > 8 or tipo=='bucle' and 'paso' not in o: x = limpia(x,i,tipo=='bucle')
    if tipo=='bucle':
        c = int(SR*o.get('cruce',.8)); n = len(x)-c; r = np.linspace(0,1,c)
        y = x[:n].copy(); y[:c] = x[:c]*np.sqrt(r)+x[n:n+c]*np.sqrt(1-r)
        m = int(SR*.2); x = nivel(y); x = np.concatenate([np.resize(x[-m:],m), x, np.resize(x,m)]); f['bucle'] = [.2, round(.2+n/SR,4)]
    else:
        x = nivel(x); e = min(int(SR*.02),len(x)//4); s = min(int(SR*(1.6 if b-a>8 else .12)),len(x)//3)
        if b-a>8: e = int(SR*.5)
        x[:e] *= np.linspace(0,1,e); x[-s:] *= np.linspace(1,0,s)**1.4
        if 'hito' in o: f['hito'] = o['hito']
    f['seg'] = round(len(x)/SR,2)
    q = subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','96k','-map_metadata','-1',str(SAL/f'{k}.mp3')],input=x.astype(np.float32).tobytes())
    fichas[k] = f
(SAL/'indice.json').write_text(json.dumps(fichas,ensure_ascii=False,separators=(',',':')))
usados = sorted({v['id'] for v in fichas.values()})
(SAL/'PROCEDENCIA.md').write_text('# Grabaciones de trenes\n\nRecortadas e igualadas con `tools/sonidos/muestras.py`.\n\n'+''.join(f'- [{i}](https://freesound.org/s/{i}/), {AUT[i][0]}, {AUT[i][1]}: '+', '.join(k for k,v in fichas.items() if v['id']==i)+'\n' for i in usados))
print(len(fichas),'muestras')
