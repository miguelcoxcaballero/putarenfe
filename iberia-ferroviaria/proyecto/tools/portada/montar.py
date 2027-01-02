"""Montaje: proyecta las claves en cada fotograma, pone cielo con nubes en movimiento, aire y revelado."""
import json, math, os, subprocess, sys, time
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from scipy.ndimage import map_coordinates, gaussian_filter, binary_dilation, uniform_filter, distance_transform_edt, maximum_filter
from rodar import canales, lee, nor, KSOL, TRAB


def rayos(b, W, H):
    o, F, R, U, k = b; x = (2 * (np.arange(W) + .5) / W - 1) * k * W / H; y = (1 - 2 * (np.arange(H) + .5) / H) * k
    return F + x[None, :, None] * R + y[:, None, None] * U


def muestrea(im, u, v, orden=1):
    return np.stack([map_coordinates(im[..., c], [v, u], order=orden, mode='nearest', prefilter=False) for c in range(im.shape[-1])], -1) if im.ndim == 3 else map_coordinates(im, [v, u], order=orden, mode='nearest')


def bicubico(im, u, v):
    """Catmull-Rom: conserva la nitidez de la clave."""
    H, W = im.shape[:2]; i, j = np.floor(u).astype(int), np.floor(v).astype(int); a, b = (u - i).astype('f4'), (v - j).astype('f4')
    w = lambda t: (((-.5 * t + 1) * t - .5) * t, (1.5 * t - 2.5) * t * t + 1, ((-1.5 * t + 2) * t + .5) * t, (.5 * t - .5) * t * t); wx, wy = w(a), w(b); s = 0
    for n in range(4):
        y = np.clip(j + n - 1, 0, H - 1); f = 0
        for m in range(4): f = f + im[y, np.clip(i + m - 1, 0, W - 1)] * wx[m][..., None]
        s = s + f * wy[n][..., None]
    return s


class Cielo:
    """Nubes que se mueven y crecen: una vista fija que cubre todo el recorrido, cada pocos fotogramas."""
    def __init__(s, c, T=None):
        s.c = c; fs = [0, c.N // 2, c.N - 1]; F = nor(sum(c.base(f)[1] for f in fs)); W, H = c.W, c.H
        R = nor(np.cross(F, (0, 1, 0))); U = np.cross(R, F); kx = ky = 0
        for f in range(0, c.N, 5):
            d = rayos(c.base(f), 5, 5).reshape(-1, 3); z = np.maximum(d @ F, .05); kx = max(kx, np.abs(d @ R / z).max()); ky = max(ky, np.abs(d @ U / z).max())
        ky = max(ky, kx * H / W) * 1.3; s.b = ((0, 0, 0), F, R, U, ky); s.w, s.h = c.c.get('cielo_tam', (1120, 630)); s.paso = 15; s.m = {}

    def cuadro(s, i):
        if i in s.m: return s.m[i]
        r = f'{s.c.dir}/c{i:03d}.f32'
        if not os.path.exists(r):
            _, F, R, U, k = s.b; T = i * s.paso / s.c.fps * s.c.c.get('nubes', {}).get('vel', 6); s.c.nubes('vista', s.w, s.h, r + '-', T, (0, 0, 0, *F, *U, math.degrees(2 * math.atan(k)))); os.replace(r + '-', r)
        s.m = {k: v for k, v in s.m.items() if abs(k - i) < 2}; s.m[i] = np.fromfile(r, '<f4').reshape(s.h, s.w, 3); return s.m[i]

    def en(s, d, f):
        _, F, R, U, k = s.b; z = np.maximum(d @ F, .02); u = ((d @ R / z) / (k * s.w / s.h) + 1) * s.w / 2 - .5; v = (1 - (d @ U / z) / k) * s.h / 2 - .5
        t = f / s.paso; i = int(t); a = t - i; x = muestrea(s.cuadro(i), u, v)
        return (x * (1 - a) + muestrea(s.cuadro(i + 1), u, v) * a if a > .01 else x) * KSOL


def aire(c, d, L, col, vis):
    """Bruma: el fondo se funde con el color del horizonte."""
    k = 1 - np.exp(-np.maximum(L - 40, 0) / vis); return k[..., None], col


AGX = None
def revela(x, ev, c):
    """De luz a imagen: destello suave, viñeta y curva AgX."""
    g = c.c; H, W = x.shape[:2]; x = np.maximum(np.nan_to_num(x), 0) * ev; q = np.minimum(x, 14)
    for s, k in ((W / 260, .035), (W / 60, .025), (W / 16, .018)): x = x + k * g.get('halo', 1) * (gaussian_filter(q, (s, s, 0), truncate=2.5) - q)
    yy, xx = np.mgrid[0:H, 0:W]; r = np.hypot((xx - W / 2) / (W / 2), (yy - H / 2) / (H / 2) * H / W); x = x * (1 - .2 * np.clip(r - .35, 0, 1) ** 1.5)[..., None]; x = x * np.array(g.get('tono', (1, 1, 1)))
    M = np.array([[.842479, .0784336, .0792237], [.0423283, .878469, .0791661], [.0423757, .0784336, .879142]]); I = np.array([[1.19687900512017, -.0980208811401368, -.0990297440797205], [-.0528968517574562, 1.15190312990417, -.0989611768448433], [-.0529716355144438, -.0980434501171241, 1.15107367264116]])
    a = np.maximum(x, 1e-10) @ M.T; a = np.clip((np.log2(a) + 12.47393) / 16.5, 0, 1); a2 = a * a; a4 = a2 * a2; a = 15.5 * a4 * a2 - 40.14 * a4 * a + 31.96 * a4 - 6.868 * a2 * a + .4298 * a2 + .1191 * a - .00232
    l = a @ np.array([.2126, .7152, .0722]); a = np.maximum(a, 0) ** g.get('contraste', 1.16) ; l = l[..., None] ** g.get('contraste', 1.16); a = l + (a - l) * g.get('saturacion', 1.22); a = np.clip(a @ I.T, 0, 1); return a


def exposicion(c, ims):
    l = np.concatenate([(np.clip(np.nan_to_num(i[::4, ::4, :3]), 0, None) @ np.array([.2126, .7152, .0722])).ravel() for i in ims]); al = np.percentile(l, 97); med = np.exp(np.log(np.clip(l, al * .002, al)).mean()); return min(.2 / med, 2.4 / al) * 2 ** c.c.get('ev', 0)


def compone(c, cie, C, P, b, f, W, H, via=None, sol=None):
    d = rayos(b, W, H); d /= np.linalg.norm(d, axis=-1, keepdims=True); C = alfa(C.copy()); x = C[..., :3]; A = np.clip(C[..., 3:], 0, 1)
    L = np.linalg.norm(P - b[0], axis=-1); L = np.where(np.isfinite(L), L, 0); pano, _ = c.cielo_pano(); h, w = pano.shape[:2]; ph = np.arctan2(d[..., 0], d[..., 2]) / (2 * math.pi) % 1
    hor = gaussian_filter(pano[int(h * .47):int(h * .492)].mean(0), (60, 0), mode='wrap')[(ph * w).astype(int) % w] * KSOL; k = (1 - np.exp(-np.maximum(L - 60, 0) / c.c.get('vis', 5200)))[..., None]
    x = x * (1 - k) + hor * k * A                            # el aire va detrás de la gente, que está cerca
    if via and via.hay: Y, S = via.en(f, P, b, sol, W, H); x = x * S * (1 - Y[..., 3:]) + Y[..., :3]; A = A + (1 - A) * Y[..., 3:]
    hay = A.min() < .999
    if hay: x = x + (1 - A) * cie.en(d, f)
    return x


def alfa(C):
    """El vidrio deja un punteado en la transparencia: se alisa donde no es ni lleno ni vacío."""
    from scipy.ndimage import median_filter
    A = C[..., 3]; m = (A > .01) & (A < .99); C[..., 3] = np.where(m, gaussian_filter(median_filter(A, 3), .7), A); return C


class Viajeros:
    """Suma la gente de instantes seguidos, que ya traen su desenfoque de movimiento: quedan siluetas suaves."""
    def __init__(s, c): s.c, s.m = c, {}; s.paso = next((k for k in (1, 2) if os.path.exists(f'{c.dir}/v{k:03d}.npz')), 3); s.hay = os.path.exists(f'{c.dir}/v000.npz')

    def lee(s, f):
        if f not in s.m: s.m[f] = s.corre(dict(np.load(f'{s.c.dir}/v{f:03d}.npz'))); [s.m.pop(k) for k in list(s.m) if k < f - (3 if s.paso == 1 else 14)]
        return s.m[f]

    def corre(s, d):
        """Alarga cada silueta hacia los lados, más cuanto más cerca pasa, para que un instante enlace con el siguiente."""
        from scipy.ndimage import gaussian_filter1d
        C = np.nan_to_num(d['C'].astype('f4')); k = s.c.W / 1280; L = np.where(C[..., 3] > .01, np.nan_to_num(d['L'], posinf=60), 60)
        n = int(d.get('esc', 1))
        if n > 1:                                             # la gente se traza a menor tamaño: va emborronada
            from scipy.ndimage import zoom
            h, w = L.shape; d['caja'] = d['caja'] * n; C = np.stack([zoom(C[..., i], n, order=1, grid_mode=True, mode='nearest') for i in range(4)], -1); L = np.repeat(np.repeat(L, n, 0), n, 1)
            y0, y1, x0, x1 = d['caja']; d['caja'] = np.array([y0, min(y1, s.c.H), x0, min(x1, s.c.W)]); C = C[:d['caja'][1] - y0, :d['caja'][3] - x0]; L = L[:C.shape[0], :C.shape[1]]
        ll = -maximum_filter(-L, (3, int(41 * k))); sg = np.clip(s.paso * 9 / ll, 0, 4.5) * k if s.paso > 1 else np.full(ll.shape, 1.3 * k, 'f4'); R = C; ant = 0
        for q in (1.2 * k, 2.4 * k, 4.8 * k): B = gaussian_filter1d(C, q, axis=1, truncate=2.5); R = R + (B - R) * np.clip((sg - ant) / (q - ant), 0, 1)[..., None]; ant = q
        d['C'] = R; d['L'] = ll; return d

    def en(s, f, P, b, sol, W, H):
        L = np.where(np.isfinite(P[..., 0]), np.linalg.norm(P - b[0], axis=-1), 1e9); Y = np.zeros((H, W, 4), 'f4'); S = np.ones((H, W), 'f4'); pa = s.paso; sol = gaussian_filter(sol.astype('f4'), 3.5 * W / 1920) if sol is not None else None   # el borde del sol viene punteado
        e = s.c.c.get('gente', {}).get('estela', 1 if pa == 1 else 4); q = [(k, max(0, 1 - abs(k - f) / (e + 1))) for k in range(-(-(f - e) // pa) * pa, f + e + 1, pa) if os.path.exists(f'{s.c.dir}/v{k:03d}.npz')]; tot = sum(w for _, w in q) or 1
        for k, w in q:
            d = s.lee(k); y0, y1, x0, x1 = d['caja']; w /= tot; Y[y0:y1, x0:x1] += np.nan_to_num(d['C'].astype('f4')) * (d['L'] < L[y0:y1, x0:x1] + .06)[..., None] * w; T = np.ones((H, W), 'f4')
            for p in d['pies']:                               # sombra de contacto
                r2 = (P[..., 0] - p[0]) ** 2 + (P[..., 2] - p[2]) ** 2; z = (r2 < 1.4) & (np.abs(P[..., 1] - p[1]) < .06); T[z] *= 1 - .5 * np.exp(-r2[z] / .07) - .16 * np.exp(-r2[z] / .45)
            if 's_g' in d and sol is not None and sol.any():
                a = (P @ d['s_r'].astype('f4') - d['s_o'][0]) / d['s_res']; v = (P @ d['s_u'].astype('f4') - d['s_o'][1]) / d['s_res']; g = d['s_g']; z = np.isfinite(a) & (a > 0) & (v > 0) & (a < g.shape[1] - 1) & (v < g.shape[0] - 1) & (sol > .01); T[z] *= 1 - s.c.c.get('sombra', .72) * sol[z] * g[v[z].astype(int), a[z].astype(int)] / 255.
            S += (T - 1) * w
        k = W / 1600; return gaussian_filter(Y, (1.5 * k, 1.5 * k, 0)), S[..., None]


def nitidez(y, k):
    """Devuelve el detalle fino que se pierde al proyectar las claves."""
    return np.clip(y + .45 * (y - gaussian_filter(y, (k, k, 0), truncate=2.5)), 0, 1)


def lente(y, c, f):
    """Lo que añade una cámara: barrilete leve, bordes algo más blandos y un poco de color corrido."""
    H, W = y.shape[:2]; v, u = np.mgrid[0:H, 0:W].astype('f4'); x = (u - W / 2) / (W / 2); z = (v - H / 2) / (W / 2); r2 = x * x + z * z; sal = np.empty_like(y)
    for i, k in enumerate((.0006, 0, -.0007)): e = (1 + (.012 + k) * r2 + k) / 1.013; sal[..., i] = map_coordinates(y[..., i], [H / 2 + z * e * W / 2, W / 2 + x * e * W / 2], order=1, mode='nearest')
    b = np.clip(r2 - .35, 0, 1)[..., None] * .9; return sal * (1 - b) + gaussian_filter(sal, (1.3 * W / 1600, 1.3 * W / 1600, 0)) * b


def muestra(c, f, tam):
    from PIL import Image
    W, H = tam; C, P, _ = canales(lee(f'{c.dir}/p{f:03d}.exr')); P = np.where(C[..., 3:] > .5, P, np.nan); cie = Cielo(c); cie.w, cie.h = 480, 270; b = c.base(f)
    z = cie.cuadro; r = f'{c.dir}/pc.f32'; _, F, R, U, k = cie.b; c.nubes('vista', cie.w, cie.h, r, 0, (0, 0, 0, *F, *U, math.degrees(2 * math.atan(k)))); q = np.fromfile(r, '<f4').reshape(270, 480, 3); cie.cuadro = lambda i: q
    x = compone(c, cie, C, P, b, 0, W, H); Image.fromarray((np.clip(lente(revela(x, exposicion(c, [x]), c), c, f), 0, 1) * 255 + .5).astype('u1')).save(f'{c.dir}/prueba-{f:03d}.jpg', quality=93)


def monta(c, ini=0, fin=None):
    W, H = c.W, c.H; K = c.K; claves = {}; cie = Cielo(c); via = Viajeros(c)
    def clave(k):
        if k not in claves:
            C, P, i = canales(lee(f'{c.dir}/k{k:03d}.exr')); P = np.where(C[..., 3:] > .5, P, np.nan).astype('f4')
            claves[k] = C, P, (i > .5 if i is not None else None), c.base(k)
        return claves[k]
    via_tren = None
    if c.c.get('tren'):
        # Caja del tren (ancho y morro) medida en la clave donde mejor se ve: su sombra va pegada a ella.
        k = max(K, key=lambda k: clave(k)[2].sum() if clave(k)[2] is not None else 0); _, Pk, ik, _ = clave(k); Q = Pk[ik] if ik is not None else np.zeros((0, 3)); Q = Q[np.isfinite(Q[:, 0])] if len(Q) else Q
        if len(Q) > 500:
            x0, x1 = np.percentile(Q[:, 0], (1, 99)); s_ = np.sign(c.tren(c.N - 1) - c.tren(0)) or 1; via_tren = x0, x1, s_, (np.percentile(Q[:, 2] * s_, 99.9) - c.tren(k) * s_)
        print(c.n, 'caja del tren', via_tren, flush=True)
    def junto(P, k):
        """Cuánto de al lado del tren queda un punto en el fotograma k: 0 por delante del morro, 1 a su altura."""
        t = np.clip((via_tren[3] + c.tren(k) * via_tren[2] - P[..., 2] * via_tren[2]) / 1.6 + .5, 0, 1); return t * t * (3 - 2 * t)
    ex = f'{c.dir}/ev.json'
    if not os.path.exists(ex): json.dump(float(exposicion(c, [compone(c, cie, *clave(k)[:2], clave(k)[3], k, W, H) for k in (K[0], K[len(K) // 2], K[-1])])), open(ex, 'w'))
    ev = json.load(open(ex)); sal = f'{c.dir}/{c.n}.mkv' if fin is None else f'{c.dir}/parte-{ini:03d}.mkv'
    p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(c.fps), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', '-pix_fmt', 'yuv444p', sal], stdin=subprocess.PIPE); rng = np.random.default_rng(1 + ini)
    def debajo(P, k):
        """Luz que queda debajo del tren en el fotograma k: 1 fuera, 0,2 bajo el faldón."""
        fuera = np.maximum(np.maximum(via_tren[0] + .5 - P[..., 0], P[..., 0] - via_tren[1] + .8), 0); m = P[..., 2] * via_tren[2] - via_tren[3] - c.tren(k) * via_tren[2]
        return 1 - .8 * np.nan_to_num(np.clip(-m / 1.6 + .15, 0, 1) * np.clip(1 - fuera / .5, 0, 1) * (P[..., 1] < .1))
    def mira(k, X):
        """Color de unos puntos en una clave y si de verdad se ven desde ella."""
        C, Pk, _, (o, F, R, U, kk) = clave(k); v = X - o; z = v @ F; zz = np.maximum(z, .05); u = ((v @ R / zz) / (kk * W / H) + 1) * W / 2 - .5; w = (1 - (v @ U / zz) / kk) * H / 2 - .5
        den = np.isfinite(z) & (z > .05) & (u > 0) & (u < W - 1) & (w > 0) & (w < H - 1); u = np.where(den, u, 0); w = np.where(den, w, 0); iu, iw = np.rint(u).astype(int), np.rint(w).astype(int)
        e = np.linalg.norm(Pk[iw, iu] - X, axis=-1) / (.02 + .008 * np.linalg.norm(v, axis=-1)); return muestrea(C[..., :3], u, w), den & (np.nan_to_num(e, nan=9) < 1.5)
    lum = lambda q: np.nan_to_num(q) @ np.array([.2126, .7152, .0722])
    def cociente(A, B, v, sg):
        n = gaussian_filter(v, sg); return gaussian_filter(lum(A) * v, sg) / np.maximum(gaussian_filter(lum(B) * v, sg), 1e-5), n
    def sombra(x, P, f, tr, cielo, j, k):
        """Suelo y andén junto al tren: se toman limpios de una clave en la que aún estaba lejos y se les pone la sombra que lleva pegada, medida en las dos claves vecinas."""
        q = next((i for i in reversed(K) if i <= j and abs(c.tren(i) - c.tren(j)) >= 6), K[0]); morro = lambda g: P[..., 2] * via_tren[2] - via_tren[3] - c.tren(g) * via_tren[2]
        fuera = np.maximum(np.maximum(via_tren[0] - P[..., 0], P[..., 0] - via_tren[1]), 0); cer = np.clip((11 - fuera) / 7, 0, 1)
        a = np.clip((morro(q) - .8) / 2.5, 0, 1) * cer * np.clip((24 - morro(f)) / 8, 0, 1) * ~tr * ~cielo * (P[..., 1] < .15); a = np.nan_to_num(a); z = a > 0   # solo suelo y andén
        if not z.any(): return x
        ys, xs = np.where(z.any(1))[0], np.where(z.any(0))[0]; c_ = slice(ys[0], ys[-1] + 1), slice(xs[0], xs[-1] + 1); Pc, a = P[c_], a[c_]; fino, gordo = W / 800, W / 240
        L0, v0 = mira(q, Pc); S = 0; t = (f - j) / (k - j); deb = debajo(Pc, f)
        for g, pe in ((j, 1 - t), (k, t)):
            if g == q: S = S + pe * deb; continue                 # en esa clave el tren está lejos: no hay sombra que medir
            Xs = Pc + np.array([0, 0, c.tren(g) - c.tren(f)], 'f4'); A, va = mira(g, Xs); B, vb = mira(q, Xs); v = (va & vb & (a > 0)).astype('f4')
            s1, n1 = cociente(A, B, v, fino); s2, n2 = cociente(A, B, v, gordo); m = n2 > .03
            if not m.any(): S = S + pe * deb; continue
            if not m.all():                                       # donde no se ve, la del punto más próximo, que se pierde con la distancia
                di, idx = distance_transform_edt(~m, return_indices=True); lejos = np.exp(-(di / (W / 48)) ** 2); s2 = np.where(m, s2, (1 + (s2[tuple(idx)] - 1) * lejos) * deb)
            e = np.clip(n1 * 2 - .6, 0, 1); S = S + pe * np.clip(s1 * e + s2 * (1 - e), .06, 1.6)
        if q != j:                                                # el detalle, de la clave más cercana
            L1, v1 = mira(j, Pc); r, n = cociente(L0, L1, (v0 & v1).astype('f4'), fino); e = (np.clip(n * 2 - .6, 0, 1) * v1 * v0)[..., None]; L0 = L1 * np.clip(r, .5, 12)[..., None] * e + L0 * (1 - e)
        a = a * gaussian_filter((~maximum_filter(~v0 & (a > 0), 3)).astype('f4'), .8) * v0; x[c_][..., :3] += (L0 * S[..., None] - x[c_][..., :3]) * a[..., None]; return x
    def cuadro(f):
        q = np.load(f'{c.dir}/g{f:03d}.npz'); tr = q['i']; b = c.base(f); n = q['L']; du = rayos(b, W, H); du /= np.linalg.norm(du, axis=-1, keepdims=True); P = (b[0] + du * n[..., None]).astype('f4'); num = np.zeros((H, W, 4), 'f4'); den = np.zeros((H, W, 1), 'f4'); d = rayos(b, W, H); cielo = ~np.isfinite(n)
        Pq = np.where(cielo[..., None], b[0] + d * 4000, P); T = c.tren(f); j = max(i for i in range(len(K)) if K[i] <= f); cerca = [j, min(j + 1, len(K) - 1)]; res = None
        for ronda in (cerca, [i for i in (j - 1, j + 2, j - 2, j + 3) if 0 <= i < len(K)]):
            for i in dict.fromkeys(ronda):
                k = K[i]; C, Pk, ik, bk = clave(k); X = Pq
                if c.c.get('tren') and tr.size > 1: X = Pq + (tr[..., None] * np.array([0, 0, c.tren(k) - T], 'f4'))
                o, F, R, U, kk = bk; v = X - o; z = v @ F; zz = np.maximum(z, .05); u = ((v @ R / zz) / (kk * W / H) + 1) * W / 2 - .5; w = (1 - (v @ U / zz) / kk) * H / 2 - .5; den_ = (z > .05) & (u > -.5) & (u < W - .5) & (w > -.5) & (w < H - .5)
                iu, iw = np.clip(np.rint(u).astype(int), 0, W - 1), np.clip(np.rint(w).astype(int), 0, H - 1); L = np.linalg.norm(v, axis=-1); err = np.full((H, W), 9., 'f4')
                # Vale si alguno de los píxeles vecinos de la clave ve ese mismo punto.
                for a, e in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
                    Q = Pk[np.clip(iw + e, 0, H - 1), np.clip(iu + a, 0, W - 1)]; dq = np.linalg.norm(Q - X, axis=-1); dq = np.where(np.isfinite(dq), np.where(cielo, 9, dq / (.012 + .006 * L)), np.where(cielo, 0, 9)); err = np.minimum(err, dq)
                m = .16 * W; bo = np.clip(np.minimum(np.minimum(u, W - 1 - u), np.minimum(w, H - 1 - w)) / m, 0, 1); w0 = np.clip(1.6 - err, 0, 1) * den_ * (bo * bo * (3 - 2 * bo) + 2e-3)   # los bordes de cada clave se funden, sin costuras
                # Junto a algo que en la clave tapa el punto, el color viene mezclado: mejor la otra clave.
                Q = Pk[iw, iu]; lk = np.linalg.norm(Q - o, axis=-1); tapa = den_ & (err > 1.6) & np.where(np.isfinite(lk), lk < L * .97, False); w0 = w0 * np.where(maximum_filter(tapa, 5), 3e-5, 1)
                if via_tren and tr.size > 1 and k != f:
                    # La luz de alrededor depende de dónde está el tren: manda la clave que lo tiene en el mismo sitio.
                    fuera = np.maximum(np.maximum(via_tren[0] - P[..., 0], P[..., 0] - via_tren[1]), 0); cer = np.clip((11 - fuera) / 7, 0, 1); dif = np.abs(junto(P, k) - junto(P, f)) * cer
                    w0 = w0 * np.where(tr | cielo, 1, 1 - .985 * np.nan_to_num(dif))
                    if ik is not None:
                        q_ = tapa & ik[iw, iu] & ~tr
                        if q_.any(): w0 = w0 * np.where(tr, 1, .02 + .98 * np.clip(distance_transform_edt(~q_) / (W / 32), 0, 1) ** 1.5)
                w0 = w0 * (max(1e-3, 1 - abs(f - k) / (K[1] - K[0])) if i in cerca else 1e-3); co = bicubico(C, u, w).astype('f4')
                if via_tren and tr.size > 1 and k != f: co[..., :3] *= np.where(tr | cielo, 1, np.clip(debajo(P, f) / debajo(P, k), .2, 1))[..., None]
                num += co * w0[..., None]; den += w0[..., None].astype('f4')
            if (den > 1e-4).mean() > .9995: break
        mal = den[..., 0] < 1e-4; x = num / np.maximum(den, 1e-6)
        if mal.any():
            idx = distance_transform_edt(mal, return_distances=False, return_indices=True); x = np.where(mal[..., None], x[tuple(idx)], x)
        if via_tren and tr.size > 1 and cerca[0] != cerca[1] and f != K[j]: x = sombra(x, P, f, tr, cielo, K[cerca[0]], K[cerca[1]])
        x[..., :3] = np.maximum(x[..., :3], 0); return x, P, b, mal.mean(), q['s'] if 's' in q else None
    t0 = time.time()
    with ThreadPoolExecutor(2) as ej:
        fs = list(range(ini, fin or c.N))
        for z in range(0, len(fs), 2):
            for f, (x, P, b, mal, sol) in zip(fs[z:z + 2], ej.map(cuadro, fs[z:z + 2])):
                y = lente(nitidez(revela(compone(c, cie, x, P, b, f, W, H, via, sol), ev, c), .9 * W / 1920), c, f); gr = gaussian_filter(rng.normal(0, 1, (H, W, 1)), (.55, .55, 0)); y = y + gr * (.003 + .007 * np.sqrt(np.clip(y, 0, 1)) * (1 - np.clip(y, 0, 1))); p.stdin.write((np.clip(y, 0, 1) * 255 + .5).astype('u1').tobytes())
                for k in [k for k in claves if k < f - 3 * (K[1] - K[0])]: del claves[k]
                if f % 15 == 0: print(c.n, 'montado', f, f'{mal:.4%}', round(time.time() - t0), 's', flush=True)
    p.stdin.close(); p.wait(); print('LISTO', sal, flush=True)
