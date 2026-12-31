"""Detalle fino común a todas las libreas: juntas de chapa, tornillería,
inscripciones técnicas, pictogramas, rejillas pintadas y suciedad."""
import zlib

import numpy as np

import pictogramas as P
import rotulos as R
from trazos import skia
from trazos import rect, circulo, mezcla, tray, une, rgb


def _claro(c):
    r, g, b = rgb(c)
    return .299 * r + .587 * g + .114 * b > 120


def tinta(L, z, y, clara='#D9DADB', oscura='#4A4F57'):
    """Tinta que se lee sobre lo que ya hay pintado en (z, y)."""
    px, py = L.px(z, y)
    a = np.zeros((1, 1, 4), np.uint8)
    i = L.sup.makeImageSnapshot()
    if not (0 <= px < i.width() and 0 <= py < i.height()) or not i.readPixels(
            skia.ImageInfo.Make(1, 1, skia.ColorType.kRGBA_8888_ColorType, skia.AlphaType.kUnpremul_AlphaType),
            a, 4, int(px), int(py)):
        return clara
    r, g, b = [int(c) for c in a[0, 0, :3]]
    return oscura if .299 * r + .587 * g + .114 * b > 125 else clara


# --- numeración UIC ficticia ------------------------------------------------

def control(cifras):
    """Cifra de autocontrol UIC (Luhn)."""
    s = 0
    for i, c in enumerate(reversed([int(x) for x in cifras if x.isdigit()])):
        d = c * (2 if i % 2 == 0 else 1)
        s += d - 9 if d > 9 else d
    return (10 - s % 10) % 10


def uic(serie, unidad, coche=0, tipo=None):
    """'93 71 3 103 014-7' a partir de la serie, la unidad y el coche."""
    n = int(''.join(c for c in str(serie) if c.isdigit()) or 0) % 1000
    if tipo is None:
        tipo = 93 if n in range(100, 122) or n == 109 else 95 if 590 <= n < 600 or n == 730 else \
            91 if n in (252, 253, 251, 269) else 92 if 310 <= n < 340 else 94
    t = '%02d71%d%03d%03d' % (tipo, coche % 10, n, int(unidad) % 1000)
    return '%s %s %s %s %s-%d' % (t[:2], t[2:4], t[4], t[5:8], t[8:], control(t))


# --- chapa ------------------------------------------------------------------

def juntas(L, v, C, fuerza=1.0):
    """Líneas de unión de paneles, registros y tornillos.

    La tinta es el propio fondo oscurecido: se nota de cerca y no de lejos.
    """
    a = .30 * fuerza
    n = '#05070A' if not _claro(C['caja']) else '#3B4046'
    h = .011
    yt, yf = v.yt, v.yf
    z0 = v.zc if v.cabina else .0
    # horizontales: cornisa y arranque del faldón
    L.caja(z0, v.L, yt - h / 2, yt + h / 2, n, a)
    L.caja(z0 * .55, v.L, yf - h / 2, yf + h / 2, n, a * 1.2)
    # verticales, cada 2–3 m, sin cruzar ventanas ni puertas
    ocup = [(w['z0'] - .12, w['z1'] + .12) for w in v.ventanas] + [(p['z0'] - .12, p['z1'] + .12) for p in v.puertas]
    m = max(1, int(round((v.L - z0) / 2.7)))
    for i in range(0, m + 1):
        z = z0 + .10 + (v.L - z0 - .2) * i / m
        if any(p['z0'] - .1 < z < p['z1'] + .1 for p in v.puertas):
            continue
        corta = any(q0 < z < q1 for q0, q1 in ocup)
        L.caja(z - h / 2, z + h / 2, .3, yf, n, a * 1.3)
        if corta:
            L.caja(z - h / 2, z + h / 2, v.yv1 + .1, yt, n, a * .55)
            L.caja(z - h / 2, z + h / 2, yf, v.yv0 - .1, n, a * .55)
        else:
            L.caja(z - h / 2, z + h / 2, yf, yt, n, a * .55)
    # tornillos del faldón y de los registros
    z = z0 + .15
    while z < v.L - .1:
        L.dibuja(circulo(z, yf - .055, .007), n, a * 1.1)
        z += .30


def registro(L, z, y, w=.34, h=.26, col='#05070A', alfa=.38, r=.03, cierre=True):
    """Tapa de registro: línea fina, cierre y cuatro tornillos."""
    p = rect(z - w / 2, y - h / 2, z + w / 2, y + h / 2, r)
    L.traza(p, col, .010, alfa)
    for sz in (-1, 1):
        for sy in (-1, 1):
            L.dibuja(circulo(z + sz * (w / 2 - .035), y + sy * (h / 2 - .035), .006), col, alfa)
    if cierre:
        L.dibuja(circulo(z, y - h / 2 + .05, .016), col, alfa * .8)


def rejilla(L, z0, z1, y0, y1, fondo='#15171A', lama='#5E6266', paso=.045, vertical=False, marco=True):
    """Rejilla o toma de aire pintada, para modelos que no la llevan en relieve."""
    if marco:
        L.caja(z0 - .03, z1 + .03, y0 - .03, y1 + .03, mezcla(lama, fondo, .4), r=.015)
    L.caja(z0, z1, y0, y1, fondo)
    if vertical:
        z = z0 + paso * .3
        while z < z1 - paso * .3:
            L.caja(z, z + paso * .45, y0, y1, lama)
            z += paso
    else:
        y = y0 + paso * .3
        while y < y1 - paso * .3:
            L.caja(z0, z1, y, min(y1, y + paso * .45), lama)
            y += paso


# --- inscripciones ----------------------------------------------------------

def inscripciones(L, v, C, serie=None, unidad=None, epoca='nueva', operador='ES-TENFE', familia=''):
    """Numeración, tara, freno y avisos en la franja baja del costado."""
    linea = epoca == 'nueva' and familia in ('avant', 'intercity', 'regional')
    a = .92
    # donde hay línea o banda en el bajo, la numeración va en el faldón
    y = v.a('y_uic', v.yf + (-.20 if linea else -.075 if epoca == 'antigua' and familia != 'avlo' else .13))
    libre = v.tramos_sin_puertas(v.zc if v.cabina else .3, v.L - .3, .15)
    libre = [t_ for t_ in libre if t_[1] - t_[0] > 2.2]
    if not libre:
        return
    cola = libre[-1][1] - .15
    n = uic(serie or 100, unidad or 1, v.orden + 1)
    tt = v.a('color_tecnico')
    t = tt or tinta(L, cola - .6, y)
    w = L.rotulo(R.texto(n + '  ' + operador), cola, y, .072, t, 'cola', a)
    L.rotulo(R.texto('%.2f m' % v.L), cola - w - .35, y, .045, t, 'cola', a * .9)
    # recuadro de tara y símbolo de freno, casi ilegibles a distancia
    z = cola - w - 1.05
    if z - .5 > libre[-1][0]:
        L.traza(rect(z - .30, y - .06, z + .12, y + .06), t, .008, a * .8)
        L.rotulo(R.texto('TARA %d t' % (38 + v.L * .7)), z - .09, y, .036, t, 'centro', a * .8)
    # señal de punto de izado sobre cada bogie
    for b in v.v.get('bogies') or []:
        p = tray(('M', b['z'] - .035, v.yf + .03), ('L', b['z'] + .035, v.yf + .03), ('L', b['z'], v.yf + .09), ('Z',))
        L.dibuja(p, tt or tinta(L, b['z'], v.yf + .05), .55)
    # número de la unidad en la cabina
    if v.cabina and (v.numero or unidad) and not (epoca == 'antigua' and (familia in ('avlo', 'cercanias', 'rodalies', 'lottu', 'mercancias') or v.a('variante') in ('s106', 'locomotora'))):
        s = '%s-%03d' % (serie, int(unidad)) if serie and unidad else str(v.numero)
        viejo = epoca == 'antigua'
        if viejo:                                   # solo el ordinal, como en las fotos
            s = str(int(unidad)).zfill(2) if unidad else s
        z, yu = v.a('z_unidad', v.zc * .62), v.a('y_unidad', v.yf + (.58 if viejo else .15))
        L.rotulo(R.texto(s, 'barlow-condensed-700-normal'), z, yu, .10, tt or tinta(L, z, yu), 'centro', a)


def pictos(L, v, C, epoca='nueva', familia=''):
    """Clase, silencio, PMR, bicicletas… en las puertas o a su lado.

    `ajustes['pictogramas']` = lista de nombres para ese coche (False = ninguno).
    `ajustes['clase']` = 1 o 2. En las libreas de 2027 van en lo alto de la hoja
    de puerta, salvo en AVE, que los lleva junto a la puerta de cabina.
    """
    ps = v.a('pictogramas')
    if ps is False:
        return
    if ps is None:
        ps = ['wifi'] if (epoca == 'nueva' and (familia in ('avlo', 'avant') or familia == 'ave' and v.cabina)
                          ) or familia == 'avlo' else []
    cl = v.a('clase')
    ps = ([int(cl)] if cl else []) + list(ps)
    if not ps:
        return
    d = v.a('d_pictos', .15)
    en_hoja = v.a('pictos_en_puerta', epoca == 'nueva' and familia != 'ave')
    for p in v.de_lado(v.puertas, L.lado):
        if v.motriz or (v.cabina and p['z1'] < v.zc + .1):
            continue
        if en_hoja:
            y = p['y1'] - .06 - d / 2
            doble = p['z1'] - p['z0'] > 1.12
            for i, n in enumerate(ps[:2]):
                z = p['z'] + ((i - .5) * p['ancho'] * .5 if doble else (i - (len(ps[:2]) - 1) / 2) * (d + .05))
                P.pinta(L, n, z, y, d)
            continue
        libre = lambda z: .1 < z < v.L - .1 and not any(w['z0'] - .1 < z < w['z1'] + .1 for w in v.ventanas) \
            and not any(q['z0'] - .1 < z < q['z1'] + .1 for q in v.puertas)
        delante, detras = p['z0'] - .20, p['z1'] + .20
        # en la cabeza, delante de la puerta; en los coches, hacia el extremo
        op = [delante, detras] if v.cabina or p['z'] < v.L / 2 else [detras, delante]
        for z in op:
            if libre(z):
                for i, n in enumerate(ps):
                    P.pinta(L, n, z, v.yv1 - .10 - i * (d + .03), d)
                break


# --- suciedad ---------------------------------------------------------------

def _ruido(h, w, celda, rng):
    """Ruido suave de 0 a 1 con manchas de tamaño `celda` píxeles (vertical, horizontal)."""
    from scipy.ndimage import zoom
    a = rng.random((int(h / celda[0]) + 3, int(w / celda[1]) + 3))
    b = zoom(a, (h / (a.shape[0] - 2), w / (a.shape[1] - 2)), order=3, mode='grid-wrap')[:h, :w]
    return np.clip(b, 0, 1).astype(np.float32)


def suciedad_costado(a, v, lado, nivel):
    """Polvo de freno en los bajos, chorretones bajo juntas y puertas y velo general."""
    if nivel <= 0:
        return a
    h, w = a.shape[:2]
    k = h / 512.0
    rng = np.random.default_rng(zlib.crc32(('%s-%s' % (v.id, lado)).encode()))
    y = 4.30 - (np.arange(h) + .5) / (128 * k)
    z = (np.arange(w) + .5) / (128 * k)
    if lado == 'derecho':
        z = v.L - z
    n1 = _ruido(h, w, (40 * k, 160 * k), rng)
    n2 = _ruido(h, w, (120 * k, 7 * k), rng)           # vetas verticales
    n3 = _ruido(h, w, (5 * k, 5 * k), rng)
    bajo = np.clip((v.yf + .75 - y) / 1.15, 0, 1)[:, None] ** 1.8
    m = bajo * (.52 + .48 * n1 + .16 * n3)
    # más junto a los bogies
    for b in v.v.get('bogies') or []:
        g = np.exp(-((z - b['z']) / (b.get('empate', 2.5) * .75)) ** 2)[None, :]
        m += .45 * g * np.clip((v.yf + .35 - y) / .9, 0, 1)[:, None] ** 1.5 * (.5 + .5 * n1)
    veta = np.clip(n2 - .58, 0, 1) * 1.5
    m += veta * np.clip((v.yt - y) / 2.6, 0, 1)[:, None] * .30
    for p in v.puertas:
        for zz in (p['z0'] - .03, p['z1'] + .03):
            m += np.exp(-((z - zz) / .018) ** 2)[None, :] * ((y > p['y0'] - .1) & (y < p['y1'] + .05))[:, None] * .28
    m += np.clip((y - v.yt + .15) / .5, 0, 1)[:, None] * (.10 + .22 * n1)      # cornisa
    m = np.clip(m * nivel, 0, .75)[..., None].astype(np.float32)
    tierra = np.array([104, 92, 79], np.float32)
    return a * (1 - m) + tierra * m


def suciedad_techo(a, v, nivel):
    if nivel <= 0:
        return a
    h, w = a.shape[:2]
    k = h / 256.0
    rng = np.random.default_rng(zlib.crc32((v.id + '-techo').encode()))
    x = 2.0 - (np.arange(h) + .5) / (64 * k)
    n1, n2 = _ruido(h, w, (30 * k, 90 * k), rng), _ruido(h, w, (4 * k, 60 * k), rng)
    m = np.exp(-(x / .75) ** 2)[:, None] * (.25 + .45 * n1) + .16 * n2 + .10
    z = (np.arange(w) + .5) / (64 * k)
    if v.cabina:
        m = m * np.clip((z - v.zc * .35) / (v.zc * .6 + .01), 0, 1)[None, :]
    m = np.clip(m * nivel, 0, .7)[..., None].astype(np.float32)
    return a * (1 - m) + np.array([58, 54, 50], np.float32) * m


def suciedad_frente(a, v, nivel):
    if nivel <= 0:
        return a
    h, w = a.shape[:2]
    k = h / 512.0
    rng = np.random.default_rng(zlib.crc32((v.id + '-frente').encode()))
    y = 4.30 - (np.arange(h) + .5) / (128 * k)
    n = _ruido(h, w, (3 * k, 3 * k), rng)
    m = np.clip((2.0 - y) / 1.6, 0, 1)[:, None] * np.clip(n - .78, 0, 1) * 1.5      # mosquitos y gravilla
    m += np.clip((1.0 - y) / .7, 0, 1)[:, None] * .35
    m = np.clip(m * nivel, 0, .7)[..., None].astype(np.float32)
    return a * (1 - m) + np.array([78, 68, 58], np.float32) * m
