"""Sonidos de los botones: python -I interfaz.py ORIGINALES SALIDA
Todas las grabaciones son de Freesound con licencia CC0. Cada menú tiene su material:
agujas para las líneas, monedas para el dinero, papel para la prensa, pala para las obras...
Se recorta el gesto, se iguala el nivel y se juntan todos en un solo MP3 con su índice."""
import sys,json,subprocess,numpy as np
from pathlib import Path
from scipy.signal import butter,sosfilt
ORI,SAL=map(Path,sys.argv[1:3]);SR=44100
#  nombre: (grabación, desde, dura, nivel)
S={
 # Líneas y vía: la palanca de agujas, su cerrojo y el golpe del espadín
 'aguja':(788038,2.45,.55,1),'aguja2':(788038,6.0,.5,1),'cerrojo':(151271,.12,.45,.9),'cadena':(506146,0,.9,.7),'espadin':(337875,.2,.8,.8),'enclava':(815493,.05,.4,.9),
 # Dinero
 'moneda':(788073,0,.34,.75),'monedas':(510735,.2,.9,.8),'monedero':(233410,.15,.6,.75),'caja':(209578,0,1.5,.9),'cajon':(184438,.1,1.1,.85),'billetes':(178097,0,.75,.7),'recibo':(476011,.25,.8,.6),
 # Prensa y papeles
 'pagina':(630019,0,.55,.8),'pagina2':(842183,.05,.5,.8),'hoja':(749880,0,.6,.75),'diario':(52291,1.7,.95,.8),'libro':(156927,0,.72,.85),
 # Obras y mapa
 'pala':(651293,0,.7,.9),'yunque':(475416,.55,.7,.75),'martillo':(842171,.03,.4,.8),'plano':(447931,0,1.1,.75),
 # Dirección y despacho
 'sello':(470710,.45,.6,1),'sello2':(683031,.1,.5,.9),'lapiz':(876971,.3,.55,.7),'tecla':(160678,0,.12,.8),'gaveta':(573154,0,.6,.8),'gaveta2':(506147,.1,.65,.8),
 # Estaciones y trenes
 'timbre':(452379,0,1.2,.55),'canceladora':(530429,.05,.65,.85),'pestillo':(757195,0,.5,.85),'aire':(504865,0,1.0,.55),'mecanismo':(752067,.75,1.0,.7),
 # Generales
 'interruptor':(423957,.03,.3,.7),'interruptor2':(878244,0,.2,.7),'foto':(175516,0,.24,.6),'madera':(878238,0,.2,.8),'madera2':(840321,0,.14,.8),'aplauso':(484513,.35,2.2,.6),
}
def lee(i):
    q=subprocess.run(['ffmpeg','-v','error','-i',str(ORI/f'{i}.mp3'),'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True)
    return np.frombuffer(q.stdout,np.float32).astype(np.float64)
hp=butter(2,70,'high',fs=SR,output='sos');todo=[np.zeros(SR//20)];pos=SR//20;ind={}
for k,(i,a,d,g) in S.items():
    x=sosfilt(hp,lee(i)[int(a*SR):int((a+d)*SR)])
    pico=np.abs(x).max();q=np.argmax(np.abs(x)>pico*.06);x=x[max(0,q-130):]
    n=len(x);x[:60]*=np.linspace(0,1,60);c=min(n//2,int(.09*SR)+n//8);x[-c:]*=np.cos(np.linspace(0,np.pi/2,c))**2
    v=np.convolve(x*x,np.ones(1764)/1764,'same').max()**.5
    x=np.tanh(x*(.2*g/v))*.95
    ind[k]=[round(pos/SR,4),round(len(x)/SR,3)];todo+=[x,np.zeros(int(.07*SR))];pos+=len(x)+int(.07*SR)
SAL.mkdir(parents=True,exist_ok=True)
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-b:a','112k',str(SAL/'botones.mp3')],input=np.concatenate(todo).astype('<f4').tobytes(),check=True)
(SAL/'botones.json').write_text(json.dumps(ind,separators=(',',':')))
print(len(ind),'sonidos',round(pos/SR,1),'s')
