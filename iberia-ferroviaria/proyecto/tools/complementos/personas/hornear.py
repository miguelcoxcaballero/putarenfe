"""De la persona densa a la ligera: malla de ~2.800 triángulos, UV propia y mapas.

    python3 hornear.py joven,ejecutivo /carpeta/de/trabajo

Deja por persona un .npz (vértices, normales, UV, pesos, zonas, índices, juntas) y dos
teselas PNG de 512 px: `color` (multiplicador del tinte) y `relieve` (normal XY + oclusión).
"""
import os
import sys
import time
import numpy as np
import bpy
import trimesh
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt, gaussian_filter
from trimesh.ray.ray_pyembree import RayMeshIntersector
import anatomia as A
from anatomia import IDX, HUESOS
import vestir as V
import pintar

L = 512          # lado de la tesela
S = 2            # sobremuestreo
K = .6           # blanco de la textura de color


def rayos(v, t):
    return RayMeshIntersector(trimesh.Trimesh(v, t, process=False))


def hemisferio(n, k, semilla=0):
    r = np.random.default_rng(semilla)
    u, a = r.random((len(n), k)), r.random((len(n), k)) * 2 * np.pi
    z = np.sqrt(1 - u)
    s = np.sqrt(u)
    h = np.where(abs(n[:, [0]]) > .9, [[0, 1., 0]], [[1., 0, 0]])
    x = np.cross(n, h)
    x /= np.linalg.norm(x, axis=1, keepdims=True)
    y = np.cross(n, x)
    return (x[:, None] * (s * np.cos(a))[..., None] + y[:, None] * (s * np.sin(a))[..., None] + n[:, None] * z[..., None])


def por_fuera(m, otro, d, it=3):
    """Empuja m hasta quedar a d metros por fuera de otra pieza."""
    n2 = V.normales(otro.v, otro.caras)
    k = cKDTree(otro.v)
    M = V.vecindad(len(m.v), m.caras)
    from scipy.sparse import diags
    Q = diags(1 / np.maximum(np.asarray(M.sum(1)).ravel(), 1)) @ M
    for _ in range(it):
        D, i = k.query(m.v, k=3)
        c, n = otro.v[i].mean(1), n2[i].mean(1)
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        s = np.einsum('ij,ij->i', m.v - c, n)
        f = np.where(D[:, 0] < .05, np.maximum(0, d - s), 0)
        f = np.maximum(f, Q @ f * .9)
        m.v = m.v + n * f[:, None]
    return m


def quitar_ocultas(piezas):
    vs, ts, n0 = [], [], 0
    for m in piezas:
        t, _ = V.tri(m.caras)
        vs.append(m.v)
        ts.append(t + n0)
        n0 += len(m.v)
    # El pelo no tapa la ropa: al girar la cabeza se vería el hueco.
    sin = [i for i, m in enumerate(piezas) if m.nombre != 'pelo']
    R0 = rayos(np.concatenate(vs), np.concatenate(ts))
    R1 = rayos(np.concatenate(vs), np.concatenate([ts[i] for i in sin]))
    for m in piezas:
        R = R0 if m.nombre in ('cabeza', 'pelo') else R1
        if m.nombre.startswith('ojo') or m.nombre == 'caja':
            continue
        c = np.array([m.v[q].mean(0) for q in m.caras])
        n = V.normales(m.v, m.caras)
        fn = np.array([np.cross(m.v[q[1]] - m.v[q[0]], m.v[q[2]] - m.v[q[0]]) for q in m.caras])
        fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)
        d = hemisferio(fn, 40, 3)
        o = np.repeat(c + fn * .0012, 40, 0)
        h = R.intersects_first(o, d.reshape(-1, 3)).reshape(-1, 40) >= 0
        vis = (~h).mean(1)
        ok = vis > (.03 if m.nombre in ('cabeza', 'camisa', 'corbata') else .012)
        # Un anillo de margen para que no asomen huecos al moverse.
        for _ in range(1 if m.nombre in ('cabeza', 'camisa', 'pelo') else 2):
            vv = np.zeros(len(m.v), bool)
            for q, k in zip(m.caras, ok):
                if k:
                    vv[q] = True
            ok = np.array([vv[q].any() for q in m.caras])
        f = m.filtrar(ok)
        guarda = {k: x for k, x in m.__dict__.items() if k not in ('v', 'caras', 'uvs', 'pesos', 'vt', 'origen')}
        m.v, m.caras, m.uvs, m.pesos = f.v, f.caras, f.uvs, f.pesos
        m.__dict__.update(guarda)


def reducir(m, n, prioridad=None):
    """Colapso de aristas de Blender sobre la malla soldada."""
    ix, inv = V.soldar(m)
    t, _ = V.tri(m.caras)
    t = inv[t]
    t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    v = m.v[ix]
    if len(t) <= n:
        return v.copy(), t
    me = bpy.data.meshes.new('d')
    me.from_pydata(v.tolist(), [], t.tolist())
    ob = bpy.data.objects.new('d', me)
    bpy.context.scene.collection.objects.link(ob)
    md = ob.modifiers.new('d', 'DECIMATE')
    md.ratio = n / len(t)
    if prioridad is not None:
        g = ob.vertex_groups.new(name='p')
        for i, w in enumerate(prioridad(v)):
            g.add([i], float(w), 'REPLACE')
        md.vertex_group = 'p'
        md.vertex_group_factor = 1.
        md.invert_vertex_group = True
    dg = bpy.context.evaluated_depsgraph_get()
    e = ob.evaluated_get(dg).to_mesh()
    e.calc_loop_triangles()
    q = np.empty(len(e.vertices) * 3)
    e.vertices.foreach_get('co', q)
    w = np.empty(len(e.loop_triangles) * 3, int)
    e.loop_triangles.foreach_get('vertices', w)
    q, w = q.reshape(-1, 3).copy(), w.reshape(-1, 3).copy()
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)
    us = np.unique(w)
    mp = np.full(len(q), -1)
    mp[us] = np.arange(len(us))
    return q[us], mp[w]


def sin_migas(m, v, t):
    """Fuera los trocitos sueltos que no se ven y solo gastan UV."""
    if m.nombre.startswith('ojo') or m.nombre == 'caja':
        return v, t
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]]])
    _, c = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(v),) * 2), directed=False)
    ar = np.linalg.norm(np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]), axis=1) / 2
    s = np.bincount(c[t[:, 0]], ar, minlength=c.max() + 1)
    t = t[s[c[t[:, 0]]] > 4e-4]
    us = np.unique(t)
    mp = np.full(len(v), -1)
    mp[us] = np.arange(len(us))
    return v[us], mp[t]


def cartas(s, m, v, t, W):
    """Número de carta UV de cada triángulo y su escala."""
    n = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    ar = np.linalg.norm(n, axis=1, keepdims=True)
    n = n / np.maximum(ar, 1e-12)
    vn = V.normales(v, t)
    n = n * .5 + vn[t].mean(1)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    c = v[t].mean(1)
    h = W[t].mean(1)
    fr = n[:, 2] > 0
    lado = c[:, 0] > 0
    nb = m.nombre
    if nb == 'cabeza':
        k = np.where(n[:, 2] > -.35, 0, 1)
    elif nb == 'manos':
        k = np.where(n[:, 0] * np.where(lado, 1, -1) > 0, 0, 1) + 2 * lado
    elif nb == 'zapatos':
        k = np.where(n[:, 1] < -.55, 2, np.where(n[:, 0] * np.where(lado, 1, -1) > 0, 0, 1)) + 3 * lado
    elif nb == 'pelo':
        k = np.where(fr | (n[:, 1] > .75) & (c[:, 2] > c[:, 2].mean()), 0, 1)
    elif nb in ('boina', 'casco'):
        k = np.where(n[:, 1] < -.3, 1, 0)
    elif nb in ('pantalon', 'pantalon_obra', 'piernas'):
        k = np.where(fr, 0, 1) + 2 * lado
    elif nb.startswith('ojo') or nb == 'caja':
        k = np.zeros(len(t), int) if nb != 'caja' else abs(n).argmax(1) * 2 + (n[np.arange(len(n)), abs(n).argmax(1)] > 0)
    elif nb in ('bufanda', 'panuelo', 'cinturon', 'cuello'):
        q = c - s.junta('cuello' if nb != 'cinturon' else 'cadera')
        k = np.where(np.arctan2(q[:, 0], q[:, 2]) > 0, 0, 1) + 2 * ((n[:, 0] * q[:, 0] + n[:, 2] * q[:, 2]) < 0)
    else:
        b = pintar.brazos_de(h) > .5
        k = np.where(fr, 0, 1) + b * (2 + 2 * lado)
    # Voto de los vecinos: bordes limpios.
    from collections import defaultdict
    ar_ = defaultdict(list)
    for i, q in enumerate(t):
        for a, b_ in ((0, 1), (1, 2), (2, 0)):
            ar_[tuple(sorted((q[a], q[b_])))].append(i)
    ve = [[] for _ in t]
    for q in ar_.values():
        if len(q) == 2:
            ve[q[0]].append(q[1])
            ve[q[1]].append(q[0])
    for _ in range(5):
        z = k.copy()
        for i, q in enumerate(ve):
            if len(q) >= 2:
                a, cta = np.unique(k[q], return_counts=True)
                if cta.max() >= 2:
                    z[i] = a[cta.argmax()]
        k = z
    esc = {('cabeza', 1): .45, ('zapatos', 2): .25, ('zapatos', 5): .25, ('casco', 1): .4, ('boina', 1): .35}
    e = np.array([esc.get((nb, q), .3 if nb in ('bufanda', 'panuelo', 'cinturon', 'cuello') and q >= 2 else 1) for q in k])
    return k, e


def desplegar(partes, margen=.006):
    """UV sin estirones: SLIM por carta, densidad igualada y empaquetado."""
    v, t, k, e, n0, k0 = [], [], [], [], 0, 0
    for p in partes:
        v.append(p['v'])
        t.append(p['t'] + n0)
        k.append(p['carta'] + k0)
        e.append(p['esc'] * p['uv'])
        n0 += len(p['v'])
        k0 += 20
    v, t, k, e = map(np.concatenate, (v, t, k, e))
    me = bpy.data.meshes.new('u')
    me.from_pydata(v.tolist(), [], t.tolist())
    me.uv_layers.new(name='UV')
    ob = bpy.data.objects.new('u', me)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    ar = {}
    for i, q in enumerate(t):
        for a, b in ((0, 1), (1, 2), (2, 0)):
            ar.setdefault(tuple(sorted((int(q[a]), int(q[b])))), []).append(k[i])
    for ed in me.edges:
        q = ar.get(tuple(sorted(ed.vertices)), [])
        ed.use_seam = bool(len(q) == 2 and q[0] != q[1])
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.unwrap(method='MINIMUM_STRETCH', margin=.0, fill_holes=False)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.empty(len(t) * 6)
    me.uv_layers[0].data.foreach_get('uv', uv)
    print('   islas sin resolver:', int((area_tri(uv.reshape(-1, 3, 2)) < 1e-12).sum()), 'triángulos')
    uv = uv.reshape(-1, 3, 2)
    # La cabeza se desenrolla en cilindro: cara sin deformar y simétrica.
    i0 = 0
    for p in partes:
        if p['m'].nombre == 'cabeza':
            q = p['v'][p['t']]
            ce = (p['v'].max(0) + p['v'].min(0)) / 2
            for c in (0, 1):
                k_ = p['carta'] == c
                sg = 1 if c == 0 else -1
                an = np.arctan2(q[k_][..., 0] * sg, (q[k_][..., 2] - ce[2] + .01) * sg)
                w = np.stack([an * .085, q[k_][..., 1] + .35 * (q[k_][..., 2] - ce[2]) * sg * (q[k_][..., 1] < p['v'][:, 1].max() - .16)], -1)
                uv[i0:i0 + len(q)][k_] = w * .5 + .2
        i0 += len(p['t'])
    me.uv_layers[0].data.foreach_set('uv', uv.ravel())
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    me.uv_layers[0].data.foreach_get('uv', uv.reshape(-1))
    uv = uv * e[:, None, None]   # las islas se separan al empaquetar
    me.uv_layers[0].data.foreach_set('uv', uv.ravel())
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(udim_source='CLOSEST_UDIM', rotate=True, scale=True, margin_method='FRACTION', margin=margen, shape_method='CONCAVE')
    bpy.ops.object.mode_set(mode='OBJECT')
    q = np.empty(len(t) * 6)
    me.uv_layers[0].data.foreach_get('uv', q)
    bpy.data.objects.remove(ob)
    return q.reshape(-1, 3, 2)


def area_tri(uv):
    a, b = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]
    return abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]) / 2


def area2(uv):
    return area_tri(uv).sum()


def rasterizar(uv, n):
    """Triángulo y baricéntricas de cada texel. v hacia arriba, fila 0 arriba."""
    T = np.full((n, n), -1)
    B = np.zeros((n, n, 3), np.float32)
    p = uv * n
    p[..., 1] = n - p[..., 1]
    for i, q in enumerate(p):
        x0, y0 = np.floor(q.min(0) - .5).astype(int)
        x1, y1 = np.ceil(q.max(0) + .5).astype(int)
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, n), min(y1, n)
        if x1 <= x0 or y1 <= y0:
            continue
        X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5)
        d = (q[1, 1] - q[2, 1]) * (q[0, 0] - q[2, 0]) + (q[2, 0] - q[1, 0]) * (q[0, 1] - q[2, 1])
        if abs(d) < 1e-9:
            continue
        a = ((q[1, 1] - q[2, 1]) * (X - q[2, 0]) + (q[2, 0] - q[1, 0]) * (Y - q[2, 1])) / d
        b = ((q[2, 1] - q[0, 1]) * (X - q[2, 0]) + (q[0, 0] - q[2, 0]) * (Y - q[2, 1])) / d
        c = 1 - a - b
        k = (a >= -1e-4) & (b >= -1e-4) & (c >= -1e-4)
        T[y0:y1, x0:x1][k] = i
        B[y0:y1, x0:x1][k] = np.stack([a, b, c], -1)[k]
    return T, B


def base_uv(p, uv, N):
    """Base (∇u, ∇v) de three.js sin tangentes: la que usará el visor."""
    e1, e2 = p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]
    d1, d2 = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]
    q1, q0 = np.cross(e2, N), np.cross(N, e1)
    T = q1 * d1[:, [0]] + q0 * d2[:, [0]]
    B = q1 * d1[:, [1]] + q0 * d2[:, [1]]
    k = 1 / np.sqrt(np.maximum(np.maximum((T * T).sum(1), (B * B).sum(1)), 1e-30))[:, None]
    return T * k, B * k


def hornear(s, carpeta, detalle=True):
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    P = s.piezas
    por = {m.nombre: m for m in P}
    for a, b, d in (('chaleco', 'camisa', .008), ('chaleco_punto', 'camisa', .007), ('punto', 'falda', .008), ('punto', 'pantalon', .006),
                    ('sudadera', 'pantalon', .006), ('plumas', 'pantalon', .008), ('chaqueta', 'falda', .006), ('chaleco', 'pantalon', .008), ('chaleco_punto', 'pantalon', .008),
                    ('chaleco', 'pantalon_obra', .008)):
        if a in por and b in por:
            por_fuera(por[a], por[b], d)
    quitar_ocultas(P)
    partes, n = [], 0
    ojo = s.ojo
    hay = [min(m.tris, len(V.tri(m.caras)[0])) if m.caras else 0 for m in P]
    f_ = min(1, 2770 / sum(hay))
    for m in P:
        if not m.caras:
            continue
        pr = None
        if m.nombre == 'cabeza':
            cu = s.junta('cuello')[1]
            def pr(v, ojo=ojo, cu=cu):
                r = np.linalg.norm((v - [0, ojo[1] - .035, ojo[2]]) / [.062, .080, .06], axis=1)
                e = np.minimum(np.linalg.norm(v - ojo, axis=1), np.linalg.norm(v - ojo * [-1, 1, 1], axis=1))
                return np.clip(.10 + .75 * np.exp(-r ** 2) * (v[:, 2] > ojo[2] - .03) + .5 * np.exp(-(e / .022) ** 2), .05, 1)
        v, t = reducir(m, int(m.tris * f_), pr)
        v, t = sin_migas(m, v, t)
        k = cKDTree(m.v)
        d, i = k.query(v, k=4)
        w = 1 / (d + 1e-5)
        W = (m.pesos[i] * w[..., None]).sum(1) / w.sum(1)[:, None]
        hn = V.normales(*(lambda ix, inv: (m.v[ix], [[int(inv[q]) for q in c] for c in m.caras]))(*V.soldar(m)))
        hn_ = hn[V.soldar(m)[1]]
        N = (hn_[i] * w[..., None]).sum(1)
        N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        ln = V.normales(v, t)
        N = np.where((np.einsum('ij,ij->i', N, ln) > .3)[:, None], N * .75 + ln * .25, ln)
        N /= np.linalg.norm(N, axis=1, keepdims=True)
        c, e = cartas(s, m, v, t, W)
        partes.append(dict(m=m, v=v, t=t, W=W, N=N, carta=c, esc=e, uv=m.k_uv, hn=hn_))
        n += len(t)
    uv = desplegar(partes)
    v = np.concatenate([p['v'] for p in partes])
    N = np.concatenate([p['N'] for p in partes])
    W = np.concatenate([p['W'] for p in partes])
    of = np.cumsum([0] + [len(p['v']) for p in partes])
    t = np.concatenate([p['t'] + o for p, o in zip(partes, of)])
    pz = np.concatenate([np.full(len(p['t']), i) for i, p in enumerate(partes)])
    zona = np.array([V.ZONAS.index(p['m'].zona) for p in partes])[pz]
    print(f'{s.nombre}: {len(t)} triángulos, {len(v)} vértices soldados, UV {area2(uv):.2f}', round(time.time() - t0, 1), flush=True)
    # --- mapas ---
    n = L * S
    Tm, Bm = rasterizar(uv.copy(), n)
    ys, xs = np.nonzero(Tm >= 0)
    ti, b = Tm[ys, xs], Bm[ys, xs]
    p = np.einsum('ij,ijk->ik', b, v[t[ti]])
    nn = np.einsum('ij,ijk->ik', b, N[t[ti]])
    nn /= np.linalg.norm(nn, axis=1, keepdims=True)
    col = np.ones((len(ti), 3), np.float32)
    nor = nn.copy()
    todos_v, todos_t, o0 = [], [], 0
    for m in P:
        q, _ = V.tri(m.caras)
        todos_v.append(m.v)
        todos_t.append(q + o0)
        o0 += len(m.v)
    Rt = rayos(np.concatenate(todos_v), np.concatenate(todos_t))
    pos = p.copy()
    for i, pa in enumerate(partes):
        m = pa['m']
        sel = np.nonzero(pz[ti] == i)[0]
        if not len(sel):
            continue
        ht, og = V.tri(m.caras)
        R = rayos(m.v, ht)
        jaula = .022 if m.nombre in ('pelo', 'plumas') else .012
        o, d = p[sel] + nn[sel] * jaula, -nn[sel]
        loc, ir, it = R.intersects_location(o, d, multiple_hits=False)
        ok = np.linalg.norm(loc - p[sel][ir], axis=1) < jaula * 2.2
        q, tri_i = p[sel].copy(), np.full(len(sel), -1)
        q[ir[ok]], tri_i[ir[ok]] = loc[ok], it[ok]
        f = tri_i < 0
        if f.any():
            ce = m.v[ht].mean(1)
            tri_i[f] = cKDTree(ce).query(p[sel][f])[1]
        a0, a1, a2 = (m.v[ht[tri_i, j]] for j in range(3))
        e1, e2, e3 = a1 - a0, a2 - a0, q - a0
        d11, d12, d22 = (e1 * e1).sum(1), (e1 * e2).sum(1), (e2 * e2).sum(1)
        d31, d32 = (e3 * e1).sum(1), (e3 * e2).sum(1)
        den = np.maximum(d11 * d22 - d12 * d12, 1e-20)
        u1, u2 = np.clip((d22 * d31 - d12 * d32) / den, 0, 1), np.clip((d11 * d32 - d12 * d31) / den, 0, 1)
        bb = np.stack([1 - u1 - u2, u1, u2], 1)
        hn = np.einsum('ij,ijk->ik', bb, pa['hn'][ht[tri_i]])
        hn /= np.maximum(np.linalg.norm(hn, axis=1, keepdims=True), 1e-9)
        hW = np.einsum('ij,ijk->ik', bb, m.pesos[ht[tri_i]])
        huv = tex = None
        if m.uvs:
            tu = np.array([[m.uvs[a][0], m.uvs[a][k], m.uvs[a][k + 1]] for a, k in og])
            U = m.vt[tu[tri_i]]
            huv = np.einsum('ij,ijk->ik', bb, U)
            if m.textura:
                tex = V.muestra(V.imagen(m.textura), huv)[:, :3]
            if m.normal and os.path.exists(m.normal) and m.nombre not in ('sudadera', 'punto'):
                q3 = V.muestra(V.imagen(m.normal, 'RGB'), huv) * 2 - 1
                g1, g2 = U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]
                de = g1[:, 0] * g2[:, 1] - g1[:, 1] * g2[:, 0]
                de = np.where(abs(de) < 1e-12, 1e-12, de)
                T_ = (e1 * g2[:, [1]] - e2 * g1[:, [1]]) / de[:, None]
                T_ -= hn * (T_ * hn).sum(1, keepdims=True)
                T_ /= np.maximum(np.linalg.norm(T_, axis=1, keepdims=True), 1e-12)
                B_ = np.cross(hn, T_) * np.sign(de)[:, None]
                hn = T_ * q3[:, [0]] + B_ * q3[:, [1]] + hn * np.maximum(q3[:, [2]], .2)
                hn /= np.linalg.norm(hn, axis=1, keepdims=True)
        if m.nombre == 'pelo':
            fu = m.fuente
            ft, fo = V.tri(fu.caras)
            Rf = rayos(fu.v, ft)
            loc, ir, it = Rf.intersects_location(p[sel] + nn[sel] * .02, -nn[sel], multiple_hits=True)
            dist = np.einsum('ij,ij->i', loc - p[sel][ir], -nn[sel][ir])
            va = dist < .045
            loc, ir, it, dist = loc[va], ir[va], it[va], dist[va]
            tu = np.array([[fu.uvs[a][0], fu.uvs[a][k], fu.uvs[a][k + 1]] for a, k in fo])
            z0, z1, z2 = (fu.v[ft[it, j]] for j in range(3))
            w1, w2, w3 = z1 - z0, z2 - z0, loc - z0
            d11, d12, d22 = (w1 * w1).sum(1), (w1 * w2).sum(1), (w2 * w2).sum(1)
            d31, d32 = (w3 * w1).sum(1), (w3 * w2).sum(1)
            den = np.maximum(d11 * d22 - d12 * d12, 1e-20)
            k1, k2 = (d22 * d31 - d12 * d32) / den, (d11 * d32 - d12 * d31) / den
            U = (fu.vt[tu[it]] * np.stack([1 - k1 - k2, k1, k2], 1)[..., None]).sum(1)
            c4 = V.muestra(V.imagen(fu.textura), U)
            orden = np.lexsort((dist, ir))
            tex = np.full((len(sel), 3), np.nan)
            ya = np.zeros(len(sel), bool)
            c4, ir = c4[orden], ir[orden]
            va = c4[:, 3] > .4
            c4, ir = c4[va], ir[va]
            pri = np.unique(ir, return_index=True)[1]
            tex[ir[pri]] = c4[pri, :3]
            lum = tex.mean(1)
            med = np.nanmedian(lum)
            lum = np.where(np.isnan(lum), med * .8, lum)
            g = np.clip((lum / max(med, .02)), .25, 2.4) ** .75
            tex = np.repeat(g[:, None], 3, 1) * np.where(q[:, [1]] > 0, 1, 1)
        h = pintar.altura(s, m, q, hW)
        if h is not None:
            ax = np.where(abs(hn[:, [1]]) > .9, [[1., 0, 0]], [[0, 1., 0]])
            t1 = np.cross(ax, hn)
            t1 /= np.linalg.norm(t1, axis=1, keepdims=True)
            t2 = np.cross(hn, t1)
            ep = .0008
            dh1 = (pintar.altura(s, m, q + t1 * ep, hW) - h) / ep
            dh2 = (pintar.altura(s, m, q + t2 * ep, hW) - h) / ep
            dh1, dh2 = np.clip(dh1, -1.4, 1.4), np.clip(dh2, -1.4, 1.4)
            hn = hn - t1 * dh1[:, None] - t2 * dh2[:, None]
            hn /= np.linalg.norm(hn, axis=1, keepdims=True)
        c = pintar.color(s, m, q, hn, huv, tex, hW)
        if h is not None and h.std() > 0:   # los surcos se ven más oscuros
            c = c * (1 + np.clip((h - h.mean()) * 34, -.20, .10))[:, None]
        col[sel], nor[sel], pos[sel] = c, hn, q
    # Oclusión: una muestra de cada S×S, hasta 28 cm.
    me = (ys % S == 0) & (xs % S == 0)
    im = np.nonzero(me)[0]
    q = 40
    d = hemisferio(nn[im], q, 5)
    o = np.repeat(pos[im] + nn[im] * .0035, q, 0)
    loc, ir, it = Rt.intersects_location(o, d.reshape(-1, 3), multiple_hits=False)
    occ = np.zeros(len(o))
    occ[ir] = np.clip(1 - np.linalg.norm(loc - o[ir], axis=1) / .28, 0, 1) ** .8
    ao = 1 - occ.reshape(-1, q).mean(1)
    AO = np.full((L, L), np.nan)
    AO[ys[im] // S, xs[im] // S] = ao
    m0 = ~np.isnan(AO)
    AO[~m0] = 0
    AO = gaussian_filter(AO, 1.1) / np.maximum(gaussian_filter(m0.astype(float), 1.1), 1e-3)
    # Normal en la base del visor.
    T_, B_ = base_uv(v[t[ti]], uv[ti], nn)
    M = np.stack([T_, B_, nn], -1)
    x = np.linalg.solve(M + np.eye(3) * 1e-9, nor[..., None])[..., 0]
    x[:, 2] = np.maximum(x[:, 2], .12)
    x /= np.linalg.norm(x, axis=1, keepdims=True)
    C = np.zeros((n, n, 3))
    X = np.zeros((n, n, 3))
    C[ys, xs], X[ys, xs] = col, x
    # Mechones: el brillo de cada hebra también inclina la normal.
    ip = [i for i, a in enumerate(partes) if a['m'].nombre == 'pelo']
    if ip:
        mk = np.zeros((n, n), bool)
        mk[ys, xs] = np.isin(pz[ti], ip)
        lu = C.mean(-1)
        lu = gaussian_filter(np.where(mk, lu, 1), 1.)
        gy, gx = np.gradient(lu)
        X[..., 0] -= np.where(mk, np.clip(gx * 2.6, -.5, .5), 0)
        X[..., 1] += np.where(mk, np.clip(gy * 2.6, -.5, .5), 0)
    def baja(I):
        w = (Tm >= 0).astype(float)
        a = (I * w[..., None]).reshape(L, S, L, S, -1).sum((1, 3))
        z = w.reshape(L, S, L, S).sum((1, 3))
        r = a / np.maximum(z, 1)[..., None]
        i = distance_transform_edt(z == 0, return_distances=False, return_indices=True)
        return r[tuple(i)], z
    C, z = baja(C)
    X, _ = baja(X)
    X /= np.maximum(np.linalg.norm(X, axis=-1, keepdims=True), 1e-6)
    i = distance_transform_edt(~m0 | (z == 0), return_distances=False, return_indices=True)
    AO = AO[tuple(i)]
    os.makedirs(carpeta, exist_ok=True)
    Image.fromarray((np.clip(C * K, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{carpeta}/{s.nombre}-color.png')
    R3 = np.stack([X[..., 0] * .5 + .5, X[..., 1] * .5 + .5, AO], -1)
    Image.fromarray((np.clip(R3, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{carpeta}/{s.nombre}-relieve.png')
    J = np.array([s.junta(h) for h in HUESOS])
    f = {k: (s.G[IDX[h]] @ s.fin[k] + s.t[IDX[h]] - [0, s.y0, 0]) / 10 for k, h in
         (('coronilla', 'cabeza'), ('dedosI', 'dedosI'), ('dedosD', 'dedosD'), ('puntaI', 'puntaI'), ('puntaD', 'puntaD'))}
    np.savez(f'{carpeta}/{s.nombre}.npz', v=v, N=N, W=W, t=t, uv=uv, zona=zona, pieza=pz, juntas=J, fin=np.array(list(f.values())),
             ojo=s.ojo, nombres=np.array([a['m'].nombre for a in partes]))
    print('   listo en', round(time.time() - t0, 1), 's', flush=True)


if __name__ == '__main__':
    cual = sys.argv[1].split(',') if sys.argv[1] != 'todos' else None
    for f in V.REPARTO:
        if cual and f.__name__.strip('_') not in cual:
            continue
        hornear(f(), sys.argv[2])
