"""Núcleo de la familia «vertical»: primitivas en numpy, normales, oclusión y .bin.

Ejes del juego en metros: +z = frente, y hacia arriba. Caras en sentido
antihorario vistas desde fuera. Cada primitiva devuelve (P, F, UV) con la UV en
metros; `Pieza.mete` les da material y las reparte en mallas.
"""
import gzip
import json
import math
import os
import struct
import numpy as np
import shapely
from shapely.geometry import Polygon
from scipy import sparse

AQUI = os.path.dirname(os.path.abspath(__file__))
PROYECTO = os.path.normpath(os.path.join(AQUI, '../../..'))
SALIDA = os.path.join(PROYECTO, 'dist/complementos/objetos')
QA = '/home/user/qa/e3d/vertical'
R = math.radians


def _u(v):
    n = np.linalg.norm(v, axis=-1, keepdims=True)
    return v / np.where(n < 1e-12, 1, n)


def volumen(P, F):
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]
    return float(np.einsum('ij,ij->', a, np.cross(b, c)) / 6)


def hacia_fuera(P, F, UV):
    return (P, F[:, ::-1], UV) if volumen(P - P.mean(0), F) < 0 else (P, F, UV)


# ---------------------------------------------------------------------------
# Primitivas
# ---------------------------------------------------------------------------
def une(*l):
    n, P, F, U = 0, [], [], []
    for p, f, u in l:
        P.append(p), F.append(np.asarray(f, int) + n), U.append(u)
        n += len(p)
    return np.concatenate(P), np.concatenate(F), np.concatenate(U)


def malla(P, M):
    """Transforma puntos con una matriz 4×4 o 3×4."""
    M = np.asarray(M, float)
    return P @ M[:3, :3].T + M[:3, 3]


def mueve(g, x=0, y=0, z=0):
    return g[0] + [x, y, z], g[1], g[2]


def gira(g, eje, grados, centro=(0, 0, 0)):
    c, s = math.cos(R(grados)), math.sin(R(grados))
    M = {'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]], 'z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[eje]
    o = np.asarray(centro, float)
    return (g[0] - o) @ np.array(M).T + o, g[1], g[2]


def espejo(g, eje='x'):
    """Copia simétrica con las caras bien orientadas."""
    P = g[0].copy()
    P[:, 'xyz'.index(eje)] *= -1
    return P, g[1][:, ::-1], g[2]


def caja(x0, x1, y0, y1, z0, z1, bisel=.0):
    """Caja con aristas matadas (44 triángulos) o viva (12)."""
    lo, hi = np.minimum([x0, y0, z0], [x1, y1, z1]).astype(float), np.maximum([x0, y0, z0], [x1, y1, z1]).astype(float)
    b = min(bisel, *(.49 * (hi - lo)))
    P, F, U = [], [], []

    def cara(q):
        q = np.array(q, float)
        n = np.abs(np.cross(q[1] - q[0], q[2] - q[0]))
        i = int(np.argmax(n))
        j = [(2, 1), (0, 2), (0, 1)][i]
        k = len(P)
        P.extend(q), U.extend(q[:, j])
        F.extend([(k, k + t, k + t + 1) for t in range(1, len(q) - 1)])
    for i in range(3):
        j, k = (i + 1) % 3, (i + 2) % 3
        for s in (0, 1):
            q = []
            for a, c in ((0, 0), (1, 0), (1, 1), (0, 1)):
                p = np.zeros(3)
                p[i] = (lo, hi)[s][i]
                p[j] = lo[j] + b if a == 0 else hi[j] - b
                p[k] = lo[k] + b if c == 0 else hi[k] - b
                q.append(p)
            cara(q if s else q[::-1])
    if b > 0:
        for i in range(3):                                        # aristas paralelas al eje i
            j, k = (i + 1) % 3, (i + 2) % 3
            for a in (0, 1):
                for c in (0, 1):
                    q = []
                    for (e, w) in ((0, 0), (1, 0), (1, 1), (0, 1)):
                        p = np.zeros(3)
                        p[i] = lo[i] + b if e == 0 else hi[i] - b
                        J, K = (lo, hi)[a][j], (lo, hi)[c][k]
                        p[j] = J if w == 0 else J + (b if a == 0 else -b)
                        p[k] = K if w == 1 else K + (b if c == 0 else -b)
                        q.append(p)
                    q = np.array(q)
                    n = np.cross(q[1] - q[0], q[2] - q[0])
                    m = q.mean(0) - (lo + hi) / 2
                    m[i] = 0
                    cara(q if n @ m > 0 else q[::-1])
        for a in (0, 1):
            for c in (0, 1):
                for d in (0, 1):
                    v = np.array([(lo, hi)[t][i] for i, t in enumerate((a, c, d))])
                    s = np.array([1 if t == 0 else -1 for t in (a, c, d)]) * b
                    q = np.array([v + s * m for m in ([0, 1, 1], [1, 0, 1], [1, 1, 0])])
                    n = np.cross(q[1] - q[0], q[2] - q[0])
                    cara(q if n @ (v - (lo + hi) / 2) > 0 else q[::-1])
    return np.array(P), np.array(F), np.array(U)


def _anillo(c):
    c = np.asarray(c, float)
    return c[:-1] if len(c) > 2 and np.allclose(c[0], c[-1]) else c


def _triangula(exterior, huecos=()):
    """Triángulos (en índices de la concatenación de anillos)."""
    pts = np.concatenate([exterior, *huecos]) if len(huecos) else np.asarray(exterior)
    T = shapely.constrained_delaunay_triangles(Polygon(exterior, [h for h in huecos]))
    q = np.array([np.asarray(t.exterior.coords)[:3] for t in T.geoms])
    from scipy.spatial import cKDTree
    _, i = cKDTree(pts).query(q.reshape(-1, 2))
    F = i.reshape(-1, 3)
    a, b, c = pts[F[:, 0]], pts[F[:, 1]], pts[F[:, 2]]
    s = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])
    F[s < 0] = F[s < 0][:, ::-1]
    return F[np.abs(s) > 1e-12]


def _mete_ingletes(c, d):
    """Desplaza un anillo antihorario d hacia dentro (con ingletes limitados)."""
    a, b = np.roll(c, 1, 0), np.roll(c, -1, 0)
    e0, e1 = _u(c - a), _u(b - c)
    n0, n1 = np.stack([-e0[:, 1], e0[:, 0]], 1), np.stack([-e1[:, 1], e1[:, 0]], 1)
    m = n0 + n1
    k = 2 / np.maximum(np.einsum('ij,ij->i', m, m), .35)
    return c + m * (k * d)[:, None]


def marco(o=(0, 0, 0), u=(1, 0, 0), v=(0, 1, 0)):
    """Plano de dibujo: u y v en el plano, w = u × v hacia fuera."""
    u, v = _u(np.asarray(u, float)), _u(np.asarray(v, float))
    return np.asarray(o, float), u, v, np.cross(u, v)


def prisma(contorno, w0, w1, plano=None, huecos=(), bisel=0.):
    """Extruye un contorno (u, v) de w0 a w1 en el plano dado, con bisel en las dos tapas."""
    o, u, v, w = plano or marco()
    ext = _anillo(contorno)
    if shapely.LinearRing(ext).is_ccw is False:
        ext = ext[::-1]
    hs = [(_anillo(h) if shapely.LinearRing(_anillo(h)).is_ccw is False else _anillo(h)[::-1]) for h in huecos]
    if w0 > w1:
        w0, w1 = w1, w0
    P, F, U = [], [], []
    n = 0
    anillos = [ext] + hs
    niv = [(0., w0 + bisel), (0., w1 - bisel)] if bisel else [(0., w0), (0., w1)]
    if bisel:
        niv = [(bisel, w0)] + niv + [(bisel, w1)]
    for c in anillos:
        m = len(c)
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.roll(c, -1, 0) - c, axis=1))])
        cc = np.concatenate([c, c[:1]])
        for k, (d, ww) in enumerate(niv):
            q = _mete_ingletes(c, d) if d else c
            q = np.concatenate([q, q[:1]])
            P.append(o + q[:, :1] * u + q[:, 1:] * v + ww * w)
            U.append(np.stack([L, np.full(m + 1, ww)], 1))
        for k in range(len(niv) - 1):
            a = n + k * (m + 1) + np.arange(m)
            b = a + m + 1
            F += [np.stack([a, a + 1, b + 1], 1), np.stack([a, b + 1, b], 1)]
        n += len(niv) * (m + 1)
        del cc
    dentro = [_mete_ingletes(c, bisel) if bisel else c for c in anillos]
    T = _triangula(dentro[0], dentro[1:])
    q = np.concatenate(dentro)
    for ww, f in ((w1, T), (w0, T[:, ::-1])):
        P.append(o + q[:, :1] * u + q[:, 1:] * v + ww * w)
        U.append(q)
        F.append(f + n)
        n += len(q)
    return np.concatenate(P), np.concatenate(F), np.concatenate(U)


def barrido(perfil, camino, cerrado=True, tapas=True, lado=None, bucle=False):
    """Arrastra un perfil (a, b) por un camino plano o espacial.

    camino: N×3. En cada punto el perfil usa a → `lado` (por defecto +x) y
    b → perpendicular al camino y a `lado`. Quiebros con inglete."""
    C, Q = np.asarray(camino, float), np.asarray(perfil, float)
    X = np.asarray(lado if lado is not None else (1., 0, 0), float)
    e = _u(np.diff(np.concatenate([C, C[:1]]) if bucle else C, axis=0))
    if bucle:
        t0, t1 = np.roll(e, 1, 0), e
    else:
        t0, t1 = np.concatenate([e[:1], e]), np.concatenate([e, e[-1:]])
    t = _u(t0 + t1)
    B = _u(np.cross(X, t))                                        # b hacia «arriba» si se avanza hacia −z
    esc = 1 / np.maximum(np.einsum('ij,ij->i', t, t0), .3)
    m = len(Q)
    QQ = np.concatenate([Q, Q[:1]]) if cerrado else Q
    lu = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(QQ, axis=0), axis=1))])
    lv = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
    if bucle:
        lv = np.append(lv, lv[-1] + np.linalg.norm(C[0] - C[-1]))
        C, B, esc = np.concatenate([C, C[:1]]), np.concatenate([B, B[:1]]), np.append(esc, esc[0])
    P = C[:, None] + QQ[None, :, :1] * X + QQ[None, :, 1:] * (B * esc[:, None])[:, None]
    U = np.stack(np.broadcast_arrays(lu[None], lv[:, None]), 2)
    k, nq = len(C), len(QQ)
    i, j = np.meshgrid(np.arange(k - 1), np.arange(nq - 1), indexing='ij')
    a = (i * nq + j).ravel()
    F = np.concatenate([np.stack([a, a + 1, a + nq + 1], 1), np.stack([a, a + nq + 1, a + nq], 1)])
    P, U = P.reshape(-1, 3), U.reshape(-1, 2)
    if cerrado and tapas and not bucle:
        T = _triangula(Q if shapely.LinearRing(Q).is_ccw else Q)
        for c, inv in ((0, True), (k - 1, False)):
            p = C[c] + Q[:, :1] * X + Q[:, 1:] * B[c] * esc[c]
            f = T[:, ::-1] if inv else T
            F = np.concatenate([F, f + len(P)])
            P, U = np.concatenate([P, p]), np.concatenate([U, Q])
        # las tapas y los costados tienen que mirar al mismo lado
        s = shapely.LinearRing(Q).is_ccw
        ns = (k - 1) * (nq - 1) * 2
        lat = F[:ns] if s else F[:ns, ::-1]
        F = np.concatenate([lat, F[ns:]])
    g = P, F, U
    if cerrado:
        q = P.reshape(-1, 3)
        if not tapas or bucle:                                    # tubo hueco: el centro del perfil manda
            cen = np.repeat(C.mean(0)[None], 1, 0)
            del cen
            fc = P[F].mean(1)
            iC = np.repeat(np.tile(np.repeat(np.arange(k - 1), nq - 1), 2), 1)[:len(F)]
            cc = (C[iC] + C[iC + 1]) / 2 + Q.mean(0)[0] * X + Q.mean(0)[1] * B[iC]
            nn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
            if np.einsum('ij,ij->', nn, fc - cc) < 0:
                g = P, F[:, ::-1], U
        else:
            g = hacia_fuera(*g)
        del q
    return g


def tubo(camino, r, n=12, tapas=True):
    """Tubo redondo por un camino 3D cualquiera (transporte paralelo)."""
    C = np.asarray(camino, float)
    e = _u(np.diff(C, axis=0))
    t0, t1 = np.concatenate([e[:1], e]), np.concatenate([e, e[-1:]])
    t = _u(t0 + t1)
    ref = np.array([0., 1, 0]) if abs(t[0][1]) < .9 else np.array([1., 0, 0])
    a = _u(np.cross(t[0], ref))
    th = np.arange(n + 1) / n * 2 * np.pi
    P, U, lv = [], [], np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
    for i in range(len(C)):
        a = _u(a - t[i] * (a @ t[i]))
        b = np.cross(t[i], a)
        k = 1 / max(.35, t[i] @ t0[i])
        m = _u(t1[i] - t0[i])                                     # plano del quiebro
        c = r * (np.cos(th)[:, None] * a + np.sin(th)[:, None] * b)
        c = c + (c @ m)[:, None] * m * (k - 1)
        P.append(C[i] + c)
        U.append(np.stack([th * r, np.full(n + 1, lv[i])], 1))
    P, U = np.concatenate(P), np.concatenate(U)
    i, j = np.meshgrid(np.arange(len(C) - 1), np.arange(n), indexing='ij')
    q = (i * (n + 1) + j).ravel()
    F = np.concatenate([np.stack([q, q + 1, q + n + 2], 1), np.stack([q, q + n + 2, q + n + 1], 1)])
    if tapas:
        for c, f in ((0, 1), (len(C) - 1, 0)):
            ini = len(P)
            P = np.concatenate([P, P[c * (n + 1):c * (n + 1) + n]])
            U = np.concatenate([U, np.stack([np.cos(th[:-1]) * r, np.sin(th[:-1]) * r], 1)])
            T = np.stack([np.zeros(n - 2, int), np.arange(1, n - 1), np.arange(2, n)], 1) + ini
            F = np.concatenate([F, T[:, ::-1] if f else T])
    return P, F, U


def torno(perfil, n=16, o=(0, 0, 0), eje='y'):
    """Revoluciona (radio, altura) alrededor del eje."""
    Q = np.asarray(perfil, float)
    th = np.arange(n + 1) / n * 2 * np.pi
    lv = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))])
    P = np.stack([Q[:, :1] * np.cos(th), np.repeat(Q[:, 1:], n + 1, 1), -Q[:, :1] * np.sin(th)], 2).reshape(-1, 3)
    rm = max(Q[:, 0].max(), 1e-6)
    U = np.stack(np.broadcast_arrays(th[None] * rm, lv[:, None]), 2).reshape(-1, 2)
    i, j = np.meshgrid(np.arange(len(Q) - 1), np.arange(n), indexing='ij')
    q = (i * (n + 1) + j).ravel()
    F = np.concatenate([np.stack([q, q + 1, q + n + 2], 1), np.stack([q, q + n + 2, q + n + 1], 1)])
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]
    F = F[np.linalg.norm(np.cross(b - a, c - a), axis=1) > 1e-12]
    P, F, U = hacia_fuera(P, F, U)
    if eje == 'z':
        P = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1)
    elif eje == 'x':
        P = np.stack([P[:, 1], -P[:, 0], P[:, 2]], 1)
    return P + np.asarray(o, float), F, U


def disco(r, alto, n=12, bisel=.0008, o=(0, 0, 0), eje='y'):
    """Cabeza de tornillo, botón, tapón: cilindro bajo sin tapa de abajo."""
    b = min(bisel, r * .45, alto * .9)
    return torno([(r, 0), (r, alto - b), (r - b, alto), (0, alto)], n, o, eje)


def rejilla(f, nu, nv, u=(0, 1), v=(0, 1)):
    """Superficie (u, v) → xyz."""
    a, b = np.meshgrid(np.linspace(*u, nu + 1), np.linspace(*v, nv + 1), indexing='ij')
    P = np.stack(np.broadcast_arrays(*f(a, b)), -1).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(nu), np.arange(nv), indexing='ij')
    q = (i * (nv + 1) + j).ravel()
    F = np.concatenate([np.stack([q, q + nv + 1, q + nv + 2], 1), np.stack([q, q + nv + 2, q + 1], 1)])
    return P, F, np.stack([a.ravel(), b.ravel()], 1)


def cuadro(p, q, r, uv=((0, 0), (1, 0), (1, 1), (0, 1))):
    """Rectángulo: esquina inferior izquierda, inferior derecha y superior derecha."""
    p, q, r = (np.asarray(a, float) for a in (p, q, r))
    return np.array([p, q, r, p + r - q]), np.array([[0, 1, 2], [0, 2, 3]]), np.array(uv, float)


def arco(c, r, a0, a1, n):
    """Puntos de un arco (grados) en el plano (u, v)."""
    a = np.radians(np.linspace(a0, a1, n + 1))
    return np.stack([c[0] + r * np.cos(a), c[1] + r * np.sin(a)], 1)


def subdivide(g, lado):
    """Parte triángulos de arista mayor que `lado`, para que la oclusión tenga dónde ir."""
    P, F, U = g
    for _ in range(7):
        a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]
        L = np.stack([np.linalg.norm(b - a, axis=1), np.linalg.norm(c - b, axis=1), np.linalg.norm(a - c, axis=1)], 1)
        k = L.argmax(1)
        mal = L.max(1) > lado
        if not mal.any():
            break
        f = F[mal]
        k = k[mal]
        r = np.arange(len(f))
        i, j, m = f[r, k], f[r, (k + 1) % 3], f[r, (k + 2) % 3]
        n = len(P) + r
        P = np.concatenate([P, (P[i] + P[j]) / 2])
        U = np.concatenate([U, (U[i] + U[j]) / 2])
        F = np.concatenate([F[~mal], np.stack([i, n, m], 1), np.stack([n, j, m], 1)])
    return P, F, U


# ---------------------------------------------------------------------------
# Normales
# ---------------------------------------------------------------------------
def suavizar(P, F, angulo=40.):
    """Normales por esquina, pesadas por área, con arista viva a partir de `angulo`."""
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]
    fn = np.cross(b - a, c - a)
    ar = np.linalg.norm(fn, axis=1)
    F, fn, ar = F[ar > 1e-13], fn[ar > 1e-13], ar[ar > 1e-13]
    fu = fn / ar[:, None]
    _, sol = np.unique(np.round(P * 40000).astype(np.int64), axis=0, return_inverse=True)
    sol = sol.ravel()
    e = F.ravel()
    ca = np.repeat(np.arange(len(F)), 3)
    M = sparse.csr_matrix((np.ones(len(e)), (sol[e], np.arange(len(e)))), shape=(sol.max() + 1, len(e)))
    pr = (M.T @ M).tocoo()
    i, j = pr.row, pr.col
    ok = np.einsum('ij,ij->i', fu[ca[i]], fu[ca[j]]) > math.cos(R(angulo))
    N = np.zeros((len(e), 3))
    np.add.at(N, i[ok], fn[ca[j[ok]]])
    return F, _u(N).reshape(-1, 3, 3)


# ---------------------------------------------------------------------------
# Pieza: acumula trozos con su material
# ---------------------------------------------------------------------------
class Pieza:
    """Un módulo del catálogo en un nivel de detalle."""

    def __init__(self):
        self.t = []

    def mete(self, g, mat, liso=40., tinte=None, tex=None, pieza=None, variante=None, sucio=1., ao=True, extra=None, sin_dorso=True):
        """g: (P, F, UV). liso: ángulo de arista viva. tex: textura de la familia (UV 0-1, v=0 abajo)."""
        P, F, U = g
        if len(F):
            self.t.append(dict(P=np.asarray(P, float), F=np.asarray(F, int), U=np.asarray(U, float), mat=mat, liso=liso, tinte=tinte, tex=tex,
                               pieza=pieza, variante=variante, sucio=sucio, ao=ao, extra=extra))
        return self

    def ambos(self, g, mat, **k):
        """La pieza y su simétrica respecto al plano x = 0."""
        return self.mete(g, mat, **k).mete(espejo(g), mat, **k)

    @property
    def triangulos(self):
        return sum(len(t['F']) for t in self.t)


# ---------------------------------------------------------------------------
# Oclusión y suciedad
# ---------------------------------------------------------------------------
class Trazador:
    def __init__(self, tri):
        from embreex import rtcore_scene
        from embreex.mesh_construction import TriangleMesh
        self.e = rtcore_scene.EmbreeScene()
        self.m = TriangleMesh(self.e, np.asarray(tri, np.float32))

    def distancia(self, o, d):
        r = self.e.run(np.asarray(o, np.float32), np.asarray(d, np.float32), query='DISTANCE')
        return np.where(np.isfinite(r) & (r < 1e20), r, 1e9)


OPACOS = lambda m: not (m.startswith('vidrio') or m in ('lampara', 'pantalla'))       # noqa: E731


def triangulos(piezas):
    """Triángulos opacos de una lista de (Pieza, matriz)."""
    r = []
    for p, M in piezas:
        for t in p.t:
            if OPACOS(t['mat']):
                r.append(malla(t['P'], M)[t['F']] if M is not None else t['P'][t['F']])
    return np.concatenate(r) if r else np.zeros((0, 3, 3))


def oclusion(P, N, tr, rayos=48, alcance=.7, separa=.0015):
    i = np.arange(rayos) + .5
    r, th = np.sqrt(i / rayos), np.pi * (1 + 5 ** .5) * i
    H = np.stack([r * np.cos(th), r * np.sin(th), np.sqrt(1 - i / rayos)], 1)
    ref = np.where(np.abs(N[:, 1:2]) < .9, [[0., 1, 0]], [[1., 0, 0]])
    U = _u(np.cross(ref, N))
    V = np.cross(N, U)
    oc = np.zeros(len(P))
    paso = max(1, 300000 // rayos)
    for k in range(0, len(P), paso):
        s = slice(k, k + paso)
        d = H[None, :, :1] * U[s, None] + H[None, :, 1:2] * V[s, None] + H[None, :, 2:] * N[s, None]
        o = np.repeat((P + N * separa)[s, None], rayos, 1)
        t = tr.distancia(o.reshape(-1, 3), d.reshape(-1, 3)).reshape(d.shape[:2])
        oc[s] = (np.clip(1 - t / alcance, 0, 1) ** .6).mean(1)
    return 1 - oc


def _ruido(P, f, semilla=0):
    """Ruido suave de valor en 3D, 0-1."""
    q = P * f + semilla * 17.13
    i = np.floor(q)
    t = q - i
    t = t * t * (3 - 2 * t)
    s = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                k = (i + [a, b, c]) @ [127.1, 311.7, 74.7]
                h = np.modf(np.abs(np.sin(k) * 43758.5453))[0]
                s = s + h * (t[:, 0] if a else 1 - t[:, 0]) * (t[:, 1] if b else 1 - t[:, 1]) * (t[:, 2] if c else 1 - t[:, 2])
    return s


def termina(p, contexto=(), rayos=48, suelo=0., bajos=None):
    """Normales, oclusión y suciedad. Devuelve trozos {P, N, U, C, F, …} listos para escribir.
    contexto: [(Pieza, matriz)] que también tapa. suelo: y del suelo o None. bajos: y a la que se acumula mugre."""
    sal = []
    tr = None
    if rayos:
        tri = [triangulos([(p, None), *contexto])]
        if suelo is not None:
            s = np.array([[-9, suelo - .001, -12], [-9, suelo - .001, 12], [9, suelo - .001, 12], [9, suelo - .001, -12]], float)
            tri += [s[[0, 1, 2]][None], s[[0, 2, 3]][None]]
        tr = Trazador(np.concatenate(tri))
    for t in p.t:
        F, N = suavizar(t['P'], t['F'], t['liso'])
        P, U = t['P'][F.ravel()], t['U'][F.ravel()]
        N = N.reshape(-1, 3)
        q = np.concatenate([np.round(P * 20000), np.round(N * 200), np.round(U * 20000)], 1).astype(np.int64)
        _, pr, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
        P, N, U, F = P[pr], N[pr], U[pr], inv.ravel().reshape(-1, 3)
        F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
        a = np.ones(len(P))
        c = np.ones((len(P), 3))
        if tr is not None and t['ao'] and OPACOS(t['mat']):
            a = np.clip(oclusion(P, N, tr, rayos) * 1.08, .04, 1)
            if t['sucio']:
                m = .55 * _ruido(P, 3.1) + .45 * _ruido(P, 13., 3)
                g = np.clip((1 - a) * 1.1 - .12, 0, 1) * (.35 + .9 * m)
                if bajos is not None:
                    g = g + np.clip(1 - (P[:, 1] - bajos) / .22, 0, 1) ** 2 * (P[:, 1] > bajos - .05) * (.15 + .5 * m)
                g = np.clip(g * t['sucio'], 0, .75)[:, None]
                c = 1 - g * (1 - np.array([[.42, .36, .29]]))
        sal.append(dict(t, P=P, N=N, U=U, F=F, C=np.concatenate([c, a[:, None]], 1)))
    return sal


# ---------------------------------------------------------------------------
# Escritura del .bin (contrato, apartado 4, y FORMATO-VISOR.md)
# ---------------------------------------------------------------------------
def _ordena(F, P):
    """Triángulos cercanos juntos y vértices por orden de uso: mejor caché y mejor gzip."""
    ce = P[F].mean(1)
    k = np.round((ce - ce.min(0)) / max(1e-9, np.ptp(ce, axis=0).max()) * 1023).astype(np.int64)

    def abre(v):
        for d, m in ((16, 0x030000FF), (8, 0x0300F00F), (4, 0x030C30C3), (2, 0x09249249)):
            v = (v | (v << d)) & m
        return v
    F = F[np.argsort(abre(k[:, 0]) | (abre(k[:, 1]) << 1) | (abre(k[:, 2]) << 2), kind='stable')]
    u, pr = np.unique(F.ravel(), return_index=True)
    o = u[np.argsort(pr)]
    n = np.zeros(len(P), int)
    n[o] = np.arange(len(o))
    return n[F], o


def escribe(ruta, ide, niveles, cabecera):
    """niveles: {0: trozos, 1: trozos, 2: trozos}. Una malla por nivel, material, tinte, textura, pieza y variante."""
    datos, mallas, en = [], [], 0

    def pon(b):
        nonlocal en
        b += b'\0' * (-len(b) % 4)
        i = en
        datos.append(b)
        en += len(b)
        return i
    for lod, trozos in niveles.items():
        g = {}
        for t in trozos:
            k = json.dumps([t['mat'], t['tinte'], t['tex'], t['pieza'], t['variante'], t['extra']], sort_keys=True)
            g.setdefault(k, []).append(t)
        for k, l in g.items():
            t0, n, F = l[0], 0, []
            for t in l:
                F.append(t['F'] + n)
                n += len(t['P'])
            P, N, U, C = (np.concatenate([t[a] for t in l]) for a in 'PNUC')
            F, o = _ordena(np.concatenate(F), P)
            P, N, U, C = P[o], N[o], U[o], C[o]
            lo, hi = P.min(0), P.max(0)
            ep = np.maximum((hi - lo) / 65534, 1e-9)
            qp = np.round((P - lo) / ep - 32767).clip(-32767, 32767).astype('<i2')
            lu, hu = U.min(0), U.max(0)
            eu = np.maximum((hu - lu) / 65535, 1e-9)
            m = dict(nombre=f'{ide}·{t0["mat"]}' + (f'·{t0["pieza"]}' if t0['pieza'] else ''), lod=lod, detalle=lod, material=t0['mat'],
                     tinte=t0['tinte'], pieza=t0['pieza'], variante=t0['variante'], vertices=len(P), indices=F.size,
                     caja=[round(float(x), 4) for x in (*lo, *hi)])
            if t0['tex']:
                m['textura'] = t0['tex']
            if t0['extra']:
                m.update(t0['extra'])
            m['pos'] = dict(en=pon(np.concatenate([qp, np.zeros((len(P), 1), '<i2')], 1).tobytes()), escala=[float(x) for x in ep],
                            origen=[float(x) for x in lo + 32767 * ep])
            m['nor'] = dict(en=pon(np.concatenate([np.round(N * 127), np.zeros((len(P), 1))], 1).astype('i1').tobytes()))
            m['uv0'] = dict(en=pon(np.round((U - lu) / eu).clip(0, 65535).astype('<u2').tobytes()), escala=[float(x) for x in eu], origen=[float(x) for x in lu])
            m['col'] = dict(en=pon(np.round(C * 255).clip(0, 255).astype('u1').tobytes()))
            tipo = 'u16' if len(P) < 65536 else 'u32'
            m['idx'] = dict(en=pon(F.ravel().astype('<u2' if tipo == 'u16' else '<u4').tobytes()), tipo=tipo)
            mallas.append(m)
    cab = dict(version=1, id=ide, **cabecera, mallas=mallas)
    j = json.dumps(cab, ensure_ascii=False, separators=(',', ':')).encode()
    j += b' ' * (-len(j) % 4)
    b = gzip.compress(b'TFE1' + struct.pack('<I', len(j)) + j + b''.join(datos), 9, mtime=0)
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(ruta + '.tmp', 'wb') as f:
        f.write(b)
    os.replace(ruta + '.tmp', ruta)
    return len(b)


def lee(ruta):
    """Lector de comprobación: cabecera y mallas con P, N, U, C y F."""
    b = gzip.decompress(open(ruta, 'rb').read())
    assert b[:4] == b'TFE1'
    n = struct.unpack('<I', b[4:8])[0]
    cab, d = json.loads(b[8:8 + n]), b[8 + n:]
    for m in cab['mallas']:
        v = m['vertices']
        m['P'] = np.frombuffer(d, '<i2', v * 4, m['pos']['en']).reshape(-1, 4)[:, :3] * m['pos']['escala'] + m['pos']['origen']
        m['N'] = np.frombuffer(d, 'i1', v * 4, m['nor']['en']).reshape(-1, 4)[:, :3] / 127
        m['U'] = np.frombuffer(d, '<u2', v * 2, m['uv0']['en']).reshape(-1, 2) * m['uv0']['escala'] + m['uv0']['origen']
        m['C'] = np.frombuffer(d, 'u1', v * 4, m['col']['en']).reshape(-1, 4) / 255
        m['F'] = np.frombuffer(d, '<u2' if m['idx']['tipo'] == 'u16' else '<u4', m['indices'], m['idx']['en']).reshape(-1, 3).astype(int)
    return cab
