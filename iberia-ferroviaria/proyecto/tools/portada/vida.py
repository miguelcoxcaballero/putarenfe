"""Imperfecciones: lo que separa un edificio usado de un folleto. Suciedad, desgaste, chapa que hace aguas y cosas por el suelo."""
import math
import numpy as np


def desgasta(D, c, saltar=('fachada', 'llano', 'vida', 'arcilla')):
    """Mete uso en todos los materiales sin tocar sus texturas."""
    F = c.get('desgaste', 1.); hechos = 0
    for m in D.materials:
        if not m.use_nodes or m.name.startswith(saltar) or m.get('gastado'): continue
        nt = m.node_tree; pb = nt.nodes.get('Principled BSDF')
        if not pb or not any(l.from_node == pb for l in nt.links): continue
        N, L = nt.nodes.new, nt.links.new; m['gastado'] = 1; hechos += 1; nom = (m.get('material') or m.name).lower(); metal = pb.inputs['Metallic'].default_value > .4 or any(k in nom for k in ('acero', 'chapa', 'alumin', 'zinc', 'metal'))
        def M(o, a, b=None, k=None, lim=False):
            x = N('ShaderNodeMath'); x.operation = o; x.use_clamp = lim
            for i, v in enumerate((a, b, k)):
                if v is None: continue
                if isinstance(v, (int, float)): x.inputs[i].default_value = v
                else: L(v, x.inputs[i])
            return x.outputs[0]
        def R(x, a, b, c0=0., d=1.):
            q = N('ShaderNodeMapRange'); q.interpolation_type = 'SMOOTHSTEP'; L(x, q.inputs[0])
            for i, v in enumerate((a, b, c0, d)): q.inputs[i + 1].default_value = v
            return q.outputs[0]
        g = N('ShaderNodeNewGeometry'); P = g.outputs['Position']; s = N('ShaderNodeSeparateXYZ'); L(g.outputs['Normal'], s.inputs[0]); nz = s.outputs[2]
        def ruido(esc, det=3., ru=.55, est=None, dist=0.):
            x = N('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = esc; x.inputs['Detail'].default_value = det; x.inputs['Roughness'].default_value = ru; x.inputs['Distortion'].default_value = dist; v = P
            if est: q = N('ShaderNodeVectorMath'); q.operation = 'MULTIPLY'; L(P, q.inputs[0]); q.inputs[1].default_value = est; v = q.outputs[0]
            L(v, x.inputs['Vector']); return x.outputs[0]
        piso, pared = R(nz, .86, .97), R(M('ABSOLUTE', nz), .5, .2)
        grande, medio, fino = ruido(.33, 4), ruido(2.1, 5, .62, None, .6), ruido(19, 3)
        # Polvo en los rincones y escurridos bajo cornisas y tornillos
        ao = N('ShaderNodeAmbientOcclusion'); ao.samples = 2; ao.inputs['Distance'].default_value = .45; rin = M('MULTIPLY', R(ao.outputs['AO'], .92, .35), M('ADD', .45, medio), None, True)
        churre = M('MULTIPLY', R(ruido(1, 4, .6, (5.5, 5.5, .22)), .53, .74), M('MULTIPLY', pared, R(grande, .35, .62)))
        # Suelo: camino pisado, manchas de café, chicles y roces
        man = M('MULTIPLY', piso, R(ruido(.9, 3, .5, None, 1.4), .60, .70, 0, .55))
        v = N('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 1.35; L(P, v.inputs['Vector']); sc = N('ShaderNodeSeparateColor'); L(v.outputs['Color'], sc.inputs[0])
        chi = M('MULTIPLY', M('MULTIPLY', piso, M('LESS_THAN', v.outputs['Distance'], M('MULTIPLY', sc.outputs[0], .026))), M('LESS_THAN', sc.outputs[1], .42))
        roce = M('MULTIPLY', piso, R(ruido(1, 5, .7, (2.2, 13, 1), 1.), .62, .72, 0, .6))
        suc = M('MULTIPLY', F, M('ADD', M('ADD', M('MULTIPLY', rin, .62), M('MULTIPLY', churre, .55)), M('ADD', M('MULTIPLY', man, .42), M('ADD', M('MULTIPLY', chi, .7), M('MULTIPLY', roce, .2)))), None, True); suc = M('MINIMUM', suc, .85)
        e = pb.inputs['Base Color']; var = N('ShaderNodeMix'); var.data_type = 'RGBA'; var.blend_type = 'MULTIPLY'; var.inputs[0].default_value = 1
        if e.links: L(e.links[0].from_socket, var.inputs[6])
        else: var.inputs[6].default_value = e.default_value
        k = M('ADD', .84, M('ADD', M('MULTIPLY', grande, .2 * F), M('MULTIPLY', medio, .12 * F))); cc = N('ShaderNodeCombineColor'); L(k, cc.inputs[0]); L(M('MULTIPLY', k, .992), cc.inputs[1]); L(M('MULTIPLY', k, .97), cc.inputs[2]); L(cc.outputs[0], var.inputs[7])
        mz = N('ShaderNodeMix'); mz.data_type = 'RGBA'; L(suc, mz.inputs[0]); L(var.outputs[2], mz.inputs[6]); mz.inputs[7].default_value = (.055, .046, .036, 1); L(mz.outputs[2], e)
        r = pb.inputs['Roughness']; r0 = r.links[0].from_socket if r.links else r.default_value
        L(M('ADD', M('ADD', r0, M('MULTIPLY', M('SUBTRACT', medio, .42), .42 * F)), M('ADD', M('MULTIPLY', suc, .35), M('MULTIPLY', R(grande, .45, .65), M('MULTIPLY', piso, .16))), None, True), r)
        # Nada es plano: chapas que hacen aguas, baldosas desniveladas, enlucidos a mano. Y cantos romos.
        b = N('ShaderNodeBump'); b.inputs['Strength'].default_value = 1; b.inputs['Distance'].default_value = 1
        L(M('ADD', M('MULTIPLY', ruido(.8 if metal else .55, 2), (.009 if metal else .005) * F), M('ADD', M('MULTIPLY', medio, .0012 * F), M('MULTIPLY', fino, .00022 * F))), b.inputs['Height'])
        n = pb.inputs['Normal']; bi = N('ShaderNodeBevel'); bi.samples = 2; bi.inputs['Radius'].default_value = .007
        if n.links: L(n.links[0].from_socket, bi.inputs['Normal'])
        L(bi.outputs[0], b.inputs['Normal']); L(b.outputs[0], n)
    return hechos


def _mat(D, n, col, ru=.7, metal=0., emi=0.):
    m = D.materials.new('vida-' + n); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (*col, 1); p.inputs['Roughness'].default_value = ru; p.inputs['Metallic'].default_value = metal; return m


class Bolsa:
    """Cosas pequeñas hechas aquí mismo. Todas con el origen en el suelo."""
    def __init__(s, bpy, semilla=1):
        s.b, s.D, s.r = bpy, bpy.data, np.random.default_rng(semilla); s.col = bpy.context.scene.collection; s.m = {}

    def mat(s, n, *a, **k):
        if n not in s.m: s.m[n] = _mat(s.D, n, *a, **k)
        return s.m[n]

    def malla(s, n, V, F, mats, idx=None, suave=False):
        me = s.D.meshes.new(n); me.from_pydata([tuple(map(float, v)) for v in V], [], F); [me.materials.append(m) for m in mats]
        if idx: me.polygons.foreach_set('material_index', np.array(idx, 'i4'))
        if suave: me.polygons.foreach_set('use_smooth', np.ones(len(F), bool))
        me.update(); return me

    def pon(s, me, p, giro=None, esc=1., inc=(0, 0)):
        o = s.D.objects.new(me.name, me); o.location = p; o.rotation_euler = (*inc, s.r.uniform(0, 6.28) if giro is None else giro); o.scale = (esc,) * 3; s.col.objects.link(o); return o

    def torno(s, n, perfil, mats, k=20, idx=None, suave=True):
        V, F, I = [], [], []
        for r, z in perfil: V += [(r * math.cos(6.2832 * i / k), r * math.sin(6.2832 * i / k), z) for i in range(k)]
        for j in range(len(perfil) - 1):
            for i in range(k): F.append((j * k + i, j * k + (i + 1) % k, (j + 1) * k + (i + 1) % k, (j + 1) * k + i)); I.append(idx[j] if idx else 0)
        return s.malla(n, V, F, mats, I, suave)

    def hoja(s, i):
        a = [(.36, .19, .05), (.42, .30, .07), (.25, .13, .05), (.30, .33, .10)][i % 4]; w, l = .028, .05; V = []
        for u in range(5):
            x = (u / 4 - .5) * 2 * l; h = w * math.sin(math.pi * (u + .35) / 4.7); z = .006 + .012 * (abs(u - 2) / 2) ** 2 * s.r.uniform(.4, 1.8); V += [(x, -h, z + s.r.uniform(0, .008)), (x, 0, z * .5), (x, h, z + s.r.uniform(0, .008))]
        return s.malla('hoja%d' % i, V, [(q * 3 + j, q * 3 + 3 + j, q * 3 + 4 + j, q * 3 + 1 + j) for q in range(4) for j in range(2)], [s.mat('hoja%d' % (i % 4), a, .6)])

    def papel(s, i):
        w, l = [(.04, .11), (.074, .105), (.105, .148)][i % 3]; V, F = [], []
        for a in range(6):
            for b in range(4): V.append(((a / 5 - .5) * l, (b / 3 - .5) * w, .002 + abs(s.r.normal(0, .004)) * (1.8 if a in (0, 5) else .6)))
        return s.malla('papel%d' % i, V, [(a * 4 + b, a * 4 + 4 + b, a * 4 + 5 + b, a * 4 + 1 + b) for a in range(5) for b in range(3)], [s.mat('papel', (.74, .73, .68), .8)])

    def vaso(s):
        return s.torno('vaso', [(.001, 0), (.029, 0), (.041, .102), (.043, .104), (.043, .112), (.03, .114), (.001, .114)], [s.mat('vaso', (.55, .30, .14), .75), s.mat('tapa', (.8, .8, .78), .35)], idx=[0, 0, 1, 1, 1, 1])

    def botella(s):
        return s.torno('botella', [(.001, 0), (.03, .001), (.033, .01), (.033, .13), (.03, .15), (.013, .185), (.013, .195), (.015, .195), (.015, .21), (.001, .21)], [s.mat('pet', (.55, .68, .74), .12), s.mat('tapon', (.05, .16, .5), .4)], idx=[0] * 6 + [1] * 3)

    def cono(s):
        bl, na = s.mat('cono-b', (.75, .75, .72), .5), s.mat('cono-n', (.72, .13, .03), .55); m = s.torno('cono', [(.001, .025), (.15, .025), (.125, .12), (.098, .24), (.066, .38), (.04, .5), (.022, .56), (.001, .56)], [na, bl], idx=[0, 0, 1, 0, 1, 0, 0]); return m

    def aviso(s):
        """El caballete amarillo de suelo mojado."""
        V, F, I = [], [], []; am, ne = s.mat('aviso', (.78, .56, .02), .45), s.mat('aviso-t', (.03, .03, .03), .5)
        for q in (1, -1):
            k = len(V); b, a, h, g = .15, .11, .61, .012; y0, y1 = q * .17, q * .015; V += [(-b, y0, 0), (b, y0, 0), (a, y1, h), (-a, y1, h), (-b, y0 - q * g, 0), (b, y0 - q * g, 0), (a, y1 - q * g, h), (-a, y1 - q * g, h)]; F += [(k, k + 1, k + 2, k + 3), (k + 7, k + 6, k + 5, k + 4), (k, k + 4, k + 5, k + 1), (k + 1, k + 5, k + 6, k + 2), (k + 2, k + 6, k + 7, k + 3), (k + 3, k + 7, k + 4, k)]; I += [0] * 6
            for z0, z1, w0, w1 in ((.40, .50, .055, .0), (.31, .33, .08, .08), (.26, .28, .07, .07)):
                k = len(V); y = lambda z: y0 + (y1 - y0) * z / h + q * .001; V += [(-w0, y(z0), z0), (w0, y(z0), z0), (max(w1, .002), y(z1), z1), (-max(w1, .002), y(z1), z1)]; F.append((k, k + 1, k + 2, k + 3)); I.append(1)
        return s.malla('aviso', V, F, [am, ne], I)

    def maleta(s, i):
        """Rígida de cabina, con nervios, ruedas y asa a medio sacar."""
        import bmesh
        col = [(.05, .08, .13), (.42, .06, .05), (.16, .17, .18), (.50, .42, .30)][i % 4]; bm = bmesh.new(); w, d, h = (.38, .22, .52) if i % 2 else (.46, .28, .68)
        bmesh.ops.create_cube(bm, size=1); [setattr(v, 'co', type(v.co)((v.co.x * w, v.co.y * d, (v.co.z + .5) * h + .055))) for v in bm.verts]; bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.035, segments=4, affect='EDGES', profile=.6); n0 = len(bm.faces)
        def caja(x, y, z, a, b, c):
            r = bmesh.ops.create_cube(bm, size=1)
            for v in r['verts']: v.co.x = v.co.x * a + x; v.co.y = v.co.y * b + y; v.co.z = v.co.z * c + z
        for k in range(-3, 4): caja(k * w / 8.4, d / 2, h / 2 + .055, .013, .008, h * .8)
        for a in (-1, 1):
            for b in (-1, 1): caja(a * w * .38, b * d * .33, .026, .026, .05, .05)
            caja(a * .085, -d * .36, h + .055 + .14, .014, .014, .29)
        caja(0, -d * .36, h + .055 + .285, .2, .024, .026); bm.normal_update(); me = s.D.meshes.new('maleta%d' % i); bm.to_mesh(me); bm.free(); me.materials.append(s.mat('maleta%d' % (i % 4), col, .38)); me.materials.append(s.mat('goma', (.03, .03, .03), .6)); f = len(me.polygons); me.polygons.foreach_set('material_index', np.array([0 if q < n0 + 42 else 1 for q in range(f)], 'i4')); me.polygons.foreach_set('use_smooth', np.array([q < n0 for q in range(f)])); return me

    def paloma(s, i):
        """Paloma bravía: un cuerpo continuo de cola a pico, con alas plegadas, barras y cuello irisado. Pares de pie, impares picoteando."""
        pica = i % 2; me = s.D.meshes.new('paloma%d' % i)
        E = [(-.222, .088, .016, .003), (-.205, .091, .029, .004), (-.155, .103, .027, .009), (-.115, .116, .033, .020), (-.06, .130, .050, .040), (0, .143, .060, .055), (.05, .152, .057, .058)]
        E += [(.088, .172, .043, .047), (.108, .199, .028, .032), (.117, .224, .0205, .024), (.124, .245, .0185, .021), (.135, .256, .0185, .0185), (.148, .257, .014, .0135), (.157, .254, .0075, .007), (.166, .250, .0042, .0042), (.176, .245, .0018, .002)] if not pica else \
             [(.090, .138, .043, .046), (.116, .114, .028, .031), (.131, .090, .0205, .0235), (.141, .068, .0185, .0205), (.150, .053, .0185, .0185), (.157, .040, .014, .0135), (.161, .031, .0075, .007), (.164, .022, .0042, .0042), (.166, .012, .0018, .002)]
        from scipy.interpolate import PchipInterpolator
        E = np.array(E); t = np.r_[0, np.cumsum(np.hypot(*np.diff(E[:, :2], axis=0).T))]; T = np.linspace(0, t[-1], 110); x, z, w, h = PchipInterpolator(t, E)(T).T
        if pica: z = z + np.clip(-x, 0, 1) * .16
        tx, tz = np.gradient(x), np.gradient(z); n = np.hypot(tx, tz); tx /= n; tz /= n; A = np.linspace(0, 2 * math.pi, 56, endpoint=False); ca, sa = np.cos(A), np.sin(A); V = []; K = []
        r = np.random.default_rng(i + 3); tono = (1, .82, 1.1, .7)[i % 4]; gris = np.array((.235, .262, .31)) * tono; osc = np.array((.035, .038, .047)); tapa = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1)
        for q in range(len(T)):
            s0 = np.sign(sa) * np.abs(sa) ** 1.0; lado = np.abs(ca); ala = tapa(x[q], .055, .03) * tapa(x[q], -.19, -.165); alto = .25 + .5 * tapa(x[q], .0, .05) - .35 * tapa(x[q], -.03, -.13)
            en = ala * tapa(s0, -.42 + .3 * tapa(x[q], 0, -.15), -.34 + .3 * tapa(x[q], 0, -.15)) * tapa(s0, .995, .96); ab = en * (.0045 + .004 * tapa(x[q], 0, -.1)); W = w[q] + ab + .012 * ala * tapa(x[q], -.05, -.12) * en; H = h[q] + ab * .4
            V.append(np.stack([x[q] - tz[q] * s0 * H, ca * W, z[q] + tx[q] * s0 * H], -1)); c = np.tile(gris, (56, 1)) * (1 + .1 * s0[:, None]) * r.normal(1, .035, (56, 1))
            pl = 1 + .09 * np.sin(x[q] * 260 + s0 * 9) * en; c = c * (1 + .28 * en[:, None]) * pl[:, None]; u = x[q] + .045 * s0                                      # alas más claras, con plumas
            for p0 in (-.072, -.112): c = np.where(((np.abs(u - p0) < .0085) & (en > .6) & (s0 < .8))[:, None], osc, c)                                             # dos barras
            c = np.where(((en > .5) & (u < -.140))[:, None], osc * 1.6, c)
            if x[q] < -.115: c = np.where((en < .3)[:, None], gris * (.95 if x[q] > -.195 else .28), c)
            cu = tapa(T[q], t[7] - .012, t[8]) ; cab = np.array((.075, .085, .105)) * tono; iri = np.where((s0 + .5 * ca > .1)[:, None], (.045, .145, .085), (.15, .06, .15)) * (.8 + .4 * r.random((56, 1)))
            c = c * (1 - cu) + iri * cu; f = tapa(T[q], t[9], t[10]); c = c * (1 - f) + cab * f; pi = tapa(T[q], t[13] - .003, t[13]); c = c * (1 - pi) + np.array((.03, .028, .03)) * pi
            if t[12] < T[q] < t[13]: c = np.where((s0 > .35)[:, None], .62, c)                                                                                       # cera blanca del pico
            K.append(c)
        N = len(T); V = np.concatenate(V); K = np.concatenate(K); F = [(a * 56 + b, a * 56 + (b + 1) % 56, (a + 1) * 56 + (b + 1) % 56, (a + 1) * 56 + b) for a in range(N - 1) for b in range(56)]; V, K, F = list(map(tuple, V)), list(map(tuple, K)), list(F)
        def bola(c, ra, col, m=8):
            o = len(V)
            for a in range(m + 1):
                for b in range(m): p, l = math.pi * a / m, 2 * math.pi * b / m; V.append((c[0] + ra[0] * math.sin(p) * math.cos(l), c[1] + ra[1] * math.sin(p) * math.sin(l), c[2] + ra[2] * math.cos(p))); K.append(col)
            F.extend((o + a * m + b, o + (a + 1) * m + b, o + (a + 1) * m + (b + 1) % m, o + a * m + (b + 1) % m) for a in range(m) for b in range(m))
        def palo(p, q, ra, col, m=7):
            p, q = np.array(p, float), np.array(q, float); d = (q - p) / np.linalg.norm(q - p); e = np.cross(d, (.3, .9, .2)); e /= np.linalg.norm(e); g = np.cross(d, e); o = len(V)
            for c, k in ((p, ra[0]), (q, ra[1])):
                for b in range(m): l = 2 * math.pi * b / m; V.append(tuple(c + k * (e * math.cos(l) + g * math.sin(l)))); K.append(col)
            F.extend((o + b, o + (b + 1) % m, o + m + (b + 1) % m, o + m + b) for b in range(m))
        pata = (.36, .085, .07); ojo = (.139, .260) if not pica else (.153, .054)
        for y in (-1, 1):
            bola((ojo[0], y * .0172, ojo[1]), (.0036, .0022, .0036), (.55, .16, .03)); bola((ojo[0], y * .0188, ojo[1]), (.0019, .0013, .0019), (.004, .004, .004)); dx = .014 * y
            palo((.005, y * .024, .108), (.002 + dx, y * .024, .052), (.017, .0065), tuple(gris * .8)); palo((.002 + dx, y * .024, .056), (.012 + dx, y * .024, .006), (.0036, .003), pata)
            for an, la in ((-.45, .03), (0, .034), (.45, .03), (math.pi, .016)): palo((.012 + dx, y * .024, .006), (.012 + dx + la * math.cos(an), y * .024 + la * math.sin(an), .0022), (.0031, .0016), pata)
        me.from_pydata(V, [], F); at = me.color_attributes.new('pluma', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.c_[np.array(K, 'f4'), np.ones(len(K), 'f4')].astype('f4').ravel()); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); me.update()
        m = s.D.materials.get('vida-pluma')
        if not m:
            m = s.D.materials.new('vida-pluma'); m.use_nodes = True; nt = m.node_tree; pb = nt.nodes['Principled BSDF']; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'pluma'; nt.links.new(a.outputs[0], pb.inputs['Base Color']); pb.inputs['Roughness'].default_value = .6; pb.inputs['Sheen Weight'].default_value = .25
        me.materials.append(m); return me


def reparte(bpy, t, clip):
    """Deja cosas en el suelo que ve la cámara, buscándolo con un rayo hacia abajo."""
    c = clip.c; q = c.get('vida', {}); B = Bolsa(bpy, c.get('nubes', {}).get('sem', 1)); r = B.r; dg = bpy.context.evaluated_depsgraph_get(); sc = bpy.context.scene; fuera = q.get('fuera', not c.get('paso'))
    o0, m0, _ = clip.camara(0); o1, m1, _ = clip.camara(clip.N - 1); d = np.array([m1[0] - o1[0], m1[2] - o1[2]]); d /= np.linalg.norm(d); la = np.array([-d[1], d[0]])
    def suelo(a, l, y=None):
        x, z = np.array([o1[0], o1[2]]) + d * a + la * l; h, p, n, _, ob, _ = sc.ray_cast(dg, t.Vector(t.P(x, (y or o1[1]) - .25, z)), t.Vector((0, 0, -1)), distance=6)
        return p if h and n.z > .97 else None
    def suelta(me, n, lejos=(1.6, 20), ancho=.6, **k):
        for _ in range(n):
            for _ in range(12):
                a = lejos[0] + (lejos[1] - lejos[0]) * r.random() ** 1.6; l = r.normal(0, a * ancho); p = suelo(a, l)
                if p and not (abs(l) < .5 and a < 7 and k.get('aparta')): B.pon(me[r.integers(len(me))], p, esc=r.uniform(.85, 1.2) if not k.get('fijo') else 1, inc=k.get('inc', (0, 0))); break
    if fuera: suelta([B.hoja(i) for i in range(8)], q.get('hojas', 170), (1.2, 26), .75); suelta([B.paloma(i) for i in range(4)], q.get('palomas', 7), (5, 17), .35, aparta=1)
    suelta([B.papel(i) for i in range(6)], q.get('papeles', 14 if fuera else 7), (1.8, 20), .6); suelta([B.vaso()], 1, (3, 9), .4, inc=(math.pi / 2 - .1, 0)); suelta([B.botella()], 1, (4, 12), .5, inc=(math.pi / 2, 0))
    for tipo, a, l, *g in q.get('pon', ()):
        p = suelo(a, l); me = {'aviso': B.aviso, 'cono': B.cono, 'vaso': B.vaso}.get(tipo, lambda: B.maleta(int(tipo[-1])))() if tipo[:6] != 'paloma' else B.paloma(0)
        if p: B.pon(me, p, giro=math.radians(g[0]) if g else None)
    # Nadie deja los bancos y las papeleras perfectamente alineados.
    for o in bpy.data.objects:
        s = o.get('suelto')
        if s and any(k in s for k in ('papelera', 'banco-vest', 'poste')): o.rotation_euler.z += r.normal(0, .035); o.location.x += r.normal(0, .03); o.location.y += r.normal(0, .03)
