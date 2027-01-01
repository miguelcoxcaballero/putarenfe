"""Luz horneada con Embree: directa exacta, lámpara a lámpara, y rebotes por recolección.

Misma salida que hornear.py (láminas, sondas y ficha). Cycles reparte unas pocas
muestras entre miles de lámparas y deja manchas; aquí cada téxel suma todas las que
le llegan. Una estación grande tarda minutos con cuatro núcleos y sin GPU.
"""
from pathlib import Path
import math
import multiprocessing as mp
import time

import numpy as np
from scipy import ndimage as nd
import taller_est as t
import ver_est as ver
import malla_est as mesh
import hornear as H

FACTOR = .35                      # el de hornear.cielo(False)
ALCANCE, FUERTES = 26., 14        # metros y lámparas trazadas una a una por punto
LUM = np.array([.2126, .7152, .0722], 'f4')
S = None                          # escena, compartida con los procesos hijos


class Malla:
    def __init__(self, tri):
        from embreex import rtcore_scene
        from embreex.mesh_construction import TriangleMesh
        self.esc = rtcore_scene.EmbreeScene()
        self.malla = TriangleMesh(self.esc, np.asarray(tri, 'f4'))

    def tapa(self, o, d, largo):
        r = self.esc.run(o.astype('f4'), d.astype('f4'), query='DISTANCE')
        return np.isfinite(r) & (r < largo)

    def choca(self, o, d):
        r = self.esc.run(o.astype('f4'), d.astype('f4'), query='INTERSECT', output=1)
        return r['primID'], r['u'], r['v']


def unir(piezas):
    """Triángulos opacos con su color y su sitio en la lámina, y vidrios aparte."""
    P, C, U, K, V, TV = [], [], [], [], [], []
    for p in piezas:
        d = t.ficha_material(p['material'])
        clase = d.get('clase')
        if p.get('movil') is not None or clase in ('emisor', 'pantalla') or not len(p['P']):
            continue
        q, k = p['P'].astype('f4'), p['lamina']
        if k < 0 and clase != 'vidrio':
            a = np.cross(q[:, 1]-q[:, 0], q[:, 2]-q[:, 0])
            q = q[np.einsum('ij,ij->i', a, a) > .005**2]
            if not len(q):
                continue
        if 'M' in p:
            M = p['M'].astype('f4')
            q = (np.einsum('bij,tkj->btki', M[:, :3, :3], q)+M[:, None, None, :3, 3]).reshape(-1, 3, 3)
        if clase == 'vidrio':
            V.append(q)
            TV.append(np.broadcast_to(np.clip(np.array(d['color'])*d.get('transmite', .8), .03, .98).astype('f4'), (len(q), 3)))
            continue
        c = np.clip(np.array(d.get('media', d['color']))*(p.get('tinte') or [1, 1, 1]), .008, .91).astype('f4')
        P.append(q)
        C.append(np.broadcast_to(c, (len(q), 3)))
        K.append(np.full(len(q), max(k, -1), 'i4'))
        U.append(np.asarray(p['L'], 'f4').reshape(-1, 3, 2) if k >= 0 else np.zeros((len(q), 3, 2), 'f4'))
    P = np.concatenate(P)
    n = np.cross(P[:, 1]-P[:, 0], P[:, 2]-P[:, 0])
    n /= np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]
    return dict(P=P, N=n.astype('f4'), C=np.concatenate(C), K=np.concatenate(K), U=np.concatenate(U),
                V=np.concatenate(V) if V else None, TV=np.concatenate(TV) if TV else None)


def trocear(luces):
    """Los tubos largos se parten en tramos de dos metros como mucho."""
    r = []
    for l in luces:
        p, c, e = np.array(l['pos'], float), np.array(l['color'], float), l['lm']/1000*FACTOR
        base = dict(nivel=l['nivel'], color=c)
        if l['tipo'] == 'panel':
            w, d = l['medidas']
            g = l.get('giro', 0)
            ex, ez = np.array([math.cos(g), 0, -math.sin(g)]), np.array([math.sin(g), 0, math.cos(g)])
            a, b = max(1, math.ceil(w/2)), max(1, math.ceil(d/2))
            for i in range(a):
                for j in range(b):
                    q = p+ex*((i+.5)/a-.5)*w+ez*((j+.5)/b-.5)*d
                    r.append(dict(base, p=q, h=np.array([0, -1., 0]), i0=e/(a*b)/math.pi, cos=-2., radio=min(w/a, d/b)/2+.03))
        elif l['tipo'] == 'foco':
            x = math.cos(math.radians(l.get('angulo', 70)/2))
            r.append(dict(base, p=p, h=np.array(l['hacia'], float), i0=e*.8/(2*math.pi*(1-x)), cos=x, radio=l['medidas'][0]/2))
        else:
            r.append(dict(base, p=p, h=np.zeros(3), i0=e/(4*math.pi), cos=-3., radio=l['medidas'][0]/2))
    if not r:
        return None
    return dict(p=np.array([q['p'] for q in r], 'f4'), h=np.array([q['h'] for q in r], 'f4'), i0=np.array([q['i0'] for q in r], 'f4'),
                cos=np.array([q['cos'] for q in r], 'f4'), radio=np.array([q['radio'] for q in r], 'f4'),
                color=np.array([q['color'] for q in r], 'f4'), nivel=np.array([q['nivel'] for q in r]))


def _directa(tarea):
    """Lámparas sobre un grupo de puntos vecinos."""
    ids, semilla = tarea
    X, N, L = S['X'][ids], S['XN'][ids], S['L']
    c = X.mean(0)
    cerca = np.nonzero(np.linalg.norm(L['p']-c, axis=1) < ALCANCE+np.linalg.norm(X-c, axis=1).max())[0]
    E = np.zeros((len(X), 3), 'f4')
    if not len(cerca):
        return ids, E
    rng = np.random.default_rng(semilla)
    for q in range(0, len(X), 4096):
        x, n = X[q:q+4096], N[q:q+4096]
        d = L['p'][cerca][None]-x[:, None]
        r2 = np.maximum(np.einsum('ijk,ijk->ij', d, d), .04)
        r = np.sqrt(r2)
        cr = np.einsum('ijk,ik->ij', d, n)/r
        cl = -np.einsum('ijk,jk->ij', d, L['h'][cerca])/r
        k = L['cos'][cerca]
        borde = np.clip((cl-k)/np.maximum((1-k)*.45, 1e-4), 0, 1)
        f = np.where(k > -1, borde*borde*(3-2*borde), np.where(k > -2.5, np.maximum(cl, 0), 1))
        g = np.maximum(cr, 0)*f*L['i0'][cerca]/r2
        m = min(FUERTES, len(cerca))
        o = np.argpartition(-g, m-1, axis=1)[:, :m] if m < len(cerca) else np.tile(np.arange(len(cerca)), (len(x), 1))
        gm = np.take_along_axis(g, o, 1)
        fila, col = np.nonzero(gm > 1e-6)
        j = cerca[o[fila, col]]
        meta = L['p'][j]+rng.normal(0, .45, (len(j), 3))*L['radio'][j][:, None]*[1, .1, 1]
        o0 = x[fila]+n[fila]*.012
        v = meta-o0
        largo = np.linalg.norm(v, axis=1)
        libre = ~S['malla'].tapa(o0, v/largo[:, None], largo-.06)
        w = np.zeros(gm.shape, 'f4')
        w[fila, col] = gm[fila, col]*libre
        # Las débiles no se trazan: se les supone la misma visibilidad media.
        suma, visto = gm.sum(1), w.sum(1)
        resto = np.maximum(g.sum(1)-suma, 0)*np.where(suma > 0, visto/np.maximum(suma, 1e-9), 0)
        e = np.einsum('ij,ijk->ik', w, L['color'][cerca][o])
        tono = e/np.maximum(visto, 1e-9)[:, None]
        E[q:q+4096] = e+tono*resto[:, None]
    return ids, E


def _sol(tarea):
    ids, semilla = tarea
    x, n = S['X'][ids], S['XN'][ids]
    rng = np.random.default_rng(semilla)
    s = S['sol_dir']+rng.normal(0, .006, (len(x), 3))
    c = np.maximum(n@S['sol_dir'], 0)
    e = np.zeros((len(x), 3), 'f4')
    m = np.nonzero(c > 0)[0]
    if len(m):
        o = x[m]+n[m]*.015
        v = ~S['malla'].tapa(o, s[m], 1e8)
        k = m[v]
        e[k] = c[k, None]*S['sol']*vidrios(x[k]+n[k]*.015, s[k])
    return ids, e


def vidrios(o, d):
    r = np.ones((len(o), 3), 'f4')
    if S['vidrio'] is not None and len(o):
        p = S['vidrio'].choca(o, d)[0]
        m = p >= 0
        r[m] = S['TV'][p[m]]
    return r


def _recoge(tarea):
    """Lo que llega de alrededor: cielo por los huecos y rebote de las superficies."""
    ids, semilla, rayos, dia = tarea
    X, N = S['X'][ids], S['XN'][ids]
    rng = np.random.default_rng(semilla)
    E = np.zeros((len(X), 3), 'f4')
    a = np.where(np.abs(N[:, 1:2]) < .9, [[0, 1., 0]], [[1., 0, 0]])
    u = np.cross(a, N)
    # Una normal nula en una costura duplicada no define hemisferio.
    # Evitar lanzar rayos NaN o contaminar el atlas iluminado.
    norm = np.linalg.norm(u, axis=1)
    invalid = norm < 1e-8
    if np.any(invalid):
        N = N.copy()
        N[invalid] = [0., 1., 0.]
        u[invalid], norm[invalid] = [0., 0., 1.], 1.
    u /= norm[:, None]
    v = np.cross(N, u)
    g0, g1 = rng.random(len(X)), rng.random(len(X))
    for i in range(rayos):
        r2 = (i+g0) / rayos
        th = 2*np.pi*((i*.6180339887+g1) % 1)
        r = np.sqrt(r2)
        d = u*(r*np.cos(th))[:, None]+v*(r*np.sin(th))[:, None]+N*np.sqrt(1-r2)[:, None]
        o = X+N*.012
        p, bu, bv = S['malla'].choca(o, d)
        m = p >= 0
        L = np.zeros((len(X), 3), 'f4')
        if m.any():
            q = p[m]
            cara = np.einsum('ij,ij->i', S['N'][q], d[m]) < 0
            L[m] = S['C'][q]*mira(q, bu[m], bv[m], o[m], d[m])*np.where(cara, 1., .55)[:, None]
        if dia and not m.all():
            f = ~m
            L[f] = np.where(d[f, 1:2] > 0, S['cielo'], S['suelo'])*vidrios(o[f], d[f])
        E += L
    return ids, E/rayos


def mira(q, bu, bv, o, d):
    """Irradiancia guardada en el punto alcanzado: lámina si la tiene; si no, la sonda más próxima."""
    r = np.zeros((len(q), 3), 'f4')
    k = S['K'][q]
    m = k >= 0
    if m.any():
        U = S['U'][q[m]]
        w = U[:, 0]*(1-bu[m]-bv[m])[:, None]+U[:, 1]*bu[m][:, None]+U[:, 2]*bv[m][:, None]
        l = S['lado']
        i = np.clip((w*l).astype('i4'), 0, l-1)
        r[m] = S['E_lam'][k[m], i[:, 1], i[:, 0]]
    if not m.all():
        f = ~m
        T = S['P'][q[f]]
        x = T[:, 0]*(1-bu[f]-bv[f])[:, None]+T[:, 1]*bu[f][:, None]+T[:, 2]*bv[f][:, None]
        r[f] = sonda(x, S['N'][q[f]])
    return r


def sonda(x, n):
    c = S['cab']
    ix = np.clip(np.rint((x[:, 0]-c['origen'][0])/c['paso'][0]).astype(int), 0, c['nx']-1)
    iz = np.clip(np.rint((x[:, 2]-c['origen'][1])/c['paso'][1]).astype(int), 0, c['nz']-1)
    y = S['alturas']
    ih = np.abs(x[:, 1:2]-y[None]).argmin(1)
    e = S['E_son'][ih, iz, ix]                                  # (m, 6, 3)
    w = np.stack([np.maximum(n[:, 0], 0), np.maximum(-n[:, 0], 0), np.maximum(n[:, 1], 0), np.maximum(-n[:, 1], 0),
                  np.maximum(n[:, 2], 0), np.maximum(-n[:, 2], 0)], 1)**2
    return np.einsum('ij,ijk->ik', w, e)


def grupos(X, tam=9., tope=60000):
    c = np.floor(X/[tam, tam*.6, tam]).astype('i8')
    clave = (c[:, 0]+4096)*2**40+(c[:, 1]+4096)*2**20+(c[:, 2]+4096)
    o = np.argsort(clave, kind='stable')
    corte = np.nonzero(np.diff(clave[o]))[0]+1
    return [h for g in np.split(o, corte) for h in np.array_split(g, max(1, math.ceil(len(g)/tope)))]


def reparte(funcion, tareas, hilos, n):
    E = np.zeros((n, 3), 'f4')
    with mp.get_context('fork').Pool(hilos) as pool:
        for ids, e in pool.imap_unordered(funcion, tareas, chunksize=1):
            E[ids] = e
    return E


def texeles(M, k, lado):
    """Qué triángulo ocupa cada téxel, trazando la propia lámina como un plano."""
    ids = np.nonzero(M['K'] == k)[0]
    U = M['U'][ids]
    T = np.concatenate([U*lado, np.zeros(U.shape[:2]+(1,), 'f4')], 2)
    y, x = np.indices((lado, lado)).reshape(2, -1)+.5
    p, bu, bv = Malla(T).choca(np.column_stack([x, y, np.ones(len(x))]), np.tile([[0, 0, -1.]], (len(x), 1)))
    tri = np.where(p >= 0, ids[np.maximum(p, 0)], -1).reshape(lado, lado)
    bu, bv = bu.reshape(lado, lado).copy(), bv.reshape(lado, lado).copy()
    # Las caras más finas que un téxel se apuntan por su centro.
    c = np.clip((U.mean(1)*lado).astype(int), 0, lado-1)
    libre = tri[c[:, 1], c[:, 0]] < 0
    tri[c[libre, 1], c[libre, 0]] = ids[libre]
    bu[c[libre, 1], c[libre, 0]] = bv[c[libre, 1], c[libre, 0]] = 1/3
    return tri, bu, bv


def suaviza(E, tri, X, N, radio=2):
    """Media entre téxeles de la misma cara plana y cercanos; no cruza aristas ni islas."""
    m = tri >= 0
    s, w = np.zeros_like(E), np.zeros(E.shape[:2], 'f4')
    for dy in range(-radio, radio+1):
        for dx in range(-radio, radio+1):
            r = lambda a: np.roll(a, (dy, dx), (0, 1))
            d = ((r(X)-X)**2).sum(-1)
            k = m & r(m) & ((r(N)*N).sum(-1) > .9) & (d < 9.)
            k = k*np.float32(math.exp(-(dx*dx+dy*dy)/(1.2*radio)))
            s += r(E)*k[..., None]
            w += k
    return np.where(w[..., None] > 0, s/np.maximum(w, 1e-6)[..., None], 0)


def margen(E, m):
    """Rellena el hueco entre islas con el téxel ocupado más próximo."""
    i = nd.distance_transform_edt(~m, return_distances=False, return_indices=True)
    return E[tuple(i)]


def hornear(E, piezas, ruta, op):
    global S
    ruta = Path(ruta)
    ruta.mkdir(parents=True, exist_ok=True)
    inicio = time.monotonic()
    paso = lambda *a: print('Luz rápida ·', *a, round(time.monotonic()-inicio, 1), 's', flush=True)
    informe = mesh.empaquetar(piezas, op.laminas, op.lado)
    lado, nl = op.lado, informe['laminas']
    M = unir(piezas)
    ref = H.REFERENCIA
    sol, cielo = np.array(ref['sol'], 'f4'), np.array(ref['cielo'], 'f4')
    _, cab = H.sondas(E, getattr(op, 'paso', 4.))
    nh, nz, nx = len(cab['alturas']), cab['nz'], cab['nx']
    S = dict(M, lado=lado, malla=Malla(M['P']), vidrio=Malla(M['V']) if M['V'] is not None else None, L=trocear(E.luces), cab=cab,
             alturas=np.array([a['y'] for a in cab['alturas']], 'f4'), sol=sol, sol_dir=np.array(ver.direccion_sol(ref['elevacion'], ref['azimut']), 'f4'),
             cielo=cielo, suelo=(cielo+sol*math.sin(math.radians(ref['elevacion'])))*.175)
    paso('escena', len(M['P']), 'triángulos,', 0 if S['L'] is None else len(S['L']['p']), 'lámparas,', nl, 'láminas')
    # ---- receptores: téxeles ocupados y seis caras por sonda ----
    lam, X, N = [], [], []
    for k in range(nl):
        tri, bu, bv = texeles(M, k, lado)
        m = tri >= 0
        T = M['P'][tri[m]]
        a, b = bu[m][:, None], bv[m][:, None]
        lam.append((tri, m))
        X.append(T[:, 0]*(1-a-b)+T[:, 1]*a+T[:, 2]*b)
        N.append(M['N'][tri[m]])
    nt = sum(len(x) for x in X)
    h, z, x = np.indices((nh, nz, nx))
    C = np.stack([cab['origen'][0]+x*cab['paso'][0], S['alturas'][h], cab['origen'][1]+z*cab['paso'][1]], -1).reshape(-1, 3)
    ejes = np.repeat(np.eye(3), 2, axis=0)
    ejes[1::2] *= -1
    X.append(np.repeat(C, 6, axis=0))
    N.append(np.tile(ejes, (len(C), 1)))
    S['X'], S['XN'] = np.concatenate(X).astype('f4'), np.concatenate(N).astype('f4')
    n = len(S['X'])
    G = grupos(S['X'])
    paso('receptores', nt, 'téxeles y', len(C), 'sondas en', len(G), 'grupos')
    # Una sonda dentro de un muro no vale.
    d = np.array([[.31, .9, .29], [-.42, .33, -.84], [.77, -.31, -.55]], 'f4')
    dentro = np.zeros(len(C), int)
    for q in d/np.linalg.norm(d, axis=1)[:, None]:
        p = S['malla'].choca(C.astype('f4'), np.tile(q, (len(C), 1)))[0]
        dentro += (p >= 0) & (np.einsum('ij,j->i', M['N'][np.maximum(p, 0)], q) > .02)
    valida = dentro < 3

    def guarda(e):
        S['E_lam'] = np.zeros((nl, lado, lado, 3), 'f4')
        i = 0
        for k, (tri, m) in enumerate(lam):
            a = np.zeros((lado, lado, 3), 'f4')
            a[m] = e[i:i+m.sum()]
            S['E_lam'][k] = margen(a, m) if m.any() else a
            i += m.sum()
        s = e[nt:].reshape(nh, nz, nx, 6, 3).copy()
        S['E_son'] = np.where(valida.reshape(nh, nz, nx)[..., None, None], s, 0)

    def rebota(e0, dia):
        total = e0
        for vuelta, rayos in enumerate((12, max(32, op.muestras*3))):
            guarda(total)
            ind = reparte(_recoge, [(g, 71*i+vuelta, rayos, dia) for i, g in enumerate(G)], op.hilos, n)
            i = 0
            for tri, m in lam:                                      # solo se suaviza lo indirecto
                a = np.zeros((lado, lado, 3), 'f4')
                a[m] = ind[i:i+m.sum()]
                xx, nn = np.zeros_like(a), np.zeros_like(a)
                xx[m], nn[m] = S['X'][i:i+m.sum()], S['XN'][i:i+m.sum()]
                ind[i:i+m.sum()] = suaviza(a, tri, xx, nn)[m]
                i += m.sum()
            total = e0+ind
            paso('rebote', vuelta+1, 'día' if dia else 'artificial')
        return total, ind

    capas = {}
    es = reparte(_sol, [(g, i) for i, g in enumerate(G)], op.hilos, n)
    _, capas['dia'] = rebota(es, True)                              # el sol directo lo pone el visor
    if S['L'] is not None:
        ea = reparte(_directa, [(g, i) for i, g in enumerate(G)], op.hilos, n)
        # Cada planta se expone parecido: el ojo se adapta al bajar al andén.
        piso = (ea[nt:].reshape(nh, nz, nx, 6, 3)[..., 2, :]@LUM)
        niv = np.array([a['nivel'] for a in cab['alturas']])
        med = {}
        for q in dict.fromkeys(niv):
            v = piso[np.nonzero(niv == q)[0][1]]
            v = v[(v > .004) & valida.reshape(nh, nz, nx)[np.nonzero(niv == q)[0][1]]]
            if len(v) > 12 and (S['L']['nivel'] == q).any():
                med[q] = float(np.quantile(v, .75))
        if len(med) > 1:
            meta = math.exp(np.mean(np.log(list(med.values()))))
            for q, v in med.items():
                S['L']['i0'][S['L']['nivel'] == q] *= np.clip(meta/v, .4, 4.)
            ea = reparte(_directa, [(g, i) for i, g in enumerate(G)], op.hilos, n)
        paso('directa artificial; nivel por planta', {str(q): round(v, 3) for q, v in med.items()})
        capas['art'], _ = rebota(ea, False)
    else:
        capas['art'] = np.zeros((n, 3), 'f4')
    ficha = dict(luz=dict(laminas=[{} for _ in range(nl)], referencia=ref, motor='Embree', muestras=max(32, op.muestras*3), rebotes=2, lado=lado, uv=informe))
    for nombre in ('dia', 'art'):
        guarda(capas[nombre])
        for k in range(nl):
            archivo = f'luz-{nombre}-{k}.webp'
            r = ficha['luz']['laminas'][k]
            r[nombre] = archivo
            r['escala_'+nombre] = H.webp(ruta/archivo, S['E_lam'][k])
            print(archivo, np.round(np.percentile(S['E_lam'][k], [5, 25, 50, 80, 95, 100]), 4), flush=True)
        # combinar_sondas espera dirección, alto, z, x
        capas[nombre] = S['E_son'].transpose(3, 0, 1, 2, 4).reshape(-1, 3)
    ficha['sondas'] = H.combinar_sondas(ruta, cab, capas)
    paso('terminada')
    return ficha
