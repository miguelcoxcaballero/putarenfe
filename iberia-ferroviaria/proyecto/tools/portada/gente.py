"""Viajeros de los vídeos: siluetas en movimiento, emborronadas por la exposición y sin caras. Solo para la portada."""
import json, math, os, struct
import numpy as np

VEL = float(os.environ.get('VEL', 1))


class Gente:
    def __init__(s, bpy, t, clip):
        s.b, s.t, s.clip = bpy, t, clip; b = open(os.path.join(os.path.dirname(clip.dir), '..', 'gente.bin'), 'rb').read(); n = struct.unpack('<I', b[:4])[0]; s.idx = json.loads(b[4:4 + n]); s.d = memoryview(b)[4 + n + (-(4 + n) % 4):]
        s.r = np.random.default_rng(clip.c.get('gente', {}).get('sem', 5)); s.col = bpy.data.collections.new('gente'); bpy.context.scene.collection.children.link(s.col); s.p = []; s.reparte()

    def v(s, o, n): return np.frombuffer(s.d, '<f4', n * 3, o).reshape(-1, 3)

    def reparte(s):
        q = s.clip.c.get('gente', {}); n, m = q.get('andan', 15), q.get('quietos', 10); c = s.clip; sc = s.b.context.scene; dg = s.b.context.evaluated_depsgraph_get(); V = s.t.Vector; P = s.t.P; T = c.seg
        o1, m1, _ = c.camara(c.N // 2); d = np.array([m1[0] - o1[0], m1[2] - o1[2]]); d /= np.linalg.norm(d); la = np.array([-d[1], d[0]]); A = np.array([o1[0], o1[2]]); cam = np.array([c.camara(f)[0] for f in range(0, c.N, 20)])[:, [0, 2]]; libre = []
        def suelo(x):
            h, p, nn, *_ = sc.ray_cast(dg, V(P(x[0], o1[1] + q.get('sube', 0) - .2, x[1])), V((0, 0, -1)), distance=5); return p.z if h and nn.z > .96 else None
        y0 = min((z for z in (suelo(A + d * k) for k in (0, 1, 2, 3)) if z is not None), key=lambda z: abs(o1[1] - 1.62 - z), default=o1[1] - 1.62) + q.get('sube', 0)
        def pasa(a, b, y):
            v = np.array(b) - a; L = np.linalg.norm(v)
            for h in (.35, 1.1, 1.6):
                for k in (-.25, .25):
                    w = np.array([-v[1], v[0]]) / L * k; r = sc.ray_cast(dg, V(P(a[0] + w[0], y + h, a[1] + w[1])), V(P(v[0], 0, v[1])).normalized(), distance=L)
                    if r[0]: return False
            return all((z := suelo(a + v * u)) is not None and abs(z - y) < .04 for u in np.linspace(.1, .95, 7))
        lejos = q.get('lejos', (5.5, 34)); an = q.get('ancho', .55); ej = math.radians(q['rumbo']) if 'rumbo' in q else None
        for tipo in ['q'] * m + ['a'] * n:
            for _ in range(600):
                a = lejos[0] + (lejos[1] - lejos[0]) * s.r.random() ** 1.35; x = A + d * a + la * s.r.uniform(-1, 1) * a * an; y = suelo(x)
                if y is None or any(u < x[0] < w for u, w in q.get('fuera', ())) or abs(y - y0) > q.get('margen', .22) or np.linalg.norm(cam - x, axis=1).min() < lejos[0] * .8: continue
                if tipo == 'q':
                    if any(np.linalg.norm(x - z) < .75 for z in libre) or not all(pasa(x, x + .55 * np.array([math.cos(g), math.sin(g)]), y) for g in np.arange(0, 6.2, 1.57)): continue
                    g = s.r.uniform(0, 6.28); s.crea(['esperar', 'movil', 'panel', 'esperar', 'movil'][s.r.integers(5)], x, y, g, 0); libre.append(x)
                    if s.r.random() < .4:                    # de charla con alguien
                        z = x + .85 * np.array([math.sin(g), math.cos(g)])
                        if suelo(z) is not None: s.p[-1]['g'] = 'hablar'; s.crea('escuchar', z, y, g + math.pi, 0); libre.append(z)
                    break
                g = (s.r.choice([0, math.pi]) + s.r.normal(0, .3) if s.r.random() < .7 else s.r.choice([1, -1]) * math.pi / 2 + s.r.normal(0, .35)); u = d * math.cos(g) + la * math.sin(g)
                if ej is not None: g = ej + s.r.choice([0, math.pi]) + s.r.normal(0, .12); u = np.array([math.sin(g), math.cos(g)])
                ve = s.r.normal(1.32, .14); a0, b0 = x - u * ve * T * .5, x + u * ve * T * .5
                if any(np.linalg.norm(cam[i * (len(cam) - 1) // 10] - (a0 + (b0 - a0) * i / 10)) < 3.2 for i in range(11)): continue
                if any(u < e[0] < w for u, w in q.get('fuera', ()) for e in (a0, b0)): continue
                if suelo(a0) is None or not pasa(a0, b0, y): continue
                if any(abs(np.cross(np.append(u, 0), np.append(z - a0, 0))[2]) < .5 and 0 < np.dot(z - a0, u) < ve * T for z in libre): continue
                s.crea('andarMaleta' if s.r.random() < .42 else 'andar', a0, y, math.atan2(u[0], u[1]), ve); break
        print('gente', len(s.p), [p['g'] for p in s.p], flush=True)

    def crea(s, g, x, y, giro, ve):
        c = s.idx['cuerpos'][s.r.integers(len(s.idx['cuerpos']))]; me = s.b.data.meshes.new('viajero'); q = c['gestos'][g]; F = np.frombuffer(s.d, '<u4', c['ni'], c['ix']).astype('i4'); n = c['n']; z = np.frombuffer(s.d, 'u1', n, c['zona']); mal = 'm' in q['fr'][0]
        if mal: F = np.concatenate([F, np.frombuffer(s.d, '<u4', c['mni'], c['mix']).astype('i4') + n]); z = np.concatenate([z, np.full(c['mn'], 20, 'u1')])
        me.vertices.add(len(z)); me.loops.add(len(F)); me.loops.foreach_set('vertex_index', F); me.polygons.add(len(F) // 3); me.polygons.foreach_set('loop_start', np.arange(0, len(F), 3, 'i4')); me.polygons.foreach_set('use_smooth', np.ones(len(F) // 3, bool)); me.vertices.foreach_set('co', np.zeros(len(z) * 3, 'f4')); me.update(calc_edges=True)
        ropa = c['ropa'][s.r.integers(8)]; lin = lambda k: [((k >> b & 255) / 255) ** 2.2 for b in (16, 8, 0)]; zz = z[F[::3]]; me.polygons.foreach_set('material_index', np.where(zz == 20, 7, np.where(zz < 2, 0, np.clip(zz.astype(int) - 1, 0, 6))).astype('i4'))
        for k in range(8):
            m = s.b.data.materials.new('vida-gente'); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']; col = [.03, .035, .045] if k == 7 else lin(ropa[k]); p.inputs['Base Color'].default_value = (*col, 1); p.inputs['Roughness'].default_value = .4 if k == 7 else .5 if k < 2 else .85; me.materials.append(m)
        o = s.b.data.objects.new('viajero', me); s.col.objects.link(o); o.pass_index = 0
        s.p.append(dict(o=o, g=g, c=c, x=np.array(x, float), y=y, giro=giro, ve=ve, f=s.r.random(), mal=mal, k=s.r.uniform(.96, 1.04)))

    def en(s, f):
        """Coloca a todos en el fotograma f y devuelve dónde pisa cada uno."""
        T = f / s.clip.fps; pies = []
        for p in s.p:
            q = p['c']['gestos'][p['g']]; n = q['n']; fa = ((T * p['ve'] / (q['S'] * p['k']) if p['ve'] else T / q['seg']) + p['f']) % 1 * n; i = int(fa) % n; j = (i + 1) % n; a = fa - int(fa); e = lambda k: np.concatenate([s.v(q['fr'][k]['p'], p['c']['n'])] + ([s.v(q['fr'][k]['m'], p['c']['mn'])] if p['mal'] else []))
            v = (e(i) * (1 - a) + e(j) * a) * p['k']; c, sn = math.cos(p['giro']), math.sin(p['giro']); x = p['x'] + np.array([sn, c]) * p['ve'] * T; X = v[:, 0] * c + v[:, 2] * sn + x[0]; Z = -v[:, 0] * sn + v[:, 2] * c + x[1]; p['o'].data.vertices.foreach_set('co', np.stack([X, -Z, v[:, 1] + p['y']], 1).astype('f4').ravel()); s.veloz(p, q, n, i, j, e, c, sn); p['o'].data.update(); pies.append((x[0], p['y'], x[1])); p['V'] = np.stack([X, v[:, 1] + p['y'], Z], 1)
        return np.array(pies, 'f4').reshape(-1, 3)

    def veloz(s, p, q, n, i, j, e, c, sn):
        """Velocidad de cada vértice, para que Cycles los emborrone mientras el obturador está abierto."""
        r = (p['ve'] / (q['S'] * p['k']) if p['ve'] else 1 / q['seg']) * n; w = (e(j) - e(i)) * p['k'] * r; x, z = w[:, 0] * c + w[:, 2] * sn + sn * p['ve'], -w[:, 0] * sn + w[:, 2] * c + c * p['ve']
        at = p['o'].data.attributes; u = at.get('velocity') or at.new('velocity', 'FLOAT_VECTOR', 'POINT'); u.data.foreach_set('vector', (np.stack([x, -z, w[:, 1]], 1) * VEL).astype('f4').ravel())

    def sombra(s, dsol, res=.03):
        """Mapa de sombra: qué tapan los viajeros vistos desde el sol. Devuelve ejes, origen y rejilla."""
        if not s.p or dsol[1] < .02: return None
        r = np.cross(dsol, (0, 1, 0)); r /= np.linalg.norm(r); u = np.cross(r, dsol); V = np.concatenate([p['V'] for p in s.p]); a, b = V @ r, V @ u; a0, b0 = a.min() - .2, b.min() - .2; W, H = int((a.max() - a0 + .4) / res) + 1, int((b.max() - b0 + .4) / res) + 1
        if W * H > 4e7: return None
        g = np.zeros((H, W), 'f4'); g[((b - b0) / res).astype(int), ((a - a0) / res).astype(int)] = 1; from scipy.ndimage import grey_closing, gaussian_filter
        return dict(r=r, u=u, o=(a0, b0), res=res, g=gaussian_filter(grey_closing(g, size=(5, 5)), 1.4))
