"""Taller de maquetas: piezas, materiales, plantas, edificios, vía y trenes para los dioramas de los menús.

Todo sale de números: mallas de numpy agrupadas por material (`Lote`) y modelos repetidos (`plantar`).
Ejes de Blender en metros: x a la derecha, y hacia el fondo, z arriba. Los trenes son los del juego.
"""
import json, math, os, re, sys, tempfile
import numpy as np
import bpy, bmesh
from mathutils import Matrix, Vector
AQUI = os.path.dirname(os.path.abspath(__file__)); PROY = os.path.join(AQUI, '..', '..')
sys.path.insert(0, os.path.join(AQUI, '..', 'trenes3d'))
MODELOS = os.path.join(PROY, 'dist', 'complementos', 'trenes', 'modelos')


def c(h):
    """Color hexadecimal a lineal."""
    if not isinstance(h, str): return np.asarray(h, float)
    h = h.lstrip('#'); v = np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255.; return np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)


CIRUELA, NOCHE, ROJO, CREMA, OCRE = '#5b064b', '#35062c', '#e14924', '#fbf4e6', '#f3b04a'
MUROS = ['#f4e9d2', '#f0dcb8', '#e9c894', '#f6efe0', '#e7b98c', '#efd9c6']; TEJAS = ['#b4512f', '#a8472b', '#c0603a', '#9c4630']
VERDES = ['#5f7a38', '#73863f', '#4b6a3a', '#8a9146']


# ---- Matrices ------------------------------------------------------------------------------------------------
def T(x=0., y=0., z=0.): m = np.eye(4); m[:3, 3] = x, y, z; return m
def S(x=1., y=None, z=None): return np.diag([x, x if y is None else y, x if z is None else z, 1.])
def Rx(g): a = math.radians(g); m = np.eye(4); m[1:3, 1:3] = [[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]]; return m
def Ry(g): a = math.radians(g); m = np.eye(4); m[0, 0] = m[2, 2] = math.cos(a); m[0, 2] = math.sin(a); m[2, 0] = -math.sin(a); return m
def Rz(g): a = math.radians(g); m = np.eye(4); m[:2, :2] = [[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]]; return m
def nor(v): v = np.asarray(v, float); return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def hacia(a, b):
    """Matriz que pone el eje z unitario entre a y b."""
    a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; L = np.linalg.norm(d); z = d / max(L, 1e-9); x = np.cross((0, 1, 0) if abs(z[1]) < .9 else (1, 0, 0), z); x /= np.linalg.norm(x)
    m = np.eye(4); m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = x, np.cross(z, x), z, a; return m, L


# ---- Ruido ----------------------------------------------------------------------------------------------------
def _h(x, y, s): q = np.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return q - np.floor(q)
def ruido(x, y, s=0):
    i, j = np.floor(x), np.floor(y); u, v = x - i, y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v)
    return (_h(i, j, s) * (1 - u) + _h(i + 1, j, s) * u) * (1 - v) + (_h(i, j + 1, s) * (1 - u) + _h(i + 1, j + 1, s) * u) * v
def fbm(x, y, s=0, n=4):
    x, y = np.asarray(x, float), np.asarray(y, float); r, a, t = 0, 1., 0
    for k in range(n): r = r + a * ruido(x * 2 ** k + 13.7 * k, y * 2 ** k - 7.3 * k, s + k); t += a; a *= .5
    return r / t
def paso(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


# ---- Primitivas: (vértices, [caras de 3 y de 4]) ------------------------------------------------------------------
def _fuera(V, F):
    """Caras de un cuerpo convexo, todas mirando afuera."""
    o = V.mean(0); r = []
    for f in F:
        f = np.asarray(f); n = np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]]); m = ((V[f].mean(1) - o) * n).sum(1) < 0; f = f.copy(); f[m] = f[m][:, ::-1]; r.append(f)
    return V, r


def caja(x, y, z, b=.04, base=False):
    """Caja de aristas matadas centrada en el origen (o apoyada en z=0 con `base`)."""
    h = np.array([x, y, z]) / 2.; b = min(b, h.min() * .95); q = [(i, j, k) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]; V = []
    for s in q:
        for e in range(3): p = h - b; p[e] = h[e]; V.append(p * s)
    V = np.array(V); ix = {s: n for n, s in enumerate(q)}; Q, R = [], []
    for e in range(3):
        o1, o2 = (e + 1) % 3, (e + 2) % 3
        for s in (-1, 1):
            f = []
            for a, d in ((-1, -1), (1, -1), (1, 1), (-1, 1)): t = [0, 0, 0]; t[e], t[o1], t[o2] = s, a, d; f.append(ix[tuple(t)] * 3 + e)
            Q.append(f)
        for a in (-1, 1):
            for d in (-1, 1):
                t = [0, 0, 0]; t[o1], t[o2] = a, d; t[e] = -1; i = ix[tuple(t)]; t[e] = 1; k = ix[tuple(t)]; Q.append([i * 3 + o1, k * 3 + o1, k * 3 + o2, i * 3 + o2])
    for i in range(8): R.append([i * 3, i * 3 + 1, i * 3 + 2])
    if base: V = V + [0, 0, h[2]]
    return _fuera(V, [np.array(Q), np.array(R)])


def torno(perfil, n=24):
    """Cuerpo de revolución; perfil [(r, z)] de abajo arriba. Si empieza abriéndose en llano o no acaba arriba, es un aro."""
    p = np.array(perfil, float); a = np.arange(n) * 2 * np.pi / n; m = len(p)
    V = np.stack([p[:, None, 0] * np.cos(a), p[:, None, 0] * np.sin(a), np.repeat(p[:, None, 1], n, 1)], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(m - 1), np.arange(n), indexing='ij'); k = (j + 1) % n
    F = [np.stack([i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j], -1).reshape(-1, 4)]; R = []
    aro = (abs(p[1, 1] - p[0, 1]) < 1e-9 and p[1, 0] > p[0, 0]) or p[-1, 1] < p[:, 1].max() - 1e-6
    if aro: F.append(np.stack([(m - 1) * n + np.arange(n), (m - 1) * n + (np.arange(n) + 1) % n, (np.arange(n) + 1) % n, np.arange(n)], -1))
    for e, z in () if aro else ((0, 0), (m - 1, 1)):
        if p[e, 0] > 1e-6: V = np.vstack([V, [0, 0, p[e, 1]]]); q = len(V) - 1; b = e * n + np.arange(n); d = e * n + (np.arange(n) + 1) % n; R.append(np.stack([np.full(n, q), b, d] if z else [np.full(n, q), d, b], -1))
    return V, F + ([np.vstack(R)] if R else [])


def cil(r, h, n=20, b=.03, r2=None):
    r2 = r if r2 is None else r2; b = min(b, h * .45, max(r, r2) * .5); return torno([(max(r - b, 1e-3), 0), (r, b), (r2, h - b), (max(r2 - b, 1e-3), h)], n)


_ico = {}
def bola(r=1., d=2):
    if d not in _ico:
        m = bmesh.new(); bmesh.ops.create_icosphere(m, subdivisions=d + 1, radius=1.); m.verts.ensure_lookup_table(); _ico[d] = (np.array([v.co[:] for v in m.verts]), np.array([[v.index for v in f.verts] for f in m.faces])); m.free()
    V, F = _ico[d]; return V * r, [F]


def barrido(perfil, P, cerrado=True, giro=None, tapas=True, arriba=(0, 0, 1)):
    """Perfil [(lado, alto)] a lo largo de la línea P. Lado positivo, a la derecha de la marcha."""
    P = np.asarray(P, float); q = np.asarray(perfil, float); t = nor(np.gradient(P, axis=0)); l = nor(np.cross(t, np.asarray(arriba, float))); u = np.cross(l, t); n, m = len(P), len(q)
    V = (P[:, None] + l[:, None] * q[None, :, 0:1] + u[:, None] * q[None, :, 1:2]).reshape(-1, 3); k = np.arange(m if cerrado else m - 1); i, j = np.meshgrid(np.arange(n - 1), k, indexing='ij'); j2 = (j + 1) % m
    F = [np.stack([i * m + j, i * m + j2, (i + 1) * m + j2, (i + 1) * m + j], -1).reshape(-1, 4)]
    if cerrado and tapas:
        V = np.vstack([V, V[:m].mean(0), V[(n - 1) * m:n * m].mean(0)]); a = np.arange(m); b = (a + 1) % m; F.append(np.vstack([np.stack([np.full(m, len(V) - 2), b, a], -1), np.stack([np.full(m, len(V) - 1), (n - 1) * m + a, (n - 1) * m + b], -1)]))
    return V, F


def tubo(P, r, n=8): a = np.arange(n) * 2 * np.pi / n; P = np.asarray(P, float); d = P[-1] - P[0]; return barrido(np.stack([np.cos(a), np.sin(a)], 1) * r, P, arriba=(0, 1, .01) if abs(d[2]) > .8 * np.linalg.norm(d) else (0, 0, 1))


def anillos(R, tapa=True):
    """Pila de contornos con el mismo número de puntos."""
    R = [np.asarray(r, float) for r in R]; n = len(R[0]); V = np.vstack(R); i, j = np.meshgrid(np.arange(len(R) - 1), np.arange(n), indexing='ij'); k = (j + 1) % n; F = [np.stack([i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j], -1).reshape(-1, 4)]
    if tapa: V = np.vstack([V, R[0].mean(0), R[-1].mean(0)]); a = np.arange(n); b = (a + 1) % n; z = (len(R) - 1) * n; F.append(np.vstack([np.stack([np.full(n, len(V) - 2), b, a], -1), np.stack([np.full(n, len(V) - 1), z + a, z + b], -1)]))
    return V, F


def rredondo(x0, x1, y0, y1, r, z=0., n=10):
    r = min(r, (x1 - x0) / 2, (y1 - y0) / 2); P = []
    for cx, cy, a in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)):
        for t in np.linspace(a, a + 90, n): P.append((cx + r * math.cos(math.radians(t)), cy + r * math.sin(math.radians(t)), z))
    return np.array(P)


def losa(x0, x1, y0, y1, r, z0, z1, b=.1, n=10):
    return anillos([rredondo(x0 + b, x1 - b, y0 + b, y1 - b, r - b, z0, n), rredondo(x0, x1, y0, y1, r, z0 + b, n), rredondo(x0, x1, y0, y1, r, z1 - b, n), rredondo(x0 + b, x1 - b, y0 + b, y1 - b, r - b, z1, n)])


def extruye(P, y0, y1, b=0.):
    """Silueta (x, z) antihoraria con espesor en y. Vale para siluetas estrelladas respecto a su centro."""
    P = np.asarray(P, float); o = P.mean(0); q = o + (P - o) * (1 - b / max(np.abs(P - o).max(), 1e-6)); f = lambda A, y: np.c_[A[:, 0], np.full(len(A), y), A[:, 1]]
    return anillos([f(q, y0), f(P, y0 + b), f(P, y1 - b), f(q, y1)] if b else [f(P, y0), f(P, y1)]) if True else None


# ---- Materiales -----------------------------------------------------------------------------------------------
M_ = dict(pintura=dict(r=.32, capa=.5), mate=dict(r=.75), muro=dict(r=.85, rel=(3., .35), var=(1.2, .16)), piedra=dict(r=.82, rel=(4.5, .6), var=(.9, .3)), roca=dict(r=.9, rel=(1.6, .9), var=(.5, .4)),
          teja=dict(r=.62, var=(2., .3)), madera=dict(r=.34, capa=.6, veta=1), tabla=dict(r=.62, veta=1), laton=dict(r=.24, m=1., var=(1.5, .12)), oro=dict(r=.27, m=1., rel=(7., .08), var=(.8, .1)), acero=dict(r=.3, m=1.), hierro=dict(r=.5, m=.35),
          goma=dict(r=.7), tierra=dict(r=.95, rel=(5., .7), var=(2.2, .16)), hierba=dict(r=.7, tras=.35), hoja=dict(r=.5, tras=.35, azar=1), balasto=dict(r=.9, var=(3., .3)), agua=dict(r=.045, capa=.6, rel=(.55, .12)),
          algodon=dict(r=1., sss=.6), cristal2=dict(r=.08, capa=.8), cristal=dict(r=.03, vidrio=.72), luz=dict(em=5.), luzfuerte=dict(em=26.), luzsenal=dict(em=1.5), luzsuave=dict(em=1.4), luzreloj=dict(em=1.5), espuma=dict(r=.15, sss=.4, capa=.5), tela=dict(r=.9, rel=(20., .3)), papel=dict(r=.8), nieve=dict(r=.6, sss=.3, rel=(2., .2)), tablero=dict(r=.55, veta=1), lucido=dict(r=.5), charco=dict(r=.14, capa=.5, rel=(3., .08)), lluvia=dict(r=.2, vidrio=.45), chapa=dict(r=.62, var=(1.2, .1)), asfalto=dict(r=.8, rel=(18., .3), var=(.8, .15)), pizarra=dict(r=.5, var=(3., .14)), hormigon=dict(r=.85, rel=(3., .3), var=(.6, .22)),
          suelo=dict(r=.22, var=(.3, .15)), esmalte=dict(r=.14, capa=.8), ladrillo=dict(r=.85, var=(2.5, .2)), mamposteria=dict(r=.88, rel=(2.6, .9), var=(1.6, .28)), cuero=dict(r=.45, rel=(14., .25), var=(1., .2)))


TIEMPO = dict(nieve=False, viento=0.)
def mojar():
    """Suelo y obra empapados: más oscuros los brillos, película de agua encima."""
    for k, r in dict(asfalto=.16, balasto=.3, tierra=.5, hormigon=.28, piedra=.4, tabla=.35, teja=.3, hierro=.3, mate=.4).items(): M_[k] = dict(M_[k], r=r, capa=.55)


def _nevar(nt, sal, tope=.62):
    """Nieve posada: blanquea lo que mira al cielo, con borde irregular."""
    if not TIEMPO['nieve']: return sal
    N, K = nt.nodes.new, nt.links.new; s = N('ShaderNodeSeparateXYZ'); K(N('ShaderNodeNewGeometry').outputs['Normal'], s.inputs[0]); q = N('ShaderNodeTexNoise'); q.inputs['Scale'].default_value = 2.2; q.inputs['Detail'].default_value = 5.; K(N('ShaderNodeNewGeometry').outputs['Position'], q.inputs['Vector']); a = N('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'; K(q.outputs[0], a.inputs[0]); a.inputs[1].default_value = .7; K(s.outputs['Z'], a.inputs[2]); r = N('ShaderNodeMapRange'); K(a.outputs[0], r.inputs[0]); r.inputs[1].default_value, r.inputs[2].default_value = tope + .3, tope + .48; x = N('ShaderNodeMix'); x.data_type = 'RGBA'; K(r.outputs[0], x.inputs[0]); K(sal, x.inputs[6]); x.inputs[7].default_value = (.82, .86, .92, 1); return x.outputs[2]


def material(n):
    m = bpy.data.materials.get('mq ' + n)
    if m: return m
    d = M_[n]; m = bpy.data.materials.new('mq ' + n); m.use_nodes = True; nt = m.node_tree; N, K = nt.nodes.new, nt.links.new; p = nt.nodes['Principled BSDF']; out = nt.nodes['Material Output']
    a = N('ShaderNodeAttribute'); a.attribute_name = 'color'; sal = a.outputs['Color']; tc = N('ShaderNodeTexCoord').outputs['Object']
    def ruidoso(esc, det=4.):
        q = N('ShaderNodeTexNoise'); q.inputs['Scale'].default_value = esc; q.inputs['Detail'].default_value = det; K(tc, q.inputs['Vector']); return q.outputs[0]
    def por(col, fac, lo, hi):
        r = N('ShaderNodeMapRange'); K(fac, r.inputs[0]); r.inputs[1].default_value, r.inputs[2].default_value, r.inputs[3].default_value, r.inputs[4].default_value = .3, .7, lo, hi; v = N('ShaderNodeVectorMath'); v.operation = 'SCALE'; K(col, v.inputs[0]); K(r.outputs[0], v.inputs['Scale']); return v.outputs[0]
    if 'em' in d:
        K(sal, p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = d['em']; p.inputs['Base Color'].default_value = (.02, .02, .02, 1); return m
    if 'var' in d: sal = por(sal, ruidoso(d['var'][0]), 1 - d['var'][1], 1 + d['var'][1])
    if d.get('azar'): o = N('ShaderNodeObjectInfo'); sal = por(sal, o.outputs['Random'], .88, 1.12)
    if d.get('veta'):
        q = N('ShaderNodeMapping'); q.inputs['Scale'].default_value = (.35, 5., 6.); K(tc, q.inputs[0]); w = N('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = 1.1; w.inputs['Detail'].default_value = 7; w.inputs['Distortion'].default_value = 1.4; K(q.outputs[0], w.inputs['Vector']); sal = por(sal, w.outputs[0], .55, 1.3)
    if n not in ('agua', 'charco', 'acero', 'cristal', 'nieve', 'tablero', 'laton'): sal = _nevar(nt, sal)
    K(sal, p.inputs['Base Color']); p.inputs['Roughness'].default_value, p.inputs['Metallic'].default_value = d['r'], d.get('m', 0.)
    if 'capa' in d: p.inputs['Coat Weight'].default_value, p.inputs['Coat Roughness'].default_value = d['capa'], .08
    if 'rel' in d: b = N('ShaderNodeBump'); b.inputs['Strength'].default_value = d['rel'][1]; b.inputs['Distance'].default_value = .12; K(ruidoso(d['rel'][0], 6.), b.inputs['Height']); K(b.outputs[0], p.inputs['Normal'])
    if 'sss' in d: p.inputs['Subsurface Weight'].default_value, p.inputs['Subsurface Scale'].default_value = d['sss'], .4
    if 'vidrio' in d: p.inputs['Alpha'].default_value = 1 - d['vidrio']
    if 'tras' in d:
        t = N('ShaderNodeBsdfTranslucent'); K(sal, t.inputs[0]); x = N('ShaderNodeMixShader'); x.inputs[0].default_value = d['tras']; K(p.outputs[0], x.inputs[1]); K(t.outputs[0], x.inputs[2]); K(x.outputs[0], out.inputs[0])
    return m


def malla(nombre, mat, V, Fs, C, N=None, angulo=34.):
    """Malla de Blender con color por vértice; con N, normales propias (follaje suave)."""
    me = bpy.data.meshes.new(nombre); me.vertices.add(len(V)); me.vertices.foreach_set('co', np.asarray(V, 'f4').ravel()); I, L = [], []
    for f in Fs:
        if len(f): I.append(np.asarray(f).ravel()); L.append(np.full(len(f), np.asarray(f).shape[1]))
    I, L = np.concatenate(I).astype('i4'), np.concatenate(L); me.loops.add(len(I)); me.loops.foreach_set('vertex_index', I); me.polygons.add(len(L)); me.polygons.foreach_set('loop_start', np.r_[0, np.cumsum(L)[:-1]].astype('i4'))
    me.update(calc_edges=True); a = me.color_attributes.new('color', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[np.broadcast_to(C, (len(V), 3)), np.ones(len(V))].astype('f4').ravel())
    me.polygons.foreach_set('use_smooth', np.ones(len(L), bool)); me.materials.append(material(mat) if isinstance(mat, str) else mat)
    if N is None: me.set_sharp_from_angle(angle=math.radians(angulo))
    else: me.normals_split_custom_set_from_vertices(np.asarray(N, 'f4'))
    return me


def poner(me, M=None, nombre=None):
    o = bpy.data.objects.new(nombre or me.name, me); bpy.context.scene.collection.objects.link(o)
    if M is not None: o.matrix_world = Matrix(np.asarray(M).tolist())
    return o


class Lote:
    """Junta piezas por material y las cuece en una malla por material."""
    def __init__(s, nombre='lote'): s.n, s.d = nombre, {}
    def mas(s, mat, pieza, color='#ffffff', M=None):
        V, F = pieza; V = np.asarray(V, float)
        if M is not None: V = V @ M[:3, :3].T + M[:3, 3]; F = [f[:, ::-1] for f in F] if np.linalg.det(M[:3, :3]) < 0 else F
        C = c(color) if isinstance(color, str) else np.asarray(color, float); s.d.setdefault(mat, []).append((V, F, np.broadcast_to(C, (len(V), 3)))); return s
    def copias(s, mat, pieza, Ms, color='#ffffff', azar=0., rng=None):
        """La pieza repetida en todas las matrices. `color`: uno, o uno por copia."""
        V, F = pieza; Ms = np.asarray(Ms, float)
        if not len(Ms): return s
        n, m = len(Ms), len(V); W = np.einsum('nij,mj->nmi', Ms[:, :3, :3], V) + Ms[:, None, :3, 3]; o = np.arange(n)[:, None, None] * m; C = np.broadcast_to(np.array([c(x) for x in color]) if isinstance(color, (list, tuple)) else c(color) if isinstance(color, str) else np.asarray(color), (n, 3))
        if azar: C = C * (1 + azar * ((rng or np.random.default_rng(1)).random((n, 1)) * 2 - 1))
        s.d.setdefault(mat, []).append((W.reshape(-1, 3), [(f[None] + o).reshape(-1, f.shape[1]) for f in F], np.repeat(C, m, 0))); return s
    def mallas(s):
        r = []
        for mat, q in s.d.items():
            V, C, F3, F4, k = [], [], [], [], 0
            for v, f, col in q:
                V.append(v); C.append(col)
                for g in f: (F3 if g.shape[1] == 3 else F4).append(g + k)
                k += len(v)
            r.append(malla(s.n + ' ' + mat, mat, np.vstack(V), [np.vstack(x) for x in (F3, F4) if x], np.vstack(C)))
        return r
    def cocer(s, M=None): return [poner(m, M) for m in s.mallas()]


def plantar(modelo, Ms):
    for M in Ms:
        for me in modelo: poner(me, M)


# ---- Terreno y plantas -----------------------------------------------------------------------------------------
def dentro(P, margen=.3):
    """Quita los puntos que caerían fuera de la peana, contando sus esquinas redondas."""
    P = [q for q in P] if not isinstance(P, np.ndarray) else P; B = getattr(terreno, 'borde', None)
    if B is None or not len(P): return P
    x0, x1, y0, y1, r = B; Q = np.array([(q[0], q[1]) for q in P], float); r = r + .01; cx, cy = np.clip(Q[:, 0], x0 + r, x1 - r), np.clip(Q[:, 1], y0 + r, y1 - r); ok = np.hypot(Q[:, 0] - cx, Q[:, 1] - cy) < r - margen; return P[ok] if isinstance(P, np.ndarray) else [q for q, k in zip(P, ok) if k]


def terreno(x0, x1, y0, y1, r, alto, color, paso_=.35, z0=-.5, mat='tierra', canto='#2c1a16'):
    """Suelo de la maqueta con esquinas redondas. `alto(x, y)` y `color(x, y, z, pendiente)` en vectores."""
    terreno.borde = (x0, x1, y0, y1, r); nx, ny = int((x1 - x0) / paso_), int((y1 - y0) / paso_); t = np.linspace(0, 1, nx); X = x0 + (x1 - x0) * np.where(t < .1, t * t / .1 * .55 + t * .45, t); d = np.clip(r - (X - x0), 0, r); e = r - np.sqrt(np.maximum(r * r - d * d, 0)); v = np.linspace(0, 1, ny)
    d2 = np.clip(r - (x1 - X), 0, r); e = np.maximum(e, r - np.sqrt(np.maximum(r * r - d2 * d2, 0))); XX = np.repeat(X[:, None], ny, 1); YY = (y0 + e)[:, None] * (1 - v) + (y1 - e)[:, None] * v; Z = alto(XX, YY); h = .2
    pen = np.hypot(alto(XX + h, YY) - alto(XX - h, YY), alto(XX, YY + h) - alto(XX, YY - h)) / (2 * h); C = color(XX, YY, Z, pen); V = np.stack([XX, YY, Z], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(nx - 1), np.arange(ny - 1), indexing='ij'); k = i * ny + j; F = np.stack([k, k + ny, k + ny + 1, k + 1], -1).reshape(-1, 4)
    poner(malla('terreno', mat, V, [F], C.reshape(-1, 3), angulo=80))
    b = np.r_[np.arange(nx) * ny, (nx - 1) * ny + np.arange(1, ny), (np.arange(nx)[::-1][1:]) * ny + ny - 1, np.arange(ny)[::-1][1:]]; B = V[b]; n = len(B); q = 26; u = (np.arange(q + 1) / q)[:, None]; W = np.stack([np.repeat(B[None, :, 0], q + 1, 0), np.repeat(B[None, :, 1], q + 1, 0), B[None, :, 2] * (1 - u) + z0 * u], -1)
    i, j = np.meshgrid(np.arange(q), np.arange(n - 1), indexing='ij'); F = np.stack([i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1], -1).reshape(-1, 4); hondo = B[None, :, 2] - W[..., 2]; K = np.where((hondo < .12)[..., None], c('#4d4230'), c(canto))
    poner(malla('falda', 'tablero', W.reshape(-1, 3), [F], K.reshape(-1, 3), angulo=50))


def hierba(alto, puntos, color, h=.34, hojas=5, rng=None):
    """Césped electrostático: briznas con la normal del suelo."""
    puntos = dentro(puntos, 0.3)
    if not len(puntos): return
    rng = rng or np.random.default_rng(3); n = len(puntos); P = np.repeat(puntos, hojas, 0) + rng.normal(0, .12, (n * hojas, 2)); m = len(P); z = alto(P[:, 0], P[:, 1]); a = rng.random(m) * np.pi; H = h * rng.uniform(.5, 1.25, m); w = .035 + .03 * rng.random(m); L = rng.normal(0, .4, (m, 2)) * H[:, None]; d = np.stack([np.cos(a), np.sin(a)], 1) * w[:, None]
    A = np.c_[P - d, z - .03]; B = np.c_[P + d, z - .03]; D = np.c_[P + L, z + H]; V = np.stack([A, B, D], 1).reshape(-1, 3); e = .3; N = nor(np.c_[-(alto(P[:, 0] + e, P[:, 1]) - alto(P[:, 0] - e, P[:, 1])) / (2 * e), -(alto(P[:, 0], P[:, 1] + e) - alto(P[:, 0], P[:, 1] - e)) / (2 * e), np.ones(m)])
    K = color(P[:, 0], P[:, 1]) * rng.uniform(.9, 1.1, (m, 1)); C = np.stack([K * .93, K * .93, K * 1.1], 1).reshape(-1, 3); poner(malla('hierba', 'hierba', V, [np.arange(m * 3).reshape(-1, 3)], C, np.repeat(N, 3, 0)))


def sembrar(x0, x1, y0, y1, dens, vale, rng):
    """Puntos al azar en el rectángulo que cumplen `vale(x, y)` (probabilidad 0 a 1)."""
    n = int((x1 - x0) * (y1 - y0) * dens); P = np.c_[rng.uniform(x0, x1, n), rng.uniform(y0, y1, n)]; return P[rng.random(n) < vale(P[:, 0], P[:, 1])]


def copa(blobs, n, tam, cols, rng, achata=1.):
    """Follaje de espuma: escamas orientadas con la normal de la bola que las sostiene."""
    B = np.array(blobs, float); w = B[:, 3] ** 2; k = rng.choice(len(B), n, p=w / w.sum()); u = nor(rng.normal(size=(n, 3))); P = B[k, :3] + u * B[k, 3:4] * rng.uniform(.8, 1.08, (n, 1)) * [1, 1, achata]
    o = B[:, :3].mean(0); D = ((P[:, None] - B[None, :, :3]) / [1, 1, achata]); dentro = (np.linalg.norm(D, axis=2) < B[None, :, 3] * .8).any(1); P, u, k = P[~dentro], u[~dentro], k[~dentro]; n = len(P); f = nor(u + rng.normal(0, .6, (n, 3))); x = nor(np.cross(f, rng.normal(size=(n, 3)))); y = np.cross(f, x); s = tam * rng.uniform(.6, 1.3, (n, 1))
    V = np.stack([P - x * s, P - y * s * .6, P + x * s, P + y * s * .6], 1).reshape(-1, 3); N = nor(u * .8 + nor(P - o) * .5 + [0, 0, .15]); Cc = np.array([c(q) for q in cols]); lo, hi = P[:, 2].min(), P[:, 2].max(); C = Cc[(np.clip(fbm(P[:, 0] * 1.1, P[:, 1] * 1.1 + P[:, 2] * 1.3, 4, 2) * 1.6 - .3, 0, .999) * len(Cc)).astype(int)] * (.72 + .5 * ((P[:, 2] - lo) / max(hi - lo, .01)))[:, None] * rng.uniform(.93, 1.07, (n, 1))
    return malla('copa', 'hoja', V, [np.arange(n * 4).reshape(-1, 4)], np.repeat(C, 4, 0), np.repeat(N, 4, 0))


def arbol(tipo, rng, cols=None):
    L = Lote('tronco'); tr = '#6b4a34'; r = rng.uniform
    def ramas(H, R, z0, z1, k, n, ach=.75):
        """Copa irregular: masas alrededor de un eje, más densas arriba."""
        B = []
        for i in range(n): a = i * 2.4 + r(-.3, .3); u = (i + .5) / n; z = z0 + (z1 - z0) * u; d = R * math.sqrt(max(.05, 1 - ((u - .42) / .62) ** 2)) * r(.5, 1.); B.append((d * math.cos(a), d * math.sin(a), z, k * r(.75, 1.2)))
        return B
    if tipo == 'roble': B = ramas(6, 1.5, 1.9, 4.6, .82, 22) + [(0, 0, 3.2, 1.2)]; n, t, k = 2600, .17, cols or ['#56663a', '#65743f', '#465a36']; tope = 2.4
    elif tipo == 'encina': B = ramas(4, 1.9, 1.7, 3.3, .8, 24) + [(0, 0, 2.5, 1.1)]; n, t, k = 2800, .14, cols or ['#46543a', '#55623f', '#3b4a34']; tope = 1.9; tr = '#5a4a3e'
    elif tipo == 'pino': B = [(r(-.3, .3), r(-.3, .3), 5.1, .9)] + [(q * math.cos(a), q * math.sin(a), 5.1 - q * .12 + r(-.12, .2), r(.5, .75)) for a, q in zip(np.arange(16) * 2.4, np.linspace(.6, 1.75, 16))]; n, t, k = 2800, .13, cols or ['#3f5636', '#4d6640', '#354a31']; tope = 4.9
    elif tipo == 'abeto': B = [(r(-.05, .05) + .45 * (1 - (z - .8) / 5.2) * math.cos(z * 9), .45 * (1 - (z - .8) / 5.2) * math.sin(z * 9), z, .24 + .95 * (1 - (z - .8) / 5.2)) for z in np.arange(.8, 5.9, .22)]; n, t, k = 3200, .13, cols or ['#33503a', '#2c4534', '#40603f']; tope = 5.; 
    elif tipo == 'cipres': B = [(r(-.05, .05), r(-.05, .05), z, .5 * math.sin(min(1, (z - .2) / 1.6) * 1.57) * (1 - max(0, (z - 2) / 5.)) + .08) for z in np.arange(.5, 6.6, .24)]; n, t, k = 2400, .11, cols or ['#37502f', '#415c36', '#2e4529']; tope = 1.
    elif tipo == 'olivo': B = ramas(3, 1.05, 1.5, 2.9, .5, 16); n, t, k = 2000, .11, cols or ['#7f8c62', '#929c74', '#677650']; tope = 1.5; tr = '#75655a'
    elif tipo == 'chopo': B = [(r(-.2, .2), r(-.2, .2), z, .3 + .52 * math.sin(max(0, min(1, (z - 1.2) / 5.8)) * 3.14) ** .7 * r(.85, 1.1)) for z in np.arange(1.3, 7., .3)]; n, t, k = 2800, .12, cols or ['#6d7a46', '#7a864c', '#5d6d3f']; tope = 2.
    else: B = [(r(-.5, .5), r(-.5, .5), r(.1, .35), r(.25, .5)) for _ in range(7)]; n, t, k = 700, .1, cols or ['#5c6a3c', '#6c7745', '#4a5a36', '#7d7a4c']; tope = 0
    if tope:
        q = np.array([(r(-.06, .06) * i, r(-.06, .06) * i, tope * i / 4) for i in range(5)]); L.mas('mate', tubo(q, .13 if tipo not in ('olivo', 'encina') else .2, 7), tr)
        for a in np.arange(3) * 2.1 + r(0, 2): L.mas('mate', tubo([q[3], q[3] + [.45 * math.cos(a), .45 * math.sin(a), tope * .22]], .06, 6), tr)
    for b in B: V, F = bola(b[3] * .84, 1); L.mas('mate', (V + b[:3], F), c(k[0]) * .45)
    return [copa(B, int(n * 3.4), t * .55, k, rng)] + L.mallas()


_arb = {}
def bosque(tipo, P, alto, rng, esc=(.8, 1.15), variantes=3, cols=None):
    """Planta el árbol en los puntos P (x, y), con giro y talla al azar."""
    P = dentro(P, 1.2)
    if not len(P): return
    q = (tipo, str(cols))
    w = TIEMPO['viento']
    if q not in _arb:
        _arb[q] = [arbol(tipo, rng, cols) for _ in range(variantes)]
        for me in [x for y in _arb[q] for x in y] if w else []: n = len(me.vertices); V = np.empty(n * 3, 'f4'); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3); z = np.maximum(V[:, 2], 0); V[:, 0] = V[:, 0] * (1 + .12 * w * z / 3) + w * .055 * z ** 1.9; V[:, 2] -= w * .012 * z ** 2; me.vertices.foreach_set('co', V.ravel()); me.update()
    for p in P: z = float(alto(np.array([p[0]]), np.array([p[1]]))[0]); plantar(_arb[q][rng.integers(variantes)], [T(p[0], p[1], z - .05) @ Rz(rng.uniform(-14, 14) if w else rng.uniform(0, 360)) @ S(rng.uniform(*esc))])


def rocas(L, P, alto, rng, esc=(.3, 1.), color='#857b6b', mat='roca'):
    """Peñas de caras partidas, medio enterradas."""
    P = dentro(P, .4 + esc[1] * 1.15)
    if not len(P): return
    if not hasattr(rocas, 'tipos'):
        rocas.tipos = []; r = np.random.default_rng(77)
        for _ in range(9):
            V, F = bola(1., 3); V = V.copy()
            for n in nor(r.normal(size=(15, 3))): e = np.maximum(V @ n - r.uniform(.5, .82), 0); V -= e[:, None] * n
            rocas.tipos.append((V * (1 + .05 * (fbm(V[:, 0] * 4, V[:, 1] * 4 + V[:, 2] * 5, 2) - .5))[:, None], F))
    Ms = [[] for _ in rocas.tipos]
    for p in P: k = rng.uniform(*esc) ** 1.3; z = float(alto(np.array([p[0]]), np.array([p[1]]))[0]); Ms[rng.integers(9)].append(T(p[0], p[1], z - k * .1) @ Rz(rng.uniform(0, 360)) @ Rx(rng.uniform(-14, 14)) @ S(k, k * rng.uniform(.65, 1), k * rng.uniform(.5, .9)))
    for t, q in zip(rocas.tipos, Ms): L.copias(mat, t, q, color, .16, rng)


def humo(P, r, rng, color='#d8cfc8'):
    L = Lote('humo')
    for p, k in zip(P, r): V, F = bola(1., 3); s = rng.random() * 50; V = V * (1 + .5 * (fbm(V[:, 0] * 2. + s, V[:, 1] * 2. + V[:, 2] * 3, 1) - .5) + .2 * (fbm(V[:, 0] * 6 + s, V[:, 1] * 6 + V[:, 2] * 9, 4) - .5))[:, None]; L.mas('algodon', (V * k, F), c(color) * rng.uniform(.85, 1.1), T(*p) @ Rz(rng.uniform(0, 360)))
    L.cocer()


# ---- Peana, luz, cámara ------------------------------------------------------------------------------------------
def peana(L, x0, x1, y0, y1, r, z1=-.5, alto=1.6, color='#24130f'):
    """Zócalo de nogal con filete de latón. La maqueta entera queda dentro."""
    L.mas('tablero', losa(x0 - .55, x1 + .55, y0 - .55, y1 + .55, r + .55, z1 - alto, z1, .18, 16), color); L.mas('laton', losa(x0 - .2, x1 + .2, y0 - .2, y1 + .2, r + .2, z1 - .02, z1 + .1, .03, 16), '#c79a55'); return z1 - alto


def estudio(zs, sol=(40, -48), f=1., calido='#ffeacd', ambiente=.62, contra=.8, noche=False):
    """Mesa invisible que solo recoge la sombra, cielo de estudio neutro, sol y contraluz suaves."""
    e = bpy.context.scene; w = bpy.data.worlds.new('m'); e.world = w; w.use_nodes = True; nt = w.node_tree; N, K = nt.nodes.new, nt.links.new; bg = nt.nodes['Background']; s = N('ShaderNodeSeparateXYZ'); K(N('ShaderNodeTexCoord').outputs['Generated'], s.inputs[0]); r = N('ShaderNodeValToRGB'); K(s.outputs['Z'], r.inputs[0]); cr = r.color_ramp
    cols = ('#1a1420', '#2c2436', '#39405c', '#2a3350') if noche else ('#3a2c30', '#b9a79c', '#dfe0e2', '#f4f6fb'); cr.elements[0].position, cr.elements[0].color = 0., (*c(cols[0]), 1); cr.elements[1].position, cr.elements[1].color = 1., (*c(cols[3]), 1)
    for p, q in ((.05, cols[1]), (.35, cols[2])): z = cr.elements.new(p); z.color = (*c(q), 1)
    K(r.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = ambiente
    def solar(el, az, en, col, ang): l = bpy.data.lights.new('sol', 'SUN'); l.energy, l.color, l.angle = en, tuple(c(col)), math.radians(ang); o = bpy.data.objects.new('sol', l); d = Vector((math.cos(math.radians(el)) * math.sin(math.radians(az)), -math.cos(math.radians(el)) * math.cos(math.radians(az)), math.sin(math.radians(el)))); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y'); e.collection.objects.link(o)
    solar(sol[0], sol[1], 4.3 * f, calido, 2.); solar(26, 150, 1.5 * f * contra, '#ffd9b8' if not noche else '#8fa4d8', 9.)
    g = bpy.data.meshes.new('mesa'); g.from_pydata([(-400, -400, zs), (400, -400, zs), (400, 400, zs), (-400, 400, zs)], [], [(0, 1, 2, 3)]); o = poner(g); o.is_shadow_catcher = True


def foco(x, y, z, w, color='#ffcf8a', r=.3):
    l = bpy.data.lights.new('foco', 'POINT'); l.energy, l.color, l.shadow_soft_size = w, tuple(c(color)), r; o = bpy.data.objects.new('foco', l); o.location = x, y, z; bpy.context.scene.collection.objects.link(o)


def camara(centro, ancho, az=-12., el=13., lente=50., cx=.665, cy=.5, desen=(4., 30.), foco_=None, W=2000, H=1000):
    """`ancho`: metros que abarca el cuadro entero a la altura de `centro`, que cae en (cx, cy) de la imagen.
    `desen`: píxeles de desenfoque a tantos metros del plano nítido."""
    k = bpy.data.cameras.new('cam'); o = bpy.data.objects.new('cam', k); e = bpy.context.scene; e.collection.objects.link(o); e.camera = o; D = ancho * lente / 36; a, b = math.radians(az), math.radians(el); d = Vector((math.cos(b) * math.sin(a), -math.cos(b) * math.cos(a), math.sin(b))); p = Vector(centro) + d * D; o.location = p; o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    k.lens, k.sensor_width, k.sensor_fit = lente, 36., 'HORIZONTAL'; k.shift_x = -(cx - .5); k.shift_y = -(.5 - cy) * H / W; k.clip_start, k.clip_end = 1., 2000.; k.dof.use_dof = True; f = D if foco_ is None else (Vector(foco_) - p).dot(-d); k.dof.focus_distance = f; ap = desen[0] / (W / ancho) / (desen[1] / f); k.dof.aperture_fstop = max(.0005, lente / 1000 / ap); return o


def motor(W, H, muestras, hilos=2):
    e = bpy.context.scene; e.render.engine = 'CYCLES'; k = e.cycles; k.device = 'CPU'; k.samples = muestras; k.use_adaptive_sampling = True; k.adaptive_threshold = .025; k.use_denoising = True; k.denoiser = 'OPENIMAGEDENOISE'; k.max_bounces = 6; k.diffuse_bounces = 3; k.glossy_bounces = 3; k.transparent_max_bounces = 10; k.caustics_reflective = k.caustics_refractive = False; k.sample_clamp_indirect = 6.; k.blur_glossy = .5
    r = e.render; r.threads_mode, r.threads = 'FIXED', hilos; r.resolution_x, r.resolution_y = W, H; r.film_transparent = True; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.image_settings.color_depth = '16'; e.view_settings.view_transform = os.environ.get('VISTA', 'Filmic'); e.view_settings.look = os.environ.get('LOOK', 'High Contrast'); e.view_settings.exposure = float(os.environ.get('EV', .1)); r.use_persistent_data = False


# ---- Vía, catenaria, trenes ------------------------------------------------------------------------------------------
class Via:
    """Línea en el espacio recorrida por longitud. El morro de un tren mira hacia s decreciente."""
    def __init__(s, P, suave=True):
        P = np.asarray(P, float)
        if suave:
            n = len(P); Q = []; g = lambda j: P[j] if 0 <= j < n else (2 * P[0] - P[1] if j < 0 else 2 * P[-1] - P[-2])
            for i in range(n - 1):
                a, b, d, e = g(i - 1), g(i), g(i + 1), g(i + 2)
                for u in np.linspace(0, 1, 40, endpoint=False): Q.append(.5 * (2 * b + (d - a) * u + (2 * a - 5 * b + 4 * d - e) * u * u + (3 * b - a - 3 * d + e) * u ** 3))
            P = np.array(Q + [P[-1]])
        l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; n = max(4, int(l[-1] / .25)); t = np.linspace(0, l[-1], n); s.P = np.stack([np.interp(t, l, P[:, i]) for i in range(3)], 1); s.L = l[-1]; s.t = t
    def en(s, d):
        d = np.asarray(d, float); p = np.stack([np.interp(d, s.t, s.P[:, i]) for i in range(3)], -1); i = np.clip(d, 0, s.L); a = np.stack([np.interp(i + .4, s.t, s.P[:, k]) - np.interp(i - .4, s.t, s.P[:, k]) for k in range(3)], -1); t = nor(a); p = p + t * (d - i)[..., None] if np.ndim(d) else p + t * float(d - i); return p, t
    def marco(s, d, lado=0., z=0.):
        """x = a la derecha de la marcha, y = marcha, z = arriba."""
        p, t = s.en(float(d)); m = np.eye(4); l = nor(np.cross(t, (0, 0, 1))); m[:3, 0], m[:3, 1], m[:3, 2] = l, t, np.cross(l, t); m[:3, 3] = p + l * lado + np.array([0, 0, z]); return m
    def dist(s, x, y):
        """Distancia en planta y cota de la vía más cercana."""
        x, y = np.asarray(x, float), np.asarray(y, float); q = s.P[::4]; f = x.ravel(), y.ravel(); d = np.empty(x.size); h = np.empty(x.size)
        for a in range(0, x.size, 20000): D = (f[0][a:a + 20000, None] - q[None, :, 0]) ** 2 + (f[1][a:a + 20000, None] - q[None, :, 1]) ** 2; i = D.argmin(1); d[a:a + 20000] = np.sqrt(D[np.arange(len(i)), i]); h[a:a + 20000] = q[i, 2]
        return d.reshape(x.shape), h.reshape(x.shape)
    def tramo(s, a=0, b=None, paso_=.5): b = s.L if b is None else b; return s.en(np.linspace(a, b, max(3, int((b - a) / paso_))))[0]


def via(L, v, a=0., b=None, e=1., balasto=True, rng=None, traviesa='#c9b9a0', carril=True, ancho=1.):
    """Carriles, traviesas, sujeciones y balasto. `e`: escala (vía de trenecito)."""
    rng = rng or np.random.default_rng(5); b = v.L if b is None else b; P = v.tramo(a, b, .4 * max(e, .5)); d = np.arange(a + .3 * e, b, .62 * e); Ms = np.array([v.marco(q) @ T(0, 0, -.27 * e) @ S(e) for q in d]); L.copias('tabla' if traviesa == 'madera' else 'hormigon', caja(2.5, .27, .2, .035), Ms, '#7a5238' if traviesa == 'madera' else traviesa, .15, rng)
    for s in (-1, 1):
        L.mas('hierro', barrido(np.array([(-.065, -.17), (.065, -.17), (.065, -.14), (.02, -.12), (.02, -.05), (.036, -.04), (.036, 0), (-.036, 0), (-.036, -.04), (-.02, -.05), (-.02, -.12), (-.065, -.14)]) * e + [s * .754 * e, 0], P), '#5e4438'); L.mas('acero', barrido(np.array([(-.036, -.012), (.036, -.012), (.036, .006), (-.036, .006)]) * e + [s * .754 * e, 0], P), '#e9e4dc')
        for q in (-1, 1): L.copias('hierro', caja(.11, .13, .06, .02), Ms @ T(s * .754 + q * .12, 0, .13), '#57392c')
    if balasto:
        n = 9; x = np.linspace(-1, 1, n); pf = np.stack([x * 2.35 * ancho, np.where(np.abs(x) < .72, -.2, -.2 - (np.abs(x) - .72) / .28 * .62)], 1) * e; V, F = barrido(pf, P, cerrado=False); V[:, 2] += (fbm(V[:, 0] * 3, V[:, 1] * 3, 8) - .5) * .09 * e; L.mas('balasto', (V, [F[0]]), '#8d7f72')
        m = int((b - a) / e * 46); t = rng.uniform(a, b, m); l = rng.uniform(-2.35, 2.35, m) * ancho; z = np.where(np.abs(l) < 1.69 * ancho, -.19, -.19 - (np.abs(l) / ancho - 1.69) / .66 * .6); p, tg = v.en(t); lat = nor(np.cross(tg, (0, 0, 1))); Q = p + lat * (l * e)[:, None] + np.stack([0 * z, 0 * z, z * e], 1); sc = rng.uniform(.06, .13, m) * e; an = rng.uniform(0, 6.28, (m, 2)); M = np.zeros((m, 4, 4)); ca, sa, cb, sb = np.cos(an[:, 0]), np.sin(an[:, 0]), np.cos(an[:, 1]), np.sin(an[:, 1])
        M[:, 0, 0], M[:, 0, 1], M[:, 0, 2] = ca, -sa * cb, sa * sb; M[:, 1, 0], M[:, 1, 1], M[:, 1, 2] = sa, ca * cb, -ca * sb; M[:, 2, 1], M[:, 2, 2] = sb, cb; M[:, :3, :3] *= sc[:, None, None]; M[:, :3, 3] = Q; M[:, 3, 3] = 1; L.copias('balasto', bola(1., 0), M, [['#9d8f80', '#857768', '#b3a594', '#6f6359'][i] for i in rng.integers(0, 4, m)], .2, rng)


def _mensula(L, M, x, lado, color='#a9b0b2'):
    """Ménsula tubular trianguladora con aisladores y brazo de atirantado. Vía en el origen, poste en x."""
    g = lambda *p: (M @ np.array([*p, 1.]))[:3]; L.mas('hierro', tubo([g(x, 0, 6.75), g(-.05 * lado, 0, 6.8)], .032, 8), color); L.mas('hierro', tubo([g(x, 0, 5.35), g(.1 * lado, 0, 6.75)], .036, 8), color); L.mas('hierro', tubo([g(x * .52, 0, 6.08), g(-.35 * lado, 0, 5.72)], .024, 7), color); L.mas('hierro', tubo([g(-.3 * lado, 0, 5.72), g(.55 * lado, 0, 5.5), g(0, 0, 5.34)], .016, 6), color)
    for z0, z1 in ((6.755, 6.77), (5.49, 5.72)):
        a, b = np.array(g(x - lado * .22, 0, z0)), np.array(g(x - lado * .62, 0, z1)); Q, l = hacia(a, b); L.mas('lucido', torno([(.035, 0)] + [(r_, l * (i + .5 * j) / 6) for i in range(6) for j, r_ in enumerate((.085, .04))] + [(.035, l)], 12), '#5a2f24', Q)


def catenaria(L, v, S_, lado=1, tipo='av', dos=False):
    """Catenaria española. `av`: CR-220, postes de perfil en H y ménsula tubular, un hilo de contacto. `3kv`: postes de celosía y dos hilos.
    Contacto a 5,3 m y sustentador a 6,7 m, con péndolas."""
    gris = '#a9b0b2'
    for s in S_:
        M = v.marco(s); x = lado * 3.15; L.mas('hormigon', caja(.8, .8, .8, .05), '#a89f92', M @ T(x, 0, -.62))
        if tipo == 'av': L.mas('hierro', caja(.24, .014, 8.2, .003, True), gris, M @ T(x, 0, -.25)); [L.mas('hierro', caja(.018, .24, 8.2, .004, True), gris, M @ T(x + q * .12, 0, -.25)) for q in (-1, 1)]
        else:
            for a in (-1, 1):
                for b in (-1, 1): L.mas('hierro', caja(.06, .06, 8.2, .008, True), gris, M @ T(x + a * .17, b * .13, -.25))
                L.mas('hierro', tubo(np.array([(M @ np.array([x + (.17 if i % 2 else -.17), a * .13, -.1 + i * .38, 1]))[:3] for i in range(21)]), .014, 4), gris)
        _mensula(L, M, x, lado, gris); L.mas('hierro', caja(.3, .3, .03, .005), gris, M @ T(x, 0, 7.96)); L.mas('hierro', caja(.5, .06, .06, .01), gris, M @ T(x + lado * .25, 0, 7.5)); L.mas('lucido', cil(.05, .22, 8), '#5a2f24', M @ T(x + lado * .45, 0, 7.5))
    for a, b in zip(S_[:-1], S_[1:]):
        t = np.linspace(0, 1, 17); q = v.en(a + (b - a) * t)[0]; h1 = q + [0, 0, 5.33]; h2 = q + np.c_[0 * t, 0 * t, 6.75 - .85 * 4 * t * (1 - t)]; lt = nor(np.cross(v.en(a + (b - a) * t)[1], (0, 0, 1)))
        for o in ((-.02, .02) if tipo == '3kv' else (0,)): L.mas('hierro', tubo(h1 + lt * o, .011, 5), '#8a5a3c')
        L.mas('hierro', tubo(h2, .012, 5), '#8a6a50'); L.mas('hierro', tubo(q + lt * lado * 3.6 + [0, 0, 7.72] - np.c_[0 * t, 0 * t, .35 * 4 * t * (1 - t)], .012, 5), '#8a8f92'); [L.mas('hierro', tubo([h1[i], h2[i]], .006, 4), '#8a6a50') for i in range(1, 16)]


_mt = {}
def _mat_tren(clase, lib, extremo, tinte=None):
    from _malla import CLASES
    ap = (clase == 'faro' and extremo != 'D') or (clase == 'piloto' and extremo != 'T'); k = (clase, lib, ap, tinte)
    if k in _mt: return _mt[k]
    d = CLASES[clase]; m = bpy.data.materials.new('tren ' + clase); m.use_nodes = True; nt = m.node_tree; p = nt.nodes['Principled BSDF']; a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'color'; sal = a.outputs['Color']
    if d.get('textura'):
        im = bpy.data.images.load(lib, check_existing=True); im = tenir(im, tinte) if tinte else im; t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; x = nt.nodes.new('ShaderNodeVectorMath'); x.operation = 'MULTIPLY'; nt.links.new(t.outputs['Color'], x.inputs[0]); nt.links.new(sal, x.inputs[1]); sal = x.outputs[0]
    if clase in ('carroceria', 'mate', 'satinado'): sal = _nevar(nt, sal, .7)
    nt.links.new(sal, p.inputs['Base Color']); p.inputs['Roughness'].default_value, p.inputs['Metallic'].default_value = d['rugosidad'], d['metal']
    if clase == 'carroceria': p.inputs['Coat Weight'].default_value, p.inputs['Coat Roughness'].default_value = .6, .06
    if d.get('transparente'): p.inputs['Alpha'].default_value = d['opacidad']
    if 'emision' in d and not ap: p.inputs['Emission Color'].default_value = (*((1., .72, .36) if clase == 'interior_luz' else (1., .86, .6) if clase == 'faro' else d['emision']), 1); p.inputs['Emission Strength'].default_value = {'faro': 30., 'piloto': 8., 'interior_luz': 9., 'luz_puerta': .6}[clase]
    _mt[k] = m; return m


def tenir(im, tinte):
    """Otra decoración a partir de la misma lámina: (fondo, dibujo) según la luminosidad."""
    k = os.path.basename(im.filepath) + str(tinte)
    if k in bpy.data.images: return bpy.data.images[k]
    q = np.empty(len(im.pixels), 'f4'); im.pixels.foreach_get(q); q = q.reshape(-1, 4); g = q[:, :3] @ [.2, .5, .3]; u = np.clip((g - .12) / .3, 0, 1)[:, None]; srgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.; q[:, :3] = srgb(tinte[0]) * (1 - u) + srgb(tinte[1]) * u
    n = bpy.data.images.new(k, *im.size, alpha=False); n.pixels.foreach_set(q.ravel()); n.pack(); return n


_vivos = []                                                # evita que se reutilicen los id de las hojas movidas
def tren(serie, librea, v, s0, coches=3, e=1., nivel='cerca', fin=False, alreves=False, tinte=None, z=0., carga=1., pantos=True, formacion=None, abre=None):
    """Tren del juego con el morro en s0 y la cola hacia s creciente (al revés, hacia s decreciente)."""
    import ver
    from exportar import leer, matriz, matrices
    base = os.path.join(MODELOS, serie); ficha = json.load(open(base + '/ficha.json')); cab, ma = leer(f'{base}/{nivel}.malla'); lib = os.path.abspath(f'{base}/libreas/{librea}.webp'); por = {q['id']: q for q in ficha['vehiculos']}; F = ficha['formacion']
    if formacion: F = [F[i] for i in formacion]
    elif fin: F = F[:coches - 1] + F[-1:]
    else: F = F[:coches]
    sen = -1. if alreves else 1.; mallas = {}
    def marco(d):
        p, t = v.en(s0 + sen * d * e); t = t * sen; m = np.eye(4); x = nor(np.cross((0, 0, 1), t)); m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = x, np.cross(t, x), t, p + [0, 0, z]; return m
    def cuerda(a, L):
        p = marco(a + L * .16)[:3, 3]; q = marco(a + L * .84)[:3, 3]; t = nor(q - p); x = nor(np.cross((0, 0, 1), t)); m = np.eye(4); m[:3, 0], m[:3, 1], m[:3, 2] = x * e, np.cross(t, x) * e, t * e; m[:3, 3] = p - t * L * .16 * e; return m @ T(0, 0, -a)
    def pon(grupos, M, ext, nom):
        for g in grupos:
            k = (id(g['P']), ext if g['clase'] in ('faro', 'piloto') else '')
            if k not in mallas:
                P, Fa = g['P'], g['F']; me = bpy.data.meshes.new(nom); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.astype('f4').ravel()); me.loops.add(Fa.size); me.loops.foreach_set('vertex_index', Fa.ravel().astype('i4')); me.polygons.add(len(Fa)); me.polygons.foreach_set('loop_start', np.arange(0, Fa.size, 3, dtype='i4'))
                if g['U'] is not None: q = g['U'][Fa.ravel()].copy(); q[:, 1] = 1 - q[:, 1]; me.uv_layers.new(name='uv').data.foreach_set('uv', q.astype('f4').ravel())
                me.color_attributes.new('color', 'BYTE_COLOR', 'POINT').data.foreach_set('color_srgb', np.c_[g['C'], np.ones(len(P))].astype('f4').ravel()); me.update(calc_edges=True); me.validate(clean_customdata=False); me.normals_split_custom_set_from_vertices(g['N'].astype('f4')); me.materials.append(_mat_tren(g['clase'], lib, ext, tinte)); mallas[k] = me
            poner(mallas[k], M, nom)
    a = 0.; pla = sum(bool(por[q['vehiculo']].get('contenedores')) for q in F); usados = int(carga * 3 * pla + .5); ind = col = 0
    for n, q in enumerate(F):
        vid = q['vehiculo']; Lg = por[vid]['largo']; A = cuerda(a, Lg); gi = bool(q.get('girado')); M = A @ matriz(dict(z=a + (Lg if gi else 0), giro=180 if gi else 0)); ext = 'D' if n == 0 else 'T' if n == len(F) - 1 else ''; cupo = 0
        if por[vid].get('contenedores'): ind += 1; ac = int(ind * usados / pla + .5); cupo = ac - col; col = ac
        pon(ma[vid], M, ext, vid)
        for i in cab['vehiculos'][vid]['instancias']:
            if i.get('cupo') and not (cupo and i['cupo'] & (1 << (cupo - 1))): continue
            f = 0.
            if 'panto' in i: p = q.get('pantos', []); f = 1. if pantos and i['panto'] < len(p) and p[i['panto']] == 'arriba' else 0.
            X = M
            if i.get('union'):
                if n == len(F) - 1 or q.get('acople') or (q.get('sinRodal') and (i.get('bogie') or i.get('radio'))): continue
                X = marco(a + (0 if gi else Lg)) @ S(e) @ T(0, 0, 0) if False else None; u = a + (Lg if gi else 0) - (Lg if gi else 0); m = marco(u); X = m @ S(e)
            for nn, B in matrices(i, f):
                gr = ma[nn]
                if abre and n in abre and '~puerta' in nn and nn[-1] == abre[n][0]:      # {vehículo: (lado, z de la puerta, hoja -, hoja +)} en metros
                    lado, zp, dm, dp = abre[n]; k = -dm if '~puerta-' in nn else dp; gr = []
                    for g in ma[nn]: P = g['P'].copy(); c_ = np.abs(P[:, 2] - zp) < 1.; P[c_, 2] += k; P[c_, 0] += .075 * np.sign(P[c_, 0]); gr.append(dict(g, P=P))
                    _vivos.append(gr)
                pon(gr, X @ B, ext, nn)
        a += Lg + q.get('hueco', ficha.get('separacion', .5))
    return a * e


# ---- Rótulos ------------------------------------------------------------------------------------------------------
def _a_malla(obs, mat, M, color):
    dg = bpy.context.evaluated_depsgraph_get()
    for o in obs:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); n = len(me.vertices); V = np.empty(n * 3, 'f4'); me.vertices.foreach_get('co', V); W = np.array(o.matrix_world); V = np.c_[V.reshape(-1, 3), np.ones(n)] @ W.T; yield V[:, :3], me
def _plano(obs, M, alto, color, ancla, grueso=.03, ancho=None):
    q = list(_a_malla(obs, None, M, color)); A = np.vstack([v for v, _ in q]); lo, hi = A.min(0), A.max(0); k = alto / (hi[1] - lo[1]) if ancho is None else ancho / (hi[0] - lo[0]); ox = {'centro': (lo[0] + hi[0]) / 2, 'izq': lo[0]}[ancla]; oy = (lo[1] + hi[1]) / 2; M = np.asarray(M)
    for (v, me) in q:
        W = np.c_[(v[:, 0] - ox) * k, -np.maximum(v[:, 2] - lo[2], 0) * 0 - .01 - .0 * v[:, 2], (v[:, 1] - oy) * k]; W = W @ M[:3, :3].T + M[:3, 3]; me.vertices.foreach_set('co', W.astype('f4').ravel()); me.materials.clear(); a = me.color_attributes.new('color', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.tile([*c(color), 1.], (len(W), 1)).astype('f4').ravel()); me.materials.append(material('lucido')); me.update(); poner(me)
    for o in obs: bpy.data.objects.remove(o)
    return (hi[0] - lo[0]) * k


def texto(M, cadena, alto, color=CREMA, ancla='centro', fuente='barlow-latin-600-normal'):
    """Letras planas en el plano xz mirando a -y, centradas en el origen."""
    r = os.path.abspath(os.path.join(PROY, 'dist', 'red', 'fonts', fuente + '.woff2')); k = bpy.data.curves.new('t', 'FONT'); k.body = cadena; k.font = bpy.data.fonts.load(r, check_existing=True); k.resolution_u = 4; o = bpy.data.objects.new('t', k); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update(); return _plano([o], M, alto, color, ancla)


def logo(M, alto, color=CREMA, solo=None, ancla='centro'):
    """Marca de ten fe del propio juego (media/tenfe-2027.svg). `solo`: 'galleta' para el emblema."""
    a = set(bpy.data.objects); t = open(os.path.join(PROY, 'dist', 'red', 'media', 'tenfe-2027.svg')).read(); e = re.search(r'<path id="e" d="([^"]+)"/>', t)[1]; t = t.replace('<use href="#e" x="182"/>', f'<path transform="translate(182 0)" d="{e}"/>'); r = os.path.join(tempfile.gettempdir(), f'tenfe-{os.getpid()}.svg'); open(r, 'w').write(t); bpy.ops.import_curve.svg(filepath=r); os.remove(r); bpy.context.view_layer.update(); n = [o for o in bpy.data.objects if o not in a]
    if solo == 'galleta': x = sorted(n, key=lambda o: min((o.matrix_world @ Vector(p))[0] for p in o.bound_box)); [bpy.data.objects.remove(o) for o in x[1:]]; n = x[:1]
    return _plano(n, M, alto, color, ancla)


# ---- Edificios y gente --------------------------------------------------------------------------------------------
def ventana(L, M, w=.7, h=1., marco='#fbf4e6', contra=None, luz=False, arco=False):
    """En el plano xz, mirando a -y, con el centro del alféizar en el origen."""
    L.mas('luzsuave' if luz else 'esmalte', caja(w, .04, h, .01, True), '#ffb65c' if luz else '#3a3446', M @ T(0, -.0, 0)); g = .07
    for x in (-w / 2, 0, w / 2): L.mas('mate', caja(g if x else g * .6, .12, h + g, .015, True), marco, M @ T(x, -.03, 0))
    for z in (0, h * .55, h): L.mas('mate', caja(w + g, .12, g if z != h * .55 else g * .6, .015), marco, M @ T(0, -.03, z))
    L.mas('piedra', caja(w + .34, .26, .1, .025), '#d9c7a8', M @ T(0, -.08, -.08))
    if contra:
        for s in (-1, 1):
            L.mas('pintura', caja(w * .5, .07, h + .05, .02, True), contra, M @ T(s * (w * .78), -.07, 0))
            for k in range(4): L.mas('pintura', caja(w * .36, .05, h * .12, .015), c(contra) * .72, M @ T(s * (w * .78), -.1, h * (.16 + .23 * k)))


TEJA = ['#b5714c', '#a5623f', '#c08660', '#96573a', '#b98b68', '#8a5440', '#c79a74', '#ad6a46']
def tejado(L, M, w, d, pend, color, rng, vuelo=.45, paso_=.27):
    """Faldón de teja curva que cae hacia -y desde la cumbrera en el origen, con cada teja de su hornada."""
    l = (d + vuelo) / math.cos(math.radians(pend)); W = w + vuelo * 1.1; n, m = int(W / paso_), max(3, int(l / .46)); R = M @ Rx(pend); L.mas('mate', caja(W, l, .14, .02), '#6b4636', R @ T(0, -l / 2, -.07)); a = np.linspace(0, np.pi, 6); lt = l / m; q = np.stack([np.cos(a), np.sin(a)], 1); r = paso_ * .48
    V = np.array([(x * r, 0, z * r) for x, z in q] + [(x * r * .86, -lt * 1.14, z * r * .86 + .03) for x, z in q] + [(x * r * .7, -lt * 1.14, z * r * .5 + .005) for x, z in q]); F = np.array([[i + 1, i, i + 6, i + 7] for i in range(5)] + [[i + 7, i + 6, i + 12, i + 13] for i in range(5)]); i, j = np.meshgrid(np.arange(n), np.arange(m), indexing='ij'); N = n * m; Ms = np.repeat(np.eye(4)[None], N, 0); Ms[:, 0, 3] = (-W / 2 + (i + .5) * W / n).ravel() + rng.normal(0, .012, N); Ms[:, 1, 3] = -(j * lt).ravel() + rng.normal(0, .025, N); Ms[:, 2, 3] = rng.uniform(0, .018, N); g = rng.normal(0, .025, N); Ms[:, 0, 1], Ms[:, 1, 0] = -g, g
    K = np.array([c(k) for k in TEJA]); u = np.clip(fbm(i.ravel() * .13 + rng.random() * 50, j.ravel() * .2, 3, 2) * .7 + rng.random(N) * .5 - .1, 0, .999); C = K[(u * len(K)).astype(int)] * .55 + c(color) * .45; C = C * (1 - .25 * (fbm(i.ravel() * .3, j.ravel() * .4 + w, 9, 2) > .62))[:, None]; L.copias('teja', (V, [F]), R @ Ms, C, .1, rng)
    L.copias('tabla', caja(.1, vuelo + .1, .12, .01), [M @ T(-w / 2 + .2 + k * .6, -(d + vuelo * .45), -math.tan(math.radians(pend)) * (d + vuelo * .45) - .2) @ Rx(pend) for k in range(int((w - .2) / .6) + 1)], '#6a4630')


def cumbrera(L, M, w, color, rng):
    a = np.linspace(-.3, np.pi + .3, 7); n = int(w / .42) + 1; V = np.array([(x, .15 * math.cos(t), .15 * math.sin(t)) for x in (-.25, .25) for t in a]); F = np.array([[i, i + 1, i + 8, i + 7] for i in range(6)]); L.copias('teja', (V, [F]), [M @ T(-w / 2 + (i + .5) * w / n, 0, .02 + .02 * (i % 2)) for i in range(n)], [TEJA[i] for i in rng.integers(0, 8, n)], .1, rng)


def balcon(L, M, w, marco, contra, luz):
    """Puerta balconera con losa de piedra y barandilla de forja."""
    ventana(L, M @ T(0, 0, .08), w, 2., marco, contra, luz); L.mas('piedra', caja(w + .7, .65, .13, .03), '#cdbd9f', M @ T(0, -.3, 0)); q = (w + .6) / 2
    for z in (.12, .95): L.mas('hierro', tubo([(-q, 0, z), (-q, -.58, z), (q, -.58, z), (q, 0, z)], .022, 5), '#26222a', M)
    L.copias('hierro', caja(.02, .02, .85, .004, True), [M @ T(x, -.58, .1) for x in np.arange(-q, q + .01, .13)], '#26222a')


def casa(L, M, w=8., d=7., h=5.8, pend=20, muro=None, teja=None, rng=None, contra=None, luz=.12, chimenea=True, puerta=True, zocalo='#b9a88a', piedra=None, balcones=True):
    """Casa de pueblo a escala real: dos plantas encaladas o de mampostería, esquinas de sillar, balcón de forja."""
    rng = rng or np.random.default_rng(1); muro = muro or ['#e9e0cf', '#e3d3b6', '#f0eadd', '#dcc7a2', '#e6d6c0', '#d9bf9a'][rng.integers(6)]; teja = teja or ['#a5623f', '#b0714c', '#9a5c40'][rng.integers(3)]; contra = contra or ['#4c5a4a', '#5a3a30', '#45586a', '#6e4a34'][rng.integers(4)]; piedra = rng.random() < .28 if piedra is None else piedra; k = math.tan(math.radians(pend)) * d / 2; mt = 'mamposteria' if piedra else 'muro'; muro = '#c2ad8a' if piedra else muro
    L.mas(mt, caja(w, d, h, .03, True), muro, M); L.mas('piedra', caja(w + .08, d + .08, .7, .03, True), zocalo, M)
    for s in (-1, 1):
        x0, x1 = (-w / 2, -w / 2 + .25) if s < 0 else (w / 2 - .25, w / 2); L.mas(mt, anillos([[(x, -d / 2, h - .05), (x, d / 2, h - .05), (x, 0, h + k)] for x in (x0, x1)]), muro, M)
        for q in (-1, 1): L.copias('piedra', caja(.5, .5, .3, .025), [M @ T(s * (w / 2 - .2 + .07 * (i % 2)), q * (d / 2 - .2 + .07 * ((i + 1) % 2)), .9 + i * .32) for i in range(int((h - 1) / .32))], '#c9b794', .1, rng)
    C = M @ T(0, 0, h + k + .1); tejado(L, C, w, d / 2, pend, teja, rng); tejado(L, C @ Rz(180), w, d / 2, pend, teja, rng); cumbrera(L, C @ T(0, 0, .08), w + .4, teja, rng); pisos = max(1, int(h / 2.7))
    for g, a, b in ((0, w, d), (180, w, d), (90, d, w), (-90, d, w)):
        n = max(1, int(a / 2.5)); R = M @ Rz(g)
        for p in range(pisos):
            for i in range(n):
                x = (i - (n - 1) / 2) * a / n; B = R @ T(x, -b / 2 - .01, 1.05 + p * 2.75)
                if puerta and p == 0 and g in (0, -90) and i == n // 2:
                    B = R @ T(x, -b / 2 - .03, .05); L.mas('tabla', caja(1.15, .1, 2.15, .02, True), contra, B); [L.mas('piedra', caja(.24, .16, 2.3, .03, True), '#c9b794', B @ T(s * .7, 0, 0)) for s in (-1, 1)]; L.mas('piedra', caja(1.75, .18, .32, .03), '#c9b794', B @ T(0, 0, 2.4)); L.mas('piedra', caja(1.7, .6, .14, .03), '#b9a88a', B @ T(0, -.25, 0)); continue
                l = rng.random() < luz
                if balcones and p == 1 and g in (0, -90) and i == n // 2: balcon(L, R @ T(x, -b / 2 - .01, 3.05), .95, '#e9e2d4', contra, l); continue
                ventana(L, B, .82, 1.2, '#e9e2d4', contra if rng.random() < .8 else None, l)
    if chimenea: B = M @ T(w * .27, d * .16, h + k * .5); L.mas('muro', caja(.7, .7, k + 1.1, .03, True), muro, B); L.mas('piedra', caja(.9, .9, .12, .03), '#b9a88a', B @ T(0, 0, k + 1.1)); [L.mas('teja', caja(.1, .5, .3, .02, True), '#9a5c40', B @ T(x, 0, k + 1.15)) for x in (-.22, .22)]; L.mas('teja', caja(.8, .7, .07, .02), '#9a5c40', B @ T(0, 0, k + 1.48))


def iglesia(L, M, rng, muro='#cbb48c', teja='#a5623f', alto=17., mat='mamposteria'):
    """Parroquia castellana: nave con contrafuertes y torre de campanas de sillería con chapitel bajo de teja."""
    casa(L, M @ T(8.6, 0), 14., 8.6, 7.4, 22, muro, teja, rng, '#5a3a30', 0, False, False, piedra=True, balcones=False); t = 4.8; pd = '#d3c09a'; B = M @ T(-.8, 0); L.mas(mat, caja(t, t, alto, .04, True), muro, B); L.mas('piedra', caja(t + .5, t + .5, 1.1, .06, True), pd, B)
    for x in (4.2, 8.2, 12.2, 15.2): L.mas('piedra', caja(.9, 1.1, 6., .06, True), pd, M @ T(x, -4.7, 0)); L.mas('piedra', caja(1., 1.3, .2, .05), pd, M @ T(x, -4.7, 6.) @ Rx(18))
    for z in (alto * .36, alto * .68, alto - .1): L.mas('piedra', caja(t + .5, t + .5, .32, .06), pd, B @ T(0, 0, z))
    for s in (-1, 1):
        for q in (-1, 1): L.copias('piedra', caja(.8, .8, .42, .03), [B @ T(s * (t / 2 - .3 + .1 * (i % 2)), q * (t / 2 - .3 + .1 * ((i + 1) % 2)), 1.2 + i * .45) for i in range(int((alto - 1.6) / .45))], pd, .08, rng); L.mas('piedra', torno([(.3, 0), (.24, .3), (.02, 1.2)], 8), pd, B @ T(s * t * .47, q * t * .47, alto + .1))
    a = np.linspace(0, np.pi, 12); arco = np.r_[[(.62, 0)], np.stack([.62 * np.cos(a), 1.9 + .62 * np.sin(a)], 1), [(-.62, 0)]]
    for g in (0, 90, 180, 270):
        for x in (-1.05, 1.05): R = B @ Rz(g) @ T(x, -t / 2, alto * .72); L.mas('mate', extruye(arco, -.03, .02), '#1f1719', R); L.mas('piedra', barrido([(-.12, -.1), (.12, -.1), (.12, .1), (-.12, .1)], np.c_[arco[:, 0], np.full(len(arco), -.03), arco[:, 1]], arriba=(0, 1, 0)), pd, R); L.mas('laton', torno([(.42, 0), (.36, .15), (.24, .55), (.05, .75)], 16), '#8a6a3a', R @ T(0, -.1, .9))
    L.mas('teja', anillos([rredondo(-t / 2 - .3, t / 2 + .3, -t / 2 - .3, t / 2 + .3, .05, alto + .12, 2), rredondo(-t / 2 - .3, t / 2 + .3, -t / 2 - .3, t / 2 + .3, .05, alto + .24, 2), rredondo(-.06, .06, -.06, .06, .01, alto + 2.5, 2)]), teja, B)
    for g in (0, 90, 180, 270):                              # tejas del chapitel
        R = B @ Rz(g) @ T(0, 0, alto + 2.5); ob = math.degrees(math.atan2(2.26, t / 2 + .3)); l = math.hypot(2.26, t / 2 + .3)
        for i in np.arange(-10, 11): u = abs(i) / 10.6; n = l * (1 - u); L.mas('teja', tubo([(0, 0, 0), (0, -n, 0)], .12, 6), TEJA[(i * 3) % 8], R @ Rx(ob) @ T(i * .25, -l * u, .03))
    L.mas('hierro', cil(.03, 1.7, 8), '#26222a', B @ T(0, 0, alto + 2.5)); L.mas('hierro', caja(.7, .05, .05, .01), '#26222a', B @ T(0, 0, alto + 3.7)); L.mas('laton', bola(.13, 2), '#8a6a3a', B @ T(0, 0, alto + 2.7)); C = B @ T(0, -t / 2, alto * .52); L.mas('lucido', cil(.8, .08, 32), '#efe6d2', C @ Rx(90)); L.mas('piedra', torno([(.78, 0), (.98, 0), (.98, .14), (.78, .14)], 32), pd, C @ Rx(90)); [L.mas('mate', caja(.07, .03, l, .01, True), '#1f1719', C @ T(0, -.1, 0) @ Ry(q)) for l, q in ((.42, -60), (.64, 48))]
    P = M @ T(8.6, -4.36, 0); ar = arco * [1.9, 1.35]; L.mas('tabla', extruye(ar, -.06, .03), '#5a3a28', P); [L.mas('piedra', barrido([(-.16, -.16), (.16, -.16), (.16, .16), (-.16, .16)], np.c_[ar[:, 0] * k, np.full(len(ar), -.05 - .1 * j), ar[:, 1] * (1 + (k - 1) * .6)], arriba=(0, 1, 0)), pd, P) for j, k in enumerate((1.1, 1.36))]


PIEL = ['#e9b48c', '#c98a5e', '#8a5636', '#f1c9a5']
def gente(L, M, rng, camisa=None, pantalon=None, chaleco=None, casco=None, pose='pie', e=1.):
    """Figurita de maqueta, 1,75 m, mirando a -y."""
    k = lambda l: l[rng.integers(len(l))]; camisa = camisa or k(['#e14924', '#f3b04a', '#fbf4e6', '#4f7f92', '#7a2b46', '#73863f', '#c76b8a']); pantalon = pantalon or k(['#3a3446', '#5a4634', '#3f5668', '#7a6a58', '#4a1a3c']); piel, pelo = k(PIEL), k(['#3a2418', '#6b4424', '#1f1a1c', '#b98a4a']); M = M @ S(e); ab = .5 if pose == 'anda' else .06; z = 0 if pose != 'sentado' else -.42
    for s in (-1, 1):
        if pose == 'sentado': L.mas('mate', tubo([(s * .11, 0, .86), (s * .11, -.42, .84)], .09, 8), pantalon, M @ T(0, 0, z)); L.mas('mate', tubo([(s * .11, -.42, .86), (s * .11, -.44, .44)], .075, 8), pantalon, M @ T(0, 0, z))
        else: L.mas('mate', tubo([(s * .1, 0, .88), (s * .12, s * ab * .5, .06)], .088, 8), pantalon, M)
        if pose != 'sentado': L.mas('goma', caja(.13, .27, .1, .04, True), '#2a2026', M @ T(s * .12, s * ab * .5 - .04, 0))
        o = s * .25; br = {'pie': (o * 1.12, -.02, .88), 'anda': (o * 1.1, -s * .26, .95), 'saluda': (o * 1.5, -.1, 2.0) if s > 0 else (o * 1.12, 0, .88), 'trabaja': (o * .8, -.5, 1.12), 'sentado': (o, -.34, .98)}[pose]; L.mas('mate', tubo([(o * .88, 0, 1.42), ((o + br[0]) / 2 * 1.06, br[1] * .45, (1.42 + br[2]) / 2), br], .062, 8), chaleco and camisa or camisa, M @ T(0, 0, z)); L.mas('mate', bola(.07, 1), piel, M @ T(br[0], br[1], br[2] + z))
    V, F = torno([(.13, .82), (.2, .86), (.19, 1.05), (.235, 1.35), (.2, 1.48), (.08, 1.53)], 14); V = V * [1, .68, 1]; L.mas('mate', (V, F), chaleco or camisa, M @ T(0, 0, z))
    if chaleco:
        for q in (1.02, 1.25): W, G = torno([(.215, q - .03), (.24, q - .025), (.24, q + .025), (.215, q + .03)], 14); L.mas('luzsuave' if False else 'pintura', (W * [1.02, .74, 1], G), '#fff2c8', M @ T(0, 0, z))
    L.mas('mate', bola(.145, 2), piel, M @ T(0, -.01, 1.66 + z) @ S(1, 1, 1.12)); V, F = bola(.16, 2); V = V.copy(); V[:, 2] = np.maximum(V[:, 2], -.01)
    if casco: L.mas('pintura', (V * 1.12, F), casco, M @ T(0, 0, 1.69 + z)); L.mas('pintura', cil(.21, .03, 16), casco, M @ T(0, -.03, 1.69 + z))
    else: L.mas('mate', (V, F), pelo, M @ T(0, .025, 1.69 + z))


def farola(L, M, h=4.2, e=1., brazos=1, color='#2f2436', luz=True, w=60.):
    M = M @ S(e); L.mas('hierro', torno([(.28, 0), (.28, .18), (.18, .26), (.15, .7), (.2, .76), (.09, .9), (.065, h * .6), (.1, h * .62), (.055, h * .65), (.05, h)], 14), color, M)
    for q in ([0] if brazos == 1 else [-.55, .55]):
        if brazos > 1: L.mas('hierro', tubo([(0, 0, h * .9), (q * .5, 0, h * .97), (q, 0, h)], .04), color, M)
        L.mas('luzfuerte' if luz else 'esmalte', bola(.2, 2), '#ffc576', M @ T(q, 0, h + .22)); L.mas('hierro', torno([(.12, 0), (.14, .08), (.1, .1)], 12), color, M @ T(q, 0, h)); L.mas('hierro', torno([(.2, 0), (.06, .16), (.03, .3)], 12), color, M @ T(q, 0, h + .38))
    if luz and w: p = (M @ np.array([0, -.35, h, 1]))[:3]; foco(*p, w * e * e)


def banco(L, M, color='#8a4a2c'):
    for y, z, g in ((-.12, .45, 0), (.02, .45, 0), (.16, .45, 0), (.25, .65, 80), (.28, .82, 80)): L.mas('tabla', caja(1.7, .11, .045, .015), color, M @ T(0, y, z) @ Rx(g))
    for s in (-1, 1): L.mas('hierro', caja(.06, .46, .05, .015), '#2f2436', M @ T(s * .65, .04, .41)); L.mas('hierro', caja(.06, .05, .42, .015, True), '#2f2436', M @ T(s * .65, -.14, 0)); L.mas('hierro', caja(.06, .05, .9, .015, True), '#2f2436', M @ T(s * .65, .24, 0))


def semaforo(L, M, estado='rojo', h=4.6, e=1., focos=3):
    """Señal luminosa española: pantalla negra orlada de blanco, verde arriba, rojo en medio y amarillo abajo, con su placa."""
    M = M @ S(e); L.mas('hormigon', caja(.7, .7, .35, .04, True), '#a89f92', M); L.mas('hierro', cil(.085, h, 12), '#a7adae', M); hp = .42 * focos + .3; L.mas('lucido', caja(.78, .05, hp + .1, .1), '#e9e6dd', M @ T(0, -.06, h)); L.mas('lucido', caja(.68, .07, hp, .09), '#141214', M @ T(0, -.09, h)); L.mas('lucido', caja(.4, .26, hp * .86, .05), '#1c1a1d', M @ T(0, .1, h))
    for i, (k, q) in enumerate((('amarillo', '#ffb02e'), ('rojo', '#ff0a04'), ('verde', '#2dff9a'))[:focos]):
        z = h + .42 * (i - (focos - 1) / 2); on = k == estado; L.mas('luzsenal' if on else 'lucido', cil(.12, .04, 18), q if on else '#0a090b', M @ T(0, -.12, z) @ Rx(90)); L.mas('hierro', barrido([(-.008, 0), (.008, 0), (.008, .2), (-.008, .2)], [(.15 * math.cos(a), -.12, .15 * math.sin(a)) for a in np.linspace(-.3, 3.44, 12)], arriba=(0, -1, 0)), '#141214', M @ T(0, 0, z))
    L.mas('lucido', caja(.34, .03, .46, .015), '#e9e6dd', M @ T(0, -.1, h - hp / 2 - .5)); L.copias('hierro', caja(.4, .04, .03, .008), [M @ T(0, .16, .7 + i * .35) for i in range(int((h - 1) / .35))], '#a7adae'); [L.mas('hierro', caja(.03, .03, h - .8, .006, True), '#a7adae', M @ T(x, .16, .5)) for x in (-.2, .2)]


def valla(L, P, alto, h=1., color='#a5794f', cada=1.8):
    v = Via(np.c_[P, np.zeros(len(P))]); S_ = np.arange(0, v.L, cada); q = v.en(S_)[0]; z = alto(q[:, 0], q[:, 1])
    for a, b in zip(q, z): L.mas('tabla', caja(.13, .13, h, .03, True), color, T(a[0], a[1], b - .05))
    for i in range(len(q) - 1):
        for k in (.45, .8): L.mas('tabla', tubo([(q[i][0], q[i][1], z[i] + h * k), (q[i + 1][0], q[i + 1][1], z[i + 1] + h * k)], .045, 6), color)
