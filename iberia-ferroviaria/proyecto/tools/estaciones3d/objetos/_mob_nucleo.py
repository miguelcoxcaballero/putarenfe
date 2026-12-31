"""Núcleo de la familia «mobiliario»: primitivas de malla con bisel, oclusión y exportación TFE1.

Ejes del juego: x a la izquierda, y arriba, z hacia quien mira (frente del objeto = +z). Metros.
Una `Obra` es un objeto en un nivel de detalle (d = 0 cerca, 1 medio, 2 lejos). Las primitivas
bajan solas de segmentos, pierden biseles y se saltan lo menudo según `d`; cada objeto decide
el resto con `if o.d == 0`.
"""
import contextlib
import gzip
import json
import math
import random
import struct
import numpy as np
import shapely
from shapely.geometry import Polygon
from _mob_lamina import rect_uv, ALTO_LAMINA

R = math.radians


def _u(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


# ---------------------------------------------------------------------------
# Curvas y contornos
# ---------------------------------------------------------------------------
def circ(r, n=16, cx=0., cy=0., a0=0.):
    a = np.arange(n) * 2 * np.pi / n + R(a0)
    return np.stack([cx + r * np.cos(a), cy + r * np.sin(a)], 1)


def arco(cx, cy, r, a0, a1, n=8, ry=None):
    a = np.radians(np.linspace(a0, a1, n + 1))
    return np.stack([cx + r * np.cos(a), cy + (ry or r) * np.sin(a)], 1)


def rrect(x0, x1, y0, y1, r=.01, n=4):
    """Rectángulo de esquinas redondas, antihorario."""
    r = min(r, (x1 - x0) / 2 - 1e-5, (y1 - y0) / 2 - 1e-5)
    if r <= 0:
        return np.array([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], float)
    return np.concatenate([arco(x1 - r, y0 + r, r, -90, 0, n), arco(x1 - r, y1 - r, r, 0, 90, n),
                           arco(x0 + r, y1 - r, r, 90, 180, n), arco(x0 + r, y0 + r, r, 180, 270, n)])


def filete(pts, r, n=4, cerrado=False):
    """Redondea los vértices de una polilínea (2D o 3D) con radio r (número o lista)."""
    P = [np.asarray(p, float) for p in pts]
    m, sal = len(P), []
    for i, p in enumerate(P):
        ri = r[i] if hasattr(r, '__len__') else r
        if (not cerrado and i in (0, m - 1)) or ri <= 0:
            sal.append(p)
            continue
        a, b = P[i - 1] - p, P[(i + 1) % m] - p
        la, lb = np.linalg.norm(a), np.linalg.norm(b)
        a, b = a / la, b / lb
        c = np.clip(a @ b, -1, 1)
        if c < -.9995:
            sal.append(p)
            continue
        th = math.acos(c) / 2
        t = min(ri / math.tan(th), la * .499, lb * .499)
        rr = t * math.tan(th)
        o = p + _u(a + b) * rr / math.sin(th)
        q0, q1 = p + a * t - o, p + b * t - o
        w = math.acos(np.clip(q0 @ q1 / rr ** 2, -1, 1))
        for k in range(n + 1):
            f = k / n
            sal.append(o + (math.sin((1 - f) * w) * q0 + math.sin(f * w) * q1) / math.sin(w))
    return np.array(sal)


def bezier(p0, p1, p2, p3, n=10):
    t = np.linspace(0, 1, n + 1)[:, None]
    p0, p1, p2, p3 = (np.asarray(p, float) for p in (p0, p1, p2, p3))
    return (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3


def suave(pts, n=6, cerrado=False):
    """Curva de Catmull-Rom que pasa por los puntos."""
    P = np.asarray(pts, float)
    m, s = len(P), []
    for i in range(m if cerrado else m - 1):
        if cerrado:
            a, b, c, d = P[(i - 1) % m], P[i], P[(i + 1) % m], P[(i + 2) % m]
        else:
            a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, m - 1)]
        for k in range(n):
            t = k / n
            s.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not cerrado:
        s.append(P[-1])
    return np.array(s)


def rot(gx=0, gy=0, gz=0):
    cx, sx, cy, sy, cz, sz = (f(R(a)) for a in (gx, gy, gz) for f in (math.cos, math.sin))
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Y @ X @ Z


# ---------------------------------------------------------------------------
class Obra:
    UMBRAL = (0., .035, .13)          # lo que mide menos no se pinta en ese nivel

    def __init__(self, ident, d=0, lamina='mobiliario'):
        self.id, self.d = ident, d
        self.T = []
        self.M = np.eye(4)
        self.c = dict(mat='lamina', lam=lamina, celda='gris', pieza=None, var=None, tinte=None, mugre=1., sin_ao=False)
        self.piezas, self.luces, self.pantallas = {}, [], {}
        self._n = 0

    # --- contexto ----------------------------------------------------------
    @contextlib.contextmanager
    def ctx(self, **k):
        antes = self.c
        self.c = {**antes, **k}
        try:
            yield self
        finally:
            self.c = antes

    @contextlib.contextmanager
    def en(self, x=0., y=0., z=0., gx=0., gy=0., gz=0., s=1.):
        antes = self.M
        m = np.eye(4)
        m[:3, :3] = rot(gx, gy, gz) * np.asarray(s, float)
        m[:3, 3] = x, y, z
        self.M = antes @ m
        try:
            yield self
        finally:
            self.M = antes

    def n(self, a, b=None, c=None):
        """Segmentos según el nivel."""
        return (a, b if b is not None else max(6, a // 2), c if c is not None else max(4, a // 4))[self.d]

    def movil(self, nombre, pivote, eje, mueve='giro', recorrido=0., **k):
        """Da de alta una pieza móvil; úsese con `with o.ctx(pieza=nombre)`."""
        p = self.M @ np.array([*pivote, 1.])
        e = self.M[:3, :3] @ np.asarray(eje, float)
        self.piezas[nombre] = dict(pivote=[round(float(v), 4) for v in p[:3]], eje=[round(float(v), 4) for v in _u(e)],
                                   mueve=mueve, recorrido=recorrido, **k)
        return nombre

    # --- entrada en bruto ----------------------------------------------------
    def poner(self, P, F, N=None, UV=None, celda=None, veta=None, angulo=35., sub=None, forzar=False, **k):
        c = {**self.c, **k}
        P, F = np.asarray(P, float).reshape(-1, 3), np.asarray(F, int).reshape(-1, 3)
        if not len(F):
            return self
        t = np.ptp(P, axis=0) * np.linalg.norm(self.M[:3, :3], axis=0)
        if t.max() < self.UMBRAL[self.d] and not forzar:
            return self
        self._n += 1
        if N is None:
            P, N, F, UV = suavizar(P, F, angulo, UV)
        if UV is None:
            UV = self._uv(P, N, celda or c['celda'], veta, c['lam'], sub)
        elif c['mat'] == 'lamina':
            u0, v0, u1, v1 = rect_uv(c['lam'], celda or c['celda'])[0]
            UV = np.asarray(UV, float)
            UV = np.stack([u0 + (u1 - u0) * UV[:, 0], v0 + (v1 - v0) * UV[:, 1]], 1)
        A = self.M[:3, :3]
        P = P @ A.T + self.M[:3, 3]
        N = _u(N @ np.linalg.inv(A))
        if np.linalg.det(A) < 0:
            F = F[:, ::-1]
        self.T.append(dict(P=P, N=N, UV=np.asarray(UV, float), F=F, mat=c['mat'], lam=c['lam'] if c['mat'] == 'lamina' else None,
                           pieza=c['pieza'], var=c['var'], tinte=c['tinte'], mugre=c['mugre'], sin_ao=c['sin_ao'],
                           pantalla=c.get('pantalla'), doble=c.get('doble', False)))
        return self

    def _uv(self, P, N, celda, veta, lam, sub):
        if self.c['mat'] != 'lamina':
            return np.stack([P[:, 0], P[:, 1]], 1)
        (u0, v0, u1, v1), (mw, mh) = rect_uv(lam, celda)
        if sub is not None:
            u0, v0, u1, v1 = u0 + (u1 - u0) * sub[0], v0 + (v1 - v0) * sub[1], u0 + (u1 - u0) * sub[2], v0 + (v1 - v0) * sub[3]
            mw, mh = mw * (sub[2] - sub[0]), mh * (sub[3] - sub[1])
        rng = random.Random(f'{self.id}{self._n}')
        lo, ex = P.min(0), np.maximum(np.ptp(P, axis=0), 1e-6)
        su, sv = np.minimum(1, mw / ex), np.minimum(1, mh / ex)
        ou, ov = (mw - ex * su) * rng.random(), (mh - ex * sv) * rng.random()
        U = ((P - lo) * su + ou) / mw
        V = ((P - lo) * sv + ov) / mh
        a = np.abs(N).argmax(1)
        ejeu, ejev = np.array([2, 0, 0])[a], np.array([1, 2, 1])[a]
        if veta is not None:
            g = 'xyz'.index(veta)
            cam = ejev == g
            ejeu, ejev = np.where(cam, ejev, ejeu), np.where(cam, ejeu, ejev)
        i = np.arange(len(P))
        u, v = U[i, ejeu], V[i, ejev]
        return np.stack([u0 + (u1 - u0) * u, v0 + (v1 - v0) * v], 1)

    # --- primitivas -----------------------------------------------------------
    def caja(self, X, Y, Z, celda=None, b=.003, sin='', veta=None, caras=None, div=None, **k):
        """Ortoedro entre X=(x0,x1), Y, Z con canto matado. sin='y-z-' quita caras.
        caras={'z+': 'celda' o ('celda', (u0,v0,u1,v1))} pone una imagen entera en esa cara.
        div={'z+': (nu, nv)} parte la cara (para que la oclusión tenga dónde apoyarse)."""
        lo, hi = np.minimum([X[0], Y[0], Z[0]], [X[1], Y[1], Z[1]]), np.maximum([X[0], Y[0], Z[0]], [X[1], Y[1], Z[1]])
        e = hi - lo
        if self.d == 1 and (e.min() < .12 or b < .004) or self.d == 2:
            b = 0
        b = min(b, e.min() * .45)
        P, N, F, C, n0 = [], [], [], [], 0
        faltan = {sin[i:i + 2] for i in range(0, len(sin), 2)}
        caras, div = caras or {}, div or {}

        def mete(p, n, f):
            nonlocal n0
            P.append(np.asarray(p, float)), N.append(np.asarray(n, float)), F.append(np.asarray(f, int) + n0)
            n0 += len(p)
        ejes = {}
        for a in range(3):
            ub, vb = [(1, 2), (2, 0), (0, 1)][a]
            for s in (0, 1):
                nom = 'xyz'[a] + '-+'[s]
                q = np.zeros((4, 3))
                q[:, a] = (lo, hi)[s][a]
                for j, (i1, i2) in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
                    q[j, ub] = (lo[ub] + b, hi[ub] - b)[i1]
                    q[j, vb] = (lo[vb] + b, hi[vb] - b)[i2]
                n = np.zeros(3)
                n[a] = 2 * s - 1
                ejes[nom] = (q, n, ub, vb)
                if nom in faltan:
                    continue
                if nom in caras and self.d < 3:
                    self._cara(q, n, a, s, caras[nom], **k)
                    continue
                nu, nv = div.get(nom, (1, 1)) if self.d == 0 else (1, 1)
                g = [(1 - v) * ((1 - u) * q[0] + u * q[1]) + v * ((1 - u) * q[3] + u * q[2])
                     for v in np.linspace(0, 1, nv + 1) for u in np.linspace(0, 1, nu + 1)]
                f = []
                for j in range(nv):
                    for i in range(nu):
                        o = j * (nu + 1) + i
                        f += [[o, o + 1, o + nu + 2], [o, o + nu + 2, o + nu + 1]]
                f = np.array(f)
                mete(g, np.tile(n, (len(g), 1)), f if s else f[:, ::-1])
        if b > 0:
            for a in range(3):                          # aristas paralelas al eje a
                p1, p2 = [(1, 2), (2, 0), (0, 1)][a]
                for s1 in (0, 1):
                    for s2 in (0, 1):
                        n1, n2 = np.zeros(3), np.zeros(3)
                        n1[p1], n2[p2] = 2 * s1 - 1, 2 * s2 - 1
                        k1, k2 = 'xyz'[p1] + '-+'[s1], 'xyz'[p2] + '-+'[s2]
                        if k1 in faltan or k2 in faltan:
                            continue
                        q = np.zeros((4, 3))
                        q[0, a] = q[3, a] = lo[a] + b
                        q[1, a] = q[2, a] = hi[a] - b
                        q[:2, p1], q[:2, p2] = (lo[p1], hi[p1])[s1], (lo[p2] + b, hi[p2] - b)[s2]
                        q[2:, p1], q[2:, p2] = (lo[p1] + b, hi[p1] - b)[s1], (lo[p2], hi[p2])[s2]
                        f = np.array([[0, 1, 2], [0, 2, 3]])
                        if np.cross(q[1] - q[0], q[2] - q[0]) @ (n1 + n2) < 0:
                            f = f[:, ::-1]
                        mete(q, [n1, n1, n2, n2], f)
            for s in np.ndindex(2, 2, 2):
                ns = np.diag([2. * v - 1 for v in s])
                if any('xyz'[i] + '-+'[s[i]] in faltan for i in range(3)):
                    continue
                base = np.where(s, hi - b, lo + b)
                q = np.stack([np.where(np.arange(3) == i, np.where(s, hi, lo), base) for i in range(3)])
                f = np.array([[0, 1, 2]])
                if np.cross(q[1] - q[0], q[2] - q[0]) @ ns.sum(0) < 0:
                    f = f[:, ::-1]
                mete(q, ns, f)
        if not P:
            return self
        P, N, F = np.concatenate(P), np.concatenate(N), np.concatenate(F)
        if veta is None and self.c['mat'] == 'lamina':
            veta = 'xyz'[int(e.argmax())]
        return self.poner(P, F, N, celda=celda, veta=veta, **k)

    def _cara(self, q, n, a, s, celda, **k):
        """Cara plana con la imagen de una celda, derecha vista desde fuera."""
        cel, sub = celda if isinstance(celda, tuple) else (celda, (0, 0, 1, 1))
        # u hacia la derecha de quien mira la cara, v hacia arriba
        U = {0: (2, -1), 1: (0, 1), 2: (0, 1)}[a]
        su = U[1] * (1 if s else -1) if a != 1 else 1
        W = {0: (1, 1), 1: (2, -1), 2: (1, 1)}[a]
        sv = W[1] if a != 1 else (-1 if s else 1)
        u, v = q[:, U[0]] * su, q[:, W[0]] * sv
        u, v = (u - u.min()) / np.ptp(u), (v - v.min()) / np.ptp(v)
        uv = np.stack([sub[0] + (sub[2] - sub[0]) * u, sub[1] + (sub[3] - sub[1]) * v], 1)
        f = np.array([[0, 1, 2], [0, 2, 3]])
        if np.cross(q[1] - q[0], q[2] - q[0]) @ n < 0:
            f = f[:, ::-1]
        self.poner(q, f, np.tile(n, (4, 1)), uv, celda=cel, forzar=self.d < 2, **k)

    def cuadro(self, p, u, v, celda=None, sub=(0, 0, 1, 1), div=(1, 1), **k):
        """Rectángulo con imagen: p = esquina de abajo a la izquierda, u y v = lados."""
        p, u, v = (np.asarray(t, float) for t in (p, u, v))
        nu, nv = div if self.d == 0 else (1, 1)
        g = np.array([[i / nu, j / nv] for j in range(nv + 1) for i in range(nu + 1)])
        P = p + g[:, :1] * u + g[:, 1:] * v
        F = [[o, o + 1, o + nu + 2, o, o + nu + 2, o + nu + 1] for j in range(nv) for i in range(nu) for o in [j * (nu + 1) + i]]
        uv = np.stack([sub[0] + (sub[2] - sub[0]) * g[:, 0], sub[1] + (sub[3] - sub[1]) * g[:, 1]], 1)
        return self.poner(P, np.array(F).reshape(-1, 3), np.tile(_u(np.cross(u, v)), (len(P), 1)), uv, celda=celda, **k)

    def etq(self, celda, x, y, z, w, h, sub=(0, 0, 1, 1), sale=.0008, **k):
        """Pegatina centrada en (x, y) sobre un plano frontal a profundidad z."""
        z += sale * (1, 3, 8)[self.d]
        return self.cuadro((x - w / 2, y - h / 2, z), (w, 0, 0), (0, h, 0), celda, sub, **k)

    def prisma(self, C, h0, h1, plano='xz', b=0., seg=1, huecos=(), celda=None, tapa=True, base=True, veta=None, ang=40., imagen=None, **k):
        """Extruye un contorno: plano 'xz' sube por y, 'xy' avanza por z, 'zy' por x.
        imagen=celda: la tapa de arriba lleva esa imagen ajustada a la caja del contorno."""
        if self.d and b < .004 or self.d == 2:
            b = 0
        if self.d:
            seg = 1
        cont = [np.asarray(C, float)] + [np.asarray(h, float) for h in huecos]
        P, N, F, n0 = [], [], [], 0
        orienta = {'xy': 1, 'xz': -1, 'zy': -1}[plano]
        tapas = {0: [], 1: []}
        for i, c in enumerate(cont):
            c = c[np.linalg.norm(c - np.roll(c, 1, 0), axis=1) > 1e-7]
            s = (c[:, 0] * np.roll(c[:, 1], -1) - c[:, 1] * np.roll(c[:, 0], -1)).sum()
            if (s < 0) != (i > 0):
                c = c[::-1]
            d = _u(np.roll(c, -1, 0) - c)
            nn = np.stack([d[:, 1], -d[:, 0]], 1)        # normal del lado i → i+1
            na = np.roll(nn, 1, 0)
            cos = (na * nn).sum(1)
            mit = (na + nn) / np.maximum(1 + cos, .3)[:, None]
            liso = cos > math.cos(R(ang))
            anillos = []                                  # (inset, h, w2d, waxis)
            for t in range(seg + 1 if b else 1):
                a = R(90) * t / seg if b else 0
                anillos.append((b * (1 - math.cos(a)), h1 - b + b * math.sin(a), math.cos(a), math.sin(a)))
            abajo = [(i_, h0 + h1 - h, w, -x) for i_, h, w, x in anillos][::-1] if base else [(0, h0, 1, 0)]
            if not tapa:
                anillos = [(0, h1, 1, 0)]
            an = abajo + anillos
            m = len(c)
            # dos vértices por esquina viva: el de llegada y el de salida
            for (ia, ha, wa, xa), (ib, hb, wb, xb) in zip(an[:-1], an[1:]):
                pa, pb = c - mit * ia, c - mit * ib
                j = (np.arange(m) + 1) % m
                n1 = np.where(liso[:, None], _u(na + nn), nn)              # al salir de i
                n2 = np.where(liso[j][:, None], _u(na[j] + nn[j]), nn)      # al llegar a i+1
                p = np.concatenate([np.c_[pa, np.full(m, ha)], np.c_[pa[j], np.full(m, ha)], np.c_[pb[j], np.full(m, hb)], np.c_[pb, np.full(m, hb)]])
                n = np.concatenate([np.c_[n1 * wa, np.full(m, xa)], np.c_[n2 * wa, np.full(m, xa)], np.c_[n2 * wb, np.full(m, xb)], np.c_[n1 * wb, np.full(m, xb)]])
                q = np.arange(m)
                f = np.concatenate([np.stack([q, q + m, q + 2 * m], 1), np.stack([q, q + 2 * m, q + 3 * m], 1)])
                P.append(p), N.append(n), F.append(f + n0)
                n0 += 4 * m
            tapas[0].append(c - mit * an[0][0]), tapas[1].append(c - mit * an[-1][0])
        mapa = {'xy': [0, 1, 2], 'xz': [0, 2, 1], 'zy': [2, 1, 0]}[plano]

        def fuera(p, n, f, **kk):
            if orienta < 0:
                f = np.asarray(f)[:, ::-1]
            self.poner(np.asarray(p)[:, mapa], f, np.asarray(n)[:, mapa], celda=celda, **{**k, **kk})
        for s, h in ((0, h0), (1, h1)):
            if not (base, tapa)[s]:
                continue
            p2, f = _triangula(tapas[s])
            p = np.c_[p2, np.full(len(p2), h)]
            n = np.tile([0, 0, 2. * s - 1], (len(p), 1))
            f = f if s else f[:, ::-1]
            if s and imagen:
                w = (p2 - p2.min(0)) / np.ptp(p2, axis=0)
                if plano == 'xz':
                    w[:, 1] = 1 - w[:, 1]
                if orienta < 0:
                    f = f[:, ::-1]
                self.poner(p[:, mapa], f, n[:, mapa], w, **{**k, 'celda': imagen})
            else:
                P.append(p), N.append(n), F.append(f + n0)
                n0 += len(p)
        P, N, F = np.concatenate(P), np.concatenate(N), np.concatenate(F)
        fuera(P, N, F, veta=veta)
        return self

    def barrido(self, C, perfil, celda=None, arriba=(0, 1, 0), cerrado=False, tapas=True, ang=30., normales=None, uv='metros', escala=None, **k):
        """Lleva un perfil 2D cerrado (antihorario mirando a contramarcha: a = lado, b = arriba) por un camino."""
        C = np.asarray(C, float)
        if not cerrado:
            C = C[np.r_[True, np.linalg.norm(np.diff(C, axis=0), axis=1) > 1e-7]]
        perfil = np.asarray(perfil, float)
        m, q = len(C), len(perfil)
        if normales is None:
            d = _u(np.roll(perfil, -1, 0) - perfil)
            nl = np.stack([d[:, 1], -d[:, 0]], 1)
            normales = _u(nl + np.roll(nl, 1, 0))
        seg = [(i, (i + 1) % m) for i in range(m if cerrado else m - 1)]
        T = np.array([_u(C[b] - C[a]) for a, b in seg])
        # marcos por transporte paralelo
        ar = np.asarray(arriba, float)
        lado = np.cross(ar, T[0])
        if np.linalg.norm(lado) < 1e-4:
            lado = np.cross([1., 0, 0] if abs(T[0][0]) < .9 else [0, 0, 1.], T[0])
        A = [_u(lado)]
        for i in range(1, len(T)):
            v = np.cross(T[i - 1], T[i])
            c = T[i - 1] @ T[i]
            a = A[-1]
            if c > -.9999:
                a = a * c + np.cross(v, a) + v * (v @ a) / (1 + c)
            A.append(_u(a - T[i] * (a @ T[i])))
        A = np.array(A)
        B = np.cross(T, A)
        ns = len(seg)
        largo = np.concatenate([[0], np.cumsum([np.linalg.norm(C[b] - C[a]) for a, b in seg])])
        per = np.concatenate([[0], np.cumsum(np.linalg.norm(np.roll(perfil, -1, 0) - perfil, axis=1))])
        P, N, F, W, n0 = [], [], [], [], 0
        ca = math.cos(R(ang))
        esc = np.ones(m) if escala is None else np.asarray(escala, float)

        def anillo(i, extremo):
            """Vértices del tramo i en su principio (0) o final (1), a inglete con el vecino."""
            v = seg[i][extremo]
            otro = i + (1 if extremo else -1)
            if cerrado:
                otro %= ns
            pf = perfil * esc[v]
            p = pf[:, :1] * A[i] + pf[:, 1:] * B[i]
            n = normales[:, :1] * A[i] + normales[:, 1:] * B[i]
            if 0 <= otro < ns:
                pn = _u(T[i] + T[otro])
                p = p - T[i] * ((p @ pn) / (T[i] @ pn))[:, None]
                if T[i] @ T[otro] > ca:
                    n = n + normales[:, :1] * A[otro] + normales[:, 1:] * B[otro] if not (cerrado and {i, otro} == {0, ns - 1}) else n
            return C[v] + p, _u(n)
        for i in range(ns):
            for e in (0, 1):
                p, n = anillo(i, e)
                p, n = np.vstack([p, p[:1]]), np.vstack([n, n[:1]])
                P.append(p), N.append(n), W.append(np.c_[np.full(q + 1, largo[i + e]), per])
            j = np.arange(q)
            a, b_ = n0 + j, n0 + q + 1 + j
            F += [np.stack([a, a + 1, b_ + 1], 1), np.stack([a, b_ + 1, b_], 1)]
            n0 += 2 * (q + 1)
        if tapas and not cerrado:
            for i, e, s in ((0, 0, -1), (ns - 1, 1, 1)):
                p, _ = anillo(i, e)
                f = np.array([[0, j, j + 1] for j in range(1, q - 1)])
                P.append(p), N.append(np.tile(T[i] * s, (q, 1))), F.append((f if s > 0 else f[:, ::-1]) + n0)
                W.append(perfil - perfil.min(0)), n0 + 0
                n0 += q
        P, N, F, W = np.concatenate(P), np.concatenate(N), np.concatenate(F), np.concatenate(W)
        cel, sub = celda if isinstance(celda, tuple) else (celda or self.c['celda'], None)
        if self.c['mat'] == 'lamina' or k.get('mat') == 'lamina':
            if uv == 'metros':
                mw, mh = rect_uv(self.c['lam'], cel)[1]
                L, H = max(W[:, 0].max(), 1e-6), max(W[:, 1].max(), 1e-6)
                rng = random.Random(f'{self.id}{self._n}b')
                su, sv = min(1, mw / L), min(1, mh / H)
                UV = np.c_[(W[:, 0] * su + (mw - L * su) * rng.random()) / mw, (W[:, 1] * sv + (mh - H * sv) * rng.random()) / mh]
            else:                                   # la celda entera, estirada
                UV = np.c_[W[:, 0] / W[:, 0].max(), W[:, 1] / W[:, 1].max()]
        else:
            UV = W
        return self.poner(P, F, N, UV, celda=cel, **k)

    def tubo(self, C, r, seg=10, celda=None, cerrado=False, **k):
        s = self.n(seg, max(5, seg // 2), 4 if seg > 6 else 3)
        return self.barrido(C, circ(r, s), celda, cerrado=cerrado, **k)

    def perfil(self, C, a, b, celda=None, canto=.003, **k):
        """Tubo rectangular (a = ancho lateral, b = alto) por un camino, con cantos matados."""
        a, b = a / 2, b / 2
        if self.d == 0 and canto:
            c = min(canto, a * .6, b * .6)
            p = [(a, -b + c), (a, b - c), (a - c, b), (-a + c, b), (-a, b - c), (-a, -b + c), (-a + c, -b), (a - c, -b)]
            n = [(1, 0), (1, 0), (0, 1), (0, 1), (-1, 0), (-1, 0), (0, -1), (0, -1)]
        else:
            p = [(a, -b), (a, b), (a, b), (-a, b), (-a, b), (-a, -b), (-a, -b), (a, -b)]
            n = [(1, 0), (1, 0), (0, 1), (0, 1), (-1, 0), (-1, 0), (0, -1), (0, -1)]
        return self.barrido(C, p, celda, normales=np.array(n, float), **k)

    def torno(self, perfil, seg=24, celda=None, ang=32., x=0., y=0., z=0., arco=None, uv='metros', **k):
        """Revolución alrededor de y. perfil = [(r, y), …] con el sólido a la izquierda al subir (de abajo a arriba por fuera)."""
        pf = np.asarray(perfil, float)
        pf = pf[np.r_[True, np.linalg.norm(np.diff(pf, axis=0), axis=1) > 1e-7]]
        s = self.n(seg)
        d = _u(np.diff(pf, axis=0))
        nl = np.stack([d[:, 1], -d[:, 0]], 1)
        th = np.linspace(R(arco[0]), R(arco[1]), s + 1) if arco else np.linspace(0, 2 * np.pi, s + 1)
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pf, axis=0), axis=1))])
        rm = max(pf[:, 0].max(), 1e-4)
        co, se = np.cos(th), np.sin(th)
        P, N, F, W, n0 = [], [], [], [], 0
        ca = math.cos(R(ang))
        for i in range(len(nl)):
            na = _u(nl[i - 1] + nl[i]) if i and nl[i - 1] @ nl[i] > ca else nl[i]
            nb = _u(nl[i + 1] + nl[i]) if i + 1 < len(nl) and nl[i + 1] @ nl[i] > ca else nl[i]
            for (r, h), n, l in ((pf[i], na, L[i]), (pf[i + 1], nb, L[i + 1])):
                P.append(np.stack([r * co, np.full(s + 1, h), -r * se], 1))
                N.append(np.stack([n[0] * co, np.full(s + 1, n[1]), -n[0] * se], 1))
                W.append(np.c_[th * rm, np.full(s + 1, l)])
            j = np.arange(s)
            a, b = n0 + j, n0 + s + 1 + j
            f = []
            if pf[i, 0] > 1e-7:
                f.append(np.stack([a, a + 1, b + 1], 1))
            if pf[i + 1, 0] > 1e-7:
                f.append(np.stack([a, b + 1, b], 1))
            if f:
                F += f
            n0 += 2 * (s + 1)
        P, N, F, W = np.concatenate(P) + (x, y, z), np.concatenate(N), np.concatenate(F), np.concatenate(W)
        cel = celda or self.c['celda']
        if self.c['mat'] == 'lamina':
            mw, mh = rect_uv(self.c['lam'], cel)[1]
            if uv == 'metros':
                Lx, H = max(np.ptp(W[:, 0]), 1e-6), max(L[-1], 1e-6)
                su, sv = min(1, mw / Lx), min(1, mh / H)
                rng = random.Random(f'{self.id}{self._n}t')
                UV = np.c_[((W[:, 0] - W[:, 0].min()) * su + (mw - Lx * su) * rng.random()) / mw, (W[:, 1] * sv + (mh - H * sv) * rng.random()) / mh]
            elif uv == 'plano':                    # vista desde arriba
                UV = np.c_[(P[:, 0] - x) / rm / 2 + .5, .5 - (P[:, 2] - z) / rm / 2]
            else:                                   # celda entera: vuelta × altura
                UV = np.c_[(W[:, 0] - W[:, 0].min()) / np.ptp(W[:, 0]), (P[:, 1] - P[:, 1].min()) / max(np.ptp(P[:, 1]), 1e-6)]
        else:
            UV = W
        return self.poner(P, F, N, UV, celda=cel, **k)

    def manto(self, f, nu, nv, celda=None, grosor=0., uv='celda', sub=(0, 0, 1, 1), envuelve=False, canto=None, **k):
        """Superficie paramétrica f(u, v) → (…, 3), con u y v de 0 a 1. grosor > 0 la hace maciza por detrás."""
        nu, nv = self.n(nu, max(2, nu // 2), max(1, nu // 5)), self.n(nv, max(2, nv // 2), max(1, nv // 5))
        u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1))
        g = np.asarray(f(u, v), float).reshape(nv + 1, nu + 1, 3)
        if envuelve:
            g[:, -1] = g[:, 0]
        gu, gv = np.gradient(g, axis=1), np.gradient(g, axis=0)
        if envuelve:
            gu[:, 0] = gu[:, -1] = g[:, 1] - g[:, -2]
        N = _u(np.cross(gu, gv)).reshape(-1, 3)
        P = g.reshape(-1, 3)
        o = (np.arange(nv)[:, None] * (nu + 1) + np.arange(nu)).ravel()
        F = np.concatenate([np.stack([o, o + 1, o + nu + 2], 1), np.stack([o, o + nu + 2, o + nu + 1], 1)])
        W = np.c_[u.ravel(), v.ravel()]
        if uv == 'celda':
            UV = np.c_[sub[0] + (sub[2] - sub[0]) * W[:, 0], sub[1] + (sub[3] - sub[1]) * W[:, 1]]
        else:
            UV = None
        self.poner(P, F, N, UV, celda=celda, **k)
        if grosor and self.d < 2:
            Q = P - N * grosor
            self.poner(Q, F[:, ::-1], -N, UV, celda=celda, **k)
            i = np.arange((nu + 1) * (nv + 1)).reshape(nv + 1, nu + 1)
            bordes = [i[0], i[-1][::-1]] + ([] if envuelve else [i[:, -1], i[::-1, 0]])
            for bo in bordes:
                a, b_ = P[bo], Q[bo]
                n = _u(np.cross(np.gradient(a, axis=0), b_ - a)) * -1
                m = len(bo)
                j = np.arange(m - 1)
                ff = np.concatenate([np.stack([j, j + m, j + m + 1], 1), np.stack([j, j + m + 1, j + 1], 1)])
                p = np.concatenate([a, b_])
                if np.cross(p[ff[0][1]] - p[ff[0][0]], p[ff[0][2]] - p[ff[0][0]]) @ n[0] < 0:
                    n = -n
                self.poner(p, ff, np.concatenate([n, n]), None, celda=canto or celda, **k)
        return self

    def tornillo(self, p, n=(0, 0, 1), r=.005, celda='tornillo'):
        """Cabeza de tornillo abombada con su hueco. Solo de cerca."""
        if self.d:
            return self
        n = _u(n)
        a = _u(np.cross(n, [0, 1., 0] if abs(n[1]) < .9 else [1., 0, 0]))
        b = np.cross(n, a)
        P, N, W = [np.asarray(p, float) + n * r * .45], [n], [(.5, .5)]
        for rr, h, w in ((.72, .34, .4), (1, 0, .95)):
            for i in range(8):
                t = 2 * np.pi * i / 8
                e = a * math.cos(t) + b * math.sin(t)
                P.append(np.asarray(p, float) + e * r * rr + n * r * h), N.append(_u(n * (1 - w) + e * w))
                W.append((.5 + .5 * rr * math.cos(t), .5 + .5 * rr * math.sin(t)))
        F = []
        for i in range(8):
            j = (i + 1) % 8
            F += [[0, 1 + i, 1 + j], [1 + i, 9 + i, 9 + j], [1 + i, 9 + j, 1 + j]]
        return self.poner(P, F, N, W, celda=celda)

    @property
    def triangulos(self):
        r = {}
        for t in self.T:
            for v in ([None] if t['var'] is None else np.atleast_1d(t['var'])):
                r[v] = r.get(v, 0) + len(t['F'])
        base = r.pop(None, 0)
        return base + (max(r.values()) if r else 0)


def _triangula(cont):
    """Triángulos de un polígono con huecos. Devuelve vértices y caras antihorarias."""
    if len(cont) == 1 and len(cont[0]) == 4 and Polygon(cont[0]).convex_hull.area - Polygon(cont[0]).area < 1e-12:
        p = np.asarray(cont[0])
        f = np.array([[0, 1, 2], [0, 2, 3]])
        a = (p[1] - p[0])[0] * (p[2] - p[0])[1] - (p[1] - p[0])[1] * (p[2] - p[0])[0]
        return p, f if a > 0 else f[:, ::-1]
    pol = Polygon(cont[0], cont[1:])
    if not pol.is_valid:
        pol = pol.buffer(0)
    P, F = [], []
    for t in shapely.constrained_delaunay_triangles(pol).geoms:
        c = np.array(t.exterior.coords)[:3]
        a = (c[1] - c[0])[0] * (c[2] - c[0])[1] - (c[1] - c[0])[1] * (c[2] - c[0])[0]
        if abs(a) < 1e-14:
            continue
        P.append(c if a > 0 else c[::-1])
    P = np.concatenate(P)
    _, pr, inv = np.unique(np.round(P * 1e7).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    return P[pr], inv.ravel().reshape(-1, 3)


def suavizar(P, F, angulo=35., UV=None):
    """Normales por esquina, con aristas vivas a partir de `angulo`."""
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]
    fn = np.cross(b - a, c - a)
    ar = np.linalg.norm(fn, axis=1)
    ok = ar > 1e-13
    F, fn, ar = F[ok], fn[ok], ar[ok]
    fu = fn / ar[:, None]
    _, sold = np.unique(np.round(P / 2e-5).astype(np.int64), axis=0, return_inverse=True)
    esq, cara = F.ravel(), np.repeat(np.arange(len(F)), 3)
    from scipy import sparse
    nc = len(esq)
    M = sparse.csr_matrix((np.ones(nc), (sold.ravel()[esq], np.arange(nc))))
    q = (M.T @ M).tocoo()
    v = (fu[cara[q.row]] * fu[cara[q.col]]).sum(1) > math.cos(R(angulo))
    i, j = q.row[v], q.col[v]
    N = _u(np.stack([np.bincount(i, fu[cara[j], k] * ar[cara[j]], nc) for k in range(3)], 1))
    k = [np.round(P[esq] / 1e-6), np.round(N * 400)]
    if UV is not None:
        k.append(np.round(np.asarray(UV)[esq] * 65535))
    _, pr, inv = np.unique(np.concatenate(k, 1).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    return P[esq][pr], N[pr], inv.ravel().reshape(-1, 3), None if UV is None else np.asarray(UV)[esq][pr]


# ---------------------------------------------------------------------------
# Oclusión y suciedad
# ---------------------------------------------------------------------------
def _hemis(n):
    i = np.arange(n) + .5
    r, th = np.sqrt(i / n), np.pi * (1 + 5 ** .5) * i
    return np.stack([r * np.cos(th), r * np.sin(th), np.sqrt(1 - i / n)], 1)


def ocluir(o, rayos=64, alcance=.9, suelo=True, pared=None):
    """Oclusión por vértice con Embree. Los vértices enterrados en otra pieza toman el valor de sus vecinos."""
    from embreex import rtcore_scene
    from embreex.mesh_construction import TriangleMesh
    tapan = [t for t in o.T if t['mat'] not in ('vidrio', 'lampara', 'policarbonato')]
    vars_ = {None} | {v for t in o.T if t['var'] is not None for v in np.atleast_1d(t['var'])}
    H = _hemis(rayos)
    for va in sorted(vars_, key=str):
        l = [t['P'][t['F']] for t in tapan if t['var'] is None or va in np.atleast_1d(t['var']) or (va is None and 0 in np.atleast_1d(t['var']))]
        if suelo:
            q = np.array([[-9, 0, -9], [-9, 0, 9], [9, 0, 9], [9, 0, -9]], float)
            l += [q[[0, 1, 2]][None], q[[0, 2, 3]][None]]
        if pared is not None:
            q = np.array([[-9, -9, pared], [9, -9, pared], [9, 9, pared], [-9, 9, pared]], float)
            l += [q[[0, 1, 2]][None], q[[0, 2, 3]][None]]
        tri = np.concatenate(l).astype(np.float32)
        esc = rtcore_scene.EmbreeScene()
        TriangleMesh(esc, tri)
        nt = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
        for t in o.T:
            if (t['var'] is None) != (va is None) or (va is not None and va not in np.atleast_1d(t['var'])) or 'ao' in t:
                continue
            if t['sin_ao'] or t['mat'] in ('lampara', 'pantalla'):
                t['ao'] = np.ones(len(t['P']))
                continue
            P, N = t['P'], t['N']
            ref = np.where(np.abs(N[:, 1:2]) < .9, [[0., 1, 0]], [[1., 0, 0]])
            U = _u(np.cross(ref, N))
            V = np.cross(N, U)
            a = np.modf(np.abs(np.sin(P @ [127.1, 311.7, 74.7]) * 43758.5453))[0] * 2 * np.pi
            U, V = U * np.cos(a)[:, None] + V * np.sin(a)[:, None], V * np.cos(a)[:, None] - U * np.sin(a)[:, None]
            D = (H[None, :, :1] * U[:, None] + H[None, :, 1:2] * V[:, None] + H[None, :, 2:] * N[:, None]).reshape(-1, 3)
            O = np.repeat(P + N * .0015, rayos, 0)
            r = esc.run(O.astype(np.float32), D.astype(np.float32), output=True)
            hay = r['primID'] >= 0
            dist = np.where(hay, r['tfar'], 1e9)
            dentro = np.zeros(len(D), bool)
            dentro[hay] = (nt[r['primID'][hay]] * D[hay]).sum(1) > 0
            dentro = dentro.reshape(-1, rayos).mean(1)
            ao = (np.clip(dist / alcance, 0, 1) ** .55).reshape(-1, rayos).mean(1)
            malo = dentro > .35
            if malo.any() and not malo.all():
                # difunde desde los vértices buenos de la misma malla
                _, w = np.unique(np.round(P * 5e4).astype(np.int64), axis=0, return_inverse=True)
                w = w.ravel()
                e = np.concatenate([t['F'][:, [0, 1]], t['F'][:, [1, 2]], t['F'][:, [2, 0]]])
                for _ in range(14):
                    if not malo.any():
                        break
                    s, c = np.zeros(w.max() + 1), np.zeros(w.max() + 1)
                    for p, q in ((0, 1), (1, 0)):
                        b = ~malo[e[:, q]]
                        np.add.at(s, w[e[b, p]], ao[e[b, q]]), np.add.at(c, w[e[b, p]], 1)
                    y = malo & (c[w] > 0)
                    ao[y] = s[w[y]] / c[w[y]]
                    malo &= ~y
            ao[malo] = .5
            t['ao'] = np.clip(.06 + .97 * ao, 0, 1)


def ensuciar(o, altura=.10, fuerza=.5):
    """Color de vértice: polvo y salpicaduras en los bajos y en los rincones."""
    for t in o.T:
        P, y = t['P'], t['P'][:, 1]
        r = np.modf(np.abs(np.sin(np.round(P * 40) @ [12.98, 78.23, 37.7]) * 43758.5))[0]
        k = (fuerza * np.exp(-np.maximum(y, 0) / altura) * (.75 + .5 * r) + .22 * (1 - t['ao']) ** 2) * t['mugre']
        if t['mat'] in ('lampara', 'pantalla'):
            k = k * 0
        k = np.clip(k, 0, .8)[:, None]
        t['rgb'] = 1 - k + k * np.array([[.52, .47, .40]])


# ---------------------------------------------------------------------------
# TFE1
# ---------------------------------------------------------------------------
def _junta(o):
    g = {}
    for t in o.T:
        cl = (t['mat'], t['lam'], t['pieza'], None if t['var'] is None else tuple(np.atleast_1d(t['var'])),
              None if t['tinte'] is None else tuple(t['tinte']), t['pantalla'], t['doble'])
        g.setdefault(cl, []).append(t)
    sal = []
    for cl, l in g.items():
        n0, F = 0, []
        for t in l:
            F.append(t['F'] + n0)
            n0 += len(t['P'])
        P, N, UV, A, C = (np.concatenate([t[k] for t in l]) for k in ('P', 'N', 'UV', 'ao', 'rgb'))
        F = np.concatenate(F)
        q = np.concatenate([np.round(P * 2e4), np.round(N * 120), np.round(UV * 32768), np.round(np.c_[C, A] * 60)], 1).astype(np.int64)
        _, pr, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
        F = inv.ravel()[F]
        F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
        # orden de primera aparición: mejor caché y mejor compresión
        ce = P[pr][F].mean(1)
        F = F[np.lexsort((ce[:, 0], np.round(ce[:, 2] * 12), np.round(ce[:, 1] * 12)))]
        us, pm = np.unique(F, return_index=True)
        orden = us[np.argsort(pm)]
        nuevo = np.zeros(len(pr), int)
        nuevo[orden] = np.arange(len(orden))
        i = pr[orden]
        sal.append((cl, dict(P=P[i], N=N[i], UV=UV[i], A=A[i], C=C[i], F=nuevo[F])))
    return sal


def exportar(ruta, obras, cabecera, laminas):
    """obras = [Obra d0, d1, d2]. Escribe el .bin y devuelve el resumen."""
    cab = dict(version=1, **cabecera)
    mallas, datos, en, res = [], [], 0, {}

    def mete(b):
        nonlocal en
        ini = en
        b += b'\0' * (-len(b) % 4)
        datos.append(b)
        en += len(b)
        return ini
    for o in obras:
        for (mat, lam, pieza, var, tinte, pant, doble), g in _junta(o):
            for v in ((None,) if var is None else var):
                if v is not None and v != var[0]:            # misma malla para otra variante: comparte datos
                    mallas.append({**mallas[-1], 'variante': v})
                    continue
                P, UV, F = g['P'], g['UV'], g['F']
                lo, hi = P.min(0), P.max(0)
                es = np.maximum((hi - lo) / 65534, 1e-9)
                og = (hi + lo) / 2
                q = np.round((P - og) / es).astype(np.int16)
                ul, uh = UV.min(0), UV.max(0)
                ue = np.maximum(uh - ul, 1e-9) / 65535
                m = dict(nombre=f'{cabecera["id"]}-{o.d}-{len(mallas)}', nivel='P0', parte='services', material=mat, detalle=o.d, lod=o.d,
                         variante=v, pieza=pieza, tinte=list(tinte) if tinte else [1, 1, 1], lamina=-1,
                         vertices=len(P), indices=int(F.size), caja=[round(float(x), 4) for x in (*lo, *hi)])
                if lam:
                    m['textura'] = lam
                if pant:
                    m['pantalla'] = o.pantallas[pant]
                m['doble'] = bool(doble)
                m['pos'] = dict(en=mete(np.c_[q, np.zeros(len(q), np.int16)].tobytes()), escala=[float(f'{x:.9g}') for x in es], origen=[float(f'{x:.7g}') for x in og])
                m['nor'] = dict(en=mete(np.c_[np.round(g['N'] * 127), np.zeros(len(P))].astype(np.int8).tobytes()))
                m['uv0'] = dict(en=mete(np.round((UV - ul) / ue).astype(np.uint16).tobytes()), escala=[float(f'{x * 65535:.9g}') for x in ue], origen=[float(f'{x:.9g}') for x in ul])
                m['col'] = dict(en=mete(np.round(np.c_[g['C'], g['A']] * 255).clip(0, 255).astype(np.uint8).tobytes()))
                ti = 'u16' if len(P) < 65536 else 'u32'
                m['idx'] = dict(en=mete(F.ravel().astype(np.uint16 if ti == 'u16' else np.uint32).tobytes()), tipo=ti)
                mallas.append(m)
    cab['mallas'] = mallas
    if laminas:
        cab['laminas'] = laminas
    j = json.dumps(cab, ensure_ascii=False, separators=(',', ':')).encode()
    j += b' ' * (-(len(j) + 8) % 4)
    b = gzip.compress(b'TFE1' + struct.pack('<I', len(j)) + j + b''.join(datos), 9, mtime=0)
    open(ruta, 'wb').write(b)
    return len(b)


def leer(ruta):
    b = gzip.decompress(open(ruta, 'rb').read())
    assert b[:4] == b'TFE1'
    n = struct.unpack('<I', b[4:8])[0]
    cab, base = json.loads(b[8:8 + n]), 8 + n
    sal = []
    for m in cab['mallas']:
        nv = m['vertices']

        def arr(k, t, c):
            return np.frombuffer(b, t, nv * c, base + m[k]['en']).reshape(nv, c)
        P = arr('pos', np.int16, 4)[:, :3] * np.array(m['pos']['escala']) + m['pos']['origen']
        N = _u(arr('nor', np.int8, 4)[:, :3] / 127.)
        UV = arr('uv0', np.uint16, 2) / 65535 * np.array(m['uv0']['escala']) + m['uv0']['origen']
        C = arr('col', np.uint8, 4) / 255.
        F = np.frombuffer(b, np.uint16 if m['idx']['tipo'] == 'u16' else np.uint32, m['indices'], base + m['idx']['en']).reshape(-1, 3)
        sal.append((m, dict(P=P, N=N, UV=UV, C=C, F=F.astype(int))))
    return cab, sal
