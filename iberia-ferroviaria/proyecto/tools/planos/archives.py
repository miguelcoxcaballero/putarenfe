"""Public passenger spaces, measured on published ground plans.

Only simplified relationships are transcribed. A historic ticket office is
not a present-day ticket facility. Where the source is a refurbishment
project, keep existing fabric separate from the proposed works.
"""

from geometry import quantize
from shapely.geometry import Polygon


def ground_plan(a, url, title, scope, notes, kind="architecture"):
    a.p.cite(url, title, scope, True)
    a.s.update(tier="plan", planKind=kind, notes=notes)


def area(a, name, kind, coords, level="P0", *, historical=False, source=None):
    """Generalised room outline, or two opposite corners of a rectangle."""
    if len(coords) == 4 and isinstance(coords[0], (int, float)):
        x0, z0, x1, z1 = coords
        coords = ((x0, z0), (x1, z0), (x1, z1), (x0, z1))
    poly = Polygon(coords)
    assert poly.is_valid and poly.area > 0.5, name
    row = dict(
        kind=kind, name=name, level=level, source=source or a.s["source"], points=quantize(poly.exterior.coords, 2)
    )
    if historical:
        row["historical"] = True
    a.s.setdefault("rooms", []).append(row)


def almeria(a):
    ground_plan(
        a,
        "https://riunet.upv.es/handle/10251/79019",
        "M. González Rodríguez · Estudio de la Antigua Estación de Ferrocarril de Almería",
        "Universitat Politècnica de València. Páginas 93 y 94, figura 113. Planta baja del edificio histórico "
        "del Archivo Histórico Ferroviario. Fachada de 54 m, vestíbulo central, taquillas y salas laterales.",
        "Configuración de superficie previa al soterramiento. La planta de archivo corresponde al edificio "
        "monumental en su época de servicio. La terminal intermodal, con la venta de billetes actual de esta "
        "configuración, se ha aproximado a partir de su huella. Alturas y mobiliario orientativos.",
        "historical",
    )
    a.p.cite(
        "https://riunet.upv.es/server/api/core/bitstreams/791372c7-5e07-4223-a309-f7e761bc3bdc/content#page=94",
        "Archivo Histórico Ferroviario · planta del piso bajo",
        "Figura 113 reproducida en el trabajo de la UPV.",
    )
    a.s["halls"][0].update(name="Estación histórica", historical=True)
    a.s["features"][0].update(name="Entrada histórica", historical=True, x=-9.5)
    # The front of the drawing faces the square. Fit its long side to 54 m.
    area(a, "Vestíbulo histórico", "hall", (-19.6, -73.1, -9.6, -58.5), historical=True)
    area(a, "Antiguas taquillas", "ticket", (-12.2, -79.4, -10.1, -73.3), historical=True)
    area(a, "Galería lateral histórica", "corridor", (-12.4, -58.4, -10, -51.8), historical=True)
    area(a, "Sala lateral histórica", "hall", (-19.2, -51.5, -10.2, -45.9), historical=True)


def alacant(a):
    ground_plan(
        a,
        "https://rua.ua.es/server/api/core/bitstreams/38c38191-8521-4764-b8c9-d278ae70cd32/content#page=5",
        "M.ª A. López Peral, M. Louis Cereceda y E. García González · Alicante",
        "Informes de la Construcción 69, e229, páginas 4 y 5, figura 2. "
        "Planta de 1906 del edificio de MZA. Frente de 45,57 m, alas de 101,02 m y luz de la nave original de 28,19 m.",
        "Se superpone el vestíbulo histórico de MZA al haz contemporáneo de Alicante Terminal. Las salas "
        "antiguas identifican la distribución de 1906 y no implican usos actuales. Las cabeceras de Cercanías "
        "y alta velocidad se han rectificado. La vía de servicio junto a la 6 se rotula como 7. "
        "La 9 está en desuso y se omite la 8. Servicios, alturas y cubiertas contemporáneas orientativos.",
        "historical",
    )
    a.p.cite(
        "https://doi.org/10.3989/ic.16.110",
        "La incorporación del hierro a la construcción en Alicante",
        "Descripción de la armadura original sobre la nave central, sus dimensiones y la ampliación.",
    )
    # The plan is rotated so that the original platforms point to +z.
    # No attempt to recreate 1906 rails or provide a historical timetable.
    a.s["halls"][0].update(name="Vestíbulo histórico", x=14.85, z=-50.5, w=45.57, d=20.6, h=11.4)
    a.p.hall("Ala de llegadas", -3.8, 0.01, 8.5, 80.42, 8.3, "P0", "classic")
    a.p.hall("Ala de las salas de espera", 33.1, 0.01, 9.3, 80.42, 8.3, "P0", "classic")
    a.p.hall("Nave histórica", 14.55, 0.01, 28.19, 80.42, 11.9, "P0", "modern")
    a.p.hall("Prolongación del ala norte", 40.25, 14.4, 5, 51.6, 7.8, "P0", "classic")
    a.s["roofs"][1].update(style="canopy")
    a.s["features"][0].update(x=14.4, z=-60.8)
    area(a, "Vestíbulo de 1906", "hall", (4.2, -56.7, 25.2, -50.3), historical=True)
    area(a, "Entrada de viajeros", "corridor", (25.5, -56.7, 29.2, -42), historical=True)
    area(a, "Salida de viajeros", "corridor", (0.6, -59.6, 3.8, -42), historical=True)
    area(a, "Espera de primera clase", "lounge", (29.3, -23.1, 34.4, -16), historical=True)
    area(a, "Espera de segunda clase", "lounge", (29.3, -32.8, 34.4, -23.6), historical=True)
    area(a, "Espera de tercera clase", "lounge", (29.3, -45, 34.4, -33.5), historical=True)
    area(a, "Nave sobre la antigua playa de vías", "hall", (0.5, -40.2, 28.6, 40.2), historical=True)
    a.p.feature("entry", "Salida lateral", -8, -51.7, 5.6, 1.8, angle=90)


def cartagena(a):
    ground_plan(
        a,
        "https://cartagenaaltavelocidad.es/wp-content/uploads/2023/02/"
        "01022023-Solucion-Cartagena-Alta-Velocidad-presentacion-medios.pdf#page=12",
        "Cartagena Alta Velocidad · solución para la integración ferroviaria",
        "Presentación del 1 de febrero de 2023, páginas 11 y 12. Se distingue el edificio histórico "
        "de la ampliación. Página 16, cuatro vías con andén en la situación de partida.",
        "Se representa la estación anterior a la ampliación. Se ha medido el vestíbulo preexistente del plano "
        "de proyecto y ajustado las dos alas a la huella cartográfica. Las nuevas instalaciones de media "
        "distancia quedan fuera de esta planta. Numeración, alturas y servicios interiores orientativos.",
        "existing",
    )
    # Calibrated to 60 m across the front. The 2023 extension, including the
    # future ticket area in its south wing, is deliberately left out.
    front, south, north = a.s["halls"]
    front.update(x=0, z=10.6, w=60, d=11.8, name="Vestíbulo de la plaza de México")
    north.update(x=23.3, z=33.5, w=9.4, d=34, name="Ala norte")
    south.update(x=-22.5, z=38.5, w=9.8, d=44, name="Ala sur")
    for platform in a.s["platforms"]:
        platform.update(z=platform["z"] - 6.25, d=platform["d"] + 12.5)
    a.replace("ticket", "info", "entry")
    a.p.feature("entry", "Plaza de México", 0, 4.7, 8, 2)
    a.p.feature("ticket", "Billetes", -12.4, 10.4, 8.6, 3.8)
    a.p.feature("info", "Información", 11.4, 11.9, 4, 3)
    a.p.feature("taxi", "Taxis", -24, -4.8, 11, 3.5)
    area(a, "Vestíbulo del edificio histórico", "hall", (-18.2, 5.2, 17.1, 16.3))
    area(a, "Acceso central a los andenes", "corridor", (-7.3, 16.5, 7.5, 22.2))
    area(a, "Ala del andén norte", "corridor", (18.6, 16.6, 21.3, 49))
    area(a, "Ala del andén sur", "corridor", (-20.6, 16.6, -17.8, 57))


ARCHIVES = {"56312": almeria, "60911": alacant, "61307": cartagena}


def toledo(a):
    ground_plan(
        a,
        "https://archivo.docutren.com/index.php/reproduccion-del-proyecto-para-la-estacion-de-toledo-en-la-linea-castillejo-toledo",
        "Archivo Histórico Ferroviario · plano del proyecto de Toledo",
        "ES 28079. FAHF 1-1-MZA-0431-IF_0-5. Proyecto de los años 1910. "
        "Alzado, pabellón central de cinco puertas, despacho interior y posición relativa de las dos alas.",
        "Vestíbulo histórico medido sobre el proyecto neomudéjar y ajustado a los 84 m del edificio "
        "cartografiado. Se marcan los cinco vanos centrales. El mobiliario actual, los andenes, la galería "
        "de acceso a la alta velocidad y las alturas son aproximados. Se conservan las toperas escalonadas.",
        "historical",
    )
    a.p.cite(
        "https://archivo.docutren.com/index.php/reproduccion-del-proyecto-para-la-nueva-estacion-de-toledo-de-la-linea-castillejo-a-toledo",
        "Archivo Histórico Ferroviario · torre de Toledo",
        "Alzado de la torre y enlace con el pabellón del extremo.",
    )
    # The historical reproduction is not a laser survey. All dimensions below
    # are rounded from the relative spans in the published reference image.
    area(
        a,
        "Vestíbulo neomudéjar",
        "hall",
        ((1.2, -6.8), (16.7, -6.8), (16.7, -2.1), (11.4, -2.1), (11.4, 10.3), (16.7, 10.3), (16.7, 15.2), (1.2, 15.2)),
        historical=True,
    )
    area(a, "Despacho histórico de billetes", "ticket", (11.4, -2.1, 16.7, 10.3), historical=True)
    area(a, "Sala occidental del proyecto", "lounge", (3.4, -16.2, 16.6, -7.3), historical=True)
    area(a, "Galería del ala oriental", "corridor", (9, 15.9, 10.7, 39.4), historical=True)
    a.replace("entry", "ticket")
    for n, z in enumerate((-4.6, -0.3, 4, 8.3, 12.6)):
        a.p.feature("entry", f"Puerta {n + 1} del vestíbulo", 0.7, z, 2.4, 1.3, angle=90)
    for z in (-4.2, 12.4):
        a.p.feature("entry", "Salida hacia los andenes", 17, z, 3.9, 1.6, angle=-90)
    a.p.feature("ticket", "Billetes", 13.7, 4.1, 9, 3.6, angle=90)


ARCHIVES.update({"92102": toledo})
