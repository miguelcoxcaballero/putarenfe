"""Large and historic terminals with distinctive buildings or multiple roofs."""

from geometry import Scene
from railplan import Plan, island, side
from references import wiki
from vialia import completar_malaga

PLANS = {
    "79400": Plan(
        113.3,
        {
            3: -51.3,
            4: -46.9,
            5: -34.9,
            6: -30.9,
            7: -19.9,
            8: -15.6,
            9: -5.5,
            10: -0.9,
            11: 9.8,
            12: 13.6,
            13: 26.3,
            14: 30,
        },
        [
            side(3, 28, 345, -4.5),
            island(4, 5, 28, 262),
            island(6, 7, 28, 246),
            island(8, 9, 28, 246),
            island(10, 11, 28, 229),
            island(12, 13, 29, 262),
            side(14, 29, 369, 3.8),
        ],
        (-11, 5.2, 116, 43, 17),
        kind="terminus",
        style="franca",
        service="md",
        services={3: "cer", 4: "cer", 5: "cer", 6: "cer"},
        mapped_numbers=True,
        public_entry=(-7.6, -14, 0),
        extras=(
            ("Ala del paseo de Circumval·lació", -62, 91, 14, 128, 14, "P0", "classic"),
            ("Ala del parque", 40, 93, 13, 132, 14, "P0", "classic"),
        ),
        roofs=((-11, 124.5, 87, 195, 29, "P0", "franca"),),
        features=(
            ("ticket", "Billetes", -39, 2, 10, 5),
            ("cafe", "Cafetería", 30, -1, 12, 10),
            ("info", "Información", 5, 1, 5, 4),
            ("gate", "Acceso a los andenes", -12, 18, 23, 2),
            ("wc", "Aseos", 38, 35, 7, 7),
            ("taxi", "Taxi", 3, -21, 6, 3),
        ),
        sources=(
            (
                "https://www.trenscat.com/renfe/images/linia15/estaciodefranca/sch-vies_estaciodefranca.gif",
                "Trenscat · esquema de Barcelona Estació de França",
                "Cabecera, siete andenes principales y pares de vías.",
            ),
            (
                "https://www.openstreetmap.org/way/306085430",
                "Estació de França · edificio",
                "Contorno, accesos, orientación de la terminal y posición de la cabecera.",
            ),
            (
                wiki("Barcelona-Estación de Francia"),
                "Estació de França · arquitectura",
                "Disposición en U, vestíbulo de tres cúpulas y dos naves de 195 m de largo por 29 m de alto.",
            ),
        ),
        notes="Se representan las vías 3 a 14 bajo las dos naves. El tramo curvo se ha enderezado. Se omiten las vías de servicio exteriores.",
    ),
    "92102": Plan(
        88.4,
        {1: 26.2, 2: 30.6, 3: 43.3},
        [side(1, 66, 360, -3.9), island(2, 3, 66, 349)],
        (8.8, 3.8, 16.7, 84, 12),
        kind="terminus",
        style="toledo",
        service="av",
        mapped_numbers=True,
        public_entry=(0.5, 3.4, 90),
        spans={1: (72.6, 374), 2: (72.2, 363), 3: (-85.5, 363)},
        roofs=((20.2, 3.8, 6.6, 84, 5.4, "P0", "canopy"), (32.1, 117.8, 17.7, 313, 7.3, "P0", "canopy")),
        extras=(("Paso a la cabecera", 28.6, 13.7, 23, 104, 5.3, "P0", "modern"),),
        features=(
            ("ticket", "Billetes", 9, -19, 5, 7),
            ("entry", "Salida hacia los andenes", 17, 3.4, 6, 2, "P0", None, -90),
            ("check", "Embarque", 27, 39, 12, 5),
            ("wc", "Aseos", 12.5, 60, 6, 5),
            ("taxi", "Taxi", -3.7, -9.3, 4, 3),
        ),
        sources=(
            (
                "https://www.openstreetmap.org/way/101622755",
                "Toledo · edificio neomudéjar",
                "Fachada lateral de la estación, longitud del edificio y accesos.",
            ),
            (
                wiki("Estación de Toledo"),
                "Toledo · estación y vías",
                "Cabecera terminal con un andén lateral y otro central, tres vías de ancho estándar.",
            ),
        ),
        notes="Se mantienen las toperas escalonadas y la galería lateral. El andén de la vía 3 se prolonga virtualmente hasta la galería.",
    ),
    "51405": Plan(
        139,
        {1: 19.5, 2: 15.6, 3: 3.4, 4: -0.5, 5: -13.7, 6: -19.8},
        [side(1, 83, 478, 6.2), island(2, 3, 83, 448), island(4, 5, 82, 402), side(6, 82, 282, -6.8)],
        (2, 56.8, 62, 50.4, 11),
        kind="terminus",
        style="cadiz",
        service="md",
        mapped_numbers=True,
        services={1: "ld", 2: "ld", 5: "cer", 6: "cer"},
        public_entry=(-27, 66.4, 90),
        roofs=((2, 178.5, 62, 193, 10.5, "P0", "cadiz"),),
        features=(
            ("entry", "Acceso de la plaza de Sevilla", 0, 31.6, 10, 2),
            ("ticket", "Billetes", -18, 44, 10, 5),
            ("gate", "Cercanías", -13, 76, 15, 2),
            ("info", "Información", 0, 49, 6, 4),
            ("wc", "Aseos", -24, 72, 5, 6),
            ("cafe", "Cafetería", 22, 43, 12, 10),
        ),
        sources=(
            (
                "https://www.openstreetmap.org/way/767044404",
                "Cádiz · terminal de 2002",
                "Posición de la nave, acceso lateral y profundidad de las cubiertas.",
            ),
            (
                "https://www.openstreetmap.org/way/232437642",
                "Cádiz · superficie de andenes",
                "Contorno conjunto de los andenes y contraste con las seis posiciones de parada numeradas.",
            ),
            (
                wiki("Estación de Cádiz"),
                "Cádiz · edificio nuevo",
                "Diferenciación de la terminal histórica y la actual.",
            ),
        ),
        inferred=True,
        notes="Estación de 2002. Se han separado los cuatro andenes a partir de su huella conjunta. No se incluye la nave portuaria antigua.",
    ),
    "51300": Plan(
        154.8,
        {1: 14.3, 2: 26.6, 3: 32.9, 4: 43},
        [side(1, -136, 187, -10.3), island(2, 1, -134, 187), island(3, 4, -134, 187)],
        (-5.2, 0.7, 15.7, 89.6, 12),
        style="jerez",
        service="md",
        services={1: "ld", 3: "cer", 4: "cer"},
        passage=-10,
        public_entry=(-13.1, 0.4, 90),
        features=(
            ("ticket", "Billetes", -5, -23, 6, 7),
            ("info", "Información", -5, 10, 4, 3),
            ("gate", "Cercanías", 0.6, 0, 9, 2, "P0", None, 90),
            ("cafe", "Cafetería", -5, 29, 7, 11),
        ),
        sources=(
            (
                "https://www.openstreetmap.org/way/262787603",
                "Jerez · estación de viajeros",
                "Contorno longitudinal del edificio, accesos principales y relación con los andenes.",
            ),
            (
                wiki("Estación de Jerez de la Frontera"),
                "Jerez · servicios de la estación",
                "Volumen histórico, servicio de Cercanías y venta de billetes.",
            ),
        ),
        notes="El andén lateral y las dos islas siguen las tres huellas independientes observables en el plano ferroviario.",
    ),
    "56312": Plan(
        71.1,
        {1: -29.5, 2: -33.4, 3: -42.2, 4: -45.45, 5: -48.7, 6: -53.2},
        [side(1, -147, 183, 6.4), island(2, 3, -147, 282)],
        (-13, -65.8, 14, 54, 10),
        kind="terminus",
        style="almeria",
        service="md",
        services={1: "ld"},
        public_entry=(-6, -65.4, -90),
        roofs=(
            (-24, -2, 6, 244, 5, "P0", "canopy"),
            (-37.6, 12, 5.4, 266, 5, "P0", "canopy"),
            (-30, -133, 19, 24, 5, "P0", "canopy"),
        ),
        extras=(("Vestíbulo intermodal", 15, 9, 70, 26, 8, "P0", "modern"),),
        features=(
            ("entry", "Estación intermodal", -8, -4, 8, 2),
            ("bus", "Autobuses", 39, 23, 8, 2),
            ("ticket", "Billetes", -7, 1, 9, 4),
            ("info", "Información", 4, 7, 4, 3),
            ("wc", "Aseos", 22, 3, 6, 5),
        ),
        sources=(
            (
                "https://www.openstreetmap.org/way/27152910",
                "Almería · edificio histórico",
                "Fachada del edificio histórico del siglo XIX, diferenciada del pabellón intermodal.",
            ),
            (
                "https://www.openstreetmap.org/way/27152911",
                "Almería · estación intermodal",
                "Edificio principal de uso compartido con los autobuses y accesos.",
            ),
            (
                wiki("Estación de Almería"),
                "Almería · antecedentes",
                "Clausura de la terminal histórica y traslado del servicio.",
            ),
        ),
        notes="Configuración en superficie anterior al soterramiento. La estación monumental es histórica. La venta de billetes se sitúa en el edificio intermodal.",
    ),
    "22308": Plan(
        54.8,
        {1: -121.5, 2: -115, 3: -106, 4: -102.5, 5: -93},
        [island(1, 2, 210, 310), island(2, 3, 181, 388), island(4, 5, 182, 467)],
        (-113.5, 151.6, 35.6, 14.4, 8),
        kind="terminus",
        style="modern",
        service="md",
        services={4: "ld", 5: "ld"},
        public_entry=(-113.1, 144.7, 0),
        extras=(("Ala longitudinal", -124.6, 182.4, 14, 47.2, 8, "P0", "modern"),),
        features=(
            ("ticket", "Billetes", -123, 153, 6, 4),
            ("info", "Información", -104, 152, 4, 3),
            ("wc", "Aseos", -125, 191, 5, 5),
        ),
        sources=(
            (
                "https://www.openstreetmap.org/way/141812901",
                "Vigo Guixar · planta del edificio",
                "Huella del edificio en L, situación del acceso, trazado del haz de vías.",
            ),
            (
                wiki("Estación de Vigo-Guijar"),
                "Vigo Guixar · andenes y vías",
                "Tres andenes de entre 100 y 285 m, cinco vías de viajeros y edificio de dos plantas.",
            ),
        ),
        inferred=True,
        notes="Se presenta el haz de viajeros con la curva de salida enderezada.",
    ),
}


def malaga(code, clip):
    p = Scene(code, clip, 239.6, "malaga", "hybrid", "rail", center=(-64, 224))
    p.cite(
        "https://www.openstreetmap.org/way/775683104",
        "Málaga · vestíbulo",
        "Planta, accesos, pasaje comercial y relación con la terminal.",
        True,
    )
    p.cite(
        "https://www.openstreetmap.org/way/30098426",
        "Málaga · marquesina",
        "Extensión de la cubierta escalonada de los cinco andenes en superficie.",
    )
    p.cite(
        wiki("Estación de Málaga-María Zambrano"),
        "Málaga · disposición de los andenes",
        "Terminal de viajeros en superficie y dos vías pasantes en el nivel inferior.",
    )
    p.scene["notes"] = (
        "Las vías 1 a 5 son de alta velocidad, 6 a 8 convencionales y 10 y 11 de Cercanías. "
        "Se excluye el ramal de mercancías de la vía 9. Andenes subterráneos, comunicación con el vestíbulo, alturas y distribución de servicios aproximados."
    )
    p.level("N1", "Cercanías", -8)
    p.level("P0", "Vestíbulo y andenes", 0)
    for n, x, z0, z1 in (
        (1, -94.5, 86.4, 538),
        (2, -88.2, 86.5, 536),
        (3, -78.8, 86.5, 536),
        (4, -74.4, 86.4, 522),
        (5, -63.1, 86.9, 522),
        (6, -58.2, 87, 482),
        (7, -48, 86, 482),
        (8, -43, 86, 395),
    ):
        p.track(n, x, z0, z1 + 18, type="av" if n < 6 else "md", through=False)
    p.track(10, -24.1, 96, 330, "N1", "cer")
    p.track(11, -19.6, 96, 330, "N1", "cer")
    p.platform([1], -98.2, 310.5, 4, 455)
    p.platform_between(2, 3, 84, 536)
    p.platform_between(4, 5, 85, 522)
    p.platform_between(6, 7, 84, 482)
    p.platform([8], -39, 240, 4.5, 310)
    p.platform([10], -28.6, 206, 5.6, 154, "N1")
    p.platform([11], -15.1, 206, 5.6, 154, "N1")
    p.hall("Vestíbulo de María Zambrano", -71, 29.3, 61, 108, 14)
    p.hall("Galería de Vialia", -116, 67, 29, 113, 8, style="modern")
    p.hall("Acceso a Cercanías", -26.8, 71.5, 27.4, 24, 7, style="modern")
    p.hall("Pasillo de Cercanías", -21.8, 117, 18.9, 24, 7, "N1", "modern")
    p.roof(-81.8, -46.4, 27.2, 42.7, 7, "P0", "canopy")
    p.roof(-69.8, 225.5, 67.6, 284, 10, "P0", "malaga")
    p.roof(-76, 407, 53, 79, 9, "P0", "canopy")
    p.roof(-84, 472, 36, 51, 9, "P0", "canopy")
    p.roof(-21.8, 206, 20, 154, 7.8, "N1", "slab")
    p.feature("entry", "Entrada de la explanada", -81.8, -25, 11, 2)
    p.feature("entry", "Entrada de Vialia", -26, 59.5, 7, 2)
    p.feature("check", "Embarque de alta velocidad", -81, 66, 23, 6)
    p.feature("gate", "Media distancia", -52, 65, 13, 2)
    p.feature("gate", "Cercanías", -23, 74, 14, 2)
    p.feature("ticket", "Billetes", -50, 22, 10, 5)
    p.feature("info", "Información", -66, 37, 5, 4)
    p.feature("retail", "Galería comercial", -114, 54, 15, 8)
    p.feature("cafe", "Cafetería", -113, 82, 17, 14)
    p.feature("wc", "Aseos", -48, 73, 6, 5)
    p.feature("metro", "Metro · El Perchel", -34, 64, 5, 3)
    p.hall("Distribuidor de Cercanías", -21.8, 99, 19, 12, 7, style="modern")
    p.hall("Enlace con el distribuidor", -21.8, 88, 16, 10, 6, style="modern")
    for x in (-28.6, -15.1):
        p.feature("escalator", "Acceso a Cercanías", x, 112, 3.8, 21, "N1", to="P0", angle=180)
    p.feature("lift", "Ascensor de Cercanías", -22, 104, 3.5, 3.5, "N1", to="P0")
    completar_malaga(p)
    return p


def segovia(code, clip):
    p = Scene(code, clip, 115.1, "segovia", "through", "rail", center=(-55, 205))
    p.cite(
        "https://www.openstreetmap.org/way/146983322",
        "Segovia Guiomar · estación puente",
        "Huella del edificio, accesos, dos ascensores y enlaces con los andenes.",
        True,
    )
    p.cite(
        wiki("Estación de Segovia-Guiomar"),
        "Segovia Guiomar · disposición",
        "Edificio principal por encima de las vías.",
    )
    p.scene["notes"] = (
        "Los cuatro bordes 3 a 6 se han reunido en dos andenes centrales. "
        "Se representan los ejes pasantes exteriores con numeración orientativa, sin los ramales. Desniveles y servicios aproximados."
    )
    p.level("P0", "Andenes", 0)
    p.level("P1", "Estación puente", 7.4)
    for n, x in ((2, -69.4), (6, -63.8), (5, -50.5), (4, -46.8), (3, -34.8), (1, -30.2)):
        p.track(n, x, -64, 488, type="av", **({"passenger": False} if n < 3 else {}))
    p.platform_between(6, 5, 4, 469)
    p.platform_between(4, 3, 4, 469)
    p.hall("Vestíbulo de Segovia Guiomar", -54.8, 2.5, 65.5, 75.4, 9.5, "P1")
    p.roof(-55.5, 151.5, 6.5, 198, 5.8)
    p.roof(-40.6, 151, 6.8, 198, 5.8)
    p.feature("entry", "Acceso principal", -23.4, -5.2, 10, 2, "P1", angle=-90)
    p.feature("ticket", "Billetes", -29, -22, 9, 4, "P1")
    p.feature("check", "Embarque", -35, 3, 17, 5, "P1", angle=90)
    p.feature("info", "Información", -47, -9, 4, 4, "P1")
    p.feature("cafe", "Cafetería", -73, -19, 15, 10, "P1")
    p.feature("wc", "Aseos", -73.8, 19.3, 7, 6, "P1")
    for x in (-57.7, -42.8):
        p.feature("lift", "Ascensor", x, 24.1, 2.4, 2.7, "P0", to="P1")
    for x, z, d, i in ((-55.8, 32, 13.1, 722791283), (-41.1, 31.1, 12.7, 722791284)):
        p.feature("escalator", "Bajada a los andenes", x, z, 1.8, d, "P0", to="P1", angle=180, osmWay=i)
    return p


def cordoba(code, clip):
    p = Scene(code, clip, 60.1, "cordoba", "through", "rail", center=(23, 0))
    p.cite(
        "https://www.openstreetmap.org/way/36349310",
        "Córdoba · estación de viajeros",
        "Edificio de 87 × 114 m sobre el haz de nueve vías, paradas, taxi y aseos.",
        True,
    )
    p.cite(
        wiki("Estación de Córdoba-Julio Anguita"),
        "Córdoba · disposición general",
        "Vestíbulo sobre las vías soterradas y andenes de alta velocidad y tráfico convencional.",
    )
    p.scene["notes"] = (
        "Se sigue el trazado cartografiado de nueve vías, cinco de ancho estándar y cuatro ibéricas. "
        "Los andenes se han reconstruido entre los ejes de vía. Numeración, extremos, alturas y distribución interior aproximados."
    )
    p.level("N1", "Andenes", -7.5)
    p.level("P0", "Vestíbulo", 0)
    for n, x in enumerate((-0.8, 3.7, 16, 20.2, 29.3, 33.6, 44.8, 49.2, 60.5), 1):
        p.track(n, x, -245, 245, "N1", "av" if n < 6 else "md")
    p.platform([1], -6.2, 0, 7.4, 407, "N1")
    for i in (2, 4, 6, 8):
        p.platform_between(i, i + 1, -215, 215)
    p.hall("Vestíbulo de Córdoba", 23.1, 1.8, 87.1, 114.1, 14.4)
    for a in p.scene["platforms"]:
        x = a["x"]
        p.roof(x, -126, a["w"] - 0.15, 139, 5.7, "N1")
        p.roof(x, 131, a["w"] - 0.15, 143, 5.7, "N1")
        p.feature("escalator", "Acceso al andén", x, -17, 3.7, 20, "N1", to="P0", angle=180)
        p.feature("stairs", "Salida del andén", x, 24, 3.4, 17, "N1", to="P0")
        p.feature("lift", "Ascensor de andén", x, 8, 3, 3, "N1", to="P0")
    p.feature("entry", "Acceso de la glorieta", 66.5, -4, 12, 2, angle=-90)
    p.feature("entry", "Acceso oeste", -20.4, 0, 10, 2, angle=90)
    p.feature("taxi", "Taxi", 70.6, -27.9, 5, 4)
    p.feature("check", "Embarque de alta velocidad", 31, -15, 17, 6, angle=90)
    p.feature("ticket", "Billetes", 51, -40, 15, 4)
    p.feature("gate", "Media distancia", 45, 1, 16, 2)
    p.feature("info", "Información", 58, 3, 5, 4)
    p.feature("cafe", "Cafetería", 34, 48, 16, 11)
    p.feature("retail", "Locales comerciales", -3, 48, 20, 10)
    p.feature("wc", "Aseos", -12.1, -36.6, 7, 7)
    return p


PLANS.update({"54413": malaga, "08004": segovia, "50500": cordoba})
