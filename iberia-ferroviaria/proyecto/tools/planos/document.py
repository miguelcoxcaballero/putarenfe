#!/usr/bin/env python3
"""Regenerate the station catalogue at the bottom of docs/PLANOS.md."""

import argparse
import json
from collections import Counter

from catalog import DIST, OUT

DOC = DIST.parents[1] / "docs" / "PLANOS.md"
HEADING = "## Catálogo de estaciones"
# Some of the original plans predate the optional planKind discriminator.
PRIMARY = {
    "60000": "Arquitectura",
    "18000": "Arquitectura",
    "17000": "Interior",
    "71801": "Esquema",
    "71500": "Viajeros",
    "78400": "Viajeros",
    "51003": "Arquitectura",
    "04040": "Arquitectura",
    "30100": "Comercios",
    "54413": "Comercios",
    "05451": "Interior",
    "81100": "Intercambio",
}
DETAIL = {
    "architecture": "Arquitectura",
    "indoor": "Interior",
    "interchange": "Intercambio",
    "historical": "Archivo",
    "existing": "Preexistencia",
    "scheme": "Esquema",
    "circulation": "Recorridos",
    "access": "Accesos",
}


def category(d):
    if d.get("planKind"):
        return DETAIL[d["planKind"]]
    if d["tier"] == "rail":
        return "Vías"
    return PRIMARY[d["id"]]


def entry(d):
    label = d["name"].replace("|", "·")
    id = d["id"]
    city = d["city"]
    point = f"{d['lat']:.6f}, {d['lon']:.6f}"
    plan = f"[{category(d)}](<{d['source']}>)"
    evidence = f"[{id}](../proyecto/dist/estaciones/planos/{id}.json)"
    numbers = " / ".join(str(len(d[k])) for k in ("levels", "tracks", "platforms"))
    notes = d["notes"].replace("|", "·")
    return f"| {evidence} | {label} · {city} | {point} | {plan} | {numbers} | {notes} |"


def catalogue():
    index = json.loads((OUT / "index.json").read_text())
    rows = [json.loads((OUT / r["file"]).read_text()) for r in index]
    count = Counter(d["tier"] for d in rows)
    measurements = [
        (k, sum(len(d.get(k, [])) for d in rows)) for k in ("levels", "tracks", "platforms", "features", "rooms")
    ]
    levels, tracks, platforms, features, rooms = [n for _, n in measurements]
    lines = [
        HEADING,
        "",
        f"Hay **{len(rows)} estaciones en {len({d['city'] for d in rows})} ciudades**. "
        f"{sum(len(d['levels']) > 1 for d in rows)} estaciones tienen varios niveles. El conjunto contiene "
        f"{levels} niveles, {tracks} vías, {platforms} andenes, {features} elementos de servicio y "
        f"{rooms} contornos de espacios de viajeros, incluidas las galerías de ancho estimado.",
        "",
        f"En {count['plan']} casos se ha usado una planta, un esquema de distribución o una red de recorridos interiores. "
        f"Las otras {count['rail']} fichas parten de un plano ferroviario. "
        f"{sum(d.get('planKind') == 'access' for d in rows)} de estas últimas incluyen además algún acceso o paso medido.",
        "",
        "El código abre la ficha de datos con todas sus referencias. La columna fuente abre la referencia principal de la planta. "
        "Las cantidades se refieren a los elementos de la simulación, incluidas las vías sin servicio.",
        "",
        "| Código | Estación y nodo | Latitud, longitud | Fuente | Niveles / vías / andenes | Alcance y límites |",
        "|---|---|---|---|---|---|",
    ]
    lines.extend(entry(d) for d in rows)
    return "\n".join(lines) + "\n"


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()
    original = DOC.read_text()
    result = original.partition(HEADING)[0].rstrip() + "\n\n" + catalogue()
    if args.check:
        if result != original:
            raise SystemExit("El catálogo de estaciones necesita actualizarse.")
    else:
        DOC.write_text(result)
