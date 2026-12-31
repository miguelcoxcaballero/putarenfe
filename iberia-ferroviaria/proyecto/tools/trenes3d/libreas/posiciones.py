"""Mapa exacto de posiciones del morro a partir del modelo publicado.

    from libreas.posiciones import del_glb
    guardar(ficha, 'ave', 'nueva', salida, posiciones=del_glb('modelo.glb', ficha))

Recorre los triángulos de la carrocería de cada cabina y anota, en cada píxel de
FRENTE y TECHO, el punto (x, y, z) del modelo que lo usa. Con ese mapa el pintor
da al morro el mismo color que COSTADO sin estimar su forma.
"""
import json
import struct

import numpy as np

from atlas import Atlas, ANCHO

_T = {5120: ('b', 1), 5121: ('B', 1), 5122: ('h', 2), 5123: ('H', 2), 5125: ('I', 4), 5126: ('f', 4)}
_N = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def leer(ruta):
    """(json, binario) de un GLB sin compresión de malla."""
    with open(ruta, 'rb') as f:
        b = f.read()
    n = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20:20 + n])
    return j, b[28 + n:]


def accesor(j, b, i):
    a = j['accessors'][i]
    v = j['bufferViews'][a['bufferView']]
    if 'EXT_meshopt_compression' in (v.get('extensions') or {}):
        raise ValueError('malla comprimida: usa el GLB sin comprimir')
    t, w = _T[a['componentType']]
    c = _N[a['type']]
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    paso = v.get('byteStride') or w * c
    if paso == w * c:
        r = np.frombuffer(b, '<' + t, a['count'] * c, o).reshape(-1, c)
    else:
        r = np.stack([np.frombuffer(b, '<' + t, c, o + k * paso) for k in range(a['count'])])
    r = r.astype(np.float64)
    if a.get('normalized'):
        r /= {5120: 127, 5121: 255, 5122: 32767, 5123: 65535}[a['componentType']]
    return r


def _matriz(n):
    if 'matrix' in n:
        return np.array(n['matrix'], float).reshape(4, 4).T
    m = np.eye(4)
    if 'rotation' in n:
        x, y, z, w = n['rotation']
        m[:3, :3] = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
    if 'scale' in n:
        m[:3, :3] = m[:3, :3] * np.array(n['scale'])
    if 'translation' in n:
        m[:3, 3] = n['translation']
    return m


def mallas(j, b, material='carroceria'):
    """(nombre del nodo raíz, posiciones, uv, índices) de cada primitiva de carrocería."""
    r = []

    def baja(i, m, raiz):
        n = j['nodes'][i]
        m = m @ _matriz(n)
        if 'mesh' in n:
            for p in j['meshes'][n['mesh']]['primitives']:
                nom = j['materials'][p['material']].get('name', '') if 'material' in p else ''
                if material in nom.lower() and 'TEXCOORD_0' in p['attributes']:
                    q = accesor(j, b, p['attributes']['POSITION'])
                    q = (np.c_[q, np.ones(len(q))] @ m.T)[:, :3]
                    ind = accesor(j, b, p['indices']).astype(int).ravel() if 'indices' in p else np.arange(len(q))
                    r.append((raiz or n.get('name', ''), q, accesor(j, b, p['attributes']['TEXCOORD_0']), ind.reshape(-1, 3)))
        for k in n.get('children') or []:
            baja(k, m, raiz or n.get('name'))
    for i in j['scenes'][j.get('scene', 0)]['nodes']:
        baja(i, np.eye(4), None)
    return r


def _rasteriza(m, uv, xyz, x0, y0, w, h):
    a, b, c = uv - (x0, y0)
    lo = np.maximum(np.floor(np.minimum(np.minimum(a, b), c)).astype(int) - 1, 0)
    hi = np.minimum(np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 2, (w, h))
    if (hi <= lo).any():
        return
    d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
    if abs(d) < 1e-9:
        return
    X, Y = np.meshgrid(np.arange(lo[0], hi[0]) + .5, np.arange(lo[1], hi[1]) + .5)
    v = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d
    t = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / d
    e = .75 / max(1.0, abs(d) ** .5)
    ok = (v >= -e) & (t >= -e) & (v + t <= 1 + e)
    if ok.any():
        p = xyz[0] + v[..., None] * (xyz[1] - xyz[0]) + t[..., None] * (xyz[2] - xyz[0])
        m[lo[1]:hi[1], lo[0]:hi[0]][ok] = p[ok]


def del_glb(ruta, ficha, v_arriba=True):
    """{(id, 'frente'|'techo'): matriz (alto, ancho, 3) con NaN donde no hay chapa}."""
    from scipy.ndimage import distance_transform_edt
    if isinstance(ficha, str):
        with open(ficha, encoding='utf8') as f:
            ficha = json.load(f)
    at = Atlas(ficha['vehiculos'])
    j, b = leer(ruta)
    ms = mallas(j, b)
    r = {}
    for v in ficha['vehiculos']:
        if not v.get('cabina'):
            continue
        for zona, rc in (('frente', at.rect_frente(v['id'])), ('techo', at.rect_techo(v['id']))):
            x0, y0, w, h = rc
            m = np.full((h, w, 3), np.nan, np.float32)
            for _, q, uv, ind in ms:
                p = uv * (ANCHO, at.alto) if v_arriba else (uv * (1, -1) + (0, 1)) * (ANCHO, at.alto)
                t = p[ind]
                c = t.mean(1)
                for k in np.where((c[:, 0] >= x0) & (c[:, 0] < x0 + w) & (c[:, 1] >= y0) & (c[:, 1] < y0 + h))[0]:
                    _rasteriza(m, t[k], q[ind[k]], x0, y0, w, h)
            hay = np.isfinite(m[..., 0])
            if not hay.any():
                continue
            # los huecos (lunas, faros) y el borde toman el punto de chapa más cercano
            d, (iy, ix) = distance_transform_edt(~hay, return_indices=True)
            cerca = d < 40
            m[cerca] = m[iy[cerca], ix[cerca]]
            # el modelo puede estar centrado: z se pasa a distancia desde el morro
            r[(v['id'], zona)] = m
    return r
