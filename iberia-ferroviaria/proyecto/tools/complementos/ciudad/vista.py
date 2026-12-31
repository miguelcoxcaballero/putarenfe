#!/usr/bin/env python3
"""Comprobación visual de los .bin: planta, perspectiva de maqueta y mapa de OSM al lado.

  python3 vista.py CARPETA_SALIDA codigo [codigo …] [--mapa] [--cerca]
"""
import gzip, io, json, math, struct, sys, time, urllib.request
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

AQUI = Path(__file__).resolve().parent
DATOS = AQUI.parents[2] / 'dist' / 'complementos' / 'ciudad' / 'datos'
USOS = ['#e9e6df', '#f1ede4', '#c9d7e6', '#ecd2b4', '#d5cfe2', '#cfe3d2', '#e8b9b0', '#e6cf86', '#dcb8dc', '#c9c9c9', '#dcd6c8']

def leer(f):
    b = gzip.decompress(Path(f).read_bytes()); assert b[:4] == b'TFC1'
    L = struct.unpack('<I', b[4:8])[0]; cab = json.loads(b[8:8 + L]); K = b[8 + L:]
    col = lambda k: K[cab['columnas'][k][0]:sum(cab['columnas'][k])] if k in cab['columnas'] else b''
    def vi(k):
        r, x, d = [], 0, 0
        for c in col(k):
            x |= (c & 127) << d; d += 7
            if c < 128: r.append(x); x = d = 0
        return r
    def xy(k):
        u = np.array(vi(k), dtype=np.int64); v = np.where(u & 1, -(u >> 1) - 1, u >> 1).reshape(-1, 2); return np.cumsum(v, 0) * cab['paso']
    def pol(p):
        A, V, X = vi(p + '.anillos'), vi(p + '.vertices'), xy(p + '.xy'); a = q = 0; R = []
        for n in A:
            r = []
            for _ in range(n): r.append(X[q:q + V[a]]); q += V[a]; a += 1
            R.append(r)
        return R
    V, X = vi('lin.vertices'), xy('lin.xy'); q = 0; lin = []
    for v in V: lin.append(X[q:q + v]); q += v
    return cab, dict(uso=col('ed.uso'), marca=col('ed.marca'), base=vi('ed.base'), alero=vi('ed.alero'), tejado=vi('ed.tejado'), pol=pol('ed')), \
        dict(tipo=col('sup.tipo'), pol=pol('sup')), dict(tipo=col('lin.tipo'), ancho=vi('lin.ancho'), pol=lin), dict(xy=xy('arb.xy'), forma=col('arb.forma'))

letra = lambda n: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', n) if Path('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf').exists() else ImageFont.load_default(n)
COL = {1: '#a9cbd6', 2: '#cfdcbc', 3: '#efe6d3', 4: '#efe0b6'}

def centro(cab):
    o = cab['marco']['origen']; return (o['lon'] - cab['ref']['lon']) * cab['kx'], (o['lat'] - cab['ref']['lat']) * cab['kz']

def planta(D, n=1100):
    cab, ed, su, li, ar = D; R = cab['radio'] + 40; e0, n0 = centro(cab); k = n / 2 / R
    P = lambda a: [((x - e0) * k + n / 2, n / 2 - (y - n0) * k) for x, y in a]
    im = Image.new('RGB', (n, n), '#f4f1ea'); d = ImageDraw.Draw(im)
    for t, r in sorted(zip(su['tipo'], su['pol']), key=lambda v: v[0] == 1):
        d.polygon(P(r[0]), COL[t])
        for h in r[1:]: d.polygon(P(h), '#f4f1ea')
    for t, w, a in zip(li['tipo'], li['ancho'], li['pol']): d.line(P(a), {4: '#7d7468', 5: '#a08c74', 6: COL[1]}.get(t, '#ffffff'), max(1, round(w / 4 * k)))
    orden = sorted(range(len(ed['pol'])), key=lambda i: ed['alero'][i])
    for i in orden:
        r = ed['pol'][i]; h = ed['alero'][i] / 4; m = max(.32, 1 - h / 62); c = Image.new('RGB', (1, 1), USOS[ed['uso'][i] & 15]).getpixel((0, 0)); c = tuple(int(v * m) for v in c)
        if ed['marca'][i] & 1: c = (c[0], int(c[1] * .86), int(c[2] * .74))
        if len(r) > 1:       # patios: se pintan por máscara
            x = [p for a in r for p in P(a)]; x0, y0 = int(min(p[0] for p in x)), int(min(p[1] for p in x)); w = int(max(p[0] for p in x)) - x0 + 2, int(max(p[1] for p in x)) - y0 + 2
            M = Image.new('L', w, 0); dm = ImageDraw.Draw(M)
            for j, a in enumerate(r): dm.polygon([(px - x0, py - y0) for px, py in P(a)], 0 if j else 255)
            im.paste(c, (x0, y0), M); d.line(P(r[0]) + P(r[0])[:1], '#6d675d', 1)
        else: d.polygon(P(r[0]), c, '#6d675d')
    for (x, y), f in zip(ar['xy'], ar['forma']):
        a, b = P([(x, y)])[0]; s = max(1, (f & 63) / 2 * .22 * k); d.ellipse((a - s, b - s, a + s, b + s), ['#86a36f', '#5f8060', '#a7b05a', '#9db488'][f >> 6])
    for j, s in enumerate(cab['marcas']):
        a, b = P([(s['e'], s['n'])])[0]; d.ellipse((a - 4, b - 4, a + 4, b + 4), '#c2342b'); d.text((a + 6, b - 6), s['nombre'] + ' ' + str(s['alto']) + (' est.' if s['est'] else ''), '#7a120c', letra(12))
    d.text((10, 8), cab['nombre'] + ' · ' + str(cab['n']) + ' · ' + ', '.join(cab['fuentes']), '#222', letra(14)); return im

def perspectiva(D, w=1500, h=950, azimut=None, cerca=False):
    """Pintor sencillo: cámara a la espalda de la estación, luz del noroeste."""
    cab, ed, su, li, ar = D; e0, n0 = centro(cab); az = math.radians(cab['marco']['rumbo'] + 205 if azimut is None else azimut)
    dist, alto = (520, 210) if cerca else (1150, 620); ojo = np.array([e0 - math.sin(az) * dist, n0 - math.cos(az) * dist, alto]); mira = np.array([e0, n0, 0.])
    f = mira - ojo; f /= np.linalg.norm(f); r = np.cross(f, [0, 0, 1]); r /= np.linalg.norm(r); u = np.cross(r, f); F = w * (1.05 if not cerca else .9)
    def P(a):
        v = np.asarray(a, float) - ojo; z = v @ f; z2 = np.maximum(z, 5); return np.stack([w / 2 + F * (v @ r) / z2, h / 2 - F * (v @ u) / z2, z], 1)
    im = Image.new('RGB', (w, h), '#dfe3e6'); d = ImageDraw.Draw(im); suelo = lambda a, z=0: np.column_stack([a, np.full(len(a), z)])
    t = np.linspace(0, 2 * math.pi, 90); R = cab['radio'] + 25; q = P(np.column_stack([e0 + R * np.cos(t), n0 + R * np.sin(t), 0 * t]))
    if (q[:, 2] > 5).all(): d.polygon([tuple(v[:2]) for v in q], '#f3f1ec')
    pinta = lambda a, c: d.polygon([tuple(v[:2]) for v in a], c) if len(a) > 2 and (a[:, 2] > 6).all() else None
    for k, r_ in zip(su['tipo'], su['pol']): pinta(P(suelo(r_[0])), COL[k])
    for k, an, a in zip(li['tipo'], li['ancho'], li['pol']):
        v = P(suelo(a))
        if (v[:, 2] > 6).all(): d.line([tuple(x[:2]) for x in v], {4: '#8b8276', 5: '#a89a88', 6: COL[1]}.get(k, '#e4e0d7'), max(1, round(an / 4 * F / v[:, 2].mean())))
    luz = np.array([-.55, .62]); C = []
    for i, r_ in enumerate(ed['pol']):
        z0, z1, zt = ed['base'][i] / 4, ed['alero'][i] / 4, ed['tejado'][i] / 4; tipo = ed['uso'][i] >> 4 & 7; mk = ed['marca'][i] & 2
        for a in r_:
            for p, q in zip(a, np.roll(a, -1, 0)):
                g = q - p; l = math.hypot(*g)
                if l < .1: continue
                nr = np.array([g[1], -g[0]]) / l; m = (p + q) / 2
                if nr @ (ojo[:2] - m) <= 0: continue
                C.append((np.linalg.norm([*(m - ojo[:2]), z1 / 2 - ojo[2]]), 'c', [(*p, z0), (*q, z0), (*q, z1), (*p, z1)], .74 + .2 * float(nr @ luz), mk))
        c = r_[0].mean(0); de = np.linalg.norm([*(c - ojo[:2]), z1 - ojo[2]]) - 1.5
        if zt and tipo in (1, 2, 3, 4):
            a = r_[0]
            if tipo in (3, 4) or len(a) != 4 and tipo == 2: cumbre = [c, c]
            else:
                l = [math.dist(a[j], a[(j + 1) % len(a)]) for j in range(len(a))]; j = int(np.argmax(l)); v = (a[(j + 1) % len(a)] - a[j]) / l[j]; o_ = (a - c) @ v; hh = (o_.max() - o_.min()) / 2 - (0 if tipo == 1 else min(o_.max() - o_.min(), abs((a - c) @ np.array([-v[1], v[0]])).max() * 2) / 2); cumbre = [c - v * hh, c + v * hh]
            for p, q in zip(a, np.roll(a, -1, 0)):
                cp = min(cumbre, key=lambda k: math.dist(k, p)); cq = min(cumbre, key=lambda k: math.dist(k, q)); g = q - p; l = math.hypot(*g) or 1; nr = np.array([g[1], -g[0]]) / l
                C.append((de, 't', [(*p, z1), (*q, z1), (*cq, z1 + zt), (*cp, z1 + zt)], .9 + .12 * float(nr @ luz), mk))
        else: C.append((de, 't', [(*p, z1) for p in r_[0]], 1.0, mk))
    for (x, y), fo in zip(ar['xy'], ar['forma']): C.append((np.linalg.norm([x - ojo[0], y - ojo[1], ojo[2]]), 'a', (x, y, (fo & 63) / 2, fo >> 6), 0, 0))
    C.sort(key=lambda c: -c[0])
    for de, k, a, s, mk in C:
        if k == 'a':
            x, y, al, fo = a; v = P([(x, y, al * .62), (x, y, 0)]); 
            if v[0][2] < 6: continue
            rr = al * .3 * F / v[0][2]; d.line([tuple(v[1][:2]), tuple(v[0][:2])], '#9b9284', 1); d.ellipse((v[0][0] - rr, v[0][1] - rr * (1.6 if fo == 1 else 1), v[0][0] + rr, v[0][1] + rr), '#c3cfb6'); continue
        n_ = min(1, .25 * max(0, (de - 500) / 1500)); b = np.array([250, 248, 243]) * s if not mk else np.array([243, 214, 170]) * s; b = b * (1 - n_) + np.array([223, 227, 230]) * n_
        v = P(a)
        if (v[:, 2] > 6).all(): d.polygon([tuple(x[:2]) for x in v], tuple(int(min(255, x)) for x in b), tuple(int(max(0, x - 26)) for x in b) if k == 'c' else None)
    for s in cab['marcas'][:10]:
        v = P([(s['e'], s['n'], s['alto'] + 6), (s['e'], s['n'], s['alto'] + 26)])
        if v[0][2] < 6: continue
        d.line([tuple(v[0][:2]), tuple(v[1][:2])], '#8a5a2a', 1); d.text((v[1][0] + 3, v[1][1] - 12), s['nombre'], '#4d2c0e', letra(13))
    v = P([(e0, n0, 0)])[0]; d.ellipse((v[0] - 6, v[1] - 6, v[0] + 6, v[1] + 6), '#c2342b'); d.text((10, 8), cab['nombre'] + ' · rumbo ' + str(cab['marco']['rumbo']), '#222', letra(15)); return im

def mapa(cab, n=1100, z=16):
    """Teselas públicas de OSM, solo para comparar en la revisión."""
    e0, n0 = centro(cab); R = cab['radio'] + 40; lon = cab['ref']['lon'] + e0 / cab['kx']; lat = cab['ref']['lat'] + n0 / cab['kz']
    N = 2 ** z; X = lambda lo: (lo + 180) / 360 * N * 256; Y = lambda la: (1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * N * 256
    x0, x1, y0, y1 = X(lon - R / cab['kx']), X(lon + R / cab['kx']), Y(lat + R / cab['kz']), Y(lat - R / cab['kz'])
    im = Image.new('RGB', (int(x1 - x0), int(y1 - y0)), '#ddd'); C = Path('/home/user/cache/teselas'); C.mkdir(parents=True, exist_ok=True)
    for tx in range(int(x0 // 256), int(x1 // 256) + 1):
        for ty in range(int(y0 // 256), int(y1 // 256) + 1):
            f = C / f'{z}-{tx}-{ty}.png'
            if not f.exists():
                f.write_bytes(urllib.request.urlopen(urllib.request.Request(f'https://tile.openstreetmap.org/{z}/{tx}/{ty}.png', headers={'User-Agent': 'revision-maqueta/1.0'}), timeout=40).read()); time.sleep(.4)
            im.paste(Image.open(f).convert('RGB'), (int(tx * 256 - x0), int(ty * 256 - y0)))
    return im.resize((n, n), Image.LANCZOS)

if __name__ == '__main__':
    sal = Path(sys.argv[1]); sal.mkdir(parents=True, exist_ok=True)
    for c in [a for a in sys.argv[2:] if not a.startswith('-')]:
        D = leer(DATOS / (c + '.bin')); A = planta(D)
        if '--mapa' in sys.argv:
            B = Image.new('RGB', (2200, 1100)); B.paste(A, (0, 0)); B.paste(mapa(D[0]), (1100, 0)); A = B
        A.save(sal / (c + '-planta.png')); perspectiva(D, cerca='--cerca' in sys.argv).save(sal / (c + '-maqueta.png')); print(c, 'dibujada')
