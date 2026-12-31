"""Low-resolution surroundings, for wide screens and rotated cameras."""
from relieve import *
N=128
x,y,dx,dy=108,84,36,28
w,h=dx*N,dy*N
def load(pair):
 i,j=pair
 f=TMP/f'dem/6-{i}-{j}.tif'
 get(f'https://s3.amazonaws.com/elevation-tiles-prod/geotiff/6/{i}/{j}.tif',f,[b'II',b'MM'])
 return f
with concurrent.futures.ThreadPoolExecutor(4) as pool:
 files=list(pool.map(load,[(i,j)for j in range(y//4,(y+dy)//4)for i in range(x//4,(x+dx)//4)]))
print(len(files),'downloaded',flush=True)
vrt=TMP/'dem/outer.vrt'
raw=vrt.with_suffix('.raw')
cmd('gdalbuildvrt','-overwrite',vrt,*files)
cmd('gdal_translate','-of','ENVI','-ot','Int16','-outsize',w,h,'-r','average',vrt,raw)
topo=np.fromfile(raw,'<i2').reshape(h,w).clip(-8000,4900)
land=mask('land','outer',x,y,x+dx,y+dy,w,h)
dem=np.where(land,np.maximum(0,topo),-1)
data=np.where(land,np.maximum(dem,0).astype(np.int32)//16*16+1,0)[::2,::2].astype('<i2')
delta=np.diff(data,axis=1,prepend=np.zeros((h//2,1),dtype='<i2'))
raw=delta.view('uint8').reshape(-1,2).T.copy().tobytes()
(OUT/'marco-vista.bin').write_bytes(gzip.compress(raw,compresslevel=5,mtime=0))
m=gaussian_filter(dem.clip(0,4800).astype(np.float32),.6)
north,east=np.gradient(m)
shade=np.clip((north+east)*.003,-1,1)
out=np.stack([np.where(land,dem,topo.clip(-8000,0)),np.rint(shade*1024),land],axis=-1).astype('<i2')
out.tofile(TMP/'mask/marco-surface.bin')
