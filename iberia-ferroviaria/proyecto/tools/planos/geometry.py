"""Small metric scene schema for passenger stations.

+x points left looking in the direction of +z. +y is vertical. Bearings
are clockwise from true north. The origin is a recentered Renfe stop.
Only the orientation frame is shared with the renderer.
"""

import gzip
import json
import math
from pathlib import Path

from catalog import CENTRE_CORRECTIONS, OSM_LICENSE, OSM_NOTICE, STATIONS
from pnoa import pnoa_url
from shapely import affinity
from shapely.geometry import LineString, Polygon, box
from shapely.ops import unary_union

MINOR_ROADS = {"living_street", "service", "pedestrian", "unclassified"}
MAIN_ROADS = {"motorway", "primary", "secondary", "trunk", "tertiary", "residential", "busway", "road"}
ROADS = MAIN_ROADS | MINOR_ROADS | {s + "_link" for s in MAIN_ROADS}
URBAN_MASKS = ("halls", "roofs", "platforms")
OUT_FIELDS = "id city name lat lon tier source file codes".split()


def q(n, digits=2):
    k = round(n, digits)
    return int(k) if k == int(k) else k


def rotate(x, z, angle):
    a = math.radians(angle)
    return x * math.cos(a) + z * math.sin(a), z * math.cos(a) - x * math.sin(a)


def rect(x, z, w, d, level, angle=0):
    item = dict(x=q(x), z=q(z), w=q(w), d=q(d), level=level)
    if angle:
        item["angle"] = q(angle)
    return item


def shape(obj):
    x, z, w, d = (obj[k] for k in ("x", "z", "w", "d"))
    p = box(x - w / 2, z - d / 2, x + w / 2, z + d / 2)
    if obj.get("angle"):
        p = affinity.rotate(p, -obj["angle"])
    return p


def read_clip(work, code):
    with gzip.open(Path(work) / "raw" / (code + ".json.gz"), "rt") as f:
        return json.load(f)


def source(url, title, scope):
    return {"url": url, "title": title, "scope": scope}


def custom_url(slug):
    return "https://www.renfe.com/es/es/inspirate/estaciones/" + slug


def clip_parts(geom, kind):
    if geom.is_empty:
        return
    if geom.geom_type == kind:
        yield geom
    elif hasattr(geom, "geoms"):
        for g in geom.geoms:
            yield from clip_parts(g, kind)


def quantize(coords, precision=0):
    result = []
    for x, z in coords:
        p = [q(x, precision), q(z, precision)]
        if not result or result[-1] != p:
            result.append(p)
    return result


class Scene:
    def __init__(self, code, clip, bearing, style="modern", kind="through", tier="rail", center=(0, 0), name=None):
        self.clip = clip
        self.stop = s = STATIONS[code]
        self.center = center
        self.bearing = bearing
        self.dx = 111320 * math.cos(math.radians(s["lat"]))
        self.dz = 111050
        self.c = math.cos(math.radians(bearing))
        self.s = math.sin(math.radians(bearing))
        self.osm = f"https://www.openstreetmap.org/#map=18/{s['lat']:.6f}/{s['lon']:.6f}"
        self.scene = dict(
            id=code,
            city=s["city"],
            codes=s["codes"],
            name=name or s["name"],
            lat=s["lat"],
            lon=s["lon"],
            file=code + ".json",
            source=self.osm,
            tier=tier,
            sources=[],
            notes="",
            bearing=q(bearing),
            kind=kind,
            style=style,
            levels=[],
            tracks=[],
            platforms=[],
            halls=[],
            roofs=[],
            features=[],
        )
        self.entries = []
        # Translate the authoring co-ordinates (station stop) only on export.
        self.origin = self.unproject(*center)

    def project(self, lon, lat):
        east, north = (lon - self.stop["lon"]) * self.dx, (lat - self.stop["lat"]) * self.dz
        return -east * self.c + north * self.s, east * self.s + north * self.c

    def unproject(self, x, z):
        east, north = -x * self.c + z * self.s, x * self.s + z * self.c
        return dict(lon=q(self.stop["lon"] + east / self.dx, 7), lat=q(self.stop["lat"] + north / self.dz, 7))

    def cite(self, url, title, scope, primary=False):
        self.scene["sources"].append(source(url, title, scope))
        if primary:
            self.scene["source"] = url

    def level(self, id, name, y):
        self.scene["levels"].append(dict(id=id, name=name, y=q(y)))

    def track(self, n, x, z0, z1, level="P0", type="ld", through=None, **kwargs):
        if through is None:
            through = self.scene["kind"] != "terminus"
        self.scene["tracks"].append(
            dict(n=str(n), x=q(x), z0=q(z0), z1=q(z1), level=level, type=type, through=through, **kwargs)
        )

    def platform(self, tracks, x, z, w, d, level="P0", **kwargs):
        self.scene["platforms"].append(dict(tracks=list(map(str, tracks)), **rect(x, z, w, d, level), **kwargs))

    def hall(self, name, x, z, w, d, h, level="P0", style=None, angle=0, **kwargs):
        self.scene["halls"].append(
            dict(name=name, **rect(x, z, w, d, level, angle), h=q(h), style=style or self.scene["style"], **kwargs)
        )

    def roof(self, x, z, w, d, h, level="P0", style="canopy", angle=0, **kwargs):
        self.scene["roofs"].append(dict(**rect(x, z, w, d, level, angle), h=q(h), style=style, **kwargs))

    def feature(self, kind, name, x, z, w, d, level="P0", to=None, angle=0, **kwargs):
        obj = dict(kind=kind, name=name, **rect(x, z, w, d, level, angle), **kwargs)
        if to is not None:
            obj["to"] = to
        self.scene["features"].append(obj)

    def platform_between(self, a, b, z0, z1, gap=1.68, **kwargs):
        rails = {t["n"]: t for t in self.scene["tracks"]}
        t, u = rails[str(a)], rails[str(b)]
        x, y = t["x"], u["x"]
        self.platform([a, b], (x + y) / 2, (z0 + z1) / 2, abs(x - y) - 2 * gap, z1 - z0, t["level"], **kwargs)

    def export(self, urban=True):
        data = self.scene
        data["origin"] = self.origin
        data["attribution"] = OSM_NOTICE
        data["license"] = OSM_LICENSE
        if not any(r["url"] == self.osm for r in data["sources"]):
            self.cite(
                self.osm,
                OSM_NOTICE,
                "Plano de vías, andenes, edificios y entorno. Geometría simplificada para la simulación.",
            )
        meta = self.clip["data"]
        self.cite(
            meta["url"],
            "Geofabrik · " + meta["region"].replace("-", " ").title(),
            "Extracto regional de OpenStreetMap · " + str(meta["timestamp"])[:10],
        )
        self.cite(
            pnoa_url(data["id"]),
            "IGN y CNIG · PNOA Máxima Actualidad",
            "Ortofoto de contraste para el emplazamiento y la huella de las edificaciones. CC BY 4.0.",
        )
        feed = self.stop["gtfs"]
        description = "Código, nombre y punto de parada según Renfe."
        if data["id"] in CENTRE_CORRECTIONS:
            node = CENTRE_CORRECTIONS[data["id"]][2]
            self.cite(
                "https://www.openstreetmap.org/node/" + str(node),
                "OpenStreetMap · punto de parada",
                "Se utiliza el centro de los andenes de la misma referencia Adif por el desplazamiento del punto GTFS.",
            )
            description = "Código y nombre según Renfe. Punto de parada ajustado a los andenes."
        title = "Renfe · GTFS " + ("Cercanías" if "CER" in feed["url"] else "AV, larga y media distancia")
        self.cite(feed["url"], title, description + " " + feed["generated"] + " · CC BY 4.0.")
        offx, offz = self.center
        for key in ("tracks", "halls", "roofs", "platforms", "features", "rooms"):
            for r in data.get(key, ()):
                if "x" in r:
                    r["x"] = q(r["x"] - offx)
                for k in ("z", "z0", "z1"):
                    if k in r:
                        r[k] = q(r[k] - offz)
                if "points" in r:
                    r["points"] = [[q(x - offx), q(z - offz)] for x, z in r["points"]]
        if urban:
            data["urban"] = self.city_map()
        return data

    def city_map(self):
        """Generate a light 2D context in the same frame as the station.

        Avoid extruding the town. Simplify contiguous building parcels into
        silhouettes. Keep individual streets and the railway approaches.
        """
        blocks = []
        greens = []
        water = []
        streets = []
        rails = []
        ox, oz = self.center
        masks = [shape(o) for k in URBAN_MASKS for o in self.scene[k]]
        masks.extend(box(t["x"] - 2, t["z0"], t["x"] + 2, t["z1"]) for t in self.scene["tracks"])
        mask = unary_union(masks).buffer(3, join_style="mitre") if masks else box(-4, -4, 4, 4)
        width = 620 if self.stop["priority"] == 0 else 480
        xmin, zmin, xmax, zmax = mask.bounds
        rx = max(width, abs(xmin) + 180, abs(xmax) + 180)
        rz = max(width, abs(zmin) + 210, abs(zmax) + 210)
        area = box(-rx, -rz, rx, rz)
        links = area.difference(mask)
        for i, t, points in self.clip["ways"]:
            highway = t.get("highway")
            railway = t.get("railway")
            closed = len(points) > 3 and points[0] == points[-1]
            kind = None
            if highway in ROADS and t.get("tunnel") != "yes" and t.get("area") != "yes":
                kind = "road"
            elif railway in ("rail", "narrow_gauge") and t.get("tunnel") != "yes":
                kind = "rail"
            elif closed:
                if t.get("building") and t["building"] not in ("roof", "train_station", "platform", "railway", "shed"):
                    kind = "footprint"
                elif (
                    t.get("landuse") in ("forest", "grass", "meadow", "village_green", "recreation_ground")
                    or t.get("leisure") in ("garden", "park")
                    or t.get("natural") in ("wood", "scrub", "grassland")
                ):
                    kind = "park"
                elif t.get("natural") == "water" or t.get("waterway") == "riverbank":
                    kind = "water"
            if not kind:
                continue
            local = []
            for lon, lat in points:
                x, z = self.project(lon, lat)
                local.append((x - ox, z - oz))
            if (
                all(x > rx for x, z in local)
                or all(x < -rx for x, z in local)
                or all(z > rz for x, z in local)
                or all(z < -rz for x, z in local)
            ):
                continue
            if kind in ("road", "rail"):
                l = LineString(local)
                if kind == "road" and highway == "service" and l.length < 35:
                    continue
                for piece in clip_parts(l.intersection(links), "LineString"):
                    if piece.length < 3:
                        continue
                    pts = quantize(piece.simplify(1 if kind == "road" else 0.45).coords, 0 if kind == "road" else 1)
                    if len(pts) < 2:
                        continue
                    if kind == "rail":
                        rails.append(pts)
                    else:
                        streets.append(dict(type=highway, points=pts))
                continue
            p = Polygon(local)
            if not p.is_valid:
                p = p.buffer(0)
            if p.area < 50:
                continue
            if kind == "footprint":
                if mask.intersection(p).area > 0.20 * p.area:
                    continue
                blocks.append(p)
            elif kind == "park":
                greens.append(p)
            else:
                water.append(p)

        def polygons(parts, minimum, merge=False):
            if not parts:
                return []
            layer = unary_union(parts)
            if merge:
                # Close narrow party-wall gaps, leave roads visible.
                layer = layer.buffer(0.45, join_style="mitre").buffer(-0.45, join_style="mitre")
            layer = layer.intersection(links)
            result = []
            for p in clip_parts(layer, "Polygon"):
                if p.area < minimum:
                    continue
                contour = p.simplify(1.7 if merge else 1.25).exterior
                # A round to whole metres may create a self-touching corner
                # on long, narrow strips. Retain decimal places for these.
                for precision in range(3):
                    pts = quantize(contour.coords, precision)
                    if len(pts) > 3 and Polygon(pts).is_valid:
                        result.append(pts)
                        break
            return result

        return dict(
            roads=streets,
            rails=rails,
            blocks=polygons(blocks, 180, True),
            parks=polygons(greens, 160),
            water=polygons(water, 80),
        )
