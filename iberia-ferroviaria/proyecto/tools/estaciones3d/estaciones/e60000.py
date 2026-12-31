"""Madrid-Puerta de Atocha (60000).

Nave histórica de Alberto de Palacio (1892) y terminal de Rafael Moneo (1992, ampliada en 2010).

Fuentes de las medidas
  [T]  B. Aróstegui, «La transformación de las grandes estaciones europeas…», tesis UPM: plantas de IDOM a las cotas
       619,3 y 624,5 (figs. 5.95 a 5.99), sección de las rampas (5.92), módulo de la cubierta (5.234 y 5.237), sección del
       acceso a andenes (5.256), alzados (5.247 y 5.254), cubierta de llegadas (5.277 a 5.280).
  [O]  OpenStreetMap: contornos y alturas de la nave, las alas, la torre y la cúpula de Cercanías.
  [F]  Fotografías de Wikimedia Commons citadas en cada vista.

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


def _limpio(f, V):
    """Quita de una cara los vértices repetidos seguidos: Blender se cae con polígonos degenerados."""
    ix, uv = list(f[0]), list(f[1]) if f[1] is not None else None
    q = [tuple(np.round(np.asarray(V[i]) * 20000)) for i in ix]
    si = [i for i in range(len(ix)) if q[i] != q[i - 1]]
    if len(si) == len(ix) and len(set(q)) == len(q):
        return f
    if len({q[i] for i in si}) < 3 or len({q[i] for i in si}) < len(si):
        return None
    return (tuple(ix[i] for i in si), [uv[i] for i in si] if uv else None, f[2], f[3])


_crear0 = T._crear


def _crear(nombre, V, F, k):
    F = [g for g in (_limpio(f, V) for f in F) if g]
    return _crear0(nombre, V, F, k)


T._crear = _crear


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
            c = [(sg * x, y, 0.) for x, y in curva(12, .16, 7.0 if False else 6.9, 24.6)]
            cor.extruir(perfil('T80x9')[0] if False else [(-.045, -.07), (.045, -.07), (.045, -.058), (.006, -.058), (.006, .07), (-.006, .07), (-.006, -.058), (-.045, -.058)], c, (0, 1, 0))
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
            cam = [(0, 0, z) for z in tr]
            q = [(sg * x, y) for x, y in pin]
            f.extruir(q if sg < 0 else q, cam if sg > 0 else cam, abierto=True) if False else None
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


def letras(texto, alto, fondo=.05, material='pintura', centro=True, paso=1.0, fuente='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', **k):
    """Rótulo corpóreo en el plano XY local mirando a +z, con la línea de base en y = 0."""
    c = T.bpy.data.curves.new('txt', 'FONT')
    if os.path.exists(fuente):
        c.font = T.bpy.data.fonts.load(fuente, check_existing=True)
    c.body, c.size, c.extrude, c.resolution_u, c.space_character = texto, alto / .73, fondo / 2, 3, paso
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
PASOS = {1: [z for z in CENTROS if -14.5 < z < -7 or 2 < z < 0], -1: [z for z in CENTROS if 5 < z < 21.6 or -44.6 < z < -31.4]}     # pasillos de acceso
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


# === MONTAJE ===
REF, REFJ = '/home/user/qa/e3d/60000/ref/', '/home/user/qa/visor/jardin/ref/'
COM = 'https://commons.wikimedia.org/wiki/File:'


def pv(lx, y, lz):
    x, z = a_mundo(lx, lz)
    return x, y, z


vista('nave-alta', 'Nave histórica desde el mirador', pv(1.5, 12.0, 61.5), pv(0, 10.2, 0), 62, COM + 'Atocha_Station_Interior_2010.jpg', REF + 'Atocha_Station_Interior_2010.jpg', hora=12.5)
vista('nave-suelo', 'Jardín tropical a pie de ala', pv(-20.5, 1.7, 26), pv(2, 9.5, -40), 58, COM + 'Lascar_Estaci%C3%B3n_de_Atocha_-_Interior_Plaza_(4606829859).jpg', REFJ + 'atocha-1.jpg', hora=13)
vista('fachada', 'Fachada a la glorieta de Carlos V', pv(-52, 2.6, -122), pv(-1, 11.5, -80), 42, COM + 'Estacion_Atocha_-_Jorge_Lascar.jpg', REFJ + 'atocha-11.jpg', hora=17)
vista('fachada-frente', 'Vidriera y torreones', pv(-6, 3, -165), pv(0, 13, -80), 34, hora=17)
vista('nave-corte', 'Nave en sección', pv(60, 60, 60), pv(0, 0, 0), 60, corte='cover')

if toca('nave'):
    nave_cubierta()
if toca('alas'):
    alas()
if toca('frente'):
    cuerpo_bajo()
