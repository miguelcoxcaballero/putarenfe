"""Escribe los modelos en el formato .malla que lee dist/complementos/trenes/malla.js.

FORMATO (todo little-endian, comprimido con gzip):
    'TF3D' | uint32 versión = 1 | uint32 n = bytes del JSON | JSON utf-8 | datos
El JSON lleva `mallas`: {nombre: [grupo, …]} y `vehiculos`: {id: {instancias}}.
Cada grupo es una llamada de dibujo: {clase, nv, nt, lo, hi, normales, uv, ind}.
Sus arrays van seguidos, en este orden y por componentes (todos los x, todos los
y…), cada componente en diferencias con el valor anterior y con los bytes bajos
separados de los altos, que así comprimen a menos de la mitad:
    posición  3 × int16   v = lo + (q + 32768) / 65535 · (hi − lo)
    normal    2 × int16 o int8 (proyección octaédrica)
    uv        2 × uint16  u = q / 65535 (v = 0 arriba), solo clases con textura
    color     3 × uint8   sRGB ya multiplicado por la oclusión
    índices   3·nt × uint32 → diferencias en zigzag con el índice anterior
"""
import gzip
import json
import os
import struct
import numpy as np
from _malla import CLASES, MATERIALES, srgb, a_lineal, rot_x, rot_y, _unit
import atlas as _atlas

AQUI = os.path.dirname(os.path.abspath(__file__))
SALIDA = os.path.normpath(os.path.join(AQUI, '../../dist/complementos/trenes/modelos'))
CUANT_N16 = ('carroceria', 'vidrio', 'vidrio_claro')


# ---------------------------------------------------------------------------
# Oclusión de ambiente
# ---------------------------------------------------------------------------
class Trazador:
    """Rayos contra un conjunto de triángulos (Embree)."""

    def __init__(self, tri):
        from embreex import rtcore_scene
        from embreex.mesh_construction import TriangleMesh
        self.esc = rtcore_scene.EmbreeScene()
        self.malla = TriangleMesh(self.esc, np.asarray(tri, np.float32))

    def distancia(self, o, d):
        r = self.esc.run(np.asarray(o, np.float32), np.asarray(d, np.float32), query='DISTANCE')
        return np.where(np.isfinite(r) & (r < 1e20), r, 1e9)


def _hemisferio(n):
    i = np.arange(n) + .5
    r = np.sqrt(i / n)
    th = np.pi * (1 + 5 ** .5) * i
    return np.stack([r * np.cos(th), r * np.sin(th), np.sqrt(1 - i / n)], 1)


def oclusion(P, N, trazador, rayos=72, alcance=2.6, separa=.004, lote=400000):
    """Fracción de cielo visible por vértice, con peso por cercanía."""
    H = _hemisferio(rayos)
    ref = np.where(np.abs(N[:, 1:2]) < .9, [[0., 1, 0]], [[1., 0, 0]])
    U = _unit(np.cross(ref, N))
    V = np.cross(N, U)
    # giro propio de cada vértice para que el error sea grano y no bandas
    a = np.modf(np.abs(np.sin(P @ [127.1, 311.7, 74.7]) * 43758.5453))[0] * 2 * np.pi
    ca, sa = np.cos(a), np.sin(a)
    U, V = U * ca[:, None] + V * sa[:, None], V * ca[:, None] - U * sa[:, None]
    O = P + N * separa
    oc = np.zeros(len(P))
    paso = max(1, lote // rayos)
    for i in range(0, len(P), paso):
        s = slice(i, i + paso)
        d = H[None, :, :1] * U[s, None] + H[None, :, 1:2] * V[s, None] + H[None, :, 2:] * N[s, None]
        o = np.repeat(O[s, None], rayos, 1)
        t = trazador.distancia(o.reshape(-1, 3), d.reshape(-1, 3)).reshape(d.shape[:2])
        oc[s] = np.clip(1 - t / alcance, 0, 1).__pow__(.7).mean(1)
    return 1 - oc


def _tri(malla, M=None):
    """Triángulos opacos de una malla (los vidrios y las calcas no ocluyen)."""
    r = []
    for t in malla.trozos:
        if t.calca:
            continue
        if MATERIALES[t.mat.split(':')[0]][0] in ('vidrio', 'vidrio_claro'):
            continue
        P = t.P if M is None else t.P @ M[:3, :3].T + M[:3, 3]
        r.append(P[t.F])
    return np.concatenate(r) if r else np.zeros((0, 3, 3))


def matriz(i):
    """Matriz 4×4 de una instancia {pieza, x, y, z, giro}."""
    M = np.eye(4)
    M[:3, :3] = rot_y(i.get('giro', 0))
    M[:3, 3] = i.get('x', 0), i.get('y', 0), i.get('z', 0)
    return M


def vueltas(i, n):
    """Giros en que se ve la instancia: una rueda enseña toda la llanta al rodar."""
    r = []
    for a in np.arange(n if 'radio' in i else 1) * 360 / n:
        G = np.eye(4)
        G[:3, :3] = rot_x(a)
        r.append(G)
    return r


def piezas_de(i):
    """Nombres de las mallas de una instancia (el pantógrafo tiene varias)."""
    return ['%s-%s' % (i['pieza'], p) for p in i['partes']] if 'partes' in i else [i['pieza']]


def matrices(i, f=0.):
    """[(malla, matriz 4×4)] de una instancia. f = fracción de subida del pantógrafo."""
    M = matriz(i)
    if 'partes' not in i:
        return [(i['pieza'], M)]
    from _malla import rot_x
    from _techo import panto_postura
    d = i['datos']
    a1, a2, K, H = panto_postura(d, f)
    r = []
    for p in i['partes']:
        a, q = {'base': (0, (0, 0)), 'brazo': (a1, d['A']), 'antebrazo': (a2, K), 'mesilla': (0, H)}[p]
        B = np.eye(4)
        B[:3, :3] = rot_x(-np.degrees(a))
        B[:3, 3] = 0, q[1], q[0]
        r.append(('%s-%s' % (i['pieza'], p), M @ B))
    return r


def podar(vehiculos, piezas, rayos=48, avisa=print, solo=None):
    """Quita los triángulos que no se ven desde ningún punto de fuera: caras
    interiores de cajones, tapas tapadas, bajos contra la caja… Un triángulo se
    queda si algún rayo lanzado desde él sale al aire libre. Los vidrios y las
    partes móviles no estorban al rayo (la puerta se abre) ni se podan. Las
    ruedas se miran en dieciséis posiciones de la vuelta. `solo`: nombres de las
    piezas que se podan; el resto solo hace sombra."""
    def ve(tr, P, N, F):
        T = P[F]
        n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
        n = _unit(n)
        W = np.array([[1, 1, 1], [8, 1, 1], [1, 8, 1], [1, 1, 8]], float)
        W /= W.sum(1, keepdims=True)
        H = _hemisferio(rayos)
        ref = np.where(np.abs(n[:, 1:2]) < .9, [[0., 1, 0]], [[1., 0, 0]])
        U = _unit(np.cross(ref, n))
        V = np.cross(n, U)
        r = np.zeros(len(F), bool)
        for k, w in enumerate(W):
            c, s = np.cos(k * 1.7), np.sin(k * 1.7)
            D = np.stack([H[:, 0] * c - H[:, 1] * s, H[:, 0] * s + H[:, 1] * c, H[:, 2]], 1)
            for i in range(0, len(F), 8192):
                q = slice(i, i + 8192)
                o = np.einsum('k,ikj->ij', w, T[q]) + n[q] * .0015
                d = D[None, :, :1] * U[q, None] + D[None, :, 1:2] * V[q, None] + D[None, :, 2:] * n[q, None]
                t = tr.distancia(np.repeat(o[:, None], rayos, 1).reshape(-1, 3), d.reshape(-1, 3)).reshape(-1, rayos)
                r[q] |= (t > 1e8).any(1)
        return r
    visto = {}
    for vid, v in vehiculos.items():
        # La carga desaparece al descargar. Los contenedores no pueden
        # ocultar la plataforma durante el cálculo de caras visibles.
        fijas = [(n, M, vueltas(i, 16)) for i in v['instancias'] if not any(k in i for k in ('movil','partes','cupo'))
                 for n, M in matrices(i)]
        lotes = [_tri(v['malla'])] + [_tri(piezas[n], M) for n, M, _ in fijas]
        s = np.array([[-300, -.2, -300], [-300, -.2, 300], [300, -.2, 300], [300, -.2, -300]], float)
        lotes += [s[[0, 1, 2]][None], s[[0, 2, 3]][None]]
        tr = Trazador(np.concatenate(lotes))
        for clave, malla, M in [(None, v['malla'], None)] + [(n, piezas[n], M @ G) for n, M, giros in fijas for G in giros]:
            if solo and clave not in solo:
                continue
            for j, t in enumerate(malla.trozos):
                P = t.P if M is None else t.P @ M[:3, :3].T + M[:3, 3]
                # En un vestíbulo el punto de vista puede estar dentro de
                # la caja. Un rayo al exterior no prueba la visibilidad allí.
                r = np.ones(len(t.F), bool) if t.interior else ve(tr, P, None, t.F)
                k = (clave or vid + '\0', j)
                visto[k] = visto.get(k, False) | r
    antes = despues = 0
    for (clave, j), r in visto.items():
        t = (vehiculos[clave[:-1]]['malla'] if clave.endswith('\0') else piezas[clave]).trozos[j]
        antes += len(t.F)
        if not MATERIALES[t.mat.split(':')[0]][0].startswith('vidrio'):
            t.F = t.F[r]
            u, inv = np.unique(t.F, return_inverse=True)
            t.P, t.N, t.F = t.P[u], t.N[u], inv.reshape(-1, 3)
            t.uv = None if t.uv is None else t.uv[u]
        despues += len(t.F)
    if avisa:
        avisa('   poda: %d → %d triángulos' % (antes, despues))


def hornear(vehiculos, piezas, rayos=72, vecinos=True, solo=None):
    """Calcula t.ao en cada trozo de vehículos y piezas."""
    hechas = set()
    suelo = np.array([[-6, -.2, -8], [-6, -.2, 40], [6, -.2, 40], [6, -.2, -8]], float)
    for vid, v in vehiculos.items():
        lotes = [_tri(v['malla'])]
        for i in v['instancias']:
            lotes += [_tri(piezas[n], M) for n, M in matrices(i, .6)]
        L = v['largo']
        s = suelo.copy()
        lotes.append(s[[0, 1, 2]][None])
        lotes.append(s[[0, 2, 3]][None])
        if vecinos:                       # el coche de al lado tapa los testeros
            for z in ([L + .5] if v.get('cabina') else [-.5, L + .5]):
                q = np.array([[-1.4, .5, z], [1.4, .5, z], [1.4, 3.6, z], [-1.4, 3.6, z]])
                lotes += [q[[0, 1, 2]][None], q[[0, 2, 3]][None]]
        tr = Trazador(np.concatenate(lotes))

        def pon(malla, M=None):
            for t in malla.trozos:
                clase = MATERIALES[t.mat.split(':')[0]][0]
                if t.sin_ao or 'emision' in CLASES[clase] or clase.startswith('vidrio'):
                    t_ao = np.ones(len(t.P))
                else:
                    P = t.P if M is None else t.P @ M[:3, :3].T + M[:3, 3]
                    N = t.N if M is None else t.N @ M[:3, :3].T
                    if t.interior:
                        t_ao = .10 + .46 * oclusion(P, N, tr, max(24, rayos // 2), alcance=.9)     # dentro llega poca luz de día
                    else:
                        t_ao = oclusion(P, N, tr, rayos)
                        t_ao = .10 + .90 * np.clip(t_ao * 1.06, 0, 1) ** 1.25
                setattr(t, 'tinte', dict(ao=t_ao, tinte=t.tinte.get('tinte') if isinstance(t.tinte, dict) else t.tinte))
        if not solo:
            pon(v['malla'])
        for i in v['instancias']:
            for n, M in matrices(i, .6):
                if n not in hechas and (not solo or n in solo):
                    hechas.add(n)
                    giros = vueltas(i, 8)             # la sombra del bogie no da vueltas con la rueda
                    luz = 0
                    for G in giros:
                        pon(piezas[n], M @ G)
                        luz = luz + np.concatenate([t.tinte['ao'] for t in piezas[n].trozos]) / len(giros)
                    for t, ao in zip(piezas[n].trozos, np.split(luz, np.cumsum([len(t.P) for t in piezas[n].trozos])[:-1])):
                        t.tinte['ao'] = ao
    for n, p in piezas.items():
        if n not in hechas:
            for t in p.trozos:
                t.tinte = dict(ao=np.ones(len(t.P)), tinte=t.tinte)


# ---------------------------------------------------------------------------
# Agrupar por clase y codificar
# ---------------------------------------------------------------------------
def agrupar(malla, atl, nivel='cerca'):
    """Junta los trozos por clase. De lejos se funden para dibujar menos."""
    funde = {'cerca': {}, 'medio': {'metal': 'satinado', 'mate': 'satinado', 'tapizado': 'carroceria', 'vidrio_claro': 'vidrio', 'interior_luz': 'satinado', 'luz_puerta': 'satinado'},
             'lejano': {'metal': 'satinado', 'mate': 'satinado', 'tapizado': 'carroceria', 'vidrio_claro': 'satinado',
                        'vidrio': 'satinado', 'interior_luz': 'satinado', 'luz_puerta': 'satinado'}}[nivel]
    g = {}
    for t in malla.trozos:
        if not len(t.F):
            continue
        base, _, pal = t.mat.partition(':')
        clase, color = MATERIALES[base]
        clase = funde.get(clase, clase)
        d = t.tinte if isinstance(t.tinte, dict) else dict(ao=np.ones(len(t.P)), tinte=t.tinte)
        c = a_lineal(srgb(color if d['tinte'] is None else d['tinte']))
        col = c[None] * d['ao'][:, None]
        uv = t.uv
        if CLASES[clase].get('textura') and uv is None:
            px = atl.paleta(pal or 'caja')
            uv = np.tile(np.array(px) / (_atlas.ANCHO, atl.alto), (len(t.P), 1))
        if not CLASES[clase].get('textura'):
            uv = None
        g.setdefault(clase, []).append((t.P, t.N, uv, col, t.F))
    orden = list(CLASES)
    r = {}
    for clase in sorted(g, key=orden.index):
        l = g[clase]
        n0, P, N, U, C, F = 0, [], [], [], [], []
        for p, n, u, c, f in l:
            P.append(p), N.append(n), C.append(c), F.append(f + n0)
            if u is not None:
                U.append(u)
            n0 += len(p)
        r[clase] = _soldar(np.concatenate(P), np.concatenate(N), np.concatenate(U) if U else None,
                           np.concatenate(C), np.concatenate(F))
    return r


def _soldar(P, N, U, C, F):
    """Suelda repetidos y ordena por cercanía (mejor caché y mejor gzip)."""
    C8 = np.round(np.where(C <= .0031308, C * 12.92, 1.055 * np.maximum(C, 1e-9) ** (1 / 2.4) - .055) * 255).clip(0, 255)
    q = [np.round(P * 5000), np.round(N * 500), C8 // 2]
    if U is not None:
        q.append(np.round(U * 65535))
    _, pr, inv = np.unique(np.concatenate(q, 1).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    F = inv.ravel()[F]
    P, N, C8 = P[pr], N[pr], C8[pr]
    U = None if U is None else U[pr]
    ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])
    F = F[ok]
    ce = P[F].mean(1)
    k = np.round((ce - ce.min(0)) / max(1e-9, np.ptp(ce, axis=0).max()) * 1023).astype(np.int64)

    def abre(v):
        v = (v | (v << 16)) & 0x030000FF
        v = (v | (v << 8)) & 0x0300F00F
        v = (v | (v << 4)) & 0x030C30C3
        return (v | (v << 2)) & 0x09249249
    F = F[np.argsort(abre(k[:, 0]) | (abre(k[:, 1]) << 1) | (abre(k[:, 2]) << 2), kind='stable')]
    pl = F.ravel()
    u, prim = np.unique(pl, return_index=True)
    orden = u[np.argsort(prim)]
    nuevo = np.zeros(len(P), int)
    nuevo[orden] = np.arange(len(orden))
    return dict(P=P[orden], N=N[orden], U=None if U is None else U[orden], C=C8[orden].astype(np.uint8), F=nuevo[F])


def _octa(N):
    n = N / np.maximum(np.abs(N).sum(1, keepdims=True), 1e-12)
    a, b, c = n.T
    x = np.where(c >= 0, a, (1 - np.abs(b)) * np.where(a >= 0, 1, -1))
    y = np.where(c >= 0, b, (1 - np.abs(a)) * np.where(b >= 0, 1, -1))
    return np.stack([x, y], 1)


def _delta(v, bits):
    """Diferencias módulo 2^bits, bytes bajos y luego altos."""
    v = np.asarray(v, np.int64)
    d = np.diff(v, prepend=0)
    if bits == 8:
        return (d & 255).astype(np.uint8).tobytes()
    if bits == 16:
        d = d & 65535
        return (d & 255).astype(np.uint8).tobytes() + (d >> 8).astype(np.uint8).tobytes()
    z = np.where(d >= 0, d * 2, -d * 2 - 1)
    return b''.join(((z >> s) & 255).astype(np.uint8).tobytes() for s in (0, 8, 16, 24))


def codificar(mallas, cabecera):
    cab = dict(cabecera)
    cab['mallas'] = {}
    datos = []
    for nombre, grupos in mallas.items():
        cab['mallas'][nombre] = l = []
        for clase, g in grupos.items():
            lo, hi = g['P'].min(0), g['P'].max(0)
            hi = np.maximum(hi, lo + 1e-6)
            q = np.round((g['P'] - lo) / (hi - lo) * 65535) - 32768
            b = [_delta(q[:, i], 16) for i in range(3)]
            n16 = clase in CUANT_N16
            o = np.round(_octa(g['N']) * (32767 if n16 else 127))
            b += [_delta(o[:, i], 16 if n16 else 8) for i in range(2)]
            if g['U'] is not None:
                uu = np.round(np.clip(g['U'], 0, 1) * 65535)
                b += [_delta(uu[:, i], 16) for i in range(2)]
            b += [_delta(g['C'][:, i], 8) for i in range(3)]
            b.append(_delta(g['F'].ravel(), 32))
            datos += b
            l.append(dict(clase=clase, nv=len(g['P']), nt=len(g['F']), lo=[round(float(x), 5) for x in lo],
                          hi=[round(float(x), 5) for x in hi], normales=16 if n16 else 8, uv=g['U'] is not None))
    j = json.dumps(cab, ensure_ascii=False, separators=(',', ':')).encode()
    j += b' ' * (-len(j) % 4)
    return gzip.compress(b'TF3D' + struct.pack('<II', 1, len(j)) + j + b''.join(datos), 9, mtime=0)


# ---------------------------------------------------------------------------
def leer(ruta):
    """Lector de Python (para ver.py y para comprobar ida y vuelta)."""
    b = open(ruta, 'rb').read()
    b = gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b
    assert b[:4] == b'TF3D'
    n = struct.unpack('<I', b[8:12])[0]
    cab = json.loads(b[12:12 + n])
    o = 12 + n

    def toma(m, bits):
        nonlocal o
        k = bits // 8
        a = np.frombuffer(b, np.uint8, m * k, o).reshape(k, m).astype(np.int64)
        o += m * k
        v = sum(a[i] << (8 * i) for i in range(k))
        if bits == 32:
            v = np.where(v & 1, -((v + 1) >> 1), v >> 1)
        return np.cumsum(v)
    sal = {}
    for nombre, gs in cab['mallas'].items():
        sal[nombre] = []
        for g in gs:
            nv = g['nv']
            s16 = lambda v: ((v + 32768) & 65535) - 32768
            P = np.stack([s16(toma(nv, 16)) for _ in range(3)], 1)
            lo, hi = np.array(g['lo']), np.array(g['hi'])
            P = lo + (P + 32768) / 65535 * (hi - lo)
            bn = g['normales']
            O = np.stack([toma(nv, bn) for _ in range(2)], 1)
            O = (s16(O) / 32767) if bn == 16 else ((((O + 128) & 255) - 128) / 127)
            z = 1 - np.abs(O).sum(1)
            t = np.maximum(-z, 0)
            N = np.stack([O[:, 0] - np.where(O[:, 0] >= 0, t, -t), O[:, 1] - np.where(O[:, 1] >= 0, t, -t), z], 1)
            U = np.stack([toma(nv, 16) & 65535 for _ in range(2)], 1) / 65535 if g['uv'] else None
            C = np.stack([toma(nv, 8) & 255 for _ in range(3)], 1) / 255
            F = toma(g['nt'] * 3, 32).reshape(-1, 3)
            sal[nombre].append(dict(clase=g['clase'], P=P, N=_unit(N), U=U, C=C, F=F))
    return cab, sal
