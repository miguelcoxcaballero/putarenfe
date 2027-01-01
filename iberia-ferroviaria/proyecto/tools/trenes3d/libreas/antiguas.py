"""Libreas anteriores a 2027 y libreas de otros operadores.

La casa común de la época («blanca y morada», 2005–2026): caja blanca cálida,
techo y antifaz gris azulado, franjas finas en el bajo y «ten fe» en morado con
el nombre del producto en gris. Sin emblema. Cada producto cambia las franjas.
Medidas y fotografías de apoyo, en ESTUDIO.md.
"""
import math

import rotulos as R
from nuevas import bandas_ventana, mascara, puertas, _hueco
from trazos import arco, circulo, corta, mezcla, ovalo, rect, resta, tray, une


# --- franjas ----------------------------------------------------------------

def perfil(v, y, y_morro=None, z_codo=None, largo=None, forma='suave'):
    """Altura de una franja a lo largo del vehículo.

    Va recta a la altura y; al llegar a la cabina baja (o sube) hasta y_morro:
    'suave' en ese, 'codo' en recta oblicua. Devuelve f(z).
    """
    if not v.cabina or y_morro is None:
        return lambda z: y
    zc = v.zc if z_codo is None else z_codo
    la = largo or zc * .8

    def f(z):
        t = min(1, max(0, (zc - z) / la))
        if forma == 'suave':
            t = t * t * (3 - 2 * t)
        return y + (y_morro - y) * t
    return f


def franja(L, v, f, grosor, col, z0=None, z1=None, huecos=(), grosor_morro=None, bisel=0.0, alfa=1.0):
    """Franja de grosor constante (o que adelgaza hacia el morro) sobre f(z).

    huecos: tramos (a, b) sin pintar. bisel: retranqueo del canto de arriba en z0.
    """
    z0 = -.6 if z0 is None else z0
    z1 = v.L + .6 if z1 is None else z1
    tr, a = [], z0
    for p, q in sorted(huecos):
        if q <= a or p >= z1:
            continue
        if p > a:
            tr.append((a, p))
        a = max(a, q)
    if a < z1:
        tr.append((a, z1))
    gm = grosor if grosor_morro is None or not v.cabina else grosor_morro
    la = max(.1, v.zc)
    for a, b in tr:
        n = max(2, int((b - a) / .08)) if a < v.zc + .5 else 2
        zz = [a + (b - a) * i / n for i in range(n + 1)]
        if a < v.zc < b:
            zz = sorted(zz + [v.zc])
        ar, ab = [], []
        for z in zz:
            g = grosor if z >= la else gm + (grosor - gm) * max(0, z) / la
            y = f(z)
            ar.append((z + (bisel if a == z0 and z == zz[0] else 0), y + g / 2))
            ab.append((z, y - g / 2))
        p = tray(('M',) + ar[0], *[('L',) + q for q in ar[1:]], *[('L',) + q for q in reversed(ab)], ('Z',))
        L.dibuja(p, col, alfa)


def _de_puertas(v, L, aire=.03):
    return [(p['z0'] - aire, p['z1'] + aire) for p in v.de_lado(v.puertas, L.lado)]


def _fondo_blanco(L, v, C):
    L.llena(C['caja'])
    L.dibuja(rect(-1, v.yt, v.L + 1, 9), v.a('color_techo') or C['techo'])
    yb = v.a('y_bajos', v.yf - .22)
    L.dibuja(rect(-1 if not v.cabina else v.a('z_faldon', v.zc * .5), 0, v.L + 1, yb), C['faldon'])


def _tenfe(L, v, C, z, y, alto, sub=None, col2=None, alto2=None, ancla='centro'):
    """«ten fe» con el nombre del producto debajo, alineado a la derecha."""
    r = R.ten_fe()
    w = L.rotulo(r, z, y, alto, C['texto'], ancla)
    if sub:
        k = alto / r['ref']
        a2 = alto2 or alto * .52
        s = R.producto(sub, 'antigua')
        w2 = (s['caja'][2] - s['caja'][0]) * a2 / s['ref']
        zz = z
        # la derecha de lo que se lee: hacia la cola en el lado izquierdo
        d = (w - w2) / 2 * (1 if L.izq else -1)
        if ancla == 'centro':
            zz = z + d
        L.rotulo(s, zz, y - alto * 1.02 - a2 * .25, a2, col2 or C['texto2'])
    return w


def _sitio(v, z, w, paso=.2, hasta=None, y=None):
    """Primer z ≥ z donde cabe un rótulo de ancho w sin pisar puertas ni ventanas
    (con `y`, solo puertas: el rótulo va por debajo de las lunas)."""
    hasta = hasta or v.L - w / 2
    q = z
    while q < hasta:
        if (_hueco(v, q, w) if y is None else all(q + w / 2 < p['z0'] or q - w / 2 > p['z1'] for p in v.puertas)):
            return q
        q += paso
    return z


# --- AVE --------------------------------------------------------------------

def ave_fondo(L, v, C):
    """Franja morada baja con un filete gris encima; antifaz gris azulado."""
    if v.a('variante') == 's106':
        _ave_s106(L, v, C)
        return
    _fondo_blanco(L, v, C)
    if v.cabina:
        mascara(L, v, C['mascara'], 'casco')
    y = v.a('y_franja', v.yf + .20)
    g = v.a('grosor_franja', .23)
    ym = v.a('y_franja_morro', max(.85, y - .20))
    f = perfil(v, y, ym)
    if v.a('epoca') == 1992:
        # S-100 de origen: franja azul y bajos grises
        L.dibuja(rect(-1, 0, v.L + 1, y), '#33373B')
        franja(L, v, f, g * 1.25, '#1F3F9A', grosor_morro=g)
    else:
        franja(L, v, f, g, C['franja'], grosor_morro=g * .62)
        dy = g / 2 + .10
        franja(L, v, perfil(v, y + dy, ym + dy * .72), .05, C['filete'], grosor_morro=.035)
    bandas_ventana(L, v)
    for p in v.de_lado(v.puertas, L.lado):
        L.traza(rect(p['z0'], p['y0'], p['z1'], p['y1'], .10), C['marco_puerta'], .022, .75)


def _ave_s106(L, v, C):
    """S-106 de AVE: blanco liso, antifaz negro hasta el capó, labio gris oscuro y una
    franja morada en el canto de abajo, entre bogies."""
    _fondo_blanco(L, v, C)
    osc = '#3A3D42'
    v.aj.setdefault('y_uic', v.yf + .10)
    y = v.a('y_franja', v.yf - .10)
    L.dibuja(rect(-1, 0, v.L + 1, y - .07), osc)
    L.dibuja(rect(v.zc * .95 if v.cabina else -1, y - .07, v.L + 1, y + .07), C['franja'])
    if v.cabina:
        L.dibuja(rect(-1, 0, v.zc * .72, v.a('y_labio', max(.62, v.yf - .18))), osc)
        L.dibuja(rect(v.zc * .72, 0, v.zc * .95, y + .07), C['caja'])
        _antifaz_avlo(L, v, C, '#17191D', '#5B6067')
    bandas_ventana(L, v)
    for p in v.de_lado(v.puertas, L.lado):
        L.traza(rect(p['z0'], p['y0'], p['z1'], p['y1'], .10), C['marco_puerta'], .022, .75)


def ave_rotular(L, v, C):
    sub = v.a('producto', 'AVE')
    if v.motriz:
        pc = v.puerta_cabina()
        z = v.a('z_rotulo', (pc['z1'] if pc else v.zc) + 1.75)
        s106 = v.a('variante') in ('s106', 'locomotora')
        _tenfe(L, v, C, z, v.a('y_rotulo', (v.yf + v.yt) / 2 + .42), v.a('alto_rotulo', .42), None if s106 else sub)
        n = v.numero or v.unidad
        if v.a('variante') == 's106' and n:
            zz, yy = v.zc * .62, v.yf + .62
            L.dibuja(circulo(zz, yy, .125), '#26304F')
            L.rotulo(R.texto(str(n)[-2:].zfill(2), 'figtree-500-normal'), zz, yy, .115, '#FFFFFF')
        return
    al = v.a('alto_rotulo', .155)
    y = v.a('y_rotulo', v.yv1 - .10)
    es = [v.a('z_rotulo')] if v.a('z_rotulo') else _extremos(v)
    if not es:                                          # sin sitio junto a las lunas: debajo
        es, y = [_sitio(v, (v.zc if v.cabina else 0) + 1.6, .9, y=.3)], v.a('y_rotulo', (v.yv0 + v.yf + .42) / 2 + .08)
    for e in es:
        _tenfe(L, v, C, e, y, al, sub)


def _extremos(v, w=.95):
    """Sitios a los dos lados de la banda de ventanas."""
    if not v.pasaje:
        return [v.L / 2]
    vs = [w for w in v.ventanas if w['z1'] > v.zc]
    a, b = min(w['z0'] for w in vs), max(w['z1'] for w in vs)
    r = []
    for z in (a - .20 - w / 2, b + .20 + w / 2):
        if (v.zc if v.cabina else 0) + w / 2 < z < v.L - w / 2 and _hueco(v, z, w):
            r.append(z)
    return r


# --- Alvia, Euromed, Intercity ----------------------------------------------------

def alvia_fondo(L, v, C):
    """Dos líneas moradas paralelas, la de abajo más gruesa, cortadas en bisel tras el morro."""
    if v.a('variante') == 'locomotora':
        _loco_fondo(L, v, C)
        return
    _fondo_blanco(L, v, C)
    if v.cabina and (not v.a('trampilla') or v.a('mascara')):
        mascara(L, v, C['techo'] if v.a('trampilla') else C['mascara'], 'casco')
    if v.cabina and v.a('cabina_blanca'):               # capota blanca hasta el techo (334)
        L.dibuja(rect(-1, v.yf, v.a('cabina_blanca'), 9), C['caja'])
    y = v.a('y_franja', v.yf + .12)
    g = v.a('grosor_franja', .15)
    z0 = v.a('z_franja', .30 if v.a('trampilla') else max(.9, v.zc * .34)) if v.cabina else None
    ym = v.a('y_franja_morro', y - .10) if v.cabina else None
    recto = v.a('trampilla') or not v.cabina or v.a('cabina_blanca')
    franja(L, v, perfil(v, y, ym), g, C['franja'], z0=z0, bisel=0 if recto else .24)
    franja(L, v, perfil(v, y + g / 2 + .125, None if ym is None else ym + g / 2 + .115), .075, C['filete'],
           z0=None if z0 is None else z0 + (0 if recto else .32), bisel=0 if recto else .12)
    b = v.a('banda_larga') if v.cabina else None
    if b:                                               # cristalera corrida desde la cabina
        L.caja(*b, '#0B0D11', r=.03)
    bandas_ventana(L, v)
    for p in v.de_lado(v.puertas, L.lado):
        L.traza(rect(p['z0'], p['y0'], p['z1'], p['y1'], .10), C['marco_puerta'], .022, .75)


def _loco_fondo(L, v, C):
    """252 y 334: media cabina gris que sube en curva hasta el techo y dos líneas moradas seguidas.

    `doble: False` si solo tiene cabina delante (334).
    """
    L.llena(C['caja'])
    gris = v.a('color_techo') or C['mascara']
    v.color_techo = gris
    y0 = v.a('y_cintura', v.yf + 1.02)
    pc = v.puerta_cabina()
    a = v.a('z_curva', (pc['z1'] if pc else v.zc) - .25)
    fin = [(0, 1)] + ([(v.L, -1)] if v.a('doble', True) else [])
    L.dibuja(rect(-1, v.yt - .10, v.L + 1, 9), gris)
    for o, s in fin:
        L.dibuja(tray(('M', o - s, 9), ('L', o - s, y0), ('L', o + s * a, y0 + .10), ('C', o + s * (a + .9), y0 + .16, o + s * (a + 1.3), v.yt - .10, o + s * (a + 2.6), v.yt - .10),
                      ('L', o + s * (a + 2.6), 9), ('Z',)), gris)
    L.dibuja(rect(-1, 0, v.L + 1, v.a('y_bajos', v.yf - .22)), C['faldon'])
    y, g = v.a('y_franja', v.yf - .02), v.a('grosor_franja', .15)
    L.dibuja(rect(-1, y - g / 2, v.L + 1, y + g / 2), C['franja'])
    L.dibuja(rect(-1, y + g / 2 + .08, v.L + 1, y + g / 2 + .15), C['franja'])
    v.aj.setdefault('z_rotulo', a + 2.7)
    v.aj.setdefault('y_rotulo', (y0 + v.yt) / 2 - .02)
    v.aj.setdefault('y_uic', v.yf - .34)
    for p in v.de_lado(v.puertas, L.lado):
        L.traza(rect(p['z0'], p['y0'], p['z1'], p['y1'], .06), C['marco_puerta'], .022, .75)


def _rotulo_producto(nombre):
    def f(L, v, C):
        v.aj.setdefault('producto', nombre)
        ave_rotular(L, v, C)
    return f


# --- Avant --------------------------------------------------------------------

def avant_fondo(L, v, C):
    """Casquete gris oscuro, banda morada en la cornisa y, abajo, naranja sobre morado."""
    _fondo_blanco(L, v, C)
    y = v.a('y_franja', v.yf + .13)
    g = v.a('grosor_franja', .12)
    ym = v.a('y_franja_morro', max(.80, y - .16))
    # la banda de cornisa nace en el casquete y va hasta la cola
    gc = v.a('grosor_cornisa', .20)
    z0 = v.zc * .55 if v.cabina else None
    franja(L, v, lambda z: v.yt - gc / 2, gc, C['franja'], z0=z0)
    if v.cabina and not v.a('trampilla'):
        mascara(L, v, C['mascara'], 'casco')
    franja(L, v, perfil(v, y, ym), g, C['franja'], grosor_morro=g * .7)
    a = v.a('arco_morro') if v.cabina else None
    if a:
        L.traza(tray(*[('M' if i == 0 else 'L',) + tuple(q) for i, q in enumerate(a)]), C['franja'], .085)
    dy = g / 2 + .085
    franja(L, v, perfil(v, y + dy, ym + dy * .8), .075, C['filete'], grosor_morro=.055)
    bandas_ventana(L, v)
    for p in v.de_lado(v.puertas, L.lado):
        L.traza(rect(p['z0'], p['y0'], p['z1'], p['y1'], .10), C['marco_puerta'], .022, .75)


# --- Avlo ---------------------------------------------------------------------

def _entre(a, b, n=40):
    """Banda entre dos curvas de Bézier cúbicas ((z, y) × 4 cada una)."""
    pt = lambda c, t: tuple(sum(q * w for q, w in zip([p[i] for p in c], (
        (1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3))) for i in (0, 1))
    A = [pt(a, i / n) for i in range(n + 1)]
    B = [pt(b, i / n) for i in range(n + 1)]
    return tray(('M',) + A[0], *[('L',) + q for q in A[1:]], *[('L',) + q for q in reversed(B)], ('Z',))


def avlo_fondo(L, v, C):
    """Magenta con cintas que caen del techo tras la cabina y puertas naranjas."""
    L.llena(C['caja'])
    v.color_techo = C['techo'] if not v.motriz else C['techo_motriz']
    yt, y0 = v.yt, .30
    L.dibuja(rect(-1, yt, v.L + 1, 9), v.color_techo)
    if v.cabina:
        zc = v.zc
        k = zc / 6.0
        X = lambda *q: [(z * k, y) for z, y in q]
        # la proa es más oscura, con el corte en diagonal
        L.dibuja(tray(('M', -1, 0), ('L', -1, 9), ('L', 1.6 * k, 9), ('L', 2.4 * k, 2.75), ('L', 5.0 * k, y0), ('L', 5.0 * k, 0),
                      ('Z',)), C['proa'])
        # turquesa ancha, blanca fina, naranja que se tiende y otra blanca
        L.dibuja(_entre(X((2.5, 3.9), (3.3, 3.0), (4.6, 1.9), (5.5, y0)), X((3.3, 3.9), (4.3, 2.9), (5.5, 1.9), (6.35, y0))),
                 C['turquesa'])
        L.dibuja(_entre(X((4.0, 3.9), (4.9, 2.7), (6.0, 1.7), (7.1, y0)), X((4.12, 3.9), (5.1, 2.7), (6.25, 1.7), (7.4, y0))),
                 '#F4F1F6')
        z1 = min(v.L - .6, zc + 6.6)
        L.dibuja(_entre([(3.9 * k, 4.2), (5.4 * k, 3.6), (6.3 * k, 1.05), (z1, 1.12)],
                        [(4.75 * k, 4.2), (6.6 * k, 3.4), (7.0 * k, 1.42), (z1, 1.12)]),
                 L.degradado(4 * k, zc + 2, 1.1, 3.6, [C['amarillo'], C['naranja']]) if hasattr(L, 'degradado') else C['naranja'])
        L.dibuja(_entre([(5.9 * k, 2.1), (6.7 * k, 1.2), (7.6 * k, .74), (z1 - 1.2, .80)],
                        [(5.9 * k, 2.1), (6.9 * k, 1.2), (7.8 * k, .90), (z1 - 1.2, .80)]), '#F4F1F6')
        _antifaz_avlo(L, v, C)
    else:
        # cintas finas que serpentean entre las ventanas
        LL, yv0, yv1 = v.L, v.yv0, v.yv1
        s = -1 if v.orden % 2 else 1
        Z = (lambda q: q * LL) if s > 0 else (lambda q: (1 - q) * LL)
        for col, a, b, c, g in ((C['naranja'], .55, .10, -.35, .075), ('#F4F1F6', .42, -.12, -.55, .055),
                                (C['turquesa'], .20, -.30, -.62, .05)):
            top = [(Z(-.02), yv1 + a), (Z(.30), yv1 + a * .9), (Z(.55), yv1 + b), (Z(1.02), yv0 + c)]
            bot = [(Z(-.02), yv1 + a), (Z(.30), yv1 + a * .9 - g * 1.6), (Z(.55), yv1 + b - g * 2.2), (Z(1.02), yv0 + c)]
            L.dibuja(_entre(top, bot), col)
        L.dibuja(_entre([(Z(.05), .62), (Z(.35), 1.55), (Z(.6), 1.75), (Z(.95), .95)],
                        [(Z(.05), .62), (Z(.35), 1.20), (Z(.6), 1.35), (Z(.95), .95)]), C['violeta'], .75)
    bandas_ventana(L, v)
    L.dibuja(rect(-1, 0, v.L + 1, .62), C['faldon'], .0)
    puertas(L, v, C['puerta'], '#17181C', .055, .09, solo=lambda p: not (v.cabina and p['z1'] < v.zc + 1.3))
    if v.cabina:
        for p in v.de_lado(v.puertas, L.lado):
            if p['z1'] < v.zc + 1.3:
                L.traza(rect(p['z0'], p['y0'], p['z1'], p['y1'], .05), '#3C1048', .018, .6)


def _antifaz_avlo(L, v, C, col0=None, canto='#B9BBC2'):
    """Antifaz negro del parabrisas al morro, con el canto gris."""
    pb = v.v.get('parabrisas') or dict(z0=v.zc * .28, z1=v.zc * .62)
    za, zb = pb['z0'], pb['z1']
    for d, col in ((.16, canto), (0, col0 or C['mascara'])):
        a = max(.05, za * .38 - d)
        L.dibuja(tray(('M', a, 9), ('L', a, v.silueta(a) - .02 - d * .2),
                      ('C', a + .5, v.silueta(a) - .05 - d, za, v.silueta(za) - .52 - d, (za + zb) / 2, v.silueta((za + zb) / 2) - .52 - d),
                      ('C', zb + .1, v.silueta(zb) - .5 - d, zb + .5 + d, v.yt - .15 - d, zb + 1.0 + d, v.yt), ('L', zb + 1.0 + d, 9), ('Z',)), col)


def avlo_rotular(L, v, C):
    if v.motriz:
        z = v.a('z_rotulo', min(v.L - 2.6, v.zc + 4.6))
        y = v.a('y_rotulo', 2.45)
        w = L.rotulo(R.avlo_antiguo(), z, y, .62, C['turquesa'])
        L.rotulo(R.sonrisa(), z + (.27 * w if L.izq else -.27 * w), y - .60, .11, '#FFFFFF')
        L.rotulo(R.ten_fe(), z - (w * .32 if L.izq else -w * .32), y + .72, .19, '#FFFFFF')
        n = v.numero or v.unidad
        if n:
            zz, yy = v.zc * .55, v.yf + .45
            L.dibuja(circulo(zz, yy, .15), '#FFFFFF')
            L.rotulo(R.texto(str(n)[-3:].zfill(2), 'figtree-500-normal'), zz, yy, .14, C['proa'])
        return
    for z in (_extremos(v, 1.0) or [_sitio(v, .8, 1.0)])[:1]:
        L.rotulo(R.avlo_antiguo(), z, v.yv1 - .16, .16, C['turquesa'])
        L.rotulo(R.ten_fe(), z, v.yv1 + .10, .09, '#FFFFFF')


# --- Media Distancia / Regional -------------------------------------------------------

def md_fondo(L, v, C):
    """Línea naranja y, debajo, línea morada más gruesa. Se interrumpen en las puertas."""
    _fondo_blanco(L, v, C)
    y = v.a('y_franja', v.yf + .06)
    g = v.a('grosor_franja', .19)
    zk = v.a('z_codo', v.zc * .95)
    ba = v.a('caida', .34)
    f = perfil(v, y, y - ba, zk, 1.05, 'codo')
    fo = perfil(v, y + g / 2 + .155, y - ba + g / 2 + .155, zk, 1.05, 'codo')
    h = _de_puertas(v, L) if v.a('cortar', True) else ()
    franja(L, v, f, g, C['filete'], huecos=h)
    franja(L, v, fo, .11, C['franja'], huecos=h)
    bandas_ventana(L, v, '#15171A')
    for p in v.de_lado(v.puertas, L.lado):
        c = C['puerta'] if not p.get('color') else p['color']
        L.caja(p['z0'], p['z1'], p['y0'], p['y1'], c, r=.05)
        L.traza(rect(p['z0'], p['y0'], p['z1'], p['y1'], .05), C['marco_puerta'], .020, .8)
        L.caja(p['z0'] + .03, p['z1'] - .03, p['y0'] + .02, p['y0'] + .085, '#E9B21E')


def md_rotular(L, v, C):
    sub = v.a('producto', 'Media Distancia')
    al = v.a('alto_rotulo', .175)
    z = v.a('z_rotulo', (v.pasaje[0]['z0'] if v.pasaje else v.zc) + .62)
    if not v.cabina:
        z = (v.pasaje[-1]['z1'] if v.pasaje else v.L) - .62
    alta = v.a('y_franja', v.yf + .06) + v.a('grosor_franja', .19) / 2 + .21
    y = v.a('y_rotulo', min(v.yv0 - .20, (alta + v.yv0) / 2 + .10))
    w = L.rotulo(R.ten_fe(), z, y, al, C['texto'])
    d = w * .35 if L.izq else -w * .35
    L.rotulo(R.producto(sub, 'antigua'), z + d, y - .20, al * .46, '#A9AAAA')


def md_frente(F, v, C):
    """Antifaz gris del techo a los faros; franjas que cruzan la trampilla del enganche."""
    if v.a('mascara') is False:
        return
    s = v.W / 2 / 1.47 * v.a('ancho_antifaz', 1)
    y0, y1 = v.a('y_antifaz', v.yf + .62), v.yt + .4
    p = tray(('M', -.62 * s, y1), ('C', -.80 * s, y1 - .9, -.98 * s, y0 + .9, -1.0 * s, y0 + .22),
             ('C', -1.0 * s, y0 + .04, -.92 * s, y0, -.78 * s, y0), ('L', .78 * s, y0),
             ('C', .92 * s, y0, 1.0 * s, y0 + .04, 1.0 * s, y0 + .22), ('C', .98 * s, y0 + .9, .80 * s, y1 - .9, .62 * s, y1),
             ('Z',))
    F.dibuja(p, C['mascara'])


# --- Cercanías ----------------------------------------------------------------------------

def cercanias_fondo(L, v, C):
    """Línea roja fina y línea morada gruesa en el bajo, otra roja en la cornisa.

    En la cabina las del bajo se quiebran y caen en un paño rojo oblicuo con la
    marca; el frontal es un anillo rojo alrededor del parabrisas.
    """
    _fondo_blanco(L, v, C)
    y = v.a('y_franja', v.yf + .13)
    g = v.a('grosor_franja', .19)
    yr = y + g / 2 + .135
    gr = .095
    if not v.cabina:
        franja(L, v, lambda z: y, g, C['filete'])
        franja(L, v, lambda z: yr, gr, C['franja'])
        franja(L, v, lambda z: v.yt - .11, .075, C['franja'])
    else:
        pc = v.puerta_cabina()
        zq = v.a('z_codo', (pc['z1'] + .05) if pc and pc['z1'] < v.zc + 1.2 else v.zc + .1)
        yb = v.a('y_bajos', v.yf - .22)
        inc = v.a('inclinacion', .62)                    # avance por metro de caída
        an = v.a('ancho_pano', .58)
        # morada: sigue recta y dobla pegada al paño
        dz = lambda yy: (yr + gr / 2 - yy) * inc
        zp = lambda yy: zq - dz(yy)                         # borde trasero del paño rojo
        w = g * 1.12
        L.dibuja(tray(('M', v.L + 1, y + g / 2), ('L', zp(y + g / 2) + .10 + w * .45, y + g / 2),
                      ('L', zp(yb) + .09, yb), ('L', zp(yb) + .09 + w, yb),
                      ('L', zp(y - g / 2) + .10 + w, y - g / 2), ('L', v.L + 1, y - g / 2), ('Z',)), C['filete'])
        L.dibuja(tray(('M', v.L + 1, yr + gr / 2), ('L', zq - an, yr + gr / 2), ('L', zq - an - dz(yb), yb),
                      ('L', zp(yb), yb), ('L', zp(yr - gr / 2), yr - gr / 2), ('L', v.L + 1, yr - gr / 2), ('Z',)), C['franja'])
        v._pano = (zq - an / 2 - dz(yr - .36), yr - .36)
        if es_plano(v):
            _testero_plano(L, v, C, zq)
        else:
            _anillo(L, v, C)
        # línea de cornisa: baja detrás del anillo, a su paso
        yt = v.yt - .11
        za, zb = v._anillo
        if es_plano(v):
            L.dibuja(rect(zb + .08, yt - .038, v.L + 1, yt + .038), C['franja'])
        else:
            L.dibuja(tray(('M', v.L + 1, yt + .038), ('L', zb + .16, yt + .038), ('C', zb - .05, yt - .30, za + .75, 2.75, za + .30, v.yv0 - .12),
                          ('L', za + .37, v.yv0 - .12), ('C', za + .84, 2.72, zb + .06, yt - .32, zb + .22, yt - .038), ('L', v.L + 1, yt - .038),
                          ('Z',)), C['franja'])
    bandas_ventana(L, v, '#2A2C2F')
    for p in v.de_lado(v.puertas, L.lado):
        if v.cabina and p['z1'] < v.zc + 1.2:
            L.traza(rect(p['z0'], p['y0'], p['z1'], p['y1'], .05), C['marco_gris'], .018, .8)
            continue
        c = p.get('color') or v.a('color_puerta') or C['puerta']
        if c != C['caja']:
            L.caja(p['z0'], p['z1'], p['y0'], p['y1'], c, r=.05)
        L.traza(rect(p['z0'], p['y0'], p['z1'], p['y1'], .05), C['marco_gris'], .020, .8)
        if p['z1'] - p['z0'] > 1.0:
            L.caja(p['z'] - .008, p['z'] + .008, p['y0'], p['y1'], '#3A3D40', .9)


def es_plano(v):
    """Testero casi vertical (446, 447, 450, 440…) frente al morro redondo de las Civia."""
    f = v.a('frontal')
    if f:
        return f == 'plano'
    return v.silueta(.9) > v.yt - .35


def _luna(v):
    """Alturas del parabrisas: (abajo, arriba)."""
    return v.a('y_luna0', v.yf + 1.05), v.a('y_luna1', v.yf + 1.92)


def _testero_plano(L, v, C, zq):
    """Visera roja, luna negra corrida hasta la puerta y filete rojo debajo."""
    pc = v.puerta_cabina()
    zb = v.a('z_anillo', (pc['z0'] - .06) if pc and pc['z1'] < v.zc + 1.2 and pc['z0'] > .5 else min(v.zc, 1.05))
    y0, y1 = _luna(v)
    L.dibuja(rect(-1, y1, zb, 9), C['mascara'])
    L.dibuja(rect(-1, y0, zb, y1), C['antifaz'])
    L.dibuja(rect(-1, y0 - .075, zb, y0), C['mascara'])
    L.dibuja(rect(-1, 0, v.a('z_paragolpes', zb), v.a('y_paragolpes', v.a('y_bajos', v.yf - .22) + .10)), C['faldon'])
    if v.a('cuna'):
        # 446: el rojo del techo baja por delante de la ventanilla y una cuña
        # oscura la envuelve y se afila hacia atrás, bajo la cornisa.
        z1, z2 = v.a('cuna')
        L.dibuja(tray(('M', zb, y1), ('L', z2 + .22, y1 + .10), ('L', z2 + .62, 9), ('L', -1, 9), ('L', -1, y1), ('Z',)), C['mascara'])
        L.dibuja(rect(zb, y0 - .075, z1 - .02, y1 + .11), C['mascara'])
        L.dibuja(tray(('M', z1 + .06, y1 + .10), ('L', z2, y1 + .10), ('L', z1 + .93, y0 - .075),
                      ('L', z1 - .28, y0 - .075), ('L', z1 - .02, y0 + .24), ('Z',)), C['antifaz'])
    v._anillo = (.1, zb)


def _anillo(L, v, C):
    """Frontal rojo visto de lado: de la cornisa al paragolpes, por delante de la luna."""
    pb = v.v.get('parabrisas') or dict(z0=v.zc * .15, z1=v.zc * .7)
    zb = v.a('z_anillo', min(v.zc * .98, pb['z1'] + .42))
    za = max(.12, min(.40, v.zc * .16))
    yb = v.a('y_anillo', v.yf + .42)
    v._anillo = (za, zb)
    L.dibuja(tray(('M', -1, 9), ('L', zb, 9), ('L', zb, v.yt), ('C', zb - .12, v.yt - .35, za + .55, 2.75, za + .12, yb + .35),
                  ('C', za, yb + .12, za * .6, yb, -.02, yb - .02), ('L', -1, yb - .02), ('Z',)), C['mascara'])


def cercanias_rotular(L, v, C):
    if v.cabina:
        z = v.a('z_rotulo', v.zc * .80)
        pc = v.puerta_cabina()
        if pc and pc['z0'] - .5 < z < pc['z1'] + .5:
            z = max(.95, pc['z0'] - .50)
        y, al = v.yf + .92, .19
        y = v.a('y_rotulo', y)
        if es_plano(v):                                 # bajo la ventanilla de la cabina
            z, y, al = v._anillo[1] + .64, _luna(v)[0] - .38, .15
        L.rotulo(R.ten_fe(), z, y, al, C['texto'])
        zz, yy = v._pano
        L.rotulo(R.emblema_cercanias(), zz, yy, .30, '#FFFFFF')
    y = min(v.yv1 + .24, v.yt - .28)
    z = _sitio(v, (v.zc if v.cabina else .4) + 1.4, 1.0)
    L.rotulo(R.ten_fe(), z, y, .115, C['texto'])
    n = v.numero or v.unidad
    if n:
        zn = z - 1.0 if _hueco(v, z - 1.0, .5) and z > 1.6 else z + 1.0
        L.rotulo(R.texto(str(n)[-3:].zfill(3), 'figtree-500-normal'), zn, y, .11, C['franja'])


def cercanias_frente(F, v, C):
    """Óvalo gris oscuro dentro del anillo rojo; marca y nombre debajo."""
    if es_plano(v):
        return
    s = v.W / 2 / 1.47
    yb = v.a('y_anillo', v.yf + .42)
    y0, y1 = yb + .42, v.yt + .02
    m, h = (y0 + y1) / 2, (y1 - y0) / 2
    if v.a('capota'):                                       # el aro baja en arco sobre la tapa del enganche
        a, b = v.a('capota'), yb - .01
        F.dibuja(tray(('M', -1.5, y1), ('L', -1.5, b), ('L', -1.12 * s, b), ('C', -.86 * s, a + .16, -.42 * s, a, 0, a),
                      ('C', .42 * s, a, .86 * s, a + .16, 1.12 * s, b), ('L', 1.5, b), ('L', 1.5, y1), ('Z',)), C['mascara'])
    F.dibuja(tray(('M', -.92 * s, m + h * .62), ('C', -.80 * s, y1 + .02, .80 * s, y1 + .02, .92 * s, m + h * .62),
                  ('C', 1.14 * s, m - h * .05, .78 * s, y0, 0, y0), ('C', -.78 * s, y0, -1.14 * s, m - h * .05, -.92 * s, m + h * .62), ('Z',)),
             C['antifaz'])


# --- Rodalies de Catalunya -------------------------------------------------------------------

def rodalies_fondo(L, v, C):
    """Blanco con puertas y testero naranjas y filetes morados junto a las ventanas."""
    _fondo_blanco(L, v, C)
    for g in v.grupos_ventanas(L.lado):
        for y in (g['y0'] - .085, g['y1'] + .085):
            L.caja(g['z0'] - .03, g['z1'] + .03, y - .018, y + .018, C['filete'])
    if v.cabina:
        if es_plano(v):
            zb = v.a('z_anillo', .34)
            y0, y1 = _luna(v)
            L.dibuja(rect(-1, v.yf + .12, zb, 9), C['mascara'])
            L.dibuja(rect(-1, 0, zb, v.yf + .12), C['faldon'])
            v._anillo = (.1, zb)
        else:
            _anillo(L, v, C)
    bandas_ventana(L, v, '#2A2C2F')
    puertas(L, v, C['puerta'], C['marco_puerta'], .02, .05, solo=lambda p: not (v.cabina and p['z1'] < v.zc + 1.2))
    for p in v.de_lado(v.puertas, L.lado):
        if v.cabina and p['z1'] < v.zc + 1.2:
            L.traza(rect(p['z0'], p['y0'], p['z1'], p['y1'], .05), C['marco_gris'], .018, .8)


def rodalies_rotular(L, v, C):
    # Bajo la primera ventana, o entre los dos pisos. `y_rotulo` es la altura
    # de Cercanías, que aquí cae sobre el cristal.
    y0 = v.pasaje[0]['y0'] if v.pasaje else v.yv0
    y1 = max([w['y1'] for w in v.pasaje if w['y1'] < y0 - .3] + [v.yf])
    y = min(y0 - .34, (y1 + y0) / 2 + .12)
    z = _sitio(v, (v.pasaje[0]['z0'] if v.pasaje else v.zc) + .9, 1.9)
    s = .30
    # placa naranja con la erre y, a la derecha de lo que se lee, el nombre
    d = 1 if L.izq else -1
    L.caja(z - d * .62 - s / 2, z - d * .62 + s / 2, y - s / 2, y + s / 2, C['franja'], r=.03)
    L.rotulo(R.texto('R', 'outfit-700-normal', 0), z - d * .62, y, .20, '#FFFFFF')
    L.rotulo(R.texto('Retardies', 'figtree-500-normal', 0), z + d * .02, y, .125, C['texto'])
    z = _sitio(v, v.L * .62, .9)
    L.rotulo(R.ten_fe(), z, y, .12, C['texto2'])


def rodalies_frente(F, v, C):
    if not es_plano(v):
        cercanias_frente(F, v, C)
        return
    y0, y1 = _luna(v)
    s = v.W / 2 / 1.47
    F.dibuja(rect(-1.08 * s, y0 - .10, 1.08 * s, y1 + .34, .10), C['antifaz'])


# --- otros operadores -----------------------------------------------------------------------------

def _nivel(v, y, y_morro, joroba=.14, largo=1.12):
    """Línea que remonta al llegar a la cabina y cae en ese hasta el morro."""
    if not v.cabina:
        return lambda z: y
    la = v.zc * largo

    def f(z):
        t = min(1, max(0, z / la))
        s = t * t * (3 - 2 * t)
        return y_morro + (y - y_morro) * s + joroba * math.exp(-((z - la * .92) / (la * .22)) ** 2)
    return f


def _bajo(L, v, f, col, alfa=1.0):
    """Rellena de color todo lo que queda por debajo de f(z)."""
    a, b = -.6, v.L + .6
    n = 90 if v.cabina else 2
    c = (v.zc * 1.6) if v.cabina else b
    zz = [a + (c - a) * i / n for i in range(n + 1)] + ([b] if v.cabina else [])
    L.dibuja(tray(('M', a, -1), *[('L', z, f(z)) for z in zz], ('L', b, -1), ('Z',)), col, alfa)


# Bandas del costado de la cabeza, medidas sobre fotografías laterales del ETR 1000:
# (z desde la punta, altura). Cada línea es el borde superior del color que nombra.
_YAIRE = dict(
    plata_alta=[(-.6, 1.20), (.14, 1.21), (.52, 1.28), (.67, 1.31), (1.42, 1.545), (2.31, 1.85), (3.48, 2.32), (4.39, 2.60), (5.02, 2.78),
                (5.60, 2.86), (6.53, 2.94), (8.2, 2.96), (9.4, 2.95)],
    negro=[(-.6, 1.02), (1.05, 1.322), (1.86, 1.655), (2.36, 1.80), (3.48, 2.10), (4.30, 2.35), (5.60, 2.60), (6.53, 2.745), (7.04, 2.755),
           (7.60, 2.735), (8.2, 2.72), (9.4, 2.72)],
    plata_media=[(-.6, 1.02), (1.05, 1.318), (1.86, 1.585), (2.44, 1.66), (3.48, 1.90), (4.29, 2.13), (5.56, 2.30), (6.49, 2.26), (7.04, 2.13),
                 (7.60, 1.98), (8.16, 1.86), (8.8, 1.77), (9.4, 1.745)],
    rojo_bajo=[(-.6, 1.03), (.06, 1.05), (.52, 1.10), (1.08, 1.29), (1.86, 1.54), (2.44, 1.59), (3.48, 1.82), (4.29, 2.05), (5.56, 2.215), (6.49, 2.17),
               (7.04, 2.04), (7.60, 1.90), (8.16, 1.78), (8.8, 1.69), (9.4, 1.665)],
    plata_baja=[(-.6, .76), (.0, .76), (.47, .73), (.93, .83), (1.86, .98), (2.71, 1.12), (3.48, 1.23), (4.29, 1.32), (5.0, 1.355), (5.93, 1.29),
                (7.04, 1.18), (8.2, 1.165), (9.4, 1.16)])


def _linea_yaire(v, clave):
    from scipy.interpolate import PchipInterpolator
    p = _YAIRE[clave]
    if not v.cabina:
        return lambda z, y=p[-1][1]: y
    g = PchipInterpolator([a for a, _ in p], [b for _, b in p])
    return lambda z: float(g(min(max(z, -.6), 9.4)))


def _bajo_fino(L, v, f, col):
    a, b = -.6, v.L + .6
    zz = [a + (10. - a) * i / 240 for i in range(241)] + [b] if v.cabina else [a, b]
    L.dibuja(tray(('M', a, -1), *[('L', z, f(z)) for z in zz], ('L', b, -1), ('Z',)), col)


def iryo_fondo(L, v, C):
    """Rojo arriba, banda de ventanas negra entre dos platas, banda roja y bajos plata.

    En la cabeza las bandas ondulan: suben hasta la ventanilla del maquinista y
    caen afilándose hacia el morro, donde la plata da la vuelta a la compuerta.
    """
    L.llena(C['caja'])
    L.dibuja(rect(-1 if not v.cabina else 7.1, v.yt + .12, v.L + 1, 9), C['techo'])
    v.color_techo = C['techo']
    for clave, color_ in (('plata_alta', 'plata_clara'), ('negro', 'negro'), ('plata_media', 'plata_clara'), ('rojo_bajo', 'caja'),
                          ('plata_baja', 'plata')):
        _bajo_fino(L, v, _linea_yaire(v, clave), C[color_])
    if v.cabina:
        # Máscara negra de la luna: nace en una lengüeta estrecha sobre el capó y
        # se abre por los costados hasta la cornisa.
        s = lambda z: v.silueta(z)
        L.dibuja(tray(('M', 1.44, 9), ('L', 1.44, s(1.44) - .035), ('C', 1.62, s(1.62) - .10, 1.75, s(1.75) - .07, 1.95, 2.20),
                      ('C', 2.25, 2.29, 2.6, 2.38, 3.0, 2.505), ('C', 3.25, 2.58, 3.45, 2.66, 3.62, 2.80),
                      ('C', 3.78, 2.95, 3.88, 3.14, 3.98, 3.44), ('L', 4.02, 9), ('Z',)), C['mascara'])
    for p in v.de_lado(v.puertas, L.lado):
        # El cerco claro rodea el hueco y la hoja conserva las bandas del coche.
        m = .105
        L.traza(rect(p['z0'] - m / 2, p['y0'] - m / 2, p['z1'] + m / 2, p['y1'] + m / 2, .15), C['marco_puerta'], m)


def iryo_rotular(L, v, C):
    r = R.minuscula('yairé')
    if v.cabina:
        L.rotulo(r, 5.86, 1.63, .42, C['texto'])
    for p in v.de_lado(v.puertas, L.lado):
        L.rotulo(R.minuscula('yaire.ole'), (p['z0'] + p['z1']) / 2 + (1 if p['z'] < v.L / 2 else -1) * 1.16, p['y1'] - .06, .115, C['texto'])
    if not v.cabina:
        L.rotulo(R.minuscula('caracol rossa'), v.L / 2, 1.50, .085, C['texto'])
        L.rotulo(R.caracol(L.izq), v.L / 2 - .95 if L.izq else v.L / 2 + .95, 1.52, .2, C['texto'])


def _discos_ouigo(v):
    """[(z, y, diámetro, color)] de atrás hacia delante."""
    y0, y1 = v.a('y_disco0', v.yf - .16), v.a('y_disco1', v.yt - .06)
    if v.cabina:
        d = min(y1 - y0, 3.0)
        z = v.a('z_disco', v.zc * .5 + d * .5)
        y = (y0 + y1) / 2
        return [(z + d * 2.30, y, d, 'azul'), (z + d * .66, y, d, 'azul'), (z, y, d, 'rosa')]
    ps = [p for p in v.puertas if p['z0'] > .1]
    if not ps:
        return []
    p = ps[0]
    s = 1 if p['z'] < v.L / 2 else -1                    # el azul asoma hacia el extremo del coche
    if v.a('disco_atras'):
        s = -s
    d = min(p['y1'] - p['y0'] + .42, v.yt - v.yf + .1, 2.6)
    y = (p['y0'] + p['y1']) / 2 + .02
    return [(p['z'] - s * .98, y, d * 1.02, 'azul'), (p['z'] + s * .02, y, d * .98, 'rosa')]


def ouigo_fondo(L, v, C):
    """Blanco con discos azules y magenta: tras la cabina, y en la puerta de cada coche."""
    L.llena(C['caja'])
    L.dibuja(rect(-1, v.yt + .10, v.L + 1, 9), v.a('color_techo') or C['techo'])
    L.dibuja(rect(-1 if not v.cabina else v.a('z_faldon', v.zc * .55), 0, v.L + 1, v.a('y_bajos', v.yf - .20)), C['faldon'])
    if v.motriz:                                        # costado de chapa acanalada
        a, b = v.a('z_acanalado', v.zc + 2.2), v.L - .5
        y0, y1 = v.a('y_acanalado0', v.yf + .62), v.a('y_acanalado1', v.yf + 1.52)
        L.caja(a, b, y0, y1, C['rejilla'])
        z = a + .05
        while z < b:
            L.caja(z, z + .035, y0, y1, '#8C8B86', .8)
            z += .10
    ds = _discos_ouigo(v)
    if v.cabina:
        # Gris antracita continuo por el eje: techo, luna, capó y media compuerta.
        sil = lambda z: v.silueta(max(0., z))
        def borde(z):
            t = min(1, max(0, (z - .07) / .42))
            t = t * t * (3 - 2 * t)
            return (1 - t) * 1.35 + t * (sil(z) - .13 - .035 * min(z, 4.6))
        zz = [.02 + .06 * i for i in range(97)]
        L.dibuja(tray(('M', .02, 9), *[('L', z, borde(z)) for z in zz], ('L', v.L + 1, borde(5.7)), ('L', v.L + 1, 9), ('Z',)), C['mascara'])
        v.color_techo = C['mascara']
        v.aj.setdefault('z_unidad', ds[-1][0] - ds[-1][2] / 2 - .45)
    for z, y, d, k in ds:
        L.dibuja(circulo(z, y, d / 2), C[k])
    if v.cabina:
        yb = v.a('y_bajos', v.yf - .20)
        L.dibuja(tray(('M', .75, -1), ('L', .75, .60), ('L', 1.7, .80), ('L', 3.0, 1.0), ('L', v.L + 1, 1.0), ('L', v.L + 1, -1), ('Z',)), C['faldon'])
    if v.a('banda') is True:
        bandas_ventana(L, v, '#2A2D31')
    for p in v.de_lado(v.puertas, L.lado):
        if v.cabina:
            L.traza(rect(p['z0'], p['y0'], p['z1'], p['y1'], .10), '#1B4F63', .02, .6)
        elif p is v.de_lado(v.puertas, L.lado)[0]:
            L.caja(p['z0'] - .06, p['z1'] + .06, p['y0'] - .06, p['y1'] + .06, C['marco_puerta'], r=.14)
            L.caja(p['z0'], p['z1'], p['y0'], p['y1'], C['puerta'], r=.10)
        else:
            L.traza(rect(p['z0'], p['y0'], p['z1'], p['y1'], .10), '#8D9094', .02, .7)


def ouigo_rotular(L, v, C):
    if v.cabina:
        z, y, d, _ = _discos_ouigo(v)[-1]
        L.rotulo(R.ouioui(), z, v.a('y_rotulo', y - .05), v.a('alto_rotulo', .50), C['texto'])
        z, y, d, _ = _discos_ouigo(v)[0]
        L.rotulo(R.guino(), z, y, d, C['texto'])
        L.rotulo(R.minuscula('ouioui.ole'), 5.42, 3.40, .125, C['azul'])
        return
    z = v.a('z_rotulo', _sitio(v, v.L * .40, 3.0, y=0))
    ys = sorted({(round(w['y0'], 2), round(w['y1'], 2)) for w in v.pasaje})
    dos = len(ys) > 1 and ys[-1][0] - ys[0][1] > .30
    y = (ys[0][1] + ys[-1][0]) / 2 if dos else (v.yv0 + v.yf) / 2 + .04
    L.rotulo(R.texto('DI QUE SÍ', 'outfit-700-normal', 0), z, v.a('y_rotulo', y), v.a('alto_rotulo', .34), C['texto2'])


def mercancias_fondo(L, v, C):
    """Cabinas blancas con franja morada baja y panel gris oscuro entre puertas."""
    if not v.cabina:
        L.llena('#494E58')
        return
    L.llena(C['caja'])
    L.dibuja(rect(v.a('z_techo', v.zc * .85), v.yt, v.L + 1, 9), v.a('color_techo') or C['techo'])
    L.dibuja(rect(-1, 0, v.L + 1, v.a('y_bajos', v.yf - .10)), C['faldon'])
    ps = v.de_lado(v.puertas, L.lado)
    a, b = v.a('panel') or ((ps[0]['z1'] if ps else v.zc) + .10, (ps[-1]['z0'] - .10) if len(ps) > 1 else v.L - .4)
    y0, y1 = v.a('y_panel0', v.yf - .10), v.a('y_panel1', v.yt - .16)
    L.caja(a, b, y0, y1, C['panel'])
    y, g = v.a('y_franja', v.yf + .16), v.a('grosor_franja', .20)
    pa = ps[0]['z0'] - .04 if ps else v.zc
    L.caja(-1, pa, y - g / 2, y + g / 2, C['franja'])
    if len(ps) > 1:
        L.caja(ps[-1]['z1'] + .04, v.L + 1, y - g / 2, y + g / 2, C['franja'])
    for p in ps:
        L.traza(rect(p['z0'], p['y0'], p['z1'], p['y1'], .06), C['marco_puerta'], .022, .85)
    v._panel = (a, b, y0, y1)


def mercancias_rotular(L, v, C):
    if not v.cabina:
        return
    a, b, y0, y1 = v._panel
    z, y = v.a('z_rotulo', (a + b) / 2), v.a('y_rotulo', y0 + (y1 - y0) * .72)
    al = v.a('alto_rotulo', .44)
    w = L.rotulo(R.ten_fe(), z, y, al, C['texto_panel'])
    s = R.texto('Mercancías', 'figtree-500-normal', 0)
    L.rotulo(s, z + (w * .42 if L.izq else -w * .42), y - al * 1.42, al * .55, C['texto_panel'])
    if v.a('prima'):
        L.rotulo(R.texto(v.a('placa'),'barlow-condensed-500-normal'),z,1.44,.15,C['texto_panel'])
    ps = v.de_lado(v.puertas, L.lado)
    zs = [(ps[0]['z0'] if ps else v.zc) * .62] + ([v.L - (v.L - ps[-1]['z1']) * .62] if len(ps) > 1 else [])
    for q in [] if v.a('sin_marca_cabina') else zs:
        w = L.rotulo(R.ten_fe(), q, v.yf + .86, .15, C['texto'])
        L.rotulo(s, q + (w * .30 if L.izq else -w * .30), v.yf + .62, .075, C['texto2'])


def mercancias_frente(F, v, C):
    if v.a('prima'):
        F.dibuja(rect(-2.,.28,2.,4.307),C['caja'])
        F.dibuja(rect(-2.,.28,2.,1.279),'#38363B')
        return
    y0, y1 = _luna(v)
    s = v.W / 2 / 1.47
    F.dibuja(tray(('M', -1.10 * s, y1 + .10), ('L', 1.10 * s, y1 + .10), ('L', 1.26 * s, y0 - .30), ('L', -1.26 * s, y0 - .30), ('Z',)), C['mascara'])


def lottu_fondo(L, v, C):
    """Cercanías vascas del juego: el dibujo de Cercanías en verde."""
    cercanias_fondo(L, v, C)


def lottu_rotular(L, v, C):
    z = _sitio(v, (v.zc if v.cabina else .4) + 1.6, 1.6)
    y = min(v.yv1 + .24, v.yt - .28)
    L.rotulo(R.texto('Lottu', 'outfit-700-normal', 0), z, y, .16, C['texto'])
    if v.cabina:
        zz, yy = v._pano
        L.rotulo(R.texto('L', 'outfit-700-normal', 0), zz, yy, .22, '#FFFFFF')


FAMILIAS = {
    'ave': (ave_fondo, _rotulo_producto('AVE')),
    'alvia': (alvia_fondo, _rotulo_producto('Alvia')),
    'euromed': (alvia_fondo, _rotulo_producto('Euromed')),
    'intercity': (alvia_fondo, _rotulo_producto('Intercity')),
    'avant': (avant_fondo, _rotulo_producto('Avant')),
    'avlo': (avlo_fondo, avlo_rotular),
    'regional': (md_fondo, md_rotular),
    'cercanias': (cercanias_fondo, cercanias_rotular),
    'rodalies': (rodalies_fondo, rodalies_rotular),
    'lottu': (lottu_fondo, lottu_rotular),
    'iryo': (iryo_fondo, iryo_rotular),
    'ouigo': (ouigo_fondo, ouigo_rotular),
    'mercancias': (mercancias_fondo, mercancias_rotular),
}


# --- testeros y capó --------------------------------------------------------------------------------

def _panel_luna(F, v, C, familia='ave'):
    """Panel oscuro que recoge luna y faros sobre la trampilla del enganche (S-120, S-121)."""
    pb = v.v.get('parabrisas') or dict(z0=v.zc * .2, z1=v.zc * .55)
    y0 = v.a('y_luna0', v.silueta(pb['z0']) - .30)
    y1 = v.a('y_luna1', v.silueta(pb['z1']) + .06) + (0 if familia == 'ave' else 1.2)
    s = v.W / 2 / 1.47
    F.dibuja(tray(('M', -.98 * s, y1), ('L', .98 * s, y1), ('L', 1.22 * s, y0 + .32), ('C', 1.22 * s, y0 + .10, 1.0 * s, y0, .72 * s, y0),
                  ('L', -.72 * s, y0), ('C', -1.0 * s, y0, -1.22 * s, y0 + .10, -1.22 * s, y0 + .32), ('Z',)), '#1D2024' if familia == 'ave' else C['techo'])


def frente_fondo(F, v, familia, C):
    if v.a('frente', True) is False:
        return
    if v.a('trampilla') and familia in ('ave', 'alvia', 'euromed', 'intercity', 'avant'):
        _panel_luna(F, v, C, familia)
    if familia == 'regional':
        md_frente(F, v, C)
    elif familia == 'rodalies':
        rodalies_frente(F, v, C)
    elif familia == 'ouigo':
        # Media luna antracita sobre la compuerta del acoplador.
        F.dibuja(tray(('M', -.80, 3.2), ('L', .80, 3.2), ('L', .78, 1.62), ('C', .74, 1.47, .52, 1.35, 0, 1.35),
                      ('C', -.52, 1.35, -.74, 1.47, -.78, 1.62), ('Z',)), C['mascara'])
    elif familia == 'mercancias':
        mercancias_frente(F, v, C)
    elif familia in ('cercanias', 'lottu'):
        cercanias_frente(F, v, C)


def frente_rotular(F, v, familia, C):
    if v.a('frente', True) is False:
        return
    if v.a('trampilla') and familia in ('ave', 'alvia', 'euromed', 'intercity', 'avant'):
        if familia == 'avant':                          # las franjas cruzan la trampilla por debajo
            F.rotulo(R.ten_fe(), 0, v.a('y_frente', v.yf + .58), .27, C['texto'])
            return
        y = v.a('y_frente', v.yf + .30)
        F.rotulo(R.ten_fe(), 0, y, v.a('alto_frente', .24), C['texto'])
        return
    if v.a('variante') == 'locomotora':
        F.rotulo(R.ten_fe(), v.a('x_frente', 0), v.a('y_frente', v.yf + .58), .20, C['texto'])
        if v.a('placa'):
            F.rotulo(R.texto(v.a('placa'), 'barlow-condensed-700-normal'), v.a('x_placa', .55), v.yf + .30, .12, '#3A3D42')
        return
    if v.capo_en_techo:
        return
    if familia == 'cercanias':
        if es_plano(v):
            y0, y1 = _luna(v)
            F.rotulo(R.ten_fe(), 0, v.a('y_frente', y0 - .33), v.a('alto_frente', .165), C['texto'])
            F.rotulo(R.emblema_cercanias(), 0, y0 - .66, .27, C['franja'])
            n = v.numero or v.unidad
            if n:
                F.rotulo(R.texto(str(n)[-3:].zfill(3), 'barlow-condensed-700-normal'), .98, y1 + .16, .15, '#FFFFFF')
                F.rotulo(R.texto('M', 'barlow-condensed-700-normal'), .74, y1 + .16, .15, '#F2C230')
            return
        yb = v.a('y_anillo', v.yf + .42)
        F.rotulo(R.emblema_cercanias(), 0, v.a('y_emblema', yb + .20), .24, '#FFFFFF')
        F.rotulo(R.ten_fe(), 0, v.a('y_frente', yb - .24), .20, C['texto'])
    elif familia == 'rodalies':
        y = (_luna(v)[0] - .30) if es_plano(v) else v.yf + .60
        F.rotulo(R.texto('R', 'outfit-700-normal', 0), 0, v.a('y_frente', y), .26, '#FFFFFF')
        n = v.numero or v.unidad
        if n and es_plano(v):
            F.rotulo(R.texto(str(n)[-3:].zfill(3) + 'M', 'barlow-condensed-700-normal'), 0, y + .30, .12, '#FFFFFF')
    elif familia == 'mercancias':
        y = v.a('y_frente',v.yf+.52)
        F.rotulo(R.ten_fe(), 0, y, .166 if v.a('prima') else .211, C['texto'])
        n = v.a('placa')
        if n and v.a('prima'):
            F.rotulo(R.texto(n, 'barlow-condensed-500-normal'), .739, 1.371, .124, '#26282B')
        elif n:
            F.dibuja(rect(-.36, v.yf + .05, .36, v.yf + .24, .02), '#F3F2EE')
            F.rotulo(R.texto(n, 'barlow-condensed-500-normal'), 0, v.yf + .145, .13, '#26282B')
    elif familia == 'regional':
        F.rotulo(R.ten_fe(), 0, v.a('y_frente', v.yf + .28), v.a('alto_frente', .24), C['texto'])


def capo(v, familia, C):
    """Rótulos sobre el capó inclinado: [(rótulo, z, alto, color)] de arriba a abajo."""
    if v.a('trampilla') or v.a('variante') in ('s106', 'locomotora'):
        return []
    if familia in ('ave', 'alvia', 'euromed', 'intercity', 'avant'):
        r = [(R.ten_fe(), v.a('z_capo'), v.a('alto_capo', .24), C['texto'])]
        if familia == 'ave':
            r.append((R.ave_antigua(), v.a('z_capo'), .13, C['texto2']))
        return r
    if familia == 'avlo':
        return [(R.avlo_antiguo(), v.a('z_capo'), .12, C['turquesa'])]
    if familia == 'ouigo':
        return []
    if familia == 'iryo':
        return [(R.minuscula('yairé'), v.a('z_capo'), .34, C["texto"])]
    return []
