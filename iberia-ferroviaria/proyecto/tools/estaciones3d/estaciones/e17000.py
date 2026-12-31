"""Madrid Chamartín-Clara Campoamor.

Se modela el estado de 2026: las bóvedas de cañón de 1975 (Alonso, Corrales y Molezún), restauradas; la bóveda de
vidrio de la plaza (2025); el pasillo común de 225 × 18 m con techo de lamas; el vestíbulo de alta velocidad, y la pasarela
acristalada de Cercanías.

Fuentes de las medidas
  [IC]  R. López Astorga, «Estación de Chamartín», Informes de la Construcción (CSIC): cotas +6,58 y +13,05 sobre andén,
        vigas pareadas cada 4,20 m separadas 11,20 m, luz de 20 m entre soportes, bóvedas de cañón de 11,20 m de luz libre.
  [ORT] Ortofoto PNOA (IGN), girada al marco del plano: posición, ancho y largo de cada bóveda.
  [ADIF] Notas de prensa de 10-12-2025 y 1-6-2026: bóveda de vidrio de 34 × 36 × 8,5 m, 253 nudos y 698 barras; pasillo de
        18 × 225 m; altura libre máxima de 9,43 m; pasarelas de 40 × 10 m; frente de entrada de 33,6 m.
  [F01] Fotografía frontal de octubre de 2026 (Commons, «…train station.01»): alturas por proporción.
"""
import math
import os
import sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from taller_est import *
import ferroviaria as F
import viajeros as J
from shapely.geometry import box
from shapely.ops import unary_union

SOLO = set(filter(None, os.environ.get('SOLO', '').split(',')))      # para vistas rápidas: SOLO=bovedas,plaza
E = estacion('17000')
E.singular = True
F.materiales()
J.materiales()
material_propio('banda-ave', 'podotactil', color=(.21, .22, .23), media=(.17, .18, .19))
material_propio('granito-miel', 'granito', color=(1.34, 1.24, 1.02), losa=[.9, .45], junta=.004, rug=[.24,.46])
material_propio('chapa-marquesina', 'zinc', color=(.94, .94, .89), losa=[.116, 5.2],
                junta=.009, rejunte=[.08, .08, .08], rug=[.28, .54], metal=.52)


A = [a['x'] for a in E.andenes]                                      # ejes de andén, de la vía 1 a la 25
CER, AVE = A[:7], A[7:]                                              # Cercanías y media distancia | alta velocidad
Y1 = E.y('P1')
YD = Y1 + 6.47                                                       # plaza superior: 13,05 − 6,58 sobre el vestíbulo [IC]
YB = Y1 + 10.3                                                       # arranque de las bóvedas [F01]
ZS, ZN = -278.2, -192.0                                              # fachadas sur y norte del vestíbulo (plano)
XO, XE = 114.0, -117.6                                               # extremos oeste y este
ZPI = -260.2                                                         # borde norte del pasillo común: 18 m [ADIF]
BOV = [(91.8, 6.1, -314.0), (76.45, 6.1, -274.3), (60.9, 6.1, -372.0), (44.6, 6.1, -274.3), (26.4, 9.8, -274.3), (7.9, 6.1, -274.3),
       (-8.3, 6.1, -274.3), (-23.5, 6.1, -274.3), (-38.8, 6.1, -274.3), (-76.0, 4.0, -275.0)]     # eje, radio, testero sur
ZBN = -229.2                                                         # testero norte de todas las bóvedas [ORT]


def toca(n):
    return not SOLO or n in SOLO


# ---------------------------------------------------------------- materiales propios
ROJO = (.375, .066, .046)
material_propio('chapa-roja', 'acero-pintado', color=ROJO, rug=[.42, .6], metal=0, macro=.12, pisado=.12)
material_propio('acero-rojo', 'acero-pintado', color=(.30, .036, .03), rug=[.3, .46], metal=0, macro=.08)
material_propio('rojo-portal', 'pintura', color=(.27, .016, .02), rug=[.28, .4])
material_propio('chapa-crema', 'acero-pintado', color=(.56, .49, .34), rug=[.5, .7], metal=0, macro=.14)
material_propio('blanco-acero', 'pintura', color=(.76, .77, .77), rug=[.28, .42], macro=.03)
material_propio('panel-blanco', 'pintura', color=(.74, .745, .74), rug=[.26, .4], losa=[1.5, 6.0], junta=.012, rejunte=[.25, .25, .25], tono_losa=.02, macro=.03)
material_propio('panel-fachada', 'pintura', color=(.60, .60, .59), rug=[.34, .48], losa=[3.0, 1.62], junta=.01, rejunte=[.28, .28, .28], tono_losa=.025, macro=.05)
material_propio('lamas-techo', 'madera', color=(.86, .72, .56), macro=.06)
material_propio('bandeja-gris', 'techo-bandeja', color=(.43, .44, .45), rug=[.2, .34], metal=.35, losa=[3.0, .5], junta=.012, rejunte=[.10, .10, .10], tono_losa=.05)
material_propio('bandeja-oro', 'techo-bandeja', color=(.62, .40, .11), rug=[.2, .34], metal=.8, losa=[3.0, .75], junta=.012, rejunte=[.12, .08, .03], tono_losa=.05)
material_propio('terrazo-pasillo', 'terrazo', color=(.92, .92, .93), losa=[1.2, .6], junta=.004, rug=[.08, .24], tono_losa=.035)
material_propio('terrazo-ave', 'terrazo', color=(.90, .82, .78), losa=[.9, .6], junta=.004, rug=[.07, .22], tono_losa=.05)
material_propio('piedra-pasarela', 'granito-pulido', color=(1.72, 1.70, 1.66), losa=[1.2, .6], junta=.004, rug=[.26, .46], tono_losa=.03)
material_propio('suelo-rojo', 'hormigon', color=(.60, .245, .21), losa=[4.2, 4.2], junta=.008, rejunte=[.09, .05, .045], rug=[.2, .5], relieve=.35, macro=.22)
material_propio('suelo-cercanias', 'granito', color=(.86, .84, .80), losa=[.6, .4], junta=.004, tono_losa=.06)
material_propio('banda-oscura', 'granito-gris-oscuro', color=(.24, .24, .25), losa=[.3, .3], rug=[.4, .6])
material_propio('hormigon-pintado', 'hormigon-liso', color=(1.34, 1.33, 1.30), relieve=.6, macro=.12)
material_propio('hormigon-viejo', 'hormigon-liso', color=(.66, .63, .58), relieve=1, macro=.26)
material_propio('galvanizado', 'zinc', color=(.52, .55, .57), rug=[.28, .5], metal=.8, losa=[1.2, 2.4], junta=.006, rejunte=[.16, .16, .16], tono_losa=.09)
material_propio('vidrio-ahumado', 'vidrio', color=(.42, .46, .47), opacidad=.42, transmite=.36, rug=[.03, .1], media=[.08, .09, .09])
material_propio('vidrio-azulado', 'vidrio', color=(.50, .62, .80), opacidad=.26, transmite=.46, media=[.10, .13, .17])
material_propio('vidrio-verde', 'vidrio', color=(.62, .76, .74), opacidad=.18, transmite=.6, media=[.08, .10, .10])
material_propio('pavimento-claro', 'granito', color=(.78, .735, .678), losa=[.4, .2], traba=.5, junta=.006)
material_propio('pavimento-oscuro', 'granito', color=(.302, .300, .295), losa=[.4, .2], traba=.5, junta=.006)
material_propio('garbancillo', 'hormigon', color=(.82, .80, .74), losa=[.6, .6], junta=.012, tono_losa=.09, relieve=1, macro=.16)
material_propio('grava-roja', 'balasto', color=(.92, .50, .40), lado=[.9, .9])
material_propio('lampara-calida', 'lampara', color=(1, .90, .76), brillo=16)
material_propio('lampara-fria', 'lampara', color=(1, .98, .95), brillo=16)
material_propio('letra-blanca', 'pintura', color=(.86, .86, .85), rug=[.3, .45])
material_propio('cesped-pista', 'pintura', color=(.045, .20, .05), rug=[.8, .95], metal=0)
CARP = (.28, .29, .30)                                               # carpintería gris oscuro


# ---------------------------------------------------------------- utilidades
def polar(xc, r, a):
    """a: 0 = clave, +90 = lado +x, en grados; arranque en YB."""
    a = math.radians(a)
    return xc + r * math.sin(a), YB + r * math.cos(a)


def anillo(m, xc, puntos, n, a0=-90, a1=90, suave=True):
    """Superficie de revolución parcial alrededor del eje de la bóveda: puntos [(r, z)…]."""
    ang = np.linspace(a0, a1, n + 1)
    for (r0, z0), (r1, z1) in zip(puntos[:-1], puntos[1:]):
        for p, q in zip(ang[:-1], ang[1:]):
            c = [(*polar(xc, r0, p), z0), (*polar(xc, r0, q), z0), (*polar(xc, r1, q), z1), (*polar(xc, r1, p), z1)]
            L = max(r0, r1)
            d = math.hypot(r1 - r0, z1 - z0)
            m.cara(c, uv=[(math.radians(p) * L, 0), (math.radians(q) * L, 0), (math.radians(q) * L, d), (math.radians(p) * L, d)], suave=1 if suave else 0)
    return m


def tubo4(m, p, q, r, n=4):
    """Barra fina de n caras, suavizada."""
    barra(m, p, q, [[(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n)) for i in range(n)]])


def bola(m, c, r, n=6):
    m.torno([(0, -r), (r * .8, -r * .6), (r, 0), (r * .8, r * .6), (0, r)], c[0], c[2], n, y=c[1])


# ---------------------------------------------------------------- 1 · bóvedas de 1975
def malla_espacial(xc, R, z0, n_z, dz):
    """Malla espacial de tubo y nudo esférico entre la chapa y la hoja de vidrio."""
    ro, ri = R - 1.12, R - 1.98
    n = 12 if R > 8 else (8 if R > 5 else 6)
    m = Malla('acero-rojo')
    ao = np.linspace(-90, 90, n + 1)
    ai = (ao[:-1] + ao[1:]) / 2
    sg = lambda t: 1 if t < z0 else 1
    zs = [z0 + dz * i for i in range(n_z + 1)]
    Po = [[(*polar(xc, ro, a), z) for a in ao] for z in zs]
    Pi = [[(*polar(xc, ri, a), z + dz / 2) for a in ai] for z in zs[:-1]]
    for i in range(n_z + 1):
        for j in range(n):
            tubo4(m, Po[i][j], Po[i][j + 1], .032)
        for j in range(n + 1):
            if i < n_z:
                tubo4(m, Po[i][j], Po[i + 1][j], .032)
            bola(m, Po[i][j], .075, 5)
    for i in range(n_z):
        for j in range(n):
            if j < n - 1:
                tubo4(m, Pi[i][j], Pi[i][j + 1], .032)
            if i < n_z - 1:
                tubo4(m, Pi[i][j], Pi[i + 1][j], .032)
            for a, b in ((i, j), (i + 1, j), (i, j + 1), (i + 1, j + 1)):
                tubo4(m, Pi[i][j], Po[a][b], .024)
            bola(m, Pi[i][j], .085, 5)
    return m


def testero(xc, R, zf, s, completo=True):
    """Testero de una bóveda: zf = plano del borde; s=+1 si el interior va hacia +z (testero sur), −1 si hacia −z."""
    n = 40 if R > 8 else 28
    with capa(nivel='P1', parte='cover', luz=3):
        m = Malla('chapa-roja')
        # canto: pletina curva de 36 cm con vuelta
        P = [(R + .05, zf + s * .42), (R + .05, zf - s * .04), (R - .02, zf - s * .08), (R - .30, zf - s * .08), (R - .34, zf - s * .02), (R - .34, zf + s * .10)]
        anillo(m, xc, P if s > 0 else P[::-1], n)
        m.objeto('canto de bóveda')
        # intradós abocinado con nervios radiales de verdad
        m = Malla('chapa-roja')
        nr = int(math.pi * R / .16)
        a = np.linspace(-90, 90, nr * 2 + 1)
        z0, z1, r0, r1 = zf + s * .10, zf + s * 1.45, R - .34, R - 1.06
        for i in range(nr * 2):
            h = .035 if i % 2 else 0.
            g = .035 if (i + 1) % 2 else 0.
            k = (a[i + 1] - a[i]) * .30
            c = [(*polar(xc, r0 - h, a[i] + k), z0), (*polar(xc, r0 - h, a[i + 1] - k), z0), (*polar(xc, r1 - h, a[i + 1] - k), z1), (*polar(xc, r1 - h, a[i] + k), z1)]
            m.cara(c[::-1] if s > 0 else c)
            if i < nr * 2 - 1:
                c = [(*polar(xc, r0 - h, a[i + 1] - k), z0), (*polar(xc, r0 - g, a[i + 1] + k), z0), (*polar(xc, r1 - g, a[i + 1] + k), z1), (*polar(xc, r1 - h, a[i + 1] - k), z1)]
                m.cara(c[::-1] if s > 0 else c)
        m.objeto('intradós nervado', luz=0)
        if completo:
            malla_espacial(xc, R, (zf + .7) if s > 0 else (zf - .7 - 1.62 * 2), 2, 1.62).objeto('malla espacial', luz=0)
        # hoja de vidrio retranqueada
        zg = zf + s * 3.9
        rg, ro = R - 1.90, R - 1.10
        m, v, w = Malla('acero-rojo'), Malla('vidrio-ahumado'), Malla('panel-triangulo')
        anillo(m, xc, [(rg - .06, zg - .09), (rg - .06, zg + .09), (rg + .06, zg + .09), (rg + .06, zg - .09), (rg - .06, zg - .09)][::1], n)
        anillo(m, xc, [(ro - .06, zg - .09), (ro - .06, zg + .09), (ro + .06, zg + .09), (ro + .06, zg - .09), (ro - .06, zg - .09)], n)
        nt = 16 if R > 8 else 10                                       # triángulos entre la hoja y la chapa
        at = np.linspace(-90, 90, nt + 1)
        for i in range(nt):
            p, q, mm = at[i], at[i + 1], (at[i] + at[i + 1]) / 2
            for x, y in (((ro, p), (rg, mm)), ((rg, mm), (ro, q))):
                barra(m, (*polar(xc, *x), zg), (*polar(xc, *y), zg), 'caja60x60')
            w.cara([(*polar(xc, ro, p), zg), (*polar(xc, rg, mm), zg), (*polar(xc, ro, q), zg)][::-1])
            if i < nt - 1:
                w.cara([(*polar(xc, rg, mm), zg), (*polar(xc, ro, q), zg), (*polar(xc, rg, at[i + 1] + (at[1] - at[0]) / 2), zg)])
        # montantes verticales y travesaños
        paso = .80
        k = int(2 * rg / paso)
        xs = [xc + (i - k / 2) * 2 * rg / k for i in range(k + 1)]
        alto = lambda x: YB + math.sqrt(max(0, rg * rg - (x - xc) ** 2))
        for x in xs[1:-1]:
            m.caja(x - .03, x + .03, YB, alto(x), zg - .08, zg + .08, 0, '-y +y')
        filas = [YB + .05] + [YB + h for h in np.arange(2.05, rg - .5, 2.05)]
        for y in filas:
            h = math.sqrt(max(0, rg * rg - (y - YB) ** 2))
            m.caja(xc - h, xc + h, y - .03, y + .03, zg - .06, zg + .06, 0, '-x +x')
        aa = np.linspace(-90, 90, 41)
        v._plana(np.array([polar(xc, rg - .02, q) for q in aa[::-1]]), [], lambda p: (p[0], p[1], zg))
        m.objeto('carpintería de testero', luz=0)
        v.objeto('vidrio de testero')
        w.objeto('triángulos de testero', luz=0)
        # practicables blancos de la clave
        if R > 8:
            m = Malla('blanco-acero')
            for i in range(-3, 3):
                x0 = xc + i * .8 + .05
                y0, y1 = YB + rg - 1.95, YB + rg - .75
                q = [(x0, y0), (x0 + .7, y0), (x0 + .7, y1), (x0, y1)]
                m._plana(np.array(q), [np.array([(x0 + .06, y0 + .06), (x0 + .06, y1 - .06), (x0 + .64, y1 - .06), (x0 + .64, y0 + .06)])],
                         lambda p: (p[0], p[1], zg - s * .10), haz=s < 0)
            m.objeto('practicables', luz=0)


def bovedas():
    material_propio('panel-triangulo', 'policarbonato', color=(.42, .44, .45), opacidad=.72, transmite=.3, media=[.24, .25, .26])
    for xc, R, zs in BOV:
        L = ZBN - zs
        with capa(nivel='P1', parte='cover', luz=3), marco(xc, (zs + ZBN) / 2, 0, 0):
            boveda(2 * (R - 1.06), L - 2.7, R - 1.06, YB, .10, n=40 if R > 8 else 28, tramos=max(2, int(L / 14)), dentro_mat='chapa-crema', fuera_mat='chapa-crema',
                   nombre='chapa interior')
            m = Malla('chapa-roja')
            p = [(R * math.sin(math.radians(a)), YB + R * math.cos(math.radians(a))) for a in np.linspace(90, -90, 57 if R > 8 else 37)]
            zz = np.linspace(-L / 2 + .3, L / 2 - .3, max(3, int(L / 14)))
            m.extruir(p, [(0, 0, z) for z in zz], abierto=True)
            # juntas alzadas de la chapa, a lo largo del eje, cada 2,1 m, y fajas transversales de solape
            for a in np.linspace(-84, 84, 17 if R > 8 else 11):
                x, y = R * math.sin(math.radians(a)), YB + R * math.cos(math.radians(a))
                up = (math.sin(math.radians(a)), math.cos(math.radians(a)), 0)
                m.extruir([(-.02, -.005), (.02, -.005), (.012, .035), (-.012, .035)], [(x, y, -L / 2 + .4), (x, y, L / 2 - .4)], up)
            m.objeto('cubierta de bóveda')
            # muros de arranque y peto
            for s in (-1, 1):
                m = Malla('chapa-roja')
                m.caja(s * R - .14, s * R + .14, YB - .55, YB + .04, -L / 2 + .2, L / 2 - .2, .02)
                m.objeto('imposta')
        testero(xc, R, zs, 1)
        testero(xc, R, ZBN, -1, completo=False)
        # planta alta bajo la bóveda: hoja de fachada con carpintería blanca y faja
        for zg, s in ((zs + 3.9, 1), (ZBN - 3.9, -1)):
            r = R - .5
            a, b = ((xc - r, zg), (xc + r, zg)) if s < 0 else ((xc + r, zg), (xc - r, zg))
            a, b = b, a
            with capa(nivel='P1', parte='cover'):
                muro_cortina(a if s < 0 else b, b if s < 0 else a, YD, YB - 1.25, modulo=1.9, alturas=[2.1], material='aluminio', tinte=(1.05, 1.05, 1.05), vidrio='vidrio-ahumado', nombre='planta alta', luz=0)
                m = Malla('panel-fachada')
                m.caja(xc - r, xc + r, YB - 1.25, YB + .02, zg - .15, zg + .15, .012)
                m.caja(xc - r - .5, xc + r + .5, YB - .10, YB + .02, zg - s * 1.1, zg + s * .15, .012)
                m.objeto('faja')
    # pilas de arranque entre bóvedas y cubiertas planas con lucernarios de pavés
    bordes = [(x + R, x - R) for x, R, _ in BOV]
    with capa(nivel='P1', parte='cover'):
        tramos = [(105.3, bordes[0][0])] + [(bordes[i][1], bordes[i + 1][0]) for i in range(len(BOV) - 1)] + [(bordes[-1][1], -82.)]
        sitios = []
        for x0, x1 in tramos:
            if x0 - x1 < .3:
                continue
            cx, w = (x0 + x1) / 2, x0 - x1
            forjado(rect(cx, (-273.6 + ZBN) / 2, w, ZBN + 273.6), YB - .25, .30, suelo='grava-roja' if w < 20 else 'garbancillo', bajo='hormigon-liso', nombre='cubierta plana', luz=2)
            for z in (-272.6, ZBN - .8):
                m = Malla('ladrillo')
                m.caja(cx - w / 2 - .4, cx + w / 2 + .4, YD, YB - .1, z - .55, z + .55, .01)
                m.objeto('pila de ladrillo', tinte=(1.05, .86, .80))
            if 2.4 < w < 6:
                sitios += [(cx, YB - .25, z) for z in np.arange(-261.4, -238, 3.45)]
        with capa(luz=0):
            pz = lucernario(2.5, 2.7, 0, 12, modulo=1.35, zocalo=.45, carpinteria='aluminio', tinte=(1.3, 1.3, 1.3), vidrio='vidrio-ahumado', base='blanco-acero', nombre='lucernario pavés')
            repetir(pz, sitios, 'lucernario pavés')
        # las dos pistas verdes de la azotea, entre la novena y la última bóveda
        m = Malla('cesped-pista')
        for z in (-261., -241.5):
            m.tapa(rect(-55.8, z, 10.2, 18.2), YB - .24)
        m.objeto('pistas', luz=1)


# ---------------------------------------------------------------- 2 · bóveda de vidrio de la plaza
XV, ZV0, ZV1 = 19.6, -314.2, -278.2                                    # 34 m de luz, 36 m de largo [ADIF]


def boveda_vidrio():
    R = (17. ** 2 + 8.5 ** 2) / (2 * 8.5)
    t0 = math.asin(17. / R)
    cy = YB + 8.5 - R
    # Las fotos de montaje muestran los arcos por parejas y los dos bordes
    # de doble cordón. Se reconstruye una trama con la luz, flecha, nudos y
    # barras publicados por Adif. La posición de cada unión es interpretada.
    N, M = 14, 14
    pt = lambda i, j, d=0.: (XV + (R + d) * math.sin(-t0 + 2 * t0 * (j + (.5 if i % 2 else 0)) / M), cy + (R + d) * math.cos(-t0 + 2 * t0 * (j + (.5 if i % 2 else 0)) / M),
                             ZV0 + (ZV1 - ZV0) * i / N)
    fila = lambda i: [pt(i, j) for j in range(M + 1 if i % 2 == 0 else M)]
    F = [fila(i) for i in range(N + 1)]
    base = lambda i, s: (XV + s * 17., YB, ZV0 + (ZV1 - ZV0) * i / N)
    B = set()
    T = []
    for i in range(N + 1):
        f = F[i] if i % 2 == 0 else [base(i, -1)] + F[i] + [base(i, 1)]
        B |= {(p, q) for p, q in zip(f[:-1], f[1:])}
        if i < N:
            g = F[i + 1]
            if i % 2 == 0:
                for j in range(M):
                    T.append((F[i][j], F[i][j + 1], g[j], 1))
                    B |= {(F[i][j], g[j]), (F[i][j + 1], g[j])}
                    if j < M - 1:
                        T.append((g[j], F[i][j + 1], g[j + 1], 0))
                T += [(F[i][0], g[0], base(i + 1, -1), 0), (F[i][M], base(i + 1, 1), g[M - 1], 0)]
            else:
                for j in range(M):
                    T.append((g[j], F[i][j], g[j + 1], 1))
                    B |= {(F[i][j], g[j]), (F[i][j], g[j + 1])}
                    if j < M - 1:
                        T.append((F[i][j], F[i][j + 1], g[j + 1], 0))
                T += [(base(i, -1), F[i][0], g[0], 0), (base(i, 1), g[M], F[i][M - 1], 0)]
    # Durmientes longitudinales sobre apoyos. Los semimódulos alternan
    # el desfase del vidrio a ambos lados de la bóveda.
    for i in range(N):
        for signo in (-1, 1):
            p = base(i, signo) if i%2 else F[i][0 if signo<0 else -1]
            q = F[i+1][0 if signo<0 else -1] if i%2 else base(i+1, signo)
            B.add((p,q))
    # Dos celosías de remate acortan el arco inferior junto a las pilas.
    # Hay una crujía adicional en el frente del edificio. Es una restitución
    # a partir de la foto, no el despiece de fabricación.
    for i, enlaces in ((0, list(range(2, 13))), (N, [*range(1,7), *range(8,14)])):
        z = ZV0 + (ZV1-ZV0)*i/N
        ri = R-2.28
        inf = []
        for j,k in zip(enlaces,enlaces[1:]):
            t = -t0 + t0*(j+k)/M
            p = (XV+ri*math.sin(t), cy+ri*math.cos(t), z)
            inf.append(p)
            B.add((p,F[i][j]))
            B.add((p,F[i][k]))
        B.update(zip(inf[:-1],inf[1:]))
    c0 = np.array([XV, cy])
    m = Malla('blanco-acero')
    for p, q in sorted(B):
        mid = (np.add(p, q) / 2)[:2] - c0
        up = (*(mid / np.linalg.norm(mid)), 0)
        barra(m, p, q, 'caja70x140', up)
    nud = {p for b in B for p in b}
    assert len(nud) == 253 and len(B) == 698
    n1 = Malla('blanco-acero')
    for p in sorted(nud):
        d = np.array([p[0] - XV, p[1] - cy, 0])
        d /= np.linalg.norm(d)
        a = np.array(p)
        n1.extruir([(.085 * math.cos(t), .085 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 9)[:-1]], [tuple(a - d * .10), tuple(a + d * .085)], (0, 0, 1))
    g = Malla('vidrio')
    for a, b, c, k in T:
        g.mat = 'vidrio' if k else 'vidrio-azulado'
        q = [tuple(np.array(p) + .085 * np.array([p[0] - XV, p[1] - cy, 0]) / R) for p in (a, b, c)]
        n = np.cross(np.subtract(q[1], q[0]), np.subtract(q[2], q[0]))
        g.cara(q if n[1] > 0 else q[::-1])
    with capa(nivel='P1', parte='cover', luz=0):
        m.objeto('barras de la bóveda de vidrio')
        n1.objeto('nudos de la bóveda de vidrio')
        g.objeto('vidrios de la bóveda')
        # apoyos laterales sobre peto de hormigón
        for s in (-1, 1):
            x = XV + s * 17.
            m = Malla('hormigon-pintado')
            m.caja(x - .22, x + .22, YD, YB - .20, ZV0, ZV1, .015, '-y')
            m.objeto('peto de apoyo', luz=3)
            m = Malla('blanco-acero')
            m.caja(x - .10, x + .10, YB - .20, YB - .02, ZV0, ZV1, .006)
            for i in range(0, N + 1, 2):
                z = ZV0 + (ZV1 - ZV0) * i / N
                m.caja(x - .16, x + .16, YB - .22, YB + .05, z - .16, z + .16, .006)
            m.objeto('durmiente')
    return len(nud), len(B)


# ---------------------------------------------------------------- 3 · plaza, plaza superior y fachada sur
def letrero(texto, x, y, z, alto, grueso=.10, mat='letra-blanca', giro=180, ancho=None):
    """Letras corpóreas mirando a −z (giro 180). x = borde izquierdo visto de frente."""
    import bpy
    cu = bpy.data.curves.new('letra', 'FONT')
    for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSansNarrow-Bold.ttf'):
        if os.path.exists(f):
            cu.font = bpy.data.fonts.load(f)
    cu.body, cu.size, cu.extrude, cu.resolution_u = texto, alto / .73, grueso / 2, 3
    cu.bevel_depth = 0
    o = bpy.data.objects.new('letra', cu)
    bpy.context.scene.collection.objects.link(o)
    dg = bpy.context.evaluated_depsgraph_get()
    me = o.evaluated_get(dg).to_mesh()
    V = np.array([v.co[:] for v in me.vertices])
    F = [tuple(p.vertices) for p in me.polygons]
    o.evaluated_get(dg).to_mesh_clear()
    bpy.data.objects.remove(o)
    w = V[:, 0].max() - V[:, 0].min()
    k = (ancho / w) if ancho else 1.
    m = Malla(mat)
    m.V = [((v[0] - V[:, 0].min()) * k, v[1], v[2]) for v in V]
    for f in F:
        m._f(f)
    with marco(x, z, giro, y):
        m.objeto('letrero ' + texto[:12], luz=0)
    return w * k


def plaza():
    zf = ZS                                                            # plano de fachada
    xo, xe = 33.7, 5.5                                                 # bordes del hueco de la plaza superior (OSM)
    # --- suelo de la plaza: bandas de granito claras y oscuras paralelas a la fachada
    with capa(nivel='P1', parte='base', luz=4):
        solado(rect((44. - 8.) / 2, -281.6, 52, 6.8), Y1, material='pavimento-oscuro', nombre='acera de entrada')
        z = -285.0
        m = Malla('pavimento-claro')
        i = 0
        while z > -318.:
            w = .62 if i % 2 else .78
            m.mat = 'pavimento-claro' if i % 2 else 'pavimento-oscuro'
            m.tapa(rect(18., z - w / 2, 52, w), Y1)
            z -= w
            i += 1
        m.objeto('bandas de granito')
        solado([(44, z), (44, -345), (-8, -345), (-8, z)], Y1, material='asfalto', nombre='calzada', luz=2)
        solado([(100, ZS), (100, -345), (44, -345), (44, ZS)], Y1, material='asfalto', nombre='calzada bajo la plaza', luz=1)
        solado([(-8, ZS), (-8, -345), (-50, -345), (-50, ZS)], Y1, material='asfalto', nombre='calzada bajo la plaza', luz=1)
        solado([(-50, ZS), (-50, -345), (XE, -345), (XE, ZS)], Y1, material='garbancillo', nombre='plaza este', luz=2)
        forjado([(100, ZS), (100, -345), (XE, -345), (XE, ZS)], Y1 - .02, .5, bajo='hormigon-viejo', nombre='losa de la plaza', luz=1)
        # bolardos y franja podotáctil del paso
        b = torno([(.055, 0), (.055, .82), (.06, .83), (.06, .90), (.045, .93), (0, .94)], n=12, material='acero-inox', luz=0, nombre='bolardo')
        repetir(b, [(31.5 - i * 1.75, Y1, -285.6 - i * .5) for i in range(7)] + [(8.2 + i * .1, Y1, -286. - i * 2.6) for i in range(6)], 'bolardo')
    # --- plaza superior, con su hueco
    hueco = [(xe, ZV1 + .4), (xe, ZV0 + 2.1), (xo, ZV0 + 2.1), (xo, ZV1 + .4)]
    hueco2 = [(21., -333.), (21., -366.), (46.8, -366.), (46.8, -333.)]
    huecos = [hueco, hueco2]
    escalas_plaza = [(36.10, -288.6), (3.10, -290.6)]
    for x, zc in escalas_plaza:
        huecos.append(rect(x, zc-8., 2.92, 8.82))
    with capa(nivel='P1', parte='cover', luz=2):
        c = [(105.3, ZS + .4), (105.3, -372.), (-17.6, -372.), (-17.6, -336.), (-50.4, -336.), (-50.4, ZS + .4)]
        forjado(c, YD, .45, huecos, suelo='garbancillo', bajo='panel-fachada', nombre='plaza superior')
        forjado([(105.3, -273.6), (105.3, ZS + .4), (XE, ZS + .4), (XE, -273.6)], YD, .30, suelo='garbancillo', bajo='hormigon-liso', nombre='azotea de fachada')
        # vigas y petos de borde del hueco, blancos, de 2 m [F01]
        m = Malla('hormigon-pintado')
        for x, s in ((xo, 1), (xe, -1)):
            m.caja(x, x + s * .35, YD - 1.98, YD + .03, ZV0 + 2.1, ZS + .05, .012)
            for za, zb in ((ZV0 + 2.1, -306.0), (-289.3, ZS + .05)):
                m.caja(x + s * .35, x + s * 3.2, YD - 1.98, YD - 1.70, za, zb, .012)
        m.caja(xe - .35, xo + .35, YD - 1.4, YD + .03, ZV0 + 1.75, ZV0 + 2.1, .012)
        m.objeto('borde de la plaza superior', luz=4)
        for x, s in ((xo, 1), (xe, -1)):
            barandilla_vidrio([(x + s * .18, YD + .03, ZV0 + 2.1), (x + s * .18, YD + .03, ZS + .3)], 1.10, 2.0, luz=0, nombre='baranda plaza')
        barandilla_vidrio([(xe - .1, YD + .03, ZS + .35), (xo + .1, YD + .03, ZS + .35)], 1.10, 2.0, luz=0, nombre='baranda plaza')
        barandilla_vidrio([(xe, YD + .03, ZV0 + 1.95), (xo, YD + .03, ZV0 + 1.95)], 1.10, 2.0, luz=0, nombre='baranda plaza')
        # jardineras de ladrillo alrededor del segundo hueco
        m = Malla('ladrillo')
        q = [(20.6, -332.6), (20.6, -366.4), (47.2, -366.4), (47.2, -332.6)]
        m.prisma(q, YD, YD + .95, [hueco2], .01, '-y')
        m.objeto('jardineras')
        for x, zc in escalas_plaza:
            barandilla_vidrio([(x-1.49, YD+.015, zc-12.40), (x-1.49, YD+.015, zc-3.54),
                               (x+1.49, YD+.015, zc-3.54), (x+1.49, YD+.015, zc-12.40)],
                              1.08, 1.67, nombre='peto de escalera de la plaza', luz=0)
        # focos bajo la losa
        for x in (xo + 1.6, xe - 1.6):
            for z in (-308., -286., -280.):
                luz_foco(x, YD - 2.05, z, 2600, (1, .78, .5), angulo=110, radio=.16)
                caja(x, YD - 2.06, z, .34, .06, .34, material='lampara-calida', luz=0, nombre='plafón')
    # soportes de la plaza superior: retícula de 20 m, pareados a 4,20 m [IC]
    with capa(nivel='P1', parte='base', material='hormigon-pintado', luz=3):
        for z in (-297., -317., -337.):
            for x in [q for a in A[:10] for q in (a - 2.1, a + 2.1)]:
                if xe - .5 < x < xo + .5 and z > -332 or x > 104:
                    continue
                if abs(x-34.) < 2.4 and z == -297.:
                    continue
                if -17.6 > x and z < -336:
                    continue
                if 20.6 < x < 47.2 and z < -332.6:
                    continue
                pilar(x, z, Y1, YD - .45, (.62, .85), nombre='pilar plaza')
    with capa(nivel='P1', parte='services', luz=0):
        m = Malla('pintura-vial')
        for x in np.arange(-.50, 39.5, 1.18):
            m.caja(x, x+.61, Y1+.002, Y1+.004, -338.4, -320.3, 0, '-y')
        for x0,x1 in ((-42.,-5.), (44.,92.)):
            for x in np.arange(x0, x1-2., 4.):
                m.caja(x, x+2.08, Y1+.002, Y1+.004, -333.6, -333.45, 0, '-y')
        m.objeto('paso y pintura vial de la plaza')
        for x,z in ((25.7,-293.14),(16.89,-296.6),(10.6,-292.3)):
            objeto('bolardo','P1',x,Y1,z)
        J.panel('P1', 32.94, YD-1.53, -293.41, 7.6, -90, techo=YD-.09)
        J.placa('Alta velocidad     14 a 25    →', 5.13, Y1+2.63, -278.91, 4.3, .46, 180,
                'antracita', 'tipografia')
        J.placa('←     Cercanías     1 a 13', 34.15, Y1+2.63, -278.91, 4.3, .46, 180,
                'antracita', 'tipografia')
    # --- fachada sur, tramo de la plaza [F01]
    px0, px1 = 36.5, 2.9                                               # 33,6 m de frente
    with capa(nivel='P1', parte='cover'):
        m = Malla('panel-fachada')                                     # gran faja blanca de 3,2 a 6,5 m con canto inferior curvo
        cur = [(0, YD + .02), (0, YD + .30), (.35, YD + .30), (.55, YD + .12)]
        perf = [(.55, YD + .22), (.55, Y1 + 3.75), (.52, Y1 + 3.52), (.40, Y1 + 3.34), (.22, Y1 + 3.24), (0, Y1 + 3.22), (0, YD + .22)]
        m.extruir(perf, [(px0 + 1.2, 0, zf + .3), (px1 - 1.2, 0, zf + .3)][::-1])
        m.objeto('faja del letrero', luz=5)
        # portal rojo: dintel y jambas, 70 cm de canto
        m = Malla('rojo-portal')
        z0, z1 = zf - .62, zf + .35
        m.caja(px1, px0, Y1 + 2.52, Y1 + 3.22, z0, z1, .012)
        for x in (px0 - .55, px1):
            m.caja(x, x + .55, Y1, Y1 + 2.52, z0, z1, .012, '-y')
        m.objeto('portal rojo')
        w = letrero('MADRID CHAMARTÍN CLARA CAMPOAMOR', 32.2, YD - 2.15, zf - .339, 1.21, .128, ancho=26.3)
        pictograma(33.75, YD - 2.35, zf - .31)
        logo(5.25, YD - 2.05, zf - .30)
    with capa(nivel='P1', parte='cover'):
        # frente acristalado: puertas correderas de vidrio con perfil oscuro
        pu = [(4.0 + i * 6.55, 3.0, 2.3) for i in range(5)]
        muro_cortina((px1 + .55, zf), (px0 - .55, zf), Y1, Y1 + 2.52, modulo=1.62, alturas=[2.3], montante=(.06, .12), travesano=(.05, .08), tinte=CARP,
                     puertas=[(s, 3.0, 2.3) for s, _, _ in pu], nombre='frente de entrada', luz=0)
        for s, w, h in pu:
            puerta_corredera(px1 + .55 + s, zf, w, h)
    # caja blanca del reloj, en voladizo sobre la pila entre las dos bóvedas
    with capa(nivel='P1', parte='cover', luz=5):
        x, y0, y1, z0, z1 = 15.6, Y1 + 8.45, Y1 + 10.1, -277.6, -272.9
        m = Malla('blanco-acero')
        m.caja(x - 2.65, x + 2.65, y0, y1, z0, z1, .02)
        for i in range(1, 9):                                          # lamas horizontales de la chapa
            y = y0 + (y1 - y0) * i / 9
            m.caja(x - 2.655, x + 2.655, y - .008, y + .008, z0 - .008, z1 - .1, 0)
        m.objeto('caja del reloj')
        m = Malla('hormigon-pintado')
        for s in (-1, 1):
            m.caja(x + s * 1.35 - .35, x + s * 1.35 + .35, YD, y0, -275.4, -273.6, .015)
        m.objeto('pilas del reloj')
        m = Malla('negro')
        yc, zc = (y0 + y1) / 2, z0 - .012
        for h in range(12):
            a = math.radians(h * 30)
            c, s_ = math.sin(a), math.cos(a)
            if h % 3 == 0:
                for u in ((.44, .66) if h % 6 == 0 else (.60, 2.1),):
                    r = np.array([[u[0], -.028], [u[1], -.028], [u[1], .028], [u[0], .028]])
                    q = [(x - (p[0] * c + p[1] * s_), yc + p[0] * s_ - p[1] * c, zc) for p in r]
                    m.cara(q)
                    m.cara(q[::-1])
            else:
                m.caja(x - .56 * c - .03, x - .56 * c + .03, yc + .56 * s_ - .03, yc + .56 * s_ + .03, zc - .003, zc + .01, 0)
        m.objeto('horas del reloj', luz=0)
        i = movil('reloj', 'P1', x, yc, zc-.03, 180, diametro=1.3, montado=True)
        for k, L, e in (('hora', .38, .035), ('minuto', .54, .024)):
            m = Malla('negro')
            z = zc-(.031 if k == 'minuto' else .026)
            m.cara([(x-e, yc-.11, z), (x-e*.71, yc+L, z),
                    (x+e*.71, yc+L, z), (x+e, yc-.11, z)])
            for o in m.objeto('agujas del reloj', luz=0, movil=i):
                o['pieza'] = 'aguja-'+k
    # escaleras de la plaza a la planta superior, con peto macizo blanco, bajo los dos bordes
    for x, zc, gi in ((36.1, -288.6, 180), (3.1, -290.6, 180)):
        with capa(nivel='P1', parte='base', luz=3):
            escalera(x, zc, Y1, Y1 + 3.4, 2.6, gi, largo=6.6, barandilla=None, zanca='hormigon-pintado')
            escalera(x, zc - 9.4, Y1 + 3.4, YD, 2.6, gi, largo=6.0, barandilla=None, zanca='hormigon-pintado')
            caja(x, Y1 + 3.1, zc - 4.95, 2.6, .3, 3.4, material='hormigon-pintado', nombre='meseta')
            for s in (-1, 1):
                barandilla_vidrio([(x + s * 1.22, Y1 + .2, zc + 3.3), (x + s * 1.22, Y1 + 3.4, zc - 3.3), (x + s * 1.22, Y1 + 3.4, zc - 6.4), (x + s * 1.22, YD, zc - 12.4)], 1.0, 1.5, luz=0, nombre='baranda escalera')


def puerta_corredera(xc, z, w, h, giro=0):
    """Dos hojas automáticas; las anima el navegador."""
    with marco(xc, z, giro, Y1):
        i = movil('puerta', 'P1', 0, 0, 0, 0, ancho=w, alto=h, hojas=2)
        for s, n in ((-1, 'hoja-izq'), (1, 'hoja-der')):
            m = Malla('aluminio')
            x0, x1 = (-w / 2, 0) if s < 0 else (0, w / 2)
            for a, b, c, d in ((x0, x0 + .06, .01, h), (x1 - .06, x1, .01, h), (x0, x1, .01, .11), (x0, x1, h - .08, h)):
                m.caja(a, b, c, d, .03, .07, .004)
            m.mat = 'vidrio'
            m.cara([(x0, .1, .05), (x1, .1, .05), (x1, h - .06, .05), (x0, h - .06, .05)])
            g = m.objeto('hoja de puerta', luz=0, movil=i)
            for o in g:
                o['pieza'] = n
                if o['material'] == 'aluminio':
                    o['tinte'] = list(CARP)
                    from taller_est import _pinta
                    _pinta(o, 'aluminio', CARP)


def pictograma(x, y, z):
    """Frente de tren negro con faros, a la izquierda del rótulo."""
    m = Malla('negro')
    c = redondea([(-.42, 0), (.42, 0), (.42, 1.25), (-.42, 1.25)], .22, 5)
    m.extruir(c, [(x, y, z - .04), (x, y, z + .02)])
    m.mat = 'letra-blanca'
    m.extruir(redondea([(-.30, .62), (.30, .62), (.30, 1.0), (-.30, 1.0)], .07, 3), [(x, y, z - .055), (x, y, z - .03)])
    for s in (-1, 1):
        m.extruir([(s * .2 + .07 * math.cos(t), .32 + .07 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 13)[:-1]], [(x, y, z - .055), (x, y, z - .03)])
    m.objeto('pictograma', luz=0)


def logo(x, y, z):
    material_propio('verde-corporativo', 'pintura', color=(.004, .16, .075), rug=[.3, .45])
    m = Malla('verde-corporativo')
    for c in ([(0, 0), (.42, .95), (.52, .30), (.30, 0)], [(.50, .92), (.98, .06), (.62, .06), (.58, .45)]):
        m.extruir([(-p[0], p[1]) for p in c], [(x, y, z - .05), (x, y, z + .02)])
    m.objeto('emblema', luz=0)
    letrero('adif', x - 1.15, y + .06, z - .01, .62, .10, 'negro', ancho=2.0)



# ---------------------------------------------------------------- 3 · vía y andenes
def marquesinas():
    """Pilares granate con transición curva y chapa de greca. Cada vano es una instancia.

    La longitud de cada serie es la de la marquesina correspondiente de la planta, y el
    ancho libre se adapta a sus bordes. Se suprimen pilas dentro de los huecos peatonales.
    """
    pozos = unary_union([F.rec(a, .34) for a in E.elementos if a['kind'] in ('stairs', 'lift', 'escalator')])
    modulos, pilas, evitar = [], [], []
    y = E.y('P0')
    for c in E.cubiertas:
        if c['level'] != 'P0':
            continue
        x, a, b, ancho = c['x'], c['z']-c['d']/2, c['z']+c['d']/2, c['w']
        n = max(1, round((b-a)/8.4))
        for j in range(n):
            z = a+(j+.5)*(b-a)/n
            sitio = (x, y, z, 0, (ancho/8, 1., (b-a)/n/8.4))
            modulos.append(sitio)
            if not pozos.intersects(box(x-.3, z-.3, x+.3, z+.3)):
                pilas.append(sitio)
                evitar.append(box(x-.33, z-.33, x+.33, z+.33))
            if j%12 == 2:
                luz_panel(x, 4.77, z, ancho*.51, 4.2, lm=21500, nivel='P0')
    # Alma de canto variable entre dos platabandas. El encuentro con el fuste
    # sigue el radio visible en las fotografías de los andenes de ancho ibérico.
    with capa(nivel='P0', parte='base', luz=0):
        m = Malla('acero-rojo')
        arco = [(.134+.94*(1-math.cos(a)), 3.76+.94*math.sin(a))
                for a in np.linspace(0, math.pi/2, 8)]
        lado = [(.134, .09)] + arco + [(3.94, 4.97), (3.94, 5.14)]
        perfil_ = lado + [(-x, h) for x, h in lado[::-1]]
        m.extruir(perfil_, [(0., 0., -.036), (0., 0., .036)])
        for s in (-1, 1):
            m.extruir([(-.105, -.018), (.105, -.018), (.105, .018), (-.105, .018)],
                      [(s*x, h, 0) for x, h in lado[:-1]], arriba=(0, 0, 1))
        m.caja(-3.96, 3.96, 5.14, 5.174, -.145, .145, 0, '+y')
        m.caja(-.24, .24, .07, .165, -.255, .255)
        m.mat = 'hormigon-viejo'
        m.caja(-.285, .285, .0, .08, -.3, .3, 0, '-y')
        m.mat = 'acero-inox'
        for s in (-1, 1):
            m.caja(s*.145, s*.151, .151, .472, -.11, .11, 0, '-y')
            m.caja(s*.178-.03, s*.178+.03, .165, .205, -.18, -.12, 0, '-y')
            m.caja(s*.178-.03, s*.178+.03, .165, .205, .12, .18, 0, '-y')
        repetir(m.objeto('soporte curvo de marquesina'), pilas)
    with capa(nivel='P0', parte='cover', luz=0):
        m = Malla('chapa-marquesina')
        m.caja(-4., 4., 5.32, 5.39, -4.2, 4.2, 0, '-z +z')
        # La chapa se lee en relieve por debajo, interrumpida en cada correa.
        for x in np.arange(-3.86, 3.96, .24):
            m.caja(x-.038,x+.038,5.284,5.321,-4.2,4.2,0,'-z +z +y')
        m.mat = 'aluminio'
        for x in (-3.95, -2.44, -1.2, 0., 1.2, 2.44, 3.95):
            m.caja(x-.058, x+.058, 5.169, 5.321, -4.2, 4.2, 0, '-z +z +y')
        for s in (-1, 1):
            m.caja(s*3.99, s*4.054, 5.135, 5.418, -4.2, 4.2, 0, '-z +z')
        m.mat = 'acero-rojo'
        m.caja(-.12, .12, 4.94, 5.139, -4.2, 4.2, 0, '-z +z +y')
        m.mat = 'lampara-fria'
        for x in (-1.22, 1.22):
            m.caja(x-.093, x+.093, 5.118, 5.17, 1.21, 3.04, 0, '+y')
        repetir(m.objeto('chapa nervada y luminarias de andén', uv_giro=90), modulos)
    return evitar


def playa_vias():
    F.patio('P0', 'hormigon-viejo')
    F.via('P0', placa=lambda t: int(t['n']) > 13, suelo='hormigon-viejo', simple=True)
    F.andenes('P0', 'suelo-cercanias', 'piedra-pasarela', .862, acepta=lambda a: a['x'] in CER,
              linea='banda-oscura')
    F.andenes('P0', 'suelo-rojo', 'piedra-pasarela', .875, acepta=lambda a: a['x'] in AVE,
              tactil='banda-ave', linea='tipo-blanco' if 'tipo-blanco' in E.materiales else 'tipografia')
    F.guardas('P0')
    pilares = marquesinas()
    postes = F.catenaria('P0', paso=42., alto=5.64, origen=-10.3, simple=True, huecos=pilares)
    F.mobiliario('P0', postes, evitar=[*pilares, box(-113., -242., -7., -178.)], maximos=4, bancos=3, brazo=3.93)
    # Casetas ligeras y señalización del área pública de andenes.
    with capa(nivel='P0', parte='services', luz=0):
        m = Malla('antracita')
        for a in E.andenes:
            x = a['x']
            z = -172. if x in CER else -185.
            if x in AVE:
                # Cabina ligera de apoyo al viajero, con carpinterías blancas.
                with marco(x, z):
                    m0 = Malla('panel-blanco')
                    m0.caja(-1.18, 1.18, 0, 1.02, -.9, .9, .016, '-y')
                    m0.caja(-1.18, 1.18, 2.27, 2.41, -.9, .9, .016)
                    for s in (-1, 1):
                        for t in (-1, 1):
                            m0.caja(s*1.18, s*1.096, 1.02, 2.27, t*.9, t*.83)
                    m0.mat = 'vidrio-ahumado'
                    m0.caja(-1.14, 1.14, 1.02, 2.27, -.86, .86, 0, '-y +y')
                    m0.mat = 'aluminio'
                    for s in (-1,1):
                        m0.caja(s*1.14,s*1.20,1.02,2.27,-.031,.031)
                        m0.caja(-.034,.034,1.02,2.27,s*.88,s*.93)
                    m0.objeto('punto de atención de andén')
            for n in a['tracks']:
                s = 1 if E.vias[str(n)]['x'] > x else -1
                # Un juego de reloj y monitor en cada cabeza de andén.
                v = -179.9 if x in AVE else -171.14
                cab = x+s*min(1.38,a['w']*.21)
                objeto('monitor-colgado','P0',cab,3.985,v,0.,uso='anden',via=str(n))
                objeto('reloj-doble','P0',cab,5.29,v,0.)
                m.caja(cab-.047,cab+.047,3.93,5.278,v-.049,v+.051)
                u = x+s*(a['w']/2-.32)
                # Rejilla lineal en el borde y perfil bruñido en la cara del andén.
                z0, z1 = a['z']-a['d']/2, a['z']+a['d']/2
                m.caja(u-.04, u+.04, .003, .008, z0, z1, 0, '-y -z +z')
                u = x+s*(a['w']/2-.11)
                m.caja(u-.018, u+.018, -.413, -.344, z0, z1, 0, '-z +z')
        m.objeto('drenaje y perfil de borde')
        # Pequeñas marcas de color en la bota del andén y ranuras de drenaje.
        m = Malla('antracita')
        for j,a in enumerate(E.andenes):
            x = a['x']
            for n in a['tracks']:
                s = 1 if E.vias[str(n)]['x'] > x else -1
                u = x + s*(a['w']/2+.014)
                for k,v in enumerate(np.arange(a['z']-a['d']/2+3.,a['z']+a['d']/2,12.)):
                    m.mat = 'indicador-via' if k%2 else 'banda-ambar'
                    m.caja(u-.007,u+.007,-.131,-.011,v-.11,v+.11)
                    m.mat = 'antracita'
                    m.caja(u-.012,u+.012,-.477,-.29,v+1.32,v+1.59)
                    m.caja(u-.018,u+.018,-.452,-.412,v+1.29,v+1.63)
        m.objeto('señales de color en los cantos de andén')


def bajo_plaza():
    """Vigas pareadas de 4,20 m entre ejes y pórticos cada 20 m en la obra de 1975.
    Las pilas se interrumpen en el gálibo de los accesos del plano de viajeros."""
    pozos = unary_union([F.rec(a, .25) for a in E.elementos if a['kind'] in ('stairs','lift','escalator')])
    with capa(nivel='P0', parte='base', luz=1):
        m = Malla('hormigon-pintado')
        l = Malla('lampara-fria')
        for a in E.andenes:
            u = a['x']
            corto = u in CER
            z0 = -337. if corto else -325.
            for x in (u-2.1, u+2.1):
                for z in np.arange(z0, -194, 20.):
                    if z > -230 and not corto:
                        continue
                    if pozos.intersects(box(x-.42, z-.58, x+.42, z+.58)):
                        continue
                    m.caja(x-.315, x+.315, -1.05, 6.09, z-.441, z+.441, .028, '-y +y')
                    m.caja(x-.432, x+.432, 5.88, 6.23, z-.61, z+.61, .016, '+y')
                b = -216.2 if corto else -233.
                m.caja(x-.315, x+.315, 5.99, 6.46, -342.2, b, 0, '+y')
                for z in np.arange(b-2.8, -327., -8.4):
                    l.caja(x-.061, x+.061, 5.90, 5.982, z-1.6, z+1.6, 0, '+y')
            for z in (-258., -209. if corto else -238.):
                luz_panel(u, 5.74, z, a['w']*.73, 8., lm=22600)
        m.objeto('pilas pareadas del tablero')
        l.objeto('regletas de iluminación bajo el tablero', luz=0)
        # Nervios del techo. Los tramos posteriores sobre las rampas y ascensores
        # quedan retranqueados respecto al borde de cada hueco.
        m = Malla('hormigon-viejo')
        m.caja(-117.4, 102., 6.19, 6.43, -.17, .17, 0, '+y')
        repetir(m.objeto('nervio de hormigón'), [(0, 0, z) for z in np.arange(-341., -234., 2.10)])
        m = Malla('hormigon-viejo')
        for u in CER:
            for s in (-1, 1):
                x = u+s*2.39
                m.caja(x-.183, x+.183, 6.08, 6.405, -235., -192.2, 0, '+y')

        m.objeto('nervios de las pasarelas')
        # Área de recogida de viajeros al pie de la ampliación.
        T = Malla('asfalto')
        T.tapa(rect(-130., -219., 30., 96.), -.014)
        T.objeto('dársena de taxis')
        m = Malla('pintura-vial')
        for z in np.arange(-247., -179., 5.6):
            m.caja(-139., -133.6, .001, .007, z-.042, z+.042, 0, '-y')
        m.objeto('marcas de parada')
        for z in (-230., -219., -208., -197., -186.):
            objeto('bolardo', 'P0', -121., 0., z)


# ---------------------------------------------------------------- 4 · vestíbulo subterráneo
def galeria_metro():
    y, techo = E.y('N1'), -1.10
    esc = [f for f in E.elementos if f.get('to') == 'P0']
    hs = [F.rec(h) for h in E.vestibulos if h['level'] == 'N1']
    hs.extend(F.rec(f, .28) for f in esc)
    # Los dos corredores se ensanchan ante las desembocaduras de las escaleras.
    hs.extend([box(-16.5, -105.5, 120.5, -88.6), box(-121.5, -119., -16.12, -101.5)])
    # Tramos en L que se ven en las vías peatonales OSM 1454914753 y
    # 714623608. El paso nuevo tiene 9 m de ancho [ADIF]. El acceso al
    # vestíbulo de Metro se prolonga hasta el cambio de dirección real.
    hs.extend([box(-116.7, -125.9, -15.7, -116.9),
               box(-121.2, -143.4, -112.2, -121.4),
               box(-125.5, -147.9, -112.2, -138.9),
               box(-20.2, -121.4, -11.2, -104.6),
               box(110.8, -172.8, 119.8, -151.51),
               box(115.3, -173.6, 123.3, -163.81)])
    g = unary_union(hs)
    vacio = F.pasos('P0', .025)
    with capa(nivel='N1', parte='base', luz=3):
        F.pavimento(g, y, 'granito-miel', 'vestíbulo inferior', 4)
        F.pavimento(g.difference(vacio), techo, 'bandeja-gris', 'techo de la galería', 2, False)
        muro = Malla('panel-blanco')
        for c, huecos in F.partes(g):
            for (x0, z0), (x1, z1) in zip(c, c[1:]+c[:1]):
                if abs(x0+125.5) < .02 and abs(x1-x0) < .02:
                    continue
                if min(z0, z1) < -173.59 and abs(z1-z0) < .02:
                    continue
                muro.cara([(x0, y, z0), (x1, y, z1), (x1, techo, z1), (x0, techo, z0)])
                muro.mat = 'banda-oscura'
                barra(muro, (x0, y+.14, z0), (x1, y+.14, z1), 'pletina70x280')
                muro.mat = 'panel-blanco'
        muro.objeto('paredes moduladas de la galería')
        cintas = Malla('banda-oscura')
        luz = Malla('lampara-fria')
        for x0, x1, z in ((-12.6, 119.5, -103.4), (-123., -16., -117.)):
            for s in (-1, 1):
                q = z+s*.88
                cintas.caja(x0, x1, y+.001, y+.004, q-.12, q+.12, 0, '-y')
                luz.caja(x0, x1, techo-.087, techo-.033, q-.064, q+.064, 0, '+y')
            for x in np.arange(x0+5., x1-.5, 12.):
                luz_panel(x, techo-.095, z, 7., 2.5, lm=17300, color=(.96, .98, 1.))
        for x in (108.5, 119.5):
            luz.caja(x-.071,x+.071, techo-.079, techo-.051, -157., -104., 0, '+y')
        for z in (-112., -125., -141., -153.):
            luz_panel(113., techo-.1, z, 6., 6., lm=19500)
        for xa,xb,za,zb in ((-125.4,-116.7,-143.51,-143.19),(-116.86,-116.54,-143.19,-121.37),
                            (-116.86,-15.60,-121.39,-121.07),(-15.92,-15.60,-121.07,-104.5),
                            (113.76,114.21,-168.3,-158.26),(114.21,122.99,-168.3,-167.87)):
            cintas.caja(xa,xb,y+.001,y+.004,za,zb,0,'-y')
        for z in (-129.8,-141.4):
            luz_panel(-116.7,techo-.09,z,4.3,8.,lm=12400)
        luz_panel(115.64,techo-.08,-165.69,5.,9.1,lm=16200)
        cintas.objeto('guías oscuras de suelo')
        luz.objeto('líneas de luz del paso inferior', luz=0)
        # Camisas cilíndricas de acero con los anillos rojos de orientación.
        m = Malla('acero-inox')
        m.torno([(.425, 0), (.425, .18), (.378, .22), (.378, techo-y)], n=20)
        m.mat = 'coral'
        for h in (1.10, 1.22):
            m.torno([(.382, h), (.382, h+.062)], n=20)
        sitios = [((a+b)/2, y, -96. if a in CER else -108.)
                  for a,b in zip(A,A[1:]) if (a in CER)==(b in CER)]
        sitios.extend([(x,y,z) for x in (106.6,120.8) for z in (-148.,-130.)])
        repetir(m.objeto('pilares de la conexión del Metro', luz=0), sitios)
    with capa(nivel='N1', parte='services', luz=0):
        for x, z in ((-95.,-117.), (-39.,-117.), (16.1,-103.), (70.,-103.)):
            J.placa('Metro    1   10      →', x, y+2.44, z, 3.6, .56, -90,
                    'senaletica', techo=techo, doble=True)
        J.panel('N1', 123.12, techo-.31, -126.7, 8., -90, reloj=True, suelo=y)
        J.placa('MADRID-CHAMARTÍN    •    CLARA CAMPOAMOR',
                113., y+2.54, -122.3, 13.42, .65, 180, 'panel-blanco', 'antracita', techo=techo)
        J.placa('Madrid-Chamartín-Clara Campoamor     |     Vestíbulo central     |     Vías   1 a 13',
                113.8, y+2.63, -146.15, 11.9, .54, 180, 'antracita', 'tipografia', techo=techo)
        J.placa('Salida exterior', -123., y+2.5, -112., 5.42, .5, 90, techo=techo)
        J.placa('Salida    →', -116.7,y+2.47,-141.73,3.54,.56,0,techo=techo)
        J.locales('N1', [('Café', 'cafe', 123.35, -136., 7.62, 3.78, -90)], h=3.35)
        for x, z in ((75., -90.), (43.,-90.), (-56.,-102.4)):
            objeto('banco-vestibulo', 'N1', x, y, z, 180)
            objeto('papelera', 'N1', x+1.54, y, z)


        # Frente opal de las escaleras. El rótulo perpendicular permite
        # identificar la pareja de vías desde los dos sentidos del pasillo.
        for f in esc:
            u, v = f['x'], f['z']-f['d']/2-.26
            a = next(a for a in E.andenes if abs(a['x']-u) < .03)
            n = '   '.join(map(str, a['tracks']))
            m = Malla('panel-blanco')
            for signo in (-1, 1):
                j = u+signo*2.35
                m.caja(j-.49, j+.49, y+.68, techo, v-.16, v+1.6, .024, '-y +y')
                m.mat = 'acero-inox'
                m.caja(j-.495, j+.495, y, y+.68, v-.165, v+1.6, .021, '-y +y')
                m.mat = 'panel-blanco'
                J.placa(str(a['tracks'][0 if signo==1 else -1]), j, y+2.12,
                        v-.214, .51, .38, 180)
            m.caja(u-1.92, u+1.92, y+3.09, techo, v-.08, v+.5, 0, '+y')
            m.mat = 'acero-inox'
            m.caja(u-.04, u+.04, y+3.01, techo, v-1.24, v-.1)
            m.objeto('arranque de los corredores al andén')
            J.placa(n, u, y+2.53, v-.15, 3.72, .57, 180, 'opalo', 'antracita')
            J.placa(n, u, y+2.54, v-.88, 1.32, .55, 90, 'opalo', 'antracita', doble=True)
            if u in CER[::2]+AVE[1::2]:
                objeto('reloj-doble', 'N1', u, techo-.11, v-2.85, 90)
        # Vestíbulo de enlace con el Metro. Las bandas de orientación y los
        # hombros blancos delimitan la salida visible en la fotografía pública.
        m = Malla('panel-blanco')
        for a,b in ((104.62,107.86),(119.74,123.48)):
            m.caja(a,b,y,techo,-146.09,-145.39,.011,'-y +y')
            m.mat='senaletica'
            m.caja(a,b,y+2.63,y+3.174,-146.151,-146.081,0,'+z')
            m.mat='banda-oscura'
            m.caja(a,b,y,y+.256,-146.16,-146.081,0,'-y +z')
            m.mat='panel-blanco'
        m.caja(107.84,119.76,y+3.14,techo,-146.08,-145.41,.006,'+y')
        m.mat='acero-inox'
        m.caja(112.92,113.06,y,y+2.66,-146.13,-145.94,.014,'-y')
        m.mat='banda-oscura'
        m.caja(113.76,114.21,y+.004,y+.007,-158.26,-119.1,0,'-y')
        m.caja(104.7,113.76,y+.004,y+.007,-151.4,-151.14,0,'-y')
        m.caja(108.98,109.26,y+.004,y+.007,-158.26,-151.4,0,'-y')
        m.caja(104.7,113.76,y+.004,y+.007,-124.4,-124.14,0,'-y')
        m.objeto('hombros del paso y guías táctiles')
        # Bastidores iluminados en la articulación de ambos corredores [Adif 2025].
        m = Malla('opalo')
        m.caja(-.165, .165, 0, 3.67, -2.57, -1.88, 0, '-y +y')
        m.caja(-.165, .165, 0, 3.67, 1.88, 2.57, 0, '-y +y')
        m.caja(-.165, .165, 3.10, 3.68, -1.88, 1.88)
        m.mat = 'aluminio'
        for z in (-2.58, -1.89, 1.89, 2.58):
            m.caja(-.182, .182, 0, 3.70, z-.026, z+.026)
        for v in (3.10, 3.68):
            m.caja(-.177, .177, v-.025, v+.025, -2.58, 2.58)
        repetir(m.objeto('pórticos de luz del vestíbulo central'),
                [(x, y, -103.5) for x in (4., 7.6, 11.2)])
        m = Malla('panel-blanco')
        m.caja(-.09, .09, techo-.31, techo-.019, -105.48, -89., 0, '+y')
        repetir(m.objeto('costillas de techo del vestíbulo central'),
                [(x, 0., 0.) for x in np.arange(2.2, 102., 2.35)])

# ---------------------------------------------------------------- 5 · tablero de viajeros
SEPARACION, XOESTE = -7.3, 127.
ZDEDO = ZN-40.                            # 40 × 10 m [ADIF]
YVIAJE = Y1+9.43
YCIELO = Y1+4.81
XP0, XP1 = -114., 111.                    # 225 × 18 m [ADIF]


def planta_superior():
    """Plataforma común. Los huecos se deducen de la ficha y en los testeros de
    alta velocidad el tablero se interrumpe al arrancar las rampas descendentes."""
    g = unary_union([box(XE, ZS, XOESTE, ZDEDO), box(SEPARACION, ZDEDO, XOESTE, ZN)] +
                    [box(u-5., ZDEDO, u+5., -226.98) for u in AVE])
    g = g.difference(F.pasos('P1', .045))
    # Escalera fija complementaria junto a cada pareja de rampas.
    g = g.difference(unary_union([box(u+2.196, -228.85, u+3.455, -226.90) for u in AVE]))
    bandas = unary_union([box(XP0, -269.40, XP1, -269.00)] +
                         [box(x-.2, ZS, x+.2, -260.2) for x in (-81.2, 20.5, 85.)] +
                         [box(64.8, -260.2, 65.2, -220.4), box(-16.2, -269.2, -15.8, -250.)])
    with capa(nivel='P1', parte='base', luz=3):
        F.losa(g, Y1, .563, 'hormigon-pintado', None, 'hormigon-pintado',
               'tablero continuo del vestíbulo', 2)
        zonas = [
            (bandas, 'banda-oscura', 'pavimento de orientación'),
            (box(XP0, ZS, XP1, ZPI), 'terrazo-pasillo', 'vestíbulo común de 225 metros'),
            (box(XE, ZS, SEPARACION, ZN), 'terrazo-ave', 'sala de embarque'),
            (box(SEPARACION, -217., XOESTE, ZN), 'piedra-pasarela', 'pasarela acristalada')
        ]
        for zona, mat, nombre in zonas:
            F.pavimento(g.intersection(zona), Y1, mat, nombre, 4)
            g = g.difference(zona)
        F.pavimento(g, Y1, 'suelo-cercanias', 'vestíbulo de Cercanías', 4)
        # Ensanche de la vía de taxis y acceso lateral, en continuidad con la plaza.
        F.losa(box(100., -323., 131.8, ZS), Y1, .49, sup='pavimento-oscuro',
               inf='hormigon-viejo', nombre='acera en la plaza lateral', luz=1)
        F.losa(box(127., ZS, 131.8, -196.), Y1, .49, sup='pavimento-claro',
               inf='hormigon-viejo', nombre='acera lateral', luz=1)
        m = Malla('hormigon-pintado')
        for x in (113.65, 126.):
            for z in np.arange(-312., -195., 18.):
                m.caja(x-.36, x+.36, -1.02, 6.55, z-.47, z+.47, .017, '-y +y')
        m.objeto('pilas de la acera')
        barandilla_vidrio([(131.6, Y1, -311.), (131.6, Y1, -196.1), (127., Y1, -196.1)],
                         1.16, 2.44, nombre='peto de la acera', luz=0)
        barandilla_vidrio([(-117.4, Y1, -344.3), (-117.4, Y1, -278.3)],
                         1.16, 2.44, nombre='baranda al este', luz=0)
    # Los antepechos de las rampas mecánicas son los de la propia cinta.
    # En Cercanías la planta sí continúa más allá de los huecos.
    with capa(nivel='P1', parte='base', luz=0):
        m = Malla('acero-inox')
        for x in CER:
            for t in (-1, 1):
                u = x+t*2.114
                m.caja(u-.066, u+.066, Y1-.08, Y1+.156, -210.0, -193.81, .009)
                m.mat = 'vidrio-verde'
                m.cara([(u, Y1+.11, -210.), (u, Y1+.11, -193.88),
                        (u, Y1+1.094, -193.88), (u, Y1+1.094, -210.)])
                m.mat = 'acero-inox'
                barra(m, (u, Y1+1.10, -210.), (u, Y1+1.10, -193.86), 'tubo66:8', tapas=True)
                for z in np.linspace(-209.9,-193.91,9):
                    m.caja(u-.023, u+.023, Y1+.15, Y1+1.09, z-.026, z+.026)
            m.caja(x-2.14, x+2.14, Y1-.08, Y1+.156, -193.93, -193.8)
            m.mat = 'vidrio-verde'
            m.cara([(x-2.12, Y1+.11, -193.88), (x+2.12, Y1+.11, -193.88),
                    (x+2.12, Y1+1.09, -193.88), (x-2.12, Y1+1.09, -193.88)])
            m.mat = 'acero-inox'
            barra(m, (x-2.11, Y1+1.10, -193.88), (x+2.11, Y1+1.10, -193.88), 'tubo66:8')
        m.objeto('antepechos de vidrio sobre las escaleras de Cercanías')


def fingers():
    """Seis marquesinas suspendidas de 40 × 10 m.

    La cabeza de la rampa y el ascensor conservan su posición de juego. En
    sección se ajustan el tramo mecánico y las mesetas al desnivel de 7 m.
    El vuelo de cubierta se prolonga hasta la marquesina metálica del andén.
    """
    sitios = [(x, 0., 0.) for x in AVE]
    def altura(z):
        return 11.02 - (z-ZDEDO)*.130
    with capa(nivel='P1', parte='cover', luz=0):
        m = Malla('blanco-acero')
        for s in (-1, 1):
            # La banda central alterna opacos y paños traslúcidos longitudinales.
            for x0, x1, mat in ((0., 1.48, 'panel-blanco'), (1.48, 3.75, 'policarbonato'),
                                (3.75, 4.93, 'panel-blanco')):
                m.mat = mat
                p = sorted((s*x0, s*x1))
                for dy in (0., -.072):
                    f = [(p[0], altura(ZDEDO)+dy, ZDEDO), (p[0], altura(ZN)+dy, ZN),
                         (p[1], altura(ZN)+dy, ZN), (p[1], altura(ZDEDO)+dy, ZDEDO)]
                    m.cara(f if not dy else f[::-1])
            m.mat = 'blanco-acero'
            for u, ancho in ((1.48, .09), (3.74, .11), (4.91, .18)):
                p = (s*u, altura(ZDEDO)-.13, ZDEDO)
                q = (s*u, altura(ZN)-.13, ZN)
                barra(m, p, q, 'caja'+str(round(ancho*1000))+'x320', tapas=True)
            barra(m, (s*4.961, altura(ZDEDO)-.112, ZDEDO), (s*4.961, altura(ZN)-.112, ZN),
                  'pletina65x530', tapas=True)
            for i, z in enumerate(np.linspace(ZDEDO, ZN, 17)):
                y = altura(z)
                m.caja(s*.005, s*4.86, y-.285, y-.074, z-.058, z+.058, 0, '+y')
                if i%2 == 0:
                    m.mat = 'lampara-fria'
                    m.caja(s*.37, s*3.47, y-.354, y-.283, z-.078, z+.078, 0, '+y')
                    m.mat = 'blanco-acero'
            for z in np.arange(-227., -194., 5.):
                y = altura(z)
                # Montantes sobre los largueros de la rampa. Los siguientes
                # pórticos apoyan en el andén, tras el desembarco mecánico.
                x = s*(2.08 if z < -210. else 1.34)
                h = 6.67-(z+227.)*7./16. if z < -212. else 0.
                barra(m, (x, max(h, .035), z), (x, y-.234, z), 'caja155x155')
                barra(m, (x, y-.94, z), (x+s*.91, y-.247, z), 'caja112x90')
                barra(m, (x, y-.94, z), (x-s*.64, y-.247, z), 'caja112x90')
                if z > -212.:
                    m.caja(x-.153, x+.153, 0., .18, z-.14, z+.14, .008, '-y')
            barra(m, (s*1.35, .43, -197.1), (s*1.35, altura(-204.)-.3, -204.),
                  'tubo131:10')
        repetir(m.objeto('pórticos blancos de las rampas'), sitios)
    with capa(nivel='P0', parte='base', luz=1):
        m = Malla('galvanizado')
        # Fascia y chapa de fondo, retranqueadas del sistema móvil.
        for s in (-1,1):
            barra(m, (s*2.068, Y1-.362, -227.), (s*2.068, -.362, -211.),
                  'caja102x686', tapas=True)
        barra(m, (0., Y1-.739, -227.), (0., -.739, -211.), 'pletina4010x94', tapas=True)
        m.mat = 'hormigon-pintado'
        m.caja(-1.6, 1.6, .015, 2.72, -218.85, -217.34, .028, '-y')
        m.caja(-1.6, 1.6, .015, .30, -220., -213.12, .028, '-y')
        repetir(m.objeto('cajón de las rampas'), sitios)
        g = escalera(2.825, -221.286, 0., Y1, 1.15, 180, largo=15.12,
                     descansillos=2, material='piedra-pasarela', zanca='hormigon-pintado',
                     barandilla='acero', nombre='escalera fija de granito', luz=0)
        repetir(g, sitios)
    with capa(nivel='P1', parte='base', luz=0):
        m = Malla('acero-inox')
        for s in (-1, 1):
            # Frentes laterales de los desembarcos.
            b = s*(3.52 if s==1 else 2.105)
            m.caja(s*4.86, s*4.97, Y1, Y1+.131, ZDEDO+.04, -227.03)
            m.caja(s*4.96, b, Y1, Y1+.131, -227.13, -227.02)
            for x,z,X,Z in ((s*4.91, ZDEDO, s*4.91, -227.08),
                            (s*4.91, -227.08, b, -227.08)):
                m.mat='vidrio-azulado'
                m.cara([(x,Y1+.08,z), (X,Y1+.08,Z),(X,Y1+1.085,Z),(x,Y1+1.085,z)])
                m.mat='acero-inox'
                barra(m, (x,Y1+1.10,z), (X,Y1+1.10,Z), 'tubo58:9', tapas=True)
            m.caja(s*4.91-.035, s*4.91+.035, Y1+.12, Y1+1.1, -227.125, -227.035)
        repetir(m.objeto('antepechos de los desembarcos'), sitios)
        for x in AVE:
            luz_panel(x, 10.02, -229., 6., 4.5, lm=24000)
            luz_panel(x, 7.61, -210., 5., 8., lm=17600, nivel='P0')


def pasillo():
    """Tránsito longitudinal de 225 × 18 m. Cada vano alberga petacas de
    luz enrasadas entre las lamas y un pórtico blanco con juntas rehundidas."""
    with capa(nivel='P1', parte='cover', luz=2):
        F.losa(box(XE, ZS+.4, XOESTE, ZPI), YD, .33, 'panel-fachada',
               'garbancillo', None, 'cubierta del antevestíbulo', 1)
        F.pavimento(box(XE, ZS, XOESTE, ZPI), YCIELO+.18,
                    'antracita', 'fondo oscuro de las lamas', 2, False)
        # Franjas superiores de cierre tras las bóvedas.
        m = Malla('panel-fachada')
        for x0,x1 in ((XE,1.74),(37.71,XOESTE)):
            m.caja(x0, x1, Y1+3.89, YD+.07, ZS-.12, ZS+.26, .014)
        for x in (XOESTE, XE):
            m.caja(x-.125, x+.125, YCIELO, YD+.09, ZS, ZPI, .011)
        m.caja(XE, XOESTE, YCIELO, YD, ZPI-.16, ZPI+.04, .012)
        for x in (XE, XOESTE, -84., 97.4):
            m.caja(x-.056, x+.056, YD+.01, YD+.13, ZS+.4, ZPI, .009)
        m.objeto('remates del antevestíbulo')
        m = Malla('lamas-techo')
        n = 150
        juntas_luz = (12, 37, 62, 87, 112, 137)
        for i in range(n):
            z = (i+.5)*18./n-9.
            intervalos = [(-3.53, 3.53)]
            if i in juntas_luz:
                intervalos = [(-3.53,-2.61), (2.61,3.53)]
                m.mat='aluminio'
                m.caja(-2.61, 2.61, -.061, .113, z-.048, z+.048)
                m.mat='lampara-calida'
                m.caja(-2.56, 2.56, -.071, -.06, z-.041, z+.041, 0, '+y')
                m.mat='lamas-techo'
            for a,b in intervalos:
                m.caja(a, b, -.014, .112, z-.024, z+.024, 0, '-x +x +y')
        for x in (-2.80, -1.42, 0., 1.42, 2.80):
            m.mat = 'antracita'
            m.caja(x-.021,x+.021,.107,.166,-9.,9.)
        m.mat = 'panel-blanco'
        m.caja(3.505,3.995,-.474,.246,-9.,9.,.009,'+y')
        m.mat = 'antracita'
        for i in range(3):
            m.caja(3.701+i*.034, 3.717+i*.034, -.479,-.472,-8.92,8.92)
        repetir(m.objeto('lamas de madera entre pórticos', luz=0),
                [(XP0+3.75+i*7.5, YCIELO, (ZS+ZPI)/2) for i in range(30)])
        for x0,x1 in ((XE,XP0+.21),(XP1+.22,XOESTE)):
            m = Malla('bandeja-gris')
            m.caja(x0,x1,YCIELO-.03,YCIELO+.2,ZS,ZPI,0,'+y')
            m.objeto('bandejas de fondo de pasillo')
        # Lamas horizontales de retorno sobre el frente comercial.
        m = Malla('lamas-techo')
        for i in range(13):
            y = Y1+3.925+i*.063
            m.caja(XP0, XP1, y, y+.036, ZS+.274, ZS+.345, 0, '-z')
        m.objeto('friso de lamas del vestíbulo', luz=0)
        for x in np.arange(XP0+5., XP1-.5, 11.25):
            for z in (-273.27,-264.84):
                luz_panel(x, YCIELO-.18, z, 7.8, 3.3, lm=35400, color=(1.,.876,.74))
    with capa(nivel='P1', parte='base', luz=2):
        m = Malla('panel-blanco')
        for i in range(31):
            x = XP0 + 7.50*i
            for z in (ZS+.6, ZPI-.36):
                if z == ZS+.6 and any(a-.42 < x < b+.42
                                      for a,b in ((-87.2,-75.2),(2.9,36.5),(79.,91.))):
                    continue
                if z == ZPI-.36 and (-26.5<x<-5. or 42.8<x<52.6 or 86.8<x<101.3):
                    continue
                m.caja(x-.336,x+.336,Y1+.29,YCIELO-.23,z-.36,z+.36,.014,'-y +y')
                m.mat='acero-inox'
                m.caja(x-.343,x+.343,Y1,Y1+.29,z-.372,z+.372,.008,'-y +y')
                m.mat='panel-blanco'
        m.objeto('pilares blancos y zócalos de acero')
        # Huellas más claras y juntas de dilatación. Las guías de orientación
        # negras forman parte del mismo forjado, sin coplanarias.
        m = Malla('acero-inox')
        for x in np.arange(XP0+15.,XP1,15.):
            m.caja(x-.009,x+.009,Y1+.0005,Y1+.002,ZS+.41,ZPI-.47,0,'-y')
        m.objeto('juntas del pavimento', luz=0)
    # Oficinas y locales con frente al sur del pasillo. El cuerpo de los locales
    # está fuera de los 18 m libres, entre la fachada y la calzada exterior.
    locales = [
        ('Prensa', 'retail', -103., ZS+.19, 10.77, 4.48, 0),
        ('Viajes', 'info', -94.9, ZS+.19, 5.23, 4.48, 0),
        ('Librería', 'retail', -65.32, ZS+.19, 12.35, 4.48, 0),
        ('Mercado', 'retail', -53.7, ZS+.19, 10.8, 4.48, 0),
        ('Café & té', 'cafe', -40., ZS+.19, 14.72, 4.48, 0),
        ('Dulces', 'retail', -21.14, ZS+.19, 10.84, 4.48, 0),
        ('Rodilla', 'cafe', -5.15, ZS+.19, 11.21, 4.48, 0),
        ('Prensa y loterías', 'retail', 46.7, ZS+.19, 10.21, 4.48, 0),
        ('Bocadillos', 'cafe', 62.6, ZS+.19, 10.02, 4.48, 0),
        ('Burger King', 'cafe', 73.11, ZS+.19, 9.16, 4.48, 0),
        ('Aseos', 'wc', 96.4, ZS+.19, 8.86, 4.48, 0),
    ]
    J.locales('P1', locales, h=3.92, pared='panel-blanco', acabado='roble')
    with capa(nivel='P1', parte='cover', luz=2):
        # Paños entre cancelas y locales, sin paredes que tapen los huecos.
        tramos = [(x-w/2,x+w/2) for _,_,x,_,w,_,_ in locales] + [
            (2.9,36.50),(-87.2,-75.2),(79.,91.)]
        m = Malla('panel-blanco')
        borde=XE
        for a,b in sorted(tramos)+[(XOESTE, XOESTE)]:
            if a>borde+.024:
                m.caja(borde,a,Y1,Y1+3.902,ZS-.19,ZS+.11,.012,'-y')
            borde=max(borde,b)
        m.caja(XE+.03, XE+.27, Y1, YCIELO+.1, ZS, ZPI, .01, '-y')
        m.objeto('muros de la fachada meridional')
        for u, nombre in ((-81.2,'Alta velocidad'),(85.,'Cercanías')):
            muro_cortina((u-6.,ZS),(u+6.,ZS),Y1,Y1+3.14,modulo=1.5,
                         alturas=[2.5], puertas=[(3.,3.,2.46),(9.,3.,2.46)],
                         tinte=CARP, vidrio='vidrio-azulado', nombre='puertas del antevestíbulo',luz=0)
            for x in (u-3.,u+3.):
                J.puerta('P1',x,Y1,ZS-.075,3.,2.46,180)
            m = Malla('rojo-portal')
            m.caja(u-6.,u+6.,Y1+3.031,Y1+3.92,ZS-.54,ZS+.165,.014)
            for q in (-6.,6.):
                m.caja(u+q-.09,u+q+.09,Y1,Y1+3.05,ZS-.54,ZS+.165,.012,'-y')
            m.mat = 'tipografia'
            F.texto(m,nombre,u,Y1+3.322,ZS-.553,.335,giro=180,extrude=.024)
            F.texto(m,'Salida  ↑',u,Y1+3.322,ZS+.186,.334)
            m.objeto('cancel rojo de '+nombre)
        muro_cortina((XOESTE,ZS),(XOESTE,ZPI+1.6),Y1,YCIELO,modulo=1.6,alturas=[2.46,3.48],
                     puertas=[(-263.-ZS, 3.2, 2.46)], tinte=CARP, vidrio='vidrio-azulado',
                     nombre='vestíbulo de acceso lateral',luz=0)
        J.puerta('P1',XOESTE-.07,Y1,-263.,3.2,2.46,90)
        J.placa('Chamartín',XOESTE+.11,Y1+2.85,-263.,5.72,.59,90,'rojo-portal','tipografia')
    with capa(nivel='P1', parte='services', luz=0):
        for x in (-97., -50., 9., 53., 96.):
            J.placa('Alta velocidad     •     Embarque   ↑',x,Y1+3.13,-269.28,
                    8.46,.635,90,'antracita','tipografia',techo=YCIELO)
            J.placa('Cercanías     •     Vías   1 a 13     ↑',x-.15,Y1+3.13,-269.28,
                    8.46,.635,-90,'antracita','tipografia',techo=YCIELO)
            objeto('reloj-doble','P1',x,YCIELO-.39,-274.15,90)
        for x in (-81.2,20.5,85.):
            J.placa('Salida   ↑     •     Taxi     Bus', x, Y1+2.85, ZS+2.86, 6.27, .61,
                    0, 'antracita', 'tipografia', techo=YCIELO)
        J.placa('Acceso lateral    ↑', 124.3,Y1+2.95,-263.,5.47,.65,-90,techo=YCIELO)


def embarque():
    """Ampliación de alta velocidad. Entre las seis embocaduras, el frente
    facetado de vidrio se quiebra hacia las vías. La entreplanta sólo ocupa
    la franja del fondo, dejando en el resto hasta 9,43 m libres [ADIF]."""
    with capa(nivel='P1', parte='base', luz=3):
        m = Malla('panel-blanco')
        for x in (-112.,-99.,-86.,-72.,-57.,-39.,-29.,-6.38):
            # Algunas pilas del antiguo vestíbulo quedan embebidas en los locales.
            for z in (-251.43, -259.82):
                if z == -251.43 and x == -6.38:
                    continue
                m.caja(x-.33,x+.33,Y1+.34,YVIAJE,z-.33,z+.33,.012,'-y +y')
                m.mat='acero-inox'
                m.caja(x-.344,x+.344,Y1,Y1+.34,z-.344,z+.344,.008,'-y +y')
                m.mat='panel-blanco'
        m.objeto('pilas del altillo')
        # Los frentes de los dedos se recortan para no bloquear el tránsito.
        m = Malla('aluminio')
        for x in AVE:
            for s in (-1, 1):
                m.caja(x+s*4.76,x+s*5.00,Y1,YVIAJE,ZDEDO-.272,ZDEDO+.073,.008,'-y +y')
            m.mat='panel-fachada'
            m.caja(x-4.8,x+4.8,Y1+3.45,Y1+4.34,ZDEDO-.315,ZDEDO+.14,.016)
            m.mat='aluminio'
        m.objeto('pórticos de paso a las rampas')
        # Al este, cerramiento con iluminación natural desde la dársena.
        muro_cortina((XE,ZPI),(XE,ZDEDO),Y1,YVIAJE,modulo=1.84,
                     alturas=[1.11,4.52,6.47],montante=(.094,.25),
                     material='aluminio', tinte=CARP, vidrio='vidrio-azulado',
                     nombre='fachada oriental de la ampliación',luz=0)
        division = [(SEPARACION,ZPI),(SEPARACION,-251.),(-5.59,-251.),
                    (-5.59,-240.95),(SEPARACION,-240.95),(SEPARACION,ZDEDO)]
        for a,b in zip(division[:-1],division[1:]):
            muro_cortina(a,b,Y1,YD-.12,modulo=1.74,alturas=[1.15,3.54],montante=(.068,.17),
                         tinte=CARP,vidrio='vidrio-verde',nombre='separación de vestíbulos',luz=0)
        m = Malla('panel-fachada')
        m.caja(SEPARACION-.126, SEPARACION+.09, YD-.14, YVIAJE, ZPI, ZDEDO)
        m.objeto('cambio de altura entre servicios')
    with capa(nivel='P1', parte='cover', luz=2):
        m = Malla('panel-fachada')
        huecos=[(x-5.,x+5.) for x in sorted(AVE)]
        a=XE
        for b,c in huecos+[(SEPARACION,SEPARACION)]:
            if b-a>.1:
                centro=(a+b)/2
                vuelo=min(1.43,(b-a)*.154)
                for u,v in (((a,ZDEDO),(centro,ZDEDO+vuelo)),
                            ((centro,ZDEDO+vuelo),(b,ZDEDO))):
                    muro_cortina(u,v,Y1,YVIAJE,modulo=1.62,alturas=[.97,3.48,6.58],
                                 montante=(.075,.194),travesano=(.061,.124),
                                 material='antracita',vidrio='vidrio-azulado',
                                 nombre='mirador quebrado de la sala de embarque',luz=0)
                    barra(m, (u[0],YVIAJE+.161,u[1]),(v[0],YVIAJE+.161,v[1]),'caja226x491')
                m.tapa([(a,ZDEDO),(centro,ZDEDO+vuelo),(b,ZDEDO)],YVIAJE+.35)
                # El vuelo lleva un remate inferior acartelado, sin ampliar el área de circulación.
                m.cara([(a,Y1,ZDEDO),(centro,Y1,ZDEDO+vuelo),(b,Y1,ZDEDO)])
                m.cara([(a,Y1,ZDEDO),(centro,Y1-.54,ZDEDO),(centro,Y1,ZDEDO+vuelo)])
                m.cara([(b,Y1,ZDEDO),(centro,Y1,ZDEDO+vuelo),(centro,Y1-.54,ZDEDO)])
            a=c
        m.objeto('vuelos del frente de vidrio',luz=1)
        for x in AVE:
            muro_cortina((x-4.82,ZDEDO),(x+4.82,ZDEDO),Y1+4.33,YVIAJE,modulo=1.6,
                         alturas=[2.17],montante=(.082,.203), material='antracita',
                         vidrio='vidrio-azulado', nombre='vidrio alto de las rampas',luz=0)
        # Cara inferior de la nueva cubierta, bajo las bóvedas preservadas.
        F.losa(box(XE,ZPI,SEPARACION,ZDEDO),YVIAJE+.365,.365,
               'panel-fachada','garbancillo','bandeja-gris','cubierta de la sala',2)
        m = Malla('panel-blanco')
        m.caja(XE,SEPARACION,YD-.13,YVIAJE+.19,ZPI-.03,ZPI+.12,0,'-y')
        for x in np.linspace(XE+.52,SEPARACION-.52,15):
            m.caja(x-.121,x+.121,YVIAJE-.363,YVIAJE,ZPI,ZDEDO,.009,'+y')
            m.mat = 'lampara-calida'
            for z in (-248.56,-240.72,-234.87):
                m.caja(x-.047,x+.047,YVIAJE-.387,YVIAJE-.361,z-2.37,z+2.37,0,'+y')
            m.mat = 'panel-blanco'
        m.objeto('vigas y líneas luminosas de alta velocidad',luz=0)
        ymezz=Y1+4.57
        F.losa(box(XE+.24,ZPI,-30.7,-250.97),ymezz,.467,'panel-blanco','piedra-pasarela',
               'bandeja-gris','entreplanta de salas',3)
        muro_cortina((XE+.27,-251.43),(-30.8,-251.43),ymezz,YVIAJE-.07,modulo=1.51,
                     alturas=[1.09,3.13],montante=(.064,.144),tinte=CARP,vidrio='vidrio-ahumado',
                     nombre='frente de la entreplanta',luz=0)
        muro_cortina((-30.83,-251.43),(-30.83,ZPI),ymezz,YVIAJE-.08,modulo=1.4,
                     alturas=[1.09,3.13],montante=(.064,.144),tinte=CARP,vidrio='vidrio-ahumado',
                     nombre='cierre lateral del altillo',luz=0)
        m = Malla('panel-blanco')
        for x in np.arange(-116.,-30.8,7.88):
            m.caja(x-.055,x+.055,ymezz,YVIAJE-.15,ZPI,-251.47,.007,'-y +y')
        m.caja(XE+.3,-30.7,ymezz-.25,ymezz+.316,-251.2,-250.87,.012)
        m.objeto('paños de las salas de planta superior')
        # Techo más bajo sobre el área pública de control.
        m = Malla('panel-blanco')
        m.caja(-30.72, SEPARACION-.08, Y1+3.53, Y1+4.51, ZPI-.16, -242.12, .023, '-y')
        m.mat='bandeja-gris'
        m.tapa(rect((-30.72+SEPARACION-.08)/2,(ZPI-.16-242.12)/2,
                    30.72+SEPARACION-.08,-242.12-ZPI+.16), Y1+3.523, False)
        m.mat='lampara-fria'
        for x in np.arange(-29.,SEPARACION-.33,2.4):
            for z in (-258.,-254.,-250.,-246.,-243.72):
                m.torno([(0.,Y1+3.49),(.101,Y1+3.49),(.101,Y1+3.53)],x,z,n=10)
        m.objeto('cielo bajo de control de equipaje')
        for x in np.arange(-113., -28., 12.):
            luz_panel(x,YVIAJE-.485,-241.,7.52,9.,lm=86300,color=(1.,.91,.79))
            luz_panel(x,Y1+3.92,-255.,8.,5.42,lm=39100)
        for x in (-25.,-14.):
            luz_panel(x,Y1+3.39,-252.,8.,12.,lm=55000,color=(.98,.986,1.))
    with capa(nivel='P1', parte='services', luz=0):
        for i,x in enumerate(AVE):
            via=14+i*2
            J.placa('Vías    '+str(via)+'    '+str(via+1),x,Y1+3.497,ZDEDO-.393,9.12,.744,180,
                    'antracita','opalo')
            for signo in (-1,1):
                u=x+signo*2.52
                objeto('monitor-colgado','P1',u,Y1+3.43,ZDEDO-.57,180,
                       uso='anden',via=str(via if signo>0 else via+1))
            objeto('mostrador-embarque','P1',x-3.39,Y1,ZDEDO-.86,180)
            objeto('papelera','P1',x+4.38,Y1,ZDEDO-.79,180)
        J.panel('P1',-58.17,Y1+5.33,-233.19,12.,180,reloj=True,techo=YVIAJE-.07)
        J.panel('P1',-26.63,Y1+5.22,-240.86,8.35,180,reloj=True,techo=YVIAJE)
        J.placa('Alta velocidad     •     Vías   14 a 25',-18.50,Y1+3.19,ZPI-.342,
                12.76,.767,180,'antracita','tipografia',techo=YCIELO)
        J.placa('Embarque    ↑',-16.,Y1+2.72,-251.27,5.32,.53,180,'antracita',
                'tipografia',techo=Y1+3.52)
        # Bancos de embarque alineados en islas, con corredores a las seis rampas.
        for u,n in ((-97.,7),(-75.17,5),(-57.41,5),(-41.05,4)):
            J.espera('P1',u,Y1,-240.03,3,n)
            J.espera('P1',u,Y1,-245.63,2,n,180)
        J.locales('P1',[
            ('Aseos', 'wc', -105., -251.17, 9.16, 5.38, 0),
            ('Café & Bakery', 'cafe', -94.38, -251.15, 10.77, 5.21, 0),
            ('Lectura', 'retail', -74.78, -251.14, 8.67, 5.48, 0),
            ('Loterías', 'retail', -52.1, -259.84, 5.8, 3.14, 180),
            ('Aperitivos', 'retail', -62.54, -259.84, 12.64, 3.14, 180),
            ('Cafetería Farine', 'cafe', -42.1, -251.07, 12.25, 4.93, 0),
            ('Sala de espera', 'lounge', -110.86, -241., 12.91, 6.25, 90)],
            h=3.97, pared='panel-blanco')
        J.placa('Sala de espera', -99.63, Y1+3.24, -248.96, 7.72, .64, 0,
                'antracita','tipografia',techo=YVIAJE)


def cercanias():
    """Reconstrucción del antevestíbulo y la pasarela a las vías 1 a 13. El
    pliegue longitudinal del techo sigue la perspectiva publicada por Adif."""
    zc, yp = -229.2, Y1+7.82
    luz_libre = YD-.39
    with capa(nivel='P1', parte='cover', luz=2):
        F.losa(box(SEPARACION, ZPI, XOESTE, zc), YD, .39, 'panel-blanco', 'garbancillo',
               'bandeja-gris', 'techo de Cercanías', 2)
        m = Malla('hormigon-pintado')
        l = Malla('lampara-fria')
        for z in np.arange(ZPI+.41,zc,4.2):
            m.caja(SEPARACION,XOESTE,YD-.847,luz_libre+.027,z-.164,z+.164,.014,'+y')
            for x in np.arange(-3.,125.,7.6):
                l.caja(x-1.95,x+1.95,YD-.88,YD-.845,z-.065,z+.065,0,'+y')
        m.objeto('vigas sobre el vestíbulo de Cercanías')
        l.objeto('luz sobre Cercanías',luz=0)
        # Ocho artesas, con capialzados y rendijas de luz blanca.
        m = Malla('panel-blanco')
        l = Malla('lampara-fria')
        n=8
        paso=(ZN-zc)/n
        for i in range(n):
            z=zc+paso*i
            for z0,z1,a,b in ((z,z+.26*paso,yp-.98,yp-.02),
                              (z+.26*paso,z+.73*paso,yp-.02,yp-.02),
                              (z+.73*paso,z+paso,yp-.02,yp-.98)):
                m.cara([(SEPARACION,a,z0),(XOESTE,a,z0),(XOESTE,b,z1),(SEPARACION,b,z1)])
            if i%2==0:
                l.caja(SEPARACION,XOESTE,yp-.087,yp-.019,z+.485*paso,z+.515*paso,0,'+y')
        m.caja(SEPARACION,XOESTE,yp-.98,yp+.24,zc-.045,zc+.095,0,'-y')
        m.caja(SEPARACION,XOESTE,luz_libre,yp-.98,zc-.045,zc+.095,0,'+y')
        m.caja(SEPARACION,XOESTE,yp-1.,yp+.24,ZN-.12,ZN+.21,.022)
        for x in (SEPARACION,XOESTE):
            m.caja(x-.109,x+.114,yp-1.,yp+.24,zc,ZN,.009)
        m.mat='zinc'
        m.tapa(rect((XOESTE+SEPARACION)/2,(ZN+zc)/2,XOESTE-SEPARACION,ZN-zc),yp+.23)
        m.objeto('plegados de aluminio de la pasarela')
        l.objeto('líneas de luz entre plegados',luz=0)
        for x in [SEPARACION+.32]+[(a+b)/2 for a,b in zip(CER[:-1],CER[1:])]+[107.9,126.6]:
            m=Malla('panel-blanco')
            m.caja(x-1.04,x+1.04,yp-1.37,yp-.92,zc+.17,ZN-.23,.012,'+y')
            for z in np.arange(zc+2.2,ZN,3.54):
                m.mat='lampara-fria'
                m.caja(x-.93,x+.93,yp-1.394,yp-1.368,z-.073,z+.073,0,'+y')
            m.objeto('viga plana con luz lineal',luz=0)
            for z in (-224.4,-212.,-199.):
                luz_panel(x,yp-1.49,z,4.79,8.35,lm=50300,color=(.93,.958,1.))
        for x in np.arange(-1.,125.,12.):
            for z in (-253.52,-238.8):
                luz_panel(x,YD-.97,z,7.3,9.7,lm=63000)
        # El frente acristalado continuo da a los andenes. Se alinea con los
        # testeros de las escaleras para que ninguno de ellos atraviese el vidrio.
        muro_cortina((SEPARACION,ZN),(XOESTE,ZN),Y1,yp-.94,modulo=1.89,
                     alturas=[1.11,3.62,5.09],montante=(.112,.325),travesano=(.061,.144),
                     material='aluminio',tinte=CARP,vidrio='vidrio-azulado',
                     nombre='mirador acristalado de Cercanías',luz=0)
        muro_cortina((SEPARACION,ZDEDO),(SEPARACION,ZN),Y1,yp-.94,modulo=1.88,
                     alturas=[1.11,3.62,5.09],montante=(.112,.325),travesano=(.061,.144),
                     material='aluminio',tinte=CARP,vidrio='vidrio-azulado',
                     nombre='cierre lateral del mirador',luz=0)
        muro_cortina((XOESTE,ZPI+1.6),(XOESTE,zc),Y1,YD-.15,modulo=1.75,
                     alturas=[1.09,3.79],tinte=CARP,vidrio='vidrio-ahumado',
                     nombre='frente sobre la acera oeste',luz=0)
        muro_cortina((XOESTE,zc),(XOESTE,ZN),Y1,yp-.94,modulo=1.95,
                     alturas=[1.09,3.79,5.09],tinte=CARP,vidrio='vidrio-ahumado',
                     nombre='testero oeste de la pasarela',luz=0)
        # Petos sobre la fachada moderna.
        m=Malla('panel-fachada')
        m.caja(SEPARACION,XOESTE,Y1-.82,Y1-.04,ZN-.15,ZN+.24,.021)
        m.caja(105.4,XOESTE,YD-.12,YD+.59,zc-.21,zc+.01,.011)
        m.caja(XOESTE-.12,XOESTE+.08,YD-.12,YD+.59,ZPI,zc,.011)
        m.objeto('petos de la pasarela')
    with capa(nivel='P1', parte='base', luz=2):
        m=Malla('antracita')
        for a,b in zip(CER[:-1],CER[1:]):
            x=(a+b)/2
            # Pie de pilar profundo y montante principal de la vidriera.
            m.caja(x-.165,x+.165,Y1,yp-1.15,ZN-.75,ZN-.15,.016,'-y +y')
            barra(m,(x,Y1+1.12,ZN-.73),(x,yp-1.21,ZN-1.43),'caja164x245')
            m.mat='panel-blanco'
            m.caja(x-.387,x+.387,Y1+.31,YD-.62,-248.57,-247.76,.013,'-y +y')
            m.mat='acero-inox'
            m.caja(x-.398,x+.398,Y1,Y1+.31,-248.58,-247.75,.008,'-y +y')
            m.mat='antracita'
        m.objeto('contrafuertes y pilares del vestíbulo')
        # La alineación de tornos queda libre. Dos mamparas continúan la línea.
        for a,b in ((SEPARACION+.1,45.8),(84.2,110.85)):
            muro_cortina((a,-230.),(b,-230.),Y1,Y1+1.92,modulo=1.95,alturas=[],
                         montante=(.048,.095),material='acero-inox', vidrio='vidrio-verde',
                         nombre='vidrio de separación del vestíbulo',luz=0)
    with capa(nivel='P1', parte='services', luz=0):
        m=Malla('senaletica')
        m.caja(45.46,84.54,Y1+3.46,Y1+4.259,-230.09,-229.91,.013)
        m.mat='verde-corporativo' if 'verde-corporativo' in E.materiales else 'antracita'
        m.caja(45.46,84.54,Y1+3.421,Y1+3.474,-230.097,-229.905)
        for x in (46.25,56.2,65.,73.8,83.75):
            m.mat='acero-inox'
            barra(m,(x,Y1+4.26,-230.),(x,YD-.36,-230.),'tubo81:8')
            m.mat='tipografia'
            F.texto(m,'Cercanías' if x==65. else '↓',x,Y1+3.64,-230.097,.41,
                    giro=180)
            F.texto(m,'Salida' if x==65. else '↓',x,Y1+3.64,-229.897,.41)
        m.objeto('cabecera de tornos')
        J.placa('Vías   1 a 13     •     Cercanías',65.,Y1+3.23,-251.61,12.41,.84,180,
                'antracita','tipografia',techo=YD-.39)
        for i,x in enumerate(CER):
            nums=E.andenes[i]['tracks']
            n='   '.join(map(str,nums))
            # Señales de gran formato en la salida de cada ascensor.
            J.placa('Vías    '+n,x,Y1+3.46,-215.2,4.27,.79,180,
                    'senaletica','opalo',techo=yp-.1)
            for j,via in enumerate(nums):
                u=x+(1 if j==0 else -1)*3.11
                objeto('monitor-colgado','P1',u,Y1+4.19,-212.18,180,
                       uso='anden',via=str(via))
                m=Malla('antracita')
                barra(m,(u,Y1+4.19,-212.18),(u,yp-.15,-212.18),'tubo62:8')
                m.objeto('brazo del monitor')
        J.panel('P1',36.57,Y1+5.11,-234.48,12.,180,reloj=True,techo=YD-.35)
        J.panel('P1',85.10,Y1+5.12,-243.63,8.47,180,reloj=True,techo=YD-.35)
        J.panel('P1',85.10,Y1+5.12,-243.13,8.47,0,techo=YD-.35)
        J.locales('P1', [
            ('Espacio iryo','info',9.7,-233.6,8.12,3.49,180),
            ('Atención al viajero','info',24.6,-233.6,11.9,3.49,180),
            ('Aseos','wc',96.4,-254.06,8.06,4.26,0),
            ('Superfuüd','cafe',77.02,-255.91,8.84,4.85,180),
            ('Restauración','cafe',111.71,-228.,15.96,9.17,-90),
            ('Aseos','wc',111.71,-202.,10.76,6.12,-90),
            ('Atención','info',111.71,-246.2,12.77,6.17,-90)],
            h=4.04, pared='panel-blanco')
        # El visor coloca las máquinas y los torniquetes en los contornos
        # de la ficha. Las bandas y mostradores se relacionan con dichos ejes.
        for x,z,w in ((94.,-261.,13.24),(26.,-253.,23.62)):
            J.placa('Venta de billetes',x,Y1+2.746,z+.26,w,.583,180,
                    'antracita','tipografia',techo=YCIELO)
        for u in (-1.71,0.,1.71):
            objeto('mostrador-info','P1',48.+u,Y1,-257.,180)
        J.placa('Información',48.,Y1+2.63,-257.48,6.3,.62,180,
                'antracita','tipografia',techo=YD-.43)
        J.espera('P1',15.,Y1,-240.1,2,6)
        J.espera('P1',101.,Y1,-238.,3,4,90)
        J.espera('P1',103.91,Y1,-227.24,2,3)
        J.espera('P1',27.,Y1,-226.68,2,4)
        J.espera('P1',73.72,Y1,-227.16,1,2)
        for x in (25.,57.,92.):
            objeto('reloj-doble','P1',x,yp-.34,-220.6,90)

def resto():
    if toca('vias'): playa_vias()
    if toca('bajo'): bajo_plaza()
    if toca('metro'): galeria_metro()
    if toca('piso'): planta_superior()
    if toca('rampas'): fingers()
    if toca('pasillo'): pasillo()
    if toca('embarque'): embarque()
    if toca('cercanias'): cercanias()

def documentar():
    J.referencia('cercanias', 'Andenes y soportes de Cercanías', (56.24, 1.63, -61.7),
                 (74.31, 1.96, -8.0), 39.8, 'File:Madrid-Chamartín-Clara_Campoamor_train_station.06.jpg', 'i75')
    J.referencia('tablero', 'Andenes bajo el vestíbulo', (71.93, 1.61, -207.4),
                 (83.33, 2.38, -237.0), 43.0, 'File:Madrid-Chamartín-Clara_Campoamor_train_station.04.jpg', 'i73', luces=True)
    J.referencia('marquesina', 'Pilares de canto variable', (-34.69, 1.65, -189.42),
                 (-46.5, 2.36, -191.9), 44.0, 'File:Estación_de_Madrid-Chamartín-Clara_Campoamor_(2026-08-14).jpg', 'i53')
    J.referencia('alta-velocidad', 'Andenes de ancho internacional', (-19.22, 1.6, -205.6),
                 (-33.51, 2.02, -161.5), 21.85, 'File:S02_788_Bf_Madrid_Chamartín,_Gleis_15_und_16.jpg', 'i89')
    J.referencia('metro', 'Acceso desde el Metro', (113.48, -3.39, -157.4),
                 (113.64, -3.41, -132.3), 35.0, 'File:Acceso_a_Madrid-Chamartín-Clara_Campoamor_desde_el_metro_1.jpg', 'i7', luces=True)
    J.referencia('galeria', 'Vestíbulo central', (42.51, -3.39, -102.72),
                 (89.59, -3.13, -103.4), 25.0, 'https://web.archive.org/web/20260716172110im_/https://www.adif.es/documents/20124/4633445/Chamartin+vestibulo+inferior.jpg/7ed2c7a6-99b7-3117-c908-9fcfa4c7eea3?t=1710255448908&download=true', 'of29', luces=True)
    J.referencia('porticos', 'Corredor al andén 12 y 13', (-6.48, -3.4, -104.54),
                 (-0.14, -3.05, -101.0), 53.0, 'https://web.archive.org/web/20260716172110im_/https://www.adif.es/documents/20124/0/VestibuloCercaniasyaccesoPIAV4.jpeg/7e611861-5836-47f9-1763-a3dccb9d0021?t=1760518680038', 'of60', luces=True)
    J.referencia('entrada', 'Entrada por el frente sur', (7.13, 8.52, -300.67),
                 (17.19, 15.2, -278.1), 47.0, 'https://web.archive.org/web/20260716172110im_/https://www.adif.es/documents/34745/0/PlazaAccesoChamart%C3%ADn-ClaraCampoamor+%281%29.jpeg/890545cf-f2c8-759e-eecb-15479de84bc3?t=1765364342840', 'of48', luces=True)
    J.referencia('pasillo', 'Vestíbulo común y lamas de roble', (-53.6, 8.64, -267.5),
                 (-74.3, 10.64, -269.5), 44.0, 'https://web.archive.org/web/20260716172110im_/https://www.adif.es/documents/34745/0/Antevest%C3%ADbuloChamart%C3%ADn+%282%29.jpeg/2cf6d93f-0498-6b9a-c7f9-a685c0bb7a74?t=1765364363680', 'of49', luces=True)
    J.referencia('comercio', 'Locales del vestíbulo', (-72.14, 8.62, -263.2),
                 (-59.59, 9.43, -277.92), 46.0, 'https://web.archive.org/web/20260716172110im_/https://www.adif.es/documents/20124/0/Vista-vestibulo-04.jpeg/0a69b9b0-d2ab-97ea-996e-de86d6236c8a?t=1730892263441', 'of65', luces=True)
    J.referencia('embarque', 'Acceso a la sala de embarque', (-17.32, 8.65, -256.23),
                 (-15.27, 8.69, -245.72), 39.0, 'https://web.archive.org/web/20260716172110im_/https://www.adif.es/documents/34745/0/Ampliaci%C3%B3nVest%C3%ADbulo+%281%29.jpeg/57de9a4f-8a9b-2306-dab1-5e23890bb4f7?t=1765364374586', 'of50', luces=True)
    J.referencia('sala', 'Zona de espera y embarque', (-53.98, 8.7, -240.21),
                 (-29.62, 9.2, -245.03), 44.0, 'https://web.archive.org/web/20260716172110im_/https://www.adif.es/documents/20124/0/Vista-vestibulo-01.jpeg/63fa4740-cd0b-e740-9e70-1f5fa6ae75a9?t=1730891013478', 'of63', luces=True)
    J.referencia('pasarela', 'Pasarela de Cercanías', (2.73, 8.64, -218.2),
                 (54.4, 9.4, -215.36), 39.0, 'https://web.archive.org/web/20260716172110im_/https://www.adif.es/documents/20124/12093093/04-Chamart%C3%ADn_Nueva+pasarela+de+acceso+a+andenes+de+Cercan%C3%ADas-opt.png/59f2d53b-4002-2257-1a44-68ef305649b4?t=1716887646808', 'of76', luces=True)
    J.referencia('fingers', 'Fingers de alta velocidad', (-72.08, 1.47, -198.8),
                 (-86.3, 4.54, -215.2), 36.0, 'https://web.archive.org/web/20260716172110im_/https://www.adif.es/documents/34745/0/Chamartin_finger_vias.jpg/a9806401-3a12-ae37-37b6-2fc05170bf38?t=1766157642455', 'of47', luces=True)
    J.referencia('mirador', 'Mirador sobre las vías 22 y 21', (-78.02, 8.53, -232.98),
                 (-78.08, 4.6, -213.11), 34.0, 'https://web.archive.org/web/20260716172110im_/https://www.adif.es/documents/20124/0/Rampa-de-acceso-andenes-02.jpeg/685b74ee-4151-1069-fd12-326b7f0cce4f?t=1730894109231', 'of66', luces=True)
    J.referencia('marquesinas', 'Playa de vías desde la pasarela', (61.2, 8.69, -190.63),
                 (-17.2, 7.44, -95.48), 27.0, 'https://web.archive.org/web/20260716172110im_/https://www.adif.es/documents/34745/0/PlayaVias_Chamartin+Obras1.jpg/6b5f64bc-6298-567c-aa70-ca0ae97c2ca9?t=1766157614829', 'of46')

    # El DOI y las notas de Adif remiten a la edición o comunicado citados,
    # no a una ficha comercial cambiante. Las fotografías registran su URL.
    ic = 'https://doi.org/10.3989/ic.1976.v29.i285.2717'
    adif = ('https://web.archive.org/web/20260612082714/https://www.adifaltavelocidad.es/w/'
            'estacion-chamartin-clara-campoamor-culmina-renovacion-ampliando-capacidad-trenes-viajeros')
    plaza_adif = ('https://web.archive.org/web/20260614072806/https://www.adifaltavelocidad.es/w/'
                 'adif-av-abre-publico-2.000-m-adicionales-nuevo-vestibulo-chamartin-clara-campoamor-recupera-entrada-principal-plaza')
    rampas_adif = ('https://web.archive.org/web/20260721111619/https://www.adifaltavelocidad.es/w/'
                   'adif-av-pone-servicio-nuevo-finger-para-mejorar-acceso-vias-alta-velocidad-en-madrid-chamartin-clara-campoamor')
    J.cotas([
        ('Cota del vestíbulo original sobre andenes',6.58,Y1),
        ('Cota de plaza superior original',13.05,YD),
        ('Desnivel vestíbulo a plaza alta',6.47,YD-Y1),
        ('Intereje de pilas pareadas',4.2,2*2.1),
        ('Paso longitudinal de pórticos',20.,20.),
        ('Luz libre del cañón ordinario',11.2,2*(BOV[0][1]-1.06),
         'La sección del juego absorbe la doble piel de chapa y el armazón en el radio exterior.'),
    ],ic,'Estructura histórica de López Astorga. La cota del juego manda en los desembarcos.')
    J.cotas([
        ('Luz de la bóveda de vidrio',34.,2*17.),
        ('Desarrollo en planta de la bóveda',36.,ZV1-ZV0),
        ('Flecha sobre arranques de la bóveda',8.5,8.5),
        ('Frente de acceso principal',33.6,36.5-2.9),
    ],plaza_adif,'Adif AV, 10 de diciembre de 2025. Embocadura final de la plaza.')
    J.cotas([
        ('Longitud de pasarela de alta velocidad',40.,ZN-ZDEDO),
        ('Ancho de cada pasarela de alta velocidad',10.,2*5.),
    ],rampas_adif,'Planta de la marquesina completa. Las longitudes de los tramos mecánicos están adaptadas al juego.')
    J.cotas([
        ('Longitud del vestíbulo común',225.,XP1-XP0),
        ('Anchura del vestíbulo común',18.,ZPI-ZS),
        ('Altura libre máxima de la sala de embarque',9.43,YVIAJE-Y1),
        ('Anchura del paso inferior de alta velocidad',9.,-116.9+125.9,
         'Se representa el ancho en las galerías rectas. Los desembarcos se ensanchan.'),
        ('Longitud de andén de las vías 22 y 23',420.,E.andenes[11]['d'],
         'Longitud cartográfica del borde de andén, distinta de la longitud útil de explotación.'),
    ],adif,'Cifras de la ampliación inaugurada en junio de 2026.')
    E.notas.extend([
        'Estado posterior a la ampliación. Se conservan las diez bóvedas de la ortofoto, el perfil superior y el frente de entrada de la plaza.',
        'Bóveda de vidrio con 253 nudos y 698 barras. La distribución y las secciones de las piezas se interpretan a partir de las fotos de montaje.',
        'La planta de juego fija los ejes de 25 vías y 13 andenes, los desembarcos y los niveles. Las rampas mecánicas tienen menor recorrido que las reales. La entreplanta es escenográfica.',
        'El trazado público parte de OpenStreetMap, vías 1493062398, 1454914753 y 714623608. Los establecimientos siguen la distribución orientativa de los puntos comerciales, incluidos los nodos 13904614886, 13904673940, 13904761654, 13904803954 y 14080146740.',
        'La perspectiva de la pasarela es una visualización de proyecto de Adif. Los mobiliarios, acabados y alturas no publicados se reconstruyen por proporción.',
    ])

if __name__ in ('estacion', '__main__'):
    if toca('bovedas'):
        bovedas()
    if toca('plaza'):
        boveda_vidrio()
        plaza()
    resto()
    vista('plaza', 'Plaza y bóveda de vidrio', (20.74, Y1 + 1.6, -313.12), (20.74, Y1 + 1.6 + 10 * math.tan(math.radians(7.5)), -303.12), 45.6,
          'https://commons.wikimedia.org/wiki/File:Madrid-Chamartín-Clara_Campoamor_train_station.01.jpg', os.path.join(QA,E.codigo,'fotos','plaza.jpg'), luces=True)

    documentar()
