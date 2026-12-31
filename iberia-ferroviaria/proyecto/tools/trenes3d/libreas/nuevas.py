"""Libreas de 2027: motivos medidos en los alzados oficiales (ESTUDIO.md).

Cada familia tiene una función `fondo` (todo lo que es color y motivo, simétrico
en los dos costados) y otra `rotular` (lo que se lee). Las cotas verticales y las
cadencias salen de las puertas y ventanas de cada vehículo.
"""
import math

import pictogramas as P
import rotulos as R
from trazos import (skia, tray, arco, circulo, rect, rect4, contorno, une, resta, corta, mezcla,
                    color, relleno)

ESPERA = .33        # separación entre la puerta de cabina y el motivo, en metros


def _limites(v):
    """Zona útil del costado de un coche: (z del morro, z de la cola)."""
    if v.cabina:
        p = v.puerta_cabina()
        z = p['z1'] + ESPERA if p else v.zc + .02
    else:
        z = 0.0
    return v.a('z_motivo', z), v.L


def _altura_linea(v):
    """Cotas exteriores (abajo, arriba) de la línea que forma los círculos."""
    y1 = v.a('y_linea1', v.yt - (.22 if v.motriz else .05))
    y0 = v.a('y_linea0', v.yf - (.10 if v.motriz else 0))
    return float(y0), float(y1)


# --- la línea que forma círculos (Avant, Intercity y Regional) ---------------

def cadena(z_circulos, z0, z1, y0, y1, g, remate0='recto', remate1='recto'):
    """Línea de grosor g que recorre el costado y se riza en círculos.

    Los círculos son tangentes por el eje del trazo (paso = diámetro − grosor),
    como en el original. `remate`: 'recto' continúa en dos líneas hasta z0/z1;
    'cerrado' no añade nada por ese lado.
    """
    rm = (y1 - y0 - g) / 2                      # radio del eje
    yc = (y0 + y1) / 2
    paso = 2 * rm
    ps = []
    for z in z_circulos:
        ps.append(resta(circulo(z, yc, rm + g / 2), circulo(z, yc, rm - g / 2)))
    if not z_circulos:
        return une(rect(z0, y1 - g, z1, y1), rect(z0, y0, z1, y0 + g))
    if remate0 == 'recto':
        c = z_circulos[0] - paso
        ps.append(_herradura(c, z0, yc, rm, g))
    if remate1 == 'recto':
        c = z_circulos[-1] + paso
        ps.append(_herradura(c, z1, yc, rm, g))
    return une(*ps)


def _herradura(c, fin, yc, rm, g):
    """Dos líneas rectas desde `fin` hasta c, cerradas con un semicírculo."""
    fuera, dentro = rm + g / 2, rm - g / 2
    s = 1 if fin > c else -1                     # hacia dónde van las rectas
    ani = resta(circulo(c, yc, fuera), circulo(c, yc, dentro))
    ani = corta(ani, rect(c - s * 3 * rm, yc - 2 * rm, c, yc + 2 * rm))
    return une(ani, rect(c, yc + dentro, fin, yc + fuera), rect(c, yc - fuera, fin, yc - dentro))


def _coloca_circulos(v, n, y0, y1, g, centro=None):
    """Elige n y la posición de los círculos sin pisar puertas."""
    paso = y1 - y0 - g
    R1 = (y1 - y0) / 2
    z0, z1 = _limites(v)
    fijo = v.a('z_circulos')
    if fijo:
        return [float(z) for z in fijo]
    if v.cabina:
        while n > 1 and z0 + 2 * R1 + n * paso > z1 - .5:
            n -= 1
        return [z0 + R1 + i * paso for i in range(n)]
    # coche intermedio: el grupo entero (con sus herraduras) fuera de las puertas
    centro = v.L * (centro if centro is not None else .5)
    libres = [(a, b) for a, b in v.tramos_sin_puertas(.25, v.L - .25, .10)]
    while n > 0:
        ancho = (n - 1) * paso + 2 * R1 + 2 * rm_(y0, y1, g)
        op = []
        for a, b in libres:
            if b - a >= ancho:
                c = min(max(centro, a + ancho / 2), b - ancho / 2)
                op.append((abs(c - centro), c))
        if op:
            c = min(op)[1]
            return [c + (i - (n - 1) / 2) * paso for i in range(n)]
        n -= 1
    return []


def rm_(y0, y1, g):
    return (y1 - y0 - g) / 2


def _corta_puertas(p, v, y0, y1, g, aire=.17, arriba=False):
    """Quita la línea donde está la puerta. La de arriba pasa por encima si cabe."""
    for d in v.puertas:
        ya = d['y1'] + .02 if d['y1'] < y1 - g + .06 and not arriba else y1 + .5
        p = resta(p, rect(d['z0'] - aire, y0 - .5, d['z1'] + aire, min(ya, y1 - g - .001) if ya < y1 else ya))
    return p


def _linea(L, v, g, n_cab, n_coche, col, centro=None, aire=.17, defecto='circulos'):
    y0, y1 = _altura_linea(v)
    g = v.a('grosor_linea', g)
    var = v.a('variante') or ('circulos' if v.cabina else defecto if v.orden % 2 == 0 or defecto == 'extremo' else 'lineas')
    zs = [] if var == 'lineas' else _coloca_circulos(v, v.a('n_circulos', n_cab if v.cabina else n_coche),
                                                    y0, y1, g, centro)
    z0, z1 = _limites(v)
    if v.cabina:
        p = cadena(zs, z0, z1 + .1, y0, y1, g, 'cerrado', 'recto')
    elif var in ('extremo', 'extremo-morro', 'extremo-cola'):
        # un círculo en la junta con el coche vecino, como en Regional: los pares
        # lo llevan en la cola y los impares en el lado del morro
        r = (y1 - y0) / 2
        cola = var == 'extremo-cola' or (var == 'extremo' and v.orden % 2 == 0)
        zs = [v.L - r + .14] if cola else [r - .14]
        p = cadena(zs, -.1, z1 + .1, y0, y1, g, 'recto' if cola else 'cerrado', 'cerrado' if cola else 'recto')
    else:
        p = cadena(zs, -.1, z1 + .1, y0, y1, g)
    if aire is not None:
        p = _corta_puertas(p, v, y0, y1, g, aire)
    L.dibuja(p, col)
    return zs, y0, y1


def bandas_ventana(L, v, col='#0B0D11', continuo=False, margen=.03, radio=.10):
    """Banda negra que une las ventanas."""
    if v.a('banda', v.v.get('banda_pintada') is not False) is False:
        return
    for g in v.grupos_ventanas(L.lado):
        if g['n'] < 2 and not v.a('banda_sola'):
            continue
        L.caja(g['z0'] - margen, g['z1'] + margen, g['y0'] - margen, g['y1'] + margen, col, r=radio)


def puertas(L, v, col, marco, ancho_marco=.035, radio=.06, inset=0.0, hojas=True, solo=None):
    """Hojas de puerta con su marco oscuro y, si son dobles, la junta central."""
    for p in v.de_lado(v.puertas, L.lado):
        if solo and not solo(p):
            continue
        c = p.get('color') or col
        L.caja(p['z0'] - ancho_marco, p['z1'] + ancho_marco, p['y0'] - ancho_marco, p['y1'] + ancho_marco, marco,
               r=radio + ancho_marco)
        L.caja(p['z0'], p['z1'], p['y0'], p['y1'], c, r=radio)
        if hojas and (p.get('hojas', 0) == 2 or (p['z1'] - p['z0'] > 1.25 and p.get('hojas') is None)):
            L.caja(p['z'] - .008, p['z'] + .008, p['y0'] + .01, p['y1'] - .01, '#17181A', .9)


# --- AVE -----------------------------------------------------------------------

# Bordes de las palas en metros: (hacia el morro, hacia abajo) desde el arranque.
_PALA = [(.054, 1.026), (1.128, 2.498), (2.894, 2.532)]
_ULTIMA = [(0, .243), (.433, 1.353), (1.752, 1.640)]
_ESE = [(1.384, 0), (1.754, 1.542), (3.471, 1.382)]
_PASO, _FRENTE, _ALTO_PALA = 1.767, 1.115, 2.532


def _borde(c, sz, sy, n=220):
    """Muestra una cúbica (0,0)-c como función: lista de (avance, bajada)."""
    (a, b), (d, e), (f, g) = c
    r = []
    for i in range(n + 1):
        t = i / n
        u = 1 - t
        r.append(((3 * u * u * t * a + 3 * u * t * t * d + t ** 3 * f) * sz,
                  (3 * u * u * t * b + 3 * u * t * t * e + t ** 3 * g) * sy))
    return r


def _en(borde, dy):
    """Avance del borde a la bajada dy (None si ya no llega)."""
    if dy > borde[-1][1] + 1e-6:
        return None
    for (x0, y0), (x1, y1) in zip(borde, borde[1:]):
        if y0 <= dy <= y1:
            return x0 if y1 == y0 else x0 + (x1 - x0) * (dy - y0) / (y1 - y0)
    return borde[-1][0]


def palas(L, v, C, z_morro, z_cola, y1, y0):
    """Palas de líneas finas que barren el costado hacia el morro.

    Cada línea nace gruesa en el borde trasero y se afila hacia delante; el
    borde delantero es una recta a 45°. Paso original: 1,77 m.
    """
    H = y1 - y0
    sy = H / _ALTO_PALA
    s_ini = 3.27 * min(1, (z_cola - z_morro) / 9.0)            # tramo de la ese, junto a la cola
    util = z_cola - s_ini - z_morro
    n = max(2, int(round((util - 1.75) / _PASO)))
    n = int(v.a('n_palas', n))
    sz = util / (n * _PASO + 1.75)
    paso = _PASO * sz
    arranques = [z_cola - s_ini - i * paso for i in range(n)]
    ultima = arranques[-1] - paso * .857
    normal, corta_, ese = _borde(_PALA, sz, sy), _borde(_ULTIMA, sz, sy), _borde(_ESE, sz, sy)
    lineas = int(v.a('n_lineas', round(40 * H / _ALTO_PALA)))
    dl = H / lineas
    fr = _FRENTE * sz
    bordes = [(None, z_cola - s_ini)] + [(normal, z) for z in arranques] + [(corta_, ultima)]
    yb = max(1, round(.334 * sy / dl)) * dl              # grueso de la banda que llega de la cola

    def tras(k, dy):
        """z del borde trasero de la pala k a la bajada dy (None si no llega)."""
        b, z = bordes[k]
        if k:
            x = _en(b, max(0, dy))
            return None if x is None else z - x
        if dy <= yb + 1e-6:
            return z_cola + .1
        x = _en(ese, dy - yb)
        return None if x is None else z_cola - .6 * min(1, sz) - x

    def frente(k, dy):
        z = arranques[0] + paso if k == 0 else bordes[k][1]
        lim = max(z_morro, z - fr - dy)
        if k + 1 < len(bordes):
            q = tras(k + 1, dy)
            if q is not None:
                lim = max(lim, q)
        return lim

    for i in range(lineas):
        dy = (i + .5) * dl
        f = dy / H
        for k in range(len(bordes)):
            # grueso de la línea: casi maciza al nacer, media línea al morir
            g0, g1, largo = (.95, .50, 1.75) if f < .45 else (.93, .36 if f < .7 else .22, 1.95)
            if k == 0 and dy <= yb:
                g0, g1, largo = 1.06, .55, 4.2
            m = tras(k, dy)
            if m is None:
                continue
            n_ = frente(k, dy)
            if n_ >= m:
                continue
            e = lambda z: (g0 + (g1 - g0) * min(1, max(0, (m - z) / (largo * sz))) ** .85) * dl / 2
            c = mezcla(C['pala_alta'], C['pala_baja'], min(1, f * 1.8))
            if k in (0, len(bordes) - 1):
                c = mezcla(c, C['pala_borde'], .8)
            elif k == 1:
                c = mezcla(c, C['pala_borde'], .30)
            if f > .86:
                c = mezcla(c, C['caja'], (f - .86) * 2.4)
            if k == 0 and dy <= yb:
                c = mezcla(C['banda_cabeza'], C['pala_borde'], .35)
            # los extremos siguen el borde curvo dentro del grueso de la línea
            pts = []
            for sg in (-1, 1):
                h = e(m) * sg
                q = tras(k, dy + h)
                pts.append((m if q is None else q, y1 - dy - h))
            fin = []
            for sg in (1, -1):
                h = e(n_) * sg
                q = frente(k, dy + h)
                fin.append((min(q, m), y1 - dy - h))
            L.dibuja(tray(('M',) + pts[0], ('L',) + pts[1], ('L',) + fin[0], ('L',) + fin[1], ('Z',)), c)
    return z_cola - s_ini


def ave_fondo(L, v, C):
    L.llena(C['caja'])
    L.dibuja(rect(-1, v.yt, v.L + 1, 9), C['techo'])
    y1 = v.a('y_banda1', max(v.yp1 or 0, min(v.yt - .12, v.yv1 + .64)))
    y1 = min(y1, v.yt - .05)
    g = v.a('grosor_banda', min(.33, max(.16, y1 - v.yv1 - .06)))
    if v.cabina:
        z0, z1 = _limites(v)
        z0 = z0 - ESPERA + .06
        if v.a('motivo', True):
            palas(L, v, C, z0, z1, y1, v.a('y_palas0', v.yf))
    else:
        for a, b in v.tramos_sin_puertas(-.1, v.L + .1, .17):
            L.caja(a, b, y1 - g, y1, C['banda'])
    L.dibuja(rect(-1, 0, v.L + 1, v.yf - .02), C['faldon'])
    bandas_ventana(L, v)
    puertas(L, v, C['puerta'], C['marco_puerta'], .03, .03)
    mascara(L, v, C['mascara'], 'anillo')


def mascara(L, v, col, tipo):
    """Pieza de color alrededor del parabrisas, definida en el alzado (z, y).

    `ajustes['mascara']` = polígono [(z, y), …] manda sobre el dibujo automático.
    'anillo': rodea el parabrisas y se cierra detrás. 'casco': todo lo de arriba.
    """
    if not v.cabina or v.a('mascara', True) is False:
        return
    m = v.a('mascara')
    if isinstance(m, (list, tuple)):
        p = tray(*[(('M' if i == 0 else 'L'), z, y) for i, (z, y) in enumerate(m)], ('Z',))
        L.dibuja(p, col)
        return
    pb = v.v.get('parabrisas') or v.a('parabrisas')
    if pb:
        za, zb = pb['z0'], pb['z1']
    else:
        zs = [w for w in v.ventanas if w['z1'] <= v.zc + .2]
        za = v.zc * .22
        zb = v.zc * .62
    ya, yb = v.silueta(za), v.silueta(zb)
    if tipo == 'anillo':
        d = .30
        p = tray(('M', za - d, ya + 3), ('L', za - d, v.silueta(max(0, za - d)) - .02),
                 ('C', za + (zb - za) * .1, ya - .16, za + (zb - za) * .55, yb - .50, zb + d * .7, yb - .30),
                 ('C', zb + d * 1.6, yb - .16, zb + d * 1.7, yb, zb + d * 1.7, yb + 3), ('Z',))
    else:
        # frontera casi paralela a la silueta: del pie de la luna a la cornisa
        a, b = max(0, za - v.a('d_mascara', .42)), zb + 1.28
        while v.silueta(b) < v.yt + .12 and b < v.zc + 1:
            b += .05                                    # hasta donde el techo ya asoma sobre la cornisa
        ya = v.silueta(a) - .02
        p = tray(('M', a, ya + 3), ('L', a, ya), ('C', a + 1.1, ya + .06, b - 1.0, v.yt - .42, b, v.yt),
                 ('L', b, 9), ('Z',))
    L.dibuja(p, col)


def _z_emblema_morro(v, d=.36):
    """Sitio del emblema del morro: chapa libre bajo la luna y por delante de las ventanas."""
    p = v.a('emblema_morro')
    if p:
        return p
    z = v.zc * .18 if v.familia == 'ave' else min(v.zc * .38, 3.0) if v.zc > 3 else v.zc * .5
    r = d / 2 + .07
    pega = lambda z, y: any(w['z0'] - r < z < w['z1'] + r and w['y0'] - r < y < w['y1'] + r for w in v.ventanas) or any(
        q['z0'] - r < z < q['z1'] + r for q in v.puertas)
    alto = lambda z: max(v.yf + d * .7, min((v.silueta(z) + v.yf) / 2 - .02, v.yv0 + .25, v.silueta(z) - d * .85))
    q = z
    while q > max(.45, d) and pega(q, alto(q)):
        q -= .05
    if pega(q, alto(q)):
        q = z
    return q, alto(q)


def _hueco(v, z, w):
    """¿Cabe un rótulo de ancho w centrado en z sin pisar puertas?"""
    return all(z + w / 2 < p['z0'] - .05 or z - w / 2 > p['z1'] + .05 for p in v.puertas)


def ave_rotular(L, v, C):
    t = C['texto']
    yb = v.a('y_banda1', max(v.yp1 or 0, min(v.yt - .12, v.yv1 + .64)))
    if v.cabina:
        z, y = _z_emblema_morro(v)
        L.rotulo(R.emblema(), z, y, .42, t)
        k = v.a('alto_ave', .41)
        yr = v.a('y_rotulo', min(v.yv1 - .14, yb - .334 - .1 - k / 2))
        L.rotulo(R.ave(), v.L - .20, yr, k, t, 'cola')
        w = 2.45
        if v.L - 2.42 - .6 > (v.pasaje[-1]['z1'] if v.pasaje else 0) - .1 or v.motriz:
            L.rotulo(R.ten_fe(), v.L - 2.42, yr + .10, .135, t, 'cola')
    else:
        g0 = v.pasaje[-1]['z1'] if v.pasaje else v.L - 3
        fin = [p for p in v.puertas if p['z'] > v.L * .5]
        z = (fin[-1]['z0'] if fin else v.L) - .22
        y = min(v.yv1 - .10, yb - .5)
        if z - g0 < .75:                              # sin hueco junto a la ventana: encima
            y = (yb - .33 + v.yv1) / 2
        L.rotulo(R.ave(), z, y, .20, t, 'cola')
        L.rotulo(R.emblema(), z, y - .58 if z - g0 >= .75 else v.yf + .45, .24, t, 'cola')
        ini = [p for p in v.puertas if p['z'] < v.L * .5]
        L.rotulo(R.ten_fe(), (ini[0]['z1'] if ini else 0) + .35, y, .125, t, 'morro')


# --- Avant, Intercity y Regional ----------------------------------------------

def avant_fondo(L, v, C):
    L.llena(C['caja'])
    L.dibuja(rect(-1, v.yt, v.L + 1, 9), C['techo'])
    L.dibuja(rect(-1, 0, v.L + 1, v.yf - .02), C['faldon'])
    if v.cabina:
        L.dibuja(rect(-1, 0, v.zc, v.yf), C['caja'])
        L.dibuja(rect(-1, v.yt, v.zc * .8, 9), C['caja'])
    v._cad = _linea(L, v, .225, 2, 3, C['linea'], .685)
    bandas_ventana(L, v)
    puertas(L, v, C['puerta'], C['marco_puerta'], .035, .05)


def _rotulos_linea(L, v, C, primero=0):
    """Emblema junto a la última ventana, número de serie y «ten fe».

    `primero`: círculo de la cabeza que lleva «ten fe» (0 = el de la cabina).
    """
    t = C['texto']
    zs, y0, y1 = v._cad
    g = .26
    libre = y1 - g - v.yv1
    alto = max(.10, min(.17, libre * .30))
    ya = v.a('y_rotulo', v.yv1 + .03 + libre * .47)
    if v.motriz:
        ya, alto = v.a('y_rotulo', y1 - .72), .17
    elif libre < .22:                               # no cabe sobre las ventanas: debajo
        ya, alto = (v.yv0 + v.yf + g) / 2, .14
    if v.cabina:
        z, y = _z_emblema_morro(v)
        L.rotulo(R.emblema(), z, y, .38, t)
    cola = v.pasaje[-1]['z1'] - .02 if v.pasaje and not v.motriz else v.L - .85
    while not _hueco(v, cola - .2, .45) and cola > v.L * .4:
        cola -= .3
    L.rotulo(R.emblema(), cola - .19, ya, min(.36, alto * 2.1), t)
    if v.cabina or not zs or primero == 0:
        zr = zs[min(primero, len(zs) - 1)] if zs else (v.pasaje[0]['z0'] + .55 if v.pasaje else 1.2)
    else:
        zr = v.pasaje[0]['z0'] + .5 if v.pasaje else 1.2
    while not _hueco(v, zr, 1.0) and zr < v.L * .7:
        zr += .25
    L.rotulo(R.ten_fe(), zr, ya, alto, t)
    num = v.numero or v.a('unidad') or v.serie
    if num and primero == 0:
        z2 = zs[1] if len(zs) > 1 else zr + 2.3
        if _hueco(v, z2, .7):
            L.rotulo(R.texto(str(num), 'figtree-500-normal'), z2, ya, alto * .72, t)


def avant_rotular(L, v, C):
    _rotulos_linea(L, v, C, 1)
    _capsula(L, v, 'AVANT', C)


def _capsula(L, v, nombre, C):
    """Nombre del producto en cápsula, solo si se pide: el original no lo lleva."""
    if v.a('capsula'):
        z, y = v.a('capsula')
        L.rotulo(R.pastilla(nombre), z, y, .15, C['texto'])


def intercity_fondo(L, v, C):
    L.llena(C['caja'])
    L.dibuja(rect(-1, v.yt, v.L + 1, 9), C['techo'])
    L.dibuja(rect(-1, 0, v.L + 1, v.yf - .13), C['faldon'])
    if v.cabina:
        L.dibuja(rect(-1, 0, v.zc * .62, v.yf - .1), C['caja'])
        _casco(L, v, C)
    v._cad = _linea(L, v, .245, 2, 3, C['linea'], .5, None)
    bandas_ventana(L, v)
    puertas(L, v, C['puerta'], C['marco_puerta'], .03, .10,
            solo=lambda p: not (v.motriz or (v.cabina and p['z0'] < v.zc)))


def _casco(L, v, C):
    """Techo gris que baja por la cabina hasta rodear lunas y ventanillas."""
    if v.a('mascara', True) is False:
        return
    mascara(L, v, C['techo'], 'casco')
    if v.a('antifaz') and not isinstance(v.a('mascara'), (list, tuple)):
        # antifaz blanco alrededor del parabrisas (así aparece en el vídeo)
        L.c.save()
        L.c.concat(L.m)
        z = v.a('z_antifaz', ((v.v.get('parabrisas') or {}).get('z1') or v.zc * .6) + .55)
        L.c.clipPath(tray(('M', -1, 0), ('L', z - .25, 0), ('L', z + .25, 9), ('L', -1, 9), ('Z',)), True)
        inv = skia.Matrix()
        L.m.invert(inv)
        L.c.concat(inv)
        mascara(L, v, C['mascara'], 'casco')
        L.c.restore()


def intercity_rotular(L, v, C):
    _rotulos_linea(L, v, C)
    _capsula(L, v, 'INTERCITY', C)


def regional_fondo(L, v, C):
    L.llena(C['caja'])
    L.dibuja(rect(-1, v.yt, v.L + 1, 9), C['techo'])
    L.dibuja(rect(-1, 0, v.L + 1, v.yf - .02), C['faldon'])
    if v.cabina:
        L.dibuja(rect(-1, 0, v.zc, v.yf), C['caja'])
        _casco_regional(L, v, C)
    v._cad = _linea(L, v, .29, 2, 1, C['linea'], defecto='extremo')
    # banda negra corrida, de punta a punta, que tapa la línea
    y0, y1 = v.yv0 - .13, v.yv1 + .14
    if v.pasaje:
        a = v.zc + .02 if v.cabina else -.1
        h = v.a('y_banda_negra') or (y0, y1)
        L.caja(a, v.L + .1, h[0], h[1], C['negro'])
        v._negra = h
    puertas(L, v, C['puerta'], C['marco_puerta'], .03, .11, solo=lambda p: p['z0'] > v.zc)


def _casco_regional(L, v, C):
    """El gris del techo se afila sobre la cabina y muere en lo alto del morro."""
    z = v.zc
    m = v.a('mascara')
    if isinstance(m, (list, tuple)) or m is False:
        return mascara(L, v, C['techo'], 'casco')
    p = tray(('M', z + .02, v.yt), ('C', z * .8, v.yt - .01, z * .66, v.yt - .06, z * .55, v.silueta(z * .55) + .01),
             ('L', -1, v.silueta(z * .55) + .02), ('L', -1, 9), ('L', z + .02, 9), ('Z',))
    L.dibuja(p, C['techo'])


def regional_rotular(L, v, C):
    t = C['texto']
    zs, y0, y1 = v._cad
    h = getattr(v, '_negra', (v.yv0 - .2, v.yv1 + .2))
    ya = v.a('y_rotulo', (y1 - .29 + h[1]) / 2 - .01)
    alto = max(.10, min(.20, (y1 - .29 - h[1]) * .33))
    if v.cabina:
        z, y = _z_emblema_morro(v)
        L.rotulo(R.emblema(), z, y, .44, t)
    if v.cabina:
        L.rotulo(R.ten_fe(), zs[0] if zs else v.zc + 1.4, ya, alto, t)
    num = v.numero or v.a('unidad') or v.serie
    if num and len(zs) > 1:
        L.rotulo(R.texto(str(num), 'figtree-500-normal'), zs[1], ya, alto * .62, t)
    if v.cabina:
        L.rotulo(R.emblema(), v.L - 1.0, ya, alto * 1.95, t)
    else:
        # el emblema dentro del círculo y «ten fe» en la otra punta
        ze = zs[0] if zs else v.L - 1.4
        cola = ze > v.L / 2
        L.rotulo(R.emblema(), ze, ya, alto * 1.95, t)
        zr = 1.5 if cola else v.L - 1.5
        L.rotulo(R.ten_fe(), zr, ya, alto, t)
        if num:
            L.rotulo(R.texto(str(num), 'figtree-500-normal'), zr + (1.8 if cola else -1.8), ya, alto * .62, t)
    _capsula(L, v, 'REGIONAL', C)


# --- Avlo ------------------------------------------------------------------------

def _mancha(z0, z1, y0, y1, forma, r=None):
    """Mancha menta. `forma`: cuatro letras (morro-arriba, cola-arriba,
    cola-abajo, morro-abajo): 'o' redonda, 'u' poco redonda, '.' viva."""
    h = min(abs(z1 - z0), abs(y1 - y0))
    q = {'o': h / 2, 'u': h * .34, '.': 0.0, 'O': h * .49}
    rr = [q[c] for c in forma]
    if r:
        rr = [r if c == 'o' else x for c, x in zip(forma, rr)]
    # rect4 usa y hacia abajo; aquí y crece hacia arriba: se intercambian filas
    a, b, c, d = rr
    return rect4(z0, y0, z1, y1, (d, c, b, a))


def avlo_fondo(L, v, C):
    """Manchas menta hechas con semicírculos. Medidas oficiales sobre un coche de 13,1 m."""
    m = C['menta']
    L.llena(C['caja'])
    y0, y1 = v.a('y_mancha0', v.yf - .07), v.a('y_mancha1', v.yt + .05)
    H = y1 - y0
    # a la vista de lejos la mancha toca la ventana; de cerca, un filete marino las separa
    yb, yv = v.yv0 - .045, v.yv1 + .045
    L.dibuja(rect(-1, y1, v.L + 1, 9), C['techo'])
    v._letrero = None
    if v.cabina:
        if v.motriz or v.a('gigante', v.L > 14 and not v.pasaje):
            _avlo_gigante(L, v, C, y0, y1)
            L.dibuja(rect(-1, 0, v.L + 1, y0 - .42), C['faldon'])
            puertas(L, v, C['caja'], mezcla(C['caja'], '#000000', .35), .02, .05)
            return
    LL = v.L
    e = LL / 13.1
    var = v.a('variante', 'ABC'[v.orden % 3])
    if v.cabina:
        # cabeza con viajeros: la mancha grande nace tras la puerta de cabina
        p = v.puerta_cabina()
        z0 = (p['z1'] if p and p['z1'] < v.zc + 1.6 else v.zc) + .30
        ps = [une(_mancha(z0, z0 + 6.3 * e, y0, y1, 'o.uo', H / 2), rect(z0 + 6.3 * e - 1.2, yb, z0 + 6.3 * e, y1)),
              _mancha(LL - 2.65 * e, LL + 1, y0, yb, '.o.u'),
              _mancha(LL - 5.0 * e, LL - 5.0 * e + (y1 - yv), yv, y1, 'oo.o')]
        v._letrero = ('sube', LL - 3.0 * e)
        v._tenfe, v._emblema = z0 + 2.7, LL - .9
        v._claro = {'tenfe': True, 'emblema': False}
    elif var == 'A':
        # cola menta entera acabada en semicírculo, pastilla baja y mancha alta
        ps = [_mancha(LL - 2.74 * e, LL + 1, y0, y1, 'o..o', H / 2),
              _mancha(LL - 6.83 * e, LL - 5.03 * e, y0, yb, '.oou'),
              _mancha(LL - 10.76 * e, LL - 8.38 * e, yv, y1, 'ou.o')]
        v._letrero = ('baja', LL - 5.62 * e)
        v._tenfe = LL - 9.83 * e
        v._emblema = LL - 1.22
        v._claro = {'tenfe': True, 'emblema': True}
    elif var == 'B':
        ps = [_mancha(LL - 2.40 * e, LL + .02, y0, yb, '.ooo'),
              _mancha(LL - 4.62 * e, LL - 4.62 * e + (y1 - yv), yv, y1, 'oo.o'),
              une(_mancha(0, 5.76 * e, y0, y1, 'o.uo', H / 2), rect(5.76 * e - 1.2, yb, 5.76 * e, y1))]
        v._letrero = ('sube', LL - 5.68 * e)
        v._tenfe = 3.05 * e
        v._emblema = LL - .92
        v._claro = {'tenfe': True, 'emblema': False}
    else:
        ps = [_mancha(-1, 4.75 * e, y0, y1, '..o.', H / 2),
              _mancha(LL - 4.6 * e, LL - 2.1 * e, y0, yb, 'oouo'),
              _mancha(LL - 3.2 * e, LL + 1, yv, y1, 'o...')]
        v._letrero = ('baja', LL - 6.4 * e)
        v._tenfe = 3.0 * e
        v._emblema = LL - 1.0
        v._claro = {'tenfe': True, 'emblema': True}
    menta = une(*ps)
    v._menta = menta
    L.dibuja(menta, m)
    L.dibuja(rect(-1, 0, LL + 1, y0), C['faldon'])
    bandas_ventana(L, v, '#0B0D11', margen=.035, radio=.09)
    # la puerta contrasta: menta sobre marino, y con marco marino sobre menta
    for p in v.de_lado(v.puertas, L.lado):
        if v.cabina and p['z1'] < v.zc + 1.6 and v.puerta_cabina() is p:
            L.caja(p['z0'], p['z1'], p['y0'], p['y1'], C['caja'], r=.05)
            continue
        sobre = menta.contains(p['z'], (p['y0'] + p['y1']) / 2)
        if sobre:
            L.caja(p['z0'] - .13, p['z1'] + .13, y0, p['y1'] + .13, C['caja'], r=.16)
        L.caja(p['z0'], p['z1'], p['y0'], p['y1'], C['puerta'], r=.07)


def _avlo_gigante(L, v, C, y0, y1):
    """Rótulo que ocupa todo el costado de la motriz y se sale por los bordes."""
    r = R.avlo('gigante')
    p = v.puerta_cabina()
    zp = p['z1'] if p else v.zc
    y1 = v.a('y_letras1', v.yt + .08)
    x = v.a('alto_letra', (y1 - y0) * .72)                # altura de la «a»
    k = x / r['ref']
    w = (r['caja'][2] - r['caja'][0]) * k
    hueco = v.L - 1.9 - zp - .35
    if w > hueco:
        x *= hueco / w
        w = hueco
        k = x / r['ref']
    base = v.a('y_letras0', y1 - .165 * x - x)
    z = v.a('z_letras', zp + .55 + w / 2 + max(0, (hueco - w) * .12))
    L.c.save()
    a, b = L.px(0, y1), L.px(v.L, y0 - .42)
    L.c.clipRect(skia.Rect.MakeLTRB(min(a[0], b[0]), a[1], max(a[0], b[0]), b[1]), True)
    L.rotulo(r, z, base, x, C['menta'], base='linea')
    L.c.restore()
    v._cola_letras = z + w / 2


def avlo_rotular(L, v, C):
    yr = (v.yv1 + v.yt) / 2 + .02
    alto = max(.11, min(.17, (v.yt - v.yv1) * .22))
    if v.cabina:
        z, y = _z_emblema_morro(v)
        L.rotulo(R.emblema(), z, y, .46, C['texto'])
        num = v.numero or v.a('unidad') or v.unidad
        if num:
            L.dibuja(circulo(z + 1.10, y - .05, .125), C['texto'])
            L.rotulo(R.texto(str(num)[-3:].zfill(2)), z + 1.10, y - .05, .12, C['caja'])
        if v._letrero is None:
            y = v.a('y_rotulo', v.yt - .45)
            L.rotulo(R.emblema(), v.L - .55, y, .34, C['texto'])
            zl = getattr(v, '_cola_letras', v.L - 4)
            if v.L - .55 - zl > 1.7:
                L.rotulo(R.ten_fe(), min(v.L - 2.4, zl + .95), y, .17, C['texto'])
            return
    f = lambda k: C['texto_menta'] if v._claro[k] else C['texto']
    var, z = v._letrero
    L.rotulo(R.avlo(var), z, yr, alto * 2.35, C['menta'])
    L.rotulo(R.ten_fe(), v._tenfe, yr, alto, f('tenfe'))
    L.rotulo(R.emblema(), v._emblema, yr, alto * 2.0, f('emblema'))


# --- cercanías ---------------------------------------------------------------------

def cercanias_fondo(L, v, C):
    rojo, bl = C['caja'], C['blanco']
    L.llena(rojo)
    y0 = v.a('y_disco0', v.yf)
    y1 = v.a('y_disco1', max(v.yt, v.yc))
    D = y1 - y0
    Rr, yc = D / 2, (y0 + y1) / 2
    ps = []
    zs = v.a('z_circulos')
    fondo_blanco = None
    if v.cabina:
        n = v.a('n_circulos', 2)
        z0 = v.a('z_motivo', None)
        if z0 is None:
            # el disco delantero acoge la puerta de cabina y roza el frontal blanco
            pc = v.puerta_cabina()
            z0 = (pc['z0'] - .55) if pc and pc['z1'] < v.zc + 1.2 else v.zc * .72
            z0 = max(.9, z0)
        while n > 1 and z0 + (n + .5) * D > v.L - 1.5:
            n -= 1
        zs = zs or [z0 + Rr + i * D for i in range(n)]
        a, b = -1, zs[-1] + D
        ps = [circulo(z, yc, Rr) for z in zs]
        ps.append(une(circulo(b, yc, Rr), rect(b, y0, v.L + 1, y1)))
        fondo_blanco = rect(a, 0, b, 9)
    else:
        n = v.a('n_circulos', 3 if len(v.pasaje) >= 4 else 2)
        libres = v.tramos_sin_puertas(0, v.L, .0)
        a, b = max(libres, key=lambda t: t[1] - t[0]) if libres else (0, v.L)
        while n > 1 and n * D > (b - a) + D * .7:
            n -= 1
        # la cadena arranca junto a la puerta delantera, no centrada
        c = v.a('z_centro', min((a + b) / 2, a + .95 + n * D / 2))
        zs = zs or [c + (i - (n - 1) / 2) * D for i in range(n)]
        ps = [circulo(z, yc, Rr) for z in zs]
        ps.append(une(circulo(zs[0] - D, yc, Rr), rect(-1, y0, zs[0] - D, y1)))
        ps.append(une(circulo(zs[-1] + D, yc, Rr), rect(zs[-1] + D, y0, v.L + 1, y1)))
        fondo_blanco = rect(zs[0] - D, y0, zs[-1] + D, y1)
    L.dibuja(fondo_blanco, bl)
    L.dibuja(une(*ps), rojo)
    v._discos = (zs, D)
    techo = C['techo_claro'] if v.a('techo_claro') else C['techo']
    if v.cabina:
        # el carenado del techo es blanco sobre la cabina y los dos discos
        zb = v.a('z_techo_blanco', zs[-1] + Rr)
        L.dibuja(resta(rect(zb, y1, v.L + 1, 9), rect(0, 0, 0, 0)), techo)
        L.dibuja(rect(-1, y1, zb, 9), bl)
        L.dibuja(rect(v.a('z_faldon', 1.2), 0, v.L + 1, y0), C['faldon'])
        _arco_frontal(L, v, C)
    else:
        L.dibuja(rect(-1, y1, v.L + 1, 9), techo)
        L.dibuja(rect(-1, 0, v.L + 1, y0), C['faldon'])
    bandas_ventana(L, v, '#26272A', margen=.03, radio=.08)
    puertas(L, v, C['puerta'], C['marco_puerta'], .02, .08, solo=lambda p: not (v.cabina and p['z1'] < v.zc + 1.3))


def _pictos_puerta(L, v, C):
    """Marca roja en lo alto de cada hoja y bicicleta en la puerta de su espacio."""
    ps = [p for p in v.de_lado(v.puertas, L.lado) if not (v.cabina and p['z1'] < v.zc + 1.3)]
    chapa, L.chapa = L.chapa, None                         # van en la hoja a propósito
    for p in ps:
        n = 2 if p['ancho'] > 1.12 else 1
        for i in range(n):
            L.rotulo(R.emblema_cercanias(), p['z'] + (i - (n - 1) / 2) * p['ancho'] / n, p['y1'] - .12, .12, C['caja'])
    b = v.a('bici', len(ps) // 2 if v.cabina and len(ps) >= 2 else None)
    if b is not None and b is not False and b < len(ps):
        p = ps[b]
        h = p['ancho'] / (2 if p['ancho'] > 1.12 else 1)
        d = -1 if L.izq else 1                             # la hoja de la izquierda, según se mira
        L.rotulo({'p': P.bici(), 'ref': 100.0, 'caja': (-50, -50, 50, 50)},
                 p['z'] + d * (p['ancho'] - h) / 2, p['y0'] + .42, h * 1.05, C['caja'])
    L.chapa = chapa


def _arco_frontal(L, v, C):
    """Arco rojo que enmarca el parabrisas por los lados y muere en los faros."""
    if v.a('arco', True) is False or v.silueta(.9) > v.yt - .35:      # en testeros planos va en FRENTE
        return
    z0, z1 = v.a('z_arco', (v.zc * .10, v.zc * .80))
    n = 24
    zz = [z0 + (z1 - z0) * i / n for i in range(n + 1)]
    ar = [(z, v.silueta(z) + .6) for z in zz]
    ab = [(z, v.silueta(z) - .02 - .17 * math.sin(math.pi * min(1, .12 + .88 * i / n)) ** .8) for i, z in enumerate(zz)]
    p = tray(('M',) + ar[0], *[('L',) + q for q in ar[1:]], *[('L',) + q for q in reversed(ab)], ('Z',))
    L.dibuja(p, C['caja'])


def cercanias_rotular(L, v, C):
    t = C['texto']
    zs, D = v._discos
    _pictos_puerta(L, v, C)
    dobles = len({round(w['y0'], 1) for w in v.pasaje}) > 1 and max(w['y0'] for w in v.pasaje) - min(
        w['y1'] for w in v.pasaje) > .3
    if dobles:
        lo = max(w['y1'] for w in v.pasaje if w['y1'] < v.alto * .55)
        hi = min(w['y0'] for w in v.pasaje if w['y0'] > v.alto * .5)
        y = (lo + hi) / 2 + .12
    else:
        y = v.a('y_rotulo', min(v.yv1 + .30, v.yt - .22))
    if v.cabina:
        pc = v.puerta_cabina()
        L.rotulo(R.emblema_cercanias(), v.a('z_marca', max(.75, v.zc * .70)), v.a('y_marca', v.yf + 1.0), .50, C['caja'])
        zz = (pc['z1'] + .75) if pc and pc['z1'] < v.zc + 1.2 else zs[0]
        L.rotulo(R.emblema(), zz, (v.yf + v.yt) / 2 + .22, .56, t)
    def libre(z, w, hasta):
        while not _hueco(v, z, w) and z < hasta:
            z += .25
        return z
    if dobles:
        # entre los dos pisos: «ten fe», «cercanías», marca y galleta, de cola a morro
        cola = max(w['z1'] for w in v.pasaje if w['y0'] > hi - .05) - .5
        fila = [(R.emblema(), zs[0] + .1, .32), (R.emblema_cercanias(), zs[min(1, len(zs) - 1)], .32),
                (R.cercanias(), zs[-1] + .1, .15), (R.ten_fe(), max(cola, zs[-1] + 1.6), .16)]
        for r, z, h in fila[0 if len(zs) > 1 else 1:]:
            L.rotulo(r, z, y, h, t)
        num = v.numero or v.serie
        if num:
            z = min(w['z0'] + w['z1'] for w in v.pasaje) / 2
            L.rotulo(R.texto(str(num), 'figtree-500-normal'), z, v.yt - .55, .10, t)
        return
    cola = v.L - 1.05
    while not _hueco(v, cola, .8) and cola > v.L * .5:
        cola -= .25
    L.rotulo(R.ten_fe(), cola, y, .16, t)
    L.rotulo(R.cercanias(), libre(zs[len(zs) // 2] if not v.cabina else v.L * .62, 1.2, v.L * .9), y, .135, t)
    if v.cabina:
        L.rotulo(R.emblema_cercanias(), libre(v.L * .43, .5, v.L * .9), y, .30, t)
        num = v.numero or v.serie
        if num:
            L.rotulo(R.texto(str(num), 'figtree-500-normal'), zs[0], v.yt - .60, .10, t)
    elif len(zs) > 1:
        L.rotulo(R.emblema_cercanias(), libre(zs[0], .5, v.L * .9), y, .30, t)


def mercancias_fondo(L,v,C):
    """Propuesta de ten fe Mercancías para TRAXX y Prima en la simulación."""
    if not v.cabina:
        L.llena('#494E58')
        return
    L.llena(C['caja'])
    a,b=v.a('panel',(3.556,v.L-3.556))
    y=v.a('y_panel1',3.626)
    L.caja(a,b,.30,y,C['panel'])
    L.caja(a-.042,b+.042,y+.122,5,C['techo'])
    L.caja(0,v.L,.30,1.251,C['panel'])
    for z in (lambda x:x,lambda x:v.L-x):
        L.dibuja(tray(('M',z(.511),1.179),('C',z(.991),1.292,z(1.038),2.27,z(1.638),3.319),
             ('C',z(1.871),3.752,z(2.145),3.984,z(2.635),4.294),('L',z(2.792),4.294),
             ('C',z(2.114),3.837,z(1.846),3.266,z(1.776),2.817),
             ('C',z(1.618),1.834,z(2.614),1.362,z(a+.013),1.362),
             ('L',z(a+.013),.96),('L',z(.514),.96),('Z',)),C['panel'])


def mercancias_rotular(L,v,C):
    if not v.cabina:
        return
    z=v.L*.5
    iz=1 if L.izq else -1
    L.rotulo(R.emblema(),z-iz*1.731,2.733,.794,C['texto_panel'])
    L.rotulo(R.ten_fe(),z+iz*.267,2.733,.562,C['texto_panel'])
    L.rotulo(R.texto('Mercancías','figtree-500-normal',0),z+iz*.473,2.111,.279,C['texto_panel'])
    if v.a('prima'):
        L.rotulo(R.texto(v.a('placa'),'barlow-condensed-500-normal'),z,1.44,.15,C['texto_panel'])


FAMILIAS = {
    'mercancias': (mercancias_fondo,mercancias_rotular),
    'ave': (ave_fondo, ave_rotular),
    'avlo': (avlo_fondo, avlo_rotular),
    'avant': (avant_fondo, avant_rotular),
    'intercity': (intercity_fondo, intercity_rotular),
    'regional': (regional_fondo, regional_rotular),
    'cercanias': (cercanias_fondo, cercanias_rotular),
}


# --- testeros ----------------------------------------------------------------------

def frente_fondo(F, v, familia, C):
    """Arcos rojos a los lados de la luna en los testeros verticales de Cercanías."""
    if familia=='mercancias':
        F.dibuja(rect(-2.,.28,2.,4.307),C['caja'])
        if not v.a('prima'):
            F.dibuja(rect(-1.38,2.319,1.38,3.892),C['mascara'])
        F.dibuja(rect(-2.,.28,2.,1.279),'#38363B')
        return
    if familia != 'cercanias' or v.a('arco', True) is False or v.silueta(.9) <= v.yt - .35:
        return
    s = v.W / 2 / 1.47
    y0, y1 = v.a('y_luna0', v.yf + 1.05), v.yt + .5
    for d in (-1, 1):
        F.dibuja(tray(('M', d * 1.02 * s, y1), ('C', d * 1.16 * s, y1 - .6, d * 1.18 * s, y0 + .5, d * 1.04 * s, y0 - .12),
                      ('C', d * 1.34 * s, y0 + .3, d * 1.38 * s, y1 - .6, d * 1.24 * s, y1), ('Z',)), C['caja'])


def frente_rotular(F, v, familia, C):
    """Lo que se lee de cara. F es un lienzo (x, y). La galleta va sola, sin nombre."""
    if v.a('frente', True) is False:
        return
    if familia=='mercancias' and v.a('prima'):
        F.rotulo(R.emblema(),0,1.847,.361,C['panel'])
        F.rotulo(R.texto(v.a('placa'),'barlow-condensed-500-normal'),.739,1.371,.124,'#26282B')
    elif familia=='mercancias':
        F.rotulo(R.emblema(),0,1.974,.381,C['panel'])
        F.rotulo(R.texto(v.a('placa','253 053-3'),'barlow-condensed-500-normal'),0,1.48,.154,'#26282B')
    elif familia == 'cercanias':
        F.rotulo(R.rotulo_frontal(), 0, v.a('y_frente', v.yf + .75), .40, C['caja'])
    elif not v.capo_en_techo:
        F.rotulo(R.emblema(), 0, v.a('y_frente', v.yf + .55), v.a('d_frente', .44), C['texto'])


def capo(v, familia, C):
    """Rótulo sobre el capó inclinado: la galleta; en Intercity, el nombre."""
    if familia in ('cercanias','mercancias'):
        return []
    if familia == 'intercity':
        return [(R.ten_fe(), v.a('z_capo'), v.a('alto_capo', .24), C['texto'])]
    return [(R.emblema(), v.a('z_capo'), v.a('alto_capo', .46), C['texto'])]
