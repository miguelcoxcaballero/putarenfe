"""Vídeos de la portada: estaciones del juego trazadas con rayos.

    python3 rodar.py CLIP claves     fotogramas clave con Cycles (muchas muestras, sin ruido)
    python3 rodar.py CLIP pasos      posición exacta de cada fotograma (una muestra)
    python3 rodar.py CLIP montar     proyecta las claves en cada fotograma, añade cielo, aire y revelado
    python3 rodar.py CLIP prueba     una sola clave pequeña, ya revelada

Los planos están en planos.py. Todo se puede cortar y seguir: lo hecho no se repite.
Las claves llevan la luz completa. Entre claves solo se mueve la cámara (o un tren rígido), así
que cada píxel se busca en las claves vecinas por su posición real en el mundo, sin parpadeos.
"""
import gzip, json, math, os, struct, subprocess, sys, time
import numpy as np
AQUI = os.path.dirname(os.path.abspath(__file__)); EST = os.path.join(AQUI, '..', 'estaciones3d'); DIST = os.path.join(AQUI, '..', '..', 'dist')
sys.path[:0] = [EST, AQUI]
TRAB = os.environ.get('PORTADA', '/home/user/qa/portada'); CIELO = os.path.join(TRAB, 'cielo')
KSOL = 170.                                                  # klux del sol fuera de la atmósfera, como el taller
import planos                                                # noqa: E402


def suave(x): return x * x * x * (x * (6 * x - 15) + 10)
def nor(a): a = np.asarray(a, float); return a / np.linalg.norm(a)


class Clip:
    def __init__(s, nombre):
        c = dict(planos.CLIPS[nombre])
        if os.environ.get('ENSAYO'): W, H, seg = os.environ['ENSAYO'].split('x'); c.update(tam=(int(W), int(H)), seg=float(seg), muestras=8, claves=3)   # proceso entero en pequeño
        s.c, s.n = c, nombre; s.dir = os.path.join(TRAB, 'clips', nombre); os.makedirs(s.dir, exist_ok=True)
        s.fps, s.seg = c.get('fps', 30), c.get('seg', 6); s.N = round(s.fps * s.seg); s.W, s.H = c.get('tam', (1280, 720))
        k = c.get('claves', 7); s.K = [round(i * (s.N - 1) / (k - 1)) for i in range(k)]

    def camara(s, f):
        """ojo, mira, fov en el fotograma f. Recorrido Catmull-Rom con arranque y final suaves."""
        c = s.c; t = f / (s.N - 1); r = c.get('ritmo', .25); t = t * (1 - r) + suave(t) * r; a, b = c.get('tramo', (0, 1)); t = a + (b - a) * t
        def en(q):
            q = np.asarray(q, float)
            if len(q) == 1: return q[0]
            x = t * (len(q) - 1); i = min(int(x), len(q) - 2); u = x - i; g = lambda j: q[j] if 0 <= j < len(q) else (2 * q[0] - q[1] if j < 0 else 2 * q[-1] - q[-2])
            a, b, d, e = g(i - 1), g(i), g(i + 1), g(i + 2); return .5 * (2 * b + (d - a) * u + (2 * a - 5 * b + 4 * d - e) * u * u + (3 * b - a - 3 * d + e) * u ** 3)
        ojo, mira = en(c['ojo']), en(c['mira'])
        if c.get('paso'):                                     # andar: vaivén leve al ritmo de los pasos
            T = f / s.fps; w = 2 * math.pi * c.get('cadencia', 1.72); am = c['paso']; lado = nor(np.cross(mira - ojo, (0, 1, 0)))
            d = np.array([0, .016 * am * math.sin(w * T) + .004 * am * math.sin(w * .5 * T + 1), 0]) + lado * .013 * am * math.sin(w * .5 * T + .6)
            ojo = ojo + d; mira = mira + d * .55 + lado * .03 * am * math.sin(T * .9)
        return ojo, mira, float(np.interp(t, [0, 1], c['fov'] if isinstance(c['fov'], tuple) else (c['fov'],) * 2))

    def base(s, f):
        o, m, fov = s.camara(f); F = nor(m - o); R = nor(np.cross(F, (0, 1, 0))); return o, F, R, np.cross(R, F), math.tan(math.radians(fov) / 2)

    def tren(s, f):
        """Desplazamiento del tren en z, en metros."""
        q = s.c.get('tren')
        if not q: return 0.
        T = f / s.fps; v, a = q.get('v', 0), q.get('a', 0); tp = -v / a if a and v * a < 0 else 1e9; T = min(T, tp); return q['z'] + v * T + a * T * T / 2

    def sol(s):
        from ver_est import posicion_sol
        p = json.load(open(os.path.join(DIST, 'estaciones', 'planos', s.c['est'] + '.json'))); el, az = posicion_sol(p['lat'], p['lon'], s.c.get('dia', 140), s.c['hora'])
        el, az = s.c.get('sol', (el, az)); return el, (az - p['bearing']) % 360, p

    def nubes(s, modo, W, H, sal, T, extra=()):
        el, az, _ = s.sol(); n = s.c.get('nubes', {})
        a = [modo, W, H, sal, T, el, az, n.get('cob', .5), n.get('den', .045), n.get('base', 1100), n.get('techo', 3000), n.get('sem', 7), n.get('bruma', 1), *extra]
        r = subprocess.run([CIELO, *map(str, a)], capture_output=True, text=True, check=True); return [float(x) for x in r.stdout.split()]

    def cielo_pano(s):
        r = os.path.join(s.dir, 'pano')
        if not os.path.exists(r + '.json'):
            x = s.nubes('pano', 2048, 1024, r + '.f32', 0); json.dump(x, open(r + '.json', 'w'))
        return np.fromfile(r + '.f32', '<f4').reshape(1024, 2048, 3), np.array(json.load(open(r + '.json')))


# ---- Escena -------------------------------------------------------------------------------------------------
def ciudad(p, codigo, radio=1500):
    """Edificios reales de alrededor (huella y altura de la capa urbana), sin los de la propia estación."""
    r = os.path.join(DIST, 'complementos', 'ciudad', 'datos', codigo + '.bin')
    if not os.path.exists(r): return []
    b = open(r, 'rb').read(); b = gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b; n = struct.unpack('<I', b[4:8])[0]; cab = json.loads(b[8:8 + n])
    def col(k): o, m = cab['columnas'].get('ed.' + k, (0, 0)); return b[8 + n + o:8 + n + o + m]
    def ent(q):
        s, x, k = [], 0, 0
        for v in q:
            x |= (v & 127) << k; k += 7
            if not v & 128: s.append(x); x = k = 0
        return s
    dl = lambda u: (u >> 1) ^ -(u & 1); an, ve, ba, al, te, xy = (ent(col(k)) for k in ('anillos', 'vertices', 'base', 'alero', 'tejado', 'xy')); O = p.get('origin') or cab['marco']['origen']; rad = math.radians(p.get('bearing', cab['marco']['rumbo']))
    e0, n0 = (O['lon'] - cab['ref']['lon']) * cab['kx'], (O['lat'] - cab['ref']['lat']) * cab['kz']; c, s_ = math.cos(rad), math.sin(rad); q = cab['paso']; sal = []; t = j = e = no = 0
    for i, k in enumerate(an):
        an1 = []
        for _ in range(k):
            a = []
            for _ in range(ve[j]):
                e += dl(xy[t]); no += dl(xy[t + 1]); t += 2; E, N = e * q - e0, no * q - n0; a.append((-E * c + N * s_, E * s_ + N * c))
            j += 1; an1.append(a)
        if an1 and len(an1[0]) > 2: sal.append((an1[0], ba[i] * q, al[i] * q, te[i] * q))
    zonas = [(h['x'], h['z'], h['w'] / 2 + 1, h['d'] / 2 + 1, math.radians(h.get('angle', 0))) for h in p['halls'] + p['roofs'] + p['platforms']] + [(v['x'], (v['z0'] + v['z1']) / 2, 2.4, (v['z1'] - v['z0']) / 2, 0) for v in p['tracks']]
    def dentro(x, z): return any(abs(math.cos(g) * (x - X) - math.sin(g) * (z - Z)) < w and abs(math.sin(g) * (x - X) + math.cos(g) * (z - Z)) < d for X, Z, w, d, g in zonas)
    return [f for f in sal if not dentro(*np.mean(f[0], 0)) and not any(dentro(*v) for v in f[0]) and math.hypot(*np.mean(f[0], 0)) < radio]


def monta(clip, luz=True):
    import bpy, taller_est as t, ver_est as ve
    c = clip.c; E = t.cargar(os.path.join(EST, 'estaciones', 'e' + c['est'] + '.py'))
    import leer_est; leer_est.HORA = c['hora'] + .4 / 60
    # Relojes de obra: las agujas van en el marco de su esfera, salvo las de la caja de Chamartín, que solo saben dónde está su pivote.
    for o in bpy.data.objects:
        z = o.get('pieza') or ''
        if not z.startswith('aguja'): continue
        h = leer_est.HORA; g = h / 12 if 'hora' in z else h * 60 % 1 if 'segund' in z else int(h * 60) / 60; R = np.eye(4); k = -2 * math.pi * (g % 1); R[:2, :2] = [[math.cos(k), -math.sin(k)], [math.sin(k), math.cos(k)]]
        if o.name.startswith('agujas'): q = E.moviles[o['movil']]; M = t._mat(q['x'], q['y'], q['z'], math.degrees(q['giro'])); o.matrix_world = t._a_bl(M @ R @ np.linalg.inv(M)) @ o.matrix_world
        else: o.matrix_world = o.matrix_world @ t._a_bl(R)
    if not c.get('sin_objetos'): t.montar_objetos()
    import vida; bpy.context.view_layer.update()
    if luz: print('materiales gastados', vida.desgasta(bpy.data, c), flush=True)
    el, az, p = clip.sol(); e = bpy.context.scene; nodos = bpy.data
    # Cielo como luz y como reflejo
    pano, S = clip.cielo_pano(); w = nodos.worlds.new('cielo'); e.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']
    h, a = pano.shape[:2]; i = (np.arange(a) + .5) / a; im = nodos.images.new('pano', a, h, float_buffer=True, alpha=False); im.colorspace_settings.name = 'Non-Color'
    q = pano[::-1][:, ((.75 - i) % 1 * a).astype(int)]; im.pixels.foreach_set(np.concatenate([q, np.ones((h, a, 1), 'f4')], 2).astype('f4').ravel()); im.pack()
    x = nt.nodes.new('ShaderNodeTexEnvironment'); x.image = im; nt.links.new(x.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = KSOL; w.cycles.sampling_method = 'MANUAL'; w.cycles.sample_map_resolution = 512
    if el > -.3:
        l = nodos.lights.new('sol', 'SUN'); so = S * KSOL * c.get('fuerza_sol', 1); l.energy, l.color, l.angle = float(so.max()), tuple(so / so.max()), math.radians(.6)
        d = ve.direccion_sol(el, az + t.E.rumbo); o = nodos.objects.new('sol', l); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = t.Vector(t.P(*d)).to_track_quat('Z', 'Y'); e.collection.objects.link(o)
    luces = c.get('luces', el < 6)
    if luz: ve.encender(c.get('luz', 1.)) if luces else ve.lamparas(c.get('lamparas', .25))
    # Ciudad y suelo hasta el horizonte
    bm = {}; rng = np.random.default_rng(4); V, F, M = [], [], []
    if c.get('ciudad', True):
        for an, b0, h1, te in ciudad(p, c['est']):
            y0 = c.get('cota', 0); k = len(V); n = len(an); H = y0 + max(h1, b0 + 3) + te * .5
            ar = sum(an[i][0] * an[(i + 1) % n][1] - an[(i + 1) % n][0] * an[i][1] for i in range(n)); an = an if ar > 0 else an[::-1]
            V += [(x, -z, y0 + b0 - .4) for x, z in an] + [(x, -z, H) for x, z in an]; m = int(rng.integers(0, 5))
            for i in range(n): F.append((k + i, k + (i + 1) % n, k + n + (i + 1) % n, k + n + i)); M.append(m)
            F.append(tuple(k + n + i for i in range(n))); M.append(5)
        me = nodos.meshes.new('ciudad'); me.from_pydata(V, [], F); me.update()
        for i, col in enumerate([(.56, .46, .36), (.62, .56, .47), (.47, .30, .22), (.66, .64, .60), (.50, .47, .43), (.33, .27, .23)]): me.materials.append(fachada(nodos, i, col))
        me.polygons.foreach_set('material_index', np.array(M, 'i4')); bpy.context.view_layer.update(); o = nodos.objects.new('ciudad', me); e.collection.objects.link(o)
    if c.get('suelo') is not None:
        me = nodos.meshes.new('llano'); g = 9000; y = c['suelo']; me.from_pydata([(-g, -g, y), (g, -g, y), (g, g, y), (-g, g, y)], [], [(0, 1, 2, 3)]); me.materials.append(asfalto(nodos)); e.collection.objects.link(nodos.objects.new('llano', me))
    # Pantallas con sus salidas de verdad
    f = os.path.join(TRAB, 'pantallas', clip.n + '.png'); f = f if os.path.exists(f) else os.path.join(TRAB, 'pantallas', c['est'] + '.png')
    if os.path.exists(f):
        for m in nodos.materials:
            if m.get('material') == 'pantalla' or m.name.startswith('pantalla'):
                n = m.node_tree; pb = n.nodes.get('Principled BSDF')
                if not pb: continue
                g = n.nodes.new('ShaderNodeTexImage'); g.image = nodos.images.load(f, check_existing=True); g.extension = 'EXTEND'; uv = n.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'UV'; n.links.new(uv.outputs[0], g.inputs[0]); n.links.new(g.outputs[0], pb.inputs['Emission Color']); pb.inputs['Emission Strength'].default_value = c.get('brillo', 2.2)
    if c.get('tren'):
        q = c['tren']; r = os.path.join(TRAB, 'trenes', q['serie'] + '.blend'); padre = nodos.objects.new('tren', None); e.collection.objects.link(padre)
        with nodos.libraries.load(r) as (de, a_): a_.objects = de.objects
        for i in nodos.images:                               # las libreas se buscan desde la carpeta del proyecto
            if 'libreas' in i.filepath: i.filepath = os.path.join(os.path.dirname(os.path.join(DIST, i.filepath.split('dist/')[-1])), q.get('librea', 'ave-antigua') + '.webp'); i.reload()
        for o in a_.objects:
            if o is not None and o.type in ('CAMERA', 'LIGHT'): nodos.objects.remove(o); continue
            if o is None or (o.type == 'MESH' and o.name.lower().startswith(('suelo', 'plano'))): continue
            # El tren viene posado sobre un trozo de vía de muestra: la vía buena es la de la estación.
            if o.type == 'MESH' and o.parent is None and max((o.matrix_basis @ t.Vector(v)).z for v in o.bound_box) < .02: nodos.objects.remove(o); continue
            e.collection.objects.link(o); o.pass_index = 1
            if o.parent is None: o.parent = padre
        padre.location = t.P(q['x'], q.get('y', 0) - .68, 0)
        if q.get('girado'): padre.rotation_euler = (0, 0, math.pi)
        clip.padre = padre
    bpy.context.view_layer.update(); vida.reparte(bpy, t, clip)
    for o in list(nodos.objects):
        if o.type == 'MESH' and o.name in c.get('oculta', ()): o.hide_render = True
    return e


def fachada(D, i, col):
    """Fachada creíble de lejos: huecos en retícula, plantas marcadas y algo de suciedad."""
    m = D.materials.new('fachada%d' % i); m.use_nodes = True; n = m.node_tree; pb = n.nodes['Principled BSDF']; L = n.links.new; N = n.nodes.new
    g = N('ShaderNodeNewGeometry'); s = N('ShaderNodeSeparateXYZ'); L(g.outputs['Position'], s.inputs[0]); nn = N('ShaderNodeSeparateXYZ'); L(g.outputs['Normal'], nn.inputs[0])
    def M(o, a, b=None):
        x = N('ShaderNodeMath'); x.operation = o
        for k, v in enumerate((a, b)):
            if v is None: continue
            if isinstance(v, (int, float)): x.inputs[k].default_value = v
            else: L(v, x.inputs[k])
        return x.outputs[0]
    if i == 5: pb.inputs['Base Color'].default_value = (*col, 1); pb.inputs['Roughness'].default_value = .9; return m
    u = M('SUBTRACT', M('MULTIPLY', s.outputs[0], nn.outputs[1]), M('MULTIPLY', s.outputs[1], nn.outputs[0])); an, al = 2.6 + .25 * i, 3.1
    fu = M('FRACT', M('DIVIDE', u, an)); fz = M('FRACT', M('DIVIDE', s.outputs[2], al)); h = M('MULTIPLY', M('LESS_THAN', M('ABSOLUTE', M('SUBTRACT', fu, .5)), .22), M('LESS_THAN', M('ABSOLUTE', M('SUBTRACT', fz, .52)), .27))
    no = N('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = .09; L(g.outputs['Position'], no.inputs['Vector']); mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (*[c * .72 for c in col], 1); mx.inputs[7].default_value = (*[min(1, c * 1.12) for c in col], 1); L(no.outputs[0], mx.inputs[0])
    q = N('ShaderNodeMix'); q.data_type = 'RGBA'; L(h, q.inputs[0]); L(mx.outputs[2], q.inputs[6]); q.inputs[7].default_value = (.035, .042, .05, 1); L(q.outputs[2], pb.inputs['Base Color']); L(M('SUBTRACT', .85, M('MULTIPLY', h, .72)), pb.inputs['Roughness']); return m


def asfalto(D):
    m = D.materials.new('llano'); m.use_nodes = True; n = m.node_tree; pb = n.nodes['Principled BSDF']; no = n.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = .02; g = n.nodes.new('ShaderNodeNewGeometry'); n.links.new(g.outputs['Position'], no.inputs['Vector'])
    x = n.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs[6].default_value = (.12, .12, .115, 1); x.inputs[7].default_value = (.24, .23, .2, 1); n.links.new(no.outputs[0], x.inputs[0]); n.links.new(x.outputs[2], pb.inputs['Base Color']); pb.inputs['Roughness'].default_value = .85; return m


def coloca(clip, f):
    import ver_est as ve, taller_est as t
    o, m, fov = clip.camara(f); ve.camara(o, m, fov)
    if clip.c.get('tren'): p = clip.padre; q = clip.c['tren']; p.location = t.P(q['x'], q.get('y', 0) - .68, clip.tren(f))


def pases(e, luz):
    v = e.view_layers[0]; v.use_pass_position = True; v.use_pass_object_index = True; v.use_pass_combined = True; e.render.film_transparent = True; e.render.use_compositing = False
    s = e.render.image_settings
    try: s.media_type = 'MULTI_LAYER_IMAGE'
    except Exception: pass
    s.file_format = 'OPEN_EXR_MULTILAYER'; s.color_depth = '32'; s.exr_codec = 'ZIPS'


def lee(ruta):
    """EXR multicapa → dict de canales float32."""
    import OpenEXR
    with OpenEXR.File(ruta, separate_channels=True) as f: return {k: np.asarray(v.pixels, 'f4') for p in f.parts for k, v in p.channels.items() if 'Noisy' not in k}


def canales(d):
    g = lambda s, *ks: np.stack([next(v for k, v in d.items() if s in k and k.endswith('.' + q)) for q in ks], -1)
    P = g('Position', 'X', 'Y', 'Z'); P = np.stack([P[..., 0], P[..., 2], -P[..., 1]], -1); i = next((v for k, v in d.items() if 'Index' in k), None)
    return g('Combined', 'R', 'G', 'B', 'A'), P, i


def claves(clip, solo=None, tam=None, muestras=None, hilos=4, con=False):
    import bpy, ver_est as ve
    pend = [f for f in (solo or clip.K) if tam or not os.path.exists(f'{clip.dir}/k{f:03d}.exr')]
    if not pend: return
    T = time.time(); e = monta(clip); W, H = tam or (clip.W, clip.H); ve.motor(W, H, muestras or clip.c.get('muestras', 22), hilos, clip.c.get('rebotes', 6)); e.cycles.adaptive_threshold = .02; pases(e, True); print('escena', round(time.time() - T), 's', flush=True)
    if con: import taller_est as t; from gente import Gente; bpy.context.view_layer.update(); G = Gente(bpy, t, clip)
    for f in pend:
        T = time.time(); coloca(clip, f); con and G.en(f); s = f'{clip.dir}/' + ('p' if tam else 'k') + f'{f:03d}'; e.render.filepath = s + '-.exr'; bpy.ops.render.render(write_still=True); os.replace(s + '-.exr', s + '.exr'); print(clip.n, 'clave', f, round(time.time() - T, 1), 's', flush=True)


def turno(fs):
    """PARTE=i/n reparte los fotogramas entre n procesos."""
    i, n = map(int, os.environ.get('PARTE', '0/1').split('/')); return fs[i::n]


def pasos(clip, hilos=4):
    import bpy, ver_est as ve
    fs = [f for f in turno(list(range(clip.N))) if not os.path.exists(f'{clip.dir}/g{f:03d}.npz')]
    if not fs: return
    e = monta(clip, False); ve.motor(clip.W, clip.H, 1, hilos, 0); e.cycles.use_denoising = False; e.cycles.use_adaptive_sampling = False; e.cycles.transparent_max_bounces = 16; pases(e, False); e.world = None
    e.view_layers[0].use_pass_diffuse_direct = True; e.cycles.max_bounces = 1
    for o in bpy.data.objects:
        if o.type == 'LIGHT': o.hide_render = o.name != 'sol'
    e.cycles.pixel_filter_type = 'BOX'; e.cycles.filter_width = .01
    for f in fs:
        T = time.time(); coloca(clip, f); s = f'{clip.dir}/g{f:03d}'; e.render.filepath = s + '.exr'; bpy.ops.render.render(write_still=True); D = lee(s + '.exr'); C, P, i = canales(D); o = clip.base(f)[0]; sol = sum(v for k, v in D.items() if 'iffuse' in k and 'irect' in k and k[-1] in 'RGB')
        np.savez(s + '-.npz', s=np.asarray(sol) > 1e-3, L=np.where(C[..., 3] > 0, np.linalg.norm(P - o, axis=-1), np.nan).astype('f4'), i=(i > .5) if i is not None else np.zeros(1, bool)); os.replace(s + '-.npz', s + '.npz'); os.remove(s + '.exr')
        if f % 20 == 0: print(clip.n, 'paso', f, round(time.time() - T, 1), 's', flush=True)


PASO_GENTE = 1                 # un instante por fotograma, con el obturador abierto algo más que lo que dura


def gente(clip, hilos=4, paso=PASO_GENTE):
    """Los viajeros solos, con la luz de la estación, en cada fotograma y a media resolución. Guarda además sus sombras y dónde pisan."""
    import bpy, ver_est as ve, taller_est as t; from gente import Gente
    if clip.c.get('gente') == 0: return
    fs = [f for f in turno(([int(x) for x in os.environ['SOLO'].split(',')] if 'SOLO' in os.environ else list(range(0, clip.N, paso)))) if not os.path.exists(f'{clip.dir}/v{f:03d}.npz')]
    if not fs: return
    e = monta(clip); bpy.context.view_layer.update(); G = Gente(bpy, t, clip)
    for o in bpy.data.objects:
        if o.type == 'MESH' and not o.name.startswith('viajero'): o.visible_camera = False
    esc = 2; ve.motor(clip.W // esc, clip.H // esc, clip.c.get('muestras_gente', 12), hilos, 3); e.cycles.use_adaptive_sampling = False; e.render.use_motion_blur = True; e.render.motion_blur_shutter = float(os.environ.get('OBT', 2.2)); pases(e, True); el, az, _ = clip.sol(); ds = ve.direccion_sol(el, az + t.E.rumbo)
    for f in fs:
        T = time.time(); g = min(f, clip.N - 1); coloca(clip, g); pies = G.en(g); s = f'{clip.dir}/v{f:03d}'; e.render.filepath = s + '.exr'; bpy.ops.render.render(write_still=True); C, P, i = canales(lee(s + '.exr')); o = clip.base(g)[0]; m = np.argwhere(C[..., 3] > .01); q = G.sombra(ds) or {}
        y0, x0 = m.min(0) if len(m) else (0, 0); y1, x1 = m.max(0) + 1 if len(m) else (1, 1); np.savez_compressed(s + '-.npz', esc=esc, caja=np.array([y0, y1, x0, x1]), C=C[y0:y1, x0:x1].astype('f2'), L=np.linalg.norm(P - o, axis=-1)[y0:y1, x0:x1].astype('f4'), pies=pies, **{'s_' + k: v if k != 'g' else (v * 255).astype('u1') for k, v in q.items()}); os.replace(s + '-.npz', s + '.npz'); os.remove(s + '.exr')
        if f % 20 == 0 or 'SOLO' in os.environ: print(clip.n, 'gente', f, round(time.time() - T, 1), 's', flush=True)


if __name__ == '__main__':
    c = Clip(sys.argv[1]); q = sys.argv[2]
    H_ = int(os.environ.get('HILOS', 4))
    if q == 'claves': claves(c)
    elif q == 'pasos': pasos(c, H_)
    elif q == 'gente': gente(c, H_)
    elif q == 'montar': import montar; montar.monta(c, *map(int, sys.argv[3:5]))
    elif q == 'prueba':
        fs = [int(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 else [c.N // 2]; tam = (640, 360); claves(c, fs, tam, int(os.environ.get('M', 16)), int(os.environ.get('HILOS', 3)), c.c.get('gente') != 0); import montar; [montar.muestra(c, f, tam) for f in fs]
