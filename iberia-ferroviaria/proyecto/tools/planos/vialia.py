"""Public shopping galleries of Málaga María Zambrano.

The interactive directory has two different diagrams. Each is interpreted
separately, using the order of the eight terminal tracks and Renfe's ticket
office as anchors. Shop widths, the outer arcades and level changes are
simplified. The source diagrams are not construction drawings.
"""

from geometry import quantize

PLANO = "https://www.vialiamalaga.es/tiendas/"

# Local metres in the published station frame. Rounded bays aligned to
# geolocated shop centres, not polygons copied from the online artwork.
# Ground: sides of the ticket office, shopping street, skylight and arcade.
BAJA = (
    ("ticket", "ten fe", ((-2.89, -175.45), (-2.57, -213.77), (2, -215.67), (9.43, -218.15), (17.08, -219.94), (17.08, -175.45))),
    ("cafe", "Rail Coffee", (-2.8, -161.2, 12.5, -156.1)),
    ("retail", "Hertz", (-2.8, -174.4, 0.8, -163.4)),
    ("retail", "Europcar", (1.3, -174.4, 4.7, -163.4)),
    ("retail", "Avis", (5.2, -174.4, 8.6, -163.4)),
    ("retail", "Atesa", (9.1, -174.4, 12.5, -163.4)),
    ("retail", "Relay", (10.2, -236.2, 19.2, -230.4)),
    ("retail", "Loterías", (10.2, -241.6, 19.2, -236.3)),
    ("retail", "Primor", (10.2, -248.8, 28.5, -242)),
    ("retail", "Orange", (19.5, -241.6, 26.5, -230.4)),
    ("retail", "Movistar", (26.8, -241.6, 31.7, -230.4)),
    ("retail", "Phone House", (32, -241.6, 36.2, -230.4)),
    ("retail", "Game", (36.5, -248.7, 40, -230.4)),
    ("retail", "Barbería Simón", (40.3, -248.7, 43.1, -230.4)),
    ("retail", "Vodafone", (43.4, -248.7, 50.3, -230.4)),
    ("retail", "Fernando", (59, -248.7, 70.7, -230.4)),
    ("cafe", "Casa Kiki", (-10.9, -232, -5.9, -225)),
    ("cafe", "La Cheesequería", (-27, -235, -22.7, -225)),
    ("cafe", "Starbucks", (-47.5, -248.8, -33.4, -237)),
    ("cafe", "Dunkin", (-43.3, -233.2, -35.6, -225)),
    ("retail", "Parfois", (-43.9, -223.5, -33.4, -200)),
    ("retail", "Pepco", (-69.1, -248.8, -48, -216.5)),
    ("retail", "Sports Direct", (-101.1, -248.8, -69.6, -207.9)),
    ("retail", "Bershka", (-101.1, -204.5, -75.4, -177)),
    ("cafe", "Orient Express", (-70.3, -171.6, -60.3, -156.2)),
    ("cafe", "Manolo Bakes", (-80.6, -172.9, -71, -157.8)),
    ("retail", "Super Skunk", (-41.7, -179.9, -35.1, -165.4)),
    ("retail", "K-Tuin", (-41.7, -165.2, -35.1, -150.8)),
    ("retail", "Mira Mira", (-41.7, -150.5, -37.9, -140.8)),
    ("retail", "Soloptical", (-104.2, -165.9, -87.8, -150.3)),
    ("retail", "Springfield", (-104.2, -150, -87.8, -133)),
    ("retail", "Juguettos", (-104.2, -132.7, -87.8, -117)),
    ("retail", "Primor", (-104.2, -116.7, -87.8, -101)),
    ("retail", "Mayoral", (-47.4, -128.5, -38, -118.5)),
    ("cafe", "Rodilla", (-47.4, -118, -38, -107.8)),
    ("retail", "Toy Planet", (-47.4, -107.3, -38, -90.7)),
    ("retail", "Stradivarius", (-81.3, -132.1, -54.7, -117.3)),
    ("retail", "Mango", (-81.3, -117, -54.7, -102)),
    ("retail", "Cortefiel", (-67.2, -85.8, -50.5, -50.7)),
    ("retail", "Sfera", (-103.4, -85.8, -67.7, -50.7)),
)

# Upper floor. The two sides of the food court face a common gallery.
ALTA = (
    ("retail", "Cine Yelmo", (-107.6, -45.6, -43.1, -22)),
    ("cafe", "Foster’s Hollywood", (-73.4, -78, -43.4, -49.8)),
    ("cafe", "Vips", (-109.1, -77.2, -89.6, -49.8)),
    ("cafe", "Ginos", (-117.8, -91, -89.6, -77.8)),
    ("cafe", "Burger King", (-64.1, -117.3, -55.9, -94.5)),
    ("cafe", "All Rice", (-64.1, -130.4, -55.9, -117.8)),
    ("cafe", "Original Kebab", (-70.8, -130.4, -64.6, -117.8)),
    ("cafe", "Sushi Artist", (-78.3, -130.4, -71.3, -117.8)),
    ("cafe", "KFC", (-78.3, -117.3, -64.6, -94.5)),
    ("retail", "Takashi Land", (-111.3, -118.4, -96.1, -100.7)),
    ("retail", "Galaxy Park", (-111.3, -136.6, -96.1, -118.9)),
    ("cafe", "Udon", (-111.3, -145.4, -96.1, -137.1)),
    ("cafe", "McDonald’s", (-111.3, -158, -96.1, -145.9)),
    ("cafe", "Popeyes", (-87.7, -150.1, -74.4, -138.9)),
    ("cafe", "100 Montaditos", (-73.9, -150.1, -56.2, -138.9)),
    ("cafe", "La Famiglia se Sienta a la Mesa", (-81.4, -176.1, -63.8, -160.6)),
    ("cafe", "Taco Bell", (-63.3, -176.1, -53.1, -160.6)),
    ("retail", "Mercadona", (-101, -247, -48.4, -199.9)),
)


def completar_malaga(p):
    p.cite(
        PLANO,
        "Vialia Málaga · directorio de tiendas, planta baja y alta",
        "Distribución relativa de los dos pisos, locales de servicio junto a las vías, galerías comerciales, restauración y cines.",
        True,
    )
    p.cite(
        "https://www.openstreetmap.org/node/6181440985",
        "Vialia · restauración",
        "Ajuste de la planta alta con las posiciones cartografiadas de la zona de restauración y el vestíbulo.",
    )
    p.cite(
        "https://commons.wikimedia.org/wiki/File:R.E.N.F.E.,_M%C3%A1laga,_Spain_-_panoramio_(8).jpg",
        "Vialia · vista del atrio",
        "Escalera fija y escalera mecánica contiguas en la rotonda del centro comercial.",
    )
    s = p.scene
    s["tier"] = "plan"
    s["notes"] += (
        " Las dos plantas comerciales se interpretan a partir de los planos de Vialia y de locales situados en el mapa. "
        "Los contornos, la altura y la posición de los enlaces en la galería del lucernario son estimaciones. "
        "La selección de comercios no es un directorio actualizado."
    )
    p.level("P1", "Restauración y ocio", 6.4)
    dx, dz = p.center
    p.hall("Galería interior", -88 + dx, -137.5 + dz, 43, 221, 6.4, style="modern")
    p.hall("Pasaje de la explanada", -52 + dx, -231 + dz, 29, 35, 6.4, style="modern")
    p.hall("Pasaje del hotel", 47.2 + dx, -235.2 + dz, 47.4, 27.1, 6.4, style="modern")
    p.hall("Restauración y cines", -77.5 + dx, -135 + dz, 80, 227, 7.5, "P1", "modern")
    p.feature("escalator", "Galería del lucernario", -56.7 + dx, -187.2 + dz, 3.8, 18.8, "P0", to="P1", angle=-90)
    p.feature("stairs", "Escalinata de la galería", -56.7 + dx, -183.0 + dz, 4.12, 18.8, "P0", to="P1", angle=-90)
    p.feature("lift", "Ascensor de la galería", -70.6 + dx, -182.1 + dz, 3.2, 3.2, "P0", to="P1")
    for level, locations in (("P0", BAJA), ("P1", ALTA)):
        for kind, name, outline in locations:
            if len(outline) == 4 and isinstance(outline[0], (float, int)):
                a, b, c, d = outline
                outline = ((a, b), (c, b), (c, d), (a, d))
            points = quantize([(x + dx, z + dz) for x, z in (*outline, outline[0])], 2)
            s.setdefault("rooms", []).append(dict(kind=kind, level=level, name=name, source=PLANO, points=points))
