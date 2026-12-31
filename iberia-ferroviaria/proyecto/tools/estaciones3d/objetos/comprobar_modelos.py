"""Verificación local de geometría y materiales en Blender 5, sin instalar complementos.

Render opcional. Se escribe fuera de la distribución; nunca se usa como textura en el juego.
"""
import argparse
import os
from pathlib import Path
import math
import numpy as np
import bpy
from mathutils import Vector
from generar import RAIZ, TEXTURAS, leer


def material(nombre, color=(1.,1.,1.), textura=None):
    k = (nombre, tuple(color), textura)
    if k in materiales:
        return materiales[k]
    m = materiales[k] = bpy.data.materials.new(str(nombre))
    m.use_nodes = True
    b = m.node_tree
    p = b.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (*color, 1)
    if nombre == 'vidrio':
        p.inputs['Roughness'].default_value = .072
        p.inputs['Base Color'].default_value = (.78,.935,.968,1)
        p.inputs['Transmission Weight'].default_value = .68
        p.inputs['Alpha'].default_value = .33
    elif nombre == 'lampara':
        p.inputs['Emission Color'].default_value = (*color, 1)
        p.inputs['Emission Strength'].default_value = 5
    elif textura:
        def mapa(sufijo):
            n = b.nodes.new('ShaderNodeTexImage')
            n.image = bpy.data.images.load(str(Path(TEXTURAS) / f'{textura}{sufijo}.webp'), check_existing=True)
            if sufijo:
                n.image.colorspace_settings.name = 'Non-Color'
            return n
        c = mapa('')
        b.links.new(c.outputs['Color'], p.inputs['Base Color'])
        b.links.new(c.outputs['Alpha'], p.inputs['Alpha'])
        if (Path(TEXTURAS) / f'{textura}_o.webp').exists():
            orm = mapa('_o')
            rgb = b.nodes.new('ShaderNodeSeparateColor')
            b.links.new(orm.outputs['Color'], rgb.inputs[0])
            b.links.new(rgb.outputs[1], p.inputs['Roughness'])
            b.links.new(rgb.outputs[2], p.inputs['Metallic'])
        if (Path(TEXTURAS) / f'{textura}_n.webp').exists():
            r = mapa('_n')
            normal = b.nodes.new('ShaderNodeNormalMap')
            b.links.new(r.outputs['Color'], normal.inputs['Color'])
            b.links.new(normal.outputs['Normal'], p.inputs['Normal'])
    return m


def presta(nombre, x, z, y=0, angulo=0, variante=None):
    cab, ms = leer(RAIZ / f'{nombre}.bin')
    n = 0
    v = variante or (cab.get('variantes') or [{}])[0].get('id')
    for m, g in ms:
        if m['lod'] != 0 or m.get('variante') not in (v,None):
            continue
        me = bpy.data.meshes.new(m.get('pieza') or nombre)
        # Marcos de Tres y de Blender. La transformación conserva la orientación.
        P,N = [a[:,[0,2,1]] * [1,-1,1] for a in (g['P'],g['N'])]
        me.from_pydata(P.tolist(), [], g['F'].tolist())
        assert not me.validate(verbose=False), m['nombre']
        me.update()
        for f in me.polygons:
            f.use_smooth = True
        me.normals_split_custom_set_from_vertices(N.tolist())
        uv = me.uv_layers.new(name='UVMap')
        uv.data.foreach_set('uv', np.ascontiguousarray(g['UV'][g['F'].ravel()], dtype=np.float32).ravel())
        me.materials.append(material(m['material'], m.get('tinte') or [1,1,1], m.get('textura')))
        obj = bpy.data.objects.new(m['nombre'], me)
        bpy.context.collection.objects.link(obj)
        obj.location = (x, -z, y)
        obj.rotation_euler.z = math.radians(angulo)
        n += len(g['F'])
    return n


def apunta(ob, donde):
    ob.rotation_euler = (Vector(donde)-ob.location).to_track_quat('-Z','Y').to_euler()


def mostrar(ruta, zona, muestras, ancho):
    sc=bpy.context.scene
    bpy.ops.mesh.primitive_cube_add(size=2,location=(0,0,-.08))
    p=bpy.context.object
    p.scale=(18,18,.08)
    p.data.materials.append(material('hormigon',(.335,.339,.349)))
    for x,y,z,w,h,energia,color in [(-3,-2,6,9,3,1550,(1.,.945,.849)),
                                   (1,5,4,8,2,2020,(.82,.9,1.)),(6,-6,3,3,5,550,(1.,.951,.873))]:
        bpy.ops.object.light_add(type='AREA',location=(x,y,z))
        l=bpy.context.object
        l.data.energy=energia
        l.data.shape='RECTANGLE'
        l.data.size=w
        l.data.size_y=h
        l.data.color=color
        apunta(l,(0,0,.7))
    sc.world=bpy.data.worlds.new('Sala')
    sc.world.use_nodes=True
    sc.world.node_tree.nodes.get('Background').inputs[0].default_value=(.24,.26,.29,1)
    vistas={'viajeros':((4.36,-7.07,2.598),(.05,0,.99),45),
            'taxis':((6.3,-8.7,3.407),(.1,.06,.801),42),
            'control':((3.11,-5.62,2.42),(.14,0,.93),46),
            'detalle':((.8,-1.75,1.403),(-.22,0,1.03),44)}
    eye, mira, lente=vistas[zona]
    bpy.ops.object.camera_add(location=eye)
    cam=sc.camera=bpy.context.object
    cam.data.lens=lente
    apunta(cam,mira)
    sc.render.engine='CYCLES'
    sc.cycles.samples=muestras
    sc.cycles.max_bounces=4
    sc.cycles.use_denoising=True
    sc.render.threads_mode='FIXED'
    sc.render.threads=1
    sc.render.resolution_x=ancho
    sc.render.resolution_y=int(ancho*.614)
    sc.render.resolution_percentage=100
    sc.render.image_settings.file_format='PNG'
    sc.render.filepath=str(ruta)
    bpy.ops.render.render(write_still=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--zona',default='viajeros',choices=['viajeros','control','detalle','taxis','todos'])
    parser.add_argument('--salida',default=os.environ.get('TENFE_QA','/tmp'))
    parser.add_argument('--muestras',type=int,default=5)
    parser.add_argument('--ancho',type=int,default=1056)
    parser.add_argument('--blend',action='store_true')
    a=parser.parse_args()
    ruta=Path(a.salida).resolve()
    ruta.mkdir(exist_ok=True,parents=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if a.zona=='todos':
        archivos=sorted(RAIZ.glob('*.bin'))
        total=sum(presta(p.stem,(i%7)*4,(i//7)*7) for i,p in enumerate(archivos))
        print(f'{len(archivos)} objetos. Blender ha validado {total} triángulos del nivel alto')
        return
    if a.zona=='viajeros':
        presta('banco-anden',-1.88,.16)
        presta('papelera',-.35,.15)
        presta('expendedora-tenfe',.654,0,variante='nueva')
        presta('expendedora-rodalies',1.669,0)
        presta('reloj-doble',-.271,-.817,3.126)
        presta('bolardo',2.254,.684)
    elif a.zona=='control':
        presta('escaner-equipajes',-.544,.27)
        presta('arco-detector',.735,.139)
        presta('torno-paso',1.982,.07)
        presta('poste-cinta',.103,.058)
    elif a.zona=='taxis':
        presta('taxi-madrid',1.669,.356,angulo=7)
        presta('taxi-barcelona',-1.727,-.11,angulo=183)
    else:
        presta('expendedora-tenfe',-.474,.043,variante='nueva')
        presta('torno-paso',.641,-.17)
    mostrar(ruta/f'{a.zona}.png',a.zona,a.muestras,a.ancho)
    if a.blend:
        bpy.ops.file.pack_all()
        bpy.ops.wm.save_as_mainfile(filepath=str(ruta/f'{a.zona}.blend'))


materiales={}
if __name__=='__main__':
    main()
