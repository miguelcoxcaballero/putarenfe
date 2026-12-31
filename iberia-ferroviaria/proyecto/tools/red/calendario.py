"""Calendario GTFS común. Conserva los índices de estación y tren en las tres
fechas de la versión 7. Las circulaciones idénticas se almacenan una sola vez.

python tools/red/calendario.py /ruta/google_transit.zip /ruta/fomento_transit.zip
"""
import sys
import hashlib
import json
import gzip
from collections import Counter
from datetime import date, timedelta
from pathlib import Path
from zipfile import ZipFile

TOOLS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(TOOLS))
from import_renfe import read, calendar, minutes

DIST = TOOLS.parent / "dist"
OUT = DIST / "red" / "atlas" / "calendario.bin"
FIRST, LAST = date(2026, 12, 29), date(2027, 1, 24)


def pack(infiles):
    with open(DIST / 'assets' / 'renfe.json', encoding='utf-8') as f:
        base = json.load(f)
    dates = list(base["dates"])
    for delta in range(1 + (LAST - FIRST).days):
        iso = (FIRST + timedelta(days=delta)).isoformat()
        if iso not in dates:
            dates.append(iso)
    days = [d.replace('-', '') for d in dates]
    sources, stations = base['sources'], base['stations']
    ids = {s[0]: i for i, s in enumerate(stations)}
    templates, lookup, daily = [], {}, [[] for _ in dates]
    for local, filename in enumerate(infiles):
        source = sources[local]
        with open(filename, 'rb') as binary:
            if hashlib.file_digest(binary, 'sha256').hexdigest() != source['sha256']:
                raise ValueError(f'La huella de {filename} difiere del lote original')
        with ZipFile(filename) as z:
            valid = calendar(z, days)
            services = {k: [i for i, rows in enumerate(valid) if rows.get(k)]
                        for k in set().union(*(row.keys() for row in valid))}
            routes = {r['route_id']: r['route_short_name'] for r in read(z, 'routes')}
            stops = {r['stop_id']: r for r in read(z, 'stops')}
            trips = {}
            for row in read(z, 'trips'):
                active = services.get(row['service_id'])
                if active:
                    number = row.get("trip_short_name") or row.get("block_id", "")[-5:]
                    trips[row['trip_id']] = [active, routes[row['route_id']], number, bytearray()]
            # Las secuencias pueden venir desordenadas. Un empaquetado fijo evita
            # retener millones de tuplas vivas de Cercanías.
            from struct import Struct
            record = Struct('<IHHHB')
            clock = {}
            for r in read(z, 'stop_times'):
                trip = trips.get(r['trip_id'])
                if trip is None:
                    continue
                code = r['stop_id']
                if code not in ids:
                    stop = stops[code]
                    ids[code] = len(stations)
                    stations.append([code, stop['stop_name'], round(float(stop['stop_lon']), 5),
                                     round(float(stop['stop_lat']), 5)])
                at, leave = r['arrival_time'], r['departure_time']
                if at not in clock:
                    clock[at] = minutes(at)
                if leave not in clock:
                    clock[leave] = minutes(leave)
                flags = (r.get("pickup_type") == "1") + 2 * (r.get("drop_off_type") == "1")
                trip[3].extend(record.pack(int(r['stop_sequence']), ids[code], clock[at], clock[leave], flags))
            counts = [0] * len(days)
            for active, line, number, binary in trips.values():
                if len(binary) < 2 * record.size:
                    continue
                key = (line, number, local, bytes(binary))
                if key not in lookup:
                    ts, last = [], 0
                    for _, station, arr, dep, flags in sorted(record.iter_unpack(binary)):
                        while arr < last - 720:
                            arr += 1440
                        while dep < arr - 720:
                            dep += 1440
                        ts.extend([station, arr, dep, flags])
                        last = dep
                    lookup[key] = len(templates)
                    templates.append([line, number, local, ts])
                idx = lookup[key]
                for i in active:
                    daily[i].append(idx)
                    counts[i] += 1
            if min(counts) < (2800 if local else 1000):
                raise ValueError(f'Día sin cobertura suficiente en {filename} {counts}')
            if counts[:3] != source['counts']:
                raise ValueError(f'La extracción de {filename} no conserva los viajes publicados')
            source['counts'] = counts
            source['file'] = 'Cercanías' if local else 'AV / LD / MD'
            print(source['file'], sum(counts), 'circulaciones', counts, flush=True)
            del trips
    for i, rows in enumerate(base['journeys']):
        assert [templates[k] for k in daily[i]] == rows, dates[i]
    payload = dict(dates=dates, sources=sources, stations=stations, templates=templates, daily=daily,
                   week=[dates.index('2027-01-'+str(n)) for n in (17, 11, 12, 13, 14, 15, 16)])
    raw = json.dumps(payload, ensure_ascii=False, separators=(',', ':')).encode()
    packed = gzip.compress(raw, 8, mtime=0)
    OUT.write_bytes(packed)
    print(sum(map(len, daily)), 'servicios,', len(stations), 'estaciones,', len(templates),
          'patrones,', len(packed), 'bytes')
    print('Servicios', Counter(v[0] for v in templates))


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    pack(sys.argv[1:])
