"""Madrid-Puerta de Atocha (60000).

Nave histórica de Alberto de Palacio (1892) y terminal de Rafael Moneo (1992, ampliada en 2010).

Fuentes de las medidas
  [T]  B. Aróstegui, «La transformación de las grandes estaciones europeas…», tesis UPM: plantas de IDOM a las cotas
       619,3 y 624,5 (figs. 5.95 a 5.99), sección de las rampas (5.92), módulo de la cubierta (5.234 y 5.237), sección del
       acceso a andenes (5.256), alzados (5.247 y 5.254), cubierta de llegadas (5.277 a 5.280).
  [O]  OpenStreetMap: contornos y alturas de la nave, las alas, la torre y la cúpula de Cercanías.
  [F]  Fotografías de Wikimedia Commons y de Mark Smith (Seat 61) enlazadas en cada vista.
  [P]  IGN PNOA Máxima Actualidad, ortofoto de Madrid en ETRS89 huso 30N.

Cotas reales y del juego. Nave 619,3 · andenes 618,2 · embarque 624,5 · calle 628,5. El plano del juego pone nave y andenes en
y = 0 y el embarque en 6,3, así que el metro largo que falta se absorbe entre la nave y el embarque: el resto respeta la cota real.
"""
import math
import os
import sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from taller_est import *                                       # noqa: E402,F403
import taller_est as T                                         # noqa: E402

E = estacion('60000')
E.singular = True
SOLO = set(filter(None, os.environ.get('E60000_SOLO', '').split(',')))      # para pruebas: nave, alas, av, llegadas…


import ferroviaria as F
import viajeros as J
from shapely.geometry import Polygon, Point, box
from shapely.ops import unary_union
F.materiales()
J.materiales()


def toca(n):
    return not SOLO or n in SOLO


# ---------------------------------------------------------------------------
# Medidas
# ---------------------------------------------------------------------------
GIRO = -11.9
TG = math.tan(math.radians(11.9))                              # sesgo entre la nave y el haz de vías
Y1, Y2 = E.y('P1'), E.y('P2')                                  # 6,3 y 9
YC = 10.3                                                      # plataforma de la calle, +628,5
LUZ = 48.8                                                     # luz de la nave: 48,76 m
ML = LUZ / 2
PASO = 16.05                                                   # entre arcos principales (fig. 5.92)
VENT = PASO / 5                                                # módulo de huecos, 3,21 m
ARCO0 = -74.85                                                 # primer arco, en la vidriera
ARCOS = [ARCO0 + PASO * i for i in range(9)] + [72.75]         # diez arcos; el último vano mide 19,2 m
Z_FACH, Z_VID, Z_ALA, Z_CAB, Z_FIN = -86.8, -75.1, -66.8, 63.5, 77.0
X_ALA = 40.0
IMP0, IMP1 = 6.45, 7.43                                        # faja de terracota
ALERO = 13.13
CLAVE = 25.4                                                   # trasdós del arco en la clave
MOD_Z, MOD_X = 16.60, 17.28                                    # módulo de la sala hipóstila (17,66 medido en el sesgo)
FILA0 = -177.1                                                 # primera fila de pilares en x = 0
FILAS = [FILA0 + MOD_Z * i for i in range(15)]
H_CAP, H_CUB = 21.6, 22.5                                      # cabeza del pilar y plano de cubierta
EJES = [50.1, 33.45, 17.7, -.2, -18.05, -35.7, -51.3]

# ---------------------------------------------------------------------------
# Materiales propios
# ---------------------------------------------------------------------------
LAD = material_propio('ladrillo-atocha', 'ladrillo', color=[1.05, .93, .82])
TERRA = material_propio('terracota', 'caliza-lisa', color=[.84, .60, .52], rug=[.6, .9])
PIED = material_propio('piedra-atocha', 'caliza-lisa', color=[.80, .74, .76], rug=[.6, .9])
ZOC = material_propio('zocalo-gris', 'granito-liso', color=[.72, .74, .78])
SUELO_N = material_propio('suelo-nave', 'granito-pulido', color=[.50, .52, .54], losa=[.9, .6], junta=.004, traba=.5, rug=[.16, .36], tono_losa=.11)
SUELO_V = material_propio('suelo-vestibulo', 'granito-pulido', color=[.66, .60, .52], losa=[1.2, .8], junta=.004, traba=.5, rug=[.12, .30], tono_losa=.07)
SUELO_A = material_propio('suelo-anden', 'granito-pulido', color=[.23, .235, .245], losa=[2.4, 2.4], junta=.006, rug=[.10, .30], tono_losa=.05, pisado=.2,
                          rejunte=[.05, .05, .05])
BORDE_A = material_propio('borde-anden', 'hormigon-liso', color=[.62, .61, .58], losa=[1.0, 1.2], junta=.008)
TACTIL = material_propio('tactil-gris', 'podotactil', color=[.22, .225, .235])
AMAR = material_propio('linea-amarilla', 'pintura', color=[.72, .47, .05])
COBRE = material_propio('cobre-nave', 'zinc', color=[.20, .225, .20], metal=.35, rug=[.45, .7])
PIZ = material_propio('escama-torreon', 'zinc', color=[.17, .185, .20], metal=.45, rug=[.4, .6], losa=[.42, .30], junta=.012, traba=.5, rejunte=[.05, .055, .06])
HIERRO = material_propio('hierro-nave', 'acero-pintado', color=[.085, .092, .10], rug=[.4, .6])
VERDE = material_propio('hierro-fachada', 'acero-pintado', color=[.12, .145, .15], rug=[.42, .6])
CHAPA_N = material_propio('forro-nave', 'chapa', color=[.56, .53, .46], losa=[1.6, .8], junta=.02, rejunte=[.08, .08, .075], relieve=.6, rug=[.5, .75])
PARDO = material_propio('acero-pardo', 'acero-pintado', color=[.155, .092, .067], rug=[.45, .65])
CHAPA_P = material_propio('chapa-parda', 'chapa', color=[.17, .11, .085], losa=[60, .25], junta=.03, rejunte=[.03, .02, .015], rug=[.5, .75])
HORM = material_propio('hormigon-pilar', 'hormigon', color=[1.02, 1.0, .93], losa=[60, 3.0], junta=.012, rug=[.45, .85])
GRIS = material_propio('gris-moneo', 'acero-pintado', color=[.25, .275, .295], rug=[.35, .5])
BLANCO = material_propio('blanco-llegadas', 'pintura', color=[.80, .80, .77], rug=[.35, .5])
ROJO = material_propio('puerta-roja', 'pintura', color=[.19, .018, .018], rug=[.25, .4])
PERS = material_propio('persiana', 'pintura', color=[.055, .035, .028], rug=[.4, .6])
TERRAZA = material_propio('solado-exterior', 'granito', color=[1.0, .96, .9], losa=[.6, .4])
LAMAS = material_propio('techo-embarque', 'techo-bandeja', color=[.50, .505, .50], losa=[2.4, .30], junta=.012, rejunte=[.03, .03, .03], metal=.3)
LUCERNA = material_propio('vidrio-lucernario', 'vidrio-mate', color=[.93, .95, .94], opacidad=.55, transmite=.8)


def nave():
    """Marco de la nave: eje y centro del edificio de 1892."""
    return marco(12, -274, GIRO)


def a_mundo(lx, lz):
    a = math.radians(GIRO)
    return 12 + lx * math.cos(a) + lz * math.sin(a), -274 - lx * math.sin(a) + lz * math.cos(a)


def anillos(contorno, perfil_, nombre='anillos', tapa_sup=None, **k):
    """Sube un contorno (x,z) por un perfil [(metido hacia dentro, y)…]: cornisas, mansardas y zócalos cerrados."""
    c = T._ccw(np.asarray(contorno, float) * [1, -1])
    m = Malla()
    filas = [[(p[0], y, -p[1]) for p in (dentro(c, d) if abs(d) > 1e-9 else c)] for d, y in perfil_]
    n = len(c)
    lad = np.linalg.norm(np.roll(c, -1, 0) - c, axis=1)
    ini = np.concatenate([[0], np.cumsum(lad)[:-1]])
    v = 0.
    for a, b, (d0, y0), (d1, y1) in zip(filas[:-1], filas[1:], perfil_[:-1], perfil_[1:]):
        dv = math.hypot(d1 - d0, y1 - y0)
        for i in range(n):
            j = (i + 1) % n
            u = lambda p, i=i: ini[i] + float(np.hypot(*(np.array([p[0], -p[2]]) - c[i])))
            m.cara([a[i], a[j], b[j], b[i]], [(u(a[i]), v), (u(a[j]), v), (u(b[j]), v + dv), (u(b[i]), v + dv)], 1 if k.get('curvo') else 0)
        v += dv
    k.pop('curvo', None)
    if tapa_sup:
        m.mat = tapa_sup
        m.cara(filas[-1])
    return m.objeto(nombre, **k)


def caja_m(m, x0, x1, y0, y1, z0, z1, b=.012, sin=''):
    return m.caja(x0, x1, y0, y1, z0, z1, b, sin)


# ---------------------------------------------------------------------------
# Curva de la cubierta: dos arcos de radio 50 m que se cortan en la clave (figs. 5.247 y 5.254)
# ---------------------------------------------------------------------------
_A, _B = np.array([0., CLAVE]), np.array([ML + .5, 12.75])
_c = float(np.linalg.norm(_B - _A))
_s = 2.0
_R = (_c * _c / 4 + _s * _s) / (2 * _s)
_t = (_B - _A) / _c
_nn = np.array([-_t[1], _t[0]])
_nn = _nn if _nn[1] > 0 else -_nn
_O = (_A + _B) / 2 + _nn * (_s - _R)


def y_cub(x, baja=0.):
    """Altura del trasdós a la distancia x del eje, rebajado `baja` metros en la normal."""
    r = _R - baja
    d = r * r - (abs(x) - _O[0]) ** 2
    return _O[1] + math.sqrt(max(d, 0.))


def curva(n=14, baja=0., x0=0., x1=None):
    """Puntos (x, y) de media cubierta, de la clave hacia el alero, a pasos iguales de arco."""
    x1 = _B[0] if x1 is None else x1
    r = _R - baja
    a0, a1 = math.asin((x0 - _O[0]) / r), math.asin(min(1, (x1 - _O[0]) / r))
    return [(_O[0] + r * math.sin(a), _O[1] + r * math.cos(a)) for a in np.linspace(a0, a1, n + 1)]


def entera(n=14, baja=0., x1=None):
    d = curva(n, baja, 0., x1)
    y0 = y_cub(0, baja)
    d[0] = (0., y0)
    return [(-x, y) for x, y in d[::-1]] + d[1:]


# ---------------------------------------------------------------------------
# 1. Nave: arcos, celosías, correas, forro, cobre y lucernario
# ---------------------------------------------------------------------------
def arco_principal():
    """Arco de Palacio en celosía roblonada: cordones de dos angulares, montantes y diagonales, y pata adosada al muro."""
    canto = .92
    S = curva(20, .22, 0., 24.25)                               # cordón superior, bajo las correas
    S[0] = (0., y_cub(0, .22))
    I = []
    for i, (x, y) in enumerate(S):
        xi = x if i == 0 else x - canto * (x - _O[0]) / (_R - .22)
        yi = y - canto * (y - _O[1]) / (_R - .22)
        I.append((max(xi, 0.) if i else 0., yi))
    # la pata: el cordón interior gira hasta la vertical y baja a la faja de terracota
    corte = next(i for i, p in enumerate(I) if p[0] > 18.6)
    p0 = np.array(I[corte])
    d0 = np.array(I[corte]) - np.array(I[corte - 1])
    d0 /= np.linalg.norm(d0)
    p2, xp = np.array([23.28, 8.9]), 23.28
    k = (xp - p0[0]) / d0[0]
    p1 = p0 + d0 * k
    cur = [tuple((1 - t) ** 2 * p0 + 2 * t * (1 - t) * p1 + t * t * p2) for t in np.linspace(0, 1, 9)]
    I = I[:corte] + cur + [(xp, 8.15), (xp, IMP1 + .02)]
    # cordón exterior: hasta el alero y luego pegado al muro
    top = S[-1]
    Se = S[:corte] + [tuple(p) for p in S[corte:]]
    # montantes: reparte el exterior con tantos nudos como el interior
    resto = len(I) - corte
    ext = np.array(Se[corte:] + [(24.27, 12.2), (24.27, 10.5), (24.27, 9.3), (24.27, 8.15), (24.27, IMP1 + .02)])
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(ext, axis=0), axis=1))])
    li = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.array(I[corte:]), axis=0), axis=1))])
    q = li / li[-1] * L[-1]
    Se = Se[:corte] + [tuple(np.array([np.interp(v, L, ext[:, j]) for j in (0, 1)])) for v in q]
    m = Malla(HIERRO)
    for sg in (1, -1):
        A, B = [(sg * x, y, 0.) for x, y in I], [(sg * x, y, 0.) for x, y in Se]
        barras = []
        for i in range(1, len(A)):
            barras.append((A[i], B[i], '2L60x6'))
            barras.append((B[i - 1], A[i], 'L60x7') if i % 2 else (A[i - 1], B[i], 'L60x7'))
        T._celosia(m, [A[::-sg] if sg < 0 else A, B[::-sg] if sg < 0 else B], barras, '2L100x10', .20, 3, canto)
    m.extruir(perfil('2L60x6')[0], [(0, I[0][1], 0), (0, Se[0][1], 0)], (0, 0, 1))
    # platabandas de los cordones
    for C in (I, Se):
        c = [(-x, y, 0.) for x, y in C[::-1]] + [(x, y, 0.) for x, y in C[1:]]
        m.extruir([(-.008, -.13), (.008, -.13), (.008, .13), (-.008, .13)], c, (0, 0, 1))
    return m


def celosia_recta(L, h, n, cordon='2L80x8', diag='L50x6'):
    """Viga de celosía en cruz a lo largo de z local, colgada de y = 0 hacia abajo."""
    m = Malla(HIERRO)
    c = cercha_z(m, L, h, n, cordon, diag)
    return c


def cercha_z(m, L, h, n, cordon, diag):
    zs = np.linspace(-L / 2, L / 2, n + 1)
    for y in (0., -h):
        for s in T._perf(cordon):
            s = np.asarray(s) * [1, 1 if y < 0 else -1]
            m.extruir(s, [(0, y, zs[0]), (0, y, zs[-1])])
        m.extruir([(-.085, -.006), (.085, -.006), (.085, .006), (-.085, .006)], [(0, y + (.05 if y == 0 else -.03), zs[0]), (0, y + (.05 if y == 0 else -.03), zs[-1])])
    for i in range(n):
        a, b = zs[i], zs[i + 1]
        for dx, p, q in ((-.012, (0, 0, a), (0, -h, b)), (.012, (0, -h, a), (0, 0, b))):
            m.extruir(perfil(diag)[0], [(dx, p[1], p[2]), (dx, q[1], q[2])], (1, 0, 0), tapas=(False, False))
    return m


def nave_cubierta():
    k = dict(nivel='P0', parte='cover')
    with nave(), capa(**k):
        # Arcos principales
        repetir(arco_principal().objeto('arco principal', luz=0), [(0, 0, z) for z in ARCOS[1:-1]] + [(0, 0, ARCOS[0] + .75), (0, 0, ARCOS[-1] - .6)], 'arco principal')
        # Celosías longitudinales entre arcos
        XS = [7.0, 11.7, 16.0, 20.0]
        vanos = [(a + b) / 2 for a, b in zip(ARCOS[:-2], ARCOS[1:-1])]
        for tramo, zz, nom in ((PASO, vanos, 'celosía'), (ARCOS[-1] - ARCOS[-2], [(ARCOS[-1] + ARCOS[-2]) / 2], 'celosía larga')):
            for x in XS:
                a = math.degrees(math.asin((x - _O[0]) / _R))
                m = cercha_z(Malla(HIERRO), tramo - .3, .74, int(round(tramo / 1.0)), '2L70x7', 'L45x5')
                # se inclina según la normal de la cubierta
                t = math.radians(a)
                y = y_cub(x, .26)
                xx = _O[0] + (_R - .26) * math.sin(t)
                for sg in (1, -1):
                    q = Malla(HIERRO)
                    q.F = list(m.F)
                    q.V = [(sg * xx + (vx * math.cos(t) + vy * math.sin(t) * sg), y + (-vx * math.sin(t) * sg + vy * math.cos(t)), vz) for vx, vy, vz in m.V]
                    repetir(q.objeto(nom, luz=0), [(0, 0, z) for z in zz], '%s %g' % (nom, sg * x))
        # Correas curvas (cinco por vano) y rastreles
        cor = Malla(HIERRO)
        for sg in (1, -1):
            c = [(sg * x, y, 0.) for x, y in curva(12, .16, 6.9, 24.6)]
            cor.extruir([(-.045, -.07), (.045, -.07), (.045, -.058), (.006, -.058), (.006, .07), (-.006, .07), (-.006, -.058), (-.045, -.058)], c, (0, 1, 0))
        sit = [z0 + VENT * (j + .5) for z0 in ARCOS[:-1] for j in range(5 if z0 != ARCOS[-2] else 6)]
        repetir(cor.objeto('correa curva', luz=0), [(0, 0, z) for z in sit], 'correa curva')
        L = Z_FIN - Z_VID
        ras = Malla(HIERRO)
        cu = curva(15, .085, 7.4, 24.4)
        for sg in (1, -1):
            for x, y in cu:
                ras.caja(sg * x - .022, sg * x + .022, y - .035, y + .02, Z_VID + .4, 72.6, 0, '+y -z +z')
        ras.objeto('rastreles', luz=0)
        # Forro interior y cobre exterior
        tr = [Z_VID] + ARCOS[1:-1] + [Z_FIN]
        for sg in (1, -1):
            f = Malla(CHAPA_N)
            pin, pex = curva(16, .06, 6.9), curva(16, 0., 6.9, _B[0] + .55)
            for z0, z1 in zip(tr[:-1], tr[1:]):
                la = 0.
                for (xa, ya), (xb, yb) in zip(pin[:-1], pin[1:]):
                    dl = math.hypot(xb - xa, yb - ya)
                    p = [(sg * xa, ya, z0), (sg * xa, ya, z1), (sg * xb, yb, z1), (sg * xb, yb, z0)]
                    uv = [(la, z0), (la, z1), (la + dl, z1), (la + dl, z0)]
                    f.cara(p[::-1] if sg > 0 else p, uv[::-1] if sg > 0 else uv, 1)       # mira hacia abajo
                    la += dl
            f.objeto('forro', luz=2)
            c = Malla(COBRE)
            for z0, z1 in zip(tr[:-1], tr[1:]):
                la = 0.
                for (xa, ya), (xb, yb) in zip(pex[:-1], pex[1:]):
                    dl = math.hypot(xb - xa, yb - ya)
                    p = [(sg * xa, ya, z0), (sg * xa, ya, z1), (sg * xb, yb, z1), (sg * xb, yb, z0)]
                    uv = [(z0, la), (z1, la), (z1, la + dl), (z0, la + dl)]
                    c.cara(p if sg > 0 else p[::-1], uv if sg > 0 else uv[::-1], 1)
                    la += dl
            c.objeto('cobre', luz=1)
            # alero y canalón
            xa, ya = pex[-1]
            Malla(COBRE).extruir([(sg * -.02, -.02), (sg * .30, -.02), (sg * .30, .20), (sg * .27, .20), (sg * .27, .02), (sg * -.02, .02)] if sg > 0 else
                                 [(-.30, -.02), (.02, -.02), (.02, .02), (-.27, .02), (-.27, .20), (-.30, .20)],
                                 [(sg * xa, ya - .12, Z_ALA), (sg * xa, ya - .12, Z_CAB)]).objeto('canalón', luz=1)
        # juntas alzadas del cobre
        j = Malla(COBRE)
        for sg in (1, -1):
            j.extruir([(-.012, 0), (.012, 0), (.008, .05), (-.008, .05)], [(sg * x, y, 0) for x, y in (curva(12, 0., 6.9, _B[0] + .5))], (0, 1, 0), tapas=(False, False))
        n = int((Z_FIN - Z_VID) / .92)
        repetir(j.objeto('junta de cobre', luz=0), [(0, 0, Z_VID + .5 + i * (Z_FIN - Z_VID - 1) / n) for i in range(n + 1)], 'junta de cobre')
        lucernario_nave()


def lucernario_nave():
    """Lucernario corrido: 14 m de ancho y 117 de largo [O], levantado sobre la cubierta, con barras y cuchillos."""
    z0, z1, a, alza = -59.0, 57.5, 6.95, .55
    L = z1 - z0
    ys = lambda x: y_cub(x) + alza
    xs = [0, 1.16, 2.32, 3.48, 4.64, 5.80, a]
    v, b = Malla(LUCERNA), Malla(HIERRO)
    tr = [z0] + [q for q in ARCOS if z0 + 2 < q < z1 - 2] + [z1]
    for sg in (1, -1):
        for xa, xb in zip(xs[:-1], xs[1:]):
            for q0, q1 in zip(tr[:-1], tr[1:]):
                p = [(sg * xa, ys(xa), q0), (sg * xa, ys(xa), q1), (sg * xb, ys(xb), q1), (sg * xb, ys(xb), q0)]
                v.cara(p if sg > 0 else p[::-1])
        for x in xs[1:]:
            h = .11 if x not in (3.48, a) else .20
            b.caja(sg * x - .03, sg * x + .03, ys(x) - h, ys(x) + .03, z0, z1, 0, '-z +z')
        # zócalo vertical del lucernario
        q = [(sg * a, y_cub(a) - .15, z0), (sg * a, y_cub(a) - .15, z1), (sg * a, ys(a), z1), (sg * a, ys(a), z0)]
        b.cara(q)
        b.cara([(x - sg * .08, y, z) for x, y, z in q][::-1])
    b.caja(-.05, .05, ys(0) - .2, ys(0) + .10, z0, z1, 0, '-z +z')
    for z, s in ((z0, -1), (z1, 1)):
        c = [(-x, ys(x) if x < a else ys(a)) for x in xs[::-1]] + [(x, ys(x)) for x in xs[1:]]
        d = [(x, y_cub(x) - .15) for x in xs[::-1]] + [(-x, y_cub(x) - .15) for x in xs[1:]]
        p = [(x, y, z) for x, y in c + d]
        b.cara(p[::-1] if s > 0 else p)
        b.cara([(x, y, z - s * .06) for x, y, _ in p] if s > 0 else [(x, y, z - s * .06) for x, y, _ in p][::-1])
    # tapa ciega de cubierta a los dos extremos, donde no hay lucernario
    f, c = Malla(CHAPA_N), Malla(COBRE)
    for q0, q1 in ((Z_VID, z0), (z1, Z_FIN)):
        for sg in (1, -1):
            for xa, xb in zip(xs[:-1], xs[1:]):
                p = [(sg * xa, y_cub(xa, .06), q0), (sg * xa, y_cub(xa, .06), q1), (sg * xb, y_cub(xb, .06), q1), (sg * xb, y_cub(xb, .06), q0)]
                f.cara(p[::-1] if sg > 0 else p)
                p = [(x, y + .06, z) for x, y, z in p]
                c.cara(p if sg > 0 else p[::-1])
    v.objeto('lucernario vidrio', luz=0)
    b.objeto('lucernario barras', luz=0)
    f.objeto('forro extremos', luz=2)
    c.objeto('cobre extremos', luz=1)
    # barras transversales de vidrio
    t = Malla(HIERRO)
    for sg in (1, -1):
        t.extruir([(-.016, -.05), (.016, -.05), (.016, .02), (-.016, .02)], [(sg * x, ys(x), 0) for x in xs], (0, 1, 0), tapas=(False, False))
    n = int(L / .80)
    repetir(t.objeto('barra lucernario', luz=0), [(0, 0, z0 + L * i / n) for i in range(1, n)], 'barra lucernario')
    # pasarela de mantenimiento con barandilla por el caballete del cobre (se ve desde la glorieta)
    for sg in (1, -1):
        cam = [(sg * x, y_cub(x) + .02, Z_VID + .5) for x in (1.5, 5, 9, 13, 17, 20.5, 23.5)]
        barandilla_acero(cam, .75, paso=2.2, barrotes=0, nombre='barandilla de cubierta', material=VERDE, luz=0)


# ---------------------------------------------------------------------------
# Ayudas de fábrica
# ---------------------------------------------------------------------------
def en_muro(a, b, y=0.):
    """Marco de una fachada de a a b: x = avance, y = altura, +z = hacia fuera (igual que muro())."""
    d = np.subtract(b, a)
    return marco(a[0], a[1], math.degrees(math.atan2(-d[1], d[0])), y)


def largo(a, b):
    return float(np.linalg.norm(np.subtract(b, a)))


def letras(texto, alto, fondo=.05, material='pintura', centro=True, paso=1.0, **k):
    """Rótulo corpóreo en el plano XY local mirando a +z, con la línea de base en y = 0."""
    from parodia import parodia
    texto = parodia(texto)
    c = T.bpy.data.curves.new('txt', 'FONT')
    import tipos
    fuente, cuerpo, _ = tipos.elige(texto, alto, None, 680)
    c.font = T.bpy.data.fonts.load(fuente, check_existing=True)
    c.body, c.size, c.extrude, c.resolution_u, c.space_character = texto, cuerpo, fondo / 2, 3, paso
    c.align_x = 'CENTER' if centro else 'LEFT'
    o = T.bpy.data.objects.new('txt', c)
    T.bpy.context.scene.collection.objects.link(o)
    T.bpy.context.view_layer.update()
    me = o.evaluated_get(T.bpy.context.evaluated_depsgraph_get()).to_mesh()
    m = Malla(material)
    V = [tuple(v.co) for v in me.vertices]
    for p in me.polygons:
        if p.normal.z < -.5:
            continue                                            # la espalda no se ve
        m.cara([(V[i][0], V[i][1], V[i][2] + fondo / 2) for i in p.vertices])
    T.bpy.data.objects.remove(o)
    return m.objeto('letras', **{'luz': 0, **k})


def dentellones(n, paso, y, w=.15, h=.30, v=.13, mat=None):
    """Tira de n ménsulas escalonadas de ladrillo o piedra, centrada en x = 0."""
    m = Malla(mat or TERRA)
    for i in range(n):
        x = (i - (n - 1) / 2) * paso
        m.caja(x - w / 2, x + w / 2, y + h * .45, y + h, 0, v, .006, '-z +y')
        m.caja(x - w * .36, x + w * .36, y, y + h * .45, 0, v * .55, .006, '-z +y')
    return m


def aspas(largo_, y0, y1, n, v=.05, mat=None):
    """Faja calada de terracota: marco y aspas en relieve (la del antepecho de toda la estación)."""
    m = Malla(mat or TERRA)
    h = y1 - y0
    m.caja(-largo_ / 2, largo_ / 2, y0, y0 + .07, 0, v, .004, '-z -x +x')
    m.caja(-largo_ / 2, largo_ / 2, y1 - .07, y1, 0, v, .004, '-z -x +x')
    a = (largo_ - .24) / n
    for i in range(n):
        x0, x1 = -largo_ / 2 + .12 + a * i, -largo_ / 2 + .12 + a * (i + 1)
        for p, q in (((x0, y0 + .07), (x1, y1 - .07)), ((x0, y1 - .07), (x1, y0 + .07))):
            m.extruir([(-.028, 0), (.028, 0), (.028, v * .8), (-.028, v * .8)], [(*p, 0), (*q, 0)], (0, 0, 1), tapas=(False, False))
    for sx in (-1, 1):
        m.caja(sx * largo_ / 2 - sx * .12, sx * largo_ / 2, y0 + .07, y1 - .07, 0, v, .004, '-z -y +y')
    return m


def hueco_alto(s, w=.86, sep=.56):
    """Ventana geminada de la planta alta: dos huecos con parteluz (fig. 5.92)."""
    return [ventana(s + d, w, 3.75, alfeizar=7.50, abierta=True, vierteaguas=False) for d in (-sep, sep)]


def hueco_bajo(s, w=2.08, h=5.67):
    return puerta(s, w, h, arco=.29, abierta=True)


def columnillas():
    """Las tres columnillas de piedra de cada ventana geminada, con basa, capitel y salmer."""
    m = Malla(PIED)
    for x in (-1.10, 0., 1.10):
        m.torno([(.125, 0), (.125, .08), (.10, .13), (.085, .17), (.078, 1.2), (.074, 2.18), (.09, 2.21), (.075, 2.25), (.10, 2.38), (.135, 2.44)], x, .03, 10, y=7.55)
        m.caja(x - .15, x + .15, 9.99, 10.10, -.10, .19, .006, '-z')
        m.caja(x - .13, x + .13, 10.10, 10.36, -.10, .10, .006, '-z')
        m.caja(x - .14, x + .14, 7.44, 7.56, -.10, .19, .006, '-z')
    m.caja(-1.32, 1.32, 11.25, 11.42, -.02, .07, .006, '-z')             # dintel
    return m


def carpinteria_alta(mat=PERS):
    """Hoja de la ventana alta con su persiana de librillo recogida a los lados."""
    m = Malla(mat)
    for c in (-.56, .56):
        a, b, y0, y1, z = c - .43, c + .43, 7.50, 11.25, -.22
        for p in ((a, a + .06, y0, y1), (b - .06, b, y0, y1), (c - .03, c + .03, y0, y1)):
            m.caja(*p, z - .05, z, .004, '-z -y +y')
        for y in (y0, 8.75, 10.05, y1 - .07):
            m.caja(a, b, y, y + .07, z - .05, z, .004, '-z -x +x')
        m.mat = 'vidrio'
        m.cara([(a, y0, z - .03), (b, y0, z - .03), (b, y1, z - .03), (a, y1, z - .03)])
        m.mat = mat
    return m


def persianas():
    """Contraventanas de lamas de madera oscura, por fuera."""
    m = Malla(PERS)
    for c in (-.56, .56):
        for a, b in ((c - .42, c - .14), (c + .14, c + .42)):
            for p in ((a, a + .035), (b - .035, b)):
                m.caja(p[0], p[1], 7.53, 10.85, -.14, -.10, .003, '-z')
            for y in np.arange(7.6, 10.8, .13):
                m.cara([(a + .035, y, -.105), (b - .035, y, -.105), (b - .035, y + .085, -.135), (a + .035, y + .085, -.135)])
    return m


def portada_roja():
    """Puerta exterior de fundición y madera: zócalo, hojas con cuarterones, faja de rótulo y montante en arco."""
    m = Malla(ROJO)
    a, b, z = -1.04, 1.04, -.30
    arc = arco(b - .08, a + .08, 5.30, .24, 10)
    m.extruir([(-.04, 0), (.04, 0), (.04, .10), (-.04, .10)], [(b - .05, 0, z), (b - .05, 5.32, z)] + [(x, y, z) for x, y in arc[1:-1]] + [(a + .05, 5.32, z), (a + .05, 0, z)], (0, 0, 1), tapas=(False, False))
    for y0, y1, v in ((0, .75, .10), (3.02, 3.62, .13), (3.62, 3.70, .17), (2.92, 3.02, .16), (4.42, 4.48, .08)):
        m.caja(a + .08, b - .08, y0, y1, z, z + v, .008, '-x +x -z -y' if y0 == 0 else '-x +x -z')
    for x in (-.5, 0, .5):
        m.caja(x - (.05 if x == 0 else .03), x + (.05 if x == 0 else .03), .75, 2.92, z, z + .09, .005, '-y +y -z')
        m.caja(x - .025, x + .025, 3.70, 5.36, z, z + .07, .005, '-y +y -z')
    m.caja(a + .08, b - .08, 1.05, 1.12, z, z + .07, .005, '-x +x -z')
    for x0, x1 in ((a + .12, -.54), (-.46, -.06), (.06, .46), (.54, b - .12)):
        m.caja(x0, x1, .12, .66, z + .10, z + .125, .012, '-z')
    m.mat = 'vidrio'
    m.cara([(a + .05, .75, z + .03), (b - .05, .75, z + .03), (b - .05, 5.50, z + .03), (a + .05, 5.50, z + .03)])
    return m


def escaparate():
    """Cierre interior de los bajos: vidrio con carpintería gris, canto del entresuelo y barandilla arriba (fig. 5.92)."""
    m = Malla(GRIS)
    a, b, z = -1.04, 1.04, -.62
    for x in (a, b - .06):
        m.caja(x, x + .06, 0, 5.4, z - .08, z, .004, '-y -z')
    m.caja(a, b, 2.92, 3.42, z - .10, z + .04, .01, '-x +x -z')
    m.caja(a, b, 2.30, 2.36, z - .07, z, .004, '-x +x -z')
    m.caja(-.03, .03, 0, 2.92, z - .07, z, .004, '-y +y -z')
    m.caja(a, b, 0, .14, z - .08, z + .01, .004, '-x +x -z -y')
    for i in range(5):                                          # barandilla del entresuelo
        m.extruir(perfil('tubo22:6')[0], [(a, 3.56 + .19 * i, z + .06), (b, 3.56 + .19 * i, z + .06)], tapas=(False, False))
    m.extruir(perfil('tubo50:8')[0], [(a, 4.52, z + .08), (b, 4.52, z + .08)], tapas=(False, False))
    for x in (-.7, 0, .7):
        m.caja(x - .025, x + .025, 3.42, 4.5, z + .03, z + .09, 0, '-y')
    m.mat = 'vidrio'
    m.cara([(a, .14, z - .04), (b, .14, z - .04), (b, 2.92, z - .04), (a, 2.92, z - .04)])
    return m


def zocalo_machon(w, h=1.02, v=.07):
    """Zócalo de granito gris de los machones, con rebaje superior."""
    m = Malla(ZOC)
    m.caja(-w / 2 - v, w / 2 + v, 0, h - .1, -.86, v, .015, '-y')
    m.caja(-w / 2 - v * .4, w / 2 + v * .4, h - .1, h, -.86, v * .5, .01, '-y')
    return m


def molduras_muro(L, alero=True, faja=True, x0=0., x1=None):
    """Fajas y cornisa corridas en el marco del muro."""
    x1 = L if x1 is None else x1
    cam = lambda y: [(x1, y, 0), (x0, y, 0)]
    if faja:
        moldura([(0, 0), (.10, .02), (.12, .07), (.17, .10), (.17, .17), (0, .17)], cam(IMP0), nombre='imposta', material=TERRA)
        moldura([(0, 0), (.08, .0), (.10, .05), (.20, .09), (.20, .17), (0, .19)], cam(IMP1 - .19), nombre='coronación de la faja', material=TERRA)
    if alero:
        moldura([(0, 0), (.05, .0), (.05, .10), (.09, .14), (.09, .20), (0, .22)], cam(11.62), nombre='listel', material=TERRA)
        moldura([(0, 0), (.15, .0), (.15, .10), (.24, .16), (.24, .20), (0, .20)], cam(12.26), nombre='repisa', material=TERRA)
        moldura([(0, 0), (.30, .0), (.30, .09), (.42, .17), (.44, .30), (0, .34)], cam(12.79), nombre='cornisa', material=TERRA)


CENTROS = [ARCO0 + VENT * (n + .5) for n in range(3, 43)]
PASOS = {1: [z for z in CENTROS if -14.5 < z < -7 or 2 < z < 10], -1: [z for z in CENTROS if 5 < z < 21.6 or -44.6 < z < -31.4]}     # pasillos de acceso
CORTES = [Z_ALA, ARCOS[2], ARCOS[4], ARCOS[6], ARCOS[8], Z_CAB]


def alas():
    """Naves laterales: muro al jardín, muro a la calle, forjados y cubierta."""
    with nave():
        for sg in (1, -1):
            # muro a la nave
            for parte, X, haz in (('base', ML, 'nave'), ('cover', X_ALA, 'calle')):
                fuera = (haz == 'nave') == (sg > 0)              # ¿avanza hacia +z?
                with capa(nivel='P0', parte=parte):
                    for z0, z1 in zip(CORTES[:-1], CORTES[1:]):
                        a, b = ((sg * X, z0), (sg * X, z1)) if fuera else ((sg * X, z1), (sg * X, z0))
                        hs = []
                        for z in CENTROS:
                            if z0 < z < z1:
                                s = z - z0 if fuera else z1 - z
                                hs += [hueco_bajo(s)] + hueco_alto(s)
                        muro(a, b, 0, ALERO, .86, hs, LAD, 'yeso', remates=(z0 == Z_ALA, z1 == Z_CAB) if fuera else (z1 == Z_CAB, z0 == Z_ALA), bisel=.012, nombre='muro ' + haz, jambas=LAD,
                             luz=5 if haz == 'nave' else 3)
                    a, b = ((sg * X, Z_ALA), (sg * X, Z_CAB)) if fuera else ((sg * X, Z_CAB), (sg * X, Z_ALA))
                    L = largo(a, b)
                    with en_muro(a, b):
                        S = [(z - Z_ALA) if fuera else (Z_CAB - z) for z in CENTROS]
                        paso = [(z - Z_ALA) if fuera else (Z_CAB - z) for z in PASOS[sg]]
                        molduras_muro(L)
                        n_ = '%s %d' % (haz, sg)
                        repetir(aspas(VENT, IMP0 + .20, IMP1 - .22, 5).objeto('aspas', luz=0), [(s, 0, 0) for s in S], 'aspas ' + n_)
                        repetir(dentellones(10, VENT / 10, 11.90, .15, .34, .12).objeto('dentellones', luz=0), [(s, 0, 0) for s in S], 'dentellones ' + n_)
                        repetir(dentellones(6, VENT / 6, 12.46, .20, .33, .24).objeto('ménsulas', luz=0), [(s, 0, 0) for s in S], 'ménsulas ' + n_)
                        repetir(columnillas().objeto('columnillas', luz=0), [(s, 0, 0) for s in S], 'columnillas ' + n_)
                        repetir(carpinteria_alta().objeto('ventana alta', luz=0), [(s, 0, 0) for s in S], 'ventana alta ' + n_)
                        repetir(zocalo_machon(VENT - 2.08).objeto('zócalo', luz=0), [(s + VENT / 2, 0, 0) for s in S[:-1]] , 'zócalo ' + n_)
                        cie = escaparate() if haz == 'nave' else portada_roja()
                        repetir(cie.objeto('cierre', luz=0), [(s, 0, 0) for s in S if s not in paso], 'cierre ' + n_)
                        if haz == 'calle':
                            repetir(persianas().objeto('persianas', luz=0), [(s, 0, 0) for s in S], 'persianas ' + n_)
                        else:
                            # machón gris bajo cada arco y luminaria de pared
                            p = Malla(HIERRO)
                            p.caja(-.47, .47, .95, IMP1 + .02, .02, .34, .03, '-z -y')
                            p.caja(-.55, .55, IMP1 - .22, IMP1 + .04, .02, .62, .03, '-z')
                            p.mat = ZOC
                            p.caja(-.56, .56, 0, .95, 0, .42, .03, '-z -y')
                            repetir(p.objeto('machón', luz=0), [((z - Z_ALA) if fuera else (Z_CAB - z), 0, 0) for z in ARCOS[1:-1]], 'machón ' + n_)
            # interior de las alas: suelo, entresuelo, planta alta y techo
            cont = [(sg * (ML + .86), Z_ALA), (sg * (ML + .86), Z_CAB), (sg * (X_ALA - .86), Z_CAB), (sg * (X_ALA - .86), Z_ALA)]
            with capa(nivel='P0', parte='base'):
                solado(cont, 0, material=SUELO_N, luz=3)
                forjado([(sg * (ML + 1.6), Z_ALA), (sg * (ML + 1.6), Z_CAB), (sg * (X_ALA - .9), Z_CAB), (sg * (X_ALA - .9), Z_ALA)], 3.42, .42, suelo='terrazo', bajo='techo-placa', luz=1)
                tab = [q for q in (ARCOS[1], ARCOS[2] - 1.6, PASOS[sg][0] - VENT / 2, PASOS[sg][-1] + VENT / 2, ARCOS[7], 58.2)]
                if sg < 0:
                    tab += [-31.3, 5.2]
                for z in tab:                                   # tabiques entre locales
                    caja(sg * (ML + X_ALA) / 2, 0, z, X_ALA - ML - 1.9, 5.9, .2, material='yeso', sin='-y', luz=1)
            with capa(nivel='P0', parte='cover'):
                forjado(cont, 6.35, .40, suelo='madera', bajo='yeso', luz=1)
                techo(cont, 12.75, material='yeso', luz=1)
                xi, xe = sg * (ML - .05), sg * (X_ALA + .42)
                xm = (xi + xe) / 2
                z0, z1, hc, ya = Z_ALA + .2, Z_CAB, 2.35, ALERO + .02
                if sg > 0:
                    faldon((xe, ya, z1), (xe, ya, z0), (xm, ya + hc, z0), (xm, ya + hc, z1), material=None, encima=COBRE, luz=1, junta=1.1, nombre='faldón ala')
                    faldon((xi, ya, z0), (xi, ya, z1), (xm, ya + hc, z1), (xm, ya + hc, z0), material=None, encima=COBRE, luz=1, junta=1.1, nombre='faldón ala')
                else:
                    faldon((xe, ya, z0), (xe, ya, z1), (xm, ya + hc, z1), (xm, ya + hc, z0), material=None, encima=COBRE, luz=1, junta=1.1, nombre='faldón ala')
                    faldon((xi, ya, z1), (xi, ya, z0), (xm, ya + hc, z0), (xm, ya + hc, z1), material=None, encima=COBRE, luz=1, junta=1.1, nombre='faldón ala')
                for z, s in ((z0, -1), (z1, 1)):
                    p = [(xi, ya - .2, z), (xe, ya - .2, z), (xe, ya, z), (xm, ya + hc, z), (xi, ya, z)]
                    Malla(LAD).cara(p if s * sg > 0 else p[::-1]).objeto('hastial ala', luz=1)
            # luz de los locales
            for z in np.arange(Z_ALA + 6, Z_CAB - 3, 9.6):
                with capa(nivel='P0', parte='services'):
                    luz_panel(sg * 31.5, 2.97, z, 6, 1.2, 7000, (1, .86, .68))
                    luz_panel(sg * 31.5, 5.9, z, 6, .6, 2600, (1, .9, .76))
        marquesinas_nave()


def marquesinas_nave():
    """Marquesinas de hierro y vidrio a lo largo de las dos alas, por la calle [O]: 4,4 m de vuelo a 6 m."""
    for sg in (1, -1):
        with capa(nivel='P0', parte='cover'):
            m = Malla(VERDE)
            x0, x1 = X_ALA + .05, 44.4
            m.extruir([(-.05, -.10), (.05, -.10), (.05, .10), (-.05, .10)], [(sg * x0, 6.0, 0), (sg * x1, 5.6, 0)], (0, 1, 0))
            m.extruir([(-.04, -.05), (.04, -.05), (.04, .05), (-.04, .05)], [(sg * x0, 4.7, 0), (sg * (x0 + .7), 4.85, 0), (sg * (x0 + 1.7), 5.35, 0), (sg * (x0 + 2.4), 5.74, 0)], (0, 1, 0))
            zs = [z + VENT / 2 for z in CENTROS[:-1:2]]
            repetir(m.objeto('ménsula marquesina', luz=0), [(0, 0, z) for z in zs], 'ménsula marquesina %d' % sg)
            q = Malla(VERDE)
            for t in (0, .5, 1):
                x, y = x0 + (x1 - x0) * t, 6.12 - .4 * t
                q.caja(sg * x - .04, sg * x + .04, y - .06, y + .06, zs[0] - 1.6, zs[-1] + 1.6, .005)
            q.caja(sg * x1 - .015, sg * x1 + .015, 5.44, 5.86, zs[0] - 1.6, zs[-1] + 1.6, 0)
            q.mat = LUCERNA
            p = [(sg * x0, 6.19, zs[0] - 1.6), (sg * x0, 6.19, zs[-1] + 1.6), (sg * x1, 5.79, zs[-1] + 1.6), (sg * x1, 5.79, zs[0] - 1.6)]
            q.cara(p if sg > 0 else p[::-1])
            q.objeto('marquesina', luz=0)


# ---------------------------------------------------------------------------
# 2. Cabecera a la glorieta: cuerpo bajo, torreones y vidriera
# ---------------------------------------------------------------------------
VANO_F = 3.77                                                  # crujía de la fachada (fig. 5.254: trece entre torreones)


def cuerpo_bajo():
    zf, zi = Z_FACH, Z_VID
    with nave():
        a, b = (24.6, zf), (-24.6, zf)                          # la calle está hacia -z
        L = largo(a, b)
        S = [L / 2 + VANO_F * i for i in range(-6, 7)]
        libres = [S[i] for i in (0, 1, 4, 5, 6, 7, 8, 11, 12)]
        with capa(nivel='P0', parte='cover'):
            muro(a, b, 0, IMP1 - .02, .86, [hueco_bajo(s) for s in S], LAD, 'yeso', bisel=.012, jambas=LAD, nombre='fachada cuerpo bajo', remates=(False, False))
            with en_muro(a, b):
                molduras_muro(L, alero=False)
                repetir(aspas(VANO_F, IMP0 + .20, IMP1 - .22, 6).objeto('aspas', luz=0), [(s, 0, 0) for s in S], 'aspas frente')
                repetir(dentellones(10, VANO_F / 10, IMP0 - .34, .16, .32, .12).objeto('dentellones', luz=0), [(s, 0, 0) for s in S], 'dentellones frente')
                repetir(zocalo_machon(VANO_F - 2.08).objeto('zócalo', luz=0), [(s + VANO_F / 2, 0, 0) for s in S[:-1]], 'zócalo frente')
                repetir(portada_roja().objeto('puerta roja', luz=0), [(s, 0, 0) for s in S if s not in libres], 'puerta frente')
                # montante fijo sobre los pasos abiertos
                m = Malla(ROJO)
                m.caja(-1.04, 1.04, 2.95, 3.65, -.34, -.18, .01, '-x +x')
                for x in (-.52, 0, .52):
                    m.caja(x - .03, x + .03, 3.65, 5.5, -.32, -.24, 0, '-y +y')
                m.mat = 'vidrio'
                m.cara([(-1.04, 3.65, -.28), (1.04, 3.65, -.28), (1.04, 5.6, -.28), (-1.04, 5.6, -.28)])
                repetir(m.objeto('montante', luz=0), [(s, 0, 0) for s in libres], 'montante frente')
            # terraza bajo la vidriera
            t = [(-24.6, zf + .3), (-24.6, zi - .1), (24.6, zi - .1), (24.6, zf + .3)]
            forjado(t, 6.95, .5, suelo=TERRAZA, bajo='yeso', nombre='terraza', luz=2)
            barandilla_acero([(24.3, IMP1, zf + .42), (-24.3, IMP1, zf + .42)], .95, paso=1.9, barrotes=0, material=GRIS, nombre='barandilla terraza', luz=0)
        with capa(nivel='P0', parte='base'):
            solado([(-ML, zf + .8), (-ML, zi + .5), (ML, zi + .5), (ML, zf + .8)], 0, material=SUELO_N, luz=3)
            # muro interior, bajo la vidriera
            a, b = (-ML, zi), (ML, zi)
            L = largo(a, b)
            a, b = b, a
            # mira al jardín (+z): avanza hacia -x… la derecha de -x es -z, así que va de -x a +x
            a, b = (-ML, zi + .86), (ML, zi + .86)
            S2 = [L / 2 + VANO_F * i for i in range(-6, 7)]
            muro(a, b, 0, IMP1 - .02, .86, [hueco_bajo(s) for s in S2], LAD, 'yeso', bisel=.012, jambas=LAD, nombre='muro bajo la vidriera')
            with en_muro(a, b):
                molduras_muro(L, alero=False)
                repetir(aspas(VANO_F, IMP0 + .20, IMP1 - .22, 6).objeto('aspas', luz=0), [(s, 0, 0) for s in S2], 'aspas testero')
                repetir(dentellones(10, VANO_F / 10, IMP0 - .34, .16, .32, .12).objeto('dentellones', luz=0), [(s, 0, 0) for s in S2], 'dentellones testero')
                repetir(zocalo_machon(VANO_F - 2.08).objeto('zócalo', luz=0), [(s + VANO_F / 2, 0, 0) for s in S2[:-1]], 'zócalo testero')
                repetir(escaparate().objeto('cierre', luz=0), [(S2[i], 0, 0) for i in (2, 3, 9, 10)], 'cierre testero')
        for x in (-20, -10, 0, 10, 20):
            luz_panel(x, 6.35, (zf + zi) / 2, 1.2, 1.2, 5000, (1, .88, .7), nivel='P0')


# 3. Pabellones, vidriera de la glorieta y encuentro con la ampliación
# ---------------------------------------------------------------------------
def torreones():
    """Remates de las alas. Los huecos repiten la pareja de columnillas de la nave."""
    with nave(), capa(nivel='P0', parte='cover'):
        for sg in (-1, 1):
            x0, x1 = sorted([sg * ML, sg * X_ALA])
            xc = (x0 + x1) / 2
            zc = (Z_FACH + Z_ALA) / 2
            recta = [(x1, Z_FACH), (x0, Z_FACH), (x0, Z_ALA), (x1, Z_ALA)]
            for j, (a, b) in enumerate(zip(recta[:-1], recta[1:])):
                L = largo(a, b)
                n = (5 if j == 0 else 6)
                S = [L * (k + .5) / n for k in range(n)]
                hs = [hueco_bajo(s) for s in S] + [v for s in S for v in hueco_alto(s)]
                muro(a, b, 0, ALERO, .76, hs, LAD, 'yeso', jambas=PIED, nombre='torreón de esquina', luz=3)
                with en_muro(a, b):
                    molduras_muro(L)
                    sitios = [(s, 0, 0) for s in S]
                    for g, nombre in [(columnillas(), 'columnillas'), (carpinteria_alta(), 'ventanas'),
                                      (aspas(L/n, IMP0 + .20, IMP1 - .22, 5), 'antepecho'),
                                      (dentellones(8, L/n/8, 12.45, .19, .33, .22), 'cornisa'),
                                      (portada_roja(), 'portadas')]:
                        repetir(g.objeto(nombre, luz=0), sitios, nombre + ' del torreón')
                    m = Malla(PIED)
                    m.caja(-.24, .24, 0, 12.86, -.05, .09, .01, '-z')
                    for y in np.arange(.3, 12.55, .42):
                        m.caja(-.25, .25, y, y+.365, .085, .138, .008, '-z')
                    m.caja(-.31, .31, 12.74, 13.23, -.05, .32, .012)
                    m.mat = TERRA
                    m.caja(-.32, .32, 13.12, 13.92, -.43, .14, .02)
                    m.caja(-.40, .40, 13.92, 14.06, -.46, .22, .012)
                    repetir(m.objeto('pilastras de esquina', luz=0), [(k*L/n, 0, 0) for k in range(n+1)])
            with capa(parte='base'):
                solado(recta, 0, material=SUELO_N, nombre='solado del torreón', luz=2)
            forjado(recta, 6.95, .48, suelo='terrazo', bajo='yeso', luz=2)
            forjado(recta, ALERO, .36, suelo='zinc', bajo='yeso', luz=1)
            anillos(recta, [(0,13.13), (0,13.48), (-.12,13.48), (-.12,13.6), (.4,13.6), (.4,13.13)], 'ático de piedra', material=PIED, luz=1)
            perfil_piz = [(.36, 13.16), (.47, 13.51), (.56, 14.22), (.86, 15.18),
                          (1.3, 15.9), (1.86, 16.4), (2.76, 16.69), (3.4, 16.73)]
            anillos(recta, perfil_piz, 'mansarda de escamas', tapa_sup=PIZ, material=PIZ, curvo=True, luz=3)
            for u, v in zip(recta, recta[1:] + recta[:1]):
                with en_muro(u, v):
                    L = largo(u, v)
                    m = Malla(VERDE)
                    for k in np.arange(0, L+.01, L/12):
                        m.extruir([(-.028,0),(.028,0),(.028,.073),(-.028,.073)],
                                  [(d + k*(L-2*d)/L,y,-d) for d,y in perfil_piz], (1,0,0))
                    m.objeto('gajos de la mansarda', luz=0)
            m = Malla(VERDE)
            for xx in (-.22,.22):
                for h in (.06, .94):
                    m.caja(-5, 5, h, h+.085, xx-.055, xx+.055)
                for k in np.arange(-5, 5.01, .5):
                    m.torno([(.043, 0), (.04, .99), (.09, 1.03), (.006, 1.34)], k, xx, 6)
            repetir(m.objeto('crestería de los pabellones', luz=0), [(xc, 16.73, zc)])
            # Mitad de la cuarta fachada, por encima de la cubierta del ala.
            caja(xc, 12.55, Z_ALA-.18, x1-x0, .60, .4, material=LAD, luz=1)


CRISTAL_NAVE = material_propio('vidriera-nave', 'vidrio', color=[.39, .53, .68], opacidad=.49, transmite=.71)


def vidriera(posterior=False):
    """Trama de hierro y paños verticales. El testero de 1992 lleva aspas, el de Carlos V, tracería."""
    z = 73.55 if posterior else Z_VID
    y0 = 11.7 if posterior else IMP1
    w = ML-.05
    with nave(), marco(0, z, 0 if posterior else 180), capa(nivel='P0', parte='cover'):
        vid, hier = Malla(CRISTAL_NAVE), Malla(VERDE)
        paso = w/14
        for i in range(-14, 14):
            a, b = paso*i, paso*(i+1)
            ya, yb = y_cub(a, .34), y_cub(b, .34)
            vid.cara([(a,y0,0), (b,y0,0), (b,yb,0), (a,ya,0)])
            for j in range(4):
                x = a+j*paso/4
                d = .055 if not j else .013
                hier.caja(x-d, x+d, y0, y_cub(x,.29), -d*1.6, d*1.55)
            h = max(ya, yb)
            if posterior:
                for k in range(max(1, round((min(ya,yb)-y0)/2.9))):
                    n = max(1, round((min(ya,yb)-y0)/2.9))
                    for s in (0, 1):
                        sec = [(-.022,-.02),(.022,-.02),(.022,.02),(-.022,.02)]
                        hier.extruir(sec, [(a,y0+(ya-y0)*(k+s)/n,.088),(b,y0+(yb-y0)*(k+1-s)/n,.088)], (0,0,1))
            else:
                x = (a+b)/2
                ym = y_cub(x,.86)
                for k in range(3):
                    cy = ym-.55-.61*k
                    r = .292 if not k else .227
                    hier.rejilla(lambda u,v:(x+(r-.067*v)*math.cos(math.tau*u),
                                            cy+(r-.067*v)*math.sin(math.tau*u), .135), 16, 1)
                for s in (-1,1):
                    hier.extruir([(-.03,-.03),(.03,-.03),(.03,.03),(-.03,.03)],
                                 [(x+s*.785,ym-.4,.14),(x,ym-2.36,.14)],(0,0,1))
        hier.caja(w-.05, w+.05, y0, y_cub(w,.31), -.09, .09)
        for y in (y0+.02, y0+.33, y0+1.15):
            hier.caja(-w,w,y,y+.09,-.1,.1)
        for dy in (0,.18,.43,.70):
            hier.extruir([(-.075,-.17),(.075,-.17),(.075,.17),(-.075,.17)],
                         [(x,y,.1) for x,y in entera(25, dy, w)], (0,0,1))
        vid.objeto('luneto de cabecera' if posterior else 'cristal de Carlos V', luz=0)
        hier.objeto('montantes y tracerías del testero', luz=0)
        if posterior:
            return
        # Escudo de MZA. Se ven la corona, las alas y el globo que corona la nave.
        m = Malla(VERDE)
        for s in (-1,1):
            m.cara([(s*x,y,.23) for x,y in [(0,8.29),(6.1,8.29),(4.2,8.98),(2.6,10.06),(1.6,11.38),(0,11.9)]][::s])
            m.cara([(s*x,y,.28) for x,y in [(0,24.9),(5.5,23.6),(5.45,25.89),(3.8,25.53),(1.65,26.4),(0,26.65)]][::s])
            for i in range(6):
                x = s*(.6+i*.88)
                y = 26.13-abs(x)*.25
                m.torno([(.12, y-.72), (.14,y), (.19,y+.13),(.02, y+.67)], x,.22,10)
        m.cara([(1.84*math.cos(a),10.55+1.98*math.sin(a),.258) for a in np.linspace(0, math.tau, 48, endpoint=False)])
        for r,cy in [(1.83,10.55),(.78,10.78)]:
            m.rejilla(lambda u,v:((r-.14*v)*math.cos(math.tau*u),cy+1.06*(r-.14*v)*math.sin(math.tau*u),.336),36,1)
        m.mat='bronce'
        m.torno([(.23,25.35),(.19,26.8),(.46,26.88),(.42,27.14),(.59,27.35),(.70,27.72),(.61,28.04),(.39,28.3),(.08,28.4),(.032,30.2)],0,.1,24)
        m.cara([(-.68,12.12,.315),(.68,12.12,.315),(.91,12.87,.315),(.3,12.59,.315),(0,13.1,.315),(-.3,12.59,.315),(-.91,12.87,.315)])
        m.objeto('escudo y globo de la antigua MZA', luz=0)
        with marco(0,.35,0,10.36):
            letras('MZA',.39,.06,'bronce',paso=.94)


def torre_horaria():
    """Torre de ladrillo del nuevo acceso de Moneo. Huella 7,56 m de lado."""
    with nave(), marco(36.36, 72.86), capa(nivel='P0', parte='cover'):
        caja(0,0,0,7.56,44.88,7.56,material=LAD, luz=4, nombre='torre del reloj')
        caja(0,0,0,7.82,1.3,7.82, material=ZOC, luz=2)
        caja(0,44.88,0,7.74,.12,7.74, material=PIED, luz=2)
        for giro in (0,90,180,270):
            with marco(0,0,giro):
                caja(0,37.42,3.8,6.53,6.53,.1,material='tipografia',luz=2,nombre='esfera cuadrada')
                caja(0,37.11,4,6.75,.23,.55,material=PARDO,luz=2)
                J.reloj('P0',0,40.68,3.85,3.20,aro='tipografia',numerado=False)
                for y in (4,8,12.4,16.3,20,24,28,32,36):
                    caja(-2.51,y,3.8,.74,2.2,.09,material=PERS,luz=1)
                    caja(-2.51,y,3.86,.69,2.15,.036,material='vidrio',luz=0)
                luz_foco(0,37.36,4.78,2300,(1,.86,.54),hacia=(0,1,-.28),angulo=72,radio=.17,nivel='P0')


# 4. El edificio de salidas. Todas las cotas horizontales se dan en el sistema
#    de ejes de las vías, salvo las que están dentro de nave().
# ---------------------------------------------------------------------------
def pol_nave(x0, z0, x1, z1):
    return Polygon([a_mundo(x,z) for x,z in [(x0,z0), (x1,z0), (x1,z1), (x0,z1)]])


def sesgado(x0, z0, x1, z1):
    return Polygon([(x,z+TG*x) for x,z in [(x0,z0),(x1,z0),(x1,z1),(x0,z1)]])


def registro(x, z, r, altura, nivel='P0'):
    if not hasattr(E, 'obstaculos'):
        E.obstaculos=[]
    E.obstaculos.append(dict(x=round(x,3), z=round(z,3), r=r, alto=altura, nivel=nivel))


def guardavidrios(camino, y, h=1.15):
    """Perfil inferior, hoja continua, montantes finos y resalte de acero."""
    camino=[(x,y,z) for x,z in camino]
    barandilla_vidrio(camino, alto=h, modulo=1.56, pasamanos='tubo48:10', nombre='barandillas de embarque', luz=0)


def nave_suelo():
    with nave(), capa(nivel='P0',parte='base'):
        # La jardinera lleva zócalo propio y tierra hasta la rasante.
        forjado(rect(0,(Z_VID+.5+Z_CAB)/2,LUZ,Z_CAB-Z_VID-.5),0,.55,
                suelo=SUELO_N,nombre='plaza del jardín de invierno',luz=5)
        for s in (-1,1):
            # Banda de circulación frente a las arcadas, entreplanta de restauración.
            for x in (16.71,22.94):
                solado(rect(s*x,-4.7,.32,131.6),.007,material=ZOC,luz=0)
            for x in (17.08,22.59):
                solado(rect(s*x,-4.7,.083,131.6),.008,material=PIED,luz=0)
            for z in np.arange(-62,58,VENT*3):
                solado(rect(s*19.89,z,5.5,.093),.009,material=PIED,luz=0)
            with capa(parte='services'):
                for z in (-53.9,-27.5,-8.5,26.8,43.2):
                    for u in (-1.24,1.24):
                        objeto('banco-vestibulo','P0',s*16.36,0,z+u,s*90)
                    objeto('papelera','P0',s*16.38,0,z-2.85)
                for z in (-55,-36,-13,15,37,55):
                    luz_foco(s*21.55,11.44,z,18500,(1,.79,.53),hacia=(-.26*s,-1,0),angulo=78,radio=.18)
        with capa(parte='services'):
            J.panel('P0', 13.3,4.79,58.8,8.5,180,reloj=True,suelo=0)
            J.panel('P0',-13.3,4.79,58.8,8.5,180,reloj=True,suelo=0)
            J.placa('Salidas  ·  AVE  /  Larga distancia',.0,4.47,58.8,14,.88,180,techo=5.59)
            J.placa('Cercanías     Metro     →',19.7,3.54,-8.2,5.6,.68,180,techo=12.4,doble=True)
            J.placa('←   Billetes    Tickets',-19.7,3.54,4.7,5.6,.68,180,techo=12.4,doble=True)
            J.reloj('P0',0,10.58,-74.45,1.21,aro=VERDE,romano=True)
    # Bajo las crujías, la caja de un local termina antes de la carpintería.
    def local(s, z, n, tipo, w):
        x,z=a_mundo(s*26.44,z)
        return n,tipo,x,z,w,8.65,GIRO-90*s
    J.locales('P0',[local(-1,-40.3,'CAFÉ DE LA GLORIETA','cafe',11.4),
                    local(1,-10.,'PRENSA','retail',8.7),
                    local(1,6.1,'LA LIBRERÍA','retail',8.9)],h=2.96,pared=LAD,acabado='nogal')


def salida_p1():
    # A ambos lados de los pozos queda una banda de circulación. Se separa
    # la plataforma de cada rampa de la sala que une las ocho puertas.
    nucleo=sesgado(-72,-193.55,57.85,-137.65)
    banco=pol_nave(-23.9,57.2,23.9,104)
    acceso=box(46.4,-142.78,63.4,-133.22)
    suelo=unary_union([nucleo,banco,acceso])
    dedos=[]
    for f in E.elementos:
        if f['kind']!='escalator' or f.get('to')!='P1' or f.get('angle')!=180:
            continue
        x,z=f['x'],f['z']-f['d']/2
        dedos.append(box(x-2.6,z-6.15,x+2.6,z+.21))
    bruto=unary_union([suelo,*dedos])
    # La escalera y el ascensor de la nave terminan en la galería previa.
    # No se abre bajo cada rampa toda la profundidad de una segunda pasarela.
    placa=bruto.difference(F.pasos('P1'))
    with capa(nivel='P1',parte='base'):
        F.losa(placa,Y1,.72,mat=GRIS,sup=SUELO_V,inf=LAMAS,nombre='forjado de embarque y desembarcos',luz=6)
        F.guardas('P1',alto=1.16)
        with nave():
            guardavidrios([(-23.86,78),(-23.86,57.4),(23.86,57.4),(23.86,78)],Y1)
        # Barandilla de cabecera entre puertas, prolongada junto a cada rampa.
        rampas=sorted([f for f in E.elementos if f.get('to')=='P1' and f.get('angle')==180],key=lambda r:r['x'])
        pos=-71.85
        for f in rampas:
            x,z=f['x'],f['z']-f['d']/2
            za= -137.82+TG*(x-2.43)
            zb= -137.82+TG*(x+2.43)
            guardavidrios([(pos,-137.82+TG*pos),(x-2.43,za),(x-2.43,z-.04),(x-2.01,z-.04)],Y1)
            guardavidrios([(x+2.01,z-.04),(x+2.43,z-.04),(x+2.43,zb)],Y1)
            pos=x+2.43
        guardavidrios([(pos,-137.82+TG*pos),(57.72,-137.82+TG*57.72)],Y1)
    return placa


def iluminacion_sala(pol,y,nivel,x0,x1,z0,z1,sesgo=False):
    """Falsos techos de aluminio a bandas, con los tubos empotrados."""
    mod=Malla(GRIS)
    mod.caja(-1.36,1.36,-.115,0,-.196,.196,.006,'+y')
    mod.mat='lampara'
    for s in (-1,1):
        mod.caja(-1.29,1.29,-.134,-.114,s*.079-.053,s*.079+.053,0,'+y')
    donde=[]
    for x in np.arange(x0,x1,5.535):
        for v in np.arange(z0,z1,5.535):
            z=v+(x*TG if sesgo else 0)
            if pol.contains(box(x-1.42,z-.55,x+1.42,z+.55)):
                donde.append((x,y,z,GIRO if sesgo else 0))
                luz_panel(x,y-.15,z,2.52,.26,11750,(1,.924,.805),GIRO if sesgo else 0,nivel=nivel)
    with capa(nivel=nivel,parte='cover'):
        repetir(mod.objeto('pantalla doble lineal',luz=0),donde)


def aseos(f, giro=0):
    """Patinillo y antecámara accesible. Deja los dos pasos abiertos."""
    y=E.y(f['level'])
    with capa(nivel=f['level'],parte='services'), marco(f['x'],f['z'],f.get('angle',0)+giro,y):
        a,b=f['w']/2,f['d']/2
        m=Malla('marmol-crema')
        m.caja(-a,a,0,3.6,-b,-b+.2)
        for s in (-1,1):
            m.caja(s*a-.1,s*a+.1,0,3.6,-b,b)
            m.caja(s*(a-.72),s*a,0,3.6,b-.19,b)
            m.caja(s*.84,s*(a-.72),2.27,3.58,b-.19,b)
            m.caja(s*.12,s*(a-1.65),0,2.46,b-1.95,b-1.81)
        m.caja(-.86,.86,0,3.58,b-.19,b)
        m.caja(-a,a,3.42,3.61,-b,b)
        m.objeto('vestíbulo de aseos',luz=3)
        J.placa('WC   ·   Aseos     /     Toilets',0,2.58,b+.058,a*1.72,.59)
        luz_panel(0,3.38,.2,a,1.,4200)
        registro(f['x'],f['z'],min(a,b)-.32,3.57,f['level'])


def salidas():
    """Plaza a nivel, planta superior de embarque y su enlace con Cercanías."""
    # La cabecera, al sur de z=-170, tiene ocho frentes distintos. Hasta las
    # toperas continúa el pavimento de la sala. Evitamos pisar los andenes.
    planta=unary_union([sesgado(-72,-199.71,59.88,-152),
                       box(-72,-192,60,-170),pol_nave(-40,Z_CAB,40,103),
                       box(42,-168,110,-152)]).intersection(box(-84,-241,113,-170))
    planta=planta.union(box(60,-168,110,-152)).difference(pol_nave(-40,-80,40,Z_CAB))
    # Los sólidos rectangulares de la sala de embarque se encuentran con
    # el cuerpo histórico en su borde oblicuo, nunca bajo la luz del jardín.
    with capa(nivel='P0',parte='base'):
        F.losa(planta,0,.61,inf=None,sup=SUELO_V,nombre='vestíbulo de salidas',luz=5)
        F.cabecera('P0',-170,mat=SUELO_V,x0=-72,x1=60,z1=-83.5)
        for s in (-1,1):
            with nave():
                # Zócalo lateral a la altura de la plataforma exterior.
                muro((s*39.96,Z_CAB),(s*39.96,78.25),0,12.95,.45,material=LAD,nombre='encuentro de las alas',luz=3)
                forjado(rect(s*32.21,70.2,15.46,13.4),12.78,.5,suelo=PIZ,bajo='yeso',luz=2)
        muro((110,-168),(60,-168),0,Y1-.52,.4,material=HORM, nombre='pared norte de conexión')
        muro((60,-152),(110,-152),0,Y1-.52,.4,material=HORM,nombre='pared sur de conexión')
        muro_cortina((110,-152),(110,-168),0,Y1-.55,modulo=1.63,
                     puertas=[(8,7.8,3.05)],material=GRIS,nombre='acceso a Atocha Cercanías',luz=2)
        J.puerta('P0',110,0,-160,7.8,3.06,90)
        J.placa('Metro     ·     Cercanías',109.73,3.21,-160,9.3,.82,-90,techo=5.75)
    with capa(nivel='P0',parte='cover'):
        F.losa(box(60,-168,110,-152),Y1,.58,sup=TERRAZA,inf=LAMAS,nombre='paso hacia el intercambiador',luz=2)
        iluminacion_sala(box(60,-168,110,-152),5.72,'P0',63,110,-165,-153)
    placa=salida_p1()
    # En la primera franja, la cubierta de la plaza de llegadas proyecta
    # una marquesina sobre la entrada al embarque. Flanquean la antigua nave
    # dos paños de fábrica con paños de vidrio ahumado sobre el andén.
    with capa(nivel='P1',parte='cover'):
        with nave():
            F.losa(box(-24.4,64.,24.4,85.3),11.75,.65,mat=GRIS,sup=TERRAZA,inf=LAMAS,
                   nombre='visera del testero posterior',luz=3)
            for s in (-1,1):
                muro_cortina((s*24.1,74),(s*38.28,74),6.3,12.94,1.53,material=GRIS,luz=0)
        for s,a,b in [(-1,-71.96,-37.4),(1,37.4,59.78)]:
            p,q=(b,-193.6+TG*b),(a,-193.6+TG*a)
            muro(p,q,0,6.33,.4,material=LAD,material_int='yeso',nombre='cabecera de la terminal',luz=3)
            muro_cortina(p,q,6.33,21.83,modulo=2.76,alturas=[3.78,7.72,11.64],
                         material=GRIS,nombre='pantalla de cabecera',luz=0)
        # Llegada de los antiguos taxis a Méndez Álvaro, antes de cerrar.
        muro((-72,-127),(-72,-209),0,6.48,.5,material=LAD,material_int=HORM,luz=2)
    iluminacion_sala(placa,Y1-.72,'P0',-68.3,56.9,-191.3,-137.5,True)
    with capa(nivel='P0',parte='services'):
        # Los controles, expedición, máquinas, puertas con lectores y ascensores
        # proceden de la capa interactiva del plano, fuera del objeto estático.
        J.panel('P0',11,4.81,-174.,8.42,168.1,reloj=True,techo=5.57)
        J.placa('Salidas Pl. Baja    /    Departures',30.62,3.44,-160.9,16.3,.87,168.1,techo=5.57)
        J.placa('Billetes    /    Tickets',-36.91,3.63,-185.8,13.3,.71,GIRO,techo=5.57)
        J.placa('Cercanías    ·    Metro    →',61.36,3.72,-160.,8.5,.66,-90,techo=5.72)
        J.placa('Salidas Pl. 1    /    Departures',-1.2,3.65,-210.93,8.6,.64,168.1,techo=5.56)
        J.placa('←   Vías   15 – 8           7 – 1   →',-4.,3.41,-153.5,12.3,.74,168.1,techo=5.56)
    with capa(nivel='P1',parte='services'):
        J.placa('Control de equipajes    /    Luggage control',1.8,Y1+3.44,-169.31,15.5,.9,168.1,techo=15.45)
        J.panel('P1',-10.7,Y1+4.81,-174.36,8.5,168.1,reloj=True,suelo=Y1)
        J.panel('P1',14.7,Y1+4.81,-168.7,8.5,168.1,reloj=True,suelo=Y1)
        J.placa('←   Vías   15 – 8            7 – 1   →',10.,Y1+3.55,-152.1,12.3,.74,168.1,techo=15.45)
        J.placa('Llegadas    /    Arrivals     →',46.1,Y1+3.36,-139.7,5.4,.51,-90,techo=15.44)
    J.locales('P0',[('CAFÉ','cafe',-29.8,-175.58,8.9,4.16,GIRO),
                    ('PRENSA Y LIBROS','retail',-21.66,-173.85,7.58,4.16,GIRO),
                    ('VIAJE','retail',-14.28,-172.31,6.9,4.16,GIRO)],h=4.2,acabado='nogal')
    J.locales('P1',[('SALA CLUB','cafe',-42.23,-164.28,19.7,9.88,GIRO),
                    ('CAFETERÍA','cafe',30.2,-154.83,12.,5.92,GIRO)],h=4.35,pared=HORM,acabado='nogal')
    aseos(E.elementos[14])
    aseos(E.elementos[18])
    # No se ocupa la banda de 6 m anterior a los puntos de validación.
    for nivel,x,v,filas,n in [
            ('P0',-47,-153.75,2,4),('P0',-31,-154.75,2,4),
            ('P0',-18,-152.35,2,4),('P0',4,-156.95,2,5),
            ('P0',-9,-158.3,2,3),('P0',44,-156.55,2,3),
            ('P1',-27,-173.7,2,4),('P1',-23,-156.7,2,6),
            ('P1',23,-154.,2,4),('P1',39,-179.4,2,3)]:
        J.espera(nivel,x,E.y(nivel),v+TG*x,filas,n,GIRO)
    return placa

def vias():
    """El espaciado de las traviesas y las dos familias de toperas proceden
    de los 15 ejes medidos, no de una parrilla uniforme de 15 calles."""
    F.andenes('P0',suelo=SUELO_A,borde=BORDE_A,ancho=.91,linea=AMAR)
    F.patio('P0',mat='hormigon-liso')
    F.via('P0',placa=True,simple=True)
    F.catenaria('P0',paso=2*MOD_Z,origen=FILA0+4*MOD_Z+8.3,alto=5.76,
                celosia=False,simple=True)
    # Los pórticos y bancos buscan huecos entre los fustes y las rampas.
    postes=[(x,z+TG*x) for x in EJES for z in FILAS]
    postes+=[(x,z+TG*x) for x in EJES for z in np.arange(63.6,173,16.6)]
    postes+=[(x,z) for x in EJES for z in np.arange(190,350,25.)]
    F.mobiliario('P0',postes=postes,intervalo=84,maximos=5,bancos=4,
                 brazo=3.63,secciones=True,parejas=True)



# 5. Sala hipóstila de 1992. Aróstegui, figs. 5.234, 5.237 y 5.256.
# ---------------------------------------------------------------------------
PASO_T = MOD_X / math.cos(math.radians(GIRO))
EJES_T = [i*MOD_X for i in range(-3,4)]
COTA_C = 15.58


def zapata_moneo():
    """Un paraguas en verdadera magnitud. La sección de los nervios pierde canto
    hacia el extremo. Los ocho primarios nacen en el mismo collar de acero."""
    u,v = 14.15*math.cos(math.radians(GIRO))/2,13.27/2
    U,V = MOD_X/2,MOD_Z/2
    def p(x,y,z):
        return x,y,z+x*TG
    def quad(x,z,w,d,y):
        return [p(x+dx*w,y,z+dz*d) for dx,dz in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    m=Malla(PARDO)
    m.torno([(0,H_CAP-.24),(.64,H_CAP-.24),(.64,H_CAP-.18),(.77,H_CAP-.14),(.77,H_CAP+.02),
             (.94,H_CAP+.06),(.94,H_CAP+.18),(.79,H_CAP+.2),(.79,H_CUB-.21)],n=22)
    for i in range(8):
        a,b=math.cos(i*math.pi/4),math.sin(i*math.pi/4)
        m.torno([(.046,H_CAP-.028),(.046,H_CAP+.073),(.062,H_CAP+.074),(.062,H_CAP+.14)],a*.839,b*.839,6)
    # Ocho nervios de canto variable. Tres parejas más ramifican las diagonales.
    def nervio(a,b,altura,fin,ancho):
        dx,dz=b[0]-a[0],b[1]-a[1]
        l=math.hypot(dx,dz)
        def q(i,s,d):
            return p((a if i==0 else b)[0]-s*ancho*dz/l,H_CUB-.137-d,
                     (a if i==0 else b)[1]+s*ancho*dx/l)
        m.cara([q(0,-1,altura),q(0,1,altura),q(1,1,fin),q(1,-1,fin)])
        for s in (-1,1):
            m.cara([q(0,s,altura),q(1,s,fin),q(1,s,0),q(0,s,0)][::s])
    for s in (-1,1):
        nervio((0,0),(s*u,0),1.02,.18,.091)
        nervio((0,0),(0,s*v),1.02,.18,.091)
        for t in (-1,1):
            nervio((0,0),(s*u,t*v),1.04,.18,.093)
            for i in (1,2,3):
                a=i*.25
                nervio((s*u*a,t*v*a),(s*u*a,t*v),.67*(1-a)+.15,.137,.063)
                nervio((s*u*a,t*v*a),(s*u,t*v*a),.67*(1-a)+.15,.137,.063)
    cara=quad(0,0,u,v,H_CUB-.136)
    m.mat=CHAPA_P
    m.cara(cara)
    m.mat=COBRE
    m.cara(quad(0,0,u,v,H_CUB+.077)[::-1])
    for p0,p1 in zip(cara,cara[1:]+cara[:1]):
        m.extruir([(-.086,-.10),(.09,-.10),(.09,.33),(-.086,.33)],[p0,p1],tapas=(False,False))
    # Dos calles de lucernarios continuas por módulo. Los montantes están
    # alineados con los nervios. Cada tramo es una linterna de dos aguas.
    m.mat=LUCERNA
    for s in (-1,1):
        m.cara([p(s*u,H_CUB+.14,-v),p(s*u,H_CUB+.14,v),p(s*U,H_CUB+1.53,v),p(s*U,H_CUB+1.53,-v)][::s])
        m.cara([p(-U,H_CUB+.14,s*v),p(U,H_CUB+.14,s*v),p(U,H_CUB+1.53,s*V),p(-U,H_CUB+1.53,s*V)][::-s])
    m.mat=GRIS
    sec=[(-.034,-.045),(.034,-.045),(.034,.045),(-.034,.045)]
    for s in (-1,1):
        for j in range(-4,5):
            m.extruir(sec,[p(s*u,H_CUB+.143,j*v/4),p(s*U,H_CUB+1.56,j*v/4)],(0,0,1),tapas=(False,False))
            m.extruir(sec,[p(j*U/4,H_CUB+.143,s*v),p(j*U/4,H_CUB+1.56,s*V)],(1,0,0),tapas=(False,False))
    for a,b in [((-U,V),(U,V)),((U,-v),(U,v))]:
        m.extruir([(-.073,-.052),(.073,-.052),(.073,.052),(-.073,.052)],
                  [p(a[0],H_CUB+1.56,a[1]),p(b[0],H_CUB+1.56,b[1])])
    return m.objeto('paraguas de la sala hipóstila',luz=0)


def fuste_moneo(h, completo):
    m=Malla(HORM)
    m.torno([(.696,0),(.696,.129),(.63,.145),(.6,.196),(.6,h-.16),(.621,h-.135),(.621,h)],n=28)
    m.mat='acero-inox'
    m.torno([(.639,0),(.64,.19),(.615,.214),(.615,.952),(.634,.961),(.634,1.),(.6,1.016)],n=24)
    if completo:
        m.mat=PARDO
        m.torno([(.63,h-.62),(.63,h-.529),(.61,h-.529),(.61,h-.085),(.655,h-.081),(.655,h)],n=24)
    return m.objeto('pilar de hormigón encofrado',luz=0)


def hipostila():
    # El muro oriental del aparcamiento interrumpe diez módulos de
    # la última alineación de la malla (figs. 5.229 y 5.230).
    sitios=[(x,0,z+x*TG) for i,z in enumerate(FILAS) for x in EJES_T if x<50 or i>=10]
    assert len(sitios)==95
    pozos=unary_union([F.rec(r,.82) for r in E.elementos if r['level']=='P0'
                       and r.get('kind') in ('lift','escalator','gate','check','ticket','wc','retail')])
    centrales,desviados=[],[]
    # El sesgo de las toperas deja las cabeceras a diferente distancia. Donde
    # el plano abre una rampa, el capitel se apoya en una viga de transferencia.
    for x,y,z in sitios:
        fx=x
        if pozos.contains(Point(x,z)):
            a=min(E.andenes,key=lambda q: abs(q['x']-x))
            delta=next((dx for dx in [-2.9,2.9,-4.1,4.1] if abs(x+dx-a['x'])<a['w']/2-1.10
                       and not pozos.contains(Point(x+dx,z))),None)
            if delta is None:
                desviados.append((x,z))
                continue
            fx=x+delta
            with capa(nivel='P0',parte='cover'):
                caja((x+fx)/2,H_CAP-.89,z,abs(delta)+1.4,.85,1.25,material=PARDO,luz=1)
        centrales.append((fx,0,z))
        registro(fx,z,.64,H_CAP)
        if z<-128+TG*x:
            registro(fx,z,.64,H_CAP-Y1,'P1')
    with capa(nivel='P0',parte='cover'):
        repetir(zapata_moneo(),sitios)
        # Siempre dos pórticos al lado de cada boca de rampa.
        for x,z in desviados:
            caja(x,H_CAP-1.21,z,1.27,1.052,MOD_Z*2.08,material=PARDO,luz=2,nombre='cargadero sobre hueco')
        # La pantalla de Méndez Álvaro sobre la cota 6,5.
        muro_cortina((-60.51,-177.8),(-60.51,-17.8),6.5,21.9,modulo=2.76,
                     alturas=[3.78,7.72,11.64],montante=(.13,.27),travesano=(.08,.15),
                     material=GRIS,nombre='pantalla de Méndez Álvaro',luz=0)
        muro_cortina((60.50,76.32),(60.50,-6.69),5.8,21.9,modulo=2.76,alturas=[3.7,7.5,10.22],
                     montante=(.12,.25),material=GRIS,nombre='fachada del intercambiador',luz=0)
        muro_cortina((43.2,-10.28),(43.2,-176.28),5.8,21.9,modulo=2.76,alturas=[3.7,7.5,10.22],
                     montante=(.12,.25),material=GRIS,nombre='pantalla sobre el aparcamiento',luz=0)
        muro_cortina((60.5,-6.69),(43.2,-10.28),5.8,21.9,modulo=2.76,material=GRIS,luz=0)
        # Volumen interior de las tiendas y del vestíbulo de primera. La
        # caja gris acaba antes de las puertas para recuperar las vistas altas.
        F.losa(sesgado(-59.2,-183.86,57.4,-156.),COTA_C,.73,mat=GRIS,inf=LAMAS,
               sup='zinc',nombre='techo del núcleo de salidas',luz=3)
        iluminacion_sala(sesgado(-60,-184.,58,-156.),COTA_C-.73,'P1',-57,57,-181.3,-156.,True)
        # Tiras de luz colgantes en la secuencia de andenes.
        m=Malla(PARDO)
        m.caja(-.23,.23,18.95,19.18,-.21,.21)
        m.caja(-.021,.021,19.18,22.26,-.021,.021,0,'+y')
        m.mat='lampara'
        m.caja(-.19,.19,18.9,18.95,-.17,.17,0,'+y')
        luces=[]
        for x,_,z in sitios:
            if z>=-156+TG*x:
                dx=-3.9 if x<0 else 3.9
                luces.append((x+dx,0,z))
                luz_panel(x+dx,18.87,z,1.42,1.42,85500,(1,.90,.73))
        repetir(m.objeto('campanas sobre la playa de vías',luz=0),luces)
    with capa(nivel='P0',parte='base'):
        repetir(fuste_moneo(H_CAP-.07,True),centrales)
        # Apoyos menores del forjado intermedio. Ritmo a media crujía.
        res=unary_union([F.rec(r,.94) for r in E.elementos if r['level']=='P0' and r['kind'] not in ('entry','garden')])
        bajos=[]
        for x in np.arange(-60.48,57.,8.64):
            for v in (-189.78,-173.18,-156.58,-143.42):
                z=v+TG*x
                if not res.contains(Point(x,z)) and all((x-u)**2+(z-w)**2>5. for u,_,w in centrales):
                    bajos.append((x,0,z))
                    registro(x,z,.408,Y1-.72)
        repetir(pilar(0,0,0,Y1-.72,.74,basa=[(.068,.27),(.02,.33)],capitel=[(.06,.17),(.11,.15)],n=24,
                      material=HORM,nombre='pilotis del vestíbulo',luz=0),bajos)
    # Los extremos de la sala dejan ver las secciones de los pilares, no
    # una segunda cubierta genérica a la cota de la ficha.



# 6. Ampliación de 2010. Las 42 piezas de la gran cubierta no son un diente
#    de sierra plano: la sección cambia continuamente al cruzar el andén.
# ---------------------------------------------------------------------------
# Se identifica por planta y nombre. Añadir otra sala en P1 no debe desplazar
# la referencia de la pasarela de llegadas que gobierna las marquesinas.
[TABLERO]=[h for h in E.vestibulos if h['level']=='P2' and h['name']=='Pasarela sobre las vías']
PASARELA=TABLERO['z']
LIM_H=FILA0+(len(FILAS)-.5)*MOD_Z
LIM_R=PASARELA-3*MOD_Z
FIN_R=PASARELA+3*MOD_Z
COSTILLA=material_propio('nervios-llegadas','acero-pintado',color=[.79,.786,.756],rug=[.23,.54])
LUCES_A=material_propio('reflector-anden','techo-bandeja',color=[.75,.725,.68],losa=[1.11,.16],junta=.016)


def paraboloide():
    """Una esquina está levantada respecto de las otras tres. El alabeo es
    bilineal. La cara norte se cierra con vidrio triangular y montantes de acero."""
    def punto(u,v,dy=0):
        x=(u-.5)*MOD_X
        return x,14.24+3.46*u*(1-v)+dy,MOD_Z*v+TG*x
    m=Malla(LUCES_A)
    m.rejilla(lambda u,v:punto(u,v),8,8)
    m.mat='zinc'
    m.rejilla(lambda u,v:punto(u,v,.155),8,8,haz=False)
    m.mat=COSTILLA
    def nervio(a,b,altura=.34,w=.058):
        m.extruir([(-w,-altura),(w,-altura),(w,.18),(-w,.18)],
                  [a,b],(0,1,0),tapas=(False,False))
    for u in np.linspace(0,1,19):
        nervio(punto(u,0),punto(u,1),.26,.043)
    for v in (.0,.33,.655,1.):
        nervio(punto(0,v),punto(1,v),.58,.135)
    nervio(punto(1,0),punto(1,1),.46,.17)
    m.mat=BLANCO
    m.cara([punto(1,1),punto(1,0),punto(1,0,-3.46)])
    m.mat=LUCERNA
    m.cara([punto(0,0),punto(1,0),punto(1,0,-3.46)])
    m.mat=GRIS
    for u in np.linspace(.08,1.,19):
        x,y,z=punto(u,0)
        m.caja(x-.038,x+.038,14.2,y,z-.049,z+.049,0,'-y +y')
    # Chapa de remate y canalón de la línea baja del faldón.
    m.mat=BLANCO
    nervio(punto(1,0,-3.46),punto(0,0),.32,.105)
    m.extruir([(-.18,-.22),(.18,-.22),(.18,.12),(.153,.12),(.153,-.18),(-.157,-.18),(-.157,.12),(-.18,.12)],
              [punto(0,1),punto(1,1)],tapas=(False,False))
    for u in (.21,.79):
        x,y,z=punto(u,.48)
        m.mat=GRIS
        m.caja(x-.025,x+.025,y-.89,y,z-.025,z+.025)
        m.caja(x-.13,x+.13,y-1.08,y-.89,z-1.22,z+1.22)
        m.mat='lampara'
        m.caja(x-.11,x+.11,y-1.12,y-1.08,z-1.17,z+1.17,0,'+y')
    return m.objeto('paraboloide y cierre triangular',luz=0)


def marquesina_baja(dz=MOD_Z,w=MOD_X,y=10.,sesgo=True):
    """Pórticos de doble T cada 4,15 m y bandas de luz sobre las vías."""
    def p(x,h,z):
        return x,h+y,z+x*TG*int(sesgo)
    m=Malla(COSTILLA)
    for a,b,h,g,mat in [(-.5,-.4,.48,.12,LUCERNA),(-.4,.4,.12,.12,LUCES_A),(.4,.5,.12,.48,LUCERNA)]:
        m.mat=mat
        m.cara([p(w*a,h,0),p(w*b,g,0),p(w*b,g,dz),p(w*a,h,dz)])
        if mat!=LUCERNA:
            m.mat='zinc'
            m.cara([p(w*a,h+.11,0),p(w*a,h+.11,dz),p(w*b,g+.11,dz),p(w*b,g+.11,0)])
    m.mat=BLANCO
    m.caja(-.23,.23,y-.86,y-.18,0,dz,0,'-z +z')
    m.caja(-.32,.32,y-.92,y-.86,0,dz,0,'-z +z')
    for s in (-1,1):
        m.caja(w*s*.402-.06,w*s*.402+.06,y-.05,y+.28,w*s*.402*TG*int(sesgo),w*s*.402*TG*int(sesgo)+dz,0,'-z +z')
    for z in np.linspace(0,dz,round(dz/4.15)+1)[:-1]:
        for s in (-1,1):
            x=s*w*.5
            m.cara([p(0,-.55,z),p(x,.205,z),p(x,.45,z),p(0,.1,z)][::s])
            for h,g in [(-.54,.21),(.075,.43)]:
                m.extruir([(-.105,-.027),(.105,-.027),(.105,.026),(-.105,.026)],
                          [p(0,h,z),p(x,g,z)],tapas=(False,False))
    for s in (-1,1):
        m.mat='antracita'
        m.caja(s*2.35-.13,s*2.35+.13,y-.76,y-.53,dz*.49-1.83,dz*.49+1.83)
        m.mat='lampara'
        m.caja(s*2.35-.113,s*2.35+.113,y-.779,y-.76,dz*.49-1.8,dz*.49+1.8,0,'+y')
    return m.objeto('marquesina con lucernarios de vía',luz=0)


def marquesinas():
    # 7 filas laterales por 6 crujías longitudinales [T, fig. 5.279].
    superiores=[(x,0,LIM_R+i*MOD_Z+TG*x) for x in EJES_T for i in range(6)]
    norte,sur,suelo=[],[],[]
    for x in EJES_T:
        for i in range(5):
            norte.append((x,0,LIM_H+(LIM_R-LIM_H)*i/5+TG*x))
        for i in range(7):
            sur.append((x,0,FIN_R+i*MOD_Z+TG*x))
    # La marquesina baja más antigua del lado de Méndez Álvaro se mantiene.
    oeste=[(-67.4,0,-135.+i*16.5) for i in range(22)]
    with capa(nivel='P0',parte='cover'):
        repetir(paraboloide(),superiores)
        repetir(marquesina_baja((LIM_R-LIM_H)/5),norte)
        repetir(marquesina_baja(),sur)
        repetir(marquesina_baja(16.5,13.68,9.,False),oeste)
        for x,_,z in superiores:
            luz_panel(x,12.88,z+7.86,5.61,2.4,52900,(1,.952,.84))
        for x,_,z in norte+sur+oeste:
            luz_panel(x,8.17 if x<-62 else 9.18,z+7.91,5,1.45,38200,(1,.907,.774))
        # La fascia quebrada cubre el salto de cinco metros entre marquesinas.
        for x in EJES_T:
            for z in (LIM_R,FIN_R):
                a,b=(x-MOD_X/2,z+TG*(x-MOD_X/2)),(x+MOD_X/2,z+TG*(x+MOD_X/2))
                muro_cortina(a,b,10.36,14.17,1.965,material=BLANCO,luz=0,nombre='lucernario de enlace')
    vacios=unary_union([F.rec(r,.76) for r in E.elementos if r['level']=='P0' and r.get('to')])
    with capa(nivel='P0',parte='base'):
        # Para conservar la posición levantada de los ascensores y la anchura
        # de las rampas los fustes se sitúan en los macizos entre huecos.
        altos=[]
        for x,_,z in superiores:
            a=min(E.andenes,key=lambda f: abs(f['x']-x))
            u=a['x']
            ideal=z+MOD_Z/2
            # Los dos tramos de los extremos tienen un ligero vuelo.
            v=next((ideal+d for d in (0,-1.,1.,-2.,2.,-3.,3.,-4.,4.,-5.,5.,-6.,6.,-7.,7.)
                    if not vacios.contains(Point(u,ideal+d))),None)
            if v is None or any(abs(z1-v)<5.2 and abs(x1-u)<.1 for x1,_,z1 in altos):
                # Si el eje de una cinta queda justo bajo una esquina se apea
                # en un doble fuste de sección menor en los dos bordes.
                signo=1 if (x>=0) else -1
                u=u+signo*2.57
                v=ideal
            altos.append((u,0,v))
            registro(u,v,.53,14)
            if abs(v-PASARELA)<16.57:
                registro(u,v,.53,5,'P2')
        p=Malla(BLANCO)
        p.torno([(.58,0),(.58,.14),(.50,.21),(.50,13.37),(.64,13.53),(.64,13.98)],n=28)
        p.mat='acero-inox'
        p.torno([(.524,.222),(.524,.70),(.509,.731)],n=24)
        p.mat=COSTILLA
        p.caja(-.76,.76,13.72,14.06,-.73,.73)
        repetir(p.objeto('tubo metálico de llegadas',luz=0),altos)
        # Entrega transversal y cartabones a los faldones.
        m=Malla(COSTILLA)
        for (u,_,v),(x,_,z) in zip(altos,superiores):
            z+=MOD_Z/2
            m.extruir([(-.17,-.21),(.17,-.21),(.17,.21),(-.17,.21)],
                      [(u,13.25,v),(x,14.69,z+1.1)],arriba=(1,0,0))
            m.extruir([(-.19,-.25),(.19,-.25),(.19,.25),(-.19,.25)],
                      [(x,13.74,z-MOD_Z/2),(x,13.74,z+MOD_Z/2)])
        m.objeto('vigas de apoyo de la cubierta alta',luz=1)
        for x,_,z in norte+sur+oeste:
            suelo.append((x,0,z+7.94))
            registro(x,z+7.94,.37,9.1)
        repetir(pilar(0,0,0,9.29,.68,basa=[(.066,.31)],capitel=[(.18,.28)],material=GRIS,n=20,luz=0),
                [v for v in suelo if v[0]>-62])
        repetir(pilar(0,0,0,8.31,.53,basa=[(.055,.31)],capitel=[(.155,.21)],material=GRIS,n=18,luz=0),
                [v for v in suelo if v[0]<-62])



# 7. Llegadas. La galería recupera la primera línea de cúpulas del aparcamiento.
# ---------------------------------------------------------------------------
def cimbra_galeria(longitud):
    """Tramo con bóveda de arista, óculo central y cuatro lunetos."""
    a,b=5.04,longitud/2
    m=Malla(BLANCO)
    def p(u,v,h):
        x,z=2*u-1,2*v-1
        return x*a,h+1.88*(1-x*x)*(1-z*z),z*b
    m.rejilla(lambda u,v:p(u,v,12.86),10,10)
    m.mat='zinc'
    m.rejilla(lambda u,v:p(u,v,13.07),10,10,haz=False)
    m.mat=GRIS
    sec=[(-.078,-.084),(.078,-.084),(.078,.08),(-.078,.08)]
    for s in (-1,1):
        m.extruir(sec,[p(u,.5+s*(.5-u),12.78) for u in np.linspace(0,1,16)],(1,0,0))
        m.caja(s*a-.15,s*a+.15,12.48,13.18,-b,b)
        m.caja(s*a-.147,s*a+.147,Y2,12.51,-b-.14,-b+.14)
        m.caja(s*a-.162,s*a+.162,7.86,8.94,-b,b)
    m.caja(-a,a,12.5,13.17,-b-.12,-b+.14)
    m.torno([(1.18,14.57),(1.18,14.71),(1.,14.81),(1.,15.08),(.98,15.10)],n=24)
    m.mat='lampara'
    m.torno([(0,14.522),(1.03,14.522),(1.1,14.55),(1.1,14.65)],n=24)
    m.mat=LUCERNA
    m.torno([(1.,15.08),(.92,15.22),(0,15.53)],n=24)
    m.mat='lampara'
    for s in (-1,1):
        m.caja(s*4.74-.041,s*4.74+.041,12.46,12.54,-b+.11,b-.11)
    # En la foto de Falk2 «S02 779 Bf Madrid Atocha, Fahrsteige Ri.
    # Ausgang» el arranque de cada bóveda es un arco luminoso de opalina.
    # La retícula queda bajo el travesaño y fuera del gálibo de viajeros.
    def arco(t,z,h=0.):
        x=4.79*(2*t-1)
        return x,12.46-1.10*(x/4.79)**2+h,z
    m.mat='opalo'
    m.rejilla(lambda u,v:arco(u,-b+.15+v*1.12),20,1)
    m.mat=BLANCO
    for z in (-b+.15,-b+.71,-b+1.27):
        m.extruir([(-.025,-.03),(.025,-.03),(.025,.03),(-.025,.03)],
                  [arco(t,z,-.022) for t in np.linspace(0,1,21)],(0,0,1))
    for t in np.linspace(0,1,21):
        x,y,_=arco(t,0)
        m.caja(x-.018,x+.018,y-.036,y+.008,-b+.15,-b+1.27)
    return m.objeto('cúpulas de la galería de conexión',luz=0)


def corredor():
    x=67
    ini,fin=-120.96,PASARELA-16.575
    n=18
    dz=(fin-ini)/n
    with capa(nivel='P2',parte='cover'):
        repetir(cimbra_galeria(dz),[(x,0,ini+(i+.5)*dz) for i in range(n)])
        for s in (-1,1):
            u=x+s*4.963
            muro_cortina((u,ini),(u,fin),Y2,12.64,modulo=dz/9,alturas=[.42,3.01],material=GRIS,
                         montante=(.058,.114),travesano=(.061,.075),zocalo=(.14,GRIS),
                         nombre='vidrio de la galería de conexión',luz=0)
        for k in range(n):
            luz_panel(x,14.43,ini+(k+.5)*dz,3.3,1.8,26900,(1,.933,.79))
    with capa(nivel='P0',parte='base'):
        # Apoyo sobre un único eje para liberar el borde de la vía 1.
        apoyos=[(x,0,ini+(i+.5)*dz) for i in range(n)]
        repetir(pilar(0,0,0,8.02,(.81,1.2),basa=[(.111,.32)],capitel=[(.18,.22)],material=HORM,luz=0),apoyos)
        repetir(caja(0,7.32,0,10.06,.65,.95,material=HORM,luz=0,bisel=.04),apoyos)
        for u,_,v in apoyos: registro(u,v,.62,8.)
    with capa(nivel='P2',parte='services'):
        for i in range(12):
            z=ini+15.13+i*24.
            for s in (-1,1):
                objeto('pasillo-rodante','P2',x+s*1.03,Y2,z,180,largo=20.)
            if i%3==0:
                J.placa('↑   Salida   ·   Exit       Cercanías     Metro',x,11.67,
                        ini+(1.5+4*i//3)*dz,7.3,.56,techo=14.32)
                objeto('papelera','P2',x+4.19,Y2,z+9.)
        # El travesaño se apoya en el eje alto de la cúpula. El canto del
        # monitor mide 2,485 m desde su anclaje y debe librar la pasarela.
        J.panel('P2',67,13.89,ini+16.5*dz,4.06,0,'llegadas',techo=14.44)


def rotonda():
    """Tambor del intercambiador, con 48 pantallas de ladrillo. Solo se
    representa su planta de la plaza. Los andenes pertenecen al plano 18000."""
    ri,ro=12.92,15.
    with marco(105,-124.1),capa(nivel='P2',parte='cover'):
        m=Malla(PIED)
        for y,h in [(9,.235),(11.87,.42),(14.3,.31),(18.65,.42)]:
            m.torno([(12.44,y),(ro+.04,y),(ro+.04,y+h),(12.44,y+h)],n=96)
        m.mat='vidrio'
        for i in range(48):
            a=math.tau*i/48
            b=math.tau*(i+1)/48
            y0=Y2+.01 if (i%12 not in (0,1,10,11)) else 12.21
            m.cara([(ri*math.sin(t),y,ri*math.cos(t)) for t,y in ((a,y0),(b,y0),(b,18.79),(a,18.79))])
        m.objeto('ventanales y dinteles anulares',luz=2)
        al=LAD
        p=Malla(al)
        p.caja(-.379,.379,Y2,18.98,ri+.089,ro-.07,.023,'+y -y')
        p.mat=PIED
        p.caja(-.417,.417,Y2,9.44,ri+.077,ro-.053,.018,'-y')
        p.caja(-.401,.401,18.4,18.79,ri+.065,ro-.064,.022,'+y')
        p.mat=HIERRO
        p.caja(-.040,.04,9.21,18.77,ri-.09,ri+.11)
        repetir(p.objeto('pantallas de ladrillo de la rotonda',luz=0),[(0,0,0,7.5*i) for i in range(48)])
        cupula(12.79,19.5,2.52,.26,n=72,anillos=8,oculo=.96,dentro_mat=BLANCO,fuera_mat=COBRE,
               nervios=48,nombre='cúpula del intercambiador',luz=3)
        torno([(12.74,18.87),(12.74,19.57),(13.07,19.76),(13.07,19.81)],n=72,material=HIERRO,luz=2)
        torno([(.997,21.97),(.997,22.43),(.82,22.56),(0,22.62)],n=36,material='vidrio-mate',luz=0)
        with marco(0,15.36,0,12.57):
            letras('ATOCHA',1.18,.075,'opalo',paso=1.02)
        with marco(0,-15.36,180,12.57):
            letras('ATOCHA',1.18,.075,'opalo',paso=1.02)
        luz_panel(0,21.69,0,8.2,8.2,91900,(1,.93,.8))


def hall_llegadas():
    """Retorno curvo junto a la rotonda, al abrigo de la cubierta del siglo XXI."""
    v=Polygon([(64.5,-147.1),(102.7,-138.9),(99.9,-138.2),(96.3,-136.3),
               (94.2,-134.5),(91.2,-130),(90.,-124.6),(90.8,-119.2),
               (93.5,-114.4),(98.2,-110.7),(62.6,-120.5)])
    y=Y2
    with capa(nivel='P2',parte='cover'):
        F.losa(v,15.54,.71,GRIS,'zinc',LAMAS,'visera curvada de llegadas',3)
        a,b=(91.21,-141.96),(64.71,-147.06)
        muro_cortina(a,b,y,14.96,modulo=1.54,alturas=[.43,3.42,4.59],puertas=[(15.63,6.37,3.02)],
                     material=GRIS,vidrio='frente-local',nombre='llegadas a la plaza',luz=0)
        with en_muro(a,b):
            J.puerta('P2',15.63,Y2,0,6.37,3.02)
            J.placa('Llegadas    /    Arrivals',15.63,12.4,.15,9.37,.78)
        muro_cortina((72,-118.04),(94.31,-111.93),y,14.96,modulo=1.54,alturas=[1.,3.4],
                     material=GRIS,nombre='costado del nuevo vestíbulo',luz=0)
        for x,z in [(64.91,-142.87),(64.86,-128.25),(88.11,-138.4),(87.42,-118.58),(78.24,-118.63)]:
            pilar(x,z,y,14.87,.56,material=GRIS,n=20,nombre='pilar de vestíbulo',luz=2)
            registro(x,z,.29,5.87,'P2')
        iluminacion_sala(v,14.83,'P2',65,97,-142.,-112.)
    with capa(nivel='P2',parte='services'):
        J.panel('P2',78.48,Y2+4.83,-135.27,8.4,GIRO,'llegadas',reloj=True,techo=14.75)
        J.placa('↓   Salidas      /     Conexiones',67.1,Y2+3.1,-136.,5.42,.51,90,techo=14.78)
        J.placa('Cercanías     ·     Metro     →',86.42,Y2+3.36,-127.43,7.81,.61,-90,techo=14.8)
        J.espera('P2',80,Y2,-120.17,1,3,GIRO)
        J.espera('P2',86,Y2,-133.98,2,2,90)
        for u in range(8):
            objeto('bolardo','P2',67.+u*3.1,y,-149.+.48*u)
    with capa(nivel='P2',parte='base'):
        # Carril reservado en la cota de la plaza.
        for u in (-155.6,-152.44):
            solado(rect(81,u,30,.14),Y2+.014,material='pintura',luz=0)
        for v in range(11):
            solado(rect(69.25+v*.75,-154,.446,5.17),Y2+.015,material='pintura',luz=0)
    rotonda()


def planta_llegadas():
    # 103,70 x 33,15 es el tablero, con las pequeñas orejas de salida de
    # la última alineación de ascensores y la conexión longitudinal añadidas.
    partes=[F.rec(h) for h in E.vestibulos if h['level']=='P2']
    partes.extend([box(-54.25,PASARELA-16.575,-51.48,PASARELA+16.575),
                   box(51.5,-141.,67.,-135.2),box(62,-157.75,121,-123.7),
                   box(66.2,-138.,122.,-105.55),box(86.,-128.,124.,-100.55)])
    return unary_union(partes).difference(F.pasos('P2'))


def llegadas():
    z=PASARELA
    p=planta_llegadas()
    with capa(nivel='P2',parte='base'):
        F.losa(p,Y2,1.02,GRIS,SUELO_V,LUCES_A,'pasarela de llegadas y plaza del intercambiador',5)
        F.guardas('P2',alto=1.095)
        for s in (-1,1):
            # Ventanas al haz de vías. Interrupción en cada rampa.
            anterior=-54.17
            for x in sorted(EJES):
                guardavidrios([(anterior,z+s*16.493),(x-2.048,z+s*16.493)],Y2)
                anterior=x+2.048
            guardavidrios([(anterior,z+s*16.493),(72.27 if s==1 else 62.,z+s*16.493)],Y2)
            if s<0:
                guardavidrios([(-54.1,z-16.5),(-54.1,z+16.5)],Y2)
        guardavidrios([(72.27,z+16.52),(72.27,z-16.5)],Y2)
        # El borde de la plaza desemboca en el paso de peatones del intercambiador.
        # Bajo el tablero hay vigas cajón transversales con ménsulas a cada fuste.
        for d in (-14.6,-5.5,5.5,14.6):
            caja(0,7.39,z+d,108.,.61,.71,material=GRIS,nombre='viga de la pasarela',luz=2)
        for v in (-12.,12.):
            for x in EJES:
                luz_panel(x,7.32,z+v,5.2,.73,17300,(1,.914,.819),nivel='P0')
    with capa(nivel='P2',parte='services'):
        for s in (-1,1):
            for x in (-43.7,-9.6,25.79):
                J.placa('Salida   ·   Exit    →' if s>0 else '←    Salida    ·    Exit',
                        x,Y2+2.71,z+s*7.9,6.14,.55,0 if s>0 else 180,techo=13.92)
        J.panel('P2',58.3,Y2+4.72,z,7.7,-90,'llegadas',reloj=True,techo=14.02)
        for i,x in enumerate(EJES):
            for s in (-1,1):
                objeto('papelera','P2',x+2.33,Y2,z+s*1.73)
                J.placa('Vías  %02d · %02d'%(2*i+1,2*i+2),x,Y2+2.85,z+s*12.23,3.85,.56,180 if s>0 else 0,techo=13.89)
        for x in (-44.12,-26.91,-9.12,8.75,26.03,41.41):
            J.espera('P2',x,Y2,z,2,2)
    corredor()
    hall_llegadas()



# 8. Pavimentos y accesos públicos. El resto de Madrid se monta en el visor.
# ---------------------------------------------------------------------------
def plaza():
    with nave(), capa(nivel='P0',parte='base'):
        bajo=Polygon([(-46,-86.15),(-46,-104),(-38,-112),(-29,-115.5),(-12,-117.8),
                      (11,-117.8),(29,-115.5),(38,-112),(45,-105),(45,-86.15)])
        rec=box(-53.11,Z_FACH,-40.,62.6).union(box(39.94,Z_FACH,50.2,62.6)).union(bajo)
        F.losa(rec,-.039,.24,mat=ZOC,sup=TERRAZA,inf=None,nombre='vestíbulo exterior de Carlos V',luz=3)
        faja=rect(0,-89.1,79.8,.75)
        solado(faja,-.027,material=ZOC,luz=0)
        for z in np.arange(-111,-91,3.8):
            solado(rect(0,z,70,.133),-.025,material=ZOC,luz=0)
        for s in (-1,1):
            # Dos muretes escalonados con albardilla de piedra en la plaza.
            for u in (-37,-24,-11,2,15,28,41):
                objeto('bolardo','P0',s*44.2,-.038,u)
            for x in (9,14,19,24,29,34):
                objeto('bolardo','P0',s*x,-.04,-92.)
            for x in (12.2,25.9):
                objeto('banco-vestibulo','P0',s*x,-.034,-103.7,0)
                objeto('papelera','P0',s*x+1.53,-.034,-103.7)
            a,b=(s*9,-105.9),(s*33,-105.9)
            muro(a,b,-.038,.48,.42,material=LAD,nombre='pretil de jardín',luz=1)
            caja(s*21,.48,-105.91,24.1,.082,.64,material=PIED,luz=1)
            for z in (-67,-42,-23,14,47):
                luz_panel(s*42.1,5.25,z,1.25,1.25,13800,(1,.82,.59),nivel='P0')
        for x in (-30,-15,0,15,30):
            luz_foco(x,.15,-89.96,8400,(1,.74,.49),hacia=(0,1,.32),angulo=49,radio=.135)
            caja(x,-.031,-89.96,.45,.05,.38,material=GRIS,luz=1)
        # Peldaños de transición entre la plaza y el parterre.
        escalera(0,-116.99,-.036,1.14,12.34,giro=180,largo=2.23,
                 material=PIED,barandilla='acero',nombre='graderío de la plaza',luz=2)
        forjado(rect(0,-120.63,12.34,5.1),1.14,1.17,suelo=TERRAZA,material=LAD,
                nombre='rellano ante la fachada',luz=2)



# 9. Aparcamiento del intercambiador y plano peatonal superior.
# ---------------------------------------------------------------------------
PASO_CUPULA = 14.72
ANCHO_CUPULA = 15.92


def casquete():
    """Porción cuadrada de esfera con nervios a los cuatro apoyos y ojo de ventilación."""
    a,b=ANCHO_CUPULA*.5,PASO_CUPULA*.5
    radio=22.3
    cota=Y2+2.72-math.sqrt(radio*radio-a*a-b*b)
    def esfera(x,z,extra=0.):
        return x,cota+math.sqrt(radio*radio-x*x-z*z)+extra,z
    # El hueco en la clave se deja libre. Cada sector une 90 grados de
    # anillo al lado correspondiente de la planta, sin solapes en la arista.
    m=Malla('zinc')
    for s in (-1,1):
        for par in (False,True):
            def punto(u,v,extra=0.):
                x,z=(s*a,s*(2*u-1)*b) if par else (s*(1-2*u)*a,s*b)
                k=v+(1-v)*1.36/math.hypot(x,z)
                return esfera(x*k,z*k,extra)
            m.mat='zinc'
            m.rejilla(punto,8,7)
            m.mat=LAMAS
            m.rejilla(lambda u,v:punto(u,v,-.125),8,7,haz=False)
            m.mat=GRIS
            sec=[(-.058,-.118),(.058,-.118),(.058,.118),(-.058,.118)]
            for u in (0.,.5):
                m.extruir(sec,[punto(u,v,-.135) for v in np.linspace(0,1,7)],(1,0,1) if not par else (-1,0,1))
            for u in (.25,.75):
                m.extruir(sec,[punto(u,v,.011) for v in np.linspace(0,1,7)],(0,1,0))
            m.extruir(sec,[punto(u,.999,-.096) for u in np.linspace(0,1,9)],(0,1,0))
    h=esfera(1.36,0)[1]
    m.mat=HIERRO
    m.torno([(1.34,h-.15),(1.34,h+.144),(1.49,h+.145),(1.49,h-.127)],n=32)
    m.mat=GRIS
    m.torno([(1.3,h+.153),(1.36,h+.164),(1.5,h+.154)],n=32)
    m.mat=PIED
    m.caja(-a-.79,-a+.79,Y2,Y2+2.08,-b-.79,-b+.79,.03,'-y')
    m.mat=LAD
    m.caja(-a-.69,-a+.69,Y2+.23,Y2+2.62,-b-.69,-b+.69,.022,'+y')
    m.mat=GRIS
    m.caja(-a-.82,-a+.82,Y2+2.51,Y2+2.72,-b-.82,-b+.82,.02)
    # Quedan dos franjas para cinco vehículos a cada lado del eje del vial.
    m.mat=BLANCO
    for s in (-1,1):
        for z in np.linspace(-6.19,6.19,6):
            m.tapa(rect(s*5.19,z,4.52,.092),Y2+.022,True)
    return m.objeto('casquetes de aluminio y lucernarios de Cercanías',luz=0)


def aparcamiento():
    # Huella del intercambiador en planta, proyectada en el sistema del modelo.
    calle=Polygon([(64.5,-147.1),(65.4,-180.9),(93.,-175.7),(93.3,-182.2),
                   (112.2,-181.8),(111.8,-189.),(151.,-188.7),(150.7,-142.7),
                   (163.9,-69.7),(142.3,-66.7),(138,-69.6),(72,-82.09),(62.6,-120.5)])
    # El acceso histórico conserva el quiebro del cerramiento junto a la torre.
    andador=unary_union([box(62,-157.75,121,-123.7),box(66.2,-138.,122.,-105.55),
                         box(86.,-128.,124.,-100.55)])
    # Los apoyos de 1,64 m quedaban medio metro dentro del acristalamiento
    # de la galería. El borde del forjado enlaza con la galería, mientras
    # que la primera línea de pilares queda completamente al exterior.
    x0,z0=73.,-47.65
    x1,z1=x0+4*ANCHO_CUPULA,z0+14*PASO_CUPULA
    exterior=calle.union(box(72.,-94.5,x1+2.3,z1+17.)).union(andador)
    exterior=exterior.union(box(72.,-111.7,124.,-71.))
    paso=planta_llegadas()
    # La estación de Cercanías es otro plano. Aquí solo se cierra el volumen
    # que sustenta su aparcamiento para mirar desde los andenes de alta velocidad.
    with capa(nivel='P2',parte='base'):
        F.losa(exterior.difference(paso),Y2,1.02,HORM,TERRAZA,HORM,
               'plaza sobre Cercanías y aparcamiento',luz=2)
        borde=[(72.26,z1+17.),(x1+2.3,z1+17.),(x1+2.3,-68.86),(163.9,-69.7),
               (151.,-142.7),(151.,-188.7),(111.8,-189.)]
        for a,b in zip(borde,borde[1:]):
            muro(a,b,Y2,Y2+.85,.39,material=HORM,nombre='peto del aparcamiento',luz=1)
            muro(a,b,Y2+.85,Y2+.97,.52,material=PIED,nombre='albardilla de coronación',luz=1)
        # Franja rodada, isletas y pasos a nivel del acceso a la rotonda.
        solado(rect(131.8,-131.6,15.2,110.),Y2+.013,material=TACTIL,luz=1)
        solado(rect(96.9,-165.77,55.,9.33),Y2+.013,material=TACTIL,luz=1)
        senales=Malla(BLANCO)
        for z in np.arange(-182.2,-80.,6.38):
            senales.tapa(rect(131.8,z,.172,3.54),Y2+.027,True)
        for x in np.arange(124.7,139.5,1.16):
            senales.tapa(rect(x,-125.9,.61,4.86),Y2+.027,True)
        for z in np.arange(-169.9,-160.9,1.03):
            senales.tapa(rect(90.1,z,4.74,.44),Y2+.027,True)
        senales.objeto('cebreados de la parada del intercambiador',luz=0)
        for x,z in [(122.6,-139.7),(122.6,-119.01),(122.6,-99.13),(106.,-158.02),(81.09,-158.02)]:
            pilar(x,z,Y2,16.3,.14,material=GRIS,n=10,nombre='columna de la plaza',luz=0)
            caja(x,16.23,z,1.31,.14,.56,material=GRIS,luz=0)
            luz_panel(x,16.21,z,1.16,.5,19800,(1,.84,.69),nivel='P2')
            objeto('banco-vestibulo','P2',x-1.42,Y2,z+1.94,-90)
            objeto('papelera','P2',x-1.46,Y2,z+3.99)
        for z in np.arange(-158.,-101.6,3.87):
            if abs(z+125.9)>3.: objeto('bolardo','P2',123.39,Y2,z)
    with capa(nivel='P0',parte='base'):
        for a,b in zip(borde,borde[1:]):
            muro(a,b,-.37,Y2-1.02,.42,material=LAD,nombre='frente del intercambiador',luz=1)
        muro((72.3,-105.9),(72.3,z1+17.),-.5,Y2-1.02,.51,material=HORM,
             nombre='pantalla longitudinal de Cercanías',luz=2)
        for z in (-100.,-119.,-133.,-148.,-174.):
            for x in (74.,89.7,106.68,124.,139.59):
                if exterior.contains(Point(x,z)):
                    pilar(x,z,-.11,Y2-1.02,.81,material=HORM,n=12,luz=1)
        muro((60.,-181.01),(60.,-168),-.18,5.67,.43,material=LAD,luz=1)
        muro_cortina((60.,-152.),(60.,-143.1),-.18,5.66,modulo=1.53,alturas=[.58,3.51],
                     material=GRIS,nombre='cierre lateral de la sala de embarque',luz=0)
    with capa(nivel='P2',parte='cover'):
        puntos=[(x0+(x+.5)*ANCHO_CUPULA,0,z0+(z+.5)*PASO_CUPULA) for x in range(4) for z in range(14)]
        repetir(casquete(),puntos)
        for x in range(5):
            for j in (range(15) if x==4 else [14]):
                u,v=x0+x*ANCHO_CUPULA,z0+j*PASO_CUPULA
                caja(u,Y2,v,1.43,2.52,1.43,material=LAD,luz=0)
                caja(u,Y2+2.45,v,1.63,.24,1.63,material=GRIS,luz=0)
        for x,y,z in puntos:
            luz_panel(x,13.43,z+3.1,1.75,.32,3300,(1,.87,.61),nivel='P2')
        # Volumen de transición, donde la cubierta de servicio remata las filas.
        plano=Polygon([(72.26,-85.91),(128.,-73.91),(128.,z0),(72.26,z0)])
        F.losa(plano,12.31,.54,GRIS,'zinc',HORM,'marquesina del intercambiador',2)
        for x in (73.27,89.,106.32,127.6):
            pilar(x,z0-1.81,Y2,11.77,.57,material=GRIS,n=12,luz=1)
        for i in range(11):
            a=73.2+i*4.86
            caja(a,12.31,-60.66,.35,.17,24.7,material=GRIS,luz=0)

# === MONTAJE ===
REF = REFJ = os.path.join(QA,'60000','ref','')
COM = 'https://commons.wikimedia.org/wiki/File:'


def pv(lx, y, lz):
    x, z = a_mundo(lx, lz)
    return x, y, z


vista('nave-alta', 'Nave histórica desde el mirador', pv(1.5, 12.0, 61.5), pv(0, 10.2, 0), 62, COM + 'Atocha_Station_Interior_2010.jpg', REF + 'Atocha_Station_Interior_2010.jpg', hora=12.5)
vista('nave-suelo', 'Jardín tropical a pie de ala', pv(-20.5, 1.7, 26), pv(2, 9.5, -40), 58, COM + 'Lascar_Estaci%C3%B3n_de_Atocha_-_Interior_Plaza_(4606829859).jpg', REFJ + 'atocha-1.jpg', hora=13)
vista('fachada', 'Fachada a la glorieta de Carlos V', pv(-52, 2.6, -122), pv(-1, 11.5, -80), 42, COM + 'Estacion_Atocha_-_Jorge_Lascar.jpg', REFJ + 'atocha-11.jpg', hora=17)
vista('fachada-frente', 'Vidriera y torreones', pv(-6, 3, -165), pv(0, 13, -80), 34, hora=17)
vista('nave-corte', 'Nave en sección', pv(60, 60, 60), pv(0, 0, 0), 60, corte='cover')

# Fuentes públicas de las vistas para contrastar la escena. La biblioteca local
# de fotografías es opcional, solo se usa para la validación del modelado.
def guia(ide,nombre,ojo,mira,fov,ref,nivel,hora=13,carpeta='images2'):
    foto = 'madrid-atocha-'+ref+'.jpg'
    vista(ide,nombre,ojo,mira,fov,'https://www.seat61.com/'+carpeta+'/'+foto,REF+foto,hora=hora)
    E.vistas[ide]['nivel']=nivel


guia('fachada-frente','Fachada desde Carlos V',pv(-8.5,3.8,-175.1),pv(0,11.34,-80.),37,
     'exterior','P0',17,'images')
guia('nave-alta','Jardín desde el mirador',pv(3.55,7.99,57.66),pv(-3.2,7.1,-28.),58,
     'old4','P1',13,'images')
guia('nave-suelo','Jardín tropical a pie de ala',pv(-20.08,1.67,27.56),pv(2,8.35,-39.55),60,
     'old3','P0',13,'images')
guia('control','Control de alta velocidad en planta baja',(25.8,1.64,-165.27),(29.7,1.91,-155.34),53,
     'planta-baja','P0',10)
guia('vestibulo','Salidas y paneles de información',(12.4,1.69,-187.89),(15.6,2.91,-170.34),56,
     'planta-baja3','P0',10)
guia('embarque','Embarque de la planta primera',(-3.36,7.96,-182.5),(1.61,8.45,-162.74),56,
     'planta-primera','P1',11)
guia('anden','Sala hipóstila y rampas de salida',(15.85,1.68,-84.23),(16.21,4.15,-120.3),58,
     'new','P0',12,'images')
guia('reloj','La rotonda y la torre de Moneo',(160.,28.,-160.7),(64.5,16.9,-152.8),52,
     'overview','P2',18,'images2')
for ide,nombre,ojo,mira,angulo,nivel in [
    ('vista-anden','Desde el andén de las vías 3 y 4',(31.16,1.61,-97.85),(38.7,2.79,-50.),54,'P0'),
    ('paraguas','Los paraguas de Rafael Moneo',(-2.54,1.67,-51.),(-20.,15.2,15.2),56,'P0'),
    ('rampa','De los trenes a la pasarela',(48.79,1.67,143.82),(50.66,6.8,171.),52,'P0'),
    ('pasarela','Llegadas a nueve metros sobre las vías',(-41.78,10.66,187.54),(42.7,11.92,183.65),55,'P2'),
    ('patio','Vigas y claraboyas del nuevo vestíbulo',(22.09,10.69,179.1),(5.5,14.31,198.61),53,'P2'),
    ('galeria','Galería de conexión con Cercanías',(69.14,10.64,150.01),(66.2,11.58,122.11),59,'P2'),
    ('cupula','Detalle del intercambiador de Cercanías',(84.76,10.79,-153.52),(105.,15.3,-124.05),56,'P2'),
    ('aparcamiento','Las cúpulas del intercambiador',(84.29,10.64,-40.2),(77.75,12.7,-12.1),55,'P2'),
    ('cubiertas','Las cuatro cubiertas de Atocha',(281.,348.,524.),(0,6.,-10.08),53,'P2')]:
    vista(ide,nombre,ojo,mira,angulo,hora=12.8)
    E.vistas[ide]['nivel']=nivel
E.vistas['nave-corte']['cubierta']=False
E.vistas['nave-corte']['nivel']='P0'

def referencias():
    tesis='https://tecnica-vialibre.es/documentos/Libros/BorjaArostegui_Tesis.pdf#page='
    osm='https://www.openstreetmap.org/way/'
    for que,valor,modelo,pagina,nota in [
        ('Luz de la nave histórica',48.76,LUZ,345,'Distancia entre caras en la nave central, en metros.'),
        ('Distancia entre arcos principales',16.05,PASO,242,'En metros. El vano junto al nuevo testero cambia de paso.'),
        ('Cota sobre andén de la sala de embarque',6.3,Y1,242,'624,50 m frente a 618,20 m.'),
        ('Módulos de 1992',95,len(FILAS)*6+5,333,'El cierre sobre el aparcamiento suprime diez paraguas.'),
        ('Módulo longitudinal de los paraguas',16.6,MOD_Z,337,'En metros.'),
        ('Módulo transversal con su sesgo',17.66,PASO_T,337,'Medido a lo largo del dintel oblicuo.'),
        ('Cabeza maciza del módulo, largo',13.27,13.27,337,'En metros.'),
        ('Cabeza maciza del módulo, ancho',14.15,14.15,337,'En metros, sobre la oblicua.'),
        ('Diámetro de los fustes',1.2,1.2,336,'Cilindro de hormigón en metros.'),
        ('Altura hasta la cubierta',22.5,H_CUB,336,'Se incluye la cabeza del pilar.'),
        ('Nervios principales por módulo',8,8,338,'Las ramas secundarias cambian de canto.'),
        ('Longitud de la pantalla de Méndez Álvaro',160,160,352,'Frente hasta el cambio de nivel, en metros.'),
        ('Altura de la pantalla',15.4,21.9-6.5,352,'A partir del forjado de embarque.'),
        ('Altura de la torre',45,45,347,'Aproximada, incluidas las albardillas.'),
        ('Cubierta de 2010, número de módulos',42,len(EJES_T)*6,365,'Primera fase, seis módulos en cada una de las siete filas.'),
        ('Cubierta alta, altura de los pilares',14,14.06,366,'Cota de entrega al faldón.'),
        ('Cubierta alta, diámetro de los pilares',1.,1.,366,'Tubo sin zócalo de acero.'),
        ('Longitud del tablero de llegadas',103.7,TABLERO['w'],367,'El enlace lateral y las orejas de salida de los ascensores son adicionales.'),
        ('Ancho de la pasarela',33.15,TABLERO['d'],367,'Sobre los ejes de vías, en metros.'),
        ('Altura de la pasarela',9.,Y2,367,'Sobre la rasante del andén.'),
        ('Paso de los pórticos al sur',4.15,MOD_Z/4,367,'La marquesina intermedia ajusta el paso al hueco disponible.'),
        ('Altura de las marquesinas nuevas',10.,10.,367,'Altura de referencia del ala superior.'),
        ('Cúpulas conservadas en el aparcamiento',56,4*14,326,'De las cinco filas originales se convierte la primera en galería de llegadas, fig. 5.287.'),
        ('Pilastras del intercambiador',48,48,330,'Solo se representa la planta de la plaza.')]:
        medida(que,valor,modelo,tesis+str(pagina),nota)
    medida('Frente de la torre del reloj',7.56,7.56,osm+'307557636','Huella de OpenStreetMap.')
    medida('Diámetro del tambor del intercambiador',30.,30.,osm+'265320555','Diámetro de la envolvente.')
    medida('Número de vías de la terminal',15,len(E.vias),osm+'733993037','Ejes de parada, no el abanico exterior.')
    E.notas.extend([
        'Reconstrucción jugable de la nave de 1892 y de la terminal de 1992 con la ampliación de 2010. No representa las obras provisionales.',
        'Se toma el andén como cota cero y se absorbe la diferencia de 1,1 m con la nave histórica.',
        'La cubierta de llegadas se sitúa con la ortofoto del PNOA. La pasarela se centra en esa cubierta. Su posición y las transiciones entre cubiertas son aproximadas.',
        'Los controles y locales son escenográficos. Se agrupan escaleras junto a rampas y se desplazan apoyos para respetar los itinerarios del viajero.',
        'El borde de la plaza sigue el contorno de OSM 734136144. La rasante y los viales del intercambiador se simplifican. Las cuatro filas de cúpulas se ajustan a la ortofoto del PNOA.',
        'La rotonda representa el acceso de la plaza. Los andenes de Cercanías se visitan en la estación 18000.'])


referencias()

if toca('nave'):
    nave_cubierta()
if toca('alas'):
    alas()
if toca('frente'):
    cuerpo_bajo()
    torreones()
    vidriera()
    vidriera(True)
    torre_horaria()
if toca('salidas'):
    nave_suelo()
    salidas()
if toca('vias'):
    vias()
if toca('hipostila'):
    hipostila()
if toca('marquesinas'):
    marquesinas()
if toca('llegadas'):
    llegadas()
if toca('plaza'):
    plaza()
if toca('aparcamiento'):
    aparcamiento()
