"""Extractos ODbL para completar los trenes con origen o destino en España.
Usar un proceso por región para no retener los nodos descomprimidos.
python tools/red/fronterizas.py /ruta/extractos /ruta/cache portugal
"""
import sys,json,hashlib
from pathlib import Path
import ferrocarriles as osm
name=sys.argv[3]
root=Path(sys.argv[2])/'exterior'
folder=Path(sys.argv[1])
root.mkdir(parents=True,exist_ok=True)
osm.WORK=root
box=(-8.99,40.96,-8.32,42.22) if name=='portugal' else (2.43,42.275,5.97,45.91)
west,south,east,north=box
pbf=folder/(name+'.osm.pbf')
source=folder/(name+'.download')
result=osm.extract(pbf)
target=root/(name+'-trenes.txt')
with result.open() as f,target.open('w')as dst:
 for line in f:
  pts=json.loads(line)[-1]
  if any(west*1e6<x<east*1e6 and south*1e6<y<north*1e6 for x,y in pts):dst.write(line)
with pbf.open('rb') as binary:digest=hashlib.file_digest(binary,'sha256').hexdigest()
(root/(name+'.json')).write_text(json.dumps({'pbf':source.read_text().split()[0]if source.exists()else pbf.name,'sha256':digest,'bounds':box}))
print(target,target.stat().st_size,flush=True)
