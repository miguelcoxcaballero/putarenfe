"""Herramientas de dibujo vectorial del pintor de libreas (skia-python).

Aquí no hay nada de trenes: colores, trayectos, contornos y texto.
Unidades: las que quiera quien llama. En los rótulos la `y` crece hacia abajo,
como en SVG.
"""
import math
import os

try:
    import skia
except ImportError as e:                       # pragma: no cover
    raise ImportError('Falta skia-python o su biblioteca de sistema: '
                      'apt-get install -y libegl1 libgl1 libgles2 && pip install skia-python') from e

AQUI = os.path.dirname(os.path.abspath(__file__))
TIPOS = os.path.join(AQUI, 'tipos')

_caras = {}


def color(c, alfa=1.0):
    """'#RRGGBB', (r,g,b) o entero → color de skia con alfa 0..1."""
    if isinstance(c, str):
        h = c.lstrip('#')
        r, g, b = int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)
    else:
        r, g, b = [int(round(v)) for v in c[:3]]
    return skia.Color(r, g, b, int(round(255 * max(0, min(1, alfa)))))


def rgb(c):
    h = c.lstrip('#')
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


def mezcla(a, b, t):
    """Mezcla lineal de dos colores hexadecimales."""
    x, y = rgb(a), rgb(b)
    return '#%02X%02X%02X' % tuple(int(round(p + (q - p) * t)) for p, q in zip(x, y))


def relleno(c, alfa=1.0):
    return skia.Paint(AntiAlias=True, Color=color(c, alfa))


def pluma(c, grosor, alfa=1.0, cabo='recto', union='redonda'):
    return skia.Paint(
        AntiAlias=True, Color=color(c, alfa), Style=skia.Paint.kStroke_Style, StrokeWidth=grosor,
        StrokeCap={'recto': skia.Paint.kButt_Cap, 'redondo': skia.Paint.kRound_Cap,
                   'cuadrado': skia.Paint.kSquare_Cap}[cabo],
        StrokeJoin={'redonda': skia.Paint.kRound_Join, 'viva': skia.Paint.kMiter_Join,
                    'biselada': skia.Paint.kBevel_Join}[union])


# --- trayectos -------------------------------------------------------------

def tray(*pasos):
    """Trayecto a partir de órdenes ('M',x,y), ('L',x,y), ('C',…6), ('Q',…4), ('Z',)."""
    p = skia.Path()
    for s in pasos:
        o, v = s[0], s[1:]
        {'M': p.moveTo, 'L': p.lineTo, 'C': p.cubicTo, 'Q': p.quadTo, 'Z': p.close}[o](*v)
    return p


def arco(p, cx, cy, rx, ry, a0, barrido, enlazar=False):
    """Arco de elipse en grados; 0 = derecha, positivo en el sentido de `y` creciente."""
    p.arcTo(skia.Rect.MakeLTRB(cx - rx, cy - ry, cx + rx, cy + ry), a0, barrido, not enlazar)
    return p


def ovalo(cx, cy, rx, ry):
    p = skia.Path()
    p.addOval(skia.Rect.MakeLTRB(cx - rx, cy - ry, cx + rx, cy + ry))
    return p


# Las operaciones booleanas de skia trabajan con una tolerancia fija en unidades
# absolutas: se hacen a tamaño ampliado para que las curvas salgan finas.
_AMPLIA = 40.0


def _escala(p, k):
    q = skia.Path(p)
    q.transform(skia.Matrix.Scale(k, k))
    return q


def _opera(a, b, op):
    r = skia.Op(_escala(a, _AMPLIA), _escala(b, _AMPLIA), op)
    if r is None:
        raise ValueError('operación entre trayectos sin resultado')
    return _escala(r, 1 / _AMPLIA)


def contorno(p, grosor, cabo='redondo', union='redonda'):
    """Convierte un trazo en su silueta rellena."""
    q = skia.Path()
    pl = pluma('#000000', grosor * _AMPLIA, cabo=cabo, union=union)
    pl.getFillPath(_escala(p, _AMPLIA), q, None, 1.0)
    return _escala(skia.Simplify(q), 1 / _AMPLIA)


def une(*ps):
    r = ps[0]
    for p in ps[1:]:
        r = _opera(r, p, skia.PathOp.kUnion_PathOp)
    return r


def resta(a, *bs):
    for b in bs:
        a = _opera(a, b, skia.PathOp.kDifference_PathOp)
    return a


def corta(a, b):
    return _opera(a, b, skia.PathOp.kIntersect_PathOp)


def mueve(p, dx=0, dy=0, ex=1, ey=None, inclina=0.0, gira=0.0):
    """Copia transformada: escala, inclinación (grados, hacia la derecha), giro y traslado."""
    m = skia.Matrix()
    m.setScale(ex, ex if ey is None else ey)
    if inclina:
        m.postSkew(-math.tan(math.radians(inclina)), 0)
    if gira:
        m.postRotate(gira)
    m.postTranslate(dx, dy)
    q = skia.Path(p)
    q.transform(m)
    return q


def rect(x0, y0, x1, y1, r=0):
    p = skia.Path()
    q = skia.Rect.MakeLTRB(min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1))
    if r:
        p.addRRect(skia.RRect.MakeRectXY(q, r, r))
    else:
        p.addRect(q)
    return p


def rect4(x0, y0, x1, y1, r):
    """Rectángulo con cuatro radios distintos: (arriba-izq., arriba-der., abajo-der., abajo-izq.)."""
    q = skia.Rect.MakeLTRB(min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1))
    rr = skia.RRect()
    rr.setRectRadii(q, [skia.Point(v, v) for v in r])
    p = skia.Path()
    p.addRRect(rr)
    return p


def circulo(cx, cy, r):
    p = skia.Path()
    p.addCircle(cx, cy, r)
    return p


def a_svg(p, dec=2):
    """Atributo `d` de SVG."""
    f = lambda *v: ' '.join(('%.*f' % (dec, a)).rstrip('0').rstrip('.') if '.' in '%.*f' % (dec, a)
                            else '%.*f' % (dec, a) for a in v)
    r = []
    for verbo, pts in p:
        if verbo == skia.Path.kMove_Verb:
            r.append('M' + f(pts[0].x(), pts[0].y()))
        elif verbo == skia.Path.kLine_Verb:
            r.append('L' + f(pts[1].x(), pts[1].y()))
        elif verbo == skia.Path.kQuad_Verb:
            r.append('Q' + f(pts[1].x(), pts[1].y(), pts[2].x(), pts[2].y()))
        elif verbo == skia.Path.kCubic_Verb:
            r.append('C' + f(*[k for q in pts[1:4] for k in (q.x(), q.y())]))
        elif verbo == skia.Path.kConic_Verb:
            # Los arcos de skia son cónicas de 90° como mucho: cúbica equivalente.
            a, b, c = pts[0], pts[1], pts[2]
            k = _peso(pts, a, b, c)
            r.append('C' + f(a.x() + (b.x() - a.x()) * k, a.y() + (b.y() - a.y()) * k,
                             c.x() + (b.x() - c.x()) * k, c.y() + (b.y() - c.y()) * k, c.x(), c.y()))
        elif verbo == skia.Path.kClose_Verb:
            r.append('Z')
    return ''.join(r)


def _peso(_pts, a, b, c):
    """Factor de la cúbica que imita el arco a-b-c (b = cruce de tangentes)."""
    u = (a.x() - b.x(), a.y() - b.y())
    v = (c.x() - b.x(), c.y() - b.y())
    n = math.hypot(*u) * math.hypot(*v)
    if n < 1e-9:
        return 2 / 3
    ang = math.pi - math.acos(max(-1, min(1, (u[0] * v[0] + u[1] * v[1]) / n)))
    if ang < 1e-3:
        return 2 / 3
    return 4 / 3 * math.tan(ang / 4) / math.tan(ang / 2)


# --- texto con tipografías libres -------------------------------------------

def cara(nombre):
    if nombre not in _caras:
        f = os.path.join(TIPOS, nombre + '.ttf')
        t = skia.Typeface.MakeFromFile(f) if hasattr(skia.Typeface, 'MakeFromFile') \
            else skia.FontMgr().makeFromFile(f)
        if t is None:
            raise FileNotFoundError(f)
        _caras[nombre] = t
    return _caras[nombre]


def letras(texto, tipo='barlow-condensed-500-normal', tam=100.0, aire=0.0):
    """Texto → trayecto con la línea base en y = 0. Devuelve (trayecto, ancho)."""
    fo = skia.Font(cara(tipo), tam)
    fo.setSubpixel(True)
    fo.setHinting(skia.FontHinting.kNone)
    g = fo.textToGlyphs(texto)
    p, x = skia.Path(), 0.0
    for gl, w in zip(g, fo.getWidths(g)):
        q = fo.getPath(gl)
        if q is not None and not q.isEmpty():
            p.addPath(q, x, 0)
        x += w + aire * tam
    return p, x - aire * tam
