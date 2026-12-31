#!/usr/bin/env python3
"""Offline structural, geometry and provenance checks for the station atlas.

With --work, also match the cited IDs and gauges to the local OSM extracts.
Dimensional checks are regressions for a simulation, not safety calculations.
"""

import argparse
import json
import math
from collections import Counter
from pathlib import Path
from urllib.parse import urlparse

from catalog import OSM_LICENSE, OSM_NOTICE, OUT, STATIONS
from geometry import OUT_FIELDS, read_clip, shape
from shapely.geometry import LineString, Polygon, box

# Frozen survey outlines used by the detailed building models. Retain the
# known limits of rectangular envelopes explicitly. Any new mismatch fails.
LIMITS = {
    ("60000", "enlace en borde de planta"): 2,
    ("17000", "enlace en borde de planta"): 2,
    ("71801", "enlace en borde de planta"): 1,
    ("17000", "solape de galerías"): 2,
    ("79400", "ala sobre andén"): 2,
    ("03216", "galería sobre eje"): 1,
    ("54413", "galería sobre eje"): 2,
    ("03216", "eje junto al borde opuesto"): 1,
    ("65000", "borde discontinuo"): 1,
}


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def read(path):
    def number(x):
        n = float(x)
        require(math.isfinite(n), f"Coordenada no finita {x}")
        return n

    return json.loads(path.read_text(encoding="utf-8"), parse_float=number, parse_constant=number)


def check(d, row, work, limits):
    code = d["id"]

    def mark(reason):
        key = (code, reason)
        limits[key] += 1
        require(limits[key] <= LIMITS.get(key, 0), f"Incidencia geométrica nueva en {code} · {reason}")

    require(row == {k: d[k] for k in OUT_FIELDS}, "Diferencias con el índice")
    require(row["file"] == code + ".json" and code in d["codes"], "Fichero o código incorrecto")
    station = STATIONS[code]
    require(all(station[k] == d[k] for k in ("city", "lat", "lon", "codes")), "Punto de parada incompatible")
    require(0 <= d["bearing"] < 360 and d["tier"] in ("rail", "plan"), "Orientación o procedencia desconocida")
    require(d["license"] == OSM_LICENSE and d["attribution"] == OSM_NOTICE, "Falta atribución")
    urls = set()
    for item in d["sources"]:
        url = urlparse(item["url"])
        require(
            url.scheme in ("http", "https") and url.hostname and item["scope"] and item["title"], "Fuente incompleta"
        )
        urls.add(item["url"])
    require(d["source"] in urls and d["notes"] and station["gtfs"]["url"] in urls, "Falta procedencia primaria o GTFS")
    require(any("www.ign.es/wms-inspire/pnoa-ma" in u for u in urls), "Falta contraste PNOA")
    require(any("download.geofabrik.de/" in u for u in urls), "Falta procedencia de la cartografía")
    levels = {l["id"]: l["y"] for l in d["levels"]}
    tracks = {t["n"]: t for t in d["tracks"]}
    require(levels and len(levels) == len(d["levels"]), "Niveles repetidos")
    require(tracks and len(tracks) == len(d["tracks"]), "Vías repetidas")
    require(d["platforms"] and d["urban"]["roads"], "Falta andén o callejero")
    places = d["halls"] + d["platforms"]
    rects = places + d["roofs"] + d["features"]
    for r in rects:
        require(r["level"] in levels and min(r["w"], r["d"], r.get("h", 1)) > 0, "Recinto o cota inválidos")
    graph = {l: set() for l in levels}
    for f in d["features"]:
        if f.get("to"):
            a, b = f["level"], f["to"]
            require(b in levels and levels[a] < levels[b], "Enlace vertical incorrecto")
            graph[a].add(b)
            graph[b].add(a)
            for level in (a, b):
                if not any(shape(f).distance(shape(p)) < 1 for p in places if p["level"] == level):
                    mark("enlace en borde de planta")
    reached = {next(iter(levels))}
    for _ in levels:
        reached.update(set().union(*(graph[k] for k in reached)))
    require(reached == set(levels), "Planta aislada")
    for n, t in tracks.items():
        require(t["level"] in levels and t["z1"] > t["z0"], "Vía invertida o sin nivel")
        require(t.get("osmWay") and t.get("gauge") in (1668, 1435, 1000), f"Vía sin evidencia o ancho {n}")
        if t.get("passenger", True):
            require(any(n in p["tracks"] for p in d["platforms"]), "Vía de viajeros sin andén")
        train = box(t["x"] - 1.42, t["z0"], t["x"] + 1.42, t["z1"])
        for h in d["halls"]:
            if h["level"] == t["level"] and train.intersection(shape(h)).area > 2.9:
                mark("galería sobre eje")
        for p in d["platforms"]:
            if p["level"] == t["level"] and train.intersection(shape(p)).area > 1:
                mark("eje junto al borde opuesto")
    for j, p in enumerate(d["platforms"]):
        require(p["tracks"] and set(p["tracks"]) <= tracks.keys(), "Andén con vías desconocidas")
        for n in p["tracks"]:
            t = tracks[n]
            require(p["level"] == t["level"], "Vía y andén en plantas distintas")
            gap = abs(t["x"] - p["x"]) - p["w"] / 2
            if abs(gap - 1.68) > 0.4:
                mark("borde discontinuo")
            require(
                min(p["z"] + p["d"] / 2, t["z1"]) - max(p["z"] - p["d"] / 2, t["z0"]) >= 10,
                "Longitud de servicio insuficiente",
            )
        for u in d["platforms"][j + 1 :]:
            require(p["level"] != u["level"] or shape(p).intersection(shape(u)).area <= 1, "Andenes superpuestos")
        for h in d["halls"]:
            if p["level"] == h["level"] and shape(p).intersection(shape(h)).area > 0.08 * shape(p).area:
                mark("ala sobre andén")
    for j, h in enumerate(d["halls"]):
        for u in d["halls"][j + 1 :]:
            if h["level"] == u["level"] and shape(h).intersection(shape(u)).area > 0.15 * min(
                shape(u).area, shape(h).area
            ):
                mark("solape de galerías")
    for r in d.get("rooms", []):
        poly = Polygon(r["points"])
        require(poly.area > 0 and poly.is_valid and r["level"] in levels, "Polígono interior no válido")
        require(r.get("osmWay") or r.get("source") in urls, "Recinto sin referencia")
    for k in ("parks", "blocks", "water"):
        require(all(Polygon(poly).is_valid for poly in d["urban"][k]), f"Polígono inválido en {k}")
    for path in d["urban"]["rails"] + [r["points"] for r in d["urban"]["roads"]]:
        require(LineString(path).length > 0, "Línea del entorno vacía")
    if work:
        clip = read_clip(work, code)
        ways = {i: tags for i, tags, _ in clip["ways"]}
        for item in d["tracks"] + rects + d.get("rooms", []):
            if item.get("osmWay"):
                require(item["osmWay"] in ways, f"Elemento sin respaldo {item['osmWay']}")
        for t in tracks.values():
            src = t.get("gaugeFromWay", t["osmWay"])
            tag = ways[src].get("gauge", "")
            require(str(t["gauge"]) in tag, f"Ancho de la vía {t['n']} discrepante con {src} ({tag})")


def verify(out, work):
    index = read(out / "index.json")
    require([r["id"] for r in index] == list(STATIONS), "Cobertura u orden de catálogo incorrectos")
    require({p.stem for p in out.glob("*.json")} == set(STATIONS) | {"index"}, "Faltan fichas o hay fichas huérfanas")
    stats, limits = Counter(), Counter()
    for row in index:
        try:
            d = read(out / row["file"])
            check(d, row, work, limits)
        except Exception as exc:
            raise ValueError(f"{row['id']} · {exc}") from exc
        for key in ("tracks", "platforms", "features", "rooms", "levels"):
            stats[key] += len(d.get(key, []))
        stats[d["tier"]] += 1
    for (code, reason), total in sorted(limits.items()):
        print(f"Aviso {code} · {reason} × {total}")
    print(
        f"{len(index)} estaciones en {len({r['city'] for r in index})} ciudades, {stats['plan']} con planta o recorrido de viajeros"
    )
    print(
        f"{stats['levels']} niveles, {stats['tracks']} vías, {stats['platforms']} andenes, {stats['features']} elementos y {stats['rooms']} recintos y galerías"
    )


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--out", type=Path, default=OUT)
    ap.add_argument("--work", type=Path)
    args = ap.parse_args()
    verify(args.out, args.work)
