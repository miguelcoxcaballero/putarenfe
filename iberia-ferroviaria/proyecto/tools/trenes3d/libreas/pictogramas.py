"""Pictogramas e inscripciones pequeñas, en vectores propios.

Todos caben en un círculo de diámetro 100 centrado en (0, 0), `y` hacia abajo.
Devuelven (fondo, dibujo): el fondo es el disco o la placa y el dibujo va encima.
"""
from functools import lru_cache

import rotulos as R
from trazos import skia, a_svg, tray, arco, circulo, rect, contorno, une, resta, ovalo, mueve

G = 7.0


def _t(*p, g=G):
    return contorno(tray(*p), g)


def _arc(cx, cy, r, a0, b, g=G):
    return contorno(arco(skia.Path(), cx, cy, r, r, a0, b), g)


@lru_cache(None)
def pmr():
    """Silla de ruedas."""
    return une(circulo(-3, -30, 6.5), _t(('M', -3, -18), ('L', -1, 4), ('L', 16, 4), ('L', 24, 24), ('L', 31, 22)),
               _t(('M', -2, -8), ('L', 13, -8)), _arc(0, 12, 19, -210, -228))


@lru_cache(None)
def bici():
    """Bicicleta de línea continua."""
    g = 5.5
    return une(contorno(ovalo(-22, 12, 15, 15), g), contorno(ovalo(22, 12, 15, 15), g),
               _t(('M', -22, 12), ('L', -10, -12), ('L', 12, -12), ('L', 0, 12), ('Z',), g=g),
               _t(('M', 0, 12), ('L', -14, -20), g=g), _t(('M', -20, -20), ('L', -7, -20), g=g),
               _t(('M', 22, 12), ('L', 10, -23), ('L', 18, -23), g=g))


@lru_cache(None)
def silencio():
    """Coche en silencio: bocadillo tachado."""
    b = contorno(rect(-27, -24, 27, 12, 9), 6)
    b = une(b, tray(('M', -14, 11), ('L', -14, 28), ('L', 4, 11), ('Z',)))
    raya = contorno(tray(('M', -28, 26), ('L', 28, -32)), 6)
    return une(resta(b, contorno(tray(('M', -30, 28), ('L', 30, -34)), 15)), raya)


@lru_cache(None)
def wifi():
    return une(circulo(0, 20, 6), _arc(0, 20, 20, -135, 90, 6.5), _arc(0, 20, 34, -135, 90, 6.5))


@lru_cache(None)
def familia():
    return une(circulo(-14, -22, 6.5), circulo(14, -8, 5.5), _t(('M', -14, -10), ('L', -14, 24), g=13),
               _t(('M', 14, 3), ('L', 14, 24), g=11), _t(('M', -6, 0), ('L', 8, 8), g=5))


@lru_cache(None)
def cafeteria():
    return une(_t(('M', -20, -10), ('L', -16, 20), ('L', 10, 20), ('L', 14, -10), ('Z',), g=6),
               _arc(15, 3, 9, -80, 170, 5), _t(('M', -10, -20), ('L', -7, -29), g=4), _t(('M', 3, -20), ('L', 6, -29), g=4))


@lru_cache(None)
def camara():
    return une(rect(-24, -12, 8, 12, 4), tray(('M', 11, -4), ('L', 25, -12), ('L', 25, 12), ('L', 11, 4), ('Z',)))


def cifra(n):
    r = R.texto(str(n), 'barlow-condensed-700-normal')
    x0, y0, x1, y1 = r['caja']
    k = 56 / 70
    return mueve(r['p'], dx=-(x0 + x1) / 2 * k, dy=-(y0 + y1) / 2 * k, ex=k)


DISCOS = {
    # nombre: (dibujo, color del disco, color del dibujo)
    'pmr': (pmr, '#1D5FA8', '#FFFFFF'), 'bici': (bici, '#FFFFFF', '#22252A'),
    'silencio': (silencio, '#2FA36B', '#FFFFFF'), 'wifi': (wifi, '#FFFFFF', '#22252A'),
    'familia': (familia, '#E9A13B', '#22252A'), 'cafeteria': (cafeteria, '#FFFFFF', '#22252A'),
    'camara': (camara, '#FFFFFF', '#22252A'),
}


def pinta(L, nombre, z, y, d=.15, fondo=None, tinta=None):
    """Disco con pictograma de diámetro d (metros) centrado en (z, y)."""
    if isinstance(nombre, int):
        dib, cf, ct = (lambda: cifra(nombre)), '#FFFFFF', '#22252A'
    else:
        dib, cf, ct = DISCOS[nombre]
    L.rotulo({'p': circulo(0, 0, 50), 'ref': 100.0, 'caja': (-50, -50, 50, 50)}, z, y, d, fondo or cf)
    L.rotulo({'p': dib(), 'ref': 100.0, 'caja': (-50, -50, 50, 50)}, z, y, d, tinta or ct)


def svgs():
    """{nombre: svg} de cada pictograma con su disco, para la interfaz."""
    r = {}
    items = list(DISCOS) + [1, 2]
    for n in items:
        dib, cf, ct = DISCOS[n] if n in DISCOS else ((lambda k=n: cifra(k)), '#FFFFFF', '#22252A')
        p = dib()
        r[str(n) if n in DISCOS else 'clase-%d' % n] = (
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100"><circle r="50" fill="%s"/>'
            '<path fill="%s" fill-rule="%s" d="%s"/></svg>\n' % (
                cf, ct, 'evenodd' if skia.PathFillType_IsEvenOdd(p.getFillType()) else 'nonzero', a_svg(p, 1)))
    return r
