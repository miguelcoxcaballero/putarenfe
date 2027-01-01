"""La última luz de Ronda. Guajira en la mayor, con un trémolo en la menor.

Cada compás del taller contiene dos compases de tres negras. La primera mitad se
oye en 6/8 y la segunda en 3/4. Las barras de la guitarra separan esas mitades.
El número detrás de una nota indica semicorcheas. ! acentúa, ~ liga con la mano
izquierda y * corta con el canto de la derecha. Las alturas son las que suenan.
"""
from math import sin, pi
from biblioteca import nombre_a_midi

META = dict(
    id='ronda', titulo='La última luz de Ronda', familia='red', animo='dusk',
    bpm=100, compas=6,
    descripcion='Guajira sobre el Tajo de Ronda. La guitarra española reparte doce corcheas entre dos acentos largos y tres cortos. Un trémolo en menor detiene el viaje.',
    mezcla=dict(sala='camara', rev=.2, realce_mel=2.2, cerca=.15, calor=.35,
                brillo=.35, techo=-1.65, rev_fam={'guitarra': -.85, 'ritmo': -2.0}),
)

# Posiciones reales de guitarra, de sexta a prima. Una x deja la cuerda fuera.
# Patios comparte la afinación y las indicaciones de mano derecha.
ABIERTAS = (40, 45, 50, 55, 59, 64)
TRASTES = {
    'A': 'x02220', 'A6': 'x02222', 'A7': 'x02020', 'Amaj7': 'x02120',
    'Aadd9': 'x02420', 'A/C#': 'x4222x', 'A/E': '002220', 'A7b9': 'x02323',
    'A7sus4': 'x02030', 'Am': 'x02210', 'Am7': 'x02010', 'Am/C': 'x32210',
    'Bm7': 'x20202', 'Bm7b5': 'x2323x', 'B7': 'x21202', 'C#7': 'x46464',
    'D': 'xx0232', 'D/F#': '2x0232', 'Dmaj7': 'xx0222', 'D7': 'xx0212',
    'D7/F#': '2x0212', 'Dm': 'xx0231', 'Dm7': 'xx0211', 'Dm6': 'xx0201',
    'Dm/F': 'xx3231', 'Dm/A': 'x00231', 'Dm7/C': 'x30231',
    'E': '022100', 'E9': '020102', 'E7': '020100', 'E7/B': 'x20100',
    'E7/G#': '420100', 'E7b9': '020101', 'E7sus4': '020200',
    'F#m7': '242222', 'F#7': '242322', 'F': '133211', 'Fmaj7': 'xx3210',
    'F/A': 'x03211', 'F/C': 'x33211', 'G7': '320001', 'Gm': '355333',
    'Gm6': '3x2330', 'Gm7': '353333', 'C': 'x32010', 'C7': 'x3231x',
    'Cmaj7': 'x32000', 'Bb': 'x13331', 'Bbmaj7': 'x13231',
    'Em7b5': '0x2333', 'E7/D': 'xx0100',
}


def posicion(p, c, t):
    """Devuelve las cuerdas del acorde con su bajo de inversión."""
    ac = p.acorde(p.pulso(c, t))
    tonos = [m + int(f) for m, f in zip(ABIERTAS, TRASTES[ac.cifra]) if f != 'x']
    assert tonos[0] % 12 == ac.bajo and all(m % 12 in ac.clases for m in tonos), ac.cifra
    return tonos


def falseta(p, c, texto, fuerza, *, pan=-.205, mel=True, dist=2.95, g=0.):
    """Una línea de guitarra. Las digitaciones breves no invaden el siguiente ataque."""
    bloques = texto.split('|')
    if len(bloques) != 2:
        raise ValueError(f'Falta la barra central en el compás {c + 1}')
    mano = c % 2
    for mitad, bloque in enumerate(bloques):
        u = 0
        for ficha in bloque.split():
            cifra, largo = ficha.split(':')
            unidades = int(largo)
            nota = cifra.rstrip('!~*')
            pulso = mitad * p.compas / 2 + u / 4
            if nota != '-':
                ligado, seco, acento = '~' in cifra, '*' in cifra, '!' in cifra
                mano = 1 - mano if not ligado else mano
                # Pequeña cesión al final de la frase, yemas alternas i-m.
                fin = (u + unidades) / (p.compas * 2)
                arco = .93 + .123 * sin(pi * fin)
                matiz = 1.113 if acento else .80 if ligado else 1 if mano else .945
                vel = min(.94, fuerza * matiz * arco * p.rng.uniform(.977, 1.026))
                # El pulgar se anticipa a la prima. Al rematar la línea se deja
                # respirar el último apoyo. Un ligado nace sin ataque de uña.
                espera = .024 if not u and not acento else .014 if fin == 1 else .002
                pulso += espera + .011 * sin(1.7 * c + u * .36) if pulso else espera
                m = nombre_a_midi(nota)
                # El mi al aire y las dos primeras posiciones de la prima
                # sobresalen en el banco. Aligerar la mano en esas notas.
                brillo = 62 <= m <= 69
                ataque = .024 if ligado else .004 if acento else .012 if brillo else .006
                nivel = g - (1.66 if brillo else .63 if 70 <= m <= 72 else .18)
                dur = unidades / 4 * (.51 if seco else .985 if ligado else .938)
                # Las notas de paso en una misma cuerda no siguen resonando
                # por debajo de la siguiente. La coda conserva la caja entera.
                corta = .064 if seco else max(.08, dur * 60 / p.bpm - .019)
                p.nota('guitarra', c, pulso, dur, nota, vel, 'normal', pan=pan,
                       dist=dist, mel=mel, g=nivel, ataque=ataque, cola=.149,
                       **({'ahogar': corta} if seco or unidades <= 2 else {}))
            u += unidades
        if u != 2 * p.compas:
            raise ValueError(f'Compás {c + 1}, mitad {mitad + 1}, {u} semicorcheas')


def rasgueo(p, c, t, accion, vel, largo=.42, *, pan=.41, dist=3.85):
    """D barre hacia abajo, u sube desde la prima, x apaga y r abre a-m-i.

    En un abanico se vuelve a atacar sobre cuatro órdenes, con la última pasada
    más abierta. El pulgar queda libre para responder al bajo.
    """
    tonos = posicion(p, c, t)
    if accion == 'r':
        for a, ganancia, d in ((0, .66, .072), (.103, .77, .078), (.215, 1., largo)):
            rasgueo(p, c, t + a, 'd', vel * ganancia, d, pan=pan, dist=dist)
        return
    velo = {'D': .041, 'd': .029, 'u': .025, 'x': .023, 'l': .098}[accion]
    abanico = tonos if accion in ('D', 'l') else tonos[-4:]
    if accion == 'u':
        abanico = tonos[-3:][::-1]
    # Conversión del tiempo de la mano (en segundos) al tempo local.
    paso = velo * p.bpm_en(p.pulso(c, t)) / (60 * (len(abanico) - 1))
    for j, tono in enumerate(abanico):
        k = t + j * paso
        dur = min(largo, p.compas - k - .002)
        assert dur > 0, (c, t, accion)
        apagado = accion == 'x' or largo < .11
        fuerza = vel * (1 - j * .038) * p.rng.uniform(.949, 1.052)
        p.nota('guitarra', c, k, dur, tono, fuerza, 'normal', pan=pan, dist=dist,
               g=.96, ataque=.003 if apagado else .006, cola=.117,
               **({'ahogar': .052} if apagado else {}))


def dedo(p, c, t, indice, dur, vel, *, pan=.41, dist=3.85):
    """Pulgar (0 desde el bajo) o dedos (-1 desde la prima) de la segunda guitarra."""
    p.nota('guitarra', c, t, dur, posicion(p, c, t)[indice], vel, 'normal',
           g=1.48 if indice == 0 else .7, ataque=.004,
           cola=.163 if dur > .57 else .094, pan=pan, dist=dist)


def soplo(p, c, inst, notas, v=.36, **kw):
    """Una respiración. El guion guarda el silencio del intérprete."""
    p.frase(inst, c, notas, vel=v, art='sus', leg=True, **kw)


def arco(p, c, t, dur, notas, v):
    """Atriles divididos en tres planos. El guion libera un atril."""
    for inst, nota, matiz in zip(('chelos', 'violas', 'violines2'), notas.split(), (1., .94, .88)):
        if nota != '-':
            p.nota(inst, c, t, dur, nota, v * matiz, 'sus',
                   expr=[(0, .64), (.23, .95), (.68, 1.06), (1, .61)])


def bajo(p, c, t, nota, dur, fuerza, jazz=False):
    p.nota('contrabajo_jazz' if jazz else 'contrabajos', c, t, dur, nota,
           fuerza, 'pizz', pan=-.03, dist=4.8 if jazz else 6.9)


def golpe(p, c, t, inst, art, v, pan=None):
    k = min(p.compas - .035, max(0, t + p.rng.uniform(-.008, .016)))
    p.nota(inst, c, k, min(.22, p.compas - k), None,
           v * p.rng.uniform(.946, 1.047), art, pan=pan)


# Las frases se escriben por compases. La voz arranca con una sexta ascendente
# y vuelve a ella con distinta nota de llegada en el último tercio.
GUION = (
    ('El filo de la tarde', 'A|Amaj7 F#m7|Dmaj7 Bm7|E7sus4 E7'),
    ('Copla del puente', 'A6 E7/B|A/C# Dmaj7|Bm7 E9|A6 E7|A7 D|C#7 F#m7|Bm7 E7b9|A6 A7'),
    ('El otro balcón', 'Dmaj7 C#7|F#m7 B7|E7/B E7|A/C# D|Bm7 Dm6|A/E E7'),
    ('Sombra en la piedra', 'Dm7 G7|Cmaj7 Bm7b5|Am E7b9|A A7'),
    ('La cuesta', 'Dmaj7 E7|A F#7|Bm7 E9|Amaj7 A7|D Dm6|A/E E7'),
    ('Última luz', 'A6 E7/B|A/C# Dmaj7|Bm7 E9|A F#7|Bm7 E7b9|A Dm6'),
    ('Queda el eco', 'A/E E7|Aadd9 A'),
)

COPLAS = {
    0: 'A3:4 C#4:2 E4:3 C#4~:1 B3:2 | A3:6 -:2 E4:2 F#4~:2',
    1: 'G#4!:4 E4:2 C#4:2 B3:2 C#4~:2 | F#4:5 A4:1 G#4~:2 E4:4',
    2: 'F#4:3 E4~:1 D4:2 A3:4 C#4:2 | D4:4 F#4:3 E4~:1 B3:4',
    3: 'A3:2 D4:2 E4:2 A4!:3 G#4~:1 F#4~:2 | E4:4 B3:2 D4:2 -:4',
    4: 'E4!:2 C#5:3 B4~:1 A4:2 F#4:3 E4:1 | G#4:4 B4:2 A4~:2 G#4:2 E4:2',
    5: 'C#4:3 E4:1 A4:2 B4:2 C#5~:2 A4:2 | F#4:3 A4:1 E4:2 D4:2 C#4:4',
    6: 'D4!:2 B4:3 A4~:1 F#4:2 D4:2 B3:2 | G#3:2 B3:2 D4:3 F#4:1 E4:4',
    7: 'C#4:4 E4:2 F#4:1 G#4~:1 A4:4 | B4:2 G#4:2 E4:2 D4:2 -:4',
    8: 'E4:2 C#5!:3 B4~:1 A4:2 G4:2 E4:2 | F#4:2 A4:2 D5:3 C#5~:1 A4:4',
    9: 'G#4:2 B4:2 C#5:2 B4:3 G#4:1 E#4:2 | F#4!:4 C#4:2 E4:2 A4:4',
    10: 'B4:3 A4~:1 F#4:2 D4:3 C#4~:1 B3:2 | F4:2 E4~:2 D4:2 B3:2 G#3:4',
    11: 'A3!:4 C#4:1 E4:1 F#4:2 E4:4 | -:4 G4:2 E4:2 C#4:4',
    12: 'D4:3 F#4:1 A4:2 C#5!:3 B4~:1 A4:2 | G#4:4 E#4:3 G#4:1 B4:4',
    13: 'A4:4 F#4:2 E4:2 C#4:2 A3:2 | B3:3 D#4:1 F#4:2 A4:2 F#4:4',
    14: 'G#4:4 E4:4 -:4 | -:4 B3:1 C#4~:1 D4~:2 E4:4',
    15: 'A4!:3 E4:1 C#4:2 A3:2 C#4:4 | D4:2 F#4:2 A4:2 F#4:2 D4:4',
    16: 'B3:2 D4:2 F#4:2 B4:2 A4:4 | F4!:4 E4:2 D4:2 B3:4',
    17: 'A3:4 C#4:1 E4:1 A4:2 E4:4 | G#4:2 F#4~:1 E4~:1 D4:4 -:4',
    22: 'F#4:3 A4:1 D5:2 C#5~:1 B4~:1 A4:4 | B4:3 G#4:1 E4:2 D4:2 B3:4',
    23: 'C#4:2 E4:2 A4!:4 C#5:2 B4~:2 | A#4:4 F#4:1 G#4~:1 A#4~:2 C#5:4',
    24: 'D5!:2 C#5~:1 B4~:1 A4:2 F#4:2 D4:4 | E4:2 G#4:2 B4:2 F#4:2 E4:4',
    25: 'C#4:4 -:2 E4:1 F#4~:1 G#4~:2 A4:2 | C#5:2 B4~:2 A4:3 G4:1 E4:4',
    26: 'D4:2 F#4:2 A4:2 D5!:3 C#5~:1 A4:2 | F4:4 A4:2 B4:2 F4:4',
    27: 'E4:2 C#5:3 B4~:1 A4:2 E4:4 | D4:2 E4:2 G#4:2 B4:2 D5:4',
    28: 'E5!:4 C#5:2 B4:2 A4:2 F#4:2 | G#4:2 B4:2 D5:2 C#5~:2 B4:4',
    29: 'A4:2 E4:2 C#4:2 E4:1 F#4~:1 G#4~:2 A4:2 | C#5:4 D5:2 A4:2 F#4:4',
    30: 'D4!:2 B4:3 A4~:1 F#4:3 D4:1 B3:2 | G#3:2 B3:2 D4:2 E4:1 F#4~:1 B4:4',
    31: 'C#5:3 B4~:1 A4:2 E4:3 C#4:1 A3:2 | A#3:2 C#4:2 F#4:2 E4:2 C#4:4',
    32: 'D4:2 F#4:2 B4!:3 A4~:1 F#4:2 D4:2 | F4:3 E4~:1 D4:2 B3:2 G#3:4',
    33: 'A3:4 E4:2 C#5:2 A4:4 | B4:2 A4:2 F4:2 E4:2 D4:4',
    34: 'C#4:4 A3:2 E4:2 C#5:3 B4~:1 | G#4:4 D4:2 B3:2 -:4',
    35: 'A3:2 B3:2 E4:2 B4:2 C#5:4 | A4:9 -:3',
}

# Seis bajos por línea de trémolo, uno por pulso. Trémolo flamenco p-i-a-m-i
# sobre la prima, con un bajo de pulgar al principio de cada quintillo.
TREMOLO = (
    ('D3 E3 F3 G2 D3 G2', 'F4 A4 F4 G4 F4 G4'),
    ('C3 G2 C3 B2 D3 B2', 'E4 G4 E4 F4 A4 F4'),
    ('A2 E3 A2 E2 B2 E2', 'E4 A4 G4 F4 E4 F4'),
    ('A2 E3 A2 A2 E3 A2', 'E4 F#4 A4 G4 E4 G4'),
)


def tremolo(p):
    for j, (bajos, cantos) in enumerate(TREMOLO):
        c = j + 18
        for pulso, (b, a) in enumerate(zip(bajos.split(), cantos.split())):
            v = (.5, .47, .55, .59)[j] * (1 + .044 * sin(1.7 * pulso))
            p.nota('guitarra', c, pulso, .88, b, v * .94, 'normal',
                   pan=-.205, dist=2.95, cola=.14, g=1.4)
            for dedo_i, (x, acento) in enumerate(((.169, .97), (.377, .875),
                                                  (.576, .934), (.788, .846))):
                p.nota('guitarra', c, pulso + x, .183, a, v * acento, 'normal',
                       g=-1.24, ahogar=.103, mel=True, pan=-.205, dist=2.95,
                       ataque=(.007, .016, .011, .018)[dedo_i])


def respuesta_de_pua(p, c, notas, v):
    """Respuesta por terceras bajo el último giro de la guitarra.

    El banco no tiene bandurria aislada. El color de un orden doble se forma con
    dos cuerdas de nailon al unísono. La segunda entra unos 7 ms después y cinco
    cents más alta. El arpa a contraluz refuerza el comienzo de cada par.
    """
    cola = notas.split()
    canto = p.melodia_en(p.pulso(c, 3), p.pulso(c + 1))
    canto = [e for e in canto if e['pulso'] >= p.pulso(c, 3)][-len(cola):]
    assert len(cola) == len(canto)
    for e, nota in zip(canto, cola):
        m = nombre_a_midi(nota)
        assert e['midi'] - m in (3, 4), (c, e['midi'], m)
        t = e['pulso'] - p.pulso(c) + .019
        repeticiones = max(1, round(e['durp'] / .26))
        for k in range(repeticiones):
            x = t + k * e['durp'] / repeticiones
            acento = 1. if k == 0 else .85 if k % 2 else .93
            for desfase, cents, ganancia in ((0., 0, 1.), (.011, 5, .72)):
                p.nota('guitarra', c, x + desfase, .188, m + cents / 100,
                       v * ganancia * acento, 'normal', cola=.072,
                       pan=.555, dist=4.1, ataque=.003 if k == 0 else .009)
        p.nota('arpa', c, t + .004, .29, m, .65 * v, 'normal',
               pan=.536, dist=4.45, cola=.155)


def compas_guitarra(p, c, intensidad):
    """El pulgar puntúa tres y tres, el abanico contesta en dos, dos y dos."""
    v = intensidad
    if c < 4:
        # Un solo intérprete al principio. La melodía deja libres estas cuerdas.
        for t in (0., 3.):
            dedo(p, c, t, 0, 2.53 if c < 2 else 1.32, v, pan=-.205, dist=2.95)
        return
    if c in (14, 17, 26, 34, 35):
        for t in (0, 3):
            rasgueo(p, c, t, 'l', v * .87, 2.17 if c != 35 else 2.67)
        return
    dedo(p, c, 0, 0, .94, v * 1.11)
    if c in (6, 9, 12, 16, 23, 27, 30, 32):
        for k, ix in enumerate((-3, -2, -1, -2, -3)):
            dedo(p, c, .5 * (k + 1), ix, .43, v * (.93 if k == 2 else .78))
    else:
        rasgueo(p, c, .965, 'u', v * .62, .29)
        rasgueo(p, c, 1.5, 'D', v * .91, .635)
        if c % 2:
            rasgueo(p, c, 2.48, 'u', v * .67, .277)
    if c in (7, 11, 25, 27, 31):
        rasgueo(p, c, 3., 'r', v * .86, .37)
    else:
        dedo(p, c, 3., 0, .86, v * .98)
    rasgueo(p, c, 4., 'd', v * .91, .47)
    if c not in (7, 11, 16, 33):
        rasgueo(p, c, 5., 'x' if c % 3 == 2 else 'u', v * .73, .31)
        if c in (8, 24, 28):
            rasgueo(p, c, 5.49, 'u', v * .61, .23)


def compas_de_manos(p, c, v):
    # La sorda responde a la derecha del cajón. En la recapitulación se abre
    # otra palma a izquierda, una corchea por detrás, sin duplicar la primera.
    for t, f in ((0., 1.), (1.5, .86), (3., .87), (4., 1.), (5., .84)):
        if c in (7, 11, 17, 27, 32) and t >= 5:
            continue
        if t in (0., 3.) and c not in (4, 5, 6, 7, 14):
            golpe(p, c, t, 'cajon', 'grave', v * f * 1.15)
        else:
            golpe(p, c, t, 'palmas', 'sorda', v * f, .35)
    if c in (8, 10, 12, 15, 23, 24, 26, 28, 29, 30, 31):
        for t in (1., 2.5, 4.5):
            golpe(p, c, t, 'palmas', 'clara', v * .7, -.46)
    if c in (11, 24, 27, 31):
        for t, a in ((4.44, 'medio'), (4.72, 'agudo'), (5.5, 'medio')):
            golpe(p, c, t, 'cajon', a, v * .86)


def segunda_voz(p):
    # Primer eco sin apoyo de cuerda. La flauta solo contesta tras el respiro.
    soplo(p, 2, 'clarinete', '-:3 F#4:1.75 D4:1.25 B3:2 A3:1 G#3:2 -:1', .32)
    soplo(p, 5, 'flauta', '-:3 A5:1 F#5:1 E5:.5 C#5:.5 D5:1.75 -:4.25', .31)
    soplo(p, 7, 'clarinete', '-:2 C#4:1 B3:1.5 G#3:.5 B3:.5 D4:.5 C#4:2', .397)
    soplo(p, 9, 'oboe', '-:3 A4:1.5 F#4:1.5 D5:1.5 B4:1 F4:.5 E4:1.35 -:1.65', .31)
    soplo(p, 11, 'clarinete', '-:2 E4:1 C#4:1 G3:1 A3:1 F#3:2', .36)
    soplo(p, 12, 'flauta', '-:4 G#5:.5 F#5:.5 E#5:1 F#5:2 C#5:1 D#5:2 -:1', .325)
    soplo(p, 16, 'clarinete', '-:1.5 D4:.5 F#4:1 F4:1.5 D4:.5 B3:1 C#4:2.5', .345)
    # En el segundo tema responde la púa. Solo acompaña los remates.
    respuesta_de_pua(p, 13, 'G#3 B3 D#4 F#4 D#4', .332)
    respuesta_de_pua(p, 15, 'B3 D4 F#4 D4 B3', .345)
    respuesta_de_pua(p, 17, 'E4 D4 C#4 B3', .325)
    respuesta_de_pua(p, 27, 'B3 C#4 E4 G#4 B4', .367)
    respuesta_de_pua(p, 30, 'B3 C#4 D4 G#4', .353)
    respuesta_de_pua(p, 33, 'G4 F4 D4 C4 B3', .289)
    # Sostén en los extremos del trémolo. El interior queda para las seis cuerdas.
    soplo(p, 18, 'clarinete', 'A3:2.5 -:.5 B3:2.75 -:.25 C4:2.5', .283)
    soplo(p, 21, 'flauta', '-:3 E5:1 C#5:.5 E5:.5 G5:1 F#5:2.5', .343)
    soplo(p, 22, 'oboe', '-:1.5 A4:.5 F#4:1 G#4:2 E4:.5 B3:.5 C#4:2.25', .382)
    soplo(p, 24, 'clarinete', '-:2 B3:.5 D4:.5 F#4:1 E4:1 B3:1 C#4:2', .409)
    soplo(p, 26, 'flauta', 'A5:1.5 F#5:1.5 F5:1.5 D5:1.5 C#5:2.5', .405)
    soplo(p, 27, 'clarinete', '-:3 B3:1 D4:1 G#4:.5 B4:.5 A4:1.6', .401)
    soplo(p, 28, 'oboe', '-:1.5 C#5:1 A4:.5 B4:1.5 G#4:1.5 A4:2 -:1', .394)
    soplo(p, 30, 'flauta', '-:1.5 D5:.5 F#5:1 E5:2 D5:.5 B4:.5 A4:1.75', .363)
    soplo(p, 31, 'clarinete', '-:2 E4:1 C#4:1 A#3:.5 C#4:.5 E4:.5 F#4:.5 D4:2', .364)
    soplo(p, 33, 'flauta', '-:1.5 C#5:1.5 D5:1 B4:1 A4:1 -:1', .276)


def cuerdas(p):
    # Cada par anota los dos apoyos armónicos, con voces interiores a distancia
    # del pulgar. Los arcos esperan la segunda vuelta de la copla.
    libro = {
        22: ('D3 F#3 C#4', 'E3 G#3 D4', .327),
        23: ('A2 E3 C#4', 'F#2 E3 A#3', .345),
        24: ('B2 D3 A3', 'E3 G#3 B3', .35),
        25: ('A2 E3 G#3', 'A2 E3 G3', .284),
        26: ('D3 F#3 A3', 'D3 F3 B3', .368),
        27: ('E3 A3 C#4', 'E3 G#3 D4', .372),
        28: ('A2 F#3 E4', 'B2 G#3 D4', .407),
        29: ('C#3 A3 C#4', 'D3 A3 C#4', .404),
        30: ('B2 F#3 D4', 'E3 G#3 B3', .382),
        31: ('A2 E3 C#4', 'F#2 E3 A#3', .346),
        32: ('B2 F#3 D4', 'E3 G#3 B3', .303),
        33: ('A2 E3 C#4', 'D3 F3 B3', .26),
        34: ('E3 A3 -', 'E3 G#3 -', .216),
    }
    for c, (a, b, v) in libro.items():
        arco(p, c, .015, 2.93, a, v)
        arco(p, c, 3.01, 2.92, b, v * .986)
    for c, texto in {
        22: 'A4:2.8 -:.2 B4:2 E5:.75 -:.25 C#5:2.8 -:.2 A#4:2.7',
        26: 'F#5:2.8 -:.2 F5:2.8 -:.2 E5:3 -:1 B4:1 D5:1',
        28: 'C#5:3 B4:2 -:1 E5:1.5 C#5:1.5 A4:2.7',
        30: 'F#4:1.5 A4:1.5 B4:2.7 -:.3 A4:2.7',
    }.items():
        soplo(p, c, 'violines1', texto, .306 if c != 28 else .358)
    for c, notas in {
        22: 'D2 E2', 23: 'A1 F#1', 24: 'B1 E2', 25: 'A1 A1', 26: 'D2 D2',
        27: 'E2 E2', 28: 'A1 B1', 29: 'C#2 D2', 30: 'B1 E2', 31: 'A1 F#1',
        32: 'B1 E2', 33: 'A1 D2',
    }.items():
        for t, nota in zip((0, 3), notas.split()):
            bajo(p, c, t, nota, 1.15, .452 if 22 <= c <= 31 else .372)
    # La trompa entra solo al volver a la mayor.
    soplo(p, 27, 'trompa', '-:3 E3:2.78 -:.22 A3:3 G#3:2.7', .33)
    soplo(p, 30, 'trompa', 'F#3:2.9 -:.1 G#3:2.9 -:.1 A3:2.85', .307)


def apoyar(p, c, t, indice, dur, fuerza, *, pan=-.205, dist=2.95):
    """El pulgar y los dedos interiores dejan libre la cuerda del canto.

    Si el solista está por encima de la quinta posición, conviene dejar sonar
    una cuerda al aire, sin pedirle una cejilla a la vez en el primer traste.
    """
    inicio = p.pulso(c, t)
    canto = p.melodia_en(inicio, inicio + dur)
    aguda = max((e['midi'] for e in canto), default=64)
    grave = min((e['midi'] for e in canto), default=64)
    ac = p.acorde(inicio)
    forma = posicion(p, c, t)
    deseada = forma[indice]
    al_aire = [m for m in ABIERTAS[:4] if m % 12 in ac.clases and m <= grave - 4]
    posibles = al_aire if aguda > 69 else [m for m in forma if m <= grave - 4]
    if not posibles:
        return
    tono = min(posibles, key=lambda m: abs(m - deseada))
    p.nota('guitarra', c, t, dur, tono, fuerza, 'normal', pan=pan, dist=dist,
           cola=.18, ataque=.009, g=1.6 if indice == 0 else -.8)


def arreglo_calma(p):
    """A solas en el puente. Solo el pulgar, la prima y su segundo parcial."""
    canto = [e for e in p.eventos if e.get('mel')]
    pulgar = [e for e in p.eventos if e['inst'] == 'guitarra' and not e.get('mel')
              and p.pulso(18) <= e['pulso'] < p.pulso(22)]
    p.eventos = canto + pulgar
    for e in canto:
        c = int(e['pulso'] / p.compas)
        if 18 <= c < 22:
            e['g'] -= 1.35
            continue
        # Imitación de armónico con la propia muestra de nailon. Conservar
        # el tono y la entrada del canto mantiene la fase durante el fundido.
        e['ataque'] = max(.022, e.get('ataque', 0))
        e['cola'] = .268
        if e['durp'] >= .45 and e['midi'] <= 71:
            p.nota('guitarra', None, e['pulso'] + .006, e['durp'] * .96,
                   e['midi'] + 12, e['vel'] * .55, 'normal', pan=e['pan'], dist=e['dist'],
                   ataque=.032, cola=.31, g=-6.4)
    for c in range(p.cursor):
        if 18 <= c < 22:
            continue
        for t in (0., 3.):
            apoyar(p, c, t, 0, 1.81, .384 if c < 33 else .324)
        if c in (5, 7, 9, 12, 15, 23, 24, 27, 29, 31):
            apoyar(p, c, 1.5, 1, .95, .271)
    p.mezcla.update(realce_mel=1.35, rev=.73)
    return dict(agudos=-2.2, nivel_db=-3.48, punteo_db=-27.)


def componer(p):
    p.arreglo_calma = arreglo_calma
    for nombre, serie in GUION:
        acordes = serie.split('|')
        s = p.seccion(nombre, len(acordes))
        p.armonia(s, acordes)
    p.tempo(0, 89)
    p.tempo(0, 100, 4)
    p.tempo(10, 104, 13)
    p.tempo(16, 89, 18)
    p.tempo(19, 99, 22)
    p.tempo(22, 107, 28)
    p.tempo(30, 97, 33)
    p.tempo(33, 72, 36)
    p.rubato(.018)
    matices = (.481, .512, .549, .528, .617, .603, .617, .57,
               .642, .654, .622, .546, .61, .603, .545, .584, .577, .523,
               0, 0, 0, 0, .626, .65, .657, .613, .68, .674,
               .729, .703, .674, .65, .616, .546, .47, .434)
    for c, texto in COPLAS.items():
        v = matices[c]
        falseta(p, c, texto, v)
        compas_guitarra(p, c, v * (.71 if c < 4 else .554))
        if 4 <= c < 17 or 22 <= c < 33:
            compas_de_manos(p, c, v * (.445 if c < 8 else .537))
    tremolo(p)
    segunda_voz(p)
    cuerdas(p)
    p.dinamica([(0, .81), (4, 1.), (9, 1.02), (11.8, .91), (13, 1.),
                (17.95, .77), (19.8, .8), (22, 1.), (28, 1.1),
                (31.7, 1.), (34, .905), (36, .727)])
