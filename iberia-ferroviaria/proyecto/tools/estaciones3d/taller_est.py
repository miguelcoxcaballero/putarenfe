"""Taller de estaciones: geometría, materiales y escena en Blender (Cycles, CPU).

    from taller_est import *
    E = estacion('60000')
    with capa(nivel='P0', parte='base', material='granito-pulido'):
        solado(rect(0, -160, 60, 40), E.y('P0'), losa=(.6, .6))
    vista('vestibulo', 'Vestíbulo', ojo=(20, 1.6, -150), mira=(-10, 4, -180), fov=60, foto='https://…')

Coordenadas SIEMPRE en el marco del plano: +z a lo largo de las vías, +x a la izquierda
mirando a +z, y arriba. Metros y grados. Un giro positivo es el mismo `angle` del plano
(rotation.y de Three). La guía con ejemplos está en GUIA.md.
"""
import contextlib
import json
import math
import os
import sys
import warnings
import numpy as np

warnings.filterwarnings('ignore', category=DeprecationWarning)
import bpy                                                        # noqa: E402
from mathutils import Matrix, Vector                              # noqa: E402
from mathutils.geometry import tessellate_polygon                 # noqa: E402

AQUI = os.path.dirname(os.path.abspath(__file__))
PROY = os.path.normpath(os.path.join(AQUI, '../..'))
PLANOS = os.path.join(PROY, 'dist/estaciones/planos')
TEXTURAS = os.path.join(PROY, 'dist/complementos/acabados/texturas')
MODELOS = os.path.join(PROY, 'dist/complementos/estaciones3d/modelos')
OBJETOS = os.path.join(PROY, 'dist/complementos/objetos/modelos')
QA = os.environ.get('TENFE_QA', '/home/user/qa/e3d')
CARRIL = -.68            # cabeza de carril bajo el andén: donde fleet.js apoya los trenes, en TODAS las vías
GALIBO = 1.68            # del eje de vía al borde de andén, medido en los planos
MATERIALES = {k: v for k, v in json.load(open(os.path.join(AQUI, 'materiales.json'))).items() if k[0] != '_'}


def P(x, y, z):
    """Del plano a Blender."""
    return (x, -z, y)


# ---------------------------------------------------------------------------
# Estación, contexto y marcos
# ---------------------------------------------------------------------------
class Estacion:
    def __init__(self, codigo):
        self.codigo = str(codigo)
        ruta = os.path.join(PLANOS, self.codigo + '.json')
        self.plano = json.load(open(ruta)) if os.path.exists(ruta) else dict(
            name='Prueba', levels=[dict(id='P0', name='P0', y=0)], tracks=[], platforms=[], halls=[], roofs=[], features=[],
            lat=40.4, lon=-3.7, bearing=0)
        p = self.plano
        self.nombre = p.get('name', self.codigo)
        self.niveles = {str(l['id']): dict(l, y=float(l.get('y', 0))) for l in p.get('levels', [])}
        self.vias = {str(t['n']): t for t in p.get('tracks', [])}
        self.andenes, self.vestibulos = p.get('platforms', []), p.get('halls', [])
        self.cubiertas, self.elementos = p.get('roofs', []), p.get('features', [])
        self.rumbo = float(p.get('bearing', 0))
        self.sueltos, self.luces, self.moviles, self.vistas, self.exactitud = [], [], [], {}, []
        self.materiales, self.notas = {}, []
        self.singular = False

    def y(self, nivel):
        return self.niveles[str(nivel)]['y']

    def anden(self, via):
        """Andén que sirve a una vía."""
        return next(a for a in self.andenes if str(via) in map(str, a['tracks']))


E = None
_pila = [dict(nivel='P0', parte='base', material='pintura', tinte=None, luz=None, movil=None)]
_marcos = [np.eye(4)]


def estacion(codigo):
    """Escena vacía con el plano cargado. Devuelve E (E.plano, E.y('P0'), E.vias, E.andenes…)."""
    global E
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()
    _marcos[:] = [np.eye(4)]
    del _pila[1:]
    E = Estacion(codigo)
    e = bpy.context.scene
    e.unit_settings.system = 'METRIC'
    e.collection.children.link(bpy.data.collections.new('estacion'))
    e.collection.children.link(bpy.data.collections.new('objetos'))
    e.collection.children.link(bpy.data.collections.new('luces'))
    if E.niveles:
        _pila[0]['nivel'] = next(iter(E.niveles))
    return E


@contextlib.contextmanager
def capa(**k):
    """Valores por defecto de nivel, parte, material, tinte, luz y movil para lo que se cree dentro."""
    _pila.append({**_pila[-1], **k})
    try:
        yield
    finally:
        _pila.pop()


@contextlib.contextmanager
def marco(x=0, z=0, giro=0, y=0):
    """Ejes locales: dentro, (0,0,0) está en (x,y,z) y todo sale girado `giro` grados."""
    _marcos.append(_marcos[-1] @ _mat(x, y, z, giro))
    try:
        yield
    finally:
        _marcos.pop()


def en(rec, **k):
    """marco() sobre un vestíbulo, andén o cubierta del plano, a la cota de su nivel."""
    return marco(rec['x'], rec['z'], rec.get('angle', 0), E.y(rec['level']) if rec.get('level') in E.niveles else 0)


def _mat(x, y, z, giro=0, escala=1.):
    a = math.radians(giro)
    c, s = math.cos(a), math.sin(a)
    e = escala if isinstance(escala, (tuple, list)) else (escala,) * 3
    return np.array([[c * e[0], 0, s * e[2], x], [0, e[1], 0, y], [-s * e[0], 0, c * e[2], z], [0, 0, 0, 1.]])


_B = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1.]])
_BI = np.linalg.inv(_B)


def _a_bl(M):
    return Matrix((_B @ M @ _BI).tolist())


def _de_bl(M):
    return _BI @ np.array(M) @ _B


class Grupo(list):
    """Lista de objetos de Blender que forman una pieza."""

    def __add__(self, o):
        return Grupo(list(self) + list(o))

    def poner(self, **k):
        for o in self:
            for a, b in k.items():
                if a == 'material':
                    _pinta(o, b, o.get('tinte'))
                elif b is not None:
                    o[a] = b
        return self


# ---------------------------------------------------------------------------
# Materiales
# ---------------------------------------------------------------------------
_mats = {}


def material_propio(nombre, base, **cambios):
    """Variante de un material del catálogo: material_propio('suelo-atocha', 'granito-pulido', losa=[.9,.6], color=[1,.95,.9]).
    Viaja dentro de geo.bin; no hace falta tocar materiales.json."""
    d = dict(ficha_material(base), **{k: list(v) if isinstance(v, tuple) else v for k, v in cambios.items()})
    d['base'] = MATERIALES.get(base, d).get('base', base)
    if 'media' not in cambios:
        b = ficha_material(base)
        d['media'] = [m * c / max(o, 1e-6) for m, c, o in zip(b['media'], d['color'], b['color'])]
    E.materiales[nombre] = d
    return nombre


def ficha_material(nombre):
    if E and nombre in E.materiales:
        return E.materiales[nombre]
    if nombre not in MATERIALES:
        raise KeyError('Material desconocido: %s. Está en materiales.json o se crea con material_propio().' % nombre)
    return MATERIALES[nombre]


def _losa(material, losa, junta=None, traba=None):
    if losa is None:
        return material
    d = ficha_material(material)
    n = '%s@%gx%g%s%s' % (material, losa[0], losa[1], '' if junta is None else 'j%g' % junta, '' if traba is None else 't%g' % traba)
    if n not in E.materiales:
        k = dict(losa=list(losa), junta=junta if junta is not None else d.get('junta', .004))
        if traba is not None:
            k['traba'] = traba
        k.setdefault('rejunte', d.get('rejunte', [c * .35 for c in d['media']]))
        k.setdefault('tono_losa', d.get('tono_losa', .05))
        material_propio(n, material, **k)
    return n


class _Nodos:
    def __init__(self, nt):
        self.nt = nt

    def n(self, tipo, **k):
        x = self.nt.nodes.new(tipo)
        for a, b in k.items():
            setattr(x, a, b)
        return x

    def u(self, a, b):
        self.nt.links.new(a, b)

    def m(self, op, a, b=None, c=None):
        x = self.n('ShaderNodeMath', operation=op)
        for i, v in enumerate((a, b, c)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                x.inputs[i].default_value = v
            else:
                self.u(v, x.inputs[i])
        return x.outputs[0]

    def v(self, op, a, b=None, sal=0):
        x = self.n('ShaderNodeVectorMath', operation=op)
        for i, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (tuple, list)):
                x.inputs[i].default_value = v
            elif isinstance(v, (int, float)):
                x.inputs[3 if op == 'SCALE' else i].default_value = v if op == 'SCALE' else (v, v, v)
            else:
                self.u(v, x.inputs[3 if op == 'SCALE' and i else i])
        return x.outputs['Value'] if sal else x.outputs[0]

    def mezcla(self, f, a, b):
        x = self.n('ShaderNodeMix', data_type='RGBA')
        for i, v in ((0, f), (6, a), (7, b)):
            if isinstance(v, (tuple, list)):
                x.inputs[i].default_value = (*v[:3], 1)
            elif isinstance(v, (int, float)):
                x.inputs[i].default_value = v
            else:
                self.u(v, x.inputs[i])
        return x.outputs[2]

    def imagen(self, fichero, vec, color=False):
        im = bpy.data.images.get(fichero)
        if im is None:
            im = bpy.data.images.load(os.path.join(TEXTURAS, fichero))
            im.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
        x = self.n('ShaderNodeTexImage', image=im)
        self.u(vec, x.inputs[0])
        return x.outputs[0]


def material(nombre, tinte=None):
    """Material de Cycles de una entrada del catálogo (con el despiece y la variación que también hará el navegador)."""
    clave = (nombre, None if tinte is None else tuple(round(float(c), 4) for c in tinte))
    if clave in _mats:
        return _mats[clave]
    d = ficha_material(nombre)
    m = bpy.data.materials.new(nombre)
    m['material'] = nombre
    m.use_nodes = True
    nt = m.node_tree
    N = _Nodos(nt)
    pb, sal = nt.nodes['Principled BSDF'], nt.nodes['Material Output']
    color = [c * t for c, t in zip(d['color'], tinte or (1, 1, 1))]
    clase = d.get('clase', 'opaco')
    m.diffuse_color = (*[min(1, x) for x in d['media']], 1)
    if clase == 'emisor':
        em = N.n('ShaderNodeEmission')
        em.inputs[0].default_value, em.inputs[1].default_value = (*color, 1), d.get('brillo', 10)
        em.name = 'emisor'
        N.u(em.outputs[0], sal.inputs[0])
    elif clase == 'pantalla':
        pb.inputs['Base Color'].default_value = (.01, .01, .012, 1)
        pb.inputs['Roughness'].default_value = .1
        pb.inputs['Emission Color'].default_value = (.10, .22, .42, 1)
        pb.inputs['Emission Strength'].default_value = d.get('brillo', 1.)
    elif clase == 'vidrio':
        # Lámina: refleja por Fresnel y deja pasar la luz directa (sombra transparente), sin cáusticas ni ruido.
        op, tr = d.get('opacidad', .1), d.get('transmite', .8)
        t = N.n('ShaderNodeBsdfTransparent')
        t.inputs[0].default_value = (*[c * tr ** .5 if op > .3 else c * tr for c in color], 1)
        base = t.outputs[0]
        if op > .3:
            dif, tl, s = N.n('ShaderNodeBsdfDiffuse'), N.n('ShaderNodeBsdfTranslucent'), N.n('ShaderNodeMixShader')
            dif.inputs[0].default_value = tl.inputs[0].default_value = (*color, 1)
            s.inputs[0].default_value = .62
            N.u(dif.outputs[0], s.inputs[1])
            N.u(tl.outputs[0], s.inputs[2])
            q = N.n('ShaderNodeMixShader')
            q.inputs[0].default_value = op
            N.u(base, q.inputs[1])
            N.u(s.outputs[0], q.inputs[2])
            base = q.outputs[0]
        fr, gl, mx = N.n('ShaderNodeFresnel'), N.n('ShaderNodeBsdfAnisotropic'), N.n('ShaderNodeMixShader')
        fr.inputs[0].default_value = 1.52
        gl.inputs[1].default_value = sum(d['rug']) / 2
        N.u(N.m('MULTIPLY', fr.outputs[0], 1.6), mx.inputs[0])
        N.u(base, mx.inputs[1])
        N.u(gl.outputs[0], mx.inputs[2])
        N.u(mx.outputs[0], sal.inputs[0])
    else:
        uv = N.n('ShaderNodeUVMap', uv_map='UV').outputs[0]
        p, junta, azar = uv, None, None
        if d.get('losa'):
            lw, lh = d['losa']
            sx = N.n('ShaderNodeSeparateXYZ')
            N.u(uv, sx.inputs[0])
            qx, qy = N.m('DIVIDE', sx.outputs[0], lw), N.m('DIVIDE', sx.outputs[1], lh)
            fila = N.m('FLOOR', qy)
            if d.get('traba'):
                qx = N.m('MULTIPLY_ADD', fila, d['traba'], qx)
            dx = N.m('MULTIPLY', N.m('SUBTRACT', .5, N.m('ABSOLUTE', N.m('SUBTRACT', N.m('FRACT', qx), .5))), lw)
            dy = N.m('MULTIPLY', N.m('SUBTRACT', .5, N.m('ABSOLUTE', N.m('SUBTRACT', N.m('FRACT', qy), .5))), lh)
            w = d.get('junta', .004) / 2
            r = N.n('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
            N.u(N.m('MINIMUM', dx, dy), r.inputs[0])
            for i, v in ((1, w * .6), (2, w * 1.6), (3, 1.), (4, 0.)):
                r.inputs[i].default_value = v
            junta = r.outputs[0]
            c = N.n('ShaderNodeCombineXYZ')
            N.u(N.m('FLOOR', qx), c.inputs[0])
            N.u(fila, c.inputs[1])
            wn = N.n('ShaderNodeTexWhiteNoise', noise_dimensions='2D')
            N.u(c.outputs[0], wn.inputs[0])
            azar = wn.outputs[1]
            p = N.v('ADD', uv, N.v('SCALE', azar, 13.7))
        nivel, rug = None, sum(d['rug']) / 2
        base = color
        if d.get('tex'):
            q = N.v('DIVIDE', p, (*d['lado'], 1))
            base = N.imagen(d['tex'] + '_c.webp', q, True)
            o = N.imagen(d['tex'] + '_o.webp', q)
            so = N.n('ShaderNodeSeparateColor')
            N.u(o, so.inputs[0])
            if d.get('gris'):
                bw = N.n('ShaderNodeRGBToBW')
                N.u(base, bw.inputs[0])
                base = N.v('SCALE', color, N.m('DIVIDE', bw.outputs[0], d['gris']))
                base = N.mezcla(so.outputs[2], [c * t for c, t in zip(d['mortero'], tinte or (1, 1, 1))], base)
            elif color != [1, 1, 1]:
                base = N.v('MULTIPLY', base, color)
            r0, r1 = d['rug']
            rug = N.m('MULTIPLY_ADD', so.outputs[1], r1 - r0, r0)
            if 'n' in d['mapas'] and d.get('relieve', 1) > 0:
                nm = N.n('ShaderNodeNormalMap', uv_map='UV')
                nm.inputs[0].default_value = d.get('relieve', 1)
                N.u(N.imagen(d['tex'] + '_n.webp', q), nm.inputs[1])
                nivel = nm.outputs[0]
        mac = N.n('ShaderNodeSeparateColor')
        N.u(N.v('ADD', N.v('SCALE', N.imagen('macro.webp', N.v('SCALE', uv, 1 / 9.3)), .6),
                N.v('SCALE', N.imagen('macro.webp', N.v('SCALE', uv, 1 / 40.7)), .4)), mac.inputs[0])
        tono = N.m('MULTIPLY_ADD', N.m('SUBTRACT', mac.outputs[0], .5), 2 * d.get('macro', .08), 1)
        if azar is not None:
            sa = N.n('ShaderNodeSeparateColor')
            N.u(azar, sa.inputs[0])
            tono = N.m('MULTIPLY_ADD', N.m('SUBTRACT', sa.outputs[2], .5), 2 * d.get('tono_losa', .04), tono)
        base = N.v('SCALE', base, tono)
        rug = N.m('MULTIPLY_ADD', N.m('SUBTRACT', mac.outputs[1], .5), 2 * d.get('pisado', .06), rug)
        if junta is not None:
            rj = [c * t for c, t in zip(d.get('rejunte', [.2, .2, .2]), tinte or (1, 1, 1))]
            base = N.mezcla(junta, base, rj)
            rug = N.m('ADD', rug, N.m('MULTIPLY', junta, .4))
            bu = N.n('ShaderNodeBump', invert=True)
            bu.inputs['Strength'].default_value, bu.inputs['Distance'].default_value = .5, .002
            N.u(junta, bu.inputs['Height'])
            if nivel is not None:
                N.u(nivel, bu.inputs['Normal'])
            nivel = bu.outputs[0]
        if isinstance(base, list):
            pb.inputs['Base Color'].default_value = (*base, 1)
        else:
            N.u(base, pb.inputs['Base Color'])
        N.u(rug, pb.inputs['Roughness'])
        pb.inputs['Metallic'].default_value = d.get('metal', 0)
        pb.inputs['Specular IOR Level'].default_value = d.get('f0', .04) / .08
        if d.get('cepillo'):
            pb.inputs['Anisotropic'].default_value = .5
        if nivel is not None:
            N.u(nivel, pb.inputs['Normal'])
    _mats[clave] = m
    return m


def _pinta(o, nombre, tinte=None):
    o.data.materials.clear()
    o.data.materials.append(material(nombre, tinte))
    o['material'] = nombre


# ---------------------------------------------------------------------------
# Malla: vértices en el plano, caras con UV en metros
# ---------------------------------------------------------------------------
def _ccw(c):
    c = np.asarray(c, float)
    a = (c[:, 0] * np.roll(c[:, 1], -1) - np.roll(c[:, 0], -1) * c[:, 1]).sum()
    return c if a > 0 else c[::-1]


def _limpia(c, eps=1e-5):
    c = np.asarray(c, float)
    ok = np.linalg.norm(c - np.roll(c, 1, 0), axis=1) > eps
    return c[ok]


def dentro(c, d):
    """Desplaza un contorno antihorario `d` metros hacia dentro (a inglete)."""
    c = np.asarray(c, float)
    e = np.roll(c, -1, 0) - c
    e /= np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-12)
    n = np.stack([-e[:, 1], e[:, 0]], 1)                 # hacia dentro
    a, b = np.roll(n, 1, 0), n
    k = np.maximum(1 + (a * b).sum(1, keepdims=True), .15)
    return c + d * (a + b) / k


def achaflana(c, b, ang=30):
    """Mata las esquinas de un contorno con un chaflán de cateto b."""
    if not b:
        return np.asarray(c, float)
    c = np.asarray(c, float)
    r = []
    for i in range(len(c)):
        p, q, s = c[i - 1], c[i], c[(i + 1) % len(c)]
        u, v = p - q, s - q
        lu, lv = np.linalg.norm(u), np.linalg.norm(v)
        if lu < 1e-9 or lv < 1e-9:
            continue
        g = math.degrees(math.acos(max(-1, min(1, -(u @ v) / lu / lv))))
        if g > ang:
            k = min(b, lu * .45, lv * .45)
            r += [q + u / lu * k, q + v / lv * k]
        else:
            r.append(q)
    return np.array(r)


def redondea(c, r, n=4, ang=30):
    """Redondea las esquinas de un contorno con radio r y n tramos."""
    c = np.asarray(c, float)
    sal = []
    for i in range(len(c)):
        p, q, s = c[i - 1], c[i], c[(i + 1) % len(c)]
        u, v = (p - q), (s - q)
        lu, lv = np.linalg.norm(u), np.linalg.norm(v)
        u, v = u / lu, v / lv
        co = max(-1, min(1, u @ v))
        giro = math.pi - math.acos(co)
        if math.degrees(giro) < ang:
            sal.append(q)
            continue
        t = min(r * math.tan(giro / 2), lu * .48, lv * .48)
        a, b = q + u * t, q + v * t
        for k in range(n + 1):
            f = k / n
            w = [(1 - f) ** 2, 2 * f * (1 - f) * math.cos(giro / 2), f * f]     # cuadrática racional = arco exacto
            sal.append((a * w[0] + q * w[1] + b * w[2]) / sum(w))
    return np.array(sal)


class Malla:
    """Acumula caras. Todos los contornos van con el material sólido a la izquierda (antihorarios vistos desde fuera)."""

    def __init__(self, mat=None):
        self.V, self.F = [], []           # F: (índices, uv o None, material, suavizado)
        self.mat = mat

    # suavizado: 0 plano, >0 curva (se funde con sus iguales), -1 chaflán (se funde con todos)
    def cara(self, pts, uv=None, suave=0, mat=None):
        n = len(self.V)
        self.V += [tuple(map(float, p)) for p in pts]
        self.F.append((tuple(range(n, n + len(pts))), uv, mat or self.mat, suave))
        return self

    def _f(self, idx, uv=None, suave=0, mat=None):
        if len(set(idx)) > 2:
            self.F.append((tuple(idx), uv, mat or self.mat, suave))

    def caja(self, x0, x1, y0, y1, z0, z1, bisel=0., sin=''):
        """sin: caras que no se ven ('-y' apoyada, '+y', '-x', '+x', '-z', '+z')."""
        x0, x1, y0, y1, z0, z1 = min(x0, x1), max(x0, x1), min(y0, y1), max(y0, y1), min(z0, z1), max(z0, z1)
        q = [('-x', '+x'), ('-y', '+y'), ('-z', '+z')]
        fuera = {c for p in q for c in p if c in sin}
        b = min(bisel, .3 * min(x1 - x0, y1 - y0, z1 - z0))
        lim = ((x0, x1), (y0, y1), (z0, z1))
        rec = [[0 if q[a][s] in fuera else b for s in (0, 1)] for a in range(3)]
        n = len(self.V)
        idx = {}

        def v(cara, esq):                 # vértice de la cara (eje) en la esquina (sx,sy,sz)
            k = (cara if b else -1, esq)
            if k not in idx:
                p = [lim[a][esq[a]] + (0 if a == cara or not b else (1 - 2 * esq[a]) * rec[a][esq[a]]) for a in range(3)]
                idx[k] = n + len(idx)
                self.V.append(tuple(p))
            return idx[k]
        for a in range(3):
            u, w = (a + 1) % 3, (a + 2) % 3
            for s in (0, 1):
                if q[a][s] in fuera:
                    continue
                e = []
                for cu, cw in ((0, 0), (1, 0), (1, 1), (0, 1)):
                    c = [0, 0, 0]
                    c[a], c[u], c[w] = s, cu, cw
                    e.append(v(a, tuple(c)))
                self._f(e if s else e[::-1])
        if b:
            for a in range(3):            # aristas paralelas al eje a
                u, w = (a + 1) % 3, (a + 2) % 3
                for su in (0, 1):
                    for sw in (0, 1):
                        if q[u][su] in fuera or q[w][sw] in fuera:
                            continue
                        c0, c1 = [0, 0, 0], [0, 0, 0]
                        c0[u] = c1[u] = su
                        c0[w] = c1[w] = sw
                        c1[a] = 1
                        c0, c1 = tuple(c0), tuple(c1)
                        e = [v(u, c0), v(w, c0), v(w, c1), v(u, c1)]
                        self._f(e if su == sw else e[::-1], None, -1)
            for sx in (0, 1):
                for sy in (0, 1):
                    for sz in (0, 1):
                        if {q[0][sx], q[1][sy], q[2][sz]} & fuera:
                            continue
                        c = (sx, sy, sz)
                        e = [v(0, c), v(1, c), v(2, c)]
                        self._f(e if (sx + sy + sz) % 2 else e[::-1], None, -1)
        return self

    def tapa(self, contorno, y, arriba=True, huecos=(), uv=None):
        """Cara horizontal en y; contorno [(x,z)…], huecos lista de contornos."""
        c = _ccw(np.asarray(contorno, float) * [1, -1])
        hs = [_ccw(np.asarray(h, float) * [1, -1])[::-1] for h in huecos]
        self._plana(c, hs, lambda p: (p[0], y, -p[1]), arriba, uv)
        return self

    def _plana(self, c, hs, f, haz=True, uv=None, suave=0):
        n = len(self.V)
        todo = np.concatenate([c] + list(hs)) if len(hs) else c
        self.V += [tuple(map(float, f(p))) for p in todo]
        if not len(hs):
            ix = list(range(n, n + len(c)))
            self._f(ix if haz else ix[::-1], None if uv is None else [uv(p) for p in (c if haz else c[::-1])], suave)
            return n
        tri = tessellate_polygon([[Vector((p[0], p[1], 0)) for p in q] for q in [c] + list(hs)])
        for t in tri:
            a, b, d = (todo[i] for i in t)
            s = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])
            if abs(s) < 1e-10:
                continue
            t = list(t) if (s > 0) == haz else list(t)[::-1]
            self._f([n + i for i in t], None if uv is None else [uv(todo[i]) for i in t], suave)
        return n

    def prisma(self, contorno, y0, y1, huecos=(), bisel=0., sin='', curvo=False):
        """Contorno (x,z) levantado de y0 a y1, con huecos pasantes. sin: '-y', '+y', 'lados', 'huecos'."""
        c = achaflana(_ccw(_limpia(contorno) * [1, -1]), bisel)
        hs = [_ccw(_limpia(h) * [1, -1]) for h in huecos]
        b = min(bisel, abs(y1 - y0) * .3)
        capas = [(y0, 0 if '-y' in sin or not b else b)] + ([(y0 + b, 0)] if b and '-y' not in sin else []) \
            + ([(y1 - b, 0)] if b and '+y' not in sin else []) + [(y1, 0 if '+y' in sin or not b else b)]
        for q, signo in [(c, 1)] + [(h, -1) for h in hs]:
            if ('lados' in sin and signo > 0) or ('huecos' in sin and signo < 0):
                continue
            L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.roll(q, -1, 0) - q, axis=1))])
            ang = self._quiebros(q)
            filas = []
            for y, d in capas:
                pts = dentro(q, d * signo) if d else q
                filas.append((len(self.V), y))
                self.V += [(p[0], y, -p[1]) for p in pts]
            m = len(q)
            for k in range(len(capas) - 1):
                (a, ya), (e, yb) = filas[k], filas[k + 1]
                ch = capas[k][1] != capas[k + 1][1]
                for i in range(m):
                    j = (i + 1) % m
                    ix = [a + i, a + j, e + j, e + i]
                    uv = [(L[i], ya), (L[i + 1], ya), (L[i + 1], yb), (L[i], yb)]
                    if signo < 0:
                        ix, uv = ix[::-1], uv[::-1]
                    corta = L[i + 1] - L[i] < 1.6 * bisel
                    self._f(ix, uv if curvo else None, -1 if ch or corta else (1 if curvo or ang[i] else 0))
        for y, d in (capas[0], capas[-1]):
            up = y == y1
            if ('+y' if up else '-y') in sin:
                continue
            self._plana(dentro(c, d) if d else c, [(dentro(h, -d) if d else h)[::-1] for h in hs],
                        lambda p: (p[0], y, -p[1]), up)
        return self

    @staticmethod
    def _quiebros(q, lim=33):
        """True en los lados que forman parte de una curva (quiebro suave con algún vecino)."""
        e = np.roll(q, -1, 0) - q
        e = e / np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-12)
        g = np.degrees(np.arccos(np.clip((e * np.roll(e, -1, 0)).sum(1), -1, 1)))
        s = (g > .5) & (g < lim)
        return s | np.roll(s, 1)

    def extruir(self, perfil, camino, arriba=(0, 1, 0), cerrado=False, tapas=(True, True), abierto=False, u0=0.):
        """Barre un perfil [(a,b)…] antihorario por una línea de puntos. `b` va hacia `arriba`; mirando
        en el sentido del camino, `a` positivo queda a la IZQUIERDA. abierto=True: el perfil es una línea."""
        C = np.asarray(camino, float)
        q = np.asarray(perfil, float)
        if not abierto:
            q = _ccw(q)
        n, m = len(C), len(q)
        T = np.roll(C, -1, 0) - C if cerrado else np.diff(C, axis=0)
        lt = np.linalg.norm(T, axis=1)
        T = T / lt[:, None]
        U0 = np.asarray(arriba, float)
        if U0.ndim == 1:
            U0 = np.tile(U0, (len(T), 1))
        R = np.cross(U0, T)
        R /= np.maximum(np.linalg.norm(R, axis=1, keepdims=True), 1e-12)
        U = np.cross(T, R)
        base = len(self.V)
        for k in range(n):
            s1 = k if (cerrado or k < n - 1) else n - 2
            s0 = (k - 1) % len(T) if (cerrado or k > 0) else 0
            s = s0 if k else s1
            pts = C[k] + q[:, :1] * R[s] + q[:, 1:] * U[s]
            t0, t1 = T[s0], T[s1]
            mm = t0 + t1
            if np.linalg.norm(mm) > 1e-6 and (s0 != s1):
                mm = mm / np.linalg.norm(mm)
                den = T[s] @ mm
                if abs(den) > .2:
                    pts = pts + np.outer(((C[k] - pts) @ mm) / den, T[s])
            self.V += [tuple(p) for p in pts]
        Lp = np.concatenate([[0], np.cumsum(np.linalg.norm(np.roll(q, -1, 0) - q, axis=1))])
        Lc = np.concatenate([[0], np.cumsum(lt)]) + u0
        cur = self._quiebros(q) if not abierto else np.ones(m, bool)
        corta = np.diff(Lp) < .0205
        for k in range(len(T)):
            a, b = base + k * m, base + ((k + 1) % n) * m
            for i in range(m - 1 if abierto else m):
                j = (i + 1) % m
                self._f([a + i, a + j, b + j, b + i], [(Lc[k], Lp[i]), (Lc[k], Lp[i + 1]), (Lc[k + 1], Lp[i + 1]), (Lc[k + 1], Lp[i])],
                        1 if cur[i] or not corta[i] else -1)
        if not cerrado and not abierto:
            if tapas is True or tapas is False:
                tapas = (tapas, tapas)
            for ok, k in ((tapas[0], 0), (tapas[1], n - 1)):
                if ok:
                    ix = list(range(base + k * m, base + k * m + m))
                    self._f(ix if k else ix[::-1], [(tuple(q[i])) for i in (range(m) if k else range(m)[::-1])])
        return self

    def torno(self, perfil, x=0, z=0, n=24, a0=0., a1=360., y=0.):
        """Perfil [(r, y)…] de abajo arriba girado alrededor de la vertical en (x, z)."""
        q = np.asarray(perfil, float)
        lleno = abs(a1 - a0) > 359.9
        fi = np.radians(np.linspace(a0, a1, n + 1))
        m = len(q)
        base = len(self.V)
        for f in (fi[:-1] if lleno else fi):
            self.V += [(x + r * math.sin(f), y + h, z + r * math.cos(f)) for r, h in q]
        cols = n if lleno else n + 1
        Lp = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
        rm = max(q[:, 0])
        for k in range(n):
            a, b = base + k * m, base + ((k + 1) % cols) * m
            for i in range(m - 1):
                r0, r1 = q[i][0], q[i + 1][0]
                if r0 < 1e-7 and r1 < 1e-7:
                    continue
                ix = [a + i, b + i, b + i + 1, a + i + 1]
                uv = [(fi[k] * rm, Lp[i]), (fi[k + 1] * rm, Lp[i]), (fi[k + 1] * rm, Lp[i + 1]), (fi[k] * rm, Lp[i + 1])]
                if r0 < 1e-7:
                    ix, uv = ix[1:], uv[1:]
                elif r1 < 1e-7:
                    ix, uv = ix[:3], uv[:3]
                self._f(ix, uv, 1 if Lp[i + 1] - Lp[i] > .0205 else -1)
        return self

    def rejilla(self, f, nu, nv, uv=None, cerrado_u=False, haz=True):
        """Superficie paramétrica f(u,v)->(x,y,z), u,v en 0..1. La normal sale por du×dv (haz=False la invierte)."""
        n = len(self.V)
        Q = np.array([[f(i / nu, j / nv) for i in range(nu + 1)] for j in range(nv + 1)], float)
        self.V += [tuple(p) for p in Q.reshape(-1, 3)]
        if uv is None:                                    # longitudes de arco reales
            du = np.linalg.norm(np.diff(Q, axis=1), axis=2)
            dv = np.linalg.norm(np.diff(Q, axis=0), axis=2)
            Uu = np.concatenate([np.zeros((nv + 1, 1)), np.cumsum(du, 1)], 1)
            Uu = np.tile(Uu[np.argmax(Uu[:, -1])], (nv + 1, 1))
            Vv = np.concatenate([np.zeros((1, nu + 1)), np.cumsum(dv, 0)], 0)
            Vv = np.tile(Vv[:, [int(np.argmax(Vv[-1]))]], (1, nu + 1))
        for j in range(nv):
            for i in range(nu):
                ij = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                if not haz:
                    ij = ij[::-1]
                self._f([n + b * (nu + 1) + a for a, b in ij],
                        [(Uu[b, a], Vv[b, a]) if uv is None else uv(a / nu, b / nv) for a, b in ij], 1)
        return self

    def suma(self, otra, M=None):
        n = len(self.V)
        V = np.asarray(otra.V, float).reshape(-1, 3)
        if M is not None:
            V = V @ M[:3, :3].T + M[:3, 3]
        self.V += [tuple(p) for p in V]
        self.F += [(tuple(i + n for i in ix), uv, m, s) for ix, uv, m, s in otra.F]
        return self

    def objeto(self, nombre='pieza', **k):
        """Crea los objetos de Blender (uno por material) dentro del marco y la capa en curso."""
        k = {**_pila[-1], **{a: b for a, b in k.items() if b is not None}}
        por = {}
        for f in self.F:
            por.setdefault(f[2] or k['material'], []).append(f)
        g = Grupo()
        V = np.asarray(self.V, float).reshape(-1, 3)
        for mat, F in por.items():
            obj = _crear(nombre if len(por) == 1 else nombre + '·' + mat, V, F, dict(k, material=mat))
            if obj is not None:
                g.append(obj)
        return g


def _crear(nombre, V, F, k):
    if not F:
        return None
    d = ficha_material(k['material'])
    ln = np.array([len(f[0]) for f in F], np.int32)
    li = np.fromiter((i for f in F for i in f[0]), np.int64, int(ln.sum()))
    # suelda vértices iguales para que las normales y los índices salgan compartidos
    usados, inv = np.unique(li, return_inverse=True)
    q = np.round(V[usados] * 20000).astype(np.int64)
    _, pr, inv2 = np.unique(q, axis=0, return_index=True, return_inverse=True)
    W, li = V[usados][pr], inv2.ravel()[inv.ravel()]
    # La soldadura a 50 μm puede convertir un remate de letra en un bucle
    # de dos vértices. Blender 5.3 falla al asignar normales a esas caras.
    # Quitarlas antes de crear la malla evita también UV e índices huérfanos.
    cara = np.repeat(np.arange(len(F)),ln)
    orden = np.lexsort((li, cara))
    duplicadas = (li[orden[1:]] == li[orden[:-1]]) & (cara[orden[1:]] == cara[orden[:-1]])
    if duplicadas.any() or (ln<3).any():
        omitir = set(cara[orden[1:][duplicadas]]) | set(np.where(ln<3)[0])
        return _crear(nombre, V, [f for i,f in enumerate(F) if i not in omitir], k)
    me = bpy.data.meshes.new(nombre)
    me.vertices.add(len(W))
    me.vertices.foreach_set('co', np.stack([W[:, 0], -W[:, 2], W[:, 1]], 1).astype(np.float32).ravel())
    me.loops.add(len(li))
    me.loops.foreach_set('vertex_index', li.astype(np.int32))
    me.polygons.add(len(F))
    ini = np.concatenate([[0], np.cumsum(ln)[:-1]]).astype(np.int32)
    me.polygons.foreach_set('loop_start', ini)
    me.polygons.foreach_set('use_smooth', np.ones(len(F), bool))
    me.update(calc_edges=True)
    N, A = _planos(W, li, ini, ln)
    fi = np.repeat(np.arange(len(F)), ln)
    # UV en metros
    uv = np.zeros((len(li), 2))
    exp = np.array([f[1] is not None for f in F])
    if exp.any():
        uv[exp[fi]] = np.array([p for f in F if f[1] is not None for p in f[1]], float)
        if d.get('veta') == 'v' and not k.get('veta_u'):
            uv[exp[fi]] = uv[exp[fi]][:, ::-1]
    if not exp.all():
        s = ~exp[fi]
        uv[s] = _caja_uv(W[li[s]], N[fi[s]], k.get('uv_giro', 0), k.get('uv_origen', (0, 0)), d.get('veta') == 'v', W, k.get('uv_eje'))
    me.uv_layers.new(name='UV').data.foreach_set('uv', uv.astype(np.float32).ravel())
    s = np.array([f[3] for f in F])
    if (s != 0).any():
        me.normals_split_custom_set(_normales(li, fi, N, A, s)[:, [0, 2, 1]] * [1, -1, 1])
    else:
        me.normals_split_custom_set(N[fi][:, [0, 2, 1]] * [1, -1, 1])
    o = bpy.data.objects.new(nombre, me)
    for a in ('nivel', 'parte', 'luz', 'movil'):
        if k.get(a) is not None:
            o[a] = k[a]
    if k.get('tinte') is not None:
        o['tinte'] = [float(c) for c in k['tinte']]
    _pinta(o, k['material'], k.get('tinte'))
    o.matrix_world = _a_bl(_marcos[-1])
    bpy.data.collections['estacion'].objects.link(o)
    return o


def _planos(W, li, ini, ln):
    """Normal y superficie de cada cara (Newell)."""
    sig = np.arange(len(li)) + 1
    fin = ini + ln - 1
    sig[fin] = ini
    a, b = W[li], W[li[sig]]
    c = np.cross(a, b)
    fi = np.repeat(np.arange(len(ini)), ln)
    n = np.stack([np.bincount(fi, c[:, i], len(ini)) for i in range(3)], 1)
    A = np.linalg.norm(n, axis=1)
    return n / np.maximum(A, 1e-15)[:, None], A * .5


def _normales(li, fi, N, A, s, cos_curva=math.cos(math.radians(35)), cos_bisel=math.cos(math.radians(50))):
    """Normales por esquina ponderadas por superficie: los chaflanes toman la de la cara grande."""
    o = np.argsort(li, kind='stable')
    v, f = li[o], fi[o]
    c = np.bincount(v)
    c = c[c > 0]
    st = np.concatenate([[0], np.cumsum(c)[:-1]])
    cc = np.repeat(c, c)                                  # tamaño del grupo de cada esquina
    i = np.repeat(np.arange(len(v)), cc)
    j = np.arange(len(i)) - np.repeat(np.concatenate([[0], np.cumsum(cc)[:-1]]), cc) + np.repeat(np.repeat(st, c), cc)
    a, b = f[i], f[j]
    co = (N[a] * N[b]).sum(1)
    si = (a == b) | ((co > cos_bisel) & ((s[a] < 0) | (s[b] < 0))) | ((co > cos_curva) & (s[a] == s[b]) & (s[a] > 0))
    w = np.where(si, A[b], 0)[:, None] * N[b]
    n = np.stack([np.bincount(i, w[:, k], len(v)) for k in range(3)], 1)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-15)
    r = np.zeros_like(n)
    r[o] = n
    return r


def _caja_uv(p, n, giro, origen, veta, W, eje=None):
    """Proyección de caja orientable: u horizontal sobre la cara, v hacia arriba (o en planta si es suelo o techo)."""
    g = math.radians(giro)
    hor = np.abs(n[:, 1]) > .72
    t = np.stack([n[:, 2], np.zeros(len(n)), -n[:, 0]], 1)
    t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
    b = np.cross(n, t)
    # en planta: u=x, v=-z (visto desde arriba), con el giro pedido
    t[hor] = [math.cos(g), 0, -math.sin(g)]
    b[hor] = [-math.sin(g), 0, -math.cos(g)]
    u, v = (p * t).sum(1), (p * b).sum(1)
    if veta:                                              # la textura corre a lo largo de V: que siga el lado largo de la pieza
        L = eje if eje is not None else [int(np.argmax(np.ptp(W, axis=0)))]
        e = np.zeros(3)
        e[L[0] if isinstance(L, list) else 'xyz'.index(L)] = 1
        cam = np.abs(t @ e) > np.abs(b @ e)
        u, v = np.where(cam, v, u), np.where(cam, u, v)
    return np.stack([u - origen[0], v - origen[1]], 1)


# ---------------------------------------------------------------------------
# Contornos y perfiles
# ---------------------------------------------------------------------------
def rect(x, z, w, d, giro=0):
    """Rectángulo en planta centrado en (x, z)."""
    a = math.radians(giro)
    c, s = math.cos(a), math.sin(a)
    return [(x + c * u + s * v, z - s * u + c * v) for u, v in ((-w / 2, -d / 2), (-w / 2, d / 2), (w / 2, d / 2), (w / 2, -d / 2))]


def circulo(x, z, r, n=32, a0=0, a1=360):
    f = np.radians(np.linspace(a0, a1, n, endpoint=abs(a1 - a0) < 359.9))
    return [(x + r * math.sin(a), z + r * math.cos(a)) for a in f]


def arco(x0, x1, y, flecha, n=16, extremos=True):
    """Puntos (x,y) de un arco de circunferencia de x0 a x1 con esa flecha (negativa: hacia abajo)."""
    a = abs(x1 - x0) / 2
    if abs(flecha) < 1e-6:
        return [(x0, y), (x1, y)]
    s = 1 if flecha > 0 else -1
    f = abs(flecha)
    r = (a * a + f * f) / (2 * f)
    t = math.asin(min(1, a / r))
    if f > a:
        t = math.pi - t
    m, sg = (x0 + x1) / 2, 1 if x1 > x0 else -1
    p = [(m + sg * r * math.sin(u), y + s * (r * math.cos(u) - (r - f))) for u in np.linspace(-t, t, n + 1)]
    return p if extremos else p[1:-1]


IPE = {100: (55, 4.1, 5.7), 120: (64, 4.4, 6.3), 140: (73, 4.7, 6.9), 160: (82, 5, 7.4), 180: (91, 5.3, 8), 200: (100, 5.6, 8.5), 220: (110, 5.9, 9.2),
       240: (120, 6.2, 9.8), 270: (135, 6.6, 10.2), 300: (150, 7.1, 10.7), 330: (160, 7.5, 11.5), 360: (170, 8, 12.7), 400: (180, 8.6, 13.5),
       450: (190, 9.4, 14.6), 500: (200, 10.2, 16), 550: (210, 11.1, 17.2), 600: (220, 12, 19)}
HEB = {100: (100, 6, 10), 120: (120, 6.5, 11), 140: (140, 7, 12), 160: (160, 8, 13), 180: (180, 8.5, 14), 200: (200, 9, 15), 220: (220, 9.5, 16),
       240: (240, 10, 17), 260: (260, 10, 17.5), 280: (280, 10.5, 18), 300: (300, 11, 19), 320: (300, 11.5, 20.5), 340: (300, 12, 21.5),
       360: (300, 12.5, 22.5), 400: (300, 13.5, 24), 450: (300, 14, 26), 500: (300, 14.5, 28), 550: (300, 15, 29), 600: (300, 15.5, 30)}
UPN = {80: (45, 6, 8), 100: (50, 6, 8.5), 120: (55, 7, 9), 140: (60, 7, 10), 160: (65, 7.5, 10.5), 200: (75, 8.5, 11.5), 240: (85, 9.5, 13), 300: (100, 10, 16)}


def perfil(nombre):
    """Sección de un laminado, en metros, centrada: 'IPE300', 'HEB260', 'UPN200', 'L80x8', '2L80x8' (dos angulares con cartela
    entre medias), 'T60x7', 'tubo114x5', 'tubo200:20' (20 lados), 'caja200x100', 'pletina120x12', 'H400x300x14x24'.
    Devuelve una lista de contornos."""
    import re
    m = re.match(r'(2L|[A-Za-z]+)([\d.]+)((?:x[\d.]+)*)(?::(\d+))?$', nombre)
    t, a = m[1], float(m[2]) / 1000
    r = [float(x) / 1000 for x in m[3].split('x')[1:]]
    n = int(m[4] or 0)
    if t in ('IPE', 'HEB', 'H'):
        b, tw, tf = r if t == 'H' else [x / 1000 for x in (IPE if t == 'IPE' else HEB)[int(m[2])]]
        h, b, w = a / 2, b / 2, tw / 2
        return [[(-b, -h), (b, -h), (b, -h + tf), (w, -h + tf), (w, h - tf), (b, h - tf), (b, h), (-b, h), (-b, h - tf), (-w, h - tf), (-w, -h + tf), (-b, -h + tf)]]
    if t == 'UPN':
        b, tw, tf = [x / 1000 for x in UPN[int(m[2])]]
        h = a / 2
        return [[(-b / 2, -h), (b / 2, -h), (b / 2, -h + tf), (-b / 2 + tw, -h + tf), (-b / 2 + tw, h - tf), (b / 2, h - tf), (b / 2, h), (-b / 2, h)]]
    if t in ('L', '2L', 'T'):
        e = r[-1] if r else a / 10
        c = a * .29
        L = [(0, 0), (a, 0), (a, e), (e, e), (e, a), (0, a)]
        if t == 'L':
            return [[(x - c, y - c) for x, y in L]]
        if t == 'T':
            return [[(-a / 2, 0), (a / 2, 0), (a / 2, e), (e / 2, e), (e / 2, a), (-e / 2, a), (-e / 2, e), (-a / 2, e)]]
        s = .005
        return [[(x + s, y - c) for x, y in L], [(-x - s, y - c) for x, y in L][::-1]]
    if t == 'tubo':
        n = n or (16 if a > .15 else 12 if a > .07 else 8)
        return [[(a / 2 * math.cos(2 * math.pi * i / n), a / 2 * math.sin(2 * math.pi * i / n)) for i in range(n)]]
    if t in ('caja', 'pletina'):
        b = r[0] if r else a
        return [achaflana([(-a / 2, -b / 2), (a / 2, -b / 2), (a / 2, b / 2), (-a / 2, b / 2)], min(.006, min(a, b) * .12) if t == 'caja' else 0)]
    raise ValueError(nombre)


def _perf(p):
    if isinstance(p, str):
        return perfil(p)
    return [p] if not isinstance(p[0][0], (list, tuple, np.ndarray)) else p


def barra(m, p, q, seccion, arriba=(0, 1, 0), tapas=False):
    """Añade a la malla m una barra recta de p a q con esa sección. `arriba` orienta el alma."""
    d = np.subtract(q, p)
    if abs(np.dot(d / np.linalg.norm(d), arriba)) > .999:
        arriba = (0, 0, 1) if abs(arriba[1]) > .5 else (0, 1, 0)
    for s in _perf(seccion):
        m.extruir(s, [p, q], arriba, tapas=(tapas, tapas))
    return m


# ---------------------------------------------------------------------------
# Piezas sencillas
# ---------------------------------------------------------------------------
def caja(x, y, z, w, h, d, giro=0, bisel=.006, sin='', nombre='caja', **k):
    """Caja apoyada en y, centrada en (x, z). sin='-y' quita la cara que no se ve."""
    with marco(x, z, giro, y):
        return Malla().caja(-w / 2, w / 2, 0, h, -d / 2, d / 2, bisel, sin).objeto(nombre, **k)


def prisma(contorno, y0, y1, huecos=(), bisel=.006, sin='', nombre='prisma', **k):
    return Malla().prisma(contorno, y0, y1, huecos, bisel, sin).objeto(nombre, **k)


def solado(contorno, y, losa=None, junta=None, traba=None, giro=0, origen=(0, 0), huecos=(), nombre='solado', **k):
    """Pavimento de una sola cara. losa=(ancho, largo) da el despiece; giro y origen lo colocan. `huecos`: escaleras, pozos."""
    mat = _losa(k.pop('material', None) or _pila[-1]['material'], losa, junta, traba)
    return Malla().tapa(contorno, y, True, huecos).objeto(nombre, material=mat, uv_giro=giro, uv_origen=origen, **k)


def techo(contorno, y, losa=None, junta=None, huecos=(), giro=0, origen=(0, 0), nombre='techo', **k):
    """Cara inferior lisa (yeso, placa, bandeja) mirando hacia abajo."""
    mat = _losa(k.pop('material', None) or 'yeso', losa, junta)
    return Malla().tapa(contorno, y, False, huecos).objeto(nombre, material=mat, uv_giro=giro, uv_origen=origen, **k)


def forjado(contorno, y, canto=.4, huecos=(), material='hormigon-liso', suelo=None, bajo=None, bisel=.012, nombre='forjado', **k):
    """Losa con canto: cara superior en y. `suelo` y `bajo` son los acabados de arriba y de abajo (None = sin esa cara, si
    la tapa un solado o un falso techo). Los huecos salen con su canto."""
    m = Malla(material)
    m.prisma(contorno, y - canto, y, huecos, bisel, ' '.join(['+y', '-y']))
    c = _ccw(_limpia(contorno) * [1, -1])
    if suelo:
        m.mat = suelo
        m.tapa(contorno, y, True, huecos)
    if bajo:
        m.mat = bajo
        m.tapa(contorno, y - canto, False, huecos)
    return m.objeto(nombre, **k)


def moldura(perfil_, camino, arriba=(0, 1, 0), cerrado=False, tapas=True, nombre='moldura', **k):
    """Perfil [(vuelo, altura)…] barrido por una línea 3D a inglete: cornisas, zócalos, impostas, canalones.
    El vuelo positivo sale a la DERECHA según se anda por el camino, igual que la cara exterior de muro()."""
    m = Malla()
    for s in _perf(perfil_):
        m.extruir(np.asarray(s, float) * [-1, 1], camino, arriba, cerrado, tapas)
    return m.objeto(nombre, **k)


def torno(perfil_, x=0, z=0, y=0, n=32, nombre='torno', **k):
    """Pieza de revolución: columnas, basas, capiteles, bolardos. perfil [(radio, altura)…] de abajo arriba."""
    return Malla().torno(perfil_, x, z, n, y=y).objeto(nombre, **k)


def viga(p, q, seccion='IPE300', arriba=(0, 1, 0), tapas=True, nombre='viga', **k):
    k.setdefault('material', 'acero-pintado')
    return barra(Malla(), p, q, seccion, arriba, tapas).objeto(nombre, **k)


def repetir(grupo, sitios, nombre=None):
    """Instancias de una pieza: sitios [(x, y, z), (x, y, z, giro), (x, y, z, giro, escala)…] en el marco en curso.
    La pieza se modela en el origen; la original pasa al primer sitio."""
    sitios = [tuple(s) + (0,) * (4 - len(s)) if len(s) < 4 else tuple(s) for s in sitios]
    sal = Grupo()
    if not sitios:
        return borrar(grupo) or sal
    F = _marcos[-1]
    FI = np.linalg.inv(F)
    for o in grupo:
        rel = FI @ _de_bl(o.matrix_world)
        o['repetido'] = nombre or o.name
        for i, s in enumerate(sitios):
            c = o if i == 0 else o.copy()
            c.matrix_world = _a_bl(F @ _mat(*s[:5]) @ rel)
            if i:
                bpy.data.collections['estacion'].objects.link(c)
            sal.append(c)
    return sal


def borrar(grupo):
    for o in list(grupo):
        bpy.data.objects.remove(o)


# ---------------------------------------------------------------------------
# Muros con huecos
# ---------------------------------------------------------------------------
def ventana(s, ancho, alto, alfeizar=1.0, arco=0., hojas=2, travesanos=0, material='aluminio', tinte=None, vidrio='vidrio',
            retranqueo=.12, vierteaguas=True, recercado=0., puerta=False, abierta=False, seccion=.055):
    """Hueco de muro(): `s` es el centro medido desde el arranque. arco: flecha del arco (ancho/2 = medio punto).
    recercado: ancho de la faja que rodea el hueco por fuera. abierta=True: sin carpintería."""
    return dict(s=s, w=ancho, h=alto, y=0. if puerta else alfeizar, arco=arco, hojas=hojas, trav=travesanos, mat=material, tinte=tinte,
                vidrio=vidrio, ret=retranqueo, vier=vierteaguas and not puerta, rec=recercado, puerta=puerta, abierta=abierta, sec=seccion)


def puerta(s, ancho, alto, **k):
    return ventana(s, ancho, alto, puerta=True, **k)


def _hueco(h, d=0., n=14):
    """Contorno antihorario (s, y) del hueco, crecido d. Las puertas bajan hasta el suelo sin crecer por abajo."""
    a, b, y0, y1 = h['s'] - h['w'] / 2, h['s'] + h['w'] / 2, h['y'], h['y'] + h['h']
    if h['arco'] > 0:
        c = [(a, y0), (b, y0)] + arco(b, a, y1 - h['arco'], h['arco'], n)
        c = _limpia(c)
    else:
        c = np.array([(a, y0), (b, y0), (b, y1), (a, y1)])
    if d:
        c = dentro(c, -d)
        if h['puerta']:
            c[:, 1] = np.maximum(c[:, 1], y0)
    return c


def muro(a, b, y0, y1, grueso=.3, huecos=(), material=None, material_int=None, tinte_int=None, bisel=.008, jambas=None, remates=(True, True),
         coronado=True, zocalo=None, perfil_sup=None, nombre='muro', **k):
    """Muro de a=(x,z) a b=(x,z). La cara exterior queda a la DERECHA andando de a a b y pasa justo por esa línea; el grueso va
    hacia la izquierda. Con contornos antihorarios vistos desde arriba, la derecha es fuera.
    huecos: ventana(...) y puerta(...). material_int: acabado interior. perfil_sup: [(s, y)…] remate superior no horizontal (hastiales)."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    L = float(np.linalg.norm(b - a))
    giro = math.degrees(math.atan2(-(b - a)[1], (b - a)[0]))            # eje x local = sentido del muro
    mat = material or k.pop('material', None) or _pila[-1]['material']
    mi, mj = material_int or mat, jambas or mat
    g = Grupo()
    with marco(a[0], a[1], giro, y0):
        H = y1 - y0
        # Marco local: x = avance, exterior en z = 0 mirando a +z, interior en z = -grueso
        m = Malla(mat)
        sup = [(L, H), (0, H)] if perfil_sup is None else [(s, y - y0) for s, y in sorted(perfil_sup, reverse=True)]
        cont = np.array([(0, 0), (L, 0)] + sup, float)
        ks = []
        fuera_puertas = []
        for h in huecos:
            assert h['w'] / 2 - 1e-6 <= h['s'] <= L - h['w'] / 2 + 1e-6, 'Hueco fuera del muro en s=%g' % h['s']
            ks.append((_hueco(h, bisel), _hueco(h), h))
        # las puertas muerden el borde inferior del contorno: así no hay cara bajo el umbral
        bajo = sorted([q for q in ks if q[2]['y'] <= 1e-6], key=lambda q: q[2]['s'])
        for lado, z, mt in ((0, 0., mat), (1, -grueso, mi)):
            c = [(0., 0.)]
            for ext, _, h in bajo:
                p = [tuple(q) for q in ext]
                i = int(np.lexsort((np.array(p)[:, 0], np.array(p)[:, 1]))[0])
                p = p[i:] + p[:i]                                       # empieza abajo a la izquierda, antihorario
                p = [p[0]] + p[1:][::-1]                                # sube, cruza y baja: el muro queda a la izquierda
                c += p
            c += [(L, 0.)] + sup
            c = np.array(c)
            hs = [q[0][::-1] for q in ks if q[2]['y'] > 1e-6]
            m.mat = mt
            m._plana(c, hs, lambda p: (p[0], p[1], z), haz=not lado, uv=lambda p: (p[0], p[1] + y0))
        # jambas, dintel y alféizar con las aristas matadas
        m.mat = mj
        for ext, neto, h in ks:
            n = len(neto)
            anillos = [(ext, 0.), (neto, -bisel), (neto, -grueso + bisel), (ext, -grueso)] if bisel else [(neto, 0.), (neto, -grueso)]
            ini = []
            for c, z in anillos:
                ini.append(len(m.V))
                m.V += [(p[0], p[1], z) for p in c]
            q = m._quiebros(neto)
            lp = np.concatenate([[0], np.cumsum(np.linalg.norm(np.roll(neto, -1, 0) - neto, axis=1))])
            for r in range(len(ini) - 1):
                ch = bool(bisel) and r != 1
                for i in range(n):
                    j = (i + 1) % n
                    if h['puerta'] and neto[i][1] <= 1e-6 and neto[j][1] <= 1e-6:
                        continue
                    za, zb = anillos[r][1], anillos[r + 1][1]
                    m._f([ini[r] + i, ini[r] + j, ini[r + 1] + j, ini[r + 1] + i], [(lp[i], za), (lp[i + 1], za), (lp[i + 1], zb), (lp[i], zb)],
                         -1 if ch else (1 if q[i] else 0))
        # cantos
        m.mat = mat
        if remates[0]:
            m.cara([(0, 0, -grueso), (0, 0, 0), (0, sup[-1][1], 0), (0, sup[-1][1], -grueso)])
        if remates[1]:
            m.cara([(L, 0, 0), (L, 0, -grueso), (L, sup[0][1], -grueso), (L, sup[0][1], 0)])
        if coronado:
            for (s0, h0), (s1, h1) in zip(sup[:-1], sup[1:]):
                m.cara([(s0, h0, 0), (s0, h0, -grueso), (s1, h1, -grueso), (s1, h1, 0)])
        g += m.objeto(nombre, **k)
        if tinte_int is not None and mi != mat:
            for o in g:
                if o['material'] == mi:
                    o['tinte'] = list(tinte_int)
                    _pinta(o, mi, tinte_int)
        for _, neto, h in ks:
            if not h['abierta']:
                g += _carpinteria(neto, h, grueso, k)
            if h['vier']:
                g += _vierteaguas(h, grueso, k)
            if h['rec']:
                g += _recercado(neto, h, k)
    return g


def _carpinteria(neto, h, grueso, k):
    """Marco, hojas, travesaños y vidrio, a `ret` metros de la cara exterior."""
    k = {a: b for a, b in k.items() if a not in ('material', 'tinte')}
    t, e, z = h['sec'], .07, -h['ret'] - .035
    m = Malla(h['mat'])
    sec = achaflana([(0, -e / 2), (t, -e / 2), (t, e / 2), (0, e / 2)], .004)
    _marco_anillo(m, neto, sec, z, h['puerta'])
    a, b = h['s'] - h['w'] / 2 + t, h['s'] + h['w'] / 2 - t
    y0, y1 = h['y'] + (0 if h['puerta'] else t), h['y'] + h['h'] - h['arco']
    arranque = y1 if h['arco'] else y1 - t
    for i in range(1, h['hojas']):
        x = a + (b - a) * i / h['hojas']
        tope = arranque
        if h['arco'] and h['arco'] >= h['w'] * .3:
            pass
        m.caja(x - t * .42, x + t * .42, y0, tope, z - e * .45, z + e * .45, .004, '-y +y')
    ys = [y0 + (arranque - y0) * i / (h['trav'] + 1) for i in range(1, h['trav'] + 1)]
    if h['arco']:
        ys.append(arranque)
    for y in ys:
        m.caja(a, b, y - t * .4, y + t * .4, z - e * .42, z + e * .42, .004, '-x +x')
    if h['puerta']:
        for i in range(h['hojas']):
            x0 = a + (b - a) * i / h['hojas']
            x1 = a + (b - a) * (i + 1) / h['hojas']
            m.caja(x0, x1, .012, .11, z - .02, z + .02, .004)
            tx = x1 - .13 if i % 2 == 0 else x0 + .13
            for s in (-1, 1):
                barra(m, (tx, .85, z + s * .055), (tx, 1.35, z + s * .055), 'tubo30:8', tapas=True)
    g = m.objeto('carpintería', tinte=h['tinte'], **k)
    if h['vidrio']:
        v = Malla(h['vidrio'])
        v._plana(np.asarray(dentro(neto, t * .8)), [], lambda p: (p[0], p[1], z), True)
        g += v.objeto('vidrio', **{**k, 'luz': 0})
    return g


def _marco_anillo(m, neto, sec, z, abierto_abajo=False):
    """Barre una sección [(hacia dentro del hueco, fondo)…] por el contorno del hueco."""
    c = np.asarray(neto, float)
    if abierto_abajo:                                       # puerta: empieza abajo a la derecha y sube
        i = int(np.argmin(np.where(c[:, 1] <= 1e-6, -c[:, 0], 1e9)))
        c = np.roll(c, -i, 0)
        lin = [(p[0], p[1], z) for p in c]
        m.extruir([(p[0], p[1]) for p in sec], lin, (0, 0, 1), tapas=(False, False))
    else:
        m.extruir([(p[0], p[1]) for p in sec], [(p[0], p[1], z) for p in c], (0, 0, 1), cerrado=True)


def _vierteaguas(h, grueso, k, mat=None):
    k = {a: b for a, b in k.items() if a not in ('material', 'tinte')}
    r, w = h['ret'], h['w'] / 2 + .06
    m = Malla(mat or 'caliza-lisa')
    p = achaflana([(-.05, -.055), (-.05, -.005), (r, .018), (r, -.055)], .005)
    # sección en el plano (z,y): se barre a lo largo de x
    m.extruir([(q[0], q[1]) for q in p], [(h['s'] + w, h['y'], 0), (h['s'] - w, h['y'], 0)], (0, 1, 0))
    return m.objeto('vierteaguas', **k)


def _recercado(neto, h, k):
    k = {a: b for a, b in k.items() if a not in ('material', 'tinte')}
    r, v = h['rec'], .035
    m = Malla('caliza-lisa')
    sec = achaflana([(-r, -.02), (0, -.02), (0, v), (-r, v)], .008)
    _marco_anillo(m, neto, sec, 0., h['puerta'])
    return m.objeto('recercado', **k)


# ---------------------------------------------------------------------------
# Pilares, basas y capiteles
# ---------------------------------------------------------------------------
def pilar(x, z, y0, y1, seccion=.5, basa=None, capitel=None, n=28, material=None, giro=0, bisel=.012, nombre='pilar', **k):
    """seccion: número = redondo de ese diámetro; (w, d) = rectangular; 'HEB300' = laminado.
    basa / capitel: True (de libro), perfil [(vuelo, alto)…] o ('placa', lado, grueso) para el acero."""
    mat = material or _pila[-1]['material']
    H = y1 - y0
    m = Malla(mat)
    with marco(x, z, giro, y0):
        if isinstance(seccion, str):
            for s in _perf(seccion):
                m.extruir(s, [(0, 0, 0), (0, H, 0)], (0, 0, 1), tapas=(False, False))
            for lado, y in ((basa, 0), (capitel, H)):
                if lado:
                    a, e = (lado[1], lado[2]) if isinstance(lado, tuple) else (.5, .03)
                    m.caja(-a / 2, a / 2, y if y == 0 else y - e, y + e if y == 0 else y, -a / 2, a / 2, .004, '-y' if y == 0 else '')
                    if y == 0:
                        for sx in (-1, 1):
                            for sz in (-1, 1):
                                m.torno([(.022, 0), (.022, .022), (.012, .022), (.012, .05), (0, .05)], sx * a * .4, sz * a * .4, 6, y=e)
        else:
            def tr(v):
                return [(0, 0)] if not v else v
            ba = [(.10, 0), (.10, .10), (.075, .125), (.085, .15), (.075, .175), (.03, .19), (.02, .215), (0, .235)] if basa is True else tr(basa)
            ca = [(0, 0), (.022, .02), (.022, .045), (0, .06), (0, .14), (.03, .155), (.085, .225), (.10, .24), (.10, .32)] if capitel is True else tr(capitel)
            hb, hc = ba[-1][1], ca[-1][1]
            perf = ([(v, h) for v, h in ba] if basa else [(0, 0)]) + ([(v, H - hc + h) for v, h in ca] if capitel else [(0, H)])
            if isinstance(seccion, (int, float)):
                r = seccion / 2
                m.torno([(r + v, h) for v, h in perf], n=n)
            else:
                w, d = seccion
                q = achaflana(_ccw([(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]), bisel)
                ini = []
                for v, h in perf:
                    ini.append(len(m.V))
                    m.V += [(p[0], h, -p[1]) for p in dentro(q, -v)]
                L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.roll(q, -1, 0) - q, axis=1))])
                for a, b, (v0, h0), (v1, h1) in zip(ini[:-1], ini[1:], perf[:-1], perf[1:]):
                    for i in range(len(q)):
                        j = (i + 1) % len(q)
                        corto = L[i + 1] - L[i] < 1.6 * bisel
                        m._f([a + i, a + j, b + j, b + i], None if h1 - h0 < 1e-6 or abs(v1 - v0) > 1e-6 else [(L[i], h0), (L[i + 1], h0), (L[i + 1], h1), (L[i], h1)], -1 if corto else 0)
        return m.objeto(nombre, **k)


# ---------------------------------------------------------------------------
# Celosías: cerchas y arcos
# ---------------------------------------------------------------------------
def _cartela(m, p, dirs, lado, e=.012, roblones=0):
    """Chapa de nudo en el plano XY, con las esquinas cortadas; roblones: cabezas por barra."""
    c = np.array(p[:2], float)
    pts = []
    for d in dirs:
        d = np.array(d[:2], float)
        d /= max(np.linalg.norm(d), 1e-9)
        t = np.array([-d[1], d[0]])
        pts += [c + d * lado + t * lado * .32, c + d * lado - t * lado * .32]
    from scipy.spatial import ConvexHull
    h = np.array(pts)[ConvexHull(np.array(pts)).vertices]
    m.extruir([(q[0] - c[0], q[1] - c[1]) for q in h], [(c[0], c[1], p[2] - e / 2), (c[0], c[1], p[2] + e / 2)], (0, 1, 0))
    for d in dirs if roblones else ():
        d = np.array(d[:2], float)
        d /= max(np.linalg.norm(d), 1e-9)
        for i in range(roblones):
            q = c + d * lado * (.35 + .55 * i / max(1, roblones - 1))
            for s in (-1, 1):
                a = len(m.V)
                r, z = .013, p[2] + s * e / 2
                m.V += [(q[0] + r * math.cos(t), q[1] + r * math.sin(t), z) for t in np.arange(6) * math.pi / 3] + [(q[0], q[1], z + s * .012)]
                for t in range(6):
                    ix = [a + t, a + (t + 1) % 6, a + 6]
                    m._f(ix if s > 0 else ix[::-1], None, 1)


def cercha(luz, canto, paneles=8, tipo='warren', cordon='caja120x120', diagonal='tubo76x4', montante=None, flecha=0., cartelas=True,
           roblones=0, apoyo=0., forma='recta', material='acero-pintado', nombre='cercha', **k):
    """Cercha plana en el plano XY local, centrada en x=0, cordón inferior en y=0. Úsala con repetir() o dentro de marco().
    tipo: 'warren', 'warren-montantes', 'pratt', 'howe', 'cruz', 'virendel'.
    forma: 'recta' (cordones paralelos) · 'dos-aguas' (cordón superior sube `flecha` en el centro) · 'arco' (ídem curvo) ·
    'arqueada' (los dos cordones suben). `apoyo`: canto en los extremos en las de dos aguas."""
    n = paneles
    xs = np.linspace(-luz / 2, luz / 2, n + 1)

    def sube(x):
        t = 1 - abs(2 * x / luz)
        return flecha * (t if forma == 'dos-aguas' else 1 - (2 * x / luz) ** 2)
    yi = [sube(x) if forma == 'arqueada' else 0. for x in xs]
    ys = [y + canto + (sube(x) if forma in ('dos-aguas', 'arco', 'arqueada') else 0) for x, y in zip(xs, yi)]
    if forma in ('dos-aguas', 'arco') and canto == 0:
        ys = [max(y, apoyo) for y in ys]
    A, S = [(x, y, 0) for x, y in zip(xs, yi)], [(x, y, 0) for x, y in zip(xs, ys)]
    m = Malla(material)
    diag, mont = diagonal, montante or diagonal
    B = []
    if tipo == 'warren':
        B += [(S[i], A[i + 1], diag) if i % 2 == 0 else (A[i], S[i + 1], diag) for i in range(n)]
        inf = [A[i] for i in range(1, n, 2)] if n % 2 == 0 else A
        A = [A[0]] + [a for a in A[1:-1]] + [A[-1]]
        B += [(A[0], S[0], mont), (A[-1], S[-1], mont)]
    else:
        B += [(A[i], S[i], mont) for i in range(n + 1) if np.linalg.norm(np.subtract(A[i], S[i])) > .02]
        for i in range(n):
            izq = i < n / 2
            if tipo == 'warren-montantes':
                B.append((S[i], A[i + 1], diag) if i % 2 == 0 else (A[i], S[i + 1], diag))
            elif tipo == 'pratt':
                B.append((S[i], A[i + 1], diag) if izq else (A[i], S[i + 1], diag))
            elif tipo == 'howe':
                B.append((A[i], S[i + 1], diag) if izq else (S[i], A[i + 1], diag))
            elif tipo == 'cruz':
                B += [(S[i], A[i + 1], diag), (A[i], S[i + 1], diag)]
    _celosia(m, [A, S], B, cordon, cartelas, roblones, canto)
    return m.objeto(nombre, **k)


def _celosia(m, cordones, barras, cordon, cartelas, roblones, canto):
    for i, c in enumerate(cordones):
        for s in _perf(cordon):
            s = np.asarray(s, float)
            if i and not isinstance(cordon, list):
                s = s * [1, -1]                             # el angular del cordón superior mira hacia abajo
            m.extruir(s, c, (0, 1, 0) if abs(np.diff(np.asarray(c)[:, 0])).min() > .02 * abs(np.diff(np.asarray(c)[:, 1])).max() else (0, 0, 1))
    nudo = {}
    for p, q, s in barras:
        if np.linalg.norm(np.subtract(p, q)) < .05:
            continue
        for t in _perf(s):
            m.extruir(t, [p, q], (0, 0, 1), tapas=(False, False))
        for a, b in ((p, q), (q, p)):
            nudo.setdefault(tuple(np.round(a, 4)), []).append(np.subtract(b, a))
    if cartelas:
        L = cartelas if isinstance(cartelas, float) else min(.32, max(.12, canto * .16))
        cad = {tuple(np.round(p, 4)): (c, i) for c in cordones for i, p in enumerate(c)}
        for p, d in nudo.items():
            if p in cad:
                c, i = cad[p]
                d = d + [np.subtract(c[j], c[i]) for j in (i - 1, i + 1) if 0 <= j < len(c)]
            if len(d) > 1:
                _cartela(m, p, d, L, .014, roblones)


def arco_celosia(luz, flecha, canto=.9, paneles=16, tipo='cruz', cordon='2L90x9', diagonal='L60x6', montante='L70x7', arranque=0., canto_apoyo=None,
                 punta=0., cartelas=True, roblones=0, material='acero-pintado', nombre='arco', **k):
    """Arco de celosía en el plano XY local, centrado, con el intradós arrancando en y=arranque y clave en arranque+flecha.
    canto_apoyo: canto en los arranques (por defecto, igual). punta>0 lo hace apuntado."""
    a = luz / 2
    ca = canto if canto_apoyo is None else canto_apoyo
    pts = np.array(arco(-a, a, arranque, flecha, paneles))
    if punta:
        pts[:, 1] += punta * np.maximum(0, 1 - np.abs(pts[:, 0]) / a) ** 1.0 * 1.
    t = np.gradient(pts, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    nr = np.stack([-t[:, 1], t[:, 0]], 1)
    f = np.abs(np.linspace(-1, 1, paneles + 1)) ** 1.5
    ext = pts + nr * (canto + (ca - canto) * f)[:, None]
    I, S = [(*p, 0.) for p in pts], [(*p, 0.) for p in ext]
    B = [(I[i], S[i], montante) for i in range(paneles + 1)]
    for i in range(paneles):
        if tipo == 'cruz':
            B += [(I[i], S[i + 1], diagonal), (S[i], I[i + 1], diagonal)]
        else:
            B.append((I[i], S[i + 1], diagonal) if (i % 2 == 0) else (S[i], I[i + 1], diagonal))
    m = Malla(material)
    _celosia(m, [I, S], B, cordon, cartelas, roblones, canto)
    return m.objeto(nombre, **k)


# ---------------------------------------------------------------------------
# Cubiertas: bóveda, cúpula, lucernario, faldones, zinc, teja
# ---------------------------------------------------------------------------
def boveda(luz, largo, flecha, y=0., grueso=.12, n=24, tramos=None, dentro_mat='yeso', fuera_mat='zinc', nombre='boveda', **k):
    """Bóveda de cañón a lo largo de z, centrada, con arranque en y. Dos caras y cantos."""
    p = np.array(arco(luz / 2, -luz / 2, y, flecha, n))
    nr = np.gradient(p, axis=0)
    nr = np.stack([nr[:, 1], -nr[:, 0]], 1) / np.linalg.norm(nr, axis=1, keepdims=True)
    q = p + nr * grueso
    t = tramos or max(1, int(round(largo / 12)))
    zs = np.linspace(-largo / 2, largo / 2, t + 1)
    m = Malla(dentro_mat)
    m.extruir(p[::-1], [(0, 0, z) for z in zs], abierto=True)
    m.mat = fuera_mat
    m.extruir(q, [(0, 0, z) for z in zs], abierto=True)
    for i in range(n):                                    # testeros
        for z, s in ((largo / 2, 1), (-largo / 2, -1)):
            f = [(*p[i], z), (*q[i], z), (*q[i + 1], z), (*p[i + 1], z)]
            m.cara(f if s > 0 else f[::-1])
    for i, s in ((0, 1), (n, -1)):                         # apoyos
        f = [(*p[i], -largo / 2), (*q[i], -largo / 2), (*q[i], largo / 2), (*p[i], largo / 2)]
        m.cara(f if s > 0 else f[::-1])
    return m.objeto(nombre, **k)


def cupula(r, y=0., flecha=None, grueso=.15, n=48, anillos=12, oculo=0., dentro_mat='yeso', fuera_mat='zinc', nervios=0, nombre='cupula', **k):
    """Casquete sobre el origen, arranque en y. oculo: radio del hueco de la linterna. nervios: gajos marcados por fuera."""
    f = flecha or r
    R = (r * r + f * f) / (2 * f)
    t0, t1 = math.asin(min(1, r / R)), math.asin(min(1, oculo / R)) if oculo else 0.
    if f > r:
        t0 = math.pi - t0
    ang = np.linspace(t0, t1, anillos + 1)
    c = f - R
    m = Malla(fuera_mat)
    m.torno([((R + grueso) * math.sin(a), c + (R + grueso) * math.cos(a)) for a in ang], n=n, y=y)
    m.mat = dentro_mat
    m.torno([(R * math.sin(a), c + R * math.cos(a)) for a in ang][::-1], n=n, y=y)
    m.mat = fuera_mat
    m.torno([(R * math.sin(ang[0]), c + R * math.cos(ang[0])), ((R + grueso) * math.sin(ang[0]), c + (R + grueso) * math.cos(ang[0]))], n=n, y=y)
    if oculo:
        m.torno([((R + grueso) * math.sin(t1), c + (R + grueso) * math.cos(t1)), (R * math.sin(t1), c + R * math.cos(t1))], n=n, y=y)
    for i in range(nervios):
        a = 2 * math.pi * i / nervios
        q = [((R + grueso) * math.sin(b) * math.sin(a), y + c + (R + grueso) * math.cos(b), (R + grueso) * math.sin(b) * math.cos(a)) for b in ang]
        d = np.array([math.sin(a), 0, math.cos(a)])
        m.extruir([(-.05, -.02), (.05, -.02), (.04, .06), (-.04, .06)], q, tuple(d) if t0 < math.pi / 2 + .01 else (0, 1, 0))
    return m.objeto(nombre, **k)


def lucernario(ancho, largo, y=0., pendiente=25., modulo=1.2, dos_aguas=True, zocalo=.35, carpinteria='aluminio', tinte=None, vidrio='vidrio',
               base='zinc', cierres=True, nombre='lucernario', **k):
    """Lucernario corrido a lo largo de z, centrado: zócalo, cerco, montantes cada `modulo` y vidrio. y = plano de la cubierta."""
    a, L = ancho / 2, largo / 2
    h = (a if dos_aguas else ancho) * math.tan(math.radians(pendiente))
    yb = y + zocalo
    n = max(1, int(round(largo / modulo)))
    zs = np.linspace(-L, L, n + 1)
    m = Malla(base)
    if zocalo:                                            # zócalo con hueco
        m.prisma(rect(0, 0, ancho + .16, largo + .16), y, yb, [rect(0, 0, ancho - .04, largo - .04)], .008, '-y')
    m.mat = carpinteria
    sec = achaflana([(-.03, -.09), (.03, -.09), (.03, .02), (-.03, .02)], .005)
    cu = (0, yb + h, 0) if dos_aguas else None
    for z in zs:
        if dos_aguas:
            m.extruir(sec, [(-a, yb, z), (0, yb + h, z), (a, yb, z)], (0, 1, 0))
        else:
            m.extruir(sec, [(-a, yb, z), (a, yb + h, z)], (0, 1, 0))
    per = achaflana([(-.045, -.10), (.045, -.10), (.045, .03), (-.045, .03)], .005)
    lineas = [(-a, yb), (a, yb if dos_aguas else yb + h)] + ([(0, yb + h)] if dos_aguas else [])
    for x, yy in lineas:
        m.extruir(per, [(x, yy, -L), (x, yy, L)])
    m.mat = vidrio
    f = [((-a, yb), (0, yb + h)), ((0, yb + h), (a, yb))] if dos_aguas else [((-a, yb), (a, yb + h))]
    for (x0, y0), (x1, y1) in f:                           # un solo paño por agua
        m.cara([(x0, y0 + .005, -L), (x0, y0 + .005, L), (x1, y1 + .005, L), (x1, y1 + .005, -L)])
    if cierres and h > .05:
        for z, s in ((L, 1), (-L, -1)):
            t = [(-a, yb, z), (a, yb, z), (0, yb + h, z)] if dos_aguas else [(-a, yb, z), (a, yb, z), (a, yb + h, z)]
            m.cara(t if s > 0 else t[::-1])
    g = m.objeto(nombre, **k)
    for o in g:
        if o['material'] == carpinteria and tinte is not None:
            o['tinte'] = list(tinte)
            _pinta(o, carpinteria, tinte)
    return g


def faldon(p0, p1, p2, p3, grueso=.12, encima='zinc', debajo='yeso', junta=.5, resalte=.035, nombre='faldon', **k):
    """Paño inclinado de cubierta: p0→p1 es el alero (de izquierda a derecha mirando la cubierta desde fuera), p2→p3 la cumbrera.
    Zinc con juntas alzadas cada `junta` metros; con teja usa cubierta_teja()."""
    q = np.array([p0, p1, p2, p3], float)
    n = np.cross(q[1] - q[0], q[3] - q[0])
    n /= np.linalg.norm(n)
    e = q - n * grueso
    m = Malla(encima)
    m.cara(q)
    for i in range(4):
        j = (i + 1) % 4
        m.cara([e[i], e[j], q[j], q[i]])
    m.mat = debajo
    m.cara(e[::-1])
    if junta:
        m.mat = encima
        L = np.linalg.norm(q[1] - q[0])
        c = max(1, int(round(L / junta)))
        for i in range(1, c):
            t = i / c
            a, b = q[0] + (q[1] - q[0]) * t, q[3] + (q[2] - q[3]) * t
            m.extruir([(-.009, 0), (.009, 0), (.006, resalte), (-.006, resalte)], [a, b], tuple(n), tapas=(True, False))
    return m.objeto(nombre, **k)


def cubierta_teja(p0, p1, p2, p3, paso=.235, solape=.40, n=6, debajo=None, grueso=.1, tinte=None, nombre='teja', **k):
    """Teja curva: canales y cobijas de verdad (perfil ondulado con escalón en cada hilada). Mismo orden de puntos que faldon()."""
    q = np.array([p0, p1, p2, p3], float)
    u, v = q[1] - q[0], q[3] - q[0]
    L, S = np.linalg.norm(u), np.linalg.norm(v)
    u, v = u / L, v / S
    w = np.cross(u, v)
    c, f = max(1, int(round(L / paso))), max(1, int(round(S / solape)))
    m = Malla('teja')
    lx = np.linspace(0, L, c * n + 1)
    ond = np.abs(np.cos(np.pi * lx / (L / c))) ** .7 * .075
    for i in range(f):                                    # cada hilada monta sobre la de abajo
        a, b = S * i / f, S * (i + 1) / f + .03
        A = q[0] + np.outer(lx, u) + v * a + np.outer(ond + .030, w)
        B = q[0] + np.outer(lx, u) + v * min(b, S) + np.outer(ond + .004, w)
        s = len(m.V)
        m.V += [tuple(p) for p in np.concatenate([A, B, A - w * .018])]
        t = len(lx)
        for j in range(t - 1):
            uv = [(lx[j], a), (lx[j + 1], a), (lx[j + 1], b), (lx[j], b)]
            m._f([s + j, s + j + 1, s + t + j + 1, s + t + j], uv, 1)
            m._f([s + 2 * t + j, s + 2 * t + j + 1, s + j + 1, s + j], None, 0)
    g = m.objeto(nombre, tinte=tinte, **k)
    if debajo:
        g += Malla(debajo).cara((q - w * grueso)[::-1]).objeto(nombre + ' bajo', **k)
    return g


# ---------------------------------------------------------------------------
# Arquería
# ---------------------------------------------------------------------------
def arqueria(largo, vanos, alto, ancho_vano, y_arranque, grueso=.6, flecha=None, dovelas=13, resalte=.03, canto_dovela=.45, clave=1.25,
             material=None, dovela='caliza-lisa', imposta=True, n=None, material_int=None, y0=0., nombre='arqueria', **k):
    """Muro de `vanos` arcos iguales a lo largo de x desde el origen, exterior en z=0 mirando a +z. Dovelas talladas con junta,
    resaltadas por las dos caras. Huecos hasta el suelo. flecha=None: medio punto."""
    f = flecha or ancho_vano / 2
    paso = largo / vanos
    hs = [ventana(paso * (i + .5), ancho_vano, y_arranque + f, alfeizar=0, puerta=True, arco=f, abierta=True) for i in range(vanos)]
    mat = material or _pila[-1]['material']
    g = muro((0, 0), (largo, 0), y0, y0 + alto, grueso, hs, mat, material_int, nombre=nombre, jambas=dovela, **k)
    m = Malla(dovela)
    a = ancho_vano / 2
    R = (a * a + f * f) / (2 * f)
    t0 = math.asin(min(1, a / R)) if f <= a else math.pi - math.asin(a / R)
    cy = y_arranque + f - R
    j = .004 / R
    for i in range(dovelas):
        a0, a1 = -t0 + 2 * t0 * i / dovelas + j, -t0 + 2 * t0 * (i + 1) / dovelas - j
        h = canto_dovela * (clave if i == dovelas // 2 else 1)
        c = [(R * math.sin(t), cy + R * math.cos(t)) for t in np.linspace(a1, a0, 3)]
        d = [((R + h) * math.sin(t), cy + (R + h) * math.cos(t)) for t in np.linspace(a0, a1, 3)]
        c = achaflana(_ccw(c + d), .008)
        r = resalte * (1.8 if i == dovelas // 2 else 1)
        for z0, z1 in ((-.01, r), (-grueso - r, -grueso + .01)):
            m.extruir(c, [(0, 0, z0), (0, 0, z1)], (0, 1, 0), tapas=(z0 < -.02, z0 > -.02))
    pieza = m.objeto(nombre + ' dovelas', **{q: v for q, v in k.items() if q not in ('tinte',)})
    with contextlib.nullcontext():
        g += repetir(pieza, [(paso * (i + .5), y0, 0) for i in range(vanos)], nombre + ' dovelas')
    if imposta:
        m = Malla(dovela)
        pr = [(0, 0), (.05, 0), (.05, .05), (.09, .09), (.09, .16), (0, .16)]
        ent = paso - ancho_vano
        for i in range(vanos + 1):
            x0 = paso * i - (ent / 2 if i else 0)
            x1 = paso * i + (ent / 2 if i < vanos else 0)
            m.extruir(pr, [(x1, y_arranque - .16, 0), (x1, y_arranque - .16, -grueso), (x0, y_arranque - .16, -grueso), (x0, y_arranque - .16, 0)][::-1], cerrado=True)
        g += m.objeto(nombre + ' imposta', **{**k, 'material': dovela}) if 0 else _mover_y(m, y0).objeto(nombre + ' imposta', **k)
    return g


def _mover_y(m, dy):
    m.V = [(x, y + dy, z) for x, y, z in m.V]
    return m


# ---------------------------------------------------------------------------
# Barandillas y escaleras
# ---------------------------------------------------------------------------
def _reparte(camino, paso, cerrado=False):
    """Puntos cada `paso` (ajustado) sobre una polilínea 3D, con su dirección."""
    c = np.asarray(camino, float)
    r = []
    for a, b in zip(c[:-1], c[1:]):
        L = np.linalg.norm(b - a)
        n = max(1, int(round(L / paso)))
        r += [(a + (b - a) * i / n, (b - a) / L) for i in range(n)]
    return r + ([] if cerrado else [(c[-1], (c[-1] - c[-2]) / np.linalg.norm(c[-1] - c[-2]))])


def barandilla_vidrio(camino, alto=1.0, modulo=1.4, pasamanos='tubo48:12', material='acero-inox', zapata=True, holgura=.012, nombre='barandilla', **k):
    """Vidrio laminado sobre perfil en U de aluminio, con pasamanos. camino: [(x,y,z)…] a ras de suelo (vale en rampa o escalera)."""
    m = Malla(material)
    c = [tuple(p) for p in camino]
    for s in _perf(pasamanos):
        m.extruir(s, [(x, y + alto, z) for x, y, z in c])
    if zapata:
        m.mat = 'aluminio'
        m.extruir(achaflana([(-.035, 0), (.035, 0), (.035, .11), (-.035, .11)], .004), c)
    m.mat = 'vidrio'
    pts = _reparte(c, modulo)
    for (a, d), (b, _) in zip(pts[:-1], pts[1:]):
        L = np.linalg.norm(b - a)
        if L < .05:
            continue
        d = (b - a) / L
        a, b = a + d * holgura / 2, b - d * holgura / 2
        y0, y1 = .10, alto - .025
        m.cara([(a[0], a[1] + y0, a[2]), (b[0], b[1] + y0, b[2]), (b[0], b[1] + y1, b[2]), (a[0], a[1] + y1, a[2])])
    return m.objeto(nombre, **{**k, 'material': None})


def barandilla_acero(camino, alto=1.0, montante='pletina50x12', paso=1.4, barrotes=.11, barrote='tubo14:6', pasamanos='tubo48:12', travesano='pletina40x10',
                     material='acero-pintado', material_pasamanos=None, nombre='barandilla', **k):
    """Montantes, travesaños y barrotes verticales. barrotes=0 pone tres cables horizontales."""
    m = Malla(material)
    c = [tuple(map(float, p)) for p in camino]
    up = lambda h: [(x, y + h, z) for x, y, z in c]
    for h in ((.10, alto - .10) if barrotes else ()):
        for s in _perf(travesano):
            m.extruir(np.asarray(s)[:, ::-1] if False else s, up(h), tapas=True)
    if not barrotes:
        for i in range(4):
            m.extruir(_perf('tubo10:6')[0], up(.18 + (alto - .28) * i / 3))
    for p, d in _reparte(c, paso):
        q = p + [0, alto - .02, 0]
        for s in _perf(montante):
            m.extruir(s, [tuple(p), tuple(q)], tuple(np.cross((0, 1, 0), d)), tapas=(False, False))
        m.caja(p[0] - .05, p[0] + .05, p[1], p[1] + .01, p[2] - .05, p[2] + .05, 0, '-y')
    if barrotes:
        for (p, d), (q, _) in zip(_reparte(c, barrotes)[:-1], _reparte(c, barrotes)[1:]):
            p = (p + q) / 2
            m.extruir(_perf(barrote)[0], [(p[0], p[1] + .10, p[2]), (p[0], p[1] + alto - .10, p[2])], (0, 0, 1), tapas=(False, False))
    m.mat = material_pasamanos or 'acero-inox'
    for s in _perf(pasamanos):
        m.extruir(s, up(alto))
    return m.objeto(nombre, **k)


def escalera(x, z, y0, y1, ancho, giro=0, huella=.30, contrahuella=.17, descansillos=0, material='granito-liso', zanca='hormigon-liso', bandas=True,
             barandilla='acero', nombre='escalera', largo=None, **k):
    """Escalera fija recta: sube de y0 a y1 andando hacia +z local, centrada en (x, z). Peldaño con mamperlán, bandas
    antideslizantes, zanca maciza con canto y barandillas. largo: longitud en planta impuesta (ajusta la huella)."""
    H = y1 - y0
    n = max(2, int(math.ceil(H / contrahuella - 1e-6)))
    ch = H / n
    tramos = descansillos + 1
    por = [n // tramos + (1 if i < n % tramos else 0) for i in range(tramos)]
    dl = 1.4
    hu = huella if largo is None else (largo - dl * descansillos) / (n - tramos)
    L = (n - tramos) * hu + dl * descansillos if largo is None else largo
    g = Grupo()
    w = ancho / 2
    with marco(x, z, giro, y0):
        perf, zz, y = [], -L / 2, 0.
        m, b = Malla(material), Malla('goma')
        pas = [(0., zz)]
        for t, c in enumerate(por):
            for i in range(c):
                m.cara([(-w, y, zz), (-w, y + ch - .004, zz), (w, y + ch - .004, zz), (w, y, zz)][::1])   # contrahuella (mira a -z)
                y += ch
                ult = i == c - 1
                if ult and t == tramos - 1:
                    break
                fondo = dl if ult else hu
                m.caja(-w, w, y - .03, y, zz - .02, zz + fondo, .005, '+z')
                if bandas:
                    b.caja(-w + .02, w - .02, y, y + .003, zz + .02, zz + .07, 0, '-y')
                zz += fondo
            pas.append((y, zz))
        # zanca: polígono lateral
        z_, y_, pts = -L / 2, 0., [(-L / 2, 0.)]
        for t, c in enumerate(por):
            for i in range(c):
                y_ += ch
                pts.append((z_, y_))
                ult = i == c - 1
                if ult and t == tramos - 1:
                    break
                z_ += dl if ult else hu
                pts.append((z_, y_))
        e = .22 / math.cos(math.atan2(ch, hu))
        inf = [(z_, y_ - .35), (z_ - .001, y_ - .35)] if tramos == 1 else []
        abajo = [(z_ + .001, y_), (z_ + .001, y_ - e - ch)]
        zt, yt = L / 2, H
        for t in range(tramos - 1, -1, -1):
            c = por[t]
            z1, y1_ = zt, yt
            z0, y0_ = z1 - (c - 1) * hu, y1_ - c * ch
            abajo += [(z0 + hu * .2, max(y0_ - e * .55, -.0))] if t == 0 else [(z0, y0_ - e + ch * 0), (z0 - dl, y0_ - e)]
            zt, yt = z0 - dl, y0_
        s = Malla(zanca)
        cont = _limpia(np.array(pts + abajo))
        for sx in (-1, 1):                                # laterales y panza
            xx = sx * (w - .002)
            s._plana(_ccw(cont), [], lambda p, xx=xx: (xx, p[1], p[0]), haz=sx < 0)
        ab = [pts[-1]] + abajo + [pts[0]]
        for (za, ya), (zb, yb) in zip(ab[1:-1], ab[2:]):
            s.cara([(-w, ya, za), (w, ya, za), (w, yb, zb), (-w, yb, zb)][::-1])
        g += m.objeto(nombre, **k) + s.objeto(nombre + ' zanca', **{**k, 'material': None})
        if bandas:
            g += b.objeto(nombre + ' bandas', **{**k, 'material': None, 'luz': 0})
        if barandilla:
            linea = []
            for i, (yy, zz) in enumerate(pas):
                if i == 0:
                    linea.append((yy + ch, zz + .02))
                elif i < len(pas) - 1:
                    linea += [(yy, zz - dl), (yy, zz)]
                    linea[-1] = (yy + 0, zz - .0)
                else:
                    linea.append((yy, zz))
            for sx in (-1, 1):
                cam = [(sx * (w - .06), yy, zz) for yy, zz in linea]
                fn = barandilla_vidrio if barandilla == 'vidrio' else barandilla_acero
                g += fn(cam, .95, nombre=nombre + ' barandilla', **{**k, 'material': 'acero-inox' if barandilla == 'vidrio' else 'acero-pintado'})
    return g


# ---------------------------------------------------------------------------
# Falsos techos, luminarias y luces
# ---------------------------------------------------------------------------
def luz_panel(x, y, z, w, d, lm=4000, color=(1, .95, .88), giro=0, nivel=None, abajo=True, visible=True):
    """Luminaria rectangular que emite hacia abajo. Se apunta para el navegador y da luz en el render y el horneado."""
    F = _marcos[-1] @ _mat(x, y, z, giro)
    p, g = F[:3, 3], math.degrees(math.atan2(F[0, 2], F[2, 2]))
    r = dict(tipo='panel', nivel=nivel or _pila[-1]['nivel'], pos=[round(float(c), 3) for c in p], giro=round(math.radians(g), 4),
             color=list(color), lm=lm, medidas=[w, d])
    E.luces.append(r)
    return r


def luz_foco(x, y, z, lm=2500, color=(1, .93, .84), hacia=(0, -1, 0), angulo=70, radio=.09, nivel=None, tipo='foco'):
    F = _marcos[-1]
    p = F @ np.array([x, y, z, 1])
    h = F[:3, :3] @ np.asarray(hacia, float)
    r = dict(tipo=tipo, nivel=nivel or _pila[-1]['nivel'], pos=[round(float(c), 3) for c in p[:3]], hacia=[round(float(c), 3) for c in h / np.linalg.norm(h)],
             color=list(color), lm=lm, angulo=angulo, medidas=[radio * 2])
    E.luces.append(r)
    return r


def luminaria(x, y, z, w=1.2, d=.3, lm=4000, color=(1, .95, .88), giro=0, empotrada=True, material='acero-pintado', tinte=(2.4, 2.4, 2.4), nombre='luminaria', **k):
    """Luminaria con cuerpo, cerco y difusor retranqueado; y = plano del techo. empotrada=False: de superficie, 9 cm de cuerpo."""
    luz_panel(x, y - (.012 if empotrada else .092), z, w, d, lm, color, giro, k.get('nivel'))
    m = Malla(material)
    with marco(x, z, giro, y):
        b = .02
        fuera, den = rect(0, 0, w + 2 * b, d + 2 * b), rect(0, 0, w, d)
        baja = -.012 if empotrada else -.09
        m.prisma(fuera, baja, 0, [den], .003, '+y')
        m.mat = 'lampara'
        m.tapa(den, baja + .006, False)
        g = m.objeto(nombre, tinte=None, **{**k, 'material': material, 'luz': 0})
    for o in g:
        if o['material'] == material:
            o['tinte'] = list(tinte)
            _pinta(o, material, tinte)
    return g


def techo_bandejas(contorno, y, modulo=(1.2, .6), material='techo-bandeja', giro=0, luces=None, lm=3600, color=(1, .95, .88), filas=2, huecos=(),
                   junta=.008, nombre='falso techo', **k):
    """Falso techo de bandejas con junta y luminarias empotradas. luces=(cada_n_x, cada_n_z): una bandeja de cada n es luminaria."""
    c = np.asarray(contorno, float)
    g = Grupo()
    a = math.radians(giro)
    U, W = np.array([math.cos(a), -math.sin(a)]), np.array([math.sin(a), math.cos(a)])
    u, w = c @ U, c @ W
    hs = [list(h) for h in huecos]
    if luces:
        from shapely.geometry import Polygon
        zona = Polygon(c).buffer(-.25)
        for h in huecos:
            zona = zona.difference(Polygon(h).buffer(.2))
        nu, nw = int((u.max() - u.min()) / modulo[0]), int((w.max() - w.min()) / modulo[1])
        sitios = []
        for i in range(luces[0] // 2, nu, luces[0]):
            for j in range(luces[1] // 2, nw, luces[1]):
                p = U * (u.min() + (i + .5) * modulo[0]) + W * (w.min() + (j + .5) * modulo[1])
                r = rect(p[0], p[1], modulo[0] - .05, modulo[1] - .05, giro)
                if zona.contains(Polygon(r)):
                    sitios.append((float(p[0]), y, float(p[1]), giro))
                    hs.append(r)
        if sitios:
            lw, ld = modulo[0] - .05, modulo[1] - .05
            x0, y0, z0, g0 = sitios[0]
            n0 = len(E.luces)
            pieza = luminaria(0, 0, 0, lw - .04, ld - .04, lm, color, 0, **k)
            del E.luces[n0:]
            for s in sitios:
                luz_panel(s[0], y - .012, s[2], lw - .04, ld - .04, lm, color, giro, k.get('nivel'))
            g += repetir(pieza, sitios, nombre + ' luminaria')
    org = (u.min(), -w.min())
    g += techo(contorno, y, modulo, junta, hs, giro, org, nombre, material=material, **k)
    return g


def techo_lamas(contorno, y, ancho=.10, hueco=.03, canto=.06, material='madera', giro=0, negro=True, fondo=.25, nombre='lamas', **k):
    """Lamas de verdad a lo largo del eje z local (giro las orienta), recortadas al contorno, con trasfondo negro encima."""
    from shapely.geometry import Polygon, box
    a = math.radians(giro)
    M = np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]])      # (x,z) -> (u,w)
    q = np.asarray(contorno, float) @ M.T
    pol = Polygon(q)
    u0, w0, u1, w1 = pol.bounds
    m = Malla(material)
    b = min(.004, ancho * .1)
    n = int((u1 - u0) / (ancho + hueco))
    ini = u0 + ((u1 - u0) - n * (ancho + hueco) + hueco) / 2
    for i in range(n):
        c = ini + i * (ancho + hueco)
        r = pol.intersection(box(c, w0 - 1, c + ancho, w1 + 1))
        for t in getattr(r, 'geoms', [r]):
            if t.is_empty or t.area < .02:
                continue
            x0, z0, x1, z1 = t.bounds
            m.caja(x0, x1, y, y + canto, z0 + .003, z1 - .003, b, '+y')
    with marco(0, 0, giro):
        g = m.objeto(nombre, **k)
    if negro:
        g += techo(contorno, y + fondo, nombre=nombre + ' fondo', **{**k, 'material': 'negro', 'luz': 1})
    return g


# ---------------------------------------------------------------------------
# Muro cortina
# ---------------------------------------------------------------------------
def muro_cortina(a, b, y0, y1, modulo=1.5, alturas=None, montante=(.06, .16), travesano=(.05, .10), material='aluminio', tinte=None, vidrio='vidrio',
                 puertas=(), zocalo=None, nombre='muro cortina', **k):
    """Fachada de vidrio de a a b (exterior a la derecha). alturas: cotas relativas de los travesaños intermedios.
    puertas: [(s, ancho, alto)…] huecos libres de paso. zocalo=(alto, material): peto ciego inferior."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    L = float(np.linalg.norm(b - a))
    giro = math.degrees(math.atan2(-(b - a)[1], (b - a)[0]))
    H = y1 - y0
    n = max(1, int(round(L / modulo)))
    xs = list(np.linspace(0, L, n + 1))
    al = [h for h in (alturas if alturas is not None else [2.4] if H > 3.2 else []) if .1 < h < H - .1]
    libre = [(s - w / 2, s + w / 2, h) for s, w, h in puertas]
    for x0, x1, h in libre:
        xs += [x0, x1]
        al += [h] if all(abs(h - q) > .05 for q in al) else []
    xs = sorted({round(x, 4) for x in xs})
    hz = zocalo[0] if zocalo else 0.
    m = Malla(material)
    mw, md = montante
    tw, td = travesano
    dentro_p = lambda x, m_=1e-3: next((h for x0, x1, h in libre if x0 + m_ < x < x1 - m_), 0.)
    with marco(a[0], a[1], giro, y0):
        for x in xs:
            h0 = dentro_p(x)
            m.caja(x - mw / 2, x + mw / 2, h0, H, -md + .03, .03, .004, '-y +y')
        ys = sorted({0., H, *([hz] if hz else []), *al})
        for y in ys:
            for x0, x1 in zip(xs[:-1], xs[1:]):
                if y < dentro_p((x0 + x1) / 2) - 1e-3 or x1 - x0 < mw + .02:
                    continue
                yy = min(max(y, tw / 2), H - tw / 2)
                m.caja(x0 + mw / 2, x1 - mw / 2, yy - tw / 2, yy + tw / 2, -td + .015, .015, .003, '-x +x')
        g = m.objeto(nombre, tinte=tinte, **{**k, 'material': material})
        v = Malla(vidrio)
        for x0, x1 in zip(xs[:-1], xs[1:]):
            if x1 - x0 < mw + .02:
                continue
            for q0, q1 in zip(ys[:-1], ys[1:]):
                if (q0 + q1) / 2 < dentro_p((x0 + x1) / 2):
                    continue
                v.mat = zocalo[1] if zocalo and q1 <= hz + 1e-3 else vidrio
                v.cara([(x0, q0, -.02), (x1, q0, -.02), (x1, q1, -.02), (x0, q1, -.02)])
        g += v.objeto(nombre + ' vidrio', **{q: w for q, w in k.items() if q not in ('material', 'tinte', 'luz')})
    return g


# ---------------------------------------------------------------------------
# Vía y andén
# ---------------------------------------------------------------------------
def anden(rec, material='granito', losa=None, borde='granito-liso', podotactil=True, linea=True, huecos=(), z0=None, z1=None, canto=1.05,
          nombre='anden', **k):
    """Andén completo de un registro del plano: solado con despiece, pieza de borde con vuelo, banda podotáctil, línea amarilla y muro.
    huecos: contornos en ejes del plano (escaleras, ascensores). z0, z1: recorta a un tramo."""
    y, w = E.y(rec['level']), rec['w']
    a, b = rec['z'] - rec['d'] / 2, rec['z'] + rec['d'] / 2
    a, b = a if z0 is None else max(a, z0), b if z1 is None else min(b, z1)
    lados = [s for s in (-1, 1) if any(abs(E.vias[str(t)]['x'] - rec['x'] - s * (w / 2 + GALIBO)) < 1.2 for t in rec['tracks'] if str(t) in E.vias)] or [-1, 1]
    k = dict(parte='rails', nivel=rec['level'], **k)
    bo, pt = .32, .40                                     # pieza de borde y podotáctil
    g = Grupo()
    with marco(rec['x'], (a + b) / 2, rec.get('angle', 0), y):
        L = b - a
        m, piezas = Malla(borde), Malla('hormigon-liso')
        for s in (-1, 1):
            via = s in lados
            e = s * w / 2
            if via:                                       # pieza de borde: 12 cm de canto, vuela 10 cm sobre el muro
                m.caja(e - s * bo, e, -.12, 0, -L / 2, L / 2, .008, '-x' if s > 0 else '+x')
                if podotactil:
                    m.mat = 'podotactil'
                    q = Malla('podotactil').tapa(rect(e - s * (bo + pt / 2), 0, pt, L), .004)
                    m.suma(q)
                    m.mat = borde
                if linea:
                    m.mat = 'pintura-vial'
                    m.tapa(rect(e - s * (bo - .06), 0, .10, L), .0025)
                    m.mat = borde
                x = e - s * .10
                piezas.cara([(x, -canto, s * L / 2), (x, -canto, -s * L / 2), (x, -.12, -s * L / 2), (x, -.12, s * L / 2)])
            else:
                piezas.cara([(e, -canto, s * L / 2), (e, -canto, -s * L / 2), (e, 0, -s * L / 2), (e, 0, s * L / 2)])
        for sz in (-1, 1):
            wx = w / 2 - .1
            piezas.cara([(-sz * wx, -canto, sz * L / 2), (sz * wx, -canto, sz * L / 2), (sz * wx, 0, sz * L / 2), (-sz * wx, 0, sz * L / 2)])
        g += m.objeto(nombre + ' borde', **k) + piezas.objeto(nombre + ' muro', **{**k, 'luz': k.get('luz', 2)})
    ix = {s: rec['x'] + s * (w / 2 - (bo + (pt if podotactil else 0) if s in lados else 0)) for s in (-1, 1)}
    if rec.get('angle'):
        with marco(rec['x'], rec['z'], rec['angle'], 0):
            g += solado([(ix[-1] - rec['x'], a - rec['z']), (ix[-1] - rec['x'], b - rec['z']), (ix[1] - rec['x'], b - rec['z']), (ix[1] - rec['x'], a - rec['z'])],
                        y, losa, huecos=huecos, nombre=nombre, material=material, **k)
    else:
        g += solado([(ix[-1], a), (ix[-1], b), (ix[1], b), (ix[1], a)], y, losa, origen=(rec['x'], 0), huecos=huecos, nombre=nombre, material=material, **k)
    return g


def via(rec, z0=None, z1=None, balasto=True, ancho_cama=3.6, placa=False, y=None, nombre='via', detalle=True, **k):
    """Vía completa: carril UIC-60 con patín, alma y cabeza bruñida, traviesas monobloque con sujeciones y balasto con hombros.
    placa=True: vía hormigonada, sin balasto. Cabeza de carril a y_andén + CARRIL."""
    yb = E.y(rec['level']) + CARRIL if y is None else y
    a, b = rec['z0'] if z0 is None else max(z0, rec['z0']), rec['z1'] if z1 is None else min(z1, rec['z1'])
    if b - a < 1:
        return Grupo()
    g_ = float(rec.get('gauge') or 0)
    tipo = rec.get('type', '')
    ancho = g_ / 1000 if g_ > 10 else g_ if g_ else 1.435 if tipo == 'av' else 1. if 'metric' in tipo or 'feve' in tipo else 1.445 if tipo == 'metro' else 1.668
    k = dict(parte='rails', nivel=rec['level'], **k)
    g = Grupo()
    L = b - a
    with marco(rec['x'], (a + b) / 2, 0, yb):
        m = Malla('carril')
        # UIC 60: 172 mm de alto, patín 150, alma 16,5, cabeza 72; en dos piezas para que la banda de rodadura brille
        cuerpo = [(-.075, -.172), (.075, -.172), (.075, -.161), (.022, -.142), (.0085, -.128), (.0085, -.05), (.036, -.036), (.036, -.012),
                  (-.036, -.012), (-.036, -.036), (-.0085, -.05), (-.0085, -.128), (-.022, -.142), (-.075, -.161)]
        cab = [(.036, -.012), (.031, -.003), (.018, 0), (-.018, 0), (-.031, -.003), (-.036, -.012)]
        for s in (-1, 1):
            x = s * (ancho / 2 + .036)
            m.extruir([(p + x, q) for p, q in cuerpo], [(0, 0, -L / 2), (0, 0, L / 2)], tapas=(True, True))
            m.mat = 'carril-rodadura'
            m.extruir([(p + x, q) for p, q in cab], [(0, 0, -L / 2), (0, 0, L / 2)], abierto=True)
            m.mat = 'carril'
        # la cara superior del cuerpo queda tapada por la banda de rodadura: se quita
        m.F = [f for f in m.F if not (f[2] == 'carril' and all(abs(m.V[i][1] + .012) < 1e-6 for i in f[0]))]
        g += m.objeto(nombre + ' carriles', **{**k, 'luz': 0})
        yt = -.172 - .008
        if not placa:
            t = Malla('traviesa')
            pf = [(-.15, -.20), (.15, -.20), (.13, -.02), (.115, 0), (-.115, 0), (-.13, -.02)]
            t.extruir([(p, q) for p, q in pf], [(-1.3, yt, 0), (-.42, yt, 0), (-.30, yt - .035, 0), (.30, yt - .035, 0), (.42, yt, 0), (1.3, yt, 0)], (0, 1, 0))
            t.F = [f for f in t.F if not all(t.V[i][1] < yt - .1 for i in f[0])]
            if detalle:
                t.mat = 'carril'
                for s in (-1, 1):
                    for r in (-1, 1):
                        x = s * (ancho / 2 + .036) + r * .105
                        t.caja(x - .035, x + .035, yt, yt + .022, -.055, .055, .004, '-y')
                        t.caja(x - .014, x + .014, yt + .022, yt + .05, -.014, .014, .003, '-y')
            n = int(L / .6)
            g += repetir(t.objeto(nombre + ' traviesa', **{**k, 'luz': 0}), [(0, 0, -L / 2 + .3 + i * L / n) for i in range(n)], nombre + ' traviesa')
        else:
            t = Malla('hormigon-liso')
            t.prisma(rect(0, 0, 2.6, L), yt - .15, yt, (), .015, '-y')
            g += t.objeto(nombre + ' placa', **k)
        if balasto:
            c, h = ancho_cama / 2, -.172 - .008 - .035
            q = [(c, h - .30), (1.55, h), (-1.55, h), (-c, h - .30)]
            nz = max(1, int(L / 12))
            g += Malla('balasto').extruir(q, [(0, 0, -L / 2 + L * i / nz) for i in range(nz + 1)], abierto=True).objeto(nombre + ' balasto', **k)
    return g


def marquesina(largo, ancho, alto, paso=12., pilar_='HEB260', vuelo=(.35, .22), pendiente=3., correas=6, material='acero-pintado', tinte=None, cubierta='chapa',
               bajo='chapa', canalon=True, nombre='marquesina', **k):
    """Marquesina de andén en el origen, a lo largo de z: pilares centrales, ménsulas de canto variable (vuelo=(canto en el pilar, en la punta)),
    correas, chapa grecada y canalón. alto: altura libre en el pilar."""
    n = max(1, int(round(largo / paso)))
    zs = [-largo / 2 + largo * (i + .5) / n for i in range(n)]
    a, t = ancho / 2, math.tan(math.radians(pendiente))
    m = Malla(material)
    for s in _perf(pilar_):
        m.extruir(s, [(0, 0, 0), (0, alto + vuelo[0], 0)], (0, 0, 1), tapas=(False, True))
    m.caja(-.22, .22, 0, .025, -.22, .22, .004, '-y')
    for s in (-1, 1):                                     # ménsula en I armada: alma trapecial y dos alas
        y0 = lambda x: alto + vuelo[0] + abs(x) * t
        c0, c1 = vuelo
        al = [(s * .13, y0(0) - c0), (s * (a - .05), y0(a) - c1), (s * (a - .05), y0(a)), (s * .13, y0(0))]
        m.extruir(_ccw(al), [(0, 0, -.006), (0, 0, .006)], (0, 1, 0))
        for p, q in ((al[0], al[1]), (al[3], al[2])):
            m.extruir([(-.07, -.007), (.07, -.007), (.07, .007), (-.07, .007)], [(p[0], p[1], 0), (q[0], q[1], 0)])
    pieza = m.objeto(nombre + ' pórtico', tinte=tinte, **k)
    g = repetir(pieza, [(0, 0, z) for z in zs], nombre + ' pórtico')
    m = Malla(material)
    ys = lambda x: alto + vuelo[0] + abs(x) * t
    for i in range(correas):
        x = -a + .25 + (ancho - .5) * i / (correas - 1)
        m.extruir(_perf('IPE120')[0], [(x, ys(x) + .067, -largo / 2), (x, ys(x) + .067, largo / 2)])
    g += m.objeto(nombre + ' correas', tinte=tinte, **k)
    m = Malla(cubierta)
    h = .127
    L = largo / 2 + .15
    for s in (-1, 1):
        q = [(0, ys(0) + h), (s * a, ys(a) + h)]
        arriba_ = [(q[0][0], q[0][1] + .05, -L), (q[0][0], q[0][1] + .05, L), (q[1][0], q[1][1] + .05, L), (q[1][0], q[1][1] + .05, -L)]
        abajo_ = [(x, y - .05, z) for x, y, z in arriba_]
        m.mat = cubierta
        m.cara(arriba_ if s > 0 else arriba_[::-1])
        m.mat = bajo
        m.cara(abajo_[::-1] if s > 0 else abajo_)
        m.mat = cubierta
        m.cara([abajo_[2], arriba_[2], arriba_[1], abajo_[1]] if s < 0 else [abajo_[1], arriba_[1], arriba_[2], abajo_[2]][::-1])
        m.cara([abajo_[0], arriba_[0], arriba_[3], abajo_[3]] if s < 0 else [abajo_[3], arriba_[3], arriba_[0], abajo_[0]][::-1])
    g += m.objeto(nombre + ' chapa', **{**k, 'parte': k.get('parte', 'cover')})
    m = Malla(material)
    for s in (-1, 1):                                     # remate y canalón en el alero
        x = s * (a + .0)
        m.caja(x - .012 + s * .07, x + .012 + s * .07, ys(a) + h - .12, ys(a) + h + .07, -L, L, .004)
        m.caja(min(x, x + s * .06), max(x, x + s * .06), ys(a) + h - .12, ys(a) + h - .10, -L, L, 0)
    g += m.objeto(nombre + ' alero', tinte=tinte, **{**k, 'parte': k.get('parte', 'cover')})
    return g


# ---------------------------------------------------------------------------
# Objetos sueltos, móviles, vistas y ficha
# ---------------------------------------------------------------------------
TALLAS = [('banco', (1.8, .8, .65)), ('papelera', (.4, .95, .4)), ('torno', (.35, 1.05, 1.5)), ('maquina', (.9, 1.9, .7)), ('expendedora', (.9, 1.85, .8)),
          ('panel', (2.2, .9, .2)), ('reloj', (.9, .9, .2)), ('escalera', (1.6, 1.2, 9)), ('ascensor', (2.2, 2.6, 2.2)), ('farola', (.3, 5, .3)),
          ('escaner', (1.1, 1.5, 2.2)), ('rayos', (1.1, 1.5, 2.2)), ('mostrador', (2.4, 1.1, .8)), ('jardinera', (1.4, .7, 1.4)), ('tren', (2.9, 3.6, 20)),
          ('persona', (.5, 1.75, .35)), ('taxi', (1.85, 1.5, 4.6))]


def objeto(ide, nivel, x, y, z, giro=0., variante=0, **datos):
    """Coloca un objeto del catálogo en el marco en curso. giro en grados: con 0 el frente mira a +z. Lo pinta el navegador con
    instancias; aquí sale su malla (.bin) si ya existe o un maniquí de su tamaño."""
    F = _marcos[-1] @ _mat(x, y, z, giro)
    p, g = F[:3, 3], math.atan2(F[0, 2], F[2, 2])
    E.sueltos.append(dict(id=ide, nivel=str(nivel), variante=variante, sitio=[float(p[0]), float(p[1]), float(p[2]), g], datos=datos or None,
                          parte=_pila[-1]['parte'] if _pila[-1]['parte'] != 'base' else 'services'))


def montar_objetos(maniqui=True):
    """Instancia en la escena los objetos colocados (lo llaman ver_est y hornear)."""
    from leer_est import mallas_objeto
    col, vistos, faltan = bpy.data.collections['objetos'], {}, set()
    for s in E.sueltos:
        ide = s['id'], s['variante']
        if ide not in vistos:
            vistos[ide] = mallas_objeto(s['id'], s['variante'])
            if vistos[ide] is None and maniqui:
                w, h, d = next((t for n, t in TALLAS if n in s['id']), (.6, 1., .6))
                q = Malla('pintura').caja(-w / 2, w / 2, 0, h, -d / 2, d / 2, .02).objeto('maniquí ' + s['id'], tinte=(.5, .55, .6))
                vistos[ide] = [o.data for o in q]
                borrar(q)
                faltan.add(s['id'])
        M = _a_bl(_mat(*s['sitio'][:3], math.degrees(s['sitio'][3])))
        for me in vistos[ide] or ():
            o = bpy.data.objects.new(s['id'], me)
            o.matrix_world = M
            o['suelto'] = s['id']
            col.objects.link(o)
    if faltan:
        print('Con maniquí (aún sin modelo):', ', '.join(sorted(faltan)))


def movil(tipo, nivel, x, y, z, giro=0., **datos):
    """Elemento animado de la arquitectura: escalera, ascensor, puerta, reloj… (tabla de FORMATO-VISOR.md). Devuelve su índice."""
    F = _marcos[-1] @ _mat(x, y, z, giro)
    E.moviles.append(dict(tipo=tipo, nivel=str(nivel), x=round(float(F[0, 3]), 4), y=round(float(F[1, 3]), 4), z=round(float(F[2, 3]), 4),
                          giro=round(math.atan2(F[0, 2], F[2, 2]), 5), **datos))
    return len(E.moviles) - 1


def vista(ide, nombre, ojo, mira, fov=60, foto=None, foto_local=None, hora=None, luces=None, corte=None):
    """Punto de cámara en ejes del plano. foto: enlace para la ficha; foto_local: fichero de /home/user/qa/e3d para el montaje.
    fov: ángulo VERTICAL en grados, como en Three. corte: partes que se ocultan ('cover')."""
    E.vistas[ide] = dict(id=ide, nombre=nombre, ojo=list(map(float, ojo)), mira=list(map(float, mira)), fov=fov, foto=foto, foto_local=foto_local, hora=hora, luces=luces, corte=corte)


def medida(que, real, modelo, fuente, nota=None):
    """Una línea de `exactitud` para la ficha (mínimo doce en las singulares)."""
    E.exactitud.append(dict(que=que, real=real, modelo=round(modelo, 3), dif=round(modelo - real, 3), fuente=fuente, **(dict(nota=nota) if nota else {})))


def cargar(guion):
    """Ejecuta el guion de una estación ('60000', 'e60000' o una ruta) en esta misma sesión y devuelve E."""
    import runpy
    r = guion if os.path.exists(str(guion)) else next(
        (c for c in (os.path.join(AQUI, 'estaciones', n + '.py') for n in ('e' + str(guion), str(guion))) if os.path.exists(c)), None)
    if not r:
        raise SystemExit('No encuentro el guion de ' + str(guion))
    sys.path[:0] = [p for p in (AQUI, os.path.dirname(os.path.abspath(r))) if p not in sys.path]
    sys.modules['taller_est'] = sys.modules.get('taller_est') or sys.modules[__name__]
    runpy.run_path(r, run_name='estacion')
    m = sys.modules['taller_est']
    return m.E


def recuento():
    """Triángulos únicos, a la vista y llamadas aproximadas."""
    vistos, unicos, vista_, llamadas = {}, 0, 0, set()
    for o in bpy.data.collections['estacion'].objects:
        me = o.data
        if me.name not in vistos:
            vistos[me.name] = len(me.loops) - 2 * len(me.polygons)
            unicos += vistos[me.name]
        vista_ += vistos[me.name]
        llamadas.add((o.get('nivel'), o.get('parte'), o.get('material'), str(list(o.get('tinte', []))), me.name if o.get('repetido') else ''))
    return dict(unicos=unicos, vista=vista_, llamadas=len(llamadas), objetos=len(bpy.data.collections['estacion'].objects))


__all__ = [n for n in dir() if n[0] != '_'] + ['_ccw', '_perf']
