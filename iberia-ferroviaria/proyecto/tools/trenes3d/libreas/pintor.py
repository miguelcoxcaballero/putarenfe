"""Pintor de libreas: vehículos + familia + época → lámina del CONTRATO-UV.

    from libreas import pintar, guardar
    imagen = pintar(ficha, 'ave', 'nueva')            # PIL, tamaño exacto del atlas
    guardar(ficha, 'ave', 'antigua', 'salida.webp')

Línea de órdenes:
    python3 pintor.py ficha.json ave nueva salida.webp [--k 2] [--suciedad 0.3]
"""
import json
import os
import sys

import numpy as np
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
for r in (AQUI, os.path.dirname(AQUI)):
    if r not in sys.path:
        sys.path.insert(0, r)

import antiguas                                                    # noqa: E402
import detalles                                                    # noqa: E402
import nuevas                                                      # noqa: E402
from atlas import Atlas, PALETA, ANCHO                             # noqa: E402
from colores import paleta                                         # noqa: E402
from lienzo import Costado, Frente, Techo                          # noqa: E402
from trazos import rgb                                             # noqa: E402
from vehiculo import Vehiculo                                      # noqa: E402

LADOS = ('izquierdo', 'derecho')
EPOCAS = ('nueva', 'antigua')
OTROS = {'iryo', 'ouigo', 'lottu'}          # operadores con librea propia, igual en 2027


def familias(epoca):
    return sorted((nuevas if epoca == 'nueva' else antiguas).FAMILIAS)


def _normaliza(entrada):
    """Acepta la ficha entera, la lista de vehículos o un vehículo suelto."""
    if isinstance(entrada, (str, os.PathLike)):
        with open(entrada, encoding='utf8') as f:
            entrada = json.load(f)
    if isinstance(entrada, dict) and 'vehiculos' in entrada:
        return entrada, entrada['vehiculos']
    vs = [entrada] if isinstance(entrada, dict) else list(entrada)
    return {}, [dict(v, id=v.get('id', 'v%d' % i)) for i, v in enumerate(vs)]


def _ajustes(aj, vid):
    r = {}
    for k in ('*', vid):
        r.update((aj or {}).get(k) or {})
    return r


def pintar(entrada, familia, epoca='nueva', ajustes=None, k=1, suciedad=.30, detalle=True, serie=None,
           unidad=None, posiciones=None):
    """Pinta la lámina completa de un tren.

    entrada     ficha.json (ruta o dict), lista de vehículos o un vehículo
    familia     'ave', 'avlo', 'avant', 'intercity', 'regional', 'cercanias' y, en la
                época antigua, además 'alvia', 'euromed', 'rodalies', 'iryo'…
    epoca       'antigua' o 'nueva' (desde el 1-1-2027)
    ajustes     {'*': {...}, '<id de vehículo>': {...}}: véase LEEME.md
    k           escala de la imagen (1 = la que se publica; 2 para revisar)
    suciedad    0 = recién pintado; 0,3 = uso normal; 1 = sin lavar
    posiciones  {(id, 'techo'|'frente'): matriz (alto, ancho, 3) con (x, y, z)}: mapa
                exacto del modelo (posiciones.py); sin él se estima la forma del morro
    """
    ficha, lista = _normaliza(entrada)
    if epoca not in EPOCAS:
        raise ValueError('época: %s' % (EPOCAS,))
    mod = nuevas if epoca == 'nueva' and familia in nuevas.FAMILIAS else antiguas
    if familia not in mod.FAMILIAS:
        raise ValueError('familia «%s» sin librea %s. Hay: %s' % (familia, epoca, familias(epoca)))
    fondo, rotular = mod.FAMILIAS[familia]
    atlas = Atlas(lista)
    serie = serie or ficha.get('serie') or ficha.get('id')
    unidad = unidad or ficha.get('unidad') or 1 + (sum(map(ord, str(serie))) * 7) % 30
    C0 = dict(paleta(familia, epoca))
    C0.update(ficha.get('colores') or {})
    C0.update((ajustes or {}).get('colores') or {})
    im = np.empty((atlas.alto, ANCHO, 3), np.float32)
    im[:] = rgb(C0['caja'])
    if k != 1:
        im = np.repeat(np.repeat(im, k, 0), k, 1)
    s = 2                                            # sobremuestreo: se pinta al doble

    def pon(rc, a):
        x, y, w, h = [int(q * k) for q in rc]
        im[y:y + h, x:x + w] = a

    remolques = 0
    for dato in lista:
        orden = remolques if not dato.get('cabina') else 0
        remolques += 0 if dato.get('cabina') else 1
        v = Vehiculo(dato, _ajustes(ajustes, dato.get('id')), orden)
        v.serie, v.unidad, v.epoca, v.familia = _num(serie), unidad, epoca, familia
        C = dict(C0)
        C.update(v.a('colores') or {})
        base = None
        for lado in LADOS:
            rc = atlas.rect_costado(v.id, lado)
            L = Costado(v, lado, rc[2] * k, rc[3] * k, s)
            # el lienzo trabaja a E·s; con k se amplía la matriz
            _amplia(L, k)
            fondo(L, v, C)
            if base is None:
                base = L.bruto().copy()
            if detalle:
                detalles.juntas(L, v, C, v.a('fuerza_juntas', 1.0))
                for r in v.a('registros') or []:
                    detalles.registro(L, *r)
                for r in v.a('rejillas') or []:
                    if r.get('lados', 'ambos') in ('ambos', lado):
                        detalles.rejilla(L, r['z0'], r['z1'], r['y0'], r['y1'], vertical=r.get('vertical', False))
            rotular(L, v, C)
            if detalle:
                detalles.inscripciones(L, v, C, _num(serie), unidad, epoca, v.a('operador') or (
                    {'iryo': 'ES-IRYO', 'ouigo': 'FR-OUIGO'}.get(familia, 'ES-TENFE')), familia)
                detalles.pictos(L, v, C, epoca, familia)
            if v.a('extra'):
                v.a('extra')(L, v, C)
            a = detalles.suciedad_costado(L.matriz(), v, lado, suciedad)
            pon(rc, a)
        # techo: color liso y, en el morro, el mismo color que el costado
        rc = atlas.rect_techo(v.id)
        T = Techo(v, rc[2] * k, rc[3] * k, s)
        _amplia(T, k)
        T.llena(v.color_techo or C['techo'])
        if v.cabina:
            _techo_morro(T, v, base, k * s, (posiciones or {}).get((v.id, 'techo')))
            v.capo_en_techo = _capo(T, None, v, mod.capo(v, familia, C)) if hasattr(mod, 'capo') else False
        if hasattr(mod, 'techo'):
            mod.techo(T, v, familia, C)
        if v.a('extra_techo'):
            v.a('extra_techo')(T, v, C)
        pon(rc, detalles.suciedad_techo(T.matriz(), v, suciedad))
        if v.cabina:
            rc = atlas.rect_frente(v.id)
            F = Frente(v, rc[2] * k, rc[3] * k, s)
            _amplia(F, k)
            _frente_morro(F, v, base, k * s, (posiciones or {}).get((v.id, 'frente')))
            if hasattr(mod, 'frente_fondo'):
                mod.frente_fondo(F, v, familia, C)
            if hasattr(mod, 'capo'):
                _capo(None, F, v, mod.capo(v, familia, C))
            mod.frente_rotular(F, v, familia, C)
            if v.a('extra_frente'):
                v.a('extra_frente')(F, v, C)
            pon(rc, detalles.suciedad_frente(F.matriz(), v, suciedad))
    for i in range(64):
        n = PALETA[i] if i < len(PALETA) else 'caja'
        x, y, w, h = [int(q * k) for q in atlas.rect_paleta(i)]
        im[y:y + h, x:x + w] = rgb(C0.get(n, C0['caja']))
    return Image.fromarray(np.clip(im + .5, 0, 255).astype(np.uint8), 'RGB')


def _num(serie):
    n = ''.join(c for c in str(serie or '') if c.isdigit())
    return n[:4] or '100'


def _amplia(Z, k):
    if k == 1:
        return
    from trazos import skia
    Z.e *= k
    m = skia.Matrix.Scale(k, k)
    m.preConcat(Z.m)
    Z.m = m


def _muestrea(base, z, y, e):
    """Color del costado izquierdo en los puntos (z, y). `e` = píxeles por metro."""
    h, w = base.shape[:2]
    i = np.clip((4.30 - y) * e, 0, h - 1).astype(np.int32)
    j = np.clip(z * e, 0, w - 1).astype(np.int32)
    return base[i, j]


def _techo_morro(T, v, base, ks, pos):
    h, w = int(T.h * T.s), int(T.w * T.s)
    e = 64.0 * ks
    n = min(w, int(v.zc * e))
    z = (np.arange(n) + .5) / e
    x = 2.0 - (np.arange(h) + .5) / e
    if pos is not None:
        p = _ajusta(pos, h, w)[:, :n]
        ok = np.isfinite(p[..., 1])
        y = np.where(ok, p[..., 1], v.estima()[1](z[None, :], x[:, None]))
    else:
        y = v.estima()[1](z[None, :], x[:, None])
    a = T.bruto().copy()
    a[:, :n] = _muestrea(base, np.broadcast_to(z[None, :], y.shape), y, 128.0 * ks)
    T.pega(a)


def _frente_morro(F, v, base, ks, pos):
    from scipy.ndimage import map_coordinates
    h, w = int(F.h * F.s), int(F.w * F.s)
    e = 128.0 * ks
    m = 4 * ks / 2                                     # la forma es suave: se calcula a un cuarto
    nx, ny = int(w / m) + 1, int(h / m) + 1
    x = 2.0 - np.arange(nx) * m / e
    y = 4.30 - np.arange(ny) * m / e
    z = v.estima()[0](x[None, :], y[:, None])
    i, j = np.mgrid[0:h, 0:w].astype(np.float32)
    z = map_coordinates(z, [(i + .5) / m, (j + .5) / m], order=1, mode='nearest')
    if pos is not None:
        p = _ajusta(pos, h, w)
        ok = np.isfinite(p[..., 2])
        z = np.where(ok, p[..., 2], z)
    yy = 4.30 - (np.arange(h) + .5) / e
    F.pega(_muestrea(base, z, np.broadcast_to(yy[:, None], z.shape), e))


def _capo(T, F, v, lista):
    """Rótulos sobre el morro inclinado, en el mismo punto del espacio en TECHO y FRENTE.

    El contrato lleva a TECHO las caras a menos de 35° de la horizontal y a FRENTE
    las que miran adelante (más de 53°). Entre medias el centro del capó cae en
    COSTADO, donde no se puede rotular: se busca el z más cercano que sirva.
    Devuelve True si el rótulo ha quedado en una zona válida.
    """
    import math
    if not lista or v.a('capo', True) is False:
        return False
    pb = v.v.get('parabrisas') or {}
    fin = pb.get('z0') or v.zc * .3
    ang = lambda z: math.degrees(math.atan2(v.silueta(z + .12) - v.silueta(z - .12), .24))
    libre = [z / 50 for z in range(8, max(9, int(fin * 50))) if ang(z / 50) < 33]
    z0 = lista[0][1]
    if z0 is None:
        if not libre:
            return False
        z0 = min(libre, key=lambda z: abs(z - (fin * .62)))
    z = z0
    for r, _, alto, col in lista:
        a = math.radians(max(0, ang(z)))
        if T is not None:
            T.rotulo(r, z, 0, alto, col, aplasta=math.cos(a))
        if F is not None:
            F.rotulo(r, 0, v.silueta(z), alto, col, aplasta=max(.05, math.sin(a)))
        z -= alto * 1.15 * math.cos(a)
    return True


def _ajusta(p, h, w):
    i = np.minimum((np.arange(h) * p.shape[0] / h).astype(int), p.shape[0] - 1)
    j = np.minimum((np.arange(w) * p.shape[1] / w).astype(int), p.shape[1] - 1)
    return p[i][:, j]


def guardar(entrada, familia, epoca, salida, calidad=92, **k):
    """Pinta y guarda. WebP para publicar; PNG para revisar."""
    im = pintar(entrada, familia, epoca, **k)
    os.makedirs(os.path.dirname(os.path.abspath(salida)), exist_ok=True)
    if salida.lower().endswith('.webp'):
        im.save(salida, 'WEBP', quality=calidad, method=6)
    else:
        im.save(salida)
    return im.size


def main(args):
    import argparse
    p = argparse.ArgumentParser(description='Pinta la lámina de librea de un tren')
    p.add_argument('ficha')
    p.add_argument('familia')
    p.add_argument('epoca', choices=EPOCAS)
    p.add_argument('salida')
    p.add_argument('--k', type=int, default=1)
    p.add_argument('--suciedad', type=float, default=.30)
    a = p.parse_args(args)
    print(a.salida, guardar(a.ficha, a.familia, a.epoca, a.salida, k=a.k, suciedad=a.suciedad))


if __name__ == '__main__':
    main(sys.argv[1:])
