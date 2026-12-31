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
    material_propio('sj-intrados','chapa',color=[.243,.247,.233],
                    rug=[.361,.574],metal=.357)
    material_propio('sj-metal','aluminio',color=[.411,.414,.38],
                    rug=[.263,.451],metal=.789)
    material_propio('sj-plafon','techo-placa',color=[.546,.548,.515],
                    losa=[1.671,1.592],junta=.013,rejunte=[.09,.098,.091],
                    rug=[.253,.491],metal=.253)
    material_propio('sj-portico','acero-pintado',color=[.883,.865,.806],
                    rug=[.258,.484],metal=.263)
    material_propio('sj-lama','aluminio',color=[.254,.258,.261],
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
        m.mat='sj-lucernario'
        p=[(-x*s,y) for x,y in ARCO[:9]]
        m.rejilla(lambda u,v:(p[round(8*u)][0]+s*.052,p[round(8*u)][1],
                       z0+(z1-z0)*v),8,1,haz=s>0)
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
    m.caja(-.292,.292,4.416,6.795,-6.903,6.903,sin='-z +z')
    m.mat='sj-portico'
    for x in (-.367,.367):
        m.caja(x-.033,x+.033,4.316,4.421,-6.903,6.903,sin='-z +z')
        m.caja(x-.027,x+.027,6.558,6.662,-6.903,6.903,sin='-z +z')
    for z in (-6.9,-3.45,0.,3.45):
        m.mat='sj-arco'
        m.caja(-.065,.065,4.657,9.898,z-.051,z+.051,sin='-y +y')
        m.mat='sj-metal'
        m.caja(-.187,.187,6.669,9.79,z-.036,z+.036,sin='-y +y')
    m.mat='sj-lama'
    for j in range(18):
        y=6.839+j*.162
        pieza_yz(m,-.131,.131,[(-6.9,y-.028),(6.9,y-.028),(6.9,y+.035),(-6.9,y+.035)])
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
        repetir(montante(),[(x,0,z+6.9) for x in AND for z in PILARES[:-1]])
        andenes_fuera()
        # Emisores de baja intensidad para el alumbrado en la posición de las canales.
        for x in AND:
            for z in np.arange(ZX+20.7,ZP,41.4):
                luz_panel(x+.868,3.898,z,.587,9.739,lm=16218,
                          color=(1.,.876,.72),visible=False)
    with capa(nivel='N1',parte='base'),marco(y=YA):
        repetir(pilar_anden(),[(x,0,z) for x in AND for z in PILARES[1:]])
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
    pol=[(-174.075,YA),(-174.075,14.369),(-154.0,9.259),(-154.,3.422),
         (-162.994,3.422),(-162.994,-.689),(-162.136,-.689),(-162.136,-1.03),
         (-169.419,-1.03),(-169.419,YA)]
    pieza_yz(m,-.408,.408,pol)
    m.caja(-.382,.382,YA,-.688,-156.91,-154.,.014,sin='-y +y')
    m.caja(-.328,.328,-.712,-.239,-157.417,-156.844,sin='-y')
    m.caja(-.392,.392,-.24,3.438,-156.911,-154.01,sin='-y +y')
    # Arranques y juntas de tablero. El empotramiento se deja visto.
    m.mat='sj-gris'
    for z0,z1 in [(-174.078,-169.417),(-156.915,-153.998)]:
        m.caja(-.424,.424,YA,YA+.09,z0,z1,sin='-y')
    # Huellas de los separadores del encofrado.
    m.mat='sj-nodo'
    for s in (-1,1):
        for z in (-173.61,-172.174,-170.688,-169.808):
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



def citas():
    J.referencia('portada', 'La fachada desde la plaza', (-85.213, 3.373, -350.26),
                 (7.613, 8.739, -278.025), 31, 'https://www.cruzyortiz.com/wp-content/uploads/2016/11/Estacion-Santa-Justa_Design-exterior-marquesina-entrada_Cruz-y-Ortiz-Arquitectos_DMA_02-X.jpg.webp', 'cy5')
    J.referencia('curva', 'Perfil de la marquesina', (-87.311, 2.411, -306.678),
                 (-56.535, 7.858, -278.419), 42, 'https://www.cruzyortiz.com/wp-content/uploads/2016/11/Estacion-Santa-Justa_Design-exterior-entrada-marquesina_Cruz-y-Ortiz-Arquitectos_DMA_13-X.jpg.webp', 'cy6')
    J.referencia('porche', 'Bajo el porche de Santa Justa', (39.261, 1.614, -286.348),
                 (14.611, 3.579, -285.634), 49, 'https://www.cruzyortiz.com/wp-content/uploads/2016/11/Estacion-Santa-Justa_Design-exterior-porche-entrada_Cruz-y-Ortiz-Arquitectos_DMA_27-X.jpg.webp', 'cy8')
    J.referencia('tunel', 'Entrada del paso inferior', (2.127, 9.247, -436.117),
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
    J.referencia('rampas', 'Rampas hacia los andenes', (-50.615, 1.61, -206.856),
                 (9.312, 3.892, -194.342), 43, 'File:Sevilla_Santa_Justa_interior.jpg', 'i39')
    J.referencia('embarque', 'Desde la galería a la sala de embarque', (-56.137, 1.676, -179.184),
                 (21.916, 4.047, -189.872), 42, 'https://www.cruzyortiz.com/wp-content/uploads/2016/11/Estacion-Santa-Justa_Design-interior-rampa-andenes_Cruz-y-Ortiz-Arquitectos_DMA_48-X.jpg.webp', 'cy14')
    J.referencia('cubierta', 'Lamas de la cubierta inclinada', (26.507, 1.546, -207.239),
                 (3.984, 8.683, -214.843), 56, 'https://www.cruzyortiz.com/wp-content/uploads/2016/11/Estacion-Santa-Justa_Design-interior-rampas-lucernario_Cruz-y-Ortiz-Arquitectos_DMA_42-X.jpg.webp', 'cy13')
    J.referencia('pasarela', 'Paso elevado y huecos de los andenes', (-25.391, 0.831, -158.911),
                 (-6.134, -2.712, -153.551), 53, 'https://www.cruzyortiz.com/wp-content/uploads/2016/11/Estacion-Santa-Justa_Design-interior-andenes-pasarela-tren_Cruz-y-Ortiz-Arquitectos_DMA_53-X.jpg.webp', 'cy17')
    J.referencia('cintas', 'Luz natural sobre las cintas', (49.611, -5.831, -171.106),
                 (4.418, -0.421, -173.217), 49, 'https://www.cruzyortiz.com/wp-content/uploads/2016/11/Estacion-Santa-Justa_Design-interior-andenes-luz-rampas_Cruz-y-Ortiz-Arquitectos_DMA_60-X.jpg.webp', 'cy16')
    J.referencia('andenes', 'Seis naves en paralelo', (-7.496, 1.579, -158.365),
                 (-7.496, -2.54, -97.315), 38, 'File:Santa_Justa_andenes_general.jpg', 'i33')
    J.referencia('tren', 'Bóvedas de acero sobre las vías', (-11.178, 1.647, -206.138),
                 (-8.863, 1.147, -153.471), 43, 'https://www.cruzyortiz.com/wp-content/uploads/2016/11/Estacion-Santa-Justa_Design-interior-andenes-rampa-tren-alta-velocidad_Cruz-y-Ortiz-Arquitectos_DMA_55-X.jpg.webp', 'cy19')
    J.referencia('via', 'Arco de acceso a la nave', (2.871, -5.771, -165.475),
                 (8.291, -1.627, -128.496), 52, 'https://www.cruzyortiz.com/wp-content/uploads/2016/11/Estacion-Santa-Justa_Design-andenes-marquesina_Cruz-y-Ortiz-Arquitectos_DMA_58-X.jpg.webp', 'cy20')
    J.referencia('farolas', 'Andenes y columnas', (-1.606, -5.857, -120.743),
                 (-2.246, -5.564, -94.234), 42, 'File:Santa_Justa_andenes_general.jpg', 'i33')
    J.referencia('puente', 'Cierre del puente posterior', (-16.176, 26.721, 365.994),
                 (0.634, 0.714, 70.543), 21, 'https://www.cruzyortiz.com/wp-content/uploads/2016/11/Estacion-Santa-Justa_Design-exterior-posterior-puente_Cruz-y-Ortiz-Arquitectos_DMA_04-X.jpg.webp', 'cy3')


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
    O.agrupar_pequenos(540,20)
    citas()


if __name__ in ('estacion', '__main__'):
    modela()
