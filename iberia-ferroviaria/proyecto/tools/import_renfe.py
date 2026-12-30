#!/usr/bin/env python3
"""Extract three operating days from two official Renfe GTFS ZIPs (CC BY 4.0).
Pass the original AV/LD/MD and Cercanías archives as positional arguments.
No network is needed by the game or by this reproducible build step.
"""
import argparse
import csv
import hashlib
import io
import json
from datetime import datetime
from pathlib import Path
from zipfile import ZipFile

HERE = Path(__file__).resolve().parents[1]
URLS = [
    "https://ssl.renfe.com/gtransit/Fichero_AV_LD/google_transit.zip",
    "https://ssl.renfe.com/ftransit/Fichero_CER_FOMENTO/fomento_transit.zip",
]
WEEK = "monday tuesday wednesday thursday friday saturday sunday".split()


def read(z, name):
    with z.open(name + ".txt") as f:
        rows = csv.reader(line.rstrip() for line in io.TextIOWrapper(f, encoding="utf-8-sig"))
        # The first field in some Cercanías releases is literally '0route_id'.
        keys = [x.strip().removeprefix("0") for x in next(rows)]
        for row in rows:
            if row:
                yield dict(zip(keys, (cell.strip() for cell in row)))


def calendar(z, days):
    active = [{} for _ in days]
    for row in read(z, "calendar"):
        for valid, date in zip(active, days):
            if row["start_date"] <= date <= row["end_date"]:
                valid[row["service_id"]] = row[WEEK[datetime.strptime(date, "%Y%m%d").weekday()]] == "1"
    if "calendar_dates.txt" in z.namelist():
        for row in read(z, "calendar_dates"):
            if row["date"] in days:
                active[days.index(row["date"])][row["service_id"]] = row["exception_type"] == "1"
    return active


def minutes(t):
    h, m, _ = map(int, t.split(":"))
    return h * 60 + m


def build(files, dates):
    days = [d.replace("-", "") for d in dates]
    sources, stations, indices, journeys = [], [], {}, [[], [], []]
    for local, path in enumerate(files):
        with ZipFile(path) as z:
            active = calendar(z, days)
            routes = {r["route_id"]: r["route_short_name"] for r in read(z, "routes")}
            stops = {r["stop_id"]: r for r in read(z, "stops")}
            trips = {}
            for row in read(z, "trips"):
                valid = [i for i, cal in enumerate(active) if cal.get(row["service_id"])]
                if valid:
                    number = row.get("trip_short_name") or row.get("block_id", "")[-5:]
                    trips[row["trip_id"]] = (valid, routes[row["route_id"]], number, [])
            for row in read(z, "stop_times"):
                entry = trips.get(row["trip_id"])
                if entry is None:
                    continue
                code = row["stop_id"]
                stop = stops[code]
                if code not in indices:
                    indices[code] = len(stations)
                    stations.append([code, stop["stop_name"], round(float(stop["stop_lon"]), 5),
                                     round(float(stop["stop_lat"]), 5)])
                flags = (row.get("pickup_type") == "1") + 2 * (row.get("drop_off_type") == "1")
                entry[3].append((int(row["stop_sequence"]), indices[code], minutes(row["arrival_time"]),
                                 minutes(row["departure_time"]), flags))
            counts = [0, 0, 0]
            for valid, line, number, calls in trips.values():
                if len(calls) < 2:
                    continue
                times = []
                last = 0
                for _, station, arr, dep, flags in sorted(calls):
                    while arr < last - 720:
                        arr += 1440
                    while dep < arr - 720:
                        dep += 1440
                    times.extend((station, arr, dep, flags))
                    last = dep
                for day in valid:
                    journeys[day].append([line, number, local, times])
                    counts[day] += 1
            assert all(counts), f"No hay circulaciones para alguna fecha en {path}"
            sources.append(dict(url=URLS[local], sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                                generated="%04d-%02d-%02d" % z.getinfo("trips.txt").date_time[:3],
                                counts=counts))
    return dict(dates=dates, sources=sources, stations=stations, journeys=journeys)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archives", type=Path, nargs=2, metavar=("LD", "CER"))
    parser.add_argument("--dates", nargs=3, default=["2026-12-30", "2027-01-02", "2027-01-03"])
    parser.add_argument("--out", type=Path, default=HERE / "dist/assets/renfe.json")
    args = parser.parse_args()
    data = build(args.archives, args.dates)
    args.out.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(data["sources"], len(data["stations"]), "estaciones")
