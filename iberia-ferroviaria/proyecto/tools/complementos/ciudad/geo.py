"""Lectura de las fuentes ya descargadas: todo sale en metros este/norte respecto a la parada."""
import gzip, json, math, re, subprocess
from functools import lru_cache
from pathlib import Path

import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.ops import linemerge, polygonize

from fuentes import CACHE, FORAL, STATIONS, a_utm, huso, ruta_catastro, ruta_foral, ruta_osm

REPO = Path(__file__).resolve().parents[5]
PLANOS = 'iberia-ferroviaria/proyecto/dist/estaciones/planos/'

class Marco:
    """Mismo sistema que tools/planos/geometry.py: ref es la parada; origen y rumbo, los del plano."""
    def __init__(self, code):
        self.code = code; self.s = s = STATIONS[code]
        self.kx, self.kz = 111320 * math.cos(math.radians(s['lat'])), 111050
        self.plano = plano(code)
        self.origen = self.rumbo = None
        if self.plano:
            self.origen, self.rumbo = self.plano['origin'], self.plano['bearing']
    def en(self, lon, lat): return (lon - self.s['lon']) * self.kx, (lat - self.s['lat']) * self.kz
    def lonlat(self, e, n): return self.s['lon'] + e / self.kx, self.s['lat'] + n / self.kz
    @property
    def centro(self): return self.en(self.origen['lon'], self.origen['lat']) if self.origen else (0, 0)
    def desde_local(self, x, z):
        """Marco de la estación (+z según el rumbo, +x a la izquierda) a este/norte."""
        b = math.radians(self.rumbo); c, s = math.cos(b), math.sin(b); e, n = self.centro
        return e - x * c + z * s, n + x * s + z * c

@lru_cache(None)
def _lista_planos():
    r = subprocess.run(['git', '-C', str(REPO), 'ls-tree', '-r', '--name-only', 'origin/main', PLANOS], capture_output=True, text=True)
    return {Path(l).stem for l in r.stdout.split()}

def plano(code):
    if code not in _lista_planos(): return None
    r = subprocess.run(['git', '-C', str(REPO), 'show', 'origin/main:' + PLANOS + code + '.json'], capture_output=True)
    try: p = json.loads(r.stdout)
    except ValueError: return None
    return p if p.get('origin') and p.get('bearing') is not None else None

def huella_plano(m):
    """Lo que ocupa la estación publicada: vestíbulos, cubiertas, andenes y vías."""
    L = []
    for k in ('halls', 'roofs', 'platforms'):
        for r in m.plano.get(k, []):
            p = box(r['x'] - r['w'] / 2, r['z'] - r['d'] / 2, r['x'] + r['w'] / 2, r['z'] + r['d'] / 2)
            if r.get('angle'): p = affinity.rotate(p, -r['angle'])
            L.append(p)
    for t in m.plano.get('tracks', []): L.append(box(t['x'] - 2.2, t['z0'], t['x'] + 2.2, t['z1']))
    if not L: return Polygon()
    u = shapely.union_all(L).buffer(2.5, join_style='mitre')
    return shapely.transform(u, lambda a: np.array([m.desde_local(x, z) for x, z in a]))

# ---------------------------------------------------------------- Catastro
def _ajuste(m, z):
    """UTM → este/norte. En 2 km basta un ajuste cuadrático: error por debajo del milímetro."""
    g = [(a, b) for a in range(-1200, 1201, 400) for b in range(-1200, 1201, 400)]
    U = np.array([a_utm(*m.lonlat(a, b), z) for a, b in g]); c = U[len(g) // 2]
    def base(v):
        x, y = (v[:, 0] - c[0]) / 1000, (v[:, 1] - c[1]) / 1000
        return np.stack([np.ones_like(x), x, y, x * x, x * y, y * y], 1)
    K = np.linalg.lstsq(base(U), np.array(g, float), rcond=None)[0]
    return lambda v: base(np.asarray(v, float).reshape(-1, 2)) @ K

def _limpio(p):
    if not p.is_valid: p = shapely.make_valid(p)
    return [q for q in shapely.get_parts(p) if q.geom_type == 'Polygon' and q.area > .3] if p.geom_type != 'Polygon' else [p]

def catastro(m):
    """[(polígono, plantas, parcela)] de los volúmenes sobre rasante."""
    z = huso(m.s['lon']); f = _ajuste(m, z); L, vistos, teselas = [], set(), 0
    for i in (0, 1):
        for j in (0, 1):
            r = ruta_catastro(m.code, 'BuildingPart', i, j)
            if not r.exists(): continue
            teselas += 1
            t = gzip.open(r).read().decode('latin-1')
            for parte in t.split('<bu-ext2d:BuildingPart ')[1:]:
                k = parte[8:parte.index('"', 9)]
                if k in vistos: continue
                vistos.add(k)
                n = re.search(r'numberOfFloorsAboveGround>(\d+)<', parte); n = int(n[1]) if n else 0
                if n < 1: continue
                for pat in parte.split('<gml:PolygonPatch>')[1:]:
                    a = [f([float(v) for v in r.split()]) for r in re.findall(r'<gml:posList[^>]*>([^<]*)<', pat)]
                    a = [v for v in a if len(v) > 3]
                    if a: L += [(q, n, k.split('.')[-1].split('_')[0]) for q in _limpio(Polygon(a[0], a[1:]))]
    return L, teselas / 4

def usos(m):
    """Uso principal por parcela, si se ha bajado BU.Building."""
    U = {}
    for i in (0, 1):
        for j in (0, 1):
            r = ruta_catastro(m.code, 'Building', i, j)
            if not r.exists(): continue
            t = gzip.open(r).read().decode('latin-1')
            for e in t.split('<bu-ext2d:Building ')[1:]:
                u = re.search(r'currentUse>([\w.]+)<', e)
                if u: U[e[8:e.index('"', 9)].split('.')[-1]] = u[1]
    return U

ROMANOS = re.compile(r'\b([IVXLC]+)\b')
def romano(t):
    v = 0; d = dict(I=1, V=5, X=10, L=50, C=100)
    for i, c in enumerate(t): v += -d[c] if i + 1 < len(t) and d[t[i + 1]] > d[c] else d[c]
    return v

def foral(m):
    """[(polígono, plantas, metros, uso, nombre)] de los catastros forales."""
    r = ruta_foral(m.code)
    if not r.exists(): return []
    L = []; proy = lambda a: [m.en(*v) for v in a]
    for o in json.load(gzip.open(r)):
        if 'r' in o:      # ArcGIS: exterior horario, patio antihorario
            ext, hue = [], []
            for a in o['r']:
                q = Polygon(proy(a))
                (ext if not q.exterior.is_ccw else hue).append(q)
            ps = []
            for q in ext: ps.append(Polygon(q.exterior.coords, [h.exterior.coords for h in hue if q.contains(h.representative_point())]))
        else: ps = [Polygon(proy(o['a'][0]), [proy(h) for h in o['a'][1:] if len(h) > 3])] if len(o['a'][0]) > 3 else []
        n, h = o.get('p'), o.get('h')
        if 'e' in o:       # Navarra: «III+D», «S+URB», «I»…
            x = ROMANOS.search(o['e'] or ''); n = romano(x[1]) if x else 0
            if not n and not (h and h > 0): continue
        n = int(n or 0); h = float(h or 0)
        if n and abs(h - 3 * n) < .1: h = 0        # Álava: 3 m por planta, sin medir; se aplica la regla común
        for p in ps: L += [(q, n, h, o.get('u'), o.get('n')) for q in _limpio(p)]
    return L

# ---------------------------------------------------------------- OpenStreetMap
class Osm:
    def __init__(self, m):
        self.m = m; d = json.load(gzip.open(ruta_osm(m.code)))
        self.fecha = d['osm3s']['timestamp_osm_base'][:10]
        self.nodos, self.lineas, self.areas = [], [], []      # (id, tags, geometría)
        for e in d['elements']:
            t = e.get('tags') or {}
            if e['type'] == 'node': self.nodos.append((e['id'], t, Point(m.en(e['lon'], e['lat']))))
            elif e['type'] == 'way':
                a = [m.en(q['lon'], q['lat']) for q in e.get('geometry', []) if q]
                if len(a) < 2: continue
                cerrada = len(a) > 3 and a[0] == a[-1]
                if cerrada:
                    for p in _limpio(Polygon(a)): self.areas.append(('w%d' % e['id'], t, p))
                if not cerrada or 'highway' in t or 'railway' in t or 'barrier' in t or t.get('natural') in ('coastline', 'tree_row'):
                    self.lineas.append((e['id'], t, LineString(a)))
            else:
                p = self.multipoligono(e)
                if p is not None and not p.is_empty: self.areas.append(('r%d' % e['id'], t, p))
    def multipoligono(self, e):
        fuera, dentro = [], []
        for q in e.get('members', []):
            if q.get('type') != 'way' or not q.get('geometry'): continue
            a = [self.m.en(v['lon'], v['lat']) for v in q['geometry'] if v]
            if len(a) > 1: (dentro if q.get('role') == 'inner' else fuera).append(LineString(a))
        def anillos(L):
            if not L: return []
            return [p for p in polygonize(shapely.union_all(L)) if p.area > 1]
        ext = anillos(fuera)
        if not ext: return None
        u = shapely.union_all(ext); h = anillos(dentro)
        if h: u = u.difference(shapely.union_all(h))
        ps = [q for q in shapely.get_parts(u) if q.geom_type == 'Polygon']
        return MultiPolygon(ps) if len(ps) > 1 else (ps[0] if ps else None)

def numero(v):
    if v is None: return None
    r = re.search(r'\d+(?:[.,]\d+)?', str(v))
    if not r: return None
    x = float(r[0].replace(',', '.'))
    return x * .3048 if re.search(r"ft|'", str(v)) else x
