"""Zaragoza Delicias (Carlos Ferrater y José María Valero, 2003).

Cotas tomadas de los planos que publica el estudio (planta de vestíbulos, sección transversal y las dos
secciones longitudinales, a 7,05 / 2,94 / 3,70 píxeles por metro) y comprobadas en fotografías:
  · Cinco crujías de 21,8 m, L(0)…L(5), y cada una corrida 21,8 m hacia el este respecto de la anterior.
  · Cubierta: triángulos planos y pirámides tumbadas de 43,6 m de base y 21,8 m de fondo, a 45°.
  · Nueve arcos en diagonal de 154 m entre el bloque norte y el doble muro sur. Ni un pilar en los andenes.
  +x es el norte (Ebro), −x el sur (avenida de Navarra), +z el este (salidas), −z el oeste (llegadas).
Registro con las vías: el contorno de OpenStreetMap (vía 23735099) pone la línea L(0) en x = 52,3. La versión anterior
del edificio estaba corrida diez metros hacia el norte respecto de los andenes; aquí se corrige.
La sección da 7,4 m entre andén y vestíbulo; el plano del juego dice 8,0 y manda: por encima del vestíbulo
todas las alturas son las de la sección, medidas desde su suelo.
"""
import math
import os
import sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import ferroviaria as F
import viajeros as J
import taller_est as T                                                      # noqa: E402
from taller_est import *                                                    # noqa: E402,F403
import numpy as np                                                          # noqa: E402

M = 21.8                                                 # crujía
L = lambda k: 52.3 - M * k                               # líneas de crujía, de norte a sur
V = lambda k, j: -224.5 + M * k + 2 * M * j              # vértices de la cubierta sobre L(k)
FIN_E = lambda k: 143.2 + M * k                          # cara de los volúmenes de salidas
POR_E = lambda k: FIN_E(k) + 21.4                        # borde del porche de salidas
PIE_O = lambda k: -238.2 + M * k                         # línea de vidrio de llegadas
FIN_O = lambda k: PIE_O(k) - 12.6                        # cara de los volúmenes de llegadas
INT_O = lambda k: PIE_O(k) + 23.8                        # frente interior de las oficinas de llegadas
P1 = 8.
TECHO, LOSA, CIMA = 27.6, 1.3, 8.35                      # falso techo; sobre él, arranque y cumbre del lucernario
ALTO = 29.3                                              # coronación de los muros
XI, XE = -56.7, -60.3                                    # doble muro sur, caras interior y exterior
VENT = [-69 + 9.68 + 24.2 * i for i in range(8)]         # ejes de los ocho ventanales del muro sur
N0, NE, NV = 52.3, 70.9, 69.0                            # bloque norte: cara interior, vuelo de losas y vidrio
GS = -51.9                                               # borde de la galería sur
Z0N, Z1N = -238.2, 120.4                                 # extremos del bloque norte
PLANTAS = [13.07, 16.8, 20.3, 23.8, 27.6]                # forjados del bloque norte

BLANCO, NEGRO = [.8, .79, .76], [.02, .021, .023]
GRANATE, ROJO = [.17, .008, .018], [.36, .01, .022]
GRIS = [.40, .42, .43]


def materiales():
    material_propio('techo-delicias', 'pintura', color=[.50, .42, .315], rug=[.2, .33], losa=[M / 12, M / 24], junta=.005,
                    rejunte=[.10, .078, .055], macro=.05, tono_losa=.035, f0=.05, media=[.49, .41, .31])
    material_propio('junta-delicias', 'acero-pintado', color=[.081,.059,.039],
                    rug=[.32,.54], metal=.38)
    material_propio('aluminio-ocre', 'acero-pintado', color=[.46,.337,.187],
                    rug=[.25,.41], metal=.52)
    material_propio('hormigon-delicias', 'hormigon', color=[1.42, 1.36, 1.22], losa=[2.42, 1.21], junta=.009,
                    rejunte=[.33, .30, .25], macro=.12, tono_losa=.05, rug=[.6, .95])
    material_propio('hormigon-oscuro', 'hormigon', color=[.62, .62, .62], losa=[2.42, 1.21], junta=.01, rejunte=[.1, .1, .1])
    material_propio('cuarcita', 'granito', mapas='co', color=[.52, .53, .55], rug=[.2, .42], losa=[1.2, .6], junta=.006, traba=.37,
                    rejunte=[.045, .045, .047], macro=.12, tono_losa=.2, pisado=.12)
    material_propio('borde-anden', 'granito', color=[1.42, 1.36, 1.22], rug=[.4, .75], losa=[1.2, .95], junta=.007,
                    rejunte=[.2, .19, .17], macro=.12, tono_losa=.07)
    material_propio('panel-crema', 'pintura', color=[.62, .46, .25], rug=[.36, .5], losa=[2.42, 1.21], junta=.01, rejunte=[.16, .115, .06],
                    tono_losa=.03, media=[.62, .46, .25])
    material_propio('acero-negro', 'pintura', color=[.021, .02, .02], rug=[.32, .5], metal=.35, losa=[3., .87], junta=.012,
                    rejunte=[.004, .004, .004], tono_losa=.22, macro=.25, media=[.021, .02, .02], f0=.06)
    material_propio('madera-hotel', 'madera', color=[1.0, .78, .55], losa=[1.21, 2.4], junta=.005, rejunte=[.2, .1, .03], tono_losa=.11,
                    rug=[.3, .55])
    material_propio('marmol-verde', 'granito', mapas='co', color=[.62, .78, .74], rug=[.2, .45], losa=[.95, 30], junta=.012,
                    rejunte=[.02, .025, .025], macro=.35, tono_losa=.32)
    material_propio('chapa-cubierta', 'pintura', color=[.62, .65, .68], rug=[.35, .55], losa=[.45, 40], junta=.03,
                    rejunte=[.3, .32, .34], tono_losa=.03, media=[.6, .63, .66])
    material_propio('policarbonato-delicias', 'policarbonato', color=[.96, .885, .715], opacidad=.44, transmite=.65, media=[.69,.55,.365])
    material_propio('vidrio-verde', 'vidrio', color=[.62, .86, .78], opacidad=.24, transmite=.62)
    material_propio('losa-via', 'hormigon', color=[.55, .50, .43], rug=[.7, 1], macro=.3, losa=[6, 30], junta=.02, rejunte=[.08, .07, .06])


def malla(mat=None):
    return Malla(mat)


def pano(a, b, y0, y1, g=.35, huecos=(), mat='hormigon-delicias', **k):
    """Muro con huecos pelados [(s, y, w, h)…]; `s` centro desde a, `y` absoluta."""
    hs = [dict(ventana(s, w, h, y - y0, abierta=True, vierteaguas=False), puerta=y <= y0 + 1e-6) for s, y, w, h in huecos]
    return muro(a, b, y0, y1, g, hs, material=mat, bisel=.012, **k)


# ------------------------------------------------------------------ cubierta
def lucernario():
    """Pirámide tumbada en el origen: base de (0,0) a (0,2M), vértice en (−M, M). y = 0 en el falso techo."""
    pie = [(0, 0), (-M, M), (0, 2 * M)]
    H = lambda x, z: LOSA + (CIMA - LOSA) * max(0., (min(z, 2 * M - z) + x)) / M       # altura del plano de vidrio
    # Policarbonato celular en los dos faldones y en el hastial
    v = malla('policarbonato-delicias')
    A, B, C, Q = (0, LOSA, 0), (0, LOSA, 2 * M), (-M, LOSA, M), (0, CIMA, M)
    v.cara([A, Q, C]); v.cara([Q, B, C]); v.cara([B, Q, A])
    g = v.objeto('lucernario-policarbonato', luz=0, parte='cover')
    # Costillas, correas y barrotes, por debajo del vidrio
    m = malla()
    seg = []
    paso = M / 12
    for i in range(1, 36):
        u = paso * i / 3
        r = u * 1.7
        p = (-M + u, M - u)
        q = (-M + r, M) if r <= M else (0, (M - u) * (1 + 1 / .7))
        seg.append((p, q, (.12, .24) if i % 3 == 0 else (.035, .06)))
    for i in range(1, 10):
        t = i * 2.18
        seg.append(((0, t), (t - M, M), (.07, .11)))
    for (x0, z0), (x1, z1), (w, h) in seg:
        for s in (0, 1):
            a, b = (z0, z1) if not s else (2 * M - z0, 2 * M - z1)
            barra(m, (x0, H(x0, a) - h / 2 - .02, a), (x1, H(x1, b) - h / 2 - .02, b), [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)])
    barra(m, (-M + .6, LOSA + .05, M), (0, CIMA - .3, M), 'caja320x420')
    # Hastial: montantes y triangulación
    for i in range(1, 16):
        z = i * M / 8
        h = H(0, z)
        barra(m, (-.14, .3, z), (-.14, h - .1, z), 'caja90x140' if i % 2 == 0 else 'caja50x80')
    for s in (-1, 1):
        barra(m, (-.16, LOSA, M + s * M), (-.16, CIMA - .15, M), 'caja160x240')
        for i in range(1, 4):
            a, b = M + s * M * (1 - i / 4), M + s * M * (1 - (i + .5) / 4)
            barra(m, (-.16, .4, a), (-.16, H(0, b) - .1, b), 'caja60x60')
    # Cordones de borde, retranqueados del falso techo
    for s in (-1, 1):
        a, b = np.array((-.1, M + s * (M - 1.3))), np.array((-M + 1.25, M))
        barra(m, (a[0], .92, a[1]), (b[0], .92, b[1]), 'caja420x560')
        for i in range(12):                                       # patas y tirantes entre el cordón y el canto del techo
            t = (i + .5) / 12
            c = a + (b - a) * t
            e = c + np.array((-.62, s * .62))
            barra(m, (c[0], .7, c[1]), (e[0], .12, e[1]), 'caja50x50')
    g += m.objeto('lucernario-estructura', material='acero-pintado', tinte=[2.0, 2.0, 1.95], luz=0, parte='cover')
    # En la vista interior de la Film Office se distinguen los dos órdenes
    # de lamas y los diagonales del enrejado, además de las costillas de carga.
    r = malla('aluminio-ocre')
    for s in (-1, 1):
        for i in range(1, 25):
            d = M*i/25
            a, b = (-M+d, M), (-.12, M+s*d)
            barra(r, (a[0],H(*a)-.29,a[1]), (b[0],H(*b)-.29,b[1]),
                  'pletina39x79')
        for i in range(1, 11):
            a,b = (-M*i/11, M), (-M*i/11, M+s*(M-M*i/11-.12))
            barra(r, (a[0],H(*a)-.398,a[1]), (b[0],H(*b)-.398,b[1]),
                  'pletina51x116')
        for i in range(1, 22):
            z = M+s*i*M/22
            h = H(0.,z)-.19
            if h > 1.53:
                barra(r, (-.172, h, z), (-.172, .3, z+s*M/22), 'pletina45x68')
        for i in range(17):
            t = (i+.5)/17
            z = M+s*t*(M-.64)
            barra(r, (-M*(1-t),.13,z), (-M*(1-t)+.37,.91,z-s*.32),
                  'pletina51x54')
    g += r.objeto('enrejado transversal del lucernario', luz=0, parte='cover')
    # Canto oscuro del hueco y fondo de la cámara
    d = malla('acero-pintado')
    for s in (-1, 1):
        a, b = (0, M + s * M), (-M, M)
        n = (-.7071 * -1, s * -.7071)
        for y0, y1 in ((-.03, .1),):
            q = [(a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1])]
            d.cara(q if s > 0 else q[::-1])
        q = [(a[0], .1, a[1]), (b[0], .1, b[1]), (b[0], LOSA, b[1]), (a[0], LOSA, a[1])]
        d.cara(q if s > 0 else q[::-1])
        q = [(0, LOSA - .02, M + s * M), (-M, LOSA - .02, M), (-M + 1.5, LOSA - .02, M), (0, LOSA - .02, M + s * (M - 1.5))]
        d.cara(q if s < 0 else q[::-1])
    d.caja(-.1, 0, -.03, .3, 0, 2 * M)
    g += d.objeto('lucernario-canto', tinte=[.34, .33, .32], luz=0, parte='cover')
    # Lamas horizontales en el plano del techo
    lam = malla('aluminio')
    n = 42
    for i in range(n):
        x = -(i + .55) * M / n
        l = M + x - .3
        if l > .25:
            lam.caja(x - .014, x + .014, .02, .21, M - l, M + l, 0, '-z +z')
    g += lam.objeto('lucernario-lamas', luz=0, parte='cover', tinte=[1.05, 1.05, 1.04], material='aluminio')
    # Focos colgados del canto recto
    f = malla('acero-negro')
    for i in range(8):
        z = 2.7 + i * 5.45
        f.torno([(0, -.34), (.11, -.34), (.13, -.2), (.09, -.06), (0, -.06)], -.18, z, 10)
        f.caja(-.2, -.16, -.08, .1, z - .02, z + .02)
    g += f.objeto('focos-techo', luz=0, parte='cover')
    # Remates blancos exteriores
    r = malla('pintura')
    for p, q, w in ((A, Q, .4), (Q, B, .4), (Q, C, .5), (A, C, .7), (B, C, .7)):
        barra(r, (p[0], p[1] + .07, p[2]), (q[0], q[1] + .07, q[2]), [(-w / 2, -.09), (w / 2, -.09), (w / 2, .05), (-w / 2, .05)])
    g += r.objeto('lucernario-remate', luz=0, parte='cover', tinte=[1.02, 1.02, 1.02])
    return g


def ext_o(k):
    return FIN_O(k) + .3


def ext_e(k):
    return FIN_E(k) - .3


def cubierta():
    with marco(0, 0, 0, TECHO), capa(nivel='P0', parte='cover'):
        g = lucernario()
        repetir(g, [(L(k), 0, V(k, j)) for k in range(5) for j in range(8)], 'lucernario')
        t, c = malla('techo-delicias'), malla('chapa-cubierta')
        for k in range(5):
            n, s = L(k), L(k + 1)
            for j in range(9):
                a = V(k, j)
                b = a + M
                tri = [(n, a), (s, b), (s, b - 2 * M)]
                piezas = [tri]
                if j == 0:
                    piezas = [[(n, ext_o(k)), (n, a), (s, b), (s, ext_o(k))]]
                if j == 8:
                    if ext_e(k) > a:
                        piezas.append([(n, a), (n, ext_e(k)), (s, ext_e(k)), (s, b)])
                for p in piezas:
                    t.tapa(p, 0, False)
                    c.tapa(p, LOSA + .05, True)
        t.objeto('falso-techo', uv_giro=90, uv_origen=(224.5, -52.3), luz=2.4)
        c.objeto('cubierta-chapa', luz=1, uv_giro=90)
        # Juntas rehundidas del intradós y perfil angular que enmarca los
        # triángulos opacos. Su relieve sigue siendo legible desde un andén.
        juntas = malla('junta-delicias')
        for i in range(1,24):
            x = -M*i/24
            juntas.caja(x-.011,x+.011,-.014,.003,x,-x,0,'+y')
        for i in range(-11,12):
            z = M*i/12
            juntas.caja(-M,-abs(z),-.018,.004,z-.012,z+.012,0,'+y')
        for s in (-1,1):
            barra(juntas, (-M,-.028,s*M), (0,-.028,0), 'pletina69x48')
        juntas.caja(-M,-M+.058,-.053,.009,-M,M)
        unir = juntas.objeto('juntas del falso techo', luz=0)
        repetir(unir, [(L(k),0,V(k,j)) for k in range(5) for j in range(1,9)])
        # Canto de la cubierta entre crujías y canalones
        r = malla('pintura')
        for k in range(1, 5):
            r.caja(L(k) - .25, L(k) + .25, LOSA, LOSA + .22, ext_o(k), ext_e(k - 1))
        r.objeto('canalones', luz=1, tinte=[.9, .92, .95])
    # Arcos
    with capa(nivel='P0', parte='cover', material='pintura', tinte=[1.06, 1.06, 1.05], luz=1):
        m = malla()
        n = 44
        f = lambda s: 28.9 + 13.4 * (1 - (2 * s - 1) ** 2)
        d = 5 * M
        m.extruir(achaflana([(-.46, -.6), (.46, -.6), (.46, .6), (-.46, .6)], .03), [(L(0) - d * i / n, f(i / n), d * i / n) for i in range(n + 1)])
        for k in range(1, 5):
            s = k / 5
            x, z = L(0) - d * s, d * s
            with_y = TECHO + LOSA
            a = .7071
            p = [(x + a * (u + v), z + a * (v - u)) for u, v in ((-.34, -.55), (.34, -.55), (.34, .55), (-.34, .55))]
            m.prisma(p, with_y, f(s) - .5, sin='-y +y')
            m.prisma([(x + (px - x) * 1.7, z + (pz - z) * 1.7) for px, pz in p], with_y, with_y + .5)
        for i in range(3, n - 2, 5):                       # balizas y puntos de anclaje sobre el arco
            s = i / n
            m.caja(L(0) - d * s - .06, L(0) - d * s + .06, f(s) + .6, f(s) + .82, d * s - .06, d * s + .06)
        g = m.objeto('arco')
        repetir(g, [(0, 0, V(0, j)) for j in range(9)], 'arco')
        ap = malla('hormigon-delicias')
        for x in (L(0) + .5, L(5) - 1.6):
            ap.prisma(rect(0, 0, 2.6, 2.6, 45), TECHO - .2, ALTO + 1.0)
            break
        g = ap.objeto('arranque-arco', tinte=None, luz=1)
        repetir(g, [(L(0) + .6, 0, V(0, j) - .6) for j in range(9)] + [(L(5) - 1.4, 0, V(0, j) + d + 1.4) for j in range(9)], 'arranque-arco')


# ------------------------------------------------------------------ doble muro sur
LETRAS = {
    'E': [[(0, 0), (0, 1), (.62, 1)], [(0, .52), (.55, .52)], [(0, 0), (.62, 0)]],
    'T': [[(0, 1), (.7, 1)], [(.35, 0), (.35, 1)]],
    'A': [[(0, 0), (.38, 1), (.76, 0)], [(.13, .33), (.63, .33)]],
    'I': [[(0, 0), (0, 1)]],
    'N': [[(0, 0), (0, 1), (.7, 0), (.7, 1)]],
    'Z': [[(0, 1), (.68, 1), (0, 0), (.68, 0)]],
    'L': [[(0, 1), (0, 0), (.55, 0)]],
}


def _arco(cx, cy, r, a0, a1, n=14, k=1.):
    return [(cx + r * k * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


LETRAS['O'] = [_arco(.5, .5, .5, 0, 360, 28)]
LETRAS['C'] = [_arco(.5, .5, .5, 48, 312, 22)]
LETRAS['G'] = [_arco(.5, .5, .5, 48, 360, 24) + [(.62, .5)]]
LETRAS['S'] = [_arco(.36, .745, .255, 30, 270, 14, 1.25) + _arco(.36, .245, .245, 90, -150, 14, 1.35)]
LETRAS['R'] = [[(0, 0), (0, 1), (.36, 1)] + _arco(.36, .74, .26, 90, -90, 10) + [(0, .48)], [(.34, .48), (.66, 0)]]
LETRAS['D'] = [[(0, 0), (0, 1), (.25, 1)] + _arco(.25, .5, .5, 90, -90, 14, .95) + [(0, 0)]]


def muro_sur():
    z0, z1 = PIE_O(4) - 12.6, FIN_E(4)
    h_int = [(z - z0, P1 + 1.0, 19.36, 3.4) for z in VENT] + [(z - z0, 3.4, 19.36, 3.2) for z in VENT]
    h_int += [(z - z0, P1, 2.9, 2.9) for z in (166.5, 178.2, 207)] + [(z - z0, P1, 2.9, 2.9) for z in (-128, -141)]
    with capa(nivel='P0', parte='cover', luz=3):
        # muro interior: exterior de la pieza hacia la nave (+x)
        L_ = z1 - z0
        pano((XI, z1), (XI, z0), -.9, TECHO + .9, .35, [(L_ - s, y, w, h) for s, y, w, h in h_int], nombre='muro-sur-interior')
        # muro exterior con el gran ventanal corrido
        g0, g1 = VENT[0] - 9.68, VENT[7] + 9.68
        hz = [((g0 + g1) / 2 - z0, 3.3, g1 - g0, 9.5)]
        pano((XE, z0), (XE, z1), -5.6, ALTO, .35, hz, nombre='muro-sur-exterior')
        m = malla('hormigon-delicias')
        m.caja(XE, XI, TECHO + .8, TECHO + .95, z0, z1, 0, '-x')
        m.caja(XE, XE + .35, ALTO - .02, ALTO + .06, z0, z1, .01)
        m.caja(XE, XI, -5.6, ALTO, z0, z0 + .35, .012)
        m.caja(XI - 3.25, XI - .35, -5.6, P1 + .0, z1 - .35, z1)
        # machones entre ventanales y forjados de la cámara
        for i in range(9):
            z = g0 - 2.42 + 24.2 * i
            if 0 < i < 8:
                m.caja(XE + .75, XI - .3, .1, TECHO, z - 2.42, z + 2.42, .015, '+x')
            else:
                w = .4 if i == 0 else -.4
                m.caja(XE + .35, XI - .3, .1, TECHO, z + 2.42 * (1 if i == 0 else -1) - .3, z + 2.42 * (1 if i == 0 else -1), .015, '+x')
        m.caja(XE + .5, XI - .35, 12.8, 13.1, z0 + .4, z1 - .4)
        m.objeto('camara-sur')
        s = malla('cuarcita')
        s.tapa([(XE + .45, z0 + .35), (XI - .35, z0 + .35), (XI - .35, z1 - .35), (XE + .45, z1 - .35)], P1, True)
        s.objeto('suelo-camara-sur', luz=2, uv_giro=90)
        f = malla('hormigon-delicias')
        f.caja(XE + .5, XI - .35, P1 - .45, P1 - .01, z0 + .35, z1 - .35, 0)
        f.caja(XE + .5, XI - .35, 2.9, 3.3, z0 + .35, z1 - .35, 0)
        f.objeto('forjado-camara-sur', luz=2)
    with capa(nivel='P0', parte='cover', luz=0):
        # Muro cortina exterior: montantes de acero negro cada 4,84 m, dos alturas
        a, v = malla('acero-negro'), malla('vidrio')
        n = 39
        for i in range(n + 1):
            z = g0 + (g1 - g0) * i / n
            a.caja(XE + .02, XE + .34, 3.3, 12.8, z - .11, z + .11, .006, '-y +y')
        for y in (3.3, 7.72, 12.55):
            a.caja(XE + .04, XE + .32, y, y + .25, g0, g1, .006, '-z +z')
        for i in range(n):
            z = g0 + (g1 - g0) * i / n
            for lo, hi, br in ((3.55, 7.72, 1.15), (7.97, 12.55, 3.35)):
                zz = z + 4.84 * (.36 if i % 2 else .64)
                a.caja(XE + .16, XE + .24, lo + br - .035, lo + br + .035, z + .1, z + 4.74, 0, '-z +z')
                y0, y1 = (lo + br, hi) if br < 2 else (lo, lo + br)
                a.caja(XE + .16, XE + .24, y0, y1, zz - .035, zz + .035, 0, '-y +y')
        a.objeto('muro-cortina-sur', material='acero-negro')
        v.cara([(XE + .2, 3.3, g0), (XE + .2, 3.3, g1), (XE + .2, 12.8, g1), (XE + .2, 12.8, g0)])
        # Carpintería interior blanca: cuatro hojas y montante alto
        c = malla('aluminio')
        for z in VENT:
            for y, h in ((P1 + 1.0, 3.4), (3.4, 3.2)):
                x0, x1 = XI - .24, XI - .16
                for q in range(9):
                    w = .05 if q % 2 else .09
                    zz = z - 9.68 + q * 2.42
                    c.caja(x0, x1, y, y + (h if q % 2 == 0 else h * .72), zz - w / 2, zz + w / 2, 0, '-y +y')
                for yy in (y, y + h * .72, y + h - .07):
                    c.caja(x0, x1, yy, yy + .07, z - 9.68, z + 9.68, 0, '-z +z')
                v.cara([(XI - .2, y, z - 9.68), (XI - .2, y, z + 9.68), (XI - .2, y + h, z + 9.68), (XI - .2, y + h, z - 9.68)])
        c.objeto('carpinteria-sur', tinte=[1.05, 1.05, 1.03])
        v.objeto('vidrio-sur')
        # ESTACION ZARAGOZA DELICIAS, en pletina de acero separada del muro
        r = malla('acero-negro')
        z = g0 + .2
        for palabra in ('ESTACION', 'ZARAGOZA', 'DELICIAS'):
            for ch in palabra:
                for tr in LETRAS[ch]:
                    p = [(XE - .28, 14.55 + 2.5 * y, z + 2.5 * x) for i, (x, y) in enumerate(tr) if not i or math.dist(tr[i - 1], (x, y)) > .01]
                    r.extruir([(-.055, -.09), (.055, -.09), (.055, .09), (-.055, .09)], p, (-1, 0, 0))
                    for q in (p[0], p[-1]):
                        r.caja(XE - .28, XE, q[1] - .02, q[1] + .02, q[2] - .02, q[2] + .02)
                z += 6.62
            z += 6.62 * 1.95
        r.objeto('rotulo-sur')
    # Pasadores del encofrado, a la vista en los dos muros
    p = malla('negro')
    for x, s, zz, ys in ((XI + .004, 1, np.arange(z0 + 24.6, z1, 1.21), (.5, 1.7, 2.9, 7.0, 13.9, 15.1, 16.3)),
                         (XE - .004, -1, np.arange(z0 + .6, z1, 1.21), (14.0, 15.2, 16.4, 17.6, 18.8, 21.2))):
        for y in ys:
            for z in zz:
                q = [(x, y + .028 * math.cos(a), z + .028 * math.sin(a)) for a in (0, 1.57, 3.14, 4.71)]
                p.cara(q if s < 0 else q[::-1])
    p.objeto('pasadores', nivel='P0', parte='cover', luz=0)


def galeria_sur():
    """Galería volada sobre el andén 1, de un vestíbulo al otro."""
    x0, x1, z0, z1 = XI, GS, -108.6, 159.4
    with capa(nivel='P1', parte='base'):
        # El pavimento continuo se coloca en vestibulos() para evitar dos caras coplanarias.
        m = malla('hormigon-delicias')
        m.caja(x0, x1, P1 - .42, P1 - .01, z0, z1, 0, '+y')
        m.caja(x1 - .55, x1 - .12, P1 - .95, P1 - .4, z0, z1, .01, '+y')
        for z in np.arange(z0 + 6, z1, 12.1):
            m.caja(x0, x1 - .5, P1 - .85, P1 - .4, z - .2, z + .2, .01, '+y -x')
        m.objeto('forjado-galeria-sur')
        b = malla('panel-crema')
        b.caja(x1 - .1, x1 + .06, P1 - 1.42, P1 + 1.0, z0, z1, .012)
        b.objeto('antepecho-galeria-sur')
    with capa(nivel='P1', parte='base', luz=0):
        r = malla('acero-inox')
        barra(r, (x1 - .02, P1 + 1.09, z0), (x1 - .02, P1 + 1.09, z1), 'tubo50:8')
        r.objeto('pasamanos-galeria-sur')


# ------------------------------------------------------------------ cabeceras
def cab_este():
    with capa(nivel='P1', parte='cover', luz=3):
        for k in range(5):
            xn = L(k) + (.9 if k else 0.)
            xs = L(k + 1) + .9 if k < 4 else XE
            z = FIN_E(k)
            hs = []
            for c in range(4):
                for r in range(7):
                    s = (xn - 2.4 - 4.7 * c - 1.2) - xs
                    hs.append((s, 23.9 - 1.45 * r - .52, 2.4, .52))
            pano((xs, z), (xn, z), 14.1, ALTO, .45, hs, nombre='volumen-salidas')
            v = malla('vidrio-mate')
            for s, y, w, h in hs:
                v.cara([(xs + s - w / 2, y, z - .3), (xs + s + w / 2, y, z - .3), (xs + s + w / 2, y + h, z - .3), (xs + s - w / 2, y + h, z - .3)])
            v.objeto('saeteras', luz=0)
            # costado norte
            za = FIN_E(k - 1) - .45 if k else Z1N
            pano((xn, z), (xn, za), 11.0 if k else P1, ALTO, .45, nombre='costado-salidas')
            c = malla('hormigon-delicias')
            c.caja(xs, xn, ALTO - .02, ALTO + .05, z - .45, z, .01)
            # cuerpo bajo: techo del porche, peto y borde de 3,1 m de canto
            hf = FIN_E(k)
            a, b = L(k + 1) + 3.4, L(k) + (6. if k else -.1)
            c.caja(a, b, 11.0, 14.1, POR_E(k) - .35, POR_E(k), .015)
            c.caja(b - .35, b, 11.0, 14.1, (POR_E(k - 1) if k else z), POR_E(k) - .35, .015, '+z')
            if k == 4:
                c.caja(a, a + .35, 11.0, 14.1, z, POR_E(k) - .35, .015, '+z')
            c.caja(xs + (.35 if k == 4 else 0), xn - .45, 13.6, 14.05, hf - 13, z - .45, 0)
            c.caja(a, b - .35, 13.6, 13.95, z, POR_E(k) - .35, 0)
            c.objeto('porche-salidas')
            t = malla('hormigon-delicias')
            t.tapa([(xs + .1, hf - 13), (xn, hf - 13), (xn, z), (xs + .1, z)], 11.02, False)
            t.tapa([(a, z), (b, z), (b, POR_E(k)), (a, POR_E(k))], 11.0, False)
            t.caja(xs + .1, xn, 11.02, 14.1, hf - 13.2, hf - 13, .01)
            t.objeto('vientre-porche', luz=3)
        # el frente de la caseta de porche del extremo sur, ciego
        m = malla('hormigon-delicias')
        m.caja(L(5) + 3.4, L(5) + 11.6, P1, 11.0, POR_E(4) - .4, POR_E(4), .015)
        m.caja(L(5) + 3.4, L(5) + 3.8, P1, 11.0, FIN_E(4), POR_E(4) - .4, .015)
        m.objeto('muro-porche-sur')
    # pilares del porche y luces
    with capa(nivel='P1', parte='cover', luz=0):
        p = malla('hormigon-delicias')
        for k in range(5):
            for dx in (6.5, 15.5):
                p.caja(L(k + 1) + dx - .3, L(k + 1) + dx + .3, P1, 11.0, POR_E(k) - 9.0, POR_E(k) - 8.4, .02)
        p.objeto('pilares-porche')
        l = malla('lampara')
        for k in range(5):
            for i in range(4):
                for q in (4.5, 11.5, 18.5, 24.5):
                    x, z = L(k + 1) + 7.2 + i * 4.8, POR_E(k) - q
                    l.caja(x - .7, x + .7, 10.96, 11.0, z - .1, z + .1, 0, '+y')
        l.objeto('luces-porche')


def lamas_marmol(xa, xb, z, y0, y1):
    """Bandas de mármol verde del frente de llegadas: tres anchos que se repiten y cuatro planos."""
    m, f = malla('marmol-verde'), malla('acero-negro')
    y = y0 + .05
    ser = [(1.02, .06, .0), (.42, .12, .1), (.42, .3, .02), (1.02, .05, .0), (.3, .34, .12), (.72, .1, .03), (.3, .1, .14), (.42, .32, .0)]
    i = 0
    while y < y1 - .25:
        h, hueco, r = ser[i % len(ser)]
        h = min(h, y1 - .03 - y)
        m.caja(xa, xb, y, y + h, z + r, z + r + .05, 0, '-x +x')
        f.caja(xa + .02, xb - .02, y + h - .02, y + h + .03, z + .1, z + .34, 0, '-x +x')
        y += h + hueco
        i += 1
    m.objeto('lamas-marmol', luz=2)
    for q in np.linspace(xa + .1, xb - .1, 9):
        f.caja(q - .05, q + .05, y0, y1, z + .2, z + .42, 0, '-y +y')
    f.objeto('bastidor-lamas', luz=0)
    v = malla('vidrio')
    v.cara([(xb, y0, z + .6), (xa, y0, z + .6), (xa, y1, z + .6), (xb, y1, z + .6)])
    v.objeto('vidrio-lamas', luz=0)


def cab_oeste():
    y0, y1 = 11.8, 29.6
    with capa(nivel='P1', parte='cover', luz=3):
        for k in range(5):
            xn, xs = L(k), (L(k + 1) if k < 4 else XE)
            z, zi = FIN_O(k), INT_O(k)
            c = L(k) - 14.5
            pano((c, z), (xs, z), y0, y1, .45, nombre='volumen-llegadas')
            lamas_marmol(c, xn - .02, z, y0, y1)
            m = malla('hormigon-delicias')
            m.caja(xs, xn, y1 - .3, y1 + .02, z, z + .5, .01)
            m.caja(xs, xn, y0 - .35, y0, z + .02, PIE_O(k) + .5, .015)                       # vientre
            zf = FIN_O(k + 1) if k < 4 else z + .5
            if k < 4:
                m.caja(xs, xs + .45, y0, y1, z + .45, INT_O(k), .012)                       # costado sur
            m.caja(xn - .45, xn, y0, y1, z + .5, (INT_O(k - 1) if k else Z0N + .3), .012) if k == 0 else None
            m.caja(c - .1, c + .1, y0, y1, z + .45, z + 6, 0)
            # forjados de oficinas
            for y in (15.3, 19.05, 22.8):
                m.caja(xs + .4, xn - .4, y, y + .35, z + 1.2, zi - .4, 0)
            m.caja(xs, xn, y0 - .3, y0, PIE_O(k) + .5, zi, .012)
            m.objeto('oficinas-llegadas')
            # frente interior: vidrio y bandas rojas en los dos tercios del sur, liso al norte
            q = xs + (14.7 if k < 4 else 18.3)
            hs = [((xs + q) / 2 + .1 - xs, 11.8, q - xs - .5, 11.5)]
            xx = xs if k < 4 else XI
            hs = [((xx + q) / 2 - xx + .15, 11.8, q - xx - .5, 11.5)]
            pano((xx, zi), (xn, zi), 10.45, TECHO + .9, .4, hs, nombre='frente-llegadas')
            x0, x1 = xx + .4, q - .1
            r, v, al = malla('pintura'), malla('vidrio-verde'), malla('aluminio')
            for i in range(3):
                yb = 11.8 + 3.8 * i
                r.caja(x0, x1, yb, yb + 1.12, zi - .32, zi - .2, .01)
                v.cara([(x0, yb + 1.12, zi - .26), (x1, yb + 1.12, zi - .26), (x1, yb + 3.8, zi - .26), (x0, yb + 3.8, zi - .26)])
                for s in range(4):
                    x = x0 + (x1 - x0) * s / 3
                    al.caja(x - .035, x + .035, yb + 1.12, yb + 3.8, zi - .31, zi - .21, 0, '-y +y')
                for yy in (yb + 1.12, yb + 3.74):
                    al.caja(x0, x1, yy, yy + .06, zi - .31, zi - .21, 0, '-x +x')
            r.objeto('bandas-rojas', tinte=ROJO + [], luz=2)
            v.objeto('vidrio-oficinas', luz=0)
            al.objeto('montantes-oficinas', luz=0)
            # estores y fondo claro de las oficinas
            e = malla('yeso')
            e.cara([(x0, 11.8, zi - 1.6), (x1, 11.8, zi - 1.6), (x1, 23.3, zi - 1.6), (x0, 23.3, zi - 1.6)])
            e.objeto('fondo-oficinas', tinte=[.62, .74, .70], luz=1)
            # costado norte de cada bloque, con las terrazas en bandeja
            if k:
                pano((xn, zi), (xn, INT_O(k - 1)), y0 - .3, TECHO + .9, .4, [(M - 3.2, 11.9 + 3.6 * i, 2.6, 2.6) for i in range(4)], nombre='costado-llegadas')
                t = malla('hormigon-delicias')
                for i in range(4):
                    y = 11.75 + 3.6 * i
                    zc = INT_O(k) - 3.2 - 0.
                    t.caja(xn, xn + 2.2, y - .2, y, zi - 5.2, zi - .6, .01, '-x')
                    t.caja(xn + 2.08, xn + 2.2, y, y + 1.05, zi - 5.2, zi - .6, .01, '-y')
                    t.caja(xn, xn + 2.08, y, y + 1.05, zi - .72, zi - .6, .01, '-y -x')
                    t.caja(xn, xn + 2.08, y, y + 1.05, zi - 5.2, zi - 5.08, .01, '-y -x')
                t.objeto('terrazas', luz=3)
        # testero oeste del bloque norte junto al primer volumen
    with capa(nivel='P1', parte='cover', luz=0):
        l = malla('lampara')
        for k in range(5):
            for i in range(4):
                for q in (3.5, 9.0):
                    x, z = L(k + 1) + 3.4 + i * 5, FIN_O(k) + q
                    l.caja(x - .7, x + .7, y0 - .39, y0 - .35, z - .1, z + .1, 0, '+y')
        l.objeto('luces-llegadas')


# ------------------------------------------------------------------ vestíbulos
def salas(este):
    """Vestíbulos del plano en cada cabecera (cuatro por lado, a caballo de dos crujías)."""
    return [h for h in E.vestibulos if h['level'] == 'P1' and ('este' if este else 'oeste') == h['name'].lower().split()[-1]]


def muesca(f):
    """Hueco de una escalera mecánica en el forjado del vestíbulo: hasta el borde de los andenes. (x0, x1, borde, fondo)"""
    s = 1 if abs(f.get('angle', 0)) < 90 else -1
    h = next(h for h in salas(s > 0) if h['x'] - 10.9 <= f['x'] <= h['x'] + 10.9)
    return f['x'] - 1.95, f['x'] + 1.95, h['z'] - s * h['d'] / 2, f['z'] + s * (f['d'] / 2 - 1.2)


def bordes_nave():
    """Tramos del borde de los vestíbulos sobre los andenes: (x0, x1, z, lado)."""
    r = []
    for este in (True, False):
        for h in salas(este):
            x0, x1 = h['x'] - h['w'] / 2, h['x'] + h['w'] / 2
            if x0 < -40:
                x0 = GS
            if x1 > 40:
                x1 = 43.
            r.append((x0, x1, h['z'] - h['d'] / 2 if este else h['z'] + h['d'] / 2, 1 if este else -1))
    return r


def vestibulos():
    """Un solo suelo escalonado a +8 m: vestíbulos, galería norte y galería sur alrededor del vacío de los andenes."""
    from shapely.geometry import box
    from shapely import set_precision
    from shapely.ops import unary_union
    esc = [f for f in E.elementos if f['kind'] == 'escalator']
    planta = [box(XI, FIN_O(4) - 8, 43., POR_E(4) + 9).intersection(box(XI, FIN_O(4) - 8, L(4), POR_E(4) + 9))]
    for k in range(5):
        planta.append(box(L(k + 1) if k < 4 else XI, FIN_O(k) - 8, L(k), POR_E(k) + 9))
    for h in salas(True) + salas(False):
        planta.append(box(h['x'] - h['w'] / 2, h['z'] - h['d'] / 2, h['x'] + h['w'] / 2, h['z'] + h['d'] / 2))
    planta = unary_union(planta)
    # vacío de la nave, por franjas
    b = bordes_nave()
    vacio = [box(x0, zo, x1, ze) for (x0, x1, ze, _), (_, _, zo, _) in zip(b[:4], b[4:])]
    vacio += [box(m[0], min(m[2:]), m[1], max(m[2:])) for m in map(muesca, esc)]
    vacio += [F.rec(f, .026) for f in E.elementos if f['kind'] == 'lift']
    vacio = unary_union(vacio)
    vacio = vacio.buffer(.03, join_style=2).buffer(-.03, join_style=2)
    suelo = planta.difference(vacio)

    def trozos(pol, paso=43.6):
        for i in range(-3, 3):
            for j in range(-8, 8):
                q = pol.intersection(box(-13.1 + i * paso, -20.7 + j * paso, -13.1 + (i + 1) * paso, -20.7 + (j + 1) * paso))
                # El redondeo de vértices del taller es de 0,05 mm. Un corte
                # exactamente en una esquina puede generar dos bucles iguales.
                q = set_precision(q, .001).simplify(.0005)
                for g in getattr(q, 'geoms', [q]):
                    if g.geom_type == 'Polygon' and g.area > .05:
                        yield g
    with capa(nivel='P1', parte='base'):
        m, u = malla(), malla()
        for g in trozos(suelo):
            c = list(g.exterior.coords)[:-1]
            hs = [list(r.coords)[:-1] for r in g.interiors]
            m.tapa(c, P1, True, hs)
            u.tapa(c, P1 - .6, False, hs)
        m.objeto('suelo-vestibulo', material='cuarcita', luz=4)
        u.objeto('forjado-vestibulo', material='hormigon-oscuro', luz=2)
        # peto crema hacia los andenes, entre muesca y muesca
        t, fr = malla('panel-crema'), malla('hormigon-delicias')
        b_, v = malla('acero-inox'), malla('vidrio')
        for x0, x1, z, s in b:
            mu = sorted(m for m in map(muesca, esc) if x0 < (m[0] + m[1]) / 2 < x1 and abs(m[2] - z) < .1)
            xs = [x0] + [q for m in mu for q in m[:2]] + [x1]
            for p, q in zip(xs[::2], xs[1::2]):
                if q - p > .4:
                    t.caja(p, q, P1 - 1.42, P1 + .16, z - .1, z + .1, .012)
                    baranda(b_, v, (p, z), (q, z), P1 + .16, .9)
            for m in mu:
                for x in m[:2]:
                    fr.cara([(x, P1 - .6, m[2]), (x, P1 - .6, m[3]), (x, P1, m[3]), (x, P1, m[2])])
                    if abs(x - x0) > .5 and abs(x - x1) > .5:
                        baranda(b_, v, (x + (.06 if x > m[0] else -.06), m[2]), (x + (.06 if x > m[0] else -.06), m[3]), P1, 1.05)
        # costados de los escalones entre franjas
        for g in (b[:4], b[4:]):
            for (x0, x1, z, s), (_, _, zz, _) in zip(g, g[1:]):
                t.caja(x0 - .1, x0 + .1, P1 - 1.42, P1 + .16, min(z, zz), max(z, zz), .012)
                baranda(b_, v, (x0, min(z, zz) + .2), (x0, max(z, zz) - .2), P1 + .16, .9)
        t.objeto('peto-vestibulo', luz=4)
        fr.objeto('canto-muesca', luz=2)
        b_.objeto('barandilla-vestibulo', luz=0)
        v.objeto('vidrio-barandilla', luz=0)
        # galería norte: antepecho de hormigón blanco
        a = malla('hormigon-delicias')
        za, zb = b[4][2], b[0][2]
        a.caja(43 - .12, 43 + .12, P1 - 1.42, P1 + 1.0, za, zb, .015)
        a.objeto('antepecho-galeria-norte', luz=4)
        r = malla('acero-inox')
        barra(r, (43., P1 + 1.2, za), (43., P1 + 1.2, zb), 'tubo45:8')
        for z in np.arange(za + .6, zb, 2.42):
            barra(r, (43., P1 + .95, z), (43., P1 + 1.2, z), 'tubo30:6')
        r.objeto('pasamanos-galeria-norte', luz=0)
        solado([(NV - .5, Z0N), (NE + 11.4, Z0N), (NE + 11.4, Z1N), (NV - .5, Z1N)], P1, material='asfalto', nombre='plaza-norte', luz=1, parte='cover')


def baranda(m, v, p, q, y, h=1.05):
    """Barandilla de vidrio con pasamanos de acero inoxidable entre dos puntos (x, z)."""
    p, q = np.array(p, float), np.array(q, float)
    l = np.linalg.norm(q - p)
    if l < .3:
        return
    n = max(1, round(l / 1.5))
    barra(m, (p[0], y + h, p[1]), (q[0], y + h, q[1]), 'tubo48:8')
    for i in range(n + 1):
        a = p + (q - p) * i / n
        barra(m, (a[0], y, a[1]), (a[0], y + h, a[1]), 'pletina60x12')
    d = (q - p) / l * .05
    v.cara([(p[0] + d[0], y + .1, p[1] + d[1]), (q[0] - d[0], y + .1, q[1] - d[1]), (q[0] - d[0], y + h - .1, q[1] - d[1]), (p[0] + d[0], y + h - .1, p[1] + d[1])])


def frentes():
    """Cierres de vidrio de los vestíbulos en la línea de puertas del plano, y laterales escalonados."""
    with capa(nivel='P1', parte='cover', luz=0):
        a, v = malla('acero-negro'), malla('vidrio')

        def frente(p, q, y1, puerta=None):
            p, q = np.array(p, float), np.array(q, float)
            l = np.linalg.norm(q - p)
            n = max(1, round(l / 1.62))
            u = (q - p) / l
            for i in range(n + 1):
                c = p + u * l * i / n
                libre = puerta is not None and abs(l * i / n - puerta) < 2.5
                barra(a, (c[0], P1 + (2.55 if libre else 0), c[1]), (c[0], y1, c[1]), 'caja70x140', arriba=(u[0], 0, u[1]))
            for y in (P1 + .05, P1 + 2.6, y1 - .06):
                tr = [(0, l)] if puerta is None or y > P1 + 2 else [(0, puerta - 2.5), (puerta + 2.5, l)]
                for s0, s1 in tr:
                    if s1 - s0 > .2:
                        c, d = p + u * s0, p + u * s1
                        barra(a, (c[0], y, c[1]), (d[0], y, d[1]), 'caja140x80')
            tr = [(0, l, P1, y1)] if puerta is None else [(0, puerta - 2.5, P1, y1), (puerta + 2.5, l, P1, y1), (puerta - 2.5, puerta + 2.5, P1 + 2.6, y1)]
            for s0, s1, lo, hi in tr:
                if s1 - s0 > .1:
                    c, d = p + u * s0, p + u * s1
                    v.cara([(c[0], lo, c[1]), (d[0], lo, d[1]), (d[0], hi, d[1]), (c[0], hi, c[1])])
        for k in range(5):
            # salidas: frente de cada crujía bajo su volumen, con el cancel de entrada junto al escalón
            x0, x1, ze, zd = (L(k + 1) if k < 4 else XI), L(k), FIN_E(k) - .6, 156 + M * k
            frente((x0, ze), (x1, ze), 11.0, 3.4)
            if k < 4:
                frente((x0, ze), (x0, FIN_E(k + 1) - .6), 11.0)
                frente((x0, zd), (x0 + 6.4, zd), 11.0, 3.0)
                frente((x0 + 6.4, zd), (x0 + 6.4, ze), 11.0)
            # llegadas: frente liso y puerta en el costado de cada escalón
            zo = PIE_O(k)
            frente((x1, zo), (x0, zo), 11.5, None if k < 4 else 9.)
            if k < 4:
                frente((x0, zo), (x0, PIE_O(k + 1)), 11.5, -226 + M * k - zo)
        a.objeto('carpinteria-vestibulos')
        v.objeto('vidrio-vestibulos')


# P03, cinco casetas de dos alturas. La crujía central se estrecha entre
# los ejes efectivos de ascensor y escalera, que difieren de los de proyecto.
CAJAS_E = [(35.6, 46.7, 94.2, 115.3), (14.2, 24.7, 116.1, 137.4),
           (-5.06, .23, 138.1, 159.2), (-30.5, -22.6, 160., 178.8),
           (-51.6, -40.5, 181.4, 202.6)]


def cajas_interiores():
    """Casetas de los vestíbulos: base de panel crema y friso alto de vidrio verde, 6,1 m en total."""
    with capa(nivel='P1', parte='services', luz=3):
        t, v, al, r, bl = malla('panel-crema'), malla('vidrio-verde'), malla('aluminio'), malla('pintura'), malla('yeso')
        lista = [(x0, x1, z0, z1, 1) for x0, x1, z0, z1 in CAJAS_E]
        lista += [(L(k+1)+.8, L(k)-1.2, PIE_O(k)+.4, PIE_O(k)+9.4, -1) for k in range(5)]
        for x0, x1, z0, z1, s in lista:
            y1 = 10.85
            cx = (x0 + x1) / 2
            # base con un frente abierto hacia la entrada
            t.caja(x0, x1, P1, y1, z0, z0 + .15, .01, '-y')
            t.caja(x0, x0 + .15, P1, y1, z0 + .15, z1, .01, '-y')
            t.caja(x1 - .15, x1, P1, y1, z0 + .15, z1, .01, '-y')
            f = z1 - .15
            t.caja(x0 + .15, x0 + 2.2, P1, y1, f, z1, .01, '-y')
            t.caja(x1 - 2.2, x1 - .15, P1, y1, f, z1, .01, '-y')
            t.caja(x0 + 2.2, x1 - 2.2, P1 + 2.75, y1, f, z1, .01)
            v.cara([(x0 + 2.2, P1, f + .07), (x1 - 2.2, P1, f + .07), (x1 - 2.2, P1 + 2.75, f + .07), (x0 + 2.2, P1 + 2.75, f + .07)])
            for q in np.linspace(x0 + 2.2, x1 - 2.2, max(3, round((x1 - x0 - 4.4) / 2.1))):
                al.caja(q - .03, q + .03, P1, P1 + 2.75, f + .02, f + .12, 0)
            # forjado intermedio, blanco, volado 30 cm
            bl.caja(x0 - .3, x1 + .3, y1, y1 + .38, z0 - .3, z1 + .3, .02)
            bl.caja(x0 - .3, x1 + .3, 14.1 - .3, 14.1, z0 - .3, z1 + .3, .02)
            # friso de vidrio
            a, b = y1 + .38, 13.8
            for p, q in (((x0, z0), (x1, z0)), ((x1, z0), (x1, z1)), ((x1, z1), (x0, z1)), ((x0, z1), (x0, z0))):
                v.cara([(p[0], a, p[1]), (q[0], a, q[1]), (q[0], b, q[1]), (p[0], b, p[1])])
                l = math.dist(p, q)
                n = max(2, round(l / 2.42))
                for i in range(n + 1):
                    c = (p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n)
                    al.caja(c[0] - .025, c[0] + .025, a, b, c[1] - .025, c[1] + .025, 0, '-y +y')
            bl.caja(x0 + 1.5, x1 - 1.5, y1 + .38, 13.8, z0 + 2.5, z1 - 2.5, 0)
        t.objeto('casetas-base')
        bl.objeto('casetas-forjado', tinte=[1.05, 1.05, 1.02])
        v.objeto('casetas-vidrio', luz=0)
        al.objeto('casetas-carpinteria', luz=0)
    with capa(nivel='P1', parte='services', luz=0):
        l = malla('lampara')
        for x0, x1, z0, z1, s in lista:
            for q in np.arange(z0 + 2.2, z1 - 1, 2.6):
                l.caja(x0 + 1, x1 - 1, 10.8, 10.84, q - .05, q + .05, 0, '+y')
                l.caja(x0 + .6, x0 + .7, 13.7, 13.76, q - 1, q + 1, 0, '+y')
        l.objeto('casetas-luz')


def torres_ascensor():
    """Torres de chapa de acero negra de 3 × 3 m, seis metros por encima del vestíbulo."""
    with capa(nivel='P1', parte='base', luz=0):
        for f in E.elementos:
            if f['kind'] != 'lift':
                continue
            with marco(f['x'], f['z']):
                m = malla('acero-negro')
                w = 1.51
                # Puertas a cada extremo, para el paso de la cabina del visor.
                for sx in (-1, 1):
                    m.caja(sx * w, sx * (w - .08), 0, 14.1, -w, w, .01)
                for sz in (-1, 1):
                    z = sz * w
                    zz = (z, z - sz * .08)
                    m.caja(-w + .08, -.8, 0, 14.1, *zz, .01, '-x')
                    m.caja(.8, w - .08, 0, 14.1, *zz, .01, '+x')
                    for a, b in ((2.3, P1), (P1+2.3, 14.1)):
                        if b - a > .05:
                            m.caja(-.8, .8, a, b, *zz, .01, '-x +x')
                m.caja(-w, w, 14.05, 14.15, -w, w, .01)
                m.objeto('torre-ascensor', nivel='P1')
                s = malla('indicador-via')
                s.caja(-.2, .2, P1 + 2.3, P1 + 2.62, w + .005, w + .03)
                s.caja(-.2, .2, 2.3, 2.62, -w - .03, -w - .005)
                s.objeto('placa-ascensor', tinte=[18., .4, .45])
                r = malla('tipografia')
                F.texto(r, '↕', 0., P1+2.36, w+.034, .25)
                F.texto(r, '↕', 0., 2.36, -w-.034, .25, giro=180)
                r.objeto('pictograma de ascensor', luz=0)


# ------------------------------------------------------------------ bloque norte
def bloque_norte():
    x = N0
    bays = [(V(0, j), V(0, j + 1)) for j in range(-1, 8)]
    with capa(nivel='P1', parte='cover', luz=3):
        # Muro del fondo por encima del hotel y testeros
        c = malla('hormigon-delicias')
        c.caja(x, x + .35, PLANTAS[3] + .55, TECHO + 1.2, INT_O(0), Z1N, .01, '+x')
        c.caja(x, NV, P1, PLANTAS[4] + .9, Z1N - .4, Z1N, .012)
        c.caja(x, N0 + 8.2, P1, PLANTAS[4] + .9, Z0N, Z0N + .4, .012)
        c.caja(x - .0, x + .35, PLANTAS[0] - .1, TECHO, Z1N, FIN_E(0) - .4, .01)
        # pilares apantallados bajo cada vértice de la cubierta
        for j in range(9):
            z = V(0, j)
            if INT_O(0) + 1 < z:
                c.prisma(redondea(rect(x - .75, z, .95, 1.15), .12, 3), P1, TECHO, sin='-y +y')
        # forjados del hotel que asoman: impostas de hormigón
        for y in PLANTAS[:4]:
            c.caja(x - .5, x + 1.2, y - .27, y + .12, INT_O(0), Z1N - .4, .012)
        c.objeto('hotel-hormigon')
        g = malla('pintura')
        g.caja(x - .34, x - .22, 11.0, PLANTAS[0] - .27, INT_O(0), Z1N - .4, .01)
        g.objeto('banda-granate', tinte=GRANATE)
    w, wm, vi, ro, al, fo = malla('madera-hotel'), malla('hormigon-delicias'), malla('vidrio'), malla('pintura'), malla('aluminio'), malla('yeso')

    def ventanal(z0, z1, y0, y1, xf, rojo=()):
        """Banda de ventanas: marco claro, hojas de ~1,35 m y paños rojos arriba o abajo."""
        n = max(2, round((z1 - z0) / 1.36))
        xr = xf + .1
        vi.cara([(xr, y0, z0), (xr, y0, z1), (xr, y1, z1), (xr, y1, z0)])
        for q in range(n + 1):
            z = z0 + (z1 - z0) * q / n
            e = .055 if q % 3 == 0 else .03
            al.caja(xf + .04, xf + .16, y0, y1, max(z0, z - e), min(z1, z + e), 0, '-y +y')
        for y in (y0, y1 - .09):
            al.caja(xf + .03, xf + .17, y, y + .09, z0, z1, 0, '-z +z')
        for a, b, arriba in rojo:
            za, zb = z0 + (z1 - z0) * a, z0 + (z1 - z0) * b
            ya, yb = (y1 - .95, y1 - .09) if arriba else (y0 + .09, y0 + .95)
            ro.caja(xf + .06, xf + .12, ya, yb, za + .05, zb - .05, 0, '+x')
        for y in ((y0 + .95) if not any(r[2] for r in rojo) else (y1 - .95),):
            al.caja(xf + .05, xf + .15, y - .03, y + .03, z0, z1, 0, '-z +z')
        fo.cara([(xf + 1.5, y0, z0), (xf + 1.5, y0, z1), (xf + 1.5, y1, z1), (xf + 1.5, y1, z0)])

    P = PLANTAS
    pisos = [(P[0] + .12, P[1] - .27), (P[1] + .12, P[2] - .27), (P[2] + .12, P[3] - .27)]
    for i, (za, zb) in enumerate(bays):
        for tramo in range(2):
            z = za + .7 + tramo * M
            fin = min(za + (tramo + 1) * M - (.7 if tramo else 0), Z1N - .5)
            if z < INT_O(0) or fin - z < 9:
                continue
            m = 'AB'[(i + tramo) % 2]
            l = fin - z
            # columna de ventanas de tres plantas con paños rojos, sin volar
            for p, (a, b) in enumerate(pisos):
                ventanal(z, z + 5.3, a, b, x, [(.0, .33, p == 1)] + [(.33, 1., True)] if p != 1 else [(0, .62, True), (.7, 1., False)])
            wm.caja(x - .1, x + 1, P[0], P[3] + .1, z + 5.3, z + (9.4 if m == 'A' else 6.6), .01, '+x')
            b0, b1 = z + (9.4 if m == 'A' else 6.6), fin
            wa, wb = b0 + 1.6, b1 - (4.6 if m == 'A' else 2.6)                     # caja que vuela
            # fondo de madera
            w.caja(x + .02, x + .5, P[0] + .1, P[3] + .55, b0, b1, 0, '+x')
            vu = x - 2.25
            if m == 'A':
                orden = ('v', 'm', 'v')
            else:
                orden = ('m', 'v', 'm')
            for p, (a, b) in enumerate(pisos):
                y0, y1 = (a - .39 if p == 0 else a - .2), b + .2
                if orden[p] == 'm':
                    e = b1 if m == 'A' else wb - (2.2 if p == 2 else 0)
                    w.caja(vu, x + .05, y0, y1 + (.1 if p == 2 else 0), wa, e, .012, '+x')
                    if m == 'B' and p == 0:
                        ventanal(wb + .3, b1 - .3, a, b, x, [(0, .5, True)])
                else:
                    ventanal(wa, wb, a + .1, b, vu, [(.28, .62, p == 0), (.64, .9, p == 0)] if m == 'A' else [(.4, .8, False)])
                    # costados acristalados y losas de la caja
                    for zz in (wa, wb):
                        vi.cara([(vu + .1, a, zz), (x, a, zz), (x, b, zz), (vu + .1, b, zz)])
                        for q in (0, .5):
                            al.caja(vu + .03 + q * 2.1, vu + .1 + q * 2.1, a, b, zz - .035, zz + .035, 0)
                        for yy in (a + .02, a + .95, b - .08):
                            al.caja(vu + .05, x, yy, yy + .06, zz - .03, zz + .03, 0)
                    wm.caja(vu - .03, x + .1, a - .3, a + .06, wa - .05, wb + .05, .012, '+x')
                    wm.caja(vu - .03, x + .1, b, b + .28, wa - .05, wb + .05, .012, '+x')
            if m == 'A':
                ventanal(wb + .5, b1 - .3, pisos[0][0], pisos[0][1], x, [(0, .35, False), (.35, 1, True)])
                ventanal(wb + .5, b1 - .3, pisos[2][0], pisos[2][1], x, [(0, .35, False), (.35, 1, True)])
    with capa(nivel='P1', parte='cover'):
        w.objeto('hotel-madera', luz=4)
        wm.objeto('hotel-losas', luz=3)
        vi.objeto('hotel-vidrio', luz=0)
        ro.objeto('hotel-rojo', luz=2, tinte=ROJO)
        al.objeto('hotel-carpinteria', luz=0, tinte=[1.05, 1.03, .97])
        fo.objeto('hotel-fondo', luz=1, tinte=[.36, .36, .33])
    planta_baja_norte()
    fachada_norte()


def planta_baja_norte():
    """Frente de locales y hotel en la galería, bajo la banda granate, y los locales del plano."""
    x = N0
    with capa(nivel='P1', parte='services', luz=3):
        t, v, al, d = malla('panel-crema'), malla('vidrio'), malla('aluminio'), malla('yeso')
        l = malla('lampara')
        z = INT_O(0) + 1
        i = 0
        while z < Z1N - 6:
            w = (6.05, 9.68, 4.84, 7.26)[i % 4]
            if i == 3:
                # Entrada bajo el primer cuerpo de madera de la fachada larga.
                centro = z + w/2
                J.puerta('P1', x-.117, P1, centro, 2.37, 2.43, -90)
                for a,b in ((z,centro-1.23),(centro+1.23,z+w)):
                    v.cara([(x,P1,a),(x,P1,b),(x,10.7,b),(x,10.7,a)])
                    for u in (a,(a+b)/2,b):
                        al.caja(x-.05,x+.05,P1,10.7,u-.04,u+.04)
                al.caja(x-.06,x+.07,10.50,10.78,z,z+w)
                d.cara([(x+5,P1,z),(x+5,P1,z+w),(x+5,11.,z+w),(x+5,11.,z)])
                objeto('mostrador-info','P1',x+3.82,P1,centro,-90)
                luz_panel(x+2.,10.79,centro,2.1,5.73,lm=9780,color=(1.,.85,.69))
            elif i % 2:
                v.cara([(x, P1, z), (x, P1, z + w), (x, 10.7, z + w), (x, 10.7, z)])
                for q in np.linspace(z, z + w, max(3, round(w / 1.6) + 1)):
                    al.caja(x - .05, x + .05, P1, 10.7, q - .035, q + .035, 0, '-y')
                al.caja(x - .06, x + .06, 10.64, 10.74, z, z + w, 0)
                d.cara([(x + 5, P1, z), (x + 5, P1, z + w), (x + 5, 11, z + w), (x + 5, 11, z)])
                for q in (1.4, 3.2):
                    l.caja(x + q, x + q + .12, 10.6, 10.65, z + .5, z + w - .5, 0, '+y')
            else:
                t.caja(x - .06, x + .1, P1, 11.0, z, z + w, .01, '-y +x')
            t.caja(x - .06, x + .1, 10.7, 11.05, z, z + w, 0) if i % 2 else None
            z += w
            i += 1
        d.tapa([(x, INT_O(0)), (x + 5, INT_O(0)), (x + 5, Z1N - .4), (x, Z1N - .4)], 11.0, False)
        d.tapa([(x, INT_O(0)), (x + 5, INT_O(0)), (x + 5, Z1N - .4), (x, Z1N - .4)], P1 + .005, True)
        # casetas donde el plano pone cafetería, tiendas y aseos
        for f in E.elementos:
            if f['kind'] not in ('cafe', 'retail', 'wc') or f['x'] < 45:
                continue
            x0, x1 = f['x'] - f['w'] / 2, x - .1
            z0, z1 = f['z'] - f['d'] / 2, f['z'] + f['d'] / 2
            y1 = 10.85
            t.caja(x0, x1, P1, y1, z0, z0 + .15, .01, '-y')
            t.caja(x0, x1, P1, y1, z1 - .15, z1, .01, '-y')
            d.caja(x0 - .3, x1, y1, y1 + .3, z0 - .3, z1 + .3, .02, '+x')
            if f['kind'] == 'wc':
                t.caja(x0, x0 + .15, P1, y1, z0 + .15, z1 - .15, .01, '-y')
                for q in (-1.7, 1.7):
                    al.caja(x0 - .03, x0, P1, P1 + 2.1, f['z'] + q - .5, f['z'] + q + .5, .005)
            else:
                n = round(f['d'] / 2.42)
                v.cara([(x0 + .07, P1, z0), (x0 + .07, P1, z1), (x0 + .07, y1, z1), (x0 + .07, y1, z0)])
                for q in range(n + 1):
                    zz = z0 + (z1 - z0) * q / n
                    al.caja(x0, x0 + .14, P1, y1, zz - .04, zz + .04, 0, '-y +y')
                al.caja(x0, x0 + .14, P1 + 2.4, P1 + 2.5, z0, z1, 0)
                for q in np.arange(z0 + 1.5, z1, 2.6):
                    l.caja(x0 + 1, x1 - 1, y1 - .05, y1 - .01, q - .05, q + .05, 0, '+y')
        t.objeto('locales-panel')
        d.objeto('locales-interior', tinte=[1.05, 1.03, 1.0])
        v.objeto('locales-vidrio', luz=0)
        al.objeto('locales-carpinteria', luz=0)
        l.objeto('locales-luz', luz=0)


def fachada_norte():
    """Logias hacia el Ebro: cuatro bandas de losas blancas con pantallas y paños ciegos al tresbolillo."""
    x1, xv = NE, NV
    H = PLANTAS
    with capa(nivel='P1', parte='cover', luz=2):
        c, v, a, n_ = malla('hormigon-delicias'), malla('vidrio'), malla('acero-negro'), malla('yeso')
        # tramos en que se corta la fachada: cada cuerpo sube o baja media imposta
        for i in range(5):
            y = H[i]
            e = (.5, .42) if i < 4 else (.35, .75)
            c.caja(N0 + 1, x1, y - e[0], y + (.3 if i < 4 else e[1]), Z0N, Z1N, .015, '-x')
        c.caja(N0 + .4, x1 - 1.6, H[4] - .4, H[4] + .02, Z0N, Z1N, 0)
        serie = [5, 2, 7, 3, 6, 2, 4, 8, 3, 5]
        for i in range(4):
            y0, y1 = H[i] + .3, H[i + 1] - (.5 if i < 3 else .35)
            z, q = Z0N, i * 3
            # vidrio y carpintería negra
            v.cara([(xv, y0, Z1N), (xv, y0, Z0N), (xv, y1, Z0N), (xv, y1, Z1N)])
            nn = round((Z1N - Z0N) / 1.95)
            for r in range(nn + 1):
                zz = Z0N + (Z1N - Z0N) * r / nn
                a.caja(xv - .05, xv + .07, y0, y1, zz - .045, zz + .045, 0, '-y +y -x')
            for yy in (y0, y1 - .1):
                a.caja(xv - .05, xv + .09, yy, yy + .1, Z0N, Z1N, 0, '-z +z -x')
            while z < Z1N - 1:
                w = serie[q % 10] * 3.63
                e = min(z + w, Z1N - .3)
                c.caja(xv - .1, x1 - .02, y0, y1, z, z + .32, .01, '-y +y')
                if q % 4 == 1:
                    c.caja(x1 - .3, x1, y0 - .02, y1 + .02, z, min(z + 5.45, Z1N), .012, '-y +y')
                elif q % 4 == 3:
                    a.caja(xv, xv + .12, y0, y1, z + .3, min(z + 3.6, Z1N), 0, '-y +y')
                z = e
                q += 1
        c.caja(xv - .1, x1, H[0], H[4], Z0N, Z0N + .35, .01)
        c.caja(xv - .1, x1, H[0], H[4], Z1N - .35, Z1N, .01)
        # planta baja negra, con escaparates
        a.caja(xv - .6, xv - .5, P1, H[0] - .5, Z0N, Z1N, 0)
        for r in range(26):
            zz = Z0N + 6 + r * 13.6
            if zz + 8 < Z1N:
                v.cara([(xv - .45, P1 + .1, zz + 8), (xv - .45, P1 + .1, zz), (xv - .45, 11.3, zz), (xv - .45, 11.3, zz + 8)])
                n_.caja(xv - .5, xv - .2, P1, 11.4, zz + 8, zz + 9, 0)
        # casetones de instalaciones
        for r, zz in enumerate(np.arange(Z0N + 18, Z1N - 14, 43.6)):
            a.caja(N0 + 4 + r % 2 * 3, N0 + 9.5 + r % 2 * 3, H[4], H[4] + 2.9, zz, zz + 8 + r % 3 * 2.5, .01, '-y')
        # fondos claros de las habitaciones
        n_.cara([(xv - 3.5, H[0], Z1N), (xv - 3.5, H[0], Z0N), (xv - 3.5, H[4], Z0N), (xv - 3.5, H[4], Z1N)])
        c.objeto('logias-hormigon')
        v.objeto('logias-vidrio', luz=0)
        a.objeto('logias-carpinteria', luz=0)
        n_.objeto('logias-fondo', tinte=[.5, .5, .48], luz=1)


# ------------------------------------------------------------------ andenes y vía
def andenes():
    F.andenes('P0', 'cuarcita', 'borde-anden', .95, False, base='hormigon-oscuro')
    from shapely.geometry import box
    F.patio('P0', 'losa-via', box(XI, -280., 51.60, 270.))
    F.via('P0', placa=True, suelo='losa-via')
    postes = F.catenaria('P0', paso=43.6, alto=6.12, origen=-14.4)
    F.mobiliario('P0', postes, maximos=5, bancos=5, secciones=True, brazo=3.92, parejas=True)
    with capa(nivel='P0', parte='rails'):
        # andenes laterales bajo las galerías: existen en obra y el plano no los numera
        for x0, x1, xa, s in ((40.8, 51.6, 41.75, -1), (XI, -50.55, -51.5, 1)):
            z0, z1 = -178, 222
            a, b = (xa, x1) if s < 0 else (x0, xa)
            solado([(a, z0), (b, z0), (b, z1), (a, z1)], 0., material='cuarcita', giro=90, origen=(0, -a), nombre='suelo-lateral', luz=4)
            m = malla('borde-anden')
            u, w = (x0, xa) if s < 0 else (xa, x1)
            m.tapa([(u, z0), (w, z0), (w, z1), (u, z1)], 0., True)
            q = u if s < 0 else w
            for x, y0, y1, mat in ((q, -.28, 0, 'borde-anden'), (q - s * .14, -1.0, -.28, 'hormigon-oscuro')):
                p = [(x, y0, z0), (x, y0, z1), (x, y1, z1), (x, y1, z0)]
                m.cara(p if s < 0 else p[::-1], mat=mat)
            m.objeto('borde-lateral', uv_giro=90, luz=4)


def bajo_vestibulos():
    """La parte cubierta de los andenes: pilares, muro del fondo norte y testeros."""
    with capa(nivel='P0', parte='base', luz=2):
        m = malla('hormigon-oscuro')
        # pilares: redondos en los andenes, bajo cada vestíbulo
        for este in (True, False):
            for h in salas(este):
                za, zb = (h['z'] - h['d'] / 2 + 5, h['z'] + h['d'] / 2 + 34) if este else (h['z'] - h['d'] / 2 - 24, h['z'] + h['d'] / 2 - 5)
                for a in E.andenes:
                    if a['w'] < 4 or not (h['x'] - 10.9 <= a['x'] < h['x'] + 10.9):
                        continue
                    for z in np.arange(za, zb, 10.9):
                        if any(abs(z - f['z']) < f['d'] / 2 + 1.4 for f in E.elementos if f['kind'] in ('lift', 'escalator') and abs(f['x'] - a['x']) < 3):
                            continue
                        m.torno([(.42, 0), (.42, P1 - .6)], a['x'], z, 18)
        m.objeto('pilares-anden')
        # Muro del fondo norte y hilera de pilares bajo el borde de la galería
        z0, z1 = -262., 262.
        hs = [(z - z0, .0, 9.7, 3.6) for z in (-165, -121.4, -77.8, 20, 63.6)]
        pano((51.6, z1), (51.6, z0), -.9, P1 - .6, .35, [(z1 - z0 - s, y, w, h) for s, y, w, h in hs], mat='hormigon-delicias', nombre='muro-norte-anden', luz=3)
        n = malla('hormigon-oscuro')
        n.tapa([(51.6, z0), (62, z0), (62, z1), (51.6, z1)], 0., True)
        n.caja(61.6, 62, 0, P1 - .6, z0, z1, 0, '-y')
        for z in np.arange(-170, 214, 10.9):
            n.caja(46.2, 46.8, 0, P1 - .6, z - .3, z + .3, .02, '-y +y')
        n.objeto('fondo-norte-anden', luz=2)
        s = malla('hormigon-oscuro')
        s.caja(XE + .35, XI, -.9, P1 - .6, FIN_E(4), 262, .01)
        s.caja(XE + .35, XI, -.9, P1 - .6, -262, PIE_O(4) - 12.6, .01)
        s.objeto('muros-extremos')


def escaleras():
    """Muros de hormigón que encajonan las escaleras mecánicas, zócalo negro y barandas."""
    with capa(nivel='P0', parte='base', luz=4):
        c, n = malla('hormigon-delicias'), malla('acero-negro')
        for f in E.elementos:
            if f['kind'] != 'escalator':
                continue
            s = 1 if abs(f.get('angle', 0)) < 90 else -1                 # sube hacia +z o hacia −z
            a = next(q for q in E.andenes if abs(q['x'] - f['x']) < .1)
            pie, alto = f['z'] - s * f['d'] / 2, f['z'] + s * f['d'] / 2
            borde = muesca(f)[2]
            z0, z1 = sorted((min(pie * s, borde * s) * s, alto))
            if a['w'] > 4:
                x = f['x'] + 1.98                                         # pantalla al norte, como en obra
                c.caja(x, x + .3, 0, P1 + 1.0, z0, z1, .02, '-y')
                x = f['x'] - 1.98
                p = [(pie + s * 1.6, 0), (alto - s * 1.4, P1 - .35), (alto, P1 - .35), (alto, 0)]
                q = [(x, y, z) for z, y in p]
                n.cara(q if s < 0 else q[::-1])
                n.cara([(v[0] + .08, v[1], v[2]) for v in (q if s > 0 else q[::-1])])
            n.caja(f['x'] - 1.95, f['x'] + 1.95, 0, P1 - .6, alto - .05, alto + .05, 0, '-y')
        c.objeto('pantallas-escalera')
        n.objeto('zocalo-escalera', luz=0)


def galeria_inferior():
    """Paso inferior de transbordo con las bocas de escalera iluminadas en cada andén."""
    h = next(q for q in E.vestibulos if q['level'] == 'N1')
    y = E.y('N1')
    x0, x1 = h['x'] - h['w'] / 2, h['x'] + h['w'] / 2
    z0, z1 = h['z'] - h['d'] / 2, h['z'] + h['d'] / 2
    esc = [f for f in E.elementos if f['kind'] == 'stairs']
    with capa(nivel='N1', parte='base', luz=4):
        solado([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], y, material='cuarcita', giro=0, nombre='suelo-inferior')
        m = malla('hormigon-delicias')
        m.caja(x0, x1, y - .3, -1.0, z0 - .35, z0, .01)
        m.caja(x0, x1, y - .3, -1.0, z1, z1 + .35, .01)
        m.caja(x0 - .35, x0, y - .3, -1.0, z0, z1, .01)
        m.objeto('muros-inferior')
        t = malla('hormigon-oscuro')
        t.tapa([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], -1.0, False, [rect(f['x'], f['z'], f['w'], f['d']) for f in esc])
        for f in esc:
            for s in (-1, 1):
                x = f['x'] + s * (f['w'] / 2 + .55)
                t.caja(x - .3, x + .3, y, -1.0, z0 + 2, f['z'] - f['d'] / 2 - .6, .015, '-y +y')
                t.caja(x - .3, x + .3, y, -1.0, f['z'] - f['d'] / 2 - .6, f['z'] + f['d'] / 2, .015, '-y +y')
        t.objeto('techo-inferior', luz=3)
        # El visor añade los peldaños animados al cargar el plano.
        # costados del pozo y petos en el andén
        w, q = malla('hormigon-delicias'), malla('panel-crema')
        for f in esc:
            a, b = f['z'] - f['d'] / 2, f['z'] + f['d'] / 2
            for s in (-1, 1):
                x = f['x'] + s * f['w'] / 2
                w.caja(x, x + s * .2, y, 0, a - .2, b, 0, '+y -y')
                q.caja(x, x + s * .16, 0, 1.12, a - .16, b + 1.4, .015, '-y')
            w.caja(f['x'] - f['w'] / 2, f['x'] + f['w'] / 2, -1.0, 0, a - .2, a, 0, '+y')
            q.caja(f['x'] - f['w'] / 2, f['x'] + f['w'] / 2, 0, 1.12, a - .16, a, .015, '-y')
        w.objeto('pozo-escalera')
        q.objeto('peto-escalera', nivel='P0', luz=5)
    with capa(nivel='N1', parte='base', luz=0):
        l = malla('lampara')
        for f in esc:
            for s in (-1, 1):
                x = f['x'] + s * (f['w'] / 2 + .9)
                l.caja(x - .04, x + .04, -1.06, -1.02, z0 + .5, z1 - .5, 0, '+y')
        l.objeto('luz-inferior')


def entorno():
    """Plaza de salidas, muelle de llegadas y zócalo del terreno."""
    with capa(nivel='P1', parte='cover', luz=1):
        m = malla('hormigon-oscuro')
        b = -5.6
        for k in range(5):
            for z, s in ((POR_E(k) + 9, 1), (FIN_O(k) - 8, -1)):
                m.caja(L(k + 1) if k < 4 else XE, L(k), P1 - 1.6, P1 - .01, z - .3, z, 0)
        m.objeto('borde-plaza')
        # jardín de la avenida de Navarra
        g = malla('hierba')
        g.tapa([(XE - 26, -118), (XE - 4.2, -118), (XE - 4.2, 168), (XE - 26, 168)], 3.2, True)
        g.objeto('jardin-sur')
        a = malla('granito')
        a.tapa([(XE - 4.2, -118), (XE, -118), (XE, 168), (XE - 4.2, 168)], 3.22, True)
        a.caja(XE - 4.5, XE - 4.1, 3.0, 3.62, -70, 120, .02)
        a.objeto('acera-sur')
        t = malla('tierra')
        t.caja(XE - 26, XE, -5.6, 3.18, -118, 168, 0, '+y -y')
        t.caja(NE + 11, NE + 11.4, -5.6, P1 - .02, Z0N, Z1N, 0)
        t.objeto('zocalo-terreno')


def servicios():
    """Frentes públicos de la galería norte y recorrido de embarque sobre las vías."""
    with capa(nivel='P1', parte='services', luz=0):
        # Las casetas quedan entre los huecos de escaleras. Las hojas se abren al paso.
        for k in range(4):
            x = L(k+1)+3.
            J.puerta('P1', x, P1, 156+M*k, 4.93, 2.56, mat='acero-negro')
            J.puerta('P1', L(k+1), P1, -226+M*k, 4.93, 2.56, 90, 'acero-negro')
            J.placa('Salidas  ↑', x, P1+2.61, 156+M*k+.12, 4.84, .36)
            J.placa('Llegadas  ↑', L(k+1)-.12, P1+2.65, -226+M*k, 4.84, .41, -90)
        objeto('mostrador-info', 'P1', 28., P1, 128., 0)
        J.placa('i   Información', 28., P1+2.52, 126.58, 4.76, .60)
        soportes = malla('acero-inox')
        for x in (25.98, 30.02):
            barra(soportes, (x, P1, 126.58), (x, P1+2.52, 126.58), 'tubo66:10')
        soportes.objeto('pies del punto de información')
        J.panel('P1', 17., P1+4.77, 149.7, 8.44, reloj=True, suelo=P1)
        J.panel('P1', -16.3, P1+4.77, 178.5, 6.05, reloj=True, suelo=P1)
        J.panel('P1', 47.15, P1+4.41, -79.63, 5.3, 0, reloj=True, suelo=P1)
        J.panel('P1', -15.62, P1+4.7, -162.4, 5.7, 180, reloj=True, suelo=P1)
        # Receso de billetes. Las cinco máquinas y los arcos los sirve la capa interactiva.
        q = malla('madera-hotel')
        q.caja(-35.33, -28.81, P1, P1+2.82, 198.48, 198.69, .024, '-y')
        q.mat = 'acero-negro'
        q.caja(-35.51, -28.63, P1+2.62, P1+2.89, 197.23, 198.81, .02)
        q.objeto('paño de venta de billetes')
        J.placa('Billetes   •   Tickets', -32.07, P1+2.43, 197.15, 6.6, .48, 180)
        luz_panel(-32., P1+2.52, 197.61, 5.3, .46, lm=4800)
        # P03 de OAB localiza la hilera de despachos a ambos lados de la nave.
        for k, (xa, xb, z0, z1) in enumerate(CAJAS_E):
            nombre = ('Atención al cliente', 'Viajeros', 'Servicios', 'Embarque', 'Sala de espera')[k]
            J.placa(nombre, (xa+xb)/2, 10.77, z1+.36, min(xb-xa-.3, 5.44), .48)
            if k in (0, 1, 4):
                J.espera('P1', (xa+xb)/2, P1, z1-3.85, 2, 2)
            luz_panel((xa+xb)/2, 10.69, z1-3.75, xb-xa-1.6, 5., lm=11500)
        for k, etiqueta in enumerate(('Viajeros', 'Restauración', 'Información', 'Aseos', 'Servicios')):
            J.placa(etiqueta, L(k)-10.9, 10.77, PIE_O(k)+9.78, 4.92, .48)
        # Hotel, cafetería y escaparates. La posición de los locales procede del
        # plano de circulación; los rótulos y el amueblamiento son interpretativos.
        letras = malla('tipografia')
        F.texto(letras, 'HOTEL EUROSTARS ZARAGOZA', N0-.457, 11.389, -192.05,
                .97, ancho=13.72, giro=-90, extrude=.109)
        for i in range(4):
            F.texto(letras, '★', N0-.442, 11.494, -184.69+.739*i,
                    .61, giro=-90, extrude=.091)
        letras.caja(N0-.412,N0-.31,11.02,12.77,-203.07,-199.51,.02)
        letras.mat='acero-negro'
        F.texto(letras,'EUROSTARS',N0-.424,11.27,-201.29,.214,ancho=2.45,giro=-90,fino=True)
        for i,alto in enumerate((.71,.89,.51)):
            u=-201.56+.25*i
            letras.caja(N0-.456,N0-.42,11.629,11.629+alto,u-.08,u+.08,.008)
        letras.objeto('letras y estrellas del hotel')
        # Reloj exento de dos caras, según las vistas de la galería de llegadas.
        c = malla('acero-negro')
        x,z = 42.64,-191.1
        c.torno([(0.,P1+.003),(.19,P1+.003),(.19,P1+.066),(.085,P1+.095),
                 (.085,P1+2.99),(.103,P1+3.02),(0.,P1+3.02)],x-.689,z,16)
        c.caja(x-.71,x+.737,P1+2.907,P1+3.014,z-.037,z+.037,.012)
        for u in (-.232,.232):
            c.caja(x+u-.026,x+u+.026,P1+2.75,P1+2.918,z-.025,z+.025,.003)
        c.objeto('soporte de reloj del vestíbulo')
        J.reloj('P1',x,P1+2.248,z-.109,.578,180,'acero-inox','opalo')
        J.reloj('P1',x,P1+2.248,z+.109,.578,0,'acero-inox','opalo')
        luz_panel(50.4,14.4,-191.92,1.71,12.86,lm=22300,color=(1.,.82,.61))
        J.placa('C A F É', 48.57, 10.75, 38., 6.75, .53, -90, 'nogal')
        J.placa('Prensa   ·   Libros', 49.60, 10.75, -122., 7.4, .53, -90)
        J.placa('Tiendas', 49.60, 10.75, -142., 6.75, .53, -90)
        J.placa('WC   •   Aseos', 50.07, 10.54, 97., 5.2, .53, -90)
        J.barra_cafe(50.72, P1, 41., 5.45, -90)
        J.vitrina([(51.50, P1, 39.+1.25*j, -90) for j in range(4)], producto='bebidas')
        J.vitrina([(51.41, P1, -148.+1.35*j, -90) for j in range(26) if j not in (4, 5, 12, 13, 14, 22)])
        J.sillas([(47.23, P1, 31.7+2.34*j, 90) for j in range(6)] +
                 [(50.10, P1, 31.7+2.34*j, 90) for j in range(3)])
        for z in (-147., -136., -125., -116., 32., 40., 96.):
            luz_panel(50.92, 10.72, z, 1.65, 5.2, lm=6100, color=(1., .78, .54))
        for z in (-185., -160., -94., -47., 8., 65., 84.):
            objeto('banco-vestibulo', 'P1', 44.12, P1, z, 90)
            objeto('papelera', 'P1', 44.13, P1, z+1.6)
        for i, (x, z) in enumerate(((24.25, 136.5), (-4.2, 168.17), (-18.7, 187.64),
                                      (-40.55, 207.52), (25.65, -202.8), (-13.7, -163.4))):
            J.espera('P1', x, P1, z, 2, 2, 0 if i < 4 else 180)
        # Línea de señales sobre las escaleras, entre dos montantes de acero.
        for f in E.elementos:
            if f['kind'] != 'escalator':
                continue
            s = 1 if f['z'] > 0 else -1
            x, z = f['x'], f['z']+s*(f['d']/2-.32)
            a = next(a for a in E.andenes if abs(a['x']-x) < .02)
            numeros = sorted(a['tracks'], key=lambda q: -s*E.vias[str(q)]['x'])
            nombre = '   '.join(('↓  '+str(n) if i == 0 else str(n)+'  ↓') for i, n in enumerate(numeros))
            J.placa('Vías    '+nombre, x, P1+2.44, z, 4.18, .46, 0 if s > 0 else 180, doble=True)
            m = malla('acero-inox')
            for d in (-1, 1):
                barra(m, (x+d*2.02, P1, z), (x+d*2.02, P1+2.98, z), 'tubo74:8')
            m.objeto('montantes de embarque')
    with capa(nivel='P0', parte='services', luz=0):
        m = malla('lampara')
        # Iluminación bajo las cabeceras, separada del hueco de las escaleras.
        for f in E.elementos:
            if f['kind'] != 'escalator':
                continue
            x, z = f['x'], f['z']
            s = 1 if z > 0 else -1
            for d in (-1, 1):
                u = x+d*2.67
                m.caja(u-.09, u+.09, P1-.73, P1-.68, z-6.5, z+6.5, 0, '+y')
            luz_panel(x, P1-.78, z+14*s, 4.6, 7., lm=17400)
        m.objeto('luz de andén bajo el vestíbulo')
        for f in E.elementos:
            if f['kind'] == 'stairs':
                J.placa('Transbordo  ↓', f['x'], .40, f['z']-f['d']/2-.22, 3.04, .52, 180)
    with capa(nivel='N1', parte='services', luz=0):
        m = malla('marmol-verde')
        for z in (-49.49, -24.51):
            m.caja(-65.95, 67.94, -4.8, -4.50, z-.04, z+.04)
            m.caja(-65.95, 67.94, -1.65, -1.50, z-.04, z+.04)
        m.objeto('zócalo de galería')
        for f in E.elementos:
            if f['kind'] != 'stairs':
                continue
            a = next(a for a in E.andenes if abs(a['x']-f['x']) < .02)
            J.placa('Vías    '+'  ·  '.join(map(str, a['tracks']))+'     ↑',
                    f['x'], -1.96, -43.68, 3.18, .52, 180, techo=-1.)
            luz_panel(f['x'], -1.12, -46.18, 5., 4., lm=10200)
        for x in (-39., -13., 26., 48.):
            J.placa('Autobuses   →', x, -1.9, -46.26, 3.63, .49, -90, techo=-1.)
        for x in (45.7, 54.9, 62.):
            luz_panel(x, -1.18, -38., 3., 9., lm=12400)
    # Puntos de luz indirecta de los lucernarios. No sustituyen la luz del sol.
    with capa(nivel='P1', parte='cover', luz=0):
        for k in (1, 3):
            for j in (0, 2, 4, 6, 7):
                luz_panel(L(k)-.5*M, TECHO-.34, V(k, j)+M, 8., 13.,
                          lm=109000, color=(1., .84, .70))


def plazas():
    """Puentes de acceso a las cabeceras y jardín junto a la avenida de Navarra."""
    from shapely.geometry import box
    from shapely.ops import unary_union
    base = E.y('N1')-1.06
    with capa(nivel='P1', parte='cover', luz=1):
        m = malla('hormigon-delicias')
        caras = [box(L(k+1) if k < 4 else XE, POR_E(k)+9., L(k), 270.) for k in range(5)]
        caras += [box(XE if k == 4 else L(k+1), -280., L(k), FIN_O(k)-8.) for k in range(5)]
        caras += [box(N0, -280., NE+11., -237.6), box(N0, Z1N, NE+11., 270.),
                  box(NE, Z0N, NE+11., Z1N)]
        pol = unary_union(caras)
        F.losa(pol, P1-.135, .94, 'hormigon-oscuro', 'asfalto', 'hormigon-oscuro',
               'puentes de acceso a la estación', luz=1.25)
        # Cierre de los bordes de la trinchera, con el ancho de las vías libre.
        m.caja(XE-.31, XE, base, P1-.14, -280., FIN_O(4)-8., 0, '-y')
        m.caja(XE-.31, XE, base, P1-.14, POR_E(4), 270., 0, '-y')
        for z, k in ((-280., -1), (270., 1)):
            for x0, x1 in ((XE, XI), (51.6, NE+11.)):
                m.caja(x0, x1, base, P1-.27, z, z-k*.36, 0, '-y')
            m.caja(XE, NE+11., P1-1.17, P1+.44, z, z-k*.28, 0)
            for x in (-48.3, -33.75, -20.1, -7.2, 11.6, 31.7, 46.4):
                m.caja(x-.36, x+.36, base, P1-1.1, z-k*3.5, z-k*4.4, .018)
        m.objeto('estribos de los puentes de cabecera')
        m = malla('pintura-vial')
        for k in range(5):
            for z, s in ((POR_E(k)+9, 1), (FIN_O(k)-8, -1)):
                x = L(k)-10.9
                for d in (-7.21, -1.23, 4.75):
                    m.caja(x+d, x+d+3.1, P1-.134, P1-.128, z+s*4.05, z+s*4.17, 0, '-y')
                for i in range(7):
                    u = x-9.+i*.72
                    m.caja(u, u+.39, P1-.134, P1-.128, z+s*.54, z+s*7.58, 0, '-y')
                for i in (0, 1, 2, 6, 7):
                    u = x-8.67+i*2.48
                    objeto('bolardo', 'P1', u, P1, z-s*1.53)
        m.objeto('marcas de parada y pasos de viajeros', luz=0)
        # Farolas esbeltas dispuestas en línea, visibles sobre el rótulo.
        m = malla('acero-negro')
        m.torno([(0., 0.), (.216, 0.), (.216, .055), (.145, .092),
                 (.116, .14), (.110, 1.25), (.086, 1.36), (.061, 10.75),
                 (.081, 10.82), (0., 10.86)], n=12)
        for a in (9.63, 10.48):
            barra(m, (0., a, -.43), (0., a, .43), 'tubo65:7')
            for s in (-1, 1):
                v = s*.34
                barra(m, (-.14, a+.07, v), (.26, a-.09, v), 'tubo285:10', tapas=True)
                m.mat = 'lampara'
                barra(m, (.266, a-.09, v), (.276, a-.094, v), 'tubo225:10', tapas=True)
                m.mat = 'acero-negro'
        repetir(m.objeto('farolas de la avenida', luz=0),
                [(XE-4.33, 3.62, -60.+i*19.36) for i in range(10)])
        for z in (-60., -21.28, 17.44, 56.16, 94.88):
            luz_foco(XE-4.06, 14.19, z, lm=9800, hacia=(1, -.47, 0), angulo=77)
        # Bordura baja de matas al pie del muro. Solo el ajardinamiento de estación.
        m = malla('hierba')
        rng = np.random.default_rng(4040)
        for _ in range(16):
            u, v = rng.uniform(-.53, .53), rng.uniform(-.6, .6)
            a = rng.uniform(0, math.tau)
            h = rng.uniform(.25, .65)
            m.cara([(u-.17, 0, v), (u, h, v+math.sin(a)*.26), (u+.2, 0, v)])
            m.cara([(u, 0, v-.2), (u+math.cos(a)*.24, h, v), (u, 0, v+.17)])
        repetir(m.objeto('matas bajas', luz=0, tinte=[.49, .62, .41]),
                [(XE-rng.uniform(5.3, 8.4), 3.2, z, rng.uniform(-57, 57),
                  rng.uniform(.71, 1.23)) for z in np.arange(-66., 126., 1.06)])


# ------------------------------------------------------------------ montaje
VISTAS = [
    # id, nombre, ojo, mira, fov horizontal, foto
    ('nave', 'La nave desde la galería sur', (-52.68, 9.75, -86), (-24.1, 15.71, 0), 68, 'https://commons.wikimedia.org/wiki/File:Zaragoza_-_Delicias_1.JPG', 'ref0'),
    ('llegadas-nave', 'La nave hacia llegadas', (-10.14, 9.75, 146.2), (-12.05, 10.1, 40), 27, 'https://www.zaragoza.es/cont/vistas/portal/film-office/localizaciones/img/76098-1.jpg', 'zf1'),
    ('entre-escaleras', 'Entre las escaleras de salidas', (-26.8, 9.71, 158.3), (-26.7, 14.19, 60), 98, 'https://www.zaragoza.es/cont/vistas/portal/film-office/localizaciones/img/76098-0.jpg', 'zf0'),
    ('anden', 'Entre las vías 4 y 5 hacia salidas', (1.34, 1.7, 56), (16.7, 7., 126), 62, 'https://www.zaragoza.es/cont/vistas/portal/film-office/localizaciones/img/76098-4.jpg', 'zf4'),
    ('anden-bancos', 'Bancos del andén', (-18.5, 1.62, 18.7), (-29., 3.1, 6.6), 92, 'https://www.zaragoza.es/cont/vistas/portal/film-office/localizaciones/img/76098-3.jpg', 'zf3'),
    ('hotel', 'Hotel y techo desde el vestíbulo', (34.55, 9.68, -199.9), (51.15, 16.20, -168.2), 102, 'https://www.zaragoza.es/cont/vistas/portal/film-office/localizaciones/img/76098-8.jpg', 'zf8'),
    ('vestibulo', 'Torres de ascensor del vestíbulo', (-38.8, 9.66, 201.4), (-27.9, 12.1, 181.), 76, 'https://www.zaragoza.es/cont/vistas/portal/film-office/localizaciones/img/76098-10.jpg', 'zf10'),
    ('techo', 'Vértice de la cubierta', (7.68, 1.7, 68.), (.2, 27.6, 62.27), 86, 'https://ferrater.com/wp-content/uploads/2003/04/P_IF_AVE_ZARAGOZA_F20.jpg', 'oab-F20'),
    ('salidas', 'Volúmenes de salidas', (-32., 26., 652.), (-14., 20., 165.), 21.3, 'https://ferrater.com/wp-content/uploads/2003/04/P_IF_AVE_ZARAGOZA_F04A.jpg', 'oab-F04A'),
    ('llegadas', 'Frente de llegadas', (41.25, 10.03, -275.25), (39.5, 17.84, -250.), 66, 'https://ferrater.com/wp-content/uploads/2003/04/P_IF_AVE_ZARAGOZA_F01.jpg', 'oab-F01'),
    ('sur', 'Muro sur y rótulo', (-76., 6.1, -80.5), (-58., 10.6, -50.2), 66, 'https://www.zaragoza.es/cont/vistas/portal/film-office/localizaciones/img/76098-11.jpg', 'zf11'),
    ('ebro', 'Logias hacia el Ebro', (79., 9.63, 90.), (65., 17.8, 45.), 64, 'https://ferrater.com/wp-content/uploads/2003/04/P_IF_AVE_ZARAGOZA_F05B.jpg', 'oab-F05B'),
]



def documentar():
    """Contraste de la planta, sección y fotos del edificio publicado por OAB."""
    proyecto='https://ferrater.com/project/intermodal-station-zaragoza-delicias/'
    for clave,titulo,ojo,mira,hfov,url,archivo in VISTAS:
        # Ángulos horizontales a 16:9 convertidos al campo vertical del visor.
        vfov=math.degrees(2*math.atan(math.tan(math.radians(hfov)/2)*9/16))
        vista(clave,titulo,ojo,mira,round(vfov,2),url,
              os.path.join(QA,E.codigo,'fotos',archivo+'.jpg'),
              luces=clave not in ('salidas','llegadas','sur','ebro'))
    planta='Medición gráfica de plantas P02 y P03 de OAB. Cifra orientativa.'
    seccion='Medición gráfica de las secciones de OAB. Cifra orientativa.'
    for nombre,real,modelo,nota in (
        ('Módulo transversal',21.8,L(0)-L(1),planta),
        ('Luz entre los apoyos de cubierta',109,L(0)-L(5),planta),
        ('Desfase de las cabeceras contiguas',21.8,FIN_E(1)-FIN_E(0),planta),
        ('Fondo de lucernario',21.8,M,planta),
        ('Paso longitudinal de los arcos',43.6,V(0,1)-V(0,0),planta),
        ('Diagonal de los arcos en planta',154,math.hypot(L(0)-L(5),V(5,0)-V(0,0)),planta),
        ('Desnivel andén–vestíbulo',7.4,P1-E.y('P0'),'Cota de circulación del plano jugable. La diferencia se absorbe bajo el forjado.'),
        ('Altura del techo sobre el vestíbulo',19.6,TECHO-P1,seccion),
        ('Coronación sobre el vestíbulo',21.3,ALTO-P1,seccion),
        ('Flecha del arco diagonal',13.4,42.3-28.9,seccion),
        ('Cumbre del lucernario sobre el techo',8.35,CIMA,seccion),
        ('Canto de losa de cubierta',1.3,LOSA,seccion),
        ('Anchura del doble muro sur',3.6,XI-XE,planta),
        ('Proyección del porche de salidas',21.4,POR_E(0)-FIN_E(0),planta),
        ('Fondo del frente norte',18.6,NE-N0,planta),
    ):medida(nombre,real,modelo,proyecto,nota)
    E.notas.extend([
        'Cinco crujías escalonadas con cuarenta lucernarios y nueve arcos diagonales según las plantas y secciones de OAB.',
        'Se representan los ocho ejes comerciales del plano del juego. Los accesos al autobús, los locales y las plantas superiores del hotel se simplifican.',
        'El plano de explotación fija los andenes, accesos verticales y alturas de circulación. Las cotas del edificio son lecturas gráficas del proyecto.',
    ])


def modela():
    E = estacion('04040')
    E.singular = True
    globals()['E'] = E
    materiales()
    F.materiales()
    J.materiales()
    cubierta()
    muro_sur()
    galeria_sur()
    cab_este()
    cab_oeste()
    vestibulos()
    frentes()
    cajas_interiores()
    torres_ascensor()
    bloque_norte()
    andenes()
    bajo_vestibulos()
    escaleras()
    galeria_inferior()
    entorno()
    servicios()
    plazas()
    documentar()
    return E


if __name__ in ('estacion', '__main__'):
    modela()

if __name__ == '__main__':
    n = {}
    for o in bpy.data.objects:
        if o.type == 'MESH':
            t = sum(len(p.vertices) - 2 for p in o.data.polygons) if o.data.users == 1 or o.data.name not in n else 0
            n[o.data.name] = n.get(o.data.name, 0) + t
    print('triángulos únicos', sum(n.values()), 'objetos', len(bpy.data.objects))
    for k, v in sorted(n.items(), key=lambda q: -q[1])[:25]:
        print(v, k)
