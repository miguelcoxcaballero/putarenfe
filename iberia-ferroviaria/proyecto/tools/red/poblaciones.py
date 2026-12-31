"""Public IGN/INE population centres, without their large polygon geometries.
Usage: python tools/red/poblaciones.py /path/to/cache"""
import concurrent.futures, gzip, json, os, sys, time, urllib.request
from pathlib import Path
C=Path(sys.argv[1])/'poblaciones'
C.mkdir(parents=True,exist_ok=True)
URL='https://api-features.ign.es/collections/nuc/items?limit=1000&offset={}&skipGeometry=true&properties=nombre,habitantes,longitud,latitud,altitud,codine&sortby=enidpob&f=json'
root=Path(__file__).resolve().parents[2]/'dist/red/atlas'
def get(i):
 p=C/f'pagina-{i}.json'
 if p.exists():return json.loads(p.read_bytes())
 for k in range(4):
  try:
   u=urllib.request.Request(URL.format(i),headers={'User-Agent':'Iberia-Ferroviaria / 8.0 (https://github.com/miguelcoxcaballero/putarenfe)'})
   with urllib.request.urlopen(u,timeout=35) as f:raw=f.read()
   d=json.loads(raw)
   assert len(d['features'])==d['numberReturned']
   p.write_bytes(raw)
   return d
  except Exception:
   if k==3:raise
   time.sleep(2+k)
total=get(0)['numberMatched']
print('total',total,flush=True)
rows={}
with concurrent.futures.ThreadPoolExecutor(3) as pool:
 for page in pool.map(get,range(0,total,1000)):
  for f in page['features']:
   p=f['properties']
   rows[f['id']]=p
assert len(rows)==total,(len(rows),total)
out=[]
for k,v in rows.items():
 if v['longitud'] is None or v['latitud'] is None or not v['nombre']:continue
 out.append([v['nombre'],round(v['longitud'],5),round(v['latitud'],5),max(0,int(v.get('habitantes') or 0)),round(v['altitud'] or 0),v.get('codine') or str(k)])
out.sort(key=lambda i:(-i[3],i[0]))
print(len(out),'rows',sum(i[3] for i in out),'residents',out[:4],flush=True)
raw=json.dumps(out,separators=(',',':'),ensure_ascii=False).encode()
(root/'nucleos.bin').write_bytes(gzip.compress(raw,compresslevel=9,mtime=0))
