"""Public references with stable station IDs. No third-party artwork is included."""

from urllib.parse import quote

RENFE_GUIDES = {
    "60000": "madrid-puerta-atocha-almudena-grandes",
    "17000": "madrid-chamartin-clara-campoamor",
    "10000": "estacion-principe-pio",
    "18101": "estacion-sol",
    "18002": "estacion-nuevos-ministerios",
    "18001": "estacion-recoletos",
    "71801": "barcelona-sants",
    "79400": "barcelona-estacion-francia",
    "04104": "camp-tarragona",
    "04307": "estacion-figueres-vilafant",
    "79300": "estacion-girona",
    "78400": "lleida-pirineus",
    "03216": "valencia-joaquin-sorolla",
    "60911": "alicante-alacant-terminal",
    "03410": "elche-av",
    "65300": "castello-de-la-plana",
    "03213": "requena-utiel",
    "65200": "estacion-sagunto",
    "56312": "estacion-almeria",
    "05000": "estacion-granada",
    "54413": "malaga-maria-zambrano",
    "51003": "sevilla-santa-justa",
    "50500": "estacion-cordoba-julio-anguita",
    "51405": "estacion-cadiz",
    "51300": "estacion-jerez-frontera",
    "43019": "estacion-huelva",
    "55020": "estacion-algeciras",
    "55007": "estacion-ronda",
    "02003": "antequera-santa-ana",
    "03100": "estacion-jaen",
    "50300": "estacion-linares-baeza",
    "04040": "zaragoza-delicias",
    "70600": "estacion-calatayud",
    "74200": "estacion-huesca",
    "67200": "estacion-teruel",
    "15410": "gijon-sanz-crespo",
    "15211": "estacion-oviedo",
    "11014": "burgos-rosa-manzano",
    "14100": "estacion-palencia",
    "10600": "valladolid-campo-grande",
    "08004": "segovia-guiomar",
    "15100": "estacion-leon",
    "20200": "estacion-ponferrada",
    "30200": "estacion-zamora",
    "30100": "estacion-salamanca",
    "10400": "estacion-avila",
    "82100": "estacion-soria",
    "10500": "estacion-medina-del-campo",
    "37200": "estacion-ciudad-real",
    "37300": "estacion-puertollano",
    "03208": "cuenca-fernando-zobel",
    "60600": "albacete-los-llanos",
    "35200": "estacion-talavera-de-la-reina",
    "92102": "estacion-toledo",
    "04007": "guadalajara-yebes",
    "60400": "estacion-alcazar-de-san-juan",
    "13200": "bilbao-abando-indalecio-prieto",
    "11208": "estacion-vitoria-gasteiz",
    "11511": "estacion-san-sebastian-donostia",
    "11600": "estacion-irun",
    "61200": "murcia-del-carmen",
    "61307": "estacion-cartagena",
    "14223": "estacion-santander",
    "80100": "estacion-pamplona-iruna",
    "21010": "estacion-ferrol",
    "31412": "estacion-a-coruna",
    "31400": "estacion-santiago-daniel-castelao",
    "08223": "vigo-urzaiz",
    "22308": "vigo-guixar",
    "23004": "estacion-pontevedra",
    "22100": "estacion-ourense",
    "20309": "estacion-lugo",
    "30002": "estacion-plasencia",
    "35400": "estacion-caceres",
    "37500": "estacion-merida",
    "37606": "estacion-badajoz",
    "81100": "estacion-logrono",
}

DIAGRAMS = {
    "71801": "Estación de Barcelona-Sans",
    "04040": "Estación de Zaragoza-Delicias",
    "17000": "Estación de Madrid-Chamartín-Clara Campoamor",
    "18000": "Estación de Atocha-Cercanías",
    "08223": "Estación de Vigo-Urzaiz",
    "64100": "Estación de Játiva",
    "65300": "Estación de Castellón de la Plana",
    "65200": "Estación de Sagunto",
    "74200": "Estación de Huesca",
    "67200": "Estación de Teruel",
    "65000": "Estación del Norte (Valencia)",
    "66202": "Estación de Requena",
    "70807": "Estación de Zaragoza-Goya",
    "78805": "Estación de Plaza de Cataluña",
    "65003": "Estación de Valencia-Cabañal",
    "70806": "Estación de Zaragoza-Portillo",
    "10000": "Estación de Príncipe Pío",
    "71802": "Estación de Paseo de Gracia",
    "66212": "Estación de Valencia-San Isidro",
    "71100": "Estación de Miraflores",
    "78804": "Estación de Arco de Triunfo",
    "65002": "Estación de Valencia-Fuente San Luis",
    "18002": "Estación de Nuevos Ministerios",
    "18001": "Estación de Recoletos",
    "98305": "Estación de Aeropuerto T4",
    "35609": "Estación de Embajadores",
    "97201": "Estación de Ramón y Cajal",
    "60100": "Estación de Villaverde Bajo",
    "37001": "Estación de Villaverde Alto",
    "70002": "Estación de Asamblea de Madrid-Entrevías",
}


def wiki(title):
    return "https://es.wikipedia.org/wiki/" + quote(title.replace(" ", "_"), safe="-,_()")


def include_guides(scene):
    data = scene.scene
    code = data["id"]
    used = {u["url"] for u in data["sources"]}
    if code in RENFE_GUIDES:
        url = "https://www.renfe.com/es/es/inspirate/estaciones/" + RENFE_GUIDES[code]
        if url not in used:
            scene.cite(url, "Renfe · guía de la estación", "Identificación de la estación y su entorno urbano.")
    if code in DIAGRAMS:
        url = wiki(DIAGRAMS[code])
        if url not in used:
            scene.cite(
                url,
                "Esquema de vías · " + DIAGRAMS[code],
                "Referencia complementaria para la disposición de vías y andenes. Autores de Wikipedia.",
            )
