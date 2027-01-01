"""Lámina PBR original de señalización para las máquinas y equipamiento de viajeros."""
import functools
from pathlib import Path
import math
import skia
from _mob_lamina import celda, texto, rec, disco, trazo, poli, degradado, PROYECTO, MARINO, NARANJA, MORADO, TURQUESA

BLANCO = '#F5F6F5'
TINTA = '#172328'
VERDE = '#008A68'
NOCHE = '#161F22'
PLATA = '#D4D4CC'


def cartel(id, w, h, ancho, fondo=BLANCO, rug=.28):
    """La misma retícula sirve al render web y a la previsualización en Blender."""
    def pinta(f):
        @celda(id, w, h, (ancho, ancho*h/w), lam='viajeros')
        def g(H):
            H.liso(fondo, rug=rug, piel=.0003, manchas=.009, var=.005)
            H.tinta(f, alto=.012)
            H.huellas(3, .04)
        return f
    return pinta


@functools.lru_cache(None)
def logotipo(nuevo, positivo):
    ruta = Path(PROYECTO) / 'dist/red/media' / ('tenfe-2027.svg' if nuevo else 'tenfe.svg')
    svg = ruta.read_text(encoding='UTF-8')
    svg = svg.replace('href=', 'xlink:href=').replace('<svg ', '<svg xmlns:xlink="http://www.w3.org/1999/xlink" ')
    if not positivo:
        svg = svg.replace('#81005e', '#ffffff').replace('#5b064b', '#ffffff')
    datos = svg.encode()
    return skia.SVGDOM.MakeFromStream(skia.MemoryStream(datos))


def firma(c, x, y, h, nuevo=False, positivo=True):
    c.save()
    c.translate(x, y)
    c.scale(h / 90, h / 90)
    logotipo(nuevo, positivo).render(c)
    c.restore()


@cartel('valida', 144, 156, .123, '#101C28', .14)
def valida(c, w, h):
    # Mano con billete y símbolo de aproximación
    trazo(c, [(14, 53), (14, 17), (56, 17)], '#86F2AB', 3)
    trazo(c, [(130, 53), (130, 17), (88, 17)], '#86F2AB', 3)
    trazo(c, [(14, 82), (14, 118), (56, 118)], '#86F2AB', 3)
    trazo(c, [(130, 82), (130, 118), (88, 118)], '#86F2AB', 3)
    rec(c, 32, 48, 80, 46, BLANCO, 4)
    rec(c, 32, 56, 80, 8, TINTA)
    for x in range(81, 103, 6):
        rec(c, x, 72, 4, 12, TINTA)
    rec(c, 41, 79, 24, 4, TINTA)
    texto(c, 'Valide aquí', 72, 144, 15, BLANCO, ancla='c')


@cartel('aproxima', 112, 124, .096, NOCHE)
def aproxima(c, w, h):
    for i in range(4):
        r = 20 + i * 14
        trazo(c, [(29+r*math.cos(j/20), 54+r*math.sin(j/20)) for j in range(-12,13)],
              '#99E6A9', 5)
    texto(c, 'Sin contacto', 56, 113, 13, BLANCO, ancla='c')


@cartel('pasar', 90, 90, .122, '#0B1C1D', .16)
def pasar(c, w, h):
    for j in range(-7, 8):
        for i in range(-7, 8):
            b = (-2 <= j <= 6 and abs(i) < 2) or (abs(j+6-abs(i)) < 2 and abs(i) <= 6)
            disco(c, 45+5*i, 45+5*j, 2, '#4BFEBE' if b else '#1A4641')


@cartel('equipaje', 384, 78, .876, NOCHE)
def equipaje(c, w, h):
    rec(c, 0, 0, 8, h, '#6DE2C1')
    rec(c, 24, 26, 46, 34, BLANCO, 4)
    trazo(c, [(39, 31), (39, 18), (54, 18), (54, 31)], BLANCO, 4)
    for x in [32, 58]:
        rec(c, x, 26, 4, 34, NOCHE)
    texto(c, 'Control de equipajes', 91, 33, 24, BLANCO)
    texto(c, 'Baggage check', 91, 60, 19, '#A9E9D1', peso=500)
    trazo(c, [(345, 27), (355, 39), (365, 27)], BLANCO, 4)
    trazo(c, [(345, 41), (355, 53), (365, 41)], BLANCO, 4)


@cartel('monitor', 260, 182, .36, '#172838', .16)
def monitor(c, w, h):
    rec(c, 0, 0, w, 26, '#263F4B')
    texto(c, 'Equipajes', 12, 18, 15)
    for j in range(3):
        rec(c, 203 + j*14, 8, 8, 8, TURQUESA)
    for j, numero in enumerate(['01 · Acceso', '02 · Recogida']):
        y = 44 + 63*j
        rec(c, 10, y-10, w-20, 54, '#27394B', 5)
        texto(c, numero, 21, y+13, 14)
        rec(c, 22, y+23, 154+45*j, 5, '#60ECC6')
        disco(c, w-30, y+9, 6, '#60ECC6')
    texto(c, 'Servicio operativo', 11, 173, 12, TURQUESA)


@cartel('reloj', 480, 480, .78, BLANCO)
def reloj(c, w, h):
    c.save()
    c.translate(w*.5, h*.5)
    for i in range(60):
        ancho = 11 if i%5 == 0 else 4
        rec(c, -ancho/2, -227, ancho, 42 if i%5 == 0 else 19, TINTA)
        c.rotate(6)
    texto(c, 'C R O N O', 0, -89, 15, '#35434A', ancla='c')
    texto(c, 'CUARZO', 0, 115, 11, '#6A7173', ancla='c')
    c.restore()


@cartel('embarque', 488, 112, 1.15, NOCHE)
def embarque(c, w, h):
    rec(c, 0, 0, 12, h, VERDE)
    poli(c, [(52, 65), (77, 45), (102, 65), (102, 80), (77, 60), (52, 80)], BLANCO)
    rec(c, 71, 52, 12, 40, BLANCO)
    texto(c, 'Embarque', 148, 55, 44)
    texto(c, 'Boarding', 148, 89, 27, '#9EEAC6', peso=500)


@cartel('ascensor', 308, 83, .82, NOCHE)
def ascensor(c, w, h):
    rec(c, 0, 0, 6, h, '#00A877')
    texto(c, 'Ascensor', 102, 35, 29)
    texto(c, 'Lift', 102, 64, 21, '#D8E6EA')
    for x, s in [(36,1), (64,-1)]:
        trazo(c, [(x, 43+21*s), (x, 43-21*s)], BLANCO, 4)
        trazo(c, [(x-11, 43-11*s), (x, 43-22*s), (x+11, 43-11*s)], BLANCO, 4)


@cartel('pisos', 104, 286, .11, '#6E7175', .24)
def pisos(c, w, h):
    rec(c, 6, 8, w-12, 56, '#121619', 5)
    texto(c, '0', 52, 53, 46, '#FFE0B6', ancla='c')
    for i in range(2):
        y = 125 + 92*i
        for r, color in [(37,'#1A282E'), (35, '#E0E2DE'),(29,'#687476'), (27,'#D6DBD9')]:
            disco(c, 52, y, r, color)
        s = 1-2*i
        poli(c, [(38,y+7*s), (52,y-10*s), (66,y+7*s)], '#283239')


@cartel('pasamanos', 128, 180, .11, '#476177')
def pasamanos(c, w, h):
    for i in range(2):
        x, y = 64, 46+i*86
        disco(c, x, y, 35, '#246497')
        disco(c, x, y-17, 7, BLANCO)
        trazo(c, [(x, y-9), (x, y+7), (x+13*i, y+21)], BLANCO, 6)
        trazo(c, [(x, y+5), (x-10, y+22)], BLANCO, 5)
        trazo(c, [(x+19, y-5), (x+6, y-3), (x-16, y+5)], BLANCO, 5)
        trazo(c, [(x+21, y-19), (x+21, y+20)], BLANCO, 3)


def expendedora(marca, nuevo=False, rodalies=False):
    base = NARANJA if rodalies else MARINO if nuevo else MORADO
    @cartel(marca+'-marca', 512, 132, .82, base)
    def mar(c, w, h):
        if rodalies:
            rec(c, 19, 17, 95, 98, BLANCO, 16)
            texto(c, 'R', 66, 94, 78, NARANJA, peso=800, ancla='c')
            texto(c, 'Retardies', 138, 85, 59, BLANCO, maximo=360)
        else:
            firma(c, 17, 31, 63, nuevo, False)
            texto(c, 'Billetes', 485, 63, 35, BLANCO, ancla='d')
            texto(c, 'Tickets', 485, 95, 24, TURQUESA if nuevo else BLANCO, peso=500, ancla='d')
            if nuevo:
                rec(c, 0, 125, w*.77, 7, TURQUESA)
                rec(c, w*.77, 125, w*.23, 7, NARANJA)

    @cartel(marca+'-pantalla', 468, 326, .445, '#E5EBEF', .15)
    def pan(c, w, h):
        ca = rodalies
        rec(c, 0, 0, w, 49, base)
        texto(c, 'Retardies de Catalunya' if ca else 'Venta y recogida de billetes', 21, 33, 19)
        texto(c, 'CA' if ca else 'ES', 439, 32, 18, BLANCO, ancla='d')
        texto(c, 'Com et podem ajudar?' if ca else '¿En qué podemos ayudarte?', 21, 89, 24, TINTA)
        for i, t in enumerate(('Comprar bitllets', 'Títols de transport', 'Recollir bitllets', 'Informació')
                              if ca else ('Comprar billetes', 'Ida y vuelta', 'Recoger billetes', 'Información')):
            x, y = 19 + i%2*220, 111 + i//2*74
            rec(c, x, y, 207, 63, '#FFFFFF', 7)
            rec(c, x, y, 7, 63, base, 3)
            texto(c, t, x+20, y+38, 17, base, maximo=152)
            trazo(c, [(x+184, y+26), (x+191, y+32), (x+184, y+38)], base, 2.5)
        rec(c, 0, 279, w, 47, '#273946')
        texto(c, 'Català      Español      English      Français', 19, 308, 16, BLANCO)
        disco(c, w-28, 302, 15, BLANCO)
        texto(c, '?', w-28, 309, 19, base, ancla='c')


for _m in ('antes', 'nueva', 'rodalies'):
    expendedora(_m, _m == 'nueva', _m == 'rodalies')


@cartel('recogida', 264, 43, .40, NOCHE)
def recogida(c, w, h):
    texto(c, 'Retire su billete', 15, 29, 21)
    poli(c, [(226, 17), (249, 17), (237, 29)], TURQUESA)


@cartel('tarjeta', 180, 39, .142, NOCHE)
def tarjeta(c, w, h):
    texto(c, 'Tarjeta · Card', 90, 27, 21, BLANCO, ancla='c')


@cartel('servicio', 206, 75, .21, BLANCO)
def servicio(c, w, h):
    texto(c, 'Atención al viajero', 10, 29, 19, TINTA)
    texto(c, 'Customer service', 10, 55, 16, TINTA, peso=500)


@cartel('panel', 312, 192, .33, '#F1ECD5', .15)
def panel(c, w, h):
    rec(c, 0, 0, w, 32, MARINO)
    texto(c, 'Servicio al viajero', 10, 24, 19, BLANCO)
    for i in range(6):
        y=41+i*24
        rec(c, 8, y, 296, 22, '#FBFBFB' if i%2 else '#F1F1F1')
        for x, ww in [(19,52), (93,76), (190,22), (245,43)]:
            rec(c, x, y+8, ww-2*i, 5, '#97A0A3')
    rec(c, 8, 175, 296, 12, VERDE)


@cartel('informacion', 220, 270, .28, NOCHE)
def informacion(c, w, h):
    disco(c, 110, 97, 78, BLANCO)
    texto(c, 'i', 111, 144, 127, NOCHE, ancla='c', peso=800)
    texto(c, 'Información', 110, 219, 26, BLANCO, ancla='c')
    texto(c, 'Information', 110, 248, 19, '#B1E2D6', ancla='c')



@cartel('pictos',280,55,.38,'#294761')
def precaucion(c,w,h):
    for i in range(4):
        x=33+i*71
        disco(c,x,27,24,BLANCO)
        disco(c,x,27,22,'#24577D')
        if i%2==0:
            disco(c,x,18,4,BLANCO)
            trazo(c, [(x,24),(x,32),(x+6,39)], BLANCO,4)
            trazo(c, [(x,32),(x-7,39)], BLANCO,3)
            trazo(c, [(x+10,23),(x,25),(x-10,32)], BLANCO,4)
            trazo(c, [(x+13,18),(x+13,39)], BLANCO,2)
        else:
            rec(c,x-10,24,20,13,BLANCO,2)
            trazo(c, [(x-4,24),(x-4,18),(x+4,18),(x+4,24)], BLANCO,2)
            for s in (-1,1):
                disco(c,x+s*7,39,2,BLANCO)


@celda('estrias',640,176,(1,.4),lam='viajeros')
def estrias(H):
    import numpy as np
    H.liso('#B9BCC1', rug=.36, metal=.75, piel=.012)
    fila = (np.arange(H.w)[None,:] % 5) < 2
    H.z -= fila * 1.15
    H.c *= 1 - fila[...,None] * .48
    H.r += fila * .11
    H.o -= fila * .33
    H.roces(11,largo=.14,ang=1.57)


if __name__ == '__main__':
    from _mob_lamina import pintar
    pintar('viajeros')
