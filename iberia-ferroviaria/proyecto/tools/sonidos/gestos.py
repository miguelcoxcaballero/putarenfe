"""Publica solamente los cortes elegidos del estudio de foley. Los WAV fuente se guardan fuera de Pages.
python gestos.py carpeta-de-tomas [dist/red/sonidos]
Se conserva botones.mp3 tal cual para no volver a comprimir las tomas CC0.
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np
from scipy.signal import butter,sosfilt
fs = 48000
cortes = {
 'salaPlanos': [
  ('pulsador',1.589,1.801,.76),('seguro',4.844,5.044,.86),('trinquete',7.930,8.666,.74),
  ('pinza',11.288,11.507,.74),('tintero',14.36,14.87,.86),('rodillo',17.578,18.403,.73),
  ('obturador',20.83,21.08,.72),('perforar',23.989,24.26,.74)
 ],
 'salaControl': [
  ('teclaCorta',4.79,4.946,.68),('palanca',1.66,2.184,.78),('acople',9.587,10.123,.92),
  ('valida',12.847,13.114,.53),('lector',15.999,16.303,.69),('testigo',22.392,22.94,.69),('cierre',24.091,24.28,.72)
 ],
 'delineante': [
  ('desplegar',.538,1.283,.9),('trazo',1.945,2.565,.87),('regla',4.168,4.654,.84),('firma',6.074,6.759,.84),
  ('fichas',10.105,10.771,.76),('selloObra',13.075,13.6,.85),('corte',14.133,14.418,.8)
 ],
 'instrumentos': [
  ('campanilla',.04,1.287,.55),('contador',2.032,2.516,.78),('aviso',6.137,6.594,.49),
  ('paletas',10.107,11.031,.8),('brocha',14.084,14.495,.76),('taco',15.033,15.46,.79)
 ],
 'tallerFoley': [
  ('encaje',2.26,2.831,.83),('vidrio',4.114,4.599,.62),('roble',6.118,6.423,.84),
  ('pestana',10.185,10.93,.77),('ficha',12.109,12.611,.68)
 ],
 'via': [
  ('paso',1.664,1.859,.73),('anden',7.151,8.075,.62),('airePuerta',8.056,8.66,.74),
  ('conmutador',13.256,13.626,.77),('llave',14.74,15.071,.87),('inversor',15.634,16.049,.77)
 ],
 'anden': [('reloj',.004,.464,.60),('maleta',1.755,2.291,.66),('junta',14.418,14.858,.73)]
}
def cmd(args,data=None):
 return subprocess.run(['ffmpeg','-loglevel','error','-y','-threads','1','-filter_threads','1']+args,check=True,input=data,capture_output=True).stdout
def publicar(src,dest):
 dest.mkdir(exist_ok=True,parents=True)
 trozos=[np.zeros(round(fs*.05))];index={};i=len(trozos[0]);filtro=butter(2,75,'high',output='sos',fs=fs)
 for f,lista in cortes.items():
  data=np.frombuffer(cmd(['-i',str(src/(f+'.wav')),'-ac','1','-ar',str(fs),'-f','f32le','-']),'<f4')
  for key,a,b,g in lista:
   assert key not in index
   z=sosfilt(filtro,data[round(a*fs):round(b*fs)])
   start=np.argmax(abs(z)>.055*abs(z).max())
   z=z[max(start-round(.004*fs),0):]
   n=len(z);d=min(round(.065*fs),n//3)
   z[:65]*=np.linspace(0,1,65);z[-d:]*=np.cos(np.linspace(0,np.pi/2,d))**2
   maxrms=np.max(np.convolve(z*z,np.ones(1920)/1920,mode='same'))**.5
   assert maxrms>.00001,(key,maxrms)
   z=np.tanh(z*(g*.201/maxrms))*.93
   index[key]=[round(i/fs,5),round(n/fs,5)]
   trozos+=[z,np.zeros(round(.075*fs))];i+=n+len(trozos[-1])
 cmd(['-ar',str(fs),'-ac','1','-f','f32le','-i','-','-c:a','libmp3lame','-b:a','112k',str(dest/'gestos.mp3')],np.concatenate(trozos).astype('<f4').tobytes())
 (dest/'gestos.json').write_text(json.dumps(index,separators=(',',':'))+'\n')
 print(len(index),'muestras en',round(i/fs,2),'s')
if __name__=='__main__':publicar(Path(sys.argv[1]),Path(sys.argv[2] if len(sys.argv)>2 else 'dist/red/sonidos'))
