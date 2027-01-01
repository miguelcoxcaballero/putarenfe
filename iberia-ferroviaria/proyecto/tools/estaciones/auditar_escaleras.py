"""Comprueba el sentido y los desembarcos de escaleras, mecánicas y ascensores de todos los planos.

  python3 auditar_escaleras.py [código…]
El extremo −d/2 pisa la planta de la pieza y el +d/2 la de destino, igual que los dibuja interiors.js.
"""
import json, glob, math, os, sys, collections
AQUI = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(AQUI, '..', '..', 'dist', 'estaciones', 'planos')


def dentro(o, x, z, m=0.):
    a = math.radians(o.get('angle') or 0); dx, dz = x - o['x'], z - o['z']
    return abs(dx * math.cos(a) - dz * math.sin(a)) <= o['w'] / 2 + m and abs(dx * math.sin(a) + dz * math.cos(a)) <= o['d'] / 2 + m


def suelos(d, l): return [o for c in ('platforms', 'halls', 'rooms') for o in d.get(c, []) if o.get('level') == l and all(k in o for k in 'xzwd')]


def frente(d, l, x, z, dx, dz, ancho=1.):
    """Metros de suelo libre delante de un desembarco (hasta 4), con el ancho de la pieza."""
    S = suelos(d, l); n = 0
    for k in range(1, 9):
        p = [(x + dx * k * .5 + s * dz * ancho * .35, z + dz * k * .5 - s * dx * ancho * .35) for s in (-1, 0, 1)]
        if not all(any(dentro(o, *q, .15) for o in S) for q in p): break
        n = k * .5
    return n


if __name__ == '__main__':
    C = collections.Counter(); filas = []
    for f in sorted(glob.glob(D + '/*.json')):
        d = json.load(open(f))
        if not isinstance(d, dict) or 'levels' not in d or sys.argv[1:] and d['id'] not in sys.argv[1:]: continue
        Y = {l['id']: l['y'] for l in d['levels']}
        for q in d.get('features', []):
            if q['kind'] not in ('stairs', 'escalator', 'lift') or q.get('to') not in Y: continue
            a = math.radians(q.get('angle') or 0); s, c = math.sin(a), math.cos(a); w, l = q.get('w', 2.2), q.get('d', 2.2)
            C[q['kind']] += 1
            if q['kind'] == 'lift':
                # puerta a −z (giro π) en las dos plantas, o a +z si liftExit
                lados = {k: min(frente(d, lv, q['x'] + k * s * l / 2, q['z'] + k * c * l / 2, k * s, k * c) for lv in (q['level'], q['to'])) for k in (-1, 1)}
                lat = {k: min(frente(d, lv, q['x'] + k * c * w / 2, q['z'] - k * s * w / 2, k * c, -k * s) for lv in (q['level'], q['to'])) for k in (-1, 1)}
                usa = lados[1 if q.get('liftExit') == 1 else -1]; mejor = max(*lados.values(), *lat.values())
                if usa < 1.5 and mejor > usa: C['ascensor mal'] += 1; filas.append((d['id'], d['name'][:20], 'lift', q['level'], q['to'], q['x'], q['z'], q.get('angle'), f'usa {usa} z{lados} x{lat}'))
                continue
            ida = (frente(d, q['level'], q['x'] - s * l / 2, q['z'] - c * l / 2, -s, -c, w), frente(d, q['to'], q['x'] + s * l / 2, q['z'] + c * l / 2, s, c, w))
            vta = (frente(d, q['level'], q['x'] + s * l / 2, q['z'] + c * l / 2, s, c, w), frente(d, q['to'], q['x'] - s * l / 2, q['z'] - c * l / 2, -s, -c, w))
            if min(ida) < 1.5: C['mal' if min(vta) <= min(ida) else 'al revés'] += 1; filas.append((d['id'], d['name'][:20], q['kind'], q['level'], q['to'], q['x'], q['z'], q.get('angle'), f'{w}x{l} ida {ida} vuelta {vta}'))
    print(dict(C)); print(*(' '.join(map(str, r)) for r in filas), sep='\n')
