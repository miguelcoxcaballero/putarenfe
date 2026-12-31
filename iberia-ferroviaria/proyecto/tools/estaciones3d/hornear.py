"""Luz difusa del edificio, sondas y panoramas con Cycles. Véase exportar_est.py --luz.

La luz de día excluye el sol directo. El color del material no forma parte del
resultado. Cada pass devuelve irradiancia lineal, no una captura con exposición.
"""
from pathlib import Path
import math
import os
import time
import tempfile
from io import BytesIO

import numpy as np
from PIL import Image
from scipy import ndimage as nd
import taller_est as t
import ver_est as ver
import malla_est as mesh
from exportar_est import Bloque, archivo_bin, escribir

bpy = t.bpy
REFERENCIA = dict(elevacion=50, azimut=200, sol=[7.6,7.1,6.2], cielo=[1.10,1.50,2.20])
CARAS = ['+x','-x','+y','-y','+z','-z']
GAMMA = 2.2


def webp(ruta, a, calidad=90):
    """La matriz lineal tiene el origen abajo. El visor lee texturas RGB sin perfil."""
    if not np.isfinite(a).all():
        raise ValueError(f'Píxeles no finitos en {ruta}')
    escala = max(.001, float(np.quantile(a, .99985))*1.13)
    b = convertir(a, escala)
    buf = BytesIO()
    Image.fromarray(b[::-1]).save(buf, format='WEBP', quality=calidad, method=5)
    escribir(ruta, buf.getvalue())
    return round(escala, 6)


def convertir(a, escala):
    return np.rint(255*np.power(np.clip(a/escala, 0, 1), 1/GAMMA)).astype(np.uint8)


def rgb(im):
    x = np.empty(len(im.pixels), np.float32)
    im.pixels.foreach_get(x)
    w, h = im.size
    return x.reshape(h, w, -1)[:, :, :3].copy()


def conectar(nt, a, b):
    nt.links.new(a, b)


def cielo(dia, reflejo=False):
    """Cielo difuso de fondo. Al hacer el mapa el sol solo participa tras un rebote."""
    e = bpy.context.scene
    for o in list(bpy.data.objects):
        if o.type == 'LIGHT':
            bpy.data.objects.remove(o, do_unlink=True)
    ref = REFERENCIA
    w = bpy.data.worlds.new('Bóveda de referencia')
    e.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes['Background']
    if not dia:
        bg.inputs[1].default_value = 0
        ver.encender(.35)
        return
    ver.lamparas(0)
    el, az = ref['elevacion'], ref['azimut']
    c, s = np.array(ref['cielo']), np.array(ref['sol'])
    hemisferio = nt.nodes.new('ShaderNodeTexCoord')
    z = nt.nodes.new('ShaderNodeSeparateXYZ')
    conectar(nt, hemisferio.outputs['Generated'], z.inputs[0])
    # La luz de suelo simula el terreno exterior que no se modela.
    suelo = (c + s * math.sin(math.radians(el))) * .175 / math.pi
    N = t._Nodos(nt)
    conectar(nt, N.mezcla(N.m('LESS_THAN', z.outputs[2], -.001), tuple(c/math.pi), tuple(suelo)), bg.inputs[0])
    l = bpy.data.lights.new('Sol de referencia', 'SUN')
    l.energy, l.color, l.angle = float(s.max()), tuple(s/s.max()), math.radians(.8)
    o = bpy.data.objects.new('Sol de referencia', l)
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = t.Vector(t.P(*ver.direccion_sol(el, az))).to_track_quat('Z','Y')
    e.collection.objects.link(o)
    if not reflejo:
        l.use_nodes = True
        nt = l.node_tree
        light = nt.nodes.new('ShaderNodeLightPath')
        cond = nt.nodes.new('ShaderNodeMath')
        cond.operation = 'GREATER_THAN'
        cond.inputs[1].default_value = 1.5
        conectar(nt, light.outputs['Ray Depth'], cond.inputs[0])
        em = next(n for n in nt.nodes if n.type == 'EMISSION')
        conectar(nt, cond.outputs[0], em.inputs[1])


def material(tipo, imagen=None):
    """Material rápido para rebotes. Un color lineal por triángulo, sin cocer las texturas."""
    m = bpy.data.materials.new('Luz · '+tipo)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    sal = nt.nodes.new('ShaderNodeOutputMaterial')
    dif = nt.nodes.new('ShaderNodeBsdfTransparent' if tipo == 'vidrio' else 'ShaderNodeBsdfDiffuse')
    if tipo != 'sondas':
        color = nt.nodes.new('ShaderNodeVertexColor')
        color.layer_name = 'Albedo'
        conectar(nt, color.outputs['Color'], dif.inputs[0])
    else:
        dif.inputs[0].default_value = (1,1,1,1)
    conectar(nt, dif.outputs[0], sal.inputs[0])
    if imagen is not None:
        tex = nt.nodes.new('ShaderNodeTexImage')
        tex.image = imagen
        nt.nodes.active = tex
    return m


def construir(nombre, P, color=None, uv=None, tipo='obra', forma=None):
    """Una malla por lámina, con un único material. P son esquinas de triángulos."""
    me = bpy.data.meshes.new(nombre)
    xyz = P.reshape(-1,3)
    v = np.stack([xyz[:,0],-xyz[:,2],xyz[:,1]],axis=1).astype('f4')
    n=len(xyz)
    me.vertices.add(n)
    me.vertices.foreach_set('co', v.ravel())
    me.loops.add(n)
    me.loops.foreach_set('vertex_index', np.arange(n,dtype='i4'))
    me.polygons.add(n//3)
    me.polygons.foreach_set('loop_start', np.arange(0,n,3,dtype='i4'))
    me.update(calc_edges=True)
    im = None
    if color is not None:
        a = me.color_attributes.new(name='Albedo',type='FLOAT_COLOR',domain='POINT')
        c = np.ones((n//3,4),dtype='f4')
        c[:,:3] = color
        a.data.foreach_set('color', np.repeat(c,3,axis=0).ravel())
    if uv is not None:
        me.uv_layers.new(name='Irradiancia').data.foreach_set('uv',np.asarray(uv,'f4').ravel())
        im = bpy.data.images.new(nombre,width=forma[0],height=forma[1],alpha=False,float_buffer=True)
        im.colorspace_settings.name='Non-Color'
    me.materials.append(material(tipo,im))
    o = bpy.data.objects.new(nombre,me)
    bpy.context.scene.collection.objects.link(o)
    if tipo=='sondas':
        o.visible_camera = o.visible_shadow = o.visible_glossy = o.visible_transmission = o.visible_diffuse = False
    return o, im


def reducir(piezas, n, lado):
    """Construye la misma envolvente de la estación sin relieves ni caras minúsculas ocultas."""
    grupos = {}
    for p in piezas:
        if p.get('movil') is not None:
            continue
        d = t.ficha_material(p['material'])
        vidrio = d.get('clase') == 'vidrio'
        k = -2 if vidrio else p['lamina']
        if vidrio or d.get('clase') in ('emisor', 'pantalla'):
            if not vidrio:
                continue
        rgb = np.array(d.get('media', d['color'])) * (p.get('tinte') or [1,1,1])
        if vidrio:
            rgb = np.clip(np.array(d['color'])*math.sqrt(d.get('transmite',.8)),.035,.995)
        else:
            rgb = np.clip(rgb,.008,.91)
        P = p['P'].astype('f4')
        if not len(P):
            continue
        if k < 0:
            # Tornillería y aristas de perfiles de menos de 25 cm² no
            # introducen sombras resolubles a 3–5 píxeles por metro.
            A = np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0])
            P = P[np.einsum('ij,ij->i', A,A) > .005**2]
            if not len(P):
                continue
        if 'M' in p:
            Q = p['M'].astype('f4')
            P = (np.einsum('bij,tkj->btki',Q[:,:3,:3],P)+Q[:,None,None,:3,3]).reshape(-1,3,3)
        g = grupos.setdefault(k, ([], [], []))
        g[0].append(P)
        g[1].append(np.broadcast_to(rgb.astype('f4'),(len(P),3)))
        if k >= 0:
            g[2].append(p['L'])
    bpy.data.collections['estacion'].hide_render = True
    superficies=[]
    for k in sorted(grupos):
        P,C,U = grupos[k]
        objeto = construir('Obra · '+str(k),np.concatenate(P),np.concatenate(C),np.concatenate(U) if U else None,
                            tipo='vidrio' if k==-2 else 'obra',forma=(lado,lado))
        if k >= 0:
            superficies.append(objeto)
    return superficies


def cocer(objeto, margen=2):
    o, im = objeto
    for q in list(bpy.context.selected_objects):
        q.select_set(False)
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    op = bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},
                             use_clear=True,margin=margen,margin_type='EXTEND',target='IMAGE_TEXTURES')
    if op != {'FINISHED'}:
        raise RuntimeError('No se pudo hornear '+o.name)
    a = rgb(im)*np.pi
    return np.maximum(a,0)


def sondas(E,paso):
    """Un triángulo por dirección. Su centro coincide con el centro exacto de un téxel."""
    pos = []
    for r in E.andenes+E.vestibulos+E.cubiertas:
        x,z,w,d = (r.get(k,0) for k in ('x','z','w','d'))
        ang = math.radians(r.get('angle',0))
        c,s = abs(math.cos(ang)), abs(math.sin(ang))
        dx,dz = (c*w+s*d)/2, (s*w+c*d)/2
        pos.extend([(x-dx,z-dz),(x+dx,z+dz)])
    if not pos:
        pos = [(-12,-12),(12,12)]
    lim = np.array(pos)
    x0,z0 = (np.floor(lim.min(0)/paso)-1)*paso
    x1,z1 = (np.ceil(lim.max(0)/paso)+1)*paso
    nx,nz = int(round((x1-x0)/paso))+1,int(round((z1-z0)/paso))+1
    alturas = [dict(nivel=r['id'],y=round(r['y']+a,4)) for r in sorted(E.niveles.values(),key=lambda r:r['y']) for a in (.6,2.,5.)]
    cab = dict(version=1,origen=[x0,z0],paso=[paso,paso],nx=nx,nz=nz,alturas=alturas,direcciones=CARAS,gamma=GAMMA)
    nh=len(alturas)
    h,z,x = np.indices((nh,nz,nx))
    pisos = np.array([a['y'] for a in alturas])
    C = np.stack((x0+x*paso,pisos[h],z0+z*paso),axis=-1).reshape(-1,3)
    normales = np.repeat(np.eye(3),2,axis=0)
    normales[1::2]*=-1
    u = np.eye(3)[[1,1,2,2,0,0]]
    v = np.cross(normales,u)
    esquema = np.stack((-u-v,u-v,2*v),axis=1)*.008+normales[:,None,:]*.025
    P = (C[:,None,None,:]+esquema[None]).reshape(-1,3,3)
    # Vecinos en la textura = vecinos en el espacio, nunca distintas caras.
    # Orden en la textura: dirección, alto, z, x.
    P = P.reshape(-1,6,3,3).transpose(1,0,2,3).reshape(-1,3,3)
    w,h = nx*6,nz*nh
    i = np.arange(len(P))
    uv = (np.column_stack([i%w,i//w])[:,None,:]+[[.02,.08],[.98,.08],[.50,.98]])/[w,h]
    return construir('Sondas',P,uv=uv,tipo='sondas',forma=(w,h)),cab


def combinar_sondas(ruta,cab,capas):
    bloque=Bloque()
    nx,nz,nh=cab['nx'],cab['nz'],len(cab['alturas'])
    energia=0
    for nombre in ('dia','art'):
        a=capas[nombre].reshape(6,nh,nz,nx,3).transpose(1,2,3,0,4)
        # Rechazo de rayos atípicos y filtrado muy local de los seis hemisferios.
        m=nd.median_filter(a,size=(1,3,3,1,1),mode='nearest')
        a=.72*np.minimum(a,2.2*m+.15)+.28*m
        energia=energia+a.mean((3,4))
        escala=max(.03,float(np.quantile(a,.9995))*1.13)
        cab['escala_'+nombre]=round(escala,6)
        cab[nombre]=bloque.poner(convertir(a,escala))
    cab['valida']=bloque.poner((energia>1e-5).astype('u1')*255)
    escribir(ruta/'sondas.bin',archivo_bin(b'TFS1',cab,bloque.datos))
    return 'sondas.bin'


def hornear(E,piezas,ruta,op):
    if op.laminas < 1 or op.laminas > 4 or op.hilos<1 or op.muestras<1:
        raise ValueError('Número de láminas, muestras o hilos incorrecto')
    ruta = Path(ruta)
    ruta.mkdir(parents=True,exist_ok=True)
    informe = mesh.empaquetar(piezas,op.laminas,op.lado)
    print('UV1', informe,flush=True)
    inicio=time.monotonic()
    rebotes=getattr(op,'rebotes',4)
    muestras_sonda=max(op.muestras,getattr(op,'muestras_sonda',24))
    e = ver.motor(op.lado,op.lado,op.muestras,op.hilos,rebotes)
    e.render.use_persistent_data=True
    e.cycles.use_adaptive_sampling=False
    e.cycles.sample_clamp_indirect=6.
    e.cycles.use_denoising=False
    e.cycles.seed=27
    objetos=reducir(piezas,informe['laminas'],op.lado)
    prototipo,cab=sondas(E,getattr(op,'paso',4.))
    print('Escena reducida',len(objetos),'láminas,',len(cab['alturas'])*cab['nz']*cab['nx'],'sondas',flush=True)
    ficha=dict(luz=dict(laminas=[{} for _ in objetos],referencia=REFERENCIA,
                         motor='Cycles',muestras=op.muestras,muestras_sonda=muestras_sonda,rebotes=rebotes,lado=op.lado,uv=informe))
    capas={}
    for nombre in ('dia','art'):
        cielo(nombre=='dia')
        for k,objet in enumerate(objetos):
            e.cycles.samples=op.muestras
            a=cocer(objet)
            a=nd.gaussian_filter(a,(.64,.64,0),mode='nearest')
            archivo=f'luz-{nombre}-{k}.webp'
            h=ficha['luz']['laminas'][k]
            h[nombre]=archivo
            h['escala_'+nombre]=webp(ruta/archivo,a)
            print(archivo, np.round(np.percentile(a,[25,50,80,95,99,100]),4), round(time.monotonic()-inicio,1),'s',flush=True)
        e.cycles.samples=muestras_sonda
        capas[nombre]=cocer(prototipo,0)
        print('Sondas',nombre,np.round(np.percentile(capas[nombre],[0,20,50,90,100]),4),round(time.monotonic()-inicio,1),'s',flush=True)
    ficha['sondas']=combinar_sondas(ruta,cab,capas)
    if not np.any(capas['dia']>0):
        raise ValueError('Sondas sin luz diurna')
    return ficha
