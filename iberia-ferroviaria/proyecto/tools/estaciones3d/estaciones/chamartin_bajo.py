"""Chamartín bajo las vías: el vestíbulo central (Cercanías y Metro) y el paso inferior de alta velocidad.

Son dos recintos distintos y a distinta cota. Los une la «pieza de conexión», un cuerpo de vidrio opalino con luz
interior. Fuentes: panel de obra de Adif AV de octubre de 2025 (planta), notas de prensa de 15-6-2025 y 15-10-2025
(177 × 9 m, 2.300 m², pieza de 170 m²), OpenStreetMap 714623608, 1454914753 y 1498253979 en adelante (escaleras) y
unas cuarenta fotografías de prensa para materiales, techo, portales y rotulación.
"""
import numpy as np
import taller_est as T
from taller_est import Malla, capa, marco, material_propio, barra, luz_panel, luz_foco, objeto, repetir
import ferroviaria as F
import viajeros as J
from cifras_chamartin import rotula
from shapely.geometry import box, LineString, Point
from shapely.ops import unary_union

material_propio('piedra-clara', 'granito', color=(1.30, 1.25, 1.15), losa=[1.2, .6], junta=.003, rug=[.3, .5], tono_losa=.045, macro=.06)
material_propio('grc', 'hormigon-liso', color=(1.36, 1.33, 1.25), relieve=.7, macro=.16, rug=[.5, .7])
material_propio('laca-blanca', 'pintura', color=(.80, .80, .785), rug=[.26, .42], macro=.03)
material_propio('bandeja-blanca', 'techo-bandeja', color=(.80, .80, .79), rug=[.3, .44], metal=.1, losa=[1.5, .3], junta=.006, rejunte=[.32, .32, .32], tono_losa=.02)
material_propio('techo-noche', 'pintura', color=(.022, .021, .02), rug=[.8, .95])
material_propio('malla-negra', 'pintura', color=(.03, .03, .032), rug=[.34, .5], metal=.3)
material_propio('opal-encendido', 'lampara', color=(.90, .90, 1.), brillo=1.25)
material_propio('caja-encendida', 'lampara', color=(1., .985, .94), brillo=1.3)
material_propio('linea-led', 'lampara', color=(1., .985, .95), brillo=14)
material_propio('verde-salida', 'pintura', color=(.0, .29, .13), rug=[.35, .5])
material_propio('rojo-incendio', 'pintura', color=(.56, .012, .016), rug=[.22, .36])
material_propio('amarillo-boton', 'pintura', color=(.80, .56, .02), rug=[.5, .7], macro=.05)
material_propio('vidrio-negro', 'pintura', color=(.006, .006, .007), rug=[.05, .1])
material_propio('surco', 'granito-gris-oscuro', color=(.34, .34, .35), losa=[.3, .3], rug=[.5, .7])

CY, AY = T.E.y('N2'), T.E.y('N1')
TN, TB = -2.95, -3.55                      # techo negro y canto inferior de las costillas
TA = AY+2.75                               # techo del paso de alta velocidad
ZS, ZN = -103.5, -81.5                     # el vestíbulo central tiene 22 m de ancho
XE, XM, XO = -9.5, 104.6, 127.
CER = [a for a in T.E.andenes if a['x'] > -10]
AVE = [a for a in T.E.andenes if a['x'] < -10]
ROT = {a['x']: list(map(str, a['tracks'])) for a in T.E.andenes}


def salas(n):
    return [F.rec(h) for h in T.E.vestibulos if h['level'] == n]


def tramos(n):
    return [f for f in T.E.elementos if f['level'] == n and f.get('to') and f['kind'] != 'lift']


def paredes(g, huecos, y0, y1, pinta):
    """Recorre el contorno y llama a pinta(eje, a, b, plano, haz) en cada paño macizo. haz: hacia dónde mira."""
    for c, hh in F.partes(g):
        for aro in [c, *hh]:
            for p, q in zip(aro, [*aro[1:], aro[0]]):
                l = LineString([p, q])
                if l.length < .03:
                    continue
                r = l.difference(huecos)
                for s in (r.geoms if hasattr(r, 'geoms') else [r]):
                    if s.is_empty or s.length < .05:
                        continue
                    (xa, za), (xb, zb) = s.coords[0], s.coords[-1]
                    if abs(za-zb) < .01:
                        d = 1 if g.contains(Point((xa+xb)/2, za+.05)) else -1
                        pinta('x', *sorted((xa, xb)), za, d)
                    else:
                        d = 1 if g.contains(Point(xa+.05, (za+zb)/2)) else -1
                        pinta('z', *sorted((za, zb)), xa, d)


def bloque(m, eje, a, b, y0, y1, p0, p1, mat, bisel=0., sin=''):
    """Caja a lo largo de un paño: a..b sobre el eje, p0..p1 en la dirección del grueso."""
    m.mat = mat
    p0, p1 = sorted((p0, p1))
    m.caja(*((a, b, y0, y1, p0, p1) if eje == 'x' else (p0, p1, y0, y1, a, b)), bisel, sin)


def pano_central(m, y, alto):
    def pinta(eje, a, b, plano, d):
        # Zócalo de piezas de hormigón claro de 1,05 m y, encima, laca blanca entre perfiles grises.
        bloque(m, eje, a, b, y, alto, plano-d*.14, plano+d*.01, 'laca-blanca')
        n = max(1, round((b-a)/2.4))
        for i in range(n):
            u, v = a+(b-a)*i/n, a+(b-a)*(i+1)/n
            bloque(m, eje, u+.006, v-.006, y, y+1.05, plano, plano+d*.10, 'grc', .008, '-y')
            bloque(m, eje, u+.012, v-.012, y+1.11, alto, plano, plano+d*.05, 'laca-blanca', .004, '-y')
            bloque(m, eje, u-.02, u+.02, y+1.08, alto, plano, plano+d*.062, 'aluminio', 0, '-y +y')
        bloque(m, eje, a, b, y+1.05, y+1.11, plano, plano+d*.07, 'aluminio')
    return pinta


def pano_ave(m, y, alto):
    def pinta(eje, a, b, plano, d):
        bloque(m, eje, a, b, y, alto, plano-d*.14, plano+d*.01, 'laca-blanca')
        n = max(1, round((b-a)/1.5))
        for i in range(n):
            u, v = a+(b-a)*i/n, a+(b-a)*(i+1)/n
            bloque(m, eje, u+.004, v-.004, y+.09, alto, plano, plano+d*.05, 'laca-blanca', .003, '-y')
            if i % 4 == 2:
                bloque(m, eje, u+.1, v-.1, y+.30, y+.44, plano, plano+d*.056, 'malla-negra')
        bloque(m, eje, a, b, y, y+.09, plano, plano+d*.055, 'acero-inox', 0, '-y')
    return pinta


def senda(m, puntos, y, ancho=.4):
    """Encaminamiento táctil: banda oscura acanalada, con un cuadro en cada cambio de dirección."""
    for (xa, za), (xb, zb) in zip(puntos, puntos[1:]):
        h = ancho/2
        x0, x1, z0, z1 = min(xa, xb)-h, max(xa, xb)+h, min(za, zb)-h, max(za, zb)+h
        m.mat = 'surco'
        m.caja(x0, x1, y+.001, y+.005, z0, z1, 0, '-y')
        m.mat = 'malla-negra'
        for k in (-.13, -.065, 0, .065, .13):
            if x1-x0 > z1-z0:
                m.caja(x0, x1, y+.005, y+.009, (za+zb)/2+k-.011, (za+zb)/2+k+.011, 0, '-y')
            else:
                m.caja((xa+xb)/2+k-.011, (xa+xb)/2+k+.011, y+.005, y+.009, z0, z1, 0, '-y')
    m.mat = 'surco'
    for x, z in puntos:
        m.caja(x-.6, x+.6, y+.0015, y+.006, z-.6, z+.6, 0, '-y')


def caja_de_escalera(m, f, y, techo, medio, abre, mat='laca-blanca', fin=None):
    """Costados y testero del cañón que sube al andén, desde el suelo del vestíbulo hasta el forjado."""
    s = -1 if f.get('angle') == 180 else 1
    z0 = abre
    z1 = f['z']+s*(f['d']/2+.03)
    u = f['x']
    for k in (-1, 1):
        x = u+k*medio
        bloque(m, 'z', *sorted((z0, z1)), y, -.04, x, x+k*.12, mat, 0, '-y')
        bloque(m, 'z', *sorted((z0, z1)), y+1.05, y+1.10, x-k*.02, x, 'aluminio')
    bloque(m, 'x', u-medio-.12, u+medio+.12, y, -.04 if fin is None else fin, z1, z1+s*.12, mat, 0, '-y')


def portal(a, z, s):
    """Embocadura de las escaleras: dos machones, caja de luz con los números y celosía negra por dentro. s: hacia fuera."""
    n, x = ROT[a['x']], a['x']
    par = '·'.join(n)
    with marco(x, z, 180 if s < 0 else 0, CY):
        # en este marco el hueco queda hacia +z y el vestíbulo hacia -z; la x positiva del plano cambia de lado al girar
        g = -1 if s < 0 else 1
        m = Malla('grc')
        for k in (-1, 1):
            e0, e1 = sorted((k*1.9, k*3.25))
            m.mat = 'grc'
            m.caja(e0, e1, 0, 1.05, -.95, .02, .012, '-y')
            m.mat = 'aluminio'
            m.caja(e0+.02, e1-.02, 1.05, 1.10, -.93, 0, 0, '-y')
            m.mat = 'laca-blanca'
            m.caja(e0+.03, e1-.03, 1.10, TN-CY, -.92, 0, .008, '-y +y')
            m.mat = 'aluminio'
            for u in (e0+.03, e1-.03):
                m.caja(u-.022, u+.022, 1.10, 2.72, -.942, -.90, 0, '-y')
            # celosía de chapa estirada, en diagonales
            m.mat = 'techo-noche'
            m.caja(*sorted((k*1.885, k*1.9)), .02, 2.62, -.9, 3.3, 0)
            m.mat = 'malla-negra'
            for v in np.arange(-.9, 3.28, .085):
                m.caja(*sorted((k*1.852, k*1.887)), .03, 2.62, v, v+.03, 0, '-y +y')
            for h in np.arange(.1, 2.6, .17):
                m.caja(*sorted((k*1.846, k*1.858)), h, h+.03, -.9, 3.3, 0)
            # número de la vía en azul y directorio en gris
            via = n[0] if (k*g > 0 or len(n) == 1) else n[-1]
            m.mat = 'antracita'
            m.caja(k*2.86-.22, k*2.86+.22, 1.16, 1.76, -.965, -.935, .006)
            m.mat = 'letra-blanca'
            for h, t in ((1.64, 'Vías '+par), (1.52, 'Salida'), (1.40, 'Metro'), (1.28, 'Cercanías')):
                F.texto(m, t, k*2.86, h, -.968, .055, .36, giro=180, resolucion=1)
        m.mat = 'laca-blanca'
        m.caja(-1.9, 1.9, 3.26, TN-CY, -.6, 0, 0, '+y')
        m.objeto('machones de los portales')
        for k in (-1, 1):
            via = n[0] if (k*g > 0 or len(n) == 1) else n[-1]
            objeto('pantalla-mural', 'N2', k*2.575, 2.16, -.95, 180, uso='anden', via=via)
        c = Malla('caja-encendida')
        c.caja(-3.1, 3.1, 2.68, 3.24, -1.55, -.2, .01, '-y +y')
        c.mat = 'aluminio'
        for h in (2.655, 3.235):
            c.caja(-3.13, 3.13, h, h+.03, -1.58, -.17, .004)
        for u in (-3.11, 3.11):
            for w in (-1.56, -.19):
                c.caja(u-.018, u+.018, 2.66, 3.26, w-.018, w+.018)
        c.mat = 'laca-blanca'
        c.caja(-3.08, 3.08, 2.63, 2.656, -1.53, -.2)
        c.mat = 'antracita'
        izq, der = (n[0], n[-1]) if g < 0 else (n[-1], n[0])   # vistos desde el vestíbulo
        if len(n) == 1:
            rotula(c, n[0], 0, 2.755, -1.557, .40, giro=180)
        else:
            rotula(c, der if g < 0 else izq, -2.1, 2.755, -1.557, .40, giro=180)
            rotula(c, izq if g < 0 else der, 2.1, 2.755, -1.557, .40, giro=180)
        rotula(c, par, 3.107, 2.755, -.87, .40, giro=90)
        rotula(c, par, -3.107, 2.755, -.87, .40, giro=270)
        c.objeto('cajas de luz con los números de vía', luz=0)
        luz_panel(0, 2.6, -.9, 5.6, .8, lm=2600, color=(1., .985, .95), visible=False)
        luz_panel(0, 2.9, 2.2, 3., 2.6, lm=3600, color=(1., .985, .95), visible=False)


def ascensor(x, z, lado, y, techo, texto, puerta=0, alto=3.06):
    """Torre de vidrio con cerco de acero y faja gris rotulada a la altura del dintel."""
    h = lado/2+.16
    with marco(x, z, puerta, y):
        m = Malla('acero-inox')
        for a in (-h, h):
            for b in (-h, h):
                m.caja(a-.045, a+.045, 0, techo-y, b-.045, b+.045, .006, '-y +y')
        for v in (0, 2.52, techo-y-.09):
            for a in (-h, h):
                m.caja(a-.03, a+.03, v, v+.09, -h, h)
            m.caja(-h, h, v, v+.09, -h-.03, -h+.03)
            if v:
                m.caja(-h, h, v, v+.09, h-.03, h+.03)
        m.mat = 'vidrio-verde'
        for a in (-h, h):
            m.cara([(a, .09, -h), (a, .09, h), (a, techo-y-.09, h), (a, techo-y-.09, -h)])
        m.cara([(-h, .09, -h), (h, .09, -h), (h, techo-y-.09, -h), (-h, techo-y-.09, -h)])
        m.cara([(-h, alto+.1, h), (h, alto+.1, h), (h, techo-y-.09, h), (-h, techo-y-.09, h)])
        m.objeto('torres de vidrio de los ascensores', luz=0)
        m = Malla('antracita')
        m.caja(-h-.075, h+.075, 2.62, alto, -h-.075, h+.075, .006, '-y +y')
        m.mat = 'verde-salida'
        for g in (0, 90, 180, 270):
            c, s = [(1, 0), (0, 1), (-1, 0), (0, -1)][g//90]
            e = h+.079
            p, q = (-h+.02, -h+.36), e
            r = [(c*u+s*q, -s*u+c*q) for u in p]
            xs, zs = sorted((r[0][0], r[1][0])), sorted((r[0][1], r[1][1]))
            m.caja(xs[0]-.002, xs[1]+.002, 2.66, alto-.04, zs[0]-.002, zs[1]+.002)
        m.mat = 'letra-blanca'
        for g in (0, 90, 180, 270):
            c, s = [(1, 0), (0, 1), (-1, 0), (0, -1)][g//90]
            e = h+.084
            F.texto(m, texto, .2*c+e*s, 2.76, -.2*s+e*c, .15, lado*.8, giro=g)
            F.texto(m, '↑', (-h+.19)*c+e*s, 2.76, (h-.19)*s+e*c, .16, giro=g)
        m.objeto('fajas rotuladas de los ascensores', luz=0)


def techo_costillas(x0, x1, z0, z1, calles=(), eje='z', paso=1.05):
    """Techo negro con costillas blancas de canto. En las calles sobre cada andén quedan solo los focos colgados."""
    n = Malla('techo-noche')
    n.caja(x0, x1, TN, TN+.05, z0, z1, 0, '+y -x +x -z +z')
    n.objeto('techo negro', luz=.5)
    m = Malla('laca-blanca')
    if eje == 'z':
        m.caja(-.07, .07, TB, TN, z0, z1, 0, '+y')
        sitios = [(x, 0, 0) for x in np.arange(x0+.5, x1-.2, paso) if all(abs(x-c) > 2.75 for c in calles)]
    else:
        m.caja(x0, x1, TB, TN, -.07, .07, 0, '+y')
        sitios = [(0, 0, z) for z in np.arange(z0+.6, z1-.3, paso)]
    repetir(m.objeto('costillas blancas del techo'), sitios)
    if calles:
        m = Malla('laca-blanca')
        for s in (-1, 1):
            m.caja(s*2.55-.2, s*2.55+.2, TB-.22, TN, z0, z1, .01, '+y')
        repetir(m.objeto('vigas de borde del techo'), [(c, 0, 0) for c in calles if x0 < c < x1])


def foco(x, z, cuelga=.55, lm=6400):
    luz_foco(x, TN-cuelga-.2, z, lm=lm, color=(1., .95, .87), angulo=86)


def vestibulo_central():
    y = CY
    hs = salas('N2')
    g = unary_union(hs)
    esc = tramos('N2')
    ejes = [a['x'] for a in CER]
    with capa(nivel='N2', parte='base', luz=4):
        canones = [box(f['x']-1.9, min(f['z']-f['d']/2, f['z']+f['d']/2), f['x']+1.9, max(f['z']-f['d']/2, f['z']+f['d']/2)) for f in esc if f['to'] == 'P0']
        bajada = box(-22.5, -101., -11, -92.4)
        F.pavimento(unary_union([g, *canones, bajada]), y, 'piedra-clara', 'pavimento del vestíbulo central', 5)
        pasos = [box(a['x']-1.9, ZS-.2, a['x']+1.9, ZS+.2) for a in CER]+[box(a['x']-1.9, ZN-.2, a['x']+1.9, ZN+.2) for a in CER]
        pasos += [box(111.2, -173.9, 119.4, -173.3)]
        m = Malla('laca-blanca')
        # La pieza de conexión lleva sus propias paredes, hasta el techo del paso superior.
        nave = unary_union([h for h in hs if h.bounds[0] > -22.4])
        paredes(nave, unary_union([*pasos, box(XE-.1, -90.5, XE+.1, ZN)]), y, TN, pano_central(m, y, TN))
        recodo = box(-22.5, -90.5, XE, ZN)
        paredes(recodo, unary_union([box(XE-.1, -90.6, XE+.1, ZN+.1), box(-22.6, -90.6, XE+.1, -90.4)]), y, TN, pano_central(m, y, TN))
        caja = box(-22.5, -101, -11, -90.5)
        bloque(m, 'x', -22.5, -11., y, AY-.3, -101.1, -101., 'laca-blanca')
        paredes(caja, unary_union([box(-22.6, -90.6, -10.9, -90.4), box(-22.4, -101.1, -11.1, -100.9)]), y, -1.5, lambda e, a, b, p, d: (
            bloque(m, e, a, b, y+.09, -1.5, p-d*.1, p+d*.05, 'laca-blanca', .003), bloque(m, e, a, b, y, y+.09, p, p+d*.06, 'acero-inox')))
        for f in esc:
            if f['to'] == 'P0':
                caja_de_escalera(m, f, y, TN, 1.9, ZS if f.get('angle') == 180 else ZN)
        m.objeto('paredes del vestíbulo central')
        # Machones exentos que sostienen las vías, entre andén y andén, con su vitrina de horarios.
        m = Malla('grc')
        m.caja(-.95, .95, 0, 1.05, -.55, .55, .014, '-y')
        m.mat = 'aluminio'
        m.caja(-.93, .93, 1.05, 1.1, -.53, .53)
        m.mat = 'laca-blanca'
        m.caja(-.92, .92, 1.1, TN-y, -.52, .52, .01, '-y +y')
        pies = [((a+b)/2, y, -88.4) for a, b in zip(ejes, ejes[1:])]
        repetir(m.objeto('machones del vestíbulo'), pies)
        v = Malla('antracita')
        for s in (-1, 1):
            v.caja(-.74, .74, 1.22, 2.86, *sorted((s*.515, s*.545)), .004)
        v.mat = 'aluminio'
        for s in (-1, 1):
            for u in (-.77, .77):
                v.caja(u-.03, u+.03, 1.16, 2.92, *sorted((s*.515, s*.62)))
            for h in (1.16, 2.86):
                v.caja(-.8, .8, h, h+.06, *sorted((s*.515, s*.62)))
        v.mat = 'vidrio'
        for s in (-1, 1):
            v.cara([(-.74, 1.22, s*.6), (.74, 1.22, s*.6), (.74, 2.86, s*.6), (-.74, 2.86, s*.6)][::s])
        repetir(v.objeto('vitrinas de los machones', luz=0), pies)
        # Encaminamiento: eje largo, ramales a cada portal y a la salida.
        m = Malla('surco')
        zc = -94.4
        senda(m, [(-15.75, -86.), (-3., -86.), (-3., zc), (115.3, zc), (115.3, -171.5)], y)
        for a in CER:
            senda(m, [(a['x'], ZS+1.5), (a['x'], zc)], y)
            senda(m, [(a['x']-2.2, zc), (a['x']-2.2, ZN-1.5), (a['x'], ZN-1.5)], y)
        m.objeto('encaminamiento táctil', luz=0)
    with capa(nivel='N2', parte='base', luz=2):
        for a in CER:
            portal(a, ZS, -1)
            portal(a, ZN, 1)
    with capa(nivel='N2', parte='cover', luz=2):
        techo_costillas(XE, XM, ZS, ZN, ejes)
        techo_costillas(XM, XO, -158, ZN, eje='x', paso=1.3)
        techo_costillas(110.8, 119.8, -173.6, -158, eje='x', paso=1.3)
        techo_costillas(-22.5, XE, -90.5, ZN)
        m = Malla('malla-negra')
        m.torno([(.012, .0), (.012, .5)], n=6)
        m.torno([(0, .0), (.055, .0), (.055, -.24), (.046, -.24), (.04, -.2), (0, -.2)], n=12)
        colgados = [(x+d, TN-.5, z) for x in ejes for d in (-1.3, 1.3) for z in (-99.5, -94.5, -89.5)]
        repetir(m.objeto('focos colgados', luz=0), colgados)
        for x, _, z in colgados:
            foco(x, z)
        for a, b in zip(ejes, ejes[1:]):
            for z in (-100.5, -96., -91.5, -84.5):
                luz_foco((a+b)/2, TB-.03, z, lm=7600, color=(1., .95, .87), angulo=92)
        for a, b in zip(ejes, ejes[1:]):
            luz_panel((a+b)/2, TB-.02, -92.5, max(3., b and abs(b-a)-6), 20., lm=15000, color=(1., .955, .88), visible=False)
        luz_panel(-5.4, TB-.02, -92.5, 6., 20., lm=13000, color=(1., .955, .88), visible=False)
        luz_panel(101.5, TB-.02, -92.5, 5., 20., lm=9000, color=(1., .955, .88), visible=False)
        for z in (-148., -128., -108., -90.):
            luz_panel(115.3, TB-.02, z, 18., 12., lm=15000, color=(1., .955, .88), visible=False)
        for z in (-154, -146, -137, -128, -120, -110, -100, -90):
            for x in (109., 115.3, 122.5):
                luz_foco(x, TB-.03, z, lm=7600, color=(1., .95, .87), angulo=96)
        for z in (-163, -170):
            luz_foco(115.3, TB-.03, z, lm=4200, color=(1., .95, .87), angulo=100)
        luz_panel(-16, TB-.02, -86, 9, 6, lm=9000, color=(.97, .97, 1.), visible=False)
    with capa(nivel='N2', parte='services', luz=0):
        for f in T.E.elementos:
            if f['level'] == 'N2' and f['kind'] == 'lift' and f['to'] == 'P0':
                ascensor(f['x'], f['z'], f['w'], y, TN, 'Vías '+'·'.join(ROT[f['x']]), 180)
        for (x, _, z) in pies:
            for s in (-1, 1):                     # el televisor vertical, tras el vidrio de la vitrina
                objeto('pantalla-vertical', 'N2', x, y+1.19, z+s*.53, 0 if s > 0 else 180, uso='vertical')
        detalles_central(ejes, pies)
        for a, b in list(zip(ejes, ejes[1:]))[::2]:
            objeto('reloj-doble', 'N2', (a+b)/2, TB-.02, -96.4, 90)
            J.placa('Salida  Agustín de Foxá     Metro  ←', (a+b)/2, TB-.62, -99.6, 4.4, .42, 90, 'antracita', 'letra-blanca', techo=TN, doble=True)
        J.panel('N2', 126.8, TB-.3, -112., 7.2, -90, reloj=True, suelo=y)
        J.placa('Vestíbulo central     Vías 1 a 13', 115.3, TB-.62, -113.2, 8.2, .5, 180, 'antracita', 'letra-blanca', techo=TN)
        J.placa('Salida     Calle Agustín de Foxá', 115.3, TB-.62, -157.4, 7.4, .5, 0, 'antracita', 'letra-blanca', techo=TN)
        J.locales('N2', [('Café', 'cafe', 126.85, -140., 9.2, 3.78, -90), ('Prensa', 'retail', 126.85, -128.5, 7.2, 3.6, -90)], h=3.35)
        for a, b in list(zip(ejes, ejes[1:]))[1::2]:
            objeto('banco-vestibulo', 'N2', (a+b)/2, y, -82.6, 180)
            objeto('banco-vestibulo', 'N2', (a+b)/2, y, -102.4, 0)
            objeto('papelera', 'N2', (a+b)/2+1.8, y, -82.4)
        for z in (-98., -94., -90.):
            objeto('banco-vestibulo', 'N2', 126.2, y, z, -90)


def rojo_incendios(m, cartel=True):
    """Armario de manguera y pulsador, con sus carteles de bandera encima. Frente a +z, pegado a z=0."""
    m.mat = 'rojo-incendio'
    m.caja(-.30, .30, .95, 1.60, .0, .05, .006)
    m.mat = 'laca-blanca'
    m.caja(-.22, .22, 1.06, 1.40, .05, .054)
    m.mat = 'rojo-incendio'
    for u, v in ((-.52, 1.36), ):
        m.caja(u-.06, u+.06, v-.06, v+.06, 0, .05, .008)
        m.mat = 'letra-blanca'
        m.caja(u-.03, u+.03, v-.03, v+.03, .05, .053)
        m.mat = 'rojo-incendio'
    if cartel:
        for i in range(3):
            u = -.44+i*.44
            m.mat = 'rojo-incendio'
            m.caja(u-.205, u+.205, 2.12, 2.53, .0, .012, .003)
            m.mat = 'letra-blanca'
            if i == 0:                            # extintor
                m.caja(u-.045, u+.045, 2.19, 2.40, .012, .0135)
                m.caja(u-.02, u+.06, 2.415, 2.435, .012, .0135)
            elif i == 1:                          # pulsador
                m.caja(u-.07, u+.07, 2.35, 2.47, .012, .0135)
                m.caja(u-.018, u+.018, 2.18, 2.33, .012, .0135)
            else:                                 # manguera
                for k in range(3):
                    m.caja(u-.09+k*.03, u+.09-k*.03, 2.22+k*.03, 2.235+k*.03, .012, .0135)
                    m.caja(u-.09+k*.03, u+.09-k*.03, 2.42-k*.03, 2.435-k*.03, .012, .0135)
    m.mat = 'rojo-incendio'
    m.caja(.44, .56, .42, .98, .06, .18, .05)     # extintor
    m.mat = 'malla-negra'
    m.caja(.47, .53, .98, 1.06, .09, .15, .01)


def puerta_blanca(m, hojas=2):
    """Puerta cortafuegos enrasada, con barra roja y rótulo verde de salida."""
    w = hojas*.95
    m.mat = 'aluminio'
    m.caja(-w/2-.06, w/2+.06, 0, 2.2, 0, .06, .004, '-y')
    m.mat = 'laca-blanca'
    for i in range(hojas):
        m.caja(-w/2+i*.95+.008, -w/2+(i+1)*.95-.008, .012, 2.13, .05, .078, .003, '-y')
    for i in range(hojas):
        u = -w/2+(i+.5)*.95
        m.mat = 'rojo-incendio'
        m.caja(u-.36, u+.36, 1.02, 1.065, .12, .155, .01)
        m.mat = 'malla-negra'
        for k in (-.36, .33):
            m.caja(u+k, u+k+.05, .99, 1.09, .078, .15, .006)
    m.mat = 'verde-salida'
    m.caja(-.21, .21, 2.30, 2.51, 0, .03, .003)
    m.mat = 'letra-blanca'
    m.caja(-.15, -.03, 2.345, 2.465, .03, .0315)
    m.caja(.02, .10, 2.395, 2.415, .03, .0315)
    m.caja(.09, .125, 2.365, 2.445, .03, .0315)


def podotactil(m, x, z, w, d, y):
    """Baldosa amarilla de botones delante de los ascensores."""
    m.mat = 'amarillo-boton'
    m.caja(x-w/2, x+w/2, y+.001, y+.006, z-d/2, z+d/2, 0, '-y')
    for u in np.arange(x-w/2+.05, x+w/2-.02, .1):
        for v in np.arange(z-d/2+.05, z+d/2-.02, .1):
            m.caja(u-.018, u+.018, y+.006, y+.0105, v-.018, v+.018, 0, '-y')


def directorio(m, lineas, w=.52, h=1.12, y=1.35):
    """Directorio gris de pared con sus cuadros verdes."""
    m.mat = 'antracita'
    m.caja(-w/2, w/2, y, y+h, 0, .028, .004)
    n = len(lineas)
    for i, t in enumerate(lineas):
        v = y+h-(i+.5)*h/n
        m.mat = 'verde-salida'
        m.caja(-w/2+.02, -w/2+.11, v-.045, v+.045, .028, .0295)
        m.mat = 'letra-blanca'
        F.texto(m, '↑', -w/2+.065, v-.028, .030, .055, resolucion=1)
        F.texto(m, t, .05, v-.024, .030, .048, w-.17, resolucion=1)


def detector(m):
    m.mat = 'laca-blanca'
    m.torno([(0, 0), (.055, 0), (.05, -.03), (.03, -.045), (0, -.048)], n=12)


def detalles_central(ejes, pies):
    y = CY
    m = Malla('amarillo-boton')
    for f in T.E.elementos:
        if f['level'] == 'N2' and f['kind'] == 'lift' and f['to'] == 'P0':
            podotactil(m, f['x'], f['z']-f['d']/2-.95, 2.2, 1.4, y)
    m.objeto('botones amarillos ante los ascensores', luz=0)
    medios = [(a+b)/2 for a, b in zip(ejes, ejes[1:])]
    # Paredes largas: puertas de servicio, incendios, directorios, máquinas
    r = Malla('rojo-incendio')
    rojo_incendios(r)
    sit = [(u-2.1, y, ZS+.105, 0) for u in medios[::2]]+[(u+2.1, y, ZN-.105, 180) for u in medios[1::2]]
    repetir(r.objeto('equipos de incendios', luz=0), sit)
    p = Malla('laca-blanca')
    puerta_blanca(p)
    sit = [(u+1.1, y, ZS+.105, 0) for u in medios[1::2]]+[(u-1.1, y, ZN-.105, 180) for u in medios[::2]]
    repetir(p.objeto('puertas cortafuegos', luz=0), sit)
    d = Malla('antracita')
    directorio(d, ['Vías 1 a 5', 'Vías 6 a 13', 'Metro', 'Alta velocidad', 'Agustín de Foxá', 'Aseos'])
    repetir(d.objeto('directorios del vestíbulo', luz=0), [(u+s*.0, y, -88.4+s*.53, 0 if s > 0 else 180) for u in () for s in (-1, 1)]+[(x+.96, y, -88.4, 90) for x, _, _ in pies]+[(x-.96, y, -88.4, 270) for x, _, _ in pies])
    # Techo: detectores, cámaras, altavoces y rociadores en la cara baja de las vigas
    k = Malla('laca-blanca')
    detector(k)
    repetir(k.objeto('detectores de humo', luz=0), [(u+e, TB-.001, z) for u in medios for e in (-1.05, 1.05) for z in (-99.2, -93., -86.4)])
    c = Malla('laca-blanca')
    c.torno([(0, 0), (.075, 0), (.075, -.05), (.06, -.06)], n=14)
    c.mat = 'vidrio-negro'
    c.torno([(.06, -.06), (.055, -.095), (.03, -.118), (0, -.124)], n=14)
    repetir(c.objeto('cámaras de vigilancia', luz=0), [(a+s*2.55, TB-.222, z) for a in ejes for s in (-1, 1) for z in (-98., -87.)])
    q = Malla('laca-blanca')
    q.torno([(0, 0), (.11, 0), (.115, -.01), (.10, -.018)], n=18)
    q.mat = 'malla-negra'
    q.torno([(.10, -.016), (0, -.016)], n=18)
    repetir(q.objeto('altavoces del vestíbulo', luz=0), [(u, TB-.001, z) for u in medios for z in (-97., -90.)])
    # Papeleras de reciclaje y máquinas de venta junto al acceso al Metro
    for u in medios[::2]:
        objeto('papelera', 'N2', u+1.35, y, -89.0)
    for i in range(3):
        objeto('expendedora-tenfe', 'N2', 105.4, y, -113.5-i*1.5, 90)


def detalles_ave():
    y = AY
    r = Malla('rojo-incendio')
    rojo_incendios(r)
    repetir(r.objeto('equipos de incendios del paso', luz=0), [(x, y, -116.96, 180) for x in (-30.4, -66., -104.)])
    d = Malla('antracita')
    directorio(d, ['Vías 14 a 17', 'Vías 18 a 21', 'Vías 22 a 25', 'Cercanías', 'Calle Hiedra', 'Aseos'], y=1.15)
    sit = []
    for x in (-27.4, -47.2, -63.4, -83., -100.5):
        sit += [(x, y, -125.84, 0), (x+1.6, y, -116.96, 180)]
    repetir(d.objeto('directorios del paso', luz=0), sit)
    g = Malla('verde-salida')
    g.caja(-.21, .21, 2.02, 2.23, 0, .03, .003)
    g.mat = 'letra-blanca'
    g.caja(-.15, -.03, 2.065, 2.185, .03, .0315)
    g.caja(.02, .10, 2.115, 2.135, .03, .0315)
    g.caja(.09, .125, 2.085, 2.165, .03, .0315)
    repetir(g.objeto('salidas de emergencia del paso', luz=0), [(x-1.5, y, -125.84, 0) for x in (-27.4, -63.4, -100.5)]+[(x, y, -116.96, 180) for x in (-43.5, -80.)])
    k = Malla('laca-blanca')
    detector(k)
    repetir(k.objeto('detectores del paso', luz=0), [(x, TA-.001, -122.6) for x in np.arange(-16.3, -120, -9.2)])
    c = Malla('laca-blanca')
    c.torno([(0, 0), (.075, 0), (.075, -.05), (.06, -.06)], n=14)
    c.mat = 'vidrio-negro'
    c.torno([(.06, -.06), (.055, -.095), (.03, -.118), (0, -.124)], n=14)
    repetir(c.objeto('cámaras del paso', luz=0), [(x, TA-.001, -120.2) for x in np.arange(-20.9, -120, -18.4)])
    m = Malla('amarillo-boton')
    for f in T.E.elementos:
        if f['level'] == 'N1' and f['kind'] == 'lift' and f.get('to') == 'P0':
            podotactil(m, f['x'], -125.0, 1.7, .9, y)
    if m.F:
        m.objeto('botones amarillos del paso', luz=0)


def panel_opal(m, eje, a, b, y0, y1, plano, d, nh=2, paso=1.25):
    """Muro de vidrio opalino encendido por detrás, con perfiles grises vistos."""
    bloque(m, eje, a, b, y0, y1, plano, plano+d*.05, 'opal-encendido')
    n = max(1, round((b-a)/paso))
    for i in range(n+1):
        u = a+(b-a)*i/n
        bloque(m, eje, u-.028, u+.028, y0, y1, plano+d*.05, plano+d*.066, 'aluminio')
    for i in range(nh+1):
        h = y0+(y1-y0)*i/nh
        bloque(m, eje, a, b, max(y0, h-.028), min(y1, h+.028), plano+d*.05, plano+d*.067, 'aluminio')


def conexion():
    """La pieza que une los dos recintos: pórtico de luz con dos pasos, escaleras y ascensor."""
    y = CY
    with capa(nivel='N2', parte='base', luz=0):
        m = Malla('opal-encendido')
        z = -90.5
        vanos = [(-21.9, -18.4), (-17.75, -14.05), (-13.9, -11.35)]
        bordes = [-22.5]+[v for p in vanos for v in p]+[-11.]
        for a, b in zip(bordes[::2], bordes[1::2]):
            for d in (1, -1):
                panel_opal(m, 'x', a, b, y, y+2.6, z+d*.45, d, 2, 1.)
        for d in (1, -1):
            panel_opal(m, 'x', -22.5, -11., y+2.6, TN if d > 0 else y+3.1, z+d*.45, d, 2 if d > 0 else 1)
        bloque(m, 'x', -22.5, -11., y+3.1, -1.5, z-.48, z-.4, 'laca-blanca')
        for a, b in vanos:
            for u, d in ((a, 1), (b, -1)):
                panel_opal(m, 'z', z-.45, z+.45, y, y+2.6, u, d, 2, .9)
            bloque(m, 'x', a, b, y+2.55, y+2.6, z-.45, z+.45, 'opal-encendido')
            # hojas blancas abiertas contra la jamba, con su barra antipánico roja
            for u, d in ((a+.09, 1), (b-.09, -1)):
                bloque(m, 'z', z+.48, z+1.5, y+.03, y+2.45, u-.025, u+.025, 'laca-blanca', .004)
                bloque(m, 'z', z+.6, z+1.38, y+1.0, y+1.05, u+d*.03, u+d*.09, 'coral')
        # segundo marco, hacia el vestíbulo
        for p, d in ((XE-.02, 1), (XE-.9, -1)):
            for a, b in ((-90.95, -90.05), (-82.3, -81.5)):
                panel_opal(m, 'z', a, b, y, y+3.1, p, d, 2, .9)
            panel_opal(m, 'z', -90.95, -81.5, y+3.1, TN, p, d, 1)
        for w, d in ((-90.05, 1), (-82.3, -1)):
            panel_opal(m, 'x', XE-.9, XE-.02, y, y+3.1, w, d, 2, .9)
        bloque(m, 'z', -90.05, -82.3, y+3.05, y+3.1, XE-.9, XE-.02, 'opal-encendido')
        m.objeto('pórticos de vidrio opalino', luz=0)
        luz_panel(-16.5, y+2.5, -89., 10., 1.4, lm=5200, color=(.95, .95, 1.), visible=False)
        luz_panel(XE-.45, y+3., -86.2, .8, 7., lm=5200, color=(.95, .95, 1.), visible=False)
    with capa(nivel='N2', parte='services', luz=0):
        J.placa('↓  Calle Agustín de Foxá     Metro     Cercanías     Media Distancia', -16.5, y+2.66, -91.06, 8.6, .4, 180, 'antracita', 'letra-blanca')
        J.placa('↑  Alta velocidad     Calle Hiedra', -16.5, y+2.66, -89.94, 6.4, .4, 0, 'antracita', 'letra-blanca')
        ascensor(-21.4, -95., 1.9, y, -1.5, 'Alta velocidad', 180)


def paso_ave():
    y = AY
    hs = salas('N1')
    esc = tramos('N1')
    canon = []
    for f in esc:
        s = -1 if f.get('angle') == 180 else 1
        canon.append((f, s))
    with capa(nivel='N1', parte='base', luz=4):
        g = unary_union(hs)
        foso = unary_union([F.rec(f, .03) for f in T.E.elementos if f['level'] == 'N2' and f.get('to') == 'N1'])
        # Galería del ascensor: solo el lado oeste llega más allá de la escalera.
        fuera = unary_union([foso, box(-17.7, -101.02, -11, -90), box(-22.5, -96.1, -17.6, -90)])
        alcobas = []
        for a in AVE:
            x = a['x']
            alcobas.append(box(x-2.55, -135.15, x+2.45, -125.9))
            if x < -20:
                alcobas.append(box(x-1.95, -116.9, x+1.95, -106.3))
        suelo = unary_union([g, *alcobas]).difference(fuera)
        F.pavimento(suelo, y, 'piedra-clara', 'pavimento del paso inferior', 4)
        recinto = unary_union(hs)
        pasos = [box(a['x']-2.55, -126.1, a['x']+2.45, -125.7) for a in AVE]
        pasos += [box(a['x']-1.95, -117.1, a['x']+1.95, -116.7) for a in AVE if a['x'] < -20]
        pasos += [box(-125.7, -147.4, -125.3, -139.4), box(-22.7, -101., -10.9, -95.8)]
        m = Malla('laca-blanca')
        paredes(recinto, unary_union(pasos), y, TA, pano_ave(m, y, TA))
        # la pieza de conexión es más alta
        for e, a, b, p, d in (('z', -116.9, -101., -22.5, 1), ('z', -116.9, -101., -11., -1)):
            bloque(m, e, a, b, TA, -1.5, p, p+d*.05, 'laca-blanca')
        bloque(m, 'x', -22.5, -11., TA, -1.5, -116.95, -116.8, 'laca-blanca')
        for f, s in canon:
            x = f['x']
            z0, z1 = (-125.9, -135.15) if s < 0 else (-116.9, -106.3)
            izq, der = (x-1.25, x+3.75) if s < 0 else (x-1.95, x+1.95)
            for p, k in ((izq, -1), (der, 1)):
                bloque(m, 'z', *sorted((z0, z1)), y, -.04, p, p+k*.12, 'laca-blanca', 0, '-y')
                bloque(m, 'z', *sorted((z0, z1)), y, y+.09, p-k*.006, p, 'acero-inox')
            bloque(m, 'x', izq-.12, der+.12, y, -.04, z1, z1+s*.12, 'laca-blanca', 0, '-y')
            # dintel de la alcoba y cerco gris
            bloque(m, 'x', izq, der, y+2.42, TA+.02, z0-.06, z0+.06, 'laca-blanca')
            m.mat = 'aluminio'
            for p in (izq, der):
                m.caja(p-.05, p+.05, y, y+2.42, z0-.09, z0+.09)
            m.caja(izq, der, y+2.37, y+2.42, z0-.09, z0+.09)
            if s < 0:      # tras el ascensor no queda un pozo abierto
                bloque(m, 'x', x+1.35+.02, der, y, -.04, -129.1, -129., 'laca-blanca', 0, '-y')
        m.objeto('paredes del paso inferior')
        # Peto de vidrio sobre la escalera que baja al vestíbulo central
        m = Malla('acero-inox')
        for (xa, za), (xb, zb) in (((-17.68, -96.1), (-17.68, -101.)), ((-22.45, -96.1), (-22.42, -96.1)), ((-20.35, -96.1), (-17.68, -96.1)), ((-14.1, -101.), (-13.85, -101.))):
            barra(m, (xa, y+1.08, za), (xb, y+1.08, zb), 'tubo48:10')
            m.mat = 'vidrio'
            m.cara([(xa, y+.05, za), (xb, y+.05, zb), (xb, y+1.04, zb), (xa, y+1.04, za)])
            m.mat = 'acero-inox'
        m.mat = 'laca-blanca'
        m.caja(-22.5, -17.66, y-.32, y-.005, -101., -96.1, 0)          # canto de la galería
        m.caja(-22.5, -11., y-.32, y-.005, -101.25, -101., 0)
        m.objeto('peto de la conexión', luz=0)
        m = Malla('surco')
        zc = -121.4
        senda(m, [(-15.75, -102.4), (-15.75, zc), (-116.7, zc), (-116.7, -143.4), (-124., -143.4)], y)
        for a in AVE:
            senda(m, [(a['x']+.0, zc), (a['x']+.0, -124.9)], y)
            if a['x'] < -20:
                senda(m, [(a['x'], zc), (a['x'], -118.)], y)
        m.objeto('encaminamiento del paso', luz=0)
    with capa(nivel='N1', parte='cover', luz=2):
        alto = box(-22.5, -116.9, -11, -90.5)
        F.pavimento(recinto.difference(alto), TA, 'bandeja-blanca', 'techo del paso inferior', 2, False, giro=90)
        F.pavimento(alto, -1.5, 'bandeja-blanca', 'techo de la conexión', 2, False)
        m = Malla('surco')
        for z in (-123.7, -119.1):
            m.caja(-121.2, -11, TA-.004, TA, z-.02, z+.02, 0, '+y')
        m.objeto('juntas del techo', luz=0)
        m = Malla('linea-led')
        for x in np.arange(-14., -120., -4.6):
            m.caja(x-.035, x+.035, TA-.012, TA+.004, -125.1, -117.7, 0, '+y')
            luz_panel(x, TA-.03, -121.4, .5, 7.2, lm=5400, color=(1., .975, .93), visible=False)
        for z in np.arange(-128.6, -147., -4.6):
            m.caja(-120.4, -113., TA-.012, TA+.004, z-.035, z+.035, 0, '+y')
            luz_panel(-116.7, TA-.03, z, 7.2, .5, lm=5400, color=(1., .975, .93), visible=False)
        for z in np.arange(-114.4, -92., -4.4):
            m.caja(-21.5, -12., -1.512, -1.496, z-.035, z+.035, 0, '+y')
            luz_panel(-16.7, -1.53, z, 9., .5, lm=6400, color=(1., .975, .93), visible=False)
        m.objeto('líneas de luz del paso inferior', luz=0)
    with capa(nivel='N1', parte='services', luz=0):
        for a in AVE:
            x, n = a['x'], ' · '.join(ROT[a['x']])
            for z, giro in ((-126.0, 0), (-116.8, 180)):
                if giro and x > -20:
                    continue
                s = 1 if giro == 0 else -1
                J.placa('↑  Vías '+n, x+(1.25 if giro == 0 else 0), y+2.06, z+s*.5, 2.3, .32, giro, 'antracita', 'letra-blanca', techo=TA)
                m = Malla('indicador-via')
                for k, v in ((-1, ROT[x][-1]), (1, ROT[x][0])):
                    u = x+(1.25+k*2.95 if giro == 0 else k*2.4)
                    m.mat = 'indicador-via'
                    m.caja(u-.24, u+.24, y+1.7, y+2.18, *sorted((z+s*.06, z+s*.1)), .006)
                    m.mat = 'letra-blanca'
                    F.texto(m, v, u, y+1.82, z+s*.104, .24, giro=giro)
                m.objeto('números de vía del paso', luz=0)
                # Televisor fino en la jamba, antes de cada subida
                objeto('pantalla-mural', 'N1', x+(1.25-2.95-.95 if giro == 0 else -2.4-.95), y+1.86, z+s*.06, giro, uso='anden', via=ROT[x][-1])
                if len(ROT[x]) > 1:
                    objeto('pantalla-mural', 'N1', x+(1.25+2.95+.95 if giro == 0 else 2.4+.95), y+1.86, z+s*.06, giro, uso='anden', via=ROT[x][0])
        for x in (-24.8, -58.2, -94.):
            J.placa('↑  Calle Hiedra     Taxis     P', x, TA-.5, zc, 5.2, .36, 90, 'antracita', 'letra-blanca', techo=TA)
            J.placa('↑  Cercanías     Metro     Agustín de Foxá', x-.12, TA-.5, zc, 5.2, .36, -90, 'antracita', 'letra-blanca', techo=TA)
        J.placa('Salida     Calle Hiedra', -124.7, y+2.3, -143.4, 5.2, .36, 90, 'antracita', 'letra-blanca', techo=TA)
        for x in (-38.8, -78.):
            J.panel('N1', x, TA-.2, -125.72, 3.6, 0)
        detalles_ave()
        for x in (-58.2, -110.):
            objeto('papelera', 'N1', x, y, -117.5)
        objeto('banco-vestibulo', 'N1', -113., y, -136., -90)
        objeto('banco-vestibulo', 'N1', -113., y, -131., -90)


def construir():
    vestibulo_central()
    conexion()
    paso_ave()
