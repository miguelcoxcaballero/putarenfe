"""Infraestructura común en metros del plano. No desplaza ejes ni puntos de parada.

Las escenas llaman a estos constructores desde su nivel de circulación. Las vías
mantienen la cota del simulador, también en las terminales con varios anchos.
Cambian con el edificio las luces de las ménsulas, el tipo de vía y el pavimento.
"""
from collections import defaultdict
import math
import os

import numpy as np
from shapely import set_precision
from shapely.geometry import Polygon, box
from shapely.ops import unary_union

import taller_est as T


def partes(pol):
    """Contornos simples con sus patios. Evita vértices soldados en Blender."""
    if pol.is_empty:
        return
    q = set_precision(pol, .001).simplify(.0005)
    if q.is_empty:
        return
    if q.geom_type == 'Polygon':
        if q.area > .0001:
            yield list(q.exterior.coords)[:-1], [list(h.coords)[:-1] for h in q.interiors]
    elif hasattr(q, 'geoms'):
        for r in q.geoms:
            if r.geom_type in ('Polygon', 'MultiPolygon'):
                yield from partes(r)


def rec(r, margen=0):
    """Rectángulo de la ficha en el sistema del juego, con el giro de la ficha."""
    x, z = r['x'], r['z']
    w, d = r['w'] / 2 + margen, r['d'] / 2 + margen
    a = math.radians(r.get('angle', 0))
    c, s = math.cos(a), math.sin(a)
    return Polygon([(x + i*c + j*s, z - i*s + j*c)
                    for i, j in ((-w, -d), (w, -d), (w, d), (-w, d))])


def pasos(nivel, margen=.035):
    """Solo las circulaciones que llegan desde una planta inferior abren el suelo."""
    return unary_union([rec(f, margen) for f in T.E.elementos
                        if f.get('to') == nivel and f['kind'] in ('stairs', 'lift', 'escalator')
                        and T.E.y(f['level']) < T.E.y(nivel)])


def pavimento(pol, y, mat, nombre, luz=4, arriba=True, giro=0):
    m = T.Malla(mat)
    for c, h in partes(pol):
        m.tapa(c, y, arriba, h)
    return m.objeto(nombre, luz=luz, uv_giro=giro) if m.F else T.Grupo()


def losa(pol, y, canto, mat='hormigon', sup='granito', inf='techo-placa',
         nombre='forjado', luz=4):
    m = T.Malla(mat)
    for c, h in partes(pol):
        m.prisma(c, y-canto, y, h, sin='-y +y')
        if sup:
            m.mat = sup
            m.tapa(c, y, True, h)
        if inf:
            m.mat = inf
            m.tapa(c, y-canto, False, h)
        m.mat = mat
    return m.objeto(nombre, luz=luz) if m.F else T.Grupo()


def texto(m, cadena, x, y, z, alto, ancho=None, giro=0, extrude=0., serif=False,
          fino=False, tracking=1., resolucion=2):
    """Letras de relieve o serigrafiadas, centradas en X con línea base en Y.

    La geometría tipográfica se incorpora a la malla de la pieza, de modo que
    una placa de vía o una marquesina rotulada se pueda instanciar completa.
    El frente mira a +Z. Alto corresponde a las mayúsculas sin acentos.
    """
    if not cadena:
        return
    from parodia import rotulo
    cadena, alto, y = rotulo(cadena, alto, ancho, y)
    bpy = T.bpy
    cu = bpy.data.curves.new('rótulo', 'FONT')
    if serif:
        path, cuerpo, k = os.path.join('/usr/share/fonts/truetype/dejavu', 'DejaVuSerif' + ('' if fino else '-Bold') + '.ttf'), alto/.729, None
    else:
        import tipos
        path, cuerpo, k = tipos.elige(cadena, alto, ancho, 480 if fino else 680, tracking)
    if os.path.isfile(path):
        cu.font = bpy.data.fonts.load(path, check_existing=True)
    cu.body, cu.size, cu.extrude = cadena, cuerpo, extrude/2
    cu.space_character = tracking
    cu.resolution_u = resolucion
    obj = bpy.data.objects.new('rótulo', cu)
    try:
        me = obj.to_mesh()
        if not len(me.vertices):
            return
        coords = np.array([v.co[:] for v in me.vertices])
        cx = .5*(coords[:, 0].max() + coords[:, 0].min())
        w = np.ptp(coords[:, 0])
        if k is None:
            k = ancho / w if ancho and w else 1.
        a = math.radians(giro)
        c, s = math.cos(a), math.sin(a)
        pos = np.array([(x + c*(u-cx)*k + s*d, y+v, z - s*(u-cx)*k + c*d)
                        for u, v, d in coords])
        # Las curvas de tamaño pequeño pueden compartir dos vértices tras
        # cuantizar. Se descartan exclusivamente esos triángulos sin área.
        idx = len(m.V)
        m.V.extend(map(tuple, pos))
        weld = np.round(pos*2e4).astype(np.int64)
        for f in me.polygons:
            if len({tuple(weld[i]) for i in f.vertices}) == len(f.vertices):
                m._f(tuple(idx + i for i in f.vertices))
    finally:
        obj.to_mesh_clear()
        bpy.data.objects.remove(obj)
        bpy.data.curves.remove(cu)


def materiales():
    T.material_propio('indicador-via', 'acero-pintado', color=[.008, .053, .055],
                      media=[.008, .053, .055], rug=[.26, .38])
    T.material_propio('tipografia', 'pintura', color=[.93, .95, .96],
                      media=[.93, .95, .96], rug=[.36, .44], metal=0)
    T.material_propio('poste-via', 'acero-pintado', color=[.12, .14, .15],
                      media=[.12, .14, .15], rug=[.33, .58], metal=.52)
    T.material_propio('linea-via', 'pintura-vial', color=[.93, .59, .018],
                      media=[.93, .59, .018])
    T.material_propio('cobre-via', 'acero-pintado', color=[.095, .070, .056],
                      media=[.095, .070, .056], rug=[.25, .48], metal=.74)
    T.material_propio('basalto-via', 'granito', color=[.44, .45, .48],
                      media=[.14, .15, .16], losa=[.9, .45], junta=.006, rug=[.26, .55])


def zona_anden(a):
    """Ajustes de los vuelos laterales sin cambiar ningún eje ni boca de escaleras."""
    g = rec(a)
    e = T.E
    ids = list(map(str, a['tracks']))
    if e.codigo == '65000' and ids == ['6', '7']:
        # El borde de la ampliación da a la vía corta 7 a partir de sus topes.
        g = g.union(box(-22.42, -30.8, a['x'], 126))
    if e.codigo == '03216' and ids == ['8']:
        g = g.difference(box(0., -24.4, 49.78, 300.))
    return g


def andenes(nivel, suelo='granito', borde='granito-liso', ancho=.91, marca=True,
            recorte=None, tactil=True, base='hormigon', acepta=None, linea='linea-via'):
    """Andenes, vuelos, losas de borde, bandas de botones y línea de seguridad.

    Los pozos se recortan también en el pavimento podotáctil cuando un andén
    estrecho no deja hueco completo entre las dos bandas.
    """
    e, y = T.E, T.E.y(nivel)
    holes = pasos(nivel, .012)
    with T.capa(nivel=nivel, parte='rails'):
        for a in e.andenes:
            if a['level'] != nivel or (acepta and not acepta(a)):
                continue
            g = zona_anden(a)
            if recorte is not None:
                g = g.difference(recorte)
            g = g.difference(holes)
            if not g.area:
                continue
            # Los extremos de cabecera se pavimentan con la misma losa.
            x0, z0, x1, z1 = g.bounds
            lados = {-1 if e.vias[str(i)]['x'] < a['x'] else 1 for i in a['tracks']}
            costado = T.Malla(base)
            for c, h in partes(g):
                costado.prisma(c, y-.265, y, h, sin='-y +y')
                costado.tapa(c, y-.265, False, h)
            for c, h in partes(g.buffer(-.115, join_style=2)):
                costado.prisma(c, y-1.08, y-.265, h, sin='-y +y')
            costado.objeto('vuelos y zócalos de andén', luz=2, uv_giro=90)
            franjas = []
            for s in lados:
                # Dos tramos con distinto ancho son frecuentes en las colas.
                for c, _ in partes(g):
                    for (x, za), (nx, zb) in zip(c, c[1:]+c[:1]):
                        if abs(x-nx) > .005 or abs(za-zb) < .1 or s*(x-a['x']) < a['w']/2-.01:
                            continue
                        q0, q1 = sorted((za, zb))
                        def banda(u, v):
                            return box(x-s*u, q0, x-s*v, q1).intersection(g)
                        franjas.append(banda(0., ancho))
                        if tactil:
                            pavimento(banda(ancho-.415, ancho-.015), y+.005, tactil if isinstance(tactil, str) else 'podotactil',
                                      'banda de botones', luz=0, giro=90)
                        if marca:
                            pavimento(banda(ancho+.015, ancho+.115), y+.004, linea,
                                      'línea de seguridad', luz=0)
            cantos = unary_union(franjas)
            pavimento(cantos, y, borde, 'losa de borde', giro=90)
            pavimento(g.difference(cantos), y, suelo, 'pavimento de andén', giro=90)


def ejes_carril(t):
    ancho = t.get('gauge') or (1435 if t.get('type') == 'av' else 1668)
    ancho = ancho/1000 if ancho > 10 else ancho
    ejes = [-ancho/2-.036, ancho/2+.036]
    for g in t.get('gauges', []):
        a = g/1000 if g > 10 else g
        if abs(a-ancho) > .01:
            ejes.append(ejes[0]+a+.072)
    return ejes


def traviesas(ejes, placa, simple, sitios):
    """Bloques de 16 pasos para no enviar decenas de miles de matrices a la GPU."""
    if not sitios:
        return
    m = T.Malla()
    for i in range(16):
        z = (i+.5)*.6
        if not placa:
            m.mat = 'traviesa'
            # Monobloque de hormigón con alas achaflanadas, enterrado en balasto.
            perf = [(-.146, -.10), (-.124, -.009), (-.110, 0), (.110, 0),
                    (.124, -.009), (.146, -.10)]
            # Perfil abierto en la cara que queda enterrada.
            path = [(-1.3, -.18, z), (1.3, -.18, z)] if simple else [
                (-1.3, -.18, z), (-.46, -.18, z), (-.29, -.206, z),
                (.29, -.206, z), (.46, -.18, z), (1.3, -.18, z)]
            m.extruir(perf[::-1], path, abierto=True)
        for x in ejes:
            m.mat = 'carril'
            m.caja(x-.152, x+.152, -.194 if placa else -.183, -.166, z-.085, z+.085, 0, '-y')
            if not simple:
                for s in (-1, 1):
                    q = x+s*.099
                    m.caja(q-.030, q+.030, -.167, -.126, z-.046, z+.046, 0, '-y')
    T.repetir(m.objeto('sujeciones y traviesas', luz=0), sitios, 'tramo de sujeciones')


def via(nivel, placa=False, suelo='hormigon-liso', simple=False, toperas=True):
    """Patín, alma, cabeza bruñida y sujeciones sobre placa o balasto.

    Cada eje procede del plano. Las instancias se escalan solo longitudinalmente
    para cerrar el paso de 60 cm en el extremo de cada tramo y conservar el ancho.
    """
    e = T.E
    y = e.y(nivel)+T.CARRIL
    vias = [v for v in e.vias.values() if v['level'] == nivel]
    patin = [(-.075, -.172), (.075, -.172), (.075, -.161), (.022, -.142),
             (.0085, -.128), (.0085, -.050), (.036, -.036), (.036, -.012),
             (-.036, -.012), (-.036, -.036), (-.0085, -.050), (-.0085, -.128),
             (-.022, -.142), (-.075, -.161)]
    cabeza = [(.036, -.012), (.031, -.003), (.018, 0), (-.018, 0),
              (-.031, -.003), (-.036, -.012)]
    tramos = defaultdict(list)
    m, base = T.Malla(), T.Malla(suelo)
    with T.capa(nivel=nivel, parte='rails'):
        for t in vias:
            x, z0, z1 = t['x'], t['z0'], t['z1']
            en_placa = placa(t) if callable(placa) else placa
            ejes = tuple(ejes_carril(t))
            for u in ejes:
                path = [(x+u, y, z0), (x+u, y, z1)]
                m.mat = 'carril'
                m.extruir(patin, path)
                m.mat = 'carril-rodadura'
                m.extruir(cabeza, path, abierto=True)
            n = max(1, round((z1-z0)/9.6))
            largo = (z1-z0)/n
            tramos[(ejes, en_placa)].extend((x, y, z0+j*largo, 0, (1., 1., largo/9.6))
                                            for j in range(n))
            # Altura libre igual en toda la capa. No hay un plano opaco por
            # debajo de los pozos peatonales que tape la planta inferior.
            izq = max([x-1.77] + [(x+r['x'])/2 for r in vias if r['x'] < x])
            der = min([x+1.77] + [(x+r['x'])/2 for r in vias if r['x'] > x])
            if en_placa:
                base.mat = suelo
                base.caja(izq, der, y-.37, y-.224, z0, z1, 0, '-y')
                for u in ejes:
                    base.caja(x+u-.25, x+u+.25, y-.224, y-.19, z0, z1, .014, '-y')
            else:
                base.mat = 'balasto'
                base.extruir([(der-x, -.34), (1.41, -.249), (-1.41, -.249), (izq-x, -.34)],
                             [(x, y, z0), (x, y, z1)], abierto=True)
            if toperas and not t.get('through'):
                T.objeto('topera', nivel, x, y, z0+1.05, 0, ancho=round(ejes[1]-ejes[0]-.072, 3))
        m.F = [f for f in m.F if not (f[2] == 'carril' and
                                       all(abs(m.V[i][1]-y+.012) < .00001 for i in f[0]))]
        m.objeto('carriles con banda de rodadura', luz=0)
        base.objeto('plataforma ferroviaria', luz=2, uv_giro=90)
        for (ejes, en_placa), sitios in tramos.items():
            traviesas(ejes, en_placa, simple, sitios)


def catenaria(nivel, paso=40., alto=5.76, origen=0., celosia=True,
              simple=False, huecos=(), apoyos=None):
    """Pórticos, ménsulas, sustentador parabólico, péndolas y contacto al tresbolillo.

    Las distancias entre pórticos se adaptan al ritmo de cada edificio. Se dibujan
    únicamente los elementos visibles para el viajero, con un único hilo simplificado.
    El contacto se coloca 4,60 m sobre el andén como espera el pantógrafo del juego.
    """
    e, y = T.E, T.E.y(nivel)
    vias = [v for v in e.vias.values() if v['level'] == nivel]
    andenes_n = [a for a in e.andenes if a['level'] == nivel]
    pozos = [rec(f, .45) for f in e.elementos
             if f['kind'] in ('stairs', 'escalator', 'lift') and nivel in (f.get('to'), f['level'])]
    pozos = unary_union([*pozos, *huecos])
    contacto, sust = 4.60, min(alto-.28, 5.50)
    # Posiciones contiguas para que las vías compartan los pórticos.
    i0 = math.floor((min(t['z0'] for t in vias)-origen)/paso)-1
    i1 = math.ceil((max(t['z1'] for t in vias)-origen)/paso)+1
    tramos, anclajes = [], []
    piquetes = []
    vigas = T.Malla('poste-via')
    for i in range(i0, i1):
        z = origen+i*paso
        grupo = [t for t in vias if t['z0']+.9 <= z <= t['z1']-.9]
        if not grupo:
            continue
        xs = sorted(t['x'] for t in grupo)
        a, b = xs[0]-2.36, xs[-1]+2.36
        vigas.caja(a, b, alto-.067, alto+.067, z-.105, z+.105)
        if celosia:
            vigas.caja(a, b, alto+.57, alto+.66, z-.105, z+.105)
            nx = max(2, round((b-a)/1.14))
            cel = [(a+j*(b-a)/nx, alto+(.62 if j%2 else .02), z) for j in range(nx+1)]
            for p, q in zip(cel, cel[1:]):
                T.barra(vigas, p, q, 'pletina42x64')
        postes = []
        posibles = []
        if apoyos:
            posibles = apoyos(z, xs)
        else:
            for an in andenes_n:
                if an['w'] < 3.8 or abs(z-an['z']) > an['d']/2-2.:
                    continue
                x = an['x']
                if a-2.6 <= x <= b+2.6 and not pozos.intersects(box(x-.24, z-.24, x+.24, z+.24)):
                    posibles.append(x)
            # En los extremos fuera de andén las pilas nacen en la plataforma de vía.
            for x in (a, b):
                if not any(abs(x-q) < 5 for q in posibles) and not pozos.intersects(box(x-.3, z-.3, x+.3, z+.3)):
                    posibles.append(x)
        for x in sorted(posibles):
            if postes and x-postes[-1] < (14. if simple else 9.):
                continue
            postes.append(x)
            # Completar el vuelo si el pórtico apoya en una isla lateral.
            if x < a or x > b:
                vigas.caja(x, a if x < a else b, alto-.067, alto+.067, z-.105, z+.105)
                if celosia:
                    vigas.caja(x, a if x < a else b, alto+.57, alto+.66, z-.105, z+.105)
            piquetes.append((x, y, z))
        # Ménsula inclinada y atirantado. La sujeción de cada vía comparte modelo.
        for x in xs:
            anclajes.append((x, y, z, 180 if i%2 else 0))
    for t in vias:
        x = t['x']
        p0, p1 = t['z0']+(0. if t.get('through') else 1.65), t['z1']
        zs = [origen+i*paso for i in range(i0, i1) if p0+.9 < origen+i*paso < p1-.9]
        j = round((zs[0]-origen)/paso) if zs else 0
        # Dos tramos extremos de longitud variable y todos los intermedios
        # comparten la misma geometría; la flecha se conserva en las instancias.
        for k, (za, zb) in enumerate(zip([p0]+zs, zs+[p1])):
            if j+k & 1:
                tramos.append((x, y, za, 0, (1., 1., (zb-za)/paso)))
            else:
                tramos.append((x, y, za, 0, (-1., 1., (zb-za)/paso)))
    with T.capa(nivel=nivel, parte='rails', luz=0):
        with T.marco(y=y):
            vigas.objeto('pórticos de electrificación')
        p = T.Malla('poste-via')
        p.caja(-.15, .15, -1.02, .21, -.18, .18, .014, '-y')
        p.caja(-.17, .17, .21, .235, -.20, .20, .004, '-y')
        T.barra(p, (0, .235, 0), (0, alto+(.67 if celosia else .106), 0), 'HEB200', tapas=True)
        for s in (-1, 1):
            p.caja(-.15, .15, alto-.09, alto+.09, s*.104, s*.128)
        T.repetir(p.objeto('poste de electrificación'), piquetes)
        a = T.Malla('poste-via')
        T.barra(a, (0, alto, 0), (0, sust, 0), 'tubo40:6')
        T.barra(a, (-.92, alto, 0), (-.92, contacto+.22, 0), 'tubo46:6')
        T.barra(a, (-.92, contacto+.22, 0), (.17, contacto, 0), 'tubo29:5')
        T.barra(a, (-.92, contacto+.22, 0), (-1.34, alto, 0), 'tubo29:5')
        a.mat = 'cobre-via'
        if simple:
            a.torno([(.066, sust), (.066, sust+.18)], n=6)
        else:
            for xx in (0., -.92):
                perf = [(.036, alto-.24)]
                for r in range(3):
                    h = alto-.215+r*.045
                    perf.extend([(.081, h), (.081, h+.014), (.036, h+.025)])
                a.torno(perf, xx, 0, 7)
        T.repetir(a.objeto('aisladores y ménsulas'), anclajes)
        # No usamos instancias con determinante negativo: invierten el descarte de
        # caras en la GPU. Las dos manos se construyen una sola vez por estación.
        for signo in (-1, 1):
            pts = [(x, yy, z, g, (1., 1., escala[2]))
                   for x, yy, z, g, escala in tramos if escala[0] == signo]
            if not pts:
                continue
            cable = T.Malla('cobre-via')
            def punto(u, altura):
                return (signo*(.17-.34*u), altura, paso*u)
            n = 5 if simple else 7
            perfil = T.perfil('tubo24:5')[0]
            cable.extruir(perfil, [punto(0., contacto), punto(1., contacto)], tapas=False)
            cima = [punto(u, sust-.88*u*(1-u)) for u in np.linspace(0., 1., n+1)]
            cable.extruir(perfil, cima, tapas=False)
            for u, q in enumerate(cima[1:-1], 1):
                T.barra(cable, punto(u/n, contacto), q, 'tubo14:4')
            T.repetir(cable.objeto('contacto y sustentador'), pts)
    return [(x, z) for x, _, z in piquetes]


def cartel_via(num, ancho=.47, alto=.52, mat='indicador-via'):
    """Cajón rotulado a dos caras, centrado en el origen de la pieza."""
    m = T.Malla(mat)
    espesor = .102 if not str(num).isdigit() else .057
    m.caja(-ancho/2, ancho/2, -alto/2, alto/2, -espesor, espesor, .012)
    m.mat = 'tipografia'
    for s in (-1, 1):
        texto(m, str(num), 0., -alto*.328, s*(espesor+.002), alto*.65, giro=0 if s > 0 else 180)
    return m.objeto('número de vía ' + str(num), luz=0)


def mobiliario(nivel, postes=(), evitar=(), intervalo=90., maximos=5, bancos=4,
               secciones=False, monitores=True, brazo=3.74, mat='indicador-via', parejas=False):
    """Pantallas de salida y rótulos en ambas caras de cada andén.

    Las posiciones se buscan en espacios libres de los rectángulos de circulación,
    las pilas marcadas por el edificio y las bocas de los pasos inferiores.
    """
    e, y = T.E, T.E.y(nivel)
    pozos = [rec(f, .8) for f in e.elementos if f['kind'] in ('stairs', 'escalator', 'lift')
             and nivel in (f.get('to'), f['level'])]
    pozos.extend(box(x-.28, z-.28, x+.28, z+.28) for x, z in postes)
    reserva = unary_union([*pozos, *evitar])
    placas, soportes, letras = defaultdict(list), defaultdict(list), defaultdict(list)
    with T.capa(nivel=nivel, parte='rails', luz=0):
        for a in e.andenes:
            if a['level'] != nivel or a['w'] < 3.72:
                continue
            x, z0, z1 = a['x'], a['z']-a['d']/2, a['z']+a['d']/2
            n = min(maximos, max(2, int((z1-z0)/intervalo)+1))
            sitios = []
            for centro in np.linspace(z0+13., z1-13., n):
                for delta in (0, 2.8, -2.8, 5.9, -5.9, 8.3, -8.3, 12., -12., 17., -17., 21., -21.):
                    z = centro+delta
                    if z < z0+4 or z > z1-4 or reserva.intersects(box(x-.58, z-1.6, x+.58, z+1.6)):
                        continue
                    sitios.append(z)
                    break
            lados = {-1 if e.vias[str(i)]['x'] < x else 1: str(i) for i in a['tracks']}
            ancho = 1.63 if a['w'] >= 6.6 else .98 if a['w'] > 4.6 else .64
            for i, z in enumerate(sitios):
                # Cada poste indica los dos bordes. Los paneles se orientan al
                # acceso de cabeza en las terminales, en ambos sentidos en las pasantes.
                soportes[ancho].append((x, y, z))
                for s, via_id in lados.items():
                    v = e.vias[via_id]
                    if not v['z0']-2 <= z <= v['z1']+2:
                        continue
                    if ancho > 1.5 and monitores and i%2 == 0:
                        placas[via_id].append((x+s*.34, y+brazo-.36, z))
                        giro = 0 if v.get('through') and z < -30 else 180
                        T.objeto('monitor-colgado', nivel, x+s*1.35, y+brazo, z, giro, uso='anden', via=via_id)
                    else:
                        placas[via_id].append((x+s*(ancho-.255), y+brazo-.36, z))
                if secciones:
                    letras[chr(65+min(i, 6))].append((x, y+2.55, z))
                if len(lados) == 1 and ancho >= 1.5 and i == len(sitios)//2:
                    T.objeto('reloj-doble', nivel, x-next(iter(lados))*1., y+brazo, z)
            if a['w'] < 4.6 or not bancos:
                continue
            for i, z in enumerate(np.linspace(z0+28., z1-28., min(bancos, 1+int(a['d']/65)))):
                for dz in (0., 6., -6., 11., -11., 18., -18.):
                    q = z+dz
                    if any(abs(q-r) < 3 for r in sitios):
                        continue
                    if reserva.intersects(box(x-.76, q-2.1, x+.76, q+2.1)):
                        continue
                    s = list(lados)[i%len(lados)]
                    if parejas and len(lados) == 2 and a['w'] > 6 and 0 < i < bancos-1:
                        for lado in (-1, 1):
                            T.objeto('banco-anden', nivel, x+lado*.327, y, q, lado*90)
                    else:
                        T.objeto('banco-anden', nivel, x, y, q, s*90)
                    if i%2 == 0:
                        T.objeto('papelera', nivel, x, y, q+1.66, s*90)
                    break
        for ancho, sitios in soportes.items():
            m = T.Malla('poste-via')
            m.caja(-.16, .16, 0., .09, -.16, .16, .008, '-y')
            m.caja(-.085, .085, .09, brazo+.14, -.085, .085, .006, '-y')
            m.caja(-ancho-.02, ancho+.02, brazo, brazo+.13, -.09, .09, .008)
            m.mat = 'lampara'
            m.caja(-.62, .62, brazo+.133, brazo+.169, -.04, .04, 0, '-y')
            T.repetir(m.objeto('soporte de teleindicadores'), sitios)
        for via_id, sitios in placas.items():
            T.repetir(cartel_via(via_id, .61 if len(via_id) > 1 else .49, .72, mat), sitios)
        for letra, sitios in letras.items():
            T.repetir(cartel_via(letra, .41, .5, 'poste-via'), sitios)


def patio(nivel, mat='balasto', contorno=None, corte=None):
    """Entrevía y lecho de las traviesas, con los pasos inferiores abiertos."""
    y = T.E.y(nivel)
    vv = sorted((t for t in T.E.vias.values() if t['level'] == nivel), key=lambda t: t['x'])
    if contorno is None:
        superficies = [box(t['x']-2.65, t['z0'], t['x']+2.65, t['z1']) for t in vv]
        for a, b in zip(vv, vv[1:]):
            p, q = max(a['z0'], b['z0']), min(a['z1'], b['z1'])
            if q > p and b['x']-a['x'] < 24:
                superficies.append(box(a['x'], p, b['x'], q))
        superficies.extend(zona_anden(a) for a in T.E.andenes if a['level'] == nivel)
        contorno = unary_union(superficies)
    if corte is not None:
        contorno = contorno.difference(corte)
    with T.capa(nivel=nivel, parte='rails'):
        pavimento(contorno.difference(pasos(nivel, .025)), y-1.021, mat,
                  'fondo de entrevía', luz=1)


def cabecera(nivel, z, mat='granito', x0=None, x1=None, z1=None):
    """Rellena la losa de la cabecera hasta cada topera en una terminal escalonada."""
    tt = [t for t in T.E.vias.values() if t['level'] == nivel and not t.get('through')]
    if not tt:
        return
    x0 = min(t['x'] for t in tt)-1.8 if x0 is None else x0
    x1 = max(t['x'] for t in tt)+1.8 if x1 is None else x1
    z1 = max(t['z0'] for t in tt) if z1 is None else z1
    superior = box(x0, z, x1, z1)
    pasillos = [zona_anden(a) for a in T.E.andenes if a['level'] == nivel]
    for t in tt:
        if t['z0'] < z1:
            pasillos.append(box(t['x']-1.8, t['z0'], t['x']+1.8, z1))
    with T.capa(nivel=nivel, parte='rails'):
        losa(superior.difference(unary_union(pasillos)), T.E.y(nivel), 1.03,
             sup=mat, inf=None, nombre='losa entre toperas', luz=3)


def guardas(nivel, mate='acero-inox', vidrio='vidrio', alto=1.145):
    """Barandillas laterales y testero ciego en la salida de cada hueco."""
    y = T.E.y(nivel)
    with T.capa(nivel=nivel, parte='base', luz=0):
        for f in T.E.elementos:
            if f.get('to') != nivel or f['kind'] not in ('stairs', 'escalator'):
                continue
            with T.marco(f['x'], f['z'], f.get('angle', 0), y):
                a, b = f['w']/2+.105, f['d']/2+.104
                # La plataforma de desembarco se sitúa hacia +z.
                m = T.Malla(mate)
                for s in (-1, 1):
                    m.caja(s*a-.061, s*a+.061, -.085, .116, -b-.062, b-.28, 0, '-y')
                    m.caja(s*a-.033, s*a+.033, .115, alto, b-.365, b-.30, .005)
                    m.mat = vidrio
                    m.cara([(s*a, .115, -b), (s*a, .115, b-.34),
                            (s*a, alto-.041, b-.34), (s*a, alto-.041, -b)])
                    m.mat = mate
                m.caja(-a+.061, a-.061, -.085, .116, -b-.062, -b+.062, 0, '-y')
                m.mat = vidrio
                m.cara([(-a, .115, -b), (a, .115, -b),
                        (a, alto-.041, -b), (-a, alto-.041, -b)])
                m.mat = mate
                m.extruir(T.perfil('tubo57:10')[0], [(-a, alto, b-.27), (-a, alto, -b),
                                                     (a, alto, -b), (a, alto, b-.27)])
                m.objeto('protección de huecos de escaleras')
