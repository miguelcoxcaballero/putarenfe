"""Mapa exacto del morro a partir del modelo exportado (.malla).

El pintor lo usa solo cuando junto a `ficha.json` hay un `cerca.malla` (o
`medio.malla`). Recorre los triángulos de la carrocería de cada cabina y anota, en
cada píxel de FRENTE y TECHO, el punto (x, y, z) del modelo que lo usa. Con eso el
morro lleva el mismo color que COSTADO sin estimar su forma, y los rótulos del capó
van solo donde de verdad hay chapa asignada a esa zona.

    from libreas.posiciones import del_modelo
    guardar(ruta_ficha, 'ave', 'nueva', salida, posiciones=del_modelo(ruta_ficha))
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [p for p in (AQUI, os.path.dirname(AQUI)) if p not in sys.path]
from atlas import ANCHO, Atlas                                      # noqa: E402

_CACHE = {}


def _rasteriza(m, uv, xyz, x0, y0, w, h):
    a, b, c = uv - (x0, y0)
    lo = np.maximum(np.floor(np.minimum(np.minimum(a, b), c)).astype(int) - 1, 0)
    hi = np.minimum(np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 2, (w, h))
    if (hi <= lo).any():
        return
    d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
    if abs(d) < 1e-6:
        return
    X, Y = np.meshgrid(np.arange(lo[0], hi[0]) + .5, np.arange(lo[1], hi[1]) + .5)
    v = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d
    t = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / d
    e = min(.5, .75 / max(1.0, abs(d) ** .5))
    ok = (v >= -e) & (t >= -e) & (v + t <= 1 + e)
    if ok.any():
        p = xyz[0] + v[..., None] * (xyz[1] - xyz[0]) + t[..., None] * (xyz[2] - xyz[0])
        m[lo[1]:hi[1], lo[0]:hi[0]][ok] = p[ok]


def de_mallas(mallas, ficha):
    """mallas: {nombre: [grupo con clase, P, U, F]} (lo que devuelve exportar.leer)."""
    from scipy.ndimage import distance_transform_edt
    at = Atlas(ficha['vehiculos'])
    r = {}
    for v in ficha['vehiculos']:
        for lado in ('izquierdo', 'derecho'):
            x0, y0, w, h = at.rect_costado(v['id'], lado)
            im = Image.new('1', (w, h))
            d = ImageDraw.Draw(im)
            for g in mallas[v['id']]:
                if g['clase'] == 'carroceria' and g['U'] is not None:
                    t = (g['U'] * (ANCHO, at.alto))[g['F']] - (x0, y0)
                    P = g['P'][g['F']]
                    px, py = (P[:, :, 2] if lado == 'izquierdo' else v['largo'] - P[:, :, 2]) * 128, (4.30 - P[:, :, 1]) * 128
                    suya = (np.abs(np.stack([px, py], -1) - t).max((1, 2)) < 6) & ((P[:, :, 0].mean(1) < 0) == (lado == 'izquierdo'))
                    for q in t[suya]:
                        d.polygon([tuple(p) for p in q], fill=1)
            for q in v.get('cortes', ()):
                if q['lados'] in ('ambos', lado):
                    p = [((z if lado == 'izquierdo' else v['largo'] - z) * 128, (4.30 - y) * 128) for z, y in q['p']]
                    d.line(p + p[:1], fill=0, width=24)
            r[(v['id'], lado, 'chapa')] = np.array(im)
        if not v.get('cabina'):
            continue
        gs = [g for n, l in mallas.items() if n == v['id'] or n.startswith(v['id'] + '~')
              for g in l if g['clase'] == 'carroceria' and g['U'] is not None]
        for zona, rc in (('frente', at.rect_frente(v['id'])), ('techo', at.rect_techo(v['id']))):
            x0, y0, w, h = rc
            m = np.full((h, w, 3), np.nan, np.float32)
            for g in gs:
                p = g['U'] * (ANCHO, at.alto)
                t, q = p[g['F']], g['P'][g['F']]
                c = t.mean(1)
                dentro = (c[:, 0] >= x0) & (c[:, 0] < x0 + w) & (c[:, 1] >= y0) & (c[:, 1] < y0 + h)
                if zona == 'techo':
                    dentro &= q[:, :, 2].min(1) < v.get('largo_cabina', 6) + 1
                for k in np.where(dentro)[0]:
                    _rasteriza(m, t[k], q[k], x0, y0, w, h)
            hay = np.isfinite(m[..., 0])
            if not hay.any():
                continue
            # huecos (lunas, faros) y borde: el punto de chapa más cercano
            d, (iy, ix) = distance_transform_edt(~hay, return_indices=True)
            cerca = d < 40
            m[cerca] = m[iy[cerca], ix[cerca]]
            r[(v['id'], zona)] = m
            r[(v['id'], zona, 'chapa')] = hay
    return r


def del_modelo(ruta_ficha):
    """Mapa del modelo que acompaña a una ficha, o None si aún no hay malla."""
    carpeta = os.path.dirname(os.path.abspath(ruta_ficha))
    ruta = next((q for q in (os.path.join(carpeta, n + '.malla') for n in ('cerca', 'medio')) if os.path.exists(q)), None)
    if not ruta:
        return None
    clave = ruta, os.path.getmtime(ruta)
    if clave not in _CACHE:
        from exportar import leer
        with open(ruta_ficha, encoding='utf8') as f:
            ficha = json.load(f)
        _CACHE.clear()
        _CACHE[clave] = de_mallas(leer(ruta)[1], ficha)
    return _CACHE[clave]
