"""Valencian and south-eastern station plans. Distances in local metres."""

from geometry import Scene
from railplan import Plan, island, side
from references import wiki

VALENCIA_GUIDE = "https://www.seat61.com/stations/valencia.htm"


def sorolla(code, clip):
    p = Scene(code, clip, 190.9, "sorolla", "terminus", "rail", center=(121, 40))
    p.cite(
        "https://www.openstreetmap.org/way/554720470",
        "OpenStreetMap · Joaquín Sorolla",
        "Huella del edificio y accesos. Topes y marquesinas cartografiadas en las vías OSM 1028305586 y 1028334927.",
        True,
    )
    p.cite(
        VALENCIA_GUIDE, "The Man in Seat 61 · València", "Localización de las dos estaciones, números de vía y accesos."
    )
    p.cite(
        wiki("Estación de Valencia-Joaquín Sorolla"),
        "Joaquín Sorolla · distribución",
        "Seis vías de ancho estándar y tres de ancho ibérico.",
    )
    p.scene["notes"] = (
        "Configuración de nueve vías previa a la ampliación definitiva. Se han rectificado las curvas al final de las "
        "marquesinas y regularizado los bordes de la planta pública de la estación. Alturas y mobiliario aproximados. La vía lateral 7 se identifica por su posición relativa."
    )
    p.level("P0", "Vestíbulo y andenes", 0)
    axes = (99, 112.2, 116.4, 129.6, 134.4, 147.6, 169.1, 177.8, 181.6)
    starts = (-104, -104, -104, -104, -103, -103, 15.6, -173, -173)
    ends = (133, 284, 291, 291, 285, 133, 285, 285, 187)
    for j, u in enumerate(axes):
        p.track(j + 1, u, starts[j], ends[j], type="av" if j < 6 else "ld")
    p.platform_between(1, 2, -109, 124)
    p.platform_between(3, 4, -109, 281)
    p.platform_between(5, 6, -109, 122)
    p.platform([7], 164, 144, 6.6, 270)
    p.platform([8], 173, -7, 5.9, 354)
    p.platform([9], 186.3, 1, 5.8, 366)
    p.hall("Vestíbulo de Joaquín Sorolla", 133, -142, 70, 66, 9)
    p.hall("Acceso de San Vicente Mártir", 76, -115, 44, 54, 8)
    p.hall("Enlace a las vías laterales", 160.5, -51, 14, 116, 7.5, "P0", "modern")
    p.hall("Vestíbulo lateral", 161, -189, 54, 28, 8, "P0", "modern")
    p.roof(123, 6, 62, 230, 9, "P0", "sorolla")
    p.roof(123, 200, 12, 158, 6, "P0", "canopy")
    p.roof(178, 4, 22, 358, 7, "P0", "canopy")
    p.feature("entry", "Calle de San Vicente Mártir", 74.6, -91.6, 12, 2, angle=180)
    p.feature("bus", "Enlace con Estació del Nord", 65, -73, 19, 6)
    p.feature("taxi", "Taxis", 36, -107, 17, 5, angle=90)
    p.feature("ticket", "Billetes", 67, -129, 17, 5)
    p.feature("info", "Información", 90, -119, 5, 3)
    p.feature("cafe", "Cafetería", 117, -166, 17, 10)
    p.feature("wc", "Aseos", 156, -164, 8, 7)
    p.feature("check", "Embarque de alta velocidad", 124, -130, 20, 7)
    p.feature("gate", "Acceso a las vías laterales", 160, -124, 9, 3)
    return p


def nord(code, clip):
    p = Scene(code, clip, 195, "valencia-nord", "terminus", "rail", center=(2, 251))
    p.cite(
        "https://www.openstreetmap.org/way/10153012",
        "OpenStreetMap · Estació del Nord",
        "Planta en U de Demetri Ribes. Perímetro, accesos, longitudes y posición escalonada de los topes.",
        True,
    )
    p.cite(VALENCIA_GUIDE, "The Man in Seat 61 · València", "Nave principal, billetes y vías laterales.")
    p.scene["notes"] = (
        "Se representa la planta pública y la nave de arcos metálicos. Se han omitido las dependencias de uso interno. "
        "Se conserva la planta pública de los pasillos y locales de ambas alas. Alturas, mobiliario y accesos de embarque aproximados."
    )
    p.level("P0", "Vestíbulo modernista y andenes", 0)
    for n, u, start, end in (
        (1, 19.9, 69.2, 532),
        (2, 15.6, 69.5, 532),
        (3, 7.3, 69.6, 532),
        (4, 3.4, 69.6, 519),
        (5, -5.2, 70, 519),
        (6, -8.9, 69.9, 387),
        (7, -22.1, 220.2, 386),
        (8, -26, 220.3, 374),
        (21, 28.1, 227.2, 533),
        (22, 31.9, 227.1, 498),
    ):
        p.track(n, u, start, end, type="cer" if n not in (1, 2, 3, 4) else "md")
    p.platform_between(1, 21, 61, 527)
    p.platform_between(2, 3, 61, 524)
    p.platform_between(4, 5, 61, 509)
    p.platform([6, 7], -13.4, 219, 5.2, 316)
    p.platform([8], -32.7, 287, 9.6, 154)
    p.platform([22], 35.1, 354, 2.7, 270)
    p.hall("Vestíbulo de Demetri Ribes", 2.5, -2, 72, 24, 13)
    p.hall("Cabecera de los andenes", 6, 35.5, 46, 51, 10, "P0", "modern")
    p.hall("Ala de Bailén", -23, 106, 12, 192, 11, "P0", "classic")
    p.hall("Ala de Alicante", 33.5, 106, 9, 192, 11, "P0", "classic")
    p.roof(6, 106, 46, 192, 24, "P0", "valencia-nord")
    for u, z, w, d in (
        (-32.7, 282, 7, 134),
        (-15.4, 282, 8.5, 147),
        (-1, 323, 5, 235),
        (11.5, 323, 5, 235),
        (24, 323, 4.7, 235),
        (35.2, 322, 3, 205),
    ):
        p.roof(u, z, w, d, 5.7, "P0", "canopy")
    p.feature("entry", "Carrer de Xàtiva", -9.6, -10, 11, 2)
    p.feature("entry", "Plaza de Toros", 13.2, -10, 11, 2)
    p.feature("entry", "Carrer de Bailén", -28.7, 23, 9, 2, angle=90)
    p.feature("ticket", "Taquillas de la estación", -5, 4, 15, 4)
    p.feature("info", "Información", 17, 1, 5, 3)
    p.feature("gate", "Acceso a Cercanías", 6, 47, 24, 3)
    p.feature("cafe", "Cafetería", -23, 65, 8, 19)
    p.feature("retail", "Comercios", 33.5, 53, 7, 18)
    p.feature("wc", "Aseos", -23, 100, 7, 6)
    p.feature("metro", "Metrovalencia · Xàtiva", -14, -26, 11, 4)
    return p


def castello(code, clip):
    p = Scene(code, clip, 33.4, "modern", "through", "rail", center=(-22, -10))
    p.cite(
        wiki("Estación de Castellón de la Plana"),
        "Castelló · estación soterrada",
        "Tres niveles, con edificio público, distribuidor y seis vías servidas por tres islas.",
    )
    p.scene["notes"] = (
        "Los tres niveles siguen la distribución publicada. Longitudes y alturas aproximadas. "
        "La anchura de las islas se ha deducido de la separación entre ejes de vía. Numeración orientativa."
    )
    p.level("N2", "Andenes", -12)
    p.level("N1", "Distribuidor", -5)
    p.level("P0", "Vestíbulo", 0)
    for j, u in enumerate((0.7, -8.1, -19.5, -26.6, -37.4, -50.6)):
        p.track(j + 1, u, -233, 202, "N2", "ld" if j < 4 else "cer")
    for j in (1, 3, 5):
        p.platform_between(j, j + 1, -215 if j < 5 else -93, 185 if j < 5 else 53)
    p.hall("Nivel de distribución", -22, -18, 62, 37, 5, "N1", "modern")
    p.hall("Vestíbulo del Pintor Oliet", -13.5, -19.8, 48.4, 107.5, 9)
    p.roof(-24, -130, 61, 175, 10, "N2", "slab")
    p.roof(-24, 110, 61, 180, 10, "N2", "slab")
    p.feature("entry", "Calle del Pintor Oliet", 10.7, -21, 11, 2, angle=-90)
    p.feature("ticket", "Billetes", -20, -55, 14, 5)
    p.feature("cafe", "Cafetería", -25, 17, 12, 11)
    p.feature("retail", "Tiendas", -32, -12, 6, 16)
    p.feature("escalator", "Acceso al distribuidor", -14, -25, 4, 13, "N1", to="P0")
    p.feature("lift", "Ascensor", -5, -11, 3, 3, "N1", to="P0")
    for a in p.scene["platforms"]:
        p.feature("escalator", "Ascenso al distribuidor", a["x"], -18, min(3.5, a["w"] - 0.3), 15, "N2", to="N1")
    return p


def murcia(code, clip):
    p = Scene(code, clip, 97.4, "murcia", "hybrid", "rail", center=(-25, 220))
    p.cite(
        "https://www.openstreetmap.org/way/28047491",
        "Murcia del Carmen · edificio histórico",
        "Fachada histórica y relación con el vestíbulo de la nueva estación.",
        True,
    )
    p.cite(
        "https://www.openstreetmap.org/way/1212033141",
        "Murcia del Carmen · ampliación",
        "Planta del conjunto y ejes de la pareja de vías soterradas.",
    )
    p.cite(
        wiki("Estación de Murcia del Carmen"),
        "Murcia · configuración intermedia",
        "Andén central soterrado de alta velocidad junto a los servicios en superficie.",
    )
    p.scene["notes"] = (
        "Estado transitorio de la integración ferroviaria. Se representa el par soterrado de alta velocidad y una "
        "selección de vías de viajeros en superficie. Se omiten vías auxiliares y fases de obra. Niveles e interiores aproximados."
    )
    p.level("N1", "Alta velocidad", -7.5)
    p.level("P0", "Vestíbulo y superficie", 0)
    p.track(2, -9.3, 54, 540, "N1", "av", False)
    p.track(4, 4.3, 54, 540, "N1", "av", False)
    p.platform_between(2, 4, 49, 492)
    p.track(13, -48.8, 68, 300, "P0", "md", False)
    p.track(15, -52.4, 68, 366, "P0", "cer", False)
    p.track(17, -66.5, 96, 301, "P0", "cer", False)
    p.track(19, -74.4, 96, 366, "P0", "md", False)
    p.track(21, -84.9, 96, 273, "P0", "md", False)
    p.platform([13], -45.4, 166.5, 3.4, 175)
    p.platform_between(15, 17, 86, 285)
    p.platform_between(19, 21, 88, 269)
    p.hall("Edificio histórico del Carmen", -3.4, -1.4, 10, 91, 11, "P0", "murcia")
    p.hall("Conexión entre edificios", 0.6, 60, 28, 42, 7)
    p.hall("Vestíbulo de alta velocidad", -15, 131, 56, 104, 10, "P0", "modern")
    p.roof(-3, 341, 24, 315, 7.3, "N1", "slab")
    p.roof(-60, 168, 10, 142, 5.2)
    p.roof(-79.5, 168, 6, 142, 5.2)
    p.feature("entry", "Plaza de la Industria", 1.6, -6, 9, 2, angle=-90)
    p.feature("entry", "Acceso de alta velocidad", 13, 144, 15, 2, angle=-90)
    p.feature("ticket", "Billetes", -21, 110, 12, 4)
    p.feature("check", "Embarque de alta velocidad", -18, 135, 13, 6)
    p.feature("gate", "Acceso a Cercanías", -39, 144, 12, 2, angle=90)
    p.feature("escalator", "Acceso al andén soterrado", -2.5, 160, 4, 16, "N1", to="P0")
    p.feature("lift", "Ascensor", -2.5, 141, 3, 3, "N1", to="P0")
    return p


def carrus(code, clip):
    # La boca está desplazada de los ejes. La escalinata baja desde la
    # esquina de Óscar Esplá al distribuidor bajo la avenida de la Libertad.
    p = Scene(code, clip, 57.5, center=(30.4, 5))
    node = next(n for n in clip["nodes"] if n[0] == 382984855)
    x, z = p.project(*node[2:4])
    p.cite("https://www.openstreetmap.org/node/382984855", "OpenStreetMap · acceso a Carrús",
           "Posición de la boca. Vías 27701738 y 569284150 en el tramo subterráneo.")
    p.cite(wiki("Estación de Elche-Carrús"), "Estación de Elche-Carrús",
           "Tramo bajo la avenida de la Libertad, cruce con Óscar Esplá y vestíbulo reformado.")
    p.scene["notes"] = (
        "Estación subterránea. Se mantienen los dos ejes del levantamiento ferroviario y la posición "
        "de la boca de acceso. El andén, las profundidades y la distribución bajo la avenida se han "
        "estimado para la simulación. Numeración de vías orientativa."
    )
    p.level("N2", "Andén central", -10.8)
    p.level("N1", "Vestíbulo de Óscar Esplá", -4.7)
    p.track(1, 25.3, -106, 114, "N2", "cer")
    p.track(2, 35.5, -106, 114, "N2", "cer")
    p.platform_between(1, 2, -90, 100)
    for a, b in ((-106, z - 11), (z + 11, 114)):
        p.roof(30.4, (a + b) / 2, 15, b - a, 5.75, "N2", "slab")
    # El borde exterior de la escalera coincide con el nodo de calle.
    landing = x + 4.7 * 1.91 + 1.6
    p.hall("Distribuidor de Carrús", (landing + 36) / 2, z, 36 - landing, 22, 4.1, "N1")
    p.feature("entry", "Avenida de la Libertad · Óscar Esplá", landing, z, 4.1, 1.6, "N1", angle=90)
    p.feature("ticket", "Venta de billetes", 16.7, z + 8.6, 5, 2.4, "N1")
    p.feature("gate", "Cercanías", 22.1, z, 7.3, 1.8, "N1", angle=90)
    p.feature("stairs", "Acceso al andén central", 29.2, z, 3.1, 12, "N2", to="N1")
    p.feature("lift", "Ascensor al andén", 32.2, z - 6, 2.1, 2.2, "N2", to="N1")
    return p


PLANS = {
    "03216": sorolla,
    "65000": nord,
    "65300": castello,
    "61200": murcia,
    "65003": Plan(
        8.3,
        {2: -11.9, 1: -8.7},
        [side(2, -114, 90, -4), side(1, -114, 90, 4)],
        (-3.5, -16.6, 30.8, 45.6, 6),
        arrangement="above",
        service="cer",
        mapped_numbers=True,
        inferred=True,
        notes="Se ha prolongado el recorte de los andenes visibles en la planta del edificio.",
    ),
    "66212": Plan(
        150.5,
        {1: -26.8, 2: -22.8, 3: -18.7},
        [side(1, -243, 0, -3.9), side(3, -196, 1, 4.6)],
        (-5.8, 8.9, 14.3, 28.5, 5),
        service="cer",
        notes="Se conserva la vía de paso entre las dos plataformas.",
    ),
    "65002": Plan(
        97.3,
        {3: -26.8, 2: -17.3, 1: -13.3},
        [island(3, 2, -8, 390), side(1, -19, 286, 4.5)],
        service="cer",
        roof=None,
        notes="Se omiten apartaderos y vías de mercancías de la Font de Sant Lluís.",
    ),
    "60911": Plan(
        285.7,
        {
            1: -78.5,
            2: -69.5,
            3: -66,
            4: -52,
            5: -48.5,
            6: -38.9,
            7: -34.7,
            9: -4.4,
            10: 2.2,
            11: 6.9,
            12: 15.2,
            13: 19.7,
            14: 28.4,
        },
        [
            island(1, 2, 98, 516),
            island(3, 4, 97, 562),
            island(5, 6, 96, 490),
            island(9, 10, 73, 465),
            island(11, 12, 74, 351),
            island(13, 14, 73, 256),
        ],
        (9.4, -10.2, 68, 101.8, 12),
        kind="terminus",
        style="classic",
        service="cer",
        services={1: "av", 2: "av", 3: "av", 4: "av", 5: "ld", 6: "ld", 7: "ld", 9: "md", 10: "md"},
        mapped_numbers=True,
        spans={7: (98, 199, False)},
        track_flags={"9": {"historical": True, "passenger": False}},
        extras=(
            ("Vestíbulo de alta velocidad", -53.5, 68, 61, 56, 9, "P0", "modern"),
            ("Cabecera de Cercanías", 8, 56.5, 62, 32, 8, "P0", "modern"),
        ),
        roofs=((-55, 207, 59, 219, 8, "P0", "canopy"), (11, 177, 44, 205, 10, "P0", "arch")),
        features=(
            ("ticket", "Billetes", 7, -23, 14, 5),
            ("info", "Información", 1, 21, 5, 4),
            ("check", "Embarque de alta velocidad", -49, 77, 16, 6),
            ("gate", "Cercanías", 10, 66, 18, 3),
        ),
        public_entry=(9, -61, 0),
        notes="Cabeceras diferenciadas de Cercanías y larga distancia. La vía de servicio junto a la 6 se rotula como 7. La antigua vía 9 está en desuso y se omite la 8. Se ha rectificado el abanico de ambas cabeceras.",
    ),
    "62109": Plan(29.7, {1: -7.2, 2: -3.4}, [side(1, -44, 31, -4.1), side(2, -46, 30, 3.3)], service="cer", roof=None),
    "03410": Plan(
        47.1,
        {3: 42.9, 1: 50.1, 2: 55, 4: 62.3},
        [side(3, -24, 385, -8.7), side(4, -24, 386, 9.6)],
        (-5.4, -12.5, 48.1, 34.6, 8),
        service="av",
        arrangement="below",
        public_entry=(-3.4, 4.7, 180),
        extras=(("Distribuidor bajo los andenes", 47.1, -7.9, 57, 9.5, 5, "P0", "modern"),),
        sources=(
            (
                wiki("Estación de Elche Alta Velocidad"),
                "Elche Alta Velocidad · dos plantas",
                "Cuatro vías en primera planta, andenes laterales y vestíbulo a nivel de la calle.",
            ),
        ),
        features=(("ticket", "Billetes", -8, -20, 9, 4), ("check", "Control de equipajes", 7, -5, 9, 5)),
    ),
    "62103": Plan(
        78.8,
        {1: 31.7, 2: 40.9},
        [side(1, -90, 105, -4.2), side(2, -90, 105, 4.2)],
        (0, 10.4, 23.3, 50.7, 5),
        arrangement="above",
        service="cer",
        inferred=True,
        extras=(("Galería de acceso", 29, 10.4, 36, 18, 4, "P0", "modern"),),
    ),
    "62102": carrus,
    "03213": Plan(
        119,
        {3: 20.4, 1: 26.9, 2: 31.3, 4: 39.2},
        [side(3, -225, 175, -6.6), side(4, -225, 174, 6.6)],
        (-4.5, -8.5, 20.1, 74, 8),
        service="av",
        passage=7,
        features=(("ticket", "Billetes", -7, -27, 6, 4), ("check", "Control de equipajes", -4, -3, 9, 5)),
    ),
    "66202": Plan(
        90.6,
        {1: 5.8},
        [side(1, -50, 56, -3)],
        (-13.5, 0.5, 16.2, 40.3, 9),
        service="md",
        style="classic",
        mapped_numbers=True,
        roof=None,
        notes="Estación convencional de Requena. Su representación no implica servicio comercial en la fecha de la partida.",
    ),
    "64100": Plan(
        61.2,
        {10: -17.7, 8: -8.4, 6: -4.8, 4: 5.6, 2: 13.8, 1: 17.8},
        [island(10, 8, 51, 161), island(6, 4, 49, 208), island(4, 2, 50, 206), side(1, -352, 406, 4.8)],
        (2, 8, 13, 73.6, 8),
        kind="hybrid",
        style="classic",
        service="cer",
        services={1: "ld", 2: "ld"},
        spans={10: (54, 170, False), 8: (52, 170, False), 6: (52, 217, False), 4: (55, 220, False)},
        notes="Se muestran las dos vías principales y cuatro vías en topera del lado norte.",
    ),
    "60900": Plan(
        149.5,
        {3: -21, 1: -14.4, 2: 11.9, 4: 15.7},
        [side(1, -134, 163, 4), side(2, -134, 163, -4)],
        (-1.25, -2.9, 14.7, 48.5, 9),
        style="classic",
        inferred=True,
        notes="El edificio de La Encina se ha estrechado para respetar el paso entre los dos haces rectificados. Se omiten las vías de mercancías.",
    ),
    "65200": Plan(
        29,
        {4: -32.5, 2: -22.8, 1: -18.9, 3: -14.8, 5: -10.3, 7: -1.7},
        [island(4, 2, -156, 104), side(5, -218, 195, 3.8), side(7, -212, -46, 3.3)],
        (0, -4, 12.1, 31.9, 8),
        kind="hybrid",
        style="classic",
        service="cer",
        services={1: "ld", 2: "ld"},
        spans={7: (-218, -47, False)},
        passage=20.2,
        inferred=True,
        sources=(
            (
                wiki("Estación de Sagunto"),
                "Sagunt · andenes",
                "Edificio de dos alas y paso inferior que comunica el andén central con el principal.",
            ),
        ),
        notes="Se simplifican la bifurcación y los extremos de andén. El paso inferior conecta el andén central con el principal.",
    ),
    "61307": Plan(
        63.4,
        {1: -9.9, 2: -4.9, 3: 5.2, 4: 9.4},
        [side(1, 29, 312, -6.5), island(2, 3, 29, 317), side(4, 29, 310, 6.5)],
        (0, 16, 60, 26, 12),
        kind="terminus",
        style="classic",
        service="ld",
        extras=(
            ("Ala lateral", -24, 45, 11, 32, 7, "P0", "classic"),
            ("Ala lateral", 24, 45, 11, 32, 7, "P0", "classic"),
        ),
        features=(("ticket", "Billetes", -12, 16, 10, 4), ("info", "Información", 8, 19, 4, 3)),
        notes="Los andenes exteriores y el central se ajustan a las cuatro toperas cartografiadas. No se representa el patio auxiliar.",
    ),
    "05951": Plan(
        82.2,
        {1: -4.9, 2: -12.8},
        [island(1, 2, 11.6, 81)],
        (-5.3, 5.2, 21.8, 12.8, 6),
        kind="terminus",
        service="cer",
        notes="Estación de ancho métrico junto a la plaza de Bastarreche.",
    ),
    "06006": Plan(
        24.7,
        {2: -23, 1: -15},
        [island(1, 2, -99, 64)],
        (-1, -22, 11, 62, 10),
        style="classic",
        service="cer",
        roof=None,
        inferred=True,
        historical=True,
        notes="Representación histórica de Lorca Sutullena a partir de los trazados en desuso y sus andenes. No equivale al proyecto de soterramiento.",
    ),
    "06005": Plan(
        75.9,
        {1: -32, 2: -28},
        [side(1, -82, 102, -4), side(2, -82, 102, 4)],
        (-3, 0.5, 16, 27, 6),
        service="av",
        roof=None,
        inferred=True,
        projected=True,
        notes="Corredor proyectado de alta velocidad en Lorca. Se combina el eje en obras con el edificio de viajeros de superficie. No implica apertura del servicio.",
    ),
}
