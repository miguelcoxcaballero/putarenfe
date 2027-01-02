"""Geometría booleana para dibujar pictogramas macizos en una cuadrícula de 48.

y crece hacia abajo. Los ángulos van en grados, en sentido horario desde las tres.
  a + b une · a - b recorta · a & b interseca · a.mas(d) engorda d unidades
"""
import math
from pathops import Path, PathOp, LineCap, LineJoin, op as _op

CAPS = {'recto': LineCap.BUTT_CAP, 'redondo': LineCap.ROUND_CAP, 'cuadrado': LineCap.SQUARE_CAP}
JUNTAS = {'inglete': LineJoin.MITER_JOIN, 'redonda': LineJoin.ROUND_JOIN, 'bisel': LineJoin.BEVEL_JOIN}


def op(a, b, que, **_):
    """Las juntas redondas salen como cónicas; se pasan a cuadráticas antes de operar."""
    for p in (a, b):
        p.convertConicsToQuads(.05)
    return _op(a, b, que, fix_winding=False, keep_starting_points=False)


class F:
    def __init__(s, p=None):
        s.p = p or Path()

    def __add__(s, o): return F(op(s.p, o.p, PathOp.UNION, fix_winding=False))
    def __sub__(s, o): return F(op(s.p, o.p, PathOp.DIFFERENCE, fix_winding=False))
    def __and__(s, o): return F(op(s.p, o.p, PathOp.INTERSECTION, fix_winding=False))
    __radd__ = lambda s, o: s

    def t(s, a=1, b=0, c=0, d=1, e=0, f=0): return F(s.p.transform(a, b, c, d, e, f))
    def mov(s, x, y=0): return s.t(e=x, f=y)
    def esc(s, k, cx=24, cy=24, ky=None):
        ky = k if ky is None else ky
        return s.t(k, 0, 0, ky, cx - k * cx, cy - ky * cy)
    def espejo(s, cx=24): return s.t(-1, 0, 0, 1, 2 * cx, 0)
    def vuelco(s, cy=24): return s.t(1, 0, 0, -1, 0, 2 * cy)
    def rot(s, g, cx=24, cy=24):
        a = math.radians(g)
        c, n = math.cos(a), math.sin(a)
        return s.t(c, n, -n, c, cx - c * cx + n * cy, cy - n * cx - c * cy)
    def simetrico(s, cx=24): return s + s.espejo(cx)

    def mas(s, d, junta='inglete'):
        q = Path(s.p)
        q.stroke(2 * d, LineCap.BUTT_CAP, JUNTAS[junta], 4)
        return s + F(q)

    def svg(s):
        """Un solo atributo d con regla evenodd, coordenadas relativas y dos decimales."""
        d, x0, y0 = [], 0., 0.
        def n(v):
            v = round(v, 2)
            t = ('%.2f' % v).rstrip('0').rstrip('.')
            return '0' if t in ('-0', '') else t.replace('0.', '.', 1) if t.startswith('0.') else t.replace('-0.', '-.', 1) if t.startswith('-0.') else t
        def junta(vs):
            o = ''
            for v in vs:
                t = n(v)
                o += t if not o or t[0] == '-' else ' ' + t
            return o
        cx = cy = sx = sy = 0.
        for v, pts in s.p.segments:
            if v == 'moveTo':
                x, y = pts[0]
                d.append('M' + junta((x, y)))
                cx, cy = round(x, 2), round(y, 2)
                sx, sy = cx, cy
            elif v == 'lineTo':
                x, y = (round(q, 2) for q in pts[0])
                if abs(x - cx) < .006 and abs(y - cy) < .006:
                    continue
                if abs(y - cy) < .006: d.append('h' + n(x - cx))
                elif abs(x - cx) < .006: d.append('v' + n(y - cy))
                else: d.append('l' + junta((x - cx, y - cy)))
                cx, cy = x, y
            elif v == 'curveTo':
                d.append('c' + junta([c - o for q in pts for c, o in ((q[0], cx), (q[1], cy))]))
                cx, cy = round(pts[-1][0], 2), round(pts[-1][1], 2)
            elif v == 'qCurveTo':
                P = list(pts)
                while len(P) > 2:
                    m = ((P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2)
                    d.append('q' + junta([P[0][0] - cx, P[0][1] - cy, m[0] - cx, m[1] - cy]))
                    cx, cy = round(m[0], 2), round(m[1], 2)
                    P = P[1:]
                d.append('q' + junta([P[0][0] - cx, P[0][1] - cy, P[1][0] - cx, P[1][1] - cy]))
                cx, cy = round(P[1][0], 2), round(P[1][1], 2)
            elif v == 'closePath':
                d.append('z')
                cx, cy = sx, sy
        return ''.join(d)


def _arco(p, cx, cy, rx, ry, a0, a1, mover=True):
    n = max(1, math.ceil(abs(a1 - a0) / 90 - 1e-9))
    h = math.radians((a1 - a0) / n)
    k = 4 / 3 * math.tan(h / 4)
    a = math.radians(a0)
    q = lambda a: (cx + rx * math.cos(a), cy + ry * math.sin(a))
    if mover: p.moveTo(*q(a))
    for _ in range(n):
        b = a + h
        x0, y0 = q(a); x1, y1 = q(b)
        p.cubicTo(x0 - k * rx * math.sin(a), y0 + k * ry * math.cos(a), x1 + k * rx * math.sin(b), y1 - k * ry * math.cos(b), x1, y1)
        a = b


def E(cx, cy, rx, ry=None):
    p = Path()
    _arco(p, cx, cy, rx, ry or rx, 0, 360)
    p.close()
    return F(p)


C = E


def P(pts, r=0, cerrado=True):
    """Polígono con esquinas empalmadas. Cada punto puede traer su radio: (x, y, r)."""
    p, n, ini = Path(), len(pts), True
    for i in range(n):
        x, y = pts[i][:2]
        R = pts[i][2] if len(pts[i]) > 2 else r
        ax, ay = pts[i - 1][:2]
        bx, by = pts[(i + 1) % n][:2]
        ext = not cerrado and i in (0, n - 1)
        u, v = (ax - x, ay - y), (bx - x, by - y)
        lu, lv = math.hypot(*u), math.hypot(*v)
        if ext or R <= 0 or lu < 1e-9 or lv < 1e-9:
            (p.moveTo if ini else p.lineTo)(x, y)
            ini = False
            continue
        u, v = (u[0] / lu, u[1] / lu), (v[0] / lv, v[1] / lv)
        an = math.acos(max(-1, min(1, u[0] * v[0] + u[1] * v[1])))
        if an > math.pi - .01:
            (p.moveTo if ini else p.lineTo)(x, y)
            ini = False
            continue
        t = min(R / math.tan(an / 2), lu * .5, lv * .5)
        R = t * math.tan(an / 2)
        k = 4 / 3 * math.tan((math.pi - an) / 4) * R
        (p.moveTo if ini else p.lineTo)(x + u[0] * t, y + u[1] * t)
        ini = False
        p.cubicTo(x + u[0] * (t - k), y + u[1] * (t - k), x + v[0] * (t - k), y + v[1] * (t - k), x + v[0] * t, y + v[1] * t)
    if cerrado: p.close()
    return F(p)


def R(x, y, w, h, r=0):
    return P([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], r)


def L(*pts, w=4, r=0, punta='recto', junta='inglete', cerrado=False):
    """Trazo de grosor constante por una poligonal; r redondea los codos."""
    f = P([tuple(q) for q in pts], r, cerrado)
    f.p.stroke(w, CAPS[punta], JUNTAS[junta], 4)
    return F(op(f.p, Path(), PathOp.UNION, fix_winding=False))


def A(cx, cy, r, a0, a1, w=4, punta='recto', ry=None):
    p = Path()
    _arco(p, cx, cy, r, ry or r, a0, a1)
    p.stroke(w, CAPS[punta], LineJoin.ROUND_JOIN, 4)
    return F(op(p, Path(), PathOp.UNION, fix_winding=False))


def V(d, w=0, punta='recto', junta='redonda'):
    """Contorno en sintaxis SVG (M L H V C Q Z, absolutos). Con w, se traza en vez de rellenarse."""
    import re
    p, tok = Path(), re.findall(r'[A-Za-z]|-?\d*\.?\d+', d)
    i, c, x, y = 0, '', 0., 0.
    f = lambda k: [float(t) for t in tok[i:i + k]]
    while i < len(tok):
        if tok[i].isalpha():
            c = tok[i]; i += 1
            if c == 'Z': p.close(); continue
        if c == 'M': x, y = f(2); i += 2; p.moveTo(x, y); c = 'L'
        elif c == 'L': x, y = f(2); i += 2; p.lineTo(x, y)
        elif c == 'H': x = f(1)[0]; i += 1; p.lineTo(x, y)
        elif c == 'V': y = f(1)[0]; i += 1; p.lineTo(x, y)
        elif c == 'C': q = f(6); i += 6; p.cubicTo(*q); x, y = q[4:]
        elif c == 'Q': q = f(4); i += 4; p.quadTo(*q); x, y = q[2:]
        else: raise ValueError(c)
    if w: p.stroke(w, CAPS[punta], JUNTAS[junta], 4)
    return F(op(p, Path(), PathOp.UNION, fix_winding=False))


def delante(frente, fondo, hueco=2.5, junta='inglete'):
    """Pone una figura delante de otra separándolas con un hueco constante."""
    return (fondo - frente.mas(hueco, junta)) + frente
