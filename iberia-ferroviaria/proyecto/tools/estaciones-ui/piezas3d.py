#!/usr/bin/env python3
"""Maqueta de arquitecto de la estación en corte, para la ventana de gestión: yeso claro y el corte en ciruela.

  python3 tools/estaciones-ui/piezas3d.py corte --escala .4 --muestras 16 --destino /tmp/x     ensayo
  python3 tools/estaciones-ui/piezas3d.py                                                     todo
"""
import argparse, json, math, os, random, sys, time
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, '..', 'iconos3d'))
import numpy as np
from taller_iconos import *  # noqa: F403
import taller_iconos as T
import iconos as I
import bpy
from mathutils import Vector

RAIZ = os.path.abspath(os.path.join(AQUI, '..', '..'))
P = {}


def pieza(nombre, **k):
    def f(g):
        P[nombre] = (g, k)
        return g
    return f


def camara(modo, **k):
    """modo 'frente': ortográfica de frente; 'planta': cenital; 'maqueta': perspectiva larga."""
    cam = bpy.context.scene.camera
    if modo == 'maqueta':
        pic, d = math.radians(k.get('pic', 15)), k.get('d', 9)
        a = math.radians(k.get('az', 0))
        c = Vector(k.get('centro', (0, 0, 0)))
        cam.location = c + Vector((d * math.sin(a) * math.cos(pic), -d * math.cos(a) * math.cos(pic), d * math.sin(pic)))
        cam.rotation_euler = (PI / 2 - pic, 0, a)
        cam.data.lens = 36 * d / k['ancho']
        return
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = k['ancho']
    c = k.get('centro', (0, 0, 0))
    if modo == 'frente':
        p = math.radians(k.get('pic', 0))
        cam.location = (c[0], c[1] - 8 * math.cos(p), c[2] + 8 * math.sin(p))
        cam.rotation_euler = (PI / 2 - p, 0, 0)
    else:
        cam.location = (c[0], c[1], c[2] + 8)
        cam.rotation_euler = (0, 0, 0)


def sombra(z):
    me = bpy.data.meshes.new('suelo')
    me.from_pydata([(-9, -9, z), (9, -9, z), (9, 9, z), (-9, 9, z)], [], [(0, 1, 2, 3)])
    o = bpy.data.objects.new('suelo', me)
    bpy.context.scene.collection.objects.link(o)
    o.is_shadow_catcher = True
    o.visible_glossy = o.visible_diffuse = False


def luz_area(desde, hacia, tam, w, color=(1, .95, .88)):
    T._area(bpy.context.scene, 'x', desde, hacia, tam, w, color)


# ================================================================= figuras de madera
ROPA = [CIRUELA, ROJO, OCRE, '#1b7a4b', '#f7e9cf', '#8c2f5c', '#35506b', '#c9723a']
FIGURA = '#5b4a57'
PIEL = ['#f1c7a0', '#d99f74', '#a8704a', '#7a4a32']


def persona(x, y, z, r=random, c=None, h=.68, maleta=None, giro=0):
    c, p = c or r.choice(ROPA), r.choice(PIEL)
    with grupo((x, y, z), (0, 0, giro), h / .62):
        m = mate(FIGURA, rug=.8)
        for t in (-.03, .03):
            caja((.042, .05, .29), m, (t, 0, 0), b=.018, base=True)
        caja((.145, .075, .235), m, (0, 0, .27), b=.034, base=True, cono=1.12)
        for t in (-.092, .092):
            caja((.032, .04, .22), m, (t, 0, .27), b=.014, base=True)
        bola(.043, m, (0, 0, .565), (1, 1, 1.15), n=16)
        if maleta or (maleta is None and r.random() < .4):
            caja((.10, .06, .17), m, (.18, 0, .01), b=.012, base=True)
            tubo([(.15, 0, .18), (.15, 0, .28), (.21, 0, .28), (.21, 0, .18)], .006, m, suave=False)


def coche(x, y, z, c, giro=0):
    with grupo((x, y, z), (0, 0, giro)):
        caja((.86, .40, .17), mate('#f4f0e8', rug=.6), (0, 0, .08), b=.07, base=True)
        caja((.50, .36, .17), cristal(), (-.03, 0, .22), b=.06, base=True, cono=.78)
        caja((.38, .30, .03), mate('#f4f0e8', rug=.6), (-.03, 0, .375), b=.014, base=True)
        for a in (-.26, .26):
            for s in (-1, 1):
                cil(.085, .06, goma(), (a, s * .185, .085), (90, 0, 0), .015, n=28)
                cil(.042, .066, acero(), (a, s * .185, .085), (90, 0, 0), .01, n=20)
        caja((.03, .30, .05), luminoso('#fff0c8', 1.4), (.425, 0, .16), b=.01)
        caja((.03, .30, .04), mate('#8d8189'), (-.425, 0, .17), b=.01)


def arbol(x, y, z, h=.9, r=random):
    with grupo((x, y, z)):
        cil(.035, h * .45, mate('#8d8189'), b=.008, base=True, n=16)
        V = luz('#a3a896', r.uniform(.92, 1.08))
        T.organico([('e', (0, 0, h * .68), (.24, .24, .27))] + [('e', (r.uniform(-.12, .12), r.uniform(-.12, .12), h * r.uniform(.5, .85)), (r.uniform(.15, .22),) * 3) for _ in range(6)], mate(V, grano=.5, escala=14, relieve=.5), k=.06, paso=.035)


def planta(x, y, z, h=.4):
    with grupo((x, y, z)):
        torno([(0, 0), (.07, 0), (.095, .14), (.08, .14), (0, .13)], esmalte(CIRUELA), n=24, redondeo=.01)
        for i in range(9):
            a = i * 2.4
            tubo([(0, 0, .12), (.06 * math.cos(a), .06 * math.sin(a), h * .7), (.16 * math.cos(a), .16 * math.sin(a), h * (.72 + .04 * (i % 4)))], .016, mate('#8f9a84'), radios=[.6, 1, .25])


# ================================================================= la estación en corte
ZONAS = {}


@pieza('corte', W=2000, H=940)
def _():
    random.seed(12)
    r = random
    E = .145
    # Maqueta de arquitecto: yeso, corte oscuro, vidrio y madera clara. El color lo pone el juego encima.
    yeso, yeso2, gris = T.mate('#efebe3', rug=.85), T.mate('#dcd6cb', rug=.85), T.mate('#b9b1ab', rug=.8)
    corte, estructura, vidriado = T.mate('#3a1433', rug=.75), T.mate('#8d8189', rug=.6), T.cristal()
    def esmalte(c, **k): return corte if c == CIRUELA and 'rug' in k and k['rug'] == .35 else estructura if c in (CIRUELA, ROJO) else yeso2 if c in (OCRE, CREMA) else yeso
    def mate(c, **k): return {'#f5e6c8': yeso, '#ead2a6': yeso, '#e7d3b2': yeso2, '#8a5a3c': T.mate('#cfc7ba', rug=.95), '#6b5a66': T.mate('#a39a98', rug=.95), '#7a3d22': T.mate('#3a1433', rug=.7), '#c27a3e': gris, '#d9a066': gris, FIGURA: T.mate(FIGURA, rug=.8)}.get(c, yeso2)
    def laton(**k): return yeso2
    def goma(**k): return T.mate('#6b6068', rug=.8)
    def acero(*a, **k): return gris
    def luminoso(c, f=1, **k): return T.luminoso('#fff6e6', min(f, 1) * .7)
    def mat(c, **k): return T.mate({'#173a5e': '#57505f', '#ffb49c': '#8d8189', '#f3dfb4': '#dcd6cb', '#ffffff': '#f7f4ee'}.get(c, '#dcd6cb'), rug=.6)
    for k, f in dict(laton=laton, goma=goma, acero=acero, esmalte=lambda c, **k: yeso2 if c != CIRUELA else estructura, mate=lambda c, **k: yeso2, luminoso=luminoso, mat=mat).items():
        setattr(I, k, f)
    muro, muro2 = mate('#f5e6c8', relieve=.06, escala=30), mate('#ead2a6', relieve=.06, escala=30)
    canto = esmalte(CIRUELA, rug=.35)          # el corte se pinta de ciruela, como en las maquetas de arquitecto
    losa_c = mate('#e7d3b2', grano=.25, escala=20, tinte2='#d9bf98')
    tierra = mate('#8a5a3c', grano=.8, escala=5, tinte2='#6d4430', relieve=.8)
    asf = mate('#6b5a66', grano=.4, escala=30, relieve=.3)
    with grupo((0, -.1, 0), esc=E):
        D = 3.1
        # --- terreno y peana
        for a, b in ((-9.2, -6.14), (6.14, 9.2)):
            caja((b - a, D + .7, 1.95), tierra, ((a + b) / 2, D / 2 - .1, -2.0), b=.05, base=True)
        caja((3.06, D + .72, .09), asf, (-7.67, D / 2 - .1, -.07), b=.02, base=True)
        caja((3.06, D + .72, .09), losa_c, (7.67, D / 2 - .1, -.07), b=.02, base=True)
        mad = mate('#7a3d22', rug=.35, capa=.5, grano=.9, escala=3, tinte2='#53260f')
        caja((18.9, D + 1.1, .16), mad, (0, D / 2 - .1, -2.17), b=.02, base=True)
        # --- forjados y muros cortados
        caja((12.28, D + .14, .16), canto, (0, D / 2, -2.0), b=.02, base=True)
        caja((12.0, D, .02), losa_c, (0, D / 2, -1.85), b=.005, base=True)
        caja((12.28, .14, 2.0), muro2, (0, D, -2.0), b=.02, base=True)
        for s in (-1, 1):
            caja((.14, D, 3.86), canto, (s * 6.07, D / 2, -2.0), b=.02, base=True)
        # forjado de la planta baja, con huecos para la escalera y el ascensor
        for a, b in ((-6.0, -2.98), (-2.02, .55), (2.25, 6.0)):
            caja((b - a, D, .15), canto, ((a + b) / 2, D / 2, -.15), b=.02, base=True)
            caja((b - a - .02, D - .02, .03), losa_c if a > -3 else mate('#efdfc4'), ((a + b) / 2, D / 2, -.012), b=.005, base=True)
        caja((.96, D - 1.05, .15), canto, (-2.5, D - (D - 1.05) / 2, -.15), b=.02, base=True)
        caja((1.72, D - 1.1, .15), canto, (1.4, D - (D - 1.1) / 2, -.15), b=.02, base=True)
        caja((.94, D - 1.07, .03), losa_c, (-2.5, D - (D - 1.05) / 2, -.012), b=.005, base=True)
        caja((1.70, D - 1.12, .03), losa_c, (1.4, D - (D - 1.1) / 2, -.012), b=.005, base=True)
        # losetas del vestíbulo
        for i in range(8):
            for j in range(6):
                if (i + j) % 2:
                    x, y = -1.75 + i * .5, .3 + j * .5
                    if not (x > .3 and y < 1.4) and not (x < -1.8 and y < 1.3):
                        caja((.48, .48, .012), esmalte('#d9a066', rug=.2), (x, y, .016), b=.003, base=True)
        # muros del fondo de la planta baja
        caja((4.1, .12, 1.78), muro, (-3.97, D, 0), b=.02, base=True)
        caja((3.8, .12, 3.36), muro, (4.15, D, 0), b=.02, base=True)
        # tabiques
        for x, h, q in ((-3.95, 1.72, .5), (-2.0, 1.9, 0), (2.28, 3.36, 0), (4.5, 1.60, .2)):
            caja((.10, D - q, h), canto, (x, D / 2 + q / 2, 0), b=.02, base=True)
        for x in (-2.0, 2.28):       # pasos grandes hacia el vestíbulo
            caja((.14, 1.1, 1.25), muro2, (x, 1.5, 0), b=.03, base=True)
        # cubierta izquierda y placas
        caja((4.22, D + .2, .17), canto, (-4.02, D / 2, 1.72), b=.03, base=True)
        caja((4.1, D, .05), mate('#c9b79c'), (-4.02, D / 2, 1.88), b=.01, base=True)
        az = mat('#173a5e', rug=.08, capa=1, ao=.2)
        for i in range(5):
            for j in range(2):
                with grupo((-5.5 + i * .74, .62 + j * 1.25, 2.13), (30, 0, 0)):
                    caja((.66, .86, .05), acero(), b=.012)
                    for a in range(3):
                        for b in range(3):
                            caja((.19, .25, .02), az, ((a - 1) * .205, (b - 1) * .27, .028), b=.004)
                caja((.5, .05, .3), acero(), (-5.5 + i * .74, .95 + j * 1.25, 1.93), b=.01, base=True)
        # planta alta derecha: sala club
        caja((3.72, D, .15), canto, (4.15, D / 2, 1.62), b=.02, base=True)
        caja((3.68, D - .05, .03), mate('#8c2f5c', grano=.3, escala=40), (4.15, D / 2, 1.76), b=.01, base=True)
        caja((.14, D, 1.75), canto, (6.07, D / 2, 1.7), b=.02, base=True)
        caja((4.1, D + .25, .17), canto, (4.15, D / 2, 3.36), b=.03, base=True)
        caja((3.9, D, .05), mate('#c9b79c'), (4.15, D / 2, 3.52), b=.01, base=True)
        for x in (3.1, 4.6):       # climatización en la cubierta
            caja((1.0, .8, .34), esmalte('#e9dcc6'), (x, 1.5, 3.56), b=.06, base=True)
            for k in (-.24, .24):
                cil(.19, .05, goma(), (x + k, 1.5, 3.91), b=.01)
                for a in range(4):
                    caja((.32, .045, .02), acero(), (x + k, 1.5, 3.94), (0, 0, a * 45), b=.004)
        # --- bóveda central
        R, cx = 2.22, .14
        hierro = esmalte(CIRUELA, rug=.28)
        for y in np.linspace(.12, D, 6):
            tubo([(cx + R * math.cos(a), y, 1.85 + R * math.sin(a) * .98) for a in np.linspace(0, PI, 26)], .062 if y > .2 else .10, hierro)
            if y < .2:
                tubo([(cx + (R - .22) * math.cos(a), y, 1.85 + (R - .22) * math.sin(a) * .98) for a in np.linspace(0, PI, 26)], .04, esmalte(ROJO))
                for a in np.linspace(.12, PI - .12, 20):
                    d = .07 if int(a * 100) % 2 else -.07
                    tubo([(cx + R * math.cos(a), y, 1.85 + R * math.sin(a) * .98), (cx + (R - .22) * math.cos(a + d), y, 1.85 + (R - .22) * math.sin(a + d) * .98)], .018, hierro, suave=False)
        for a in np.linspace(.16, PI - .16, 11):
            tubo([(cx + R * math.cos(a), .1, 1.85 + R * math.sin(a) * .98), (cx + R * math.cos(a), D, 1.85 + R * math.sin(a) * .98)], .026, hierro, suave=False)
        g = vidrio('#eef6f2', .06)
        superficie(lambda u, v: (cx + (R - .02) * math.cos(PI * u), .1 + (D - .1) * v, 1.85 + (R - .02) * math.sin(PI * u) * .98), 30, 1, g)
        # testero acristalado del fondo
        cielo = luminoso('#ffdf9e', .75)
        placa([(cx - R, 1.85), (cx + R, 1.85)] + [(cx + R * math.cos(a), 1.85 + R * math.sin(a) * .98) for a in np.linspace(.05, PI - .05, 30)], .05, cielo, (0, D + .05, 0), b=.01, r=0)
        caja((4.4, .12, 1.9), muro, (cx, D, 0), b=.02, base=True)
        for x in np.linspace(-R + .35, R - .35, 8):
            h = math.sqrt(max(.01, R * R - x * x)) * .98
            caja((.05, .07, h), hierro, (cx + x, D - .02, 1.85), b=.01, base=True)
        for z in (.72, 1.42):
            w = math.sqrt(R * R - (z / .98) ** 2) * 2
            caja((w, .07, .05), hierro, (cx, D - .02, 1.85 + z), b=.01)
        # panel de salidas colgado y reloj
        caja((2.35, .16, .92), negro(), (cx, 2.5, 1.20), b=.05, base=True)
        caja((2.5, .12, 1.06), acero('#8d8490'), (cx, 2.56, 1.13), b=.05, base=True)
        for k in range(5):
            z = 1.99 - k * .155
            caja((.20, .03, .07), luminoso('#ffc04a', 2.4), (cx - 1.0, 2.41, z), b=.01)
            caja((r.uniform(.6, 1.05), .03, .07), luminoso('#fff3da', 1.5), (cx - .25 - r.uniform(0, .1), 2.41, z), b=.01)
            caja((.12, .03, .07), luminoso('#ffc04a', 2.4), (cx + .62, 2.41, z), b=.01)
            caja((.2, .03, .07), luminoso(['#6fd08c', '#6fd08c', '#ff7a52', '#6fd08c', '#6fd08c'][k], 1.9), (cx + .95, 2.41, z), b=.01)
        for x in (-.9, .9):
            tubo([(cx + x, 2.52, 2.1), (cx + x, 2.52, 3.55)], .018, acero(), suave=False)
        with grupo((cx, 1.2, 3.0)):
            I.esfera_reloj(.30, hora=10, minuto=9)
            tubo([(0, 0, .3), (0, 0, 1.0)], .025, laton(), suave=False)
        # --- control: arco y escáner
        with grupo((-5.05, 0, .02)):
            caja((1.15, .55, .34), esmalte('#e8dcc8'), (.02, .95, 0), b=.05, base=True)
            caja((1.5, .46, .07), goma(), (.02, .95, .33), b=.03, base=True)
            caja((.62, .62, .56), esmalte(CIRUELA), (.05, .95, .38), b=.09, base=True)
            caja((.40, .64, .30), negro(), (.05, .95, .42), b=.05, base=True)
            caja((.20, .04, .16), luminoso('#7fe0a0', 2), (.05, .62, .80), b=.02)
            for x, c in ((-.55, ROJO), (.62, OCRE)):
                caja((.22, .16, .15), esmalte(c), (x, .95, .41), b=.03, base=True)
                aro(.045, .012, goma(), (x, .95, .57), (90, 0, 0), n=20, k=8)
            for s in (-1, 1):
                caja((.09, .34, 1.06), esmalte('#f3ead8'), (s * .34, 2.1, 0), b=.03, base=True)
            caja((.77, .34, .16), esmalte(ROJO), (0, 2.1, .98), b=.04, base=True)
            caja((.3, .03, .06), luminoso('#7fe0a0', 2.4), (0, 1.915, 1.06), b=.01)
        persona(-5.05, 2.1, .02, r, '#35506b', maleta=False)
        persona(-5.75, 1.6, .02, r, CIRUELA, maleta=False)
        persona(-4.35, .62, .02, r, OCRE, maleta=False)
        # --- tornos
        for i in range(4):
            y = .5 + i * .62
            with grupo((-3.0, y, .02)):
                caja((.62, .15, .46), esmalte('#e8dcc8'), b=.05, base=True)
                caja((.64, .16, .05), esmalte(CIRUELA), (0, 0, .44), b=.02, base=True)
                caja((.12, .10, .02), luminoso('#7fe0a0', 2.6), (.16, 0, .49), b=.008)
                caja((.03, .36, .30), mat('#ffb49c', rug=.1, capa=1, ao=0), (0, .30, .12), b=.01, base=True)
        persona(-3.45, .95, .02, r, ROJO)
        persona(-2.42, 1.85, .02, r)
        # taquilla en el muro
        caja((1.5, .1, .62), luminoso('#ffe2a6', .55), (-3.0, D - .07, .55), b=.03, base=True)
        caja((1.66, .22, .1), esmalte(CIRUELA), (-3.0, D - .12, .45), b=.03, base=True)
        caja((1.66, .14, .2), esmalte(ROJO), (-3.0, D - .1, 1.22), b=.04, base=True)
        # --- tienda con toldo
        with grupo((3.38, 0, .02)):
            caja((1.75, .1, 1.05), mate('#c98a4a'), (0, D - .1, .25), b=.02, base=True)
            for k in range(3):
                caja((1.62, .24, .04), mate('#8a5226'), (0, D - .25, .35 + k * .32), b=.01, base=True)
                for i in range(8):
                    c = r.choice([ROJO, OCRE, CIRUELA, '#1b7a4b', CREMA, '#d9668a'])
                    (caja((.12, .12, r.uniform(.12, .22)), esmalte(c), (-.7 + i * .2, D - .27, .39 + k * .32), b=.02, base=True) if (i + k) % 3 else
                     cil(.055, .2, esmalte(c), (-.7 + i * .2, D - .27, .39 + k * .32), b=.02, base=True, n=20))
            caja((1.75, .42, .46), esmalte(CIRUELA), (0, 1.25, 0), b=.05, base=True)
            caja((1.85, .5, .05), mate('#d9a066', rug=.3), (0, 1.25, .46), b=.02, base=True)
            for i in range(8):
                caja((.222, .62, .05), esmalte(ROJO if i % 2 else CREMA), (-.78 + i * .222, 1.02, 1.28), (-24, 0, 0), b=.012)
        persona(3.35, 1.72, .02, r, CREMA, maleta=False)
        persona(3.0, .55, .02, r, '#1b7a4b')
        # --- aseos
        caja((1.45, .05, 1.1), esmalte('#b9d8c4', rug=.15), (5.26, D - .09, .05), b=.01, base=True)
        for i in range(8):
            caja((.008, .06, 1.1), mate('#8fb89e'), (4.6 + i * .19, D - .095, .05), b=.001, base=True)
        for k in range(6):
            caja((1.45, .06, .008), mate('#8fb89e'), (5.26, D - .095, .2 + k * .18), b=.001)
        for s, c in ((-.37, CIRUELA), (.37, ROJO)):
            caja((.52, .08, 1.02), esmalte(c), (5.26 + s, 2.3, .02), b=.03, base=True)
            caja((.62, .06, 1.12), esmalte(CREMA), (5.26 + s, 2.34, .02), b=.02, base=True)
        caja((1.1, .36, .07), esmalte(CREMA), (5.3, .95, .40), b=.03, base=True)
        caja((1.0, .26, .4), esmalte('#b9d8c4'), (5.3, 1.0, 0), b=.03, base=True)
        for x in (5.02, 5.56):
            bola(.12, mat('#ffffff', rug=.1, capa=1), (x, .92, .475), (1, .8, .35), n=18)
            tubo([(x, 1.06, .46), (x, 1.06, .62), (x, .95, .62)], .018, acero(), suave=False)
        # --- sala club
        with grupo((4.15, 0, 1.79)):
            for x in (-1.1, .9):
                caja((.95, .42, .20), esmalte(ROJO, rug=.5), (x, 1.5, .08), b=.07, base=True)
                caja((.95, .16, .36), esmalte(ROJO, rug=.5), (x, 1.72, .18), b=.07, base=True)
                for s in (-1, 1):
                    caja((.14, .42, .30), esmalte('#c23a18', rug=.5), (x + s * .46, 1.5, .08), b=.06, base=True)
            cil(.26, .04, mate('#d9a066', rug=.3), (-.1, 1.1, .28), b=.015)
            cil(.03, .28, laton(), (-.1, 1.1, 0), b=.01, base=True, n=16)
            planta(1.6, 2.2, 0, .55); planta(-1.6, 2.5, 0, .6)
            tubo([(.0, 2.5, 0), (.0, 2.5, .95)], .02, laton(), suave=False)
            torno([(.10, 1.1), (.20, .88), (.19, .88), (.09, 1.1)], luminoso('#ffe0a0', 2.2), (0, 2.5, 0), n=28)
            for i in range(3):
                caja((.72, .05, .7), luminoso('#ffdf9e', .8), (-1.1 + i * 1.1, D - .08, .48), b=.02, base=True)
                caja((.80, .04, .78), esmalte(CREMA), (-1.1 + i * 1.1, D - .06, .44), b=.02, base=True)
                caja((.03, .07, .7), esmalte(CREMA), (-1.1 + i * 1.1, D - .09, .48), b=.005, base=True)
        persona(3.1, 1.36, 1.87, r, CIRUELA, h=.5, maleta=False)
        persona(5.15, .8, 1.79, r, OCRE, maleta=False)
        # --- vestíbulo: bancos, gente
        for x, y in ((-1.2, 1.75), (-.2, 1.75)):
            caja((.85, .26, .07), mate('#c27a3e', rug=.35), (x, y, .22), b=.03, base=True)
            caja((.85, .06, .24), mate('#c27a3e', rug=.35), (x, y + .13, .30), b=.03, base=True)
            for s in (-.3, .3):
                caja((.05, .22, .22), acero(), (x + s, y, 0), b=.01, base=True)
        for x, y, q in ((-1.55, .7, None), (-.9, 1.1, True), (-.35, .6, True), (.1, 1.25, None), (-1.2, 1.72, False), (-.1, 1.72, False), (2.0, 2.1, True), (.9, 2.2, None), (-.7, 2.3, None)):
            persona(x, y, .02 if y != 1.72 else .1, r, maleta=q, giro=r.uniform(-40, 40))
        planta(-1.75, 2.75, .02, .6); planta(1.95, 2.8, .02, .6)
        with grupo((.33, .42, .02)):
            caja((.3, .2, .2), esmalte(OCRE), (0, 0, .06), b=.03, base=True)
            tubo([(.1, 0, .1), (.14, 0, .62)], .014, mate('#c27a3e'), suave=False)
        # --- ascensor de cristal
        v = vidrio('#e6f2ee', .03)
        with grupo((-2.5, .52, -1.83)):
            for sx in (-1, 1):
                for sy in (-1, 1):
                    caja((.05, .05, 3.55), esmalte(ROJO), (sx * .42, sy * .42, 0), b=.01, base=True)
            for z in (0, 1.80, 3.5):
                for s in (-1, 1):
                    caja((.88, .05, .06), esmalte(ROJO), (0, s * .42, z), b=.01, base=True)
                    caja((.05, .88, .06), esmalte(ROJO), (s * .42, 0, z), b=.01, base=True)
            for s in (-1, 1):
                caja((.02, .8, 3.4), v, (s * .42, 0, .05), b=.002, base=True)
            caja((.8, .02, 3.4), v, (0, -.42, .05), b=.002, base=True)
            caja((.74, .74, .06), esmalte('#e8dcc8'), (0, 0, .75), b=.01, base=True)
            caja((.74, .74, .05), luminoso('#fff0c8', 1.6), (0, 0, 1.72), b=.01, base=True)
            caja((.74, .03, .95), mat('#f3dfb4', rug=.2), (0, .36, .78), b=.01, base=True)
            for x in (-.12, .12):
                tubo([(x, .1, 1.8), (x, .1, 3.45)], .012, goma(), suave=False)
        persona(-2.5, .55, -1.02, r, '#8c2f5c')
        # --- escalera mecánica: baja de la planta baja al andén
        n, x0, x1, z0, z1 = 15, 2.15, .55, 0., -1.82
        for s in (.12, .95):
            placa([(x0 + .2, -.06), (x0 - .02, -.06), (x1 - .1, z1 + .02), (x1 - .3, z1 + .02), (x1 - .3, z1 + .34), (x1 + .02, z1 + .34), (x0 - .1, .34), (x0 + .2, .34)], .05, esmalte(CIRUELA), (0, s, 0), b=.015, r=.05)
            tubo([(x0 + .22, s, .36), (x0 - .1, s, .36), (x1 + .0, s, z1 + .36), (x1 - .32, s, z1 + .36)], .035, esmalte(ROJO), suave=False)
        for i in range(n):
            t = (i + .5) / n
            caja((.13, .78, .14), acero(), (x0 + (x1 - x0) * t, .53, z0 - .12 + (z1 - z0) * t), b=.01)
        for i in (3, 7, 11):
            t = (i + .5) / n
            persona(x0 + (x1 - x0) * t, .5, z0 - .05 + (z1 - z0) * t, r, maleta=i == 7)
        # --- andén y tren
        caja((11.9, 1.5, .36), mate('#dcc6a2', grano=.25, escala=20, tinte2='#cdb089'), (0, .78, -1.84), b=.03, base=True)
        caja((11.9, .14, .02), esmalte(OCRE), (0, 1.36, -1.475), b=.004, base=True)
        caja((11.9, .06, .10), esmalte(CREMA), (0, 1.53, -1.56), b=.01, base=True)
        for s in (1.95, 2.55):
            caja((11.9, .06, .06), acero('#a89a94'), (0, s, -1.76), b=.01, base=True)
        for i in range(30):
            caja((.14, .95, .06), mate('#7a4a30'), (-5.8 + i * .4, 2.25, -1.83), b=.01, base=True)
        with grupo((5.5, 2.27, -1.74), (0, 0, 90), (.78, 1, .90)):
            I.morro_av(7.3, panto=False)
        for i in range(8):
            caja((.34, .03, .26), negro(), (3.2 - i * .62, 1.745, -1.0), b=.05)
        for x in (-4.9, -3.4, 3.1, 4.9):
            caja((.16, .16, 1.34), esmalte(ROJO), (x, .5, -1.48), b=.03, base=True)
            caja((.26, .26, .08), esmalte(CIRUELA), (x, .5, -1.48), b=.02, base=True)
            caja((.5, .2, .07), esmalte(ROJO), (x, .5, -.24), b=.02, base=True)
        for x in (-4.1, 4.0):
            caja((.8, .06, .30), esmalte(CIRUELA), (x, .8, -.62), b=.03, base=True)
            caja((.5, .02, .09), luminoso('#fff3da', 1.5), (x - .08, .765, -.47), b=.01)
            caja((.1, .02, .12), luminoso('#ffc04a', 2), (x + .3, .765, -.47), b=.01)
            for s in (-.3, .3):
                tubo([(x + s, .8, -.34), (x + s, .8, -.15)], .012, acero(), suave=False)
        for x in (-4.15, 5.5, -1.1):
            caja((.8, .24, .06), mate('#c27a3e', rug=.35), (x, .9, -1.27), b=.02, base=True)
            for s in (-.28, .28):
                caja((.05, .2, .2), acero(), (x + s, .9, -1.47), b=.01, base=True)
        for x, y in ((-5.5, .7), (-4.5, 1.15), (-3.1, 1.1), (-1.6, .6), (-.5, 1.05), (.1, .5), (2.7, 1.1), (3.5, .7), (4.4, 1.15), (5.3, .5)):
            persona(x, y, -1.47, r, giro=r.uniform(-50, 50))
        for x in np.linspace(-5.2, 5.2, 7):          # luces del andén
            caja((.7, .12, .04), luminoso('#fff0cc', 2.6), (x, 1.5, -.19), b=.015)
        for x in (-5.4, -4.5, -3.2):
            caja((.55, .12, .04), luminoso('#fff0cc', 2.6), (x, 1.2, 1.68), b=.015)
        for x in (3.0, 3.9, 5.25):
            caja((.55, .12, .04), luminoso('#fff0cc', 2.6), (x, 1.0, 1.58), b=.015)
        # --- calle: coches, bicis, parada
        for i in range(4):
            caja((.03, 1.15, .012), esmalte(CREMA), (-9.0 + i * .98, .25, .02), b=.002, base=True)
        coche(-8.5, .25, .02, ROJO, 90); coche(-7.52, .25, .02, OCRE, 90)
        with grupo((-7.55, 2.3, .02)):
            caja((2.2, .55, .62), esmalte(CIRUELA, rug=.2, capa=.9), (0, 0, .12), b=.10, base=True)
            caja((2.22, .57, .09), esmalte(ROJO), (0, 0, .30), b=.03, base=True)
            caja((1.9, .57, .24), cristal(), (-.06, 0, .44), b=.05, base=True)
            caja((1.5, .1, .1), luminoso('#ffc04a', 1.6), (0, -.25, .70), b=.02)
            for a in (-.7, .7):
                cil(.14, .08, goma(), (a, -.26, .14), (90, 0, 0), .02, n=28); cil(.07, .09, acero(), (a, -.26, .14), (90, 0, 0), .01, n=20)
        for i in range(3):
            with grupo((-6.72, .2 + i * .36, .02), (0, 0, 8)):
                for a in (-.19, .19):
                    aro(.13, .014, goma(), (a, 0, .14), (90, 0, 0), n=28, k=8)
                c = esmalte([ROJO, OCRE, '#1b7a4b'][i])
                for a, b in (((-.19, .14), (-.06, .32)), ((-.06, .32), (.14, .32)), ((.14, .32), (.02, .14)), ((.02, .14), (-.19, .14)), ((.02, .14), (-.08, .36)), ((.19, .14), (.13, .40))):
                    tubo([(a[0], 0, a[1]), (b[0], 0, b[1])], .014, c, suave=False)
        arbol(-9.0, 3.1, .0, 1.1); arbol(-6.45, 2.9, 0, 1.0)
        # --- plaza con torre del reloj
        with grupo((7.6, 1.5, .02)):
            caja((1.02, 1.02, .22), esmalte('#e3c79c'), b=.04, base=True)
            caja((.84, .84, 2.9), mate('#c4603c', grano=.5, escala=40, tinte2='#a84a2c', relieve=.3), (0, 0, .2), b=.03, base=True)
            for s in (-1, 1):
                caja((.12, .88, 2.9), esmalte(CREMA), (s * .38, 0, .2), b=.02, base=True)
            for z in (.95, 1.75, 2.45):
                caja((.96, .96, .09), esmalte(CREMA), (0, 0, z), b=.02, base=True)
            for z in (.45, 1.2, 1.98):
                placa(I.arco_2d(.26, .42), .1, luminoso('#ffcf7a', .9), (0, -.42, z), b=.02, r=.01)
            caja((1.06, 1.06, .95), esmalte(CREMA), (0, 0, 3.05), b=.04, base=True)
            with grupo((0, -.56, 3.54)):
                I.esfera_reloj(.36, hora=10, minuto=9)
            torno([(.80, 4.0), (.82, 4.08), (.46, 4.5), (.16, 4.95), (.03, 5.2)], esmalte(CIRUELA, rug=.3), rot=(0, 0, 45), n=4)
            bola(.07, laton(), (0, 0, 5.22), n=16)
        arbol(8.7, 2.9, 0, 1.15); arbol(6.6, 2.95, 0, .95)
        for x, y in ((6.7, .6), (8.55, .7)):
            persona(x, y, .02, r)
        caja((.8, .25, .06), mate('#c27a3e', rug=.35), (8.5, .2, .2), b=.02, base=True)
        for s in (-.28, .28):
            caja((.05, .2, .2), goma(), (8.5 + s, .2, .02), b=.01, base=True)
        # anclas de cada zona: esquinas del recuadro en el plano del corte
        for k, (a, b, z0, z1, y) in dict(calle=(-9.2, -6.2, -.1, 1.25, .3), control=(-6.0, -4.0, 0, 1.7, .3), tornos=(-3.9, -2.05, 0, 1.7, .6), vestibulo=(-1.95, 2.2, 0, 1.15, .3),
                                         pantallas=(-1.3, 1.55, 1.15, 2.35, 2.4), tiendas=(2.35, 4.42, 0, 1.6, .5), club=(2.35, 6.0, 1.78, 3.35, .5), aseos=(4.55, 6.0, 0, 1.6, .5),
                                         anden=(-6, 6, -1.85, -.16, .4), acceso=(.2, 2.3, -1.85, .35, .1), ascensor=(-3.0, -2.0, -1.85, .3, .1), fachada=(6.9, 8.4, .0, 5.2, 1.), cubierta=(-6, -2.0, 1.9, 2.75, .5), clima=(2.35, 6, 3.55, 4.2, 1.1)).items():
            ZONAS[k] = [tuple(T._pila[-1] @ Vector(q)) for q in ((a, y, z0), (b, y, z0), (b, y, z1), (a, y, z1))]
    e = bpy.context.scene
    camara('frente', pic=17, ancho=2.80, centro=(0, .1, .165))
    for o in list(e.objects):
        if o.type == 'LIGHT':
            bpy.data.objects.remove(o)
    luz_area((-3.0, -2.6, 3.6), (0, 0, 0), (2.2, 2.2), 140, (1, .97, .93))
    luz_area((2.4, -3.8, 1.2), (0, 0, 0), (4, 4), 190, (1, .99, .97))
    luz_area((1.6, 2.4, 3.0), (0, 0, .2), (2, 2.4), 70, (1, 1, 1))


# =================================================================
def revela(png, sal, W, H, calidad=88):
    from PIL import Image
    im = np.asarray(Image.open(png).convert('RGBA')).astype(np.float32) / 255
    rgb, a = im[..., :3].copy(), im[..., 3].copy()
    es = np.clip(1 - rgb.max(-1) / .02, 0, 1) * (a < .985)
    a = a * (1 - es) + .6 * a * es
    rgb += es[..., None] * np.array([.13, .02, .10], np.float32)
    Q = np.dstack([rgb * a[..., None], a])
    Q = np.dstack([np.asarray(Image.fromarray(np.ascontiguousarray(Q[..., i].astype(np.float32))).resize((W, H), Image.LANCZOS)) for i in range(4)])
    a = np.clip(Q[..., 3], 0, 1)
    rgb = np.clip(Q[..., :3] / np.maximum(a, 1e-4)[..., None], 0, 1)
    a[a < .01] = 0
    rgb[a == 0] = 0
    Image.fromarray((np.dstack([rgb, a]) * 255 + .5).astype(np.uint8), 'RGBA').save(sal, quality=calidad, method=6, alpha_quality=88)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('nombres', nargs='*')
    ap.add_argument('--destino', default=os.path.join(RAIZ, 'dist/red/media/estaciones-ui'))
    ap.add_argument('--temporal', default=os.environ.get('TMPDIR', '/tmp'))
    ap.add_argument('--hilos', type=int, default=2)
    ap.add_argument('--muestras', type=int, default=64)
    ap.add_argument('--escala', type=float, default=1)
    a = ap.parse_args()
    os.makedirs(a.destino, exist_ok=True)
    for n in a.nombres or list(P):
        f, k = P[n]
        while I.memoria() < 2.5:
            time.sleep(8)
        t = time.time()
        W, H = int(k['W'] * a.escala), int(k['H'] * a.escala)
        e = limpiar(a.muestras, 64, a.hilos)
        e.render.resolution_x, e.render.resolution_y = W, H
        try:
            f()
            png = os.path.join(a.temporal, 'estaciones-ui-%s-%d.png' % (n, os.getpid()))
            e.render.filepath = png
            if n == 'corte':
                from bpy_extras.object_utils import world_to_camera_view
                bpy.context.view_layer.update()
                Z = {}
                for z, Q in ZONAS.items():
                    c = np.array([world_to_camera_view(e, e.camera, Vector(q))[:2] for q in Q])
                    x0, y0, x1, y1 = c[:, 0].min(), 1 - c[:, 1].max(), c[:, 0].max(), 1 - c[:, 1].min()
                    Z[z] = [round(float(v) * 100, 1) for v in (x0, y0, x1 - x0, y1 - y0)]
                print('ZONAS', json.dumps(Z))
            bpy.ops.render.render(write_still=True)
            revela(png, os.path.join(a.destino, n + '.webp'), W, H)
            os.remove(png)
            print('PIEZA %s %.0f s %.0f KB' % (n, time.time() - t, os.path.getsize(os.path.join(a.destino, n + '.webp')) / 1024), flush=True)
        except Exception:
            import traceback
            traceback.print_exc()


if __name__ == '__main__':
    main()
