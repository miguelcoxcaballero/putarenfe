"""Núcleo de la familia «exterior»: mallas en numpy, primitivas, oclusión,
niveles de detalle, escritura del .bin que lee el navegador y del .blend que
instancian las estaciones.

Ejes del juego en metros: +z = frente del objeto, y hacia arriba, origen en el
suelo y en el centro de la huella. Caras en sentido antihorario desde fuera.
Las primitivas parten del taller de trenes (tools/trenes3d/_malla.py).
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
QA = os.path.join(os.environ.get('TENFE_QA', '/home/user/qa/e3d'), 'exterior')


def srgb(hexa):
    return np.array([(hexa >> 16) & 255, (hexa >> 8) & 255, hexa & 255]) / 255.


def a_lineal(c):
    c = np.asarray(c, float)
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def _unit(v, eje=-1):
    n = np.linalg.norm(v, axis=eje, keepdims=True)
    return v / np.where(n < 1e-12, 1, n)


def suavizar(P, F, angulo=35.):
    """Normales por esquina con aristas vivas a partir de `angulo` grados.
    Devuelve P, N, F con los vértices partidos donde hace falta."""
    P, F = np.asarray(P, float), np.asarray(F, int)
    if not len(F):
        return P[:0], P[:0], F
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]
    fn = np.cross(b - a, c - a)
    area = np.linalg.norm(fn, axis=1)
    ok = area > 1e-12
    F, fn, area = F[ok], fn[ok], area[ok]
    fu = fn / area[:, None]
    # vértices coincidentes comparten suavizado
    clave = np.round(P / 2e-5).astype(np.int64)
    _, soldado = np.unique(clave, axis=0, return_inverse=True)
    soldado = soldado.ravel()
    esq = F.ravel()
    cara = np.repeat(np.arange(len(F)), 3)
    nc = len(esq)
    M = sparse.csr_matrix((np.ones(nc), (soldado[esq], np.arange(nc))), shape=(soldado.max() + 1, nc))
    pares = (M.T @ M).tocoo()
    i, j = pares.row, pares.col
    vale = (fu[cara[i]] * fu[cara[j]]).sum(1) > math.cos(math.radians(angulo))
    i, j = i[vale], j[vale]
    N = np.zeros((nc, 3))
    peso = area[cara[j]]
    for k in range(3):
        N[:, k] = np.bincount(i, fu[cara[j], k] * peso, nc)
    N = _unit(N)
    q = np.concatenate([np.round(P[esq] / 1e-6), np.round(N * 400)], 1).astype(np.int64)
    _, prim, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
    return P[esq][prim], N[prim], inv.ravel().reshape(-1, 3)


class Trozo:
    """Un lote de triángulos con el mismo material.
      mat     nombre de la paleta de la familia (exterior.PALETA) o del catálogo común
      uv      metros de material, o 0-1 de la lámina de la familia si mat empieza por «lamina»
      tinte   color sRGB (0xRRGGBB) que sustituye al de la paleta
      clave   nombre del color que cambia con la variante («pintura», «llanta»…)
      celda   nombre del recorte de lámina que cambia con la variante
      solo    variantes en las que sale (None = todas)
      pieza   pieza móvil a la que pertenece
      sucio   función (P, N) → (n, 3) que multiplica el color del vértice"""
    CAMPOS = ('uv', 'interior', 'tinte', 'sin_ao', 'clave', 'celda', 'solo', 'pieza', 'sucio')

    def __init__(self, P, N, F, mat, uv=None, interior=False, tinte=None, sin_ao=False, clave=None, celda=None,
                 solo=None, pieza=None, sucio=None):
        self.P, self.N, self.F = np.asarray(P, float), np.asarray(N, float), np.asarray(F, int)
        self.mat = mat
        self.uv = None if uv is None else np.asarray(uv, float)
        self.interior, self.tinte, self.sin_ao = interior, tinte, sin_ao
        self.clave, self.celda, self.solo, self.pieza, self.sucio = clave, celda, solo, pieza, sucio

    def copia(self):
        return Trozo(self.P.copy(), self.N.copy(), self.F.copy(), self.mat,
                     **{c: (None if self.uv is None else self.uv.copy()) if c == 'uv' else getattr(self, c) for c in self.CAMPOS})


class Malla:
    """Acumulador de triángulos. Todas las primitivas devuelven la propia malla
    para poder encadenar."""

    def __init__(self):
        self.trozos = []

    # --- entrada ----------------------------------------------------------
    def poner(self, P, F, mat, N=None, uv=None, angulo=35., **k):
        P, F = np.asarray(P, float).reshape(-1, 3), np.asarray(F, int).reshape(-1, 3)
        if not len(F):
            return self
        if N is None:
            if uv is None:
                P, N, F = suavizar(P, F, angulo)
            else:                                  # con uv: normales por esquina sin perder la costura
                uv = np.asarray(uv, float)
                P2, N2, F2 = suavizar(P, F, angulo)
                fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
                F = F[np.linalg.norm(fn, axis=1) > 1e-12]
                e, e2 = F.ravel(), F2.ravel()
                q = np.concatenate([np.round(P[e] / 1e-6), np.round(N2[e2] * 400), np.round(uv[e] * 1e6)], 1).astype(np.int64)
                _, pr, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
                P, N, uv, F = P[e][pr], N2[e2][pr], uv[e][pr], inv.ravel().reshape(-1, 3)
        self.trozos.append(Trozo(P, N, F, mat, uv, **k))
        return self

    def añadir(self, otra, x=0., y=0., z=0., giro=0., espejo=False, M=None):
        """Copia otra malla: giro en grados alrededor de y (180 = vuelta)."""
        for t in otra.trozos:
            t = t.copia()
            if espejo:
                t.P[:, 0] *= -1
                t.N[:, 0] *= -1
                t.F = t.F[:, ::-1]
            if giro:
                R = rot_y(giro)
                t.P, t.N = t.P @ R.T, t.N @ R.T
            if M is not None:
                t.P, t.N = t.P @ np.asarray(M).T, _unit(t.N @ np.linalg.inv(np.asarray(M)))
            t.P += (x, y, z)
            self.trozos.append(t)
        return self

    def simetrica(self):
        """Añade el reflejo respecto a x = 0 de todo lo que contiene."""
        o = Malla()
        o.trozos = [t.copia() for t in self.trozos]
        return self.añadir(o, espejo=True)

    def mover(self, x=0., y=0., z=0.):
        for t in self.trozos:
            t.P += (x, y, z)
        return self

    def girar(self, eje, grados, centro=(0, 0, 0)):
        R = {'x': rot_x, 'y': rot_y, 'z': rot_z}[eje](grados)
        c = np.asarray(centro, float)
        for t in self.trozos:
            t.P, t.N = (t.P - c) @ R.T + c, t.N @ R.T
        return self

    def marcar(self, **k):
        for t in self.trozos:
            for a, b in k.items():
                setattr(t, a, b)
        return self

    # --- salida -----------------------------------------------------------
    @property
    def triangulos(self):
        return sum(len(t.F) for t in self.trozos)

    def por_material(self):
        r = {}
        for t in self.trozos:
            r[t.mat] = r.get(t.mat, 0) + len(t.F)
        return dict(sorted(r.items(), key=lambda x: -x[1]))

    def caja_limite(self):
        P = np.concatenate([t.P for t in self.trozos])
        return P.min(0), P.max(0)

    # ======================================================================
    # PRIMITIVAS
    # ======================================================================
    def caja(self, x, y, z, sx, sy, sz, mat, bisel=0., giro=None, **k):
        """Ortoedro centrado en (x, y, z). giro = (gx, gy, gz) en grados."""
        h = np.array([sx, sy, sz]) / 2
        if bisel > 0:
            b = min(bisel, *(h * .98))
            P, F = [], []
            for e in range(3):
                for s in (-1, 1):
                    o1, o2 = (e + 1) % 3, (e + 2) % 3
                    base = len(P)
                    for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                        v = np.zeros(3)
                        v[e] = s * h[e]
                        v[o1], v[o2] = p * (h[o1] - b), q * (h[o2] - b)
                        P.append(v)
                    F += [[base, base + 1, base + 2], [base, base + 2, base + 3]] if s > 0 else \
                        [[base, base + 2, base + 1], [base, base + 3, base + 2]]
            # aristas y esquinas: envolvente convexa del bisel
            P = np.array(P)
            idx = {}
            for i, v in enumerate(P):
                e = int(np.argmax(np.abs(v) / h))
                idx[(e, tuple(np.sign(v).astype(int)))] = i
            for e in range(3):
                o1, o2 = (e + 1) % 3, (e + 2) % 3
                for a in (-1, 1):
                    for c in (-1, 1):
                        s0, s1 = [0] * 3, [0] * 3
                        s0[o1] = s1[o1] = a
                        s0[o2] = s1[o2] = c
                        s0[e], s1[e] = -1, 1
                        q = [idx[(o1, tuple(s0))], idx[(o1, tuple(s1))], idx[(o2, tuple(s1))], idx[(o2, tuple(s0))]]
                        n = np.cross(P[q[1]] - P[q[0]], P[q[2]] - P[q[0]])
                        d = np.zeros(3)
                        d[o1], d[o2] = a, c
                        if n @ d < 0:
                            q = q[::-1]
                        F += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
            for sx_ in (-1, 1):
                for sy_ in (-1, 1):
                    for sz_ in (-1, 1):
                        s = (sx_, sy_, sz_)
                        q = [idx[(0, s)], idx[(1, s)], idx[(2, s)]]
                        if np.cross(P[q[1]] - P[q[0]], P[q[2]] - P[q[0]]) @ np.array(s) < 0:
                            q = q[::-1]
                        F.append(q)
            ang = 20.
        else:
            P = np.array([[a, b, c] for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]) * h
            F = [[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5], [0, 4, 5], [0, 5, 1],
                 [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]]
            ang = 20.
        P = np.asarray(P, float)
        if giro is not None:
            P = P @ (rot_z(giro[2]) @ rot_y(giro[1]) @ rot_x(giro[0])).T
        return self.poner(P + (x, y, z), F, mat, angulo=ang, **k)

    def prisma(self, contorno, eje, a, b, mat, bisel=0., angulo=35., tapas=(True, True), agujeros=(), **k):
        """Extrusión de un contorno plano entre las cotas a y b del eje.
        El contorno se da en los otros dos ejes: eje 'x' → (z, y); 'z' → (x, y);
        'y' → (x, z). Ideal para bastidores, chapas y carenados."""
        pol = Polygon(contorno, agujeros)
        if not pol.exterior.is_ccw:
            pass
        pol = shapely.geometry.polygon.orient(pol, 1.)
        lo, hi = min(a, b), max(a, b)
        anillos = [np.array(pol.exterior.coords)[:-1]] + [np.array(r.coords)[:-1] for r in pol.interiors]

        def lleva(q, w):
            q = np.asarray(q, float)
            w = np.full(len(q), float(w))
            if eje == 'x':
                return np.stack([w, q[:, 1], q[:, 0]], 1)
            if eje == 'z':
                return np.stack([q[:, 0], q[:, 1], w], 1)
            return np.stack([q[:, 0], w, q[:, 1]], 1)
        # orientación: x: (z,y) antihorario → normal −x ; z: (x,y) → +z ; y: (x,z) → −y
        inverso = {'x': True, 'z': False, 'y': True}[eje]
        P, F = [], []
        n0 = 0

        def mete(p, f):
            nonlocal n0
            P.append(p)
            F.append(np.asarray(f, int).reshape(-1, 3) + n0)
            n0 += len(p)
        encogido = []
        for r, an in enumerate(anillos):
            if bisel > 0:
                encogido.append(_inglete(an, -bisel if r == 0 else bisel, r > 0))
            else:
                encogido.append(an)
            m = len(an)
            i = np.arange(m)
            j = (i + 1) % m
            cotas = [(encogido[-1], lo), (an, lo + bisel), (an, hi - bisel), (encogido[-1], hi)] if bisel > 0 \
                else [(an, lo), (an, hi)]
            for (q0, w0), (q1, w1) in zip(cotas[:-1], cotas[1:]):
                p = np.concatenate([lleva(q0, w0), lleva(q1, w1)])
                f = np.concatenate([np.stack([i, j, j + m], 1), np.stack([i, j + m, i + m], 1)])
                mete(p, f[:, ::-1] if inverso else f)
        tri_p, tri_f = triangular(encogido)
        for w, pon, vuelta in ((lo, tapas[0], True), (hi, tapas[1], False)):
            if pon:
                mete(lleva(tri_p, w), tri_f[:, ::-1] if (vuelta != inverso) else tri_f)
        return self.poner(np.concatenate(P), np.concatenate(F), mat, angulo=angulo, **k)

    def torno(self, perfil, eje, centro, mat, n=24, angulo=30., arco=360., **k):
        """Pieza torneada. perfil = [(radio, cota_a_lo_largo_del_eje), …] en el
        orden en que la superficie queda a la izquierda al avanzar (cota
        creciente con radio creciente = tapa que mira hacia −eje)."""
        pf = np.asarray(perfil, float)
        m = len(pf)
        cerrado = arco >= 360
        q = n if cerrado else n + 1
        th = np.radians(arco) * np.arange(q) / n
        c, s = np.cos(th), np.sin(th)
        r, h = pf[:, 0], pf[:, 1]
        A = np.outer(c, r)
        B = np.outer(s, r)
        H = np.broadcast_to(h, A.shape)
        P = {'x': np.stack([H, A, B], -1), 'y': np.stack([B, H, A], -1), 'z': np.stack([A, B, H], -1)}[eje]
        P = P.reshape(-1, 3) + np.asarray(centro, float)
        i, j = np.meshgrid(np.arange(n), np.arange(m - 1), indexing='ij')
        i, j = i.ravel(), j.ravel()
        i2 = (i + 1) % q
        a, b, c_, d = i * m + j, i2 * m + j, i2 * m + j + 1, i * m + j + 1
        F = np.concatenate([np.stack([a, b, c_], 1), np.stack([a, c_, d], 1)])
        return self.poner(P, F, mat, angulo=angulo, **k)

    def cilindro(self, p, q, r, mat, n=None, r2=None, tapas=True, bisel=0., **k):
        """Cilindro o cono de p a q con tapas. Sin n, los lados salen del radio."""
        n = n or lados(max(r, r2 or 0))
        p, q = np.asarray(p, float), np.asarray(q, float)
        L = np.linalg.norm(q - p)
        r2 = r if r2 is None else r2
        pf = [(r, 0), (r2, L)]
        if bisel > 0:
            pf = [(r - bisel, 0), (r, bisel), (r2, L - bisel), (r2 - bisel, L)]
        if tapas:
            pf = [(0, 0)] + pf + [(0, L)]
        o = Malla().torno(pf, 'z', (0, 0, 0), mat, n, **k)
        R = _base((q - p) / L)
        for t in o.trozos:
            t.P, t.N = t.P @ R.T + p, t.N @ R.T
            self.trozos.append(t)
        return self

    def tubo(self, puntos, r, mat, n=6, tapas=True, cerrado=False, **k):
        """Tubo de sección circular a lo largo de una poligonal, con ingletes."""
        Q = np.asarray(puntos, float)
        if len(Q) == 2:
            return self.cilindro(Q[0], Q[1], r, mat, n, tapas=tapas, **k)
        m = len(Q)
        d = _unit(np.diff(np.vstack([Q, Q[:1]]) if cerrado else Q, axis=0))
        if cerrado:
            ta = _unit(d + np.roll(d, 1, 0))
        else:
            ta = _unit(np.vstack([d[:1], d[:-1] + d[1:], d[-1:]]))
        ref = np.array([0., 1, 0]) if abs(d[0][1]) < .9 else np.array([1., 0, 0])
        u = _unit(np.cross(ref, d[0]))
        th = np.arange(n) * 2 * np.pi / n
        P, N = [], []
        for i in range(m):
            e = d[min(i, len(d) - 1)]
            if i:
                u = _transporta(u, d[min(i, len(d) - 1) - (1 if i < len(d) else 0)], e)
            u = _unit(u - e * (u @ e))
            v = np.cross(e, u)
            anillo = np.outer(np.cos(th), u) + np.outer(np.sin(th), v)
            # inglete: se proyecta el anillo del tramo sobre el plano bisector
            den = max(.35, abs(e @ ta[i]))
            P.append(Q[i] + r * (anillo - np.outer(anillo @ ta[i], e) / den * np.sign(e @ ta[i])))
            N.append(_unit(anillo))
        P, N = np.concatenate(P), np.concatenate(N)
        i, j = np.meshgrid(np.arange(m if cerrado else m - 1), np.arange(n), indexing='ij')
        i, j = i.ravel(), j.ravel()
        i2, j2 = (i + 1) % m, (j + 1) % n
        a, b, c, e = i * n + j, i * n + j2, i2 * n + j2, i2 * n + j
        F = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, e], 1)])
        self.poner(P, F, mat, N=N, **k)
        if tapas and not cerrado:
            for i, s in ((0, -1), (m - 1, 1)):
                an = P[i * n:(i + 1) * n]
                f = [[0, t, t + 1] for t in range(1, n - 1)]
                f = np.array(f) if s > 0 else np.array(f)[:, ::-1]
                self.poner(an, f, mat, angulo=10, **k)
        return self

    def esfera(self, x, y, z, rx, ry, rz, mat, n=16, m=8, mitad=None, **k):
        """Elipsoide. mitad='-z' deja solo el casquete que mira a −z, etc."""
        ph = np.linspace(0, np.pi if mitad is None else np.pi / 2, m + 1)
        pf = [(math.sin(p), -math.cos(p)) for p in ph]
        o = Malla().torno(pf, 'z', (0, 0, 0), mat, n, angulo=80, **k)
        for t in o.trozos:
            if mitad:
                R = {'-z': np.eye(3), '+z': rot_y(180), '+x': rot_y(-90), '-x': rot_y(90),
                     '+y': rot_x(90), '-y': rot_x(-90)}[mitad]
                t.P, t.N = t.P @ R.T, t.N @ R.T
            t.N = _unit(t.N / np.array([rx, ry, rz]) * min(rx, ry, rz))
            t.P = t.P * (rx, ry, rz) + (x, y, z)
            self.trozos.append(t)
        return self

    def cuadro(self, p, mat, doble=False, **k):
        """Cuadrilátero (4 puntos, antihorario visto desde fuera)."""
        p = np.asarray(p, float)
        self.poner(p, [[0, 1, 2], [0, 2, 3]], mat, angulo=5, **k)
        if doble:
            self.poner(p, [[2, 1, 0], [3, 2, 0]], mat, angulo=5, **k)
        return self

    def muelle(self, x, y0, y1, z, r, hilo, vueltas, mat='gris_oscuro', n=10, caras=3, **k):
        """Muelle helicoidal de verdad, barato: superficie ondulada continua."""
        m = int(vueltas * caras)
        P, F = [], []
        th = np.arange(n) * 2 * np.pi / n
        for j in range(m + 1):
            f = (j / caras + th / (2 * np.pi))
            rad = r - hilo * (.5 - .5 * np.cos(2 * np.pi * f)) * 1.1
            yy = np.clip(y0 + (y1 - y0) * (j + 0) / m, y0, y1)
            P.append(np.stack([x + rad * np.sin(th), np.full(n, yy), z + rad * np.cos(th)], 1))
        P = np.concatenate(P)
        i, j = np.meshgrid(np.arange(m), np.arange(n), indexing='ij')
        i, j = i.ravel(), j.ravel()
        j2 = (j + 1) % n
        a, b, c, d = i * n + j, i * n + j2, (i + 1) * n + j2, (i + 1) * n + j
        F = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
        return self.poner(P, F, mat, angulo=65, **k)

    def tornillos(self, puntos, normal, r, alto, mat='acero', n=5, **k):
        """Cabezas de tornillo repetidas en una lista de puntos."""
        normal = np.asarray(normal, float)
        R = _base(normal / np.linalg.norm(normal))
        a = np.arange(n) * 2 * np.pi / n
        an = np.stack([r * np.cos(a), r * np.sin(a), 0 * a], 1)
        P = np.vstack([an, an + (0, 0, alto)]) @ R.T
        i = np.arange(n)
        j = (i + 1) % n
        F = np.vstack([np.stack([i, j, j + n], 1), np.stack([i, j + n, i + n], 1), [[n, n + k_, n + k_ + 1] for k_ in range(1, n - 1)]])
        PP = np.vstack([P + np.asarray(p, float) for p in puntos])
        FF = np.vstack([F + 2 * n * q for q in range(len(puntos))])
        return self.poner(PP, FF, mat, angulo=25, **k)

    def rejilla(self, origen, a, b, normal, laminas, mat='gris_oscuro', fondo='negro', hondo=.03,
                marco=.012, mat_marco=None, inclinacion=35., **k):
        """Rejilla de lamas reales sobre el rectángulo origen + a·s + b·t.
        Las lamas corren a lo largo de `a` y se reparten a lo largo de `b`."""
        o, a, b, nn = (np.asarray(v, float) for v in (origen, a, b, normal))
        if np.cross(a, b) @ nn < 0:
            o, a = o + a, -a
        self.cuadro([o - nn * hondo, o + a - nn * hondo, o + a + b - nn * hondo, o + b - nn * hondo], fondo, **k)
        eb = b / laminas
        c, s = math.cos(math.radians(inclinacion)), math.sin(math.radians(inclinacion))
        for i in range(laminas):
            q = o + eb * (i + .12)
            f = eb * .95 * c
            g = -nn * np.linalg.norm(eb) * .95 * s
            self.cuadro([q, q + a, q + a + f + g, q + f + g], mat, doble=False, **k)
        if marco > 0:
            La, Lb = np.linalg.norm(a), np.linalg.norm(b)
            ua, ub = a / La * marco, b / Lb * marco
            e = nn * .004
            for p, q, r_, s_ in ((o - ua - ub, o + a + ua - ub, o + a, o), (o + b, o + a + b, o + a + b + ua + ub, o + b - ua + ub),
                                 (o - ua - ub, o, o + b, o + b - ua + ub), (o + a, o + a + ua - ub, o + a + b + ua + ub, o + a + b)):
                self.cuadro([p + e, q + e, r_ + e, s_ + e], mat_marco or mat, **k)
        return self


# ---------------------------------------------------------------------------
def rot_x(g):
    c, s = math.cos(math.radians(g)), math.sin(math.radians(g))
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def rot_y(g):
    c, s = math.cos(math.radians(g)), math.sin(math.radians(g))
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def rot_z(g):
    c, s = math.cos(math.radians(g)), math.sin(math.radians(g))
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def _transporta(u, a, b):
    """Gira u con la rotación mínima que lleva la dirección a en la b."""
    w = np.cross(a, b)
    s, c = np.linalg.norm(w), a @ b
    if s < 1e-9:
        return u
    w = w / s
    return u * c + np.cross(w, u) * s + w * (w @ u) * (1 - c)


def _base(d):
    """Matriz que lleva +z a la dirección d."""
    d = np.asarray(d, float)
    ref = np.array([0., 1, 0]) if abs(d[1]) < .95 else np.array([1., 0, 0])
    u = _unit(np.cross(ref, d))
    v = np.cross(d, u)
    return np.stack([u, v, d], 1)


def _inglete(an, d, _=False):
    """Desplaza un anillo antihorario una distancia d (negativo = encoge)."""
    p = np.asarray(an, float)
    e = _unit(np.roll(p, -1, 0) - p)
    n = np.stack([e[:, 1], -e[:, 0]], 1)      # normal exterior de cada lado
    n0 = np.roll(n, 1, 0)
    s = n + n0
    den = np.maximum(.4, 1 + (n * n0).sum(1, keepdims=True))
    return p + s / den * d


def triangular(anillos):
    """Triangula un contorno con agujeros sin añadir vértices."""
    pol = Polygon(anillos[0], anillos[1:])
    if not pol.is_valid:
        pol = pol.buffer(0)
        if pol.geom_type != 'Polygon':
            pol = max(pol.geoms, key=lambda g: g.area)
    g = shapely.constrained_delaunay_triangles(pol)
    P, F = [], []
    for t in g.geoms:
        t = shapely.geometry.polygon.orient(t, 1.)
        F.append(range(len(P), len(P) + 3))
        P += list(t.exterior.coords)[:3]
    P = np.array(P)
    u, inv = np.unique(np.round(P, 7), axis=0, return_inverse=True)
    return u, inv.ravel()[np.array([list(f) for f in F])]


def lados(r):
    """Número de lados razonable para un cilindro de radio r (metros)."""
    return int(np.clip(round(6 + 62 * r), 6, 30))


# --- contornos planos útiles ----------------------------------------------
def rect(a0, b0, a1, b1, r=0., n=5):
    """Rectángulo con esquinas redondeadas (r puede ser lista de 4: abajo-izq,
    abajo-der, arriba-der, arriba-izq)."""
    r = [r] * 4 if np.isscalar(r) else list(r)
    esq = [(a0, b0), (a1, b0), (a1, b1), (a0, b1)]
    return radios([(p[0], p[1], q) for p, q in zip(esq, r)], n)


def radios(pts, n=5):
    """Polígono con radio de acuerdo en cada vértice: [(a, b, r), …]."""
    pts = [(p[0], p[1], p[2] if len(p) > 2 else 0.) for p in pts]
    m, sal = len(pts), []
    for i in range(m):
        p0, p1, p2 = (np.array(pts[(i + k) % m][:2], float) for k in (-1, 0, 1))
        r = pts[i][2]
        d0, d1 = _unit(p0 - p1), _unit(p2 - p1)
        co = float(np.clip(d0 @ d1, -1, 1))
        if r <= 1e-6 or co < -.9999:
            sal.append(tuple(p1))
            continue
        med = math.acos(co) / 2
        l = min(r / math.tan(med), .499 * np.linalg.norm(p0 - p1), .499 * np.linalg.norm(p2 - p1))
        r = l * math.tan(med)
        c = p1 + _unit(d0 + d1) * (r / math.sin(med))
        a, b = p1 + d0 * l - c, p1 + d1 * l - c
        t0, t1 = math.atan2(a[1], a[0]), math.atan2(b[1], b[0])
        dt = (t1 - t0 + math.pi) % (2 * math.pi) - math.pi
        for k in range(n + 1):
            t = t0 + dt * k / n
            sal.append((c[0] + r * math.cos(t), c[1] + r * math.sin(t)))
    return sal


def ovalo(a, b, ra, rb, n=28, exp=2.):
    """Superelipse centrada en (a, b); exp = 2 elipse, mayor = más cuadrada."""
    t = np.arange(n) * 2 * np.pi / n
    c, s = np.cos(t), np.sin(t)
    k = (np.abs(c) ** exp + np.abs(s) ** exp) ** (-1 / exp)
    return [(a + ra * x, b + rb * y) for x, y in zip(k * c, k * s)]


def suave(pts, n=8, vivos=()):
    """Contorno cerrado suave que pasa por los puntos medidos; `vivos` son los
    índices de los que hacen esquina, o los propios puntos (valen para los dos
    lados: se compara |a|)."""
    from scipy.interpolate import CubicSpline
    P = np.asarray(pts, float)
    m = len(P)
    if len(vivos) and isinstance(vivos[0], tuple):
        vivos = sorted({i for v in vivos for i in range(m) if abs(abs(P[i, 0]) - abs(v[0])) < 1e-6 and abs(P[i, 1] - v[1]) < 1e-6})
    if not len(vivos):
        Q = np.vstack([P, P[:1]])
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1) ** .5)]
        f = CubicSpline(s, Q, bc_type='periodic')
        u = np.concatenate([np.linspace(s[i], s[i + 1], n, endpoint=False) for i in range(m)])
        return [tuple(v) for v in f(u)]
    sal = []
    v = sorted(vivos)
    for a, b in zip(v, v[1:] + [v[0] + m]):
        Q = P[[i % m for i in range(a, b + 1)]]
        if len(Q) == 2:
            sal.append(tuple(Q[0]))
            continue
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1) ** .5)]
        f = CubicSpline(s, Q, bc_type='natural')
        u = np.concatenate([np.linspace(s[i], s[i + 1], n, endpoint=False) for i in range(len(Q) - 1)])
        sal += [tuple(w) for w in f(u)]
    return sal


# ---------------------------------------------------------------------------
# Más primitivas
# ---------------------------------------------------------------------------
def placa_uv(m, p, uv, mat='lamina', **k):
    """Cuadrilátero con textura: p = 4 puntos (abajo-izq, abajo-der, arriba-der,
    arriba-izq vistos desde fuera), uv = (u0, v0, u1, v1) de la lámina con v hacia arriba."""
    u0, v0, u1, v1 = uv
    p = np.asarray(p, float)
    n = _unit(np.cross(p[1] - p[0], p[3] - p[0]))
    return m.poner(p, [[0, 1, 2], [0, 2, 3]], mat, N=np.tile(n, (4, 1)), uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)], **k)


def malla_rejilla(P, mat, uv=None, cerrada_u=False, cerrada_v=False, **k):
    """Superficie a partir de una rejilla de puntos (n, m, 3): la normal mira
    hacia d/dn × d/dm."""
    P = np.asarray(P, float)
    n, m = P.shape[:2]
    i, j = np.meshgrid(np.arange(n if cerrada_u else n - 1), np.arange(m if cerrada_v else m - 1), indexing='ij')
    i, j = i.ravel(), j.ravel()
    i2, j2 = (i + 1) % n, (j + 1) % m
    a, b, c, d = i * m + j, i2 * m + j, i2 * m + j2, i * m + j2
    F = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
    return Malla().poner(P.reshape(-1, 3), F, mat, uv=None if uv is None else np.asarray(uv, float).reshape(-1, 2), **k)


def curva(pts, n=8, cerrada=False):
    """Curva suave (Catmull-Rom centrípeta) por puntos 2D o 3D."""
    P = np.asarray(pts, float)
    if len(P) < 3:
        return P
    if cerrada:
        Q = np.vstack([P[-1:], P, P[:2]])
    else:
        Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    sal = []
    for i in range(1, len(Q) - 2):
        p0, p1, p2, p3 = Q[i - 1:i + 3]
        t0 = 0.
        t1 = t0 + max(1e-6, np.linalg.norm(p1 - p0)) ** .5
        t2 = t1 + max(1e-6, np.linalg.norm(p2 - p1)) ** .5
        t3 = t2 + max(1e-6, np.linalg.norm(p3 - p2)) ** .5
        for t in np.linspace(t1, t2, n, endpoint=False):
            a1 = (t1 - t) / (t1 - t0) * p0 + (t - t0) / (t1 - t0) * p1
            a2 = (t2 - t) / (t2 - t1) * p1 + (t - t1) / (t2 - t1) * p2
            a3 = (t3 - t) / (t3 - t2) * p2 + (t - t2) / (t3 - t2) * p3
            b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2
            b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3
            sal.append((t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2)
    if not cerrada:
        sal.append(P[-1])
    return np.array(sal)


def barrido(camino, seccion, mat, arriba=(0, 1, 0), tapas=True, escala=None, angulo=35., cerrado=False, uv=None, **k):
    """Barre una sección 2D cerrada (antihoraria, en (lado, arriba)) por un camino
    3D. Marco fijo respecto a `arriba`, que no gira sobre sí mismo. escala: por punto."""
    Q = np.asarray(camino, float)
    S = np.asarray(seccion, float)
    m, n = len(Q), len(S)
    if cerrado:
        t = _unit(np.roll(Q, -1, 0) - np.roll(Q, 1, 0))
    else:
        t = _unit(np.gradient(Q, axis=0))
    up = np.asarray(arriba, float)
    lado = np.cross(up, t)
    malo = np.linalg.norm(lado, axis=1) < 1e-4
    lado[malo] = np.cross([0, 0, 1.] if abs(up[1]) > .5 else [0, 1., 0], t[malo]) + 1e-9
    lado = _unit(lado)
    for i in range(1, m):
        if lado[i] @ lado[i - 1] < 0 and malo.any():
            lado[i] *= -1
    al = np.cross(t, lado)
    e = np.ones((m, 2)) if escala is None else np.broadcast_to(np.asarray(escala, float).reshape(m, -1), (m, 2))
    # inglete en las esquinas
    k_ = np.ones(m)
    d = _unit(np.diff(np.vstack([Q, Q[:1]]) if cerrado else Q, axis=0))
    for i in range(m) if cerrado else range(1, m - 1):
        k_[i] = 1 / max(.5, abs(d[i - 1] @ t[i]))
    P = Q[:, None] + lado[:, None] * (S[None, :, :1] * e[:, None, :1] * k_[:, None, None]) + al[:, None] * (S[None, :, 1:] * e[:, None, 1:])
    M = malla_rejilla(P, mat, cerrada_u=cerrado, cerrada_v=True, angulo=angulo, **k)
    # la rejilla mira hacia d/di × d/dj; con sección antihoraria hay que darle la vuelta
    for tr in M.trozos:
        tr.F, tr.N = tr.F[:, ::-1], -tr.N
    if tapas and not cerrado:
        p2, f2 = triangular([S])
        for i, s in ((0, -1), (m - 1, 1)):
            q = Q[i] + lado[i] * (p2[:, :1] * e[i, 0]) + al[i] * (p2[:, 1:] * e[i, 1])
            f = f2 if s > 0 else f2[:, ::-1]
            M.poner(q, f, mat, angulo=5, **k)
    return M


def circulo(r, n=12, a0=0.):
    t = a0 + np.arange(n) * 2 * np.pi / n
    return np.stack([r * np.cos(t), r * np.sin(t)], 1)


def capsula(p, q, r, mat, n=10, r2=None, casquete=3, **k):
    """Cilindro con los extremos redondeados."""
    p, q = np.asarray(p, float), np.asarray(q, float)
    L = np.linalg.norm(q - p)
    r2 = r if r2 is None else r2
    a = np.linspace(0, np.pi / 2, casquete + 1)
    pf = [(r * math.sin(t), -r * math.cos(t)) for t in a] + [(r2 * math.cos(t), L + r2 * math.sin(t)) for t in a]
    o = Malla().torno(pf, 'z', (0, 0, 0), mat, n, angulo=60, **k)
    R = _base((q - p) / L)
    for t in o.trozos:
        t.P, t.N = t.P @ R.T + p, t.N @ R.T
    return o


# ---------------------------------------------------------------------------
# Ida y vuelta con Blender (subdivisión, remallado, reducción)
# ---------------------------------------------------------------------------
def a_blender(P, F, nombre='m', uv=None):
    """Malla de Blender en los ejes del juego (sin cambiarlos)."""
    import bpy
    me = bpy.data.meshes.new(nombre)
    me.from_pydata([tuple(map(float, p)) for p in P], [], [tuple(map(int, f)) for f in F])
    me.update()
    if uv is not None:
        l = me.uv_layers.new(name='UV')
        idx = np.zeros(len(me.loops), int)
        me.loops.foreach_get('vertex_index', idx)
        l.data.foreach_set('uv', np.asarray(uv, float)[idx].astype(np.float32).ravel())
    return me


def de_blender(me, con_uv=False):
    """P, F (triángulos) y uv por vértice (partiendo costuras) de una malla."""
    me.calc_loop_triangles()
    P = np.zeros(len(me.vertices) * 3)
    me.vertices.foreach_get('co', P)
    n = len(me.loop_triangles)
    F, L = np.zeros(n * 3, int), np.zeros(n * 3, int)
    me.loop_triangles.foreach_get('vertices', F)
    me.loop_triangles.foreach_get('loops', L)
    P, F = P.reshape(-1, 3), F.reshape(-1, 3)
    if con_uv and me.uv_layers:
        u = np.zeros(len(me.loops) * 2)
        me.uv_layers[0].data.foreach_get('uv', u)
        u = u.reshape(-1, 2)[L]
        q = np.concatenate([F.ravel()[:, None], np.round(u * 1e6).astype(np.int64)], 1)
        _, pr, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
        return P[F.ravel()[pr]], inv.ravel().reshape(-1, 3), u[pr]
    return P, F, None


def modificar(P, F, mods, uv=None):
    """Aplica modificadores de Blender: [('SUBSURF', {...}), ('DECIMATE', {...})]."""
    import bpy
    me = a_blender(P, F, uv=uv)
    o = bpy.data.objects.new('tmp', me)
    bpy.context.scene.collection.objects.link(o)
    for t, k in mods:
        md = o.modifiers.new(t, t)
        for a, b in k.items():
            setattr(md, a, b)
    dg = bpy.context.evaluated_depsgraph_get()
    ev = o.evaluated_get(dg)
    m2 = bpy.data.meshes.new_from_object(ev)
    r = de_blender(m2, uv is not None)
    bpy.data.objects.remove(o)
    bpy.data.meshes.remove(me)
    bpy.data.meshes.remove(m2)
    return r


def reducir(P, F, meta, uv=None, simetria=False):
    """Reduce a `meta` triángulos por colapso de aristas."""
    if len(F) <= meta:
        return P, F, uv
    k = dict(ratio=meta / len(F), use_collapse_triangulate=True)
    if simetria:
        k.update(use_symmetry=True, symmetry_axis='X')
    return modificar(P, F, [('DECIMATE', k)], uv)


def normales_de(P, Pden, Nden):
    """Normales de una malla densa trasladadas a otra más ligera."""
    from scipy.spatial import cKDTree
    d, i = cKDTree(Pden).query(P, k=4)
    w = 1 / np.maximum(d, 1e-5)
    return _unit((Nden[i] * w[..., None]).sum(1))


def reducir_malla(m, meta, solo=None):
    """Reduce una Malla entera a `meta` triángulos repartiendo por tamaño.
    Conserva materiales, piezas y uv."""
    tot = m.triangulos
    if tot <= meta:
        return m
    r = Malla()
    f = meta / tot
    for t in m.trozos:
        n = max(2, int(len(t.F) * f))
        if len(t.F) < 24:
            r.trozos.append(t)
            continue
        # soldar para que el colapso vea superficies continuas
        q = np.round(t.P / 2e-5).astype(np.int64)
        if t.uv is not None:
            q = np.concatenate([q, np.round(t.uv * 1e5).astype(np.int64)], 1)
        _, pr, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
        P, F, U = reducir(t.P[pr], inv.ravel()[t.F], n, None if t.uv is None else t.uv[pr])
        if not len(F):
            continue
        k = {c: getattr(t, c) for c in Trozo.CAMPOS if c != 'uv'}
        r.poner(P, F, t.mat, uv=U, angulo=48, **k)
    return r


# ---------------------------------------------------------------------------
# Oclusión de ambiente por vértice (Embree)
# ---------------------------------------------------------------------------
class Trazador:
    def __init__(self, tri):
        from embreex import rtcore_scene
        from embreex.mesh_construction import TriangleMesh
        self.esc = rtcore_scene.EmbreeScene()
        self.malla = TriangleMesh(self.esc, np.asarray(tri, np.float32))

    def distancia(self, o, d):
        r = self.esc.run(np.asarray(o, np.float32), np.asarray(d, np.float32), query='DISTANCE')
        return np.where(np.isfinite(r) & (r < 1e20), r, 1e9)


def oclusion(P, N, trazador, rayos=64, alcance=1.6, separa=.003, lote=400000):
    """Fracción de cielo visible por vértice, con peso por cercanía."""
    i = np.arange(rayos) + .5
    rr, th = np.sqrt(i / rayos), np.pi * (1 + 5 ** .5) * i
    H = np.stack([rr * np.cos(th), rr * np.sin(th), np.sqrt(1 - i / rayos)], 1)
    ref = np.where(np.abs(N[:, 1:2]) < .9, [[0., 1, 0]], [[1., 0, 0]])
    U = _unit(np.cross(ref, N))
    V = np.cross(N, U)
    O = P + N * separa
    oc = np.zeros(len(P))
    paso = max(1, lote // rayos)
    for i in range(0, len(P), paso):
        s = slice(i, i + paso)
        d = H[None, :, :1] * U[s, None] + H[None, :, 1:2] * V[s, None] + H[None, :, 2:] * N[s, None]
        o = np.repeat(O[s, None], rayos, 1)
        t = trazador.distancia(o.reshape(-1, 3), d.reshape(-1, 3)).reshape(d.shape[:2])
        oc[s] = np.clip(1 - t / alcance, 0, 1).__pow__(.7).mean(1)
    return 1 - oc


# ---------------------------------------------------------------------------
# Materiales de la familia
# ---------------------------------------------------------------------------
# Los que no están en materiales.json viajan en la cabecera del .bin («materiales»)
# y además se añaden al catálogo común con exterior.py materiales.
PROPIOS = {
    'carroceria': {'tex': None, 'color': [1, 1, 1], 'rug': [.13, .2], 'metal': 0, 'f0': .05, 'barniz': 1, 'macro': .02, 'media': [.5, .5, .5]},
    'plastico': {'tex': None, 'color': [1, 1, 1], 'rug': [.42, .6], 'metal': 0, 'f0': .04, 'macro': .05, 'media': [.1, .1, .1]},
    'plastico-brillo': {'tex': None, 'color': [1, 1, 1], 'rug': [.07, .13], 'metal': 0, 'f0': .05, 'media': [.1, .1, .1]},
    'caucho': {'tex': None, 'color': [.022, .022, .023], 'rug': [.72, .88], 'metal': 0, 'f0': .035, 'macro': .08, 'media': [.022, .022, .023]},
    'cromo': {'tex': None, 'color': [.82, .83, .84], 'rug': [.05, .1], 'metal': 1, 'media': [.82, .83, .84]},
    'vidrio-tintado': {'tex': None, 'color': [.2, .24, .24], 'rug': [.02, .04], 'metal': 0, 'clase': 'vidrio', 'opacidad': .3, 'transmite': .42, 'f0': .05,
                       'media': [.03, .035, .035]},
    'vidrio-piloto': {'tex': None, 'color': [1, 1, 1], 'rug': [.05, .1], 'metal': 0, 'f0': .05, 'media': [.3, .02, .02]},
    'tela': {'tex': None, 'color': [1, 1, 1], 'rug': [.86, 1], 'metal': 0, 'f0': .03, 'macro': .06, 'media': [.5, .5, .5]},
    'pluma': {'tex': None, 'color': [1, 1, 1], 'rug': [.55, .75], 'metal': 0, 'f0': .035, 'media': [.3, .3, .3]},
    'lamina-mate': {'tex': None, 'color': [1, 1, 1], 'rug': [.5, .65], 'metal': 0, 'f0': .04, 'media': [.4, .4, .4]},
    'lamina-brillo': {'tex': None, 'color': [1, 1, 1], 'rug': [.1, .16], 'metal': 0, 'f0': .05, 'media': [.4, .4, .4]},
    'lamina-luz': {'tex': None, 'color': [1, 1, 1], 'rug': [.3, .4], 'metal': 0, 'f0': .04, 'emite': 1.0, 'media': [.5, .5, .5]},
}
# nombre corto → (material, color sRGB que lo tiñe)
PALETA = {
    'pintura': ('carroceria', 0xe9e9e6), 'negro': ('negro', None), 'plastico': ('plastico', 0x2a2b2d), 'plastico-gris': ('plastico', 0x6e7174),
    'plastico-claro': ('plastico', 0xc9cac8), 'negro-brillo': ('plastico-brillo', 0x101113), 'blanco-brillo': ('plastico-brillo', 0xe8e9e8),
    'goma': ('caucho', None), 'cromo': ('cromo', None), 'llanta': ('aluminio', None), 'disco': ('acero-inox', 0xb0aaa2),
    'cristal': ('vidrio-tintado', None), 'cristal-claro': ('vidrio', None), 'piloto': ('vidrio-piloto', 0xa40d10), 'ambar': ('vidrio-piloto', 0xd8730a),
    'faro': ('lampara', None), 'bajo': ('plastico', 0x191a1b), 'tapizado': ('tela', 0x35373b), 'salpicadero': ('plastico', 0x1e1f21),
    'inox': ('acero-inox', None), 'galvanizado': ('acero-pintado', 0xc6cacc), 'acero': ('acero-pintado', None), 'negro-hierro': ('fundicion', None),
    'fundicion': ('fundicion', None), 'aluminio': ('aluminio', None), 'laton': ('bronce', 0xffe0a0), 'bronce': ('bronce', None),
    'lamina': ('lamina-mate', None), 'lamina-brillo': ('lamina-brillo', None), 'lamina-luz': ('lamina-luz', None), 'lamina-tela': ('tela', None),
    'lamina-pluma': ('pluma', None), 'pata': ('plastico', 0xb0616a), 'cuerno': ('plastico-brillo', 0x3a3a3c),
}
CATALOGO = json.load(open(os.path.join(AQUI, '../materiales.json'), encoding='utf-8'))
ALCANCE_AO = 1.6


def ficha_material(n):
    return PROPIOS.get(n) or CATALOGO[n]


def resolver(t, variante=None):
    """(material del catálogo, tinte lineal o None) de un trozo."""
    mat, color = PALETA.get(t.mat, (t.mat, None))
    if t.tinte is not None:
        color = t.tinte
    if variante and t.clave in variante.get('colores', {}):
        color = variante['colores'][t.clave]
        if isinstance(color, (tuple, list)):           # (material, color)
            mat, color = color
    return mat, None if color is None else [round(float(x), 5) for x in a_lineal(srgb(color))]


# ---------------------------------------------------------------------------
# Objeto del catálogo
# ---------------------------------------------------------------------------
class Objeto:
    """ide, nombre, construir(nivel) → Malla con nivel 0, 1 o 2."""

    def __init__(self, ide, nombre, construir, variantes=(), lod=(14, 45), metas=(14000, 2500, 300), piezas=None, anima=None,
                 pantallas=(), medidas=None, fuentes=(), notas='', tanda=1, vista=None, foto=None, lejano=None, sombra=True):
        self.ide, self.nombre, self.construir = ide, nombre, construir
        self.variantes = [dict(id=v['id'], nombre=v.get('nombre', v['id']), **{a: b for a, b in v.items() if a not in ('id', 'nombre')}) for v in variantes]
        self.lod, self.metas, self.piezas, self.anima = lod, metas, piezas, anima
        self.pantallas, self.medidas, self.fuentes, self.notas = list(pantallas), medidas, list(fuentes), notas
        self.vista, self.foto, self.tanda = vista or {}, foto, tanda
        self._m = {}

    def malla(self, n):
        if n not in self._m:
            m = self.construir(n)
            if m.triangulos > self.metas[n]:
                antes = m.triangulos
                m = reducir_malla(m, self.metas[n])
                print('   %s nivel %d: %d → %d triángulos' % (self.ide, n, antes, m.triangulos))
            self._m[n] = m
        return self._m[n]


def _cielo(m, rayos, alcance):
    """Oclusión de todos los trozos de una malla, con el suelo debajo."""
    tri = [t.P[t.F] for t in m.trozos if not PALETA.get(t.mat, (t.mat,))[0].startswith('vidrio') or 'piloto' in t.mat]
    lo, hi = m.caja_limite()
    s = np.array([[lo[0] - 3, -.004, lo[2] - 3], [lo[0] - 3, -.004, hi[2] + 3], [hi[0] + 3, -.004, hi[2] + 3], [hi[0] + 3, -.004, lo[2] - 3]])
    tri += [s[[0, 1, 2]][None], s[[0, 2, 3]][None]]
    tr = Trazador(np.concatenate(tri))
    sal = []
    for t in m.trozos:
        if t.sin_ao:
            sal.append(np.ones(len(t.P)))
        else:
            sal.append(oclusion(t.P, _unit(t.N), tr, rayos, alcance))
    return sal


def _morton(P, F):
    ce = P[F].mean(1)
    k = np.round((ce - ce.min(0)) / max(1e-9, np.ptp(ce, axis=0).max()) * 1023).astype(np.int64)

    def abre(v):
        v = (v | (v << 16)) & 0x030000FF
        v = (v | (v << 8)) & 0x0300F00F
        v = (v | (v << 4)) & 0x030C30C3
        return (v | (v << 2)) & 0x09249249
    return np.argsort(abre(k[:, 0]) | (abre(k[:, 1]) << 1) | (abre(k[:, 2]) << 2), kind='stable')


def lotes(o, n):
    """Funde los trozos de un nivel en lotes: una llamada de dibujo cada uno.
    Devuelve [dict(P, N, U, C, F, trozo)]."""
    m = o.malla(n)
    ao = _cielo(m, (72, 40, 24)[n], ALCANCE_AO)
    g = {}
    for t, a in zip(m.trozos, ao):
        k = (t.mat, t.tinte, t.clave, t.celda, None if t.solo is None else tuple(sorted(t.solo)), t.pieza)
        g.setdefault(k, []).append((t, a))
    sal = []
    for k, l in g.items():
        mat = PALETA.get(k[0], (k[0],))[0]
        d = ficha_material(mat)
        lam = k[0].startswith('lamina')
        con_uv = lam or bool(d.get('tex')) or bool(d.get('losa'))
        P, N, U, C, F, b = [], [], [], [], [], 0
        for t, a in l:
            P.append(t.P), N.append(_unit(t.N)), F.append(t.F + b)
            b += len(t.P)
            if con_uv:
                U.append(t.uv if t.uv is not None else uv_caja(t.P, t.N, d.get('veta') == 'v'))
            c = np.ones((len(t.P), 4))
            c[:, 3] = .12 + .88 * np.clip(a * 1.05, 0, 1) ** 1.15
            if t.sucio is not None:
                c[:, :3] = np.clip(t.sucio(t.P, t.N), 0, 1)
            C.append(c)
        P, N, C, F = (np.concatenate(v) for v in (P, N, C, F))
        U = np.concatenate(U) if con_uv else None
        q = [np.round(P * 8000), np.round(N * 120), np.round(C * 255)]
        if U is not None:
            q.append(np.round(U * (65535 if lam else 4000)))
        _, pr, inv = np.unique(np.concatenate(q, 1).astype(np.int64), axis=0, return_index=True, return_inverse=True)
        F = inv.ravel()[F]
        P, N, C, U = P[pr], N[pr], C[pr], None if U is None else U[pr]
        F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
        if not len(F):
            continue
        F = F[_morton(P, F)]
        u, prim = np.unique(F.ravel(), return_index=True)
        orden = u[np.argsort(prim)]
        nuevo = np.zeros(len(P), int)
        nuevo[orden] = np.arange(len(orden))
        sal.append(dict(P=P[orden], N=N[orden], C=C[orden], U=None if U is None else U[orden], F=nuevo[F], trozo=l[0][0], lamina=lam, n=n))
    return sal


def uv_caja(P, N, veta_v=False):
    """Proyección de caja en metros según la normal dominante."""
    e = np.argmax(np.abs(N), 1)
    uv = np.where((e == 0)[:, None], P[:, [2, 1]], np.where((e == 1)[:, None], P[:, [0, 2]], P[:, [0, 1]]))
    return uv


# ---------------------------------------------------------------------------
# .bin (TFE1)
# ---------------------------------------------------------------------------
def codificar(o, celdas=None, extra=None):
    """celdas: {nombre: {variante: (du, dv)}} desplazamiento de la lámina por variante."""
    datos, pos = [], 0

    def mete(a):
        nonlocal pos
        b = np.ascontiguousarray(a).tobytes()
        b += b'\0' * (-len(b) % 4)
        en = pos
        datos.append(b)
        pos += len(b)
        return en
    mallas, tris, usados, llamadas = [], [0, 0, 0], set(), [0, 0, 0]
    todas = [None] if not o.variantes else list(range(len(o.variantes)))
    for n in (0, 1, 2):
        for g in lotes(o, n):
            P, N, C, U, F, t = (g[k] for k in ('P', 'N', 'C', 'U', 'F', 'trozo'))
            lo, hi = P.min(0), P.max(0)
            esc = np.maximum((hi - lo) / 65535, 1e-7)
            q = np.zeros((len(P), 4), np.int16)
            q[:, :3] = np.clip(np.round((P - lo) / esc) - 32768, -32768, 32767)
            org = lo + 32768 * esc
            nn = np.zeros((len(P), 4), np.int8)
            nn[:, :3] = np.round(N * 127)
            e = dict(vertices=len(P), indices=F.size, caja=[round(float(v), 4) for v in (*lo, *hi)],
                     pos=dict(en=mete(q), escala=[float('%.8g' % v) for v in esc], origen=[float('%.7g' % v) for v in org]),
                     nor=dict(en=mete(nn)), col=dict(en=mete(np.round(C * 255).astype(np.uint8))))
            if U is not None:
                ul, uh = U.min(0), U.max(0)
                ue = np.maximum((uh - ul) / 65535, 1e-9)
                e['uv0'] = dict(en=mete(np.round((U - ul) / ue).clip(0, 65535).astype(np.uint16)), escala=[float('%.8g' % v) for v in ue],
                                origen=[float('%.8g' % v) for v in ul])
            tipo = np.uint16 if len(P) < 65536 else np.uint32
            e['idx'] = dict(en=mete(F.ravel().astype(tipo)), tipo='u16' if tipo is np.uint16 else 'u32')
            tris[n] += len(F)
            # variantes: mismas mallas en memoria, cambia tinte o recorte de lámina
            cambia = o.variantes and (t.solo is not None or t.celda is not None or
                                      (t.clave and any(t.clave in v.get('colores', {}) for v in o.variantes)))
            llamadas[n] += 1
            for v in (todas if cambia else [None]):
                if v is not None and t.solo is not None and v not in t.solo and o.variantes[v]['id'] not in t.solo:
                    continue
                mat, tin = resolver(t, None if v is None else o.variantes[v])
                usados.add(mat)
                x = dict(nombre='%s-%d%s' % (t.mat, n, '' if v is None else '-' + o.variantes[v]['id']), nivel='0', parte='services', material=mat,
                         lamina=-1, detalle=n, lod=n, variante=v, pieza=t.pieza, **e)
                if tin:
                    x['tinte'] = tin
                if g['lamina']:
                    x['textura'] = 'exterior'
                    if t.celda and celdas and v is not None:
                        du, dv = celdas[t.celda][o.variantes[v]['id']]
                        x['uv0'] = dict(e['uv0'], origen=[e['uv0']['origen'][0] + du, e['uv0']['origen'][1] + dv])
                if ficha_material(mat).get('clase') == 'vidrio':
                    x['sombra'] = False
                mallas.append(x)
    cab = dict(version=1, id=o.ide, nombre=o.nombre, lod=list(o.lod), mallas=mallas,
               variantes=[{k: v for k, v in d.items() if k in ('id', 'nombre', 'desde', 'hasta')} for d in o.variantes],
               materiales={k: PROPIOS[k] for k in sorted(usados) if k in PROPIOS})
    if o.piezas:
        cab['piezas'] = o.piezas
    if o.anima:
        cab['anima'] = o.anima
    if o.piezas or o.anima:
        cab['moviles'] = [dict(tipo=(o.anima or {}).get('tipo', 'pieza'), piezas=o.piezas or {}, **{k: v for k, v in (o.anima or {}).items() if k != 'tipo'})]
    cab.update(extra or {})
    j = json.dumps(cab, ensure_ascii=False, separators=(',', ':')).encode()
    j += b' ' * (-len(j) % 4)
    b = gzip.compress(b'TFE1' + struct.pack('<I', len(j)) + j + b''.join(datos), 9, mtime=0)
    return b, tris, llamadas


def leer(ruta):
    b = gzip.decompress(open(ruta, 'rb').read())
    assert b[:4] == b'TFE1'
    n = struct.unpack('<I', b[4:8])[0]
    return json.loads(b[8:8 + n]), b[8 + n:]


def abrir_malla(d, e):
    """P, N, U, C, F de una entrada de la cabecera."""
    nv = e['vertices']
    P = np.frombuffer(d, np.int16, nv * 4, e['pos']['en']).reshape(-1, 4)[:, :3] * np.array(e['pos']['escala']) + e['pos']['origen']
    N = np.frombuffer(d, np.int8, nv * 4, e['nor']['en']).reshape(-1, 4)[:, :3] / 127.
    C = np.frombuffer(d, np.uint8, nv * 4, e['col']['en']).reshape(-1, 4) / 255.
    U = None
    if 'uv0' in e:
        U = np.frombuffer(d, np.uint16, nv * 2, e['uv0']['en']).reshape(-1, 2) * np.array(e['uv0']['escala']) + e['uv0']['origen']
    F = np.frombuffer(d, np.uint16 if e['idx']['tipo'] == 'u16' else np.uint32, e['indices'], e['idx']['en']).reshape(-1, 3).astype(int)
    return P, N, U, C, F
