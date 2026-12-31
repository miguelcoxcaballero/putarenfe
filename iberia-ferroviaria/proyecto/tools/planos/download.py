#!/usr/bin/env python3
"""Download the dated regional extracts used for the published station maps.

Get only the selected areas. Refuse a silent substitution of a newer map when
one of the dated archives expires. Newer OSM way IDs may require re-authoring.
"""

import argparse
import hashlib
import re
from pathlib import Path
from urllib.request import Request, urlopen

from catalog import REGIONS


def fetch(work, region, date):
    directory = work / "osm"
    directory.mkdir(exist_ok=True, parents=True)
    name = directory / (region + ".osm.pbf")
    partial = directory / (region + ".osm.pbf.part")
    record = directory / (region + ".download")
    url = f"https://download.geofabrik.de/europe/spain/{region}/{region}-{date}.osm.pbf"
    with urlopen(url + ".md5", timeout=40) as response:
        checksum = response.read().decode().split()[0].lower()
    existing = name.is_file()
    if not existing:
        request = Request(
            url, headers={"User-Agent": "Iberia-Ferroviaria (https://github.com/miguelcoxcaballero/putarenfe)"}
        )
        with urlopen(request, timeout=120) as response, partial.open("wb") as stream:
            while block := response.read(1048576):
                stream.write(block)
    source = name if existing else partial
    digest = hashlib.md5(usedforsecurity=False)
    with source.open("rb") as stream:
        while block := stream.read(1048576):
            digest.update(block)
    if digest.hexdigest() != checksum:
        raise ValueError(f"El fichero {source} no coincide con la suma publicada por Geofabrik para {url}")
    if not existing:
        partial.replace(name)
    record.write_text(f"{url} {name.stat().st_size} 200\n")
    print(region, checksum, flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("regions", nargs="*")
    ap.add_argument("--date", default="261229")
    ap.add_argument("--work", type=Path, required=True)
    args = ap.parse_args()
    if not re.fullmatch("[0-9]{6}", args.date):
        ap.error("Se espera una fecha AAMMDD")
    for region in args.regions or REGIONS:
        if region not in REGIONS:
            ap.error(f"Región desconocida {region}")
        fetch(args.work, region, args.date)
