"""Los nombres de marca que llevan los modelos, leídos de dist/estaciones/parodia.js."""
import json, os, re
_js = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'dist', 'estaciones', 'parodia.js'), encoding='utf-8').read()
PARODIAS = json.loads(re.search(r'PARODIAS=(\{.*?\n\});', _js, re.S).group(1))
_tabla = {k.lower(): v for k, v in PARODIAS.items()}
_busca = re.compile(r'(?<!\w)(' + '|'.join(map(re.escape, sorted(PARODIAS, key=len, reverse=True))) + r')(?!\w)', re.I)


def parodia(t):
    def uno(m):
        m = m.group(); b = _tabla[m.lower()]
        if m.lower() in ('iryo', 'ouigo', 'renfe'): return b
        return b.upper() if m.isupper() and len(m) > 1 else b.lower() if m.islower() else b
    return _busca.sub(uno, t)


def rotulo(t, alto, ancho=None, y=0.):
    """Texto, altura y base: si la marca nueva es más larga y el hueco es fijo, encoge sin deformarse."""
    n = parodia(t)
    if n == t or not ancho: return n, alto, y
    k = min(1., (len(t) + .3 * sum(map(t.count, 'mwMW')) - .5 * sum(map(t.count, 'ilfj'))) / (len(n) + .3 * sum(map(n.count, 'mwMW')) - .5 * sum(map(n.count, 'ilfj'))))
    return n, alto * k, y + alto * (1 - k) / 2


def emblema():
    """Símbolo de Admin en una caja de lado 1, con y hacia arriba: una lista de contornos sin huecos.

    Triángulo redondeado con una vía en perspectiva y sus traviesas, que juntas dibujan una A.
    """
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    from shapely import affinity
    t = Polygon([(.50, 1.0), (-.02, .03), (1.04, .03)]).buffer(-.115).buffer(.115, 12)
    pico, izq, der = (.50, .86), (.17, -.1), (.69, -.1)
    def raya(a, b, g0, g1):
        return Polygon([(a[0] - g0, a[1]), (a[0] + g0, a[1]), (b[0] + g1, b[1]), (b[0] - g1, b[1])])
    corta = [raya(pico, izq, .006, .047), raya(pico, der, .006, .047)]
    for y, g in ((.47, .019), (.24, .031)):
        k = (pico[1] - y) / (pico[1] + .1); a = pico[0] + (izq[0] - pico[0]) * k; b = pico[0] + (der[0] - pico[0]) * k
        corta.append(Polygon([(a, y - g), (b, y - g), (b, y + g), (a, y + g)]))
    s = affinity.rotate(t.difference(unary_union(corta)), 13, origin=(.5, .4)); t = affinity.rotate(t, 13, origin=(.5, .4)); x0, y0, x1, y1 = t.bounds
    s = affinity.affine_transform(s, [1 / (x1 - x0), 0, 0, 1 / (y1 - y0), -x0 / (x1 - x0), -y0 / (y1 - y0)])
    return [list(map(tuple, p.exterior.coords))[:-1] for p in s.geoms if p.area > 1e-4]


if __name__ == '__main__':              # trazado para dist/complementos/pantallas/adif.js
    print(''.join('M' + 'L'.join(f'{13 + 135 * x:.1f},{150 - 135 * y:.1f}' for x, y in p) + 'Z' for p in emblema()))
