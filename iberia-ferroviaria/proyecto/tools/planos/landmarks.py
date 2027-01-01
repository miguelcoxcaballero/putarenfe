"""Directed interpretations of published passenger floor plans.

These are simplified, independently modelled measurements and spatial
relations. Do not copy or bundle the source maps. See docs/PLANOS.md for
the difference between measured geometry and indicative features.
"""

from geometry import Scene, custom_url, rotate

THESIS = "https://tecnica-vialibre.es/documentos/Libros/BorjaArostegui_Tesis.pdf"
ATOCHA_RENFE = custom_url("madrid-puerta-atocha-almudena-grandes")
ATOCHA_GUIDE = "https://www.seat61.com/stations/madrid-atocha.htm"


def atocha(code, clip):
    p = Scene(code, clip, 139, "atocha-av", "terminus", "plan", center=(0, 200))
    p.cite(
        THESIS + "#page=248",
        "Estudio Rafael Moneo · planos de Puerta de Atocha",
        "B. Aróstegui, figs. 5.102 y 5.103. Embarque, conexiones, comercios y ocho andenes.",
        True,
    )
    p.cite(
        THESIS + "#page=364",
        "Adif · nivel de llegadas y cubiertas",
        "Figs. 5.277, 5.278 y 5.282. Pasarela de 103,7 × 33,15 m a 9 m sobre los andenes.",
    )
    p.cite(
        THESIS + "#page=347",
        "B. Aróstegui · torre del reloj",
        "Págs. 345–347. Posición de la torre de Rafael Moneo y altura aproximada de 45 m desde la estación.",
    )
    p.cite(
        "https://www.openstreetmap.org/way/307557636",
        "OpenStreetMap · torre del reloj",
        "Huella cuadrada de 7,56 m de lado junto a la nave histórica. Para la altura se sigue la tesis.",
    )
    p.cite(ATOCHA_RENFE, "Renfe · Madrid Puerta de Atocha", "Identidad de la parada y jardín tropical.")
    p.cite(
        ATOCHA_GUIDE, "The Man in Seat 61 · Madrid Atocha", "Uso actual de las plantas, enlaces y servicios al viajero."
    )
    p.cite(
        "https://www.openstreetmap.org/way/255246387",
        "OpenStreetMap · antigua estación",
        "Giro de la nave y dimensiones de las alas respecto al nuevo haz de vías.",
    )
    p.cite(
        "https://www.openstreetmap.org/way/733993037",
        "OpenStreetMap · Puerta de Atocha",
        "Perímetro, orientación, numeración y posición de los topes de las vías 1 a 15.",
    )
    p.cite(
        "https://www.openstreetmap.org/way/733993036",
        "OpenStreetMap · acceso a llegadas",
        "Encuentro entre marquesina y tambor de Cercanías (vía 265320555), radio exterior de 15 metros.",
    )
    p.cite(
        THESIS + "#page=367",
        "Adif · sección de la pasarela y las marquesinas",
        "Dos rampas de enlace con la pasarela por andén. En el juego se agrupan los núcleos de escaleras próximos.",
    )
    p.cite(
        "https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&"
        "LAYERS=OI.OrthoimageCoverage&STYLES=&CRS=EPSG:25830&BBOX=441067,4472507,441947,4473387&"
        "WIDTH=850&HEIGHT=850&FORMAT=image/jpeg",
        "Ortofoto PNOA · Instituto Geográfico Nacional",
        "Centro de la cubierta de llegadas proyectado al eje de la terminal. Posición de la pasarela aproximada.",
    )
    p.scene["notes"] = (
        "Edificio histórico y terminal de alta velocidad. La estación de Cercanías se visita aparte. "
        "Se han simplificado la inclinación de los vestíbulos, el abanico de vías y las cubiertas. "
        "Los controles y servicios son elementos escénicos, sin ubicación exacta. No se representan obras temporales."
    )
    p.level("P0", "Andenes y jardín tropical", 0)
    p.level("P1", "Embarque superior", 6.3)
    p.level("P2", "Pasarela de llegadas", 9)
    # Projected axes near the head of the platforms, followed by start and
    # end chainages measured on the public station map (not track lengths).
    x = [57, 43.2, 39.2, 27.7, 22.8, 12.6, 6.4, -6.8, -11.9, -24.2, -30.2, -41.2, -45.6, -57, -62.5]
    start = [116.5, 83.3, 81.7, 78.5, 76.3, 72.6, 72.3, 67.9, 67.9, 63.8, 63.1, 59.1, 58.5, 90.9, 90.5]
    end = [574, 573, 570, 571, 571, 571, 565, 564, 562, 561, 560, 558, 555, 554, 432]
    for i, axis in enumerate(x):
        p.track(i + 1, axis, start[i], end[i], type="av")
    for j in range(0, 14, 2):
        p.platform_between(j + 1, j + 2, 62 + 0.21 * ((x[j] + x[j + 1]) / 2), min(end[j : j + 2]) - 3)
    p.platform([15], -68, 240, 7.5, 376)

    # The long axis of the former trainshed deviates from the AV terminal.
    # y is the level floor datum. The three public levels are flattened.
    def old(dx, dz):
        a, b = rotate(dx, dz, -11.9)
        return 12 + a, -74 + b

    p.hall("Nave histórica de Alberto de Palacio", 12, -74, 49, 152, 26, "P0", "atocha-historic", -11.9)
    for sign, where in ((-1, "Méndez Álvaro"), (1, "Ciudad de Barcelona")):
        p.hall("Ala de " + where, *old(32 * sign, -1), 15, 148, 12, "P0", "classic", -11.9)
    p.hall("Vestíbulo de salidas", -4, 31, 125, 65, 6.3, "P0", "atocha-av", -11.9)
    p.hall("Enlace con Atocha Cercanías", 84, 40, 52, 16, 6.3, "P0", "modern")
    p.hall("Sala de embarque superior", -5, 43, 124, 46, 8.2, "P1", "atocha-av", -11.9)
    # salida_p1 funde las dos losas. En planta, corta la galería a la altura
    # de la sala contigua para no duplicar nueve metros de suelo de embarque.
    # El margen de 9 cm asegura la unión tras redondear las coordenadas.
    inicio = 57.2
    fin = rotate(-5 - 12, 43 + 74, 11.9)[1] - 46 / 2 + .09
    p.hall("Galería previa al embarque", *old(0, (inicio + fin) / 2), 47.8, fin - inicio, 6.2, "P1", "modern", -11.9)
    # Centre of the 2010 roof measured on IGN PNOA. In EPSG:25830
    # E=441634, N=4472804, about 192 m beyond the station origin.
    # The roof of the street entrance adjoins the circular interchange.
    hub = 392
    p.hall("Vestíbulo de llegadas", 77, 70, 30, 26.4, 6, "P2", "modern", -11.9)
    p.hall("Galería de conexión", 67, 225, 10, 302, 4.2, "P2", "modern")
    p.hall("Pasarela sobre las vías", 0, hub, 103.7, 33.15, 5, "P2", "modern")
    p.hall("Enlace de la pasarela", 61.9, hub, 21, 33.15, 5, "P2", "modern")
    # Four roof families visible in the longitudinal and transverse sections.
    p.roof(-5, 139.1, 138, 249, 22.5, style="atocha-av")
    p.roof(-5, 303, 138, 79, 10, style="canopy")
    p.roof(0, hub, 121, 99.6, 14, style="atocha-av")
    p.roof(3, 500.9, 119, 118.2, 10, style="canopy")
    p.roof(-66, 347.75, 17, 168.5, 9, style="canopy")

    def former(kind, name, dx, dz, w, d, **kw):
        p.feature(kind, name, *old(dx, dz), w, d, angle=-11.9, **kw)

    former("garden", "Jardín tropical", 0, -7, 31, 104)
    former("entry", "Plaza del Emperador Carlos V", 0, -76, 16, 3)
    former("entry", "Acceso de Méndez Álvaro", -39, -38, 3, 13)
    former("taxi", "Taxis de la antigua estación", -47, -35, 7, 30)
    former("ticket", "Venta de billetes", -31, 13, 9, 28)
    former("retail", "Galería de tiendas", 30, 8, 11, 45)
    former("retail", "Cafeterías", -30, -26, 10, 24)
    former("info", "Información al viajero", 19, 60, 5, 3)
    former("escalator", "Embarque en planta primera", 0, 77, 6.5, 20, to="P1")
    former("lift", "Ascensor de salidas", -11, 74, 3, 3, to="P1")
    p.feature("metro", "Cercanías y Metro", 108, 40, 5, 10, angle=90)
    p.feature("entry", "Acceso de Cercanías", 61, 40, 3, 9, angle=90)
    p.feature("ticket", "Atención y billetes", -37, 11, 21, 4, angle=-11.9)
    p.feature("retail", "Tiendas del vestíbulo", -22, 24, 25, 5, angle=-11.9)
    p.feature("wc", "Aseos", -53, 22, 10, 7, angle=-11.9)
    p.feature("check", "Control de equipajes", 30, 43, 15, 5, angle=-11.9)
    p.feature("check", "Control de equipajes", 1, 34, 14, 5, "P1", angle=-11.9)
    p.feature("retail", "Sala Club", -42, 31, 20, 10, "P1", angle=-11.9)
    p.feature("wc", "Aseos", 43, 40, 8, 5, "P1", angle=-11.9)
    p.feature("entry", "Llegadas · Ciudad de Barcelona", 76, 57, 14, 3, "P2", angle=168.1)
    p.feature("taxi", "Taxis de llegadas", 81, 46, 20, 9, "P2")
    p.feature("info", "Conexiones y salidas", 83, 74, 7, 3, "P2")
    p.feature("escalator", "Acceso a salidas", 58, 62, 4, 15, "P1", to="P2", angle=90)
    for i, a in enumerate(p.scene["platforms"]):
        u = a["x"]
        label = "Vías " + " y ".join(a["tracks"]) if len(a["tracks"]) > 1 else "Vía 15"
        p.feature("gate", label, u, 56 + u * 0.21, 5, 2.4, "P0", angle=-11.9)
        p.feature("gate", label, u, 56 + u * 0.21, 5, 2.4, "P1", angle=-11.9)
        p.feature("escalator", "Rampa de embarque", u, 76 + u * 0.21, 3.8, 22, "P0", to="P1", angle=180)
        if i < 7:
            p.feature("escalator", "Rampa de llegadas", u, hub - 28, 3.8, 26, "P0", to="P2")
            p.feature("lift", "Ascensor de llegadas", u, hub, 3.2, 3.2, "P0", to="P2")
            p.feature("escalator", "Rampa de llegadas sur", u, hub + 28, 3.8, 26, "P0", to="P2", angle=180)
    return p


LANDMARKS = {"60000": atocha}


def atocha_cercanias(code, clip):
    p = Scene(code, clip, 140.35, "atocha-cercanias", "through", "plan", center=(0, 160))
    p.cite(
        THESIS + "#page=235",
        "Atocha Cercanías · plantas y sección de Moneo",
        "B. Aróstegui, figs. 5.80 a 5.86. Distribución a las cotas 628,5, 624,5, 620,3, 617 y 611,9 m.",
        True,
    )
    p.cite(THESIS + "#page=250", "Ampliación de Cercanías", "Fig. 5.104. Evolución de las conexiones con los andenes.")
    p.cite(
        ATOCHA_GUIDE,
        "The Man in Seat 61 · Madrid Atocha",
        "Vestíbulo, accesos a Cercanías y conexión con alta velocidad.",
    )
    p.cite(
        "https://www.openstreetmap.org/way/255246391",
        "OpenStreetMap · Atocha Cercanías",
        "Longitud y posición de las cinco islas y relación con la zona de intercambio.",
    )
    p.scene["notes"] = (
        "Cinco cotas del proyecto original, referidas al vestíbulo. Se representan diez vías aun cuando haya cierres por obras. "
        "Se han rectificado las curvas del haz y simplificado los enlaces verticales. La ubicación de los servicios es orientativa."
    )
    p.level("N2", "Andenes de Cercanías", -8.4)
    p.level("N1", "Distribuidor", -3.3)
    p.level("P0", "Vestíbulo", 0)
    p.level("P1", "Intercambiador", 4.2)
    p.level("P2", "Rotonda y plaza", 8.2)
    for i, x in enumerate((32.2, 21.7, 17.6, 7.2, 3.2, -6.8, -11.3, -21, -25.5, -35.1)):
        p.track(i + 1, x, 0, 410, "N2", "cer")
    for j, end in enumerate((296, 395, 377, 347, 314)):
        p.platform_between(2 * j + 1, 2 * j + 2, 84, end)
    p.hall("Distribuidor de andenes", -2, 94, 77, 29, 3.3, "N1", "modern")
    p.hall("Vestíbulo de Cercanías", -2, 27, 84, 105, 4.2, "P0", "atocha-cercanias")
    p.hall("Enlace con la estación histórica", -2, -38, 91, 25, 4.2, "P0", "modern")
    p.hall("Galería de intercambio", 1, -7, 84, 69, 4, "P1", "atocha-cercanias")
    p.hall("Rotonda de Atocha", -3, -1, 35, 35, 10, "P2", "atocha-cercanias")
    for x in (-39, 36):
        p.hall("Pasillo lateral", x, 170, 7, 181, 4.2, "P0", "modern")
    for z in (169, 255):
        p.hall("Pasarela de distribución", -1.5, z, 68, 11, 4.2, "P0", "modern")
    p.roof(-2, 195, 82, 267, 12.6, "N2", "slab")
    p.feature("entry", "Plaza del Embarcadero", -3, -18, 14, 3, "P2")
    p.feature("taxi", "Taxis y autobuses", -4, -35, 31, 9, "P2")
    p.feature("metro", "Metro · Atocha", 41, -18, 5, 12, "P1", angle=90)
    p.feature("entry", "Avenida de la Ciudad de Barcelona", 38, -40, 15, 3, "P1")
    p.feature("entry", "Alta velocidad y largo recorrido", -45, -37, 3, 14, angle=270)
    p.feature("entry", "Jardín tropical", -43, 5, 3, 12, angle=270)
    p.feature("ticket", "Billetes de Cercanías", 19, 14, 14, 4)
    p.feature("info", "Información y atención al viajero", -20, 13, 9, 4)
    p.feature("gate", "Acceso a los andenes", -1, 45, 43, 3)
    p.feature("retail", "Galería comercial", 24, -26, 19, 7, "P1")
    p.feature("wc", "Aseos", 29, 92, 8, 7, "N1")
    p.feature("wc", "Aseos", -34, 92, 8, 7, "N1")
    for x in (11, -17):
        p.feature("escalator", "Escaleras del intercambiador", x, -3, 5, 12, "P0", to="P1")
        p.feature("escalator", "Subida a la rotonda", x, -3, 5, 12, "P1", to="P2")
    p.feature("lift", "Ascensor del vestíbulo", 2, -2, 3.2, 3.2, "P0", to="P1")
    for i, a in enumerate(p.scene["platforms"]):
        x = a["x"]
        p.feature("escalator", "Andén " + str(i + 1), x, 76, 3.4, 11, "N1", to="P0", angle=180)
        p.feature("escalator", "Subida al distribuidor", x, 101, 3.4, 14, "N2", to="N1", angle=180)
        p.feature("stairs", "Acceso al vestíbulo", x, 157, 3.6, 24, "N2", to="P0")
        p.feature("escalator", "Acceso al vestíbulo", x, 267, 3.4, 24, "N2", to="P0", angle=180)
        p.feature("lift", "Ascensor del andén", x, 255, 3.2, 3.2, "N2", to="P0")
    return p


LANDMARKS["18000"] = atocha_cercanias

TRENSCAT = "https://www.trenscat.com/renfe/"


def sants(code, clip):
    p = Scene(code, clip, 51, "sants", "through", "plan", center=(-15, -57))
    p.cite(
        "https://www.barcelona-tourist-guide.com/en/transport/stations/estacio-sants/maps-barcelona-sants.html",
        "Adif · plano de Barcelona Sants",
        "Plano de viajeros de 2008 reproducido por Barcelona Tourist Guide. "
        "Accesos, separación de vestíbulos, núcleos de escaleras, venta y servicios.",
        True,
    )
    p.cite(
        TRENSCAT + "images/bcnsants/vestibul_sants.gif",
        "Trenscat · axonometría de Sants",
        "Enlaces de las plazas con el vestíbulo, accesos a Metro y andenes.",
    )
    p.cite(
        TRENSCAT + "barcelonasants_ct.html",
        "Trenscat · Barcelona Sants",
        "Siete andenes, seis vías en ancho estándar y ocho en ancho ibérico.",
    )
    p.cite(
        "https://www.seat61.com/stations/barcelona-sants.htm",
        "The Man in Seat 61 · Barcelona Sants",
        "Uso de las vías y conexiones con el hotel y el metro.",
    )
    p.cite(custom_url("barcelona-sants"), "Renfe · Barcelona Sants", "Nombre y contexto urbano de la estación.")
    p.cite(
        "https://www.openstreetmap.org/way/134565983",
        "OpenStreetMap · Sants",
        "Dimensiones de la losa en superficie. Huella del hotel y longitudes de los andenes del plano de vías.",
    )
    p.scene["notes"] = (
        "Composición anterior a la ampliación de Sants. El plano de viajeros se ha ajustado a las huellas públicas del edificio. "
        "Se han rectificado las curvas de las vías. Las alturas y los elementos de atención al público son aproximados. "
        "El hotel se representa solo como volumen exterior."
    )
    p.level("N1", "Andenes", -7)
    p.level("P0", "Vestíbulo de Sants", 0)
    p.level("P1", "Cubierta y hotel", 7.4)
    axes = [36.6, 25.5, 20.6, 6.6, 1.6, -11.7, -16.9, -30, -35.6, -48.7, -53.9, -66.9, -72.2, -86.7]
    ranges = [(-229, 102), (-262, 140), (-264, 101), (-254, 143), (-254, 145), (-254, 146), (-254, 36)]
    for j, u in enumerate(axes):
        z0, z1 = ranges[j // 2]
        p.track(j + 1, u, z0 - 16, z1 + 18, "N1", "av" if j < 6 else "cer" if j < 12 else "md")
    for j, (z0, z1) in enumerate(ranges):
        p.platform_between(2 * j + 1, 2 * j + 2, z0, z1, gap=1.84)
    p.hall("Vestíbulo de Barcelona Sants", -14.5, -105.5, 136, 150, 7.4, "P0", "sants")
    p.hall("Hotel sobre la estación", -17.5, -128, 105, 50, 21, "P1", "sants-hotel")

    # The published Adif passenger diagram has Joan Peiró at the top and
    # Països Catalans at the bottom. Its 606 by 633 reference box maps to
    # the street-level OSM outline (136 by 150 metres).
    def adif(kind, name, u, v, w, d, angle=0):
        p.feature(kind, name, -82.5 + (u - 22) * 136 / 606, -180.5 + (v - 293) * 150 / 633, w, d, angle=angle)

    for u in (68, 318, 577):
        adif("entry", "Plaça de Joan Peiró", u, 293, 11, 2)
    for u in (339, 474):
        adif("entry", "Plaça dels Països Catalans", u, 926, 12, 2, 180)
    adif("taxi", "Taxis de Joan Peiró", 575, 249, 21, 5)
    adif("bus", "Autobuses urbanos", 270, 250, 27, 6)
    adif("metro", "Metro L3 y L5", 611, 560, 12, 5, 90)
    adif("wc", "Aseos", 609, 630, 7, 10)
    adif("wc", "Aseos accesibles", 431, 345, 8, 7)
    adif("wc", "Aseos", 98, 900, 8, 5)
    adif("lounge", "Sala Club", 157, 525, 17, 11)
    adif("ticket", "Billetes de Rodalies", 163, 579, 18, 5)
    adif("ticket", "Venta anticipada", 251, 579, 16, 5)
    adif("ticket", "Venta de alta velocidad", 443, 579, 12, 5)
    adif("info", "Información y atención al viajero", 398, 576, 5, 4)
    adif("check", "Control de equipajes de alta velocidad", 504, 595, 14, 7)
    adif("gate", "Acceso a Rodalies", 244, 714, 21, 3)
    adif("gate", "Acceso a regionales", 166, 772, 7, 3)
    adif("retail", "Comercios", 129, 359, 16, 14)
    adif("retail", "Comercios", 231, 359, 16, 14)
    adif("cafe", "Restauración", 561, 853, 20, 17)
    adif("retail", "Comercios", 400, 840, 13, 16)
    adif("lounge", "Sala de espera de alta velocidad", 566, 461, 7, 16)
    adif("lift", "Acceso al hotel", 470, 318, 3.8, 3.8)
    p.scene["features"][-1]["to"] = "P1"
    for j, a in enumerate(p.scene["platforms"]):
        u = a["x"]
        if j < 3:
            p.feature("gate", "Vías " + " y ".join(a["tracks"]), u, -155, 5, 2)
            p.feature("escalator", "Acceso a alta velocidad", u, -145, 4, 15, "N1", to="P0", angle=180)
            p.feature("lift", "Ascensor de andén", u, -134, 3.2, 3.2, "N1", to="P0")
        else:
            p.feature("escalator", "Acceso al andén", u, -68, 3.6, 14, "N1", to="P0", angle=180)
            p.feature("lift", "Ascensor de andén", u, -52, 3.2, 3.2, "N1", to="P0")
            p.feature("stairs", "Escaleras", u, -42, 3.4, 12, "N1", to="P0")
    p.roof(-25, -218, 137, 75, 6.9, "N1", "slab")
    p.roof(-25, 13, 137, 86, 6.9, "N1", "slab")
    p.roof(-15, 79, 118, 46, 6.9, "N1", "slab")
    p.roof(-24, 124, 94, 44, 6.9, "N1", "slab")
    return p


LANDMARKS["71801"] = sants


def chamartin(code, clip):
    p = Scene(code, clip, 17.4, "chamartin", "through", "plan", center=(-42, 408))
    p.cite(
        "https://www.openstreetmap.org/way/1493062398",
        "Chamartín · planta del vestíbulo",
        "Huella del volumen transversal y accesos de la planta pública de la estación.",
        True,
    )
    p.cite(
        "https://www.openstreetmap.org/way/714623622",
        "Chamartín · edificio de viajeros",
        "Perímetro del conjunto. Pasos inferiores cartografiados en las vías OSM 714623608 y 1454914753.",
    )
    p.cite(
        "https://www.openstreetmap.org/way/1454914753",
        "Galería de conexión · cota inferior",
        "Posición y cota relativa del itinerario público bajo el haz de alta velocidad.",
    )
    p.cite(
        "https://es.wikipedia.org/wiki/Estaci%C3%B3n_de_Madrid-Chamart%C3%ADn-Clara_Campoamor",
        "Esquema de vías de Madrid Chamartín",
        "Comprobación de las agrupaciones de andenes y de los anchos de vía.",
    )
    p.cite(
        custom_url("madrid-chamartin-clara-campoamor"), "Renfe · Madrid Chamartín", "Nombre y enlaces de la estación."
    )
    p.cite(
        "https://www.seat61.com/stations/madrid-chamartin.htm",
        "The Man in Seat 61 · Madrid Chamartín",
        "Vestíbulo elevado, uso de las vías 1 a 13 y 14 a 25 y orientación de los servicios.",
    )
    p.scene["notes"] = (
        "Geometría basada en las huellas y los pasos públicos de las distintas cotas de OpenStreetMap. "
        "Se representan las 25 vías principales sin los apartaderos interiores. Alturas, escaleras, servicios y controles aproximados. "
        "Se omiten los desvíos y cierres temporales por obras."
    )
    p.level("N1", "Paso inferior y Metro", -5)
    p.level("P0", "Andenes", 0)
    p.level("P1", "Vestíbulo de Chamartín", 7)
    axes = (
        51.4,
        48.1,
        36.2,
        32.8,
        20.7,
        17.1,
        5,
        1.9,
        -13.6,
        -17.2,
        -33.5,
        -36.7,
        -48.9,
        -52.2,
        -63.5,
        -67.4,
        -78.8,
        -82.8,
        -94.2,
        -105.4,
        -117.8,
        -123,
        -133.6,
        -138.2,
        -149.9,
    )
    # OSM passenger stop positions at the central cross section, z≈280/300.
    spans = (
        (178, 528),
        (183, 523),
        (183, 522),
        (183, 523),
        (198, 529),
        (198, 529),
        (188, 534),
        (136, 670),
        (136, 740),
        (135, 775),
        (136, 596),
        (143, 589),
        (144, 588),
    )
    for j, u in enumerate(axes):
        z0, z1 = spans[(j + 1) // 2]
        p.track(j + 1, u, 65, z1 + 22, type="cer" if j < 10 else "ld" if j < 13 else "av")
    p.platform([1], 57.4, 353, 8.4, 350)
    for j, (a, b) in enumerate(spans[1:], 1):
        p.platform_between(j * 2, j * 2 + 1, a, b)
    # Two distinct floor traces. The detailed underground system and works
    # are deliberately outside the scope of the public-station model.
    p.hall("Vestíbulo principal", 0, 172.9, 144, 86.2, 11, "P1", "chamartin")
    p.hall("Ampliación de alta velocidad", -115.8, 172.9, 87.6, 86.2, 10, "P1", "modern")
    p.hall("Enlace lateral", 78.5, 172.9, 13, 86.2, 9, "P1", "modern")
    p.hall("Galería de Cercanías", 10, 310, 137, 12, 4.7, "N1", "modern")
    p.hall("Conexión de alta velocidad", -113, 296, 109, 14, 4.7, "N1", "modern")
    p.hall("Paso de enlace", -58.5, 303, 9, 13, 4.7, "N1", "modern")
    p.hall("Acceso al Metro", 72, 277, 19, 55, 4.7, "N1", "modern")
    p.roof(-22.4, 112.9, 28.2, 34.4, 6.6, "P1", "canopy")
    p.roof(-142.8, 100.4, 33.4, 58.6, 6.6, "P1", "canopy")
    for j, a in enumerate(p.scene["platforms"]):
        u = a["x"]
        top = a["z"] + a["d"] / 2 - 5
        p.roof(u, (top + 216) / 2, max(a["w"] - 0.3, 4), top - 216, 6, "P0", "canopy")
        landing = 206 if j < 7 else 189
        p.feature("escalator", "Acceso al vestíbulo", u, landing, min(4, a["w"] - 0.6), 16, "P0", to="P1", angle=180)
        p.feature("lift", "Ascensor del andén", u, landing - 11, 3.2, 3.2, "P0", to="P1")
        p.feature("stairs", "Galería de conexión", u, 313 if j < 7 else 300, 3.4, 12, "N1", to="P0")
    for u, label in ((43, "Cercanías"), (-21.5, "Media y larga distancia"), (-123.2, "Alta velocidad")):
        p.feature("entry", label, u, 130, 12, 2, "P1")
    p.feature("entry", "Acceso lateral", 84.8, 145, 8, 2, "P1", angle=-90)
    p.feature("metro", "Metro L1 y L10", 71, 263, 10, 5, "N1")
    p.feature("gate", "Acceso desde el Metro", 68, 290, 11, 3, "N1")
    p.feature("gate", "Acceso a Cercanías", 23, 178, 38, 3, "P1")
    p.feature("ticket", "Billetes de Cercanías", 52, 147, 14, 5, "P1")
    p.feature("ticket", "Venta y atención al viajero", -16, 155, 25, 5, "P1")
    p.feature("info", "Información", 6, 151, 7, 3, "P1")
    p.feature("retail", "Comercios", -102, 138, 21, 6, "P1")
    p.feature("cafe", "Restauración", 75, 180, 16, 11, "P1")
    p.feature("lounge", "Sala de espera", -139, 193, 23, 14, "P1")
    p.feature("wc", "Aseos", 75, 206, 11, 6, "P1")
    p.feature("wc", "Aseos", -147, 159, 9, 5, "P1")
    p.feature("check", "Embarque de alta velocidad", -58, 162, 20, 7, "P1")
    p.feature("taxi", "Taxis", -176, 202, 18, 8, "P0", angle=90)
    p.feature("entry", "Acceso exterior", -167, 295, 8, 2, "N1", angle=90)
    return p


def santa_justa(code, clip):
    p = Scene(code, clip, 43.3, "santa-justa", "through", "plan", center=(-13, 170))
    p.cite(
        "https://arquitecturaviva.com/obras/estacion-de-santa-justa-sevilla",
        "Cruz y Ortiz · plantas y secciones de Santa Justa",
        "Láminas 209676, 209674 y 209677 de Arquitectura Viva. Vestíbulo transversal, rampas, andenes pasantes y seis bóvedas.",
        True,
    )
    p.cite(
        "https://www.cruzyortiz.com/porfolio/estacion-de-ferrocarril-de-alta-velocidad-santa-justa/",
        "Cruz y Ortiz Arquitectos · Sevilla Santa Justa",
        "Croquis del conjunto y fotografías de la arquitectura construida.",
    )
    p.cite(
        "https://www.openstreetmap.org/way/18548712",
        "OpenStreetMap · Sevilla Santa Justa",
        "Planta y orientación del edificio, acceso occidental y 12 ejes ferroviarios.",
    )
    p.cite(
        custom_url("sevilla-santa-justa"), "Renfe · Sevilla Santa Justa", "Servicios de la estación y enlaces urbanos."
    )
    p.cite(
        "https://es.wikipedia.org/wiki/Estaci%C3%B3n_de_Sevilla-Santa_Justa",
        "Sevilla Santa Justa · arquitectura",
        "Andenes de 525 m, dos anchos de vía, fachada elíptica y seis naves translúcidas.",
    )
    p.cite(
        "https://www.seat61.com/stations/seville-santa-justa.htm",
        "The Man in Seat 61 · Sevilla Santa Justa",
        "Posición relativa del vestíbulo, accesos, billetes y servicios.",
    )
    p.scene["notes"] = (
        "Plantas de Cruz y Ortiz ajustadas a la cartografía de la estación. Se ha simplificado el trazado de los extremos "
        "de andén. La ubicación del mobiliario y de los servicios es orientativa."
    )
    p.level("N1", "Andenes", -7.5)
    p.level("P0", "Vestíbulo de Santa Justa", 0)
    axes = (-55.3, -49.8, -39.3, -33.3, -23.9, -18.9, -7, -2.5, 9, 13.5, 24, 28.5)
    for j, u in enumerate(axes):
        p.track(j + 1, u, -134, 485, "N1", "av" if j < 6 else "cer" if j >= 9 else "md")
    p.platform([1], -61.1, 206.5, 8, 525, "N1")
    for j in (2, 4, 6, 8, 10):
        p.platform_between(j, j + 1, -56, 469)
    p.platform([12], 34.2, 206.5, 8, 525, "N1")
    p.hall("Vestíbulo de Cruz y Ortiz", -12, -48, 150, 128, 14, "P0", "santa-justa")
    p.roof(-18, 154, 123, 276, 17, "N1", "santa-justa")
    for a in p.scene["platforms"]:
        p.roof(a["x"], 365, a["w"] - 0.3, 140, 5.5, "N1", "canopy")
    p.feature("entry", "Avenida de Kansas City", -86.4, -62.3, 16, 2, angle=90)
    p.feature("entry", "Plaza de Santa Justa", -11, -112, 25, 2)
    p.feature("ticket", "Venta de billetes", 23, -82, 26, 6)
    p.feature("info", "Información", -1, -73, 6, 4)
    p.feature("retail", "Tiendas", -64, -93, 27, 9)
    p.feature("cafe", "Cafeterías", 51, -65, 11, 31)
    p.feature("lounge", "Sala de espera", -54, -29, 18, 9)
    p.feature("wc", "Aseos", -77, -36, 8, 8)
    p.feature("wc", "Aseos", 50, -98, 8, 7)
    p.feature("check", "Embarque de alta velocidad", -29, -52, 19, 7)
    p.feature("gate", "Acceso a Cercanías", 20, -43, 14, 3)
    p.feature("taxi", "Taxis de Santa Justa", -101, -62, 21, 7, angle=90)
    p.feature("bus", "Autobuses urbanos", -15, -138, 27, 6)
    for a in p.scene["platforms"]:
        u = a["x"]
        p.feature("escalator", "Rampa de acceso", u, -19, min(4, a["w"] - 0.5), 31, "N1", to="P0", angle=180)
        p.feature("lift", "Ascensor al vestíbulo", u, -41, 3.2, 3.2, "N1", to="P0")
    return p


LANDMARKS.update({"17000": chamartin, "51003": santa_justa})


def delicias(code, clip):
    p = Scene(code, clip, 110.6, "delicias", "through", "plan", center=(10, 0))
    p.cite(
        "https://ferrater.com/project/intermodal-station-zaragoza-delicias/",
        "OAB · Zaragoza Delicias",
        "Plantas P01, P02 y P03 y secciones P05 y P06. Galería transversal, "
        "accesos escalonados, dos cabeceras sobre las vías y cubierta triangular.",
        True,
    )
    p.cite(
        "https://www.openstreetmap.org/way/23735099",
        "OpenStreetMap · Zaragoza Delicias",
        "Contorno construido, accesos, ejes comerciales y longitud de los andenes.",
    )
    p.scene["notes"] = (
        "El proyecto de OAB dispone diez ejes. La visita se centra en las vías comerciales 1 a 8 del plano de explotación. "
        "Se han simplificado las crujías, alturas y conexiones con la estación de autobuses."
    )
    p.level("N1", "Galería de enlace", -4.8)
    p.level("P0", "Andenes", 0)
    p.level("P1", "Vestíbulos elevados", 8)
    axes = (-30.5, -17, -3.2, 8.8, 15.9, 27.3, 34.3, 49.1)
    for j, u in enumerate(axes):
        p.track(j + 1, u, -233, 243, type="av" if j < 4 else "cer" if j >= 6 else "md")
    p.platform([1], -34.6, 22, 4.7, 400)
    for j in (1, 2, 3, 4):
        p.platform_between(j, j + 1, -178, 222)
    p.platform_between(5, 6, -207, 193)
    p.platform_between(7, 8, -209, 191)
    p.hall("Galería de transbordo", 11, -37, 134, 25, 4.5, "N1", "modern")
    # The north side occupies the back of the published plan. The four
    # staggered entrances at each end are explicit nodes on the OSM map.
    p.hall("Galería norte", 64, -47, 22, 374, 19, "P1", "modern")
    for j in range(4):
        x = 42 - 21.8 * j
        east = 156 + 21.8 * j
        west = -226 + 21.8 * j
        p.hall("Vestíbulo este", x, east - 31, 21.8, 62, 11, "P1", "modern")
        p.hall("Vestíbulo oeste", x, west + 26, 21.8, 52, 11, "P1", "modern")
        p.feature("entry", "Acceso este", x, east, 10, 2, "P1", angle=180)
        p.feature("entry", "Acceso oeste", x, west, 10, 2, "P1")
    p.roof(3, 3, 108, 406, 30, "P0", "delicias")
    p.feature("entry", "Avenida de Navarra", 76.8, -38.3, 12, 2, "P1", angle=-90)
    p.feature("bus", "Autobuses interurbanos", 73, -37, 11, 3, "N1", angle=90)
    p.feature("info", "Información y enlaces", 38, 128, 5, 4, "P1")
    p.feature("ticket", "Billetes", -22, 198, 13, 5, "P1")
    p.feature("cafe", "Restauración", 65, 38, 12, 18, "P1")
    p.feature("retail", "Galería comercial", 65, -132, 10, 40, "P1")
    p.feature("wc", "Aseos", 65, 97, 9, 7, "P1")
    p.feature("wc", "Aseos", -20, -146, 8, 5, "P1")
    p.feature("check", "Embarque de alta velocidad", -19, 186, 12, 7, "P1")
    p.feature("taxi", "Taxis", 8, 215, 23, 5, "P1")
    for j, a in enumerate(p.scene["platforms"]):
        u = a["x"]
        # The transfer passage serves the islands. Stair landings lie
        # along each of the two sloping vestibule edges.
        if j == 0:
            continue
        p.feature("stairs", "Galería inferior", u, -36, min(3.2, a["w"] - 0.25), 12, "N1", to="P0")
        access = min(188, 152 - u)
        p.feature("escalator", "Vestíbulo este", u, access, min(3.5, a["w"] - 0.25), 18, "P0", to="P1")
        p.feature("lift", "Ascensor", u, access + 14, 3, 3, "P0", to="P1")
        p.feature("escalator", "Vestíbulo oeste", u, -141 - u, min(3.5, a["w"] - 0.25), 18, "P0", to="P1", angle=180)
    return p


LANDMARKS["04040"] = delicias
