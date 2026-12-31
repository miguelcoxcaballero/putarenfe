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
from taller_est import *

SOLO = set(filter(None, os.environ.get('SOLO', '').split(',')))      # para vistas rápidas: SOLO=bovedas,plaza
E = estacion('17000')
E.singular = True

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
material_propio('pavimento-claro', 'granito', color=(.98, .95, .90), losa=[.4, .2], traba=.5, junta=.006)
material_propio('pavimento-oscuro', 'granito', color=(.40, .39, .38), losa=[.4, .2], traba=.5, junta=.006)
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
    N, M = 14, 16                                                      # 15 arcos, 16 divisiones: 248 nudos + bordes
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
    c0 = np.array([XV, cy])
    m = Malla('blanco-acero')
    for p, q in sorted(B):
        mid = (np.add(p, q) / 2)[:2] - c0
        up = (*(mid / np.linalg.norm(mid)), 0)
        barra(m, p, q, 'caja70x140', up)
    nud = {p for b in B for p in b}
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
    # celosías de borde: arco inferior y diagonales en V en los dos testeros
    for i in (0, N):
        z = ZV0 + (ZV1 - ZV0) * i / N
        ri = R - 2.35
        ti = math.asin(min(1, 14.4 / ri))
        inf = [(XV + ri * math.sin(t), cy + ri * math.cos(t), z) for t in np.linspace(-ti, ti, M)]
        for p, q in zip(inf[:-1], inf[1:]):
            barra(m, p, q, 'caja70x140', (0, 0, 1))
        for j, p in enumerate(inf):
            barra(m, p, F[i][j], 'caja60x100', (0, 0, 1))
            barra(m, p, F[i][j + 1], 'caja60x100', (0, 0, 1))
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
    with capa(nivel='P1', parte='cover', luz=2):
        c = [(105.3, ZS + .4), (105.3, -372.), (-17.6, -372.), (-17.6, -336.), (-50.4, -336.), (-50.4, ZS + .4)]
        forjado(c, YD, .45, huecos, suelo='garbancillo', bajo='panel-fachada', nombre='plaza superior')
        forjado([(105.3, -273.6), (105.3, ZS + .4), (XE, ZS + .4), (XE, -273.6)], YD, .30, suelo='garbancillo', bajo='hormigon-liso', nombre='azotea de fachada')
        # vigas y petos de borde del hueco, blancos, de 2 m [F01]
        m = Malla('hormigon-pintado')
        for x, s in ((xo, 1), (xe, -1)):
            m.caja(x, x + s * .35, YD - 1.98, YD + .03, ZV0 + 2.1, ZS + .05, .012)
            m.caja(x + s * .35, x + s * 3.2, YD - 1.98, YD - 1.70, ZV0 + 2.1, ZS + .05, .012)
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
        # focos bajo la losa
        for x in (xo + 1.6, xe - 1.6):
            for z in np.arange(-308, -280, 5.6):
                luz_foco(x, YD - 2.05, z, 2600, (1, .78, .5), angulo=110, radio=.16)
                caja(x, YD - 2.06, z, .34, .06, .34, material='lampara-calida', luz=0, nombre='plafón')
    # soportes de la plaza superior: retícula de 20 m, pareados a 4,20 m [IC]
    with capa(nivel='P1', parte='base', material='hormigon-pintado', luz=3):
        for z in (-297., -317., -337.):
            for x in [q for a in A[:10] for q in (a - 2.1, a + 2.1)]:
                if xe - .5 < x < xo + .5 and z > -332 or x > 104:
                    continue
                if -17.6 > x and z < -336:
                    continue
                pilar(x, z, Y1, YD - .45, (.62, .85), nombre='pilar plaza')
    # --- fachada sur, tramo de la plaza [F01]
    px0, px1 = 36.5, 2.9                                               # 33,6 m de frente
    with capa(nivel='P1', parte='cover'):
        m = Malla('panel-fachada')                                     # gran faja blanca de 3,2 a 6,5 m con canto inferior curvo
        cur = [(0, YD + .02), (0, YD + .30), (.35, YD + .30), (.55, YD + .12)]
        perf = [(.55, YD + .22), (.55, Y1 + 3.75), (.52, Y1 + 3.52), (.40, Y1 + 3.34), (.22, Y1 + 3.24), (0, Y1 + 3.22), (0, YD + .22)]
        m.extruir([(-p, q) for p, q in perf], [(px0 + 1.2, 0, zf + .3), (px1 - 1.2, 0, zf + .3)][::-1])
        m.objeto('faja del letrero', luz=5)
        # portal rojo: dintel y jambas, 70 cm de canto
        m = Malla('rojo-portal')
        z0, z1 = zf - .62, zf + .35
        m.caja(px1, px0, Y1 + 2.52, Y1 + 3.22, z0, z1, .012)
        for x in (px0 - .55, px1):
            m.caja(x, x + .55, Y1, Y1 + 2.52, z0, z1, .012, '-y')
        m.objeto('portal rojo')
        w = letrero('MADRID CHAMARTÍN CLARA CAMPOAMOR', 32.2, YD - 2.05, zf - .30, .98, .12, ancho=26.3)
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
        objeto('aguja-reloj', 'P1', x, yc, zc - .02, 180)
        movil('reloj', 'P1', x, yc, zc - .03, 180, diametro=1.3, montado=True)
        m = Malla('negro')
        for ang, L, e in ((300, .38, .035), (12, .54, .024)):
            a = math.radians(ang)
            d = np.array([-math.sin(a), math.cos(a)])
            t = np.array([-d[1], d[0]])
            q = [np.array([x, yc]) + d * u + t * v for u, v in ((-.12, -e), (L, -e * .7), (L, e * .7), (-.12, e))]
            for f in (q, q[::-1]):
                m.cara([(p[0], p[1], zc - .03) for p in f])
        m.objeto('agujas del reloj', luz=0)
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
            g = m.objeto('hoja de puerta', luz=0, movil='puerta')
            for o in g:
                o['pieza'], o['movil_i'] = n, i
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


exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'e17000_b.py')).read()) if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'e17000_b.py')) else None

if __name__ in ('estacion', '__main__'):
    if toca('bovedas'):
        bovedas()
    if toca('plaza'):
        print('nudos, barras', boveda_vidrio())
        plaza()
    if 'resto' in globals():
        resto()
    vista('plaza', 'Plaza y bóveda de vidrio', (21.0, Y1 + 1.6, -316.3), (21.0, Y1 + 1.6 + 10 * math.tan(math.radians(5.2)), -306.3), 53.1,
          'https://commons.wikimedia.org/wiki/File:Madrid-Chamartín-Clara_Campoamor_train_station.01.jpg', '/home/user/qa/e3d/17000/ref/buenas/Madrid-Chamartín-Clara_Campoamor_train_station.01.jpg')
