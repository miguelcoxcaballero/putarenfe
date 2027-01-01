"""Andalusian station plans. All coordinates in the local railway frame."""

from geometry import Scene
from railplan import Plan, island, side
from references import wiki

PLANS = {
    "56310": Plan(
        168.1,
        {1: -6, 2: -9.65, 3: -15.7},
        [side(1, 15, 224, 4.4), island(2, 3, 89, 222)],
        service="md",
        inferred=True,
        roof=None,
        name="Huércal-Viator",
        features=(("entry", "Acceso al apeadero", -0.8, 177, 6, 2, "P0", None, -90),),
        sources=(
            (
                wiki("Estación de Huércal-Viator"),
                "Huércal-Viator · terminal provisional",
                "Sustitución temporal de Almería durante el soterramiento y estación de tres vías y dos andenes.",
            ),
        ),
        notes="Se representa el apeadero provisional sin edificio. La isla se ha regularizado entre los ejes aproximados 2 y 3.",
    ),
    "05000": Plan(
        284.8,
        {1: 7.8, 2: 19.3, 3: 23.4, 4: 27.9, 5: 38.9, 6: 43.4, 7: 53.8},
        [island(1, 2, -45, 287), island(4, 5, -45, 364), island(6, 7, -46, 164)],
        (22.5, -55.4, 77.1, 20.2, 8.5),
        kind="terminus",
        service="md",
        services={4: "ld", 5: "av", 6: "av", 7: "av"},
        mapped_numbers=True,
        public_entry=(-5, -65, 0),
        spans={1: (66.9, 304), 3: (-40.9, 318)},
        extras=(
            ("Edificio histórico", 3.3, -1.7, 13, 86, 10, "P0", "classic"),
            ("Galería lateral", 60.2, -28.5, 9.5, 29.8, 7.8, "P0", "modern"),
        ),
        roofs=(
            (14.2, 4, 8.9, 98, 5.8, "P0", "canopy"),
            (33.5, 12, 8.8, 115, 5.8, "P0", "canopy"),
            (49, 58, 7.1, 206, 5.8, "P0", "canopy"),
        ),
        features=(
            ("entry", "Acceso desde la avenida de Andalucía", -3, 3, 7, 2, "P0", None, 90),
            ("taxi", "Taxi", -6, 6, 5, 3),
            ("ticket", "Billetes", 5, -20, 5, 10),
            ("cafe", "Cafetería", 3, 20, 7, 11),
            ("info", "Información", 17, -56, 4, 4),
            ("check", "Embarque de alta velocidad", 39, -54, 16, 5),
            ("wc", "Aseos", 60, -27, 6, 6),
        ),
        sources=(
            (
                "https://www.openstreetmap.org/way/79641006",
                "Granada · estación y marquesinas",
                "Fachada antigua, cabecera transversal, cubiertas y andenes. Posición de la vía 1, con topera retranqueada.",
            ),
            (
                wiki("Estación de Granada"),
                "Granada · reforma para el AVE",
                "Nuevo vestíbulo, edificio histórico, taquillas, cafetería y embarque.",
            ),
        ),
        notes="Se reproduce el haz de viajeros. Se unifica el nombre de los tramos 3A y 3 y se conserva la posición del tercer carril de la vía 4 de forma esquemática.",
    ),
    "54500": Plan(
        60.7,
        {11: -54.8, 10: -50.3},
        [side(11, -171, -17, -5.7), side(10, -171, -17, 5.7)],
        (-52.4, -12, 28, 40, 6.4),
        arrangement="above",
        level_gap=8,
        service="cer",
        mapped_numbers=True,
        inferred=True,
        public_entry=(-38.4, -11, -90),
        features=(
            ("ticket", "Billetes", -50, 3, 7, 4),
            ("gate", "Cercanías", -53, -4, 12, 2),
            ("metro", "Metro · El Perchel", -64, 1, 6, 4),
            ("lift", "Ascensor", -59, -20, 3, 3, "N1", "P0"),
        ),
        sources=(
            (
                wiki("Estación de Málaga-María Zambrano"),
                "Málaga · Cercanías",
                "Dos andenes subterráneos comunicados con el vestíbulo principal.",
            ),
        ),
        notes="Vista independiente del apeadero de las vías 10 y 11 de María Zambrano. El distribuidor superior se ha esquematizado.",
    ),
    "54517": Plan(
        218.7,
        {1: 35.5},
        [side(1, 37, 202, -7)],
        (24, 49, 22, 32, 5.5),
        kind="terminus",
        arrangement="above",
        service="cer",
        spans={1: (40, 222)},
        inferred=True,
        public_entry=(13, 49, 90),
        extras=(
            ("Acceso Alameda Principal", -0.8, -1.2, 10.3, 12.6, 4, "P0", "modern"),
            ("Acceso de la ribera", 25.6, 74.6, 8.3, 8.2, 4, "P0", "modern"),
        ),
        features=(
            ("entry", "Alameda Principal", -4, -6, 5, 2),
            ("gate", "Cercanías", 20, 42, 9, 2),
            ("ticket", "Billetes", 20, 58, 5, 3),
            ("lift", "Ascensor", 31, 59, 3, 3, "N1", "P0"),
        ),
        sources=(
            (
                "https://www.openstreetmap.org/way/835577328",
                "Centro Alameda · vía soterrada",
                "Orientación del tramo terminal bajo la calle y ubicación de la topera.",
            ),
            (
                wiki("Estación de Málaga Centro-Alameda"),
                "Málaga Centro Alameda · terminal",
                "Configuración de vía única y un andén.",
            ),
        ),
        notes="El espacio interior entre las bocas de acceso y la cabecera se ha reducido a un distribuidor.",
    ),
    "54412": Plan(
        120.4,
        {1: -26.4, 2: -19, 3: -14.3, 4: -5},
        [island(1, 2, -98, 78), island(3, 4, -212, 79)],
        (34.5, 57.5, 11.2, 15, 5.2),
        service="cer",
        services={4: "av"},
        passage=46,
        extras=(("Acceso al paso inferior", -0.5, 46, 5.5, 8, 4.3, "P0", "modern"),),
        features=(("ticket", "Billetes", 34, 55, 5, 3),),
        notes="Los Prados. Se recorta el gran haz de vías a los cuatro ejes con parada y los dos andenes de viajeros.",
    ),
    "51100": Plan(
        173.5,
        {1: 2.1, 2: 7},
        [side(1, -103, 121, -5.9), side(2, -103, 121, 5.9)],
        (4.3, 14.5, 30.7, 39.3, 7.6),
        service="cer",
        arrangement="above",
        inferred=True,
        public_entry=(4, -5, 0),
        features=(
            ("ticket", "Billetes", 11, 0, 6, 4),
            ("gate", "Cercanías", 3, 5, 11, 2),
            ("metro", "Metro y tranvía", 18, 20, 6, 3),
            ("lift", "Ascensor", -2, 26, 3, 3, "N1", "P0"),
            ("lift", "Ascensor", 12, 26, 3, 3, "N1", "P0"),
        ),
        notes="Solo se reproduce la estación ferroviaria. El Metro y el tranvía se indican como enlace.",
    ),
    "51050": Plan(
        12,
        {5: -20.6, 3: -15.6, 1: -7.1, 2: -2.1},
        [side(5, -30, 278, -3.6), island(3, 1, -30, 469), side(2, -30, 278, 4.3)],
        (-11.2, -59, 31.9, 58, 8),
        kind="terminus",
        service="cer",
        mapped_numbers=True,
        public_entry=(-27, -34, 90),
        roofs=((-11, 124, 31, 309, 14, "P0", "arch"),),
        features=(("gate", "Cercanías", -11, -38, 15, 2), ("ticket", "Billetes", -20, -53, 7, 3)),
        sources=(
            (
                "https://www.openstreetmap.org/way/146858752",
                "Cartuja · nave de andenes",
                "Dimensiones de la nave, acceso lateral y disposición terminal.",
            ),
            (
                wiki("Estación de La Cartuja"),
                "Cartuja · cubiertas y andenes",
                "Arcos metálicos, dos andenes laterales y andén central más largo.",
            ),
        ),
        notes="Se siguen las longitudes de los polígonos cartografiados. La cubierta de arcos tubulares se simplifica.",
    ),
    "51110": Plan(
        161.5,
        {1: 13.9, 2: 17.6},
        [side(1, -149, 101, -5.4), side(2, -148, 102, 5)],
        (0.4, -16.6, 10.8, 99.9, 6),
        service="cer",
        public_entry=(-5, 8, 90),
        passage=5,
        extras=(("Pabellón del segundo andén", 28.3, -16.5, 5.5, 99.2, 5.7, "P0", "modern"),),
        roofs=((9, -16.6, 5.8, 100, 5, "P0", "canopy"), (22, -16.5, 5.6, 99, 5, "P0", "canopy")),
        features=(("ticket", "Billetes", 0, -15, 4, 4), ("gate", "Cercanías", 4, 8, 7, 2, "P0", None, -90)),
        notes="Pabellones laterales y dos andenes cubiertos.",
    ),
    "51051": Plan(
        12.1,
        {2: -4.9, 1: 0.2},
        [side(2, -148, 64, -5.4), side(1, -148, 64, 5.8)],
        (-1, -22.2, 31.4, 16, 5.3),
        service="cer",
        mapped_numbers=True,
        arrangement="below",
        public_entry=(10, -30, 0),
        roofs=((-11, -17, 9.5, 41, 5, "P1", "canopy"), (6, -17, 9.5, 41, 5, "P1", "canopy")),
        features=(
            ("gate", "Cercanías", -2, -26, 8, 2),
            ("lift", "Ascensor", 10, -22, 3, 3, "P0", "P1"),
            ("lift", "Ascensor", -14, -21, 3, 3, "P0", "P1"),
        ),
        notes="Acceso al Estadio Olímpico desde el paso inferior. Se han agrupado los dos accesos laterales.",
    ),
    "51010": Plan(
        27.6,
        {1: -10.2, 2: -6.2},
        [side(1, -71, 38, -4.5), side(2, -71, 38, 3.8)],
        service="cer",
        inferred=True,
        roof=None,
        features=(("entry", "Acceso al andén", -14.4, -32, 4, 1.8), ("entry", "Acceso al andén", -2.8, -32, 4, 1.8)),
        notes="Se conserva la longitud cartografiada de cada borde. El ancho se ha aproximado a partir del eje.",
    ),
    "50417": Plan(
        93.7,
        {1: -5},
        [side(1, -60, 140, 6.8)],
        (25.2, -7, 10.7, 27.4, 6.1),
        service="md",
        roofs=((0.5, 15, 8.5, 103, 5, "P0", "canopy"),),
        features=(("entry", "Acceso al campus", 3, 6, 6, 2, "P0", None, -90),),
        notes="Apeadero universitario de vía única. Se conserva la marquesina longitudinal.",
    ),
    "51414": Plan(
        159.7,
        {1: -6.3, 2: -1.9},
        [side(1, -104, 96, -5.6), side(2, -104, 96, 5.6)],
        (-4.3, 3.5, 24.8, 77.2, 5.2),
        service="cer",
        arrangement="above",
        inferred=True,
        features=(
            ("ticket", "Billetes", -3, -20, 6, 3),
            ("gate", "Cercanías", -6, -10, 8, 2),
            ("lift", "Ascensor", -11, 19, 3, 3, "N1", "P0"),
            ("lift", "Ascensor", 2, 19, 3, 3, "N1", "P0"),
        ),
        sources=(
            (
                wiki("Estación de San Severiano"),
                "San Severiano · configuración",
                "Dos andenes laterales en el trazado soterrado de Cádiz.",
            ),
        ),
    ),
    "51404": Plan(
        159.5,
        {1: 1, 2: 4.7},
        [side(1, -101, 101, -5.2), side(2, -101, 101, 5.2)],
        (2.6, 1.1, 19.7, 46.5, 5.3),
        service="cer",
        arrangement="above",
        inferred=True,
        features=(
            ("ticket", "Billetes", 2, -14, 5, 3),
            ("gate", "Cercanías", 2, -8, 8, 2),
            ("lift", "Ascensor", -3, 14, 3, 3, "N1", "P0"),
            ("lift", "Ascensor", 9, 14, 3, 3, "N1", "P0"),
        ),
        sources=(
            (
                wiki("Estación de Segunda Aguada"),
                "Segunda Aguada · configuración",
                "Dos andenes laterales en el trazado soterrado de Cádiz.",
            ),
        ),
    ),
    "51409": Plan(
        155.4,
        {1: -1.8, 2: 1.7},
        [side(1, -101, 104, -5), side(2, -101, 104, 5)],
        (-0.3, 1.2, 18.5, 46.1, 5.2),
        service="cer",
        arrangement="above",
        inferred=True,
        features=(
            ("ticket", "Billetes", 0, -15, 5, 3),
            ("gate", "Cercanías", 0, -8, 8, 2),
            ("lift", "Ascensor", -6, 14, 3, 3, "N1", "P0"),
            ("lift", "Ascensor", 6, 14, 3, 3, "N1", "P0"),
        ),
        notes="La posición del pabellón en superficie se ha superpuesto a las dos vías bajo la avenida.",
    ),
    "51407": Plan(
        163.8,
        {1: 9, 2: 13, 3: 1.2},
        [island(1, 3, -17, 281), side(2, -94, 66, 4.4)],
        (-1.4, 3, 9, 34.2, 5.8),
        kind="hybrid",
        spans={3: (53, 301, False)},
        service="cer",
        passage=10,
        features=(("ticket", "Billetes", -1, -8, 4, 3), ("gate", "Cercanías", 1, 12, 5, 2, "P0", None, -90)),
        notes="Se conserva la tercera vía con topera junto al lado de acceso al edificio.",
    ),
}


def victoria_kent(code, clip):
    p = Scene(code, clip, 59.3, "modern", "through", "rail", center=(0, -77))
    p.cite(
        "https://www.openstreetmap.org/way/190239373",
        "Victoria Kent · acceso oriental",
        "Edificio principal sobre las dos vías de Cercanías, longitud y posición de la cabecera.",
        True,
    )
    p.cite(
        "https://www.openstreetmap.org/way/702079100",
        "Victoria Kent · acceso occidental",
        "Posición y dimensiones del segundo pabellón.",
    )
    p.cite(
        wiki("Estación de Victoria Kent"),
        "Victoria Kent · disposición vertical",
        "Tres alturas y dos edificios en los extremos unidos por una gran marquesina.",
    )
    p.scene["notes"] = (
        "Andén representado entre los dos ejes de Cercanías. Se excluyen las vías paralelas de alta velocidad. "
        "Numeración, espesor del andén, niveles, usos de planta superior y servicios esquemáticos."
    )
    p.level("N1", "Andén", -7.4)
    p.level("P0", "Vestíbulos", 0)
    p.level("P1", "Planta superior", 5.7)
    p.track(1, -5.1, -217, 57, "N1", "cer")
    p.track(2, 2.1, -217, 57, "N1", "cer")
    p.platform_between(1, 2, -181, 22)
    for name, x, z in (("Este", -1, 13.2), ("Oeste", -1.2, -167.9)):
        p.hall("Vestíbulo " + name, x, z, 26.2, 53.6, 5.6)
        p.hall("Pabellón " + name, x, z, 18, 29, 4.9, "P1")
        p.feature("entry", "Acceso " + name, x - 13, z, 7, 2, angle=90)
        p.feature("ticket", "Billetes", x + 6, z + 8, 5, 4)
        p.feature("gate", "Cercanías", x, z - 10, 9, 2)
        p.feature("escalator", "Acceso al andén", -1.5, z, 3.1, 15, "N1", to="P0")
        p.feature("lift", "Ascensor", -1.5, z - 11, 2.8, 2.8, "N1", to="P0")
        p.feature("stairs", "Planta superior", x - 6, z + 5, 3, 12, "P0", to="P1")
    p.roof(-1.1, -77.4, 26.1, 127.6, 7.1, "P0", "canopy")
    p.roof(-1.1, -77.4, 16, 127.6, 7.2, "N1", "slab")
    return p


PLANS["54501"] = victoria_kent

PLANS.update(
    {
        "43019": Plan(
            96.5,
            {1: -12.1, 3: -23.5, 5: -27.5, 7: -39.4},
            [island(1, 3, -6, 411), island(5, 7, -6, 226)],
            (-15.7, -16, 55.8, 20, 7.3),
            kind="terminus",
            service="md",
            services={1: "ld", 3: "ld"},
            mapped_numbers=True,
            public_entry=(-8, -29, 0),
            extras=(("Ala de viajeros", 1, 7, 21.5, 26, 6.8, "P0", "modern"),),
            roofs=((-18, 102, 9.7, 216, 6, "P0", "canopy"), (-33.5, 47, 9.5, 106, 6, "P0", "canopy")),
            features=(
                ("ticket", "Billetes", -21, -19, 8, 4),
                ("cafe", "Cafetería", 2, 9, 10, 7),
                ("info", "Información", -9, -14, 5, 4),
                ("wc", "Aseos", 6, -12, 6, 6),
                ("taxi", "Taxi", 18, -2, 7, 3),
            ),
            sources=(
                (
                    "https://www.openstreetmap.org/way/834038199",
                    "Huelva · estación de 2018",
                    "Posición del vestíbulo, toperas, longitud desigual de andenes y cubiertas.",
                ),
            ),
            notes="Se representa la terminal de la avenida de Cádiz. Se han agrupado los volúmenes del edificio de acceso.",
        ),
        "55020": Plan(
            275.1,
            {1: 19.1, 3: 7.7, 2: 23.2, 4: 30.6},
            [island(1, 3, -174, 354), island(2, 4, -174, -55)],
            (27.5, -191.5, 41, 35, 8.5),
            kind="terminus",
            service="md",
            services={1: "ld", 3: "ld"},
            mapped_numbers=True,
            public_entry=(27, -209, 0),
            spans={1: (-170, 365), 3: (-171, 365), 2: (-170, -39), 4: (-172, -39)},
            roofs=((13.5, -73.5, 6.6, 201, 5.7, "P0", "canopy"), (26.9, -115, 4.2, 118, 5.7, "P0", "canopy")),
            features=(
                ("ticket", "Billetes", 37, -195, 8, 4),
                ("info", "Información", 25, -188, 5, 4),
                ("wc", "Aseos", 13, -198, 6, 6),
                ("cafe", "Cafetería", 39, -181, 10, 9),
            ),
            sources=(
                (
                    "https://www.openstreetmap.org/way/22732991",
                    "Algeciras · estación de viajeros",
                    "Cabecera y dos islas con vías de parada numeradas de 1 a 4.",
                ),
                (
                    "https://www.openstreetmap.org/way/863572486",
                    "Algeciras · cubierta principal",
                    "Longitud y posición de la marquesina entre las vías 1 y 3.",
                ),
            ),
            notes="Se conservan los dos andenes de viajeros numerados y sus toperas. Se excluyen los accesos portuarios y vías de servicio.",
        ),
        "55007": Plan(
            57.4,
            {7: 15.1, 5: 20, 3: 28.4},
            [side(7, -115, 295, -6.5), island(5, 3, -107, 294)],
            (1, -2.4, 11.8, 88, 9),
            style="classic",
            service="md",
            services={5: "ld"},
            mapped_numbers=True,
            public_entry=(-4, 5, 90),
            passage=13,
            roofs=((24.6, 29, 6.5, 46, 5.4, "P0", "canopy"), (11, 5, 6.9, 73, 5.4, "P0", "canopy")),
            features=(
                ("ticket", "Billetes", 3, -11, 6, 4),
                ("cafe", "Cafetería", 3, 28, 8, 10),
                ("wc", "Aseos", 3, -32, 6, 6),
            ),
            notes="Se aíslan las tres vías con parada y las dos marquesinas longitudinales de la estación de Ronda.",
        ),
        "02030": Plan(
            270.8,
            {11: 24.15, 13: 20.8, 4: 8.7, 2: 1.8, 1: -3.2, 3: -10.1},
            [side(3, -180, 215, -5.4), island(4, 13, -180, 214)],
            (-2.5, -2.4, 43.3, 34.9, 8.5),
            kind="hybrid",
            stair_angle=180,
            arrangement="above",
            service="av",
            services={11: "md", 13: "md"},
            level_gap=8,
            spans={11: (-147, 218, False), 13: (-37, 218, False)},
            public_entry=(-2, 15, 180),
            features=(
                ("ticket", "Billetes", -9, 9, 7, 4),
                ("check", "Embarque", -2, -4, 12, 5),
                ("wc", "Aseos", 8, -14, 6, 6),
                ("info", "Información", 8, 6, 4, 3),
                ("lift", "Ascensor", 14.6, -14, 3, 3, "N1", "P0"),
                ("lift", "Ascensor", -14.4, -14, 3, 3, "N1", "P0"),
            ),
            sources=(
                (
                    "https://www.openstreetmap.org/way/1200943363",
                    "Antequera AV · edificio",
                    "Planta sobre las vías, cabeceras a diferente distancia y disposición de las dos islas de acceso.",
                ),
                (
                    wiki("Estación de Antequera AV"),
                    "Antequera AV · nivel inferior",
                    "Un andén lateral y otro compartido entre ancho estándar e ibérico, ambos de unos 400 m.",
                ),
            ),
            notes="Las vías 11 y 13 terminan bajo la losa. La vía 13 se asocia a la parte del andén común que queda junto a ella.",
        ),
        "03100": Plan(
            286.9,
            {1: -10, 2: -14.2, 3: -25.5, 4: -28.6, 5: -37.4, 6: -2.6, 7: 0.7},
            [side(1, 21, 339, 4), island(2, 3, 21, 339), island(4, 5, 21, 309), side(5, 21, 225, -4.8)],
            (-7, 7.6, 60, 26.8, 9),
            kind="terminus",
            service="md",
            services={1: "ld", 2: "ld"},
            spans={
                1: (23.3, 360),
                2: (23, 360),
                3: (22.7, 360),
                4: (22.9, 335),
                5: (21.4, 335),
                6: (104.6, 290),
                7: (104.8, 290),
            },
            public_entry=(-11, -5.7, 0),
            inferred=True,
            extras=(("Ala lateral del edificio", -0.5, 50, 8.8, 46, 9.5, "P0", "classic"),),
            features=(
                ("ticket", "Billetes", -22, 3, 9, 5),
                ("info", "Información", -6, 9, 4, 3),
                ("wc", "Aseos", 11, 4, 6, 5),
                ("taxi", "Taxi", -11, -18, 6, 3),
            ),
            sources=(
                (
                    "https://www.openstreetmap.org/way/194822241",
                    "Jaén · estación terminal",
                    "Anchura de la cabecera, orientación, cinco vías de parada y dos toperas retrasadas.",
                ),
                (wiki("Estación de Jaén"), "Jaén · configuración", "Número de andenes y de vías del conjunto."),
            ),
            notes="Se han seguido las cinco posiciones de parada cartografiadas y las dos vías cortas.",
        ),
        "50300": Plan(
            20.2,
            {5: -29.7, 3: -22.1, 1: -14.3, 2: -11.1},
            [island(5, 3, -163, 254), island(3, 1, -163, 254), side(2, -166, 254, 5.8)],
            (2.1, 27.1, 10.9, 79.3, 11),
            style="classic",
            service="md",
            services={1: "ld", 2: "ld"},
            mapped_numbers=True,
            passage=23,
            features=(
                ("ticket", "Billetes", 2, 14, 5, 4),
                ("wc", "Aseos", 2, 52, 5, 5),
                ("info", "Información", 2, 27, 4, 3),
            ),
            notes="Linares-Baeza. Las tres franjas de andén y las cuatro vías de viajeros se separan de la amplia playa de mercancías.",
        ),
    }
)


def santa_ana(code, clip):
    p = Scene(code, clip, 169.9, "modern", "through", "rail", center=(-41, -29))
    p.cite(
        "https://www.openstreetmap.org/way/152910497",
        "Antequera Santa Ana · edificio de viajeros",
        "Disposición de los pabellones junto a las vías y entrada desde el aparcamiento.",
        True,
    )
    p.cite(
        "https://www.openstreetmap.org/way/1484888617",
        "Antequera Santa Ana · paso inferior",
        "Longitud del paso, posición de ascensores y desembarco en los andenes.",
    )
    p.cite(
        "https://www.openstreetmap.org/way/1484888625",
        "Antequera Santa Ana · billetes",
        "Ubicación de la venta de billetes junto al vestíbulo.",
    )
    p.cite(
        wiki("Estación de Antequera-Santa Ana"),
        "Antequera Santa Ana · disposición",
        "Cinco vías de ancho estándar, dos ibéricas y tres plataformas con marquesinas.",
    )
    p.scene["notes"] = (
        "Andenes escalonados siguiendo el plano ferroviario. Numeración de vías directas, zonas de embarque, "
        "longitudes de cubierta y desniveles aproximados. No se representa el complejo técnico."
    )
    p.level("N1", "Paso entre andenes", -4.3)
    p.level("P0", "Vestíbulo y andenes", 0)
    for n, x in ((7, -78.1), (5, -66.8), (6, -62.2), (4, -51.3), (2, -43.8), (1, -39), (3, -33.5)):
        p.track(
            n,
            x,
            -485 if n not in (7, 5) else -348,
            435 if n in (1, 2, 3) else 38,
            type="md" if n in (7, 5) else "av",
            **({"passenger": False} if n in (1, 2) else {}),
        )
    p.platform_between(7, 5, -332, -50)
    p.platform_between(6, 4, -481, -50)
    p.platform([3], -28.2, 173, 7, 477)
    p.hall("Vestíbulo", -7, -61.3, 34, 109, 8)
    p.hall("Paso entre andenes", -45, -67, 58, 9.6, 4, "N1")
    for x, z, d, w in ((-72.5, -163, 185, 7), (-56.7, -241, 334, 7.2), (-28.2, 137, 374, 6.7)):
        p.roof(x, z, w, d, 5.3)
    p.feature("entry", "Acceso principal", -2, -6.5, 10, 2, angle=180)
    p.feature("ticket", "Venta de billetes", -3, -72, 13, 6)
    p.feature("info", "Información", -0.3, -28, 4, 3)
    p.feature("wc", "Aseos", 6, -66, 5, 6)
    p.feature("cafe", "Cafetería", -6, -99, 12, 11)
    p.feature("check", "Embarque", -11, -43, 14, 5)
    for x in (-72.5, -56.7, -16):
        p.feature("lift", "Ascensor", x, -69, 3, 3, "N1", to="P0")
        p.feature("escalator", "Acceso a los andenes", x, -60, 3.8, 13, "N1", to="P0")
    return p


PLANS["02003"] = santa_ana
