"""Public passenger infrastructure in the north and north-west."""

from geometry import Scene
from railplan import Plan, island, side
from references import wiki

PLANS = {
    # At Campo Grande the platform extensions are split into additional
    # polygons with an A suffix. They are continuations of the same islands.
    "10600": Plan(
        65.2,
        {1: -17.7, 2: -21.5, 3: -31.1, 4: -34.3, 5: -42.6},
        [side(1, -237, 299, 5.4), island(2, 3, -236, 296), island(4, 5, -150, 250)],
        (0, -0.5, 14, 113, 12),
        style="campo-grande",
        service="ld",
        services={1: "av", 2: "av", 3: "av"},
        mapped_numbers=True,
        extras=(
            ("Pabellón sur", 13.5, -51, 13, 12, 10, "P0", "classic"),
            ("Pabellón norte", 13.5, 50, 13, 12, 10, "P0", "classic"),
        ),
        roofs=((-18, -0.5, 22, 113, 11, "P0", "campo-grande"), (-38.4, -12, 4.7, 78, 5, "P0", "canopy")),
        sources=(
            (
                "https://www.openstreetmap.org/way/62566310",
                "Campo Grande · edificio de viajeros",
                "Planta del edificio histórico, acceso central y pabellones extremos.",
            ),
            (
                "https://www.openstreetmap.org/way/1284411023",
                "Campo Grande · marquesina",
                "Huella de la marquesina histórica de 22 × 113 m.",
            ),
        ),
        public_entry=(7.3, -0.6, -90),
        features=(
            ("ticket", "Venta de billetes", 0, -24, 5, 10),
            ("info", "Información", 2, 14, 4, 3),
            ("wc", "Aseos", 0, 42, 6, 6),
            ("cafe", "Cafetería", -1, 31, 8, 10),
        ),
        notes="Configuración del edificio histórico anterior al nuevo vestíbulo. Se omite la playa de mercancías.",
    ),
    "15211": Plan(
        42.5,
        {2: 21.9, 1: 25.7, 5: 32, 3: 38.7, "4AM": 52.2, "2AM": 60.9, "1AM": 63.9, "3AM": 72.3},
        [
            side(2, -141, 190, -7.3),
            island(1, 5, -142, 188),
            island("4AM", "2AM", -105, 34),
            island("1AM", "3AM", -141, 59),
        ],
        (1, -2, 20, 86, 13),
        style="oviedo",
        service="cer",
        services={1: "ld", 2: "ld"},
        mapped_numbers=True,
        passage=-24,
        public_entry=(-8.2, -2.7, 90),
        roofs=((47, 0, 81, 270, 8, "P0", "slab"),),
        features=(
            ("ticket", "Billetes", -2, -30, 6, 7),
            ("gate", "Acceso a Cercanías", 8, 0, 12, 2, "P0", None, 90),
            ("cafe", "Cafetería", -1, 21, 9, 13),
            ("info", "Información", 1, 5, 4, 3),
        ),
        sources=(
            (
                "https://www.openstreetmap.org/way/80580823",
                "Estación del Norte de Oviedo",
                "Edificio, fachada y acceso principal.",
            ),
            (
                wiki("Estación de Oviedo"),
                "Oviedo · edificio y vías",
                "Losa, cuatro andenes y distinción entre vías de ancho ibérico y métrico.",
            ),
        ),
        notes="Se muestra el haz principal bajo la Losa sin ramales laterales ni maniobras. AM identifica las vías de ancho métrico.",
    ),
}


def leon(code, clip):
    p = Scene(code, clip, 150.8, "leon", "hybrid", "rail", center=(10, 190))
    p.cite(
        "https://www.openstreetmap.org/way/109878162",
        "León · estación de viajeros",
        "Vestíbulo en cabecera, cuatro toperas de superficie, andenes pasantes 9 y 11 y zona histórica.",
        True,
    )
    p.cite(
        wiki("Estación de León"),
        "León · evolución de la terminal",
        "Relación de la terminal en superficie con la posterior estación pasante.",
    )
    p.scene["notes"] = (
        "Se combinan las dos estaciones. Las longitudes siguen los polígonos públicos actuales en lugar del primer "
        "proyecto provisional. Alturas, zonas interiores y comunicaciones verticales aproximadas."
    )
    p.level("N1", "Andén pasante hacia Asturias", -7.5)
    p.level("P0", "Vestíbulo y terminal", 0)
    p.track(1, 39.7, 132, 382, type="av", through=False)
    p.track(2, 35.4, 132, 496, type="av", through=False)
    p.track(3, 26.2, 133, 496, type="ld", through=False)
    p.track(4, 22.1, 133, 282, type="md", through=False)
    p.track(9, -10.9, -153, 244, "N1", "av")
    p.track(11, -20.8, -153, 244, "N1", "av")
    p.platform([1], 43.5, 248, 4.1, 236)
    p.platform_between(2, 3, 130, 483)
    p.platform([4], 17.7, 197.5, 5.3, 137)
    p.platform_between(9, 11, -97, 171)
    p.hall("Vestíbulo de cabecera", 25.5, 119, 40, 22, 7, style="modern")
    p.hall("Acceso a la estación pasante", -14.5, 119, 40, 48, 7, style="modern")
    p.hall("Antigua estación del Norte", 2.8, 2, 11.7, 89.5, 12, "P0", "leon")
    p.hall("Galería de la estación histórica", 1, 70, 10, 49, 6, style="modern")
    p.hall("Paso a la galería histórica", -10.45, 5, 14.8, 21, 5.1, style="modern")
    p.roof(-13, 2, 24, 90, 7.3, "N1", "slab")
    p.roof(-16, -98, 21, 105, 7.3, "N1", "slab")
    for a in p.scene["platforms"][:3]:
        p.roof(a["x"], 196, a["w"], 125, 5.5)
    p.feature("entry", "Acceso principal", 27.6, 106, 10, 2)
    p.feature("entry", "Acceso de la estación histórica", 7, 4.4, 10, 2, angle=-90)
    p.feature("ticket", "Billetes", 0, 111, 8, 4)
    p.feature("info", "Información", 9, 118, 4, 3)
    p.feature("check", "Embarque de alta velocidad", 31, 123, 12, 6)
    p.feature("wc", "Aseos", -27, 124, 6, 6)
    p.feature("escalator", "Acceso a las vías 9 y 11", -15.9, 111, 3.8, 17, "N1", to="P0")
    p.feature("lift", "Ascensor del andén pasante", -15.9, 132, 3, 3, "N1", to="P0")
    p.feature("stairs", "Salida a la galería", -15.9, 5, 3.8, 16, "N1", to="P0")
    return p


def abando(code, clip):
    p = Scene(code, clip, 231.1, "abando", "terminus", "rail", center=(19, 79), name="Bilbao Abando Indalecio Prieto")
    p.cite(
        "https://www.openstreetmap.org/way/28776478",
        "OpenStreetMap · Bilbao Abando",
        "Cabecera y haz de ocho vías. Los andenes curvos se han representado mediante rectas.",
        True,
    )
    p.cite(
        wiki("Estación de Abando Indalecio Prieto"),
        "Abando · disposición por plantas",
        "Tres niveles de servicio, vidriera, cinco andenes y comunicación con el Metro.",
    )
    p.scene["notes"] = (
        "Orientación y planta de vías tomadas de la cartografía. La organización por niveles sigue la descripción "
        "del edificio. Alturas, interiores comerciales y posiciones de los servicios estimados."
    )
    p.level("P0", "Acceso y Metro", 0)
    p.level("P1", "Entreplanta comercial", 4.5)
    p.level("P2", "Andenes y vidriera", 9)
    for j, u in enumerate((-6.5, -2.2, 6.8, 11.4, 20.9, 24.9, 36, 39.7)):
        p.track(
            j + 1, u, -82 if j < 6 else -44, [298, 244, 244, 245, 245, 280, 280, 322][j], "P2", "cer" if j < 6 else "ld"
        )
    p.platform([1], -11.6, 102.5, 6.7, 375, "P2")
    p.platform_between(2, 3, -85, 240)
    p.platform_between(4, 5, -85, 237)
    p.platform_between(6, 7, -85, 281)
    p.platform([8], 43.6, 138.5, 4.1, 371, "P2")
    p.hall("Plaza Circular", 9, -73, 48, 48, 4.5, "P0", "classic")
    p.hall("Galería de acceso", 44, -60, 22, 38, 4.5, "P0", "classic")
    p.hall("Galería comercial", 9, -73, 48, 48, 4.5, "P1", "classic")
    p.hall("Restauración", 44, -60, 22, 38, 4.5, "P1", "classic")
    p.hall("Vestíbulo de la vidriera", 9, -94, 50, 18, 14, "P2", "abando")
    p.hall("Vestíbulo lateral", 43, -66, 18, 38, 10, "P2", "classic")
    p.roof(16, 6, 64, 182, 22, "P2", "abando")
    p.feature("entry", "Plaza Circular", 8, -97, 14, 2)
    p.feature("metro", "Metro Bilbao · Abando", -10, -63, 8, 4, angle=90)
    p.feature("retail", "Galería de tiendas", 26, -70, 9, 22)
    p.feature("cafe", "Restauración", 43, -59, 13, 20, "P1")
    p.feature("retail", "Galería de tiendas", 24, -66, 9, 22, "P1")
    p.feature("wc", "Aseos", -8, -62, 7, 5, "P1")
    p.feature("ticket", "Venta de billetes", -4, -96, 11, 4, "P2")
    p.feature("info", "Información al viajero", 24, -93, 5, 3, "P2")
    p.feature("gate", "Acceso a Cercanías", 8, -87, 20, 2, "P2")
    p.feature("escalator", "Subida a entreplanta", 5, -78, 5, 10, "P0", to="P1")
    p.feature("escalator", "Subida a andenes", 7, -90, 5, 10, "P1", to="P2", angle=180)
    p.feature("lift", "Ascensor", 15, -91, 3, 3, "P0", to="P2")
    return p


def gijon(code, clip):
    p = Scene(code, clip, 226.5, "modern", "terminus", "rail", center=(8, 121))
    p.cite(
        "https://www.openstreetmap.org/way/84658593",
        "Xixón · Sanz Crespo",
        "Planta en L, posición de los seis topes y líneas centrales de los tres andenes.",
        True,
    )
    p.cite(
        wiki("Estación de Gijón"),
        "Estación de Gijón",
        "Configuración de terminal, dos anchos y volúmenes del edificio.",
    )
    p.scene["notes"] = (
        "Se representan los tres andenes compartidos por líneas de ancho ibérico y métrico. "
        "Las longitudes siguen los tramos públicos cartografiados. Altura y distribución de servicios aproximadas."
    )
    p.level("P0", "Vestíbulo y andenes", 0)
    for n, x, z1 in ((3, -22, 212), (1, -14.6, 212), (2, -9.9, 360), (12, -2, 360), (11, 1.8, 181), (13, 8.2, 181)):
        p.track(n, x, 7, z1, type="ld" if n in (1, 2) else "cer")
    p.platform_between(3, 1, 0, 198)
    p.platform_between(2, 12, -2, 350)
    p.platform_between(11, 13, 1, 175)
    p.hall("Vestíbulo de Sanz Crespo", 4, -12.5, 54, 25, 6)
    p.hall("Acceso de la calle Carlos Marx", 36, -9, 12, 44, 10)
    p.roof(-7, 60, 37, 120, 6, "P0", "canopy")
    p.feature("entry", "Acceso principal", 18.3, -25.9, 11, 2)
    p.feature("ticket", "Billetes", -7, -19, 12, 4)
    p.feature("gate", "Cercanías", 4, -4, 12, 2)
    p.feature("info", "Información", 18, -12, 4, 3)
    p.feature("wc", "Aseos", 35, -20, 6, 6)
    return p


def aviles(code, clip):
    p = Scene(code, clip, 154.6, "classic", "through", "rail", center=(15, -10))
    p.cite(
        "https://www.openstreetmap.org/way/94135018",
        "OpenStreetMap · Avilés",
        "Edificio principal, anexo y huellas de las tres plataformas.",
        True,
    )
    p.cite(
        wiki("Estación de Avilés"),
        "Avilés · estación intermodal",
        "Pasarela hacia la vía métrica y distribución de los andenes.",
    )
    p.scene["notes"] = (
        "Se distinguen los dos anchos. Posiciones aproximadas de la pasarela y de los servicios. "
        "La numeración de vías métricas y vías de paso es orientativa."
    )
    p.level("P0", "Andenes y vestíbulo", 0)
    p.level("P1", "Pasarela a vía métrica", 6)
    for n, x in ((1, 10.9), (2, 17.2), (3, 22.4), (4, 27.1), (5, 35), ("1AM", 40.9), ("2AM", 49)):
        p.track(n, x, -105, 109, type="cer", passenger=n not in (3, 4, 5))
    p.platform([1], 6.9, 12, 4.3, 102)
    p.platform_between(1, 2, -48, 71)
    p.platform_between("1AM", "2AM", -79, 53)
    p.hall("Estación de Avilés", -2, -8, 12, 62, 10)
    p.hall("Anexo de la estación", -14.5, -28, 13, 18, 7)
    p.hall("Pasarela hacia los andenes de ancho métrico", 22, -24, 51, 4, 3.2, "P1", "modern")
    p.roof(13.9, 3, 3.2, 62, 5)
    p.roof(44.9, -20, 4.2, 58, 5)
    for x in (0, 44.9):
        p.feature("stairs", "Acceso a la pasarela", x, -17, 3.1, 13, "P0", to="P1", angle=180)
    p.feature("ticket", "Venta de billetes", -2, 4, 5, 6)
    p.feature("entry", "Acceso principal", -8, -5, 7, 2, angle=90)
    p.feature("cafe", "Cafetería", -2, 14, 7, 8)
    return p


PLANS.update({"15100": leon, "13200": abando, "15410": gijon, "16403": aviles})


def santander(code, clip):
    p = Scene(code, clip, 249.2, "santander", "terminus", "rail", center=(-53, 166))
    p.cite(
        "https://www.openstreetmap.org/way/66334287",
        "Santander · estación de ancho ibérico",
        "Planta de la cabecera, proyección de las marquesinas y accesos de la plaza de las Estaciones.",
        True,
    )
    p.cite(
        "https://www.openstreetmap.org/way/1106852856",
        "Santander · ancho métrico",
        "Edificio contiguo, cabecera y cubiertas de los andenes de ancho métrico.",
    )
    p.cite(
        wiki("Estación de Santander (ancho ibérico)"),
        "Santander · estación y edificio",
        "Recintos contiguos, andenes y servicios públicos del vestíbulo.",
    )
    p.scene["notes"] = (
        "Se reúnen los dos edificios. Las vías ibéricas usan numeración orientativa, "
        "las de ancho métrico llevan el sufijo AM. Se mantiene la cabecera escalonada y se omiten ramales. "
        "Andenes ibéricos, alturas y servicios interiores aproximados."
    )
    p.level("P0", "Vestíbulos y andenes", 0)
    for n, x, z0, z1 in (
        (1, -110.6, 28.5, 373),
        (2, -114.9, 28.4, 371),
        (3, -128.4, 26.1, 369),
        (4, -132.3, 138.2, 369),
        (5, -119.6, 247.3, 366),
    ):
        p.track(n, x, z0, z1, type="ld" if n < 3 else "cer")
    p.platform([1], -104.3, 197, 9.2, 338)
    p.platform_between(2, 3, 23.5, 245)
    p.platform_between(3, 5, 246, 360)
    p.platform([4], -137.8, 245, 7.6, 222)
    for n, x in ((8, -2.6), (2, 8.4), (1, 11.6), (7, 22.2), (9, 25.5)):
        p.track(str(n) + "AM", x, 27.8, 193, type="cer")
    p.platform_between("8AM", "2AM", 24, 184)
    p.platform_between("1AM", "7AM", 24, 184)
    p.platform(["9AM"], 31, 104, 7.6, 160)
    p.hall("Edificio de ancho ibérico", -95.6, 9, 90.2, 28, 12)
    p.hall("Galería de enlace", -38.2, 10.5, 24.6, 11.2, 6, style="classic")
    p.hall("Vestíbulo de ancho métrico", 5, 9, 62, 29, 10, style="classic")
    p.roof(-104.4, 122.5, 11, 187.5, 5.7)
    p.roof(-121.6, 133.5, 10, 220, 5.7)
    p.roof(-137, 209, 6.6, 130, 5.2)
    for x in (2.7, 16.7, 31):
        p.roof(x, 92, 8, 136, 5.3)
    p.feature("entry", "Plaza de las Estaciones", -75.8, -6.1, 11, 2)
    p.feature("entry", "Acceso de ancho métrico", 10, -5.7, 10, 2)
    p.feature("ticket", "Billetes", -98, 4, 11, 5)
    p.feature("cafe", "Cafetería", -58, 1, 10, 7)
    p.feature("wc", "Aseos", -76, 19, 6, 6)
    p.feature("info", "Información", -84, 10, 4, 3)
    p.feature("gate", "Cercanías", -120, 18, 19, 2)
    p.feature("gate", "Cercanías de ancho métrico", 17, 18, 24, 2)
    p.feature("ticket", "Billetes de ancho métrico", -10, 7, 9, 4)
    return p


def donostia(code, clip):
    p = Scene(code, clip, 7.8, "donostia", "through", "rail", center=(-9.5, -69))
    p.cite(
        "https://www.openstreetmap.org/way/38176698",
        "Donostia · fachada del Norte",
        "Posición longitudinal y dimensiones del frente histórico junto al Urumea.",
        True,
    )
    p.cite(
        "https://www.openstreetmap.org/way/1448376907",
        "Donostia · remodelación",
        "Andén central de las vías 5 y 6 y posición relativa de las vías en obras.",
    )
    p.cite(
        wiki("Estación de San Sebastián"),
        "Donostia · rehabilitación",
        "Recuperación de la fachada y la marquesina histórica.",
    )
    p.scene["notes"] = (
        "Escena de proyecto. Combina las vías activas 1 y 2 con los cuatro ejes en construcción "
        "y las huellas señaladas AV. No implica apertura del servicio. Curvas, alturas, comunicaciones e interiores simplificados."
    )
    p.level("N1", "Paso entre andenes", -4.1)
    p.level("P0", "Edificio histórico y andenes", 0)
    for n, x in ((1, 0.4), (3, -11.8), (5, -15.4), (6, -21.5), (4, -25.1), (2, -35.2)):
        p.track(n, x, -330, 192, type="cer" if n < 3 else "av", **({"projected": True} if n > 2 else {}))
    p.platform([1], 4.6, 56.5, 5.1, 224)
    p.platform_between(1, 3, -309, 168)
    p.platform_between(5, 6, -305, -47)
    p.platform_between(4, 2, -307, 125)
    p.platform([2], -39.4, -39, 4.7, 286)
    p.hall("Estación del Norte", 16.6, -1.4, 15.2, 77.6, 12.6)
    p.hall("Acceso a la nueva estación", 15.3, -72, 16.2, 55, 9.5, style="modern")
    p.hall("Paso entre andenes", -10, -49, 66, 8, 3.8, "N1", "modern")
    p.roof(-1, -1.4, 20, 77.6, 11, "P0", "donostia")
    for x, w in ((-6, 7), (-18.45, 3), (-30.1, 6)):
        p.roof(x, -142, w, 166, 5.7)
    p.feature("entry", "Paseo de Francia", 24, -1.4, 8, 2, angle=-90)
    p.feature("ticket", "Billetes", 15, -23, 6, 8)
    p.feature("info", "Información", 16, 13, 4, 3)
    p.feature("wc", "Aseos", 18.2, -77.5, 6, 6)
    p.feature("check", "Embarque de alta velocidad", 14, -58, 11, 5)
    p.feature("taxi", "Taxi", 28.2, -21, 6, 3)
    p.feature("bus", "Autobuses", 28, -83, 9, 3)
    for x in (15, -6, -18.45, -30.1, -39.4):
        p.feature("stairs", "Escaleras", x, -54, 2.4 if x == -18.45 else 3.2, 10, "N1", to="P0", angle=180)
    return p


def coruna(code, clip):
    p = Scene(code, clip, 224.1, "coruna", "terminus", "rail", center=(113, -373), name="A Coruña · San Cristovo")
    p.cite(
        "https://www.openstreetmap.org/way/27817228",
        "A Coruña · San Cristovo",
        "Fachada, vestíbulo lateral, posición y extensión de la nave anterior.",
        True,
    )
    p.cite(
        "https://www.openstreetmap.org/way/1537814921",
        "A Coruña · cubierta de andenes",
        "Proyección de la cubierta del haz de vías y superficie de andenes.",
    )
    p.cite(
        "https://www.openstreetmap.org/way/1325270999",
        "A Coruña · terminal auxiliar",
        "Planta longitudinal, cafetería y acceso desde la vía pública.",
    )
    p.cite(
        wiki("Estación de La Coruña"),
        "A Coruña · evolución del complejo",
        "Edificio histórico, antigua nave y habilitación de la terminal auxiliar.",
    )
    p.scene["notes"] = (
        "Composición de etapas distintas de la ampliación. Se mantienen el edificio histórico y "
        "la terminal auxiliar. Los pares de vías se han alineado y se han simplificado los extremos en obras. "
        "Alturas, pasarelas y servicios aproximados."
    )
    p.level("P0", "Vestíbulo y andenes", 0)
    for n, x, z0, z1 in (
        (7, 82.6, -458.7, -142),
        (6, 95.3, -459.4, -142),
        (5, 99.1, -458, -134),
        (3, 107.9, -457.5, -134),
        (2, 112.5, -457.6, -166),
        (1, 125, -460.1, -166),
    ):
        p.track(n, x, z0, z1, type="ld" if n in (1, 2, 3, 5) else "md")
    p.platform_between(7, 6, -462, -163)
    p.platform_between(5, 3, -461, -215)
    p.platform_between(2, 1, -461, -215)
    p.platform([1], 131.2, -338, 9, 247)
    p.hall("Estación de San Cristovo", 111, -577, 59, 27, 17)
    p.hall("Galería de la plaza", 133.6, -525, 15, 77, 12, style="classic")
    p.hall("Antigua nave", 104, -525, 42.5, 77, 13, style="classic")
    p.hall("Distribuidor de cabecera", 105, -473.5, 51, 26, 8, style="modern")
    p.hall("Terminal auxiliar", 145.6, -256.9, 19.7, 74.2, 7, style="modern")
    p.roof(104.5, -363.5, 48.9, 206, 11, "P0", "coruna")
    p.feature("entry", "Plaza de la Estación", 141.7, -540.7, 11, 2, angle=-90)
    p.feature("ticket", "Billetes", 105, -563, 12, 5)
    p.feature("cafe", "Cafetería", 131.4, -573.9, 10, 9)
    p.feature("info", "Información", 110, -526, 5, 4)
    p.feature("gate", "Acceso a los andenes", 104, -469, 23, 2)
    p.feature("entry", "Acceso auxiliar", 155, -267.7, 8, 2, angle=-90)
    p.feature("wc", "Aseos", 139, -280, 5, 6)
    p.feature("cafe", "Cafetería auxiliar", 148, -282, 7, 8)
    return p


def santiago(code, clip):
    p = Scene(code, clip, 240.6, "santiago", "hybrid", "rail", center=(36, -61))
    p.cite(
        "https://www.openstreetmap.org/way/385174245",
        "Santiago · edificio histórico",
        "Huella del edificio y su relación con el andén de la vía 1.",
        True,
    )
    p.cite(
        "https://www.openstreetmap.org/way/1387329763",
        "Santiago · nueva estación intermodal",
        "Posición transversal del vestíbulo superior, acceso desde la plaza, comercios y andenes.",
    )
    p.cite(
        "https://www.openstreetmap.org/way/1412627487",
        "Santiago · marquesina del edificio histórico",
        "Extensión de la cubierta de vías adosada al edificio.",
    )
    p.cite(
        "https://arquitecturaviva.com/obras/estacion-de-ave-y-pasarela-peatonal-santiago-de-compostela-4765",
        "estudioHerreros · Santiago de Compostela",
        "Arquitectura Viva, láminas 299261 y 299262. Plantas de andenes a +220,20 m y de la calle Hórreo a +227,50 m, 1:300. "
        "Sección y conexión peatonal en las láminas 299253 y 299258.",
        True,
    )
    p.scene.update(tier="plan", planKind="architecture")
    p.scene["notes"] = (
        "Edificio histórico y nueva estación sobre las vías según las plantas de estudioHerreros. "
        "Se incluye la vía corta 3A y se excluyen las vías auxiliares. La pasarela se representa hasta el acceso de autobuses. "
        "Alturas libres, mobiliario, servicios y extremos de las pasarelas aproximados."
    )
    p.level("P0", "Andenes y estación histórica", 0)
    p.level("P1", "Estación intermodal y pasarela", 7.3)
    for n, x in ((1, 23.6), (2, 27.9), (4, 41.4), (5, 55)):
        p.track(n, x, -336, 187, type="ld" if n < 4 else "md")
    p.track("3A", 36.6, 30, 187, type="md", through=False)
    p.platform([1], 18.4, -35.5, 7, 375)
    p.platform([2, "3A"], 32.25, -63.5, 5.1, 361)
    p.platform_between(4, 5, -306, 56)
    p.hall("Edificio histórico", 6, 5.5, 18, 62, 11.7)
    p.hall("Acceso desde la plaza", 6, 48.3, 24, 23, 7.3, "P0", "modern")
    p.hall("Acceso desde los autobuses", 105.3, 70.3, 52.4, 12.7, 7.3, "P0", "modern")
    p.hall("Vestíbulo de la intermodal", 40.3, 54.5, 74.4, 35.8, 10.6, "P1", "modern")
    p.hall("Distribuidor sobre los andenes", 33.5, 27.1, 38, 19, 6, "P1", "modern")
    p.hall("Pasarela hacia la ciudad", -9.6, 71.5, 32.2, 8.5, 5, "P1", "modern")
    p.hall("Pasarela desde la calle Hórreo", 42, 75.2, 71, 5.6, 4.2, "P1", "modern")
    p.hall("Pasarela hacia los autobuses", 108.2, 71.3, 61.4, 12.8, 5.7, "P1", "modern")
    p.roof(33.7, 5.5, 37.8, 62.5, 7.2, "P0", "slab")
    for x in (18, 32.4, 47.8):
        p.roof(x, -111, 5, 140, 5.5)
    p.feature("entry", "Estación histórica", -4, 5, 8, 2, angle=90)
    p.feature("entry", "Acceso desde la plaza", 6.9, 65.8, 9, 2, "P1", angle=90)
    p.feature("entry", "Rúa do Hórreo", -25.7, 71.5, 7, 2, "P1", angle=90)
    p.feature("entry", "Acceso intermodal", 61.5, 72.5, 8, 2, "P1", angle=180)
    p.feature("entry", "Pasarela de autobuses", 138.8, 71.3, 7, 2, "P1", angle=-90)
    p.feature("lift", "Ascensor de la estación", 10.8, 46.8, 3.4, 3.4, "P0", to="P1")
    p.feature("escalator", "Acceso desde la plaza", 3.6, 50.6, 3.8, 14.4, "P0", to="P1", angle=90)
    p.feature("ticket", "Billetes", 17, 56, 9, 5, "P1")
    p.feature("cafe", "Cafetería", 33, 66, 11, 9, "P1")
    p.feature("retail", "Comercios", 51, 66, 13, 7, "P1")
    p.feature("info", "Información", 56, 47, 5, 3, "P1")
    p.feature("wc", "Aseos", 71.1, 45.7, 7, 7, "P1")
    p.feature("gate", "Acceso al tren", 35, 41, 20, 2, "P1")
    p.feature("bus", "Estación de autobuses", 116, 70.5, 8, 3, "P0")
    p.feature("escalator", "Enlace con los autobuses", 91.1, 70.4, 4, 27, "P0", to="P1", angle=-90)
    for x, z, d in ((19.4, 18.9, 26.3), (32.3, 18.7, 27.4), (45.8, 17.4, 28)):
        p.feature("escalator", "Acceso al andén", x, z, 3.6, d, "P0", to="P1")
        p.feature("lift", "Ascensor del andén", x, 32.5, 2.9, 2.9, "P0", to="P1")
    return p


def vigo(code, clip):
    p = Scene(code, clip, 60.3, "vigo", "terminus", "rail", center=(-13, 173))
    p.cite(
        "https://www.openstreetmap.org/way/403736464",
        "Vigo · estación de Urzáiz",
        "Volumen principal, bordes y disposición en varios niveles del complejo de Vialia.",
        True,
    )
    p.cite(
        wiki("Estación de Vigo-Urzaiz"),
        "Vigo · estación y esquema de vías",
        "Seis vías y cuatro andenes con cabecera soterrada.",
    )
    p.scene["notes"] = (
        "Las vías y la cubierta se han enderezado siguiendo su sección central. "
        "Andenes reconstruidos entre los ejes. El vestíbulo y las galerías se inspiran en la disposición vertical de Vialia. "
        "Alturas, comercios y circulaciones interiores aproximados."
    )
    p.level("N1", "Terminal de trenes", -7.5)
    p.level("P0", "Vestíbulo y plaza", 0)
    p.level("P1", "Galería de Vialia", 6.5)
    for n, x in ((6, -16.6), (4, -12.5), (2, -2.1), (1, 1.9), (3, 12.1), (5, 16.2)):
        p.track(n, x, 23, 422, "N1", "ld")
    p.platform([6], -21, 217, 5.4, 398, "N1")
    p.platform_between(4, 2, 18, 416)
    p.platform_between(1, 3, 18, 416)
    p.platform([5], 20.7, 217, 5.5, 398, "N1")
    p.hall("Cabecera de Urzáiz", -1, -1, 50, 38, 7.4, "N1", "modern")
    p.hall("Vestíbulo de Urzáiz", -9, 28, 62, 85, 6.5, "P0", "vigo")
    p.hall("Acceso de Vía Norte", -21, -36, 23, 43, 6, "P0", "modern")
    p.hall("Galería de Vialia", -15, 68, 71, 148, 6.6, "P1", "modern")
    p.roof(-1, 245, 53, 347, 7.2, "N1", "slab")
    p.feature("entry", "Acceso a la estación", -3.1, -1.5, 12, 2)
    p.feature("entry", "Acceso lateral", 21.9, 16.8, 7, 2, "N1", angle=-90)
    p.feature("ticket", "Billetes", 10, 37, 11, 5)
    p.feature("info", "Información", -7, 17, 5, 4)
    p.feature("wc", "Aseos", -29, 36, 7, 7)
    p.feature("retail", "Galería comercial", -17, 69, 25, 11, "P1")
    p.feature("cafe", "Cafetería", 4.4, 11.6, 10, 8, "P1")
    p.feature("gate", "Control de billetes", -4, 12, 20, 2, "N1")
    p.feature("stairs", "Acceso a los trenes", 16, 2, 4, 16, "N1", to="P0")
    p.feature("escalator", "Acceso a los trenes", -15, -1, 4, 17, "N1", to="P0")
    p.feature("lift", "Ascensor", 20, 4, 3, 3, "N1", to="P0")
    p.feature("escalator", "Galería comercial", -5, 30, 4, 15, "P0", to="P1")
    p.feature("lift", "Ascensor de Vialia", 19, 16, 3, 3, "P0", to="P1")
    return p


PLANS.update({"14223": santander, "11511": donostia, "31412": coruna, "31400": santiago, "08223": vigo})


def logrono(code, clip):
    p = Scene(code, clip, 84.9, "logrono", "through", "plan", center=(7, 247))
    p.cite(
        "https://lif2002.com/wp-content/uploads/2022/07/planta-intermodal-1.jpg",
        "Logroño Integración del Ferrocarril · planta de la estación intermodal",
        "Vestíbulo de superficie, núcleo doble de escaleras, ascensores, relación con la cafetería y el acceso de autobuses.",
        True,
    )
    p.cite(
        "https://lif2002.com/nueva-estacion-de-tren/",
        "LIF 2002 · nueva estación de tren",
        "Edificio de viajeros, acceso desde la plaza y conexión con los andenes subterráneos.",
    )
    p.cite(
        "https://arquitecturaviva.com/obras/estacion-intermodal-logrono",
        "Ábalos y Sentkiewicz · Arquitectura Viva",
        "Relación de la cubierta ajardinada, nivel de calle y recinto ferroviario bajo rasante.",
    )
    p.cite(
        "https://www.openstreetmap.org/way/241156306",
        "Logroño · huella del edificio",
        "Escala, ejes de fachada, ascensores, posición de los dos núcleos y andenes de unos 400 m.",
    )
    p.scene["notes"] = (
        "Planta y conexión vertical interpretadas a partir del plano publicado por LIF. "
        "Se han alineado las cuatro vías cartografiadas, con numeración orientativa. "
        "Se simplifican las fachadas curvas, los pliegues de la cubierta y el volumen del parque. Alturas y mobiliario aproximados."
    )
    p.level("N2", "Andenes", -9)
    p.level("P0", "Vestíbulo intermodal", 0)
    for n, x in ((4, -12.3), (2, 1.3), (1, 5.3), (3, 18.6)):
        p.track(n, x, 40, 558, "N2", "ld" if n < 3 else "md")
    p.platform([4, 2], -5.5, 312.4, 10.2, 399.5, "N2")
    p.platform([1, 3], 11.95, 312.4, 9.9, 399.5, "N2")
    p.hall("Vestíbulo de Logroño", 8.4, 134.5, 80, 130.3, 10)
    p.roof(3, 363, 43, 325, 8.7, "N2", "slab")
    p.roof(3, 50, 43, 37, 8.7, "N2", "slab")
    p.feature("entry", "Plaza de Europa", 3, 69.5, 12, 2)
    p.feature("entry", "Acceso norte", 48.5, 125.8, 8, 2, angle=-90)
    p.feature("entry", "Acceso sur", -31.7, 104.7, 8, 2, angle=90)
    p.feature("cafe", "Cafetería", 28, 79, 20, 12)
    p.feature("ticket", "Billetes", 24, 102, 12, 5, angle=90)
    p.feature("wc", "Aseos", 39.4, 120.3, 7, 6)
    p.feature("info", "Información", -12, 94, 5, 4)
    p.feature("retail", "Locales comerciales", -24, 115, 8, 16)
    p.feature("gate", "Acceso a los andenes", 2.4, 108, 19, 2)
    p.feature("bus", "Enlace con la estación de autobuses", 3, 51, 13, 3)
    p.feature("taxi", "Taxi", 29.6, 58.4, 7, 3)
    for x, z in ((-5.9, 119.6), (9.9, 119.4)):
        p.feature("lift", "Ascensor de andén", x, z, 3.2, 3.2, "N2", to="P0")
    for x in (-8.4, 12.7):
        p.feature("stairs", "Escaleras", x, 128, 2.9, 14, "N2", to="P0", angle=180)
    for x in (-6.2, 10.9):
        p.feature("escalator", "Escaleras mecánicas", x, 145.7, 5.1, 18.6, "N2", to="P0", angle=180)
    return p


PLANS["81100"] = logrono
