"""Casco del vehículo: superficie paramétrica S(u, t) y corte exacto de huecos.

La mitad derecha (x ≥ 0) es una función continua: `u` recorre el vehículo desde
la punta y `t` recorre la sección desde el eje por abajo (t = 0) hasta el eje
del techo (t = 1). Los huecos (ventanas, puertas, faros, juntas…) se dibujan en
una proyección (lateral, frontal o superior), se llevan al espacio (u, t) y se
cortan con una triangulación de Delaunay con restricciones. No hay booleanos: el
borde del hueco, la goma y el vidrio comparten los mismos puntos, y las normales
salen de la superficie, no de los triángulos, así que el reflejo no se arruga.
"""
import math
import numpy as np
from scipy.interpolate import PchipInterpolator, splev, splrep
from scipy.spatial import cKDTree
from shapely.geometry import Polygon, box
import shapely
from _malla import Malla, Trozo, _unit, radios, suavizar, triangular
import atlas as _atlas


# ---------------------------------------------------------------------------
# Secciones y curvas
# ---------------------------------------------------------------------------
class Seccion:
    """Sección transversal real, en metros, del eje inferior al eje del techo.
    puntos = [(x, y), (x, y, radio), …] con x ≥ 0. Sin radio, arista viva."""

    def __init__(self, puntos):
        p = [(a[0], a[1], a[2] if len(a) > 2 else 0.) for a in puntos]
        self.vertices = p
        self.seg = []            # (tipo, s0, largo, datos)
        ini = np.array(p[0][:2], float)
        s = 0.
        vivas = []
        for i in range(1, len(p)):
            fin = np.array(p[i][:2], float)
            r = p[i][2]
            arco = None
            if r > 1e-6 and i < len(p) - 1:
                sig = np.array(p[i + 1][:2], float)
                d0, d1 = _unit(ini - fin), _unit(sig - fin)
                co = float(np.clip(d0 @ d1, -1, 1))
                if co > -.99999:
                    med = math.acos(co) / 2
                    l = min(r / math.tan(med), .999 * np.linalg.norm(ini - fin), .4999 * np.linalg.norm(sig - fin)
                            if i + 1 < len(p) - 1 and p[i + 1][2] > 0 else .999 * np.linalg.norm(sig - fin))
                    r = l * math.tan(med)
                    c = fin + _unit(d0 + d1) * (r / math.sin(med))
                    a, b = fin + d0 * l, fin + d1 * l
                    t0 = math.atan2(*(a - c)[::-1])
                    dt = (math.atan2(*(b - c)[::-1]) - t0 + math.pi) % (2 * math.pi) - math.pi
                    arco = (c, r, t0, dt, b)
                    fin = a
            L = np.linalg.norm(fin - ini)
            if L > 1e-7:
                self.seg.append(('l', s, L, (ini, fin)))
                s += L
            if arco:
                c, r, t0, dt, b = arco
                self.seg.append(('a', s, r * abs(dt), (c, r, t0, dt)))
                s += r * abs(dt)
                fin = b
            elif i < len(p) - 1:
                vivas.append(s)
            ini = fin
        self.perimetro = s
        self.vivas = [v / s for v in vivas]

    def __call__(self, t):
        t = np.asarray(t, float)
        s = np.clip(t, 0, 1) * self.perimetro
        sal = np.zeros(t.shape + (2,))
        k = np.clip(np.searchsorted([g[1] for g in self.seg], s, side='right') - 1, 0, len(self.seg) - 1)
        for i, (tipo, s0, L, d) in enumerate(self.seg):
            m = k == i
            if not m.any():
                continue
            f = np.clip((s[m] - s0) / L, 0, 1)
            if tipo == 'l':
                sal[m] = d[0] + (d[1] - d[0]) * f[:, None]
            else:
                c, r, t0, dt = d
                a = t0 + dt * f
                sal[m] = c + r * np.stack([np.cos(a), np.sin(a)], -1)
        return sal

    def t_de_y(self, y):
        """t del costado a la altura y (rama lateral)."""
        t = np.linspace(0, 1, 4001)
        q = self(t)
        i = np.argmax(q[:, 1] > q[0, 1] + 1e-6)
        yy = np.maximum.accumulate(q[i:, 1]) + np.arange(len(t) - i) * 1e-12
        return np.interp(y, yy, t[i:])


class Curva:
    """Línea medida v(z) alisada: pasa a menos de `tol` metros de los puntos.
    En raiz=True se ajusta en √z, de modo que la punta queda redonda."""

    def __init__(self, puntos, fin=None, tol=.004, raiz=True):
        p = sorted((float(a), float(b)) for a, b in puntos)
        z, v = np.array(p).T
        self.z1 = float(fin[0]) if fin else z[-1]
        self.v1 = float(fin[1]) if fin else v[-1]
        self.raiz = raiz
        m = z < self.z1 - 1e-6
        z, v = z[m], v[m]
        ez = self.z1 + np.arange(0, 5) * .12 * self.z1
        z, v = np.r_[z, ez], np.r_[v, np.full(5, self.v1)]
        w = np.full(len(z), 1. / tol)
        w[0] *= 12
        w[-5:] *= 6
        self.f = splrep(self._q(z), v, w=w, k=3, s=len(z) * .9)
        # Una cúbica suavizada puede salirse de los límites entre dos cotas
        # distantes, incluso invertir techo y cintura. En tal caso, Hermite
        # monótona conserva las cotas y la continuidad de las tangentes.
        t = self._q(z)
        q = np.linspace(t[:-1],t[1:],33)
        r = np.asarray(splev(q,self.f))
        margen = max(3*tol,.009)
        fuera = np.any(r<np.minimum(v[1:],v[:-1])-margen) or np.any(r>np.maximum(v[1:],v[:-1])+margen)
        self.hermite = PchipInterpolator(t,v) if fuera else None

    def _q(self, z):
        return np.sqrt(np.maximum(z, 0)) if self.raiz else np.asarray(z, float)

    def __call__(self, z):
        z = np.asarray(z, float)
        t = self._q(np.minimum(z, self.z1 * 1.3))
        v = self.hermite(t) if self.hermite is not None else splev(t,self.f)
        k = np.clip((z / self.z1 - .88) / .12, 0, 1)
        k = k * k * k * (k * (k * 6 - 15) + 10)
        return v * (1 - k) + self.v1 * k


def _cuarto(n, phi):
    """Superelipse de exponente n en polares normalizadas."""
    c, s = np.abs(np.cos(phi)), np.abs(np.sin(phi))
    return (c ** n + s ** n) ** (-1. / n)


class Recto:
    """Vehículo sin cabina (remolque) o caja constante."""
    largo = 0.
    u_vivas = ()

    def preparar(self, casco):
        self.c = casco

    def limites(self):
        return 0., self.c.largo

    def punto(self, u, t):
        q = self.c.seccion(t)
        return np.stack([q[..., 0], q[..., 1], np.broadcast_to(u, q.shape[:-1])], -1)

    def u_de_z(self, z):
        return z

    def muestras(self):
        r = np.array([0, .01, .02, .04, .07, .1])
        return np.r_[r[:-1], np.linspace(.1, self.c.largo - .1, 120), self.c.largo - r[-2::-1]]


class Morro(Recto):
    """Morro aerodinámico por líneas medidas, como el plano de formas de un
    fuselaje:
      techo   [(z, y)]  línea superior en el eje (alzado lateral)
      bajo    [(z, y)]  línea inferior en el eje
      planta  [(z, x)]  semiancho máximo (vista superior)
      cintura [(z, y)]  altura a la que está ese ancho máximo
      formas  [(z, n_sup, n_inf)] o [(z, Seccion)]: forma de la sección en cada
              estación; n = 2 elipse, 2,5–4 cada vez más cuadrada. En z = largo
              manda la sección de la caja.
    La punta es z = 0. Todas las líneas empalman con la caja en z = largo."""

    def __init__(self, largo, techo, bajo, planta, cintura=None, formas=((0, 2.1, 2.1),), tol=.004,
                 tol_planta=None):
        self.largo = float(largo)
        self.d = dict(techo=techo, bajo=bajo, planta=planta, cintura=cintura)
        self.formas, self.tol, self.tol_planta = list(formas), tol, tol_planta or tol

    def preparar(self, casco):
        self.c = casco
        s, L = casco.seccion, self.largo
        tt = np.linspace(0, 1, 2001)
        q = s(tt)
        self.w = q[:, 0].max()
        ancho = q[q[:, 0] > self.w - .0015]
        self.ya = float((ancho[:, 1].min() + ancho[:, 1].max()) / 2)
        self.yt, self.yb = q[-1, 1], q[0, 1]
        self.techo = Curva(self.d['techo'], (L, self.yt), self.tol)
        self.bajo = Curva(self.d['bajo'], (L, self.yb), self.tol)
        self.planta = Curva(self.d['planta'], (L, self.w), self.tol_planta)
        y0 = float(self.techo(0.))
        self.punta = y0
        cin = self.d['cintura'] or [(0, y0), (L * .5, y0 + (self.ya - y0) * .75)]
        self.cintura = Curva(cin, (L, self.ya), .02)
        estaciones = np.linspace(0, L, 240)[1:]
        if np.any((self.cintura(estaciones) < self.bajo(estaciones)-.002) |
                  (self.cintura(estaciones) > self.techo(estaciones)+.002)):
            raise ValueError('Perfil de morro incoherente: la cintura sale del casco')
        # polares normalizadas de la caja
        def polares(sec, tt):
            q = sec(tt)
            w = q[:, 0].max()
            an = q[q[:, 0] > w - .0015]
            ya = (an[:, 1].min() + an[:, 1].max()) / 2
            a = q[:, 0] / w
            b = np.where(q[:, 1] > ya, (q[:, 1] - ya) / (q[-1, 1] - ya), (q[:, 1] - ya) / (ya - q[0, 1]))
            return np.arctan2(b, a), np.hypot(a, b)
        self._t = tt
        self._phi, self._rho = polares(s, tt)
        self._phi[0], self._phi[-1] = -math.pi / 2, math.pi / 2
        zs, rs = [], []
        for f in sorted(self.formas, key=lambda f: f[0]):
            if isinstance(f[1], Seccion):
                ph, rh = polares(f[1], np.linspace(0, 1, 2001))
                o = np.argsort(ph)
                r = np.interp(self._phi, ph[o], rh[o])
            else:
                r = np.where(self._phi > 0, _cuarto(f[1], self._phi), _cuarto(f[2] if len(f) > 2 else f[1], self._phi))
            zs.append(f[0])
            rs.append(r)
        zs.append(L)
        rs.append(self._rho)
        if zs[0] > 0:
            zs.insert(0, 0)
            rs.insert(0, rs[0])
        self._zs = np.array(zs, float)
        self._f = PchipInterpolator(np.sqrt(self._zs), np.array(rs), axis=0)
        # la malla de formas se tabula y se interpola: rápido y suave
        self._qq = np.linspace(0, math.sqrt(L), 260)
        self._tab = self._f(self._qq)

    def limites(self):
        return 0., self.u_de_z(self.c.largo)

    def u_de_z(self, z):
        r = math.sqrt(self.largo)
        z = np.asarray(z, float)
        return np.where(z < self.largo, np.sqrt(np.maximum(z, 0)), r + (z - self.largo) / (2 * r))

    def z_de_u(self, u):
        r = math.sqrt(self.largo)
        return np.where(u < r, u * u, self.largo + 2 * r * (u - r))

    def punto(self, u, t):
        u, t = np.broadcast_arrays(np.asarray(u, float), np.asarray(t, float))
        z = self.z_de_u(u)
        q = self.c.seccion(t)
        m = z < self.largo - 1e-9
        if m.any():
            zm, tm = z[m], t[m]
            phi = np.interp(tm, self._t, self._phi)
            fi = np.clip(np.sqrt(zm) / self._qq[-1] * (len(self._qq) - 1), 0, len(self._qq) - 1.000001)
            i = fi.astype(int)
            fi = fi - i
            ft = tm * (len(self._t) - 1)
            j = np.minimum(ft.astype(int), len(self._t) - 2)
            ft = ft - j
            T = self._tab
            rho = (T[i, j] * (1 - fi) + T[i + 1, j] * fi) * (1 - ft) + (T[i, j + 1] * (1 - fi) + T[i + 1, j + 1] * fi) * ft
            w, ya = np.maximum(self.planta(zm), 0), self.cintura(zm)
            hs, hi = self.techo(zm) - ya, ya - self.bajo(zm)
            a, b = rho * np.cos(phi), rho * np.sin(phi)
            # mezcla exacta con la sección real al llegar a la caja
            q[m] = np.stack([w * a, ya + np.where(b > 0, hs, hi) * b], -1)
        return np.stack([q[..., 0], q[..., 1], z], -1)

    def muestras(self):
        r = math.sqrt(self.largo)
        a = np.linspace(0, r, 340)
        b = self.u_de_z(np.linspace(self.largo + .2, self.c.largo - .1, 80))
        return np.r_[a, b, self.u_de_z(self.c.largo - np.array([.07, .04, .02, .01, 0]))]


class MorroPlano(Recto):
    """Frente casi plano (cercanías antiguos, locomotoras, autobuses): una cara
    con perfil y curvatura propios, unida a la caja con un radio de arista.
      perfil  [(y, z)]  la cara en el eje, de abajo arriba (z hacia atrás)
      vuelta  [(x, dz)] cuánto retrocede la cara al alejarse del eje
      arista  radio del acuerdo cara–costado (número o [(y, r)])
      planta / techo / bajo  como en Morro, si la cabina se estrecha
      largo   dónde la caja recupera su sección constante"""

    def __init__(self, largo, perfil, vuelta=((0, 0), (1.5, .1)), arista=.12, planta=None, techo=None, bajo=None,
                 tol=.004, centro=None):
        self.largo = float(largo)
        self.perfil, self.vuelta, self.arista = perfil, vuelta, arista
        self.lineas = dict(planta=planta, techo=techo, bajo=bajo)
        self.tol, self.centro = tol, centro

    def preparar(self, casco):
        self.c = casco
        q = casco.seccion(np.linspace(0, 1, 2001))
        self.w, self.yb, self.yt = q[:, 0].max(), q[0, 1], q[-1, 1]
        self.yc = self.centro or (self.yb + self.yt) / 2
        p = np.array(sorted(self.perfil), float)
        self._perfil = PchipInterpolator(p[:, 0], p[:, 1]) if len(p) > 2 else (lambda y: np.interp(y, p[:, 0], p[:, 1]))
        self._lim = p[0, 0], p[-1, 0]
        v = np.array(sorted(self.vuelta), float)
        # par en x y con tangente nula en el eje
        vv = np.vstack([v[1:][::-1] * (-1, 1), v])
        self._vuelta = PchipInterpolator(vv[:, 0], vv[:, 1])
        self._xmax = v[-1, 0]
        fin = dict(planta=self.w, techo=self.yt, bajo=self.yb)
        self._lin = {k: Curva(l, (self.largo, fin[k]), self.tol, raiz=False) if l else None
                     for k, l in self.lineas.items()}
        a = self.arista
        self._r = (lambda y: np.full(np.shape(y), float(a))) if np.isscalar(a) else \
            (lambda y, a=np.array(sorted(a), float): np.interp(y, a[:, 0], a[:, 1]))

    def limites(self):
        return -1., self.c.largo

    def u_de_z(self, z):
        return z

    def cara(self, x, y):
        y2 = np.clip(y, *self._lim)
        return self._perfil(y2) + self._vuelta(np.clip(np.abs(x), 0, self._xmax))

    def _anillo(self, z, t):
        q = self.c.seccion(t).copy()
        l = self._lin
        if l['planta'] is not None:
            q[..., 0] *= l['planta'](z) / self.w
        yt = l['techo'](z) if l['techo'] is not None else self.yt
        yb = l['bajo'](z) if l['bajo'] is not None else self.yb
        f = (q[..., 1] - self.yb) / (self.yt - self.yb)
        q[..., 1] = yb + (yt - yb) * f
        return q

    def _inicio(self, t):
        z = np.full(t.shape, .3)
        # Sin estrechamiento la sección no depende de la longitud.
        for _ in range(7 if any(self._lin.values()) else 1):
            q = self._anillo(z, t)
            r = self._r(q[..., 1])
            z = self.cara(q[..., 0], q[..., 1]) + r
        return z, r

    def punto(self, u, t):
        u, t = np.broadcast_arrays(np.asarray(u, float), np.asarray(t, float))
        zi, r = self._inicio(t)
        z = np.where(u >= 0, u + zi * np.maximum(0, 1 - u / self.largo), zi)
        q = self._anillo(z, t)
        s = np.clip(1 + u, 0, 1)
        d2 = q - np.array([0, self.yc])
        esc = np.where(u < 0, s, 1.)[..., None]
        p = np.array([0, self.yc]) + d2 * esc
        dist = np.linalg.norm(d2, axis=-1) * (1 - s)
        r = np.maximum(r, 1e-4)
        ac = np.where(dist < r, r - np.sqrt(np.maximum(0, r * r - (r - np.minimum(dist, r)) ** 2)), 0)
        zc = self.cara(p[..., 0], p[..., 1]) + ac
        return np.stack([p[..., 0], p[..., 1], np.where(u < 0, zc, z)], -1)

    def muestras(self):
        a = -np.r_[np.linspace(1, .12, 60), np.linspace(.118, .0015, 70) ** 1]
        b = np.r_[np.linspace(0, self.largo, 60), np.linspace(self.largo + .1, self.c.largo - .1, 80)]
        return np.r_[a, b, self.c.largo - np.array([.07, .04, .02, .01, 0])]


# ---------------------------------------------------------------------------
class Region:
    """Zona cortada en la piel. `poli` en espacio (u, t)."""

    def __init__(self, nombre, poli, material, hundido=0., canto='negro', jamba=None, orden=5, vacio=False,
                 fondo=.05, sin_ao=False, tinte=None, capas=(), pieza=None, grosor=.045, enves='tapizado:pared'):
        self.nombre, self.poli, self.material, self.hundido = nombre, poli, material, hundido
        self.canto, self.jamba, self.orden, self.vacio, self.fondo = canto, jamba, orden, vacio, fondo
        self.sin_ao, self.tinte, self.capas = sin_ao, tinte, capas
        self.pieza, self.grosor, self.enves = pieza, grosor, enves      # hojas de puerta: malla aparte con canto y cara interior


TOL = {'cerca': (.0045, 12., 2.6), 'medio': (.02, 26., 9.), 'lejano': (.07, 60., 40.)}
TOL_BORDE = {'cerca': .0011, 'medio': .009, 'lejano': .05}


class Casco:
    def __init__(self, seccion, largo, morro=None, nivel='cerca', remate=(.03, .03), hundido_testero=0.):
        self.seccion = seccion if isinstance(seccion, Seccion) else Seccion(seccion)
        self.largo, self.nivel = float(largo), nivel
        self.morro = morro or Recto()
        self.remate = remate
        self.deformaciones = []
        self.morro.preparar(self)
        self.u0, self.u1 = self.morro.limites()
        self.regiones = {1: [], -1: []}
        self.sueltas = {}                    # {(pieza, lado): Malla} con las partes móviles
        self.lineas_t = []
        self._muestreo = None
        self._proyecciones = {}
        self.material = 'carroceria'
        self.t_fondo = None
        self.material_fondo = 'bajo'

    # --- superficie -------------------------------------------------------
    def S(self, u, t):
        P = self.morro.punto(np.clip(u, self.u0, self.u1), np.clip(t, 0, 1))
        for lado, r in ((0, self.remate[0]), (1, self.remate[1])):
            if r <= 0 or (lado == 0 and self.morro.largo > 0):
                continue
            z = P[..., 2]
            d = (z - (self.largo - r)) if lado else (r - z)
            m = d > 0
            if m.any():
                e = r - np.sqrt(np.maximum(0, r * r - np.minimum(d[m], r) ** 2))
                q = P[m]
                w = max(self.seccion(np.linspace(0, 1, 201))[:, 0].max(), .1)
                yc = 2.
                q[:, 0] -= e * np.clip(q[:, 0] / w * 1.15, 0, 1)
                q[:, 1] -= e * np.clip((q[:, 1] - yc) / 1.6, -1, 1)
                P[m] = q
        for f in self.deformaciones:
            P = f(P)
        return P

    def normal(self, u, t):
        hu, ht = (self.u1 - self.u0) * 1.5e-5, 6e-5
        u, t = np.broadcast_arrays(np.asarray(u, float), np.asarray(t, float))
        a, b = np.maximum(u - hu, self.u0), np.minimum(u + hu, self.u1)
        c, d = np.maximum(t - ht, 0), np.minimum(t + ht, 1)
        du = self.S(b, t) - self.S(a, t)
        dt = self.S(u, d) - self.S(u, c)
        n = np.cross(dt, du)
        l = np.linalg.norm(n, axis=-1, keepdims=True)
        n = n / np.where(l < 1e-20, 1, l)
        return n

    # --- proyecciones → (u, t) --------------------------------------------
    def _denso(self):
        if self._muestreo is None:
            uu = self.morro.muestras()
            tt = np.unique(np.r_[np.linspace(0, 1, 141), np.ravel([[v - 1e-4, v, v + 1e-4] for v in self.seccion.vivas])])
            tt = tt[(tt >= 0) & (tt <= 1)]
            U, T = np.meshgrid(uu, tt, indexing='ij')
            P = self.S(U, T)
            N = self.normal(np.clip(U, self.u0 + 1e-3, self.u1), np.clip(T, 1e-4, 1 - 1e-4))
            self._proyecciones.clear()
            self._muestreo = uu, tt, U, T, P, N
        return self._muestreo

    @staticmethod
    def _ejes(vista):
        """(a, b, dirección hacia el observador) de cada vista."""
        if isinstance(vista, tuple):
            return tuple(np.asarray(v, float) for v in vista)
        return {'lateral': (np.array([0, 0, 1.]), np.array([0, 1., 0]), np.array([1., 0, 0])),
                'frontal': (np.array([1., 0, 0]), np.array([0, 1., 0]), np.array([0, 0, -1.])),
                'trasera': (np.array([1., 0, 0]), np.array([0, 1., 0]), np.array([0, 0, 1.])),
                'superior': (np.array([0, 0, 1.]), np.array([1., 0, 0]), np.array([0, 1., 0]))}[vista]

    def a_uv(self, pts, vista='lateral'):
        """Puntos 2D de una vista → (u, t) de la superficie."""
        pts = np.asarray(pts, float).reshape(-1, 2)
        ea, eb, eo = self._ejes(vista)
        uu, tt, U, T, P, N = self._denso()
        # Faros, lamas, tornillos y pasamanos de la misma vista consultan
        # idéntica superficie. Se reconstruye el índice al cambiar la piel.
        clave = tuple(np.r_[ea, eb, eo])
        if clave not in self._proyecciones:
            ve = (N @ eo) > .02
            A = np.stack([P @ ea, P @ eb], -1)
            self._proyecciones[clave] = cKDTree(A[ve]), U[ve], T[ve]
        arbol, visible_u, visible_t = self._proyecciones[clave]
        _, k = arbol.query(pts)
        u, t = visible_u[k], visible_t[k]
        hu, ht = (self.u1 - self.u0) * 2e-5, 1e-4
        for _ in range(12):
            p = self.S(u, t)
            r = np.stack([p @ ea, p @ eb], -1) - pts
            if np.all(np.abs(r) < 1e-10):
                break
            u2, t2 = np.where(u + hu > self.u1, u - hu, u + hu), np.where(t + ht > 1, t - ht, t + ht)
            pu, pt = (self.S(u2, t) - p) / (u2 - u)[:, None], (self.S(u, t2) - p) / (t2 - t)[:, None]
            J = np.stack([np.stack([pu @ ea, pt @ ea], -1), np.stack([pu @ eb, pt @ eb], -1)], -2)
            det = J[:, 0, 0] * J[:, 1, 1] - J[:, 0, 1] * J[:, 1, 0]
            det = np.where(np.abs(det) < 1e-9, 1e-9, det)
            du = (J[:, 1, 1] * r[:, 0] - J[:, 0, 1] * r[:, 1]) / det
            dt = (-J[:, 1, 0] * r[:, 0] + J[:, 0, 0] * r[:, 1]) / det
            lim_u, lim_t = .04 * (self.u1 - self.u0), .05
            u = np.clip(u - np.clip(du, -lim_u, lim_u), self.u0, self.u1)
            t = np.clip(t - np.clip(dt, -lim_t, lim_t), 0, 1)
        return np.stack([u, t], -1)

    def en(self, a, b, vista='lateral', lado=1, fuera=0.):
        """Punto 3D y normal de la superficie bajo el punto (a, b) de la vista."""
        q = self.a_uv([(a, b)], vista)[0]
        n = self.normal(q[0], q[1])
        p = self.S(q[0], q[1]) + n * fuera
        s = np.array([lado, 1, 1.])
        return p * s, n * s

    def linea_sobre(self, pts, vista='lateral', lado=1, fuera=0., paso=.06):
        """Poligonal 3D pegada a la piel (limpiaparabrisas, cables, molduras)."""
        P = np.asarray(pts, float)
        Q = [P[0]]
        for a, b in zip(P[:-1], P[1:]):
            n = max(1, int(np.linalg.norm(b - a) / paso))
            Q += [a + (b - a) * k / n for k in range(1, n + 1)]
        q = self.a_uv(Q, vista)
        return (self.S(q[:, 0], q[:, 1]) + self.normal(q[:, 0], q[:, 1]) * fuera) * (lado, 1, 1)

    # --- polígonos de los huecos ------------------------------------------
    def poligono(self, contorno, vista='lateral'):
        """Contorno 2D de una vista → polígono denso en (u, t)."""
        if vista == 'uv':
            return self._densa_uv(np.asarray(contorno, float))
        C = np.asarray(contorno, float)
        ea, eb, eo = self._ejes(vista)
        ix = 0 if abs(ea[0]) > .5 else (1 if abs(eb[0]) > .5 else None)
        eje = None
        if ix is not None:
            pol = Polygon(C).buffer(0)
            M = 50.
            semi = box(0, -M, M, M) if ix == 0 else box(-M, 0, M, M)
            if pol.bounds[ix] < -1e-7:
                pol = pol.intersection(semi)
                if pol.geom_type != 'Polygon':
                    pol = max(pol.geoms, key=lambda g: g.area)
                C = np.array(pol.exterior.coords)[:-1]
            eje = ix
        # densificar
        Q, K = [], []
        for a, b in zip(C, np.roll(C, -1, 0)):
            n = max(1, int(np.ceil(np.linalg.norm(b - a) / .05)))
            sobre_eje = eje is not None and abs(a[eje]) < 1e-7 and abs(b[eje]) < 1e-7
            for k in range(n):
                Q.append(a + (b - a) * k / n)
                K.append(sobre_eje or (eje is not None and abs(Q[-1][eje]) < 1e-7))
        Q, K = np.array(Q), np.array(K)
        if eje is not None:
            Q[K, eje] = 1e-5
        uv = self.a_uv(Q, vista)
        if K.any():
            uv[K, 1] = np.where(uv[K, 1] > .5, 1., 0.)
            # si el eje pasa por la punta, rodear el polo por u = u0
            i = 0
            while i < len(uv):
                j = (i + 1) % len(uv)
                if K[i] and K[j] and uv[i, 1] != uv[j, 1]:
                    ins = np.array([[self.u0, uv[i, 1]], [self.u0, uv[j, 1]]])
                    uv = np.insert(uv, i + 1, ins, axis=0)
                    K = np.insert(K, i + 1, [True, True])
                    i += 2
                i += 1
        return uv

    @staticmethod
    def _densa_uv(C, n=8):
        return np.concatenate([a + (b - a) * np.arange(n)[:, None] / n for a, b in zip(C, np.roll(C, -1, 0))])

    def encoger(self, uv, d):
        """Encoge (d > 0) un polígono (u, t) una distancia medida sobre la piel."""
        uv = np.asarray(uv, float)
        a = np.sum(uv[:, 0] * np.roll(uv[:, 1], -1) - np.roll(uv[:, 0], -1) * uv[:, 1])
        if a < 0:
            uv = uv[::-1]
        P = self.S(uv[:, 0], uv[:, 1])
        n = self.normal(np.clip(uv[:, 0], self.u0 + 1e-3, self.u1 - 1e-6), np.clip(uv[:, 1], 1e-4, 1 - 1e-4))
        e = np.roll(P, -1, 0) - P
        le = np.linalg.norm(e, axis=1)
        eje = (np.isin(uv[:, 1], (0., 1.)) & (np.roll(uv[:, 1], -1) == uv[:, 1])) | (le < 1e-9)
        e = _unit(e)
        nn = _unit(n + np.roll(n, -1, 0))
        # (u,t) antihorario: el interior queda a la izquierda; hacia fuera S_t×S_u
        m = np.cross(e, nn) * 1.
        m0 = np.roll(m, 1, 0)
        ej0 = np.roll(eje, 1)
        s = m + m0
        den = np.maximum(.35, 1 + (m * m0).sum(1))
        D = s / den[:, None] * d
        for i in np.nonzero(eje | ej0)[0]:
            if eje[i] and ej0[i]:
                D[i] = 0
            else:
                normal = m0[i] if eje[i] else m[i]
                a = e[i] if eje[i] else -np.roll(e, 1, 0)[i]
                k = max(.35, abs(a @ normal))
                D[i] = a * (d / k) * (1 if a @ normal > 0 else -1)
        hu, ht = (self.u1 - self.u0) * 2e-5, 1e-4
        u, t = uv.T
        u2, t2 = np.where(u + hu > self.u1, u - hu, u + hu), np.where(t + ht > 1, t - ht, t + ht)
        pu, pt = (self.S(u2, t) - P) / (u2 - u)[:, None], (self.S(u, t2) - P) / (t2 - t)[:, None]
        A, B, C = (pu * pu).sum(1), (pu * pt).sum(1), (pt * pt).sum(1)
        x, y = (pu * D).sum(1), (pt * D).sum(1)
        det = np.maximum(A * C - B * B, 1e-12)
        q = np.stack([np.clip(u + (C * x - B * y) / det, self.u0, self.u1),
                      np.clip(t + (A * y - B * x) / det, 0, 1)], 1)
        q[eje | ej0, 1] = uv[eje | ej0, 1]
        # limpiar cruces en espacio normalizado
        esc = np.array([1 / (self.u1 - self.u0), 1.])
        pol = Polygon(q * esc)
        if not pol.is_valid:
            pol = pol.buffer(0)
            if pol.geom_type != 'Polygon':
                pol = max(pol.geoms, key=lambda g: g.area)
            q = np.array(pol.exterior.coords)[:-1] / esc
        return q

    # --- operaciones de corte ---------------------------------------------
    def region(self, nombre, uv, material, lados='ambos', **k):
        """Añade una región ya expresada en (u, t). La última manda (o la de
        mayor `orden`)."""
        for s in {'ambos': (1, -1), 'derecho': (1,), 'izquierdo': (-1,)}[lados]:
            self.regiones[s].append(Region(nombre, uv, material, **k))

    def abrir(self, contorno, vista='lateral', material='vidrio', nombre='hueco', lados='ambos', encoge=0., **k):
        uv = self.poligono(contorno, vista)
        if encoge:
            uv = self.encoger(uv, encoge)
        self.region(nombre, uv, material, lados, **k)
        return uv

    def ventana(self, contorno, vista='lateral', junta=.018, marco=0., hundido=.006, jamba=.075, vidrio='vidrio',
                mat_junta='goma', mat_marco='aluminio', lados='ambos', nombre='ventana', orden=6):
        """Ventana enrasada: marco opcional, goma y vidrio curvo como la piel."""
        uv = self.poligono(contorno, vista)
        cerca = self.nivel == 'cerca'
        if marco > 0 and cerca:
            self.region(nombre + ':marco', uv, mat_marco, lados, hundido=-.003, canto=mat_marco, orden=orden)
            uv = self.encoger(uv, marco)
        if junta > 0 and cerca:
            self.region(nombre + ':goma', uv, mat_junta, lados, hundido=.0025, canto='goma', orden=orden + .1)
            uv = self.encoger(uv, junta)
        self.region(nombre, uv, vidrio, lados, hundido=hundido if cerca else 0., canto='goma', orden=orden + .2,
                    jamba=(jamba, 'tapizado:pared') if (jamba and cerca) else None)
        return uv

    def junta(self, pts, vista='lateral', ancho=.008, hondo=.007, lados='ambos', material='negro', orden=2, cerrada=False):
        """Junta de paneles: ranura real siguiendo una línea. Solo de cerca."""
        if self.nivel != 'cerca':
            return
        P = np.asarray(pts, float)
        # Las puertas de servicio se anotan para que ningún rótulo las pise.
        t = np.ptp(P, 0)
        if vista == 'lateral' and cerrada and t[1] > 1.2 and t[0] < 1.8:
            self.__dict__.setdefault('cortes', []).append(dict(lados=lados, p=np.round(P, 3).tolist()))
        Q = [P[0]]
        for a, b in zip(P[:-1], P[1:]):
            n = max(1, int(np.ceil(np.linalg.norm(b - a) / .05)))
            Q += [a + (b - a) * k / n for k in range(1, n + 1)]
        Q = np.array(Q)
        ea, eb, _ = self._ejes(vista) if vista != 'uv' else (np.zeros(3),) * 3
        uv = Q if vista == 'uv' else self.a_uv(Q, vista)
        for ix, e in ((0, ea), (1, eb)):
            if abs(e[0]) > .5:
                k = np.abs(Q[:, ix]) < 1e-6
                uv[k, 1] = np.where(uv[k, 1] > .5, 1., 0.)
        P3 = self.S(uv[:, 0], uv[:, 1])
        n = self.normal(np.clip(uv[:, 0], self.u0 + 1e-3, self.u1 - 1e-6), np.clip(uv[:, 1], 1e-4, 1 - 1e-4))
        ta = np.gradient(P3, axis=0)
        m = _unit(np.cross(n, _unit(ta)))
        bordes = []
        for s in (1, -1):
            D = m * s * ancho / 2
            hu, ht = (self.u1 - self.u0) * 2e-5, 1e-4
            u, t = uv.T
            u2, t2 = np.where(u + hu > self.u1, u - hu, u + hu), np.where(t + ht > 1, t - ht, t + ht)
            pu, pt = (self.S(u2, t) - P3) / (u2 - u)[:, None], (self.S(u, t2) - P3) / (t2 - t)[:, None]
            A, B, C = (pu * pu).sum(1), (pu * pt).sum(1), (pt * pt).sum(1)
            x, y = (pu * D).sum(1), (pt * D).sum(1)
            det = np.maximum(A * C - B * B, 1e-12)
            q = np.stack([np.clip(u + (C * x - B * y) / det, self.u0, self.u1), np.clip(t + (A * y - B * x) / det, 0, 1)], 1)
            fijo = np.isin(t, (0., 1.))
            q[fijo, 1] = t[fijo]
            bordes.append(q)
        self.region('junta', np.vstack([bordes[0], bordes[1][::-1]]), material, lados, hundido=hondo, canto=material, orden=orden)

    def recorte(self, contorno, vista='lateral', lados='ambos', fondo=.06, canto='bajo', orden=9, nombre='recorte'):
        """Quita chapa de verdad (paso de bogie, caja de pantógrafo…). Si el
        contorno baja del faldón, el corte sigue por debajo hasta el eje."""
        C = np.asarray(contorno, float)
        if vista == 'lateral':
            yb = self.seccion(np.array([0.]))[0, 1]
            # el recorte se densifica y lo que baja del faldón pasa a t = 0
            Q = np.concatenate([a + (b - a) * np.arange(12)[:, None] / 12 for a, b in zip(C, np.roll(C, -1, 0))])
            q0 = Q.copy()
            zc = np.clip(Q[:, 0], 0, self.largo)
            ymin = self._y_min(zc)
            abajo = Q[:, 1] <= ymin + .004
            q0[:, 1] = np.maximum(Q[:, 1], ymin + .002)
            uv = self.a_uv(q0, vista)
            uv[abajo, 1] = 0.
        else:
            uv = self.poligono(C, vista)
        self.region(nombre, uv, None, lados, vacio=True, fondo=fondo, canto=canto, orden=orden)

    def _y_min(self, z):
        uu, tt, U, T, P, N = self._denso()
        y = P[..., 1].min(1)
        return np.interp(z, P[:, 0, 2], y)

    # --- mallado -----------------------------------------------------------
    def _lineas(self):
        uu, tt, U, T, P, N = self._denso()
        tol, ang, paso = TOL[self.nivel]
        cos = math.cos(math.radians(ang))

        def elige(P, N, valores, forzar, paso_m):
            sal, i, m = [0], 0, len(valores)
            while i < m - 1:
                k = i + 1
                while k + 1 < m:
                    if any(valores[i] < f <= valores[k] + 1e-12 for f in forzar):
                        break
                    c = k + 1
                    a, b = P[i], P[c]
                    d = b - a
                    L = np.linalg.norm(d, axis=-1, keepdims=True)
                    if L.max() > paso_m:
                        break
                    dd = d / np.maximum(L, 1e-9)
                    r = P[i + 1:c] - a
                    e = np.linalg.norm(r - (r * dd).sum(-1, keepdims=True) * dd, axis=-1)
                    giro = (N[i] * N[c]).sum(-1)
                    if e.max() > tol or (giro[4:-4] if len(giro) > 12 else giro).min() < cos:
                        break
                    k = c
                sal.append(k)
                i = k
            return [valores[i] for i in sal]
        fu = [float(self.morro.u_de_z(self.morro.largo))] if self.morro.largo else []
        lu = elige(P, N, uu, fu, paso)
        # Junto a las puertas, dos líneas más: sin ellas la sombra del canto se
        # estira por triángulos de varios metros y mancha la chapa.
        if self.nivel == 'cerca':
            extra = []
            for r in (r for rs in self.regiones.values() for r in rs):
                q = np.asarray(r.poli, float)
                e = self.S(np.r_[q[:, 0].min(), q[:, 0].max()], np.full(2, .5))
                h = np.ptp(self.S(np.full(2, q[:, 0].mean()), np.r_[q[:, 1].min(), q[:, 1].max()])[:, 1])
                if h > 1.2 and .3 < np.ptp(e[:, 2]) < 2.4:
                    extra += [q[:, 0].min() - d for d in (.07, .3)] + [q[:, 0].max() + d for d in (.07, .3)]
            sep = .02
            for v in sorted(extra):
                if lu[0] + sep < v < lu[-1] - sep and min(abs(v - b) for b in lu) > sep:
                    lu = sorted(lu + [v])
        # en t interesan todas las estaciones: se mira cada octava
        k = np.unique(np.r_[np.arange(0, len(uu), 6), len(uu) - 1])
        k = k[1:] if self.morro.largo else k
        lt = elige(P[k].transpose(1, 0, 2), N[k].transpose(1, 0, 2), tt, self.seccion.vivas + self.lineas_t, 9.)
        lt = sorted(set([0., 1.] + list(lt) + list(self.seccion.vivas) + list(self.lineas_t)))
        lt = [a for i, a in enumerate(lt) if i == 0 or a - lt[i - 1] > 2.5e-4]
        lt[-1] = 1.
        return np.array(lu), np.array(lt)

    def _simplifica(self, uv, lu, lt):
        """Inserta los cruces con la retícula y quita puntos sobrantes."""
        Q, fijo = [], []
        for a, b in zip(uv, np.roll(uv, -1, 0)):
            Q.append(a)
            fijo.append(False)
            cortes = []
            for eje, lin in ((0, lu), (1, lt)):
                lo, hi = sorted((a[eje], b[eje]))
                if hi - lo < 1e-12:
                    continue
                for v in lin[(lin > lo + 1e-9) & (lin < hi - 1e-9)]:
                    cortes.append(((v - a[eje]) / (b[eje] - a[eje]), eje, v))
            for f, eje, v in sorted(cortes):
                p = a + (b - a) * f
                p[eje] = v
                Q.append(p)
                fijo.append(True)
        Q, fijo = np.array(Q), np.array(fijo)
        for eje, lin in ((0, lu), (1, lt)):          # puntos ya sobre la retícula
            c = lin[np.argmin(np.abs(Q[:, eje, None] - lin[None]), 1)]
            m = np.abs(Q[:, eje] - c) < 1e-7
            Q[m, eje] = c[m]
        P = self.S(Q[:, 0], Q[:, 1])
        n = len(Q)
        # esquinas de verdad
        d1, d0 = _unit(np.roll(P, -1, 0) - P), _unit(P - np.roll(P, 1, 0))
        fijo |= (d1 * d0).sum(1) < math.cos(math.radians(26))
        if not fijo.any():
            fijo[0] = True
        tol = TOL_BORDE[self.nivel]
        queda = fijo.copy()
        an = list(np.nonzero(fijo)[0])
        for a, b in zip(an, an[1:] + [an[0] + n]):
            pila = [(a, b)]
            while pila:
                i, j = pila.pop()
                if j - i < 2:
                    continue
                k = np.arange(i + 1, j) % n
                p, q = P[i % n], P[j % n]
                d = q - p
                L = np.linalg.norm(d)
                r = P[k] - p
                e = np.linalg.norm(r - np.outer(r @ d, d) / max(L * L, 1e-12), axis=1) if L > 1e-9 else np.linalg.norm(r, axis=1)
                m = int(np.argmax(e))
                if e[m] > tol:
                    c = i + 1 + m
                    queda[c % n] = True
                    pila += [(i, c), (c, j)]
        R = Q[queda]
        # fuera puntos repetidos
        s = self.S(R[:, 0], R[:, 1])
        rep = np.linalg.norm(s - np.roll(s, 1, 0), axis=1) < 4e-5
        rep &= ~((R[:, 0] == self.u0))
        return R[~rep] if (~rep).sum() > 2 else R

    def mallar(self, lado, hueco, atl, largo_cabina):
        """Corta y triangula una mitad. Devuelve Malla y el borde final."""
        from mathutils import Vector
        from mathutils.geometry import delaunay_2d_cdt
        lu, lt = self._lineas()
        ku, kt = np.arange(len(lu), dtype=float), np.arange(len(lt), dtype=float)

        def ind(q):
            return np.stack([np.interp(q[:, 0], lu, ku), np.interp(q[:, 1], lt, kt)], 1)
        regs = sorted(self.regiones[lado], key=lambda r: r.orden)
        if self.t_fondo is not None:
            tf = self.t_fondo
            regs.insert(0, Region('fondo', np.array([[self.u0, 0], [self.u1, 0], [self.u1, tf], [self.u0, tf]]), self.material_fondo))
        polis = []
        for r in regs:
            q = self._simplifica(np.asarray(r.poli, float), lu, lt)
            polis.append(ind(q))
        V = [np.array([[i, j] for i in ku for j in kt])]
        ne = len(lt)
        E = [[i * ne + j, (i + 1) * ne + j] for i in range(len(lu) - 1) for j in range(ne)]
        E += [[i * ne + j, i * ne + j + 1] for i in (0, len(lu) - 1) for j in range(ne - 1)]
        for v in ([float(self.morro.u_de_z(self.morro.largo))] if self.morro.largo else []):
            i = int(np.argmin(abs(lu - v)))
            E += [[i * ne + j, i * ne + j + 1] for j in range(ne - 1)]
        b = len(V[0])
        for p in polis:
            m = len(p)
            V.append(p)
            E += [[b + i, b + (i + 1) % m] for i in range(m)]
            b += m
        V = np.concatenate(V)
        r = delaunay_2d_cdt([Vector(v) for v in V], E, [], 0, 1e-5, False)
        W = np.array([tuple(v) for v in r[0]])
        F = np.array(r[2])
        a = W[F]
        ar = (a[:, 1, 0] - a[:, 0, 0]) * (a[:, 2, 1] - a[:, 0, 1]) - (a[:, 2, 0] - a[:, 0, 0]) * (a[:, 1, 1] - a[:, 0, 1])
        F, ar = F[np.abs(ar) > 1e-9], ar[np.abs(ar) > 1e-9]
        F = np.where((ar < 0)[:, None], F[:, ::-1], F)     # antihorario en (u, t)
        cen = W[F].mean(1)
        reg = np.full(len(F), -1)
        for i, p in enumerate(polis):
            reg[_dentro(cen, p)] = i
        uv = np.stack([np.interp(W[:, 0], ku, lu), np.interp(W[:, 1], kt, lt)], 1)
        P = self.S(uv[:, 0], uv[:, 1])
        # normales por esquina, empujadas hacia el centro del triángulo
        cuv = uv[F].mean(1)
        euv = uv[F] + (cuv[:, None] - uv[F]) * .012
        # Un vértice a media franja (la esquina de una puerta) lleva la normal que
        # ya interpolan sus bordes; con la exacta saldría una mancha de sombra.
        j = np.clip(np.searchsorted(lt, cuv[:, 1], 'right') - 1, 0, len(lt) - 2)[:, None]
        alto = lt[j + 1] - lt[j]
        w = np.clip((euv[..., 1] - lt[j]) / alto, 0, 1)[..., None]
        Na = self.normal(euv[..., 0], np.broadcast_to(lt[j] + alto * .012, w.shape[:2]))
        Nb = self.normal(euv[..., 0], np.broadcast_to(lt[j + 1] - alto * .012, w.shape[:2]))
        N = _unit(Na * (1 - w) + Nb * w)
        mal = (np.linalg.norm(Na, axis=-1) < .5) | (np.linalg.norm(Nb, axis=-1) < .5)
        N[mal] = self.normal(euv[..., 0], euv[..., 1])[mal]
        nulo = np.linalg.norm(N, axis=-1) < .5
        if nulo.any():
            nf = self.normal(cuv[:, 0], cuv[:, 1])
            N[nulo] = np.repeat(nf[:, None], 3, 1)[nulo]
        F = F[:, [0, 2, 1]]                                 # hacia fuera
        N = N[:, [0, 2, 1]]
        # triángulos sin área en 3D (polo)
        fa = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1)
        ok = fa > 1e-10
        F, N, reg = F[ok], N[ok], reg[ok]
        # ---- piezas ----
        M = Malla()
        esp = np.array([lado, 1., 1.])
        prof = np.array([0.] + [rg.hundido for rg in regs])[reg + 1]
        vac = np.array([False] + [rg.vacio for rg in regs])[reg + 1]
        nm = _unit(N.mean(1))
        zc = P[F].mean(1)[:, 2]
        zona = np.array([0 if (z < largo_cabina and n[2] < 0 and -n[2] > _atlas.N_FRENTE and -n[2] >= abs(n[0])) else
                         1 if n[1] > _atlas.N_TECHO else 2 for n, z in zip(nm, zc)])

        def uvs(p, zn):
            """p (…,3) ya reflejado; zn zona. → u, v del navegador."""
            q = np.zeros(p.shape[:-1] + (2,))
            for zz in range(3):
                m = zn == zz
                if not m.any():
                    continue
                x, y, z = p[m, 0], np.clip(p[m, 1], _atlas.Y_BAJO, _atlas.Y_ALTO), p[m, 2]
                if zz == 0:
                    q[m] = np.stack([_atlas.HUECO + (_atlas.SEMI - x) * _atlas.E, hueco.y0 + (_atlas.Y_ALTO - y) * _atlas.E], -1)
                elif zz == 1:
                    q[m] = np.stack([hueco.xt + z * _atlas.ET, hueco.yt + (_atlas.SEMI - x) * _atlas.ET], -1)
                elif lado < 0:
                    q[m] = np.stack([hueco.x0 + z * _atlas.E, hueco.y0 + (_atlas.Y_ALTO - y) * _atlas.E], -1)
                else:
                    q[m] = np.stack([hueco.x0 + (hueco.largo - z) * _atlas.E,
                                     hueco.y0 + _atlas.FILA + (_atlas.Y_ALTO - y) * _atlas.E], -1)
            return q / (_atlas.ANCHO, atl.alto)

        def suelta(P3, N3, mat, zn=None, pieza=None, **k):
            """P3, N3 (m,3,3) → trozo con vértices soldados."""
            if not len(P3):
                return
            donde = M if pieza is None else self.sueltas.setdefault((pieza, lado), Malla())
            p, n = P3.reshape(-1, 3) * esp, N3.reshape(-1, 3) * esp
            t = uvs(p, np.repeat(zn, 3)) if zn is not None else None
            q = np.round(np.concatenate([p / 2e-6, n * 300] + ([t * 2e5] if t is not None else []), 1)).astype(np.int64)
            _, pr, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
            f = inv.ravel().reshape(-1, 3)
            if lado < 0:
                f = f[:, ::-1]
            tr = Trozo(p[pr], n[pr], f, mat, None if t is None else t[pr], **k)
            donde.trozos.append(tr)
        # Contracara de la carlinga. Se reutilizan las mismas aristas que
        # recortan el parabrisas y las lunetas para dejar libres los vidrios.
        if self.nivel == 'cerca' and largo_cabina:
            opaca = np.array([True]+[not (rg.material or '').startswith('vidrio') and not rg.pieza
                                      for rg in regs],bool)[reg+1]
            interior = opaca & (zc<largo_cabina+.12) & (P[F][:,:,1].max(1)>1.38)
            # Hacia dentro por la normal: encogerlo hacia un punto lo sacaba
            # por encima del capó en los morros bajos (112, 130, 730).
            p = (P[F[interior]] - N[interior]*.045)[:,::-1]
            p[:,:,0] = np.maximum(p[:,:,0], 0.)
            suelta(p,-N[interior][:,::-1], 'tapizado:equipo', interior=True)
        for i in range(-1, len(regs)):
            m = reg == i
            if not m.any() or (i >= 0 and regs[i].vacio):
                continue
            rg = regs[i] if i >= 0 else None
            mat = rg.material if rg else self.material
            pz = rg.pieza if rg else None
            suelta(P[F[m]] - N[m] * prof[m][:, None, None], N[m], mat, zona[m] if mat == 'carroceria' else None,
                   sin_ao=bool(rg and rg.sin_ao), tinte=rg.tinte if rg else None, pieza=pz)
            for hondo, mat2 in (rg.capas if rg else ()):
                suelta(P[F[m]] - N[m] * hondo, N[m], mat2, zona[m] if mat2 == 'carroceria' else None, pieza=pz)
            if pz and not mat.startswith('vidrio'):          # cara interior de la hoja
                suelta((P[F[m]] - N[m] * rg.grosor)[:, ::-1], -N[m][:, ::-1], rg.enves, None, pieza=pz)
        # ---- cantos entre regiones ----
        A = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
        cara = np.tile(np.arange(len(F)), 3)
        esq = np.concatenate([np.tile([0, 1], (len(F), 1)), np.tile([1, 2], (len(F), 1)), np.tile([2, 0], (len(F), 1))])
        clave = np.sort(A, 1)
        cod = clave[:, 0] * (len(P) + 1) + clave[:, 1]
        o = np.argsort(cod, kind='stable')
        c = cod[o]
        par = np.nonzero(c[1:] == c[:-1])[0]
        grupos = {}
        i1, i2 = o[par], o[par + 1]
        dif = reg[cara[i1]] != reg[cara[i2]]
        for a, b in zip(i1[dif], i2[dif]):
            fa_, fb = cara[a], cara[b]
            ra, rb = reg[fa_], reg[fb]
            da, db = prof[fa_], prof[fb]
            if vac[fa_]:
                da = 9.
            if vac[fb]:
                db = 9.
            if da > db:
                a, b, fa_, fb, ra, rb, da, db = b, a, fb, fa_, rb, ra, db, da
            grupos.setdefault((ra, rb), []).append((a, b))
        for (ra, rb), l in grupos.items():
            ga, gb = np.array(l).T
            fa_, fb = cara[ga], cara[gb]
            B = regs[rb] if rb >= 0 else None
            p, q = A[ga][:, 0], A[ga][:, 1]
            Np, Nq = N[fa_, esq[ga][:, 0]], N[fa_, esq[ga][:, 1]]
            da = prof[fa_][:, None]
            db = np.full_like(da, (da[0, 0] + B.fondo) if (B and B.vacio) else (B.hundido if B else 0.))
            Ra = regs[ra] if ra >= 0 else None
            pz = Ra.pieza if (Ra and Ra.pieza) else None
            if pz and B and B.vacio:                         # canto de la hoja
                self._muro(suelta, P[p], P[q], Np, Nq, da, da * 0 + Ra.grosor, 'goma', None, pz)
                continue
            if B and abs(da[0, 0] - db[0, 0]) > 1e-6:
                canto = B.canto
                if canto == 'carroceria' and ra >= 0 and regs[ra].material != 'carroceria':
                    canto = regs[ra].material
                self._muro(suelta, P[p], P[q], Np, Nq, da, db, canto, zona[fa_], pz)
            if B and B.jamba:
                self._muro(suelta, P[p], P[q], Np, Nq, db, db + B.jamba[0], B.jamba[1], None, pz)
        # borde trasero (y delantero en remolques) para el testero
        bordes = {}
        for cual, uvv in (('fin', self.u1), ('ini', self.u0)):
            k = np.nonzero(np.abs(uv[:, 0] - uvv) < 1e-9)[0]
            k = k[np.argsort(uv[k, 1])]
            bordes[cual] = (P[k] * esp, uv[k, 1])
        return M, bordes

    @staticmethod
    def _muro(suelta, p, q, Np, Nq, da, db, mat, zona, pieza=None):
        a, b, c, d = q - Nq * da, p - Np * da, p - Np * db, q - Nq * db
        tri = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
        n = len(p)
        pl = tri.reshape(-1, 3)
        # normales suavizadas a lo largo del borde
        ps, ns, fs = suavizar(pl, np.arange(len(pl)).reshape(-1, 3), 38)
        if len(fs) != len(tri):
            f = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
            N3 = np.repeat(_unit(f)[:, None], 3, 1)
        else:
            N3 = ns[fs]
            tri = ps[fs]
        suelta(tri, N3, mat, np.tile(zona, 2) if (zona is not None and mat == 'carroceria') else None, pieza=pieza)

    # --- testero (pared del extremo) --------------------------------------
    def testero(self, bordes_d, bordes_i, cual, hueco, atl, paso=None, material='carroceria', dentro=.0, mat_hueco='negro'):
        """Pared plana que cierra la caja, con el paso de intercirculación.
        paso = (ancho, y0, y1, radio)."""
        M = Malla()
        d, i = bordes_d[cual][0], bordes_i[cual][0]
        z = d[:, 2].mean() + (-dentro if cual == 'fin' else dentro)
        anillo = np.vstack([d, i[::-1]])
        dif = np.linalg.norm(anillo - np.roll(anillo, 1, 0), axis=1) > 1e-5
        anillo = anillo[dif]
        ag = []
        if paso:
            w, y0, y1, r = paso
            ag = [np.array(radios([(-w / 2, y0, r), (w / 2, y0, r), (w / 2, y1, r), (-w / 2, y1, r)], 4))]
        p, f = triangular([anillo[:, :2]] + ag)
        P = np.stack([p[:, 0], p[:, 1], np.full(len(p), z)], 1)
        s = 1 if cual == 'fin' else -1
        N = np.tile([0, 0, s], (len(P), 1)).astype(float)
        if s < 0:
            f = f[:, ::-1]
        uv = None
        if material == 'carroceria':
            zz = z - s * _atlas.CANTO
            uv = np.array([atl.costado(hueco.id, -1 if x < 0 else 1, zz, y) for x, y, _ in P]) / (_atlas.ANCHO, atl.alto)
        M.trozos.append(Trozo(P, N, f, material, uv))
        return M


def _dentro(p, pol):
    """Punto en polígono vectorizado."""
    x, y = p[:, 0], p[:, 1]
    a, b = pol, np.roll(pol, -1, 0)
    r = np.zeros(len(p), bool)
    for (x0, y0), (x1, y1) in zip(a, b):
        if y0 == y1:
            continue
        m = (y0 > y) != (y1 > y)
        r ^= m & (x < (x1 - x0) * (y - y0) / (y1 - y0) + x0)
    return r
