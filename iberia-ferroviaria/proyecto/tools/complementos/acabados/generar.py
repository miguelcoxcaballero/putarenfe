#!/usr/bin/env python3
"""Texturas físicas embaldosables de «acabados», hechas desde cero con numpy y scipy.

  python3 generar.py                 todas
  python3 generar.py terrazo balasto solo esas
  python3 generar.py --hoja          además, hoja de muestras iluminadas en /home/user/qa/visor/acabados

De cada material salen hasta tres WebP: <id>_c (color), <id>_n (normal, convenio OpenGL)
y <id>_o (R oclusión, G rugosidad relativa, B máscara propia del material).
Las piezas con despiece regular (terrazo, granito, piedra, tablas) van SIN juntas: las
dibuja el sombreador en metros, así siempre quedan alineadas y cada loseta puede tomar
un trozo distinto. No se usa ninguna imagen ajena: todo es ruido y geometría con semilla.
"""
import sys, json, math
from pathlib import Path
import numpy as np
from numpy.fft import rfft2, irfft2, fftfreq, rfftfreq
from scipy.ndimage import map_coordinates, gaussian_filter, maximum_filter, minimum_filter
from scipy.spatial import cKDTree
from PIL import Image, ImageDraw

RAIZ = Path(__file__).resolve().parents[3] / 'dist/complementos/acabados'
SALIDA = RAIZ / 'texturas'
QA = Path('/home/user/qa/visor/acabados')
medias = {}

# ---------- utilidades periódicas ----------
def ruido(n, semilla, desde=1, hasta=1e9, beta=1.0, ax=1.0, ay=1.0):
    """Ruido gaussiano periódico de espectro 1/f^beta entre «desde» y «hasta» ciclos por pieza.
    ax>1 estira a lo ancho; ay>1, a lo alto. Media 0, desviación 1."""
    h, w = (n, n) if isinstance(n, int) else n
    g = np.random.default_rng(semilla)
    fy = fftfreq(h, 1 / h)[:, None] * ay
    fx = rfftfreq(w, 1 / w)[None, :] * ax
    f = np.hypot(fx, fy); f[0, 0] = 1
    a = f ** (-(beta + 1) / 2 if beta else 0) * (f >= desde) * np.exp(-(f / hasta) ** 4 if hasta < 1e8 else 0 * f)
    a[0, 0] = 0
    z = irfft2(rfft2(g.standard_normal((h, w))) * a, s=(h, w))
    return (z - z.mean()) / (z.std() + 1e-12)

def suave(a, s): return gaussian_filter(a, s, mode='wrap')
def paso(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def lin(c):
    c = np.asarray(c, float) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def hexa(s): return lin([int(s[i:i + 2], 16) for i in (0, 2, 4)])
def srgb(a):
    a = np.clip(a, 0, 1); return np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)
def normal(h, ancho, alto=None):
    """h en metros; ancho y alto de la pieza en metros. V crece hacia arriba."""
    n, m = h.shape; alto = alto or ancho
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * m / (2 * ancho)
    dy = -(np.roll(h, -1, 0) - np.roll(h, 1, 0)) * n / (2 * alto)
    z = 1 / np.sqrt(1 + dx * dx + dy * dy)
    return np.stack([-dx * z, -dy * z, z], -1)
def hueco(h, pxm, radios, fuerza):
    """Oclusión aproximada: cuánto queda cada punto por debajo de su entorno, a varios radios (m)."""
    o = np.zeros_like(h)
    for r in radios:
        o += np.clip(suave(h, r * pxm) - h, 0, None) / r
    return np.exp(-fuerza * o)

def guardar(nombre, color=None, n=None, orm=None, qc=80, qn=86, qo=74, lado_n=None, lado_o=512):
    SALIDA.mkdir(parents=True, exist_ok=True); t = 0
    def escribe(suf, a, q, lado=None):
        im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
        if lado and im.width > lado: im = im.resize((lado, round(im.height * lado / im.width)), Image.LANCZOS)
        f = SALIDA / f'{nombre}_{suf}.webp'
        im.save(f, quality=q, method=6, use_sharp_yuv=True); return f.stat().st_size
    partes = []
    if color is not None:
        medias[nombre] = [round(float(v), 4) for v in np.clip(color, 0, 1).mean((0, 1))]
        partes.append(('c', escribe('c', srgb(color), qc)))
    if n is not None: partes.append(('n', escribe('n', n * .5 + .5, qn, lado_n)))
    if orm is not None: partes.append(('o', escribe('o', orm, qo, lado_o)))
    print(f'{nombre:12}', ' '.join(f'{k}:{v/1024:.0f}K' for k, v in partes), 'media', medias.get(nombre), flush=True)

# ---------- piedras de aglomerado ----------
def poligonos(n, lado, tamanos, cobertura, semilla, caras=(5, 8), aire=0.0):
    """Coloca chinas poligonales convexas sin solaparse. Devuelve índice (-1 = pasta) y distancia al borde en px."""
    g = np.random.default_rng(semilla)
    ident = np.full((n, n), -1, np.int32); borde = np.zeros((n, n), np.float32)
    k, usado = 0, 0
    pxm = n / lado
    for (dmin, dmax), cuota in zip(tamanos, cobertura):
        meta = usado + cuota * n * n; fallos = 0
        while usado < meta and fallos < 4000:
            r = g.uniform(dmin, dmax) * .5 * pxm; R = int(math.ceil(r * 1.35)) + 1
            cx, cy = g.uniform(0, n, 2)
            ix = (np.arange(int(cx) - R, int(cx) + R + 1)); iy = (np.arange(int(cy) - R, int(cy) + R + 1))
            c = int(g.integers(*caras)); a = (np.arange(c) + g.uniform(-.32, .32, c)) * 2 * np.pi / c + g.uniform(0, 7)
            d = r * g.uniform(.62, 1.05, c); est = g.uniform(.62, 1)
            X = (ix - cx)[None, :]; Y = (iy - cy)[:, None]
            t = g.uniform(0, np.pi); U = (X * np.cos(t) + Y * np.sin(t)); V = (-X * np.sin(t) + Y * np.cos(t)) / est
            dist = np.min(d[:, None, None] - np.cos(a)[:, None, None] * U - np.sin(a)[:, None, None] * V, 0)
            m = dist > 0
            jx, jy = ix % n, iy % n; sub = np.ix_(jy, jx)
            zona = dist > -aire * pxm
            if (ident[sub][zona] >= 0).mean() > .02: fallos += 1; continue
            s = ident[sub]; m &= s < 0; s[m] = k; ident[sub] = s
            b = borde[sub]; b[m] = dist[m]; borde[sub] = b
            usado += int(m.sum()); k += 1
    return ident, borde, k

def terrazo():
    n, L = 1024, 1.2; g = np.random.default_rng(11)
    ident, borde, k = poligonos(n, L, [(.014, .026), (.007, .014), (.003, .007)], [.20, .20, .16], 11)
    pasta = hexa('c6bfb2')[None, None] * (1 + .04 * ruido(n, 12, 2, 60, 1.2) + .05 * ruido(n, 13, 120, 420, 0))[..., None]
    paleta = np.stack([hexa(c) for c in ['f1ece2', 'e2dacb', 'cfc6b8', 'aca79f', '918c85', '75716c', 'bfa587', 'a07f60', '4f4c49', 'f6f3ec']])
    p = np.array([.18, .13, .12, .16, .13, .09, .06, .03, .04, .06]); p /= p.sum()
    tono = paleta[g.choice(len(paleta), k, p=p)] * g.uniform(.88, 1.08, (k, 1))
    veta = 1 + .07 * ruido(n, 14, 20, 300, .6)
    col = np.where((ident >= 0)[..., None], tono[np.maximum(ident, 0)] * veta[..., None], pasta)
    aro = paso(0, 1.2, borde); col = np.where((ident >= 0)[..., None], pasta * .86 + (col - pasta * .86) * aro[..., None], col)
    por = suave(((ruido(n, 15, 150, 420, 0) > 3.35) & (ident < 0)).astype(float), .8) * 2          # poros sueltos de la pasta
    col *= (1 - .5 * np.clip(por, 0, 1))[..., None]
    rug = np.where(ident >= 0, .40, .60) + .05 * ruido(n, 16, 3, 40, 1) + .25 * np.clip(por, 0, 1)
    orm = np.stack([1 - .4 * np.clip(por, 0, 1), rug, (ident >= 0) * 1.0], -1)
    guardar('terrazo', col, None, orm, qc=74, qo=60)

def fracturas(n, semilla, cuantas, largo, ancho, rumbo, abre=.35, ramas=2, finas=0, quiebro=.16):
    """Red de grietas selladas: trazos quebrados con rumbo dominante, que se afinan hacia las puntas y se
    ramifican en ángulo. largo y ancho en fracción de la pieza y píxeles; se dibuja envuelto en los bordes."""
    g = np.random.default_rng(semilla); K = 2; im = Image.new('L', (n * K, n * K)); d = ImageDraw.Draw(im)
    def trazo(x, y, ang, lon, w, prof):
        m = max(5, int(lon / 13)); xs, ys, ws = [x], [y], []
        a = ang
        for i in range(m):
            if g.uniform() < .22: a = ang + g.normal(0, quiebro * 2.2)                       # salto de rumbo
            a += g.normal(0, quiebro * .45); q = lon / m
            xs.append(xs[-1] + np.cos(a) * q); ys.append(ys[-1] + np.sin(a) * q)
        t = np.linspace(0, 1, m + 1); perfil = np.sin(np.pi * np.clip(t * .92 + .04, 0, 1)) ** .6
        lente = np.interp(t, np.linspace(0, 1, 7), g.gamma(1.5, .62, 7)); ws = np.maximum(.25, w * perfil * (.25 + lente))
        xs = np.array(xs); ys = np.array(ys)
        nx = -np.gradient(ys); ny = np.gradient(xs); l = np.hypot(nx, ny) + 1e-9; nx /= l; ny /= l
        j = 1 + g.normal(0, .22, m + 1)
        P = np.concatenate([np.stack([xs + nx * ws * j, ys + ny * ws * j], -1), np.stack([xs - nx * ws, ys - ny * ws], -1)[::-1]]) * K
        for ox in (-1, 0, 1):
            for oy in (-1, 0, 1):
                Q = P + np.array([ox, oy]) * n * K
                if Q[:, 0].max() > 0 and Q[:, 1].max() > 0 and Q[:, 0].min() < n * K and Q[:, 1].min() < n * K:
                    d.polygon([tuple(p) for p in Q], fill=int(np.clip(150 + 70 * min(w, 1.6), 0, 255)))
        if prof > 0:
            for _ in range(g.poisson(ramas)):
                i = int(g.integers(1, m)); trazo(xs[i], ys[i], ang + g.choice([-1, 1]) * g.uniform(.35, 1.15), lon * g.uniform(.18, .5), ws[i] * g.uniform(.35, .75), prof - 1)
    for _ in range(cuantas):
        trazo(*g.uniform(0, n, 2), rumbo + g.normal(0, abre), n * g.uniform(*largo), g.gamma(1.4, ancho / 1.4), 2)
    for _ in range(finas):
        trazo(*g.uniform(0, n, 2), rumbo + g.normal(0, 1.1), n * g.uniform(.02, .10), g.uniform(.25, .6), 0)
    return np.asarray(im.resize((n, n), Image.BOX), float) / 255

def rojo():
    # Mármol rojo del vestíbulo de Sants: pasta granate casi lisa, nubes grises y red de calcita blanca muy nítida.
    # Pieza de 2,4 m. Las vetas se dibujan por distancia, para que tengan canto y no parezcan humo.
    n, L = 1536, 2.4
    def giro(z, k): return np.roll(z, k, (0, 1))
    nube = ruido(n, 157, 1, 30, 1.5); grumo = ruido(n, 158, 10, 160, 1.1); fino = ruido(n, 159, 120, 700, .5)
    base = hexa('5d372e')[None, None]; oscuro = hexa('402622')[None, None]; claro = hexa('7c5147')[None, None]; gris = hexa('7f736a')[None, None]
    col = base + (oscuro - base) * paso(.1, 1.9, nube)[..., None] * .8 + (claro - base) * paso(.2, 2.1, -nube)[..., None] * .8
    col = col * (1 + .10 * grumo + .045 * fino)[..., None]
    g1 = paso(1.0, 2.1, ruido(n, 160, 1, 14, 1.3) + .25 * grumo); col += (gris - col) * (.55 * g1)[..., None]
    v = np.maximum(fracturas(n, 161, 46, (.12, .62), 1.5, .62, finas=230), .85 * fracturas(n, 162, 26, (.08, .34), .9, 2.25, abre=.5, finas=120))
    ox, oy = (3.5 * ruido(n, 163 + k, 8, 160, 1.2) for k in (0, 1)); yy, xx = np.mgrid[0:n, 0:n]        # canto irregular
    v = map_coordinates(v, [yy + oy, xx + ox], order=1, mode='grid-wrap')
    v *= np.clip(.78 + .3 * ruido(n, 169, 20, 260, .7), .15, 1)
    halo = suave(v, 7); col += (hexa('8d6a5e') - col) * (.55 * np.clip(halo * 1.6, 0, 1))[..., None]
    col += (hexa('ece4d9') - col) * (.90 * v)[..., None]
    guardar('rojo', col, None, np.stack([np.ones((n, n)), np.clip(.45 + .05 * grumo + .14 * v + .05 * nube, 0, 1), v], -1), qc=76, qo=60)

def granito():
    n, L = 1024, 1.2; g = np.random.default_rng(21); N = 78000
    pts = g.uniform(0, n, (N, 2)); arbol = cKDTree(pts, boxsize=n)
    yy, xx = np.mgrid[0:n, 0:n]; w = 2.2
    q = np.stack([(xx + w * ruido(n, 22, 40, 300, .6)).ravel() % n, (yy + w * ruido(n, 23, 40, 300, .6)).ravel() % n], -1)
    d, i = arbol.query(q, k=2, workers=2); i0 = i[:, 0].reshape(n, n); canto = (d[:, 1] - d[:, 0]).reshape(n, n)
    grupo = ruido(n, 24, 10, 90, .8)[pts[:, 1].astype(int) % n, pts[:, 0].astype(int) % n]
    u = g.uniform(size=N) + .03 * grupo
    pal = np.stack([hexa(c) for c in ['4a4a4d', '777879', '9a9a99', 'b2b1af', 'c4c2be', 'd4d1cc']])
    cls = np.searchsorted([.055, .17, .42, .72, .92], u)
    tono = pal[np.clip(cls, 0, 5)] * g.uniform(.9, 1.1, (N, 1)); alt = np.where(cls == 0, -.55, g.normal(0, .5, N))
    col = tono[i0] * (1 + .05 * ruido(n, 25, 200, 500, 0))[..., None] * (1 + .03 * ruido(n, 26, 1, 12, 1.3))[..., None]
    h = suave(alt[i0], .9) * .00030 + .00016 * ruido(n, 27, 60, 380, .5) + .0003 * ruido(n, 28, 6, 60, 1.2)
    ao = hueco(h, n / L, (.0025, .008), 2.4); col *= (.72 + .28 * ao)[..., None]
    rug = .62 + .07 * ruido(n, 29, 60, 400, .3) - .22 * (cls[i0] >= 5) - .12 * (cls[i0] == 2)
    guardar('granito', col, normal(h, L), np.stack([ao, rug, canto / 8], -1), qc=66, qn=62, qo=62, lado_n=1024)

def caliza():
    # Caliza crema de grano fino: vale apomazada (zócalos, peldaños) y pulida (suelos de mármol crema). Pieza de 1,6 m.
    n, L = 1024, 1.6; g = np.random.default_rng(31)
    b = ruido(n, 31, 1, 40, 1.1, ax=.7); f = ruido(n, 32, 40, 480, .5)
    base = hexa('ddd2bf')[None, None]; frio = hexa('cec5b5')[None, None]; ocre = hexa('a88a68')[None, None]
    col = frio + (base - frio) * paso(-1.8, 1.6, b)[..., None]
    v = fracturas(n, 33, 16, (.10, .55), .55, .45, abre=.5, finas=60, quiebro=.22); v2 = fracturas(n, 38, 14, (.10, .4), .8, .9, abre=.6, finas=70)
    col += (ocre - col) * (.55 * v + .30 * suave(v, 4))[..., None]; col += (hexa('efe6d4') - col) * (.6 * v2)[..., None]
    ident, borde, k = poligonos(n, L, [(.006, .015), (.0025, .006)], [.03, .07], 35, caras=(6, 11))   # fósiles
    t = g.uniform(.86, 1.12, k); col *= np.where(ident >= 0, 1 + (t[np.maximum(ident, 0)] - 1) * paso(0, 2.5, borde), 1)[..., None]
    col *= (1 + .045 * f)[..., None]
    poro = paso(2.6, 3.3, ruido(n, 36, 60, 330, .3)); h = -.0005 * poro + .00010 * f + .00030 * ruido(n, 37, 2, 25, 1.4)
    col *= (1 - .35 * poro)[..., None]
    ao = hueco(h, n / L, (.003, .01), 1.6)
    guardar('caliza', col, normal(h, L), np.stack([ao, .56 + .05 * b + .05 * f + .2 * poro, poro], -1), qc=82, qn=80, qo=66, lado_n=512)

def hormigon():
    n, L = 1024, 2.4; g = np.random.default_rng(41); pxm = n / L
    nube = ruido(n, 41, 1, 24, 1.5); nube2 = ruido(n, 42, 4, 90, 1.1); fino = ruido(n, 43, 150, 500, .2)
    chorro = ruido(n, 44, 1, 200, 1.0, ay=9) * paso(-.6, 1.4, ruido(n, 45, 1, 6, 1))
    base = hexa('b3b1ac')[None, None]
    col = base * (1 + .075 * nube + .05 * nube2 + .035 * fino - .045 * np.clip(chorro, 0, 3))[..., None]
    calido = hexa('b8ad9c')[None, None]; col += (calido - col) * (.12 * paso(.4, 2.2, ruido(n, 46, 1, 10, 1.4)))[..., None]
    h = .0005 * nube + .00012 * fino + .00025 * nube2; poro = np.zeros((n, n))
    N = 2600; zona = ruido(n, 47, 1, 8, 1)                                    # coqueras, agrupadas en rodales
    for _ in range(N * 3):
        x, y = g.uniform(0, n, 2)
        if zona[int(y), int(x)] < g.normal(.35, .8): continue
        r = min(.0095, .0011 * (1 / max(g.uniform(), 1e-3)) ** .52) * pxm; R = int(r * 1.8) + 2
        ix = np.arange(int(x) - R, int(x) + R + 1); iy = np.arange(int(y) - R, int(y) + R + 1)
        e = g.uniform(.65, 1); a = g.uniform(0, 3.2); X = (ix - x)[None]; Y = (iy - y)[:, None]
        d = np.hypot(X * np.cos(a) + Y * np.sin(a), (-X * np.sin(a) + Y * np.cos(a)) / e) / r
        s = np.ix_(iy % n, ix % n); poro[s] = np.maximum(poro[s], (1 - paso(.55, 1.12, d)) * min(1, r / 1.1))
    h -= .0035 * poro; ao = hueco(h, pxm, (.006, .02), 1.5)
    col *= (1 - .52 * poro)[..., None]
    fis = np.abs(ruido(n, 48, 2, 200, 1.7)); fis = np.exp(-(fis / .008) ** 2) * paso(.9, 1.7, ruido(n, 49, 1, 5, 1)); col *= (1 - .3 * fis)[..., None]
    guardar('hormigon', col, normal(h, L), np.stack([ao, .74 + .06 * nube2 + .03 * fino - .05 * nube, poro], -1), qc=76, qn=80, qo=68)

def ladrillo():
    # Aparejo a soga con junta de 10 mm: módulo 250 × 60 mm. Pieza de 1,00 × 0,96 m.
    n, W, H = 1024, 1.0, .96; g = np.random.default_rng(51); cols, filas = 4, 16
    yy, xx = np.mgrid[0:n, 0:n]; X = (xx + .5) / n * W; Y = (yy + .5) / n * H
    onda = .0005
    X = X + onda * ruido(n, 52, 8, 120, 1); Y = Y + onda * .6 * ruido(n, 53, 8, 120, 1)
    fila = np.floor(Y / .06).astype(int); fy = Y - fila * .06; fila %= filas
    Xd = X + (fila % 2) * .125; c = np.floor(Xd / .25).astype(int); fx = Xd - c * .25; c %= cols
    k = fila * cols + c; N = cols * filas
    dx = np.minimum(fx, .25 - fx) - .005; dy = np.minimum(fy, .06 - fy) - .005
    jit = g.uniform(-.0014, .0014, (N, 2)); dx = dx + jit[k, 0]; dy = dy + jit[k, 1] * .7
    r = .004; q = np.hypot(np.minimum(dx - r, 0), np.minimum(dy - r, 0)); d = np.where((dx < r) & (dy < r), r - q, np.minimum(dx, dy))
    masa = paso(-.0009, .0009, d)                                            # 1 ladrillo, 0 mortero
    base = np.stack([hexa(s) for s in ['a25a43', 'ad6549', '964f3c', 'b6745a', '874a3a', 'a6664f', '744338']])
    tono = base[g.choice(7, N, p=[.24, .22, .18, .13, .11, .09, .03])] * g.uniform(.9, 1.1, (N, 1))
    grano = ruido(n, 54, 90, 500, .1); nube = ruido(n, 55, 4, 60, 1.1); tueste = paso(.9, 2.4, ruido(n, 56, 5, 40, 1) + g.uniform(-.9, 1.0, N)[k])
    col = tono[k] * (1 + .085 * grano + .07 * nube)[..., None]; col *= (1 - .42 * tueste)[..., None]
    sal = paso(.9, 2.6, ruido(n, 57, 3, 40, 1.1)); col += (hexa('cdb8a4') - col) * (.16 * sal)[..., None]
    arena = ruido(n, 58, 120, 500, 0); mort = hexa('b9ae9c')[None, None] * (1 + .10 * arena + .07 * ruido(n, 59, 4, 60, 1))[..., None]
    col = mort + (col - mort) * masa[..., None]
    poro = paso(2.5, 3.2, ruido(n, 60, 70, 330, .2)) * masa
    h = masa * (.0062 + g.normal(0, .0005, N)[k]) * np.clip(1 - np.exp(-np.clip(d, 0, 1) / .0016), 0, 1)
    h += .00020 * grano * masa + .00026 * arena * (1 - masa) - .0014 * poro + .00035 * nube * masa
    ao = hueco(h, n / W, (.004, .012), 1.15); col *= (1 - .4 * poro)[..., None] * (.6 + .4 * ao)[..., None]
    guardar('ladrillo', col, normal(h, W, H), np.stack([ao, .80 + .07 * grano - .12 * tueste + .06 * (1 - masa), masa], -1), qc=74, qn=78, qo=70, lado_n=1024)

def balasto():
    n, L = 1024, 1.6; g = np.random.default_rng(61); pxm = n / L
    h = np.full((n, n), -.05, np.float32); ident = np.zeros((n, n), np.int32); N = 4600
    for k in range(N):
        t = k / N; r = g.uniform(.017, .034) * (1.0 if g.uniform() < .8 else .6); R = int(r * 1.25 * pxm) + 1
        x, y = g.uniform(0, n, 2); z = -.055 + .058 * t ** .8 + g.uniform(-.006, .006)
        ix = np.arange(int(x) - R, int(x) + R + 1); iy = np.arange(int(y) - R, int(y) + R + 1)
        Xm = ((ix - x) / pxm)[None]; Ym = ((iy - y) / pxm)[:, None]
        # piedra = intersección de semiespacios: cara de arriba = mínimo de planos
        m = 13; a = g.uniform(0, 2 * np.pi, m); inc = np.concatenate([g.uniform(.05, .55, 5), g.uniform(.6, 1.25, 8)])
        a[5:] = np.arange(8) * np.pi / 4 + g.uniform(-.3, .3, 8)
        s, c = np.sin(inc)[:, None, None], np.cos(inc)[:, None, None]
        dd = (r * g.uniform(.66, .98, m))[:, None, None]
        top = np.min((dd - s * (np.cos(a)[:, None, None] * Xm + np.sin(a)[:, None, None] * Ym)) / c, 0) + z
        dentro = top > z - r * .35
        sel = np.ix_(iy % n, ix % n); H = h[sel]; mm = dentro & (top > H); H[mm] = top[mm]; h[sel] = H; I = ident[sel]; I[mm] = k; ident[sel] = I
    pal = np.stack([hexa(s) for s in ['8d8c89', 'a09e9a', '7a7977', 'aba8a2', '6a6968', '958a80', '857b72', '9b9e9f']])
    tono = pal[g.choice(8, N, p=[.2, .18, .16, .12, .1, .09, .07, .08])] * g.uniform(.85, 1.16, (N, 1))
    fino = ruido(n, 62, 100, 480, .3); med = ruido(n, 63, 20, 160, .8)
    h2 = suave(h, .55) + .00035 * fino + .0006 * med
    ao = hueco(h2, pxm, (.006, .016, .04), .62); ao = np.clip(ao * 1.08, .05, 1)
    canto = np.clip((h2 - suave(h2, 2.2)) * 700, 0, 1)                         # aristas partidas, más claras
    polvo = paso(-.2, 1.6, ruido(n, 64, 1, 10, 1.2))
    col = tono[ident] * (1 + .10 * fino + .08 * med)[..., None]; col += (hexa('c2bab0') - col) * (.30 * canto)[..., None]
    col += (hexa('8f8171') - col) * (.14 * polvo)[..., None]; col *= (.30 + .70 * ao)[..., None]
    guardar('balasto', col, normal(h2, L), np.stack([ao, .86 + .05 * fino, canto], -1), qc=62, qn=60, qo=60)

def asfalto():
    n, L = 512, 1.0; g = np.random.default_rng(71)
    ident, borde, k = poligonos(n, L, [(.007, .013), (.004, .007)], [.22, .24], 71)
    t = np.stack([hexa(s) for s in ['6b6a68', '7d7b77', '5a5a5a', '8b867e', '4b4b4c']])[g.integers(0, 5, k)] * g.uniform(.85, 1.15, (k, 1))
    f = ruido(n, 72, 60, 250, .2); betun = hexa('3f3f40')[None, None] * (1 + .12 * f)[..., None]
    b = paso(0, 2, borde); col = np.where((ident >= 0)[..., None], betun + (t[np.maximum(ident, 0)] * (1 + .08 * f)[..., None] - betun) * (b * .75)[..., None], betun)
    h = np.where(ident >= 0, b * .0016, 0) * g.uniform(.4, 1, k)[np.maximum(ident, 0)] + .0003 * f
    ao = hueco(h, n / L, (.004, .012), 1.6); col *= (.6 + .4 * ao)[..., None] * (1 + .06 * ruido(n, 73, 1, 10, 1.2))[..., None]
    guardar('asfalto', col, normal(suave(h, .6), L), np.stack([ao, .86 + .05 * f, b], -1), qc=66, qn=70, qo=60, lado_o=256)

def madera():
    # Tabla de 0,6 × 2,4 m con la veta a lo largo de V. El despiece lo pone el sombreador.
    h, w = 1024, 512; W, H = .6, 2.4; g = np.random.default_rng(81)
    xx = (np.arange(w) + .5) / w
    alabeo = ruido((h, w), 81, 1, 6, 1.8, ax=1, ay=5) * .035 + ruido((h, w), 82, 3, 40, 1.4, ay=14) * .006
    X = xx[None] + alabeo
    fase = 2 * np.pi * (34 * X - 9 / (2 * np.pi) * np.cos(2 * np.pi * X))         # anillos más juntos o más abiertos
    anillo = (.5 + .5 * np.sin(fase)) ** 1.6
    fibra = ruido((h, w), 83, 30, 260, .2, ay=22); poro = paso(1.5, 2.6, ruido((h, w), 84, 60, 256, 0, ay=14))
    claro, oscuro = hexa('d3ad78'), hexa('a8794a')
    col = claro[None, None] + (oscuro - claro)[None, None] * (.75 * anillo)[..., None]
    col *= (1 + .055 * fibra + .06 * ruido((h, w), 85, 1, 8, 1.2, ay=3))[..., None] * (1 - .30 * poro)[..., None]
    hh = -.00022 * poro + .00005 * fibra - .00006 * anillo
    guardar('madera', col, normal(hh, W, H), np.stack([1 - .3 * poro, .46 + .10 * anillo + .05 * fibra + .15 * poro, poro], -1), qc=74, qn=72, qo=60, lado_n=512, lado_o=256)

def chapa():
    # Grecada 250/45: cinco... cuatro ondas por metro, crestas anchas y valles estrechos. Ondas a lo largo de V.
    n, L = 512, 1.0; xx = (np.arange(n) + .5) / n; p = (xx * 4) % 1
    d = np.abs(p - .5) * .25                                                   # distancia al centro de la cresta (m)
    per = 1 - paso(.062, .088, d); per = per * .042
    nerv = .0016 * np.exp(-((d - .02) / .004) ** 2)                            # nervios de rigidez en la cresta
    h = np.tile((per - nerv)[None], (n, 1)) + .00022 * ruido(n, 91, 1, 12, 1.2)
    ao = hueco(h, n / L, (.02, .05), .55); suc = ruido(n, 92, 1, 90, 1.1, ay=10)
    valle = 1 - per / .042
    col = hexa('c3c5c4')[None, None] * (1 + .03 * ruido(n, 93, 1, 60, 1) - .05 * np.clip(suc, 0, 2) * (.4 + .6 * valle))[..., None] * (.55 + .45 * ao)[..., None]
    tor = np.zeros((n, n)); yy, xg = np.mgrid[0:n, 0:n] / n                      # tornillos cada 50 cm en el valle
    for cx in (0, .25, .5, .75):
        for cy in (.25, .75):
            q = np.hypot((xg - cx + .5) % 1 - .5, yy - cy); tor = np.maximum(tor, 1 - paso(.0055, .0085, q)); col *= (1 - .25 * np.exp(-(q / .013) ** 2))[..., None]
    h = h + .004 * tor
    guardar('chapa', col, normal(h, L), np.stack([ao, .50 + .07 * suc - .08 * tor, tor], -1), qc=70, qn=84, qo=66, lado_o=256)

def podotactil():
    n, L = 512, .4; g = np.random.default_rng(101); yy, xx = (np.mgrid[0:n, 0:n] + .5) / n * L
    fx = (xx % .05) - .025; fy = (yy % .05) - .025; d = np.hypot(fx, fy)
    b = 1 - paso(.0085, .0145, d); f = ruido(n, 102, 60, 250, .2); m = ruido(n, 103, 2, 40, 1)
    junta = np.minimum.reduce([xx, yy, L - xx, L - yy]); j = paso(.0008, .0026, junta)
    h = b * .005 + .00012 * f + (j - 1) * .003
    ao = hueco(h, n / L, (.006, .015), .9)
    desgaste = b * paso(-.6, 1.2, m)                                          # coronas pulidas por las suelas
    col = hexa('d9d3c4')[None, None] * (1 + .05 * f + .045 * m)[..., None] * (.62 + .38 * ao)[..., None] * (1 + .06 * desgaste)[..., None]
    col *= (.45 + .55 * j)[..., None]
    guardar('podotactil', col, normal(h, L), np.stack([ao, .72 - .22 * desgaste + .05 * f, b], -1), qc=72, qn=84, qo=68, lado_o=256)

def goma():
    n, L = 512, .3; yy, xx = (np.mgrid[0:n, 0:n] + .5) / n * L; p = .0375
    d = np.hypot((xx % p) - p / 2, (yy % p) - p / 2); b = 1 - paso(.0110, .0128, d); f = ruido(n, 112, 60, 250, .2)
    h = b * .0012 + .00005 * f; ao = hueco(h, n / L, (.003, .008), .8); pol = paso(-.2, 1.8, ruido(n, 113, 2, 60, 1))
    col = hexa('5b5e60')[None, None] * (1 + .06 * f + .10 * pol * (1 - b))[..., None] * (.7 + .3 * ao)[..., None]
    guardar('goma', col, normal(h, L), np.stack([ao, .62 - .14 * b + .16 * pol, b], -1), qc=66, qn=80, qo=60, lado_n=512, lado_o=256)

def comunes():
    # detalle: R acero cepillado (vetas en U), G pintura (piel de naranja y desconchones), B vidrio (velo, gotas, dedos)
    n = 512; g = np.random.default_rng(121)
    cep = .62 * ruido(n, 121, 2, 256, .1, ax=60) + .38 * ruido(n, 122, 2, 200, .6, ax=18)
    piel = ruido(n, 123, 30, 120, .4) * .6 + ruido(n, 124, 2, 20, 1.1) * .5
    velo = ruido(n, 125, 1, 30, 1.4) * .55 + np.clip(ruido(n, 126, 1, 120, .9, ay=14), 0, 3) * .55
    got = np.zeros((n, n)); yy, xx = np.mgrid[0:n, 0:n]
    for _ in range(260):
        x, y = g.uniform(0, n, 2); r = g.uniform(1.2, 3.4); q = np.hypot((xx - x + n / 2) % n - n / 2, (yy - y + n / 2) % n - n / 2)
        got = np.maximum(got, np.exp(-((q - r) / .8) ** 2) * g.uniform(.3, 1))
    a = np.stack([.5 + .16 * cep, .5 + .15 * piel, .34 + .13 * velo + .30 * got], -1)
    f = SALIDA / 'detalle.webp'; Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(f, quality=78, method=6); print('detalle', f.stat().st_size // 1024, 'K')
    # macro: tres manchas independientes para romper la repetición (R tono, G desgaste, B suciedad)
    n = 512; m = [ruido(n, 131, 1, 60, 1.3), ruido(n, 132, 1, 90, 1.1), np.clip(ruido(n, 133, 1, 120, 1.2), -2, 3)]
    a = np.stack([.5 + .17 * v for v in m], -1); f = SALIDA / 'macro.webp'
    Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(f, quality=70, method=6); print('macro', f.stat().st_size // 1024, 'K')
    # ondas: normal muy suave de planeidad imperfecta (pulidos, chapas y enlucidos). Pieza de 2 m.
    h = .00045 * ruido(n, 141, 1, 9, 1.6) + .000022 * ruido(n, 142, 40, 200, .4)
    v = normal(h, 2.0); v[..., :2] *= 6; v /= np.linalg.norm(v, axis=-1, keepdims=True)
    f = SALIDA / 'ondas_n.webp'; Image.fromarray(((v * .5 + .5) * 255 + .5).astype(np.uint8)).save(f, quality=88, method=6); print('ondas', f.stat().st_size // 1024, 'K')

TODO = dict(terrazo=terrazo, rojo=rojo, granito=granito, caliza=caliza, hormigon=hormigon, ladrillo=ladrillo, balasto=balasto, asfalto=asfalto,
            madera=madera, chapa=chapa, podotactil=podotactil, goma=goma, comunes=comunes)

def hoja():
    """Muestras iluminadas a 45°, repetidas 2×2 para ver costuras."""
    ids = [i for i in TODO if (SALIDA / f'{i}_c.webp').exists()]; S = 520; cols = 4
    im = Image.new('RGB', (S * cols, S * math.ceil(len(ids) / cols)))
    L = np.array([-.5, .55, .67]); L /= np.linalg.norm(L)
    for k, i in enumerate(ids):
        def lee(s):
            f = SALIDA / f'{i}_{s}.webp'
            return np.asarray(Image.open(f).convert('RGB').resize((S, S), Image.LANCZOS)).astype(float) / 255 if f.exists() else None
        c, n = lee('c'), lee('n'); c = lin(c * 255)
        s = 1.0 if n is None else np.clip(((n * 2 - 1) @ L), 0, 1)[..., None] / L[2]
        a = srgb(c * s); a = np.tile(a, (2, 2, 1))[S // 2:S // 2 + S, S // 2:S // 2 + S]
        im.paste(Image.fromarray((a * 255).astype(np.uint8)), ((k % cols) * S, (k // cols) * S))
    im.save(QA / 'muestras.jpg', quality=90)

if __name__ == '__main__':
    pedidos = [a for a in sys.argv[1:] if not a.startswith('-')]
    f = SALIDA / 'medias.json'
    if f.exists(): medias.update(json.loads(f.read_text()))
    for k in pedidos or TODO: TODO[k]()
    f.write_text(json.dumps(medias, separators=(',', ':')) + '\n')
    print('total', sum(p.stat().st_size for p in SALIDA.iterdir()) // 1024, 'K')
    if '--hoja' in sys.argv: hoja()
