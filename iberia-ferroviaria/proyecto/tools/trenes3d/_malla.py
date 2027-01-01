"""Núcleo del taller: mallas en numpy con normales exactas y primitivas.

Ejes del juego en metros: x a la derecha de la marcha, y hacia arriba desde la
cabeza del carril, z desde el morro hacia la cola. Caras en sentido antihorario
vistas desde fuera.
"""
import math
import numpy as np
import shapely
from shapely.geometry import Polygon
from scipy import sparse

# ---------------------------------------------------------------------------
# Materiales. Cada nombre fija color, rugosidad y metalicidad. Al exportar se
# agrupan por «clase» (una clase = una llamada de dibujo por vehículo) y el
# color va en el vértice, multiplicado por la oclusión.
# «carroceria» y «tapizado» toman el color de la lámina de librea: el primero
# por su zona UV; con dos puntos se pide una celda de la paleta, por ejemplo
# «carroceria:techo» o «tapizado:asiento».
# ---------------------------------------------------------------------------
CLASES = {
    'carroceria':   dict(rugosidad=.24, metal=.0, textura=True),
    'tapizado':     dict(rugosidad=.86, metal=.0, textura=True),
    'mate':         dict(rugosidad=.88, metal=.0),
    'satinado':     dict(rugosidad=.50, metal=.25),
    'metal':        dict(rugosidad=.36, metal=.92),
    'vidrio':       dict(rugosidad=.05, metal=.0, opacidad=.62, transparente=True),
    'vidrio_claro': dict(rugosidad=.04, metal=.0, opacidad=.22, transparente=True),
    'faro':         dict(rugosidad=.2, metal=.0, emision=(1., .93, .8)),
    'piloto':       dict(rugosidad=.3, metal=.0, emision=(1., .05, .03)),
    'interior_luz': dict(rugosidad=.6, metal=.0, emision=(1., .9, .74)),
    'luz_puerta':   dict(rugosidad=.4, metal=.0, emision=(.25, 1., .5)),
}
MATERIALES = {
    # nombre: (clase, color sRGB)
    'carroceria': ('carroceria', 0xffffff), 'tapizado': ('tapizado', 0xffffff),
    'goma': ('mate', 0x141518), 'negro': ('mate', 0x0a0b0d), 'bajo': ('mate', 0x2b2d30),
    'fuelle': ('mate', 0x1c1d20), 'cable': ('mate', 0x17181a), 'cable_rojo': ('mate', 0xb8391c),
    'polvo': ('mate', 0x4a443c), 'mascara': ('carroceria', 0xffffff), 'aislador': ('satinado', 0x6b2c22),
    'aislador_gris': ('satinado', 0x9a9ea2), 'antideslizante': ('mate', 0x35373a),
    'gris_equipo': ('satinado', 0x8d9296), 'gris_bogie': ('satinado', 0x5c6266),
    'gris_cabina': ('satinado', 0x7d8286), 'pantalla_cabina': ('mate', 0x123a5c),
    'gris_oscuro': ('satinado', 0x33373b), 'gris_claro': ('satinado', 0xb9bcbe),
    'amarillo': ('satinado', 0xe8b50e), 'blanco': ('satinado', 0xeceae4), 'rojo': ('satinado', 0xb3201b),
    'negro_brillo': ('carroceria', 0xffffff), 'boton_verde': ('satinado', 0x2f9e58),
    'acero': ('metal', 0x8b8f92), 'acero_oscuro': ('metal', 0x54585b), 'aluminio': ('metal', 0xc3c6c8),
    'rueda': ('metal', 0x7d7a76), 'rodadura': ('metal', 0xc9c8c6), 'oxido': ('mate', 0x5d4a3e),
    'laton': ('metal', 0xc9b27c), 'cobre': ('metal', 0xb5713f), 'grafito': ('mate', 0x26272a), 'cromo': ('metal', 0xe2e4e6),
    'vidrio': ('vidrio', 0x0d1318), 'vidrio_oscuro': ('vidrio', 0x06090c),
    'vidrio_claro': ('vidrio_claro', 0xcfd8dc),
    'faro': ('faro', 0xfff4dc), 'piloto': ('piloto', 0x8a1512),
    'interior_luz': ('interior_luz', 0xf6ecd8), 'luz_puerta': ('luz_puerta', 0x3fae6a),
}


def material(nombre, clase, color):
    """Registra un material propio de una serie (sin repetir nombres)."""
    MATERIALES[nombre] = (clase, color)
    return nombre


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
    """Un lote de triángulos con el mismo material."""
    __slots__ = ('P', 'N', 'F', 'mat', 'uv', 'interior', 'tinte', 'sin_ao', 'calca')

    def __init__(self, P, N, F, mat, uv=None, interior=False, tinte=None, sin_ao=False, calca=False):
        self.P, self.N, self.F = np.asarray(P, float), np.asarray(N, float), np.asarray(F, int)
        self.mat, self.uv, self.interior, self.tinte, self.sin_ao = mat, uv, interior, tinte, sin_ao
        self.calca = calca        # vinilo pegado a la chapa: ni le hace sombra ni la oculta

    def copia(self):
        return Trozo(self.P.copy(), self.N.copy(), self.F.copy(), self.mat,
                     None if self.uv is None else self.uv.copy(), self.interior, self.tinte, self.sin_ao, self.calca)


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
            P0 = P
            P, N, F = suavizar(P, F, angulo)
            if uv is not None:          # al suavizar cambian de orden: la textura sigue a su vértice
                uv = np.asarray(uv)[np.argmin(((P[:, None] - P0[None]) ** 2).sum(2), 1)]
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

    def tubo(self, puntos, r, mat, n=6, blando=0, tapas=True, cerrado=False, **k):
        """Tubo de sección circular a lo largo de una poligonal, con ingletes.
        blando = n convierte la poligonal en curva (cables y latiguillos)."""
        Q = np.asarray(puntos, float)
        if blando and len(Q) > 2:
            from scipy.interpolate import CubicSpline
            s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1) ** .5)]
            Q = CubicSpline(s, Q)(np.concatenate([np.linspace(a, b, blando, endpoint=False) for a, b in zip(s[:-1], s[1:])] + [s[-1:]]))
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
