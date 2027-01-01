"""Verifica el inventario de referencias y genera su índice, sin descargar las fotos."""

import argparse
import csv
import json
from collections import Counter
from pathlib import Path
from urllib.parse import parse_qs, quote, urlsplit

ROOT = Path(__file__).resolve().parents[2]
DOC = ROOT.parent / "docs"
INDEX = DOC / "FOTOS-ESTACIONES.md"
PLANOS = ROOT / "dist" / "estaciones" / "planos"


def read():
    stations = {e["id"]: e for e in json.loads((PLANOS / "index.json").read_text())}
    counts = {key: Counter() for key in stations}
    seen = set()
    domains = {
        "commons.wikimedia.org", "www.trenscat.com", "www.seat61.com",
        "api.panoramax.xyz", "www.ign.es", "www.flickr.com", "archivo.docutren.com", "www.sevillaactualidad.com", "www.elche.es",
        "www.cruzyortiz.com", "arquitecturaviva.com", "ferrater.com", "www.idom.com",
        "www.zaragoza.es", "www.exteriorplus.es", "www.vialiamalaga.es", "web.archive.org",
    }
    with (DOC / "fotos-estaciones.tsv").open(encoding="utf-8", newline="") as file:
        rows = csv.reader(file, delimiter="\t")
        next(rows)
        for i, row in enumerate(rows, 2):
            key, area, status, date, author, license_, url, picture = row
            page = urlsplit(url)
            ref = (url, picture if page.netloc in ("www.trenscat.com", "www.seat61.com", "www.elche.es") else "")
            if (
                key not in counts or status not in ("vista", "posible")
                or not all((area, picture, author, license_))
                or (date and (len(date) != 4 or not date.isdigit()))
                or page.scheme != "https" or page.netloc not in domains
                or (page.netloc == "web.archive.org" and "/https://www.adif.es/documents/" not in page.path)
                or any(cell.strip().startswith(("=", "+", "-", "@")) for cell in row)
                or ref in seen
            ):
                raise ValueError(f"Referencia inválida o duplicada en la fila {i}: {url}")
            seen.add(ref)
            counts[key][area, status] += 1
    return stations, counts


def queries(stations):
    expected = set()
    for key, station in stations.items():
        plan = json.loads((PLANOS / station["file"]).read_text())
        expected.add((key, "Calle", "Acceso principal"))
        expected.update((key, r["level"], r["name"]) for r in plan["halls"])
        expected.update((key, r["level"], "Andenes") for r in plan["platforms"])
        expected.update((key, r["level"], r.get("name") or r["kind"]) for r in plan.get("rooms", [])
                        if r["kind"] in ("hall", "ticket", "lounge", "info"))
    seen = set()
    available = set()
    complete = 0
    with (DOC / "busquedas-por-zona.tsv").open(encoding="utf-8", newline="") as file:
        rows = csv.reader(file, delimiter="\t")
        next(rows)
        for i, (key, floor, area, status, url, count, hits) in enumerate(rows, 2):
            ref = (key, floor, area)
            links = set(hits.split())
            if (ref in seen or ref not in expected or not url.startswith("https://www.flickr.com/search/?text=")
                    or status not in ("consultada", "sin respuesta")
                    or (status == "consultada" and int(count) != len(links))
                    or (status == "sin respuesta" and (hits or count))
                    or any(not link.startswith("https://www.flickr.com/photos/") for link in links)):
                raise ValueError(f"Búsqueda inválida en la fila {i}")
            seen.add(ref)
            available.update(links)
            complete += status == "consultada"
    if expected != seen:
        raise ValueError(f"Zonas por documentar: {sorted(expected - seen)[:10]}")
    return len(expected), complete, len(available)


def aerial(stations):
    coverage = Counter()
    seen = set()
    with (DOC / "vuelos-por-estacion.tsv").open(encoding="utf-8", newline="") as file:
        rows = csv.reader(file, delimiter="\t")
        next(rows)
        for i, (key, year, layer, resolution, url) in enumerate(rows, 2):
            page = urlsplit(url)
            query = parse_qs(page.query)
            if (key not in stations or not year or not layer or not resolution
                    or page.scheme != "https" or page.netloc != "www.ign.es"
                    or query.get("LAYERS") != [layer] or query.get("REQUEST") != ["GetMap"]
                    or (key, layer) in seen):
                raise ValueError(f"Vuelo sin identificar o repetido en la fila {i}")
            seen.add((key, layer))
            coverage[key] += 1
    if set(coverage) != set(stations):
        raise ValueError("La serie de vuelos debe cubrir todas las estaciones.")
    return len(seen), sum(n >= 10 for n in coverage.values())


def report():
    stations, counts = read()
    zones, done, candidates = queries(stations)
    flights, extensive = aerial(stations)
    rows = []
    total = sum(sum(c.values()) for c in counts.values())
    viewed = sum(n for c in counts.values() for (_, status), n in c.items() if status == "vista")
    sites = sum(bool(c) for c in counts.values())
    for key, station in stations.items():
        name = station["name"]
        plan = json.loads((PLANOS / station["file"]).read_text())
        halls = sorted({h["name"] for h in plan["halls"]})
        areas = " · ".join(sorted(set(halls + ["Andenes", "Exterior"])))
        checked = sorted((a, n) for (a, kind), n in counts[key].items() if kind == "vista")
        pending = sum(counts[key].values()) - sum(n for _, n in checked)
        info = " · ".join(f"{a} ({n})" for a, n in checked) or "Pendiente"
        search = "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search="
        q = quote("estación " + name)
        rows.append(f"| {key} | [{name}]({search}{q}) | {areas} | {info} | {pending} |")
    return f"""# Referencias visuales de las estaciones

El [inventario de fotos](fotos-estaciones.tsv) contiene {total} referencias de {sites} de las {len(stations)} estaciones. Se han contrastado visualmente {viewed} vistas. Las otras {total - viewed} son candidatas clasificadas por título, categoría o pie de foto. La columna de estación lleva a una búsqueda pública para ampliar cada selección.

Para usar la tabla, filtra por código de estación y área. La columna «ficha» abre el original o la página del autor. En TrensCat, Seat 61 y el portal del Ayuntamiento de Elche, «imagen» identifica la foto dentro de esa página. Conserva los ceros iniciales de los códigos al importar el archivo.

Para comprobar la forma de las cubiertas y las rampas de Santa Justa se han utilizado las fotos de Cruz y Ortiz. Las de Zaragoza Delicias proceden también de OAB y de Zaragoza Film Office. Joaquín Sorolla incluye la serie de Alfonso Calza para IDOM. En Chamartín, las copias de Adif en Internet Archive permiten distinguir el vestíbulo inferior, la zona de Cercanías y las fases de obra. Las plantas y secciones figuran en el [catálogo de planos](PLANOS.md).

En Panoramax, «ficha» abre el visor geolocalizado e «imagen» enlaza los metadatos de esa foto. Las tomas consecutivas de un mismo recorrido ayudan a ver el acceso desde varios ángulos. Pueden compartir fecha y autor.

El [registro por planta y zona](busquedas-por-zona.tsv) cubre los {zones} ámbitos de los planos de juego. Incluye vestíbulos, salas de atención, andenes por nivel y acceso exterior. En {done} ámbitos respondió la búsqueda complementaria de Flickr. Se conservan hasta 25 resultados por consulta, con {candidates} enlaces distintos en conjunto. Las fichas pueden repetirse entre zonas o coincidir con el inventario. Que aparezcan en una búsqueda no acredita dónde se tomó la foto. Una consulta sin respuesta se distingue de una con cero coincidencias.

## Cubiertas y entorno urbano

La [serie de vuelos](vuelos-por-estacion.tsv) reúne {flights} referencias de las ortofotos históricas y del Plan Nacional de Ortofotografía Aérea del IGN/CNIG. Cada enlace abre el mismo recorte de 340 m de lado para una estación en el año de vuelo indicado. Hay al menos diez campañas en {extensive} estaciones. Las tomas más recientes de cada estación (2022 a 2024) se incluyen una sola vez en el inventario como «Ortofoto del entorno». Los vuelos antiguos permiten seguir reformas y cambios de acceso. Algunos preceden a la construcción de la estación. Ninguna ortofoto cuenta como vista interior.

## Qué queda por comprobar

El objetivo son diez fotos distintas por cada zona de viajeros. Una vista puede mostrar varias áreas y aquí se asigna a una sola. Los nombres de las áreas de las fotos describen lo visible y a veces abarcan solo parte de una sala del [plano del juego](PLANOS.md). Cada vestíbulo debe comprobarse por separado. Faltan vistas interiores, en especial de las estaciones pequeñas.

La marca «vista» significa que se ha examinado una miniatura para identificar la escena. La marca «posible» requiere confirmar la ubicación, la época y la toma. El filtro descarta referencias exactas repetidas. Pueden subsistir reediciones de la misma foto con otro encuadre o archivo. Las referencias de archivo histórico sirven para estudiar elementos que hayan sobrevivido a las reformas.

Las imágenes pertenecen a sus autores. No se incluyen originales en el repositorio ni se cargan imágenes externas desde el juego. La ficha de origen prevalece para la atribución y las condiciones de uso.

Las vistas marcadas «Archivo histórico» incluyen fotografías del Archivo Histórico Ferroviario y de colecciones particulares. En los registros de Docutren se conserva la signatura. En ciudades como Sevilla, Huelva, Bilbao y León algunas vistas muestran estaciones anteriores o edificios ya sin servicio. Sirven para contrastar el entorno histórico y los elementos conservados. No documentan la distribución actual ni elevan el recuento de una sala moderna.

## Cobertura

| Código | Estación | Zonas del plano para contrastar | Vistas examinadas por área | Candidatas |
|---|---|---|---|---:|
""" + "\n".join(rows) + "\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    if parser.parse_args().check:
        if INDEX.read_text() != report():
            raise SystemExit("Actualiza el índice con python3 tools/planos/fotos.py")
    else:
        INDEX.write_text(report())
