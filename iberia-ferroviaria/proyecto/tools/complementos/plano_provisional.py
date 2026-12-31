#!/usr/bin/env python3
"""Plano provisional de una estación desde OpenStreetMap, con el esquema de estaciones/planos.

    python3 plano_provisional.py 14223 --estilo santander
    python3 plano_provisional.py --lat 43.4588 --lon -3.8106 --nombre Santander --id mi-prueba

Sirve para empezar a modelar un edificio que ChatGPT aún no ha publicado. Deja el resultado en
/home/user/cache/planos/<id>.json, donde lo busca banco.mjs, y la respuesta de Overpass en
/home/user/cache/osm. Es una estimación: vías, andenes y huella salen del mapa; alturas y
accesos, no. En cuanto exista el plano bueno, el banco lo prefiere.
"""
import argparse
import json
import math
import time
import urllib.parse
import urllib.request
from pathlib import Path

from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

SERVIDOR = 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
CACHE = Path('/home/user/cache/osm')
SALIDA = Path('/home/user/cache/planos')
VIAS = ('rail', 'narrow_gauge')


def q(n, d=2):
    k = round(n, d)
    return int(k) if k == int(k) else k


def pide(clave, lat, lon, radio):
    fichero = CACHE / f'prov-{clave}-{radio}.json'
    if fichero.exists():
        return json.loads(fichero.read_text())
    zona = f'(around:{radio},{lat},{lon})'
    consulta = f'''[out:json][timeout:90];(
      way["railway"~"^(rail|narrow_gauge|platform)$"]{zona};relation["railway"="platform"]{zona};
      way["public_transport"="platform"]["train"!="no"]{zona};
      way["building"]{zona};relation["building"]["type"="multipolygon"]{zona};
      way["highway"]["area"!="yes"]{zona};way["leisure"~"park|garden"]{zona};way["landuse"~"grass|forest"]{zona};way["natural"="water"]{zona};
    );out geom tags;'''
    for intento in range(4):
        time.sleep(2 + 8 * intento)          # el servidor es de todos
        try:
            peticion = urllib.request.Request(SERVIDOR, urllib.parse.urlencode({'data': consulta}).encode(),
                                              {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64)'})
            datos = json.loads(urllib.request.urlopen(peticion, timeout=150).read())
            CACHE.mkdir(parents=True, exist_ok=True)
            fichero.write_text(json.dumps(datos))
            return datos
        except Exception as error:           # noqa: BLE001  se reintenta y al final se avisa
            print('Overpass:', error, flush=True)
    raise SystemExit('Overpass no responde. Prueba más tarde.')


def anillos(e):
    if e['type'] == 'way':
        return [[(p['lon'], p['lat']) for p in e['geometry']]]
    return [[(p['lon'], p['lat']) for p in m['geometry']] for m in e.get('members', []) if m.get('role') == 'outer' and m.get('geometry')]


def poligono(puntos):
    if len(puntos) < 4:
        return None
    p = Polygon(puntos)
    p = p if p.is_valid else p.buffer(0)
    return None if p.is_empty else max(getattr(p, 'geoms', [p]), key=lambda g: g.area)


def genera(ident, nombre, ciudad, lat, lon, estilo, radio, rumbo=None):
    datos = pide(ident, lat, lon, radio)
    dx, dz = 111320 * math.cos(math.radians(lat)), 111050
    llano = lambda pts: [((x - lon) * dx, (y - lat) * dz) for x, y in pts]
    elementos = [(e.get('tags', {}), llano(a)) for e in datos['elements'] for a in anillos(e)]

    # Rumbo: dirección dominante de los andenes o, si no los hay dibujados, de las vías cercanas.
    es_anden = lambda t: t.get('railway') == 'platform' or t.get('public_transport') == 'platform' and t.get('train') == 'yes'
    s = c = 0
    con_andenes = any(es_anden(t) and Point(0, 0).distance(LineString(p)) < 220 for t, p in elementos if len(p) > 1)
    for t, p in elementos:
        if not es_anden(t) if con_andenes else t.get('railway') not in VIAS:
            continue
        for a, b in zip(p, p[1:]):
            d = Point(0, 0).distance(LineString([a, b])) if a != b else 1e9
            if d < 220:
                g, l = 2 * math.atan2(b[0] - a[0], b[1] - a[1]), math.hypot(b[0] - a[0], b[1] - a[1])
                s += l * math.sin(g); c += l * math.cos(g)
    if rumbo is None:
        if not (s or c):
            raise SystemExit('No hay vías junto al punto indicado.')
        rumbo = math.degrees(math.atan2(s, c) / 2) % 180
        # En una terminal el edificio queda en -z: se mira hacia dónde se van las vías.
        lejos = [((b[0] + a[0]) * math.sin(math.radians(rumbo)) + (b[1] + a[1]) * math.cos(math.radians(rumbo))) * math.dist(a, b)
                 for t, p in elementos if t.get('railway') in VIAS for a, b in zip(p, p[1:])]
        if sum(lejos) < 0:
            rumbo += 180
    C, S = math.cos(math.radians(rumbo)), math.sin(math.radians(rumbo))
    gira = lambda pts: [(-e * C + n * S, e * S + n * C) for e, n in pts]
    elementos = [(t, gira(p)) for t, p in elementos]

    # Andenes y su extensión.
    union = []
    for t, p in elementos:
        if es_anden(t) and len(p) > 1:
            g = poligono(p) if p[0] == p[-1] else LineString(p).buffer(1.6, cap_style='flat')
            if g and g.area > 60 and g.distance(Point(0, 0)) < 220:
                x0, z0, x1, z1 = g.bounds
                if z1 - z0 > 40 and x1 - x0 < 40:   # el ancho sale del área: el andén puede ir algo girado
                    a = box(g.centroid.x - g.area / (z1 - z0) / 2, z0, g.centroid.x + g.area / (z1 - z0) / 2, z1)
                    if not any(a.intersection(o).area > .5 * a.area for o in union):
                        union.append(a)
    z0 = min((a.bounds[1] for a in union), default=-150)
    z1 = max((a.bounds[3] for a in union), default=150)

    # Vías: corte de cada una con el centro de los andenes; se unen los tramos de la misma x.
    trozos = []
    franja = box(-120, z0 - 25, 120, z1 + 25)
    for t, p in elementos:
        if t.get('railway') in VIAS and len(p) > 1:
            g = LineString(p).intersection(franja)
            for l in getattr(g, 'geoms', [g]):
                if l.geom_type == 'LineString' and l.length > 12:
                    trozos.append((t, l))
    vias = []
    for t, l in sorted(trozos, key=lambda v: -v[1].length):
        a, b = l.coords[0], l.coords[-1]
        if abs(b[1] - a[1]) < 3 * abs(b[0] - a[0]):
            continue                         # escapes y diagonales
        medio = [x for x, z in l.coords if z0 <= z <= z1] or [a[0], b[0]]
        x = sum(medio) / len(medio)
        ref = t.get('railway:track_ref') or t.get('ref') if len(t.get('railway:track_ref', '')) < 4 else None
        ig = next((v for v in vias if abs(v['x'] - x) < 2.6), None)
        lo, hi = min(a[1], b[1]), max(a[1], b[1])
        if ig:
            ig['z0'], ig['z1'], ig['n'] = min(ig['z0'], lo), max(ig['z1'], hi), ig['n'] or ref
        else:
            vias.append(dict(n=ref, x=x, z0=lo, z1=hi, ancho=t.get('gauge', '')))
    vias = sorted((v for v in vias if v['z1'] - v['z0'] > 60), key=lambda v: v['x'])
    usados = {v['n'] for v in vias if v['n']}
    libres = (str(i) for i in range(1, 99) if str(i) not in usados)
    vistos = set()
    for v in vias:
        if not v['n'] or v['n'] in vistos:
            v['n'] = next(libres)
        vistos.add(v['n'])

    # Edificio de viajeros: el etiquetado como estación o, si no, el mayor pegado a los andenes.
    casas = [(t, g) for t, p in elementos if t.get('building') and p[0] == p[-1] and (g := poligono(p)) and g.area > 120]
    zona = unary_union(union) if union else box(-15, z0, 15, z1)
    propias = [g for t, g in casas if (t['building'] in ('train_station', 'transportation') or t.get('railway') == 'station') and g.distance(zona) < 90]
    if not propias:
        propias = sorted((g for t, g in casas if g.distance(zona) < 25), key=lambda g: -g.area)[:1]
    # Si la huella incluye la marquesina de los andenes, el edificio es lo que sobra.
    fuera = zona.buffer(5, join_style='mitre')
    propias = [max(getattr(k, 'geoms', [k]), key=lambda v: v.area) if (k := g.difference(fuera)).area > .2 * g.area else g for g in propias]
    terminal = bool(vias) and sum(1 for v in vias if v['z0'] < z0 - 15 and v['z1'] > z1 + 15) < len(vias) / 2

    escena = dict(id=ident, city=ciudad, codes=[ident] if ident.isdigit() else [], name=nombre, lat=lat, lon=lon,
                  file=ident + '.json', source=f'https://www.openstreetmap.org/#map=18/{lat:.6f}/{lon:.6f}', tier='provisional',
                  sources=[dict(url='https://www.openstreetmap.org/', title='© OpenStreetMap contributors · ODbL 1.0', scope='Vías, andenes y huella')],
                  notes='Plano provisional generado desde OpenStreetMap. Alturas, niveles y accesos estimados.',
                  bearing=q(rumbo), kind='terminus' if terminal else 'through', style=estilo,
                  levels=[dict(id='P0', name='Andenes', y=0)], tracks=[], platforms=[], halls=[], roofs=[], features=[])
    for v in vias:
        escena['tracks'].append(dict(n=v['n'], x=q(v['x']), z0=q(v['z0']), z1=q(v['z1']), level='P0', type='ld', through=not terminal))
    for a in union:
        x0, za, x1, zb = a.bounds
        # El andén llega hasta 1,68 m del eje de la vía contigua, medido en su punto medio.
        raya = LineString([(-200, (za + zb) / 2), (200, (za + zb) / 2)])
        for _, l in trozos:
            k = l.intersection(raya)
            if k.geom_type != 'Point' or not x0 - 4 < k.x < x1 + 4:
                continue
            if k.x <= (x0 + x1) / 2:
                x0 = max(x0, k.x + 1.68)
            else:
                x1 = min(x1, k.x - 1.68)
        if x1 - x0 < 1.5:
            continue
        cerca = [v['n'] for v in vias if x0 - 4 < v['x'] < x1 + 4]
        escena['platforms'].append(dict(tracks=cerca, x=q((x0 + x1) / 2), z=q((za + zb) / 2), w=q(x1 - x0), d=q(zb - za), level='P0'))
    for i, g in enumerate(sorted(propias, key=lambda g: -g.area)[:4]):
        r = g.minimum_rotated_rectangle
        p = list(r.exterior.coords)
        lados = sorted(((math.dist(p[k], p[k + 1]), p[k], p[k + 1]) for k in range(2)), reverse=True)
        largo, a, b = lados[0]
        fondo = lados[1][0]
        # Lado largo sobre x; el frente (-z) queda del lado contrario a los andenes.
        ang = math.degrees(math.atan2(-(b[1] - a[1]), b[0] - a[0]))
        cen = r.centroid
        hacia = (zona.centroid.x - cen.x, zona.centroid.y - cen.y)
        frente = (-math.sin(math.radians(ang)), -math.cos(math.radians(ang)))
        if frente[0] * hacia[0] + frente[1] * hacia[1] > 0:
            ang += 180
        ang = (ang + 180) % 360 - 180
        if abs(ang - 90 * round(ang / 90)) < 5:
            ang = 90 * round(ang / 90)
        sala = dict(name='Edificio de viajeros' if not i else f'Cuerpo {i + 1}', x=q(cen.x), z=q(cen.y), w=q(largo), d=q(fondo), level='P0')
        if abs(ang) > .4:
            sala['angle'] = q(ang)
        escena['halls'].append(dict(**sala, h=12 if not i else 8, style=estilo))
        if not i:
            escena['features'].append(dict(kind='entry', name='Acceso principal', x=q(cen.x + frente[0] * fondo / 2 * (1 if frente[0] * hacia[0] + frente[1] * hacia[1] <= 0 else -1)),
                                           z=q(cen.y + frente[1] * fondo / 2 * (1 if frente[0] * hacia[0] + frente[1] * hacia[1] <= 0 else -1)), w=6, d=2, level='P0', angle=q(ang)))
        escena.setdefault('huellas', []).append([[q(x), q(z)] for x, z in g.simplify(.3).exterior.coords])
    if not escena['halls']:
        escena['halls'].append(dict(name='Edificio de viajeros', x=q(max((a.bounds[2] for a in union), default=10) + 9), z=0, w=40, d=12, level='P0', angle=90, h=9, style=estilo))

    # Entorno para el suelo cartográfico.
    propio = unary_union([box(h['x'] - 1, h['z'] - 1, h['x'] + 1, h['z'] + 1) for h in escena['halls']] + propias + union)
    marco = box(-480, -480, 480, 480)
    urbano = dict(roads=[], rails=[], blocks=[], parks=[], water=[])
    simple = lambda g, t: [[q(x, 0), q(z, 0)] for x, z in g.simplify(t).coords]
    for t, p in elementos:
        if t.get('highway') and len(p) > 1:
            g = LineString(p).intersection(marco)
            for l in getattr(g, 'geoms', [g]):
                if l.geom_type == 'LineString' and l.length > 10 and t['highway'] not in ('footway', 'steps', 'path', 'cycleway', 'corridor'):
                    urbano['roads'].append(dict(type=t['highway'], points=simple(l, 1)))
        elif p[0] == p[-1] and (g := poligono(p)):
            clase = 'blocks' if t.get('building') else 'water' if t.get('natural') == 'water' else 'parks' if t.get('leisure') or t.get('landuse') else None
            if clase and g.area > 80 and not (clase == 'blocks' and g.intersects(propio)):
                urbano[clase].append([[q(x, 0), q(z, 0)] for x, z in g.simplify(1.5).exterior.coords])
    escena['urban'] = urbano
    escena['origin'] = dict(lat=q(lat, 7), lon=q(lon, 7))
    escena['attribution'] = '© OpenStreetMap contributors · ODbL 1.0'
    escena['license'] = 'https://opendatacommons.org/licenses/odbl/1-0/'
    return escena


def parada(codigo):
    """Nombre y coordenadas, de los planos ya publicados en origin/main."""
    import subprocess
    raiz = Path(__file__).resolve().parents[4]
    try:
        filas = json.loads(subprocess.run(['git', '-C', str(raiz), 'show', 'origin/main:iberia-ferroviaria/proyecto/dist/estaciones/planos/index.json'],
                                          capture_output=True, check=True).stdout)
    except (subprocess.CalledProcessError, ValueError):
        return None
    return next(((f['name'], f['lat'], f['lon']) for f in filas if codigo in (f['id'], *f.get('codes', []))), None)


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('codigo', nargs='?')
    p.add_argument('--estilo', default='modern'); p.add_argument('--id'); p.add_argument('--nombre'); p.add_argument('--ciudad', default='')
    p.add_argument('--lat', type=float); p.add_argument('--lon', type=float); p.add_argument('--radio', type=int, default=550); p.add_argument('--rumbo', type=float)
    o = p.parse_args()
    ident = o.id or o.codigo
    if not ident:
        p.error('hace falta un código o --id con --lat y --lon')
    nombre, lat, lon = o.nombre or ident, o.lat, o.lon
    if lat is None:
        hallada = parada(o.codigo or '')
        if not hallada:
            p.error('esa parada no está en planos/index.json: pasa --lat y --lon')
        nombre, lat, lon = o.nombre or hallada[0], hallada[1], hallada[2]
    e = genera(ident, nombre, o.ciudad, lat, lon, o.estilo, o.radio, o.rumbo)
    SALIDA.mkdir(parents=True, exist_ok=True)
    destino = SALIDA / (ident + '.json')
    destino.write_text(json.dumps(e, ensure_ascii=False, separators=(',', ':')))
    print(destino, '·', nombre, '· rumbo', e['bearing'], '·', e['kind'], '·', len(e['tracks']), 'vías,', len(e['platforms']), 'andenes')
    for h in e['halls']:
        print('  ', h)
