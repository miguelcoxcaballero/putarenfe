"""Madrid, Castile and the central Iberian railway corridors."""

from geometry import Scene
from railplan import Plan, island, side
from references import wiki


def principe_pio(code, clip):
    p = Scene(code, clip, 321.8, "classic", "hybrid", "plan", center=(39, 123))
    p.scene["planKind"] = "interchange"
    p.cite(
        "https://www.crtm.es/media/eqth4g3p/90_18_es_articulo_principepio.pdf#page=5",
        "CRTM · Príncipe Pío, secciones y plantas de viajeros",
        "Págs. 5–8. Pabellones de superficie, posición de los enlaces con Cercanías y Metro, dos plantas interurbanas con 6,10 m de desnivel.",
        True,
    )
    p.cite(
        "https://www.crtm.es/media/fpziskbz/plano_zonal_metro_principepio.pdf",
        "CRTM · plano zonal de Príncipe Pío",
        "Orientación de los accesos del paseo de la Florida y la cuesta de San Vicente.",
    )
    p.cite(
        "https://www.openstreetmap.org/way/28998678",
        "Príncipe Pío · estación",
        "Huella de la antigua estación del Norte y su relación con el centro comercial y el paso de viajeros.",
    )
    p.cite(
        "https://www.openstreetmap.org/way/1279075088",
        "Príncipe Pío · distribución a los andenes",
        "Galería transversal frente a las cuatro toperas, flanqueada por las dos vías pasantes.",
    )
    p.cite(
        "https://www.openstreetmap.org/way/119181157",
        "Príncipe Pío · acceso del intercambiador",
        "Posición del pabellón principal sobre las dos plantas de autobuses.",
    )
    p.scene["notes"] = (
        "Plano oficial de las conexiones del intercambiador combinado con el plano de vías y accesos públicos. "
        "Se han alineado los pabellones, reducido la galería comercial y simplificado los enlaces subterráneos. "
        "Distribución interior de Cercanías, alturas y mobiliario aproximados. No se representa el trazado de Metro."
    )
    p.level("N2", "Autobuses · nivel inferior", -12.1)
    p.level("N1", "Intercambiador y conexión con Metro", -6)
    p.level("P0", "Cercanías y galería de acceso", 0)
    for n, x, z0, z1 in (
        (2, -19.5, -65, 370),
        (3, -9.2, 38, 361),
        (4, -5.3, 38, 291),
        (6, 2.5, 38, 290),
        (7, 6.7, 37, 211),
        (1, 21.7, -65, 265),
    ):
        p.track(n, x, z0, z1, type="cer" if n < 3 else "md", through=n < 3)
    p.platform_between(2, 3, 33, 347)
    p.platform_between(4, 6, 32, 275)
    p.platform_between(7, 1, 31, 242)
    for x, z, w, d in ((-14.4, 110, 7, 150), (-1.4, 110, 4.4, 150), (13.8, 107, 9, 142)):
        p.roof(x, z, w, d, 6, "P0", "canopy")
    p.roof(0, -5, 59, 76, 15, "P0", "arch")
    p.hall("Vestíbulo de Cercanías", 1.1, 6.2, 37.4, 50, 12, "P0", "modern")
    p.hall("Pabellón de acceso", -27.8, -7, 11.4, 72, 12)
    p.hall("Cuerpo de la antigua estación", 53, -39, 57.5, 71, 13)
    p.hall("Galería de la antigua estación", 65, 111, 59, 215, 13, "P0", "modern")
    p.hall("Pabellón del paseo de la Florida", 117.6, 13, 22, 47, 5.2, "P0", "modern")
    p.hall("Pabellón del intercambiador", 130.3, 135.5, 9.5, 32, 4.6, "P0", "modern")
    p.hall("Distribuidor de Cercanías y Metro", 14.2, -4.7, 71, 33, 5.8, "N1", "modern")
    p.hall("Conexión peatonal", 70.5, -6, 41.6, 23, 5.8, "N1", "modern")
    for level in ("N1", "N2"):
        p.hall("Intercambiador del paseo de la Florida", 114.6, 64.7, 46.6, 178, 5.8, level, "modern")
        p.feature("bus", "Autobuses interurbanos", 116, 72, 13, 34, level)
        p.feature("lounge", "Zona de espera", 113, 38, 9, 20, level)
        p.feature("info", "Información de viajeros", 119, 111, 5, 3, level)
    p.feature("entry", "Acceso principal de Cercanías", -23.9, -43.5, 8, 2)
    p.feature("entry", "Paseo de la Florida", 128.6, 9, 9, 2, angle=-90)
    p.feature("entry", "Acceso norte del intercambiador", 135.1, 133, 7, 2, angle=-90)
    p.feature("entry", "Cuesta de San Vicente", 61.9, -74.7, 8, 2)
    p.feature("ticket", "Billetes", -9, 1, 11, 4)
    p.feature("gate", "Cercanías y regionales", 0.5, 24, 24, 3)
    p.feature("retail", "Centro comercial", 54, 45, 17, 36)
    p.feature("cafe", "Restauración", 69, 98, 19, 28)
    p.feature("metro", "Metro L6, L10 y Ramal", 37, -12, 14, 4, "N1")
    p.feature("stairs", "Enlace con Metro", 6.7, -5.5, 4, 10, "N1", to="P0", angle=90)
    p.feature("lift", "Ascensor de la estación", 14.4, -12, 3, 3, "N1", to="P0")
    p.feature("escalator", "Acceso a la plaza", 116, 8, 5.5, 18, "N1", to="P0")
    p.feature("escalator", "Acceso norte", 130, 132, 4.3, 17, "N1", to="P0")
    p.feature("escalator", "Plantas de autobuses", 105, 25, 5, 19, "N2", to="N1")
    p.feature("escalator", "Plantas de autobuses", 123, 120, 5, 19, "N2", to="N1")
    p.feature("lift", "Ascensor del intercambiador", 115, 21, 3.2, 3.2, "N2", to="P0")
    return p


PLANS = {
    "10000": principe_pio,
    "18101": Plan(
        16.3,
        {1: -20.8, 2: -16.6},
        [side(1, 14, 220, -5.7), side(2, 14, 222, 5.7)],
        (-18, 29, 39, 44, 5.3),
        arrangement="above",
        service="cer",
        mapped_numbers=True,
        level_gap=9,
        public_entry=(1, 14, -90),
        extras=(("Acceso de la Puerta del Sol", 4.3, -4, 20.6, 13, 4, "P0", "modern"),),
        features=(("metro", "Metro L1, L2 y L3", -21, 10, 9, 4), ("gate", "Acceso a Cercanías", -16, 23, 12, 2)),
        notes="Apeadero soterrado de la Puerta del Sol. Se han agrupado los distribuidores entre la entrada y el nivel ferroviario.",
    ),
    "18002": Plan(
        9.5,
        {3: -36.4, 1: -31.9, 2: -12.4, 4: -7.9, 6: 31.9, 8: 40.1},
        [
            side(3, -235, -37, -5.4),
            island(1, 2, -237, -39),
            side(4, -239, -41, 5.4),
            side(6, -245, -46, -5.4),
            side(8, -248, -49, 5.4),
        ],
        (-1, -34, 108, 58, 6),
        arrangement="above",
        service="cer",
        mapped_numbers=True,
        extras=(("Acceso de Castellana", -13.9, 2.2, 68.5, 14.4, 4, "P0", "modern"),),
        features=(
            ("metro", "Metro L6, L8 y L10", 26, -12, 12, 4),
            ("ticket", "Billetes", -17, -19, 10, 4),
            ("gate", "Cercanías", -22, -30, 20, 3),
            ("gate", "Cercanías", 35, -32, 12, 3),
        ),
        notes="Los andenes de los dos túneles se representan en una cota común. Se ha simplificado la conexión con Metro.",
    ),
    "18001": Plan(
        19.3,
        {1: 26.2, 2: 30.6},
        [side(1, -231, -27, -7.4), side(2, -231, -27, 7.4)],
        (28, -42, 33, 25, 4.5),
        arrangement="above",
        service="cer",
        mapped_numbers=True,
        features=(("gate", "Cercanías", 28, -46, 10, 3),),
        notes="Plano de las dos vías del túnel de Recoletos. El distribuidor se esquematiza en la cabecera sur.",
    ),
    "98305": Plan(
        179.8,
        {1: -27.2, 2: -8.1},
        [island(1, 2, -100, 134)],
        (-17.5, 0, 50, 54, 5.5),
        kind="terminus",
        arrangement="above",
        service="cer",
        inferred=True,
        features=(
            ("metro", "Metro L8", -31, 13, 11, 4),
            ("gate", "Acceso a Cercanías", -14, -17, 13, 3),
            ("ticket", "Billetes", -4, 20, 7, 4),
            ("escalator", "Acceso al andén", -12.5, 0, 3.8, 13, "N1", "P0"),
        ),
        sources=(
            (
                "https://www.vialibre-ffe.com/pdf/infografia556.pdf",
                "Vía Libre · Acceso ferroviario a Barajas T4",
                "Esquema de la línea y de las dos vías terminales. Fotografía del andén central y su acceso por escalera mecánica.",
            ),
        ),
        notes="Se representa la estación ferroviaria bajo la terminal T4. Se omiten el edificio aeroportuario y las vías del Metro.",
    ),
    "35609": Plan(
        88.1,
        {1: 63.5, 2: 66.9},
        [side(1, -133, 48, -4.3), side(2, -131, 47, 4.1)],
        (65, 20, 26, 38, 5),
        arrangement="above",
        service="cer",
        level_gap=8,
        features=(("metro", "Metro L3", 65, 35, 8, 3), ("gate", "Acceso a Cercanías", 64, 7, 11, 2)),
        notes="Se ha simplificado la galería entre la glorieta y la estación de Cercanías.",
    ),
    "97201": Plan(
        110.6,
        {2: 10.5, 1: 14.1},
        [side(2, -129, 110, -4.8), side(1, -50, 180, 4.8)],
        (-6.5, 24, 21, 31, 6),
        service="cer",
        mapped_numbers=True,
        passage=11,
        roofs=((5.8, 28, 4.5, 99, 5, "P0", "canopy"), (18.9, 42, 4.4, 115, 5, "P0", "canopy")),
        notes="El vestíbulo se limita al acceso del lado del hospital y al paso inferior entre andenes.",
    ),
    "60100": Plan(
        179.7,
        {1: -14.3, 2: -10.6, 3: -2.5, 4: 1.5, 5: 9.7, 6: 14.8},
        [side(1, -90, 70, -5.4), island(2, 3, -94, 70), island(4, 5, -94, 52)],
        (-13.2, 22.4, 43.3, 52.7, 6),
        arrangement="above",
        service="cer",
        roofs=(
            (-19, 0, 5, 85, 5, "N1", "canopy"),
            (-6.5, 0, 4.5, 85, 5, "N1", "canopy"),
            (5.5, 0, 4.5, 85, 5, "N1", "canopy"),
        ),
        features=(("gate", "Cercanías", -8, 34, 11, 3),),
    ),
    "37001": Plan(
        94.3,
        {3: -48.5, 1: -36.6, 2: -32.2, 4: -20.8, 6: -15.5},
        [island(3, 1, -42, 199), island(2, 4, -41, 199), side(6, -41, 205, 7.3)],
        (-1.2, 47.9, 15.1, 59.4, 6),
        service="cer",
        passage=28,
        mapped_numbers=True,
        features=(("metro", "Metro L3", -1, 65, 8, 3),),
    ),
    "70002": Plan(
        144,
        {1: -16.1, 2: -10.1},
        [side(1, -95, 112, -5), side(2, -95, 112, 5)],
        (-8.8, 22.2, 39.8, 57.9, 7),
        arrangement="above",
        service="cer",
        inferred=True,
        roofs=((-20.2, 5, 4.8, 81, 5, "N1", "canopy"), (-6, 5, 4.8, 81, 5, "N1", "canopy")),
        features=(("gate", "Cercanías", -12, 44, 10, 3),),
    ),
}

PLANS.update(
    {
        "37200": Plan(
            154.2,
            {1: 28.7, 2: 35.4, 3: 39.7, 4: 45, 5: 59, 6: 63.3, 7: 75.3},
            [side(1, -164, 271, -5.7), island(4, 5, -111, 326), island(6, 7, -111, 135)],
            (12.6, 43.4, 20.2, 125.9, 11.3),
            kind="hybrid",
            arrangement="below",
            service="av",
            services={5: "md", 6: "md", 7: "md"},
            public_entry=(-21, 62, 90),
            spans={5: (-108, 345, False), 6: (-108, 154, False), 7: (-108, 154, False)},
            extras=(
                ("Acceso desde la plaza", -9, 61, 23, 14, 9, "P0", "modern"),
                ("Distribuidor bajo vías", 48.2, 47, 51, 32, 6.8, "P0", "modern"),
            ),
            roofs=(
                (25.2, 39, 5.7, 147, 5.4, "P1", "canopy"),
                (52.4, 39, 9.7, 147, 5.4, "P1", "canopy"),
                (69.3, 39, 7.9, 147, 5.4, "P1", "canopy"),
            ),
            features=(
                ("ticket", "Billetes", 11, 14, 9, 4),
                ("info", "Información", 6, 59, 5, 4),
                ("check", "Embarque de alta velocidad", 17, 39, 13, 5, "P0", None, -90),
                ("wc", "Aseos", 13, -8, 6, 6),
                ("cafe", "Cafetería", 12, 89, 12, 10),
                ("lift", "Ascensor", 25, 58, 3, 3, "P0", "P1"),
                ("lift", "Ascensor", 52, 58, 3, 3, "P0", "P1"),
                ("lift", "Ascensor", 69, 58, 3, 3, "P0", "P1"),
            ),
            sources=(
                (
                    wiki("Estación de Ciudad Real"),
                    "Ciudad Real · accesos",
                    "Plataforma elevada, un andén lateral y dos centrales, con acceso por escaleras mecánicas.",
                ),
                (
                    "https://www.openstreetmap.org/way/263095384",
                    "Ciudad Real · edificio de viajeros",
                    "Huella longitudinal, puerta de la plaza, vías elevadas y tres toperas convencionales.",
                ),
            ),
            notes="Se representa el haz actual de siete vías, con las tres vías convencionales retranqueadas.",
        ),
        "37300": Plan(
            17.7,
            {1: 17.4, 2: 21.6, 3: 25.9, 4: 30.1, 5: 39.2, 6: 43.5, 7: 51.6},
            [side(1, -279, 96, -5.7), island(4, 5, -282, 187), island(6, 7, -200, 94)],
            (-0.5, 4.6, 20.7, 102.3, 10),
            service="av",
            services={5: "md", 6: "md", 7: "md"},
            passage=5,
            features=(
                ("ticket", "Billetes", 0, -20, 8, 4),
                ("check", "Embarque de alta velocidad", 7, 4, 13, 5, "P0", None, -90),
                ("wc", "Aseos", 3, 41, 6, 6),
                ("info", "Información", -2, 14, 5, 4),
                ("lift", "Ascensor", 13, 1, 3, 3, "N1", "P0"),
                ("lift", "Ascensor", 34.5, 1, 3, 3, "N1", "P0"),
                ("lift", "Ascensor", 47.4, 1, 3, 3, "N1", "P0"),
            ),
            sources=(
                (
                    wiki("Estación de Puertollano"),
                    "Puertollano · andenes",
                    "Un andén lateral, dos centrales y comunicación bajo las vías.",
                ),
            ),
            notes="Se muestran los cuatro ejes de alta velocidad y tres vías convencionales con acceso al andén.",
        ),
        "60600": Plan(
            143.2,
            {1: 87.1, 2: 92.2, 3: 108.6, "A": 113.4, 4: 118.3, 5: 132.1, 6: 135.7, 7: 147.6, 8: 157.1},
            [side(1, -100, 102, -8), island(2, 3, -139, 270), island(4, 5, -109, 328), island(6, 7, -110, 350)],
            (30, -4, 50, 114, 10),
            service="av",
            services={1: "md", 2: "md", 3: "ld", "A": "md"},
            passage=-17,
            mapped_numbers=True,
            public_entry=(4, -9, 90),
            extras=(
                ("Galería de Vialia", 38, -97.5, 46, 73, 9, "P0", "modern"),
                ("Vestíbulo de trenes", 65.5, -50, 21, 115, 8.5, "P0", "modern"),
            ),
            roofs=(
                (82, 1, 7.8, 201, 6, "P0", "canopy"),
                (100.6, 1, 10.5, 202, 6, "P0", "canopy"),
                (124.4, 42, 9.3, 284, 6, "P0", "canopy"),
                (141, 42, 8.6, 281, 6, "P0", "canopy"),
            ),
            features=(
                ("ticket", "Billetes", 43, -30, 10, 5),
                ("check", "Embarque de alta velocidad", 67, -22, 14, 6, "P0", None, -90),
                ("wc", "Aseos", 25, -43, 7, 6),
                ("info", "Información", 38, -4, 5, 4),
                ("retail", "Centro comercial", 30, -95, 23, 29),
                ("cafe", "Cafetería", 20, 29, 13, 11),
                ("bus", "Estación de autobuses", 33, 80, 10, 4),
                ("lift", "Ascensor", 82, -21, 3, 3, "N1", "P0"),
                ("lift", "Ascensor", 100, -21, 3, 3, "N1", "P0"),
                ("lift", "Ascensor", 125, -21, 3, 3, "N1", "P0"),
                ("lift", "Ascensor", 141, -21, 3, 3, "N1", "P0"),
            ),
            sources=(
                (
                    "https://www.openstreetmap.org/way/141428162",
                    "Albacete · Vialia",
                    "Forma de la planta, accesos, marquesinas y vías numeradas.",
                ),
                (
                    wiki("Estación de Albacete-Los Llanos"),
                    "Albacete · conjunto ferroviario",
                    "Tres bloques de estación y cuatro andenes enlazados por paso subterráneo y ascensores.",
                ),
            ),
            notes="Se distinguen los andenes de sus marquesinas superpuestas. La letra A identifica un eje auxiliar sin parada.",
        ),
        "35200": Plan(
            69.9,
            {1: 6, 2: 9.5, 3: 15.4},
            [side(1, -136, 86, -3.4), island(2, 3, -137, 86)],
            (-8, -4.1, 13.8, 56.3, 9),
            style="classic",
            service="md",
            public_entry=(-15, -4, 90),
            features=(("ticket", "Billetes", -8, 8, 6, 3), ("taxi", "Taxi", -18, -3, 6, 3)),
            sources=(
                (
                    wiki("Estación de Talavera de la Reina"),
                    "Talavera · edificio y haz de vías",
                    "Dos plataformas y tres vías de viajeros además de otras tres sin andén.",
                ),
            ),
            notes="Se omiten los apartaderos sin servicio de viajeros.",
        ),
        "04007": Plan(
            44,
            {1: 33, 2: 38.2, 3: 42.6, 4: 49.4},
            [side(1, -445, -27, -6.4), side(4, -446, -27, 6.2)],
            (82.1, -199.5, 53.8, 30.8, 8.4),
            service="av",
            passage=-199,
            inferred=True,
            roofs=((28.4, -210, 6.2, 130, 5.5, "P0", "canopy"), (54.1, -210, 6, 130, 5.5, "P0", "canopy")),
            features=(
                ("ticket", "Billetes", 97, -207, 9, 4),
                ("check", "Embarque", 68, -200, 12, 5, "P0", None, 90),
                ("wc", "Aseos", 84, -210, 6, 6),
                ("info", "Información", 87, -197, 5, 4),
                ("lift", "Ascensor", 28.5, -204, 3, 3, "N1", "P0"),
                ("lift", "Ascensor", 54, -204, 3, 3, "N1", "P0"),
            ),
            sources=(
                (
                    "https://www.openstreetmap.org/way/419751423",
                    "Guadalajara Yebes · estación",
                    "Posición del edificio junto a los dos andenes de 418 m y las vías directas de la LAV.",
                ),
            ),
            notes="Se conserva la longitud de los bordes cartografiados. La fachada curva se simplifica a un volumen.",
        ),
        "70200": Plan(
            36.9,
            {2: 1.8, 1: 8.1, 3: 14.3, 5: 19.3, 7: 27.3},
            [side(2, -151, 153, -5), island(1, 3, -151, 147), island(5, 7, -164, 119)],
            (-10.1, 0.8, 10.8, 54.9, 8.5),
            service="cer",
            services={2: "md", 1: "md"},
            mapped_numbers=True,
            inferred=True,
            passage=5,
            features=(
                ("ticket", "Billetes", -10, -9, 6, 3),
                ("gate", "Cercanías", -7, 7, 7, 2, "P0", None, -90),
                ("taxi", "Taxi", -11, -32, 6, 3),
            ),
            sources=(
                (
                    wiki("Estación de Guadalajara"),
                    "Guadalajara · cabecera de Cercanías",
                    "Tres andenes cubiertos y cinco vías de viajeros numeradas 2, 1, 3, 5 y 7.",
                ),
            ),
            notes="Se identifican las cinco vías de viajeros. La separación de las vías 1 y 3 se amplía de 4,4 a 6,2 m para representar la isla central.",
        ),
    }
)


def cuenca(code, clip):
    p = Scene(code, clip, 132.7, "modern", "through", "rail", center=(-12, 137))
    p.cite(
        "https://www.openstreetmap.org/way/161745221",
        "Cuenca · edificio perpendicular",
        "Huella del edificio, accesos, posición de los aseos y bandas de circulación.",
        True,
    )
    p.cite(
        "https://www.openstreetmap.org/way/986594138",
        "Cuenca · paso transversal",
        "Posición del distribuidor, enlaces con los andenes y extensión de las cubiertas.",
    )
    p.cite(
        wiki("Estación de Cuenca-Fernando Zóbel"),
        "Cuenca · estaciones de alta velocidad",
        "Vestíbulo de una planta y dos andenes de 400 m dotados de escaleras y ascensores.",
    )
    p.scene["notes"] = (
        "Se conservan las dos marquesinas de unos 235 m sobre sus andenes de 400 m. "
        "Se han alineado las vías. Las letras A y B identifican las pasantes sin andén. Niveles, servicios y usos interiores aproximados."
    )
    p.level("N1", "Andenes", -7.4)
    p.level("P0", "Vestíbulo y pasarela", 0)
    for n, x in ((4, -80.1), (3, -68.6), ("A", -60.7), ("B", -56), (2, -48.7), (1, -35.7)):
        p.track(n, x, -44, 415, "N1", "av", **({"passenger": False} if n in ("A", "B") else {}))
    p.platform_between(4, 3, -5, 395)
    p.platform_between(2, 1, -5, 395)
    p.hall("Vestíbulo de Fernando Zóbel", 12, -1, 72, 33, 8.4)
    p.hall("Distribuidor de andenes", -50.8, 9.9, 54.6, 18.5, 5.8)
    p.hall("Ala lateral", 54, -27.5, 11, 54, 6.5, angle=-12)
    p.roof(-72.7, 132.5, 9.8, 235, 5.8, "N1", "canopy")
    p.roof(-41.5, 132.5, 10.7, 235, 5.8, "N1", "canopy")
    p.feature("entry", "Entrada principal", 8, 16, 10, 2, angle=180)
    p.feature("entry", "Acceso lateral", 48, 8, 7, 2, angle=-90)
    p.feature("taxi", "Taxi", 28, 42, 6, 3)
    p.feature("ticket", "Billetes", 20, -11, 11, 4)
    p.feature("wc", "Aseos", -19, -10, 6, 7)
    p.feature("cafe", "Cafetería", 38, -6, 10, 12)
    p.feature("check", "Embarque", -12, 7, 12, 5, angle=90)
    p.feature("info", "Información", 7, 1, 5, 4)
    for x, z, i in ((-75.1, 26.6, 986594141), (-71.5, 26.6, 986594142), (-44.6, 24, 986594146), (-41.4, 24, 986594147)):
        p.feature("escalator", "Acceso al andén", x, z, 2.6, 18, "N1", to="P0", angle=180, osmWay=i)
    for x in (-74.3, -42.2):
        p.feature("lift", "Ascensor", x, 5, 3, 3, "N1", to="P0")
    return p


def alcazar(code, clip):
    p = Scene(code, clip, 122.7, "classic", "through", "rail", center=(37, 20))
    p.cite(
        "https://www.openstreetmap.org/way/1558877800",
        "Alcázar de San Juan · acceso",
        "Pabellón de acceso en L, isla ferroviaria y posición de los corredores.",
        True,
    )
    p.cite(
        wiki("Estación de Alcázar de San Juan"),
        "Alcázar de San Juan · nudo",
        "Paso inferior hasta la isleta, dos andenes laterales y tres centrales, números de los dos haces.",
    )
    p.scene["notes"] = (
        "Se rectifican las curvas de las líneas de Andalucía y Levante. "
        "Asignación local de vías, anchuras de andén, accesos subterráneos, alturas e interiores aproximados."
    )
    p.level("N1", "Paso a la isleta", -4.1)
    p.level("P0", "Pabellones y andenes", 0)
    for n, x in ((4, 22.2), (2, 30.6), (1, 34.5), (3, 59.5), (5, 63.8), (7, 72.7), (9, 76.6), (11, 84.9)):
        p.track(n, x, -268, 316, type="ld" if n < 6 else "md")
    p.platform_between(4, 2, -214, 285)
    p.platform([1], 39.2, 22.5, 6, 559)
    p.platform([3], 54.8, 22.5, 6, 559)
    p.platform_between(5, 7, -180, 298)
    p.platform_between(9, 11, -138, 253)
    p.hall("Pabellón de acceso", -0.1, 27.2, 33.6, 12.4, 8.5)
    p.hall("Taquillas", 10.7, 3.5, 11.6, 35, 8.4, style="modern")
    p.hall("Pabellón de la isleta", 47, -53, 9.1, 158, 8.8)
    p.hall("Paso a la isleta", 45, 10, 77, 6.8, 3.8, "N1", "modern")
    for x in (10.4, 26.4, 39.2, 54.8, 68.2, 80.8):
        p.feature("stairs", "Paso inferior", x, 15, 3.2, 11, "N1", to="P0")
    for x in (26.4, 39.2, 54.8, 68.2, 80.8):
        p.roof(x, -52, 4.6, 154, 5.4)
    p.feature("entry", "Acceso de la plaza", -16.5, 27, 8, 2, angle=90)
    p.feature("ticket", "Billetes", 10, -5, 6, 4)
    p.feature("info", "Información", 0, 27, 5, 4)
    p.feature("cafe", "Cafetería", 47, -68, 6.4, 13)
    p.feature("wc", "Aseos", 47, -28, 5, 6)
    return p


PLANS.update({"03208": cuenca, "60400": alcazar})
