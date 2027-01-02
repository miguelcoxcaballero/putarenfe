#!/usr/bin/env python3
"""Familia de iconos 3D de los menús, modelados por código y renderizados con Cycles.

  python3 tools/iconos3d/iconos.py                    todos
  python3 tools/iconos3d/iconos.py moneda tren-av     solo esos
  python3 tools/iconos3d/iconos.py --hoja /tmp/h.png  hoja de contacto de lo ya renderizado
  opciones: --hilos 2  --muestras 32  --destino dist/red/media/objetos
"""
import argparse
import math
import os
import random
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402
from taller_iconos import *  # noqa: E402,F403
import taller_iconos as T  # noqa: E402

RAIZ = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
ICONOS = {}


def icono(nombre):
    def f(g):
        ICONOS[nombre] = g
        return g
    return f


# =================================================================== dinero
def disco_moneda(r=1., g=.22, m=None, simbolo=True, dientes=44):
    """Moneda tumbada con canto estriado, gráfila y euro en relieve. Cara arriba en z=g."""
    m = m or oro()
    n = dientes * 4
    P = [((r - .022 * r * (i % 4 in (2, 3))) * math.cos(2 * PI * i / n), (r - .022 * r * (i % 4 in (2, 3))) * math.sin(2 * PI * i / n)) for i in range(n)]
    placa(P, g, m, (0, 0, g / 2), b=g * .2, r=0, tumbada=True)
    aro(r * .86, r * .075, m, (0, 0, g - .01 * r), esc=(1, 1, .8))
    if simbolo:
        euro(r * .52, r * .16, m, (0, 0, g + .035 * r), tumbada=True)


@icono('moneda')
def _():
    with grupo(rot=(68, 0, 22)):
        disco_moneda(1, .26)


@icono('monedas')
def _():
    random.seed(4)
    for x, y, n in ((-.10, .55, 7), (-1.05, .15, 4), (.85, .25, 5)):
        for i in range(n):
            with grupo((x + random.uniform(-.05, .05), y + random.uniform(-.05, .05), i * .215), (0, 0, random.uniform(-40, 40))):
                disco_moneda(.56, .2, simbolo=i == n - 1, dientes=30)
    with grupo((-.16, -.55, .50), (66, 0, 20)):
        disco_moneda(.64, .2, dientes=34)
    with grupo((.72, -.62, 0), (0, 0, 15)):
        disco_moneda(.44, .17, dientes=26)


# =================================================================== caras
def ficha_cara(color, borde=CREMA):
    """Ficha redonda de esmalte con aro; devuelve el frente en y=-.2"""
    c = esmalte(color, rug=.24, capa=.8)
    P = [(0, -.16), (.80, -.16), (.97, -.08), (1.0, 0), (.97, .09), (.86, .16), (.80, .15)]
    torno(P + [(0, .15)], esmalte(borde), rot=(90, 0, 0), redondeo=.05)
    # cúpula abombada
    torno([(0, .06)] + [(.80 * math.cos(a), .10 + .22 * math.sin(a)) for a in np.linspace(0, PI / 2, 14)], c, rot=(90, 0, 0))


def _z_cupula(x, z):
    return -(.10 + .22 * math.sqrt(max(0, 1 - (x * x + z * z) / .64)))


def ojo_ficha(x, z, h=.15, w=.085):
    bola(1, negro(), (x, _z_cupula(x, z) + .005, z), (w, .045, h))
    bola(1, luminoso('#ffffff', 1), (x - .028, _z_cupula(x, z) - .037, z + h * .42), (.026, .014, .032))


def boca_tubo(P, r=.05, m=None):
    tubo([(x, _z_cupula(x, z) - .008, z) for x, z in P], r, m or negro())


@icono('cara-feliz')
def _():
    with grupo(rot=(-6, 0, 20)):
        ficha_cara(luz(VERDE, 1.10))
        for s in (-1, 1):
            ojo_ficha(s * .27, .20)
            bola(1, esmalte(ROJO), (s * .50, _z_cupula(.5, -.05) + .012, -.05), (.10, .025, .065))
        # sonrisa abierta con lengua y dientes
        A = circulo(.40, 0, -.09, 30, 180, 360)
        V, F, k = [], [], 8
        for i, (x, z) in enumerate(A):
            for j in range(k + 1):
                zz = -.09 + (z + .09) * j / k
                V.append((x, _z_cupula(x, zz) - .006, zz))
        for i in range(len(A) - 1):
            for j in range(k):
                F.append((i * (k + 1) + j, i * (k + 1) + j + 1, (i + 1) * (k + 1) + j + 1, (i + 1) * (k + 1) + j))
        o = malla(V, F, negro())
        d = o.modifiers.new('g', 'SOLIDIFY')
        d.thickness, d.offset = .03, 0
        boca_tubo([(-.40, -.09), (-.2, -.09), (0, -.09), (.2, -.09), (.40, -.09)], .032)
        boca_tubo([(.40 * math.cos(a), -.09 + .40 * math.sin(a)) for a in np.linspace(PI, 2 * PI, 13)], .032)
        boca_tubo([(-.27, -.16), (-.13, -.16), (0, -.16), (.13, -.16), (.27, -.16)], .058, esmalte(CREMA))
        bola(1, esmalte(ROJO), (0, _z_cupula(0, -.37) - .012, -.375), (.19, .035, .085))


@icono('cara-seria')
def _():
    with grupo(rot=(-6, 0, 20)):
        ficha_cara(OCRE)
        for s in (-1, 1):
            ojo_ficha(s * .27, .16, .13)
            boca_tubo([(s * .16, .40), (s * .27, .415), (s * .39, .40)], .034)
        boca_tubo([(-.30, -.27), (-.1, -.27), (.1, -.27), (.30, -.27)], .05)


@icono('cara-triste')
def _():
    with grupo(rot=(-6, 0, 20)):
        ficha_cara(ROJO)
        for s in (-1, 1):
            ojo_ficha(s * .27, .10, .13)
            boca_tubo([(s * .14, .40), (s * .27, .36), (s * .42, .27)], .036)
        boca_tubo([(.33 * math.cos(a), -.56 + .30 * math.sin(a)) for a in np.linspace(PI * .9, PI * .1, 11)], .05)
        m = mat('#8fc4ee', rug=.08, capa=1, ao=.3)
        with grupo((.46, _z_cupula(.46, -.1) - .03, -.14)):
            organico([('e', (0, 0, 0), (.085, .05, .10)), ('c', (0, 0, .05), (0, 0, .17), .05, .012)], m, k=.04, paso=.012)


# =================================================================== trenes
class Casco:
    """Casco de alta velocidad. s: distancia a la punta; t: ángulo (0 costado derecho, 90 techo)."""
    def __init__(o, W=.64, H=1.26, B=.10, ZP=.44, largo=3.0, afila=1.35, n=2.55):
        o.W, o.H, o.B, o.ZP, o.L, o.af, o.n = W, H, B, ZP, largo, afila, n

    def p(o, s, t, off=0.):
        if off:
            d, h = 1e-3, .4
            s = max(s, .004)
            a = o.p(s + d, t) - o.p(s - d, t)
            b = o.p(s, t + h) - o.p(s, t - h)
            n = np.cross(a, b)
            return o.p(s, t) + n / max(np.linalg.norm(n), 1e-12) * off
        s = max(s, 0)
        q = min(s / o.af, 1)
        w = o.W * (1 - (1 - q) ** 2.3) ** .60
        r = min(s / .50, 1)
        red = (1 - (1 - r) ** 2) ** .5
        k = min(s / (o.af * 1.15), 1)
        sube = k * k * (3 - 2 * k)
        top = o.ZP + .20 * red + (o.H - o.ZP - .20) * (.30 * math.sin(k * PI / 2) + .70 * sube)
        bot = o.ZP - (o.ZP - o.B) * red
        zc = o.ZP + .12 * sube
        a = math.radians(t)
        ca, sa, e = math.cos(a), math.sin(a), 2 / o.n
        return np.array([w * math.copysign(abs(ca) ** e, ca), s,
                         zc + ((top - zc) if sa >= 0 else (zc - bot)) * math.copysign(abs(sa) ** e, sa)])

    def banda(o, t0, t1, m, off=0., s=(0, None), nv=40):
        """Franja entre dos ángulos, que pueden ser funciones de s. Más densa en la punta."""
        f0 = t0 if callable(t0) else (lambda s: t0)
        f1 = t1 if callable(t1) else (lambda s: t1)
        s0, s1 = s[0], s[1] or o.L

        def f(u, v):
            x = s0 + (s1 - s0) * u ** (2.2 if s0 == 0 else 1)
            a = f0(x) + (f1(x) - f0(x)) * v
            return o.p(x, a, off)
        return superficie(f, 70, nv, m)

    def parche(o, s, t, ds, dt, m, alto=.012, n=3.5, forma=None, nr=10, na=64):
        """Pieza encastrada de contorno superelíptico sobre la chapa, con el canto redondeado."""
        V, F = [], []
        for i in range(nr + 1):
            r = (i / nr) ** .7
            for j in range(na):
                a = 2 * PI * j / na
                x = r * math.copysign(abs(math.cos(a)) ** (2 / n), math.cos(a))
                y = r * math.copysign(abs(math.sin(a)) ** (2 / n), math.sin(a))
                if forma:
                    x, y = forma(x, y)
                h = alto * (1 - r ** 8) - .006 * r ** 8
                V.append(o.p(s + x * ds, t + y * dt, h))
        for i in range(nr):
            for j in range(na):
                k = (j + 1) % na
                F.append((i * na + j, (i + 1) * na + j, (i + 1) * na + k, i * na + k))
        ob = malla(V, F, m)
        T._soldar(ob.data)
        return ob


def morro_av(largo=2.7, crema=CREMA, baja=CIRUELA, raya=ROJO, panto=True):
    c = Casco(largo=largo)
    sube = lambda s: -14 + 30 * (1 - math.exp(-max(0, s - .25) * 1.1))
    fina = lambda s: sube(s) + 3.2 + 5.5 * min(1, s / 1.2)
    c.banda(fina, lambda s: 180 - fina(s), esmalte(crema, rug=.22, capa=.9), nv=60)
    for a, b in ((sube, fina), (lambda s: 180 - fina(s), lambda s: 180 - sube(s))):
        c.banda(a, b, esmalte(raya, rug=.22, capa=.9), nv=6)
    c.banda(lambda s: 180 - sube(s), lambda s: 360 + sube(s), esmalte(baja, rug=.22, capa=.9), nv=60)
    # tapa trasera
    P = [tuple(c.p(largo, t)) for t in np.linspace(0, 360, 73)[:-1]]
    malla(P, [tuple(range(72))], goma())
    c.parche(.98, 90, .40, 52, negro(), .016, 2.7, lambda x, y: (x + .22 * y * y, y * (.86 + .14 * x)))
    for t in (38, 142):
        s = 1 if t < 90 else -1
        c.parche(.36, t, .20, 13, negro(), .012, 2.3, lambda x, y, s=s: (x, y - s * .55 * x))
        c.parche(.35, t + s * 1, .13, 7.5, luminoso('#fff1c9', 1.6), .03, 2.2, lambda x, y, s=s: (x, y - s * .5 * x))
    for t in (27, 153):
        c.parche(2.12, t + (3 if t < 90 else -3), .44, 8.5, negro(), .012, 5)
        c.parche(1.50, t - (4 if t < 90 else -4), .085, 18, esmalte(luz(crema, .93), rug=.25), .012, 6)
        c.parche(1.50, t + (2 if t < 90 else -2), .05, 7, negro(), .018, 4)
    # enganche y faldón
    c.parche(.10, -90 + 360, .01, 1, goma())
    return c


@icono('tren-av')
def _():
    with grupo(rot=(0, 0, -17)):
        morro_av(2.55)


def frontal(w=1.2, h=1.35, largo=1.7, cuerpo=CREMA, cara=ROJO, banda=CIRUELA, n_v=2):
    """Coche de frontal cuadrado: el frente en y=0, hacia -Y."""
    z0 = .22
    caja((w, largo, h), esmalte(cuerpo, rug=.25, capa=.8), (0, largo / 2, z0 + h / 2), b=.17, seg=8)
    # zócalo y franjas
    caja((w + .03, largo + .03, .30), esmalte(banda, rug=.25, capa=.8), (0, largo / 2, z0 + .17), b=.13, seg=6)
    caja((w + .022, largo + .022, .07), esmalte(cara, rug=.25), (0, largo / 2, z0 + .36), b=.034)
    # máscara negra con luna
    placa(rect(w * .86, h * .62, 0, 0), .07, esmalte(cara, rug=.25, capa=.8), (0, -.012, z0 + h * .62), b=.03, r=.13)
    placa(rect(w * .74, h * .40, 0, 0), .07, negro(), (0, -.035, z0 + h * .67), b=.025, r=.09)
    placa(rect(w * .40, .085), .05, luminoso('#ffbf4f', 1.7), (0, -.055, z0 + h * .855 - .02), b=.015, r=.03)
    for s in (-1, 1):
        cil(.095, .07, acero(), (s * w * .33, -.035, z0 + .47), (90, 0, 0), .02)
        cil(.072, .07, luminoso('#fff1c9', 2.4), (s * w * .33, -.050, z0 + .47), (90, 0, 0), .025)
        # limpiaparabrisas
        tubo([(s * .05, -.085, z0 + h * .50), (s * .26, -.085, z0 + h * .66)], .014, goma(), suave=False)
    # enganche
    caja((.26, .2, .14), goma(), (0, -.05, z0 + .02), b=.04)
    cil(.07, .12, acero('#8d8f9a'), (0, -.16, z0 + .02), (90, 0, 0), .02)
    # costado: puerta y ventanas en los dos lados
    for s in (-1, 1):
        x = s * (w / 2 + .004)
        L = largo - .42
        caja((.05, .40, h * .70), esmalte(cara, rug=.25, capa=.8), (x, .56, z0 + .10 + h * .39), b=.022)
        caja((.05, .012, h * .66), goma(), (x + s * .004, .56, z0 + .10 + h * .39), b=.004)
        for k in (-1, 1):
            caja((.05, .12, h * .30), negro(), (x + s * .012, .56 + k * .09, z0 + h * .60), b=.022)
        for i in range(n_v):
            y = .56 + .44 + i * .42
            if y + .17 < largo:
                caja((.05, .34, h * .33), negro(), (x, y, z0 + h * .63), b=.024)
        for y in (.45, largo - .4):
            for d in (-.17, .17):
                cil(.15, .1, acero('#7c7480'), (s * w * .40, y + d, .15), (0, 90, 0), .03)
    # techo
    caja((w * .62, .62, .16), esmalte(luz(cuerpo, .80)), (0, .55, z0 + h + .05), b=.05)
    for i in range(4):
        caja((w * .46, .05, .03), goma(), (0, .36 + i * .125, z0 + h + .135), b=.012)


@icono('tren-cercanias')
def _():
    with grupo(rot=(0, 0, -6)):
        frontal(1.25, 1.35, 1.75)


# =================================================================== edificios
def arco_2d(w, h, cx=0, z=0):
    """Hueco de medio punto de anchura w y altura total h apoyado en z."""
    r = w / 2
    return [(cx - r, z)] + [(cx + r, z)] + circulo(r, cx, z + h - r, 16, 0, 180)


def esfera_reloj(r, m_aro=None, hora=10, minuto=9, fondo=CREMA, g=.10):
    """Reloj mirando a -Y con el centro en el origen."""
    torno([(r * .9, -g / 2), (r, -g / 2), (r * 1.06, 0), (r, g * .62), (r * .90, g * .62), (r * .86, g * .2)], m_aro or laton(), rot=(90, 0, 0), redondeo=r * .05)
    cil(r * .92, g * .6, esmalte(fondo, rug=.35), rot=(90, 0, 0), b=.01)
    n = negro()
    for i in range(12):
        a = PI / 6 * i
        L = r * (.20 if i % 3 == 0 else .11)
        caja((r * (.085 if i % 3 == 0 else .05), .02, L), n, (math.sin(a) * (r * .80 - L / 2), -g * .32, math.cos(a) * (r * .80 - L / 2)), (0, math.degrees(a), 0), b=.006)
    for ang, L, w in ((hora * 30 + minuto / 2, r * .48, .13), (minuto * 6, r * .68, .095)):
        a = math.radians(ang)
        caja((r * w, .03, L * 1.2), n, (math.sin(a) * L * .42, -g * .42, math.cos(a) * L * .42), (0, ang, 0), b=.01)
    cil(r * .11, .07, esmalte(ROJO), (0, -g * .48, 0), (90, 0, 0), .015)


def ventana_arco(x, y, z, w, h, m=None, marco=None):
    placa(arco_2d(w * 1.30, h * 1.12), .07, marco or esmalte(luz(CREMA, .96)), (x, y, z - h * .04), b=.02, r=.02)
    placa(arco_2d(w, h), .09, m or luminoso('#ffcf7a', .95), (x, y - .006, z), b=.01, r=.015)
    caja((w * .10, .105, h * .96), esmalte(CIRUELA), (x, y - .006, z + h * .48), b=.008)
    caja((w, .105, w * .10), esmalte(CIRUELA), (x, y - .006, z + h * .55), b=.008)


@icono('estacion')
def _():
    muro, pied, tej = esmalte(CREMA, rug=.5, capa=.15), esmalte('#e8cfae', rug=.55, capa=.1), esmalte(CIRUELA, rug=.35)
    with grupo(rot=(0, 0, 4)):
        caja((2.72, 1.30, .12), pied, (0, 0, 0), b=.04, base=True)
        caja((1.10, .36, .07), pied, (0, -.74, 0), b=.025, base=True)
        for s in (-1, 1):
            caja((.86, .80, .74), muro, (s * .86, .05, .12), b=.03, base=True)
            caja((.94, .88, .09), pied, (s * .86, .05, .84), b=.03, base=True)
            caja((.90, .84, .32), tej, (s * .86, .05, .92), b=.05, base=True, cono=.78)
            for k in (-.20, .20):
                ventana_arco(s * .86 + k, -.35, .26, .21, .42)
        for k in (-.16, .16):
            with grupo((1.29, .05 + k * 1.1, .26), (0, 0, 90)):
                ventana_arco(0, 0, 0, .21, .42)
        caja((1.02, 1.02, 1.12), muro, (0, 0, .12), b=.035, base=True)
        caja((1.12, 1.12, .10), pied, (0, 0, 1.20), b=.035, base=True)
        caja((1.06, 1.06, .46), tej, (0, 0, 1.29), b=.06, base=True, cono=.70)
        # frontón con reloj
        placa([(-.40, 0), (.40, 0), (.40, .30), (.22, .52), (-.22, .52), (-.40, .30)], .22, muro, (0, -.50, 1.18), b=.03, r=.05)
        placa([(-.47, .24), (-.25, .52), (.25, .52), (.47, .24), (.47, .33), (.28, .62), (-.28, .62), (-.47, .33)], .28, tej, (0, -.50, 1.18), b=.03, r=.035)
        with grupo((0, -.64, 1.43)):
            esfera_reloj(.225)
        # gran arco de entrada
        placa(arco_2d(.74, .92), .12, pied, (0, -.51, .12), b=.03, r=.02)
        placa(arco_2d(.58, .82), .14, luminoso('#ffcf7a', 1.0), (0, -.52, .12), b=.01, r=.01)
        for x in (-.10, .10):
            caja((.035, .16, .56), esmalte(CIRUELA), (x, -.52, .12), b=.01, base=True)
        caja((.58, .16, .05), esmalte(CIRUELA), (0, -.52, .60), b=.012)
        # marquesina roja
        caja((.94, .34, .07), esmalte(ROJO), (0, -.68, .66), (-9, 0, 0), b=.03)
        # mástil y bandera
        cil(.022, .52, laton(), (0, 0, 1.74), b=.005, base=True)
        bola(.04, laton(), (0, 0, 2.27))
        superficie(lambda u, v: (.02 + .36 * u, .035 * math.sin(u * 7), 2.02 + .20 * v), 16, 3, esmalte(ROJO), g=.025)


# =================================================================== avisos
def triangulo(r):
    return [(r * math.cos(math.radians(a)), r * math.sin(math.radians(a))) for a in (90, 210, 330)]


@icono('aviso')
def _():
    with grupo(rot=(-5, 0, 18)):
        placa(triangulo(1.32), .34, esmalte(ROJO, rug=.24, capa=.9), b=.12, r=.30, n=12, seg=7)
        placa(triangulo(.93), .12, esmalte(CREMA, rug=.3), (0, -.14, 0), b=.04, r=.17, n=12)
        placa(triangulo(.82), .14, esmalte(OCRE, rug=.26, capa=.8), (0, -.15, 0), b=.05, r=.14, n=12)
        m = esmalte(OSCURO, rug=.2, capa=.9)
        placa([(-.115, .40), (.115, .40), (.065, -.07), (-.065, -.07)], .16, m, (0, -.22, 0), b=.045, r=.06)
        bola(.095, m, (0, -.235, -.215), (1, .8, 1))


@icono('trofeo')
def _():
    o = oro()
    torno([(0, .62), (.10, .62), (.13, .70, .1), (.34, .80, .5), (.57, 1.06, .9), (.66, 1.42, 2), (.68, 1.72, .1), (.74, 1.75, .03), (.74, 1.83, .03), (.64, 1.83, .03), (.60, 1.72, .1), (.56, 1.40, 2), (.40, 1.10, .5), (0, .95)], o, redondeo=.05)
    torno([(0, .30), (.36, .30), (.36, .36), (.16, .44), (.095, .56), (.15, .64), (0, .66)], o, redondeo=.04)
    aro(.125, .045, o, (0, 0, .60))
    for s in (-1, 1):
        tubo([(s * .60, 0, 1.62), (s * .84, 0, 1.68), (s * 1.02, 0, 1.50), (s * .92, 0, 1.22), (s * .66, 0, 1.06), (s * .46, 0, 1.0)], .062, o)
    p = esmalte(CIRUELA, rug=.22, capa=.9)
    torno([(0, 0), (.56, 0), (.56, .10), (.47, .14), (.43, .30), (0, .32)], p, redondeo=.045)
    aro(.475, .025, o, (0, 0, .135))
    with grupo(rot=(0, 0, 24)):
        placa(estrella2d(.30, .135), .10, esmalte(CREMA, rug=.22), (0, -.655, 1.38), (-10, 0, 0), b=.035, r=.03)


def estrella2d(R, r, n=5):
    return [((R if i % 2 == 0 else r) * math.cos(PI / 2 + PI * i / n), (R if i % 2 == 0 else r) * math.sin(PI / 2 + PI * i / n)) for i in range(2 * n)]


# =================================================================== viajes
@icono('hucha')
def _():
    c = esmalte('#f0806a', rug=.25, capa=.9)
    with grupo(rot=(0, 0, 38)):
        organico([('e', (0, 0, .92), (.92, .70, .68)), ('e', (-.62, 0, 1.00), (.46, .48, .46)), ('c', (-.95, 0, .93), (-1.10, 0, .92), .25, .24),
                  *[('c', (x, y, .5), (x * 1.04, y * 1.05, .13), .20, .17) for x in (-.48, .50) for y in (-.34, .34)]], c, k=.13, paso=.04)
        for s in (-1, 1):
            organico([('e', (0, 0, 0), (.09, .19, .25)), ('-e', (-.11, 0, -.02), (.07, .11, .17))], c, k=.05, paso=.022, loc=(-.60, s * .36, 1.47), rot=(s * -28, -14, 0))
            bola(.06, mate('#8e2b2b'), (-1.325, s * .095, .94), (.4, .8, 1.3))
            with grupo((-.985, s * .275, 1.13), (0, 0, s * -33)):
                bola(1, negro(), (0, 0, 0), (.05, .072, .10))
                bola(.022, luminoso('#ffffff', 1), (-.05, 0, .04))
        tubo([(.90, 0, 1.06), (1.06, .04, 1.16), (1.10, .14, 1.06), (1.02, .12, .98), (1.03, .0, 1.02), (1.17, -.03, 1.14)], .045, c)
        caja((.60, .15, .10), esmalte(OSCURO), (.05, 0, 1.565), b=.045)
        with grupo((.05, .11, 1.86), (90, 0, 0)):
            disco_moneda(.44, .17, dientes=28)


def picto_tren(a, g, m, hueco, loc=(0, 0, 0), luces=None):
    """Pictograma de frontal de tren de altura a."""
    with grupo(loc):
        placa([(-.36 * a, -.30 * a), (.36 * a, -.30 * a), (.36 * a, .5 * a), (-.36 * a, .5 * a)], g, m, b=g * .3, r=.14 * a)
        placa(rect(.52 * a, .30 * a, 0, .20 * a), g, hueco, (0, -g * .35, 0), b=g * .2, r=.06 * a)
        for s in (-1, 1):
            cil(.065 * a, g, luces or hueco, (s * .20 * a, -g * .35, -.12 * a), (90, 0, 0), g * .2)
            placa([(s * .14 * a, -.32 * a), (s * .26 * a, -.32 * a), (s * .38 * a, -.5 * a), (s * .24 * a, -.5 * a)], g * .8, m, b=g * .2, r=.02 * a)


def forma_billete(w, h, x=.0, r=.13):
    from shapely.geometry import Point, box
    g = box(-w / 2, -h / 2, w / 2, h / 2)
    g = g.buffer(-.09).buffer(.09)
    for s in (-1, 1):
        g = g.difference(Point(x, s * h / 2).buffer(r, quad_segs=12))
    return poligono(g)


@icono('billete')
def _():
    with grupo(rot=(-14, -12, 22)):
        placa(forma_billete(2.1, 1.12, .42), .10, esmalte(ROJO), (.10, .20, .20), (0, -13, 0), b=.035, r=0)
        placa(forma_billete(2.1, 1.12, .42), .10, esmalte(CREMA, rug=.45), b=.035, r=0)
        placa([(-.98, .30), (.27, .30), (.27, .48), (-.98, .48)], .04, esmalte(ROJO), (0, -.05, 0), b=.012, r=.04)
        picto_tren(.62, .06, esmalte(CIRUELA), esmalte(CREMA), (-.68, -.055, -.10))
        for i, L in enumerate((.58, .58, .34)):
            placa(rect(L, .075, -.34 + .36 + L / 2 - .29, .12 - i * .165), .04, esmalte([CIRUELA, '#d9b98f', OCRE][i]), (0, -.05, 0), b=.012, r=.03)
        for i in range(7):
            placa(rect(.03, .055, .42, -.34 + i * .113), .03, mate(luz(CREMA, .55)), (0, -.042, 0), b=.005, r=.012)
        for i, w in enumerate((.05, .03, .07, .03, .05, .03)):
            placa(rect(w, .74, .585 + i * .068, 0), .04, esmalte(OSCURO), (0, -.045, 0), b=.008, r=.005)


PIEL = ('#f0b98c', '#8f5638', '#d99a6c')


def persona(chaqueta=ROJO, pantalon=CIRUELA, piel=PIEL[0], pelo='#4a2420', estilo='corto', bufanda=OCRE, brazo=0., zap='#2c1a28', sonrisa=True):
    """Muñeco de 2 unidades de alto mirando a -Y. brazo: 0 caído, 1 estirado hacia atrás-abajo (maleta), 2 saludando."""
    p, c = mat(piel, rug=.45, capa=.15), mat(chaqueta, rug=.5, capa=.15)
    for s in (-1, 1):
        organico([('c', (s * .135, 0, .62), (s * .15, 0, .16), .15, .125)], mat(pantalon, rug=.55, capa=.1), paso=.03)
        organico([('e', (s * .155, -.05, .075), (.125, .20, .095))], esmalte(zap), paso=.025, corta=lambda G: -G[..., 2])
    organico([('c', (0, 0, .70), (0, 0, 1.02), .30, .235), ('e', (0, 0, .60), (.31, .25, .15))], c, k=.08, paso=.032)
    for s in (-1, 1):
        if brazo == 2 and s < 0:
            a, b, d = (s * .25, 0, 1.10), (s * .50, -.04, 1.20), (s * .58, -.10, 1.52)
        elif brazo == 1 and s > 0:
            a, b, d = (s * .25, 0, 1.10), (s * .42, .06, .86), (s * .56, .10, .68)
        else:
            a, b, d = (s * .25, 0, 1.10), (s * .40, .01, .86), (s * .37, -.10, .64)
        organico([('c', a, b, .115, .10), ('c', b, d, .10, .09)], c, k=.05, paso=.025)
        v = (np.array(d) - np.array(b))
        v = v / np.linalg.norm(v)
        bola(.095, p, tuple(np.array(d) + v * .09), n=20)
    for z, y in ((.66, -.297), (.84, -.283), (1.0, -.25)):
        bola(1, esmalte(luz(chaqueta, .55)), (0, y, z), (.035, .018, .035), n=14)
    if bufanda:
        aro(.205, .078, mat(bufanda, rug=.7, capa=0), (0, -.01, 1.245), (6, 0, 0), esc=(1, 1, .95))
        caja((.13, .06, .32), mat(bufanda, rug=.7, capa=0), (.11, -.262, 1.05), (10, 6, 0), b=.028)
    # cabeza
    organico([('e', (0, 0, 1.57), (.31, .295, .32)), ('e', (0, -.29, 1.53), (.045, .05, .045)), *[('e', (s * .31, 0, 1.55), (.05, .06, .075)) for s in (-1, 1)]], p, k=.03, paso=.028)
    for s in (-1, 1):
        bola(1, negro(), (s * .115, -.277, 1.60), (.034, .02, .05), n=16)
        bola(1, mat('#e8806a', rug=.6, capa=0), (s * .185, -.246, 1.505), (.048, .012, .032), (0, 0, s * 32), n=16)
    if sonrisa:
        tubo([(x, -.297 * math.sqrt(1 - (x / .31) ** 2 - ((z - 1.57) / .32) ** 2), z) for x, z in ((-.125, 1.455), (-.085, 1.412), (0, 1.388), (.085, 1.412), (.125, 1.455))], .017, mate('#8a2b2b'))
    h = mat(pelo, rug=.45, capa=.3)
    cara = lambda G: np.maximum(-(G[..., 1] + .13 - .55 * np.maximum(G[..., 2] - 1.70, 0) * 2.2), 1.44 - G[..., 2])
    if estilo == 'corto':
        organico([('e', (0, .02, 1.60), (.345, .33, .345)), ('e', (-.10, -.17, 1.86), (.20, .14, .09))], h, k=.06, paso=.026, corta=lambda G: np.maximum(1.50 + .55 * np.clip(-G[..., 1] + .02, 0, .3) * 2.1 - G[..., 2], -G[..., 1] - .32))
    elif estilo == 'melena':
        organico([('e', (0, .03, 1.60), (.36, .345, .355)), ('c', (-.25, .10, 1.55), (-.27, .08, 1.24), .14, .10), ('c', (.25, .10, 1.55), (.27, .08, 1.24), .14, .10), ('c', (0, .2, 1.5), (0, .2, 1.22), .2, .15)], h, k=.08, paso=.028,
                 corta=lambda G: np.minimum(np.maximum(1.78 - G[..., 2], -G[..., 1] - .36), np.maximum(-G[..., 1] - .06, 1.1 - G[..., 2])))
    elif estilo == 'mono':
        organico([('e', (0, .02, 1.60), (.345, .33, .345)), ('e', (0, .12, 1.99), (.15, .15, .14))], h, k=.05, paso=.026, corta=lambda G: np.maximum(1.50 + .55 * np.clip(-G[..., 1] + .02, 0, .3) * 2.1 - G[..., 2], -G[..., 1] - .32))
    elif estilo == 'gorra':
        m = esmalte(pelo)
        organico([('e', (0, 0, 1.66), (.345, .335, .29))], m, paso=.026, corta=lambda G: 1.69 - G[..., 2])
        organico([('e', (0, -.30, 1.70), (.24, .22, .035))], m, paso=.02)
        bola(.035, m, (0, 0, 1.955))


def maleta_ruedas(c=CIRUELA, h=1.30, asa=.42):
    m = esmalte(c, rug=.28, capa=.8)
    caja((.96, .50, h), m, (0, 0, .16 + h / 2), b=.15, seg=6)
    for x in (-.30, -.10, .10, .30):
        for s in (-1, 1):
            caja((.085, .05, h * .78), m, (x, s * .25, .16 + h / 2), b=.024)
    caja((.985, .05, h * 1.005), esmalte(luz(c, .55)), (0, 0, .16 + h / 2), b=.024)
    for x in (-.36, .36):
        for y in (-.15, .15):
            caja((.10, .10, .09), goma(), (x, y, .14), b=.02)
            cil(.085, .09, goma(), (x, y, .085), (0, 90, 0), .03)
    a = acero('#c9c6cf')
    tubo([(-.20, .06, .1 + h), (-.20, .06, .16 + h + asa), (.20, .06, .16 + h + asa), (.20, .06, .1 + h)], .030, a, suave=False)
    caja((.54, .11, .11), goma(), (0, .06, .16 + h + asa), b=.045)
    tubo([(-.17, -.10, .14 + h), (-.14, -.10, .25 + h), (.14, -.10, .25 + h), (.17, -.10, .14 + h)], .04, goma())


@icono('maleta')
def _():
    with grupo(rot=(0, 0, 2)):
        maleta_ruedas(ROJO, 1.32, .36)
        for z in (.52, 1.16):
            caja((1.0, .575, .11), esmalte(OCRE, rug=.45), (0, 0, z), b=.05)
            caja((.17, .05, .17), laton(), (0, -.295, z), b=.02)
        with grupo((.30, -.34, 1.52), (0, 14, 0)):
            tubo([(0, .22, .12), (0, .06, .12), (0, 0, 0)], .016, goma())
            placa([(-.10, -.34), (.10, -.34), (.10, -.06), (.05, 0), (-.05, 0), (-.10, -.06)], .05, esmalte(CREMA), b=.018, r=.03)
            placa(rect(.11, .10, 0, -.21), .05, esmalte(CIRUELA), (0, -.012, 0), b=.01, r=.02)


@icono('viajero')
def _():
    with grupo(rot=(0, 0, 14)):
        persona(ROJO, CIRUELA, PIEL[0], '#5a2c22', 'corto', OCRE, brazo=1)
        with grupo((.74, .16, 0), (0, 0, 10), .52):
            maleta_ruedas(CIRUELA, 1.0, .36)


@icono('viajeros')
def _():
    with grupo(rot=(0, 0, 18)):
        with grupo((-.66, .42, 0)):
            persona(OCRE, '#6b3b5e', PIEL[1], '#2b1a1e', 'mono', CREMA)
        with grupo((.66, .42, 0)):
            persona(CREMA, AZUL, PIEL[2], CIRUELA, 'gorra', ROJO)
        with grupo((0, -.28, 0)):
            persona(ROJO, CIRUELA, PIEL[0], '#7a3a22', 'melena', None, brazo=0)


# =================================================================== tiempo
@icono('reloj')
def _():
    with grupo(rot=(-4, 0, 16)):
        c = esmalte(CIRUELA, rug=.24, capa=.9)
        torno([(0, -.24), (.92, -.24), (1.04, -.16), (1.06, 0), (1.04, .16), (.92, .24), (0, .24)], c, rot=(90, 0, 0), redondeo=.07)
        aro(.97, .055, laton(), (0, -.225, 0), (90, 0, 0))
        with grupo((0, -.20, 0)):
            esfera_reloj(.90, laton(), 10, 9, g=.14)
        for x in (-.34, .34):
            cil(.065, .42, laton(), (x, 0, 1.10), b=.015)
            cil(.10, .07, laton(), (x, 0, 1.00), b=.02)
        caja((1.16, .40, .17), c, (0, 0, 1.36), b=.06)
        caja((1.0, .28, .07), laton(), (0, 0, 1.26), b=.02)


@icono('cronometro')
def _():
    with grupo(rot=(-6, 0, 18)):
        o = oro()
        torno([(0, -.20), (.86, -.20), (.99, -.12), (1.0, 0), (.99, .12), (.86, .20), (0, .20)], o, rot=(90, 0, 0), redondeo=.07)
        aro(.89, .05, o, (0, -.19, 0), (90, 0, 0))
        cil(.86, .1, esmalte(CREMA, rug=.35), (0, -.165, 0), (90, 0, 0), .01)
        placa([(0, 0)] + circulo(.60, 0, 0, 30, -30, 90), .05, esmalte(ROJO), (0, -.205, 0), b=.012, r=0)
        n = negro()
        for i in range(12):
            a = PI / 6 * i
            L = .17 if i % 3 == 0 else .09
            caja((.07 if i % 3 == 0 else .045, .03, L), n, (math.sin(a) * (.77 - L / 2), -.215, math.cos(a) * (.77 - L / 2)), (0, math.degrees(a), 0), b=.008)
        a = math.radians(118)
        caja((.085, .05, .80), n, (math.sin(a) * .24, -.255, math.cos(a) * .24), (0, 118, 0), b=.02)
        cil(.11, .10, esmalte(CIRUELA), (0, -.26, 0), (90, 0, 0), .025)
        cil(.12, .20, o, (0, 0, 1.06), b=.03)
        cil(.20, .22, esmalte(CIRUELA), (0, 0, 1.25), b=.06)
        for s in (-1, 1):
            with grupo(rot=(0, s * 42, 0)):
                cil(.085, .16, o, (0, 0, 1.04), b=.02)
                cil(.125, .12, esmalte(ROJO), (0, 0, 1.15), b=.04)


@icono('calendario')
def _():
    with grupo(rot=(-10, 0, 20)):
        placa(rect(1.86, 1.80, .03, -.04), .12, esmalte(CIRUELA), (0, .12, 0), b=.04, r=.14)
        for i, k in enumerate((.05, .0)):
            placa(rect(1.80, 1.74, 0, 0), .08, papel(luz(CREMA, 1 - k * 2.4)), (0, .05 - i * .07, 0), b=.02, r=.11)
        placa(rect(1.84, .50, 0, .66), .17, esmalte(ROJO, rug=.25, capa=.9), (0, -.02, 0), b=.05, r=.12)
        for x in (-.52, .52):
            cil(.085, .05, esmalte(OSCURO), (x, -.11, .68), (90, 0, 0), .01)
            tubo([(x, -.10, .68), (x, -.24, .80), (x, -.16, 1.02), (x, .06, 1.06), (x, .17, .92)], .052, laton())
        for j in range(3):
            for i in range(5):
                if (i, j) in ((0, 0), (4, 2)):
                    continue
                esp = (i, j) == (3, 1)
                placa(rect(.255, .255, -.66 + i * .33, .22 - j * .345), .07, esmalte(OCRE if esp else (CIRUELA if (i + j * 2) % 5 == 0 else '#e3cdb2')), (0, -.06 - .03 * esp, 0), b=.02, r=.05)
        placa(trazo([(-.15, 0), (-.03, -.13), (.20, .17)], .095), .07, esmalte(CIRUELA), (.34, -.135, -.125), b=.02, r=0)


# =================================================================== vía y obra civil
def piedras(n, zona, r=(.05, .09), m=None, semilla=1, aplasta=.75):
    """Muchas piedras facetadas en una sola malla. zona(u, v) -> (x, y, z)."""
    from scipy.spatial import ConvexHull
    rnd = np.random.default_rng(semilla)
    V, F = [], []
    for _ in range(n):
        q = rnd.normal(size=(13, 3))
        q /= np.linalg.norm(q, axis=1)[:, None]
        h = ConvexHull(q)
        ctr = np.array(zona(rnd.random(), rnd.random()))
        R = rnd.uniform(*r)
        b = len(V)
        for v in q:
            V.append(ctr + v * R * (1, 1, aplasta))
        for s, e in zip(h.simplices, h.equations):
            a, c, d = q[s]
            F.append([b + i for i in (s if np.cross(c - a, d - a) @ e[:3] > 0 else s[::-1])])
    o = malla(V, F, m or mate('#b5a79c', grano=.6, tinte2='#8b7c78', escala=3), suave=False)
    d = o.modifiers.new('b', 'BEVEL')
    d.width, d.segments, d.limit_method = r[0] * .22, 2, 'NONE'
    return o


def tramo_via(largo=2.4, ancho=1.7, n=5, lecho=True, h=.16, semilla=2, trav='#c9a98a', sep=.50, pi=130):
    """Vía a lo largo de Y, centrada. Carril a z = h + .25"""
    if lecho:
        V = []
        caja((ancho, largo, h), mate('#8a7f7c', grano=.6, escala=6), (0, 0, 0), b=.07, base=True, cono=.86)
        piedras(pi, lambda u, v: ((u - .5) * ancho * .86, (v - .5) * largo * .95, h * .98), (.05, .085), semilla=semilla)
        piedras(pi // 2, lambda u, v: ((1 if v < .5 else -1) * ancho * (.43 + .07 * u), (((v * 2) % 1) - .5) * largo * .96, h * (1 - u) * .9), (.05, .085), semilla=semilla + 9)
    for i in range(n):
        y = (i - (n - 1) / 2) * largo / n
        caja((ancho * .80, .20, .13), esmalte(trav, rug=.5, capa=.2), (0, y, h + .05), b=.035)
        for s in (-1, 1):
            caja((.24, .15, .05), goma('#5b4a55'), (s * sep, y, h + .125), b=.015)
    for s in (-1, 1):
        caja((.17, largo * 1.0, .04), esmalte('#7b4a3c', rug=.5), (s * sep, 0, h + .145), b=.015)
        caja((.055, largo * 1.0, .10), esmalte('#7b4a3c', rug=.5), (s * sep, 0, h + .20), b=.01)
        caja((.115, largo * 1.0, .07), acero('#d6d4dc'), (s * sep, 0, h + .265), b=.025)


@icono('via')
def _():
    with grupo(rot=(0, 0, -22)):
        L, A = 2.0, 1.62
        caja((A, L, .22), mate('#8d7d78', grano=.6, escala=6), b=.09, base=True, cono=.84)
        piedras(230, lambda u, v: ((u - .5) * A * .84, (v - .5) * L * .95, .22), (.06, .10), semilla=3)
        piedras(170, lambda u, v: ((1 if v < .5 else -1) * A * (.42 + .09 * u), (((v * 2) % 1) - .5) * L * .97, .22 * (1 - u)), (.06, .10), semilla=5)
        piedras(60, lambda u, v: ((u - .5) * A * .9, (1 if v < .5 else -1) * L * .485, .05 + .15 * ((v * 2) % 1)), (.06, .09), semilla=8)
        for i in range(4):
            caja((1.36, .25, .18), esmalte('#d8b48c', rug=.5, capa=.2), (0, (i - 1.5) * .5, .32), b=.05)
            for s in (-1, 1):
                caja((.34, .18, .05), goma('#5b2a4f'), (s * .46, (i - 1.5) * .5, .415), b=.02)
                for k in (-.12, .12):
                    cil(.035, .07, laton(), (s * .46 + k, (i - 1.5) * .5, .45), b=.01, n=20)
        for s in (-1, 1):
            caja((.22, L + .06, .05), esmalte('#8a4a38', rug=.45), (s * .46, 0, .45), b=.02)
            caja((.08, L + .06, .16), esmalte('#8a4a38', rug=.45), (s * .46, 0, .53), b=.01)
            caja((.16, L + .06, .10), acero('#e2e0e8'), (s * .46, 0, .63), b=.035)


@icono('tunel')
def _():
    with grupo(rot=(0, 0, 6)):
        # ladera
        m = mate('#8fa04f', grano=.45, tinte2='#6d8740', escala=2.5, relieve=.25)
        organico([('e', (0, .75, .35), (1.45, .95, 1.55)), ('e', (-.95, .7, .1), (.85, .75, 1.0)), ('e', (1.0, .8, .1), (.8, .7, .85))], m, k=.25, paso=.055,
                 corta=lambda G: np.maximum(np.maximum(-G[..., 2], .0 - G[..., 1]), np.minimum(.62 - np.hypot(G[..., 0], np.maximum(G[..., 2] - .72, 0)), .9 - G[..., 1])))
        piedra = esmalte('#e6d0b4', rug=.6, capa=.05)
        arco = arco_2d(1.16, 1.30)
        from shapely.geometry import Polygon
        ext = Polygon([(-.98, 0), (.98, 0), (.98, 1.62), (-.98, 1.62)])
        placa(poligono(ext.difference(Polygon(arco))), .34, piedra, (0, -.02, 0), b=.035, r=0)
        caja((2.14, .46, .14), esmalte(CIRUELA), (0, -.02, 1.66), b=.045)
        # dovelas
        N = 9
        for i in range(N):
            a = math.radians(180 * (i + .5) / N)
            with grupo((.69 * math.cos(a), -.20, .72 + .69 * math.sin(a)), (0, 90 - math.degrees(a), 0)):
                caja((.215, .14, .26 if i != N // 2 else .36), esmalte(ROJO if i == N // 2 else '#f4e3c8', rug=.5, capa=.1), b=.03)
        for s in (-1, 1):
            for j in range(3):
                caja((.25, .14, .21), esmalte('#f4e3c8', rug=.5, capa=.1), (s * .70, -.20, .13 + j * .225), b=.03)
        placa(arco, .03, mate('#1a0a18', ao=0), (0, .75, 0), b=0, r=0)
        superficie(lambda u, v: (lambda p: (p[0], .7 * u, p[1]))((.585 * math.cos(PI * v), .72 + .585 * math.sin(PI * v))), 2, 30, mate('#3b2238'))
        for s in (-1, 1):
            caja((.02, .8, .74), mate('#3b2238'), (s * .585, .35, .36), b=0)
        with grupo((0, -.42, 0), esc=.72):
            tramo_via(2.0, 1.55, 4, sep=.42, h=.1, pi=90)


@icono('viaducto')
def _():
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    pd = esmalte('#eed9ba', rug=.6, capa=.05)
    with grupo(rot=(0, 0, -4)):
        ext = Polygon([(-1.5, 0), (1.5, 0), (1.5, 1.28), (-1.5, 1.28)])
        h = [Polygon(arco_2d(.74, 1.10, x, -.02)) for x in (-.98, 0, .98)]
        g = ext.difference(unary_union(h + [Polygon([(-1.6, -.1), (-1.33, -.1), (-1.33, .2), (-1.6, .2)])]))
        placa(poligono(ext.difference(unary_union(h))), .58, pd, b=.03, r=0)
        for x in (-.98, 0, .98):
            for i in range(9):
                a = math.radians(180 * (i + .5) / 9)
                with grupo((x + .415 * math.cos(a), -.29, .71 + .415 * math.sin(a)), (0, 90 - math.degrees(a), 0)):
                    caja((.135, .07, .12), esmalte('#d9a878' if i % 2 else '#e7bf92', rug=.5, capa=.1), b=.018)
        for x in (-.49, .49, -1.43, 1.43):
            w = .36 if abs(x) < 1 else .26
            caja((w, .74, .16), esmalte('#d9b98f', rug=.6), (x, 0, 0), b=.03, base=True)
            caja((w * .9, .68, .09), esmalte('#d9b98f', rug=.6), (x, 0, .66), b=.025)
        caja((3.06, .78, .12), esmalte(CIRUELA), (0, 0, 1.33), b=.035)
        for y in (-.35, .35):
            caja((3.06, .07, .13), pd, (0, y, 1.45), b=.025)
        # agua
        caja((3.2, 1.05, .10), mat(AZUL, rug=.1, capa=1, relieve=.5, escala=5), (0, 0, -.04), b=.045)
        with grupo((1.42, 0, 1.36), (0, 0, 90), .58):
            c = morro_av(4.6)
            for k in range(5):
                for t in (30, 150):
                    c.parche(2.9 + k * .36, t, .13, 9, negro(), .012, 5)


@icono('anden')
def _():
    with grupo(rot=(0, 0, -4)):
        caja((2.6, 1.35, .26), esmalte('#d8c3a8', rug=.6, capa=.05), (0, 0, 0), b=.04, base=True)
        caja((2.62, .20, .05), esmalte(OCRE), (0, -.48, .25), b=.015)
        caja((2.62, .10, .06), esmalte(CREMA), (0, -.64, .245), b=.018)
        c = esmalte(CIRUELA)
        for x in (-.95, .95):
            caja((.24, .24, .10), c, (x, .25, .26), b=.03, base=True)
            cil(.065, 1.42, c, (x, .25, .30), b=.02, base=True)
            for s in (-1, 1):
                tubo([(x, .25, 1.28), (x, .25 + s * .16, 1.50), (x, .25 + s * .42, 1.60)], .04, c)
        P = [(-.78, .08), (-.35, .0), (0, -.045), (.40, .0), (.66, .08), (.66, .20), (.40, .12), (0, .08), (-.35, .12), (-.78, .20)]
        placa(P, 2.72, esmalte(ROJO, rug=.25, capa=.9), (0, .22, 1.66), (0, 0, 90), b=.035, r=.06)
        for y, z in ((-.55, 1.80), (.95, 1.0)):
            pass
        # banco
        m = esmalte(OCRE, rug=.4)
        for i in range(3):
            caja((1.05, .11, .06), m, (.0, .10 + i * .135, .60), b=.022)
        for i in range(2):
            caja((1.05, .06, .13), m, (.0, .46 + i * .025, .76 + i * .17), (-10, 0, 0), b=.022)
        for x in (-.40, .40):
            caja((.08, .40, .30), c, (x, .24, .26), b=.025, base=True)
            caja((.07, .07, .42), c, (x, .49, .80), (-10, 0, 0), b=.02)
        # reloj colgado
        with grupo((.30, -.10, 1.36)):
            cil(.02, .3, c, (0, .05, .25), b=.005)
            with grupo(rot=(0, 0, 10)):
                esfera_reloj(.19, c, g=.14)


@icono('catenaria')
def _():
    with grupo(rot=(0, 0, 8)):
        caja((.66, .66, .20), esmalte('#cbb9a4', rug=.6), (.55, .1, 0), b=.05, base=True)
        m = esmalte('#8e9db4', rug=.3)
        for s in (-1, 1):
            caja((.07, .24, 2.35), m, (.55 + s * .09, .1, .18), b=.02, base=True)
        caja((.16, .07, 2.33), m, (.55, .1, .18), b=.01, base=True)
        for z in (1.10, 1.95):
            caja((.34, .32, .11), esmalte(CIRUELA), (.55, .1, z), b=.03)
        r = esmalte(ROJO)

        def aislador(a, b, n=4):
            a, b = np.array(a), np.array(b)
            q = Vector(b - a).to_track_quat('Z', 'Y').to_euler()
            L = np.linalg.norm(b - a)
            with grupo(tuple(a), tuple(math.degrees(x) for x in q)):
                cil(.035, L, r, b=.01, base=True)
                for i in range(n):
                    torno([(0, 0), (.115, .0), (.115, .03), (.05, .06), (0, .06)], r, (0, 0, L * (i + .25) / n), redondeo=.018)
        aislador((.38, .1, 1.95), (.02, .1, 1.97))
        aislador((.38, .1, 1.10), (.06, .1, 1.31))
        t = acero('#cfd3dd')
        tubo([(.03, .1, 1.97), (-.86, .1, 2.02)], .045, t, suave=False)
        tubo([(.07, .1, 1.31), (-.68, .1, 2.02)], .045, t, suave=False)
        tubo([(-.10, .1, 1.45), (-1.02, .1, 1.50)], .038, t, suave=False)
        tubo([(-.95, .1, 1.50), (-.60, .1, 1.35)], .030, t, suave=False)
        co = esmalte('#d9793a', metal=.6)
        for x, z in ((-.80, 2.10), (-.62, 1.30)):
            tubo([(x, -1.1, z), (x, 1.1, z)], .036, co, suave=False)
        for y in (-.75, -.2, .35, .9):
            tubo([(-.80, y, 2.10), (-.62, y, 1.30)], .02, co, suave=False)
        with grupo((.55, -.05, .74), esc=.28):
            placa(triangulo(1.0), .16, esmalte(OCRE), b=.05, r=.2)
            placa(RAYO_2D, .14, esmalte(OSCURO), (0, -.06, 0), b=.02, r=.02, esc=.42)


RAYO_2D = [(.10, 1.0), (-.52, -.10), (-.08, -.10), (-.22, -1.0), (.55, .22), (.08, .22), (.42, 1.0)]


def semaforo(encendido):
    with grupo(rot=(0, 0, 14)):
        caja((.60, .60, .14), esmalte('#cbb9a4', rug=.6), b=.045, base=True)
        cil(.095, .6, esmalte(CREMA), (0, 0, .12), b=.02, base=True)
        for z in (.34,):
            cil(.099, .14, esmalte(ROJO), (0, 0, z), b=.01)
        with grupo((0, 0, -.42)):
            caja((.30, .26, .16), esmalte(OSCURO), (0, 0, .94), b=.04)
            placa(rect(.98, 1.78, 0, 0), .16, esmalte(CREMA, rug=.25, capa=.8), (0, -.04, 1.90), b=.05, r=.46, n=14)
            placa(rect(.86, 1.66, 0, 0), .16, esmalte('#2b1727', rug=.25, capa=.8), (0, -.10, 1.90), b=.04, r=.41, n=14)
            caja((.56, .26, 1.24), esmalte('#2b1727'), (0, .12, 1.90), b=.10)
            for i, c in enumerate(('#26b866', '#ff3b22')):
                z = 1.90 + (.40 if i else -.40)
                on = (i == 0) == (encendido == 'verde')
                torno([(.31, 0), (.34, .05), (.31, .08), (.28, .05)], esmalte('#4a3346'), (0, -.16, z), (90, 0, 0), redondeo=.02)
                m = luminoso(c, 1.15) if on else mat(luz(c, .22), rug=.12, capa=1)
                torno([(0, 0), (.29, 0)] + [(.28 * math.cos(a), .02 + .12 * math.sin(a)) for a in np.linspace(.05, PI / 2, 10)], m, (0, -.17, z), (90, 0, 0))
                bola(1, luminoso('#ffffff', .9) if on else mat('#9a8a96', rug=.2), (-.10, -.275, z + .11), (.05, .018, .035), (0, 25, 0), n=16)
                # visera
                superficie(lambda u, v: (.345 * math.cos(PI * (.02 + .96 * v)), -.17 - .34 * u * (.55 + .45 * math.sin(PI * v)), z + .345 * math.sin(PI * (.02 + .96 * v)) + .02 * u), 6, 30, esmalte('#2b1727'), g=.045)


@icono('semaforo-verde')
def _():
    semaforo('verde')


@icono('semaforo-rojo')
def _():
    semaforo('rojo')


# =================================================================== mercancías
def contenedor(l=2.2, w=.92, h=.96, c=AZUL, franja=None):
    """Contenedor a lo largo de X apoyado en z=0; puertas en +X."""
    m, o = esmalte(c, rug=.35, capa=.4), esmalte(luz(c, .72), rug=.35, capa=.4)
    caja((l - .08, w - .09, h - .06), m, (0, 0, .03), b=.01, base=True)
    n = int(l / .15)
    for s in (-1, 1):
        for i in range(n):
            caja((.075, .05, h - .20), m, (-l / 2 + .14 + (l - .28) * i / (n - 1), s * (w / 2 - .035), h / 2), b=.02, seg=3)
    for i in range(n):
        caja((.075, w - .18, .03), m, (-l / 2 + .14 + (l - .28) * i / (n - 1), 0, h - .02), b=.012, seg=2)
    for s in (-1, 1):
        for z in (.05, h - .05):
            caja((l, .10, .10), o, (0, s * (w / 2 - .05), z), b=.025)
        for x in (-1, 1):
            caja((.10, .10, h), o, (x * (l / 2 - .05), s * (w / 2 - .05), h / 2), b=.025)
            for z in (.045, h - .045):
                caja((.15, .15, .13), esmalte(luz(c, .5)), (x * (l / 2 - .06), s * (w / 2 - .06), z), b=.03)
    for x in (-1, 1):
        for z in (.05, h - .05):
            caja((.10, w, .10), o, (x * (l / 2 - .05), 0, z), b=.025)
    for s in (-1, 1):
        caja((.04, w / 2 - .11, h - .18), m, (l / 2 - .03, s * (w / 4 - .025), h / 2), b=.015)
        for k in (.10, .27):
            cil(.022, h - .12, acero('#e6e2e6'), (l / 2 + .01, s * k * w / .92, h / 2), b=.006)
            caja((.05, .11, .05), acero('#e6e2e6'), (l / 2 + .02, s * (k + .02) * w / .92, h * .42), b=.015)
    if franja:
        placa(rect(l * .34, h * .36), .05, esmalte(franja), (-.0, -w / 2 + .005, h * .52), b=.018, r=.08)


@icono('contenedor')
def _():
    with grupo(rot=(0, 0, -4)):
        with grupo((0, 0, 0)):
            contenedor(2.2, .95, .95, ROJO, CREMA)
        picto = esmalte(CIRUELA)
        placa([(-.22, -.11), (.06, -.11), (.06, -.20), (.26, 0), (.06, .20), (.06, .11), (-.22, .11)], .05, picto, (0, -.505, .50), b=.015, r=.02)
        with grupo((.28, .06, .97), (0, 0, 5)):
            contenedor(1.55, .90, .74, OCRE)


@icono('tren-carga')
def _():
    with grupo(rot=(0, 0, -30)):
        with grupo((0, -1.0, 0), esc=.92):
            frontal(1.2, 1.20, 1.35, cuerpo=ROJO, cara=OCRE, banda=CIRUELA, n_v=1)
        with grupo((0, 1.35, 0)):
            caja((1.0, 1.95, .14), esmalte(CIRUELA), (0, -.0, .30), b=.04)
            caja((.14, .5, .10), goma(), (0, -1.1, .26), b=.03)
            for y in (-.72, -.42, .42, .72):
                for s in (-1, 1):
                    cil(.15, .1, acero('#7c7480'), (s * .44, y, .15), (0, 90, 0), .03)
            with grupo((0, 0, .38), (0, 0, 90)):
                contenedor(1.82, 1.02, .98, AZUL, CREMA)


@icono('puerto')
def _():
    with grupo(rot=(0, 0, -6)):
        c = esmalte(ROJO, rug=.28, capa=.7)
        caja((2.5, 1.5, .16), esmalte('#d8c3a8', rug=.6), (0, 0, -.16), b=.04, base=True)
        caja((.95, 1.52, .10), mat(AZUL, rug=.1, capa=1, relieve=.4, escala=5), (-1.55, 0, -.2), b=.04, base=True)
        for x in (-.45, .62):
            for y in (-.52, .52):
                caja((.13, .13, 1.72), c, (x, y, .06), b=.03, base=True)
                caja((.30, .20, .12), goma(), (x, y, 0), b=.04, base=True)
            caja((.11, 1.1, .11), c, (x, 0, .92), b=.03)
            caja((.13, 1.2, .14), c, (x, 0, 1.72), b=.03)
        for y in (-.52, .52):
            caja((1.1, .09, .09), c, (.085, y, .92), b=.025)
            caja((1.2, .11, .12), c, (.085, y, 1.72), b=.03)
        for y in (-.16, .16):
            caja((2.75, .10, .14), esmalte(CREMA), (-.18, y, 1.86), b=.03)
        for x in np.linspace(-1.5, 1.1, 7):
            caja((.06, .36, .06), esmalte(CREMA), (x, 0, 1.86), b=.015)
        for y in (-.16, .16):
            tubo([(.085, y * .5, 2.42), (-1.42, y, 1.92)], .026, goma(), suave=False)
            tubo([(.085, y * .5, 2.42), (1.06, y, 1.92)], .026, goma(), suave=False)
            tubo([(-.28, y, 1.9), (.085, y * .4, 2.42), (.45, y, 1.9)], .045, c, suave=False)
        caja((.36, .44, .30), esmalte(CIRUELA), (.80, 0, 2.06), b=.05)
        # carro, cables y contenedor colgado
        caja((.34, .46, .13), esmalte(CIRUELA), (-.98, 0, 1.76), b=.03)
        for sx in (-.20, .20):
            for sy in (-.14, .14):
                tubo([(-.98 + sx * .5, sy, 1.7), (-.98 + sx, sy, 1.24)], .016, goma(), suave=False)
        caja((.66, .36, .07), esmalte(OCRE), (-.98, 0, 1.22), b=.02)
        with grupo((-.98, 0, .72), (0, 0, 0), .5):
            contenedor(1.55, .82, .92, AZUL)
        with grupo((.10, 0, 0), (0, 0, 90), .52):
            contenedor(1.7, .95, .9, OCRE)
            with grupo((.0, 0, .9)):
                contenedor(1.7, .95, .9, CIRUELA)


# =================================================================== herramientas
@icono('llave')
def _():
    from shapely.geometry import LineString, Point, Polygon
    from shapely.affinity import rotate, translate
    with grupo((0, 0, 0), (-8, -38, 20)):
        cabeza = Point(0, 1.02).buffer(.50, quad_segs=20)
        boca = Polygon([(-.20, .95), (-.10, .84), (.10, .84), (.20, .95), (.20, 1.9), (-.20, 1.9)])
        ojal = Point(0, -1.02).buffer(.38, quad_segs=20)
        g = LineString([(0, 1.0), (0, -1.0)]).buffer(.165, cap_style=2).union(cabeza).buffer(.16).buffer(-.16).difference(rotate(boca, -16, origin=(0, 1.02)))
        g = g.union(ojal).buffer(.08).buffer(-.08)
        hexa = Polygon([(.21 * math.cos(PI / 3 * i), -1.02 + .21 * math.sin(PI / 3 * i)) for i in range(6)])
        g = g.buffer(-.05).buffer(.05).difference(hexa)
        placa(poligono(g), .24, acero('#dfe0ea'), b=.07, r=0, seg=5)
        placa([(-.085, -.52), (.085, -.52), (.085, .42), (-.085, .42)], .28, esmalte(ROJO), b=.03, r=.07)
    with grupo((.80, -.34, .10), (68, 0, 32)):
        hx = [(.46 * math.cos(PI / 3 * i), .46 * math.sin(PI / 3 * i)) for i in range(6)]
        placa([hx, circulo(.235)], .34, oro(), b=.07, r=.03, tumbada=True, seg=5)
        for z in (-.09, 0, .09):
            aro(.235, .028, laton(), (0, 0, z))


@icono('cafe')
def _():
    c = esmalte(ROJO, rug=.2, capa=1)
    p = esmalte(CREMA, rug=.2, capa=1)
    torno([(0, .03), (.52, .03), (.98, .15, .2), (1.0, .20), (.94, .20), (.50, .09), (0, .09)], p, redondeo=.03)
    aro(.965, .022, oro(), (0, 0, .195))
    torno([(0, .10), (.34, .10), (.36, .16), (.56, .34, .3), (.68, .70, .5), (.70, 1.02), (.66, 1.04), (.63, 1.02), (.60, .72, .5), (.3, .3), (0, .3)], c, redondeo=.025)
    torno([(.685, .80), (.71, .80), (.715, .90), (.69, .90)], p, redondeo=.008)
    with grupo(rot=(0, 0, 4)):
        tubo([(.62, 0, .86), (.88, 0, .92), (1.02, 0, .74), (.90, 0, .52), (.58, 0, .46)], .068, c)
    cil(.655, .04, mat('#5a2c1a', rug=.12, capa=1, ao=.3), (0, 0, .92), b=.01)
    torno([(0, 0), (.36, 0), (.30, .012), (0, .014)], mat('#c98a52', rug=.3), (-.05, -.05, .935))
    v = mat('#fff6ea', rug=.6, capa=0, ao=.25, luzp=.16)
    for x, y, k in ((-.24, .0, 1), (.18, .1, 1.18)):
        tubo([(x, y, 1.10), (x + .11, y, 1.26 * k), (x - .09, y, 1.46 * k), (x + .06, y, 1.68 * k)], .07, v, radios=[.35, 1, .95, .15])
    with grupo((.50, -.74, .18), (0, 0, 35)):
        caja((.22, .17, .15), mat('#fff9f0', rug=.6, grano=.1, escala=20), (0, 0, .09), b=.03)


@icono('candado')
def _():
    with grupo(rot=(-4, 0, 18)):
        placa([(-.78, -.70), (.78, -.70), (.78, .48), (-.78, .48)], .62, oro(), b=.13, r=.26, n=12, seg=7)
        tubo([(-.46, 0, .40), (-.46, 0, .80), (-.33, 0, 1.13), (0, 0, 1.28), (.33, 0, 1.13), (.46, 0, .80), (.46, 0, .40)], .125, acero('#dcdde8'))
        for s in (-1, 1):
            cil(.17, .10, laton(), (s * .46, 0, .49), b=.03)
        placa([(-.52, -.48), (.52, -.48), (.52, .26), (-.52, .26)], .10, esmalte(CIRUELA, rug=.22, capa=.9), (0, -.31, 0), b=.035, r=.15)
        n = esmalte(CREMA)
        cil(.135, .06, n, (0, -.37, .02), (90, 0, 0), .015)
        placa([(-.055, .02), (.055, .02), (.10, -.33), (-.10, -.33)], .06, n, (0, -.37, 0), b=.015, r=.02)
        for x in (-.64, .64):
            for z in (-.56, .34):
                bola(.05, laton(), (x, -.315, z), (1, .5, 1), n=16)


@icono('estrella')
def _():
    with grupo(rot=(-6, 0, 20)):
        inflado(estrella2d(1.12, .58), .26, oro(), b=.42, r=.17)
        inflado(estrella2d(1.24, .66), .12, esmalte(CREMA), (0, .12, 0), b=.12, r=.20)


@icono('casco')
def _():
    c = esmalte(OCRE, rug=.2, capa=1)
    with grupo(rot=(0, 0, -24)):
        torno([(.93, 0), (.95, .10), (.93, .36, .4), (.80, .70, .5), (.52, .92, .6), (0, 1.0), (0, .94), (.48, .86, .5), (.86, .36, .4), (.88, 0)], c, redondeo=.02, esc=(1, 1.16, 1))
        # ala con visera
        superficie(lambda u, v: (lambda a, k: ((.90 + k * u) * math.cos(a), (1.05 + k * u) * math.sin(a), .07 - .10 * u * (1.2 if math.sin(a) < 0 else .6)))(2 * PI * v, .15 + .34 * max(0, -math.sin(2 * PI * v)) ** 1.6), 5, 90, c, g=.07)
        for x, w in ((0, .17), (-.34, .10), (.34, .10)):
            P = []
            for a in np.linspace(.16, PI - .25, 26):
                k = math.sqrt(max(.02, 1 - (x / .95) ** 2))
                P.append((x, -1.10 * k * math.cos(a), .02 + (1.0 * k + .01) * math.sin(a)))
            tubo(P, w * .55, c)
        torno([(.90, .0), (.975, .0), (.975, .10), (.90, .10)], esmalte(ROJO), (0, 0, .085), redondeo=.02, esc=(1, 1.16, 1))
        with grupo((0, -1.06, .42), (-20, 0, 0)):
            placa([(-.20, .20), (.20, .20), (.20, -.06), (0, -.24), (-.20, -.06)], .12, esmalte(CIRUELA), b=.03, r=.05)
            placa(estrella2d(.13, .058), .05, esmalte(CREMA), (0, -.065, .01), b=.012, r=.012)


@icono('megafono')
def _():
    r, k = esmalte(ROJO, rug=.22, capa=1), esmalte(CREMA, rug=.25, capa=.8)
    with grupo(rot=(0, 0, 26)):
        with grupo(rot=(0, -78, 0)):
            # bocina hacia -X
            torno([(.20, -.10), (.27, .15), (.36, .50, .9), (.56, .92, .9), (.86, 1.24), (.90, 1.26), (.90, 1.20), (.80, 1.14), (.50, .84, .9), (.28, .45, .9), (0, .30)], k, redondeo=.02)
            aro(.87, .065, r, (0, 0, 1.24))
            torno([(0, .30), (.17, .34), (.19, .52), (.10, .66), (0, .68)], esmalte(OCRE), redondeo=.04)
            torno([(0, -.62), (.30, -.62), (.36, -.52), (.36, -.06), (.28, .02), (0, .02)], r, redondeo=.06)
            torno([(.355, -.36), (.385, -.36), (.385, -.22), (.355, -.22)], esmalte(OCRE), redondeo=.01)
        with grupo((.28, 0, -.48), (0, 14, 0)):
            caja((.24, .22, .74), esmalte(OSCURO), b=.08)
            caja((.07, .13, .20), esmalte(OCRE), (-.13, 0, .15), b=.03)
        for i, R in enumerate((.34, .62)):
            A = np.linspace(-38, 38, 9)
            with grupo((-1.24, 0, .28), (0, 12, 0)):
                tubo([(-R * math.cos(math.radians(a)), 0, R * math.sin(math.radians(a)) * 1.05) for a in A], .068, esmalte(OCRE))


@icono('check')
def _():
    from shapely.geometry import LineString
    with grupo(rot=(-6, 0, 20)):
        g = LineString([(-.78, .02), (-.22, -.56), (.86, .66)]).buffer(.235, join_style=1, quad_segs=12)
        inflado(g, .24, esmalte('#22935a', rug=.2, capa=1), b=.235)
        placa(poligono(g.buffer(.13, quad_segs=10)), .20, esmalte(CREMA), (0, .12, 0), b=.07, r=0)


@icono('cruz')
def _():
    from shapely.geometry import LineString
    with grupo(rot=(-6, 0, 20)):
        g = LineString([(-.66, -.66), (.66, .66)]).buffer(.25, quad_segs=12).union(LineString([(-.66, .66), (.66, -.66)]).buffer(.25, quad_segs=12)).buffer(.06).buffer(-.12).buffer(.06)
        inflado(g, .24, esmalte(ROJO, rug=.2, capa=1), b=.24)
        placa(poligono(g.buffer(.13, quad_segs=10)), .20, esmalte(CREMA), (0, .12, 0), b=.07, r=0)


@icono('plus')
def _():
    from shapely.geometry import LineString
    with grupo(rot=(-6, 0, 20)):
        g = LineString([(-.78, 0), (.78, 0)]).buffer(.27, quad_segs=12).union(LineString([(0, .78), (0, -.78)]).buffer(.27, quad_segs=12)).buffer(.06).buffer(-.12).buffer(.06)
        inflado(g, .24, esmalte('#ffb83c', rug=.2, capa=1), b=.25)
        placa(poligono(g.buffer(.13, quad_segs=10)), .20, esmalte(CREMA), (0, .12, 0), b=.07, r=0)


@icono('mapa')
def _():
    with grupo(rot=(16, 0, 14)):
        A, n = .62, 4
        px, dy = .575, .17

        def pt(x, y, off=0.):
            """x en [0, 4] a lo largo del mapa; devuelve el punto sobre el pliegue."""
            i = min(int(x), n - 1)
            f = x - i
            z = (f if i % 2 == 0 else 1 - f) * dy
            s = dy / px * (1 if i % 2 == 0 else -1)
            nn = np.array([s, -1]) / math.hypot(s, 1)
            return ((x - n / 2) * px + nn[0] * off * 1., -z + dy / 2 + nn[1] * off, y)
        tonos = ['#fff3d8', '#f6dfb4']
        for i in range(n):
            a, b = pt(i + .0, 0), pt(i + .9999, 0)
            an = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
            L = math.hypot(b[0] - a[0], b[1] - a[1])
            with grupo(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0), (0, 0, an)):
                caja((L + .015, .05, 1.60), papel(tonos[i % 2]), b=.018)
        from shapely.geometry import Polygon, box

        def parche(P, m, off, r=.1, g=.018):
            pol = Polygon(redondear(P, r))
            for i in range(n):
                q = pol.intersection(box(i, -.76, i + 1, .76))
                for t in getattr(q, 'geoms', [q]):
                    if t.is_empty:
                        continue
                    a, b = pt(i + 1e-6, 0), pt(i + .9999, 0)
                    an = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
                    L = math.hypot(b[0] - a[0], b[1] - a[1])
                    with grupo((a[0], a[1], 0), (0, 0, an)):
                        placa([((x - i) * L, y) for x, y in list(t.exterior.coords)[:-1]], g, m, (0, -off, 0), b=.004, r=0)
        parche([(.10, -.68), (1.9, -.70), (1.5, -.30), (.9, -.10), (.10, .05)], mate('#a8cc5e'), .030, .2)
        parche([(2.3, .70), (3.9, .70), (3.9, -.05), (3.3, .10), (2.8, .42)], mate('#a8cc5e'), .030, .2)
        parche([(1.75, .76), (2.05, .76), (2.25, .25), (2.9, -.20), (3.2, -.76), (2.85, -.76), (2.6, -.30), (1.95, .12)], mate('#62a5ef'), .032, .1)
        ruta = [(.45, -.42), (.95, .20), (1.55, .28), (2.1, -.35), (2.75, -.28), (3.18, .08)]
        from shapely.geometry import LineString
        l = LineString(ruta)
        N = 17
        for i in range(N):
            p = l.interpolate(i / N, normalized=True)
            q = l.interpolate(min((i + .58) / N, 1), normalized=True)
            a, b = pt(p.x, p.y, .045), pt(q.x, q.y, .045)
            tubo([a, b], .034, esmalte(ROJO), suave=False)
        c = pt(.45, -.42, .05)
        cil(.10, .05, esmalte(CIRUELA), c, (90, 0, 0), .015)
        cil(.05, .06, esmalte(CREMA), (c[0], c[1] - .01, c[2]), (90, 0, 0), .01)
        # alfiler
        a = pt(3.18, .08, .0)
        with grupo((a[0], a[1] - .04, a[2]), (-22, 0, 0)):
            torno([(0, 0), (.03, .02), (.13, .24, .3), (.30, .50, .3), (.335, .66, .3), (.29, .84, .3), (.16, .955, .2), (0, .98)], esmalte(ROJO, rug=.18, capa=1), redondeo=.05)
            torno([(0, 0), (.155, 0), (.15, .03), (0, .05)], esmalte(CREMA), (0, -.30, .67), (90, 0, 0), redondeo=.01)


@icono('archivador')
def _():
    c, d = esmalte(CIRUELA, rug=.28, capa=.7), esmalte('#73155f', rug=.28, capa=.7)
    with grupo(rot=(0, 0, 4)):
        caja((1.12, 1.0, 1.86), c, (0, 0, .06), b=.07, base=True)
        caja((1.0, .9, .08), goma(), (0, 0, 0), b=.02, base=True)
        caja((1.20, 1.08, .08), esmalte(OCRE), (0, 0, 1.91), b=.03, base=True)
        for i, sale in enumerate((0, 0, .58)):
            z = .37 + i * .585
            if sale:
                caja((.96, .1, .50), mate('#1d0a19'), (0, -.47, z), b=.01)
                for s in (-1, 1):
                    caja((.05, sale, .34), d, (s * .44, -.5 - sale / 2, z - .07), b=.012)
                caja((.90, sale, .05), d, (0, -.5 - sale / 2, z - .22), b=.012)
                for k, (col, dx) in enumerate(((CREMA, -.22), (OCRE, .12), (ROJO, -.05), (CREMA, .24), (AZUL, -.22))):
                    y = -.58 - k * .095
                    with grupo((0, y, z), (-5, 0, 0)):
                        caja((.80, .045, .48), papel(col), (0, 0, .07), b=.015)
                        caja((.24, .045, .13), papel(col), (dx, 0, .34), b=.02)
            with grupo((0, -.5 - sale, z)):
                caja((1.0, .09, .53), d, b=.04)
                caja((.34, .05, .16), esmalte(CREMA), (0, -.045, .10), b=.02)
                caja((.24, .05, .035), esmalte(ROJO), (0, -.055, .10), b=.01)
                tubo([(-.17, -.04, -.11), (-.16, -.14, -.11), (.16, -.14, -.11), (.17, -.04, -.11)], .032, oro())


def chispa2d(n, R, r, sem=3):
    q = random.Random(sem)
    return [((R if i % 2 == 0 else r) * (q.uniform(.86, 1.12) if i % 2 == 0 else 1) * math.cos(PI * i / n + .2), (R if i % 2 == 0 else r) * (q.uniform(.86, 1.12) if i % 2 == 0 else 1) * math.sin(PI * i / n + .2)) for i in range(2 * n)]


@icono('puerta')
def _():
    with grupo(rot=(0, 0, 8)):
        cuerpo = esmalte(CREMA, rug=.28, capa=.7)
        from shapely.geometry import Polygon
        ext = Polygon(redondear([(-1.06, 0), (1.06, 0), (1.06, 2.05), (-1.06, 2.05)], .12))
        hueco = Polygon(redondear([(-.70, -.2), (.70, -.2), (.70, 1.76), (-.70, 1.76)], .13))
        placa(poligono(ext.difference(hueco)), .42, cuerpo, b=.05, r=0)
        placa(poligono(hueco.buffer(.055).difference(hueco.buffer(-.02)).intersection(ext)), .47, goma(), b=.02, r=0)
        caja((1.44, .06, 1.84), mate('#1d0a19'), (0, .15, .90), b=0)
        for s in (-1, 1):
            caja((.30, .44, .15), esmalte(ROJO), (s * .895, -.005, .52), b=.02)
            caja((.30, .44, .28), esmalte(CIRUELA), (s * .895, -.005, .28), b=.02)
        caja((1.5, .52, .10), esmalte(OCRE), (0, -.10, .02), b=.03)
        for (x, a) in ((-.56, 0), (.33, -8)):
            with grupo((x, -.06, .07), (0, a, 0)):
                caja((.60, .11, 1.62), esmalte(ROJO, rug=.25, capa=.8), (0, 0, .82), b=.04)
                caja((.40, .13, .68), mat('#8db4e0', rug=.08, capa=1, ao=.3), (0, 0, 1.13), b=.05)
                caja((.045, .135, .66), mat('#d6e6f6', rug=.1), (-.06, 0, 1.13), (0, 18, 0), b=.01)
                caja((.05, .14, 1.55), goma(), ((.295 if x < 0 else -.295), 0, .82), b=.02)
        # destello del golpe
        with grupo((.66, -.36, 1.74), (-6, 0, 0), .92):
            placa(chispa2d(9, .60, .33), .10, esmalte(CREMA), (0, .05, 0), b=.03, r=.03)
            placa(chispa2d(9, .50, .27), .12, luminoso('#ffb437', .55), b=.03, r=.03)
            placa([(-.07, .27), (.07, .27), (.04, -.06), (-.04, -.06)], .10, esmalte(OSCURO), (0, -.06, 0), b=.02, r=.03)
            bola(.06, esmalte(OSCURO), (0, -.08, -.17), n=20)


def nube(m, esc=1., loc=(0, 0, 0)):
    organico([('e', (-.62, 0, 0), (.46, .36, .38)), ('e', (-.12, .02, .26), (.58, .44, .54)), ('e', (.48, 0, .12), (.50, .40, .44)), ('e', (.86, 0, -.08), (.30, .27, .28)), ('c', (-.62, 0, -.14), (.84, 0, -.14), .24, .22)], m, k=.09, paso=.04, loc=loc, esc=esc)


def gota(m, loc, esc=1.):
    torno([(0, 0), (.10, .02, .1), (.16, .14, .1), (.14, .26, .2), (.05, .44, .2), (0, .52)], m, loc, (0, 16, 0), redondeo=.05, esc=esc, n=40)


@icono('lluvia')
def _():
    with grupo(rot=(0, 0, 18)):
        nube(mat('#e9e2ee', rug=.5, capa=.3, ao=.8), loc=(0, 0, 1.25))
        nube(mat('#8f7a9c', rug=.5, capa=.3, ao=.8), .66, (-.62, .42, 1.62))
        a = mat('#4f97e6', rug=.06, capa=1, ao=.2)
        for x, z, e in ((-.72, .30, 1.05), (-.24, .02, 1.25), (.26, .32, 1.05), (.74, .05, 1.2)):
            gota(a, (x, -.05, z), e)


def copo(R, m, g=.10):
    for i in range(6):
        with grupo(rot=(0, i * 60, 0)):
            placa(trazo([(0, 0), (0, R)], R * .15), g, m, b=g * .35, r=0)
            placa(trazo([(-R * .28, R * .86), (0, R * .58), (R * .28, R * .86)], R * .13), g, m, b=g * .35, r=0)
            placa(trazo([(-R * .20, R * .50), (0, R * .32), (R * .20, R * .50)], R * .12), g, m, b=g * .35, r=0)


@icono('nieve')
def _():
    with grupo(rot=(0, 0, 18)):
        nube(mat('#dcd4e6', rug=.5, capa=.3, ao=.8), loc=(0, 0, 1.30))
        m = mat('#9fd0f5', rug=.15, capa=1, ao=.5)
        for x, z, r, a in ((-.66, .30, .32, 10), (.06, .12, .44, 0), (.78, .34, .30, 20)):
            with grupo((x, -.12, z), (0, a, 0)):
                copo(r, m, .12)


@icono('grua')
def _():
    with grupo(rot=(0, 0, -8)):
        c, p = esmalte(OCRE, rug=.28, capa=.7), esmalte(CIRUELA)
        caja((.95, .95, .18), esmalte('#d8c3a8', rug=.6), (.45, 0, 0), b=.05, base=True)
        x0 = .45
        for sx in (-.17, .17):
            for sy in (-.17, .17):
                caja((.085, .085, 1.72), c, (x0 + sx, sy, .16), b=.02, base=True)
        for i in range(5):
            z = .24 + i * .34
            for s in (-1, 1):
                caja((.36, .06, .06), c, (x0, s * .17, z), b=.015)
                caja((.06, .36, .06), c, (x0 + s * .17, 0, z), b=.015)
                if i < 4:
                    k = 1 if i % 2 else -1
                    tubo([(x0 - .17 * k, s * .17, z), (x0 + .17 * k, s * .17, z + .34)], .028, c, suave=False)
                    tubo([(x0 + s * .17, -.17 * k, z), (x0 + s * .17, .17 * k, z + .34)], .028, c, suave=False)
        caja((.52, .50, .12), p, (x0, 0, 1.90), b=.035)
        caja((.34, .30, .36), esmalte(ROJO), (x0 - .03, -.33, 1.98), b=.05)
        caja((.26, .05, .22), negro(), (x0 - .03, -.475, 2.01), b=.03)
        caja((.05, .22, .22), negro(), (x0 - .195, -.33, 2.01), b=.02)
        # pluma y contrapluma
        for y in (-.11, .11):
            caja((2.55, .075, .075), c, (-.42, y, 2.04), b=.02)
        caja((2.45, .075, .075), c, (-.36, 0, 2.26), b=.02)
        for i in range(10):
            x = -1.62 + i * .255
            for s in (-1, 1):
                tubo([(x, s * .11, 2.04), (x + .1275, 0, 2.26), (x + .255, s * .11, 2.04)], .022, c, suave=False)
        caja((.42, .44, .44), esmalte('#8d8580', rug=.6), (1.02, 0, 1.92), b=.05)
        caja((.12, .12, .42), c, (x0, 0, 2.40), b=.025)
        for x in (-1.25, .98):
            tubo([(x0, 0, 2.60), (x, 0, 2.27)], .022, goma(), suave=False)
        # carro y carga
        caja((.24, .32, .09), p, (-1.15, 0, 1.97), b=.025)
        for s in (-.05, .05):
            tubo([(-1.15 + s, 0, 1.94), (-1.15 + s, 0, 1.18)], .016, goma(), suave=False)
        caja((.17, .13, .16), esmalte(ROJO), (-1.15, 0, 1.14), b=.035)
        tubo([(-1.15, 0, 1.06), (-1.15, 0, .96), (-1.08, 0, .90), (-1.15, 0, .84), (-1.22, 0, .90)], .026, acero())
        for s in (-1, 1):
            tubo([(-1.15, 0, .90), (-1.15 + s * .30, 0, .60)], .016, goma(), suave=False)
        # dovela de viaducto colgada
        caja((.82, .34, .24), esmalte('#eed9ba', rug=.55), (-1.15, 0, .50), b=.04)
        for s in (-1, 1):
            caja((.09, .37, .27), esmalte(ROJO), (-1.15 + s * .29, 0, .50), b=.02)


@icono('excavadora')
def _():
    with grupo(rot=(0, 0, 22)):
        c, n = esmalte(OCRE, rug=.26, capa=.8), goma('#3b2a38')
        for y in (-.42, .42):
            placa([(-.72, 0), (.72, 0), (.72, .40), (-.72, .40)], .30, n, (0, y, .0), b=.05, r=.20, n=10)
            for x in (-.50, 0, .50):
                cil(.125, .33, acero('#a7a0ad'), (x, y, .20), (90, 0, 0), .03)
            for i in range(9):
                for z in (.0, .40):
                    caja((.09, .33, .05), n, (-.56 + i * .14, y, z), b=.015)
        cil(.36, .16, n, (0, 0, .46), b=.03)
        with grupo((.06, 0, .52)):
            caja((1.36, .98, .20), esmalte(CIRUELA), (.04, 0, 0), b=.06, base=True)
            caja((.68, .96, .50), c, (.42, 0, .15), b=.13, base=True, seg=6)
            for i in range(4):
                caja((.30, .03, .035), n, (.46, -.485, .30 + i * .075), b=.01)
            cil(.05, .22, n, (.55, .22, .72), b=.02)
            # cabina
            caja((.62, .52, .90), c, (-.24, -.20, .15), b=.09, base=True, seg=6)
            caja((.44, .05, .48), negro(), (-.24, -.452, .70), b=.024)
            caja((.05, .40, .50), negro(), (-.542, -.20, .68), b=.024)
            caja((.68, .58, .08), esmalte(CREMA), (-.24, -.20, 1.08), b=.035)
            cil(.05, .09, luminoso('#ff7a3a', 1.2), (-.10, -.20, 1.15), b=.03)
        # brazo
        y = .25
        placa(trazo([(-.16, .72), (-.78, 1.58), (-1.28, 1.46)], .24), .24, c, (0, y, 0), b=.05, r=0)
        placa(trazo([(-1.26, 1.50), (-1.48, .74)], .17), .19, c, (0, y, 0), b=.04, r=0)
        for a, d, b in (((-.34, .78), (-.60, 1.04), (-.86, 1.30)), ((-.86, 1.72), (-1.06, 1.68), (-1.30, 1.62))):
            tubo([(a[0], y, a[1]), (d[0], y, d[1])], .06, esmalte(CIRUELA), suave=False)
            tubo([(d[0], y, d[1]), (b[0], y, b[1])], .036, acero(), suave=False)
        for x, z in ((-.78, 1.56), (-1.27, 1.48), (-1.48, .74)):
            cil(.085, .30, acero(), (x, y, z), (90, 0, 0), .02)
        # cazo
        placa([(-1.60, .80), (-1.34, .76), (-1.16, .44), (-1.24, .16), (-1.52, .10), (-1.44, .24), (-1.36, .42), (-1.44, .58)], .56, esmalte(ROJO), (0, y, 0), b=.03, r=.05)
        for s in (-1, 1):
            placa([(-1.60, .80), (-1.34, .76), (-1.16, .44), (-1.24, .16), (-1.52, .10), (-1.68, .46)], .05, esmalte(ROJO), (0, y + s * .27, 0), b=.015, r=.05)
        for k in (-.2, 0, .2):
            caja((.16, .09, .06), acero(), (-1.58, y + k, .10), (0, -12, 0), b=.02)


@icono('freno')
def _():
    with grupo(rot=(-4, 0, 32)):
        a = acero('#cfcfd8')
        H = [circulo(.30)]
        for k in range(12):
            for r, d in ((.58, 0), (.74, 10), (.90, 20)):
                an = math.radians(k * 30 + d)
                H.append(circulo(.038, r * math.cos(an), r * math.sin(an), 14))
        for y in (-.10, .10):
            placa([circulo(1.04, n=96)] + H, .085, a, (0, y, 0), b=.015, r=0)
        for k in range(24):
            with grupo(rot=(0, k * 15, 0)):
                caja((.05, .16, .66), acero('#77727f'), (0, 0, .68), b=.01)
        torno([(0, -.20), (.34, -.20), (.44, -.12), (.46, .08), (.40, .10), (0, .10)][::-1], esmalte(CIRUELA), (0, -.06, 0), (90, 0, 0), redondeo=.04)
        torno([(0, 0), (.17, 0), (.15, .10), (0, .12)], a, (0, -.10, 0), (90, 0, 0), redondeo=.03)
        for k in range(6):
            an = k * PI / 3
            placa([(.06 * math.cos(i * PI / 3), .06 * math.sin(i * PI / 3)) for i in range(6)], .10, oro(), (.29 * math.cos(an), -.17, .29 * math.sin(an)), b=.018, r=.01)
        # pinza
        r = esmalte(ROJO, rug=.22, capa=1)
        P = circulo(1.20, n=40, a0=-34, a1=34) + circulo(.60, n=30, a0=-34, a1=34)[::-1]
        placa(P, .24, r, (0, -.24, 0), b=.06, r=.09)
        placa(P, .20, r, (0, .24, 0), b=.06, r=.09)
        placa(circulo(1.24, n=40, a0=-26, a1=26) + circulo(1.09, n=30, a0=-26, a1=26)[::-1], .60, r, b=.05, r=.05)
        for an in (-17, 17):
            x, z = .90 * math.cos(math.radians(an)), .90 * math.sin(math.radians(an))
            cil(.125, .08, r, (x, -.37, z), (90, 0, 0), .025)
            cil(.055, .08, acero(), (x, -.40, z), (90, 0, 0), .018)


@icono('rayo')
def _():
    with grupo(rot=(-6, 0, 20)):
        R = [(.22, 1.15), (-.66, -.14), (-.10, -.14), (-.32, -1.15), (.68, .26), (.10, .26), (.56, 1.15)]
        from shapely.geometry import Polygon
        g = Polygon(redondear(R, .07))
        inflado(g, .24, esmalte('#ffbf3f', rug=.2, capa=1), b=.26)
        placa(poligono(g.buffer(.12, quad_segs=10)), .20, esmalte(CREMA), (0, .12, 0), b=.06, r=0)


def hoja_forma(largo, ancho, m, mv, curva=.35, loc=(0, 0, 0), rot=(0, 0, 0), g=.06):
    """Hoja con nervios. Nace en el origen y crece hacia +X."""
    def f(u, v):
        w = ancho * (math.sin(PI * min(u * .97 + .015, 1) ** .78)) ** .85
        q = abs(v - .5) * 2
        z = curva * largo * math.sin(PI * u * .9) * .42 + .22 * w * q ** 1.4 + .016 * math.cos(q * 4.5 - u * 46) * min(1, w * 6)
        return (u * largo, (v - .5) * 2 * w, z)
    with grupo(loc, rot):
        superficie(f, 60, 30, m, g=g)
        tubo([(-.17 * largo, 0, -.05)] + [tuple(np.array(f(u, .5)) + (0, 0, .025)) for u in np.linspace(0, .94, 9)], .032 * largo, mv, radios=[1.1] + list(np.linspace(1, .25, 9)))
        for s in (-1, 1):
            for u in (.22, .38, .54, .70):
                tubo([tuple(np.array(f(min(u + k * .15, .97), .5 + s * .40 * k)) + (0, 0, .024)) for k in np.linspace(0, 1, 5)], .013 * largo, mv, radios=[1, .9, .8, .6, .3])


@icono('hoja')
def _():
    v, n = esmalte('#5fa04a', rug=.3, capa=.6), esmalte('#a8cf6c', rug=.35)
    with grupo(rot=(62, 0, 20)):
        hoja_forma(2.1, .62, v, n, .30, rot=(0, 0, 52))
        hoja_forma(1.15, .36, esmalte('#8dbb55', rug=.3, capa=.6), n, .30, (-.06, -.02, -.10), (0, 0, 128))


def suelo_verde(r=1.36, g=.18):
    cil(r, g, mate('#8fa04f', grano=.4, tinte2='#70883f', escala=3), (0, 0, -g), b=.07, base=True)


def abeto(x, y, e=1.):
    with grupo((x, y, 0), esc=e):
        cil(.04, .12, mate('#7a4a38'), b=.01, base=True)
        for k in range(3):
            cil(.17 - k * .04, .20, mate('#4f7d47'), (0, 0, .08 + k * .12), b=.03, r2=.02, base=True)


@icono('montana')
def _():
    suelo_verde()

    def pico(x, y, r, h, sem, nieve=.42):
        q = np.random.default_rng(sem)
        n = 9
        ang = (np.arange(n) + q.uniform(-.25, .25, n)) * 2 * PI / n
        ca = np.where(np.arange(n) % 2, .80, 1.08)
        R = lambda t: (1 - t) ** .92
        V = [(r * R(t) * k * math.cos(a), r * R(t) * k * math.sin(a), h * t) for t in (0, .30, .62, .84) for a, k in zip(ang, ca)] + [(0, 0, h)]
        F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(3) for j in range(n)] + [(3 * n + j, 3 * n + (j + 1) % n, 4 * n) for j in range(n)] + [tuple(range(n))[::-1]]
        malla(V, F, mate('#9a7596', grano=.25, tinte2='#7a5577', escala=3), (x, y, 0), bisel=.05, ang=8)
        V = []
        for t in (1 - nieve, 1 - nieve * .5):
            for j, (a, k) in enumerate(zip(ang, ca)):
                tt = t + ((-.13 if j % 2 == 0 else .05) if t < 1 - nieve * .6 else 0)
                V.append(((r * R(tt) * k + .04) * math.cos(a), (r * R(tt) * k + .04) * math.sin(a), h * tt))
        V.append((0, 0, h + .05))
        F = [(j, (j + 1) % n, n + (j + 1) % n, n + j) for j in range(n)] + [(n + j, n + (j + 1) % n, 2 * n) for j in range(n)]
        o = malla(V, F, mat('#ffffff', rug=.5, capa=.2, ao=.4), (x, y, 0))
        d = o.modifiers.new('g', 'SOLIDIFY')
        d.thickness, d.offset = .07, -1
        T._bisel(o, .025, 3, 8)
    pico(-.08, .22, .92, 1.85, 3)
    pico(.68, -.08, .62, 1.12, 8, .40)
    pico(-.78, -.12, .55, .90, 12, .36)
    for x, y, e in ((-.30, -.82, 1.2), (-.02, -.98, .95), (.34, -.86, 1.25), (.94, -.66, 1), (-.74, -.80, 1)):
        abeto(x, y, e)


def torre(x, y, w, d, h, c, tejado=None, filas=5, cols=3):
    caja((w, d, h), esmalte(c, rug=.35, capa=.4), (x, y, 0), b=.04, base=True)
    v = luminoso('#ffd27d', .9)
    for i in range(filas):
        z = .18 + (h - .26) * (i + .4) / filas
        for k in range(cols):
            a, b = -w / 2 + w * (k + .5) / cols, -d / 2 + d * (k + .5) / cols
            caja((w / cols * .56, .03, (h - .26) / filas * .52), v if (i * 3 + k * 5) % 7 else negro(), (x + a, y - d / 2, z), b=.012)
            caja((.03, d / cols * .56, (h - .26) / filas * .52), v if (i * 5 + k * 3) % 6 else negro(), (x + w / 2, y + b, z), b=.012)
    if tejado:
        caja((w * 1.06, d * 1.06, .09), esmalte(tejado), (x, y, h + .01), b=.03)


@icono('ciudad')
def _():
    caja((2.3, 1.8, .12), esmalte('#d8c3a8', rug=.6), (0, 0, -.12), b=.05, base=True)
    torre(-.12, .32, .62, .58, 2.15, CIRUELA, ROJO, filas=7)
    cil(.03, .42, acero(), (-.12, .32, 2.2), b=.008, base=True)
    bola(.055, luminoso('#ff5a3a', 1.2), (-.12, .32, 2.63))
    torre(.66, .34, .60, .58, 1.55, CREMA, OCRE, filas=5)
    torre(-.82, .28, .56, .58, 1.28, AZUL, CREMA, filas=4)
    torre(-.48, -.50, .62, .48, .80, ROJO, CREMA, filas=2)
    torre(.30, -.50, .56, .48, 1.06, OCRE, CIRUELA, filas=3)
    caja((.18, .16, .14), esmalte(CREMA), (.72, .40, 1.66), b=.03)
    for x, y in ((.88, -.52), (-.98, -.56), (.84, -.78), (-.06, -.80)):
        cil(.03, .16, mate('#7a4a38'), (x, y, 0), b=.005, base=True)
        bola(.15, mate('#7d9a4c', grano=.3), (x, y, .28), (1, 1, 1.1), n=20)


def casa(x, y, w, d, h, muro=CREMA, tejado='#d8603a', rot=0, puerta=True, chimenea=True):
    with grupo((x, y, 0), (0, 0, rot)):
        m = esmalte(muro, rug=.5, capa=.1)
        placa([(-w / 2, 0), (w / 2, 0), (w / 2, h), (0, h + w * .40), (-w / 2, h)], d, m, b=.02, r=.01)
        L = math.hypot(w / 2, w * .40) + .11
        an = math.degrees(math.atan2(w * .40, w / 2))
        for s in (-1, 1):
            with grupo((s * (w / 4 + .03), 0, h + w * .20 + .025), (0, s * an, 0)):
                caja((L, d + .16, .075), esmalte(tejado, rug=.5, capa=.1), b=.03)
                for i in range(int(d / .11)):
                    caja((L * .98, .05, .03), esmalte(luz(tejado, .86), rug=.5, capa=.1), (0, -d / 2 + .05 + i * .115, .045), b=.014, seg=2)
        if puerta:
            placa(arco_2d(w * .26, h * .62), .05, esmalte(CIRUELA), (-w * .2, -d / 2, 0), b=.015, r=.01)
            caja((w * .22, .05, w * .22), luminoso('#ffcf7a', .9), (w * .2, -d / 2, h * .55), b=.015)
        for k in (-.24, .24):
            caja((.05, d * .22, w * .22), luminoso('#ffcf7a', .9), (w / 2, d * k, h * .55), b=.015)
        if chimenea:
            caja((.11, .11, .26), m, (w * .22, d * .2, h + w * .30), b=.02)


def arbol(x, y, e=1.):
    cil(.035 * e, .2 * e, mate('#7a4a38'), (x, y, 0), b=.005, base=True)
    organico([('e', (0, 0, 0), (.19, .19, .21)), ('e', (.09, -.05, .12), (.12, .12, .12))], mate('#6f9146', grano=.35), k=.05, paso=.03, loc=(x, y, .34 * e), esc=e)


@icono('pueblo')
def _():
    with grupo(rot=(0, 0, 4)):
        suelo_verde()
        casa(.10, .42, .62, .95, .74, CREMA, '#d8603a', 90, False, False)
        placa(arco_2d(.14, .34), .05, luminoso('#ffcf7a', .9), (.10, .10, .22), b=.01, r=.01)
        m, t = esmalte(CREMA, rug=.5, capa=.1), esmalte('#e0b98a', rug=.5)
        caja((.42, .42, 1.42), m, (-.52, .38, 0), b=.03, base=True)
        caja((.50, .50, .07), t, (-.52, .38, 1.02), b=.02)
        caja((.50, .50, .08), t, (-.52, .38, 1.44), b=.02)
        for r in (0, 90):
            with grupo((-.52, .38, 0), (0, 0, r)):
                placa(arco_2d(.19, .28), .06, mate('#2b1727'), (0, -.20, 1.09), b=.01, r=.01)
                bola(.065, oro(), (0, -.215, 1.19), (1, .5, 1.1), n=20)
        cil(.33, .46, esmalte(CIRUELA), (-.52, .38, 1.47), (0, 0, 45), b=.03, r2=.02, n=4, base=True)
        caja((.035, .035, .24), oro(), (-.52, .38, 2.02), b=.01)
        caja((.13, .035, .035), oro(), (-.52, .38, 2.06), b=.01)
        casa(-.62, -.48, .58, .52, .46, '#f3d6a4', ROJO)
        casa(.10, -.66, .54, .50, .40, CREMA, CIRUELA)
        casa(.78, -.26, .58, .54, .52, '#f0b08c', ROJO)
        for x, y, e in ((1.02, .42, 1.1), (-1.08, .0, .9), (.52, -.92, .7), (.44, -.30, .7)):
            arbol(x, y, e)


# =================================================================== premios y papeles
@icono('medalla')
def _():
    with grupo(rot=(-5, 0, 20)):
        for s in (-1, 1):
            with grupo((s * .30, .06 + .05 * s, .92), (0, s * 24, 0)):
                placa(rect(.46, 1.15), .07, esmalte(CIRUELA, rug=.5), b=.02, r=.02)
                placa(rect(.17, 1.155), .09, esmalte(ROJO, rug=.5), b=.02, r=.02)
        caja((.34, .12, .14), oro(), (0, 0, .44), b=.04)
        o = oro()
        n = 20
        P = [((.86 if i % 2 == 0 else .78) * math.cos(PI * i / n), (.86 if i % 2 == 0 else .78) * math.sin(PI * i / n)) for i in range(2 * n)]
        placa(P, .22, o, (0, 0, -.40), b=.06, r=.05)
        aro(.66, .055, o, (0, -.11, -.40), (90, 0, 0))
        cil(.63, .06, esmalte(ROJO, rug=.2, capa=1), (0, -.10, -.40), (90, 0, 0), .01)
        inflado(estrella2d(.50, .24), .09, o, (0, -.15, -.40), b=.16, r=.06)


@icono('bandera')
def _():
    with grupo(rot=(0, 0, 12)):
        o = oro()
        torno([(0, 0), (.42, 0), (.42, .08), (.30, .14), (.12, .20), (0, .22)], esmalte(CIRUELA), (-.75, 0, 0), redondeo=.03)
        cil(.06, 2.25, esmalte(CREMA), (-.75, 0, .15), b=.02, base=True)
        bola(.12, o, (-.75, 0, 2.47))
        cil(.085, .07, o, (-.75, 0, 2.36), b=.02)
        y = lambda u: .16 * math.sin(u * 6.4 + .3) * (.35 + u) - .1 * u
        for a, b, c in ((0, .335, ROJO), (.335, .665, CREMA), (.665, 1, ROJO)):
            superficie(lambda u, v: (-.70 + 1.62 * u, y(u) + .03 * math.sin(3 * v), 2.22 - 1.12 * (a + (b - a) * v) - .10 * u + .05 * math.sin(u * 6)), 40, 8, esmalte(c, rug=.5, capa=.25), g=.055)


def sobre(w=1.9, h=1.3, c=CREMA):
    caja((w, .16, h), papel(c), b=.06)
    m = papel(luz(c, .965))
    for s in (-1, 1):
        placa([(s * w * .485, -h * .46), (s * w * .485, h * .46), (s * .10, .0)], .03, m, (0, -.085, 0), b=.01, r=.05)
    placa([(-w * .47, -h * .485), (w * .47, -h * .485), (.0, .09)], .035, papel(luz(c, .985)), (0, -.10, 0), b=.012, r=.08)
    placa([(-w * .485, h * .485), (w * .485, h * .485), (0, -.16)], .05, papel(c), (0, -.125, 0), b=.02, r=.10)


def lacre(r=.24, m=None, loc=(0, 0, 0)):
    m = m or esmalte(ROJO, rug=.25, capa=.9)
    with grupo(loc):
        P = [(r * (1 + .07 * math.sin(5 * a + 1) + .05 * math.sin(3 * a)) * math.cos(a), r * (1 + .07 * math.sin(5 * a + 1) + .05 * math.sin(3 * a)) * math.sin(a)) for a in np.linspace(0, 2 * PI, 60)[:-1]]
        placa(P, .09, m, b=.035, r=0)
        aro(r * .68, r * .07, m, (0, -.045, 0), (90, 0, 0))
        placa(estrella2d(r * .44, r * .20), .05, m, (0, -.045, 0), b=.012, r=.01)


@icono('carta')
def _():
    with grupo(rot=(-10, -7, 20)):
        sobre()
        lacre(.27, loc=(0, -.18, -.12))


@icono('buzon')
def _():
    with grupo(rot=(0, 0, 10)):
        c = esmalte('#ffb52e', rug=.22, capa=1)
        torno([(0, 0), (.62, 0), (.62, .16), (.54, .22), (0, .22)], esmalte(CIRUELA), redondeo=.04)
        torno([(0, .20), (.52, .20), (.52, 1.62), (0, 1.62)], c, redondeo=.03)
        torno([(0, 1.56), (.60, 1.56), (.62, 1.62), (.60, 1.72), (.50, 1.90, .2), (.24, 2.03, .3), (0, 2.06)], c, redondeo=.04)
        aro(.535, .035, esmalte(ROJO), (0, 0, .42))
        bola(.07, oro(), (0, 0, 2.08))
        caja((.66, .22, .22), c, (0, -.47, 1.36), b=.06)
        caja((.50, .06, .085), negro(), (0, -.572, 1.37), b=.025)
        with grupo((.02, -.70, 1.45), (64, 0, 0)):
            with grupo((0, 0, 0), (0, 0, 0), .33):
                sobre(1.25, 1.1)
        with grupo((0, -.515, .86)):
            placa(rect(.46, .46), .05, esmalte(CREMA), b=.018, r=.06)
            # corneta de correos
            aro(.10, .028, esmalte(CIRUELA), (-.02, -.04, .02), (90, 0, 0))
            tubo([(-.02, -.04, -.08), (.08, -.04, -.085), (.18, -.04, -.05)], .028, esmalte(CIRUELA), radios=[1, 1.1, 2])


@icono('periodico')
def _():
    with grupo(rot=(-16, -6, 20)):
        caja((1.62, .10, 2.06), papel(luz(CREMA, .86)), (.07, .17, .02), b=.045)
        caja((1.62, .10, 2.06), papel(luz(CREMA, .93)), (.035, .085, .01), b=.045)
        caja((1.62, .11, 2.06), papel(CREMA), b=.05)
        t, g = esmalte(OSCURO), mate('#b9a593')
        placa(rect(1.36, .26, 0, .78), .04, esmalte(ROJO), (0, -.055, 0), b=.014, r=.05)
        placa(rect(1.36, .10, 0, .53), .03, t, (0, -.055, 0), b=.01, r=.02)
        placa(rect(.94, .10, -.21, .38), .03, t, (0, -.055, 0), b=.01, r=.02)
        # foto con tren
        placa(rect(.84, .68, -.26, -.10), .04, mat('#8db4e0', rug=.4), (0, -.055, 0), b=.012, r=.04)
        placa([(-.68, -.44), (.16, -.44), (.16, -.22), (-.14, -.10), (-.40, -.24), (-.68, -.12)], .05, mate('#8fa04f'), (0, -.06, 0), b=.012, r=.03)
        picto_tren(.50, .07, esmalte(CIRUELA), esmalte(CREMA), (-.26, -.075, -.10))
        for i in range(5):
            placa(rect(.40, .055, .47, .20 - i * .145), .025, g, (0, -.055, 0), b=.008, r=.015)
        for i in range(3):
            for x, w in ((-.36, .62), (.34, .62)):
                placa(rect(w * (1 if i < 2 or x < 0 else .6), .055, x - (0 if i < 2 or x < 0 else .12), -.58 - i * .13), .025, g, (0, -.055, 0), b=.008, r=.015)


@icono('maletin')
def _():
    with grupo(rot=(0, 0, 4)):
        c, c2 = esmalte(CIRUELA, rug=.34, capa=.6), esmalte('#7a1c66', rug=.34, capa=.6)
        placa([(-1.0, 0), (1.0, 0), (.94, 1.28), (-.94, 1.28)], .60, c, b=.11, r=.16, seg=6, n=10)
        placa([(-1.0, .66), (1.0, .66), (.96, 1.30), (-.96, 1.30)], .68, c2, b=.10, r=.13, seg=6, n=10)
        for x in (-.50, .50):
            caja((.17, .71, .52), esmalte('#e0793c', rug=.4), (x, 0, .86), b=.03)
            caja((.25, .08, .20), oro(), (x, -.36, .68), b=.035)
            caja((.11, .09, .06), esmalte(OSCURO), (x, -.375, .68), b=.02)
        tubo([(-.34, 0, 1.28), (-.32, 0, 1.52), (-.20, 0, 1.60), (.20, 0, 1.60), (.32, 0, 1.52), (.34, 0, 1.28)], .068, esmalte('#e0793c', rug=.4))
        for s in (-1, 1):
            cil(.10, .07, oro(), (s * .34, 0, 1.31), b=.02)
            for z in (.07, ):
                for y in (-.27,):
                    bola(.10, oro(), (s * .90, y, .11), (1, .7, 1), n=20)
        caja((.30, .09, .22), oro(), (0, -.345, .72), b=.03)
        cil(.045, .05, negro(), (0, -.40, .73), (90, 0, 0), .01)


@icono('contrato')
def _():
    with grupo(rot=(-14, -5, 18)):
        def f(u, v):
            z = -1.12 + 2.24 * u
            y = .30 * max(0, (u - .80) / .2) ** 2 - .22 * max(0, (.14 - u) / .14) ** 2
            return ((v - .5) * 1.66, y, z)
        superficie(f, 50, 8, papel(CREMA), g=.06)
        with grupo((0, -.035, 0)):
            placa(rect(.86, .15, -.18, .60), .03, esmalte(CIRUELA), b=.01, r=.04)
            for i, w in enumerate((1.26, 1.26, 1.08, 1.26, .74)):
                placa(rect(w, .065, -.63 + w / 2, .34 - i * .17), .025, mate('#cdb091'), b=.008, r=.02)
            # firma
            tubo([(-.62, -.02, -.66), (-.50, -.02, -.52), (-.44, -.02, -.70), (-.32, -.02, -.56), (-.24, -.02, -.70), (-.12, -.02, -.60), (.02, -.02, -.66)], .024, esmalte(AZUL))
        for s in (-1, 1):
            with grupo((.48 + s * .09, -.05, -.90), (0, s * -16, 0)):
                placa([(-.10, .25), (.10, .25), (.10, -.25), (0, -.16), (-.10, -.25)], .04, esmalte(OCRE), b=.012, r=.01)
        lacre(.28, loc=(.48, -.10, -.60))
        # pluma
        with grupo((.14, -.16, -.58), (24, 42, 0)):
            torno([(0, 0), (.02, .0), (.075, .22), (.07, .28), (0, .28)], oro(), redondeo=.01)
            torno([(0, .26), (.085, .26), (.105, .50), (.105, 1.0), (0, 1.0)], esmalte(CIRUELA, rug=.18, capa=1), redondeo=.02)
            torno([(0, .98), (.12, .98), (.12, 1.06), (0, 1.06)], oro(), redondeo=.02)
            torno([(0, 1.05), (.11, 1.05), (.10, 1.50), (.06, 1.58), (0, 1.58)], esmalte(ROJO, rug=.18, capa=1), redondeo=.03)


@icono('banco')
def _():
    m, t = esmalte(CREMA, rug=.5, capa=.15), esmalte('#e6c9a2', rug=.5, capa=.1)
    with grupo(rot=(0, 0, 2)):
        for i in range(3):
            caja((2.5 - i * .17, 1.5 - i * .17, .11), t if i % 2 == 0 else m, (0, 0, i * .105), b=.03, base=True)
        z = .32
        caja((1.66, .84, 1.05), esmalte('#7a1c66', rug=.5), (0, .10, z), b=.02, base=True)
        placa(arco_2d(.44, .78), .06, luminoso('#ffcf7a', .9), (0, -.33, z), b=.01, r=.01)
        for x in (-.84, -.29, .29, .84):
            for y in (-.44, .46):
                caja((.34, .34, .09), t, (x, y, z), b=.025, base=True)
                torno([(0, 0), (.135, 0), (.115, .45, 2), (.105, .88), (0, .88)], m, (x, y, z + .08), redondeo=.01)
                for k in range(8):
                    a = PI / 4 * k
                    cil(.028, .84, m, (x + .108 * math.cos(a), y + .108 * math.sin(a), z + .10), b=.01, base=True, n=12)
                caja((.33, .33, .10), t, (x, y, z + .95), b=.03, base=True)
        caja((2.16, 1.30, .17), m, (0, 0, z + 1.04), b=.035, base=True)
        caja((2.28, 1.40, .07), t, (0, 0, z + 1.20), b=.025, base=True)
        placa([(-1.14, 0), (1.14, 0), (0, .58)], 1.24, m, (0, 0, z + 1.26), b=.03, r=.03)
        for s in (-1, 1):
            with grupo((s * .59, 0, z + 1.60), (0, s * 27, 0)):
                caja((1.36, 1.42, .10), esmalte(CIRUELA), b=.035)
        with grupo((0, -.66, z + 1.50), (90, 0, 0)):
            disco_moneda(.215, .10, dientes=20)


@icono('grafica')
def _():
    with grupo(rot=(0, 0, -2)):
        caja((2.3, .95, .16), esmalte(CREMA), (0, 0, 0), b=.05, base=True)
        for i, (h, c) in enumerate(((.50, AZUL), (.82, OCRE), (1.16, ROJO), (1.62, CIRUELA))):
            caja((.40, .48, h), esmalte(c if c != CIRUELA else '#7a1c66', rug=.22, capa=.9), (-.81 + i * .54, .08, .14), b=.07, base=True, seg=6)
        P = [(-1.0, .98), (-.42, 1.38), (.02, 1.26), (.62, 1.92)]
        m = esmalte('#22935a', rug=.22, capa=.9)
        v = np.array([.60, .66]) / math.hypot(.60, .66)
        n = np.array([-v[1], v[0]])
        from shapely.geometry import LineString, Polygon
        e = np.array(P[-1])
        g = LineString(P).buffer(.075, join_style=1).union(Polygon([tuple(e + n * .24), tuple(e - n * .24), tuple(e + v * .40)]).buffer(.03))
        placa(poligono(g), .15, m, (0, -.36, 0), b=.05, r=0)
        for x, z in P[:3]:
            bola(.115, esmalte(CREMA), (x, -.38, z), (1, .9, 1), n=24)


# =================================================================== objetos
@icono('radio')
def _():
    with grupo(rot=(0, 0, 4)):
        c = esmalte(ROJO, rug=.22, capa=1)
        caja((2.05, .72, 1.22), c, (0, 0, .08), b=.20, base=True, seg=8)
        placa(rect(1.86, 1.02), .10, esmalte(CREMA, rug=.25, capa=.8), (0, -.335, .69), b=.03, r=.14)
        torno([(0, 0), (.38, 0), (.40, .05), (.36, .07), (.33, .03), (0, .03)], laton(), (-.46, -.37, .69), (90, 0, 0), redondeo=.01)
        for i in range(-3, 4):
            w = 2 * math.sqrt(max(.0, .31 ** 2 - (i * .09) ** 2))
            caja((w, .03, .038), esmalte(OSCURO), (-.46, -.415, .69 + i * .09), b=.012)
        placa(rect(.78, .34), .05, luminoso('#ffd27d', .75), (.44, -.38, .92), b=.015, r=.06)
        for i in range(7):
            caja((.022, .02, .07 if i % 3 else .13), esmalte(OSCURO), (.16 + i * .093, -.41, .96), b=.004)
        caja((.032, .03, .27), esmalte(ROJO), (.53, -.415, .92), b=.008)
        for x in (.22, .66):
            torno([(0, 0), (.15, 0), (.155, .03), (.13, .13), (0, .14)], esmalte(CIRUELA), (x, -.38, .50), (90, 0, 0), redondeo=.025)
            caja((.022, .02, .08), esmalte(CREMA), (x, -.525, .55), b=.005)
        tubo([(-.72, .05, 1.26), (-.70, .05, 1.50), (-.56, .05, 1.58), (.36, .05, 1.58), (.50, .05, 1.50), (.52, .05, 1.26)], .055, esmalte(CIRUELA))
        tubo([(.80, .18, 1.28), (1.05, .18, 2.10)], .026, acero(), suave=False)
        bola(.06, oro(), (1.06, .18, 2.13))
        for x in (-.7, .7):
            caja((.22, .5, .12), goma(), (x, 0, .0), b=.04, base=True)


@icono('brujula')
def _():
    with grupo(rot=(52, 0, 20)):
        o = oro()
        torno([(0, -.22), (.80, -.22), (.98, -.12), (1.0, .06), (.96, .16), (.86, .16), (.83, .04), (0, .04)], o, redondeo=.05)
        cil(.85, .05, esmalte(CREMA, rug=.4), (0, 0, .05), b=.005)
        aro(.66, .016, esmalte(CIRUELA), (0, 0, .075))
        for i in range(16):
            a = PI / 8 * i
            L = .15 if i % 4 == 0 else .08
            caja((.06 if i % 4 == 0 else .03, L, .03), esmalte(CIRUELA), ((.80 - L / 2) * math.sin(a), (.80 - L / 2) * math.cos(a), .08), (0, 0, -math.degrees(a)), b=.008)
        placa([p for i in range(8) for p in [((.46 if i % 2 == 0 else .13) * math.cos(PI * i / 4), (.46 if i % 2 == 0 else .13) * math.sin(PI * i / 4))]], .03, esmalte('#e3c79c'), (0, 0, .08), b=.008, r=.01, tumbada=True)
        with grupo((0, 0, .17), (0, 0, -32)):
            for s, c in ((1, ROJO), (-1, '#7a1c66')):
                malla([(-.15, 0, 0), (.15, 0, 0), (0, s * .70, 0), (0, 0, .09), (0, 0, -.04)], [(0, 2, 3), (2, 1, 3), (0, 4, 2), (1, 2, 4), (0, 3, 1), (0, 1, 4)], esmalte(c, rug=.22, capa=.9), bisel=.012, suave=True, ang=15)
            torno([(0, 0), (.09, 0), (.08, .10), (0, .12)], o, (0, 0, .03), redondeo=.02)
        cil(.15, .20, o, (0, 1.07, -.03), (90, 0, 0), .03)
        aro(.20, .045, o, (0, 1.32, -.03), (0, 30, 0))


@icono('lupa')
def _():
    with grupo(rot=(-10, 0, 20)):
        with grupo(rot=(0, 40, 0)):
            o = oro()
            torno([(.66, -.11), (.80, -.11), (.86, 0), (.80, .11), (.66, .11), (.63, 0), (.66, -.11)], o, (0, 0, .52), (90, 0, 0), redondeo=.04)
            torno([(.65 * math.sin(a), -.10 * math.cos(a)) for a in np.linspace(0, PI, 30)], mat('#bcdcf5', rug=.03, capa=1, trans=.0, ao=0), (0, .02, .52), (90, 0, 0), esc=(1, 1, .5))
            # reflejos pintados
            for a0, a1, r, w in ((100, 165, .48, .085), (78, 90, .48, .085)):
                P = [(r * math.cos(math.radians(a)), r * math.sin(math.radians(a))) for a in np.linspace(a0, a1, 12)]
                placa(trazo(P, w), .02, luminoso('#ffffff', .9), (0, -.065, .52), b=.005, r=0)
            torno([(0, 0), (.12, 0), (.12, .20), (0, .20)], o, (0, 0, -.44), redondeo=.03)
            torno([(0, 0), (.13, 0), (.19, .10), (.165, .40, .5), (.15, .92), (0, .92)], esmalte(ROJO, rug=.2, capa=1), (0, 0, -1.34), redondeo=.05)
            aro(.155, .035, o, (0, 0, -.45))


def engrane(R, n, g, m, hueco=.3, diente=.16):
    from shapely.geometry import Polygon
    P = []
    for i in range(n):
        for d, r in ((-.27, R - diente), (-.17, R), (.17, R), (.27, R - diente)):
            a = 2 * PI * (i + d) / n
            P.append((r * math.cos(a), r * math.sin(a)))
    placa([P, circulo(hueco)], g, m, b=g * .18, r=.035)
    torno([(hueco, -g * .62), (hueco + .12 * R, -g * .62), (hueco + .14 * R, g * .62), (hueco, g * .62)], m, rot=(90, 0, 0), redondeo=.03)


@icono('engranaje')
def _():
    with grupo(rot=(-6, 0, 24)):
        with grupo((-.20, 0, .22)):
            engrane(1.02, 10, .34, oro(), .30, .22)
            torno([(.55, 0), (.72, 0), (.72, .05), (.55, .05)], esmalte(ROJO), (0, -.15, 0), (90, 0, 0), redondeo=.015)
        with grupo((.84, -.14, -.72), (0, 14, 0)):
            engrane(.62, 8, .30, esmalte('#7a1c66', rug=.24, capa=.9), .18, .17)


@icono('altavoz')
def _():
    with grupo(rot=(0, 0, 4)):
        c = esmalte(CIRUELA, rug=.22, capa=1)
        with grupo((-.35, 0, 0), (0, 0, 26)):
            caja((.58, .62, .74), c, (-.55, 0, 0), b=.12, seg=6)
            with grupo((-.34, 0, 0), (0, 90, 0)):
                torno([(0, 0), (.30, 0), (.36, .12), (.78, .66), (.84, .68), (.84, .76), (.74, .78), (0, .46)], c, redondeo=.05)
                aro(.79, .055, esmalte(OCRE), (0, 0, .76))
                torno([(0, .56), (.24, .60), (.20, .70), (.10, .76), (0, .77)], esmalte(ROJO), redondeo=.03)
        for i, (R, w) in enumerate(((.42, .085), (.80, .095))):
            A = np.linspace(-46, 46, 12)
            placa(trazo([(R * math.cos(math.radians(a)), R * math.sin(math.radians(a)) * 1.1) for a in A], w * 2), .17, esmalte(ROJO if i == 0 else OCRE, rug=.2, capa=1), (.46, -.12, 0), b=.07, r=0)


@icono('vinilo')
def _():
    with grupo(rot=(-8, 0, 20)):
        caja((1.72, .13, 1.72), esmalte(ROJO, rug=.35, capa=.5), (-.26, .12, 0), b=.035)
        # portada: sol y vía
        cil(.48, .03, esmalte(OCRE), (-.52, .045, .12), (90, 0, 0), .01)
        placa([(-1.10, -.84), (.58, -.84), (.58, -.30), (-.10, -.05), (-1.10, -.42)], .03, esmalte(CREMA), (0, .045, 0), b=.01, r=.03)
        with grupo((.36, -.06, 0)):
            m = mat('#21121f', rug=.22, capa=1, ao=.3)
            cil(.84, .07, m, rot=(90, 0, 0), b=.02)
            for r in np.linspace(.40, .78, 9):
                aro(r, .012, m, (0, -.034, 0), (90, 0, 0), k=8)
            cil(.32, .05, esmalte(OCRE), (0, -.03, 0), (90, 0, 0), .012)
            aro(.25, .012, esmalte(CIRUELA), (0, -.055, 0), (90, 0, 0), k=8)
            cil(.055, .07, esmalte(CREMA), (0, -.035, 0), (90, 0, 0), .01)


@icono('libro')
def _():
    with grupo(rot=(-10, -7, 26)):
        c = esmalte(CIRUELA, rug=.32, capa=.6)
        for y in (-.24, .24):
            caja((1.46, .09, 1.96), c, (0, y, 0), b=.035)
        torno([(0, -.98), (.285, -.98), (.285, .98), (0, .98)], c, (-.70, 0, 0), redondeo=.03, esc=(.55, 1, 1))
        caja((1.34, .42, 1.82), mate('#f2e2c4', grano=.4, tinte2='#d9c29c', escala=2), (.03, 0, 0), b=.02)
        for i in range(8):
            caja((.02, .012, 1.825), mate('#d3bb95'), (.70, -.16 + i * .045, 0), b=0)
            caja((1.345, .012, .02), mate('#d3bb95'), (.03, -.16 + i * .045, .905), b=0)
        o = oro()
        for z in (-1, 1):
            placa([(.73, z * .98), (.40, z * .98), (.73, z * .65)], .12, o, (0, -.24, 0), b=.02, r=.02)
            caja((.10, .02, 1.5), o, (-.52, -.285, 0), b=.008)
        picto_tren(.95, .07, o, c, (.08, -.29, .02))
        caja((.16, .03, .58), esmalte(ROJO), (.34, .03, -1.12), (0, -6, 0), b=.01)


@icono('ojo')
def _():
    from shapely.geometry import Polygon
    with grupo(rot=(-5, 0, 20)):
        arr = [(x, .74 * (1 - (abs(x) / 1.22) ** 1.9)) for x in np.linspace(-1.22, 1.22, 40)]
        aba = [(x, -.66 * (1 - (abs(x) / 1.22) ** 1.9)) for x in np.linspace(1.22, -1.22, 40)][1:-1]
        g = Polygon(arr + aba).buffer(-.05).buffer(.05)
        placa(poligono(g.buffer(.13)), .26, esmalte(CIRUELA, rug=.22, capa=1), (0, .08, 0), b=.09, r=0)
        inflado(g, .20, esmalte(CREMA, rug=.15, capa=1), (0, -.02, 0), b=.5)
        with grupo((0, -.14, .03)):
            torno([(0, -.02), (.47, -.02)] + [(.47 * math.cos(a), .16 * math.sin(a)) for a in np.linspace(.1, PI / 2, 12)], esmalte('#e8742c', rug=.1, capa=1), rot=(90, 0, 0))
            aro(.45, .03, esmalte(OSCURO), (0, -.02, 0), (90, 0, 0))
            for i in range(20):
                a = i * PI / 10
                bola(1, esmalte(OCRE), (.33 * math.cos(a), -.115, .33 * math.sin(a)), (.09, .012, .022), (0, -math.degrees(a), 0), n=12)
            bola(1, negro(), (0, -.13, 0), (.22, .06, .22))
            bola(1, luminoso('#ffffff', 1), (-.13, -.19, .15), (.09, .03, .09), n=20)
            bola(1, luminoso('#ffffff', 1), (.12, -.185, -.12), (.04, .02, .04), n=20)
        for x, a in ((-.78, -38), (-.42, -18), (0, 0), (.42, 18), (.78, 38)):
            z = .74 * (1 - (abs(x) / 1.22) ** 1.9) + .13
            tubo([(x, .02, z), (x + .30 * math.sin(math.radians(a)), -.03, z + .28 * math.cos(math.radians(a)))], .06, esmalte(CIRUELA), suave=False)


@icono('dado')
def _():
    with grupo(rot=(0, 0, 6)):
        def dado(c, p, caras):
            caja((1, 1, 1), esmalte(c, rug=.2, capa=1), b=.16, seg=8)
            q = .26
            S = {1: [(0, 0)], 2: [(-q, -q), (q, q)], 3: [(-q, -q), (0, 0), (q, q)], 4: [(a, b) for a in (-q, q) for b in (-q, q)], 5: [(a, b) for a in (-q, q) for b in (-q, q)] + [(0, 0)], 6: [(a, b) for a in (-q, q) for b in (-q, 0, q)]}
            for a, b in S[caras[0]]:
                bola(1, esmalte(p), (a, -.5, b), (.105, .025, .105), n=20)
            for a, b in S[caras[1]]:
                bola(1, esmalte(p), (.5, a, b), (.025, .105, .105), n=20)
            for a, b in S[caras[2]]:
                bola(1, esmalte(p), (a, b, .5), (.105, .105, .025), n=20)
        with grupo((-.28, .1, 0), (0, 0, 14), 1.22):
            dado(ROJO, CREMA, (5, 3, 6))
        with grupo((.72, -.62, -.19), (0, 0, -24), .84):
            dado(CREMA, CIRUELA, (2, 4, 3))


# =================================================================== incidencias
def via_corta(L=2.0, e=1., z=0):
    with grupo((0, 0, z), esc=e):
        tramo_via(L, 1.6, int(L / .5), sep=.46, h=.13, pi=120)


@icono('vaca')
def _():
    with grupo(rot=(0, 0, -20)):
        via_corta(1.9)
    with grupo((0, 0, .36), (0, 0, 34)):
        b = mat('#fff6ea', rug=.45, capa=.25, ao=.7)
        n = mat('#3a2030', rug=.45, capa=.3)
        cuerpo = [('c', (-.42, 0, .98), (.56, 0, .98), .36, .38), ('e', (.05, 0, .84), (.62, .37, .34)), ('c', (-.50, 0, 1.10), (-.86, 0, 1.34), .25, .21)]
        organico(cuerpo, b, k=.10, paso=.035)
        # manchas: la misma forma un pelín mayor, recortada
        manchas = [((.10, -.38, 1.10), .27), ((.62, -.25, .96), .22), ((.35, .2, 1.34), .26), ((-.34, -.30, .86), .16), ((.86, .15, 1.15), .2), ((-.45, .1, 1.40), .18)]
        organico([(p[0], p[1], p[2], *(tuple(np.array(p[3:]) + .014) if p[0] == 'c' else ())) if p[0] == 'c' else ('e', p[1], tuple(np.array(p[2]) + .014)) for p in cuerpo], n, k=.10, paso=.026,
                 corta=lambda G: np.min([np.linalg.norm(G - np.array(c), axis=-1) - r * (1 + .12 * np.sin(G[..., 0] * 14 + G[..., 2] * 11)) for c, r in manchas], axis=0))
        for x in (-.44, .60):
            for y in (-.20, .20):
                organico([('c', (x, y, .72), (x, y, .22), .135, .095)], b, paso=.03)
                cil(.115, .17, esmalte(OSCURO), (x, y, .085), b=.03, r2=.10)
        bola(.17, mat('#f2a08c', rug=.4), (.30, 0, .56), (1.2, 1, .8))
        # cabeza hacia -X
        with grupo((-1.02, 0, 1.42), (0, 6, 0)):
            organico([('e', (0, 0, 0), (.27, .25, .27)), ('c', (-.05, 0, -.04), (-.25, 0, -.12), .20, .18)], b, k=.07, paso=.028)
            organico([('e', (-.36, 0, -.15), (.17, .215, .155))], mat('#f2a08c', rug=.4, capa=.3), paso=.025)
            for s in (-1, 1):
                bola(1, mate('#8e3b3b'), (-.515, s * .08, -.12), (.02, .035, .045), n=16)
                bola(1, negro(), (-.205, s * .165, .07), (.045, .035, .062), (0, 0, s * 40), n=20)
                bola(.016, luminoso('#ffffff', 1), (-.245, s * .175, .10), n=10)
                organico([('e', (0, 0, 0), (.07, .19, .09))], n if s < 0 else b, paso=.02, loc=(.06, s * .36, .07), rot=(s * -14, 0, s * 10))
                tubo([(.02, s * .14, .20), (.0, s * .23, .31), (-.03, s * .22, .43)], .05, mat('#e7cfa4', rug=.35), radios=[1.1, .9, .35])
            organico([('e', (-.02, .02, .25), (.13, .13, .08))], n, paso=.02)
        tubo([(.90, 0, 1.18), (1.06, 0, 1.06), (1.08, 0, .72)], .035, b)
        bola(.085, n, (1.08, 0, .64), (1, 1, 1.5), n=20)
        aro(.265, .035, esmalte(ROJO), (-.69, 0, 1.22), (0, -56, 0))
        torno([(0, 0), (.115, 0), (.085, .14), (.03, .17), (0, .17)], oro(), (-.80, 0, .86), redondeo=.02)


@icono('rama')
def _():
    with grupo(rot=(0, 0, -20)):
        via_corta(2.3)
    t = mate('#8a5638', grano=.55, tinte2='#6d3f2a', escala=7, relieve=.5)
    v = mate('#6f9a45', grano=.4, tinte2='#527c38', escala=3, relieve=.3)
    with grupo((0, 0, .60), (0, 9, 24)):
        tubo([(1.28, 0, -.02), (.6, .02, .02), (-.1, -.02, .03), (-.9, .02, .0)], .21, t, radios=[1.16, 1.02, .88, .62])
        with grupo((1.30, 0, -.02), (0, 90, 0)):
            cil(.20, .06, mate('#eccb97'), b=.015)
            for r in (.06, .12):
                aro(r, .010, mate('#b9855a'), (0, 0, .032), k=8)
            placa(chispa2d(8, .245, .19, 5), .05, t, (0, 0, -.02), b=.01, r=.01, tumbada=True)
        tubo([(.45, 0, .1), (.62, -.10, .42), (.60, -.14, .66)], .085, t, radios=[1.1, .8, .45])
        tubo([(.05, -.05, .05), (-.02, -.42, .10), (-.10, -.66, .22)], .08, t, radios=[1.1, .8, .5])
        organico([('e', (.60, -.15, .78), (.24, .22, .20)), ('e', (.74, -.06, .68), (.16, .16, .14))], v, k=.06, paso=.035)
        organico([('e', (-.12, -.74, .26), (.25, .22, .20)), ('e', (.06, -.70, .18), (.16, .16, .15))], v, k=.06, paso=.035)
        organico([('e', (-.95, 0, .10), (.42, .46, .40)), ('e', (-1.30, .05, .16), (.34, .38, .34)), ('e', (-.80, -.34, .22), (.28, .26, .26)), ('e', (-1.08, .10, .42), (.34, .34, .26)), ('e', (-1.15, -.34, .0), (.28, .26, .24)), ('e', (-.72, .30, .26), (.28, .28, .26))], v, k=.07, paso=.04)


@icono('huelga')
def _():
    with grupo(rot=(0, 0, 14)):
        p = mat(PIEL[0], rug=.45, capa=.15)
        # cartel
        with grupo((0, 0, 1.55), (0, 5, 0)):
            cil(.055, 1.7, mate('#b9784a', grano=.3), (0, .07, -.95), b=.015)
            placa(rect(1.75, 1.20), .12, esmalte(CREMA), b=.04, r=.10)
            placa(rect(1.60, 1.05), .10, esmalte(ROJO, rug=.3), (0, -.035, 0), b=.03, r=.07)
            m = esmalte(CREMA, rug=.35)
            # puño en alto
            with grupo((0, -.10, .02), esc=.92):
                placa([(-.17, -.50), (.17, -.50), (.20, -.12), (-.20, -.12)], .07, m, b=.02, r=.03)
                placa(rect(.60, .36, 0, .03), .08, m, b=.025, r=.11)
                for i in range(4):
                    placa(rect(.135, .36, -.225 + i * .15, .24 - .012 * abs(i - 1.3)), .11, m, (0, -.02, 0), b=.035, r=.065)
                with grupo((.02, -.06, .02), (0, 14, 0)):
                    placa(rect(.44, .135), .10, m, b=.035, r=.065)
        # dos manifestantes de espaldas al cartel
        for x, c, pe, es, pi, g in ((-.62, CIRUELA, OCRE, 'gorra', PIEL[2], CREMA), (.62, AZUL, '#4a2420', 'mono', PIEL[1], OCRE)):
            with grupo((x, -.42, 0), (0, 0, 0), .74):
                persona(c, '#3b2238', pi, pe, es, g, brazo=2 if x > 0 else 0)


@icono('humo')
def _():
    with grupo(rot=(0, 0, 6)):
        c, a = esmalte(ROJO, rug=.28, capa=.8), acero('#c5c3cf')
        caja((1.9, 1.0, .14), esmalte(OSCURO), (0, 0, 0), b=.04, base=True)
        caja((1.5, .82, .74), c, (-.05, 0, .14), b=.09, base=True)
        caja((1.36, .66, .20), a, (-.05, 0, .86), b=.05, base=True)
        for i in range(4):
            x = -.56 + i * .34
            caja((.22, .80, .14), esmalte(CIRUELA), (x, 0, 1.04), b=.045, base=True)
            tubo([(x, -.30, 1.0), (x, -.52, .92), (x, -.52, .66)], .055, a)
            cil(.05, .12, oro(), (x, .0, 1.20), b=.015)
        tubo([(-.72, -.52, .62), (.62, -.52, .62)], .085, a, suave=False)
        with grupo((.74, 0, .52), (0, 90, 0)):
            cil(.34, .14, esmalte(OCRE), b=.03)
            cil(.13, .22, a, b=.03)
        with grupo((.34, -.42, .40), (90, 0, 0)):
            cil(.15, .08, esmalte(CREMA), b=.02)
            cil(.11, .10, negro(), b=.01)
        for i in range(4):
            caja((.50, .04, .045), esmalte(OSCURO), (-.40, -.415, .26 + i * .075), b=.012)
        g1, g2 = mat('#5d4a5e', rug=.9, capa=0, ao=.9), mat('#8a768c', rug=.9, capa=0, ao=.9)
        organico([('e', (0, 0, 0), (.20, .20, .18)), ('e', (-.16, 0, .26), (.28, .26, .25)), ('e', (.14, .05, .36), (.28, .26, .26)), ('e', (-.02, 0, .66), (.38, .34, .32)), ('e', (-.36, .05, .62), (.24, .22, .22)), ('e', (.34, .05, .76), (.26, .24, .24)), ('e', (.12, 0, 1.00), (.28, .26, .24))], g1, k=.05, paso=.035, loc=(-.18, .10, 1.28))
        organico([('e', (0, 0, 0), (.16, .15, .15)), ('e', (.12, 0, .20), (.20, .18, .18)), ('e', (.0, 0, .40), (.15, .14, .14))], g2, k=.04, paso=.03, loc=(.52, -.10, 1.28))
        for x, s in ((-.50, 1), (.20, .8)):
            with grupo((x, -.40, 1.12), esc=s):
                torno([(0, 0), (.10, .05, .1), (.12, .16, .1), (.06, .32, .1), (0, .42)], luminoso('#ff8a2a', 1.3), redondeo=.03, n=24)


@icono('viento')
def _():
    with grupo(rot=(0, 0, 18)):
        m1, m2 = esmalte('#8dbdf0', rug=.25, capa=.8), esmalte(CREMA, rug=.25, capa=.8)

        def soplo(x0, x1, z, r, sg, m, y=0, g=.10):
            P = [(x0, y, z), (x0 + (x1 - x0) * .35, y, z + .05 * sg), (x0 + (x1 - x0) * .7, y, z - .02 * sg), (x1, y, z)]
            for a in np.linspace(-60, 250, 11):
                k = r * (1 - .42 * max(0, a) / 250)
                P.append((x1 + .04 + k * math.cos(math.radians(a)) * 1.0, y - .02, z + sg * (r + k * math.sin(math.radians(a)))))
            n = len(P)
            tubo(P, g, m, radios=[.25, .8, 1, 1] + [1 - .55 * i / (n - 5) for i in range(n - 4)])
        soplo(-1.25, .30, .22, .36, 1, m1, 0, .12)
        soplo(-.95, .72, -.08, .30, 1, m2, -.16, .105)
        soplo(-1.10, .22, -.36, .28, -1, m1, .05, .11)
        hoja_forma(.62, .19, esmalte('#e8833a', rug=.3, capa=.6), esmalte(OCRE), .30, (-.92, -.25, .62), (60, -20, 20), g=.05)
        hoja_forma(.44, .14, esmalte('#8dbb55', rug=.3, capa=.6), esmalte('#c7e08c'), .30, (-.62, -.25, -.86), (60, 25, 10), g=.045)


@icono('mano')
def _():
    p1, p2 = mat(PIEL[0], rug=.42, capa=.2, ao=.75), mat(PIEL[1], rug=.42, capa=.2, ao=.75)
    with grupo(rot=(0, 0, 20)):
        # brazo izquierdo: mano que queda delante
        def manga(s, c):
            with grupo((s * .78, 0, -.24), (0, s * 62, 0)):
                torno([(0, .10), (.30, .10), (.36, .22), (.40, .86), (0, .86)], esmalte(c, rug=.45, capa=.25), redondeo=.05)
                torno([(0, -.02), (.27, -.02), (.28, .18), (0, .18)], esmalte(CREMA, rug=.4), redondeo=.03)
                bola(.055, oro(), (-.05 * s, -.285, .08), n=16)
        manga(-1, CIRUELA)
        manga(1, ROJO)
        # mano derecha (detrás): palma y dedos que asoman por abajo a la izquierda
        organico([('c', (.66, .02, -.18), (.28, .05, .04), .19, .23), ('e', (.10, .07, .07), (.30, .16, .24)), ('c', (.24, -.06, .20), (-.10, -.16, .34), .10, .085)], p2, k=.07, paso=.028)
        for i in range(4):
            x, z = -.10 - .07 * i * .4, .16 - i * .135
            organico([('c', (x + .1, .14, z + .02), (x - .22, .12, z - .05), .085, .08), ('c', (x - .22, .12, z - .05), (x - .30, -.06, z - .10), .08, .07)], p2, k=.03, paso=.022)
        # mano izquierda (delante)
        organico([('c', (-.66, -.02, -.18), (-.28, -.05, .04), .19, .22), ('e', (-.10, -.09, .05), (.28, .15, .24)), ('c', (-.26, -.05, .22), (.02, -.02, .44), .10, .085)], p1, k=.07, paso=.028)
        for i in range(4):
            x, z = .10 + .03 * i, .19 - i * .135
            organico([('c', (x - .12, -.13, z), (x + .20, -.20, z - .04), .085, .082), ('c', (x + .20, -.20, z - .04), (x + .36, -.10, z - .09), .082, .072)], p1, k=.03, paso=.022)
        for a in (-26, 0, 26):
            with grupo(rot=(0, a, 0)):
                caja((.085, .09, .26 if a == 0 else .20), esmalte(OCRE), (0, 0, .86), b=.04)


@icono('balanza')
def _():
    with grupo(rot=(0, 0, 4)):
        o = oro()
        torno([(0, 0), (.60, 0), (.60, .10), (.46, .16), (.20, .24), (0, .26)], esmalte(CIRUELA, rug=.22, capa=1), redondeo=.04)
        torno([(0, .22), (.17, .22), (.10, .40), (.075, 1.0, .5), (.095, 1.62), (.15, 1.70), (0, 1.74)], o, redondeo=.03)
        bola(.14, o, (0, 0, 1.86))
        an = 9
        with grupo((0, 0, 1.70), (0, an, 0)):
            tubo([(-1.02, 0, .0), (-.55, 0, .085), (0, 0, .0), (.55, 0, .085), (1.02, 0, .0)], .065, o)
            for s in (-1, 1):
                bola(.095, o, (s * 1.04, 0, 0), n=24)
            cil(.14, .2, esmalte(ROJO), rot=(90, 0, 0), b=.04)
        for s in (-1, 1):
            x, z = s * 1.04 * math.cos(math.radians(an)), 1.70 - s * 1.04 * math.sin(math.radians(an))
            zb = z - .92
            for k in range(3):
                a = k * 2 * PI / 3 + PI / 2
                tubo([(x, 0, z - .05), (x + .46 * math.cos(a), .46 * math.sin(a), zb + .04)], .022, acero(), suave=False)
            torno([(0, -.14), (.22, -.12, .1), (.42, -.02, .1), (.50, .06), (.46, .07), (.36, .0, .1), (0, -.05)], o, (x, 0, zb), redondeo=.02)
            if s > 0:
                for i in range(3):
                    with grupo((x + .02 * (i % 2), 0, zb - .04 + i * .115), (0, 0, i * 30)):
                        disco_moneda(.27, .105, simbolo=i == 2, dientes=20)
            else:
                with grupo((x, 0, zb - .01), (0, 0, -25), .24):
                    with grupo((0, -1.0, 0)):
                        frontal(1.25, 1.3, 1.9)


@icono('escoba')
def _():
    with grupo(rot=(-6, 0, 20)):
        with grupo(rot=(0, 30, 0)):
            cil(.075, 1.85, mate('#d9934f', grano=.3, tinte2='#b9703a', escala=2), (0, 0, .85), b=.03)
            cil(.085, .16, esmalte(ROJO), (0, 0, 1.72), b=.04)
            torno([(0, -.14), (.24, -.14), (.17, .10), (.10, .20), (0, .20)], esmalte(CIRUELA), esc=(1.5, .9, 1), redondeo=.03)
            rnd = random.Random(2)
            b1, b2 = esmalte('#f0b64e', rug=.6, capa=0), esmalte('#d99a38', rug=.6, capa=0)
            for i in range(13):
                for j in range(5):
                    u, v = (i - 6) / 6, (j - 2) / 2
                    if abs(u) ** 2 + abs(v) ** 2 > 1.5:
                        continue
                    tubo([(u * .30, v * .16, -.12), (u * .44, v * .22, -.52), (u * .60 + rnd.uniform(-.02, .02), v * .28, -.92 + rnd.uniform(-.05, .05) + .05 * u * u)], .052, b1 if (i + j) % 2 else b2, radios=[.9, 1, .7])
            for z, k in ((-.24, 1), (-.36, 1.09)):
                aro(.335 * k, .035, esmalte(ROJO), (0, 0, z), esc=(1, .58, 1))
        for x, z, r in ((.62, -.62, .26), (.95, -.18, .17), (.34, -.98, .14)):
            P = [(r * math.cos(PI * i / 4) * (1 if i % 2 == 0 else .30), r * math.sin(PI * i / 4) * (1 if i % 2 == 0 else .30)) for i in range(8)]
            placa(P, .08, luminoso('#fff0b8', .5), (x, -.3, z), b=.025, r=.02)


def pantalla(w, h, dibujo, marco=CIRUELA, fondo='#1f3a63'):
    """Monitor mirando a -Y, centrado."""
    placa(rect(w, h), .12, esmalte(marco, rug=.3), b=.035, r=.06)
    placa(rect(w - .11, h - .11), .03, luminoso(fondo, .45), (0, -.055, 0), b=.008, r=.035)
    with grupo((0, -.078, 0)):
        dibujo()


@icono('puesto')
def _():
    def linea(P, c, g=.032):
        tubo([(x, 0, z) for x, z in P], g, luminoso(c, .9), suave=False)

    def d_vias():
        linea([(-.50, .12), (.50, .12)], '#ffe9c0')
        linea([(-.50, -.08), (.50, -.08)], '#ffb43c')
        linea([(-.20, .12), (.05, -.08)], '#ffe9c0')
        linea([(.05, -.08), (.28, -.24), (.50, -.24)], '#ff5a3a')
        for x, z, c in ((-.38, .12, '#3bd67f'), (.30, .12, '#3bd67f'), (-.34, -.08, '#ff5a3a'), (.44, -.24, '#ffb43c')):
            bola(.05, luminoso(c, 1.3), (x, -.01, z), (1, .5, 1), n=16)

    def d_barras():
        for i, (a, c) in enumerate(((.14, '#ffb43c'), (.24, '#ff5a3a'), (.19, '#ffe9c0'), (.32, '#3bd67f'))):
            placa(rect(.085, a, -.21 + i * .14, -.17 + a / 2), .03, luminoso(c, .9), b=.008, r=.01)

    def d_tren():
        picto_tren(.44, .03, luminoso('#ffe9c0', .8), luminoso('#1f3a63', .45), (0, 0, .01))
    with grupo(rot=(0, 0, 10)):
        c = esmalte(CREMA, rug=.35, capa=.5)
        # mesa en tres cuerpos
        for x, y, a in ((0, 0, 0), (-1.02, -.20, 24), (1.02, -.20, -24)):
            with grupo((x, y, 0), (0, 0, a)):
                caja((1.10 if a == 0 else 1.0, .62, .62), esmalte(CIRUELA, rug=.3), (0, .12, 0), b=.04, base=True)
                caja((.84, .05, .34), esmalte('#7a1c66'), (0, -.20, .30), b=.02)
                with grupo((0, -.06, .70), (16, 0, 0)):
                    caja((1.14 if a == 0 else 1.06, .78, .12), c, b=.045)
                    for i in range(6):
                        for j in range(2):
                            caja((.10, .10, .06), luminoso(('#3bd67f', '#ffb43c', '#ff5a3a')[(i * 2 + j + int(a)) % 3], .5) if (i + j) % 3 == 0 else esmalte(OSCURO), (-.33 + i * .132, -.20 + j * .14, .075), b=.02)
                    if a == 0:
                        cil(.03, .12, acero(), (.34, .18, .11), b=.005)
                        bola(.07, esmalte(ROJO), (.34, .18, .20), n=20)
        for x, y, a, d, w in ((0, .12, 0, d_vias, 1.22), (-1.06, -.08, 24, d_tren, .80), (1.06, -.08, -24, d_barras, .80)):
            with grupo((x, y, 1.22 if a else 1.27), (-6, 0, a)):
                cil(.05, .42, goma(), (0, .06, -.42), b=.01)
                pantalla(w, .74 if a else .84, d)
        with grupo((0, .30, 2.02), (-10, 0, 0)):
            pass


@icono('plano')
def _():
    az, l = mat('#3f78c4', rug=.55, capa=.1), mate('#eef4ff', ao=.2)
    with grupo(rot=(40, 0, 16)):
        # hoja extendida que se enrolla a la izquierda
        def f(u, v):
            x = -.92 + 1.95 * u
            return (x, (v - .5) * 1.5, .05 * max(0, (u - .8) / .2) ** 2 * 3)
        superficie(f, 30, 6, az, g=.045)
        z = .034
        for i in range(8):
            caja((.008, 1.44, .006), mate('#7ea9e0', ao=0), (-.70 + i * .22, 0, z), b=0)
        for i in range(6):
            caja((1.70, .008, .006), mate('#7ea9e0', ao=0), (.02, -.60 + i * .24, z), b=0)
        q = lambda P, w=.05, ce=False: placa(trazo(P, w, ce), .03, l, (0, 0, z + .005), b=.006, r=0, tumbada=True)
        # locomotora de perfil
        q([(-.55, -.18), (.62, -.18), (.62, .08), (.42, .36), (-.55, .36)], .055, True)
        q([(.20, .24), (.40, .24), (.50, .08), (.20, .08)], .04, True)
        q([(-.38, .24), (.02, .24), (.02, .08), (-.38, .08)], .04, True)
        for x in (-.35, -.05, .40):
            q(circulo(.095, x, -.28, 20), .045, True)
        q([(-.60, .55), (.66, .55)], .035)
        for x in (-.60, .66):
            q([(x, .48), (x, .62)], .035)
        q([(-.62, -.48), (.70, -.48)], .045)
        with grupo((-.98, 0, .17), (90, 0, 0)):
            E = [((.20 - .022 * a) * math.cos(a), (.20 - .022 * a) * math.sin(a)) for a in np.linspace(-PI / 2, 4 * PI, 70)]
            placa(trazo(E, .032, punta='plana'), 1.5, az, rot=(-90, 0, 0), b=.008, r=0)
            torno([(.205, -.75), (.205, .75)], az)
            for s in (-.35,):
                torno([(.20, -.10), (.235, -.10), (.235, .10), (.20, .10)], esmalte(ROJO), redondeo=.01)
        # lápiz
        with grupo((.52, -.86, .12), (0, 90, 24)):
            cil(.065, 1.0, esmalte(OCRE), b=.01, n=6)
            cil(.065, .2, mate('#f0d2a0'), (0, 0, -.60), r2=.065, b=.001, n=24)
            cil(.02, .2, mate('#f0d2a0'), (0, 0, -.60), r2=.065, b=.001, n=24)
            cil(.07, .12, esmalte(ROJO), (0, 0, .54), b=.02)


@icono('suelo')
def _():
    with grupo(rot=(0, 0, 12)):
        L = 1.9
        rnd = np.random.default_rng(1)
        ondas = lambda k: (lambda x, y: .07 * math.sin(x * 2.6 + k * 1.7) + .05 * math.cos(y * 2.9 + k) + .03 * math.sin(x * 5 + y * 3 + k))
        niveles = [(-.95, None, '#7c7486', '#655c70'), (-.48, ondas(1), '#c98d5c', '#b3774a'), (-.06, ondas(2.3), '#e8c48e', '#d3aa70'), (.34, ondas(4), '#8a4f3a', '#74402f'), (.72, ondas(5.2), '#86a64c', '#6b8a3c')]
        N = 26

        def capa(z0, f0, z1, f1, c, c2, e):
            g = np.linspace(-L / 2 * e, L / 2 * e, N + 1)
            V, F = [], []
            for z, f in ((z0, f0), (z1, f1)):
                for x in g:
                    for y in g:
                        V.append((x, y, z + (f(x, y) if f else 0)))
            k = N + 1
            M = k * k
            for i in range(N):
                for j in range(N):
                    a = i * k + j
                    F.append((a, a + 1, a + k + 1, a + k))
                    F.append((M + a, M + a + k, M + a + k + 1, M + a + 1))
            for i in range(N):
                F += [(i, M + i, M + i + 1, i + 1), (N * k + i, N * k + i + 1, M + N * k + i + 1, M + N * k + i), (i * k, (i + 1) * k, M + (i + 1) * k, M + i * k), (i * k + N, M + i * k + N, M + (i + 1) * k + N, (i + 1) * k + N)]
            o = malla(V, F, mate(c, grano=.5, tinte2=c2, escala=5, relieve=.35))
            T._soldar(o.data)
            T._bisel(o, .045, 4, 60)
        for i in range(4):
            z0, f0, _, _ = niveles[i]
            z1, f1, c, c2 = niveles[i + 1]
            capa(z0, f0, z1, f1, niveles[i][2] if i == 0 else niveles[i][2], niveles[i][3], 1 - .012 * (i % 2))
        capa(.34, ondas(4), .56, ondas(5.2), '#86a64c', '#6b8a3c', 1.03)
        q = L / 2
        for face in (0, 1):
            def sitio(u, v, za, zb):
                a = (u - .5) * L * .86
                return (a, -q, za + (zb - za) * v) if face == 0 else (q, a, za + (zb - za) * v)
            piedras(7, lambda u, v: sitio(u, v, -.82, -.60), (.07, .13), esmalte('#a79fb0', rug=.5), semilla=4 + face)
            piedras(9, lambda u, v: sitio(u, v, -.36, -.16), (.04, .07), mate('#f0d2a6'), semilla=8 + face)
            piedras(5, lambda u, v: sitio(u, v, .12, .26), (.045, .07), mate('#d9b48c'), semilla=14 + face)
        for x, y, e in ((-.50, .35, 1.25), (-.05, .55, .95), (-.62, -.25, .9)):
            with grupo((0, 0, .58)):
                abeto(x, y, e)
        # sonda de perforación
        with grupo((.42, -.25, .60)):
            caja((.34, .34, .10), esmalte(OCRE), b=.03, base=True)
            cil(.05, .70, acero(), (0, 0, .1), b=.01, base=True)
            caja((.20, .20, .16), esmalte(ROJO), (0, 0, .78), b=.04)


@icono('versus')
def _():
    with grupo(rot=(0, 0, 22)):
        for s, cr, ba, ra in ((1, CREMA, CIRUELA, ROJO), (-1, '#2f5f9e', '#1f3a63', OCRE)):
            with grupo((s * .16, -.0 if s > 0 else .0, 0), (0, 0, 90 * s), .86):
                morro_av(1.75, cr, ba, ra)
        with grupo((0, -.50, 1.38), (-4, 6, -4)):
            R = [(.22, 1.15), (-.66, -.14), (-.10, -.14), (-.32, -1.15), (.68, .26), (.10, .26), (.56, 1.15)]
            from shapely.geometry import Polygon
            g = Polygon(redondear(R, .07))
            with grupo(esc=.66):
                inflado(g, .20, luminoso('#ffbf3f', .35), b=.24)
                placa(poligono(g.buffer(.14, quad_segs=10)), .18, esmalte(CREMA), (0, .10, 0), b=.05, r=0)


# =================================================================== órdenes
def memoria():
    for l in open('/proc/meminfo'):
        if l.startswith('MemAvailable'):
            return int(l.split()[1]) / 1e6


def hoja(nombres, destino, salida, lado=150, mini=40, cols=10):
    """Hoja de contacto: grande sobre crema y ciruela, y a 40 px sobre ambos."""
    from PIL import Image, ImageDraw
    L = [n for n in nombres if os.path.exists(os.path.join(destino, n + '.webp'))]
    filas = math.ceil(len(L) / cols)
    w, h = lado, lado * 2 + mini + 16
    im = Image.new('RGB', (cols * w, filas * h), '#fbf4e6')
    d = ImageDraw.Draw(im)
    for i, n in enumerate(L):
        x, y = (i % cols) * w, (i // cols) * h
        d.rectangle([x, y + lado, x + w, y + 2 * lado - 1], fill='#5b064b')
        d.rectangle([x + w // 2, y + 2 * lado, x + w, y + 2 * lado + mini - 1], fill='#35062c')
        a = Image.open(os.path.join(destino, n + '.webp')).convert('RGBA')
        g, p = a.resize((lado, lado), Image.LANCZOS), a.resize((mini, mini), Image.LANCZOS)
        im.paste(g, (x, y), g)
        im.paste(g, (x, y + lado), g)
        for xx in (x + w // 4 - mini // 2, x + 3 * w // 4 - mini // 2):
            im.paste(p, (xx, y + 2 * lado), p)
        d.text((x + 3, y + 2 * lado + mini + 2), n, fill='#35062c')
    im.save(salida)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('nombres', nargs='*')
    ap.add_argument('--destino', default=os.path.join(RAIZ, 'dist/red/media/objetos'))
    ap.add_argument('--temporal', default=os.environ.get('TMPDIR', '/tmp'))
    ap.add_argument('--hilos', type=int, default=2)
    ap.add_argument('--muestras', type=int, default=32)
    ap.add_argument('--resolucion', type=int, default=400)
    ap.add_argument('--hoja')
    ap.add_argument('--cols', type=int, default=10)
    ap.add_argument('--lado', type=int, default=150)
    a = ap.parse_args()
    malos = [n for n in a.nombres if n not in ICONOS]
    if malos:
        sys.exit('No existen: ' + ', '.join(malos))
    nombres = a.nombres or list(ICONOS)
    if a.hoja:
        return hoja(nombres, a.destino, a.hoja, a.lado, cols=a.cols)
    os.makedirs(a.destino, exist_ok=True)
    for n in nombres:
        while memoria() < 3:
            time.sleep(10)
        t = time.time()
        e = limpiar(a.muestras, a.resolucion, a.hilos)
        try:
            ICONOS[n]()
            encuadrar()
            png = os.path.join(a.temporal, 'icono3d-%d.png' % os.getpid())
            e.render.filepath = png
            bpy.ops.render.render(write_still=True)
            f = os.path.join(a.destino, n + '.webp')
            revelar(png, f)
            os.remove(png)
            print('ICONO %s %.1f s %.1f KB' % (n, time.time() - t, os.path.getsize(f) / 1024), flush=True)
        except Exception as x:
            import traceback
            traceback.print_exc()
            print('FALLO', n, x, flush=True)


if __name__ == '__main__':
    main()
