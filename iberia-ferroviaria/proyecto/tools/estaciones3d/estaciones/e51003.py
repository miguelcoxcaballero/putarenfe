"""Sevilla Santa Justa.

Las plantas y secciones de Cruz y Ortiz, publicadas en Arquitectura Viva,
se registran sobre los ejes de la ficha 51003. Los detalles de curvatura
y de despiece se reconstruyen a escala a partir de las láminas y fotos.
El encuentro entre el vestíbulo, el plano inclinado, las cintas mecánicas
y el puente de las naves se resuelve en un único sistema de coordenadas.
"""
import math
import os
import sys
import numpy as np
from shapely.geometry import LineString, Polygon, box
from shapely.ops import unary_union

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from taller_est import *
import ferroviaria as F
import viajeros as J
import ornamento as O
import jardineras as B

SOLO=set(filter(None,os.environ.get('SOLO','').split(',')))
# Cotas del andén y vestíbulo de la ficha 51003, en metros.
YA,YV=-7.5,0.
AND=(-48.10,-31.55,-15.60,.05,16.25,31.75,47.20)
PASO=15.88
ZX=-154.
ZP=122.
ZH=-204.50
ZB=-173.50
ZF=-282.
ZT=-249.35
ZG=-217.15
ZHUECO=-211.0
ALTO=21.52
XH=58.9
XT=74.
PILARES=[ZX+13.8*i for i in range(21)]
PILARES_FIN=[133.75+23.5*i for i in range(6)]


def toca(k):
    return not SOLO or k in SOLO


def materiales():
    B.materiales()
    material_propio('sj-ladrillo','ladrillo-claro',
        color=[.668,.356,.208],losa=[.274,.0535],junta=.0073,
        rejunte=[.324,.226,.154],rug=[.55,.741],tono_losa=.092,traba=.5)
    material_propio('sj-ladrillo-sol','ladrillo-claro',
        color=[.809,.541,.334],losa=[.271,.054],junta=.008,
        rejunte=[.574,.413,.264],rug=[.57,.79],tono_losa=.089,traba=.5)
    material_propio('sj-visto','hormigon-liso',color=[.651,.638,.581],
        losa=[2.534,1.278],junta=.006,rejunte=[.269,.25,.23],rug=[.512,.69],macro=.107)
    material_propio('sj-blanco','yeso',color=[.901,.886,.819],rug=[.468,.659],macro=.071)
    material_propio('sj-piedra','caliza-lisa',color=[.827,.816,.765],
        losa=[1.43,.636],junta=.004,rejunte=[.471,.449,.404],rug=[.319,.572],macro=.088)
    for k,color,b,h,r in [('sj-vestibulo',[.496,.46,.404],1.21,.581,[.146,.23]),
                          ('sj-anden',[.515,.489,.45],1.2,.634,[.206,.339]),
                          ('sj-canto',[.596,.583,.536],1.1,.836,[.174,.299]),
                          ('sj-gris',[.217,.226,.225],.927,.556,[.186,.331]),
                          ('sj-zocalo',[.109,.106,.091],1.368,.476,[.178,.263])]:
        material_propio(k,'granito-liso',color=color,losa=[b,h],junta=.004,
                        rejunte=[.158,.148,.135],rug=r,tono_losa=.071)
    material_propio('sj-cubierta','chapa',color=[.624,.68,.728],
                    rug=[.43,.62],metal=.317)
    material_propio('sj-intrados','chapa',color=[.095,.099,.085],
                    rug=[.361,.574],metal=.357)
    material_propio('sj-metal','aluminio',color=[.411,.414,.38],
                    rug=[.263,.451],metal=.789)
    material_propio('sj-plafon','techo-placa',color=[.546,.548,.515],
                    losa=[1.671,1.592],junta=.013,rejunte=[.09,.098,.091],
                    rug=[.253,.491],metal=.253)
    material_propio('sj-portico','acero-pintado',color=[.883,.865,.806],
                    rug=[.258,.484],metal=.263)
    material_propio('sj-lama','aluminio',color=[.156,.159,.149],
                    rug=[.36,.596],metal=.693)
    material_propio('sj-arco','acero-pintado',color=[.075,.067,.053],
                    rug=[.258,.395],metal=.647)
    material_propio('sj-carpinteria','acero-pintado',color=[.039,.044,.048],
                    rug=[.229,.412],metal=.507)
    material_propio('sj-reflector','acero-pintado',color=[.271,.319,.344],
                    rug=[.086,.164],metal=.763)
    material_propio('sj-lucernario','policarbonato',color=[.833,.914,.984],
                    rug=[.2,.371],opacidad=.376,transmite=.731,media=[.734,.855,.94])
    material_propio('sj-vidrio','vidrio',color=[.717,.866,.895],
                    rug=[.037,.106],opacidad=.238,transmite=.878,media=[.191,.296,.321])
    material_propio('sj-oscuro','vidrio',color=[.241,.295,.316],
                    rug=[.078,.152],opacidad=.569,transmite=.367,media=[.068,.079,.086])
    material_propio('sj-nodo','acero-pintado',color=[.125,.114,.094],
                    metal=.34,rug=[.424,.619])
    material_propio('sj-cartel','acero-pintado',color=[.033,.101,.294],metal=.19,
                    rug=[.27,.458])


def chapa(m, puntos, espesor, z0, z1, material, arriba=True):
    """Faldón de cierre en XY con vuelo longitudinal. Devuelve tapas y frentes."""
    m.mat=material
    if not arriba:
        puntos=puntos[::-1]
    for (x,y),(u,v) in zip(puntos,puntos[1:]):
        p=((x,y,z0),(x,y,z1),(u,v,z1),(u,v,z0))
        m.cara(p)
        if espesor:
            q=[(a,b-espesor,c) for a,b,c in p]
            m.cara(q[::-1])
            for i,j in [(0,3),(2,1)]:
                m.cara([p[i],p[j],q[j],q[i]])
    if espesor:
        for i,s in [(0,1),(-1,-1)]:
            x,y=puntos[i]
            p=[(x,y,z0),(x,y-espesor,z0),(x,y-espesor,z1),(x,y,z1)]
            m.cara(p[::s])


def pieza_yz(m,x0,x1,pol):
    """Panel vertical de canto variable entre dos planos X."""
    if not Polygon(pol).exterior.is_ccw:
        pol=pol[::-1]
    # En planta (z,y), la perpendicular positiva es −X.
    m._plana(pol,[],lambda p:(x0,p[1],p[0]),True)
    m._plana(pol,[],lambda p:(x1,p[1],p[0]),False)
    for (z,y),(v,h) in zip(pol,pol[1:]+pol[:1]):
        m.cara([(x0,y,z),(x1,y,z),(x1,h,v),(x0,h,v)])


def cortes_fijos(z):
    return 24.44-.264*(z-ZG)


def via():
    F.patio('N1',contorno=box(-53.,-304.,53.,315.))
    F.andenes('N1',suelo='sj-anden',borde='sj-canto',ancho=.836)
    F.via('N1',simple=True)
    # Bajo las seis naves los anclajes se suspenden de la cubierta y del tablero.
    postes=F.catenaria('N1',paso=41.4,origen=ZX+.624,alto=5.927,celosia=False,simple=True,
        apoyos=lambda z,xs:AND if z>ZP+2. else [])
    zonas=[box(x-.816,z-.79,x+.816,z+.79) for z in [*PILARES,*PILARES_FIN] for x in AND]
    zonas.extend([box(-53.,-304.,53.,-162.),box(-53.,-157.,53.,-149.)])
    F.mobiliario('N1',postes,evitar=zonas,intervalo=78.,maximos=8,bancos=7,
                 secciones=True,parejas=True,brazo=3.497,mat='sj-cartel')
    with capa(nivel='N1',parte='rails'),marco(y=YA):
        m=Malla('poste-via')
        for z in np.arange(ZX+.624-3*41.4,ZP+.64,41.4):
            m.caja(AND[0],AND[-1],5.859,5.994,z-.072,z+.072)
            for x in AND:
                m.caja(x-.046,x+.046,5.866,6.944,z-.046,z+.046,sin='-y +y')
                m.caja(x-.121,x+.121,5.841,6.018,z-.126,z+.126)
        m.objeto('Tirantes de los pórticos bajo cubierta',luz=.92)
        # Franjas transversales de la pavimentación interior.
        m=Malla('sj-zocalo')
        for a in E.andenes:
            x=a['x']
            b=a['w']/2-1.11
            for z in PILARES:
                m.tapa(rect(x,z,2*b,.084),.004)
        m.objeto('Juntas transversales del andén',luz=.72)
        # Remate de andenes en la salida de viajeros y en las vías de paso.
        m=Malla('sj-carpinteria')
        for a in E.andenes:
            x=a['x']
            b=a['w']*.5-.94
            for z in (-225.75,298.697):
                for xi in np.linspace(x-b,x+b,5):
                    m.caja(xi-.029,xi+.029,0.,1.092,z-.029,z+.029,sin='-y')
                for y in (.22,.625,1.09):
                    m.caja(x-b,x+b,y-.027,y+.027,z-.029,z+.029)
        m.objeto('Pasamanos de final de andén',luz=.62)

    # La viga del túnel es el canto del tablero de acceso a la plaza.
    with capa(nivel='N1',parte='base'):
        m=Malla('sj-visto')
        for x in AND:
            for z in (-300.875,-282.3,-261.,-240.941,-222.44):
                b=.656 if z<-298. else .371
                m.caja(x-b,x+b,YA-1.04,-.563,z-.686,z+.686,.024,sin='-y +y')
                m.caja(x-.89,x+.89,-1.34,-.67,z-.9,z+.9,.024,sin='+y')
            for z in (-281.5,-256.0,-231.5):
                m.caja(x-.221,x+.221,-1.203,-.839,z-10.107,z+10.107,sin='+y')
        for z in (-301.04,-282.59,-261.41,-241.247,-223.146):
            m.caja(-53.,53.,-1.163,-.603,z-.692,z+.692,sin='+y')
        for s in (-1,1):
            m.caja(s*52.4,s*53.385,YA-1.09,-.61,-301.499,ZX,sin='+y -y')
        m.objeto('Paso inferior de la avenida',luz=1.49)
        with capa(parte='cover'):
            m=Malla('opalo')
            for x in AND:
                for z in [-288.,-274.,-252.,-231.,-215.]:
                    m.caja(x+.788,x+1.031,-1.167,-1.084,z-1.692,z+1.692,sin='+y')
                    if z>-246.:
                        luz_panel(x+1.007,-1.178,z,.26,3.456,lm=6442,
                                  color=(1.,.839,.609),visible=False)
            m.objeto('Luz de las cabeceras',luz=0.)


# La sección 209674 se normaliza al paso medio de 15,88 m entre soportes.
# Los pares se leen desde el arranque izquierdo hasta la clave del arco.
XY_BOVEDA=((155.,698.),(167.,626.),(185.,564.),(234.,433.),(292.,330.),
           (340.,263.),(433.,166.),(547.,89.),(620.,62.),(683.,57.))


def arco():
    q=[((x-683.)*(PASO*.5/528.),(1019.-y)*(.5*PASO/535.)) for x,y in XY_BOVEDA]
    # Ajuste cúbico a los puntos medidos de la armadura.
    p=np.asarray(q+[(-x,y) for x,y in q[-2::-1]])
    alt=[]
    for i in range(len(p)-1):
        a,b,c,d=p[max(0,i-1)],p[i],p[i+1],p[min(i+2,len(p)-1)]
        for t in (0.,.5):
            alt.append(tuple(.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+
                                   (-a+3*b-3*c+d)*t*t*t)))
    return [*alt,tuple(p[-1])]


ARCO=arco()
ARRANQUE=ARCO[0][1]
REMATE=ARCO[len(ARCO)//2][1]


def costilla():
    m=Malla('sj-arco')
    p=[(x,y,0) for x,y in ARCO]
    # Alma entre pletinas. La sección se afina hacia la clave.
    m.extruir(rect(-.023,0,.139,.065),p,arriba=(0,0,1))
    m.extruir(rect(-.106,0,.042,.151),p,arriba=(0,0,1))
    m.extruir(rect(.065,0,.038,.129),p,arriba=(0,0,1))
    for signo in (-1,1):
        x=signo*PASO/2
        q=[(x,ARRANQUE,.005),(x-signo*.317,6.886,.005),
           (x,6.501,.005),(x+signo*.021,6.178,.005)]
        m.cara(q)
        m.cara([(u,v,-.009) for u,v,_ in q][::-1])
    return m.objeto('Costilla con placas de ala',luz=.63)


def paneles():
    """Una crujía completa de cubierta, con luz cenital y juntas sobre costillas."""
    m=Malla('sj-cubierta')
    z0,z1=-6.903,6.903
    g=ARCO[8:-8]
    centro=len(g)//2
    for s in (-1,1):
        # Remate opaco, lamas de chapa y el arranque translúcido.
        t=g[:centro]+[(-.766,REMATE-.073)] if s<0 else [(.766,REMATE-.073)]+g[centro+1:]
        t=sorted((x,y) for x,y in t if abs(x)>=.75)
        m.mat='sj-cubierta'
        m.rejilla(lambda u,v:(*t[round(u*(len(t)-1))],z0+(z1-z0)*v),
                  len(t)-1,1,haz=False)
        # Cámara entre el panel exterior y la cara que se ve desde el andén.
        m.mat='sj-intrados'
        m.rejilla(lambda u,v:(t[round(u*(len(t)-1))][0],
                      t[round(u*(len(t)-1))][1]-.061,z0+(z1-z0)*v),len(t)-1,1)
        m.mat='sj-metal'
        x,y=s*.784,REMATE-.053
        m.caja(x-.047,x+.047,y-.069,REMATE+.35,z0,z1,sin='-z +z')
        m.caja(s*.72,s*1.065,REMATE+.319,REMATE+.387,z0,z1,sin='-z +z')
        # La chapa inferior sigue los tres radios de plegado.
        for x,y in t[1:-1:2]:
            m.caja(x-.015,x+.015,y-.092,y-.044,z0,z1,sin='-z +z')
        # Bajo el arco, las lamas permiten ver la nave contigua.
        # Las costillas quedan al aire hasta el nacimiento del paño opaco.
        x=s*PASO*.5
        m.mat='sj-portico'
        # Limahoya entre naves. Remate estrecho con goterón y cantonera.
        xa,xb=(x,x-2.117*s)
        fila=sorted([(xa,9.937),(xb,10.261)])
        chapa(m,fila,.09,z0,z1,'sj-cubierta')
        m.mat='sj-metal'
        m.caja(xb-.065,xb+.065,10.163,10.308,z0,z1,sin='-z +z')
    chapa(m,[(-.74,REMATE+.331),(0.,REMATE+.461),(.74,REMATE+.331)],0.,
          z0,z1,'sj-lucernario')
    m.mat='sj-arco'
    m.caja(-.039,.039,REMATE+.441,REMATE+.524,z0,z1,sin='-z +z')
    for z in np.linspace(-6.9,6.9,9):
        m.caja(-.746,.746,REMATE+.281,REMATE+.348,z-.037,z+.037,sin='-x +x')
    for z in (-6.9,-3.45,0.,3.45,6.9):
        m.caja(-.819,.819,REMATE-.014,REMATE+.079,z-.035,z+.035,sin='-x +x')
    return m.objeto('Panel de bóveda con limahoya y lucernario',luz=1.42)


def pilar_anden():
    m=Malla('sj-piedra')
    b=.371
    m.caja(-b,b,0.,4.112,-.432,.432,.026,sin='-y +y')
    m.mat='sj-zocalo'
    m.caja(-b-.008,b+.008,0.,.119,-.441,.441,.012,sin='-y')
    m.mat='sj-portico'
    m.caja(-.411,.411,3.988,4.454,-.689,.689,.022)
    m.mat='sj-metal'
    for s in (-1,1):
        z=.437*s
        m.caja(-.278,.278,.218,3.701,z-.011,z+.011,sin='-y +y')
        m.mat='sj-nodo'
        m.caja(-.243,.243,.317,.691,z-.023,z+.023,.011)
        m.caja(-.239,.239,3.086,3.563,z-.027,z+.027,.008)
        for i in range(7):
            m.mat='sj-metal'
            m.caja(-.207,.207,.359+i*.042,.367+i*.042,z-.029,z+.029,sin='-y +y')
        m.mat='sj-metal'
    m.mat='sj-carpinteria'
    m.caja(-.248,.248,4.456,4.536,-.271,.271)
    m.caja(-.131,.131,4.526,4.799,-.173,.173)
    for s in (-1,1):
        z=s*.179
        O.disco(m,0,ARRANQUE,z,.167,n=16,cara=s)
        m.mat='sj-metal'
        O.disco(m,0,ARRANQUE,z+s*.017,.098,n=12,cara=s)
        m.mat='sj-carpinteria'
    return m.objeto('Pila revestida y rótula de acero',luz=1.43)


def montante():
    """Viga, banda de protección solar, canal de iluminación y montantes."""
    m=Malla('sj-piedra')
    m.caja(-.333,.333,3.846,4.421,-6.903,6.903,sin='-z +z')
    m.mat='sj-visto'
    m.caja(-.292,.292,4.416,5.668,-6.903,6.903,sin='-z +z')
    m.mat='sj-portico'
    for x in (-.367,.367):
        m.caja(x-.033,x+.033,4.316,4.421,-6.903,6.903,sin='-z +z')
        m.caja(x-.027,x+.027,5.553,5.645,-6.903,6.903,sin='-z +z')
    for z in (-6.9,-3.45,0.,3.45):
        m.mat='sj-arco'
        m.caja(-.065,.065,4.657,9.898,z-.051,z+.051,sin='-y +y')
        m.mat='sj-metal'
        m.caja(-.187,.187,5.667,9.79,z-.036,z+.036,sin='-y +y')
    m.mat='sj-lama'
    for j in range(19):
        y=5.839+j*.168
        pieza_yz(m,-.131,.131,[(-6.9,y-.036),(6.9,y-.036),(6.9,y+.044),(-6.9,y+.044)])
    m.mat='sj-lucernario'
    m.cara([(0,8.981,-6.9),(0,9.767,-6.9),(0,9.767,6.9),(0,8.981,6.9)])
    m.mat='sj-metal'
    m.caja(-.182,.182,9.671,9.976,-6.903,6.903,sin='-z +z')
    for s in (-1,1):
        x=.476*s
        m.mat='sj-lama'
        m.caja(x-.146,x+.146,3.934,4.039,-6.901,6.901,sin='-z +z')
        for z in (-5.172,-1.724,1.724,5.172):
            m.mat='opalo'
            m.caja(x-.078,x+.078,3.908,3.941,z-1.42,z+1.42,sin='+y')
            m.mat='sj-carpinteria'
            for dz in (-1.481,1.481):
                m.caja(x-.131,x+.131,3.894,3.964,z+dz-.036,z+dz+.036,sin='+y')
    return m.objeto('Viga de andén y celosía longitudinal',luz=1.04)


def andenes_fuera():
    """Marquesinas bajas tras el puente posterior. Una viga sobre cada andén."""
    for a in E.andenes:
        x=a['x']
        b=(a['w']-.3)*.5
        m=Malla('sj-cubierta')
        fila=[(-b,5.047),(-.311,5.533),(.311,5.533),(b,5.047)]
        chapa(m,fila,.129,125.,265.,'sj-cubierta')
        m.mat='sj-piedra'
        m.caja(-.271,.271,4.751,5.416,125.,265.)
        m.mat='sj-metal'
        for s in (-1,1):
            t=b*s
            m.caja(t-.052,t+.052,4.864,5.166,125.,265.)
            for i in range(1,6):
                u=i/6.
                t=(.312+u*(b-.312))*s
                y=5.533-u*.486
                m.caja(t-.024,t+.024,y-.224,y-.127,125.,265.)
                m.caja(t-.017,t+.017,y-.003,y+.041,125.,265.)
        for z in np.linspace(125.23,264.77,25):
            for s in (-1,1):
                barra(m,(0,5.239,z),(s*b,4.802,z),'caja89x141')
        with marco(x,0):
            m.objeto('Marquesina exterior de andén',luz=1.144)
    m=Malla('sj-ladrillo')
    m.caja(-.368,.368,0,4.768,-.618,.618,sin='-y +y')
    m.mat='sj-piedra'
    m.caja(-.418,.418,4.679,4.803,-.718,.718)
    m.caja(-.313,.313,4.792,4.93,-1.451,1.451)
    m.mat='sj-carpinteria'
    m.caja(-.333,.333,3.967,4.248,-1.826,1.826)
    m.mat='opalo'
    for s in (-1,1):
        m.caja(s*.291,s*.352,3.902,4.016,-1.72,1.72)
    repetir(m.objeto('Apoyos de la prolongación',luz=1.44),
            [(x,0,z) for z in PILARES_FIN for x in AND])


def naves():
    paños=[(a,b,(a+b)*.5,(b-a)/PASO) for a,b in zip(AND,AND[1:])]
    with capa(nivel='N1',parte='cover'),marco(y=YA):
        repetir(costilla(),[(x,0,z,0,(k,1.,1.)) for a,b,x,k in paños
                for z in np.linspace(ZX,ZP,81)])
        repetir(paneles(),[(x,0,z+6.9,0,(k,1.,1.)) for a,b,x,k in paños
                for z in PILARES[:-1]])
        repetir(montante(),[(x,0,z+6.9) for x in AND for z in PILARES[1:-1]])
        # El primer vano está abierto. Al fondo de la pasarela se ven las seis
        # naves contiguas y las aletas del pórtico de entrada.
        m=Malla('sj-metal')
        m.caja(-2.116,2.116,9.738,9.891,ZX,PILARES[1],sin='-z +z')
        m.mat='sj-lama'
        for dx in np.linspace(-2.051,2.051,22):
            m.caja(dx-.049,dx+.049,9.627,9.741,ZX,PILARES[1],sin='+y -z +z')
        repetir(m.objeto('Bandeja de lamas sobre la entrada al andén',luz=.835),
                [(x,0,0) for x in AND])
        andenes_fuera()
        # Emisores de baja intensidad para el alumbrado en la posición de las canales.
        for x in AND:
            for z in np.arange(ZX+20.7,ZP,41.4):
                luz_panel(x+.868,3.898,z,.587,9.739,lm=16218,
                          color=(1.,.876,.72),visible=False)
    with capa(nivel='N1',parte='base'),marco(y=YA):
        repetir(pilar_anden(),[(x,0,z) for x in AND for z in PILARES[2:]])
        m=Malla('sj-visto')
        m.caja(-.533,.533,0.,10.021,-.846,.846,.022,sin='-y +y')
        m.mat='sj-zocalo'
        m.caja(-.555,.555,0.,.273,-.866,.866,sin='-y')
        m.mat='sj-carpinteria'
        m.caja(-.466,.466,4.633,4.805,-.927,-.79)
        for z in (-.858,.858):
            for i in range(-1,2):
                x=.179*i
                m.mat='sj-carpinteria'
                O.disco(m,x,4.718,z,.085,n=14,cara=1 if z>0 else -1)
            m.mat='sj-metal'
            m.caja(-.268,.268,4.769,5.34,z-.083,z+.09)
            m.mat='opalo'
            m.caja(-.168,.168,4.843,5.261,z-.125,z+.137,.024)
        repetir(m.objeto('Pantallas a la entrada de las naves',luz=2.132),
                [(x,0,PILARES[1]) for x in AND])
        for s in (-1,1):
            x=52.197*s
            m=Malla('sj-ladrillo')
            m.caja(x-.261,x+.261,0.,5.584,ZX,ZP,sin='-y')
            m.mat='sj-zocalo'
            m.caja(x-.287,x+.287,0.,.416,ZX,ZP,sin='-y')
            m.mat='sj-metal'
            m.caja(x-.293,x+.293,5.562,5.634,ZX,ZP)
            for z in PILARES[1:-1]:
                m.caja(x-.312,x+.312,.352,5.616,z-.069,z+.069)
            m.objeto('Cierre exterior del andén',luz=1.69)
            with capa(parte='cover'):
                xa=AND[-1] if s>0 else AND[0]
                m=Malla('sj-cubierta')
                t=sorted([(xa,9.942),(xa+s*2.53,9.762),(x,9.749)])
                chapa(m,t,.184,ZX,ZP,'sj-cubierta')
                for i in range(22):
                    y=5.712+i*.181
                    m.mat='sj-lama'
                    m.caja(x-.153,x+.153,y-.028,y+.028,ZX,ZP,sin='-z +z')
                m.objeto('Lucernario del andén extremo',luz=1.094)


def cinta():
    """Caja de la cinta. Peldaños de transición y pasamanos pertenecen al objeto móvil."""
    m=Malla('sj-ladrillo')
    # En el visor el origen de la rampa es z = −189. El cambio de pendiente se
    # produce a los 3,656 m y 3,448 m de los extremos de la pieza respectivamente.
    camino=[(ZH,0.),(-200.844,0.),(-200.388,-.031),(-199.965,-.091),
            (-199.441,-.231),(-177.886,-7.345),(-177.417,-7.457),
            (-177.113,-7.493),(-176.948,-7.5),(ZB,-7.5)]
    for s in (-1,1):
        a,b=sorted((s*1.939,s*2.166))
        pol=[(z,y+.197) for z,y in camino]
        pol.extend((z,y-1.144) for z,y in camino[::-1])
        pieza_yz(m,a,b,pol)
        # Las juntas y la albardilla de acero siguen el mismo cambio de pendiente.
        m.mat='sj-metal'
        x=2.074*s
        m.extruir(rect(0,0,.264,.063),[(x,y+.211,z) for z,y in camino])
        m.mat='sj-carpinteria'
        m.extruir(rect(0,0,.139,.049),[(x,y+.171,z) for z,y in camino])
        m.mat='sj-ladrillo'
    m.mat='sj-visto'
    zapata=[(ZH,-1.136),(-200.121,-1.136),(-177.568,-8.589),(ZB,-8.589),
            (ZB,-8.772),(-177.588,-8.772),(-200.161,-1.334),(ZH,-1.334)]
    pieza_yz(m,-2.163,2.163,zapata)
    # Bajo la parte alta queda visible el paso transversal.
    m.mat='sj-ladrillo'
    pieza_yz(m,-2.149,2.149,[(-188.86,-4.573),(-177.446,-8.357),
                             (-177.446,-8.586),(-188.86,-8.586)])
    for s in (-1,1):
        x=s*1.944
        m.mat='sj-zocalo'
        m.caja(x-.149,x+.149,YA,-4.893,-189.14,-188.86,sin='-y')
    # Fondo de la zanca, por debajo del recorrido de las bandas móviles.
    m.mat='sj-nodo'
    m.extruir(rect(0,0,3.892,.142),[(0.,y-.571,z) for z,y in camino])
    return m.objeto('Zanca y petos de ladrillo de la cinta',luz=2.75)


def antepecho(m,a,b,z,alto=1.135,y=0.,lado=1):
    """Barandilla de cristal en perfil inferior oscuro como en el porche de las rampas."""
    n=math.ceil((b-a)/2.433)
    m.mat='sj-carpinteria'
    m.caja(a,b,y-.055,y+.112,z-.073,z+.073)
    m.caja(a,b,y+alto-.04,y+alto+.002,z-.041,z+.041)
    m.mat='sj-metal'
    barra(m,(a,y+alto+.012,z),(b,y+alto+.012,z),'tubo49:8')
    mont=np.linspace(a,b,n+1)
    for x in mont:
        m.mat='sj-carpinteria'
        m.caja(x-.026,x+.026,y+.086,y+alto,z-.04,z+.04,sin='-y +y')
        for h in (.172,alto-.128):
            m.mat='acero-inox'
            m.caja(x-.042,x+.042,y+h-.024,y+h+.024,z-.046,z+.046)
    for x,u in zip(mont,mont[1:]):
        p=[(x+.033,y+.132,z),(u-.033,y+.132,z),(u-.033,y+alto-.061,z),
           (x+.033,y+alto-.061,z)]
        m.mat='sj-vidrio'
        m.cara(p[::lado])


def tablero():
    pol=unary_union([box(-XT,-301.53,XT,ZH),box(-XT,ZH,-53.86,ZX),
                     box(53.86,ZH,XT,ZX),box(-45.891,ZH,-33.741,-193.245),
                     box(-54.,-162.682,54.,-157.362)])
    # La luz de los tramos longitudinales se conserva entre las rampas.
    pol=pol.difference(F.pasos('P0',.018))
    F.losa(pol,0.,.688,mat='sj-visto',sup='sj-vestibulo',inf='sj-visto',
           nombre='Tablero del vestíbulo, sala de espera y pasarela',luz=3.12)
    m=Malla('sj-zocalo')
    tramos=[(-53.86,AND[0]-2.085)]
    tramos.extend((x+2.085,x1-2.085) for x,x1 in zip(AND[1:],AND[2:]))
    tramos.append((AND[-1]+2.085,53.86))
    for a,b in tramos:
        antepecho(m,a,b,ZH-.083,lado=-1)
    antepecho(m,-45.837,-33.794,-193.353,lado=-1)
    for x in (-45.806,-33.825):
        with marco(x,(ZH-193.245)/2.,90):
            q=Malla('sj-vidrio')
            antepecho(q,-5.51,5.51,0)
            q.objeto('Barandilla lateral de la sala',luz=.472)
    for z in (-162.554,-157.464):
        antepecho(m,-53.963,53.963,z,lado=-1 if z>-160 else 1)
        m.mat='sj-metal'
        m.caja(-53.96,53.96,-.659,-.454,z-.175,z+.175)
        m.mat='sj-carpinteria'
        m.caja(-53.93,53.93,-.33,-.282,z-.17,z+.17)
        m.mat='opalo'
        m.caja(-53.91,53.91,-.168,-.127,z-.18,z+.18)
    m.objeto('Barandillas de los desembarques y de la pasarela',luz=.921)
    # Despiece de la piedra a lo largo del corredor.
    m=Malla('sj-gris')
    for x in AND:
        m.tapa(rect(x,-230.512,.086,33.997),.002)
        for s in (-1,1):
            m.tapa(rect(x+2.123*s,-208.912,.078,8.48),.002)
    for z in (-249.01,-242.603,-236.91,-231.36,-225.5,-219.49,-214.317):
        m.tapa(rect(0,z,XH*2,.062),.0026)
    for z in (-162.303,-157.68):
        m.tapa(rect(0,z,107.706,.101),.0019)
    m.objeto('Filetes de granito',luz=.84)


def canto_portico():
    """Pantalla de hormigón con dos ménsulas, una para el puente y otra para la nave."""
    m=Malla('sj-visto')
    pol=[(-168.714,YA),(-168.714,cortes_fijos(-168.714)-.17),(-154.0,cortes_fijos(-154.)-.17),(-154.,3.422),
         (-162.994,3.422),(-162.994,-.689),(-162.136,-.689),(-162.136,-1.03),
         (-164.419,-1.03),(-164.419,YA)]
    pieza_yz(m,-.408,.408,pol)
    m.caja(-.382,.382,YA,-.688,-156.91,-154.,.014,sin='-y +y')
    m.caja(-.328,.328,-.712,-.239,-157.417,-156.844,sin='-y')
    m.caja(-.392,.392,-.24,3.438,-156.911,-154.01,sin='-y +y')
    # Arranques y juntas de tablero. El empotramiento se deja visto.
    m.mat='sj-gris'
    for z0,z1 in [(-168.716,-164.417),(-156.915,-153.998)]:
        m.caja(-.424,.424,YA,YA+.09,z0,z1,sin='-y')
    # Huellas de los separadores del encofrado.
    m.mat='sj-nodo'
    for s in (-1,1):
        for z in (-168.341,-167.111,-165.886,-164.772):
            for h in np.arange(YA+.756,13.4,1.56):
                y=min(h,cortes_fijos(z)-.679)
                if h>y:
                    continue
                m.caja(s*.405,s*.413,y-.017,y+.017,z-.019,z+.019,sin='-y +y +z -z')
    return m.objeto('Pantalla de hormigón de la pasarela',luz=2.17)


def techo_rampas():
    m=Malla('sj-lama')
    # Una sola pendiente une la cornisa de la sala y los arcos sobre cada par de vías.
    za=ZG+2.912
    zb=-174.11
    zc=-163.311
    zd=ZX
    def bajo(z):
        return 20.756-(z-ZG)*.212
    for z0,z1 in [(za,zb),(zc,zd)]:
        y0,y1=bajo(z0),bajo(z1)
        t0,t1=cortes_fijos(z0),cortes_fijos(z1)
        m.mat='sj-cubierta'
        m.cara([(-54.57,t0,z0),(-54.57,t1,z1),(54.57,t1,z1),(54.57,t0,z0)])
        m.mat='sj-intrados'
        m.cara([(-53.88,y0,z0),(53.88,y0,z0),(53.88,y1,z1),(-53.88,y1,z1)])
        m.mat='sj-metal'
        for z in [z0,z1]:
            m.caja(-54.591,54.591,bajo(z)-.37,cortes_fijos(z)+.113,z-.124,z+.124)
        # Lamas transversales bajo el plano inclinado.
        for z in np.linspace(z0+.242,z1-.241,round((z1-z0)/.485)):
            m.mat='sj-lama'
            y=bajo(z)
            m.caja(-53.892,53.892,y-.414,y+.081,z-.042,z+.042,sin='+y -x +x')
            m.mat='sj-metal'
            m.caja(-53.891,53.891,y-.434,y-.4,z-.082,z+.082,sin='+y -x +x')
        m.mat='sj-metal'
        for x in np.linspace(-54.44,54.44,79):
            barra(m,(x,t0+.016,z0),(x,t1+.016,z1),'caja42x68')
    # Las dos bandas de luz son transparentes. La de la pasarela se divide según los hastiales.
    for z0,z1,vidrio in [(ZG-.7,za,'sj-lucernario'),(zb,zc,'sj-vidrio')]:
        y0,y1=cortes_fijos(z0),cortes_fijos(z1)
        m.mat=vidrio
        m.cara([(-54.62,y0,z0),(-54.62,y1,z1),(54.62,y1,z1),(54.62,y0,z0)])
        m.mat='sj-metal'
        for x in np.linspace(-54.6,54.6,69):
            barra(m,(x,y0-.127,z0),(x,y1-.127,z1),'caja99x365')
            barra(m,(x,y0+.018,z0),(x,y1+.018,z1),'caja149x56')
        n=5 if z0>ZG else 3
        for z in np.linspace(z0,z1,n):
            y=cortes_fijos(z)
            m.caja(-54.577,54.577,y-.213,y+.035,z-.063,z+.063,sin='-x +x')
    for x in AND:
        m.mat='sj-portico'
        barra(m,(x,cortes_fijos(zb)-.524,zb),(x,cortes_fijos(zc)-.524,zc),'caja586x728')
    m.objeto('Bandejas suspendidas y ranuras de luz',luz=1.675)
    # Peto de cierre entre los seis perfiles curvos y la entrega del plano inclinado.
    m=Malla('sj-intrados')
    for a,b in zip(AND,AND[1:]):
        p=[((a+b)*.5+x*(b-a)/PASO,y+YA) for x,y in ARCO]
        for (x,y),(u,v) in zip(p,p[1:]):
            h=bajo(ZX)-.072
            m.mat='sj-intrados'
            m.cara([(x,y,ZX-.081),(x,h,ZX-.081),(u,h,ZX-.081),(u,v,ZX-.081)])
            m.mat='sj-cubierta'
            m.cara([(x,y,ZX+.079),(u,v,ZX+.079),(u,h,ZX+.079),(x,h,ZX+.079)])
    m.mat='sj-arco'
    for a,b in zip(AND,AND[1:]):
        pts=[((a+b)*.5+x*(b-a)/PASO,y+YA,ZX-.146) for x,y in ARCO]
        m.extruir(rect(0,0,.228,.151),pts,arriba=(0,0,1))
    for a,b in ((-53.894,AND[0]),(AND[-1],53.894)):
        m.caja(a,b,1.551,bajo(ZX),ZX-.11,ZX+.009)
    m.objeto('Seis bocas bajo el plano inclinado',luz=1.814)


def rampas():
    with capa(nivel='N1',parte='base'):
        repetir(cinta(),[(x,0,0) for x in AND])
        repetir(canto_portico(),[(x,0,0) for x in AND])
    with capa(nivel='P0',parte='base'):
        tablero()
    with capa(nivel='P0',parte='cover'):
        techo_rampas()


YFT=19.974
YMN=8.762
YCL=11.46
ZMEDIA=(ZT+ZG)*.5
FM=3.852


def bastidor(m,a,b,y0,y1,z,n,h=0,vidrio='sj-vidrio',metal='sj-carpinteria',
             cara=1,esp=.058,prof=.121,alf=False):
    """Retícula de montantes a paño fijo. h es el número de travesaños intermedios."""
    if b<=a or y1<=y0:
        return
    m.mat=metal
    for x in np.linspace(a,b,n+1):
        m.caja(x-esp*.5,x+esp*.5,y0,y1,z-prof*.5,z+prof*.5,sin='-y +y')
    for y in np.linspace(y0,y1,h+2):
        m.caja(a,b,y-.024,y+.024,z-prof*.438,z+prof*.438,sin='-x +x')
    if alf:
        m.caja(a,b,y0-.113,y0+.193,z-prof*.56,z+prof*.56)
    if vidrio:
        m.mat=vidrio
        puntos=[(a,y0,z),(b,y0,z),(b,y1,z),(a,y1,z)]
        m.cara(puntos[::cara])


def vidrio_embarque():
    """El frente acristalado ocupa seis luces. Al fondo se ve la cubierta de las cintas."""
    m=Malla('sj-visto')
    for x in AND:
        m.mat='sj-piedra'
        m.caja(x-1.312,x+1.312,0,YFT,ZG-.441,ZG+.394,.024,sin='-y +y')
        m.mat='sj-zocalo'
        m.caja(x-1.339,x+1.339,0.,.171,ZG-.467,ZG+.412,.012,sin='-y')
        m.mat='sj-ladrillo-sol'
        m.caja(x-1.259,x+1.259,0.,YFT,ZG+.328,ZG+2.123,sin='-y +y -z')
        m.mat='sj-carpinteria'
        m.caja(x-1.276,x+1.276,0.,.397,ZG+2.092,ZG+2.147,sin='-z -y')
    for i,(a,b) in enumerate(zip(AND,AND[1:])):
        x0,x1=a+1.302,b-1.302
        xc=(a+b)*.5
        bastidor(m,x0,x1,4.369,YFT,ZG-.236,8,2,esp=.069,prof=.243,cara=-1)
        m.mat='sj-metal'
        for x in np.linspace(x0,x1,5):
            m.caja(x-.058,x+.058,4.356,YFT,ZG-.409,ZG+.012,sin='-y +y')
        # El plano de los controles es independiente del bastidor.
        for s in (-1,1):
            t=x0 if s<0 else x1
            r=t-s*.795
            bastidor(m,min(t,r),max(t,r),.058,3.257,ZG-.111,1,cara=-1)
        bastidor(m,x0,x1,3.263,3.782,ZG-.121,8,0,cara=-1)
        m.mat='sj-carpinteria'
        m.caja(x0,x1,3.163,3.32,ZG-.343,ZG+.184,sin='-x +x')
        m.mat='sj-piedra'
        m.caja(x0,x1,3.727,4.414,ZG-.479,ZG+1.853,sin='-x +x')
        m.mat='sj-metal'
        m.caja(x0,x1,3.689,3.782,ZG-.509,ZG+2.209,sin='-x +x')
        m.caja(x0,x1,4.355,4.507,ZG-.421,ZG+2.208,sin='-x +x')
        m.mat='opalo'
        for x in np.linspace(x0+.91,x1-.91,6):
            m.caja(x-.183,x+.183,3.662,3.699,ZG+.418,ZG+.515,sin='+y')
        m.mat='sj-carpinteria'
        for e in (-1,1):
            for j in range(3):
                x=xc+e*4.144
                y=3.939+j*.132
                m.caja(x-1.157,x+1.157,y-.022,y+.025,ZG-.493,ZG-.438,sin='+z')
            for j in (-1,1):
                x=xc+e*4.144+j*.626
                m.caja(x-.031,x+.031,3.893,4.254,ZG-.499,ZG-.473,sin='+z')
        m.mat='sj-arco'
        msg='Vías  '+str(i*2+1)+' · '+str(i*2+2)
        F.texto(m,msg,xc,3.916,ZG-.502,.227,giro=180,tracking=1.09)
    m.objeto('Muro cortina de la sala de embarque',luz=2.19)
    with capa(parte='cover'):
        m=Malla('sj-ladrillo')
        m.caja(-54.281,54.281,YFT,YFT+.696,ZG-.717,ZG+1.914,sin='-x +x')
        bastidor(m,-54.279,54.279,YFT+.712,24.482,ZG+.814,68,1,vidrio='sj-lucernario',
                 metal='sj-metal',esp=.091,prof=.236)
        for x in np.linspace(-54.28,54.28,18):
            m.mat='sj-metal'
            m.caja(x-.095,x+.095,YFT+.501,24.498,ZG+.745,ZG+1.107,sin='-y +y')
        m.mat='sj-cubierta'
        m.caja(-54.446,54.446,24.408,24.728,ZG+.374,ZG+1.421)
        m.objeto('Ranura alta al pie del lucernario',luz=1.56)
    for s in (-1,1):
        a,b=sorted((AND[0 if s<0 else -1]+s*1.282,s*XH))
        m=Malla('sj-ladrillo')
        m.caja(a,b,3.864,YFT,ZG-.406,ZG+.433,sin='-x +x +y')
        m.caja(a,a+.689,0,FM,ZG-.407,ZG+1.469,sin='-y')
        m.caja(b-.687,b,0,FM,ZG-.407,ZG+1.469,sin='-y')
        m.mat='sj-zocalo'
        m.caja(a,b,3.742,3.885,ZG-.468,ZG+1.464)
        m.objeto('Paso lateral al embarque',luz=2.566)


def tobera(m,x,y,z):
    """Tobera circular de climatización en la sala."""
    m.mat='sj-metal'
    O.anillo(m,x,y,z,.144,.029,.153,n=14)
    m.mat='sj-carpinteria'
    O.disco(m,x,y,z+.03,.128,n=15)
    for j in (-1,0,1):
        m.mat='sj-metal'
        m.caja(x-.092,x+.092,y+j*.061-.009,y+j*.061+.009,z+.038,z+.087)


def billetes():
    """Los huecos altos, la galería vidriada y el zócalo de atención al viajero."""
    m=Malla('sj-piedra')
    vanos=[(-XH,-49.894),(-49.894,-34.281),(-34.281,-13.968),
           (-13.968,13.964),(13.964,24.439),(24.439,43.178),(43.178,XH)]
    for i,(a,b) in enumerate(vanos):
        for x in (a,b) if i==0 else (b,):
            m.mat='sj-piedra'
            w=.526 if abs(x)<55. else .331
            m.caja(x-w,x+w,0.,FM,ZT-3.68,ZT+.277,.016,sin='-y +y')
            m.mat='sj-zocalo'
            m.caja(x-w-.019,x+w+.019,0.,.126,ZT-.372,ZT+.296,.008,sin='-y')
        m.mat='sj-piedra'
        m.caja(a,b,3.586,FM+.094,ZT-6.994,ZT+.244,sin='-x +x')
        m.mat='sj-nodo'
        m.caja(a,b,3.501,3.627,ZT-.177,ZT+.264,sin='-x +x')
        if i==3:
            continue
        if i in (0,1,2):
            m.mat='sj-metal'
            m.caja(a+.441,b-.441,3.307,3.593,ZT-.423,ZT-.044)
            m.mat='opalo'
            m.caja(a+.764,b-.764,3.256,3.327,ZT-.236,ZT-.111)
        if i in (4,5,6):
            bastidor(m,a+.581,b-.581,3.029,3.542,ZT-.031,
                     max(2,round((b-a)/1.935)),vidrio='sj-oscuro')
    m.objeto('Frontis de servicio y pasos al porche',luz=2.664)

    m=Malla('sj-metal')
    bastidor(m,-XH,XH,FM+.034,YMN,ZT+.022,69,vidrio='sj-oscuro',
             metal='sj-metal',esp=.09,prof=.247,alf=True)
    m.mat='sj-zocalo'
    m.caja(-XH,XH,FM+.012,FM+.949,ZT-.126,ZT+.041)
    m.mat='sj-carpinteria'
    for i in range(69):
        x=-XH+(i+.5)*(2*XH/69)
        for y in (FM+.541,FM+.943):
            m.caja(x-.782,x+.782,y-.024,y+.024,ZT+.035,ZT+.079,sin='-z')
    m.mat='sj-metal'
    m.caja(-XH,XH,YMN-.143,YMN+.013,ZT-.229,ZT+.231,sin='-x +x')
    m.mat='sj-piedra'
    m.caja(-XH,XH,YMN,YCL,ZT-4.771,ZT+.214,sin='-x +x')
    m.mat='sj-nodo'
    m.caja(-XH,XH,YMN-.054,YMN+.06,ZT+.212,ZT+.236,sin='-z')
    m.objeto('Galería de fachada sobre las taquillas',luz=2.04)
    m=Malla('sj-blanco')
    for i in range(34):
        x=(i-16.5)*(2*XH/34)
        tobera(m,x,YCL-.476,ZT+.25)
    m.objeto('Toberas de la sala',luz=.633)
    with capa(parte='cover'):
        m=Malla('sj-blanco')
        ancho=2*XH/34
        for i in range(34):
            x=(i-16.5)*ancho
            a,b=x-.342*ancho,x+.342*ancho
            m.mat='sj-blanco'
            m.caja(a-.158*ancho,a,YCL,YFT,ZT-5.01,ZT+.208,sin='-y +y')
            m.caja(b,b+.158*ancho,YCL,YFT,ZT-5.01,ZT+.208,sin='-y +y')
            pieza_yz(m,a,b,[(ZT-5.027,YCL+1.027),(ZT+.224,YCL),
                            (ZT+.224,YCL-.263),(ZT-5.027,YCL-.39)])
            bastidor(m,a,b,YCL+.971,YFT,ZT-4.854,1,2,vidrio='sj-lucernario',
                     metal='sj-metal',esp=.097,prof=.136)
        m.mat='sj-ladrillo'
        for i in range(35):
            x=(i-17)*ancho
            m.caja(x-.546,x+.546,YCL-.265,YFT+.059,ZT-5.163,ZT-4.986,sin='-y +y')
        m.objeto('Treinta y cuatro huecos de la fachada de la plaza',luz=2.22)
        m=Malla('sj-gris')
        m.caja(-XH+.19,XH-.19,FM-.04,FM+.091,ZT-6.23,ZT-.101,sin='-x +x')
        m.mat='sj-blanco'
        m.caja(-XH,XH,YMN-.231,YMN+.098,ZT-6.25,ZT+.021,sin='-x +x')
        for x in np.linspace(-55.72,55.72,18):
            m.mat='sj-piedra'
            m.caja(x-.122,x+.122,FM+.078,YMN-.147,ZT-6.06,ZT-5.734,sin='-y +y')
            m.mat='sj-metal'
            m.caja(x-.754,x+.754,YMN-.329,YMN-.202,ZT-3.118,ZT-2.787)
            m.mat='opalo'
            m.caja(x-.689,x+.689,YMN-.358,YMN-.324,ZT-3.041,ZT-2.867,sin='+y')
        bastidor(m,-XH,XH,FM+.089,YMN-.237,ZT-6.098,53,1,vidrio='sj-vidrio')
        m.objeto('Galería elevada bajo los huecos',luz=1.308)

def testeros():
    # Cada pared corta queda orientada hacia el vestíbulo. El paso central
    # conecta la avenida de Kansas City y la banda de servicio opuesta.
    w=(ZG-ZT)*.5
    for s in (-1,1):
        with marco(s*XH,ZMEDIA,-s*90):
            m=Malla('sj-piedra')
            if s==-1:
                vanos=[(-w,-7.789),(7.789,w)]
            else:
                vanos=[(-w,-13.183),(13.183,w)]
            for a,b in vanos:
                m.caja(a,b,0.,3.794,-1.042,.118,sin='-y +y')
                m.mat='sj-zocalo'
                m.caja(a,b,0.,.158,-.074,.146,sin='-y')
                m.mat='sj-piedra'
            m.caja(-w,w,3.746,FM+.233,-1.131,.181,sin='-x +x')
            if s==-1:
                for t in (-1,1):
                    a,b=sorted((t*4.681,t*7.755))
                    bastidor(m,a,b,.018,3.479,.025,3,vidrio='sj-vidrio',alf=True)
                m.mat='sj-nodo'
                m.caja(-7.769,7.769,3.358,3.772,-.045,.164,sin='-x +x')
                m.mat='opalo'
                m.caja(-7.503,7.503,3.311,3.383,.022,.121,sin='+y')
            bastidor(m,-w,w,FM+.167,YMN-.029,-.01,19,vidrio='sj-oscuro',alf=True,
                     metal='sj-metal',esp=.072,prof=.214)
            m.mat='sj-blanco'
            m.caja(-w,w,YMN-.201,YCL,-1.239,.071,sin='-x +x')
            m.mat='sj-metal'
            m.caja(-5.11,5.11,YMN+.466,YMN+.615,.012,.768,sin='-z')
            m.objeto('Testero de la sala de viajeros',luz=2.387)
            with capa(parte='cover'):
                m=Malla('sj-blanco')
                grupos=[(i*3.746-1.073,i*3.746+1.073) for i in (-2,-1,0,1,2)]
                for a,b in zip([-w,*[b for a,b in grupos]],
                               [*[a for a,b in grupos],w]):
                    m.mat='sj-blanco'
                    m.caja(a,b,YCL,YFT,-1.691,.069,sin='-y +y')
                    m.mat='sj-ladrillo'
                    m.caja(a,b,YCL-.121,YFT+.16,-1.836,-1.667,sin='-y +y')
                for a,b in grupos:
                    bastidor(m,a,b,YCL,YFT,-1.743,1,2,vidrio='sj-lucernario')
                    m.mat='sj-piedra'
                    pieza_yz(m,a,b,[(-1.718,YCL+.628),(.069,YCL),(.069,YCL-.116),
                                    (-1.718,YCL-.054)])
                m.objeto('Cinco ventanas altas del testero',luz=2.127)


def techo_sala():
    # Bandejas registrables, placas de absorción y luz empotrada.
    m=Malla('sj-plafon')
    m.caja(-XH-1.73,XH+1.73,YFT,YFT+.388,ZT-5.215,ZG+.82)
    m.mat='sj-ladrillo'
    for s in (-1,1):
        m.caja(s*(XH+1.45),s*(XH+1.92),YFT-.109,ALTO+.074,ZT-5.363,ZG+.86)
    m.caja(-XH-1.788,XH+1.788,YFT-.104,ALTO,ZT-5.48,ZT-4.839,sin='-x +x')
    z0,z1=ZT-5.467,ZG+.862
    m.mat='sj-metal'
    for z in np.linspace(z0,z1,24):
        m.caja(-XH,XH,YFT-.027,YFT+.001,z-.018,z+.018,sin='-x +x +y')
    for x in np.linspace(-XH,XH,69):
        m.caja(x-.018,x+.018,YFT-.032,YFT+.004,z0,z1,sin='-z +z +y')
    m.mat='sj-cubierta'
    # Línea quebrada de los remates en la sección transversal 209678.
    fila=[(x,ALTO-(.837 if j%2 else 0.)) for j,x in enumerate(np.linspace(-XH-1.885,XH+1.885,37))]
    chapa(m,fila,.085,z0,z1,'sj-cubierta')
    m.mat='sj-metal'
    for x,h in fila:
        m.caja(x-.046,x+.046,h-.035,h+.061,z0,z1,sin='-z +z')
    m.caja(-XH-2.003,XH+2.003,ALTO-.018,ALTO+.138,z0-.067,z0+.226)
    for s in (-1,1):
        x=s*(XH+1.769)
        m.caja(x-.302,x+.302,ALTO,ALTO+.187,z0-.194,z1)
    m.objeto('Techo de la sala y faldones superiores',luz=1.654)
    m=Malla('sj-metal')
    m.torno([(.322,0.),(.332,-.093),(.31,-.133),(.256,-.132),(.238,-.04)],n=20)
    m.mat='opalo'
    m.torno([(.247,-.091),(0.,-.084)],n=20)
    posiciones=[(x,YFT,z) for x in np.linspace(-54.579,54.579,13)
                for z in np.linspace(ZT+2.689,ZG-2.753,5)]
    repetir(m.objeto('Foco empotrado de la sala',luz=0.),posiciones)
    for x,_,z in posiciones[::2]:
        luz_panel(x,YFT-.161,z,.72,.72,lm=23718,color=(1.,.928,.816),visible=False)


def vestibulo():
    with capa(nivel='P0',parte='base'):
        vidrio_embarque()
        billetes()
        testeros()
    with capa(nivel='P0',parte='cover'):
        techo_sala()


# Distancia a los extremos y al centro leída sobre la ortofoto del PNOA.
def borde_alto(x):
    return -287.57+18.075*((x-.25)/74.)**2


def cota_alta(x):
    return 13.96-6.264*((x-.25)/74.)**2


def borde_bajo(x):
    return -296.18+25.298*((x+1.236)/75.236)**2


def cota_baja(x):
    return 6.37-.383*((x+1.236)/75.236)**2


def dosel():
    m=Malla('sj-cubierta')
    z0=ZT-5.01
    # El faldón y el peto se trazan con dos curvas diferentes, como en la sección.
    def faldon(u,v):
        x=(2*u-1)*XT
        y=cota_alta(x)-2.137*v*(1-(x/XT)**2)
        return x,y,borde_alto(x)+v*(z0-borde_alto(x))
    m.rejilla(faldon,72,8,haz=False)
    m.mat='sj-plafon'
    m.rejilla(lambda u,v:(faldon(u,v)[0],faldon(u,v)[1]-.371,faldon(u,v)[2]),72,8)
    m.mat='sj-metal'
    for x in np.linspace(-XT,XT,53):
        u=(x/XT+1)/2.
        a,b=faldon(u,0.),faldon(u,1.)
        barra(m,(a[0],a[1]+.016,a[2]),(b[0],b[1]+.016,b[2]),'caja49x81')
    camino=[(x,cota_alta(x),borde_alto(x)) for x in np.linspace(-XT,XT,97)]
    m.mat='sj-metal'
    m.extruir(rect(0,-.214,1.27,.392),camino)
    m.mat='sj-carpinteria'
    m.extruir(rect(0,-.385,1.41,.054),camino)
    m.mat='sj-portico'
    m.extruir(rect(0,-.057,1.378,.121),camino)
    m.objeto('Faldón de la fachada elíptica',luz=1.575)
    # Una banda acristalada corre por debajo de la curva de la cornisa.
    m=Malla('sj-ladrillo')
    def punto(x,lo):
        z=borde_alto(x)+1.08
        y=cota_alta(x)
        return x,y-lo,z
    for a,b,n,ventanas in [(-XT,-38.1,19,False),(-38.1,35.6,47,True),(35.6,XT,19,False)]:
        ar=np.linspace(a,b,n+1)
        for x,t in zip(ar,ar[1:]):
            p,q=punto(x,.424),punto(t,.424)
            r,l=punto(x,3.249),punto(t,3.249)
            m.mat='sj-oscuro' if ventanas else 'sj-ladrillo-sol'
            if ventanas or (r[1]>cota_baja(x)-.051 and l[1]>cota_baja(t)-.051):
                m.cara([p,q,l,r])
            if ventanas:
                m.mat='sj-metal'
                m.caja(x-.045,x+.045,r[1],p[1],r[2]-.113,r[2]+.086,sin='-y +y')
                barra(m,r,l,'caja122x98')
            m.mat='sj-ladrillo'
            y0=cota_baja(x)-.051
            y1=cota_baja(t)-.051
            if not ventanas:
                # Inscribir el tramo ciego en un solo plano para no cruzar el alero.
                m.mat='sj-ladrillo-sol'
            if r[1]>y0 and l[1]>y1:
                m.cara([r,l,(t,y1,l[2]),(x,y0,r[2])])
            elif not ventanas:
                m.mat='sj-ladrillo-sol'
                m.cara([p,q,(t,y1,l[2]),(x,y0,r[2])])
    m.objeto('Peto curvo y ventana corrida',luz=2.405)
    m=Malla('sj-plafon')
    a,b=-XT,46.37
    def marquesina(u,v,d=0.):
        x=a+(b-a)*u
        z=borde_bajo(x)
        return x,cota_baja(x)+d,z+(-268.063-z)*v
    m.rejilla(lambda u,v:marquesina(u,v,-.48),76,4)
    m.mat='sj-cubierta'
    m.rejilla(marquesina,76,4,haz=False)
    m.mat='sj-metal'
    filo=[marquesina(u,0.) for u in np.linspace(0,1,77)]
    m.extruir(rect(0,-.276,.328,.557),filo)
    m.mat='sj-portico'
    m.extruir(rect(0,-.05,.404,.139),filo)
    m.mat='sj-nodo'
    m.extruir(rect(0,-.443,.388,.041),filo)
    for x in (a,b):
        m.caja(x-.121,x+.121,cota_baja(x)-.482,cota_baja(x)+.016,borde_bajo(x),-268.07)
    m.mat='sj-metal'
    for x in np.linspace(a+.114,b-.114,38):
        y=cota_baja(x)-.487
        m.caja(x-.022,x+.022,y-.013,y+.033,borde_bajo(x),-268.068,sin='+y -z +z')
    # Los pliegues del interior se recogen en el encuentro con el cuerpo de acceso.
    for x in np.linspace(-44.77,44.77,23):
        y=cota_baja(x)-.514
        barra(m,(x,y-.901,-269.61),(x,y,-280.233),'caja164x391')
        m.caja(x-.261,x+.261,y-1.133,y-.905,-271.146,-269.297,sin='+y')
    m.objeto('Ala de hormigón sobre los taxis',luz=2.482)
    m=Malla('sj-lama')
    m.torno([(.202,.02),(.204,-.051),(.18,-.081),(.141,-.075),(.137,-.031)],n=16)
    m.mat='opalo'
    m.torno([(.141,-.063),(0.,-.06)],n=16)
    activos=[(x,cota_baja(x)-.495,z) for x in np.linspace(-65.061,44.178,20)
             for z in np.arange(-272.391,-295.7,-4.186) if z>borde_bajo(x)+.955]
    repetir(m.objeto('Ojos de luz del porche',luz=0.),activos)
    for x,y,z in activos[::6]:
        luz_panel(x,y-.094,z,.34,.34,lm=2374,color=(.929,1.,.959),visible=False)


def calle():
    m=Malla('sj-ladrillo')
    # Pilares cilíndricos desnudos, con la junta perimetral en el arranque.
    apoyos=[]
    for x in (-55.66,-37.16,-18.54,.0,18.54,37.16):
        z=-282.879 if x>-55. else -280.391
        y=cota_baja(x)
        m.mat='sj-visto'
        m.torno([(.868,0.),(.866,y-.574),(.854,y-.493)],x,z,n=28)
        m.mat='sj-metal'
        m.torno([(.874,y-.627),(.886,y-.523),(.876,y-.475),(.761,y-.446)],x,z,n=28)
        m.mat='sj-gris'
        m.torno([(.892,-.121),(.892,.116),(.819,.123)],x,z,n=28)
        for h in (1.935,3.941):
            m.torno([(.868,h),(.869,h+.016)],x,z,n=28)
        apoyos.append((x,z))
    m.objeto('Seis apoyos del porche',luz=3.12)
    m=Malla('sj-ladrillo')
    # Dos caras de la elipse dejan ver la serie de machones y el acceso.
    zp=-269.102
    for a,b,n in [(-XT,-15.08,13),(15.08,XT,13)]:
        xi=np.linspace(a,b,n+1)
        for i,(x,t) in enumerate(zip(xi,xi[1:])):
            u=x+(t-x)*.518
            m.mat='sj-ladrillo-sol'
            m.caja(x,u,0.,4.117,zp-.273,zp+1.022,sin='+y -y')
            m.mat='sj-zocalo'
            m.caja(x-.019,u+.019,0,.115,zp-.295,zp+.227,sin='-y')
            bastidor(m,u,t,.025,4.112,zp+.163,2,1,vidrio='sj-oscuro',cara=-1,alf=True)
            bastidor(m,x,t,4.069,6.422,zp-.184,3,vidrio='sj-oscuro',cara=-1)
            m.mat='sj-metal'
            m.caja(x,t,4.011,4.128,zp-.341,zp+.202,sin='-x +x')
            if x>45.:
                y=cota_alta(x)
                h=cota_alta(t)
                m.mat='sj-ladrillo-sol'
                m.cara([(x,y-.445,zp-.2),(t,h-.445,zp-.2),
                        (t,6.418,zp-.2),(x,6.418,zp-.2)])
    m.mat='sj-ladrillo'
    for j in (-1,1):
        m.caja(j*14.971,j*15.794,0.,6.467,zp-.728,zp+1.123,.013,sin='-y')
    z=zp+.019
    bastidor(m,-15.014,15.014,3.252,6.35,z,17,1,vidrio='sj-vidrio',cara=-1)
    w=15./4
    for i,x in enumerate((-11.25,-3.75,3.75,11.25)):
        for lado in (-1,1):
            a,b=sorted((x+1.711*lado,x+w*lado))
            bastidor(m,a,b,0.,3.217,z,2,vidrio='sj-vidrio',cara=-1,alf=True)
        J.puerta('P0',x,0.,z,3.305,3.103,180,mat='sj-carpinteria',vidrio='sj-vidrio')
        m.mat='sj-carpinteria'
        m.caja(x-3.751,x+3.751,3.146,3.507,z-.213,z+.412)
    m.objeto('Accesos bajo la marquesina curva',luz=2.448)
    with capa(parte='cover'):
        m=Malla('sj-plafon')
        m.caja(-XT,XT,5.697,6.11,zp,ZT-6.089,sin='-x +x')
        m.mat='sj-ladrillo-sol'
        for s in (-1,1):
            m.caja(s*XT,s*(XT-.466),0.,7.498,zp-.209,ZT-4.977,sin='-y +y')
        for x in np.arange(-14.11,14.22,2.47):
            m.mat='sj-metal'
            m.caja(x-.043,x+.043,5.617,5.705,zp,ZT-5.963,sin='+y')
        for z in np.arange(-267.381,-255.6,3.473):
            m.mat='opalo'
            m.caja(-14.149,14.149,5.632,5.674,z-.073,z+.073,sin='+y')
            luz_panel(.916,5.571,z,12.884,.43,lm=12209,color=(1.,.902,.713),visible=False)
        m.objeto('Techo de la galería de acceso',luz=2.041)


def darsena():
    # Plataforma de acceso, recortada donde pasan las doce vías.
    m=Malla('sj-visto')
    m.caja(-74.01,74.01,-.879,-.012,-312.832,-301.53,sin='+y')
    m.mat='sj-gris'
    m.caja(-74.122,74.122,-1.481,-.889,-313.041,-311.89)
    m.mat='sj-visto'
    for x in AND:
        m.caja(x-.562,x+.562,YA-1.047,-1.447,-312.798,-311.287,sin='-y +y')
    m.objeto('Boca del paso inferior',luz=1.32)
    F.pavimento(box(-74.,-312.828,74.,-301.53),-.006,'adoquin',
                'Parada de autobuses junto a la plaza',luz=2.158)
    # Laterales del porche y calzada hacia el acceso de la avenida.
    F.losa(box(-82.6,-294.171,-74.,-153.817),0.,1.014,sup='adoquin',
           inf='sj-visto',nombre='Acera de la avenida',luz=2.48)
    F.losa(box(-95.5,-294.17,-82.6,-153.82),-.062,1.014,sup='asfalto',
           inf='sj-visto',nombre='Parada de taxis de Kansas City',luz=1.53)
    for x0,x1,z0,z1 in [(-95.5,-74.,-294.17,-153.82),(54.6,74.,-301.49,-154.01)]:
        m=Malla('sj-ladrillo')
        m.caja(x0,x1,YA-1.109,-.694,z0,z1,sin='-y +y')
        m.objeto('Contención de la plaza elevada',luz=1.328)
    recorrido=[(-73.914,-277.674),(-56.391,-279.975),(-45.012,-280.411),
               (43.882,-280.411),(57.909,-279.739),(73.95,-277.203),
               (73.97,-286.554),(57.68,-288.736),(40.097,-289.214),
               (-44.93,-289.214),(-57.268,-288.661),(-73.963,-286.161)]
    F.pavimento(Polygon(recorrido),.007,'asfalto','Rodadura bajo el porche',luz=1.98)
    m=Malla('pintura-vial')
    for x in np.arange(-47.631,51.32,6.256):
        m.tapa(rect(x,-286.284,2.738,.102),.016)
    for x in np.arange(6.11,12.87,1.023):
        m.tapa(rect(x,-284.862,.465,8.594),.018)
    for z in np.arange(-279.,-161.,7.023):
        m.tapa(rect(-88.691,z,.104,3.273),-.054)
    m.mat='banda-ambar'
    m.tapa(rect(.426,-280.611,88.43,.123),.014)
    m.tapa(rect(-82.981,-223.146,.146,104.164),-.053)
    m.objeto('Señalización de superficie de la parada',luz=.731)
    for x in np.arange(-51.,51.,3.51):
        if abs(x)<14.523:
            continue
        objeto('bolardo','P0',x,0.,-278.937)
    for x in (-56.11,-17.573,17.392,39.441):
        objeto('papelera','P0',x,0.,-276.972)
    for x in (-42.931,-33.278,-22.112,-11.346,23.442,31.516):
        objeto('taxi-sevilla','P0',x,.013,-281.968,-90)


def plaza():
    with capa(nivel='P0',parte='cover'):
        dosel()
    with capa(nivel='P0',parte='base'):
        calle()
        darsena()
        explanada()

def explanada():
    """Continuidad de la plataforma exterior hasta la boca abierta del lado sur."""
    m=Malla('sj-visto')
    m.caja(-53.68,53.68,-1.082,-.149,-350.95,-312.819,sin='+y -x +x')
    for s in (-1,1):
        m.caja(53.60*s,100.45*s,YA-1.153,-.149,-350.93,-312.841,sin='+y -y')
        m.caja(73.992*s,100.45*s,YA-1.153,-.149,-312.842,-296.126,sin='+y -y')
        m.caja(53.62*s,53.91*s,YA-1.162,-1.063,-351.783,-301.446,sin='+y -y')
    m.caja(-53.86,53.86,-1.43,-.23,-351.25,-350.831)
    for x in AND:
        m.caja(x-.486,x+.486,YA-1.081,-1.018,-351.017,-350.115)
        m.caja(x-.477,x+.477,YA-1.081,-1.028,-331.121,-329.564)
    m.objeto('Boca y estribos de la plaza elevada',luz=1.179)
    g=unary_union([box(-100.45,-350.93,100.45,-312.827),
                   box(73.99,-312.859,100.45,-296.12),
                   box(-100.45,-312.859,-73.99,-296.12)])
    F.pavimento(g,-.148,'adoquin','Plaza sobre el paso inferior',luz=1.19)
    m=Malla('sj-gris')
    # Elipse de la isleta de la plaza, obtenida de la planta del edificio.
    p=[(2.4+31.387*math.cos(t),-328.89+11.319*math.sin(t))
       for t in np.linspace(0,math.tau,73,endpoint=False)]
    m.prisma(p,-.172,-.033,sin='-y +y')
    m.mat='sj-anden'
    m.tapa(p,-.032)
    m.mat='sj-zocalo'
    m.extruir(rect(0,0,.373,.129),[(x,-.089,z) for x,z in p],cerrado=True)
    for s in (-1,1):
        x=s*74.
        fila=[(x,-.003,-311.148),(x,-.005,-295.118),(x+s*3.79,-.157,-295.118),
              (x+s*3.79,-.157,-311.148)]
        m.mat='sj-gris'
        m.cara(fila[::s])
    m.objeto('Bordillos de la isleta',luz=1.172)
    # El acceso de la avenida se prolonga hasta la boca de la plaza en la maqueta.
    for s in (-1,1):
        m=Malla('sj-visto')
        a,b=sorted((s*73.998,s*95.491))
        m.caja(a,b,YA-1.156,-.155,-296.197,-294.169,sin='-y +y')
        m.mat='adoquin'
        m.tapa(rect((a+b)*.5,-295.148,b-a,2.039),-.14)
        m.objeto('Encuentro de la acera y la plaza',luz=1.004)
    # El peto queda retranqueado respecto de la boca del túnel.
    m=Malla('sj-visto')
    m.caja(-54.808,54.808,-.177,.136,-350.836,-350.287)
    m.mat='sj-metal'
    for x in np.linspace(-54.61,54.61,53):
        m.caja(x-.041,x+.041,.132,.962,-350.599,-350.516)
    for y in (.308,.609,.975):
        m.caja(-54.682,54.682,y-.033,y+.033,-350.594,-350.517)
    m.objeto('Peto sobre el paso ferroviario',luz=1.252)


def galeria(s):
    """Cuatro vanos en dos órdenes dan al espacio de las cintas."""
    x0=s*53.89
    x1=s*60.796
    m=Malla('sj-ladrillo-sol')
    x0a,x0b=sorted((x0-s*.106,x0+s*.683))
    a,b=sorted((x0,x1))
    # La pasarela cruza las seis naves entre las dos galerías.
    vanos=[(-207.591,-200.012),(-196.13,-188.574),
           (-184.681,-177.126),(-173.233,-165.676)]
    y1,y2,y3,y4=.0,3.966,5.306,10.052
    for z0,z1 in zip([ZG+1.26,*[t for z,t in vanos]],[*[z for z,t in vanos],-162.861]):
        m.caja(x0a,x0b,y1,y4,z0,z1,sin='-y +y')
    for z,t in vanos:
        m.mat='sj-ladrillo-sol'
        m.caja(x0a,x0b,y2,y3,z,t,sin='-z +z')
        m.mat='sj-piedra'
        m.caja(x0a-.024,x0b+.024,y2-.065,y2+.035,z,t,sin='-z +z')
        m.caja(x0a-.024,x0b+.024,y3-.066,y3+.035,z,t,sin='-z +z')
        for y in (0.,y3):
            with marco(x0+s*.134,(z+t)*.5,-s*90):
                q=Malla('sj-carpinteria')
                antepecho(q,(z-t)*.5,(t-z)*.5,0.,y=y,alto=1.106)
                q.objeto('Antepecho de la galería',luz=.662)
    m.mat='sj-ladrillo'
    m.caja(x0a,x0b,0.,10.027,-157.321,ZX+.025,sin='-y +y')
    m.caja(x0a,x0b,4.213,10.036,-162.872,-157.305,sin='-z +z')
    m.mat='sj-metal'
    m.caja(x0a-.072,x0b+.072,4.169,4.271,-162.915,-157.311)
    m.mat='sj-ladrillo-sol'
    m.caja(x0a,x0b,0.,4.211,ZG-1.727,ZG+1.326,sin='-y +y')
    m.objeto('Huecos de la galería de las rampas',luz=2.53)
    # Piso superior no jugable. La sala y los tránsitos públicos están debajo.
    with capa(parte='cover'):
        m=Malla('sj-ladrillo-sol')
        def t(z):
            return max(10.285,cortes_fijos(z)-.083)
        pieza_yz(m,x0a,x0b,[(ZG+1.231,y4),(ZG+1.231,t(ZG+1.231)),(-163.861,t(-163.861)),
                            (-154.,t(-154.)),(-154.,y4)])
        m.mat='sj-visto'
        m.caja(a,b,4.527,y3-.011,ZG,ZX,sin='-x +x')
        m.mat='sj-plafon'
        m.caja(a,b,4.463,4.548,ZG,ZX,sin='-x +x +y')
        m.caja(a,b,10.519,10.838,ZG,ZX,sin='-x +x')
        m.mat='sj-cubierta'
        m.caja(a,b,10.84,11.012,ZG,ZX,sin='-x +x')
        m.mat='sj-metal'
        barra(m,(x0,cortes_fijos(ZG)-.044,ZG),
              (x0,cortes_fijos(-163.867)-.044,-163.867),'caja874x177')
        m.objeto('Remate de la galería y faldón',luz=1.481)
    # La pared opuesta se retranquea detrás de los huecos.
    m=Malla('sj-ladrillo')
    xa,xb=sorted((x1-s*.349,x1+s*.238))
    huecos=[(-212.214,-207.25),(-204.711,-201.45),(-199.046,-195.844),
            (-193.41,-190.236),(-187.822,-184.64),(-182.227,-179.045),
            (-176.628,-173.459),(-171.042,-167.87),(-165.451,-162.282)]
    for z0,z1 in zip([ZG,*[v for z,v in huecos]],[*[z for z,v in huecos],ZX]):
        m.mat='sj-ladrillo-sol'
        m.caja(xa,xb,0.,10.614,z0,z1,sin='-y +y')
    for j,(z,t) in enumerate(huecos):
        with marco(x1,(z+t)/2.,-s*90):
            q=Malla('sj-ladrillo')
            w=(t-z)*.5
            q.caja(-w,w,3.375,5.341,-.286,.329,sin='-x +x')
            q.caja(-w,w,9.801,10.612,-.286,.329,sin='-x +x')
            if j or s>0:
                bastidor(q,-w,w,.073,3.397,.084,2,vidrio='sj-oscuro',alf=True)
            bastidor(q,-w,w,5.311,9.823,.084,2,vidrio='sj-oscuro',alf=True)
            q.objeto('Carpintería de los corredores',luz=1.511)
    m.mat='sj-ladrillo'
    m.caja(a,b,0.,10.768,ZX,ZX+.486,sin='-x +x')
    m.objeto('Hoja exterior del corredor',luz=2.134)


def costado(s):
    """Fachada de lamas horizontales, aleros y soportales junto a los andenes."""
    x0,x1=s*60.63,s*74.
    xa,xb=sorted((x0,x1))
    mirador=(x0+x1)*.5
    with capa(parte='cover'):
        m=Malla('sj-cubierta')
        puntos=sorted([(x0,11.033),(x1,8.243)])
        chapa(m,puntos,.216,-254.416,ZX,'sj-cubierta')
        m.mat='sj-metal'
        for z in np.linspace(-254.416,ZX,64):
            barra(m,(x0,11.017,z),(x1,8.279,z),'caja94x93')
        for z in (-254.341,ZX):
            barra(m,(x0,10.891,z),(x1,8.097,z),'caja431x308')
        m.caja(x1-.483,x1+.483,7.901,8.349,-254.466,ZX+.226)
        m.mat='sj-carpinteria'
        m.caja(x1-.514,x1+.514,7.978,8.057,-254.454,ZX+.197)
        m.mat='sj-plafon'
        m.caja(xa,xb,4.073,4.451,-254.416,ZX)
        m.objeto('Alero longitudinal del cuerpo bajo',luz=1.615)
    m=Malla('sj-carpinteria')
    ejes=np.linspace(-254.252,ZX,25)
    for z in ejes:
        m.caja(x1-.134,x1+.134,.011,7.941,z-.144,z+.144,sin='-y +y')
        m.mat='sj-piedra'
        m.caja(x1-.182,x1+.182,0.,.243,z-.185,z+.185)
        m.mat='sj-carpinteria'
    for y,h in [(3.94,.253),(7.657,.133)]:
        m.caja(x1-.247,x1+.247,y,y+h,-254.446,ZX,sin='-z +z')
    m.mat='sj-lama'
    for j in range(18):
        y=4.267+j*.193
        pts=sorted([(x1+s*.202,y-.064),(x1-s*.134,y+.078)])
        chapa(m,pts,.041,-254.396,ZX,'sj-lama')
    m.objeto('Lamas y montantes de la fachada lateral',luz=2.214)
    m=Malla('sj-ladrillo')
    for z0,z1 in [(-254.541,-242.773),(-221.902,ZX)] if s<0 else [(-254.52,ZX)]:
        x=x1-s*2.081
        with marco(x,(z0+z1)/2.,s*90):
            b=(z1-z0)*.5
            q=Malla('sj-ladrillo')
            q.caja(-b,b,0.,1.218,-.413,.022,sin='-y')
            q.caja(-b,b,3.66,4.12,-.406,.023,sin='+y')
            n=max(1,round(2*b/1.53))
            bastidor(q,-b,b,1.203,3.689,-.073,n,vidrio='sj-oscuro',alf=True)
            bastidor(q,-b,b,4.23,7.843,-.534,n,vidrio='sj-oscuro',alf=True)
            q.objeto('Cierre bajo las lamas',luz=1.868)
    if s<0:
        # Acceso por la avenida de Kansas City.
        with marco(x1-s*2.083,-232.342,s*90):
            q=Malla('sj-ladrillo')
            for j in (-1,1):
                a,b=sorted((j*4.391,j*10.438))
                q.caja(a,b,0.,4.119,-.414,.021,sin='-y +y')
                q.mat='sj-zocalo'
                q.caja(a,b,0.,.113,-.432,.064,sin='-y')
                q.mat='sj-ladrillo'
            bastidor(q,-4.41,4.41,3.181,4.057,-.083,5)
            q.mat='sj-metal'
            q.caja(-4.456,4.456,3.076,3.292,-.125,.141)
            q.objeto('Embocadura de Kansas City',luz=2.353)
        J.placa('Sevilla Santa Justa',-72.544,3.617,-232.343,8.16,h=.584,giro=-90,fondo='sj-cartel')
    m.mat='sj-ladrillo'
    m.caja(xa,xb,0.,8.022,ZX-.441,ZX,sin='-y +y')
    m.objeto('Testero lateral',luz=1.983)
    if s>0:
        m=Malla('sj-piedra')
        for i in range(12):
            x=74.+.446*i
            h=-.155*(i+1)
            m.caja(x,x+.449,h-.182,h,-296.126,-154.01,sin='-y -x -z +z')
        m.mat='sj-visto'
        m.caja(74.,79.368,YA-1.036,-1.859,-296.126,-154.01,sin='-y -x')
        m.objeto('Gradas exteriores de la plaza',luz=1.847)


def puente_posterior():
    """Testero secundario sobre las vías, visto desde el extremo norte."""
    z0,z1=121.99,130.426
    with capa(nivel='N1',parte='base'):
        m=Malla('sj-ladrillo-sol')
        for x in AND:
            m.caja(x-.607,x+.607,YA,-1.107,121.64,124.561,.013,sin='-y +y')
            m.mat='sj-visto'
            m.caja(x-.987,x+.987,-1.623,-.721,121.49,124.923)
            m.mat='sj-ladrillo-sol'
        for s in (-1,1):
            m.caja(s*52.13,s*53.01,YA-1.059,-.76,z0,z1,sin='-y +y')
        m.objeto('Apoyos del puente transversal',luz=2.063)
    with capa(nivel='P0',parte='cover'):
        m=Malla('sj-visto')
        m.caja(-59.161,58.646,-.786,.021,z0,z1)
        m.mat='sj-ladrillo'
        for a,b in [(-59.187,-47.997),(47.073,58.693)]:
            m.caja(a,b,-.182,9.782,z0,z1)
        m.caja(-47.997,47.073,-.166,1.283,z0,z1)
        m.caja(-47.997,47.073,3.142,9.823,z0,z1,sin='-x +x')
        bastidor(m,-47.989,47.074,1.283,3.17,z1-1.98,54,vidrio='sj-oscuro')
        for x in np.linspace(-47.41,46.84,53):
            m.mat='sj-ladrillo-sol'
            m.caja(x-.137,x+.139,1.224,3.19,z1-1.895,z1-.281,sin='-y +y')
        m.mat='sj-metal'
        m.caja(-47.997,47.073,3.125,3.342,z1-2.,z1+.974)
        m.caja(-59.436,59.108,9.746,9.979,z0-.372,z1+.482)
        m.mat='sj-cubierta'
        m.caja(-59.387,59.104,9.973,10.114,z0-.382,z1+.438)
        m.objeto('Edificio sobre las vías en el fondo de la estación',luz=1.981)


def laterales():
    with capa(nivel='P0',parte='base'):
        for s in (-1,1):
            galeria(s)
            costado(s)
    puente_posterior()


def ventanilla():
    """Un puesto de venta de billetes, visto desde el lado público."""
    m=Malla('sj-metal')
    m.caja(-1.043,1.043,.044,.931,-.791,.028,.012,sin='-y')
    m.mat='sj-zocalo'
    m.caja(-1.099,1.099,0.,.124,-.795,.069,.009,sin='-y')
    m.mat='sj-piedra'
    m.caja(-1.093,1.093,.912,.997,-.819,.264,.017)
    m.mat='sj-gris'
    m.caja(-1.013,1.013,.167,.837,.012,.043,.013,sin='-z')
    m.mat='sj-metal'
    for x in (-1.023,1.023):
        m.caja(x-.053,x+.053,.119,2.597,-.152,.107,.009,sin='-y +y')
        m.caja(x-.086,x+.086,.967,1.014,-.189,.137,.007)
    # Hueco inferior y bandeja del mostrador.
    m.caja(-.318,.318,.992,1.023,-.247,.232,.008)
    m.mat='sj-nodo'
    m.caja(-.283,.283,1.014,1.03,-.198,.209,.006)
    m.mat='sj-vidrio'
    m.cara([(-.972,1.17,-.023),(.972,1.17,-.023),(.972,2.633,-.023),(-.972,2.633,-.023)])
    m.mat='sj-metal'
    m.caja(-.971,.971,1.147,1.201,-.072,-.006,.005)
    m.mat='antracita'
    m.caja(.335,.714,.978,1.013,-.608,-.269,.012)
    m.caja(.478,.574,1.001,1.324,-.476,-.368,.007)
    m.caja(.219,.823,1.151,1.518,-.436,-.366,.014)
    m.mat='sj-reflector'
    m.caja(.264,.779,1.188,1.49,-.372,-.364)
    m.mat='sj-metal'
    for h in (1.273,1.307):
        m.caja(.371,.667,h-.004,h+.004,-.367,-.359)
    m.mat='sj-carpinteria'
    m.caja(-.712,-.499,.987,1.063,.017,.217,.009)
    m.mat='sj-reflector'
    m.caja(-.687,-.523,1.057,1.074,.042,.131,.005)
    m.mat='sj-metal'
    m.torno([(0.,1.001),(.061,1.001),(.076,1.04),(.043,1.067)],-.412,.103,n=12)
    barra(m,(-.412,1.023,.102),(-.394,1.353,.04),'tubo14:6')
    m.mat='sj-carpinteria'
    O.bola(m,-.394,1.353,.04,.027,n=8,alto=.042)
    m.caja(-.392,.227,.867,1.013,-1.839,-1.42,.041)
    m.caja(-.391,.225,1.008,1.519,-1.836,-1.765,.037)
    m.mat='sj-metal'
    m.torno([(.154,.021),(.139,.061),(.04,.137),(.04,.909)],-.083,-1.596,n=10)
    return m.objeto('Puesto de venta',luz=1.575)


def viajeros():
    puestos=[]
    m=Malla('sj-piedra')
    vanos=[(14.55,23.84,4),(25.061,42.57,8),(43.843,58.25,6)]
    for i,(a,b,n) in enumerate(vanos):
        z=-253.45
        s=(b-a)/n
        puestos.extend([(a+(j+.5)*s,0.,z,0,(s/2.208,1.,1.)) for j in range(n)])
        m.mat='sj-piedra'
        m.caja(a,b,0.,3.55,z-3.372,z-3.192,sin='-z -y +y')
        for x in (a,b):
            m.caja(x-.079,x+.079,0.,3.535,z-3.337,z+.157,sin='-y +y')
        m.mat='sj-plafon'
        m.caja(a,b,2.553,2.719,z-3.324,z+.119,sin='+y -z')
        m.mat='opalo'
        for t in (z-.531,z-2.389):
            m.caja(a+.053,b-.053,2.525,2.557,t-.123,t+.123,sin='+y')
        for x in np.linspace(a+1.056,b-1.113,n):
            m.mat='sj-nodo'
            m.caja(x-.289,x+.289,2.297,2.574,z+.021,z+.137,.009)
            m.mat='banda-ambar'
            for j in range(3):
                m.caja(x-.163+j*.117,x-.121+j*.117,2.409,2.458,z+.136,z+.143,sin='-z')
        m.mat='antracita'
        m.caja(a,b,2.598,3.546,z-.321,z+.17)
        m.mat='sj-blanco'
        m.caja(a,b,2.741,3.471,z+.166,z+.191,sin='-z')
        m.mat='coral'
        m.caja(a,b,2.809,2.871,z+.19,z+.195,sin='-z')
        m.caja(a+.153,a+.234,2.941,3.296,z+.19,z+.198,sin='-z')
        label=('Información y venta','Venta de billetes','Atención al viajero')[i]
        m.mat='sj-carpinteria'
        F.texto(m,label,(a+b)*.5,2.988,z+.203,.237,tracking=1.098)
        luz_panel((a+b)*.5,2.523,z-1.55,b-a-.62,1.69,lm=20379,
                  color=(.897,1.,.959),visible=False)
    m.objeto('Frente de atención al viajero',luz=1.932)
    repetir(ventanilla(),puestos)
    # Isleta de información en el vestíbulo. No reemplaza las máquinas de la ficha.
    with marco(12.,-243.):
        m=Malla('sj-piedra')
        for x in (-1.064,1.064):
            objeto('mostrador-info','P0',x,0.,.821)
        m.mat='sj-metal'
        for x in (-2.182,2.182):
            m.caja(x-.111,x+.111,0.,2.911,-.922,-.718,.012)
            m.caja(x-.134,x+.134,0.,.957,-.878,1.019,.011)
        m.mat='sj-cartel'
        m.caja(-2.398,2.398,2.456,2.971,-1.123,1.203,.074)
        m.mat='opalo'
        for side in (-1,1):
            F.texto(m,'Información',0.,2.592,side*1.215 if side>0 else -1.133,
                    .227,giro=0 if side>0 else 180)
        for x in (-1.67,-.558,.558,1.67):
            m.torno([(.11,2.437),(0.,2.431)],x,.395,n=12)
        m.mat='sj-gris'
        m.caja(-2.109,2.109,.013,.936,-.916,-.528)
        m.mat='sj-piedra'
        m.caja(-2.123,2.123,.917,.986,-.979,-.456,.009)
        m.objeto('Isleta central de información',luz=1.978)
        luz_panel(0.,2.423,.219,3.821,1.372,lm=2671,color=(.897,.918,1.),visible=False)


def paneles_viajeros():
    for x,letra in [(AND[1],'A'),(AND[2],'B'),(AND[3],'C'),(AND[4],'D'),(AND[5],'E')]:
        z=ZG-.726
        m=Malla('sj-nodo')
        m.caja(x-3.423,x+3.423,4.479,7.127,z-.117,z+.157,.019)
        for y in (4.72,6.852):
            m.caja(x-1.881,x+1.881,y-.066,y+.066,z+.145,z+.454)
        m.mat='sj-cartel'
        m.caja(x-.633,x+.633,3.036,4.429,z-.065,z+.051,.011)
        m.mat='opalo'
        F.texto(m,letra,x,3.324,z-.081,.793,giro=180)
        m.objeto('Panel de salidas del sector '+letra,luz=.722)
        for j in range(2):
            objeto('teleindicador','P0',x+1.666*(1-2*j),7.031,z-.157,180,
                   uso='salidas',pagina=j)
    J.reloj('P0',0.,10.108,ZT+.358,.869,aro='sj-carpinteria',numerado=False,segundero=True)
    for x in (-31.5,-.137,31.11):
        J.placa('Salida  ·  Plaza de Santa Justa',x,3.121,ZT+.362,
                6.312,h=.432,giro=0,fondo='sj-cartel',techo=FM)
    J.placa('Embarque  ·  Alta Velocidad',-19.851,3.56,-218.047,6.25,
            h=.411,giro=180,fondo='sj-cartel')
    J.placa('Cercanías',33.08,3.587,-216.16,4.94,h=.396,giro=0,fondo='sj-cartel')


def zonas_publicas():
    # La parcelación de los locales es orientativa. Los frentes se ajustan
    # a la banda comercial y cafeterías marcadas en 51003.
    J.locales('P0',[
        ('Prensa y libros','retail',-59.895,-258.36,9.81,8.874,0),
        ('Viajes','retail',-50.362,-258.36,9.149,8.874,0),
        ('Tienda','retail',-41.64,-258.36,8.287,8.874,0),
        ('Café para llevar','cafe',-26.997,-258.36,13.71,8.874,0),
        ('Cafetería','cafe',61.479,-240.373,12.59,9.851,-90),
        ('Bar de la estación','cafe',61.479,-227.145,13.756,9.851,-90)
        ],h=3.665,pared='sj-piedra',acabado='nogal')
    for x,z,w,d,g in [(-64.,-210.059,8.,8.,180),(62.941,-264.246,8.,7.,0)]:
        with marco(x,z,g):
            m=Malla('sj-piedra')
            m.caja(-w/2,w/2,0.,3.615,-d,-d+.124,sin='-y')
            for lado in (-1,1):
                m.caja(lado*(w/2-.117),lado*w/2,0.,3.615,-d+.086,.061,sin='-y')
                m.caja(lado*1.269,lado*w/2,0.,3.618,-.119,.061,sin='-y')
                m.mat='sj-zocalo'
                m.caja(lado*1.253,lado*w/2,0.,.107,.035,.092,sin='-y')
                m.mat='sj-piedra'
            m.caja(-1.294,1.294,2.507,3.619,-.116,.061)
            m.caja(-2.63,2.635,0.,2.891,-d*.721,-d*.721+.146)
            m.mat='sj-plafon'
            m.caja(-w*.5,w*.5,3.583,3.744,-d,.062)
            m.objeto('Entrada pública de los aseos',luz=1.936)
            J.placa('Aseos',0.,2.846,.107,2.19,h=.389,fondo='sj-cartel')
    # En la sala se dejan libres los accesos, el eje principal y los arcos de embarque.
    for z,centros in [(-231.283,[-47.381,-38.82,-29.787,-21.941,-10.835,6.224,17.442,27.367,38.177,47.834]),
                      (-224.392,[-47.381,-38.82,-29.787,6.224,17.442,27.367,38.177,47.834])]:
        for x in centros:
            for j in (-1,1):
                for i in (-1,1):
                    objeto('banco-vestibulo','P0',x+.371*j,0.,z+1.169*i,90*j)
            objeto('papelera','P0',x,0.,z-2.778,90)
    J.espera('P0',-40.986,0.,-199.281,filas=3,columnas=3,giro=90,paso=2.411)
    J.placa('Sala de espera',-44.657,2.618,-197.769,3.223,h=.391,giro=90,
            fondo='sj-cartel',pie=True)
    # Asientos junto al lateral del porche.
    J.espera('P0',-53.387,0.,-251.875,filas=1,columnas=2,giro=180)
    for x in (-66.112,-45.249,21.737,37.955,54.734):
        objeto('papelera','P0',x,0.,-247.953)
    B.palma([(x,0.,z,g,s) for x,z,g,s in
             [(-47.586,-218.946,24,1.18),(-32.078,-219.307,79,.916),
              (15.839,-219.061,109,1.061),(31.928,-219.068,191,1.092),
              (47.636,-218.975,294,1.161),(58.062,-246.442,266,.899),
              (-57.617,-224.237,186,.941),(-56.092,-244.51,204,1.15),
              (-35.146,-196.227,38,.887),(-44.189,-195.997,184,.929),
              (13.939,-257.42,118,1.018),(-13.912,-257.519,78,1.099)]],
             maceta='sj-zocalo',metal='sj-metal')


def servicios():
    with capa(nivel='P0',parte='services'):
        viajeros()
        paneles_viajeros()
        zonas_publicas()



def citas():
    J.referencia('portada', 'La fachada desde la plaza', (106.644, 2.127, -418.36),
                 (4.113, 18.854, -261.41), 31, 'https://www.cruzyortiz.com/wp-content/uploads/2016/11/Estacion-Santa-Justa_Design-exterior-marquesina-entrada_Cruz-y-Ortiz-Arquitectos_DMA_02-X.jpg.webp', 'cy5')
    J.referencia('curva', 'Perfil de la marquesina', (92.221, 0.971, -312.628),
                 (45.655, 10.358, -274.342), 38, 'https://www.cruzyortiz.com/wp-content/uploads/2016/11/Estacion-Santa-Justa_Design-exterior-entrada-marquesina_Cruz-y-Ortiz-Arquitectos_DMA_13-X.jpg.webp', 'cy6')
    J.referencia('porche', 'Bajo el porche de Santa Justa', (-39.261, 1.614, -278.148),
                 (-14.611, 3.579, -277.634), 49, 'https://www.cruzyortiz.com/wp-content/uploads/2016/11/Estacion-Santa-Justa_Design-exterior-porche-entrada_Cruz-y-Ortiz-Arquitectos_DMA_27-X.jpg.webp', 'cy8')
    J.referencia('tunel', 'Entrada del paso inferior', (2.127, 0.483, -454.117),
                 (-1.049, 7.659, -271.882), 28, 'https://www.cruzyortiz.com/wp-content/uploads/2016/11/Estacion-Santa-Justa_Design-exterior-tunel-entrada-marquesina_Cruz-y-Ortiz-Arquitectos_DMA_68-X.jpg.webp', 'cy7')
    J.referencia('lateral', 'Acceso lateral de Kansas City', (-84.571, 1.655, -259.735),
                 (-73.82, 3.312, -230.119), 37, 'File:Santa_justa_2013_001.jpg', 'i30')
    J.referencia('vestibulo', 'Vestíbulo de viajeros', (-53.51, 6.451, -233.62),
                 (23.641, 5.767, -232.52), 41, 'https://www.cruzyortiz.com/wp-content/uploads/2016/11/Estacion-Santa-Justa_Design-interior-hall-pasajeros_Cruz-y-Ortiz-Arquitectos_DMA_33-X.jpg.webp', 'cy9')
    J.referencia('taquillas', 'Frontis de las taquillas', (35.15, 1.623, -222.326),
                 (35.724, 7.125, -249.7), 39, 'https://www.cruzyortiz.com/wp-content/uploads/2016/11/Estacion-Santa-Justa_Design-interior-hall-pasajeros-taquillas-lucernarios_Cruz-y-Ortiz-Arquitectos_DMA_37-X.jpg.webp', 'cy10')
    J.referencia('vidrio', 'Cierre al vestíbulo de embarque', (1.138, 2.668, -246.2),
                 (0.377, 8.681, -217.119), 39, 'https://www.cruzyortiz.com/wp-content/uploads/2016/11/Estacion-Santa-Justa_Design-interior-hall-acceso-andenes_Cruz-y-Ortiz-Arquitectos_DMA_39-X.jpg.webp', 'cy11')
    J.referencia('lucernarios', 'Lucernarios del vestíbulo', (31.497, 1.643, -235.124),
                 (23.862, 17.119, -249.7), 44, 'File:Vanos_y_sombras,_Estación_de_Santa_Justa,_Sevilla,_España,_2015.JPG', 'i57')
    J.referencia('panel', 'Teleindicadores de la sala', (0.74, 1.646, -229.481),
                 (0.32, 4.657, -216.725), 30, 'File:Estación_de_tren_de_Sevilla_Santa_Justa_el_31_de_octubre_de_2026_01.jpg', 'i15')
    J.referencia('rampas', 'Rampas hacia los andenes', (-30.55, 1.658, -201.729),
                 (29.0, 3.751, -178.791), 42, 'File:Sevilla_Santa_Justa_interior.jpg', 'i39')
    J.referencia('embarque', 'Desde la galería a la sala de embarque', (-56.137, 1.676, -179.184),
                 (21.916, 4.047, -189.872), 42, 'https://www.cruzyortiz.com/wp-content/uploads/2016/11/Estacion-Santa-Justa_Design-interior-rampa-andenes_Cruz-y-Ortiz-Arquitectos_DMA_48-X.jpg.webp', 'cy14')
    J.referencia('cubierta', 'Lamas de la cubierta inclinada', (26.507, 1.546, -207.239),
                 (3.984, 8.683, -214.843), 56, 'https://www.cruzyortiz.com/wp-content/uploads/2016/11/Estacion-Santa-Justa_Design-interior-rampas-lucernario_Cruz-y-Ortiz-Arquitectos_DMA_42-X.jpg.webp', 'cy13')
    J.referencia('pasarela', 'Paso elevado y huecos de los andenes', (-25.391, 0.831, -158.911),
                 (-6.134, -2.712, -153.551), 53, 'https://www.cruzyortiz.com/wp-content/uploads/2016/11/Estacion-Santa-Justa_Design-interior-andenes-pasarela-tren_Cruz-y-Ortiz-Arquitectos_DMA_53-X.jpg.webp', 'cy17')
    J.referencia('cintas', 'Luz natural sobre las cintas', (49.611, -5.831, -171.401),
                 (4.418, -0.421, -171.581), 49, 'https://www.cruzyortiz.com/wp-content/uploads/2016/11/Estacion-Santa-Justa_Design-interior-andenes-luz-rampas_Cruz-y-Ortiz-Arquitectos_DMA_60-X.jpg.webp', 'cy16')
    J.referencia('andenes', 'Seis naves en paralelo', (-7.496, 1.579, -158.365),
                 (-7.496, -1.62, -97.315), 41, 'File:Santa_Justa_andenes_general.jpg', 'i33')
    J.referencia('tren', 'Bóvedas de acero sobre las vías', (-7.431, 1.647, -205.833),
                 (-7.534, 1.148, -153.471), 43, 'https://www.cruzyortiz.com/wp-content/uploads/2016/11/Estacion-Santa-Justa_Design-interior-andenes-rampa-tren-alta-velocidad_Cruz-y-Ortiz-Arquitectos_DMA_55-X.jpg.webp', 'cy19')
    J.referencia('via', 'Arco de acceso a la nave', (19.145, -5.771, -185.475),
                 (21.291, -0.227, -149.496), 47, 'https://www.cruzyortiz.com/wp-content/uploads/2016/11/Estacion-Santa-Justa_Design-andenes-marquesina_Cruz-y-Ortiz-Arquitectos_DMA_58-X.jpg.webp', 'cy20')
    J.referencia('farolas', 'Andenes y columnas', (-1.606, -5.857, -120.743),
                 (-2.246, -5.564, -94.234), 42, 'File:Santa_Justa_andenes_general.jpg', 'i33')
    J.referencia('puente', 'Cierre del puente posterior', (-16.176, 26.721, 365.994),
                 (0.634, 0.714, 70.543), 21, 'https://www.cruzyortiz.com/wp-content/uploads/2016/11/Estacion-Santa-Justa_Design-exterior-posterior-puente_Cruz-y-Ortiz-Arquitectos_DMA_04-X.jpg.webp', 'cy3')
    hojas='https://arquitecturaviva.com/assets/uploads/obras/51886/av_'
    J.cotas([
        ('Cota del carril bajo el andén',.684,.68),
        ('De andén a capitel de piedra',4.43,4.454),
        ('Articulación del arco',4.77,ARRANQUE),
        ('Limahoya longitudinal',9.92,9.937),
        ('Arranque de la envolvente opaca',10.24,10.261),
        ('Clave de la costilla',14.30,REMATE),
        ('Vértice del lucernario',14.83,REMATE+.461),
    ], hojas+'209674.webp',
       'Sección de Cruz y Ortiz por la nave. Lectura gráfica aproximada en la lámina. '
       'Referencia de escala de 15,88 m entre ejes de soportes según el paso medio de los andenes.')
    J.cotas([
        ('Altura del paso bajo la galería',3.93,FM),
        ('Cornisa de la entreplanta',8.96,YMN),
        ('Antepecho de las ventanas altas',11.64,YCL),
        ('Falso techo del vestíbulo',19.82,YFT),
        ('Remate superior del vestíbulo',21.86,ALTO),
        ('Desnivel vestíbulo a andén',6.92,-YA,
         'Lectura gráfica aproximada. Se respeta el desnivel de 7,50 m de la ficha jugable.'),
    ], hojas+'209678.webp',
       'Sección transversal del vestíbulo. Alturas estimadas con referencia en la luz de 117,8 m '
       'de la cubierta central del edificio. No son cotas de replanteo.')
    J.cotas([
        ('Longitud de las bóvedas',274.,ZP-ZX),
        ('Anchura medida sobre la batería de bóvedas',95.28,AND[-1]-AND[0]),
    ], hojas+'209676.webp',
       'Planta general de Cruz y Ortiz. Lectura gráfica aproximada, registrada con las seis crujías.')
    fuentes=E.plano['sources']
    J.cotas([
        ('Frente a la plaza',149.5,148.),
        ('Ancho de la cubierta del vestíbulo',119.,2*XH),
        ('Fondo de la cubierta del vestíbulo',31.7,ZG-ZT),
        ('Flecha del alero visto en planta',16.,18.075),
        ('Vuelo inferior en el eje del porche',8.9,borde_alto(0)-borde_bajo(0)),
        ('Frente de la cubierta sobre las rampas',101.,2*54.57,
         'Estimación por la parte visible en ortofoto. Se prolonga la chapa hasta cubrir los extremos.'),
    ], fuentes[8]['url'],
       'Lectura gráfica orientativa de la ortofoto PNOA del IGN girada al eje de las vías.')
    J.cotas([
        ('Longitud del andén',525.,525.),
        ('Ancho de vía en la mitad de alta velocidad',1.435,1.435),
        ('Ancho de vía en la mitad convencional',1.668,1.668),
    ], fuentes[4]['url'],'Características publicadas de la playa de vías de Santa Justa.')
    E.notas.extend([
        'Estudio interpretativo de la arquitectura de Antonio Cruz y Antonio Ortiz. '
        'Planta y secciones publicadas en Arquitectura Viva, fotografías de los autores y ortofoto del IGN. '
        'Las alturas sin cota se deducen de proporciones gráficas y pueden variar.',
        'Seis naves en paralelo, lucernarios, pasarela de cabecera, cubierta inclinada de las rampas y porche de doble alero. '
        'Las siete parejas de cintas y los ascensores los monta el visor a partir del plano de viajeros.',
        'La zona de embarque, los comercios, los nombres, el mobiliario, la explanada y la luz artificial son una aproximación. '
        'Solo se representa el espacio de viajeros. No se simulan instalaciones técnicas ni fases temporales de obra.',
    ])


def modela():
    global E
    E=estacion('51003')
    E.singular=True
    F.materiales()
    J.materiales()
    materiales()
    if toca('via'):
        via()
    if toca('naves'):
        naves()
    if toca('rampas'):
        rampas()
    if toca('vestibulo'):
        vestibulo()
    if toca('plaza'):
        plaza()
    if toca('laterales'):
        laterales()
    if toca('servicios'):
        servicios()
    O.agrupar_pequenos(540,20)
    citas()


if __name__ in ('estacion', '__main__'):
    modela()
