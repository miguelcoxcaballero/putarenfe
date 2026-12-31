"""Ruido 3D en mosaico para las nubes del visor: python3 ruido.py salida.bin   (64³ bytes)
Celdas de Worley invertidas en tres octavas, con algo de Perlin: bultos redondos y bordes con grano."""
import sys
import numpy as np
N=64; r=np.random.default_rng(11); g=(np.arange(N)+.5)/N
X=np.stack(np.meshgrid(g,g,g,indexing='ij'),-1).astype('f4')        # z,y,x
def worley(c):
    P=r.random((c,c,c,3)); q=X*c; i=np.floor(q).astype(int); m=np.full((N,)*3,9.,'f4')
    for a in (-1,0,1):
        for b in (-1,0,1):
            for d in (-1,0,1):
                k=i+[a,b,d]; p=P[k[...,0]%c,k[...,1]%c,k[...,2]%c]+k; m=np.minimum(m,((q-p)**2).sum(-1))
    return 1-np.clip(np.sqrt(m),0,1)
def valor(c):
    P=r.random((c,c,c)); q=X*c-.5; i=np.floor(q).astype(int); f=q-i; f=f*f*(3-2*f); s=0
    for a in (0,1):
        for b in (0,1):
            for d in (0,1):
                k=i+[a,b,d]; w=np.prod(np.where([a,b,d],f,1-f),-1); s=s+w*P[k[...,0]%c,k[...,1]%c,k[...,2]%c]
    return s
x=worley(5)*.5+worley(10)*.27+worley(20)*.15+valor(8)*.12+valor(16)*.06
lo,hi=np.percentile(x,[.5,99.5]); (np.clip((x-lo)/(hi-lo),0,1)*255).astype('u1').tofile(sys.argv[1])
