"""Coches, taxis y furgoneta: un generador y una tabla de medidas por carrocería.

La jaula de cada coche se da con cuatro raíles longitudinales medidos (cintura,
montante exterior, montante interior y eje) en quince estaciones, más el perfil del
frontal y de la zaga. Todo en metros, con +z hacia delante y el origen en el suelo
bajo el centro de la batalla de longitudes.
"""
import math
import numpy as np
import shapely
from shapely.geometry import LineString, Point, Polygon
from exterior_nucleo import (Malla, Objeto, _unit, barrido, capsula, circulo, curva, malla_rejilla, ovalo, placa_uv, radios, rect, rot_x, rot_y,
                             triangular)
from exterior_piel import Jaula, Piel
import exterior_lamina as lam


# ---------------------------------------------------------------------------
# Rueda
# ---------------------------------------------------------------------------
def _anillo(p):
    return np.array(p.exterior.coords)[:-1], [np.array(i.coords)[:-1] for i in p.interiors]


def dibujo_llanta(r, tipo):
    """Cara de la llanta en el plano: polígono con los huecos entre radios."""
    ext, buje = Point(0, 0).buffer(r, 24), Point(0, 0).buffer(r * .27, 8)
    aro = ext.difference(Point(0, 0).buffer(r * .895, 24))
    piezas = [aro, buje]

    def radio(a, w0, w1, r0=.1, r1=.93, tuerce=0.):
        c, s = math.cos(a), math.sin(a)
        c2, s2 = math.cos(a + tuerce), math.sin(a + tuerce)
        p0, p1 = np.array([c, s]) * r * r0, np.array([c2, s2]) * r * r1
        n = _unit(np.array([-(p1 - p0)[1], (p1 - p0)[0]]))
        return Polygon([p0 + n * w0 / 2, p0 - n * w0 / 2, p1 - n * w1 / 2, p1 + n * w1 / 2])
    if tipo == 'cinco':
        for k in range(5):
            piezas.append(radio(math.pi / 2 + k * 2 * math.pi / 5, r * .30, r * .22))
    elif tipo == 'doble':
        for k in range(5):
            for s in (-1, 1):
                piezas.append(radio(math.pi / 2 + k * 2 * math.pi / 5 + s * .10, r * .15, r * .10, tuerce=s * .13))
    elif tipo == 'diez':
        for k in range(10):
            piezas.append(radio(math.pi / 2 + k * 2 * math.pi / 10, r * .13, r * .10, tuerce=.06))
    elif tipo == 'turbina':
        for k in range(9):
            piezas.append(radio(math.pi / 2 + k * 2 * math.pi / 9, r * .17, r * .26, tuerce=.22))
    elif tipo == 'siete':
        for k in range(7):
            piezas.append(radio(math.pi / 2 + k * 2 * math.pi / 7, r * .20, r * .15))
    p = shapely.unary_union(piezas)
    p = p.buffer(r * .035, 3).buffer(-r * .035, 3)          # acuerdos en los nudos
    if tipo == 'chapa':                                      # disco de acero de furgoneta
        p = ext
        for k in range(8):
            a = k * math.pi / 4
            p = p.difference(Point(r * .70 * math.cos(a), r * .70 * math.sin(a)).buffer(r * .085, 4))
    return p.simplify(r * .006)


def rueda(R=.316, ancho=.205, r_llanta=.213, tipo='doble', nivel=0, clave='llanta', tornillos=5, comba=.030, mat='llanta', gemela=False):
    """Rueda con eje en x, cara vista hacia +x y centro en el origen."""
    m = Malla()
    w = ancho / 2
    n = (34, 16, 8)[nivel]
    if nivel == 2:
        m.torno([(0, -w), (R, -w), (R, w), (0, w)], 'x', (0, 0, 0), 'goma', n)
        m.torno([(r_llanta, w + .002), (0, w + .002)], 'x', (0, 0, 0), mat, n, clave=clave)
        return m
    fl = R - r_llanta
    if nivel == 0:
        pf = [(r_llanta - .008, -w * .80), (r_llanta + .010, -w * .93), (r_llanta + fl * .45, -w * 1.02), (R - .026, -w * .97), (R - .009, -w * .86)]
        g = ancho * .030
        for c in (-.42, 0., .42):                                # tres canales de la banda de rodadura
            pf += [(R - .0005, c * w - g), (R - .008, c * w - g * .8), (R - .008, c * w + g * .8), (R - .0005, c * w + g)]
        pf += [(R - .009, w * .86), (R - .026, w * .97), (r_llanta + fl * .45, w * 1.02), (r_llanta + .010, w * .93), (r_llanta - .008, w * .80)]
    else:
        pf = [(r_llanta, -w * .9), (R - .02, -w), (R, -w * .7), (R, w * .7), (R - .02, w), (r_llanta, w * .9)]
    m.torno(pf, 'x', (0, 0, 0), 'goma', n, angulo=40)
    # aro y garganta de la llanta
    rl = r_llanta
    m.torno([(rl - .006, w * .80), (rl + .009, w * .90), (rl + .005, w * .96), (rl - .008, w * .90), (rl - .017, w * .55), (rl - .03, -w * .5)]
            if nivel == 0 else [(rl + .008, w * .9), (rl - .012, w * .6), (rl - .03, -w * .5)], 'x', (0, 0, 0), mat, n, angulo=50, clave=clave)
    # cara: contorno extruido y combado
    p = dibujo_llanta(rl - .006, tipo)
    if nivel == 0:
        p = shapely.segmentize(p, .045)
    else:
        p = p.simplify(.006)
    e, h = _anillo(p)
    q = Malla().prisma(e, 'x', -.022, 0, mat, bisel=.0035 if nivel == 0 else 0, tapas=(nivel == 0 and False, True), agujeros=h, angulo=32, clave=clave)
    for t in q.trozos:
        r = np.linalg.norm(t.P[:, 1:], axis=1) / rl
        t.P[:, 0] += w * .74 - comba * np.clip(1 - r, 0, 1) ** 1.3 * (1 if tipo != 'chapa' else 2.2)
    if tipo == 'chapa':
        q.trozos = [t for t in q.trozos]
    m.añadir(q)
    x0 = w * .74 - comba * (.73 ** 1.3)
    if nivel == 0:
        m.torno([(0, x0 + .012), (.022, x0 + .011), (.028, x0 + .007), (.029, x0 - .004)][::-1], 'x', (0, 0, 0), mat, 14, clave=clave)
        for k in range(tornillos):
            a = math.pi / 2 + k * 2 * math.pi / tornillos + (math.pi / tornillos if tipo in ('cinco', 'doble') else 0)
            y, z = .054 * math.sin(a), .054 * math.cos(a)
            m.cilindro((x0 - .012, y, z), (x0 + .001, y, z), .0095, 'negro', 6)
            m.cilindro((x0 - .010, y, z), (x0 + .0045, y, z), .0065, 'cromo', 6)
        # disco y pinza
        m.torno([(.05, .012), (.05, .022), (rl * .74, .022), (rl * .74, 0)][::-1], 'x', (0, 0, 0), 'disco', 20)
        m.prisma([(z, y) for y, z in ((rl * .42, -.045), (rl * .80, -.075), (rl * .86, 0), (rl * .80, .075), (rl * .42, .045))], 'x', -.02, .05,
                 'plastico-gris', bisel=.004)
        # válvula
        m.cilindro((w * .80, -(rl - .022), .0), (w * .80 + .018, -(rl - .036), .0), .0035, 'negro', 5)
    m.torno([(rl - .012, -.03), (0, -.03)] if nivel else [(rl - .012, -.035), (.02, -.035)], 'x', (0, 0, 0), 'negro', 10 if nivel else 16)
    return m


# ---------------------------------------------------------------------------
# Jaula
# ---------------------------------------------------------------------------
def _plano(x, a, b, n):
    return a * x ** 2 + b * x ** n


def jaula_coche(c):
    """c: tabla de medidas. Devuelve Jaula con los parches «cinta» (faldón, costado,
    frontal y zaga) y «alto» (capó, lunas, techo y maletero)."""
    B, C, D, M = (np.array(c[k], float) for k in ('cintura', 'montante', 'montante_int', 'eje'))
    n = len(B)
    M = np.stack([np.zeros(n), M[:, 0], M[:, 1]], 1)
    s1 = (B + C) / 2 + np.array(c.get('comba_vidrio', [.012, .004, 0.]))[None]
    k = c.get('corona', .26)
    H = np.stack([D[:, 0] * .5, M[:, 1] - (M[:, 1] - D[:, 1]) * k, M[:, 2] - (M[:, 2] - D[:, 2]) * k], 1)
    A = np.stack([B, s1, C, D, H, M], 1)                     # (estación, fila 0…5)
    # --- cinta: filas de abajo (0) a la cintura (5)
    filas = c['filas']                                        # y, retranqueo x en el costado
    F = c['frontal']                                          # por fila 0…4: y, retranqueo z, escala x
    Z = c['zaga']
    cols = []
    zf, zr = c['zf'], c['zr']
    pf, pr = c['plan_f'], c['plan_r']
    for j in range(5, -1, -1):                                # frontal: del eje a la esquina
        top = A[0, j]
        col = []
        for r in range(5):
            y, dz, kx = F[r]
            x = c['x_f'][5 - j] * kx
            col.append((x, y, zf - _plano(x, *pf) - dz))
        cols.append(col + [tuple(top)])
    for i in range(1, n - 1):
        col = []
        w = c['ancho'][i]
        yb = B[i, 1]
        for r in range(5):
            y, dx = filas[r]
            y = y if r < 4 else y + (yb - c['y_ref'])
            col.append((w - dx, y + c.get('sube_bajo', [0] * n)[i] * (1 if r < 2 else 0), B[i, 2] if r > 3 else c.get('z_bajo', B[:, 2])[i]))
        cols.append(col + [tuple(B[i])])
    for j in range(6):                                        # zaga: de la esquina al eje
        top = A[n - 1, j]
        col = []
        for r in range(5):
            y, dz, kx = Z[r]
            x = c['x_r'][5 - j] * kx
            col.append((x, y, zr + _plano(x, *pr) + dz))
        cols.append(col + [tuple(top)])
    J = Jaula()
    J.parche('cinta', cols).parche('alto', A)
    P = J.parches['cinta']
    a = c.get('aristas', {})
    i0, i1 = a.get('montante', (4, 7))
    J.arista(A[i0:i1 + 1, 2], .45).arista(A[i0:i1 + 1, 3], .30)
    J.arista(A[:, 0], a.get('cintura', .5))
    J.arista(P[:, 1], .5)
    J.arista(P[6:-6, 4], a.get('hombro', .35))
    J.arista(A[4, 3:], .55)                                   # pie del parabrisas
    if a.get('luneta'):
        i, p = a['luneta']
        J.arista(A[i, 2:], p)
    for i, j0, j1, p in a.get('alto', ()):                    # pliegues transversales sueltos
        J.arista(A[i, j0:j1], p)
    for j, i0, i1, p in a.get('largo', ()):
        J.arista(A[i0:i1, j], p)
    return J


class Coche:
    def __init__(self, c, nivel):
        self.c, self.nivel = c, nivel
        J = jaula_coche(c)
        J.deforma.append(self._aletas)
        r = J.resolver(4)
        self.error = J.error
        k = c.get('tol', 1.)
        self.cinta = Piel(*r['cinta'], nivel=nivel, tol=k, sucio=self._sucio)
        self.alto = Piel(*r['alto'], nivel=nivel, tol=k * 1.15, sucio=self._sucio)
        self.m = Malla()

    # la chapa abomba junto a los pasos de rueda y se hunde en la parte baja de las puertas
    def _aletas(self, q):
        c = self.c
        q = q.copy()
        x, y, z = np.abs(q[:, 0]), q[:, 1], q[:, 2]
        lado = np.clip((x - .55) / .2, 0, 1)
        d = np.zeros(len(q))
        for zc in c['ejes']:
            r = np.hypot(z - zc, y - c['R'])
            e = c['paso'] + .012
            f = np.exp(-np.clip(r - e, 0, None) / c.get('labio_largo', .055)) * (y > .12)
            d += c.get('labio', .012) * f
        z0, z1 = c['puertas_z']
        t = np.clip((z0 - z) / .22, 0, 1) * np.clip((z - z1) / .22, 0, 1)
        t = t * t * (3 - 2 * t)
        d -= c.get('hundido', .010) * t * np.exp(-((y - c.get('y_hundido', .42)) / .085) ** 2)
        d += c.get('nervio', .0) * t * np.exp(-((y - c.get('y_nervio', .74)) / .03) ** 2)
        q[:, 0] += np.sign(q[:, 0]) * d * lado
        return q

    @staticmethod
    def _sucio(P, N):
        """Polvo de calzada en los bajos y salpicaduras detrás de las ruedas."""
        f = np.clip((.50 - P[:, 1]) / .36, 0, 1) ** 1.6
        g = .5 + .5 * np.sin(P[:, 2] * 23 + 3 * np.sin(P[:, 1] * 31)) * np.sin(P[:, 2] * 7.3 + P[:, 1] * 11)
        k = f * (.30 + .22 * g)
        c = np.array([.42, .37, .30])
        return 1 - k[:, None] * (1 - c)

    # ------------------------------------------------------------------
    def cristales(self):
        c, a = self.c, self.alto
        dlo = a.poligono(c['dlo'])
        n0 = self.nivel == 0
        if self.nivel < 2:
            if c.get('moldura', True) and n0:
                a.region('moldura', a.encoger(dlo, -.012), 'cromo' if c.get('moldura') == 'cromo' else 'negro-brillo', hundido=-.0015, canto='negro', orden=5)
            a.region('marco', dlo, 'negro-brillo', hundido=.002 if n0 else 0, canto='negro', orden=5.2)
            self.vidrios = []
            for g in c['vidrios']:
                uv = a.poligono(g)
                self.vidrios.append(uv)
                a.region('vidrio', uv, 'cristal', hundido=.006 if n0 else 0, canto='negro', orden=6, jamba=(.05, 'bajo') if n0 else None)
        else:
            a.region('marco', dlo, 'cristal-lejano', orden=5.2)
        # parabrisas y luneta: contornos en (estación, fila)
        for nom in ('parabrisas', 'luneta'):
            if nom not in c:
                continue
            uv = a._densa(c[nom]) if hasattr(a, '_densa') else _densa(np.array(c[nom], float) * a.m)
            if self.nivel == 2:
                a.region(nom, uv, 'cristal-lejano', orden=5.5)
                continue
            if n0:
                a.region(nom + ':goma', a.encoger(uv, -.006), 'goma', hundido=.003, orden=5.4)
            a.region(nom + ':serigrafia', uv, 'negro-brillo', hundido=.001 if n0 else 0, canto='goma', orden=5.5)
            iv = a.encoger(uv, .030 if nom == 'parabrisas' else .035)
            a.region(nom, iv, 'cristal', hundido=.0012 if n0 else 0, canto='negro-brillo', orden=5.6)
            setattr(self, 'uv_' + nom, uv)

    def pasos_de_rueda(self):
        c, p = self.c, self.cinta
        for z in c['ejes']:
            r = c['paso'] if self.nivel < 2 else c['paso'] * .97
            q = [(z + r * math.cos(t), max(.02, c['R'] + r * math.sin(t))) for t in np.linspace(-.9, math.pi + .9, 60)]
            uv = p.a_uv(q)
            bajo = np.array(q)[:, 1] < .235
            uv[bajo, 1] = 0
            p.region('paso', uv, None, vacio=True, fondo=.045, canto='bajo', orden=9)

    def huecos_bajos(self):
        """Cueva de la rueda, fondo de suelo y paso de rueda interior."""
        c, m = self.c, self.m
        if self.nivel == 2:
            m.caja(0, .27, (c['zf'] + c['zr']) / 2, 1.2, .1, (c['zf'] - c['zr']) * .9, 'bajo')
            return
        w = max(c['ancho'])
        n = 16 if self.nivel == 0 else 8
        for z in c['ejes']:
            r = c['paso'] + .004
            t = np.linspace(-.25, math.pi + .25, n)
            P = np.array([[(x, c['R'] + r * math.sin(a), z + r * math.cos(a)) for x in (w - .045, w - .30)] for a in t])
            m.añadir(malla_rejilla(P, 'bajo'))
            pol = np.array([(z + r * math.cos(a), c['R'] + r * math.sin(a)) for a in t])
            v, f = triangular([pol])
            m.poner(np.stack([np.full(len(v), w - .30), v[:, 1], v[:, 0]], 1), f, 'negro')
        y = c['filas'][0][0] + .004
        P = np.stack([self.cinta.G[:, 0, 0], np.full(self.cinta.nu + 1, y), self.cinta.G[:, 0, 2]], 1)[::12 if self.nivel == 0 else 24]
        cen = (c['zf'] + c['zr']) / 2
        # suelo sin tapar las ruedas: polígono menos los pasos
        pol = Polygon([(p[2], p[0]) for p in P] + [(P[-1][2], 0), (P[0][2], 0)]).buffer(0)
        for z in c['ejes']:
            pol = pol.difference(shapely.box(z - c['paso'], w - .30, z + c['paso'], 2))
        for g in getattr(pol, 'geoms', [pol]):
            v, f = triangular([np.array(g.exterior.coords)[:-1]])
            m.poner(np.stack([v[:, 1], np.full(len(v), y), v[:, 0]], 1), f, 'bajo')

    def ruedas(self, m):
        c = self.c
        k = dict(R=c['R'], ancho=c['ancho_rueda'], r_llanta=c['r_llanta'], tipo=c['llanta'], nivel=self.nivel)
        r = rueda(**k)
        for z in c['ejes']:
            for s in (1, -1):
                q = Malla().añadir(r)
                q.girar('x', 13 * z + 20 * s)
                m.añadir(q, x=s * (c['via'] / 2), y=c['R'], z=z, espejo=False, giro=0 if s > 0 else 180)

    def forro(self):
        """Techo y montantes por dentro, para que no se vea chapa pintada tras el vidrio."""
        if self.nivel == 2:
            return
        a = Piel(self.alto.G, self.alto.NG, 1, 'tapizado', None, tol=1.6)
        a.G = a.G - a.NG * .03
        a.regiones = []
        for uv in self.vidrios:
            a.region('v', uv, None, vacio=True, fondo=0)
        a.region('p', self.uv_parabrisas, None, vacio=True, fondo=0)
        if hasattr(self, 'uv_luneta'):
            a.region('l', self.uv_luneta, None, vacio=True, fondo=0)
        # fuera capó y maletero
        i = self.c['habitaculo']
        a.region('delante', [(0, 0), (i[0] * a.m, 0), (i[0] * a.m, a.nv), (0, a.nv)], None, vacio=True, fondo=0)
        a.region('detras', [(i[1] * a.m, 0), (a.nu, 0), (a.nu, a.nv), (i[1] * a.m, a.nv)], None, vacio=True, fondo=0)
        t = a.mallar(1)
        for q in t.trozos:
            q.F, q.N, q.sucio, q.tinte = q.F[:, ::-1], -q.N, None, 0x8a8a86 if self.nivel == 0 else None
        self.m.añadir(t)

    def interior(self, m):
        """Salpicadero, volante, asientos y reposacabezas."""
        c = self.c
        if self.nivel == 2:
            return
        i = c['asientos']                       # z e y del asiento delantero y del trasero
        n0 = self.nivel == 0
        w = c['ancho'][len(c['ancho']) // 2] - .20
        zs, ys = i['salpicadero']
        # salpicadero: perfil barrido
        pf = [(zs + .42, ys - .02), (zs + .20, ys + .015), (zs + .05, ys + .01), (zs - .02, ys - .06), (zs - .03, ys - .16), (zs + .06, ys - .30), (zs + .42, ys - .34)]
        m.prisma(pf, 'x', -w + .06, w - .06, 'salpicadero', angulo=50, sin_ao=False)
        if n0:
            m.caja(0, ys + .03, zs + .01, .24, .13, .015, 'negro-brillo', bisel=.004, giro=(-12, 0, 0))
            for x in (-.62, -.12, .12, .62):
                m.caja(x, ys - .055, zs - .022, .11, .055, .01, 'plastico-gris', giro=(-20, 0, 0))
        # volante (a la izquierda: +x)
        xv = .37
        cen = np.array([xv, ys + .02, zs - .19])
        t = np.linspace(0, 2 * np.pi, 20 if n0 else 9)[:-1]
        an = np.stack([.185 * np.cos(t), .185 * np.sin(t), 0 * t], 1) @ rot_x(24).T + cen
        m.tubo(an, .0145, 'negro', 6 if n0 else 4, cerrado=True)
        if n0:
            m.cilindro(cen + (0, -.012, .03), cen + (0, .005, -.02), .055, 'negro', 10, bisel=.01)
            for a in (math.pi, 0, -math.pi / 2):
                p = np.array([.17 * math.cos(a), .17 * math.sin(a), 0]) @ rot_x(24).T + cen
                m.tubo([cen + (0, 0, .01), p], .014, 'negro', 5)
            m.cilindro(cen + (0, -.02, .02), (xv, ys - .06, zs), .03, 'salpicadero', 6)

        def asiento(x, z, y, ancho, resp=.62, inc=22, cab=True):
            q = Malla()
            b = .05 if n0 else 0
            q.caja(0, .06, .22, ancho, .15, .50, 'tapizado', bisel=b, giro=(-7, 0, 0))
            q.caja(0, .12 + resp / 2, -.10 - math.tan(math.radians(inc)) * resp / 2, ancho, resp, .12, 'tapizado', bisel=b, giro=(-inc, 0, 0))
            if n0:
                for s in (-1, 1):
                    q.caja(s * (ancho / 2 - .03), .14 + resp / 2, -.06 - math.tan(math.radians(inc)) * resp / 2, .07, resp * .8, .15, 'tapizado', bisel=.03, giro=(-inc, 0, 0))
                    q.caja(s * (ancho / 2 - .03), .10, .22, .07, .14, .44, 'tapizado', bisel=.03, giro=(-7, 0, 0))
            if cab:
                h = .12 + resp + .11
                q.caja(0, h, -.10 - math.tan(math.radians(inc)) * h + .02, .25, .17, .09, 'tapizado', bisel=.035 if n0 else 0, giro=(-12, 0, 0))
            m.añadir(q, x=x, y=y, z=z)
        z, y = i['delante']
        for s in (-1, 1):
            asiento(s * .37, z, y, .50)
        for z, y in i['detras']:
            asiento(0, z, y, 1.22, cab=False)
            for x in (-.40, .40):
                m.caja(x, y + .82, z - .39, .24, .13, .08, 'tapizado', bisel=.03 if n0 else 0, giro=(-15, 0, 0))
        m.caja(0, i['delante'][1] - .06, (zs + i['detras'][-1][0]) / 2 - .1, 1.5, .03, abs(zs - i['detras'][-1][0]) + .5, 'salpicadero')
        if n0:
            m.caja(0, i['delante'][1] + .12, (zs + z) / 2 + .30, .20, .24, .85, 'salpicadero', bisel=.03)

    def retrovisor(self):
        c, m = self.c, self.m
        if self.nivel == 2:
            return
        n0 = self.nivel == 0
        z, y, x = c['espejo']
        w, h, f = .195, .135, .095
        # carcasa: elipsoide achatado y cortado por el plano del espejo
        nu, nv = (12, 7) if n0 else (7, 4)
        P = np.zeros((nu + 1, nv + 1, 3))
        for i in range(nu + 1):
            t = 2 * math.pi * i / nu
            e = (abs(math.cos(t)) ** 3.4 + abs(math.sin(t)) ** 3.4) ** (-1 / 3.4)
            for j in range(nv + 1):
                p = math.pi / 2 * j / nv
                P[i, j] = (w / 2 * e * math.cos(t) * math.cos(p) ** .55, h / 2 * e * math.sin(t) * math.cos(p) ** .55 + .006 * math.sin(p), f * math.sin(p) ** .9)
        P[:, :, 0] *= 1 - .10 * (P[:, :, 1:2] / h + .5)[:, :, 0]
        q = malla_rejilla(P, 'pintura', cerrada_v=False, angulo=60, clave=c.get('espejo_clave', 'pintura'))
        b = P[:-1, 0]
        v, fc = triangular([b[:, :2] * .97])
        q.poner(np.stack([v[:, 0], v[:, 1], np.full(len(v), .006)], 1), fc[:, ::-1], 'cromo', angulo=5, tinte=0xaab4bc)
        q.poner(np.concatenate([np.c_[b[:, :2], np.zeros(len(b))], np.c_[b[:, :2] * .97, np.full(len(b), .006)]]),
                [[i, (i + 1) % nu, nu + i] for i in range(nu)] + [[(i + 1) % nu, nu + (i + 1) % nu, nu + i] for i in range(nu)], 'negro')
        if n0:
            q.caja(w * .36, .012, f * .50, .05, .012, .05, 'ambar', bisel=.004, giro=(0, -32, 0))
        if c.get('espejo_brazo') == 'bajo':
            q.prisma(radios([(-w * .5 - .055, -h * .62), (-w * .1, -h * .52), (w * .10, -h * .30), (-w * .42, -h * .30)], 1), 'z', .02, .055, 'negro-brillo', bisel=.006)
        else:
            q.prisma([(-w * .5 - .05, -h * .42), (-w * .30, -h * .40), (-w * .30, h * .05), (-w * .5 - .05, -h * .08)], 'z', .015, .065, 'negro-brillo', bisel=.008 if n0 else 0)
        q.girar('y', -6)
        m.añadir(q, x=x, y=y, z=z)

    def manilla(self, z, y, vista='lateral', largo=.17):
        if self.nivel:
            return
        P = []
        n = 9
        for i in range(n):
            t = i / (n - 1)
            p, nn = self.cinta.en(z + largo * (t - .5), y + .006 * t)
            P.append(p + nn * (.004 + .026 * math.sin(math.pi * t) ** .45))
        s = circulo(1, 8) * (.007, .0125)
        self.m.añadir(barrido(P, s, 'pintura', angulo=60, clave=self.c.get('manilla_clave', 'pintura')))
        # cazoleta detrás de la manilla
        q = [(z + a, y + b) for a, b in ovalo(-.005, 0, .062, .024, 14)]
        self.cinta.abrir(q, material=self.cinta.material, hundido=.016, canto='pintura', orden=4, clave='pintura')

    def placa(self, z, y, detras=False, inclina=0., x=0.):
        """Matrícula de 520 × 110 mm con su soporte."""
        m = Malla()
        s = -1 if detras else 1
        if self.nivel == 2:
            return
        if self.nivel == 0:
            m.caja(0, 0, -.008, .535, .125, .012, 'plastico', bisel=.003)
        u = lam.celda('matricula')
        m.trozos += placa_uv(Malla(), [(-.26, -.055, .001), (.26, -.055, .001), (.26, .055, .001), (-.26, .055, .001)], u, 'lamina', celda='matricula').trozos
        if self.nivel == 0:
            for a in (-.19, .19):
                m.cilindro((a, 0, 0), (a, 0, .003), .005, 'plastico-gris', 6)
        m.girar('x', -inclina)
        self.m.añadir(m, x=x, y=y, z=z, giro=180 if detras else 0)

    def terminar(self):
        """Malla completa con las dos mitades."""
        T = Malla()
        for s in (1, -1):
            T.añadir(self.cinta.mallar(s)).añadir(self.alto.mallar(s))
        mitad = self.m
        T.añadir(mitad).añadir(mitad, espejo=True)
        return T


def _densa(C, n=6):
    C = np.asarray(C, float)
    return np.concatenate([a + (b - a) * np.arange(n)[:, None] / n for a, b in zip(C, np.roll(C, -1, 0))])
