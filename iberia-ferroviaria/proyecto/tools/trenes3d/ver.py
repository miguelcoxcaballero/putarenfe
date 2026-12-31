"""Renders de revisión con Cycles (CPU) a partir de los .malla ya exportados.

    /home/user/herramientas/turno.sh python3 ver.py s103 [opciones]

  --nivel cerca|medio|lejano     (cerca)
  --vistas 34,34d,trasera,lateral,frontal,bogie,puerta,techo,morro,interior,noche,foto:nombre
  --vehiculo cabeza              un solo vehículo; sin él, compone la formación
  --coches 3                     cuántos coches de la formación (con cabeza delante)
  --librea ruta.webp             (por defecto, la primera de modelos/<id>/libreas; si no hay, plantilla lisa)
  --muestras 32  --ancho 1280  --salida /home/user/qa/trenes/<id>
  --blend /tmp/s103.blend --vistas '' --coches 0      (formación completa, sin render)
  --carga .5      (fracción de TEU en los portacontenedores)
  --foto cam.json foto.jpg       cámara ajustada con foto.py: render superpuesto y lado a lado

Todas las vistas se hacen en una sola ejecución de Blender: agrúpalas.
"""
import argparse
import json
import math
import os
import sys
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from exportar import leer, SALIDA, matriz, matrices             # noqa: E402
from _malla import CLASES                              # noqa: E402


def a_blender(P):
    P = np.asarray(P, float)
    return np.stack([P[..., 0], -P[..., 2], P[..., 1]], -1)


class Estudio:
    def __init__(self, ancho=1280, alto=720, muestras=32, hilos=1, noche=False, cielo=None):
        import bpy
        self.bpy = bpy
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.e = e = bpy.context.scene
        e.render.engine = 'CYCLES'
        e.cycles.device = 'CPU'
        e.cycles.samples = muestras
        e.cycles.use_denoising = True
        e.cycles.max_bounces = 6
        e.cycles.transparent_max_bounces = 12
        e.cycles.caustics_reflective = e.cycles.caustics_refractive = False
        e.render.threads_mode, e.render.threads = 'FIXED', hilos
        e.render.resolution_x, e.render.resolution_y = ancho, alto
        e.view_settings.view_transform = 'AgX'
        try:
            e.view_settings.look = 'AgX - Medium High Contrast'
        except TypeError:
            pass
        self.noche, self.mats = noche, {}
        self.coleccion=e.collection
        self.extremo='D'
        self._mundo(cielo)
        cam = bpy.data.cameras.new('cam')
        self.cam = bpy.data.objects.new('cam', cam)
        e.collection.objects.link(self.cam)
        e.camera = self.cam

    def _mundo(self, cielo):
        b = self.bpy
        w = b.data.worlds.new('m')
        self.e.world = w
        w.use_nodes = True
        nt = w.node_tree
        bg = nt.nodes['Background']
        # cielo de estudio: claro arriba, horizonte medio, suelo oscuro; da
        # líneas de reflejo limpias en la chapa
        geo = nt.nodes.new('ShaderNodeTexCoord')
        sep = nt.nodes.new('ShaderNodeSeparateXYZ')
        r = nt.nodes.new('ShaderNodeValToRGB')
        nt.links.new(geo.outputs['Generated'], sep.inputs[0])
        nt.links.new(sep.outputs['Z'], r.inputs[0])
        cr = r.color_ramp
        cr.elements[0].position, cr.elements[0].color = 0., (.05, .05, .052, 1)
        cr.elements[1].position, cr.elements[1].color = 1., (.95, 1.0, 1.08, 1)
        for p, c in ((.0, .10), (.02, .42), (.18, .78), (.45, 1.)):
            q = cr.elements.new(p)
            q.color = (c * .97, c, c * 1.04, 1)
        nt.links.new(r.outputs[0], bg.inputs[0])
        bg.inputs[1].default_value = .02 if self.noche else .95
        sol = b.data.lights.new('sol', 'SUN')
        sol.energy, sol.angle = (.02 if self.noche else 2.6), math.radians(4)
        o = b.data.objects.new('sol', sol)
        o.rotation_euler = (math.radians(-50), 0, math.radians(34))
        self.e.collection.objects.link(o)
        self.sol = o

    def suelo(self, largo=60, vias=True, galga=1435):
        b = self.bpy
        me = b.data.meshes.new('suelo')
        me.from_pydata([(-60, 60, -.2), (-60, -largo - 60, -.2), (60, -largo - 60, -.2), (60, 60, -.2)], [], [(0, 1, 2, 3)])
        o = b.data.objects.new('suelo', me)
        m = b.data.materials.new('suelo')
        m.use_nodes = True
        nt = m.node_tree
        bs = nt.nodes['Principled BSDF']
        n = nt.nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = 14.
        rr = nt.nodes.new('ShaderNodeValToRGB')
        rr.color_ramp.elements[0].color, rr.color_ramp.elements[1].color = (.10, .095, .088, 1), (.24, .23, .21, 1)
        tc = nt.nodes.new('ShaderNodeTexCoord')
        nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
        nt.links.new(n.outputs[0], rr.inputs[0])
        nt.links.new(rr.outputs[0], bs.inputs['Base Color'])
        bs.inputs['Roughness'].default_value = .95
        me.materials.append(m)
        self.e.collection.objects.link(o)
        if vias:
            for s in (-1, 1):
                self.caja(s * (galga + 73) / 2000, -.086, largo / 2 - 10, .072, .172, largo + 60, (.22, .13, .09), .6)
                self.caja(s * (galga + 73) / 2000, -.006, largo / 2 - 10, .05, .013, largo + 60, (.5, .5, .5), .3, 1.)
            for i in range(int((largo + 40) / .6)):
                self.caja(0, -.2, -20 + i * .6, 2.6, .12, .26, (.33, .32, .3), .9, unico='traviesa')

    def caja(self, x, y, z, sx, sy, sz, color, rug, metal=0., unico=None):
        b = self.bpy
        k = unico or 'caja%s' % (color,)
        if k not in self.mats:
            m = b.data.materials.new(k)
            m.use_nodes = True
            p = m.node_tree.nodes['Principled BSDF']
            p.inputs['Base Color'].default_value = (*color, 1)
            p.inputs['Roughness'].default_value, p.inputs['Metallic'].default_value = rug, metal
            self.mats[k] = m
        v = [(x + a * sx / 2, -(z + c * sz / 2), y + d * sy / 2) for a in (-1, 1) for c in (-1, 1) for d in (-1, 1)]
        me = b.data.meshes.new('caja')
        me.from_pydata(v, [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
        me.materials.append(self.mats[k])
        o = b.data.objects.new('caja', me)
        self.e.collection.objects.link(o)
        return o

    def material(self, clase, librea):
        apagado = (clase=='faro' and self.extremo!='D') or (clase=='piloto' and self.extremo!='T')
        k = 'mat ' + clase + (' apagado' if apagado else '')
        if k in self.mats:
            return self.mats[k]
        b, d = self.bpy, CLASES[clase]
        m = b.data.materials.new(k)
        m.use_nodes = True
        nt = m.node_tree
        p = nt.nodes['Principled BSDF']
        a = nt.nodes.new('ShaderNodeAttribute')
        a.attribute_name = 'color'
        sal = a.outputs['Color']
        if d.get('textura') and librea:
            im = b.data.images.get(os.path.basename(librea)) or b.data.images.load(librea)
            t = nt.nodes.new('ShaderNodeTexImage')
            t.image = im
            mx = nt.nodes.new('ShaderNodeVectorMath')
            mx.operation = 'MULTIPLY'
            nt.links.new(t.outputs['Color'], mx.inputs[0])
            nt.links.new(sal, mx.inputs[1])
            sal = mx.outputs[0]
        nt.links.new(sal, p.inputs['Base Color'])
        p.inputs['Roughness'].default_value, p.inputs['Metallic'].default_value = d['rugosidad'], d['metal']
        if clase == 'carroceria':
            p.inputs['Coat Weight'].default_value, p.inputs['Coat Roughness'].default_value = .55, .06
        if d.get('transparente'):
            p.inputs['Alpha'].default_value = d['opacidad'] if not self.noche or clase != 'vidrio' else .35
        if 'emision' in d and not apagado:
            encendido = {'faro': (14., 1.2), 'piloto': (5., .5), 'interior_luz': (3.5, 1.2), 'luz_puerta': (2., .6)}[clase][0 if self.noche else 1]
            p.inputs['Emission Color'].default_value = (*d['emision'], 1)
            p.inputs['Emission Strength'].default_value = encendido
        self.mats[k] = m
        return m

    def poner(self, grupos, librea, M=None, nombre='pieza'):
        b = self.bpy
        for i, g in enumerate(grupos):
            clave = (id(g['P']),self.extremo if g['clase'] in ('faro','piloto') else '')
            me = self.mats.get(clave)
            if me is None:
                me = b.data.meshes.new(nombre + ' ' + g['clase'])
                F, P = g['F'], a_blender(g['P'])
                me.vertices.add(len(P))
                me.vertices.foreach_set('co', P.astype(np.float32).ravel())
                me.loops.add(F.size)
                me.loops.foreach_set('vertex_index', F.ravel().astype(np.int32))
                me.polygons.add(len(F))
                me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype=np.int32))
                if g['U'] is not None:
                    uv = me.uv_layers.new(name='uv')
                    q = g['U'][F.ravel()].copy()
                    q[:, 1] = 1 - q[:, 1]
                    uv.data.foreach_set('uv', q.astype(np.float32).ravel())
                ca = me.color_attributes.new('color', 'BYTE_COLOR', 'POINT')
                ca.data.foreach_set('color_srgb', np.c_[g['C'], np.ones(len(P))].astype(np.float32).ravel())
                me.update(calc_edges=True)
                me.validate(clean_customdata=False)
                me.normals_split_custom_set_from_vertices(a_blender(g['N']).astype(np.float32))
                me.materials.append(self.material(g['clase'], librea))
                self.mats[clave] = me
            o = b.data.objects.new(nombre, me)
            if M is not None:
                from mathutils import Matrix
                B = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1.]])
                o.matrix_world = Matrix((B @ M @ np.linalg.inv(B)).tolist())
            self.coleccion.objects.link(o)

    def coche(self, n, vid, v, M):
        """Orden del tren en el explorador y puntos de vista del visor web."""
        from mathutils import Vector
        b=self.bpy
        self.coleccion=b.data.collections.new(f'{n+1:02} · {vid}')
        self.e.collection.children.link(self.coleccion)
        self.coleccion['vehiculo']=vid
        self.coleccion['longitud']=float(v['largo'])
        for cam in v.get('interiores',()):
            def vector(p):
                return Vector(a_blender((M @ np.array([*p,1.]))[:3]).tolist())
            ojo,objetivo=vector(cam['ojo']),vector(cam['mira'])
            datos=b.data.cameras.new(cam['nombre'])
            c=b.data.objects.new(f"{n+1:02} · {cam['nombre']}",datos)
            c.location=ojo
            c.rotation_euler=(objetivo-ojo).to_track_quat('-Z','Y').to_euler()
            datos.sensor_fit='VERTICAL'
            datos.lens=.5*datos.sensor_height/math.tan(math.radians(cam['fov']*.5))
            datos.clip_start,datos.clip_end=.022,800.
            datos.display_size=.16
            self.coleccion.objects.link(c)

    def guardar(self,ruta,ficha):
        """Archivo editable autónomo. Las instancias conservan datos enlazados."""
        self.e.name=ficha['nombre']
        self.e.unit_settings.system='METRIC'
        self.e['ficha']=ficha['id']
        self.e['ancho_de_via_mm']=ficha.get('ancho_via',1435)
        self.mira((-7.2,1.9,-8.5),(-.1,1.75,4.6),42)
        b=self.bpy
        for im in b.data.images:
            if im.source=='FILE' and im.has_data and not im.packed_file:
                im.pack()
        ruta=os.path.abspath(ruta)
        os.makedirs(os.path.dirname(ruta),exist_ok=True)
        if not ruta.lower().endswith('.blend'):
            raise ValueError('Usa un archivo con extensión .blend')
        b.ops.wm.save_as_mainfile(filepath=ruta,compress=True)
        print('Escena de Blender',ruta)

    # --- cámaras (posición y objetivo en ejes del juego) ------------------
    def mira(self, pos, a, focal=50., orto=None):
        from mathutils import Vector
        c = self.cam
        p, q = Vector(a_blender(pos).tolist()), Vector(a_blender(a).tolist())
        c.location = p
        c.rotation_euler = (q - p).to_track_quat('-Z', 'Y').to_euler()
        if orto:
            c.data.type, c.data.ortho_scale = 'ORTHO', orto
        else:
            c.data.type, c.data.lens = 'PERSP', focal
        c.data.clip_start, c.data.clip_end = .05, 500
        c.data.shift_x = c.data.shift_y = 0
        # el sol, siempre del lado de la cámara y algo por delante
        self.sol.rotation_euler = (math.radians(-50), 0, math.radians(34 if pos[0] <= 0 else -34))

    def mira_foto(self, camara):
        from mathutils import Matrix
        B = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0.]])
        M = np.eye(4)
        M[:3, :3], M[:3, 3] = B @ camara.R, B @ camara.pos
        c = self.cam
        c.matrix_world = Matrix(M.tolist())
        c.data.type, c.data.sensor_fit, c.data.sensor_width = 'PERSP', 'HORIZONTAL', 36.
        c.data.lens = camara.f / camara.tam[0] * 36.
        c.data.clip_start, c.data.clip_end = .05, 500

    def hacer(self, ruta, tam=None, transparente=False):
        r = self.e.render
        if tam:
            r.resolution_x, r.resolution_y = tam
        r.film_transparent = transparente
        r.filepath = ruta
        r.image_settings.file_format = 'PNG'
        self.bpy.ops.render.render(write_still=True)
        print('render', ruta, flush=True)


def componer(ficha, cab, coches=None, vehiculo=None):
    """[(vehículo, matriz)] de la formación, con el último coche girado."""
    if vehiculo:
        return [(vehiculo, np.eye(4), dict(pantos=['arriba']))]
    F = ficha['formacion']
    if coches and coches < len(F):
        F = F[:coches]
    r, z = [], 0.
    for i, c in enumerate(F):
        L = next(v['largo'] for v in ficha['vehiculos'] if v['id'] == c['vehiculo'])
        g = bool(c.get('girado'))
        r.append((c['vehiculo'], matriz(dict(z=z + (L if g else 0), giro=180 if g else 0)), c))
        z += L + c.get('hueco', ficha.get('separacion', .5))
    return r


def cargar(estudio, mid, nivel, librea, coches=None, vehiculo=None, carpeta=None, abierta=0., carga=1.):
    base = os.path.join(carpeta or SALIDA, mid)
    ficha = json.load(open(os.path.join(base, 'ficha.json'), encoding='utf8'))
    cab, ma = leer(os.path.join(base, nivel + '.malla'))
    F = componer(ficha, cab, coches, vehiculo)
    por_id={v['id']:v for v in ficha['vehiculos']}
    plataformas=sum(bool(por_id[vid].get('contenedores')) for vid,_,_ in F)
    usados=int(np.clip(carga,0.,1.)*3*plataformas+.5)
    colocados=indice=0
    for n_coche, (vid, M, c) in enumerate(F):
        estudio.extremo='D' if n_coche==0 else 'T' if n_coche==len(F)-1 else ''
        estudio.coche(n_coche,vid,por_id[vid],M)
        cupo=0
        if por_id[vid].get('contenedores'):
            indice+=1
            actual=int(indice*usados/plataformas+.5)
            cupo=actual-colocados
            colocados=actual
            estudio.coleccion['TEU']=cupo
        estudio.poner(ma[vid], librea, M, vid)
        v = cab['vehiculos'][vid]
        for i in v['instancias']:
            if i.get('cupo') and not (cupo and i['cupo'] & (1 << (cupo-1))):
                continue
            f = 0.
            if 'panto' in i:               # subido solo donde lo dice la formación
                p = c.get('pantos', [])
                f = 1. if i['panto'] < len(p) and p[i['panto']] == 'arriba' else 0.
            X = M
            if i.get('union'):
                # Una sola unión por hueco. Su eje longitudinal no se invierte
                # aunque la caja que la cede esté girada.
                if n_coche == len(F) - 1 or c.get('acople') or (c.get('sinRodal') and (i.get('bogie') or i.get('radio'))):
                    continue
                X = np.eye(4)
                largo = next(q['largo'] for q in ficha['vehiculos'] if q['id'] == vid)
                X[2, 3] = M[2, 3] - (largo if c.get('girado') else 0)
            if 'movil' in i and abierta and v['moviles'][i['movil']]['tipo'] in ('puerta', 'estribo'):
                X = M.copy()
                d, a0 = np.zeros(3), 0.
                for t in v['moviles'][i['movil']]['recorrido']:
                    d += np.array(t['mueve']) * np.clip((abierta - a0) / (t['hasta'] - a0), 0, 1)
                    a0 = t['hasta']
                X[:3, 3] += M[:3, :3] @ d
            for n, B in matrices(i, f):
                estudio.poner(ma[n], librea, X @ B, n)
    return ficha, cab


def lado_a_lado(render, foto, salida, camara=None):
    from PIL import Image
    a, b = Image.open(foto).convert('RGB'), Image.open(render).convert('RGBA')
    b = b.resize(a.size)
    sobre = a.copy().convert('RGBA')
    sobre.alpha_composite(b)
    mezcla = Image.blend(a.convert('RGBA'), sobre, .5)
    # se recorta alrededor del tren
    caja = b.getchannel('A').getbbox() or (0, 0, *a.size)
    m = 40
    caja = (max(0, caja[0] - m), max(0, caja[1] - m), min(a.width, caja[2] + m), min(a.height, caja[3] + m))
    t = [i.crop(caja).convert('RGB') for i in (a, sobre, mezcla)]
    w, h = t[0].size
    o = Image.new('RGB', (w, h * 3 + 20), (20, 20, 20))
    for i, x in enumerate(t):
        o.paste(x, (0, i * (h + 10)))
    o.save(salida)
    print('comparación', salida)


def principal():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('modelo')
    p.add_argument('--nivel', default='cerca')
    p.add_argument('--vistas', default='34,lateral,frontal,bogie,puerta,techo')
    p.add_argument('--vehiculo')
    p.add_argument('--coches', type=int, default=2)
    p.add_argument('--librea')
    p.add_argument('--muestras', type=int, default=32)
    p.add_argument('--ancho', type=int, default=1280)
    p.add_argument('--salida')
    p.add_argument('--carpeta')
    p.add_argument('--prefijo', default='')
    p.add_argument('--abierta', type=float, default=0., help='puertas abiertas, de 0 a 1')
    p.add_argument('--carga', type=float, default=1., help='fracción de TEU de 0 a 1')
    p.add_argument('--blend', help='guardar la escena editable con todas las texturas')
    p.add_argument('--foto', nargs=2, action='append', default=[])
    a = p.parse_args()
    sal = a.salida or os.path.join(os.environ.get('TENFE_QA', '/home/user/qa'), 'trenes', a.modelo)
    os.makedirs(sal, exist_ok=True)
    base = os.path.join(a.carpeta or SALIDA, a.modelo)
    lib = a.librea
    if not lib and os.path.isdir(base + '/libreas'):
        l = sorted(f for f in os.listdir(base + '/libreas') if f.endswith(('.webp', '.png')))
        lib = os.path.join(base, 'libreas', l[0]) if l else None
    W, H = a.ancho, int(a.ancho * 9 / 16)
    vistas = a.vistas.split(',') if a.vistas else []
    noche = 'noche' in vistas
    E = Estudio(W, H, a.muestras, noche=noche)
    ficha, cab = cargar(E, a.modelo, a.nivel, lib, a.coches, a.vehiculo, a.carpeta, a.abierta,a.carga)
    va = {v['id']: v for v in ficha['vehiculos']}
    v0 = va[a.vehiculo] if a.vehiculo else va[ficha['formacion'][0]['vehiculo']]
    L, alto = v0['largo'], v0['alto']
    F=componer(ficha,cab,a.coches,a.vehiculo)
    total=sum(va[id_]['largo']+(c.get('hueco',ficha['separacion']) if i else 0)
              for i,(id_,_,c) in enumerate(reversed(F)))
    E.suelo(total, galga=ficha.get('ancho_via', 1435))
    if a.blend:
        E.guardar(a.blend,ficha)
    pf = os.path.join(sal, a.prefijo)
    bg = (v0.get('bogies') or [{'z': 4}])[0]
    pu = (v0.get('puertas') or [{'z': 8, 'ancho': 1, 'y0': 1, 'y1': 3}])[0]
    if not v0.get('puertas') and not a.vehiculo:
        z = 0.
        for c in ficha['formacion'][:a.coches or None]:
            v_i = va[c['vehiculo']]
            if v_i.get('puertas'):
                pu = v_i['puertas'][0].copy()
                pu['z'] = z + (v_i['largo']-pu['z'] if c.get('girado') else pu['z'])
                break
            z += v_i['largo'] + c.get('hueco', ficha['separacion'])
    for v in vistas:
        s = E.e.cycles.samples
        t = (W, H)
        if v == '34':
            E.mira((-7.2, 1.9, -8.5), (-.1, 1.75, 4.6), 42)
        elif v == '34d':
            E.mira((9.5, 3.4, -9.5), (.2, 1.7, 6.5), 40)
        elif v == 'trasera':
            E.mira((-8, 3.2, L + 7), (0, 1.8, L - 4), 40)
        elif v == 'morro':
            E.mira((-3.2, 1.7, -4.2), (-.05, 1.75, 1.7), 42)
        elif v == 'lateral':
            E.mira((-40, 2.1, L / 2), (0, 2.1, L / 2), orto=L + 1.2)
            t = (2 * W, int(2 * W * 5.2 / (L + 1.2)))
        elif v == 'lateral_d':
            E.mira((40, 2.1, L / 2), (0, 2.1, L / 2), orto=L + 1.2)
            t = (2 * W, int(2 * W * 5.2 / (L + 1.2)))
        elif v == 'frontal':
            E.mira((0, 2.2, -30), (0, 2.2, 0), orto=5.0)
            t = (H, H)
        elif v == 'bogie':
            E.mira((-4.6, .95, bg['z'] - 1.6), (-1.0, .62, bg['z'] + .05), 48)
        elif v == 'puerta':
            y = (pu['y0'] + pu['y1']) / 2
            E.mira((-4.4, y, pu['z'] - 2.6), (-1.4, y, pu['z'] + .1), 45)
        elif v == 'ventanas':
            E.mira((-4.2, 2.2, L * .52), (-1.4, 2.2, L * .62), 40)
        elif v == 'techo':
            E.mira((-6., 7.8, L * .75), (0, 3.9, L * .97), 38)
        elif v == 'testero':
            E.mira((-3.4, 2.2, L - 3.2), (-1., 2., L + .3), 38)
        elif v == 'interior':
            E.mira((-3.1, 2.55, L * .55), (0, 2.1, L * .59), 32)
        elif v == 'noche':
            continue
        elif v.startswith('cam:'):       # cam:x;y;z;ax;ay;az;focal
            n = [float(q) for q in v[4:].split(';')]
            E.mira(n[:3], n[3:6], n[6] if len(n) > 6 else 45)
        E.hacer(pf + v.split(':')[0].replace(';', '_') + ('' if not v.startswith('cam:') else '_%d' % vistas.index(v)) + '.png', t)
    for cj, fo in a.foto:
        from foto import Camara
        c = Camara.leer(cj)
        E.mira_foto(c)
        for o in list(E.e.collection.objects):
            if o.name.startswith(('suelo', 'caja')):
                E.bpy.data.objects.remove(o)
        n = os.path.splitext(os.path.basename(fo))[0]
        E.hacer(pf + 'foto_' + n + '.png', c.tam, True)
        lado_a_lado(pf + 'foto_' + n + '.png', fo, pf + 'comparacion_' + n + '.png', c)
    if noche:
        E2 = Estudio(W, H, a.muestras, noche=True)
        cargar(E2, a.modelo, a.nivel, lib, a.coches, a.vehiculo, a.carpeta, a.abierta)
        E2.suelo(L * a.coches)
        E2.mira((-7.2, 1.9, -8.5), (-.1, 1.75, 4.6), 42)
        E2.hacer(pf + 'noche.png')


if __name__ == '__main__':
    principal()
