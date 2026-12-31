"""Cuerpo humano de partida para los viajeros.

Lee la malla base, las formas y las prendas de MakeHuman (CC0 desde septiembre de
2020, véase LEEME.md), aplica edad, sexo, complexión y estatura, ajusta la ropa y
baja los brazos a la postura de reposo con la que se esculpe y se anima.
Coordenadas: metros, Y arriba, la persona mira a +Z, su izquierda es +X.
"""
import json
import os
import numpy as np

RAIZ = os.environ.get('MAKEHUMAN', '/home/user/cache/makehuman')


def leer_obj(ruta):
    v, vt, caras, uvs, grupos, g = [], [], [], [], [], ''
    for l in open(ruta, encoding='utf-8', errors='replace'):
        p = l.split()
        if not p:
            continue
        if p[0] == 'v':
            v.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt':
            vt.append([float(x) for x in p[1:3]])
        elif p[0] == 'g':
            g = p[1] if len(p) > 1 else ''
        elif p[0] == 'f':
            a = [q.split('/') for q in p[1:]]
            caras.append([int(q[0]) - 1 for q in a])
            uvs.append([int(q[1]) - 1 if len(q) > 1 and q[1] else 0 for q in a])
            grupos.append(g)
    return (np.array(v), np.array(vt) if vt else np.zeros((1, 2)), caras, uvs, np.array(grupos))


class Malla:
    """Polígonos con UV por esquina y pesos por vértice. `zona` dice de qué se tiñe."""

    def __init__(s, v, caras, vt=None, uvs=None, pesos=None, zona='piel', textura=None, normal=None, nombre=''):
        s.v, s.caras, s.vt, s.uvs = np.asarray(v, float), caras, vt, uvs
        s.pesos, s.zona, s.textura, s.normal, s.nombre = pesos, zona, textura, normal, nombre

    def filtrar(s, mascara):
        """Se queda con las caras marcadas y compacta los vértices."""
        idx = np.nonzero(mascara)[0]
        caras = [s.caras[i] for i in idx]
        usados = np.unique(np.concatenate([np.array(c) for c in caras])) if caras else np.array([], int)
        mapa = np.full(len(s.v), -1)
        mapa[usados] = np.arange(len(usados))
        m = Malla(s.v[usados], [[int(mapa[k]) for k in c] for c in caras], s.vt,
                  [s.uvs[i] for i in idx] if s.uvs else None,
                  s.pesos[usados] if s.pesos is not None else None, s.zona, s.textura, s.normal, s.nombre)
        m.origen = usados
        return m


_base = None


def base():
    global _base
    if _base is None:
        v, vt, c, u, g = leer_obj(f'{RAIZ}/base/base.obj')
        w = json.load(open(f'{RAIZ}/base/default_weights.mhw'))['weights']
        esq = json.load(open(f'{RAIZ}/base/default.mhskel'))
        _base = dict(v=v, vt=vt, caras=c, uvs=u, grupos=g, pesos=w, huesos=esq['bones'], juntas=esq['joints'])
    return _base


_obj = {}


def objetivo(ruta):
    if ruta not in _obj:
        f = f'{RAIZ}/targets/{ruta}.target'
        d = np.zeros((len(base()['v']), 3), np.float32)
        if os.path.exists(f):
            for l in open(f):
                if l[0] in '#\n':
                    continue
                p = l.split()
                d[int(p[0])] = [float(x) for x in p[1:4]]
        elif not ruta.startswith(('macro/', 'height/')):
            raise FileNotFoundError(f)
        _obj[ruta] = d
    return _obj[ruta]


def morfo(sexo, edad, musculo=.5, peso=.5, altura=.5, raza=(1, 0, 0), extra=()):
    """sexo 0 mujer, 1 hombre · edad en años · musculo, peso y altura entre 0 y 1 (0,5 = media)."""
    v = base()['v'].copy()
    a = edad
    if a < 12:
        k = max(0, (a - 1) / 11)
        E = {'baby': 1 - k, 'child': k}
    elif a < 25:
        k = (a - 12) / 13
        E = {'child': 1 - k, 'young': k}
    else:
        k = min(1, (a - 25) / 65)
        E = {'young': 1 - k, 'old': k}
    tres = lambda x, n: {'min' + n: max(0, 1 - 2 * x), 'average' + n: 1 - abs(2 * x - 1), 'max' + n: max(0, 2 * x - 1)}
    M, P = tres(musculo, 'muscle'), tres(peso, 'weight')
    H = {'minheight': max(0, 1 - 2 * altura), 'maxheight': max(0, 2 * altura - 1)}
    R = dict(zip(('caucasian', 'african', 'asian'), raza))
    for g, wg in (('female', 1 - sexo), ('male', sexo)):
        for e, we in E.items():
            if wg * we < 1e-4:
                continue
            for r, wr in R.items():
                if wr > 1e-4:
                    v += wg * we * wr * objetivo(f'macro/{r}-{g}-{e}')
            for m, wm in M.items():
                for p, wp in P.items():
                    q = wg * we * wm * wp
                    if q < 1e-4:
                        continue
                    v += q * objetivo(f'macro/universal-{g}-{e}-{m}-{p}')
                    for h, wh in H.items():
                        if wh > 1e-4:
                            v += q * wh * objetivo(f'height/{g}-{e}-{m}-{p}-{h}')
    for ruta, k in extra:
        v += k * objetivo(ruta)
    return v


def leer_mhclo(carpeta, variante=None):
    nom = os.path.basename(carpeta)
    f = f'{RAIZ}/{carpeta}/{variante or nom}.mhclo'
    esc, filas, borrar, obj, en, z = {}, [], [], None, None, 50
    for l in open(f, encoding='utf-8', errors='replace'):
        p = l.split()
        if not p or p[0].startswith('#'):
            continue
        if p[0] in ('x_scale', 'y_scale', 'z_scale'):
            esc[p[0][0]] = (int(p[1]), int(p[2]), float(p[3]))
        elif p[0] == 'obj_file':
            obj = p[1]
        elif p[0] == 'z_depth':
            z = int(p[1])
        elif p[0] == 'verts':
            en = 'v'
        elif p[0] == 'delete_verts':
            en = 'b'
        elif en == 'v' and (p[0].isdigit()):
            if len(p) == 1:
                k = int(p[0])
                filas.append([k, k, k, 1, 0, 0, 0, 0, 0])
            else:
                filas.append([float(x) for x in p[:9]])
        elif en == 'b':
            t = ' '.join(p).replace(' - ', '-').split()
            for q in t:
                if '-' in q:
                    a, b = q.split('-')
                    borrar += range(int(a), int(b) + 1)
                elif q.isdigit():
                    borrar.append(int(q))
    return dict(esc=esc, filas=np.array(filas), borrar=np.array(borrar, int), obj=f'{RAIZ}/{carpeta}/{obj}', z=z)


def ajustar(carpeta, V, W, zona, variante=None, textura=None, normal=None):
    """Prenda de MakeHuman ceñida al cuerpo V (en decímetros), con los pesos del cuerpo."""
    d = leer_mhclo(carpeta, variante)
    v, vt, c, u, g = leer_obj(d['obj'])
    F = d['filas']
    T = F[:, :3].astype(int)
    B = F[:, 3:6]
    k = np.ones(3)
    for i, e in enumerate('xyz'):
        if e in d['esc']:
            a, b, r = d['esc'][e]
            k[i] = abs(V[a][i] - V[b][i]) / r
    P = (V[T] * B[:, :, None]).sum(1) + F[:, 6:9] * k
    peso = (W[T] * B[:, :, None]).sum(1)
    peso = np.clip(peso, 0, None)
    peso /= np.maximum(peso.sum(1, keepdims=True), 1e-6)
    n = os.path.basename(carpeta)
    dt = f'{RAIZ}/{carpeta}/'
    tex = textura or next((dt + x for x in sorted(os.listdir(f'{RAIZ}/{carpeta}')) if x.endswith('diffuse.png')), None)
    nor = normal or next((dt + x for x in sorted(os.listdir(f'{RAIZ}/{carpeta}')) if x.endswith('normal.png')), None)
    m = Malla(P, c, vt, u, peso, zona, tex, nor, n)
    m.borrar = d['borrar']
    m.grupos = g
    return m


# --- Esqueleto propio: 23 huesos, suficientes para andar, sentarse y coger cosas -----------------
HUESOS = ['cadera', 'lumbar', 'pecho', 'cuello', 'cabeza',
          'clavI', 'brazoI', 'antebrazoI', 'manoI', 'dedosI',
          'clavD', 'brazoD', 'antebrazoD', 'manoD', 'dedosD',
          'musloI', 'piernaI', 'pieI', 'puntaI',
          'musloD', 'piernaD', 'pieD', 'puntaD']
PADRE = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 8, 2, 10, 11, 12, 13, 0, 15, 16, 17, 0, 19, 20, 21]
IDX = {n: i for i, n in enumerate(HUESOS)}


def _mapa():
    m = {'root': 'cadera', 'pelvis': 'cadera', 'spine05': 'cadera', 'spine04': 'lumbar', 'spine03': 'lumbar',
         'spine02': 'pecho', 'spine01': 'pecho', 'breast': 'pecho', 'neck01': 'cuello', 'neck02': 'cuello',
         'neck03': 'cuello', 'head': 'cabeza', 'clavicle': 'clav', 'shoulder01': 'clav',
         'upperarm01': 'brazo', 'upperarm02': 'brazo', 'lowerarm01': 'antebrazo', 'lowerarm02': 'antebrazo',
         'wrist': 'mano', 'upperleg01': 'muslo', 'upperleg02': 'muslo', 'lowerleg01': 'pierna',
         'lowerleg02': 'pierna', 'foot': 'pie'}
    out = {}
    for h in base()['huesos']:
        r, lado = (h[:-2], h[-1]) if h[-2:] in ('.L', '.R') else (h, '')
        L = {'L': 'I', 'R': 'D', '': ''}[lado]
        if r in m:
            n = m[r]
        elif r.startswith('toe'):
            n = 'punta'
        elif r.startswith('metacarpal'):
            n = 'mano'
        elif r.startswith('finger1'):
            n = 'mano' if r == 'finger1-1' else 'dedos'
        elif r.startswith('finger'):
            n = 'dedos'
        else:
            n = 'cabeza'
        if n in ('clav', 'brazo', 'antebrazo', 'mano', 'dedos', 'muslo', 'pierna', 'pie', 'punta'):
            n += L
        out[h] = IDX[n]
    return out


def pesos_base():
    b = base()
    W = np.zeros((len(b['v']), len(HUESOS)))
    mp = _mapa()
    for h, filas in b['pesos'].items():
        if h not in mp:
            continue
        a = np.array(filas)
        np.add.at(W, (a[:, 0].astype(int), mp[h]), a[:, 1])
    s = W.sum(1, keepdims=True)
    W[s[:, 0] < 1e-6, IDX['cabeza']] = 1
    W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    return W


def juntas(V):
    b = base()
    J = lambda n: V[b['juntas'][n]].mean(0)
    H = lambda n: J(b['huesos'][n]['head'])
    C = lambda n: J(b['huesos'][n]['tail'])
    p = np.zeros((len(HUESOS), 3))
    p[0] = (H('upperleg01.L') + H('upperleg01.R')) / 2
    p[0][1] = H('upperleg01.L')[1] + .25
    p[1] = H('spine04')
    p[2] = H('spine02')
    p[3] = H('neck01')
    p[4] = H('head')
    for L, l in (('I', 'L'), ('D', 'R')):
        for n, o in (('clav', 'clavicle'), ('brazo', 'upperarm01'), ('antebrazo', 'lowerarm01'), ('mano', 'wrist'),
                     ('muslo', 'upperleg01'), ('pierna', 'lowerleg01'), ('pie', 'foot')):
            p[IDX[n + L]] = H(f'{o}.{l}')
        p[IDX['dedos' + L]] = np.mean([H(f'finger{i}-1.{l}') for i in (2, 3, 4, 5)], 0)
        p[IDX['punta' + L]] = np.mean([H(f'toe{i}-1.{l}') for i in (1, 2, 3)], 0)
    fin = {'coronilla': V[:13380].max(0), 'dedosI': np.mean([C(f'finger{i}-3.L') for i in (2, 3, 4, 5)], 0),
           'dedosD': np.mean([C(f'finger{i}-3.R') for i in (2, 3, 4, 5)], 0),
           'puntaI': C('toe1-2.L'), 'puntaD': C('toe1-2.R')}
    return p, fin


def giro(eje, ang):
    e = np.asarray(eje, float)
    e = e / np.linalg.norm(e)
    K = np.array([[0, -e[2], e[1]], [e[2], 0, -e[0]], [-e[1], e[0], 0]])
    return np.eye(3) + np.sin(ang) * K + (1 - np.cos(ang)) * K @ K


def matrices(P, R):
    """Matrices mundo de piel para giros locales (en ejes del mundo) sobre las juntas P."""
    n = len(P)
    G = np.zeros((n, 3, 3))
    t = np.zeros((n, 3))
    for i in range(n):
        p = PADRE[i]
        if p < 0:
            G[i] = R[i]
            t[i] = P[i] - G[i] @ P[i]
        else:
            G[i] = G[p] @ R[i]
            q = G[p] @ P[i] + t[p]
            t[i] = q - G[i] @ P[i]
    return G, t


def deformar(v, W, G, t):
    M = np.einsum('vb,bij->vij', W, G)
    return np.einsum('vij,vj->vi', M, v) + W @ t


def reposo(P, fin, separa=13., codo=9.):
    """Giros que llevan de la postura en A de MakeHuman a los brazos caídos."""
    R = np.repeat(np.eye(3)[None], len(HUESOS), 0)
    for L, s in (('I', 1), ('D', -1)):
        c, b, a, m = (IDX[x + L] for x in ('clav', 'brazo', 'antebrazo', 'mano'))
        R[c] = giro([0, 0, 1], -s * np.radians(6))
        d = P[a] - P[b]
        d = R[c] @ (d / np.linalg.norm(d))
        g = np.radians(separa)
        obj = np.array([s * np.sin(g), -np.cos(g), .02])
        obj /= np.linalg.norm(obj)
        eje = np.cross(d, obj)
        Rb = giro(eje, np.arccos(np.clip(d @ obj, -1, 1)))
        R[b] = R[c].T @ Rb @ R[c]
        Gb = Rb @ R[c]
        d2 = Gb @ (P[m] - P[a])
        d2 /= np.linalg.norm(d2)
        g2 = np.radians(separa * .35)
        o2 = np.array([s * np.sin(g2), -np.cos(g2) * np.cos(np.radians(codo)), np.sin(np.radians(codo))])
        o2 /= np.linalg.norm(o2)
        Ra = giro(np.cross(d2, o2), np.arccos(np.clip(d2 @ o2, -1, 1)))
        R[a] = Gb.T @ Ra @ Gb
        # Piernas casi verticales, pies bajo la cadera.
        mu, pi, pe = (IDX[x + L] for x in ('muslo', 'pierna', 'pie'))
        d = P[pe] - P[mu]
        ang = np.arctan2(d[0] * s, -d[1])
        R[mu] = giro([0, 0, 1], -s * (ang - np.radians(1.2)))
        R[pe] = giro([0, 0, 1], s * (ang - np.radians(1.2)))
    return R
