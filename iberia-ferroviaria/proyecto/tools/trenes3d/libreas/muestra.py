"""Hoja de muestra: seis familias × dos épocas sobre los alzados medidos.

    python3 muestra.py salida.webp [--oficial /ruta/a/los/alzados]

Con --oficial intercala el alzado original para comparar (esa hoja no se sube:
las imágenes son ajenas).
"""
import argparse
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQUI, os.path.dirname(AQUI)]
import alzados                                                      # noqa: E402
import pintor                                                       # noqa: E402
from atlas import Atlas, E                                          # noqa: E402

TRENES = [('ave', 'AVE', ['ave-coche', 'ave-cabeza']), ('avlo', 'Avlo', ['avlo-coche-b', 'avlo-cabeza']),
          ('avant', 'Avant', ['avant-coche', 'avant-cabeza']), ('intercity', 'Intercity', ['intercity-coche', 'intercity-cabeza']),
          ('regional', 'Regional', ['regional-coche', 'regional-cabeza']),
          ('cercanias', 'Cercanías', ['cercanias-coche', 'cercanias-cabeza'])]

SERIES = {'ave': 's103', 'avlo': 's106', 'avant': 's104', 'intercity': 's130', 'regional': 's592', 'cercanias': 's452'}


def _oval(d, x0, y0, x1, y1, r, col, borde=None, g=3):
    d.rounded_rectangle([x0, y0, x1, y1], r, fill=col, outline=borde, width=g)


def alzado(v, im, atlas, lado='derecho', cielo=(226, 230, 234)):
    """Vista lateral simulada: recorta la silueta y pone lunas y bogies planos."""
    r = atlas.rect_costado(v['id'], lado)
    w = int(v['largo'] * E)
    a = im.crop((r[0], r[1], r[0] + w, r[1] + r[3])).convert('RGB')
    X = (lambda z: (v['largo'] - z) * E) if lado == 'derecho' else (lambda z: z * E)
    Y = lambda y: (4.30 - y) * E
    m = Image.new('L', a.size, 0)
    dm = ImageDraw.Draw(m)
    alto = min(4.28, v['alto'])
    bajo = v.get('bajo', .62)
    if v.get('silueta'):
        s = v['silueta']
        i = int(np.argmin([z for z, _ in s]))
        sup = [q for q in s[i:]]
        inf = [(z, max(y, .42)) for z, y in s[:i + 1]]
        dm.polygon([(X(z), Y(y)) for z, y in inf + sup + [(v['largo'], alto), (v['largo'], bajo), (inf[0][0], bajo)]], fill=255)
    else:
        dm.rounded_rectangle([X(v['largo']) if lado == 'derecho' else 0, Y(alto), w, Y(bajo)], 14, fill=255)
    d = ImageDraw.Draw(a, 'RGBA')
    # techo redondeado: luz suave de arriba abajo, solo en esta vista de prueba
    g = np.asarray(a).astype(np.float32)
    y = 4.30 - (np.arange(g.shape[0]) + .5) / E
    k = 1 + .10 * np.exp(-((y - 3.35) / .35) ** 2) - .16 * np.clip((1.2 - y) / .9, 0, 1) - .10 * np.clip((y - 3.75) / .5, 0, 1)
    a = Image.fromarray(np.clip(g * k[:, None, None], 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(a, 'RGBA')
    for q in v['ventanas']:
        x0, x1 = sorted((X(q['z0']), X(q['z1'])))
        _oval(d, x0, Y(q['y1']), x1, Y(q['y0']), 14, (52, 56, 60, 255), (12, 13, 15, 255), 3)
        d.polygon([(x0 + 6, Y(q['y1']) + 5), (x0 + (x1 - x0) * .45, Y(q['y1']) + 5), (x0 + (x1 - x0) * .25, Y(q['y0']) - 5), (x0 + 6, Y(q['y0']) - 5)],
                  fill=(255, 255, 255, 22))
    for q in v['puertas']:
        n = 2 if q['ancho'] > 1.25 else 1
        for k in range(n):
            c = q['z'] + (k - (n - 1) / 2) * q['ancho'] / n
            b = min(.30, q['ancho'] / n * .30)
            x0, x1 = sorted((X(c - b), X(c + b)))
            h = q['y1'] - q['y0']
            _oval(d, x0, Y(q['y1'] - h * .14), x1, Y(q['y1'] - h * .52), 18, (36, 39, 43, 255), (10, 11, 13, 255), 3)
    pb = v.get('parabrisas')
    if pb and v.get('silueta'):
        zz = np.linspace(pb['z0'], pb['z1'], 14)
        s = sorted(v['silueta'][i:])
        f = lambda z: float(np.interp(z, [p for p, _ in s], [p for _, p in s]))
        t = np.linspace(0, 1, 14)
        abajo = [(z, f(z) - .34 * np.sin(np.pi * min(1, .08 + u * .92)) ** .8) for z, u in zip(zz, t)]
        d.polygon([(X(z), Y(f(z) + .05)) for z in zz] + [(X(z), Y(q)) for z, q in reversed(abajo)], fill=(22, 25, 29, 255))
    alt = int(Y(0)) + 12
    r = Image.new('RGB', (w, alt), cielo)
    r.paste(a, (0, 0), m)
    d = ImageDraw.Draw(r)
    for b in v.get('bogies') or []:
        e = b['empate'] / 2 if b['empate'] < 3.2 else 1.3
        d.rounded_rectangle([X(b['z']) - (e + .55) * E, Y(.80), X(b['z']) + (e + .55) * E, Y(.38)], 14, fill=(40, 41, 44))
        for s in (-e, e):
            c = X(b['z'] + s)
            d.ellipse([c - .45 * E, Y(.90), c + .45 * E, Y(0)], fill=(58, 58, 61), outline=(24, 24, 26), width=6)
            d.ellipse([c - .14 * E, Y(.59), c + .14 * E, Y(.31)], fill=(98, 97, 96))
    d.rectangle([0, Y(0), w, alt], fill=(120, 112, 104))
    return r


def composicion(claves, familia, epoca, **k):
    vs = [alzados.vehiculo(c) for c in claves]
    im = pintor.pintar(vs, familia, epoca, unidad=k.pop('unidad', 56), serie=SERIES[claves[0].split('-')[0]], **k)
    at = Atlas(vs)
    # el coche «girado» de los alzados tiene su extremo del morro a la izquierda
    ps = [alzado(v, im, at, 'izquierdo' if alzados.A[c][5].get('giro') else 'derecho') for v, c in zip(vs, claves)]
    r = Image.new('RGB', (sum(p.width for p in ps) + 26 * (len(ps) - 1), ps[0].height), (226, 230, 234))
    d = ImageDraw.Draw(r)
    x = 0
    for p in ps:
        if x:
            d.rectangle([x - 28, int((4.30 - 3.5) * E), x + 2, int((4.30 - .8) * E)], fill=(30, 31, 34))
        r.paste(p, (x, 0))
        x += p.width + 26
    return r


def oficial(claves, carpeta):
    c0 = alzados.A[claves[0]]
    im = Image.open(os.path.join(carpeta, 'librea-%s.png' % c0[0])).convert('RGBA')
    f = Image.new('RGBA', im.size, (226, 230, 234, 255))
    f.alpha_composite(im)
    f = f.convert('RGB')
    ps = []
    for c in claves:
        _, e, y0, x0, x1, _ = alzados.A[c]
        q = f.crop((x1, int(y0 - 4.3 * e), x0, int(y0 + 12 / E * e)))
        ps.append(q.resize((int(q.width * E / e), int((4.3 + 12 / E) * E)), Image.LANCZOS))
    r = Image.new('RGB', (sum(p.width for p in ps) + 26 * (len(ps) - 1), ps[0].height), (226, 230, 234))
    x = 0
    for p in ps:
        r.paste(p, (x, 0))
        x += p.width + 26
    return r


def hoja(carpeta=None, ancho=2200, suciedad=.12):
    fuente = ImageFont.truetype(os.path.join(AQUI, 'tipos', 'figtree-500-normal.ttf'), 26)
    fs = []
    for fam, nombre, cl in TRENES:
        t = [('%s · desde el 1 de enero de 2027' % nombre, composicion(cl, fam, 'nueva', suciedad=suciedad))]
        if carpeta:
            t.insert(0, ('%s · alzado oficial' % nombre, oficial(cl, carpeta)))
        t.append(('%s · hasta 2026' % {'intercity': 'Alvia e Intercity', 'regional': 'Media Distancia'}.get(fam, nombre),
                  composicion(cl, 'alvia' if fam == 'intercity' else fam, 'antigua', suciedad=suciedad)))
        for tit, im in t:
            im = im.resize((ancho - 60, int(im.height * (ancho - 60) / im.width)), Image.LANCZOS)
            c = Image.new('RGB', (ancho, im.height + 50), (226, 230, 234))
            ImageDraw.Draw(c).text((30, 10), tit, fill=(40, 44, 50), font=fuente)
            c.paste(im, (30, 44))
            fs.append(c)
        fs.append(Image.new('RGB', (ancho, 18), (190, 196, 202)))
    r = Image.new('RGB', (ancho, sum(f.height for f in fs)))
    y = 0
    for f in fs:
        r.paste(f, (0, y))
        y += f.height
    return r


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('salida')
    p.add_argument('--oficial')
    p.add_argument('--ancho', type=int, default=2200)
    a = p.parse_args()
    im = hoja(a.oficial, a.ancho)
    im.save(a.salida, quality=88)
    print(a.salida, im.size)
