"""Vistas de una estación o de una pieza con Cycles por CPU.

    /home/user/herramientas/turno-rapido.sh python3 ver_est.py 60000 --vista vestibulo            # 640×360, 8 muestras
    /home/user/herramientas/turno.sh        python3 ver_est.py 60000 --vista vestibulo --buena    # 1280×720, 48 muestras

  --vista a,b,c        ids de vista() del guion; sin ella, la primera. `todas` hace todas.
  --hora 17.5          hora local; --dia 172 (día del año). Por defecto, la de la vista o las 12:30 del 20 de mayo.
  --luces si|no        fuerza la luz artificial (de noche se enciende sola)
  --ojo x,y,z --mira x,y,z --fov 60      cámara suelta, en ejes del plano (fov vertical)
  --exp 0.5            pasos de diafragma sobre la exposición automática
  --foto ruta.jpg      montaje lado a lado; si la vista tiene foto_local, se hace solo
  --corte              oculta lo que lleva parte=cover (vista en sección)
  --solo material|parte|nivel=valor     dibuja solo eso
  --arcilla            todo gris: para juzgar la forma
  --salida carpeta     por defecto /home/user/qa/e3d/<código>/
El guion también puede ser una ruta: python3 ver_est.py /ruta/pieza.py
"""
import argparse
import math
import os
import sys
import time

T0 = time.time()
import numpy as np                                                # noqa: E402
import taller_est as t                                            # noqa: E402
bpy = t.bpy


# ---------------------------------------------------------------------------
# Sol y cielo. 1 unidad = 1 klux (medido con este mismo cielo de Cycles)
# ---------------------------------------------------------------------------
def posicion_sol(lat, lon, dia, hora):
    """Elevación y azimut (grados, desde el norte hacia el este) con la hora oficial española."""
    can = -20 < lon < -13 and lat < 30
    uso = (2 if 86 < dia < 299 else 1) - (1 if can else 0)
    g = 2 * math.pi / 365 * (dia - 1 + (hora - 12) / 24)
    eq = 229.18 * (.000075 + .001868 * math.cos(g) - .032077 * math.sin(g) - .014615 * math.cos(2 * g) - .040849 * math.sin(2 * g))
    de = .006918 - .399912 * math.cos(g) + .070257 * math.sin(g) - .006758 * math.cos(2 * g) + .000907 * math.sin(2 * g)
    h = math.radians(((hora - uso) * 60 + eq + 4 * lon) / 4 - 180)
    la = math.radians(lat)
    el = math.asin(math.sin(la) * math.sin(de) + math.cos(la) * math.cos(de) * math.cos(h))
    az = math.atan2(math.sin(h), math.cos(h) * math.sin(la) - math.tan(de) * math.cos(la))
    return math.degrees(el), (math.degrees(az) + 180) % 360


TABLA = [(-2, (.6, .9, 1.6), (0, 0, 0)), (5, (3.31, 4.78, 7.07), (72.2, 36.8, 8.4)), (10, (4.57, 7.33, 11.98), (108.1, 72.2, 32.5)), (20, (6.01, 10.12, 17.37), (137.6, 107.1, 68.)),
         (35, (7.26, 12.44, 21.75), (153., 127.3, 93.5)), (50, (8.09, 13.98, 24.69), (159.2, 135.8, 105.3)), (65, (8.64, 15.03, 26.69), (162.2, 139.9, 111.2)),
         (75, (8.87, 15.46, 27.52), (163.2, 141.3, 113.3))]


def luz_cielo(el):
    """(irradiancia horizontal del cielo, irradiancia normal del sol) en klux por canal."""
    x = [q[0] for q in TABLA]
    return tuple(np.array([np.interp(el, x, [q[k][c] for q in TABLA]) for c in range(3)]) for k in (1, 2))


def direccion_sol(el, az):
    """Vector hacia el sol en ejes del plano."""
    a, e = math.radians(az - t.E.rumbo), math.radians(el)
    return np.array([-math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)])


def cielo(el, az, sol=True, fuerza=1.):
    e = bpy.context.scene
    w = bpy.data.worlds.new('cielo')
    e.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes['Background']
    s = nt.nodes.new('ShaderNodeTexSky')
    d = direccion_sol(max(el, -1), az)
    s.sun_disc = False
    s.sun_elevation = math.radians(max(el, -1.))
    s.sun_rotation = math.atan2(d[0], -d[2])
    N = t._Nodos(nt)
    # del horizonte para abajo, suelo gris: que no suba luz azul desde el vacío
    tc = N.n('ShaderNodeTexCoord')
    sp = N.n('ShaderNodeSeparateXYZ')
    N.u(tc.outputs['Generated'], sp.inputs[0])
    c, so = luz_cielo(el)
    su = (c + so * max(0, math.sin(math.radians(el)))) * .18 / math.pi if el > 0 else c * .1
    N.u(N.mezcla(N.m('LESS_THAN', sp.outputs[2], -.002), s.outputs[0], tuple(su)), bg.inputs[0])
    bg.inputs[1].default_value = fuerza if el > -4 else fuerza * .02
    if sol and el > .5:
        l = bpy.data.lights.new('sol', 'SUN')
        l.energy, l.color, l.angle = float(so.max()), tuple(so / so.max()), math.radians(.53)
        o = bpy.data.objects.new('sol', l)
        o.rotation_mode = 'QUATERNION'
        o.rotation_quaternion = t.Vector(t.P(*d)).to_track_quat('Z', 'Y')
        e.collection.objects.link(o)
    return c, so


def encender(factor=1.):
    """Luces artificiales de E.luces: lm/1000 en vatios de Cycles da klux."""
    col = bpy.data.collections['luces']
    datos = {}
    for l in t.E.luces:
        clave = (l['tipo'], tuple(l['medidas']), l['lm'], tuple(l['color']), l.get('angulo'))
        if clave not in datos:
            if l['tipo'] == 'panel':
                d = bpy.data.lights.new('panel', 'AREA')
                d.shape, d.size, d.size_y = 'RECTANGLE', l['medidas'][0], l['medidas'][1]
            elif l['tipo'] == 'foco':
                d = bpy.data.lights.new('foco', 'SPOT')
                d.spot_size, d.spot_blend, d.shadow_soft_size = math.radians(l.get('angulo', 70)), .6, l['medidas'][0] / 2
            else:
                d = bpy.data.lights.new('punto', 'POINT')
                d.shadow_soft_size = l['medidas'][0] / 2
            k = {'panel': 1., 'foco': 4 / max(.08, 2 * (1 - math.cos(math.radians(l.get('angulo', 70) / 2)))) * .8}.get(l['tipo'], 1.)
            d.energy, d.color = l['lm'] / 1000 * factor * k, l['color']
            datos[clave] = d
        o = bpy.data.objects.new('luz', datos[clave])
        o.location = t.P(*l['pos'])
        o.visible_camera = o.visible_glossy = False
        if l['tipo'] == 'panel':
            o.rotation_euler = (0, 0, l.get('giro', 0))
        elif l['tipo'] == 'foco':
            o.rotation_mode = 'QUATERNION'
            o.rotation_quaternion = t.Vector(t.P(*l['hacia'])).to_track_quat('-Z', 'Y')
        col.objects.link(o)
    lamparas(factor)


def lamparas(factor):
    """El difusor se ve encendido, pero no ilumina: de eso se encargan las luces."""
    for (n, _), m in t._mats.items():
        em = m.node_tree.nodes.get('emisor')
        if em:
            nt = m.node_tree
            lp = nt.nodes.new('ShaderNodeLightPath')
            N = t._Nodos(nt)
            N.u(N.m('MULTIPLY', N.m('MAXIMUM', lp.outputs['Is Camera Ray'], lp.outputs['Is Glossy Ray']), t.ficha_material(n).get('brillo', 10) * .28 * factor + .02), em.inputs[1])


def motor(ancho, alto, muestras, hilos, rebotes=5):
    e = bpy.context.scene
    e.render.engine = 'CYCLES'
    c = e.cycles
    c.device, c.samples, c.use_denoising, c.denoiser = 'CPU', muestras, True, 'OPENIMAGEDENOISE'
    c.use_adaptive_sampling, c.adaptive_threshold = True, .03
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transparent_max_bounces = rebotes, min(4, rebotes), 3, 16
    c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect = 40
    c.blur_glossy = 1.
    e.render.threads_mode, e.render.threads = 'FIXED', hilos
    e.render.resolution_x, e.render.resolution_y, e.render.resolution_percentage = ancho, alto, 100
    e.render.use_persistent_data = True
    e.view_settings.view_transform = 'AgX'
    e.view_settings.look = 'AgX - Medium High Contrast'
    return e


def camara(ojo, mira, fov):
    e = bpy.context.scene
    o = bpy.data.objects.get('cam')
    if not o:
        o = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
        e.collection.objects.link(o)
        e.camera = o
    o.data.sensor_fit, o.data.angle = 'VERTICAL', math.radians(fov)
    o.data.clip_start, o.data.clip_end = .05, 3000
    o.location = t.P(*ojo)
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = (t.Vector(t.P(*mira)) - t.Vector(t.P(*ojo))).to_track_quat('-Z', 'Y')


def revelar(exr, jpg, ev=0., blanco=(1, 1, 1)):
    """Exposición y blanco automáticos, como una cámara, y curva AgX."""
    im = bpy.data.images.load(exr, check_existing=False)
    a = np.empty(len(im.pixels), np.float32)
    im.pixels.foreach_get(a)
    a = a.reshape(-1, 4)
    a[:, :3] /= np.asarray(blanco, np.float32)
    lum = a[:, :3] @ np.array([.2126, .7152, .0722], np.float32)
    lum = np.maximum(lum[np.isfinite(lum)], 1e-6)
    alto = np.percentile(lum, 96)
    med = math.exp(np.log(np.clip(lum, alto * .002, alto)).mean())
    k = min(.20 / med, 1.6 / alto) if alto > 0 else 1.
    a[:, :3] *= k * 2 ** ev
    im.pixels.foreach_set(a.ravel())
    e = bpy.context.scene
    e.render.image_settings.file_format, e.render.image_settings.quality = 'JPEG', 92
    im.save_render(jpg, scene=e)
    bpy.data.images.remove(im)
    return k


def lado_a_lado(render, foto, sal, titulo=''):
    from PIL import Image, ImageDraw
    a, b = Image.open(render).convert('RGB'), Image.open(foto).convert('RGB')
    b = b.resize((round(b.width * a.height / b.height), a.height), Image.LANCZOS)
    w = Image.new('RGB', (a.width + b.width + 6, a.height), (255, 255, 255))
    w.paste(b, (0, 0))
    w.paste(a, (b.width + 6, 0))
    ImageDraw.Draw(w).text((8, 6), 'FOTO', fill=(255, 60, 40))
    ImageDraw.Draw(w).text((b.width + 14, 6), 'MODELO ' + titulo, fill=(255, 60, 40))
    w.save(sal, quality=92)


def arcilla():
    m = bpy.data.materials.new('arcilla')
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.55, .54, .52, 1)
    m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .8
    for me in bpy.data.meshes:
        for i, q in enumerate(me.materials):
            if q and t.ficha_material(q.get('material', 'pintura')).get('clase', 'opaco') == 'opaco':
                me.materials[i] = m


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('guion')
    p.add_argument('--vista'), p.add_argument('--hora', type=float), p.add_argument('--dia', type=int, default=140)
    p.add_argument('--luces', choices=['si', 'no']), p.add_argument('--ojo'), p.add_argument('--mira'), p.add_argument('--fov', type=float)
    p.add_argument('--exp', type=float, default=0.), p.add_argument('--foto'), p.add_argument('--corte', action='store_true')
    p.add_argument('--solo'), p.add_argument('--arcilla', action='store_true'), p.add_argument('--salida'), p.add_argument('--buena', action='store_true')
    p.add_argument('--muestras', type=int), p.add_argument('--ancho', type=int), p.add_argument('--alto', type=int), p.add_argument('--hilos', type=int)
    p.add_argument('--sin-objetos', action='store_true')
    a = p.parse_args()
    E = t.cargar(a.guion)
    if not a.sin_objetos:
        t.montar_objetos()
    r = t.recuento()
    print('Modelo listo en %.1f s · %s' % (time.time() - T0, r))
    if a.solo:
        c, v = a.solo.split('=')
        for o in bpy.data.collections['estacion'].objects:
            o.hide_render = str(o.get(c)) != v
    vs = [dict(id='suelta', ojo=[float(x) for x in a.ojo.split(',')], mira=[float(x) for x in a.mira.split(',')], fov=a.fov or 60)] if a.ojo else \
        list(E.vistas.values()) if a.vista == 'todas' else [E.vistas[i] for i in a.vista.split(',')] if a.vista else list(E.vistas.values())[:1]
    if not vs:
        raise SystemExit('El guion no define ninguna vista(): usa --ojo y --mira')
    sal = a.salida or os.path.join(t.QA, E.codigo)
    os.makedirs(sal, exist_ok=True)
    an, al = a.ancho or (1280 if a.buena else 640), a.alto or (720 if a.buena else 360)
    e = motor(an, al, a.muestras or (48 if a.buena else 8), a.hilos or (3 if a.buena else 2), 6 if a.buena else 4)
    ultima = None
    for v in vs:
        hora = a.hora if a.hora is not None else v.get('hora') if v.get('hora') is not None else 12.5
        lat, lon = E.plano.get('lat', 40.4), E.plano.get('lon', -3.7)
        el, az = posicion_sol(lat, lon, a.dia, hora)
        luces = (a.luces == 'si') if a.luces else v['luces'] if v.get('luces') is not None else el < 6
        if (hora, luces) != ultima:
            for q in [o for o in bpy.data.objects if o.type == 'LIGHT']:
                bpy.data.objects.remove(q)
            c, s = cielo(el, az)
            encender(1.) if luces else lamparas(0)
            ultima = hora, luces
        for o in bpy.data.collections['estacion'].objects:
            if not a.solo:
                o.hide_render = bool((a.corte or v.get('corte')) and o.get('parte') == (v.get('corte') or 'cover'))
        if a.arcilla:
            arcilla()
        camara(v['ojo'], v['mira'], a.fov or v['fov'])
        t1 = time.time()
        nom = os.path.join(sal, v['id'] + ('' if a.hora is None else '-%gh' % a.hora) + ('-buena' if a.buena else '') + ('-arcilla' if a.arcilla else ''))
        e.render.image_settings.file_format, e.render.image_settings.color_depth = 'OPEN_EXR', '16'
        exr = '/tmp/ver-%d.exr' % os.getpid()
        e.render.filepath = exr
        bpy.ops.render.render(write_still=True)
        tot = c + s * max(0, math.sin(math.radians(el)))
        b = (tot / tot[1]) ** .8 if el > 0 else np.ones(3)
        k = revelar(exr, nom + '.jpg', a.exp, b if not (luces and el < 0) else (1, 1, 1))
        os.remove(exr)
        f = a.foto or v.get('foto_local')
        if f and os.path.exists(f):
            lado_a_lado(nom + '.jpg', f, nom + '-junto.jpg', v['id'])
        print('%s.jpg · sol %.0f°/%.0f° · luces %s · exposición %.3g · %.1f s' % (nom, el, az, 'sí' if luces else 'no', k, time.time() - t1))
    print('Total %.1f s' % (time.time() - T0))


if __name__ == '__main__':
    main()
