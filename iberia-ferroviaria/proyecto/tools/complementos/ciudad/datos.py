#!/usr/bin/env python3
"""Maqueta de ciudad: volúmenes reales alrededor de cada estación.

  python3 fuentes.py catastro|foral|osm [codigo …]   descarga (una vez)
  python3 datos.py [codigo …]                        genera dist/complementos/ciudad/datos/<codigo>.bin
  python3 datos.py --indice                          rehace indice.json con lo que haya

Pasos: elegir la mejor fuente por edificio, quitar lo que pisa la estación, partir el plano en caras
sin solapes, fundir caras contiguas de igual altura, simplificar conservando las medianeras y empaquetar.
El formato está en FORMATO.md.
"""
import collections, gzip, json, math, re, struct, sys, time
from datetime import date

import numpy as np
import shapely
from shapely.geometry import LineString, MultiLineString, Point, Polygon, box
from shapely.ops import linemerge, polygonize

import geo
from fuentes import AQUI, CACHE, FORAL, STATIONS, VECINAS, estaciones, ruta_osm
from geo import Marco, Osm, numero

SALIDA = AQUI.parents[2] / 'dist' / 'complementos' / 'ciudad' / 'datos'
FICHAS = CACHE / 'ciudad-fichas'
PASO, RADIO = .25, 750
TOPE = 90_000                    # bytes por ciudad
TOPES = {}                       # topes particulares
SIN_DATO, VIVIENDA, OFICINAS, COMERCIO, INDUSTRIA, EQUIPAMIENTO, RELIGIOSO, CULTURA, HOTEL, TRANSPORTE, AUXILIAR = range(11)
PLANA, DOS_AGUAS, CUATRO_AGUAS, AGUJA, CUPULA, BOVEDA = range(6)

USO_EDIFICIO = {
    **dict.fromkeys('apartments residential house detached semidetached_house terrace dormitory bungalow farm villa'.split(), VIVIENDA),
    **dict.fromkeys('office commercial'.split(), OFICINAS), **dict.fromkeys('retail supermarket kiosk mall'.split(), COMERCIO),
    **dict.fromkeys('industrial warehouse factory manufacture hangar storage_tank silo'.split(), INDUSTRIA),
    **dict.fromkeys('school hospital public civic university college government kindergarten fire_station sports_centre sports_hall stadium grandstand pavilion courthouse townhall barracks prison'.split(), EQUIPAMIENTO),
    **dict.fromkeys('church cathedral chapel mosque temple synagogue convent monastery religious basilica shrine bell_tower'.split(), RELIGIOSO),
    **dict.fromkeys('museum theatre castle palace monument historic tower gatehouse'.split(), CULTURA), 'hotel': HOTEL,
    **dict.fromkeys('train_station transportation bus_station parking garage garages'.split(), TRANSPORTE),
    **dict.fromkeys('shed barn farm_auxiliary greenhouse service hut roof stable carport ruins cabin'.split(), AUXILIAR)}
USO_AMENITY = {**dict.fromkeys('school university college hospital library townhall courthouse marketplace police fire_station'.split(), EQUIPAMIENTO),
               'place_of_worship': RELIGIOSO, **dict.fromkeys('theatre arts_centre cinema'.split(), CULTURA), 'parking': TRANSPORTE}
USO_SUELO = {'residential': VIVIENDA, 'commercial': OFICINAS, 'retail': COMERCIO, 'industrial': INDUSTRIA, 'education': EQUIPAMIENTO, 'institutional': EQUIPAMIENTO, 'religious': RELIGIOSO}
USO_CATASTRO = {'1_residential': VIVIENDA, '2_agriculture': AUXILIAR, '3_industrial': INDUSTRIA, '4_1_office': OFICINAS, '4_2_retail': COMERCIO, '4_3_publicServices': EQUIPAMIENTO}
USO_FORAL = {'residential': VIVIENDA, 'individualResidence': VIVIENDA, 'collectiveResidence': VIVIENDA, 'twoDwellings': VIVIENDA, 'moreThanTwoDwellings': VIVIENDA, 'residenceForCommunities': VIVIENDA,
             'agriculture': AUXILIAR, 'industrial': INDUSTRIA, 'office': OFICINAS, 'trade': COMERCIO, 'commerceAndServices': COMERCIO, 'publicServices': EQUIPAMIENTO, 'ancillary': AUXILIAR}

def metros(plantas, uso=SIN_DATO):
    """Altura del alero a partir de las plantas: baja de 4 m, tipo de 3,05 (3,6 en oficinas) y remate."""
    if plantas <= 1: return 4.25
    return 4 + (3.6 if uso == OFICINAS else 3.05) * (plantas - 1) + .6

class Pieza:
    __slots__ = 'pol alto base uso est fuente techo sube orden marca'.split()
    def __init__(self, pol, alto, fuente, base=0, uso=0, est=False, techo=None, sube=0, orden=0, marca=0):
        self.pol, self.alto, self.fuente, self.base, self.uso, self.est = pol, alto, fuente, base, uso, est
        self.techo, self.sube, self.orden, self.marca = techo, sube, orden, marca

TECHOS = {'flat': PLANA, 'gabled': DOS_AGUAS, 'saltbox': DOS_AGUAS, 'gambrel': DOS_AGUAS, 'hipped': CUATRO_AGUAS, 'half-hipped': CUATRO_AGUAS, 'mansard': CUATRO_AGUAS,
          'pyramidal': AGUJA, 'cone': AGUJA, 'conical': AGUJA, 'spire': AGUJA, 'dome': CUPULA, 'onion': CUPULA, 'round': BOVEDA}

def altura_osm(t, uso):
    """(alto, base, procedencia) según las etiquetas; None si no dicen nada."""
    h, n = numero(t.get('height') or t.get('building:height')), numero(t.get('building:levels'))
    base = numero(t.get('min_height')) or 0
    if not base and numero(t.get('building:min_level')): base = 4 + 3.05 * (numero(t['building:min_level']) - 1)
    if h and 1.5 < h < 330: return h, min(base, h - 1), 'osm-altura'
    if n and n < 80: return max(metros(round(n), uso), base + 3), base, 'osm-plantas'
    return None

def uso_osm(t):
    b = t.get('building') or t.get('building:part')
    if t.get('amenity') in USO_AMENITY: return USO_AMENITY[t['amenity']]
    if t.get('tourism') in ('museum', 'gallery'): return CULTURA
    if t.get('tourism') == 'hotel': return HOTEL
    if t.get('historic') in ('monument', 'castle', 'palace', 'city_gate', 'tower'): return CULTURA
    if t.get('office'): return OFICINAS
    if t.get('shop'): return COMERCIO
    return USO_EDIFICIO.get(b, SIN_DATO)

class Suelo:
    """Uso del suelo de OSM: completa el uso de los edificios que no lo dicen."""
    def __init__(self, o):
        self.L = [(g, USO_SUELO.get(t.get('landuse')) or USO_AMENITY.get(t.get('amenity')) or SIN_DATO) for i, t, g in o.areas
                  if not t.get('building') and (t.get('landuse') in USO_SUELO or t.get('amenity') in ('school', 'university', 'college', 'hospital'))]
        self.arbol = shapely.STRtree([g for g, u in self.L]) if self.L else None
    def en(self, p):
        if self.arbol is None: return SIN_DATO
        k = self.arbol.query(p, predicate='intersects')
        return self.L[min(k, key=lambda i: self.L[i][0].area)][1] if len(k) else SIN_DATO

# ============================================================== la propia estación
def huella_estacion(m, o):
    """(huella dura, vías y andenes en superficie, edificio de viajeros de OSM)."""
    centro = Point(m.centro); suave, edif = [], []
    bajo = lambda t: t.get('tunnel') in ('yes', 'building_passage') or t.get('covered') == 'yes' or (numero(t.get('layer')) or 0) < 0 and '-' in str(t.get('layer')) or t.get('location') == 'underground'
    for i, t, g in o.lineas:
        if t.get('railway') in ('rail', 'narrow_gauge') and not bajo(t): suave.append(g.buffer(2.3, cap_style='flat'))
        elif t.get('railway') == 'platform' and not bajo(t): suave.append(g.buffer(2))
    for i, t, g in o.areas:
        if (t.get('railway') == 'platform' or t.get('public_transport') == 'platform' and t.get('train') == 'yes') and not bajo(t) and g.distance(centro) < 700: suave.append(g)
        if (t.get('building') == 'train_station' or t.get('railway') == 'station' and t.get('building')) and g.distance(centro) < 420: edif.append(g)
    return (geo.huella_plano(m) if m.plano else Polygon()), shapely.union_all(suave) if suave else Polygon(), shapely.union_all(edif) if edif else Polygon()

def rumbo_osm(m, o):
    """Rumbo medio de las vías junto a la parada, cuando aún no hay plano."""
    x = y = 0
    for i, t, g in o.lineas:
        if t.get('railway') not in ('rail', 'narrow_gauge') : continue
        a = np.array(g.coords)
        for p, q in zip(a[:-1], a[1:]):
            d = q - p; l = math.hypot(*d); r = math.hypot(*((p + q) / 2))
            if l and r < 260: k = 2 * math.atan2(d[0], d[1]); x += l * math.cos(k); y += l * math.sin(k)
    return round(math.degrees(math.atan2(y, x)) / 2 % 180, 1) if x or y else 0

# ============================================================== señalados
VALOR = {'catedral': 9, 'castillo': 8, 'torre': 5, 'museo': 6, 'teatro': 5, 'estadio': 6, 'mercado': 4.5, 'ayuntamiento': 5.5, 'universidad': 3.5, 'hospital': 3, 'hotel': 1.5,
         'monumento': 4.5, 'plaza-toros': 7, 'iglesia': 3.5, 'puente': 4, 'edificio': 1}

def tipo_senalado(t):
    b, a, h, u = t.get('building'), t.get('amenity'), t.get('historic'), t.get('tourism')
    n = (t.get('name') or '').lower()
    if b == 'cathedral' or t.get('church:type') == 'cathedral' or re.search(r'\b(catedral|concatedral|seu vella)\b', n) and a == 'place_of_worship': return 'catedral'
    if 'plaza de toros' in n or 'plaça de bous' in n or t.get('leisure') == 'stadium' and 'toros' in n or 'arena' == b: return 'plaza-toros'
    if t.get('railway') or b == 'train_station' or t.get('public_transport') == 'station': return None
    if re.match(r'(palau|palacio|palacete|palacio de|pazo|jauregi|casa)\b', n) or t.get('castle_type') in ('palace', 'stately', 'manor'): return 'monumento' if h or t.get('wikidata') else 'edificio'
    if h in ('castle', 'fort', 'fortress') or b == 'castle': return 'castillo'
    if a == 'place_of_worship' or b in ('church', 'basilica', 'monastery', 'chapel') or h in ('church', 'monastery'): return 'iglesia'
    if u == 'museum': return 'museo'
    if a == 'theatre' or a == 'arts_centre': return 'teatro'
    if a == 'townhall': return 'ayuntamiento'
    if a == 'marketplace': return 'mercado'
    if t.get('leisure') == 'stadium' or b == 'stadium': return 'estadio'
    if t.get('man_made') in ('tower', 'lighthouse', 'obelisk') or h in ('tower', 'city_gate') or b == 'tower' or re.match(r'(torre|edificio torre|torres)\b', n) and b: return 'torre'
    if a in ('university',) : return 'universidad'
    if a == 'hospital' or b == 'hospital': return 'hospital'
    if h in ('monument', 'palace', 'building', 'archaeological_site', 'aqueduct', 'manor') or b == 'palace' or u == 'attraction': return 'monumento'
    if u == 'hotel': return 'hotel'
    if b: return 'edificio'
    return None

def corto(n):
    n = re.sub(r'\s+', ' ', re.sub(r'\(.*?\)', '', n)).strip()
    if len(n) > 46: n = re.split(r' [-–/|] |, ', n)[0]
    while len(n) > 46: n = n.rsplit(' ', 1)[0]
    return re.sub(r'( (de|del|la|las|los|el|y|i|d|da|do|e|en|para|por))+$', '', n).strip(' ,.-')

def senalados(o, m, tapado):
    """Candidatos a rótulo, con su huella si la tienen, por puntuación."""
    L = []; c = Point(m.centro)
    for i, t, g in o.areas + [(i, t, g) for i, t, g in o.nodos if 'name' in t]:
        n = t.get('name:es') or t.get('name')
        if not n or t.get('building:part') and not t.get('building') or t.get('landuse') or t.get('highway') or t.get('ruins') == 'yes' or t.get('shop') or t.get('building') == 'supermarket': continue
        k = tipo_senalado(t)
        d = g.distance(c)
        if not k or d > RADIO - 30 or g.geom_type == 'Point' and k in ('edificio', 'hotel', 'hospital', 'universidad', 'teatro'): continue
        if g.geom_type != 'Point' and (g.area > 60000 or g.area < 20 or g.intersection(tapado).area > .3 * g.area): continue
        if g.geom_type == 'Point' and tapado.contains(g): continue
        h, pl = numero(t.get('height')) or 0, numero(t.get('building:levels')) or 0
        alto = max(h, pl * 3.05 + 1.5 if pl else 0)
        v = VALOR[k] + (3.5 if t.get('wikidata') else 0) + (1.5 if t.get('wikipedia') else 0) + (1 if t.get('heritage') else 0) + min(6, max(0, alto - 28) / 9) - d / 500
        if g.geom_type == 'Point': v -= 2.5
        if k == 'edificio' and v < 4 or k == 'hotel' and v < 4 or v < 3.4: continue
        L.append(dict(nombre=corto(n), tipo=k, g=g, v=v, h=h, t=t))
    L.sort(key=lambda s: -s['v']); fuera = []
    for s in L:
        if any(s['nombre'] == f['nombre'] or s['g'].distance(f['g']) < 12 or s['g'].centroid.distance(f['g'].centroid) < 35 for f in fuera): continue
        fuera.append(s)
        if len(fuera) == 14: break
    return fuera

ALTURAS = json.loads((AQUI / 'alturas.json').read_text())['metros'] if (AQUI / 'alturas.json').exists() else {}

# ============================================================== edificios
def depurar(C, edif, foral):
    """Contraste del catastro con las huellas de OSM.
    · Volúmenes bajos y grandes sin edificio encima (aparcamientos y estaciones subterráneas, patios): fuera.
    · Catastros forales: un solo recinto con la altura de la torre para torre y zócalo. Se separan con OSM."""
    arbol = shapely.STRtree([g for t, g in edif]); R = []
    dentro = lambda p: [k for k in arbol.query(p, predicate='intersects')]
    total = sum(c[0].area for c in C); casan = 0; D = []
    for c in C:
        a = c[0].area
        f = min(1, sum(edif[k][1].intersection(c[0]).area for k in dentro(c[0])) / a) if a > 150 else 1
        D.append(f); casan += f * a
    fiable = casan > .55 * total
    if not fiable: print('   · huellas de OSM y catastro coinciden poco:', round(casan / total, 2), flush=True)
    for c, f in zip(C, D):
        p, n = c[0], c[1]
        if fiable and n <= 2 and p.area > 250 and f < .12: continue
        if foral and p.area > 300 and n:
            K = [k for k in dentro(p) if edif[k][1].intersection(p).area > .6 * edif[k][1].area and edif[k][1].area > 40]
            S = sum(edif[k][1].area for k in K); con = sum(edif[k][1].area for k in K if altura_osm(edif[k][0], 0))
            if len(K) > 1 and S > .7 * p.area and con > .6 * S: continue
            if n >= 8 and K and .15 * p.area < S < .75 * p.area:
                u = shapely.union_all([edif[k][1] for k in K]).intersection(p)
                R += [[q, n, c[2], n, q.area, c[5]] for q in shapely.get_parts(u) if q.geom_type == 'Polygon' and q.area > 10]
                R += [[q, 2, c[2], n, p.area, None] for q in shapely.get_parts(p.difference(u)) if q.geom_type == 'Polygon' and q.area > 10]
                continue
        R.append(c)
    return R

def fondos(C):
    """Manzanas del ensanche: algún catastro foral da un solo recinto por portal, sin el patio de manzana.
    A más de 17 m de la calle se deja una planta (el fondo edificado habitual), marcada como estimada."""
    alto = [c for c in C if c[1] >= 4]; R = [c for c in C if c[1] < 4]
    M = [Polygon(q.exterior) for q in shapely.get_parts(shapely.union_all([c[0] for c in alto]).buffer(.4).buffer(-.4)) if q.geom_type == 'Polygon'] if alto else []
    arbol = shapely.STRtree(M) if M else None; pt = [c[0].representative_point() for c in alto]; de = {}
    if M:
        for a, b in zip(*arbol.query(pt, predicate='intersects')): de[a] = b
    cuantos = collections.Counter(de.values())
    nucleo = {b: M[b].buffer(-17, join_style='mitre') for b, k in cuantos.items() if k >= 4 and M[b].area > 1500}
    for a, c in enumerate(alto):
        g = nucleo.get(de.get(a)); i = c[0].intersection(g) if g is not None and c[2] in (SIN_DATO, VIVIENDA, COMERCIO) else None
        if i is None or i.area < 15: R.append(c); continue
        R += [[q] + c[1:] for q in shapely.get_parts(c[0].difference(g)) if q.geom_type == 'Polygon' and q.area > 3]
        R += [[q, 1, c[2], c[1], c[4], None, True] for q in shapely.get_parts(i) if q.geom_type == 'Polygon' and q.area > 3]
    return R

def reunir(m, o):
    """Elige fuente edificio a edificio. Devuelve piezas (pueden solaparse: manda «orden»)."""
    centro = Point(m.centro); cerca = centro.buffer(RADIO + 90)
    piezas = []; suelo = Suelo(o)
    # -- OSM
    edif, partes = [], []
    for i, t, g in o.areas:
        if not cerca.intersects(g): continue
        if t.get('building') and t['building'] not in ('no', 'demolished', 'construction') and t.get('location') != 'underground': edif.append((t, g))
        elif t.get('building:part') and t['building:part'] != 'no': partes.append((t, g))
        elif t.get('man_made') in ('storage_tank', 'silo', 'tower', 'chimney', 'water_tower', 'lighthouse'):
            edif.append(({'building': 'tower' if 'tower' in t['man_made'] else 'storage_tank', 'building:levels': '3', **t}, g))
    # Torres, faros, chimeneas y depósitos elevados con altura conocida: van por encima de cualquier otra fuente.
    for i, t, g in o.areas + o.nodos:
        h = numero(t.get('height'))
        if t.get('man_made') not in ('tower', 'communications_tower', 'water_tower', 'chimney', 'lighthouse') or not h or not 20 <= h < 330: continue
        if g.geom_type == 'Point': g = g.buffer(min(5, max(2.7, .028 * h)), quad_segs=2)
        if g.area < 600 and cerca.intersects(g): piezas.append(Pieza(g, h, 'osm-altura', 0, CULTURA, False, None, 0, 3))
    # -- Catastro
    cat, cubre = geo.catastro(m); U = geo.usos(m); hay_foral = geo.foral(m)
    C = []
    if cat:
        tope = collections.Counter(); area = collections.Counter()
        for p, n, k in cat: tope[k] = max(tope[k], n); area[k] += p.area
        for p, n, k in cat:
            u = USO_CATASTRO.get(U.get(k), SIN_DATO)
            C.append([p, n, u, tope[k], area[k], None])
    for p, n, h, u, nom in hay_foral:
        if n or h > 2: C.append([p, n, USO_FORAL.get(u, SIN_DATO), n, p.area, h if h > 2 else None])
    if C and edif: C = depurar(C, edif, bool(hay_foral))
    if FORAL.get(m.s['city']) == 'bizkaia': C = fondos(C)
    # Cobertura real: puede faltar una tesela del Catastro.
    arbolC = shapely.STRtree([c[0] for c in C]) if C else None
    def en_catastro(g):
        if not C: return 0
        i = arbolC.query(g, predicate='intersects')
        return shapely.union_all([C[k][0].intersection(g) for k in i]).area / g.area if len(i) else 0
    # Edificios de OSM con volumen propio detallado en metros (torres, catedrales): mandan sobre el Catastro.
    arbolP = shapely.STRtree([g for t, g in partes]) if partes else None
    vistas, detallados = set(), []
    for t, g in edif:
        dentro = [k for k in arbolP.query(g, predicate='intersects') if partes[k][1].intersection(g).area > .6 * partes[k][1].area] if partes else []
        vistas.update(dentro)
        uso = uso_osm(t) or suelo.en(g.representative_point())
        con_metros = [k for k in dentro if numero(partes[k][0].get('height'))]
        detalle = len(con_metros) >= 2 and sum(partes[k][1].area for k in con_metros) > .3 * g.area
        if C and not detalle and en_catastro(g) > .45: continue
        if detalle: detallados.append(g)
        a = altura_osm(t, uso)
        if detalle and a and a[2] == 'osm-altura':     # en 3D el contorno lleva la altura máxima: no sirve para el resto
            v = sorted((numero(partes[k][0]['height']), partes[k][1].area) for k in con_metros); a = (v[len(v) // 3][0], 0, 'osm-altura')
        piezas.append(Pieza(g, a[0] if a else None, a[2] if a else 'estimada', a[1] if a else 0, uso, not a, TECHOS.get(t.get('roof:shape')), numero(t.get('roof:height')) or 0, 1))
        for k in dentro:
            q, gp = partes[k]; b = altura_osm(q, uso)
            if b: piezas.append(Pieza(gp, b[0], b[2], b[1], uso, False, TECHOS.get(q.get('roof:shape')), numero(q.get('roof:height')) or 0, 2))
    for k, (q, gp) in enumerate(partes):       # partes sueltas, sin contorno
        if k in vistas or C and en_catastro(gp) > .45: continue
        b = altura_osm(q, SIN_DATO)
        if b: piezas.append(Pieza(gp, b[0], b[2], b[1], uso_osm(q), False, TECHOS.get(q.get('roof:shape')), numero(q.get('roof:height')) or 0, 2))
    # -- volúmenes del Catastro
    ud = shapely.union_all(detallados) if detallados else Polygon(); shapely.prepare(ud)
    arbolE = shapely.STRtree([g for t, g in edif]) if edif else None
    puntos = [c[0].representative_point() for c in C]; de = [[] for _ in C]
    if C and edif:
        for a, b in zip(*arbolE.query(puntos, predicate='intersects')): de[a].append(b)
    maximo = collections.Counter()
    for c, bs in zip(C, de):
        for b in bs: maximo[b] = max(maximo[b], c[1])
    for b, n in list(maximo.items()):       # torre medida en metros sobre un catastro que no la recoge
        t, g = edif[b]; H = numero(t.get('height'))
        if H and 30 <= H < 330 and g.area < 450 and metros(max(1, n), SIN_DATO) < .45 * H: piezas.append(Pieza(g, H, 'osm-altura', 0, uso_osm(t), False, None, 0, 3))
    for c, pt, bs in zip(C, puntos, de):
        p, n, uso, tope, area, h = c[:6]
        if not cerca.intersects(p) or ud.intersects(pt): continue
        t = {}
        if bs: t = edif[min(bs, key=lambda b: edif[b][1].area)][0]
        uso = uso or uso_osm(t); su = suelo.en(pt)
        if not uso and su in (INDUSTRIA, COMERCIO, EQUIPAMIENTO): uso = su
        alto, fuente = (h, 'foral-altura') if h else (metros(n, uso), 'catastro')
        if n == 0 and h is None:
            a = altura_osm(t, uso)
            if a: alto, fuente = a[0], a[2]
            else: alto, fuente = None, 'estimada'
        # Nave: parcela baja y grande de una sola planta.
        if not h and n == 1 and tope <= 2 and area > 600 and uso != VIVIENDA: alto = 7.5 if area < 4000 else 9
        elif not h and n == 1 and tope <= 2 and area > 220 and uso == INDUSTRIA: alto = 6.5
        elif not h and n == 2 and tope == 2 and area > 1500 and uso in (INDUSTRIA, COMERCIO): alto = 9.5
        # Altura en metros de OSM: escala las plantas del edificio entero.
        H = numero(t.get('height')) if t else None
        if H and alto and bs:
            mx = metros(max(1, maximo[min(bs, key=lambda b: edif[b][1].area)]), uso)
            if .55 < H / mx < 2.2: alto = max(3, alto * H / mx); fuente = 'osm-altura'
        uso = uso or su
        piezas.append(Pieza(p, alto, fuente, 0, uso, alto is None or len(c) > 6, TECHOS.get(t.get('roof:shape')) if t and n == maximo.get(bs[0] if bs else -1) else None, 0, 1))
    return piezas, dict(catastro=round(cubre, 2) if not hay_foral else 1.0)

def estimar(piezas):
    """Altura de lo que no la trae: la de sus vecinos del mismo porte, o la típica de su uso."""
    si = [p for p in piezas if p.alto]; arbol = shapely.STRtree([p.pol for p in si]) if si else None
    for p in piezas:
        if p.alto: continue
        a = p.pol.area
        if p.uso == AUXILIAR or a < 30: p.alto = 3; continue
        if p.uso == RELIGIOSO: p.alto = min(26, max(6, .42 * math.sqrt(a) + 3)); continue
        if p.uso == INDUSTRIA: p.alto = 7.5 if a > 400 else 5; continue
        if p.uso in (TRANSPORTE,): p.alto = 5; continue
        v = []
        if arbol is not None:
            for k in arbol.query(p.pol.buffer(70)):
                q = si[k]
                if q.pol.area > 40 and q.alto > 3.5: v.append((q.alto, q.pol.area))
        if len(v) > 4:
            v.sort(); s = sum(x[1] for x in v); r = 0
            for h, w in v:
                r += w
                if r > s / 2: break
            tope = {EQUIPAMIENTO: 15, CULTURA: 14, COMERCIO: 10 if a > 1200 else 20}.get(p.uso, 40 if len(v) > 9 else 24)
            p.alto = min(h, 6 if a < 60 else tope)
        else: p.alto = {VIVIENDA: 10, OFICINAS: 14, COMERCIO: 6, EQUIPAMIENTO: 11, CULTURA: 12, HOTEL: 19}.get(p.uso, 7 if a < 400 else 9)

def iglesias(piezas, o):
    """El Catastro da una planta a las naves de las iglesias. Se les da altura de nave y de torre, marcadas como estimadas."""
    templos = [g for i, t, g in o.areas if t.get('building') and (t.get('amenity') == 'place_of_worship' or t['building'] in ('church', 'cathedral', 'basilica', 'monastery', 'chapel')) and not numero(t.get('height')) and g.area > 90]
    if not templos: return
    arbol = shapely.STRtree([p.pol for p in piezas])
    for g in templos:
        L = [piezas[k] for k in arbol.query(g, predicate='intersects') if piezas[k].pol.intersection(g).area > .55 * piezas[k].pol.area]
        L = [p for p in L if p.fuente != 'osm-altura']
        if not L or max(p.alto for p in L) > 24: continue
        nave = min(27, max(6.5, .36 * math.sqrt(g.area) + 4)); mayor = max(L, key=lambda p: p.pol.area)
        for p in L:
            a = p.pol.area; p.uso = RELIGIOSO
            c = p.pol.minimum_rotated_rectangle
            cuadrada = len(L) > 1 and 9 < a < 160 and c.area and a / c.area > .8 and p.alto >= mayor.alto and 4 * math.pi * a / p.pol.length ** 2 > .6
            if p is mayor or a > .35 * g.area: p.alto, p.est, p.fuente = max(p.alto, nave), True, 'estimada'
            elif cuadrada: p.alto, p.est, p.fuente, p.techo, p.sube = max(p.alto, nave * 1.55), True, 'estimada', AGUJA, max(2, math.sqrt(a) * .5)
            else: p.alto, p.est, p.fuente = max(p.alto, nave * .6), True, 'estimada'
            if p is mayor and p.techo is None: p.techo = DOS_AGUAS

def recortar(piezas, dura, suave, edif, m):
    """Quita lo que pisa la estación. Con plano manda su huella; las vías de superficie, siempre."""
    fuera = 0; L = []
    casa = edif.buffer(1.5) if not edif.is_empty else edif
    entorno = shapely.union_all([dura, edif]).buffer(90) if not (dura.is_empty and edif.is_empty) else Point(m.centro).buffer(160)
    for g in (dura, suave, casa): shapely.prepare(g)
    for p in piezas:
        a, marca = p.pol.area, 0
        if casa.intersects(p.pol) and p.pol.intersection(casa).area > .4 * a: fuera += 1; continue
        if dura.intersects(p.pol):
            i = p.pol.intersection(dura).area
            if i > .2 * a: fuera += 1; continue
            if i > .5: p.pol = p.pol.difference(dura); marca = 1
        if suave.intersects(p.pol):
            i = p.pol.intersection(suave).area
            junto = p.pol.intersects(entorno)
            if i > (.06 if junto else .22) * a or junto and i > 60 and p.alto and p.alto < 9: fuera += 1; continue      # marquesina, nave o paso sobre las vías
            if i > .5: p.pol = p.pol.difference(suave); marca = 1
        for q in shapely.get_parts(p.pol):
            if q.geom_type != 'Polygon' or q.area < 3: continue
            n = Pieza(q, p.alto, p.fuente, p.base, p.uso, p.est, p.techo, p.sube, p.orden, p.marca); n.marca |= marca << 8; L.append(n)
    return L, fuera

# ============================================================== caras sin solapes
class Union:
    def __init__(self, n): self.p = list(range(n))
    def __getitem__(self, i):
        while self.p[i] != i: self.p[i] = self.p[self.p[i]]; i = self.p[i]
        return i
    def junta(self, a, b): self.p[self[a]] = self[b]

def caras(piezas):
    """Parte el plano en caras (rejilla de 0,25 m) y da a cada una la pieza que manda."""
    L = shapely.union_all([p.pol.boundary for p in piezas], grid_size=PASO)
    F = [f for f in polygonize(shapely.get_parts(L)) if f.area > .05]
    pt = [f.representative_point() for f in F]
    arbol = shapely.STRtree([p.pol for p in piezas]); de = [[] for _ in F]
    for a, b in zip(*arbol.query(pt, predicate='intersects')): de[a].append(piezas[b])
    D = []
    for f, ps in zip(F, de):
        if not ps: D.append(None); continue
        o = max(p.orden for p in ps); c = [p for p in ps if p.orden == o]; q = max(c, key=lambda p: p.alto)
        base = min(p.base for p in c) if o == 2 else 0
        if o == 2 and base > 0 and any(p.orden == 1 for p in ps): base = 0 if min(p.alto for p in ps if p.orden == 1) > base else base
        D.append([round(q.alto / PASO), round(base / PASO), q.uso, q.est, q.fuente, q.techo, round(q.sube / PASO), max(p.marca & 255 for p in ps), any(p.marca >> 8 for p in ps)])
    return F, D

def vecindad(F):
    """Metros de lindero entre cada par de caras."""
    lado = {}; W = [collections.Counter() for _ in F]
    for i, f in enumerate(F):
        for r in (f.exterior, *f.interiors):
            a = np.rint(np.asarray(r.coords) / PASO).astype(int).tolist()
            for p, q in zip(a[:-1], a[1:]):
                k = (*p, *q) if p < q else (*q, *p); j = lado.pop(k, None)
                if j is None: lado[k] = i
                elif j != i: l = math.dist(p, q) * PASO; W[i][j] += l; W[j][i] += l
    return W

def fundir(F, D, c0, minimo, lejos, dh):
    """Absorbe caras pequeñas en su vecina más parecida y junta las de igual altura (o casi, en la periferia)."""
    W = vecindad(F); n = len(F); A = [f.area for f in F]; U = Union(n); D = [None if d is None else list(d) for d in D]
    R = np.hypot(*(np.array([f.representative_point().coords[0] for f in F]) - c0).T) / RADIO
    def une(a, b):        # a desaparece dentro de b
        a, b = U[a], U[b]
        if a == b: return
        U.p[a] = b; A[b] += A[a]
        for k, l in W[a].items():
            k = U[k]
            if k != b: W[b][k] += l
    def ordenadas(): return sorted((i for i in range(n) if U[i] == i), key=lambda i: A[i])
    for _ in range(3):
        cambios = 0
        for i in ordenadas():
            if U[i] != i or A[i] >= minimo * (1 + lejos * R[i] ** 2): continue
            d = D[i]
            if d is not None and d[7]: continue
            V = collections.Counter()
            for k, l in W[i].items():
                k = U[k]
                if k != i: V[k] += l
            V = {k: l for k, l in V.items() if D[k] is not None and not D[k][7]}
            if not V: continue
            if d is not None and A[i] > 8 and d[0] > 90 and d[0] > 1.7 * max(D[k][0] for k in V): continue      # torre exenta sobre un cuerpo bajo
            if d is None:       # patio diminuto o rendija: se rellena si está rodeado
                if sum(V.values()) < .8 * F[i].exterior.length and A[i] > 4: continue
                k = max(V, key=V.get)
            else: k = max(V, key=lambda k: V[k] / (1 + abs(D[k][0] - d[0]) / 12))
            une(i, k); cambios += 1
        if not cambios: break
    # igual altura (margen dh en la periferia)
    for i in ordenadas():
        if D[i] is None or D[i][7]: continue
        for k in list(W[i]):
            i, k = U[i], U[k]
            if k == i or D[k] is None or D[k][7] or D[k][1] != D[i][1] or D[k][5] != D[i][5]: continue
            if abs(D[k][0] - D[i][0]) <= dh * R[i] / PASO and (dh == 0 or min(A[i], A[k]) < 400 or D[k][0] == D[i][0]):
                a, b = (i, k) if A[i] < A[k] else (k, i)
                h = (D[a][0] * A[a] + D[b][0] * A[b]) / (A[a] + A[b]); une(a, b); D[b][0] = round(h)
    G = collections.defaultdict(list)
    for i in range(n):
        r = U[i]
        if D[r] is not None: G[r].append(i)
    P, E = [], []
    for r, L in G.items():
        g = shapely.coverage_union_all([F[i] for i in L]) if len(L) > 1 else F[r]
        us = collections.Counter(); es = 0; fu = collections.Counter(); at = 0
        for i in L:
            if D[i] is None: continue
            a = F[i].area; us[D[i][2]] += a; es += a * bool(D[i][3]); fu[D[i][4]] += a; at += a
        us[0] *= .3
        for q in shapely.get_parts(g):
            if q.geom_type == 'Polygon': P.append(q); E.append([D[r][0], D[r][1], us.most_common(1)[0][0], es > at / 2, fu.most_common(1)[0][0], D[r][5], D[r][6], D[r][7], any(D[i] and D[i][8] for i in L)])
    return P, E

def cubierta(P, E, pueblo):
    """Forma de la cubierta: la de OSM; si no, a dos aguas en casas exentas y naves de planta rectangular."""
    arbol = shapely.STRtree(P)
    for i, (p, e) in enumerate(zip(P, E)):
        t = e[5]; r = p.minimum_rotated_rectangle
        if r.geom_type != 'Polygon' or not r.area: e[5], e[6] = PLANA, 0; continue
        c = np.asarray(r.exterior.coords); l1, l2 = sorted((math.dist(c[0], c[1]), math.dist(c[1], c[2])))
        llena = p.area / r.area; h = e[0] * PASO; exenta = None
        if t is None:
            if llena > .9 and not p.interiors and 5 < l1 and e[1] == 0:
                exenta = len(arbol.query(p, predicate='touches')) == 0
                if exenta and h < 11 and l1 < 15 and l2 < 40 and e[2] in (SIN_DATO, VIVIENDA, AUXILIAR) and p.area > 45: t = CUATRO_AGUAS if l2 / l1 < 1.25 else DOS_AGUAS
                elif exenta and 5 < h < 13 and e[2] in (INDUSTRIA, TRANSPORTE) and l1 < 45: t = DOS_AGUAS
                elif exenta and pueblo and h < 15 and l1 < 16 and e[2] in (SIN_DATO, VIVIENDA, EQUIPAMIENTO): t = CUATRO_AGUAS if l2 / l1 < 1.6 else DOS_AGUAS
        elif t in (DOS_AGUAS, CUATRO_AGUAS, BOVEDA) and (llena < .82 or l1 > 60): t = None
        elif t in (AGUJA, CUPULA) and (llena < .7 or l2 / l1 > 1.7): t = None
        if not t: e[5], e[6] = PLANA, 0; continue
        s = {DOS_AGUAS: .2 if e[2] in (INDUSTRIA, TRANSPORTE) else .38, CUATRO_AGUAS: .38, AGUJA: 1.0, CUPULA: 1.0, BOVEDA: .5}[t] * l1 / 2
        s = min(14, s)
        if e[6]: s = e[6] * PASO; e[0] = max(e[1] + 8, e[0] - e[6]) if e[4] == 'osm-altura' else e[0]     # en OSM height incluye la cubierta
        e[5], e[6] = t, max(2, round(s / PASO))

# ============================================================== entorno
ANCHO = dict(motorway=13, trunk=12, primary=10.5, secondary=8.5, tertiary=7.5, residential=5.7, unclassified=5.1, living_street=4.7, pedestrian=4, service=3.5, busway=7, road=5)

def entorno(m, o, dura, edificado):
    c = Point(m.centro); disco = c.buffer(RADIO, 48); agua, verde, plaza, arena = [], [], [], []
    for i, t, g in o.areas:
        if not g.intersects(disco) or t.get('tunnel') == 'yes' or t.get('location') in ('indoor', 'underground') or t.get('covered') == 'yes': continue
        if t.get('natural') == 'water' or t.get('waterway') in ('riverbank', 'dock') or t.get('landuse') in ('basin', 'reservoir'): agua.append(g) if t.get('intermittent') != 'yes' or g.area > 400 else 0
        elif t.get('leisure') in ('park', 'garden') or t.get('landuse') in ('grass', 'forest', 'meadow', 'village_green', 'recreation_ground', 'orchard', 'flowerbed', 'cemetery') or t.get('natural') in ('wood', 'scrub', 'grassland'): verde.append((g, t))
        elif t.get('highway') in ('pedestrian', 'footway') and t.get('area') == 'yes' or t.get('place') == 'square' or t.get('highway') == 'pedestrian' and i[0] == 'r': plaza.append(g)
        elif t.get('natural') in ('beach', 'sand'): arena.append(g)
    # Mar: la tierra queda a la izquierda de la línea de costa.
    costa = [g for i, t, g in o.lineas if t.get('natural') == 'coastline']
    marco = box(c.x - RADIO - 60, c.y - RADIO - 60, c.x + RADIO + 60, c.y + RADIO + 60)
    if costa:
        u = shapely.union_all(costa).intersection(marco.buffer(1))
        for f in polygonize(shapely.get_parts(shapely.union_all([u, marco.exterior]))):
            v = 0
            for g in costa:
                a = np.asarray(g.coords)
                for p, q in zip(a[:-1], a[1:]):
                    d = q - p; l = math.hypot(*d)
                    if l < .5: continue
                    k = (p + q) / 2; nr = np.array([d[1], -d[0]]) / l * .3        # derecha: agua
                    if f.contains(Point(k + nr)): v += l
                    if f.contains(Point(k - nr)): v -= l
            if v > 0: agua.append(f)
    A = shapely.union_all(agua).intersection(disco) if agua else Polygon()
    muelles = [g for i, t, g in o.areas if t.get('man_made') in ('pier', 'breakwater', 'bridge')]
    if muelles and not A.is_empty: A = A.difference(shapely.union_all(muelles))
    V = shapely.union_all([g for g, t in verde]).intersection(disco) if verde else Polygon()
    libre = shapely.union_all([edificado, dura]) if not dura.is_empty else edificado
    V = V.difference(shapely.union_all([A, libre])) if not V.is_empty else V
    Z = shapely.union_all(plaza).intersection(disco).difference(shapely.union_all([A, V, libre])) if plaza else Polygon()
    B = shapely.union_all(arena).intersection(disco).difference(A) if arena else Polygon()
    S = []
    for k, g, mn, tol in ((1, A, 40, .8), (2, V, 160, 1.1), (3, Z, 220, 1.1), (4, B, 200, 1.2)):
        if g.is_empty: continue
        for p in shapely.get_parts(g.buffer(.4, join_style='mitre').buffer(-.8, join_style='mitre').buffer(.4, join_style='mitre')):
            if p.geom_type != 'Polygon' or p.area < mn: continue
            p = Polygon(p.exterior, [h for h in p.interiors if Polygon(h).area > mn * .6]).simplify(tol)
            for q in shapely.get_parts(p):
                if q.geom_type == 'Polygon' and q.area > mn: S.append((k, q))
    # Líneas
    G = collections.defaultdict(list); orillas = A.buffer(3) if not A.is_empty else A
    for i, t, g in o.lineas:
        if t.get('tunnel') in ('yes', 'culvert', 'building_passage', 'flooded') or not g.intersects(disco) or t.get('area') == 'yes': continue
        h = t.get('highway', ''); k = re.sub(r'_link$', '', h); r = t.get('railway')
        if k in ANCHO:
            if k == 'service' and (g.length < 45 or t.get('service') in ('driveway', 'parking_aisle', 'drive-through')): continue
            w = ANCHO[k] * (.7 if h.endswith('_link') else 1); n = numero(t.get('lanes'))
            if n and n > 2 and k in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary'): w = max(w, n * 3.2)
            G[1 if k in ('motorway', 'trunk', 'primary', 'secondary') else 3 if k == 'pedestrian' else 2, round(w / PASO)].append(g)
        elif r in ('rail', 'narrow_gauge') and t.get('covered') != 'yes' and not str(t.get('layer', '')).startswith('-'): G[4, 12].append(g)
        elif r in ('tram', 'light_rail', 'subway') and t.get('covered') != 'yes' and not str(t.get('layer', '')).startswith('-') and r != 'subway': G[5, 10].append(g)
        elif t.get('waterway') in ('river', 'canal', 'stream', 'ditch', 'drain'):
            if t['waterway'] in ('ditch', 'drain') or t.get('intermittent') == 'yes' and t['waterway'] == 'stream': continue
            g = g.difference(orillas)
            w = numero(t.get('width')) or {'river': 12, 'canal': 6, 'stream': 2.5}[t['waterway']]
            for q in shapely.get_parts(g):
                if q.length > 20: G[6, round(w / PASO)].append(q)
    N = []
    for (k, w), L in G.items():
        u = MultiLineString([q for g in L for q in shapely.get_parts(g.intersection(disco)) if q.geom_type == 'LineString' and q.length > 1] or [[(0, 0), (0, .1)]])
        if k == 4 and not dura.is_empty: u = u.difference(dura)
        u = linemerge(u) if u.geom_type == 'MultiLineString' else u
        for q in shapely.get_parts(u):
            if q.geom_type == 'LineString' and q.length > (6 if k != 4 else 12): N.append((k, w, q.simplify(.5 if k == 4 else .9)))
    return S, N, verde, A

def azar(*k):
    """Azar repetible a partir de enteros."""
    x = 0x811c9dc5
    for v in k: x = ((x ^ (int(v) & 0xffffffff)) * 0x01000193) & 0xffffffff; x ^= x >> 13
    return ((x * 0x5bd1e995 & 0xffffffff) ^ x >> 15 & 0xffff) / 4294967296 % 1

PALMAR = {'elx': .8, 'ali': .55, 'alm': .5, 'mal': .4, 'cad': .35, 'mur': .3, 'car': .4, 'hue': .3, 'alg': .35, 'jer': .25, 'sev': .15, 'vlc': .15, 'cas': .15, 'sag': .1, 'lor': .25, 'bcn': .06, 'tar': .2}
FRIAS = set('sor avi seg bur leo ter vit pam huc mir pal'.split())

def arboles(m, o, S, N, verde, edificado, dura, agua, tope):
    c = Point(m.centro); L = {}; reales = 0
    no = shapely.union_all([edificado.buffer(1.2), dura.buffer(1), agua]) ; shapely.prepare(no)
    def pon(x, y, h, f, r=2.6):
        k = (round(x / r), round(y / r))
        if k in L or math.hypot(x - c.x, y - c.y) > RADIO: return False
        p = Point(x, y)
        if no.intersects(p): return False
        L[k] = (x, y, h, f); return True
    pal = PALMAR.get(m.s['city'], 0)
    def forma(t, x, y, p=pal):
        g = ' '.join(str(t.get(k, '')) for k in ('genus', 'species', 'taxon', 'leaf_type', 'species:es', 'genus:es', 'type')).lower()
        if re.search(r'phoenix|washingtonia|palm|trachycarpus|chamaerops|syagrus', g): return 2
        if re.search(r'needle|cupressus|cedrus|picea|abies|cipr|populus nigra', g): return 1
        r = azar(x * 7, y * 7, 3)
        if g.strip(): return 0
        return 2 if r < p else 1 if r > (.8 if m.s['city'] in FRIAS else .93) else 0
    alto = lambda t, f, x, y, d=0: min(28, max(2.5, numero(t.get('height')) or (7 + 7 * azar(x * 11, y * 11, 5) if f != 1 else 8 + 8 * azar(x * 11, y * 11, 7)) - d))
    for i, t, g in o.nodos:
        if t.get('natural') == 'tree': f = forma(t, g.x, g.y); reales += pon(g.x, g.y, alto(t, f, g.x, g.y), f)
    for i, t, g in o.lineas:
        if t.get('natural') == 'tree_row':
            n = max(1, round(g.length / 8))
            for j in range(n + 1): p = g.interpolate(j / n, normalized=True); f = forma(t, i, i); reales += pon(p.x, p.y, alto(t, f, p.x, p.y), f)
    sembrados = 0
    # Paseos y avenidas: dos hileras; parques: retícula desordenada, más densa en los bosques.
    calles = shapely.union_all([g.buffer(w * PASO / 2 + .4) for k, w, g in N if k != 6]) if N else Polygon(); shapely.prepare(calles)
    ya = shapely.STRtree([Point(v[0], v[1]) for v in L.values()]) if L else None
    for (g, t) in verde:
        if t.get('landuse') == 'flowerbed': continue
        g = g.intersection(c.buffer(RADIO)); 
        if g.is_empty: continue
        paso = 7.5 if t.get('landuse') in ('forest',) or t.get('natural') == 'wood' else 11 if t.get('leisure') in ('park', 'garden') else 9 if t.get('landuse') == 'orchard' or t.get('natural') == 'scrub' else 19
        if ya is not None and g.area > 200 and len(ya.query(g, predicate='intersects')) > g.area / 260: continue        # ya están dibujados
        g = g.buffer(-1.5); shapely.prepare(g); x0, y0, x1, y1 = g.bounds if not g.is_empty else (0, 0, 0, 0)
        for a in range(math.floor(x0 / paso), math.ceil(x1 / paso)):
            for b in range(math.floor(y0 / paso), math.ceil(y1 / paso)):
                x, y = (a + .15 + .7 * azar(a, b, 1)) * paso, (b + .15 + .7 * azar(a, b, 2)) * paso; p = Point(x, y)
                if azar(a, b, 9) < .12 or not g.contains(p) or calles.intersects(p): continue
                mata = t.get('natural') == 'scrub' or t.get('leisure') == 'garden' and g.area < 500 and azar(a, b, 4) < .4
                f = 3 if mata else forma({}, x, y, pal if t.get('leisure') else 0)
                sembrados += pon(x, y, 2.5 if f == 3 else alto({}, f, x, y), f, paso * .5)
    if reales < 500:
        for k, w, g in N:
            if k not in (1, 3) or g.length < 40: continue
            d = w * PASO / 2 + 2.6
            for lado in (d, -d):
                h = g.offset_curve(lado)
                for q in shapely.get_parts(h):
                    n = int(q.length / 10)
                    for j in range(1, n):
                        p = q.interpolate(j / n, normalized=True)
                        if calles.intersects(p): continue
                        f = forma({}, round(g.length), 1, pal); sembrados += pon(p.x, p.y, alto({}, f, p.x, p.y, 2), f, 5)
    V = sorted(L.values(), key=lambda v: azar(v[0] * 4, v[1] * 4, 77) + math.hypot(v[0] - c.x, v[1] - c.y) / RADIO * .5)
    todos = len(V); V = V[:tope]
    k = len(V) / max(1, todos)
    return V, round(reales * k), round(sembrados * k)

# ============================================================== empaquetado
def morton(e, n):
    x, y = int((e + 2000) / 12), int((n + 2000) / 12); r = 0
    for i in range(12): r |= (x >> i & 1) << 2 * i | (y >> i & 1) << 2 * i + 1
    return r

class Columna:
    def __init__(self): self.b = bytearray(); self.x = self.y = 0
    def varint(self, v):
        while v > 127: self.b.append(v & 127 | 128); v >>= 7
        self.b.append(v)
    def punto(self, x, y):
        for d in (x - self.x, y - self.y): self.varint(d << 1 if d >= 0 else (-d << 1) - 1)
        self.x, self.y = x, y

def anillo(r, antihorario, c):
    a = np.rint(np.asarray(r.coords)[:-1] / PASO).astype(int); a = a[np.any(a != np.roll(a, 1, 0), 1)].tolist()
    if len(a) < 3: return None
    s = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(a, a[1:] + a[:1]))
    if not s: return None
    if (s > 0) != antihorario: a.reverse()
    k = min(range(len(a)), key=lambda i: abs(a[i][0] - c.x) + abs(a[i][1] - c.y) - (abs(a[i - 1][0] - a[i][0]) + abs(a[i - 1][1] - a[i][1])) * .5)
    return a[k:] + a[:k]

def empaquetar(cab, P, E, S, N, T):
    col = collections.defaultdict(Columna); o = sorted(range(len(P)), key=lambda i: morton(*P[i].centroid.coords[0])); donde = {}
    def poligono(pre, p):
        xy = col[pre + '.xy']; a = anillo(p.exterior, True, xy)
        if not a: return False
        L = [a]; [xy.punto(*v) for v in a]
        for h in p.interiors:
            b = anillo(h, False, xy)
            if b: L.append(b); [xy.punto(*v) for v in b]
        col[pre + '.anillos'].varint(len(L)); [col[pre + '.vertices'].varint(len(r)) for r in L]
        return True
    n = 0
    for i in o:
        if not poligono('ed', P[i]): continue
        e = E[i]; donde[i] = n; n += 1
        col['ed.uso'].b.append(e[2] | e[5] << 4); col['ed.marca'].b.append(bool(e[3]) | (2 if e[7] else 0) | (4 if e[8] else 0))
        col['ed.base'].varint(e[1]); col['ed.alero'].varint(max(e[0], e[1] + 4)); col['ed.tejado'].varint(e[6])
    ns = 0
    for k, p in sorted(S, key=lambda s: (s[0], morton(*s[1].centroid.coords[0]))):
        if poligono('sup', p): col['sup.tipo'].b.append(k); ns += 1
    nl = 0
    for k, w, g in sorted(N, key=lambda s: (s[0], s[1], morton(*s[2].coords[0]))):
        a = np.rint(np.asarray(g.coords) / PASO).astype(int).tolist(); a = [p for j, p in enumerate(a) if not j or p != a[j - 1]]
        if len(a) < 2: continue
        xy = col['lin.xy']
        if abs(a[-1][0] - xy.x) + abs(a[-1][1] - xy.y) < abs(a[0][0] - xy.x) + abs(a[0][1] - xy.y): a.reverse()
        [xy.punto(*p) for p in a]; col['lin.tipo'].b.append(k); col['lin.ancho'].varint(w); col['lin.vertices'].varint(len(a)); nl += 1
    for x, y, h, f in sorted(T, key=lambda v: morton(v[0], v[1])):
        col['arb.xy'].punto(round(x / PASO), round(y / PASO)); col['arb.forma'].b.append(min(63, round(h * 2)) | f << 6)
    cab['n'] = dict(edificios=n, superficies=ns, lineas=nl, arboles=len(T)); cuerpo = bytearray(); cab['columnas'] = {}
    for k in ('ed.uso', 'ed.marca', 'ed.base', 'ed.alero', 'ed.tejado', 'ed.anillos', 'ed.vertices', 'ed.xy', 'sup.tipo', 'sup.anillos', 'sup.vertices', 'sup.xy', 'lin.tipo', 'lin.ancho', 'lin.vertices', 'lin.xy', 'arb.xy', 'arb.forma'):
        b = col[k].b; cab['columnas'][k] = [len(cuerpo), len(b)]; cuerpo += b
    for s in cab['marcas']: s['edificio'] = donde.get(s['edificio'], -1)
    J = json.dumps(cab, ensure_ascii=False, separators=(',', ':')).encode()
    return gzip.compress(b'TFC1' + struct.pack('<I', len(J)) + J + bytes(cuerpo), 9, mtime=0)

# Niveles de detalle: superficie mínima, cuánto crece hacia el borde, tolerancia, margen de altura en la periferia, árboles, área mínima exenta
NIVELES = [(12, 0, 1.0, 0, 3000, 12), (12, 2, 1.25, 0, 2600, 12), (14, 4, 1.45, 1.6, 2300, 14), (16, 6, 1.7, 3.1, 2000, 18), (20, 8, 2.0, 3.1, 1700, 22), (26, 10, 2.3, 3.6, 1400, 26), (34, 12, 2.6, 6.2, 1200, 30), (45, 14, 3.0, 6.2, 1000, 36)]

def generar(code, detalle=False):
    t0 = time.time(); m = Marco(code); o = Osm(m)
    if not m.plano: m.rumbo = rumbo_osm(m, o)
    centro = Point(m.centro); dura, suave, edif = huella_estacion(m, o)
    piezas, cob = reunir(m, o); estimar(piezas); iglesias(piezas, o)
    piezas, quitados = recortar(piezas, dura, suave, edif, m)
    piezas = [p for p in piezas if p.pol.centroid.distance(centro) < RADIO + (min(60, .5 * p.alto) if p.alto > 40 else 0)]      # las torres del borde no se cortan
    tapado = shapely.union_all([dura, edif])
    marcas = senalados(o, m, tapado)
    arbol = shapely.STRtree([p.pol for p in piezas]) if piezas else None
    for j, s in enumerate(marcas, 1):
        s['alto'], s['est'] = s['h'], 0
        k = ALTURAS.get(s['t'].get('wikidata'))
        if s['g'].geom_type != 'Point' and arbol is not None:
            L = [piezas[i] for i in arbol.query(s['g'], predicate='intersects') if piezas[i].pol.intersection(s['g']).area > .5 * piezas[i].pol.area]
            if k and L:         # altura publicada: en una torre escala el conjunto; en un templo, solo el campanario
                mx = max(p.alto + p.sube for p in L); esbelta = lambda p: p.pol.area < .3 * s['g'].area and p.alto > .7 * mx
                if s['tipo'] in ('catedral', 'iglesia', 'castillo'):
                    for p in L:
                        if esbelta(p) and k > .8 * mx: p.alto, p.est, p.fuente = k - p.sube, False, 'publicada'
                elif .5 < k / mx < 2.5 or s['tipo'] == 'torre':
                    for p in L:
                        if p.alto > .55 * mx: p.alto, p.est, p.fuente = p.alto * k / mx, False, 'publicada'
            elif L and s['tipo'] == 'torre' and not s['h'] and re.match(r'(torre|campanario|torreón)\b', s['nombre'].lower()) and (s['t'].get('historic') or s['t'].get('man_made') == 'tower' or s['t'].get('heritage') or s['t'].get('wikidata')) and s['g'].area < 260 and max(p.alto for p in L) < 22:
                q = max(L, key=lambda p: p.pol.area); q.alto, q.est, q.fuente = min(40, max(16, 4.2 * math.sqrt(s['g'].area))), True, 'estimada'      # torre antigua sin medir: esbeltez típica
            if s['tipo'] in ('museo', 'teatro', 'mercado', 'ayuntamiento', 'monumento', 'estadio'):
                for p in L:
                    if p.est: p.alto = min(p.alto, 16)
            for p in L: p.marca = p.marca & ~255 | j
            if L: q = max(L, key=lambda p: p.alto); s['alto'], s['est'] = q.alto + q.sube, int(q.est)
            s['hay'] = bool(L)
        else: s['hay'] = False
        if k and not s['hay']: s['alto'], s['est'] = k, 0
        if not s['alto']: s['alto'], s['est'] = 9, 1
    F, D = caras(piezas) if piezas else ([], [])
    tope = TOPES.get(code, TOPE)
    for nivel, (mn, lejos, tol, dh, na, exenta) in enumerate(NIVELES):
        P, E = fundir(F, D, np.array(m.centro), mn, lejos, dh) if F else ([], [])
        if P:
            P = list(shapely.coverage_simplify(np.array(P, object), tol))
            V = [i for i, p in enumerate(P) if p.geom_type == 'Polygon' and p.area >= exenta * (1 + (lejos and .8 * p.centroid.distance(centro) / RADIO))]
            P, E = [P[i] for i in V], [E[i] for i in V]
            P = [Polygon(p.exterior, [h for h in p.interiors if Polygon(h).area > mn]) for p in P]
        E = [list(e) for e in E]; cubierta(P, E, m.s['city'] not in ('mad', 'bcn', 'vlc'))
        edificado = shapely.union_all(P) if P else Polygon()
        if nivel == 0: S, N, verde, agua = entorno(m, o, dura, edificado); T0 = arboles(m, o, S, N, verde, edificado, dura, agua, 9999)
        T = T0[0][:na]; k = len(T) / max(1, len(T0[0]))
        M = []; donde = shapely.STRtree(P) if P else None
        for j, s in enumerate(marcas, 1):
            i = [i for i, e in enumerate(E) if e[7] == j]
            if not i and donde is not None:          # su volumen se fundió con otro o viene de otra fuente: el que tenga debajo
                c = [int(q) for q in donde.query(s['g'].representative_point(), predicate='intersects') if not E[q][7]]
                if c: E[c[0]][7] = j; i = c
            b = max(i, key=lambda i: E[i][0] + E[i][6]) if i else -1
            if b < 0 and s['est'] and s['tipo'] not in ('puente', 'plaza-toros', 'estadio'): continue      # restos sin volumen: no se rotulan
            pt = P[b].representative_point() if b >= 0 else s['g'].representative_point()
            alto = (E[b][0] + E[b][6]) * PASO if b >= 0 else s['alto']
            M.append(dict(nombre=s['nombre'], tipo=s['tipo'], e=round(pt.x * 4) / 4, n=round(pt.y * 4) / 4, alto=round(alto, 1), edificio=b, est=int(bool(E[b][3])) if b >= 0 else s['est']))
        r = lambda v: {'lon': round(v[0], 7), 'lat': round(v[1], 7)}
        cab = dict(v=1, codigo=code, ciudad=m.s['city'], nombre=m.s['name'], ref={'lon': m.s['lon'], 'lat': m.s['lat']}, kx=round(m.kx, 4), kz=m.kz, paso=PASO, radio=RADIO,
                   marco=dict(origen=m.origen or r((m.s['lon'], m.s['lat'])), rumbo=m.rumbo, de='plano' if m.plano else 'osm'),
                   alturaMaxima=max((E[i][0] + E[i][6] for i in range(len(P))), default=0) * PASO, marcas=M, fecha=date.today().isoformat(),
                   fuentes=(['catastro'] if cob['catastro'] and m.s['city'] not in FORAL else []) + ([FORAL[m.s['city']]] if m.s['city'] in FORAL and cob['catastro'] else []) + ['osm'])
        b = empaquetar(cab, P, E, S, N, T)
        if len(b) <= tope: break
    fu = collections.Counter(e[4] for e in E); ar = collections.Counter()
    for p, e in zip(P, E): ar[e[3]] += p.area
    SALIDA.mkdir(parents=True, exist_ok=True); (SALIDA / (code + '.bin')).write_bytes(b)
    ficha = dict(archivo=code + '.bin', ciudad=m.s['city'], nombre=m.s['name'], bytes=len(b), edificios=len(P), vertices=sum(len(p.exterior.coords) - 1 + sum(len(h.coords) - 1 for h in p.interiors) for p in P),
                 reales=round(100 * sum(1 for e in E if not e[3]) / max(1, len(E))), realesSuperficie=round(100 * ar[False] / max(1, ar[False] + ar[True])),
                 fuentes=dict(fu), catastro=cob['catastro'], arboles=dict(osm=round(T0[1] * k), sembrados=round(T0[2] * k)), marco=cab['marco']['de'], osm=o.fecha, nivel=nivel, retirados=quitados)
    (FICHAS).mkdir(exist_ok=True); (FICHAS / (code + '.json')).write_text(json.dumps(ficha, ensure_ascii=False))
    print(code, m.s['name'], ficha['bytes'], 'B · nivel', nivel, '·', ficha['edificios'], 'edif ·', ficha['vertices'], 'vért ·', ficha['reales'], '% reales ·', dict(fu), '·', cab['n'], '·', round(time.time() - t0, 1), 's', flush=True)
    if detalle: print('  ', [(x['nombre'], x['tipo'], x['alto'], x['est'], x['edificio']) for x in cab['marcas']], flush=True)
    return ficha

LICENCIAS = {
    'catastro': dict(titulo='Dirección General del Catastro · servicio INSPIRE de edificios', url='https://www.catastro.hacienda.gob.es/webinspire/index.html', texto='Datos de la Sede Electrónica del Catastro transformados: se funden volúmenes de igual altura y se simplifica la planta. Alturas deducidas del número de plantas sobre rasante.'),
    'bizkaia': dict(titulo='Diputación Foral de Bizkaia · Catastro (INSPIRE)', url='https://geo.bizkaia.eus/', texto='Plantas sobre rasante por edificio.'),
    'gipuzkoa': dict(titulo='Diputación Foral de Gipuzkoa · Catastro (INSPIRE)', url='https://b5m.gipuzkoa.eus/', texto='Altura y plantas por edificio. Reutilización libre citando la autoría.'),
    'araba': dict(titulo='Diputación Foral de Álava · Catastro (INSPIRE)', url='https://geo.araba.eus/', texto='Altura y plantas por edificio.'),
    'navarra': dict(titulo='Gobierno de Navarra · IDENA', url='https://idena.navarra.es/', texto='CC BY 4.0. Edificaciones con altura.'),
    'osm': dict(titulo='© OpenStreetMap contributors', url='https://www.openstreetmap.org/copyright', texto='ODbL 1.0. Edificios sin dato catastral, alturas en metros, calles, vías, agua, parques, árboles y nombres.'),
    'wikidata': dict(titulo='Wikidata', url='https://www.wikidata.org/wiki/Property:P2048', texto='CC0. Altura publicada de algunas torres y monumentos.'),
    'conjunto': dict(titulo='Maqueta de ciudad', url='https://opendatacommons.org/licenses/odbl/1-0/', texto='Los ficheros .bin son una base de datos derivada de OpenStreetMap y de los catastros citados; se ofrecen bajo ODbL 1.0.')}

def indice():
    E = {}
    for f in sorted((FICHAS).glob('*.json')):
        if (SALIDA / (f.stem + '.bin')).exists(): E[f.stem] = json.loads(f.read_text())
    for a, b in VECINAS.items():
        if b in E: E[a] = dict(archivo=b + '.bin', igual=b)
    d = dict(v=1, fecha=date.today().isoformat(), radio=RADIO, licencias=LICENCIAS, estaciones=E)
    SALIDA.mkdir(parents=True, exist_ok=True); (SALIDA / 'indice.json').write_text(json.dumps(d, ensure_ascii=False, indent=1) + '\n')
    b = sum(v.get('bytes', 0) for v in E.values()); print(len(E), 'estaciones ·', round(b / 1e6, 2), 'MB ·', 'mayor', max(((v.get('bytes', 0), k) for k, v in E.items()), default=0))

if __name__ == '__main__':
    a = sys.argv[1:]
    if a != ['--indice']:
        for c in [x for x in a if not x.startswith('-')] or estaciones():
            if not ruta_osm(c).exists(): print(c, 'sin descargar'); continue
            try: generar(c, True)
            except Exception as e:
                import traceback; traceback.print_exc(); print('!!', c, repr(e)[:200], flush=True)
    indice()
