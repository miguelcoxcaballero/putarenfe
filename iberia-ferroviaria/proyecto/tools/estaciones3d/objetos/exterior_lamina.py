"""Lámina de textura común de la familia «exterior» (2048 × 2048, WebP).

Cada celda se declara con su tamaño y su pintor; el reparto es automático y
estable. `celda(nombre)` da (u0, v0, u1, v1) con v hacia arriba. Una celda que
cambia con la variante se declara «nombre@variante»: el exportador desplaza las
coordenadas sin repetir la malla.
Todo está dibujado aquí: ninguna marca, matrícula ni cartel es real.
"""
import math
import os
import sys
import numpy as np
import skia

AQUI = os.path.dirname(os.path.abspath(__file__))
TRENES = os.path.normpath(os.path.join(AQUI, '../../trenes3d'))
if TRENES not in sys.path:
    sys.path.append(TRENES)
LADO = 2048
TIPOS = os.path.join(TRENES, 'libreas/tipos')
_CELDAS, _PINTA, _pos = {}, {}, None


def celda_nueva(nombre, w, h, pinta=None):
    """Declara una celda (como decorador si no se da el pintor)."""
    def d(f):
        _CELDAS[nombre], _PINTA[nombre] = (w, h), f
        return f
    return d(pinta) if pinta else d


def _reparte():
    global _pos
    if _pos is None:
        _pos = {}
        x = y = fila = 0
        for n, (w, h) in sorted(_CELDAS.items(), key=lambda a: (-a[1][1], -a[1][0], a[0])):
            # primero, huecos al final de filas ya abiertas
            if x + w + 4 > LADO:
                x, y, fila = 0, y + fila + 4, 0
            _pos[n] = (x, y)
            x, fila = x + w + 4, max(fila, h)
        if y + fila > LADO:
            raise ValueError('La lámina se llena: %d px de alto' % (y + fila))
    return _pos


def celda(nombre, margen=0.):
    p = _reparte()
    if nombre not in p:
        nombre = next(n for n in _CELDAS if n.split('@')[0] == nombre)
    x, y = p[nombre]
    w, h = _CELDAS[nombre]
    return ((x + margen) / LADO, 1 - (y + h - margen) / LADO, (x + w - margen) / LADO, 1 - (y + margen) / LADO)


def sub(nombre, a, b, c, d):
    """Recorte de una celda en fracciones (0-1, b y d hacia arriba)."""
    u0, v0, u1, v1 = celda(nombre)
    return (u0 + (u1 - u0) * a, v0 + (v1 - v0) * b, u0 + (u1 - u0) * c, v0 + (v1 - v0) * d)


class Desplaza(dict):
    """celdas[nombre][variante] → (du, dv) respecto a la celda base."""

    def __getitem__(self, nombre):
        base = celda(nombre)

        class V:
            def __getitem__(_, v):
                n = '%s@%s' % (nombre, v)
                c = celda(n) if n in _CELDAS else base
                return c[0] - base[0], c[1] - base[1]
        return V()


# ---------------------------------------------------------------------------
# Lápices
# ---------------------------------------------------------------------------
def color(c, a=1.):
    if isinstance(c, str):
        c = int(c[1:], 16)
    return skia.Color((c >> 16) & 255, (c >> 8) & 255, c & 255, int(a * 255))


def tinta(c, a=1., trazo=0.):
    p = skia.Paint(AntiAlias=True, Color=color(c, a))
    if trazo:
        p.setStyle(skia.Paint.kStroke_Style)
        p.setStrokeWidth(trazo)
    return p


_caras = {}


def cara(tipo='inter'):
    if tipo not in _caras:
        f = {'cond': 'barlow-condensed-500-normal.ttf', 'condn': 'barlow-condensed-700-normal.ttf', 'fig': 'figtree-500-normal.ttf',
             'out': 'outfit-700-normal.ttf'}.get(tipo)
        if f:
            _caras[tipo] = skia.Typeface.MakeFromFile(os.path.join(TIPOS, f))
        else:
            fm = skia.FontMgr()
            n, s = {'inter': ('Inter', skia.FontStyle.Normal()), 'negra': ('Inter', skia.FontStyle(800, 5, skia.FontStyle.kUpright_Slant)),
                    'media': ('Inter', skia.FontStyle(600, 5, skia.FontStyle.kUpright_Slant)), 'mono': ('DejaVu Sans Mono', skia.FontStyle.Bold()),
                    'serif': ('Liberation Serif', skia.FontStyle.Bold()), 'arial': ('Liberation Sans', skia.FontStyle.Bold())}[tipo]
            _caras[tipo] = fm.matchFamilyStyle(n, s)
    return _caras[tipo]


def texto(c, t, x, y, alto, col, tipo='inter', ancho=None, centro=True, aire=0.):
    """Texto con altura de mayúsculas `alto`, centrado en (x, y)."""
    f = skia.Font(cara(tipo), 100)
    f.setSubpixel(True)
    cap = f.getMetrics().fCapHeight or 70
    k = alto / cap
    w = [f.measureText(g) + aire * 100 for g in t]
    W = (sum(w) - aire * 100) * k
    kx = k * (min(1, ancho / W) if ancho else 1)
    c.save()
    c.translate(x - (W * kx / k / 2 if centro else 0), y + alto / 2)
    c.scale(kx, k)
    a = 0
    if aire:
        for g, ww in zip(t, w):
            c.drawString(g, a, 0, f, tinta(col))
            a += ww
    else:
        c.drawString(t, 0, 0, f, tinta(col))
    c.restore()
    return W * kx / k


def caja(c, x, y, w, h, col, r=0., a=1., trazo=0.):
    c.drawRoundRect(skia.Rect.MakeXYWH(x, y, w, h), r, r, tinta(col, a, trazo))


def grano(c, w, h, fuerza=.05, semilla=1, escala=1.):
    """Moteado y churretes suaves encima de lo pintado."""
    rng = np.random.default_rng(semilla)
    p = skia.Paint(AntiAlias=True)
    for _ in range(int(w * h / 900 * escala)):
        x, y, r = rng.uniform(0, w), rng.uniform(0, h), rng.uniform(.4, 2.2)
        p.setColor(color(0x000000 if rng.random() < .6 else 0xffffff, fuerza * rng.uniform(.3, 1.3)))
        c.drawCircle(x, y, r, p)


# ---------------------------------------------------------------------------
# Matrículas. Las españolas no llevan vocales: con una E no puede existir de verdad.
# ---------------------------------------------------------------------------
def _matricula(num, azul=False):
    def f(c, w, h):
        fondo, let = (0x1267b4, 0xf4f4f2) if azul else (0xf2f2ee, 0x141414)
        caja(c, 0, 0, w, h, fondo)
        caja(c, 1.5, 1.5, w - 3, h - 3, let, 5, trazo=2)
        if not azul:
            caja(c, 3, 3, w * .085, h - 6, 0x0d3fa0, 3)
        for k in range(12):
            a = k * math.pi / 6
            c.drawCircle(w * .054 + 5.2 * math.cos(a), h * .33 + 5.2 * math.sin(a), .9, tinta(0xffd200))
        texto(c, 'E', w * .054, h * .75, h * .19, 0xffffff, 'arial')
        texto(c, num, w * .545, h * .515, h * .66, let, 'arial', ancho=w * .82)
        grano(c, w, h, .10, sum((i + 1) * ord(v) for i, v in enumerate(num)) % 97)
    return f


for _v, _n in (('', '2027 TFE'), ('@b', '0416 ENA'), ('@c', '1848 IBE'), ('@d', '1992 AVE')):
    celda_nueva('matricula' + _v, 264, 56, _matricula(_n))
celda_nueva('matricula-azul', 264, 56, _matricula('1851 EMT', True))


# ---------------------------------------------------------------------------
# Taxi
# ---------------------------------------------------------------------------
@celda_nueva('taxi-modulo', 256, 72)
def _(c, w, h):
    caja(c, 0, 0, w, h, 0xf3f2ea)
    caja(c, w * .27, h * .12, w * .46, h * .76, 0x111214, 4)
    texto(c, 'TAXI', w * .5, h * .5, h * .46, 0xffcf1a, 'negra', aire=.05)
    for x in (.12,):
        for i in range(6):
            for j in range(5):
                c.drawCircle(w * x - 17 + i * 7, h * .5 - 15 + j * 7.4, 2.4, tinta(0x1fbf55))
    texto(c, '1', w * .87, h * .5, h * .5, 0xd6231b, 'mono')
    caja(c, w * .80, h * .16, w * .14, h * .68, 0x222222, 3, trazo=2)
    grano(c, w, h, .05)


def _taxi(ciudad):
    def f(c, w, h):
        if ciudad in ('madrid', 'bilbao', 'sevilla', 'valencia', 'malaga'):
            caja(c, 0, 0, w, h, 0xe9e9e6)
        else:
            caja(c, 0, 0, w, h, 0xf0b400)
        if ciudad == 'madrid':
            # escudo inventado: madroño y estrella
            p = skia.Path()
            p.moveTo(w * .10, h * .12); p.lineTo(w * .40, h * .12); p.lineTo(w * .40, h * .50); p.quadTo(w * .40, h * .72, w * .25, h * .82)
            p.quadTo(w * .10, h * .72, w * .10, h * .50); p.close()
            c.drawPath(p, tinta(0x1b63a8))
            c.drawPath(p, tinta(0xffffff, trazo=2.5))
            c.drawCircle(w * .25, h * .37, h * .13, tinta(0x2f8a3c))
            caja(c, w * .237, h * .47, w * .026, h * .2, 0x7a4a22)
            texto(c, 'Nº', w * .60, h * .30, h * .13, 0x1a1a1a, 'cond')
            texto(c, '02027', w * .70, h * .62, h * .26, 0x151515, 'condn')
        elif ciudad == 'barcelona':
            texto(c, 'LL. 6416', w * .5, h * .42, h * .30, 0x151515, 'condn')
            texto(c, 'ÀREA METROPOLITANA', w * .5, h * .78, h * .12, 0x151515, 'cond')
        elif ciudad == 'valencia':
            c.drawCircle(w * .22, h * .5, h * .36, tinta(0x1277b8))
            c.drawCircle(w * .22, h * .5, h * .30, tinta(0xffffff, trazo=3))
            texto(c, 'TAXI', w * .22, h * .49, h * .16, 0xffffff, 'fig')
            texto(c, 'ÀREA DE PRESTACIÓ', w * .69, h * .34, h * .10, 0x222222, 'cond', ancho=w * .5)
            texto(c, 'CONJUNTA 0103', w * .69, h * .54, h * .17, 0x222222, 'condn', ancho=w * .5)
            texto(c, 'VALÈNCIA', w * .69, h * .76, h * .12, 0x1264a7, 'condn', ancho=w * .5)
        elif ciudad == 'malaga':
            # Silueta simplificada de la Alcazaba sobre el mar y matrícula ficticia.
            caja(c, w * .021, h * .08, w * .41, h * .84, 0x185885, 7)
            for i, t in enumerate((.39, .31, .23)):
                caja(c, w * (.065+.113*i), h * t, w * .105, h * (.56-t), 0xf6d482, 1)
            for t in (.63,.745):
                caja(c, w * .067, h * t, w * .315, h * .056, 0xf4f5ff, 2)
            texto(c, 'MÁLAGA', w * .717, h * .30, h * .155, 0x185885, 'cond')
            texto(c, '1846', w * .717, h * .64, h * .317, 0x181818, 'condn')
        elif ciudad == 'sevilla':
            caja(c, w * .02, h * .09, w * .51, h * .82, 0x891831, 5)
            texto(c, 'NO', w * .136, h * .5, h * .27, 0xffd86a, 'serif')
            texto(c, 'DO', w * .421, h * .5, h * .27, 0xffd86a, 'serif')
            for signo in (-1,1):
                c.drawCircle(w * .277, h * (.5+signo*.085), h * .087, tinta(0xffd86a, trazo=3.7))
            texto(c, 'LICENCIA', w * .76, h * .32, h * .11, 0x222222, 'cond')
            texto(c, '1492', w * .76, h * .60, h * .30, 0x151515, 'condn')
        else:
            caja(c, 0, 0, w, h, 0xc8161d)
            texto(c, 'taxi', w * .27, h * .50, h * .32, 0xffffff, 'out')
            texto(c, 'BILBAO', w * .68, h * .36, h * .20, 0xffffff, 'condn')
            texto(c, 'Lizentzia 0300', w * .68, h * .68, h * .13, 0xffffff, 'cond')
    return f


for _c in ('madrid', 'barcelona', 'valencia', 'sevilla', 'bilbao', 'malaga'):
    celda_nueva('taxi-puerta@' + _c, 192, 84, _taxi(_c))


# ---------------------------------------------------------------------------
# Coches: rejillas, pilotos y ópticas
# ---------------------------------------------------------------------------
@celda_nueva('rejilla-panal', 128, 64)
def _(c, w, h):
    caja(c, 0, 0, w, h, 0x050506)
    for j in range(8):
        for i in range(17):
            x, y = i * 8 + (4 if j % 2 else 0), j * 8 + 4
            p = skia.Path()
            for k in range(6):
                a = math.pi / 6 + k * math.pi / 3
                (p.moveTo if k == 0 else p.lineTo)(x + 4.4 * math.cos(a), y + 4.4 * math.sin(a))
            p.close()
            c.drawPath(p, tinta(0x26272a, trazo=1.5))


@celda_nueva('piloto', 192, 96)
def _(c, w, h):
    caja(c, 0, 0, w, h, 0x5a0507)
    g = skia.Paint(AntiAlias=True, Shader=skia.GradientShader.MakeLinear([(0, 0), (0, h)], [color(0xb01218), color(0x6a070a)]))
    c.drawRect(skia.Rect.MakeWH(w, h), g)
    for k in range(3):                                          # guía de luz en C
        caja(c, 10 + k * 5, 10 + k * 5, w - 20 - k * 10, h * .62 - k * 10, 0xff3a30 if k == 0 else 0x3a0304, 10, a=.9 if k == 0 else .6, trazo=5 if k == 0 else 2)
    caja(c, 8, h * .74, w * .52, h * .18, 0xd98a1c, 3)
    caja(c, w * .60, h * .74, w * .36, h * .18, 0xd9d6cf, 3)
    for i in range(48):
        c.drawLine(i * 4, 0, i * 4, h, tinta(0x000000, .13, 1))
    for j in range(24):
        c.drawLine(0, j * 4, w, j * 4, tinta(0xffffff, .05, 1))


@celda_nueva('optica', 192, 96)
def _(c, w, h):
    g = skia.Paint(AntiAlias=True, Shader=skia.GradientShader.MakeLinear([(0, 0), (0, h)], [color(0x2c2f33), color(0x7d848a)]))
    c.drawRect(skia.Rect.MakeWH(w, h), g)
    for x in (.30, .62):
        c.drawCircle(w * x, h * .47, h * .31, tinta(0x15171a))
        c.drawCircle(w * x, h * .47, h * .28, tinta(0xb8c0c6, trazo=2.5))
        r = skia.Paint(AntiAlias=True, Shader=skia.GradientShader.MakeRadial((w * x - 5, h * .47 - 6), h * .24, [color(0xeef6fb), color(0x65727d), color(0x1b2026)], [0, .55, 1]))
        c.drawCircle(w * x, h * .47, h * .22, r)
    p = skia.Path()
    p.moveTo(w * .06, h * .80); p.lineTo(w * .80, h * .84); p.quadTo(w * .95, h * .80, w * .96, h * .25)
    c.drawPath(p, tinta(0xf6f8f8, trazo=7))
    caja(c, w * .80, h * .20, w * .08, h * .46, 0xd98a2a, 4)


def pintar(ruta=None):
    from PIL import Image
    s = skia.Surface(LADO, LADO)
    c = s.getCanvas()
    c.clear(skia.ColorSetARGB(255, 90, 92, 94))
    for n, (x, y) in _reparte().items():
        w, h = _CELDAS[n]
        c.save()
        c.translate(x, y)
        # sangrado: la celda se pinta también desplazada para que el mipmap no coja el gris
        c.clipRect(skia.Rect.MakeLTRB(-2, -2, w + 2, h + 2))
        for dx, dy in ((-2, 0), (2, 0), (0, -2), (0, 2), (0, 0)):
            c.save()
            c.translate(dx, dy)
            if (dx, dy) == (0, 0):
                c.clipRect(skia.Rect.MakeWH(w, h))
            _PINTA[n](c, w, h)
            c.restore()
        c.restore()
    a = np.array(s.makeImageSnapshot().toarray(colorType=skia.kRGBA_8888_ColorType))[..., :3]
    ruta = ruta or os.path.join(AQUI, '../../../dist/complementos/objetos/texturas/exterior.webp')
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    Image.fromarray(a).save(ruta, quality=86, method=6)
    p = _reparte()
    print('lámina: %d celdas, llega a %d px, %d kB' % (len(p), max(p[n][1] + _CELDAS[n][1] for n in p), os.path.getsize(ruta) // 1024))
    return ruta


if __name__ == '__main__':
    pintar()
