#!/usr/bin/env python3
"""Maquetas ferroviarias españolas para los menús: 2000×1000, fondo liso, con el tercio izquierdo libre para datos.

    nice -n 5 python3 dioramas.py lineas              render final y webp en dist/red/media/dioramas
    python3 dioramas.py lineas --escala .5 --muestras 24      ensayo (no toca dist)
    python3 dioramas.py --hoja                         hoja con todo lo hecho

Cada escena es una función con su nombre. La maqueta se ve entera y nada sobresale de la peana.
Las plantas, casas, vía y trenes están en _maqueta.py; los edificios y la maquinaria, en _piezas.py.
"""
import argparse, os, sys, time
import numpy as np
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
SAL = os.path.join(AQUI, '..', '..', 'dist', 'red', 'media', 'dioramas'); TRAB = os.environ.get('DIORAMAS', '/tmp/claude-0/s/578459808714/scratchpad/dioramas')
W, H = 2000, 1000; FONDO = '#2a0c25'
LISTA = 'lineas obra deposito estaciones mercancias pueblos averia retos direccion rivales'.split(); AVERIAS = ['averia_lluvia', 'averia_nieve', 'averia_viento', 'averia_puerta', 'averia_senal']
TAM = {k: (1400, 900, 195) for k in AVERIAS}      # ancho, alto y KB como mucho; el resto, 2000×1000 y 250 KB
if '--hoja' not in sys.argv:
    from _maqueta import *  # noqa: F403
    from _piezas import *   # noqa: F403
    import bpy


def pinta(*q):
    """Mezcla de colores por pesos: pinta(base, (color, peso), …) con pesos en vectores."""
    C = np.broadcast_to(c(q[0]), np.shape(q[1][1]) + (3,)).copy()
    for k, w in q[1:]: w = np.clip(w, 0, 1)[..., None]; C = C * (1 - w) + c(k) * w
    return C


def prado(seco=.5):
    """Suelo y briznas de la España interior: verdes apagados y pajizos en manchas amplias."""
    def suelo(x, y, z, p): n = fbm(x * .06, y * .06, 3, 3); return pinta('#6a6a42', ('#8a8052', paso(.4, .62, n)), ('#a8925f', paso(.52, .76, fbm(x * .11, y * .11, 9, 3)) * (.4 + seco)), ('#96805f', paso(.6, 1.1, p)))
    def brizna(x, y): n = fbm(x * .06, y * .06, 3, 3); return pinta('#62693f', ('#857f4e', paso(.4, .62, n)), ('#b39c63', paso(.5, .74, fbm(x * .11, y * .11, 9, 3)) * (.4 + seco)))
    return suelo, brizna


def planta(alto, caja_, dens, vale, tipos, rng, esc=(1.5, 2.2), borde=3.5):
    """Arbolado disperso que deja libre el borde de la peana."""
    x0, x1, y0, y1 = caja_; P = sembrar(x0 + borde, x1 - borde, y0 + borde, y1 - borde, dens, vale, rng); n = []
    for p in P:
        if all(math.hypot(p[0] - a, p[1] - b) > 3.2 for a, b in n): n.append(p); bosque(tipos[rng.integers(len(tipos))], [p], alto, rng, esc)


def fuera(Q, r):
    """1 donde el punto queda a más de r de todos los (x, y) de Q."""
    Q = np.array([q[:2] for q in Q], float); return lambda x, y: (np.hypot(np.subtract.outer(x, Q[:, 0]), np.subtract.outer(y, Q[:, 1])).min(-1) > r).astype(float)


# ---- Escenas ---------------------------------------------------------------------------------------------------
def lineas():
    """AVE sobre un viaducto de sillería, entre un pueblo de Castilla y la boca de un túnel."""
    rng = np.random.default_rng(11); L = Lote(); X0, X1, Y0, Y1 = -40, 40, -19, 24; ZV = 13.4; K = (X0, X1, Y0, Y1)
    v = Via([(-46, -2.2, ZV), (-22, .2, ZV), (0, 3., ZV), (22, 6.2, ZV), (46, 10., ZV)]); rio = lambda y: -4 + 2.6 * np.sin(y * .12 + .6) + .1 * y; sb = v_s(v, 21.5); MT = v.marco(sb); pb, dn = MT[:3, 3], MT[:3, 1]
    casas = [(-32.5, 7.4, 8, 5.9, 8.4, 7.2), (-23.8, 8.6, 4, 6., 7.6, 7.), (-31.5, -11, 6, 5.7, 7.8, 6.6), (-22.6, -10.2, -6, 3.2, 6.6, 6)]
    def base(x, y):
        d, h = v.dist(x, y); n = fbm(x * .07, y * .07, 2, 3) - .5; izq = paso(-17, -24, x + 2.5 * n); q = (x - pb[0]) * dn[0] + (y - pb[1]) * dn[1]; der = paso(-5.5, 3, q + 2 * n); ladera = .42 + .58 * paso(-17, -5.5, y)
        z = 1.5 + n * 2. + np.maximum(izq * (ZV - 2.2), der * (ZV - 1 + 7.6 * paso(-2, 7, q) * (1 - .55 * paso(13, 24, y)))) * ladera + 5.5 * paso(10, 24, y) * (1 - izq) * (1 - der) * (.6 + n); w = np.abs(x - rio(y)); z = np.where(w < 11, z * paso(1.5, 11, w) + .05 - 1.2 * paso(3.6, 1.2, w), z)
        b = paso(6., 2.8, d) * np.maximum(izq, der) * paso(1., -.4, q); z = z * (1 - b) + (h - .85) * b; tp = (q > -.3) & (d < 7.5); return np.where(tp, np.maximum(z, h + 7.7 * paso(7.5, 4.6, d) * paso(-.3, .5, q)), z)
    alto = mesetas(base, [(a, b, 6.) for a, b, *_ in casas[:2]] + [(a, b, 5.4) for a, b, *_ in casas[2:]] + [(33, -8.6, 5.6), (-32, 17.4, 6), (-24, 17.4, 6)]); S_, B_ = prado()
    terreno(*K, 4, alto, lambda x, y, z, p: np.where((np.abs(x - rio(y)) < 4.8)[..., None], c('#a08f72'), pinta_sobre(pinta_sobre(S_(x, y, z, p), '#857a63', paso(1., 1.9, p) * (.3 + .6 * fbm(x * .25, y * .25, 6))), '#b5a382', paso(7.4, 6., np.min([np.hypot(x - a, y - b) for a, b, *_ in casas], 0)) * .9)), .3); zs = peana(L, *K, 4)
    # Río de resina
    y = np.linspace(Y0 - .02, Y1, 140); u = np.linspace(-1, 1, 19); V = np.stack([rio(y)[:, None] + u * 3.4, np.repeat(y[:, None], 19, 1), .28 + .03 * (fbm(rio(y)[:, None] * 2 + u * 6, y[:, None] * .8, 1) - .5)], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(139), np.arange(18), indexing='ij'); k = i * 19 + j; q = np.abs(np.tile(u, 140)); L.mas('agua', (V, [np.stack([k, k + 1, k + 20, k + 19], -1).reshape(-1, 4)]), pinta('#27464a', ('#5c7a70', paso(.5, .95, q)))); xf = rio(np.array([Y0]))[0] + np.linspace(-1, 1, 24) * 3.4; zb = np.minimum(alto(xf, np.full(24, Y0)), .27); L.mas('agua', (np.r_[np.c_[xf, np.full(24, Y0 - .03), np.full(24, .29)], np.c_[xf, np.full(24, Y0 - .03), zb - .05]], [np.array([[i + 24, i + 25, i + 1, i] for i in range(23)])]), np.r_[np.repeat([c('#5c7a70')], 24, 0), np.repeat([c('#1b3438')], 24, 0)])
    rocas(L, [(rio(t) + s * rng.uniform(2.9, 4.4), t) for t in np.arange(Y0 + 1, Y1 - .5, .7) for s in (-1, 1)], alto, rng, (.25, .9), '#8f8777')
    viaducto(L, v, v_s(v, -21), v_s(v, 18), 4, alto, ZV, rng); via(L, v, v_s(v, X0 + .25), sb + 14, rng=rng); boca_tunel(L, MT @ T(0, 0, -.85), rng, aletas=False); catenaria(L, v, np.linspace(v_s(v, X0 + 2.2), sb - 2.2, 4), -1); tren('s112', 'ave-nueva', v, v_s(v, -15.5), 4)
    for x, yc, g, h, w, d in casas: casa(L, T(x, yc, al(alto, x, yc) - .12) @ Rz(g), w, d, h, rng=rng)
    iglesia(L, T(-33.6, 17.4, al(alto, -28, 17.4) - .15) @ S(.84), rng, alto=15.5); ermita(L, T(33, -8.6, al(alto, 33, -8.6) - .1) @ Rz(-12), rng); libre = fuera([q[:2] for q in casas] + [(33, -8.6), (-33, 17.4), (-26, 17.4), (-22, 17.4)], 6.2); seco = lambda x, y: (v.dist(x, y)[0] > 4.) * (np.abs(x - rio(y)) > 4.8) * 1.; tunel = lambda x, y: ~(((x - pb[0]) * dn[0] + (y - pb[1]) * dn[1] < 2) & (v.dist(x, y)[0] < 8) & (x > 10))
    cerca = fuera([q[:2] for q in casas] + [(33, -8.6), (-33, 17.4), (-26, 17.4)], 5.1); hierba(alto, sembrar(X0 + .3, X1 - .3, Y0 + .3, Y1 - .3, 15, lambda x, y: cerca(x, y) * (v.dist(x, y)[0] > 2.9) * (np.abs(x - rio(y)) > 4.2) * (.55 + .5 * fbm(x * .3, y * .3, 4)), rng), B_, .34, 5, rng); hierba(alto, sembrar(15, X1 - .3, Y0 + .3, Y1 - .3, 26, lambda x, y: libre(x, y) * tunel(x, y) * (v.dist(x, y)[0] > 4) * (fbm(x * .2, y * .2, 4) > .42), rng), B_, .5, 5, rng)
    planta(alto, K, .05, lambda x, y: libre(x, y) * seco(x, y) * tunel(x, y) * (np.abs(x - rio(y)) > 9), ['encina', 'encina', 'roble', 'olivo'], rng, (1.1, 1.5)); planta(alto, K, .09, lambda x, y: seco(x, y) * (np.abs(x - rio(y)) < 9) * (np.abs(y - 3) > 6), ['chopo', 'chopo', 'roble'], rng, (1.4, 1.9))
    peñas = lambda x, y: libre(x, y) * tunel(x, y) * (v.dist(x, y)[0] > 4.5) * (np.abs(x - rio(y)) > 6) * (np.abs(alto(x + .5, y) - alto(x - .5, y)) + np.abs(alto(x, y + .5) - alto(x, y - .5)) > .75); rocas(L, sembrar(X0 + 1, X1 - 1, Y0 + 1, Y1 - 1, .35, peñas, rng), alto, rng, (.3, 1.5), '#8a7f6c')
    bosque('mata', sembrar(X0 + 2.2, X1 - 2.2, Y0 + 2.2, Y1 - 2.2, .34, lambda x, y: libre(x, y) * (v.dist(x, y)[0] > 3.2) * (np.abs(x - rio(y)) > 4.4) * tunel(x, y), rng), alto, rng, (.7, 1.5)); bosque('cipres', [(28.4, -5.4), (37.2, -6), (-28, 1.9)], alto, rng, (1.1, 1.3))
    for x, yc in ((-28.4, 4.1), (-27.9, 11.9), (-27, -7.2)): farola(L, T(x, yc, al(alto, x, yc)), 4.4, luz=False)
    for x, yc, g, po in ((-29.6, 3.6, 10, 'pie'), (-27.4, 3.3, -30, 'anda'), (-26.9, -7.8, 20, 'pie')): gente(L, T(x, yc, al(alto, x, yc)) @ Rz(g), rng, '#5a5048', '#3a3630', pose=po)
    L.cocer(); estudio(zs); camara((0, 2, 11), 139, -19, 19, 50, .664, .53, (4, 26), (-8, 2, 14))


def obra():
    """Viaducto de alta velocidad y túnel a medio construir, al amanecer."""
    rng = np.random.default_rng(21); L = Lote(); X0, X1, Y0, Y1 = -41, 41, -19, 24; ZV = 17.; K = (X0, X1, Y0, Y1); v = Via([(-48, -1.2, ZV), (-22, 1.2, ZV), (0, 4., ZV), (22, 7.2, ZV), (48, 11., ZV)]); sb = v_s(v, 23); MT = v.marco(sb); pb, dn = MT[:3, 3], MT[:3, 1]; pista = Via([(-44, -12.5, 0), (-20, -10.5, 0), (2, -8.4, 0), (14, -5, 0), (17.5, 2, 0)])
    def alto(x, y):
        d, h = v.dist(x, y); n = fbm(x * .07, y * .07, 12, 3) - .5; q = (x - pb[0]) * dn[0] + (y - pb[1]) * dn[1]; izq = paso(-27.5, -34, x + 2 * n); der = paso(-7, 2.6, q + 2 * n); lad = .5 + .5 * paso(-18, -5, y); z = 1.6 + n * 1.4 + np.maximum(izq * (ZV - 4), der * (ZV - 1 + 7.5 * paso(-2, 7, q) * (1 - .5 * paso(14, 24, y)))) * lad + 4.5 * paso(13, 24, y) * (1 - izq) * (1 - der); dp, _ = pista.dist(x, y); z = z + (1.5 - z) * paso(5., 2.8, dp) * (1 - paso(-9, -4, q)) * (1 - izq * .999 * (x < -34)) * np.where(x < -30, paso(-41, -30, x) * 0 + 1, 1)
        b = paso(7.5, 4.6, d) * izq; z = z * (1 - b) + (h - .15) * b; b = paso(8.5, 6., d) * paso(-9, -4.5, q) * paso(1., -.4, q); z = z * (1 - b) + (h - .2) * b; return np.where((q > -.2) & (d < 9), np.maximum(z, h + 8.8 * paso(9, 6.5, d) * paso(-.2, .6, q)), z)
    S_, B_ = prado(.6); q_ = lambda x, y: (x - pb[0]) * dn[0] + (y - pb[1]) * dn[1]; tajo = lambda x, y: np.maximum.reduce([paso(7.5, 4.5, pista.dist(x, y)[0] + 2 * fbm(x * .3, y * .3, 2)), paso(9.5, 7, v.dist(x, y)[0] + 2.5 * fbm(x * .2, y * .2, 5)) * (q_(x, y) < 3), paso(13, 10, np.hypot(x + 20, y + 8)) * .9]); gunita = lambda x, y: paso(12.5, 10.5, v.dist(x, y)[0] + 1.5 * fbm(x * .4, y * .4, 3)) * (q_(x, y) > -5.5) * (q_(x, y) < 4.5)
    terreno(*K, 4, alto, lambda x, y, z, p: pinta_sobre(pinta_sobre(pinta_sobre(S_(x, y, z, p), '#8f6f4e', paso(1., 1.8, p) * .7), '#a98a66', tajo(x, y) * (.8 + .2 * fbm(x * .5, y * .5, 3))), '#9a948a', gunita(x, y) * paso(.5, 1., p)), .28); zs = peana(L, *K, 4)
    boca_hormigon(L, MT @ T(0, 0, -.2), rng); suelo = lambda x, y: al(alto, x, y); a0 = v_s(v, X0 + .4); px = (-25.5, -12, 2.2, 15)
    for i, x in enumerate(px): M = v.marco(v_s(v, x)); z = suelo(M[0, 3], M[1, 3]) - .3; h = ZV - 2.5 - z; pila(L, M @ T(0, 0, z - ZV), h if i != 3 else h * .66, hecha=i != 3)
    tablero(L, v, a0, v_s(v, -9.)); cimbra(L, v, v_s(v, -8.2), v_s(v, .2), suelo, rng); E = v.marco(v_s(v, -34.5)); L.mas('hormigon', caja(10.5, 2.4, 6, .08), '#a79f93', E @ T(0, .6, -5.3))
    grua_torre(L, T(7.6, 14.4, suelo(7.6, 14.4) - .1), 31, 24, 28, 14, rng, carga='ferralla', cable=.2); grua_torre(L, T(-19.5, 14.2, suelo(-19.5, 14.2) - .1), 25, 21, 58, 11., rng, '#b5392a', 'cubilote', .16)
    pon = lambda f, x, y, g, *a: f(L, T(x, y, suelo(x, y) + .02) @ Rz(g), *a); pon(excavadora, 9.2, -12.5, 118, rng, '#c99a2e'); pon(volquete, 3.2, -8.9, -76, rng, '#d8d3c8'); pon(hormigonera, -9.3, -9.6, 102, rng); pon(caseta, -25.5, -13.8, 3); pon(caseta, -18.8, -13.9, 3, 6., False); pon(furgoneta, -31.8, -13.4, 80, '#e9e4da', '#5b064b')
    for t_, x, y, g in (('ferralla', -15.5, -3.9, 4), ('traviesas', -5.2, -14.6, 12), ('paneles', 1.3, -3.2, 30), ('tubos', 17.4, -13.8, 8), ('ferralla', .8, -14.6, 2), ('paneles', -20.4, -4.6, 8)): acopio(L, T(x, y, suelo(x, y)) @ Rz(g), t_, rng)
    monton(L, T(14.5, -9.6, suelo(14.5, -9.6) - .2), 2.5, rng, '#96734f')
    for x, y, g, p in ((-8.2, -6.6, 40, 'pie'), (-6.8, -6.9, -30, 'anda'), (5.8, -11.5, 80, 'saluda'), (-14.3, -6.6, 10, 'trabaja'), (-12.4, -5.9, 190, 'trabaja'), (2.4, -5.6, 30, 'pie'), (-21.7, -11., 0, 'anda'), (12.4, -3.4, 60, 'pie')): operario(L, T(x, y, suelo(x, y)) @ Rz(g), rng, p)
    for s, l, p in ((v_s(v, -14), 1.5, 'anda'), (v_s(v, -11.5), -2, 'trabaja'), (v_s(v, -5), 2.2, 'trabaja'), (v_s(v, -3), -1, 'pie'), (v_s(v, -28), 0, 'anda')): operario(L, v.marco(s, l, .02) @ Rz(rng.uniform(0, 360)), rng, p)
    [cono(L, T(x, y, suelo(x, y))) for x, y in ((-3.2, -11.9), (-.8, -11.6), (1.6, -11.5), (5.4, -6.2), (7.2, -5.4))]; fu = lambda x, y: (1 - np.clip(tajo(x, y) * 1.4, 0, 1)) * (gunita(x, y) < .3) * 1.
    gs = [(a, b) for a in np.linspace(-9.5, 9.5, 9) for b in (1.2, 2.6)]; hierba(alto, sembrar(X0 + .3, X1 - .3, Y0 + .3, Y1 - .3, 16, lambda x, y: fu(x, y) * (.5 + .5 * fbm(x * .3, y * .3, 4)), rng), B_, .36, 5, rng); bosque('mata', sembrar(X0 + 2.2, X1 - 2.2, Y0 + 2.2, Y1 - 2.2, .22, fu, rng), alto, rng, (.6, 1.4)); rocas(L, sembrar(X0 + 1.5, X1 - 1.5, Y0 + 1.5, Y1 - 1.5, .1, lambda x, y: fu(x, y) * 1., rng), alto, rng, (.3, 1.1), '#8a7f6c')
    planta(alto, K, .06, lambda x, y: fu(x, y) * (v.dist(x, y)[0] > 9) * ((y > 4) | (x > 24)), ['encina', 'pino', 'encina', 'roble'], rng, (1.2, 1.7)); L.cocer(); estudio(zs, (25, -52), 1.35, '#ffd9ae', .55); camara((0, 2, 12.6), 142, -19, 18, 50, .664, .55, (4, 26), (-6, 0, 10))


def deposito():
    """Cocheras y taller: cuatro series en vías paralelas ante la nave de ladrillo."""
    rng = np.random.default_rng(17); L = Lote(); X0, X1, Y0, Y1 = -39, 31, -19, 23; K = (X0, X1, Y0, Y1); ys = [13., 6.7, .4, -5.9]; yl = -13.2; xf = 7.; alto = lambda x, y: -.62 + .1 * fbm(x * .5, y * .5, 2) + 0. * np.asarray(x); rec = lambda y: Via([(-60, y, 0), (60, y, 0)], False); vs = [rec(y) for y in ys]; vl = rec(yl); S_, B_ = prado(.6); hierbajo = lambda x, y: np.maximum(paso(17.2, 19.5, y) * (x < 4), paso(-16.2, -17.6, y)) * 1.
    terreno(*K, 3, alto, lambda x, y, z, p: pinta_sobre(pinta('#8d857a', ('#736b62', fbm(x * .25, y * .9, 2, 3) * .8), ('#5d554e', paso(.6, .75, fbm(x * .12, y * .5, 8, 3)) * .6)), '#8a8052', hierbajo(x, y)), .35, z0=-1.1); zs = peana(L, *K, 3, -1.1, 1.5)
    L.mas('hormigon', caja(X1 - .5 - xf + 7, 27.4, .5, .05), '#9b958b', T((X1 - .5 + xf - 7) / 2, 3.55, -.31))
    for v in vs: via(L, v, v_s(v, X0 + .3), v_s(v, xf - 7), rng=rng); via(L, v, v_s(v, xf - 7), v_s(v, X1 - 1), rng=rng, balasto=False); [L.mas('pintura', caja(7, .1, .02, .004), '#c9a02e', T(xf - 3.5, v.P[0, 1] + s * 1.75, -.05)) for s in (-1, 1)]
    via(L, vl, v_s(vl, X0 + .3), v_s(vl, X1 - .3), rng=rng, traviesa='madera')
    N = T(xf, 3.55, -.06) @ Rz(-90); nave_ladrillo(L, N, [-9.45, -3.15, 3.15, 9.45], rng, fondo=22.5)
    for (se, li, x, n), v in zip((('s112', 'ave-nueva', -23.5, 3), ('s452', 'cercanias-nueva', -17., 2), ('s130', 'intercity-nueva', -26.5, 3), ('s594', 'regional-nueva', -15.5, 2)), vs): tren(se, li, v, v_s(v, x), n)
    tren('s253', 'mercancias-nueva', vl, v_s(vl, -9.8), 2); portico_cat(L, T(-31.5, -9.4, 0), 26., [y + 9.4 for y in ys]); portico_cat(L, T(-9., -9.4, 0), 26., [y + 9.4 for y in ys]); [hilos(L, v, v_s(v, -36.5), v_s(v, xf + .5), 20.5) for v in vs]
    cartel(L, N @ T(0, -.5, 11.), 9.2, 2.3)
    torre_mando(L, T(-31.5, 19.2, -.6) @ Rz(-12) @ S(.92), rng); deposito_agua(L, T(-21, 19.6, -.7)); mastil(L, T(-12.2, 19.4, -.5), 12, rng); mastil(L, T(-34.5, -9.6, -.5), 12, rng)
    for i in range(3): bogie(L, T(8.5 + 4.4 * i, -16.6, -.55) @ Rz(90), rng)
    for i in range(7): ruedas_eje(L, T(-29 + i * 1.25, -9.9, -.1) @ Rz(0))
    [L.mas('acero', caja(9.5, .12, .14, .02), '#8a7468', T(-24.8, -9.9 + s * .75, -.58)) for s in (-1, 1)]; carretilla(L, T(-17.5, -9.6, -.56) @ Rz(80), rng, True); furgoneta(L, T(-27.5, -16.4, -.58) @ Rz(-95), '#e9e4da', '#5b064b'); [cajon(L, T(x, y, -.58) @ Rz(rng.uniform(-9, 9)), rng) for x, y in ((-20.8, -16.3), (-19.5, -16.5), (-20.1, -16.4), (-17.8, -16.2))]
    acopio(L, T(4.5, -9.9, -.6) @ Rz(0), 'traviesas', rng); carro_herr(L, T(-3.5, 3.7, -.06) @ Rz(-70), rng); carro_herr(L, T(-1.5, -2.9, -.06) @ Rz(-100), rng)
    for x, y, g, p in ((-19, 9.8, -60, 'pie'), (-5.2, 3.4, 60, 'trabaja'), (-3.2, -2.6, 90, 'anda'), (-24.5, 3.5, -90, 'anda'), (-13, -9.3, -80, 'saluda'), (-9.6, -2.7, 30, 'pie'), (-23.6, -15.9, 60, 'pie'), (-1, 9.9, 90, 'trabaja'), (9., -14.6, 200, 'trabaja')): operario(L, T(x, y, -.06 if x > xf - 7 else -.55) @ Rz(g), rng, p)
    hierba(alto, sembrar(X0 + .3, X1 - .3, Y0 + .3, Y1 - .3, 14, lambda x, y: hierbajo(x, y) * (.3 + .6 * fbm(x * .4, y * .4, 4)), rng), B_, .3, 5, rng); bosque('mata', sembrar(X0 + 2, 2, 19, Y1 - 1.6, .25, lambda x, y: (np.hypot(x + 31.5, y - 19) > 5) * (np.hypot(x + 21, y - 19.6) > 3) * 1., rng), alto, rng, (.7, 1.3)); bosque('chopo', [(-26, 20.6), (-15.6, 20.4), (-6.5, 20.2), (-2.6, 20.6)], alto, rng, (1.3, 1.6))
    L.cocer(); estudio(zs, (42, -62), 1.05); camara((-4, 1, 4.6), 122, -37, 20, 50, .664, .53, (4, 26), (-18, -2, 2))


def estaciones():
    """Gran estación de ciudad: edificio de ladrillo y piedra, marquesina de hierro y andenes."""
    rng = np.random.default_rng(6); L = Lote(); X0, X1, Y0, Y1 = -40, 32, -30, 19; K = (X0, X1, Y0, Y1); yc = 3.; ys = [yc - 10.1, yc - 1.9, yc + 2.5, yc + 10.7]; rec = lambda y: Via([(-60, y, 0), (60, y, 0)], False); vs = [rec(y) for y in ys]; plaza = lambda y: y < -11.6; alto = lambda x, y: np.where(plaza(np.asarray(y)), -.1, -.72 + .1 * fbm(x * .5, y * .5, 2)) + 0. * np.asarray(x)
    terreno(*K, 3, alto, lambda x, y, z, p: np.where(plaza(y)[..., None], c('#8e887e'), pinta('#8d857a', ('#736b62', fbm(x * .25, y * .9, 2, 3) * .8))), .35, z0=-1.1); zs = peana(L, *K, 3, -1.1, 1.5); [via(L, v, v_s(v, X0 + .3), v_s(v, X1 - .3), rng=rng) for v in vs]
    N = T(3., yc, 0) @ Rz(-90); nave_hierro(L, N, 29.5, 27.5, 4., 14.2, rng)
    for y0, y1, x0 in ((yc - 8.4, yc - 3.6, -35), (yc + 4.2, yc + 9., -35)): anden(L, T(0, 0, -.75), x0, X1 - 1, y0, y1, rng, 1.0); marquesina(L, T(-28, (y0 + y1) / 2, .25), 29, 4.6, 5, rng, 4.6)
    anden(L, T(0, 0, -.75), -30, X1 - 1, -11.4, yc - 11.8, rng, 1.)
    for (se, li, x, n), v in zip((('s452', 'cercanias-nueva', -23.5, 2), ('s112', 'ave-nueva', -31, 4), ('s130', 'intercity-nueva', -20, 3), ('r599', 'regional-nueva', -27.5, 2)), vs): tren(se, li, v, v_s(v, x), n)
    for x in (-34.5, -12.): portico_cat(L, T(x, -8.9 if x < -33 else -8.9, 0), 26.4, [y + 8.9 for y in ys])
    [hilos(L, v, v_s(v, -38), v_s(v, 6), 22) for v in vs]; edificio_viajeros(L, T(4., -16.6, -.1), rng, 46, 8.4)
    # Plaza
    x, y = np.meshgrid(np.arange(X0 + 4, X1 - 3, 1.5), np.arange(-22.6, -21, 1.5)); [L.mas('piedra', losa(-24, 31, -24.8, -21.3, .3, -.14, .06, .03), '#b9ae9a'), L.mas('asfalto', losa(X0 + .6, X1 - .6, -29.2, -25., .6, -.14, -.04, .02), '#4a484c')]; L.copias('pintura', caja(1.6, .14, .012, .003), [T(a, -27.1, -.035) for a in np.arange(X0 + 3, X1 - 2, 3.2)], '#e6e2d8')
    for a, k in ((-9, '#e6e2d8'), (-2.5, '#e6e2d8'), (20, '#39414a'), (27, '#7b2a24')): taxi(L, T(a, -25.95, -.03) @ Rz(90), k)
    autobus(L, T(9.5, -28.2, -.03) @ Rz(-90)); [farola(L, T(a, -24.1, .05), 4.6, brazos=2, luz=False) for a in (-22, -11, 0, 14, 25)]; bosque('roble', [(-33.5, -16.5), (-27, -19.5), (-33, -22.6)], alto, rng, (1.3, 1.55)); [L.mas('piedra', cil(1.3, .45, 28, .05), '#b9ae9a', T(a, b, -.1)) for a, b in ((-33.5, -16.5), (-27, -19.5), (-33, -22.6))]
    for a, b in ((-24.5, -22.5), (-15, -23.4), (-9.5, -22.3), (-3, -23.5), (1.8, -23), (4.5, -22.8), (6.4, -23.6), (12, -23.2), (18, -22.6), (24, -23.4), (-29.5, -23)): gente(L, T(a, b, .06 if a > -24 else -.1) @ Rz(rng.uniform(0, 360)), rng, rng.choice(['#4a4f58', '#6b5a4a', '#7b2a24', '#d6cfc0', '#3f5060']), '#2f3038', pose=['pie', 'anda', 'anda'][rng.integers(3)])
    for a in np.arange(-32, 1, 2.3):
        for b in (yc - 6, yc + 6.6): gente(L, T(a + rng.uniform(-.9, .9), b + rng.choice([-1.3, 1.3]) + rng.uniform(-.3, .3), .25) @ Rz(rng.uniform(0, 360)), rng, rng.choice(['#4a4f58', '#6b5a4a', '#7b2a24', '#d6cfc0', '#3f5060', '#5b064b']), '#2f3038', pose=['pie', 'anda', 'pie'][rng.integers(3)])
    L.cocer(); estudio(zs, (42, -62), 1.05); camara((-4, -5, 5.6), 137, -36, 21, 50, .664, .525, (4, 26), (-14, -8, 3))


def mercancias():
    """Terminal de contenedores: grúa pórtico sobre la vía, tren cargado, pilas y camiones."""
    rng = np.random.default_rng(31); L = Lote(); X0, X1, Y0, Y1 = -42, 36, -23, 21; K = (X0, X1, Y0, Y1); ys = (-3.4, 1.4, 6.2); rec = lambda y: Via([(-70, y, 0), (70, y, 0)], False); vs = [rec(y) for y in ys]; enc = lambda y: (y > -6.2) & (y < 9.); alto = lambda x, y: np.where(enc(np.asarray(y)), -.7 + .1 * fbm(x * .5, y * .5, 2), -.08) + 0. * np.asarray(x); S_, B_ = prado(.6)
    def col(x, y, z, p): C = np.where(enc(y)[..., None], pinta('#8d857a', ('#736b62', fbm(x * .25, y * .9, 2, 3) * .8)), pinta('#98928a', ('#827c75', fbm(x * .1, y * .1, 3, 3)), ('#6b655f', paso(.62, .8, fbm(x * .3, y * .08, 8, 3)) * .6))); return np.where(((y > 18.2) | (y < -21.6))[..., None], S_(x, y, z, p), C)
    terreno(*K, 3, alto, col, .35, z0=-1.1); zs = peana(L, *K, 3, -1.1, 1.5)
    for v in vs: via(L, v, v_s(v, X0 + .3), v_s(v, X1 - .3), rng=rng)
    tren('s253', 'mercancias-nueva', vs[0], v_s(vs[0], -33.5), 4); tren('s333', 'mercancias-nueva', vs[2], v_s(vs[2], -27), 3); yg = (-7.6, 10.4)
    for y in yg: L.mas('hormigon', caja(X1 - X0 - 2, 1., .12, .02), '#b3aca0', T((X0 + X1) / 2, y, -.06)); L.mas('acero', caja(X1 - X0 - 2, .09, .12, .02), '#8a7468', T((X0 + X1) / 2, y, .06))
    portico_grua(L, T(6.5, yg[0], .12), yg[1] - yg[0], rng, 6.4, 13.6, .5, 5.6)
    for y, n in ((-11.9, 2), (-14.6, 1), (13.6, 3), (16.3, 3)):
        for x in np.arange(-32 if y > 0 else -6, 33, 12.7):
            m = int(rng.integers(max(1, n - 1), n + 1)); [contenedor(L, T(x + rng.normal(0, .05), y + rng.normal(0, .04), -.02 + 2.6 * k) @ Rz(rng.normal(0, .25)), CONT[rng.integers(len(CONT))], marca=y < 0 and k == m - 1 and x < 8, puertas=rng.choice([-1, 1])) for k in range(m)]
    camion(L, T(-27, -18.8, -.06) @ Rz(-90), '#e6e2d8', '#2f4a5f'); camion(L, T(8., -19.2, -.06) @ Rz(-90), '#5b064b', '#a9793a'); apiladora(L, T(-21.5, -9.6, -.06) @ Rz(0), rng, '#7b2f2a')
    [L.mas('pintura', caja(X1 - X0 - 6, .14, .012, .003), k, T((X0 + X1) / 2, y, -.07)) for y, k in ((-16.9, '#e6e2d8'), (-9.0, '#c9a02e'))]; L.copias('pintura', caja(2., .14, .012, .003), [T(x, -21., -.07) for x in np.arange(X0 + 4, X1 - 3, 4)], '#e6e2d8'); mastil(L, T(-38.5, 15.5, -.1), 15, rng); mastil(L, T(31.5, 11.9, -.1), 15, rng); caseta(L, T(-34, -12.3, -.08) @ Rz(0), 6.)
    for x, y, g, p in ((-30, -14.8, 40, 'pie'), (-28.6, -15, -60, 'anda'), (-14., -8.6, 90, 'saluda'), (-9.6, -16.2, 120, 'anda'), (15.5, -8.8, 20, 'pie'), (-34.3, -6.9, 70, 'anda')): operario(L, T(x, y, -.07) @ Rz(g), rng, p)
    [cono(L, T(x, -9.3, -.07)) for x in (-16, -12.6, -9.2)]; hierba(alto, sembrar(X0 + .4, X1 - .4, Y0 + .3, Y1 - .3, 15, lambda x, y: ((y > 18.5) | (y < -21.8)) * (.4 + .6 * fbm(x * .4, y * .4, 4)), rng), B_, .3, 5, rng); bosque('mata', sembrar(X0 + 2, X1 - 2, 18.8, Y1 - 1, .4, lambda x, y: np.ones_like(x), rng), alto, rng, (.6, 1.2)); L.cocer(); estudio(zs, (40, -55), 1.05); camara((-3, -1, 6.), 140, -33, 21, 50, .664, .525, (4, 26), (-12, -8, 3))


def pueblos():
    """Valle castellano con tres pueblos, su olivar, su trigo, un silo y un apeadero en la línea regional."""
    rng = np.random.default_rng(23); L = Lote(); X0, X1, Y0, Y1 = -58, 58, -30, 36; K = (X0, X1, Y0, Y1); v = Via([(-72, -12, 2.2), (-45, -8., 2.2), (-15, -3.6, 2.2), (12, -2.6, 2.2), (38, -6.4, 2.2), (72, -14, 2.2)])
    U = {'a': [(-44, 17, 8), (-34.6, 16.4, -6), (-46, 26.6, 4), (-29.4, 24.4, 12)], 'b': [(-8, 18.6, 6), (1.6, 18, -4), (11, 19.4, 8), (-10.6, 28, -8), (14, 28.4, 4)], 'c': [(33, 12.6, -8), (42.4, 11, -14), (50, 17.6, -24), (30.5, 21.5, 2)]}; casas = [(x, y, g, rng.uniform(5.3, 6.), rng.uniform(7.4, 8.8), rng.uniform(6.4, 7.4)) for q in U.values() for x, y, g in q] + [(-31, -19.6, 10, 5.6, 8, 7), (-21.6, -20.6, -6, 3.4, 7, 6.2)]; igl = ((-41, 25.6), (.5, 27.4), (38.5, 22))
    def base(x, y):
        n = fbm(x * .05, y * .05, 7, 3) - .5; d, h = v.dist(x, y); a = np.exp(-(((x + 39) / 17) ** 2 + ((y - 23) / 14) ** 2) ** 1.6) * 8.6; b_ = np.exp(-(((x - 2) / 20) ** 2 + ((y - 25) / 12) ** 2) ** 1.6) * 3.6; e = np.exp(-(((x - 41) / 17) ** 2 + ((y - 19) / 14) ** 2) ** 1.6) * 10.5; z = 1.5 + 2.2 * n + np.maximum.reduce([a, b_, e]) + 2.5 * paso(24, 36, y); b = paso(7., 3.2, d); return z * (1 - b) + 1.35 * b
    alto = mesetas(base, [(a, b, 6.) for a, b, *_ in casas] + [(x + k, y, 5.5) for x, y in igl for k in (0, 7)] + [(11, 4., 7), (21, 4., 7), (-4, 3.6, 7)]); S_, B_ = prado(.55); cam = [Via([(-39, 8, 0), (-30, 7.6, 0), (-12, 9.6, 0), (4, 11.4, 0), (20, 10.6, 0), (30, 6.2, 0), (44, 3, 0)]), Via([(-2, 11, 0), (-3, 20, 0), (-4, 31, 0)]), Via([(-4, 10.6, 0), (-3.4, 6., 0), (-3, 2.8, 0)])]; dc = lambda x, y: np.minimum.reduce([q.dist(x, y)[0] for q in cam])
    olivar = lambda x, y: (x > 8) & (x < 52) & (y < -11.5) & (y > -27.5); trigo = lambda x, y: (x < 2) & (x > -14) & (y < -10) & (y > -27) | (x < -44) & (y < -14) & (y > -27.5) | (x > -28) & (x < -14) & (y > 3) & (y < 8.) | (x > -24) & (x < -14.5) & (y > 11.5) & (y < 26); dw = lambda x, y: np.min([np.hypot(x - a, y - b) for a, b, *_ in casas] + [np.hypot(x - a - k, y - b) for a, b in igl for k in (0, 7)] + [np.hypot(x - k, y - 4) for k in (-4, 8, 16, 24)], 0)
    def col(x, y, z, p): C = S_(x, y, z, p); C = np.where(olivar(x, y)[..., None], pinta('#9a7452', ('#876244', .5 + .5 * np.sin(x * 3.1))), C); C = np.where(trigo(x, y)[..., None], c('#b3954f'), C); C = pinta_sobre(C, '#b5a382', paso(7.4, 6., dw(x, y)) * .9); return pinta_sobre(C, '#b9a88a', paso(2., 1.5, dc(x, y)))
    terreno(*K, 5, alto, col, .36); zs = peana(L, *K, 5); via(L, v, v_s(v, X0 + .3), v_s(v, X1 - .3), rng=rng); tren('s594', 'regional-nueva', v, v_s(v, -17.), 2)
    for x, y, g, h, w, d_ in casas: casa(L, T(x, y, al(alto, x, y) - .12) @ Rz(g), w, d_, h, rng=rng)
    for (x, y), g, h, mu, mt in zip(igl, (3, -3, -8), (16, 21, 15), ('#cbb48c', '#a0644a', '#e9e0cf'), ('mamposteria', 'ladrillo', 'muro')): iglesia(L, T(x, y, al(alto, x + 3, y) - .15) @ Rz(g) @ S(.86), rng, mu, alto=h, mat=mt)
    A = v.marco(v_s(v, -4)); g = math.degrees(math.atan2(A[1, 1], A[0, 1])); M = T(A[0, 3], A[1, 3], 0) @ Rz(g); anden(L, M @ T(0, 0, 1.35), -14, 14, 1.75, 5., rng, 1.1); apeadero(L, M @ T(2, 7.2, 1.3), rng); silo(L, T(20, 3.8, al(alto, 18, 4) - .1) @ Rz(-6) @ S(.82), rng)
    for i in range(6): gente(L, M @ T(-9 + 3.3 * i + rng.uniform(-.8, .8), rng.uniform(2.8, 4.4), 2.45) @ Rz(rng.uniform(-60, 60)), rng, rng.choice(['#4a4f58', '#6b5a4a', '#7b2a24', '#d6cfc0']), '#2f3038', pose=['pie', 'anda'][i % 2])
    libre = lambda x, y, k=6.2: (dw(x, y) > k) * (v.dist(x, y)[0] > 3.4) * (dc(x, y) > 2.3) * 1.; campo = lambda x, y: libre(x, y) * ~olivar(x, y) * ~trigo(x, y)
    for i, x in enumerate(np.arange(10.5, 51, 4.6)):
        for y in np.arange(-25.5, -12, 4.4): p = (x + (round(y / 4.4) % 2) * 2.3 + rng.normal(0, .2), y + rng.normal(0, .2)); v.dist(np.array([p[0]]), np.array([p[1]]))[0][0] > 4.5 and bosque('olivo', [p], alto, rng, (1.05, 1.3), 4)
    hierba(alto, sembrar(X0 + .4, X1 - .4, Y0 + .4, Y1 - .4, 9, lambda x, y: campo(x, y) * (.45 + .5 * fbm(x * .3, y * .3, 4)), rng), B_, .4, 5, rng); hierba(alto, sembrar(X0 + .6, X1 - .6, Y0 + .6, 27, 30, lambda x, y: libre(x, y) * trigo(x, y), rng), lambda x, y: pinta('#b8964c', ('#cdb06a', fbm(x * .3, y * .3, 3))), .8, 4, rng)
    planta(alto, K, .028, lambda x, y: campo(x, y) * (v.dist(x, y)[0] > 6), ['encina', 'encina', 'chopo', 'roble', 'pino'], rng, (1.2, 1.75)); bosque('mata', sembrar(X0 + 2, X1 - 2, Y0 + 2, Y1 - 2, .1, campo, rng), alto, rng, (.7, 1.5)); rocas(L, sembrar(X0 + 2, X1 - 2, Y0 + 2, Y1 - 2, .03, campo, rng), alto, rng, (.4, 1.3), '#8a7f6c'); bosque('cipres', [(-24.6, 29), (27, 27.5), (17.5, 23.6)], alto, rng, (1.2, 1.5))
    for x, y in ((-50, -11.5), (-38, -24), (-36.4, -25.1), (-35.2, -23.8), (-40, -25.6), (-39, -23)): campo(np.array([x]), np.array([y]))[0] and oveja(L, T(x, y, al(alto, x, y)) @ Rz(rng.uniform(0, 360)), rng)
    L.cocer(); estudio(zs, (34, -58), 1.1, '#ffe3bd'); camara((0, 2, 8.), 205, -17, 21, 50, .664, .535, (4, 40), (-10, -4, 4))


def averia():
    """Intercity parado en plena vía, de noche: dresina de catenaria, brigada, focos y rotativos."""
    rng = np.random.default_rng(8); L = Lote(); X0, X1, Y0, Y1 = -38, 38, -19, 22; K = (X0, X1, Y0, Y1); ZV = 3.4; v = Via([(-52, -7.5, ZV), (-32, -2.6, ZV), (-12, 1.1, ZV), (8, 2.6, ZV), (28, 1.6, ZV), (52, -3.4, ZV)]); v2 = Via(v.P + nor(np.cross(np.gradient(v.P, axis=0), (0, 0, 1))) * 4.7, False); cam = Via([(-50, -14.6, 0), (-20, -12., 0), (4, -9.6, 0), (26, -10.6, 0), (50, -14.5, 0)])
    def alto(x, y): d = np.minimum(v.dist(x, y)[0], v2.dist(x, y)[0]); n = fbm(x * .07, y * .07, 6, 3) - .5; z = 1.2 + n * 1.6 + 6.5 * paso(9, 20, y + 2.5 * np.sin(x * .11)) * (.7 + .6 * n); b = paso(7.5, 3.4, d); z = z * (1 - b) + (ZV - .85) * b; q = paso(4., 2.2, cam.dist(x, y)[0]); return z * (1 - q) + 1.1 * q
    S_, B_ = prado(.45); terreno(*K, 4, alto, lambda x, y, z, p: pinta_sobre(S_(x, y, z, p), '#8a7a63', paso(2.8, 1.9, cam.dist(x, y)[0]) * (.75 + .3 * fbm(x, y, 3))), .3); zs = peana(L, *K, 4); suelo = lambda x, y: al(alto, x, y)
    [via(L, q, v_s(q, X0 + .3), v_s(q, X1 - .3), rng=rng) for q in (v, v2)]; S1 = np.linspace(v_s(v2, X0 + 2), v_s(v2, X1 - 2), 5); S2 = np.linspace(v_s(v, X0 + 2), v_s(v, X1 - 2), 5); catenaria(L, v, S2, -1, '3kv'); catenaria(L, v2, S1, 1, '3kv'); s0 = v_s(v, -22.5); tren('s120', 'intercity-nueva', v, s0, 2); dresina(L, v2.marco(v_s(v2, 1.)), rng)
    senal(L, v2, v_s(v2, -29.5), 2.7, 'rojo', 4.6, -.8); libre = lambda x, y, t=3.1: (np.minimum(v.dist(x, y)[0], v2.dist(x, y)[0]) > t) * (cam.dist(x, y)[0] > 2.5) * 1.
    for x, y, g, k in ((11.5, -9.8, -88, 1), (-15.6, -11.7, 97, 0)): furgoneta(L, T(x, y, suelo(x, y)) @ Rz(g), '#e6e2d8', '#e8641e' if k else '#5b064b'); L.mas('luzfuerte', cil(.16, .2, 14), '#ff8a1a', T(x, y, suelo(x, y) + 2.45)); foco(x, y - .6, suelo(x, y) + 3.6, 700, '#ff8420', .25)
    for x, y, g in ((-12.5, -6.6, 160), (13.4, -5.9, 200)): torre_luz(L, T(x, y, suelo(x, y)) @ Rz(g)); foco(x, y - .4, suelo(x, y) + 5.4, 3200, '#ffe2b6', .35)
    P = v.marco(s0)[:3, 3]; foco(P[0] - 2.2, P[1] - .6, P[2] + 2., 420, '#ffe0b0', .3); M = v2.marco(v_s(v2, 1.)); foco(M[0, 3] - 2.9, M[1, 3] - 1.2, ZV + 5., 800, '#ff8420', .25)
    for x, y, g, p in ((-10.8, -6.2, 170, 'pie'), (-8.2, -5.8, 190, 'trabaja'), (-6.4, -6.3, 150, 'saluda'), (7., -5.6, 120, 'anda'), (9.6, -6.9, 30, 'pie'), (10.6, -7.3, -60, 'pie'), (-13.6, -9.4, 200, 'anda'), (16.6, -7.2, 100, 'anda'), (-19.4, -7.6, 160, 'pie')): operario(L, T(x, y, suelo(x, y)) @ Rz(g), rng, p)
    for x in np.arange(-24, 20, 4.): cono(L, T(x, cam.P[np.abs(cam.P[:, 0] - x).argmin(), 1] + 2.7, suelo(x, cam.P[np.abs(cam.P[:, 0] - x).argmin(), 1] + 2.7)))
    caja_herr(L, T(-9.4, -7.2, suelo(-9.4, -7.2)) @ Rz(20), rng); acopio(L, T(20.6, -7., suelo(20.6, -7.)) @ Rz(4) @ S(.7), 'ferralla', rng)
    hierba(alto, sembrar(X0 + .3, X1 - .3, Y0 + .3, Y1 - .3, 15, lambda x, y: libre(x, y) * (.45 + .5 * fbm(x * .3, y * .3, 4)), rng), B_, .34, 5, rng); planta(alto, K, .06, lambda x, y: libre(x, y, 6.5) * (y > 9), ['encina', 'pino', 'encina'], rng, (1.2, 1.7)); bosque('mata', sembrar(X0 + 2, X1 - 2, Y0 + 2, Y1 - 2, .16, libre, rng), alto, rng, (.6, 1.3)); rocas(L, sembrar(X0 + 2, X1 - 2, Y0 + 2, Y1 - 2, .05, libre, rng), alto, rng, (.3, 1.1), '#8a7f6c')
    L.cocer(); estudio(zs, (40, -48), .62, '#a9bdf0', .5, 2.6, True); camara((0, 1, 5.5), 131, -19, 18, 50, .664, .53, (4, 26), (-8, -2, 4))


def retos():
    """Línea de montaña que sube en espiral, con puentes y túnel, hasta una estación con bandera en el puerto."""
    rng = np.random.default_rng(13); L = Lote(); X0, X1, Y0, Y1 = -60, 60, -43, 42; K = (X0, X1, Y0, Y1); ax = 1.34; N = 1.72; r0, r1 = 37., 11.5; z0, z1 = 4., 36.; a0 = math.radians(-152); R = lambda u: r0 + (r1 - r0) * u; Z = lambda u: z0 + (z1 - z0) * np.clip(u, -.15, 1.02)
    us = np.linspace(0, 1, 44); P = [(-76, 4, z0), (-64, -4.5, z0), (-54, -11.5, z0)] + [(ax * R(u) * math.cos(a0 + 2 * np.pi * N * u), R(u) * math.sin(a0 + 2 * np.pi * N * u), Z(u)) for u in us]; v = Via(P); paso_u = 1 / N
    def alto(x, y):
        q = np.asarray(x) / ax; r = np.hypot(q, y); th = ((np.arctan2(y, q) - a0) / (2 * np.pi)) % 1.; n = fbm(np.asarray(x) * .09, np.asarray(y) * .09, 5, 4) - .5; pitch = (r0 - r1) * paso_u; n2 = fbm(np.asarray(x) * .055, np.asarray(y) * .055, 21, 4) - .5; t = (r0 - r) / pitch - th + .75 * n2; k = np.floor(t); f = t - k; g = np.where(f < .5, paso(.27, .5, f) * .5, .5 + paso(.5, .73, f) * .5); u = lambda m: (th + m) * paso_u; zl = np.where(k < -.5, 1.2, Z(u(k))); zh = np.where(k + 1 < -.5, 1.2, Z(u(k + 1))); z = zl + (zh - zl) * g + 9. * n * np.sin(np.pi * np.clip(g, 0, 1)) - .85; pc = paso(r1 + 5.5, r1 - .5, r + 12 * n2); z = z * (1 - pc) + (Z(1.) - .85) * pc; out = paso(r0 + 1, r0 + 9, r + 8 * n2); z = z * (1 - out) + (1.8 + 4 * n) * out; di, hi_ = v.dist(x, y); bv = paso(6., 2.6, di); z = z * (1 - bv) + (hi_ - .85) * bv
        w = np.abs(((np.arctan2(y, q) + math.radians(63) + np.pi) % (2 * np.pi)) - np.pi) * np.maximum(r, 1); ba = paso(8.2, 1.8, w + 5 * n) * paso(r1 + 3, r1 + 9, r); fondo_ = .6 + 15. * paso(36, 15, r) + 2 * n; return np.where(ba > 0, np.minimum(z, z * (1 - ba) + np.minimum(fondo_, z) * ba), z)
    S_, B_ = prado(.35); dv = lambda x, y: v.dist(x, y)[0]
    terreno(*K, 5, alto, lambda x, y, z, p: pinta_sobre(pinta_sobre(S_(x, y, z, p), '#857b68', paso(.9, 1.7, p) * (.45 + .6 * fbm(x * .3, y * .3, 6))), '#9a9184', paso(1.7, 2.8, p) * .8), .36); zs = peana(L, *K, 5); suelo = lambda x, y: al(alto, x, y); via(L, v, 1.2, v.L - .5, rng=rng, traviesa='madera')
    # Barranco: dos puentes y un arroyo
    for k in range(2):
        u = ((math.radians(-63) - a0) / (2 * np.pi) + k) / N; s = float(v.t[np.hypot(v.P[:, 0] - ax * R(u) * math.cos(math.radians(-63)), v.P[:, 1] - R(u) * math.sin(math.radians(-63))).argmin()]); puente_hormigon(L, v, s - 9.5, s + 9.5, 4, suelo); k and tren('s2700', 'regional-nueva', v, s + 15., 2, alreves=True)
    estacion_rural(L, T(-2., 3.6, Z(1.) - .9), rng, 13.); enseña(L, T(-12., -1.6, Z(1.) - .9) @ S(1.25), 11.)
    for x, y, g, p in ((-3, -2.9, 10, 'pie'), (1.4, -3., -30, 'saluda'), (4.5, -2.4, 40, 'anda')): gente(L, T(x, y, suelo(x, y)) @ Rz(g), rng, '#7b2a24', '#2f3038', pose=p)
    fu = lambda x, y: (dv(x, y) > 3.1) * (np.hypot(x / ax, y) > r1 + 1.5) * 1.; pe = lambda x, y: np.hypot(alto(x + .3, y) - alto(x - .3, y), alto(x, y + .3) - alto(x, y - .3)) / .6
    hierba(alto, sembrar(X0 + .3, X1 - .3, Y0 + .3, Y1 - .3, 10, lambda x, y: fu(x, y) * (pe(x, y) < 1.7) * (.5 + .5 * fbm(x * .3, y * .3, 4)), rng), B_, .36, 5, rng); rocas(L, sembrar(X0 + 1, X1 - 1, Y0 + 1, Y1 - 1, .3, lambda x, y: fu(x, y) * (pe(x, y) > 1.15) * 1., rng), alto, rng, (.6, 2.6), '#857d6d'); bosque('mata', sembrar(X0 + 2, X1 - 2, Y0 + 2, Y1 - 2, .17, fu, rng), alto, rng, (.7, 1.6))
    planta(alto, K, .06, lambda x, y: fu(x, y) * (dv(x, y) > 4.2) * (pe(x, y) < 1.8) * ((y > -14) | (rng.random(np.shape(x)) < .55)), ['pino', 'abeto', 'pino', 'abeto', 'roble'], rng, (1.2, 1.9)); L.cocer(); estudio(zs, (36, -58), 1.1, '#ffe6c6'); camara((0, 0, 16.5), 212, -14, 19, 50, .664, .555, (4, 40), (0, -16, 14))


def direccion():
    """Sede histórica de la compañía, con su jardín, y detrás la playa de vías."""
    rng = np.random.default_rng(41); L = Lote(); X0, X1, Y0, Y1 = -52, 38, -24, 30; K = (X0, X1, Y0, Y1); ys = (11., 15.8, 20.6, 25.4); rec = lambda y: Via([(-60, y, 0), (60, y, 0)], False); vs = [rec(y) for y in ys]; enc = lambda y: y > 7.6; jar = lambda x, y: (np.abs(x) > 5.4) & (np.abs(x) < 33) & (y < -11.4) & (y > -18.6) | (x < -37.5) & (x > -50) & (y > -18.6) & (y < 5) | (np.abs(x) > 26.6) & (np.abs(x) < 35) & (y > -18.6) & (y < 5)
    alto = lambda x, y: np.where(enc(np.asarray(y)), -.72 + .1 * fbm(x * .5, y * .5, 2), np.where(jar(np.asarray(x), np.asarray(y)), .06, -.08)) + 0. * np.asarray(x); S_, B_ = prado(.1)
    def col(x, y, z, p): C = np.where(enc(y)[..., None], pinta('#8d857a', ('#736b62', fbm(x * .25, y * .9, 2, 3) * .8)), pinta('#b3a386', ('#a3926f', fbm(x * .3, y * .3, 3, 3)))); return np.where(jar(x, y)[..., None], c('#59673a'), C)
    terreno(*K, 3, alto, col, .3, z0=-1.1); zs = peana(L, *K, 3, -1.1, 1.5); [via(L, v, v_s(v, X0 + .3), v_s(v, X1 - .3), rng=rng) for v in vs]; sede(L, T(0, -1.2, -.08), rng)
    for (se, li, x, n), v in zip((('s112', 'ave-nueva', -37, 5), ('s449', 'regional-nueva', -42, 2), ('s130', 'intercity-nueva', -35, 4), ('s452', 'cercanias-nueva', -43, 2)), vs): tren(se, li, v, v_s(v, x), n)
    for x in (-49., -26, -3, 20): portico_cat(L, T(x, 8.7, 0), 19.2, [y - 8.7 for y in ys])
    [hilos(L, v, v_s(v, -49), v_s(v, 20), 23) for v in vs]; L.mas('asfalto', losa(X0 + .5, X1 - .5, -23.4, -20.4, .8, -.12, -.03, .02), '#4a484c'); L.mas('piedra', losa(X0 + .6, X1 - .6, -20.3, -18.9, .2, -.12, .05, .03), '#b9ae9a'); L.copias('pintura', caja(1.6, .14, .012, .003), [T(a, -21.9, -.02) for a in np.arange(X0 + 3, X1 - 2, 3.2)], '#e6e2d8')
    for s in (-1, 1): verja(L, T(4.4 if s > 0 else -35.4, -18.9, .0), 31, rng)
    taxi(L, T(-14, -22.7, -.02) @ Rz(-90), '#1f2a33'); taxi(L, T(14.5, -21.1, -.02) @ Rz(90), '#e6e2d8'); taxi(L, T(6.8, -13.2 + 2.9, -.06) @ Rz(70), '#3a1434'); enseña(L, T(-7.4, -12.6, .05), 9.5); [farola(L, T(x, y, .0), 4.4, brazos=2, luz=False) for x, y in ((-4.2, -12.2), (4.2, -12.2), (-4.2, -17.4), (4.2, -17.4), (-20, -19.6), (20, -19.6))]
    hierba(alto, sembrar(X0 + 1, X1 - 1, -18.5, 5, 32, lambda x, y: jar(x, y) * 1., rng), B_, .16, 5, rng); se_ = [(-16.5, -15.2), (16.5, -15.4), (-30.5, -6), (30.8, -4.6), (-30.4, 1.2), (30.6, 2.)]; bosque('roble', [(-42.5, -15.5), (-46.5, -5), (-41.5, 1.5)], alto, rng, (1.2, 1.5)); bosque('roble', se_[:2] + se_[4:], alto, rng, (1., 1.25)); bosque('pino', se_[2:4], alto, rng, (1.5, 1.7)); bosque('cipres', [(x, y) for x in (-11, 11, -24.5, 24.5) for y in (-13.,)], alto, rng, (.85, .95))
    for x in np.arange(6.6, 32, 1.05):
        for s in (-1, 1): bosque('mata', [(s * x, -17.7)], alto, rng, (.72, .8), 3, ['#45583a', '#4d6140'])
    for x, y, g in ((-1.4, -13.4, 180), (.9, -14.6, 20), (-2.6, -19.7, 90), (9, -19.6, -90), (26, -19.7, 90), (1.8, -11.4, 160)): gente(L, T(x, y, .02) @ Rz(g), rng, rng.choice(['#3a3f4a', '#4a4f58', '#6b5a4a', '#5b064b']), '#2b2c33', pose=['pie', 'anda'][rng.integers(2)])
    L.cocer(); estudio(zs, (36, -52), 1.1, '#ffe3bd'); mastil(L, T(-50, 7.6, -.1), 13, rng); camara((-7, 0, 8.4), 158, -28, 23, 50, .664, .56, (4, 30), (-12, -8, 8))


def rivales():
    """Tres compañías lanzadas en paralelo por la meseta: ten fe, OuiOui y YaIré."""
    rng = np.random.default_rng(19); L = Lote(); X0, X1, Y0, Y1 = -42, 38, -14, 29; K = (X0, X1, Y0, Y1); ys = (-4., 1.4, 6.8); rec = lambda y: Via([(-70, y, 1.6), (70, y, 1.6)], False); vs = [rec(y) for y in ys]; d = lambda y: np.maximum(np.maximum(-4.6 - y, y - 7.4), 0)
    def alto(x, y): n = fbm(np.asarray(x) * .06, np.asarray(y) * .06, 4, 3) - .5; z = .4 + n * 1.6 + 7.5 * paso(11, 23, y + 2 * np.sin(np.asarray(x) * .1)) * (.85 + .9 * n); b = paso(4.6, 2.4, d(y)); return z * (1 - b) + .75 * b
    S_, B_ = prado(.75); terreno(*K, 4, alto, S_, .3); zs = peana(L, *K, 4); suelo = lambda x, y: al(alto, x, y); [via(L, v, v_s(v, X0 + .3), v_s(v, X1 - .3), rng=rng) for v in vs]
    for (se, li, x, n), v in zip((('iryo', 'iryo-antigua', -14.5, 2), ('ouigo', 'ouigo-antigua', -25.5, 3), ('s112', 'ave-nueva', -36, 5)), vs): tren(se, li, v, v_s(v, x), n)
    for x in (-38.5, -15.5, 7.5, 30.5): portico_cat(L, T(x, -7.3, 1.6), 17.4, [y + 7.3 for y in ys])
    [hilos(L, v, v_s(v, -38.5), v_s(v, 30.5), 23) for v in vs]
    fu = lambda x, y: (d(y) > 2.9) * 1.; hierba(alto, sembrar(X0 + .3, X1 - .3, Y0 + .3, Y1 - .3, 17, lambda x, y: fu(x, y) * (.5 + .5 * fbm(x * .3, y * .3, 4)), rng), B_, .36, 5, rng); MO = [(-25, 21.5, 20), (-6, 23, -15), (14, 22, 35)]; [molino(L, T(x, y, suelo(x, y) - .3) @ S(1.25), rng, g) for x, y, g in MO]; planta(alto, K, .05, lambda x, y: (d(y) > 5) * (y > 0) * fuera(MO, 6.)(x, y), ['encina'], rng, (1.2, 1.7)); bosque('mata', sembrar(X0 + 2, X1 - 2, Y0 + 2, Y1 - 2, .08, fu, rng), alto, rng, (.5, 1.1)); rocas(L, sembrar(X0 + 2, X1 - 2, Y0 + 2, Y1 - 2, .05, fu, rng), alto, rng, (.3, 1.3), '#8a7f6c')
    for x, y in ((-27, -11), (-25.4, -12), (-23.8, -10.6), (4, -11.6), (5.6, -10.8)): oveja(L, T(x, y, suelo(x, y)) @ Rz(rng.uniform(0, 360)), rng)
    senal(L, vs[0], v_s(vs[0], -20), -2.9, 'verde', 4.8, -.9); L.cocer(); estudio(zs, (34, -62), 1.1, '#ffe3bd'); camara((-2, 5, 5.4), 142, -40, 18, 50, .664, .535, (4, 28), (-24, 0, 3))


# ---- Averías (1400×900, lo importante en el centro para poder recortar en vertical) ----------------------------------
def charco(L, x, y, z, r, rng, color='#2b333c'):
    """Lámina de agua de contorno irregular."""
    a = np.linspace(0, 2 * np.pi, 40, endpoint=False); q = r * (.72 + .5 * fbm(np.cos(a) * 1.3 + x, np.sin(a) * 1.3 + y, 3, 2)); k = rng.uniform(.4, .75); V = np.r_[[[x, y, z]], np.c_[x + q * np.cos(a) * 1.5, y + q * np.sin(a) * k, np.full(40, z)]]; L.mas('agua', (V, [np.array([[0, i + 1, (i + 1) % 40 + 1] for i in range(40)])]), color)


def averia_lluvia():
    """AVE parado a la salida de un túnel bajo la tormenta, con la carretera encharcada."""
    rng = np.random.default_rng(51); mojar(); L = Lote(); X0, X1, Y0, Y1 = -22, 29, -14, 15; K = (X0, X1, Y0, Y1); ZV = 2.4; v = Via([(-40, -.6, ZV), (-20, .6, ZV), (0, 1.8, ZV), (16, 2.4, ZV), (50, 3.4, ZV)]); sb = v_s(v, 15.5); MT = v.marco(sb); pb, dn = MT[:3, 3], MT[:3, 1]; ca = Via([(-40, -8.2, 0), (-10, -7.6, 0), (10, -7.8, 0), (50, -9.4, 0)])
    def alto(x, y):
        d, h = v.dist(x, y); n = fbm(np.asarray(x) * .08, np.asarray(y) * .08, 2, 3) - .5; q = (x - pb[0]) * dn[0] + (y - pb[1]) * dn[1]; z = 1.2 + 1.6 * n + np.maximum(4.5 * paso(6, 14, y) * (.8 + n), (ZV + 6.6) * paso(-4, 3.5, q + 2 * n) * (.25 + .75 * paso(-5., -.5, y)) * (1 - .3 * paso(9, 15, y))); b = paso(5.8, 3., d) * paso(1., -.4, q); z = z * (1 - b) + (h - .85) * b; z = np.where((q > -.3) & (d < 7.5), np.maximum(z, h + 7.7 * paso(7.5, 4.6, d) * paso(-.3, .5, q)), z); q2 = paso(5.2, 3.5, ca.dist(x, y)[0]); return z * (1 - q2) + .75 * q2
    S_, B_ = prado(.1); tono = lambda f: (lambda *a: f(*a) * np.array([.72, .82, .86])); dc = lambda x, y: ca.dist(x, y)[0]; terreno(*K, 3, alto, lambda x, y, z, p: pinta_sobre(pinta_sobre(tono(S_)(x, y, z, p), '#5f574c', paso(.9, 1.7, p) * .7), '#5a5248', paso(4.2, 3.4, dc(x, y)) * .8), .26); zs = peana(L, *K, 3); suelo = lambda x, y: al(alto, x, y)
    via(L, v, v_s(v, X0 + .3), sb + 12, rng=rng); boca_tunel(L, MT @ T(0, 0, -.85), rng, fondo=11.5, aletas=False); catenaria(L, v, [v_s(v, x) for x in (-20, -3, 13.6)], -1); tren('s112', 'ave-nueva', v, v_s(v, -14.5), 3)
    P = ca.tramo(v_s(ca, X0 + .3), v_s(ca, X1 - .3), .5) + [0, 0, .78]; L.mas('asfalto', barrido([(-3.1, -.12), (3.1, -.12), (3.1, .0), (0, .05), (-3.1, .0)], P), '#35363b'); [L.mas('lucido', barrido(np.array([(-.07, .0), (.07, .0), (.07, .035), (-.07, .035)]) + [s * 2.75, 0], P), '#d9d6ce') for s in (-1, 1)]; L.copias('lucido', caja(.13, 1.6, .05, .01), [ca.marco(s) @ T(0, 0, .81) for s in np.arange(v_s(ca, X0 + 2), v_s(ca, X1 - 1.5), 3.6)], '#d9d6ce')
    for _ in range(34): x = rng.uniform(X0 + 2.5, X1 - 3); s = v_s(ca, x); M = ca.marco(s, rng.choice([-1, 1]) * rng.uniform(1.4, 3.2)); charco(L, M[0, 3], M[1, 3], .815, rng.uniform(.4, 1.25), rng)
    for x in np.arange(X0 + 2.5, 13, 2.2): M = v.marco(v_s(v, x), rng.uniform(3., 3.9)); charco(L, M[0, 3], M[1, 3], suelo(M[0, 3], M[1, 3]) + .06, rng.uniform(.5, .95), rng)
    F = ca.marco(v_s(ca, 1.5), 1.7); furgoneta(L, F @ T(0, 0, .8), '#e6e2d8', '#5b064b'); L.mas('luzfuerte', cil(.16, .2, 14), '#ff8a1a', F @ T(0, 0, 3.15)); foco(F[0, 3], F[1, 3] - .8, 4.6, 420, '#ff8420', .25)
    for x, y, g, p in ((-7.5, -3.4, 190, 'pie'), (-5.9, -3.7, 150, 'saluda'), (-2.6, -6.2, 110, 'anda')): gente(L, T(x, y, suelo(x, y)) @ Rz(g), rng, '#d9a21e', '#2f3a48', '#d9a21e', '#e9e4d6', p, 1.05)
    Q = v.marco(v_s(v, -14.5))[:3, 3]; [foco(Q[0] - k, Q[1] - .1 * k, ZV + 1.1, w, '#ffe6bd', .2) for k, w in ((1.6, 260), (4.2, 200))]; [cono(L, ca.marco(v_s(ca, x), -2.2, .8)) for x in (-9, -6, -3, 7.5)]
    libre = lambda x, y: (v.dist(x, y)[0] > 3.) * (dc(x, y) > 3.9) * ~(((x - pb[0]) * dn[0] + (y - pb[1]) * dn[1] < 1.5) & (v.dist(x, y)[0] < 6.5) & (x > 10)) * 1.; hierba(alto, sembrar(X0 + .3, X1 - .3, Y0 + .3, Y1 - .3, 22, lambda x, y: libre(x, y) * (.55 + .5 * fbm(x * .3, y * .3, 4)), rng), tono(B_), .36, 5, rng); bosque('mata', sembrar(X0 + 2, X1 - 2, Y0 + 2, Y1 - 2, .22, libre, rng), alto, rng, (.6, 1.3)); rocas(L, sembrar(X0 + 2, X1 - 2, Y0 + 2, Y1 - 2, .06, libre, rng), alto, rng, (.4, 1.3), '#6f695f'); planta(alto, K, .07, lambda x, y: libre(x, y) * (v.dist(x, y)[0] > 5) * (y > 3), ['encina', 'chopo', 'roble'], rng, (1., 1.5), 3)
    # Lluvia: trazos finos e inclinados, y salpicaduras en el asfalto
    n = 2600; P = np.c_[rng.uniform(X0 + .5, X1 - .5, n), rng.uniform(Y0 + .5, Y1 - .5, n), rng.uniform(1., 15.5, n)]; P = P[P[:, 2] > alto(P[:, 0], P[:, 1]) + .5]; L.copias('lluvia', caja(.013, .013, .85, .002, True), [T(*p) @ Ry(13) @ S(1, 1, rng.uniform(.5, 1.3)) for p in P], '#b9c8da'); m = [ca.marco(rng.uniform(v_s(ca, X0 + 1), v_s(ca, X1 - 1)), rng.uniform(-2.9, 2.9), .84) for _ in range(420)]; L.copias('lluvia', torno([(.05, 0), (.075, .0), (.1, .07), (.085, .07)], 7), m, '#c9d6e4')
    L.cocer(); estudio(zs, (52, -40), .42, '#b9cbe6', .5, 1.5, True); camara((2.4, 0, 4.6), 67, -33, 17, 50, .5, .52, (4, 20), (-10, 0, 4), 1400, 900)


def averia_nieve():
    """Alvia detenido por la nieve en un puerto, con la brigada abriendo paso a pala."""
    TIEMPO['nieve'] = True; rng = np.random.default_rng(52); L = Lote(); X0, X1, Y0, Y1 = -25, 25, -12, 15; K = (X0, X1, Y0, Y1); ZV = 1.9; v = Via([(-40, -3.2, ZV), (-20, -.6, ZV), (0, 1.2, ZV), (20, 1.4, ZV), (40, .2, ZV)])
    def alto(x, y): d, h = v.dist(x, y); n = fbm(np.asarray(x) * .09, np.asarray(y) * .09, 5, 3) - .5; z = 1.4 + 2.2 * n + 6.2 * paso(5.5, 14, y + 2 * np.sin(np.asarray(x) * .13)) * (.85 + n); b = paso(5.4, 2.6, d); return z * (1 - b) + (h - .42) * b
    nv = lambda x, y, z, p: pinta('#dfe5ee', ('#c3cddd', paso(.35, .7, fbm(x * .5, y * .5, 4, 3)) * .6), ('#8b8378', paso(1.1, 1.9, p) * .7)); terreno(*K, 3, alto, nv, .24, mat='nieve'); zs = peana(L, *K, 3); suelo = lambda x, y: al(alto, x, y); a, b = v_s(v, X0 + .3), v_s(v, X1 - .3); via(L, v, a, b, rng=rng, balasto=False); P = v.tramo(a, b, .3)
    for x0, x1, z0, z1 in ((-.66, .66, -.1, -.1), (.86, 2.9, -.06, -.5), (-2.9, -.86, -.5, -.06)):
        x = np.linspace(x0, x1, 9); V, F = barrido(np.c_[x, np.linspace(z0, z1, 9)], P, cerrado=False); V[:, 2] += (fbm(V[:, 0] * 1.4, V[:, 1] * 1.4, 8, 3) - .45) * .16; L.mas('nieve', (V, [F[0]]), '#e3e9f1')
    s0 = v_s(v, -14.5); tren('s130', 'intercity-nueva', v, s0, 3); catenaria(L, v, [v_s(v, x) for x in (-22.5, -7.5, 7.5, 22.5)], -1, '3kv'); M = v.marco(s0)
    for l, y, r in ((0, -1.5, 1.5), (-1.3, -.9, 1.2), (1.3, -1., 1.25), (.5, -3., .9), (-2.4, .8, 1.1), (2.5, .9, 1.)): Vb, Fb = bola(1., 3); Vb = Vb * [r, r * 1.1, r * .62]; Vb[:, 2] += (fbm(Vb[:, 0] * 2 + l, Vb[:, 1] * 2, 6) - .5) * .25; L.mas('nieve', (Vb, Fb), '#e6ebf3', M @ T(l, y, -.35))
    [foco(*(M @ np.array([0, -k, 1.5, 1]))[:3], w, '#ffe2b2', .2) for k, w in ((1.6, 200), (4., 150))]
    for x, l, g, p in ((-18.2, 1.2, 60, 'trabaja'), (-19.2, -1.4, 120, 'trabaja'), (-16.2, 3.2, 10, 'trabaja'), (-13.2, 3.9, 200, 'saluda'), (-9., 4.2, 80, 'anda')):
        G = v.marco(v_s(v, x), l); G = T(G[0, 3], G[1, 3], suelo(G[0, 3], G[1, 3]) + (.25 if abs(l) < 2.5 else .02)) @ Rz(g); operario(L, G, rng, p)
        if p == 'trabaja': L.mas('tabla', tubo([(.12, -.35, 1.25), (.05, -1.05, .2)], .025, 6), '#8a6a44', G); L.mas('chapa', caja(.3, .38, .05, .02), '#a8382a', G @ T(.04, -1.15, .1) @ Rx(-35))
    q = T(3.8, -8.3, suelo(3.8, -8.3) + .05) @ Rz(-96); dv = lambda x, y: v.dist(x, y)[0]; furgoneta(L, q, '#e6e2d8', '#5b064b'); L.mas('luzfuerte', cil(.16, .2, 14), '#ff8a1a', q @ T(0, 0, 2.38)); foco(3.8, -9., suelo(3.8, -8.3) + 3.8, 380, '#ff8420', .25)
    libre = lambda x, y: (dv(x, y) > 5.5) * (np.hypot(x - 3.8, y + 8.3) > 4.5) * 1.; planta(alto, K, .1, lambda x, y: libre(x, y) * ((y > 5) | (x > 12)), ['abeto', 'abeto', 'pino'], rng, (1., 1.6), 2.4); rocas(L, sembrar(X0 + 2, X1 - 2, Y0 + 2, Y1 - 2, .05, lambda x, y: libre(x, y), rng), alto, rng, (.4, 1.2), '#77726b'); bosque('mata', sembrar(X0 + 2, X1 - 2, Y0 + 2, Y1 - 2, .08, libre, rng), alto, rng, (.5, 1.))
    n = 1500; P = np.c_[rng.uniform(X0 + .5, X1 - .5, n), rng.uniform(Y0 + .5, Y1 - .5, n), rng.uniform(1., 14.5, n)]; P = P[P[:, 2] > alto(P[:, 0], P[:, 1]) + .4]; L.copias('lluvia', bola(1., 1), [T(*p) @ S(rng.uniform(.022, .05)) for p in P], '#eef3fa')
    L.cocer(); estudio(zs, (30, -56), .8, '#ffe9d2', .6, 1.2); camara((0, 0, 4.2), 64, -33, 17, 50, .5, .52, (4, 20), (-11, 0, 3), 1400, 900)


def averia_viento():
    """Un pino tronchado por el vendaval sobre la catenaria y el tren detenido justo antes."""
    TIEMPO['viento'] = 1.; rng = np.random.default_rng(53); L = Lote(); X0, X1, Y0, Y1 = -25, 25, -12, 15; K = (X0, X1, Y0, Y1); ZV = 2.2; v = Via([(-40, -1.8, ZV), (-20, 0, ZV), (0, 1.2, ZV), (20, 1.2, ZV), (40, 0, ZV)])
    def alto(x, y): d, h = v.dist(x, y); n = fbm(np.asarray(x) * .08, np.asarray(y) * .08, 15, 3) - .5; z = 1.3 + 1.8 * n + 4.4 * paso(5.5, 14, y + 2 * np.sin(np.asarray(x) * .15)) * (.85 + n); b = paso(6., 3., d); return z * (1 - b) + (h - .85) * b
    S_, B_ = prado(.6); terreno(*K, 3, alto, S_, .26); zs = peana(L, *K, 3); suelo = lambda x, y: al(alto, x, y); via(L, v, v_s(v, X0 + .3), v_s(v, X1 - .3), rng=rng); catenaria(L, v, [v_s(v, x) for x in (-22.5, -4., 7.5, 22.5)], 1, '3kv'); tren('s449', 'regional-nueva', v, v_s(v, -8.), 1)
    # Pino caído: tocón astillado en el talud y copa apoyada en los hilos
    x0, y0 = -14.2, 7.6; z = suelo(x0, y0); A, B = np.array([x0, y0 - .4, z + .5]), np.array([x0 + .9, -.9, ZV + 6.0]); Q, l = hacia(A, B); TIEMPO['viento'] = 0.; tronco = arbol('pino', rng, None); TIEMPO['viento'] = 1.; plantar(tronco, [Q @ S(1.55)]); L.mas('tabla', torno([(.3, -.3), (.26, .4), (.2, .55), (.05, .5)], 9), '#8a6446', T(x0, y0 + .1, z)); [L.mas('tabla', tubo([(0, 0, 0), (rng.normal(0, .25), rng.normal(0, .25), .9)], .035, 4), '#c9a070', T(x0, y0, z + .4)) for _ in range(7)]
    for x, l_, g, p in ((-17.4, 3.2, 100, 'saluda'), (-15.9, 3.6, 160, 'pie'), (-10.2, 3.3, 200, 'trabaja'), (-12.4, -3.4, 20, 'trabaja'), (-5.5, 4., 60, 'anda')): G = v.marco(v_s(v, x), l_); operario(L, T(G[0, 3], G[1, 3], suelo(G[0, 3], G[1, 3])) @ Rz(g), rng, p)
    G = v.marco(v_s(v, -12.6), 1.9); L.mas('hierro', tubo([(G[0, 3] - .25, G[1, 3] - 1.6, ZV - .8), (G[0, 3] - .25, G[1, 3] + .6, ZV + 5.)], .04, 6), '#c9a02e'); L.mas('hierro', tubo([(G[0, 3] + .25, G[1, 3] - 1.6, ZV - .8), (G[0, 3] + .25, G[1, 3] + .6, ZV + 5.)], .04, 6), '#c9a02e'); [L.mas('hierro', tubo([(G[0, 3] - .25, G[1, 3] - 1.6 + 2.2 * u, ZV - .8 + 5.8 * u), (G[0, 3] + .25, G[1, 3] - 1.6 + 2.2 * u, ZV - .8 + 5.8 * u)], .025, 5), '#c9a02e') for u in np.linspace(.05, .97, 17)]; operario(L, T(G[0, 3], G[1, 3] - .75, ZV + 1.55) @ Rz(180), rng, 'saluda')
    q = T(-4.5, -8.3, suelo(-4.5, -8.3) + .05) @ Rz(-98); furgoneta(L, q, '#e6e2d8', '#5b064b'); L.mas('luzfuerte', cil(.16, .2, 14), '#ff8a1a', q @ T(0, 0, 2.38)); foco(-4.5, -9., suelo(-4.5, -8.3) + 3.8, 300, '#ff8420', .25); [cono(L, T(x, -6.6, suelo(x, -6.6))) for x in (-19, -16.6, -14.2, -11.8)]
    dv = lambda x, y: v.dist(x, y)[0]; libre = lambda x, y: (dv(x, y) > 3.1) * (np.hypot(x + 4.5, y + 8.3) > 3.6) * 1.; hierba(alto, sembrar(X0 + .3, X1 - .3, Y0 + .3, Y1 - .3, 22, lambda x, y: libre(x, y) * (.55 + .5 * fbm(x * .3, y * .3, 4)), rng), B_, .42, 5, rng); bosque('mata', sembrar(X0 + 2, X1 - 2, Y0 + 2, Y1 - 2, .2, libre, rng), alto, rng, (.6, 1.2)); rocas(L, sembrar(X0 + 2, X1 - 2, Y0 + 2, Y1 - 2, .05, libre, rng), alto, rng, (.3, 1.1), '#8a7f6c')
    planta(alto, K, .09, lambda x, y: libre(x, y) * (dv(x, y) > 5) * (y > 5) * (np.hypot(x + 14, y - 7.6) > 3.4), ['pino', 'chopo', 'pino', 'roble'], rng, (1.1, 1.5), 2.6); bosque('chopo', [(17.5, -7.5), (21, -6.6)], alto, rng, (1., 1.2))
    n = 520; P = np.c_[rng.uniform(X0 + 1, X1 - 1, n), rng.uniform(Y0 + 1, Y1 - 1, n), rng.uniform(3, 12.5, n)]; L.copias('mate', caja(.2, .11, .008, .002), [T(*p) @ Rz(rng.uniform(0, 360)) @ Rx(rng.uniform(-70, 70)) @ S(rng.uniform(.6, 1.2)) for p in P], [['#9a7a3c', '#6f7440', '#8a5a34', '#b0904c'][i] for i in rng.integers(0, 4, n)], .1, rng)
    L.cocer(); estudio(zs, (34, -50), .8, '#f3e6d6', .62, 1.); camara((-1, 0, 5.), 64, -33, 16, 50, .5, .53, (4, 20), (-11, 0, 5), 1400, 900)


def averia_puerta():
    """Primer plano: una puerta de un Civia que no cierra y dos técnicos en el andén."""
    rng = np.random.default_rng(54); L = Lote(); X0, X1, Y0, Y1 = -9.5, 17.5, -8, 5; K = (X0, X1, Y0, Y1); v = Via([(-40, 0, 0), (40, 0, 0)], False); alto = lambda x, y: -.75 + .05 * fbm(np.asarray(x), np.asarray(y), 2) + 0. * np.asarray(y); terreno(*K, 1.4, alto, lambda x, y, z, p: pinta('#8d857a', ('#736b62', fbm(x * .5, y, 2, 3) * .8)), .25, z0=-1.1); zs = peana(L, *K, 1.4, -1.1, .9); via(L, v, v_s(v, X0 + .2), v_s(v, X1 - .2), rng=rng)
    zp = .98; tren('r465', 'cercanias-nueva', v, v_s(v, -5.8), 1, abre={0: ('i', 6.852, .0, .6)}); px = -5.8 + 6.852; yb = -1.62
    # Andén: borde de piedra, banda podotáctil y losas
    L.mas('hormigon', caja(X1 - X0 - .5, 5.6, 1.5, .04, True), '#a59d90', T((X0 + X1) / 2, yb - 2.95, zp - 1.58)); L.copias('piedra', caja(1.18, .62, .12, .02), [T(x, yb - .3, zp - .06) for x in np.arange(X0 + .9, X1 - .5, 1.2)], '#cfc6b4', .05, rng); L.copias('lucido', caja(.58, .4, .03, .006), [T(x, yb - .86, zp - .01) for x in np.arange(X0 + .6, X1 - .4, .6)], '#c9a02e', .05, rng); g = np.array([(x, y) for x in np.arange(X0 + .6, X1 - .4, .6) for y in np.arange(yb - 1.4, -7.1, -.6)]); L.copias('lucido', torno([(.018, 0), (.012, .012), (0, .014)], 8), [T(x + a, yb - .86 + b, zp + .005) for x in np.arange(X0 + .6, X1 - .4, .6) for a in np.linspace(-.22, .22, 6) for b in np.linspace(-.14, .14, 4)], '#c9a02e'); L.copias('hormigon', caja(.585, .585, .05, .008), [T(x, y, zp - .025) for x, y in g], '#b3aa9b', .07, rng)
    banco(L, T(6.6, -5.9, zp) @ Rz(180)); banco(L, T(9.6, -5.9, zp) @ Rz(180)); farola(L, T(12.4, -6.3, zp), 4.2, luz=False)
    R = T(-6.4, -5.9, zp) @ Rz(28); [L.mas('hierro', cil(.05, 2.9, 10), '#4a4f54', R @ T(x, 0, 0)) for x in (-1.15, 1.15)]; L.mas('lucido', caja(2.7, .1, .72, .03), '#5b064b', R @ T(0, 0, 2.5)); logo(R @ T(0, -.055, 2.5), .36, CREMA)
    gente(L, T(px - .25, yb - .95, zp) @ Rz(172), rng, '#3a4250', '#39414e', '#e8641e', '#e9e4d6', 'trabaja', 1.03); gente(L, T(px + 1.55, yb - 1.35, zp) @ Rz(140), rng, '#3a4250', '#39414e', '#e8641e', '#d9a22e', 'saluda', 1.03); caja_herr(L, T(px + .75, yb - 1.5, zp) @ Rz(20), rng)
    for x in (px - 2.1, px + 3.1): cono(L, T(x, yb - .95, zp), 1.1); cono(L, T(x + .1, yb - 2.9, zp), 1.1)
    gente(L, T(7.4, -5.3, zp) @ Rz(190), rng, '#6b5a4a', '#2f3038', pose='pie'); gente(L, T(9.9, -4.6, zp) @ Rz(215), rng, '#3f5060', '#2f3038', pose='pie'); foco(px, -.2, 2.9, 75, '#ffe4bd', .4); foco(px, -.9, 2.5, 45, '#ffd9a8', .3); foco(px + 3.5, -.2, 2.9, 60, '#ffe4bd', .5)
    L.cocer(); estudio(zs, (40, -40), .72, '#ffe6c8', .5, 1.); camara((px + .5, -1.8, 2.05), 16.5, -30, 13, 60, .5, .52, (5, 5), (px, -1.6, 2), 1400, 900)


def averia_senal():
    """Señal de entrada en rojo, en primer término, y un Avant esperando detrás."""
    rng = np.random.default_rng(55); L = Lote(); X0, X1, Y0, Y1 = -14, 30, -9, 10; K = (X0, X1, Y0, Y1); ZV = 1.6; v = Via([(-50, 1.6, ZV), (-10, 1.6, ZV), (12, 1.8, ZV), (50, 3.2, ZV)]); w = Via([(-50, -3.1, ZV), (-10, -3.1, ZV), (12, -2.9, ZV), (50, -1.5, ZV)]); dv = lambda x, y: np.minimum(v.dist(x, y)[0], w.dist(x, y)[0])
    def alto(x, y): n = fbm(np.asarray(x) * .09, np.asarray(y) * .09, 9, 3) - .5; z = 1. + 1.4 * n + 2.2 * paso(5, 10, y) * (.8 + n); b = paso(5., 2.7, dv(x, y)); return z * (1 - b) + (ZV - .85) * b
    S_, B_ = prado(.55); terreno(*K, 2.5, alto, S_, .24); zs = peana(L, *K, 2.5); suelo = lambda x, y: al(alto, x, y); [via(L, q, v_s(q, X0 + .25), v_s(q, X1 - .25), rng=rng) for q in (v, w)]; tren('s114', 'avant-nueva', v, v_s(v, -2.), 1)
    catenaria(L, v, [v_s(v, x) for x in (-11.5, 8.5, 28)], -1); catenaria(L, w, [v_s(w, x) for x in (-4.5, 12.5, 28.5)], 1); xs, ys = -7.6, -6.; semaforo(L, T(xs, ys, suelo(xs, ys) - .1) @ Rz(-38), 'rojo', 4.9, 1.12); foco(xs - 1., ys - 1.3, 6.6, 60, '#ff2a14', .2); semaforo(L, T(-5.2, 4.9, suelo(-5.2, 4.9) - .1) @ Rz(142), 'rojo', 4.2)
    L.mas('chapa', caja(1.1, .6, 1.5, .03, True), '#9aa0a0', T(-4.2, -6.9, suelo(-4.2, -6.9) - .05)); L.mas('hormigon', caja(1.3, .8, .2, .03, True), '#a79f93', T(-4.2, -6.9, suelo(-4.2, -6.9) - .08)); L.mas('chapa', caja(.03, .62, 1.3, .005, True), '#6f7576', T(-4.2, -6.9, suelo(-4.2, -6.9) + .05)); Q = v.marco(v_s(v, -2.))[:3, 3]; [foco(Q[0] - k, Q[1] - .1, ZV + 1.2, e, '#ffe6bd', .2) for k, e in ((1.5, 150), (4, 100))]
    libre = lambda x, y: (dv(x, y) > 2.9) * (np.hypot(x - xs, y - ys) > .9) * 1.; hierba(alto, sembrar(X0 + .3, X1 - .3, Y0 + .3, Y1 - .3, 30, lambda x, y: libre(x, y) * (.55 + .5 * fbm(x * .3, y * .3, 4)), rng), B_, .36, 5, rng); bosque('mata', sembrar(X0 + 1.5, X1 - 1.5, Y0 + 1.5, Y1 - 1.5, .2, lambda x, y: libre(x, y) * (np.hypot(x - xs, y - ys) > 2.2), rng), alto, rng, (.4, .9)); rocas(L, sembrar(X0 + 1, X1 - 1, Y0 + 1, Y1 - 1, .12, libre, rng), alto, rng, (.2, .7), '#8a7f6c'); planta(alto, K, .07, lambda x, y: (y > 6) * 1., ['encina', 'chopo', 'encina'], rng, (1., 1.3), 2.)
    L.cocer(); estudio(zs, (20, -62), .8, '#ffc793', .42, 1.2); camara((1.5, -1, 3.7), 40, -46, 11, 50, .5, .56, (5, 12), (-6, -4, 4), 1400, 900)


# ---- Revelado --------------------------------------------------------------------------------------------------
def borroso(I, s):
    """Gaussiana separable."""
    n = int(s * 3) + 1; g = np.exp(-(np.arange(-n, n + 1) / s) ** 2 / 2); g /= g.sum()
    for e in (0, 1): J = np.pad(I, [(n, n) if i == e else (0, 0) for i in range(3)], 'edge'); I = sum(p * np.take(J, np.arange(i, i + I.shape[e]), e) for i, p in enumerate(g))
    return I


def revelar(png, sal, tope=250, W=2000):
    """Sobre el fondo liso de la casa, con un punto de resplandor en las luces. Ajusta la calidad al peso."""
    from PIL import Image
    from scipy.ndimage import minimum_filter
    im = bpy.data.images.load(png); im.colorspace_settings.name = 'Non-Color'; w, h = im.size; q = np.empty(w * h * 4, 'f4'); im.pixels.foreach_get(q); q = q.reshape(h, w, 4)[::-1]; k = w / W; B = np.array([int(FONDO[i:i + 2], 16) for i in (1, 3, 5)], 'f4') / 255; a = q[..., 3:4]; s = minimum_filter(a[..., 0], 5)[..., None]; k_ = np.clip((a - s) / np.maximum(1 - s, 1e-3), 0, 1); k_ = np.where(a > .995, 1, k_); I = q[..., :3] * a + B * (1 - k_) * (1 - .6 * np.clip((s - .3) / .7, 0, 1))
    br = np.clip(I - .88, 0, 1) * a; I = I + borroso(br, 4 * k) * .7 + borroso(br, 14 * k) * .6; I = I + (I - borroso(I, .9 * k)) * .18; o = Image.fromarray((np.clip(I, 0, 1) * 255 + .5).astype('u1'))
    if not sal.endswith('.webp'): o.save(sal); return os.path.getsize(sal)
    for cal in (86, 84, 82, 79, 76, 72, 68, 62):
        o.save(sal, quality=cal, method=6)
        if os.path.getsize(sal) <= tope * 1024: break
    return os.path.getsize(sal)


def hoja(ancho=1000):
    from PIL import Image
    h = ancho * H // W; n = [x for x in LISTA if os.path.exists(f'{SAL}/{x}.webp')]; o = Image.new('RGB', (ancho * 2 + 10, (h + 10) * ((len(n) + 1) // 2)), (251, 244, 230))
    for i, x in enumerate(n): o.paste(Image.open(f'{SAL}/{x}.webp').resize((ancho, h), Image.LANCZOS), (i % 2 * (ancho + 10), i // 2 * (h + 10)))
    o.save(f'{TRAB}/hoja.jpg', quality=90); print(f'{TRAB}/hoja.jpg', *(f'{x} {os.path.getsize(f"{SAL}/{x}.webp") // 1024} KB' for x in n))


if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('nombre', nargs='?'); p.add_argument('--muestras', type=int, default=80); p.add_argument('--escala', type=float, default=1.); p.add_argument('--hilos', type=int, default=2); p.add_argument('--hoja', action='store_true'); p.add_argument('--recorte', help='x0,x1,y0,y1 en tantos por uno, para mirar un detalle'); a = p.parse_args(); os.makedirs(SAL, exist_ok=True); os.makedirs(TRAB, exist_ok=True)
    if a.hoja: hoja(); sys.exit()
    t = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); a.nombre = a.nombre.replace('-', '_'); W, H, KB = TAM.get(a.nombre, (W, H, 250)); globals()[a.nombre](); motor(round(W * a.escala), round(H * a.escala), a.muestras, a.hilos); r = bpy.context.scene.render; print('escena', round(time.time() - t), 's', flush=True)
    if a.recorte: r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, y0, y1 = map(float, a.recorte.split(',')); r.border_min_y, r.border_max_y = 1 - y1, 1 - y0
    fich = a.nombre.replace('_', '-'); crudo = f'{TRAB}/{fich}-crudo.png'; t = time.time(); r.filepath = crudo; bpy.ops.render.render(write_still=True); s = f'{SAL}/{fich}.webp' if a.escala == 1 and a.muestras >= 64 and not a.recorte else f'{TRAB}/{fich}-ensayo.png'; print('render', round(time.time() - t), 's', s, revelar(crudo, s, KB, W) // 1024, 'KB', flush=True); os.remove(crudo)
