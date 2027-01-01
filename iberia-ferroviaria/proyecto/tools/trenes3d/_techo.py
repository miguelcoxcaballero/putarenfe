"""Techo: pantógrafos articulados, carenas, climatización, resistencias,
aisladores, cables y antenas."""
import math
import numpy as np
from _malla import Malla, rect, radios, _unit

PANTOGRAFOS = {
    # L1 brazo inferior, L2 brazo superior, mesilla total, frotadores, separación, color, base (largo, ancho)
    'sss400':  dict(L1=1.62, L2=1.95, mesilla=1.60, carbon=1.03, sep=.38, color='gris_equipo', base=(1.25, .95), estrecho=True),
    'dsa350':  dict(L1=1.70, L2=2.05, mesilla=1.95, carbon=1.10, sep=.42, color='gris_equipo', base=(1.30, 1.0)),
    'dsa200':  dict(L1=1.55, L2=1.90, mesilla=1.95, carbon=1.10, sep=.42, color='rojo', base=(1.20, 1.0)),
    'faiveley': dict(L1=1.68, L2=2.00, mesilla=1.95, carbon=1.05, sep=.36, color='gris_claro', base=(1.05, .95), estrecho=True),
    'faiveley_rojo': dict(L1=1.68, L2=2.00, mesilla=1.95, carbon=1.05, sep=.36, color='rojo', base=(1.05, .95)),
    'am18':    dict(L1=1.75, L2=2.05, mesilla=1.95, carbon=1.10, sep=.40, color='rojo', base=(1.4, 1.05)),
}


def aislador(p, q, r=.055, campanas=3, mat='aislador', n=9):
    """Aislador de campanas de p a q."""
    p, q = np.asarray(p, float), np.asarray(q, float)
    L = np.linalg.norm(q - p)
    pf = [(0, 0), (r * .8, 0), (r * .8, L * .06)]
    for i in range(campanas):
        a = L * (.08 + .84 * i / campanas)
        b = L * .84 / campanas
        pf += [(r * .5, a), (r, a + b * .5), (r * .5, a + b * .75)]
    pf += [(r * .8, L * .94), (r * .8, L), (0, L)]
    m = Malla().torno(pf, 'z', (0, 0, 0), mat, n, angulo=50)
    from _malla import _base
    R = _base((q - p) / L)
    for t in m.trozos:
        t.P, t.N = t.P @ R.T + p, t.N @ R.T
    return m


def _panto_datos(tipo, base, contacto, sentido, alto_aislador):
    """Geometría del mecanismo: eje A, brazos y las posiciones extremas de la
    cabeza H (z, y), que el visor interpola al subir y bajar."""
    d = PANTOGRAFOS[tipo]
    y0 = base + alto_aislador + .09
    return dict(A=[0., round(y0, 4)], L1=d['L1'], L2=d['L2'], sentido=sentido,
                arriba=[round(sentido * .08, 4), round(contacto - .16, 4)],
                plegado=[round(-sentido * (d['L2'] - d['L1'] * .97), 4), round(y0 + .24, 4)])


def panto_postura(d, f):
    """Ángulos (rad, desde +z hacia +y) de los brazos con la cabeza a la
    fracción f de su recorrido. Es la misma cuenta que hace index.js."""
    A = np.array(d['A'])
    b, a = np.array(d['plegado']), np.array(d['arriba'])
    H = np.array([b[0] + (a[0] - b[0]) * math.sin(f * math.pi / 2) ** 1.5, b[1] + (a[1] - b[1]) * f])
    D = np.linalg.norm(H - A)
    L1, L2, s = d['L1'], d['L2'], d['sentido']
    al = math.acos(np.clip((L1 ** 2 + D ** 2 - L2 ** 2) / (2 * L1 * D), -1, 1))
    th = math.atan2(H[1] - A[1], H[0] - A[0])
    k = max((A + L1 * np.array([math.cos(th + e * al), math.sin(th + e * al)]) for e in (1, -1)), key=lambda q: q[0] * s)
    return math.atan2(*(k - A)[::-1]), math.atan2(*(H - k)[::-1]), k, H


def pantografo_articulado(tipo='dsa200', base=3.95, contacto=5.28, nivel='cerca', sentido=1, alto_aislador=.16):
    """Pantógrafo en cuatro mallas con el origen en su articulación, dibujadas
    con los brazos a lo largo de +z (ángulo 0) para que el visor las gire:
      base, brazo (gira en A), antebrazo (gira en el codo), mesilla (cabeza)."""
    d = PANTOGRAFOS[tipo]
    q = _panto_datos(tipo, base, contacto, sentido, alto_aislador)
    L1, L2, s, col = d['L1'], d['L2'], sentido, d['color']
    y0 = q['A'][1]
    B, I, U, H = Malla(), Malla(), Malla(), Malla()
    if nivel == 'lejano':
        I.cilindro((0, 0, 0), (0, 0, L1), .07, col, 3, tapas=False)
        U.cilindro((0, 0, 0), (0, 0, L2), .07, col, 3, tapas=False)
        H.caja(0, .10, 0, d['mesilla'], .05, .3, col)
        return dict(base=B, brazo=I, antebrazo=U, mesilla=H), q
    c = nivel == 'cerca'
    ns = 8 if c else 4
    La, An = d['base'][0] / 2, d['base'][1] / 2
    ab = .15 if d.get('estrecho') else .22
    I.cilindro((0, 0, 0), (0, 0, L1), .062, col, ns + 2, r2=.047)
    I.cilindro((-.17, 0, L1), (.17, 0, L1), .045, col, ns)
    for x in (-1, 1):
        U.cilindro((x * .13, 0, 0), (x * ab, 0, L2), .026, col, ns, r2=.02)
    if c:
        # `lado` del brazo que queda por fuera del codo
        o = -s
        I.cilindro((0, o * -.12, .10), (0, o * -.09, L1 * .97), .017, 'acero', 6)
        I.cilindro((-.30, 0, 0), (.30, 0, 0), .055, 'gris_oscuro', 12, bisel=.008)
        for x in (-1, 1):
            I.tubo([(x * .15, .0, L1 - .10), (x * .20, o * .05, L1 - .02), (x * .15, .0, L1 + .05)], .009, 'cobre', 4)
        for f in (.10, .45, .80):
            w = .13 + (ab - .13) * f
            U.cilindro((-w, 0, L2 * f), (w, 0, L2 * f), .013, col, 6)
        U.cilindro((-.13, 0, L2 * .10), (.17, 0, L2 * .45), .010, col, 5)
        U.cilindro((-.09, .06, .05), (-.09, .05, L2 - .05), .008, 'acero', 5)
        for x in (-1, 1):
            B.caja(x * An * .8, y0 - .05, 0, .06, .06, 2 * La, col, bisel=.01)
        for z in (-La, La):
            B.caja(0, y0 - .05, z, 2 * An * .8 + .06, .06, .07, col, bisel=.01)
        B.caja(0, y0 - .05, 0, 2 * An * .8, .07, .16, col, bisel=.01)
        for x in (-.22, .22):
            B.torno([(.0, -.10), (.11, -.09), (.13, -.05), (.11, 0), (.13, .05), (.11, .09), (0, .10)], 'z', (x, y0 + .05, s * .32), 'goma', 12, angulo=60)
        for x in (-1, 1):
            for z in (-1, 1):
                B.añadir(aislador((x * An * .8, base - .02, z * La * .86), (x * An * .8, y0 - .08, z * La * .86), .062, 3))
        B.caja(0, y0 + .10, -s * (L2 - L1 * .97) * .9, .5, .04, .06, col)                   # apoyo de la mesilla plegada
        for x in (-.2, .2):
            B.cilindro((x, y0 - .05, -s * La), (x, y0 + .10, -s * (L2 - L1 * .97) * .9), .014, col, 5)
    else:
        B.caja(0, y0 - .05, 0, 2 * An * .8, .07, 2 * La, col)
    yc = .16
    me, ca, sp = d['mesilla'] / 2, d['carbon'] / 2, d['sep'] / 2
    H.cilindro((-ab - .06, 0, 0), (ab + .06, 0, 0), .022, col, ns)
    for z in (-sp, sp):
        H.caja(0, yc - .012, z, 2 * ca, .026, .034, 'grafito', bisel=.004 if c else 0)
        H.caja(0, yc - .036, z, 2 * ca + .06, .022, .042, 'aluminio')
        for x in (-1, 1):
            pq = [(x * ca, yc - .018, z), (x * (ca + (me - ca) * .45), yc - .045, z), (x * (ca + (me - ca) * .82), yc - .12, z), (x * me, yc - .24, z)]
            H.tubo(pq, .013, 'aislador_gris' if d.get('estrecho') else col, 6 if c else 3)
            if c:
                H.cilindro((x * ab, .02, z * .55), (x * ab, yc - .045, z), .018, col, 6)
    for x in (-1, 1):
        H.caja(x * (ca + .02), yc - .045, 0, .03, .02, 2 * sp, col)
        if c:
            H.tubo([(x * ab, -.03, 0), (x * (ab + .08), .0, s * .06), (x * ab, .09, s * .05)], .008, 'cobre', 4)
    return dict(base=B, brazo=I, antebrazo=U, mesilla=H), q


def pantografo(tipo='dsa200', base=3.95, contacto=5.28, subido=True, nivel='cerca', sentido=1, alto_aislador=.16):
    """El mismo pantógrafo en una sola malla fija, subido o plegado."""
    if tipo == 'rombo':
        return _rombo(base, contacto, subido, nivel)
    p, d = pantografo_articulado(tipo, base, contacto, nivel, sentido, alto_aislador)
    a1, a2, K, H = panto_postura(d, 1. if subido else 0.)
    m = Malla().añadir(p['base'])
    for n, a, q in (('brazo', a1, d['A']), ('antebrazo', a2, K), ('mesilla', 0, H)):
        m.añadir(Malla().añadir(p[n]).girar('x', -math.degrees(a)).mover(0, q[1], q[0]))
    return m


def _rombo(base, contacto, subido, nivel):
    """Pantógrafo de rombo (440, 269, 446 antiguos…)."""
    m = Malla()
    y0, col = base + .24, 'rojo'
    H = contacto - .10 if subido else y0 + .22
    L1 = L2 = 1.35
    sep = .42
    h = (H - y0) / 2
    dz = math.sqrt(max(.01, L1 ** 2 - h ** 2))
    n = 6 if nivel == 'cerca' else 3
    for s in (-1, 1):
        for x in (-1, 1):
            m.cilindro((x * .48, y0, s * sep), (x * .40, y0 + h, s * (sep + dz)), .022, col, n)
            m.cilindro((x * .40, y0 + h, s * (sep + dz)), (x * .34, H, s * .10), .016, col, n)
        if nivel == 'cerca':
            m.cilindro((-.48, y0, s * sep), (.40, y0 + h, s * (sep + dz)), .010, col, 5)
            m.cilindro((-.40, y0 + h, s * (sep + dz)), (.40, y0 + h, s * (sep + dz)), .016, col, 6)
            m.cilindro((-.55, y0, s * sep), (.55, y0, s * sep), .032, 'gris_oscuro', 8)
            for x in (-1, 1):
                m.caja(x * .55, y0 - .04, s * .4, .06, .06, .9, col, bisel=.01)
                m.añadir(aislador((x * .55, base, s * .72), (x * .55, y0 - .06, s * .72), .06, 3))
    for z in (-.10, .10):
        m.caja(0, H + .05, z, 1.06, .03, .05, 'grafito')
        for x in (-1, 1):
            m.tubo([(x * .53, H + .045, z), (x * .75, H, z), (x * .975, H - .16, z)], .014, col, n)
    return m


# ---------------------------------------------------------------------------
def carena(piel, z0, z1, ancho, alto, rampa=(1.2, .5), hombro=.18, mat='carroceria:techo', caida=.0, nivel='cerca', y_base=None, abombado=.02):
    """Carenado liso de techo que nace de la propia sección: rampas suaves en
    los extremos y costados tumbados. Sirve para climatización y pantógrafos."""
    m = Malla()
    t = np.linspace(0, 1, 2001)
    q = piel.seccion(t)
    q = q[np.argmax(q[:, 1] > q[:, 1].max() - 1.2):]
    ord_ = np.argsort(q[:, 0])
    techo = lambda x: np.interp(np.abs(x), q[ord_, 0], q[ord_, 1])
    n = {'cerca': 7, 'medio': 3, 'lejano': 2}[nivel]
    f = np.linspace(0, 1, n)
    s = f * f * (3 - 2 * f) if nivel != 'lejano' else f
    est = [(z0 + rampa[0] * a, b) for a, b in zip(f, s)] + [(z1 - rampa[1] * a, b) for a, b in zip(f[::-1], s[::-1])]
    w = ancho / 2
    P = []
    for z, h in est:
        e = w - .0
        i = w - hombro * (.35 + .65 * h)
        xs = np.array([-e, -i, -i * .5, 0, i * .5, i, e])
        base = techo(xs) if y_base is None else np.full(7, y_base)
        cima = techo(w * .5) + alto * h + abombado * np.array([0, 0, .75, 1, .75, 0, 0]) * h
        ys = np.array([base[0] - .015, max(base[1] + .004, cima[1]) if h > .02 else base[1] + .004, *(np.maximum(base[2:5] + .004, cima[2:5])), 0, base[6] - .015])
        ys[5] = ys[1]
        P.append(np.c_[xs, ys, np.full(7, z)])
    P = np.concatenate(P)
    i, j = np.meshgrid(np.arange(len(est) - 1), np.arange(6), indexing='ij')
    i, j = i.ravel(), j.ravel()
    a, b, c, d = i * 7 + j, i * 7 + j + 1, (i + 1) * 7 + j + 1, (i + 1) * 7 + j
    F = np.concatenate([np.stack([a, c, b], 1), np.stack([a, d, c], 1)])
    return m.poner(P, F, mat, angulo=38)


def caja_techo(z, largo, ancho, alto, y, mat='gris_equipo', rejas=0, ventiladores=0, nivel='cerca', bisel=.03, techo_mat=None):
    """Equipo de techo a la vista: cofre con rejillas laterales y ventiladores.
    y = altura de la base; z = centro."""
    m = Malla()
    if nivel != 'cerca':
        return m.caja(0, y + alto / 2, z, ancho, alto, largo, mat)
    m.caja(0, y + alto / 2, z, ancho, alto, largo, mat, bisel=bisel)
    m.caja(0, y + alto + .006, z, ancho * .94, .012, largo * .96, techo_mat or mat, bisel=.004)
    for i in range(rejas):
        zz = z - largo / 2 + largo * (i + .5) / rejas
        a = largo / rejas * .8
        for s in (-1, 1):
            m.rejilla((s * (ancho / 2 + .003), y + alto * .18, zz - a / 2), (0, 0, a), (0, alto * .62, 0), (s, 0, 0), max(3, int(alto / .05)), 'gris_oscuro', 'negro', .012, .010, mat)
    for i in range(ventiladores):
        zz = z - largo / 2 + largo * (i + .5) / ventiladores
        r = min(ancho * .33, largo / ventiladores * .40)
        yy = y + alto + .012
        # Aro con fondo, siete palas inclinadas dentro y rejilla de protección encima.
        m.torno([(r * .93, .004), (r * .93, .088), (r, .094), (r * 1.05, .086), (r * 1.09, .012), (r * 1.13, 0)][::-1], 'y', (0, yy, zz), 'gris_equipo', 24)
        m.torno([(0, .005), (r * .935, .005)][::-1], 'y', (0, yy, zz), 'negro', 24)
        for k in range(7):
            a = 2 * math.pi * k / 7 + .3 * i
            u, w = np.array([math.cos(a), 0, math.sin(a)]), np.array([-math.sin(a), 0, math.cos(a)])
            c = np.array([0, yy + .038, zz])
            q = [c + u * r * .2 - w * r * .07 + (0, .016, 0), c + u * r * .89 - w * r * .2 + (0, .022, 0),
                 c + u * r * .89 + w * r * .17 - (0, .022, 0), c + u * r * .2 + w * r * .07 - (0, .016, 0)]
            m.cuadro([tuple(p) for p in q], 'gris_bogie', doble=True)
        m.torno([(0, .07), (r * .2, .066), (r * .23, .02)][::-1], 'y', (0, yy, zz), 'gris_oscuro', 12)
        for k in range(4):
            m.caja(0, yy + .089, zz, 2 * r * .97, .005, .008, 'acero_oscuro', giro=(0, 45. * k, 0))
        for q in (.42, .62, .82):
            m.torno([(r * q - .005, .086), (r * q, .093), (r * q + .005, .086)][::-1], 'y', (0, yy, zz), 'acero_oscuro', 24)
    return m


def resistencias(z, largo, ancho, alto, y, nivel='cerca', mat='gris_oscuro'):
    """Cofre de resistencias de frenado: chapa perforada y elementos visibles."""
    m = Malla()
    if nivel != 'cerca':
        return m.caja(0, y + alto / 2, z, ancho, alto, largo, mat)
    m.caja(0, y + .03, z, ancho, .06, largo, 'gris_equipo', bisel=.01)
    m.caja(0, y + alto - .02, z, ancho, .04, largo, 'gris_equipo', bisel=.01)
    n = max(4, int(largo / .16))
    for i in range(n):
        zz = z - largo / 2 + largo * (i + .5) / n
        m.caja(0, y + alto / 2, zz, ancho * .92, alto * .7, .05, 'oxido')
    for s in (-1, 1):
        for zz in (z - largo / 2 + .03, z, z + largo / 2 - .03):
            m.caja(s * (ancho / 2 - .02), y + alto / 2, zz, .04, alto - .06, .05, 'gris_equipo')
    return m


def antena(z, y, tipo='aleta', x=0., mat='negro'):
    """Antenas de techo: 'aleta' (tiburón), 'seta' (GPS), 'varilla' (tren-tierra)."""
    m = Malla()
    if tipo == 'aleta':
        m.prisma([(z - .10, y - .01), (z + .13, y - .01), (z + .12, y + .05), (z + .07, y + .14), (z + .02, y + .15), (z - .06, y + .05)], 'x', x - .018, x + .018, mat, bisel=.008)
    elif tipo == 'seta':
        m.torno([(.0, .055), (.05, .05), (.075, .03), (.08, 0)][::-1], 'y', (x, y, z), 'blanco', 14, angulo=60)
    else:
        m.cilindro((x, y - .01, z), (x, y + .05, z), .035, 'gris_claro', 10, bisel=.006)
        m.cilindro((x, y + .05, z), (x, y + .34, z), .010, 'negro', 6)
    return m


def linea_techo(puntos, r=.018, soportes=1.2, base=None, mat='gris_equipo'):
    """Cable o tubo de alta tensión por el techo, con aisladores de apoyo."""
    m = Malla()
    P = np.asarray(puntos, float)
    m.tubo(P, r, mat, 7)
    if base is not None:
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        for s in np.arange(.2, L[-1], soportes):
            p = [np.interp(s, L, P[:, i]) for i in range(3)]
            m.añadir(aislador((p[0], base, p[2]), (p[0], p[1] - r, p[2]), .05, 3))
    return m
