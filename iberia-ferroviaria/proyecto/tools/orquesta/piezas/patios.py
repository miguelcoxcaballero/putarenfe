"""Patios de Córdoba. Rumba para dos guitarras, cajón, palmas y banda.

La prima de la izquierda llama desde fuera del patio. La segunda guitarra coge
el turno en el compás 17 y la cuerda recoge el canto en el 33. Al final las dos
guitarras cierran juntas en re mayor. En las coplas cada mitad suma ocho
semicorcheas. Los signos de mano izquierda y de apagado se comparten con Ronda.
"""
from biblioteca import nombre_a_midi
from piezas.ronda import falseta, rasgueo, dedo, arco, bajo, golpe, soplo, apoyar

META = dict(
    id='patios', titulo='Patios de Córdoba', familia='estacion', animo='any',
    bpm=112, compas=4,
    descripcion='Rumba de dos guitarras españolas. Al abrir la puerta del patio se oyen las palmas de la banda. En el centro, la fuente marca el paso al clarinete.',
    mezcla=dict(sala='camara', rev=-.37, cerca=.15, realce_mel=2.28, calor=.21,
                brillo=.35, techo=-1.67, rev_fam={'guitarra': -.85, 'ritmo': -2.35}),
)

GUION = (
    ('Las primeras palmas', 'Dm|Bbmaj7|Gm6|A7sus4 A7b9'),
    ('En la puerta azul', 'Dm|F/C|Bbmaj7|A7sus4 A7b9|Dm/F|Gm7|Em7b5 A7|Dm A7'),
    ('Dos guitarras', 'Dm|C|Bbmaj7|A7b9|D7|Gm|C7|F A7'),
    ('Cierre de palmas', 'Dm|Dm7/C|Bbmaj7|A7sus4 A7b9'),
    ('Entre geranios', 'Dm|F/A|Bb|A7sus4 A7|Dm7 G7|C|C7|F'),
    ('La fuente', 'Fmaj7|C7|Dm7|Am|Bbmaj7|Gm7|C7|F A7'),
    ('Por el zaguán', 'Gm7|Dm/F|Em7b5|A7b9|Dm|Gm6|Bb A7|Dm A7'),
    ('Vuelta de la banda', 'Dm|F/C|Bbmaj7|A7b9|Gm7|Dm/A|Em7b5 A7|Dm D7'),
    ('Último abanico', 'Gm|Dm/F|A7b9|D'),
)

# El arranque del estribillo desplaza el la hasta la segunda corchea.
# Las dos notas cortas de la respuesta permiten contestar sin pisar la guitarra.
COPLAS = (
    '-:2 A3*:1 D4:2 F4~:1 A4!:2 | G4:1 F4~:1 E4:1 D4:3 -:2',
    'F4!:3 D4:1 A3:2 Bb3~:2 | D4:2 F4:1 A4:1 F4:2 -:2',
    '-:1 G3:2 Bb3:1 D4:2 E4:2 | G4!:3 E4:1 D4:2 Bb3:2',
    'A3*:2 -:2 D4:2 E4:2 | G4:1 E4:1 C#4:2 -:4',

    '-:2 A4!:3 Bb4~:1 A4:2 | F4:3 D5!:1 C5~:1 A4*:1 -:2',
    'C5:3 A4:1 G4:2 F4:2 | -:2 A4:1 C5:1 A4:2 F4:2',
    '-:1 F4:2 G4~:1 Bb4:3 A4:1 | F4:3 D4:1 -:2 C4:2',
    'E4:3 D4~:1 E4:2 G4:2 | Bb4*:1 A4:1 G4:1 E4:1 C#4:4',
    '-:2 A4!:3 Bb4~:1 A4:2 | F4:2 D5:2 F5:3 E5:1',
    'D5:3 Bb4:1 G4:2 F4:2 | -:2 G4:2 Bb4:2 D5:2',
    'E5!:2 D5:1 Bb4:1 G4:2 E4:2 | C#4:2 E4:2 A4:3 G4~:1',
    'F4:2 E4~:1 D4~:1 D4*:2 -:2 | -:2 A3:1 B3~:1 C#4:2 E4:2',

    'F4:4 A4:1 G4~:1 F4~:2 | D4:3 A3:1 D4:2 -:2',
    'E4*:2 G4:1 A4~:1 C5:3 B4:1 | G4:2 E4:2 C4:4',
    '-:2 D4:2 F4:3 A4:1 | Bb4:1 A4~:1 F4:2 D4:2 F4:2',
    'E4!:2 C#4:2 Bb3:2 A3:2 | -:2 E4:2 G4*:2 -:2',
    'D4:3 F#4:1 A4:2 C5:2 | B4:1 A4~:1 F#4:2 D4:3 C4:1',
    'Bb3:2 D4:2 G4:2 A4:1 Bb4~:1 | G4:3 D4:1 -:2 G4:2',
    'E4:2 G4:2 Bb4:3 C5:1 | E5:2 D5~:1 C5~:1 Bb4:2 G4:2',
    'A4!:3 G4~:1 F4:2 C4:2 | C#4:2 E4:1 G4:1 A4*:2 -:2',

    'D4*:2 -:4 A3*:2 | D4:1 F4:1 A4*:2 F4!:4',
    '-:2 C4*:2 -:2 F4:1 E4~:1 | D4:2 A3*:2 E4!:4',
    'Bb3:2 D4:1 F4:1 A4:2 Bb4~:2 | A4:1 F4:1 D4*:2 D4!:4',
    'E4*:2 -:2 D4*:2 -:2 | C#4:1 E4:1 G4:1 Bb4:1 C#4!:4',

    '-:2 A4!:3 Bb4~:1 A4:2 | F4:3 D5!:1 C5~:1 A4*:1 -:2',
    'C5:3 A4:1 F4:2 E4:2 | F4:2 A4:1 C5:1 F5:2 E5:2',
    'D5:2 -:1 Bb4:2 A4:1 F4:2 | D4:3 F4:1 Bb4:2 A4:2',
    'G4:1 A4~:1 D5:2 A4:2 G4:2 | E4:2 C#4:1 A3:1 E4*:2 -:2',
    '-:1 F4:2 A4:1 C5:2 D5:2 | B4:3 A4:1 G4:2 F4:2',
    'E4:3 G4:1 E4:2 C4:2 | G3:2 C4:1 E4:1 G4:2 A4:2',
    'Bb4!:3 G4:1 E4:2 C4:2 | -:1 E4:1 G4:1 Bb4:1 C5:4',
    'A4:2 G4~:1 F4~:1 A4:2 C5:2 | F5!:4 -:4',

    'A4:4 G4:2 E4:2 | F4:4 -:4',
    '-:2 E4:2 Bb3:2 C4:2 | G4:3 E4:1 -:4',
    'D4:2 F4:2 A4:4 | C5:2 A4:2 F4:4',
    'E4:6 -:2 | C4:1 D4~:1 E4:2 A4:4',
    'F4:3 A4:1 D5:2 C5:2 | Bb4:2 F4:2 -:4',
    'D4:4 G4:4 | -:2 Bb4:2 A4:2 G4:2',
    'E4:2 G4:2 C5:4 | Bb4:3 G4:1 E4:2 C4:2',
    'A3:2 C4:2 F4:2 A4:2 | G4*:2 -:2 C#4:2 E4:2',

    'G4!:2 D4:1 Bb3:1 D4:2 F4:2 | G4:1 A4~:1 Bb4~:1 A4~:1 G4:2 F4:2',
    'D4:2 E4:1 F4~:1 A4:2 D5:2 | C5:1 A4:1 G4:1 F4:1 E4:2 D4:2',
    'E4:1 G4:1 Bb4:2 D5:3 C5:1 | Bb4:1 G4:1 E4:2 D4:2 Bb3:2',
    'A3!:3 C#4:1 E4:2 G4:2 | Bb4:1 A4~:1 G4~:1 E4:1 C#4:2 A3:2',
    'D4:1 E4~:1 F4~:1 G4:1 A4!:2 D5:2 | C5:1 Bb4:1 A4:1 G4:1 F4:2 D4:2',
    'E4:2 G4:1 Bb4:1 D5:2 E5:2 | D5:2 Bb4:2 G4:2 E4:2',
    'F4:2 D4:1 Bb3:1 D4:2 F4:2 | E4:1 G4:1 A4:2 C#5:2 E5:2',
    'D5!:2 A4:2 F4:2 D4*:2 | -:4 A3:1 C#4:1 E4:1 G4:1',

    '-:2 A4!:3 Bb4~:1 A4:2 | F4:3 D5!:1 C5~:1 A4*:1 -:2',
    'C5:2 A4:1 G4:1 F4:2 A4:2 | C5:3 F5:1 E5:2 C5:2',
    'D5!:3 C5~:1 Bb4:2 F4:2 | D4:2 F4:2 A4:2 Bb4:2',
    'A4:2 G4:1 E4:1 C#4:2 E4:2 | Bb4:2 A4:1 G4:1 E4*:2 -:2',
    '-:2 G4:3 A4~:1 Bb4:2 | D5!:3 C5:1 Bb4:2 G4:2',
    'A4:3 F4:1 D4:2 F4:2 | A4:2 D5:1 C5~:1 A4:2 F4:2',
    'E4:2 G4:1 Bb4:1 D5:2 Bb4:2 | E5:2 C#5:1 A4:1 G4:2 E4:2',
    'F4:2 E4~:1 D4~:1 D4*:2 -:2 | F#4:1 A4:1 C5:2 A4:2 F#4:2',

    'G4!:3 Bb4:1 D5:2 Bb4:2 | G4:2 D4:1 Bb3:1 G3:4',
    'A3:2 D4:1 F4:1 A4:2 D5:2 | F5!:2 E5~:1 D5~:1 A4:2 F4:2',
    'E4:2 G4:2 Bb4:2 A4:2 | G4:1 E4:1 C#4:2 A3*:2 -:2',
    'D4:2 F#4:1 A4:1 D5!:4 | A4:1 F#4:1 D4!:5 -:1',
)

# d y u son pasadas de índice, x el apagado, y r el abanico de tres dedos.
# Las filas dejan libre el pulgar en el primer apoyo.
PATRONES = {
    'vuelta': ((.5, 'u', .64), (1, 'x', .77), (1.51, 'D', .92),
               (2.24, 'u', .61), (2.75, 'd', .88), (3, 'x', .68), (3.53, 'u', .72)),
    'aire': ((.74, 'u', .67), (1., 'x', .68), (1.48, 'D', .89),
             (2.5, 'u', .65), (3., 'd', .82), (3.48, 'u', .57)),
    'golpe': ((.52, 'u', .66), (1., 'd', .91), (1.74, 'x', .74),
              (2.54, 'u', .68), (3., 'r', .95)),
    'corte': ((.49, 'u', .59), (1., 'x', .74), (1.5, 'D', .98), (2.49, 'u', .68)),
    'vacío': ((.72, 'u', .56), (1.5, 'x', .77), (2.49, 'd', .79)),
    'palmas': ((1., 'x', .89), (2.72, 'u', .68), (3., 'x', .73)),
}


def derecha(p, c, v, respuesta):
    # La izquierda toma los acordes durante la segunda copla.
    lugar = dict(pan=-.205, dist=2.95) if respuesta else dict(pan=.41, dist=3.85)
    if c < 2:
        for t in (0., 2.):
            dedo(p, c, t, 0, 1.32, v, pan=-.205, dist=2.95)
        return
    if 32 <= c <= 38:
        # Desaparece el ventilador. La fuente marca la síncopa en tres voces.
        dedos = (0, -3, -2, -1, 0, -2, -1, -3)
        for k, indice in enumerate(dedos):
            if k == 4 and c in (33, 36):
                continue
            dedo(p, c, .5 * k, indice, .81 if k in (0, 4) else .432,
                 v * (1 if k in (0, 4) else .815), **lugar)
        return
    if c == 59:
        rasgueo(p, c, 0, 'l', v, 1.45, **lugar)
        rasgueo(p, c, 2., 'r', v * .96, 1.58, **lugar)
        return
    if c not in (20, 21, 22):
        dedo(p, c, 0, 0, .74 if c != 58 else 1.12, v * 1.09, **lugar)
    if c in (3, 11, 19, 27, 31, 39, 47, 51, 55, 58):
        patron = 'corte'
    elif c in (7, 15, 23, 30, 43, 46, 54, 57):
        patron = 'golpe'
    elif 20 <= c <= 22:
        patron = 'palmas'
    elif c in (2, 12, 14, 17, 40, 42, 44, 56):
        patron = 'vacío'
    else:
        patron = 'aire' if c % 2 else 'vuelta'
    for t, gesto, f in PATRONES[patron]:
        dur = .073 if gesto == 'x' else .19 if gesto == 'u' else .37
        if c in (58, 47) and t > 2:
            continue
        rasgueo(p, c, t, gesto, v * f, dur, **lugar)
    if c in (3, 7, 10, 11, 19, 23, 27, 28, 39, 46, 47, 54, 55):
        dedo(p, c, 2., 0, .42, v * .94, **lugar)


def sextas(p):
    """La primera guitarra contesta en terceras y cuartas cuerdas contra las dos primas.

    En la copla se insinúa la bajada sobre la, sol, fa y mi. En el cierre se oye
    entera en la última negra de cada compás. El do sostenido
    lleva al re menor de la vuelta.
    """
    for entrada, apoyos in ((12, (0., 0., .5, .5)), (20, (3.,) * 4)):
        for j, (t, grave) in enumerate(zip(apoyos, ('A3', 'G3', 'F3', 'E3'))):
            c = entrada + j
            x = p.pulso(c, t)
            prima = next(e for e in p.eventos if e.get('mel') and abs(e['pulso'] - x) < .06)
            assert prima['midi'] - nombre_a_midi(grave) in (8, 9)
            # El pulgar se anticipa al dedo que lleva la copla.
            p.nota('guitarra', None, prima['pulso'] - .011, min(.84, prima['durp']),
                   grave, .389 if entrada == 12 else .476, 'normal',
                   cola=.118, ataque=.006, pan=prima['pan'], dist=prima['dist'])


def compas(p, c, v):
    # Las palmas abren el estribillo. El cajón espera cuatro compases más.
    if c < 4 or c in (32, 33, 34, 35, 58):
        return
    if c == 59:
        golpe(p, c, 0., 'cajon', 'grave', .481)
        golpe(p, c, 2.17, 'palmas', 'clara', .37, -.52)
        return
    corte = c in (3, 11, 19, 31, 39, 47, 55)
    if c in (20, 21, 22, 23):
        # Llamada de tres, tres y dos corcheas entre los dos palmeros.
        for t in (0., 1.5, 3.):
            golpe(p, c, t, 'palmas', 'sorda', v * 1.15, -.56)
        for t in (.75, 2.25, 3.5):
            if c != 23 or t < 3:
                golpe(p, c, t, 'palmas', 'clara', v * .955, .55)
        if c in (20, 22):
            golpe(p, c, .48, 'cajon', 'grave', v * 1.38)
        return
    if c >= 8 and c not in (36, 37, 38):
        golpe(p, c, 0., 'cajon', 'grave', v * 1.22)
        golpe(p, c, 1., 'cajon', 'agudo', v * .85)
        if not corte:
            golpe(p, c, 2.5 if c % 3 else 2.75, 'cajon', 'grave', v * 1.06)
            golpe(p, c, 3., 'cajon', 'medio', v * .86)
            if c in (6, 12, 16, 24, 28, 41, 44, 48, 52):
                golpe(p, c, 1.72, 'cajon', 'agudo', v * .54)
        elif c in (11, 19, 31, 47, 55):
            for t, f in ((1.72, .62), (2., .77), (2.22, .71), (2.5, .82)):
                golpe(p, c, t, 'cajon', 'medio' if t == 2.5 else 'agudo', v * f)
    if not (4 <= c <= 11 or 24 <= c <= 31 or 48 <= c <= 57):
        return
    for t in (1., 3.):
        if not corte or t < 3:
            golpe(p, c, t, 'palmas', 'sorda', v * 1.03, .38)
    if c in (5, 7, 9, 25, 26, 28, 30, 48, 49, 50, 52, 54, 56):
        for t in (.52, 1.53, 2.5):
            golpe(p, c, t, 'palmas', 'clara', v * .78, -.478)
    if c in (25, 29, 49, 51, 53, 54, 57):
        for t in (1.49, 3.5):
            golpe(p, c, t, 'pandereta', 'normal', v * .54, .58)


def contrabajo(p):
    # El segundo apoyo suele llegar antes del tres. La nota de enlace busca el
    # siguiente bajo, incluido el descenso re, do, si bemol, la de la copla.
    lineas = {
        4: 'D2 A1 C2 | C2 F2 B1 | Bb1 F2 Bb1 | A1 E2 C#2',
        8: 'F2 A1 F#2 | G2 D2 F2 | E2 A1 C#2 | D2 A1 -',
        12: 'D2 A1 E2 | C2 G1 C2 | Bb1 F2 B1 | A1 E2 C#2',
        16: 'D2 A1 F#1 | G1 D2 B1 | C2 G1 E2 | F2 A1 -',
        24: 'D2 A1 G1 | A1 F2 A1 | Bb1 F2 Bb1 | A1 E2 C#2',
        28: 'D2 G1 B1 | C2 G1 B1 | C2 G1 E2 | F2 C2 -',
        32: 'F2 C2 E2 | C2 G1 C#2 | D2 A1 G1 | A1 E2 A1',
        36: 'Bb1 F2 A1 | G1 D2 B1 | C2 G1 E2 | F2 A1 -',
        40: 'G1 D2 G1 | F1 C2 F1 | E1 Bb1 B1 | A1 E2 C#2',
        44: 'D2 A1 F#1 | G1 D2 A1 | Bb1 A1 C#2 | D2 A1 -',
        48: 'D2 A1 C2 | C2 F2 B1 | Bb1 F2 Bb1 | A1 E2 G#1',
        52: 'G1 D2 G#1 | A1 D2 F1 | E1 A1 C#2 | D2 A1 F#1',
        56: 'G1 D2 G1 | F1 A1 G#1 | A1 E2 - | D2 D2 -',
    }
    for ini, parte in lineas.items():
        for j, texto in enumerate(parte.split('|')):
            c = ini + j
            v = .443 if 32 <= c < 40 else .522 if 24 <= c < 32 or c >= 48 else .486
            cambio = len(p.acordes(c)) == 2
            centro = 2 if cambio or c in (58, 59) else 1.52 if c % 2 else 1.74
            for t, dur, f, nota in zip((0, centro, 3.49), (1.08, .683, .39),
                                       (1., .89, .78), texto.split()):
                if nota != '-' and (not 32 <= c <= 36 or t < 3):
                    bajo(p, c, t, nota, dur, v * f, jazz=True)


def banda(p):
    # La madera deja libres los ataques del tema. El metal responde desde el
    # fondo y acorta las notas al aproximarse cada cierre de la banda.
    for c, inst, v, frase in (
        (5, 'clarinete', .358, '-:1.75 C4:.25 F4:.5 E4:.5 C4:1 D4:1.76'),
        (7, 'flauta', .332, '-:1 G5:.5 E5:.5 C#5:1 E5:.5 G5:.5 F5:1.4'),
        (9, 'clarinete', .391, '-:1.5 D4:.5 G4:.5 Bb4:.5 D5:.5 Bb4:.5 G4:1 -:1'),
        (11, 'flauta', .355, '-:1.5 A5:.5 G5:.5 E5:.5 C#5:1 D5:1.47'),
        (13, 'clarinete', .345, '-:2 G3:.5 C4:.5 E4:1 F4:1.44'),
        (15, 'flauta', .35, '-:1.5 E5:.5 G5:.5 E5:.5 C#5:.5 A4:.5 D5:1.4'),
        (17, 'oboe', .331, '-:1.5 Bb4:.5 D5:.5 Bb4:.5 G4:1 E4:1.41'),
        (19, 'clarinete', .34, '-:1 A4:1 G4:.5 E4:.5 C#4:.5 -:.5'),
        (24, 'flauta', .391, '-:1.5 A5:.5 D6:1 C6:.5 A5:.5 F5:1.73'),
        (26, 'clarinete', .407, '-:1 D4:.5 F4:.5 Bb4:.5 F4:.5 D4:1 E4:1.54'),
        (28, 'oboe', .381, '-:1 F4:.5 A4:.5 G4:1 B4:1 C5:1.46'),
        (30, 'flauta', .369, '-:1 G5:.5 E5:.5 C5:1 Bb4:1 A4:1.44'),
        (32, 'clarinete', .419, '-:1.5 C4:.5 E4:.5 F4:.5 A4:.5 C5:.5 Bb4:1.44 G4:.5 E4:1 -:1'),
        (34, 'clarinete', .388, '-:1 F4:1 C5:1 A4:1 G4:.5 E4:.5 C4:2 -:1'),
        (36, 'flauta', .32, '-:1 F5:1 D5:1 A4:1 Bb4:2 G4:1 -:1'),
        (38, 'clarinete', .374, '-:1 E4:1 G4:.5 Bb4:.5 C5:.5 Bb4:.5 A4:1.7'),
        (41, 'oboe', .335, '-:1.5 A4:.5 D5:.5 C5:.5 A4:1 G4:1.42'),
        (43, 'clarinete', .341, '-:2 E4:.5 G4:.5 A4:.5 C#5:.5 D5:1.74'),
        (45, 'flauta', .358, '-:1 D5:.5 E5:.5 G5:1 E5:1 F5:1.5'),
        (47, 'clarinete', .377, '-:1.5 F4:.5 E4:.5 C#4:.5 -:1'),
        (49, 'flauta', .402, '-:1 F5:.5 A5:.5 C6:1 A5:1 F5:1.71'),
        (51, 'clarinete', .393, '-:1 E4:1 G4:.5 E4:.5 C#4:1 D4:1.5'),
        (53, 'oboe', .381, '-:1 F4:.5 A4:.5 D5:.5 C5:.5 A4:1 G4:1.42'),
        (55, 'flauta', .39, '-:1 D5:.5 F5:.5 F#5:1 A5:.5 C6:.5 Bb5:1.5'),
        (57, 'clarinete', .38, '-:1 A4:1 F4:1 D4:1 C#4:2'),
    ):
        soplo(p, c, inst, frase, v)
    # Las llamadas con sordina preceden al tutti. Cada ataque de dos atriles
    # tiene distinta longitud y deja un hueco justo antes del compás fuerte.
    for c, t, agudo, grave in (
        (6, 2.51, 'F4', 'Bb2'), (7, .52, 'E4', 'A2'),
        (15, 1.52, 'G4', 'A2'), (16, 2.51, 'F#4', 'C3'),
        (18, 1.46, 'G4', 'Bb2'), (19, .5, 'A4', 'F3'),
        (23, 2.52, 'E4', 'A2'), (24, .52, 'F4', 'D3'),
        (25, 2.49, 'A4', 'C3'), (26, .5, 'Bb4', 'D3'),
        (27, 1.5, 'G4', 'A2'), (28, 2.52, 'B4', 'G2'),
        (30, 1.49, 'Bb4', 'C3'), (31, 0, 'A4', 'F3'),
        (46, .5, 'F4', 'Bb2'), (46, 2.5, 'E4', 'A2'),
        (47, 0, 'F4', 'D3'), (48, .5, 'A4', 'F3'),
        (49, 1.54, 'C5', 'A2'), (50, .5, 'D5', 'Bb2'),
        (51, 1.5, 'C#5', 'A2'), (52, .47, 'Bb4', 'G2'),
        (53, 2.46, 'A4', 'D3'), (54, .5, 'G4', 'Bb2'),
        (54, 2.5, 'E4', 'A2'), (55, 0, 'F4', 'D3'),
        (56, .5, 'G4', 'Bb2'), (57, 1.5, 'A4', 'F3'),
        (58, 1., 'G4', 'E3'), (59, 0., 'F#4', 'D3'),
    ):
        v = .285 if c < 20 else .344 if c < 46 else .394
        p.nota('trompeta', c, t, .45, agudo, v, 'sord' if c < 20 else 'stac')
        p.nota('trombon', c, t + .008, .367, grave, v * .825, 'stac')


def cuerda(p):
    # Los arcos entran en la puerta azul, se esfuman en el solo de palmas y
    # vuelven a crecer desde el centro del patio. Los acordes cortos se pulsan.
    for c, tonos in (
        (4, 'D3 A3 F4'), (6, 'D3 F3 A3'), (8, 'F3 A3 D4'), (9, 'G2 D3 Bb3'),
        (13, 'C3 G3 E4'), (14, 'Bb2 F3 D4'), (16, 'D3 A3 C4'), (17, 'G2 D3 Bb3'),
        (24, 'D3 A3 F4'), (25, 'C3 A3 F4'), (26, 'Bb2 F3 D4'),
        (29, 'C3 G3 E4'), (30, 'C3 G3 Bb3'), (31, 'F2 A3 C4'),
        (32, 'F2 A3 E4'), (33, 'C3 G3 Bb3'), (34, 'D3 A3 C4'), (35, 'A2 E3 C4'),
        (36, 'Bb2 F3 D4'), (37, 'G2 F3 Bb3'), (38, 'C3 G3 E4'),
        (40, 'G2 D3 Bb3'), (41, 'F2 A3 D4'), (42, 'E2 G3 D4'), (43, 'A2 G3 C#4'),
        (44, 'D3 A3 F4'), (45, 'G2 E3 Bb3'), (48, 'D3 F3 A3'),
        (49, 'C3 F3 A3'), (50, 'Bb2 F3 D4'), (51, 'A2 E3 C#4'),
        (52, 'G2 F3 Bb3'), (53, 'A2 F3 D4'), (56, 'G2 D3 Bb3'), (57, 'F2 A3 D4'),
        (58, 'A2 E3 C#4'), (59, 'D3 F#3 A3'),
    ):
        if c < 20:
            for j, (inst, m) in enumerate(zip(('chelos', 'violas', 'violines2'), tonos.split())):
                for t in (.5, 2.47):
                    p.nota(inst, c, t + .005 * j, .42, m, .306 if j == 0 else .274, 'pizz')
        else:
            v = .305 if c < 32 else .241 if c < 40 else .272 if c < 48 else .346
            arco(p, c, .017, 3.75 if c != 59 else 3.32, tonos, v)
    for c, a, b in ((27, 'A2 D3 G3', 'A2 E3 C#4'), (28, 'D3 F3 C4', 'G2 F3 B3'),
                    (46, 'Bb2 D3 F4', 'A2 E3 C#4'), (54, 'E2 G3 Bb3', 'A2 E3 C#4'),
                    (55, 'D3 F3 A3', 'D3 F#3 C4')):
        arco(p, c, .015, 1.82, a, .327)
        arco(p, c, 2.011, 1.85, b, .341)
    for c, frase, v in (
        (24, 'A4:3.74 -:.26 C5:3.75 -:.25 D5:3.72', .28),
        (30, 'G4:2 Bb4:2 A4:2.49', .283),
        (36, 'D5:2 A4:2 Bb4:3.5 -:.5 G4:3.61', .224),
        (44, 'A4:2 F4:2 E4:1.5 G4:2.5 F4:2 E4:2 D4:1.5', .275),
        (48, 'D5:3.71 -:.29 C5:3.67 -:.33 Bb4:3.62 -:.38 A4:2 E5:1.48', .367),
        (52, 'D5:2 Bb4:2 A4:2 F4:2 G4:2 E4:2 D4:1.82', .32),
        (56, 'Bb4:2 D5:2 A4:2 F4:2 E4:2 C#4:1.5 -:.5 D4:2.19', .348),
    ):
        soplo(p, c, 'violines1', frase, v)


def arreglo_calma(p):
    """Reducir la rumba a un arpegio bajo el mismo canto y unas palmas lejanas."""
    p.eventos = [e for e in p.eventos if e.get('mel')]
    for e in p.eventos:
        e['ataque'] = max(.013, e.get('ataque', 0))
    for c in range(p.cursor):
        # Una sola guitarra a la vez. La mano interior recupera el acorde
        # en los huecos de la prima y se retira al entrar la falseta rápida.
        lugar = dict(pan=.41, dist=3.85) if 16 <= c <= 19 else {}
        for t in (0., 2.):
            apoyar(p, c, t, 0, .978, .398 if c < 58 else .364, **lugar)
        if c != 59:
            for t, i in ((.6875, 1), (1.42, 2), (2.68, 1), (3.45, 2)):
                a = p.pulso(c, t)
                if 40 <= c <= 47 or len(p.melodia_en(a - .165, a + .17)) > 1:
                    continue
                apoyar(p, c, t, i, .448, .322 if i == 1 else .275, **lugar)
        if c in (5, 7, 9, 11, 20, 22, 25, 27, 29, 31, 49, 51, 53, 55):
            for t in (1., 3.):
                p.nota('palmas', c, t + .015, .18, None, .303, 'sorda',
                       dist=9.2, pan=.475, g=-2.7)
    p.mezcla.update(realce_mel=1.38, rev=.37)
    return dict(pulso=.291, agudos=-3.8, nivel_db=-3.51, punteo_db=-28.)


def componer(p):
    p.arreglo_calma = arreglo_calma
    for nombre, serie in GUION:
        acordes = serie.split('|')
        s = p.seccion(nombre, len(acordes))
        p.armonia(s, acordes)
    assert p.cursor == len(COPLAS)
    p.tempo(0, 101)
    p.tempo(0, 112, 4)
    p.tempo(10, 115, 13)
    p.tempo(18, 109, 20)
    p.tempo(22, 115, 24)
    p.tempo(30, 100, 32)
    p.tempo(35, 111, 40)
    p.tempo(42, 118, 48)
    p.tempo(55, 113, 57)
    p.tempo(57, 84, 60)
    p.rubato(.012)
    matices = (.49, .498, .531, .567,
               .641, .6, .618, .587, .658, .626, .622, .582,
               .625, .629, .643, .606, .675, .646, .669, .618,
               .498, .519, .547, .615,
               .68, .662, .63, .612, .66, .639, .647, .594,
               .483, .458, .53, .47, .517, .492, .521, .572,
               .602, .607, .628, .617, .658, .657, .673, .62,
               .727, .711, .689, .669, .719, .68, .707, .662,
               .686, .678, .605, .696)
    for c, texto in enumerate(COPLAS):
        cambio = 16 <= c <= 19
        v = matices[c]
        lugar = dict(pan=.41, dist=3.85, g=.44) if cambio else {}
        falseta(p, c, texto, v, **lugar)
        derecha(p, c, v * (.67 if c < 2 else .516 if cambio else .55), cambio)
        compas(p, c, v * (.643 if 20 <= c <= 23 else .527))
    sextas(p)
    contrabajo(p)
    banda(p)
    cuerda(p)
    p.dinamica([(0, .77), (3, .92), (4, 1.), (11, .96), (16, 1.),
                (20, .854), (23, .95), (24, 1.046), (31, 1.),
                (32, .708), (35, .747), (40, .936), (48, 1.09),
                (55, 1.058), (58, .911), (59, 1.02), (60, .84)])
