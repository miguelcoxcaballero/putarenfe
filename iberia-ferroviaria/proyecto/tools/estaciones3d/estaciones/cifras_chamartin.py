"""Cifras de las cajas de luz de Chamartín, dibujadas sobre las fotos del vestíbulo.

Trazo grueso de ancho constante y remates rectos, de aire art déco: el 4 es un rayo
sin asta por encima del travesaño, el 9 un aro con la cola en diagonal recta, el 8 un
aro pequeño sobre otro grande, el 3 de tejado plano y el separador un cuadradito.
Cada cifra mide 1 de alto; el origen está abajo a la izquierda.
"""
import math
import numpy as np
from shapely.geometry import LineString, Polygon, Point, box
from shapely.ops import unary_union, triangulate
from shapely import affinity

G = .128                                                  # grueso del trazo


def _arco(cx, cy, r, a0, a1, n=30):
    t = np.radians(np.linspace(a0, a1, n))
    return [(cx+r*math.cos(a), cy+r*math.sin(a)) for a in t]


def _t(pts, g=G):
    return LineString(pts).buffer(g/2, cap_style=2, join_style=2, mitre_limit=2.6)


def _aro(cx, cy, r, g=G):
    return Point(cx, cy).buffer(r, 24).difference(Point(cx, cy).buffer(r-g, 24))


def _cifra(c):
    h = G/2
    marco = box(-1, 0, 2, 1)
    if c == '1':
        return unary_union([_t([(.235, 0), (.235, 1)]), _t([(.0, .80), (.235, .985)], G*.86)]).intersection(box(0, 0, .3, 1)), .30
    if c == '2':
        r = .315-h
        a = _arco(.315, .685, r, 180, -32)
        return unary_union([_t(a+[(.06, h)]), _t([(0, h), (.63, h)])]).intersection(box(0, 0, .64, 1)), .64
    if c == '3':
        r = .315-h
        cuerpo = [(.05, 1-h), (.535, 1-h)]
        return _t(cuerpo[:2]+_arco(.315, .315, r, 84, -180)).intersection(box(0, 0, .64, 1)), .63
    if c == '4':
        return _t([(.33, 1.1), (.085, .30+h), (.52, .30+h), (.52, 0)]).intersection(marco), .60
    if c == '5':
        r = .325-h
        return _t([(.57, 1-h), (.172, 1-h)]+_arco(.315, .325, r, 123, -172)).intersection(box(0, 0, .66, 1)), .65
    if c in '69':
        q = unary_union([_aro(.31, .69, .31), _t([(.524, .568), (.167, -.06)])]).intersection(marco)
        return (q if c == '9' else affinity.rotate(q, 180, origin=(.31, .5))), .62
    if c == '7':
        return _t([(0, 1-h), (.50, 1-h), (.16, -.06)]).intersection(box(0, 0, .62, 1)), .60
    if c == '8':
        return unary_union([_aro(.31, .31, .31), _aro(.31, .785, .215, G*.94)]), .62
    if c == '0':
        q = affinity.scale(Point(.33, .5).buffer(1, 24), .33, .5)
        return q.difference(affinity.scale(Point(.33, .5).buffer(1, 24), .33-G, .5-G)), .66
    if c == '·':
        return box(.0, .44, .115, .555), .115
    raise KeyError(c)


def silueta(cadena, hueco=.115):
    L, x = [], 0.
    for i, c in enumerate(cadena):
        g, w = _cifra(c)
        L.append(affinity.translate(g, x, 0)); x += w+hueco
    return unary_union(L), x-hueco


def rotula(m, cadena, x, y, z, alto, giro=0):
    """Serigrafía la cadena centrada en X con la base en Y y el frente hacia +Z girado."""
    m.con_letras = True                                   # rotulos.py las cambia sin repetir la luz
    g, w = silueta(cadena)
    a = math.radians(giro); c, s = math.cos(a), math.sin(a)
    for p in (g.geoms if hasattr(g, 'geoms') else [g]):
        for t in _triangulos(p):
            m.cara([(x+c*(u-w/2)*alto, y+v*alto, z-s*(u-w/2)*alto) for u, v in t])
    return w*alto


def _triangulos(p):
    """Triángulos de un polígono con huecos, todos hacia el frente."""
    from mathutils.geometry import tessellate_polygon
    aros = [list(p.exterior.coords)[:-1]]+[list(r.coords)[:-1] for r in p.interiors]
    todos = [q for r in aros for q in r]
    for t in tessellate_polygon([[(u, v, 0.) for u, v in r] for r in aros]):
        q = [todos[i] for i in t]
        ar = (q[1][0]-q[0][0])*(q[2][1]-q[0][1])-(q[2][0]-q[0][0])*(q[1][1]-q[0][1])
        if abs(ar) > 1e-9:
            yield q if ar > 0 else q[::-1]


if __name__ == '__main__':                                # muestra para comparar con las fotos
    import sys
    from PIL import Image, ImageDraw
    E = 260; im = Image.new('RGB', (2400, 660), (244, 246, 240)); d = ImageDraw.Draw(im)
    for f, linea in enumerate(('2·3 4·5 6·7', '8·9 10·11 12·13')):
        x = 40
        for pal in linea.split():
            g, w = silueta(pal)
            for p in (g.geoms if hasattr(g, 'geoms') else [g]):
                k = lambda r: [(x+u*E, 300+f*320-v*E) for u, v in r.coords]
                d.polygon(k(p.exterior), fill=(70, 62, 55))
                for r in p.interiors: d.polygon(k(r), fill=(244, 246, 240))
            x += w*E+120
    im.save(sys.argv[1])
