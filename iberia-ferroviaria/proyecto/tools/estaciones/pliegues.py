"""Eje curvo de los andenes de cada estación, a partir de las vías de OpenStreetMap (© colaboradores, ODbL).

  python3 -I pliegues.py <carpeta con las descargas> [--escribe] [código…]

El plano de cada estación es recto: lo usan la circulación, los viajeros y los paseos. Aquí se ajusta la curva
que mejor lo lleva a las vías reales y se guarda como «pliegue» en el plano. El visor dobla la estación con ella.
  eje(s) = puntos cada `paso` metros con su rumbo; un punto (x, z) del plano cae en eje(z) + (x - x0) · normal(z)
"""
import json, math, glob, os, sys
import numpy as np
from scipy.optimize import least_squares, linear_sum_assignment
AQUI = os.path.dirname(os.path.abspath(__file__)); PLANOS = os.path.join(AQUI, '..', '..', 'dist', 'estaciones', 'planos')
PASO = 12.


class Pliegue:
    """Curva del eje: curvatura lineal a tramos entre nudos, recta fuera."""
    def __init__(self, d): self.x0, self.s0, self.paso = d['x0'], d['s0'], d['paso']; self.e = np.array(d['eje'], float).reshape(-1, 3)

    def eje(self, z):
        e, h = self.e, self.paso; u = (np.asarray(z, float) - self.s0) / h; i = np.clip(np.floor(u).astype(int), 0, len(e) - 2); t = np.clip(u - i, 0, 1); f = (u - i - t) * h
        a, b = e[i], e[i + 1]; t2, t3 = t * t, t * t * t; h0, h1, g0, g1 = 2 * t3 - 3 * t2 + 1, 3 * t2 - 2 * t3, t3 - 2 * t2 + t, t3 - t2
        g = a[..., 2] + (b[..., 2] - a[..., 2]) * t
        x = a[..., 0] * h0 + b[..., 0] * h1 + h * (g0 * np.sin(a[..., 2]) + g1 * np.sin(b[..., 2])) + f * np.sin(g)
        zz = a[..., 1] * h0 + b[..., 1] * h1 + h * (g0 * np.cos(a[..., 2]) + g1 * np.cos(b[..., 2])) + f * np.cos(g)
        return x, zz, g

    def va(self, x, z):
        cx, cz, g = self.eje(z); d = np.asarray(x, float) - self.x0; return cx + d * np.cos(g), cz - d * np.sin(g)

    def vuelve(self, X, Z):
        """Del terreno al plano. Proyección sobre el eje por Newton desde la mejor muestra."""
        X, Z = np.broadcast_arrays(np.asarray(X, float), np.asarray(Z, float)); s = np.arange(self.s0 - 1500, self.s0 + self.paso * len(self.e) + 1500, self.paso)
        cx, cz, _ = self.eje(s); z = s[np.argmin((X[..., None] - cx) ** 2 + (Z[..., None] - cz) ** 2, axis=-1)]
        for _ in range(12):
            cx, cz, g = self.eje(z); z = z + np.clip((X - cx) * np.sin(g) + (Z - cz) * np.cos(g), -40, 40) * .9
        cx, cz, g = self.eje(z); return self.x0 + (X - cx) * np.cos(g) - (Z - cz) * np.sin(g), z


def levanta(k, x0, s0, n, dx, g0, ref):
    """Integra la curvatura k (por nudo) desde el nudo de referencia."""
    g = np.zeros(n); g[1:] = np.cumsum((k[1:] + k[:-1]) / 2 * PASO); g += g0 - np.interp(ref, s0 + PASO * np.arange(n), g)
    m = (g[1:] + g[:-1]) / 2; q = (k[1:] - k[:-1]); cor = 1 - (q * PASO) ** 2 / 640
    x = np.r_[0, np.cumsum(np.sin(m) * PASO * cor)]; z = np.r_[0, np.cumsum(np.cos(m) * PASO * cor)]; s = s0 + PASO * np.arange(n)
    x += x0 + dx - np.interp(ref, s, x); z += ref - np.interp(ref, s, z)
    return Pliegue(dict(x0=x0, s0=s0, paso=PASO, eje=np.c_[x, z, g]))


def vias_reales(p, els):
    o = p['origin']; b = math.radians(p['bearing']); c, s = math.cos(b), math.sin(b); kx = 111320 * math.cos(math.radians(o['lat']))
    def xy(g): e, n = (g['lon'] - o['lon']) * kx, (g['lat'] - o['lat']) * 111050; return -e * c + n * s, e * s + n * c
    return [np.array([xy(g) for g in w['geometry']]) for w in els if w['type'] == 'way' and 'geometry' in w and w.get('tags', {}).get('railway') in ('rail', 'narrow_gauge', 'construction')]


def cortes(ways, z):
    r = []
    for q in ways:
        a, b = q[:-1], q[1:]; m = ((a[:, 1] - z) * (b[:, 1] - z) <= 0) & (a[:, 1] != b[:, 1])
        for u, v in zip(a[m], b[m]): r.append((u[0] + (v[0] - u[0]) * (z - u[1]) / (v[1] - u[1]), (v[0] - u[0]) / (v[1] - u[1])))
    return r


def empareja(ways, xs, z):
    """Reparto de las vías del plano entre las reales a la altura z: coste medio y vía de cada una."""
    C = cortes(ways, z)
    if not C: return 9., [None] * len(xs)
    D = np.abs(np.array(xs)[:, None] - np.array([c[0] for c in C])[None]); D = np.minimum(D, 4.)
    i, j = linear_sum_assignment(D); r = [None] * len(xs)
    for a, b in zip(i, j):
        if D[a, b] < 2.5: r[a] = C[b]
    return (D[i, j].sum() + 4. * (len(xs) - len(i))) / len(xs), r


def sigue(ways, ini, z0, z1, mid):
    """Muestras (x, z) de la vía real que pasa por ini, siguiendo la más continua."""
    S = [(ini[0], mid)]
    for paso, fin in ((5., z1), (-5., z0)):
        xx, mm, z = ini[0], ini[1], mid
        while (fin - z) * paso > 0:
            z += paso; C = [(abs(c[0] - xx - mm * paso) + 16 * abs(c[1] - mm), c) for c in cortes(ways, z)]; C = [c for c in C if c[0] < 2.]
            if not C: break
            xx, mm = min(C)[1]; S.append((xx, z))
    return S


def ajusta(cod, carpeta):
    p = json.load(open(f'{PLANOS}/{cod}.json')); ways = vias_reales(p, json.load(open(f'{carpeta}/{cod}.json'))['elements'])
    M = []; zs = []; L = []
    for a in p['platforms']:
        for n in a['tracks']:
            t = next((t for t in p['tracks'] if str(t['n']) == str(n) and t['level'] == a['level']), None)
            if t and not t.get('projected'): L.append((t['x'], a['z'] - a['d'] / 2, a['z'] + a['d'] / 2, a['d']))
    if not L: return None
    # El plano coincide con la realidad a la altura donde se midió: desde ahí se siguen todas las vías.
    rej = np.arange(min(l[1] for l in L) + 5, max(l[2] for l in L) - 5, 7.); E = [empareja(ways, [l[0] for l in L], z) for z in rej]
    sua = np.convolve([e[0] for e in E], [.25, .5, .25], 'same'); sua[[0, -1]] = 9; k = int(np.argmin(sua)); zm = float(rej[k])
    for l, c in zip(L, E[k][1]):
        if c is None: continue
        S = sigue(ways, c, l[1] - 25, l[2] + 25, zm)
        if len(S) * 5 > .4 * l[3]: M.append((l[0], np.array(S))); zs += [l[1], l[2]]
    if not M: return None
    xs = [m[0] for m in M]; x0 = float(np.median(xs)); za, zb = min(zs) - 24, max(zs) + 24; n = int(math.ceil((zb - za) / PASO)) + 1; s0 = za
    edif = [h for h in p.get('halls', []) if h.get('w', 0) * h.get('d', 0) > 350 and h.get('style') not in ('canopy',)]
    sk = s0 + PASO * np.arange(n); rig = np.ones(n) * .5
    for h in edif: rig[np.abs(sk - h['z']) < h['d'] / 2 + 4] = 1.6   # los edificios son rectos: la curva se queda fuera si puede
    main = max(edif, key=lambda h: h['w'] * h['d'], default=None); ref = float(np.clip(zm, za + PASO, zb - PASO))
    P = np.vstack([m[1] for m in M]); X = np.concatenate([np.full(len(m[1]), m[0]) for m in M]); peso = np.concatenate([np.full(len(m[1]), 1 / math.sqrt(len(m[1]))) for m in M]) * 6
    def res(v):
        q = levanta(np.r_[0, v[2:], 0], x0, s0, n, v[0], v[1], ref); px, _ = q.vuelve(P[:, 0], P[:, 1]); k = np.r_[0, v[2:], 0] * 100
        return np.r_[(px - X) * peso, k * rig * 1.2, np.diff(k) * 3.5, v[0] * .6, v[1] * 30]
    antes = np.abs(P[:, 0] - X); r = least_squares(res, np.zeros(n), loss='soft_l1', f_scale=2., max_nfev=60)
    q = levanta(np.r_[0, r.x[2:], 0], x0, s0, n, r.x[0], r.x[1], ref); px, _ = q.vuelve(P[:, 0], P[:, 1]); des = np.abs(px - X)
    giro = float(np.degrees(q.e[-1, 2] - q.e[0, 2])); kmax = float(np.abs(r.x[2:]).max()); dobla = float(np.degrees(np.ptp(q.e[:, 2])))
    return q, dict(cod=cod, nombre=p['name'], antes=(float(np.percentile(antes, 95)), float(antes.max())), despues=(float(np.percentile(des, 95)), float(des.max())), giro=giro, dobla=dobla, R=1 / max(kmax, 1e-6), vias=len(M), zm=zm, casa=float(sua[k]), ancho=max(abs(x - x0) for x in xs))


if __name__ == '__main__':
    from multiprocessing import Pool
    carpeta = sys.argv[1]; esc = '--escribe' in sys.argv; cods = [a for a in sys.argv[2:] if a[0] != '-'] or sorted(os.path.basename(f)[:-5] for f in glob.glob(f'{carpeta}/*.json') if os.path.exists(f'{PLANOS}/{os.path.basename(f)}'))
    from functools import partial
    with Pool(3) as pool: T = pool.map(partial(ajusta, carpeta=carpeta), cods, chunksize=1)
    usa = 0
    for cod, t in sorted(zip(cods, T), key=lambda c: -(c[1][1]['antes'][1] if c[1] else 0)):
        if not t: print(cod, 'sin vías'); continue
        q, i = t; vale = i['antes'][0] > 1.2 and i['despues'][0] < .6 * i['antes'][0] and i['ancho'] * 1.25 < i['R']; usa += vale
        print('SÍ' if vale else '··', cod, i['nombre'][:28].ljust(28), 'antes %.1f/%.1f  después %.1f/%.1f  gira %.0f° (%.0f°) R %.0f  vías %d ±%.0f  casa %.1f en z %.0f' % (*i['antes'], *i['despues'], i['giro'], i['dobla'], i['R'], i['vias'], i['ancho'], i['casa'], i['zm']))
        if esc:
            f = f'{PLANOS}/{cod}.json'; txt = open(f, encoding='utf-8').read(); p = json.loads(txt); p.pop('pliegue', None)
            if vale: p['pliegue'] = dict(x0=round(q.x0, 2), s0=round(q.s0, 2), paso=PASO, eje=[round(float(v), 4 if j % 3 == 2 else 2) for j, v in enumerate(q.e.ravel())])
            open(f, 'w', encoding='utf-8').write(json.dumps(p, ensure_ascii=False, separators=(',', ':') if '\n' not in txt.strip() else None, indent=None if '\n' not in txt.strip() else 1) + ('\n' if txt.endswith('\n') else ''))
    print(usa, 'con pliegue')
