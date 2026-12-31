"""Escalera mecánica y pasillo rodante.

Medidas: ficha «Schindler 9300 Advanced Edition, type 10, 30°-K y 35°-K» (dibujos
de planificación, 2007) y EN 115-1. Aspecto: escaleras de Llamaquique, Sants y
El Prat (Commons). El objeto sube hacia −z: quien va a subir lo ve desde +z.

Se trabaja en el alzado (s, y), con s = avance horizontal hacia arriba, y z = −s.
s = 0 es el punto de trabajo de abajo (o de arriba en la cabeza): donde la línea
de peldaños inclinada corta el suelo.
"""
import math
import numpy as np
from vertical_nucleo import Pieza, R, _u, arco, barrido, caja, cuadro, disco, espejo, gira, marco, mueve, prisma, subdivide, torno, tubo

NEGRO = [.045, .045, .048]          # goma del pasamanos, zócalo y tapas: multiplica a «acero-pintado»
AMARILLO = [2.3, 1.25, .035]
ROJO = [2., .06, .05]
ALZADO = marco((0, 0, 0), (0, 0, -1), (0, 1, 0))          # contornos (s, y), grueso hacia +x

# --- ficha ---------------------------------------------------------------
PEL = 1.0                           # A: ancho de peldaño
PASO = .400                         # paso de la cadena; contrahuella = PASO·sen(ángulo) = 0,200 a 30° y 0,229 a 35°
C_PAS = 1.238                       # C: entre ejes de pasamanos (B = 1,158 entre caras)
D_TOT = 1.540                       # D: ancho total
ALTO_B = 1.000                      # altura de balaustrada en los embarques
B_INC = .886                        # ídem en el tramo inclinado, a escuadra
B_BAJO = -.947                      # fondo de la celosía a escuadra
APOYO = {30: (2.239, 2.492), 35: (2.273, 2.552)}           # del punto de trabajo al apoyo, abajo y arriba
VUELO = .449                        # del apoyo a la punta de la balaustrada
PEINE = .62                         # de la punta de la balaustrada a la raíz del peine (EN 115: ≥ 0,60)
R_BAJO, R_ALTO = 1.0, 1.5           # radios de transición de los peldaños
LT = 1.2                            # módulo de tramo, a lo largo de la rampa
EMP_PIE, EMP_CAB = 2.0, .9          # del punto de trabajo al empalme con el tramo, en horizontal
PLACA = .006                        # la placa de piso y el peldaño llano quedan 6 mm sobre el pavimento


def _pts(*l):
    r = [np.atleast_2d(np.asarray(a, float)) for a in l]
    r = np.concatenate(r)
    return r[np.concatenate([[True], np.linalg.norm(np.diff(r, axis=0), axis=1) > 1e-6])]


def S(p, x=0.):
    """(s, y) → (x, y, z)."""
    p = np.atleast_2d(np.asarray(p, float))
    return np.stack([np.full(len(p), x), p[:, 1], -p[:, 0]], 1)


def quiebro(a, o, b, r, n):
    """Curva de radio r que redondea el ángulo a-o-b."""
    a, o, b = (np.asarray(q, float) for q in (a, o, b))
    u, v = _u(a - o), _u(b - o)
    ang = math.acos(max(-1, min(1, u @ v)))
    d = r / math.tan(ang / 2)
    c = o + _u(u + v) * r / math.sin(ang / 2)
    p, q = o + u * d - c, o + v * d - c
    a0, a1 = math.atan2(p[1], p[0]), math.atan2(q[1], q[0])
    a1 = a0 + (a1 - a0 + math.pi) % (2 * math.pi) - math.pi
    t = np.linspace(a0, a1, n + 1)
    return c + r * np.stack([np.cos(t), np.sin(t)], 1)


def linea_pasos(ang, extremo, donde, n=10):
    """Línea de narices de los peldaños en el módulo de pie o de cabeza."""
    d = np.array([math.cos(R(ang)), math.sin(R(ang))])
    if donde == 'pie':
        return _pts([extremo, 0], quiebro([extremo, 0], [0, 0], d * 9, R_BAJO, n), d * EMP_PIE / d[0])
    return _pts(-d * EMP_CAB / d[0], quiebro(-d * 9, [0, 0], [extremo, 0], R_ALTO, n), [extremo, 0])


def linea_pasamanos(ang, donde, n=1.):
    """Cara superior del pasamanos, del hueco de entrada al empalme (o al revés)."""
    t = R(ang)
    d = np.array([math.cos(t), math.sin(t)])
    nor = np.array([-d[1], d[0]])
    f = (APOYO[ang][0] if donde == 'pie' else APOYO[ang][1]) - VUELO
    r = .42
    k = lambda v: max(2, round(v * n))                                    # noqa: E731
    cor = (ALTO_B - B_INC / d[0]) / math.tan(t)                           # donde se cortan la línea llana y la inclinada
    if donde == 'pie':
        c = (-f + r, ALTO_B - r)
        lazo = arco(c, r, 250, 90, k(22))                                  # de la entrada, por delante, hacia arriba
        ent = lazo[0] + np.array([math.cos(R(-20)), math.sin(R(-20))]) * .27
        return _pts(ent, lazo, quiebro([-f + r, ALTO_B], [cor, ALTO_B], [cor + d[0] * 9, ALTO_B + d[1] * 9], 1.5, k(8)), d * EMP_PIE / d[0] + nor * B_INC)
    c = (f - r, ALTO_B - r)
    lazo = arco(c, r, 90, -70, k(22))
    ent = lazo[-1] + np.array([-math.cos(R(20)), -math.sin(R(20))]) * .27
    return _pts(-d * EMP_CAB / d[0] + nor * B_INC, quiebro([cor - d[0] * 9, ALTO_B - d[1] * 9], [cor, ALTO_B], [f - r, ALTO_B], 2.3, k(8)), lazo, ent)


def desplaza(c, b):
    """Paralela a una línea (s, y) a distancia b hacia arriba."""
    e = _u(np.diff(c, axis=0))
    t0, t1 = np.concatenate([e[:1], e]), np.concatenate([e, e[-1:]])
    n0, n1 = np.stack([-t0[:, 1], t0[:, 0]], 1), np.stack([-t1[:, 1], t1[:, 0]], 1)
    m = n0 + n1
    return c + m * (2 * b / np.maximum(np.einsum('ij,ij->i', m, m), .3))[:, None]


# --- secciones (x desde el eje, b sobre la línea de narices) ----------------
PASAMANOS = [
    np.array([(.017, -.0262), (.030, -.0278), (.0375, -.0245), (.0402, -.0165), (.0393, -.0085), (.0345, -.0025), (.024, -.0002), (0, .0006)]),
    np.array([(.020, -.027), (.0385, -.022), (.0385, -.006), (.024, 0)]),
    np.array([(.040, -.027), (.040, 0)])]
GUIA = np.array([(-.0205, -.030), (-.0205, -.046), (-.012, -.052), (.012, -.052), (.0205, -.046), (.0205, -.030)])[::-1]
FORRO = [                                                                   # forro interior: del zócalo al vidrio
    np.array([(.5045, .096), (.5045, .104), (.5065, .114), (.512, .126), (.521, .137), (.586, .187), (.598, .1935), (.6085, .1955), (.6085, .19), (.60, .186), (.52, .125), (.509, .096)]),
    np.array([(.5045, .096), (.5065, .114), (.521, .137), (.586, .187), (.6085, .1955), (.6085, .18), (.52, .10)]),
    np.array([(.5045, .096), (.521, .137), (.6085, .1955), (.6085, .15)])]
FORRO_EXT = [                                                              # del vidrio al costado
    np.array([(.6295, .19), (.6295, .1955), (.645, .1955), (.742, .1785), (.756, .173), (.765, .164), (.7695, .152), (.7695, .128), (.764, .128), (.764, .15), (.75, .168), (.64, .19)]),
    np.array([(.6295, .18), (.6295, .1955), (.742, .1785), (.765, .164), (.7695, .128), (.75, .128)]),
    np.array([(.6295, .15), (.6295, .1955), (.7695, .16), (.7695, .128)])]
GOMA_V = np.array([(.6085, .183), (.6085, .2015), (.6135, .2035), (.6245, .2035), (.6295, .2015), (.6295, .183)])
XV = C_PAS / 2                                                              # plano del vidrio


def _pas(n):
    a = PASAMANOS[n]
    b = a[::-1] * [-1, 1]
    q = np.concatenate([a, b[1:] if a[-1, 0] == 0 else b]) + [XV, 0]
    return q


def _recorta(c, a, b):
    """Quita a metros del principio y b del final de una línea."""
    def corta(c, d):
        L = np.linalg.norm(np.diff(c, axis=0), axis=1)
        i = 0
        while i < len(L) - 1 and d > L[i]:
            d -= L[i]
            i += 1
        return np.concatenate([[c[i] + (c[i + 1] - c[i]) * d / L[i]], c[i + 1:]])
    if a:
        c = corta(c, a)
    if b:
        c = corta(c[::-1], b)[::-1]
    return c


def _entre(c, s0, s1, eje=0):
    """Trozo de una línea entre dos valores de s."""
    c = c if c[0, eje] < c[-1, eje] else c[::-1]
    y0, y1 = np.interp([s0, s1], c[:, eje], c[:, 1 - eje])
    m = c[(c[:, eje] > s0 + 1e-6) & (c[:, eje] < s1 - 1e-6)]
    return np.concatenate([[[s0, y0]], m, [[s1, y1]]])


def balaustre(p, n, pasos, pasam, zocalo=True):
    """Todo lo que corre a lo largo: zócalo, forros, goma, guía y pasamanos (los dos lados)."""
    junta = .0012 if n == 0 else 0
    pr = _recorta(pasos, junta, junta)
    p.ambos(barrido(FORRO[n], S(pr)), 'aluminio', liso=50, tex=None)
    p.ambos(barrido(FORRO_EXT[n], S(pr)), 'aluminio', liso=50)
    if zocalo and n < 2:
        z = np.array([(.5045, -.10), (.5075, -.10), (.5075, .097), (.5045, .097)])
        p.ambos(barrido(z, S(pasos), tapas=n == 0), 'acero-pintado', tinte=NEGRO)
        if n == 0:                                                         # cepillo de seguridad: portacerdas y cerdas
            p.ambos(barrido(np.array([(.4985, .044), (.5046, .041), (.5046, .067), (.5005, .066)]), S(pr)), 'aluminio')
            p.ambos(barrido(np.array([(.476, .0495), (.4988, .046), (.4988, .062), (.476, .0535)]), S(pr)), 'acero-pintado', tinte=NEGRO, liso=20)
    if n == 0:
        p.ambos(barrido(GOMA_V, S(pr)), 'acero-pintado', tinte=NEGRO)
    p.ambos(barrido(GUIA + [XV, 0], S(pasam), tapas=n == 0), 'acero-inox') if n < 2 else None
    p.ambos(barrido(_pas(n), S(pasam)), 'acero-pintado', tinte=NEGRO, liso=60, pieza='pasamanos')


def vidrio(p, n, contorno, bisel=True):
    """Hoja templada de 10 mm: una lámina y su canto verdoso."""
    c = np.asarray(contorno, float)
    from vertical_nucleo import _triangula, _anillo
    import shapely
    c = _anillo(c)
    if not shapely.LinearRing(c).is_ccw:
        c = c[::-1]
    P = S(c, XV)
    F = _triangula(c)
    p.ambos((P, F, c), 'vidrio', ao=False)
    if n == 0:
        o, u, v, w = ALZADO
        q = np.concatenate([c, c[:1]])
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
        A, B = S(q, XV - .005), S(q, XV + .005)
        k = np.arange(len(c))
        m = len(q)
        F = np.concatenate([np.stack([k, k + 1, k + 1 + m], 1), np.stack([k, k + 1 + m, k + m], 1)])
        p.ambos((np.concatenate([A, B]), F, np.concatenate([np.stack([L, 0 * L], 1), np.stack([L, 0 * L + .01], 1)])), 'vidrio-mate',
                tinte=[.42, .70, .58], ao=False)


def panel_lateral(p, n, contorno, x=None, juntas=()):
    """Costado de acero: chapa de 2 mm con aristas matadas."""
    x = x or D_TOT / 2 - .0005
    g = prisma(contorno, x - .012, x, ALZADO, bisel=.0015 if n == 0 else 0)
    p.ambos(subdivide(g, .45) if n == 0 else g, 'acero-inox', liso=50)


def tornillo(p, pos, eje='y', r=.0055, sentido=1, mat='acero-inox', lado=True):
    g = disco(r, .0022, 10, .0009, eje='y')
    if eje == 'x':
        g = gira(g, 'z', -90 * sentido)
    elif eje == 'z':
        g = gira(g, 'x', 90 * sentido)
    g = mueve(g, *pos)
    (p.ambos if lado else p.mete)(g, mat)


def _entrada(p, n, pasam, donde, f):
    """Tapa moldeada donde se mete el pasamanos, con su collarín."""
    k = 1 if donde == 'cabeza' else -1                                       # hacia fuera del recorrido
    a = lambda s: k * (f - s)                                                # noqa: E731  s medida desde la punta hacia dentro
    m = 5 if n == 0 else 2
    sil = _pts([a(.385), -.03], [a(.385), .085], [[a(.385 + .15 * (1 - math.cos(t))), .085 + .118 * math.sin(t)] for t in np.linspace(0, math.pi / 2, m + 1)[1:]],
               [a(.70), .2055], [a(.70), -.03])
    if n < 2:
        g = prisma(sil, .5015, .7725, ALZADO, bisel=.014 if n == 0 else .010)
        p.ambos(g, 'acero-pintado', tinte=NEGRO, liso=55)
    else:
        p.ambos(prisma(sil, .5015, .7725, ALZADO), 'acero-pintado', tinte=NEGRO)
    if n == 0:
        q = pasam if donde == 'pie' else pasam[::-1]
        e = _u(q[0] - q[1])                                                  # sentido de entrada
        c = q[0] - e * .155
        nor = np.array([-e[1], e[0]]) * k                                    # perpendicular, hacia arriba
        nor = nor if nor[1] > 0 else -nor
        o = S(c + nor * .013, XV)[0]
        u, v = np.array([1., 0, 0]), np.array([0, nor[1], -nor[0]])
        mr = (o, u, v, np.cross(u, v))
        ext = [(-.058, -.034), (.058, -.034), (.058, .034), (-.058, .034)]
        ov = [(math.cos(t) * .047, math.sin(t) * .022) for t in np.linspace(0, 2 * math.pi, 13)[:-1]]
        del ext
        g = prisma([(math.cos(t) * .060, math.sin(t) * .034) for t in np.linspace(0, 2 * math.pi, 21)[:-1]], -.05, .05, mr, huecos=[ov], bisel=.005)
        p.ambos(g, 'acero-pintado', tinte=NEGRO, liso=50)


def _placa(p, n, x0, x1, s0, s1, y=PLACA):
    """Placa de piso: lamas de aluminio estriado de 20 cm con junta de goma y marco."""
    k = max(1, round(abs(s1 - s0) / .198))
    b = np.linspace(s0, s1, k + 1)
    if n == 0:
        p.mete(caja(x0, x1, y - .02, y - .0035, -s1, -s0), 'acero-pintado', tinte=NEGRO, liso=20)
        for a, c in zip(b[:-1], b[1:]):
            p.mete(caja(x0 + .001, x1 - .001, y - .015, y, -c + .0035, -a - .0035, .001), 'aluminio-placa', liso=20)
    else:
        p.mete(cuadro((x0, y, -s0), (x1, y, -s0), (x1, y, -s1), ((x0, -s0), (x1, -s0), (x1, -s1), (x0, -s1))), 'aluminio-placa')


def _peine(p, n, s, sentido):
    """Placa de peine y dientes. s: raíz; sentido +1 si los dientes miran hacia +s (abajo)."""
    a = s - sentido * .225
    lo, hi = min(a, s), max(a, s)
    if n < 2:
        q = np.array([(a, -.02), (a, PLACA), (s - sentido * .055, PLACA + .0035), (s, PLACA + .001), (s, -.02)])
        p.mete(prisma(q if sentido > 0 else q[::-1], -.5015, .5015, ALZADO), 'aluminio', liso=20)
    else:
        p.mete(cuadro((-.5015, PLACA, -lo), (.5015, PLACA, -lo), (.5015, PLACA, -hi)), 'aluminio')
    if n == 0:
        P, F, U = [], [], []
        m = 109
        for i in range(m):
            x = -.5 + (i + 1) * 1. / (m + 1)
            w0, w1 = .0021, .0010
            y0, y1 = PLACA + .001, PLACA - .0075
            s1 = s + sentido * .034
            k = len(P)
            P += [(x - w0, y0, -s), (x + w0, y0, -s), (x + w1, y1, -s1), (x - w1, y1, -s1), (x - w0, -.012, -s), (x + w0, -.012, -s)]
            U += [(x - w0, 0), (x + w0, 0), (x + w1, .03), (x - w1, .03), (x - w0, .01), (x + w0, .01)]
            f = [(0, 1, 2), (0, 2, 3), (0, 3, 4), (1, 5, 2)]
            F += [tuple(k + j for j in (t if sentido > 0 else t[::-1])) for t in f]
        p.mete((np.array(P), np.array(F), np.array(U)), 'aluminio', liso=20, ao=False)
        for i in range(5):                                                    # cinco peines con dos tornillos avellanados
            for d in (-.06, .06):
                p.mete(mueve(disco(.0048, .0008, 8, .0004), -.4 + .2 * i + d, PLACA + .0024, -(s - sentido * .075)), 'acero-inox')


def _pegatinas(p, donde, f, pasos):
    """Pictogramas de uso sobre el forro, seta de parada, llavín y disco del vidrio."""
    k = 1 if donde == 'cabeza' else -1
    s0, s1 = k * (f - .86), k * (f - 1.24)
    # cara plana del forro: de (.521, .137) a (.586, .187)
    e = _u(np.array([.065, .050]))
    nb = np.array([-e[1], e[0]]) * .0007
    a, b = np.array([.521, .137]) + e * .006 + nb, np.array([.586, .187]) - e * .006 + nb
    lo, hi = min(s0, s1), max(s0, s1)
    from vertical_lamina import zona
    u0, v0, u1, v1 = zona('pictos')
    for var in ('anterior', 'nueva'):
        u0, v0, u1, v1 = zona('pictos-' + var)
        # lado derecho (x > 0): quien entra lo lee desde dentro
        q = cuadro((a[0], a[1], -lo), (a[0], a[1], -hi), (b[0], b[1], -hi), ((u0, v0), (u1, v0), (u1, v1), (u0, v1)))
        p.mete(_haciadentro(q), 'pintura', tex='vertical', variante=var, ao=False)
        q = cuadro((-a[0], a[1], -hi), (-a[0], a[1], -lo), (-b[0], b[1], -lo), ((u0, v0), (u1, v0), (u1, v1), (u0, v1)))
        p.mete(_haciadentro(q), 'pintura', tex='vertical', variante=var, ao=False)
        u0, v0, u1, v1 = zona('disco-' + var)
        c = k * (f - .30), .60
        for x in (-1, 1):
            for cara in (-1, 1):                                             # se ve por los dos lados del vidrio
                xx = x * XV + cara * .0009
                th = np.linspace(0, 2 * np.pi, 25)[:-1]
                co, si = np.cos(th), np.sin(th)
                P = np.stack([np.full(24, xx), c[1] + .095 * si, -c[0] - cara * .095 * co], 1)
                U = np.stack([(u0 + u1) / 2 + co * (u1 - u0) / 2 * .985, (v0 + v1) / 2 + si * (v1 - v0) / 2 * .985], 1)
                F = np.stack([np.zeros(22, int), np.arange(1, 23), np.arange(2, 24)], 1)
                n = np.cross(P[1] - P[0], P[2] - P[0])
                p.mete((P, F if n[0] * cara > 0 else F[:, ::-1], U), 'pintura', tex='vertical', variante=var, ao=False)
    # seta de parada roja en su aro y llavín
    m = (np.array([.521, .137]) + np.array([.586, .187])) / 2
    g = [torno([(.024, 0), (.024, .003), (.021, .005), (.017, .005)], 20), torno([(.0155, .003), (.0155, .010), (.0125, .0135), (.006, .015), (0, .0152)], 20),
         torno([(.013, 0), (.013, .003), (.0115, .0042), (.0045, .0042), (.0045, .002), (0, .002)], 14)]
    col = [('acero-pintado', [1.9, 1.1, .05]), ('acero-pintado', ROJO), ('acero-inox', None)]
    for h, (mat, tin), d in zip(g, col, (0, 0, .062)):
        h = gira(h, 'z', math.degrees(math.atan2(e[1], e[0])))
        h = mueve(h, m[0], m[1], -k * (f - .80 + d))
        p.mete(h if k < 0 else espejo(h), mat, tinte=tin, liso=50)


def _haciadentro(g):
    """Orienta un cuadro para que su cara mire hacia el eje y hacia arriba."""
    P, F, U = g
    n = np.cross(P[F[0][1]] - P[F[0][0]], P[F[0][2]] - P[F[0][0]])
    return (P, F, U) if n[1] > 0 else (P, F[:, ::-1], U)


def extremo(ang=30, donde='pie', n=0):
    """Módulo de embarque: placa, peine, balaustrada con su lazo y arranque de la rampa."""
    p = Pieza()
    f = (APOYO[ang][0] if donde == 'pie' else APOYO[ang][1]) - VUELO          # punta de la balaustrada
    k = -1 if donde == 'pie' else 1
    tg = math.tan(R(ang))
    d = np.array([math.cos(R(ang)), math.sin(R(ang))])
    nor = np.array([-d[1], d[0]])
    detalle = (1., .5, .25)[n]
    lin = linea_pasos(ang, k * (f - .69), donde, max(2, round(10 * detalle)))
    pas = linea_pasamanos(ang, donde, detalle)
    balaustre(p, n, lin, pas)
    # --- vidrios ---
    alto = desplaza(pas, -.034)
    bajo = desplaza(lin, .185)
    if donde == 'pie':
        i = int(np.argmin(alto[:, 0]))
        cor = [k * .42, .78, None]
        lz = alto[np.argmax(alto[:, 1] > .175) if alto[0, 1] < .175 else 0:]    # sin lo que va dentro de la tapa
        lz = lz[lz[:, 1] > .17]
        sup, luz = lz[np.argmin(lz[:, 0]):], lz[:np.argmin(lz[:, 0]) + 1]
        rec = [(-f + .5, cor[0]), (cor[0], cor[1]), (cor[1], None)]
        for a, b in rec:
            a0 = a + .0015
            if a == rec[0][0]:
                b0 = b - .0015
                t = _entre(sup, float(sup[0, 0]), b0)
                y = float(np.interp(b0, bajo[:, 0], bajo[:, 1]))
                vidrio(p, n, _pts(t, [b0, y], _entre(bajo, float(bajo[0, 0]), b0)[::-1], [lz[0, 0] + .03, .17], luz))
            elif b is not None:
                b0 = b - .0015
                vidrio(p, n, _pts(_entre(bajo, a0, b0), _entre(sup, a0, b0)[::-1]))
            else:
                vidrio(p, n, _pts(_entre(bajo, a0, bajo[-1, 0] - .0013), _entre(sup, a0, sup[-1, 0] - .0013)[::-1]))
        del i
    else:
        lz = alto[alto[:, 1] > .17] if True else alto
        j = int(np.argmax(lz[:, 0]))
        sup, luz = lz[:j + 1], lz[j:]
        rec = [None, .10, .95]
        vidrio(p, n, _pts(_entre(bajo, bajo[0, 0] + .0013, .10 - .0015), _entre(sup, sup[0, 0] + .0013, .10 - .0015)[::-1]))
        a0 = .10 + .0015
        t = _entre(sup, a0, float(sup[-1, 0]))
        vidrio(p, n, _pts(_entre(bajo, a0, float(bajo[-1, 0])), [lz[-1, 0] - .03, .17], luz[::-1], t[::-1]))
    # --- costado, fondo y testero ---
    ext = desplaza(lin, .134)
    if donde == 'pie':
        e = d * EMP_PIE / d[0]
        q0, q1 = e + nor * .134, e + nor * B_BAJO
        corte = -B_BAJO / d[1]                                               # s donde el fondo sale del suelo
        a = _entre(ext, -f + .70, .5)
        panel_lateral(p, n, _pts([-f + .70, -.03], [.497, -.03], a[::-1]))
        panel_lateral(p, n, _pts([.501, -.03], [corte - .03 / tg, -.03], q1 - d * .002, q0 - d * .002, _entre(ext, .501, float(ext[-1, 0]) - .001)[::-1][1:]))
        g = prisma([(corte - .06, -.03), q1, q1 + nor * .02, (corte - .06 - .02, -.03)], -.766, .766, ALZADO)
        p.mete(g, 'chapa-blanca')
        testero = None
    else:
        a = -d * EMP_CAB / d[0]
        q0, q1 = a + nor * .134, a + nor * B_BAJO
        L = APOYO[ang][1] - .03
        k0 = np.array([(-1.05 + -B_BAJO / d[0]) / tg, -1.05])                 # donde el fondo inclinado se vuelve llano
        me = .75
        panel_lateral(p, n, _pts(q1 + d * .002, k0, [me - .002, -1.05], [me - .002, .134], _entre(ext, float(ext[0, 0]) + .001, me - .002)[::-1][1:]))
        panel_lateral(p, n, _pts([me + .002, -1.05], [L, -1.05], [L, -.02], [f - .70, -.02], [f - .70, .134], [me + .002, .134]))
        p.mete(prisma(_pts(q1, k0, [L, -1.05], [L, -1.03], k0 + [-.01, .02], q1 + nor * .02), -.766, .766, ALZADO), 'chapa-blanca', liso=20)
        p.mete(caja(-.766, .766, -1.05, -.02, -L, -L + .012), 'chapa-blanca')
        testero = L
    del testero
    # --- embarque ---
    raiz = k * (f - PEINE)
    ap = APOYO[ang][0] if donde == 'pie' else APOYO[ang][1]
    borde, frente = k * (f - .37), k * ap
    _placa(p, n, -D_TOT / 2 - .02, D_TOT / 2 + .02, min(borde, frente), max(borde, frente))
    _placa(p, n, -.5005, .5005, min(borde, raiz - k * -.225), max(borde, raiz + k * .225)) if abs(borde - (raiz + k * .225)) > .02 else None
    _peine(p, n, raiz, -k)
    if n < 2:                                                                 # marco perimetral de la placa
        x = D_TOT / 2 + .02
        for s0, s1, x0, x1 in ((frente, frente + k * .022, -x - .022, x + .022),):
            p.mete(caja(x0, x1, -.02, PLACA + .001, -max(s0, s1), -min(s0, s1), .002 if n == 0 else 0), 'acero-inox')
        s0, s1 = sorted((borde + k * 0, frente))
        p.ambos(caja(x, x + .022, -.02, PLACA + .001, -s1, -s0, .002 if n == 0 else 0), 'acero-inox')
    _entrada(p, n, pas, donde, f)
    # --- luz verde bajo el peldaño, en la raíz del peine ---
    if n < 2:
        s0, s1 = sorted((raiz - k * .32, raiz - k * .50))
        p.mete(cuadro((-.49, -.13, -s0), (.49, -.13, -s0), (.49, -.13, -s1)), 'lampara', tinte=[.10, .55, .16], ao=False)
        p.mete(cuadro((-.52, -.33, -min(raiz, -k * .2) + 0), (.52, -.33, -min(raiz, -k * .2)), (.52, -.33, -max(raiz, -k * .2))), 'acero-pintado', tinte=NEGRO, ao=False)
    if n == 0:
        _pegatinas(p, donde, f, lin)
        # focos del peine en el zócalo y mordazas del vidrio
        for s in (raiz - k * .06, raiz - k * .16):
            p.ambos(caja(.5025, .506, .072, .086, -s - .022, -s + .022, .001), 'lampara', tinte=[.5, .5, .5], ao=False)
        for s in np.arange(f - .88, .3, -.42):
            for x in (-1, 1):
                g = gira(torno([(.017, 0), (.017, .004), (.0145, .006), (.005, .006), (.004, .0045), (0, .0045)], 16), 'z', -90 * x)
                p.ambos(mueve(g, XV + .005 * x, .245, -k * s), 'acero-inox', liso=50)
        for s in (f - .42, f - .66):
            tornillo(p, (.7725, .06, -k * s), 'x')
    return p


def tramo(n=0):
    """Módulo recto de rampa: 1,20 m a lo largo de la pendiente. Se monta girado y estirado."""
    p = Pieza()
    L = LT
    lin, pas = np.array([(0, 0), (L, 0.)]), np.array([(0, B_INC), (L, B_INC)])
    balaustre(p, n, lin, pas)
    vidrio(p, n, [(.0013, .185), (L - .0013, .185), (L - .0013, B_INC - .034), (.0013, B_INC - .034)])
    panel_lateral(p, n, [(.002, B_BAJO), (L - .002, B_BAJO), (L - .002, .134), (.002, .134)])
    p.mete(prisma([(.001, B_BAJO), (L - .001, B_BAJO), (L - .001, B_BAJO + .02), (.001, B_BAJO + .02)], -.766, .766, ALZADO, bisel=0), 'chapa-blanca')
    if n == 0:
        p.ambos(caja(.750, .7555, B_BAJO, .13, -.012, .012), 'acero-pintado', tinte=NEGRO)          # tapajuntas detrás de la junta
        for b in (B_BAJO + .06, -.45, .06):
            for s in (.03, L - .03):
                tornillo(p, (D_TOT / 2 - .0005, b, -s), 'x', r=.005)
        for s in (.09, L - .09):
            for x in (-1, 1):
                g = gira(torno([(.017, 0), (.017, .004), (.0145, .006), (.005, .006), (.004, .0045), (0, .0045)], 16), 'z', -90 * x)
                p.ambos(mueve(g, XV + .005 * x, .245, -s), 'acero-inox', liso=50)
    return p


def peldano(n=0):
    """Un peldaño. Nariz en el origen, mira a +z y la huella se mete hacia −z. Contrahuella curva de cadena."""
    p = Pieza()
    w, f = .4985, PASO - .003
    m = (7, 3, 1)[n]
    t = np.linspace(0, 36, m + 1)
    # la contrahuella sigue el arco que barre el canto trasero del peldaño de abajo
    cur = np.stack([PASO * (1 - np.cos(np.radians(t))), -PASO * np.sin(np.radians(t))], 1)
    y = PLACA
    xs = [-w, -w + .042, w - .042, w]
    zn = .020
    borde = (.05 if n < 2 else 0)
    for i in range(3):
        a, b = xs[i], xs[i + 1]
        lado = i != 1
        tin = AMARILLO if lado else None
        mat = 'pintura-estriada' if lado else 'aluminio-estriado'
        if n == 2 and lado:
            continue
        if n == 2:
            a, b = -w, w
        q = cuadro((a, y, -zn), (b, y, -zn), (b, y, -f), ((a, zn), (b, zn), (b, f), (a, f)))
        p.mete(q, mat, tinte=tin)
        q = cuadro((a, y, 0), (b, y, 0), (b, y, -zn), ((a, 0), (b, 0), (b, zn), (a, zn)))
        p.mete(q, 'pintura-estriada', tinte=AMARILLO)
        P = np.concatenate([np.stack([np.full(m + 1, x), cur[:, 1] + y, -cur[:, 0]], 1) for x in (a, b)])
        lv = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(cur, axis=0), axis=1))])
        U = np.concatenate([np.stack([np.full(m + 1, x), -lv], 1) for x in (a, b)])
        j = np.arange(m)
        F = np.concatenate([np.stack([j, j + 1, j + m + 2], 1), np.stack([j, j + m + 2, j + m + 1], 1)])
        p.mete((P, F, U), 'aluminio-estriado', tinte=[.62, .62, .62])
    del borde
    if n < 2:                                                               # canto trasero y costados
        p.mete(cuadro((w, y, -f), (-w, y, -f), (-w, y - .05, -f)), 'aluminio', tinte=[.5, .5, .5])
        c = np.concatenate([[(0, 0)], cur[1:], [(f, cur[-1, 1])], [(f, 0)]]) + [0, y]
        from vertical_nucleo import _triangula
        import shapely
        c = c if shapely.LinearRing(c).is_ccw else c[::-1]
        p.ambos((S(c, w), _triangula(c), c), 'aluminio', tinte=[.45, .45, .45])
    return p
