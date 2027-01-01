"""Barcelona Sants (71801): estación de 1979 bajo la losa del aparcamiento, con el hotel encima.

Fuentes de la forma
- Planta: plano de viajeros de Adif (10-3-2008), axonometría de Trenscat y OpenStreetMap (losa 134565983: 136,3 × 151 m;
  cuerpos del hotel 305819227, 305819228, 305819229 y 305819296; palio 1157938598).
- Alturas: ajuste de cámara por mínimos cuadrados sobre dos fotografías de Commons («Hotel Barceló Sants 1» y «Barcelo Sants,
  Barcelona») con las esquinas de OSM: basamento a +20,6, cuerpos de piedra a +42,8, cuerpo de vidrio a +46,5, canto de losa 1,55.
- Techo del vestíbulo: módulo de 2,0 m entre tapajuntas y focos al tresbolillo cada 4 × 2 m, medidos sobre el teleindicador de
  «Barcelona Sants concourse» (3 m de ancho). Altura libre 4,9 m, por estatura de personas en tres fotos: ±0,3 m.
- El plano fija vías, andenes, escaleras, ascensores, controles y locales.
"""
import json
import math
import os
import sys
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(AQUI))
from taller_est import *                                          # noqa: E402,F403
import bpy                                                        # noqa: E402
from shapely.geometry import Polygon, box                         # noqa: E402
from shapely.ops import unary_union                               # noqa: E402

E = estacion('71801')
E.singular = True
SOLO = set(filter(None, os.environ.get('SANTS', '').split(',')))   # trozos sueltos para pruebas: SANTS=anden,hotel


def toca(n):
    return not SOLO or n in SOLO


# --- cotas ---------------------------------------------------------------
YN, YP, YC = E.y('N1'), E.y('P0'), E.y('P1')                       # −7, 0, +7,4
TECHO = 4.90                                                       # falso techo del vestíbulo
BAJOL = 5.85                                                       # cara inferior del vuelo de la losa
NEGRO = YP - .85                                                   # techo negro de los andenes
FN, FS = 21.6, -118.6                                              # líneas de vidrio: Països Catalans y Joan Peiró
XO, XE = -66.7, 67.9                                               # caras interiores de los muros laterales
LOSA = [(-67.3, -123.6), (68.4, -123.6), (68.4, 26.6), (-67.3, 26.6)]
NX0, NX1, NZ0, NZ1 = -74.9, 54.7, -223.5, 221.5                    # cajón de vías
EJES = [46.05, 28.6, 9.95, -8.45, -27.15, -45.4, -64.45]           # ejes de andén y de pilares
AVE = EJES[:3]

# --- materiales propios ----------------------------------------------------
CREMA = material_propio('crema-sants', 'marmol-crema', losa=[.6, .5], junta=.003, color=[.93, .90, .88], rug=[.07, .24], tono_losa=.08)
ROJO = material_propio('rojo-sants', 'marmol-rojo', losa=[.6, .5], junta=.0025, color=[.86, .98, 1.04], rug=[.05, .2], tono_losa=.2)
BANDEJA = material_propio('bandeja-sants', 'techo-bandeja', losa=None, color=[.56, .535, .485], rug=[.2, .32], metal=.25)
TERRAZO = material_propio('terrazo-anden', 'terrazo', losa=[4.8, 2.4], junta=.004, color=[1.2, 1.22, 1.3], rug=[.09, .26], pisado=.12)
BOTONES = material_propio('botones-anden', 'podotactil', color=[.13, .135, .14], macro=.12)
VITREA = material_propio('vitrea-sants', 'pintura', losa=[1.05, .95], junta=.012, color=[.80, .81, .81], rug=[.10, .2], rejunte=[.35, .36, .36],
                         tono_losa=.015, macro=.03, f0=.05)
PANEL = material_propio('panel-blanco', 'pintura', losa=[1.2, 5], junta=.008, color=[.80, .795, .77], rug=[.28, .42], rejunte=[.3, .3, .29], tono_losa=.01)
TRAVER = material_propio('crema-pared', 'marmol-crema', losa=[.9, .6], junta=.003, color=[.95, .93, .9], rug=[.12, .3])
PIEDRA = material_propio('piedra-hotel', 'granito-liso', losa=[1.177, 1.033], junta=.014, color=[.56, .475, .405], rejunte=[.05, .045, .04], tono_losa=.05,
                         relieve=.3, macro=.06)
ESPEJO = material_propio('espejo-hotel', 'acero-inox', losa=[1.765, 1.55], junta=.028, color=[.105, .21, .335], rug=[.02, .05], metal=1,
                         rejunte=[.02, .025, .03], tono_losa=.05, macro=.03)
FASCIA = material_propio('fascia-sants', 'hormigon-liso', losa=[1.2, 1.6], junta=.012, color=[.98, 1., 1.03], rug=[.5, .8], relieve=.35, rejunte=[.16, .16, .16])
PLAZA = material_propio('plaza-sants', 'hormigon', losa=[5.0, 5.0], junta=.012, color=[.62, .60, .57], rug=[.6, .9], tono_losa=.05, macro=.2)
GRISP = material_propio('prefabricado-gris', 'hormigon-liso', losa=[2.4, 2.9], junta=.02, color=[.62, .64, .66], rejunte=[.08, .08, .08], tono_losa=.05)
OSC = (.05, .055, .065)                                            # carpintería negra azulada
VERDE, ROJOI, NARANJA = (.0, .38, .10), (.62, .02, .025), (.80, .20, .02)


# --- letras corpóreas -------------------------------------------------------
_TIPO = {}


def _tipografia(texto, negrita):
    """Contorno relleno del texto a cuerpo 1. En una escena aparte: la principal tarda medio segundo en reevaluarse."""
    if (texto, negrita) in _GLIFOS:
        return _GLIFOS[texto, negrita]
    f = _TIPO.get(negrita)
    if f is None or f.name not in bpy.data.fonts:
        # Misma fuente que usa el juego. La conversión de WOFF2 a TTF ocurre
        # fuera de Git y permite construir los letreros en otra máquina.
        import tempfile
        from fontTools.ttLib import TTFont
        from fontTools.varLib.instancer import instantiateVariableFont
        with tempfile.TemporaryDirectory() as tmp:
            font = TTFont(os.path.join(PROY, 'dist/red/fonts/inter.woff2'))
            instantiateVariableFont(font, {'wght':600 if negrita else 400}, inplace=True)
            font.flavor = None
            path = os.path.join(tmp,'Inter.ttf')
            font.save(path)
            f = _TIPO[negrita] = bpy.data.fonts.load(path)
            f.pack()
    sc = bpy.data.scenes.get('tipografia') or bpy.data.scenes.new('tipografia')
    c = bpy.data.curves.new('t', 'FONT')
    c.body, c.font, c.size, c.resolution_u, c.align_x = texto, f, 1, 2, 'LEFT'
    o = bpy.data.objects.new('t', c)
    sc.collection.objects.link(o)
    vl = sc.view_layers[0]
    vl.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(vl.depsgraph))
    r = [(v.co.x, v.co.y) for v in me.vertices], [tuple(p.vertices) for p in me.polygons]
    bpy.data.objects.remove(o)
    bpy.data.curves.remove(c)
    bpy.data.meshes.remove(me)
    _GLIFOS[texto, negrita] = r
    return r


_GLIFOS = {}


def letras(texto, x, y, z, alto, giro=0, material='pintura', tinte=(1, 1, 1), fondo=.004, centro='CENTER', negrita=True, ancho=None, nombre='letras', **k):
    """Texto recortado, de frente a +z local, con espesor; y = línea de base; alto = mayúscula en metros."""
    from parodia import rotulo
    texto, alto, y = rotulo(texto, alto, ancho, y)
    V, T = _tipografia(texto, negrita)
    V = [(x_ * alto / .727, y_ * alto / .727) for x_, y_ in V]
    if centro in ('CENTER', 'RIGHT') and V:
        # Alinear el contorno, no el avance tipográfico. El texto «Accés» a
        # la izquierda de B solapaba la letra al tratar RIGHT como LEFT.
        extremo = max(p[0] for p in V)
        c_ = extremo if centro == 'RIGHT' else (extremo + min(p[0] for p in V)) / 2
        V = [(p[0] - c_, p[1]) for p in V]
    if ancho:                                             # estrecha para que quepa
        w = max(p[0] for p in V) - min(p[0] for p in V)
        s = min(1, ancho / w)
        V = [(p[0] * s, p[1]) for p in V]
    m = Malla(material)
    lados = {}
    for t in T:
        a = sum(V[t[i]][0] * V[t[(i + 1) % len(t)]][1] - V[t[(i + 1) % len(t)]][0] * V[t[i]][1] for i in range(len(t)))
        t = t if a > 0 else t[::-1]
        m.cara([(V[i][0], V[i][1], fondo) for i in t])
        for i in range(len(t)):
            e = (t[i], t[(i + 1) % len(t)])
            if e[::-1] in lados:
                lados.pop(e[::-1])
            else:
                lados[e] = 1
    if fondo > .015:                                      # canto sólo en letras de bulto
        for a, b in lados:
            m.cara([(*V[a], 0), (*V[b], 0), (*V[b], fondo), (*V[a], fondo)])
    with marco(x, z, giro, y):
        return m.objeto(nombre, tinte=tinte, **{'luz': 0, **k})


def flecha(x, y, z, lado, giro=0, rumbo=0, tinte=(1, 1, 1), **k):
    """Flecha de la señalética de Adif. rumbo: 0 arriba, 90 izquierda, 180 abajo, 270 derecha (según se mira)."""
    q = [(-.07, -.42), (.07, -.42), (.07, .16), (.29, -.06), (.29, .13), (0, .42), (-.29, .13), (-.29, -.06), (-.07, .16)]
    a = math.radians(rumbo)
    q = [(lado * (p[0] * math.cos(a) - p[1] * math.sin(a)), lado * (p[0] * math.sin(a) + p[1] * math.cos(a))) for p in q]
    m = Malla('pintura')
    m._plana(_ccw(q), [], lambda p: (p[0], p[1], .004))
    with marco(x, z, giro, y):
        return m.objeto('flecha', tinte=tinte, luz=0, **k)


def tren_icono(x, y, z, a, giro=0, tinte=(1, 1, 1)):
    m = Malla('pintura')
    c = redondea([(-.3 * a, -.32 * a), (.3 * a, -.32 * a), (.3 * a, .5 * a), (-.3 * a, .5 * a)], .16 * a, 4)
    v = [[(-.2 * a, .06 * a), (.2 * a, .06 * a), (.2 * a, .32 * a), (-.2 * a, .32 * a)], [(p[0] * .055 * a / 1 - .15 * a, p[1] * .055 * a - .14 * a) for p in circulo(0, 0, 1, 8)],
         [(p[0] * .055 * a + .15 * a, p[1] * .055 * a - .14 * a) for p in circulo(0, 0, 1, 8)]]
    m._plana(_ccw(c), [_ccw(h)[::-1] for h in v], lambda p: (p[0], p[1], .004))
    for s in (-1, 1):
        m._plana(_ccw([(s * .12 * a, -.36 * a), (s * .2 * a, -.36 * a), (s * .3 * a, -.5 * a), (s * .22 * a, -.5 * a)]), [], lambda p: (p[0], p[1], .004))
    with marco(x, z, giro, y):
        return m.objeto('icono tren', tinte=tinte, luz=0)


def banderola(x, z, ancho, campos, y=3.05, alto=.62, giro=0, doble=True, techo=TECHO, tirantes=3, nivel='P0'):
    """Rótulo colgado de Adif: caja negra con campos [(ancho, fondo, [(tipo, valor, dx, …)])]. Se lee desde +z local."""
    with capa(nivel=nivel, parte='services', luz=0), marco(x, z, giro, y):
        Malla('pintura').caja(-ancho / 2, ancho / 2, 0, alto, -.07, .07, .01).objeto('banderola', tinte=(.018, .018, .02))
        m = Malla('acero-inox')
        for i in range(tirantes):
            px = -ancho / 2 + .3 + (ancho - .6) * i / max(1, tirantes - 1)
            for s in (-.05, .05):
                barra(m, (px + s, alto, 0), (px + s, techo - y, 0), 'tubo22:6')
            m.caja(px - .1, px + .1, techo - y - .02, techo - y, -.06, .06, .004, '+y')
        m.objeto('tirantes')
        for cara_ in ((0, 180) if doble else (0,)):
            with marco(0, 0, cara_):
                px = -ancho / 2
                for w, fondo, cosas in campos:
                    if fondo is not None:
                        Malla('pintura').cara([(px + .01, .012, .0725), (px + w - .01, .012, .0725), (px + w - .01, alto - .012, .0725), (px + .01, alto - .012, .0725)]).objeto('campo', tinte=fondo)
                    for j, t in enumerate(cosas):
                        u = px + t[2]
                        fin = cosas[j + 1][2] if j + 1 < len(cosas) else w
                        libre = max(.01, fin - t[2] - .035)
                        if t[0] == 'fl':
                            flecha(u, alto / 2, .072, alto * .8, 0, t[1])
                        elif t[0] == 'tr':
                            tren_icono(u, alto / 2, .072, alto * .55)
                        elif t[0] == 'n':
                            letras(t[1], u, alto * .16, .072, alto * .68, centro='LEFT', negrita=False, ancho=libre)
                        elif t[0] == 't':
                            for i, (l, ng) in enumerate(zip(t[1], (False, True, True))):
                                letras(l, u, alto * (.66 - .27 * i), .072, alto * (.17 if i < 2 else .11), centro='LEFT', negrita=ng, ancho=libre)
                    px += w


# --- huecos de comunicaciones --------------------------------------------------
def rz(x0, x1, z0, z1):
    return [(x0, z0), (x0, z1), (x1, z1), (x1, z0)]


ESC, ASC = [], []
for f in E.elementos:
    if f.get('to') == 'P0' and f['kind'] in ('escalator', 'stairs'):
        ESC.append((f['kind'], f['x'], f['z'], f['w'], f['d'], f.get('angle', 0)))
    elif f['kind'] == 'lift' and f.get('to') == 'P0':
        ASC.append((f['x'], f['z'], f['w'], f['d']))
H_ESC = [rz(x - w / 2 - .12, x + w / 2 + .12, z - d / 2 - .0, z + d / 2 + .0) for _, x, z, w, d, _ in ESC]
H_ASC = [rz(x - w / 2 + .1, x + w / 2 - .1, z - d / 2 + .1, z + d / 2 - .1) for x, z, w, d in ASC]
METRO = rz(62.2, 66.2, -65.6, -54.6)                               # bajada a L3 y L5
HUECOS = H_ESC + H_ASC


def zona(pol, y, material, huecos=(), nombre='solado', nivel='P0', parte='base', origen=(0, 0), **k):
    """Solado de un polígono de shapely, con sus huecos."""
    for p in getattr(pol, 'geoms', [pol]):
        if p.area < .02:
            continue
        for q in trocea(p):
            solado([(a, b) for a, b in q.exterior.coords[:-1]], y, huecos=[[(a, b) for a, b in h.coords[:-1]] for h in q.interiors], nombre=nombre,
                   material=material, nivel=nivel, parte=parte, origen=origen, **k)


def trocea(p, lado=52.):
    x0, z0, x1, z1 = p.bounds
    nx, nz = max(1, math.ceil((x1 - x0) / lado)), max(1, math.ceil((z1 - z0) / lado))
    r = []
    for i in range(nx):
        for j in range(nz):
            q = p.intersection(box(x0 + (x1 - x0) * i / nx, z0 + (z1 - z0) * j / nz, x0 + (x1 - x0) * (i + 1) / nx, z0 + (z1 - z0) * (j + 1) / nz))
            r += [g for g in getattr(q, 'geoms', [q]) if g.geom_type == 'Polygon' and g.area > .02]
    return r


# =============================================================================
# ANDENES
# =============================================================================
COLUMNA_Z = {}


def ocupado(x, z, m=2.2):
    return any(abs(e[1] - x) < 2 and abs(z - e[2]) < e[4] / 2 + m for e in ESC) or any(abs(a[0] - x) < 2 and abs(z - a[1]) < a[3] / 2 + m for a in ASC)


for _p in E.andenes:
    ave = _p['x'] in AVE
    base_ = -72.0 if ave else -26.4
    z0_, z1_ = _p['z'] - _p['d'] / 2 + 6, _p['z'] + _p['d'] / 2 - 6
    lista = [base_ + 16 * i for i in range(-14, 20)]
    lista = [z + (-.5 if ave and z == -88 else 0) for z in lista]
    lista = [z for z in lista if z0_ < z < z1_ and not ocupado(_p['x'], z)]
    if ave and not any(abs(z + 99.5) < 5 for z in lista):
        lista = [z for z in lista if abs(z + 99.5) > 9] + [-99.5]
    COLUMNA_Z[_p['x']] = sorted(lista)


def columna_anden():
    """Pilar oval de 1,9 × 3,6 m chapado en vítrea blanca, con juntas de acero y cabeza."""
    m = Malla(VITREA)
    def oval(a, b, n=9):
        r = a / 2
        c = [(r * math.cos(t), -(b / 2 - r) - r * math.sin(t)) for t in np.linspace(0, math.pi, n)]
        return c + [(-x, -z) for x, z in c]
    q = oval(1.9, 3.6)
    m.prisma(q, .16, 3.12, curvo=True, sin='-y +y')
    m.mat = 'granito-gris-oscuro'
    m.prisma(oval(1.86, 3.56), 0, .16, curvo=True, sin='-y')
    m.mat = 'acero-inox'
    for y in (.16, 1.11, 2.06, 2.98):
        m.prisma(oval(1.925, 3.625), y, y + .028, curvo=True)
    m.mat = 'pintura'
    m.prisma(redondea(rect(0, 0, 3.0, 4.6), .25, 3), 3.12, 3.34, bisel=.02)
    return m.objeto('pilar oval', nivel='N1', parte='base')


def viga_anden(x, z0, z1, cols):
    """Viga longitudinal sobre el eje del andén: costados negros y panel blanco por debajo, con cartelas en los pilares."""
    ALTO, BAJO, W, C = 5.35, 3.34, 1.5, 5.2
    ps = {z0: ALTO, z1: ALTO}
    for c in cols:
        for d, h in ((-2.3 - C, ALTO), (-2.3, BAJO), (2.3, BAJO), (2.3 + C, ALTO)):
            z = min(max(c + d, z0), z1)
            hh = h
            if z != c + d:                                # la viga acaba en un hueco: la cartela se corta
                t = (abs(z - c) - 2.3) / C
                hh = BAJO + (ALTO - BAJO) * min(1, max(0, t))
            ps[round(z, 3)] = min(hh, ps.get(round(z, 3), 9)) if z in (z0, z1) else hh
    L = sorted(ps.items())
    yt = NEGRO - YN
    b, s = Malla(BLANCO_P), Malla('negro')
    for (a, ya), (c, yc) in zip(L[:-1], L[1:]):
        if c - a < .01:
            continue
        b.cara([(x - W, YN + ya, a), (x + W, YN + ya, a), (x + W, YN + yc, c), (x - W, YN + yc, c)],
               uv=[(0, a), (2 * W, a), (2 * W, c), (0, c)])
        for e in (-1, 1):
            p = [(x + e * (W + .03), YN + ya - .05, a), (x + e * (W + .03), YN + yc - .05, c), (x + e * (W + .03), YN + yt, c), (x + e * (W + .03), YN + yt, a)]
            s.cara(p if e < 0 else p[::-1])
            p = [(x + e * W, YN + ya - .05, a), (x + e * W, YN + yc - .05, c), (x + e * (W + .03), YN + yc - .05, c), (x + e * (W + .03), YN + ya - .05, a)]
            s.cara(p if e > 0 else p[::-1])
            p = [(x + e * W, YN + ya - .05, a), (x + e * W, YN + yc - .05, c), (x + e * W, YN + yc, c), (x + e * W, YN + ya, a)]
            s.cara(p[::-1] if e > 0 else p)
    for z, e in ((z0, -1), (z1, 1)):
        y = dict(L)[z]
        p = [(x - W, YN + y, z), (x + W, YN + y, z), (x + W, YN + yt, z), (x - W, YN + yt, z)]
        s.cara(p if e > 0 else p[::-1])
    b.objeto('viga blanca', nivel='N1', parte='cover', luz=5)
    s.objeto('viga costados', nivel='N1', parte='cover', luz=1.5)


BLANCO_P = material_propio('panel-viga', 'pintura', losa=[1.0, 1.3], junta=.016, color=[.78, .78, .76], rug=[.3, .45], rejunte=[.03, .03, .03], tono_losa=.02)


def andenes():
    huec = {p['x']: [h for h in HUECOS if abs(sum(a for a, _ in h) / 4 - p['x']) < 1] for p in E.andenes}
    for p in E.andenes:
        x, w, a, b = p['x'], p['w'], p['z'] - p['d'] / 2, p['z'] + p['d'] / 2
        n = math.ceil((b - a) / 55)
        # testero de la placa y su muro
        for i in range(n):
            z0, z1 = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
            for s in (-1, 1):
                e = x + s * w / 2
                m = Malla('hormigon-liso')                # borde gastado de hormigón, con vuelo
                m.caja(e - s * .46, e, YN - .16, YN, z0, z1, .012, ('-x' if s > 0 else '+x') + ('' if i == 0 else '-z') + ('' if i == n - 1 else '+z'))
                m.objeto('borde', nivel='N1', parte='rails', tinte=(.62, .60, .56))
                m = Malla('hormigon-liso')
                q = [(e - s * .14, YN - 1.0, z1), (e - s * .14, YN - 1.0, z0), (e - s * .14, YN - .16, z0), (e - s * .14, YN - .16, z1)]
                m.cara(q if s > 0 else q[::-1])
                q = [(e, YN - .16, z0), (e - s * .14, YN - .16, z0), (e - s * .14, YN - .16, z1), (e, YN - .16, z1)]
                m.cara(q if s > 0 else q[::-1])
                m.objeto('muro de andén', nivel='N1', parte='rails', tinte=(.36, .35, .33), luz=2)
                solado(rz(min(e - s * .46, e - s * 1.36), max(e - s * .46, e - s * 1.36), z0, z1), YN + .003, nivel='N1', parte='rails', material=BOTONES, nombre='botones')
                solado(rz(min(e - s * 1.36, e - s * 1.49), max(e - s * 1.36, e - s * 1.49), z0, z1), YN + .003, nivel='N1', parte='rails', material='pintura-vial',
                       tinte=(1.0, .82, .05) if False else None, nombre='línea amarilla')
        zona(box(x - w / 2 + 1.49, a, x + w / 2 - 1.49, b), YN, TERRAZO, nombre='solado andén', nivel='N1', parte='rails', origen=(x, 0))
        for z, s in ((a, -1), (b, 1)):
            m = Malla('hormigon-liso')
            q = [(x - w / 2 + .1, YN - 1, z), (x + w / 2 - .1, YN - 1, z), (x + w / 2 - .1, YN, z), (x - w / 2 + .1, YN, z)]
            m.cara(q if s > 0 else q[::-1]).objeto('testero', nivel='N1', parte='rails', tinte=(.4, .39, .37), luz=2)
        # viga y pilares
        cols = COLUMNA_Z[x]
        cortes = sorted([(min(q[1] for q in h) - .5, max(q[1] for q in h) + .5) for h in huec[x]])
        tramos, z = [], a + 1.5
        for c0, c1 in cortes:
            if c0 - z > 3:
                tramos.append((z, c0))
            z = max(z, c1)
        tramos.append((z, b - 1.5))
        for z0, z1 in tramos:
            viga_anden(x, z0, z1, [c for c in cols if z0 < c < z1])
    repetir(columna_anden(), [(x, YN, z) for x, l in COLUMNA_Z.items() for z in l], 'pilar oval')


def cajon():
    """Cajón de vías: solera, muros, techo negro con los huecos, conductos, tubos fluorescentes y catenaria rígida."""
    yb = YN + CARRIL - .172 - .16
    fondo = box(NX0, NZ0, NX1, NZ1)
    huella = unary_union([box(p['x'] - p['w'] / 2 + .1, p['z'] - p['d'] / 2, p['x'] + p['w'] / 2 - .1, p['z'] + p['d'] / 2) for p in E.andenes])
    zona(fondo.difference(huella), yb, 'hormigon-liso', nombre='solera de vías', nivel='N1', parte='rails', tinte=(.26, .245, .225), luz=2.5)
    zona(huella, yb, 'hormigon-liso', nombre='solera bajo andén', nivel='N1', parte='rails', tinte=(.2, .2, .2), luz=0) if False else None
    for t in E.vias.values():
        n = 8
        for i in range(n):
            a, b = t['z0'], t['z1']
            via(t, a + (b - a) * i / n, a + (b - a) * (i + 1) / n, balasto=False, placa=True, tinte=(.42, .40, .37) if False else None, luz=2)
    # techo
    hh = unary_union([Polygon(h) for h in HUECOS])
    for p in trocea(fondo.difference(hh)):
        techo(p.exterior.coords[:-1], NEGRO, huecos=[h.coords[:-1] for h in p.interiors], nombre='techo negro', material='negro', tinte=(1.6, 1.6, 1.7), nivel='N1', parte='cover', luz=2)
    # muros laterales y bocas de túnel
    for x, s in ((NX0, 1), (NX1, -1)):
        n = 9
        for i in range(n):
            z0, z1 = NZ0 + (NZ1 - NZ0) * i / n, NZ0 + (NZ1 - NZ0) * (i + 1) / n
            m = Malla('hormigon')
            q = [(x, yb, z0), (x, yb, z1), (x, NEGRO, z1), (x, NEGRO, z0)]
            m.cara(q if s < 0 else q[::-1]).objeto('muro pantalla', nivel='N1', parte='base', tinte=(.34, .335, .32), luz=2)
    for z, s in ((NZ0, 1), (NZ1, -1)):
        bocas, xs = [], sorted(t['x'] for t in E.vias.values())
        grupos = []
        for x in xs:
            if grupos and x - grupos[-1][-1] < 6:
                grupos[-1].append(x)
            else:
                grupos.append([x])
        mm = Malla('hormigon')
        cont = [(NX0, yb), (NX1, yb), (NX1, NEGRO), (NX0, NEGRO)]
        hs = [np.array([(g[0] - 2.5, yb + .02), (g[-1] + 2.5, yb + .02), (g[-1] + 2.5, yb + 6.1), (g[0] - 2.5, yb + 6.1)]) for g in grupos]
        mm._plana(np.array(cont, float), [h[::-1] for h in hs], lambda p: (p[0], p[1], z), haz=s > 0)
        for h in hs:                                      # túnel que se pierde en negro
            x0, x1, y0, y1 = h[0][0], h[1][0], h[0][1], h[2][1]
            z2 = z - s * 14
            mm.mat = 'negro'
            for q in ([(x0, y0, z), (x0, y1, z), (x0, y1, z2), (x0, y0, z2)], [(x1, y0, z), (x1, y0, z2), (x1, y1, z2), (x1, y1, z)],
                      [(x0, y1, z), (x1, y1, z), (x1, y1, z2), (x0, y1, z2)], [(x0, y0, z), (x0, y0, z2), (x1, y0, z2), (x1, y0, z)],
                      [(x0, y0, z2), (x0, y1, z2), (x1, y1, z2), (x1, y0, z2)]):
                mm.cara(q if s < 0 else q[::-1])
            mm.mat = 'hormigon'
        mm.objeto('boca de túnel', nivel='N1', parte='base', tinte=(.34, .335, .32), luz=1.5)
    # conductos de chapa engatillada, uno por borde de andén
    for p in E.andenes:
        for s in (-1, 1):
            x = p['x'] + s * (p['w'] / 2 - .1)
            a, b = p['z'] - p['d'] / 2 + 12, p['z'] + p['d'] / 2 - 12
            n = math.ceil((b - a) / 50)
            for i in range(n):
                z0, z1 = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
                m = Malla('zinc')
                R = .40
                c = [(x + R * math.cos(t), 0) for t in ()]
                nt, paso = 12, 1.25
                k = int((z1 - z0) / paso)
                perf_ = [(R * math.cos(2 * math.pi * j / nt), R * math.sin(2 * math.pi * j / nt)) for j in range(nt)]
                m.extruir(perf_, [(x, YN + 5.28, z0), (x, YN + 5.28, z1)], tapas=(i == 0, i == n - 1))
                for j in range(k + 1):                    # engatillado y abrazaderas
                    zz = z0 + (z1 - z0) * (j + .5) / (k + 1)
                    q = [(p_[0] * 1.025, p_[1] * 1.025) for p_ in perf_]
                    m.extruir(q, [(x, YN + 5.28, zz - .018), (x, YN + 5.28, zz + .018)], tapas=(True, True))
                m.objeto('conducto', nivel='N1', parte='cover', luz=0, tinte=(1.05, 1.05, 1.02))
                q = Malla('acero-pintado')
                for zz in np.arange(z0 + 2, z1, 6.):
                    for e in (-1, 1):
                        barra(q, (x + e * .42, YN + 5.28, zz), (x + e * .42, NEGRO, zz), 'pletina30x6')
                q.objeto('cuelgues', nivel='N1', parte='cover', luz=0, tinte=(.2, .2, .2))
    # líneas de tubos fluorescentes sobre el borde de cada andén
    for p in E.andenes:
        for s in (-1, 1):
            x = p['x'] + s * (p['w'] / 2 - 1.35)
            a, b = p['z'] - p['d'] / 2 + 3, p['z'] + p['d'] / 2 - 3
            tr = [(a, b)]
            n = int((b - a) / 48) + 1
            for i in range(n):
                z0, z1 = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
                m, l = Malla('acero-pintado'), Malla('lampara')
                y = YN + 3.55
                m.caja(x - .05, x + .05, y, y + .09, z0, z1, .008)
                for zz in np.arange(z0 + .02, z1 - 1.4, 1.53):
                    l.extruir([(-.045, .01), (-.03, -.025), (0, -.036), (.03, -.025), (.045, .01)], [(x, y, zz), (x, y, zz + 1.45)], abierto=True)
                for zz in np.arange(z0 + 1.5, z1, 4.6):
                    barra(m, (x, y + .09, zz), (x, NEGRO, zz), 'tubo22:6')
                m.objeto('regleta', nivel='N1', parte='cover', luz=0, tinte=(1.6, 1.6, 1.6))
                l.objeto('fluorescentes', nivel='N1', parte='cover', luz=0, tinte=(.93, 1., 1.02))
            nz = int((b - a) / 12)
            for i in range(nz):
                z = a + (b - a) * (i + .5) / nz
                luz_panel(x, YN + 3.50, z, .12, 11.5, 11.5 * 2100, (.93, 1., 1.0), nivel='N1')
    # catenaria rígida: perfil de aluminio con el hilo y soportes al techo
    for t in E.vias.values():
        n = 8
        for i in range(n):
            z0, z1 = t['z0'] + (t['z1'] - t['z0']) * i / n, t['z0'] + (t['z1'] - t['z0']) * (i + 1) / n
            m = Malla('aluminio')
            y = YN + 4.60
            m.extruir([(-.045, .115), (-.04, .105), (-.012, .03), (-.007, .0), (.007, 0), (.012, .03), (.04, .105), (.045, .115)], [(t['x'], y, z0), (t['x'], y, z1)])
            m.objeto('catenaria rígida', nivel='N1', parte='cover', luz=0, tinte=(.55, .55, .55))
            m = Malla('acero-pintado')
            for zz in np.arange(z0 + 5, z1, 10.):
                for e in (-1, 1):
                    barra(m, (t['x'] + e * .32, y + .33, zz), (t['x'] + e * .32, NEGRO, zz), 'tubo40:8')
                m.caja(t['x'] - .4, t['x'] + .4, y + .30, y + .36, zz - .04, zz + .04, .005)
                m.caja(t['x'] - .05, t['x'] + .05, y + .115, y + .30, zz - .05, zz + .05, .005)
            m.objeto('soportes', nivel='N1', parte='cover', luz=0, tinte=(.18, .18, .19))


# =============================================================================
# VESTÍBULO
# =============================================================================
TABIQUES = []                                                      # huellas opacas que tapan suelo y techo


def pilares():
    PIL.objeto if False else None
    sitios_n = [(x, YP, -26.4 if x not in AVE else -26.4) for x in EJES[:-1]]
    sitios_s = [(x, YP, -72.0 if x in AVE else -77.0) for x in EJES[:-1]]
    m = Malla(PANEL)
    q = achaflana(rect(0, 0, 1.9, 3.2), .03)
    m.prisma(q, .14, TECHO, sin='-y +y')
    m.mat = 'acero-inox'
    m.prisma(rect(0, 0, 1.93, 3.23), 0, .14, sin='-y', bisel=.004)
    for y in (2.45,):
        m.prisma(rect(0, 0, 1.915, 3.215), y, y + .018, sin='')
    repetir(m.objeto('pilar vestíbulo', nivel='P0', parte='base'), sitios_n + sitios_s, 'pilar vestíbulo')
    # armario de incendios en cada pilar
    m = Malla('pintura')
    m.caja(.951, .957, .25, 1.75, -.55, .35, .002)
    g = m.objeto('registro', nivel='P0', parte='base', tinte=(.86, .85, .82), luz=0)
    repetir(g, sitios_n + sitios_s, 'registro')
    m = Malla('pintura')
    for i in range(3):
        m.cara([(.958, 2.05, .3 - .32 * i), (.958, 2.05, .02 - .32 * i), (.958, 2.37, .02 - .32 * i), (.958, 2.37, .3 - .32 * i)])
    repetir(m.objeto('señal incendios', nivel='P0', parte='services', tinte=(.55, .01, .015), luz=0), sitios_n + sitios_s, 'señal incendios')
    return sitios_n + sitios_s


# bloques cerrados de la planta baja: (x0, x1, z0, z1)
BLOQUES = {
    'venta-izq': (-47.3, -20.6, -75.4, -55.6), 'venta-izq2': (-20.6, -6.4, -67.0, -55.6),
    'venta-der': (7.9, 33.4, -67.0, -55.6), 'control-este': (47.9, 51.7, -67.0, -53.2),
    'consigna': (XO, -60.1, -104.0, -67.0), 'cuarto-o': (XO, -60.1, -66.0, -52.0),
    'policia': (61.0, XE, -104.0, -80.0), 'tienda-e': (61.0, XE, -79.4, -67.4), 'aseos-e': (60.7, XE, -48.6, -38.6), 'tienda-e2': (60.7, XE, -36.5, -28.0),
    'local-o1': (-51.5, -35.5, FS + .3, -100.9), 'local-o2': (-28.6, -12.6, FS + .3, -100.9),
    'aseos-s': (20.3, 28.3, FS + .3, -107.7), 'hotel': (30.2, 36.0, FS - .9, -112.2),
    'cafeteria': (43.46, XE, .7, 17.7), 'local-n': (10.83, 23.83, -1.88, 14.12), 'aseos-n': (-54.4, -46.4, 17.84, FN - .2)}

PASILLO = [box(-58.5, -45.6, 60.5, -27.4), box(58.6, FS, 60.8, FN), box(-6.1, FS, 5.9, -45.6), box(6.3, FS, 9.5, -67.2),
           box(-1.2, 14.6, 43.2, FN), box(24.2, -27.4, 43.2, 14.6), box(XO, FS, XE, -115.2)]


def suelo_vestibulo():
    todo = box(XO, FS, XE, FN)
    hh = unary_union([Polygon(h) for h in HUECOS + [METRO]])
    osc = unary_union(PASILLO + [box(60.5, -66, 62.2, -27)]).intersection(todo).difference(hh)
    cla = todo.difference(osc).difference(hh)
    zona(cla, YP, CREMA, nombre='mármol crema', origen=(0, 0))
    zona(osc, YP, ROJO, nombre='mármol rojo', origen=(0, 0))
    # encaminamiento: acanaladura negra de 60 cm con cruces de botones
    m = Malla('goma')
    def banda(x0, z0, x1, z1):
        for i in range(8):
            o = -.28 + .08 * i
            if abs(x1 - x0) > abs(z1 - z0):
                m.caja(x0, x1, YP, YP + .004, z0 + o - .024, z0 + o + .024, 0, '-y')
            else:
                m.caja(x0 + o - .024, x0 + o + .024, YP, YP + .004, z0, z1, 0, '-y')
    # La acanaladura enlaza cada pavimento de botones sin interrumpirse
    # metros antes ni pasar por encima de las piezas de advertencia.
    cruces = (-36., -4., -1., 27.4, 34.4, 41.8)
    anterior = -57.
    for x in cruces:
        banda(anterior, -31., x - .60, -31.)
        anterior = x + .60
    banda(anterior, -31., 57.5, -31.)
    banda(-1.0, FS + 1, -1.0, -31.6)
    banda(34.4, -30.4, 34.4, FN - .6)
    banda(11.0, -115, 11.0, -99.2)
    m.objeto('encaminamiento', nivel='P0', parte='base', luz=0, tinte=(.55, .55, .55))
    m = Malla('goma')
    for x, z in [(x, -31.) for x in cruces] + [(11., -98.6)]:
        for i in range(12):
            for j in range(12):
                m.caja(x - .58 + .105 * i - .018, x - .58 + .105 * i + .018, YP, YP + .005, z - .58 + .105 * j - .018, z - .58 + .105 * j + .018, 0, '-y')
    m.objeto('botones', nivel='P0', parte='base', luz=0, tinte=(.5, .5, .5))


def techo_vestibulo(pil):
    """Bandejas de aluminio lacado de 2,0 × 0,5 m con los cantos vueltos, tapajuntas de 9 cm y focos al tresbolillo."""
    libre = box(XO, FS + .25, XE, FN - .25).difference(unary_union([box(b[0], b[2], b[1], b[3]) for b in BLOQUES.values()]))
    prof = [(0, 0), (.014, -.011), (.25, -.015), (.486, -.011)]
    nx = 3
    xs = np.linspace(XO, XE, nx + 1)
    zs = np.arange(FS + .25, FN - .3, .5)
    tr = 4
    for i in range(nx):
        for j in range(tr):
            m = Malla(BANDEJA)
            z = zs[len(zs) * j // tr:len(zs) * (j + 1) // tr]
            for z0 in z:
                for (a, ya), (b, yb) in zip(prof, prof[1:] + [(.5, 0)]):
                    m.cara([(xs[i], TECHO + ya, z0 + a), (xs[i + 1], TECHO + ya, z0 + a), (xs[i + 1], TECHO + yb, z0 + b), (xs[i], TECHO + yb, z0 + b)], suave=0)
            m.objeto('bandejas', nivel='P0', parte='cover', luz=3)
    m = Malla(BANDEJA)
    X = np.arange(XO + .7, XE, 2.0)
    for x in X:
        for a, b in ((FS + .25, -73), (-73, -26), (-26, FN - .25)):
            m.caja(x - .045, x + .045, TECHO - .026, TECHO - .008, a, b, .004, '+y')
    m.objeto('tapajuntas', nivel='P0', parte='cover', luz=0, tinte=(1.12, 1.12, 1.1))
    m = Malla(BANDEJA)
    for z in np.arange(FS + 6.25, FN - 1, 8.0):
        for i in range(nx):
            m.caja(xs[i], xs[i + 1], TECHO - .028, TECHO - .008, z - .05, z + .05, .004, '+y')
    m.objeto('tapajuntas cruzadas', nivel='P0', parte='cover', luz=0, tinte=(1.12, 1.12, 1.1))
    # focos
    from shapely.prepared import prep
    from shapely.geometry import Point
    z_ = prep(libre.difference(unary_union([box(p[0] - 1.2, p[2] - 1.9, p[0] + 1.2, p[2] + 1.9) for p in pil])).buffer(-.35))
    f = []
    for j, z in enumerate(np.arange(FS + 1.5, FN - .8, 2.0)):
        for x in X[(j % 2)::2]:
            if z_.contains(Point(x + 1.0, z)):
                f.append((float(x + 1.0), TECHO, float(z)))
    m = Malla('acero-pintado')
    m.torno([(.098, .0), (.104, -.03), (.135, -.034), (.142, -.018), (.142, -.012)][::-1], n=14)
    m.mat = 'lampara'
    m.tapa(circulo(0, 0, .099, 14), -.031, False)
    g = m.objeto('foco', nivel='P0', parte='cover', luz=0)
    for o in g:
        if o['material'] == 'acero-pintado':
            o['tinte'] = [2.5, 2.5, 2.45]
    repetir(g, f, 'foco')
    for p in f:
        luz_foco(p[0], p[1] - .05, p[2], 2600, (1, .93, .83), angulo=105, radio=.095, nivel='P0')
    # difusores, rociadores y detectores
    d = [(x + 1, TECHO, z) for i, x in enumerate(X[1::4]) for z in np.arange(FS + 8.5 + 4 * (i % 2), FN - 3, 12.) if z_.contains(Point(x + 1, z))]
    m = Malla(BANDEJA)
    for r in (.30, .235, .17, .105):
        m.torno([(r - .055, -.012), (r - .02, -.045), (r, -.05), (r + .004, -.044), (r - .015, -.012)], n=18)
    repetir(m.objeto('difusor', nivel='P0', parte='cover', luz=0, tinte=(1.05, 1.05, 1.02)), d, 'difusor')
    r = [(x + 1.0, TECHO, z + 1.0) for i, x in enumerate(X[::2]) for z in np.arange(FS + 3.5, FN - 2, 4.) if z_.contains(Point(x + 1, z + 1))]
    m = Malla('acero-inox')
    m.torno([(.0, -.075), (.022, -.075), (.022, -.069), (.006, -.06), (.007, -.03), (.02, -.025), (.022, -.012)], n=7)
    repetir(m.objeto('rociador', nivel='P0', parte='cover', luz=0, tinte=(.35, .33, .3)), r, 'rociador')
    return f


def altillo(x0, x1, zf, zb, frente=1, y0=2.42, mod=1.62, giro=0):
    """Cuerpo alto sobre taquillas y control: banda blanca ligeramente inclinada y corrida de ventanas de oficina con persianas.
    zf: plano del frente; zb: fondo; frente: +1 mira a +z."""
    s = frente
    X = (x0, x1)
    blanco = (.86, .855, .84)
    YB, YV0, YV1 = 3.86, 3.92, 4.84
    m = Malla('pintura')
    # banda: arranca 10 cm más atrás arriba que abajo
    q = [(X[0], y0, zf), (X[1], y0, zf), (X[1], YB, zf - s * .10), (X[0], YB, zf - s * .10)]
    m.cara(q if s > 0 else q[::-1])
    q = [(X[0], YB, zf - s * .10), (X[1], YB, zf - s * .10), (X[1], YB, zf - s * .34), (X[0], YB, zf - s * .34)]
    m.cara(q if s > 0 else q[::-1])
    q = [(X[0], y0, zf), (X[1], y0, zf), (X[1], y0, zb), (X[0], y0, zb)]
    m.cara(q[::-1] if s > 0 else q)
    for x, e in ((X[0], -1), (X[1], 1)):
        q = [(x, y0, zf), (x, y0, zb), (x, TECHO, zb), (x, TECHO, zf - s * .34), (x, YB, zf - s * .34), (x, YB, zf - s * .1)]
        m.cara(q if (e * s) > 0 else q[::-1])
    m.objeto('altillo', nivel='P0', parte='base', tinte=blanco)
    n = max(1, round((x1 - x0) / mod))
    p, c, v = Malla('pintura'), Malla('acero-pintado'), Malla('vidrio')
    zv = zf - s * .30
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        p.caja(x - .07, x + .07, YB, TECHO, zv - .10, zv + .06, 0, '-y +y')
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n + .07, x0 + (x1 - x0) * (i + 1) / n - .07
        for q0, q1 in ((YV0 - .06, YV0), (YV1, TECHO)):
            c.caja(a, b, q0, q1, zv - .05, zv + .03, 0, '-x +x')
        for xx in (a, b - .035):
            c.caja(xx, xx + .035, YV0, YV1, zv - .05, zv + .03, 0, '-y +y')
        c.caja((a + b) / 2 - .02, (a + b) / 2 + .02, YV0, YV1, zv - .05, zv + .03, 0, '-y +y')
        v.cara([(a, YV0, zv), (b, YV0, zv), (b, YV1, zv), (a, YV1, zv)])
    p.objeto('machones', nivel='P0', parte='base', tinte=blanco, luz=0)
    c.objeto('carpintería altillo', nivel='P0', parte='base', tinte=OSC, luz=0)
    v.objeto('vidrio altillo', nivel='P0', parte='base', luz=0)
    # oficina: fondo claro, techo y fluorescentes; persianas verticales a tramos
    w = Malla('pintura')
    zi = zv - s * 3.2
    w.cara([(x0, YB, zi), (x1, YB, zi), (x1, TECHO, zi), (x0, TECHO, zi)] if s > 0 else [(x0, YB, zi), (x0, TECHO, zi), (x1, TECHO, zi), (x1, YB, zi)])
    w.cara([(x0, YB, zv), (x1, YB, zv), (x1, YB, zi), (x0, YB, zi)] if s > 0 else [(x0, YB, zv), (x0, YB, zi), (x1, YB, zi), (x1, YB, zv)])
    w.objeto('oficina', nivel='P0', parte='base', tinte=(.72, .72, .62), luz=2)
    pl = Malla('pintura')
    rng = np.random.default_rng(int(abs(x0 * 10)))
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n + .11, x0 + (x1 - x0) * (i + 1) / n - .11
        r = rng.random()
        k = (0, .5, 1.)[int(r * 3)]
        for xx in np.arange(a, a + (b - a) * k - .04, .085):
            pl.cara([(xx, YV0, zv - s * .10), (xx + .055, YV0, zv - s * .16), (xx + .055, YV1, zv - s * .16), (xx, YV1, zv - s * .10)])
    pl.objeto('persianas', nivel='P0', parte='base', tinte=(.45, .46, .44), luz=0)
    l = Malla('lampara')
    for i in range(0, n, 2):
        x = x0 + (x1 - x0) * (i + .5) / n
        l.caja(x - .3, x + .3, TECHO - .05, TECHO - .01, zv - s * 1.8 - .3, zv - s * 1.8 + .3, 0, '+y')
        luz_panel(x, TECHO - .06, zv - s * 1.8, .6, .6, 2600, (1, .97, .88), nivel='P0')
    l.objeto('fluorescente oficina', nivel='P0', parte='cover', luz=0)


def volumen(b, alto=TECHO, material=PANEL, tinte=None, nombre='volumen', caras='nsoe', zocalo=True):
    """Paredes de un cuarto cerrado con su zócalo de acero."""
    x0, x1, z0, z1 = b
    m = Malla(material)
    y0 = YP + (.12 if zocalo else 0)
    P_ = {'n': ((x0, z1), (x1, z1)), 's': ((x1, z0), (x0, z0)), 'e': ((x1, z1), (x1, z0)), 'o': ((x0, z0), (x0, z1))}
    z_ = Malla('acero-inox')
    for c in caras:
        a, d = P_[c]
        m.cara([(a[0], y0, a[1]), (d[0], y0, d[1]), (d[0], YP + alto, d[1]), (a[0], YP + alto, a[1])])
        if zocalo:
            n = np.array([(d[1] - a[1]), -(d[0] - a[0])], float)
            n = -n / np.linalg.norm(n) * .008
            q = [(a[0] + n[0] * -1, a[1] + n[1] * -1), (d[0] + n[0] * -1, d[1] + n[1] * -1)]
            z_.cara([(q[0][0], YP, q[0][1]), (q[1][0], YP, q[1][1]), (q[1][0], y0 + .01, q[1][1]), (q[0][0], y0 + .01, q[0][1])])
    if alto < TECHO - .1:
        m.tapa(rz(x0, x1, z0, z1), YP + alto)
    g = m.objeto(nombre, nivel='P0', parte='base', tinte=tinte)
    if zocalo:
        z_.objeto('zócalo', nivel='P0', parte='base', luz=0)
    return g


def escaparate(b, lados, rotulo, fondo, letra=(1, 1, 1), color_luz=(1, .95, .86), tipo='tienda', semilla=1, ylum=2.75):
    """Local comercial: frente de vidrio con carpintería, faja de rótulo hasta el techo, interior con estanterías y luz propia."""
    x0, x1, z0, z1 = b
    P_ = {'n': ((x0, z1), (x1, z1)), 's': ((x1, z0), (x0, z0)), 'e': ((x1, z1), (x1, z0)), 'o': ((x0, z0), (x0, z1))}
    ciegos = ''.join(c for c in 'nsoe' if c not in lados)
    volumen(b, caras=ciegos)
    rng = np.random.default_rng(semilla)
    for c in lados:
        a, d = P_[c]
        L = math.dist(a, d)
        giro = math.degrees(math.atan2(-(d[1] - a[1]), d[0] - a[0]))
        with marco(a[0], a[1], giro, YP), capa(nivel='P0', parte='base'):
            m = Malla(PANEL)                              # pilastras de borde y paño alto
            m.caja(0, .32, 0, TECHO, -.35, 0, .01, '-y+y')
            m.caja(L - .32, L, 0, TECHO, -.35, 0, .01, '-y+y')
            m.caja(.32, L - .32, 3.62, TECHO, -.30, -.02, .006, '+y-x+x')
            m.objeto('pilastras')
            m = Malla('pintura')
            m.caja(.32, L - .32, 2.85, 3.62, -.34, .06, .012, '-x+x')
            m.objeto('faja rótulo', tinte=fondo)
            letras(rotulo, L / 2, 3.10, .062, .30, tinte=letra, material='pintura', fondo=.03)
            n = max(2, round((L - .64) / 1.55))
            xs = np.linspace(.32, L - .32, n + 1)
            pu = n // 2
            c_, v = Malla('acero-pintado'), Malla('vidrio')
            for i, x in enumerate(xs):
                c_.caja(x - .025, x + .025, 0, 2.85, -.16, -.09, .003, '-y+y')
            for i in range(n):
                if i == pu:
                    c_.caja(xs[i] + .025, xs[i + 1] - .025, 2.42, 2.48, -.16, -.09, .003, '-x+x')
                    v.cara([(xs[i] + .02, 2.48, -.125), (xs[i + 1] - .02, 2.48, -.125), (xs[i + 1] - .02, 2.85, -.125), (xs[i] + .02, 2.85, -.125)])
                    continue
                c_.caja(xs[i] + .025, xs[i + 1] - .025, 0, .10, -.16, -.09, .003, '-x+x-y')
                v.cara([(xs[i] + .02, .1, -.125), (xs[i + 1] - .02, .1, -.125), (xs[i + 1] - .02, 2.85, -.125), (xs[i] + .02, 2.85, -.125)])
            c_.objeto('carpintería local', tinte=OSC, luz=0)
            v.objeto('vidrio local', luz=0)
    # interior
    with capa(nivel='P0', parte='base'):
        i0, i1, j0, j1 = x0 + .18, x1 - .18, z0 + .18, z1 - .18
        m = Malla('pintura')
        for c in ciegos:
            a, d = {'n': ((i1, j1), (i0, j1)), 's': ((i0, j0), (i1, j0)), 'e': ((i1, j0), (i1, j1)), 'o': ((i0, j1), (i0, j0))}[c]
            m.cara([(a[0], YP, a[1]), (d[0], YP, d[1]), (d[0], YP + ylum + .1, d[1]), (a[0], YP + ylum + .1, a[1])])
        m.objeto('interior local', tinte=(.82, .80, .76), luz=2)
        techo(rz(x0 + .2, x1 - .2, z0 + .2, z1 - .2), YP + 2.88, material='techo-placa', nombre='techo local', parte='cover', luz=2)
        l = Malla('lampara')
        nx, nz = max(1, round((x1 - x0) / 3.2)), max(1, round((z1 - z0) / 3.2))
        for i in range(nx):
            for j in range(nz):
                x, z = x0 + (x1 - x0) * (i + .5) / nx, z0 + (z1 - z0) * (j + .5) / nz
                l.caja(x - .3, x + .3, YP + 2.85, YP + 2.875, z - .3, z + .3, 0, '+y')
                luz_panel(x, YP + 2.84, z, .6, .6, 3600, color_luz, nivel='P0')
        l.objeto('luces local', parte='cover', luz=0)
        # estanterías contra los paños ciegos y muebles bajos en el centro
        col = [(.55, .1, .08), (.75, .6, .12), (.1, .28, .5), (.12, .4, .2), (.8, .78, .72), (.35, .2, .4), (.85, .45, .1), (.08, .09, .12)]
        e, pr = Malla('madera' if tipo != 'farmacia' else 'pintura'), {}
        filas = []
        for c in ciegos:
            if c in 'ns':
                z = j1 - .22 if c == 'n' else j0 + .22
                filas += [(x, z, 1.1, .40) for x in np.arange(i0 + 1, i1 - .8, 1.15)]
            else:
                x = i1 - .22 if c == 'e' else i0 + .22
                filas += [(x, z, .40, 1.1) for z in np.arange(j0 + 1, j1 - .8, 1.15)]
        for x, z, w, d in filas:
            for h in (.12, .55, .98, 1.41, 1.84):
                e.caja(x - w / 2, x + w / 2, YP + h - .02, YP + h + .01, z - d / 2, z + d / 2, 0)
                if tipo in ('tienda', 'farmacia', 'prensa'):
                    k = int(rng.integers(0, len(col)))
                    hh = .22 + .13 * rng.random()
                    pr.setdefault(k, Malla('pintura')).caja(x - w * .46, x + w * .46, YP + h + .01, YP + h + .01 + hh, z - d * .38, z + d * .38, 0, '-y')
        cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
        if tipo == 'cafe':
            e.caja(cx - (x1 - x0) * .32, cx + (x1 - x0) * .32, YP, YP + 1.08, cz - .35, cz + .35, .01, '-y')
        else:
            for i in range(max(1, int((x1 - x0) / 4))):
                x = x0 + 2.4 + 3.6 * i
                if x < x1 - 1.6:
                    e.caja(x - .6, x + .6, YP, YP + .85, cz - 1.2, cz + 1.2, .01, '-y')
                    k = int(rng.integers(0, len(col)))
                    pr.setdefault(k, Malla('pintura')).caja(x - .5, x + .5, YP + .85, YP + 1.12, cz - 1.05, cz + 1.05, .02, '-y')
        e.objeto('muebles', luz=0, tinte=None if tipo != 'farmacia' else (.85, .87, .86))
        for k, q in pr.items():
            q.objeto('género', tinte=col[k], luz=0)


def taquillas(x0, x1, zf, n, color=(.16, .02, .08), nombre='Bitllets'):
    """Frente de venta: mostrador chapado en crema, ventanilla corrida de vidrio, bandas luminosas y puestos detrás."""
    with capa(nivel='P0', parte='base'):
        m = Malla(TRAVER)
        m.caja(x0, x1, 0, 1.02, zf - .36, zf, .012, '-y')
        m.objeto('mostrador')
        m = Malla('granito-pulido')
        m.caja(x0 - .02, x1 + .02, 1.02, 1.06, zf - .75, zf + .10, .008)
        m.objeto('tablero')
        c, v = Malla('acero-inox'), Malla('vidrio')
        for i in range(n + 1):
            x = x0 + (x1 - x0) * i / n
            c.caja(x - .025, x + .025, 1.06, 2.42, zf - .40, zf - .34, .003, '-y')
        for i in range(n):
            a, b = x0 + (x1 - x0) * i / n + .025, x0 + (x1 - x0) * (i + 1) / n - .025
            v.cara([(a, 1.22, zf - .37), (b, 1.22, zf - .37), (b, 2.24, zf - .37), (a, 2.24, zf - .37)])
        c.caja(x0, x1, 2.24, 2.28, zf - .40, zf - .34, .003)
        c.objeto('carpintería taquilla', luz=0)
        v.objeto('vidrio taquilla', luz=0)
        m = Malla('pintura')
        m.caja(x0, x1, 2.24, 2.42, zf - .33, zf - .08, .004)
        m.objeto('faja teleindicadores', tinte=(.01, .01, .012), luz=0)
        for i in range(n):
            x = x0 + (x1 - x0) * (i + .5) / n
            letras('FINESTRETA %d' % (i + 1) if i % 2 else 'BITLLETS AVUI', x, 2.285, zf - .078, .085, tinte=(1.0, .62, .03), material='lampara', negrita=False)
        # puestos y fondo
        w = Malla('pintura')
        w.cara([(x0, 0, zf - 4.2), (x1, 0, zf - 4.2), (x1, 2.42, zf - 4.2), (x0, 2.42, zf - 4.2)])
        for x, s in ((x0, 1), (x1, -1)):
            q = [(x, 0, zf - .36), (x, 0, zf - 4.2), (x, 2.42, zf - 4.2), (x, 2.42, zf - .36)]
            w.cara(q if s > 0 else q[::-1])
        w.objeto('fondo taquillas', tinte=(.78, .74, .42))
        e = Malla('pintura')
        for i in range(n):
            x = x0 + (x1 - x0) * (i + .5) / n
            e.caja(x - .28, x + .28, 1.18, 1.52, zf - .95, zf - .91, .006)
            e.caja(x - .04, x + .04, 1.06, 1.2, zf - .95, zf - .91, 0)
            e.caja(x - .25, x + .25, .45, 1.15, zf - 1.75, zf - 1.66, .03)
        e.objeto('puestos', tinte=(.04, .04, .045), luz=0)
        l = Malla('lampara')
        k = max(2, int((x1 - x0) / 3))
        for i in range(k):
            x = x0 + (x1 - x0) * (i + .5) / k
            l.caja(x - .6, x + .6, 2.385, 2.41, zf - 2.2, zf - 1.9, 0, '+y')
            luz_panel(x, 2.37, zf - 2.05, 1.2, .3, 4200, (1, .97, .85), nivel='P0')
        l.objeto('luces taquilla', parte='cover', luz=0)


def mampara(p, q, alto=2.35, paso=1.5, pasamanos=True):
    """Separación de vidrio con montantes de acero inoxidable de doble pletina y pasamanos por delante."""
    L = math.dist(p, q)
    giro = math.degrees(math.atan2(-(q[1] - p[1]), q[0] - p[0]))
    n = max(1, round(L / paso))
    with marco(p[0], p[1], giro, YP), capa(nivel='P0', parte='services', luz=0):
        m, v = Malla('acero-inox'), Malla('vidrio')
        for i in range(n + 1):
            x = L * i / n
            for s in (-.05, .05):
                m.caja(x + s - .008, x + s + .008, 0, alto, -.05, .05, .003, '-y')
            m.caja(x - .09, x + .09, 0, .012, -.08, .08, 0, '-y')
            if pasamanos:
                m.caja(x - .02, x + .02, .97, 1.0, .05, .17, 0)
        if pasamanos:
            m.extruir(_perf('tubo51:12')[0], [(0, 1.02, .19), (L, 1.02, .19)])
        for i in range(n):
            a, b = L * i / n + .065, L * (i + 1) / n - .065
            v.cara([(a, .09, 0), (b, .09, 0), (b, alto - .04, 0), (a, alto - .04, 0)])
        m.objeto('mampara')
        v.objeto('mampara vidrio')


def barandas():
    """Antepechos de los huecos de escalera: vidrio en alta velocidad y panel blanco con remate de acero en Rodalies."""
    for kind, x, z, w, d, ang in ESC:
        s = -1 if ang == 180 else 1                       # lado por el que se desembarca arriba
        x0, x1 = x - w / 2 - .12, x + w / 2 + .12
        zz = (z - s * d / 2, z + s * d / 2)
        ave = x in AVE
        cam = [(x0, YP, zz[1]), (x0, YP, zz[0]), (x1, YP, zz[0]), (x1, YP, zz[1])]
        with capa(nivel='P0', parte='base'):
            if ave:
                m = Malla('acero-inox')                   # plinto y vidrio
                for a, b in zip(cam[:-1], cam[1:]):
                    m.caja(min(a[0], b[0]) - .06, max(a[0], b[0]) + .06, 0, .16, min(a[2], b[2]) - .06, max(a[2], b[2]) + .06, .006, '-y')
                m.objeto('plinto', luz=0)
                barandilla_vidrio([(a, b + .14, c) for a, b, c in cam], .98, modulo=1.5, luz=0)
            else:
                m = Malla(material_propio('antepecho', 'pintura', losa=[1.55, 1.2], junta=.012, color=[.84, .83, .79], rejunte=[.2, .2, .2]))
                for a, b in zip(cam[:-1], cam[1:]):
                    m.caja(min(a[0], b[0]) - .07, max(a[0], b[0]) + .07, .08, .98, min(a[2], b[2]) - .07, max(a[2], b[2]) + .07, .006, '-y')
                m.mat = 'acero-inox'
                for a, b in zip(cam[:-1], cam[1:]):
                    m.caja(min(a[0], b[0]) - .05, max(a[0], b[0]) + .05, 0, .08, min(a[2], b[2]) - .05, max(a[2], b[2]) + .05, 0, '-y')
                    m.caja(min(a[0], b[0]) - .08, max(a[0], b[0]) + .08, .98, 1.02, min(a[2], b[2]) - .08, max(a[2], b[2]) + .08, .008)
                m.objeto('antepecho')
        # canto del forjado visto por el hueco, chapado en panel claro
        with capa(nivel='P0', parte='base'):
            m = Malla('pintura')
            c = [(x0, z - d / 2), (x0, z + d / 2), (x1, z + d / 2), (x1, z - d / 2)]
            for a, b in zip(c, c[1:] + c[:1]):
                m.cara([(a[0], NEGRO, a[1]), (a[0], YP, a[1]), (b[0], YP, b[1]), (b[0], NEGRO, b[1])])
            m.objeto('canto de forjado', tinte=(.8, .79, .76))
        if kind == 'stairs':
            escalera(x, z, YN, YP, w - .1, 0 if ang == 0 else ang, huella=.29, contrahuella=.17, descansillos=0, material='granito-liso', barandilla='acero', nivel='N1', parte='base', largo=d - .4)
        else:
            n = 2
            for i in range(n):
                xx = x + (i - .5) * w / n
                objeto('escalera-mecanica', 'N1', xx, YN, z, (ang + 180) % 360, 0,   # el objeto sube hacia -z y el plano hacia +z
                        alto=YP - YN, largo=d, ancho=1.0, sube=bool(i))
                MECANICAS.append((xx, z, d, ang, w / n))


MECANICAS = []


def ascensores():
    """Cajas de vidrio con estructura de acero desde el andén hasta 2,9 m sobre el vestíbulo."""
    for x, z, w, d in ASC:
        a, b = w / 2 - .18, d / 2 - .18
        with marco(x, z, 0, 0):
            for y0, y1, niv in ((YN, NEGRO, 'N1'), (YP, YP + 2.95, 'P0')):
                m, v = Malla('acero-pintado'), Malla('vidrio')
                for sx in (-1, 1):
                    for sz in (-1, 1):
                        m.caja(sx * a - .06, sx * a + .06, y0, y1, sz * b - .06, sz * b + .06, .006, '-y')
                ys = [y0 + .06, y0 + 2.35, y1 - .06]
                for y in ys:
                    for sz in (-1, 1):
                        m.caja(-a, a, y - .05, y + .05, sz * b - .045, sz * b + .045, .005, '-x+x')
                    for sx in (-1, 1):
                        m.caja(sx * a - .045, sx * a + .045, y - .05, y + .05, -b, b, .005, '-z+z')
                m.objeto('estructura ascensor', nivel=niv, parte='base', luz=0, tinte=(.42, .47, .47))
                for q0, q1 in zip(ys[:-1], ys[1:]):
                    q0, q1 = q0 + .05, q1 - .05
                    for sz in (-1, 1):
                        puerta_ = sz == -1 and q0 < y0 + 1
                        if puerta_:
                            m2 = Malla('acero-inox')
                            for s in (-1, 1):
                                m2.caja(min(s * .56, s * (a - .06)), max(s * .56, s * (a - .06)), q0 - .1, q1, -b - .03, -b + .03, .004)
                                m2.caja(min(0 + s * .004, s * .56), max(s * .004, s * .56), q0 - .1, q1 - .15, -b - .005, -b + .02, .003)
                            m2.caja(-.56, .56, q1 - .15, q1, -b - .03, -b + .03, .004)
                            m2.objeto('puertas ascensor', nivel=niv, parte='base', luz=0)
                        else:
                            v.cara([(-a, q0, sz * b), (a, q0, sz * b), (a, q1, sz * b), (-a, q1, sz * b)])
                    for sx in (-1, 1):
                        v.cara([(sx * a, q0, -b), (sx * a, q0, b), (sx * a, q1, b), (sx * a, q1, -b)])
                v.objeto('vidrio ascensor', nivel=niv, parte='base', luz=0)
                Malla('pintura').caja(-a - .1, a + .1, y1, y1 + .12, -b - .1, b + .1, .01).objeto('tapa ascensor', nivel=niv, parte='base', tinte=(.3, .33, .34), luz=0) if niv == 'P0' else None
        movil('ascensor', 'N1', x, YN, z, 180, ancho=w - .8, largo=d - .8, alto=2.3, paradas=[YN, YP])


def fachada(zf, sentido, puertas_):
    """Muro cortina bajo el vuelo: pilares forrados en chapa negra, vidrio con montantes negros y faja alta de lamas claras.
    sentido +1: mira a +z (Països Catalans); −1: a −z (Joan Peiró)."""
    ej = [x for x in EJES if XO + 3 < x]
    PW = 1.7
    if sentido > 0:
        cor = [XO] + [v for x in sorted(ej) for v in (x - PW / 2, x + PW / 2)] + [XE]
    else:
        cor = [XO] + [v for x in sorted(ej) for v in (x - PW / 2, x + PW / 2)] + [XE]
    with capa(nivel='P0', parte='cover'):
        m = Malla('acero-pintado')
        for x in ej:
            m.caja(x - PW / 2, x + PW / 2, 0, BAJOL, zf - .55 if sentido > 0 else zf - .75, zf + .75 if sentido > 0 else zf + .55, .02, '-y+y')
        m.objeto('pilar fachada', tinte=(.10, .108, .125))
        for i in range(0, len(cor), 2):
            a, b = cor[i], cor[i + 1]
            if b - a < .5:
                continue
            L = b - a
            pu = []
            for pc, pw in puertas_:
                if a + .2 < pc - pw / 2 and pc + pw / 2 < b - .2:
                    pu.append((pc, pw))
            p, q = ((a, zf), (b, zf)) if sentido > 0 else ((b, zf), (a, zf))
            loc = [((c - a) if sentido > 0 else (b - c), w, 2.55) for c, w in pu]
            muro_cortina(p, q, 0, 4.28, modulo=1.22, alturas=[2.55, 3.55], montante=(.07, .18), travesano=(.07, .12), material='acero-pintado', tinte=OSC, vidrio=VSOL,
                         puertas=loc, nombre='fachada', luz=0)
            # faja de lamas verticales claras y su bastidor
            n = max(1, round(L / 1.22))
            giro = 0 if sentido > 0 else 180
            with marco(p[0], p[1], giro, 0):
                lm, bs = Malla('pintura'), Malla('acero-pintado')
                for j in range(n + 1):
                    bs.caja(L * j / n - .035, L * j / n + .035, 4.28, BAJOL, -.15, .03, 0, '-y+y')
                bs.caja(0, L, 4.28, 4.36, -.12, .02, 0, '-x+x')
                bs.caja(0, L, BAJOL - .10, BAJOL, -.12, .02, 0, '-x+x+y')
                for j in range(n):
                    u0, u1 = L * j / n + .04, L * (j + 1) / n - .04
                    nl = 10
                    for t in range(nl):
                        x = u0 + (u1 - u0) * (t + .5) / nl
                        lm.cara([(x - .052, 4.36, -.07), (x + .052, 4.36, -.03), (x + .052, BAJOL - .1, -.03), (x - .052, BAJOL - .1, -.07)])
                lm.objeto('lamas fachada', tinte=(.60, .62, .62), luz=2)
                bs.objeto('bastidor lamas', tinte=OSC, luz=0)
                # puertas: dos hojas correderas por paso con marco
                for s_, w, h in loc:
                    k = max(1, round(w / 3.1))
                    for t in range(k):
                        c = s_ - w / 2 + w * (t + .5) / k
                        wk = w / k
                        dm, dv = Malla('acero-pintado'), Malla(VSOL)
                        dm.caja(c - wk / 2, c - wk / 2 + .09, 0, 2.55, -.14, .04, .004, '-y')
                        dm.caja(c + wk / 2 - .09, c + wk / 2, 0, 2.55, -.14, .04, .004, '-y')
                        dm.caja(c - wk / 2, c + wk / 2, 2.32, 2.55, -.18, .06, .006)
                        for sg in (-1, 1):                # hojas entreabiertas a los lados
                            x0, x1 = c + sg * (wk / 2 - .12 - .72), c + sg * (wk / 2 - .10)
                            x0, x1 = min(x0, x1), max(x0, x1)
                            for xx in (x0, x1 - .05):
                                dm.caja(xx, xx + .05, .02, 2.30, -.07, -.03, .003)
                            dm.caja(x0, x1, .02, .12, -.07, -.03, .003)
                            dm.caja(x0, x1, 2.22, 2.30, -.07, -.03, .003)
                            dv.cara([(x0 + .05, .12, -.05), (x1 - .05, .12, -.05), (x1 - .05, 2.22, -.05), (x0 + .05, 2.22, -.05)])
                        dm.objeto('puerta', tinte=OSC, luz=0)
                        dv.objeto('puerta vidrio', luz=0)
                        # cancel de felpudo
                        solado(rect(c, -1.1, wk - .3, 1.8), .004, material='moqueta', nivel='P0', parte='base', luz=0)


VSOL = material_propio('vidrio-fachada', 'vidrio', color=[.55, .60, .62], transmite=.62)


def losa():
    """Losa del aparcamiento: canto de 1,55 m con paneles claros, vuelo negro por debajo, barandilla de tres tubos y firme."""
    x0, z0, x1, z1 = LOSA[0][0], LOSA[0][1], LOSA[2][0], LOSA[2][1]
    with capa(nivel='P1', parte='cover'):
        cont = [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
        P_ = [((x0, z1), (x1, z1)), ((x1, z1), (x1, z0)), ((x1, z0), (x0, z0)), ((x0, z0), (x0, z1))]
        for a, b in P_:                                   # canto en tramos
            L = math.dist(a, b)
            n = math.ceil(L / 50)
            for i in range(n):
                p = (a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)
                q = (a[0] + (b[0] - a[0]) * (i + 1) / n, a[1] + (b[1] - a[1]) * (i + 1) / n)
                m = Malla(FASCIA)
                # a la izquierda del avance queda el interior
                prof = [(0, BAJOL), (.0, YC + .10), (.38, YC + .10), (.38, YC - .02), (.22, YC - .02), (.22, BAJOL)]
                m.extruir([(u, v) for u, v in prof][::1], [(p[0], 0, p[1]), (q[0], 0, q[1])], tapas=(i == 0, i == n - 1))
                m.objeto('canto de losa', luz=3)
        firme = box(x0 + .38, z0 + .38, x1 - .38, z1 - .38).difference(box(-54.6, -96.1, 49.8, -45.9))
        zona(firme, YC, 'asfalto', nombre='firme aparcamiento', nivel='P1', parte='cover', tinte=(1.9, 1.85, 1.75), luz=2)
        fuera = box(x0 + .2, z0 + .2, x1 - .2, z1 - .2).difference(box(XO, FS, XE, FN))
        for p in trocea(fuera):
            techo(p.exterior.coords[:-1], BAJOL + .02, huecos=[h.coords[:-1] for h in p.interiors], material='chapa', tinte=(.045, .05, .06), nombre='vuelo', nivel='P0', parte='cover', luz=2)
        # nervios de la losa en el vuelo cada 5,4 m
        m = Malla('acero-pintado')
        for x in np.arange(x0 + 2.7, x1, 5.4):
            m.caja(x - .16, x + .16, BAJOL - .32, BAJOL + .02, FN + .1, z1 - .3, 0, '+y')
            m.caja(x - .16, x + .16, BAJOL - .32, BAJOL + .02, z0 + .3, FS - .1, 0, '+y')
        m.objeto('nervios', nivel='P0', parte='cover', tinte=(.05, .055, .065), luz=1.5)
        l = Malla('lampara')
        c = Malla('acero-pintado')
        for z, zz in ((FN + 2.6, 1), (FS - 2.5, -1)):
            for x in np.arange(x0 + 5.4, x1 - 2, 5.4):
                c.caja(x - .17, x + .17, BAJOL - .10, BAJOL + .02, z - .12, z + .12, .006, '+y')
                l.tapa(rect(x, z, .28, .18), BAJOL - .102, False)
                luz_foco(x, BAJOL - .12, z, 5200, (1, .93, .82), angulo=120, radio=.12, nivel='P0')
        c.objeto('proyector', nivel='P0', parte='cover', tinte=(.12, .12, .13), luz=0)
        l.objeto('proyector luz', nivel='P0', parte='cover', luz=0)
        # barandilla de tres tubos sobre el canto
        cam = [(x0 + .19, z0 + .19), (x1 - .19, z0 + .19), (x1 - .19, z1 - .19), (x0 + .19, z1 - .19)]
        for a, b in zip(cam, cam[1:] + cam[:1]):
            L = math.dist(a, b)
            m = Malla('acero-pintado')
            d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
            for h, s in ((.38, 'tubo42:8'), (.70, 'tubo42:8'), (1.05, 'tubo60:10')):
                barra(m, (a[0], YC + .10 + h, a[1]), (b[0], YC + .10 + h, b[1]), s)
            for t in np.arange(0, L + .1, 2.4):
                x, z = a[0] + d[0] * t, a[1] + d[1] * t
                m.caja(x - .03, x + .03, YC + .10, YC + 1.15, z - .03, z + .03, 0, '-y')
            m.objeto('barandilla cubierta', tinte=(1.25, 1.25, 1.22), luz=0)
        # aparcamiento pintado
        m = Malla('pintura-vial')
        for zf, s in ((z1 - 6.2, 1), (z1 - 12.2, -1), (z1 - 23, 1), (z1 - 29, -1), (z1 - 40, 1), (z1 - 46, -1)):
            for x in np.arange(x0 + 8, x1 - 8, 2.5):
                a, b = sorted((zf, zf + s * 4.8))
                m.tapa(rz(x - .05, x + .05, a, b), YC + .006)
        m.objeto('plazas', tinte=(1, 1, 1) if False else None, luz=0)
        # focos de báculo, casetas de instalaciones y remates
        m = Malla('acero-pintado')
        for x, z in ((-40, 12), (0, 12), (40, 12), (-40, -30), (20, -30), (55, -30), (60, -70), (-61, -70), (-61, -110), (60, -110), (0, -110)):
            m.torno([(.09, 0), (.075, 3), (.05, 8.6)], x, z, 8, y=YC)
            for s in (-1, 1):
                barra(m, (x, YC + 8.5, z), (x + s * 1.1, YC + 8.75, z), 'tubo48:6')
                m.caja(x + s * .85 - .28, x + s * .85 + .28, YC + 8.68, YC + 8.82, z - .13, z + .13, .02)
        m.objeto('báculos cubierta', tinte=(1.0, 1.0, .98), luz=0)


def rotulo_estacion():
    """BARCELONA-SANTS y Adif sobre el canto, en las dos plazas: panel gris de 24 × 3 m con letras de bulto."""
    for z, giro, x in ((LOSA[2][1] - .1, 0, 33.0), (LOSA[0][1] + .1, 180, -36.0)):
        with marco(x, z, giro, YC + .10), capa(nivel='P1', parte='cover'):
            if giro == 0:                                 # Països Catalans: panel continuo
                Malla('chapa').caja(-12, 12, .0, 3.1, -.22, 0, .02, '-y').objeto('panel rótulo', tinte=(.36, .37, .38), luz=2)
                m = Malla('acero-pintado')
                for xx in np.arange(-11, 11.1, 3.6):
                    barra(m, (xx, 0, -2.0), (xx, 2.6, -.25), 'caja80x80')
                m.objeto('puntales', luz=0)
                zz = .01
            else:                                         # Joan Peiró: letras sueltas sobre bastidor
                m = Malla('acero-pintado')
                for h in (.35, 1.75):
                    barra(m, (-12, h, -.08), (12, h, -.08), 'caja60x40')
                for xx in np.arange(-12, 12.1, 3):
                    m.caja(xx - .03, xx + .03, 0, 1.8, -.11, -.05, 0, '-y')
                m.objeto('bastidor', luz=0, tinte=(.6, .6, .6))
                zz = -.03
            tren_icono(-10.9, .95 if giro else 1.5, zz + .12, 1.9, 0, (.05, .055, .07))
            letras('BARCELONA-SANTS', -9.9, .55 if giro == 0 else .12, zz, 1.55, tinte=(.88, .88, .87), fondo=.16, centro='LEFT', ancho=14.0)
            m = Malla('pintura')
            from parodia import emblema
            for q in emblema():
                m._plana(_ccw([(2. * u, 1.75 * v) for u, v in q]), [], lambda p: (p[0] + 4.75, p[1] + (.55 if giro == 0 else .1), zz + .10))
            m.objeto('símbolo adif', tinte=(.02, .16, .09), luz=0)
            letras('adif', 7.0, .75 if giro == 0 else .25, zz, 1.15, tinte=(.09, .10, .105), fondo=.12, centro='LEFT', negrita=True)


def hotel():
    """Hotel sobre la losa: basamento de piedra hasta +20,6, dos láminas de piedra con ventana cuadrada (17 y 19 ejes de 3,53 m,
    siete plantas de 3,10) y el cuerpo central de vidrio azul que asoma 3,7 m por encima."""
    HB, HU, HG = 20.6, 42.8, 46.5
    X0, X1, Z0, Z1 = -54.6, 49.8, -96.1, -45.9
    MOD, PL = 3.53, 3.10
    with capa(nivel='P1', parte='cover', luz=3):
        def pared(a, b, y0, y1, material=PIEDRA, huecos=(), grueso=.3, **k):
            """Muro de una cara con huecos rectangulares (s, ancho, y0, y1) acristalados a haces interiores."""
            L = math.dist(a, b)
            giro = math.degrees(math.atan2(-(b[1] - a[1]), b[0] - a[0]))
            with marco(a[0], a[1], giro, 0):
                m = Malla(material)
                hs = [np.array([(s - w / 2, h0), (s + w / 2, h0), (s + w / 2, h1), (s - w / 2, h1)]) for s, w, h0, h1 in huecos]
                m._plana(np.array([(0, y0), (L, y0), (L, y1), (0, y1)], float), [h[::-1] for h in hs], lambda p: (p[0], p[1], 0), True, uv=lambda p: (p[0], p[1] - y0))
                for s, w, h0, h1 in huecos:
                    g = .11
                    x0, x1 = s - w / 2, s + w / 2
                    for q in ([(x0, h0, -g), (x0, h1, -g), (x0, h1, 0), (x0, h0, 0)][::-1], [(x1, h0, 0), (x1, h1, 0), (x1, h1, -g), (x1, h0, -g)][::-1],
                              [(x0, h0, 0), (x1, h0, 0), (x1, h0, -g), (x0, h0, -g)], [(x0, h1, -g), (x1, h1, -g), (x1, h1, 0), (x0, h1, 0)]):
                        m.cara(q)
                m.objeto('piedra hotel', **k)
                if huecos:
                    v, c = Malla(ESPEJO), Malla('acero-pintado')
                    for s, w, h0, h1 in huecos:
                        x0, x1 = s - w / 2, s + w / 2
                        v.cara([(x0, h0, -.10), (x1, h0, -.10), (x1, h1, -.10), (x0, h1, -.10)], uv=[(.03, .03), (.03 + w * 1.7 / max(w, 1.7), .03), (.03 + w * 1.7 / max(w, 1.7), 1.5), (.03, 1.5)] if w < 3 else None)
                        for q0, q1 in ((x0, x0 + .05), (x1 - .05, x1)):
                            c.caja(q0, q1, h0, h1, -.105, -.07, 0, '-y+y-z')
                        for q0, q1 in ((h0, h0 + .05), (h1 - .05, h1)):
                            c.caja(x0, x1, q0, q1, -.105, -.07, 0, '-x+x-z')
                    v.objeto('ventana hotel', luz=0)
                    c.objeto('marco hotel', luz=0, tinte=(.06, .07, .09))
        # ventanas del basamento a Joan Peiró (de la foto), medidas desde x+ hacia x−
        hv = [(8.4, 5.8), (18.8, 8.2), (31.4, 8.2), (46.0, 14.0), (61.0, 5.6), (74.5, 9.2), (88.0, 9.0), (97.6, 5.2)]
        sur = [(s, w, 13.2, 16.0) for s, w in hv] + [(s, w, YC + 1.0, YC + 3.1) for s, w in ((52, 9), (64, 8), (78, 9))]
        ent = (31.5, 10.5, YC + .02, YC + 3.0)
        pared((X1, Z0), (X0, Z0), YC, HB, huecos=[h for h in sur if h[1] > 0] + [ent])
        nor = [(s, 3.0, 13.4, 15.6) for s in (86, 95)] + [(s, 3.4, 13.4, 15.6) for s in (78,)]
        pared((X0, Z1), (X1, Z1), YC, HB, huecos=nor)
        pared((X0, Z0), (X0, Z1), YC, HB, huecos=[(5.4, 5.2, 13.2, 15.4), (25.0, 2.6, 13.0, 15.6), (31.4, 2.8, 13.0, 15.6), (36.8, 3.2, 13.0, 15.6), (46.0, 3.0, 13.0, 15.6), (14.5, 4.4, YC + .02, YC + 2.6), (20.6, 1.6, YC + .02, YC + 2.4)])
        pared((X1, Z1), (X1, Z0), YC, HB, huecos=[(12, 5, 13.2, 15.4), (30, 5, 13.2, 15.4)])
        # peto y cubierta del basamento
        c = [(X0, Z0), (X1, Z0), (X1, Z1), (X0, Z1)]
        zona(box(X0 + .4, Z0 + .4, X1 - .4, Z1 - .4).difference(box(-54.1, -90.7, 49.6, -62.9)), HB - .7, 'hormigon-liso', nombre='cubierta basamento', nivel='P1', parte='cover', luz=1.5)
        m = Malla('zinc')
        m.prisma([(X0 - .03, Z0 - .03), (X1 + .03, Z0 - .03), (X1 + .03, Z1 + .03), (X0 - .03, Z1 + .03)], HB, HB + .06, [rz(X0 + .42, X1 - .42, Z0 + .42, Z1 - .42)], 0, '-y')
        m.mat = PIEDRA
        for a, b in (((X0 + .4, Z0 + .4), (X1 - .4, Z0 + .4)), ((X1 - .4, Z0 + .4), (X1 - .4, Z1 - .4)), ((X1 - .4, Z1 - .4), (X0 + .4, Z1 - .4)), ((X0 + .4, Z1 - .4), (X0 + .4, Z0 + .4))):
            m.cara([(a[0], HB - .7, a[1]), (b[0], HB - .7, b[1]), (b[0], HB, b[1]), (a[0], HB, a[1])][::-1])
        m.objeto('peto basamento', luz=1.5)
        # banda de rejillas a Joan Peiró: lamas de verdad
        m = Malla('acero-pintado')
        for y in np.arange(17.1, 19.35, .27):
            m.caja(-47.5, 36.5, y, y + .12, Z0 - .05, Z0 - .002, .012, '+z')
        m.objeto('lamas hotel', tinte=(.62, .56, .5), luz=0)
        # láminas con ventanas
        def lamina(x0, x1, z0, z1, n, cara_, vuelta):
            L = x1 - x0
            mod = L / n
            hs = [(mod * (i + .5), 2.32, HB + PL * j + .62, HB + PL * j + .62 + 1.9) for i in range(n) for j in range(7)]
            if cara_ == 's':
                pared((x1, z0), (x0, z0), HB - .7, HU, huecos=hs)
                pared((x0, z0), (x0, z1), HB - .7, HU)
            else:
                pared((x0, z1), (x1, z1), HB - .7, HU, huecos=hs)
                pared((x1, z1), (x1, z0), HB - .7, HU)
            # testero abierto por una hendidura acristalada
            xa = x1 if cara_ == 's' else x0
            zm = (z0 + z1) / 2
            m = Malla(ESPEJO)
            e = 1 if cara_ == 's' else -1
            for za, zb in ((z0, zm - .9), (zm + .9, z1)):
                if cara_ == 's':
                    pared((xa, zb), (xa, za), HB - .7, HU)
                else:
                    pared((xa, za), (xa, zb), HB - .7, HU)
            r = xa - e * 2.2
            for q in ([(r, HB - .7, zm + .9), (r, HB - .7, zm - .9), (r, HU, zm - .9), (r, HU, zm + .9)],):
                m.cara(q if e > 0 else q[::-1])
            for zz, s in ((zm - .9, 1), (zm + .9, -1)):
                q = [(xa, HB - .7, zz), (r, HB - .7, zz), (r, HU, zz), (xa, HU, zz)]
                m.cara(q if (s * e) < 0 else q[::-1], mat=PIEDRA)
            m.objeto('hendidura', luz=2)
            m = Malla('zinc')
            m.tapa(rz(x0, x1, z0, z1), HU - .4)
            m.prisma(rz(x0 - .03, x1 + .03, z0 - .03, z1 + .03), HU - .02, HU + .06, [rz(x0 + .35, x1 - .35, z0 + .35, z1 - .35)], 0)
            for a, b in (((x0 + .35, z0 + .35), (x1 - .35, z0 + .35)), ((x1 - .35, z0 + .35), (x1 - .35, z1 - .35)), ((x1 - .35, z1 - .35), (x0 + .35, z1 - .35)), ((x0 + .35, z1 - .35), (x0 + .35, z0 + .35))):
                m.cara([(a[0], HU - .4, a[1]), (b[0], HU - .4, b[1]), (b[0], HU, b[1]), (a[0], HU, a[1])][::-1])
            m.objeto('cubierta lámina', luz=1.5, tinte=(.7, .7, .7))
        lamina(-54.15, 5.86, -90.7, -82.6, 17, 's', 1)
        lamina(-17.5, 49.55, -73.0, -62.9, 19, 'n', 1)
        # cuerpo de vidrio
        gx0, gx1, gz0, gz1 = -54.25, 49.65, -82.6, -73.0
        m = Malla(ESPEJO)
        for a, b in (((gx0, gz1), (gx1, gz1)), ((gx1, gz1), (gx1, gz0)), ((gx1, gz0), (gx0, gz0)), ((gx0, gz0), (gx0, gz1))):
            L = math.dist(a, b)
            m.cara([(a[0], HB - .7, a[1]), (b[0], HB - .7, b[1]), (b[0], HG, b[1]), (a[0], HG, a[1])], uv=[(0, 0), (L, 0), (L, HG - HB + .7), (0, HG - HB + .7)])
        m.objeto('cuerpo de vidrio', luz=2)
        m = Malla('zinc')
        m.tapa(rz(gx0, gx1, gz0, gz1), HG - .3)
        m.prisma(rz(gx0 - .04, gx1 + .04, gz0 - .04, gz1 + .04), HG, HG + .07, [rz(gx0 + .3, gx1 - .3, gz0 + .3, gz1 - .3)], 0)
        m.objeto('cubierta vidrio', luz=1.5, tinte=(.6, .62, .65))
        # rótulos del hotel sobre bastidor, a las dos plazas
        for x, z, g in ((38.0, gz1 - .5, 0), (-40.0, gz0 + .5, 180)):
            letras('Barceló Sants', x, HG + .55, z, 1.55, g, tinte=(.06, .065, .08), fondo=.12)
            q = Malla('acero-pintado')
            for i in range(8):
                q.caja(x - 7.2 + 2.05 * i - .03, x - 7.2 + 2.05 * i + .03, HG, HG + 2.0, z - .1 if g == 0 else z + .04, z - .04 if g == 0 else z + .1, 0)
            for h in (.6, 1.7):
                q.caja(x - 7.4, x + 7.4, HG + h, HG + h + .05, z - .1 if g == 0 else z + .04, z - .04 if g == 0 else z + .1, 0)
            q.objeto('bastidor hotel', luz=0)
        # instalaciones y antenas
        m = Malla('zinc')
        for x, r, h in ((2, .9, 1.6), (12, .3, 1.4), (17, .3, 1.2), (21, .3, 1.1), (-6, .3, 1.3)):
            m.torno([(r, 0), (r, h), (r * 1.25, h), (r * 1.25, h + .35), (0, h + .5)], x, (gz0 + gz1) / 2, 12, y=HG - .3)
        for x, z in ((-13, -69), (12, -69), (20, -86), (-30, -86)):
            m.caja(x - 1.1, x + 1.1, HU - .4, HU + .9, z - .8, z + .8, .03, '-y')
            for s in (-.6, .6):
                barra(m, (x + s, HU + .9, z), (x + s - .7, HU + 3.0, z), 'caja120x60')
        barra(m, (8, HG - .3, -78), (8, HG + 7, -78), 'tubo60:6')
        m.objeto('instalaciones hotel', luz=0, tinte=(1.2, 1.2, 1.2))
        # marquesina verde del acceso al hotel
        m, v = Malla('acero-pintado'), Malla('vidrio-mate')
        ex = X1 - 31.5
        for i in range(17):
            x = ex - 10 + 20 * i / 16
            m.extruir([(-.03, -.09), (.03, -.09), (.03, .09), (-.03, .09)], [(x, YC + 3.7, Z0), (x, YC + 4.35, Z0 - 5.2)], tapas=True)
        for z, y in ((Z0 - 5.2, 4.4), (Z0 - 2.6, 4.08)):
            m.caja(ex - 10.3, ex + 10.3, YC + y, YC + y + .1, z - .05, z + .05, .006)
        for x in (-8, 8):
            m.torno([(.09, 0), (.09, 4.0)], ex + x, Z0 - 4.2, 10, y=YC)
        v.cara([(ex - 10.3, YC + 3.86, Z0), (ex - 10.3, YC + 4.56, Z0 - 5.3), (ex + 10.3, YC + 4.56, Z0 - 5.3), (ex + 10.3, YC + 3.86, Z0)][::-1])
        m.objeto('marquesina hotel', tinte=(1.1, 1.35, 1.0), luz=0)
        v.objeto('marquesina hotel vidrio', luz=0)
        # escaleras de emergencia de la fachada norte
        for x in (-41, 18):
            escalera(x, Z1 + 1.0, YC, YC + 5.1, 1.2, 90, material='acero-pintado', zanca='acero-pintado', bandas=False, barandilla='acero', nivel='P1', parte='cover', luz=0)
            m = Malla('acero-pintado')
            m.caja(x + 4.0, x + 8.2, YC + 4.98, YC + 5.1, Z1 + .05, Z1 + 1.7, .01)
            m.objeto('meseta', luz=0)


def laterales():
    """Fachadas laterales de prefabricado gris, con ventanas pequeñas y cuerpos bajos de instalaciones."""
    with capa(nivel='P0', parte='cover'):
        for x, s in ((XO, -1), (XE, 1)):
            z0, z1 = FS, FN
            n = 3
            for i in range(n):
                a, b = z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n
                p, q = ((x + s * .3, a), (x + s * .3, b)) if s < 0 else ((x + s * .3, b), (x + s * .3, a))
                L = b - a
                vs = [ventana(t, 1.5, 1.15, 3.55, hojas=2, material='acero-pintado', tinte=OSC, vidrio=VSOL, retranqueo=.1, vierteaguas=False) for t in np.arange(5.5, L - 3, 8.4)]
                muro(p, q, 0, BAJOL, .3, vs, material=GRISP, material_int='pintura', tinte_int=(.86, .855, .83), nombre='muro lateral')
        # cuerpo bajo de celosía gris del costado de Muntadas
        m = Malla('chapa')
        x0, x1 = -84.5, XO - .35
        for a, b in ((-30, -4), (2, 22.4)):
            for y in np.arange(.5, 3.3, .16):
                m.caja(x0, x0 + .06, y, y + .1, a, b, 0)
                m.caja(x0, x1, y, y + .1, b - .06, b, 0, '+x')
            m.caja(x0 + .08, x1, 0, .5, a, b, 0, '-y+x')
            m.prisma(rz(x0 - .15, x1, a - .15, b + .15), 3.4, 3.62, bisel=.02)
        m.objeto('celosía lateral', tinte=(.42, .43, .45), luz=2)
        m = Malla('negro')
        for a, b in ((-30, -4), (2, 22.4)):
            m.caja(x0 + .3, x1, .5, 3.4, a + .3, b - .3, 0, '+x-y+y')
        m.objeto('fondo celosía', luz=0, tinte=(3, 3, 3))


def plaza():
    """Plaça dels Països Catalans (Viaplana, Piñón y Miralles, 1983) y calle de Joan Peiró."""
    with capa(nivel='P0', parte='cover'):
        zona(box(-79, FN - .0, 79, 113).union(box(-59.5, 113, 59, 178)).difference(box(XO - .0, FN - 1, XE, FN)), YP - .02, PLAZA, nombre='plaza', nivel='P0', parte='base', luz=2.5)
        zona(box(-79, -198.5, 75, FS), YP - .02, PLAZA, nombre='acera Joan Peiró', nivel='P0', parte='base', luz=2.5) if False else None
        zona(box(-79, -141, 75, FS), YP - .02, PLAZA, nombre='acera Joan Peiró', nivel='P0', parte='base', luz=2.5)
        zona(box(-79, -198.5, 75, -141), YP - .14, 'asfalto', nombre='calzada Joan Peiró', nivel='P0', parte='base', tinte=(1.3, 1.3, 1.3), luz=2)
        Malla('granito-liso').caja(-79, 75, -.16, -.015, -141.16, -141, .01).objeto('bordillo', nivel='P0', parte='base', luz=0)
        for z0, z1 in ((FS, FN),):
            zona(box(XE + .3, z0, 79, z1).union(box(-86, z0, XO - .3, z1)), YP - .02, PLAZA, nombre='acera lateral', nivel='P0', parte='base', luz=2)
        # círculos pintados de la plaza
        m, v = Malla('pintura-vial'), None
        def anillo(x, z, r, g=.22, n=48):
            q = Malla('pintura')
            q.prisma(circulo(x, z, r, n), YP - .02, YP - .014, [circulo(x, z, r - g, n)], 0, '-y')
            return q
        for x, z, r, c in ((-18, 44, 7.5, 0), (-24, 60, 10.5, 1), (14, 48, 6.5, 0), (22, 58, 12, 1), (40, 42, 5, 0), (-44, 72, 9, 0), (4, 80, 8, 1), (52, 74, 9, 0), (-8, 41, 4, 1)):
            anillo(x, z, r).objeto('círculo', nivel='P0', parte='base', luz=0, tinte=((.10, .36, .62), (.16, .50, .20))[c])
        # palio: placa plana de 30 × 30 m a 15 m sobre dieciséis pilares esbeltos, algo girados del eje del edificio
        with marco(-27.05, 153.45, 0, 0):
            m = Malla('acero-pintado')
            for i in range(4):
                for j in range(4):
                    x, z = -12.6 + 8.4 * i, -12.6 + 8.4 * j
                    m.torno([(.14, 0), (.11, 14.55)], x, z, 10)
            for i in range(4):
                a = -12.6 + 8.4 * i
                m.extruir(_perf('IPE360')[0], [(a, 14.72, -15), (a, 14.72, 15)], tapas=True)
                m.extruir(_perf('IPE270')[0], [(-15, 14.72, a), (15, 14.72, a)], tapas=True)
            for a in (-14.95, 14.95):
                m.extruir(_perf('UPN240')[0], [(a, 15.02, -15), (a, 15.02, 15)], tapas=True)
                m.extruir(_perf('UPN240')[0], [(-15, 15.02, a), (15, 15.02, a)], tapas=True)
            m.objeto('palio estructura', nivel='P0', parte='cover', tinte=(.85, .87, .88), luz=0)
            m = Malla('chapa')
            pf, x = [], -15.
            while x < 15 - 1e-6:
                pf += [(x, 14.93), (x + .12, 14.93), (x + .16, 15.0), (x + .28, 15.0), (x + .32, 14.93)]
                x += .333
            pf = [p for p in pf if p[0] <= 15]
            for a, b in zip(pf[:-1], pf[1:]):
                if abs(a[0] - b[0]) > 1e-6:
                    m.cara([(a[0], a[1], 15), (b[0], b[1], 15), (b[0], b[1], -15), (a[0], a[1], -15)])
            m.objeto('palio chapa', nivel='P0', parte='cover', tinte=(.7, .72, .73), luz=1.5)
        # pérgola larga y ondulada sobre el eje de la plaza: 90 m, cubierta de lamas
        m, c = Malla('acero-pintado'), Malla('chapa')
        zs = np.linspace(85.5, 176, 31)
        ond = lambda z: 4.6 + 1.5 * math.sin((z - 85.5) / 90.5 * 2 * math.pi)
        for a, b in zip(zs[:-1], zs[1:]):
            c.cara([(-5.6, ond(a), a), (-5.6, ond(b), b), (4.7, ond(b) + .9, b), (4.7, ond(a) + .9, a)], suave=1)
        for z in zs[1::2]:
            m.torno([(.075, 0), (.06, ond(z) + .25)], -2.8, z, 8)
            m.torno([(.075, 0), (.06, ond(z) + .7)], 2.4, z, 8)
            m.extruir(_perf('IPE160')[0], [(-5.5, ond(z) - .09, z), (4.6, ond(z) + .81, z)], tapas=True)
        m.objeto('pérgola estructura', nivel='P0', parte='cover', tinte=(.85, .87, .88), luz=0)
        c.objeto('pérgola chapa', nivel='P0', parte='cover', tinte=(.75, .77, .78), luz=1.5)
        # marquesina inclinada de la parada de taxis
        m, c = Malla('acero-pintado'), Malla('chapa')
        for z in np.arange(44, 72, 3.4):
            m.caja(-57.2, -56.9, 0, 3.2, z - .15, z + .15, .01, '-y')
            m.extruir([(-.06, -.12), (.06, -.12), (.06, .12), (-.06, .12)], [(-55.6, 3.05, z), (-63.4, 4.25, z)], tapas=True)
        for y0, y1, h in ((3.2, 4.4, True), (3.32, 4.52, False)):
            q = [(-55.4, y0, 43), (-63.6, y1, 43), (-63.6, y1, 72.6), (-55.4, y0, 72.6)]
            c.cara(q if h else q[::-1])
        for z, s in ((43, -1), (72.6, 1)):
            q = [(-55.4, 3.2, z), (-55.4, 3.32, z), (-63.6, 4.52, z), (-63.6, 4.4, z)]
            c.cara(q if s < 0 else q[::-1])
        m.objeto('marquesina taxis', nivel='P0', parte='cover', tinte=(.9, .9, .88), luz=0)
        c.objeto('marquesina taxis chapa', nivel='P0', parte='cover', tinte=(.95, .95, .93), luz=2)
        # torres de ventilación y salida de aire de los andenes, en la plaza
        for x, z in ((24.9, 123.2), (-12.8, 123.2), (-26.1, 123.7), (-43.6, 123.7)):
            m = Malla('hormigon')
            m.caja(x - 1.75, x + 1.75, 0, 2.7, z - 6.3, z + 6.3, .03, '-y')
            m.mat = 'acero-pintado'
            for y in np.arange(.7, 2.5, .2):
                for s in (-1, 1):
                    m.caja(x + s * 1.75 - .03, x + s * 1.75 + .03, y, y + .11, z - 5.8, z + 5.8, 0)
            m.objeto('salida de andenes', nivel='P0', parte='cover', tinte=(.7, .7, .7), luz=1.5)


# =============================================================================
# DISTRIBUCIÓN Y AMBIENTE
# =============================================================================
def distribucion():
    b = BLOQUES
    # bloque de venta de Rodalies y Media Distancia, con la Sala Club detrás
    zf = -53.2
    taquillas(-46.5, -26.9, zf, 10)
    taquillas(-24.1, -8.1, zf, 8)
    for x0, x1 in ((-47.3, -46.5), (-26.9, -24.1), (-8.1, -6.4)):
        Malla(TRAVER).caja(x0, x1, 0, TECHO, zf - 4.2, zf + .02, .01, '-y+y').objeto('machón', nivel='P0', parte='base')
    altillo(-46.5, -26.9, zf - .05, zf - 4.2)
    altillo(-24.1, -8.1, zf - .05, zf - 4.2)
    volumen((-47.3, -20.6, -75.4, zf - 4.2), caras='soe')
    volumen((-20.6, -6.4, -67.0, zf - 4.2), caras='se')
    # bloque de alta velocidad: información, venta para hoy y control de equipajes, con el altillo de oficinas corrido
    taquillas(20.98, 32.98, zf, 7)
    taquillas(14.2, 19.6, zf, 3, nombre='Informació')
    for x0, x1 in ((7.9, 14.2), (19.6, 20.98), (32.98, 33.9)):
        Malla(PANEL).caja(x0, x1, 0, 2.42 if x0 < 30 else 2.42, zf - 4.2, zf, .01, '-y+y').objeto('machón', nivel='P0', parte='base')
    altillo(7.9, 51.7, zf, -66.9)
    volumen((7.9, 33.9, -67.0, zf - 4.2), alto=2.42, caras='soe')
    volumen((47.6, 51.7, -67.0, zf), alto=2.42, caras='snoe')
    # trasera del altillo hacia el vestíbulo de alta velocidad
    altillo(7.9, 51.7, -66.95, -60, frente=-1)
    techo(rz(33.9, 47.6, -66.9, zf - .02), 2.415, material=BANDEJA, nombre='techo control', nivel='P0', parte='cover')
    l = Malla('lampara')
    for x in np.arange(35, 47.5, 2.2):
        for z in np.arange(-65.5, -54, 2.4):
            l.tapa(circulo(x, z, .09, 12), 2.41, False)
            luz_foco(x, 2.40, z, 1900, (1, .97, .88), angulo=130, radio=.09, nivel='P0')
    l.objeto('focos control', nivel='P0', parte='cover', luz=0)
    # locales
    escaparate((-51.5, -35.5, -114.9, -100.9), 'nes', 'CAFETERIA', (.16, .05, .02), (1, .9, .7), (1, .86, .66), 'cafe', 3)
    escaparate((-28.6, -12.6, -114.9, -100.9), 'neo', 'LLIBRERIA · PREMSA', (.42, .02, .025), semilla=4, tipo='prensa')
    escaparate((10.83, 23.83, -1.88, 14.12), 'nsoe', 'TENDES', (.02, .03, .05), semilla=5)
    escaparate((43.46, XE - .1, .7, 17.7), 'os', 'RESTAURANT', (.45, .03, .02), (1, .85, .2), (1, .85, .64), 'cafe', 6)
    escaparate((60.7, XE - .1, -36.5, -28.0), 'on', 'PERFUMERIA', (.10, .19, .02), semilla=7)
    escaparate((61.0, XE - .1, -79.4, -67.4), 'o', 'FARMÀCIA', (.0, .24, .10), (.8, 1, .8), (.95, 1, .97), 'farmacia', 8)
    volumen((61.0, XE, -104.0, -80.0), caras='sno')
    volumen((60.7, XE, -48.6, -38.6), caras='sno')
    volumen((20.3, 28.3, FS + .3, -107.7), caras='neo')
    volumen((-54.4, -46.4, 17.84, FN - .3), caras='soe')
    volumen((XO, -60.1, -104.0, -67.0), caras='sne', tinte=None)
    volumen((30.2, 36.0, FS - .9, -112.2), alto=TECHO, caras='neo', material=TRAVER)
    with capa(nivel='P0', parte='cover'):                 # portal del hotel hacia Joan Peiró
        Malla('chapa').caja(30.0, 36.2, 2.7, 3.7, FS - 1.0, FS - .6, .01).objeto('faja hotel', tinte=(.04, .07, .22), luz=0)
        letras('Hotel', 33.1, 3.0, FS - 1.0, .42, 180, tinte=(.9, .92, 1), fondo=.02)
        muro_cortina((36.0, FS - .85), (30.2, FS - .85), 0, 2.7, modulo=1.2, material='acero-pintado', tinte=OSC, vidrio=VSOL, puertas=[(2.9, 2.2, 2.3)], luz=0)
    # puertas y pictogramas de aseos, consigna y policía
    m = Malla('madera')
    for x, z, g in ((60.69, -46.6, -90), (60.69, -40.6, -90), (22.3, -107.69, 0), (26.3, -107.69, 0), (-52.4, 17.83, 180), (-48.4, 17.83, 180), (61.0 - .01, -100, -90), (61 - .01, -86, -90)):
        with marco(x, z, g, 0):
            q = Malla('acero-inox').caja(-.5, .5, 0, 2.12, 0, .03, .004, '-y-z')
            q.mat = 'pintura'
            q.caja(-.43, .43, .01, 2.05, .03, .04, 0, '-y-z')
            q.objeto('puerta de cuarto', nivel='P0', parte='base', tinte=(.35, .37, .38), luz=0)
    for x, z, g, t in ((60.7 - .02, -43.6, -90, 'WC'), (24.3, -107.68, 0, 'WC'), (-50.4, 17.82, 180, 'WC'), (-60.08, -85.5, 90, 'CONSIGNA'), (60.98, -92, -90, 'POLICIA')):
        with marco(x, z, g, 0):
            Malla('pintura').caja(-1.1, 1.1, 2.45, 2.95, 0, .05, .008, '-z').objeto('rótulo cuarto', nivel='P0', parte='services', tinte=(.018, .018, .02), luz=0)
            letras(t, 0, 2.58, .052, .24, tinte=(1, 1, 1))
    # vestíbulo de alta velocidad: mamparas a los dos lados y sala de espera
    mampara((6.1, -67.2), (6.1, -115.0))
    mampara((51.7, -115.0), (51.7, -92.0))
    mampara((51.7, -75.5), (51.7, -67.2))
    mampara((51.7, -92.0), (58.1, -92.0), pasamanos=False)
    mampara((58.1, -92.0), (58.1, -75.5), pasamanos=False)
    mampara((58.1, -75.5), (51.7, -75.5), pasamanos=False)
    # recinto de Rodalies: cerramientos entre los tornos
    mampara((-3.2, -23.7), (-3.2, 19.5), alto=1.5)
    mampara((-58.0, -23.7), (-29.0, -23.7), alto=1.5)
    # bajada al metro
    with capa(nivel='P0', parte='base'):
        x0, x1, z0, z1 = METRO[0][0], METRO[2][0], METRO[0][1], METRO[1][1]
        m = Malla(VITREA)
        for a, b in (((x0, z0), (x0, z1)), ((x0, z1), (x1, z1)), ((x1, z1), (x1, z0)), ((x1, z0), (x0, z0))):
            m.cara([(a[0], -4.6, a[1]), (a[0], 0, a[1]), (b[0], 0, b[1]), (b[0], -4.6, b[1])])
        m.objeto('foso metro', luz=2)
        escalera((x0 + x1) / 2 + .9, (z0 + z1) / 2, -4.5, 0, 1.9, 180, largo=z1 - z0 - .6, nivel='P0', parte='base')
        solado(METRO, -4.5, material='granito-pulido', nivel='P0', parte='base', luz=2)
        barandilla_vidrio([(x0, 0, z0), (x0, 0, z1), (x1, 0, z1)], 1.0, luz=0)
        objeto('escalera-mecanica', 'P0', x0 + 1.0, -4.5, (z0 + z1) / 2, 0, 0, alto=4.5, largo=z1 - z0, ancho=1.0)
        MECANICAS.append((x0 + 1.0, (z0 + z1) / 2, z1 - z0, 180, 1.9, -4.5, 0))


def senaletica():
    N = None
    # sobre el control de alta velocidad (foto «Barcelona Sants concourse»)
    banderola(40.7, -50.6, 6.1, [(.38, VERDE, [('fl', 180, .19)]), (3.1, N, [('tr', 0, .22), ('n', '1·2·3·4·5·6', .42), ('t', ('Vías', 'Vies', 'PLATFORMS'), 2.55)]),
              (1.05, N, []), (.38, VERDE, [('fl', 180, .19)]), (1.19, N, [('n', 'A', .36), ('t', ('Acceso', 'Accés', 'ACCESS'), .72)])], y=4.02, alto=.52, tirantes=3)
    # al fondo del corredor y en los cruces
    banderola(48.0, -38.0, 5.6, [(.42, VERDE, [('fl', 0, .21)]), (2.1, N, [('tr', 0, .25), ('n', '7 a 14', .5)]), (.4, NARANJA, [('n', 'R', .1)]), (2.68, N, [('t', ('Alta velocidad', 'Alta velocitat', 'HIGH SPEED'), .15), ('n', '1 a 6', 1.15), ])], y=3.35, alto=.56, giro=90)
    banderola(-16.0, -25.6, 7.4, [(.42, VERDE, [('fl', 180, .21)]), (5.6, N, [('tr', 0, .25), ('n', '7·8·9·10·11·12·13·14', .5)]), (.42, NARANJA, [('n', 'R', .1)]), (.96, N, [])], y=3.25, alto=.60)
    banderola(8.0, -36.5, 5.0, [(.42, VERDE, [('fl', 0, .21)]), (2.2, N, [('tr', 0, .25), ('n', '7 a 14', .5)]), (.4, NARANJA, [('n', 'R', .1)]), (1.98, N, [('t', ('Rodalies', 'Media Distancia', 'LOCAL TRAINS'), .15)])], y=3.35, alto=.56, giro=90)
    banderola(-28, -36.5, 4.4, [(.42, VERDE, [('fl', 0, .21)]), (2.2, N, [('tr', 0, .25), ('n', '7 a 14', .5)]), (.42, VERDE, [('fl', 270, .21)]), (1.36, N, [('n', '1 a 6', .1)])], y=3.35, alto=.56, giro=90)
    banderola(34.4, -10.0, 4.6, [(.42, VERDE, [('fl', 0, .21)]), (4.18, N, [('t', ('Vías 1 a 14', 'Vies 1 a 14', 'PLATFORMS'), .2), ('t', ('Taquillas', 'Taquilles', 'TICKETS'), 1.9)])], y=3.35, alto=.56)
    banderola(-1.0, -88, 4.6, [(.42, VERDE, [('fl', 0, .21)]), (4.18, N, [('t', ('Vías 1 a 14', 'Vies 1 a 14', 'PLATFORMS'), .2), ('t', ('Metro L3 L5', 'Metro L3 L5', 'SUBWAY'), 1.9)])], y=3.35, alto=.56, giro=180)
    # puertas de embarque de alta velocidad
    for x, a, b in ((9.95, '5', '6'), (28.6, '3', '4'), (46.05, '1', '2')):
        banderola(x, -99.2, 4.4, [(.36, VERDE, [('fl', 0, .18)]), (.5, N, [('n', a, .08)]), (2.68, N, [('t', ('Control de acceso', "Control d'accés", 'ACCESS CONTROL'), .55)]), (.5, N, [('n', b, .08)]), (.36, VERDE, [('fl', 0, .18)])],
                  y=2.95, alto=.5, giro=180)
        # Desde el vestíbulo el andén queda 11,9 m por debajo del techo.
        # Indicar la vía evita perderla al inferirla por proximidad en 3D.
        for s, via in ((1, a), (-1, b)):
            objeto('monitor-colgado', 'P0', x + s * 2.95, TECHO, -99.2, 180, 0, uso='anden', via=via)
        # El reloj va junto al monitor, como en la vista de la puerta 5·6
        # de Bernat Borràs en TrensCat.
        objeto('reloj-doble', 'P0', x + 4.26, TECHO, -99.2, 180)
    # Banco de pantallas sobre la banda blanca. Dos páginas contiguas
    # a la altura del acceso A, como en el vestíbulo de Mark Smith.
    with capa(nivel='P0', parte='services', luz=0):
        for x, z, w, h, y, pagina in ((39.10, -53.05, 3.05, 1.36, 2.46, 0),
                                       (42.30, -53.05, 3.05, 1.36, 2.46, 1),
                                       (-36.7, -53.05, 5.4, 1.1, 2.62, 0),
                                       (-16.1, -53.05, 3.0, 1.35, 2.48, 0)):
            Malla('pintura').caja(x - w / 2 - .06, x + w / 2 + .06, y - .02, y + h + .17, z - .03, z, .005).objeto('caja teleindicador', tinte=(.015, .016, .018))
            Malla('pintura').cara([(x - w / 2 - .06, y + h + .01, z + .002), (x + w / 2 + .06, y + h + .01, z + .002), (x + w / 2 + .06, y + h + .20, z + .002), (x - w / 2 - .06, y + h + .20, z + .002)]).objeto('faja verde', tinte=(.0, .16, .06))
            letras('Salidas | Sortides', x - w / 2 + .05, y + h + .055, z + .002, .095, centro='LEFT', tinte=(1, 1, 1))
            letras('adif', x + w / 2 - .41, y + h + .055, z + .002, .10, centro='LEFT', tinte=(1, 1, 1))
            g = Malla('pantalla').cara([(x - w / 2, y, z + .003), (x + w / 2, y, z + .003), (x + w / 2, y + h, z + .003), (x - w / 2, y + h, z + .003)], uv=[(0, 0), (1, 0), (1, 1), (0, 1)]).objeto('teleindicador')
            for o in g:
                o['pantalla'] = json.dumps(dict(uso='salidas', ancho=w, alto=h, pagina=pagina))
    # accesos B y C rotulados sobre la banda blanca
    for x, t, r, s in ((35.6, 'C', 90, 1), (46., 'B', 270, -1)):
        oscuro = (.03, .03, .035)
        letras(t, x, 3.02, -53.17, .42, negrita=False, tinte=oscuro)
        flecha(x - s * .60, 3.23, -53.17, .36, rumbo=r, tinte=oscuro)
        for i, rotulo in enumerate(('Acceso', 'Accés', 'ACCESS')):
            letras(rotulo, x + s * .42, 3.34 - i * .16, -53.17, .12 if i < 2 else .09,
                   centro='LEFT' if s > 0 else 'RIGHT', negrita=i == 1, tinte=oscuro, ancho=1.15)


def rotulos_anden():
    """Nombre de estación en caja negra con letra encendida y número de vía en los pilares."""
    m = []
    for p in E.andenes:
        z0, z1 = p['z'] - p['d'] / 2, p['z'] + p['d'] / 2
        zs = [z for z in np.arange(z0 + 14, z1 - 6, 48)]
        for z in zs:
            zc = min((c for c in COLUMNA_Z[p['x']]), key=lambda c: abs(c - z)) + 6.0
            if ocupado(p['x'], zc, 1.5):
                continue
            for s in (-1, 1):
                m.append((p['x'] + s * (p['w'] / 2 - 1.35), YN + 2.72, zc, 90))
    with capa(nivel='N1', parte='services', luz=0):
        g = Malla('pintura').caja(-1.05, 1.05, 0, .66, -.06, .06, .01).objeto('caja nombre', tinte=(.018, .018, .02))
        q = Malla('pintura')
        for s in (-1, 1):
            u0, u1 = sorted((s * -1.04, s * -.86))
            f = [(u0, .012, s * .062), (u1, .012, s * .062), (u1, .648, s * .062), (u0, .648, s * .062)]
            q.cara(f if s > 0 else f[::-1])
        g += q.objeto('banda verde', tinte=(.0, .30, .08))
        for s in (0, 180):
            with marco(0, 0, s):
                g += letras('Barcelona', -.74, .37, .062, .17, centro='LEFT', material='lampara', tinte=(1, .88, .55))
                g += letras('Sants', -.74, .11, .062, .17, centro='LEFT', material='lampara', tinte=(1, .88, .55))
        c = Malla('acero-pintado')
        for x in (-.8, .8):
            barra(c, (x, .66, 0), (x, NEGRO - YN - 2.72, 0), 'tubo22:6')
        g += c.objeto('cuelgue nombre', tinte=(.2, .2, .2))
        repetir(g, m, 'rótulo nombre')
        # número de vía en los pilares
        for p in E.andenes:
            xs = {t: E.vias[str(t)]['x'] for t in p['tracks']}
            for z in COLUMNA_Z[p['x']][::3]:
                for t, xv in xs.items():
                    s = 1 if xv > p['x'] else -1
                    letras(str(t), p['x'] + s * .953, YN + 2.35, z, .26, 90 * s, tinte=(.03, .03, .035))


def ventiladores():
    """Ventiladores de seis palas de 4,3 m sobre los andenes de Rodalies."""
    for x in (-8.45, -27.15, -45.4):
        for z in (-50.4, 40.5 if x != -64.45 else 40.5):
            i = movil('gira', 'N1', x, YN + 4.55, z, 0, vueltas=.45)
            m = Malla('acero-pintado')
            m.torno([(0, .0), (.14, 0), (.16, .05), (.16, .16), (.1, .2), (.05, .22)], n=14)
            for k in range(6):
                a = math.radians(60 * k + 12)
                u, v = np.array([math.sin(a), 0, math.cos(a)]), np.array([math.cos(a), 0, -math.sin(a)])
                q = lambda r, w, h: tuple(u * r + v * w + np.array([0, h, 0]))
                A = [q(.12, -.09, .06), q(.12, .09, .10), q(2.15, .07, .09), q(2.15, -.07, .06)]
                B = [(p_[0], p_[1] - .018, p_[2]) for p_ in A]
                m.cara(A); m.cara(B[::-1])
                for e in range(4):
                    m.cara([A[e], B[e], B[(e + 1) % 4], A[(e + 1) % 4]])
            with marco(x, z, 0, YN + 4.55):
                m.objeto('aspas', nivel='N1', parte='services', luz=0, tinte=(2.2, 2.15, 2.0), movil='gira:%d' % i)
                c = Malla('acero-pintado')
                c.caja(-.08, .08, .22, .62, -.08, .08, .01)
                c.caja(-.2, .2, .62, .70, -.2, .2, .01)
                c.objeto('motor', nivel='N1', parte='services', luz=0, tinte=(.1, .1, .1))


def ambiente():
    """Mobiliario donde se usa."""
    P0, N1 = 'P0', 'N1'
    # Los puestos de equipaje, delimitadores y salida se montan por parcela
    # en control3d.js para que se puedan retirar y reubicar durante la partida.
    # validadoras de Rodalies
    for i in range(12):
        x = -27.8 + i * .92
        objeto('torno-paso', P0, x, 0, -23.74, 180, 0)
    for i in range(10):
        objeto('torno-paso', P0, -15.6 + i * .92, 0, -23.74, 180, 0) if -15.6 + i * .92 < -7 else None
    for i in range(6):
        objeto('torno-paso', P0, -37.9 + i * .92, 0, -9.99, 180, 0)
    # máquinas de venta: hilera naranja de Rodalies y de alta velocidad junto a los pilares
    for i in range(10):
        objeto('expendedora-rodalies', P0, -44.0 + 1.15 * i, 0, -29.6, 0, 0)
    for x in (28.6, 46.05):
        for s in (-1, 1):
            objeto('expendedora-tenfe', P0, x + s * 1.45, 0, -26.4, 90 * s, 0)
    # bancos en las esperas
    for z in (-50.2, -48.2):
        for x in (-41, -37.8, -34.6, -31.4):
            objeto('banco-vestibulo', P0, x, 0, z, 90 * (1 if z > -49 else 1) - 90, 0)
    for z in np.arange(-113, -101, 2.0):
        for x in (14.4, 17.6, 33.5 + 6, 42.0):
            objeto('banco-vestibulo', P0, x, 0, float(z), 0, 0) if not (30 < x < 36.4) else None
    for z in (-90, -87, -84, -81, -78):
        objeto('banco-vestibulo', P0, 54.9, 0, z, 0, 0)
    # atriles y mostrador en cada puerta de embarque
    for x in AVE:
        objeto('mostrador-embarque', P0, x, 0, -98.4, 180, 0)
    for x, z in ((-29.4, -50), (-6.0, -50), (6.9, -50.5), (49.6, -50.5), (30.6, -26.4), (-6.5, -26.4), (-25.1, -77), (4.8, -100), (-10.5, -99), (43.0, -1.0), (57.2, -60)):
        objeto('papelera', P0, x, 0, z, 0, 0)
    objeto('reloj-doble', P0, 20.4, TECHO, -47.5, 0, 0)
    objeto('reloj-doble', P0, -25.5, TECHO, -47.5, 0, 0)
    # andenes: bancos y papeleras entre pilares, pantallas en las líneas de luz
    for p in E.andenes:
        for i, z in enumerate(COLUMNA_Z[p['x']][:-1]):
            c = z + 8
            if ocupado(p['x'], c, 2.5):
                continue
            if i % 2 == 0:
                for s in (-1, 1):
                    objeto('banco-anden', N1, p['x'] + s * .42, YN, c, 90 * s, 0)
            objeto('papelera', N1, p['x'] + .2, YN, z + 2.6, 0, 0)
            if i % 3 == 1:
                for via in p['tracks']:
                    s = 1 if E.vias[str(via)]['x'] > p['x'] else -1
                    objeto('monitor-colgado', N1, p['x'] + s * (p['w'] / 2 - 2.0),
                           NEGRO, z + 4.4, 0, 0, uso='anden', via=str(via))
    # plaza
    for x in np.arange(-50, 60, 11.):
        objeto('bolardo', P0, float(x), 0, 30.5, 0, 0)
    for x, z in ((-30, 36), (10, 36), (46, 36)):
        objeto('papelera', P0, x, 0, z, 0, 0)
    for i in range(6):
        objeto('taxi-barcelona', P0, -68.5, 0, 36 + 5.6 * i, 0, 0)
    for i in range(7):
        objeto('taxi-barcelona', P0, 46 + 5.4 * i - 8, -.14, -144, 90, 0)


def vistas():
    C = 'https://commons.wikimedia.org/wiki/File:'
    q = lambda n: C + n.replace(' ', '_')
    R = '71801/ref/'
    vista('plaza-elevada', 'Països Catalans desde la torre', (-160.5, 27.9, 97.3), (-160.5 + math.sin(2.349) * 100, 27.9 - 9.8, 97.3 + math.cos(2.349) * 100), 37.6,
          q('Barcelona - Estación de Sants y Hotel Barceló Sants 1.jpg'), R + 'Barcelona_-_Estación_de_Sants_y_Hotel_Barceló_Sants_1.jpg', hora=13)
    vista('joan-peiro', 'Fachada a Joan Peiró', (-23.3, 1.7, -205.7), (-23.3 + math.sin(.144) * 100, 1.7 + 27.8, -205.7 + math.cos(.144) * 100), 40.7,
          q('Barcelo Sants, Barcelona.JPG'), R + 'Barcelo_Sants,_Barcelona.JPG', hora=13)
    vista('paisos-catalans', 'Fachada a Països Catalans', (12.0, 1.7, 47.0), (32, 5.6, 20), 38, 'https://www.seat61.com/stations/barcelona-sants.htm', R + 's61/barcelona-sants-ext3.jpg', hora=12)
    vista('plaza-lateral', 'La losa desde la parada de taxis', (-52.0, 1.7, 78.0), (-14, 4.6, 10), 36, 'https://www.seat61.com/stations/barcelona-sants.htm', R + 's61/barcelona-sants-ext2.jpg', hora=12)
    vista('corredor', 'Corredor central', (57.5, 1.62, -26.5), (10, 1.5, -52), 78, q('202201 Concourse of Barcelona-Sants.jpg'), '../../visor/acabados/ref/202201_Concourse_of_Barcelona-Sants.jpg', hora=21)
    vista('control', 'Control de alta velocidad', (40.9, 1.65, -36.6), (40.9, 2.05, -53), 31, q('Barcelona Sants concourse.png'), '../../visor/acabados/ref/Barcelona_Sants_concourse.png', hora=12)
    vista('embarque', 'Embarque de las vías 5 y 6', (8.6, 1.6, -114.5), (9.4, 1.35, -99), 76, q('202201 Gate 5-6 of Barcelona-Sants.jpg'), R + '202201_Gate_5-6_of_Barcelona-Sants.jpg', hora=21)
    vista('rodalies', 'Tornos de Rodalies', (1.0, 1.65, -33.5), (-14, 1.9, -20), 40, 'https://www.seat61.com/stations/barcelona-sants.htm', R + 's61/barcelona-sants-7-14.jpg', hora=12)
    vista('taquillas', 'Venta de billetes', (-24.0, 1.6, -40.0), (-38, 2.0, -55), 38, 'https://www.seat61.com/stations/barcelona-sants.htm', R + 's61/barcelona-sants-tickets.jpg', hora=12)
    vista('anden-7-8', 'Andén de las vías 7 y 8', (-9.6, YN + 1.6, -53.5), (-10.4, YN + 1.62, -40), 76, q('202201 Platform 7-8 of Barcelona-Sants.jpg'), '../../visor/acabados/ref/202201_Platform_7-8_of_Barcelona-Sants.jpg', hora=21)
    vista('anden-ave', 'Andén de las vías 1 y 2', (43.8, YN + 1.6, -20), (38.6, YN + 1.7, -42), 36, 'https://www.seat61.com/stations/barcelona-sants.htm', R + 's61/barcelona-sants-plat.jpg', hora=12)


def exactitud():
    m = medida
    osm = 'OpenStreetMap, vía 134565983'
    m('Losa del aparcamiento, ancho', 136.3, LOSA[2][0] - LOSA[0][0], osm)
    m('Losa del aparcamiento, fondo', 151.0, LOSA[2][1] - LOSA[0][1], osm)
    aj = 'Ajuste de cámara sobre dos fotos de Commons'
    m('Canto de la losa', 1.54, YC + .10 - BAJOL, aj)
    m('Basamento del hotel, coronación', 20.6, 20.6, aj)
    m('Cuerpos de piedra, coronación', 42.8, 42.8, aj)
    m('Cuerpo de vidrio, coronación', 46.5, 46.5, aj)
    m('Basamento del hotel, largo', 104.4, 104.4, 'OpenStreetMap, vía 305819296')
    m('Basamento del hotel, fondo', 50.2, 50.2, 'OpenStreetMap, vía 305819296')
    m('Módulo de ventana del hotel', 3.5, 3.53, 'Foto «Barcelo Sants, Barcelona»: 17 ejes en 59,4 m')
    m('Altura de planta del hotel', 3.1, 3.10, 'Misma foto: 34,5 px a 11,1 px/m')
    m('Módulo de tapajuntas del techo', 2.0, 2.0, 'Foto «Barcelona Sants concourse», teleindicador de 3 m')
    m('Focos al tresbolillo, separación', 4.0, 4.0, 'Misma foto')
    m('Altura libre del vestíbulo', 4.9, TECHO, 'Estatura de personas en tres fotos', 'Incertidumbre ±0,3 m')
    for p in E.andenes:
        m('Andén %s-%s, ancho' % tuple(p['tracks']), p['w'], p['w'], 'Plano 71801 (OpenStreetMap)')
    m('Palio de la plaza, lado', 30.0, 30.0, 'OpenStreetMap, vía 1157938598')


# =============================================================================
if toca('anden'):
    andenes()
    cajon()
    ventiladores()
    rotulos_anden()
if toca('vestibulo'):
    suelo_vestibulo()
    pil = pilares()
    techo_vestibulo(pil)
    distribucion()
    senaletica()
if toca('vestibulo') or toca('anden'):
    barandas()
    ascensores()
if toca('fachada') or toca('vestibulo'):
    fachada(FN, 1, [(3.64, 9.0), (34.4, 9.0)])
    fachada(FS, -1, [(-57.18, 9.0), (-1.07, 9.0), (57.05, 9.0)])
if toca('fachada'):
    laterales()
    plaza()
if toca('losa') or toca('hotel'):
    losa()
    rotulo_estacion()
if toca('hotel'):
    hotel()
ambiente()
vistas()
exactitud()
E.notas += ['La línea de vidrio se retranquea 5 m del canto de la losa en las dos plazas: en el plano del juego los accesos están en el canto.',
            'El hotel tiene en realidad tres cuerpos hasta +46,5 m; el plano lo reducía a un volumen de 21 m.',
            'El suelo real es mármol rojo oscuro con vetas y mármol crema, no claro continuo; el techo es de bandejas claras, no de casetón oscuro.',
            'Altura del palio (15 m) y perfil de la pérgola: estimados. Interiores de locales: inventados con rótulos genéricos.']
if __name__ in ('__main__', 'estacion') and os.environ.get('SANTS_CUENTA'):
    print(recuento())
