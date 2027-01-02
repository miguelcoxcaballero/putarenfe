"""Recortes de tren con fondo transparente para los menús.

  nice -n 5 python3 -B perfiles.py todos --exr DIR [--continuar]
  python3 -B perfiles.py s103 r465 --vistas perfil --muestras 64

Usa las mismas mallas, formaciones y láminas que fotografia/fotografiar.py y las
ilumina en un plató sin paredes. De cada tren salen dos vistas, en la pintura
antigua y en la de 2027 (los rivales solo tienen una):
  dist/red/media/perfiles/<id>[-2027].webp   alzado ortográfico, 1400 px, 50 m, morro a la derecha
  dist/red/media/recortes/<id>[-2027].webp   tres cuartos, 960 × 540, sombra dentro del alfa
"""
import argparse
import fcntl
import gc
from io import BytesIO
import math
import re
from pathlib import Path
import sys
import time

AQUI = Path(__file__).resolve().parent
sys.path[:0] = [str(AQUI), str(AQUI / 'fotografia')]
import numpy as np                                          # noqa: E402
import bpy                                                  # noqa: E402
from PIL import Image                                       # noqa: E402
from scipy.ndimage import gaussian_filter                   # noqa: E402
from scipy.optimize import least_squares                    # noqa: E402
from scipy.spatial import ConvexHull                        # noqa: E402
import acabados                                             # noqa: E402
import fotografiar as ft                                    # noqa: E402
from rodaje import descripcion, juego, leer, piezas         # noqa: E402

MEDIA = AQUI.parents[1] / 'dist/red/media'
METROS, ANCHO, ALTO = 50., 1400, 140        # 28 px/m en todos los perfiles
TAM = (960, 540)
RIVALES = [dict(id='ouigo', modelo='ouigo', antigua='ouigo-antigua'),
           dict(id='iryo', modelo='iryo', antigua='iryo-antigua')]
SUFIJO = {'antigua': '', 'nueva': '-2027'}
SOMBRA = (20, 5, 20)


class Plato(acabados.Acabado):
    """Los acabados del catálogo sin la bruma del taller y con lunas opacas al fondo."""

    def aire(self):
        pass

    def esmalte(self, textura, hueco, serie):
        super().esmalte(textura, hueco, serie)
        # Barniz de exposición: más brillo y reflejos de canto definido.
        peso, rug = (self.bs.inputs[k].links[0].from_socket for k in ('Coat Weight', 'Coat Roughness'))
        self.bsdf('Coat Weight', self.math('MINIMUM', self.multiplicar(peso, 2.2), 1.))
        self.bsdf('Coat Roughness', self.multiplicar(rug, .42))

    def tren(self, clase, extremo, textura, hueco, serie):
        super().tren(clase, extremo, textura, hueco, serie)
        if clase == 'faro' and extremo == 'D':
            self.bsdf('Emission Strength', 16.)

    def vidrio(self, claro):
        super().vidrio(claro)
        for n in self.arbol.nodes:
            if n.type == 'BSDF_GLOSSY':
                n.inputs['Color'].default_value = (.42, .47, .54, 1.)   # que una caja de luz no deje la luna en blanco
        # La luna del otro costado se ve por dentro. Ahí el fondo sería
        # transparente: se pone la claridad del plató para cerrar el alfa.
        ant = self.out.inputs[0].links[0].from_socket
        detras = self.nodo('NewGeometry').outputs['Backfacing']
        luz = self.nodo('Emission', (.20, .24, .30, 1.), .55)
        self.poner(self.out.inputs[0], self.nodo('MixShader', detras, ant, luz.outputs[0]).outputs[0])
        self.mat.cycles.emission_sampling = 'NONE'


ft.Acabado = Plato
# En el taller la sombra tapaba la junta de la lámina bajo el morro de estos tres.
acabados.RETORNOS.update({m: (.8, .2, 1.25, 1.45) for m in ('ouigo', 's100', 'av2030')})


def suave(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def cielo(vista):
    """Cajas de luz pintadas en la esfera, en ejes del juego (morro hacia −z)."""
    h, w = 512, 1024
    v, u = np.mgrid[0:h, 0:w]
    el = ((v + .5) / h - .5) * 180
    az = -((u + .5) / w - .5) * 2 * np.pi
    # Rumbo: 0 = delante del morro, 90 = costado que mira a la cámara (+x).
    r = np.degrees(np.arctan2(np.cos(az), np.sin(az)))

    def caja(r0, dr, e0, de, borde=6.):
        d = np.abs((r - r0 + 180) % 360 - 180)
        return (1 - suave(d, dr - borde, dr + borde)) * (1 - suave(np.abs(el - e0), de - borde * .6, de + borde * .6))

    def suma(luz, mascara, potencia, color):
        luz += (mascara * potencia)[..., None] * np.array(color, float)

    luz = np.zeros((h, w, 3))
    base = np.interp(el, [-90, -8, 0, 12, 45, 90], [.07, .08, .12, .20, .34, .55])
    suma(luz, base, 1., (.94, .98, 1.06))
    suma(luz, caja(90, 400, 90, 24, 12), 2.1, (1., .99, .97))               # techo
    if vista == 'perfil':
        suma(luz, caja(90, 75, 36, 8, 5), 4.6, (1., .97, .92))              # tira alta
        suma(luz, caja(90, 70, 5, 7, 9), .85, (.95, .98, 1.05))             # relleno a la altura de la caja
        suma(luz, caja(28, 20, 26, 18, 8), 4., (1., .95, .88))             # morro
        suma(luz, caja(90, 60, -28, 9, 9), .55, (1., .96, .92))             # rodaje
    else:
        suma(luz, caja(118, 50, 27, 6, 3), 7.5, (1., .97, .93))             # tira larga del costado
        suma(luz, caja(135, 40, 9, 4, 3), 1.4, (.9, .96, 1.08))             # brillo en las ventanas
        suma(luz, caja(22, 20, 38, 14, 6), 6.2, (1., .94, .86))             # principal, sobre el testero
        suma(luz, caja(-58, 12, 26, 22, 5), 9., (.80, .90, 1.12))           # contra, hombro izquierdo
        suma(luz, caja(40, 30, -24, 8, 8), .5, (1., .95, .92))              # rebote del suelo
    im = bpy.data.images.new('plató ' + vista, w, h, float_buffer=True, alpha=False)
    im.colorspace_settings.name = 'Linear Rec.709'
    im.pixels.foreach_set(np.dstack([luz, np.ones((h, w))]).astype(np.float32).ravel())
    im.update()
    return im


class Estudio(ft.Toma):
    def __init__(self, args):
        args.ancho = TAM[0]
        super().__init__(args)
        c = self.esc.cycles
        c.adaptive_threshold, c.adaptive_min_samples = .025, 12
        c.diffuse_bounces, c.max_bounces = 2, 6
        c.transparent_max_bounces = 10
        c.sample_clamp_indirect = 6.
        c.filter_width = 1.35
        self.esc.render.film_transparent = True
        nt = self.esc.world.node_tree
        self.env = nt.nodes.new('ShaderNodeTexEnvironment')
        nt.links.new(self.env.outputs[0], nt.nodes['Background'].inputs[0])
        nt.nodes['Background'].inputs[1].default_value = 1.
        self.cielos = {v: cielo(v) for v in ('perfil', 'recorte')}

        def suelo(nombre):
            me = bpy.data.meshes.new(nombre)
            a = 300.
            me.from_pydata([(-a, -a, -.03), (a, -a, -.03), (a, a, -.03), (-a, a, -.03)], [], [(0, 1, 2, 3)])
            m = bpy.data.materials.new(nombre)
            m.use_nodes = True
            p = m.node_tree.nodes['Principled BSDF']
            p.inputs['Base Color'].default_value = (.20, .19, .19, 1)
            p.inputs['Roughness'].default_value = .5
            me.materials.append(m)
            return self.objeto(nombre, me)
        # Uno devuelve luz al bajo de la caja sin verse. El otro solo recoge la sombra.
        self.rebote = suelo('rebote')
        self.rebote.visible_camera = False
        self.tapete = suelo('tapete')
        self.tapete.is_shadow_catcher = True
        self.tapete.hide_render = True
        # Paneles inclinados frente al costado: en el alzado solo se ven como
        # brillos diagonales en el barniz y en las lunas.
        self.brillos = []
        m = bpy.data.materials.new('brillo')
        m.use_nodes = True
        nt = m.node_tree
        luz = nt.nodes.new('ShaderNodeEmission')
        luz.inputs[0].default_value, luz.inputs[1].default_value = (1., .98, .95, 1.), 2.7
        nt.links.new(luz.outputs[0], nt.nodes['Material Output'].inputs[0])
        m.cycles.emission_sampling = 'NONE'
        for z, ancho in ((5.4, 2.3), (9., .7), (22.5, 3.), (26.6, .8), (41., 2.6), (44.8, .7)):
            me = bpy.data.meshes.new('brillo')
            me.from_pydata([(9., -z - d + .55 * (y - 2), y) for y, d in ((-1, 0), (-1, ancho), (6, ancho), (6, 0))], [], [(0, 1, 2, 3)])
            me.materials.append(m)
            o = self.objeto('brillo', me)
            o.visible_camera = o.visible_diffuse = o.visible_shadow = o.visible_transmission = False
            self.brillos.append(o)
        cam = bpy.data.cameras.new('cámara')
        cam.sensor_fit, cam.sensor_width, cam.clip_start, cam.clip_end = 'HORIZONTAL', 36., .1, 600
        self.esc.camera = self.objeto('cámara', cam)
        self.fijos = {self.rebote, self.tapete, self.esc.camera, *self.brillos}

    def encuadrar(self, vista, pose, k):
        cam, o, r = self.esc.camera.data, self.esc.camera, self.esc.render
        self.env.image = self.cielos[vista]
        for b in self.brillos:
            b.hide_render = vista != 'perfil'
        if vista == 'perfil':
            cam.type, cam.ortho_scale = 'ORTHO', METROS
            cam.shift_x = cam.shift_y = 0
            y0, alto = pose['y0'], METROS * ALTO / ANCHO
            o.location = ft.vector((60., y0 + alto / 2, METROS / 2 - .18))
            o.rotation_euler = ft.vector((1., 0, 0)).to_track_quat('Z', 'Y').to_euler()
            r.resolution_x, r.resolution_y = ANCHO * k, ALTO * k
        else:
            cam.type, cam.lens, cam.shift_x, cam.shift_y = 'PERSP', pose['focal'], 0, pose['dy'] / TAM[0]
            o.location = ft.vector(pose['ojo'])
            a = math.radians(pose['giro'])
            o.rotation_euler = ft.vector((-math.sin(a), 0, math.cos(a))).to_track_quat('-Z', 'Y').to_euler()
            r.resolution_x, r.resolution_y = round(TAM[0] * k), round(TAM[1] * k)

    def tirar(self, exr, sombra=False, muestras=None):
        self.tapete.hide_render, self.rebote.hide_render = not sombra, sombra
        for o in self.esc.objects:
            if o not in self.fijos and o.type == 'MESH':
                o.visible_camera = not sombra
        self.esc.cycles.samples = muestras or self.args.muestras
        r = self.esc.render
        r.filepath = str(exr)
        r.image_settings.file_format, r.image_settings.color_depth, r.image_settings.color_mode = 'OPEN_EXR', '16', 'RGBA'
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(str(exr), check_existing=False)
        w, h = im.size
        p = np.empty(w * h * 4, np.float32)
        im.pixels.foreach_get(p)
        bpy.data.images.remove(im)
        return p.reshape(h, w, 4)[::-1].copy()


def encuadre(ficha, nivel, via):
    """Trípode bajo y cerca del morro: todo el tren cabe y se pierde por la izquierda."""
    cabeza = np.concatenate([g['P'] @ M[:3, :3].T + M[:3, 3]
                             for _, _, gr, M in piezas(ficha, nivel, via, True) for g in gr])
    y0 = float(cabeza[:, 1].min())
    cabeza = cabeza[ConvexHull(cabeza).vertices]
    w, L, H = ficha['vehiculos'][0]['ancho'] / 2, ficha['largo_total'], cabeza[:, 1].max()
    pts = np.vstack((cabeza, [(-w, 0, L), (w, 0, L), (w, H, L)]))
    f = 35.

    def proyecta(v):
        x, z, giro, dy = v
        a = np.radians(giro)
        co, si = np.cos(a), np.sin(a)
        X, Y, Z = pts.T
        q = f * TAM[0] / 36 / (co * (Z - z) - si * (X - x))
        U = TAM[0] / 2 - q * (co * (X - x) + si * (Z - z))
        V = TAM[1] / 2 + dy - q * (Y - .92)
        return np.array([U.min(), V.min(), U.max(), V.max()])

    def resto(v):
        c = proyecta(v)
        return np.r_[(c - [22, 20, 932, 506]) * [1.4, 1, 1, 1], (v[2] - 26) * 2, (v[0] - 7.) * 14]
    s = least_squares(resto, (5.6, -6.5, 24, 90), bounds=([3, -14, 16, -60], [9, -2.5, 34, 260]))
    x, z, giro, dy = s.x
    return dict(y0=y0, ojo=(x, .92, z), giro=giro, dy=dy, focal=f, marco=proyecta(s.x).round().tolist())


def neutro(c):
    """Khronos PBR Neutral: conserva el color de la librea y comprime solo los brillos."""
    c = np.maximum(c, 0)
    m = c.min(-1, keepdims=True)
    c = c - np.where(m < .08, m - 6.25 * m * m, .04)
    pico = c.max(-1, keepdims=True)
    ini, des = .8 - .04, .15
    d = 1 - ini
    nuevo = 1 - d * d / (pico + d - ini)
    sal = c * nuevo / np.maximum(pico, 1e-6)
    g = 1 - 1 / (des * (pico - nuevo) + 1)
    sal = sal * (1 - g) + nuevo * g
    return np.where(pico < ini, c, sal)


def revelar(lin, ev, halo):
    """EXR premultiplicado → RGBA en sRGB premultiplicado, de 0 a 1."""
    a = np.clip(lin[..., 3:], 0, 1)
    rgb = np.clip(lin[..., :3] / np.maximum(a, 1e-3), 0, 60) * 2**ev
    alto = np.maximum(0, rgb - 1.1) * a
    e = lin.shape[1] / 960
    rgb += halo * (.5 * gaussian_filter(alto, (2 * e, 2 * e, 0)) + .5 * gaussian_filter(alto, (9 * e, 9 * e, 0)))
    t = neutro(rgb)
    s = np.where(t < .0031308, t * 12.92, 1.055 * np.maximum(t, 1e-6)**(1 / 2.4) - .055)
    # Un poco de contraste en los medios tonos.
    s = s + .16 * (s - .5) * (1 - (2 * s - 1)**2)
    return np.concatenate([np.clip(s, 0, 1) * a, a], -1).astype(np.float32)


def reducir(p, tam):
    if (p.shape[1], p.shape[0]) != tuple(tam):
        p = np.dstack([np.asarray(Image.fromarray(p[..., i]).resize(tam, Image.LANCZOS)) for i in range(4)])
    p = np.clip(p, 0, 1)
    luz = p[..., :3] / np.maximum(p[..., 3:], 1 / 255)
    fino = luz - gaussian_filter(luz, (.8, .8, 0))
    dentro = suave(gaussian_filter(p[..., 3], 1.), .9, 1.)[..., None]
    return np.clip(luz + .35 * fino * dentro, 0, 1), p[..., 3]


def imagen(rgb, a):
    # El color del borde se prolonga bajo el alfa cero: la compresión no lo tiñe.
    m = (a > .5).astype(np.float32)
    relleno = np.zeros_like(rgb)
    hecho = np.zeros_like(a, bool)
    for s in (1, 3, 9, 30):
        w = gaussian_filter(m, s)
        c = gaussian_filter(rgb * m[..., None], (s, s, 0)) / np.maximum(w, 1e-6)[..., None]
        ok = ~hecho & (w > 1e-3)
        relleno[ok] = c[ok]
        hecho |= ok
    rgb = np.where(a[..., None] > .02, rgb, relleno)
    return Image.fromarray((np.dstack([rgb, a]) * 255 + .5).astype(np.uint8), 'RGBA')


def sombrear(rgb, a, som, pose):
    """Sombra de contacto: se desvanece antes de llegar a los bordes del cuadro."""
    h, w = a.shape
    s = np.asarray(Image.fromarray(np.clip(som[..., 3], 0, 1)).resize((w, h), Image.BICUBIC))
    y, x = np.mgrid[0:h, 0:w]
    borde = suave(x, 4, 90) * suave(w - x, 4, 90) * suave(h - y, 1, 26)
    s = .9 * suave(s, .22, .93)**1.15 * borde
    total = a + s * (1 - a)
    c = (rgb * a[..., None] + np.array(SOMBRA) / 255 * (s * (1 - a))[..., None]) / np.maximum(total, 1e-4)[..., None]
    c[total < 2e-3] = np.array(SOMBRA) / 255
    return c, total


def guardar(im, ruta, limite):
    ruta.parent.mkdir(parents=True, exist_ok=True)
    for q in (90, 86, 82, 78, 74, 70, 65, 60):
        b = BytesIO()
        im.save(b, 'WEBP', quality=q, alpha_quality=90, method=6)
        if b.tell() <= limite:
            break
    tmp = ruta.with_suffix('.tmp')
    tmp.write_bytes(b.getvalue())
    tmp.replace(ruta)
    return f'{b.tell() / 1024:.0f} KB q{q}'


def anotar(salida):
    """Pone al día en perfiles.js las listas de imágenes que ya existen."""
    js = AQUI.parents[1] / 'dist/red/perfiles.js'
    if salida.resolve() != MEDIA.resolve() or not js.exists():
        return
    with open(AQUI / 'perfiles.py') as cierre:           # dos tandas pueden ir a la vez
        fcntl.flock(cierre, fcntl.LOCK_EX)
        texto = js.read_text(encoding='utf-8')
        for carpeta in ('perfiles', 'recortes'):
            hay = ' '.join(sorted(f.stem for f in (salida / carpeta).glob('*.webp')))
            texto = re.sub(carpeta.upper() + r"=new Set\('[^']*'", f"{carpeta.upper()}=new Set('{hay}'", texto, count=1)
        tmp = js.with_suffix('.js.tmp')
        tmp.write_text(texto, encoding='utf-8')
        tmp.replace(js)


def serie(item, args):
    epocas = [e for e in args.epocas if e in item]
    ruta = {(v, e): args.salida / (v + ('es' if v == 'perfil' else 's')) / (item['id'] + SUFIJO[e] + '.webp')
            for v in args.vistas for e in epocas}
    if args.continuar:
        ruta = {k: r for k, r in ruta.items() if not r.exists()}
    if not ruta:
        return
    t = time.monotonic()
    base, ficha, via = descripcion(item)
    nivel = leer(base / 'cerca.malla')
    pose = encuadre(ficha, nivel, via)
    plato, som = None, None
    for e in epocas:
        vistas = [v for v in args.vistas if (v, e) in ruta]
        if not vistas:
            continue
        textura = bpy.data.images.load(str(base / 'libreas' / (item[e] + '.webp'))) if plato else None
        if plato is None:
            plato = Estudio(args)
            plato.tren(ficha, nivel, via, bpy.data.images.load(str(base / 'libreas' / (item[e] + '.webp'))))
        else:
            plato.cambiar_librea(textura)
        for v in vistas:
            k = 2 if v == 'perfil' else args.escala
            plato.encuadrar(v, pose, k)
            exr = args.exr / f"{item['id']}{SUFIJO[e]}-{v}.exr"
            lin = plato.tirar(exr, muestras=round(args.muestras * (.75 if v == 'perfil' else 1)))
            if v == 'perfil':
                im = imagen(*reducir(revelar(lin, args.ev + .12, .05), (ANCHO, ALTO)))
                peso = guardar(im, ruta[v, e], 44000 if 'mercancias' in item[e] else 35000)
            else:
                if som is None:
                    plato.encuadrar(v, pose, .5)
                    som = plato.tirar(args.exr / f"{item['id']}-sombra.exr", True, 64)
                rgb, a = reducir(revelar(lin, args.ev, .10), TAM)
                peso = guardar(imagen(*sombrear(rgb, a, som, pose)), ruta[v, e], 70000)
            anotar(args.salida)
            print(item['id'], e, v, peso, pose['marco'], f'{time.monotonic() - t:.0f} s', flush=True)
    del plato, nivel
    gc.collect()


def principal():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('series', nargs='+')
    p.add_argument('--salida', type=Path, default=MEDIA)
    p.add_argument('--exr', type=Path, required=True)
    p.add_argument('--vistas', default='perfil,recorte')
    p.add_argument('--epocas', default='antigua,nueva')
    p.add_argument('--muestras', type=int, default=26)
    p.add_argument('--escala', type=float, default=1.2)
    p.add_argument('--hilos', type=int, default=2)
    p.add_argument('--ev', type=float, default=0.)
    p.add_argument('--continuar', action='store_true')
    a = p.parse_args()
    a.vistas, a.epocas = a.vistas.split(','), a.epocas.split(',')
    a.exr = a.exr.resolve()
    a.exr.mkdir(parents=True, exist_ok=True)
    lista = {i['id']: i for i in juego('catalogo') if not i.get('oferta')} | {i['id']: i for i in RIVALES}
    for s in lista if a.series == ['todos'] else a.series:
        serie(lista[s], a)


if __name__ == '__main__':
    principal()
