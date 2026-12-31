#!/usr/bin/env python3
"""Fotos de referencia de Wikimedia Commons, para mirar y no para publicar.

  python3 fotos.py lista "Zaragoza-Delicias train station"      títulos de una categoría (y sus subcategorías)
  python3 fotos.py busca "Zaragoza Delicias interior"           búsqueda libre
  python3 fotos.py baja CARPETA "File:Uno.jpg" "File:Dos.jpg"   descarga a 1280 px como máximo
  python3 fotos.py hoja CARPETA                                 hoja de contactos en CARPETA/hoja.jpg

CARPETA va fuera del repositorio: /home/user/qa/estaciones/<id>/ref.
Commons limita las peticiones por dirección y aquí la compartimos todos, así que
se guarda cada respuesta en /home/user/cache/commons y se espera cuando lo pide.
"""
import hashlib, json, re, sys, time, urllib.parse, urllib.request
from pathlib import Path

CACHE = Path('/home/user/cache/commons')
UA = {'User-Agent': 'referencias-arquitectura/1.0'}

def pedir(url, intentos=14):
    for i in range(intentos):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
        except Exception as e:
            if getattr(e, 'code', 0) in (400, 404): raise
            espera = float((getattr(e, 'headers', None) or {}).get('Retry-After') or 0)
            time.sleep(min(90, espera or 4 * (i + 1)))
    raise SystemExit('Commons no responde: ' + url)

def api(**k):
    k.update(format='json', formatversion=2)
    url = 'https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(sorted(k.items()))
    f = CACHE / (hashlib.sha1(url.encode()).hexdigest() + '.json')
    if not f.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        f.write_bytes(pedir(url))
    return json.loads(f.read_text())

def categoria(nombre, hondo=2):
    nombre = nombre.removeprefix('Category:')
    r = api(action='query', list='categorymembers', cmtitle='Category:' + nombre, cmlimit=400, cmtype='file|subcat')
    for p in r.get('query', {}).get('categorymembers', []):
        if p['ns'] == 6: yield p['title']
        elif hondo: yield from categoria(p['title'], hondo - 1)

def buscar(q):
    r = api(action='query', list='search', srsearch=q, srnamespace=6, srlimit=80)
    return [p['title'] for p in r.get('query', {}).get('search', [])]

def bajar(carpeta, titulos, ancho=1280):
    carpeta = Path(carpeta); carpeta.mkdir(parents=True, exist_ok=True)
    for i in range(0, len(titulos), 20):
        r = api(action='query', titles='|'.join(titulos[i:i + 20]), prop='imageinfo',
                iiprop='url|size|extmetadata', iiurlwidth=ancho, iiextmetadatafilter='LicenseShortName|Artist')
        for p in r['query']['pages']:
            if 'imageinfo' not in p: print('sin imagen', p['title']); continue
            info = p['imageinfo'][0]
            f = carpeta / re.sub(r'[^\w.-]+', '_', p['title'].removeprefix('File:'))
            if f.suffix.lower() not in ('.jpg', '.jpeg', '.png'): f = f.with_suffix('.jpg')
            if not f.exists():
                f.write_bytes(pedir(info['thumburl'] if info['width'] > ancho else info['url']))
                time.sleep(1.2)
            print(f, info['width'], info['height'], info['extmetadata'].get('LicenseShortName', {}).get('value'))

def hoja(carpeta, lado=360, columnas=5):
    from PIL import Image, ImageDraw
    fotos = [f for f in sorted(Path(carpeta).iterdir()) if f.suffix.lower() in ('.jpg', '.jpeg', '.png') and f.stem != 'hoja']
    alto = lado * 3 // 4 + 16
    im = Image.new('RGB', (columnas * lado, alto * -(-len(fotos) // columnas)), '#111')
    d = ImageDraw.Draw(im)
    for i, f in enumerate(fotos):
        x, y = i % columnas * lado, i // columnas * alto
        try: a = Image.open(f).convert('RGB')
        except Exception: continue
        a.thumbnail((lado - 4, alto - 18)); im.paste(a, (x, y)); d.text((x + 2, y + alto - 15), f.stem[:56], fill='#fff')
    im.save(Path(carpeta) / 'hoja.jpg', quality=88); print(Path(carpeta) / 'hoja.jpg', len(fotos))

if __name__ == '__main__':
    if len(sys.argv) < 3: raise SystemExit(__doc__)
    orden, a, *resto = sys.argv[1:]
    if orden == 'lista': print(*dict.fromkeys(categoria(a)), sep='\n')
    elif orden == 'busca': print(*buscar(a), sep='\n')
    elif orden == 'baja': bajar(a, resto)
    elif orden == 'hoja': hoja(a)
    else: raise SystemExit(__doc__)
