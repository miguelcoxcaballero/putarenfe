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
