"""Piezas de obra de los dioramas: viaductos, andenes, naves, maquinaria y edificios ferroviarios."""
import math
import numpy as np
from _maqueta import *  # noqa: F403


# ---- Piezas de las escenas --------------------------------------------------------------------------------------
def mesetas(base, Q):
    """El mismo terreno con un llano de radio r en cada (x, y, r): asiento de las casas."""
    Z = [float(base(np.array([float(x)]), np.array([float(y)]))[0]) for x, y, _ in Q]
    def f(x, y):
        z = base(x, y)
        for (a, b, r), k in zip(Q, Z): w = paso(r * 1.45, r, np.hypot(x - a, y - b)); z = z * (1 - w) + k * w
        return z
    return f
def al(alto, x, y): return float(alto(np.array([float(x)]), np.array([float(y)]))[0])
def v_s(v, x): return float(v.t[np.abs(v.P[:, 0] - x).argmin()])
def pinta_sobre(C, k, w): w = np.clip(w, 0, 1)[..., None]; return C * (1 - w) + c(k) * w


def viaducto(L, v, a, b, n, alto, zv, rng, ancho=5.2, piedra='#e6cfa2'):
    """Viaducto de sillería: dovelas, tímpanos de bloques, tajamares, imposta y pretil."""
    luz_ = (b - a) / n; pila = 2.1; R = (luz_ - pila) / 2; zt = zv - .9; zc = zt - 1.15 - R; cols = ['#cdb68c', '#c0a87e', '#d8c49e', '#b59c72', '#c9b38b']; col = lambda m: [cols[i] for i in rng.integers(0, 5, m)]
    p = v.en(np.array([a, b]))[0]; d = nor(p[1] - p[0]); M0 = np.eye(4); M0[:3, 0] = d; M0[:3, 1] = np.cross((0, 0, 1), d); M0[:3, 3] = p[0]; M0[2, 3] = 0; Lg = float(np.linalg.norm(p[1] - p[0])); luz_ = Lg / n; R = (luz_ - pila) / 2; zc = zt - 1.15 - R; h = ancho / 2; nb = 18; an = np.linspace(0, np.pi, nb + 1)
    for s in (-1, 1):                                       # caras: bloques fuera de los arcos
        Ms, r = [], .62
        for k in range(int((zt - zc) / r) + 1):
            z = zt - (k + .5) * (zt - zc) / (int((zt - zc) / r) + 1)
            for x in np.arange(-.9 + (k % 2) * .55, Lg + 1, 1.1):
                i = min(max(int(x / luz_), 0), n - 1); cx = (i + .5) * luz_
                if math.hypot(x - cx, z - zc) > R + .62: Ms.append(T(x, s * (h - .06), z) @ S(1.04, 1, r * .97 / .6))
        L.copias('piedra', caja(1., .3, .6, .05), M0 @ np.array(Ms), col(len(Ms)), .08, rng)
        for i in range(n):                                  # dovelas
            cx = (i + .5) * luz_; am = (an[1:] + an[:-1]) / 2; L.copias('piedra', caja(.72, .44, 2 * R * math.sin(np.pi / nb / 2) * 1.12, .05), M0 @ np.array([T(cx + (R + .33) * math.cos(t), s * (h - .05), zc + (R + .33) * math.sin(t)) @ Ry(-math.degrees(t)) for t in am]), '#d9c8a4', .1, rng)
        L.mas('piedra', caja(Lg + 2, .55, .32, .08), '#d9c8a4', M0 @ T(Lg / 2, s * (h + .12), zt + .02)); ms = np.arange(.3, Lg, 1.1); L.copias('piedra', caja(.34, .5, .36, .06), M0 @ np.array([T(x, s * (h + .08), zt - .3) for x in ms]), '#e0c99c', .1, rng)
        L.mas('piedra', caja(Lg + 2, .26, .62, .05, True), '#d3c09a', M0 @ T(Lg / 2, s * (h + .05), zt + .1)); L.mas('piedra', caja(Lg + 2.1, .42, .14, .05, True), '#decfae', M0 @ T(Lg / 2, s * (h + .05), zt + .7))
    for i in range(n):                                      # bóveda y macizo
        cx = (i + .5) * luz_; t = np.linspace(0, np.pi, 30); q = np.stack([cx + R * np.cos(t), zc + R * np.sin(t)], 1); V = np.array([(x, y, z) for x, z in q for y in (-h + .1, h - .1)] + [(x, y, zt) for x, _ in q for y in (-h + .1, h - .1)]); m = np.arange(29) * 2; L.mas('piedra', (V, [np.stack([m, m + 1, m + 3, m + 2], -1), np.stack([m, m + 2, m + 62, m + 60], -1), np.stack([m + 1, m + 61, m + 63, m + 3], -1)]), '#a8906a', M0)
    L.mas('hormigon', caja(Lg + 2, ancho - .3, .3, .05), '#a89a86', M0 @ T(Lg / 2, 0, zt + .05))
    for i in range(n + 1):                                  # pilas
        x = i * luz_; q = (M0 @ np.array([x, 0, 0, 1]))[:2]; z0 = min(al(alto, *q) - .8, zc - .6); L.mas('piedra', caja(pila - .16, ancho - .2, zt - zc + .2, .06, True), '#a8906a', M0 @ T(x, 0, zc - .1)); k = int((zc - z0) / .62) + 1; Ms, K = [], []
        for j in range(k):
            z = zc - (j + .5) * .62; g = 1 + .035 * (zc - z); w, d2 = pila * g, (ancho + .2) * g
            for s in (-1, 1):
                for u in range(2): Ms.append(T(x + (u - .5) * w / 2 + (.12 if j % 2 else -.12), s * (d2 / 2 - .2), z) @ S(w / 2 * .98 - (.0), .5, 1.))
                for u in range(5): Ms.append(T(x + s * (w / 2 - .2), (u - 2) * d2 / 5, z) @ S(.44, d2 / 5 * .97, 1.))
        L.copias('piedra', caja(1, 1, .6, .05), M0 @ np.array(Ms), col(len(Ms)), .08, rng); L.mas('piedra', caja(pila * .8, ancho * .9, zc - z0, .05, True), '#a88d68', M0 @ T(x, 0, z0)); L.mas('piedra', caja(pila + .5, ancho + .5, .36, .09), '#d9c8a4', M0 @ T(x, 0, zc - .02)); L.mas('piedra', caja(pila * 1.3 + .5, ancho * 1.25, 1.1, .14, True), '#b8a37c', M0 @ T(x, 0, z0 - .1 + .5))


def bandera(L, M, h=3., color=ROJO, ancho=1.5):
    L.mas('laton', cil(.055, h, 10), OCRE, M); L.mas('laton', bola(.12, 2), OCRE, M @ T(0, 0, h + .06)); u, v_ = np.meshgrid(np.linspace(0, 1, 24), np.linspace(0, 1, 10), indexing='ij'); V = np.stack([.05 + u * ancho, .16 * ancho * np.sin(u * 7.5) * u ** .6, h - .1 - v_ * ancho * .62 - .1 * u * (1 - .2 * v_)], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(23), np.arange(9), indexing='ij'); k = i * 10 + j; L.mas('tela', (V, [np.stack([k, k + 1, k + 11, k + 10], -1).reshape(-1, 4)]), pinta(color, (CREMA, (np.abs(v_ - .5) < .17).ravel().astype(float))), M)


def cono(L, M, e=1.): M = M @ S(e); L.mas('goma', caja(.5, .5, .07, .02, True), '#e14924', M); L.mas('pintura', torno([(.19, .06), (.16, .2)], 16), '#f0501f', M); L.mas('pintura', torno([(.16, .2), (.125, .36)], 16), CREMA, M); L.mas('pintura', torno([(.125, .36), (.095, .5)], 16), '#f0501f', M); L.mas('pintura', torno([(.095, .5), (.07, .6)], 16), CREMA, M); L.mas('pintura', torno([(.07, .6), (.035, .76), (.001, .77)], 16), '#f0501f', M)


def rueda(L, M, r=.36, a=.24): L.mas('goma', torno([(r * .6, -a / 2), (r * .92, -a / 2), (r, -a * .3), (r, a * .3), (r * .92, a / 2), (r * .6, a / 2)], 26), '#241f26', M @ Ry(90)); L.mas('acero', torno([(.001, -a * .42), (r * .2, -a * .5), (r * .3, -a * .3), (r * .62, -a * .4), (r * .62, a * .4), (r * .3, a * .3), (r * .2, a * .5), (.001, a * .42)], 20), '#cfc8c0', M @ Ry(90))


def furgoneta(L, M, color=CREMA, franja=ROJO):
    """Furgón de mantenimiento con puertas traseras abiertas, baca y rotativo. Morro hacia -y."""
    P = np.array([(2.55, .45), (2.6, 1.15), (2.45, 1.35), (1.55, 1.6), (.95, 2.5), (.7, 2.62), (-2.45, 2.62), (-2.6, 2.5), (-2.6, .45)]); R = M @ Rz(-90); w = 1.0; n = 7; a = np.linspace(0, np.pi, n)
    f = lambda k, y: np.c_[P[:, 0] * k, np.full(9, y), 1.5 + (P[:, 1] - 1.5) * k]; L.mas('pintura', anillos([f(.95, -w), f(1, -w + .1), f(1, w - .1), f(.95, w)]), color, R); L.mas('pintura', caja(5.14, 2.02, .3, .03), franja, R @ T(-.02, 0, 1.12)); L.mas('goma', caja(5.3, 2.02, .22, .06), '#3a3038', R @ T(0, 0, .5))
    for s in (-1, 1):
        L.mas('esmalte', extruye(np.array([(1.5, 1.68), (.98, 2.4), (.35, 2.4), (.35, 1.68)]), -.02, .02), '#2c3a48', R @ T(0, s * (w + .0), 0))
        for x in (1.6, -1.6): rueda(L, R @ T(x, s * .86, .38) @ Rz(90)); L.mas('goma', barrido([(-.1, -.03), (.1, -.03), (.1, .03), (-.1, .03)], [(x + .46 * math.cos(t), s * .98, .38 + .46 * math.sin(t)) for t in np.linspace(0, np.pi, 14)], arriba=(0, 1, 0)), '#3a3038', R)
        L.mas('luz', (lambda q: (q[0] * [.4, 1, .8], q[1]))(bola(.17, 2)), '#ffdca0', R @ T(2.55, s * .72, 1.)); L.mas('goma', caja(.12, .22, .3, .04), '#3a3038', R @ T(1.35, s * 1.14, 1.85)); L.mas('luz', caja(.06, .14, .34, .02), '#ff3a1e', R @ T(-2.6, s * .88, 1.))
    L.mas('esmalte', anillos([[(1.52, -.84, 1.68), (1.52, .84, 1.68), (1.03, .8, 2.42), (1.03, -.8, 2.42)], [(1.62, -.84, 1.68), (1.62, .84, 1.68), (1.1, .8, 2.46), (1.1, -.8, 2.46)]]), '#2c3a48', R)
    for x in (-2.1, -1.1, -.1): L.mas('hierro', caja(.06, 1.9, .06, .015), '#6a636c', R @ T(x, 0, 2.74))
    for s in (-1, 1): L.mas('hierro', caja(2.4, .05, .05, .015), '#6a636c', R @ T(-1.1, s * .9, 2.8))
    for i in range(2): L.mas('tabla', caja(2.6, .08, .1, .02), '#d99a4a', R @ T(-1.1, -.3 + i * .5, 2.86))
    for i in range(7): L.mas('tabla', caja(.05, .5, .05, .01), '#d99a4a', R @ T(-2.2 + i * .37, -.05, 2.86))
    L.mas('hierro', cil(.17, .06, 16), '#3a3038', R @ T(.45, 0, 2.6)); L.mas('luzfuerte', cil(.13, .2, 16, .05), '#ff9a2a', R @ T(.45, 0, 2.66)); p = (R @ np.array([.45, -.4, 3.2, 1]))[:3]; foco(*p, 160, '#ff9a2a', .15)


def torre_luz(L, M, h=4.6):
    L.mas('pintura', caja(1.3, .9, .8, .08, True), OCRE, M @ T(0, 0, .3)); L.mas('hierro', caja(.9, .04, .5, .02), '#5a4634', M @ T(0, -.46, .7))
    for s in (-1, 1): rueda(L, M @ T(s * .7, 0, .28), .28, .18)
    L.mas('hierro', cil(.07, h, 10), '#c9ccc9', M @ T(0, 0, 1)); L.mas('hierro', caja(1.9, .07, .07, .02), '#c9ccc9', M @ T(0, 0, h + .95))
    for s in (-.72, -.24, .24, .72): B = M @ T(s, -.1, h + 1.1) @ Rx(-24); L.mas('pintura', caja(.42, .2, .36, .05), '#3a3038', B); L.mas('luzfuerte', caja(.34, .03, .28, .02), '#ffe2b0', B @ T(0, -.11, 0))


def caja_herr(L, M, rng):
    L.mas('pintura', caja(1.1, .55, .42, .06, True), ROJO, M); L.mas('pintura', caja(1.14, .3, .09, .03, True), '#b93618', M @ T(0, .22, .42) @ Rx(38)); L.mas('hierro', tubo([(-.35, 0, .62), (-.35, 0, .78), (.35, 0, .78), (.35, 0, .62)], .03), '#3a3038', M @ T(0, .1, -.1))
    for i in range(5): L.mas('acero', caja(.06, .5, .05, .015), '#e6e2da', M @ T(-.4 + i * .2, rng.uniform(-.05, .05), .45) @ Rz(rng.uniform(-20, 20)) @ Rx(rng.uniform(5, 25)))
    L.mas('acero', caja(.09, .95, .05, .02), '#e6e2da', M @ T(-.95, -.35, .06) @ Rz(35)); L.mas('acero', torno([(.08, 0), (.15, 0), (.15, .06), (.08, .06)], 6), '#e6e2da', M @ T(-1.24, .06, .04))


def senal(L, v, s, lado, estado, h=4., z=-.5): semaforo(L, T(*v.marco(s, lado, z)[:3, 3]) @ Rz(-14), estado, h)
def v_s2(v, y): return float(v.t[np.abs(v.P[:, 1] - y).argmin()])


def anden(L, M, x0, x1, y0, y1, rng, h=.95):
    """Andén a lo largo de x con borde de piedra, franja ocre y solado de losas."""
    m, w = (x0 + x1) / 2, x1 - x0; L.mas('ladrillo', caja(w, y1 - y0 - .2, h - .15, .03, True), '#b9805c', M @ T(m, (y0 + y1) / 2, 0)); n, k = int(w / 1.05), max(1, int((y1 - y0 - 1.5) / .95)); dx, dy = w / n, (y1 - y0 - 1.5) / k
    i, j = np.meshgrid(np.arange(n), np.arange(k), indexing='ij'); Ms = [M @ T(x0 + (a + .5) * dx, y0 + .75 + (b + .5) * dy, h - .07) @ S(dx * .985, dy * .985, 1) for a, b in zip(i.ravel(), j.ravel())]; L.copias('hormigon', caja(1, 1, .14, .02), Ms, [['#c9b596', '#bda88a', '#d2bf9f'][(a + b) % 2 if rng.random() < .9 else 2] for a, b in zip(i.ravel(), j.ravel())], .05, rng)
    for y, s in ((y0, 1), (y1, -1)):
        q = np.arange(x0 + .6, x1, 1.2); L.copias('piedra', caja(1.18, .42, .2, .04), [M @ T(a, y + s * .2, h - .1) for a in q], '#dccaa8', .05, rng); L.copias('pintura', caja(1.18, .3, .15, .02), [M @ T(a, y + s * .58, h - .07) for a in q], '#f3b04a', .06, rng)


def marquesina(L, M, largo, ancho, n, rng, h=4.4, color='#41393f'):
    """Marquesina de andén: columnas de fundición, ménsulas y cubierta de vidrio a dos aguas invertidas."""
    xs = np.linspace(1, largo - 1, n + 1)
    for x in xs:
        B = M @ T(x, 0, 0); L.mas('esmalte', torno([(.3, 0), (.3, .3), (.2, .4), (.16, .9), (.2, .95), (.11, 1.05), (.09, h - .5), (.2, h - .35), (.14, h)], 14), color, B); L.mas('laton', torno([(.17, -.03), (.22, -.03), (.22, .03), (.17, .03)], 16), OCRE, B @ T(0, 0, .95))
        for s in (-1, 1): t = np.linspace(0, 1, 12); L.mas('esmalte', tubo(np.c_[0 * t, s * (.08 + ancho * .46 * t), h - 1.1 + 1.35 * np.sin(t * 1.57)], .05, 7), color, B); L.mas('hierro', tubo([(0, 0, h), (0, s * ancho / 2, h + .32)], .06), color, B); L.mas('hierro', torno([(.1, -.04), (.14, -.04), (.14, .04), (.1, .04)], 14), color, B @ T(0, s * .55, h - .25) @ Ry(90))
    for s in (-1, 1):
        L.mas('esmalte', caja(largo, .12, .3, .03), color, M @ T(largo / 2, s * ancho / 2, h + .3)); L.copias('esmalte', caja(.16, .05, .2, .02), [M @ T(a, s * ancho / 2, h + .1) for a in np.arange(.2, largo, .32)], '#cfc6b4'); a = math.degrees(math.atan2(.32, ancho / 2)); m = int(largo / .9)
        for i in range(m + 1): L.mas('hierro', tubo([(i * largo / m, 0, h + .04), (i * largo / m, s * ancho / 2, h + .36)], .03, 5), color, M)
        L.mas('cristal', caja(largo, ancho / 2, .03, .005), '#dff0ea', M @ T(largo / 2, s * ancho / 4, h + .22) @ Rx(s * a))
    for x in (xs[:-1] + xs[1:]) / 2: L.mas('luzfuerte', bola(.16, 2), '#ffc576', M @ T(x, 0, h - .35)); L.mas('hierro', tubo([(x, 0, h - .2), (x, 0, h)], .02), color, M); p = (M @ np.array([x, 0, h - .7, 1]))[:3]; foco(*p, 130)


def macetero(L, M, rng, flor=None):
    L.mas('piedra', torno([(.3, 0), (.34, .08), (.26, .16), (.42, .5), (.48, .55), (.48, .64), (.4, .64)], 18), '#e6d3ae', M); z = M[2, 3] + .6; bosque('mata', [(M[0, 3], M[1, 3])], lambda a, b: np.full(np.shape(a), z), rng, (.62, .72), 3, flor or [['#e14924', '#73863f', '#5f7a38'], ['#f3b04a', '#73863f', '#5f7a38'], ['#d9668a', '#73863f', '#4b6a3a']][rng.integers(3)])


def boca_tunel(L, M, rng, r=3.5, piedra='#cbb791', fondo=14., andamio=False, aletas=True):
    """Portal de sillería mirando a -y, con dovelas, aletas, andamio y guirnalda de bombillas."""
    zc = 2.9; cols = ['#cbb791', '#bda981', '#d6c5a2', '#b39d76']; Ms, W, Ht = [], 6.2, 8.2
    for k in range(int(Ht / .62)):
        for x in np.arange(-W + (k % 2) * .6, W + .1, 1.2):
            z = (k + .5) * .62; q = math.hypot(x, z - zc) if z > zc else abs(x)
            if q > r + .75 and z < Ht - .4 - max(0, abs(x) - 4.4) * 1.6: Ms.append(T(x, -.1, z) @ S(1.14, 1, 1))
    L.copias('piedra', caja(1, .7, .6, .05), [M @ m for m in Ms], [cols[i] for i in rng.integers(0, 4, len(Ms))], .08, rng); t = np.linspace(0, np.pi, 18)
    L.copias('piedra', caja(.85, .9, .6, .06), [M @ T((r + .4) * math.cos(a), -.2, zc + (r + .4) * math.sin(a)) @ Ry(-math.degrees(a)) for a in t], '#dccdac', .08, rng)
    for s in (-1, 1):
        L.copias('piedra', caja(.9, .9, .6, .06), [M @ T(s * (r + .42), -.2, .3 + i * .62) for i in range(4)], '#dccdac', .08, rng)
        for i in range(7 if aletas else 0): L.mas('piedra', caja(.7, 1.15, .6, .05), cols[i % 4], M @ T(s * (4.9 + .1 * i), -.9 - i * 1.05, max(.3, 4.6 - i * .68)) @ S(1, 1, max(.3, 4.6 - i * .68) / .3))
    L.mas('piedra', caja(9.6, 1.1, .42, .08), '#dccdac', M @ T(0, -.2, Ht - .25)); L.mas('piedra', caja(1.5, 1.05, 1.2, .1), '#dccdac', M @ T(0, -.25, zc + r + .75)); L.mas('laton', torno([(.3, 0), (.42, 0), (.42, .1), (.3, .1)], 24), OCRE, M @ T(0, -.78, zc + r + .8) @ Rx(90)); L.mas('laton', caja(1.1, .08, .1, .02), OCRE, M @ T(0, -.82, zc + r + .8))
    a = np.linspace(0, np.pi, 26); q = np.stack([r * np.cos(a), zc + r * np.sin(a)], 1); q = np.r_[[(r, -.2)], q, [(-r, -.2)]]; V = np.array([(x, y, z) for x, z in q for y in (-.3, fondo)]); m = np.arange(len(q) - 1) * 2; L.mas('ladrillo', (V, [np.stack([m, m + 2, m + 3, m + 1], -1)]), '#8a6248', M); L.mas('mate', caja(8, .2, 8, .02, True), '#160a12', M @ T(0, fondo - .2, -.5))
    for y in np.arange(2, fondo - 1, 4): L.mas('luzfuerte', bola(.13, 1), '#ffbf66', M @ T(r - .45, y, zc + 1.5)); L.mas('luzfuerte', bola(.13, 1), '#ffbf66', M @ T(-r + .45, y, zc + 1.5))
    if not andamio: return
    for x in (4., 6.1):                                      # andamio
        for y in (-1.1, -2.3): L.mas('hierro', tubo([(x, y, 0), (x, y, 7.4)], .05), '#d9c9b0', M)
    for z in (2.2, 4.4, 6.6):
        L.mas('tabla', caja(2.5, 1.3, .09, .02), '#d99a4a', M @ T(5.05, -1.7, z)); [L.mas('hierro', tubo([(3.9, y, z + .9), (6.2, y, z + .9)], .035), '#d9c9b0', M) for y in (-1.1, -2.3)]; L.mas('hierro', tubo([(4, -2.3, z - 2.2), (6.1, -2.3, z)], .035), '#d9c9b0', M)
    gente(L, M @ T(5.2, -1.7, 4.45) @ Rz(200), rng, '#3a4a68', '#3a4a68', '#ff6a1e', '#f3b04a', 'trabaja', 1.1)


def celosia(L, M, h, w, color, cada=None):
    """Torre de celosía de sección cuadrada a lo largo de z."""
    cada = cada or w * 1.1; n = max(1, int(h / cada)); k = h / n; q = w / 2
    for x, y in ((-q, -q), (q, -q), (q, q), (-q, q)): L.mas('pintura', caja(w * .11, w * .11, h, .01, True), color, M @ T(x, y, 0))
    for i in range(n):
        for j, (a, b) in enumerate((((-q, -q), (q, -q)), ((q, -q), (q, q)), ((q, q), (-q, q)), ((-q, q), (-q, -q)))): a, b = (a, b) if i % 2 else (b, a); L.mas('pintura', tubo([(*a, i * k), (*b, i * k + k)], w * .035, 5), color, M); L.mas('pintura', tubo([(*a, i * k), (*b, i * k)], w * .035, 5), color, M)


def grua_torre(L, M, h, pluma, giro, carro, rng, color='#c99a2e', carga='via', cable=.62):
    L.mas('hormigon', caja(3, 3, .5, .08, True), '#b9ac9b', M); celosia(L, M, h, 1.5, color, 1.9); C = M @ T(0, 0, h) @ Rz(giro); L.mas('pintura', cil(.75, .4, 20), '#3a3038', C); L.mas('pintura', caja(1.1, 1.3, 1.5, .08, True), CREMA, C @ T(1.05, -.5, -.1)); L.mas('esmalte', caja(1.0, .06, .8, .02), '#2c3a48', C @ T(1.05, -1.15, .95)); L.mas('esmalte', caja(.06, 1., .8, .02), '#2c3a48', C @ T(1.6, -.5, .95)); celosia(L, C @ T(0, 0, .4), 2.9, .8, color)
    celosia(L, C @ T(0, 0, .7) @ Rx(90), pluma, .75, color); celosia(L, C @ T(0, 0, .7) @ Rx(-90), 5., .75, color); L.mas('hormigon', caja(1.4, 1.5, 1.7, .08), '#a89a86', C @ T(0, 4.6, .2))
    for y in (-pluma * .85, -pluma * .45, 4.6): L.mas('hierro', tubo([(0, 0, 3.4), (0, y, 1.1)], .035, 5), '#3a3038', C)
    L.mas('pintura', caja(.8, .9, .3, .05), ROJO, C @ T(0, -carro, .2)); z = h - 5.6; [L.mas('hierro', tubo([(s * .12, -carro, .1), (s * .12, -carro, -z * cable)], .025, 5), '#3a3038', C) for s in (-1, 1)]; G = C @ T(0, -carro, -z * cable - .3); L.mas('pintura', caja(.5, .3, .6, .06), ROJO, G); L.mas('hierro', tubo([(0, 0, -.3), (.16, 0, -.45), (.05, 0, -.62), (-.1, 0, -.52)], .05, 6), '#3a3038', G); G = G @ Rz(-giro + 18)
    if carga == 'ferralla': [L.mas('hierro', tubo([(0, 0, -.55), (s * 2, 0, -1.9)], .025, 5), '#3a3038', G) for s in (-1, 1)]; L.copias('hierro', tubo([(-4, 0, 0), (4, 0, 0)], .035, 5), [G @ T(0, (i % 9 - 4) * .08, -2.1 + i // 9 * .08) for i in range(45)], '#7a4a34'); return
    if carga == 'cubilote': L.mas('pintura', torno([(.2, -3.2), (.8, -2.2), (.8, -1.2), (.7, -1.2)], 20), '#a8382a', G); [L.mas('hierro', tubo([(0, 0, -.55), (s * .75, 0, -1.2)], .03, 5), '#3a3038', G) for s in (-1, 1)]; return
    for s in (-1, 1): L.mas('hierro', tubo([(0, 0, -.55), (s * 1.9, 0, -1.9)], .03, 5), '#3a3038', G); L.mas('acero', caja(5.6, .14, .16, .03), '#b9a79a', G @ T(0, s * .754, -2.14)); L.mas('hierro', caja(.12, 1.7, .1, .02), '#3a3038', G @ T(s * 1.9, 0, -1.98))
    L.copias('hormigon', caja(.27, 2.5, .2, .035), [G @ T(x, 0, -2.33) for x in np.arange(-2.5, 2.6, .62)], '#d6c7ae', .1, rng); L.mas('luzfuerte', bola(.14, 1), '#ff3a1e', C @ T(0, 0, 3.5))


def orugas(L, M, l=3.4, w=.55, h=.8):
    """Oruga a lo largo de y."""
    t = np.linspace(0, 2 * np.pi, 40, endpoint=False); q = np.stack([np.sign(np.cos(t)) * (l / 2 - h / 2) + np.cos(t) * h / 2, h / 2 + np.sin(t) * h / 2], 1); L.mas('goma', anillos([np.c_[np.full(40, -w / 2), q], np.c_[np.full(40, w / 2), q]]), '#2c262c', M); p = np.r_[q, q[:1]]; d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; s = np.arange(0, d[-1], .2)
    for a in s: y, z = np.interp(a, d, p[:, 0]), np.interp(a, d, p[:, 1]); y2, z2 = np.interp(a + .05, d, p[:, 0]), np.interp(a + .05, d, p[:, 1]); L.mas('hierro', caja(w + .06, .12, .07, .015), '#4a424a', M @ T(0, y, z) @ Rx(math.degrees(math.atan2(z2 - z, y2 - y))))
    for y in np.linspace(-l / 2 + h / 2, l / 2 - h / 2, 5): L.mas('hierro', cil(h * .33, w + .05, 16), '#6a5f68', M @ T(-w / 2 - .025, y, h * .48) @ Ry(90))


def excavadora(L, M, rng, color=OCRE):
    """Mira a -y."""
    for s in (-1, 1): orugas(L, M @ T(s * .95, 0, 0))
    L.mas('hierro', cil(.7, .35, 20), '#3a3038', M @ T(0, 0, .6)); B = M @ T(0, 0, .95) @ Rz(-14); L.mas('pintura', caja(2.3, 3., .35, .08, True), color, B @ T(0, .3, 0)); L.mas('pintura', caja(2.2, 1.5, 1.05, .16, True), color, B @ T(0, 1.05, .3)); L.mas('pintura', caja(2.24, .5, .5, .12, True), '#4a3a30', B @ T(0, 1.7, .25)); L.mas('hierro', cil(.08, .5, 10), '#3a3038', B @ T(.6, 1., 1.3))
    L.mas('pintura', caja(.95, 1.35, 1.6, .1, True), color, B @ T(-.62, -.35, .3)); L.mas('esmalte', caja(.8, 1.39, .95, .05), '#2c3a48', B @ T(-.62, -.35, 1.3)); L.mas('esmalte', caja(.99, 1.1, .95, .05), '#2c3a48', B @ T(-.62, -.35, 1.3)); L.mas('pintura', caja(1.02, 1.45, .1, .04), CREMA, B @ T(-.62, -.35, 1.93)); L.mas('luzfuerte', cil(.1, .18, 12), '#ff9a2a', B @ T(-.62, 0, 1.96))
    for i in range(5): L.mas('hierro', caja(1.2, .04, .05, .01), '#4a3a30', B @ T(.2, 1.81, .55 + i * .14))
    X = B @ T(.35, -.9, .5) @ Rz(90); brazo = np.array([(0, .0), (-.1, .45), (1.1, 2.5), (1.75, 2.95), (3.05, 2.5), (3., 2.15), (1.7, 2.4), (.5, .05)]) * [-1, 1]; L.mas('pintura', extruye(brazo[::-1], -.17, .17, .04), color, X); L.mas('pintura', extruye(np.array([(-2.75, 2.75), (-3.1, 2.75), (-3.9, .55), (-3.65, .4), (-2.8, 2.2)]), -.13, .13, .03), color, X)
    for a, b in (((-.35, .15), (-1.25, 2.1)), ((-1.3, 2.95), (-2.75, 2.95))): L.mas('acero', tubo([(a[0], 0, a[1]), (b[0], 0, b[1])], .06), '#e6e2da', X); L.mas('pintura', tubo([(a[0], 0, a[1]), (a[0] * .5 + b[0] * .5, 0, a[1] * .5 + b[1] * .5)], .1), '#4a3a30', X)
    t = np.linspace(-.4, 2.6, 12); cu = np.stack([-3.35 + .62 * np.cos(t + 1.9), .05 + .62 * np.sin(t + 1.9)], 1); L.mas('hierro', barrido([(-.55, -.03), (.55, -.03), (.55, .03), (-.55, .03)], np.c_[cu[:, 0], 0 * t, cu[:, 1]], arriba=(0, 0, 1)) if False else anillos([np.c_[cu[:, 0], np.full(12, -.5), cu[:, 1]], np.c_[cu[:, 0], np.full(12, .5), cu[:, 1]]]), '#5a4a42', X)
    for y in (-.4, -.13, .13, .4): L.mas('acero', caja(.3, .1, .09, .02), '#cfc8c0', X @ T(cu[-1, 0] + .05, y, cu[-1, 1]) @ Ry(40))
    L.mas('tierra', (lambda q: (q[0] * [1, 1.2, .7], q[1]))(bola(.42, 2)), '#a5805c', X @ T(-3.4, 0, .3))


def volquete(L, M, rng, color=ROJO):
    """Mira a -y."""
    for y in (-1.9, .9, 2.1):
        for s in (-1, 1): rueda(L, M @ T(s * 1.02, y, .52), .52, .36)
    L.mas('hierro', caja(1.3, 5.6, .3, .04), '#3a3038', M @ T(0, .2, .8)); L.mas('pintura', caja(2.3, 1.5, 1.75, .16, True), color, M @ T(0, -2., .75)); L.mas('esmalte', caja(2.05, .1, .75, .05), '#2c3a48', M @ T(0, -2.74, 1.95)); [L.mas('esmalte', caja(.06, .9, .65, .04), '#2c3a48', M @ T(s * 1.14, -2.1, 1.95)) for s in (-1, 1)]; L.mas('pintura', caja(2.35, .2, .4, .06), CREMA, M @ T(0, -2.78, .8)); [L.mas('luz', bola(.13, 2), '#ffdca0', M @ T(s * .85, -2.86, 1.05)) for s in (-1, 1)]; L.mas('esmalte', caja(1.4, .06, .32, .03), '#3a3038', M @ T(0, -2.78, 1.3))
    K = M @ T(0, .95, 1.05) @ Rx(0); P = np.array([(-1.0, 0), (1.0, 0), (1.25, 1.25), (-1.25, 1.25)]); L.mas('pintura', anillos([np.c_[P[:, 0], np.full(4, -1.9), P[:, 1]], np.c_[P[:, 0], np.full(4, 1.95), P[:, 1]]]), OCRE, K)
    for y in np.linspace(-1.7, 1.8, 6): [L.mas('pintura', tubo([(s * 1.03, y, .0), (s * 1.3, y, 1.25)], .06, 4), '#d99434', K) for s in (-1, 1)]
    L.mas('pintura', caja(2.66, .1, .14, .03), '#d99434', K @ T(0, -1.9, 1.25)); V, F = bola(1., 3); V = V * [1.15, 1.8, .8] * (1 + .35 * (fbm(V[:, 0] * 3, V[:, 1] * 3, 2) - .5))[:, None]; L.mas('tierra', (V, F), '#a5805c', K @ T(0, 0, 1.15))


def monton(L, M, r, rng, color='#a5805c'):
    V, F = bola(1., 4); V = V * [r, r * .85, r * .8]; V = V * (1 + .4 * (fbm(V[:, 0] * 1.5 + r, V[:, 1] * 1.5, 2) - .5))[:, None]; V[:, 2] = np.maximum(V[:, 2], -.2); L.mas('tierra', (V, F), color, M); n = 40; a = rng.uniform(0, 6.28, n); d = r * rng.uniform(.5, 1.25, n); L.copias('roca', bola(1., 0), [M @ T(d[i] * math.cos(a[i]), d[i] * math.sin(a[i]) * .85, max(0, r * .8 * math.sqrt(max(0, 1 - (d[i] / r) ** 2)))) @ Rz(i * 40) @ S(rng.uniform(.06, .2)) for i in range(n)], '#b59a7a', .2, rng)


def barrera(L, M):
    for s in (-1, 1): L.mas('pintura', caja(.07, .5, .06, .01), '#3a3038', M @ T(s * .7, 0, .03)); L.mas('pintura', caja(.07, .07, 1., .01, True), CREMA, M @ T(s * .7, 0, 0))
    for z in (.5, .85):
        for i in range(6): L.mas('pintura', caja(.3, .05, .2, .01), ROJO if i % 2 else CREMA, M @ T(-.75 + i * .3, -.05, z))
    L.mas('luzfuerte', cil(.08, .14, 12), '#ff9a2a', M @ T(-.7, 0, 1.))


def nave_hierro(L, M, W, Lg, h0, H_, rng, color='#41393f'):
    """Gran marquesina: arcos de celosía cada pocos metros, correas, lunas y frente acristalado en abanico."""
    n = 6; t = np.linspace(0, np.pi, 41); f = lambda k: np.stack([-W / 2 * k * np.cos(t), h0 + (H_ - h0) * (1 - (1 - k) * 1.3) * np.sin(t) ** .82], 1); e, i_ = f(1.), f(.94)
    for j in range(n + 1):
        y = j * Lg / n; g = .11 if j else .17
        for q in (e, i_): L.mas('esmalte', tubo(np.c_[q[:, 0], np.full(41, y), q[:, 1]], g, 7), color, M)
        for k in range(0, 40): a, b = (e[k], i_[k + 1]) if k % 2 else (i_[k], e[k + 1]); L.mas('hierro', tubo([(a[0], y, a[1]), (b[0], y, b[1])], .045, 5), color, M)
        for s in (-1, 1): L.mas('esmalte', torno([(.5, 0), (.5, .5), (.34, .62), (.26, h0 - .5), (.42, h0 - .3), (.42, h0)], 16), color, M @ T(s * W / 2 * .97, y, 0)); L.mas('laton', torno([(.3, -.05), (.42, -.05), (.42, .05), (.3, .05)], 18), OCRE, M @ T(s * W / 2 * .97, y, h0 - .55))
    for k in range(0, 41, 4): L.mas('hierro', caja(.1, Lg, .14, .02), color, M @ T(e[k, 0], Lg / 2, e[k, 1]))
    for k in range(0, 40, 1):
        a, b = e[k], e[k + 1]
        if 9 <= k < 31 and True: L.mas('cristal', anillos([[(a[0], .1, a[1]), (a[0], Lg, a[1])], [(b[0], .1, b[1]), (b[0], Lg, b[1])]], False), '#dff0ea', M)
        else: L.mas('teja', anillos([[(a[0], .1, a[1] + .02), (a[0], Lg, a[1] + .02)], [(b[0], .1, b[1] + .02), (b[0], Lg, b[1] + .02)]], False), '#6f6a6c', M)
    zb = h0 + 2.2; q = f(.955); q = q[q[:, 1] > zb]; L.mas('esmalte', caja(q[-1, 0] - q[0, 0], .3, .4, .05), color, M @ T(0, 0, zb)); L.mas('cristal', (np.vstack([[(0, -.02, zb)], np.c_[q[:, 0], np.full(len(q), -.02), q[:, 1]]]), [np.array([[0, k + 1, k + 2] for k in range(len(q) - 1)])]), '#cfdcdc', M)
    for k in range(0, len(q), 2): L.mas('hierro', tubo([(q[k, 0] * .16, 0, zb + (q[k, 1] - zb) * .16), (q[k, 0], 0, q[k, 1])], .06, 5), color, M)
    for r in (.16, .42, .7): L.mas('hierro', tubo(np.c_[q[:, 0] * r, np.zeros(len(q)), zb + (q[:, 1] - zb) * r], .06, 5), color, M)
    esfera(L, M @ T(0, -.3, zb + 2.1), 1.25)
    L.mas('esmalte', torno([(.5, 0), (.3, .3), (.14, .5), (.2, .7), (.02, 1.5)], 14), color, M @ T(0, 0, H_)); [L.mas('laton', bola(.24, 2), OCRE, M @ T(s * W * .485, 0, h0 + .5)) for s in (-1, 1)]
    for y in np.linspace(3, Lg - 3, 3):
        for x in (-4.1, 4.1): p = (M @ np.array([x, y, 7.5, 1]))[:3]; foco(*p, 900, '#ffc27a', .5); L.mas('luzfuerte', bola(.28, 2), '#ffc576', M @ T(x, y, 7.9)); L.mas('hierro', tubo([(x, y, 8), (x, y, H_ - 1)], .025, 4), color, M)


def palacete(L, M, rng, muro='#e9b98e'):
    """Edificio de viajeros: dos plantas, arcos, cornisa y torre."""
    w, d, h = 11.5, 7, 7.6; L.mas('muro', caja(w, d, h, .08, True), muro, M); L.mas('piedra', caja(w + .3, d + .3, .9, .08, True), '#e6d3ae', M)
    for z in (4., h): L.mas('piedra', caja(w + .5, d + .5, .34, .08), '#f3e6cb', M @ T(0, 0, z))
    a = np.linspace(0, np.pi, 12); arco = np.r_[[(.65, 0)], np.stack([.65 * np.cos(a), 1.7 + .65 * np.sin(a)], 1), [(-.65, 0)]]
    for g, n, l, D in ((0, 5, w, d), (-90, 3, d, w), (90, 3, d, w)):
        for i in range(n):
            x = (i - (n - 1) / 2) * l / n; R = M @ Rz(g) @ T(x, -D / 2, 0); luzv = rng.random() < .8; L.mas('luzsuave' if luzv else 'esmalte', extruye(arco, -.04, .02), '#ffb65c' if luzv else '#3a3446', R @ T(0, 0, .75)); L.mas('piedra', barrido([(-.13, -.14), (.13, -.14), (.13, .14), (-.13, .14)], np.c_[arco[:, 0] * 1.12, np.full(len(arco), -.03), arco[:, 1] * 1.04], arriba=(0, 1, 0)), '#f3e6cb', R @ T(0, 0, .75)); L.mas('mate', caja(.06, .1, 2.3, .01, True), CREMA, R @ T(0, -.05, .75)); L.mas('mate', caja(1.3, .1, .06, .01), CREMA, R @ T(0, -.05, 2.45)); ventana(L, R @ T(0, -.02, 4.9), .95, 1.6, contra='#4f6b52' if g == 0 else None, luz=rng.random() < .5)
            L.mas('piedra', caja(.3, .25, h - .2, .05, True), '#f3e6cb', R @ T(l / n / 2, 0, .1))
    C = M @ T(0, 0, h + .2); L.copias('piedra', torno([(.1, 0), (.14, .12), (.07, .2), (.12, .5), (.1, .6)], 8), [C @ T(x, s * d / 2, 0) for x in np.arange(-w / 2, w / 2 + .1, .42) for s in (-1, 1)], '#f3e6cb'); [L.mas('piedra', caja(w + .3, .28, .14, .03), '#f3e6cb', C @ T(0, s * d / 2, .65)) for s in (-1, 1)]; L.mas('teja', anillos([rredondo(-w / 2 + .5, w / 2 - .5, -d / 2 + .5, d / 2 - .5, .05, 0, 2), rredondo(-w / 2 + 2.4, w / 2 - 2.4, -.3, .3, .05, 1.9, 2)]), '#b4512f', C)
    B = C @ T(-3.2, -1.4, 0); L.mas('muro', caja(2.9, 2.9, 3.6, .06, True), muro, B); L.mas('piedra', caja(3.3, 3.3, .3, .06), '#f3e6cb', B @ T(0, 0, 3.6)); L.mas('teja', torno([(2.0, 3.75), (1.75, 4.5), (1., 5.5), (.25, 6), (.2, 6.3), (.02, 7)], 8), '#5b2a4a', B @ Rz(22.5))
    for g in (0, -90, 90): R = B @ Rz(g) @ T(0, -1.48, 2.1); L.mas('luzreloj', cil(.85, .06, 32), '#ffedca', R @ Rx(90)); L.mas('laton', torno([(.8, 0), (.96, 0), (.96, .12), (.8, .12)], 32), OCRE, R @ Rx(90)); [L.mas('esmalte', caja(.09, .03, l, .01, True), '#2a1026', R @ T(0, -.09, 0) @ Ry(q)) for q, l in ((-58, .45), (54, .65))]


def fuente(L, M, rng):
    L.mas('piedra', torno([(3.6, 0), (3.6, .22), (3.3, .26), (3.3, .8), (3.45, .86), (3.45, 1.), (3.05, 1.), (3.05, .3), (.01, .3)], 48), '#ecdcb9', M); L.mas('agua', torno([(3.06, .78), (.01, .8)], 48), '#3f8f96', M); L.mas('piedra', torno([(.95, .3), (.7, .9), (.36, 1.2), (.3, 2.), (.5, 2.15), (1.9, 2.5), (2., 2.62), (1.85, 2.66), (.3, 2.5), (.26, 3.2), (.4, 3.3), (1.05, 3.55), (1.1, 3.66), (.95, 3.68), (.15, 3.6), (.13, 4.1), (.26, 4.3), (.02, 4.7)], 32), '#ecdcb9', M); L.mas('agua', torno([(1.84, 2.6), (.3, 2.6)], 32), '#5fb0b0', M)
    for n, r0, z0, r1, z1, sube in ((14, 1.95, 2.62, 2.5, .8, .15), (9, 1.05, 3.66, 1.5, 2.6, .12), (7, .1, 4.5, .8, 3.66, .7)):
        for i in range(n): a = i * 2 * np.pi / n + r0; t = np.linspace(0, 1, 12); r = r0 + (r1 - r0) * t; z = z0 + (z1 - z0) * t ** 2 + sube * np.sin(t * np.pi); L.mas('espuma', tubo(np.c_[r * np.cos(a), r * np.sin(a), z], .05, 6), '#e8f6f4', M); L.mas('espuma', bola(.16, 1), '#e8f6f4', M @ T(r1 * math.cos(a), r1 * math.sin(a), z1) @ S(1, 1, .35))
    for i in range(8): a = i * np.pi / 4; L.mas('piedra', bola(.2, 2), '#f6ead0', M @ T(3.45 * math.cos(a), 3.45 * math.sin(a), 1.1))
    p = (M @ np.array([0, -2.6, 2., 1]))[:3]; foco(*p, 140, '#ffe0b0', .3)


def taxi(L, M, color=CREMA):
    """Coche pequeño de chapa, morro a -y."""
    P = np.array([(-2., .35), (2., .35), (2.05, .8), (1.9, .98), (1., 1.08), (.5, 1.62), (-.95, 1.66), (-1.5, 1.1), (-2., 1.)]); R = M @ Rz(-90); f = lambda k, y: np.c_[P[:, 0] * k, np.full(9, y), .9 + (P[:, 1] - .9) * k]; L.mas('esmalte', anillos([f(.9, -.85), f(1, -.72), f(1, .72), f(.9, .85)]), color, R); L.mas('esmalte', extruye(np.array([(.88, 1.1), (.42, 1.55), (-.9, 1.58), (-1.3, 1.12)]), -.87, .87, .05), '#2c3a48', R)
    L.mas('esmalte', anillos([[(1.02, -.6, 1.12), (1.02, .6, 1.12), (.55, .56, 1.6), (.55, -.56, 1.6)], [(1.08, -.6, 1.14), (1.08, .6, 1.14), (.6, .56, 1.63), (.6, -.56, 1.63)]]), '#2c3a48', R)
    for x in (1.25, -1.25): [rueda(L, R @ T(x, s * .74, .34) @ Rz(90), .34, .22) for s in (-1, 1)]
    for s in (-1, 1): L.mas('luz', bola(.12, 2), '#ffdca0', R @ T(1.98, s * .55, .78)); L.mas('luz', caja(.05, .2, .1, .02), '#ff3a1e', R @ T(-1.98, s * .55, .82))
    L.mas('luz', caja(.14, .4, .14, .03), '#9dffb0', R @ T(-.2, 0, 1.72))


def portico(L, M, W, ys, est, rng, h=6.3):
    """Pórtico de señales de celosía a lo ancho de y, con una señal sobre cada vía."""
    for y in (0, W): celosia(L, M @ T(0, y, 0), h + .8, .62, '#cfd3d2')
    celosia(L, M @ T(0, -.3, h) @ Rx(-90), W + .6, .72, '#cfd3d2')
    for y, k in zip(ys, est):
        B = M @ T(-.5, y + 11.6 - .9, h - 1.25) @ Rz(-62); L.mas('hierro', cil(.05, 1, 8), '#cfd3d2', B @ T(0, .15, .9)); L.mas('pintura', caja(.62, .2, 1.55, .09), '#241a26', B); L.mas('pintura', caja(.8, .05, 1.74, .02), CREMA, B @ T(0, .1, 0))
        for i, (n, q) in enumerate((('verde', '#3dffa0'), ('ambar', '#ffb02e'), ('rojo', '#ff3a1e'))): L.mas('luzfuerte' if n == k else 'esmalte', cil(.17, .06, 16), q if n == k else c(q) * .1, B @ T(0, -.09, -.48 + .48 * i) @ Rx(90))


def mastil(L, M, h, rng):
    celosia(L, M, h, .6, '#cfd3d2'); L.mas('hierro', caja(2.4, .3, .2, .03), '#3a3038', M @ T(0, 0, h + .1))
    for x in (-.95, -.32, .32, .95): B = M @ T(x, -.2, h + .3) @ Rx(-40); L.mas('pintura', caja(.5, .25, .42, .05), '#3a3038', B); L.mas('luzfuerte', caja(.42, .03, .34, .02), '#ffe2b0', B @ T(0, -.13, 0))


def torre_mando(L, M, rng):
    """Torre de enclavamientos: fuste de ladrillo y cabina acristalada encendida."""
    L.mas('ladrillo', caja(5.4, 4.2, 4.6, .08, True), '#a5694a', M); L.mas('piedra', caja(5.8, 4.6, .6, .08, True), '#e6d3ae', M); L.mas('piedra', caja(6.4, 5.2, .36, .08), '#f3e6cb', M @ T(0, 0, 4.7)); [ventana(L, M @ T(x, -2.12, 1.6), .9, 1.5, luz=x > 0) for x in (-1.6, 0, 1.6)]
    L.mas('luzsuave', caja(5.2, 4., 1.9, .05, True), '#ffc274', M @ T(0, 0, 4.9)); n = 6
    for i in range(n + 1): [L.mas('esmalte', caja(.14, .14, 1.9, .02, True), '#4a1a40', M @ T(-2.65 + i * 5.3 / n, s * 2.05, 4.9)) for s in (-1, 1)]
    for i in range(5): [L.mas('esmalte', caja(.14, .14, 1.9, .02, True), '#4a1a40', M @ T(s * 2.65, -2.05 + i * 1.02, 4.9)) for s in (-1, 1)]
    for z in (5.1, 6.1): L.mas('esmalte', caja(5.46, 4.26, .1, .02), '#4a1a40', M @ T(0, 0, z))
    L.mas('teja', anillos([rredondo(-3.5, 3.5, -2.9, 2.9, .1, 6.8, 2), rredondo(-3.4, 3.4, -2.8, 2.8, .1, 7.05, 2), rredondo(-1.4, 1.4, -.15, .15, .05, 8.5, 2)]), '#b4512f', M); L.mas('hierro', cil(.05, 2.4, 8), '#e6e2da', M @ T(1, 0, 8.3)); L.mas('luzfuerte', bola(.13, 1), '#ff3a1e', M @ T(1, 0, 10.8)); [L.mas('hierro', tubo([(-3.1, -2.5 + i * 0, 4.9 + z), (3.1, -2.5, 4.9 + z)], .035), '#e6e2da', M) for i, z in ((0, .5), (0, .9))]
    for i in range(12): L.mas('hormigon', caja(1., .36, .1, .02), '#cdb994', M @ T(3.4, -2.2 + i * .36, .35 + i * .39))


def nave_ladrillo(L, M, xs, rng, h=7.4, fondo=11):
    """Cochera de ladrillo con un portón de arco por vía y dientes de sierra acristalados. Frente a -y."""
    p = xs[1] - xs[0]; n = len(xs); W = n * p + 1.2; a = np.linspace(0, np.pi, 16); r = 2.4; zc = 4.1; R0 = M @ T(-W / 2, 0, 0); K = ['#a5694a', '#985d40', '#ad7352', '#8b5339']
    Ms, C_ = [], []
    for k in range(int(h / .3)):
        for x in np.arange(.3 + (k % 2) * .3, W, .6):
            z = (k + .5) * .3; i = int(np.clip((x - .6) / p, 0, n - 1)); d = abs(x - (.6 + (i + .5) * p)); q = math.hypot(d, max(0, z - zc))
            if q > r + .42: Ms.append(R0 @ T(x, 0, z)); C_.append(K[rng.integers(4)])
    L.copias('ladrillo', caja(.585, .7, .285, .025), Ms, C_, .1, rng); L.mas('ladrillo', caja(W, .4, h - zc - r - .5, .02), '#7b4a35', R0 @ T(W / 2, .1, (h + zc + r + .5) / 2))
    for i in range(n):
        B = R0 @ T(.6 + (i + .5) * p, 0, 0); L.copias('piedra', caja(.5, .86, .44, .05), [B @ T((r + .22) * math.cos(t), -.04, zc + (r + .22) * math.sin(t)) @ Ry(-math.degrees(t)) for t in np.linspace(0, np.pi, 17)], '#d9c8a4', .08, rng); [L.copias('piedra', caja(.5, .86, .5, .05), [B @ T(s * (r + .22), -.04, .25 + j * .52) for j in range(7)], '#d9c8a4', .08, rng) for s in (-1, 1)]; L.mas('piedra', caja(.7, .95, .8, .07), '#fbf0d8', B @ T(0, -.06, zc + r + .35))
        for s in (-1, 1):                                    # hojas del portón abiertas
            H = B @ T(s * r, -.4, 0) @ Rz(s * 104); L.mas('tabla', caja(r * .98, .12, zc + 1.1, .03, True), '#46585a', H @ T(-s * r / 2 if False else (r / 2 if s < 0 else -r / 2), 0, .1)); [L.mas('hierro', caja(r * .96, .16, .12, .02), '#2f2436', H @ T((r / 2 if s < 0 else -r / 2), 0, z)) for z in (.6, 2.6, 4.7)]
        L.mas('luzfuerte', bola(.17, 2), '#ffc576', B @ T(0, -.75, zc + r + 1.)); L.mas('hierro', torno([(.38, 0), (.1, .2), (.03, .32)], 14), '#4a1a40', B @ T(0, -.75, zc + r + 1.06)); L.mas('hierro', tubo([(0, 0, zc + r + 1.45), (0, -.75, zc + r + 1.45), (0, -.75, zc + r + 1.3)], .035), '#4a1a40', B); f = (B @ np.array([0, -1.2, zc + r + .7, 1]))[:3]; foco(*f, 130); f = (B @ np.array([0, 3.4, 5.2, 1]))[:3]; foco(*f, 700, '#ffc27a', .6)
        # diente de sierra: fachada de gablete y cubierta
        G = B @ T(0, 0, h); q = np.array([(-p / 2, 0), (p / 2, 0), (p / 2, .35), (-p / 2 + .5, 2.3), (-p / 2, 2.3)]); L.mas('ladrillo', extruye(q, -.3, .3), '#985d40', G); L.mas('piedra', barrido([(-.16, -.42), (.16, -.42), (.16, .42), (-.16, .42)], [(p / 2, 0, .42), (-p / 2 + .5, 0, 2.4), (-p / 2 - .05, 0, 2.4)], arriba=(0, 1, 0)), '#d9c8a4', G)
        L.mas('teja', anillos([[(p / 2, .2, .3), (-p / 2 + .5, .2, 2.25)], [(p / 2, fondo, .3), (-p / 2 + .5, fondo, 2.25)]], False), '#7d6a62', G); ln = math.hypot(p - .5, 1.95); D_ = G @ T(0, 0, 1.28) @ Ry(math.degrees(math.atan2(1.95, p - .5))) @ T(.25, 0, 0); L.copias('hierro', caja(ln, .05, .06, .01), [D_ @ T(0, y, .05) for y in np.arange(.3, fondo, .45)], '#6f5d56'); [L.mas('cristal2', caja(1.5, 2.6, .1, .02), '#b9ccd0', D_ @ T(.3, y, .05)) for y in np.arange(3., fondo - 2, 5.2)]; L.mas('cristal', caja(.06, fondo, 2., .01, True), '#d9e2e0', G @ T(-p / 2 + .1, fondo / 2, .2)); [L.mas('hierro', caja(.1, .08, 2.1, .02, True), '#4a1a40', G @ T(-p / 2 + .1, y, .2)) for y in np.arange(.5, fondo, 1.2)]
        L.mas('luzreloj', cil(.42, .06, 24), '#ffedca', G @ T(-p / 2 + 1.5, -.32, 1.) @ Rx(90)); L.mas('piedra', torno([(.4, 0), (.56, 0), (.56, .12), (.4, .12)], 24), '#d9c8a4', G @ T(-p / 2 + 1.5, -.28, 1.) @ Rx(90))
    for s in (0, 1): L.mas('ladrillo', caja(.5, fondo, h, .05, True), '#985d40', R0 @ T(s * W, fondo / 2, 0)); [ventana(L, R0 @ T(s * W + (.26 if s else -.26), y, 2.) @ Rz(90 if s else -90), 1.3, 2.4, luz=True) for y in np.arange(2, fondo, 2.6)]
    L.mas('ladrillo', caja(W, .5, h, .05, True), '#7b4a35', R0 @ T(W / 2, fondo, 0)); L.mas('piedra', caja(W + .4, .9, .32, .06), '#d9c8a4', R0 @ T(W / 2, 0, h)); B = R0 @ T(W - 1.2, 4, h); L.mas('ladrillo', caja(1.3, 1.3, 6, .06, True), '#a5694a', B); L.mas('piedra', caja(1.7, 1.7, .4, .08), '#d9c8a4', B @ T(0, 0, 5.9))


def ruedas_eje(L, M, r=.46):
    L.mas('acero', cil(.085, 1.9, 16), '#d9d4cc', M @ T(-.95, 0, 0) @ Ry(90))
    for s in (-1, 1): L.mas('acero', torno([(.001, -.06), (.14, -.1), (.16, -.05), (r * .8, -.03), (r, -.06), (r, .05), (r * 1.07, .055), (r * 1.07, .085), (r * .8, .07), (.16, .06), (.14, .1), (.001, .1)], 36), '#cfc8c0', M @ T(s * .75, 0, 0) @ Ry(-90 * s))


def carro_herr(L, M, rng):
    L.mas('pintura', caja(1.1, .65, .95, .06, True), ROJO, M @ T(0, 0, .2)); [(L.mas('pintura', caja(.98, .04, .17, .02), '#f0603a', M @ T(0, -.33, .36 + i * .21)), L.mas('laton', caja(.5, .05, .035, .01), OCRE, M @ T(0, -.37, .4 + i * .21))) for i in range(4)]; [L.mas('goma', cil(.1, .07, 14), '#2a2026', M @ T(x - .035, y, .1) @ Ry(90)) for x in (-.42, .42) for y in (-.22, .22)]; L.mas('goma', caja(1.04, .6, .03, .01), '#3a3038', M @ T(0, 0, 1.16))
    for i in range(6): L.mas('acero', caja(.05, rng.uniform(.25, .5), .04, .012), '#e6e2da', M @ T(-.4 + i * .15, rng.uniform(-.08, .08), 1.2) @ Rz(rng.uniform(-25, 25)))
    L.mas('hierro', tubo([(.6, -.25, .9), (.72, -.25, 1.05), (.72, .25, 1.05), (.6, .25, .9)], .025), '#cfc8c0', M)


def molino(L, M, rng, giro=20):
    """Molino manchego: torre encalada, caperuza y cuatro aspas con lienzo. Mira a -y."""
    L.mas('muro', torno([(2.05, 0), (1.95, .2), (1.7, 5), (1.72, 5.05)], 32), '#fdf8ee', M); L.mas('pintura', torno([(2.1, 0), (2.06, .7), (2.02, .7)], 32), '#3f6f9a', M); L.mas('teja', torno([(1.95, 4.95), (1.95, 5.1), (1.2, 6.1), (.2, 7.), (.01, 7.1)], 28), '#4a3038', M); L.mas('laton', bola(.14, 2), OCRE, M @ T(0, 0, 7.15)); L.mas('tabla', caja(1, .3, 1.9, .04, True), '#7a4028', M @ T(.1, -1.95, 0)); L.mas('piedra', caja(1.3, .3, .2, .04), '#d9c7a8', M @ T(.1, -1.95, 1.98))
    for a in (-38, 36): L.mas('esmalte', caja(.45, .2, .55, .03), '#3a2a34', M @ Rz(a) @ T(0, -1.74, 3.7))
    for a in np.arange(0, 360, 45): L.mas('esmalte', caja(.24, .1, .28, .02), '#3a2a34', M @ Rz(a) @ T(0, -1.7, 4.65))
    H_ = M @ T(0, -2.35, 5.5) @ Rx(-7) @ Ry(giro); L.mas('tabla', cil(.17, 2.4, 12), '#7a4a2c', M @ T(0, -2.5, 5.48) @ Rx(-97) @ T(0, 0, 0)); L.mas('tabla', bola(.32, 2), '#7a4a2c', H_)
    for g in (0, 90, 180, 270):
        A = H_ @ Ry(g); L.mas('tabla', caja(.13, .13, 4.3, .02, True), '#8a5a34', A); [L.mas('tabla', caja(1.25, .06, .07, .01), '#8a5a34', A @ T(.42, 0, z)) for z in np.arange(1.0, 4.3, .36)]; [L.mas('tabla', caja(.07, .06, 3.3, .01, True), '#8a5a34', A @ T(x, 0, .95)) for x in (-.18, 1.02)]; L.mas('tela', caja(.85, .035, 3.1, .01, True), '#fbf0da', A @ T(.56, -.05, 1.05))


def apeadero(L, M, rng):
    """Casita de apeadero con reloj, tejadillo y banco. Mira a -y."""
    casa(L, M, 5.6, 3.6, 3.9, 26, '#f3b87c', '#b4512f', rng, '#7a2b46', .9); [L.mas('pintura', cil(.09, 3., 12), '#7a2b46', M @ T(x, -3.3, 0)) for x in (-2.6, 0, 2.6)]; tejado(L, M @ T(0, -1.8, 3.35), 5.8, 1.5, 12, '#c0603a', rng, .2); C = M @ T(0, -3.55, 2.72); L.mas('esmalte', cil(.44, .16, 28), '#3a1434', C @ Rx(90)); L.mas('luzreloj', cil(.37, .03, 28), '#ffedca', C @ T(0, -.16, 0) @ Rx(90)); [L.mas('esmalte', caja(.05, .02, l, .005, True), '#2a1026', C @ T(0, -.2, 0) @ Ry(a)) for a, l in ((-60, .2), (60, .29))]


def oveja(L, M, rng):
    V, F = bola(1., 2); V = V * (1 + .3 * (fbm(V[:, 0] * 5, V[:, 1] * 5 + V[:, 2] * 4, 3) - .5))[:, None] * [.36, .58, .36]; L.mas('algodon', (V, F), '#fbf3e4', M @ T(0, 0, .68)); L.mas('mate', (lambda q: (q[0] * [.7, 1.2, .9], q[1]))(bola(.2, 2)), '#4a3a38', M @ T(0, -.66, .82)); [L.mas('mate', cil(.05, .42, 6), '#4a3a38', M @ T(x, y, 0)) for x in (-.16, .16) for y in (-.3, .3)]




def ermita(L, M, rng):
    """Ermita de campo: nave corta, espadaña con campana y pórtico. Mira a -y."""
    casa(L, M, 8., 6., 4.4, 22, '#ece5d6', '#a5623f', rng, '#5a3a30', 0, False, True, balcones=False); E = M @ T(-4., 0, 4.4) @ Rz(-90); pd = '#d3c09a'; L.mas('muro', caja(2.6, .7, 3.2, .04, True), '#ece5d6', E); a = np.linspace(0, np.pi, 12); arco = np.r_[[(.5, 0)], np.stack([.5 * np.cos(a), 1. + .5 * np.sin(a)], 1), [(-.5, 0)]]
    L.mas('mate', extruye(arco, -.38, .38), '#1f1719', E @ T(0, 0, 1.2)); L.mas('laton', torno([(.3, 0), (.26, .12), (.16, .4), (.04, .55)], 14), '#8a6a3a', E @ T(0, -.42, 1.7)); L.mas('piedra', caja(3., .95, .22, .05), pd, E @ T(0, 0, 3.2)); L.mas('teja', extruye(np.array([(-1.4, 0), (1.4, 0), (0, .8)]), -.4, .4, .03), '#a5623f', E @ T(0, 0, 3.3)); L.mas('hierro', caja(.05, .05, .9, .01, True), '#26222a', E @ T(0, 0, 4.)); L.mas('hierro', caja(.45, .05, .05, .01), '#26222a', E @ T(0, 0, 4.6))


# ---- Obra civil ---------------------------------------------------------------------------------------------------
HORM = '#b3aca0'
def pila(L, M, h, w=2.4, d=4.4, hecha=True):
    """Pila rectangular hueca de hormigón con juntas de trepado. Sin terminar, lleva encofrado trepante y esperas."""
    f = lambda z: 1 + .018 * (h - z); R = []; zs = np.arange(0, h + .01, h / max(2, round(h / 3.6)))
    for a, b in zip(zs[:-1], zs[1:]): L.mas('hormigon', anillos([rredondo(-w / 2 * f(z), w / 2 * f(z), -d / 2 * f(z), d / 2 * f(z), .35, z, 5) for z in (a + .03, b - .03)]), HORM, M)
    L.mas('hormigon', anillos([rredondo(-w / 2 * f(z) + .05, w / 2 * f(z) - .05, -d / 2 * f(z) + .05, d / 2 * f(z) - .05, .3, z, 5) for z in (0, h - .02)]), '#8d867b', M); L.mas('hormigon', caja(w * 2.1, d * 1.6, .9, .06, True), '#a59d90', M @ T(0, 0, -.5))
    if hecha: L.mas('hormigon', anillos([rredondo(-w / 2, w / 2, -d / 2, d / 2, .35, h - 1.3, 5), rredondo(-w / 2 - .25, w / 2 + .25, -d / 2 - .9, d / 2 + .9, .3, h - .4, 5), rredondo(-w / 2 - .25, w / 2 + .25, -d / 2 - .9, d / 2 + .9, .3, h, 5)]), HORM, M); [L.mas('goma', caja(.7, .7, .22, .03, True), '#2a2628', M @ T(0, s * 1.5, h)) for s in (-1, 1)]; return
    L.copias('hierro', caja(.05, .05, 2.6, .008, True), [M @ T(x, y, h - .1) for x in np.linspace(-w / 2 + .15, w / 2 - .15, 8) for y in (-d / 2 + .15, d / 2 - .15)] + [M @ T(x, y, h - .1) for y in np.linspace(-d / 2 + .15, d / 2 - .15, 14) for x in (-w / 2 + .15, w / 2 - .15)], '#7a4a34')
    for z in (.7, 1.5): L.mas('hierro', tubo(rredondo(-w / 2 + .13, w / 2 - .13, -d / 2 + .13, d / 2 - .13, .1, h + z, 3)[list(range(12)) + [0]], .03, 5), '#7a4a34', M)
    for g, a, b in ((0, w, d), (180, w, d), (90, d, w), (-90, d, w)):
        R = M @ Rz(g) @ T(0, -b / 2 - .06, h - 3.4); L.mas('tabla', caja(a + .3, .12, 3.9, .01, True), '#b98a52', R); [L.mas('pintura', caja(.12, .22, 3.9, .02, True), '#c9a02e', R @ T(x, -.16, 0)) for x in np.arange(-a / 2 + .2, a / 2, .6)]; [L.mas('pintura', caja(a + .5, .14, .2, .02), '#a8382a', R @ T(0, -.34, z)) for z in (.6, 2., 3.3)]
        for z in (-1.7, .3, 3.5): L.mas('tabla', caja(a + 2.6, 1.15, .07, .01), '#a8865c', R @ T(0, -.95, z)); [L.mas('hierro', tubo([(-a / 2 - 1.3, -1.5, z + q), (a / 2 + 1.3, -1.5, z + q)], .025, 5), '#a9adb0', R) for q in (.5, 1.05)]; [L.mas('hierro', caja(.05, .05, 1.1, .008, True), '#a9adb0', R @ T(x, -1.5, z)) for x in np.linspace(-a / 2 - 1.3, a / 2 + 1.3, 5)]
        [L.mas('hierro', tubo([(x, -.3, -1.7), (x, -1.4, .3)], .035, 5), '#a8382a', R) for x in (-a / 2, a / 2)]; [L.mas('hierro', caja(.07, .07, 5.3, .01, True), '#a8382a', R @ T(x, -.42, -1.75)) for x in (-a / 2, a / 2)]


CAJON = np.array([(-4.3, 0), (4.3, 0), (4.3, -.28), (2.35, -.6), (1.75, -2.5), (-1.75, -2.5), (-2.35, -.6), (-4.3, -.28)])[::-1]
def tablero(L, v, a, b, barandilla=True, esperas=1):
    """Cajón de hormigón a lo largo de la vía v (cota de la losa), con impostas, barandilla y armaduras en espera."""
    P = v.tramo(a, b, 1.); L.mas('hormigon', barrido(CAJON, P), HORM); ms = np.arange(a + 3, b, 3.6)
    for s in (-1, 1):
        L.mas('hormigon', barrido(np.array([(-.14, -.45), (.14, -.45), (.14, .3), (-.14, .3)]) + [s * 4.35, 0], P), '#c4bdb0')
        if barandilla: q = v.en(np.arange(a + .4, b, 2.))[0]; lt = [v.marco(t) for t in np.arange(a + .4, b, 2.)]; L.copias('hierro', caja(.06, .06, 1.15, .01, True), [m @ T(s * 4.32, 0, .25) for m in lt], '#a9adb0'); [L.mas('hierro', barrido(np.array([(-.025, 0), (.025, 0), (.025, .05), (-.025, .05)]) + [s * 4.32, z], P), '#a9adb0') for z in (.8, 1.35)]
    if esperas: M = v.marco(b if esperas > 0 else a); L.copias('hierro', caja(.045, 2.6, .045, .006), [M @ T(x, esperas * .9, z) for x in np.linspace(-4.1, 4.1, 30) for z in (-.08, -.22)] + [M @ T(s * (2.3 - .6 * u), esperas * .9, -.6 - 1.8 * u) for s in (-1, 1) for u in np.linspace(0, 1, 10)] + [M @ T(x, esperas * .9, -2.4) for x in np.linspace(-1.6, 1.6, 12)], '#7a4a34')


def cimbra(L, v, a, b, suelo, rng):
    """Cimbra de torres tubulares bajo el vano que se hormigona, con vigas y el encofrado del cajón."""
    ss = np.linspace(a + 1.2, b - 1.2, max(2, int((b - a) / 3.4)))
    for k, s in enumerate(ss):
        M = v.marco(s); xs = (-3.6, -1.9, -.5, .5, 1.9, 3.6); z0 = [float(suelo(*(M @ np.array([x, 0, 0, 1]))[:2])) - M[2, 3] for x in xs]; zt = -3.3; col = '#b8bcbe'
        for dy in (-.6, .6):
            for x, z in zip(xs, z0): L.mas('hierro', tubo([(x, dy, z), (x, dy, zt)], .05, 6), col, M); L.mas('tabla', caja(.5, .5, .12, .01), '#a8865c', M @ T(x, dy, z + .05))
            for z in np.arange(zt, max(z0) + .4, -1.9): L.mas('hierro', tubo([(xs[0], dy, z), (xs[-1], dy, z)], .03, 5), col, M); [L.mas('hierro', tubo([(x0, dy, z), (x1, dy, z - 1.9)], .024, 4), col, M) for x0, x1 in ((xs[0], xs[1]), (xs[3], xs[2]), (xs[4], xs[5]))]
        for x, z in zip(xs, z0): [L.mas('hierro', tubo([(x, -.6, q), (x, .6, q - 1.9)], .024, 4), col, M) for q in np.arange(zt, z + 1.9, -1.9)]
        L.mas('pintura', caja(8.4, .3, .36, .02), '#c9a02e', M @ T(0, 0, zt + .2))
    P = v.tramo(a, b, 1.); [L.mas('pintura', barrido(np.array([(-.1, -.17), (.1, -.17), (.1, .17), (-.1, .17)]) + [x, -2.78], P), '#a8382a') for x in (-3.4, -1.6, 0, 1.6, 3.4)]; L.mas('tabla', barrido([(-1.85, -2.6), (-2.5, -.72), (-4.7, -.4), (-4.7, .1), (-4.8, .1), (-4.8, -.5), (-2.58, -.82), (-1.95, -2.7), (1.95, -2.7), (2.58, -.82), (4.8, -.5), (4.8, .1), (4.7, .1), (4.7, -.4), (2.5, -.72), (1.85, -2.6)], P, tapas=False), '#b98a52')
    ms = np.arange(a + .3, b, .45); L.copias('hierro', caja(8.6, .04, .04, .006), [v.marco(s) @ T(0, 0, z) for s in ms for z in (-.1, -.28)], '#7a4a34'); [L.mas('hierro', barrido(np.array([(-.02, -.02), (.02, -.02), (.02, .02), (-.02, .02)]) + [x, -.06], P), '#7a4a34') for x in np.linspace(-4.1, 4.1, 20)]
    for s_ in (-1, 1): L.copias('hierro', caja(.05, .05, 1.2, .008, True), [v.marco(s) @ T(s_ * 5.3, 0, 0) for s in np.arange(a, b + .1, 2.)], '#a9adb0'); L.mas('tabla', barrido(np.array([(-.5, -.06), (.5, -.06), (.5, 0), (-.5, 0)]) + [s_ * 5., -.02], P), '#a8865c'); [L.mas('hierro', barrido(np.array([(-.02, 0), (.02, 0), (.02, .04), (-.02, .04)]) + [s_ * 5.3, z], P), '#a9adb0') for z in (.55, 1.1)]


def boca_hormigon(L, M, rng, fondo=14., r=3.9):
    """Boca de túnel en obra: hastial de hormigón, anillo de revestimiento, ventilación y alumbrado. Mira a -y."""
    zc = 3.1; W, Ht = 7.2, 9.; x = np.linspace(-W, W, 91); h = np.where(np.abs(x) < r, zc + np.sqrt(np.maximum(r * r - x * x, 0)), 0.); V = np.r_[np.c_[x, 0 * x - .6, h], np.c_[x, 0 * x - .6, 0 * x + Ht]]; m = np.arange(90); L.mas('hormigon', (V, [np.stack([m, m + 1, m + 92, m + 91], -1)]), HORM, M); L.mas('hormigon', caja(2 * W + .4, 1.3, .5, .06), '#c4bdb0', M @ T(0, -.3, Ht)); [L.mas('hormigon', caja(.9, 1.5, Ht, .06, True), '#a79f93', M @ T(s * W, -.2, 0)) for s in (-1, 1)]
    [L.mas('hormigon', caja(.05, .03, Ht, .005, True), '#8d867b', M @ T(q, -.6, 0)) for q in (-6, -4.6, 4.6, 6)]; a = np.linspace(-.25, np.pi + .25, 40); q = np.c_[(r) * np.cos(a), 0 * a, zc + r * np.sin(a)]; L.mas('hormigon', barrido([(-.0, -2.2), (.45, -2.2), (.45, .5), (-.0, .5)], q, arriba=(0, 1, 0)), '#c4bdb0', M); qq = np.r_[[(r, 0)], np.c_[r * np.cos(a[5:-5]), zc + r * np.sin(a[5:-5])], [(-r, 0)]]; V = np.array([(x_, y, z) for x_, z in qq for y in (-.5, fondo)]); m = np.arange(len(qq) - 1) * 2; L.mas('hormigon', (V, [np.stack([m, m + 2, m + 3, m + 1], -1)]), '#7f776c', M)
    L.mas('mate', caja(9, .2, 8, .02, True), '#0d090b', M @ T(0, fondo - .2, -.3)); L.mas('pintura', tubo([(2., -3, 5.4), (2., fondo, 5.4)], .6, 16), '#c9a02e', M); [L.mas('luzfuerte', caja(.5, .1, .1, .02), '#ffd9a0', M @ T(-r * .8, y, zc + 2.2)) for y in np.arange(1.5, fondo, 3.)]; foco(*(M @ np.array([-1, 4, 4.5, 1]))[:3], 500, '#ffc98a', .5)


def hormigonera(L, M, rng, color='#e6e2d8'):
    """Camión hormigonera. Mira a -y."""
    for y in (-2.6, .9, 2.2): [rueda(L, M @ T(s * 1.02, y, .52), .52, .34) for s in (-1, 1)]
    L.mas('hierro', caja(1.1, 7., .3, .03), '#2f2b2e', M @ T(0, 0, .85)); L.mas('pintura', caja(2.35, 1.7, 2.1, .2, True), color, M @ T(0, -2.9, .7)); L.mas('lucido', caja(2.1, .08, .8, .05), '#1f2a33', M @ T(0, -3.74, 2.05)); [L.mas('lucido', caja(.05, 1., .7, .04), '#1f2a33', M @ T(s * 1.17, -3.05, 2.05)) for s in (-1, 1)]; L.mas('goma', caja(2.36, .2, .5, .05), '#2f2b2e', M @ T(0, -3.72, .75))
    B = M @ T(0, 1.05, 2.35) @ Rx(-100) ; L.mas('pintura', torno([(.3, -2.5), (.75, -2.3), (1.15, -1.1), (1.2, .1), (.95, 1.4), (.5, 2.5), (.35, 2.5)], 32), color, B); [L.mas('pintura', tubo([((1.17 - .0 * t) * f * math.cos(a + 5 * t), (1.17) * f * math.sin(a + 5 * t), -1.6 + 2.6 * t) for t, f in zip(np.linspace(0, 1, 30), np.interp(np.linspace(-1.6, 1., 30), [-2.3, -1.1, .1, 1.4], [.66, 1., 1.04, .84]))], .05, 5), '#a8382a', B) for a in (0, 2.1, 4.2)]
    L.mas('hierro', tubo([(0, 3.5, 2.5), (.3, 4.1, 1.3)], .18, 10), '#8a8f92', M); [L.mas('hierro', tubo([(s * .8, 3.4, .9), (s * .25, 3.4, 2.6)], .06), '#8a8f92', M) for s in (-1, 1)]


def caseta(L, M, l=6., rotulo=True, color='#e4e0d6'):
    """Módulo prefabricado de obra con la marca de la compañía. Fachada a -y."""
    L.mas('pintura', caja(l, 2.45, 2.6, .04, True), color, M @ T(0, 0, .2)); L.copias('pintura', caja(.05, 2.49, 2.3, .01, True), [M @ T(x, 0, .32) for x in np.arange(-l / 2 + .3, l / 2, .3)], c(color) * .93); [L.mas('pintura', caja(l + .06, 2.52, .16, .02), '#5b064b', M @ T(0, 0, z)) for z in (.26, 2.76)]; ventana(L, M @ T(-l * .28, -1.27, 1.2), 1.3, .95, '#8a8f92'); L.mas('pintura', caja(.9, .08, 2., .02, True), '#8a8f92', M @ T(l * .32, -1.25, .3)); L.mas('hierro', caja(1.2, .8, .25, .02, True), '#8a8f92', M @ T(l * .32, -1.6, 0))
    if rotulo: logo(M @ T(.35, -1.29, 2.05), .5, '#5b064b')


def acopio(L, M, tipo, rng):
    if tipo == 'ferralla': L.copias('hierro', tubo([(-4, 0, 0), (4, 0, 0)], .035, 5), [M @ T(rng.uniform(-.3, .3), (i % 14) * .08, .22 + (i // 14) * .07) for i in range(70)], '#7a4a34', .2, rng); [L.mas('tabla', caja(.16, 1.6, .16, .02), '#a8865c', M @ T(x, .5, .1)) for x in (-2.8, 0, 2.8)]
    elif tipo == 'traviesas': [L.copias('hormigon', caja(2.6, .28, .22, .03), [M @ T(0, i * .36, .2 + k * .34) for i in range(8)], '#bdb5a6', .08, rng) for k in range(4)]; [L.mas('tabla', caja(.1, 2.9, .1, .01), '#a8865c', M @ T(x, 1.26, .04 + k * .34)) for x in (-.8, .8) for k in range(4)]
    elif tipo == 'paneles': [L.mas('tabla', caja(3., 2., .14, .02), '#b98a52', M @ T(rng.normal(0, .04), rng.normal(0, .04), .15 + k * .2) @ Rz(rng.normal(0, 1.5))) for k in range(6)]
    else: [L.mas('hormigon', torno([(.6, 0), (.75, 0), (.75, 2.2), (.6, 2.2)], 28), '#a79f93', M @ T(i * 1.55 + .77 * k, 0, .75 + k * 1.32) @ Rx(-90)) for k in range(2) for i in range(3 - k)]


def operario(L, M, rng, pose='pie'): gente(L, M, rng, '#3a4250', '#39414e', '#e8641e', ['#e9e4d6', '#d9a22e'][rng.integers(2)], pose, 1.03)


def hilos(L, v, a, b, cada=14., z1=6.5, dos=False):
    """Hilo de contacto, sustentador y péndolas entre dos puntos, colgados cada tantos metros."""
    n = max(1, round((b - a) / cada)); Sx = np.linspace(a, b, n + 1)
    for p, q in zip(Sx[:-1], Sx[1:]):
        t = np.linspace(0, 1, 13); w = v.en(p + (q - p) * t)[0]; h1 = w + [0, 0, 5.33]; h2 = w + np.c_[0 * t, 0 * t, z1 - .7 * 4 * t * (1 - t)]; L.mas('hierro', tubo(h1, .013, 5), '#8a5a3c'); L.mas('hierro', tubo(h2, .013, 5), '#8a6a50'); [L.mas('hierro', tubo([h1[i], h2[i]], .007, 4), '#8a6a50') for i in range(1, 12)]
    return Sx


def portico_cat(L, M, W, ys, h=7.6):
    """Pórtico rígido de catenaria de celosía a lo ancho de y, con un aislador colgado sobre cada vía."""
    g = '#8f9799'
    for y in (0, W): celosia(L, M @ T(0, y, -.3), h + .5, .46, g, .8); L.mas('hormigon', caja(1., 1., .7, .05), '#a89f92', M @ T(0, y, -.5))
    celosia(L, M @ T(0, -.2, h) @ Rx(-90), W + .4, .5, g, .9)
    for y in ys:
        L.mas('hierro', caja(.07, .07, 1.1, .01), g, M @ T(0, y, h - .75)); L.mas('lucido', torno([(.035, 0)] + [(r_, .36 * (i + .5 * j) / 5) for i in range(5) for j, r_ in enumerate((.09, .04))] + [(.035, .36)], 12), '#5a2f24', M @ T(0, y, h - 1.5)); L.mas('hierro', tubo([(0, y + 1.5, 5.75), (0, y, 5.34)], .016, 5), g, M); L.mas('hierro', caja(.06, .06, 2.1, .01), g, M @ T(0, y + 1.5, h - 1.)); L.mas('hierro', tubo([(0, y, h - 1.5), (0, y, 5.34)], .012, 5), g, M)


def bogie(L, M, rng):
    """Bogie suelto de dos ejes sobre calzos. Ejes a lo largo de x."""
    for y in (-1.25, 1.25): ruedas_eje(L, M @ T(0, y, .46))
    for s in (-1, 1): L.mas('pintura', caja(.22, 3.5, .3, .06), '#4a5258', M @ T(s * 1.05, 0, .62)); [L.mas('hierro', cil(.13, .34, 14), '#c9a02e', M @ T(s * 1.05, y, .74)) for y in (-.45, .45)]; [L.mas('pintura', caja(.3, .42, .36, .05), '#39414a', M @ T(s * 1.05, y, .46)) for y in (-1.25, 1.25)]
    L.mas('pintura', caja(2.2, .7, .32, .06), '#4a5258', M @ T(0, 0, .66)); L.mas('pintura', cil(.3, .2, 20), '#39414a', M @ T(0, 0, .82)); [L.mas('pintura', (lambda q: q)(caja(.62, .5, .5, .1)), '#5b6268', M @ T(q * .35, q * .8, .5)) for q in (-1, 1)]


def cajon(L, M, rng, a=1.1):
    L.mas('tabla', caja(a * .94, a * .94, a * .92, .02, True), '#a07c52', M)
    for s in (-1, 1): [(L.mas('tabla', caja(a, .06, .12, .01), '#b8925f', M @ T(0, s * a * .49, z)), L.mas('tabla', caja(.06, a, .12, .01), '#b8925f', M @ T(s * a * .49, 0, z))) for z in (.08, a * .88)]; [L.mas('tabla', caja(.12, .06, a * .9, .01, True), '#b8925f', M @ T(x * a * .44, s * a * .49, 0)) for x in (-1, 1)]


def carretilla(L, M, rng, carga=False):
    """Carretilla elevadora con su maquinista. Mira a -y."""
    L.mas('pintura', caja(1.3, 2.1, .75, .1, True), '#c99a2e', M @ T(0, .2, .35)); L.mas('goma', caja(1.25, .6, .9, .1, True), '#2f2b2e', M @ T(0, 1.1, .4)); [rueda(L, M @ T(s * .62, y, .35), .35, .26) for s in (-1, 1) for y in (-.6, 1.)]; [L.mas('hierro', tubo([(s * .56, .95, 1.1), (s * .5, .55, 2.35), (s * .5, -.45, 2.35), (s * .56, -.7, 1.1)], .05), '#2f2b2e', M) for s in (-1, 1)]; L.mas('pintura', caja(1.15, 1.2, .08, .03), '#2f2b2e', M @ T(0, .05, 2.38)); [L.mas('hierro', caja(.12, .14, 3., .02, True), '#3a363a', M @ T(s * .38, -1., .15)) for s in (-1, 1)]; [L.mas('acero', caja(.14, 1.3, .07, .02), '#b9b5ae', M @ T(s * .36, -1.7, .5)) for s in (-1, 1)]; L.mas('luzfuerte', cil(.08, .13, 12), '#ff9a2a', M @ T(.3, .3, 2.42)); operario(L, M @ T(0, .35, .25), rng, 'sentado')
    if carga: cajon(L, M @ T(0, -1.75, .55), rng)


def deposito_agua(L, M):
    """Aguada: depósito roblonado sobre torre de ladrillo."""
    L.mas('ladrillo', torno([(1.75, 0), (1.5, 6.4), (1.5, 6.5)], 28), '#a5694a', M); [L.mas('piedra', torno([(r - .1, z), (r + .12, z), (r + .12, z + .3), (r - .1, z + .3)], 28), '#c9b794', M) for r, z in ((1.76, 0), (1.52, 6.3))]; L.mas('pintura', torno([(1.6, 6.6), (2.5, 6.9), (2.5, 9.6), (2.45, 9.65), (.3, 10.3), (.02, 10.4)], 36), '#7b8486', M); [L.mas('pintura', torno([(2.48, z - .05), (2.56, z - .05), (2.56, z + .05), (2.48, z + .05)], 36), '#6b7476', M) for z in (7., 8.2, 9.5)]; [L.copias('hierro', bola(.035, 0), [M @ Rz(a) @ T(2.53, 0, z) for a in range(0, 360, 6)], '#6b7476') for z in (7.2, 8.05, 8.35, 9.3)]; L.copias('hierro', caja(.5, .04, .04, .006), [M @ T(0, -1.78 - (.75 if z > 6.5 else -.16 * z / 6.4), z) for z in np.arange(.5, 9.7, .35)], '#3a363a')


def cartel(L, M, w, h, marca=.52):
    """Rótulo luminoso de la compañía sobre bastidor: fondo ciruela y marca crema."""
    L.mas('lucido', caja(w, .28, h, .05), '#5b064b', M); L.mas('lucido', caja(w + .14, .18, h + .14, .03), '#d9d2c4', M @ T(0, .06, 0)); [L.mas('hierro', tubo([(x, .1, -h / 2), (x, .1, -h / 2 - 1.6)], .05), '#3a363a', M) for x in np.linspace(-w * .42, w * .42, 4)]; [L.mas('hierro', tubo([(x, .1, h * .2), (x, 1.5, -h / 2 - 1.2)], .04), '#3a363a', M) for x in (-w * .42, w * .42)]; logo(M @ T(0, -.15, 0), h * marca, CREMA)


# ---- Estación de ciudad ---------------------------------------------------------------------------------------------
PIEDRA, LAD = '#d3c6aa', '#a0644a'
def _cuerpo(L, M, w, d, h, n, rng, lados=(0, 180), plantas=2, puertas=(), luz=.25):
    """Cuerpo de ladrillo y piedra: zócalo, pilastras, impostas, vanos de medio punto abajo y adintelados arriba."""
    L.mas('ladrillo', caja(w, d, h, .03, True), LAD, M); L.mas('piedra', caja(w + .24, d + .24, 1., .05, True), PIEDRA, M); hp = h / plantas
    for z in [hp * k for k in range(1, plantas)]: L.mas('piedra', caja(w + .36, d + .36, .3, .05), PIEDRA, M @ T(0, 0, z + .1))
    L.mas('piedra', caja(w + .5, d + .5, .4, .06), PIEDRA, M @ T(0, 0, h - .15)); L.mas('piedra', caja(w + 1., d + 1., .22, .05), PIEDRA, M @ T(0, 0, h + .15)); L.copias('piedra', caja(.16, .34, .22, .02), [M @ Rz(g) @ T(x, -(b / 2 + .36), h - .03) for g, a, b in ((0, w, d), (180, w, d), (90, d, w), (-90, d, w)) for x in np.arange(-a / 2, a / 2 + .1, .55)], PIEDRA)
    for s in (-1, 1):
        for q in (-1, 1): L.copias('piedra', caja(.75, .75, .46, .03), [M @ T(s * (w / 2 - .28 + .07 * (i % 2)), q * (d / 2 - .28 + .07 * ((i + 1) % 2)), 1.2 + i * .5) for i in range(int((h - 1.6) / .5))], PIEDRA, .06, rng)
    a = np.linspace(0, np.pi, 14)
    for g in lados:
        A, B_ = (w, d) if g % 180 == 0 else (d, w); m = n if g % 180 == 0 else max(1, round(n * d / w)); paso_ = A / m; rv = min(.95, paso_ * .29); arco = np.r_[[(rv, 0)], np.stack([rv * np.cos(a), hp * .5 + rv * np.sin(a)], 1), [(-rv, 0)]]
        for i in range(m):
            R = M @ Rz(g) @ T((i - (m - 1) / 2) * paso_, -B_ / 2, 0); pu = g == 0 and i in puertas; z0 = .12 if pu else 1.15; li = rng.random() < luz; q = arco + [0, 1.15 - z0]; q[0, 1] = q[-1, 1] = 0; L.mas('luzsuave' if li else 'lucido', extruye(q, -.05, .02), '#ffc98a' if li else '#2c3238', R @ T(0, 0, z0)); L.mas('piedra', barrido([(-.16, -.14), (.16, -.14), (.16, .14), (-.16, .14)], np.c_[q[:, 0] * 1.1, np.full(len(q), -.05), q[:, 1] * 1.02], arriba=(0, 1, 0)), PIEDRA, R @ T(0, 0, z0)); L.mas('piedra', caja(.34, .36, .5, .04), PIEDRA, R @ T(0, -.1, 1.15 + hp * .5 + rv + .1))
            for x in (-rv * .5, 0, rv * .5) if not pu else (0,): L.mas('tabla', caja(.07, .1, hp * .5 + rv * .85 + 1.15 - z0, .01, True), '#4a3a30', R @ T(x, -.07, z0))
            for z in (hp * .5 + 1.15 - z0, hp * .25 + 1.15 - z0): L.mas('tabla', caja(rv * 2, .1, .08, .01), '#4a3a30', R @ T(0, -.07, z0 + z))
            if not pu: L.mas('piedra', caja(rv * 2 + .6, .4, .16, .03), PIEDRA, R @ T(0, -.1, 1.08))
            for p in range(1, plantas):
                z = hp * p + 1.05; hv = hp * .52; ventana(L, R @ T(0, -.03, z), rv * 1.7, hv, '#e9e2d4', None, rng.random() < luz); L.mas('piedra', caja(rv * 1.7 + .7, .3, .34, .04), PIEDRA, R @ T(0, -.1, z + hv + .2)); [L.mas('piedra', caja(.26, .2, hv, .03, True), PIEDRA, R @ T(s * (rv * .85 + .2), -.06, z)) for s in (-1, 1)]
            if i: L.mas('piedra', caja(.5, .26, h - 1.2, .03, True), PIEDRA, R @ T(-paso_ / 2, -.06, 1))


def mansarda(L, M, w, d, h, rng, color='#565a62'):
    """Cubierta de pizarra con faldones quebrados, cresta y buhardillas al frente."""
    L.mas('pizarra', anillos([rredondo(-w / 2, w / 2, -d / 2, d / 2, .04, 0, 2), rredondo(-w / 2 + h * .32, w / 2 - h * .32, -d / 2 + h * .32, d / 2 - h * .32, .04, h * .78, 2), rredondo(-w / 2 + h * .32 + .1, w / 2 - h * .32 - .1, -d / 2 + h * .32 + .1, d / 2 - h * .32 - .1, .04, h * .8, 2), rredondo(-max(w / 2 - d * .46, .1), max(w / 2 - d * .46, .1), -max(d / 2 - w * .46, .1), max(d / 2 - w * .46, .1), .02, h, 2)]), color, M)
    for k in range(int(h * .78 / .28)):
        u = k * .28 / (h * .78); q = h * .32 * u - .03; L.mas('pizarra', tubo(rredondo(-w / 2 + q, w / 2 - q, -d / 2 + q, d / 2 - q, .04, k * .28, 2)[[0, 1, 2, 3, 4, 5, 6, 7, 0]], .022, 4), c(color) * .7, M)
    L.mas('piedra', tubo(rredondo(-w / 2 + h * .32, w / 2 - h * .32, -d / 2 + h * .32, d / 2 - h * .32, .04, h * .8, 2)[[0, 1, 2, 3, 4, 5, 6, 7, 0]], .11, 6), '#8a8d90', M); n = max(1, int(w / 4.2))
    for i in range(n): B = M @ T((i - (n - 1) / 2) * w / n, -d / 2 + .35, h * .12); L.mas('piedra', caja(1.5, 1.2, 1.7, .04, True), PIEDRA, B); ventana(L, B @ T(0, -.62, .3), .8, 1.05, '#e9e2d4'); L.mas('pizarra', extruye(np.array([(-.95, 0), (.95, 0), (0, .75)]), -.8, .8, .03), color, B @ T(0, 0, 1.7))


def esfera(L, M, r=1.):
    """Reloj de fachada en el plano xz, mirando a -y."""
    L.mas('lucido', cil(r, .08, 48), '#f0e8d6', M @ Rx(90)); L.mas('piedra', torno([(r * .96, 0), (r * 1.24, 0), (r * 1.24, .2), (r * .96, .24)], 48), PIEDRA, M @ Rx(90)); [L.mas('lucido', caja(.03 * r if i % 3 else .06 * r, .02, .15 * r, .004), '#1f1a1c', M @ T(0, -.09, 0) @ Ry(i * 30) @ T(0, 0, r * .8)) for i in range(12)]; [L.mas('lucido', caja(w * r, .02, l * r, .006, True), '#1f1a1c', M @ T(0, -.12, 0) @ Ry(a)) for a, l, w in ((-55, .5, .08), (55, .76, .055))]


def edificio_viajeros(L, M, rng, w=44., d=9.):
    """Edificio de viajeros de gran ciudad, a la manera de MZA y Norte. Fachada a -y."""
    pc, pe = 12.5, 8.5; wm = (w - pc - 2 * pe) / 2
    for s in (-1, 1): X = M @ T(s * (pc / 2 + wm / 2), .5, 0); _cuerpo(L, X, wm + .4, d - 1, 9.4, max(2, round(wm / 2.9)), rng); L.mas('teja', anillos([rredondo(-wm / 2 - .4, wm / 2 + .4, -d / 2 + .1, d / 2 - .1, .04, 9.6, 2), rredondo(-wm / 2 - .4, wm / 2 + .4, -.12, .12, .02, 11.3, 2)]), '#8a5a44', X); [tejado(L, X @ T(0, 0, 11.35) @ Rz(g), wm, (d - 1) / 2, 22, '#a5623f', rng, .3) for g in (0, 180)]; E = M @ T(s * (w / 2 - pe / 2), 0, 0); _cuerpo(L, E, pe, d + 1, 10.6, 3, rng, (0, 180, 90 * s)); mansarda(L, E @ T(0, 0, 10.85), pe + .4, d + 1.4, 3.6, rng)
    _cuerpo(L, M, pc, d + 2.4, 12.2, 3, rng, puertas=(0, 1, 2), luz=.5); mansarda(L, M @ T(0, .6, 12.45), pc + .4, d + 1.6, 4.4, rng); F = M @ T(0, -d / 2 - 1.2, 12.3); L.mas('piedra', extruye(np.array([(-4.2, 0), (4.2, 0), (4.2, 1.), (2.1, 2.1), (1.9, 4.2), (0, 5.2), (-1.9, 4.2), (-2.1, 2.1), (-4.2, 1.)]), -.25, .5, .06), PIEDRA, F); esfera(L, F @ T(0, -.27, 2.9), 1.15); L.mas('hierro', cil(.05, 3., 8), '#3a363a', F @ T(0, .1, 5.1)); [L.mas('piedra', torno([(.32, 0), (.32, .3), (.16, .4), (.34, .9), (.3, 1.2), (.05, 1.5)], 14), PIEDRA, F @ T(s * 3.8, .1, 1.)) for s in (-1, 1)]
    V = M @ T(0, -d / 2 - 1.2, 0); L.mas('hierro', caja(pc + 1, 3., .12, .02), '#3c3a3e', V @ T(0, -1.5, 4.9)); L.mas('cristal', caja(pc + .9, 2.9, .06, .01), '#cfe0e0', V @ T(0, -1.5, 5.05)); [L.mas('hierro', tubo([(x, -2.9, 4.95), (x, 0, 6.6)], .035), '#3c3a3e', V) for x in np.linspace(-pc / 2, pc / 2, 4)]; L.mas('lucido', caja(6.4, .16, 1.1, .03), '#5b064b', V @ T(0, -3.05, 5.35)); logo(V @ T(0, -3.15, 5.35), .6, CREMA)


def coche(L, M, color, rng): taxi(L, M, color)


def autobus(L, M, color='#b5261e'):
    """Autobús urbano. Morro a -y."""
    L.mas('pintura', caja(2.5, 11.6, 2.75, .18, True), color, M @ T(0, 0, .35)); L.mas('lucido', caja(2.54, 10.6, 1.15, .06), '#1f2a33', M @ T(0, .2, 1.95)); L.mas('lucido', caja(2.3, 11.66, 1.5, .08), '#1f2a33', M @ T(0, 0, 1.9)); [rueda(L, M @ T(s * 1.12, y, .48), .48, .3) for s in (-1, 1) for y in (-3.6, 2.9)]; [L.mas('pintura', caja(2.56, .1, 1.2, .01), color, M @ T(0, y, 1.95)) for y in np.arange(-4.4, 5.6, 1.6)]; L.mas('pintura', caja(1.5, 5., .25, .08, True), '#e6e2d8', M @ T(0, .8, 3.08)); [L.mas('luz', cil(.1, .04, 14), '#fff0d0', M @ T(s * .95, -5.8, .85) @ Rx(90)) for s in (-1, 1)]


# ---- Terminal de contenedores -----------------------------------------------------------------------------------------
CONT = ['#7b2f2a', '#2f4a5f', '#5b064b', '#a9793a', '#5f6b62', '#c9c2b4', '#8a4b2c', '#3f4650']
def contenedor(L, M, color, l=12.19, marca=False, puertas=-1):
    """Contenedor de chapa grecada, con largueros, cantoneras y puertas. A lo largo de x."""
    w, h = 2.44, 2.59; L.mas('chapa', caja(l - .1, w - .12, h - .1, .01, True), c(color) * .86, M @ T(0, 0, .05)); n = int((l - .5) / .3); xs = (np.arange(n) - (n - 1) / 2) * .3
    L.copias('chapa', caja(.16, w - .03, h - .36, .025, True), [M @ T(x, 0, .18) for x in xs], color); L.copias('chapa', caja(.14, w - .3, .04, .01), [M @ T(x, 0, h - .03) for x in xs], color)
    for s in (-1, 1):
        for z in (.08, h - .08): L.mas('chapa', caja(l, .1, .16, .015), color, M @ T(0, s * (w / 2 - .05), z)); L.mas('chapa', caja(.1, w, .16, .015), color, M @ T(s * (l / 2 - .05), 0, z))
        for q in (-1, 1): L.mas('chapa', caja(.15, .15, h, .015, True), color, M @ T(s * (l / 2 - .075), q * (w / 2 - .075), 0)); [L.mas('acero', caja(.19, .18, .13, .015), '#8c8880', M @ T(s * (l / 2 - .09), q * (w / 2 - .085), z)) for z in (.065, h - .06)]
    [L.mas('acero', caja(.05, .05, h - .25, .012, True), '#a8a49c', M @ T(puertas * (l / 2 + .03), y, .12)) for y in (-.85, -.35, .35, .85)]; L.mas('chapa', caja(.04, .04, h - .3, .005, True), c(color) * .4, M @ T(puertas * (l / 2 + .0), 0, .15))
    if marca: L.mas('chapa', caja(4.6, .05, 1.5, .02), color, M @ T(0, -w / 2 - .005, h / 2)); logo(M @ T(0, -w / 2 - .045, h / 2), .95, CREMA)


def portico_grua(L, M, W, rng, vuelo=6., h=13.5, carro=.35, baja=3.6, color='#c2571f', carga='#5b064b'):
    """Grúa pórtico sobre carriles: abarca W en y, con voladizo a los dos lados, carro, cabina y contenedor colgado."""
    g = '#5c6266'
    for y in (0, W):
        L.mas('pintura', caja(11., .8, .75, .05, True), color, M @ T(0, y, .75)); [(L.mas('hierro', caja(2.1, .5, .5, .05, True), g, M @ T(s * 4.2, y, .3)), [L.mas('acero', cil(.3, .22, 20), '#8c8880', M @ T(s * 4.2 + q, y + .11, .3) @ Rx(90)) for q in (-.65, .65)]) for s in (-1, 1)]
        for s in (-1, 1):
            a, b = np.array((s * 4.6, y, 1.4)), np.array((s * 2.2, y, h)); Q, l = hacia((M @ np.r_[a, 1])[:3], (M @ np.r_[b, 1])[:3]); L.mas('pintura', caja(.62, .62, l, .05, True), color, Q)
        for z, f in ((h * .5, .5), (h * .78, .22)): L.mas('pintura', caja(4.6 + 4.6 * f, .32, .4, .03), color, M @ T(0, y, z))
        L.mas('pintura', caja(5.4, .7, .6, .05), color, M @ T(0, y, h + .1)); L.mas('hierro', caja(.06, .06, 1., .01), g, M @ T(4.9, y, 1.9)); [L.mas('luzfuerte', cil(.11, .16, 12), '#ff9a2a', M @ T(s * 5.2, y, 1.52)) for s in (-1, 1)]
    for s in (-1, 1):
        L.mas('pintura', caja(.75, W + 2 * vuelo, 1.35, .06), color, M @ T(s * 2.2, W / 2, h + 1.05)); L.copias('pintura', caja(.05, .09, 1.15, .01), [M @ T(s * 2.6, y, h + 1.05) for y in np.arange(-vuelo + 1, W + vuelo, 2.)], c(color) * .8); L.mas('acero', caja(.1, W + 2 * vuelo - .6, .1, .02), '#8c8880', M @ T(s * 2.2, W / 2, h + 1.78)); x = s * 3.2; L.mas('hierro', caja(.7, W + 2 * vuelo, .05, .01), '#4a4e52', M @ T(x, W / 2, h + 1.3)); [L.mas('hierro', tubo([(s * 3.5, -vuelo, z), (s * 3.5, W + vuelo, z)], .025, 5), '#c9a02e', M) for z in (h + 1.85, h + 2.35)]; L.copias('hierro', caja(.045, .045, 1.05, .008, True), [M @ T(s * 3.5, y, h + 1.3) for y in np.arange(-vuelo, W + vuelo + .1, 2.)], '#c9a02e')
    [L.mas('pintura', caja(5.1, .6, 1.1, .05), color, M @ T(0, y, h + 1.)) for y in (-vuelo + .3, W + vuelo - .3)]; yc = W * carro; C = M @ T(0, yc, h + 1.85); L.mas('pintura', caja(5.2, 3.4, .5, .05, True), '#d5cfc2', C); L.mas('pintura', caja(2.6, 2.4, 1.5, .08, True), '#d5cfc2', C @ T(-.5, 0, .5)); [L.mas('hierro', cil(.42, 1.7, 22), g, C @ T(1.6, y - .85, .95) @ Rx(-90)) for y in (-.85, .9)]
    K = M @ T(-3.9, yc - .4, h - 1.9); L.mas('pintura', caja(1.5, 2., 2.1, .1, True), '#d5cfc2', K); L.mas('lucido', caja(1.3, 2.06, 1.1, .06), '#22303a', K @ T(0, 0, 1.3)); L.mas('lucido', caja(1.55, 1.7, 1.1, .06), '#22303a', K @ T(0, 0, 1.3)); [L.mas('hierro', tubo([(0, y, 2.1), (.9, y, 3.6)], .06, 6), g, K) for y in (-.7, .7)]
    zc = baja; S0 = M @ T(0, yc, zc + 2.62); L.mas('pintura', caja(12.1, .5, .34, .04, True), '#c9a02e', S0); [L.mas('pintura', caja(.34, 2.44, .28, .04, True), '#c9a02e', S0 @ T(s * 5.9, 0, 0)) for s in (-1, 1)]; L.mas('pintura', caja(3.2, 1.7, .6, .06, True), '#c9a02e', S0 @ T(0, 0, .3)); [L.mas('hierro', tubo([(s * 1.3, q * .7, zc + 3.4), (s * 1.5, q * 1.1, h + 1.9)], .025, 5), '#26222a', M @ T(0, yc, 0)) for s in (-1, 1) for q in (-1, 1)]; contenedor(L, M @ T(0, yc, zc), carga, marca=True)
    for y in (0, W): L.copias('hierro', caja(.5, .04, .04, .006), [M @ T(2.72 + (4.6 - 2.2) * (1 - z / h) - .5, y - .42, z) for z in np.arange(1.8, h, .35)], '#c9a02e')
    L.mas('lucido', caja(.12, 7.2, 1.9, .03), '#5b064b', M @ T(-2.68, W * .68, h + 1.02)); logo(M @ T(-2.75, W * .68, h + 1.02) @ Rz(-90), 1.1, CREMA)


def camion(L, M, color='#e6e2d8', carga=None):
    """Tractora de dos ejes con semirremolque portacontenedores. Morro a -y."""
    L.mas('pintura', caja(2.45, 2., 2.6, .2, True), color, M @ T(0, -6.9, .75)); L.mas('lucido', caja(2.2, .1, .95, .06), '#1f2a33', M @ T(0, -7.88, 2.35)); [L.mas('lucido', caja(.05, 1., .8, .04), '#1f2a33', M @ T(s * 1.23, -7.2, 2.35)) for s in (-1, 1)]; L.mas('goma', caja(2.46, .25, .55, .06), '#2f2b2e', M @ T(0, -7.82, .85)); L.mas('pintura', caja(2.2, 1.2, .5, .1, True), color, M @ T(0, -6.5, 3.3)); [L.mas('luz', caja(.34, .06, .16, .03), '#fff0d0', M @ T(s * .9, -7.96, .95)) for s in (-1, 1)]
    for y in (-7.1, -3.9, 3.2, 4.5, 5.8): [rueda(L, M @ T(s * 1.02, y, .5), .5, .36) for s in (-1, 1)]
    L.mas('hierro', caja(1., 4.6, .3, .03), '#2f2b2e', M @ T(0, -5.2, .9)); [L.mas('hierro', caja(.18, 12.2, .35, .03), '#3a363a', M @ T(s * .5, .9, 1.2)) for s in (-1, 1)]; [L.mas('hierro', caja(2.4, .22, .18, .03), '#3a363a', M @ T(0, y, 1.32)) for y in (-5., -1, 3, 6.8)]; [L.mas('hierro', caja(.08, 1.6, .8, .02, True), '#3a363a', M @ T(s * .7, -1.9, .1)) for s in (-1, 1)]
    if carga is not None: contenedor(L, M @ T(0, .9, 1.42) @ Rz(90), carga)


def apiladora(L, M, rng, carga='#2f4a5f', color='#b5392a'):
    """Apiladora telescópica de contenedores. Mira a -y."""
    L.mas('pintura', caja(2.9, 6.6, .9, .1, True), color, M @ T(0, .4, .9)); L.mas('pintura', caja(3., 1.8, 1.5, .15, True), color, M @ T(0, 3.4, .95)); [rueda(L, M @ T(s * 1.5, y, .85), .85, .7) for s in (-1, 1) for y in (-1.9, 2.4)]; L.mas('pintura', caja(1.5, 1.7, 1.7, .1, True), '#d5cfc2', M @ T(0, .8, 1.8)); L.mas('lucido', caja(1.54, 1.5, 1., .06), '#22303a', M @ T(0, .8, 2.85)); L.mas('lucido', caja(1.3, 1.74, 1., .06), '#22303a', M @ T(0, .8, 2.85))
    for x in (-.95, .95): Q, l = hacia((M @ np.array([x, 3.6, 3., 1]))[:3], (M @ np.array([x * .6, -3.9, 6.4, 1]))[:3]); L.mas('pintura', caja(.5, .6, l, .05, True), color, Q); L.mas('acero', tubo([(x, -.9, 1.7), (x * .8, -1.2, 5.)], .13, 12), '#b9b5ae', M)
    L.mas('pintura', caja(1.6, .7, 1.7, .08), color, M @ T(0, -4., 5.7)); L.mas('pintura', caja(12.1, .5, .35, .04), '#c9a02e', M @ T(0, -4.2, 4.75)); contenedor(L, M @ T(0, -4.2, 1.95), carga); L.mas('luzfuerte', cil(.1, .15, 12), '#ff9a2a', M @ T(.5, 1.2, 3.52))


def silo(L, M, rng):
    """Silo de la red nacional: torre de elevación y celdas de hormigón encaladas, con nave de descarga."""
    k, g = '#ddd3bf', '#cbbfa8'; [L.mas('lucido', cil(2.4, 14.5, 32), k, M @ T(x, y, 0)) for x in (0, 4.5, 9) for y in (-2.3, 2.3)]; L.mas('muro', caja(13.6, 6.2, 2.4, .05, True), k, M @ T(4.5, 0, 14.4)); [L.mas('mate', caja(1., .1, .8, .02), '#3a3f44', M @ T(x, -3.12, 15.7)) for x in np.arange(-1.2, 11, 1.9)]; L.mas('lucido', caja(14., 6.6, .22, .04), g, M @ T(4.5, 0, 16.9))
    B = M @ T(-4.6, 0, 0); L.mas('muro', caja(4.8, 6.8, 20.5, .05, True), k, B); L.mas('lucido', caja(5.3, 7.3, .3, .05), g, B @ T(0, 0, 20.6)); [(L.mas('mate', caja(.9, .1, 1.3, .02), '#3a3f44', B @ T(x, -3.42, z)), L.mas('piedra', caja(1.2, .2, .12, .02), g, B @ T(x, -3.45, z - .75))) for x in (-1.2, 1.2) for z in np.arange(4., 20, 3.4)]; L.mas('muro', caja(7.5, 5., 4.6, .05, True), k, B @ T(-6, 0, 0)); [tejado(L, B @ T(-6, 0, 5.9) @ Rz(a), 7.6, 2.5, 26, '#a5623f', rng, .35) for a in (0, 180)]; L.mas('tabla', caja(2.8, .12, 3.2, .02, True), '#4c5a4a', B @ T(-6, -2.52, 0))


def dresina(L, M, rng):
    """Dresina de catenaria de la red Admin, con castillete elevable y dos operarios. A lo largo de y."""
    k, g = '#c99a2e', '#3a363a'; L.mas('hierro', caja(2.3, 10.5, .35, .04), g, M @ T(0, 0, 1.)); [ruedas_eje(L, M @ T(0, y, .46)) for y in (-3.4, 3.4)]; [L.mas('hierro', caja(.3, 1.5, .6, .06), g, M @ T(s * .95, y, .6)) for s in (-1, 1) for y in (-3.4, 3.4)]; C = M @ T(0, -2.9, 1.15); L.mas('pintura', caja(2.7, 4.2, 2.5, .15, True), k, C); [L.mas('lucido', caja(a, b, .95, .05), '#1f2a33', C @ T(0, 0, 1.75)) for a, b in ((2.74, 3.6), (2.2, 4.26))]; L.mas('pintura', caja(2.72, 4.22, .22, .02), '#e6e2d8', C @ T(0, 0, .55)); L.mas('luzfuerte', cil(.13, .2, 14), '#ff8a1a', C @ T(.7, 0, 2.5)); [L.mas('luzfuerte', cil(.12, .05, 14), '#fff0d0', C @ T(s * .95, -2.12, .5) @ Rx(90)) for s in (-1, 1)]
    P = M @ T(0, 2., 1.15); [L.mas('hierro', tubo([(s * .6, a, 0), (s * .6, b, 2.5)], .06, 6), '#a9adb0', P) for s in (-1, 1) for a, b in ((-1.3, 1.3), (1.3, -1.3))]; L.mas('hierro', caja(2.2, 3.6, .12, .02), '#a9adb0', P @ T(0, 0, 2.55)); [[L.mas('hierro', tubo([(-1.05, -1.75, z), (1.05, -1.75, z), (1.05, 1.75, z), (-1.05, 1.75, z), (-1.05, -1.75, z)], .025, 5), k, P) for z in (3.1, 3.6)]]; L.copias('hierro', caja(.05, .05, 1.05, .008, True), [P @ T(x, y, 2.6) for x in (-1.05, 1.05) for y in (-1.75, 0, 1.75)], k); operario(L, P @ T(-.3, -.7, 2.6) @ Rz(40), rng, 'saluda'); operario(L, P @ T(.4, .8, 2.6) @ Rz(160), rng, 'trabaja')


# ---- Sede de la compañía y puerto de montaña --------------------------------------------------------------------------
def sede(L, M, rng):
    """Sede histórica de la compañía: palacio de ladrillo y piedra de cuatro plantas, torre del reloj y pabellones con mansarda. Fachada a -y."""
    for s in (-1, 1): _cuerpo(L, M @ T(s * 10.6, .4, 0), 12.6, 11.4, 14., 4, rng, plantas=4, luz=.35); mansarda(L, M @ T(s * 10.6, .4, 14.25), 13., 11.8, 3.6, rng); E = M @ T(s * 20.2, 0, 0); _cuerpo(L, E, 7.8, 13.4, 15.6, 2, rng, (0, 180, 90 * s), 4, luz=.3); mansarda(L, E @ T(0, 0, 15.85), 8.3, 13.9, 4.6, rng)
    _cuerpo(L, M, 9.6, 14., 17.4, 3, rng, plantas=4, puertas=(1,), luz=.5); B = M @ T(0, -2.4, 17.4); _cuerpo(L, B, 6.6, 6.6, 6.4, 1, rng, (0, 90, 180, 270), 1, luz=0)
    for g in (0, 90, 180, 270): L.mas('piedra', caja(3.4, .3, 3.4, .06), PIEDRA, B @ Rz(g) @ T(0, -3.32, 3.5)); esfera(L, B @ Rz(g) @ T(0, -3.5, 3.5), 1.25)
    C = B @ T(0, 0, 6.6); L.mas('pizarra', torno([(3.5, 0), (3.5, .2), (3.1, .9), (3.05, 1.8), (2.5, 3.1), (1.3, 4.1), (.9, 4.4)], 8), '#565a62', C @ Rz(22.5)); L.mas('piedra', torno([(.95, 4.35), (1.1, 4.4), (1.1, 4.6), (.8, 4.7)], 8), PIEDRA, C @ Rz(22.5)); [L.mas('piedra', cil(.1, 1.5, 8), PIEDRA, C @ T(.7 * math.cos(a), .7 * math.sin(a), 4.7)) for a in np.arange(8) * np.pi / 4]; L.mas('pizarra', torno([(.95, 6.2), (.9, 6.4), (.5, 7.1), (.1, 7.7), (.03, 9.2)], 16), '#565a62', C); L.mas('laton', bola(.18, 2), '#b08a4a', C @ T(0, 0, 8.))
    V = M @ T(0, -7.1, 0); [L.mas('piedra', torno([(.42, 0), (.42, .4), (.32, .5), (.28, 3.9), (.4, 4.1), (.4, 4.3)], 20), PIEDRA, V @ T(x, -2., .45)) for x in (-3.3, -1.5, 1.5, 3.3)]; L.mas('piedra', caja(8., 2.9, .55, .06), PIEDRA, V @ T(0, -1.2, 5.)); [L.mas('piedra', caja(9. + .7 * k, 3. + .7 * k, .17, .03, True), '#bdb19a', V @ T(0, -1.3, .34 - .17 * k)) for k in range(3)]; [L.mas('piedra', caja(.16, .16, .8, .03, True), PIEDRA, V @ T(x, -2.5, 5.27)) for x in np.arange(-3.8, 3.9, .38)]; L.mas('piedra', caja(8., .3, .16, .03), PIEDRA, V @ T(0, -2.5, 6.1)); L.mas('lucido', caja(6., .14, 1.1, .03), '#5b064b', V @ T(0, -2.72, 5.)); logo(V @ T(0, -2.8, 5.), .62, CREMA)


def verja(L, M, l, rng):
    """Cerca de forja sobre murete, a lo largo de x desde el origen."""
    L.mas('piedra', caja(l, .36, .6, .05, True), '#b9ae9a', M @ T(l / 2, 0, 0)); [L.mas('hierro', caja(l, .04, .05, .01), '#26222a', M @ T(l / 2, 0, z)) for z in (.85, 1.85)]; L.copias('hierro', caja(.03, .03, 1.5, .006, True), [M @ T(x, 0, .6) for x in np.arange(.2, l, .24)], '#26222a'); [L.mas('piedra', caja(.5, .5, 2.2, .05, True), PIEDRA, M @ T(x, 0, 0)) for x in np.arange(0, l + .1, l / max(1, round(l / 7)))]


def enseña(L, M, h=6.):
    """Bandera de la compañía: paño ciruela con banda crema, sobre mástil blanco."""
    L.mas('piedra', caja(1., 1., .4, .05, True), '#b9ae9a', M); L.mas('lucido', cil(.11, h, 12), '#e6e2d8', M); L.mas('laton', bola(.13, 2), '#b08a4a', M @ T(0, 0, h + .08)); w, a = 3.4, 2.1; u, q = np.meshgrid(np.linspace(0, 1, 30), np.linspace(0, 1, 13), indexing='ij'); V = np.stack([.07 + u * w, .3 * np.sin(u * 7.) * u ** .6, h - .15 - q * a - .2 * u * u], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(29), np.arange(12), indexing='ij'); k = i * 13 + j; C = np.where((np.abs(q - .5) < .09).ravel()[:, None], c(CREMA), c('#6b0a58')); L.mas('tela', (V, [np.stack([k, k + 1, k + 14, k + 13], -1).reshape(-1, 4)]), C, M)


def estacion_rural(L, M, rng, w=15.):
    """Estación de línea de montaña: mampostería, esquinas de sillar, reloj, marquesina de madera y rótulo. Mira a -y."""
    casa(L, M, w, 7.4, 6.2, 24, None, '#9a5c40', rng, '#4c5a4a', .45, True, True, piedra=True, balcones=False); casa(L, M @ T(w / 2 + 2.6, .4, 0), 5.2, 5.6, 3.6, 24, None, '#9a5c40', rng, '#4c5a4a', .2, False, False, piedra=True, balcones=False); [L.mas('tabla', caja(.2, .2, 3.1, .03, True), '#4a3428', M @ T(x, -6.1, 0)) for x in np.linspace(-w / 2 + .3, w / 2 - .3, 5)]; [L.mas('tabla', tubo([(x, -6.1, 2.3), (x + q * .7, -6.1, 3.05)], .06, 6), '#4a3428', M) for x in np.linspace(-w / 2 + .3, w / 2 - .3, 5) for q in (-1, 1)]; tejado(L, M @ T(0, -3.6, 3.95), w, 2.5, 15, '#9a5c40', rng, .3)
    L.mas('lucido', caja(4.2, .12, .8, .02), '#5b064b', M @ T(0, -6.35, 2.72)); logo(M @ T(0, -6.43, 2.72), .46, CREMA); esfera(L, M @ T(-w * .28, -3.85, 5.2), .5)


def puente_hormigon(L, v, a, b, n, suelo, arco=True):
    """Paso de línea de montaña sobre un barranco: pilas de sillería y tablero, siguiendo la curva."""
    P = v.tramo(a, b, .5); L.mas('piedra', barrido([(-2.7, -1.9), (2.7, -1.9), (2.7, -.55), (-2.7, -.55)], P), '#c0a87e'); [L.mas('piedra', barrido(np.array([(-.22, -.9), (.22, -.9), (.22, .05), (-.22, .05)]) + [s * 2.75, 0], P), '#d3c09a') for s in (-1, 1)]
    for s in np.linspace(a, b, n + 1):
        M = v.marco(s); M[:3, 2] = 0, 0, 1; M[2, 1] = 0; M[:3, 1] = nor(M[:3, 1]); z = float(suelo(M[0, 3], M[1, 3])) - M[2, 3] - 1.; [L.mas('piedra', caja(4.6 + .05 * k, 2.1 + .05 * k, .6, .05, True), ['#cdb68c', '#c0a87e', '#c9b38b'][k % 3], M @ T(0, 0, -2.5 - .62 * k)) for k in range(int((-1.9 - z) / .62) + 1)]; L.mas('piedra', caja(5.5, 2.7, .4, .06), '#d9c8a4', M @ T(0, 0, -2.05))
