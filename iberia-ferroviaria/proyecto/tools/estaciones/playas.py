"""Playa de vías real de cada estación, a partir de OpenStreetMap (© colaboradores, ODbL).

  python3 playas.py <carpeta con las descargas> [código…]   → dist/estaciones/playas/<código>.json

El plano de la estación tiene vías rectas entre andenes. Aquí se añade todo lo demás: la continuación
curva de cada vía, desvíos, escapes, apartaderos, topes y señales, hasta 900 m. Las vías reales se acercan
al plano con una corrección que se desvanece al alejarse, así cada carril empalma con el del andén.
"""
import json, math, os, sys, collections, heapq
import numpy as np
from scipy.optimize import linear_sum_assignment
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
AQUI = os.path.dirname(os.path.abspath(__file__)); DIST = os.path.join(AQUI, '..', '..', 'dist', 'estaciones')
FASES = os.environ.get('FASES', '')   # carpeta con los planos por fase que escribe fases.mjs
VIAS = {'rail', 'narrow_gauge', 'construction', 'disused'}


def anchos(t):
    g = [int(x) for x in str(t or '').replace('mm', '').split(';') if x.strip().isdigit()]
    return tuple(sorted(x for x in g if x in (1000, 1435, 1668))) or None


class Playa:
    def __init__(self, cod, carpeta):
        fase = os.path.join(FASES, cod + '.json') if FASES and '-' in cod else ''
        self.p = json.load(open(fase or f'{DIST}/planos/{cod}.json')); cod = cod.split('-')[0]; self.d = json.load(open(f'{carpeta}/{cod}.json')); self.cod = cod
        regla = self.p.get('playaObra') or {}
        o = self.p['origin']; b = math.radians(self.p['bearing']); kx = 111320 * math.cos(math.radians(o['lat'])); kz = 111050
        c, s = math.cos(b), math.sin(b)
        def pr(lon, lat): e, n = (lon - o['lon']) * kx, (lat - o['lat']) * kz; return -e * c + n * s, e * s + n * c
        if self.p.get('pliegue'):
            # Estación en curva: la playa se guarda en el plano recto y el visor la dobla con todo lo demás.
            sys.path.insert(0, AQUI); from pliegues import Pliegue
            recto, k = pr, Pliegue(self.p['pliegue'])
            def pr(lon, lat): x, z = k.vuelve(*recto(lon, lat)); return float(x), float(z)
        self.pr = pr; self.y = {l['id']: l['y'] for l in self.p['levels']}
        self.vias = []; self.nodos = {}
        for e in self.d['elements']:
            t = e.get('tags', {})
            if e['type'] == 'node': self.nodos[e['id']] = (t.get('railway'), *pr(e['lon'], e['lat'])); continue
            r = t.get('railway')
            if r not in VIAS or 'geometry' not in e: continue
            if r == 'construction' and t.get('construction', t.get('construction:railway', 'rail')) not in ('rail', 'narrow_gauge', 'yes'): continue
            capa = int(float(t.get('layer', 0) or 0)) if str(t.get('layer', '0')).lstrip('-').replace('.', '').isdigit() else 0
            tun = t.get('tunnel') not in (None, 'no')
            self.vias.append(dict(id=e['id'], n=e['nodes'], q=np.array([pr(g['lon'], g['lat']) for g in e['geometry']]), g=anchos(t.get('gauge')), s=t.get('service'),
                bajo=tun or capa < 0, capa=capa, puente=t.get('bridge') not in (None, 'no'), obra=r == 'construction', muerta=r == 'disused', ref=t.get('railway:track_ref'),
                e=t.get('electrified') in ('contact_line', 'yes')))

        # Fases de obra: las vías en construcción pasan a servicio o aún no existen, y las de superficie se levantan al soterrar.
        if regla.get('nuevas') == 'servicio':
            for v in self.vias: v['obra'] = False
        elif regla.get('nuevas') == 'fuera': self.vias = [v for v in self.vias if not v['obra']]
        if regla.get('sinSuperficie'): self.vias = [v for v in self.vias if v['bajo']]

        # Un paso cubierto corto (una losa, un edificio sobre las vías) no es un túnel: la vía sigue a la vista por los dos lados.
        red = collections.defaultdict(list); fuera = {n for v in self.vias if not v['bajo'] for n in v['n']}; cub = [v for v in self.vias if v['bajo'] and v['capa'] >= -1]
        for v in cub:
            v['L'] = float(np.linalg.norm(np.diff(v['q'], axis=0), axis=1).sum()); ac = np.r_[0, np.cumsum(np.linalg.norm(np.diff(v['q'], axis=0), axis=1))]
            for i in range(len(v['n'])):
                if i: red[v['n'][i]].append((v['n'][i - 1], ac[i] - ac[i - 1])); red[v['n'][i - 1]].append((v['n'][i], ac[i] - ac[i - 1]))
        D = {n: 0. for n in red if n in fuera}; cola = [(0., n) for n in D]; heapq.heapify(cola)
        origen = {n: n for n in D}
        while cola:
            d, n = heapq.heappop(cola)
            if d > D[n] or d > 330: continue
            for m, L in red[n]:
                if d + L < D.get(m, 1e9): D[m] = d + L; origen[m] = origen[n]; heapq.heappush(cola, (d + L, m))
        for v in cub:
            a, b = v['n'][0], v['n'][-1]
            if a in D and b in D and D[a] + D[b] + v['L'] < 330 and (origen[a] != origen[b]): v['bajo'] = False; v['cub'] = True

    def cortes(self, z, vias):
        """Vías reales que cruzan la línea transversal z: (x, índice, tramo, t)."""
        r = []
        for i, v in enumerate(vias):
            q = v['q']; a, b = q[:-1, 1], q[1:, 1]
            for k in np.where((a - z) * (b - z) <= 0)[0]:
                if abs(b[k] - a[k]) < 1e-6: continue
                t = (z - a[k]) / (b[k] - a[k]); r.append((q[k, 0] + t * (q[k + 1, 0] - q[k, 0]), i, int(k), t))
        return sorted(r)



LEJOS = 900.
suave = lambda t: (lambda u: u * u * (3 - 2 * u))(np.clip(t, 0, 1))
PAREJAS = {'03216': '65000', '65000': '03216', '60000': '18000', '18000': '60000'}
PENA = {'crossover': 14., 'yard': 9., 'siding': 6., 'spur': 12.}


def curva(q, paso=6.):
    """Pasa una curva suave por los puntos dibujados, sin salirse de los tramos rectos largos."""
    if len(q) < 3: return densa(q, paso)
    r = []; L = np.linalg.norm(np.diff(q, axis=0), axis=1)
    T = np.zeros_like(q)
    for i in range(len(q)):
        a = (q[i] - q[i - 1]) / max(L[i - 1], .01) if i else None; b = (q[i + 1] - q[i]) / max(L[i], .01) if i < len(q) - 1 else None
        if a is None: T[i] = b
        elif b is None: T[i] = a
        else:
            t = a * L[i] + b * L[i - 1]; n = np.linalg.norm(t); T[i] = t / n if n > .01 and a @ b > .7 else 0
    for i in range(len(q) - 1):
        n = max(1, int(math.ceil(L[i] / paso))); k = min(L[i], 120.)
        for j in range(n):
            t = j / n; h = (2 * t**3 - 3 * t**2 + 1, t**3 - 2 * t**2 + t, -2 * t**3 + 3 * t**2, t**3 - t**2)
            a = T[i] if T[i].any() else (q[i + 1] - q[i]) / max(L[i], .01); b = T[i + 1] if T[i + 1].any() else (q[i + 1] - q[i]) / max(L[i], .01)
            r.append(h[0] * q[i] + h[1] * L[i] * a + h[2] * q[i + 1] + h[3] * L[i] * b)
    return np.array(r + [q[-1]])


def densa(q, paso=6.):
    r = [q[0]]
    for a, b in zip(q[:-1], q[1:]):
        n = max(1, int(math.ceil(np.linalg.norm(b - a) / paso))); r += [a + (b - a) * k / n for k in range(1, n + 1)]
    return np.array(r)


def poda(q, tol=.05):
    """Ramer–Douglas–Peucker."""
    vale = np.zeros(len(q), bool); vale[[0, -1]] = True; pila = [(0, len(q) - 1)]
    while pila:
        a, b = pila.pop()
        if b - a < 2: continue
        d = q[b] - q[a]; L = np.linalg.norm(d); v = q[a + 1:b] - q[a]
        e = np.abs(v[:, 0] * d[1] - v[:, 1] * d[0]) / L if L > 1e-6 else np.linalg.norm(v, axis=1); k = int(e.argmax())
        if e[k] > tol: vale[a + 1 + k] = True; pila += [(a, a + 1 + k), (a + 1 + k, b)]
    return q[vale]


def sigue(P, vias, i, k, t, sentido, largo=LEJOS):
    """Recorre la vía real desde un corte hacia fuera, por el ramal más recto."""
    v = vias[i]; q = v['q']; a, b = q[k], q[k + 1]; p = a + (b - a) * t; ruta = [p]; adelante = (b[1] - a[1]) * sentido > 0
    idx = k + 1 if adelante else k; paso = 1 if adelante else -1; hecho = 0.; d = (b - a) * paso; d = d / max(np.linalg.norm(d), .01); vistos = set()
    while hecho < largo:
        x = v['q'][idx]; s = np.linalg.norm(x - ruta[-1]); hecho += s
        if s > .05: d = (x - ruta[-1]) / s; ruta.append(x)
        nodo = v['n'][idx]; op = []
        for w in P.en[nodo]:
            for m in np.where(np.array(w['n']) == nodo)[0]:
                for q2 in (1, -1):
                    if w is v and q2 == -paso and m == idx: continue
                    if 0 <= m + q2 < len(w['n']):
                        e = w['q'][m + q2] - w['q'][m]; L = np.linalg.norm(e)
                        if L < .05: continue
                        g = math.degrees(math.acos(float(np.clip(e @ d / L, -1, 1)))); op.append((g + PENA.get(w['s'], 0) + (20 if w['obra'] else 0) + (0 if w is v else 1.), id(w), w, int(m), q2, g))
        op = [o for o in op if o[5] < 40]
        if not op: break
        _, _, w, m, paso, _ = min(op, key=lambda o: o[0]); v = w; idx = m + paso
        if (w['id'], idx) in vistos: break
        vistos.add((w['id'], idx))
    return np.array(ruta)


RADIO = 190.


def rumbo_radio(q, hasta):
    """Quiebro en la punta (grados) y radio mínimo de los primeros metros."""
    d = densa(q, 3.); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(d, axis=0), axis=1))]; m = np.arange(0, min(s[-1], hasta), 10.)
    if len(m) < 4: return 0., 1e9
    p = np.c_[np.interp(m, s, d[:, 0]), np.interp(m, s, d[:, 1])]; g = np.unwrap(np.arctan2(*np.diff(p, axis=0).T)); giro = abs(math.degrees(math.atan2(p[1][0] - p[0][0], abs(p[1][1] - p[0][1]))))
    k = np.abs(g[2:] - g[:-2]) / 20 if len(g) > 2 else np.zeros(1); return giro, 1 / max(float(k.max()), 1e-6)


def endereza(res, tracks, inf):
    """Salidas de andén con quiebro: una curva de enlace suave desde la vía recta hasta la vía real."""
    viejas = {k: densa(np.array(r, float).reshape(-1, 2) / 100, 2.) for k, r in res['r'].items() if len(r) >= 4}
    cerca = lambda P, Q, tol: np.array([bool((np.hypot(Q[:, 0] - p[0], Q[:, 1] - p[1]) < tol).any()) for p in P])
    for t in tracks:
        for lado in (1, -1):
            k = f"{t['level']}|{t['n']}|{'z1' if lado > 0 else 'z0'}"; r = viejas.get(k)
            if r is None: continue
            giro, radio = rumbo_radio(r, 200)
            if giro < 1.2 and radio > 120: continue
            zf = r[0][1]; h = (r[:, 1] - zf) * lado
            if np.any(np.diff(h[h < 200]) < 0): continue
            # Regla flexible: clavada recta en el andén, pegada a la vía real lejos, y entre medias lo menos doblada posible.
            mejor = None; paso = 3.; u = np.arange(0, h[-1], paso); xr = np.interp(u, h, r[:, 0]); n = min(len(u), 96)
            if n < 12: continue
            D2 = np.diff(np.eye(n + 2), 2, axis=0) / paso**2; fijo = np.full(2, t['x']); w = np.where(u[:n] > 210, 60., .02 + (u[:n] / 130)**2); w[n - 3:] = 400
            DD = D2[:, 2:].T @ D2[:, 2:]; df = D2[:, 2:].T @ (D2[:, :2] @ fijo); W = np.diag(w) + 9e4 * np.diag(np.arange(n) < 2); listo = False
            for S in (0, 40, 70, 100, 140, 180):
                if S > h[-1] - 10 or listo: break
                x0 = t['x'] + (xr - t['x']) * (suave(u / S) if S else 1)
                for dobla in np.geomspace(3e2, 1e8, 14):
                    x = x0.copy(); x[:n] = np.linalg.solve(W + dobla * DD, w * x0[:n] + 9e4 * (np.arange(n) < 2) * t['x'] - dobla * df)
                    q = np.c_[x, zf + lado * u]; dif = float(np.abs(x - xr).max())
                    if dif > 6.5: continue
                    g2, r2 = rumbo_radio(q, 250); nota = max(0, RADIO - r2) + 6 * max(0, dif - 1.5) + 12 * max(0, g2 - .8) + S * .02
                    if mejor is None or nota < mejor[0] - .5: mejor = (nota, min(float(u[n - 1]), h[-1] - 6), q)
                    if nota <= S * .02: listo = True; break
            if mejor is None or mejor[0] >= max(0, RADIO - radio) + 12 * max(0, giro - .8): continue
            _, S, q = mejor; m = (q[:, 1] - zf) * lado <= S + 4; nueva = q[m]; resto = r[h > S + 4]; fin = np.vstack([nueva, resto]) if len(resto) else nueva
            res['r'][k] = np.round(poda(fin, .03) * 100).astype(int).ravel().tolist(); inf['suaves'] += 1
            # Se quita el dibujo viejo que solo usaba esta vía y se pone el nuevo.
            otras = [o[np.abs(o[:, 1] - zf) < S + 40] for c, o in viejas.items() if c != k and c.split('|')[0] == t['level']]; otras = np.vstack([o for o in otras if len(o)]) if any(len(o) for o in otras) else np.zeros((1, 2)) + 1e6
            viejas[k] = densa(fin, 2.); vs = []; base = None; trozo = r[h < S + 2]
            for v in res['v']:
                P = np.array(v['p'], float).reshape(-1, 2) / 10; z = (P[:, 1] - zf) * lado
                if v.get('l') != t['level'] or z.min() > S or z.max() < -1: vs.append(v); continue
                D = densa(P, 2.); z = (D[:, 1] - zf) * lado; mio = (z > -1) & (z < S + 1)
                if mio.any(): i = np.where(mio)[0]; mio[i] = cerca(D[i], trozo, 1.15) & ~cerca(D[i], otras, 1.15)
                if not mio.any(): vs.append(v); continue
                base = base or v; a = 0
                while a < len(D):
                    if mio[a]: a += 1; continue
                    b = a
                    while b + 1 < len(D) and not mio[b + 1]: b += 1
                    T = D[max(0, a - 1):min(len(D), b + 2)]
                    if len(T) > 1 and np.linalg.norm(np.diff(T, axis=0), axis=1).sum() > 5: vs.append(dict(v, p=np.round(poda(T) * 10).astype(int).ravel().tolist()))
                    a = b + 1
            res['v'] = vs
            if base is None: base = min((v for v in vs if v.get('l') == t['level']), key=lambda v: np.hypot(*(np.array(v['p'], float).reshape(-1, 2) / 10 - r[0]).T).min(), default=None)
            if base is not None: res['v'].append(dict({c: w for c, w in base.items() if c not in ('o', 'm', 'y')}, p=np.round(poda(nueva, .03) * 10).astype(int).ravel().tolist(), **({'g': [t['gauge']]} if t.get('gauge') else {})))


def completa(res, tracks, inf):
    """Todo recorrido de salida tiene su vía dibujada: se tiende la que falte en los primeros metros."""
    V = {}
    for v in res['v']: V.setdefault(v.get('l'), []).append(densa(np.array(v['p'], float).reshape(-1, 2) / 10, 1.))
    for t in tracks:
        for lado in ('z1', 'z0'):
            k = f"{t['level']}|{t['n']}|{lado}"; r = res['r'].get(k)
            if not r or len(r) < 4: continue
            q = densa(np.array(r, float).reshape(-1, 2) / 100, 2.); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
            if s[-1] < 25: continue
            q = q[s < 320]; Q = np.vstack(V.get(t['level'], [np.zeros((1, 2)) + 1e6])); falta = np.array([np.hypot(Q[:, 0] - p[0], Q[:, 1] - p[1]).min() > .75 for p in q])
            for o in tracks:
                if o['level'] == t['level'] and o is not t: falta &= ~((np.abs(q[:, 0] - o['x']) < 1.2) & (q[:, 1] > o['z0'] + .2) & (q[:, 1] < o['z1'] - .2))
            a = 0
            while a < len(q):
                if not falta[a]: a += 1; continue
                b = a
                while b + 1 < len(q) and falta[b + 1]: b += 1
                T = q[max(0, a - 2):min(len(q), b + 3)]
                if len(T) > 3:
                    cerca = min((v for v in res['v'] if v.get('l') == t['level']), key=lambda v: np.hypot(*(np.array(v['p'], float).reshape(-1, 2) / 10 - T[-1]).T).min(), default={})
                    w = dict(p=np.round(poda(T, .03) * 10).astype(int).ravel().tolist(), g=[t['gauge']] if t.get('gauge') else cerca.get('g', [1668]), l=t['level']); w.update({c: 1 for c in 'be' if cerca.get(c)})
                    res['v'].append(w); V.setdefault(t['level'], []).append(densa(T, 1.)); inf['tendidas'] += 1
                a = b + 1


def genera(cod, carpeta):
    P = Playa(cod, carpeta); p = P.p; res = dict(v=[], r={}, n=[], t=[], s=[], c=[]); inf = collections.Counter(); niveles = {t['level'] for t in p['tracks']}
    vecina = None
    if cod in PAREJAS:
        v = json.load(open(f'{DIST}/planos/{PAREJAS[cod]}.json')); OA, OB = p['origin'], v['origin']; RA, RB = math.radians(p['bearing']), math.radians(v['bearing'])
        DE, DN = (OB['lon'] - OA['lon']) * 111320 * math.cos(math.radians(OA['lat'])), (OB['lat'] - OA['lat']) * 111050
        def pasa(q):
            x, z = q[:, 0], q[:, 1]; e, n = -x * math.cos(RA) + z * math.sin(RA) - DE, x * math.sin(RA) + z * math.cos(RA) - DN
            return np.c_[-e * math.cos(RB) + n * math.sin(RB), e * math.sin(RB) + n * math.cos(RB)]
        vecina = dict(p=v, pasa=pasa)
    # Si una vía del plano sigue recta mucho más allá de su andén, desde ahí manda la vía real.
    for t in p['tracks']:
        A = [o for o in p['platforms'] if o['level'] == t['level'] and str(t['n']) in map(str, o.get('tracks', []))]
        if not A: continue
        a, b = min(o['z'] - o['d'] / 2 for o in A) - 12, max(o['z'] + o['d'] / 2 for o in A) + 12; n = [max(t['z0'], a) if a - t['z0'] > 22 and t.get('through') else t['z0'], min(t['z1'], b) if t['z1'] - b > 22 else t['z1']]
        # Solo si en la punta nueva y treinta metros más allá hay de verdad una vía a cielo abierto (o del mismo piso).
        V = [v for v in P.vias if v['bajo'] == (P.y[t['level']] < -2.5)]; hay = lambda z: any(abs(x - t['x']) < 7 for x, *_ in P.cortes(z, V))
        if n[0] != t['z0'] and not (hay(n[0]) and hay(n[0] - 30)): n[0] = t['z0']
        if n[1] != t['z1'] and not (hay(n[1]) and hay(n[1] + 30)): n[1] = t['z1']
        if n != [t['z0'], t['z1']] and n[1] - n[0] > 60:
            res.setdefault('z', {})[f"{t['level']}|{t['n']}"] = [round(x, 1) for x in n]; t['z0'], t['z1'] = n; inf['recortes'] += 1
    dueno = {}; coste = {}
    for l in niveles:
        ts = [t for t in p['tracks'] if t['level'] == l]
        for bajo in (False, True):
            V = [v for v in P.vias if v['bajo'] == bajo]; D = []
            for t in ts:
                for z in np.linspace(t['z0'] + 3, t['z1'] - 3, 5): D.append(min((abs(x - t['x']) for x, *_ in P.cortes(z, V)), default=40))
            coste[l, bajo] = float(np.median(D)) + (1.5 if bajo != (P.y[l] < -2.5) else 0)
    for l, b in sorted(coste, key=coste.get):
        if l not in dueno and b not in dueno.values() and coste[l, b] < 9: dueno[l] = b
    for bajo in (False, True):
        nivel = next((l for l, b in dueno.items() if b == bajo), None)
        if bajo and nivel is None: continue
        V = [v for v in P.vias if v['bajo'] == bajo]
        if not V: continue
        P.en = collections.defaultdict(list)
        for v in V:
            for n in set(v['n']): P.en[n].append(v)
        ts = [t for t in p['tracks'] if t['level'] == nivel]; pares = []
        campo = []
        for lado in (1, -1):
            zf = lambda t: t['z1'] if lado > 0 else t['z0']
            for z in sorted({zf(t) for t in ts}):
                T = [t for t in ts if zf(t) == z]; K = P.cortes(z, V)
                if not K: continue
                M = np.array([[abs(k[0] - t['x']) + (2.5 if V[k[1]]['g'] and t.get('gauge') and t['gauge'] not in V[k[1]]['g'] else 0) + (6 if V[k[1]]['obra'] != bool(t.get('projected')) else 0) for k in K] for t in T])
                for a, b in zip(*linear_sum_assignment(M)):
                    if M[a, b] < 11: pares.append((T[a], lado, K[b]))
        # La red se deforma como una varilla elástica: se clava a las vías con andén y vuelve a su sitio al alejarse.
        PT, ID, nodo_id = [], [], {}; aristas = []; brazos = collections.defaultdict(list)
        for v in V:
            fina = curva(v['q']); marca = [int(np.linalg.norm(fina - q, axis=1).argmin()) for q in v['q']]; idx = []
            for n_, m in zip(v['n'], marca):
                if n_ not in nodo_id: nodo_id[n_] = len(PT); PT.append(fina[m])
            de = {m: nodo_id[n_] for n_, m in zip(v['n'], marca)}
            for m in range(len(fina)):
                if m in de: idx.append(de[m])
                else: idx.append(len(PT)); PT.append(fina[m])
            v['fina'], v['i'] = fina, idx
            for h, j in zip(idx[:-1], idx[1:]):
                if h != j: aristas.append((h, j)); brazos[h].append(j); brazos[j].append(h)
        PT = np.array(PT); N = len(PT); largo = np.ones(N) * 6
        meta = {}                                                              # punto → (desplazamiento, fuerza)
        for n_, (x, z) in enumerate(PT):
            c = [(abs(t['x'] - x), t['x'] - x) for t in ts if t['z0'] - .5 <= z <= t['z1'] + .5]
            if c:
                m, d = min(c)
                if m < 2.6: meta[n_] = (d, 3. * (1 - m / 2.7))
        for t, lado, (x, i, k, u) in pares:
            zf = t['z1'] if lado > 0 else t['z0']; v = V[i]; cerca = min(v['i'], key=lambda n_: (PT[n_][0] - x) ** 2 + (PT[n_][1] - zf) ** 2)
            if np.hypot(PT[cerca][0] - x, PT[cerca][1] - zf) < 9 and abs(meta.get(cerca, (t['x'] - x,))[0] - (t['x'] - x)) < 1.2: meta[cerca] = (t['x'] - x, 5.)
        # Los primeros metros fuera del andén siguen rectos: así la vía no hace un quiebro justo en el empalme.
        for t, lado, (x, i, k, u) in pares:
            if abs(t['x'] - x) > 3: continue
            zf = t['z1'] if lado > 0 else t['z0']; q = sigue(P, V, i, k, u, lado, 60)
            if len(q) < 2: continue
            q = densa(q, 1.5); h = (q[:, 1] - zf) * lado; q = q[(h > -1) & (h < 15)]
            if not len(q): continue
            c = PT[:, None] - q[None]; m = np.hypot(c[..., 0], c[..., 1]).min(1)
            for n_ in np.where(m < .9)[0]:
                d = t['x'] - PT[n_][0]; h = (PT[n_][1] - zf) * lado
                if abs(d) < 3.2 and (n_ not in meta or meta[n_][1] < 2.5): meta[n_] = (d, 2.4 * (1 - max(h, 0) / 22))
        F, Cc, W, B = [], [], [], []; fila = 0
        def pon(ind, val, igual=0.):
            nonlocal fila
            for j, w in zip(ind, val): F.append(fila); Cc.append(j); W.append(w)
            B.append(igual); fila += 1
        for n_ in range(N): pon([n_], [.05])
        for h, j in aristas: L = max(1., float(np.linalg.norm(PT[h] - PT[j]))); pon([h, j], [1.2 / L ** .5, -1.2 / L ** .5])
        for n_, v2 in brazos.items():
            for h in range(len(v2)):
                for j in range(h + 1, len(v2)):
                    e1, e2 = PT[v2[h]] - PT[n_], PT[v2[j]] - PT[n_]; l1, l2 = np.linalg.norm(e1), np.linalg.norm(e2)
                    if l1 > .3 and l2 > .3 and e1 @ e2 / l1 / l2 < -.9:
                        w = 40. / (6 + (l1 + l2) / 2); pon([v2[h], n_, v2[j]], [w * 2 * l2 / (l1 + l2), -2 * w, w * 2 * l1 / (l1 + l2)])
        for n_, (d, w) in meta.items(): pon([n_], [8 * w], 8 * w * d)
        A = coo_matrix((W, (F, Cc)), shape=(fila, N)).tocsr(); D = spsolve((A.T @ A).tocsc(), A.T @ np.array(B))
        PT[:, 0] += D
        for v in V: v['m'] = PT[v['i']]
        def corrige_nodo(n_): return PT[nodo_id[n_]][None]
        V2 = [dict(v, q=np.array([PT[nodo_id[n_]] for n_ in v['n']])) for v in V]; V3 = [dict(v, q=v['m'], n=v['i']) for v in V]
        P.en = collections.defaultdict(list)
        for v in V3:
            for n_ in set(v['n']): P.en[n_].append(v)
        for t, lado, (x, i, k, u) in pares:
            zf = t['z1'] if lado > 0 else t['z0']; K = [c for c in P.cortes(zf, V3) if abs(c[0] - t['x']) < 9]
            if not K: continue
            x, i, k, u = min(K, key=lambda c: abs(c[0] - t['x'])); campo.append([t, lado, zf, t['x'] - x, sigue(P, V3, i, k, u, lado), None])
        estorba = []
        if nivel is not None:
            y = P.y[nivel]
            for o in p['platforms']:
                if o['level'] == nivel: estorba.append(o)
            for o in p['halls'] + p.get('rooms', []):
                if 'x' in o and 'd' in o and abs(P.y.get(o['level'], 99) - y) < 1.5 and not o.get('open'): estorba.append(o)
        def libre(q):
            ok = np.hypot(q[:, 0], q[:, 1]) < LEJOS
            if vecina is not None:
                w = vecina['pasa'](q)
                for t in vecina['p']['tracks']: ok &= ~((np.abs(w[:, 0] - t['x']) < 2.3) & (w[:, 1] > t['z0'] + .2) & (w[:, 1] < t['z1'] - .2))
            for t in ts: ok &= ~((np.abs(q[:, 0] - t['x']) < 1.6) & (q[:, 1] > t['z0'] + .2) & (q[:, 1] < t['z1'] - .2))
            for t in ts:                                                     # entre andenes, nada que no llegue a una cabecera
                ok &= ~((np.abs(q[:, 0] - t['x']) < 4.6) & (q[:, 1] > t['z0'] + 42) & (q[:, 1] < t['z1'] - 42))
            for o in estorba:
                a = math.radians(o.get('angle', 0)); x, z = q[:, 0] - o['x'], q[:, 1] - o['z']; u, w = x * math.cos(a) - z * math.sin(a), x * math.sin(a) + z * math.cos(a)
                ok &= ~((np.abs(u) < o['w'] / 2 + .9) & (np.abs(w) < o['d'] / 2 + .5))
            if bajo: ok &= (q[:, 1] < max((t['z1'] for t in ts), default=0) + 260) & (q[:, 1] > min((t['z0'] for t in ts), default=0) - 260)
            return ok
        for v in V:
            q = v['m']; ok = libre(q); k = 0
            while k < len(q):
                if not ok[k]: k += 1; continue
                j = k
                while j + 1 < len(q) and ok[j + 1]: j += 1
                # El trozo empalma con lo que se ha quitado: se alarga un paso hasta tocarlo.
                a, b = max(0, k - 1) if k and ok[k - 1] is not True else k, min(len(q) - 1, j + 1); t = q[a:b + 1]
                for e, r in ((0, 1), (-1, -2)):
                    for c in ts:
                        if len(t) > 1 and abs(t[e][0] - c['x']) < 1.6 and c['z0'] < t[e][1] < c['z1']:
                            z = c['z1'] if abs(t[e][1] - c['z1']) < abs(t[e][1] - c['z0']) else c['z0']; t = t.copy(); t[e] = (c['x'], z)
                L = float(np.linalg.norm(np.diff(t, axis=0), axis=1).sum()) if len(t) > 1 else 0
                if L > 4:
                    w = dict(p=np.round(poda(t) * 10).astype(int).ravel().tolist(), g=list(v['g'] or (1668,)))
                    if nivel: w['l'] = nivel
                    for c, n in (('b', bajo), ('o', v['obra']), ('m', v['muerta']), ('e', v['e']), ('u', v['puente']), ('y', v['s'] in ('yard', 'siding', 'spur'))):
                        if n: w[c] = 1
                    res['v'].append(w); inf['km'] += L / 1000
                k = j + 1
        for t, lado, zf, dx, fuera, dentro in campo:
            # Lo que el ajuste no alcanza a juntar se resuelve con una curva de enlace propia.
            q = fuera.copy()
            if abs(dx) > .12:
                h = (q[:, 1] - zf) * lado; q = densa(q, 4.); h = (q[:, 1] - zf) * lado; S = 40 + 9 * abs(dx); q[:, 0] += dx * (1 - suave(h / S))
                if abs(dx) > .5: m = int((h < S).sum()) + 1; res['v'].append(dict(p=np.round(poda(q[:m]) * 10).astype(int).ravel().tolist(), g=[t.get('gauge') or 1668], l=nivel, e=1, **({'b': 1} if bajo else {}))); inf['enlaces'] += 1
            q[0] = (t['x'], zf); res['r'][f"{t['level']}|{t['n']}|{'z1' if lado > 0 else 'z0'}"] = np.round(poda(q, .04) * 100).astype(int).ravel().tolist(); inf['rutas'] += 1
        # Una vía del plano sin pareja real se une a la vecina con una curva corta, como en un escape.
        for t in ts:
            for lado in (1, -1):
                k = f"{t['level']}|{t['n']}|{'z1' if lado > 0 else 'z0'}"; zf = t['z1'] if lado > 0 else t['z0']
                if k in res['r'] or not t.get('through') and not abs(zf) > 0: continue
                cand = [(abs(c[0]['x'] - t['x']), c) for c in campo if c[1] == lado and abs(c[2] - zf) < 60 and abs(c[0]['x'] - t['x']) < 16]
                if not cand or not t.get('through'): inf['sueltas' if t.get('through') else 'topes'] += 1; continue
                c = min(cand, key=lambda o: o[0])[1]; r = np.array(res['r'][f"{c[0]['level']}|{c[0]['n']}|{'z1' if lado > 0 else 'z0'}"]).reshape(-1, 2) / 100; r = densa(r, 5); s = (r[:, 1] - zf) * lado
                m = np.where(s > 45 + 7 * abs(c[0]['x'] - t['x']))[0]
                if not len(m): inf['sueltas'] += 1; continue
                m = m[0]; S = s[m]; q = [(t['x'] + (float(np.interp(h, s, r[:, 0])) - t['x']) * float(suave(h / S)), zf + lado * h) for h in np.linspace(0, S, 16)]
                q = np.vstack([q, r[m + 1:]]); res['r'][k] = np.round(poda(q, .04) * 100).astype(int).ravel().tolist(); res['v'].append(dict(p=np.round(np.array(q[:16]) * 10).astype(int).ravel().tolist(), g=[t.get('gauge') or 1668], l=nivel, e=1, **({'b': 1} if bajo else {}))); inf['escapes'] += 1
        P.en = collections.defaultdict(list)
        for v in V2:
            for n_ in set(v['n']): P.en[n_].append(v)
        for n, vs in P.en.items():
            k = P.nodos.get(n); brazos = sum(2 if 0 < v['n'].index(n) < len(v['n']) - 1 else 1 for v in vs); v = vs[0]; j = v['n'].index(n); q = v['q']; d = q[min(j + 1, len(q) - 1)] - q[max(0, j - 1)]; u = q[j:j + 1]
            if not libre(u)[0]: continue
            x, z = (round(float(c), 1) for c in u[0]); yaw = round(math.atan2(d[0], d[1]), 3)
            extra = [nivel] if bajo else []
            if brazos >= 3: res['n'].append([x, z, yaw] + extra)
            elif brazos == 1 and (k and k[0] == 'buffer_stop'):
                if j: yaw = round(math.atan2(q[j][0] - q[j - 1][0], q[j][1] - q[j - 1][1]), 3)
                else: yaw = round(math.atan2(q[0][0] - q[1][0], q[0][1] - q[1][1]), 3)
                res['t'].append([x, z, yaw] + extra)
            elif k and k[0] == 'signal': res['s'].append([x, z, yaw] + extra)
        endereza(res, ts, inf); completa(res, ts, inf)
        # Catenaria: pórticos cada 55 m sobre los grupos de vías electrificadas paralelas.
        if not bajo:
            E = [(np.array(w['p']).reshape(-1, 2) / 10) for w in res['v'] if w.get('e') and not w.get('b') and not w.get('o')]
            z0, z1 = min((t['z0'] for t in ts), default=0), max((t['z1'] for t in ts), default=0)
            for lado, z in [(1, z1 + 26 + 55 * k) for k in range(16)] + [(-1, z0 - 26 - 55 * k) for k in range(16)]:
                if abs(z) > 860: continue
                X = []
                for q in E:
                    a, b = q[:-1, 1], q[1:, 1]
                    for k in np.where((a - z) * (b - z) <= 0)[0]:
                        dz = b[k] - a[k]
                        if abs(dz) < .5 or abs(q[k + 1, 0] - q[k, 0]) / abs(dz) > .55: continue
                        X.append(float(q[k, 0] + (z - a[k]) / dz * (q[k + 1, 0] - q[k, 0])))
                X.sort(); G = []
                for x in X:
                    if G and x - G[-1][-1] < 8.5 and x - G[-1][0] < 38: G[-1].append(x)
                    else: G.append([x])
                for g in G: res['c'].append([round(g[0] - 2.9, 1), round(g[-1] + 2.9, 1), round(z, 1)])
    return {k: v for k, v in res.items() if v}, inf


if __name__ == '__main__' and '--mide' in sys.argv:
    from glob import glob
    car = sys.argv[1]; S = []
    for f in sorted(glob(f'{car}/*.json')):
        c = os.path.basename(f)[:-5]; P = Playa(c, car); R = []
        for t in P.p['tracks']:
            baja = P.y[t['level']] < -2.5; D = []
            for z in np.linspace(t['z0'] + 3, t['z1'] - 3, 9):
                k = P.cortes(z, P.vias); D.append(min((abs(x - t['x']) for x, *_ in k), default=99))
            R.append(D)
        R = np.array(R) if R else np.zeros((0, 9)); S.append((c, P.p['name'], len(R), len(P.vias), float(np.median(R)) if len(R) else -1, float(np.percentile(R, 90)) if len(R) else -1, float(np.median(R[:, 0])) if len(R) else -1, float(np.median(R[:, -1])) if len(R) else -1))
    S.sort(key=lambda r: -r[5]); print(len(S), 'mediana', np.median([r[4] for r in S]), 'p90', np.median([r[5] for r in S]))
    for r in S[:45]: print(r[0], r[1][:24], *(round(x, 1) for x in r[2:]))


elif __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    car = sys.argv[1]; cods = sys.argv[2:] or sorted(f[:-5] for f in os.listdir(car) if f.endswith('.json')); os.makedirs(f'{DIST}/playas', exist_ok=True)
    with ProcessPoolExecutor(3) as ex:
        for c, f in [(c, ex.submit(genera, c, car)) for c in cods]:
            r, inf = f.result(); t = json.dumps(r, separators=(',', ':')); open(f'{DIST}/playas/{c}.json', 'w').write(t)
            print(c, f"{len(t) / 1024:.0f} KB", dict((k, round(v, 1)) for k, v in inf.items()), {k: len(v) for k, v in r.items()}, flush=True)
