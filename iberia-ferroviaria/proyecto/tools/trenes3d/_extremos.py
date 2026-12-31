"""Extremos de coche y herrajes: fuelles, enganches, topes, ópticas, limpias,
botones, tiradores, pasamanos y peldaños."""
import math
import numpy as np
from shapely.geometry import Polygon
from _malla import Malla, _unit, rect, _base


def _en_dir(m, p, d):
    """Lleva una malla construida mirando a +z a la posición p y dirección d."""
    R = _base(_unit(np.asarray(d, float)))
    for t in m.trozos:
        t.P, t.N = t.P @ R.T + p, t.N @ R.T
    return m


def boton_puerta(p, n, r=.036):
    """Pulsador de apertura: aro metálico, corona luminosa y botón."""
    m = Malla()
    m.torno([(r, -.01), (r, .006), (r * .86, .012), (r * .74, .012), (r * .74, .008)], 'z', (0, 0, 0), 'aluminio', 14, angulo=40)
    m.torno([(r * .74, .007), (r * .48, .007)], 'z', (0, 0, 0), 'luz_puerta', 14)
    m.torno([(r * .48, .003), (r * .46, .013), (0, .015)], 'z', (0, 0, 0), 'gris_claro', 12, angulo=40)
    return _en_dir(m, p, n)


def tirador_puerta(p, n, alto=.17):
    """Cazoleta con tirador vertical."""
    m = Malla()
    m.prisma(rect(-.032, -alto / 2, .032, alto / 2, .02, 3), 'z', -.004, .003, 'gris_oscuro', bisel=.002)
    m.tubo([(0, -alto * .36, .002), (0, -alto * .30, .018), (0, alto * .30, .018), (0, alto * .36, .002)], .007, 'aluminio', 6)
    m = _en_dir(m, p, n)
    return m


def optica(p, d, r, luz='faro', n=18):
    """Óptica con aro, reflector cromado y foco encendible."""
    m = Malla()
    m.torno([(r * 1.10, -.02), (r * 1.10, .012), (r * 1.02, .016), (r * .97, .010)], 'z', (0, 0, 0), 'gris_oscuro', n, angulo=40)
    m.torno([(r * .97, .010), (r * .80, -.022), (r * .56, -.045), (r * .50, -.047)], 'z', (0, 0, 0), 'cromo', n, angulo=60)
    m.torno([(r * .58, -.040), (r * .50, -.026), (r * .30, -.017), (0, -.014)], 'z', (0, 0, 0), luz, n, angulo=60)
    return _en_dir(m, p, d)


def limpiaparabrisas(casco, base, codo, escobilla, vista='frontal', lado=1, vuelo=.035, doble=True, arco=0, posturas=9):
    """Brazo articulado y escobilla que siguen el cristal, y las matrices 3×4 de
    cada postura del barrido. base, codo y escobilla = (p, q): puntos (a, b)."""
    s = 1 if lado > 0 else -1

    def en(a, b, f):
        x = a if vista != 'superior' else b
        l = s * (-1 if x < 0 else 1)
        q = (abs(a), b) if vista != 'superior' else (a, abs(b))
        return casco.en(q[0], q[1], vista, l, f)
    cb = np.asarray(base, float)

    def puntos(g):
        c, n = math.cos(math.radians(g)), math.sin(math.radians(g))
        R = np.array([[c, -n], [n, c]])
        gira = lambda p: cb + R @ (np.asarray(p, float) - cb)
        pb, nb = en(*cb, 0)
        pc, nc = en(*gira(codo), 0)
        a, b = gira(escobilla[0]), gira(escobilla[1])
        q = [en(*(a + (b - a) * f), 0) for f in np.linspace(0, 1, 9)]
        return pb, nb, pc + nc * vuelo, nc, np.array([x[0] for x in q]), np.array([x[1] for x in q])
    pb, nb, pc, nc, Q, NQ = puntos(0)
    m = Malla()
    m.cilindro(pb - nb * .01, pb + nb * (vuelo + .01), .024, 'negro', 10, bisel=.004)
    m.tubo([pb + nb * vuelo, (pb + pc) / 2 + nb * .012, pc], .011, 'negro', 6)
    if doble:
        o = _unit(np.cross(pc - pb, nb)) * .035
        m.tubo([pb + nb * vuelo + o, pc + o * .5], .007, 'negro', 5)
    m.tubo(Q + NQ * .007, .006, 'goma', 4)
    m.tubo(Q + NQ * .021, .008, 'negro', 5)
    m.cilindro(pc, Q[4] + NQ[4] * .021, .009, 'negro', 6)
    base0 = np.vstack([pb[None], pb[None] + nb * .3, pc[None], Q, Q + NQ * .1])
    r = []
    for g in (np.linspace(0, arco, posturas) if arco else []):
        b2, n2, c2, _, Q2, NQ2 = puntos(g)
        B = np.vstack([b2[None], b2[None] + n2 * .3, c2[None], Q2, Q2 + NQ2 * .1])
        w = np.r_[6., 2., 1., np.ones(18)][:, None]
        a0, b0 = (base0 * w).sum(0) / w.sum(), (B * w).sum(0) / w.sum()
        U, _, Vt = np.linalg.svd(((base0 - a0) * w).T @ (B - b0))
        D = np.diag([1, 1, np.sign(np.linalg.det(Vt.T @ U.T))])
        R = Vt.T @ D @ U.T
        r.append([round(float(v), 5) for v in np.c_[R, b0 - R @ a0].ravel()])
    return m, r


def fuelle(contorno, largo=.5, pliegues=5, hondo=.07, mat='fuelle', marco='gris_oscuro', nivel='cerca'):
    """Fuelle de intercirculación entre z = 0 y z = largo.
    contorno = anillo exterior [(x, y)…] cerrado, visto de frente."""
    m = Malla()
    c = np.asarray(contorno, float)
    if nivel == 'lejano':
        return m.prisma(c, 'z', 0, largo, mat, tapas=(False, False))
    k = 2 * pliegues + 1
    if nivel == 'medio':
        return m.prisma(np.array(Polygon(c).buffer(-hondo / 2).exterior.coords)[:-1], 'z', 0, largo, mat, tapas=(False, False))
    cen = np.array([0, (c[:, 1].min() + c[:, 1].max()) / 2])
    med = np.array([np.ptp(c[:, 0]) / 2, np.ptp(c[:, 1]) / 2])
    dz = largo / (k + 1)
    P, F = [], []
    n = len(c)
    an = []
    for i in range(k):
        e = 0 if i % 2 else hondo
        an.append((cen + (c - cen) * (1 - e / med), dz * (i + 1)))
    an = [(an[0][0], 0.)] + an + [(an[-1][0], largo)]
    area = np.sum(c[:, 0] * np.roll(c[:, 1], -1) - np.roll(c[:, 0], -1) * c[:, 1])
    for q, z in an:
        P.append(np.c_[q, np.full(n, z)])
    P = np.concatenate(P)
    i, j = np.meshgrid(np.arange(len(an) - 1), np.arange(n), indexing='ij')
    i, j = i.ravel(), j.ravel()
    j2 = (j + 1) % n
    a, b, c2, d = i * n + j, i * n + j2, (i + 1) * n + j2, (i + 1) * n + j
    F = np.concatenate([np.stack([a, b, c2], 1), np.stack([a, c2, d], 1)])
    m.poner(P, F if area > 0 else F[:, ::-1], mat, angulo=50)
    if marco:
        cc = np.array(Polygon(np.asarray(contorno, float)).buffer(.012).exterior.coords)[:-1]
        ii = np.array(Polygon(np.asarray(contorno, float)).buffer(-hondo * 1.3).exterior.coords)[:-1]
        for z in (.0, largo - .025):
            m.prisma(cc, 'z', z, z + .025, marco, agujeros=[ii])
    return m


def enlace_bajo(largo=.5, ancho=1.0, y=.95):
    """Enganche permanente, latiguillos y amortiguadores entre coches."""
    m = Malla()
    m.cilindro((0, y - .02, -.35), (0, y - .02, largo + .35), .075, 'acero_oscuro', 10)
    m.caja(0, y - .02, largo / 2, .30, .26, .16, 'gris_oscuro', bisel=.02)
    for s in (-1, 1):
        for i, (x, mat) in enumerate(((.38, 'cable'), (.46, 'cable'), (.54, 'cable_rojo'))):
            t = np.linspace(0, 1, 7)
            m.tubo([(s * x, y - .02 * i - .24 * math.sin(math.pi * f), -.10 + (largo + .2) * f) for f in t], .017, mat, 6)
    return m


def enganche_scharfenberg(z=-.35, y=1.0, hasta=.6, tapa=False):
    """Enganche automático tipo 10: cabeza con cono, cuerno y placa eléctrica."""
    m = Malla()
    m.cilindro((0, y, hasta), (0, y, z + .30), .07, 'acero_oscuro', 12)
    m.torno([(.07, 0), (.11, .02), (.11, .10), (.07, .13)], 'z', (0, y, z + .42), 'gris_oscuro', 12)
    m.prisma(rect(-.17, y - .20, .17, y + .17, .05, 3), 'z', z, z + .20, 'acero', bisel=.015)
    m.torno([(.03, .10), (.09, .0), (.0801, .0)][::-1] + [(.0, .10)], 'z', (.075, y, z - .001), 'negro', 12)
    m.torno([(0, -.13), (.03, -.12), (.075, .01)], 'z', (-.075, y, z), 'acero', 12, angulo=50)
    m.caja(0, y - .27, z + .05, .42, .12, .10, 'gris_oscuro', bisel=.012)
    m.tubo([(.17, y + .02, z + .05), (.25, y + .05, z - .10), (.21, y + .06, z - .17)], .013, 'acero', 6)
    for s in (-1, 1):
        m.tubo([(s * .16, y - .10, z + .2), (s * .24, y - .32, z + .3), (s * .3, y - .25, hasta)], .018, 'cable', 6, blando=5)
    return m


def topes_y_gancho(z=0., y=1.05, ancho=.925, largo=.62, placa=(.45, .34)):
    """Topes UIC y tornillo de tracción (locomotoras y coches clásicos)."""
    m = Malla()
    for s in (-1, 1):
        x = s * ancho
        m.torno([(.17, 0), (.17, -.03), (.115, -.05), (.105, -largo * .55)][::1], 'z', (x, y, z), 'gris_oscuro', 16)
        m.torno([(.085, -largo * .4), (.085, -largo + .05), (.12, -largo + .025)], 'z', (x, y, z), 'acero', 16)
        c = [(x + a, y + b) for a, b in rect(-placa[0] / 2, -placa[1] / 2, placa[0] / 2, placa[1] / 2, .10, 4)]
        m.prisma(c, 'z', z - largo, z - largo + .03, 'acero_oscuro', bisel=.008)
    m.caja(0, y, z - .02, .36, .30, .05, 'gris_oscuro', bisel=.01)
    m.prisma([(z - .02, y + .05), (z - .30, y + .06), (z - .36, y + .13), (z - .30, y + .17), (z - .42, y + .10),
              (z - .40, y - .03), (z - .30, y - .06), (z - .02, y - .06)], 'x', -.03, .03, 'acero', bisel=.006)
    m.tubo([(0, y - .02, z - .28), (0, y - .16, z - .30), (0, y - .34, z - .26)], .022, 'acero', 8)
    m.cilindro((-.11, y - .19, z - .3), (.11, y - .19, z - .3), .016, 'acero', 6)
    for s in (-1, 1):
        for x, mat in ((.34, 'cable'), (.44, 'cable')):
            m.tubo([(s * x, y - .06, z - .02), (s * x, y - .10, z - .14), (s * x, y - .30, z - .20), (s * x, y - .42, z - .10)], .017, mat, 6, blando=3)
            m.cilindro((s * x, y - .06, z), (s * x, y - .06, z - .06), .026, 'rojo' if x > .4 else 'acero', 8)
    return m


def quitapiedras(planta, y0, y1, mat='carroceria:faldon', espesor=.03, vuelo=.05):
    """Quitanieves o faldón delantero: chapa que sigue una planta [(x, z)…] con
    x ≥ 0, reflejada, entre y0 e y1; `vuelo` lo inclina hacia delante abajo."""
    m = Malla()
    p = np.asarray(planta, float)
    p = np.vstack([p[::-1] * (-1, 1), p[1:] if abs(p[0, 0]) < 1e-9 else p])
    n = len(p)
    # normal exterior en planta
    t = _unit(np.gradient(p, axis=0))
    nn = np.stack([t[:, 1], -t[:, 0]], 1)
    if nn[n // 2, 1] > 0:
        nn = -nn
    f = np.linspace(0, 1, 5)
    P = np.concatenate([np.c_[p[:, 0] + nn[:, 0] * vuelo * (g ** 2), np.full(n, y1 + (y0 - y1) * g), p[:, 1] + nn[:, 1] * vuelo * g ** 2] for g in f])
    i, j = np.meshgrid(np.arange(len(f) - 1), np.arange(n - 1), indexing='ij')
    i, j = i.ravel(), j.ravel()
    a, b, c, d = i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j
    F = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
    k = np.cross(P[F[0, 1]] - P[F[0, 0]], P[F[0, 2]] - P[F[0, 0]])
    if k @ np.array([nn[0, 0], 0, nn[0, 1]]) < 0:
        F = F[:, ::-1]
    m.poner(P, F, mat, angulo=50)
    dentro = P.copy()
    dentro[:, 0] -= np.tile(nn[:, 0], len(f)) * espesor
    dentro[:, 2] -= np.tile(nn[:, 1], len(f)) * espesor
    m.poner(dentro, F[:, ::-1], 'bajo', angulo=50)
    o = (len(f) - 1) * n
    for j in range(n - 1):                 # canto inferior
        q = [P[o + j], P[o + j + 1], dentro[o + j + 1], dentro[o + j]]
        nz = np.cross(np.subtract(q[1], q[0]), np.subtract(q[2], q[0]))
        m.cuadro(q if nz[1] < 0 else q[::-1], mat)
    return m


def pasamanos(puntos, r=.015, mat='carroceria:pasamanos', n=8):
    return Malla().tubo(puntos, r, mat, n)


def peldano(x, y, z, ancho=.45, vuelo=.18, lado=1, mat='antideslizante'):
    """Peldaño de chapa perforada con sus escuadras."""
    m = Malla()
    m.caja(x + lado * vuelo / 2, y, z, vuelo, .02, ancho, mat, bisel=.004)
    for s in (-1, 1):
        m.prisma([(x, y - .01), (x + lado * vuelo * .9, y - .01), (x, y + .13)], 'z', z + s * ancho / 2 - .006, z + s * ancho / 2 + .006, 'gris_oscuro')
    return m
