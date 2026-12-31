"""Barcelona Estació de França.

El edificio de viajeros se gira 8,4° respecto a los andenes. Se han usado
las plantas, alzados, secciones y detalles 1:50 y 1:100 del levantamiento
de Héctor Gascó, UPC. Las letras 4.xx y 5.xx remiten a dichas láminas.
No se cambian los ejes ferroviarios ni los destinos de la ficha 79400.
La nota, los enlaces y las medidas contrastadas se incorporan a la ficha.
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
XF,ZF,GF=3.4,-188.20,-8.4         # origen en el eje del arco de entrada
XMAX=123.82/2                      # alzado a la avenida del Marquès de l'Argentera
XH=63.5/2
Z0=2.12                            # cara interior del primer orden
Z1=Z0+18.31
ZC=(Z0+Z1)*.5
XC=(-22.24,0.,22.24)              # 15,54 + 6,70 [4.05]
R=16.76/2
YB=6.9                             # línea de imposta de los fajones
YT=19.10                           # arranque de la linterna
ZH=-154.4                          # testero de la nave
L=47.548                           # apoyo lateral a apoyo central
XA=47.45                           # cara libre de las alas
ZI=-149.35
ZZ=ZI+195.
PAREJAS=[ZI+15.+i*15 for i in range(13)]


def toca(k):
    return not SOLO or k in SOLO


def eje(x,z):
    a=math.radians(GF)
    c,s=math.cos(a),math.sin(a)
    return XF+x*c+z*s,ZF-x*s+z*c


def planta(x,z):
    a=math.radians(GF)
    c,s=math.cos(a),math.sin(a)
    return (x-XF)*c-(z-ZF)*s,(x-XF)*s+(z-ZF)*c


def materiales():
    for k,color in [('fr-crema',[.81,.754,.648]),('fr-moldura',[.91,.854,.739]),
                    ('fr-yeso',[.89,.826,.708]),('fr-caseton',[.423,.355,.283]),
                    ('fr-alabastro',[.958,.899,.768]),('fr-filete',[.524,.46,.359]),
                    ('fr-arena',[.61,.554,.471]),('fr-junta',[.365,.298,.231])]:
        material_propio(k,'yeso',color=color,rug=[.49,.79],macro=.085)
    material_propio('fr-brecha','marmol-crema',color=[.69,.526,.342],
        losa=[.582,1.337],junta=.003,rejunte=[.283,.21,.128],rug=[.132,.313])
    material_propio('fr-espejo','acero-inox',color=[.829,.814,.793],
        metal=.97,rug=[.032,.073])
    material_propio('fr-proyector','bronce',color=[.132,.077,.046],
        metal=.67,rug=[.159,.318])
    material_propio('fr-celosia','acero-pintado',color=[.154,.187,.18],
        metal=.47,rug=[.231,.419])
    material_propio('fr-luneta','vidriera',color=[.862,.92,.975],
        transmite=.944,opacidad=.398,media=[.734,.836,.975])
    material_propio('fr-piedra','caliza',color=[.676,.598,.492],losa=[1.23,.565],
        junta=.01,rejunte=[.313,.254,.196],rug=[.55,.76],traba=.5)
    material_propio('fr-marmol','marmol-crema',color=[.921,.799,.632],
        losa=[1.48,.597],junta=.003,rejunte=[.365,.284,.201])
    material_propio('fr-rodapie','granito-liso',color=[.164,.136,.112],
        losa=[1.308,.45],junta=.005,rug=[.18,.34])
    for k,color in [('fr-estrella',[.277,.129,.114]),('fr-hueso',[.822,.801,.736]),
                    ('fr-basalto',[.101,.079,.065]),('fr-verde',[.339,.383,.339]),
                    ('fr-playa',[.64,.581,.467]),('fr-anden',[.655,.638,.595])]:
        material_propio(k,'terrazo',color=color,losa=[.4,.4],junta=.002,
            rejunte=[.09,.08,.08],rug=[.135,.24],tono_losa=.053)
    material_propio('fr-hierro','acero-pintado',color=[.076,.071,.061],
        metal=.59,rug=[.23,.46])
    material_propio('fr-laton','bronce',color=[.821,.531,.207],metal=.73,rug=[.19,.47])
    material_propio('fr-bronce','bronce',color=[.401,.224,.103],metal=.69,rug=[.25,.44])
    material_propio('fr-vidrio','vidrio',color=[.75,.902,.958],opacidad=.203,
        transmite=.84,rug=[.028,.085],media=[.19,.248,.278])
    material_propio('fr-sombra','acero-pintado',color=[.042,.057,.058],metal=.55,
        rug=[.115,.218])
    material_propio('fr-vitral','vidriera',color=[.64,.363,.042],opacidad=.716,
        transmite=.35,media=[.874,.694,.158])
    material_propio('fr-rojo','acero-pintado',color=[.712,.05,.024],rug=[.24,.42])
    material_propio('fr-estructura','acero-pintado',color=[.135,.143,.152],
        metal=.45,rug=[.35,.61])
    material_propio('fr-baldosin','ceramica',color=[.519,.177,.104],losa=[.219,.219],
        junta=.009,rejunte=[.28,.182,.137],rug=[.54,.718],macro=.139)
    material_propio('fr-cubierta','chapa',color=[.645,.605,.535],rug=[.45,.68],metal=.411)
    material_propio('fr-techo','chapa',color=[.252,.236,.21],rug=[.37,.68],metal=.36)


def relieve(m, pol, z0, z1=None):
    """Perfil en el alzado. Conserva los vacíos en arco, incluidos los de las lunetas."""
    for c,h in F.partes(pol):
        if not Polygon(c).exterior.is_ccw:
            c=c[::-1]
            h=[r[::-1] for r in h]
        m._plana(c,h,lambda p:(p[0],p[1],z0),z1 is None)
        if z1 is None:
            continue
        m._plana(c,h,lambda p:(p[0],p[1],z1),True)
        for q in [c]+h:
            for a,b in zip(q,q[1:]+q[:1]):
                m.cara([(*a,z0),(*b,z0),(*b,z1),(*a,z1)])


def medio(x,y,r,b=None,n=32):
    return [(x+r*math.cos(t),y+(b if b is not None else r)*math.sin(t))
            for t in np.linspace(0,math.pi,n+1)]


def rejado(m,pol,z,paso=.568,perfil='caja28x42',aspa=True):
    """Celosía diagonal recortada por la luneta. La trama queda detrás del cerco."""
    x0,y0,x1,y1=pol.bounds
    ancho=x1-x0
    for s in (-1,1) if aspa else (0,1):
        for x in np.arange(x0-ancho,x1+ancho,paso):
            y=(y0+y1)/2
            if s:
                a=(x+s*(y0-y-1),y0-1)
                b=(x+s*(y1-y+1),y1+1)
            else:
                a,b=(x,y0-1),(x,y1+1)
            tramo=LineString((a,b)).intersection(pol)
            if tramo.geom_type=='LineString' and tramo.length>.02:
                a,b=tramo.coords[0],tramo.coords[-1]
                barra(m,(*a,z),(*b,z),perfil,arriba=(0,0,1),tapas=False)


def pavimento():
    # 4.26. Tres rosas de ocho puntas de terrazo rojo, en cartelas octogonales.
    with capa(nivel='P0',parte='base'):
        conector=Polygon([eje(-XMAX,Z1),eje(XMAX,Z1),(61.,ZH),(-61.,ZH)])
        F.losa(conector,0,1.02,sup='fr-playa',inf=None,nombre='Trasvestíbulo')
        suelo=box(-XMAX,-1.7,XMAX,Z1)
        with marco(XF,ZF,GF):
            F.losa(suelo,0,1.02,sup=None,inf=None,nombre='Zócalo de la estación')
            f=box(-XH,Z0,XH,Z1)
            zonas=[]
            for x in XC:
                rosa=Polygon([(x+r*math.cos(t),ZC+r*math.sin(t))
                              for i,t in enumerate(np.linspace(0,math.tau,16,endpoint=False))
                              for r in [4.025 if i%2==0 else 1.797]])
                octogono=Polygon([(x+5.677777781*math.cos(t),ZC+5.677777781*math.sin(t))
                                  for t in np.arange(8)*math.pi/4+math.pi/8])
                zonas.extend([(rosa,'fr-estrella'),(octogono,'fr-hueso'),
                              (box(x-6.036,ZC-6.036,x+6.036,ZC+6.036),'fr-basalto'),
                              (box(x-6.751,ZC-6.751,x+6.751,ZC+6.751),'fr-verde'),
                              (box(x-7.768,ZC-7.768,x+7.768,ZC+7.768),'fr-hueso')])
            for i in (-1,1):
                for w,mat in [(2.56,'fr-basalto'),(3.022,'fr-verde')]:
                    x=i*11.12
                    zonas.append((box(x-w,ZC-6.036,x+w,ZC+6.036),mat))
            for w,mat in [(7.972,'fr-verde'),(8.426,'fr-hueso'),(8.56,'fr-basalto')]:
                zonas.append((box(-XH,ZC-w,XH,ZC+w),mat))
            zonas.append((f,'fr-hueso'))
            zonas.append((suelo,'fr-playa'))
            for pol,mat in zonas:
                F.pavimento(pol.intersection(suelo),0,mat,'Marquetería del solado',luz=5)
                suelo=suelo.difference(pol)
        # Franjas transversales hasta las toperas, con cambio de junta en el vestíbulo.
        for j in range(9):
            z=ZH+j*.67777778
            F.losa(box(-XA,z,XA,z+.67777778),0,1.02,sup='fr-playa' if j%3==0 else 'fr-anden',
                   inf=None,nombre='Banda de cabecera',luz=3)


def anta():
    """5.07. Basa compuesta, fuste estriado y hojas fundidas de los capiteles."""
    m=Malla('fr-rodapie')
    m.caja(-.36,.36,0,.45,-.03,.319,.013,sin='-y -z')
    m.mat='fr-brecha'
    for b,y,h,z in [(.348,.45,.074,.308),(.331,.524,.105,.305),(.29,.629,.028,.272),
                    (.278,.657,.068,.266),(.32,.725,.038,.293),(.277,.763,.033,.272)]:
        m.caja(-b,b,y,y+h,-.01,z,.009,sin='-y -z')
    # Las estrías se resuelven en sección para que la luz rasante las dibuje.
    c=[(-.269,-.02),(.269,-.02),(.269,.228)]
    for x in np.linspace(.212,-.212,6):
        c.extend([(x+.03,.228),(x+.018,.205),(x,.193),(x-.018,.205),(x-.03,.228)])
    c.append((-.269,.228))
    m.prisma(c,.796,4.747,sin='-y +y')
    m.mat='fr-filete'
    for x in np.linspace(.212,-.212,6):
        m.caja(x-.011,x+.011,.802,4.731,.195,.205,sin='-y +y -z')
    m.mat='fr-proyector'
    for w,y,h,d in [(.286,4.747,.04,.255),(.26,4.787,.06,.24),(.305,4.847,.367,.26),
                    (.365,5.214,.072,.325),(.382,5.286,.076,.348),(.409,5.362,.045,.36)]:
        m.caja(-w,w,y,y+h,-.03,d,.009,sin='-z')
    m.mat='fr-laton'
    for x in np.linspace(-.24,.24,7):
        O.hoja(m,x,4.85,.268,x*.24,.34-.35*abs(x),.095)
        O.disco(m,x,5.235,.332,.024,n=10)
        O.hoja(m,x,4.871,.295,x*.28,.217,.078)
    for s in (-1,1):
        m.mat='fr-bronce'
        O.voluta(m,s*.285,5.198,.319,.084,angulo=-90.,sentido=s,n=16,calibre=.025)
        m.mat='fr-laton'
        O.hoja(m,s*.172,4.988,.306,s*.184,.211,.106,lado=-s*.9)
    O.flor(m,0,5.256,.349,.049,7,'fr-bronce','fr-laton','fr-bronce')
    return m.objeto('Pilastra de mármol con capitel de bronce',luz=1.6)


def abanico():
    """Superficie vidriada y montantes radiales de un montante semicircular."""
    m=Malla('fr-sombra')
    relieve(m,Polygon(medio(0,0,1.305)),.016)
    m.mat='fr-vidrio'
    relieve(m,Polygon(medio(0,0,1.289)),.053)
    m.mat='fr-marmol'
    O.anillo(m,0,0,.015,1.366,.155,.224,0,math.pi)
    O.anillo(m,0,0,.135,1.449,.043,.046,0,math.pi)
    m.caja(-1.475,1.475,-.115,.005,-.05,.157,.01)
    m.mat='fr-hierro'
    for r,e in [(1.292,.05),(1.2,.024),(.418,.03),(.324,.048)]:
        O.anillo(m,0,0,.096,r,e,.089,0,math.pi,n=24)
    for j in range(1,8):
        a=j*math.pi/8
        c,s=math.cos(a),math.sin(a)
        for t in (-.023,.023):
            barra(m,(c*.334-s*t,s*.334+c*t,.106),
                  (c*1.206-s*t,s*1.206+c*t,.106),'caja18x26',arriba=(0,0,1))
        m.mat='fr-bronce'
        for r in (.473,1.11):
            O.disco(m,r*c,s*r,.125,.043,n=10)
        m.mat='fr-hierro'
        for t in (-1,1):
            O.voluta(m,1.196*c-t*.065*s,1.196*s+t*.065*c,.08,.063,
                     angulo=math.degrees(a-t*math.pi),vueltas=.85,calibre=.016,sentido=t,n=9)
    m.caja(-1.293,1.293,-.016,.052,.045,.135)
    return m.objeto('Sobreluz de hierro forjado',luz=0.)


def apliques():
    m=Malla('fr-bronce')
    relieve(m,Polygon([(0,.37),(-.273,0),(0,-.478),(.273,0)]),-.01,.074)
    O.flor(m,0,0,.077,.163,7,'fr-hierro','fr-bronce','fr-laton')
    for s in (-1,1):
        O.curva(m,[(0,-.087,.097),(s*.135,-.173,.235),(s*.244,-.187,.387),
                   (s*.291,-.135,.458),(s*.295,-.055,.474)],.041,caras=8)
        m.torno([(0,-.083),(.106,-.069),(.159,-.008),(.15,.021)],s*.295,.474,n=12)
        m.torno([(.154,.465),(.168,.501),(.123,.554),(.041,.57),
                 (.025,.62),(0,.643)],s*.295,.474,n=12)
        m.mat='opalo'
        m.torno([(.132,.009),(.156,.484)],s*.295,.474,n=12)
        m.mat='fr-bronce'
        for a in np.arange(6)*math.pi/3:
            x,z=s*.295+.152*math.cos(a),.474+.152*math.sin(a)
            m.caja(x-.008,x+.008,.015,.496,z-.008,z+.008,sin='-y +y')
    return m.objeto('Aplique doble',luz=0.)


def fronton(m,inscripcion):
    """El relieve y letrero están orientados al visitante, hacia +Z."""
    m.mat='fr-marmol'
    m.caja(-2.586,2.586,5.406,6.45,.21,.417,.012,sin='-z')
    for y,h,d in [(5.4,.064,.475),(5.551,.063,.436),(5.629,.032,.464),
                  (6.208,.063,.439),(6.416,.074,.476),(6.489,.083,.517)]:
        m.caja(-2.595,2.595,y,y+h,.258,d,.009,sin='-z')
    relieve(m,Polygon([(-2.697,6.572),(2.697,6.572),(0,7.521)]),.053,.445)
    for s in (-1,1):
        for y,ancho,z in [(6.459,'caja136x193',.411),(6.573,'caja109x171',.493)]:
            barra(m,(s*2.813,y,z),(0,y+1.049,z),ancho,arriba=(0,0,1))
    for j in range(-27,28):
        x=j*.092
        m.caja(x-.023,x+.023,6.318,6.417,.415,.484,sin='-z +y')
        y=7.39-abs(x)*.37
        m.caja(x-.021,x+.021,y-.089,y+.01,.435,.486,sin='-z +y')
    m.mat='fr-bronce'
    F.texto(m,inscripcion,0,5.829,.443,.243,ancho=4.532,extrude=.034,
            serif=True,tracking=1.135,resolucion=3)


def cornisa(m,x0,x1):
    m.mat='fr-marmol'
    for y,h,d in [(5.407,.095,.346),(5.502,.09,.282),(5.592,.052,.254),
                  (5.644,.565,.165),(6.209,.09,.227),(6.299,.047,.261),
                  (6.346,.072,.204),(6.418,.093,.317),(6.511,.117,.408),
                  (6.628,.063,.427),(6.691,.089,.385),(6.78,.12,.362)]:
        m.mat='fr-brecha' if .09<h<.118 else 'fr-marmol'
        m.caja(x0,x1,y,y+h,-.102,d,.008,sin='-z')
    m.mat='fr-filete'
    for y,z in [(5.515,.292),(5.618,.264),(6.201,.233),(6.35,.265),(6.5,.319),(6.692,.412)]:
        m.caja(x0,x1,y-.024,y+.009,.158,z,sin='-z')
    m.mat='fr-rodapie'
    for y,z in [(5.525,.306),(6.497,.343),(6.697,.433)]:
        m.caja(x0,x1,y-.012,y+.004,z-.038,z,sin='-z')
    m.mat='fr-marmol'
    for x in np.arange(x0+.044,x1-.025,.106):
        m.caja(x-.026,x+.026,6.305,6.427,.184,.284,sin='-z +y')
    m.mat='fr-rodapie'
    m.caja(x0,x1,.026,.467,-.062,.018,sin='-z -y')


def luneta(frente=True):
    """4.18 y 4.20. Ventanal calado con aspa por módulo y montantes radiales."""
    m=Malla('fr-luneta' if frente else 'fr-sombra')
    vidrio=Polygon(medio(0,0,7.412,5.882,n=48))
    relieve(m,vidrio,-.035)
    m.mat='fr-hierro'
    m.mat='fr-hierro' if frente else 'fr-celosia'
    rejado(m,vidrio,.02,.683,'caja46x63')
    m.mat='fr-hierro'
    for x in np.arange(-7.174,7.19,.683):
        y=5.882*math.sqrt(max(0.,1-(x/7.412)**2))
        m.caja(x-.021,x+.021,0,y,.024,.083,sin='-y +y')
    for y in np.arange(.683,5.87,.683):
        dx=7.412*math.sqrt(max(0.,1-(y/5.882)**2))
        m.caja(-dx,dx,y-.02,y+.02,.034,.083,sin='-x +x')
    m.mat='fr-hierro' if frente else 'fr-crema'
    for x in ([-4.7,-2.262,0,2.262,4.7] if frente else [-3.764,3.764]):
        y=5.89*math.sqrt(max(0.,1-(x/7.412)**2))
        w=.066 if frente else .207
        m.caja(x-w,x+w,0,y,-.079,.209,.009,sin='-y +y')
    if not frente:
        m.caja(-7.044,7.044,1.866,2.227,-.102,.202,.012)
    for r,b,e,z in [(7.405,5.891,.093,.05),(7.562,6.048,.159,.076),
                    (7.692,6.178,.097,.153),(7.792,6.278,.121,.11)]:
        m.mat='fr-filete' if r in (7.405,7.692) else 'fr-moldura'
        arco=medio(0,0,r,b,40)
        m.extruir(rect(0,0,e,e),[(x,y,z) for x,y in arco],arriba=(0,0,1))
    return m.objeto('Luneta del acceso' if frente else 'Luneta de las taquillas',luz=.64)


def ventanilla():
    m=Malla('nogal')
    m.caja(-1.124,1.124,.558,2.408,-.159,.006,.02)
    for lado in (-1,1):
        x=lado*1.061
        m.caja(x-.041,x+.041,.973,2.479,-.015,.122,.009)
        m.caja(x-.117,x+.117,2.479,2.528,-.015,.193,.011)
    m.caja(-1.237,1.237,2.416,2.477,-.013,.143,.011)
    m.caja(-1.302,1.302,2.481,2.552,-.013,.219,.013)
    m.mat='fr-sombra'
    m.caja(-.995,.995,.983,2.347,.004,.014,sin='-z')
    m.mat='fr-laton'
    for x in (-.971,0,.971):
        m.caja(x-.018,x+.018,.974,2.359,.011,.078,sin='-y +y')
    for y in (1.004,1.127,2.346):
        m.caja(-.994,.994,y-.032,y+.032,.006,.079)
    m.mat='fr-rodapie'
    m.caja(-1.133,1.133,.886,.994,.024,.339,.011)
    for x in (-.846,.846):
        m.caja(x-.03,x+.03,0,.899,.233,.293)
    return m.objeto('Mostrador de billetes',luz=1.6)


def vestibulo():
    with marco(XF,ZF,GF), capa(nivel='P0',parte='base'):
        capiteles=[]
        radios=[]
        faroles=[]
        mostradores=[]
        # Frente de la avenida. Tres vanos de 13,83 m con las dos jambas de 1,47.
        with marco(0,Z0):
            m=Malla('fr-marmol')
            huecos=[box(x-6.915,-.01,x+6.915,5.48) for x in XC]
            relieve(m,box(-XH,0,XH,YB).difference(unary_union(huecos)),-Z0,.001)
            for x0,x1 in zip([-XH,*[x+6.915 for x in XC]], [*[x-6.915 for x in XC],XH]):
                m.mat='fr-rodapie'
                m.caja(x0,x1,0,.46,.003,.035,sin='-z -y')
            for x in XC:
                for s in (-1,1):
                    capiteles.extend([(x+s*7.52,0,Z0),(x+s*8.199,0,Z0)])
            # Sólo la imposta recorre los huecos.
            m.objeto('Jambas de las portadas',luz=2.8)
            m=Malla()
            cornisa(m,-XH,XH)
            m.F=[f for f in m.F if f[2]!='fr-rodapie']
            m.objeto('Cornisa sobre las portadas',luz=1.6)
            # Cancela desplazada a ambos lados del acceso central. El paso queda libre.
            m=Malla('fr-hierro')
            for x in (-6.915,-3.625,3.625,6.915):
                for w,y,h in [(.154,0,.305),(.11,.305,3.466),(.172,3.771,.126),
                              (.146,3.897,1.327),(.178,5.224,.256)]:
                    m.caja(x-w,x+w,y,y+h,-1.34,-1.039,.014,sin='-y')
            for y,h in [(3.77,.165),(3.935,.144),(4.104,.052),(5.218,.127),(5.345,.135)]:
                m.caja(-6.92,6.92,y,y+h,-1.359,-1.025,.009,sin='-x +x')
            for x in np.linspace(-6.671,6.671,37):
                O.voluta(m,x,4.606,-1.089,.144,angulo=90.,n=12,calibre=.016)
                m.caja(x-.012,x+.012,4.157,5.218,-1.168,-1.113,sin='-y +y')
                O.disco(m,x,4.683,-1.075,.061,n=8)
            for s in (-1,1):
                for y in (.046,.466,.64,.823,3.371,3.563,3.699):
                    m.caja(s*3.638,s*6.919,y,y+.059,-1.264,-1.123,.006)
                for x in np.linspace(3.797,6.78,15):
                    m.caja(s*x-.022,s*x+.022,.077,3.735,-1.232,-1.164,sin='-y +y')
                    for y in (.756,3.47):
                        O.disco(m,s*x,y,-1.091,.056,n=8)
            m.mat='fr-vidrio'
            for q in [(-6.84,-3.682,.096,3.737),(3.682,6.84,.096,3.737),
                      (-6.915,6.915,4.11,5.328)]:
                a,b,c,d=q
                m.cara([(a,c,-1.248),(b,c,-1.248),(b,d,-1.248),(a,d,-1.248)])
            repetir(m.objeto('Puertas de hierro de 5,48 m',luz=1.2),
                    [(x,0,0) for x in XC])
        # Taquillas y pasos al trasvestíbulo. El plano 4.18 tiene cuatro, tres y
        # cuatro huecos. En los grupos exteriores se abre uno de los centrales.
        with marco(0,Z1,180):
            m=Malla('fr-marmol')
            huecos=[]
            bajos=[]
            for x in XC:
                ejes=[-5.67,-1.884,1.884,5.67] if x else [-5.996,0.,5.996]
                puertas=[-1.884 if x>0 else 1.884] if x else [0.]
                for dx in ejes:
                    xh=x+dx
                    radios.append((-xh,3.332,Z1,180))
                    huecos.append(Polygon(medio(xh,3.332,1.302)))
                    if dx in puertas:
                        w=1.495 if not x else 1.332
                        huecos.append(box(xh-w,-.01,xh+w,3.246))
                        bajos.append(box(xh-w,-.01,xh+w,.474))
                    else:
                        mostradores.append((-xh,0,Z1-.039,180))
                for dx in ([-7.483,-3.792,0,3.792,7.483] if x else
                           [-7.489,-4.133,-2.147,2.147,4.133,7.489]):
                    capiteles.append((-(x+dx),0,Z1,180))
                if x:
                    for s in (-1,1):
                        capiteles.append((-(x+s*8.157),0,Z1,180))
            relieve(m,box(-XH,0,XH,YB).difference(unary_union(huecos)),-.633,.001)
            cornisa(m,-XH,XH)
            m.F=[f for f in m.F if f[2]!='fr-rodapie']
            m.mat='fr-rodapie'
            relieve(m,box(-XH,0,XH,.464).difference(unary_union(bajos)),0,.038)
            fronton(m,'ENTRADA  ANDENES')
            m.objeto('Paramento de las taquillas',luz=3.)
            for x in (-11.12,11.12):
                faroles.append((x,3.759,Z1-.05,180))
        # Los dos testeros del vestíbulo, cada uno con reloj incorporado.
        for s in (-1,1):
            zeta=-s*90
            with marco(s*XH,ZC,zeta):
                m=Malla('fr-marmol')
                aberturas=[]
                for x in (-5.984,0.,5.984):
                    radios.append((s*XH,3.332,ZC+s*x,zeta))
                    aberturas.extend([box(x-1.168,-.1,x+1.168,3.241),
                                      Polygon(medio(x,3.332,1.302))])
                    for j in (-1,1):
                        m.caja(x+1.195*j-.055,x+1.195*j+.055,0,3.244,-.312,.043,.006)
                    for j in (-1,1):
                        if x and j==s:
                            m.mat='fr-hierro'
                            m.caja(x+j*1.082-.042,x+j*1.082+.042,0,3.213,-.087,.057)
                            m.mat='fr-marmol'
                relieve(m,box(-9.155,0,9.155,YB).difference(unary_union(aberturas)),
                        -.476,.006)
                for x in (-7.907,-4.184,-2.147,2.147,4.184,7.907):
                    capiteles.append((s*XH,0,ZC+s*x,zeta))
                for x in (-3.026,3.026):
                    faroles.append((s*XH-s*.019,3.752,ZC+s*x,zeta))
                cornisa(m,-9.155,9.155)
                m.F=[f for f in m.F if f[2]!='fr-rodapie']
                for x0,x1 in ((-9.16,-7.152),(-4.816,-1.168),(1.168,4.816),(7.152,9.16)):
                    m.mat='fr-rodapie'
                    m.caja(x0,x1,0,.466,0,.037,sin='-z -y')
                # Montantes de bronce con los cristales recogidos a ambos lados.
                for x in (-5.984,0.,5.984):
                    m.mat='fr-proyector'
                    m.caja(x-1.164,x+1.164,3.015,3.237,-.184,.057,.006)
                    for j in (-1,1):
                        xi=x+j*.998
                        for z,dx in [(.056,.118),(-.168,.041)]:
                            m.caja(xi-dx,xi+dx,0.,3.018,z-.128,z,.007)
                        m.mat='fr-espejo'
                        m.caja(xi-.054,xi+.054,.21,1.178,.004,.063,.005)
                        m.mat='fr-proyector'
                fronton(m,'CAFETERIA  RESTAURANT' if s==-1 else 'SORTIDA  CIUTAT')
                m.objeto('Testero de la sala',luz=3.)
        repetir(anta(),capiteles)
        repetir(abanico(),radios)
        repetir(apliques(),faroles)
        repetir(ventanilla(),mostradores)
        for x,y,z,giro in faroles:
            a=math.radians(giro)
            luz_foco(x+math.sin(a)*.56,y+.259,z+math.cos(a)*.56,lm=1210,
                     color=(1.,.823,.578),tipo='punto',radio=.24)
        # Recuadros, lunetas y relojes altos desaparecen al seccionar la cubierta.
        with capa(parte='cover'):
            for z,g,frente in ((Z0,0,True),(Z1,180,False)):
                with marco(0,z,g):
                    m=Malla('fr-yeso')
                    vanos=unary_union([Polygon(medio(x,YB,7.412,5.882,n=48)) for x in XC])
                    relieve(m,box(-XH,YB,XH,16.58).difference(vanos),-Z0 if frente else -.64,0.)
                    for x in (-11.12,11.12):
                        for y0,y1 in [(7.518,9.172),(9.508,11.923),(12.218,13.87)]:
                            perfil=[(x-.939,y0,.042),(x+.939,y0,.042),
                                    (x+.939,y1,.042),(x-.939,y1,.042)]
                            m.extruir(rect(0,0,.107,.099),perfil,
                                      arriba=(0,0,1),cerrado=True)
                    m.objeto('Tímpano sobre la cornisa',luz=1.6)
                    repetir(luneta(frente),[(x,YB,-.176 if frente else -.142) for x in XC])
            for s in (-1,1):
                with marco(s*XH,ZC,-s*90):
                    m=Malla('fr-yeso')
                    m.caja(-9.155,9.155,YB,16.47,-.47,.012,sin='-y +y')
                    m.mat='fr-moldura'
                    for k in (0.,.157):
                        for a,b in [(-6.914+k,-3.578-k),(-3.17+k,3.17-k),(3.578+k,6.914-k)]:
                            pts=[(x,YB+(5.926-k)*math.sqrt(1-(x/7.013)**2),.045)
                                 for x in np.linspace(a,b,13)]
                            pts.extend([(b,7.184+k,.045)])
                            if a<0<b:
                                pts.append((0,8.481+k,.045))
                            pts.append((a,7.184+k,.045))
                            m.mat='fr-filete' if k else 'fr-alabastro'
                            m.extruir(rect(0,0,.102,.126),pts,arriba=(0,0,1),cerrado=True)
                    for radio,grosor,prof,mat in [
                        (1.182,.087,.108,'fr-filete'),(1.227,.056,.129,'fr-alabastro'),
                        (1.272,.031,.119,'fr-filete'),(1.302,.038,.073,'fr-alabastro')]:
                        m.mat=mat
                        O.anillo(m,0,10.717,.075,radio,grosor,prof,n=40)
                    m.objeto('Tímpano del reloj',luz=1.8)
                    J.reloj('P0',0,10.717,.132,1.061,aro='fr-hierro',numerado=True)
    with capa(nivel='P0',parte='services'):
        objeto('mostrador-info','P0',16.,0.,-175.35,GF)
        J.placa('Informació',16.,2.452,-175.37,2.34,h=.36,giro=GF,pie=True)
        for x in (-24.1,19.101):
            with marco(XF,ZF,GF):
                for i in range(2):
                    objeto('banco-vestibulo','P0',x+i*2.5,0,5.59)
        J.panel('P0',-8.,3.751,-165.243,ancho=3.612,giro=180,uso='salidas',suelo=0)


def pechinas(m):
    """Cuatro triángulos esféricos. La misma función da la altura del fajón."""
    for q in range(4):
        # Encuentro del casquete esférico con el prisma cuadrado que lo contiene.
        def punto(i,j):
            a=math.pi*(q*.5-.25+i/40)
            r=R*(1+(1/max(abs(math.cos(a)),abs(math.sin(a)))-1)*j/6)
            y=YB+.944*math.sqrt(max(0,2*R*R-r*r))
            return r*math.cos(a),y,r*math.sin(a)
        for i in range(20):
            for j in range(6):
                cell=[punto(i,j),punto(i,j+1),punto(i+1,j+1),punto(i+1,j)]
                if i==10:
                    del cell[0]
                if i==9:
                    del cell[-1]
                m.cara(cell,suave=1)
        # Moldura de cada pechina. Se adapta a los paralelos de la esfera.
        anterior=m.mat
        for extremo in (0.,20.):
            for d,gr,mat in [(.54,.107,'fr-filete'),(.75,.134,'fr-alabastro')]:
                signo=1. if extremo<10 else -1.
                fila=[]
                for t in np.linspace(d,6.21-d,9):
                    i=extremo+signo*t
                    x,y,z=punto(i,d)
                    fila.append((x,y-.091,z))
                for i,j in [(extremo+signo*(6.37-d),1.99),(extremo+signo*(5.83-d),3.64)]:
                    x,y,z=punto(i,j)
                    fila.append((x,y-.089,z))
                for t in np.linspace(5.52-d,d,12):
                    x,y,z=punto(extremo+signo*t,6-d)
                    fila.append((x,y-.087,z))
                m.mat=mat
                m.extruir(rect(0,0,gr,gr),fila,arriba=(0,1,0))
        m.mat=anterior


def casquete():
    """Sección 4.18 y techo reflejado 4.28. Cuatro hiladas de casetones."""
    y0=YB+.944*R
    m=Malla('fr-yeso')
    pechinas(m)
    m.mat='fr-moldura'
    m.torno([(R+.035,y0+.406),(R-.054,y0+.277),(R-.121,y0+.251),
             (R-.146,y0+.197),(R-.234,y0+.135),(R-.166,y0+.063),
             (R-.095,y0+.022),(R+.022,y0-.164)],n=72)
    r0,r1=8.241,2.273
    # Intersección de la esfera con las circunferencias del arranque y linterna.
    h=YT-y0-.216
    radio=((r0*r0-r1*r1+h*h)**2/(4*h*h)+r1*r1)**.5
    centro=YT-(radio*radio-r1*r1)**.5
    def cas(r,a,g=0.):
        return r*math.cos(a),centro+math.sqrt(max(0.,radio*radio-r*r))+g,r*math.sin(a)
    for i in range(24):
        a,b=i*math.pi/12,(i+1)*math.pi/12
        for ri,re in zip([r1,3.892,5.51,6.968],[3.892,5.51,6.968,r0]):
            # Hiladas esféricas entre dos meridianos. El bisel es visible desde abajo.
            ant=None
            for margen,alzado,mat in [(0.,0.,'fr-yeso'),(.111,0.,'fr-yeso'),
                                       (.143,-.033,'fr-alabastro'),(.159,-.039,'fr-moldura'),
                                       (.176,.038,'fr-caseton'),(.201,.116,'fr-caseton'),
                                       (.264,.127,'fr-filete'),(.284,.185,'fr-caseton')]:
                def par(r):
                    d=margen/r
                    return cas(r,a+d,alzado),cas(r,b-d,alzado)
                c,d=par(ri+margen)
                e,f=par(re-margen)
                puntos=[c,e,f,d]
                if ant is not None:
                    for k in range(4):
                        k1=(k+1)%4
                        m.cara([ant[k],ant[k1],puntos[k1],puntos[k]],mat=mat)
                ant=puntos
            m.cara(ant,mat='fr-yeso')
    m.mat='fr-moldura'
    m.torno([(2.319,19.732),(2.178,19.217),(2.065,19.168),(2.025,19.05),
             (2.136,19.025),(2.166,18.963),(2.223,18.963),(2.303,19.043)],n=48)
    # Vidriera emplomada bajo la linterna, con radios, medallones y ojo transparente.
    m.mat='fr-vidrio'
    m.tapa(circulo(0,0,2.215,48),19.155,False)
    m.mat='fr-hierro'
    for r in (.19,.59,.79,1.08,1.913,2.016):
        m.torno([(r+.013,19.114),(r+.013,19.18),(r-.013,19.18),
                 (r-.013,19.114),(r+.013,19.114)],n=48)
    for j in range(24):
        t=j*math.pi/12
        c,s=math.cos(t),math.sin(t)
        r=.19 if j%2==0 else .811
        barra(m,(c*r,19.127,s*r),(c*2.016,19.127,s*2.016),'caja29x36')
        if j%2==0:
            p=[(r*math.cos(t+dt),r*math.sin(t+dt)) for r,dt in
               [(1.876,0),(1.283,.19),(.807,0),(1.283,-.19)]]
            m.mat='fr-vitral'
            m.tapa(p,19.134,False)
            m.mat='fr-hierro'
            m.extruir(rect(0,0,.022,.03),[(x,19.123,z) for x,z in p],cerrado=True)
    m.mat='zinc'
    perfil_cubierta=[(r,cas(r,0)[1]+.405) for r in np.linspace(r0,r1,12)]
    m.torno(perfil_cubierta,n=72)
    m.torno([(2.372,19.354),(2.372,19.571),(2.436,19.638),
             (2.436,19.686),(2.249,19.69)],n=48)
    m.torno([(2.47,20.219),(2.47,20.308),(.136,21.091),(0,21.129)],n=24)
    m.mat='fr-vidrio'
    m.torno([(2.251,19.691),(2.251,20.286)],n=24)
    m.mat='fr-estructura'
    for j in range(24):
        t=j*math.pi/12
        c,s=math.cos(t),math.sin(t)
        x,z=c*2.258,s*2.258
        m.caja(x-.038,x+.038,19.573,20.327,z-.038,z+.038,sin='-y +y')
        pts=[(r*c,y+.018,r*s) for r,y in perfil_cubierta]
        m.extruir(rect(0,0,.034,.064),pts,arriba=(0,1,0))
    return m.objeto('Cúpula artesonada con linterna',luz=2.2)


def corona():
    """Anillo de Antonio Roselló. Doce tirantes al arranque y luz indirecta."""
    m=Malla('fr-alabastro')
    m.torno([(2.057,13.269),(2.064,13.05),(2.111,13.002),
             (2.591,12.933),(2.682,12.957),(2.993,13.066),
             (3.,13.116),(2.988,13.164),(2.946,13.173),
             (2.604,13.047),(2.125,13.138),(2.111,13.276),(2.057,13.269)],n=72)
    for r in (2.064,2.973):
        m.mat='fr-proyector'
        y0=13.054
        m.torno([(r+.014,y0-.04),(r+.014,y0-.017),(r-.018,y0-.016),(r-.018,y0-.034)],n=72)
    # Péndulo de chapa especular, documentado en las fotografías del vestíbulo.
    m.mat='fr-espejo'
    O.bola(m,0,7.882,0,.418,n=32,radios=21)
    m.torno([(.101,8.261),(.112,8.293),(.093,8.318),(.073,8.376),(.032,8.407)],n=16)
    m.torno([(.029,8.381),(.021,11.027),(.035,11.089),(.055,11.108)],n=8)
    for j in range(12):
        t=(j+.5)*math.pi/6
        c,s=math.cos(t),math.sin(t)
        m.mat='fr-hierro'
        barra(m,(c*2.916,13.127,s*2.916),(c*8.265,14.918,s*8.265),'tubo31:6')
        if j%2==0:
            barra(m,(0,11.089,0),(c*2.092,13.117,s*2.092),'tubo16:6')
        m.mat='fr-proyector'
        x,z=2.83*c,2.83*s
        m.torno([(0,13.122),(.097,13.121),(.132,13.277),(.121,13.345)],x,z,n=10)
        m.mat='opalo'
        m.torno([(.124,13.345),(0,13.351)],x,z,n=10)
        barra(m,(c*2.889,13.089,s*2.889),(c*3.082,13.291,s*3.082),'caja164x127')
        for r in (2.15,2.372,2.793,2.914):
            m.torno([(0,12.915),(.044,12.921),(.043,13.113)],r*c,r*s,n=8)
    return m.objeto('Corona de luz suspendida',luz=0.)


def cupulas():
    with marco(XF,ZF,GF), capa(nivel='P0',parte='cover'):
        repetir(casquete(),[(x,0,ZC) for x in XC])
        repetir(corona(),[(x,0,ZC) for x in XC])
        # Arcos fajones en torno a las tres bóvedas, con filetes y esgrafiados.
        m=Malla('fr-moldura')
        for d,e,prof,z in [(0.,.161,.179,.00),(.14,.099,.149,.12),
                           (.221,.088,.144,.139),(.355,.044,.097,.097),
                           (.563,.08,.105,.07),(.636,.118,.145,.116)]:
            m.mat='fr-filete' if d in (.14,.355,.563) else 'fr-moldura'
            p=medio(0,YB,R-d,.944*R-d,40)
            m.extruir(rect(0,0,e,prof),[(x,y,z) for x,y in p],arriba=(0,0,1))
        m.mat='fr-yeso'
        c=medio(0,YB,R,.944*R,40)
        ca=medio(0,YB,R-.653,.944*R-.653,40)
        for (x,y),(u,v),(xp,yp),(up,vp) in zip(c,c[1:],ca,ca[1:]):
            m.cara([(x,y,0),(u,v,0),(up,vp,0),(xp,yp,0)])
        repetir(m.objeto('Moldura del arco toral',luz=1.6),
                [(x+dx,0,ZC+dz,g) for x in XC for dx,dz,g in
                 [(0,-R,0),(0,R,180),(-R,0,90),(R,0,-90)]])
        # La vuelta lateral del fajón tiene paños rebajados que enmarcan motivos de bronce.
        m=Malla('fr-yeso')
        def fajon(x,a,d=0.):
            return x,YB+(.944*R+d)*math.sin(a),(R+d)*math.cos(a)
        m.rejilla(lambda u,v:fajon((u-.5)*5.482,v*math.pi),1,48,haz=False)
        for s in (-1,1):
            for x,d,b in [(2.381,-.045,.139),(2.184,-.055,.084),(1.946,-.033,.132),
                          (1.479,-.062,.151),(1.252,-.015,.057)]:
                k=[fajon(s*x,t,d) for t in np.linspace(0,math.pi,49)]
                m.extruir(rect(0,0,b,.119),k,arriba=(1,0,0))
        for j in range(10):
            t=(j+.5)*math.pi/10
            a,b=t-.121,t+.121
            p=[fajon(x,u,-.065) for x,u in [(-1.097,a),(1.097,a),(1.097,b),(-1.097,b)]]
            # Orden de los recuadros en el intradós.
            m.mat='fr-moldura'
            for i in range(4):
                barra(m,p[i],p[(i+1)%4],'caja139x107',
                      arriba=(0,math.sin(t),math.cos(t)))
            m.mat='fr-caseton'
            m.cara([fajon(x,u,-.106) for x,u in [(-.989,a+.011),( .989,a+.011),
                    (.989,b-.011),(-.989,b-.011)]][::-1])
            m.mat='fr-proyector'
            paño=[]
            for l in range(36):
                h=l*math.pi/18
                rr=.727+.061*math.cos(h*12)
                paño.append(fajon(math.sin(h)*rr,t+math.cos(h)*rr*.105,-.162))
            m.cara(paño)
            m.mat='fr-bronce'
            for l in range(8):
                h=l*math.pi/4
                m.cara([fajon(.094*math.sin(h),t+.011*math.cos(h),-.179),
                        fajon(.399*math.sin(h-.273),t+.047*math.cos(h-.273),-.179),
                        fajon(.631*math.sin(h),t+.076*math.cos(h),-.237),
                        fajon(.399*math.sin(h+.273),t+.047*math.cos(h+.273),-.179)])
        repetir(m.objeto('Fajón con casetones y medallones',luz=2.),[(x,0,ZC) for x in (-11.12,11.12)])
        # Retornos estrechos sobre las lunetas y contra las torres.
        m=Malla('fr-yeso')
        for x in XC:
            for z0,z1 in ((Z0,ZC-R),(ZC+R,Z1)):
                m.rejilla(lambda u,v:(x+R*math.cos(math.pi*u),YB+.944*R*math.sin(math.pi*u),
                                     z0+(z1-z0)*v),36,1,haz=False)
        for i in (-1,1):
            m.rejilla(lambda u,v:fajon(i*(30.62+u*(XH-30.62)),v*math.pi),
                      1,36,haz=i<0)
        m.objeto('Bóveda de encuentro',luz=1.72)
        # Azotea en el espacio entre lunetos.
        F.losa(box(-XH,-.5,XH,Z1+1.6).difference(unary_union(
            [Polygon(circulo(x,ZC,7.732,72)) for x in XC])),
            16.37,.462,sup='fr-baldosin',inf='fr-yeso',nombre='Azotea del cuerpo central',luz=.96)
        for x in XC:
            for t in np.arange(6)*math.pi/3:
                c,s=math.cos(t),math.sin(t)
                luz_foco(x+c*2.833,13.357,ZC+s*2.833,lm=14365,hacia=(c*.736,1.,s*.736),
                         angulo=113.,radio=.183,color=(1.,.839,.621))
            luz_panel(x,12.82,ZC,4.167,4.167,lm=21577,color=(1.,.862,.694),visible=False)


def reja_baja():
    """Ventanas de planta baja con arco de medio punto y reja exterior."""
    m=Malla('fr-crema')
    for s in (-1,1):
        m.caja(s*1.013,s*1.142,1.091,5.235,-.081,.093,.017)
        m.caja(s*.979,s*1.199,5.172,5.278,-.081,.126,.008)
    m.caja(-1.183,1.183,1.047,1.171,-.047,.138,.016)
    O.anillo(m,0,5.232,.008,1.075,.131,.179,0,math.pi)
    O.anillo(m,0,5.232,.104,1.14,.043,.047,0,math.pi)
    m.mat='fr-piedra'
    for k in range(11):
        a,b=k*math.pi/11+.006,(k+1)*math.pi/11-.006
        pts=[(math.cos(t)*r,5.232+math.sin(t)*r) for t,r in
             [(a,1.163),(b,1.163),(b,1.63+(k==5)*.24),(a,1.63+(k==5)*.24)]]
        relieve(m,Polygon(pts),.001,.053)
    m.mat='fr-vidrio'
    paño=Polygon([(1.008,1.147)]+medio(0,5.232,1.008,1.008,20)+[(-1.008,1.147)])
    relieve(m,paño,-.319)
    m.mat='fr-hierro'
    for x in np.linspace(-.97,.97,15):
        y=5.232+math.sqrt(1.015**2-x*x)
        m.caja(x-.016,x+.016,1.138,y,-.132,-.099,sin='-y +y')
        for h in (1.36,5.269):
            O.disco(m,x,h,-.074,.039,n=6)
    for h in (1.182,1.36,2.496,3.874,5.269):
        m.caja(-1.018,1.018,h-.023,h+.023,-.134,-.083,sin='-x +x')
    for j in range(6):
        x=(j-2.5)*.298
        O.voluta(m,x,5.584,-.119,.136,n=11,vueltas=.98,calibre=.026)
    m.mat='fr-rodapie'
    m.caja(-.711,.711,.251,.89,-.06,.052,sin='-z')
    m.mat='fr-hierro'
    for x in np.linspace(-.643,.643,12):
        m.caja(x-.014,x+.014,.251,.891,.049,.093,sin='-y +y')
    return m.objeto('Reja del basamento',luz=1.17)


def hueco_alto():
    m=Malla('fr-crema')
    for x in (-1.369,1.369):
        m.caja(x-.108,x+.108,7.903,16.474,-.169,.107,.026,sin='-z')
    for y,h,ancho,prof in [(7.779,.194,3.374,.141),(9.996,.088,2.319,.093),
                          (10.182,.126,2.423,.134),(10.744,.13,2.174,.116),
                          (11.101,.154,2.144,.193),(15.661,.166,2.215,.127),
                          (16.323,.152,3.033,.132),(16.475,.102,3.132,.176),
                          (16.577,.091,3.273,.193)]:
        m.caja(-ancho/2,ancho/2,y,y+h,-.142,prof,.016,sin='-z')
    # Cristales y reflejos oscuros a diferentes retranqueos en cada orden.
    m.mat='fr-sombra'
    m.caja(-.976,.976,11.206,15.657,.002,.013,sin='-z')
    m.mat='fr-crema'
    for x in (-.997,.997,0):
        m.caja(x-.041,x+.041,11.205,15.738,.007,.052,sin='-y +y')
    for y in (11.58,13.04,14.481):
        m.caja(-.985,.985,y-.029,y+.029,.004,.055,sin='-x +x -z')
    for i in (-1,0,1):
        x=i*.793
        m.mat='fr-sombra'
        m.caja(x-.313,x+.313,8.305,9.792,.002,.023,sin='-z')
        m.mat='fr-crema'
        m.caja(x-.023,x+.023,8.303,9.793,.023,.064,sin='-y +y')
        m.caja(x-.306,x+.306,9.128,9.172,.023,.064,sin='-x +x')
        m.caja(x-.389,x+.389,8.265,8.308,-.032,.128,.004)
    m.mat='fr-hierro'
    for x in np.linspace(-.968,.968,15):
        m.caja(x-.016,x+.016,11.214,12.188,.24,.271,sin='-y +y')
    for y in (11.272,12.059,12.188):
        m.caja(-1.057,1.057,y-.023,y+.023,.219,.292)
    return m.objeto('Balconera del primer piso',luz=1.379)


def balcon():
    m=Malla('fr-crema')
    for w,y,h,d in [(3.061,10.891,.15,1.051),(3.376,11.041,.141,1.164),
                    (3.191,11.182,.117,1.096),(3.255,12.098,.124,1.122)]:
        m.caja(-w/2,w/2,y,y+h,-.022 if y<12 else .884,d,.019)
    for x in (-1.383,1.383):
        m.caja(x-.14,x+.14,11.277,12.116,-.036,1.065,.024)
        c=[(0,9.404),(.229,9.404),(.289,9.951),(.376,10.251),(.67,10.551),
           (.988,10.823),(.988,10.892),(0,10.892)]
        for a,b in zip(c,c[1:]+c[:1]):
            z,y=a
            zz,yy=b
            m.cara([(x-.117,y,z),(x+.117,y,z),(x+.117,yy,zz),(x-.117,yy,zz)])
        m.cara([(x-.117,y,z) for z,y in c])
        m.cara([(x+.117,y,z) for z,y in c][::-1])
    for x in np.linspace(-1.147,1.147,13):
        m.torno([(0.,11.264),(.071,11.274),(.076,11.38),(.053,11.423),
                 (.072,11.561),(.049,11.811),(.054,12.045),(.073,12.112)],x,.962,n=8)
    return m.objeto('Balcones de piedra de la torre',luz=1.3)


def torre(ancho,frente=True):
    """3.02, 3.03 y 3.04. Basamento almohadillado, cuerpo y friso superior."""
    c=ancho/2
    n=5 if frente else 4
    paso=(ancho-7.854)/(n-1)
    ejes=np.linspace(-c+3.927,c-3.927,n)
    m=Malla('fr-piedra')
    vanos=[]
    for x in ejes:
        vanos.append(Polygon([(x+1.009,1.119)]+medio(x,5.232,1.009,1.009,24)
                             +[(x-1.009,1.119)]))
    relieve(m,box(-c,0,c,7.36).difference(unary_union(vanos)),-.77,0.)
    m.mat='fr-rodapie'
    m.caja(-c,c,-.241,1.037,-.052,.049,.009,sin='-z -y')
    m.mat='fr-crema'
    m.caja(-c,c,1.037,1.099,-.059,.094,.007,sin='-z')
    for x0,x1 in zip([-c,*[x+1.181 for x in ejes]],
                     [*[x-1.181 for x in ejes],c]):
        m.mat='fr-junta'
        for y in np.arange(1.328,5.196,.48):
            m.caja(x0,x1,y,y+.027,-.004,.012,sin='-z')
        m.mat='fr-arena'
        for y in np.arange(5.632,7.162,.482):
            m.caja(x0+.408,x1-.408,y,y+.029,-.004,.011,sin='-z')
    m.objeto('Basamento de la torre',luz=1.93)
    repetir(reja_baja(),[(x,0,0) for x in ejes])
    with capa(parte='cover'):
        m=Malla('fr-piedra')
        m.caja(-c,c,7.36,23.25,-.825,0,sin='-y')
        m.mat='fr-crema'
        for w,y,h,d in [(0,7.076,.248,.082),(.111,7.324,.152,.181),
                        (.206,7.476,.127,.236),(.054,7.603,.147,.081),
                        (.091,16.952,.13,.166),(.033,19.499,.16,.098),
                        (.096,19.659,.12,.152),(.138,19.779,.098,.189),
                        (.32,20.003,.173,.363),(.489,20.176,.192,.513),
                        (.74,20.368,.236,.751),(.62,20.604,.117,.662),
                        (.23,20.721,.283,.293),(.188,22.966,.284,.187)]:
            m.caja(-c-w,c+w,y,y+h,-.188,d,.014,sin='-z')
        for x in np.arange(-c+.21,c,.437):
            m.caja(x-.12,x+.12,19.866,20.014,.063,.323,sin='-z +y')
        # Ático. Huecos individuales en las esquinas y grupos de tres entre ellas.
        ext=[ejes[0],ejes[-1]]
        for x in ext:
            m.mat='fr-crema'
            m.caja(x-.855,x+.855,17.356,19.313,-.05,.078,.016,sin='-z')
            m.mat='fr-sombra'
            m.caja(x-.697,x+.697,17.471,19.18,.076,.081,sin='-z')
            m.mat='fr-crema'
            m.caja(x-.035,x+.035,17.451,19.182,.081,.123)
        for i in range(3*n-2):
            x=(i-(3*n-3)/2)*paso*.293
            m.mat='fr-sombra'
            m.caja(x-.463,x+.463,17.671,19.18,.005,.014,sin='-z')
            m.mat='fr-crema'
            m.caja(x-.023,x+.023,17.668,19.188,.014,.078)
        for i,x in enumerate(ejes):
            b=paso*.431
            m.mat='fr-piedra'
            m.caja(x-b,x+b,21.068,22.902,.013,.087,.019)
            if i in (0,n-1):
                for u in (-1.731,-.852,0.,.852,1.731):
                    m.mat='fr-crema'
                    m.caja(x+u-.059,x+u+.059,21.119,22.912,.086,.146)
            else:
                m.mat='fr-crema'
                O.anillo(m,x,21.983,.127,.402,.067,.117,n=24)
                for s in (-1,1):
                    m.caja(x+s*.511,x+s*(b-.154),21.483,21.568,.083,.145)
                    m.caja(x+s*.511,x+s*(b-.154),22.295,22.369,.083,.145)
        m.objeto('Cuerpo y friso de las torres',luz=1.61)
        repetir(hueco_alto(),[(x,0,0) for x in ejes])
        repetir(balcon(),[(x,0,0) for x in ext])


def ala_marquesina():
    """Seis ménsulas de canto variable y celosía bajo la chapa de cada entrada."""
    m=Malla('fr-hierro')
    for x in np.linspace(-6.793,6.793,6):
        m.caja(x-.099,x+.099,5.48,6.96,.028,.316,.012,sin='-z')
        p=[(x,5.541,.123),(x,5.696,1.046),(x,5.915,2.347),(x,6.386,4.646),
           (x,6.551,5.709),(x,6.769,6.411)]
        m.extruir(perfil('H154x131x9x12')[0],p)
        barra(m,(x,6.821,.153),(x,6.885,6.423),'H164x137x8x13')
        for i,y in enumerate(np.linspace(.471,5.994,10)):
            h=5.48+y*.182
            barra(m,(x,h,y),(x,6.825,y+.289),'caja29x42')
            barra(m,(x,6.825,y+.289),(x,h+.11,y+.599),'caja29x42')
        m.caja(x-.234,x+.234,5.366,5.633,.019,.508,.016)
        m.caja(x-.317,x+.317,5.296,5.382,.019,.588,.01)
    for z in np.linspace(.139,6.432,10):
        y=6.881+z*.007
        m.caja(-7.614,7.614,y-.028,y+.044,z-.032,z+.032,sin='-x +x')
    m.mat='fr-estructura'
    m.caja(-7.611,7.611,6.961,7.036,.051,6.541,.012)
    m.mat='fr-hierro'
    m.caja(-7.667,7.667,6.786,7.074,6.483,6.62,.017)
    for x in (-7.611,7.611):
        m.caja(x-.071,x+.071,6.764,7.059,.051,6.51,.01)
    m.mat='opalo'
    for x in (-3.347,0,3.347):
        m.caja(x-.638,x+.638,6.762,6.803,3.158,3.39)
    return m.objeto('Marquesina de la avenida',luz=1.91)


def relieve_portada():
    m=Malla('fr-crema')
    for d,w,z in [(0.,.133,.182),(.151,.128,.251),(.31,.065,.173),
                  (.471,.092,.146),(.636,.227,.219),(.785,.123,.307)]:
        puntos=medio(0,7.36,7.33+d,6.156+d,40)
        m.extruir(rect(0,0,w,.216),[(x,y,z) for x,y in puntos],arriba=(0,0,1))
    relieve(m,Polygon([(-.322,13.318),(.322,13.318),(.462,14.589),(-.462,14.589)]),
            .084,.397)
    for x in [-4.842,-2.323,0.,2.323,4.842]:
        y=7.36+6.156*(1-(x/7.33)**2)**.5
        m.caja(x-.106,x+.106,7.356,y,-.11,.104,.011,sin='-y +y')
    for s in (-1,1):
        for d in (.064,.258,.376):
            x0=s*(8.488+d)
            x1=s*(8.593+d)
            m.caja(x0,x1,7.289,14.972,.038,.203,.012,sin='-z')
        # Motivo vegetal de las enjutas, reinterpretado a partir del alzado.
        x0=s*6.586
        O.flor(m,x0,13.364,.164,.613,8,'fr-arena','fr-crema','fr-moldura')
        for j in range(7):
            a=s*math.pi*(.32+j*.103)
            x=x0+s*math.cos(a)*.753
            y=13.364+math.sin(a)*s*.653
            O.hoja(m,x,y,.169,s*math.cos(a)*.936,s*math.sin(a)*.683,.315,lado=s*.4)
    m.mat='fr-hierro'
    p=Polygon(medio(0,7.36,7.331,6.157,n=40))
    rejado(m,p,.014,.698,'caja23x24')
    # El vidrio se monta por la cara interior en luneta(), una sola hoja.
    return m.objeto('Cerco y enjutas de la portada',luz=1.92)


def banderas():
    m=Malla('acero-inox')
    for i,x in enumerate((-3.,-1.,1.,3.)):
        m.torno([(0,17.702),(.124,17.702),(.124,18.48),
                 (.061,18.596),(.031,24.524)],x,-.74,n=10)
        m.mat='fr-bronce'
        O.bola(m,x,24.553,-.74,.079,n=10)
        franjas=[['fr-rojo','banda-ambar','banda-ambar','fr-rojo'],
                 ['banda-ambar','fr-rojo']*4+['banda-ambar'],
                 ['senaletica']*3,['tipografia','fr-rojo','tipografia']][i]
        for j,mat in enumerate(franjas):
            m.mat=mat
            def ondea(u,v):
                return x+u*1.716,24.366-.23*u-.993*(j+v)/len(franjas),-.74+.209*u*math.sin(9*u+1.3*i+v*.142/len(franjas)+j*.142/len(franjas))
            m.rejilla(ondea,10,1)
        m.mat='acero-inox'
    m.objeto('Mástiles de la avenida',luz=0.)


def fachada():
    with marco(XF,ZF,GF), capa(nivel='P0',parte='base'):
        # Las alas no se giran con el eje viario. Esta fachada frontal conecta
        # con ellas a través del cuerpo trapezoidal que aloja el trasvestíbulo.
        for s in (-1,1):
            with marco(s*(XMAX+XH)/2,-1.69,180):
                torre(XMAX-XH)
            with marco(s*XMAX,(Z1-1.69)/2,s*90):
                torre(Z1+1.69,frente=False)
            with capa(parte='cover'):
                F.losa(box(min(s*XH,s*XMAX),-1.69,max(s*XH,s*XMAX),Z1),
                       21.80,.443,inf='fr-yeso',sup='fr-baldosin',nombre='Azotea de la torre')
                caja(s*(XMAX+XH)/2,7.36,Z1-.353,XMAX-XH,15.89,.706,material='fr-piedra')
                caja(s*(XH+.364),7.36,(Z1-1.69)/2,.728,15.89,Z1+1.69,material='fr-piedra')
        with marco(0,-.038,180):
            m=Malla('fr-piedra')
            for i,(x0,x1) in enumerate(zip([-XH,*[x+6.915 for x in XC]],
                                             [*[x-6.915 for x in XC],XH])):
                m.mat='fr-piedra'
                m.caja(x0,x1,0,7.36,-.093,.055,sin='-z')
                m.mat='fr-rodapie'
                m.caja(x0,x1,0,1.046,.049,.098,.012,sin='-z -y')
                if i in (1,2):
                    for y,texto,ancho in [(4.186,'ESTACIÓ',3.276),(3.219,'DE',1.286),
                                          (2.246,'FRANÇA',2.926)]:
                        m.mat='fr-bronce'
                        F.texto(m,texto,(x0+x1)/2,y,.102,.492,ancho=ancho,serif=True,
                                fino=True,tracking=1.168,extrude=.046,resolucion=3)
            m.objeto('Basamento y letras aplicadas',luz=2.5)
            with capa(parte='cover'):
                m=Malla('fr-piedra')
                vent=unary_union([Polygon(medio(x,7.36,7.33,6.156,40)) for x in XC])
                relieve(m,box(-XH,7.36,XH,18.59).difference(vent),-.146,.076)
                m.mat='fr-crema'
                for y,h,d in [(7.143,.21,.269),(7.353,.096,.313),
                              (14.916,.148,.156),(15.064,.113,.201),
                              (15.672,.169,.306),(15.841,.186,.367),
                              (16.027,.192,.512),(16.219,.201,.61),
                              (16.42,.156,.441),(18.476,.143,.299)]:
                    m.caja(-XH,XH,y,y+h,.05,d,.014,sin='-z')
                for x in np.arange(-XH+.23,XH-.162,.471):
                    m.caja(x-.146,x+.146,15.522,15.683,.071,.296,sin='-z +y')
                for x in (-11.12,11.12):
                    for q in (-1,1):
                        m.caja(x+q*1.244,x+q*1.356,7.364,15.052,.073,.165,sin='-z')
                    for y in (7.569,14.772):
                        m.caja(x-1.263,x+1.263,y,y+.126,.065,.184,sin='-z')
                m.objeto('Entablamento y cuerpo central',luz=1.82)
                repetir(relieve_portada(),[(x,0,0) for x in XC])
                repetir(ala_marquesina(),[(x,0,0) for x in XC])
                for x in XC:
                    luz_panel(x,6.734,3.381,6.566,1.116,lm=2184,visible=False)
                banderas()
        # Acera, chaflanes y dársena. Ningún volumen de manzana urbana.
        F.losa(box(-65.311,-7.176,65.311,-1.7),-.036,.989,sup='granito-liso',inf=None,
               nombre='Acera del Marquès de l’Argentera',luz=2.47)
        F.losa(box(-65.28,-19.634,65.28,-7.176),-.205,.825,sup='asfalto',inf=None,
               nombre='Franja de parada',luz=1.239)
        m=Malla('pintura-vial')
        for x in np.arange(-63.,64.,6.):
            m.tapa(rect(x,-13.68,3.021,.151),-.197)
        for i in range(8):
            m.tapa(rect(20.176+i*.853,-13.333,.463,11.557),-.193)
        m.mat='banda-ambar'
        m.tapa(rect(3.144,-7.338,30.064,.162),-.193)
        m.objeto('Marcas viales',luz=0.)
        with capa(parte='services'):
            for x in (-27.15,-7.848,7.697,26.63):
                objeto('papelera','P0',x,-.036,-4.862)
            for x in (-17.565,-7.648,11.461,19.164):
                objeto('taxi-barcelona','P0',x,-.205,-9.173,90)
                objeto('bolardo','P0',x,-.036,-6.69)


def pilar_salon():
    m=Malla('fr-rodapie')
    for b,y,h,mat in [(.74,0,.187,'fr-rodapie'),(.643,.187,.047,'fr-bronce'),
                      (.622,.234,.636,'fr-rodapie'),(.671,.87,.104,'fr-verde'),
                      (.612,.974,.066,'fr-rodapie'),(.587,1.04,.082,'fr-bronce'),
                      (.481,1.122,5.631,'fr-verde'),(.543,6.753,.071,'fr-bronce'),
                      (.598,6.824,.194,'fr-bronce'),(.677,7.018,.117,'fr-laton'),
                      (.73,7.135,.173,'fr-bronce'),(.809,7.308,.179,'fr-rodapie')]:
        m.mat=mat
        m.caja(-b,b,y,y+h,-b,b,.017,sin='-y')
    for s in (-1,1):
        m.mat='fr-marmol'
        m.caja(-.313,.313,1.119,6.754,s*.481,s*.567,.012,sin='-y +y')
        m.caja(s*.481,s*.567,1.119,6.754,-.313,.313,.012,sin='-y +y')
        m.mat='fr-bronce'
        for a in np.linspace(-.284,.284,8):
            m.caja(a-.008,a+.008,1.12,6.75,s*.568,s*.581,sin='-y +y')
            m.caja(s*.568,s*.581,1.12,6.75,a-.008,a+.008,sin='-y +y')
    return m.objeto('Pilar polícromo del restaurante',luz=1.98)


def techo_salon():
    m=Malla('fr-yeso')
    m.caja(-2.896,2.896,8.2,8.317,-4.,4.,sin='+y -x +x -z +z')
    # Octógono de yeso, moldura verde, focos empotrados y toma central.
    m.mat='fr-moldura'
    for b,d,y,w,ch in [(2.549,3.588,8.084,.173,.629),(2.414,3.422,8.152,.061,.529),
                       (2.286,3.271,8.169,.107,.547)]:
        c=[(-b+ch,-d),(b-ch,-d),(b,-d+ch),(b,d-ch),(b-ch,d),(-b+ch,d),
           (-b,d-ch),(-b,-d+ch)]
        m.extruir(rect(0,0,w,.134),[(x,y,z) for x,z in c],cerrado=True)
    for s in (-1,1):
        m.mat='fr-rodapie'
        m.caja(s*2.884-.203,s*2.884+.203,7.438,8.219,-4.021,4.021,.021)
        m.caja(-2.891,2.891,7.438,8.219,s*4-.227,s*4+.227,.021)
        m.mat='fr-bronce'
        m.caja(s*2.884-.257,s*2.884+.257,7.396,7.522,-4.021,4.021,.013)
        m.caja(-2.891,2.891,7.396,7.522,s*4-.244,s*4+.244,.013)
        for t in (1,-1):
            x,z=s*1.593,t*2.446
            m.mat='fr-hierro'
            m.torno([(0.,8.148),(.111,8.148),(.15,8.202)],x,z,n=12)
            m.mat='opalo'
            m.torno([(0.,8.144),(.095,8.144)],x,z,n=12)
    m.mat='fr-arena'
    for r in (.453,.361,.268,.169,.069):
        m.torno([(r,8.152),(r+.021,8.152),(r+.039,8.201)],n=16)
    return m.objeto('Artesón del restaurante',luz=1.82)


def sobremesa():
    m=Malla('fr-bronce')
    m.torno([(0.,5.214),(.055,5.217),(.103,5.412),(.103,5.431),(.049,5.508),
             (.024,5.513),(.023,8.176)],n=12)
    m.torno([(0.,5.273),(.513,5.351),(.755,5.476),(.773,5.498),
             (.764,5.515),(.521,5.406),(.381,5.419)],n=24)
    m.mat='opalo'
    m.torno([(0.,5.237),(.341,5.263),(.479,5.334),(.518,5.374),(.437,5.441),
             (.294,5.468),(0.,5.473)],n=24)
    return m.objeto('Pantalla de latón y opalina',luz=0.)


def restaurante():
    # 2.02 y 4.26. Cuatro pilares en el eje largo del salón, dos hileras
    # de cinco artesones y una tercera crujía incorporada bajo el mirador.
    x0=-61.061
    d=5.781
    y0=-.856
    xs=[x0+(i+.5)*d for i in range(5)]
    filas=[y0+4,y0+12]
    with marco(XF,ZF,GF), capa(nivel='P0',parte='base'):
        repetir(pilar_salon(),[(x0+d*i,0,y0+8) for i in range(1,5)])
        m=Malla('fr-rodapie')
        m.caja(-61.192,-32.142,0,.91,Z1-.29,Z1)
        m.mat='fr-marmol'
        m.caja(-61.192,-32.142,.91,8.209,Z1-.274,Z1)
        for x in (x0+d*i for i in range(1,5)):
            for z in (y0,Z1-.279):
                m.mat='fr-bronce'
                m.caja(x-.283,x+.283,0.,7.622,z-.167,z+.167,.013)
                m.mat='fr-rodapie'
                m.caja(x-.38,x+.38,0.,.893,z-.216,z+.216,.015)
            m.mat='fr-marmol'
            m.caja(x-.316,x+.316,3.45,8.12,15.019,15.576,.02)
        m.objeto('Pilastras del salón y muro del fondo',luz=1.763)
        # Composición de mármol en negro, verde y ocre.
        for x in xs:
            for z in filas:
                pts=[(x+r*math.cos(a),z+r*math.sin(a)*1.334)
                     for a in np.linspace(0,math.tau,9)[:-1]+math.pi/8 for r in [2.695]]
                anillo=Polygon(pts)
                for k,mat in enumerate(('fr-rodapie','fr-verde','fr-estrella')):
                    F.pavimento(anillo.buffer(-k*.112).difference(anillo.buffer(-(k+1)*.112)),
                                .005,mat,'Mármol del restaurante',luz=2.443)
        with capa(parte='cover'):
            repetir(techo_salon(),[(x,0,z) for x in xs for z in filas])
            repetir(sobremesa(),[(x,0,filas[0]) for x in xs])
            for x in xs:
                luz_panel(x,5.227,filas[0],1.223,1.223,lm=1628,
                          color=(1.,.774,.472),visible=False)
                luz_panel(x,7.666,filas[1],1.287,1.287,lm=2254,
                          color=(1.,.862,.683),visible=False)
            F.losa(box(x0,15.16,-32.163,Z1),8.35,.157,inf='fr-yeso',
                   nombre='Crujía del mirador',luz=1.281)
            F.losa(box(x0,15.16,-32.163,Z1),3.72,.359,
                   mat='nogal',sup='nogal',inf='nogal',
                   nombre='Mirador sobre la barra',luz=1.824)
            barandilla_acero([(x0,3.73,15.269),(-32.321,3.73,15.269)],
                             alto=1.14,material='fr-bronce',luz=0.)
            # Zócalo de la galería del ala opuesta.
            F.losa(box(XH,-.899,61.124,Z1),10.232,.189,
                   sup='granito',inf='fr-yeso',nombre='Galería de viajeros')
            F.losa(box(XH,-.899,61.124,7.822),3.323,.194,
                   sup='granito',inf='fr-yeso',nombre='Balcón de la galería')
            barandilla_vidrio([(32.324,3.326,7.719),(61.03,3.326,7.719)],alto=1.096,luz=0.)
            m=Malla('fr-marmol')
            for x in np.linspace(35.384,57.199,5):
                m.caja(x-.277,x+.277,0.,10.138,7.636,8.413,.022)
                m.caja(x-.317,x+.317,0.,10.138,14.052,14.789,.022)
            m.objeto('Pilastras de la galería',luz=1.697)
            for x in (36.,42.,48.,54.,60.):
                luminaria(x,10.031,11.222,w=2.064,d=.226,lm=4903)
        with capa(parte='services'):
            posiciones=[(x,0,z) for x in xs for z in (2.235,5.224,9.174,12.737)]
            posiciones.extend([(x+d/2,0,z,90) for x in xs[:-1] for z in (3.15,11.061)])
            J.sillas(posiciones,tono='nogal',pie='fr-rodapie')
            for x in (xs[1],xs[2],xs[3]):
                J.barra_cafe(x,0.,16.286,w=5.714,giro=180,mat='nogal')
            J.vitrina([(x,.074,19.694,180) for x in np.arange(-54.35,-38.99,1.209)],
                      producto='bebidas')
            J.locales('P0',[('Atenció al viatger','info',43.3,15.184,17.4,5.029,180),
                            ('Llibreria','prensa',56.04,15.184,7.81,5.029,180)],
                      h=3.294,pared='fr-marmol')
            J.barra_cafe(39.813,0,5.772,w=5.988)
            J.placa('Cafeteria',39.813,2.387,5.906,3.921,h=.434,techo=3.128)
            # Dos paneles de chapa, cada uno de media luz del mural-compuerta.
            m=Malla('acero-inox')
            for i in (-1,1):
                m.caja(i*.018,i*3.85,.024,3.324,-.076,.076,.026)
                for y in np.arange(.125,3.231,.12):
                    m.caja(i*.076,i*3.811,y,y+.031,.076,.096,.003)
            m.mat='fr-bronce'
            F.texto(m,'TEN FE',0,1.359,.118,.637,ancho=3.556,extrude=.034)
            with marco(60.917,ZC,-90):
                m.objeto('Mural de la galería',luz=1.738)
            J.espera('P0',52.477,0,4.188,filas=1,columnas=3)


# El plano del juego rectifica los ejes. Se deja una flecha de 1,62 m en la
# alineación de los apoyos centrales sin sacar sus rótulas del andén 8-9.
def postes_en(z):
    f=max(0.,(z-ZI-100.)/95.)**2
    return -L+.539*f,1.62*f,L+1.977*f


# Dos arcos carpaneles, aproximados por tres arcos de circunferencia tangentes.
# El parámetro s de los cordones se mide desde la clave por la directriz.
FLECHA=26.50-16.20
R1=4.172
B=L/2-2.057
A=2*math.atan((B-R1)/(FLECHA-R1))-math.pi/2
R2=R1+(B-R1)/math.cos(A)
S1=R2*(math.pi/2-A)
S2=S1+A*R1
CRISTAL=R2*math.asin(5.641/R2)


def arco_carpanel(s,d=0.):
    lado=-1 if s<0 else 1
    s=abs(s)
    if s<S1:
        a=math.pi/2-s/R2
        x=(R2+d)*math.cos(a)
        h=26.5-R2+(R2+d)*math.sin(a)
    else:
        a=(S2-s)/R1
        x=B-R1+(R1+d)*math.cos(a)
        h=16.2+(R1+d)*math.sin(a)
    return L/2+lado*x,h


def apoyo_central():
    """Rótula pintada y arranque de la cercha común, con alma remachada."""
    m=Malla('fr-rodapie')
    m.caja(-.691,.691,0,.329,-.796,.796,.024,sin='-y')
    m.mat='fr-rojo'
    m.caja(-.593,.593,.331,.392,-.667,.667,.012)
    m.caja(-.504,.504,.392,.461,-.552,.552,.009)
    m.caja(-.476,.476,1.004,1.059,-.596,.596,.008)
    for s in (-1,1):
        m.caja(-.354,.354,.459,.492,s*.515-.06,s*.515+.06)
        m.caja(-.441,.441,.974,1.014,s*.515-.06,s*.515+.06)
        for t in (-1,1):
            z=s*.426+.077*t
            relieve(m,Polygon([(-.456,.452),(.456,.452),(.389,.592),(.149,.707),
                               (.15,.786),(.411,.915),(.427,1.018),(-.427,1.018),
                               (-.411,.915),(-.15,.786),(-.149,.707),(-.389,.592)]),z-.049,z+.049)
    m.extruir(circulo(0,0,.155,16),[(0,.739,-.613),(0,.739,.613)])
    m.mat='fr-estructura'
    for s in (-1,1):
        for t in (-1,1):
            m.torno([(.063,.393),(.063,.434),(0.,.434)],s*.501,t*.589,n=6)
    # La chapa se bifurca dejando una garganta redondeada al pie de la Y.
    placa=[(.427,1.056),(.659,3.911),(.421,3.911)]
    placa.extend([(.39*math.cos(a),3.493+.434*math.sin(a))
                  for a in np.linspace(0,-math.pi,15)])
    placa.extend([(-.421,3.911),(-.659,3.911),(-.427,1.056)])
    for s in (-1,1):
        z=.483*s
        relieve(m,Polygon(placa),z-.022,z+.022)
        for j in (-1,1):
            for y in np.arange(1.13,3.86,.103):
                x=j*(.381+.081*(y-1.13))
                O.disco(m,x,y,z+s*.027,.019,n=7,cara=s)
        for x in np.linspace(-.302,.302,8):
            O.disco(m,x,1.176,z+s*.031,.018,n=7,cara=s)
        m.mat='fr-bronce'
        m.caja(-.253,.253,2.127,2.65,z+s*.018,z+s*.049,.013)
        m.mat='fr-laton'
        for y in (2.254,2.306,2.457,2.501):
            m.caja(-.183,.183,y,y+.009,z+s*.051,z+s*.054)
        m.mat='fr-estructura'
    for j in (-1,1):
        q=[(j*(.426+.084*(y-1.06)),y,0.) for y in (1.052,3.911)]
        barra(m,q[0],q[1],'caja32x1044',arriba=(0,0,1))
    m.caja(-.496,.496,1.058,1.126,-.573,.573)
    return m.objeto('Rótula roja y pie en Y',luz=2.41)


def soporte_lateral():
    m=Malla('fr-rodapie')
    m.caja(-.32,.32,-1.026,.196,-.55,.55,.013,sin='-y')
    m.mat='fr-rojo'
    m.caja(-.264,.264,.198,.257,-.434,.434,.007)
    m.mat='fr-estructura'
    for j in (-1,1):
        for k in (-1,1):
            x,z=.183*j,.365*k
            m.caja(x-.057,x+.057,.256,8.122,z-.062,z+.062,sin='-y +y')
        for i in range(10):
            z0=(-1)**i*.356
            barra(m,(j*.21,.289+i*.78,z0),(j*.21,1.069+i*.78,-z0),'caja57x63')
    m.caja(-.253,.253,8.063,8.19,-.448,.448)
    return m.objeto('Pie de los soportes laterales',luz=1.89)


def horquilla():
    m=Malla('fr-estructura')
    for s in (-1,1):
        # Cordones en sección de ángulo con chapas de unión en los nudos.
        for d in (-1,1):
            for t in (-1,1):
                q=[]
                for x,y,an in ((.538,3.728,.126),(.811,8.023,.21),
                               (1.344,12.129,.317),(2.057,16.22,.416)):
                    q.append((s*x+t*an,y,d*.484))
                m.extruir(perfil('L138x15')[0],q,arriba=(0,0,1))
            for j in range(9):
                y=3.773+j*1.374
                x=.53+(y-3.728)*.052+(y-3.728)**2*.00578
                x1=.53+(y-2.354)*.052+(y-2.354)**2*.00578
                w=.127+.0229*(y-3.728)
                barra(m,(s*(x-w),y,d*.485),(s*(x1+w+.03),y+1.374,d*.485),
                      'caja54x62',arriba=(0,0,1))
                barra(m,(s*(x+w),y,d*.478),(s*(x1-w-.03),y+1.374,d*.478),
                      'caja54x62',arriba=(0,0,1))
        for i in range(10):
            y=3.773+i*1.374
            x=.53+(y-3.728)*.052+(y-3.728)**2*.00578
            w=.14+.0229*(y-3.728)
            m.caja(s*x-w,s*x+w,y-.043,y+.043,-.55,.55)
    for j,y in enumerate((3.913,7.862,11.947,15.95)):
        x=.476+(y-3.728)*.052+(y-3.728)**2*.00578
        for d in (-1,1):
            m.caja(-x,x,y-.088,y+.088,d*.426-.116,d*.426+.116)
            if j:
                for s in (-1,1):
                    q=(s*(x-.297),y,d*.426)
                    p=(-s*(x-.553),y-3.868,d*.426)
                    barra(m,p,q,'caja106x117',arriba=(0,0,1))
    m.caja(-2.401,2.401,16.093,16.238,-.621,.621)
    return m.objeto('Horquilla central de dos cordones',luz=.771)


def brazo_exterior():
    m=Malla('fr-estructura')
    for s in (-1,1):
        z=s*.356
        for t in (-1,1):
            barra(m,(.196*t,8.079,z),(2.057+t*.632,16.193,z),
                  'H221x175x11x13',arriba=(0,0,1))
        for i in range(6):
            def punto(i,t):
                return (2.057*i/6+t*(.196+.436*i/6),8.079+i*1.349,z)
            barra(m,punto(i,-1),punto(i+1,1),'caja82x82')
            barra(m,punto(i,1),punto(i+1,-1),'caja82x82')
    m.caja(1.351,2.735,16.086,16.203,-.453,.453)
    return m.objeto('Brazos de los apoyos exteriores',luz=.932)


def armadura():
    """Una directriz se repite en los dos vanos, con su articulación de clave."""
    m=Malla('fr-estructura')
    st=np.linspace(-S2,S2,33)
    # El intradós es un alma llena. La celosía une ambas platabandas.
    def p(s,z,despl):
        return (*arco_carpanel(s,despl),z)
    for z in (-.38,.38):
        arco=[p(s,z,-1.163) for s in st]
        m.extruir(perfil('H327x179x14x21')[0],arco,arriba=(0,0,1))
        arco=[p(s,z,-.18) for s in st]
        m.extruir(perfil('L131x12')[0],arco,arriba=(0,0,1))
        for i,(a,b) in enumerate(zip(st,st[1:])):
            barra(m,p(a,z,-1.144),p(b,z,-.167),'caja71x71',arriba=(0,0,1))
            barra(m,p(a,z,-.167),p(b,z,-1.144),'caja71x71',arriba=(0,0,1))
            if i%2==0:
                barra(m,p(a,z,-1.168),p(a,z,-.188),'caja88x99',arriba=(0,0,1))
    for j,s in enumerate(st):
        barra(m,p(s,-.457,-.194),p(s,.457,-.194),'caja123x102')
        if j%2==0:
            barra(m,p(s,-.459,-1.148),p(s,.459,-1.148),'caja123x102')
        if j:
            barra(m,p(st[j-1],-.336*(-1)**j,-1.144),p(s,.336*(-1)**j,-1.144),
                  'caja71x76')
    m.extruir(circulo(0,0,.268,18),[(L/2,25.434,-.618),(L/2,25.434,.618)])
    return m.objeto('Armadura carpanel y articulación en la clave',luz=.58)


def gajos():
    """Cubierta de 15 m, desplegada por bandas según la directriz real."""
    m=Malla('fr-estructura')
    st=np.r_[np.linspace(-S2,-CRISTAL,13)[:-1],np.linspace(-CRISTAL,CRISTAL,9)[:-1],
             np.linspace(CRISTAL,S2,13)]
    for s in st:
        x,y=arco_carpanel(s,-.116)
        m.caja(x-.048,x+.048,y-.12,y+.039,0.,15.,sin='-z +z')
    # Panel ondulado opaco y banda superior de placas traslúcidas.
    for a,b in zip(st,st[1:]):
        x0,y0=arco_carpanel(a)
        x1,y1=arco_carpanel(b)
        if abs((a+b)*.5)>CRISTAL:
            m.mat='fr-cubierta'
            m.cara([(x0,y0,0.),(x0,y0,15.),(x1,y1,15.),(x1,y1,0.)])
            m.mat='fr-techo'
            m.cara([(x0,y0-.063,0.),(x1,y1-.063,0.),
                    (x1,y1-.063,15.),(x0,y0-.063,15.)])
        else:
            m.mat='fr-vidrio'
            m.cara([(x0,y0,0.),(x0,y0,15.),(x1,y1,15.),(x1,y1,0.)])
    m.mat='fr-estructura'
    for z in np.arange(0.,14.999,1.25):
        directriz=[(*arco_carpanel(s,.046),z) for s in st[12:21]]
        m.extruir(rect(0,0,.042,.054),directriz,arriba=(0,0,1))
    for z in (2.5,5.,7.5,10.,12.5):
        directriz=[(*arco_carpanel(s,-.128),z) for s in st]
        m.extruir(rect(0,0,.083,.086),directriz,arriba=(0,0,1))
    # Vigas longitudinales de celosía detrás de los lucernarios. Pequeños
    # soportes suspendidos sostienen las lámparas y las pasarelas de limpieza.
    for t in (-1,1):
        for s in (t*CRISTAL,t*S2*.713):
            x,y=arco_carpanel(s,-.207)
            m.caja(x-.062,x+.062,y-.944,y-.831,0.,15.,sin='-z +z')
            for j in range(12):
                z=j*1.25
                barra(m,(x,y-.89,z),(x,y,z+1.25),'caja37x49')
                barra(m,(x,y,z),(x,y-.89,z+1.25),'caja37x49')
    # Linternón y pasarela de registro superior.
    for s in (-1,1):
        x=L*.5+s*2.174
        m.caja(x-.086,x+.086,26.374,27.008,0.,15.,sin='-z +z')
        m.caja(x-.083,x+.083,27.795,27.875,0.,15.,sin='-z +z')
        for z in np.arange(0,15,2.5):
            m.caja(x-.031,x+.031,26.947,27.856,z-.031,z+.031,sin='+y -y')
            barra(m,(x,26.998,z),(x,27.829,z+2.5),'caja26x29')
        x=L*.5+s*.541
        m.caja(x-.106,x+.106,26.476,27.33,0.,15.,sin='-z +z')
    m.mat='zinc'
    m.caja(L/2-1.728,L/2+1.728,27.271,27.413,0.,15.,sin='-z +z')
    m.mat='fr-hierro'
    for z in (3.751,11.25):
        m.torno([(.041,24.489),(.041,25.936)],L/2,z,n=7)
        m.torno([(.386,24.244),(.379,24.363),(.11,24.571)],L/2,z,n=12)
        m.mat='opalo'
        m.torno([(0.,24.223),(.343,24.246)],L/2,z,n=12)
        m.mat='fr-hierro'
    return m.objeto('Panel de cubierta y linternón',luz=.718)


def cortina():
    """Paño acristalado sobre la salida de los trenes, a 8,50 m de la vía."""
    m=Malla('fr-vidrio')
    pts=[arco_carpanel(s,.004) for s in np.linspace(-S2,S2,65)]
    a,b=pts[0][0],pts[-1][0]
    relieve(m,Polygon([(a,8.50),(b,8.50)]+pts[::-1]),0.)
    m.mat='fr-estructura'
    m.caja(a,b,8.5,8.755,-.273,.273)
    m.caja(a,b,9.284,9.402,-.268,.265)
    xs,ys=np.array(pts).T
    for j,x in enumerate(np.linspace(a,b,49)):
        y=np.interp(x,xs,ys)
        w=.096 if j%6==0 else .024
        m.caja(x-w,x+w,8.697,y,-w,w,sin='-y +y')
    for y in np.arange(10.06,26.359,1.374):
        x0=B+2.057 if y>26.5 else np.interp(y,ys[:33],xs[:33])
        m.caja(x0,L-x0,y-.024,y+.024,-.027,.029,sin='-x +x')
    for j in range(8):
        x=a+(b-a)*j/8
        dx=(b-a)/8
        barra(m,(x,8.681,-.13),(x+dx,16.091,-.13),'tubo29:5')
        barra(m,(x+dx,8.681,-.13),(x,16.091,-.13),'tubo29:5')
        m.caja(x-.106,x+.106,8.545,8.737,-.396,.396)
    return m.objeto('Cortina de vidrio de la embocadura',luz=.818)


def cubierta():
    with capa(nivel='P0',parte='base'):
        centrales=[]
        extremos=[]
        tramos=[]
        final=[]
        for i,z in enumerate(PAREJAS):
            izq,centro,der=postes_en(z)
            centrales.append((centro,0,z))
            extremos.extend([(izq,0,z),(der,0,z,180)])
            for a,b in ((izq,centro),(centro,der)):
                t=(a,0,z,0,((b-a)/L,1.,1.))
                tramos.append(t)
                if i==12:
                    final.append(t)
        repetir(apoyo_central(),centrales)
        repetir(soporte_lateral(),extremos)
        # Zócalo de granito entre el borde extremo del andén y el eje de carga.
        for s in (-1,1):
            F.losa(box(s*46.481,ZI,s*47.415,-21.35),0,1.031,
                   sup='fr-anden',inf=None,nombre='Acera lateral',luz=1.24)
    with capa(nivel='P0',parte='cover'):
        repetir(horquilla(),centrales)
        repetir(brazo_exterior(),extremos)
        repetir(armadura(),tramos)
        repetir(cortina(),final)
        piel=[]
        for i,z in enumerate(PAREJAS):
            izq,c,der=postes_en(z-7.5)
            for x0,x1 in ((izq,c),(c,der)):
                piel.append((x0,0,z-15,0,((x1-x0)/L,1.,1.)))
                if not i:
                    piel.append((x0,0,ZH,0,((x1-x0)/L,1.,(ZI-ZH)/15)))
        repetir(gajos(),piel)
        m=Malla('fr-estructura')
        for z0,z1 in zip([ZH]+PAREJAS[:-1],PAREJAS):
            a=postes_en(z0)
            b=postes_en(z1)
            for k,(x0,x1) in enumerate(zip(a,b)):
                if k==1:
                    bajos=[-2.079,2.079]
                elif k==0:
                    bajos=[-.019,2.079]
                else:
                    bajos=[-2.079,.019]
                # Vidrio de hombros junto a la horquilla y a las fachadas laterales.
                u,v=bajos
                m.mat='fr-vidrio'
                m.cara([(x0+u,16.266,z0),(x1+u,16.266,z1),
                        (x1+v,16.266,z1),(x0+v,16.266,z0)])
                m.mat='fr-estructura'
                for d in (u,v):
                    barra(m,(x0+d,16.177,z0),(x1+d,16.177,z1),'H286x166x12x19')
                    barra(m,(x0+d,15.118,z0),(x1+d,15.118,z1),'caja117x163')
                for i in range(12):
                    t=i/12
                    j=t+1/12
                    x=x0+(x1-x0)*t
                    z=z0+(z1-z0)*t
                    xx=x0+(x1-x0)*j
                    zz=z0+(z1-z0)*j
                    barra(m,(x+u,16.251,z),(x+v,16.251,z),'caja49x84')
                    for d in (u,v):
                        barra(m,(x+d,15.118,z),(xx+d,16.144,zz),'caja47x66')
                        barra(m,(x+d,16.144,z),(xx+d,15.118,zz),'caja47x66')
        m.objeto('Zunchos longitudinales de los extremos y el eje',luz=.691)
        m=Malla('fr-estructura')
        for z in PAREJAS[:12:2]:
            for s in (-1,1):
                m.caja(s*1.41-.155,s*1.41+.155,14.511,15.137,z+1.972,z+2.056)
                m.caja(s*1.41-.262,s*1.41+.262,14.446,14.571,z+1.732,z+2.266)
                m.mat='opalo'
                m.caja(s*1.41-.226,s*1.41+.226,14.423,14.447,z+1.774,z+2.226)
                m.mat='fr-estructura'
            luz_panel(0.,14.331,z+2.,3.439,.973,lm=23404,color=(1.,.839,.642),visible=False)
        m.objeto('Alumbrado de la horquilla',luz=.456)
        for z in PAREJAS[::2]:
            for x in (-L/2,L/2):
                luz_panel(x,24.119,z,8.,5.18,lm=65618,color=(1.,.839,.642),visible=False)


def farol():
    m=Malla('fr-hierro')
    for w,h,y in [(.313,.063,0.),(.278,.179,.063),(.312,.044,.242),
                  (.247,.073,.286),(.216,.042,.359),(.242,.033,.401)]:
        m.caja(-w,w,y,y+h,-w,w,.009,sin='-y')
    m.torno([(0.,.425),(.103,.425),(.074,.583),(.142,.665),(.265,.731)],n=8)
    for s in (-1,1):
        for t in (-1,1):
            barra(m,(s*.201,.712,t*.201),(s*.261,1.194,t*.261),'caja28x28')
            barra(m,(s*.033,.488,t*.033),(s*.182,.71,t*.182),'caja29x33')
        m.caja(-.265,.265,1.047,1.078,s*.243,s*.267)
        m.caja(s*.243,s*.267,1.047,1.078,-.265,.265)
        for u in (-.171,-.057,.057,.171):
            m.caja(u-.014,u+.014,1.08,1.173,s*.242,s*.268)
            m.caja(s*.242,s*.268,1.08,1.173,u-.014,u+.014)
    m.caja(-.311,.311,1.167,1.221,-.311,.311,.007)
    for i in range(4):
        a,b=i*math.pi/2+math.pi/4,(i+1)*math.pi/2+math.pi/4
        m.cara([(.478*math.cos(b),1.222,.478*math.sin(b)),
                (.478*math.cos(a),1.222,.478*math.sin(a)),(0,1.386,0)])
    m.torno([(.049,1.301),(.023,1.416),(.057,1.463),(0.,1.532)],n=10)
    m.mat='opalo'
    for s in (-1,1):
        m.cara([(-s*.198,.719,s*.198),(s*.198,.719,s*.198),
                (s*.257,1.161,s*.257),(-s*.257,1.161,s*.257)])
        m.cara([(s*.198,.719,s*.198),(s*.198,.719,-s*.198),
                (s*.257,1.161,-s*.257),(s*.257,1.161,s*.257)])
    return m.objeto('Farol de las toperas',luz=.829)


def parapeto():
    m=Malla('granito-liso')
    m.caja(-1.83,1.83,0,.421,-.351,.351,.019,sin='-y')
    m.mat='fr-rodapie'
    m.caja(-1.85,1.85,.414,.451,-.366,.366,.009)
    m.mat='fr-hierro'
    for j in range(28):
        x=-1.751+j*3.502/27
        m.caja(x-.012,x+.012,.451,.877,-.019,.019,sin='-y')
        if j%2==0:
            O.voluta(m,x+.068,.786,0.,.057,n=9,calibre=.016)
    for y in (.491,.69,.894):
        m.caja(-1.83,1.83,y-.014,y+.014,-.028,.028)
    return m.objeto('Pretil con verja de hierro',luz=1.49)


def numero_via(m,numero,x,y,z,w=.806,h=.862,letra=False):
    m.mat='fr-estructura'
    m.caja(x-w/2,x+w/2,y,y+h,z-.063,z+.063,.009)
    for s in (1,-1):
        m.mat='tipografia'
        m.caja(x-w/2+.033,x+w/2-.033,y+.029,y+h-.026,z+s*.063,z+s*.067)
        m.mat='fr-hierro'
        tamaño=h*(.513 if len(numero)>1 or letra else .607)
        F.texto(m,numero,x,y+(h-tamaño)*(.741 if letra else .5),z+s*.073,
                tamaño,giro=0 if s==1 else 180,fino=True)
        if letra:
            F.texto(m,'SECTOR',x,y+h*.133,z+s*.074,.094,giro=0 if s==1 else 180,
                    fino=True,resolucion=1)


def soporte_via():
    m=Malla('fr-crema')
    m.caja(-.196,.196,0,.148,-.186,.186,.016)
    m.caja(-.077,.077,.148,4.868,-.074,.074,.009,sin='-y')
    m.caja(-.123,2.351,3.951,4.059,-.074,.076,.008)
    m.mat='fr-estructura'
    barra(m,(0,4.729,0),(2.279,4.054,0),'tubo21:5')
    for x in (1.102,1.651):
        m.caja(x-.015,x+.015,2.622,3.951,-.029,.029)
    return m.objeto('Soporte de indicador en cabecera',luz=.788)


def via():
    F.patio('P0')
    F.via('P0',simple=False)
    F.andenes('P0','fr-anden','granito-liso',ancho=.873,marca=False,tactil='fr-verde')
    F.cabecera('P0',-148.3,'fr-anden',x0=-46.478,x1=46.478)
    with capa(nivel='P0',parte='rails'):
        # La continuidad de la línea aérea se resuelve en la nave con las
        # suspensiones al arco. Los pórticos con postes quedan en el exterior.
        def apoyos(z,xs):
            if z<=ZZ:
                return []
            opciones=[-44.37,-29.9,-14.4,.45,15.45,30.95,44.362]
            return [x for x in opciones if xs[0]-5.5<x<xs[-1]+5.5]
        F.catenaria('P0',paso=45.,origen=PAREJAS[0],alto=5.77,celosia=False,
                    simple=False,apoyos=apoyos)
        m=Malla('fr-estructura')
        for z in PAREJAS[::3]:
            for x in (-40.3,-29.9,-14.4,-5.854,5.854,15.45,30.95,41.):
                x0,y0=min((arco_carpanel(s,-1.15) for s in np.linspace(-S2,S2,101)),
                          key=lambda p:abs(p[0]-abs(x)))
                barra(m,(x,5.812,z),(math.copysign(x0,x),y0,z),'tubo21:5')
        m.objeto('Suspensión de catenaria',luz=0.)
        # La protección de las toperas alterna peanas de granito y faroles.
        faroles=[]
        verjas=[]
        soportes=[]
        numeros=Malla()
        bancos=Malla('fr-rodapie')
        guiado=Malla('fr-verde')
        for j,t in enumerate(sorted(E.vias.values(),key=lambda t:t['x'])):
            s=-1 if j%2==0 else 1
            x=t['x']
            z=t['z0']-1.618
            faroles.append((x+s*1.436,.457,z))
            verjas.append((x,0,z))
            if j%2==0:
                luz_foco(x+s*1.436,1.312,z-.387,lm=585,color=(1.,.809,.481),
                         tipo='punto',radio=.182)
            # Indicadores en voladizo hacia cada andén. La línea de carteles
            # queda tras la topera y libera el gálibo de los doce trenes.
            xm=x+s*2.347
            zp=t['z0']+3.954
            soportes.append((xm,0,zp,0 if s==1 else 180))
            px=xm+s*1.383
            numero_via(numeros,str(t['n']),px,3.066,zp,w=.817)
            objeto('monitor-colgado','P0',px,2.843,zp,180,uso='anden',via=t['n'])
        repetir(parapeto(),verjas)
        repetir(farol(),faroles)
        repetir(soporte_via(),soportes)
        for a in E.andenes:
            x=a['x']
            z0,z1=a['z']-a['d']/2,a['z']+a['d']/2
            # Bandas guía de bastones: color grafito sobre el granito claro.
            for s in (-1,1):
                u=x+s*(a['w']/2-1.013)
                for k in range(5):
                    guiado.caja(u+k*.041-.009,u+k*.041+.009,.003,.009,z0+.033,z1-.018,
                                sin='-y -z +z')
            # Bancadas de granito con perfil de T baja, como las de la cabecera.
            if len(a['tracks'])==2:
                for s in (-1,1):
                    xx=x+s*1.497
                    zz=z0+4.719
                    bancos.caja(xx-.259,xx+.259,.359,.444,zz-1.952,zz+1.952,.017)
                    bancos.caja(xx-.067,xx+.067,0,.388,zz-1.692,zz+1.692,.009)
                objeto('papelera','P0',x+2.068,0,z0+1.431)
            for i,z in enumerate(np.linspace(z0+34,z1-13,3 if a['d']<280 else 4)):
                if abs(x)<2 and min(abs(q-z) for q in PAREJAS)<1.618:
                    z-=3.11
                if z>ZZ and min(abs(z-q) for q in np.arange(ZZ+45,241,45))<2.6:
                    z-=3.8
                numeros.mat='fr-estructura'
                numeros.caja(x-.099,x+.099,0.,3.438,z-.096,z+.096,.009)
                numeros.caja(x-.133,x+.133,0.,.085,z-.134,z+.134,.011)
                numero_via(numeros,chr(65+i),x,2.701,z,.668,.761,True)
                for v in a['tracks']:
                    eje_via=E.vias[str(v)]['x']
                    s=1 if eje_via>x else -1
                    numero_via(numeros,str(v),x+s*.736,2.701,z,.798,.761)
                if z<z1-12. and a['w']>4.5:
                    objeto('banco-anden','P0',x+.317,0.,z+4.16,90)
                    objeto('banco-anden','P0',x-.317,0.,z+4.16,-90)
                    objeto('papelera','P0',x+.081,0.,z+5.73)
        bancos.objeto('Bancadas en piedra oscura',luz=1.516)
        numeros.objeto('Vías y sectores de andén',luz=.676)
        guiado.objeto('Bandas de encaminamiento',luz=0.)
        J.panel('P0',-10.36,5.143,-149.473,ancho=5.75,giro=0,uso='llegadas',suelo=0.)
        J.panel('P0',8.414,5.143,-149.473,ancho=5.75,giro=180,uso='salidas',suelo=0.)


def planta_arcada():
    """Un hueco de la primera banda, visto por el viajero en los andenes."""
    m=Malla('fr-crema')
    for s in (-1,1):
        m.caja(s*1.127,s*1.288,0.,4.016,-.009,.193,.009,sin='-y -z')
        m.caja(s*1.271,s*1.47,0.,4.242,-.025,.148,.01,sin='-y -z')
        m.caja(s*1.248,s*1.509,4.117,4.339,-.024,.192,.019,sin='-z')
        m.caja(s*1.25,s*1.491,0.,1.029,.056,.213,.018,sin='-y -z')
    for y,h,d,w in ((3.859,.198,.216,1.335),(4.057,.234,.163,1.324),
                    (4.288,.097,.241,1.531),(4.388,.151,.093,1.474)):
        m.caja(-w,w,y,y+h,-.074,d,.015,sin='-z')
    m.mat='fr-sombra'
    relieve(m,Polygon(medio(0,5.064,1.272,1.251,18)),.009)
    m.mat='fr-crema'
    O.anillo(m,0,5.064,.084,1.313,.128,.176,0,math.pi,n=18)
    O.anillo(m,0,5.064,.197,1.381,.046,.039,0,math.pi,n=18)
    m.caja(-1.431,1.431,4.968,5.088,-.131,.17,.009,sin='-z')
    m.mat='fr-hierro'
    for k in range(1,8):
        t=k*math.pi/8
        barra(m,(0,5.068,.022),(math.cos(t)*1.263,5.064+math.sin(t)*1.263,.02),
              'caja28x32',arriba=(0,0,1))
    # Ionicismo de la nave. El pilar se coloca únicamente en el lado derecho
    # de la pieza para que las arcadas contiguas compartan capitel.
    m.mat='fr-rodapie'
    m.caja(2.093,2.907,0,1.08,-.126,.294,.015,sin='-y -z')
    m.mat='fr-crema'
    m.caja(2.163,2.837,1.08,6.795,-.107,.249,.018,sin='-z -y +y')
    for y,w,d,h in [(1.076,.381,.317,.104),(1.18,.356,.261,.115),
                    (6.669,.413,.321,.117),(6.786,.387,.271,.264),
                    (7.05,.44,.348,.156)]:
        m.caja(2.5-w,2.5+w,y,y+h,-.025,d,.009,sin='-z')
    for s in (-1,1):
        O.voluta(m,2.5+s*.282,6.912,.353,.145,angulo=-90,sentido=s,n=11,calibre=.055)
    return m.objeto('Arcada de las galerías',luz=1.739)


def galeria():
    """Segundo orden con balaustrada continua y ventanas de medio punto."""
    m=Malla('fr-crema')
    for y,h,d in ((7.192,.153,.416),(7.346,.349,.177),(7.695,.149,.271),
                  (7.844,.419,.406),(8.263,.143,.511),(8.406,.165,.413),
                  (9.312,.121,.394),(14.539,.163,.154),(14.72,.173,.238),
                  (15.115,.245,.47),(15.36,.204,.593),(15.564,.153,.532)):
        m.caja(-2.499,2.499,y,y+h,-.025,d,.012,sin='-z -x +x')
    for x in np.linspace(-2.281,2.281,17):
        m.caja(x-.056,x+.056,14.861,15.129,.039,.423,sin='-z +y')
    for x in np.linspace(-1.926,1.926,12):
        # Balaustres torneados en el antepecho del corredor.
        m.torno([(.101,8.562),(.113,8.698),(.068,8.745),(.091,8.89),
                 (.056,9.096),(.063,9.231),(.108,9.284),(.103,9.332)],x,.249,n=6)
    for x in (-2.237,2.237):
        m.caja(x-.146,x+.146,8.536,9.33,.007,.381,.008,sin='-z +y -y')
    p=Polygon([(-1.913,8.591),(1.913,8.591)]+medio(0,11.616,1.913,n=22))
    m.mat='fr-sombra'
    relieve(m,p,.006)
    m.mat='fr-crema'
    for x in (-1.953,-1.092,0.,1.092,1.953):
        w=.072 if x==0. else .114
        y=11.643+math.sqrt(max(0.,1.913**2-x*x))
        m.caja(x-w,x+w,8.576,y,.009,.166,sin='-y +y -z')
    O.anillo(m,0,11.616,.106,1.974,.137,.219,0,math.pi,n=22)
    O.anillo(m,0,11.616,.147,2.079,.062,.105,0,math.pi,n=22)
    m.caja(-.139,.139,13.445,13.966,.052,.247,.011)
    m.mat='fr-arena'
    for x in (-.512,.512):
        m.caja(x-.029,x+.029,8.631,13.457,.036,.091,sin='-y +y -z')
    for y in (10.286,11.914,12.258):
        m.caja(-1.804,1.804,y-.023,y+.023,.037,.096,sin='-z -x +x')
    return m.objeto('Arcos y balaustrada de la galería alta',luz=1.279)


def carpinteria():
    m=Malla('fr-sombra')
    m.caja(-1.123,1.123,.013,3.913,-.035,-.028,sin='-z')
    m.mat='fr-estructura'
    for x in (-1.082,1.082,-.043,.043):
        m.caja(x-.032,x+.032,.006,3.881,-.042,.067,sin='-z -y +y')
    for y in (.072,.383,.988,2.835,3.822):
        m.caja(-1.12,1.12,y-.039,y+.039,-.041,.067,sin='-x +x -z')
    m.mat='fr-bronce'
    for x in (-.146,.146):
        m.caja(x-.017,x+.017,.901,1.211,.064,.125,.006)
    return m.objeto('Puerta acristalada de los locales',luz=.93)


def portada_nave():
    """Puerta mayor de cada nave y los dos óculos que la flanquean."""
    m=Malla('fr-moldura')
    for s in (-1,1):
        m.caja(s*2.345,s*2.512,0.,4.209,-.181,.194,.012,sin='-z -y')
        m.caja(s*2.294,s*2.616,4.161,4.355,-.03,.319,.018,sin='-z')
        m.caja(s*2.282,s*2.569,0.,1.013,-.012,.284,.012,sin='-z -y')
        m.mat='fr-hierro'
        O.disco(m,s*3.679,5.15,.016,.411,n=24)
        m.mat='fr-moldura'
        O.anillo(m,s*3.679,5.15,.077,.496,.13,.173,n=24)
    m.caja(-2.408,2.408,4.112,4.269,-.146,.264,.017)
    p=Polygon(medio(0,4.243,2.329,n=28))
    m.mat='fr-vidrio'
    relieve(m,p,-.071)
    m.mat='fr-crema'
    O.anillo(m,0,4.243,.17,2.401,.146,.204,0,math.pi,n=28)
    O.anillo(m,0,4.243,.207,2.491,.058,.176,0,math.pi,n=28)
    m.mat='fr-hierro'
    rejado(m,p,.01,.452,'caja33x44')
    return m.objeto('Arco de paso al trasvestíbulo',luz=2.4)


def bloque_testero():
    """Paramento del testero perpendicular a los ejes, bajo la doble bóveda."""
    m=Malla('fr-yeso')
    aberturas=[]
    for x in (-23.692,0.,23.692):
        aberturas.append(box(x-2.352,-.01,x+2.352,4.124))
        aberturas.append(Polygon(medio(x,4.243,2.31,n=28)))
    abiertos=(-37.5,-17.5,-7.5,7.5,17.5,37.5)
    aberturas.extend(box(x-1.153,-.01,x+1.153,3.918) for x in abiertos)
    relieve(m,box(-XA,0,XA,7.216).difference(unary_union(aberturas)),-.751,0.)
    m.mat='fr-rodapie'
    relieve(m,box(-XA,0,XA,1.024).difference(unary_union(aberturas)),0.,.024)
    m.objeto('Cabecera a los andenes',luz=2.776)
    repetir(portada_nave(),[(x,0.,0.) for x in (-23.692,0.,23.692)])
    return abiertos


def fronton_nave():
    m=Malla('fr-yeso')
    puntos=[arco_carpanel(s,-.11) for s in np.linspace(-S2,S2,49)]
    # Alzado bajo el arco, hueco real para que la luz atraviese la vidriera.
    pol=Polygon([(0.,15.952),(L,15.952),(L,16.199),*puntos[::-1],(0.,16.199)])
    centro=L*.5
    hueco=box(centro-5.676,16.228,centro+5.676,23.431)
    relieve(m,pol.difference(hueco),-.514,0.)
    m.mat='fr-vitral'
    relieve(m,hueco,-.23)
    m.mat='fr-bronce'
    for i,x in enumerate(np.linspace(-5.643,5.643,13)):
        w=.086 if i in (0,12) else .043
        m.caja(centro+x-w,centro+x+w,16.217,23.411,-.252,-.136,sin='-y +y')
    for y in np.linspace(16.582,23.163,13):
        m.caja(centro-5.662,centro+5.662,y-.044,y+.044,-.241,-.154,sin='-x +x')
    for s in (-1,1):
        for y in np.arange(16.643,23.227,.498):
            O.voluta(m,centro+s*5.342,y,-.066,.234,calibre=.039,n=12,sentido=s)
        m.mat='fr-crema'
        m.caja(centro+s*5.646,centro+s*6.113,16.035,23.794,-.047,.203,.014)
        m.caja(centro+s*6.103,centro+s*6.208,16.125,23.934,-.047,.107,.008)
        c=[(centro+s*7.978,17.307,.073),(centro+s*18.116,17.307,.073),
           (centro+s*18.116,17.514,.073)]
        for x,y in reversed(puntos):
            if 7.942<x-centro<18.112:
                c.append((centro+s*(x-centro),y-1.673,.073))
        m.extruir(rect(0,0,.131,.147),c,arriba=(0,0,1),cerrado=True)
        m.mat='fr-bronce'
    m.mat='fr-crema'
    m.caja(centro-6.208,centro+6.208,23.386,23.865,-.106,.198,.013)
    m.caja(0,L,15.763,16.176,-.083,.507,.018,sin='-z')
    # Zócalo del reloj engastado en el ventanal, visible desde el tren.
    m.caja(centro-1.724,centro+1.724,16.128,18.212,-.111,.449,.018)
    relieve(m,Polygon(medio(centro,18.184,1.883,n=28)),0.,.457)
    O.anillo(m,centro,18.229,.486,1.844,.121,.239,0,math.pi,n=28)
    return m.objeto('Testero con vidrio ámbar y ménsula de reloj',luz=1.56)


def exterior_ala():
    m=Malla('fr-piedra')
    m.caja(-2.5,2.5,0.,16.419,-.326,0.,sin='-y -x +x')
    m.mat='fr-rodapie'
    m.caja(-2.5,2.5,-.682,1.487,-.036,.043,sin='-z -x +x')
    m.mat='fr-sombra'
    p=Polygon([(1.006,1.644)]+medio(0,4.683,1.006,n=18)+[(-1.006,1.644)])
    relieve(m,p,.009)
    m.caja(-.876,.876,8.111,11.837,.004,.021,sin='-z')
    m.caja(-.617,.617,13.411,15.241,.004,.021,sin='-z')
    m.mat='fr-crema'
    O.anillo(m,0,4.683,.079,1.123,.144,.171,0,math.pi,n=20)
    for s in (-1,1):
        m.caja(s*1.07,s*1.189,1.567,4.683,.003,.149,sin='-z -y +y')
        m.caja(s*.911,s*1.047,8.045,11.859,.012,.124,sin='-z -y +y')
    m.caja(-.042,.042,8.081,11.866,.008,.075,sin='-z -y +y')
    for y in (7.699,10.856,11.843,13.363,15.29):
        w=1.09 if y<12 else .74
        m.caja(-w,w,y,y+.136,.017,.155,sin='-z')
    for y,h,d in ((6.238,.131,.137),(6.418,.24,.29),(12.641,.121,.136),
                  (15.768,.312,.383),(16.081,.181,.476),(16.266,.162,.297)):
        m.caja(-2.5,2.5,y,y+h,.002,d,sin='-x +x -z')
    m.mat='fr-hierro'
    for x in np.linspace(-.928,.928,12):
        h=4.683+math.sqrt(1.006**2-x*x)
        m.caja(x-.016,x+.016,1.635,h,.017,.064,sin='-y +y')
    return m.objeto('Paño de las alas exteriores',luz=1.47)


def galibo_final():
    """Cierre elevado sobre la parte de los andenes que rebasa las alas."""
    m=Malla('fr-estructura')
    m.caja(-7.496,7.496,8.513,9.022,-.233,.267)
    m.caja(-7.496,7.496,15.739,16.237,-.203,.239)
    for j,x in enumerate(np.linspace(-7.499,7.499,21)):
        w=.113 if j%5==0 else .026
        m.caja(x-w,x+w,8.951,15.789,-w,w,sin='-y +y')
    for y in np.linspace(9.815,15.121,6):
        m.caja(-7.5,7.5,y-.027,y+.027,-.036,.037,sin='-x +x')
    m.mat='fr-vidrio'
    m.cara([(-7.5,9.,0.),(7.5,9.,0.),(7.5,15.799,0.),(-7.5,15.799,0.)])
    m.mat='fr-techo'
    m.cara([(-7.5,8.57,.196),(-7.5,7.879,3.426),(7.5,7.879,3.426),(7.5,8.57,.196)])
    return m.objeto('Paño de cierre tras las alas',luz=.932)


def alas():
    arcadas=[]
    acristaladas=[]
    altas=[]
    exteriores=[]
    cierres=[]
    # El acceso a las vías es oblicuo respecto al cuerpo de las cúpulas.
    with capa(nivel='P0',parte='base'):
        with marco(0,ZH):
            abiertos=bloque_testero()
            with capa(parte='cover'):
                m=Malla('fr-yeso')
                m.caja(-XA,XA,7.205,16.117,-.687,0.,sin='-y +y')
                m.objeto('Galería de cabecera',luz=2.)
                repetir(fronton_nave(),[(x,0,0) for x in (-L,0.)])
                for x in (-L/2,L/2):
                    J.reloj('P0',x,18.169,.558,1.379,aro='fr-estructura',
                            fondo='tipografia',numerado=True)
        for x in np.arange(-42.5,43.,5.):
            altas.append((x,0.,ZH))
            if abs(x)<4.965 or abs(abs(x)-23.692)<3.86:
                continue
            arcadas.append((x,0.,ZH))
            if x not in abiertos:
                acristaladas.append((x,0.,ZH+.069))
        for s,n in ((-1,26),(1,27)):
            inicio=ZH+.555
            fin=inicio+n*5.
            g=-90*s
            # Los aseos se ubican en el acceso público de la tercera crujía del
            # ala del parque. Se representa el frente de viajeros, sin trastienda.
            with marco(s*XA,(fin+inicio)/2,g):
                w=(fin-inicio)*.5
                paño=box(-w,0,w,7.214)
                if s==1:
                    centro=-141.35-(fin+inicio)/2
                    paño=paño.difference(box(centro-1.121,-.01,centro+1.121,3.916))
                m=Malla('fr-yeso')
                relieve(m,paño,-.58,0.)
                m.objeto('Planta baja de las alas',luz=2.181)
                with capa(parte='cover'):
                    caja(0,7.208,-.29,w*2,9.027,.58,material='fr-yeso',luz=1.67)
            F.losa(box(s*XA,ZH,s*61.068,fin),0,1.029,sup='fr-anden',inf=None,
                   nombre='Galería de servicio')
            caja(s*(XA+61.068)/2,0.,fin,(61.068-XA),16.208,.366,material='fr-piedra',luz=1.409)
            for i in range(n):
                z=inicio+2.5+i*5.
                arcadas.append((s*XA,0,z,g))
                altas.append((s*XA,0,z,g))
                exteriores.append((s*61.068,0,z,-g))
                if not (s==1 and i==2):
                    acristaladas.append((s*(XA-.065),0,z,g))
            for z0,z1 in zip([fin]+[q for q in PAREJAS if q>fin],
                             [q for q in PAREJAS if q>fin]):
                a=postes_en(z0)[1+s]
                b=postes_en(z1)[1+s]
                ang=math.degrees(math.atan2(b-a,z1-z0))
                cierres.append(((a+b)/2,0.,(z0+z1)/2,-g+ang,
                                (math.hypot(b-a,z1-z0)/15,1.,1.)))
            with capa(parte='cover'):
                F.losa(box(s*XA,ZH,s*61.068,fin),16.217,.313,sup='zinc',inf='fr-yeso',
                       nombre='Azotea del ala')
            # Cierre angular del cuerpo entre la portada y los andenes.
            a,b=eje(s*XMAX,Z1),(s*61.068,ZH)
            muro(a,b,0.,7.219,.523,material='fr-piedra',luz=1.8)
            with capa(parte='cover'):
                muro(a,b,7.216,16.27,.523,material='fr-piedra',luz=1.351)
        repetir(planta_arcada(),arcadas)
        repetir(carpinteria(),acristaladas)
        repetir(exterior_ala(),exteriores)
        with capa(parte='cover'):
            repetir(galeria(),altas)
            repetir(galibo_final(),cierres)
            F.losa(Polygon([eje(-XMAX,Z1),eje(XMAX,Z1),(61.081,ZH),(-61.081,ZH)]),
                   16.233,.352,sup='fr-baldosin',inf='fr-yeso',nombre='Azotea del trasvestíbulo')
            paso=Polygon([eje(-XH,Z1),eje(XH,Z1),(XA,ZH),(-XA,ZH)])
            F.losa(paso,6.839,.337,sup='fr-piedra',inf='fr-yeso',
                   nombre='Techo del trasvestíbulo',luz=2.067)
            for x in np.linspace(-35.,35.,10):
                luminaria(x,6.494,-160.999,w=1.929,d=.247,lm=5151)
    with capa(nivel='P0',parte='services'):
        # Cierres en torno al paso controlado. Las baterías de tornos las
        # posiciona el visor en el rectángulo fijado por el plano del juego.
        for x0,x1 in ((-39.621,-12.568),(10.565,38.294)):
            barandilla_vidrio([(x0,0.,-158.35),(x1,0.,-158.35)],alto=1.334,luz=.3)
        J.placa('Andanes   ·   Andenes',-.722,3.256,-158.35,6.432,.672,180,techo=6.495)
        J.placa('Sortida   ·   Salida',-.722,3.256,-158.221,6.432,.672,0,techo=6.495)
        J.placa('WC',47.208,3.129,-141.35,1.456,.482,-90)
        m=Malla('fr-yeso')
        m.caja(50.794,51.064,0,3.987,-144.013,-138.641)
        m.caja(47.881,50.938,0,3.987,-144.013,-143.781)
        m.caja(47.881,50.938,0,3.987,-138.877,-138.641)
        m.objeto('Vestíbulo de aseos',luz=1.636)
        J.placa('Serveis',50.742,1.759,-141.35,1.374,.376,-90)



def citas():
    J.referencia('portada', 'La fachada desde la avenida', (-53.4191, 1.614, -225.3599),
                 (-9.789, 7.867, -190.1476), 37.0, 'File:Barcelona_Estacio_França_-_2009-11-24_2_-_JT_Curses.jpg', 'i30')
    J.referencia('marquesina', 'Las tres marquesinas de entrada', (4.0276, 1.68, -205.5454),
                 (2.4879, 4.409, -188.3347), 39.0, 'File:Barcelona_Estación_de_Francia_(49330028407).jpg', 'i55')
    J.referencia('torre', 'Torreón y ala del parque', (77.112, 2.38, -141.24),
                 (54.13, 9.443, -154.81), 42.0, 'File:04_Estació_de_França,_façana_sud.JPG', 'i5')
    J.referencia('vestibulo', 'Vestíbulo hacia la salida de la ciudad', (-28.7048, 1.627, -181.4273),
                 (11.5361, 10.293, -175.6923), 53.0, 'File:Estació_de_França_(28427803423).jpg', '0i36', luces=True)
    J.referencia('restaurante', 'Reloj sobre la entrada al restaurante', (-10.0325, 1.57, -178.7984),
                 (-29.6483, 6.608, -181.6849), 54.0, 'File:Estacio_de_França_vestibul_-_Barcelona_-_1_-_IngolfBLN.jpg', '0i30', luces=True)
    J.referencia('reloj', 'Reloj de la salida', (26.2852, 2.083, -173.4395),
                 (33.1158, 5.458, -172.4147), 36.0, 'File:27_Estació_de_França,_detall_del_vestíbul.JPG', '0i9', luces=True)
    J.referencia('billetes', 'Entrada a los andenes', (3.1669, 1.517, -182.9659),
                 (0.7586, 3.669, -168.074), 35.0, 'File:Barcelona_La_Ribera_69_(8276469177).jpg', '0i24', luces=True)
    J.referencia('estrella', 'Solado de la sala', (9.6051, 1.918, -183.0149),
                 (2.0382, 1.386, -176.9108), 48.0, 'File:Estació_de_França_(Barcelona)_0008_Floor.JPG', '0i45', luces=True)
    J.referencia('cupula', 'Corona y vidriera de la linterna', (1.7536, 1.61, -177.0509),
                 (1.7366, 14.16, -176.9352), 45.0, 'File:26_Estació_de_França_(Barcelona),_llum_del_vestíbul.jpg', '0i6', luces=True)
    J.referencia('lamparas', 'Arcos y cúpulas de yesería', (21.2238, 2.151, -174.4447),
                 (28.7165, 13.83, -173.0987), 59.0, 'File:07_Estació_de_França.jpg', '0i0', luces=True)
    J.referencia('cafe', 'Antiguo restaurante', (-32.6208, 1.589, -178.8467),
                 (-50.7068, 2.939, -186.2876), 45.0, 'File:GareBarceloneFranca2016_03.jpg', 'i80', luces=True)
    J.referencia('cabecera', 'La cabecera de los andenes', (-12.736, 1.747, -121.763),
                 (13.061, 8.527, -154.337), 49.0, 'File:Estació_de_França_(Barcelona)_0012.JPG', '1i132', luces=True)
    J.referencia('via', 'Pies articulados del andén central', (0.373, 1.593, -149.337),
                 (0.116, 5.377, -134.07), 49.0, 'File:Vias_8_y_9.jpg', '1i228', luces=True)
    J.referencia('luneta', 'Vidrieras del reloj de la nave', (18.371, 3.618, -134.205),
                 (23.644, 17.963, -154.121), 35.0, 'File:01_Estació_de_França.jpg', '1i0', luces=True)
    J.referencia('arcos', 'Las dos naves de la estación', (-9.562, 1.686, -153.629),
                 (-6.191, 8.432, -104.982), 53.0, 'File:Barcelona_-_Estació_de_França_(7495527100).jpg', '1i36', luces=True)
    J.referencia('tren', 'Alzado del ala lateral', (19.348, 1.68, -78.588),
                 (47.504, 4.663, -62.427), 43.0, 'File:Estacio_de_francia_august_2011_5.jpg', '1i120', luces=True)
    J.referencia('hierro', 'Rótulas y celosía en Y', (9.925, 1.742, -99.312),
                 (20.795, 18.028, -76.416), 52.0, 'File:Estació_de_França,_La_Ribera,_Barcelona_(2).jpg', '1i156', luces=True)
    J.referencia('vidriera', 'Cierre de la nave', (58.913, 3.166, 87.288),
                 (27.834, 13.816, 35.863), 37.0, 'File:258_Estació_de_França_(Barcelona),_des_del_pg._de_Circumval·lació.jpg', 'i15')
    laminas=('https://upcommons.upc.edu/server/api/core/bitstreams/'
             '42a6a0b3-730d-43d9-9a4a-57e7e153d767/content')
    memoria=('https://upcommons.upc.edu/server/api/core/bitstreams/'
             'e9ff92ea-f05f-4243-ab06-bff93d6f3a56/content')
    J.cotas([
        ('Altura de los torreones',23.25,23.25),
        ('Basamento',7.36,7.36),
        ('Cuerpo sobre el basamento',12.22,19.58-7.36),
        ('Friso superior del torreón',3.67,23.25-19.58),
        ('Cota de cubierta en las torres',21.8,21.8),
        ('Separación de los centros de las cúpulas',22.24,XC[2]-XC[1],
         'Láminas 4.05 y 4.07. Cadena de cotas 15,54 + 6,70.'),
        ('Fondo entre paramentos en el vestíbulo',18.31,Z1-Z0),
        ('Ancho exterior de la arcada',16.76,R*2),
        ('Ancho entre jambas de la cancela',13.83,6.915*2),
        ('Hoja central de la cancela',7.25,3.625*2),
        ('Hoja lateral de la cancela',3.29,6.915-3.625),
        ('Jamba de la arcada',1.47,R-6.915),
        ('Altura del cuerpo inferior de la cancela',3.77,3.77),
        ('Altura de la cancela con montante',5.48,5.48),
        ('Altura de ménsula de la marquesina',1.48,6.96-5.48),
        ('Zócalo de las pilastras del vestíbulo',.45,.45),
        ('Capitel de bronce del vestíbulo',.66,5.407-4.747)],
        laminas,
        'H. Gascó, UPC. Memoria gráfica del levantamiento, láminas 3.04, 4.05, 5.05 y 5.07.')
    J.cotas([
        ('Longitud de fachada',123.82,2*XMAX),
        ('Longitud del gran vestíbulo',63.50,2*XH),
        ('Altura del vestíbulo hasta la linterna',19.1,YT),
        ('Anchura del salón restaurante original',16.,16.),
        ('Altura libre de los artesones del restaurante',8.2,8.2),
        ('Ancho del mural de la galería norte',7.70,7.70),
        ('Altura del mural de la galería norte',3.30,3.3),
        ('Diámetro de la corona de luz',6.,6.),
        ('Cota de las coronas de luz',13.,13.),
        ('Longitud de la nave de andenes',195.,ZZ-ZI),
        ('Paso entre las seis primeras armaduras',15.,PAREJAS[1]-PAREJAS[0]),
        ('Seminave entre ejes de apoyos del tramo recto',47.548,L),
        ('Distancia interior entre alas',94.9,XA*2),
        ('Cota de arranque del arco',16.2,arco_carpanel(S2)[1]),
        ('Cota de coronación del arco',26.5,arco_carpanel(0.)[1]),
        ('Borde inferior de la cortina de vidrio',8.50,8.5)],
        memoria,
        'H. Gascó, UPC. Memoria histórica, edificio de viajeros, cubierta del patio '
        'de andenes y reforma del conjunto. Las magnitudes son nominales.')
    E.notas.extend([
        'La planta de la avenida y el trasvestíbulo oblicuo se basan en el levantamiento '
        'de Héctor Gascó de 2010. Las láminas 2.02, 4.18–20, 4.26 y 4.28 dan el trazado '
        'del vestíbulo de tres cúpulas, la distribución de puertas, el despiece de las '
        'estrellas de ocho puntas y los casetones de yeso. El ángulo de 8,4° se ha leído a escala.',
        'Se conservan los doce ejes y los siete andenes de la planta del juego. En los 95 m '
        'finales la curvatura de las vías reales se ha rectificado y la de los apoyos se ha '
        'reducido para respetar el recorrido de los trenes. Las trece armaduras, la horquilla '
        'central y los lucernarios se ajustan a las luces y alturas documentadas. La sección '
        'de los perfiles, las curvas intermedias y los nudos son interpretaciones visuales.',
        'Se representan el antiguo salón restaurante del lado sur y la galería norte. Las '
        'particiones, el mobiliario y el frente de los locales se aproximan a partir de las '
        'fotos enlazadas. Las plantas de oficinas y su circulación interior no se reproducen. '
        'Los montantes de hierro, capiteles, luminarias y vidrieras son recreaciones propias.'])


def modela():
    global E
    E=estacion('79400')
    E.singular=True
    F.materiales()
    J.materiales()
    materiales()
    if toca('pavimento'):
        pavimento()
    if toca('vestibulo'):
        vestibulo()
    if toca('cupulas'):
        cupulas()
    if toca('fachada'):
        fachada()
    if toca('restaurante'):
        restaurante()
    if toca('cubierta'):
        cubierta()
    if toca('via'):
        via()
    if toca('alas'):
        alas()
    O.agrupar_pequenos(540,20)
    citas()


if __name__ in ('estacion', '__main__'):
    modela()
