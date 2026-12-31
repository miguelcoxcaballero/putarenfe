"""Vistas rápidas con Cycles para mirar el modelado antes de hornear."""
import math
import numpy as np
import bpy


def limpiar():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def a_blender(v):
    return np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)


def malla_bl(m, desp=(0, 0, 0), color=(.6, .6, .6), rug=.8, textura=True, nombre='m', suave=True):
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(a_blender(m.v + np.array(desp)).tolist(), [], m.caras)
    if suave:
        me.shade_smooth()
    if m.uvs:
        u = me.uv_layers.new(name='UV')
        u.data.foreach_set('uv', np.array([m.vt[k] for c in m.uvs for k in c], np.float32).ravel())
    ob = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(ob)
    mt = bpy.data.materials.new(nombre)
    mt.use_nodes = True
    nt = mt.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value = rug
    b.inputs['Base Color'].default_value = (*color, 1)
    if textura and m.textura and m.uvs:
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(m.textura, check_existing=True)
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        if m.zona == 'pelo':
            nt.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
        if m.normal:
            t2 = nt.nodes.new('ShaderNodeTexImage')
            t2.image = bpy.data.images.load(m.normal, check_existing=True)
            t2.image.colorspace_settings.name = 'Non-Color'
            nm = nt.nodes.new('ShaderNodeNormalMap')
            nt.links.new(t2.outputs['Color'], nm.inputs['Color'])
            nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    me.materials.append(mt)
    return ob


def escena(centro=(0, 0, .9), dist=4.6, acimut=25, alto=1.35, fov=35, tam=(1200, 700), muestras=20, ruta='/tmp/x.png', suelo=True):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.samples = muestras
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 3
    s.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w')
    w.use_nodes = True
    s.world = w
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value = (.75, .8, .88, 1)
    bg.inputs[1].default_value = .75
    l = bpy.data.lights.new('sol', 'SUN')
    l.energy = 2.6
    l.angle = .12
    lo = bpy.data.objects.new('sol', l)
    lo.rotation_euler = (math.radians(48), math.radians(12), math.radians(32))
    s.collection.objects.link(lo)
    if suelo:
        bpy.ops.mesh.primitive_plane_add(size=40)
    c = bpy.data.cameras.new('c')
    c.angle = math.radians(fov)
    co = bpy.data.objects.new('c', c)
    a = math.radians(acimut)
    co.location = (centro[0] + math.sin(a) * dist, centro[1] - math.cos(a) * dist, alto)
    from mathutils import Vector
    d = Vector(centro) - co.location
    co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    s.collection.objects.link(co)
    s.camera = co
    s.render.resolution_x, s.render.resolution_y = tam
    s.render.filepath = ruta
    bpy.ops.render.render(write_still=True)
