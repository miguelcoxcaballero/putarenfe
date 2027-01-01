"""Catálogo de material en Blender/Cycles a partir de la escena y mallas del juego."""
import argparse
import gc
import math
from pathlib import Path
import tempfile
import time

import numpy as np
import bpy
from mathutils import Matrix, Vector

from rodaje import (CALCAS, RETORNOS, caras_calca, coordenadas, descripcion,
                    grupos_taller, juego, leer, piezas, vista)
from ver import a_blender
from acabados import Acabado
from atlas import Atlas
from patio import patio
from catalogo import REVELADO, actualizar, anotar, codificar, verificar, vigente
from luz import detalle, superficies
from indicador import indicador
from revelado import leer_exr, revelar


def malla(nombre, material, P, F, C, N=None, U=None, srgb=False, calca=None):
    """Triángulos en coordenadas del juego. En Blender el eje vertical es Z."""
    me = bpy.data.meshes.new(nombre)
    me.vertices.add(len(P))
    me.vertices.foreach_set('co', a_blender(P).astype(np.float32).ravel())
    me.loops.add(F.size)
    me.loops.foreach_set('vertex_index', F.ravel().astype(np.int32))
    me.polygons.add(len(F))
    me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype=np.int32))
    if U is not None:
        uv = me.uv_layers.new(name='uv')
        t = U[F.ravel()].copy()
        t[:, 1] = 1 - t[:, 1]
        uv.data.foreach_set('uv', t.astype(np.float32).ravel())
    ca = me.color_attributes.new('color', 'BYTE_COLOR', 'POINT')
    ca.data.foreach_set('color_srgb' if srgb else 'color', np.c_[C, np.ones(len(P))].astype(np.float32).ravel())
    me.materials.append(material)
    if calca:
        mat, hoja = calca
        me.materials.append(mat)
        caras = caras_calca(U, F, hoja)
        if not caras.any():
            raise ValueError('Faltan los UV del rótulo de ' + nombre)
        me.polygons.foreach_set('material_index', caras.astype(np.int32))
    me.update(calc_edges=True)
    me.validate(clean_customdata=False)
    if N is not None:
        me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), dtype=bool))
        me.normals_split_custom_set_from_vertices(a_blender(N).astype(np.float32))
    return me


def vector(pos):
    return Vector(a_blender(pos).tolist())


CAMBIO = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1.]])


class Toma:
    def __init__(self, args):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.args = args
        self.lado = 1
        self.esc = e = bpy.context.scene
        self.materiales = {}
        e.render.engine = 'CYCLES'
        e.render.threads_mode, e.render.threads = 'FIXED', args.hilos
        e.render.resolution_percentage = 100
        e.render.resolution_x, e.render.resolution_y = args.ancho, round(args.ancho * 2 / 3)
        e.render.use_persistent_data = True
        c = e.cycles
        c.device = 'CPU'
        c.seed = 1316
        c.samples = args.muestras
        c.use_denoising = True
        c.denoiser = 'OPENIMAGEDENOISE'
        c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
        c.denoising_prefilter = 'ACCURATE'
        c.use_adaptive_sampling = True
        c.adaptive_threshold = .037
        c.adaptive_min_samples = min(args.muestras, 8)
        c.max_bounces = 5
        c.diffuse_bounces = 2
        c.glossy_bounces = 3
        c.transparent_max_bounces = 7
        c.transmission_bounces = 2
        c.caustics_reflective = c.caustics_refractive = False
        c.sample_clamp_indirect = 4.
        c.blur_glossy = .12
        e.view_settings.view_transform = 'AgX'
        e.view_settings.look = 'AgX - Medium High Contrast'
        e.world = w = bpy.data.worlds.new('Exterior')
        if w.node_tree is None:
            w.use_nodes = True
        bg = w.node_tree.nodes['Background']
        bg.inputs[0].default_value = (.57, .76, 1., 1.)
        bg.inputs[1].default_value = 2.48

    def objeto(self, nombre, datos, M=None):
        obj = bpy.data.objects.new(nombre, datos)
        if M is not None:
            obj.matrix_world = Matrix((CAMBIO @ M @ CAMBIO.T).tolist())
        self.esc.collection.objects.link(obj)
        return obj

    def camara(self, posicion, focal, giro, desplazamiento, **_):
        cam = bpy.data.cameras.new('Catálogo')
        cam.lens = focal
        cam.sensor_fit, cam.sensor_width = 'HORIZONTAL', 36.
        cam.shift_y = desplazamiento
        cam.clip_end = 480
        self.esc.camera = o = self.objeto('Trípode', cam)
        o.location = vector(posicion)
        a = math.radians(giro)
        o.rotation_euler = vector((-math.sin(a), 0, math.cos(a))).to_track_quat('-Z', 'Y').to_euler()
        cam.dof.use_dof = True
        cam.dof.focus_distance = (vector((.45, 1.9, 1.8)) - o.location).length
        cam.dof.aperture_fstop = 5.
        cam.dof.aperture_blades = 8

    def luz(self, nombre, pos, objetivo, energia, color, size=None):
        pos = (pos[0] * self.lado, *pos[1:])
        objetivo = (objetivo[0] * self.lado, *objetivo[1:])
        fuente = bpy.data.lights.new(nombre, 'AREA' if size else 'SUN')
        fuente.energy, fuente.color = energia, color
        if size:
            fuente.shape = 'RECTANGLE'
            fuente.size, fuente.size_y = size
        else:
            fuente.angle = math.radians(.95)
        o = self.objeto(nombre, fuente)
        o.location = vector(pos)
        o.rotation_euler = (vector(objetivo) - o.location).to_track_quat('-Z', 'Y').to_euler()
        return o

    def iluminar(self):
        self.luz('Sol bajo', (1, 1.08, 1.75), (0, 0, 0), 4.7, (1., .66, .35))
        self.luz('Rebote del portón', (3.4, 3.5, -8.), (0, 1.6, 2.), 765., (1., .88, .80), (7.4, 4.2))
        self.luz('Luz de trabajo', (6.8, 5.38, 4.), (0, 1.66, 4.), 323., (1., .93, .83), (13., 3.2))
        self.luz('Panel lateral', (-5.85, 5.5, 1.), (0, 2., 4.), 190., (.79, .88, 1.), (7., 4.))
        for z in [3., 22., 41., 60.]:
            self.luz('Claridad', (2., 8.19, z), (0, 0, z), 257., (.86, .91, 1.), (5., 18.))

        # Luz rasante sobre el lateral y el paso de seguridad.
        for nombre, pos, a, energia, tam in [
            ('Luz de paso', (6., 6., 28.), (3.03, -.05, 18.9), 23700., 9.),
            ('Vano', (4., 7., 20.), (-8.95, 4.35, 14.2), 26500., 10.),
        ]:
            l = self.luz(nombre, pos, a, energia, (1., .60, .27), (1., 1.))
            l.data.type = 'SPOT'
            l.data.spot_size = math.radians(tam)
            l.data.spot_blend = .47
            l.data.shadow_soft_size = .32
        ventana = self.luz('Ventanal de costado', (7.4, 4.46, 26.), (1.4, 1.8, 20.),
                           49., (1., .57, .26), (1.16, 5.2))
        ventana.data.spread = math.radians(7.)
        self.luz('Rebote del foso', (0., -.36, 1.6), (-1.65, -.8, 1.72), 7.3,
                 (1., .60, .29), (1., .21))
        self.luz('Zócalo', (-1.19, -.74, 1.72), (-1.68, -.75, 1.72), 1.4,
                 (1., .60, .24), (.94, .17))

    def taller(self, via):
        s = Acabado('Patio')
        s.geometria(0., .86)
        p, f, col = patio(77., via)
        self.objeto('Patio exterior', malla('Patio', s.mat, p, f, col))
        for clase, p, f, col, n in grupos_taller(60, via):
            if clase not in self.materiales:
                s = Acabado(clase)
                s.nave(clase)
                self.materiales[clase] = s.mat
            me = malla(clase, self.materiales[clase], p, f, col, n)
            self.objeto(clase, me)

    def cambiar_librea(self, textura):
        for mat in self.materiales.values():
            for nombre in ('Librea', 'Frente', 'Fondo'):
                if nombre in mat.node_tree.nodes:
                    mat.node_tree.nodes[nombre].image = textura

    def tren(self, ficha, nivel, via, textura):
        datos = {}
        atlas = Atlas(ficha['vehiculos'])
        serie = ficha['id']
        cabeza = ficha['formacion'][0]['vehiculo']
        vehiculo = next(v for v in ficha['vehiculos'] if v['id'] == cabeza)
        for panel in vehiculo.get('destinos', []):
            mat, p, f, c, uv = indicador(panel)
            self.objeto('Teleindicador', malla('Teleindicador', mat, p, f, c, U=uv))
        for n, nombre, grupos, M in piezas(ficha, nivel, via):
            extremo = 'D' if n == 0 else 'T' if n == len(ficha['formacion']) - 1 else ''
            for g in grupos:
                clase = g['clase']
                tipo = clase + (extremo if clase in ('piloto', 'faro') else '')
                hueco = None
                if tipo == 'carroceria' and serie in RETORNOS and nombre == 'cabeza':
                    hueco = atlas.huecos[nombre]
                    tipo += ' · capó'
                if tipo not in self.materiales:
                    acabado = Acabado(tipo)
                    acabado.tren(clase, extremo, textura, hueco, serie)
                    self.materiales[tipo] = acabado.mat
                key = (id(g), tipo)
                if key not in datos:
                    calca = None
                    if clase == 'carroceria' and nombre in CALCAS.get(serie, ()):
                        if 'calca' not in self.materiales:
                            tinta = Acabado('Rótulo de capó')
                            tinta.calca(textura)
                            self.materiales['calca'] = tinta.mat
                        calca = self.materiales['calca'], atlas
                    uv = coordenadas(ficha, nombre, g, atlas)
                    datos[key] = malla(nombre + ' ' + tipo, self.materiales[tipo],
                                       g['P'], g['F'], g['C'], g['N'], uv, srgb=True, calca=calca)
                self.objeto(f'{n+1:02} · {nombre}', datos[key], M)

    def render(self, exr):
        r = self.esc.render
        r.filepath = str(exr)
        r.image_settings.file_format = 'OPEN_EXR'
        r.image_settings.color_depth = '16'
        r.image_settings.color_mode = 'RGB'
        bpy.ops.render.render(write_still=True)


def fotografiar(item, args):
    t = time.monotonic()
    base, ficha, via = descripcion(item)
    nivel = leer(base / 'cerca.malla')
    pose = vista(ficha, nivel, via, item.get('oferta'))
    ciclos = f'Blender {bpy.app.version_string}, Cycles CPU + OpenImageDenoise'
    motor = ciclos + REVELADO
    tareas = []
    for epoca in args.epocas:
        nombre = item['foto'] + '-' + epoca
        if args.continuar and vigente(args, item, epoca, pose, motor):
            continue
        # Un EXR de una tanda previa sólo sirve si conserva la formación,
        # las fuentes, la cámara, la lámina y los ajustes de la misma toma.
        recuperar = False
        if (args.revelar or args.continuar) and args.lineal:
            exr = args.lineal / (nombre + '.exr')
            recuperar = exr.is_file() and any(vigente(args, item, epoca, pose, m) for m in (ciclos, motor))
        if args.revelar and not recuperar:
            raise ValueError('Falta el EXR o su procedencia ya no coincide: ' + nombre)
        tareas.append((nombre, epoca, recuperar))
    if not tareas:
        return

    pases = superficies(ficha, nivel, via, pose, args.ancho, round(2 * args.ancho / 3))
    toma = None
    for nombre, epoca, recuperar in tareas:
        salida = args.salida / (nombre + '.webp')
        with tempfile.TemporaryDirectory(dir=args.salida) as tmp:
            carpeta = args.lineal if args.lineal else Path(tmp)
            exr = carpeta / (nombre + '.exr')
            if not recuperar:
                librea = base / 'libreas' / (item[epoca] + '.webp')
                if toma is None:
                    toma = Toma(args)
                    toma.lado = -1 if item.get('oferta') else 1
                    toma.camara(**pose)
                    toma.taller(via)
                    toma.iluminar()
                    toma.tren(ficha, nivel, via, bpy.data.images.load(str(librea)))
                    del nivel
                    gc.collect()
                else:
                    toma.cambiar_librea(bpy.data.images.load(str(librea)))
                print(nombre, pose, f'escena en {time.monotonic()-t:.1f} s', flush=True)
                toma.render(exr)
            else:
                print(nombre, 'revelando el EXR ya trazado', flush=True)
            lineal = leer_exr(exr)
            if lineal.shape[:2] != pases[0].shape:
                raise ValueError('Resolución incorrecta en ' + exr.name)
            im = revelar(detalle(lineal, pose, *pases))
            datos, calidad = codificar(im, args.limite)
            webp = Path(tmp) / salida.name
            webp.write_bytes(datos)
            webp.replace(salida)
        actualizar(args.salida, anotar(args, item, epoca, pose, motor, salida, calidad))
        print(nombre, f'lista en {time.monotonic()-t:.1f} s', flush=True)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('fotos', nargs='+')
    p.add_argument('--lineal', type=Path, help='Conservar aquí los EXR lineales para revisión')
    p.add_argument('--revelar', action='store_true', help='Revelar los EXR existentes sin repetir Cycles')
    p.add_argument('--limite', type=int, default=160000)
    p.add_argument('--continuar', action='store_true')
    p.add_argument('--verificar', action='store_true')
    p.add_argument('--salida', type=Path, required=True)
    p.add_argument('--ancho', type=int, default=1536)
    p.add_argument('--muestras', type=int, default=24)
    p.add_argument('--hilos', type=int, default=3)
    p.add_argument('--epoca', choices=('antigua', 'nueva', 'ambas'), default='ambas')
    args = p.parse_args()
    args.salida = args.salida.resolve()
    args.salida.mkdir(parents=True, exist_ok=True)
    if args.revelar and not args.lineal:
        p.error('--revelar requiere el directorio de originales indicado con --lineal')
    if args.lineal:
        args.lineal = args.lineal.resolve()
        args.lineal.mkdir(parents=True, exist_ok=True)
    args.epocas = ('antigua', 'nueva') if args.epoca == 'ambas' else (args.epoca,)
    modelos = {i['foto']: i for i in juego('catalogo')}
    for nombre in (modelos if args.fotos == ['todos'] else args.fotos):
        fotografiar(modelos[nombre], args)
    if args.verificar:
        verificar(args.salida, args.limite, args.ancho)


if __name__ == '__main__':
    main()
