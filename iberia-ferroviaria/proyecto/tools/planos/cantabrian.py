"""Public passenger infrastructure in Euskadi, Cantabria and Navarra."""

from geometry import Scene
from railplan import Plan, island, side
from references import wiki

PLANS = {
    "13205": Plan(
        23,
        {1: -1.9, 2: 6.3},
        [island(1, 2, -76, 4)],
        (-1, -96.5, 14, 17, 5.5),
        service="cer",
        arrangement="above",
        public_entry=(-1, -105, 0),
        name="Zabálburu",
        extras=(("Pasarela de acceso", 1, -78, 8.5, 20, 4.8, "P0", "modern"),),
        roofs=((2.2, -50, 5.1, 43, 5.2, "N1", "canopy"),),
        features=(("ticket", "Billetes", -5, -99, 4, 3), ("gate", "Cercanías", -1, -92, 7, 2)),
        sources=(
            (
                "https://www.openstreetmap.org/way/489794666",
                "Zabálburu · acceso",
                "Emplazamiento del acceso de la pasarela y arranque de las escaleras.",
            ),
            (
                wiki("Estación de Zabálburu"),
                "Zabálburu · disposición",
                "Acceso superior y un andén central para dos vías.",
            ),
        ),
        notes="Se muestran las dos vías de Cercanías de la línea a Santurtzi. Los ejes de acceso a Abando quedan en el mapa de fondo.",
    ),
    "13207": Plan(
        170.7,
        {1: -4.2, 2: 3.5},
        [island(1, 2, -102, -2)],
        (4.4, -11.9, 13.6, 32.2, 5.7),
        service="cer",
        arrangement="above",
        mapped_numbers=True,
        features=(
            ("ticket", "Billetes", 7, -23, 4, 3),
            ("gate", "Cercanías", 5, -15, 6, 2),
            ("lift", "Ascensor", -0.3, -23, 3, 3, "N1", "P0"),
        ),
        sources=(
            (
                wiki("Estación de Autonomía"),
                "Autonomía · andén central",
                "Dos vías en túnel y ascensor entre la calle y el andén.",
            ),
        ),
        notes="Se ha separado el ramal de enlace sin servicio de viajeros.",
    ),
    "13208": Plan(
        133.9,
        {1: 19.2, 2: 23.1},
        [side(1, -117, -26, -4), side(2, -117, -26, 3.8)],
        (-6.5, 5.2, 16.8, 17.3, 6),
        service="cer",
        arrangement="above",
        public_entry=(-7, 13.8, 180),
        extras=(
            ("Vestíbulo de intercambio", 9, -16.5, 40, 28, 5.1, "P0", "modern"),
            ("Distribuidor de Cercanías", 21.5, -35, 19, 12, 5, "P0", "modern"),
        ),
        features=(
            ("ticket", "Billetes", 8, -10, 6, 3),
            ("gate", "Cercanías", 18, -19, 10, 2),
            ("metro", "Metro Bilbao", -1, -20, 7, 4),
            ("bus", "Bilbao Intermodal", -9, -14, 7, 4),
            ("lift", "Ascensor", 17, -26, 2.7, 2.7, "N1", "P0"),
            ("lift", "Ascensor", 27, -26, 2.7, 2.7, "N1", "P0"),
        ),
        notes="Se marcan los enlaces con Metro y autobuses. Se han agrupado sus distribuidores y se omiten las vías de servicio.",
    ),
    "11208": Plan(
        98.7,
        {1: -23, 2: -26.8, 3: -36.4},
        [side(1, -267, 292, 11.8), island(2, 3, -297, 344)],
        (-1.8, -2.6, 15, 79.6, 11.5),
        service="ld",
        style="classic",
        services={3: "md"},
        passage=-36,
        public_entry=(6, -6, -90),
        features=(
            ("ticket", "Billetes", -2, -20, 7, 4),
            ("info", "Información", -2, 3, 4, 3),
            ("cafe", "Cafetería", -2, 25, 9, 10),
            ("taxi", "Taxi", 11, 0, 6, 3),
            ("lift", "Ascensor", -16, -39, 3, 3, "N1", "P0"),
            ("lift", "Ascensor", -33, -39, 3, 3, "N1", "P0"),
        ),
        sources=(
            (
                "https://www.openstreetmap.org/way/46331864",
                "Vitoria-Gasteiz · edificio",
                "Frente longitudinal, acceso desde la plaza, ascensores y tres posiciones de parada.",
            ),
            (
                wiki("Estación de Vitoria"),
                "Vitoria · configuración",
                "Un andén lateral ampliado, otro central y cuatro vías de servicio.",
            ),
        ),
        notes="La anchura del andén próximo al edificio sigue la distancia a la primera vía. Se excluyen cuatro ejes auxiliares.",
    ),
    "11512": Plan(
        73,
        {1: -6.7, 2: -3.1},
        [side(1, -2, 157, -3), side(2, -5, 147, 4)],
        (-9.9, -10.6, 17.9, 24.1, 5.9),
        arrangement="above",
        service="cer",
        extras=(("Paso sobre las vías", -4, 9, 17, 16, 5.2, "P0", "modern"),),
        features=(("ticket", "Billetes", -14, -14, 5, 3), ("gate", "Cercanías", -9, -4, 7, 2)),
        notes="Se han alineado los andenes curvos de Gros y se representa el acceso sobre las vías.",
    ),
    "11513": Plan(
        92.6,
        {1: 1.5, 2: 5.1},
        [side(1, -15, 149, -2.3), side(2, -13, 149, 3.3)],
        (-3.8, -2.1, 2.3, 24, 4.8),
        service="cer",
        passage=-9,
        extras=(("Acceso del otro andén", 12.4, -2.2, 4.3, 14.7, 4.8, "P0", "modern"),),
        notes="Se reducen los accesos independientes a dos pequeñas construcciones laterales.",
    ),
    "11510": Plan(
        114.4,
        {1: -13.7, 2: -9.6},
        [side(1, -74, 88, -2.4), side(2, -73, 88, 2.3)],
        service="cer",
        features=(
            ("entry", "Acceso a Loiola", -16.8, -18, 4, 1.8),
            ("entry", "Acceso desde la calle", -6.7, -18, 4, 1.8),
        ),
        notes="Apeadero sin volumen de estación representado. Se conservan las dos estrechas plataformas laterales.",
    ),
    "14230": Plan(
        66,
        {1: -11.7, 2: -8.4},
        [side(1, -36, 21, -2.6), side(2, -40, 34, 8.2)],
        service="cer",
        roof=None,
        features=(("entry", "Acceso a Valdecilla", -1, -5, 5, 2), ("entry", "Acceso opuesto", -14, -6, 4, 2)),
        sources=(
            (
                "https://www.openstreetmap.org/way/1289842504",
                "Valdecilla · vía principal",
                "Dos posiciones de parada de ancho ibérico, accesos y andenes contiguos.",
            ),
        ),
        notes="Se representa el apeadero de ancho ibérico. Las vías métricas y su edificio independiente se sitúan en el mapa de fondo.",
    ),
    "80100": Plan(
        66.5,
        {1: 26.6, 3: 31, 7: 38.6},
        [side(1, -126, 124, -8.7), island(3, 7, -127, 199)],
        (10.3, 2.7, 11.6, 71.6, 9.6),
        service="ld",
        style="classic",
        services={7: "md"},
        passage=-10,
        mapped_numbers=True,
        public_entry=(5, -9, 90),
        features=(
            ("entry", "Acceso a la plaza", 5, 16, 7, 2, "P0", None, 90),
            ("ticket", "Billetes", 10, -20, 6, 4),
            ("wc", "Aseos", 11, 34, 5, 5),
            ("info", "Información", 10, 4, 4, 3),
            ("taxi", "Taxi", -16, -24, 7, 3),
        ),
        sources=(
            (
                wiki("Estación de Pamplona"),
                "Pamplona · vías y andenes",
                "Andén lateral y central, con tres vías para viajeros.",
            ),
        ),
        notes="Se conserva la numeración 1, 3 y 7 del haz de viajeros y se omiten las vías auxiliares.",
    ),
}


def concordia(code, clip):
    p = Scene(code, clip, 221.2, "classic", "terminus", "plan", center=(11, 35))
    p.cite(
        "https://www.openstreetmap.org/way/967947178",
        "La Concordia · plano del vestíbulo",
        "Planta pública del vestíbulo en la cota 0, accesos y mostrador de Cercanías.",
        True,
    )
    p.cite(
        "https://www.openstreetmap.org/way/44113519",
        "La Concordia · edificio principal",
        "Geometría en planta del edificio entre la Ría y Abando y posición de los andenes.",
    )
    p.cite(
        "https://www.openstreetmap.org/way/967947181",
        "La Concordia · conexión entre niveles",
        "Escaleras entre vestíbulo y andenes.",
    )
    p.cite(
        "https://www.openstreetmap.org/way/968104583",
        "La Concordia · cafetería",
        "Posición y extensión de la cafetería en el extremo de la planta baja.",
    )
    p.cite(
        wiki("Estación de Bilbao La Concordia"),
        "La Concordia · arquitectura",
        "Cabecera de vía métrica y edificio modernista.",
    )
    p.scene["notes"] = (
        "Dos niveles según la planta interior cartografiada. Se han rectificado los contornos en curva. "
        "La vía central sin andén se identifica con la letra A. Alturas, cubierta, fachada y mobiliario aproximados."
    )
    p.level("P0", "Vestíbulo", 0)
    p.level("P1", "Andenes de ancho métrico", 6.5)
    p.track(1, 6.8, -22, 125, "P1", "cer")
    p.track("A", 10.2, -21.8, 125, "P1", "cer", passenger=False)
    p.track(4, 13.4, -22, 125, "P1", "cer")
    p.platform([1], 2.8, 40.5, 4.6, 147, "P1")
    p.platform([4], 18.7, 40, 7, 148, "P1")
    p.hall("Vestíbulo de La Concordia", 11.5, 3.5, 27, 43, 6.5)
    p.hall("Pabellón de la cafetería", 11, -25.5, 22, 15, 6.5, style="classic")
    p.roof(11, 21, 24, 108, 10.9, "P1", "arch")
    p.feature("entry", "Acceso de la Ría", 24, -4, 7, 2, angle=-90)
    p.feature("entry", "Acceso de Abando", -2, 19, 6, 2, angle=90)
    p.feature("ticket", "Cercanías", 14, 21.5, 6, 3)
    p.feature("info", "Información", 9, 0, 4, 3)
    p.feature("cafe", "Cafetería", 10, -25, 14, 9)
    p.feature("stairs", "Andenes", 1.2, 20, 2.8, 12, "P0", to="P1")
    p.feature("escalator", "Andenes", 22.1, 17, 3.8, 15, "P0", to="P1")
    p.feature("gate", "Cercanías AM", 18.8, 30, 6, 2, "P1")
    return p


def ametzola(code, clip):
    p = Scene(code, clip, 111, "modern", "through", "rail", center=(-15, 65))
    p.cite(
        "https://www.openstreetmap.org/way/111740255",
        "Ametzola · acceso",
        "Huella del pabellón en superficie, ejes y posiciones de parada de ambas redes.",
        True,
    )
    p.cite(
        wiki("Estación de Amézola"),
        "Ametzola · dos anchos",
        "Acceso desde Gordóniz, ancho métrico en el primer nivel inferior y ancho ibérico en el segundo.",
    )
    p.cite(
        "https://arquitecturaviva.com/obras/estacion-intermodal-bilbao",
        "Iriarte, Múgica y De la Brena · Ametzola",
        "Arquitectura Viva, planta y alzados 201378, implantación 201379, sección 201382. "
        "Pabellón trapezoidal, dos baterías de escaleras divergentes y andenes a dos niveles.",
        True,
    )
    p.scene.update(tier="plan", planKind="architecture")
    p.scene["notes"] = (
        "Se conserva la numeración de los cuatro puntos de parada. Se omite el haz de desvíos de acceso "
        "a Bilbao. La planta trapezoidal del pabellón se regulariza en una envolvente rectangular. "
        "Curvas, alturas de las plantas inferiores y mobiliario aproximados."
    )
    p.level("N2", "Ancho ibérico", -13.8)
    p.level("N1", "Ancho métrico", -7)
    p.level("P0", "Vestíbulo de Gordóniz", 0)
    for n, x, level in ((1, -33.5, "N2"), (2, -29.8, "N2"), (3, 1.9, "N1"), (4, 5.2, "N1")):
        p.track(n, x, 5, 167, level, "cer")
    p.platform([1], -37.5, 83.5, 4.5, 129, "N2")
    p.platform([2], -26.2, 84.5, 3.8, 123, "N2")
    p.platform([3], -1.3, 57.5, 3.1, 95, "N1")
    p.platform([4], 8.4, 57.5, 3.1, 95, "N1")
    p.hall("Acceso de Gordóniz", -5.9, 4.3, 23.5, 39, 7.3)
    p.hall("Vestíbulo de Cercanías AM", -20.4, 13.8, 34.8, 21.5, 6.6, "N1")
    p.hall("Galería de enlace", -1, -1.7, 22, 12.6, 6.6, "N1")
    p.hall("Paso lateral de Cercanías", -37.5, 14.7, 4.5, 8.6, 6.1, "N2")
    p.hall("Paso lateral de Cercanías", -26.2, 16.7, 4.1, 12.6, 6.1, "N2")
    p.roof(-31.8, 83, 20, 129, 6.6, "N2", "slab")
    p.roof(3.6, 58, 15, 95, 6.6, "N1", "slab")
    p.feature("entry", "Calle Gordóniz", -2.6, -15.2, 8, 2)
    p.feature("ticket", "Billetes", -12, -6, 6, 4)
    p.feature("gate", "Acceso a Cercanías", -5, 0, 10, 2)
    p.feature("escalator", "Acceso a las vías de ancho métrico", -1.6, 11.8, 3.2, 15, "N1", to="P0")
    p.feature("escalator", "Enlace con las vías de ancho ibérico", -11.2, 11.4, 3.8, 15.2, "N1", to="P0", angle=-9)
    p.feature("lift", "Ascensor", -6.1, 8.8, 3, 3, "N1", to="P0")
    for x in (-37, -26):
        p.feature("escalator", "Ancho ibérico", x, 23, 3, 15, "N2", to="N1", angle=180)
    p.feature("lift", "Ascensor de andenes", -26.2, 13, 3, 3, "N2", to="N1")
    return p


def pena(code, clip):
    p = Scene(code, clip, 127.2, "modern", "through", "rail", center=(5, 0))
    p.cite(
        "https://www.openstreetmap.org/way/453719236",
        "La Peña · acceso a la estación",
        "Edificio de acceso separado de los andenes, ascensores, ejes y marquesinas.",
        True,
    )
    p.cite(
        wiki("Estación de La Peña"),
        "La Peña · disposición vertical",
        "Acceso desde la plaza y desnivel de 20 m en la ladera.",
    )
    p.scene["notes"] = (
        "Se representa el desnivel de 20 m entre la calle y los andenes. "
        "El paso intermedio, la forma de los recorridos y la numeración se han simplificado."
    )
    p.level("P0", "Acceso de la plaza", 0)
    p.level("P1", "Nivel de enlace", 10)
    p.level("P2", "Andenes", 20)
    p.track(1, -9.9, -67, 66, "P2", "cer")
    p.track(2, -6.1, -67, 66, "P2", "cer")
    p.platform([1], -14.4, 0.5, 5.1, 101, "P2")
    p.platform([2], -2.65, 1, 3.5, 100, "P2")
    p.hall("Acceso de La Peña", 22.9, -22.1, 17, 28, 6, angle=-21)
    p.hall("Enlace con los ascensores", 2, -22, 24, 11, 4.5)
    p.hall("Paso entre andenes", -6, -20, 24, 18, 4.2, "P1")
    p.roof(-14.4, 1, 5, 75, 5.2, "P2")
    p.roof(-2.2, 1, 3.6, 75, 5.2, "P2")
    p.feature("entry", "Acceso a la plaza", 31, -24, 6, 2, angle=-90)
    p.feature("ticket", "Billetes", 23, -17, 5, 3)
    p.feature("lift", "Ascensor", 3, -17, 3, 3, "P0", to="P1")
    p.feature("lift", "Ascensor", -15, -26, 3, 3, "P1", to="P2")
    p.feature("stairs", "Acceso al andén", -2.2, -11, 3, 17, "P1", to="P2")
    return p


def irun(code, clip):
    p = Scene(code, clip, 49.9, "modern", "through", "rail", center=(-42, -42))
    p.cite(
        "https://www.openstreetmap.org/way/1564451116",
        "Irun · edificio puente",
        "Huella oblicua de la estación nueva, seis plataformas de viajeros y posición de los haces ibérico y estándar.",
        True,
    )
    p.scene["notes"] = (
        "Se combina la nueva estación oblicua con la planta cartografiada de andenes. "
        "La numeración es orientativa. Se omiten ramales, playa de clasificación y fases temporales de obra. "
        "Alturas, comunicaciones verticales y servicios aproximados."
    )
    p.level("P0", "Andenes", 0)
    p.level("P1", "Estación puente", 7.4)
    for n, x in enumerate((-24, -27.5, -36, -39.8, -48.3, -52, -78.5, -81.9, -90.5), 1):
        p.track(n, x, -305 if n >= 6 else -178, 172, type="cer" if n < 4 else "ld")
    p.platform([1], -19.8, 11, 5, 288)
    p.platform_between(2, 3, -138, 65)
    p.platform_between(4, 5, -150, 98)
    p.platform([6], -55.4, -64.5, 3.6, 433)
    p.platform([7], -73.9, 29, 5.8, 246)
    p.platform_between(8, 9, -257, 117)
    p.hall("Vestíbulo de Irun", -39.9, -1, 115, 36, 11, "P1", "modern", 34.5)
    for a in p.scene["platforms"]:
        x = a["x"]
        z = -1 - (x + 39.9) * 0.687
        p.feature(
            "stairs", "Acceso al andén", x, z, min(3.4, a["w"] - 0.3), 16, "P0", to="P1", angle=180 if x < -80 else 0
        )
        p.feature("lift", "Ascensor", x, z + (-11 if x < -80 else 12), 2.9, 2.9, "P0", to="P1")
        p.roof(x, z - 52, a["w"] - 0.15, 62, 5.3)
    p.feature("entry", "Paseo de Colón", 6.7, -33, 10, 2, "P1", angle=-55.5)
    p.feature("ticket", "Billetes", -15, -25, 10, 5, "P1", angle=34.5)
    p.feature("taxi", "Taxi", -1, 17, 7, 3)
    p.feature("gate", "Cercanías", -34, -4, 13, 2, "P1", angle=34.5)
    p.feature("cafe", "Cafetería", -65, 8, 12, 9, "P1", angle=34.5)
    return p


PLANS.update({"05451": concordia, "13206": ametzola, "13119": pena, "11600": irun})
