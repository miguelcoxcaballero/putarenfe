"""Find supporting map objects for each hand-drawn track and platform.

The game uses straight, shortened representations of the boarding area.
OSM ways can be split at tiles, switches, signals or changes in coverage.
Use several cross-sections, not endpoints, and cite one representative way.
Never transfer a track gauge from a line merely running near the station.
"""

import re
from collections import defaultdict

# A single section is the most reliable cross-check in a fan of diverging
# tracks and in the two different alignments used by the stations in Girona.
# Distances are local z offsets from the original point before centring.
OBSERVATIONS = {
    "60000": {None: 166},
    "51003": {None: -25},
    "15100": {None: 140},
    "60911": {None: 81, **{str(n): 104 for n in range(1, 8)}},
    "71500": {"3": 65, "5": 65},
    "79300": {None: -95, **{str(n): 0 for n in range(11, 15)}},
    "51407": {None: 55},
    "06006": {None: 0},
}


def sections(points, samples):
    """Yield intersections with the requested transverse sections."""
    for (x, z), (x2, z2) in zip(points, points[1:]):
        if z > z2:
            x, x2, z, z2 = x2, x, z2, z
        if z2 - z < 0.01:
            continue
        slope = (x2 - x) / (z2 - z)
        for t in samples:
            if z <= t < z2:
                yield t, x + slope * (t - z)


def candidates(scene):
    rails = []
    platforms = []
    for i, tag, points in scene.clip["ways"]:
        kind = tag.get("railway")
        if (
            kind in ("rail", "narrow_gauge", "disused", "construction", "abandoned")
            or tag.get("disused:railway") == "rail"
        ):
            target = rails
        elif kind == "platform" or tag.get("public_transport") == "platform" and tag.get("train") == "yes":
            target = platforms
        else:
            continue
        pts = [scene.project(*p) for p in points]
        if len(pts) < 2:
            continue
        x, z = zip(*pts)
        target.append((i, tag, pts, min(x), min(z), max(x), max(z)))
    return rails, platforms


def gauge(tag):
    return sorted({int(k) for k in re.findall(r"\b(?:1000|1435|1668)\b", tag.get("gauge", ""))})


def stations_along(z0, z1):
    return [z0 + (z1 - z0) * i / 20 for i in range(2, 19)]


def labels(tag):
    return set(re.findall(r"[0-9]+[A-Z]?", (tag.get("railway:track_ref") or "").upper()))


def match_track(track, rails, observations):
    """Reject short incidental crossings. Favor agreement with mapped labels."""
    x, z0, z1 = (track[k] for k in ("x", "z0", "z1"))
    ss = stations_along(z0, z1)
    observed = observations.get(track["n"], observations.get(None))
    matches = []
    for i, tag, points, left, back, right, front in rails:
        if left > x + 2.5 or right < x - 2.5 or back >= z1 or front <= z0:
            continue
        if tag.get("railway") in ("disused", "abandoned") and not track.get("historical"):
            continue
        if tag.get("railway") == "construction" and track.get("historical"):
            continue
        if observed is not None and z0 <= observed <= z1:
            distance = min((abs(x - xp) for _, xp in sections(points, [observed])), default=10)
            if distance < 1.6:
                matches.append((100 - distance, i, tag, 1, distance))
                continue
        hits = [abs(x - xp) for z, xp in sections(points, ss) if abs(x - xp) <= 2.5]
        if len(hits) < 2:
            continue
        err = sum(hits) / len(hits)
        named = track["n"] in labels(tag)
        if err > 1.65 and not named:
            continue
        score = len(hits) / (1 + err) + (2 if named else 0)
        matches.append((score, i, tag, len(hits), err))
    matches.sort(reverse=True, key=lambda v: v[:2])
    return matches


def match_platform(p, platforms):
    """Overlap between the outline and representative points inside it."""
    x, z, w, d = (p[k] for k in ("x", "z", "w", "d"))
    ss = stations_along(z - d / 2, z + d / 2)
    scores = []
    for i, tag, points, left, back, right, front in platforms:
        if left > x + w / 2 or right < x - w / 2 or back >= ss[-1] or front <= ss[0]:
            continue
        if points[0] != points[-1]:
            continue
        xs = defaultdict(list)
        for t, xp in sections(points, ss):
            xs[t].append(xp)
        score = 0
        for row in xs.values():
            row.sort()
            for a, b in zip(row[0::2], row[1::2]):
                overlap = max(0, min(x + w / 2, b) - max(x - w / 2, a))
                score += overlap / w
        if score > 2.5:
            scores.append((score, i))
    if scores:
        p["osmWay"] = max(scores)[1]


def connected_gauge(i, rails):
    # A track without a gauge tag may be a short passing loop bounded
    # by two parts of the same line. Require known and equal gauges at
    # both ends, and link the way where this information was observed.
    pts = next(pts for j, tag, pts, *_ in rails if j == i)
    connected = {}
    for end in (pts[0], pts[-1]):
        at_end = {j: gauge(tag) for j, tag, path, *_ in rails if j != i and end in path and gauge(tag)}
        if not at_end:
            return None
        connected.update(at_end)
    values = set(tuple(v) for v in connected.values())
    if len(values) != 1:
        return None
    return min(connected), connected[min(connected)]


def trace(scene):
    rails, platforms = candidates(scene)
    used = set()
    observations = OBSERVATIONS.get(scene.scene["id"], {})
    by_track = [(match_track(track, rails, observations), track) for track in scene.scene["tracks"]]
    by_track.sort(key=lambda pair: pair[0][0][0] if pair[0] else 0, reverse=True)
    for matches, track in by_track:
        for score, i, tag, hits, err in matches:
            if i in used:
                continue
            track["osmWay"] = i
            used.add(i)
            widths = gauge(tag)
            if not widths:
                us = connected_gauge(i, rails)
                if us:
                    track["gaugeFromWay"], widths = us
            if widths:
                track["gauge"] = max(widths)
                if len(widths) > 1:
                    track["gauges"] = widths
            break
    for p in scene.scene["platforms"]:
        match_platform(p, platforms)
    return by_track
