#!/usr/bin/env python3
"""Maquetas de coleccionista para los menús: acabado realista, 512 × 512 con transparencia.

Los trenes son las mallas de dist/complementos/trenes con su librea de 2027; la estación,
el modelo 60000 de tools/estaciones3d. El resto se modela aquí.

  python3 tools/iconos3d/maquetas.py [tren-av …] [--borrador] [--hilos 2] [--destino carpeta]
"""
import argparse
import io
import math
import os
import sys
import time

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import numpy as np  # noqa: E402
import taller_iconos as T  # noqa: E402
from taller_iconos import *  # noqa: E402,F403

RAIZ = os.path.abspath(os.path.join(AQUI, '..', '..'))
TRENES = os.path.join(RAIZ, 'dist/complementos/trenes/modelos')
TMP = os.environ.get('TMPDIR', '/tmp')
OBJ, AJUSTE = {}, {}


def objeto(nombre, **plano):
    def f(g):
        OBJ[nombre] = (g, plano)
        return g
    return f


# ------------------------------------------------------------ materiales de verdad
def real(color, rug=.4, metal=0., capa=0., bump=0., escala=40., detalle=6., grano=0., tinte2=None, estira=None, ior=1.5, capa_rug=.05):
    clave = ('real', color, rug, metal, capa, bump, escala, detalle, grano, tinte2, estira, capa_rug)
    if clave in T._mats:
        return T._mats[clave]
    m = bpy.data.materials.new('r')
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    c = (*lineal(color), 1)
    p.inputs['Base Color'].default_value = c
    p.inputs['Roughness'].default_value, p.inputs['Metallic'].default_value = rug, metal
    p.inputs['Coat Weight'].default_value, p.inputs['Coat Roughness'].default_value = capa, capa_rug
    if bump or grano:
        tc, mp, n = (nt.nodes.new('ShaderNode' + k) for k in ('TexCoord', 'Mapping', 'TexNoise'))
        nt.links.new(tc.outputs['Object'], mp.inputs[0])
        nt.links.new(mp.outputs[0], n.inputs['Vector'])
        mp.inputs['Scale'].default_value = estira or (1, 1, 1)
        n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = escala, detalle
        if grano:
            r, x = nt.nodes.new('ShaderNodeValToRGB'), nt.nodes.new('ShaderNodeMixRGB')
            r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = .36, .66
            nt.links.new(n.outputs[0], r.inputs[0])
            a = nt.nodes.new('ShaderNodeMath')
            a.operation, a.inputs[1].default_value = 'MULTIPLY', grano
            nt.links.new(r.outputs[0], a.inputs[0])
            nt.links.new(a.outputs[0], x.inputs[0])
            x.inputs[1].default_value, x.inputs[2].default_value = c, (*lineal(tinte2 or luz(color, .6)), 1)
            nt.links.new(x.outputs[0], p.inputs['Base Color'])
        if bump:
            b = nt.nodes.new('ShaderNodeBump')
            b.inputs['Strength'].default_value = bump
            b.inputs['Distance'].default_value = .01
            nt.links.new(n.outputs[0], b.inputs['Height'])
            nt.links.new(b.outputs[0], p.inputs['Normal'])
    T._mats[clave] = m
    return m


def con_imagen(png, rug=.5, metal=0., capa=0., relieve=0., alfa=False, color=None):
    """Material con una imagen sobre las UV. Con alfa, sirve de calca."""
    m = bpy.data.materials.new('i')
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(png)
    t.extension = 'EXTEND'
    nt.links.new(t.outputs[0], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value, p.inputs['Metallic'].default_value = rug, metal
    p.inputs['Coat Weight'].default_value = capa
    if alfa:
        nt.links.new(t.outputs[1], p.inputs['Alpha'])
    return m


madera = lambda: real('#4a2114', .32, capa=.55, bump=.12, escala=5, grano=.75, tinte2='#2a0f0a', estira=(1.2, 14, 14), capa_rug=.12)
laca = lambda: real('#170a14', .22, capa=1.)
bronce = lambda: real('#c9964a', .26, 1., bump=.04, escala=90)
cromo = lambda: real('#d8d9dc', .09, 1.)


# ------------------------------------------------------------ rótulos
def letra(nombre='outfit-700-normal'):
    return os.path.join(RAIZ, 'tools/trenes3d/libreas/tipos', nombre + '.ttf')


def panel_ttf(peso=600):
    """La letra de las pantallas (Host Grotesk variable) en el peso pedido."""
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont
    r = os.path.join(TMP, 'panel-%d.ttf' % peso)
    if not os.path.exists(r):
        f = TTFont(os.path.join(RAIZ, 'dist/red/fonts/panel.woff2'))
        f.flavor = None
        f = instantiateVariableFont(f, {'wght': peso})
        f.save(r)
    return r


def raster(svg, alto):
    import cairosvg
    from PIL import Image
    return Image.open(io.BytesIO(cairosvg.svg2png(svg.encode(), output_height=alto))).convert('RGBA')


def marca_producto(nombre, alto, color):
    sys.path.insert(0, os.path.join(RAIZ, 'tools/trenes3d'))
    from libreas import rotulos
    return raster(rotulos.svg(rotulos.producto(nombre), color), alto)


def ten_fe(alto, color):
    s = open(os.path.join(RAIZ, 'dist/red/media/tenfe-2027.svg'), encoding='utf8').read()
    return raster(s.replace('#5b064b', color), alto)


def galleta(alto, color):
    s = open(os.path.join(RAIZ, 'dist/red/media/galleta.svg'), encoding='utf8').read()
    return raster(s.replace('#5b064b', color), alto)


def admin_emblema():
    sys.path.insert(0, os.path.join(RAIZ, 'tools/estaciones3d'))
    from parodia import emblema
    return emblema()


def plancha(w, h, m, loc, rot, curva=None, nu=1):
    """Rectángulo con UV, de pie mirando a -Y."""
    V, F, U = [], [], []
    for i in range(nu + 1):
        u = i / nu
        for v in (0, 1):
            x, y = (u - .5) * w, curva(u) if curva else 0
            V.append((x, y, (v - .5) * h))
            U.append((u, v))
    for i in range(nu):
        F.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
    o = malla(V, F, m, loc, rot)
    uv = o.data.uv_layers.new(name='uv')
    for p in o.data.polygons:
        for li in p.loop_indices:
            uv.data[li].uv = U[o.data.loops[li].vertex_index]
    return o


# ------------------------------------------------------------ plató realista
def plato(az, picado, focal=70, ocupa=.9, exp=0., clave=1., suelo=True, vista='AgX'):
    """Cámara a `az` grados de +Y; encuadra y coloca luces a la medida del objeto."""
    e = bpy.context.scene
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    N = []
    for o in T._objs:
        if o.type != 'MESH' or o.get('fuera'):
            continue
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        co = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get('co', co)
        M = np.array(o.matrix_world)
        N.append(co.reshape(-1, 3)[::max(1, len(co) // 3 // 4000)] @ M[:3, :3].T + M[:3, 3])
        ev.to_mesh_clear()
    P = np.concatenate(N)
    lo, hi = P.min(0), P.max(0)
    C = (lo + hi) / 2
    a, p = math.radians(az), math.radians(picado)
    d = np.array([math.sin(a) * math.cos(p), math.cos(a) * math.cos(p), math.sin(p)])
    der = np.cross(-d, [0, 0, 1.])
    der /= np.linalg.norm(der)
    arr = np.cross(der, -d)
    tg = 18 / focal
    D = np.ptp(P, axis=0).max() * 3
    for _ in range(40):
        q = P - (C + d * D)
        z = -(q @ d)
        x, y = q @ der / z / tg, q @ arr / z / tg
        k = max(np.ptp(x), np.ptp(y)) / (2 * ocupa)
        D *= k ** .8
    cam = e.camera
    cam.location = C + d * D
    cam.rotation_euler = Vector(-d).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens, cam.data.clip_start, cam.data.clip_end = focal, D / 200, D * 20
    cam.data.shift_x, cam.data.shift_y = (x.max() + x.min()) / 4, (y.max() + y.min()) / 4
    for o in list(e.collection.objects):
        if o.type == 'LIGHT':
            bpy.data.objects.remove(o)
    R = np.linalg.norm(hi - lo) / 2
    h = np.array([d[0], d[1], 0]) / math.hypot(d[0], d[1])

    def area(x, y, z, sx, sy, w, color):
        pos = C + R * (der * x - h * y + np.array([0, 0, z]))
        T._area(e, 'l', pos, C, (sx * R, sy * R), w * R * R, color)
    area(-2.4, -2.0, 2.6, 2.4, 2.4, 62 * clave, (1, .965, .92))
    area(2.8, -2.4, .9, 2.6, 2.2, 13 * clave, (.96, .97, 1))
    area(2.2, 2.4, 2.0, 1.0, 3.0, 62 * clave, (.90, .95, 1))
    area(-2.6, 2.0, 1.0, .8, 2.6, 26 * clave, (1, .97, .95))
    e.view_settings.view_transform = vista
    e.view_settings.look = 'AgX - Medium High Contrast' if vista == 'AgX' else 'None'
    e.view_settings.exposure = exp
    r = e.world.node_tree.nodes['Color Ramp'].color_ramp
    for el, c in zip(r.elements, (.10, .14, .50, .55, .95)):
        el.color = (c, c, c * 1.03, 1)
    if suelo:
        z = lo[2] - 1e-4 * R
        me = bpy.data.meshes.new('suelo')
        g = 12 * R
        me.from_pydata([(C[0] - g, C[1] - g, z), (C[0] + g, C[1] - g, z), (C[0] + g, C[1] + g, z), (C[0] - g, C[1] + g, z)], [], [(0, 1, 2, 3)])
        o = bpy.data.objects.new('suelo', me)
        e.collection.objects.link(o)
        o.is_shadow_catcher = True
        o.visible_glossy = o.visible_diffuse = False


# ------------------------------------------------------------ trenes
def tren(modelo, librea, coches, vehiculo=None, nivel='cerca', carga=1.):
    sys.path.insert(0, os.path.join(RAIZ, 'tools/trenes3d'))
    import ver
    E = ver.Estudio.__new__(ver.Estudio)
    E.bpy, E.e, E.noche, E.mats, E.extremo = bpy, bpy.context.scene, False, {}, 'D'
    E.coleccion = E.e.collection
    antes = set(bpy.data.objects)
    ver.cargar(E, modelo, nivel, os.path.join(TRENES, modelo, 'libreas', librea + '.webp'), coches, vehiculo, carga=carga)
    import json
    f = json.load(open(os.path.join(TRENES, modelo, 'ficha.json'), encoding='utf8'))
    nuevos = [o for o in bpy.data.objects if o not in antes]
    for o in nuevos:
        if o.type == 'CAMERA':
            bpy.data.objects.remove(o)
        else:
            T._objs.append(o)
    L = {v['id']: v['largo'] for v in f['vehiculos']}
    return f, sum(L[c['vehiculo']] + .5 for c in f['formacion'][:coches])


def letrero_png(lineas, w, h, fondo, tinta, nombre, logo=None):
    from PIL import Image, ImageDraw, ImageFont
    im = Image.new('RGB', (w, h), fondo)
    g = ImageDraw.Draw(im)
    g.rectangle([10, 10, w - 11, h - 11], outline=tinta, width=3)
    x = 40
    if logo is not None:
        im.paste(logo, (x, (h - logo.height) // 2), logo)
        x += logo.width + 46
    for txt, px, y in lineas:
        g.text((x, y), txt, font=ImageFont.truetype(letra('barlow-condensed-700-normal'), px), fill=tinta, anchor='lm')
    r = os.path.join(TMP, nombre)
    im.save(r)
    return r


def peana(largo, rotulo, galga=1.435, ancho=4.6):
    """Base lacada con balasto, vía y chapa de latón grabada, a escala del tren (metros)."""
    y0, y1 = 1.0, -largo - .5
    L, c = y0 - y1, (y0 + y1) / 2
    caja((ancho, L, .62), laca(), (0, c, -1.06), b=.09, seg=5)
    caja((ancho + .28, L + .28, .24), madera(), (0, c, -1.46), b=.07, seg=5)
    b = real('#8b8178', .9, grano=.6, tinte2='#5d554f', escala=3)
    V = ancho * .72
    caja((V, L - .5, .34), b, (0, c, -.62), b=.12)
    piedras(int(L * 420), lambda u, v: ((u - .5) * V * .99, c + (v - .5) * (L - .55), -.435 + .03 * math.sin(u * 99 + v * 700)), (.055, .10), real('#9a9087', .9, grano=.7, tinte2='#675e57', escala=2), semilla=3)
    n = int((L - .6) / .62)
    for i in range(n):
        caja((2.6, .27, .2), real('#b5aea2', .8, bump=.2, escala=20), (0, c + (i - (n - 1) / 2) * .62, -.36), b=.03, seg=2)
    for s in (-1, 1):
        x = s * (galga + .072) / 2
        caja((.15, L - .5, .03), real('#6b4535', .7), (x, c, -.245), b=.008, seg=2)
        caja((.025, L - .5, .12), real('#6b4535', .7), (x, c, -.18), b=.004, seg=2)
        caja((.072, L - .5, .05), real('#c6c6c8', .22, 1.), (x, c, -.03), b=.012, seg=3)
    # chapa de latón al frente y en los dos costados
    png = letrero_png(rotulo, 700, 200, '#e0b56a', '#2c1426', 'chapa-%d.png' % os.getpid(), galleta(140, '#2c1426'))
    m = con_imagen(png, .42, .45)
    caja((2.76, .03, .80), bronce(), (0, y0 + .01, -1.06), b=.012)
    plancha(2.66, .76, m, (0, y0 + .03, -1.06), (0, 0, 180))


def piedras(*a, **k):
    from iconos import piedras as f
    o = f(*a, **k)
    o.modifiers.clear()              # a esta escala el canto vivo de la piedra es lo suyo, y pesa poco
    return o


@objeto('tren-av', az=-20, picado=12, focal=48, exp=.65)
def _():
    f, L = tren('s112', 'ave-nueva', 1)
    peana(L, [('SERIE 112', 96, 68), ('Alta velocidad', 54, 140)])


@objeto('tren-cercanias', az=-21, picado=12, focal=48, exp=.4)
def _():
    f, L = tren('r465', 'cercanias-nueva', 1)
    peana(L, [('SERIE 465', 96, 68), ('Cercanías', 54, 140)], 1.668)


@objeto('tren-carga', az=-19, picado=13, focal=42, exp=.45)
def _():
    f, L = tren('s253', 'mercancias-nueva', 2)
    peana(L, [('SERIE 253', 96, 68), ('Mercancías', 54, 140)], 1.668)


# ------------------------------------------------------------ estación
@objeto('estacion', az=36, picado=15, focal=58, exp=.75)
def _():
    """Madrid Puerta de Atocha: el frente de la nave histórica del modelo 60000, cortado y sobre peana."""
    import bmesh
    sys.path.insert(0, os.path.join(RAIZ, 'tools/estaciones3d'))
    import taller_est as t
    antes = set(bpy.data.objects)
    t.cargar('60000')
    bpy.context.view_layer.update()
    # la fachada está girada 11,9 grados en el plano: se endereza para que asiente a escuadra
    centro = Vector((28., 358.6, 0))
    G = Matrix.Translation(centro) @ Matrix.Rotation(math.radians(11.9), 4, 'Z') @ Matrix.Translation(-centro)
    corte, frente = 304., 358.6
    piezas = [o for o in bpy.data.objects if o not in antes]
    mundo = {o: G @ o.matrix_world.copy() for o in piezas}
    for o in piezas:
        if o.type != 'MESH' or not len(o.data.vertices):
            bpy.data.objects.remove(o)
            continue
        M = mundo[o]
        co = np.empty(len(o.data.vertices) * 3, np.float32)
        o.data.vertices.foreach_get('co', co)
        A = np.array(M)
        co = co.reshape(-1, 3) @ A[:3, :3].T + A[:3, 3]
        lo, hi = co.min(0), co.max(0)
        m = (lo + hi) / 2
        if not (hi[1] > corte + .5 and hi[1] < frente + 3.2 and lo[0] > -16 and hi[0] < 76 and lo[2] > -3 and hi[2] > .75 and np.ptp(co[:, 1]) < 190):
            bpy.data.objects.remove(o)
            continue
        o.parent = None
        o.matrix_world = M
        if lo[1] < corte:
            me = o.data.copy()
            b = bmesh.new()
            b.from_mesh(me)
            i = M.inverted()
            n = (M.to_3x3().transposed() @ Vector((0, -1, 0)))
            bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=i @ Vector((0, corte, 0)), plane_no=n, clear_outer=True)
            b.to_mesh(me)
            b.free()
            o.data = me
        T._objs.append(o)
    limpiar(vaciar=False, **AJUSTE)
    bpy.context.view_layer.update()
    c = np.array([o.matrix_world @ Vector(v) for o in T._objs for v in o.bound_box if len(o.data.vertices)])
    c = c[(c[:, 1] > corte - .5) & (c[:, 2] > -3)]
    lo, hi = c.min(0), c.max(0)
    print('edificio', lo.round(1), hi.round(1))
    x, w, y, l = (lo[0] + hi[0]) / 2, np.ptp(c[:, 0]), (corte + hi[1]) / 2, hi[1] - corte
    z = max(lo[2], -1.)
    g = 4.5
    caja((w + 2 * g, l + 2 * g, .9), real('#b9b2a6', .85, grano=.25, escala=.8, bump=.1), (x, y, z - .35), b=.15)
    caja((w + 2 * g + 1, l + 2 * g + 1, 4.2), laca(), (x, y, z - 2.9), b=.5, seg=5)
    caja((w + 2 * g + 3, l + 2 * g + 3, 1.6), madera(), (x, y, z - 5.6), b=.4, seg=5)
    caja((w - .5, .4, 12), real('#3b3436', .8), (x, corte + .3, z + 6), b=0)
    png = letrero_png([('MADRID PUERTA DE ATOCHA', 150, 104)], 2000, 200, '#e0b56a', '#2c1426', 'chapa-%d.png' % os.getpid(), galleta(140, '#2c1426'))
    yy = y + l / 2 + g + .5
    caja((34, .2, 3.7), bronce(), (x, yy, z - 2.9), b=.06)
    plancha(33.2, 3.3, con_imagen(png, .42, .45), (x, yy + .14, z - 2.9), (0, 0, 180))


# ------------------------------------------------------------ rótulos en relieve
def contornos(d=None, texto=None, ttf=None, alto=1., volteo=True):
    """Polígonos de un trazado SVG o de un texto, escalados a `alto` y centrados en el origen."""
    from pathops import Path
    p = Path()
    if d:
        from fontTools.svgLib.path import parse_path
        for q in ([d] if isinstance(d, str) else d):
            parse_path(q, p.getPen())
    else:
        from fontTools.ttLib import TTFont
        from fontTools.pens.transformPen import TransformPen
        f = TTFont(ttf)
        gs, cm, x = f.getGlyphSet(), f.getBestCmap(), 0
        for ch in texto:
            n = cm.get(ord(ch), '.notdef')
            gs[n].draw(TransformPen(p.getPen(glyphSet=gs), (1, 0, 0, 1, x, 0)))
            x += gs[n].width
    p.simplify(fix_winding=True)
    C, act = [], []
    for v, pts in p.segments:
        if v == 'moveTo':
            act = [pts[0]]
        elif v == 'lineTo':
            act.append(pts[0])
        elif v in ('curveTo', 'qCurveTo'):
            P = list(pts)
            a = act[-1]
            tr = []
            if v == 'curveTo':
                tr = [(a, *P)]
            else:
                while len(P) > 2:
                    m = ((P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2)
                    tr.append((a, P[0], m))
                    a, P = m, P[1:]
                tr.append((a, *P))
            for q in tr:
                q = np.array(q, float)
                for u in np.linspace(0, 1, 9)[1:]:
                    b = q
                    while len(b) > 1:
                        b = b[:-1] * (1 - u) + b[1:] * u
                    act.append(tuple(b[0]))
        elif v == 'closePath' and len(act) > 2:
            if np.hypot(*np.subtract(act[0], act[-1])) < 1e-6:
                act.pop()
            C.append(act)
    A = np.concatenate([np.array(c) for c in C])
    lo, hi = A.min(0), A.max(0)
    k = alto / (hi[1] - lo[1])
    m = (lo + hi) / 2
    s = -1 if (d and volteo) else 1
    return [[((x - m[0]) * k, (y - m[1]) * k * s) for x, y in c] for c in C], (hi[0] - lo[0]) * k


def trazados(archivo):
    import re
    s = open(os.path.join(RAIZ, 'dist/red/media', archivo), encoding='utf8').read()
    return re.findall(r'\sd="([^"]+)"', s)


def relieve_texto(txt, alto, m, loc, g=.05, tipo='barlow-condensed-700-normal', rot=(0, 0, 0), maximo=None):
    c, w = contornos(texto=txt, ttf=letra(tipo), alto=alto)
    k = min(1, maximo / w) if maximo else 1
    placa([[(x * k, y * k) for x, y in q] for q in c], g, m, loc, rot, b=g * .18, r=0, seg=2)
    return w * k


@objeto('placa', az=196, picado=9, focal=75, exp=.45)
def _():
    with grupo(rot=(-7, 0, 0)):
        br, es = real('#d3a256', .27, 1., bump=.05, escala=60), real('#4b0640', .35, capa=.6, bump=.06, escala=60)
        # chapa de costado del tren, con cordón de remaches
        placa(rect(2.72, 2.02), .12, real('#00244b', .28, capa=.8), (0, .14, 0), b=.03, r=.10)
        placa(rect(2.36, 1.66), .10, br, (0, .04, 0), b=.03, r=.16, seg=5)
        placa([rect(2.30, 1.60), rect(2.14, 1.44)], .10, br, (0, -.03, 0), b=.022, r=.13, seg=4)
        placa(rect(2.15, 1.45), .05, es, (0, -.015, 0), b=.004, r=.12)
        y = -.055
        c, w = contornos(trazados('galleta.svg')[0], alto=.40)
        placa(c, .05, br, (-.70, y, .40), b=.009, r=0, seg=2)
        relieve_texto('ten fe', .34, br, (.18, y, .40), .05, 'outfit-700-normal')
        caja((1.86, .035, .022), br, (0, y, .125), b=.006)
        relieve_texto('SERIE 112', .27, br, (0, y, -.075), .05)
        relieve_texto('N.º 9-112-017-5', .15, br, (0, y, -.315), .04)
        relieve_texto('TALLER CENTRAL · 2027', .105, br, (0, y, -.525), .035)
        for sx in (-1, 1):
            for sz in (-1, 1):
                with grupo((sx * 1.22, -.0 + .06, sz * .87), (90, 0, 0)):
                    torno([(0, 0), (.075, 0), (.072, .02), (.045, .045), (0, .052)], cromo(), redondeo=.006)
                    caja((.10, .016, .02), real('#2b2b2e', .5, 1.), (0, 0, .048), (0, 0, 35 * sx + 20 * sz), b=.002)


# ------------------------------------------------------------ billete
def billete_png():
    import segno
    from PIL import Image, ImageDraw, ImageFont
    W, H = 2000, 860
    im = Image.new('RGB', (W, H), '#fbfaf6')
    g = ImageDraw.Draw(im)
    f = lambda px, t='figtree-500-normal': ImageFont.truetype(letra(t), px)
    b, n = lambda px: f(px, 'barlow-condensed-700-normal'), lambda px: f(px, 'outfit-700-normal')
    MO, MA, GR = '#5b064b', '#00244b', '#8d8289'
    g.rectangle([0, 0, W, 150], fill=MO)
    l = ten_fe(92, '#ffffff')
    im.paste(l, (60, 30), l)
    g.text((1420, 76), 'BILLETE', font=b(64), fill='#ffffff', anchor='rm')
    # placa de producto
    g.rounded_rectangle([60, 196, 372, 302], 14, fill=MA)
    a = marca_producto('AVE', 54, '#f0efec')
    im.paste(a, (216 - a.width // 2, 249 - a.height // 2), a)
    g.text((410, 249), '03103', font=b(76), fill=MA, anchor='lm')
    g.text((1420, 249), 'MAR 12 ENE 2027', font=b(68), fill=MA, anchor='rm')
    # trayecto
    g.text((60, 420), '09:00', font=n(112), fill=MO, anchor='lm')
    g.text((1420, 420), '11:30', font=n(112), fill=MO, anchor='rm')
    g.line([(470, 420), (1010, 420)], fill=MO, width=8)
    for x in (470, 1010):
        g.ellipse([x - 20, 400, x + 20, 440], fill='#fbfaf6', outline=MO, width=8)
    g.text((60, 520), 'Madrid', font=n(62), fill=MA, anchor='lm')
    g.text((60, 582), 'Puerta de Atocha', font=f(46), fill=MA, anchor='lm')
    g.text((1420, 520), 'Barcelona', font=n(62), fill=MA, anchor='rm')
    g.text((1420, 582), 'Sants', font=f(46), fill=MA, anchor='rm')
    g.line([(60, 648), (1420, 648)], fill='#d9d2cf', width=4)
    for x, k, v in ((60, 'COCHE', '5'), (330, 'PLAZA', '7A'), (640, 'CLASE', 'Básico'), (1050, 'TOTAL', '54,30 €')):
        g.text((x, 700), k, font=b(40), fill=GR, anchor='lm')
        g.text((x, 778), v, font=n(78), fill=MA, anchor='lm')
    # talón con QR
    for y in range(168, H, 34):
        g.ellipse([1484, y, 1498, y + 14], fill='#c9bfbd')
    q = io.BytesIO()
    segno.make('ten fe AVE 03103 MADRID-BARCELONA 2027-01-12 C5 7A', error='m', micro=False).save(q, kind='png', scale=12, border=0, dark='#1a0a18', light=None)
    q.seek(0)
    q = Image.open(q).convert('RGBA').resize((390, 390), Image.NEAREST)
    im.paste(q, (1554, 210), q)
    g.text((1749, 668), '03103 · C5 · 7A', font=b(56), fill=MA, anchor='mm')
    g.text((1749, 740), 'MAD – BCN', font=b(74), fill=MO, anchor='mm')
    g.text((1749, 806), '7K2QXM', font=f(40), fill=GR, anchor='mm')
    r = os.path.join(TMP, 'billete.png')
    im.save(r)
    return r


def funda_png():
    from PIL import Image
    im = Image.new('RGB', (2000, 920), '#5b064b')
    l = galleta(1150, '#6f1560')
    im.paste(l, (1120, -60), l)
    l = ten_fe(190, '#ffffff')
    im.paste(l, (120, 110), l)
    from PIL import ImageDraw
    ImageDraw.Draw(im).rectangle([0, 0, 1999, 919], outline='#f0e4dc', width=12)
    r = os.path.join(TMP, 'funda.png')
    im.save(r)
    return r


def hoja_papel(w, h, png, curva, muesca=None, g=.012):
    """Papel con cuerpo: la cara impresa y el canto blanco."""
    o = plancha(w, h, con_imagen(png, .5), (0, 0, 0), (0, 0, 0), curva, 40)
    o2 = plancha(w, h, real('#f4f1ea', .7), (0, g, 0), (0, 0, 0), curva, 40)
    d = o2.modifiers.new('g', 'SOLIDIFY')
    d.thickness, d.offset = g, 0


@objeto('billete', az=194, picado=8, focal=80, exp=1.0, vista='Standard')
def _():
    with grupo((.10, .22, .30), (0, 16, 0)):
        caja((2.34, .05, 1.10), real('#4b0640', .5), (0, .03, 0), b=.012)
        plancha(2.33, 1.09, con_imagen(funda_png(), .38, capa=.3), (0, .0, 0), (0, 0, 0))
    with grupo((-.04, 0, -.18), (0, -15, 0)):
        hoja_papel(2.30, .99, billete_png(), lambda u: -.16 * math.sin(math.pi * u) + .07 * math.sin(2 * math.pi * u))


# ------------------------------------------------------------ andén
def pantalla_admin():
    """Teleindicador de salidas con el reparto y los colores de las pantallas de Admin."""
    import re
    from PIL import Image, ImageDraw, ImageFont
    W, H = 1600, 640
    AZ, AZ2, CAB, VE = '#102341', '#1a3254', '#bfefd5', '#5fe0af'
    im = Image.new('RGB', (W, H), AZ)
    g = ImageDraw.Draw(im)
    f = lambda px, p=600: ImageFont.truetype(panel_ttf(p), px)
    g.rectangle([0, 0, W, 150], fill=CAB)
    g.text((50, 76), 'Salidas', font=f(84, 700), fill=AZ, anchor='lm')
    js = open(os.path.join(RAIZ, 'dist/complementos/pantallas/adif.js'), encoding='utf8').read()
    L = re.findall(r'"([^"]+)"', re.search(r'const LOGO=\[(.*?)\];', js, re.S).group(1))
    l = raster('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 625 165">%s</svg>' % ''.join('<path fill-rule="evenodd" fill="%s" d="%s"/>' % (AZ, d) for d in L), 104)
    im.paste(l, (790, 24), l)
    g.text((W - 50, 76), '12:04', font=f(88, 700), fill=AZ, anchor='rm')
    for i, (h, p, c, d, v) in enumerate((('12:10', 'AVE', '#00244b', 'Barcelona Sants', '4'), ('12:15', 'Alvia', '#5b064b', 'Gijón', '9'), ('12:20', 'AVE', '#00244b', 'Sevilla S. Justa', '2'))):
        y = 150 + i * 163
        g.rectangle([0, y, W, y + 163], fill=AZ2 if i % 2 else AZ)
        g.text((50, y + 82), h, font=f(84), fill='#fff', anchor='lm')
        g.rounded_rectangle([320, y + 38, 530, y + 126], 12, fill=c, outline='#fff', width=3)
        a = marca_producto(p, 40, '#ffffff')
        im.paste(a, (425 - a.width // 2, y + 82 - a.height // 2), a)
        g.text((580, y + 82), d, font=f(84), fill='#fff', anchor='lm')
        g.text((W - 60, y + 82), v, font=f(96, 700), fill=VE, anchor='rm')
    r = os.path.join(TMP, 'admin.png')
    im.save(r)
    return r


def pantalla_luz(png, f=.9):
    m = con_imagen(png, .25, capa=.5)
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    nt.links.new(nt.nodes['Image Texture'].outputs[0], p.inputs['Emission Color'])
    p.inputs['Emission Strength'].default_value = f
    return m


def cartel_png():
    import re
    from PIL import Image, ImageDraw, ImageFont
    W, H = 1500, 380
    im = Image.new('RGB', (W, H), '#102341')
    g = ImageDraw.Draw(im)
    g.rectangle([0, H - 40, W, H], fill='#5fe0af')
    js = open(os.path.join(RAIZ, 'dist/complementos/pantallas/adif.js'), encoding='utf8').read()
    L = re.findall(r'"([^"]+)"', re.search(r'const LOGO=\[(.*?)\];', js, re.S).group(1))
    l = raster('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 625 165">%s</svg>' % ''.join('<path fill-rule="evenodd" fill="#ffffff" d="%s"/>' % d for d in L), 96)
    im.paste(l, (60, 34), l)
    g.text((60, 236), 'Madrid Chamartín', font=ImageFont.truetype(panel_ttf(700), 150), fill='#fff', anchor='lm')
    r = os.path.join(TMP, 'cartel.png')
    im.save(r)
    return r


@objeto('anden', az=204, picado=11, focal=58, exp=.55)
def _():
    L = 6.6
    gr, rojo, ho = real('#b9b0a4', .7, grano=.5, tinte2='#98907f', escala=18, bump=.08), real('#b3202a', .35, capa=.4), real('#a8a29a', .85, bump=.2, escala=12, grano=.3, tinte2='#8a847c')
    # cuerpo del andén, borde de granito y franja podotáctil
    caja((L, 3.6, .76), ho, (0, 1.3, -.40), b=.02)
    for i in range(8):
        caja((L / 8 - .012, .46, .12), real('#d9d3c8', .6, grano=.3, escala=25), (-L / 2 + L / 16 + i * L / 8, -.32, .01), b=.012, seg=2)
        for j in range(4):
            caja((L / 8 - .01, .72, .05), gr, (-L / 2 + L / 16 + i * L / 8, .68 + j * .73, .035), b=.006, seg=2)
    caja((L, .20, .05), real('#e8b21c', .55), (0, .03, .045), b=.008)
    for i in range(int((L - .05) / .0995)):
        for y in (-.03, .03, .09):
            cil(.016, .02, real('#e8b21c', .55), (-L / 2 + .05 + i * .0995, y, .075), b=.005, n=10)
    # vía
    with grupo((0, -1.62, -.98), (0, 0, 90)):
        b = real('#8b8178', .9, grano=.6, tinte2='#5d554f', escala=3)
        caja((2.1, L, .28), b, (0, 0, .0), b=.05)
        piedras(900, lambda u, v: ((u - .5) * 2.05, (v - .5) * (L - .1), .15), (.04, .07), real('#9a9087', .9, grano=.7, tinte2='#675e57', escala=2), semilla=5)
        for i in range(11):
            caja((1.9, .24, .16), real('#b5aea2', .8, bump=.2, escala=20), (0, (i - 5) * .60, .15), b=.02, seg=2)
        for s in (-.62, .62):
            caja((.14, L, .02), real('#6b4535', .7), (s, 0, .24), b=.006, seg=2)
            caja((.022, L, .11), real('#6b4535', .7), (s, 0, .30), b=.003, seg=2)
            caja((.07, L, .045), real('#c6c6c8', .2, 1.), (s, 0, .37), b=.012, seg=3)
    # marquesina roja de Chamartín: pilares en Y y cubierta de chapa plegada
    for x in (-2.35, 2.35):
        for s in (-1, 1):
            caja((.035, .30, 3.3), rojo, (x + s * .11, 1.75, .05), b=.006, base=True, seg=2)
        caja((.20, .05, 3.3), rojo, (x, 1.75, .05), b=.004, base=True, seg=2)
        caja((.46, .52, .05), rojo, (x, 1.75, .06), b=.01)
        for sx in (-1, 1):
            for sy in (-1, 1):
                cil(.022, .05, cromo(), (x + sx * .17, 1.75 + sy * .2, .10), b=.006, n=6)
        with grupo((x, 1.75, 0), (0, 0, 90)):
            for s in (-1, 1):
                placa([(0, 2.55), (s * .12, 2.75), (s * 1.92, 3.42), (s * 1.92, 3.52), (0, 3.42)], .05, rojo, b=.006, r=.03)
                placa([(0, 2.40), (s * .15, 2.62), (s * 1.95, 3.38), (s * 1.95, 3.42), (s * .12, 2.70), (0, 2.52)], .20, rojo, b=.006, r=.01)
    ch = real('#c9c6c0', .45, .3)
    for s in (-1, 1):
        an = 3 * s
        with grupo((0, 1.75 + s * .98, 3.50), (an, 0, 0)):
            caja((L - .1, 2.0, .03), real('#a8703f', .5, grano=.5, tinte2='#7c4d28', escala=4, estira=(1, 12, 1)), (0, 0, -.02), b=.004)
            for i in range(int((L - .2) / .195)):
                caja((.10, 2.06, .05), ch, (-L / 2 + .15 + i * .195, 0, .03), b=.018, seg=2)
            caja((L, .05, .20), rojo, (0, s * 1.02, .0), b=.01)
    for y in (.95, 2.55):
        caja((L - .3, .07, .14), rojo, (0, y, 3.38), b=.008)
        caja((L - 1.2, .09, .035), T.luminoso('#fff3dc', 2.2), (0, y, 3.29), b=.01)
    # teleindicador colgado, de cara a la vía
    for x in (-2.2, -.6):
        cil(.022, .8, real('#3a3a40', .4, .8), (x, .66, 2.98), b=.004, n=16)
    with grupo((-1.40, .62, 2.28), (0, 0, -8), 1.18):
        caja((2.02, .17, .86), real('#16181d', .35, capa=.3), (0, .09, 0), b=.02)
        plancha(1.94, .776, pantalla_luz(pantalla_admin(), .85), (0, -.004, 0), (0, 0, 0))
    # reloj
    with grupo((.95, .66, 2.66), (0, 0, -14)):
        cil(.02, .5, real('#3a3a40', .4, .8), (0, 0, .48), b=.004, n=16)
        cil(.33, .15, real('#16181d', .35, capa=.4), rot=(90, 0, 0), b=.03)
        cil(.295, .16, real('#f7f6f2', .4, capa=.5), rot=(90, 0, 0), b=.006)
        n = real('#15151a', .5)
        for i in range(12):
            a = PI / 6 * i
            l = .075 if i % 3 == 0 else .05
            caja((.026 if i % 3 == 0 else .016, .01, l), n, (math.sin(a) * (.265 - l / 2), -.082, math.cos(a) * (.265 - l / 2)), (0, math.degrees(a), 0), b=.001, seg=1)
        for an, l, w in ((2, .16, .032), (24, .235, .022)):
            a = math.radians(an)
            caja((w, .008, l), n, (math.sin(a) * l * .4, -.092, math.cos(a) * l * .4), (0, an, 0), b=.001, seg=1)
        caja((.012, .006, .25), real('#c8102e', .4), (math.sin(3.6) * .08, -.10, math.cos(3.6) * .08), (0, math.degrees(3.6), 0), b=.001, seg=1)
        cil(.022, .03, real('#c8102e', .4), (0, -.095, 0), (90, 0, 0), .004)
    # cartel de la estación sobre dos postes
    for x in (-.85, .85):
        cil(.035, 1.52, real('#9aa0a8', .3, .9), (x + 1.50, 2.42, .06), b=.01, base=True, n=24)
    caja((2.20, .06, .57), real('#102341', .4), (1.50, 2.38, 1.26), b=.01)
    plancha(2.17, .55, con_imagen(cartel_png(), .35, capa=.3), (1.50, 2.345, 1.26), (0, 0, 0))
    # banco de listones y papelera
    md, me = real('#a8703f', .45, grano=.5, tinte2='#7c4d28', escala=4, estira=(1, 12, 12)), real('#2d3036', .4, .6)
    with grupo((.95, 1.70, .06)):
        for i in range(4):
            caja((1.7, .09, .035), md, (0, -.16 + i * .11, .45), b=.01, seg=2)
        for i in range(3):
            caja((1.7, .03, .09), md, (0, .25 + i * .02, .60 + i * .12), (-10, 0, 0), b=.01, seg=2)
        for x in (-.66, .66):
            caja((.05, .42, .04), me, (x, 0, .41), b=.01)
            for y in (-.15, .17):
                caja((.05, .05, .42), me, (x, y, 0), b=.01, base=True)
            caja((.05, .04, .48), me, (x, .27, .64), (-10, 0, 0), b=.01)
    with grupo((-.9, 2.2, .06)):
        torno([(0, .0), (.17, .0), (.19, .05), (.21, .72), (.19, .74), (.17, .72), (.15, .1), (0, .1)], real('#8f959d', .32, .9), redondeo=.01)
        torno([(.20, .60), (.215, .60), (.216, .66), (.20, .66)], real('#5fe0af', .4))


# ------------------------------------------------------------ oficio
def calca(f, nu, nv, m):
    V = [f(i / nu, j / nv) for i in range(nu + 1) for j in range(nv + 1)]
    k = nv + 1
    F = [(i * k + j, (i + 1) * k + j, (i + 1) * k + j + 1, i * k + j + 1) for i in range(nu) for j in range(nv)]
    o = malla(V, F, m)
    uv = o.data.uv_layers.new(name='uv')
    for l in o.data.loops:
        uv.data[l.index].uv = (l.vertex_index // k / nu, l.vertex_index % k / nv)
    return o


def tabla(w, h, g=.14):
    m = real('#8a4f2b', .34, capa=.5, bump=.10, escala=4, grano=.8, tinte2='#54290f', estira=(1, 11, 11), capa_rug=.14)
    caja((w, h, g), m, (0, 0, -g / 2), b=.05, seg=5)


@objeto('casco', az=205, picado=14, focal=75, exp=.6)
def _():
    from PIL import Image
    B, br = real('#f3f1ec', .24, capa=.7, bump=.015, escala=160), real('#5b064b', .35, capa=.4)
    EY = 1.20
    perfil = redondear([(.955, 0), (.965, .12), (.945, .36, .5), (.84, .66, .6), (.56, .90, .7), (0, 1.0)], .05, 14, cerrado=False)
    Pz = np.array(sorted([(z, r) for r, z in perfil]))
    radio = lambda z: float(np.interp(z, Pz[:, 0], Pz[:, 1]))
    torno(perfil + [(0, .955), (.53, .86), (.80, .63), (.90, .36), (.915, 0), (.955, 0)], B, n=128, esc=(1, EY, 1))
    # ala: corta a los lados, visera delante
    def ala(u, v):
        a = 2 * PI * v
        k = .055 + .30 * max(0, -math.sin(a)) ** 2.4
        return ((.945 + k * u) * math.cos(a), (.945 * EY + k * u) * math.sin(a), .035 - u * (.03 + .10 * max(0, -math.sin(a)) ** 2) - .05 * max(0, -math.sin(a)) * math.cos(a) ** 2 * u)
    superficie(ala, 8, 128, B, g=.035)
    # nervios y ventilación
    for x, w, h in ((0, .15, .035), (-.30, .055, .022), (.30, .055, .022)):
        def nervio(u, v, x=x, w=w, h=h):
            an = math.radians(38 + 118 * u)
            q = (v - .5) * 2
            X = x + q * w
            z = math.sin(an)
            k = math.sqrt(max(0, 1 - X * X))
            y = -math.cos(an)
            # punto sobre la cáscara en la dirección (X, y, z)
            d = np.array([X, y * k, z * k])
            a0, b0 = 0., 2.
            for _ in range(40):
                t0 = (a0 + b0) / 2
                if d[2] * t0 < 1 and math.hypot(d[0], d[1]) * t0 < radio(d[2] * t0):
                    a0 = t0
                else:
                    b0 = t0
            s = (1 - abs(q) ** 4) * min(1, 12 * u, 12 * (1 - u)) ** .5
            p = d * (t0 + h * s - .006)
            return (p[0], p[1] * EY, p[2])
        superficie(nervio, 60, 12, B)
    for s in (-1, 1):
        for i in range(3):
            z = .56
            a = math.radians((0 if s > 0 else 180) + (-16 + 16 * i))
            r = radio(z) + .001
            with grupo((r * math.cos(a), r * EY * math.sin(a), z), (0, 0, math.degrees(a))):
                caja((.03, .13, .035), real('#2a2428', .6), rot=(0, -28, 0), b=.014)
    torno([(.966, .055), (.974, .055), (.976, .115), (.966, .115)], br, n=128, esc=(1, EY, 1), redondeo=.004)
    # marca al frente
    im = Image.new('RGBA', (900, 430), (0, 0, 0, 0))
    l = galleta(230, '#5b064b')
    im.paste(l, (335, 0), l)
    l = ten_fe(190, '#5b064b')
    c = l.getbbox()
    solo = l.crop((int(l.width * .285), 0, l.width, l.height))
    im.paste(solo, (450 - solo.width // 2, 242), solo)
    r = os.path.join(TMP, 'casco.png')
    im.save(r)

    def frente(u, v):
        a = math.radians(-90 + (u - .5) * 62)
        z = .20 + .47 * v
        R = radio(z) + .004
        return (R * math.cos(a), R * EY * math.sin(a), z)
    calca(frente, 30, 16, con_imagen(r, .3, capa=.5, alfa=True))
    # barboquejo y rueda de ajuste
    for s in (-1, 1):
        tubo([(s * .90, -.10, .02), (s * .84, -.30, -.10), (s * .62, -.62, -.16), (s * .25, -.86, -.17), (0, -.90, -.172)], .018, real('#2b2530', .7))
    with grupo((0, 0, -.19)):
        tabla(2.5, 3.0)


def galleta_relieve(alto, g, m, loc, rot=(0, 0, 0)):
    c, _ = contornos(trazados('galleta.svg')[0], alto=alto)
    placa(c, g, m, loc, rot, b=g * .15, r=0, seg=2)


@objeto('maquinista', az=207, picado=19, focal=75, exp=.65)
def _():
    pano = real('#3a0a33', .92, bump=.55, escala=130, detalle=3, grano=.25, tinte2='#4d1644')
    cinta = real('#160a14', .55, bump=.3, escala=60, estira=(1, 1, 14))
    br, ch = real('#d9a957', .24, 1.), cromo()
    with grupo((-.18, .25, 0), (0, 0, -12)):
        # anillos de la gorra: cinta recta, plato que vuela y copa algo hundida
        an = [(1.00, .00, .0), (1.00, .40, .0), (1.04, .46, .02), (1.15, .60, .13), (1.25, .74, .24), (1.275, .82, .29), (1.21, .88, .31), (.96, .895, .27), (.5, .87, .14), (0, .86, 0)]
        from scipy.interpolate import PchipInterpolator
        q = np.linspace(0, 1, len(an))
        A = np.array(an)
        fr, fz, ft = (PchipInterpolator(q, A[:, i]) for i in range(3))

        def copa(u, v):
            u = .111 + .889 * u
            a = 2 * PI * v
            r, z, t = float(fr(u)), float(fz(u)), float(ft(u))
            ar = .008 * math.sin(a * 9 + 2) * math.sin(u * 9) * (u > .3)
            return (r * math.cos(a) * .93, r * math.sin(a) * 1.06, z - t * math.sin(a) + ar)
        superficie(copa, 70, 120, pano)
        torno([(.985, .0), (1.012, .0), (1.014, .40), (.985, .40)], cinta, n=120, esc=(.93, 1.06, 1), redondeo=.006)
        for z in (.018, .385):
            tubo([(1.016 * math.cos(a) * .93, 1.016 * math.sin(a) * 1.06, z) for a in np.linspace(0, 2 * PI, 80)[:-1]], .012, br, cerrado=True)
        tubo([tuple(np.array(copa(.555 * .889 / .889 - .012, v))) for v in np.linspace(0, 1, 100)[:-1]], .016, br, cerrado=True)
        # visera de charol
        def visera(u, v):
            a = math.radians(-90 + (v - .5) * 138)
            k = .60 * math.cos((v - .5) * PI * .98) ** .55
            c = math.cos(a)
            return ((1.0 + k * u) * math.cos(a) * .93, (1.0 + k * u) * math.sin(a) * 1.06, .105 - .085 * u + .03 * math.sin(PI * u) - .02 * c * c * u)
        superficie(visera, 14, 70, real('#0c080c', .08, capa=1.), g=.028)
        tubo([visera(1., v) for v in np.linspace(.01, .99, 50)], .018, real('#0c080c', .12, capa=1.))
        # cordón dorado y botones
        cor = lambda o: [((1.035) * math.cos(a) * .93, 1.045 * math.sin(a) * 1.06, .150 + .028 * math.sin(a * 46 + o)) for a in np.linspace(math.radians(-163), math.radians(-17), 220)]
        for o in (0, PI):
            tubo(cor(o), .020, br, n=2)
        for s in (-1, 1):
            a = math.radians(-90 + s * 75)
            with grupo((1.03 * math.cos(a) * .93, 1.03 * math.sin(a) * 1.06, .09), (0, 0, math.degrees(a) + 90)):
                torno([(0, 0), (.065, 0), (.06, .02), (.03, .038), (0, .042)], br, rot=(90, 0, 0), redondeo=.006)
        # escudo
        with grupo((0, -1.13, .50), (-14, 0, 0)):
            torno([(0, 0), (.245, 0), (.25, .03), (.225, .045), (.215, .03), (0, .03)], br, rot=(90, 0, 0), redondeo=.006, n=96)
            cil(.214, .02, real('#5b064b', .2, capa=1.), (0, -.028, 0), (90, 0, 0), .002)
            galleta_relieve(.33, .02, br, (0, -.045, 0))
    # silbato de latón cromado con su cordón
    with grupo((1.02, -1.20, .20), (90, 0, -32)):
        from shapely.geometry import Point, Polygon
        g = Point(0, 0).buffer(.20, quad_segs=24).union(Polygon([(-.02, .20), (.52, .17), (.54, .05), (.14, -.02), (.10, .0)]))
        placa(poligono(g), .24, ch, b=.022, r=0, tumbada=True, seg=4)
        caja((.09, .05, .17), real('#08080a', .6), (.13, .18, 0), (0, 0, -4), b=.004)
        placa(poligono(Point(0, 0).buffer(.12, quad_segs=24)), .26, ch, b=.01, r=0, tumbada=True)
        aro(.05, .012, ch, (-.245, .02, 0), (90, 0, 0))
    c = real('#7a1266', .75, bump=.5, escala=90)
    tubo([(.80, -1.05, .17), (.68, -1.06, .05), (.56, -1.22, .035), (.55, -1.48, .035), (.75, -1.62, .035), (1.05, -1.60, .035), (1.38, -1.38, .035), (1.48, -.95, .035), (1.42, -.5, .035), (1.40, -.05, .035), (1.30, .3, .035)], .030, c)
    with grupo((.10, -.13, 0)):
        tabla(3.15, 3.3, .16)


# ------------------------------------------------------------ órdenes
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('nombres', nargs='*')
    ap.add_argument('--destino', default=os.path.join(RAIZ, 'dist/red/media/objetos'))
    ap.add_argument('--hilos', type=int, default=2)
    ap.add_argument('--borrador', action='store_true')
    a = ap.parse_args()
    os.makedirs(a.destino, exist_ok=True)
    from iconos import memoria
    for n in a.nombres or list(OBJ):
        while memoria() < 3:
            time.sleep(10)
        t = time.time()
        g, plano = OBJ[n]
        AJUSTE.update(muestras=16 if a.borrador else 80, lado=400 if a.borrador else 768, hilos=a.hilos)
        limpiar(**AJUSTE)
        g()
        e = bpy.context.scene
        e.cycles.sample_clamp_indirect = 8
        plato(**plano)
        png = os.path.join(TMP, 'maqueta-%d.png' % os.getpid())
        e.render.filepath = png
        bpy.ops.render.render(write_still=True)
        f = os.path.join(a.destino, n + '.webp')
        revelar(png, f, 400 if a.borrador else 512, 88)
        os.remove(png)
        print('ICONO %s %.1f s %.1f KB' % (n, time.time() - t, os.path.getsize(f) / 1024), flush=True)


if __name__ == '__main__':
    main()
