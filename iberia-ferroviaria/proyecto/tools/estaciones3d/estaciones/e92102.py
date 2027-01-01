"""Toledo, estación terminal de Narciso Clavería. MZA, 1919.

La fachada y planta se registran con los proyectos de la Fototeca de
la Fundación de los Ferrocarriles Españoles, 0431-IF y 0430-IF.
La longitud general se ajusta al edificio actual y las vías se trazan
desde la ficha de la estación. Las cotas del alzado se han escalado
gráficamente, no se presentan como medidas de obra. Las tracerías son
una interpretación geométrica por observación de los detalles de campo.
"""
import math
import os
import sys
import numpy as np
from shapely.geometry import box
from shapely.ops import unary_union

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from taller_est import *
import ferroviaria as F
import viajeros as J
import ornamento as O

SOLO=set(filter(None,os.environ.get('SOLO','').split(',')))
C=-156.85                           # eje del tercer vano, no de todo el conjunto
FRENTE=-20.34
VIAS=-4.04
VENTAS=-9.64
OESTE=-199.05
ESTE=-115.05
Z0=C-11.30
Z1=C+11.30
TORRE=OESTE+2.55
XT=-15.56
MZA='https://archivo.docutren.com/index.php/reproduccion-del-proyecto-para-la-estacion-de-toledo-en-la-linea-castillejo-toledo'
DET='https://archivo.docutren.com/index.php/reproduccion-del-proyecto-para-la-nueva-estacion-de-toledo-de-la-linea-castillejo-a-toledo'
L='to-ladrillo'
D='to-tostado'
P='to-piedra'
A='to-albanega'
N='to-nogal'
K='to-negro'
M='to-madera'
CE='to-azulejo'
CR='to-fondo'
BR='to-bronce'
AZ='to-cobalto'
VE='to-verde'
TA='to-tabla'
VID=('to-ambar','to-rosa','to-azul','to-esmeralda','to-perla')

def toca(k):
    return not SOLO or k in SOLO

def materiales():
    for nom,tono in [(L,[.862,.611,.38]),(D,[.576,.361,.188]),(A,[.932,.757,.541])]:
        material_propio(nom,'ladrillo-claro',color=tono,media=[v*.78 for v in tono],
            lado=[1.11,.843],mortero=[.46,.37,.295],relieve=.64,macro=.074)
    material_propio(P,'caliza',color=[1.024,.971,.858],losa=[.69,.375],junta=.003)
    material_propio('to-mampuesto','caliza',color=[.584,.498,.357],losa=[.418,.296],
                    junta=.019,rejunte=[.588,.495,.392],tono_losa=.22)
    for nom,tono in [(N,[.134,.083,.061]),(M,[.384,.203,.081]),(TA,[.164,.097,.046])]:
        material_propio(nom,'madera',color=tono,media=[v*.51 for v in tono],rug=[.285,.476])
    for nom,tono,metal in [(K,[.021,.024,.021],.54),(BR,[.416,.232,.057],.77),
            ('to-pilar',[.055,.065,.063],.57),('to-ala',[.387,.311,.257],.23),
            ('to-tablero',[.629,.608,.555],.26),('to-junta',[.167,.183,.16],.35)]:
        material_propio(nom,'acero-pintado',color=tono,media=tono,rug=[.22,.45],metal=metal)
    for nom,tono in [(CE,[.752,.758,.648]),(VE,[.042,.186,.114]),(AZ,[.016,.082,.135])]:
        material_propio(nom,'ceramica',color=tono,losa=[.174,.174],junta=.002,
                        rejunte=[.127,.106,.08],rug=[.119,.33])
    for nom,tono in zip(VID,([.991,.792,.282],[.844,.169,.079],[.055,.288,.633],
                                [.026,.475,.263],[.861,.887,.696])):
        material_propio(nom,'vidriera',color=tono,media=tono,transmite=.31,
                        opacidad=.72,rug=[.162,.246])
    material_propio(CR,'vidrio',color=[.893,.924,.887],transmite=.91,opacidad=.131,
                    rug=[.065,.16])
    material_propio('to-opalo','lampara',color=[1.,.809,.487],brillo=3.35)
    material_propio('to-barro','terrazo',color=[1.,.519,.33],losa=[.217,.217],
                    tono_losa=.142,junta=.004,rejunte=[.221,.133,.079],rug=[.192,.43])
    material_propio('to-acera','granito',color=[.799,.742,.619],losa=[.53,.39],junta=.005)
    material_propio('to-banda','podotactil',color=[.763,.141,.064],media=[.614,.13,.051])
    material_propio('to-borde','granito-liso',color=[1.28,1.28,1.25],losa=[.56,.84],
                    tono_losa=.047,junta=.005,rug=[.343,.589])

def sillar(x,y,z,w,h,d,**kw):
    """Las coordenadas de la planimetría aquí describen los centros."""
    return caja(x,y-h/2,z,w,h,d,**kw)

def caj(m,mat,x,y,z,w,h,d,b=.0):
    m.mat=mat
    m.caja(x-w/2,x+w/2,y-h/2,y+h/2,z-d/2,z+d/2,bisel=b)

def disco(m,mat,x,y,z,r,n=28):
    m.mat=mat
    O.disco(m,x,y,z,r,n=n)

def placa(m,mat,pts,z,d=.0):
    # Polígono en el plano XY, con frente hacia +Z.
    m.mat=mat
    if sum(u[0]*v[1]-v[0]*u[1] for u,v in zip(pts,pts[1:]+pts[:1]))<0:
        pts=pts[::-1]
    m.cara([(x,y,z) for x,y in pts])
    if d:
        m.cara([(x,y,z-d) for x,y in reversed(pts)])
        for p,q in zip(pts,pts[1:]+pts[:1]):
            m.cara([(*p,z),(*p,z-d),(*q,z-d),(*q,z)])

def anillo(m,mat,x,y,z,r,e,prof=.028,ini=0,fin=math.tau,n=28):
    m.mat=mat
    O.anillo(m,x,y,z,r,e,prof,ini,fin,n)

def taladro(m,mat,x,base,z,ancho,h):
    caj(m,mat,x,base+h*.5,z,ancho,h,.111)
    disco(m,mat,x,base+h,z+.0558,ancho*.5)

def losange(m,mat,x,y,z,w,h,d=.0):
    placa(m,mat,[(x,y-h/2),(x+w/2,y),(x,y+h/2),(x-w/2,y)],z,d)

def curva(m,mat,pts,e,cerrado=False):
    m.mat=mat
    O.curva(m,pts,e,caras=5,tapas=False,cerrado=cerrado)

def arquivolta(m,x,y,z,r,e=.17,d=.09,n=17,ang=0,lobulos=True):
    """Rosca de ladrillo aparejado. La luz de herradura se prolonga bajo la imposta."""
    a0=-ang
    paso=(math.pi+2*ang)/n
    for i in range(n):
        a,b=a0+i*paso,a0+(i+1)*paso
        def pos(a,h):
            return x+math.cos(a)*(r+h),y+math.sin(a)*(r+h)
        placa(m,D if i%4==2 else L,[pos(a,0),pos(a,e),pos(b,e),pos(b,0)],
                z+(.011 if i%2 else 0),d)
    anillo(m,A,x,y,z+.012,r+e+.02,.05,.058,a0,math.pi+ang,n*2)
    if lobulos:
        for i in range(n):
            angle=a0+(i+.5)*paso
            cx=x+(r+.025*e)*math.cos(angle)
            cy=y+(r+.025*e)*math.sin(angle)
            ri=r*math.sin(paso/2)
            anillo(m,A,cx,cy,z+.022,ri,.041,d*.91,angle-math.pi*.48,angle+math.pi*.48,6)
            # Dos filetes oscuros a la raíz del lóbulo.
            for s in (-1,1):
                u=angle+s*.5*paso
                placa(m,D,[pos(u-.011,-.023),pos(u+.011,-.023),
                           pos(u+.018,-ri*.28),pos(u-.018,-ri*.28)],z+.034,.098)

def arco_calado(m,x,y,z,r,w,prof,mat=L):
    """Macizo sobre un arco; se deja abierto el paso de luz y de viajeros."""
    for i in range(24):
        a=i*math.pi/24
        b=(i+1)*math.pi/24
        p=(x+r*math.cos(a),y+r*math.sin(a))
        q=(x+r*math.cos(b),y+r*math.sin(b))
        placa(m,mat,[p,q,(q[0],y+r+.24),(p[0],y+r+.24)],z,prof)
    for s in (-1,1):
        caj(m,mat,x+s*(w/2+r)*.5,y+(r+.24)*.5,z-prof/2,w/2-r,r+.24,prof)

def corona(m,x,y,z,r):
    disco(m,D,x,y,z,r)
    anillo(m,P,x,y,z+.011,r*.926,r*.078,.046)
    m.mat=BR
    O.estrella(m,x,y,z+.023,r*.76,.022,8)
    disco(m,P,x,y,z+.053,r*.42,16)
    O.flor(m,x,y,z+.054,.364*r,8,BR,P,D)

def cornisa(m,x,y,z,w,h=.77):
    caj(m,D,x,y,z,w,.16*h,.21)
    caj(m,L,x,y+.297*h,z+.03,w,.432*h,.257)
    caj(m,A,x,y+.56*h,z+.117,w+.136,.17*h,.353)
    caj(m,D,x,y+.762*h,z+.156,w+.24,.249*h,.427)
    count=max(1,int(w/.312))
    for k in range(count):
        q=x-w/2+w*(k+.5)/count
        caj(m,A,q,y+.22*h,z+.176,.142,.392*h,.226)
        caj(m,L,q,y+.68*h,z+.302,.224,.183*h,.16)

def merlon(m,x,y,z,h=.423):
    # Remate piramidal dispuesto en los piñones y sobre el pretil.
    for j in range(4):
        w=h*(.683-j*.133)
        caj(m,A if j==2 else L,x,y+h*(.12+j*.209),z,w,.228*h,w)
    caj(m,D,x,y+.946*h,z,.118*h,.14*h,.118*h)

def pinaculo(m,x,y,z,r):
    caj(m,D,x,y+.32*r,z,.61*r,.66*r,.61*r)
    caj(m,A,x,y+.633*r,z,.789*r,.144*r,.785*r)
    caj(m,L,x,y+1.04*r,z,.51*r,.696*r,.51*r)
    caj(m,D,x,y+1.4*r,z,.713*r,.129*r,.704*r)
    merlon(m,x,y+1.443*r,z,.84*r)
    disco(m,'to-mampuesto',x,y+1.04*r,z+.257*r,.107*r,10)

def barandilla_celosia(m,x,y,z,w,h):
    caj(m,P,x,y-.042,z,w+.14,.094,.237)
    caj(m,A,x,y+h,z,w+.15,.107,.199)
    n=max(1,round(w/.236))
    for i in range(n):
        t=x-w/2+(i+.5)*w/n
        losange(m,'to-mampuesto',t,y+h/2,z,.24,h,.095)
        losange(m,L,t,y+h/2,z+.004,.113,h*.63,.0)
        caj(m,L,t+.11,y+h/2,z,.044,h,.112)


def mampara(m,w,h,vidrio=False):
    """Hoja de madera con cuadrícula embutida y herrajes."""
    for s in (-1,1):
        cx=w*.25*s
        lx=w*.475-.14
        caj(m,N,cx,h*.5,.014,w*.496,h,.117)
        for u in (-1,1):
            caj(m,TA,cx+u*lx*.5,h*.5,.077,.068,h,.038)
        for j in range(3):
            y=(j+.5)*h/3
            caj(m,M,cx,y,.076,lx-.081,h/3-.13,.023)
            caj(m,CR if vidrio and j==2 else N,cx,y,.091,lx-.15,h/3-.201,.018)
            for u in (-1,1):
                caj(m,TA,cx+u*(lx-.17)*.5,y,.105,.039,h/3-.173,.024)
                caj(m,TA,cx,y+u*(h/3-.20)*.5,.104,lx-.136,.035,.022)
            if j==2 and vidrio:
                losange(m,VE,cx,y,.105,lx*.604,h*.184,.042)
                losange(m,BR,cx,y,.124,lx*.317,h*.117)
            elif lx>.59:
                losange(m,M,cx,y,.106,lx*.59,h*.191)
                losange(m,N,cx,y,.108,lx*.47,h*.166)
        caj(m,BR,s*.093,1.116,.132,.029,.27,.055)
        caj(m,K,s*.123,.259,.097,.192,.053,.024)

def ajimez(m,x,y,z,w,h,partidos=2,ribete=True):
    r=w/2
    cy=y+h-r
    taladro(m,K,x,y,z,w,h-r)
    for i in range(partidos):
        a=x-w/2+w*(i+.5)/partidos
        caj(m,'to-junta',a,y+(h-r)/2,z+.065,w/partidos-.068,h-r-.103,.026)
        caj(m,TA,a+w/partidos*.5,y+(h-r)/2,z+.097,.041,h-r,.057)
    caj(m,N,x,cy,z+.095,w,.092,.057)
    for i in range(1,partidos*2):
        a=math.pi*i/(partidos*2)
        curva(m,N,[(x,cy,z+.093),(x+r*.94*math.cos(a),cy+r*.94*math.sin(a),z+.093)],.041)
    for s in (-1,1):
        caj(m,L,x+s*(r+.084),y+(h-r)/2,z+.043,.152,h-r,.195)
        caj(m,P,x+s*(r+.079),cy,z+.114,.239,.116,.22)
    if ribete:arquivolta(m,x,cy,z+.161,r,.176,.143,11,.067)
    else:anillo(m,A,x,cy,z+.115,r+.04,.091,.149,0,math.pi,16)
    caj(m,P,x,y-.057,z+.051,w+.32,.114,.362)

def ala_tramo():
    m=Malla(L)
    W=4.49375
    caj(m,L,0.,4.31,-.217,W,8.62,.428)
    for j in range(7):
        y=.921+j*1.029
        caj(m,'to-mampuesto',0,y,-.007,W-.056,.719,.023)
        caj(m,A,0,y+.406,.023,W-.014,.078,.09)
    caj(m,'granito-liso',0,.541,.041,W,1.082,.184)
    # Ladrillo de esquina, zócalo de granito y macizos de piedra mixtos.
    for s in (-1,1):
        for j in range(6):
            w=.156 if j%2 else .261
            caj(m,A,s*(.933+w/2),1.335+.264*j,.082,w,.241,.166)
        caj(m,P,s*.897,1.48,.093,.23,2.96,.21)
        caj(m,L,s*.869,5.505,.082,.32,4.76,.195)
        caj(m,L,s*1.159,5.867,.051,.172,3.985,.121)
    mampara(m,1.607,2.972)
    caj(m,P,0.,3.026,.108,2.264,.206,.209)
    for i in range(-2,3):
        x=i*.382
        taladro(m,K,x,3.158,.102,.268,.749)
        anillo(m,P,x,3.907,.166,.137,.072,.054,0,math.pi,9)
        caj(m,P,x-.185,3.547,.143,.097,.789,.164)
    caj(m,P,.963,3.547,.143,.097,.789,.164)
    cornisa(m,0.,4.077,.098,2.35,.392)
    ajimez(m,0.,4.787,.134,1.344,2.793)
    barandilla_celosia(m,0.,4.491,.335,1.527,.373)
    for i in range(-5,6):
        losange(m,D,i*.293,8.056,.017,.278,.33,.083)
    cornisa(m,0.,8.258,.11,W,.562)
    for i in range(14):merlon(m,(i-6.5)*W/14,8.776,.143,.399)
    return m.objeto('Tramo de fábrica con paño de mampuesto, celosía y cinco arcos',luz=2.77)

def puerta_lateral():
    m=Malla(L)
    caj(m,L,0,4.539,-.283,6.127,9.078,.563)
    for j in range(7):
        caj(m,'to-mampuesto',0.,.921+j*1.029,-.021,5.917,.713,.059)
    for s in (-1,1):
        caj(m,P,1.302*s,2.025,.053,.758,4.05,.112)
    caj(m,P,0.,3.628,.053,2.602,.87,.112)
    for s in (-1,1):
        caj(m,A,s*2.965,4.321,.041,.271,8.642,.176)
        caj(m,'granito-liso',s*1.99,.474,.086,2.108,.948,.19)
    mampara(m,1.866,3.201,True)
    disco(m,N,0.,3.187,.144,.947)
    for s in (-1,1):
        losange(m,TA,s*.426,3.146,.146,.784,.884)
        losange(m,VE,s*.426,3.146,.149,.565,.637)
        corona(m,s*1.375,3.729,.147,.283)
    anillo(m,P,0.,3.125,.154,1.,.232,.105,-.276,math.pi+.276,24)
    cornisa(m,0.,4.129,.097,3.997,.431)
    for s in (-1,1):
        ajimez(m,s*.652,4.922,.097,1.043,2.796)
    barandilla_celosia(m,0.,4.746,.352,2.723,.544)
    cornisa(m,0.,8.405,.08,6.187,.671)
    # Hastial escalonado con los siete pináculos de la fotografía i29.
    for i in range(-3,4):
        h=2.02-.525*abs(i)
        x=i*.868
        caj(m,L,x,8.893+h/2,-.212,.88,h,.41)
        pinaculo(m,x,8.874+h,.041,.774)
    corona(m,0.,9.788,.126,.384)
    return m.objeto('Testero de pabellón y puerta de herradura',luz=2.4)

def faldones(x,z,w,d,y,h):
    m=Malla('teja')
    x0,x1=x-w/2,x+w/2
    z0,z1=z-d/2,z+d/2
    m.caja(x0,x1,y-.177,y,z0,z1)
    if d>=w:
        a=(x,y+h,z0+w*.397);b=(x,y+h,z1-w*.397)
        m.cara([(x0,y,z1),b,a,(x0,y,z0)])
        m.cara([(x1,y,z0),a,b,(x1,y,z1)])
        m.cara([(x0,y,z0),a,(x1,y,z0)])
        m.cara([(x1,y,z1),b,(x0,y,z1)])
    else:
        a=(x0+d*.389,y+h,z);b=(x1-d*.389,y+h,z)
        m.cara([(x1,y,z0),(x0,y,z0),a,b])
        m.cara([(x0,y,z1),(x1,y,z1),b,a])
        m.cara([(x0,y,z0),(x0,y,z1),a])
        m.cara([(x1,y,z1),(x1,y,z0),b])
    m.mat=D
    for p,q in [((x0,y,z0),a),((x1,y,z0),a if d>=w else b),
                ((x0,y,z1),b if d>=w else a),((x1,y,z1),b),(a,b)]:
        barra(m,p,q,'tubo110:8')
    return m.objeto('Faldones de teja curva y limatesas',luz=1.5)

def alas():
    puntos=[]
    for a,b in [(-187.937,-168.15),(-145.55,-125.763)]:
        # El plano original dibuja los dos lienzos de cinco ejes.
        paso=(b-a)/5
        for i in range(5):
            z=a+paso*(i+.5)
            for x,giro in [(-18.035,-90),(VIAS,90)]:
                puntos.append((x,0.,z,giro,(paso/4.49375,1,1)))
        faldones(-11.036,(a+b)*.5,14.373,b-a+.21,8.66,1.825)
    repetir(ala_tramo(),puntos)
    repetir(puerta_lateral(),[(x,0,z,a) for z in (-191.0,-122.7)
            for x,a in [(-18.035,-90),(VIAS,90)]])
    for z in (-191.,-122.7):
        faldones(-11.036,z,14.171,6.188,8.87,1.52)
    # Los dos salones laterales y el paso histórico entre oficinas.
    for z in (-193.884,-119.815):
        sillar(-11.05,4.36,z,13.87,8.72,.391,material=L)
    for z in (-183.6,-173.7,-140.04,-130.97):
        for x,w in [(-15.114,4.99),(-7.503,5.022)]:
            sillar(x,2.44,z,w,4.88,.141,material='yeso',parte='base')
    for x in (-12.37,-10.174):
        for a,b in [(-193.6,Z0), (Z1,-120.293)]:
            huecos=[puerta((b-a)*t,1.27,2.56,hojas=1) for t in (.192,.562,.822)]
            muro((x,a),(x,b),0,4.429,.163,huecos,material='yeso',parte='base')
    # Cuerpo auxiliar oriental que se aprecia detrás del andén 1.
    sillar(-11.,2.072,-117.618,12.606,4.144,4.936,material=A)
    faldones(-11.,-117.56,13.335,4.992,4.151,1.119)
    m=Malla(P)
    for x in (-15.5,-11.,-6.5):
        ajimez(m,x,1.152,-115.098,1.387,2.378)
    m.objeto('Testero bajo del ala oriental',luz=2.)
    for z in (-184.417,-137.93):
        cajita=Malla(D)
        for i in range(3):
            caj(cajita,A,-11.4,10.38+i*.382,z,.451,.393,.451)
        for i in (0,1,2):caj(cajita,L,-11.4,11.02+i*.18,z,.704-.11*i,.168,.704-.11*i)
        cajita.objeto('Chimenea de ladrillo',luz=.438)

def cuerpo_torre():
    m=Malla(L)
    ancho=5.1
    caj(m,L,0.,13.4,-.159,ancho,19.24,.311)
    arco_calado(m,0.,2.468,.012,1.45,ancho,.393,P)
    for s in (-1,1):
        caj(m,P,s*1.993,1.24,-.19,1.122,2.48,.394)
        caj(m,'granito-liso',s*1.995,.366,-.174,1.154,.731,.427)
        caj(m,D,s*2.386,13.03,.026,.29,18.232,.14)
    anillo(m,A,0.,2.468,.045,1.58,.23,.081,-.247,math.pi+.247,24)
    cornisa(m,0.,4.121,.012,ancho,.445)
    for s in (-1,1):ajimez(m,.79*s,4.917,.002,1.169,2.553)
    cornisa(m,0.,7.867,.017,ancho,.441)
    for i in range(-1,2):ajimez(m,i*1.104,8.528,-.015,.717,1.584,1,False)
    for j in range(2):
        for i in range(5-j):
            x=(i-(4-j)*.5)*.694
            losange(m,D,x,10.688+.461*j,.028,.642,.709,.053)
            losange(m,'to-tablero',x,10.688+.461*j,.036,.438,.484)
            losange(m,K,x,10.688+.461*j,.039,.249,.338)
    cornisa(m,0.,11.761,.017,ancho,.558)
    for i in range(-2,3):
        x=i*.684
        ajimez(m,x,12.589,.009,.503,1.781,1,False)
        for s in (-1,1):caj(m,VE,x+s*.296,13.225,.133,.107,1.269,.202)
    # Sebka calada bajo el cuerpo de los relojes.
    for i in range(-4,5):
        for j in range(3):
            if (i+j)%2:continue
            u=i*.36
            losange(m,D,u,14.775+.44*j,.06,1.046,1.273,.043)
            losange(m,A,u,14.775+.44*j,.065,.812,1.055)
            losange(m,K,u,14.775+.44*j,.066,.358,.548)
    cornisa(m,0.,16.307,.044,ancho,.677)
    # Escalas del reloj en el alzado. La esfera se añade con la hora de la partida.
    for r,e,mate,dep in [(2.007,.214,D,.048),(1.861,.147,A,.088),(1.7,.144,L,.119)]:
        anillo(m,mate,0,19.59,dep,r,e,.071,n=48)
    for i in range(15):
        a=i*math.tau/15
        anillo(m,D,1.447*math.cos(a),19.59+1.447*math.sin(a),.149,.261,.068,.126,a-math.pi*.482,a+math.pi*.482,7)
    # Doble orla cerámica y pilastras de esquina de la torre.
    for i in range(32):
        a=(i+.5)*math.tau/32
        disco(m,TA,1.746*math.cos(a),19.59+1.746*math.sin(a),.173,.042,8)
    for s in (-1,1):
        for j in range(14):
            caj(m,P,s*2.186,17.093+j*.327,.091,.143,.301,.127)
            if j%2:caj(m,D,s*2.099,17.093+j*.327,.102,.11,.182,.176)
    for j in range(2):
        for i in range(13):
            losange(m,D,(i-6)*.32,22.129+.296*j,.042,.319,.353,.054)
    cornisa(m,0.,22.899,.051,ancho,.867)
    return m.objeto('Torre de la estación. Tres pisos de arquería y esfera',luz=2.8)

def torre():
    puntos=[(XT+u,0,TORRE+v,ang) for u,v,ang in [
        (-2.55,0,-90),(0,-2.55,180),(2.55,0,90),(0,2.55,0)]]
    repetir(cuerpo_torre(),puntos)
    for x,y,z,a in puntos:
        with marco(x,z,a):
            J.reloj('P0',0,19.59,.189,1.315,aro=BR,numerado=True)
    with marco(XT,TORRE):
        faldones(0,0,5.842,6.,23.71,.982)
        m=Malla(L)
        for s in (-1,1):
            for t in (-1,1):caj(m,L,s*.613,25.442,t*.613,.32,2.33,.32)
        caj(m,D,0,26.555,0,1.74,.342,1.74)
        caj(m,A,0,26.799,0,1.971,.184,1.971)
        caj(m,K,0.,27.768,0.,.056,2.162,.056)
        caj(m,K,.026,28.237,0.,.797,.054,.054)
        O.bola(m,0.,28.931,.0,.141,n=14)
        m.objeto('Linterna del campanil y veleta',luz=1.1)
        m=Malla(L)
        anillo(m,L,0,25.861,.756,.488,.19,.16,0,math.pi,14)
        repetir(m.objeto('Arcos de la linterna',luz=.4),[(0.,0.,0.,a) for a in range(0,360,90)])


def celosia_radial(m,x,y,z,r,semilla=0):
    """Medio punto de lóbulos, parteluces y radios emplomados en color."""
    for q in range(12):
        a,b=q*math.pi/12,(q+1)*math.pi/12
        def p(u,v):return x+math.cos(u)*v*r,y+math.sin(u)*v*r
        for j in range(3):
            ra,rb=(.131,.379,.728)[j],(.379,.728,.976)[j]
            placa(m,VID[(q+j*2+semilla)%5],[p(a,ra),p(a,rb),p(b,rb),p(b,ra)],z)
        mid=(a+b)*.5
        u,v=p(mid,.592)
        disco(m,VID[(q+2)%5],u,v,z+.013,.045*r,8)
        m.mat=K
        barra(m,(*p(a,.108),z+.016),(*p(a,.995),z+.016),'tubo38:5')
        cx,cy=p(mid,.85)
        anillo(m,N,cx,cy,z+.024,.106*r,.032,.037,mid-1.6,mid+1.6,6)
    for rr in (.149,.376,.737,.979):
        anillo(m,BR if rr==.376 else N,x,y,z+.024,r*rr,.035,.038,0,math.pi,28)
    disco(m,BR,x,y,z+.028,r*.119,12)
    caj(m,N,x,y,z+.03,r*2,.087,.078)

def vidriera():
    m=Malla(CR)
    r=1.414
    caj(m,CR,0.,6.278,-.029,r*2,2.994,.022)
    # Cinco palos, cada paño con una cinta de vidrio y cenefa de rombos.
    for i in range(-2,3):
        x=i*r*.4
        for j in range(8):
            y=4.994+j*.369
            caj(m,VID[4],x,y,.0,.501,.365,.011)
            losange(m,VID[(i+j)%4],x,y,.012,.418,.338)
            losange(m,VID[4],x,y,.013,.323,.224)
            disco(m,VID[(i+2)%4],x,y,.014,.063,8)
            caj(m,K,x,y+.183,.021,.545,.012,.032)
        caj(m,N,x-r*.20,6.214,.019,.071,3.073,.092)
        caj(m,BR,x-r*.20,6.217,.073,.02,3.068,.022)
    caj(m,N,r,6.214,.019,.071,3.073,.092)
    celosia_radial(m,0.,7.753,.016,r)
    # Las vistas desde la plaza también necesitan plomos.
    m2=Malla()
    for inds,uv,mt,sm in m.F:
        if mt not in VID:continue
        vs=[m.V[k] for k in inds[::-1]]
        m2.cara([(a,b,min(-.055,c-.087)) for a,b,c in vs],mat=mt)
    m.suma(m2)
    return m.objeto('Vidriera policroma de cinco paños y abanico emplomado',luz=0)

def paso_principal():
    w=4.30
    m=Malla(L)
    # Cara exterior en +Z, patio. Las jambas dejan el paso libre.
    for s in (-1,1):
        caj(m,P,s*1.728,2.362,-.13,.844,4.724,.711)
        caj(m,'granito-liso',s*1.723,.429,-.071,.87,.858,.868)
        caj(m,A,s*1.781,6.209,-.151,.734,3.09,.674)
        caj(m,L,s*1.806,6.219,.164,.643,3.093,.261)
        caj(m,D,s*1.625,6.235,.322,.082,3.123,.091)
        caj(m,P,s*1.61,7.618,.276,.445,.152,.321)
        caj(m,N,s*1.238,1.934,-.123,.152,3.852,.191)
        for t in (1,2,3):
            caj(m,TA,s*1.172,t*.82,-.13,.058,.332,.147)
        # Reja fija de lacería junto al paso.
        for j in range(8):
            losange(m,VE,s*1.788,1.195+j*.391,.253,.309,.311,.036)
            losange(m,P,s*1.788,1.195+j*.391,.255,.191,.192)
    caj(m,N,0.,3.273,-.13,2.426,.154,.193)
    caj(m,L,0.,4.323,-.151,2.731,.795,.67)
    caj(m,N,0.,4.538,-.16,2.764,.201,.69)
    for i in range(-3,4):
        caj(m,VID[(i+2)%5],i*.349,3.634,-.167,.318,.556,.056)
        caj(m,K,i*.349-.163,3.654,-.129,.042,.604,.097)
        caj(m,TA,i*.349,4.323,.193,.272,.354,.125)
    arco_calado(m,0.,7.753,.199,1.41,w,.692,L)
    arquivolta(m,0.,7.753,.353,1.462,.298,.24,15,.041)
    for s in (-1,1):
        caj(m,P,s*1.398,2.027,.276,.191,4.054,.211)
        caj(m,P,s*1.378,3.784,.31,.397,.253,.416)
    anillo(m,A,0.,3.151,.231,1.278,.172,.158,0,math.pi,21)
    # Enjutas de los arcos de las puertas monumentales.
    for s in (-1,1):corona(m,s*1.539,4.355,.285,.265)
    caj(m,L,0.,9.944,-.137,w,1.081,.679)
    for i in range(-5,6):
        x=i*.362
        losange(m,'to-mampuesto',x,9.674,.21,.362,.371,.038)
        losange(m,P,x,9.674,.215,.247,.245)
    cornisa(m,0.,10.095,.197,w,.703)
    for i in range(13):merlon(m,(i-6)*w/13,10.766,.317,.451)
    return m.objeto('Pórtico de cinco vanos y puerta de travesaño',luz=4.18)

def paso_interior():
    m=Malla('yeso')
    for s in (-1,1):
        caj(m,'yeso',s*1.809,6.208,.012,.679,3.091,.055)
        caj(m,CE,s*1.777,2.718,.042,.412,3.684,.064)
        for j in range(15):
            yy=1.127+j*.219
            losange(m,AZ,s*1.777,yy,.078,.205,.211)
            losange(m,CE,s*1.777,yy,.080,.13,.14)
        caj(m,A,s*1.717,7.473,.042,.497,.428,.225)
    arquivolta(m,0.,7.753,.149,1.469,.242,.127,15,.088)
    for s in (-1,1):
        anillo(m,P,s*1.961,9.233,.105,.15,.058,.112,n=12)
        caj(m,A,s*1.745,5.954,.071,.216,2.832,.159)
    caj(m,'yeso',0.,9.978,.011,4.3,1.095,.043)
    return m.objeto('Roscas de ladrillo e impostas del zaguán',luz=2.89)

def fachada():
    with marco(FRENTE,C,-90):
        modulos=[(i*4.3,0.,0.) for i in range(-2,3)]
        repetir(paso_principal(),modulos)
        repetir(vidriera(),[(x,0.,-.18,180) for x,_,_ in modulos])
        repetir(paso_interior(),[(x,0.,-.51,180) for x,_,_ in modulos])
        # Faroles de fundición con cartela calada.
        m=Malla(K)
        m.caja(-.075,.075,0,.741,0,.159)
        m.caja(-.046,.046,.654,.732,.062,.987)
        barra(m,(0,.022,.121),(0,.66,.778),'tubo32:6')
        m.mat=BR
        m.torno([(0.,-.332),(.125,-.312),(.171,-.193),(.228,.251),
                 (.248,.286),(.228,.337),(.055,.514),(.04,.658)],0,.881,8)
        m.mat='to-opalo'
        m.torno([(.141,-.264),(.187,.172),(.239,.24)],0,.881,8)
        repetir(m.objeto('Farol de la plaza',luz=.64),[(x,3.752,.379) for x in (-8.6,0.,8.6)])
        for x in (-8.6,0.,8.6):luz_foco(x,3.629,1.274,1331,angulo=96)
    for s in (-1,1):
        sillar(-20.279,5.47,C+s*11.01,.935,10.94,.58,material=L)
        sillar(-12.103,7.881,C+s*11.106,16.42,5.109,.402,material=L)
        sillar(-12.103,10.372,C+s*11.106,16.76,.398,.659,material=P)
    # Dos salidas hacia la galería. El paño central es el despacho en planta.
    with marco(VIAS,C,90):
        m=Malla(L)
        caj(m,L,0.,2.52,-.13,12.381,5.04,.521)
        for s in (-1,1):
            caj(m,L,s*10.812,2.51,-.107,.953,5.02,.52)
            caj(m,P,s*6.265,2.153,.014,.347,4.3,.604)
            caj(m,P,s*10.292,2.153,.014,.348,4.3,.604)
            caj(m,D,s*8.331,3.973,.013,4.123,.227,.612)
            caj(m,L,s*8.3,4.558,-.107,4.331,.942,.44)
        caj(m,L,0.,7.655,-.113,22.621,5.628,.529)
        cornisa(m,0.,10.136,.16,22.516,.651)
        m.objeto('Frente posterior del despacho y salidas a andenes',luz=2.72)
        for j in range(-2,3):
            with marco(j*4.3,.213):
                m=Malla(L)
                ajimez(m,0,5.401,0,2.586,3.616,4,True)
                m.objeto('Arcos ciegos sobre el despacho',luz=1.9)
        for s in (-1,1):J.puerta('P0',s*8.331,0,-.013,3.736,3.106)
    faldones(-12.134,C,17.119,23.275,10.711,2.379)


def celda_despacho():
    """Una de las cinco ventanillas de madera calada. Dos niveles de lacería."""
    m=Malla(N)
    caj(m,N,0.,2.207,-.071,2.447,4.414,.142)
    caj(m,CE,0.,.533,.006,2.443,1.066,.061)
    for k in range(12):
        x=(k-5.5)*.198
        for j in range(5):
            y=(j+.5)*.19
            losange(m,AZ,x,y,.044,.197,.191)
            losange(m,CE,x,y,.045,.147,.122)
            losange(m,VE,x,y,.046,.09,.097)
            disco(m,D,x+.099,y+.082,.048,.042,6)
    for y,h,prof,mat in [(1.018,.092,.218,N),(1.069,.026,.267,BR),
                       (2.103,.196,.183,TA),(2.238,.066,.234,N),(3.611,.123,.177,TA),
                       (4.013,.152,.176,N),(4.183,.196,.266,TA),(4.333,.074,.331,N)]:
        caj(m,mat,0.,y,.081,2.457,h,prof)
    # Trenzados de nogal y fondo de vidrio verdoso en los postigos.
    for j in range(3):
        for i in range(3):
            x=(i-1)*.719
            y=2.484+j*.484
            caj(m,N,x,y,.098,.716,.036,.101)
            if (i+j)%2:
                caj(m,VE,x,y+.188,.001,.551,.401,.016)
                for k in range(6):
                    u=x+(k-2.5)*.084
                    caj(m,TA,u,y+.204,.049,.025,.366,.022)
                    for n in range(2):
                        v=y+.127+n*.139
                        caj(m,N,u,v,.061,.057,.089,.056)
            else:
                for h in range(5):
                    for k in range(6):
                        u=x+.083*(k-2.5+(h%2)*.49)
                        v=y+.039+h*.081
                        losange(m,TA,u,v,.141,.129,.124,.027)
                        losange(m,K,u,v,.142,.077,.071)
    # Panel de casetones y taquilla.
    for s in (-1,1):
        for j in range(3):
            y=1.258+j*.301
            for k in range(2):
                x=s*(.619+k*.364)
                caj(m,M,x,y,.016,.329,.261,.067)
                caj(m,TA,x,y,.041,.271,.194,.019)
                caj(m,M,x,y,.061,.215,.142,.022)
        for i in range(2):
            x=s*(.393+.711*i)
            caj(m,K,x,2.312,.071,.109,3.892,.142)
            caj(m,BR,x,2.369,.144,.016,3.655,.028)
        for j in range(4):
            losange(m,TA,s*.323,1.262+j*.206,.125,.211,.211)
            losange(m,BR,s*.323,1.262+j*.206,.128,.145,.145)
    taladro(m,K,0.,1.073,.115,.47,.588)
    caj(m,VE,.0,1.18,.181,.423,.204,.044)
    for j in range(5):
        y=1.344+j*.099
        caj(m,VID[(j+1)%5],0.,y,.185,.413,.085,.023)
    anillo(m,BR,0.,1.695,.199,.241,.045,.067,0,math.pi,15)
    for s in (-1,1):caj(m,BR,s*.228,1.395,.212,.031,.603,.037)
    # Balaustres torneados del postigo.
    m2=Malla(TA)
    for i in range(10):
        u=(i-4.5)*.195
        for j in range(2):
            y=2.315+j*.63
            m2.torno([(.016,y),(.042,y+.057),(.022,y+.145),(.054,y+.25),
                       (.035,y+.374),(.026,y+.493),(.059,y+.532),(.017,y+.632)],u,.066,6)
        merlon(m2,u,4.367,.045,.296)
        caj(m2,M,u,3.798,.046,.109,.191,.102)
    for j in range(3):caj(m2,TA,0.,2.307+.633*j,.045,2.191,.094,.148)
    return m.objeto('Mostrador de billetes. Cuarterones y esmalte',luz=2.31)+m2.objeto('Husillos de la celosía y crestería',luz=0)

def baranda_despacho():
    m=Malla(K)
    for i in range(12):
        u=(i-5.5)*.198
        caj(m,K,u,.542,0.,.023,1.084,.022)
        for t in (0.,.35):
            losange(m,K,u,.372+t,.012,.213,.361,.026)
            losange(m,BR,u,.372+t,.013,.081,.185)
    for y in (.111,.907,1.081):
        caj(m,K,0.,y,0.,2.418,.049,.051)
    caj(m,BR,0.,1.115,0.,2.443,.038,.06)
    caj(m,K,-1.216,.571,0.,.067,1.142,.067)
    m.mat=K
    O.bola(m,-1.216,1.179,0.,.092)
    return m.objeto('Antepecho de hierro y pasamanos de latón',luz=0)

def despacho():
    # Frente del mueble centrado sobre el polígono del archivo.
    with marco(VENTAS,-156.75,-90):
        with capa(parte='base'):
            repetir(celda_despacho(),[(j*2.452,0.,0.) for j in range(-2,3)])
            repetir(baranda_despacho(),[(j*2.452,0.,.591) for j in range(-2,3)])
            for s in (-1,1):
                sillar(s*6.14,2.027,-2.588,.16,4.054,5.104,material=TA)
            J.reloj('P0',0.,3.569,.269,.464,aro=K,romano=True)
        with capa(parte='cover'):
            repetir(vidriera(),[(j*4.3,0.,.073) for j in range(-2,3)])
            m=Malla('yeso')
            caj(m,'yeso',0.,4.57,-.139,12.417,.384,.428)
            for i in range(-2,3):
                x=4.3*i
                for s in (-1,1):
                    caj(m,'yeso',x+1.784*s,6.169,-.076,.745,3.159,.401)
                arco_calado(m,x,7.753,.106,1.428,4.31,.313,A)
                arquivolta(m,x,7.753,.282,1.454,.263,.173,15,.07)
                caj(m,P,x,9.743,-.081,4.32,.69,.377)
            caj(m,P,0.,10.027,-.084,21.717,.682,.452)
            m.objeto('Arquería interior sobre el mueble',luz=3.63)
            for s in (-1,1):
                sillar(s*8.224,4.363,-.034,4.074,.796,.42,material='yeso')
                cajilla=Malla(N)
                for i in range(-6,7):caj(cajilla,TA,s*8.235+i*.288,3.688,.048,.143,.561,.198)
                cajilla.objeto('Montantes de la salida',luz=1.47)

def zocalo():
    m=Malla(CE)
    caj(m,CE,0.,.834,0.,2.015,1.668,.08)
    for y in (.088,.308,1.384,1.603):
        caj(m,VE,0.,y,.056,2.008,.056,.06)
        caj(m,BR,0.,y+.04,.066,2.007,.019,.048)
    for i in range(10):
        x=(i-4.5)*.192
        for j in range(5):
            y=.451+.199*j
            losange(m,AZ,x,y,.047,.193,.199)
            losange(m,CE,x,y,.048,.137,.129)
            losange(m,VE,x,y,.049,.083,.086)
            losange(m,D,x+.096,y+.098,.051,.089,.076)
    return m.objeto('Arrimadero de azulejo con rombos de cobalto',luz=.63)

def arco_testero():
    m=Malla('yeso')
    for s in (-1,1):
        caj(m,P,s*2.091,2.32,.014,.353,4.64,.473)
        caj(m,L,s*2.094,4.272,.142,.47,.151,.426)
        caj(m,P,s*2.096,4.151,.147,.46,.112,.448)
        caj(m,P,s*2.094,1.774,.123,.493,.144,.422)
        for i in range(10):
            caj(m,L,s*2.098,1.936+i*.216,.265,.282,.209,.086)
    anillo(m,P,0.,4.454,.174,1.808,.304,.334,-.203,math.pi+.203,37)
    arquivolta(m,0.,4.454,.413,2.007,.324,.208,21,.207)
    anillo(m,D,0.,4.454,.211,1.621,.061,.17,-.193,math.pi+.193,37)
    for i in range(21):
        a=(i+.5)*(math.pi+.412)/21-.206
        p=lambda r,u:(r*math.cos(u),4.454+r*math.sin(u))
        # La moldura dentada enmarca el intradós.
        centro=p(2.027,a)
        disco(m,P,*centro,.453,.164,10)
        anillo(m,L,*centro,.457,.169,.028,.087,a-1.621,a+1.621,8)
    return m.objeto('Arco lobulado en los testeros del vestíbulo',luz=3.25)

def modillon():
    m=Malla(L)
    caj(m,L,0.,.287,-.045,.675,.575,.23)
    for y,h,d in [(0.,.088,.443),(.089,.062,.386),(.529,.176,.283),(.66,.068,.418)]:
        caj(m,A,0.,y,.055,.698,h,d)
    O.estrella(m,0.,.321,.171,.296,.059,8,mat=P) if False else None
    m.mat=P
    O.estrella(m,0.,.323,.072,.288,.089,8)
    for u in (-1,1):
        losange(m,D,.271*u,.318,.08,.107,.232,.021)
    return m.objeto('Estrella de ocho puntas en la cornisa del salón',luz=.75)

def testeros():
    for s in (-1,1):
        z=C+s*11.027
        # Dos grandes arcos en cada testero y el paso bajo el occidental.
        giro=180 if s>0 else 0
        with marco(-14.733,z,giro):
            m=Malla('yeso')
            caj(m,'yeso',4.215*s,2.071,.0,1.834,4.142,.274)
            caj(m,'yeso',-4.91*s,2.071,.0,11.799,4.142,.274)
            caj(m,'yeso',-2.833*s,7.127,.0,15.804,6.082,.291)
            caj(m,'yeso',s*2.137,3.682,.0,2.356,.982,.279)
            caj(m,L,s*2.137,3.49,.14,2.912,.173,.218)
            caj(m,P,s*2.137,3.38,.162,2.979,.092,.218)
            # Marcos de los paneles de la sala de espera.
            for x,w in [(-2.39,2.197),(-.143,.768)]:
                caj(m,N,s*x,2.53,.174,w,1.32,.113)
                caj(m,P,s*x,2.53,.229,w-.084,1.213,.094)
                caj(m,'to-tablero',s*x,2.53,.287,w-.183,1.083,.037)
                caj(m,AZ,s*x,2.968,.305,w-.184,.156,.036)
                for i in range(11):
                    caj(m,N,s*x,2.828-i*.077,.314,w*(.561 if i%4==2 else .651),.021,.028)
            m.objeto('Cierre y paso a las salas laterales',parte='base',luz=3.72)
            repetir(arco_testero(),[(i*s,0.,.166) for i in (2.137,-2.433)])
            repetir(zocalo(),[(x*s,0.,.163) for x in (-4.051,-2.036,-.021,4.318)])
            repetir(modillon(),[(i*.674,8.483,.228) for i in range(-7,8)])
            J.placa('Sala de espera' if s<0 else 'Acceso a la galería',s*2.137,3.041,.237,
                    2.532,.324,fondo='senaletica',letra='tipografia')

def cofre():
    m=Malla(N)
    caj(m,N,0.,0.,0.,1.41,.138,1.236)
    for s in (-1,1):
        caj(m,M,s*.674,-.075,0.,.056,.167,1.226)
        caj(m,M,.0,-.074,s*.58,1.308,.159,.059)
        caj(m,TA,s*.623,-.143,.0,.064,.136,1.104)
        caj(m,TA,.0,-.143,s*.535,1.206,.133,.067)
        caj(m,BR,s*.566,-.176,0.,.023,.031,1.04)
        caj(m,BR,.0,-.177,s*.488,1.13,.027,.02)
    # Estrella de lacería en el intradós del artesonado.
    for j in range(8):
        a=j*math.tau/8
        c,s=math.cos(a),math.sin(a)
        def p(u,v,h):return (u*c-v*s,h,u*s+v*c)
        m.mat=M
        m.cara([p(.069,0,-.091),p(.208,-.111,-.133),p(.45,0,-.111),p(.208,.111,-.133)])
        m.mat=BR
        m.cara([p(.118,0,-.107),p(.21,-.062,-.142),p(.391,0,-.125),p(.21,.062,-.142)])
    m.mat=BR
    O.bola(m,0.,-.115,0.,.104,8,alto=.051)
    return m.objeto('Artesón de madera, cinta dorada y estrella',luz=0)

def lampara():
    m=Malla(K)
    m.torno([(.017,3.737),(.023,1.812),(.048,1.733),(.039,1.48),
             (.131,1.403),(.048,1.335),(.136,1.041),(.08,.817),(.224,.662),
             (.231,.439),(.109,.324),(.04,.224),(.022,.02)],n=16)
    for y,r,t in [(.539,.662,.027),(.758,.752,.042),(.831,.769,.023),(1.381,.211,.037)]:
        m.torno([(r-t,y-t),(r+t,y-t),(r+t,y+t),(r-t,y+t),(r-t,y-t)],n=32)
    for i in range(8):
        a=i*math.tau/8
        def p(r,y,u=0.):return (r*math.cos(a)-u*math.sin(a),y,r*math.sin(a)+u*math.cos(a))
        m.mat=K
        for q,j in [((.21,1.38),(.73,.82)),((.73,.82),(.659,.527)),((.659,.527),(.119,.296)),
                    ((.11,.567),(.849,.548)),((.849,.548),(.908,.783))]:
            barra(m,p(*q),p(*j),'tubo22:6')
        m.mat=BR
        O.bola(m,*p(.691,.574),.058,7)
        m.mat='to-opalo'
        O.bola(m,*p(.908,.902),.123,9,alto=.168)
        m.mat=K
        m.torno([(.047,.69),(.134,.773),(.06,.791)],p(.908,0.)[0],p(.908,0.)[2],8)
    return m.objeto('Araña ochavada de hierro y tulipas de opalina',luz=0)

def alfarje():
    # El techo tiene cota independiente de las alas y un faldón inclinado
    # perimetral. La retícula se ajusta a las tres lámparas y a las vigas.
    x=-14.79
    m=Malla(TA)
    caj(m,N,x,10.223,C,10.276,.339,22.17)
    for j in range(4):
        z=C+7.343*(j-1.5)
        caj(m,TA,x,9.956,z,10.247,.482,.207)
        caj(m,M,x,9.71,z,10.288,.081,.333)
        caj(m,BR,x,9.68,z,10.268,.038,.244)
    for s in (-1,1):
        caj(m,M,x+4.866*s,9.803,C,.551,.402,21.952)
        caj(m,N,x+4.789*s,9.649,C,.473,.187,21.923)
        for j in range(88):
            z=C+(j-43.5)*.249
            barra(m,(x+4.99*s,9.389,z),(x+4.237*s,9.911,z),'caja96x124')
    m.objeto('Vigas maestras y ménsulas talladas del artesonado',luz=2.67)
    repetir(cofre(),[(x+(i-3)*1.41,10.041,C+(j-8.5)*1.223)
                    for i in range(7) for j in range(18)])
    repetir(lampara(),[(x,6.211,z) for z in (C-6.841,C,C+6.841)])
    for z in (C-6.841,C,C+6.841):
        luz_foco(x,6.974,z,11267,(1.,.817,.629),angulo=136,radio=.45,tipo='punto')
        luz_panel(x,6.74,z,1.515,1.515,9863,(1.,.861,.642),visible=False)

def vestibulo():
    with capa(nivel='P0',parte='base'):
        despacho()
        testeros()
        # Tapiz del suelo en terracota y una cenefa por cada lado.
        F.pavimento(box(-19.869,Z0+.086,-9.561,Z1-.086),.012,'to-barro',
                    'Solado de barro cocido',luz=8)
        m=Malla(CE)
        for x in (-19.51,-10.07):
            caj(m,VE,x,.016,C,.204,.008,21.73)
            for k in range(105):
                z=C+(k-52)*.204
                m.mat=CE
                m.cara([(x-.094,.021,z),(x,.021,z+.095),(x+.094,.021,z),(x,.021,z-.095)])
        for i in range(44):
            for j in range(98):
                x=-19.451+i*.217
                z=C+(j-48.5)*.217
                m.mat=CE
                m.cara([(x-.043,.015,z),(x,.015,z+.043),(x+.043,.015,z),(x,.015,z-.043)])
        m.objeto('Listel de azulejo y olambrillas en el pavimento',luz=0)
        J.espera('P0',-14.64,.01,-173.,filas=2,columnas=1,giro=90,paso=2.)
        for z in (-187.414,-171.521,-136.21,-125.519):
            luz_panel(-11.211,4.007,z,1.4,.344,2291,visible=True)
    with capa(nivel='P0',parte='cover'):
        alfarje()
        for z0,z1 in ((-193.8,Z0),(Z1,-120.19)):
            sillar(-11.07,4.64,(z0+z1)/2,13.708,.243,z1-z0,material='yeso',luz=1.2)


def parasol(luz,paso,alto):
    m=Malla('to-pilar')
    # Soporte tubular con dos jácenas en vuelo; la línea de pilares
    # de la isla está excéntrica respecto del eje del andén.
    m.caja(-.171,.171,0.,.11,-.174,.174,bisel=.009)
    m.caja(-.092,.092,.081,alto-.187,-.157,.157,bisel=.006)
    for s in (-1,1):
        m.caja(-.146,.146,.1,alto-.213,.142*s,.18*s)
        m.caja(-.153,.153,.102,alto-.219,.132*s,.139*s)
        barra(m,(0.,alto-.614,0.),(s*luz*.455,alto-.348,0.),'caja124x113')
        m.caja(-.201,.201,alto-.424,alto-.169,-.224,.224)
        # Rigidizador visible bajo los dos bordes.
        placa(m,'to-pilar',[(0,alto-.243),(luz*.492*s,alto-.243),
                           (luz*.487*s,alto-.33),(0,alto-.679)],.04,.092)
    m.mat='to-tablero'
    m.caja(-luz/2,luz/2,alto-.222,alto,-paso/2,paso/2)
    m.mat='to-junta'
    for i in range(-1,2):
        m.caja(i*luz*.48-.025,i*luz*.48+.025,alto,alto+.073,-paso/2,paso/2)
    cubierta=m.objeto('Marquesina de la línea de alta velocidad',luz=1.77)
    m=Malla('to-junta')
    # Junta oscura entre las lamas y luminaria axial.
    n=round(luz/.127)
    for i in range(n):
        x=(i-(n-1)*.5)*luz/n
        if abs(x)<.126:continue
        m.caja(x-.011,x+.011,alto-.252,alto-.212,-paso/2,paso/2,sin='+y -z +z')
    for s in (-1,1):
        caj(m,'to-ala',luz*.499*s,alto-.121,0.,.066,.332,paso)
        caj(m,'to-junta',0.,alto-.282,paso*.293*s,.315,.13,1.869)
        caj(m,'opalo',0.,alto-.334,paso*.293*s,.261,.067,1.813)
    return cubierta+m.objeto('Bandejas de aluminio y luminarias lineales',luz=0)

def marquesinas():
    with capa(nivel='P0',parte='cover'):
        for x,z0,largo,ancho,n,alto in [(15.945,-199.55,313.,9.041,31,5.102),
                (1.406,-98.66,210.7,3.737,21,5.102)]:
            paso=largo/n
            sitios=[(x,0.,z0+paso*(i+.5)) for i in range(n)]
            repetir(parasol(ancho,paso,alto),sitios)
            for x1,_,z in sitios:
                luz_panel(x1,alto-.49,z,.419,2.127,8452,(.964,.994,1.),visible=False)
        # Marquesina de hierro de la estación histórica apoyada en ménsulas.
        m=Malla('to-pilar')
        for s in (-1,1):
            barra(m,(s*.186,.117,0.),(s*.186,4.617,0.),'tubo110:10')
            barra(m,(s*.183,3.405,0.),(s*2.519,4.391,0.),'tubo72:8')
            barra(m,(s*.183,4.01,0.),(s*1.364,4.427,0.),'tubo46:8')
            for j in range(5):
                x=s*(.355+j*.311)
                O.voluta(m,x,4.022+.101*j,.011,.217-j*.022,
                         angulo=0.,calibre=.025,sentido=s,n=11)
        caj(m,'to-pilar',0,4.475,0,6.45,.113,.171)
        caj(m,'to-ala',0,4.645,0,6.58,.214,5.237)
        for j in range(12):
            caj(m,'to-junta',.535*(j-5.5),4.75,.0,.051,.041,5.239)
        caj(m,'to-pilar',3.27,4.54,.0,.058,.452,5.239)
        for i in range(19):
            u=(i-9)*.273
            caj(m,'to-pilar',3.264,4.303,u,.086,.14,.212)
        repetir(m.objeto('Marquesina de hierro del andén de 1919',luz=1.62),
                [(-.84,0.,C+(i-7.5)*5.237) for i in range(16)])
        for k in range(-3,4):
            luz_panel(-.32,4.407,C+k*10.47,.254,1.743,4215,visible=True)
        for j in (-1,0,1):
            J.placa('Toledo',.834,3.055,C+j*24,2.386,.514,90,techo=4.451)

def via():
    base=unary_union([box(2.84,-88.682,11.739,214.344),
                      box(20.475,-247.27,25.351,204.)])
    F.patio('P0',contorno=base)
    F.andenes('P0',suelo='to-acera',borde='to-borde',ancho=.87,tactil='to-banda',
              linea='to-banda')
    F.via('P0')
    postes=F.catenaria('P0',paso=42.,alto=5.901,origen=-81.,celosia=False,
                       apoyos=lambda z,xs:[19.82,24.673] if z<-88. else
                       [-1.363,10.994,19.776,24.673])
    zona=[box(15.405,-96.8,16.365,114.),box(.999,-97.,1.873,114.)]
    F.mobiliario('P0',postes,evitar=zona,intervalo=84,maximos=4,bancos=3,brazo=3.352)
    with capa(nivel='P0',parte='rails'):
        for t in E.vias.values():
            x,z=t['x'],t['z0']
            if z<-200:continue
            J.placa('Vía  '+str(t['n']),x,1.293,z-.697,1.411,.506,180,pie=True)
        for z in (-65.,-15.,44.,91.):
            for x,sig in ((14.834,'2'),(17.076,'3')):
                J.placa(sig,x,2.985,z,.493,.654,0,fondo='to-junta',doble=True,techo=4.816)
        for z in (-46.3,64.7,163.8):
            for x in (1.383,15.955):
                J.placa('Toledo',x,2.471,z,2.66,.47,90,doble=True,pie=True)

def base():
    with capa(nivel='P0',parte='base'):
        # La cabecera comunica con la vía tercera y con los dos topes
        # escalonados, aun cuando el coche se prolongue más allá del andén.
        cabecera=unary_union([box(-4.24,-199.61,20.534,-94.85),
            box(-4.24,-94.85,-.423,-89.08),box(3.488,-94.86,11.253,-90.128)])
        F.losa(cabecera,0.,.724,inf=None,sup='to-acera',nombre='Galería de acceso a la alta velocidad',luz=3.02)
        F.losa(box(-20.463,-199.51,-4.24,-115.056),0.,.595,sup='to-acera',inf=None,
               nombre='Solera de viajeros',luz=3.535)
        F.losa(box(-22.731,-230.171,14.162,-199.613),-.02,.223,sup='adoquin',
               inf=None,nombre='Patio de la estación histórica',luz=.621)
        F.losa(box(-38.031,-217.222,-20.465,-105.173),-.023,.28,sup='adoquin',
               inf=None,nombre='Plaza de la estación',luz=1.723)
        F.pavimento(box(-24.68,-203.67,-20.37,-114.177),-.003,'to-acera',
                     'Acera de la plaza',luz=1.82)
        F.pavimento(box(-25.68,-115.051,-4.23,-93.432),-.024,'adoquin',
                    'Paso a los anexos',luz=1.2)
        sillar(-9.091,1.657,-103.282,9.047,3.314,9.967,material=A)
        # El pequeño bloque auxiliar de aseos en la ortofoto actual.
        for z in (-105.153,-101.435):
            with marco(-4.535,z,90):
                puerta_aux=Malla(N)
                mampara(puerta_aux,1.303,2.31)
                puerta_aux.objeto('Puerta del pequeño anexo',luz=1.)
        faldones(-9.091,-103.282,9.156,10.189,3.333,1.462)
        # Se separan las vías del patio sin cerrar los dos pasos públicos.
        m=Malla('to-pilar')
        for x in np.linspace(-3.,20.13,71):
            caj(m,K,x,.561,-198.762,.029,1.154,.037)
        for y in (.22,.893,1.161):caj(m,'to-pilar',8.62,y,-198.762,23.401,.048,.045)
        m.objeto('Verja del acceso lateral',luz=.544)
        # Reja histórica a poniente de la torre y pilar con remate de piedra.
        m=Malla(K)
        caj(m,P,-17.817,.252,-206.552,.398,.504,14.18)
        for i in range(78):
            z=-199.61-i*.178
            caj(m,K,-17.817,1.356,z,.031,1.729,.028)
            caj(m,BR,-17.817,2.052,z,.051,.039,.051)
        for y in (.644,1.737,1.946):caj(m,'to-pilar',-17.817,y,-206.552,.072,.043,14.18)
        for i in range(4):
            z=-199.693-i*4.568
            for y,w,h,mat in [(1.15,.481,2.3,L),(2.245,.613,.194,P),(2.438,.397,.242,A)]:
                caj(m,mat,-17.817,y,z,w,h,w)
            O.bola(m,-17.817,2.572,z,.213,n=12)
        m.objeto('Verja occidental de forja y machones de fábrica',luz=.662)
    with capa(nivel='P0',parte='services'):
        for z in (-189.,-182.,-169.,-143.601,-132.,-119.):
            objeto('bolardo','P0',-24.392,-.008,z)
        for z in (-192.426,-180.631,-174.314,-154.732,-137.518,-129.614):
            objeto('banco-vestibulo','P0',-2.823,0.,z,90)
        objeto('papelera','P0',-2.871,0.,-163.25)
        objeto('papelera','P0',-2.871,0.,-143.65)
        for z in (-172.532,-158.246,-143.831):
            objeto('banco-vestibulo','P0',12.649,0.,z,-90)
        J.panel('P0',5.166,2.226,-132.653,4.697,180,reloj=True,suelo=0.)
        J.placa('Embarque  /  Departures',5.981,3.185,-122.91,7.15,.575,
                180,pie=True)
        J.placa('Salidas  /  Departures',2.171,3.25,-153.193,3.53,.471,-90,pie=True)
        for x in (-19.13,-11.646):
            for z in (-170.157,-182.731,-139.311,-128.14):
                luz_panel(x if x>-18. else -16.661,4.45,z,.289,1.191,2331,visible=False)


FOTOS={
    '0i10': 'https://commons.wikimedia.org/wiki/File:Hall_of_the_train_station_of_Toledo_(Spain).jpg',
    '0i11': "https://commons.wikimedia.org/wiki/File:Antigues_taquilles_de_l'estació_de_Toledo.jpg",
    '0i16': 'https://commons.wikimedia.org/wiki/File:Interior_estación_de_Toledo.jpg',
    '0i17': 'https://commons.wikimedia.org/wiki/File:Toledo,_stazione_ferroviaria,_1919,_atrio_01.jpg',
    '0i18': 'https://commons.wikimedia.org/wiki/File:Toledo,_stazione_ferroviaria,_1919,_atrio_02.jpg',
    '0i19': 'https://commons.wikimedia.org/wiki/File:Toledo,_stazione_ferroviaria,_1919,_atrio,_biglietteria_con_intarsi_a_mashrabiya.jpg',
    'i10': 'https://commons.wikimedia.org/wiki/File:Toledo_railwaystation_01.jpg',
    'i17': 'https://commons.wikimedia.org/wiki/File:Toledo_station_June_2016_panorama.jpg',
    'i20': 'https://commons.wikimedia.org/wiki/File:Bufferstop_toledo.JPG',
    'i22': 'https://commons.wikimedia.org/wiki/File:Estación_de_Toledo_-_Artesonado.jpg',
    'i29': 'https://commons.wikimedia.org/wiki/File:Estación_de_tren_de_Toledo_007.JPG',
    'i31': 'https://commons.wikimedia.org/wiki/File:Estación_de_tren_de_Toledo_009.JPG',
    'i43': 'https://commons.wikimedia.org/wiki/File:Toledo_Capital_-_202_(38194417046).jpg',
    'i49': 'https://commons.wikimedia.org/wiki/File:Toledo_railway_station_exterior.jpg',
    'i57': 'https://commons.wikimedia.org/wiki/File:Toledo,_stazione_ferroviaria,_1919,_porta.jpg',
    'i64': 'https://commons.wikimedia.org/wiki/File:Train_station_of_Toledo,_Spain_02.jpg',
    'i7': 'https://commons.wikimedia.org/wiki/File:Andenes_estación_toledo.jpg',
}

def citas():
    vistas=[
        ('portada','La fachada desde la plaza',(-53.11,1.66,-223.71),(-18.45,10.866,-179.752),51.8,'i49'),
        ('torre','Torre de los cuatro relojes',(-33.71,1.66,-207.61),(-15.775,14.46,-196.177),65.,'i43'),
        ('reloj','La esfera y la linterna',(-26.775,15.711,-208.48),(-16.41,20.22,-196.154),45.,'i31'),
        ('ala','Pabellón oriental y ala de oficinas',(-45.72,1.653,-129.3),(-17.958,5.724,-129.3),32.54,'i29'),
        ('doble','Puerta del pabellón',(-23.19,1.571,-122.768),(-17.94,2.38,-122.768),52.,'i57'),
        ('lateral','La marquesina histórica desde el patio',(11.439,1.694,-218.478),(-9.498,9.455,-192.554),48.86,'i17'),
        ('marquesina','Llegada a la estación de Toledo',(13.826,1.664,-68.49),(-4.224,4.114,-120.88),42.1,'i64'),
        ('andenes','Andén central entre las vías 2 y 3',(13.41,1.622,-87.29),(15.953,1.584,-64.975),49.,'i7'),
        ('topes','Toperas de alta velocidad',(12.503,1.629,-89.626),(9.596,.448,-87.466),48.2,'i20'),
        ('control','Acceso al embarque',(7.633,1.702,-131.28),(5.987,1.492,-120.88),55.5,'i10'),
        ('vestibulo','Vestíbulo de viajeros',(-17.467,1.572,-151.437),(-11.353,4.453,-164.123),66.52,'0i10'),
        ('vidrieras','Los cinco ventanales de la fachada',(-11.104,1.783,-147.543),(-19.847,4.707,-156.223),61.19,'0i18'),
        ('taquillas','Despacho histórico de billetes',(-13.801,1.624,-156.849),(-9.638,2.041,-156.75),57.8,'0i19'),
        ('laceria','Esmalte, madera y celosías',(-12.085,1.31,-156.691),(-9.608,1.53,-156.71),28.55,'0i11'),
        ('artesonado','El alfarje de madera',(-14.63,1.421,-156.732),(-14.72,9.214,-156.857),77.5,'i22'),
        ('lamparas','Arcos polilobulados y lámparas',(-15.952,3.98,-165.69),(-14.917,7.817,-154.732),54.7,'0i16'),
        ('salida','Acceso al andén',(-17.912,1.588,-167.277),(-11.642,4.062,-153.241),59.79,'0i17'),
    ]
    for j,(k,n,o,d,f,i) in enumerate(vistas):
        J.referencia(k,n,o,d,f,FOTOS[i],i,luces=j>=10)
    J.cotas([
        ('Longitud del frente con la torre',84.,ESTE-OESTE),
        ('Fondo del vestíbulo central',16.70,VIAS-FRENTE+.4),
        ('Longitud interior del vestíbulo',22.,2*11.027),
        ('Paso entre las cinco puertas',4.30,4.3),
        ('Luz de las cinco puertas',2.40,2.324),
        ('Vuelo del despacho histórico',5.30,VIAS-VENTAS-.294),
        ('Longitud del frente de taquillas',12.40,5*2.452),
        ('Galería entre oficinas',1.70,2.196-.163),
        ('Pasos a la galería del andén',3.9,3.736),
        ('Salón de espera, profundidad',13.2,13.708)],
        MZA,'Fondo, huecos y salas a escala gráfica del proyecto MZA 0431-IF, registrado sobre el edificio actual.')
    J.cotas([
        ('Ancho de la torre',5.1,5.1),
        ('Cota del centro de la esfera',19.7,19.59),
        ('Diámetro de la esfera',2.62,2.63),
        ('Cornisa de la torre',23.9,23.76),
        ('Altura del remate de la torre',29.1,29.07),
        ('Alero en las alas',8.63,8.73)],
        DET,'Estimación de escala del alzado histórico 0430-IF y fotos de fachada. No hay altura topográfica publicada.')
    for t in E.vias.values():
        way='https://www.openstreetmap.org/way/'+str(t['osmWay'])
        medida('Longitud del eje de la vía '+t['n'],round(t['z1']-t['z0'],2),t['z1']-t['z0'],way,
               'Proyección longitudinal. Se conserva la posición de cada topera.')
    for a in E.andenes:
        way='https://www.openstreetmap.org/way/'+str(a['osmWay'])
        J.cotas([('Longitud de andén '+', '.join(a['tracks']),a['d'],a['d']),
                 ('Ancho de andén '+', '.join(a['tracks']),a['w'],a['w'])],
                way,'Dimensiones del polígono en el encaje sobre PNOA, regularizado al eje de vía.')
    E.notas.extend([
        'El Archivo Histórico Ferroviario conserva la planta y alzados de proyecto. Se leen sobre el contorno cartografiado de la estación actual. Las alturas están inferidas por proporción.',
        'Se han recreado las cinco puertas, la posición de la torre y las salidas a cada lado del mueble de taquillas. Las celosías y vidrieras son motivos geométricos interpretados a partir de las fotos.',
        'El embarque, filtros, señalización, posición de bancos y detalles de las marquesinas son elementos de juego. Se omiten las dependencias privadas.'
    ])

def modela():
    global E
    E=estacion('92102')
    E.singular=True
    F.materiales()
    J.materiales()
    materiales()
    if toca('via'):via()
    if toca('base'):base()
    if toca('marquesinas'):marquesinas()
    with capa(nivel='P0',parte='cover'):
        if toca('alas'):alas()
        if toca('torre'):torre()
        if toca('fachada'):fachada()
    if toca('vestibulo'):vestibulo()
    O.agrupar_pequenos(643,19)
    citas()


if __name__ in ('estacion','__main__'):
    modela()
