"""Render de comprobación de los objetos de exterior con Cycles.

    turno-rapido.sh python3 exterior_ver.py taxi-berlina [--v 0] [--n 0] [--az 35] [--el 8] [--d 1.0] [--f 50] [--w 640] [--h 360] [--s 8] [--o salida.png]

Lee el .bin ya exportado, así que lo que se ve es lo que recibe el navegador.
az = grados desde el frente (+z) hacia la izquierda del objeto (+x); el = altura de cámara;
d = distancia relativa; con --fila a,b,c se ponen varias variantes en línea; --blend guarda el .blend.
"""
import argparse
import math
import os
import sys
import numpy as np
import bpy
from mathutils import Matrix, Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from exterior_nucleo import CATALOGO, PROPIOS, PROYECTO, QA, SALIDA, abrir_malla, leer  # noqa: E402

TEX = os.path.join(PROYECTO, 'dist/complementos/acabados/texturas')
_mats = {}


def imagen(ruta, color=False):
    im = bpy.data.images.load(ruta, check_existing=True)
    im.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
    return im


def material(nombre, tinte=None, textura=None, ficha=None):
    clave = (nombre, tuple(tinte) if tinte else None, textura)
    if clave in _mats:
        return _mats[clave]
    d = ficha or PROPIOS.get(nombre) or CATALOGO[nombre]
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    nt = m.node_tree
    L = nt.links.new
    pb, sal = nt.nodes['Principled BSDF'], nt.nodes['Material Output']
    color = [c * t for c, t in zip(d['color'], tinte or (1, 1, 1))]
    rug = sum(d['rug']) / 2
    cl = d.get('clase')
    if cl == 'emisor':
        e = nt.nodes.new('ShaderNodeEmission')
        e.inputs[0].default_value, e.inputs[1].default_value = (*color, 1), 3
        L(e.outputs[0], sal.inputs[0])
    elif cl == 'vidrio':
        tr, gl, mx, fr = (nt.nodes.new('ShaderNode' + s) for s in ('BsdfTransparent', 'BsdfAnisotropic', 'MixShader', 'Fresnel'))
        k = d.get('transmite', .8)
        tr.inputs[0].default_value = (*[c * k ** .5 for c in color], 1)
        gl.inputs[1].default_value = rug
        fr.inputs[0].default_value = 1.55
        mt = nt.nodes.new('ShaderNodeMath')
        mt.operation = 'MULTIPLY'
        mt.inputs[1].default_value = 1.7
        L(fr.outputs[0], mt.inputs[0]), L(mt.outputs[0], mx.inputs[0])
        L(tr.outputs[0], mx.inputs[1]), L(gl.outputs[0], mx.inputs[2]), L(mx.outputs[0], sal.inputs[0])
    else:
        at = nt.nodes.new('ShaderNodeVertexColor')
        at.layer_name = 'col'
        mz = nt.nodes.new('ShaderNodeMix')
        mz.data_type, mz.blend_type = 'RGBA', 'MULTIPLY'
        mz.inputs[0].default_value = 1
        L(at.outputs[0], mz.inputs[7])
        mz.inputs[6].default_value = (*color, 1)
        ruta = os.path.join(SALIDA, 'texturas', textura + '.webp') if textura else None
        uv = nt.nodes.new('ShaderNodeUVMap')
        uv.uv_map = 'UV'
        if ruta or d.get('tex'):
            ti = nt.nodes.new('ShaderNodeTexImage')
            ti.image = imagen(ruta or os.path.join(TEX, d['tex'] + '_c.webp'), True)
            v = uv.outputs[0]
            if not ruta:
                mp = nt.nodes.new('ShaderNodeMapping')
                mp.inputs['Scale'].default_value = (1 / d['lado'][0], 1 / d['lado'][1], 1)
                L(v, mp.inputs[0])
                v = mp.outputs[0]
                if 'n' in d.get('mapas', ''):
                    tn, nm = nt.nodes.new('ShaderNodeTexImage'), nt.nodes.new('ShaderNodeNormalMap')
                    tn.image = imagen(os.path.join(TEX, d['tex'] + '_n.webp'))
                    L(v, tn.inputs[0]), L(tn.outputs[0], nm.inputs[1]), L(nm.outputs[0], pb.inputs['Normal'])
            L(v, ti.inputs[0])
            m2 = nt.nodes.new('ShaderNodeMix')
            m2.data_type, m2.blend_type = 'RGBA', 'MULTIPLY'
            m2.inputs[0].default_value = 1
            m2.inputs[7].default_value = (*color, 1)
            L(ti.outputs[0], m2.inputs[6]), L(m2.outputs[2], mz.inputs[6])
            if d.get('emite'):
                L(ti.outputs[0], pb.inputs['Emission Color'])
                pb.inputs['Emission Strength'].default_value = d['emite'] * .5
        L(mz.outputs[2], pb.inputs['Base Color'])
        pb.inputs['Roughness'].default_value = rug
        pb.inputs['Metallic'].default_value = d.get('metal', 0)
        pb.inputs['Specular IOR Level'].default_value = d.get('f0', .04) / .08
        if d.get('barniz'):
            pb.inputs['Coat Weight'].default_value = 1
            pb.inputs['Coat Roughness'].default_value = .03
            pb.inputs['Roughness'].default_value = .35
    m['material'] = nombre
    _mats[clave] = m
    return m


def cargar(ide, variante=0, nivel=0, pose=None, col=None):
    """Objetos de Blender de una variante y un nivel. pose = {pieza: matriz 4×4 en ejes del juego}."""
    cab, dat = leer(os.path.join(SALIDA, 'modelos', ide + '.bin'))
    col = col or bpy.context.scene.collection
    objs = []
    C = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)
    for e in cab['mallas']:
        if e['lod'] != nivel or (e['variante'] is not None and e['variante'] != variante):
            continue
        P, N, U, K, F = abrir_malla(dat, e)
        if pose and e.get('pieza') in pose:
            M = pose[e['pieza']]
            P, N = P @ M[:3, :3].T + M[:3, 3], N @ M[:3, :3].T
        me = bpy.data.meshes.new(ide + '·' + e['nombre'])
        me.from_pydata((P @ C.T).tolist(), [], F.tolist())
        me.polygons.foreach_set('use_smooth', np.ones(len(F), bool))
        if U is not None:
            me.uv_layers.new(name='UV').data.foreach_set('uv', U[F.ravel()].astype(np.float32).ravel())
        a = me.color_attributes.new('col', 'BYTE_COLOR', 'POINT')
        a.data.foreach_set('color', K.astype(np.float32).ravel())
        me.normals_split_custom_set((N[F.ravel()] @ C.T).tolist())
        me.materials.append(material(e['material'], e.get('tinte'), e.get('textura'), cab.get('materiales', {}).get(e['material'])))
        ob = bpy.data.objects.new(me.name, me)
        for k in ('material', 'pieza', 'textura'):
            if e.get(k):
                ob[k] = e[k]
        ob['suelto'] = ide
        col.objects.link(ob)
        objs.append(ob)
    return cab, objs


def limpia():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)


def escena(suelo='asfalto', sol=(42, 215), entorno=True, fuerza=.32):
    sc = bpy.context.scene
    w = bpy.data.worlds.get('w') or bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    sk, bg, out = nt.nodes.new('ShaderNodeTexSky'), nt.nodes.new('ShaderNodeBackground'), nt.nodes.new('ShaderNodeOutputWorld')
    tipos = [i.identifier for i in sk.bl_rna.properties['sky_type'].enum_items]
    sk.sky_type = next(t for t in ('MULTIPLE_SCATTERING', 'NISHITA', 'SINGLE_SCATTERING') if t in tipos)
    sk.sun_disc = False
    sk.sun_elevation, sk.sun_rotation = math.radians(sol[0]), math.radians(sol[1])
    bg.inputs[1].default_value = fuerza * .32
    nt.links.new(sk.outputs[0], bg.inputs[0]), nt.links.new(bg.outputs[0], out.inputs[0])
    l = bpy.data.lights.new('sol', 'SUN')
    l.energy, l.angle, l.color = 3.6, math.radians(.6), (1, .95, .87)
    s = bpy.data.objects.new('sol', l)
    # azimut medido desde el frente (+z juego = −Y Blender) hacia +x
    a, e = math.radians(sol[1] - 180), math.radians(sol[0])
    d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    s.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    sk.sun_rotation = math.atan2(d.x, d.y)
    sc.collection.objects.link(s)
    me = bpy.data.meshes.new('suelo')
    R = 60
    me.from_pydata([(-R, -R, 0), (R, -R, 0), (R, R, 0), (-R, R, 0)], [], [(0, 1, 2, 3)])
    me.uv_layers.new(name='UV').data.foreach_set('uv', [0, 0, 2 * R, 0, 2 * R, 2 * R, 0, 2 * R])
    a = me.color_attributes.new('col', 'BYTE_COLOR', 'POINT')
    a.data.foreach_set('color', [1.] * 16)
    me.materials.append(material(suelo))
    sc.collection.objects.link(bpy.data.objects.new('suelo', me))
    if entorno:                       # calle: fachadas y árboles fuera de campo, para que haya reflejos
        rng = np.random.default_rng(3)
        for i in range(26):
            an = i / 26 * 2 * math.pi
            r = 24 + rng.uniform(-3, 8)
            h = rng.uniform(7, 19)
            v = [(-3.4, -2, 0), (3.4, -2, 0), (3.4, 2, 0), (-3.4, 2, 0), (-3.4, -2, h), (3.4, -2, h), (3.4, 2, h), (-3.4, 2, h)]
            b = bpy.data.meshes.new('casa')
            b.from_pydata(v, [], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)])
            mt = bpy.data.materials.new('casa')
            mt.use_nodes = True
            c = [(.45, .36, .27), (.5, .46, .4), (.32, .2, .14), (.12, .17, .07), (.4, .4, .4)][i % 5]
            mt.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)
            b.materials.append(mt)
            o = bpy.data.objects.new('casa', b)
            o.location = (r * math.sin(an), r * math.cos(an), 0)
            o.rotation_euler = (0, 0, -an)
            sc.collection.objects.link(o)


def camara(centro, talla, az=35, el=8, dist=1., foco=50, w=640, h=360, ojo=None, mira=None):
    sc = bpy.context.scene
    c = bpy.data.cameras.new('c')
    c.lens, c.sensor_width = foco, 36
    c.clip_start = .02
    o = bpy.data.objects.new('c', c)
    a, e = math.radians(az), math.radians(el)
    if ojo is None:
        fov = 2 * math.atan(18 / foco) * min(1, h / w * 1.6)
        r = dist * talla * .62 / math.tan(fov / 2)
        p = np.array(centro) + r * np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)])
        p[1] = max(p[1], .05)
    else:
        p, centro = np.array(ojo, float), mira
    B = lambda v: Vector((v[0], -v[2], v[1]))
    o.location = B(p)
    o.rotation_euler = (B(centro) - B(p)).to_track_quat('-Z', 'Y').to_euler()
    sc.collection.objects.link(o)
    sc.camera = o


def render(ruta, w=640, h=360, muestras=8, exposicion=0.):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    c = sc.cycles
    c.device, c.samples, c.use_denoising = 'CPU', muestras, True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces, c.transparent_max_bounces, c.glossy_bounces, c.diffuse_bounces = 6, 10, 4, 3
    c.sample_clamp_indirect = 4
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    sc.render.film_transparent = False
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.view_settings.exposure = exposicion
    sc.render.filepath = ruta
    sc.render.image_settings.file_format = 'JPEG' if ruta.endswith('.jpg') else 'PNG'
    bpy.ops.render.render(write_still=True)


def montaje(rutas, salida, foto=None, alto=360, cols=2):
    from PIL import Image
    ims = [Image.open(r).convert('RGB') for r in rutas]
    if foto:
        ims.insert(0, Image.open(foto).convert('RGB'))
    ims = [i.resize((round(i.width * alto / i.height), alto)) for i in ims]
    filas = [ims[i:i + cols] for i in range(0, len(ims), cols)]
    W = max(sum(i.width for i in f) for f in filas)
    S = Image.new('RGB', (W, alto * len(filas)))
    for y, f in enumerate(filas):
        x = 0
        for i in f:
            S.paste(i, (x, y * alto))
            x += i.width
    S.save(salida, quality=88)


def main():
    a = argparse.ArgumentParser()
    a.add_argument('ide')
    for k, v in dict(v='0', n=0, az='35', el='8', d=1., f=50., w=640, h=360, s=8, sep=0.).items():
        a.add_argument('--' + k, type=type(v), default=v)
    a.add_argument('--o'), a.add_argument('--suelo', default='asfalto'), a.add_argument('--foto'), a.add_argument('--cy', type=float), a.add_argument('--cx', type=float, default=0.)
    a.add_argument('--cz', type=float, default=0.), a.add_argument('--pose'), a.add_argument('--exp', type=float, default=0.), a.add_argument('--sol', default='42,215')
    a.add_argument('--talla', type=float), a.add_argument('--cols', type=int, default=2)
    k = a.parse_args()
    limpia()
    vs = [int(x) for x in k.v.split(',')]
    lo, hi = np.full(3, 1e9), np.full(3, -1e9)
    ids = k.ide.split(',')
    if len(ids) == 1:
        ids = ids * len(vs)
    vs = vs * (len(ids) if len(vs) == 1 else 1)
    pose = None
    if k.pose:
        import exterior
        pose = exterior.pose(ids[0], k.pose)
    for i, (d, v) in enumerate(zip(ids, vs)):
        cab, obs = cargar(d, v, k.n, pose)
        dx = (i - (len(ids) - 1) / 2) * k.sep
        for m in cab['mallas']:
            c = np.array(m['caja'])
            lo, hi = np.minimum(lo, c[:3] + (dx, 0, 0)), np.maximum(hi, c[3:] + (dx, 0, 0))
        for o in obs:
            o.location.x += dx
    escena(k.suelo, tuple(map(float, k.sol.split(','))))
    cen, talla = (lo + hi) / 2 + (k.cx, 0, k.cz), k.talla or float(np.linalg.norm(hi - lo))
    if k.cy is not None:
        cen[1] = k.cy
    os.makedirs(QA + '/render', exist_ok=True)
    rutas = []
    azs, els = k.az.split(','), k.el.split(',')
    for i, az in enumerate(azs):
        for c in [o for o in bpy.data.objects if o.type == 'CAMERA']:
            bpy.data.objects.remove(c)
        camara(cen, talla, float(az), float(els[i % len(els)]), k.d, k.f, k.w, k.h)
        r = QA + '/render/%s-%s-%d.png' % (ids[0], az, i)
        render(r, k.w, k.h, k.s, k.exp)
        rutas.append(r)
    sal = k.o or QA + '/render/%s.jpg' % ids[0]
    montaje(rutas, sal, k.foto, k.h, k.cols)
    print(sal)


if __name__ == '__main__':
    main()
