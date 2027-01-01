"""Identidad «ten fe» y rótulos de producto, en vectores propios.

Cada rótulo es un dict:
    {'p': trayecto, 'ref': alto de referencia, 'caja': (x0, y0, x1, y1)}
La línea base está en y = 0 y la `y` crece hacia abajo. `ref` es la altura que
se da en metros al pintar: la de la «x» en minúsculas y la de la mayúscula en
los rótulos en mayúsculas. Los emblemas están centrados en (0, 0) y su `ref` es
el diámetro.

«ten fe» y el emblema son dibujos propios hechos a trazo; no reproducen el
logotipo ni el emblema de la empresa real.
"""
import math
from functools import lru_cache

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from trazos import (skia, tray, arco, ovalo, contorno, une, resta, corta, mueve, rect, circulo, letras,
                    a_svg)

INCLINACION = 13.0


def _r(p, ref):
    b = p.computeTightBounds()
    return {'p': p, 'ref': float(ref), 'caja': (b.left(), b.top(), b.right(), b.bottom())}


# --- «ten fe» --------------------------------------------------------------

def _e(cx, w, rx=43, ry=39.5, corte=38):
    """e de un solo trazo: travesaño, vuelta por arriba y remate abierto."""
    cy = -50
    p = tray(('M', cx - rx, cy + 3), ('L', cx + rx - 1, cy + 3))
    p.cubicTo(cx + rx, cy - 24, cx + 22, cy - ry, cx, cy - ry)
    p.cubicTo(cx - 27, cy - ry, cx - rx, cy - 22, cx - rx, cy + 1)
    p.cubicTo(cx - rx, cy + 25, cx - 24, cy + ry, cx + 4, cy + ry)
    p.cubicTo(cx + 18, cy + ry, cx + 27, cy + ry - 4, cx + corte, cy + ry - 13)
    return contorno(p, w)


@lru_cache(None)
def ten_fe(w=20.5):
    """Rótulo «ten fe»: cursiva redonda de trazo continuo, x = 100."""
    y1, y0 = -w / 2, -100 + w / 2               # ejes de base y de altura de x
    # t: asta que arranca alta y vuelve en curva; travesaño que sale en punta
    t = contorno(tray(('M', 30, -132), ('L', 30, -40), ('C', 30, -18, 38, y1, 58, y1),
                      ('L', 66, y1)), w)
    t = une(t, contorno(tray(('M', 4, y0), ('L', 68, y0)), w))
    # e
    e1 = _e(128, w)
    # n: hombro redondo y salida curva hacia la derecha
    n = contorno(tray(('M', 200, y1), ('L', 200, y0)), w)
    n = une(n, contorno(tray(('M', 200, -52), ('C', 200, -78, 216, y0, 238, y0),
                             ('C', 262, y0, 272, -76, 272, -54), ('L', 272, y1)), w))
    # f: bucle superior abierto, asta que baja de la línea y travesaño que enlaza con la e
    x = 372
    f = contorno(tray(('M', x + 52, -138), ('C', x + 24, -150, x, -140, x, -108),
                      ('L', x, 6), ('C', x, 26, x - 8, 36, x - 26, 36)), w)
    f = une(f, contorno(tray(('M', x - 28, y0), ('L', x + 38, y0)), w))
    e2 = _e(x + 92, w)
    p = une(t, e1, n, f, e2)
    p = mueve(p, inclina=INCLINACION)
    b = p.computeTightBounds()
    return _r(mueve(p, dx=-b.left()), 100)


@lru_cache(None)
def emblema():
    """La galleta de ten fe (dist/red/galleta.js): vía y carril roto. Solo 2027."""
    from galleta import trazado
    return _r(mueve(trazado(), dx=-50, dy=-50), 100)


@lru_cache(None)
def emblema_f():
    """Emblema redondo alternativo: disco atravesado por una f que es vía y horizonte.

    La f baja en ese, como una vía, y el travesaño corta el disco de lado a
    lado, como una traviesa. Queda en negativo: vale sobre cualquier fondo.
    """
    R = 50.0
    asta = tray(('M', 24, -29), ('C', 11, -34, 3, -27, 1, -14), ('L', -3, 14),
                ('C', -5, 27, -13, 34, -26, 29))
    f = contorno(asta, 12.5)
    trav = contorno(tray(('M', -60, -4), ('L', 60, -4)), 9.0, cabo='recto')
    # la f pasa por encima del travesaño: un filete la separa a cada lado
    disco = circulo(0, 0, R)
    p = resta(disco, f, trav)
    return _r(p, 2 * R)


@lru_cache(None)
def emblema_cercanias():
    """Marca de cercanías: anillo abierto con la parada en el centro."""
    d = circulo(0, 0, 50)
    c = contorno(arco(skia.Path(), 0, 0, 25, 25, 48, 264), 12.5)
    return _r(resta(d, c, circulo(0, 0, 7.5)), 100)


@lru_cache(None)
def rotulo_frontal():
    """Pareja de emblemas que va en el testero de cercanías."""
    a = mueve(emblema_cercanias()['p'], dx=-47)
    b = mueve(emblema()['p'], dx=47)
    b = resta(b, circulo(-47, 0, 55))
    return _r(une(a, b), 100)


@lru_cache(None)
def minuscula(t):
    """Nombre de otro operador en letra redonda gruesa; `ref` = altura de la x."""
    return _fuente(t, 'outfit-700-normal', 49, -.01)


@lru_cache(None)
def ouioui():
    """«OUi OUi» en dos pisos, como el propio tren: mayúsculas redondas con la i baja."""
    a = letras('OUi', 'outfit-700-normal', 100, .0)[0]
    b = une(a, mueve(a, dy=84))
    q = b.computeTightBounds()
    return _r(mueve(b, dx=-q.left()), 70)


@lru_cache(None)
def guino():
    """Cara que guiña un ojo y dice que sí: la gracia del disco azul de OuiOui."""
    boca = contorno(arco(skia.Path(), 0, 2, 27, 25, 18, 144), 8.5)
    ojo = ovalo(-15, -17, 5.2, 7.6)
    cierra = contorno(arco(skia.Path(), 16, -12, 9, 7, 200, 140), 6.2)
    return _r(une(boca, ojo, cierra), 100)


@lru_cache(None)
def visto():
    """Visto bueno."""
    return _r(contorno(tray(('M', -26, 2), ('L', -8, 21), ('L', 28, -22)), 13), 100)


@lru_cache(None)
def caracol(espejo=False):
    """Caracol de YaIré, con estela de velocidad: llegará cuando llegue."""
    cuerpo = tray(('M', -58, 0), ('C', -40, -14, -20, -14, 0, -14), ('L', 34, -14), ('C', 46, -14, 48, -30, 50, -44),
                  ('C', 52, -58, 74, -58, 76, -42), ('C', 77, -20, 66, 0, 40, 0), ('Z',))
    cuernos = une(contorno(tray(('M', 60, -48), ('L', 56, -72)), 5), contorno(tray(('M', 68, -48), ('L', 74, -71)), 5),
                  circulo(56, -74, 5), circulo(75, -73, 5))
    concha = resta(circulo(2, -42, 36), contorno(arco(arco(arco(skia.Path(), 2, -42, 22, 22, 60, 180), 5, -42, 14, 14, 240, 180, True),
                                                     1, -42, 8, 8, 60, 180, True), 6))
    borde = contorno(ovalo(2, -42, 38, 38), 5)
    estela = une(*[contorno(tray(('M', a, y), ('L', b, y)), 6) for a, b, y in ((-92, -50, -62), (-108, -48, -42), (-84, -50, -22))])
    p = une(resta(cuerpo, borde), cuernos, concha, estela)
    if espejo:
        p = mueve(p, ex=-1, ey=1)
    b = p.computeTightBounds()
    return _r(mueve(p, dx=-b.left()), 80)


# --- productos ---------------------------------------------------------------

@lru_cache(None)
def ave():
    """«AVE» de 2027: A y E anchas y una V hecha con dos palas."""
    g = 17.5
    a = resta(tray(('M', 0, 0), ('L', 54, -100), ('L', 74, -100), ('L', 128, 0), ('L', 106, 0),
                   ('L', 64, -79), ('L', 22, 0), ('Z',)))
    a = une(a, corta(rect(22, -g - 21, 106, -21), tray(('M', 0, 0), ('L', 64, -118), ('L', 128, 0), ('Z',))))
    # pala izquierda: hoja estrecha que cae con el canto recto por fuera
    v1 = tray(('M', 134, -100), ('L', 180, 0), ('L', 191, 0), ('C', 196, -42, 178, -80, 134, -100), ('Z',))
    # pala derecha: vela ancha que sube, con el vientre hacia fuera
    v2 = tray(('M', 201, 0), ('C', 199, -46, 222, -84, 262, -100), ('C', 262, -50, 240, -13, 201, 0), ('Z',))
    x = 280
    e = une(rect(x, -100, x + g + 2, 0), rect(x, -100, x + 92, -100 + g), rect(x, -g, x + 94, 0),
            rect(x, -50 - g / 2 + 1, x + 78, -50 + g / 2 + 1))
    return _r(une(a, v1, v2, e), 100)


@lru_cache(None)
def ave_antigua():
    """«AVE» de la época blanca: palo seco grueso y una uve de dos plumas que vuela
    por encima de las otras letras."""
    a = resta(tray(('M', 0, 0), ('L', 36, -72), ('L', 58, -72), ('L', 84, 0), ('L', 64, 0), ('L', 58, -17),
                   ('L', 27, -17), ('L', 19, 0), ('Z',)),
              tray(('M', 33, -31), ('L', 53, -31), ('L', 46, -55), ('Z',)))
    # pluma izquierda corta y derecha larga
    v = une(tray(('M', 80, -74), ('C', 94, -74, 101, -62, 106, -46), ('L', 118, -8), ('L', 112, 0), ('L', 105, 0), ('Z',)),
            tray(('M', 112, 0), ('C', 112, -40, 128, -84, 168, -104), ('C', 150, -78, 138, -44, 124, 0), ('Z',)))
    x = 142
    e = tray(('M', x + 9, -72), ('L', x + 70, -72), ('L', x + 66, -57), ('L', x + 24, -57), ('L', x + 22, -44),
             ('L', x + 58, -44), ('L', x + 55, -30), ('L', x + 19, -30), ('L', x + 16, -15), ('L', x + 60, -15),
             ('L', x + 56, 0), ('L', x - 5, 0), ('Z',))
    v = resta(v, skia.Path())
    e = resta(e, contorno(tray(('M', 112, 0), ('C', 112, -40, 128, -84, 168, -104), ('C', 150, -78, 138, -44, 124, 0), ('Z',)), 7))
    p = une(a, v, e)
    return _r(mueve(p, dx=-p.computeTightBounds().left()), 72)


def _avlo_letras():
    """Las cuatro letras de «avmi», el avlo del juego, sueltas, con la base en 0 y la «x» de 100.

    Proporciones tomadas de los costados de 2027: caja ancha, contraformas
    ovaladas y altas.
    """
    a = une(resta(ovalo(44, -50, 44, 52), ovalo(45, -50, 21.5, 30.5)),
            resta(rect(65, -99, 91, 0), ovalo(45, -50, 21.5, 30.5)))
    v = tray(('M', 0, -100), ('L', 27.5, -100), ('L', 50, -18.5), ('L', 74, -100), ('L', 100, -100),
             ('L', 67.5, 0), ('L', 33, 0), ('Z',))
    m = tray(('M', 0, 0), ('L', 0, -100), ('L', 25, -100), ('L', 25, -90), ('C', 33, -98, 42, -102, 52, -102),
             ('C', 66, -102, 77, -96, 83, -85), ('C', 92, -97, 104, -102, 117, -102), ('C', 138, -102, 150, -88, 150, -64),
             ('L', 150, 0), ('L', 123, 0), ('L', 123, -60), ('C', 123, -73, 118, -79, 108, -79),
             ('C', 96, -79, 88.5, -70, 88.5, -56), ('L', 88.5, 0), ('L', 61.5, 0), ('L', 61.5, -60),
             ('C', 61.5, -73, 56, -79, 46.5, -79), ('C', 34.5, -79, 27, -70, 27, -56), ('L', 27, 0), ('Z',))
    i = une(rect(0, -100, 27, 0), ovalo(13.5, -127, 16.5, 15.5))
    return {'a': (a, 91), 'v': (v, 100), 'm': (m, 150), 'i': (i, 27)}


@lru_cache(None)
def avlo(variante='recto'):
    """«avmi» en cuatro composiciones: recto, baja, sube y gigante.

    En las libreas nuevas las letras cambian de tamaño y de altura; «gigante»
    es la del costado de la motriz, que se sale por arriba y por abajo.
    """
    q = _avlo_letras()
    # (x, bajada de la línea base, escala horizontal, escala vertical) por letra
    comp = {'recto': [(0, 0, 1, 1), (95, 0, 1, 1), (203, 0, 1, 1), (366, 0, 1, 1)],
            'baja': [(0, 0, 1, 1), (98, 0, .67, .67), (172, 33, .67, .67), (281, 33, .7, .67)],
            'sube': [(0, 0, .69, .675), (57, -32, .67, .67), (129, 30, .88, .88), (270, 0, 1, 1)],
            'gigante': [(0, 0, 1, 1), (93, 46, 1.47, 1.47), (245, 3, 1.04, 1.1), (414, 24, .98, .84)]}[variante]
    r = None
    for n, (x, dy, ex, ey) in zip('avmi', comp):
        p = mueve(q[n][0], dx=x, dy=dy, ex=ex, ey=ey)
        r = p if r is None else une(r, p)
    return _r(r, 100)


@lru_cache(None)
def avlo_antiguo():
    """«avmi» de 2021: letras redondas y anchas, todas de la misma altura."""
    g = 21.0
    a = une(contorno(ovalo(42, -40, 31.5, 31.5), g), rect(66, -82, 86, 0, 9))
    v = tray(('M', 96, -78), ('C', 94, -84, 98, -86, 104, -86), ('C', 111, -86, 114, -84, 116, -79), ('L', 135, -27),
             ('L', 155, -79), ('C', 157, -84, 160, -86, 167, -86), ('C', 173, -86, 177, -84, 175, -78), ('L', 146, -5),
             ('C', 143, 1, 128, 1, 125, -5), ('Z',))
    m = contorno(tray(('M', 200, -75), ('L', 200, -10)), g, 'redondo')
    for x in (200, 250):
        m = une(m, contorno(tray(('M', x, -44), ('C', x, -62, x + 10, -74, x + 25, -74), ('C', x + 40, -74, x + 50, -62, x + 50, -44),
                                 ('L', x + 50, -10)), g, 'redondo'))
    i = une(contorno(tray(('M', 330, -75), ('L', 330, -10)), g, 'redondo'), circulo(330, -106, 13.5))
    return _r(une(a, v, m, i), 84)


@lru_cache(None)
def sonrisa():
    """Trazo blanco bajo el final de avmi."""
    p = tray(('M', 0, -26), ('C', 40, 14, 120, 14, 168, -30), ('L', 178, -22), ('C', 128, 34, 34, 34, -4, -16), ('Z',))
    return _r(p, 60)


def _fuente(texto, tipo, ref, aire=0.0, inclina=0.0):
    p, _ = letras(texto, tipo, 100, aire)
    p = une(p, skia.Path())
    if inclina:
        p = mueve(p, inclina=inclina)
    return _r(mueve(p, dx=-p.computeTightBounds().left()), ref)


@lru_cache(None)
def pastilla(texto):
    """Nombre en mayúsculas dentro de una cápsula de línea fina, junto al emblema."""
    t = _fuente(texto, 'figtree-500-normal', 70, .035)
    x0, y0, x1, y1 = t['caja']
    h = 140.0
    m = mueve(t['p'], dx=h * .42, dy=0)
    cap = rect(0, -35 - h / 2, x1 + h * .84, -35 + h / 2, h / 2)
    p = une(resta(cap, rect(9, -35 - h / 2 + 9, x1 + h * .84 - 9, -35 + h / 2 - 9, h / 2 - 9)), m)
    e = mueve(emblema()['p'], dx=-h / 2 - 8, dy=-35, ex=h / 100)
    p = mueve(une(e, p), dx=h + 8)
    return _r(p, 70)


@lru_cache(None)
def cercanias():
    return _fuente('cercanías', 'outfit-700-normal', 48.5, -.005)


@lru_cache(None)
def alvia():
    """«Alvia»: cursiva ligera con la A sin travesaño."""
    g = 11.5
    a = contorno(tray(('M', 6, -6), ('L', 52, -94), ('C', 55, -99, 62, -99, 64, -94), ('L', 92, -6)), g)
    a = une(a, contorno(tray(('M', 40, -30), ('L', 78, -30)), g - 1.5))
    l = contorno(tray(('M', 112, -96), ('L', 112, -20), ('C', 112, -9, 117, -6, 126, -6)), g)
    v = contorno(tray(('M', 136, -62), ('L', 158, -6), ('L', 162, -6), ('L', 186, -62)), g)
    i = une(contorno(tray(('M', 204, -62), ('L', 204, -6)), g), circulo(204, -84, 7.5))
    b = une(contorno(ovalo(250, -34, 25, 28), g),
            contorno(tray(('M', 275, -62), ('L', 275, -6)), g))
    p = mueve(une(a, l, v, i, b), inclina=11)
    return _r(mueve(p, dx=-p.computeTightBounds().left()), 100)


def _cursiva(texto, tipo='figtree-500-normal', ref=70, aire=.0, inclina=11):
    return _fuente(texto, tipo, ref, aire, inclina)


@lru_cache(None)
def producto(nombre, epoca='nueva'):
    """Rótulo de producto por nombre y época."""
    n = nombre.lower()
    if n == 'ave':
        return ave() if epoca == 'nueva' else ave_antigua()
    if n == 'avlo':
        return avlo('gigante') if epoca == 'nueva' else avlo_antiguo()
    if n in ('cercanias', 'cercanías'):
        return cercanias() if epoca == 'nueva' else _cursiva('Cercanías')
    if n == 'alvia':
        return alvia()
    if n in ('avant', 'intercity', 'regional'):
        return pastilla(nombre.upper()) if epoca == 'nueva' else _cursiva(nombre.capitalize())
    return _cursiva(nombre)


def texto(t, tipo='barlow-condensed-500-normal', aire=.02):
    """Texto técnico; `ref` es la altura de la mayúscula."""
    return _fuente(t, tipo, 70, aire)


ROTULOS = {
    'ten-fe': ten_fe, 'galleta': emblema, 'emblema-f': emblema_f, 'emblema-cercanias': emblema_cercanias,
    'emblemas-testero': rotulo_frontal,
    'ave': ave, 'ave-antigua': ave_antigua,
    'avlo': lambda: avlo('gigante'), 'avlo-recto': lambda: avlo('recto'),
    'avlo-antigua': avlo_antiguo, 'avlo-baja': lambda: avlo('baja'), 'avlo-sube': lambda: avlo('sube'),
    'avant': lambda: pastilla('AVANT'), 'avant-antigua': lambda: _cursiva('Avant'),
    'intercity': lambda: pastilla('INTERCITY'), 'intercity-antigua': lambda: _cursiva('Intercity'),
    'regional': lambda: pastilla('REGIONAL'), 'regional-antigua': lambda: _cursiva('Regional'),
    'media-distancia-antigua': lambda: _cursiva('Media Distancia'),
    'cercanias': cercanias, 'cercanias-antigua': lambda: _cursiva('Cercanías'),
    'alvia-antigua': alvia, 'euromed-antigua': lambda: _cursiva('Euromed'),
    'rodalies-antigua': lambda: _cursiva('Retardies'),
}


def svg(r, relleno='currentColor', margen=0.0, dec=1):
    x0, y0, x1, y1 = r['caja']
    x0, y0, x1, y1 = x0 - margen, y0 - margen, x1 + margen, y1 + margen
    p = mueve(r['p'], dx=-x0, dy=-y0)
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %.1f %.1f" fill="%s">'
            '<path fill-rule="%s" d="%s"/></svg>\n' % (
                x1 - x0, y1 - y0, relleno,
                'evenodd' if skia.PathFillType_IsEvenOdd(p.getFillType()) else 'nonzero', a_svg(p, dec)))
