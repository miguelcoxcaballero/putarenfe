"""Piezas de arquitectura de los vestíbulos de viajeros, en metros.

Son acabados e interpretaciones del espacio público. Las plantas y cotas de los
edificios se definen en los respectivos guiones. Los mecanismos de circulación,
sus movimientos y la información de horarios se resuelven en el visor.
"""
import math
import os

import numpy as np
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import taller_est as T
import ferroviaria as F


def materiales():
    T.material_propio('nogal', 'madera', color=[.66, .40, .25], rug=[.24, .45],
                      losa=[.19, 3.2], junta=.004, rejunte=[.047, .015, .01], tono_losa=.10)
    T.material_propio('coral', 'acero-pintado', color=[.50, .031, .022],
                      rug=[.23, .42], metal=.22)
    T.material_propio('roble', 'madera', color=[1.29, 1.20, .97], rug=[.26, .5],
                      losa=[.16, 2.4], junta=.003, rejunte=[.14, .066, .035], tono_losa=.093)
    T.material_propio('antracita', 'acero-pintado', color=[.043, .048, .049],
                      rug=[.27, .49], metal=.4)
    T.material_propio('frente-local', 'vidrio', color=[.81, .94, .94], opacidad=.145,
                      transmite=.84, rug=[.024, .065], media=[.26, .32, .33])
    T.material_propio('senaletica', 'acero-pintado', color=[.012, .032, .077],
                      rug=[.2, .34], metal=.09)
    T.material_propio('banda-ambar', 'pintura', color=[.94, .53, .048], rug=[.3, .5])
    T.material_propio('opalo', 'lampara', color=[.95, .97, .98], brillo=2.4)


def referencia(ident, nombre, ojo, mira, fov, foto, ruta=None, **datos):
    """El nombre de archivo sirve solamente para los cotejos locales en Blender."""
    k = T.E.codigo
    if foto.startswith('File:'):
        foto = 'https://commons.wikimedia.org/wiki/' + foto.replace(' ', '_')
    local = os.path.join(T.QA, k, 'fotos', (ruta or ident) + '.jpg')
    T.vista(ident, nombre, ojo, mira, fov, foto, local, **datos)


def cotas(cifras, fuente, nota):
    for n, real, modelo, *extra in cifras:
        T.medida(n, real, modelo, fuente, extra[0] if extra else nota)


def placa(cadena, x, y, z, w, h=.46, giro=0, fondo='indicador-via', letra='tipografia',
          techo=None, pie=False, doble=False, detalle=2):
    """Cajón con frente rotulado, anclaje mural, tirantes o pies. Y es el borde inferior."""
    with T.marco(x, z, giro, y):
        m = T.Malla(fondo)
        m.caja(-w/2, w/2, 0, h, -.053, .053, .008)
        m.mat = letra
        for s in (-1, 1) if doble else (1,):
            hletra = min(.437*h, (w-.32)/max(.4, len(cadena)*.96))
            F.texto(m, cadena, 0, (h-hletra)*.5, s*.055, hletra,
                    giro=0 if s > 0 else 180, resolucion=detalle)
        m.mat = 'acero-inox'
        for s in (-1, 1):
            u = s*w*.365
            if techo and techo > y+h+.03:
                T.barra(m, (u, h, 0), (u, techo-y, 0), 'tubo24:6')
            if pie:
                m.caja(u-.04, u+.04, -y, 0, -.045, .045, .007)
        return m.objeto('señal · ' + cadena, luz=0)


def panel(nivel, x, y, z, ancho=5.5, giro=0, uso='salidas', reloj=False,
          suelo=None, techo=None):
    """Panel informativo y bastidor real. Y es el anclaje superior."""
    with T.capa(nivel=nivel, parte='services'), T.marco(x, z, giro):
        m = T.Malla('antracita')
        m.caja(-ancho/2, ancho/2, y, y+.06, -.025, .025, .006)
        for s in (-1, 1):
            u = s*(ancho/2-.113)
            if suelo is not None:
                m.caja(u-.035, u+.035, suelo, y, -.035, .035, .006)
                m.caja(u-.11, u+.11, suelo, suelo+.012, -.11, .11, .003)
            if techo is not None and techo > y+.08:
                T.barra(m, (u*.72, y+.05, 0), (u*.72, techo, 0), 'tubo56:8')
            m.mat = 'antracita'
        m.objeto('pórtico de teleindicadores', luz=0)
        n = max(1, int((ancho-.46-(1. if reloj else 0))/3.35))
        for j in range(n):
            u = (j-(n-1)/2)*3.35-(.52 if reloj else 0)
            T.objeto('teleindicador', nivel, u, y, 0., uso=uso, pagina=j)
        if reloj:
            T.objeto('reloj-doble', nivel, n*3.35/2+.1, y, 0.)


def puerta(nivel, x, y, z, ancho=2.8, alto=2.4, giro=0, mat='acero-inox', vidrio='frente-local'):
    """Cancel de dos hojas de vidrio en su hueco libre, preparado para el visor."""
    with T.capa(nivel=nivel, parte='services'), T.marco(x, z, giro, y):
        i = T.movil('puerta', nivel, 0, 0, 0, 0, ancho=ancho, alto=alto, hojas=2)
        w = ancho/2
        f = T.Malla(mat)
        f.caja(-w-.055, w+.055, alto-.018, alto+.171, -.081, .081, .01)
        for s, clave in ((-1, 'hoja-izq'), (1, 'hoja-der')):
            f.caja(s*w, s*(w+.055), 0, alto-.018, -.08, .08, .008)
            a, b = (-w, -.004) if s < 0 else (.004, w)
            m = T.Malla(mat)
            for u in (a+.024, b-.024):
                m.caja(u-.024, u+.024, .008, alto-.023, .04, .097)
            for lo, hi in ((.01, .115), (alto-.081, alto-.027), (.983, 1.003), (1.29, 1.312)):
                m.caja(a+.048, b-.048, lo, hi, .048, .089)
            m.mat = vidrio
            m.cara([(a+.048, .11, .069), (b-.048, .11, .069),
                    (b-.048, alto-.065, .069), (a+.048, alto-.065, .069)])
            for o in m.objeto('hoja de vidrio', movil=i, luz=0):
                o['pieza'] = clave
        f.objeto('guía de cancel', luz=0)


def reloj(nivel, x, y, z, radio, giro=0, aro='bronce', fondo='tipografia',
          agujas='antracita', romano=False, numerado=True, segundero=False):
    """Esfera orientada hacia +Z, con minutería, aro moldurado y manecillas móviles."""
    with T.marco(x, z, giro, y):
        r = radio
        m = T.Malla(aro)
        aros = ((.85, .11), (.90, .146), (.94, .119), (.944, .107),
                (.974, .107), (1., .083), (1., -.055))
        for (u, p), (v, q) in zip(aros, aros[1:]):
            m.rejilla(lambda t, s: (math.cos(t*math.tau)*(u+(v-u)*s)*r,
                                    math.sin(t*math.tau)*(u+(v-u)*s)*r, (p+(q-p)*s)*r),
                      64, 1)
        m.mat = fondo
        m.cara([(r*.877*math.cos(a), r*.877*math.sin(a), r*.042)
                for a in np.linspace(0, math.tau, 64, endpoint=False)])
        m.mat = aro
        m.rejilla(lambda t, s: (.855*r*math.cos(t*math.tau), .855*r*math.sin(t*math.tau),
                                (.042+s*.069)*r), 64, 1)
        m.mat = agujas
        for j in range(60):
            a = math.tau*j/60
            sa, ca = math.sin(a), math.cos(a)
            def p(u, v):
                return (r*(sa*v+ca*u), r*(ca*v-sa*u), r*.045)
            w, l = (.013, .73) if j%5 == 0 else (.005, .785)
            m.cara([p(-w, l), p(w, l), p(w, .83), p(-w, .83)])
            if numerado and not j%5:
                num = (('XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII',
                        'IX', 'X', 'XI')[j//5] if romano else str(j//5 or 12))
                F.texto(m, num, sa*r*.60, (ca*.60-.077)*r, r*.047,
                        .154*r, serif=romano)
        m.objeto('esfera y aro de reloj', nivel=nivel, luz=0)
        i = T.movil('reloj', nivel, 0, 0, 0, diametro=r*2., montado=True)
        for j, (nombre, largo, ancho) in enumerate((('hora', .46, .027),
                                                     ('minuto', .73, .018),
                                                     ('segundo', .77, .008))):
            if j == 2 and not segundero:
                break
            a = T.Malla('coral' if j == 2 else agujas)
            d = r*(.055+j*.012)
            a.cara([(u*r, v*r, d) for u, v in ((-ancho, -.13), (ancho, -.13),
                                                (ancho, largo-.052), (0, largo),
                                                (-ancho, largo-.052))])
            if not j:
                a.cara([(r*.048*math.cos(k), r*.048*math.sin(k), r*.094)
                        for k in np.linspace(0, math.tau, 18, endpoint=False)])
            for o in a.objeto('aguja ' + nombre, nivel=nivel, movil=i, luz=0):
                o['pieza'] = 'aguja-' + nombre


def sillas(sitios, tono='nogal', pie='antracita'):
    """Mesas de café de pie central con dos sillas de respaldo curvo."""
    if not sitios:
        return
    m = T.Malla(pie)
    m.torno([(0., .005), (.28, .005), (.28, .02), (.25, .038),
             (.051, .067), (.049, .67), (.10, .71)], n=12)
    m.mat = tono
    m.torno([(0., .704), (.365, .704), (.381, .716), (.381, .746),
             (.373, .754), (0., .754)], n=24)
    for s in (-1, 1):
        cx = s*.587
        m.mat = pie
        for p in (-1, 1):
            for q in (-1, 1):
                T.barra(m, (cx+p*.21, .005, q*.202), (cx+p*.148, .425, q*.154), 'tubo24:6')
        m.mat = tono
        m.caja(cx-.204, cx+.204, .421, .46, -.211, .211, .011)
        m.extruir([(-.012, 0), (.012, 0), (.021, .348), (-.005, .348)],
                  [(cx+s*.2, .445, -.201), (cx+s*.239, .445, 0), (cx+s*.2, .445, .201)])
    m.mat = 'ceramica'
    m.torno([(0., .754), (.034, .754), (.044, .825), (.037, .827),
             (.032, .805), (0., .805)], -.17, .097, 9)
    T.repetir(m.objeto('mesas de cafetería', luz=0), sitios)


def vitrina(sitios, tono='nogal', producto='prensa'):
    """Módulo de tienda de 1,20 m con remetido, anaqueles, libros o botellas."""
    if not sitios:
        return
    m = T.Malla(tono)
    m.caja(-.60, .60, .02, 2.04, -.24, -.195)
    for u in (-.579, .579):
        m.caja(u-.021, u+.021, .01, 2.04, -.195, .226)
    paleta = ('tipografia', 'coral', 'indicador-via', 'banda-ambar', 'senaletica')
    for j in range(6):
        y = .1+.373*j
        m.mat = tono
        m.caja(-.558, .558, y, y+.034, -.195, .217)
        if j == 5:
            continue
        if producto == 'prensa':
            for k in range(10):
                u = -.53+k*.103
                m.mat = paleta[(k*k+j+(j*k)%3)%len(paleta)]
                m.caja(u, u+.092, y+.034, y+.262+((j*7+k*9)%5)*.016, -.135, .125, 0,
                       '-y -z')
        else:
            for k in range(7):
                u = -.46+k*.151
                m.mat = paleta[(j+3*k)%len(paleta)]
                m.torno([(.046, y+.034), (.046, y+.201), (.019, y+.24),
                         (.018, y+.27), (0., y+.27)], u, .088, 6)
    T.repetir(m.objeto('vitrina de ' + producto, luz=0), sitios)


def barra_cafe(x, y, z, w=5.4, giro=0, mat='roble'):
    """Mostrador revestido en listones, encimera, vitrina y cafetera de dos grupos."""
    with T.marco(x, z, giro, y):
        m = T.Malla('antracita')
        m.caja(-w/2+.08, w/2-.08, 0., .16, -.33, .33, .014, '-y')
        m.mat = mat
        m.caja(-w/2, w/2, .16, 1.02, -.39, .39, .012, '-y')
        m.mat = 'nogal'
        for u in np.arange(-w/2+.06, w/2-.025, .097):
            m.caja(u-.009, u+.009, .18, 1., .39, .41, 0, '-z')
        m.mat = 'marmol-blanco'
        m.caja(-w/2-.04, w/2+.04, 1.02, 1.086, -.43, .43, .012)
        m.mat = 'acero-inox'
        x0, x1 = -w/2+.08, -.22
        for a in (x0, x1):
            m.caja(a, a+.032, 1.086, 1.55, .28, .313)
            m.caja(a, a+.032, 1.086, 1.55, -.147, -.115)
        m.caja(x0, x1+.032, 1.548, 1.58, -.147, .313, .007)
        m.caja(x0, x1+.032, 1.29, 1.31, -.127, .292)
        m.mat = 'frente-local'
        m.cara([(x0, 1.086, .31), (x1, 1.086, .31), (x1, 1.55, .31), (x0, 1.55, .31)])
        m.mat = 'banda-ambar'
        for u in np.arange(x0+.16, x1-.10, .252):
            for yy in (1.09, 1.31):
                m.torno([(.071, yy), (.104, yy+.047), (.073, yy+.085),
                         (0., yy+.096)], u, .081, 7)
        m.mat = 'acero-inox'
        m.caja(.22, 1.16, 1.084, 1.49, -.008, .294, .015)
        m.caja(.22, 1.16, 1.43, 1.535, -.25, .28, .018)
        m.caja(.22, 1.16, 1.084, 1.122, -.278, .242, .012)
        for u in (.415, .942):
            m.torno([(.05, 1.32), (.066, 1.34), (.066, 1.43)], u, -.124, 9)
        m.mat = 'ceramica'
        for k in range(6):
            u = .27+.144*k
            m.torno([(.044, 1.535), (.044, 1.576), (.036, 1.621),
                     (0., 1.621)], u, .05, 8)
        m.objeto('barra de café y expositor', luz=0)


def espera(nivel, x, y, z, filas=2, columnas=3, giro=0, paso=2.5):
    """Pares de filas de bancos con un pasillo al fondo."""
    with T.capa(nivel=nivel, parte='services'), T.marco(x, z, giro, y):
        for j in range(filas):
            for i in range(columnas):
                u = (i-(columnas-1)/2)*paso
                v = (j-(filas-1)/2)*1.58
                T.objeto('banco-vestibulo', nivel, u, 0., v)
        T.objeto('papelera', nivel, columnas*paso*.5+.32, 0., 0.)


def locales(nivel, posiciones, h=3.35, pared='marmol-crema', acabado='roble'):
    """Frentes de locales sobre la alineación indicada, sin alterar sus parcelas.

    Cada entrada es (nombre, tipo, x, z, longitud, fondo, giro). El punto está
    centrado en la fachada. El mostrador queda detrás del frente (+Z hacia fuera).
    """
    sillas_cafe, vitrinas, bebidas = [], [], []
    y = T.E.y(nivel)
    with T.capa(nivel=nivel, parte='services'):
        for nombre, tipo, x, z, w, d, giro in posiciones:
            if w < 1.7 or d < .65:
                continue
            c, s = math.cos(math.radians(giro)), math.sin(math.radians(giro))
            def sitio(u, v, r=0):
                return x+u*c+v*s, y, z-u*s+v*c, giro+r
            with T.marco(x, z, giro, y):
                lado = w/2
                muro, marco = T.Malla(pared), T.Malla('antracita')
                muro.caja(-lado, lado, 0., h, -d, -d+.11, 0, '-y')
                for t in (-1, 1):
                    muro.caja(t*(lado-.1), t*lado, 0., h, -d+.11, .01, 0, '-y')
                muro.caja(-lado+.10, lado-.10, h-.20, h, -d+.11, 0)
                cota = h-.79
                marco.caja(-lado+.10, lado-.10, cota, h-.2, -.22, .075, .016)
                hueco = min(1.7, w*.28)
                for t in (-1, 1):
                    iz, dr = sorted((t*hueco*.5, t*(lado-.1)))
                    n = max(1, round((dr-iz)/1.37))
                    for u in np.linspace(iz, dr, n+1):
                        marco.caja(u-.027, u+.027, 0., cota, -.053, .053, 0, '-y')
                    marco.caja(iz, dr, 0., .085, -.05, .05)
                    marco.mat = 'frente-local'
                    marco.cara([(iz, .071, 0), (dr, .071, 0), (dr, cota, 0), (iz, cota, 0)])
                    marco.mat = 'antracita'
                marco.mat = 'opalo'
                if nombre:
                    alto = min(.265, (w-.75)/max(1., len(nombre)*.92))
                    F.texto(marco, nombre, 0., cota+(.57-alto)/2, .081, alto)
                marco.mat = 'lampara'
                for v in np.arange(-.50, -d+.28, -.9):
                    marco.caja(-lado+.28, lado-.28, h-.244, h-.20, v-.043, v+.043, 0, '+y')
                muro.objeto('cerramiento de local · '+tipo, luz=2)
                marco.objeto('escaparate · '+tipo, luz=0)
                T.luz_panel(0., h-.26, -d*.49, w*.7, d*.41, lm=min(22000., w*d*490),
                            color=(1., .78, .54))
                if tipo == 'cafe' and w > 3.45 and d > 2.22:
                    barra_cafe(0., 0., -1.32, min(5.5, w-.7), mat=acabado)
                    bebidas.extend(sitio(u, -d+.37) for u in np.arange(-lado+.8, lado-.68, 1.25))
                    if d > 5.3:
                        sillas_cafe.extend(sitio(u, -3.48) for u in np.arange(-lado+1.25, lado-.96, 2.25))
                elif tipo == 'retail' and d > 1.2:
                    vitrinas.extend(sitio(u, -d+.38) for u in np.arange(-lado+.8, lado-.66, 1.28))
                    if d > 3.25 and w > 5:
                        for t in (-1, 1):
                            vitrinas.append(sitio(t*(lado-1.05), -1.68))
                elif tipo in ('info', 'ticket') and d >= 1.4:
                    for u in np.arange(-lado+1.25, lado-1., 2.2):
                        T.objeto('mostrador-info', nivel, u, 0, -.77)
        vitrina(vitrinas)
        vitrina(bebidas, producto='bebidas')
        sillas(sillas_cafe, acabado)
