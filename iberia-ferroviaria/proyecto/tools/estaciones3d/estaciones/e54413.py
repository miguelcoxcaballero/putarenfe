"""Málaga María Zambrano. La estación, el hotel y la galería Vialia.

El plano de viajeros fija los ejes, las toperas, los dos anchos de vía, las
comunicaciones entre cotas y la distribución de los locales. La marquesina se
escalona en cuatro vanos sobre cinco alineaciones de apoyos. En la boca de Cercanías solo se representa el tramo
de las dos vías frente a los andenes, sin reproducir el túnel de acceso.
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
CAB=-150.82
PUERTA=-248.97
FRENTE=-249.12
NORTE=-173.64
PASO=6.75
YCOM=6.4
YNC=-8.
TREN_N1=-95.
MONTANTES=(-34.2,-19.5,-4.75,10.9,25.)
FINAL=(272.56,272.56,223.16,142.29)
# Correspondencia entre faldones y ejes de pilares, de la cabecera hacia la playa.
LUCES=tuple(zip(MONTANTES,MONTANTES[1:],FINAL))
PALETA=('mz-bermellon','mz-coral','mz-ocre','mz-flan','mz-turron','mz-rubi','mz-claro','mz-tiza')
CENITAL=(-56.7,-187.2,5.75)


def toca(k):
    return not SOLO or k in SOLO


def materiales():
    B.materiales()
    material_propio('mz-esmalte','acero-pintado',color=[1.,1.,1.],metal=.09,rug=[.21,.357])
    for nombre,tono,w,d,junta,b in [
        ('losa',[.276,.282,.294],.842,.425,[.178,.179,.165],.18),
        ('anden',[.306,.312,.301],.89,.448,[.187,.176,.162],.212),
        ('borde',[.628,.588,.459],.93,.918,[.241,.224,.183],.254),
        ('borde-rojo',[.811,.614,.455],.793,.448,[.383,.315,.277],.32),
        ('pilar',[.394,.362,.322],1.22,.86,[.17,.169,.158],.21),
        ('gris',[.39,.404,.392],.982,.978,[.093,.082,.062],.127),
        ('verde',[.061,.088,.079],.976,.989,[.045,.038,.025],.118),
        ('rosa',[.247,.116,.085],.966,.98,[.097,.071,.047],.129),
        ('marfil',[.735,.723,.649],.987,.976,[.264,.25,.24],.133),
        ('plaza',[.465,.434,.386],.682,.344,[.189,.163,.157],.337),
        ('acera',[.426,.305,.236],.335,.336,[.226,.189,.181],.313)]:
        material_propio('mz-'+nombre,'granito-liso',color=tono,losa=[w,d],
            junta=.0045,rejunte=junta,tono_losa=.071,rug=[b,b+.136])
    for n,c,m,r in [
       ('blanco',[.84,.827,.774],.18,[.224,.437]),
       ('tiza',[.9,.883,.837],.06,[.192,.325]),
       ('cerco',[.715,.736,.751],.35,[.186,.366]),
       ('plata',[.56,.576,.599],.661,[.189,.351]),
       ('aluminio',[.372,.398,.417],.76,[.211,.398]),
       ('junta',[.167,.183,.185],.62,[.324,.494]),
       ('marco',[.057,.069,.076],.625,[.203,.389]),
       ('negro',[.012,.013,.019],.374,[.263,.549]),
       ('rotulo',[.027,.073,.092],.127,[.221,.355]),
       ('merida',[.021,.17,.631],.181,[.19,.47]),
       ('menta',[.025,.271,.157],.088,[.218,.348]),
       ('cian',[.034,.499,.483],.131,[.189,.349]),
       ('origen',[.042,.482,.207],.115,[.211,.378]),
       ('violeta',[.23,.045,.099],.058,[.231,.405]),
       ('sol',[.957,.596,.059],.078,[.212,.347]),
       ('bermellon',[.758,.071,.034],.064,[.184,.331]),
       ('coral',[.961,.146,.069],.073,[.198,.301]),
       ('ocre',[.927,.439,.104],.094,[.184,.344]),
       ('flan',[.931,.744,.409],.059,[.188,.31]),
       ('turron',[.747,.525,.287],.047,[.219,.322]),
       ('rubi',[.57,.026,.027],.064,[.201,.343]),
       ('claro',[.974,.783,.679],.05,[.199,.326])]:
        material_propio('mz-'+n,'acero-pintado',color=c,rug=r,metal=m)
    for n,c,o,t,media,r in [
        ('vidrio',[.505,.618,.675],.177,.872,[.175,.248,.273],[.043,.121]),
        ('vidrio-sol',[.359,.481,.47],.444,.559,[.116,.163,.182],[.059,.175]),
        ('azul',[.349,.463,.517],.585,.439,[.106,.151,.208],[.063,.149]),
        ('lucernario',[.847,.88,.916],.217,.761,[.681,.739,.783],[.197,.358]),
        ('mate',[.906,.924,.941],.684,.573,[.662,.724,.754],[.236,.421])]:
        material_propio('mz-'+n,'vidrio' if n not in ('lucernario','mate') else 'policarbonato',
            color=c,opacidad=o,transmite=t,media=media,rug=r)
    for n,c,b in [('neon',[.016,.138,.984],3.7),('calido',[1.,.703,.424],4.7),
                  ('nube',[1.,.963,.904],1.7),('halo',[.886,.932,.998],2.96)]:
        material_propio('mz-'+n,'lampara',color=c,brillo=b)
    material_propio('mz-solera','techo-placa',color=[.745,.741,.7],losa=[1.54,1.52],
        junta=.011,rejunte=[.17,.18,.188],rug=[.227,.472])
    material_propio('mz-cubierta','chapa',color=[.572,.593,.604],metal=.64,rug=[.251,.417])
    material_propio('mz-arista','chapa',color=[.341,.376,.378],metal=.583,rug=[.284,.431])
    material_propio('mz-placa','caliza-lisa',color=[.673,.57,.45],losa=[1.349,.755],
        junta=.009,rejunte=[.219,.19,.171],tono_losa=.078,rug=[.224,.404])
    material_propio('mz-hotel','caliza-lisa',color=[.698,.684,.625],losa=[1.213,.787],
        junta=.007,rejunte=[.18,.167,.147],tono_losa=.049,rug=[.289,.415])
    material_propio('mz-estria','podotactil',color=[.728,.711,.603],losa=[.4,.4],junta=.004)
    material_propio('mz-botones','podotactil',color=[.781,.659,.471],losa=[.4,.4],junta=.0034)
    material_propio('mz-banda','pintura-vial',color=[.858,.663,.141])
    material_propio('mz-fleje','pintura-vial',color=[.769,.69,.486])
    material_propio('mz-fieltro','moqueta',color=[.046,.059,.063])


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


def paño(m,a,b,y0,y1,z,vidrio='mz-vidrio',metal='mz-plata',n=None,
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
    F.pavimento(pol,.006,'mz-estria','Guía táctil de las circulaciones',luz=.57)
    m=Malla('mz-marfil')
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





def cilindro(m,x,z,y0,y1,r,n=10):
    m.torno([(0,y0),(r,y0),(r,y1),(0,y1)],x,z,n=n)


def fotocelula(m,x,z,y0,radio=.17,fondo=.11):
    m.mat='mz-marco'
    m.torno([(0,y0-fondo),(radio,y0-fondo),(radio,y0),(0,y0)],x,z,n=12)
    m.mat='mz-nube'
    m.torno([(0,y0-fondo-.005),(radio*.762,y0-fondo-.005),
             (radio*.762,y0-fondo)],x,z,n=12)


def frente(a,b,y0,y1,mat='mz-vidrio',n=None,metal='mz-plata',div=2,nombre='Muro de vidrio'):
    x,z,giro,w=orientacion(a,b)
    with marco(x,z,giro):
        m=Malla(metal)
        paño(m,-w*.5,w*.5,y0,y1,0.,mat,metal,n,div)
        m.objeto(nombre,luz=1.3)


class Malla(O.Policromia):
    # Las tintas de los paneles comparten reflectancia. El color va por
    # vértice, de modo que no se genera una llamada por cada local.
    paleta=frozenset(PALETA+('mz-blanco','mz-rotulo','mz-merida','mz-menta',
           'mz-cian','mz-origen','mz-violeta','mz-sol','mz-negro'))
    esmalte='mz-esmalte'


def pilares():
    """Cuatro tubos por fuste, en los ejes vistos en los andenes."""
    for x,zfin in zip(MONTANTES,(FINAL[0],FINAL[0],FINAL[1],FINAL[2],FINAL[3])):
        for z in np.arange(-100.5,zfin+.1,2*PASO):
            yield x,z


def relleno_terminal():
    # Entre las toperas escalonadas y la fachada del edificio de viajeros.
    F.cabecera('P0',CAB,'mz-anden',-38.63,28.94,-136.85)
    with capa(nivel='P0',parte='rails'):
        for a,b,zf in [(-38.63,-36.2,274.05),(27.25,28.94,142.50)]:
            F.losa(box(a,-136.85,b,zf),0.,1.02,sup='mz-anden',inf=None,
                nombre='Remate del andén exterior',luz=2.1)
        m=Malla('mz-junta')
        for t in E.vias.values():
            if t['level']!='P0':continue
            x,z=t['x'],t['z0']
            m.tapa(rect(x,z-.134,3.349,.187),.004)
            m.mat='mz-pilar'
            m.caja(x-1.6,x+1.6,-.356,.238,z-.083,z+.233,.021,sin='-y')
            m.mat='mz-junta'
        # Entrevía embaldosada y canales oscuros a ras del hormigón.
        for n in ('1','3','5','7'):
            t,r=E.vias[n],E.vias[str(int(n)+1)]
            a,b=max(t['z0'],r['z0']),min(t['z1'],r['z1'])
            x=(t['x']+r['x'])*.5
            w=min((r['x']-t['x']-3.04)*.5,.722)
            m.mat='mz-pilar'
            m.caja(x-w,x+w,-1.,-.831,a,b,sin='-y')
            m.mat='mz-junta'
            m.caja(x-w*.792,x+w*.792,-.834,-.824,a+.15,b-.05,sin='-y')
            for z in np.arange(a+1.53,b,3.1):
                m.caja(x-w*.791,x+w*.791,-.824,-.819,z-.021,z+.021,sin='-y')
        m.objeto('El canal de las entrevías y las cabeceras',luz=.496)
        m=Malla('mz-aluminio')
        for x,zf in [(-38.335,274.05),(28.52,142.50)]:
            for a,b in [(-69.1,zf)]:
                m.caja(x-.058,x+.058,0.,.236,a,b,sin='-y')
                for z in np.linspace(a,b,max(2,round((b-a)/3))):
                    m.caja(x-.027,x+.027,.236,1.51,z-.036,z+.036,sin='-y')
                for y in (.63,1.102,1.49):
                    m.caja(x-.034,x+.034,y-.027,y+.027,a,b)
        m.objeto('Pretil del andén exterior',luz=.441)
    # La escena urbana toma como origen el fondo del nivel inferior. El muro
    # de apoyo termina en el borde de la propia plataforma del ferrocarril.
    with capa(nivel='P0',parte='base'):
        pol=unary_union([box(-38.65,CAB,28.94,143.),
            box(-36.2,142.,27.25,190.5),box(-36.2,189.,14.32,275.1),
            box(-38.64,142.,-35.,274.05),box(-36.2,274.,-.8,334.),
            box(-.84,274.,4.75,316.5)])
        F.losa(pol,-1.024,8.05,mat='hormigon',sup='mz-pilar',inf=None,
               nombre='Plataforma portante sobre la cota de Cercanías',luz=.398)


def placas_tope():
    # En los primeros metros de cada vía los indicadores se leen sobre la
    # puerta de embarque. Cabezal de dos tubos, sobre el plano de las toperas.
    m=Malla('mz-plata')
    m.caja(-1.28,1.28,4.582,4.691,-.089,.089,.009)
    for x in (-1.196,1.196):
        cilindro(m,x,0.,4.64,9.23,.032,8)
    m.mat='mz-rotulo'
    m.caja(-.719,.719,3.056,4.59,-.085,.085,.014)
    m.mat='mz-menta'
    m.caja(-.733,-.59,3.032,4.617,-.092,.092)
    m.mat='mz-tiza'
    F.texto(m,'Vía',.068,4.176,.09,.19)
    for s in (-1,1):
        m.caja(s*.586-.03,s*.586+.03,4.61,4.781,-.102,.102,.008)
    repetir(m.objeto('Indicador de cabecera',luz=.515),
        [(t['x'],0.,t['z0']-.672,180.) for t in E.vias.values() if t['level']=='P0'])
    for n,t in E.vias.items():
        if t['level']!='P0':continue
        x,z=t['x'],t['z0']-.672
        with marco(x,z,180.):
            m=Malla('mz-tiza')
            F.texto(m,n,.069,3.227,.091,.769,ancho=.679)
            # La flecha apunta hacia la plataforma asignada.
            signo=1. if E.anden(n)['x']<x else -1.
            u=.512*signo
            for du,dy in [(-.139*signo,.149),(-.143*signo,.004),(-.007*signo,.14)]:
                barra(m,(u,3.117,.102),(u+du,3.117+dy,.102),'pletina13x23')
            m.objeto('Vía '+n,luz=0.)


def via():
    # La cubierta apoyada sobre los pilares permite suspender el pórtico de
    # electrificación. Fuera de la nave vuelven a aparecer los postes.
    def apoyos(z,xs):
        cifras=[]
        for x,zf in zip(MONTANTES,(FINAL[0],FINAL[0],FINAL[1],FINAL[2],FINAL[3])):
            if z>=zf and xs[0]-5.<x<xs[-1]+5.:
                cifras.append(x)
        return cifras
    F.patio('P0',mat='hormigon')
    F.andenes('P0','mz-anden','mz-borde',ancho=.922,tactil='mz-botones',linea='mz-banda')
    F.via('P0',placa=True,simple=False)
    postes=F.catenaria('P0',paso=4*PASO,alto=6.136,origen=-127.5,
        celosia=True,apoyos=apoyos,simple=True)
    zonas=[box(x-.51,z-.48,x+.51,z+.48) for x,z in pilares()]
    zonas.extend([box(-38.6,CAB,28.94,-115.)])
    F.mobiliario('P0',postes,evitar=zonas,intervalo=94.,maximos=5,bancos=3,
                 brazo=3.693,mat='mz-rotulo',parejas=False)
    relleno_terminal()
    with capa(nivel='P0',parte='rails'):
        placas_tope()
        m=Malla('mz-cerco')
        for x,z in pilares():
            if abs((z+127.5)%(4*PASO))<.1:
                for s in (-1,1):
                    m.caja(x+s*.182-.048,x+s*.182+.048,6.108,6.806,z-.21,z+.21)
                m.caja(x-.303,x+.303,6.742,6.795,z-.297,z+.297)
        for x in MONTANTES:
            cilindro(m,x,-127.5,6.182,7.968,.067,8)
        m.objeto('Sujeción de los pórticos al haz de tubos',luz=0.)


def paredes_anden():
    """Paneles vítreos de color y friso luminoso sobre los asientos."""
    m=Malla('mz-gris')
    z0,z1=-95.,59.
    for s,x in [(-1,32.637),(1,51.683)]:
        def arista(p,q):
            return tuple(sorted((x-s*p,x-s*q)))
        m.mat='mz-gris'
        m.caja(*arista(-.483,-.02),-.035,5.984,z0,z1,sin='-y +y')
        m.mat='mz-cerco'
        m.caja(*arista(-.012,.077),-.016,.209,z0,z1,sin='-y')
        # Despiece reproducido en bandas de colores. El ritmo cambia de una
        # pared a otra como sucede en la galería subterránea.
        colores=(0,0,1,6,2,1,0,3,7,5,0,7,1,6,4,0,1,0,2,3,6,0)
        paso=(z1-z0)/143
        for i in range(143):
            a=z0+paso*i
            for j,(b,c) in enumerate(((.218,1.091),(1.102,2.284),(2.295,3.319))):
                k=(i+(j*7 if i%7 in (3,5) else 0)+3*s)%len(colores)
                m.mat=PALETA[colores[k]]
                m.caja(*arista(-.025,.032),b,c,a+.007,a+paso-.007,sin='-y +y -z +z')
        m.mat='mz-cerco'
        for y in (1.094,2.288,3.347):
            m.caja(*arista(.021,.043),y-.014,y+.014,z0,z1)
        m.mat='mz-blanco'
        m.caja(*arista(-.01,.617),3.347,5.602,z0,z1,sin='+y')
        m.mat='mz-junta'
        m.caja(*arista(.211,.834),3.187,3.388,z0,z1,sin='+y')
        m.mat='mz-halo'
        m.caja(*arista(.472,.842),3.153,3.19,z0,z1,sin='+y')
        for z in np.linspace(-91.,55.,14):
            luz_panel(x-s*.674,3.105,z,.491,8.981,lm=19856,color=(.982,.968,1.),
                      nivel='N1',visible=False)
        for z in np.arange(-92.,58.,21.95):
            with marco(x-s*.113,z,90. if s<0 else -90.):
                placa_anden_inferior()
            for u in (-2.67,2.67):
                objeto('banco-anden','N1',x-s*.683,0.,z+u,90 if s<0 else -90)
            objeto('papelera','N1',x-s*.707,0.,z+4.57)
    m.objeto('Friso de color y contrazócalos del apeadero',luz=2.031)
    # La viga caja se abre junto al anden. Las luminarias lineales se
    # empotran en su voladizo y dejan a la vista los nervios de hormigón.
    m=Malla('hormigon-liso')
    m.caja(32.163,52.153,5.825,6.223,-95.,59.,sin='+y')
    m.mat='mz-cerco'
    for z in np.linspace(-95.,59.,55):
        m.caja(32.49,51.93,5.661,5.837,z-.175,z+.175,sin='+y')
    for x in (37.21,39.46,42.15,44.82,47.26):
        m.mat='mz-junta'
        m.caja(x-.047,x+.047,5.552,5.708,-95.,59.,sin='+y')
        for z in np.arange(-91.15,59.,8.55):
            m.mat='mz-marco'
            m.caja(x-.143,x+.143,5.406,5.603,z-.209,z+.209,sin='+y')
    with capa(nivel='N1',parte='cover'):
        m.objeto('Bandejas y viguetas sobre las vías pasantes',luz=1.392)
    for z in np.linspace(-91.,55.,13):
        for x in (37.10,47.15):
            luz_panel(x,5.255,z,.703,5.317,lm=14610,color=(1.,.945,.862),nivel='N1',visible=False)

    for x,n in [(35.425,'10'),(48.871,'11')]:
        for i,z in enumerate((-88.,-39.,14.,55.)):
            u=x+.79 if n=='10' else x-.79
            objeto('monitor-colgado','N1',u,4.118,z,180.,uso='anden',via=n)
            objeto('monitor-colgado','N1',u,4.118,z+.239,0.,uso='anden',via=n)
            objeto('reloj-doble','N1',x+(-.682 if n=='10' else .682),3.736,z)
            m=Malla('mz-rotulo')
            m.caja(x-1.42,x+1.42,3.293,4.153,z-.128,z+.35,.022)
            m.mat='mz-plata'
            for du in (-1.25,1.25):
                cilindro(m,x+du,z+.1,4.131,5.83,.029,7)
            m.mat='mz-tiza'
            for s in (-1,1):
                F.texto(m,n,x+(-1.07 if n=='10' else 1.07),3.502,z+(.352 if s==1 else -.132),
                        .282,ancho=.493,giro=0 if s==1 else 180)
            m.objeto('Teleindicadores de vía '+n,luz=.72)


def placa_anden_inferior():
    m=Malla('mz-rotulo')
    m.caja(-1.713,1.713,1.565,2.056,-.086,.027,.014)
    m.mat='mz-rubi'
    m.caja(-1.73,-1.167,1.554,2.066,.028,.046)
    m.mat='mz-tiza'
    F.texto(m,'C',-1.45,1.652,.049,.297)
    F.texto(m,'Málaga María Zambrano',.25,1.713,.033,.168,ancho=2.612)
    m.objeto('Placa del apeadero',luz=.51)


def apeadero():
    # El corredor de acceso se resuelve en una caja abierta al paso desde ambos
    # andenes. Se conserva libre la proyección vertical de las dos escaleras.
    F.losa(box(32.42,-133.27,51.944,TREN_N1),0.,1.021,
           sup='mz-anden',inf=None,nombre='Desembarco subterráneo',luz=3.042)
    m=Malla('mz-gris')
    for x in (32.484,51.849):
        m.caja(x-.189,x+.189,-.637,7.53,-133.36,-95.,sin='-y +y')
        s=1 if x<42. else -1
        for i in range(34):
            a=-133.27+i*1.126
            m.mat=PALETA[(i+2)%8]
            m.caja(x+s*.18,x+s*.231,.14,3.34,a+.021,a+1.126,sin='-y +y -z +z')
        m.mat='mz-tiza'
        m.caja(x+s*.18,x+s*.298,3.281,3.369,-133.24,-95.)
        m.mat='mz-gris'
    m.caja(32.27,52.13,-.02,7.55,-133.51,-133.247,sin='-y +y')
    # Cubierta a ras de urbanización. La losa de P0 forma el resto del techo.
    m.caja(32.27,52.13,5.73,7.521,-97.98,-95.001,sin='+y')
    m.mat='mz-gris'
    for x in (32.46,51.9):
        m.caja(x-.25,x+.25,-1.,6.11,59.,106.,sin='-y')
    m.caja(32.11,52.3,5.85,6.25,59.,106.,sin='+y')
    m.mat='mz-negro'
    m.caja(32.16,52.13,-1.152,6.291,106.31,106.926,sin='-y +y')
    # El fondo se oscurece progresivamente en los últimos dos tramos.
    for z in np.linspace(61.251,103.103,8):
        for x in (32.912,51.354):
            m.caja(x-.226,x+.226,-.989,5.999,z-.17,z+.17,sin='-y +y')
        m.caja(32.41,51.964,5.55,5.931,z-.178,z+.178,sin='+y')
    m.caja(32.22,52.43,-1.16,-1.036,58.991,106.491,sin='-y')
    m.objeto('Distribuidor y pretil de salida de Cercanías',luz=1.918)

    for x,n in ((35.4,'10'),(48.9,'11')):
        J.placa('Vía  '+n,x,2.58,-98.35,3.49,.55,180,techo=6.779,doble=True)
        J.placa('↑  Salida     Estación',x,2.814,-125.159,4.326,.571,techo=7.325)
        for z in (-129.16,-98.32):
            luz_panel(x,6.638,z,1.83,.732,lm=7984,nivel='N1',visible=True)
    m=Malla('mz-cerco')
    m.caja(38.26,46.01,0.,.143,-95.266,-95.039,sin='-y')
    for x in np.linspace(38.297,45.992,6):
        m.caja(x-.044,x+.044,.141,1.238,-95.176,-95.072)
    m.caja(38.23,46.076,1.206,1.272,-95.177,-95.068)
    m.mat='mz-vidrio-sol'
    m.cara([(38.28,.136,-95.113),(46.048,.136,-95.113),
            (46.048,1.212,-95.113),(38.28,1.212,-95.113)])
    m.objeto('Peto de la galería inferior',luz=.75)


def acceso_cercanias():
    paso=unary_union([box(28.94,-164.6,54.24,-96.8),
                      box(22.27,-166.45,28.94,CAB),
                      box(23.61,CAB,28.94,-143.84)])
    # El borde del vestíbulo de superficie aparta las galerías a ambos lados.
    paso=paso.difference(box(22.26,CAB,28.94,-136.85))
    F.losa(paso.difference(F.pasos('P0',.037)),0.,.604,sup='mz-gris',
           inf='mz-solera',nombre='Galería superior de Cercanías',luz=3.329)
    F.guardas('P0',vidrio='mz-vidrio')
    m=Malla('mz-placa')
    m.caja(28.88,54.43,0.,6.75,-96.99,-96.8,sin='-y +y')
    m.caja(28.79,29.03,0.,6.75,-144.18,-96.91,sin='-y +y')
    m.caja(54.146,54.489,0.,6.75,-164.63,-96.91,sin='-y +y')
    m.caja(28.83,33.976,0.,6.75,-164.73,-164.48,sin='-y +y')
    m.caja(42.15,54.48,0.,6.75,-164.73,-164.48,sin='-y +y')
    m.mat='mz-gris'
    for x in (29.036,54.124):
        m.caja(x-.029,x+.029,0.,.223,-144.18,-96.85,sin='-y')
    m.objeto('Revestimiento del distribuidor',luz=1.746)
    J.puerta('P0',38.042,0.,-164.465,ancho=4.89,alto=2.751,giro=180.)
    for a,b in [(33.976,35.577),(40.507,42.15)]:
        frente((b,-164.5),(a,-164.5),0.,2.81,div=1)
    frente((42.15,-164.5),(33.976,-164.5),2.788,6.746,'mz-azul',div=2)
    J.placa('Cercanías',38.044,3.326,-164.811,6.266,.88,180.,fondo='mz-rubi')
    for x in (35.388,48.921):
        J.placa('↓   Cercanías',x,2.812,-125.084,4.433,.622,180.,
                fondo='mz-rotulo',techo=6.666)
        J.placa('↑   Salida',x,2.925,-99.285,3.694,.53,techo=6.666)
        for z in (-156.11,-139.5,-124.4,-110.9,-99.37):
            luz_panel(x,6.439,z,1.38,.579,lm=5134,nivel='P0')
    J.panel('P0',41.3,5.02,-150.07,ancho=7.292,giro=180,techo=6.638)
    J.placa('Media distancia    ·    Alta velocidad   →',42.33,2.47,-149.904,
            11.372,.63,fondo='mz-rotulo',techo=6.625)
    with capa(nivel='P0',parte='cover'):
        F.losa(box(28.63,-164.834,54.563,-96.632),7.047,.417,
            sup='mz-cubierta',inf='mz-solera',nombre='Marquesina del distribuidor',luz=1.048)
    with capa(nivel='P0',parte='base'):
        # Acera ancha por encima de la vía soterrada.
        F.losa(box(29.04,-96.808,54.524,106.),.0,1.798,mat='hormigon',
            sup='mz-plaza',inf=None,nombre='Paseo sobre el apeadero',luz=.596)


def cercanias():
    original=E.vias
    # El visor representa el túnel hasta el testero del distribuidor. Se
    # conserva intacto el trazado completo en la ficha georreferenciada.
    try:
        E.vias={n:({**t,'z0':TREN_N1} if t['level']=='N1' else t)
                for n,t in original.items()}
        F.patio('N1',mat='hormigon')
        F.andenes('N1','mz-losa','mz-borde-rojo',ancho=.838,tactil='mz-botones',linea='mz-banda')
        F.via('N1',placa=True)
        F.catenaria('N1',paso=25.66,alto=5.264,origen=-92.451,
                    celosia=False,apoyos=lambda z,xs:[],simple=True)
    finally:
        E.vias=original
    with capa(nivel='N1',parte='base'),marco(y=YNC):
        paredes_anden()
        apeadero()
    with capa(nivel='P0',parte='base'):
        acceso_cercanias()


def fustes_marquesina():
    """Cuaterna de tubos y anillos de arriostramiento. El crucero descansa
    sobre la placa superior y lleva dos puntales hasta el arranque del faldón.
    """
    montantes=list(pilares())
    with capa(nivel='P0',parte='base'):
        m=Malla('mz-plata')
        m.caja(-.349,.349,.002,.071,-.35,.35,.013,sin='-y')
        for s in (-1,1):
            for t in (-1,1):
                x,z=s*.164,t*.164
                m.torno([(.143,.055),(.143,.122),(.116,.127),(.116,6.99),(.129,7.004),
                         (.129,7.15),(.114,7.162),(.114,7.623)],x,z,n=12)
                cilindro(m,x*1.72,z*1.72,.071,.133,.029,6)
        for y in (.203,3.55,5.64,7.111,7.614):
            m.caja(-.27,.27,y,y+.056,-.27,.27)
        m.mat='mz-junta'
        for a,b in [(1.74,1.803),(1.834,1.876)]:
            for x in (-.164,.164):
                for z in (-.164,.164):
                    m.torno([(.119,a),(.119,b)],x,z,n=10)
        repetir(m.objeto('Pilar de cuatro tubos',luz=.644),[(x,0.,z) for x,z in montantes])
    with capa(nivel='P0',parte='cover'):
        m=Malla('mz-cerco')
        for s in (-1,1):
            barra(m,(.168*s,7.238,0.),(1.946*s,8.143,0.),'tubo114:8')
            barra(m,(.168*s,7.238,-.05),(.168*s,8.011,-1.621),'tubo94:8')
            barra(m,(.168*s,7.238,.05),(.168*s,8.011,1.621),'tubo94:8')
            m.caja(s*.136-.17,s*.136+.17,7.606,7.663,-.31,.31)
        m.mat='mz-aluminio'
        m.caja(-.297,.297,7.644,7.972,-.337,.337)
        repetir(m.objeto('Nudos y codales de la marquesina',luz=.538),
            [(x,0.,z) for x,z in montantes])


def paneles_nave():
    # Alero, cumbrera y lucernario longitudinal. La dimensión del hueco
    # responde al ancho de cada par de vías y no a la anchura del andén.
    inicio=-137.64
    flecha=1.88
    alero=8.143
    cumbre=alero+flecha
    m=Malla('mz-cubierta')
    for n,(x0,x1,z1) in enumerate(LUCES):
        mitad=(x1-x0)*.5
        xc=(x0+x1)*.5
        apertura=1.655
        def h(x):
            return cumbre-abs(x-xc)*flecha/mitad
        for a,b in [(x0,xc-apertura),(xc+apertura,x1)]:
            chapa_inclinada(m,(a,h(a)),(b,h(b)),inicio,z1,.116,'mz-cubierta')
            m.mat='mz-cerco'
            for x in np.linspace(a+.147,b-.147,5):
                m.caja(x-.058,x+.058,h(x)-.259,h(x)-.103,inicio,z1-.03)
            for z in (inicio+.104,z1-.107):
                barra(m,(a,h(a)-.085,z),(b,h(b)-.085,z),'pletina228x217',tapas=True)
        for a,b in [(xc-apertura,xc),(xc,xc+apertura)]:
            chapa_inclinada(m,(a,h(a)-.024),(b,h(b)-.024),inicio,z1,0.,'mz-lucernario')
        m.mat='mz-plata'
        m.caja(xc-.061,xc+.061,cumbre-.097,cumbre+.029,inicio,z1)
        for x in (xc-apertura,xc+apertura):
            m.caja(x-.057,x+.057,h(x)-.199,h(x)+.069,inicio,z1)
        for s in (-1,1):
            x=xc+s*.506
            m.caja(x-.014,x+.014,h(x)-.08,h(x)-.01,inicio,z1)
    m.objeto('Naves paralelas con luz cenital sobre la entrevía',luz=1.181)
    m=Malla('mz-cubierta')
    for a,b,z0,z1 in [
         (-38.63,-34.2,inicio,272.56),
         (25.,28.94,inicio,142.29),
         (10.9,12.69,142.29,223.16),
         (-4.75,-2.27,223.16,272.56)]:
        k=a in MONTANTES
        h0,h1=(alero,alero+.153*(b-a)) if k else (alero+.153*(b-a),alero)
        chapa_inclinada(m,(a,h0),(b,h1),z0,z1,.134,'mz-cubierta')
        x=b if k else a
        m.mat='mz-plata'
        h=h1 if k else h0
        m.caja(x-.084,x+.087,h-.312,h+.033,z0,z1)
        m.caja((a+b)*.5-.061,(a+b)*.5+.061,(h0+h1)*.5-.293,(h0+h1)*.5-.097,z0,z1)
        for z in np.arange(z0+.091,z1-1.6,PASO):
            barra(m,(a,h0-.318,z),(b,h1-.318,z),'caja154x243')
    m.mat='mz-cerco'
    for x,zf in zip(MONTANTES,(FINAL[0],FINAL[0],FINAL[1],FINAL[2],FINAL[3])):
        m.caja(x-.181,x+.181,7.619,7.941,inicio,zf)
        for s in (-1,1):
            m.caja(x+s*.196-.035,x+s*.196+.035,7.848,8.197,inicio,zf)
    m.objeto('Canalones de valle y aleros escalonados',luz=.724)

    # Cuatro luces distintas a partir de una tipología común de medio pórtico.
    m=Malla('mz-cerco')
    for s in (-1,1):
        a,b=(7.5*s,alero),(.025*s,cumbre)
        barra(m,(a[0],a[1]-.333,0.),(b[0],b[1]-.333,0.),'H235x135x7x12',tapas=True)
        barra(m,(a[0],a[1]-.454,0.),(5.435*s,alero-.023,0.),'pletina76x139')
        for j in (1,3,5):
            x=s*(.976*j)
            y=cumbre-abs(x)*flecha/7.5
            m.caja(x-.099,x+.099,y-.389,y-.304,-.096,.096)
    m.caja(-.116,.116,cumbre-.45,cumbre-.055,-.113,.113)
    sitios=[((x0+x1)*.5,0.,z,0.,((x1-x0)/15.,1.,1.))
            for x0,x1,z1 in LUCES for z in np.arange(-134.25,z1-.012,PASO)]
    repetir(m.objeto('Pares de vigas inclinadas',luz=.473),sitios)
    m=Malla('mz-plata')
    for s in (-1,1):
        barra(m,(1.651*s,cumbre-.491,0.),(0.,cumbre-.056,0.),'pletina71x88')
    repetir(m.objeto('Junquillos de la cumbrera',luz=0.),
        [((x0+x1)*.5,0.,z) for x0,x1,z1 in LUCES
         for z in np.arange(-137.49,z1-.07,PASO*.33333333)])


def lamparas_naves():
    m=Malla('mz-plata')
    m.torno([(.139,0.),(.154,.034),(.097,.109),(.071,.12),(.068,.189),(.021,.217),
             (.015,.664)],0.,0.,n=10)
    m.mat='mz-nube'
    m.torno([(0.,-.024),(.112,-.01),(.139,.014)],0.,0.,n=10)
    sitios=[]
    for a,b,zf in LUCES:
        for i,z in enumerate(np.arange(-134.25,zf-.4,PASO)):
            for s in (-1,1):
                x=(a+b)*.5+s*(b-a)*.358
                sitios.append((x,7.53,z))
                if i%7==3 and s==(-1 if i%2 else 1):
                    luz_foco(x,7.461,z,lm=7063,color=(.957,.969,1.),angulo=97,radio=.124,nivel='P0')
    repetir(m.objeto('Campanas suspendidas entre las cerchas',luz=0.),sitios)


def cartel_salida():
    """Letras alzadas en la última cercha, vistas desde la garganta."""
    m=Malla('mz-cerco')
    for s in (-1,1):
        for x in (-.166,.166):
            cilindro(m,x,s*.151,0.,7.738,.094,8)
        barra(m,(s*.117,7.178,0.),(s*4.043,9.082,0.),'tubo164:10')
        barra(m,(s*.337,7.293,0.),(s*.337,8.352,0.),'tubo65:7')
        m.caja(s*.289-.1,s*.289+.1,7.273,7.39,-.177,.177)
    m.mat='mz-rubi'
    m.caja(-.261,.261,.577,1.147,.221,.329)
    m.mat='mz-tiza'
    m.caja(-.253,.253,.853,.951,.332,.344)
    repetir(m.objeto('Pórticos en los tres testeros de la marquesina',luz=.767),
            [(x,0.,z-.495) for x,z in [(-34.2,272.56),(-19.5,272.56),(-4.75,272.56),
                (10.9,223.16),(25.,142.29)]])
    with marco(-20.324,273.231,0.,.409):
        m=Malla('mz-plata')
        for x in np.linspace(-15.879,16.758,21):
            z=-.471
            m.caja(x-.043,x+.043,7.793,9.247,z-.041,z+.039)
            barra(m,(x,8.891,z),(x,8.037,-1.408),'tubo48:6')
        for y in (8.387,9.164):
            m.caja(-16.374,16.966,y-.037,y+.037,-.484,-.183)
        m.mat='mz-tiza'
        F.texto(m,'ESTACIÓN DE MÁLAGA MARÍA ZAMBRANO',-1.551,8.339,-.094,
                1.073,ancho=28.897,extrude=.183,resolucion=2)
        m.mat='mz-menta'
        F.texto(m,'adif',15.098,8.361,-.106,1.052,ancho=3.246,extrude=.168)
        m.objeto('Letras de la marquesina hacia la playa de vías',luz=.681)


def cubierta_testera():
    """Puente de luz transversal, pórticos y paños del límite de andenes."""
    a,b=-38.62,28.943
    z0,z1=-174.1,-67.425
    cota=13.566
    # Delante del vestíbulo hay una banda de lucernarios transversales. En
    # el último tercio de esta cubierta se ven campos solares desde el aire.
    huecos=[]
    for j,z in enumerate((-164.42,-155.64,-147.72,-139.8,-131.88,-123.96,-116.04,-108.12)):
        huecos.append(box(-27.55,z-.93,16.25,z+.93))
    sup=box(a,z0,b,z1).difference(unary_union(huecos))
    F.losa(sup,cota,.218,mat='mz-cerco',sup='mz-cubierta',inf='mz-solera',
           nombre='Cubierta transversal sobre los topes',luz=1.466)
    m=Malla('mz-plata')
    for g in huecos:
        x0,p,x1,q=g.bounds
        m.mat='mz-lucernario'
        m.tapa(rect((x0+x1)*.5,(p+q)*.5,x1-x0,q-p),cota-.057)
        m.mat='mz-cerco'
        for z in (p,q):
            m.caja(x0,x1,cota-.243,cota+.149,z-.051,z+.051)
        for x in np.linspace(x0,x1,23):
            m.caja(x-.044,x+.044,cota-.236,cota+.042,p,q)
    m.objeto('Lucernarios del puente de salida',luz=.741)
    m=Malla('mz-cerco')
    for z in (z0,z1):
        m.caja(a,b,13.221,13.689,z-.14,z+.14)
    for x in (a,b):
        m.caja(x-.093,x+.093,13.239,13.777,z0,z1)
    m.objeto('Perfil perimetral de la cubierta transversal',luz=.524)
    # Pórticos de alma llena reforzada en los apoyos y estribos en V.
    m=Malla('mz-junta')
    m.caja(a,b,11.971,13.286,-.064,.064)
    for y in (11.939,13.224):
        m.caja(a,b,y,y+.096,-.331,.331)
    for x in np.linspace(a+.65,b-.65,21):
        m.caja(x-.044,x+.044,12.017,13.219,-.203,.203)
    m.mat='mz-aluminio'
    for x in np.linspace(a+.912,b-.912,27):
        m.caja(x-.051,x+.051,13.147,13.352,-3.96,3.96,sin='-z +z')
    m.mat='mz-cerco'
    for x in (a+.872,b-.872):
        for s in (-1,1):
            barra(m,(x,8.174,0.),(x,12.12,s*3.407),'tubo219:10')
        m.caja(x-.355,x+.355,8.127,8.437,-.371,.371)
    sitios=[(0.,0.,-168.373+7.92*i) for i in range(13)]
    repetir(m.objeto('Dinteles de gran luz y cartelas',luz=.87),sitios)
    m=Malla('mz-cerco')
    cilindro(m,0.,0.,0.,8.18,.278,16)
    m.mat='mz-aluminio'
    m.torno([(.375,0.),(.375,.353),(.331,.398),(.315,1.091),(.284,1.138)],n=16)
    repetir(m.objeto('Arranque cilíndrico del puente',luz=.795),
        [(x,0.,z) for _,_,z in sitios for x in (a+.872,b-.872)])
    m=Malla('mz-plata')
    m.torno([(.229,.0),(.239,.047),(.179,.177),(.099,.186),(.082,.303),
             (.042,.318),(.031,.467)],n=10)
    m.mat='mz-nube'
    m.torno([(0.,-.035),(.154,-.023),(.224,.018)],n=10)
    luminarias=[]
    for x in np.linspace(-32.8,22.64,8):
        for j,(_,_,z) in enumerate(sitios):
            if z<-126.:
                luminarias.append((x,11.488,z))
                if j%3==0:
                    luz_foco(x,11.327,z,lm=9478,angulo=98,radio=.157,nivel='P0')
    repetir(m.objeto('Luminarias del puente',luz=0.),luminarias)
    m=Malla('mz-marco')
    m.caja(-.948,.948,0.,.106,-.512,.512,sin='-y')
    m.mat='mz-azul'
    m.tapa(rect(0.,0.,1.855,.982),.116)
    m.mat='mz-aluminio'
    for x in (-.481,0.,.481):
        m.caja(x-.011,x+.011,.115,.126,-.494,.494,sin='-y')
    repetir(m.objeto('Módulos de cubierta',luz=0.),
            [(x,cota+.019,z,0.) for x in np.linspace(-26.6,15.92,23)
             for z in (-104.621,-103.449,-102.277,-96.8,-95.63,-94.46,-88.98,
                       -87.81,-86.64,-81.16,-79.99,-78.82,-77.65,-74.18,-73.01,-71.84,-70.67)])


def cerramientos_anden():
    for s,x,zf in [(-1,-38.1,-20.4),(1,28.603,-69.385)]:
        with marco(x,(zf+CAB)*.5,-90. if s>0 else 90.):
            a,b=(CAB-zf)*.5,(zf-CAB)*.5
            m=Malla('mz-cerco')
            # Se conserva el acceso lateral a la estación de Cercanías.
            paño(m,a,b,3.28,7.231,.0,vidrio='mz-azul',metal='mz-junta',
                 n=max(1,int((b-a)/2.821)),divisiones=3,ancho=.074)
            m.mat='mz-placa'
            for i,j in [(a,b)] if s<0 else [(a+7.57,b)]:
                m.caja(i,j,.0,3.312,-.376,-.093,sin='-y')
            m.mat='mz-pilar'
            for i in np.arange(a+1.4,b,5.543):
                if s>0 and i<a+7.57:continue
                m.caja(i-.198,i+.198,.0,7.923,-.298,.197,sin='-y')
            m.objeto('Paños continuos de los laterales',luz=1.584)
            if s<0:
                J.placa('Málaga María Zambrano',2.36,2.447,.093,8.983,.674,fondo='mz-rotulo')
    for s,x in [(-1,-38.135),(1,28.501)]:
        frente((x,CAB),(x,-67.52),7.248,13.205,
               'mz-vidrio-sol',n=39,metal='mz-junta',div=4,nombre='Vidrio alto del puente')


def naves():
    fustes_marquesina()
    with capa(nivel='P0',parte='cover'):
        paneles_nave()
        lamparas_naves()
        cartel_salida()
        cubierta_testera()
    with capa(nivel='P0',parte='base'):
        cerramientos_anden()


def distintivo(m,x,y,z,t=1.):
    """Cuatro pétalos inclinados de la entrada comercial."""
    for j in range(4):
        a=j*math.pi*.5
        c,s=math.cos(a),math.sin(a)
        def punto(u,v,f):
            return (x+t*(u*c-v*s),y+t*(u*s+v*c),z+t*f)
        cont=[(0.,.117),(.413,.524),(.377,.755),(.271,.913),(.147,.978),
              (-.147,.978),(-.271,.913),(-.377,.755),(-.413,.524)]
        m.mat='mz-sol' if j==0 else ('mz-menta' if j in (1,3) else 'mz-origen')
        m.cara([punto(u,v,.045) for u,v in cont])
        for (u,v),(r,q) in zip(cont,cont[1:]+cont[:1]):
            m.cara([punto(u,v,-.109),punto(r,q,-.109),punto(r,q,.045),punto(u,v,.045)])


def vidrio_explanada():
    # Frente del acceso al fondo de la calle cubierta. El peine de juntas y
    # montantes se interrumpe delante de cada una de las tres correderas.
    with marco(-17.48,FRENTE,180.):
        m=Malla('mz-marco')
        for x in (-15.04,-5.168,5.168,14.921):
            m.caja(x-.162,x+.162,0.,13.14,-.342,.233,.014,sin='-y +y')
            m.mat='mz-junta'
            m.caja(x-.191,x+.191,3.54,3.876,-.318,.682)
            m.mat='mz-marco'
        paño(m,-14.916,14.814,3.426,13.188,-.012,'mz-vidrio-sol','mz-junta',
            n=15,divisiones=8,ancho=.053,calado=.158)
        for y in np.linspace(3.488,13.029,10):
            m.caja(-15.053,14.953,y-.047,y+.047,.028,.162,sin='-x +x')
        m.mat='mz-cerco'
        m.caja(-15.196,15.027,3.357,3.506,.015,1.816,.006)
        m.mat='mz-junta'
        m.caja(-15.206,15.028,3.439,3.714,1.711,1.84,.016)
        for x in (-12.711,-8.163,-2.433,2.428,8.361,12.181):
            barra(m,(x,3.65,1.761),(x,4.264,.078),'tubo38:6')
        for u,w in [(-10.114,3.842),(0.,4.112),(10.054,3.811)]:
            J.puerta('P0',u,0.,.126,w,2.485,mat='mz-cerco',vidrio='mz-vidrio')
            for i,j in [(u-4.684,u-w*.5-.061),(u+w*.5+.061,u+4.684)]:
                paño(m,i,j,.026,2.649,.009,'mz-vidrio','mz-cerco',n=2,divisiones=0)
                m.mat='mz-cerco'
                for y in (1.001,1.291):
                    m.caja(i,j,y-.022,y+.022,.065,.096)
                m.caja(i,j,.007,.13,-.051,.095)
            paño(m,u-4.665,u+4.665,2.646,3.392,0.,'mz-azul','mz-cerco',n=6)
            m.mat='mz-junta'
            m.caja(u-.146,u+.146,2.514,2.614,.224,.341,.011)
            m.mat='mz-cerco'
            m.caja(u-4.73,u+4.73,2.581,2.757,-.11,.224)
            m.mat='mz-fieltro'
            m.tapa(rect(u,-1.052,w+1.473,2.002),.008)
        m.objeto('Vestíbulo de acceso de la explanada',luz=2.485)
        m=Malla('mz-menta')
        distintivo(m,-13.106,10.631,.598,1.339)
        m.mat='mz-menta'
        F.texto(m,'vialia',-7.838,9.697,.672,2.108,ancho=7.968,extrude=.232,resolucion=3)
        m.mat='mz-tiza'
        F.texto(m,'ESTACIÓN  DE',-6.878,7.237,.663,1.359,ancho=9.728,
                extrude=.162,resolucion=3)
        F.texto(m,'MÁLAGA  MARÍA  ZAMBRANO',-.295,4.733,.667,1.363,
                ancho=22.872,extrude=.176,resolucion=3)
        m.mat='mz-aluminio'
        for a,b,y in [(-14.307,-3.466,10.173),(-11.824,-1.991,7.63),(-11.82,11.19,5.388)]:
            m.caja(a,b,y-.037,y+.083,.41,.534)
            for x in np.linspace(a+.293,b-.312,max(2,round((b-a)/2.041))):
                m.caja(x-.041,x+.041,y-.073,y+.073,.078,.419)
        m.objeto('Rotulación en relieve del acceso principal',luz=.674)


def fachadas_explanada():
    # Los cuerpos de mampostería están modulados por bandas horizontales.
    # A la derecha de la puerta, las ranuras cortas iluminan el pasaje.
    with marco(-17.48,FRENTE,180.):
        m=Malla('mz-placa')
        for a,b,s in [(-88.21,-15.08,-1.),(14.947,83.17,1.)]:
            if s<0:
                m.caja(a,b,4.133,7.327,-.417,.157,sin='-y')
                m.caja(a,b,9.485,13.183,-.413,.177,sin='+y')
                paño(m,a,b,7.326,9.51,-.253,'mz-azul','mz-junta',n=36,divisiones=1)
                m.mat='mz-placa'
            else:
                z=4.136
                for j,(aa,bb) in enumerate([(7.357,17.356),(9.263,20.296),(11.442,24.391)]):
                    m.caja(a,b,z,aa,-.417,.159,sin='-y +y')
                    m.caja(bb,b,aa,aa+.386,-.417,.159,sin='-y +y')
                    paño(m,a,bb,aa,aa+.386,-.319,'mz-vidrio-sol','mz-junta',n=4)
                    m.mat='mz-placa'
                    z=aa+.386
                m.caja(a,b,z,13.198,-.417,.159,sin='-y +y')
            m.mat='mz-junta'
            m.caja(a,b,3.887,4.211,.002,.237)
            m.caja(a,b,12.949,13.273,.004,.377)
            m.mat='mz-placa'
            paño(m,a,b,.018,3.993,-.107,'mz-vidrio-sol','mz-plata',n=round((b-a)/1.686),
                divisiones=0,ancho=.073)
            m.mat='mz-pilar'
            for x in np.arange(a+1.294,b-.573,6.608):
                m.caja(x-.258,x+.258,.0,4.038,-.243,.186,sin='-y')
            m.mat='mz-placa'
        m.objeto('Piedra crema, escaparates y bandas en fachada',luz=1.411)
        # Rótulos a distinta altura y falsos dinteles en cada escaparate.
        m=Malla('mz-junta')
        for etiqueta,x,w,tono in [
            ('PRIMOR',-22.541,8.042,'mz-marco'),('GAME',-32.034,5.432,'mz-violeta'),
            ('Vodafone',-41.297,7.922,'mz-rubi'),('Fernando',-55.817,6.211,'mz-junta'),
            ('STARBUCKS',22.798,7.309,'mz-menta'),('PEPCO',36.447,7.193,'mz-merida'),
            ('SPORTS DIRECT',65.92,12.747,'mz-marco')]:
            m.mat=tono
            m.caja(x-w*.5,x+w*.5,2.831,3.788,-.08,.219,.009)
            m.mat='mz-tiza'
            F.texto(m,etiqueta,x,3.104,.233,.422,ancho=min(w*.854,len(etiqueta)*.648))
        m.objeto('Rótulos de la galería exterior',luz=.622)


def porche_taxis():
    # Dos cubiertas ortogonales, la corta recorre toda la fachada. En las
    # caras inferiores se aprecia el despiece de las placas de aluminio.
    ordinario=box(-101.012,-256.55,70.633,-248.984)
    principal=box(-31.394,-291.757,-4.194,-248.992)
    paso=unary_union([ordinario,principal])
    ranuras=[box(a,-285.128,a+1.42,-262.492) for a in (-27.74,-18.48,-9.22)]
    paso=paso.difference(unary_union(ranuras))
    F.losa(paso,13.728,.458,mat='mz-cerco',sup='mz-cubierta',inf='mz-solera',
        nombre='Gran vuelo sobre la fila de taxis',luz=1.842)
    m=Malla('mz-plata')
    for g in ranuras:
        a,p,b,q=g.bounds
        m.mat='mz-lucernario'
        m.tapa(rect((a+b)*.5,(p+q)*.5,b-a,q-p),13.677)
        m.mat='mz-cerco'
        for x in (a,b):
            m.caja(x-.05,x+.05,13.274,13.738,p,q)
        for z in np.linspace(p,q,10):
            m.caja(a,b,13.457,13.723,z-.043,z+.043)
    m.mat='mz-cerco'
    for z in (-291.714,-291.221):
        m.caja(-31.484,-4.094,13.207,13.823,z-.097,z+.112)
    for x in (-31.362,-4.231):
        m.caja(x-.161,x+.172,13.203,13.824,-291.69,-256.027)
    m.mat='mz-neon'
    for a,b in [(-100.929,-31.327),(-4.261,70.481)]:
        m.caja(a,b,13.578,13.629,-256.678,-256.546)
    m.objeto('Lucernarios del porche y remate metálico',luz=.644)
    m=Malla('mz-plata')
    for x in np.linspace(-98.363,67.114,31):
        for z in (-251.26,-254.816):
            fotocelula(m,x,z,13.258,.187,.307)
    for x in np.linspace(-29.708,-5.887,6):
        for z in np.linspace(-288.671,-258.727,7):
            fotocelula(m,x,z,13.259,.245,.35)
    m.objeto('Focos orientables del acceso y la dársena',luz=.33)
    for x in (-28.09,-17.429,-7.76):
        for z in (-287.55,-274.039,-262.165,-252.264):
            luz_foco(x,12.794,z,lm=8516,angulo=97,radio=.194)
    for x in (-79.511,-56.173,-41.11,4.139,26.279,53.42):
        luz_foco(x,12.904,-252.19,lm=9231,angulo=107,radio=.192)


def apoyos_porche():
    # Pares de pies tubulares inclinados. Parten de un nudo ferrado común.
    m=Malla('mz-plata')
    for s in (-1,1):
        barra(m,(s*.133,.131,0.),(s*2.444,13.355,0.),'tubo212:14',tapas=True)
        for y in (1.248,7.272,12.953):
            x=s*(.133+(y-.131)*2.311/13.224)
            barra(m,(x-.007*s,y-.04,0.),(x+.007*s,y+.04,0.),'tubo229:12')
        m.caja(s*2.444-.215,s*2.444+.215,13.05,13.289,-.216,.216,.013)
    m.mat='mz-aluminio'
    m.caja(-.364,.364,.014,.144,-.217,.217,.022,sin='-y')
    m.mat='mz-junta'
    for x in (-.312,.312):
        for z in (-.156,.156):
            cilindro(m,x,z,.141,.217,.041,6)
    sitios=[(x,0.,-255.643,0.) for x in (-96.287,-82.063,-67.839,-53.615,-39.391,
                                        -27.296,-7.982,4.372,18.596,32.82,47.044,61.268)]
    sitios.extend([(x,0.,z,90.) for x in (-30.347,-5.236) for z in (-288.117,-275.511)])
    repetir(m.objeto('Pares de puntales sobre la explanada',luz=.997),sitios)


def plaza():
    acera=unary_union([box(-101.,-257.521,70.81,PUERTA),
                       box(-42.912,-282.8,14.53,-278.92)])
    isla=box(-62.4,-269.972,37.597,-267.269)
    asfalto=box(-101.08,-293.14,70.981,-257.521)
    F.losa(acera,0.,.42,sup='mz-acera',inf=None,nombre='Acera de la estación',luz=3.09)
    F.losa(isla,0.,.38,sup='mz-plaza',inf=None,nombre='Dársena de taxis',luz=2.734)
    F.losa(asfalto.difference(acera.union(isla)),-.137,.34,sup='asfalto',inf=None,
        nombre='Explanada de la estación',luz=1.793)
    F.losa(box(-101.05,-293.112,70.86,PUERTA),-.462,8.66,sup='hormigon',inf=None,
        nombre='Muro de contención de la explanada',luz=.487)
    m=Malla('pintura-vial')
    for z0,z1 in [(-267.269,-257.521),(-278.92,-269.972),(-293.14,-282.8)]:
        for z in np.arange(z0+.537,z1-.06,1.073):
            m.tapa(rect(-17.607,z,6.94,.511),-.129)
        for x in (-22.113,-13.101):
            m.tapa(rect(x,(z0+z1)*.5,.117,z1-z0),-.131)
    for z in (-262.313,-274.373,-287.91):
        for a,b in [(-90.913,-24.031),(-11.21,61.63)]:
            for x in np.arange(a,b-2.,4.13):
                m.tapa(rect(x,z,2.923,.135),-.131)
    m.mat='mz-rotulo'
    for x in np.arange(-46.371,-17.8,6.731):
        m.tapa(rect(x,-259.989,6.03,2.223),-.135)
    m.mat='mz-banda'
    for x in np.arange(-46.371,-17.8,6.731):
        with marco(x,-259.989,0.):
            p=Malla('mz-banda')
            F.texto(p,'TAXI',0.,.011,0.,.768,ancho=3.113)
            # Transferir a la calzada el contorno de las letras de señalización.
            p.V=[(u,-.129,-v+.42) for u,v,w in p.V]
            p.objeto('Reserva de taxi',luz=0.)
    m.objeto('Marcas viales de la dársena',luz=.307)
    for x in np.arange(-38.434,5.111,1.633):
        if abs(x+17.48)<3.671:continue
        objeto('bolardo','P0',x,.0,-257.143)
    for g,x,z in [(90,-27.1,-259.968),(90,-33.822,-259.834),(90,-40.58,-259.991),
                  (90,-47.18,-259.776),(-90,-9.712,-264.321),(-90,-1.312,-264.419),
                  (90,-38.22,-272.042),(90,-45.76,-272.495)]:
        objeto('taxi-malaga','P0',x,-.137,z,giro=g)
    for x in (-34.44,-24.372,-10.217,2.769):
        objeto('papelera','P0',x,0.,-254.108)
    B.palma([(-37.009,.0,-251.17,0.,1.271),(-33.542,0.,-251.159,35.,1.14),
             (-1.49,.0,-251.247,83.,1.194),(2.066,.0,-251.223,21.,1.272)],
            maceta='mz-pilar',semilla=72,frondas=9)
    # Farola troncocónica doble junto a la isla de espera.
    m=Malla('mz-plata')
    m.torno([(0.,0.),(.309,.0),(.281,.119),(.225,.216),(.164,.224),
             (.127,1.168),(.114,5.948),(.212,6.036),(.237,6.094)],n=12)
    m.mat='mz-vidrio-sol'
    m.torno([(.222,6.087),(.485,6.644),(.256,6.811)],n=16)
    m.mat='mz-nube'
    m.torno([(.111,6.05),(.241,6.613),(.144,6.702)],n=12)
    m.mat='mz-plata'
    m.torno([(.506,6.658),(.506,6.724),(.346,6.794),(.081,6.857),(0.,6.971)],n=16)
    repetir(m.objeto('Luminarias del andén de taxis',luz=.894),[(x,0.,-268.987)
        for x in (-57.933,-41.611,-25.289,-8.967,7.355,23.677)])


def entrada():
    with capa(nivel='P0',parte='base'):
        vidrio_explanada()
        fachadas_explanada()
        plaza()
        apoyos_porche()
    with capa(nivel='P0',parte='cover'):
        porche_taxis()


def pavimento_vestibulo():
    p=box(-33.4,PUERTA,22.27,CAB)
    F.losa(p,0.,.476,mat='hormigon',inf=None,sup=None,
           nombre='Losa portante del edificio',luz=.761)
    # Piezas de mármol pulido en bandas transversales al flujo de pasajeros.
    m=Malla('mz-gris')
    z0=PUERTA
    for j in range(5):
        d=(CAB-PUERTA)*.2
        for a,b,n in [(0.,.31,'gris'),(.31,.529,'verde'),(.529,.739,'rosa'),(.739,1.,'marfil')]:
            m.mat='mz-'+n
            m.tapa(rect(-5.565,z0+d*(a+b)*.5,55.67,d*(b-a)),.0)
        z0+=d
    m.objeto('Despiece del granito en el vestíbulo',luz=3.967)
    F.losa(p,-.478,8.558,mat='hormigon',sup=None,inf=None,
        nombre='Muro del basamento del edificio',luz=.489)
    franjas([[(-17.51,-248.931),(-17.51,-229.942),(-19.685,-227.767),
              (-19.685,-195.258),(-17.446,-193.013),(-17.446,-162.12)],
             [(-19.685,-195.258),(-13.366,-195.258),(-7.875,-189.767),(-4.735,-189.767)],
             [(-17.446,-179.273),(-11.767,-179.273),(-9.992,-177.498),
              (17.776,-177.498),(20.296,-174.978),(20.296,-157.418),
              (28.556,-157.418)]],.379)


def techo_viajeros():
    # Paños blancos suspendidos, con franjas de luz que siguen los cuatro
    # lucernarios rectangulares visibles sobre la explanada.
    a,b=-33.423,12.338
    z0,z1=PUERTA,-174.134
    huecos=[box(-29.835,z-1.534,-6.47,z+1.534) for z in (-232.834,-217.66,-202.437,-186.891)]
    sup=box(a,z0,b,z1).difference(unary_union(huecos))
    F.losa(sup,13.693,.421,mat='mz-cerco',sup='mz-cubierta',inf='mz-solera',
        nombre='Cuatro lucernarios sobre la sala de venta',luz=1.711)
    m=Malla('mz-lucernario')
    for g in huecos:
        x0,p,x1,q=g.bounds
        m.mat='mz-lucernario'
        m.tapa(rect((x0+x1)*.5,(p+q)*.5,x1-x0,q-p),13.728)
        m.mat='mz-cerco'
        for z in (p,q):
            m.caja(x0,x1,12.91,13.834,z-.058,z+.058)
        for x in np.linspace(x0,x1,17):
            m.caja(x-.058,x+.058,13.427,13.804,p,q)
    m.objeto('Cerrajería de los lucernarios',luz=.944)
    m=Malla('mz-blanco')
    for i,z in enumerate(np.linspace(-245.926,-179.463,10)):
        m.caja(-32.8,-2.62,11.38,12.346,z-.262,z+.262,sin='+y')
        m.mat='mz-junta'
        m.caja(-32.781,-2.61,11.343,11.437,z-.136,z+.136,sin='+y')
        m.mat='mz-blanco'
    m.objeto('Jácenas del falso techo',luz=1.454)
    m=Malla('mz-blanco')
    for u in (-1.069,1.069):
        for v in (-.834,.834):
            cilindro(m,u,v,.078,1.197,.016,6)
    m.caja(-1.532,1.532,-.014,.193,-1.412,1.412,.027,sin='+y')
    m.mat='mz-marco'
    for u in (-.669,.669):
        cilindro(m,u,.0,-.061,-.013,.071,10)
        m.mat='mz-tiza'
        cilindro(m,u,0.,-.068,-.061,.052,10)
        m.mat='mz-marco'
    sitios=[]
    for j in range(20):
        z=-247.937+3.692*j
        for i in range(9):
            x=-31.262+3.38*i
            if (i,j) in ((0,0),(8,0)):continue
            sitios.append((x,11.117,z))
    repetir(m.objeto('Bandejas suspendidas y puntos de luz',luz=1.261),sitios)
    m=Malla('mz-nube')
    for j in (1,5,9,13,17):
        z=-247.937+3.692*j
        for x in (-27.942,-17.721,-7.572):
            m.mat='mz-blanco'
            m.caja(x-4.951,x+4.951,10.647,11.214,z-.27,z+.27)
            m.mat='mz-calido' if j in (1,9,17) else 'mz-nube'
            m.caja(x-4.91,x+4.91,10.619,10.658,z-.247,z+.247)
            luz_panel(x,10.592,z,8.07,.597,lm=24146,color=(1.,.923,.797),nivel='P0')
    m.objeto('Bandas luminosas del techo',luz=.54)


def informacion_salidas():
    """Seis teleindicadores de la simulación con reloj central enmarcado."""
    with marco(-17.459,-175.819,180.):
        m=Malla('mz-junta')
        m.caja(-15.437,15.383,3.368,6.412,-.826,-.216,sin='-y +y')
        m.mat='mz-aluminio'
        m.caja(-15.385,15.342,3.314,3.491,-.846,.208)
        m.mat='mz-rotulo'
        m.caja(-11.201,11.201,3.441,5.463,-.169,-.143)
        m.mat='mz-marco'
        for s in (-1,1):
            for j in range(3):
                x=s*(2.718+j*3.257)
                # A la izquierda de la esfera, llegadas. A la derecha, salidas.
                objeto('teleindicador','P0',x,5.952,.0,0,
                       uso='llegadas' if s<0 else 'salidas',pagina=j)
                m.caja(x-1.621,x+1.621,5.259,5.349,-.072,.162,.003)
            m.caja(s*1.099,s*1.029,3.437,5.363,-.074,.167)
        m.mat='mz-tiza'
        m.caja(-.913,.913,3.499,5.363,-.102,.062,.012)
        m.mat='mz-marco'
        for x in (-.934,.934):
            m.caja(x-.056,x+.056,3.434,5.416,-.146,.121)
        for y in (3.456,5.394):
            m.caja(-.974,.974,y-.041,y+.041,-.146,.131)
        for x in (-11.221,11.221):
            m.caja(x-.076,x+.076,3.429,5.423,-.124,.141)
        m.mat='mz-cerco'
        for x in np.linspace(-14.841,14.841,13):
            m.caja(x-.018,x+.018,5.422,6.36,-.218,-.148)
        m.objeto('Panel de horarios y marco de la esfera',luz=2.045)
        J.reloj('P0',.0,4.432,.139,.884,aro='mz-marco',
                fondo='mz-tiza',agujas='mz-marco',numerado=True,segundero=True)
        for x in (-4.825,4.825):
            m=Malla('mz-plata')
            cilindro(m,x,-.612,.0,3.376,.223,20)
            for y in (.16,2.822):
                m.torno([(.228,y),(.239,y+.026),(.227,y+.072)],x,-.612,n=20)
            m.objeto('Bajo el panel de viajeros',luz=1.807)
        # Tres itinerarios transversales de la galería bajo la pantalla.
        J.placa('↓  1–8    Acceso a vías      ·      Control de equipajes',
                .0,2.537,-.125,8.77,.685,fondo='mz-rotulo')
        J.placa('↑  Llegadas',-9.074,2.537,-.117,7.517,.685,fondo='mz-rubi')
        J.placa('↑  Llegadas',9.074,2.537,-.117,7.517,.685,fondo='mz-rubi')
        J.placa('Salida   ·   Taxis     Autobuses     Metro',0.,2.537,-1.132,8.77,.685,
                giro=180.,fondo='mz-rotulo',techo=3.294)


def mirador():
    """Galería del piso alto vista sobre el reloj y tras la señalética."""
    p=box(-33.402,-175.566,22.297,-163.312)
    with capa(nivel='P1',parte='base'):
        F.losa(p,YCOM,.802,mat='mz-cerco',sup='mz-gris',inf='mz-solera',
            nombre='Galería superior ante los andenes',luz=2.587)
        frente((-2.641,-175.506),(-32.426,-175.506),YCOM,10.771,'mz-vidrio',
               n=14,metal='mz-junta',div=2,nombre='Cristalera sobre el panel de horarios')
        frente((-33.338,-163.356),(22.221,-163.356),YCOM,10.788,'mz-vidrio',
               n=27,metal='mz-junta',div=2,nombre='Mirador hacia la playa de vías')
        m=Malla('mz-placa')
        m.caja(-2.641,22.304,6.398,10.887,-175.567,-175.251,sin='-y +y')
        m.caja(22.077,22.347,6.398,10.887,-175.355,-163.31,sin='-y +y')
        m.caja(-33.409,-32.411,6.399,10.887,-175.555,-175.239,sin='-y +y')
        m.mat='mz-cerco'
        m.caja(-33.38,-2.617,6.397,7.062,-175.718,-175.424,sin='-y')
        m.mat='mz-violeta'
        for x in (-28.839,-6.742):
            F.texto(m,'ten fe',x,6.512,-175.749,.451,ancho=2.625,giro=180.)
        m.objeto('Dintel de la galería acristalada',luz=2.339)
        m=Malla('mz-calido')
        for x in np.linspace(-29.163,-5.58,6):
            z=-172.512
            m.mat='mz-cerco'
            cilindro(m,x,z,9.212,10.823,.028,8)
            m.mat='mz-calido'
            m.torno([(0.,8.917),(.512,8.917),(.658,9.009),(.668,9.121),(.644,9.214),
                (.498,9.333),(.247,9.392),(.172,9.412),(.0,9.432)],x,z,n=24)
            luz_panel(x,8.849,z,1.022,1.023,lm=4337,color=(1.,.734,.479),nivel='P1')
        m.objeto('Lámparas de vidrio opalino suspendidas',luz=.711)
    with capa(nivel='P1',parte='cover'):
        F.losa(p,11.12,.353,mat='mz-blanco',sup='mz-cubierta',inf='nogal',
               nombre='Techo alto de madera de la galería',luz=1.794)
    with capa(nivel='P1',parte='services'):
        J.espera('P1',-10.881,YCOM,-166.637,filas=1,columnas=5,giro=0.,paso=2.716)
        J.sillas([(x,YCOM,z,0.) for x in (-29.45,-25.362,-21.285,-17.214)
                  for z in (-173.66,-170.514)],tono='nogal',pie='mz-junta')
        J.barra_cafe(9.741,YCOM,-172.71,w=6.7,giro=0.,mat='roble')
        J.placa('Café   ·   Sala de espera',9.719,9.347,-174.891,6.588,.617,fondo='mz-violeta')
        B.palma([(-30.718,YCOM,-165.634,14.,1.165),(18.684,YCOM,-170.631,51.,1.212)],
                 maceta='mz-pilar',semilla=523,frondas=9)
    with capa(nivel='P0',parte='base'):
        F.losa(p,5.604,2.155,mat='mz-cerco',sup=None,inf='mz-solera',
               nombre='Intradós sobre el paso a los andenes',luz=2.112)
        for x in (-29.179,-21.304,-13.379,-5.944,3.21,11.047,19.254):
            luminaria(x,3.412,-169.367,1.432,.466,lm=6127,material='mz-cerco',nivel='P0')


def taquillas():
    """Local de billetes retraído, dibujado sobre el perímetro cartografiado."""
    p=Polygon(next(r['points'] for r in E.plano['rooms'] if r['kind']=='ticket'))
    a,z0,b,z1=p.bounds
    # El frente recoge luz a través de tres bandas de vidrio translúcido.
    with marco(-2.688,-194.565,-90.):
        m=Malla('mz-plata')
        paño(m,-19.167,19.124,3.313,10.762,.0,'mz-mate','mz-junta',n=17,divisiones=4)
        m.mat='mz-cerco'
        for x in (-19.108,-10.04,-.171,9.649,19.053):
            m.caja(x-.169,x+.169,.0,11.305,-.227,.286,.018,sin='-y +y')
        # La oficina se abre junto al vestíbulo. No se tapa la mesa de información.
        for u,v in [(-19.006,-10.19),(-9.842,-5.129),(3.923,9.447),(9.83,11.463),(16.773,18.963)]:
            paño(m,u,v,.013,2.711,.0,'mz-vidrio','mz-cerco',n=max(1,int((v-u)/1.558)))
        m.mat='mz-violeta'
        m.caja(-19.202,19.017,2.694,3.387,.093,.316,sin='-z')
        m.mat='mz-tiza'
        F.texto(m,'ten fe',-14.667,2.869,.32,.334,ancho=2.032)
        F.texto(m,'Venta de billetes',-.597,2.917,.321,.234,ancho=3.289)
        F.texto(m,'Información',13.713,2.881,.322,.283,ancho=2.584)
        m.objeto('Mampara de billetes y entrada de información',luz=1.833)
    # Sala de viajeros del local, con frentes de venta diferenciados.
    m=Malla('mz-placa')
    m.caja(b-.251,b,.0,4.197,z0,z1,sin='-y +y')
    m.caja(a+.104,b,.0,4.197,z1-.216,z1,sin='-y +y')
    m.mat='mz-violeta'
    m.caja(b-.537,b-.177,1.547,3.354,-216.391,-181.587)
    m.mat='mz-tiza'
    F.texto(m,'ten fe',b-.571,2.169,-196.57,.67,ancho=3.837,giro=-90.)
    m.objeto('Cierre y banda de la oficina',luz=1.438)
    F.losa(p,4.534,.425,sup='mz-cubierta',inf='mz-solera',
           nombre='Techo de la oficina de viajeros',luz=2.277)
    pts=list(p.exterior.coords)
    for u,v in zip(pts[1:4],pts[2:5]):
        frente(u,v,.02,4.112,'mz-vidrio-sol',div=1,nombre='Límite curvo de la sala de billetes')
    for x,z,ancho in [(14.238,-213.971,1.75),(14.238,-191.064,1.76),(14.238,-187.37,1.86)]:
        objeto('mostrador-info','P0',x,0.,z,giro=-90.)
        J.placa('Billetes',x,2.334,z,ancho,.395,-90.,fondo='mz-violeta',techo=4.011)
    J.espera('P0',3.3,0.,-209.176,filas=2,columnas=2,giro=90.,paso=2.419)
    for x in (2.172,10.246):
        for z in (-210.458,-202.649,-194.836,-185.771):
            luminaria(x,4.071,z,1.392,.417,lm=4682,material='mz-cerco',nivel='P0')
    objeto('mostrador-info','P0',-2.321,.0,-187.147,giro=-90.)
    # Intercambio peatonal entre la oficina y el núcleo de acceso al hotel.
    J.placa('Cercanías      ·      Hotel      →',19.423,3.412,-193.552,4.686,.547,
            fondo='mz-rotulo',techo=5.919,doble=True)


def lateral_sala():
    # Galería interior al otro lado de la sala. Dibujos de la costa y la
    # ciudad sobre paneles verticales, creados con formas simples de color.
    m=Malla('mz-placa')
    m.caja(-33.406,-32.835,3.428,11.368,PUERTA,-175.616,sin='-y +y')
    m.caja(-33.384,-32.921,0.,3.446,-213.021,-198.398,sin='-y +y')
    m.caja(-33.384,-32.938,0.,3.446,-180.476,-175.602,sin='-y +y')
    m.mat='mz-cerco'
    for z in np.linspace(-246.33,-176.785,8):
        if -198.<z<-181.:continue
        m.caja(-33.15,-32.622,.0,11.461,z-.207,z+.207,.01,sin='-y +y')
    m.caja(-32.953,-32.533,3.097,3.499,-248.778,-175.659)
    m.mat='mz-sol'
    m.caja(-32.438,-32.269,1.977,2.572,-209.433,-200.785)
    m.objeto('Jambas de Vialia junto al vestíbulo',luz=1.734)
    for i,z in enumerate((-241.814,-228.666,-215.523,-202.364,-189.227)):
        with marco(-32.626,z,90.):
            mural_malaga(i)
    J.placa('Restauración   ·   Tiendas   ·   Cine',-32.434,2.578,-190.31,
            11.178,.594,90.,fondo='mz-menta',techo=3.354)
    for z in (-205.7,-202.644):
        objeto('mostrador-info','P0',-30.648,0.,z,90.)
    for z in (-215.266,-209.772,-201.326):
        objeto('papelera','P0',-30.184,0.,z)


def mural_malaga(i):
    m=Malla('mz-blanco')
    m.caja(-3.122,3.122,4.114,10.212,.0,.195,.024)
    paletas=[('mz-origen','mz-sol','mz-tiza'),('mz-rotulo','mz-bermellon','mz-ocre'),
             ('mz-merida','mz-tiza','mz-sol'),('mz-menta','mz-calido','mz-tiza'),
             ('mz-rubi','mz-menta','mz-tiza')]
    cielo,sol,frente=paletas[i]
    m.mat=cielo
    m.caja(-2.843,2.843,4.429,9.893,.188,.207,sin='-z')
    m.mat=sol
    O.disco(m,(-1.)**i*1.219,8.313,.215,.974,n=40)
    rng=np.random.default_rng(311+i)
    for j in range(17):
        x=-2.844+j*.334
        y=5.473+float(rng.random())*1.624
        m.mat=frente if j%3 else sol
        m.caja(x,x+.334,4.436,y,.218,.221,sin='-z')
        if j%3:
            m.mat=cielo
            for v in np.arange(5.533,y-.21,.304):
                m.caja(x+.117,x+.205,v,v+.164,.221,.226,sin='-z')
    m.mat=cielo
    for j in range(6):
        w=.163+j*.044
        m.cara([(-2.846,4.998+j*.106,.232),(-2.846,4.959+j*.106,.232),
                (2.844,4.78+j*.079,.232),(2.844,4.792+j*.083,.232)])
    m.mat='mz-tiza'
    F.texto(m,'MÁLAGA',0.,9.216,.268,.39,ancho=2.881)
    m.objeto('Cartel de la costa '+str(i+1),luz=1.245)


def vestibulo():
    with capa(nivel='P0',parte='base'):
        pavimento_vestibulo()
        informacion_salidas()
        taquillas()
        lateral_sala()
    with capa(nivel='P0',parte='cover'):
        techo_viajeros()
    mirador()


def torre_hotel():
    """Seis bandas de habitaciones sobre el zócalo de vidrio del hotel.

    La fachada se limita al estrato visible desde la plaza. No se dibujan
    interiores de habitación. Cada hueco tiene vierteaguas y cortina interior.
    """
    a,b,p,q=14.32,38.621,-248.862,-150.838
    zc=(p+q)*.5
    semi=(q-p)*.5
    y0,y1=14.772,34.41
    m=Malla('mz-hotel')
    m.caja(a+.791,b-.786,y0,y1-.726,p+.287,q-.294,sin='-y')
    m.caja(a,b,y0-1.11,y0+.373,p,q)
    m.caja(a,b,y1-.845,y1,p,q)
    m.objeto('Cuerpo y petos del hotel',luz=.847)
    for x,giro in ((a,-90.),(b,90.)):
        with marco(x,zc,giro):
            m=Malla('mz-hotel')
            m.caja(-semi,-semi+.847,y0+.373,y1-.848,-.866,.056,sin='-y +y')
            m.caja(semi-.844,semi,y0+.373,y1-.848,-.866,.056,sin='-y +y')
            # Seis frentes corridos, subdivididos por parteluces de piedra.
            for j in range(6):
                y=y0+.362+j*3.072
                m.mat='mz-hotel'
                m.caja(-semi+.847,semi-.844,y,y+1.805,-.836,.068,sin='-x +x')
                m.mat='mz-aluminio'
                m.caja(-semi+.845,semi-.844,y+1.8,y+1.899,-.679,.125,sin='-x +x')
                m.mat='mz-junta'
                m.caja(-semi+.845,semi-.844,y+1.886,y+3.121,-.735,-.662,sin='-x +x')
                for i,u in enumerate(np.linspace(-semi+.85,semi-.85,14)):
                    if i not in (0,13):
                        m.mat='mz-hotel'
                        m.caja(u-.216,u+.216,y+1.84,y+3.113,-.687,.032,sin='-y +y')
                    if i==13:continue
                    k=(2*semi-1.7)/13.
                    for l in range(2):
                        v=u+l*k*.5
                        m.mat='mz-cerco' if (i+j*3+l)%9 else 'mz-junta'
                        m.caja(v+.27,v+.369,y+1.869,y+3.087,-.691,-.109,sin='-y +y')
                        m.mat=('mz-junta','mz-marco','mz-cerco','mz-aluminio')[(i+2*j+l)%4]
                        m.caja(v+.356,v+k*.5-.16,y+1.887,y+3.084,-.516,-.472,sin='-z -y +y')
                    m.mat='mz-azul'
                    m.cara([(u+.199,y+1.883,-.143),(u+k-.207,y+1.883,-.143),
                            (u+k-.207,y+3.084,-.143),(u+.199,y+3.084,-.143)])
            m.objeto('Ventanas y vierteaguas de las habitaciones',luz=1.074)
    for z,g in ((p,180.),(q,0.)):
        with marco((a+b)*.5,z,g):
            m=Malla('mz-hotel')
            m.caja(-12.15,-3.734,y0-.754,y1,-.53,.042,sin='+y -y')
            m.caja(.293,12.148,y0-.754,y1,-.53,.052,sin='+y -y')
            paño(m,-3.734,.293,y0-.744,y1-.042,-.143,'mz-azul','mz-junta',
                 n=3,divisiones=10,ancho=.072,calado=.158)
            m.mat='mz-cerco'
            m.caja(-4.031,-3.677,y0-.704,y1,-.164,.146)
            m.caja(.182,.534,y0-.704,y1,-.164,.146)
            m.mat='mz-menta'
            for i,(l,r) in enumerate([(-1.417,.242),(-1.183,1.486),(-.83,1.06)]):
                v=30.958+i*.473
                m.cara([(5.991+l,v,.183),(5.991+r,v,.183),(6.093,33.422,.183)])
            m.mat='mz-merida'
            F.texto(m,'adif',6.014,29.132,.178,1.269,ancho=3.993,extrude=.154)
            m.objeto('Remate de la torre y distintivo ferroviario',luz=1.322)
            if g:
                J.reloj('P1',-8.06,29.578,.147,1.754,aro='mz-aluminio',fondo='mz-hotel',
                        agujas='mz-junta',numerado=False,segundero=True)
    with marco(37.846,-209.179,90.):
        m=Malla('mz-plata')
        for x in np.linspace(-13.417,13.417,13):
            m.caja(x-.056,x+.056,34.399,36.071,-.081,.081)
            barra(m,(x,35.848,0.),(x,34.588,-1.882),'tubo64:7')
        m.caja(-13.516,13.518,34.848,34.971,-.073,.143)
        m.mat='mz-tiza'
        F.texto(m,'Barceló Málaga',0.,34.732,.267,2.489,ancho=26.386,
                extrude=.132,fino=True,resolucion=3)
        m.objeto('Letras en cubierta del hotel',luz=.726)
    m=Malla('mz-cubierta')
    for j in range(7):
        z=-240.591+13.371*j
        m.caja(25.882,32.21,34.412,35.648,z-3.108,z+3.108,sin='-y')
        for x in (26.441,31.656):
            m.caja(x-.122,x+.122,35.644,35.713,z-3.109,z+3.109)
    m.objeto('Remates de la cubierta del hotel',luz=.375)


def portico_hotel():
    # Frente del acceso de Héroe de Sostoa. Sobre la entrada al vestíbulo
    # de Cercanías solo se prolonga la parte superior de la fachada.
    with marco(38.628,-169.696,90.):
        m=Malla('mz-junta')
        paño(m,-18.845,19.574,7.144,14.814,.0,'mz-azul','mz-junta',n=20,divisiones=8)
        paño(m,-3.094,19.57,3.349,7.144,.0,'mz-azul','mz-junta',n=12,divisiones=3)
        paño(m,-3.094,1.01,.021,3.382,.0,'mz-vidrio-sol','mz-junta',n=3)
        paño(m,5.691,19.57,.021,3.362,.0,'mz-vidrio-sol','mz-junta',n=6)
        for y in np.linspace(7.167,14.656,10):
            m.mat='mz-marco'
            m.caja(-18.889,19.598,y-.054,y+.053,.031,.184)
        for y in np.linspace(3.399,7.029,5):
            m.caja(-3.079,19.607,y-.047,y+.047,.028,.184)
        m.mat='mz-tiza'
        F.texto(m,'Barceló',-6.896,7.786,.246,4.117,ancho=22.072,extrude=.081)
        F.texto(m,'.com',10.394,7.784,.246,4.024,ancho=12.032,extrude=.081,fino=True)
        m.mat='mz-cerco'
        m.caja(-2.844,15.419,3.253,3.548,.061,6.263,.043)
        m.mat='mz-neon'
        for u in (-2.761,15.25):
            m.caja(u-.077,u+.077,3.205,3.268,.079,6.148)
        m.mat='mz-marco'
        F.texto(m,'HOTEL BARCELÓ MÁLAGA',5.229,3.289,6.272,.188,ancho=5.968,extrude=.017)
        m.objeto('Muro cortina y marquesina del hotel',luz=1.896)
        J.puerta('P0',3.345,0.,.04,4.61,2.76,mat='mz-cerco',vidrio='mz-vidrio')
        frente((1.015,.082),(5.671,.082),2.863,3.38,'mz-azul',n=3,div=0)
        m=Malla('mz-plata')
        for u in (-2.332,14.716):
            cilindro(m,u,5.213,.0,3.27,.064,12)
        for u in (.53,6.086,10.318):
            for d in (.832,3.226,5.326):
                fotocelula(m,u,d,3.24,.088,.036)
        m.objeto('Puntales y focos del porche del hotel',luz=1.283)
    m=Malla('mz-azul')
    m.caja(22.349,38.626,7.198,14.841,-151.135,-150.927,sin='+y -y')
    m.mat='mz-pilar'
    m.caja(22.319,28.527,.0,7.294,-151.213,-150.934,sin='+y -y')
    m.mat='mz-junta'
    m.caja(22.356,38.616,7.114,7.201,-166.439,-150.786,sin='+y')
    m.objeto('Enlace del hotel con las otras dos plantas',luz=1.24)
    frente((22.294,-220.763),(22.294,-187.651),.0,13.388,'mz-vidrio-sol',
           n=15,metal='mz-junta',div=8,nombre='Galería interior del hotel')
    frente((22.294,-187.65),(22.294,-166.478),5.381,13.396,'mz-vidrio-sol',
           n=12,metal='mz-junta',div=4,nombre='Acceso interior del hotel')
    for p,q in [(-187.665,-182.981),(-179.186,-166.43)]:
        frente((22.298,p),(22.298,q),.015,5.414,'mz-vidrio',n=max(2,int((q-p)/1.44)),
               metal='mz-aluminio',div=2,nombre='Frente de la recepción')
    J.puerta('P0',22.283,.0,-181.078,3.752,2.735,giro=-90.,mat='mz-junta')
    J.placa('Hotel Barceló',22.123,2.856,-181.076,4.693,.677,-90.,fondo='mz-marco')


def tobogan():
    # Interpretación del tobogán de la recepción. El canal es una media
    # caña de acero, de sección constante, con rebordes y remate helicoidal.
    def curva(a,b,c,d,u):
        return ((1.-u)**3*np.array(a)+3*(1.-u)**2*u*np.array(b)+
                3*(1.-u)*u*u*np.array(c)+u**3*np.array(d))
    puntos=[]
    for a,b,c,d in [
        ((29.52,.802,-177.264),(31.48,.802,-178.87),(32.312,2.08,-179.629),(33.649,3.092,-180.832)),
        ((33.649,3.092,-180.832),(34.624,3.859,-181.754),(34.369,4.16,-184.47),(32.358,4.731,-184.727)),
        ((32.358,4.731,-184.727),(31.101,5.18,-184.926),(30.178,5.384,-185.682),(30.37,5.45,-187.477))]:
        puntos.extend([tuple(curva(a,b,c,d,u)) for u in np.linspace(0.,1.,18,endpoint=False)])
    puntos.append((30.37,5.45,-187.477))
    m=Malla('mz-aluminio')
    perfiles=[(.603*math.cos(t),.603*math.sin(t)) for t in np.linspace(math.pi,math.tau,23)]
    perfiles.extend([(.623*math.cos(t),.623*math.sin(t)) for t in np.linspace(math.tau,math.pi,23)])
    m.extruir(perfiles,puntos,arriba=(0.,1.,0.))
    for s in (-1,1):
        m.extruir([(s*.616,-.021),(s*.616,.287),(s*.643,.287),(s*.643,-.021)],puntos)
    m.mat='mz-junta'
    for i in (0,9,16,24,33,45,52):
        x,y,z=puntos[i]
        cilindro(m,x,z,.0,y-.541,.074,10)
    m.mat='mz-hotel'
    m.caja(25.733,37.774,4.308,4.86,-191.432,-187.43,sin='-z')
    m.mat='mz-vidrio'
    paño(m,25.755,29.566,4.867,6.071,-187.49,'mz-vidrio','mz-junta',n=4)
    paño(m,31.06,37.76,4.867,6.071,-187.49,'mz-vidrio','mz-junta',n=7)
    m.objeto('Tobogán de acero y mezzanina',luz=2.156)
    # Lámparas de vidrio de altura desigual ante el paño interior de cobre.
    m=Malla('mz-calido')
    m.torno([(0.,-.344),(.128,-.315),(.249,-.213),(.268,-.093),(.247,.06),
             (.164,.24),(.088,.388),(.047,.435),(.0,.451)],n=16)
    m.mat='mz-junta'
    cilindro(m,0.,0.,.381,.492,.063,10)
    sitios=[]
    cordones=Malla('mz-junta')
    for j in range(3):
        for i in range(5):
            x=27.338+i*1.899+j*.31
            z=-182.676-j*1.894
            y=6.695+((j*7+i*19)%12)*.471
            sitios.append((x,y,z,0.,.91+((i*3+j)%4)*.123))
            cilindro(cordones,x,z,y+.28,13.491,.016,5)
    repetir(m.objeto('Lámparas de cristal color ámbar',luz=.422),sitios)
    cordones.objeto('Tirantes de las luminarias de recepción',luz=0.)
    for x,z in [(29.37,-179.038),(34.981,-180.889),(30.794,-185.621)]:
        luz_foco(x,8.315,z,lm=7569,color=(1.,.658,.341),angulo=94,radio=.18)
    B.palma([(35.706,0.,-187.112,54.,1.15),(24.784,0.,-182.574,73.,1.12)],
            maceta='mz-junta',semilla=864,frondas=9)
    m=Malla('mz-rubi')
    m.caja(22.266,38.533,.0,14.847,-191.973,-191.451,sin='-y +y')
    m.caja(22.284,38.521,.0,7.258,-166.735,-166.404,sin='-y +y')
    m.mat='mz-marco'
    for x in np.linspace(22.311,38.418,17):
        m.caja(x-.031,x+.031,.0,13.713,-191.568,-191.312,sin='-y +y')
    m.mat='mz-tiza'
    F.texto(m,'Barceló Málaga',30.166,8.405,-191.306,.831,ancho=9.789)
    m.objeto('Fondo de recepción',luz=1.823)


def hotel():
    with capa(nivel='P0',parte='base'):
        pol=unary_union([box(22.27,PUERTA,70.735,-188.689),box(22.27,-188.69,38.69,-166.445)])
        F.losa(pol,0.,.586,sup='mz-gris',inf=None,nombre='Galería junto al hotel',luz=2.73)
        F.losa(pol,-.59,8.601,mat='hormigon',sup=None,inf=None,nombre='Basamento del hotel',luz=.406)
        F.losa(box(38.691,-188.687,70.771,-164.61),.0,.591,sup='mz-plaza',inf=None,
                nombre='Acceso de Héroe de Sostoa',luz=2.168)
        F.losa(box(38.693,-188.685,70.769,-164.618),-.592,8.601,mat='hormigon',sup=None,
                inf=None,nombre='Cierre bajo el acceso',luz=.433)
        portico_hotel()
        tobogan()
        # Continuidad de la fachada de la galería a la nueva plaza.
        for u,v in [(39.,-188.68),(70.653,-248.851)]:
            if u<40:
                frente((u,v),(70.731,v),.0,4.373,'mz-vidrio-sol',n=16,div=1)
            else:
                frente((u,v),(u,-188.616),.0,4.373,'mz-vidrio-sol',n=31,div=1)
        m=Malla('mz-placa')
        m.caja(38.675,70.701,4.346,13.405,-188.919,-188.606,sin='-y +y')
        m.caja(70.45,70.723,4.346,13.423,-248.918,-188.735,sin='-y +y')
        m.mat='mz-junta'
        for z in np.arange(-245.,-190.,8.525):
            m.caja(70.695,70.862,7.751,8.009,z-2.716,z+2.716)
        m.objeto('Ala comercial hacia Héroe de Sostoa',luz=1.322)
    with capa(nivel='P1',parte='cover'):
        torre_hotel()
    with capa(nivel='P0',parte='cover'):
        F.losa(box(12.333,-248.983,70.708,-188.817),13.742,.463,
               mat='mz-cerco',sup='mz-cubierta',inf='mz-solera',
               nombre='Cubierta bajo el cuerpo de habitaciones',luz=.911)
        F.losa(box(12.34,-188.819,38.622,-174.131),13.742,.463,
               mat='mz-cerco',sup='mz-cubierta',inf='mz-solera',
               nombre='Remate sobre la sala de venta',luz=.949)
        F.losa(box(28.953,-174.132,38.626,-150.836),13.742,.463,
               mat='mz-cerco',sup='mz-cubierta',inf='mz-solera',
               nombre='Encuentro con el puente de las salidas',luz=.747)


def huella_vialia():
    return Polygon([(-101.14,PUERTA),(-33.4,PUERTA),(-33.4,-174.206),(-38.57,-174.206),
                    (-38.57,-21.673),(-110.133,-21.673),(-110.133,-67.273),
                    (-118.43,-84.714),(-118.43,-137.238),(-111.104,-178.557)])


def galeria_comercial():
    p=huella_vialia()
    # La escalera física, la mecánica y el ascensor comparten el ámbito de
    # la rotonda. El paño intermedio es el canto del descansillo.
    enlaces=[f for f in E.elementos if f.get('to')=='P1']
    recortes=unary_union([F.rec(r,.043) for r in enlaces])
    with capa(nivel='P0',parte='base'):
        borde=box(-38.57,-174.206,-33.4,CAB)
        F.losa(borde,.0,.511,sup='mz-gris',inf=None,nombre='Rincón de la galería',luz=2.201)
        F.losa(p,.0,.511,sup='mz-gris',inf=None,nombre='Galería de la planta baja',luz=2.027)
        F.losa(p,-.513,8.676,sup=None,inf=None,nombre='Basamento de la galería',luz=.278)
        m=Malla('mz-verde')
        for z in np.arange(-245.,-29.,14.066):
            a=p.intersection(box(-113.19,z,-33.46,z+2.665))
            for q,h in F.partes(a):
                m.tapa(q,.003,True,h)
        m.mat='mz-rosa'
        for z in np.arange(-242.335,-30.,14.066):
            a=p.intersection(box(-113.19,z,-33.46,z+2.493))
            for q,h in F.partes(a):
                m.tapa(q,.003,True,h)
        m.mat='mz-marfil'
        for x in (-91.41,-52.379):
            m.tapa(rect(x,-138.135,2.273,208.182),.004)
        m.objeto('Banda de circulación del centro comercial',luz=2.083)
    with capa(nivel='P1',parte='base'):
        F.losa(p.difference(recortes),YCOM,.481,sup='mz-gris',inf='mz-solera',
            nombre='Planta de restauración y cines',luz=2.147)
        m=Malla('mz-verde')
        for z in (-194.473,-159.368,-134.871,-86.797,-47.582):
            a=p.intersection(box(-113.19,z,-33.46,z+1.482)).difference(recortes)
            for q,h in F.partes(a):
                m.tapa(q,YCOM+.003,True,h)
        m.mat='mz-marfil'
        for x in (-91.015,-49.933):
            a=box(x-.811,-240.964,x+.811,-33.044).difference(recortes)
            for q,h in F.partes(a):
                m.tapa(q,YCOM+.004,True,h)
        m.objeto('Pavimento de la planta alta',luz=1.644)
        F.guardas('P1',mate='mz-plata',vidrio='mz-vidrio',alto=1.121)
        # Breve vuelo hasta la galería sobre la sala de embarque.
        q=box(-38.571,-174.197,-33.401,-163.313)
        F.losa(q,YCOM,.485,sup='mz-gris',inf='mz-solera',nombre='Paso al mirador',luz=2.194)
    # Cerramientos exteriores, con la puerta de la avenida en la cota baja.
    pts=list(p.exterior.coords)
    for k,(u,v) in enumerate(zip(pts,pts[1:])):
        if k in (0,1,2):continue
        if k==3:
            u=(u[0],-163.312)
        x,z,g,w=orientacion(u,v)
        with marco(x,z,g):
            with capa(nivel='P0',parte='base'):
                if k==8:
                    for a,b in [(-w*.5,-4.),(4.,w*.5)]:
                        caja((a+b)*.5,0.,0.,b-a,YCOM,.354,material='mz-placa',bisel=0.,
                             nombre='Paramento bajo de la galería',luz=.91)
                    J.puerta('P0',.0,.0,0.,4.112,2.628,mat='mz-cerco')
                    m=Malla('mz-junta')
                    for a,b in [(-4.,-2.084),(2.084,4.)]:
                        paño(m,a,b,0.,2.796,.0,n=2)
                    paño(m,-4.,4.,2.771,YCOM,0.,n=5,divisiones=2)
                    m.objeto('Puerta acristalada de la galería',luz=.936)
                else:
                    caja(0.,0.,0.,w,YCOM,.354,material='mz-placa',bisel=0.,
                         nombre='Paramento bajo de la galería',luz=.86)
            with capa(nivel='P1',parte='base'):
                m=Malla('mz-placa')
                m.caja(-w*.5,w*.5,YCOM,8.395,-.176,.176,sin='-y +y')
                m.caja(-w*.5,w*.5,10.354,13.338,-.176,.176,sin='-y +y')
                paño(m,-w*.5,w*.5,8.39,10.36,.0,'mz-azul','mz-junta',max(1,round(w/2.076)))
                m.objeto('Banda de vidrio de la galería',luz=.859)
    with capa(nivel='P1',parte='base'):
        m=Malla('mz-placa')
        m.caja(-33.507,-33.184,YCOM,13.439,-248.898,-175.481,sin='-y +y')
        m.caja(-33.515,-33.172,YCOM,13.428,-175.502,-173.476,sin='-y +y')
        m.caja(-33.541,-33.102,YCOM,13.421,-166.26,-163.268,sin='-y +y')
        m.objeto('Unión de la galería con el vestíbulo',luz=1.52)
        J.puerta('P1',-33.316,YCOM,-169.947,3.911,2.546,giro=-90.,mat='mz-junta')
        J.placa('Sala de espera',-33.588,YCOM+2.889,-169.939,5.291,.681,-90.,fondo='mz-rotulo')
        frente((-33.353,-173.478),(-33.353,-171.947),YCOM,10.807,n=2,div=2)
        frente((-33.353,-167.964),(-33.353,-166.266),YCOM,10.807,n=2,div=2)
        frente((-33.353,-171.942),(-33.353,-167.961),9.111,10.809,n=3,div=1)
    with capa(nivel='P0',parte='cover'):
        # Casetones longitudinales junto al eje del acceso. Se alinean las
        # pantallas con las galerías antes del giro a la escalera mecánica.
        m=Malla('mz-blanco')
        for x in np.linspace(-98.768,-40.979,10):
            z=-196.584
            m.mat='mz-blanco'
            m.caja(x-2.633,x+2.633,5.33,5.929,z-2.766,z+2.766,sin='+y')
            m.mat='mz-nube'
            m.caja(x-2.476,x+2.476,5.292,5.328,z-2.43,z+2.43,sin='+y')
            m.mat='mz-junta'
            m.caja(x-2.161,x+2.161,5.141,5.298,z-2.146,z+2.146,sin='+y')
            m.mat='mz-neon'
            for u in (-1.573,-.511,.627,1.595):
                for v in (-1.533,.09,1.335):
                    m.caja(x+u-.021,x+u+.021,5.11,5.143,z+v-.021,z+v+.021)
            luz_panel(x,5.013,z,3.83,3.827,lm=7911,color=(.957,.924,.837),nivel='P0')
        m.objeto('Casetones suspendidos y cielo nocturno de la galería',luz=.627)
    for nivel in ('P0','P1'):
        y=E.y(nivel)+5.521
        for z in (-222.4,-166.11,-134.49,-89.684,-51.14):
            for x in (-90.543,-50.715):
                luz_panel(x,y,z,2.924,9.047,lm=18536,color=(1.,.937,.826),nivel=nivel)


def lucernario_vialia():
    x,z,r=CENITAL
    q=huella_vialia()
    disco=Point(x,z).buffer(r,quad_segs=24)
    elipse=Polygon([(-73.46+14.7*math.cos(a),-127.439+12.86*math.sin(a))
                    for a in np.linspace(0.,math.tau,64,endpoint=False)])
    with capa(nivel='P1',parte='cover'):
        F.losa(q.difference(unary_union([disco,elipse])),13.749,.513,mat='mz-cerco',
            sup='mz-cubierta',inf='mz-solera',nombre='Cubierta de Vialia',luz=.913)
        F.pavimento(disco,13.772,'mz-vidrio','Vidrio sobre la rotonda',luz=0.)
        F.pavimento(elipse,13.681,'mz-lucernario','Lucernario del patio de comidas',luz=0.)
        m=Malla('mz-plata')
        for u,v,ru,rv,n in [(x,z,r,r,9),(-73.46,-127.439,14.7,12.86,17)]:
            for a in np.linspace(-.948,.948,n):
                b=math.sqrt(max(.0,1.-a*a))
                m.caja(u+a*ru-.054,u+a*ru+.054,13.515,13.829,v-b*rv,v+b*rv,sin='-z +z')
                m.caja(u-b*ru,u+b*ru,13.516,13.775,v+a*rv-.054,v+a*rv+.054,sin='-x +x')
            if ru>6.:
                continue
            m.mat='mz-blanco'
            m.torno([(5.713,11.548),(5.713,13.855),(6.035,13.855),(6.035,13.581)],
                    u,v,n=80)
        m.objeto('Vidrio de la rotonda y retícula del patio',luz=.768)
        m=Malla('mz-cerco')
        for xx in (-68.007,-81.21):
            for zz in (-155.39,-100.37):
                m.caja(xx-3.142,xx+3.142,13.746,14.773,zz-3.211,zz+3.211,sin='-y')
                for du in np.arange(-2.844,3.016,.711):
                    m.caja(xx+du-.19,xx+du+.19,14.765,14.846,zz-3.124,zz+3.124)
        m.objeto('Remates ligeros sobre el patio',luz=.413)
    # Faja curva de luz continua alrededor del hueco. Los motivos de color
    # sobre la cara interior son una composición propia para el simulador.
    with capa(nivel='P1',parte='base'):
        m=Malla('mz-blanco')
        m.torno([(6.008,10.476),(5.689,10.476),(5.677,10.636),(5.677,11.661),
                 (5.969,11.732),(6.578,11.822),(6.661,11.614),(6.684,10.671),(6.008,10.476)],
                 x,z,n=72)
        for y in (10.489,11.62):
            m.mat='mz-aluminio'
            m.torno([(5.582,y),(5.582,y+.05),(5.79,y+.05)],x,z,n=72)
        for i,col in enumerate(('mz-flan','mz-tiza','mz-claro','mz-tiza')*4):
            m.mat=col
            m.torno([(5.645,10.569),(5.645,11.601)],x,z,n=6,
                    a0=22.5*i+.05,a1=22.5*(i+1)-.05)
        # Techo de lamas radiales alrededor de la corona.
        m.mat='nogal'
        for a in np.linspace(0.,math.tau,128,endpoint=False):
            u,v=math.cos(a),math.sin(a)
            barra(m,(x+6.611*u,11.527,z+6.611*v),(x+9.447*u,11.527,z+9.447*v),
                  'pletina74x222',tapas=True)
        for r0 in (6.773,9.44):
            m.mat='mz-calido'
            m.torno([(r0,11.398),(r0+.076,11.398),(r0+.076,11.449)],x,z,n=72)
        m.objeto('Corona de lamas y friso circular de Vialia',luz=1.168)
        # Cuatro columnas en las dos orillas del vano. Las acanaladuras
        # verticales son listones, no una textura plana.
        m=Malla('mz-aluminio')
        m.torno([(.418,.0),(.418,.117),(.334,.172),(.334,4.307),
                 (.392,4.317),(.392,4.579)],n=36)
        m.mat='mz-plata'
        for a in np.linspace(0.,math.tau,24,endpoint=False):
            cilindro(m,.331*math.cos(a),.331*math.sin(a),.119,4.316,.026,6)
        repetir(m.objeto('Fustes estriados del lucernario',luz=1.092),
            [(x+u,YCOM,z+v) for u,v in [(-4.419,-4.165),(4.419,-4.165),(-1.532,7.087),(1.532,7.087)]])
    with capa(nivel='P1',parte='services'):
        # Luminarias lineales de colores en el espacio central.
        rng=np.random.default_rng(815)
        m=Malla('mz-aluminio')
        for i in range(23):
            a=i*math.tau/23
            r0=float(rng.uniform(1.172,4.329))
            u=x+math.cos(a)*r0
            v=z+math.sin(a)*r0
            y=float(rng.uniform(10.27,11.839))
            m.mat='mz-junta'
            cilindro(m,u,v,y,13.496,.011,4)
            m.mat=('mz-calido','mz-neon','mz-nube','mz-sol','mz-cian')[i%5]
            p=np.array([u,y,v])
            w=np.array([float(rng.uniform(-.63,.63)),float(rng.uniform(-.528,.539)),
                        float(rng.uniform(-.74,.74))])
            barra(m,p-w,p+w,'tubo74:8',tapas=True)
        m.objeto('Lámparas de la rotonda',luz=0.)
        for u,v in [(-3.531,-3.),(3.531,-3.),(-3.531,3.),(3.531,3.)]:
            luz_panel(x+u,10.176,z+v,1.822,1.866,lm=8477,color=(1.,.916,.743),nivel='P1')
        for u,v in [(-6.34,4.213),(6.34,4.213)]:
            luz_panel(x+u,5.472,z+v,.912,1.552,lm=7890,color=(1.,.843,.722),nivel='P0')


def vialia():
    galeria_comercial()
    lucernario_vialia()


def orientacion_local(nivel,nombre,limites):
    """Orientación del escaparate hacia el pasillo que sirve cada parcela."""
    a,p,b,q=limites
    x,z=(a+b)*.5,(p+q)*.5
    if nivel=='P1':
        if nombre=='Mercadona':return 0
        if nombre=='Cine Yelmo':return 180
        if nombre in ('Taco Bell','La Famiglia se Sienta a la Mesa','100 Montaditos','Popeyes'):
            return 180
        if nombre in ('Sushi Artist','Original Kebab','All Rice'):return 180
        if nombre in ('KFC','Burger King'):return 0
        return 90 if x<-80. else -90
    if x>=0.:
        if nombre in ('Loterías','Relay'):return -90
        if nombre in ('Hertz','Europcar','Avis','Atesa'):return 180
        if nombre=='Primor':return 180
        return 0
    if nombre=='Hertz':return 180
    if nombre in ('Casa Kiki','La Cheesequería'):return 0
    if nombre=='Starbucks':return 180
    if nombre in ('Dunkin','Parfois','Orient Express','Manolo Bakes'):return 0
    if nombre in ('Super Skunk','K-Tuin','Mira Mira','Mayoral','Rodilla','Toy Planet'):return -90
    if nombre in ('Mango','Stradivarius','Bershka','Soloptical','Springfield','Juguettos','Primor'):
        return 90
    if nombre in ('Cortefiel','Sfera'):return 180
    return 0


def tono_local(nombre):
    if nombre in ('Hertz','Burger King','Atesa','Foster’s Hollywood'):return 'mz-sol'
    if nombre in ('Avis','Relay','Vodafone','KFC','Cine Yelmo','McDonald’s','K-Tuin','Ginos','Popeyes'):
        return 'mz-rubi'
    if nombre in ('Sushi Artist','Taco Bell','Game','Dunkin','Mira Mira'):return 'mz-violeta'
    if nombre in ('Starbucks','Europcar','Mercadona','Orient Express','Rail Coffee','100 Montaditos'):
        return 'mz-menta'
    if nombre in ('Loterías','Movistar','Phone House','Mayoral','Pepco','Sports Direct'):
        return 'mz-merida'
    if nombre in ('Orange','Vips','Udon','Rodilla','La Cheesequería'):return 'mz-coral'
    return 'mz-marco'


def frentes_comerciales(nivel):
    y=E.y(nivel)
    escaparates=[]
    bebidas=[]
    sillas=[]
    for i,r in enumerate(E.plano['rooms']):
        if r['level']!=nivel or r['kind']=='ticket':continue
        nombre=r['name']
        a,p,b,q=Polygon(r['points']).bounds
        # Entre la línea de tornos y el vestíbulo se dibuja el mostrador,
        # más corto que el área de atención indicada en el directorio.
        if nombre=='Rail Coffee':
            b=4.369
        if -42.<a<-38. and q>-174.:
            b=min(b,-38.771)
        if nombre=='Orient Express':
            p=-171.598
        if nombre=='Cine Yelmo':q=-22.1
        g=orientacion_local(nivel,nombre,(a,p,b,q))
        dx=(0.,1.,0.,-1.)[(g//90)%4]
        dz=(1.,0.,-1.,0.)[(g//90)%4]
        w=(b-a if dz else q-p)-.131
        d=(q-p if dz else b-a)-.127
        if w<1.78 or d<1.37:continue
        x=(a+b)*.5+dx*d*.5
        z=(p+q)*.5+dz*d*.5
        def sitio(u,v,angle=0):
            return (x+u*dz+v*dx,y,z-u*dx+v*dz,g+angle)
        arrendadora=nombre in ('Hertz','Europcar','Avis','Atesa')
        cafe=r['kind']=='cafe'
        altura=3.329 if arrendadora or nombre=='Rail Coffee' else (
               4.094 if nivel=='P0' else 4.582)
        color=tono_local(nombre)
        with marco(x,z,g,y):
            m=Malla('mz-placa' if not cafe else 'mz-blanco')
            l=w*.5
            acceso=min(max(1.057,w*.314),3.782)
            dintel=altura-.914
            m.caja(-l,l,.0,altura,-d,-d+.156,sin='-y +y')
            for s in (-1,1):
                m.caja(s*l,s*(l-.118),.0,altura,-d+.152,.0,sin='-y +y')
            m.mat='mz-solera'
            m.caja(-l,l,altura-.114,altura,-d,.0)
            m.mat=color
            m.caja(-l,l,dintel,altura-.126,-.152,.107,.013)
            m.mat='mz-tiza' if color!='mz-sol' else 'mz-negro'
            tam=min(.398,.969*(w-.54)/max(1.,len(nombre)*.956))
            F.texto(m,nombre,0.,dintel+.39-tam*.5,.123,tam,
                    ancho=min(w-.648,max(tam*len(nombre)*1.046,1.074)),
                    fino=nombre in ('Primor','Mango','Udon'),resolucion=1)
            for s in (-1,1):
                e,f=sorted((s*acceso*.5,s*(l-.062)))
                paño(m,e,f,.043,dintel,-.03,'mz-vidrio','mz-aluminio',
                     n=max(1,int((f-e)/1.665)),divisiones=0,ancho=.041,calado=.085)
                m.mat='mz-aluminio'
                m.caja(e,f,.0,.117,-.063,.052,sin='-y')
            m.mat='mz-nube'
            for v in (-.574,-min(d-.475,3.682)):
                m.caja(-l+.198,l-.198,altura-.183,altura-.127,v-.061,v+.061,sin='+y')
            if arrendadora:
                m.mat='mz-blanco'
                m.caja(-l+.26,l-.26,.027,1.021,-1.471,-.756,sin='-y')
                m.mat=color
                m.caja(-l+.234,l-.234,.918,1.098,-1.518,-.673)
                m.mat='mz-marco'
                m.caja(-.427,.389,1.162,1.737,-1.058,-.991)
                m.caja(-.046,.048,1.081,1.244,-1.148,-.996)
            elif cafe and d>3.64:
                # Dos caras de la barra y un frente de vitrina con bandejas.
                bar=min(5.06,w-.744)
                m.mat='nogal'
                m.caja(-bar*.5,bar*.5,.012,.991,-2.966,-2.106,sin='-y')
                m.mat='mz-gris'
                m.caja(-bar*.5-.061,bar*.5+.061,.969,1.087,-3.013,-2.028,.027)
                m.mat='mz-vidrio'
                m.caja(-bar*.462,bar*.116,1.094,1.514,-2.616,-2.123,sin='-y')
                m.mat='mz-cerco'
                m.caja(-bar*.465,bar*.12,1.503,1.529,-2.641,-2.107)
                if i%2==0:
                    bebidas.append(sitio(.0,-min(d-.471,4.369)))
                if w>5.47 and d>7.427:
                    for u in (-1.396,1.396):
                        sillas.append(sitio(u,-5.226))
            elif d>2.066:
                v=-min(d-.456,4.177)
                if nombre in ('Relay','Loterías','K-Tuin','Game','Vips','Mercadona','Phone House'):
                    escaparates.extend([sitio(u,v) for u in (-.674,.674)])
                m.mat='mz-aluminio'
                for s in (-1,1):
                    u=s*(l-.687)
                    m.caja(u-.386,u+.386,.0,1.644,v-.339,v+.471,sin='-y')
                    for j in range(5):
                        m.mat=('mz-menta','mz-flan','mz-marco','mz-coral','mz-ocre')[(i+j)%5]
                        m.caja(u-.342,u+.342,.142+j*.29,.291+j*.29,v+.469,v+.633,sin='-z')
            m.objeto('Frente de '+nombre,luz=1.863 if nivel=='P0' else 1.324)
            if arrendadora or cafe or nombre in ('Relay','Game','Taco Bell','Mercadona','K-Tuin'):
                luz_panel(0.,altura-.273,-1.485,min(w*.68,4.651),1.258,
                          lm=5881,color=(1.,.823,.676),nivel=nivel)
    J.vitrina(escaparates,tono='mz-junta')
    J.vitrina(bebidas,tono='nogal',producto='bebidas')
    J.sillas(sillas,tono='nogal',pie='mz-junta')


def aseos():
    m=Malla('mz-placa')
    for z in (-153.582,-148.471):
        m.caja(12.971,18.915,.0,3.107,z-.097,z+.097,sin='-y')
    m.caja(18.854,19.042,.0,3.168,-153.584,-148.481,sin='-y')
    m.mat='mz-junta'
    m.caja(12.923,19.159,3.014,3.211,-153.772,-148.288)
    m.mat='mz-cerco'
    for z in (-153.536,-148.525):
        m.caja(13.131,13.33,.034,3.033,z-.221,z+.221,sin='-y')
    m.objeto('Servicios del vestíbulo de andenes',luz=2.534)
    J.placa('Aseos     WC',12.834,2.351,-151.022,4.427,.581,-90.,fondo='mz-rotulo')
    luminaria(16.338,2.994,-151.021,1.02,.443,lm=2843,material='mz-cerco',nivel='P0')


def paso_vias():
    # Cabinas pequeñas de atención, con frente de cristal y coronación de chapa.
    m=Malla('mz-aluminio')
    m.caja(-1.382,1.382,0.,.846,-.721,.681,sin='-y')
    m.mat='mz-junta'
    m.caja(-1.401,1.401,.836,.918,-.781,.733,.008)
    for s in (-1,1):
        m.mat='mz-cerco'
        m.caja(s*1.268,s*1.36,.891,2.394,-.682,.689)
        m.mat='mz-vidrio'
        m.cara([(s*1.251,.909,-.529),(s*1.251,.909,.493),
                (s*1.251,2.29,.493),(s*1.251,2.29,-.529)][::s])
    paño(m,-1.353,1.353,.922,2.384,-.69,'mz-vidrio-sol','mz-aluminio',n=3)
    paño(m,-1.361,1.361,1.357,2.357,.611,'mz-vidrio','mz-aluminio',n=3)
    m.mat='mz-cerco'
    m.caja(-1.46,1.46,2.345,2.473,-.887,.814,.054)
    m.mat='mz-nube'
    m.caja(-1.304,1.299,2.309,2.349,.076,.294)
    repetir(m.objeto('Cabinas de atención en el área de embarque',luz=1.724),
        [(-31.32,0.,-147.118,180.),(-2.87,.0,-146.834,180.),(20.633,.0,-149.01,180.)])
    for u,z in [(-31.03,-153.42),(-28.147,-153.41),(-7.74,-154.01),(-5.019,-154.02)]:
        objeto('banco-vestibulo','P0',u,0.,z,giro=0)
    for x,z in [(-29.033,-146.383),(-6.017,-146.058),(9.344,-149.664)]:
        objeto('papelera','P0',x,.0,z)
    # Pórticos para la señalización de cada grupo de vías.
    for a,b,z,txt in [
        (-28.928,-5.061,-161.643,'Alta velocidad      ·      Control de equipajes'),
        (4.877,19.267,-160.847,'Media distancia      ·      Vías 6–8')]:
        m=Malla('mz-plata')
        for x in (a,b):
            cilindro(m,x,z,.0,3.615,.09,10)
            cilindro(m,x,z,.0,.297,.243,12)
        m.caja(a-.097,b+.097,3.611,3.807,z-.086,z+.097)
        m.objeto('Dintel de señalización de los andenes',luz=1.379)
        J.placa(txt,(a+b)*.5,2.951,z,min(9.63,b-a-.49),.619,180.,
                fondo='mz-rotulo',techo=3.847)
    for x,z,ang in [(-27.997,-166.56,0),(-24.809,-166.56,0),(-9.427,-166.56,0),
                     (-6.673,-166.56,0)]:
        objeto('poste-cinta','P0',x,.0,z,giro=ang,tramo=1.918)
    # Relación directa del acceso de Cercanías con la galería del hotel.
    J.placa('Cercanías     ·     Metro   →',24.063,3.087,-160.828,5.421,.513,
            giro=90.,fondo='mz-rubi',techo=7.098,doble=True)
    m=Malla('mz-cerco')
    for x in (-30.832,18.721):
        for z in (-169.329,-164.538):
            cilindro(m,x,z,.0,3.527,.226,16)
    m.objeto('Apoyos de la galería de embarque',luz=1.176)


def servicios():
    for nivel in ('P0','P1'):
        with capa(nivel=nivel,parte='services'):
            frentes_comerciales(nivel)
    with capa(nivel='P0',parte='services'):
        aseos()
        paso_vias()
        # Las macetas flanquean el arranque en la planta baja sin entrar
        # en la zona de paso de la escalera ni del ascensor.
        B.palma([(-47.419,.0,-190.846,0.,1.372),(-47.816,.0,-179.774,48.,1.27),
                 (-73.791,0.,-193.644,19.,1.251),(-82.128,.0,-194.473,94.,1.119)],
                maceta='mz-junta',semilla=362,frondas=9)
        for z in (-189.142,-199.112):
            objeto('papelera','P0',-52.81 if z<-192. else -43.362,0.,z)
    with capa(nivel='P1',parte='services'):
        for x,z in [(-72.514,-194.836),(-42.418,-179.36),(-47.106,-136.061),
                    (-85.419,-90.46),(-92.365,-137.616)]:
            objeto('banco-vestibulo','P1',x,YCOM,z,giro=0)
            objeto('papelera','P1',x+1.762,YCOM,z)
        J.placa('Cines   ·   Restauración',-50.439,YCOM+2.592,-156.691,6.451,.577,
            giro=180.,fondo='mz-rotulo',techo=13.18,doble=True)



def citas():
    # Longitudes de la cartografía proyectada, en metros. Las longitudes
    # de explotación pueden diferir de las del polígono o eje dibujado.
    for t in E.vias.values():
        if t['level']!='P0':continue
        fuente='https://www.openstreetmap.org/way/'+str(t['osmWay'])
        longitud=t['z1']-t['z0']
        medida('Eje representado de la vía '+t['n'],round(longitud,2),longitud,fuente,
               'Proyección sobre el eje del plano. El tramo arranca en la topera y termina en el límite del recorte.')
    for a in E.andenes:
        if a['level']!='P0':continue
        fuente='https://www.openstreetmap.org/way/'+str(a['osmWay'])
        nombre=' · vías '+', '.join(a['tracks'])
        for concepto,clave in [('Longitud del andén','d'),('Anchura regularizada','w')]:
            medida(concepto+nombre,a[clave],a[clave],fuente,
                   'Tamaño del andén cartografiado, alineado con las vías para generar su losa en el modelo.')
    for x,a in zip(MONTANTES,[a for a in E.andenes if a['level']=='P0']):
        medida('Eje de pilares sobre el andén '+', '.join(a['tracks']),a['x'],x,
               'https://www.openstreetmap.org/way/'+str(a['osmWay']),
               'Abscisa local respecto al origen del plano. Las columnas se alinean con los centros de andén.')
    E.notas.extend([
        'Las cotas de los ejes y andenes expresan fidelidad al plano de partida. No constituyen una medición topográfica independiente.',
        'La cubierta de cuatro vanos sigue cinco alineaciones de apoyos. La altura de los lucernarios y los acabados se interpretan a partir de las fotos de la estación.',
        'La planta de Cercanías se sitúa a ocho metros bajo el vestíbulo. Se representan los dos andenes y un tramo del túnel. Las alturas y los enlaces interiores son aproximados.'
    ])
    J.referencia('portada', 'La fachada de Explanada de la Estación', (-46.541, 2.316, -277.619),
                 (-13.766, 6.631, -249.096), 33, 'File:Estación_de_Málaga_María_Zambrano_001.jpg', 'ma11')
    J.referencia('plaza', 'El acceso central de Vialia', (-1.915, 1.695, -281.472),
                 (-18.329, 6.57, -249.217), 29, 'File:Málaga_estación.JPG', 'i30')
    J.referencia('cubierta', 'Marquesina y hotel junto a los taxis', (93.441, 3.892, -276.429),
                 (18.607, 11.864, -245.677), 34, 'File:Málaga_-_Estación_María_Zambrano_02.jpg', 'i28')
    J.referencia('alero', 'Bajo el gran vuelo del porche', (-25.991, 1.668, -255.867),
                 (-11.338, 3.472, -248.878), 51, 'File:Malaga,_España_-_panoramio_(2).jpg', 'ma20')
    J.referencia('rotulo', 'Letras de la estación', (-13.617, 2.366, -271.566),
                 (-16.781, 6.497, -249.663), 39, 'https://www.seat61.com/images2/malaga-maria-zambrano.jpg', 'vm0_7')
    J.referencia('vestibulo', 'Vestíbulo de llegadas y salidas', (-17.155, 1.755, -211.386),
                 (-17.082, 5.634, -176.197), 37, 'File:The_station_hall_of_Malaga-Maria_Zambrano,_15.08.2014.jpg', 'i50', luces=True)
    J.referencia('panel', 'El panel de información y el reloj', (-17.54, 1.689, -200.66),
                 (-17.137, 4.28, -176.414), 34, 'https://www.seat61.com/images2/malaga-maria-zambrano2.jpg', 'vm0_8', luces=True)
    J.referencia('taquillas', 'La banda de billetes junto a la galería', (-17.42, 1.689, -185.79),
                 (-3.013, 3.954, -197.348), 45, 'https://web.archive.org/web/20100113063903im_/http://ave.sur.es/images/stories/estacion/vialia2.jpg', 'vm10_2')
    J.referencia('entrada', 'Hacia la salida principal', (-17.814, 1.688, -206.831),
                 (-17.477, 5.453, -248.896), 44, 'File:Malaga_Maria_Zambrano.jpg', 'i18')
    J.referencia('lateral', 'Alquileres y galería del hotel', (10.797, 1.684, -219.918),
                 (14.91, 3.945, -232.856), 48, 'https://www.exteriorplus.es/images/2024/06/05/2024_06_05-aquarius_001.jpg', 'vm8_3')
    J.referencia('hotel', 'Acceso al hotel desde Héroe de Sostoa', (80.166, 2.144, -157.751),
                 (36.55, 15.791, -178.577), 46, 'https://upload.wikimedia.org/wikipedia/commons/2/2b/M%C3%A1laga_-_Hotel_Barcel%C3%B3_M%C3%A1laga_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original', 'ma51_3')
    J.referencia('tobogan', 'El tobogán del hotel', (27.171, 1.619, -173.844),
                 (32.978, 4.888, -181.331), 55, 'File:Barcelo_Malaga.jpg', 'ma51_1', luces=True)
    J.referencia('lucernario', 'La rotonda del centro comercial', (-73.893, 8.018, -188.608),
                 (-56.606, 11.978, -186.797), 53, 'https://www.exteriorplus.es/images/2024/06/05/2024_06_05-aquarius_001-2.jpg', 'vm8_4', luces=True)
    J.referencia('galeria', 'Escaleras y lucernario de Vialia', (-39.606, 1.686, -183.386),
                 (-57.268, 5.842, -185.087), 48, 'File:R.E.N.F.E.,_Málaga,_Spain_-_panoramio_(8).jpg', 'ma52_0', luces=True)
    J.referencia('embarque', 'Acceso al área de embarque', (-10.716, 1.643, -171.094),
                 (-10.719, 4.118, -138.612), 36, 'File:Malaga,_Estación_María_Zambrano.jpg', 'ma21')
    J.referencia('control', 'Zona de embarque junto a la galería', (-22.678, 1.647, -168.938),
                 (-8.97, 3.314, -154.168), 52, 'File:2009_08_-_Malaga_Railway_Station.JPG', 'i0')
    J.referencia('salidas', 'Los andenes desde la galería superior', (6.696, 8.115, -164.059),
                 (11.231, 2.912, -133.842), 26, 'File:Estación_Mariá_Zambrano_(1142313387).jpg', 'i12')
    J.referencia('tope', 'Las dos vías junto al andén cuatro', (11.562, 1.693, -141.493),
                 (11.054, 3.035, -112.713), 38, 'File:Málaga-María_Zambrano_II.JPG', 'ma33')
    J.referencia('andenes', 'Plataformas de alta velocidad', (-21.035, 1.594, -49.742),
                 (-21.399, 3.476, -12.149), 37, 'File:Málaga-María_Zambrano_I.JPG', 'i32')
    J.referencia('estructura', 'Apoyos de la nave', (-3.814, 1.661, -74.087),
                 (-14.719, 4.034, -76.109), 42, 'File:Ave_Málaga.jpg', 'i4')
    J.referencia('trenes', 'Extremo de la marquesina y vías de salida', (-19.054, 10.802, 302.817),
                 (-19.734, 10.116, 268.728), 35, 'File:MLG-María_Zambrano_2.jpg', 'ma25')
    J.referencia('cercanias', 'Andenes subterráneos de Cercanías', (47.293, -6.354, -81.354),
                 (42.324, -5.976, -56.382), 36, 'https://upload.wikimedia.org/wikipedia/commons/5/53/Estaci%C3%B3n_Mar%C3%ADa_Zambrano_Andenes_Subterr%C3%A1neos_Cercan%C3%ADas.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original', 'ma13', luces=True)


def modela():
    global E
    E=estacion('54413')
    E.singular=True
    F.materiales()
    J.materiales()
    materiales()
    if toca('via'):
        via()
    if toca('cercanias'):
        cercanias()
    if toca('naves'):
        naves()
    if toca('entrada'):
        entrada()
    if toca('vestibulo'):
        vestibulo()
    if toca('hotel'):
        hotel()
    if toca('vialia'):
        vialia()
    if toca('servicios'):
        servicios()
    O.agrupar_pequenos(997,32)
    citas()


if __name__ in ('estacion', '__main__'):
    modela()
