"""Public passenger walking maps.

A mapped indoor centreline is a separate kind of source from a measured
room polygon. Never report the buffered width as an actual measurement.
"""

import math


def routes(a, name, scope, rows, *, access=False, notes=None):
    """Add documented corridors, preserving each centreline's way ID."""
    a.cite(rows[0][0], name + " · recorridos públicos", scope, tier="rail" if access else "plan")
    if not access:
        a.s["planKind"] = "circulation"
    for i, level, title, width in rows:
        a.surface(i, "corridor", title, level, width=width)
    a.s["notes"] = (
        notes or a.s["notes"]
    ) + " Las anchuras de los pasillos se han estimado sobre sus ejes cartografiados."


def stretch(p, name, x0, z0, x1, z1, w, level):
    """Make an oblique straight length of passage navigable."""
    length = math.hypot(x1 - x0, z1 - z0)
    angle = math.degrees(math.atan2(x1 - x0, z1 - z0))
    p.hall(name, (x0 + x1) / 2, (z0 + z1) / 2, w, length, 4.3, level, "modern", angle)


def segovia(a):
    routes(
        a,
        "Segovia Guiomar",
        "Planta de circulación entre la plaza, el vestíbulo de embarque y los "
        "dos andenes. Posición de los aseos, ascensores y escaleras mecánicas reversibles.",
        (
            (722791285, "P1", "Recorrido desde la entrada principal", 4.4),
            (722791288, "P1", "Distribuidor hacia los andenes", 4.2),
            (722791252, "P1", "Acceso al primer ascensor", 2.4),
            (722791253, "P1", "Acceso al segundo ascensor", 2.4),
            (1453424790, "P1", "Conexión con el embarque", 3.3),
            (1479070970, "P1", "Paso hacia los aseos", 2.5),
            (722791286, "P0", "Galería de las vías 5 y 6", 2.5),
            (722791287, "P0", "Galería de las vías 3 y 4", 2.5),
            (722791250, "P0", "Acceso al andén de las vías 5 y 6", 2.6),
            (722791251, "P0", "Acceso al andén de las vías 3 y 4", 2.6),
        ),
    )
    a.p.feature("retail", "Tienda del vestíbulo", -27.4, 12.5, 6.1, 5.8, "P1")


def cuenca(a):
    routes(
        a,
        "Cuenca Fernando Zóbel",
        "Planta transversal del vestíbulo, acceso al distribuidor, "
        "bifurcación y pares de escaleras mecánicas hacia los dos andenes de alta velocidad.",
        (
            (986594154, "P0", "Recorrido por el vestíbulo y la pasarela", 4.1),
            (988516315, "P0", "Pasarela hacia las vías 3 y 4", 4.1),
            (988516314, "P0", "Distribuidor de las vías 3 y 4", 3.5),
            (988675444, "P0", "Distribuidor de las vías 1 y 2", 3.2),
        ),
    )
    a.replace("wc", "cafe")
    a.p.feature("wc", "Aseos", -19.8, -9.1, 7, 8)
    a.p.feature("cafe", "Restauración", -4.6, -8.6, 9, 7)
    a.p.hall("Entrada lateral", 54.4, 5, 12.8, 10.5, 6, "P0")
    a.s["notes"] += " La longitud de las escaleras separa las rampas de sus tramos horizontales."


def huelva(a):
    routes(
        a,
        "Huelva",
        "Recorrido interior desde la entrada principal y bifurcación hacia las cabeceras "
        "de los dos andenes. El eje no define las divisiones de las tiendas.",
        (
            (834038194, "P0", "Recorrido de la entrada a la cabecera", 4.1),
            (1011466479, "P0", "Paso de embarque occidental", 3.1),
            (1011466480, "P0", "Paso de embarque oriental", 3.1),
            (834038192, "P0", "Enlace al primer andén", 3.3),
            (834038193, "P0", "Enlace al segundo andén", 3.3),
            (834038190, "P0", "Distribuidor del primer andén", 2.7),
            (834038195, "P0", "Distribuidor del segundo andén", 2.7),
        ),
    )
    a.s["halls"][0].update(z=-17.6, d=23.2)
    a.replace("info", "ticket")
    a.p.feature("info", "Información", -3.1, -21, 4.3, 3.8)
    a.p.feature("ticket", "Venta de billetes", -24.8, -23.9, 9.3, 4.4)


def granada(a):
    routes(
        a,
        "Granada",
        "Plano interior de los dos cuerpos en ángulo, entrada del edificio histórico, "
        "vestíbulo transversal y tres recorridos paralelos hacia los andenes.",
        (
            (771024274, "P0", "Vestíbulo longitudinal", 3.7),
            (771024273, "P0", "Acceso desde la plaza", 3),
            (771024275, "P0", "Entrada lateral", 3),
            (771024276, "P0", "Distribuidor paralelo a la cabecera", 4.1),
            (1058360235, "P0", "Acceso al primer andén", 3.1),
            (1058360236, "P0", "Acceso al segundo andén", 3.1),
            (1058360237, "P0", "Acceso al tercer andén", 3.1),
        ),
    )
    a.replace("entry", "info", "ticket", "cafe", "wc")
    p = a.p
    p.feature("entry", "Acceso de la plaza", 2.5, -63.4, 6, 2)
    p.feature("entry", "Entrada occidental", 50.3, -63.6, 6, 2)
    p.feature("entry", "Acceso del edificio histórico", -0.5, 0.7, 6, 2, angle=90)
    p.feature("ticket", "Billetes", 6.9, -19.8, 9, 4, angle=90)
    p.feature("info", "Información", 20.5, -52.6, 4.5, 3.2)
    p.feature("cafe", "Restauración", 57.4, -55.3, 6.1, 9.5)
    p.feature("wc", "Aseos", 41.8, -62.8, 6.2, 4.6)


def cartuja(a):
    routes(
        a,
        "Cartuja",
        "Acceso longitudinal desde la calle y pasos transversales hacia los tres andenes.",
        (
            (833049062, "P0", "Vestíbulo de cabecera", 3.7),
            (833049063, "P0", "Paso del andén central", 2.3),
            (833049064, "P0", "Distribuidor lateral", 2.3),
            (833049065, "P0", "Entrada al andén lateral", 2.9),
            (833049066, "P0", "Entrada al andén central", 2.9),
        ),
        access=True,
    )


def estadio(a):
    routes(
        a,
        "Estadio Olímpico",
        "Galería de entrada al paso inferior y posición de los ascensores y escaleras de cada lado.",
        (
            (833047185, "P0", "Galería inferior", 2.6),
            (833047178, "P0", "Acceso a la galería", 2.7),
            (833047183, "P0", "Paso hacia las escaleras", 2.6),
            (833047189, "P1", "Salida del ascensor", 2.5),
        ),
        access=True,
    )
    a.s["halls"][0].update(z=-23.6, d=19.4)
    a.replace("entry", "stairs", "lift")
    p = a.p
    p.hall("Llegada al andén de la vía 1", 9.9, -24.4, 4.7, 11.8, 4.5, "P1")
    p.hall("Llegada al andén de la vía 2", -13.81, -21.5, 3.7, 5.1, 4.5, "P1")
    p.feature("entry", "Acceso al paso inferior", 10.3, -32.7, 4.4, 1.7)
    for x, z, i in ((-8.9, -26, 833047180), (8.45, -26.2, 833047182)):
        p.feature("stairs", "Acceso al andén", x, z, 2.4, 9.1, "P0", to="P1", osmWay=i)
    p.feature("lift", "Ascensor", 10.3, -21.7, 2.4, 2.5, "P0", to="P1")
    p.feature("lift", "Ascensor", -14.1, -21.3, 2.7, 2.7, "P0", to="P1")


def alameda(a):
    routes(
        a,
        "Málaga Centro Alameda",
        "Túnel de acceso bajo el Guadalmedina, bifurcación de la ribera "
        "occidental, vestíbulo, pasillos y comunicación con el ascensor.",
        (
            (1219762608, "N1", "Paso bajo el Guadalmedina", 4.5),
            (1219762611, "N1", "Paso hacia el acceso oriental", 4.1),
            (1219762609, "N1", "Enlace con el ascensor", 3.1),
            (1219762610, "N1", "Paso de la ribera occidental", 3.7),
            (1219762613, "N1", "Enlace hacia Cuarteles", 2.6),
        ),
        notes="Plano de recorridos de los accesos del río. Se representa la terminal de vía única. "
        "Se han rectificado el andén y los extremos de la galería. La salida de Cuarteles, "
        "el mobiliario, el ancho de andén y el desnivel hasta la calle son esquemáticos.",
    )
    # The railway tunnel and the river walkway are on the same passenger
    # floor. Keep the two mapped street entrances above them.
    p = a.p
    a.s["levels"][0]["name"] = "Galería y andén de Cercanías"
    a.s["levels"][1]["name"] = "Accesos desde la calle"
    a.s["halls"] = a.s["halls"][1:]
    a.s["halls"][0].update(name="Acceso de Comandante Benítez")
    a.s["halls"][1].update(name="Acceso de la ribera occidental", d=12.2)
    a.s["features"] = []
    p.hall("Vestíbulo subterráneo", 27.3, 33.6, 13.4, 6.8, 4.8, "N1")
    stretch(p, "Paso bajo el río", 8.6, 12.9, 26.4, 30.7, 5.4, "N1")
    stretch(p, "Acceso oriental", 2, 3.9, 8.6, 12.9, 5.4, "N1")
    stretch(p, "Paso del andén a la ribera", 31.7, 61.7, 26.4, 67.1, 4.1, "N1")
    p.hall("Distribuidor de salida", 25.2, 70.2, 8.2, 6, 4.5, "N1")
    p.feature("entry", "Avenida del Comandante Benítez", -3.8, -6.2, 4.4, 1.7, angle=30)
    p.feature("entry", "Pasillo del Matadero", 28.4, 72.4, 4.2, 1.8)
    p.feature("entry", "Calle Cuarteles", 33.7, 49.5, 4.3, 1.6, "N1", angle=-90)
    p.feature("stairs", "Salida oriental", -0.9, -1.15, 3.4, 11.6, "N1", to="P0", angle=-150, osmWay=190655881)
    p.feature("stairs", "Salida occidental", 23.05, 72.8, 2.7, 8.2, "N1", to="P0", osmWay=1219762607)
    p.feature("lift", "Ascensor de la ribera", 26.5, 71.6, 2.7, 2.7, "N1", to="P0")
    p.feature("ticket", "Billetes", 23, 33.7, 4, 2.1, "N1")
    p.feature("gate", "Cercanías", 30.4, 36, 6.3, 1.7, "N1")


CIRCULATION = {
    "08004": segovia,
    "03208": cuenca,
    "43019": huelva,
    "05000": granada,
    "51050": cartuja,
    "51051": estadio,
    "54517": alameda,
}


def ramon(a):
    routes(
        a,
        "Madrid Ramón y Cajal",
        "Acceso principal a nivel de los andenes y planta del paso subterráneo, "
        "con situación de dos ascensores y de ambas escaleras.",
        (
            (759273846, "P0", "Desde el acceso principal al primer andén", 3.3),
            (759273849, "N1", "Paso entre andenes", 3.8),
            (1271446840, "P0", "Acceso al ascensor de la vía 2", 2.4),
            (1271446841, "N1", "Enlace con el ascensor de la vía 2", 3.1),
            (1271446842, "N1", "Enlace con el ascensor de la vía 1", 2.6),
        ),
    )
    a.s["halls"][1].update(x=11, z=11.8, w=22.8, d=9)
    a.replace("entry", "stairs")
    p = a.p
    p.feature("entry", "Acceso del Hospital", -17, 19.6, 5.7, 1.8, angle=90)
    p.feature("gate", "Cercanías", -4, 19.2, 7.8, 1.8, angle=90)
    p.feature("ticket", "Billetes", -11.9, 27.7, 6, 3)
    p.feature("stairs", "Acceso al andén 2", 7.4, 14.7, 2.2, 6.65, "N1", to="P0", angle=5, osmWay=759273848)
    p.feature("stairs", "Acceso al andén 1", 19.12, 15.9, 2.2, 7.2, "N1", to="P0", angle=5, osmWay=759273850)
    p.feature("lift", "Ascensor de la vía 2", 2, 11.9, 2.6, 2.6, "N1", to="P0")
    p.feature("lift", "Ascensor de la vía 1", 17.2, 14, 2.6, 2.6, "N1", to="P0")


def villaverde(a):
    routes(
        a,
        "Villaverde Alto",
        "Trazado de dos pasos a distinta profundidad. El inferior conecta el "
        "intercambiador y los tres andenes con ascensores. El superior da servicio a Cercanías.",
        (
            (1211480160, "N2", "Pasillo del intercambiador de Villaverde Alto", 4.6),
            (1271964915, "N1", "Paso de Cercanías", 4.2),
            (1211704083, "N2", "Galería de vías 1 y 3", 3.5),
            (1211704084, "N2", "Galería de vías 2 y 4", 3.5),
            (1211704081, "N2", "Galería de la vía 6", 3.5),
            (1271964904, "N2", "Recorrido entre la calle y la galería", 3.9),
            (1271964886, "N2", "Acceso al ascensor occidental", 2.8),
            (1271964906, "P0", "Distribuidor del acceso oriental", 3.2),
            (1271964907, "P0", "Paso hasta el ascensor oriental", 2.7),
            (1271964908, "N2", "Acceso al ascensor oriental", 2.7),
        ),
        notes="Se representan el vestíbulo de Domingo de Párraga y las dos galerías según los itinerarios "
        "de viajeros. Se excluyen las vías de Metro. Desniveles, anchuras de andén y comercios aproximados.",
    )
    p = a.p
    p.level("N2", "Galería intermodal", -7.9)
    a.s["levels"].sort(key=lambda row: row["y"])
    a.s["levels"][1].update(name="Paso de Cercanías")
    a.s["halls"][1].update(z=20.3, d=7.6)
    p.hall("Vestíbulo del intercambiador", -8.8, -49.1, 76, 6.5, 4.3, "N2")
    stretch(p, "Paso occidental", -46.6, -48.1, -64.4, -30.3, 5.4, "N2")
    p.hall("Desembarco del ascensor occidental", -62.7, -24.4, 6.6, 12.9, 4.1, "N2")
    p.hall("Paso hacia el acceso oriental", 1.8, -26.5, 8.5, 39.2, 4.2, "N2")
    p.hall("Enlace con el Metro", 28.5, -35.7, 6.2, 21.3, 4.2, "N2")
    p.hall("Acceso occidental", -65.4, -23.3, 11.9, 12.5, 4.9, "P0")
    p.hall("Acceso oriental", 2.9, -1.7, 9.3, 21.9, 4.9, "P0")
    a.replace("entry", "stairs", "metro")
    p.feature("entry", "Calle de Domingo de Párraga", 6.3, 55.5, 6.9, 1.7, angle=-90)
    p.feature("entry", "Acceso occidental", -70, -25.5, 5, 1.8, angle=90)
    p.feature("entry", "Acceso oriental", 6.8, 6, 4.7, 1.7, angle=-90)
    p.feature("metro", "Metro L3", 28.8, -25.1, 5, 1.7, "N2", angle=180)
    p.feature("ticket", "Billetes", 1.9, 37, 6, 3)
    p.feature("gate", "Cercanías", -4.9, 31.8, 7.5, 1.8, angle=90)
    for x, z, d, i in (
        (-41.45, 26.45, 11.7, 1211696727),
        (-25.05, 26.3, 12.2, 1211696729),
        (-9.25, 25.95, 11.9, 1211696730),
    ):
        p.feature("stairs", "Paso de Cercanías", x, z, 2.8, d, "N1", to="P0", osmWay=i)
    for x, y, z, i in (
        (-42.55, -41.4, -38.2, 1271964911),
        (-25.7, -24.1, -38.3, 1271964902),
        (-10.2, -8.7, -39.4, 1271964893),
    ):
        p.hall("Distribuidor bajo el andén", x, -38.2, 6.7, 16.3, 4.2, "N2")
        p.feature("stairs", "Acceso intermodal", x, -27.3, 2.8, 10.6, "N2", to="P0", osmWay=i)
        p.feature("lift", "Ascensor del andén", y, z, 2.7, 2.7, "N2", to="P0")
    p.feature("lift", "Ascensor occidental", -62.7, -20.1, 2.7, 2.7, "N2", to="P0")
    p.feature("lift", "Ascensor oriental", 4.5, -9.8, 2.7, 2.7, "N2", to="P0")
    p.feature("stairs", "Acceso oriental", 1.25, -1.85, 2.8, 15.7, "N2", to="P0", osmWay=1271964909)


CIRCULATION.update({"97201": ramon, "37001": villaverde})


def valladolid(a):
    routes(
        a,
        "Valladolid Campo Grande",
        "Planta de la pasarela elevada, tres escaleras mecánicas, "
        "ascensores y brazos perpendiculares de desembarco. Posición de las tres puertas principales.",
        (
            (1284411016, "P1", "Paso sobre las vías", 4.1),
            (1284411007, "P1", "Brazo hacia las vías 4 y 5", 3.3),
            (1284411009, "P1", "Brazo hacia las vías 2 y 3", 3.3),
            (1284411012, "P1", "Brazo hacia la vía 1", 3.3),
        ),
        access=True,
    )
    p = a.p
    a.replace("entry")
    p.level("P1", "Pasarela superior", 7.3)
    p.hall("Pasarela sobre las vías", -26.72, 78.1, 30.85, 5.3, 4.8, "P1", "modern")
    for x, z, d, i in (
        (-14.05, 68.25, 19.7, 1284411008),
        (-27.7, 68.25, 19.7, 1284411015),
        (-39.2, 84.8, 13.4, 1284411014),
    ):
        side = -1 if z > 78.1 else 1
        p.feature(
            "escalator", "Acceso a la pasarela", x, z, 2.4, d, "P0", to="P1", angle=180 if side < 0 else 0, osmWay=i
        )
        p.feature("lift", "Ascensor de la pasarela", x, 78.1 + side * 4.6, 2.7, 2.7, "P0", to="P1")
        p.hall("Distribuidor del ascensor", x, 78.1 + side * 4.9, 4.3, 4.7, 4.5, "P1", "modern")
    for z in (-6.5, -0.6, 5):
        p.feature("entry", "Plaza de Colón", 7.2, z, 3.8, 1.8, angle=-90)
    a.s["notes"] += (
        " La pasarela superior enlaza los tres andenes. Se han centrado sus accesos en las plataformas rectificadas."
    )


def ourense(a):
    routes(
        a,
        "Ourense",
        "Paso inferior entre los tres andenes, escaleras hacia el lado occidental y "
        "ascensores junto a la marquesina histórica.",
        (
            (725581708, "N1", "Paso inferior de Ourense", 4.1),
            (725581704, "N1", "Acceso a las vías 4 y 5", 3),
            (725581705, "N1", "Acceso a las vías 2A y 3", 3),
            (725581709, "N1", "Acceso a la vía 1", 3),
        ),
        access=True,
    )
    a.s["halls"][1].update(x=23.5, z=2.3, w=33.1, d=11.2)
    a.replace("lift", "stairs")
    for x, z, i in ((10.4, 4.8, 725581710), (22.7, 4.7, 725581707), (36.3, 5.3, 725581706)):
        a.p.feature("lift", "Ascensor", x, z, 2.7, 2.7, "N1", to="P0")
        a.p.feature("stairs", "Acceso al paso inferior", x, -3.9, 2.7, 6.6, "N1", to="P0", angle=180, osmWay=i)


def sagunt(a):
    routes(
        a,
        "Sagunt",
        "Eje de la galería subterránea, escaleras en extremos opuestos y ascensores "
        "de ambos andenes. La pasarela urbana exterior no forma parte del recorrido de viajeros.",
        ((1184891199, "N1", "Paso inferior entre andenes", 4.5),),
        access=True,
    )
    a.s["halls"][1].update(x=-15.3, z=20.3, w=29.8, d=7.6)
    a.replace("lift", "stairs", "entry")
    p = a.p
    p.hall("Acceso al paso inferior", 1.45, 24.5, 12.7, 25.1, 5.6, "P0", "modern")
    p.feature("entry", "Acceso principal", 7.8, 35.6, 5.3, 1.8, angle=-90)
    p.feature("entry", "Acceso al edificio de viajeros", 5.2, 8.1, 4.4, 1.8, angle=-90)
    p.feature("lift", "Ascensor del vestíbulo", -3.8, 20.4, 2.4, 2.4, "N1", to="P0")
    p.feature("lift", "Ascensor del andén central", -27.8, 21.7, 2.4, 2.4, "N1", to="P0")
    p.feature("stairs", "Paso al andén central", -27.55, 13.35, 2.8, 13.5, "N1", to="P0", angle=180, osmWay=1184891197)
    p.feature("stairs", "Salida del paso inferior", -6.4, 27, 2.3, 13.4, "N1", to="P0", osmWay=1184891198)


def elx(a):
    routes(
        a,
        "Elche Alta Velocidad",
        "Vestíbulo de Matola, recorrido transversal en planta baja y pasos "
        "perpendiculares hacia las dos escaleras y ascensores de los andenes elevados.",
        (
            (482872866, "P0", "Distribuidor de alta velocidad", 4.6),
            (553527912, "P0", "Galería de la vía 4", 3.8),
            (553527913, "P0", "Galería de la vía 3", 3.8),
        ),
        notes="Edificio de Matola con las vías centrales de paso y dos andenes de unos 400 m en la planta superior. "
        "Se han alineado ambas plataformas. Numeración, altura y servicios interiores orientativos.",
    )
    p = a.p
    a.replace("stairs")
    p.feature("entry", "Acceso desde el aparcamiento", -18, 4.5, 6.3, 1.7, angle=180)
    for x, z, d, i in ((34.55, 10.3, 17.2, 482699566), (71.35, 9.75, 20.3, 482699565)):
        p.hall("Acceso a la escalera", x, 0.1, 6.3, 6.7, 4.9, "P0")
        p.feature("stairs", "Acceso al andén superior", x, z, 2.9, d, "P0", to="P1", osmWay=i)
    p.feature("lift", "Ascensor de la vía 3", 34.4, -7.6, 2.7, 2.7, "P0", to="P1")
    p.feature("lift", "Ascensor de la vía 4", 71.1, -8.8, 2.7, 2.7, "P0", to="P1")


def murcia(a):
    routes(
        a,
        "Murcia del Carmen",
        "Pasarela sobre los antiguos andenes de superficie. Pasos hasta "
        "los ascensores, escaleras y posición de la entrada oriental.",
        (
            (912197970, "P1", "Pasarela de las vías de superficie", 4.5),
            (912197955, "P1", "Acceso al ascensor de la estación", 3.4),
            (912197958, "P1", "Acceso al ascensor del lado sur", 3.4),
        ),
        access=True,
    )
    p = a.p
    p.level("P1", "Pasarela sobre las vías", 7.4)
    p.hall("Pasarela de los andenes en superficie", -25.3, 71.9, 81.1, 6.1, 4.7, "P1", "modern")
    p.hall("Desembarco del acceso norte", 9.3, 66.6, 4.2, 4.6, 4.2, "P1", "modern")
    p.hall("Desembarco junto al vestíbulo", -40.5, 66.5, 4.2, 4.8, 4.2, "P1", "modern")
    p.hall("Distribuidor del andén 15 y 17", -59.7, 84.8, 9.7, 2.4, 4.5, "P0", "modern")
    p.hall("Distribuidor de superficie", -40.9, 72.9, 6.8, 12.2, 5.6, "P0", "modern")
    for x, z, d, angle, i in (
        (12.1, 62.4, 19.4, 0, 912197969),
        (-39.6, 83.3, 23, 180, 912197961),
        (-59.7, 78.3, 13, 180, 912197960),
    ):
        p.feature("stairs", "Acceso a la pasarela", x, z, 3.1, d, "P0", to="P1", angle=angle, osmWay=i)
    for x, z in ((-40.5, 67.5), (9.3, 67.7)):
        p.feature("lift", "Ascensor de la pasarela", x, z, 2.7, 2.7, "P0", to="P1")
    p.hall("Extremo del andén en superficie", -62.8, 78.1, 4, 11.2, 4.8, "P0", "modern")
    p.feature("lift", "Ascensor de las vías 15 y 17", -63, 73, 2.7, 2.7, "P0", to="P1")
    a.s["notes"] += " La pasarela corresponde al servicio provisional de superficie y no al proyecto definitivo."


CIRCULATION.update({"10600": valladolid, "22100": ourense, "65200": sagunt, "03410": elx, "61200": murcia})
