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


def _sitio(v, z, w, paso=.2, hasta=None):
    """Primer z ≥ z donde cabe un rótulo de ancho w sin pisar puertas ni ventanas."""
    hasta = hasta or v.L - w / 2
    q = z
    while q < hasta:
        if _hueco(v, q, w):
            return q
        q += paso
    return z


# --- AVE --------------------------------------------------------------------

def ave_fondo(L, v, C):
    """Franja morada baja con un filete gris encima; antifaz gris azulado."""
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


def ave_rotular(L, v, C):
    sub = v.a('producto', 'AVE')
    if v.motriz:
        pc = v.puerta_cabina()
        z = v.a('z_rotulo', (pc['z1'] if pc else v.zc) + 1.75)
        _tenfe(L, v, C, z, v.a('y_rotulo', (v.yf + v.yt) / 2 + .42), v.a('alto_rotulo', .42), sub)
        return
    al = v.a('alto_rotulo', .155)
    y = v.a('y_rotulo', v.yv1 - .10)
    for e in _extremos(v):
        _tenfe(L, v, C, e, y, al, sub)


def _extremos(v, w=.95):
    """Sitios a los dos lados de la banda de ventanas."""
    if not v.pasaje:
        return [v.L / 2]
    a, b = v.pasaje[0]['z0'], v.pasaje[-1]['z1']
    r = []
    for z in (a - .20 - w / 2, b + .20 + w / 2):
        if (v.zc if v.cabina else 0) + w / 2 < z < v.L - w / 2 and _hueco(v, z, w):
            r.append(z)
    return r or [_sitio(v, (v.zc if v.cabina else 0) + .8, w)]


# --- Alvia, Euromed, Intercity ----------------------------------------------------

def alvia_fondo(L, v, C):
    """Dos líneas moradas paralelas, la de abajo más gruesa, cortadas en bisel tras el morro."""
    _fondo_blanco(L, v, C)
    if v.cabina:
        mascara(L, v, C['mascara'], 'casco')
    y = v.a('y_franja', v.yf + .12)
    g = v.a('grosor_franja', .15)
    z0 = v.a('z_franja', max(.9, v.zc * .34)) if v.cabina else None
    ym = v.a('y_franja_morro', y - .10) if v.cabina else None
    franja(L, v, perfil(v, y, ym), g, C['franja'], z0=z0, bisel=.24 if v.cabina else 0)
    franja(L, v, perfil(v, y + g / 2 + .125, None if ym is None else ym + g / 2 + .115), .075, C['filete'],
           z0=None if z0 is None else z0 + .32, bisel=.12 if v.cabina else 0)
    bandas_ventana(L, v)
    for p in v.de_lado(v.puertas, L.lado):
        L.traza(rect(p['z0'], p['y0'], p['z1'], p['y1'], .10), C['marco_puerta'], .022, .75)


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
    if v.cabina:
        mascara(L, v, C['mascara'], 'casco')
    franja(L, v, perfil(v, y, ym), g, C['franja'], grosor_morro=g * .7)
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


def _antifaz_avlo(L, v, C):
    """Antifaz negro del parabrisas al morro, con el canto gris."""
    pb = v.v.get('parabrisas') or dict(z0=v.zc * .28, z1=v.zc * .62)
    za, zb = pb['z0'], pb['z1']
    for d, col in ((.16, '#B9BBC2'), (0, C['mascara'])):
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
    for z in _extremos(v, 1.0)[:1]:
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
    y = v.a('y_rotulo', min(v.yv0 - .20, (alta + v.yv0) / 2 + .06))
    w = L.rotulo(R.ten_fe(), z, y, al, C['texto'])
    d = w * .35 if L.izq else -w * .35
    L.rotulo(R.producto(sub, 'antigua'), z + d, y - .20, al * .46, '#A9AAAA')


def md_frente(F, v, C):
    """Antifaz gris del techo a los faros; franjas que cruzan la trampilla del enganche."""
    s = v.W / 2 / 1.47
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
        _anillo(L, v, C)
        # línea de cornisa: baja detrás del anillo, a su paso
        yt = v.yt - .11
        za, zb = v._anillo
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
        L.rotulo(R.ten_fe(), z, v.a('y_rotulo', v.yf + .92), .19, C['texto'])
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
    s = v.W / 2 / 1.47
    yb = v.a('y_anillo', v.yf + .42)
    y0, y1 = yb + .42, v.yt + .02
    m, h = (y0 + y1) / 2, (y1 - y0) / 2
    F.dibuja(tray(('M', -.92 * s, m + h * .62), ('C', -.80 * s, y1 + .02, .80 * s, y1 + .02, .92 * s, m + h * .62),
                  ('C', 1.14 * s, m - h * .05, .78 * s, y0, 0, y0), ('C', -.78 * s, y0, -1.14 * s, m - h * .05, -.92 * s, m + h * .62), ('Z',)),
             C['antifaz'])


# --- Rodalies de Catalunya -------------------------------------------------------------------

def rodalies_fondo(L, v, C):
    """Blanco con banda naranja y testero gris oscuro."""
    _fondo_blanco(L, v, C)
    y = v.a('y_franja', v.yf + .22)
    franja(L, v, lambda z: y, .30, C['franja'])
    franja(L, v, lambda z: y - .24, .08, C['filete'])
    if v.cabina:
        _anillo(L, v, C)
    bandas_ventana(L, v, '#2A2C2F')
    puertas(L, v, C['puerta'], C['marco_puerta'], .02, .05)


def rodalies_rotular(L, v, C):
    y = min(v.yv1 + .26, v.yt - .26)
    z = _sitio(v, (v.zc if v.cabina else .4) + 1.6, 1.8)
    w = L.rotulo(R.producto('Rodalies', 'antigua'), z, y, .17, C['texto'])
    zz = z - w / 2 - .30
    L.dibuja(circulo(zz, y, .15), C['franja'])
    L.rotulo(R.texto('R', 'outfit-700-normal'), zz, y, .17, '#FFFFFF')
    z = _sitio(v, v.L - 2.2, .9, -.25, 1e9)
    L.rotulo(R.ten_fe(), z, y, .13, C['texto2'])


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


def iryo_fondo(L, v, C):
    """Rojo arriba, banda de ventanas negra entre dos platas, banda roja y bajos plata.

    En la cabina las bandas remontan y caen hacia el morro: la negra se afila hasta
    el faro y la plata rodea la trampilla del enganche.
    """
    L.llena(C['caja'])
    L.dibuja(rect(-1, v.yt + .12, v.L + 1, 9) if not v.cabina else rect(v.zc * .95, v.yt + .12, v.L + 1, 9), C['techo'])
    v.color_techo = C['techo']
    yn = v.a('y_morro', 1.50)
    s, r = C['plata'], C['caja']
    _bajo(L, v, _nivel(v, v.yv1 + .19, yn + .10), s)
    _bajo(L, v, _nivel(v, v.yv1 + .07, yn + .03, .16), C['negro'])
    _bajo(L, v, _nivel(v, v.yv0 - .08, yn + .06, .10), s)
    _bajo(L, v, _nivel(v, v.yv0 - .17, yn - .06, .10), r)
    _bajo(L, v, _nivel(v, v.a('y_plata', v.yf + .38), 1.02, .02), s)
    if v.cabina and v.a('mascara', True) is not False:
        pb = v.v.get('parabrisas') or dict(z0=v.zc * .3, z1=v.zc * .65)
        za, zb = pb['z0'] - .22, pb['z1'] + .30
        ya = v.silueta(max(0, za))
        L.dibuja(tray(('M', za, 9), ('L', za, ya - .02), ('C', za + .4, ya - .10, za + (zb - za) * .5, ya + .02, zb - .45, v.silueta(zb) - .62),
                      ('C', zb - .1, v.silueta(zb) - .62, zb, v.silueta(zb) - .2, zb, 9), ('Z',)), C['mascara'])
    for p in v.de_lado(v.puertas, L.lado):
        if v.cabina and p['z1'] < v.zc + 1.3:
            L.traza(rect(p['z0'], p['y0'], p['z1'], p['y1'], .10), '#2A2B2E', .02, .7)
        else:
            L.traza(rect(p['z0'] - .03, p['y0'] - .03, p['z1'] + .03, p['y1'] + .03, .14), '#F1F0EE', .065)


def iryo_rotular(L, v, C):
    r = R.minuscula('iryo')
    if v.cabina:
        p = v.puerta_cabina()
        z = v.a('z_rotulo', (p['z0'] - 1.05) if p and p['z0'] > 2.6 else (p['z1'] + 1.05) if p else v.zc + .9)
        L.rotulo(r, z, v.a('y_rotulo', (v.yf + v.yv0) / 2 + .18), v.a('alto_rotulo', .50), C['texto'])
    elif v.orden % 2 == 0:
        L.rotulo(r, v.L / 2, (v.yf + .38 + v.yv0 - .17) / 2, .15, C['texto'])


def ouigo_fondo(L, v, C):
    """Turquesa con grandes discos rosas y el nombre en blanco."""
    _fondo_blanco(L, v, C)
    L.llena(C['caja'])
    L.dibuja(rect(-1, v.yt, v.L + 1, 9), C['techo'])
    L.dibuja(rect(-1, 0, v.L + 1, v.yf - .1), C['faldon'])
    if v.cabina:
        L.dibuja(tray(('M', -1, -1), ('L', -1, 9), ('L', v.zc * .55, 9), ('C', v.zc * .75, 2.6, v.zc * .95, 1.6, v.zc * 1.25, -1), ('Z',)), C['rosa'])
        mascara(L, v, C['mascara'], 'casco')
    bandas_ventana(L, v)
    puertas(L, v, C['puerta'], C['marco_puerta'], .02, .06)


def ouigo_rotular(L, v, C):
    z = v.a('z_rotulo', v.zc + 3.2 if v.cabina else v.L * .5)
    y = v.a('y_rotulo', (v.yf + v.yt) / 2 + .15 if v.motriz else v.yt - .30)
    L.rotulo(R.ouigo(), z, y, v.a('alto_rotulo', .75 if v.motriz else .24), C['texto'])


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
}


# --- testeros y capó --------------------------------------------------------------------------------

def frente_fondo(F, v, familia, C):
    if v.a('frente', True) is False:
        return
    if familia == 'regional':
        md_frente(F, v, C)
    elif familia in ('cercanias', 'rodalies', 'lottu'):
        cercanias_frente(F, v, C)


def frente_rotular(F, v, familia, C):
    if v.a('frente', True) is False or v.capo_en_techo:
        return
    if familia == 'cercanias':
        yb = v.a('y_anillo', v.yf + .42)
        F.rotulo(R.emblema_cercanias(), 0, yb + .20, .24, '#FFFFFF')
        F.rotulo(R.ten_fe(), 0, v.a('y_frente', yb - .24), .20, C['texto'])
    elif familia == 'regional':
        F.rotulo(R.ten_fe(), 0, v.a('y_frente', v.yf + .28), .24, C['texto'])


def capo(v, familia, C):
    """Rótulos sobre el capó inclinado: [(rótulo, z, alto, color)] de arriba a abajo."""
    if familia in ('ave', 'alvia', 'euromed', 'intercity', 'avant'):
        r = [(R.ten_fe(), v.a('z_capo'), v.a('alto_capo', .24), C['texto'])]
        if familia == 'ave':
            r.append((R.ave_antigua(), v.a('z_capo'), .13, C['texto2']))
        return r
    if familia == 'avlo':
        return [(R.avlo_antiguo(), v.a('z_capo'), .12, C['turquesa'])]
    if familia == 'iryo':
        return [(R.minuscula('iryo'), v.a('z_capo'), .30, C['texto'])]
    return []
