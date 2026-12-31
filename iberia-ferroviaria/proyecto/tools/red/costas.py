"""Generate shoreline and depth contours from the baked cartographic field.
Usage after relieve.py: python tools/red/costas.py /ruta/cache
"""
import sys,math,json,gzip
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter
import contourpy
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from build_timetable import encode_polyline,simplify
root=Path(sys.argv[1])
dest=Path(__file__).resolve().parents[2]/'dist/red/atlas'
out=[]
for name,(x,y,cols,rows) in [('peninsula',(119,91,14,12)),('canarias',(114,105,6,4))]:
 data=np.fromfile(root/'mask'/(name+'-surface.bin'),'<i2').reshape(rows*256,cols*256,3)
 sea=gaussian_filter(data[:,:,0].astype('float32').clip(max=5),1.96)
 coast=gaussian_filter((data[:,:,2]&1).astype('float32'),.63)
 for z,levels in ((coast,[.5]),(sea,[-75,-200,-500,-1000,-1700,-2600,-3400,-4100,-4500])):
  generator=contourpy.contour_generator(z=z,line_type='Separate')
  for level in levels:
   for line in generator.lines(level):
    if len(line)<(7 if level==.5 else 42):continue
    a,b=line.T
    points=list(zip((x+(a+.5)/256)*360/256-180,np.arctan(np.sinh(math.pi*(1-(y+(b+.5)/256)/128)))*180/math.pi))
    pts=simplify(points,.0012 if level>0 else .004)
    if len(pts)<3:continue
    out.append([0 if level>0 else -level,encode_polyline(pts)])
blob=gzip.compress(json.dumps(out,separators=(',',':')).encode(),mtime=0)
print(len(out),'curvas costeras y de profundidad',len(blob),'bytes')
(dest/'costas.bin').write_bytes(blob)
