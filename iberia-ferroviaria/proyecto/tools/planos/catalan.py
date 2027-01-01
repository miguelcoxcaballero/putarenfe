"""Public passenger diagrams for Catalonia. Widths and bearings follow the rail map."""

from geometry import Scene
from railplan import Plan, island, side
from references import wiki

TRENSCAT = "https://www.trenscat.com/renfe/"


def diagram(path, title, scope):
    return (TRENSCAT + "images/" + path, "Trenscat · " + title, scope)


def guide(slug, title, scope):
    return (TRENSCAT + slug + "_ct.html", "Trenscat · " + title, scope)


PLANS = {
    "78801": Plan(
        145.6,
        {1: 4.3, 2: 0.7},
        [side(1, -119, 78, 3.8), side(2, -119, 78, -3.9)],
        (-9.8, -88.5, 8, 20.9, 5.5),
        style="modern",
        service="cer",
        mapped_numbers=True,
        passage=45,
        roofs=((-3.1, -48, 3.4, 79, 4.7, "P0", "canopy"), (7.7, -47, 3.4, 79, 4.7, "P0", "canopy")),
        features=(
            ("ticket", "Billetes", -10.3, -94, 4, 3),
            ("gate", "Rodalies", -7, -83, 5, 2, "P0", None, -90),
            ("lift", "Ascensor", -3, 45, 2.4, 2.5, "N1", "P0"),
            ("lift", "Ascensor", 8, 45, 2.4, 2.5, "N1", "P0"),
        ),
        sources=(
            diagram(
                "linia15/torrebaro/sch-vies_torrebaro.gif",
                "Torre Baró",
                "Dos andenes laterales, edificio lateral y paso inferior.",
            ),
            guide("torrebaro", "Torre Baró · estación", "Ampliación de los andenes a 200 m y ascensores."),
        ),
        notes="Se prolongan hasta unos 200 m los andenes cartografiados más cortos, incorporando la reforma de 2019.",
    ),
    "78802": Plan(
        179,
        {4: -30.1, 2: -19.6, 1: -14.8, 3: -4.3},
        [island(4, 2, -198, -1), island(1, 3, -197, 1)],
        (-17.5, -69, 28.5, 29.3, 6.6),
        arrangement="above",
        service="cer",
        mapped_numbers=True,
        public_entry=(-17, -54.4, 180),
        features=(
            ("entry", "Acceso este", -3.4, -65, 6, 2, "P0", None, -90),
            ("ticket", "Billetes", -10, -79, 6, 3),
            ("gate", "Rodalies", -17, -62, 12, 2),
            ("escalator", "Escalera mecánica", -27, -71, 2.2, 12, "N1", "P0"),
            ("escalator", "Escalera mecánica", -7.3, -71, 2.2, 12, "N1", "P0"),
        ),
        sources=(
            diagram(
                "linia15/standreuarenal/sch-vies_standreuarenal-gran.gif",
                "Fabra i Puig",
                "Vestíbulo de superficie, dos accesos y dos islas inferiores para las vías 1 a 4.",
            ),
        ),
        notes="La curvatura de los andenes se sustituye por su sección central.",
    ),
    "79004": Plan(
        358,
        {1: -71, 0: -58.2, 2: -52.5, 4: -39.8},
        [island(1, 0, -80, 130), island(2, 4, -80, 130)],
        (-55, 8.3, 25.9, 26.9, 6.7),
        arrangement="above",
        service="cer",
        mapped_numbers=True,
        public_entry=(-52.6, -5.2, 0),
        features=(
            ("ticket", "Billetes", -55, 1, 7, 3),
            ("wc", "Aseos", -63, 0.8, 4, 4),
            ("gate", "Rodalies", -55, 16, 11, 2),
            ("lift", "Ascensor", -63, 20, 3, 3, "N1", "P0"),
            ("lift", "Ascensor", -46, 20, 3, 3, "N1", "P0"),
        ),
        sources=(
            diagram(
                "standreuc/sch-vies_standreu22-gran.gif",
                "Sant Andreu · 2022",
                "Dos islas bajo el vestíbulo, pares 1 y 0 y 2 y 4, líneas pasantes exteriores.",
            ),
            guide("standreucomtal", "Sant Andreu · estación", "Vestíbulo de 696 m² y dos andenes de 210 m."),
        ),
        notes="Se representa la estación abierta en 2022. Quedan fuera las vías de alta velocidad sin parada.",
    ),
    "79309": Plan(
        179.9,
        {2: 11.5, 1: 15.9, 3: 24.5, 5: 28.5, 7: 34.3},
        [side(2, -136, 238, -8.4), island(1, 3, -64, 402), island(5, 7, -54, 189)],
        (-4, 1.8, 11, 47.3, 8.5),
        style="classic",
        service="md",
        mapped_numbers=True,
        passage=36,
        public_entry=(-9.5, 0, 90),
        roofs=((5.4, 0, 7, 52, 5, "P0", "canopy"), (20.3, 0, 5, 55, 5, "P0", "canopy")),
        features=(
            ("ticket", "Billetes", -4, -10, 5, 4),
            ("wc", "Aseos", -4, 17, 5, 4),
            ("taxi", "Taxi", -22, 1, 5, 3),
            ("lift", "Ascensor", 6.9, 32, 2.7, 2.7, "N1", "P0"),
            ("lift", "Ascensor", 20.2, 32, 2.6, 2.6, "N1", "P0"),
        ),
        sources=(
            diagram(
                "linia02/figueres/sch-vies_figueres.gif",
                "Figueres",
                "Disposición de los tres andenes, edificio histórico y cruce entre andenes.",
            ),
            guide("figueres", "Figueres · estación", "Ubicación de las marquesinas y accesibilidad del paso inferior."),
        ),
        notes="Se ha aproximado la forma del tercer andén a partir de las vías 5 y 7 del esquema.",
    ),
}


def bcn_underground(code, clip):
    # Lengths are those of each measured platform. A small symbol in the
    # published Trenscat drawing is not a survey of the shape of the hall.
    configs = {
        "78805": (
            63,
            (-18, -87),
            {1: -23.4, 2: -12.2},
            [(1, 2, -188, 13)],
            [("Vestíbulo de la plaza", -16.7, -58.1, 29, 137.8)],
            diagram(
                "linia15/plcatalunya/sch-vies_plcatalunya-gran.gif",
                "Plaça de Catalunya",
                "Vestíbulo bajo la plaza, andén central y correspondencia con Metro.",
            ),
            "Nivel superior común y andén en curva rectificado. Se omiten las vías contiguas del metro.",
        ),
        "71802": (
            44.8,
            (33, 140),
            {2: 31.4, 1: 35.1},
            [(2, -3.6, 12, 272), (1, 3.8, 12, 272)],
            [("Passeig de Gràcia", 50, -11.2, 30, 51.7), ("Pau Claris y Roger de Llúria", 33.3, 168, 45, 24)],
            guide(
                "passeiggracia",
                "Passeig de Gràcia",
                "Vestíbulos, dos andenes laterales de 260 m y conexiones con el metro.",
            ),
            "Se conservan los dos vestíbulos de Passeig de Gràcia, con superficies publicadas de 1.550 y 265 m², y el de Pau Claris y Roger de Llúria.",
        ),
        "78804": (
            52.6,
            (13, 114),
            {1: 11.4, 2: 15.4},
            [(1, -5.7, 15, 214), (2, 5.7, 16, 214)],
            [("Vilanova", 12.5, 38, 33, 33), ("Nàpols", 16, 183, 35, 34)],
            diagram(
                "linia15/arcdetriomf/sch-vies_arcdetriomf-gran.gif",
                "Arc de Triomf",
                "Dos vestíbulos de Vilanova y Nàpols y dos andenes laterales.",
            ),
            "Las dos franjas cartografiadas por vía se agrupan como andén lateral.",
        ),
        "79009": (
            45,
            (-33, 100),
            {4: -50, 3: -37.3, 2: -28.9, 1: -15.5},
            [(4, 3, -7, 214), (2, 1, -7, 214)],
            [("Vestíbulo de El Clot", -33, -3, 44, 28)],
            diagram(
                "linia15/clotarago/sch-vies_clotarago_gran.gif",
                "El Clot",
                "Dos islas junto a cuatro vías. Vestíbulo con acceso desde Aragó y Meridiana.",
            ),
            "Se simplifican los pasillos de intercambio con el metro.",
        ),
        "78806": (
            179.4,
            (-24, -130),
            {2: -28.9, 1: -19.3},
            [(2, 1, -231, -31)],
            [("Intercambiador de La Sagrera", -21.5, -31, 47.5, 58), ("Martí Molins", -32, -223, 35, 39)],
            guide(
                "lasagrerameridiana",
                "La Sagrera-Meridiana",
                "Dos vestíbulos, uno común con el metro, y andén de 200 × 6,4 m.",
            ),
            "Se rectifica la curva. El ancho se ajusta al promedio publicado de 6,4 m.",
        ),
    }
    h, center, rails, platforms, halls, citation, note = configs[code]
    p = Scene(code, clip, h, "modern", "through", "rail", center=center)
    p.cite(*citation, primary=True)
    p.scene["notes"] = note + " Vestíbulos, recorridos interiores, alturas y servicios esquemáticos."
    p.level("N2", "Andenes de Rodalies", -12)
    p.level("N1", "Vestíbulo" if len(halls) == 1 else "Vestíbulos", -5)
    z0 = min(a[2] for a in platforms)
    z1 = max(a[3] for a in platforms)
    for n, x in rails.items():
        p.track(n, x, z0 - 15, z1 + 15, "N2", "cer")
    for n, b, start, end in platforms:
        if b in rails:
            p.platform_between(n, b, start, end)
        else:
            x = rails[n] + (1.7 + abs(b) / 2) * (1 if b > 0 else -1)
            p.platform([n], x, (start + end) / 2, abs(b), end - start, "N2")
    limits = [(z0, z1)]
    for name, x, z, w, d in halls:
        p.hall(name, x, z, w, d, 4.65, "N1")
        p.feature("entry", name, x - w / 2, z, 7, 2, "N1", angle=90)
        p.feature("gate", "Rodalies", x, z - d * 0.31, 11, 2, "N1")
        p.feature("ticket", "Billetes", x + 3, z - d * 0.42, 5, 2, "N1")
        for a in p.scene["platforms"]:
            u = a["x"]
            pos = max(a["z"] - a["d"] / 2 + 8, min(a["z"] + a["d"] / 2 - 8, z))
            p.feature("stairs", "Andén", u, pos, min(3.2, a["w"] - 0.3), 13, "N2", to="N1")
            if a["w"] > 4:
                p.feature("lift", "Ascensor", u, pos + 10, 2.7, 2.7, "N2", to="N1")
        pieces = []
        for a, b in limits:
            if a < z - d / 2:
                pieces.append((a, min(b, z - d / 2)))
            if b > z + d / 2:
                pieces.append((max(a, z + d / 2), b))
        limits = pieces
    name, x, z, w, d = halls[0]
    p.feature("metro", "Enlace con el metro", x + w / 2, z, 7, 2, "N1", angle=-90)
    left = min(a["x"] - a["w"] / 2 for a in p.scene["platforms"])
    right = max(a["x"] + a["w"] / 2 for a in p.scene["platforms"])
    for a, b in limits:
        if b - a > 4:
            p.roof((left + right) / 2, (a + b) / 2, right - left + 5, b - a, 6.8, "N2", "slab")
    if code == "78804":
        p.feature("bus", "Barcelona Nord", 31, 184, 5, 2, "N1")
    return p


def camp(code, clip):
    p = Scene(code, clip, 103.3, "modern", "through", "rail", center=(0, -63))
    p.cite(
        "https://www.openstreetmap.org/way/75569265",
        "Camp de Tarragona · plataforma y paso",
        "Extremos de los dos andenes y pasarela de conexión con la estación de viajeros.",
        True,
    )
    p.cite(
        "https://www.openstreetmap.org/way/172811661",
        "Camp de Tarragona · vestíbulo",
        "Huella del edificio, acceso principal y conexión con los andenes.",
    )
    p.cite(
        wiki("Estación de Camp de Tarragona"),
        "Camp de Tarragona · vías",
        "Cuatro vías exteriores con acceso al andén y cuatro centrales sin parada.",
    )
    p.scene["notes"] = (
        "Ocho ejes de ancho estándar, cuatro de paso. Numeración central, alzados, cubiertas e interiores aproximados."
    )
    p.level("P0", "Andenes y estación", 0)
    p.level("P1", "Pasarela de acceso", 7.4)
    for n, x in ((7, -53.4), (5, -39.4), (3, -33.4), (1, -28.8), (2, -23.9), (4, -19.6), (6, -13.7), (8, -0.6)):
        p.track(n, x, -310, 183, type="av", **({"passenger": False} if n < 5 else {}))
    p.platform_between(7, 5, -288, 150)
    p.platform_between(6, 8, -287, 150)
    p.hall("Vestíbulo del Camp", 32, 75.5, 36, 132, 9)
    p.hall("Pasarela de los andenes", -12.5, 122, 78, 11.8, 4.7, "P1")
    for x in (-46.4, -7.2):
        p.roof(x, 15, 8.8, 197, 5.3)
        p.feature("escalator", "Pasarela", x, 111, 4, 20, "P0", to="P1")
        p.feature("lift", "Ascensor", x, 124, 3, 3, "P0", to="P1")
    p.feature("entry", "Acceso principal", 49, 57, 9, 2, angle=-90)
    p.feature("ticket", "Billetes", 24, 37, 11, 5)
    p.feature("info", "Información", 35, 57, 6, 4)
    p.feature("check", "Embarque", 32, 90, 16, 6)
    p.feature("cafe", "Cafetería", 38, 24, 12, 11)
    p.feature("wc", "Aseos", 44, 130, 6, 6)
    p.feature("bus", "Autobuses", 18, -49, 7, 3)
    p.feature("escalator", "Acceso a la pasarela", 22, 113, 4.2, 19, "P0", to="P1")
    return p


def vilafant(code, clip):
    p = Scene(code, clip, 162.6, "modern", "through", "rail", center=(-39, 44))
    p.cite(
        "https://www.openstreetmap.org/way/200155400",
        "Figueres Vilafant · estación",
        "Edificio principal, acceso por la plaza, paradas, ejes y marquesinas.",
        True,
    )
    p.cite(
        "https://www.openstreetmap.org/way/200160035",
        "Figueres Vilafant · andén 3 y 5",
        "Andén central y posición transversal de las vías de ancho estándar.",
    )
    p.scene["notes"] = (
        "Se representan las cuatro vías con andén y las dos directas. "
        "Se ha limitado la zona jugable a 420 m de cada isla. Paso inferior, vías centrales, alturas e interiores esquemáticos."
    )
    p.level("N1", "Paso entre andenes", -4.4)
    p.level("P0", "Vestíbulo y andenes", 0)
    for n, x in ((6, -93.6), (4, -80.5), (2, -73), (1, -68.2), (3, -60.5), (5, -47.6)):
        p.track(n, x, -218, 260, type="av", **({"passenger": False} if n < 3 else {}))
    p.platform_between(6, 4, -185, 235)
    p.platform_between(3, 5, -185, 235)
    p.hall("Vestíbulo", 1, -4, 27.7, 63, 8)
    p.hall("Paso entre andenes", -45, 1.5, 90, 10.5, 4.1, "N1")
    p.feature("entry", "Entrada principal", 14, -7, 8, 2, angle=-90)
    p.feature("ticket", "Billetes", 2, -24, 8, 5)
    p.feature("wc", "Aseos", 8, 1, 5, 5)
    p.feature("check", "Embarque", 0, -11, 11, 5, angle=90)
    p.feature("cafe", "Cafetería", 6, 18, 8, 9)
    for x in (-87.1, -53.9, -6):
        if x < -10:
            p.roof(x, 28, 5.5, 99.5, 5.2)
        p.feature("stairs", "Paso inferior", x, 7, 3.7, 11, "N1", to="P0")
        p.feature("lift", "Ascensor", x, -1.5, 3, 3, "N1", to="P0")
    return p


PLANS.update(dict.fromkeys(("78805", "71802", "78804", "79009", "78806"), bcn_underground))
PLANS.update({"04104": camp, "04307": vilafant})


def lleida(code, clip):
    p = Scene(code, clip, 135.8, "classic", "hybrid", "plan", center=(23, -85))
    p.cite(
        TRENSCAT + "images/lleida/adif_planol_lleidapirineus.jpg",
        "Adif · plano de Lleida Pirineus publicado por Trenscat",
        "Posición relativa del edificio histórico, anexo, accesos, aseos, billetes y pasos bajo las vías.",
        True,
    )
    p.cite(
        *diagram(
            "lleida/sch-vies_lleida.gif",
            "Lleida · esquema de vías",
            "Separación de los haces ibérico y de ancho estándar, vías cortas 01 y 02 y ubicación de las cinco plataformas.",
        )
    )
    p.cite(
        *guide(
            "lleida",
            "Lleida Pirineus",
            "Longitud de los andenes de ancho ibérico, cubrición de acero y vidrio de 24 m y conexión con el edificio de 2003.",
        )
    )
    p.cite(
        "https://www.openstreetmap.org/way/49493288",
        "Lleida · edificio",
        "Huella histórica, acceso, anexo, posición de ascensores y escala de la planta.",
    )
    p.scene["notes"] = (
        "Edificios y servicios según la planta de viajeros. Las vías 01 y 02 tienen topera propia. "
        "Se han alineado cinco andenes. Se omiten las vías de servicio 7 a 9. "
        "Alturas salvo la marquesina, extremos de andén y distribución comercial aproximados."
    )
    p.level("N1", "Paso entre andenes", -4.5)
    p.level("P0", "Vestíbulo y andenes", 0)
    for n, x in ((1, 14.7), (2, 18.3), (3, 29.4), (4, 41.4), (5, 45.5), (6, 59.1)):
        p.track(n, x, -382 if n <= 3 else -277, 196, type="av" if n < 4 else "md")
    p.track("01", 3.3, 34.8, 194, type="av", through=False)
    p.track("02", 0.1, 35, 194, type="av", through=False)
    p.platform([1, "01"], 9, -91.5, 7.8, 541)
    p.platform(["02"], -3.6, 106.5, 4.1, 145)
    p.platform_between(2, 3, -316, 84)
    p.platform_between(3, 4, -246, 79)
    p.platform_between(5, 6, -178, 72)
    p.hall("Edificio de viajeros", -2.7, -75.5, 15.3, 115, 13)
    p.hall("Anexo de alta velocidad", -7.5, 6, 25, 48, 9, style="modern")
    p.hall("Paso entre andenes", 20.5, 17.8, 71, 12.6, 4.2, "N1", "modern")
    p.roof(33, -53, 56, 224, 24, "P0", "arch")
    p.roof(-8.2, -44.8, 3.8, 39.6, 4.9)
    p.feature("entry", "Plaza de Ramon Berenguer IV", -10.4, -98, 8, 2, angle=90)
    p.feature("entry", "Entrada al anexo", -19, 4, 8, 2, angle=90)
    p.feature("ticket", "Billetes", -5, -68, 14, 4, angle=90)
    p.feature("cafe", "Cafetería", -2, -108, 8, 11)
    p.feature("info", "Información", -3, -87, 4, 3)
    p.feature("wc", "Aseos", 0, -34, 6, 9)
    p.feature("check", "Embarque de alta velocidad", -1, 4, 11, 5)
    p.feature("taxi", "Taxi", -49, -51, 6, 3)
    p.feature("bus", "Autobuses", -18, -161, 8, 3)
    for x in (-12.3, 23.9, 35.8, 52.3):
        p.feature("stairs", "Paso inferior", x, 21, 3.3, 11, "N1", to="P0")
        p.feature("lift", "Ascensor", x, 13, 2.7, 2.7, "N1", to="P0")
    p.feature("escalator", "Escaleras mecánicas", -15, 7, 3.2, 17, "N1", to="P0", angle=180)
    return p


def tarragona(code, clip):
    # Reverse the geographic frame to face the ends of the bay tracks.
    p = Scene(code, clip, 231.5, "classic", "hybrid", "plan", center=(18, 38))
    p.cite(
        TRENSCAT + "images/tarragona/adif_planol_tarragona.jpg",
        "Adif · plano de Tarragona publicado por Trenscat",
        "Posición relativa del edificio, accesos, billetes, aseos y cruce entre andenes.",
        True,
    )
    p.cite(
        *diagram(
            "tarragona/sch-vies_tarragona.gif",
            "Tarragona · esquema de vías",
            "Andenes 1 y 3, 2 y 6, 6 y 8, y andén en fondo de saco de la vía 5.",
        )
    )
    p.cite(
        *guide(
            "tarragona",
            "Tarragona · andenes",
            "Ampliación del segundo andén, ascensores y escaleras del paso inferior.",
        )
    )
    p.cite(
        "https://www.openstreetmap.org/way/77502863",
        "Tarragona · edificio",
        "Dimensiones de fachada, acceso del paseo de España y posición de los aseos.",
    )
    p.scene["notes"] = (
        "Planta de viajeros combinada con la configuración del segundo andén tras la ampliación. "
        "Se mantiene la numeración discontinua. El haz de vías se ha rectificado y se omiten ramales portuarios. "
        "Alturas, acabados e interiores aproximados."
    )
    p.level("N1", "Paso entre andenes", -4.2)
    p.level("P0", "Vestíbulo y andenes", 0)
    for n, x in ((1, 20.2), (2, 25), (6, 35.9), (8, 42.5)):
        p.track(n, x, -190, 266, type="md")
    p.track(3, 8.9, 62.6, 257, type="md", through=False)
    p.track(5, 5.3, 62.6, 257, type="md", through=False)
    p.platform([1, 3], 14.55, 34.5, 7.7, 391)
    p.platform_between(2, 6, -157, 245)
    p.platform_between(6, 8, -88, 217)
    p.platform([5], 1.3, 145.5, 4.6, 171)
    p.hall("Estación de Tarragona", 2, 6, 16.5, 81, 9.3)
    p.hall("Paso entre andenes", 26, -16.2, 32, 20.6, 3.9, "N1", "modern")
    p.feature("entry", "Passeig d’Espanya", -5.7, 8, 8, 2, angle=90)
    p.feature("ticket", "Billetes", 3, 29, 11, 4, angle=90)
    p.feature("info", "Información", 5, 17, 4, 3)
    p.feature("wc", "Aseos", 4, -26, 6, 6)
    p.feature("cafe", "Cafetería", 2, -12, 9, 8)
    p.feature("gate", "Acceso a los andenes", 9, 4, 9, 2, angle=-90)
    for x in (14.5, 30.5, 39.2):
        p.feature("stairs", "Paso inferior", x, -14, 2.7, 15, "N1", to="P0")
        if x < 35:
            p.feature("lift", "Ascensor", x, -25, 2.8, 2.8, "N1", to="P0")
            p.feature("escalator", "Escalera mecánica", x, -3, 3, 12, "N1", to="P0")
    return p


def girona(code, clip):
    p = Scene(code, clip, 15.6, "modern", "through", "rail", center=(44, -84))
    p.cite(
        *diagram(
            "girona/sch-girona.gif",
            "Girona · esquema de vías",
            "Cuatro vías convencionales elevadas y cuatro subterráneas de alta velocidad. Pares 11 y 13, 12 y 14.",
        ),
        primary=True,
    )
    p.cite(
        *guide(
            "girona",
            "Girona · niveles",
            "Enlace cubierto, satélite en superficie, embarque, distribuidor intermedio y dos andenes de 400 m a 26 m de profundidad.",
        )
    )
    p.cite(
        wiki("Estación de Gerona"),
        "Girona · disposición",
        "Relación de la estación convencional elevada con la estación de alta velocidad.",
    )
    p.scene["notes"] = (
        "Situación de las dos estaciones y niveles según el esquema de viajeros. "
        "Se han alineado las dos orientaciones y se han omitido las vías cortas sin servicio regular. "
        "Se usa la numeración de la planta y las paradas del mapa, donde algunos ejes de vía tienen etiquetas contradictorias. "
        "Volúmenes, desniveles intermedios, comercios y longitudes de pasillos aproximados."
    )
    p.level("N3", "Andenes de alta velocidad", -26)
    p.level("N2", "Distribuidor", -17.5)
    p.level("N1", "Embarque de alta velocidad", -8.5)
    p.level("P0", "Vestíbulos", 0)
    p.level("P1", "Andenes convencionales", 7.4)
    for n, x in ((4, 8), (2, 18.2), (1, 23.5), (3, 33.1)):
        p.track(n, x, -333, 164, "P1", "md")
    p.platform([4], 2.65, -94, 6.9, 284, "P1")
    p.platform_between(4, 2, -313, 134)
    p.platform_between(1, 3, -313, 135)
    for n, x in ((13, 78.35), (11, 85.35), (12, 89.35), (14, 96.35)):
        p.track(n, x, -344, 123, "N3", "av")
    p.platform_between(13, 11, -318, 82)
    p.platform_between(12, 14, -318, 82)
    p.hall("Vestíbulo de Girona", 15, 0, 44, 90, 7.3)
    p.hall("Pasillo de conexión", 52, -16.5, 30, 7.3, 4.9)
    p.hall("Vestíbulo de alta velocidad", 81.6, -40, 29, 62, 7.1)
    p.hall("Embarque", 84, -30, 36, 126, 8.2, "N1")
    p.hall("Distribuidor de alta velocidad", 88.5, 7.5, 26, 18.8, 8.2, "N2")
    for x, w in ((2.5, 6.3), (13, 6.5), (28.3, 6)):
        p.roof(x, -52, w, 157, 5.3, "P1")
        p.feature("stairs", "Trenes convencionales", x, -19, 3.4, 18, "P0", to="P1")
        p.feature("lift", "Ascensor", x, 12, 2.8, 2.8, "P0", to="P1")
    p.roof(87.35, -167, 26, 330, 8.2, "N3", "slab")
    p.roof(87.35, 50, 26, 66, 8.2, "N3", "slab")
    p.feature("entry", "Plaza de España", -6, -16, 11, 2, angle=90)
    p.feature("entry", "Acceso sur", -7, 41, 7, 2, angle=90)
    p.feature("ticket", "Billetes", 13, 28, 12, 4)
    p.feature("info", "Información", 14, -4, 4, 3)
    p.feature("wc", "Aseos", 26, -10, 5, 6)
    p.feature("bus", "Estación de autobuses", 66, -82, 8, 3)
    p.feature("ticket", "Alta velocidad", 89, -51, 8, 5)
    p.feature("wc", "Aseos", 93.6, -89.3, 5.4, 4.5, "N1")
    p.feature("check", "Embarque", 80, -43, 18, 6, "N1")
    p.feature("stairs", "Acceso al embarque", 70.5, -65, 3.8, 10, "N1", to="P0")
    for x, i in ((77, 586643323), (79.7, 802720588)):
        p.feature("escalator", "Acceso al embarque", x, -62.2, 2.2, 15.2, "N1", to="P0", angle=180, osmWay=i)
    for x, i in ((86.6, 802720585), (91.5, 802720586)):
        p.feature("escalator", "Distribuidor de vías", x, 19.5, 2.4, 20.8, "N2", to="N1", osmWay=i)
    for x, i, j, k in ((81.85, 802720578, 802720581, 802720576), (92.85, 802720579, 802720580, 802720577)):
        for dx, way in ((-0.86, i), (0.86, j)):
            p.feature("escalator", "Andén de alta velocidad", x + dx, -2.5, 1.52, 11.6, "N3", to="N2", osmWay=way)
        p.feature("escalator", "Andén de alta velocidad", x, 14.4, 2.4, 8.4, "N3", to="N2", angle=180, osmWay=k)
        p.feature("lift", "Ascensor directo", x, 28, 2.9, 2.9, "N3", to="N1")
    return p


PLANS.update({"78400": lleida, "71500": tarragona, "79300": girona})
