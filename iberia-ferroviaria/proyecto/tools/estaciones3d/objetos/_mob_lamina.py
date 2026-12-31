"""Láminas de textura de la familia «mobiliario»: color, normal y oclusión-rugosidad-metal.

Dos láminas de 2048: «mobiliario» (bancos, papeleras, máquinas, consigna, carros, incendios,
farolas, equipaje) y «locales» (frentes de tienda, quiosco y cafetería: solo se descarga si la
estación los tiene). Cada celda la pinta una función registrada con @celda(...). Todo se dibuja
aquí con skia y numpy: ninguna foto ajena. Marcas, titulares y productos, inventados.

    python3 _mob_lamina.py [mobiliario|locales]      escribe dist/complementos/objetos/texturas/

    <lámina>.webp      color sRGB; alfa = agujeros (recorte a 0,5)
    <lámina>_n.webp    normal tangente, +Y arriba (la mitad de resolución)
    <lámina>_o.webp    R oclusión · G rugosidad directa · B metal (la mitad de resolución)
"""
import functools
import math
import os
import sys
import numpy as np
from scipy import ndimage as nd

AQUI = os.path.dirname(os.path.abspath(__file__))
PROYECTO = os.path.normpath(os.path.join(AQUI, '../../..'))
TEXTURAS = os.path.join(PROYECTO, 'dist/complementos/objetos/texturas')
LADO = ALTO_LAMINA = 2048
MARGEN = 4

def lado_lamina(lam):
    return 1024 if lam == "taxi" else LADO

CELDAS = {}                 # (lámina, nombre) → dict(w, h, m, f)


def celda(nombre, w, h, metros, lam=('mobiliario',), **k):
    """Registra una celda de w×h píxeles que mide metros=(ancho, alto)."""
    def deco(f):
        for l in (lam if isinstance(lam, tuple) else (lam,)):
            CELDAS[(l, nombre)] = dict(w=w, h=h, m=metros, f=f, k=k)
        return f
    return deco


@functools.lru_cache(None)
def reparto(lam):
    """Coloca las celdas por estantes, de alta a baja. Devuelve nombre → (x, y, w, h)."""
    lado = lado_lamina(lam)
    l = sorted((n for (a, n) in CELDAS if a == lam), key=lambda n: (-CELDAS[(lam, n)]['h'], -CELDAS[(lam, n)]['w'], n))
    pos, est, y = {}, [], 0
    for n in l:
        c = CELDAS[(lam, n)]
        w, h = c['w'] + 2 * MARGEN, c['h'] + 2 * MARGEN
        mejor = None
        for s in est:                                    # estante con hueco y poca pérdida
            for r in s:
                if r[2] >= w and r[3] >= h and (mejor is None or r[3] - h < mejor[1][3] - h):
                    mejor = (s, r)
        if mejor is None:
            if y + h > lado:
                raise ValueError(f'No cabe «{n}» en la lámina {lam} (y={y})')
            r = [0, y, lado, h]
            mejor = ([r], r)
            est.append(mejor[0])
            y += h
        s, r = mejor
        pos[n] = (r[0] + MARGEN, r[1] + MARGEN, c['w'], c['h'])
        # guillotina: lo que queda debajo y lo que queda a la derecha
        s.remove(r)
        if r[3] - h > 20:
            s.append([r[0], r[1] + h, w, r[3] - h])
        if r[2] - w > 12:
            s.append([r[0] + w, r[1], r[2] - w, r[3]])
    return pos, y


@functools.lru_cache(None)
def rect_uv(lam, nombre):
    """((u0, v0, u1, v1), (ancho m, alto m)) con el origen abajo a la izquierda."""
    lado = lado_lamina(lam)
    x, y, w, h = reparto(lam)[0][nombre]
    e = .5
    return ((x + e) / lado, 1 - (y + h - e) / lado, (x + w - e) / lado, 1 - (y + e) / lado), CELDAS[(lam, nombre)]['m']


# ---------------------------------------------------------------------------
# Pinceles
# ---------------------------------------------------------------------------
def hexa(c):
    return tuple(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5))


def ruido(h, w, escala, semilla=0, ex=None):
    """Ruido suave que casa por los bordes, media 0 y desviación 1."""
    r = np.random.default_rng(semilla).standard_normal((h, w))
    r = nd.gaussian_filter(r, (escala, ex if ex is not None else escala), mode='wrap')
    return (r - r.mean()) / max(r.std(), 1e-9)


def fbm(h, w, base, semilla=0, oct_=4):
    return sum(ruido(h, w, max(base / 2 ** i, .3), semilla * 17 + i) * .6 ** i for i in range(oct_)) / 1.6


class Hoja:
    """Una celda en obra: color sRGB, altura en milímetros, rugosidad, metal, oclusión y alfa."""

    def __init__(self, w, h, m, semilla=1):
        self.w, self.h, self.m, self.s = w, h, m, semilla
        self.c = np.ones((h, w, 3)) * .5
        self.a = np.ones((h, w))
        self.z = np.zeros((h, w))
        self.r = np.full((h, w), .5)
        self.k = np.zeros((h, w))
        self.o = np.ones((h, w))

    @property
    def pxm(self):
        return self.w / self.m[0]

    def liso(self, color, rug=.42, metal=0., var=.012, piel=.004, manchas=.05):
        """Fondo de un material: tono, piel de naranja y zonas más o menos sobadas."""
        h, w = self.h, self.w
        b = fbm(h, w, min(h, w) / 6, self.s)
        self.c = np.array(hexa(color) if isinstance(color, str) else color)[None, None] * (1 + var * b)[..., None]
        self.r = np.clip(rug + manchas * fbm(h, w, min(h, w) / 5, self.s + 5) + .02 * ruido(h, w, .8, self.s + 9), .04, 1)
        self.k[:] = metal
        if piel:
            self.z += piel * ruido(h, w, 1.6, self.s + 3)
        return self

    def roces(self, n=20, largo=.3, fuerza=.05, zr=.12, ang=None):
        """Arañazos finos y cortos: aclaran, matan el brillo y se notan en el relieve."""
        import skia
        rg = np.random.default_rng(self.s + 71)
        s = skia.Surface(self.w, self.h)
        with s as c:
            c.clear(skia.ColorBLACK)
            for _ in range(n):
                x, y = rg.random() * self.w, rg.random() * self.h
                a = (rg.random() * 2 * math.pi) if ang is None else ang + rg.normal() * .15
                l = largo * self.w * rg.random() ** 2
                p = skia.Path()
                p.moveTo(x, y)
                p.quadTo(x + math.cos(a) * l * .5 + rg.normal() * 2, y + math.sin(a) * l * .5 + rg.normal() * 2, x + math.cos(a) * l, y + math.sin(a) * l)
                c.drawPath(p, skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=.5 + rg.random() * .7, Color=skia.Color4f(1, 1, 1, .25 + .75 * rg.random())))
        g = _arr(s)[..., 0]
        self.c = self.c * (1 - g[..., None] * .5) + g[..., None] * .5 * np.minimum(self.c + fuerza * 5, 1)
        self.r = np.clip(self.r + g * zr, 0, 1)
        self.z -= g * .012
        return self

    def huellas(self, n=6, fuerza=.12):
        """Marcas de dedos y pasadas de trapo: solo cambian el brillo."""
        rg = np.random.default_rng(self.s + 31)
        y, x = np.mgrid[:self.h, :self.w]
        for _ in range(n):
            cx, cy, r = rg.random() * self.w, rg.random() * self.h, .012 * self.pxm * (.7 + rg.random())
            d = ((x - cx) ** 2 + ((y - cy) / 1.4) ** 2) / max(r, 1) ** 2
            self.r += fuerza * np.exp(-d) * (.7 + .3 * np.sin((x - cx) * 1.3 + (y - cy) * .8))
        self.r = np.clip(self.r, .03, 1)
        return self

    def tinta(self, f, rug=None, metal=None, alto=0., fuerza=1.):
        """Dibuja encima con skia: f(lienzo, w, h). Lo pintado puede llevar brillo y grosor propios."""
        import skia
        s = skia.Surface.MakeRaster(skia.ImageInfo.Make(self.w, self.h, skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType))
        with s as c:
            c.clear(0)
            f(c, self.w, self.h)
        g = _arr(s)
        al = g[..., 3:] * fuerza
        self.c = self.c * (1 - al) + g[..., :3] * al             # toarray devuelve el color sin premultiplicar
        al = al[..., 0]
        if rug is not None:
            self.r = self.r * (1 - al) + rug * al
        if metal is not None:
            self.k = self.k * (1 - al) + metal * al
        self.z += al * alto
        return self

    def mascara(self, f):
        import skia
        s = skia.Surface(self.w, self.h)
        with s as c:
            c.clear(skia.ColorBLACK)
            f(c, self.w, self.h)
        return _arr(s)[..., 0]


def _arr(s):
    import skia
    a = s.makeImageSnapshot().toarray(colorType=skia.kRGBA_8888_ColorType).astype(np.float64) / 255
    return a


@functools.lru_cache(None)
def fuente(fam='Inter Display', peso=600, cursiva=False):
    import skia
    return skia.Typeface(fam, skia.FontStyle(int(peso), skia.FontStyle.kNormal_Width,
                         skia.FontStyle.kItalic_Slant if cursiva else skia.FontStyle.kUpright_Slant))


def pinta(col, a=1., **k):
    import skia
    r, g, b = hexa(col) if isinstance(col, str) else col
    return skia.Paint(AntiAlias=True, Color4f=skia.Color4f(r, g, b, a), **k)


def texto(c, t, x, y, tam, col='#FFFFFF', fam='Inter Display', peso=600, ancla='i', cursiva=False, maximo=None, interletra=0., a=1.):
    """Texto con la línea de base en y. ancla: i(zquierda), c(entro), d(erecha)."""
    import skia
    f = skia.Font(fuente(fam, peso, cursiva), tam)
    f.setSubpixel(True)
    f.setEdging(skia.Font.Edging.kAntiAlias)
    f.setHinting(skia.FontHinting.kNone)
    an = f.measureText(t) + interletra * tam * (len(t) - 1)
    if maximo and an > maximo:
        return texto(c, t, x, y, tam * maximo / an, col, fam, peso, ancla, cursiva, None, interletra, a)
    x -= {'i': 0, 'c': an / 2, 'd': an}[ancla]
    p = pinta(col, a)
    if interletra:
        for l in t:
            c.drawString(l, x, y, f, p)
            x += f.measureText(l) + interletra * tam
    else:
        c.drawString(t, x, y, f, p)
    return an


def rec(c, x, y, w, h, col, r=0, a=1., **k):
    import skia
    c.drawRoundRect(skia.Rect.MakeXYWH(x, y, w, h), r, r, pinta(col, a, **k))


def poli(c, pts, col, a=1., cierra=True, **k):
    import skia
    p = skia.Path()
    p.moveTo(*pts[0])
    for q in pts[1:]:
        p.lineTo(*q)
    if cierra:
        p.close()
    c.drawPath(p, pinta(col, a, **k))


def disco(c, x, y, r, col, a=1., **k):
    c.drawCircle(x, y, r, pinta(col, a, **k))


def trazo(c, pts, col, g, a=1., suave=False, cierra=False):
    import skia
    p = skia.Path()
    p.moveTo(*pts[0])
    if suave:
        for i in range(1, len(pts) - 1):
            m = ((pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2)
            p.quadTo(*pts[i], *m)
        p.lineTo(*pts[-1])
    else:
        for q in pts[1:]:
            p.lineTo(*q)
    if cierra:
        p.close()
    c.drawPath(p, pinta(col, a, Style=skia.Paint.kStroke_Style, StrokeWidth=g, StrokeCap=skia.Paint.kRound_Cap, StrokeJoin=skia.Paint.kRound_Join))


def degradado(c, x, y, w, h, cols, vert=True, r=0):
    import skia
    p = skia.Paint(AntiAlias=True)
    q = [skia.Color4f(*hexa(k), 1).toColor() for k in cols]
    p.setShader(skia.GradientShader.MakeLinear([(x, y), (x, y + h) if vert else (x + w, y)], q))
    c.drawRoundRect(skia.Rect.MakeXYWH(x, y, w, h), r, r, p)


def codigo_barras(c, x, y, w, h, s=1):
    rg = np.random.default_rng(s)
    rec(c, x, y, w, h, '#FFFFFF')
    q = x + w * .06
    while q < x + w * .94:
        g = rg.integers(1, 4) * w / 90
        rec(c, q, y + h * .08, g, h * .72, '#111111')
        q += g + rg.integers(1, 4) * w / 90


@functools.lru_cache(None)
def _galleta():
    sys.path.insert(0, os.path.join(PROYECTO, 'tools/trenes3d'))
    from galleta import pintar_galleta
    return pintar_galleta


def galleta(c, x, y, lado, col):
    _galleta()(c, x, y, lado, col)


MORADO, MARINO, NARANJA, TURQUESA = '#5B064B', '#001F4C', '#F47B20', '#5FCBC6'

# ---------------------------------------------------------------------------
# Celdas
# ---------------------------------------------------------------------------
TODAS = ('mobiliario', 'locales')


def _pintura(nombre, color, rug=.40, lam=TODAS, metal=0., lado=56, m=.35, roces=5, piel=.004, var=.012):
    @celda(nombre, lado, lado, (m, m), lam)
    def f(H, c=color, r=rug, me=metal):
        H.liso(c, r, me, var=var, piel=piel, manchas=.045).roces(roces, .35, .02, .10)


for _n, _c, _r, _l in (
        ('gris', '#8E9296', .42, TODAS), ('gris-claro', '#C6C9CA', .40, TODAS), ('grafito', '#383D41', .44, TODAS), ('negro', '#141517', .40, TODAS),
        ('blanco', '#E9E9E5', .34, TODAS), ('rojo', '#A51F1C', .30, ('mobiliario',)), ('azul', '#1D4F91', .40, ('mobiliario',)), ('amarillo', '#E9B515', .40, ('mobiliario',)),
        ('verde', '#2C7A45', .40, TODAS), ('morado', MORADO, .36, TODAS), ('marino', MARINO, .36, TODAS), ('naranja', NARANJA, .38, TODAS),
        ('crema', '#D9CFB8', .45, TODAS), ('verde-antiguo', '#1F3B30', .34, ('mobiliario',)), ('fundicion', '#17191B', .48, ('mobiliario',)),
        ('marron', '#5A3A26', .45, TODAS), ('burdeos', '#5E1A22', .45, TODAS), ('blanco-roto', '#DCD8CE', .6, ('locales',))):
    _pintura(_n, _c, _r, _l, piel=.012 if _n in ('fundicion', 'verde-antiguo') else .004)


@celda('inox', 224, 224, (.5, .5), TODAS)
def _inox(H):
    h, w = H.h, H.w
    b = ruido(h, w, .55, 11, 38) * .6 + ruido(h, w, .5, 12, 9) * .4
    g = fbm(h, w, 40, 13)
    H.c = np.array([.735, .735, .725])[None, None] * (1 + .022 * b + .018 * g)[..., None]
    H.r = np.clip(.27 + .045 * b + .05 * g, .1, .6)
    H.k[:] = 1
    H.z = .0022 * b
    H.roces(26, .3, .02, .10, 0).huellas(10, .10)


@celda('cromo', 40, 40, (.3, .3), TODAS)
def _cromo(H):
    H.liso('#D9DADB', .11, 1, var=.006, piel=.0006, manchas=.025).roces(6, .4, .02, .1)


@celda('aluminio', 120, 160, (.4, .55), TODAS)
def _aluminio(H):
    h, w = H.h, H.w
    b = ruido(h, w, .5, 21, 14)
    H.c = np.array([.78, .785, .79])[None, None] * (1 + .010 * b + .012 * fbm(h, w, 30, 22))[..., None]
    H.r = np.clip(.34 + .02 * b + .05 * fbm(h, w, 22, 23), .15, .7)
    H.k[:] = .95
    H.z = .0012 * b
    H.roces(18, .3, .02, .14)


@celda('fundido', 64, 64, (.3, .3))                       # aluminio fundido y pulido de las patas
def _fundido(H):
    H.liso('#C9CBCD', .25, 1, var=.015, piel=.010, manchas=.05).roces(10, .3, .02, .16)


@celda('galva', 96, 96, (.3, .3))
def _galva(H):
    h, w = H.h, H.w
    p = np.random.default_rng(4).random((70, 2)) * [h, w]
    y, x = np.mgrid[:h, :w]
    d = np.stack([np.minimum(abs(y - a), h - abs(y - a)) ** 2 + np.minimum(abs(x - b), w - abs(x - b)) ** 2 for a, b in p])
    i = d.argmin(0)
    t = np.random.default_rng(5).random(70)[i]
    H.c = np.array([.66, .675, .69])[None, None] * (.9 + .16 * t)[..., None]
    H.r = .34 + .14 * t + .03 * fbm(h, w, 12, 6)
    H.k[:] = .9


@celda('perforado', 262, 944, (.265, .95))
def _perforado(H):
    """Media carcasa de asiento desarrollada, del borde de delante al remate del respaldo. Eje de simetría a la derecha.
    Chapa de 2 mm con agujeros de 5 mm al tresbolillo cada 7,5 mm y margen macizo de 6,5 cm (Kusch+Co Terminal)."""
    e = 3
    h, w = H.h, H.w
    y, x = np.mgrid[:h * e, :w * e] + .5
    X, Y = x / e / w * .265, y / e / h * .95
    X = .265 - X                                          # distancia al eje
    px, py = .0076, .0076 * math.sqrt(3) / 2
    f = np.round(Y / py)
    cx = np.round(X / px - .5 * (f % 2)) + .5 * (f % 2)
    d = np.hypot(X - cx * px, Y - f * py)
    dentro = (cx * px < .200) & (f * py > .075) & (f * py < .875)
    # paso macizo donde el asiento apoya en la viga
    dentro &= ~((abs(f * py - (.95 - .475)) < .022))
    R0 = .0026
    ag = np.where(dentro, np.clip((R0 - d) * 1000 * e * 1.1 + .5, 0, 1), 0)
    bi = np.where(dentro, np.clip(1 - np.abs(d - R0 - .0005) / .0008, 0, 1), 0)
    r = lambda a: a.reshape(h, e, w, e).mean((1, 3))
    ag, bi = r(ag), r(bi)
    H.liso('#B9BCBE', .33, .0, var=.012, piel=.003, manchas=.05)
    H.k[:] = .55
    H.c *= (1 - .22 * bi)[..., None]
    H.c = H.c * (1 - ag[..., None]) + .02 * ag[..., None]
    H.a = 1 - ag
    H.z = -.25 * bi - .6 * ag
    H.r += .10 * bi
    H.roces(30, .3, .02, .1)


@celda('perforado-negro', 262, 944, (.265, .95))
def _perforado_n(H):
    _perforado(H)
    ag = 1 - H.a
    H.c = np.array(hexa('#1D1F21'))[None, None] * (H.c / H.c[4, 4].mean()) * (1 - ag[..., None]) + .008 * ag[..., None]
    H.k[:] = .0
    H.r += .06


@celda('perforado-lejos', 48, 48, (.5, .9))                # para los niveles medio y lejano
def _perf_l(H):
    H.liso('#8D9092', .42, .45)


@celda('perforado-lejos-negro', 48, 48, (.5, .9))
def _perf_ln(H):
    H.liso('#191B1D', .5, 0)


def _madera(nombre, w, h, m, claro, oscuro, rug, semilla, lam=TODAS, veta=1., desgaste=0., canto=False):
    @celda(nombre, w, h, m, lam)
    def f(H):
        h, w = H.h, H.w
        H.s = semilla
        # anillos deformados a lo largo: una tabla al hilo
        y, x = np.mgrid[:h, :w].astype(float)
        X, Y = x / w * m[0], y / h * m[1]
        onda = nd.gaussian_filter(np.random.default_rng(semilla).standard_normal((h, w)), (h / 5, w / 6), mode='reflect')
        onda /= onda.std()
        c = Y * 1000 / 7.5 + onda * 1.7 + 14 * np.exp(-((Y - m[1] * .55) / (m[1] * .5)) ** 2) * (X / m[0] - .35) ** 2 * 3
        an = (np.sin(c * 2 * np.pi * .55) * .5 + .5) ** 1.8
        fi = ruido(h, w, .55, semilla + 1, 26) * .5 + ruido(h, w, .5, semilla + 2, 7) * .5
        poro = np.clip(ruido(h, w, .5, semilla + 3, 11) - 1.15, 0, 1.5)
        t = np.clip(.45 * an + .16 * fi + .12 * fbm(h, w, min(h, w) / 3, semilla + 4) + .25, 0, 1)[..., None]
        H.c = (np.array(hexa(claro)) * (1 - t) + np.array(hexa(oscuro)) * t) * (1 - .30 * np.clip(poro, 0, 1) * veta)[..., None]
        H.r = np.clip(rug + .05 * an + .10 * poro + .05 * fbm(h, w, 20, semilla + 5), .1, 1)
        H.z = (.018 * an + .012 * fi - .05 * poro) * veta
        if desgaste:
            d = np.clip(fbm(h, w, min(h, w) / 3.5, semilla + 6) * .5 + .2, 0, 1)[..., None] * desgaste
            H.c = H.c * (1 - d) + (H.c * .62 + .27) * d
            H.r += .2 * d[..., 0]
            H.roces(24, .2, .03, .1, 0)


_madera('roble', 440, 84, (1.7, .11), '#B98A56', '#7C5229', .33, 41)
_madera('pino-barnizado', 440, 84, (1.7, .11), '#C48644', '#7E4417', .28, 47, ('mobiliario',), desgaste=.25)
_madera('nogal', 300, 128, (1.4, .6), '#7A5233', '#432916', .36, 53)
_madera('haya', 160, 96, (.6, .36), '#D9B07C', '#BE8F58', .38, 59)


@celda('goma', 72, 72, (.2, .2), TODAS)
def _goma(H):
    H.liso('#1B1C1D', .72, 0, var=.05, piel=.02, manchas=.07)


@celda('plastico', 72, 72, (.15, .15), TODAS)               # ABS negro con grano
def _plastico(H):
    H.liso('#1A1B1D', .52, 0, var=.02, piel=.0, manchas=.03)
    H.z = .03 * ruido(H.h, H.w, .9, 8)
    H.roces(8, .3, .02, .08)


@celda('plastico-gris', 72, 72, (.15, .15), TODAS)
def _plastico_g(H):
    _plastico(H)
    H.c = H.c / .105 * np.array(hexa('#4A4B4D'))


@celda('tornillo', 32, 32, (.012, .012), TODAS)
def _tornillo(H):
    H.liso('#B9BBBD', .28, 1, var=.01)
    y, x = (np.mgrid[:32, :32] - 15.5) / 15.5
    r = np.hypot(x, y)
    a = np.arctan2(y, x)
    hx = r * np.cos((a + np.pi / 6) % (np.pi / 3) - np.pi / 6)
    m = np.clip((.40 - hx) * 14, 0, 1)
    H.c *= (1 - .82 * m)[..., None]
    H.z = -.8 * m
    H.o = 1 - .6 * m
    H.c *= np.clip(1.6 - r * .7, .6, 1)[..., None]


@celda('rejilla', 96, 96, (.24, .24), TODAS)                 # rejilla de ventilación: lamas
def _rejilla(H):
    y = (np.arange(H.h) % 8) / 8
    p = np.clip(1.4 - abs(y - .35) * 4.2, 0, 1)[:, None] * np.ones((1, H.w))
    H.liso('#3A3D40', .5)
    H.c *= (.12 + .88 * p)[..., None]
    H.z = p * 1.5
    H.o = .25 + .75 * p


@celda('granito', 200, 200, (.6, .6), TODAS)
def _granito(H):
    h, w = H.h, H.w
    a, b, c = (ruido(h, w, e, 60 + i) for i, e in enumerate((1.1, 1.6, .8)))
    g = np.full((h, w, 3), .60)
    g[a > .75] = [.80, .79, .77]
    g[b > 1.0] = [.42, .40, .39]
    g[c > 1.5] = [.13, .13, .14]
    H.c = nd.gaussian_filter(g, (.5, .5, 0)) * (1 + .03 * fbm(h, w, 40, 66))[..., None]
    H.r = np.clip(.16 + .05 * fbm(h, w, 30, 67), .06, .5)


@celda('marmol', 200, 200, (.8, .8), ('locales',))
def _marmol(H):
    h, w = H.h, H.w
    v = np.abs(fbm(h, w, 34, 70, 5) + .3 * ruido(h, w, 60, 71))
    v = np.exp(-(v / .07) ** 2) * (.5 + .5 * np.clip(fbm(h, w, 50, 72), 0, 1))
    H.c = np.array([.90, .89, .87])[None, None] * (1 - .28 * v + .02 * fbm(h, w, 20, 73))[..., None]
    H.r[:] = .14


@celda('hormigon', 200, 200, (.7, .7))
def _hormigon(H):
    h, w = H.h, H.w
    f = fbm(h, w, 40, 81)
    p = np.clip(ruido(h, w, 1.1, 82) - 2.1, 0, 1)
    H.c = np.array([.60, .59, .56])[None, None] * (1 + .05 * f + .035 * ruido(h, w, .7, 83) - .5 * p)[..., None]
    H.r = np.clip(.8 + .06 * f, 0, 1)
    H.z = .05 * ruido(h, w, .8, 84) + .05 * f - 1.2 * p


@celda('tierra', 128, 128, (.4, .4))
def _tierra(H):
    h, w = H.h, H.w
    f, g = ruido(h, w, 2.2, 91), ruido(h, w, .9, 92)
    H.c = np.array([.20, .145, .10])[None, None] * (1 + .3 * f + .25 * g)[..., None]
    corteza = f > 1.1
    H.c[corteza] = H.c[corteza] * 1.9 + .03
    H.r[:] = .95
    H.z = 2.2 * f + .8 * g


@celda('hoja-larga', 56, 232, (.055, .60))                  # hoja de kentia o drácena: nervio y brillo
def _hoja_larga(H):
    h, w = H.h, H.w
    y, x = np.mgrid[:h, :w]
    u, v = (x + .5) / w * 2 - 1, 1 - (y + .5) / h
    an = np.clip(np.minimum(v * 9, 1) * (1 - v ** 2.4) ** .8, 0, 1) * .97
    H.liso('#2F5A2A', .36, 0, var=.05)
    ner = np.exp(-(u / .05) ** 2)
    fib = np.sin((np.abs(u) * 11 + v * 3) * np.pi) * .5
    H.c *= (1 + .10 * fib + .22 * fbm(h, w, 20, 95) * .5)[..., None]
    H.c = H.c * (1 - .35 * ner[..., None]) + np.array(hexa('#7E9B4E')) * .35 * ner[..., None]
    pu = np.clip((v - .93) * 12, 0, 1)[..., None]
    H.c = H.c * (1 - pu) + np.array(hexa('#8A6B35')) * pu
    H.a = (np.abs(u) < an).astype(float)
    H.z = -.5 * ner + .06 * fib


@celda('hoja-ancha', 120, 168, (.17, .24))                   # hoja de espatifilo o ficus
def _hoja_ancha(H):
    h, w = H.h, H.w
    y, x = np.mgrid[:h, :w]
    u, v = (x + .5) / w * 2 - 1, 1 - (y + .5) / h
    an = np.sin(np.clip(v, 0, 1) ** .78 * np.pi) ** .85 * .96
    H.liso('#2A5526', .30, 0, var=.06)
    ner = np.exp(-(u / .03) ** 2)
    d = v - np.abs(u) * .28
    lat = np.exp(-((d * 11 % 1 - .5) / .10) ** 2)
    H.c = H.c * (1 - .30 * np.maximum(ner, lat * .5)[..., None]) + np.array(hexa('#86A65A')) * .30 * np.maximum(ner, lat * .5)[..., None]
    H.c *= (1 + .10 * fbm(h, w, 26, 96))[..., None]
    H.a = (np.abs(u) < an).astype(float)
    H.z = -.45 * ner - .22 * lat


def _tela(nombre, color, lam=('mobiliario',), px=88, m=.075, hilo=4, rug=.82, z=.10, vet=.12):
    @celda(nombre, px, px, (m, m), lam)
    def f(H):
        y, x = np.mgrid[:H.h, :H.w]
        a, b = (x // hilo) % 2, (y // hilo) % 2
        u, v = (x % hilo + .5) / hilo * np.pi, (y % hilo + .5) / hilo * np.pi
        r = np.where(a == b, np.sin(u) * .8 + .2 * np.sin(v), np.sin(v) * .8 + .2 * np.sin(u))
        H.c = np.array(hexa(color))[None, None] * (1 - vet + 1.6 * vet * r + .03 * ruido(H.h, H.w, 5, 3))[..., None]
        H.r[:] = rug
        H.z = z * r


_tela('nailon-negro', '#1D1E21')
_tela('nailon-azul', '#22395C')
_tela('nailon-rojo', '#7C2327')
_tela('nailon-verde', '#4A5638')
_tela('malla', '#303236', hilo=6, m=.05, z=.25, vet=.35)


@celda('poli-gris', 128, 128, (.35, .35))                    # policarbonato de maleta, con acanalado fino
def _poli(H):
    H.liso('#5C6670', .30, 0, var=.01, piel=.012, manchas=.04).roces(24, .3, .05, .16)


@celda('poli-coral', 128, 128, (.35, .35))
def _poli_c(H):
    H.liso('#C2523F', .28, 0, var=.01, piel=.012, manchas=.04).roces(24, .3, .05, .16)


@celda('poli-marino', 128, 128, (.35, .35))
def _poli_m(H):
    H.liso('#1F3350', .30, 0, var=.01, piel=.012, manchas=.04).roces(30, .3, .05, .16)


@celda('cremallera', 128, 20, (.12, .018), TODAS)
def _cremallera(H):
    H.liso('#17181A', .7)
    y, x = np.mgrid[:20, :128]
    d = ((x + (y > 9) * 2) % 4 < 2.2) & (np.abs(y - 9.5) < 4)
    H.c[d] = .30
    H.k[d] = .8
    H.r[d] = .4
    H.z = d * .8


@celda('pelo', 128, 128, (.16, .16))
def _pelo(H):
    h, w = H.h, H.w
    a = ruido(h, w, 5.5, 101, .7) * .6 + ruido(h, w, 2.2, 102, .5) * .5
    H.c = (np.array([.72, .55, .36]) * (1 + .20 * a)[..., None]) * (1 + .10 * fbm(h, w, 30, 103))[..., None]
    H.r[:] = .85
    H.z = .5 * a


@celda('pelo-claro', 96, 96, (.12, .12))
def _pelo_c(H):
    h, w = H.h, H.w
    a = ruido(h, w, 5.5, 104, .7) * .6 + ruido(h, w, 2.2, 105, .5) * .5
    H.c = np.array([.88, .82, .73]) * (1 + .11 * a)[..., None]
    H.r[:] = .85
    H.z = .5 * a


@celda('ojo', 32, 32, (.012, .012))
def _ojo(H):
    H.liso('#0B0807', .08, 0, var=0, piel=0, manchas=0)
    y, x = (np.mgrid[:32, :32] - 15.5) / 15.5
    r = np.hypot(x, y)
    m = np.clip((.85 - r) * 8, 0, 1) * np.clip((r - .42) * 8, 0, 1)
    H.c = H.c * (1 - m[..., None]) + np.array([.23, .12, .05]) * m[..., None]


# --- rótulos y pegatinas ------------------------------------------------------
def _papel(H, col='#FFFFFF', rug=.36):
    H.liso(col, rug, 0, var=.004, piel=0, manchas=.03)


RECICLA = (('PAPEL', 'Paper', '#1F6FB5'), ('ENVASES', 'Packaging', '#E8B21A'), ('RESTO', 'General waste', '#5B6066'))
for _i, (_t, _e, _c) in enumerate(RECICLA):
    @celda('recicla-%d' % _i, 168, 224, (.30, .40))
    def _rec(H, t=_t, e=_e, col=_c, i=_i):
        _papel(H, col, .34)
        cl = '#111418' if i == 1 else '#FFFFFF'

        def f(c, w, h):
            texto(c, t, w / 2, h * .80, 31, cl, peso=800, ancla='c')
            texto(c, e, w / 2, h * .885, 17, cl, peso=500, ancla='c')
            c.save()
            c.translate(w / 2, h * .37)
            if i == 0:                                   # pliego y periódico
                for k, a in ((.45, -9), (1, 4)):
                    c.save()
                    c.rotate(a)
                    rec(c, -34, -44, 68, 86, cl, 3, k)
                    for q in range(6):
                        rec(c, -26, -20 + q * 9, 52 if q % 3 else 34, 3.2, col, 1)
                    rec(c, -26, -36, 52, 9, col, 1)
                    c.restore()
            elif i == 1:                                 # botella, lata y brik
                poli(c, [(-46, 42), (-46, -14), (-38, -30), (-38, -44), (-26, -44), (-26, -30), (-18, -14), (-18, 42)], cl)
                rec(c, -8, -14, 26, 56, cl, 5)
                rec(c, -6, -4, 22, 3, col)
                rec(c, -6, 30, 22, 3, col)
                poli(c, [(26, 42), (26, -20), (32, -34), (50, -34), (56, -20), (56, 42)], cl)
                rec(c, 34, -42, 12, 8, cl, 1)
            else:                                        # persona que tira algo
                disco(c, -16, -36, 9, cl)
                trazo(c, [(-16, -22), (-16, 8), (-24, 42)], cl, 11)
                trazo(c, [(-15, 8), (-6, 42)], cl, 9)
                trazo(c, [(-14, -18), (4, -4), (18, -10)], cl, 7)
                rec(c, 16, -26, 9, 9, cl, 1)
                poli(c, [(14, 4), (44, 4), (40, 42), (18, 42)], cl)
            c.restore()
            rec(c, 0, 0, w, 4, '#FFFFFF', 0, .15)
        H.tinta(f)
        H.roces(8, .2, .03, .1)


def _rotulo_doble(nombre, w, h, m, es, en, picto=None, lam=TODAS):
    """El mismo cartel con las dos imágenes: blanco y morado, y la de 2027."""
    @celda(nombre + '-26', w, h, m, lam)
    def a(H):
        _papel(H, '#F2F1EF', .30)

        def f(c, w, h):
            rec(c, 0, 0, h * .9, h, '#8B1D5A')
            if picto:
                picto(c, h * .45, h / 2, h * .33, '#FFFFFF')
            rec(c, 0, h - 4, w, 4, '#8B1D5A')
            texto(c, es, h * 1.08, h * .50, h * .36, '#4A1236', 'Liberation Sans', 700, maximo=w - h * 1.25)
            texto(c, en, h * 1.08, h * .80, h * .22, '#4A1236', 'Liberation Sans', 400, maximo=w - h * 1.25)
        H.tinta(f)

    @celda(nombre + '-27', w, h, m, lam)
    def b(H):
        _papel(H, MARINO, .30)

        def f(c, w, h):
            r = h * .40
            disco(c, h * .5, h / 2, r, NARANJA)
            if picto:
                picto(c, h * .5, h / 2, r * .62, '#FFFFFF')
            disco(c, w - h * .05, h * 1.02, h * .52, MORADO)
            galleta(c, w - h * .62, h * .50, h * .40, '#FFFFFF')
            texto(c, es, h * 1.08, h * .52, h * .36, '#FFFFFF', peso=700, maximo=w - h * 1.8)
            texto(c, en, h * 1.08, h * .81, h * .22, TURQUESA, peso=500, maximo=w - h * 1.8)
        H.tinta(f)


def _p_maleta(c, x, y, r, col):
    rec(c, x - r * .8, y - r * .5, r * 1.6, r * 1.2, col, r * .15)
    trazo(c, [(x - r * .35, y - r * .5), (x - r * .35, y - r * .85), (x + r * .35, y - r * .85), (x + r * .35, y - r * .5)], col, r * .16)


def _p_cafe(c, x, y, r, col):
    poli(c, [(x - r * .75, y - r * .35), (x + r * .45, y - r * .35), (x + r * .3, y + r * .55), (x - r * .6, y + r * .55)], col)
    trazo(c, [(x + r * .45, y - r * .2), (x + r * .85, y - r * .1), (x + r * .7, y + r * .25), (x + r * .38, y + r * .25)], col, r * .15)
    rec(c, x - r * .95, y + r * .66, r * 1.6, r * .14, col)
    trazo(c, [(x - r * .3, y - r * .5), (x - r * .15, y - r * .7), (x - r * .3, y - r * .9)], col, r * .12)
    trazo(c, [(x + r * .05, y - r * .5), (x + r * .2, y - r * .7), (x + r * .05, y - r * .9)], col, r * .12)


def _p_libro(c, x, y, r, col):
    poli(c, [(x - r * .9, y - r * .5), (x - r * .08, y - r * .3), (x - r * .08, y + r * .7), (x - r * .9, y + r * .5)], col)
    poli(c, [(x + r * .9, y - r * .5), (x + r * .08, y - r * .3), (x + r * .08, y + r * .7), (x + r * .9, y + r * .5)], col)


def _p_carro(c, x, y, r, col):
    trazo(c, [(x - r * .8, y - r * .8), (x - r * .5, y - r * .8), (x - r * .2, y + r * .4), (x + r * .8, y + r * .4)], col, r * .16)
    rec(c, x - r * .1, y - r * .5, r * .75, r * .7, col, r * .08)
    disco(c, x - r * .1, y + r * .72, r * .18, col)
    disco(c, x + r * .65, y + r * .72, r * .18, col)


_rotulo_doble('rot-consigna', 512, 88, (1.74, .30), 'Consigna de equipajes', 'Left luggage', _p_maleta, ('mobiliario',))
_rotulo_doble('rot-carros', 240, 60, (.60, .15), 'Carros de equipaje', 'Luggage trolleys', _p_carro, ('mobiliario',))
_rotulo_doble('rot-cafe', 512, 80, (1.92, .30), 'Cafetería', 'Coffee shop', _p_cafe, ('locales',))
_rotulo_doble('rot-prensa', 512, 72, (2.13, .30), 'Prensa y libros', 'News and books', _p_libro, ('locales',))


@celda('extintor-etiqueta', 128, 148, (.145, .168))
def _ext(H):
    _papel(H, '#F4F2EC', .33)

    def f(c, w, h):
        rec(c, 0, 0, w, 26, '#A51F1C')
        texto(c, 'EXTINTOR', w / 2, 19, 18, '#FFFFFF', peso=800, ancla='c')
        texto(c, 'POLVO ABC · 6 kg', w / 2, 40, 11.5, '#16181A', peso=700, ancla='c')
        texto(c, '27A  183B  C', w / 2, 55, 13, '#A51F1C', peso=800, ancla='c')
        for i, (a, b) in enumerate((('A', '#2C7A45'), ('B', '#A51F1C'), ('C', '#1D4F91'))):
            x = 12 + i * 37
            rec(c, x, 62, 30, 30, b, 3)
            texto(c, a, x + 15, 84, 20, '#FFFFFF', peso=800, ancla='c')
        for i, t in enumerate(('1. Quitar el pasador', '2. Apuntar a la base', '3. Apretar la palanca')):
            texto(c, t, 8, 105 + i * 10, 8.4, '#16181A', peso=600)
        rec(c, 0, h - 14, w, 14, '#16181A')
        texto(c, 'Revisar antes de: 06/2027', w / 2, h - 4, 8, '#FFFFFF', peso=600, ancla='c')
    H.tinta(f)


def _senal(nombre, dib, t1, t2):
    @celda(nombre, 104, 104, (.21, .21))
    def g(H):
        _papel(H, '#B3201C', .38)

        def f(c, w, h):
            rec(c, 3, 3, w - 6, h - 6, '#FFFFFF', 4, 1, )
            rec(c, 5.5, 5.5, w - 11, h - 11, '#B3201C', 3)
            dib(c, w, h)
            texto(c, t1, w / 2, h - 19, 12.5, '#FFFFFF', peso=800, ancla='c', maximo=w - 16)
            texto(c, t2, w / 2, h - 9.5, 8, '#FFFFFF', peso=600, ancla='c', maximo=w - 16)
        H.tinta(f)


def _dib_ext(c, w, h):
    W = '#FFFFFF'
    rec(c, 40, 30, 18, 42, W, 5)
    rec(c, 45, 21, 8, 10, W, 1)
    trazo(c, [(41, 20), (60, 15)], W, 3.6)
    trazo(c, [(52, 26), (68, 30), (69, 52)], W, 3.4)
    poli(c, [(66, 50), (73, 50), (75, 62), (64, 62)], W)
    for x, y, s in ((24, 70, 1), (80, 70, .8)):
        poli(c, [(x - 9 * s, y), (x - 8 * s, y - 14 * s), (x - 3 * s, y - 8 * s), (x, y - 26 * s), (x + 6 * s, y - 10 * s), (x + 8 * s, y - 15 * s), (x + 9 * s, y)], W)


def _dib_bie(c, w, h):
    import skia
    W = '#FFFFFF'
    disco(c, 46, 42, 27, W)
    disco(c, 46, 42, 20, '#B3201C')
    disco(c, 46, 42, 13, W)
    disco(c, 46, 42, 6, '#B3201C')
    trazo(c, [(70, 50), (80, 62), (80, 72)], W, 5)
    poli(c, [(76, 70), (84, 70), (86, 80), (74, 80)], W)


_senal('senal-extintor', _dib_ext, 'EXTINTOR', 'Fire extinguisher')
_senal('senal-bie', _dib_bie, 'BOCA DE INCENDIO', 'Fire hose reel')


@celda('bie-puerta', 176, 72, (.30, .12))
def _bie(H):
    _papel(H, '#F4F2EC', .3)

    def f(c, w, h):
        texto(c, 'ROMPER EN CASO', w / 2, 22, 17, '#A51F1C', peso=800, ancla='c')
        texto(c, 'DE INCENDIO', w / 2, 39, 17, '#A51F1C', peso=800, ancla='c')
        texto(c, 'Break glass in case of fire', w / 2, 54, 10.5, '#16181A', peso=600, ancla='c')
        texto(c, 'BIE 25 mm · 20 m · UNE-EN 671-1', w / 2, 66, 8.2, '#16181A', peso=500, ancla='c')
    H.tinta(f)


@celda('manometro', 48, 48, (.05, .05))
def _mano(H):
    _papel(H, '#F5F5F0', .15)

    def f(c, w, h):
        import skia
        for a0, a1, col in ((135, 215, '#C22A22'), (215, 325, '#2C8A4B'), (325, 405, '#C22A22')):
            c.drawArc(skia.Rect(6, 6, 42, 42), a0, a1 - a0, False, pinta(col, 1, Style=skia.Paint.kStroke_Style, StrokeWidth=6))
        trazo(c, [(24, 24), (31, 11)], '#111111', 2.2)
        disco(c, 24, 24, 3.5, '#111111')
    H.tinta(f)


# --- máquinas expendedoras -------------------------------------------------------
@celda('vending-frio', 330, 860, (.62, 1.62))
def _vfrio(H):
    """Frente retroiluminado de la máquina de bebidas: agua con hielo y botella, marca inventada «Brisal»."""
    h, w = H.h, H.w
    y, x = np.mgrid[:h, :w].astype(float)
    n = fbm(h, w, 60, 201, 5)
    m = fbm(h, w, 26, 202, 4)
    ca = np.abs(np.sin((y * .012 + n * 1.2 + x * .004) * np.pi)) ** 6
    t = np.clip(y / h + .10 * n, 0, 1)[..., None]
    H.c = np.array(hexa('#0A3E86')) * (1 - t) + np.array(hexa('#1A9FD6')) * t
    H.c += (.35 * ca * (.5 + .5 * np.clip(m, 0, 1)))[..., None] * np.array([.7, .95, 1])
    # cubitos de hielo en la parte baja
    rg = np.random.default_rng(7)

    def hielo(c, w, h):
        import skia
        for i in range(70):
            cx, cy = rg.random() * w, h * (.66 + .36 * rg.random())
            s = 22 + rg.random() * 26
            c.save()
            c.translate(cx, cy)
            c.rotate(float(rg.random() * 90))
            q = [(-s, -s * .8), (s * .9, -s), (s, s * .85), (-s * .8, s)]
            poli(c, q, '#E8F7FF', .26)
            poli(c, [(-s, -s * .8), (s * .9, -s), (s * .5, -s * .5), (-s * .6, -s * .45)], '#FFFFFF', .42)
            poli(c, [(-s, -s * .8), (-s * .6, -s * .45), (-s * .5, s * .6), (-s * .8, s)], '#0B5FA0', .20)
            trazo(c, q, '#FFFFFF', 1.2, .55, cierra=True)
            c.restore()
    H.tinta(hielo)

    def f(c, w, h):
        # botella
        cx = w * .53
        cu = [(cx - 14, 210), (cx - 15, 262), (cx - 44, 330), (cx - 50, 380), (cx - 46, 470), (cx - 50, 560), (cx - 46, 700),
              (cx + 46, 700), (cx + 50, 560), (cx + 46, 470), (cx + 50, 380), (cx + 44, 330), (cx + 15, 262), (cx + 14, 210)]
        poli(c, cu, '#BFE9FA', .55)
        poli(c, [(cx - 38, 345), (cx - 24, 345), (cx - 30, 690), (cx - 38, 690)], '#FFFFFF', .55)
        poli(c, [(cx + 30, 345), (cx + 40, 350), (cx + 40, 690), (cx + 33, 690)], '#0A4C8E', .35)
        rec(c, cx - 17, 186, 34, 28, '#F2F6F8', 4)
        for i in range(7):
            rec(c, cx - 15 + i * 4.6, 190, 1.6, 22, '#B9CBD6')
        rec(c, cx - 48, 452, 96, 104, '#F4F8FA', 2)
        rec(c, cx - 48, 452, 96, 26, '#0B4F9C')
        poli(c, [(cx - 40, 545), (cx - 12, 500), (cx + 2, 518), (cx + 16, 494), (cx + 42, 545)], '#2C9BD0')
        poli(c, [(cx - 20, 513), (cx - 12, 500), (cx - 4, 512)], '#FFFFFF')
        texto(c, 'Brisal', cx, 471, 20, '#FFFFFF', 'Caladea', 700, 'c', True)
        # marca grande
        texto(c, 'Brisal', w * .5, 128, 98, '#FFFFFF', 'Caladea', 700, 'c', True)
        texto(c, 'agua de sierra · spring water', w * .5, 156, 15, '#D8F2FF', peso=500, ancla='c')
        for i in range(90):
            a, b = rg.random() * w, 180 + rg.random() * 560
            r = .8 + rg.random() ** 3 * 5
            disco(c, a, b, r, '#FFFFFF', .35)
            disco(c, a - r * .3, b - r * .3, r * .35, '#FFFFFF', .8)
    H.tinta(f)
    H.c = np.clip(H.c, 0, 1)
    H.r[:] = .12
    H.huellas(14, .1)


def _lata(nombre, col, col2, t, sub, lam=('mobiliario',)):
    @celda(nombre, 128, 72, (.208, .117), lam)
    def g(H):
        H.liso(col, .28, .55, var=.01, piel=0)

        def f(c, w, h):
            for x0 in (0, 64):
                poli(c, [(x0, h), (x0, h * .62), (x0 + 64, h * .34), (x0 + 64, h * .66), (x0 + 30, h)], col2, .9)
                texto(c, t, x0 + 32, h * .50, 19, '#FFFFFF', 'Caladea', 700, 'c', True, 58)
                texto(c, sub, x0 + 32, h * .66, 6.5, '#FFFFFF', peso=600, ancla='c', maximo=56)
                texto(c, '33 cl', x0 + 50, h * .90, 7, '#FFFFFF', peso=600)
            rec(c, 0, 0, w, 3, '#C9CCCE')
            rec(c, 0, h - 3, w, 3, '#C9CCCE')
        H.tinta(f)


_lata('lata-0', '#A3161C', '#D8342F', 'Nébula', 'COLA')
_lata('lata-1', '#E8780C', '#F7B52C', 'Azahara', 'NARANJA')
_lata('lata-2', '#D5C21A', '#F2EA7A', 'Limera', 'LIMÓN')
_lata('lata-3', '#1C1D20', '#5FCBC6', 'Vatio', 'ENERGÍA')


@celda('agua-etiqueta', 96, 56, (.20, .10))
def _agua(H):
    _papel(H, '#F1F6F9', .25)

    def f(c, w, h):
        rec(c, 0, 0, w, 14, '#0B4F9C')
        for x in (0, 48):
            texto(c, 'Brisal', x + 24, 12, 13, '#FFFFFF', 'Caladea', 700, 'c', True)
            poli(c, [(x + 3, h), (x + 18, 26), (x + 25, 36), (x + 32, 24), (x + 46, h)], '#2C9BD0')
    H.tinta(f)


def _bolsa(nombre, col, col2, t, sub, dib):
    @celda(nombre, 104, 136, (.15, .196))
    def g(H):
        h, w = H.h, H.w
        H.liso(col, .24, .15, var=.02, piel=0)
        ar = nd.gaussian_filter(np.random.default_rng(hash(nombre) % 999).standard_normal((h, w)), (9, 5))
        ar /= ar.std()
        y, x = np.mgrid[:h, :w]
        u, v = x / w * 2 - 1, y / h * 2 - 1
        panza = np.clip((1 - np.abs(u) ** 3) * (1 - np.abs(v) ** 4), 0, 1)

        def f(c, w, h):
            disco(c, w / 2, h * .58, 40, col2, .95)
            dib(c, w / 2, h * .62)
            texto(c, t, w / 2, h * .28, 27, '#FFFFFF', 'Inter Display', 900, 'c', True, w - 12)
            texto(c, sub, w / 2, h * .36, 7.5, '#FFFFFF', peso=600, ancla='c', maximo=w - 14)
            texto(c, '45 g', w - 8, h - 14, 8, '#FFFFFF', peso=700, ancla='d')
        H.tinta(f)
        H.z = panza * 5 + ar * .5
        H.c *= (.80 + .22 * panza + .06 * ar)[..., None]
        H.c += (.16 * np.clip(ar - .9, 0, 1) * panza)[..., None]
        s = (np.abs(v) > .93)
        H.c[s] *= (.82 + .25 * (x % 4 < 2))[s][..., None]
        H.a = ((np.abs(u) < .985 - .03 * np.abs(np.sin(v * 9)))).astype(float)
        H.c = np.clip(H.c, 0, 1)


def _pat(c, x, y):
    for i, (a, b, r) in enumerate(((-16, 0, -20), (8, -10, 15), (10, 12, 40), (-8, 16, 0))):
        c.save()
        c.translate(x + a, y + b)
        c.rotate(r)
        import skia
        c.drawOval(skia.Rect(-15, -10, 15, 10), pinta('#F0C04A'))
        c.drawOval(skia.Rect(-12, -7, 10, 5), pinta('#F8DA82', .8))
        c.restore()


def _gal(c, x, y):
    for a, b in ((-12, -6), (12, 4), (-6, 16)):
        disco(c, x + a, y + b, 14, '#8A5526')
        disco(c, x + a - 1, y + b - 1, 12.4, '#A96C35')
        for i in range(5):
            disco(c, x + a - 6 + i * 3.1, y + b - 5 + (i * 7 % 11), 1.9, '#3A2010')


def _fru(c, x, y):
    for i in range(14):
        disco(c, x - 24 + (i * 17) % 48, y - 14 + (i * 11) % 32, 5.5, ('#B9793A', '#D9A55C', '#8A4F22')[i % 3])
        disco(c, x - 25 + (i * 17) % 48, y - 16 + (i * 11) % 32, 2, '#F0CF96', .8)


def _cho(c, x, y):
    for i in range(3):
        for j in range(2):
            rec(c, x - 27 + i * 18, y - 16 + j * 17, 16.5, 15.5, '#4A2614', 2)
            rec(c, x - 24 + i * 18, y - 13.5 + j * 17, 10.5, 9.5, '#6B3A20', 1.5)


_bolsa('bolsa-0', '#C22A22', '#F2D25A', 'CRUJE', 'PATATAS FRITAS · CRISPS', _pat)
_bolsa('bolsa-1', '#1F6A3A', '#F4EBD0', 'Huerta', 'PATATAS AL ACEITE DE OLIVA', _pat)
_bolsa('bolsa-2', '#1D4F91', '#F4D9A8', 'Doblón', 'GALLETAS CON CHOCOLATE', _gal)
_bolsa('bolsa-3', '#6A3B18', '#F2E3C2', 'Puñado', 'FRUTOS SECOS · MIXED NUTS', _fru)
_bolsa('bolsa-4', '#5B2A7A', '#E9D3F2', 'Onza', 'CHOCOLATE CON LECHE', _cho)
_bolsa('bolsa-5', '#E08A12', '#FFF1C9', 'Sol y Sal', 'MAÍZ TOSTADO', _fru)


@celda('teclado', 104, 224, (.17, .366), TODAS)
def _teclado(H):
    """Mando de la máquina: visor, teclas, tarjeta, monedas y devolución."""
    H.liso('#17181B', .32, 0, var=.01)

    def f(c, w, h):
        rec(c, 8, 8, w - 16, 34, '#06140F', 3)
        texto(c, 'ELIJA PRODUCTO', w / 2, 24, 9.6, '#7CF2B0', 'JetBrains Mono', 700, 'c')
        texto(c, '1,50 €', w / 2, 37, 10.5, '#7CF2B0', 'JetBrains Mono', 700, 'c')
        for i, t in enumerate('123456789C0E'):
            x, y = 12 + i % 3 * 28, 50 + i // 3 * 19
            rec(c, x, y, 24, 15.5, '#C9CCCE', 3)
            rec(c, x + 1, y + 1, 22, 12, '#E9EAEA', 3)
            texto(c, t, x + 12, y + 11.5, 11, '#17181B', peso=700, ancla='c')
        rec(c, 8, 130, w - 16, 40, '#0B2A4A', 4)
        for r in (6, 11, 16):
            import skia
            c.drawArc(skia.Rect(30 - r, 150 - r, 30 + r, 150 + r), -45, 90, False, pinta('#FFFFFF', 1, Style=skia.Paint.kStroke_Style, StrokeWidth=2.4))
        rec(c, 62, 140, 28, 19, '#E9EAEA', 2)
        rec(c, 62, 144, 28, 4, '#0B2A4A')
        rec(c, 14, 180, 34, 10, '#2F3236', 3)
        rec(c, 28, 181.5, 14, 6.5, '#000000', 1)
        texto(c, 'MONEDAS', 14, 200, 6.4, '#FFFFFF', peso=600)
        rec(c, 58, 178, 32, 26, '#2F3236', 3)
        rec(c, 62, 187, 24, 5, '#000000', 1)
        texto(c, 'BILLETES', 58, 212, 6.4, '#FFFFFF', peso=600)
        disco(c, 24, 212, 5, '#C9CCCE')
    H.tinta(f)


@celda('botones-bebida', 72, 264, (.11, .405))
def _botones(H):
    H.liso('#17181B', .3)

    def f(c, w, h):
        for i, (t, a, b) in enumerate((('Brisal', '#0B4F9C', '1,20'), ('Nébula', '#A3161C', '1,80'), ('Azahara', '#E8780C', '1,80'),
                                       ('Limera', '#D5C21A', '1,80'), ('Vatio', '#1C1D20', '2,20'), ('Brisal gas', '#2C9BD0', '1,30'))):
            y = 6 + i * 43
            rec(c, 5, y, w - 10, 37, '#E4E6E7', 4)
            rec(c, 8, y + 3, w - 16, 21, a, 2)
            texto(c, t, w / 2, y + 18, 12, '#FFFFFF', 'Caladea', 700, 'c', True, w - 20)
            texto(c, b + ' €', w / 2, y + 34, 8.6, '#17181B', peso=700, ancla='c')
    H.tinta(f, alto=.6)


@celda('precios', 208, 14, (.70, .035))
def _precios(H):
    H.liso('#2A2C2F', .4)

    def f(c, w, h):
        for i in range(8):
            x = 3 + i * 26
            rec(c, x, 2, 21, 10, '#F3F3EE', 1)
            texto(c, '%d%d' % (i // 8 + 1, i + 1), x + 2, 9.8, 7.5, '#A51F1C', peso=800)
            texto(c, ('1,50', '1,80', '1,20')[i % 3], x + 19.5, 9.6, 5.2, '#17181B', peso=700, ancla='d')
    H.tinta(f)


@celda('vending-lateral', 96, 224, (.80, 1.83))
def _vlat(H):
    """Costado de máquina: chapa pintada con roces a la altura de las maletas y suciedad abajo."""
    H.liso('#232528', .42, 0, var=.02)
    y, x = np.mgrid[:H.h, :H.w]
    v = 1 - y / H.h
    n = fbm(H.h, H.w, 12, 211)
    k = np.clip(np.exp(-v / .05) * .5 + .25 * np.exp(-((v - .28) / .10) ** 2) * np.clip(n, 0, 1), 0, .7)[..., None]
    H.c = H.c * (1 - k) + np.array([.42, .38, .32]) * k
    H.r += .2 * k[..., 0]
    H.roces(30, .4, .05, .15, .1)


# --- consigna ----------------------------------------------------------------------
@celda('taquilla-puerta', 176, 176, (.40, .60))
def _tpuerta(H):
    """Puerta de taquilla: chapa con pliegue perimetral y huellas junto al tirador."""
    H.liso('#C9CCCC', .36, 0, var=.008, piel=.004)
    y, x = np.mgrid[:H.h, :H.w]
    d = np.minimum(np.minimum(x, H.w - 1 - x), np.minimum(y, H.h - 1 - y)).astype(float)
    H.c *= (1 - .10 * np.exp(-d / 2.5))[..., None]
    v = y / H.h
    H.c *= (1 - .10 * np.clip((v - .75) * 3, 0, 1) * np.clip(fbm(H.h, H.w, 14, 221) + .5, 0, 1))[..., None]
    H.roces(36, .3, .03, .14).huellas(12, .13)


@celda('taquilla-mando', 64, 112, (.075, .131))
def _tmando(H):
    H.liso('#17181B', .34)

    def f(c, w, h):
        rec(c, 6, 8, w - 12, 20, '#0A1A2C', 2)
        texto(c, 'LIBRE', w / 2, 22.5, 12, '#7CF2B0', 'JetBrains Mono', 700, 'c')
        disco(c, w / 2, 52, 15, '#C9CCCE')
        disco(c, w / 2, 52, 12.5, '#8E9296')
        rec(c, w / 2 - 2, 42, 4, 20, '#17181B', 1)
        rec(c, 14, 78, w - 28, 5, '#000000', 1)
        texto(c, 'MONEDAS', w / 2, 96, 8, '#FFFFFF', peso=700, ancla='c')
        texto(c, 'COINS', w / 2, 106, 7, '#A9ADB0', peso=500, ancla='c')
    H.tinta(f)


@celda('numeros', 256, 128, (.48, .24))                       # placas 1-32: 8 columnas × 4 filas
def _numeros(H):
    H.liso('#17181B', .35)

    def f(c, w, h):
        for i in range(32):
            x, y = i % 8 * 32, i // 8 * 32
            rec(c, x + 1, y + 1, 30, 30, '#1C1E21', 3)
            texto(c, '%d' % (i + 1), x + 16, y + 23.5, 21, '#FFFFFF', peso=700, ancla='c')
    H.tinta(f)


@celda('consigna-normas', 128, 176, (.24, .33))
def _normas(H):
    _papel(H, '#F6F5F1', .3)

    def f(c, w, h):
        rec(c, 0, 0, w, 30, MORADO)
        texto(c, 'CONSIGNA', 8, 21, 16, '#FFFFFF', peso=800)
        for i, (t, e, p) in enumerate((('Pequeña', 'Small', '4,50 €'), ('Mediana', 'Medium', '6,00 €'), ('Grande', 'Large', '7,50 €'))):
            y = 50 + i * 22
            texto(c, t, 8, y, 12, '#17181B', peso=700)
            texto(c, e, 8, y + 8.5, 7.5, '#5B6066', peso=500)
            texto(c, p, w - 8, y + 3, 14, MORADO, peso=800, ancla='d')
        rec(c, 8, 112, w - 16, 1, '#5B6066')
        for i in range(6):
            rec(c, 8, 118 + i * 8, (w - 16) * (1, .92, .97, .6, .95, .5)[i], 3, '#8E9296', 1)
        texto(c, '24 h desde la apertura', 8, h - 6, 7.5, '#17181B', peso=600)
    H.tinta(f)


# --- carro, limpiadora y equipaje -----------------------------------------------------
for _s, _f1, _f2, _t in (('26', '#F2F1EF', '#8B1D5A', '#4A1236'), ('27', MORADO, NARANJA, '#FFFFFF')):
    @celda('carro-anuncio-' + _s, 208, 140, (.52, .35))
    def _anc(H, s=_s, a=_f1, b=_f2, t=_t):
        _papel(H, a, .3)

        def f(c, w, h):
            if s == '26':
                rec(c, 0, 0, w, 34, b)
                texto(c, 'Carros de equipaje', 12, 24, 17, '#FFFFFF', 'Liberation Sans', 700)
                texto(c, 'Tu maleta, sin peso.', 12, 74, 21, t, 'Liberation Sans', 700, maximo=w - 24)
                texto(c, 'Déjalo aquí al terminar', 12, 96, 12, t, 'Liberation Sans', 400)
                texto(c, 'Please return it here', 12, 112, 12, t, 'Liberation Sans', 400)
            else:
                disco(c, w * .86, h * .20, 58, b)
                disco(c, w * .97, h * .86, 34, MARINO)
                galleta(c, w - 62, 14, 46, '#FFFFFF')
                texto(c, 'Tu maleta,', 12, 52, 23, t, peso=800)
                texto(c, 'sin peso.', 12, 76, 23, t, peso=800)
                texto(c, 'Déjalo aquí al terminar', 12, 104, 11.5, TURQUESA, peso=600)
                texto(c, 'Please return it here', 12, 119, 11.5, TURQUESA, peso=400)
        H.tinta(f)
        H.roces(16, .3, .05, .12)


@celda('fregadora-mando', 144, 96, (.36, .24))
def _fmando(H):
    H.liso('#26282B', .45)

    def f(c, w, h):
        rec(c, 8, 8, 58, 38, '#0A1016', 3)
        rec(c, 12, 12, 50, 12, '#1E6E4A', 1)
        texto(c, '78 %', 37, 22, 10, '#C9F7DB', 'JetBrains Mono', 700, 'c')
        for i in range(5):
            rec(c, 13 + i * 10, 42 - (i + 1) * 3, 7, (i + 1) * 3, '#E9B515')
        disco(c, 96, 32, 20, '#0F1012')
        disco(c, 96, 32, 15, '#E9B515')
        rec(c, 94, 18, 4, 16, '#17181B', 1)
        for i in range(4):
            disco(c, 18 + i * 22, 70, 8.5, '#3A3D41')
            disco(c, 18 + i * 22, 70, 5, ('#2C8A4B', '#1D4F91', '#E9B515', '#8E9296')[i])
        disco(c, 124, 74, 13, '#E9B515')
        disco(c, 124, 74, 10, '#B3201C')
    H.tinta(f, alto=.5)


@celda('fregadora-marca', 144, 40, (.36, .10))
def _fmarca(H):
    H.liso('#3B3E42', .45)
    H.tinta(lambda c, w, h: (texto(c, 'lustra', 8, 30, 33, '#F2F2EE', peso=800, cursiva=True), texto(c, '95 R', w - 8, 30, 15, '#E9B515', peso=700, ancla='d')))


@celda('aviso-suelo', 96, 168, (.24, .42))
def _aviso(H):
    H.liso('#EDBB12', .4)

    def f(c, w, h):
        poli(c, [(w / 2, 14), (w - 12, 84), (12, 84)], '#17181B')
        poli(c, [(w / 2, 24), (w - 21, 79), (21, 79)], '#EDBB12')
        disco(c, 45, 41, 4, '#17181B')
        trazo(c, [(46, 48), (52, 58), (62, 66)], '#17181B', 4)
        trazo(c, [(52, 58), (42, 66), (38, 73)], '#17181B', 4)
        trazo(c, [(48, 51), (60, 50)], '#17181B', 3)
        trazo(c, [(32, 75), (64, 75)], '#17181B', 2.4)
        texto(c, 'SUELO', w / 2, 107, 19, '#17181B', peso=800, ancla='c')
        texto(c, 'MOJADO', w / 2, 126, 19, '#17181B', peso=800, ancla='c')
        texto(c, 'Wet floor', w / 2, 144, 14, '#17181B', peso=600, ancla='c')
    H.tinta(f)


@celda('etiqueta-viaje', 40, 104, (.045, .117))
def _etv(H):
    _papel(H, '#F6F5F1', .5)

    def f(c, w, h):
        rec(c, 0, 0, w, 12, MORADO)
        texto(c, 'MAD', w / 2, 36, 18, '#17181B', peso=800, ancla='c')
        codigo_barras(c, 4, 42, w - 8, 36, 5)
        texto(c, 'ten fe', w / 2, 94, 10, MORADO, peso=700, ancla='c')
    H.tinta(f)


@celda('lona-toldo', 64, 64, (.5, .5), ('locales',))
def _lona(H):
    H.liso('#7C2327', .8, 0, var=.03, piel=.02)


@celda('mimbre', 80, 80, (.12, .12), ('locales',))
def _mimbre(H):
    y, x = np.mgrid[:80, :80]
    a, b = (x // 10) % 2, (y // 5) % 2
    r = np.where(a == b, 1, .55) * (np.sin((x % 10) / 10 * np.pi) * .5 + .5) * (np.sin((y % 5) / 5 * np.pi) * .4 + .6)
    H.c = np.array([.66, .46, .26]) * (.35 + .75 * r)[..., None]
    H.r[:] = .65
    H.z = r * 1.6


# ---------------------------------------------------------------------------
def pintar(lam):
    from PIL import Image
    lado = lado_lamina(lam)
    pos, alto = reparto(lam)
    C, A = np.zeros((lado, lado, 3)), np.ones((lado, lado))
    N = np.zeros((lado, lado, 3))
    N[..., 2] = 1
    O = np.zeros((lado, lado, 3))
    O[..., 0], O[..., 1] = 1, .5
    for i, (n, (x, y, w, h)) in enumerate(pos.items()):
        d = CELDAS[(lam, n)]
        H = Hoja(w, h, d['m'], 100 + sum(map(ord, n)) % 899)
        d['f'](H)
        # la altura va en milímetros: pendiente real según los milímetros por píxel
        mx, my = d['m'][0] / w * 1000, d['m'][1] / h * 1000
        gx, gy = np.gradient(H.z, axis=1) / mx, np.gradient(H.z, axis=0) / my
        nn = np.stack([-gx, gy, np.ones_like(gx)], -1)
        nn /= np.linalg.norm(nn, axis=-1, keepdims=True)
        o = np.stack([H.o, H.r, H.k], -1)
        M = MARGEN
        t = lambda a: np.pad(a, ((M, M), (M, M)) + ((0, 0),) * (a.ndim - 2), mode='edge')
        s = (slice(y - M, y + h + M), slice(x - M, x + w + M))
        C[s], A[s], N[s], O[s] = t(H.c), t(H.a), t(nn), t(o)
    os.makedirs(TEXTURAS, exist_ok=True)
    C, O = np.clip(C, 0, 1), np.clip(O, 0, 1)
    rgba = Image.fromarray(np.round(np.dstack([C, A]) * 255).astype(np.uint8), 'RGBA')
    rgba.save(f'{TEXTURAS}/{lam}.webp', quality=86, method=5, alpha_quality=90, exact=True)
    mitad = lambda a: a.reshape(lado // 2, 2, lado // 2, 2, 3).mean((1, 3))
    n2 = mitad(N)
    n2 /= np.linalg.norm(n2, axis=-1, keepdims=True)
    Image.fromarray(np.round((n2 * .5 + .5) * 255).astype(np.uint8)).save(f'{TEXTURAS}/{lam}_n.webp', quality=88, method=5)
    Image.fromarray(np.round(mitad(O) * 255).astype(np.uint8)).save(f'{TEXTURAS}/{lam}_o.webp', quality=84, method=5)
    print(lam, len(pos), 'celdas, alto usado', alto, [os.path.getsize(f'{TEXTURAS}/{lam}{s}.webp') // 1024 for s in ('', '_n', '_o')], 'KB')


try:
    import _mob_lamina_locales                              # noqa: F401,E402  (celdas de los locales)
except ImportError:
    pass

if __name__ == '__main__':
    import _mob_lamina as yo                               # el registro bueno es el del módulo importado
    for l in sys.argv[1:] or ['mobiliario', 'locales']:
        yo.pintar(l)
