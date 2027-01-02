"""Plató y herramientas de modelado de la familia de iconos 3D.

Todo se modela por código. Ejes: X derecha, Y fondo (el frente mira a -Y), Z arriba.
El encuadre es automático: cada objeto se escala hasta ocupar el 86 % del cuadro
con la misma cámara, la misma focal y las mismas luces.
"""
import math
from contextlib import contextmanager

import bpy
import numpy as np
from mathutils import Matrix, Vector, Euler

PI = math.pi
CIRUELA, OSCURO, ROJO = '#5b064b', '#35062c', '#e14924'
CREMA, OCRE, VERDE = '#fbf4e6', '#f3b04a', '#1b7a4b'
AZUL, BALASTO = '#497ab8', '#8d8580'

AZIMUT, PICADO, FOCAL = 30, 21, 85
OCUPA = .86


def lineal(c):
    c = c.lstrip('#')
    v = [int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v)


def luz(c, f):
    """Aclara (f>1, hacia blanco) u oscurece un color hexadecimal."""
    c = c.lstrip('#')
    v = [int(c[i:i + 2], 16) for i in (0, 2, 4)]
    v = [x * f if f <= 1 else x + (255 - x) * (f - 1) for x in v]
    return '#%02x%02x%02x' % tuple(int(max(0, min(255, x))) for x in v)


# ---------------------------------------------------------------- plató
def limpiar(muestras=56, lado=512, hilos=2, vaciar=True):
    global _pila, _mats, _objs
    if vaciar:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        _pila, _mats, _objs = [Matrix()], {}, []
    e = bpy.context.scene
    e.render.engine = 'CYCLES'
    c = e.cycles
    c.device, c.samples, c.use_denoising, c.denoiser = 'CPU', muestras, True, 'OPENIMAGEDENOISE'
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces = 6, 3, 4
    c.transmission_bounces, c.transparent_max_bounces = 6, 8
    c.caustics_reflective = c.caustics_refractive = False
    c.use_adaptive_sampling, c.adaptive_threshold = True, .02
    c.sample_clamp_indirect = 4
    e.render.threads_mode, e.render.threads = 'FIXED', hilos
    e.render.resolution_x = e.render.resolution_y = lado
    e.render.film_transparent = True
    e.render.filter_size = 1.2
    e.render.image_settings.file_format = 'PNG'
    e.render.image_settings.color_mode = 'RGBA'
    e.render.image_settings.color_depth = '8'
    e.view_settings.view_transform = 'Standard'
    e.view_settings.look = 'None'
    e.view_settings.exposure = .42
    _mundo(e)
    _luces(e)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    e.collection.objects.link(cam)
    e.camera = cam
    cam.data.lens = FOCAL
    a, p = math.radians(AZIMUT), math.radians(PICADO)
    d = 6.0
    cam.location = (d * math.sin(a) * math.cos(p), -d * math.cos(a) * math.cos(p), d * math.sin(p))
    cam.rotation_euler = (PI / 2 - p, 0, a)
    return e


def _mundo(e):
    w = bpy.data.worlds.new('m')
    e.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes['Background']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sp = nt.nodes.new('ShaderNodeSeparateXYZ')
    r = nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], sp.inputs[0])
    m = nt.nodes.new('ShaderNodeMath')
    m.operation = 'MULTIPLY_ADD'
    m.inputs[1].default_value = m.inputs[2].default_value = .5
    nt.links.new(sp.outputs['Z'], m.inputs[0])
    nt.links.new(m.outputs[0], r.inputs[0])
    el = r.color_ramp.elements
    el[0].position, el[0].color = 0, (.20, .11, .15, 1)
    el[1].position, el[1].color = 1, (1.0, .96, .92, 1)
    for p, c in ((.44, (.22, .14, .18, 1)), (.52, (.60, .55, .58, 1)), (.72, (.50, .47, .52, 1))):
        x = el.new(p)
        x.color = c
    nt.links.new(r.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = .62


def _area(e, nombre, desde, hacia, tam, w, color):
    l = bpy.data.lights.new(nombre, 'AREA')
    l.shape, l.size, l.size_y, l.energy, l.color = 'RECTANGLE', tam[0], tam[1], w, color
    o = bpy.data.objects.new(nombre, l)
    o.location = desde
    o.rotation_euler = (Vector(hacia) - Vector(desde)).to_track_quat('-Z', 'Y').to_euler()
    e.collection.objects.link(o)
    return o


def _camara_a_mundo(x, y, z):
    """x: derecha de la cámara, y: hacia el fondo, z: arriba."""
    a = math.radians(AZIMUT)
    return (x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a), z)


def _luces(e):
    c = _camara_a_mundo
    _area(e, 'clave', c(-3.1, -2.6, 3.9), (0, 0, 0), (2.6, 2.6), 215, (1, .93, .84))
    _area(e, 'relleno', c(3.8, -3.2, .9), (0, 0, 0), (3, 3), 42, (1, .86, .84))
    _area(e, 'contra', c(3.0, 3.0, 2.4), (0, 0, 0), (1.3, 3.2), 190, (.80, .88, 1))
    _area(e, 'contra2', c(-3.4, 2.8, 1.3), (0, 0, 0), (1, 3), 75, (.90, .88, 1))


# ------------------------------------------------------------ materiales
def mat(color, rug=.38, metal=0., capa=.35, ao=.62, luzp=0., trans=0., grano=0., escala=9., tinte2=None,
        relieve=0., detalle=3.):
    """Esmalte satinado por defecto. «ao» oscurece rincones; «grano» mezcla un segundo tono."""
    clave = (color, rug, metal, capa, ao, luzp, trans, grano, escala, tinte2, relieve, detalle)
    if clave in _mats:
        return _mats[clave]
    m = bpy.data.materials.new('m')
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    c = lineal(color)
    if max(c) > .82:                      # la crema no debe quemarse bajo la luz clave
        c = tuple(x * .82 / max(c) for x in c)
    p.inputs['Roughness'].default_value = rug
    p.inputs['Metallic'].default_value = metal
    p.inputs['Coat Weight'].default_value = capa
    p.inputs['Coat Roughness'].default_value = .16
    p.inputs['Transmission Weight'].default_value = trans
    if luzp:
        p.inputs['Emission Color'].default_value = (*lineal(color), 1)
        p.inputs['Emission Strength'].default_value = luzp
    rgb = nt.nodes.new('ShaderNodeRGB')
    rgb.outputs[0].default_value = (*c, 1)
    sal = rgb.outputs[0]
    if grano or relieve:
        tc = nt.nodes.new('ShaderNodeTexCoord')
        n = nt.nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = escala
        n.inputs['Detail'].default_value = detalle
        nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
        if grano:
            mx = nt.nodes.new('ShaderNodeMixRGB')
            rp = nt.nodes.new('ShaderNodeValToRGB')
            rp.color_ramp.elements[0].position, rp.color_ramp.elements[1].position = .42, .60
            nt.links.new(n.outputs[0], rp.inputs[0])
            mu = nt.nodes.new('ShaderNodeMath')
            mu.operation = 'MULTIPLY'
            mu.inputs[1].default_value = grano
            nt.links.new(rp.outputs[0], mu.inputs[0])
            nt.links.new(mu.outputs[0], mx.inputs[0])
            nt.links.new(sal, mx.inputs[1])
            mx.inputs[2].default_value = (*lineal(tinte2 or luz(color, .7)), 1)
            sal = mx.outputs[0]
        if relieve:
            b = nt.nodes.new('ShaderNodeBump')
            b.inputs['Strength'].default_value = relieve
            b.inputs['Distance'].default_value = .02
            nt.links.new(n.outputs[0], b.inputs['Height'])
            nt.links.new(b.outputs[0], p.inputs['Normal'])
    if ao:
        a = nt.nodes.new('ShaderNodeAmbientOcclusion')
        a.samples, a.inputs['Distance'].default_value = 6, .30
        g = nt.nodes.new('ShaderNodeGamma')
        mx = nt.nodes.new('ShaderNodeMixRGB')
        nt.links.new(sal, g.inputs[0])
        g.inputs[1].default_value = 1.9          # rincones más oscuros y más saturados
        nt.links.new(a.outputs['AO'], mx.inputs[0])
        h = nt.nodes.new('ShaderNodeMixRGB')
        h.inputs[0].default_value = ao
        nt.links.new(sal, h.inputs[1])
        nt.links.new(g.outputs[0], h.inputs[2])
        nt.links.new(h.outputs[0], mx.inputs[1])
        nt.links.new(sal, mx.inputs[2])
        sal = mx.outputs[0]
    nt.links.new(sal, p.inputs['Base Color'])
    _mats[clave] = m
    return m


def esmalte(c, **k): return mat(c, **{**dict(rug=.30, capa=.5), **k})
def mate(c, **k): return mat(c, **{**dict(rug=.62, capa=0.), **k})
def oro(): return mat('#ffbe45', rug=.27, metal=.52, capa=.5, ao=.55)
def laton(): return mat('#f2ae45', rug=.30, metal=.55, capa=.3, ao=.6)
def acero(c='#b9bcc6'): return mat(c, rug=.28, metal=.9, capa=.1, ao=.7)
def goma(c='#33242f'): return mat(c, rug=.55, capa=.1)
def negro(): return mat('#241420', rug=.10, capa=1., ao=.3)
def cristal(c='#5a3a5a'): return mat(c, rug=.07, capa=1., ao=.3)
def luminoso(c='#ffd98a', f=1.6): return mat(c, rug=.3, luzp=f, ao=0.)
def papel(c=CREMA): return mat(c, rug=.7, capa=0., ao=.55)


def vidrio(c='#dfeaf2', r=.04):
    """Cristal transparente de verdad para lupas, esferas y focos."""
    m = bpy.data.materials.new('v')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.remove(nt.nodes['Principled BSDF'])
    f = nt.nodes.new('ShaderNodeFresnel')
    f.inputs[0].default_value = 1.5
    t = nt.nodes.new('ShaderNodeBsdfTransparent')
    t.inputs[0].default_value = (*lineal(c), 1)
    g = nt.nodes.new('ShaderNodeBsdfGlossy')
    g.inputs['Roughness'].default_value = r
    x = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(f.outputs[0], x.inputs[0])
    nt.links.new(t.outputs[0], x.inputs[1])
    nt.links.new(g.outputs[0], x.inputs[2])
    nt.links.new(x.outputs[0], nt.nodes['Material Output'].inputs[0])
    return m


# ------------------------------------------------------------ jerarquía
def _m(loc=(0, 0, 0), rot=(0, 0, 0), esc=1.):
    s = (esc,) * 3 if isinstance(esc, (int, float)) else esc
    return Matrix.LocRotScale(Vector(loc), Euler([math.radians(a) for a in rot]), Vector(s))


@contextmanager
def grupo(loc=(0, 0, 0), rot=(0, 0, 0), esc=1.):
    _pila.append(_pila[-1] @ _m(loc, rot, esc))
    try:
        yield
    finally:
        _pila.pop()


def _poner(me, m, loc, rot, esc=1., extra=None):
    o = bpy.data.objects.new('o', me)
    o.matrix_world = _pila[-1] @ _m(loc, rot, esc) @ (extra or Matrix())
    bpy.context.scene.collection.objects.link(o)
    me.materials.clear()
    me.materials.append(m)
    _objs.append(o)
    return o


def _suave(me, v=True):
    me.polygons.foreach_set('use_smooth', [v] * len(me.polygons))


def _bisel(o, b, seg=4, ang=40):
    if b > 0:
        d = o.modifiers.new('b', 'BEVEL')
        d.width, d.segments, d.limit_method, d.angle_limit = b, seg, 'ANGLE', math.radians(ang)
        d.harden_normals = True
    return o


# ------------------------------------------------------------ primitivas
def malla(V, F, m, loc=(0, 0, 0), rot=(0, 0, 0), esc=1., suave=True, bisel=0., seg=4, ang=40):
    me = bpy.data.meshes.new('x')
    me.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(map(int, f)) for f in F])
    me.update()
    _suave(me, suave)
    return _bisel(_poner(me, m, loc, rot, esc), bisel, seg, ang)


def caja(tam, m, loc=(0, 0, 0), rot=(0, 0, 0), b=.05, seg=4, base=False, cono=1.):
    """Caja biselada centrada (o apoyada en z=0 con base=True). cono<1 estrecha la parte alta."""
    x, y, z = (t / 2 for t in tam)
    dz = z if base else 0
    V = [(sx * x * (cono if sz > 0 else 1), sy * y * (cono if sz > 0 else 1), sz * z + dz)
         for sz in (-1, 1) for sy in (-1, 1) for sx in (-1, 1)]
    F = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (1, 3, 7, 5), (3, 2, 6, 7), (2, 0, 4, 6)]
    return malla(V, F, m, loc, rot, bisel=min(b, .98 * min(x, y, z)), seg=seg)


def torno(perfil, m, loc=(0, 0, 0), rot=(0, 0, 0), n=72, redondeo=0., esc=1., arco=360.):
    """Revolución alrededor de Z de una lista (radio, z), de abajo arriba por fuera."""
    P = redondear(perfil, redondeo, 5, cerrado=False) if redondeo else perfil
    k = len(P)
    abierto = arco < 359.9
    pasos = n + 1 if abierto else n
    V = [(r * math.cos(math.radians(arco) * i / n), r * math.sin(math.radians(arco) * i / n), z)
         for i in range(pasos) for r, z in P]
    F = []
    for i in range(n):
        j = (i + 1) % pasos
        for a in range(k - 1):
            q = [i * k + a, j * k + a, j * k + a + 1, i * k + a + 1]
            F.append(q)
    o = malla(V, F, m, loc, rot, esc)
    _soldar(o.data)
    d = o.modifiers.new('wn', 'WEIGHTED_NORMAL')
    d.keep_sharp, d.weight = True, 60
    _filos(o.data, 50)
    return o


def _soldar(me, d=1e-5):
    import bmesh
    b = bmesh.new()
    b.from_mesh(me)
    bmesh.ops.remove_doubles(b, verts=b.verts, dist=d)
    bmesh.ops.dissolve_degenerate(b, edges=b.edges, dist=d)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(me)
    b.free()
    _suave(me)


def _filos(me, ang):
    import bmesh
    b = bmesh.new()
    b.from_mesh(me)
    for e in b.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(ang):
            e.smooth = False
    b.to_mesh(me)
    b.free()


def cil(r, h, m, loc=(0, 0, 0), rot=(0, 0, 0), b=.04, r2=None, n=64, base=False):
    """Cilindro/cono biselado, eje Z."""
    r2 = r if r2 is None else r2
    z0, z1 = (0, h) if base else (-h / 2, h / 2)
    b = min(b, h * .49, max(r, r2) * .95)
    P = [(0, z0), (r, z0), (r2, z1), (0, z1)]
    return torno(P, m, loc, rot, n, b)


def bola(r, m, loc=(0, 0, 0), esc=(1, 1, 1), rot=(0, 0, 0), n=40):
    P = [(r * math.sin(PI * i / n), -r * math.cos(PI * i / n)) for i in range(n + 1)]
    return torno(P, m, loc, rot, n * 2, esc=esc)


def aro(R, r, m, loc=(0, 0, 0), rot=(0, 0, 0), n=72, k=20, esc=1., arco=360):
    P = [(R + r * math.cos(2 * PI * i / k), r * math.sin(2 * PI * i / k)) for i in range(k + 1)]
    return torno(P, m, loc, rot, n, esc=esc, arco=arco)


def redondear(P, r, n=6, cerrado=True):
    """Empalma las esquinas de una poligonal 2D. Un punto puede llevar su propio radio: (x, y, r)."""
    k = len(P)
    S = []
    for i, q in enumerate(P):
        p = np.array(q[:2], float)
        R = q[2] if len(q) > 2 else r
        if (not cerrado and i in (0, k - 1)) or R <= 0:
            S.append(tuple(p))
            continue
        a, c = np.array(P[i - 1][:2], float), np.array(P[(i + 1) % k][:2], float)
        u, v = a - p, c - p
        lu, lv = np.linalg.norm(u), np.linalg.norm(v)
        if lu < 1e-9 or lv < 1e-9:
            S.append(tuple(p))
            continue
        u, v = u / lu, v / lv
        ang = math.acos(max(-1, min(1, float(u @ v))))
        if ang > PI - .02:
            S.append(tuple(p))
            continue
        t = min(R / math.tan(ang / 2), .49 * lu, .49 * lv)
        R = t * math.tan(ang / 2)
        w = u + v
        o = p + w / np.linalg.norm(w) * R / math.sin(ang / 2)
        a0 = math.atan2(*(p + u * t - o)[::-1])
        a1 = math.atan2(*(p + v * t - o)[::-1])
        d = (a1 - a0 + PI) % (2 * PI) - PI
        S += [(o[0] + R * math.cos(a0 + d * j / n), o[1] + R * math.sin(a0 + d * j / n)) for j in range(n + 1)]
    return S


def circulo(r, cx=0, cy=0, n=64, a0=0, a1=360):
    k = n if a1 - a0 >= 360 else n + 1
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n)))
            for i in range(k)]


def rect(w, h, cx=0, cy=0):
    return [(cx - w / 2, cy - h / 2), (cx + w / 2, cy - h / 2), (cx + w / 2, cy + h / 2), (cx - w / 2, cy + h / 2)]


def placa(contornos, g, m, loc=(0, 0, 0), rot=(0, 0, 0), b=.04, r=.06, tumbada=False, esc=1., n=6, seg=4):
    """Silueta 2D extruida con canto redondeado. De pie mirando a -Y, o tumbada sobre XY.
    contornos: un polígono, o una lista [exterior, hueco, hueco…]; r: radio de las esquinas."""
    if isinstance(contornos[0][0], (int, float)):
        contornos = [contornos]
    b = min(b, g * .49)
    cu = bpy.data.curves.new('c', 'CURVE')
    cu.dimensions, cu.fill_mode = '2D', 'BOTH'
    cu.extrude, cu.bevel_depth, cu.offset, cu.bevel_resolution = g / 2 - b, b, -b, seg
    for P in contornos:
        P = redondear(P, r, n) if r else P
        s = cu.splines.new('POLY')
        s.points.add(len(P) - 1)
        for i, q in enumerate(P):
            s.points[i].co = (q[0], q[1], 0, 1)
        s.use_cyclic_u = True
    tmp = bpy.data.objects.new('t', cu)
    bpy.context.scene.collection.objects.link(tmp)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp)
    _soldar(me, 1e-4)
    _filos(me, 48)
    o = _poner(me, m, loc, rot, esc, None if tumbada else Matrix.Rotation(PI / 2, 4, 'X'))
    d = o.modifiers.new('wn', 'WEIGHTED_NORMAL')
    d.keep_sharp, d.weight = True, 80
    return o


def trazo(P, w, cerrado=False, punta='redonda', n=8):
    """Convierte una línea 2D en la silueta de un trazo de ancho w (para signos, bocas, números)."""
    from shapely.geometry import LineString
    g = LineString(P + P[:1] if cerrado else P).buffer(w / 2, quad_segs=n, cap_style=1 if punta == 'redonda' else 2)
    return poligono(g)


def poligono(g):
    g = g.simplify(.0015)
    return [list(g.exterior.coords)[:-1]] + [list(h.coords)[:-1] for h in g.interiors]


def union(*polis):
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    return unary_union([Polygon(p) for p in polis])


def tubo(P, r, m, loc=(0, 0, 0), rot=(0, 0, 0), cerrado=False, suave=True, n=10, esc=1., radios=None):
    """Tubo redondo por una lista de puntos 3D."""
    cu = bpy.data.curves.new('c', 'CURVE')
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = '3D', r, 6, True
    cu.resolution_u = n
    if suave and len(P) > 2:
        s = cu.splines.new('BEZIER')
        s.bezier_points.add(len(P) - 1)
        for i, q in enumerate(P):
            bp = s.bezier_points[i]
            bp.co = q
            bp.handle_left_type = bp.handle_right_type = 'AUTO'
            bp.radius = radios[i] if radios else 1
    else:
        s = cu.splines.new('POLY')
        s.points.add(len(P) - 1)
        for i, q in enumerate(P):
            s.points[i].co = (*q, 1)
            s.points[i].radius = radios[i] if radios else 1
    s.use_cyclic_u = cerrado
    tmp = bpy.data.objects.new('t', cu)
    bpy.context.scene.collection.objects.link(tmp)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp)
    _soldar(me)
    _filos(me, 60)
    return _poner(me, m, loc, rot, esc)


def capsula(a, b, r, m, r2=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    """Barra de puntas redondas entre dos puntos."""
    return organico([('c', a, b, r, r if r2 is None else r2)], m, k=.001, paso=min(r, r2 or r) / 5, loc=loc, rot=rot)


def organico(partes, m, k=.08, paso=.03, loc=(0, 0, 0), rot=(0, 0, 0), esc=1., corta=None):
    """Fusión suave de cápsulas ('c', a, b, ra, rb) y elipsoides ('e', centro, radios[, giroZ]);
    con 4.º signo negativo ('-e', …) se resta. k: radio de la fusión."""
    from skimage.measure import marching_cubes
    lo, hi = np.full(3, 1e9), np.full(3, -1e9)
    for p in partes:
        if p[0] == 'c':
            for q, r in ((p[1], p[3]), (p[2], p[4])):
                lo, hi = np.minimum(lo, np.array(q) - r), np.maximum(hi, np.array(q) + r)
        elif p[0] == 'e':
            R = max(p[2]) if len(p) > 3 else np.array(p[2])
            lo, hi = np.minimum(lo, np.array(p[1]) - R), np.maximum(hi, np.array(p[1]) + R)
    lo, hi = lo - k - 2 * paso, hi + k + 2 * paso
    ejes = [np.arange(lo[i], hi[i] + paso, paso) for i in range(3)]
    G = np.stack(np.meshgrid(*ejes, indexing='ij'), -1)
    D = None
    for p in partes:
        if p[0] == 'c':
            a, b = np.array(p[1], float), np.array(p[2], float)
            ba = b - a
            h = np.clip(((G - a) @ ba) / max(ba @ ba, 1e-12), 0, 1)
            d = np.linalg.norm(G - a - h[..., None] * ba, axis=-1) - (p[3] + (p[4] - p[3]) * h)
        else:
            q = G - np.array(p[1], float)
            if len(p) > 3:
                E = np.array(Euler([math.radians(x) for x in p[3]]).to_matrix())
                q = q @ E
            R = np.array(p[2], float)
            k0 = np.linalg.norm(q / R, axis=-1)
            k1 = np.linalg.norm(q / R ** 2, axis=-1)
            d = k0 * (k0 - 1) / np.maximum(k1, 1e-9)
        if D is None:
            D = d
        elif p[0] == '-e':
            h = np.clip(.5 - .5 * (D + d) / k, 0, 1)
            D = D * (1 - h) - d * h + k * h * (1 - h)
        else:
            h = np.clip(.5 + .5 * (d - D) / k, 0, 1)
            D = d * (1 - h) + D * h - k * h * (1 - h)
    if corta:
        D = np.maximum(D, corta(G))
    V, F, _, _ = marching_cubes(D, 0, spacing=(paso,) * 3)
    V = V + np.array([e[0] for e in ejes])
    o = malla(V, F, m, loc, rot, esc)
    _soldar(o.data)
    d = o.modifiers.new('s', 'SMOOTH')
    d.factor, d.iterations = .5, 3
    return o


def inflado(contorno, g, m, loc=(0, 0, 0), rot=(0, 0, 0), b=.2, r=.06, paso=None, tumbada=False, esc=1.):
    """Silueta 2D hinchada como un cojín: grosor total 2·g en el centro, canto redondo de anchura b."""
    import shapely
    from skimage.measure import marching_cubes
    if isinstance(contorno, list):
        cs = [contorno] if isinstance(contorno[0][0], (int, float)) else contorno
        cs = [redondear(c, r, 8) if r else c for c in cs]
        contorno = shapely.Polygon(cs[0], cs[1:])
    x0, y0, x1, y1 = contorno.bounds
    paso = paso or max(x1 - x0, y1 - y0) / 110
    X, Y = np.arange(x0 - 3 * paso, x1 + 4 * paso, paso), np.arange(y0 - 3 * paso, y1 + 4 * paso, paso)
    pz = g / 9
    Z = np.arange(-g - 3 * pz, g + 3.5 * pz, pz)
    GX, GY = np.meshgrid(X, Y, indexing='ij')
    pt = shapely.points(GX, GY)
    d = shapely.distance(contorno.boundary, pt) * np.where(shapely.contains(contorno, pt), 1, -1)
    q = np.clip(d / b, -1, 1)
    h = np.where(q > 0, g * np.sqrt(np.clip(1 - (1 - np.maximum(q, 0)) ** 2, 0, 1)), 0)
    # campo con signo suave también fuera de la silueta
    D = np.where(d[..., None] > 0, np.abs(Z)[None, None] - h[..., None], np.hypot(-np.minimum(d, 0)[..., None], np.abs(Z)[None, None]))
    V, F, _, _ = marching_cubes(D, 0, spacing=(paso, paso, pz))
    V = V + (X[0], Y[0], Z[0])
    me = bpy.data.meshes.new('x')
    me.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(map(int, f)) for f in F])
    _soldar(me)
    o = _poner(me, m, loc, rot, esc, None if tumbada else Matrix.Rotation(PI / 2, 4, 'X'))
    s = o.modifiers.new('s', 'SMOOTH')
    s.factor, s.iterations = .5, 6
    return o


def superficie(f, nu, nv, m, g=0., loc=(0, 0, 0), rot=(0, 0, 0), cierra_v=False, u=(0, 1), v=(0, 1)):
    """Malla de una función f(u, v) -> (x, y, z). g: grosor hacia fuera."""
    U, W = np.linspace(*u, nu + 1), np.linspace(*v, nv + 1)
    V = [f(a, b) for a in U for b in W]
    k = nv + 1
    F = [(i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j) for i in range(nu) for j in range(nv)]
    o = malla(V, F, m, loc, rot)
    _soldar(o.data)
    if g:
        d = o.modifiers.new('g', 'SOLIDIFY')
        d.thickness, d.offset = g, 0
        _bisel(o, g * .45, 3, 50)
    return o


def euro(r, g, m, loc=(0, 0, 0), rot=(0, 0, 0), tumbada=False, w=None):
    """Símbolo del euro de altura 2r."""
    from shapely.geometry import LineString, Polygon
    from shapely.ops import unary_union
    w = w or r * .30
    R = r - w / 2
    c = LineString(circulo(R, r * .12, 0, 40, 48, 312)).buffer(w / 2, cap_style=2)
    b = [Polygon([(-r * 1.02, y - w * .36), (r * .42, y - w * .36), (r * .52, y + w * .36), (-r * .92, y + w * .36)]) for y in (r * .20, -r * .20)]
    return placa(poligono(unary_union([c] + b)), g, m, loc, rot, b=g * .3, r=r * .035, tumbada=tumbada)


# ------------------------------------------------------------ encuadre y render
def encuadrar(margen_sombra=True):
    e = bpy.context.scene
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    N = []
    for o in _objs:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        co = np.empty(len(me.vertices) * 3)
        me.vertices.foreach_get('co', co)
        M = np.array(o.matrix_world)
        N.append(co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3])
        ev.to_mesh_clear()
    P = np.concatenate(N)
    C = np.array(e.camera.matrix_world.inverted())
    derecha, arriba = np.array(e.camera.matrix_world)[:3, 0], np.array(e.camera.matrix_world)[:3, 1]
    tg = 36 / 2 / FOCAL
    s, t = 2 / max(np.ptp(P, axis=0)), np.zeros(3)
    t = -s * (P.max(0) + P.min(0)) / 2
    for _ in range(12):
        Q = (P * s + t) @ C[:3, :3].T + C[:3, 3]
        x, y = Q[:, 0] / -Q[:, 2] / tg, Q[:, 1] / -Q[:, 2] / tg
        cx, cy = (x.max() + x.min()) / 2, (y.max() + y.min()) / 2
        k = 2 * OCUPA / max(np.ptp(x), np.ptp(y))
        t = t * k
        s *= k
        t = t - (derecha * cx + arriba * cy) * 6 * tg * k
    T = Matrix.Translation(Vector(t)) @ Matrix.Scale(s, 4)
    for o in _objs:
        o.matrix_world = T @ o.matrix_world
    z = P[:, 2].min() * s + t[2]
    me = bpy.data.meshes.new('suelo')
    me.from_pydata([(-9, -9, z), (9, -9, z), (9, 9, z), (-9, 9, z)], [], [(0, 1, 2, 3)])
    o = bpy.data.objects.new('suelo', me)
    e.collection.objects.link(o)
    o.is_shadow_catcher = True
    o.visible_glossy = o.visible_diffuse = False


def revelar(png, webp, lado=256, calidad=86):
    """Reduce, da el punto de nitidez y desvanece la sombra hacia los bordes del cuadro."""
    from PIL import Image
    im = np.asarray(Image.open(png).convert('RGBA')).astype(np.float32) / 255
    rgb, a = im[..., :3], im[..., 3]
    n = a.shape[0]
    # la sombra es negro puro: se recoge hacia el contacto, se tiñe de ciruela y se
    # desvanece hacia los bordes para que nunca se vea cortada por el cuadro
    q = np.linspace(-1, 1, n)
    R = np.maximum(np.abs(q[None]), np.abs(q[:, None]))
    f = np.clip((1 - R) / .17, 0, 1)
    f = f * f * (3 - 2 * f)
    h = np.clip((a - .14) / .80, 0, 1)
    h = .74 * h ** 1.25 * f
    es = np.clip(1 - rgb.max(-1) / .02, 0, 1) * (a < .985)
    a = a * (1 - es) + h * es
    rgb = rgb + es[..., None] * np.array([.13, .02, .10], np.float32)
    # premultiplicado para reducir sin halos
    P = np.dstack([rgb * a[..., None], a]).astype(np.float32)
    P = np.dstack([np.asarray(Image.fromarray(np.ascontiguousarray(P[..., i])).resize((lado, lado), Image.LANCZOS)) for i in range(4)])
    a = np.clip(P[..., 3], 0, 1)
    rgb = np.clip(P[..., :3] / np.maximum(a, 1e-4)[..., None], 0, 1)
    from scipy.ndimage import gaussian_filter
    bl = gaussian_filter(rgb * a[..., None], (1, 1, 0)) / np.maximum(gaussian_filter(a, 1), 1e-3)[..., None]
    rgb = np.clip(rgb + .35 * (rgb - bl) * (a > .95)[..., None], 0, 1)
    a[a < .012] = 0
    rgb[a == 0] = 0
    sal = Image.fromarray((np.dstack([rgb, a]) * 255 + .5).astype(np.uint8), 'RGBA')
    sal.save(webp, quality=calidad, method=6, alpha_quality=85)
