"""Public passenger infrastructure in Asturias, including the metre gauge network."""

from geometry import Scene
from railplan import Plan, island, side
from references import wiki

PLANS = {
    "05300": Plan(
        116.7,
        {1: 5},
        [side(1, -39, 41, -6.8)],
        (-2.5, 1.5, 9, 15, 4.6),
        arrangement="above",
        service="cer",
        inferred=True,
        features=(
            ("ticket", "Billetes", -5, -3, 3, 2),
            ("gate", "Cercanías AM", -2, 2, 5, 1.6),
            ("lift", "Ascensor", -3, 3, 2.7, 2.7, "N1", "P0"),
        ),
        sources=(
            (
                "https://www.openstreetmap.org/way/503159392",
                "Vallobín · apeadero",
                "Pabellón sobre la vía de ancho métrico y posición relativa del acceso.",
            ),
            (
                wiki("Estación de Vallobín"),
                "Vallobín · acceso al tren",
                "Vestíbulo de superficie y andén subterráneo con acceso por escalera y ascensor.",
            ),
        ),
        notes="Se representa la única vía instalada junto al andén central.",
    ),
    "05301": Plan(
        71,
        {1: 4.6},
        [side(1, -37, 43, -5.7)],
        service="cer",
        inferred=True,
        roof=None,
        features=(("entry", "Acceso al apeadero", 0.4, 6, 4, 2),),
        notes="Se ha colocado el andén junto a la posición de parada y el acceso peatonal del lado urbano.",
    ),
    "15401": Plan(
        87.7,
        {1: -8.6, 2: -13},
        [side(1, -116, -13, 3.8), side(2, -115, -13, -3.8)],
        (-1.9, -0.7, 6.7, 24, 5.6),
        service="cer",
        inferred=True,
        passage=-24,
        features=(("ticket", "Billetes", -1, -5, 4, 3),),
        notes="Se han fundido los segmentos coincidentes y se ha conservado la longitud de los bordes de andén.",
    ),
    "05203": Plan(
        61,
        {1: -4},
        [side(1, -15, 42, 3.1)],
        service="cer",
        roof=None,
        features=(("entry", "Acceso al apeadero", 0.5, 5, 4, 2),),
        notes="Parada de vía métrica. La línea y el polígono cartografiados corresponden al mismo andén.",
    ),
    "05221": Plan(
        134,
        {1: 5},
        [side(1, -49, 39, -3.2)],
        (-4, 0, 9.1, 22.9, 5.4),
        service="cer",
        mapped_numbers=True,
        features=(("ticket", "Billetes", -4, -3, 4, 3),),
        sources=(
            (
                "https://www.openstreetmap.org/way/106115349",
                "Avilés Apeadero · edificio",
                "Planta y relación con la única vía métrica que mantiene una parada cartografiada.",
            ),
        ),
        notes="Se excluyen la plataforma sin vía adyacente y la línea paralela de ancho ibérico.",
    ),
    "16401": Plan(
        166,
        {1: 12.8, 2: 18.8},
        [side(1, -88, 64, -5.4), island(1, 2, -87, 62)],
        (-1, 1.5, 10, 13, 6.7),
        style="classic",
        service="cer",
        inferred=True,
        roof=None,
        sources=(
            (
                "https://www.openstreetmap.org/way/93830432",
                "Villalegre · edificio",
                "Dimensiones y emplazamiento del edificio a un lado de los andenes.",
            ),
        ),
        notes="Se han rectificado las curvas del apartadero y sus dos andenes.",
    ),
}


def llamaquique(code, clip):
    p = Scene(code, clip, 162.4, "modern", "through", "rail", center=(-1, 1))
    p.cite(
        "https://www.openstreetmap.org/way/84542134",
        "Llamaquique · estación",
        "Pabellón de calle y posición de ambas vías soterradas.",
        True,
    )
    p.cite(
        wiki("Estación de Llamaquique"),
        "Llamaquique · disposición vertical",
        "Andenes de 85 × 4,5 m a 17 m de profundidad, escaleras mecánicas y ascensores.",
    )
    p.scene["notes"] = (
        "Andenes dimensionados según la descripción publicada. Posición de los distribuidores "
        "intermedios, numeración, alzados y servicios aproximados."
    )
    p.level("N3", "Andenes", -17)
    p.level("N2", "Distribuidor", -11.4)
    p.level("N1", "Vestíbulo", -5.8)
    p.level("P0", "Acceso desde la calle", 0)
    p.track(1, 0.8, -64, 64, "N3", "cer")
    p.track(2, -2.7, -64, 64, "N3", "cer")
    p.platform([1], 4.7, 1, 4.5, 85, "N3")
    p.platform([2], -6.6, 1, 4.5, 85, "N3")
    p.hall("Distribuidor de andenes", -1, 0, 19, 30, 5.3, "N2")
    p.hall("Vestíbulo de Cercanías", -1, 0, 23, 29, 5.4, "N1")
    p.hall("Pabellón de Llamaquique", -1.3, 1.3, 23.7, 14.8, 5.3)
    p.roof(-1, -28, 20, 26, 5.4, "N3", "slab")
    p.roof(-1, 29, 20, 28, 5.4, "N3", "slab")
    p.feature("entry", "Entrada al apeadero", -1, -6, 8, 2)
    p.feature("ticket", "Billetes", -6, -10, 5, 3, "N1")
    p.feature("gate", "Cercanías", -1, -4, 9, 2, "N1")
    p.feature("escalator", "Vestíbulo", -1, 0, 3.4, 12, "N1", to="P0")
    p.feature("stairs", "Distribuidor", -4, 6, 3, 11, "N2", to="N1")
    p.feature("escalator", "Distribuidor", 2, 5, 3.2, 12, "N2", to="N1")
    for x in (-6.6, 4.7):
        p.feature("escalator", "Andén", x, -5, 3.1, 12, "N3", to="N2")
        p.feature("lift", "Ascensor de andén", x, 5.4, 2.8, 2.8, "N3", to="P0")
    return p


def corredoria(code, clip):
    p = Scene(code, clip, 21.2, "modern", "through", "rail", center=(5, 31))
    p.cite(
        "https://www.openstreetmap.org/way/74619542",
        "La Corredoria · estación",
        "Pabellón de viajeros, parejas de vías de ambos anchos y superficie de andenes.",
        True,
    )
    p.cite(
        wiki("Estación de La Corredoria"),
        "La Corredoria · cotas",
        "Vestíbulo por debajo de los dos haces de vías, situados a distinta altura.",
    )
    p.scene["notes"] = (
        "Se conserva la disposición de los dos anchos y se representan sus andenes a distinta altura. "
        "El andén entre ambas parejas se divide por ancho. Orden vertical, desniveles y servicios aproximados."
    )
    p.level("N1", "Vestíbulo", -5.7)
    p.level("P0", "Ancho ibérico", 0)
    p.level("P1", "Ancho métrico", 3.3)
    p.track(2, -1.1, -40, 112, type="cer")
    p.track(1, 3.1, -48, 113, type="cer")
    p.track("2AM", 12.5, -49, 109, "P1", "cer")
    p.track("1AM", 15.6, -40, 105, "P1", "cer")
    p.platform([2], -6.0, 37.5, 6.4, 119)
    p.platform([1], 6.1, 31.5, 2.6, 133)
    p.platform(["2AM"], 9.6, 31.5, 2.5, 133, "P1")
    p.platform(["1AM"], 18.8, 24, 2.8, 88, "P1")
    p.hall("Vestíbulo de La Corredoria", -9.2, 15.9, 11.5, 73.7, 5.5, "N1")
    p.hall("Paso entre redes", 8.9, 8, 24.8, 17, 5.5, "N1")
    p.feature("entry", "Acceso al intercambiador", -15, 7, 8, 2, "N1", angle=90)
    p.feature("ticket", "Billetes", -10, 32, 5, 3, "N1")
    p.feature("gate", "Cercanías", -9, -3, 8, 2, "N1")
    for a in p.scene["platforms"]:
        x = a["x"]
        p.roof(x, 17, max(2.5, a["w"] - 0.3), 50, 4.9, a["level"])
        p.feature("stairs", "Acceso al andén", x, 8, min(3, a["w"] - 0.3), 15, "N1", to=a["level"])
    return p


def verina(code, clip):
    p = Scene(code, clip, 109, "classic", "through", "rail", center=(20, 2))
    p.cite(
        "https://www.openstreetmap.org/way/365207304",
        "Veriña · edificio",
        "Posición del edificio y disposición de las dos parejas de vías.",
        True,
    )
    p.cite(
        wiki("Estación de Veriña"),
        "Veriña · redes de ancho diferente",
        "Dos plataformas de ancho ibérico, paso superior y correspondencia con los dos andenes métricos.",
    )
    p.scene["notes"] = (
        "Las dos estaciones de Veriña se representan juntas. Se enderezan las curvas "
        "y se aproximan la pasarela, el desnivel, los anchos de andén y la numeración. Edificio histórico sin uso de viajeros."
    )
    p.level("P0", "Ancho ibérico", 0)
    p.level("P1", "Pasarela y ancho métrico", 7.4)
    p.track(1, 9.1, -86, 55, type="cer")
    p.track(2, 12.7, -90, 57, type="cer")
    p.track("1AM", 34.1, -29, 84, "P1", "cer")
    p.track("2AM", 37.8, -29, 84, "P1", "cer")
    p.platform([1], 4.9, -16, 4.9, 108)
    p.platform([2], 16.3, -18, 3.6, 114)
    p.platform(["1AM"], 31.3, 22, 2.5, 74, "P1")
    p.platform(["2AM"], 40.5, 22, 2.3, 74, "P1")
    p.hall("Edificio histórico", -1.5, 3, 8.7, 14.7, 7.8)
    p.hall("Pasarela de correspondencia", 18, 18, 28, 6, 4.1, "P1", "modern")
    p.feature("entry", "Acceso al apeadero", 3, -14, 5, 2)
    p.feature("stairs", "Pasarela", 4.9, 12, 3, 13, "P0", to="P1")
    p.feature("stairs", "Pasarela", 16.3, 12, 2.8, 13, "P0", to="P1")
    p.roof(40.5, 17, 2.4, 10, 4.7, "P1")
    return p


PLANS.update({"15218": llamaquique, "15217": corredoria, "15400": verina})
