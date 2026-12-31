"""Reúne los .npz horneados en un único JSON que entiende `empaquetar.mjs`.

    python3 exportar.py /carpeta/de/trabajo
"""
import base64
import json
import os
import sys
import numpy as np
from scipy.spatial import cKDTree
import bpy
import vestir as V
from hornear import reducir

ORDEN = [f.__name__.strip('_') for f in V.REPARTO]
ATREZO = ['maleta', 'maletaG', 'mochila', 'bolso', 'movil', 'baston', 'silla', 'carrito']


class M:
    pass


def lejano(d):
    n = 118
    while True:
        r = lejano_(d, n)
        if len(r[-1]) <= 120:
            return r
        n -= max(2, (len(r[-1]) - 120) // 2)


def lejano_(d, n):
    """Silueta de 118 triángulos: un puñado por prenda y color plano por zona."""
    v, t, z, pz, N, W, uv = (d[k] for k in ('v', 't', 'zona', 'pieza', 'N', 'W', 'uv'))
    ar = np.linalg.norm(np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]), axis=1) / 2
    noms = [str(x) for x in d['nombres']]
    fuera = [i for i, x in enumerate(noms) if x.startswith('ojo') or x in ('caja', 'cinturon', 'corbata', 'cuello', 'correas', 'bandolera')]
    A = np.bincount(pz, ar, minlength=len(noms))
    A[fuera] = 0
    A[A < .012] = 0
    peso = A ** .72
    for i, x in enumerate(noms):
        peso[i] *= dict(cabeza=1.0, pelo=1.0, manos=1.35, zapatos=1.1).get(x, 1.12)
    cupo = np.maximum(np.floor(peso / peso.sum() * n), (peso > 0) * 4).astype(int)
    while cupo.sum() > n:
        cupo[cupo.argmax()] -= 2
    vs, ts, Ns, Ws, us, zs, o = [], [], [], [], [], [], 0
    k = cKDTree(v)
    for i in np.nonzero(cupo)[0]:
        q = t[pz == i]
        m = M()
        u = np.unique(q)
        mp = np.full(len(v), -1)
        mp[u] = np.arange(len(u))
        m.v, m.caras = v[u], mp[q].tolist()
        a, b = reducir(m, int(cupo[i]))
        j = cKDTree(v[u]).query(a)[1]
        zi = z[pz == i][0]
        g = np.nonzero((pz == i))[0]
        # Un texel representativo: el triángulo más grande de la prenda en la tesela.
        c = uv[g]
        d1, d2 = c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]
        g = c[abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]).argmax()].mean(0)
        vs.append(a)
        ts.append(b + o)
        Ns.append(N[u][j])
        Ws.append(W[u][j])
        us.append(np.repeat(g[None], len(a), 0))
        zs.append(np.full(len(a), zi))
        o += len(a)
    return [np.concatenate(x) for x in (vs, Ns, us, Ws, zs, ts)]


def influencias(W):
    i = np.argsort(-W, 1)[:, :3]
    w = np.take_along_axis(W, i, 1)
    w = np.where(w < .02, 0, w)
    w /= w.sum(1, keepdims=True)
    q = np.round(w * 255).astype(int)
    q[:, 0] += 255 - q.sum(1)
    return i, q


b64 = lambda a, t: base64.b64encode(np.ascontiguousarray(a, t).tobytes()).decode()


def uno(ruta, nombre, cuerpo):
    d = np.load(f'{ruta}/{nombre}.npz')
    v, t, uv = d['v'], d['t'], d['uv']
    z = d['zona']
    # Un vértice por cada par (posición, UV).
    c = np.concatenate([t.reshape(-1, 1), np.round(uv.reshape(-1, 2) * 8192).astype(int), np.repeat(z, 3)[:, None]], 1)
    u, ix, inv = np.unique(c, axis=0, return_index=True, return_inverse=True)
    W = d['W']
    if W.shape[1] < 28:
        W = np.concatenate([W, np.zeros((len(W), 28 - W.shape[1]))], 1)
    i, w = influencias(W[u[:, 0]])
    sal = dict(nombre=nombre, n=len(u), pos=b64(v[u[:, 0]], '<f4'), nor=b64(d['N'][u[:, 0]], '<f4'), uv=b64(uv.reshape(-1, 2)[ix], '<f4'),
               hueso=b64(i, 'u1'), peso=b64(w, 'u1'), zona=b64(u[:, 3], 'u1'), tri=b64(inv.reshape(-1), '<u4'))
    if cuerpo:
        a, N, U, W2, z2, t2 = lejano(d)
        i, w = influencias(np.concatenate([W2, np.zeros((len(W2), 28 - W2.shape[1]))], 1))
        sal['lejos'] = dict(n=len(a), pos=b64(a, '<f4'), nor=b64(N, '<f4'), uv=b64(U, '<f4'), hueso=b64(i, 'u1'), peso=b64(w, 'u1'), zona=b64(z2, 'u1'), tri=b64(t2, '<u4'))
        sal['juntas'] = np.round(d['juntas'], 4).ravel().tolist()
        sal['fin'] = np.round(d['fin'][:3], 4).ravel().tolist()
        # Volumen de la ropa: dónde apoya la mochila, el bolso y las manos.
        g = np.random.default_rng(1)
        ar = np.linalg.norm(np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]), axis=1)
        k = g.choice(len(t), 60000, p=ar / ar.sum())
        r = np.sort(g.random((len(k), 2)), 1)
        b = np.stack([r[:, 0], r[:, 1] - r[:, 0], 1 - r[:, 1]], 1)
        q = np.einsum('ij,ijk->ik', b, v[t[k]])
        br = np.einsum('ij,ij->i', b, (d['W'][:, 6:10].sum(1) + d['W'][:, 11:15].sum(1))[t[k]])
        J = d['juntas']
        tr = (abs(q[:, 0]) < .13) & (br < .2)
        p = J[2]
        k = tr & (abs(q[:, 1] - p[1] - .06) < .09) & (abs(q[:, 0]) < .1)
        esp = p[2] - np.percentile(q[k][:, 2], 6)
        k = tr & (abs(q[:, 1] - p[1] + .02) < .08) & (abs(q[:, 0]) < .1)
        bus = max(0, np.percentile(q[k][:, 2], 94) - p[2] - .125)
        k = (abs(q[:, 1] - J[0][1]) < .07) & (br < .1)
        fla = np.percentile(abs(q[k][:, 0]), 95)
        sal.update(espalda=round(float(esp), 4), busto=round(float(bus), 4), flanco=round(float(fla), 4))
        print(nombre, len(t), 'tri', len(u), 'vért; lejos', len(t2), '| espalda', sal['espalda'], 'busto', sal['busto'], 'flanco', sal['flanco'])
    return sal


if __name__ == '__main__':
    ruta = sys.argv[1]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    hay = [n for n in ORDEN if os.path.exists(f'{ruta}/{n}.npz')]
    json.dump(dict(cuerpos=[uno(ruta, n, True) for n in hay], atrezo=[uno(ruta, n, False) for n in ATREZO]), open(f'{ruta}/bruto.json', 'w'))
