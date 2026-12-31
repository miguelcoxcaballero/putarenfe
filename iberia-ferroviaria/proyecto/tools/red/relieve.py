"""Reproducible DEM and geographic masks. Does not ship raw source downloads.
Run: python tools/red/relieve.py /DATA/cache; node tools/red/material.mjs /DATA/cache.
GDAL with GTiff/shape drivers, NumPy, SciPy, Node 22+. National scale uses
decimated PNOA-LiDAR MDT02 inside Spain, Mapzen public terrain outside.
Construction retrieves higher resolution MDT02 directly on demand.
"""
from pathlib import Path
import concurrent.futures, gzip, hashlib, json, math, sys, time, urllib.request, zipfile, subprocess
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

BASE=Path(__file__).resolve().parents[2]
OUT=BASE/"dist"/"red"/"atlas"
OUT.mkdir(exist_ok=True,parents=True)
TMP=Path(sys.argv[1]).resolve()
for name in ('raw/ne','dem','s2','wcs','mask'): (TMP/name).mkdir(exist_ok=True,parents=True)
REGIONS={'peninsula':(119,91,14,12),'canarias':(114,105,6,4)}
N=512
def lon(x):return x*360/256-180
def lat(y):return math.degrees(math.atan(math.sinh(math.pi*(1-y/128))))
def met(i):return (i-128)*40075016.68557849/256

def get(url,path,magic=None):
 if path.exists():return
 for attempt in range(4):
  try:
   with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Iberia-Ferroviaria / 8.0 (https://github.com/miguelcoxcaballero/putarenfe)'}),timeout=44) as r:data=r.read()
   if magic:assert data[:2] in magic, data[:150]
   path.write_bytes(data)
   return
  except Exception:
   if attempt==3:raise
   time.sleep(attempt+1)
def cmd(*args):
 subprocess.run(list(map(str,args)),check=True,stdout=subprocess.DEVNULL)

def lidar(x,y):
 return (120<=x<=131 and 93<=y<=102) or (115<=x<=118 and 106<=y<=107)
def tile(p):
 x,y=p
 get(f'https://s3.amazonaws.com/elevation-tiles-prod/geotiff/8/{x}/{y}.tif',TMP/f'dem/8-{x}-{y}.tif',[b'II',b'MM'])
 get('https://www.ign.es/wmts/pnoa-ma?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=OI.OrthoimageCoverage&STYLE=default&TILEMATRIXSET=GoogleMapsCompatible&TILEMATRIX=8'+f'&TILEROW={y}&TILECOL={x}&FORMAT=image/jpeg',TMP/f's2/{x}-{y}.jpg',[b'\xff\xd8'])
 if lidar(x,y):
  bb=','.join(f'{v:.8f}' for v in (lon(x),lat(y+1),lon(x+1),lat(y)))
  get(f'https://servicios.idee.es/wcs-inspire/mdt?service=WCS&version=1.0.0&request=GetCoverage&coverage=Elevacion4258_2&crs=EPSG:4258&bbox={bb}&width={N}&height={N}&format=image/tiff',TMP/f'wcs/{x}-{y}.tif',[b'II',b'MM'])
 return x,y

def layer(name,land=True):
 path=TMP/'raw/ne'/('ne_10m_'+name+'.shp')
 if not path.exists():
  archive=TMP/'raw'/(name+'.zip')
  get('https://naturalearth.s3.amazonaws.com/10m_'+('physical' if land else 'cultural')+'/ne_10m_'+name+'.zip',archive,[b'PK'])
  with zipfile.ZipFile(archive) as f:
   for file in f.namelist():
    if Path(file).name==file and file.startswith('ne_10m_'):f.extract(file,TMP/'raw/ne')
 return path
def mask(name,folder,x,y,a,b,w,h):
 path=TMP/f'mask/{folder}-{name}.raw'
 if path.exists():return np.fromfile(path,'uint8').reshape(h,w)
 # Clip before projecting to prevent singularities at the poles.
 projected=path.with_suffix('.gpkg')
 cmd('ogr2ogr','-f','GPKG','-overwrite','-t_srs','EPSG:3857','-clipsrc',lon(x)-1,lat(b)-1,lon(a)+1,lat(y)+1,projected,layer(name,name!='urban_areas'))
 cmd('gdal_rasterize','-q','-burn',1,'-ot','Byte','-of','ENVI','-te',met(x),-met(b),met(a),-met(y),'-ts',w,h,projected,path)
 return np.fromfile(path,'uint8').reshape(h,w)

def geo(name,geographic):
 path=TMP/f'mask/{name}.json'
 cmd('ogr2ogr','-overwrite','-f','GeoJSON','-lco','COORDINATE_PRECISION=4','-clipsrc',-12.65,33.3,7,46.1,'-simplify',.0028,path,layer(name,geographic))
 out=[]
 for feat in json.loads(path.read_text())['features']:
  geom=feat['geometry']
  if not geom:continue
  ll=geom['coordinates']
  out+=ll if geom['type']=='MultiLineString' else [ll]
 return [g for g in out if len(g)>1]

def make(region,params):
 x,y,dx,dy=params
 a,b=x+dx,y+dy
 w,h=dx*N,dy*N
 coords=[(i,j) for j in range(y,b) for i in range(x,a)]
 with concurrent.futures.ThreadPoolExecutor(4) as pool:
  for k,key in enumerate(pool.map(tile,coords)):
   if k%10==0:print(region,k,len(coords),flush=True)
 # Read all TIFFs through GDAL to avoid assumptions about strip layout.
 vrt=TMP/f'dem/{region}.vrt'
 raw=vrt.with_suffix('.raw')
 cmd('gdalbuildvrt','-overwrite',vrt,*(TMP/f'dem/8-{i}-{j}.tif' for i,j in coords))
 cmd('gdal_translate','-of','ENVI','-ot','Int16','-outsize',w,h,'-r','average',vrt,raw)
 topo=np.fromfile(raw,'<i2').reshape(h,w).clip(-8000,4900)
 dem=topo.clip(0,4900).copy()
 # The Spanish WCS grid is ETRS89 geographic. Resample each row into Web Mercator.
 for i,j in coords:
  if not lidar(i,j):continue
  file=TMP/f'wcs/{i}-{j}.tif'
  native=file.with_suffix('.raw')
  if not native.exists():cmd('gdal_translate','-of','ENVI','-ot','Int16',file,native)
  data=np.fromfile(native,'<i2').reshape(N,N)
  yy=np.array([((lat(j)-lat(j+(k+.5)/N))/(lat(j)-lat(j+1)))*N-.5 for k in range(N)])
  m=data[np.clip(np.rint(yy).astype(int),0,N-1)]
  u,v=(i-x)*N,(j-y)*N
  arr=dem[v:v+N,u:u+N]
  np.copyto(arr,m,where=(m>0)&(m<4100))
 del m,arr
 land=mask('land',region,x,y,a,b,w,h)
 lakes=mask('lakes',region,x,y,a,b,w,h)
 urban=mask('urban_areas',region,x,y,a,b,w,h)
 dem[land==0]=-1
 # 4m vertical quanta, plus sea/lake and urban flags. Two scales to minimise time to play.
 # Flagged value = 0 sea; 1 + 4*(height/4) + lake(bit 0) + urban(bit 1) for land.
 for scale,label in [(4,'vista'),(1,'terreno')]:
  data=np.where(land,np.maximum(dem,0).astype(np.int32)//4*4+1+lakes+2*urban,0)[::scale,::scale].astype('<i2')
  delta=np.diff(data,axis=1,prepend=np.zeros((h//scale,1),dtype='<i2'))
  # Group low and high bytes for efficient deflate.
  raw=delta.view('uint8').reshape(-1,2).T.copy().tobytes()
  blob=gzip.compress(raw,compresslevel=8,mtime=0)
  (OUT/f'{region}-{label}.bin').write_bytes(blob)
  print(region,label,data.shape,len(blob),flush=True)
 # Quantities per pixel passed to the cartographic material generator.
 hs=dem.clip(0,4800).astype(np.float32)
 shade=np.zeros((h//2,w//2),np.float32)
 for sigma,weight in ((.8,.56),(2,.27),(6,.17)):
  m=gaussian_filter(hs,sigma)
  north,east=np.gradient(m)
  # Hillshade with a north-west sun, accounting for z8 physical metres per pixel.
  slope=(north+east)*.008
  shade+=weight*np.clip(slope,-1,1).reshape(h//2,2,w//2,2).mean(axis=(1,3))
  del north,east,slope,m
 sea=topo.clip(-8000,0)[::2,::2]
 del hs
 out=np.stack([np.where(land[::2,::2],dem[::2,::2],sea),np.rint(shade*1024),land[::2,::2]+lakes[::2,::2]*2+urban[::2,::2]*4],axis=-1).astype('<i2')
 out.tofile(TMP/f'mask/{region}-surface.bin')
 print('total',region,'tierra',round(100*land.mean(),1),'% cota',dem.max(),'m',flush=True)

if __name__=='__main__':
 for region,params in REGIONS.items():
  if len(sys.argv)<3 or region in sys.argv[2:]:make(region,params)
 (OUT/'fronteras.json').write_text(json.dumps({'country':geo('admin_0_boundary_lines_land',False),'province':geo('admin_1_states_provinces_lines',False),'river':geo('rivers_lake_centerlines',True)},separators=(',',':')))
