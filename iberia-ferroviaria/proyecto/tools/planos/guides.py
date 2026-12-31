"""Station maps transcribed from the dated OSM extracts and cited sources.

Axes use the station point as temporary origin. Platform start and end values
are local coordinates in metres. The scene exporter recentres the model.
See docs/PLANOS.md for geographic provenance and licence.
"""

import aragon
import asturias
import cantabrian
import castile
import catalan
import central
import east
import north
import south
import terminals
import west

PLANS = {}
for region in (north, east, central, terminals, catalan, aragon, south, castile, asturias, cantabrian, west):
    duplicates = PLANS.keys() & region.PLANS.keys()
    if duplicates:
        raise ValueError(f"Códigos repetidos {sorted(duplicates)}")
    PLANS.update(region.PLANS)
