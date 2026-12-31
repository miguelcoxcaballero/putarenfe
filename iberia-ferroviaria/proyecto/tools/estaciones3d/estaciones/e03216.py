"""València Joaquín Sorolla · estación término de Almeida y Puchades.

La retícula de paraguas de 14 m sigue a IDOM y a la tesis de J. B. Font.
El perímetro de cada local y de la galería se lee de las veintiuna geometrías
de viajeros en la ficha. Las bandas de policarbonato absorben la diferencia
entre el paso de los apoyos y las cotas reales de las vías sobre cada isla.
"""
import math
import os
import sys
import numpy as np
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from taller_est import *
import ferroviaria as F
import viajeros as J
import ornamento as O
import jardineras as B

SOLO=set(filter(None,os.environ.get('SOLO','').split(',')))
XUIC=(-15.40,2.,20.)
DELTA=14.
Z0=-149.
ZM=-79.
ZF=75.
YH=14.
YA=8.
YG=7.
PENDIENTE=(YA-YH)/(ZM-Z0)
ANDENES=[Z0+DELTA*(j+.5) for j in range(16)]
VEST=[Z0-DELTA*(j+.5) for j in range(7)]
CORTA=(52.21,65.35)
VIGAS=[-206.+14*j for j in range(25)]


def toca(k):
    return not SOLO or k in SOLO


def materiales():
    B.materiales()
    for nombre,tono,w,d,rejunte in [
        ('js-losa',[.212,.221,.224],.787,.391,[.076,.068,.071]),
        ('js-anden',[.263,.269,.282],.789,.391,[.084,.071,.061]),
        ('js-borde',[.584,.565,.511],.891,.956,[.173,.157,.129]),
        ('js-porche',[.332,.351,.386],.775,.416,[.122,.132,.163]),
        ('js-rampa',[.089,.091,.092],.393,.395,[.083,.076,.063])]:
        material_propio(nombre,'granito-liso',color=tono,losa=[w,d],
            junta=.0046,rejunte=rejunte,tono_losa=.089,rug=[.212,.363])
    material_propio('js-estria','podotactil',color=[.778,.774,.729],losa=[.4,.4],
                   junta=.004,rug=[.34,.523])
    material_propio('js-botones','podotactil',color=[.719,.663,.54],
                   losa=[.4,.4],junta=.0034,rug=[.4,.55])
    for n,c,m,r in [
       ('js-blanco',[.84,.827,.774],.18,[.224,.437]),
       ('js-cerco',[.715,.736,.751],.35,[.186,.366]),
       ('js-plata',[.56,.576,.599],.661,[.189,.351]),
       ('js-aluminio',[.372,.398,.417],.76,[.211,.398]),
       ('js-junta',[.167,.183,.185],.62,[.324,.494]),
       ('js-marco',[.057,.069,.076],.625,[.203,.389]),
       ('js-negro',[.012,.013,.019],.374,[.263,.549]),
       ('js-rotulo',[.027,.087,.193],.231,[.221,.355]),
       ('js-menta',[.025,.271,.157],.088,[.218,.348]),
       ('js-llegadas',[.673,.044,.027],.07,[.229,.438]),
       ('js-horchata',[.934,.557,.039],.041,[.319,.479]),
       ('js-azahar',[.971,.129,.013],.07,[.211,.371]),
       ('js-granate',[.239,.034,.122],.12,[.19,.33]),
       ('js-laton',[.424,.338,.163],.655,[.201,.364]),
       ('js-marfil',[.862,.844,.77],.052,[.256,.43])]:
        material_propio(n,'acero-pintado',color=c,rug=r,metal=m)
    material_propio('js-poli','policarbonato',
        color=[.718,.777,.824],opacidad=.583,transmite=.644,
        media=[.589,.673,.726],rug=[.163,.375])
    material_propio('js-lucernario','policarbonato',color=[.865,.895,.942],
        opacidad=.39,transmite=.74,media=[.779,.832,.871],rug=[.192,.372])
    material_propio('js-vidrio','vidrio',
        color=[.472,.601,.668],opacidad=.215,transmite=.863,
        media=[.165,.212,.248],rug=[.042,.115])
    material_propio('js-vidrio-sol','vidrio',
        color=[.338,.438,.453],opacidad=.449,transmite=.531,
        media=[.106,.151,.185],rug=[.062,.172])
    material_propio('js-acanalada','chapa',color=[.128,.128,.116],
        metal=.63,rug=[.293,.501])
    material_propio('js-faldon','chapa',color=[.558,.579,.615],
        metal=.58,rug=[.337,.529])
    material_propio('js-panel','chapa',color=[.659,.668,.675],
        metal=.385,rug=[.283,.566])
    material_propio('js-cobre','chapa',color=[.184,.093,.069],
        metal=.47,rug=[.356,.514])
    material_propio('js-madera','madera',color=[.622,.332,.163],rug=[.218,.402])
    material_propio('js-cuero','pintura',color=[.736,.689,.582],rug=[.381,.577])
    material_propio('js-cuero-azul','pintura',color=[.052,.124,.236],rug=[.37,.517])
    material_propio('js-sala','techo-placa',color=[.806,.793,.729],
        losa=[1.573,.792],junta=.005,rejunte=[.53,.496,.462],rug=[.431,.632])
    material_propio('js-banda','pintura-vial',color=[.947,.671,.113])


def alto(z):
    return YH+PENDIENTE*max(0.,min(ZM-Z0,z-Z0))


def recinto(k):
    return Polygon(next(r['points'] for r in E.plano['rooms'] if r['osmWay']==1278930000+k))


def orientacion(a,b):
    # Tangente local +X a lo largo de la alineación. +Z da al peatón.
    x,z=a
    u,v=b
    return (x+u)*.5,(z+v)*.5,math.degrees(math.atan2(z-v,u-x)),math.hypot(u-x,v-z)


def chapa_inclinada(m,p,q,z0,z1,h,mat):
    m.mat=mat
    a,b=p
    u,v=q
    superior=[(a,b,z0),(a,b,z1),(u,v,z1),(u,v,z0)]
    m.cara(superior)
    if not h:
        return
    inferior=[(x,y-h,z) for x,y,z in superior]
    m.cara(inferior[::-1])
    for i,j in [(0,1),(1,2),(2,3),(3,0)]:
        m.cara([superior[i],inferior[i],inferior[j],superior[j]])


def paño(m,a,b,y0,y1,z,vidrio='js-vidrio',metal='js-plata',n=None,
         divisiones=0,ancho=.059,calado=.13,cara=1):
    if b<=a or y1<=y0:
        return
    m.mat=metal
    if n is None:
        n=max(1,round((b-a)/1.49))
    for x in np.linspace(a,b,n+1):
        m.caja(x-ancho*.5,x+ancho*.5,y0,y1,z-calado*.5,z+calado*.5,sin='-y +y')
    for y in np.linspace(y0,y1,divisiones+2):
        m.caja(a,b,y-.024,y+.024,z-calado*.403,z+calado*.403,sin='-x +x')
    if vidrio:
        m.mat=vidrio
        m.cara([(a,y0,z),(b,y0,z),(b,y1,z),(a,y1,z)][::cara])


def franjas(puntos,ancho=.431):
    pol=unary_union([LineString(r).buffer(ancho*.5,cap_style=2,join_style=2)
                     for r in puntos if len(r)>1])
    F.pavimento(pol,.006,'js-estria','Guía táctil de las circulaciones',luz=.57)
    m=Malla('js-marfil')
    for r in puntos:
        for a,b in zip(r,r[1:]):
            x,z,giro,w=orientacion(a,b)
            c,s=math.cos(math.radians(giro)),math.sin(math.radians(giro))
            for dv in np.linspace(-ancho*.395,ancho*.395,6):
                m.prisma(rect(x+dv*s,z+dv*c,w-.018,.023,giro),.006,.011,sin='-y')
    m.objeto('Estrías de orientación longitudinal',luz=.32)
def pieza_yz(m,x0,x1,pol):
    """Panel vertical de canto variable entre dos planos X."""
    if not Polygon(pol).exterior.is_ccw:
        pol=pol[::-1]
    # En planta (z,y), la perpendicular positiva es −X.
    m._plana(pol,[],lambda p:(x0,p[1],p[0]),True)
    m._plana(pol,[],lambda p:(x1,p[1],p[0]),False)
    for (z,y),(v,h) in zip(pol,pol[1:]+pol[:1]):
        m.cara([(x0,y,z),(x1,y,z),(x1,h,v),(x0,h,v)])




def cabeceras():
    # Cada topera termina en su propio plano de apoyo, incluidas las vías 5 y 6.
    islas=unary_union([F.zona_anden(a) for a in E.andenes])
    vacios=unary_union([box(t['x']-1.68,t['z0'],t['x']+1.68,t['z1']) for t in E.vias.values()])
    av=box(-25.55,-150.,32.58,-143.)
    laterales=[box(-25.573,-143.,-23.68,78.),
               box(28.28,-143.,32.602,-30.73),
               box(32.574,-167.148,49.074,-158.41),
               box(32.578,-31.266,49.054,-24.4),
               box(47.28,-224.118,49.054,-31.),
               box(49.05,-224.213,68.21,-213.)]
    huella=unary_union([av,*laterales]).difference(unary_union([islas,vacios,recinto(3269)]))
    F.losa(huella,0.,1.039,sup='js-anden',inf=None,nombre='Cabeceras de los andenes',luz=3.22)
    m=Malla('js-borde')
    for s,x,z1 in [(-1,-23.68,77.897),(1,28.28,-30.9)]:
        m.mat='js-borde'
        m.tapa(rect(x+s*.477,-143.+(z1+143.)*.5,.954,z1+143.),.002)
        m.mat='js-botones'
        m.tapa(rect(x+s*.658,-143.+(z1+143.)*.5,.398,z1+143.),.006)
        m.mat='js-banda'
        m.tapa(rect(x+s*1.013,-143.+(z1+143.)*.5,.1,z1+143.),.005)
    m.objeto('Bordes exteriores de alta velocidad',luz=1.28)
    # Doble inserto longitudinal de la losa de borde.
    for a in E.andenes:
        for n in a['tracks']:
            t=E.vias[str(n)]
            s=1 if t['x']>a['x'] else -1
            x=a['x']+s*a['w']*.5
            z0=max(a['z']-a['d']*.5,t['z0'])
            z1=a['z']+a['d']*.5
            m=Malla('js-junta')
            for d in (.081,.162):
                m.tapa(rect(x-s*d,(z0+z1)/2,.022,z1-z0),.003)
            m.objeto('Insertos antideslizantes de vía '+str(n),luz=0.)


def indicadores_cabecera():
    # Los indicadores junto a los topes están montados entre dos montantes
    # blancos. Las pantallas y las agujas se actualizan con el horario del juego.
    for i,t in enumerate(E.vias.values()):
        x=t['x']
        z=t['z0']-.406
        n=t['n']
        with marco(x,z,180):
            m=Malla('js-blanco')
            for s in (-1,1):
                u=1.227*s
                m.caja(u-.098,u+.098,.003,.074,-.105,.105,.007,sin='-y')
                m.caja(u-.058,u+.058,.062,3.682,-.089,.089,.009,sin='-y +y')
                m.caja(u-.062,u+.062,3.615,3.721,-.091,.091)
            m.mat='js-rotulo'
            m.caja(-1.25,1.25,2.526,3.565,-.135,.038,.015)
            m.caja(-1.29,1.29,3.491,3.662,-.161,.161)
            m.mat='js-negro'
            m.caja(-.724,.724,2.593,3.46,-.044,.053)
            m.mat='js-blanco'
            F.texto(m,'Via',1.022,3.125,.046,.078)
            F.texto(m,str(n),1.022,2.749,.046,.299)
            m.objeto('Teleindicador de cabecera '+str(n),luz=.741)
            J.reloj('P0',-.981,3.047,.063,.252,aro='js-marco',
                fondo='js-blanco',agujas='js-marco',numerado=True,segundero=False)
            objeto('monitor-colgado','P0',0.,3.973,.148,0,uso='anden',via=n)
            m=Malla('js-aluminio')
            m.caja(-.562,.562,3.609,3.991,.026,.148)
            m.objeto('Perfil del soporte del monitor',luz=.467)
            if i%2==0:
                objeto('papelera','P0',-1.547,0.,-.046)
            # Murete y tope metálico a nivel del viajero.
            m=Malla('hormigon-liso')
            m.caja(-1.651,1.651,0.,.401,-.381,-.154,.025,sin='-y')
            for s in (-1,1):
                m.caja(1.134*s,1.641*s,0.,.42,-.57,-.344,.017,sin='-y')
            m.mat='js-junta'
            m.caja(-1.652,1.652,.396,.418,-.386,-.151,.007)
            m.objeto('Retén de la topera',luz=1.71)


def cabina():
    """Cabina ligera exenta bajo la primera sombrilla de cada isla."""
    m=Malla('js-blanco')
    for s in (-1,1):
        m.caja(s*1.743,s*1.823,.124,1.193,-1.147,1.147,sin='-y')
        m.caja(s*1.76,s*1.821,2.261,2.831,-1.147,1.147,sin='+y -y')
        for z in (-1.104,-.041,1.104):
            m.caja(s*1.761,s*1.82,1.19,2.263,z-.032,z+.032,sin='+y -y')
        m.mat='js-vidrio-sol'
        m.cara([(s*1.784,1.147,-1.147),(s*1.784,2.29,-1.147),
                (s*1.784,2.29,1.147),(s*1.784,1.147,1.147)][::s])
        m.mat='js-blanco'
        z=s*1.139
        m.caja(-1.769,1.769,.132,1.146,z-.033,z+.033,sin='-y')
        m.caja(-1.862,1.862,2.26,2.824,z-.047,z+.047,sin='+y')
        for x in (-1.739,-.601,.601,1.739):
            m.caja(x-.03,x+.03,1.117,2.279,z-.025,z+.025,sin='+y -y')
        m.mat='js-marco'
        m.caja(-1.781,1.781,1.121,1.19,z-.101,z+.101,sin='-x +x')
        m.mat='js-vidrio-sol'
        m.cara([(-1.77,1.161,z),(1.77,1.161,z),(1.77,2.303,z),(-1.77,2.303,z)][::s])
        m.mat='js-blanco'
    m.caja(-1.863,1.863,2.809,2.901,-1.183,1.183,.019)
    m.mat='js-marco'
    m.caja(-1.799,1.799,.005,.156,-1.134,1.134,.009,sin='-y')
    m.caja(-.92,.92,2.297,2.768,-1.226,-1.169,.007)
    m.mat='js-menta'
    F.texto(m,'Adif',0.,.493,-1.176,.321,giro=180,fino=True)
    return m.objeto('Módulo al pie del primer apoyo',luz=1.79)


def via():
    lecho=unary_union([box(-25.86,-149.,32.606,96.),
                       box(-11.521,95.74,16.33,251.47),
                       box(39.2,-31.274,68.801,149.391),
                       box(39.2,148.854,58.948,245.421),
                       box(47.114,-224.453,68.614,-31.115)])
    F.patio('P0',contorno=lecho)
    F.andenes('P0',suelo='js-anden',borde='js-borde',ancho=.954,
              tactil='js-botones',linea='js-banda',base='hormigon-liso')
    F.via('P0')
    viga=lambda z,xs: ([52.21,65.35] if z<Z0 else
        ([-15.4,2.,20.,52.21,65.35] if z<80. else
         ([-11.2,2.,16.,43.,65.35] if z<144. else [-11.2,2.,16.,42.91,60.125])))
    postes=F.catenaria('P0',paso=42.,alto=5.827,origen=ANDENES[0],celosia=False,apoyos=viga)
    reserva=[box(x-.64,z-.66,x+.64,z+.66) for x in XUIC for z in ANDENES]
    reserva.extend(box(x-.397,z-.393,x+.397,z+.393)
                   for x in CORTA for z in VIGAS)
    reserva.extend(box(1.521,z-.421,2.479,z+.421) for z in np.arange(82.,239.,14.))
    reserva.extend([box(-25.55,-151.323,32.603,-130.311),
                    box(47.,-219.811,54.89,-157.128),
                    box(47.,-40.123,56.,-21.729)])
    F.mobiliario('P0',postes,evitar=reserva,intervalo=77.,maximos=5,bancos=4,
                 brazo=3.51,mat='js-rotulo',parejas=True)
    with capa(nivel='P0',parte='rails'):
        cabeceras()
        indicadores_cabecera()
        repetir(cabina(),[(x,0.,ANDENES[0]+2.432) for x in XUIC])
        for i,x in enumerate(XUIC):
            m=Malla('js-marco')
            z=ANDENES[0]+1.239
            for s in (-1,1):
                F.texto(m,str(2*i+1 if s<0 else 2*i+2),x+1.314*s,2.37,z,.31,giro=180)
            m.objeto('Vías de la isla '+str(i+1),luz=.23)
            objeto('monitor-colgado','P0',x,3.515,z-.124,180,
                   uso='anden',via=str(2*i+1))
        m=Malla('js-marco')
        for a in E.andenes:
            ancho=a['w']*.5-.814
            x=a['x']
            z=a['z']+a['d']*.5-.131
            for u in np.linspace(-ancho,ancho,5):
                m.caja(x+u-.026,x+u+.026,0.,1.117,z-.037,z+.037,sin='-y')
            for y in (.22,.576,1.114):
                m.caja(x-ancho,x+ancho,y-.028,y+.028,z-.035,z+.035)
        m.objeto('Barandillas del testero exterior',luz=.843)


def rama(m,p,q,y0,y1,b0=.133,b1=.091,h0=.829,h1=.314):
    """Cajón soldado con una cara superior en el plano del tablero."""
    x0,z0=p
    x1,z1=q
    l=math.hypot(x1-x0,z1-z0)
    tx,tz=(x1-x0)/l,(z1-z0)/l
    cara=[(x0+b0*tz,y0,z0-b0*tx),(x0-b0*tz,y0,z0+b0*tx),
          (x1-b1*tz,y1,z1+b1*tx),(x1+b1*tz,y1,z1-b1*tx)]
    base=[(x,y-(h0 if i<2 else h1),z) for i,(x,y,z) in enumerate(cara)]
    m.cara(cara)
    m.cara(base[::-1])
    for i,j in [(0,1),(1,2),(2,3),(3,0)]:
        m.cara([cara[i],base[i],base[j],cara[j]])
    # Chapa de ala y faldón. El eje de la pieza tiene canto variable.
    for a,b in [(base[0],base[-1]),(base[1],base[2])]:
        barra(m,a,b,'pletina41x24')


def lampara(m,x,y,z,caida):
    m.mat='js-marco'
    barra(m,(x,y,z),(x,y-caida+.18,z),'tubo15:6',arriba=(0,0,1))
    v=y-caida
    m.mat='js-cerco'
    m.torno([(0.,v+.048),(.176,v+.048),(.196,v+.074),(.202,v+.156),
             (.136,v+.189),(.069,v+.192),(.051,v+.239),(0.,v+.239)],x,z,n=14)
    m.mat='js-marco'
    m.torno([(.122,v+.015),(.156,v+.026),(.171,v+.062)],x,z,n=14)
    m.mat='opalo'
    m.torno([(0.,v-.091),(.055,v-.081),(.097,v-.048),(.133,v+.019)],x,z,n=14)


def parasol(k):
    """Paraguas de 14 por 14 con limas soldadas y tensores en cada paño."""
    def nivel(z):
        return k*z
    m=Malla('js-faldon')
    r=DELTA*.5
    top=[(-r,nivel(-r),-r),(-r,nivel(r),r),(r,nivel(r),r),(r,nivel(-r),-r)]
    m.cara(top)
    m.mat='js-acanalada'
    m.cara([(x,y-.153,z) for x,y,z in top[::-1]])
    for x in np.linspace(-6.928,6.928,49):
        m.cara([(x-.034,nivel(-r)-.151,-r),(x+.034,nivel(-r)-.151,-r),
                (x+.034,nivel(r)-.151,r),(x-.034,nivel(r)-.151,r)])
        for s in (-1,1):
            m.cara([(x+s*.031,nivel(-r)-.156,-r),(x+s*.049,nivel(-r)-.205,-r),
                    (x+s*.049,nivel(r)-.205,r),(x+s*.031,nivel(r)-.156,r)][::-s])
        m.cara([(x-.049,nivel(-r)-.205,-r),(x+.049,nivel(-r)-.205,-r),
                (x+.049,nivel(r)-.205,r),(x-.049,nivel(r)-.205,r)])
    m.mat='js-aluminio'
    for x in np.linspace(-6.86,6.86,13):
        barra(m,(x,nivel(-r)+.005,-r),(x,nivel(r)+.005,r),'pletina39x43')
    for s in (-1,1):
        m.mat='js-marco'
        x=s*(r-.076)
        barra(m,(x,nivel(-r)-.188,-r),(x,nivel(r)-.188,r),'caja146x366')
        m.caja(-r,r,nivel(r*s)-.322,nivel(r*s)-.041,r*s-s*.018,r*s-s*.107,sin='-x +x')
        m.mat='js-aluminio'
        m.caja(-r,r,nivel(r*s)-.021,nivel(r*s)+.038,r*s-s*.019,r*s-s*.108,sin='-x +x')
        m.mat='js-blanco'
        for t in (-1,1):
            p=(s*.218,t*.218)
            q=(s*(r-.06),t*(r-.06))
            rama(m,p,q,nivel(p[1])-.183,nivel(q[1])-.183)
            # La chapa se rigidiza con dos tramas de tirantes en diagonal.
            m.mat='js-plata'
            for u in (-2.967,2.967):
                a=(s*(3.46+u),t*3.481)
                b=(s*3.482,t*(3.46-u))
                barra(m,(a[0],nivel(a[1])-.274,a[1]),(b[0],nivel(b[1])-.274,b[1]),
                      'tubo23:6')
            a=(s*.36,t*(r-.095))
            b=(s*(r-.095),t*.36)
            barra(m,(a[0],nivel(a[1])-.422,a[1]),(b[0],nivel(b[1])-.422,b[1]),'tubo24:6')
            barra(m,(s*.264,-.886,t*.066),
                  (s*(r-.095),nivel(t*3.462)-.42,t*3.462),'tubo22:6')
            m.mat='js-blanco'
        # Dos vigas de borde compartidas por módulos adyacentes.
        z=s*(r-.054)
        m.caja(-r,r,nivel(z)-.501,nivel(z)-.168,z-.049,z+.049,sin='-x +x +y')
        barra(m,(r*s-s*.057,nivel(-r)-.351,-r),
              (r*s-s*.057,nivel(r)-.351,r),'caja113x317')
        for t in (-1,1):
            v=3.466*t
            x=3.477*s
            lampara(m,x,nivel(v)-.59,v,.797 if k==0 else .719)
    m.mat='js-blanco'
    m.caja(-.427,.427,-1.067,-.139,-.427,.427,.011,sin='-y +y')
    m.mat='js-plata'
    for s in (-1,1):
        m.caja(s*.411,s*.434,-1.072,-.954,-.374,.374,sin='-y')
        m.caja(-.381,.381,-1.072,-.954,s*.411,s*.434,sin='-y')
    return m.objeto('Paraguas modular de 14 m',luz=1.231)


def fuste():
    # Malla unitaria. Cada instancia varía tan solo de altura.
    m=Malla('js-blanco')
    m.caja(-.38,.38,.0,1.,-.38,.38,.012,sin='-y +y')
    m.mat='js-cerco'
    for s in (-1,1):
        m.caja(-.017,.017,0.,1.,.376*s,.383*s,sin='-y +y')
        m.caja(.376*s,.383*s,0.,1.,-.017,.017,sin='-y +y')
    return m.objeto('Pilar blanco de la marquesina',luz=2.374)


def banda_poli(k,modo):
    """Canal longitudinal de iluminación entre dos módulos contiguos.

    En el vestíbulo se ve una caja translúcida. Sobre los topes alternan
    los paños abiertos con los difusores. En los andenes entra luz directa.
    """
    m=Malla('js-lucernario')
    r=1.7
    z0,z1=-7,7
    if modo!='aire':
        m.cara([(-r,k*z0-.042,z0),(-r,k*z1-.042,z1),(r,k*z1-.042,z1),(r,k*z0-.042,z0)])
    for s in (-1,1):
        x=s*r
        m.mat='js-plata'
        barra(m,(x,k*z0-.039,z0),(x,k*z1-.039,z1),'caja154x271')
        barra(m,(x,k*z0-1.397,z0),(x,k*z1-1.397,z1),'caja137x127')
        for u in np.linspace(z0,z1,8):
            m.caja(x-.047,x+.047,k*u-1.384,k*u-.096,u-.033,u+.033,sin='+y -y')
        if modo!='aire':
            m.mat='js-poli'
            m.cara([(x,k*z0-1.401,z0),(x,k*z0-.09,z0),
                    (x,k*z1-.09,z1),(x,k*z1-1.401,z1)][::s])
        else:
            m.mat='js-faldon'
            m.cara([(x,k*z0-.72,z0),(x,k*z0-.09,z0),
                    (x,k*z1-.09,z1),(x,k*z1-.72,z1)][::s])
        m.mat='opalo'
        x=s*1.585
        barra(m,(x,k*z0-1.418,z0),(x,k*z1-1.418,z1),'pletina64x35')
    for i,(u,v) in enumerate(zip(range(-7,7,2),range(-5,9,2))):
        if modo=='aire':
            continue
        if modo=='alterno' and i in (0,3,6):
            continue
        m.mat='js-lucernario'
        m.cara([(-r,k*u-1.375,u),(r,k*u-1.375,u),(r,k*v-1.375,v),(-r,k*v-1.375,v)])
        m.mat='js-cerco'
        for x in (-1.133,-.566,0.,.566,1.133):
            barra(m,(x,k*u-1.387,u),(x,k*v-1.387,v),'pletina16x24')
    m.mat='js-plata'
    for z in np.linspace(z0,z1,8):
        if modo=='aire' and abs(z) not in (1,7):
            continue
        m.caja(-r,r,k*z-1.433,k*z-1.331,z-.024,z+.024,sin='-x +x')
        m.caja(-r,r,k*z-.119,k*z-.038,z-.028,z+.028,sin='-x +x')
    return m.objeto('Canal de luz cenital '+modo,luz=1.14)


def perfil_luz():
    """Una línea de luminarias de siete metros, suspendida junto al borde."""
    m=Malla('js-plata')
    m.caja(-.18,.18,-.034,.168,-3.501,3.501,sin='-z +z')
    m.mat='js-blanco'
    for x in (-.185,.185):
        m.caja(x-.019,x+.019,-.046,.179,-3.5,3.5,sin='-z +z')
    for z in (-2.625,-.875,.875,2.625):
        m.mat='js-marco'
        m.caja(-.16,.16,-.053,-.031,z-.852,z+.852,sin='+y')
        m.mat='opalo'
        for x in (-.058,.058):
            m.caja(x-.039,x+.039,-.067,-.052,z-.788,z+.788,sin='+y')
    return m.objeto('Guía suspendida del andén',luz=.617)


def luminarias_anden():
    m=Malla('js-cerco')
    luces=[]
    for x in XUIC:
        for s in (-1,1):
            xc=x+s*3.707
            for z in np.arange(-145.5,75.,7.):
                luces.append((xc,4.417,z))
                u=z-3.5
                barra(m,(xc,4.5,u),(xc,alto(u)-.282,u),'tubo43:8',arriba=(0,0,1))
                m.caja(xc-.124,xc+.124,4.558,4.643,u-.054,u+.054,sin='-y')
            for z in np.arange(-139.,75.,42.):
                luz_panel(xc,4.311,z,.27,12.37,lm=11220,
                          color=(1.,.929,.864),visible=False)
    m.objeto('Varillas de suspensión sobre los andenes',luz=.516)
    repetir(perfil_luz(),luces)


def techo_bajo(cota=4.624):
    """Cubierta de dos alas de los andenes laterales, en tramos de catorce metros."""
    m=Malla('js-faldon')
    for s in (-1,1):
        a,b=sorted([(0.,cota),(s*2.628,cota+.286)])
        chapa_inclinada(m,a,b,-7.,7.,.108,'js-faldon')
        m.mat='js-acanalada'
        for u in np.linspace(.157,2.557,12):
            x=s*u
            y=cota+u*.109-.112
            m.caja(x-.029,x+.029,y-.031,y,-7.,7.,sin='-z +z +y')
        for z in np.arange(-7.,6.996,2.):
            m.mat='js-plata'
            rama(m,(0.,z),(s*2.611,z),cota-.125,cota+.155,.056,.046,.276,.145)
        m.mat='js-marco'
        m.caja(2.612*s,2.654*s,cota+.114,cota+.301,-7.,7.,sin='-z +z')
        for z in (-6.,-4.,-2.,0.,2.,4.,6.):
            m.mat='js-cerco'
            m.caja(1.34*s,1.723*s,cota-.082,cota+.025,z-.789,z+.789,sin='+y')
            m.mat='opalo'
            m.caja(1.42*s,1.64*s,cota-.087,cota-.069,z-.716,z+.716,sin='+y')
    m.mat='js-plata'
    m.caja(-.224,.224,cota-.586,cota-.061,-7.,7.,sin='-z +z')
    return m.objeto('Marquesina ligera de dos alas',luz=1.395)


def soporte_bajo():
    m=Malla('js-blanco')
    m.caja(-.212,.212,.079,4.172,-.212,.212,.009,sin='-y +y')
    m.mat='js-aluminio'
    m.caja(-.249,.249,.003,.117,-.249,.249,.01,sin='-y')
    m.mat='js-cerco'
    m.caja(-.247,.247,3.967,4.151,-.268,.268,.011)
    return m.objeto('Pilar de la marquesina ligera',luz=1.612)


def naves():
    pilar,plano,rampa=[],[],[]
    for x in XUIC:
        for z in ANDENES+VEST[:7 if x==20. else 5]:
            y=alto(z)
            (rampa if Z0<z<ZM else plano).append((x,y,z))
            # En la línea central del control, el soporte acompaña al módulo de
            # vidrio del plano de viajeros para mantener libres las seis bandas.
            xe=3. if x==2. and z==-170. else x
            pilar.append((xe,0.,z,0,(1.,y-.649,1.)))
    with capa(nivel='P0',parte='cover'):
        repetir(parasol(0.),plano)
        repetir(parasol(PENDIENTE),rampa)
        for k,rango,modelo in [(0.,VEST[:5],'vestíbulo'),(PENDIENTE,ANDENES[:5],'alterno'),
                               (0.,ANDENES[5:],'aire')]:
            repetir(banda_poli(k,modelo),
                [((a+b)*.5,alto(z),z,0,((b-a-14.)/3.4,1.,1.))
                for a,b in zip(XUIC,XUIC[1:]) for z in rango])
        luminarias_anden()
        laterales=[(x,0.,z) for x in CORTA for z in VIGAS]
        laterales.extend((43.,0.,z) for z in np.arange(-23.,238.1,14.))
        # La prolongación sobre el andén central cubre las composiciones largas.
        largos=[(2.,0.,z,0,(1.89,1.,1.)) for z in np.arange(82.,239.,14.)]
        repetir(techo_bajo(),laterales+largos)
        for x in CORTA:
            for z in VIGAS[::4]:
                luz_panel(x+.963,4.418,z,.391,8.448,lm=7324,visible=False)
        for x in XUIC:
            for z in (-210.791,-181.654,-155.366):
                luz_panel(x,11.828,z,2.94,3.651,lm=36601,visible=False)
        for a,b in zip(XUIC,XUIC[1:]):
            for z in (-204.,-183.,-162.,-141.,-120.):
                luz_panel((a+b)*.5,alto(z)-1.526,z,2.91,7.66,lm=44205,
                          color=(.921,.946,1.),visible=False)
    with capa(nivel='P0',parte='base'):
        repetir(fuste(),pilar)
        caja(2.5,YH-1.159,-170.,1.843,.687,.751,material='js-blanco',
             nombre='Capitel del eje de embarque',luz=1.353)
        repetir(soporte_bajo(),laterales+[(x,y,z) for x,y,z,g,s in largos])
        m=Malla('js-aluminio')
        for x,y,z,g,s in pilar:
            m.caja(x-.392,x+.392,0.,.136,z-.392,z+.392,.008,sin='-y')
        m.objeto('Rodapiés de los pilares',luz=.792)


# Dos frentes oblicuos. El vuelo triangular cubre la plaza, no los comercios.
FRENTE_A=(-67.77,-159.977)
FRENTE_B=(-25.413,-201.652)
CRISTAL_A=(-51.611,-175.79)
CRISTAL_B=(-25.55,-183.30)
PARK=-124.877
ALERO=(FRENTE_A,FRENTE_B,(FRENTE_B[0],PARK),(FRENTE_A[0],PARK))
PROF=.916


def visera(x):
    return 4.712-.0376*(x+25.413)


def huella_poniente():
    return Polygon([(-67.829,-160.01),CRISTAL_A,CRISTAL_B,(-25.392,-128.001),
                    (-67.829,-128.001)])


def pictograma(m,x,y,z,k):
    # Tren frontal, con dos lunas, testeros y luces. Frente a la plaza.
    m.mat='js-marco'
    m.caja(x-k*.477,x+k*.477,y-k*.505,y+k*.505,z-.053,z-.007,.019)
    m.mat='js-blanco'
    for s in (-1,1):
        m.caja(x+s*k*.023,x+s*k*.238,y+.047*k,y+.245*k,z-.008,z+.015)
        O.disco(m,x+s*.233*k,y-.122*k,z+.017,.058*k,n=12)
        barra(m,(x+s*.161*k,y-.218*k,z+.014),
              (x+s*.294*k,y-.411*k,z+.014),'pletina31x21',arriba=(0,0,1))
    m.caja(x-.226*k,x+.226*k,y-.317*k,y-.294*k,z-.006,z+.016)
    m.caja(x-.138*k,x+.138*k,y+.316*k,y+.384*k,z-.006,z+.014)


def membrete(a,b,centro,escala):
    """Nombre en letras de volumen. Se aplica a las dos testas del voladizo."""
    x,z,g,w=orientacion(a,b)
    u=math.cos(math.radians(g))
    k=-.0376*u
    c=(centro-x)/u
    h=visera(centro)
    with marco(x,z,g):
        m=Malla('js-marco')
        # Letra estrecha y alta, sin tilde en la E, como en la foto de la inauguración.
        L=8.95*escala
        m.caja(c-L/2-1.02*escala,c+L/2+.22,h-.827,h-.111,.026,.172,.011)
        m.mat='js-blanco'
        F.texto(m,'VALENCIA JOAQUÍN SOROLLA',c,h-.763,.207,
                .588*escala,ancho=L,extrude=.087,resolucion=3)
        pictograma(m,c-L/2-.55*escala,h-.461,.213,.732*escala)
        if escala>.95:
            m.mat='js-menta'
            x0=c+L/2+.72
            m.cara([(x0-.37,h-.742,.161),(x0-.092,h-.144,.161),(x0+.38,h-.443,.161)])
            m.cara([(x0-.302,h-.795,.171),(x0+.428,h-.459,.171),(x0+.12,h-.799,.171)])
            m.mat='js-negro'
            F.texto(m,'adif',c+L/2+1.885,h-.622,.188,.332,extrude=.056)
        m.V=[(u,y+k*(u-c),v) for u,y,v in m.V]
        m.objeto('Letras de la estación sobre la imposta',luz=1.137)


def visera_acceso():
    m=Malla('js-faldon')
    # Cara inferior acanalada con casetones de luz y bandas de juntas.
    top=[(x,visera(x),z) for x,z in ALERO[::-1]]
    m.cara(top)
    m.mat='js-acanalada'
    m.cara([(x,y-PROF,z) for x,y,z in top[::-1]])
    for p,q in zip(ALERO,ALERO[1:]+ALERO[:1]):
        a,b=p
        u,v=q
        aa,bb=visera(a),visera(u)
        m.mat='js-panel'
        m.cara([(a,aa,b),(u,bb,v),(u,bb-PROF,v),(a,aa-PROF,b)])
        for j,h in enumerate([.011,.108,.269,.392,.498,.636,.794,.89]):
            m.mat='js-marco' if j in (1,3,6) else 'js-aluminio'
            barra(m,(a,aa-h,b),(u,bb-h,v),'caja91x56')
    for i,x in enumerate(np.linspace(-67.693,-25.518,166)):
        y=visera(x)
        f=(x-FRENTE_A[0])/(FRENTE_B[0]-FRENTE_A[0])
        z0=FRENTE_A[1]+f*(FRENTE_B[1]-FRENTE_A[1])
        m.mat='js-junta' if i%7 else 'js-aluminio'
        m.caja(x-.046,x+.046,y-PROF-.064,y-PROF+.003,z0+.087,PARK-.089,
               sin='+y -z +z')
        if not i%6:
            m.mat='js-plata'
            m.caja(x-.021,x+.021,y-.006,y+.034,z0+.083,PARK-.091,sin='-y -z +z')
    m.objeto('Vuelo triangular de la entrada de viajeros',luz=1.623)
    membrete(FRENTE_B,FRENTE_A,-44.367,1.)
    membrete((-67.77,PARK),(-25.413,PARK),-46.381,.758)
    # Exutorios y luces cenitales que se leen en la ortofoto del IGN.
    m=Malla('js-plata')
    for x,z in [(-61.847,-154.78),(-58.83,-155.23),(-52.767,-151.01),
                (-45.378,-149.91),(-39.388,-136.21),(-29.411,-136.17),
                (-45.107,-167.87),(-40.697,-168.098),(-35.383,-169.15),(-30.251,-169.22)]:
        y=visera(x)
        m.mat='js-cerco'
        m.caja(x-.677,x+.677,y-.061,y+.303,z-.654,z+.654,sin='-y')
        m.caja(x-.722,x+.722,y+.293,y+.384,z-.719,z+.719,.013)
        m.mat='js-aluminio'
        for dx in np.linspace(-.526,.526,8):
            m.caja(x+dx-.032,x+dx+.032,y+.376,y+.403,z-.667,z+.667,sin='-y')
    m.objeto('Remates ligeros sobre el vuelo de acceso',luz=.974)
    m=Malla('js-cerco')
    for i,(x,z) in enumerate([(x,z) for x in (-48.71,-44.28)
                              for z in np.arange(-175.,-128.,4.852)]+
                     [(x,z) for x in np.arange(-39.,-25.7,3.54) for z in (-167.,-172.41)]+
                     [(-59.,-142.),(-55.,-142.),(-61.,-140.)]):
        y=visera(x)-PROF-.095
        m.mat='js-cerco'
        m.caja(x-.732,x+.732,y,y+.13,z-.709,z+.709,.015)
        m.mat='opalo'
        m.caja(x-.65,x+.65,y-.014,y+.001,z-.611,z+.611,sin='+y')
        if not i%2:
            luz_panel(x,y-.054,z,1.267,1.211,lm=6735,visible=False)
    m.objeto('Luz de los casetones de la galería',luz=.297)


def cierre_portal(a,b,centros,ancho=3.149):
    """Cortina de suelo a cubierta con canceles de puerta automática."""
    x,z,g,w=orientacion(a,b)
    c=math.cos(math.radians(g))
    xs=sorted((u-x)/c for u in centros)
    h=2.673
    with marco(x,z,g):
        m=Malla('js-cerco')
        iz=[-w*.5]+[u+ancho*.5 for u in xs]
        de=[u-ancho*.5 for u in xs]+[w*.5]
        for x0,x1 in zip(iz,de):
            paño(m,x0,x1,.024,h+.187,0.,vidrio='js-vidrio-sol',metal='js-plata',
                 n=max(1,round((x1-x0)/1.866)),ancho=.053,calado=.127)
            if x1>x0:
                m.mat='js-junta'
                m.caja(x0,x1,.009,.143,-.066,.066)
                m.mat='js-menta'
                m.caja(x0,x1,1.205,1.241,-.012,.013,sin='-y +y')
        for u in xs:
            J.puerta('P0',u,0.,0.,ancho,h,mat='js-cerco',vidrio='js-vidrio')
        m.mat='js-aluminio'
        m.caja(-w*.5,w*.5,h+.137,h+.257,-.11,.11)
        m.mat='js-vidrio-sol'
        m.cara([(-w*.5,h+.257,0.),(w*.5,h+.257,0.),(w*.5,visera(b[0])-PROF,0.),
                (-w*.5,visera(a[0])-PROF,0.)])
        m.mat='js-plata'
        for u in np.linspace(-w/2,w/2,max(2,round(w/1.94))+1):
            m.caja(u-.034,u+.034,h+.219,visera(x+u*c)-PROF,-.068,.068,sin='+y -y')
        m.objeto('Cortina acristalada del acceso',luz=1.453)


def cristal_interior():
    with marco(-25.511,-172.98,90):
        m=Malla('js-cerco')
        paño(m,-10.03,-6.483,0.,3.645,0.)
        paño(m,-2.631,1.014,0.,3.645,0.)
        paño(m,4.876,10.321,0.,3.645,0.)
        paño(m,-10.03,10.321,2.788,3.645,.014,n=10)
        m.objeto('Cierre entre la galería y el vestíbulo',luz=.94)
        for u in (-4.557,2.945):
            J.puerta('P0',u,0.,0.,3.852,2.633,mat='js-plata',vidrio='js-vidrio')
        for s in (-1,1):
            J.placa('Vestíbul  ·  Vestíbulo' if s<0 else 'Eixida  ·  Salida',
                    0.,2.941,.123*s,6.677,h=.556,giro=0 if s>0 else 180,
                    fondo='js-marco',techo=3.746)


def pasarela_poniente():
    # Frente del acceso por el aparcamiento. Quedan libres las cuatro ventanillas de alquiler.
    m=Malla('js-panel')
    for a,b in [(-67.809,-65.869),(-41.472,-25.424)]:
        pol=[(a,0.,-128.032),(b,0.,-128.032),
             (b,visera(b)-PROF,-128.032),(a,visera(a)-PROF,-128.032)]
        m.cara(pol)
        m.mat='js-aluminio'
        for x in np.arange(a+.094,b,.559):
            m.caja(x-.011,x+.011,0.,visera(x)-PROF,-128.045,-128.006,sin='-y +y')
        m.mat='js-panel'
    for x,z0,z1 in [(-67.796,-160.051,-127.992),(-25.414,-149.42,-128.015),
                     (-41.413,-149.463,-128.073)]:
        h=visera(x)-PROF
        m.mat='js-panel'
        m.caja(x-.074,x+.074,0.,h,z0,z1,sin='-y +y')
        m.mat='js-aluminio'
        for z in np.arange(z0+.117,z1,.561):
            m.caja(x-.091,x+.091,0.,h,z-.011,z+.011,sin='-y +y')
    m.mat='js-marco'
    m.caja(-41.382,-25.436,3.407,3.539,-148.69,-148.474)
    m.objeto('Paneles de cierre de la galería',luz=1.481)
    # La oficina del extremo de la galería queda tras un paño de acabado mate.
    with marco(-33.409,-149.36,180):
        m=Malla('js-panel')
        paño(m,-7.968,7.968,0.,3.471,.064,vidrio='js-panel',metal='js-plata',n=19)
        m.objeto('Cierre del bloque C',luz=1.07)


def explanada():
    # El contorno de la explanada se limita a la urbanización de la terminal.
    pol=Polygon([(-91.781,-208.87),(-33.14,-257.887),(61.2,-257.887),
                 (68.244,-243.5),(-25.449,-219.),(-25.474,-127.815),(-25.515,-96.299),
                 (-83.009,-96.299),(-91.808,-132.83)])
    pol=pol.union(box(-53.,-261.215,74.,-210.727))
    pol=pol.difference(unary_union([huella_poniente(),box(-25.58,-219.,12.61,-180.),
                 box(12.61,-243.55,68.224,-210.72)]))
    F.losa(pol,-.011,1.013,mat='hormigon-liso',sup='js-porche',
           inf=None,nombre='Explanada de acceso a la estación',luz=1.419)
    patio=Polygon([(-92.559,-222.35),(-50.933,-261.115),(-22.709,-261.115),
                     (-91.776,-200.961)])
    F.pavimento(patio,-.006,'asfalto','Rodadura junto a la plaza',luz=1.023)
    pol=box(-76.954,-119.546,-25.613,-105.81)
    F.pavimento(pol,-.005,'asfalto','Parada del autobús de enlace',luz=1.377)
    m=Malla('pintura-vial')
    for x in np.arange(-75.411,-26.,4.7):
        m.tapa(rect(x,-112.321,2.371,.113),.003)
    for x in np.arange(-49.,-43.,1.001):
        m.tapa(rect(x,-112.67,.497,11.876),.003)
    m.mat='js-banda'
    m.tapa(rect(-60.721,-119.31,26.787,.177),.004)
    m.mat='js-junta'
    for x in np.arange(-67.,-24.8,7.144):
        m.tapa(rect(x,-120.377,.968,.258),.001)
    m.objeto('Señalización de la dársena',luz=.502)
    for x in np.arange(-66.928,-25.7,2.791):
        if abs(x+46.35)>3.182:
            objeto('bolardo','P0',x,-.011,-120.883)
    for x,z in [(-52.673,-127.315),(-40.353,-127.362),(-61.519,-165.292),
                (-38.173,-181.224),(-34.321,-184.564)]:
        objeto('papelera','P0',x,-.008,z)
    J.placa('Enllaç  ·  València Nord',-56.323,2.189,-120.496,5.388,h=.484,
            giro=180,pie=True,doble=True,fondo='js-rotulo')
    J.placa('Taxi',1.936,2.184,-246.09,2.467,h=.494,giro=0,pie=True,
            doble=True,fondo='js-rotulo')
    # Unos pocos árboles en jardineras de la estación, sin construir el barrio.
    B.palma([(x,-.008,z,g,s) for x,z,g,s in
             [(-65.883,-166.441,31,1.221),(-59.891,-171.431,70,1.126),
              (-40.874,-182.668,72,.972),(-26.423,-197.902,45,1.198)]],
            maceta='js-junta',semilla=213)


def entrada():
    with capa(nivel='P0',parte='cover'):
        visera_acceso()
    with capa(nivel='P0',parte='base'):
        pol=huella_poniente().difference(recinto(3269))
        F.losa(pol,0.,1.034,sup='js-losa',inf=None,nombre='Galería de acceso',luz=2.91)
        cierre_portal(CRISTAL_B,CRISTAL_A,[-29.748,-36.101,-42.456],ancho=3.254)
        cierre_portal((-51.621,-131.621),(-41.52,-131.58),[-46.397],ancho=3.511)
        cristal_interior()
        pasarela_poniente()
        explanada()
    with capa(nivel='P0',parte='services'):
        # Paneles de consulta y asientos bajo la cubierta baja.
        for x,z,r in [(-50.372,-137.776,90),(-42.336,-147.338,-90),
                      (-39.087,-164.271,180),(-29.134,-182.931,0)]:
            with marco(x,z,r):
                m=Malla('js-aluminio')
                m.caja(-.841,.841,.005,2.073,-.147,.147,.033,sin='-y')
                m.mat='js-marco'
                m.caja(-.781,.781,.27,1.952,.139,.161)
                m.mat='js-rotulo'
                m.caja(-.734,.734,.321,1.919,.157,.165)
                m.mat='js-blanco'
                F.texto(m,'Informació',0.,1.579,.168,.148)
                F.texto(m,'València',0.,.476,.169,.192)
                m.mat='js-menta'
                for j in range(7):
                    y=.812+.088*j
                    m.caja(-.573,.572-.194*(j%3),y,y+.036,.163,.17)
                m.objeto('Panel de consulta de viajeros',luz=.534)
        objeto('reloj-doble','P0',-37.327,3.742,-169.309,90)
        objeto('monitor-colgado','P0',-35.619,3.811,-169.309,90,uso='salidas')
        objeto('monitor-colgado','P0',-39.035,3.811,-169.309,90,uso='salidas',pagina=1)
        for x,z,g in [(-42.464,-135.722,-90),(-42.442,-139.593,-90),
                      (-42.376,-143.523,-90),(-31.171,-181.994,0)]:
            objeto('banco-vestibulo','P0',x,0.,z,g)


def panel_fachada(m,w,h,origen=0.,n=8,transparencia='js-poli',altos=1):
    """Panel vertical de policarbonato sobre largueros de tubo rectangular."""
    x0,x1=-w*.5,w*.5
    paño(m,x0,x1,origen,origen+h,0.,vidrio=transparencia,
         metal='js-aluminio',n=n,divisiones=altos,ancho=.074,calado=.137)
    m.mat='js-cerco'
    for x in np.linspace(x0,x1,n*5+1):
        m.caja(x-.008,x+.008,origen,origen+h,-.021,.021,sin='-y +y')
    m.mat='js-aluminio'
    for x in (x0+.067,x1-.067):
        m.caja(x-.053,x+.053,origen-.056,origen+h+.052,-.192,.193,sin='-y +y')
    for y in (origen-.041,origen+h+.041):
        m.caja(x0,x1,y-.058,y+.058,-.32,.219,sin='-x +x')
    for i in range(0,n,2):
        a,b=x0+i*w/n,x0+(i+1)*w/n
        c=x0+(i+2)*w/n
        if n>7 and h>6.:
            # La celosía que se adivina tras el panel tiene cruces completas.
            for s in (False,True):
                p,q=(origen,origen+h) if s else (origen+h,origen)
                barra(m,(a,p,-.174),(c,q,-.174),'caja53x65')
        else:
            barra(m,(a,origen,-.174),(b,origen+h,-.174),'caja43x48')
            barra(m,(b,origen+h,-.174),(c,origen,-.174),'caja43x48')


def cerramiento(a,b,base,techo=14.,n=None,alto=2,tipo='js-poli',nombre='Policarbonato'):
    x,z,g,w=orientacion(a,b)
    if n is None:
        n=max(2,round(w/4.18)*2)
    with marco(x,z,g):
        m=Malla('js-aluminio')
        panel_fachada(m,w,techo-base-.183,base+.061,n,tipo,alto)
        m.objeto(nombre,luz=1.147)


def bandejas():
    # Las franjas que bordean los paraguas se alinean con los bloques y no
    # con los ejes convencionales, que se abren en abanico hacia Levante.
    m=Malla('js-faldon')
    sectores=[(-25.55,-22.4,-219.,Z0),(27.,32.72,-219.,Z0),
              (12.613,13.,-243.506,-219.),(27.,48.326,-243.503,-219.)]
    for x0,x1,z0,z1 in sectores:
        m.mat='js-faldon'
        m.caja(x0,x1,YH-.171,YH,z0,z1,sin='-y')
        m.mat='js-acanalada'
        m.caja(x0,x1,YH-.204,YH-.168,z0,z1,sin='+y -x +x -z +z')
        for x in np.arange(x0+.217,x1,.508):
            m.mat='js-aluminio'
            m.caja(x-.025,x+.025,YH-.004,YH+.043,z0,z1,sin='-y -z +z')
            m.mat='js-junta'
            m.caja(x-.023,x+.023,YH-.255,YH-.193,z0,z1,sin='+y -z +z')
        m.mat='js-blanco'
        for z in np.arange(z0+.107,z1,7.):
            m.caja(x0,x1,YH-.638,YH-.191,z-.11,z+.11,sin='+y -x +x')
    m.objeto('Bandejas de cierre de las crujías',luz=1.061)
    # Impostas longitudinales, refuerzo de las esquinas y vierteaguas.
    m=Malla('js-aluminio')
    for a,b in [((-25.557,-219.),(12.619,-219.)),
                ((12.614,-219.),(12.614,-243.52)),
                ((12.614,-243.52),(48.326,-243.52)),
                ((48.326,-243.52),(48.326,-219.)),
                ((48.326,-219.),(32.741,-219.)),
                ((32.741,-219.),(32.741,-149.)),
                ((-25.557,-219.),(-25.557,-149.))]:
        for y in (13.706,13.859,14.018):
            barra(m,(a[0],y,a[1]),(b[0],y,b[1]),'caja289x111')
        m.mat='js-junta'
        barra(m,(a[0],13.482,a[1]),(b[0],13.482,b[1]),'caja264x349')
        m.mat='js-aluminio'
    m.objeto('Imposta de la nave y canalones',luz=1.14)


def entradas_norte():
    """Cierre metálico de las dos alas detrás del vestíbulo de viajeros."""
    m=Malla('js-panel')
    for a,b in [((-25.55,-219.),(-7.65,-219.)),((-4.73,-219.),(12.61,-219.)),
                ((12.61,-243.5),(12.61,-219.)),((-25.55,-219.),(-25.55,-183.3))]:
        barra(m,(a[0],2.116,a[1]),(b[0],2.116,b[1]),'caja198x4232')
    m.mat='js-junta'
    for x in (-7.68,-4.701):
        m.caja(x-.056,x+.056,-.011,4.217,-219.,-212.07,sin='+y -y')
    m.objeto('Cierre opaco en torno a las entradas',luz=1.916)
    with marco(-6.19,-212.081,180):
        m=Malla('js-cerco')
        for s in (-1,1):
            a,b=sorted((s*1.467,s*1.041))
            paño(m,a,b,0.,2.624,0.,n=1)
        paño(m,-1.467,1.467,2.624,4.212,0.,n=2)
        m.objeto('Acceso junto a las taquillas',luz=1.372)
        J.puerta('P0',0.,0.,0.,2.082,2.465,mat='js-plata',vidrio='js-vidrio')
        J.placa('Eixida',0.,2.961,-.121,2.678,h=.436,giro=180,fondo='js-menta')
    # Vestíbulo de cabecera y cabinas hacia taxis.
    with marco(30.081,-243.466,180):
        m=Malla('js-cerco')
        for s in (-1,1):
            a,b=sorted((s*3.188,s*1.496))
            paño(m,a,b,.023,2.741,0.,vidrio='js-vidrio-sol',n=1)
        paño(m,-3.188,3.188,2.741,4.368,0.,vidrio='js-vidrio-sol',n=4)
        m.objeto('Cristalera hacia la explanada de taxis',luz=1.481)
        J.puerta('P0',0.,0.,0.,2.992,2.561,mat='js-plata',vidrio='js-vidrio')
        J.placa('Eixida  ·  Taxi',0.,3.022,-.119,4.483,h=.551,giro=180,fondo='js-menta')
    for a,b in [(12.614,26.896),(33.089,48.337)]:
        with marco((a+b)*.5,-243.526,180):
            m=Malla('js-cerco')
            paño(m,-(b-a)*.5,(b-a)*.5,.008,4.421,0.,
                 vidrio='js-panel',metal='js-plata',n=round((b-a)/.68))
            m.objeto('Testero de la entrada norte',luz=1.389)
    m=Malla('js-faldon')
    m.caja(-25.55,-7.65,4.006,4.243,-219.,-212.017,sin='-x +x')
    m.caja(-4.74,12.606,4.006,4.243,-219.,-212.017,sin='-x +x')
    m.caja(-7.65,-4.74,4.016,4.243,-219.,-212.017,sin='-x +x')
    m.mat='js-aluminio'
    m.caja(-7.656,-4.736,4.079,4.288,-221.308,-218.903)
    m.caja(25.269,34.924,4.183,4.384,-246.897,-243.459)
    m.mat='opalo'
    for x in (27.916,29.418,30.963,32.469):
        m.caja(x-.041,x+.041,4.142,4.189,-246.591,-243.883,sin='+y')
    m.objeto('Aleros sobre los dos accesos septentrionales',luz=1.537)


def vestíbulo_principal():
    p=recinto(3269)
    F.losa(p,0.,1.029,sup='js-losa',inf=None,nombre='Vestíbulo según la planta de viajeros',luz=3.724)
    perimetro=unary_union([box(-25.55,-219.,12.611,-150.),
                           box(12.61,-243.509,32.598,-150.)])
    residuo=perimetro.difference(unary_union([p,huella_poniente().difference(p)]))
    F.losa(residuo,0.,1.031,sup='js-losa',inf=None,nombre='Base de los bloques D, E y F',luz=2.327)
    # Las bandas marcan el itinerario de los accesos y la línea transversal
    # entre los topes. Se desvían junto a los módulos de la galería.
    franjas([
       [(-46.399,-131.603),(-46.399,-168.421),(-25.38,-168.421),
        (-21.627,-175.471),(29.927,-175.471),(29.927,-243.372)],
       [(-36.031,-180.254),(-36.031,-168.421)],
       [(-6.222,-212.082),(-6.222,-175.471)],
       [(15.891,-186.955),(15.891,-175.471)],
       [(3.,-175.471),(3.,-173.19)],
       [(-23.791,-150.266),(30.313,-150.266),(30.313,-163.839),(52.31,-163.839)],
       [(30.313,-163.839),(30.313,-156.228)],
       [(52.31,-163.839),(52.31,-203.041)],
    ])
    m=Malla('js-junta')
    # Dilataciones de la solera siguiendo el módulo de la marquesina.
    for z in (-184.,-156.):
        m.tapa(rect(3.622,z,56.116,.018),.002)
    for x in (-22.74,-6.719,11.114,28.713):
        m.tapa(rect(x,-169.919,.018,33.011),.002)
    m.objeto('Encuentros de los paños de granito',luz=.52)


def vestibulo():
    with capa(nivel='P0',parte='base'):
        vestíbulo_principal()
        entradas_norte()
    with capa(nivel='P0',parte='cover'):
        bandejas()
        caja(-25.556,3.637,-166.119,.174,.596,34.343,
             material='js-panel',nombre='Tapajuntas sobre el acceso oeste',luz=.695)
        cerramiento((-25.551,-219.),(-25.551,-149.),4.19,n=32,alto=3,
                    nombre='Fachada translúcida hacia San Vicente')
        cerramiento((12.613,-219.),(-25.551,-219.),4.195,n=18,alto=3)
        cerramiento((12.613,-243.517),(12.613,-219.),4.195,n=12,alto=3)
        cerramiento((48.34,-243.517),(12.613,-243.517),4.404,n=16,alto=3)
        cerramiento((48.326,-219.),(48.326,-243.517),6.951,n=10,alto=2)
        cerramiento((32.721,-219.),(48.33,-219.),6.951,n=8,alto=2)
        cerramiento((32.719,-149.),(32.719,-219.),6.953,n=32,alto=2)
        # Tras la zona alta queda una franja de luz sobre el bloque comercial.
        cerramiento((32.606,-149.),(27.041,-149.),6.924,n=4,alto=1)


def reja():
    m=Malla('hormigon-liso')
    m.caja(-7.,7.,-1.11,.412,-.137,.134,sin='-y -x +x')
    m.mat='js-marco'
    for x in (-7.,-3.5,0.,3.5):
        m.caja(x-.087,x+.087,-.019,2.822,-.191,.191,sin='-y +y')
        m.caja(x-.093,x+.093,.046,.169,-.212,.212)
    for x in np.linspace(-6.813,6.812,83):
        m.caja(x-.025,x+.025,.409,2.367,-.054,.054,sin='-y +y')
    m.caja(-7.,7.,2.357,2.453,-.134,.136,sin='-x +x')
    m.mat='js-aluminio'
    for x in np.linspace(-6.69,6.69,12):
        barra(m,(x-.294,2.391,.0),(x,2.753,.0),'caja61x42')
        barra(m,(x,2.753,.0),(x+.294,2.391,.0),'caja61x42')
    return m.objeto('Balaustres de la fachada de poniente',luz=.876)


def pantalla():
    m=Malla('js-aluminio')
    panel_fachada(m,14.,3.289,2.779,8,'js-poli',1)
    m.mat='opalo'
    m.caja(-7.,7.,2.631,2.696,-.183,.067,sin='+y -x +x')
    m.mat='js-marco'
    for x in (-6.955,-3.499,0.,3.499):
        m.caja(x-.054,x+.054,2.36,6.089,-.264,-.158,sin='-y +y')
    return m.objeto('Linterna traslúcida de poniente',luz=1.583)


def poniente():
    sitios=[(-25.729,0.,z,-90.) for z in ANDENES]
    with capa(nivel='P0',parte='base'):
        repetir(reja(),sitios)
        F.losa(box(-29.951,-127.808,-25.641,75.),-.014,1.014,
               sup='js-porche',inf=None,nombre='Acera del lado de aparcamiento',luz=1.149)
        m=Malla('js-marco')
        for z in ANDENES[3:]:
            m.caja(-29.66,-29.52,-.003,.788,z-.072,z+.072,.009,sin='-y')
            m.mat='js-plata'
            m.caja(-29.653,-29.527,.681,.763,z-.078,z+.078,sin='-y +y')
            m.mat='js-marco'
        m.objeto('Balizas de la acera de poniente',luz=.671)
    with capa(nivel='P0',parte='cover'):
        repetir(pantalla(),sitios)
        m=Malla('js-junta')
        for z in ANDENES:
            y=alto(z)
            for u in (-6.979,.0):
                p=(-25.662,6.047,z+u)
                q=(-22.389,alto(z+u)-.421,z+u)
                barra(m,p,q,'caja112x164')
                barra(m,(-25.641,6.103,z+u),(-22.409,6.131,z+u),'caja112x104')
            if z in ANDENES[::3]:
                luz_panel(-25.986,2.634,z,.194,10.994,lm=7003,
                          color=(1.,.945,.889),visible=False)
        m.objeto('Riostras de la franja de luz',luz=.611)


def pared_modular(m,z0,z1):
    m.mat='js-panel'
    m.caja(-.080,.08,.008,YG-.117,z0,z1,sin='-y +y -z +z')
    m.mat='js-cerco'
    for z in np.arange(z0+.014,z1,.526):
        m.caja(-.103,.103,.071,YG-.141,z-.019,z+.019,sin='-y +y')
    m.mat='js-aluminio'
    m.caja(-.127,.127,.016,.208,z0,z1,sin='-y -z +z')
    m.caja(-.131,.131,YG-.204,YG-.017,z0,z1,sin='-z +z')
    for z in np.arange(z0+4.02,z1-1.336,13.71):
        m.mat='js-aluminio'
        m.caja(-.147,.147,4.378,5.032,z-.556,z+.556)
        m.mat='js-junta'
        for y in np.arange(4.458,5.02,.079):
            m.caja(-.157,.157,y-.022,y+.023,z-.501,z+.501)
        m.mat='js-cerco'
        m.caja(-.265,.265,3.911,4.028,z-.281,z+.281)
        m.mat='opalo'
        m.caja(-.262,.262,3.862,3.931,z-.264,z+.264,sin='+y')


def bloque_g():
    # Una sola abertura transversal une ambos anchos. La prolongación cubierta
    # de la vía 6 discurre al otro lado de esta pared.
    norte=box(32.578,-243.502,47.294,-167.111)
    sur=box(32.578,-158.409,47.294,-31.266)
    p=unary_union([norte,sur]).difference(recinto(3269))
    F.losa(p,0.,1.029,sup='js-losa',inf=None,nombre='Basamento del bloque G',luz=2.446)
    # A cota de viajero solo se abren las entradas comerciales y de la sala.
    for x,tramos in [(32.633,[(ZCLUB,-31.267)]),
                      (47.218,[(-243.497,-167.111),(ZCLUB,-31.267)])]:
        with marco(x):
            m=Malla('js-panel')
            for z0,z1 in tramos:
                if x>40. and z1<Z0:
                    m.mat='js-panel'
                    m.caja(-.077,.077,.0,6.92,z0,z1,sin='-y +y')
                    for z in np.arange(z0+.233,z1-.1,.841):
                        m.mat='js-cerco'
                        m.caja(-.093,.093,.051,6.94,z-.018,z+.018,sin='-y +y')
                    continue
                pared_modular(m,z0,z1)
            m.objeto('Cerramiento longitudinal entre las playas de vías',luz=1.088)
    for x in (32.608,47.277):
        with marco(x,-162.764,-90 if x<40. else 90):
            m=Malla('js-panel')
            m.caja(-4.354,4.354,3.42,6.952,-.091,.091)
            m.mat='js-cerco'
            for u in np.linspace(-4.312,4.312,20):
                m.caja(u-.011,u+.011,3.491,6.913,-.119,.119,sin='+y -y')
            m.objeto('Dintel de la conexión lateral',luz=1.324)
    with marco(39.927,-31.312,0):
        m=Malla('js-junta')
        paño(m,-7.31,7.31,0.,6.933,.0,vidrio='js-panel',metal='js-plata',n=27)
        m.objeto('Testero de Levante',luz=1.073)
    with capa(parte='cover'):
        m=Malla('js-faldon')
        m.caja(32.515,47.394,YG-.177,YG,-243.484,-31.193)
        m.mat='js-aluminio'
        for x in np.arange(32.704,47.272,.861):
            m.caja(x-.03,x+.03,YG-.009,YG+.027,-243.444,-31.302,sin='-y')
        m.caja(32.726,47.173,3.462,3.687,-167.111,-158.407,sin='+y')
        m.mat='js-acanalada'
        for x in np.arange(32.751,47.107,.197):
            m.caja(x-.046,x+.046,3.416,3.479,-167.111,-158.412,sin='+y -z +z')
        m.mat='opalo'
        for x in (34.919,38.491,42.826,46.138):
            m.caja(x-.034,x+.034,3.386,3.436,-165.806,-159.674,sin='+y')
        m.objeto('Chapa plegada sobre la conexión de andenes',luz=1.631)
        luz_panel(39.983,3.344,-163.074,8.131,.71,lm=13002,visible=False)
        # Laterales del primer bloque sobre los escaparates.
        m=Malla('js-panel')
        m.caja(32.639,32.784,3.427,6.951,-243.448,-167.116,sin='-y +y')
        m.mat='js-cerco'
        for z in np.arange(-243.31,-167.132,.548):
            m.caja(32.625,32.791,3.462,6.921,z-.023,z+.023,sin='-y +y')
        m.mat='js-aluminio'
        m.caja(32.51,32.986,3.312,3.481,-243.455,-167.112)
        m.objeto('Coronación sobre el frente comercial de Levante',luz=1.572)
    m=Malla('js-panel')
    for z0,z1 in [(-230.169,-215.313),(-187.328,-176.595)]:
        m.caja(33.069,33.213,0.,3.517,z0,z1,sin='-y +y')
        m.mat='js-cerco'
        for z in np.arange(z0+.143,z1,.507):
            m.caja(33.046,33.218,0.,3.492,z-.016,z+.016,sin='-y +y')
        m.mat='js-panel'
    m.objeto('Entrepaños de la galería norte',luz=1.411)
    # Umbrales de la salida desde la línea de toperas y el andén convencional.
    J.placa('Vies  ·  Vías   7   8   9',32.311,2.693,-162.696,5.443,h=.49,
            giro=-90,fondo='js-rotulo',techo=3.538)
    J.placa('Vestíbul  ·  Eixida',47.511,2.756,-162.168,4.69,h=.484,
            giro=90,fondo='js-menta',techo=3.521)


def bloque_h():
    h=box(47.283,-243.477,68.204,-224.215)
    F.losa(h,0.,1.029,mat='js-faldon',sup='js-losa',inf=None,nombre='Cabecera de largo recorrido',luz=1.109)
    m=Malla('js-panel')
    m.caja(47.286,68.218,0.,4.631,-243.441,-224.24,sin='+y -y')
    m.mat='js-aluminio'
    for x in np.arange(48.28,68.172,.691):
        m.caja(x-.029,x+.029,0.,4.623,-224.269,-224.192,sin='+y -y')
        m.caja(x-.029,x+.029,0.,4.623,-243.483,-243.408,sin='+y -y')
    m.mat='js-faldon'
    m.caja(47.213,68.612,4.523,4.79,-243.646,-223.883)
    m.objeto('Cierre bajo tras los topes de larga distancia',luz=1.323)
    m=Malla('js-marco')
    m.caja(-.091,.091,-1.046,2.643,-7.,7.,sin='-z +z')
    m.mat='js-junta'
    for z in np.linspace(-6.914,6.914,39):
        m.caja(-.121,.121,-.015,2.629,z-.021,z+.021,sin='-y +y')
    repetir(m.objeto('Cierre del andén nueve',luz=.939),[(68.14,0.,z)
        for z in np.arange(-217.,143.,14.)])


def laterales():
    poniente()
    with capa(nivel='P0',parte='base'):
        bloque_g()
        bloque_h()


# Clave corta de las geometrías de OpenStreetMap. El número es el ordinal de
# la arista del escaparate en la ficha. No se rectifica el polígono original.
FRENTES={
    3243:(2,'Café  ·  Restaurant','js-marco'),
    3245:(1,'Parafarmàcia','js-menta'),
    3246:(3,'CASA  iryo','js-cobre'),
    3247:(11,'Venda de bitllets  ·  ten fe','js-granate'),
    3250:(4,'Restauració','js-marco'),
    3253:(1,'LA PAUSA','js-negro'),
    3254:(1,'01  ·  Lloguer','js-azahar'),
    3255:(1,'02  ·  Rent','js-rotulo'),
    3256:(1,'03  ·  Alquiler','js-menta'),
    3257:(1,'04  ·  Rent','js-granate'),
    3260:(0,'Orxateria','js-horchata'),
    3262:(0,'Lavabos   ·   Aseos','js-rotulo'),
    3263:(0,'Productes valencians','js-horchata'),
    3264:(0,'Alimentació','js-menta'),
    3266:(0,'Regals','js-menta'),
    3268:(0,'TOURIST INFO','js-azahar'),
    3271:(3,'Complements','js-junta'),
    3272:(3,'Alimentació','js-menta'),
    3273:(2,'Cafè','js-cobre'),
    3274:(2,'Viatges','js-rotulo'),
}


def acabado_local(k,tipo,g,asientos,revistas,bebidas):
    lado,nombre,fondo=FRENTES[k]
    pts=list(g.exterior.coords)
    hh=3.448
    frente=pts[lado:lado+2]
    if g.exterior.is_ccw:
        frente=frente[::-1]
    x,z,giro,w=orientacion(*frente)
    c,s=math.cos(math.radians(giro)),math.sin(math.radians(giro))
    def sitio(u,v,r=0):
        return x+c*u+s*v,0.,z-s*u+c*v,giro+r
    def cabe(u,v,b,d):
        a,y,t,o=sitio(u,v)
        return g.contains(Polygon(rect(a,t,b,d,o)))
    m=Malla('js-panel')
    for j,(a,b) in enumerate(zip(pts,pts[1:])):
        if j==lado:
            continue
        if k==3253 and j==2:
            # Cerramiento oblicuo de la cafetería abierto a la plaza.
            xx,zz,r,l=orientacion(a,b)
            with marco(xx,zz,r):
                q=Malla('js-aluminio')
                paño(q,-l/2,l/2,.017,hh-.021,0.,vidrio='js-vidrio-sol',
                     metal='js-plata',n=12,divisiones=1)
                q.objeto('Ventanas de la cafetería hacia la plaza',luz=.774)
            continue
        m.mat='js-panel'
        # Se retrae la hoja hacia el interior. Los locales con medianera común
        # no dejan caras coincidentes en el frente visible.
        xx,zz,r,l=orientacion(a,b)
        c0,s0=math.cos(math.radians(r)),math.sin(math.radians(r))
        d=.047 if g.exterior.is_ccw else -.047
        p=(a[0]+s0*d,hh/2,a[1]+c0*d)
        q=(b[0]+s0*d,hh/2,b[1]+c0*d)
        barra(m,p,q,'caja84x3448')
        if l>4.05:
            m.mat='js-junta'
            barra(m,(p[0],.066,p[2]),(q[0],.066,q[2]),'caja94x132')
    m.mat='js-sala'
    m.prisma(pts[:-1],hh-.112,hh)
    m.objeto('Local de viajeros · '+nombre,luz=1.453)
    with marco(x,z,giro):
        m=Malla('js-marco')
        ancho=w/2-.063
        centro=2.607
        m.caja(-ancho,ancho,centro,hh-.026,-.058,.096,.008)
        m.mat=fondo
        m.caja(-ancho+.056,ancho-.056,centro+.032,hh-.109,.091,.119)
        m.mat='opalo'
        alto=min(.323,(w-.727)/max(1.,len(nombre)*.92))
        if k in (3246,3253):
            alto=.391
        F.texto(m,nombre,0.,centro+(.683-alto)*.5,.128,alto,
                fino=k in (3246,3268),serif=k==3253,tracking=1.042)
        puerta=min(2.396,w*.347)
        if tipo=='wc':
            puerta=3.226
        if k==3253:
            puerta=13.281
        for sign in (-1,1):
            a,b=sorted((sign*puerta*.5,sign*ancho))
            paño(m,a,b,0.,centro,-.023,
                 vidrio='js-panel' if tipo=='wc' else 'js-vidrio',
                 metal='js-plata',n=max(1,round((b-a)/1.314)))
            m.mat='js-junta'
            m.caja(a,b,.006,.087,-.092,.028)
            m.mat=fondo
            m.caja(a,b,1.076,1.126,-.034,-.004)
        if k in (3246,3247):
            J.puerta('P0',0.,0.,-.017,puerta,2.437,mat='js-cerco',vidrio='js-vidrio')
        if tipo=='wc':
            m.mat='js-panel'
            m.caja(-2.648,2.648,0.,3.254,-2.208,-2.067,sin='+y -y')
            m.mat='js-rotulo'
            m.caja(-.973,.973,1.359,1.966,-2.126,-2.046)
            m.mat='opalo'
            F.texto(m,'WC',0.,1.447,-2.039,.332)
        if k==3246:
            # Los dos paños burdeos de la entrada de la casa de billetes.
            for u in (-2.217,2.217):
                m.mat='js-llegadas'
                m.caja(u-.936,u+.936,.081,.876,.059,.074,sin='-y')
                m.mat='js-blanco'
                F.texto(m,'iryo',u,.403,.079,.253,fino=True)
        if k==3247:
            m.mat='js-granate'
            for u in (-2.437,2.437):
                m.caja(u-.249,u+.249,.103,2.16,-.024,.117,.012)
                m.mat='js-blanco'
                O.disco(m,u,1.571,.128,.131,n=14)
                m.mat='js-granate'
        if k==3268:
            m.mat='js-azahar'
            m.caja(-1.886,-1.253,.011,2.495,.009,.088)
            m.mat='js-blanco'
            O.disco(m,-1.565,2.116,.102,.21,n=18)
            m.mat='js-azahar'
            F.texto(m,'i',-1.566,1.978,.108,.216)
        for u in np.arange(-ancho+.403,ancho-.231,1.421):
            for v in (-.622,-3.074):
                if not cabe(u,v,.213,.263):
                    continue
                m.mat='js-cerco'
                m.torno([(0.,3.273),(.138,3.273),(.144,3.351),(0.,3.351)],u,v,10)
                m.mat='opalo'
                m.torno([(0.,3.262),(.101,3.262),(.105,3.277)],u,v,10)
        m.objeto('Escaparate de '+nombre,luz=.431)
        luz_panel(.0,3.21,-.923,min(w*.68,9.33),.72,lm=min(18904.,w*1814),
                  color=(1.,.817,.62),visible=False)
        if tipo=='cafe':
            b=min(5.484,w*.611)
            if cabe(0.,-2.147,b+.156,1.138):
                J.barra_cafe(0.,0.,-2.147,b,mat='js-madera')
            for u in np.arange(-ancho+.919,ancho-.714,1.272):
                if cabe(u,-3.74,1.239,.761):
                    bebidas.append(sitio(u,-3.74))
            for u in np.arange(-ancho+1.336,ancho-.97,2.089):
                for v in (-5.41,-7.42,-9.41,-11.43):
                    if cabe(u,v,1.934,1.323):
                        asientos.append(sitio(u,v,7 if v<-7.5 else -5))
        elif tipo=='retail':
            if k in (3254,3255,3256,3257):
                m=Malla('js-plata')
                m.caja(-1.336,1.336,.073,1.086,-1.123,-.566,.013)
                m.mat=fondo
                m.caja(-1.391,1.391,1.079,1.159,-1.169,-.496,.014)
                m.mat='js-marco'
                m.caja(-.426,.209,1.149,1.622,-.973,-.892,.016)
                m.objeto('Mostrador de alquiler',luz=.976)
            else:
                for u in np.arange(-ancho+.719,ancho-.426,1.258):
                    for v in (-2.212,-4.688):
                        if (abs(u)<1.056 and v>-3.) or not cabe(u,v,1.22,.563):
                            continue
                        (bebidas if k in (3245,3264,3272) else revistas).append(sitio(u,v))
        elif tipo=='info':
            objeto('mostrador-info','P0',0.,0.,-2.314)
            revistas.extend([sitio(-1.681,-4.872),sitio(1.681,-4.872)])
        elif tipo=='ticket':
            # Máquinas en la posición de la ficha. Aquí se modela la línea de
            # atención de fondo y se deja el paso de entrada despejado.
            for u in (-2.112,0.,2.112):
                if cabe(u,-9.123,2.078,.917):
                    objeto('mostrador-info','P0',u,0.,-9.123)


def superior():
    # Bloque D de una altura con balcón de exposición y dos bloques de dos niveles,
    # coronados por una banda de ventanas. No se representan despachos privados.
    with capa(nivel='P0',parte='cover'):
        p=Polygon([(-25.466,-219.),(-7.641,-219.),(-7.641,-201.211),
                  (-19.51,-189.247),(-25.466,-183.296)])
        F.losa(p,4.228,.249,mat='js-panel',sup='js-faldon',
               inf='js-sala',nombre='Galería superior del bloque D',luz=1.111)
        m=Malla('js-plata')
        barra(m,(-24.911,4.913,-183.778),(-7.87,4.913,-200.947),'caja61x67')
        for j in np.linspace(.0,1.,13):
            x=-24.911+j*17.041
            z=-183.778-j*17.169
            m.caja(x-.022,x+.022,4.192,4.937,z-.023,z+.023)
        m.mat='js-vidrio'
        m.cara([(-24.91,4.219,-183.777),(-7.869,4.219,-200.946),
                (-7.869,4.89,-200.946),(-24.91,4.89,-183.777)])
        m.objeto('Barandilla de la cubierta del bloque D',luz=.747)
        # Sobre la galería de taquillas, las alturas se han estimado en las fotografías.
        bloques=[(-4.783,9.588,-215.781,-187.117,7.743),
                 (9.588,19.696,-219.628,-187.09,7.743),
                 (19.69,22.058,-217.486,-201.387,7.743),
                 (12.609,26.854,-243.492,-217.516,7.743)]
        for a,b,z0,z1,h in bloques:
            m=Malla('js-panel')
            m.caja(a,b,3.409,h-.477,z0,z1,sin='+y')
            m.mat='js-vidrio-sol'
            m.caja(a+.053,b-.053,h-.497,h+.579,z0+.051,z1-.048,sin='-y +y')
            m.mat='js-faldon'
            m.caja(a-.122,b+.122,h+.556,h+.726,z0-.13,z1+.142)
            m.mat='js-cerco'
            for x in np.arange(a+.099,b,.581):
                m.caja(x-.011,x+.011,3.447,h-.49,z1-.004,z1+.024,sin='+y -y')
            for z in np.arange(z0+.212,z1,1.755):
                for x in (a+.051,b-.051):
                    m.caja(x-.034,x+.034,h-.483,h+.562,z-.037,z+.037,sin='-y +y')
            for z in (z0+.051,z1-.051):
                for x in np.arange(a+.069,b,1.714):
                    m.caja(x-.037,x+.037,h-.483,h+.562,z-.035,z+.035,sin='-y +y')
            if z1>-190.:
                for x in (a+1.42,a+2.993,b-2.992,b-1.437):
                    m.mat='js-junta'
                    m.caja(x-.529,x+.529,4.821,6.237,z1+.027,z1+.089)
                    m.mat='js-vidrio-sol'
                    m.caja(x-.471,x+.471,4.903,6.183,z1+.074,z1+.099)
                    m.mat='js-aluminio'
                    m.caja(x-.581,x+.581,4.776,4.866,z1+.003,z1+.18)
            m.objeto('Segunda planta sobre las taquillas',luz=1.381)


def miniatura():
    """Expositor del vestíbulo. Se dibuja una pequeña maqueta de la propia estación."""
    with marco(-11.907,-194.086,45.3):
        m=Malla('js-menta')
        m.caja(-1.213,1.213,.081,.816,-.506,.506,.031,sin='-y')
        m.mat='js-junta'
        m.caja(-1.193,1.193,.007,.121,-.487,.487)
        m.mat='js-blanco'
        m.caja(-1.226,1.226,.802,.892,-.519,.519,.011)
        for v in (-.226,-.093,.046):
            m.caja(-1.094,.972,.894,.909,v-.052,v+.052)
            m.mat='js-panel'
            m.caja(-1.091,-.729,.906,1.023,v-.057,v+.057)
            m.mat='js-blanco'
            for x in np.arange(-.64,.971,.124):
                m.caja(x-.054,x+.054,.909,.976,v-.054,v+.054)
        m.mat='js-faldon'
        m.caja(-1.087,-.625,.898,.949,-.412,-.288)
        m.caja(-1.096,.417,.895,.953,.123,.271)
        m.mat='js-vidrio'
        m.caja(-1.208,1.208,.879,1.279,-.497,.497,sin='-y')
        m.objeto('Maqueta de la terminal',luz=.831)


def locales():
    asientos,revistas,bebidas=[],[],[]
    with capa(nivel='P0',parte='services'):
        for r in E.plano['rooms']:
            if r['kind']=='hall':
                continue
            k=r['osmWay']-1278930000
            acabado_local(k,r['kind'],Polygon(r['points']),asientos,revistas,bebidas)
        asientos.extend([(-50.396,0.,z,90) for z in (-148.612,-151.124,-153.416,-155.773,-158.123)])
        asientos.extend([(-53.736,-.009,-175.074,49),(-56.617,-.009,-171.99,51),
                          (-59.886,-.009,-168.741,-41),(-62.761,-.009,-165.541,-38)])
        J.sillas(asientos,'js-madera','js-marco')
        J.vitrina(revistas,tono='js-blanco')
        J.vitrina(bebidas,tono='js-madera',producto='bebidas')
        miniatura()
    superior()


# Sala Club. Reconstrucción de las dos alturas descritas para el bloque G.
# El hueco, la geometría del caracol y los muebles son aproximaciones visuales.
XCL,ZCL=39.597,-147.891
ALTILLO=3.463
ZCLUB=-136.621


def circular(r,a):
    a=math.radians(a)
    return XCL+r*math.sin(a),ZCL+r*math.cos(a)


def sector(m,perfil,a,b,n=24):
    """Superficie torneada y las dos tapas radiales de un asiento de perfil curvo."""
    m.torno([*perfil,perfil[0]],XCL,ZCL,n,a,b)
    for t,rev in ((a,True),(b,False)):
        m._plana(perfil,[],lambda p:(circular(p[0],t)[0],p[1],circular(p[0],t)[1]),rev)


def caracol():
    r0,r1=.781,2.156
    n=21
    paso=ALTILLO/n
    ini,fin=-74.,178.
    m=Malla('js-marfil')
    for j in range(n):
        y=(j+1)*paso
        a,b=ini+(fin-ini)*j/n,ini+(fin-ini)*(j+1)/n
        m.mat='js-marfil'
        sector(m,[(r0,y-paso-.052),(r1,y-paso-.052),(r1,y-.008),(r0,y-.008)],a,b,4)
        m.mat='js-rampa'
        sector(m,[(r0+.011,y-.011),(r1-.011,y-.011),
                  (r1-.011,y),(r0+.011,y)],a+.041,b-.031,4)
        m.mat='js-laton'
        barra(m,(circular(r0+.061,a+.735)[0],y+.006,circular(r0+.061,a+.735)[1]),
              (circular(r1-.061,a+.735)[0],y+.006,circular(r1-.061,a+.735)[1]),
              'pletina18x9')
    for r in (r0,r1):
        m.mat='js-plata'
        # Dos zancas helicoidales y una arista inferior continua.
        def perfil(t):
            return ini+(fin-ini)*t
        def p(t,dh,rr=r):
            x,z=circular(rr,perfil(t))
            return x,ALTILLO*t+dh,z
        m.rejilla(lambda u,v:p(u,-.319+.447*v),63,1,haz=r==r1)
        m.mat='js-vidrio'
        m.rejilla(lambda u,v:p(u,.093+.937*v),63,1,haz=r==r1)
        m.mat='js-aluminio'
        m.extruir(rect(0.,0.,.065,.044),[p(t,.994) for t in np.linspace(0.,1.,64)])
        m.extruir(rect(0.,0.,.062,.062),[p(t,-.317) for t in np.linspace(0.,1.,64)])
        for t in np.linspace(.0,1.,8):
            barra(m,p(t,.087),p(t,1.012),'tubo21:7',arriba=(0,0,1))
    # Piel estática alrededor de la escalera. La abertura de la derecha da
    # acceso al primer peldaño y la de arriba al desembarco.
    m.mat='js-vidrio'
    m.torno([(2.309,.022),(2.309,ALTILLO-.172)],XCL,ZCL,84,-58.,244.)
    m.torno([(2.319,ALTILLO+.012),(2.319,ALTILLO+1.123)],XCL,ZCL,71,204.,506.)
    m.mat='js-marco'
    for a,b,y in [(-58.,244.,.072),(-58.,244.,ALTILLO-.184),(204.,506.,ALTILLO+1.131)]:
        sector(m,[(2.281,y-.026),(2.341,y-.026),(2.341,y+.026),(2.281,y+.026)],a,b,66)
    m.objeto('Escalera helicoidal y cerramiento de la Sala Club',luz=2.237)
    # El sofá circular se apoya en una peana remetida.
    m=Malla('js-marco')
    sector(m,[(2.413,.033),(3.139,.033),(3.139,.243),(2.413,.243)],102.,253.,38)
    for a,b in zip(np.linspace(102.,253.,6)[:-1],np.linspace(102.,253.,6)[1:]):
        m.mat='js-cuero'
        sector(m,[(2.39,.143),(3.139,.143),(3.217,.174),(3.253,.256),
                  (3.239,.392),(3.191,.451),(3.124,.467),(2.39,.467)],a+.29,b-.29,9)
        sector(m,[(2.336,.446),(2.559,.446),(2.594,.519),(2.494,.931),
                  (2.451,.976),(2.374,.976),(2.327,.938)],a+.42,b-.42,9)
    for a in (127.,192.,232.):
        x,z=circular(3.399,a)
        m.mat='js-laton'
        m.torno([(0.,.019),(.146,.019),(.158,.033),(.058,.071),
                 (.025,.102),(.021,.641),(.073,.668)],x,z,n=12)
        m.mat='js-madera'
        m.torno([(0.,.641),(.274,.641),(.284,.663),(.268,.686),(0.,.686)],x,z,n=22)
    m.objeto('Banco tapizado en torno al caracol',luz=2.088)


def puerta_sala():
    with marco(35.708,-158.404,180):
        m=Malla('js-aluminio')
        for s in (-1,1):
            a,b=sorted((s*1.117,s*2.961))
            m.caja(a,b,.0,3.456,-.066,.066,sin='-y +y')
            for x in np.linspace(a+.041,b-.041,19):
                m.caja(x-.008,x+.008,.026,3.413,.062,.083,sin='-y +y')
        m.caja(-1.122,1.122,2.594,3.451,-.061,.069,sin='-y +y')
        m.mat='js-marfil'
        # Placa exenta de esquinas tangentes, borde lateral inclinado.
        p=[(1.121,.224),(1.142,.177),(2.774,.177),(2.851,.213),(2.907,.273),
           (2.497,2.733),(2.466,2.821),(2.419,2.868),(1.214,2.868),
           (1.139,2.779)]
        m._plana(p,[],lambda q:(q[0],q[1],.104),True)
        m.mat='js-granate'
        F.texto(m,'ten fe',1.851,2.079,.115,.214,fino=True)
        F.texto(m,'Sala Club',1.84,1.813,.115,.143,fino=True)
        m.caja(1.148,2.709,.919,.964,.109,.123)
        m.mat='js-junta'
        m.caja(1.234,1.638,1.193,1.714,.11,.128)
        m.mat='js-blanco'
        F.texto(m,'i',1.436,1.352,.135,.153)
        m.objeto('Entrada a la Sala Club',luz=1.383)
        J.puerta('P0',0.,0.,0.,2.234,2.417,mat='js-plata',vidrio='js-vidrio')
        m=Malla('js-rampa')
        m.tapa(rect(0.,.604,2.311,1.147),.005)
        m.objeto('Felpudo de la sala',luz=.613)
    # Los aseos de la galería se representan solo en su entrada de público.
    with marco(42.97,-158.396,180):
        m=Malla('js-panel')
        for s in (-1,1):
            a,b=sorted((1.27*s,4.217*s))
            m.caja(a,b,0.,3.443,-.077,.063,sin='-y +y')
        m.caja(-1.293,1.293,2.624,3.463,-.077,.063,sin='-y +y')
        m.caja(-4.233,4.223,0.,3.433,-4.524,-4.406,sin='-y +y')
        m.caja(4.124,4.241,0.,3.426,-4.437,-.021,sin='-y +y')
        m.caja(-2.39,2.39,0.,3.391,-2.433,-2.271,sin='-y +y')
        m.objeto('Entrada de aseos junto al vestíbulo lateral',luz=1.521)
        J.placa('Lavabos  ·  Aseos',0.,2.748,.118,4.523,h=.54,fondo='js-rotulo')
    J.reloj('P0',35.16,2.761,-159.258,.351,giro=90,aro='js-marco',
            fondo='js-blanco',agujas='js-marco')
    objeto('monitor-colgado','P0',35.138,3.463,-160.691,90,uso='salidas')


def cafetera():
    """Mueble de autoservicio, jarras, tazas y cafetera de sobremesa."""
    with marco(45.816,-140.528,-90):
        m=Malla('js-madera')
        m.caja(-2.701,2.701,.081,.876,-.442,.367,.017,sin='-y')
        m.caja(-2.787,2.787,2.277,3.31,-.449,.382,.018)
        m.caja(-2.772,-2.711,.0,3.33,-.461,.434)
        m.caja(2.711,2.772,.0,3.33,-.461,.434)
        m.mat='js-marfil'
        m.caja(-2.742,2.742,.866,.942,-.451,.435,.009)
        m.mat='js-granate'
        m.caja(-2.719,2.719,.937,2.278,-.451,-.374)
        m.mat='js-junta'
        m.caja(-2.624,2.624,.0,.122,-.381,.315)
        for x in np.linspace(-2.67,2.67,9):
            m.caja(x-.004,x+.004,.121,.865,.365,.373)
        m.mat='js-plata'
        for x in np.linspace(-2.333,2.333,8):
            m.caja(x-.109,x+.109,.76,.781,.363,.403)
        # Cafetera con cuerpo de chapa y testigo luminoso.
        for x in (-1.84,1.41):
            m.mat='js-marco'
            m.caja(x-.301,x+.301,.948,1.639,-.286,.162,.018)
            m.caja(x-.313,x+.313,1.314,1.606,.134,.284,.017)
            m.caja(x-.313,x+.313,.947,.982,.122,.358,.012)
            m.mat='js-plata'
            m.caja(x-.302,x+.302,1.473,1.51,.281,.306,.005)
            m.caja(x-.061,x+.061,1.227,1.34,.219,.266,.008)
            m.mat='js-rotulo'
            m.caja(x-.133,x+.133,1.355,1.456,.277,.298)
            m.mat='opalo'
            m.caja(x-.092,x+.092,1.387,1.427,.294,.306)
            m.mat='js-blanco'
            m.torno([(0.,.982),(.046,.982),(.061,1.083),(.053,1.088),(.047,.996),(0.,.996)],
                    x,.225,12)
        m.mat='js-laton'
        for u in (-1.159,.788):
            m.caja(u-.017,u+.017,.944,1.792,-.238,.226)
        for y in (.976,1.246,1.517):
            m.mat='js-madera'
            m.caja(-1.15,.783,y,y+.043,-.232,.208,.006)
            for x in np.arange(-1.056,.741,.179):
                m.mat='js-horchata' if y>1.3 else 'js-blanco'
                m.caja(x-.061,x+.061,y+.045,y+.184,-.138,.118,.007)
        m.mat='js-blanco'
        for x in (1.942,2.103,2.264,2.425):
            for i in range(7):
                m.torno([(.046,.949+i*.032),(.056,1.026+i*.032),
                         (.051,1.032+i*.032),(.037,.981+i*.032)],x,.16,n=12)
        m.mat='opalo'
        for x in (-2.14,-1.,.092,1.148,2.172):
            m.torno([(0.,2.264),(.102,2.264),(.113,2.291)],x,.083,n=12)
        m.objeto('Mueble de café de la Sala Club',luz=1.497)


def sofa():
    m=Malla('js-cuero-azul')
    m.caja(-.392,.392,.198,.427,-.371,.387,.054,sin='-y')
    m.caja(-.418,.418,.301,.861,-.429,-.274,.053)
    for s in (-1,1):
        m.caja(s*.307,s*.437,.217,.649,-.349,.371,.038)
    m.mat='js-marco'
    for i in (-1,1):
        for j in (-1,1):
            m.caja(.293*i-.029,.293*i+.029,.013,.224,.292*j-.029,.292*j+.029)
    return m.objeto('Butacas de la sala',luz=1.206)


def sala():
    # El alzado interior se sitúa en el bloque G, junto al paso entre los anchos.
    with capa(nivel='P0',parte='base'):
        m=Malla('js-madera')
        m.caja(32.677,47.129,0.,YG-.131,ZCLUB-.113,ZCLUB,sin='-y +y')
        m.mat='js-marco'
        m.caja(32.678,47.128,.0,.107,ZCLUB-.152,ZCLUB+.019,sin='-y')
        m.objeto('Testero de madera de la Sala Club',luz=1.194)
        for x,giro,z0 in [(32.666,-90,-148.796),(47.209,90,-158.405)]:
            with marco(x,(ZCLUB+z0)*.5,giro):
                m=Malla('js-cerco')
                w=(ZCLUB-z0)*.5
                paño(m,-w,w,.073,YG-.12,.0,vidrio='js-vidrio-sol',
                     metal='js-aluminio',divisiones=1)
                m.objeto('Galería de la sala',luz=1.031)
        m=Malla('js-panel')
        m.caja(32.634,32.742,0.,YG-.114,-158.417,-148.79,sin='-y +y')
        m.objeto('Frente de la sala junto al acceso',luz=1.157)
        p=box(32.723,-158.391,47.274,ZCLUB-.091).difference(box(38.725,-158.416,47.231,-153.885))
        F.pavimento(p,.004,'js-rampa','Solado de la Sala Club',luz=3.435)
        puerta_sala()
        caracol()
    with capa(nivel='P0',parte='cover'):
        p=box(32.622,-158.425,47.217,ZCLUB).difference(
            Point(XCL,ZCL).buffer(2.354,quad_segs=20))
        F.losa(p,ALTILLO,.162,mat='js-marco',sup='js-rampa',inf='js-sala',
               nombre='Entresuelo de la Sala Club',luz=2.105)
        m=Malla('js-cerco')
        for x in (33.821,36.813,39.717,42.612,45.643):
            for z in (-156.896,-153.466,-150.233,-146.841,-143.207,-139.377):
                if math.hypot(x-XCL,z-ZCL)<2.842:
                    continue
                m.mat='js-cerco'
                m.torno([(0.,3.263),(.369,3.263),(.388,3.281),(.391,3.317)],x,z,n=18)
                m.mat='opalo'
                m.torno([(0.,3.254),(.332,3.254),(.348,3.267)],x,z,n=18)
        m.objeto('Luz de los plafones redondos',luz=.324)
        for x in (35.614,43.744):
            for z in (-154.44,-147.171,-141.561):
                luz_panel(x,3.202,z,1.34,1.234,lm=6442,color=(1.,.779,.544),visible=False)
    with capa(nivel='P0',parte='services'):
        repetir(sofa(),[(33.621,.008,z,90) for z in (-150.347,-149.092,-147.862,-144.389,-143.15)]
            +[(x,.008,-137.889,180) for x in (34.927,36.287,39.336,40.754,42.815)]
            +[(46.249,.008,z,-90) for z in (-151.706,-150.167,-147.614,-146.214)])
        cafetera()
        B.palma([(33.612,.006,-138.087,22,.793),(46.278,.006,-144.262,55,.856)],
                maceta='js-blanco',semilla=39,frondas=9)


def panel_salidas():
    """Panel suspendido sobre el acceso, dividido por una esfera analógica."""
    with marco(3.,-172.39,180):
        m=Malla('js-marco')
        m.caja(-10.921,7.598,2.978,5.08,-.212,.03,.017)
        m.mat='js-menta'
        m.caja(-10.914,7.589,4.846,5.073,.017,.114)
        m.mat='opalo'
        F.texto(m,'Eixides   ·   Salidas   ·   Departures',-5.966,4.874,.119,.133)
        F.texto(m,'Arribades   ·   Llegadas   ·   Arrivals',4.262,4.874,.119,.133)
        m.mat='js-blanco'
        m.caja(-.957,.957,3.019,4.892,.015,.141,.009)
        m.mat='js-aluminio'
        for u in (-10.783,-7.487,-4.213,-.918,.927,4.212,7.474):
            m.caja(u-.032,u+.032,4.911,13.667,-.152,-.068,sin='+y -y')
            m.caja(u-.041,u+.041,2.964,5.077,-.223,.116)
        m.objeto('Dintel de la información al viajero',luz=.471)
        J.reloj('P0',0.,3.952,.153,.939,aro='js-marco',fondo='js-blanco',
                agujas='js-marco',numerado=True,segundero=True)
        for s,n,uso in [(-1,3,'salidas'),(1,2,'llegadas')]:
            for i in range(n):
                u=(2.618+3.282*i)*s
                objeto('teleindicador','P0',u,5.492,.162,0,uso=uso,pagina=i)
    # Franja roja de salida a un lado de la línea de información.
    with marco(-13.352,-170.144,180):
        m=Malla('js-plata')
        paño(m,-5.921,-2.36,.017,2.882,0.,n=2)
        paño(m,2.36,5.927,.017,2.882,0.,n=2)
        m.caja(-5.96,5.963,2.851,3.018,-.217,.187)
        m.objeto('Pasillo de llegadas junto a la línea de embarque',luz=1.214)
        J.placa('No passeu  ·  No pasar',0.,2.797,.211,8.914,h=.484,
                fondo='js-llegadas',techo=13.434)
        J.placa('Eixida  ·  Salida',0.,2.816,-.211,8.914,h=.455,giro=180,
                fondo='js-menta')
    # A la salida del control se ven las seis cabeceras reales.
    J.placa('Vies  ·  Vías   1 — 6',2.241,3.038,-162.43,6.182,h=.509,
            fondo='js-rotulo',giro=180,techo=13.301)
    J.placa('Vies  ·  Vías   7 — 9',24.711,3.077,-162.264,6.348,h=.49,
            fondo='js-rotulo',giro=-90,techo=13.022)


def banco_blanco(l):
    """Asiento corrido ondulado de listones claros sobre bastidor oscuro."""
    m=Malla('js-marco')
    def punto(u):
        a,b=(u/l)*math.tau,.663
        return u-l*.5,b*math.sin(a),math.degrees(math.atan2(-b*math.tau/l*math.cos(a),1.))
    for dv in (-.232,.232):
        m.extruir(rect(0.,0.,.071,.072),
            [(punto(u)[0],.367,punto(u)[1]+dv) for u in np.linspace(0.,l,43)])
    for u in np.linspace(.331,l-.331,max(3,round(l/1.697))):
        x,z,g=punto(u)
        for s in (-1,1):
            m.caja(x-.047,x+.047,.024,.388,z+s*.234-.052,z+s*.234+.052)
        m.caja(x-.061,x+.061,.012,.039,z-.295,z+.295)
    m.mat='js-marfil'
    for u in np.arange(.055,l-.044,.079):
        x,z,g=punto(u)
        m.prisma(rect(x,z,.061,.814,g),.394,.467,sin='-y')
    return m.objeto('Listones del banco corrido',luz=1.48)


def cartel_comercial():
    m=Malla('js-marco')
    m.caja(-.762,.762,.003,.138,-.308,.308,.011)
    m.caja(-.686,.686,.124,2.419,-.224,.224,.019)
    for s in (-1,1):
        m.mat='js-horchata'
        m.caja(-.628,.628,.237,2.357,.204*s,.227*s)
        m.mat='js-azahar'
        O.disco(m,.024,1.31,s*.234,.419,n=30,cara=s)
        m.mat='js-menta'
        for i in range(6):
            y=.801-.088*i
            m.caja(-.609+i*.054,.609-i*.026,y,y+.042,.226*s,.241*s)
        m.mat='js-blanco'
        F.texto(m,'València',0.,1.911,s*.248,.166,giro=0 if s>0 else 180)
        F.texto(m,'Orxata',0.,1.281,s*.249,.135,giro=0 if s>0 else 180)
    return m.objeto('Mupi junto al embarque',luz=.725)


def mobiliario():
    repetir(banco_blanco(8.739),[(-11.717,0.,-180.108,0.),(8.294,0.,-180.016,180.)])
    repetir(cartel_comercial(),[(-20.831,0.,-177.191,67.),(-11.718,0.,-183.638,19.),
                                 (21.033,0.,-173.411,-61.),(31.479,0.,-219.087,-90.)])
    for x in (-15.4,20.):
        with marco(x,-184.):
            m=Malla('js-marco')
            m.caja(-.461,.461,2.294,3.792,-.461,.461,.012,sin='-y +y')
            m.caja(-.78,.78,3.647,3.79,-.786,.786)
            m.objeto('Monitores de información sobre el pilar',luz=.543)
            for i in range(4):
                d=i*90.
                u,v=.769*math.sin(math.radians(d)),.769*math.cos(math.radians(d))
                objeto('monitor-colgado','P0',u,3.647,v,d,uso='salidas',pagina=i%2)
                objeto('banco-vestibulo','P0',u*.995,0.,v*.995,d)
    J.espera('P0',-20.996,0.,-161.903,filas=2,columnas=3,giro=90,paso=2.416)
    J.espera('P0',24.827,0.,-157.719,filas=2,columnas=2,giro=-90,paso=2.429)
    for x,z in [(-22.861,-174.789),(-15.403,-182.183),(-6.793,-180.373),
                (13.186,-180.257),(20.112,-182.175),(31.789,-196.273),
                (31.784,-227.899),(27.589,-241.643)]:
        objeto('papelera','P0',x,0.,z)
    B.palma([(x,0.,z,g,s) for x,z,g,s in
             [(-5.764,-187.394,32,.939),(-17.073,-187.198,67,1.102),
              (24.538,-186.036,87,1.116),(27.856,-229.333,91,1.056)]],
            maceta='js-junta',semilla=93,frondas=10)


def taxis():
    # Calzada de la terminal en el costado de Bailén y parada norte.
    p=Polygon([(-91.71,-221.439),(-50.922,-261.107),(74.12,-261.107),
               (74.12,-252.024),(-44.771,-252.024),(-91.784,-207.111)])
    F.pavimento(p,-.004,'asfalto','Rodadura de la parada de taxis',luz=.863)
    m=Malla('pintura-vial')
    for x in np.arange(-43.251,74.,5.673):
        m.tapa(rect(x,-256.699,2.687,.134),.002)
    for t in np.arange(0.,1.,.092):
        m.tapa(rect(-90.524+t*42.11,-216.891-t*39.619,2.566,.113,43.24),.002)
    for x in np.arange(25.742,33.89,.978):
        m.tapa(rect(x,-256.621,.438,8.761),.003)
    m.mat='js-banda'
    m.tapa(rect(5.041,-252.489,35.226,.164),.004)
    m.objeto('Marcas viales de la parada',luz=.388)
    for x in np.arange(-42.381,41.66,4.638):
        if abs(x-30.174)>4.161:
            objeto('bolardo','P0',x,-.011,-250.541)
    for x,z,giro in [(-37.539,-253.989,90.),(-30.751,-254.118,90.),
                     (-9.415,-254.226,90.),(-1.854,-254.062,90.),
                     (11.627,-254.108,90.),(18.613,-254.056,90.),
                     (-65.726,-229.311,133.),(-72.846,-222.634,133.)]:
        objeto('taxi-valencia','P0',x,-.004,z,giro)
    m=Malla('js-marco')
    m.caja(-.105,.105,.0,.378,-.105,.105,.011,sin='-y')
    m.caja(-.061,.061,.315,5.497,-.061,.061)
    m.caja(-.721,.721,5.441,5.578,-.214,.214,.011)
    m.mat='opalo'
    for s in (-1,1):
        m.caja(.143*s,.606*s,5.417,5.453,-.143,.143,sin='+y')
    repetir(m.objeto('Farolas de la parada',luz=.422),[
        (x,-.011,-249.551) for x in (-45.643,-28.61,-12.471,4.711,21.754,39.011)]+
        [(-78.246,-.011,-209.991,45.),(-66.143,-.011,-222.686,45.)])


def servicios():
    with capa(nivel='P0',parte='services'):
        panel_salidas()
        mobiliario()
        taxis()



def citas():
    J.referencia('portada', 'La cubierta y los accesos desde la plaza', (-140.12, 29.197, -262.51),
                 (-4.071, 5.769, -175.23), 37, 'https://www.idom.com/wp-content/uploads/2019/02/Joaquin_Sorolla_Station_01_Architecture_IDOM_photos_Alfonso_Calza.jpg', 'idom5')
    J.referencia('entrada', 'Letrero al acceso principal', (-76.327, 1.642, -174.398),
                 (-41.221, 4.716, -179.216), 31, 'https://www.seat61.com/images2/valencia-joaquin-sorolla.jpg', 'sv0')
    J.referencia('porche', 'Bajo el alero desde Bailén', (-33.501, 1.687, -207.704),
                 (-39.235, 2.37, -179.54), 41, 'https://www.idom.com/wp-content/uploads/2019/02/Joaquin_Sorolla_Station_02_Architecture_IDOM_photos_Alfonso_Calza.jpg', 'idom6')
    J.referencia('aparcamiento', 'Acceso desde el aparcamiento', (-27.347, 1.633, -109.123),
                 (-48.619, 3.546, -131.451), 35, 'File:Valencia-Joaquin-Sorolla-Station-300416.JPG', 'i37')
    J.referencia('banda', 'Fachada del andén uno', (-32.448, 1.621, -119.21),
                 (-25.511, 3.21, -91.131), 43, 'https://www.idom.com/wp-content/uploads/2019/02/Joaquin_Sorolla_Station_06_Architecture_IDOM_photos_Alfonso_Calza.jpg', 'idom8')
    J.referencia('vestibulo', 'Vestíbulo de alta velocidad', (-22.541, 6.854, -181.949),
                 (2.106, 3.822, -163.45), 59, 'https://www.idom.com/wp-content/uploads/2019/02/Joaquin_Sorolla_Station_05_Architecture_IDOM_photos_Alfonso_Calza.jpg', 'idom7')
    J.referencia('techo', 'Paraguas de acero sobre el vestíbulo', (-21.453, 1.614, -175.531),
                 (8.945, 5.946, -178.546), 57, 'https://www.seat61.com/images2/valencia-joaquin-sorolla2.jpg', 'sv1')
    J.referencia('panel', 'Panel de salidas y llegadas', (-3.113, 1.662, -183.693),
                 (3.036, 3.008, -169.132), 39, 'https://www.seat61.com/images2/valencia-joaquin-sorolla3.jpg', 'sv2')
    J.referencia('banco', 'Banco curvo y andenes de salida', (8.862, 1.657, -183.712),
                 (-1.081, 2.711, -169.63), 46, 'File:Valencia-Joaquín_Sorolla.jpg', 'i38')
    J.referencia('casas', 'Taquillas de viajeros', (1.109, 1.57, -181.537),
                 (10.429, 1.653, -187.152), 37, 'https://www.seat61.com/images2/valencia-js-iryo.jpg', 'sv4')
    J.referencia('billetes', 'Venta de billetes y atención al cliente', (9.403, 1.611, -178.482),
                 (16.883, 1.819, -187.171), 34, 'https://www.seat61.com/images2/valencia-js-tickets.jpg', 'sv5')
    J.referencia('tiendas', 'Galería y oficina de turismo', (29.277, 1.582, -181.369),
                 (32.992, 1.742, -190.513), 38, 'https://www.seat61.com/images2/valencia-tourist-office.jpg', 'sv9')
    J.referencia('cafe', 'Restauración en la entrada', (-43.734, 1.63, -159.655),
                 (-53.447, 1.622, -160.873), 43, 'https://www.seat61.com/images2/valencia-js-cafe.jpg', 'sv10')
    J.referencia('sala', 'Entrada a Sala Club', (40.462, 1.627, -162.287),
                 (35.921, 1.416, -158.427), 49, 'https://www.seat61.com/images2/valencia-js-salaclub3.jpg', 'sv6')
    J.referencia('escala', 'Escalera de la Sala Club', (34.131, 1.522, -152.841),
                 (40.619, 1.449, -148.178), 48, 'https://www.seat61.com/images2/valencia-js-salaclub.jpg', 'sv8')
    J.referencia('bar', 'Café en la Sala Club', (41.381, 1.553, -142.22),
                 (46.161, 1.382, -140.25), 42, 'https://www.seat61.com/images2/valencia-js-salaclub2.jpg', 'sv7')
    J.referencia('tope', 'La cabecera de las vías de alta velocidad', (30.791, 1.644, -150.847),
                 (16.341, 2.587, -138.605), 48, 'File:València_Joaquín_Sorolla_station_2023_2.jpg', 'i40')
    J.referencia('anden', 'Pilares y andén de las vías 3 y 4', (4.691, 1.602, -117.771),
                 (6.894, 2.19, -88.91), 37, 'File:Tren_AVE,_en_la_estación_de_Valencia,_España,_Serie_112_de_Renfe.JPG', 'i31')
    J.referencia('tren', 'El lateral del bloque G', (29.293, 1.626, -146.283),
                 (27.513, 2.223, -121.247), 38, 'File:L04_224_Bf_Valencia_Joaquín_Sorolla,_112_xxx.jpg', 'i14')
    J.referencia('alcance', 'Los tres andenes de alta velocidad', (17.612, 1.597, -136.824),
                 (9.293, 2.15, -123.309), 47, 'https://www.seat61.com/images2/valencia-joaquin-sorolla4.jpg', 'sv3')
    J.referencia('convencional', 'Andenes de ancho ibérico', (66.363, 1.663, -118.311),
                 (63.722, 2.073, -85.881), 44, 'File:València_Joaquín_Sorolla_station_2023_3.jpg', 'i41')
    J.referencia('taxi', 'Aproximación al vestíbulo norte', (65.573, 1.621, -325.971),
                 (11.975, 4.386, -226.23), 27, 'https://www.seat61.com/images2/valencia-js-taxi.jpg', 'sv11')
    tesis=('https://riunet.upv.es/server/api/core/bitstreams/'
           'd825a263-6357-46c1-9133-fda451105610/content')
    J.cotas([
        ('Módulo del paraguas, lado transversal',14.,DELTA),
        ('Paso longitudinal de los paraguas',14.,ANDENES[1]-ANDENES[0]),
        ('Altura del paraguas sobre el andén',8.,alto(0.)),
        ('Altura de la cubierta del vestíbulo',14.,alto(-170.)),
        ('Diferencia entre ambas cubiertas',6.,YH-YA),
    ],tesis+'#page=111',
       'J. B. Font Torres, tesis doctoral UPV, p. 111. Los 14 × 14 m se refieren al paraguas. '
       'El intereje transversal incluye además la banda de luz.')
    J.cotas([
        ('Altura total del bloque G',7.,YG),
    ],tesis+'#page=117','Font Torres, p. 117. Bloque longitudinal entre los dos anchos de vía.')
    J.cotas([
        ('Ancho de la isla de vías 1 y 2',10.,E.anden(1)['w']),
        ('Ancho de la isla central',10.,E.anden(3)['w']),
        ('Ancho de la isla de vías 5 y 6',10.,E.anden(5)['w']),
    ],tesis+'#page=118','Font Torres, p. 118. Cota nominal de Adif. '
       'Los bordes del modelo respetan el gálibo de los ejes cartografiados.')
    J.cotas([
        ('Ancho nominal del andén de vía 9',5.,E.anden(9)['w']),
    ],tesis+'#page=119','Font Torres, p. 119. El modelo toma el ancho de la plataforma de la ficha.')
    J.cotas([
        ('Longitud de la isla de vías 1 y 2',227.,E.anden(1)['d']),
        ('Longitud de la isla de vías 3 y 4',409.,E.anden(3)['d']),
        ('Longitud de la isla de vías 5 y 6',227.,E.anden(5)['d']),
        ('Longitud del andén de vía 7',185.,E.anden(7)['d']),
        ('Longitud del andén de vía 8',374.,E.anden(8)['d']),
        ('Longitud del andén de vía 9',400.,E.anden(9)['d']),
    ],tesis+'#page=120',
       'Adif, tabla 5 e imagen 55, pp. 120–121 de Font Torres. Se contrasta el esquema previo '
       'con los contornos de la ficha, distintos tras las obras de ampliación. '
       'Las superficies del modelo incluyen los remates y accesos de cabecera.')
    J.cotas([
        ('Ancho de la franja amarilla de borde',.10,.10),
    ],tesis+'#page=121','Señalización horizontal descrita en la p. 121.')
    for k,j,n in [(3243,2,'Frente oblicuo del restaurante del bloque D'),
                  (3245,1,'Fachada de la parafarmacia'),(3246,3,'Frente de billetes de iryo'),
                  (3247,11,'Frente de venta de billetes de ten fe'),
                  (3253,1,'Frente de la cafetería en el bloque A'),
                  (3257,1,'Cuarto módulo de alquiler de coches'),
                  (3268,0,'Frente de información turística'),
                  (3269,8,'Acceso desde el aparcamiento'),
                  (3269,6,'Cortina de vidrio de la entrada principal'),
                  (3269,15,'Paso desde la explanada de taxis')]:
        p=list(recinto(k).exterior.coords)
        w=math.dist(p[j],p[j+1])
        medida(n,round(w,2),w,'https://www.openstreetmap.org/way/'+str(1278930000+k),
                'Longitud calculada sobre el tramo de la planta pública de OpenStreetMap. '
                'Se conservan los vértices en coordenadas locales, sin atribuirles precisión topográfica.')
    E.notas.extend([
        'Arquitectura de Luis Almeida y Elvira Puchades, ACXT/IDOM. Referencia de proyecto '
        'https://www.idom.com/proyecto/estacion-alta-velocidad-joaquin-sorolla/ '
        'y fotografías de Alfonso Calza. Plegado de la cubierta y tirantes deducidos de las vistas.',
        'Se han consultado la planta de bloques de Adif, gráfico 9, y los accesos del gráfico 49 '
        'en las pp. 112 y 116 de la tesis de Juan Bautista Font Torres. La nave se registra sobre '
        'los ejes del plano de juego, sin trasladar a los trenes ni a los viajeros a versiones históricas de las vías.',
        'Los polígonos del vestíbulo y los veinte locales proceden de OpenStreetMap. '
        'Las marcas comerciales, los mostradores y los accesorios son ilustrativos.',
        'Dos alturas de Sala Club según el gráfico de bloques y la memoria. '
        'El interior de la sala, el sofá y la escalera curva se interpretan a partir de las fotos de The Man in Seat 61. '
        'La planta superior es escenográfica. El recorrido jugable utiliza el nivel de los andenes.',
        'La pavimentación, iluminación y señalética representan el espacio de viajeros. '
        'No se simulan instalaciones técnicas ni una fase específica de obra.',
    ])


def modela():
    global E
    E=estacion('03216')
    E.singular=True
    F.materiales()
    J.materiales()
    materiales()
    if toca('via'):
        via()
    if toca('naves'):
        naves()
    if toca('entrada'):
        entrada()
    if toca('vestibulo'):
        vestibulo()
    if toca('laterales'):
        laterales()
    if toca('locales'):
        locales()
    if toca('sala'):
        sala()
    if toca('servicios'):
        servicios()
    O.agrupar_pequenos(540,20)
    citas()


if __name__ in ('estacion', '__main__'):
    modela()
