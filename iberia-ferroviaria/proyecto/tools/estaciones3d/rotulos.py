"""Cambia los rótulos de una estación ya horneada, sin repetir la luz.

    python rotulos.py saca 03216 salida.npz [carpeta de guiones]     piezas con letras, tal como las hace el guion
    python rotulos.py pon  03216 antes.npz despues.npz geo.bin       quita las de antes y pone las de después
"""
import gzip, hashlib, json, os, pickle, sys
import numpy as np
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)


def saca(cod, salida, carpeta=None):
    carpeta = carpeta or os.path.join(AQUI, 'estaciones'); sys.path[:0] = [carpeta]
    import taller_est as T, ferroviaria as F
    toca = []; viejo, hace = F.texto, T.Malla.objeto
    def texto(m, *a, **k): m.con_letras = True; return viejo(m, *a, **k)
    def objeto(m, *a, **k):
        g = hace(m, *a, **k); nombre = a[0] if a else k.get('nombre', '')
        if getattr(m, 'con_letras', False) or str(nombre).startswith(('letrero', 'letras', 'emblema', 'símbolo')): toca.append((str(nombre), list(g)))
        return g
    F.texto, T.Malla.objeto = texto, objeto; T.cargar(os.path.join(carpeta, 'e' + cod + '.py')); L = []; vivos = set(T.bpy.data.objects)
    for nombre, g in toca:
        for o in g:
            if o not in vivos: continue
            me = o.data; me.calc_loop_triangles(); n = len(me.loop_triangles); li = np.empty(n * 3, 'i4'); me.loop_triangles.foreach_get('loops', li); vi = np.empty(n * 3, 'i4'); me.loop_triangles.foreach_get('vertices', vi)
            V = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3)[vi]; N = np.empty(len(me.loops) * 3, 'f4'); me.corner_normals.foreach_get('vector', N); N = N.reshape(-1, 3)[li]; U = np.empty(len(me.loops) * 2, 'f4'); me.uv_layers[0].data.foreach_get('uv', U); U = U.reshape(-1, 2)[li]
            ej = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1); M = np.array(o.matrix_world, float); W = V @ M[:3, :3].T + M[:3, 3]; Q = N @ np.linalg.inv(M[:3, :3])
            L.append(dict(nombre=nombre, material=o.get('material'), nivel=o.get('nivel'), P=ej(V), N=ej(N), W=ej(W), Q=ej(Q), U=U))
    pickle.dump(L, open(salida, 'wb')); print(cod, 'piezas con letras', len(L), flush=True)


def pon(cod, antes, despues, ruta):
    import leer_est, exportar_est as X; from scipy.spatial import cKDTree
    A, B = pickle.load(open(antes, 'rb')), pickle.load(open(despues, 'rb')); cab, M = leer_est.leer(ruta)
    sopa = []
    for m in M:
        F = m['F']; sopa.append({k: m[k][F].copy() for k in ('P', 'N', 'U', 'L', 'C') if k in m}); m['q'] = np.zeros(len(F), bool)
    ar = {}                                                     # árbol de centros por material, en el mundo y en ejes propios
    for i, m in enumerate(M): ar.setdefault((m['material'], 'M' in m), []).append(i)
    arbol = {k: (cKDTree(np.concatenate([sopa[i]['P'].mean(1) for i in v])), np.concatenate([np.full(len(M[i]['F']), i) for i in v]), np.concatenate([np.arange(len(M[i]['F'])) for i in v])) for k, v in ar.items()}
    from collections import defaultdict
    from parodia import parodia            # el nombre de la pieza puede llevar su propio texto
    pb = defaultdict(list); [pb[parodia(b['nombre']).split('VAL')[0], b['material'], b['nivel']].append(b) for b in B]; cuenta = defaultdict(int); nuevas = defaultdict(list); ok = falla = rep = 0
    for a in A:
        k = (parodia(a['nombre']).split('VAL')[0], a['material'], a['nivel']); j = cuenta[k]; cuenta[k] += 1
        if j >= len(pb[k]): falla += 1; continue
        b = pb[k][j]; puesto = False
        if a['P'].shape == b['P'].shape and np.allclose(a['P'], b['P'], atol=1e-4): continue
        for local in (False, True):
            t = arbol.get((a['material'], local))
            if not t: continue
            p = a['P' if local else 'W'].reshape(-1, 3, 3); d, q = t[0].query(p.mean(1), distance_upper_bound=.004); v = np.isfinite(d)
            if v.mean() < .75: continue
            mi, ti = t[1][q[v]], t[2][q[v]]; i = np.bincount(mi).argmax()
            if local and M[i]['q'][ti[mi == i]].mean() > .5: puesto = True; rep += 1; break
            for z in np.unique(mi): M[z]['q'][ti[mi == z]] = True
            w = sopa[i]; usa = np.unique(ti[mi == i]); vp = w['P'][usa].reshape(-1, 3); vn = w['N'][usa].reshape(-1, 3); P = b['P' if local else 'W']; N = b['N' if local else 'Q']; N = N / np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]
            _, c = cKDTree(np.c_[vp, vn * .4]).query(np.c_[P, N * .4]); r = dict(P=P, N=N, U=b['U'])
            for ch in ('L', 'C'):
                if ch in w: r[ch] = w[ch][usa].reshape(len(vp), -1)[c]
            if 'L' in r:                                        # cada triángulo se queda con un solo punto de luz: no cruza islas
                r['L'] = np.repeat(r['L'].reshape(-1, 3, 2)[:, :1], 3, 1).reshape(-1, 2)
            nuevas[i].append(r); ok += 1; puesto = True; break
        if not puesto: falla += 1; print('  no encuentro', a['nombre'], a['material'], len(a['P']) // 3)
    bl = X.Bloque(); sal = []; b = open(ruta, 'rb').read(); b = gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b; n = int.from_bytes(b[4:8], 'little'); crudo = memoryview(b)[8 + n + (-(8 + n) % 4):]; ANCHO = dict(pos=8, nor=4, uv0=4, uv1=4, col=4)
    for i, m in enumerate(M):
        if not m['q'].any() and i not in nuevas:                # lo que no cambia se copia byte a byte
            h = dict(cab['mallas'][i])
            for c in list(ANCHO) + ['idx', 'copias']:
                if h.get(c): t = m['vertices'] * ANCHO[c] if c in ANCHO else m['indices'] * (2 if h['idx']['tipo'] == 'u16' else 4) if c == 'idx' else h['copias']['n'] * 48; h[c] = dict(h[c], **bl.poner(np.frombuffer(crudo[h[c]['en']:h[c]['en'] + t], 'u1')))
            sal.append(h); continue
        base = {k: v for k, v in m.items() if k not in ('P', 'N', 'U', 'L', 'C', 'F', 'M', 'q', 'pos', 'nor', 'uv0', 'uv1', 'col', 'idx', 'copias', 'vertices', 'indices', 'caja')}
        w = {k: v[~m['q']].reshape(-1, v.shape[-1]) for k, v in sopa[i].items()}
        for r in nuevas.get(i, ()): w = {k: np.concatenate([w[k], r[k]]) for k in w}
        p = dict(base, **w)
        if not len(w['P']): continue
        p['P'] = w['P'].reshape(-1, 3, 3)
        if 'M' in m: p['M'] = m['M']
        h = X.malla(bl, p)
        if h: sal.append({**base, **h})
    ob = [dict(o, **bl.poner(np.frombuffer(crudo[o['en']:o['en'] + ancho_sitio(cab, crudo, o)], 'u1'))) if 'en' in o else o for o in cab['objetos']]
    cab.update(mallas=sal, objetos=ob); datos = X.archivo_bin(b'TFE1', cab, bl.datos); from pathlib import Path
    fr = os.path.join(os.path.dirname(ruta), 'ficha.json'); fi = json.load(open(fr)); fi['sha256'] = hashlib.sha256(datos).hexdigest(); fi['geometria'].update(mallas=len(sal), triangulos=sum(h['indices'] // 3 for h in sal), bytes=len(datos)); X.escribir(ruta, datos); X.escribir(fr, X.serial(fi, 2) + b'\n')
    print(cod, dict(cambiadas=ok, repetidas=rep, fallos=falla), len(datos), flush=True)


def ancho_sitio(cab, crudo, o):
    """Bytes de la lista de sitios de un objeto: hasta donde empieza el siguiente dato."""
    ini = sorted({q['en'] for q in cab['objetos'] if 'en' in q} | {len(crudo)}); return next(v for v in ini if v > o['en']) - o['en']


if __name__ == '__main__':
    dict(saca=saca, pon=pon)[sys.argv[1]](*sys.argv[2:])
