"""Station maps transcribed from the dated OSM extracts and cited sources.

Axes use the station point as temporary origin. Platform start and end values
are local coordinates, not route kilometre posts. The scene exporter recentres
the model. See docs/PLANOS.md for geographic provenance and licence.
"""
from railplan import Plan,side,island

PLANS={}

import north
PLANS.update(north.PLANS)

import east
PLANS.update(east.PLANS)

import central
PLANS.update(central.PLANS)

import terminals
PLANS.update(terminals.PLANS)

import catalan
PLANS.update(catalan.PLANS)

import aragon
PLANS.update(aragon.PLANS)

import south
PLANS.update(south.PLANS)

import castile
PLANS.update(castile.PLANS)

import asturias
PLANS.update(asturias.PLANS)

import cantabrian
PLANS.update(cantabrian.PLANS)

import west
PLANS.update(west.PLANS)
