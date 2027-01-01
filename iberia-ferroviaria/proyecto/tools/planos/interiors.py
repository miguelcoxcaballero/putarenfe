"""Public passenger interiors digitised in the same OSM survey as the tracks.

The listed way IDs are a manual selection. An unlabelled room, technical
enclosure or non-public area is never inferred to be a passenger facility.
Closed outlines are simplified to centimetres. Where an access map only
supplies a centreline, retain it as evidence and flag its width as inferred.
"""

from archives import ARCHIVES
from circulation import CIRCULATION
from geometry import quantize
from shapely.geometry import LineString, Polygon


def way_url(i):
    return "https://www.openstreetmap.org/way/" + str(i)


class Interior:
    def __init__(self, scene):
        self.p = scene
        self.s = scene.scene
        self.ways = {i: (tag, points) for i, tag, points in scene.clip["ways"]}

    def public(self, i):
        tag, points = self.ways[i]
        if tag.get("access") in ("no", "private") or tag.get("foot") in ("no", "private"):
            raise ValueError(f"No es un espacio público de viajeros {i}")
        return [self.p.project(*xy) for xy in points]

    def cite(self, i, title, scope, tier="plan"):
        url = way_url(i)
        if not any(t["url"] == url for t in self.s["sources"]):
            self.p.cite(url, title, scope)
        if tier == "plan" and self.s["tier"] != "plan":
            self.s["tier"] = "plan"
            self.s["source"] = url
            self.s["planKind"] = "indoor"
            self.s["notes"] = self.s["notes"].replace(
                "Plano ferroviario simplificado. Se muestran las vías del entorno de viajeros. ", ""
            )
        elif tier == "rail":
            self.s.setdefault("planKind", "access")

    def surface(self, i, kind, name, level="P0", width=None, feature=None):
        path = self.public(i)
        if width:
            poly = LineString(path).buffer(width / 2, cap_style="flat", join_style="mitre")
        else:
            if len(path) < 4 or path[0] != path[-1]:
                raise ValueError(f"Contorno abierto {i}")
            poly = Polygon(path)
        if not poly.is_valid:
            poly = poly.buffer(0)
        if not poly.is_valid or poly.area < 0.5 or poly.geom_type != "Polygon":
            raise ValueError(f"Área no válida {i}")
        points = quantize(poly.simplify(0.12).exterior.coords, 2)
        if len(points) < 4 or not Polygon(points).is_valid:
            raise ValueError(f"Polígono degenerado {i}")
        row = dict(kind=kind, name=name, level=level, osmWay=i, points=points)
        if width:
            row["estimatedWidth"] = width
        self.s.setdefault("rooms", []).append(row)
        if feature:
            if feature is True:
                x0, z0, x1, z1 = poly.bounds
                x, z = poly.representative_point().coords[0]
                w = min(12, (x1 - x0) * 0.69)
                d = min(9, (z1 - z0) * 0.64)
                angle = 0
            else:
                x, z, w, d, *rest = feature
                angle = rest[0] if rest else 0
            self.p.feature(kind, name, x, z, w, d, level, angle=angle, osmWay=i)

    def rooms(self, level, rows):
        for i, kind, name, *feature in rows:
            self.surface(i, kind, name, level, feature=feature[0] if feature else None)

    def replace(self, *kinds):
        self.s["features"] = [f for f in self.s["features"] if f["kind"] not in kinds]


def sorolla(a):
    a.cite(
        1278933269,
        "Joaquín Sorolla · plano interior de viajeros",
        "Vestíbulo, accesos sur y norte, taquillas, comercios a ambos lados de la sala y servicios de la galería lateral.",
    )
    a.replace("ticket", "cafe", "wc", "info", "taxi")
    a.rooms(
        "P0",
        (
            (1278933269, "hall", "Vestíbulo y galería hacia las vías laterales"),
            (1278933243, "cafe", "Restaurante y cafetería", (106, -159, 9, 13)),
            (1278933245, "retail", "Parafarmacia", True),
            (1278933246, "ticket", "Billetes · iryo", (127.5, -153, 6.1, 5.2)),
            (1278933247, "ticket", "Billetes · Renfe", (137.1, -154, 7, 5)),
            (1278933250, "cafe", "Restauración", (140.7, -189, 7, 12)),
            (1278933253, "cafe", "Cafetería del acceso sur", (61.4, -117, 11, 14)),
            (1278933254, "retail", "Alquiler de vehículos"),
            (1278933255, "retail", "Alquiler de vehículos"),
            (1278933256, "retail", "Alquiler de vehículos"),
            (1278933257, "retail", "Alquiler de vehículos"),
            (1278933260, "cafe", "Bebidas y horchata", True),
            (1278933262, "wc", "Aseos", True),
            (1278933263, "retail", "Productos valencianos", True),
            (1278933264, "retail", "Alimentación"),
            (1278933266, "retail", "Tienda de regalos", True),
            (1278933268, "info", "Información turística", True),
            (1278933271, "retail", "Complementos", True),
            (1278933272, "retail", "Alimentación"),
            (1278933273, "cafe", "Café", True),
            (1278933274, "retail", "Agencia de viajes"),
        ),
    )
    p = a.p
    p.feature("entry", "Acceso norte", 151.2, -203.5, 6.3, 1.8)
    p.feature("entry", "Acceso junto a las taquillas", 114.8, -172.1, 3.2, 1.5)
    p.feature("entry", "Acceso lateral de San Vicente", 85, -140, 12, 1.7, angle=13)
    p.feature("taxi", "Taxis", 121, -204, 18, 4)
    p.feature("retail", "Alquiler de vehículos", 62.3, -91.8, 12, 4)
    p.feature("wc", "Aseos de la galería", 160.3, -116.8, 7.3, 6.7)


def nord(a):
    a.cite(
        1279776119,
        "Estació del Nord · plano del vestíbulo",
        "Corredor transversal, accesos de Xàtiva, información y atención turística a la derecha de la entrada.",
    )
    a.cite(
        1279912031,
        "Estació del Nord · planta pública de la nave",
        "Vestíbulo ante los andenes, pasillos de acceso y galerías comerciales de Bailén y Alicante.",
    )
    a.replace("cafe", "retail", "wc", "info")
    a.rooms(
        "P0",
        (
            (1279776119, "corridor", "Paso del vestíbulo modernista"),
            (1279912031, "hall", "Cabecera de los andenes"),
            (1279776113, "info", "Información ferroviaria", (-22.8, 4, 8, 3.8)),
            (1279776115, "info", "Atención turística", (-28.5, -11, 6.3, 4.2)),
            (1279912014, "corridor", "Paso a la calle Bailén"),
            (1279912016, "retail", "Comercio del vestíbulo", True),
            (1279912017, "corridor", "Acceso de Bailén"),
            (1279912018, "retail", "Complementos", True),
            (1279912020, "retail", "Alimentación", True),
            (1279912021, "retail", "Cambio de moneda"),
            (1279912022, "retail", "Farmacia", True),
            (1279912023, "wc", "Aseos", True),
            (1279912024, "cafe", "Cafetería de Bailén", (-22.9, 87.4, 8, 15)),
            (1279912026, "retail", "Regalos", True),
            (1279912028, "retail", "Comercios de Alicante", (33.1, 51.5, 6.5, 14)),
            (1279912029, "retail", "Loterías"),
            (1279912030, "cafe", "Panadería y café", True),
            (1279912032, "lounge", "Alojamiento"),
        ),
    )
    p = a.p
    p.feature("entry", "Acceso de Bailén junto a los andenes", -33.1, 113.3, 8.2, 2, angle=90)
    p.feature("wc", "Aseos del ala Alicante", 33.6, 96.8, 6, 6)


PUBLIC = {**ARCHIVES, **CIRCULATION, "03216": sorolla, "65000": nord}


def apply_interiors(scene):
    key = scene.scene["id"]
    if key in PUBLIC:
        PUBLIC[key](Interior(scene))


def concordia(a):
    a.rooms(
        "P0",
        (
            (967947178, "hall", "Vestíbulo de La Concordia"),
            (967947177, "ticket", "Billetes de ancho métrico"),
            (968104583, "cafe", "Cafetería de la terminal"),
        ),
    )
    a.rooms(
        "P1",
        (
            (967947202, "corridor", "Paso al andén"),
            (967947204, "corridor", "Paso al andén"),
        ),
    )


def abando(a):
    a.cite(
        44111840,
        "Bilbao Abando · Vialia",
        "Perímetro del cuerpo de entrada por la plaza Circular. Se distinguen las galerías en la planta baja y la entreplanta.",
    )
    a.cite(
        496213852,
        "Bilbao Abando · corredor peatonal",
        "Planta pública de los pasillos y locales de la plaza Circular. Recorrido de las dos escaleras entre niveles.",
    )
    p = a.p
    p.hall("Vialia · plaza Circular", 9.6, -116, 48, 38, 4.5, "P0", "classic")
    p.hall("Vialia · planta superior", 9.6, -116, 48, 38, 4.5, "P1", "classic")
    p.hall("Galería de la plaza", 9.6, -119, 48, 32, 8.5, "P2", "classic")
    a.replace("lift", "escalator")
    for f in a.s["features"]:
        if f["kind"] == "entry" and f["name"] == "Plaza Circular":
            f["z"] = -134.4
    a.surface(496213852, "corridor", "Galería de acceso a Vialia", width=4.8)
    a.surface(1106907154, "corridor", "Enlace con el Metro", width=3.8)
    a.surface(1106907155, "corridor", "Pasillo de la plaza", width=4)
    a.rooms(
        "P0",
        (
            (496205893, "cafe", "Cafetería", True),
            (496209630, "retail", "Loterías", True),
            (496209633, "retail", "Dulces", True),
        ),
    )
    p.feature("escalator", "Subida a entreplanta", -1.7, -99.3, 3.8, 21, "P0", to="P1")
    p.feature("escalator", "Subida a andenes", 18.8, -99, 3.8, 21, "P1", to="P2")
    p.feature("lift", "Ascensor de la plaza", 16.5, -106.1, 3, 3, "P0", to="P2")
    p.feature("lift", "Ascensor de la plaza", 1.1, -104.3, 3, 3, "P0", to="P2")
    p.feature("taxi", "Taxis de Abando", -19.5, -108.5, 12, 4, angle=90)
    p.feature("entry", "Acceso lateral", 55, -55.4, 8, 2, angle=-90)
    a.s["notes"] = (
        "Edificio de viajeros y planta pública de Vialia según la cartografía. "
        "Se han simplificado las curvas del haz y los límites de la plaza. "
        "Anchura de las galerías, altura de pisos, vidriera y servicios de las plantas altas aproximados."
    )


def vitoria(a):
    a.cite(
        460985489,
        "Vitoria-Gasteiz · distribución interior",
        "Pasillo de entrada entre plaza y andenes, taquillas, información, cafetería y aseos de la planta baja.",
    )
    a.replace("ticket", "cafe", "info", "lift")
    a.surface(460985489, "corridor", "Paso del vestíbulo", width=4.5)
    a.rooms(
        "P0",
        (
            (504870239, "cafe", "Cafetería y tienda", (0, 16.3, 8.8, 14)),
            (504870241, "wc", "Aseos", True),
            (504870247, "info", "Atención al viajero", (3.7, -15.6, 3.2, 2.4)),
            (504870248, "ticket", "Venta de billetes", (-3.8, -15.6, 8.7, 2.8)),
        ),
    )
    a.p.feature("entry", "Salida al andén", -9.2, -4.8, 4, 1.6, angle=90)
    a.p.feature("lift", "Ascensor", -16.4, -36.2, 2.8, 2.8, "N1", to="P0")
    a.p.feature("lift", "Ascensor", -32.9, -36.9, 2.8, 2.8, "N1", to="P0")


def santa_ana(a):
    a.cite(
        1484888624,
        "Antequera Santa Ana · plano de viajeros",
        "Vestíbulo de acceso, pasillos, conexión de la sala de embarque con la venta de billetes y paso inferior.",
    )
    a.rooms(
        "P0",
        (
            (1484888624, "hall", "Vestíbulo de viajeros"),
            (1484888625, "ticket", "Venta de billetes"),
        ),
    )
    a.surface(1484888617, "corridor", "Paso inferior", "N1", width=4.2)
    a.surface(1484888616, "corridor", "Vestíbulo de entrada", width=4.5)
    a.surface(1484888619, "corridor", "Paso hacia los andenes", width=3.2)
    a.replace("lift")
    a.p.feature("lift", "Ascensor", -56.4, -69.4, 3, 3, "N1", to="P0")
    a.p.feature("lift", "Ascensor", -72.2, -69.6, 3, 3, "N1", to="P0")
    a.p.feature("lift", "Ascensor", -15.2, -50.3, 3, 3, "N1", to="P0")
    a.p.hall("Acceso desde el vestíbulo", -16.7, -57, 8.7, 13, 4, "N1")


def vigo(a):
    a.cite(
        1091229714,
        "Vialia Vigo · galerías de la estación",
        "Eje principal de la segunda planta comercial, ramales transversales y locales públicos con referencia de directorio.",
    )
    a.cite(
        1091113796,
        "Vialia Vigo · primera planta",
        "Pasillo longitudinal sobre el patio de vías, aseos y conexiones entre plantas.",
    )
    a.cite(
        1092478357,
        "Vialia Vigo · áreas de estancia",
        "Contornos cartografiados de la sala de descanso y el espacio de trabajo de Vialia.",
    )
    a.s["notes"] = (
        "Dos galerías de Vialia sobre el vestíbulo y la terminal subterránea. "
        "Se conserva el trazado de locales y áreas de descanso de la segunda planta. "
        "Andenes reconstruidos entre ejes rectificados, cubiertas y perímetros simplificados. "
        "Alturas, comunicaciones verticales, locales comerciales y mobiliario son aproximaciones."
    )
    p = a.p
    p.level("P2", "Galería superior de Vialia", 13)
    for h in a.s["halls"]:
        if h["level"] == "P1":
            h.update(x=-18.7, z=205.3, w=108.1, d=429.4, h=6.5)
    p.hall("Vialia · locales y restauración", -18.7, 205.3, 108.1, 429.4, 6.6, "P2", "modern")
    a.surface(1091113796, "corridor", "Galería principal", "P1", width=8)
    a.surface(1091229714, "corridor", "Galería superior", "P2", width=7)
    a.surface(1091229705, "corridor", "Paso lateral", "P2", width=6)
    a.surface(1091229713, "corridor", "Pasillo transversal", "P2", width=7)
    for i in range(1092478344, 1092478384):
        if i not in a.ways:
            continue
        tag, points = a.ways[i]
        number = tag.get("name", "")
        if not number.isdigit() or tag.get("indoor") != "room" or tag.get("level") != "2":
            continue
        a.surface(i, "retail", "Local " + number, "P2")
    a.rooms(
        "P2",
        (
            (1092478357, "lounge", "Zona de descanso", True),
            (1092478358, "lounge", "Espacio de trabajo", True),
        ),
    )
    for f in a.s["features"]:
        if f["kind"] == "cafe":
            f["level"] = "P2"
    p.feature("wc", "Aseos de Vialia", -60.5, 124.6, 6.2, 7, "P1")
    p.feature("cafe", "Restauración", 17.8, 198.1, 8, 10, "P2")
    p.feature("cafe", "Restauración", -37.3, 287.9, 11, 7, "P2")
    p.feature("escalator", "Planta superior de Vialia", -4.8, 31.4, 4, 13, "P1", to="P2")
    p.feature("escalator", "Planta superior de Vialia", -29.9, 171.5, 4, 24, "P1", to="P2", angle=90)
    p.feature("escalator", "Planta superior de Vialia", -13.6, 270, 4, 14, "P1", to="P2", angle=14)


PUBLIC.update({"05451": concordia, "13200": abando, "11208": vitoria, "02003": santa_ana, "08223": vigo})


def principe_pio(a):
    a.surface(1279075088, "corridor", "Paso a los andenes de Cercanías", width=3.5)
    a.surface(1279075086, "corridor", "Enlace de Cercanías", width=2.8)


PUBLIC.update({"10000": principe_pio})


def catalunya(a):
    p = a.p
    a.cite(
        1552650511,
        "Plaça de Catalunya · sala de Rodalies",
        "Planta del espacio de distribución bajo la plaza, pasillos exteriores de correspondencia y núcleo de ascensores.",
    )
    a.s["planKind"] = "scheme"
    a.s["source"] = a.s["sources"][0]["url"]
    a.s["notes"] = (
        "Esquema de dos niveles de Trenscat combinado con la cartografía interior de Rodalies. "
        "Se han alineado el andén en curva y el área de intercambio. Anchuras de paso, alturas y servicios aproximados. "
        "No se representan las vías de Metro."
    )
    a.surface(1552650511, "hall", "Sala de distribución de Rodalies", "N1")
    for i, name in (
        (1552650472, "Paso hacia la plaza"),
        (1552650475, "Paso hacia el paseo de Gracia"),
        (1552650457, "Paso de Ronda Universitat"),
        (1552650459, "Paso de Ronda Sant Pere"),
    ):
        a.surface(i, "corridor", name, "N1", width=3.6)
    a.replace("entry", "ticket", "gate", "lift", "stairs", "escalator", "metro")
    for name, x, z, face in (
        ("Rambla de Catalunya", -2.2, -114, -90),
        ("Passeig de Gràcia", -2.2, 2, -90),
        ("Ronda Universitat", -26.9, -126.8, 0),
        ("Centro de la plaza", -31.2, -32.6, 90),
        ("Ronda Sant Pere", -26, 10.8, 180),
    ):
        p.feature("entry", name, x, z, 6, 1.8, "N1", angle=face)
    # La cabina va por fuera del muro. x=-2,2 marca la puerta, a 1,77 m
    # del eje del ascensor. La anchura y el fondo de la cabina son estimados.
    p.cite("https://www.openstreetmap.org/node/6444804610",
           "Plaça de Catalunya · ascensor de Passeig de Gràcia",
           "Enlace accesible de la calle al nivel −1. Se representa el hueco, la cabina y su puerta de vestíbulo.")
    p.feature("entry", "Ascensor · Passeig de Gràcia", -2.2, -15.02, 2.45, .34, "N1", angle=-90, streetLift=3.54)
    p.feature("metro", "Metro L1", -12, -126.9, 9, 2, "N1")
    p.feature("metro", "Metro L1", -15, 10.8, 9, 2, "N1", angle=180)
    for x in (-23.3, -9.6):
        p.feature("gate", "Acceso a Rodalies", x, -51.4, 28, 2.1, "N1", angle=90)
    p.feature("ticket", "Billetes", -26.4, -77.2, 9, 3, "N1", angle=90)
    p.feature("wc", "Aseos", -6.3, -8, 6, 5, "N1")
    p.feature("info", "Información", -26.1, -28.3, 4, 3, "N1")
    p.feature("lift", "Ascensores de Rodalies", -17.3, -53.4, 3.8, 3.1, "N2", to="N1")
    for z, side in ((-84, 180), (-15, 0)):
        p.feature("stairs", "Andén central", -19.7, z, 3.1, 12, "N2", to="N1", angle=side)
        p.feature("escalator", "Andén central", -15.9, z, 3.3, 13, "N2", to="N1", angle=side)


def arc(a):
    p = a.p
    a.cite(
        550627626,
        "Arc de Triomf · distribución a los andenes",
        "Paso transversal y conexión del vestíbulo de Vilanova con la galería del Metro.",
    )
    a.s["source"] = a.s["sources"][0]["url"]
    a.s["planKind"] = "scheme"
    a.s["notes"] = (
        "Dos plantas de vestíbulos de Trenscat interpretadas sobre la planta de vías. "
        "La zona de Vilanova y el acceso de Nàpols se representan con proporciones aproximadas. "
        "Las franjas junto a cada vía se agrupan como un solo andén lateral."
    )
    a.replace("entry", "metro", "ticket", "gate", "stairs", "lift")
    a.surface(550627626, "corridor", "Paso de Vilanova", "N1", width=4)
    a.surface(1548180560, "corridor", "Acceso a Vilanova", "N1", width=3.8)
    p.hall("Pasillo de Vilanova", 2.4, 6.4, 6.7, 30, 4.5, "N1")
    p.hall("Acceso desde Roger de Flor", 30.4, 158.3, 7.2, 15.4, 4.6, "N1")
    p.feature("entry", "Avinguda de Vilanova", -4, 38, 7, 2, "N1", angle=90)
    p.feature("entry", "Carrer de Roger de Flor", 30.4, 150.6, 6, 1.8, "N1")
    p.feature("entry", "Carrer de Nàpols", 33.5, 193, 6, 1.8, "N1", angle=-90)
    p.feature("metro", "Metro L1 · Vilanova", 12.6, 54.4, 7, 2, "N1", angle=180)
    p.feature("metro", "Metro L1 · Nàpols", 25, 166, 6, 1.8, "N1")
    p.feature("ticket", "Billetes", 21.7, 48, 7, 3, "N1")
    p.feature("ticket", "Billetes", 29.5, 177, 6, 3, "N1", angle=90)
    p.feature("gate", "Rodalies", 12.5, 41, 17, 2, "N1")
    p.feature("gate", "Rodalies", 24.3, 180.8, 12, 2, "N1", angle=90)
    for x in (6.85, 19.95):
        for z, angle in ((32, 0), (186, 180)):
            p.feature("stairs", "Acceso al andén", x - 1.3, z, 2.3, 13, "N2", to="N1", angle=angle)
            p.feature("escalator", "Acceso al andén", x + 1.3, z, 2.3, 13, "N2", to="N1", angle=angle)
            p.feature("lift", "Ascensor", x, z + 10, 2.7, 2.7, "N2", to="N1")


def sant_andreu(a):
    p = a.p
    a.cite(
        1121496403,
        "Sant Andreu · planta del espacio de embarque",
        "Contorno del distribuidor, posición de los dos núcleos de escaleras y ascensores frente a la entrada principal.",
    )
    a.s["planKind"] = "scheme"
    a.s["source"] = a.s["sources"][0]["url"]
    a.s["notes"] = (
        "Distribución de los dos niveles según el esquema de viajeros de 2022 y su plano interior. "
        "Vestíbulo aproximado a los 696 m² publicados. Alturas y mobiliario esquemáticos. "
        "Se omiten las vías de alta velocidad sin parada."
    )
    a.surface(1121496403, "hall", "Vestíbulo tras los tornos")
    a.surface(1121496399, "corridor", "Entrada principal")
    a.replace("stairs", "lift", "ticket", "gate", "wc")
    p.feature("ticket", "Billetes", -60.3, -0.4, 7, 3)
    p.feature("wc", "Aseos", -65, -1.7, 4.7, 5)
    p.feature("gate", "Rodalies", -53.6, 2.4, 9, 1.7)
    for x, z in ((-61.1, 4.8), (-45.3, 4.3)):
        p.feature("lift", "Ascensor", x, z, 2.7, 2.7, "N1", to="P0")
    for x, z in ((-63, 12.6), (-44.4, 12.7)):
        p.feature("stairs", "Andenes de Rodalies", x, z, 2.1, 10.2, "N1", to="P0")
    for x, z in ((-60.5, 12.3), (-46.9, 12.7)):
        p.feature("escalator", "Andenes de Rodalies", x, z, 2.3, 10.6, "N1", to="P0")


def fabra(a):
    p = a.p
    a.s.update(tier="plan", planKind="scheme", source=a.s["sources"][0]["url"])
    p.cite(
        "https://www.trenscat.com/renfe/standreuarenal_ct.html",
        "Trenscat · Fabra i Puig",
        "Escalera fija y escalera mecánica de subida en cada isla por el lado de Arc de Triomf.",
    )
    a.s["notes"] = (
        "Plantas esquemáticas de vestíbulo y andenes de Trenscat, combinadas con la sección del túnel. "
        "El andén en curva se ha rectificado. Alturas, mobiliario y posición de los servicios aproximados."
    )
    a.replace("stairs", "escalator")
    for x in (-24.85, -9.55):
        p.feature("stairs", "Acceso al andén", x + 1.55, -69, 2.7, 12.5, "N1", to="P0")
        p.feature("escalator", "Salida del andén", x - 1.55, -69, 2.7, 13.2, "N1", to="P0")
    p.feature("wc", "Aseos", -6.7, -77, 4.5, 5.2)
    p.feature("metro", "Metro L1", -3.4, -59, 6, 1.8, angle=-90)


def clot(a):
    p = a.p
    a.cite(
        555845376,
        "El Clot · planta interior de Rodalies",
        "Recinto transversal sobre las vías, galerías hacia la plaza del Canonge Rodó y la calle Aragó y rampas de enlace con el Metro.",
    )
    a.s["notes"] = (
        "Planta del vestíbulo y pasillos cartografiados. Se han rectificado las dos islas y simplificado "
        "el perímetro de los pasillos. Alturas, señalética y servicios aproximados."
    )
    a.replace("entry", "metro", "gate", "ticket")
    a.rooms(
        "N1",
        (
            (555845376, "hall", "Vestíbulo de El Clot"),
            (555845369, "corridor", "Pasillo de la plaza del Canonge Rodó"),
            (555845370, "corridor", "Pasillo de Aragó"),
            (555845371, "corridor", "Acceso desde Aragó"),
            (555845373, "corridor", "Enlace con el Metro"),
        ),
    )
    p.hall("Galería de la plaza", -11.2, 37.4, 6.3, 52.8, 4.5, "N1")
    p.hall("Galería de Aragó", -48.7, 37.4, 5.4, 52.8, 4.5, "N1")
    p.hall("Paso hacia Aragó", -55.4, -23.2, 5.5, 13, 4.5, "N1")
    p.hall("Enlace con el Metro", -8.3, -4.5, 5.4, 14, 4.5, "N1")
    p.feature("ticket", "Venta de billetes", -17.7, -12.1, 7, 3, "N1")
    p.feature("gate", "Rodalies", -33, -7.3, 14, 2, "N1")
    p.feature("entry", "Carrer d’Aragó", -55.6, -29.3, 5, 1.6, "N1")
    p.feature("entry", "Plaça del Canonge Rodó", -10.8, 63.4, 5.6, 1.6, "N1", angle=180)
    p.feature("metro", "Metro · Meridiana", -5.8, -4.2, 6, 2, "N1", angle=-90)


PUBLIC.update({"78805": catalunya, "78804": arc, "78802": fabra, "79004": sant_andreu, "79009": clot})


def zabalburu(a):
    a.replace("stairs")
    for i, x in ((535357362, 1.05), (535357363, 3.35)):
        a.cite(
            i,
            "Zabálburu · escaleras mecánicas",
            "Eje y sentido de acceso al andén central. El par de escaleras se ha centrado en el andén rectificado.",
            tier="rail",
        )
        a.p.feature("escalator", "Acceso por la pasarela", x, -81.8, 1.94, 12.6, "N1", to="P0", angle=180, osmWay=i)


PUBLIC.update({"13205": zabalburu})


def passeig(a):
    p = a.p
    a.cite(
        555555314,
        "Passeig de Gràcia · vestíbulo de intercambio con el Metro",
        "Planta pública en el lado de montaña, galería hacia la L3 y situación de las escaleras de Aragó.",
    )
    a.cite(
        555777780,
        "Passeig de Gràcia · pasillos de acceso a los andenes",
        "Paso transversal de Pau Claris al andén 2. El acceso al andén 1 figura en la vía cartográfica 555777775.",
    )
    a.s["notes"] = (
        "Planta principal cartografiada, paso superior al vestíbulo secundario y dos galerías de Pau Claris. "
        "Se han ajustado los dos primeros vestíbulos a los 1.550 y 265 m² publicados por Trenscat. "
        "Andenes de 260 m. Alturas, escaleras, mobiliario y organización de locales aproximados."
    )
    a.replace("entry", "ticket", "gate", "lift", "stairs", "metro")
    a.rooms("N1", ((555555314, "hall", "Vestíbulo de intercambio"), (555777784, "corridor", "Paso hacia el Metro")))
    a.rooms(
        "N2",
        (
            (555777775, "corridor", "Pasillo de acceso a la vía 1"),
            (555777780, "corridor", "Pasillo de acceso a la vía 2"),
        ),
    )
    p.hall("Vestíbulo secundario", 20.5, 7.7, 15.6, 17, 4.5, "N1")
    p.hall("Paso sobre las vías", 31.7, 1, 6.8, 5.6, 4.1, "N1")
    p.hall("Enlace con el Metro", 68.1, 2.4, 6.2, 5.1, 4.1, "N1")
    p.hall("Paso a la vía 1", 46.1, 167.9, 11.9, 3.1, 4.1, "N2")
    p.hall("Paso a la vía 2", 20.1, 168.8, 13.3, 3.7, 4.1, "N2")
    p.feature("entry", "Passeig de Gràcia · montaña", 56.2, -37, 9.3, 2, "N1")
    p.feature("entry", "Aragó · montaña", 48.2, 14.5, 7.5, 2, "N1", angle=180)
    p.feature("entry", "Aragó · mar", 12.7, 6.7, 6, 2, "N1", angle=90)
    p.feature("metro", "Metro L3", 71, 2.5, 5, 1.8, "N1", angle=-90)
    p.feature("metro", "Metro L3", 19.1, -0.8, 5, 1.8, "N1")
    p.feature("cafe", "Cafetería", 59, -24, 8, 7, "N1")
    p.feature("ticket", "Billetes", 40.7, -23, 8, 4, "N1")
    p.feature("ticket", "Máquinas de billetes", 15.3, 2.8, 3.4, 1.7, "N1")
    p.feature("gate", "Rodalies · vía 1", 40.3, -4.8, 10, 1.7, "N1")
    p.feature("gate", "Rodalies · vía 2", 20.3, 7, 6.2, 1.7, "N1", angle=90)
    p.feature("entry", "Carrer de Pau Claris", 10.8, 168.6, 6.4, 1.8, "N1", angle=90)
    p.feature("entry", "Carrer de Roger de Llúria", 55.8, 165.4, 6.4, 1.8, "N1", angle=-90)
    p.feature("gate", "Rodalies", 33.3, 166.4, 8.8, 1.7, "N1")
    for x, side in ((27.9, -1), (38.7, 1)):
        p.feature("stairs", "Paso de Pau Claris", x, 169, 2.8, 12.7, "N2", to="N1")
        p.feature("stairs", "Pasarela de Aragó", x, 16.3, 1.55, 13, "N2", to="N1", angle=180)
        p.feature("escalator", "Acceso a la vía", x + 1.68 * side, 16.3, 1.5, 13, "N2", to="N1", angle=180)
        p.feature("lift", "Ascensor", x + 3.9 * side, 8.7, 2.5, 2.5, "N2", to="N1")
        p.hall("Distribuidor junto al andén", x + 2.35 * side, 8, 5.8, 8, 4.3, "N2")
        p.hall("Acceso a las escaleras", x + 3.55 * side, 17, 3.2, 10, 4.2, "N2")


def sagrera(a):
    p = a.p
    a.cite(
        1462965563,
        "La Sagrera-Meridiana · planta del enlace con Rodalies",
        "Acceso de Martí Molins y pasillo de correspondencia. El otro tramo figura en la vía cartográfica 385642623.",
    )
    a.cite(
        549562285,
        "La Sagrera-Meridiana · distribuidor común",
        "Relación de las dos entradas de Hondures y Garcilaso, galería del Metro y paso de Rodalies.",
    )
    a.s["planKind"] = "circulation"
    a.s["notes"] = (
        "Planta de recorridos del intercambiador según los itinerarios públicos cartografiados. "
        "El andén en curva se ha rectificado a 200 m de longitud y 6,4 m de ancho medio publicados. "
        "Anchuras de los pasillos, altura libre, servicios y accesos verticales orientativos."
    )
    a.replace("entry", "ticket", "gate", "lift", "stairs", "metro")
    for i, name, w in (
        (385642623, "Paso Metro–Rodalies", 4.2),
        (1462965563, "Galería de Martí Molins", 4.2),
        (549562285, "Vestíbulo común", 6.3),
        (549562289, "Pasillo de enlace de Hondures", 4.2),
        (549562291, "Pasillo del Metro", 4.2),
        (550158119, "Entrada de Martí Molins", 4.4),
        (550158120, "Paso central", 3.4),
        (549562300, "Acceso desde Garcilaso", 4.5),
    ):
        a.surface(i, "corridor", name, "N1", width=w)
    # Straight runs approximate the actual centre lines. The original points
    # are kept in the rooms for the detailed plan and pedestrian hit tests.
    p.hall("Paso desde Martí Molins", -25.35, -180.1, 5, 47.1, 4.1, "N1", "modern", 3.7)
    p.hall("Transbordo al Metro", -7.8, -144.9, 5, 40.1, 4.1, "N1", "modern", 54.4)
    p.hall("Galería de enlace", 1, -109.6, 5, 49.8, 4.1, "N1", "modern", -16.5)
    p.hall("Paso hacia Hondures", -6, -76.2, 5, 19.7, 4.1, "N1")
    p.hall("Conexión de la galería", -1.9, -63.2, 13.2, 6.4, 4.1, "N1")
    p.hall("Paso central", -23.6, -142, 4, 30, 4.1, "N1")
    p.feature("entry", "Hondures", 0.8, -3.2, 6, 2, "N1", angle=180)
    p.feature("entry", "Garcilaso", -43.9, -4.1, 6, 2, "N1", angle=180)
    p.feature("entry", "Martí Molins", -46.1, -239.9, 6, 2, "N1")
    p.feature("metro", "Metro L1, L5, L9 y L10", -12, -19.7, 9, 2, "N1", angle=-90)
    for z, side in ((-44, 0), (-218, 180)):
        sign = 1 if side == 0 else -1
        p.feature("ticket", "Billetes", -33, z + 20 * sign, 6, 3, "N1")
        p.feature("gate", "Rodalies", -24, z + 14 * sign, 10, 1.8, "N1")
        p.feature("lift", "Ascensor", -24.1, z - 10 * sign, 2.7, 2.7, "N2", to="N1")
        p.feature("stairs", "Andén central", -25.5, z, 2.4, 13, "N2", to="N1", angle=side)
        p.feature("escalator", "Andén central", -22.7, z, 2.3, 13, "N2", to="N1", angle=side)


def girona(a):
    a.cite(
        802720583,
        "Girona · circulaciones de alta velocidad",
        "Galería del sótano primero, escaleras y ascensores al nivel de andenes.",
    )
    a.cite(
        802720582,
        "Girona · planta del distribuidor",
        "Recinto junto al desembarco de las escaleras entre los niveles segundo y tercero.",
    )
    a.surface(802720583, "corridor", "Galería de embarque", "N1")
    a.surface(802720582, "hall", "Distribuidor de escaleras", "N2")
    a.surface(1341629356, "cafe", "Cafetería del vestíbulo de alta velocidad", feature=True)
    a.s["notes"] = (
        "Plantas de la galería y el distribuidor de alta velocidad. Se ha rectificado el eje subterráneo "
        "en el punto de acceso a los andenes. Se utiliza la numeración del esquema de viajeros, pues varios "
        "ejes tienen etiquetas contradictorias. El vestíbulo convencional, cotas intermedias y servicios son aproximados."
    )


PUBLIC.update({"71802": passeig, "78806": sagrera, "79300": girona})
