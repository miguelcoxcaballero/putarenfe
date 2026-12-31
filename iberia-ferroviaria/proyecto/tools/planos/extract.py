#!/usr/bin/env python3
"""Clip public railway, station and map data from an OSM regional PBF.

Usage: python extract.py [region ...] --work DIR
DIR/osm/REGION.osm.pbf is a Geofabrik download. The intermediate outputs
belong outside the repository. No rendering, service tokens or live API.
"""

import argparse
import collections
import gzip
import json
import math
import time
from pathlib import Path

import osmium as osm
from catalog import REGIONS, STATIONS

# Restrict extraction to public transport, passenger navigation, architecture
# and ordinary map features. Non-public interiors are explicitly excluded.
KEYS = set(
    """highway railway railway:track_ref public_transport building building:part
landuse waterway natural leisure man_made entrance indoor amenity tourism
construction disused:railway abandoned:railway railway:position station shop
roof:shape""".split()
)
TAGS = KEYS | set(
    """layer level min_level max_level height min_height roof:height roof:direction
building:levels ref local_ref name name:es official_name railway:ref uic_ref ref:adif ref:renfe
gauge usage voltage electrified operator network service tunnel covered bridge conveying area
surface width passenger passenger_information_display public_transport:version train
tracks railway:platform_section railway:preferred_direction addr:street
foot access wheelchair location colour building:colour roof:colour""".split()
)
COLLECT_NODES = set("railway public_transport highway entrance indoor amenity tourism shop".split())
PUBLIC_NODE_TYPES = {
    "amenity": {
        "toilets",
        "ticket_office",
        "parking",
        "cafe",
        "restaurant",
        "bus_station",
        "taxi",
        "fast_food",
        "bicycle_parking",
        "fountain",
    },
    "highway": {"entrance", "elevator", "steps", "bus_stop"},
    "railway": {"station", "halt", "tram_stop", "platform", "buffer_stop", "subway_entrance", "stop"},
    "public_transport": {"station", "platform", "stop_position"},
    "tourism": {"information"},
}


def allow_node(tags):
    if any(tags.get(k) in allowed for k, allowed in PUBLIC_NODE_TYPES.items()):
        return True
    return any(k in tags for k in ("shop", "entrance", "indoor"))


def pack(region, work):
    start = time.monotonic()
    pbf = work / "osm" / (region + ".osm.pbf")
    out = work / "raw"
    out.mkdir(exist_ok=True, parents=True)
    osm_file = work / "osm" / (region + ".download")
    origin = "https://download.geofabrik.de/europe/spain/" + region + "/" + region + "-latest.osm.pbf"
    url = osm_file.read_text().split(" ")[0] if osm_file.exists() else origin
    fp = osm.FileProcessor(pbf).with_locations("sparse_mem_array").with_filter(osm.filter.KeyFilter(*sorted(KEYS)))
    timestamp = fp.header.get("osmosis_replication_timestamp")
    result = {}
    boxes = {}
    spatial = collections.defaultdict(list)
    anchors = {k: s for k, s in STATIONS.items() if s["region"] == region}
    for code, s in anchors.items():
        lon, lat = s["lon"], s["lat"]
        # Additional margin around official co-ordinates to tolerate shifted
        # rail alignments, station centres and terminal entrances.
        radius = 1300 if s["priority"] == 0 else 1050
        dx = radius / (111320 * math.cos(math.radians(lat)))
        dy = radius / 111050
        box = lon - dx, lat - dy, lon + dx, lat + dy
        boxes[code] = box
        for x in range(math.floor(box[0] * 40), math.floor(box[2] * 40) + 1):
            for y in range(math.floor(box[1] * 40), math.floor(box[3] * 40) + 1):
                spatial[x, y].append((code, *box))
        result[code] = dict(s=s, data={"url": url, "timestamp": timestamp, "region": region}, ways=[], nodes=[])
    count = 0
    stations = []
    for o in fp:
        is_node = o.is_node()
        if is_node:
            loc = o.location
        elif o.is_way() and len(o.nodes) > 1:
            loc = o.nodes[0].location
        else:
            continue
        if not loc.valid():
            continue
        x, y = loc.lon, loc.lat
        candidates = spatial.get((math.floor(x * 40), math.floor(y * 40)))
        # A long tunnel or through track may begin outside every clip. Use
        # its bounding box as a second spatial index for railway geometry.
        coords = None
        if not is_node and o.tags.get("railway") in (
            "rail",
            "narrow_gauge",
            "light_rail",
            "construction",
            "disused",
            "platform",
        ):
            coords = [(n.lon, n.lat) for n in o.nodes if n.location.valid()]
            if len(coords) < 2:
                continue
            lon, lat = zip(*coords)
            a, b, c, d = min(lon), min(lat), max(lon), max(lat)
            selected = [
                code
                for code, (west, south, east, north) in boxes.items()
                if a < east and c > west and b < north and d > south
            ]
        elif not candidates:
            if is_node and o.tags.get("railway") in ("station", "halt"):
                stations.append([o.id, x, y, {k: v for k, v in o.tags if k in TAGS}])
            continue
        else:
            selected = [
                code for code, west, south, east, north in candidates if west <= x <= east and south <= y <= north
            ]
        if not selected:
            continue
        tags = {k: v for k, v in o.tags if k in TAGS}
        if is_node and not allow_node(tags):
            continue
        if tags.get("access") in ("private", "no") and (
            "indoor" in tags or "entrance" in tags or "highway" in tags or is_node
        ):
            continue
        if not is_node and not any(k in tags for k in KEYS):
            continue
        if is_node:
            row = [o.id, tags, x, y]
            if tags.get("railway") in ("station", "halt"):
                stations.append([o.id, x, y, tags])
            for code in selected:
                result[code]["nodes"].append(row)
        else:
            if coords is None:
                coords = [(n.lon, n.lat) for n in o.nodes if n.location.valid()]
            if len(coords) < 2:
                continue
            row = [o.id, tags, coords]
            for code in selected:
                result[code]["ways"].append(row)
        count += 1
    for code, data in result.items():
        tmp = out / (code + ".part.gz")
        with gzip.open(tmp, "wt", compresslevel=2) as f:
            json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        tmp.replace(out / (code + ".json.gz"))
    (out / (region + "-stations.json")).write_text(json.dumps(stations, ensure_ascii=False))
    print(region, len(result), "stops", count, "objects", round(time.monotonic() - start, 1), "s", flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("regions", nargs="*")
    ap.add_argument("--work", type=Path, default=Path.cwd())
    args = ap.parse_args()
    for region in args.regions or REGIONS:
        pack(region, args.work)
