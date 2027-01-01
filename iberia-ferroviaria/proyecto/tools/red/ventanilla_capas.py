"""Instala un paisaje de pai3 en la ventanilla: capas con estela, bruma, cielo y ficha."""
import json,os,sys,numpy as np
from PIL import Image,ImageFilter
Image.MAX_IMAGE_PIXELS=None
O='/home/user/parche-obras/iberia-ferroviaria/proyecto/dist/red/media/carga/ventanilla/'
CIELO=dict(norte='kloofendal_48d_partly_cloudy_puresky',dehesa='qwantani_sunset_puresky',pinar='kloppenheim_06_puresky')
BRUMA=dict(norte=(196,212,232),dehesa=(236,190,146),pinar=(214,214,212))
D1=dict(a=58,b=175,c=640,d=2700,e=12000);ESTELA=dict(a=11,b=5);AIRE=dict(c=.08,d=.22,e=.24)
def estela(a,n):
    # desenfoque horizontal periódico, con color premultiplicado
    a=a.astype(np.float32);al=a[...,3:]/255;p=np.concatenate([a[...,:3]*al,a[...,3:]],2);s=np.zeros_like(p)
    for k in range(-(n//2),n//2+1):s+=np.roll(p,k,1)
    s/=2*(n//2)+1;q=np.maximum(s[...,3:]/255,1e-4);return np.concatenate([np.clip(s[...,:3]/q,0,255),s[...,3:]],2)
from scipy.ndimage import uniform_filter,gaussian_filter,binary_opening
def cresta(a,alto):
    # quita la franja lisa del borde lejano, donde ya no había matas: asoma la capa de detrás
    u=lambda q:uniform_filter(q,9,mode=('nearest','wrap'))
    l=a[...,:3].mean(2);w=(a[...,3]>200).astype(np.float32);n=np.maximum(u(w),.02);m=u(l*w)/n;d=np.sqrt(np.maximum(u(l*l*w)/n-m*m,0))
    liso=(d<5.5)&(a[...,3]>8);liso=binary_opening(liso,np.ones((3,9)))
    vacio=uniform_filter((a[...,3]<20).astype(np.float32),(alto*2+1,1),mode='nearest')>.01
    q=gaussian_filter((liso&vacio).astype(np.float32),1.6,mode=('nearest','wrap'));a[...,3]*=1-np.clip(q*2.2,0,1);return a
for v in sys.argv[1:]:
    i=Image.open(f'cielo/{CIELO[v]}.jpg').convert('RGB');w,h=i.size
    i=i.crop((0,int(h*.5-w/2048*400),w,int(h*.5))).resize((2400,round(2400*400/2048)),Image.LANCZOS);i.save(O+f'{v}-cielo.webp',quality=84)
    f={}
    for c in 'edcba':
        r=f'pai3/{v}/{c}.png';W,H,lejos,_=map(float,open(r+'.txt').read().split())
        a=np.asarray(Image.open(r).convert('RGBA')).astype(np.float32)
        if c in 'ab':a=cresta(a,70 if c=='a' else 34)
        if c=='e':
            a[...,:3]=255*(np.clip((a[...,:3]-20)/245,0,1))**1.7*np.array([.96,.99,1.04])
        if c in ESTELA:a=estela(a,ESTELA[c])
        if c in AIRE:a[...,:3]=a[...,:3]*(1-AIRE[c])+np.array(BRUMA[v],np.float32)*AIRE[c]
        fil=np.where(a[...,3].max(1)>6)[0];t=int(fil[0]);a=a[t:]
        g=Image.fromarray(a.round().astype(np.uint8));g.save(O+f'{v}-{c}.webp',quality=76,alpha_quality=85,method=5)
        g.resize((g.width//2,g.height//2),Image.LANCZOS).save(O+f'{v}-{c}-m.webp',quality=74,alpha_quality=80,method=5)
        f[c]=dict(y=round(430+1700*5.2/D1[c]-lejos+t,1),w=g.width,h=g.height)
    json.dump(f,open(O+v+'.json','w'));print(v,f,{k:sum(os.path.getsize(O+x) for x in os.listdir(O) if x.startswith(v) and ('-m.' in x)==(k=='m'))//1024 for k in 'gm'},'KB')
