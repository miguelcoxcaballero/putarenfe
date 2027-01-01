"""Public railway plan measurements and common three-dimensional conventions.

The station-specific observations are in regional Python modules. A "side"
platform has the signed width of its rectangle, with sign indicating which
side of the rail it occupies. An "island" platform is delimited by two axes.
All distances are measured along local station axes, never screen pixels.
"""

import math
from dataclasses import dataclass, field

from geometry import Scene, q, rotate


@dataclass(frozen=True)
class Platform:
    tracks: tuple
    start: float
    end: float
    width: float = 0


def side(n, start, end, width):
    return Platform((str(n),), start, end, width)


def island(a, b, start, end):
    return Platform((str(a), str(b)), start, end)


@dataclass(frozen=True)
class Plan:
    bearing: float
    axes: dict
    platforms: list
    building: tuple | None = None
    kind: str = "through"
    arrangement: str = "side"
    style: str = "modern"
    service: str = "md"
    services: dict = field(default_factory=dict)
    # Station attributes observed in rail plans, architectural plans or guides.
    passage: float | None = None
    level_gap: float = 7
    roof: str | None = "canopy"
    roofs: tuple = ()
    # The limits of the mapped rail section when different from platform length.
    spans: dict = field(default_factory=dict)
    extras: tuple = ()
    sources: tuple = ()
    features: tuple = ()
    # What is established by the sources and what remains an interpretation.
    notes: str = ""
    mapped_numbers: bool = False
    inferred: bool = False
    historical: bool = False
    projected: bool = False
    track_flags: dict = field(default_factory=dict)
    tier: str = "rail"
    name: str | None = None
    public_entry: tuple | None = None
    stair_angle: float = 0

    def __call__(self, code, clip):
        axes = {str(k): x for k, x in self.axes.items()}
        z_min = min(a.start for a in self.platforms)
        z_max = max(a.end for a in self.platforms)
        span = {str(k): v for k, v in self.spans.items()}
        typ = {str(k): v for k, v in self.services.items()}
        p = Scene(code, clip, self.bearing, self.style, self.kind, self.tier, name=self.name)
        note = []
        if self.historical:
            p.scene["historical"] = True
        if self.projected:
            p.scene["projected"] = True
        if self.notes:
            note.append(self.notes)
        if self.tier != "plan":
            note.append("Plano ferroviario simplificado. Se muestran las vías del entorno de viajeros.")
        if self.inferred:
            note.append("La forma de los andenes se ha estimado a partir del trazado y de los accesos cartografiados.")
        if not self.mapped_numbers:
            note.append("Numeración de vías orientativa para la partida.")
        note.append("Alturas, mobiliario y servicios interiores aproximados.")
        p.scene["notes"] = " ".join(note)
        for url, title, scope in self.sources:
            p.cite(url, title, scope, primary=self.tier == "plan" and not p.scene["sources"])
        if self.arrangement == "above":
            platform_level = "N1"
            p.level("N1", "Andenes", -self.level_gap)
            p.level("P0", "Vestíbulo", 0)
        elif self.arrangement == "below":
            platform_level = "P1"
            p.level("P0", "Vestíbulo", 0)
            p.level("P1", "Andenes", self.level_gap)
        else:
            platform_level = "P0"
            if self.passage is not None:
                p.level("N1", "Paso entre andenes", -4.1)
            p.level("P0", "Vestíbulo y andenes" if self.building else "Andenes", 0)
        for n, x in axes.items():
            parents = [a for a in self.platforms if n in a.tracks]
            z0 = min((a.start for a in parents), default=z_min)
            z1 = max((a.end for a in parents), default=z_max)
            through = self.kind != "terminus"
            start = z0 - 16 if through else z0 + 4
            end = z1 + 14
            if n in span:
                start, end = span[n][:2]
                if len(span[n]) > 2:
                    through = span[n][2]
            kwargs = {} if parents else {"passenger": False}
            if self.historical:
                kwargs["historical"] = True
            if self.projected:
                kwargs["projected"] = True
            kwargs.update(self.track_flags.get(n, {}))
            p.track(n, x, start, end, platform_level, typ.get(n, self.service), through, **kwargs)
        for a in self.platforms:
            if len(a.tracks) == 2:
                p.platform_between(*a.tracks, a.start, a.end)
            else:
                x = axes[a.tracks[0]] + math.copysign(1.68 + abs(a.width) / 2, a.width)
                p.platform(a.tracks, x, (a.start + a.end) / 2, abs(a.width), a.end - a.start, platform_level)
        if self.building:
            x, z, w, d, h, *rot = self.building
            angle = rot[0] if rot else 0
            title = "Edificio de viajeros" if self.style == "classic" else "Vestíbulo"
            p.hall(title, x, z, w, d, h, "P0", self.style, angle)
            if self.public_entry:
                ex, ez, face = self.public_entry
            else:
                if self.kind == "terminus":
                    ex, ez = rotate(0, -d / 2, angle)
                    face = angle
                else:
                    mid = (max(axes.values()) + min(axes.values())) / 2
                    side = 1 if x > mid else -1
                    ex, ez = rotate(side * w / 2, 0, angle)
                    face = angle - 90 * side
                ex += x
                ez += z
            p.feature("entry", "Acceso principal", ex, ez, max(2.5, min(9, min(w, d) * 0.38)), 1.6, angle=face)
        for extra in self.extras:
            p.hall(*extra)
        if self.roofs:
            for roof in self.roofs:
                p.roof(*roof)
        elif self.roof:
            for a in p.scene["platforms"]:
                if self.arrangement == "above":
                    # A shallow slab only over the part outside a surface hall.
                    if self.building:
                        x, z, w, d, h, *rot = self.building
                        for z0, z1 in ((a["z"] - a["d"] / 2, z - d / 2), (z + d / 2, a["z"] + a["d"] / 2)):
                            if z1 - z0 > 6:
                                p.roof(
                                    a["x"],
                                    (z0 + z1) / 2,
                                    a["w"] + 4,
                                    z1 - z0,
                                    self.level_gap - 0.25,
                                    platform_level,
                                    "slab",
                                )
                    continue
                z = self.building[1] if self.building else a["z"]
                cap = min(112 if self.service in ("ld", "av") else 68, a["d"] * 0.70)
                width = max(2.2, a["w"] - 0.3)
                c = max(a["z"] - (a["d"] - cap) / 2, min(a["z"] + (a["d"] - cap) / 2, z))
                p.roof(a["x"], c, width, cap, 5, platform_level, self.roof)
        if self.passage is not None:
            left = min(a["x"] for a in p.scene["platforms"])
            right = max(a["x"] for a in p.scene["platforms"])
            # The lift opens onto the same underground passage as the stairs.
            # Include its landing even if it is offset from the crossing axis.
            z0, z1 = self.passage - 3, self.passage + 3
            for f in self.features:
                if f[0] == "lift" and f[6:8] == ("N1", "P0") and abs(f[3] - self.passage) <= 8:
                    z0 = min(z0, f[3] - f[5] / 2 - 1.25)
                    z1 = max(z1, f[3] + f[5] / 2 + 1.25)
            p.hall(
                "Paso entre andenes", (left + right) / 2, (z0 + z1) / 2, right - left + 5, z1 - z0, 3.8, "N1", "modern"
            )
            for a in p.scene["platforms"]:
                p.feature("stairs", "Escaleras", a["x"], self.passage + 5, min(3.2, a["w"] - 0.35), 10, "N1", to="P0")
        elif self.arrangement in ("above", "below") and self.building:
            for a in p.scene["platforms"]:
                z = max(a["z"] - a["d"] / 2 + 10, min(a["z"] + a["d"] / 2 - 10, self.building[1]))
                upper, lower = ("P0", platform_level) if self.arrangement == "above" else (platform_level, "P0")
                p.feature("stairs", "Acceso al andén", a["x"], z, min(3.4, a["w"] - 0.35), 13, lower, to=upper, angle=self.stair_angle)
        for feature in self.features:
            p.feature(*feature)
        rects = p.scene["halls"] + p.scene["platforms"]
        x0 = min(r["x"] - r["w"] / 2 for r in rects)
        x1 = max(r["x"] + r["w"] / 2 for r in rects)
        z0 = min(r["z"] - r["d"] / 2 for r in rects)
        z1 = max(r["z"] + r["d"] / 2 for r in rects)
        p.center = q((x0 + x1) / 2), q((z0 + z1) / 2)
        p.origin = p.unproject(*p.center)
        return p
