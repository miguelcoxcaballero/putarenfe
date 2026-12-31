"""Fotos de referencia de Wikimedia Commons, sin saturar el servicio.

Todos los agentes comparten un candado y un ritmo máximo (una petición cada
1,2 s en toda la máquina). Las fotos se guardan FUERA del repositorio.

    python3 referencias.py categorias "Renfe Class 103"
    python3 referencias.py listar "Renfe Class 103"          # recorre subcategorías
    python3 referencias.py buscar "AVE 103 lateral"
    python3 referencias.py bajar /home/user/qa/trenes/s103/refs "File:Nombre.jpg" [...]
    python3 referencias.py hoja /home/user/qa/trenes/s103/refs  # hoja de contactos
"""
import fcntl
import glob
import json
import os
import sys
import time
import urllib.parse
import urllib.request

UA = {'User-Agent': 'modelado-ferroviario/1.0'}
MEDIDAS = (3840, 1920, 1280, 960, 500, 330, 250)  # anchos de miniatura admitidos


def _pedir(url, intentos=9):
    for i in range(intentos):
        with open('/tmp/commons.lock', 'a+') as c:
            fcntl.flock(c, fcntl.LOCK_EX)
            time.sleep(1.2)
            try:
                return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
            except Exception as e:
                espera = 0
                if getattr(e, 'headers', None):
                    try:
                        espera = float(e.headers.get('Retry-After') or 0)
                    except ValueError:
                        pass
                if getattr(e, 'code', 0) == 404:
                    raise
        time.sleep(min(60, espera or 5 * (i + 1)))
    raise RuntimeError('Commons no responde: ' + url[:120])


def api(**k):
    k.update(format='json')
    for i in range(8):
        r = json.loads(_pedir('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(k)))
        if 'error' not in r:
            return r
        time.sleep(6 * (i + 1))
    raise RuntimeError(r['error'])


def _filas(r):
    return [(p['imageinfo'][0]['width'], p['imageinfo'][0]['height'], p['title'])
            for p in r.get('query', {}).get('pages', {}).values() if 'imageinfo' in p]


def subcategorias(c):
    r = api(action='query', list='categorymembers', cmtitle='Category:' + c, cmtype='subcat', cmlimit=200)
    return [x['title'][9:] for x in r['query']['categorymembers']]


def listar(c, hondo=2):
    yield from _filas(api(action='query', generator='categorymembers', gcmtitle='Category:' + c,
                          gcmtype='file', gcmlimit=300, prop='imageinfo', iiprop='size'))
    if hondo:
        for s in subcategorias(c):
            yield (0, 0, '## ' + s)
            yield from listar(s, hondo - 1)


def buscar(q):
    return _filas(api(action='query', generator='search', gsrsearch=q, gsrnamespace=6, gsrlimit=50,
                      prop='imageinfo', iiprop='size'))


def bajar(titulo, carpeta, ancho=1920):
    os.makedirs(carpeta, exist_ok=True)
    r = api(action='query', titles=titulo, prop='imageinfo', iiprop='url|size|extmetadata', iiurlwidth=1920)
    i = list(r['query']['pages'].values())[0]['imageinfo'][0]
    m = next(m for m in MEDIDAS if m <= ancho and m < i['width'])
    if m != 1920:
        r = api(action='query', titles=titulo, prop='imageinfo', iiprop='url|size|extmetadata', iiurlwidth=m)
        i = list(r['query']['pages'].values())[0]['imageinfo'][0]
    nombre = titulo.split(':', 1)[1].replace('/', '_').replace(' ', '_').rsplit('.', 1)[0][:80] + '.jpg'
    ruta = os.path.join(carpeta, nombre)
    if not os.path.exists(ruta):
        with open(ruta, 'wb') as f:
            f.write(_pedir(i['thumburl']))
    lic = i['extmetadata'].get('LicenseShortName', {}).get('value')
    with open(os.path.join(carpeta, 'FUENTES.txt'), 'a') as f:
        f.write('%s\t%s\t%s\n' % (nombre, i['descriptionurl'], lic))
    return ruta


def hoja(carpeta):
    from PIL import Image, ImageDraw
    fs = [f for f in sorted(glob.glob(carpeta + '/*.jpg'))]
    W, H = 640, 430
    im = Image.new('RGB', (W * 4, H * ((len(fs) + 3) // 4)))
    d = ImageDraw.Draw(im)
    for i, f in enumerate(fs):
        a = Image.open(f).convert('RGB')
        a.thumbnail((W, H))
        im.paste(a, ((i % 4) * W, (i // 4) * H))
        d.text(((i % 4) * W + 5, (i // 4) * H + 5), os.path.basename(f), fill=(255, 0, 0))
    im.save(carpeta + '/hoja.png')
    return carpeta + '/hoja.png'


if __name__ == '__main__':
    orden, *resto = sys.argv[1:] or ['']
    if orden == 'categorias':
        r = api(action='query', list='search', srsearch=resto[0], srnamespace=14, srlimit=40)
        print('\n'.join(x['title'] for x in r['query']['search']))
    elif orden == 'listar':
        for w, h, t in listar(resto[0]):
            print(w, h, t)
    elif orden == 'buscar':
        for w, h, t in buscar(resto[0]):
            print(w, h, t)
    elif orden == 'bajar':
        for t in resto[1:]:
            print(bajar(t, resto[0]))
    elif orden == 'hoja':
        print(hoja(resto[0]))
    else:
        print(__doc__)
