"""Formas de herrería, yesería y cerámica para el taller de estaciones.

Coordenadas locales del taller, con el frente de las molduras hacia +Z.
Las piezas se añaden a una malla del edificio y pueden instanciarse juntas.
"""
import math
import numpy as np
import taller_est as T


def disco(m, x, y, z, r, b=None, n=16, cara=1):
    """Medallón plano en el plano XY."""
    b = r if b is None else b
    m.cara([(x+r*math.cos(a), y+cara*b*math.sin(a), z)
            for a in np.linspace(0, math.tau, n, endpoint=False)])


def bola(m, x, y, z, r, n=10, radios=None, alto=None):
    """Remate de revolución o globo de una luminaria."""
    fin = alto if alto is not None else r
    a = np.linspace(-math.pi/2, math.pi/2, radios or max(4, n//2+1))
    m.torno([(0. if j in (0,len(a)-1) else r*math.cos(t), y+fin*math.sin(t))
             for j,t in enumerate(a)], x, z, n=n)


def flor(m, x, y, z, r, petalos=6, borde='bronce', corola=None, centro=None):
    """Roseta en relieve con centro convexo."""
    anterior = m.mat
    m.mat = borde
    disco(m, x, y, z, r, n=max(12, petalos*2))
    m.mat = corola or anterior
    c = (x,y,z+r*.16)
    for i in range(petalos):
        a = i*math.tau/petalos
        def p(t, d, h):
            return (x+math.sin(a+t)*r*d, y+math.cos(a+t)*r*d, z+r*h)
        pts = [c, p(.3*math.tau/petalos,.62,.082),
               p(.17*math.tau/petalos,.856,.045), p(0.,.921,.027),
               p(-.17*math.tau/petalos,.856,.045), p(-.3*math.tau/petalos,.62,.082)]
        m.cara(pts)
    m.mat = centro or borde
    disco(m,x,y,z+r*.182,r*.205,n=10)
    m.mat = anterior


def hoja(m, x, y, z, dx, dy, ancho, lado=0.):
    """Hoja lanceolada con pliegue, pensada para las bandas de azulejo."""
    lon = math.hypot(dx, dy)
    if lon < .0005:
        return
    nx, ny = -dy*ancho/lon, dx*ancho/lon
    def p(t,w,h=0.):
        return (x+t*dx+w*nx, y+t*dy+w*ny, z+h)
    a, b = p(0.,0.),p(1.,lado)
    c = p(.51,.29*lado,.13*ancho)
    m.cara([a,p(.28,-.43),p(.64,-.42+.5*lado),b,c])
    m.cara([a,c,b,p(.64,.42+.5*lado),p(.28,.43)])


def curva(m, puntos, espesor, caras=6, tapas=False, cerrado=False):
    """Redondo macizo en el plano de una fachada."""
    seccion=[(espesor*.5*math.cos(t),espesor*.5*math.sin(t))
             for t in np.linspace(0,math.tau,caras,endpoint=False)]
    m.extruir(seccion,puntos,arriba=(0,0,1),tapas=tapas,cerrado=cerrado)


def voluta(m, x, y, z, r, angulo=0., vueltas=1.1, calibre=.027, sentido=1, n=18):
    """Voluta en espiral de una ménsula o de la cabeza de una verja."""
    camino=[]
    for f in np.linspace(0.,1.,n):
        a=math.radians(angulo)+sentido*vueltas*math.tau*f
        camino.append((x+r*(1-.84*f)*math.cos(a), y+r*(1-.84*f)*math.sin(a), z))
    curva(m,camino,calibre,tapas=True)


def anillo(m,x,y,z,r,espesor,profundidad,ini=0.,fin=math.tau,n=32):
    """Moldura de sección rectangular sobre una circunferencia."""
    e=espesor/2
    pts=[(x+r*math.cos(a),y+r*math.sin(a),z)
         for a in np.linspace(ini,fin,n+1)]
    cerrado=abs(fin-ini-math.tau)<.00001
    m.extruir([(-e,-profundidad/2),(e,-profundidad/2),
               (e,profundidad/2),(-e,profundidad/2)],pts[:-1] if cerrado else pts,
              arriba=(0,0,1),cerrado=cerrado)


def segmento(x,y,z,ancho,flecha,n=14):
    """Puntos del arco rebajado de derecha a izquierda a cota de arranque y."""
    if flecha <= 0.:
        return [(x+ancho/2,y,z),(x-ancho/2,y,z)]
    r=(ancho*ancho/4+flecha*flecha)/(2*flecha)
    a=math.asin(min(1.,ancho/(2*r)))
    return [(x+r*math.sin(t),y+flecha-r*(1-math.cos(t)),z)
            for t in np.linspace(a,-a,n+1)]


def ceja(m,x,y,z,ancho,flecha,espesor,profundidad,n=14):
    """Guardapolvos de vano arqueado. El borde inferior se apoya en el arco."""
    m.extruir([(0,-profundidad/2),(espesor,-profundidad/2),
               (espesor,profundidad/2),(0,profundidad/2)],
              segmento(x,y,z,ancho,flecha,n)[::-1],arriba=(0,0,1))


def estrella(m,x,y,z,r,profundidad,puntas=5):
    q=[(x+r*(1 if i%2==0 else .44)*math.cos(a),
        y+r*(1 if i%2==0 else .44)*math.sin(a))
       for i,a in enumerate(np.linspace(math.pi/2,math.pi*2.5,2*puntas,endpoint=False))]
    m.extruir(q,[(0.,0.,z),(0.,0.,z+profundidad)])


class Policromia(T.Malla):
    """Los motivos finos comparten el esmalte. El color queda por esquina.

    Se especifican la paleta de materiales con igual acabado y un material
    neutro. El resto de materiales se procesa de la forma normal. Al conservar
    las esquinas de los polígonos, las juntas entre colores quedan nítidas en
    las mallas repetidas, con una sola llamada para toda la policromía.
    """
    paleta = frozenset()
    esmalte = 'pintura'

    def objeto(self, nombre='pieza', **k):
        colores = []
        superficies = []
        for cara in self.F:
            indices, uv, mat, suavizado = cara
            if mat in self.paleta:
                colores.append((len(indices), mat))
                mat = self.esmalte
                cara = (indices, uv, mat, suavizado)
            superficies.append(cara)
        if not colores:
            return super().objeto(nombre, **k)
        originales = self.F
        self.F = superficies
        try:
            grupo = super().objeto(nombre, **k)
        finally:
            self.F = originales
        o = next(o for o in grupo if o.get('material') == self.esmalte)
        me = o.data
        tono = {mat: (*T.ficha_material(mat)['color'], 1.) for mat in self.paleta}
        rgba = np.repeat(np.array([tono[c] for _,c in colores], np.float32),
                         [n for n,_ in colores], axis=0)
        if len(me.loops) != len(rgba):
            raise ValueError(f'Cara degenerada en el esmalte de {nombre}')
        col = me.color_attributes.new(name='col', type='FLOAT_COLOR', domain='CORNER')
        col.data.foreach_set('color', rgba.reshape(-1))
        # Mismo multiplicador que aplica el material del visor al atributo col.
        mat = me.materials[0]
        if not mat.get('policromia'):
            nt = mat.node_tree
            base = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color']
            color = nt.nodes.new('ShaderNodeVertexColor')
            color.layer_name = 'col'
            mezcla = nt.nodes.new('ShaderNodeVectorMath')
            mezcla.operation = 'MULTIPLY'
            if base.links:
                nt.links.new(base.links[0].from_socket, mezcla.inputs[0])
            else:
                mezcla.inputs[0].default_value = base.default_value[:3]
            nt.links.new(color.outputs['Color'], mezcla.inputs[1])
            nt.links.new(mezcla.outputs[0], base)
            mat['policromia'] = True
        return grupo


def agrupar_pequenos(umbral=200, hasta=12):
    """Agrupa con la fábrica los herrajes diminutos repetidos pocas veces.

    La malla de Blender sigue compartida. En la exportación, cuando hay menos
    triángulos que índices de una letra compleja, sale más barato incorporar
    el herraje al muro que enviar un lote de instancias de muy pocas caras.
    """
    for o in T.bpy.data.collections['estacion'].objects:
        if not o.get('repetido') or o.type != 'MESH' or o.data.users > hasta:
            continue
        me = o.data
        if (len(me.loops) - 2*len(me.polygons)) * me.users <= umbral:
            del o['repetido']
