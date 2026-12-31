"""Demostración del motor: tutti, dúo íntimo de piano y chelo, pizzicato con madera y crescendo de percusión.

No es una pieza del juego. Sirve de ejemplo de la API y de banco de pruebas (usa la melodía de «Primera salida»).
"""
META = dict(id='demo', titulo='Demostración de la orquesta', familia='red', animo='any', bpm=80, compas=4, original='primera', descripcion='Banco de pruebas del motor orquestal')


def componer(p):
    p.rubato(.012)
    # ---- 1. Tutti: melodía B en violines, con las trompas una octava abajo
    s = p.seccion('tutti', 8); p.armonia(s, p.B.acordes)
    p.colocar('B', s, 'violines1', 0, 'f'); p.colocar('B', s, 'violines2', -1, 'mf'); p.colocar('B', s, 'trompas', -2, 'mf'); p.colocar('B', s, 'flauta', 0, 'mf')
    p.colchon(s, 8, [('chelos', (45, 57)), ('violas', (52, 64)), ('violas', (57, 69))], 'mf'); p.colchon(s, 8, 'trombones', 'mp', escalonado=0)
    p.bajo('contrabajos', s, 8, 'dos', 'mf'); p.bajo('tuba', s, 8, 'largo', 'mp', lo=33)
    p.arpegio('arpa', s, 8, .5, 'ola', 50, 86, 'mf')
    p.plato_crece(s, 3.5, 'mf') if False else p.nota('platos', s, 0, 4, None, 'mf', 'normal')
    for c, n in ((0, 'B2'), (4, 'B2'), (7, 'A2')): p.nota('timbales', s + c, 0, 2, n, 'mf', 'normal')
    p.redoble('timbales', s + 7, 2, 2, 'f', .2, 'A2'); p.ritardando(s + 7, s + 8, .82)
    # ---- 2. Íntimo: piano solo y chelo
    s = p.seccion('íntimo', 8); p.armonia(s, p.A.acordes)
    p.colocar('A', s, 'chelo_solo', -2, 'mp'); p.arpegio('piano', s, 8, .5, 'manos', 38, 74, 'p'); p.colchon(s + 4, 4, 'cuerda_aguda', 'pp', escalonado=1.)
    # ---- 3. Pizzicato con madera
    s = p.seccion('pizzicato', 8); p.armonia(s, p.A.acordes); p.tempo(s, 92)
    p.colocar('A', s, 'oboe', 0, 'mf', hasta=4); p.colocar('A', s + 4, 'clarinete', 0, 'mf', desde=4); p.terceras('A', s + 4, 'flauta2', 0, 3, 'p', desde=4)
    p.ostinato('chelos', s, 8, '1.5.3.5.', 'mp', 'pizz'); p.ostinato('violas', s, 8, '..3.5.3.', 'p', 'pizz', lo=55); p.ostinato('violines2', s, 8, '...5...3', 'p', 'pizz', lo=64)
    p.bajo('contrabajos', s, 8, 'dos', 'mp', art='pizz'); p.contracanto('fagot', s, 8, 'p', (45, 62)); p.golpes('triangulo', s, 8, 'x...|....', 'p'); p.golpes('shaker', s, 8, '.f.x.f.x', 'p', 'abajo')
    # ---- 4. Percusión y final
    s = p.seccion('final', 5); p.armonia(s, ['Gmaj9', 'Em9', 'Asus4 A', 'Dmaj9', 'Dmaj9'])
    p.ostinato('violines2', s, 3, '58538535', 'mf', 'spic', lo=62); p.ostinato('violas', s, 3, '15835815', 'mf', 'spic', lo=50); p.ostinato('chelos', s, 3, '1.1.5.1.', 'f', 'spic'); p.bajo('contrabajos', s, 3, 'dos', 'f')
    p.golpes('caja', s, 3, 'x.fox.of x.fox.of', 'mp', 'marcial', paso=.25); p.golpes('bombo', s, 3, 'X..x|X...', 'mf'); p.colchon(s, 3, 'trompas', 'mf', expr='cresc')
    p.redoble('timbales', s + 2, 0, 4, 'ff', .25, 'A2'); p.plato_crece(s + 3, 4, 'f'); p.acorde_tutti(s + 3, 0, 6, 'ff', cifra='D'); p.nota('timbales', s + 3, 0, 3, 'D3', 'ff', 'normal'); p.glissando('arpa', s + 2, 3, 1, 'D3', 'D6', 'f')
    p.dinamica([(s, .8), (s + 3, 1.05), (s + 5, .95)]); p.ritardando(s + 2.4, s + 3, .8)
