"""Los catorce viajeros: cuerpo, ropa, pelo y complementos, en malla densa.

Cada persona es una lista de piezas (`Malla`) con su zona de tinte, sus pesos, su
textura y un presupuesto de triángulos para el nivel cercano.
"""
import os
import numpy as np
from scipy.sparse import coo_matrix, diags
from scipy.spatial import cKDTree
from PIL import Image
import anatomia as A
from anatomia import Malla, IDX, HUESOS, RAIZ

ZONAS = ['blanco', 'piel', 'pelo', 'abrigo', 'camisa', 'pantalon', 'zapato', 'acento']
_img = {}


def imagen(ruta, modo='RGBA'):
    k = (ruta, modo)
    if k not in _img:
        _img[k] = np.asarray(Image.open(ruta).convert(modo), np.float32) / 255
    return _img[k]


def muestra(im, uv):
    """Muestreo bilineal con repetición; v hacia arriba."""
    h, w = im.shape[:2]
    x = (uv[:, 0] % 1) * w - .5
    y = (1 - uv[:, 1] % 1) * h - .5
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = (x - x0)[:, None], (y - y0)[:, None]
    g = lambda i, j: im[np.clip(j, 0, h - 1), np.clip(i, 0, w - 1)]
    return (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy


# --- operaciones de malla ----------------------------------------------------
def tri(caras):
    t, o = [], []
    for i, c in enumerate(caras):
        for k in range(1, len(c) - 1):
            t.append((c[0], c[k], c[k + 1]))
            o.append((i, k))
    return np.array(t, int).reshape(-1, 3), o


def soldar(m, eps=1e-5):
    """Vértices de cálculo soldados por posición (las mallas UV pueden venir partidas)."""
    q = np.round(m.v / eps).astype(np.int64)
    _, ix, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
    return ix, inv.ravel()


def normales(v, caras):
    t, _ = tri(caras)
    n = np.zeros_like(v)
    f = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    for k in range(3):
        np.add.at(n, t[:, k], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def vecindad(n, caras):
    e = np.array([(c[i], c[(i + 1) % len(c)]) for c in caras for i in range(len(c))])
    M = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)).tocsr()
    M = ((M + M.T) > 0).astype(float)
    return M


def borde(n, caras):
    from collections import Counter
    k = Counter()
    for c in caras:
        for i in range(len(c)):
            k[tuple(sorted((c[i], c[(i + 1) % len(c)])))] += 1
    b = np.zeros(n, bool)
    for (a, c), q in k.items():
        if q == 1:
            b[a] = b[c] = True
    return b


def suavizar(m, it=5, k=.5, fijo_borde=True, mascara=None):
    M = vecindad(len(m.v), m.caras)
    L = diags(1 / np.maximum(np.asarray(M.sum(1)).ravel(), 1)) @ M
    p = np.full(len(m.v), k)
    if fijo_borde:
        p[borde(len(m.v), m.caras)] = 0
    if mascara is not None:
        p = p * mascara
    v = m.v.copy()
    for _ in range(it):
        v += p[:, None] * (L @ v - v)
        v -= .5 * p[:, None] * (L @ v - v) * 0
    m.v = v
    return m


def inflar(m, d, suave=3):
    n = normales(m.v, m.caras)
    M = vecindad(len(m.v), m.caras)
    L = diags(1 / np.maximum(np.asarray(M.sum(1)).ravel(), 1)) @ M
    for _ in range(suave):
        n = n + L @ n
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    m.v = m.v + n * (np.asarray(d).reshape(-1, 1) if np.ndim(d) else d)
    return m


def subdividir(m):
    """Un paso de subdivisión lineal conservando UV y pesos."""
    v, w, vt = list(m.v), list(m.pesos), list(m.vt) if m.vt is not None else None
    cac, cu, caras, uvs = {}, {}, [], []
    def med(a, b):
        k = (min(a, b), max(a, b))
        if k not in cac:
            cac[k] = len(v)
            v.append((v[a] + v[b]) / 2)
            w.append((w[a] + w[b]) / 2)
        return cac[k]
    def medu(a, b):
        k = (min(a, b), max(a, b))
        if k not in cu:
            cu[k] = len(vt)
            vt.append((vt[a] + vt[b]) / 2)
        return cu[k]
    for i, c in enumerate(m.caras):
        n = len(c)
        u = m.uvs[i] if m.uvs else None
        ce = len(v)
        v.append(np.mean([v[k] for k in c], 0))
        w.append(np.mean([w[k] for k in c], 0))
        if u:
            cue = len(vt)
            vt.append(np.mean([vt[k] for k in u], 0))
        for k in range(n):
            caras.append([c[k], med(c[k], c[(k + 1) % n]), ce, med(c[k - 1], c[k])])
            if u:
                uvs.append([u[k], medu(u[k], u[(k + 1) % n]), cue, medu(u[k - 1], u[k])])
    r = Malla(np.array(v), caras, np.array(vt) if vt is not None else None, uvs or None, np.array(w), m.zona, m.textura, m.normal, m.nombre)
    r.__dict__.update({k: x for k, x in m.__dict__.items() if k not in r.__dict__})
    return r


def brazos(m):
    return m.pesos[:, [IDX[k + L] for k in ('brazo', 'antebrazo', 'mano', 'dedos') for L in 'ID']].sum(1)


def alargar(m, yc, y1, vuelo=.12, cuelga=.85, ancho=.05):
    """Baja el faldón de una prenda desde la cintura yc hasta y1 y lo ata a los muslos."""
    s = brazos(m) < .4
    y = m.v[:, 1]
    y0 = np.percentile(y[s], .5)
    b = s & (y < yc)
    k = (yc - y1) / (yc - y0)
    c = m.v[s & (abs(y - yc) < .06)].mean(0)
    u = np.clip((yc - y[b]) / (yc - y0), 0, 1)
    f = 1 + vuelo * u ** 1.3
    m.v[b, 0] = c[0] + (m.v[b, 0] - c[0]) * f
    m.v[b, 2] = c[2] + (m.v[b, 2] - c[2]) * f * (1 + .06 * u)
    m.v[b, 1] = yc - (yc - y[b]) * k
    colgar(m, s, yc - .1, .36, cuelga, ancho)
    return m


def colgar(m, s, y0, tramo, fuerza=.85, ancho=.05):
    """Pesos de faldón: de la cadera a los muslos según se baja."""
    y, x = m.v[:, 1], m.v[:, 0]
    a = np.clip((y0 - y) / tramo, 0, 1)
    a = a * a * (3 - 2 * a) * fuerza * s
    l = np.clip(.5 + x / (2 * ancho), 0, 1)
    l = l * l * (3 - 2 * l)
    W = np.zeros_like(m.pesos)
    W[:, IDX['cadera']] = 1 - a
    W[:, IDX['musloI']] = a * l
    W[:, IDX['musloD']] = a * (1 - l)
    t = np.clip((y0 + .06 - y) / .12, 0, 1)[:, None] * s[:, None]
    m.pesos = m.pesos * (1 - t) + W * t
    return m


def tubo(camino, radios, lados=10, aplasta=1., zona='abrigo', pesos=None, tapas=True, cerrado=False, torsion=None, nombre='tubo'):
    """Tubo de sección elíptica a lo largo de una curva."""
    P = np.asarray(camino, float)
    n = len(P)
    T = np.gradient(P, axis=0)
    if cerrado:
        T = np.roll(P, -1, 0) - np.roll(P, 1, 0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    up = np.array([0, 1, 0.])
    v, vt = [], []
    R = np.asarray(radios, float)
    R = np.broadcast_to(R if R.ndim != 1 or len(R) == 2 else R[:, None], (n, 2))
    for i in range(n):
        a = np.cross(T[i], up)
        if np.linalg.norm(a) < 1e-3:
            a = np.array([1, 0, 0.])
        a /= np.linalg.norm(a)
        b = np.cross(a, T[i])
        for j in range(lados):
            t = 2 * np.pi * j / lados
            v.append(P[i] + a * np.cos(t) * R[i, 0] + b * np.sin(t) * R[i, 1] * aplasta)
    caras, uvs = [], []
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    if cerrado:
        L = np.r_[L, L[-1] + np.linalg.norm(P[0] - P[-1])]
    m = n if cerrado else n - 1
    for i in range(m + 1):
        for j in range(lados + 1):
            vt.append((L[i], j / lados * .2))
    for i in range(m):
        for j in range(lados):
            a, b = i * lados + j, i * lados + (j + 1) % lados
            c, d = ((i + 1) % n) * lados + (j + 1) % lados, ((i + 1) % n) * lados + j
            caras.append([a, d, c, b])
            u = i * (lados + 1) + j
            uvs.append([u, u + lados + 1, u + lados + 2, u + 1])
    if tapas and not cerrado:
        caras.append([j for j in range(lados)])
        uvs.append([j for j in range(lados)])
        k = (n - 1) * lados
        caras.append([k + j for j in reversed(range(lados))])
        uvs.append([(n - 1) * (lados + 1) + j for j in reversed(range(lados))])
    r = Malla(np.array(v), caras, np.array(vt), uvs, None, zona, None, None, nombre)
    # Orientación hacia fuera.
    q = normales(r.v, r.caras)
    if ((r.v - P.repeat(lados, 0)) * q).sum() < 0:
        r.caras = [c[::-1] for c in r.caras]
        r.uvs = [c[::-1] for c in r.uvs]
    W = np.zeros((len(r.v), len(HUESOS)))
    if isinstance(pesos, str):
        W[:, IDX[pesos]] = 1
    elif pesos is not None:
        W = pesos(r.v)
    r.pesos = W
    return r


def unir(ms, zona=None):
    v, c, vt, u, w = [], [], [], [], []
    nv = nt = 0
    for m in ms:
        v.append(m.v)
        w.append(m.pesos)
        c += [[k + nv for k in q] for q in m.caras]
        if m.uvs:
            vt.append(m.vt)
            u += [[k + nt for k in q] for q in m.uvs]
            nt += len(m.vt)
        nv += len(m.v)
    r = Malla(np.concatenate(v), c, np.concatenate(vt) if vt else None, u or None, np.concatenate(w), zona or ms[0].zona,
              ms[0].textura, ms[0].normal, ms[0].nombre)
    return r


def volumen(puntos, radio, celda=.004, suave=1.2, cascara=None, dentro=None):
    """Malla cerrada alrededor de una nube de puntos (para pelos hechos con láminas)."""
    from scipy.ndimage import distance_transform_edt, gaussian_filter
    from skimage.measure import marching_cubes, label
    lo = puntos.min(0) - radio * 3
    n = np.ceil((puntos.max(0) + radio * 3 - lo) / celda).astype(int) + 1
    G = np.ones(n, bool)
    i = np.round((puntos - lo) / celda).astype(int)
    G[tuple(i.T)] = False
    d = distance_transform_edt(G) * celda - radio
    if dentro is not None:
        X = np.stack(np.meshgrid(*[lo[k] + np.arange(n[k]) * celda for k in range(3)], indexing='ij'), -1)
        d = np.minimum(d, dentro(X.reshape(-1, 3)).reshape(n))
    d = gaussian_filter(d, suave)
    v, t, _, _ = marching_cubes(d, 0)
    v = v * celda + lo
    # Solo la superficie exterior.
    ok = label(d > 0, connectivity=1)
    fuera = ok[0, 0, 0]
    j = np.clip(np.round((v - lo) / celda).astype(int), 0, n - 1)
    from scipy.ndimage import maximum_filter
    ext = maximum_filter((ok == fuera).astype(np.uint8), 3)[tuple(j.T)] > 0
    t = t[ext[t].all(1)]
    us = np.unique(t)
    mp = np.full(len(v), -1)
    mp[us] = np.arange(len(us))
    v, t = v[us], mp[t]
    n_ = normales(v, t)
    # marching_cubes puede dar la vuelta: comprobar con el volumen con signo.
    if np.einsum('ij,ij->i', v[t[:, 0]], np.cross(v[t[:, 1]], v[t[:, 2]])).sum() < 0:
        t = t[:, ::-1]
    return v, t


def puntos_en(m, paso=.003, umbral=.5):
    """Puntos repartidos por la superficie visible de una malla con transparencia."""
    t, o = tri(m.caras)
    a, b, c = m.v[t[:, 0]], m.v[t[:, 1]], m.v[t[:, 2]]
    ar = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2
    k = np.maximum(1, np.ceil(ar / paso ** 2 * 2)).astype(int)
    i = np.repeat(np.arange(len(t)), k)
    rg = np.random.default_rng(1)
    r = rg.random((len(i), 2))
    s = np.sqrt(r[:, 0])
    w = np.stack([1 - s, s * (1 - r[:, 1]), s * r[:, 1]], 1)
    P = np.einsum('ij,ijk->ik', w, np.stack([a[i], b[i], c[i]], 1))
    if m.textura and m.uvs:
        tu = np.array([[m.uvs[f][0], m.uvs[f][q], m.uvs[f][q + 1]] for f, q in o])
        U = np.einsum('ij,ijk->ik', w, m.vt[tu[i]])
        P = P[muestra(imagen(m.textura), U)[:, 3] > umbral]
    return P


# --- la persona ----------------------------------------------------------------
class Persona:
    def __init__(s, nombre, forma, piel, pelo, cejas='001', separa=13, tacon=0, ojos=(.28, .17, .10)):
        s.nombre, s.ojos = nombre, ojos
        alto = forma.pop('alto')
        lo, hi = 0., 1.
        for _ in range(9):   # estatura exacta por bisección
            s.V = A.morfo(**forma, altura=(lo + hi) / 2)
            h = np.ptp(s.V[:13380, 1]) / 10
            lo, hi = ((lo + hi) / 2, hi) if h < alto else (lo, (lo + hi) / 2)
        s.W = A.pesos_base()
        s.P, s.fin = A.juntas(s.V)
        s.R = A.reposo(s.P, s.fin, separa)
        s.G, s.t = A.matrices(s.P, s.R)
        s.piezas, s.borrar = [], set()
        s.piel_tex = f'{RAIZ}/skins/{piel}.png'
        s.pelo_n, s.cejas_n = pelo, cejas
        s.y0 = None
        b = A.base()
        s.cuerpo = Malla(s.a_metros(s.V, s.W), b['caras'], b['vt'], b['uvs'], s.W, 'piel', s.piel_tex, None, 'cuerpo')

    def a_metros(s, v, w):
        q = A.deformar(v, w, s.G, s.t)
        if s.y0 is None:
            s.y0 = A.deformar(s.V, s.W, s.G, s.t)[:13380, 1].min()
        return (q - [0, s.y0, 0]) / 10

    def junta(s, n):
        i = IDX[n]
        return (s.G[i] @ s.P[i] + s.t[i] - [0, s.y0, 0]) / 10

    def suelo(s, h):
        s.y0 -= h * 10

    def prenda(s, carpeta, zona, caras=None, variante=None, oculta=True):
        """`caras` filtra por UV medio y color: función (uv, rgba) -> bool."""
        m = A.ajustar(carpeta, s.V, s.W, zona, variante)
        m.v = s.a_metros(m.v, m.pesos)
        if oculta is True:
            s.borrar |= set(m.borrar.tolist())
        elif oculta == 'arriba':   # chaqueta sin pantalón: las piernas quedan a la vista
            d = s.W.argmax(1)
            s.borrar |= {k for k in m.borrar.tolist() if HUESOS[d[k]].rstrip('ID') not in ('muslo', 'pierna', 'pie', 'punta')}
        if caras is not None:
            uv = np.array([m.vt[c].mean(0) for c in m.uvs])
            col = muestra(imagen(m.textura), uv)
            bo = m.borrar
            m = m.filtrar(caras(uv, col))
            m.borrar = bo
        return m

    def poner(s, m, tris, uv=1., zona=None, pintar=None, dureza=None, **k):
        if zona:
            m.zona = zona
        m.tris, m.k_uv, m.pintar = tris, uv, pintar
        for a, b in k.items():
            setattr(m, a, b)
        s.piezas.append(m)
        return m

    def piel(s, cabeza=640, manos=150, brazos_=0, piernas=0, piernas_zona=None, pies=False, sobre=()):
        b = A.base()
        g = b['grupos'] == 'body'
        idx = np.array([c[0] for c in b['caras']])
        vis = np.array([not all(k in s.borrar for k in c) for c in b['caras']]) & g
        # Quita dientes, lengua y el interior de la boca: no se ven y gastan triángulos.
        parte = s.W.argmax(1)[idx]
        cab = np.isin(parte, [IDX['cabeza'], IDX['cuello'], IDX['pecho'], IDX['clavI'], IDX['clavD']])
        man = np.isin(parte, [IDX[k + L] for k in ('mano', 'dedos') for L in 'ID'])
        bra = np.isin(parte, [IDX[k + L] for k in ('brazo', 'antebrazo') for L in 'ID'])
        pie = np.isin(parte, [IDX[k + L] for k in ('pie', 'punta') for L in 'ID'])
        pier = np.isin(parte, [IDX[k + L] for k in ('muslo', 'pierna') for L in 'ID'])
        if not brazos_:
            man = man | bra
            bra = bra & False
        c = s.cuerpo.filtrar(vis & cab)
        s.poner(c, cabeza, 2.3, dureza=0)
        c.nombre = 'cabeza'
        m = s.cuerpo.filtrar(vis & man)
        m.nombre = 'manos'
        s.poner(m, manos * 2, 1.15)
        if brazos_:
            m = s.cuerpo.filtrar(vis & bra)
            m.nombre = 'brazos'
            s.poner(m, brazos_, 1)
        if piernas:
            alt_ = s.cuerpo.v[:, 1][np.array([c[0] for c in b['caras']])]
            m = s.cuerpo.filtrar(vis & pier & (alt_ < s.bajo + .07))
            m.nombre = 'piernas'
            s.poner(m, piernas, .8, zona=piernas_zona)
        if pies:
            m = s.cuerpo.filtrar(vis & pie)
            m.nombre = 'pies'
            s.poner(m, 120, .8)
        for L in 'lr':
            o = s.cuerpo.filtrar(b['grupos'] == f'helper-{L}-eye')
            o.nombre = 'ojo' + L
            o.centro = o.v.mean(0)
            o.v = o.centro + (o.v - o.centro) * 1.0
            frente = o.v[:, 2].max()
            o = o.filtrar(np.array([o.v[c][:, 2].mean() > o.centro[2] + .002 for c in o.caras]))
            o.centro = s.cuerpo.v[np.unique([k for c in np.array(b['caras'], dtype=object)[b['grupos'] == f'helper-{L}-eye'] for k in c])].mean(0)
            o.nombre = 'ojo' + L
            s.poner(o, 22, 2.6, zona='blanco')
        return c

    def pelo(s, tris=330, radio=.0045, celda=.004, recorta=None, extra=None, flequillo=.030):
        m = A.ajustar(f'hair/{s.pelo_n}', s.V, s.W, 'pelo')
        m.v = s.a_metros(m.v, m.pesos)
        if recorta:
            m = recorta(m)
        P = puntos_en(m, .0032, .45)
        # La cara queda despejada: nada de pelo por delante de los ojos.
        o = s.junta('cabeza')
        ojos = s.V[A.base()['juntas']['eye.L____head']].mean(0, keepdims=True)
        ojos = s.a_metros(ojos, np.eye(len(HUESOS))[[IDX['cabeza']]])[0]
        s.ojo = ojos
        cara = (abs(P[:, 0]) < .062 - np.clip(ojos[1] - P[:, 1], 0, .05) * .1) & (P[:, 2] > ojos[2] - .028) & (P[:, 1] < ojos[1] + flequillo) & (P[:, 1] > ojos[1] - .16)
        P = P[~cara]
        cab = s.cuerpo.v[:13380][(s.W[:13380, IDX['cabeza']] > .6)]
        c = s.junta('cabeza')
        if extra is not None:
            P = np.concatenate([P, extra(c)])
        # Relleno del cráneo para que no quede hueco entre las láminas y la cabeza.
        v, t = volumen(P, radio, celda)
        o = Malla(v, t.tolist(), None, None, None, 'pelo', None, None, 'pelo')
        k = cKDTree(m.v)
        d, i = k.query(v, k=4)
        w = 1 / (d + 1e-4)
        o.pesos = (m.pesos[i] * w[..., None]).sum(1) / w.sum(1)[:, None]
        # Melena: la caída sigue a la cabeza arriba y al pecho abajo.
        o.fuente = m
        s.poner(o, tris, .95)
        return o


def bucles(m):
    """Bordes abiertos como listas ordenadas de vértices."""
    from collections import Counter
    k, dirc = Counter(), {}
    for c in m.caras:
        for i in range(len(c)):
            a, b = c[i], c[(i + 1) % len(c)]
            k[tuple(sorted((a, b)))] += 1
            dirc[tuple(sorted((a, b)))] = (a, b)
    sig = {}
    for e, q in k.items():
        if q == 1:
            a, b = dirc[e]
            sig[a] = b
    out = []
    while sig:
        a, l = next(iter(sig)), []
        while a in sig:
            l.append(a)
            a = sig.pop(a)
        out.append(l)
    return out


def orilla(m, it=8):
    """Alisa los bordes de un corte a lo largo de la propia orilla."""
    for l in bucles(m):
        if len(l) < 6:
            continue
        l = np.array(l)
        for _ in range(it):
            m.v[l] += .5 * ((np.roll(m.v[l], 1, 0) + np.roll(m.v[l], -1, 0)) / 2 - m.v[l])
    return m


def bajo(s, m, largo, holgura=.014, pasos=4, remate=.0):
    """Prolonga el bajo de una prenda por fuera de la cadera."""
    B = [l for l in bucles(m) if len(l) > 20 and brazos(m)[l].mean() < .3]
    l = min(B, key=lambda q: m.v[q, 1].mean())
    cu = s.cuerpo.v[:13380]
    libre = brazos(s.cuerpo)[:13380] < .1
    r = np.array(l)
    base = m.v[r].copy()
    ym = base[:, 1].mean()
    v, W = [m.v], [m.pesos]
    ant, nv = r, len(m.v)
    vt = list(m.vt)
    ua = {}
    for f, u in zip(m.caras, m.uvs):
        for a, b in zip(f, u):
            ua[a] = b
    uant = [ua[k] for k in l]
    ce = base.mean(0)
    for p in range(1, pasos + 1):
        y = ym - largo * p / pasos
        q = base.copy()
        q[:, 1] = base[:, 1] + (y - base[:, 1]) * (p / pasos) ** .5 if p < pasos else y
        anillo = cu[libre & (abs(cu[:, 1] - y) < .012)]
        d = q[:, [0, 2]] - ce[[0, 2]]
        a = np.arctan2(d[:, 0], d[:, 1])
        da = anillo[:, [0, 2]] - ce[[0, 2]]
        aa, ra = np.arctan2(da[:, 0], da[:, 1]), np.hypot(*da.T)
        # Radio exterior del cuerpo en cada dirección, alisado (salta la entrepierna).
        n = 48
        R = np.zeros(n)
        np.maximum.at(R, ((aa + np.pi) / (2 * np.pi) * n).astype(int) % n, ra)
        for _ in range(4):
            R = np.where(R == 0, (np.roll(R, 1) + np.roll(R, -1)) / 2, R)
        for _ in range(3):
            R = np.maximum(R, (np.roll(R, 1) + np.roll(R, -1)) / 2)
        R = (np.roll(R, 1) + np.roll(R, -1) + 2 * R) / 4
        t = (a + np.pi) / (2 * np.pi) * n - .5
        i = np.floor(t).astype(int)
        rr = R[i % n] * (1 - t + i) + R[(i + 1) % n] * (t - i) + holgura
        r0 = np.hypot(*(base[:, [0, 2]] - ce[[0, 2]]).T)
        k = p / pasos
        rad = np.maximum(r0 * (1 - k) + rr * k, rr) if remate == 0 else np.maximum(r0 * (1 - k) + rr * k, rr) - remate * (p == pasos)
        q[:, 0], q[:, 2] = ce[0] + np.sin(a) * rad, ce[2] + np.cos(a) * rad
        nu = np.arange(nv, nv + len(l))
        v.append(q)
        w = np.zeros((len(l), len(HUESOS)))
        w[:, IDX['cadera']] = 1
        kk = min(1, 1.3 * k)
        W.append(m.pesos[r] * (1 - kk) + w * kk)
        un = np.arange(len(vt), len(vt) + len(l))
        vt += [vt[c] + np.array([0, -largo / pasos * .45]) for c in uant]
        for j in range(len(l)):
            jj = (j + 1) % len(l)
            m.caras.append([int(ant[jj]), int(ant[j]), int(nu[j]), int(nu[jj])])
            m.uvs.append([int(uant[jj]), int(uant[j]), int(un[j]), int(un[jj])])
        ant, uant, nv = nu, list(un), nv + len(l)
    m.v, m.pesos, m.vt = np.concatenate(v), np.concatenate(W), np.array(vt)
    return m


# --- piezas de ropa ---------------------------------------------------------------
es_blanco = lambda uv, c: c[:, :3].mean(1) > .5
def es_corbata(uv, c):
    return (uv[:, 0] > .35) & (uv[:, 0] < .425) & (uv[:, 1] > .80) & (uv[:, 1] < .925) & (c[:, 2] > c[:, 0] * 1.03) & (c[:, :3].mean(1) > .2)


def traje(s, chaqueta=760, pantalon=430, corbata=True):
    C = 'clothes/male_elegantsuit01'
    pant = lambda uv, c: (uv[:, 1] < .525) & (uv[:, 0] < .745)
    p = None
    if pantalon:
        p = s.poner(s.prenda(C, 'pantalon', pant), pantalon, .62)
        p.nombre = 'pantalon'
    oc = True if pantalon else 'arriba'
    ch = s.prenda(C, 'abrigo', lambda uv, c: ~pant(uv, c) & ~es_blanco(uv, c) & ~es_corbata(uv, c), oculta=oc)
    ch.nombre = 'chaqueta'
    s.poner(ch, chaqueta, 1)
    ca = s.prenda(C, 'camisa', lambda uv, c: ~pant(uv, c) & (es_blanco(uv, c) & ~es_corbata(uv, c) | es_corbata(uv, c) & (not corbata)), oculta=oc)
    ca.nombre = 'camisa'
    s.poner(ca, 90, .9)
    co = None
    if corbata:
        co = s.prenda(C, 'acento', lambda uv, c: ~pant(uv, c) & es_corbata(uv, c))
        co.nombre = 'corbata'
        s.poner(co, 30, .9)
    return ch, ca, co, p


def camisa(s, tris=640, zona='camisa', oculta=True):
    m = s.prenda('clothes/male_casualsuit01', zona, lambda uv, c: ~((uv[:, 0] > .355) & (uv[:, 0] < .705)), oculta=oculta)
    m.nombre = 'camisa'
    return s.poner(m, tris, 1)


def vaqueros(s, tris=430, cual='01'):
    if cual == '01':
        m = s.prenda('clothes/male_casualsuit01', 'pantalon', lambda uv, c: (uv[:, 0] > .355) & (uv[:, 0] < .705))
    elif cual == 'pitillo':
        m = s.prenda('clothes/female_casualsuit01', 'pantalon', lambda uv, c: uv[:, 1] < .57)
    m.nombre = 'pantalon'
    return s.poner(m, tris, .62)


def zapatos(s, cual, tris=230, calcetin=False):
    # Los calcetines de las prendas originales asoman por el pantalón: fuera salvo con falda.
    media = {'shoes01': lambda uv: (uv[:, 0] > .83) & (uv[:, 1] > .74), 'shoes04': lambda uv: (uv[:, 0] > .83) & (uv[:, 1] > .74),
             'shoes03': lambda uv: uv[:, 1] > .805}.get(cual, lambda uv: (uv[:, 0] > .78) & (uv[:, 1] < .14))
    m = s.prenda(f'clothes/{cual}', 'zapato', lambda uv, c: ~media(uv) | calcetin)
    m.nombre = 'zapatos'
    s.poner(m, tris, .8)
    return m


def cuello_curva(s, r=.075, alto=.02, desde=-130, hasta=130, n=17, incl=.35, dz=0., cae=0.):
    """Arco alrededor del cuello; 0° es la nuca."""
    c = s.junta('cuello') + np.array([0, alto, dz])
    a = np.radians(np.linspace(desde, hasta, n))
    k = np.cos(a)
    return np.stack([c[0] + np.sin(a) * r, c[1] + k * incl * r - (1 - k) * cae, c[2] - np.cos(a) * r * .95], 1)


def capucha(s, zona='abrigo', tris=120, k=1.):
    n = 21
    P = cuello_curva(s, .085 * k, .012 * k, -150, 150, n, .30, -.018 * k, .018 * k)
    a = np.cos(np.radians(np.linspace(-150, 150, n)))
    f = np.clip((a + .87) / 1.87, 0, 1)
    R = np.stack([.013 + .042 * f ** 1.6, .017 + .042 * f ** 1.4], 1) * k
    P[:, 1] -= .035 * k * f ** 2
    P[:, 2] -= .030 * k * f ** 2
    m = tubo(P, R, 12, 1, zona, 'pecho', nombre='capucha')
    return s.poner(m, tris, .8)


def bufanda(s, zona='acento', tris=150, k=1., grosor=.030):
    n = 28
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    c = s.junta('cuello')
    r = .072 * k
    P = np.stack([c[0] + np.sin(a) * r * 1.03, c[1] + .024 * k + .020 * k * np.cos(a) + .005 * np.sin(3 * a), c[2] + .008 - np.cos(a) * r * 1.02], 1)
    R = np.stack([grosor * .62 * (1 + .12 * np.sin(5 * a)), grosor * (1 + .16 * np.sin(3 * a + 1))], 1) * k
    m = tubo(P, R, 10, 1, zona, 'cuello', cerrado=True, nombre='bufanda')
    m.pesos[:] = 0
    m.pesos[:, IDX['cuello']] = .5
    m.pesos[:, IDX['pecho']] = .5
    return s.poner(m, tris, .8)


def lisa(s, m, it, d):
    suavizar(m, it, .6)
    inflar(m, d)
    return m


def falda(s, hasta, tris=260, vuelo=.05):
    m = s.prenda('clothes/female_elegantsuit01', 'pantalon', lambda uv, c: (uv[:, 1] > .455) & (uv[:, 0] < .80) & (abs(c[:, 0] - c[:, 1]) < .05))
    m.nombre = 'falda'
    y = m.v[:, 1]
    s.bajo = hasta
    yc = np.percentile(y, 90)
    y0 = y.min()
    u = np.clip((yc - y) / (yc - y0), 0, 1)
    k = (yc - hasta) / (yc - y0)
    ce = m.v.mean(0)
    m.v[:, 1] = np.where(y < yc, yc - (yc - y) * k, y)
    for i in (0, 2):
        m.v[:, i] = ce[i] + (m.v[:, i] - ce[i]) * (1 + vuelo * u)
    colgar(m, np.ones(len(y), bool), yc - .1, .30, .9, .13)
    return s.poner(m, tris, .7)


def mayor_pieza(m):
    from scipy.sparse.csgraph import connected_components
    _, e = connected_components(vecindad(len(m.v), m.caras))
    g = np.bincount(e).argmax()
    b = m.borrar
    m = m.filtrar(np.array([e[c[0]] == g for c in m.caras]))
    m.borrar = b
    return m


def sisas(s, m, k):
    """Corta mangas y escote de una camiseta con bordes limpios."""
    m = subdividir(subdividir(m))
    cu = s.junta('cuello')
    f = []
    ce = np.array([m.v[c].mean(0) for c in m.caras])
    ok = np.ones(len(ce), bool)
    for L, sg in (('I', 1), ('D', -1)):
        h = s.junta('brazo' + L)
        d = (ce - h)
        ok &= ~((d[:, 0] * sg > -.012 + .10 * np.clip(-d[:, 1] - .05, 0, 1)) & (d[:, 1] > -.17))
    esc = np.hypot((ce[:, 0] - cu[0]) / 1.05, (ce[:, 2] - cu[2] - .02) / 1.25)
    ok &= ~((esc < .088) & (ce[:, 1] > cu[1] - .14))
    m = m.filtrar(ok)
    # Solo la pieza grande.
    M = vecindad(len(m.v), m.caras)
    from scipy.sparse.csgraph import connected_components
    _, e = connected_components(M)
    g = np.bincount(e).argmax()
    m = m.filtrar(np.array([e[c[0]] == g for c in m.caras]))
    orilla(m, 14)
    suavizar(m, 12, .6)
    return m


def chaleco(s, tris=300, d=.022):
    """Chaleco reflectante: colores absolutos, los pinta `pintar.py`."""
    m = s.prenda('clothes/male_casualsuit04', 'blanco', lambda uv, c: uv[:, 1] > .6, oculta=False)
    m = sisas(s, m, .5)
    inflar(m, d)
    m.textura = m.normal = None
    m.nombre = 'chaleco'
    return s.poner(m, tris, .9)


def gorra(s, tris=90):
    pass


def acolchar(m, s, amp=.011, paso=.075):
    """Cámaras de plumas: anillos en el tronco y en las mangas."""
    b = brazos(m)
    y = m.v[:, 1]
    d = np.zeros(len(y))
    for L in 'ID':
        lado = m.v[:, 0] > 0 if L == 'I' else m.v[:, 0] <= 0
        h, c, w = s.junta('brazo' + L), s.junta('antebrazo' + L), s.junta('mano' + L)
        l1 = np.linalg.norm(c - h)
        e1, e2 = (c - h) / l1, (w - c) / np.linalg.norm(w - c)
        q = (m.v - h) @ e1
        q = np.where(q > l1, l1 + (m.v - c) @ e2, q)
        d = np.where(lado & (b > .5), q, d)
    d = np.where(b > .5, d, y)
    f = abs(np.sin(np.pi * d / paso)) ** .55
    inflar(m, amp * f - amp * .3, 2)
    m.acolchado = paso
    return m


# --- reparto ----------------------------------------------------------------------
def joven():
    s = Persona('joven', dict(sexo=1, edad=22, musculo=.55, peso=.42, alto=1.76), 'young_lightskinned_male_diffuse2', 'short02', '001')
    zapatos(s, 'shoes02')
    vaqueros(s, 420)
    m = camisa(s, 640, 'abrigo')
    lisa(s, m, 9, .013)
    m.textura, m.nombre = None, 'sudadera'
    bajo(s, m, .10, .016, remate=.006)
    capucha(s, 'abrigo', 130)
    s.piel(640)
    s.pelo(330)
    return s


def ejecutivo():
    s = Persona('ejecutivo', dict(sexo=1, edad=41, musculo=.55, peso=.52, alto=1.78), 'middleage_lightskinned_male_diffuse', 'short04', '006')
    zapatos(s, 'shoes04')
    traje(s)
    s.piel(640)
    s.pelo(300)
    return s


def abrigo():
    s = Persona('abrigo', dict(sexo=1, edad=57, musculo=.5, peso=.62, alto=1.74), 'old_lightskinned_male_diffuse', 'short01', '009')
    zapatos(s, 'shoes01')
    ch, ca, co, p = traje(s, 860, 330, False)
    inflar(ch, .014)
    yc = s.junta('lumbar')[1] + .03
    alargar(ch, yc, s.junta('piernaI')[1] + .06, .16)
    inflar(p, -.004)
    bufanda(s)
    s.piel(620)
    s.pelo(280)
    return s


def cazadora():
    s = Persona('cazadora', dict(sexo=1, edad=48, musculo=.55, peso=.80, alto=1.75), 'middleage_lightskinned_male_diffuse', 'short02', '012')
    zapatos(s, 'shoes02')
    C = 'clothes/male_casualsuit05'
    pant = lambda uv, c: (uv[:, 1] < .445) & (uv[:, 0] < .595)
    raya = lambda uv, c: (uv[:, 0] > .57) & (uv[:, 0] < .7) & (uv[:, 1] > .69) | (uv[:, 0] > .83) & (uv[:, 1] > .44) & (uv[:, 1] < .76) | \
        (uv[:, 0] < .155) & (uv[:, 1] > .83) | (uv[:, 0] < .21) & (uv[:, 1] > .77) & (uv[:, 1] < .825) | (uv[:, 0] > .6) & (uv[:, 0] < .81) & (uv[:, 1] > .36) & (uv[:, 1] < .45)
    p = s.poner(s.prenda(C, 'pantalon', pant), 400, .62)
    p.nombre = 'pantalon'
    c = s.poner(s.prenda(C, 'camisa', lambda uv, k: raya(uv, k) & ~pant(uv, k)), 150, .8)
    c.nombre = 'camisa'
    j = s.poner(s.prenda(C, 'abrigo', lambda uv, k: ~raya(uv, k) & ~pant(uv, k)), 760, 1)
    j.nombre = 'cazadora'
    s.piel(620)
    s.pelo(300)
    return s


def camisero():
    s = Persona('camisero', dict(sexo=1, edad=33, musculo=.62, peso=.46, alto=1.83, raza=(.12, .88, 0)), 'young_darkskinned_male_diffuse', 'short01', '003', ojos=(.16, .09, .05))
    zapatos(s, 'shoes04')
    vaqueros(s, 420)
    camisa(s, 720)
    s.piel(660)
    s.pelo(230, .004)
    return s


def plumas():
    s = Persona('plumas', dict(sexo=0, edad=24, musculo=.5, peso=.42, alto=1.67), 'young_lightskinned_female_diffuse3', 'long01', '003')
    zapatos(s, 'shoes02')
    vaqueros(s, 400, 'pitillo')
    m = camisa(s, 800, 'abrigo')
    bajo(s, m, .10, .010)
    m = s.piezas[-1] = _sub(m)
    lisa(s, m, 22, .020)
    acolchar(m, s)
    m.textura = m.normal = None
    m.nombre = 'plumas'
    P = cuello_curva(s, .067, .022, -180, 160, 18, .12, .010)
    s.poner(tubo(P, np.array([.014, .034]), 8, 1, 'abrigo', 'pecho', cerrado=True, nombre='cuello'), 90, .7)
    s.piel(620)
    s.pelo(360, .007)
    return s


def _sub(m):
    r = subdividir(m)
    r.tris, r.k_uv, r.pintar = m.tris, m.k_uv, m.pintar
    return r


def falda_():
    s = Persona('falda', dict(sexo=0, edad=37, musculo=.5, peso=.46, alto=1.66), 'young_lightskinned_female_diffuse', 'bob01', '006', ojos=(.25, .28, .18))
    zapatos(s, 'shoes03', calcetin=True)
    falda(s, s.junta('piernaI')[1] + .015, 240)
    ch, ca, co, p = traje(s, 760, 0, False)
    inflar(ch, .004)
    s.piel(620, piernas=230, piernas_zona='acento')
    s.pelo(340, .006)
    return s


def gabardina():
    s = Persona('gabardina', dict(sexo=0, edad=48, musculo=.5, peso=.55, alto=1.63), 'middleage_lightskinned_female_diffuse', 'bob02', '001', ojos=(.2, .26, .33))
    zapatos(s, 'shoes03')
    ch, ca, co, p = traje(s, 820, 330, False)
    inflar(ch, .010)
    yc = s.junta('lumbar')[1] + .05
    alargar(ch, yc, s.junta('piernaI')[1] + .02, .20)
    # Cinturón ceñido.
    b = brazos(ch) < .3
    k = np.exp(-((ch.v[:, 1] - yc) / .05) ** 2) * b
    ce = ch.v[b & (abs(ch.v[:, 1] - yc) < .05)].mean(0)
    for i in (0, 2):
        ch.v[:, i] = ce[i] + (ch.v[:, i] - ce[i]) * (1 - .07 * k)
    ch.nombre = 'gabardina'
    ch.yc = yc
    bufanda(s, 'acento', 150, .95, .026)
    s.piel(620)
    s.pelo(330, .006)
    return s


def mayor():
    s = Persona('mayor', dict(sexo=0, edad=79, musculo=.38, peso=.62, alto=1.55), 'old_lightskinned_female_diffuse', 'short03', '009')
    zapatos(s, 'shoes04', calcetin=True)
    falda(s, s.junta('piernaI')[1] - .13, 260, .16)
    m = camisa(s, 700, 'abrigo', 'arriba')
    lisa(s, m, 5, .012)
    bajo(s, m, .15, .020)
    m.nombre, m.textura = 'punto', None
    s.piel(660, piernas=170, piernas_zona='acento')
    s.pelo(320, .010)
    return s


def jubilado():
    s = Persona('jubilado', dict(sexo=1, edad=74, musculo=.42, peso=.66, alto=1.68), 'old_lightskinned_male_diffuse', 'short04', '012')
    zapatos(s, 'shoes01')
    p = s.poner(s.prenda('clothes/male_elegantsuit01', 'pantalon', lambda uv, c: (uv[:, 1] < .525) & (uv[:, 0] < .745)), 420, .62)
    p.nombre = 'pantalon'
    C = s.prenda('clothes/male_casualsuit03', 'camisa', lambda uv, c: ~((uv[:, 0] > .055) & (uv[:, 0] < .825) & (uv[:, 1] > .40) & (c[:, 2] > c[:, 0] * 1.02)))
    C = mayor_pieza(C)
    C.nombre = 'camisa'
    s.poner(C, 420, .9)
    m = s.prenda('clothes/male_casualsuit04', 'abrigo', lambda uv, c: uv[:, 1] > .6, oculta=False)
    m = sisas(s, m, .62)
    inflar(m, .013)
    m.nombre, m.textura, m.normal = 'chaleco_punto', None, None
    s.poner(m, 300, .9)
    s.piel(660)
    # Boina de lana.
    s.pelo(180, .004)
    c = s.junta('cabeza')
    top = s.fin['coronilla']
    y = s.cuerpo.v[:13380][s.W[:13380, IDX['cabeza']] > .7][:, 1].max()
    z = s.cuerpo.v[:13380][s.W[:13380, IDX['cabeza']] > .7]
    zc, xw = (z[:, 2].max() + z[:, 2].min()) / 2, (z[:, 0].max() - z[:, 0].min()) / 2
    n, r = 20, []
    perfil = [(1.03, -.066), (1.06, -.054), (1.20, -.040), (1.25, -.024), (1.16, -.006), (.80, .008), (.35, .014), (.02, .015)]
    v, caras, vt, uvs = [], [], [], []
    for i, (q, h) in enumerate(perfil):
        for j in range(n):
            t = 2 * np.pi * j / n
            v.append([np.sin(t) * (xw - .006) * q, y + h - .004 + .010 * np.cos(t) - .012 * np.cos(t) * (i > 2), zc - .008 + np.cos(t) * .098 * q + (-.010 if i > 1 else 0)])
            vt.append((np.sin(t) * q * .1, np.cos(t) * q * .1 + (i < 2) * .3))
    for i in range(len(perfil) - 1):
        for j in range(n):
            q = [i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j]
            caras.append(q)
            uvs.append(list(q))
    B = Malla(np.array(v), caras, np.array(vt), uvs, None, 'acento', None, None, 'boina')
    W = np.zeros((len(v), len(HUESOS)))
    W[:, IDX['cabeza']] = 1
    B.pesos = W
    s.poner(B, 130, .8)
    return s


def nino():
    s = Persona('nino', dict(sexo=.75, edad=9, musculo=.5, peso=.45, alto=1.3), 'young_lightskinned_male_diffuse', 'short03', '003', separa=15)
    zapatos(s, 'shoes02', 210)
    vaqueros(s, 380)
    m = camisa(s, 620, 'abrigo')
    lisa(s, m, 9, .010)
    m.textura, m.nombre = None, 'sudadera'
    bajo(s, m, .07, .013, remate=.005)
    capucha(s, 'abrigo', 120, .82)
    s.piel(640, 130)
    s.pelo(330, .006)
    return s


def madre():
    s = Persona('madre', dict(sexo=0, edad=53, musculo=.45, peso=.76, alto=1.6, raza=(.85, 0, .15)), 'middleage_lightskinned_female_diffuse', 'bob01', '012')
    zapatos(s, 'shoes04')
    vaqueros(s, 410)
    m = camisa(s, 740, 'abrigo')
    lisa(s, m, 4, .009)
    bajo(s, m, .12, .016)
    m.nombre, m.textura = 'punto', None
    bufanda(s, 'acento', 140, .9, .024)
    s.piel(640)
    s.pelo(330, .006)
    return s


def azafata():
    s = Persona('azafata', dict(sexo=0, edad=31, musculo=.52, peso=.45, alto=1.69), 'young_lightskinned_female_diffuse', 'ponytail01', '001')
    zapatos(s, 'shoes03')
    ch, ca, co, p = traje(s, 780, 400, False)
    inflar(ch, .003)
    ch.nombre = 'uniforme'
    # Pañuelo al cuello.
    n = 22
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    c = s.junta('cuello')
    P = np.stack([np.sin(a) * .060, c[1] + .010 + .016 * np.cos(a), c[2] + .012 - np.cos(a) * .062], 1)
    s.poner(tubo(P, np.stack([np.full(n, .009), .018 + .004 * np.sin(3 * a)], 1), 8, 1, 'acento', 'cuello', cerrado=True, nombre='panuelo'), 90, .8)
    f = P[n // 2]
    for q in (-1, 1):
        L = np.array([f + [0, .002, .008], f + [q * .018, -.022, .018], f + [q * .030, -.058, .020]])
        s.poner(tubo(L, np.array([[.006, .009], [.005, .017], [.003, .012]]), 6, 1, 'acento', 'pecho', nombre='panuelo'), 26, .7)
    s.piel(620)
    s.pelo(330, .006)
    return s


def vigilante():
    s = Persona('vigilante', dict(sexo=1, edad=36, musculo=.72, peso=.6, alto=1.81), 'young_lightskinned_male_diffuse2', 'short01', '006')
    zapatos(s, 'shoes04')
    p = s.poner(s.prenda('clothes/male_elegantsuit01', 'pantalon', lambda uv, c: (uv[:, 1] < .525) & (uv[:, 0] < .745)), 400, .62)
    p.nombre = 'pantalon'
    camisa(s, 620, 'camisa')
    chaleco(s, 330, .015)
    s.piezas[-1].tipo = 'seguridad'
    cinturon(s)
    s.piel(630)
    s.pelo(230, .004)
    return s


def cinturon(s):
    y = s.junta('cadera')[1] + .055
    v = s.cuerpo.v[:13380]
    k = v[(abs(v[:, 1] - y) < .02) & (brazos(s.cuerpo)[:13380] < .1)]
    c, n = (k.max(0) + k.min(0)) / 2, 20
    r = (k.max(0) - k.min(0)) / 2 + .030
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    P = np.stack([c[0] + np.sin(a) * r[0], np.full(n, y), c[2] - np.cos(a) * r[2]], 1)
    s.poner(tubo(P, np.array([.005, .021]), 6, 1, 'zapato', 'cadera', cerrado=True, nombre='cinturon'), 100, .5)
    from numpy import array
    for ang, w, h, d in ((-95, .032, .075, .02), (80, .035, .05, .022), (120, .02, .11, .02)):
        t = np.radians(180 - ang)
        q = array([c[0] + np.sin(t) * (r[0] + .016), y - h * .35, c[2] - np.cos(t) * (r[2] + .016)])
        s.poner(caja(q, (w * 1.6, h, d * 1.6), -t, 'zapato', 'cadera'), 12, .4)


def caja(c, tam, yaw, zona, hueso):
    v = np.array([[x, y, z] for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)]) * tam
    q = A.giro([0, 1, 0], yaw)
    f = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]
    v = v @ q.T + c
    vt = np.array([(0, 0), (.05, 0), (.05, .05), (0, .05)])
    W = np.zeros((8, len(HUESOS)))
    W[:, IDX[hueso]] = 1
    return Malla(v, f, vt, [[0, 1, 2, 3]] * 6, W, zona, None, None, 'caja')


def operario():
    s = Persona('operario', dict(sexo=1, edad=44, musculo=.66, peso=.66, alto=1.77), 'middleage_lightskinned_male_diffuse', 'short04', '009')
    zapatos(s, 'shoes02')
    p = s.poner(s.prenda('clothes/male_elegantsuit01', 'pantalon', lambda uv, c: (uv[:, 1] < .525) & (uv[:, 0] < .745)), 380, .7)
    p.nombre = 'pantalon_obra'
    inflar(p, .006)
    camisa(s, 600, 'camisa')
    chaleco(s, 330, .018)
    s.piezas[-1].tipo = 'obra'
    s.piel(620)
    s.pelo(140, .003)
    # Casco.
    z = s.cuerpo.v[:13380][s.W[:13380, IDX['cabeza']] > .7]
    y, zc, xw = z[:, 1].max(), (z[:, 2].max() + z[:, 2].min()) / 2, (z[:, 0].max() - z[:, 0].min()) / 2
    n = 24
    perfil = [(1.03, -.082, 1), (1.20, -.080, 1), (1.19, -.072, 1), (1.12, -.066, 0), (1.10, -.035, 0), (1.0, .002, 0), (.78, .028, 0), (.42, .044, 0), (.02, .049, 0)]
    v, caras, vt, uvs = [], [], [], []
    for i, (q, h, ala) in enumerate(perfil):
        for j in range(n):
            t = 2 * np.pi * j / n
            vis = max(0, np.cos(t)) ** 2 * .040 if ala and i else 0
            v.append([np.sin(t) * (xw + .004) * q, y + h - (.012 if vis else 0) * np.cos(t), zc + np.cos(t) * (.106 * q + vis)])
            vt.append((np.sin(t) * q * .1, np.cos(t) * q * .1 + (i < 1) * .3))
    for i in range(len(perfil) - 1):
        for j in range(n):
            q = [i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j]
            caras.append(q)
            uvs.append(list(q))
    B = Malla(np.array(v), caras, np.array(vt), uvs, None, 'acento', None, None, 'casco')
    W = np.zeros((len(v), len(HUESOS)))
    W[:, IDX['cabeza']] = 1
    B.pesos = W
    s.poner(B, 170, .7)
    return s


REPARTO = [joven, ejecutivo, abrigo, cazadora, camisero, plumas, falda_, gabardina, mayor, jubilado, nino, madre, azafata, vigilante, operario]
