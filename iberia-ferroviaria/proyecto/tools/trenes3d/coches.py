# Del alzado de 50 m, el coche de cabeza entero, sin el vecino ni el fuelle.
from PIL import Image
import glob,os,numpy as np
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../dist/red/media/')
C=dict(av2030=640,etr1000=648,euroduplex=783,iryo=648,ouigo=783,r465=772,r592=743,r599=680,s100=783,s103=679,s104=635,s106avlo=811,s106f=811,s106v=811,s112=828,s114=626,s120=631,s130=914,s2400=921,s253=868,s333=772,s334=795,s440=652,s446=681,s449=773,s450=644,s452=876,s730=914,s2700=0,s3600=0,s594=0)
BOGIE=dict(r465=(716,113),s449=(712,113))
os.makedirs(R+'coches',exist_ok=True)
for f in sorted(glob.glob(R+'perfiles/*.webp')):
  n=os.path.basename(f)[:-5];k=n.replace('-2027','')
  a=np.array(Image.open(f).convert('RGBA'));c=C[k]
  if c:
    # el borde exacto: primera columna, desde el fuelle, cuya caja a media altura no es negra
    if k not in('s253','s333','s334'):
      # desde dentro de la caja hacia la cola, hasta tocar el fuelle
      x=c+34
      while x>c-20:
        q=a[46:100,x-1]
        if ((q[:,3]>200)&(q[:,:3].max(1)>62)).mean()<.38: break
        x-=1
      c=x
    m=np.zeros(a.shape[:2],bool);m[:,c:]=True
    if k in('etr1000','iryo'): c=649;m[:]=False;m[:,c:]=True
    if k.startswith('s106') or k in('s112','s130','s730'): m[108:,c:c+14]=False
    if k in BOGIE:bx,by=BOGIE[k];m[by:,bx:]=True
    a[...,3]=np.where(m,a[...,3],0)
  i=Image.fromarray(a);b=i.getchannel('A').point(lambda v:255 if v>20 else 0).getbbox();i=i.crop((b[0],0,b[2],140))
  i.save(R+'coches/'+n+'.webp',quality=90,method=4)
