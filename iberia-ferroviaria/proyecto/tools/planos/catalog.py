"""Station selection for the interactive national map, using Renfe stop IDs.

Groups follow the player-facing city, not municipal boundaries. A station may
serve a city without being geographically inside its administrative boundary.
"""

import json
from pathlib import Path

DIST = Path(__file__).resolve().parents[2] / "dist"
OUT = DIST / "estaciones" / "planos"
OSM_NOTICE = "© OpenStreetMap contributors · ODbL 1.0"
OSM_LICENSE = "https://opendatacommons.org/licenses/odbl/1-0/"

REGIONS = {
    "madrid": {
        "mad": "60000 17000 18000 10000 18101 18002 18001 98305 35609 97201 60100 37001 70002",
    },
    "cataluna": {
        "bcn": "71801 79400 78805 71802 78804 79009 79004 78806 78801 78802",
        "tar": "04104 71500",
        "gir": "79300",
        "fig": "04307 79309",
        "lle": "78400",
    },
    "valencia": {
        "vlc": "03216 65000 65003 66212 65002",
        "ali": "60911 62109",
        "elx": "03410 62103 62102",
        "req": "03213 66202",
        "xat": "64100",
        "enc": "60900",
        "cas": "65300",
        "sag": "65200",
    },
    "andalucia": {
        "alm": "56312 56310",
        "gra": "05000",
        "mal": "54413 54500 54517 54501 54412",
        "sev": "51003 51100 51050 51110 51051 51010",
        "cor": "50500 50417",
        "cad": "51405 51414 51404 51409 51407",
        "jer": "51300",
        "hue": "43019",
        "alg": "55020",
        "ron": "55007",
        "ant": "02030 02003",
        "jae": "03100",
        "lin": "50300",
    },
    "aragon": {
        "zar": "04040 70807 70806 71100",
        "huc": "74200",
        "ter": "67200",
        "cal": "70600",
    },
    "asturias": {
        "ovi": "15211 15218 15217 05300 05301",
        "gij": "15410 15401 15400 05203",
        "avl": "16403 05221 16401",
    },
    "castilla-y-leon": {
        "bur": "11014",
        "mir": "11200",
        "pal": "14100",
        "vll": "10600 10610",
        "seg": "08004 12100",
        "leo": "15100 05778 05801",
        "ppf": "20200",
        "zam": "30200",
        "sal": "30100 30110",
        "avi": "10400",
        "sor": "82100",
        "med": "08240 10500",
    },
    "castilla-la-mancha": {
        "cic": "37200",
        "pue": "37300",
        "cue": "03208",
        "alb": "60600",
        "tal": "35200",
        "tol": "92102",
        "gua": "04007 70200",
        "alc": "60400",
    },
    "pais-vasco": {
        "bil": "13200 05451 13205 13206 13207 13208 13119",
        "vit": "11208",
        "don": "11511 11512 11513 11510",
        "iru": "11600",
    },
    "murcia": {"mur": "61200", "car": "61307 05951", "lor": "06006 06005"},
    "cantabria": {"san": "14223 14230"},
    "navarra": {"pam": "80100"},
    "galicia": {
        "fer": "21010",
        "aco": "31412 20410",
        "scq": "31400",
        "vig": "08223 22308",
        "pon": "23004 23018",
        "our": "22100",
        "lug": "20309",
    },
    "extremadura": {"pla": "30002", "cac": "35400", "mer": "37500", "bad": "37606"},
    "la-rioja": {"log": "81100"},
}

# These GTFS stops have centroids hundreds of metres away from the mapped
# platforms. Match by Adif code and carry the dated map reference in output.
CENTRE_CORRECTIONS = {
    "03213": (-1.1347266, 39.5217526, 1064038509),
    "02030": (-4.5613719, 37.029483, 11135074555),
    "08240": (-4.9229851, 41.2913315, 13364278536),
}


def station_records():
    feed = json.loads((DIST / "assets" / "renfe.json").read_text())
    stops = {row[0]: row[1:] for row in feed["stations"]}
    provenance = {}
    for daily in feed["journeys"]:
        for line, number, src, calls in daily:
            for n in calls[::4]:
                key = feed["stations"][n][0]
                provenance[key] = min(provenance.get(key, src), src)
    result = {}
    for region, cities in REGIONS.items():
        for city, items in cities.items():
            for priority, code in enumerate(items.split()):
                name, lon, lat = stops[code]
                if code in CENTRE_CORRECTIONS:
                    lon, lat, node = CENTRE_CORRECTIONS[code]
                result[code] = {
                    "id": code,
                    "name": name,
                    "city": city,
                    "region": region,
                    "lon": lon,
                    "lat": lat,
                    "priority": priority,
                    "codes": [code],
                    "gtfs": feed["sources"][provenance[code]],
                }
    return result


STATIONS = station_records()

if __name__ == "__main__":
    print(len(STATIONS), "paradas de Renfe,", len({r["city"] for r in STATIONS.values()}), "ciudades")
