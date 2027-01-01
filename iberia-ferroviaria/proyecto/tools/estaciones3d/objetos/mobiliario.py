"""Mobiliario en sección y por piezas. Medidas representativas, en metros."""
from math import pi
import numpy as np
from generar import modelo
from _mob_nucleo import filete, suave, rrect


def pantalla(o, uso, x, y, z, w, h):
    """El visor dibuja los datos de esa vía sobre el vidrio; el modelo no los inventa."""
    if o.d == 2:
        return
    o.pantallas[uso] = dict(uso=uso, ancho=w, alto=h)
    o.cuadro((x-w/2, y-h/2, z), (w, 0, 0), (0, h, 0),
             mat='pantalla', pantalla=uso, sin_ao=True)


def pie(o, x, z, y=.025):
    with o.en(x=x, z=z):
        o.torno([(0,0),(.046,0),(.047,.011),(.044,.018),(.033,.019),(.033,y),(0,y)],
                12, 'goma')


def asiento(o, sala):
    """Chapa de acero plegada con perforación al tresbolillo, cordón y labios doblados."""
    D = o.d
    yz = suave([(.386,.27), (.435,.25), (.447,.21), (.440,.075), (.436,-.096),
                (.444,-.145), (.492,-.178), (.56,-.188), (.75,-.219),
                (.852,-.254), (.88,-.28), (.868,-.309)], 7)
    def chapa(u, v):
        i = v * (len(yz)-1)
        y = np.interp(i, np.arange(len(yz)), yz[:,0])
        z = np.interp(i, np.arange(len(yz)), yz[:,1])
        x = -.245 * (1-u)
        hunde = (1-u)**2 * .013
        return np.stack((x, y + hunde * (1-v), z + hunde * v), axis=-1)
    cel = ('perforado' if not D else 'perforado-lejos') + ('-negro' if sala else '')
    for s in (-1, 1):
        with o.en(s=[s,1,1]):
            o.manto(chapa, 4, 21, cel, grosor=.0025 if D==0 else 0,
                    canto='aluminio', sub=(0,1,1,0), doble=D>0)
            if D == 0:
                v = np.linspace(0, 1, 20)
                o.tubo(chapa(np.zeros_like(v),v), .0058, 6, 'aluminio')
                o.perfil([(-.184,.352,-.01),(-.184,.411,-.125),(-.184,.441,-.158)],
                         .028, .036, 'fundido', canto=0)
        if D == 0:
            o.tornillo((s*.211, .450, .021), (0,1,0), .0065)
    if sala and D<2:
        with o.en(y=.446,z=.046,gx=-2):
            o.prisma(rrect(-.215,.215,-.183,.173,.044, o.n(4,2)),0,.038,
                     b=.012, seg=2, celda='nailon-azul')
        with o.en(y=.683,z=-.181,gx=-10):
            o.prisma(rrect(-.21,.21,-.162,.166,.036, o.n(4,2)),-.009,.030,
                     plano='xy', b=.012, seg=2, celda='nailon-azul')


@modelo('banco-anden', 'banco-vestibulo', lod=(9, 29))
def banco(o):
    sala = o.id == 'banco-vestibulo'
    D = o.d
    for i in range(4):
        with o.en(x=(i-1.5)*.527):
            asiento(o, sala)
    o.caja((-1.039,1.039),(.306,.379),(-.055,.046),'fundido',.006)
    for s in (-1,1):
        x = s * .781
        if D == 2:
            o.caja((x-.032,x+.032),(.014,.33),(-.055,.044),'fundido')
            o.caja((x-.049,x+.049),(.014,.050),(-.223,.232),'fundido')
            continue
        with o.en(x=x):
            o.prisma([(-.078,.33),(.068,.33),(.048,.277),(.019,.180),
                      (.030,.083),(.198,.057),(.223,.024),(-.223,.024),
                      (-.192,.057),(-.030,.083),(-.023,.18),(-.057,.278)],
                     -.038,.038,'zy',.006,celda='fundido')
            pie(o,0,-.196,.03)
            pie(o,0,.196,.03)
        for z in (-.208,.208):
            o.tornillo((x,.054,z),(0,1,0),.008)
        for q in (0,1):
            if s==1 and q==0:
                continue
            with o.en(x=s*1.04*q):
                p = filete([(0,.36,0),(0,.43,-.14),(0,.65,-.12),(0,.665,.198),
                            (0,.437,.159),(0,.36,0)],.05,o.n(4,2))
                o.tubo(p,.0165,10,'aluminio')
                if sala:
                    o.perfil([(0,.656,-.078),(0,.672,.127)],.046,.029,'nogal',canto=.009)


@modelo('papelera', lod=(11, 33))
def papelera(o):
    """Recipiente abierto con aro y reborde interior, tapa, saco y anclaje."""
    D = o.d
    o.torno([(0,0),(.181,0),(.187,.024),(.187,.076),(.204,.097),(.204,.827),
             (.23,.843),(.232,.922),(.204,.938),(.162,.938),(.157,.914),(.182,.839),
             (.181,.79),(0,.76)],32 if D==0 else 21,'inox')
    if D==2:
        return
    o.torno([(.186,.812),(.21,.829),(.217,.841),(.218,.857),(.205,.868)],
            32,'goma')
    o.torno([(.164,.920),(.151,.920),(.145,.903),(.142,.805),(.14,.790),(0,.780)],
            28,'negro')
    o.torno([(.204,.755),(.207,.755),(.207,.795),(.204,.795)],30,'azul')
    for Y in [.127,.739]:
        if not D:
            o.torno([(.204,Y),(.207,Y+.004),(.207,Y+.017),(.204,Y+.019)],30,'cromo')
    def marca(u,v):
        a=(u-.5)*.86
        return np.stack((np.sin(a)*.205, .473+v*.214,np.cos(a)*.205),axis=-1)
    o.manto(marca,8,2,'recicla-0')
    if D==0:
        # Rayas y bandas de ventilación por chapa repelada
        for i in range(18):
            with o.en(gy=i*20):
                for y in (.166,.211,.256):
                    o.etq('grafito',0,y,.204,.031,.011)
        for x in (-.115,.115):
            o.tornillo((x,.720,.168),(x,0,.168),.006)


@modelo('bolardo', lod=(9, 34))
def bolardo(o):
    p=[(0,0),(.087,0),(.091,.011),(.089,.027),(.077,.035),(.072,.062),(.072,.858),
       (.07,.879),(.06,.89),(.03,.895),(0,.895)]
    if o.d>0:
        p=[(.074,0),(.074,.86),(.068,.888),(0,.888)]
    o.torno(p,24,'inox')
    if o.d<2:
        o.torno([(.072,.676),(.074,.68),(.074,.795),(.072,.798)],24,'blanco')
        o.torno([(.072,.717),(.075,.719),(.075,.75),(.072,.752)],24,'grafito')


@modelo('poste-cinta', lod=(9, 36), anima=dict(tipo='cinta', tramo=1.9))
def poste(o):
    o.torno([(.175,0),(.179,.018),(.156,.032),(.034,.048),
             (.032,.068),(.032,.833),(.049,.843),(.049,.969),(.043,.977),(0,.98)],
            26,'inox')
    if o.d<2:
        o.torno([(.049,.853),(.05,.853),(.05,.955),(.049,.955)],18,'grafito')
        for s in (0,90,180,270):
            with o.en(gy=s):
                o.caja((-.013,.013),(.85,.96),(.042,.057),'plastico',.002)
        o.torno([(.050,.936),(.051,.936),(.051,.950),(.050,.950)],20,'azul')
    # La cinta sale hacia +Z. «tramo» se ajusta al siguiente poste.
    o.caja((-.002,.002),(.873,.923),(.049,1.861),'nailon-azul',b=0,pieza='cinta')


def cuelgue(o, x, y, radio=.028):
    o.caja((x-.077,x+.077),(-.018,0),(-.077,.077),'fundido')
    o.tubo([(x,-.018,0),(x,y,0)],radio,12,'aluminio')
    if o.d<2:
        o.caja((x-.04,x+.04),(y,y+.08),(-.04,.04),'fundido')
        for s in (-1,1):
            o.tornillo((x+s*.052,-.018,.052),(0,-1,0),.007)


def tele(o, w, h, uso, fondo=.030, cristal=.0, dorso=True):
    """Televisor de hoy: panel de tres centímetros con marco de un dedo y vidrio a ras. Cara en +Z, dorso en 0."""
    m=.011
    o.caja((-w/2-m,w/2+m),(-h/2-m-.006,h/2+m),(fondo-.012,fondo),'negro',.0035 if o.d<2 else 0)
    if o.d<2:
        o.caja((-w*.5+.03,w*.5-.03),(-h*.5+.03,h*.5-.03),(.004,fondo-.011),'grafito',.006)
        if dorso:
            o.caja((-w*.20,w*.20),(-h*.30,h*.18),(-.012,.006),'grafito',.006)
    if not o.d:
        o.etq('gris-claro',0,-h/2-m+.001,fondo,.045,.005)                        # marca del fabricante, sin nombre
        o.caja((w/2-.05,w/2-.044),(-h/2-m-.004,-h/2-m),(fondo,fondo+.0006),'verde',mat='lampara',tinte=[.05,.6,.2])
        for x in (-1,1):
            for i in range(9):                                                   # rejillas del dorso
                o.caja((x*w*.33-.045,x*w*.33+.045),(h*.10+i*.014,h*.10+i*.014+.005),(.0025,.0045),'negro')
    if o.d==2:
        o.etq('marino',0,0,fondo+.001,w,h)
        for i in range(2 if w<2 else 5):
            o.etq('gris-claro',-w*.12,h*(.25-i*(.4 if w<2 else .15)),fondo+.004,w*(.55 if i==0 else .7),h*.05)
    else:
        pantalla(o,uso,0,0,fondo+.0012,w,h)


@modelo('monitor-colgado', 'teleindicador', lod=(18, 68), suelo=False)
def teleindicador(o):
    """Andén: dos televisores finos de 55 pulgadas espalda con espalda. Vestíbulo: mural de cuatro paneles de 72 pulgadas por cara."""
    anden=o.id=='monitor-colgado'
    w,h=(1.24,.70) if anden else (3.18,1.79)
    y=-h/2-(.62 if anden else .71)
    hueco=.026 if anden else .050
    for s in (-1,1):
        x=w*.25*s
        o.caja((x-.06,x+.06),(-.012,0),(-.06,.06),'fundido',.002)
        o.tubo([(x,-.012,0),(x,y-h*.20,0)],.0165 if anden else .024,12,'grafito')
        if o.d<2:
            for q in (-1,1):o.tornillo((x+q*.042,-.012,.042),(0,-1,0),.006)
    # bastidor: dos largueros finos entre los paneles
    for q in (-.2,.2):
        o.caja((-w*.34,w*.34),(y+h*q-.02,y+h*q+.02),(-hueco*.5,hueco*.5),'grafito',.002)
    for s in (-1,1):
        with o.en(gy=90+90*s,y=y):
            with o.en(z=hueco*.5):
                tele(o,w,h,'anden' if anden else 'salidas')
                if not anden and o.d<2:                                            # juntas del mural
                    o.caja((-.0022,.0022),(-h/2,h/2),(.0312,.0322),'negro')
                    o.caja((-w/2,w/2),(-.0022,.0022),(.0312,.0322),'negro')
    if not o.d:                                                                   # manguera de datos
        x=w*.25
        o.tubo([(x+.021,-.012,0),(x+.021,y+h*.30,0),(x-.05,y+h*.22,0)],.006,6,'goma')


@modelo('panel-led', lod=(20, 74), anima=dict(tipo='reloj'), suelo=False)
def panel_led(o):
    """Teleindicador de vía de matriz LED: caja de chapa grafito de 2,34 m, reloj de agujas en el lado del andén, tres
    franjas de diodos y, junto a la vía (+X), el número y la banda verde. Medido sobre fotos de Sants, vías 7 a 10."""
    W,H,F=2.34,.62,.19
    y=-.36-H/2
    for x in (-.72,.72):
        o.caja((x-.07,x+.07),(-.014,0),(-.07,.07),'fundido',.002)
        o.tubo([(x,-.014,0),(x,y+H/2,0)],.021,12,'grafito')
        if o.d<2:
            o.caja((x-.055,x+.055),(y+H/2,y+H/2+.03),(-.055,.055),'fundido',.002)
            for q in (-1,1):o.tornillo((x+q*.05,-.014,.05),(0,-1,0),.007)
    with o.en(y=y):
        # cuerpo, con los cantos plegados y las dos puertas de mantenimiento
        o.caja((-W/2,W/2),(-H/2,H/2),(-F/2+.012,F/2-.012),'grafito',.006 if o.d<2 else 0)
        for s in (-1,1):
            z=s*(F/2-.006)
            o.caja((-W/2,W/2),(H/2-.022,H/2),(z-.006,z+.006),'grafito',.002)
            o.caja((-W/2,W/2),(-H/2,-H/2+.022),(z-.006,z+.006),'grafito',.002)
            for x in (-W/2+.009,W/2-.009):
                o.caja((x-.009,x+.009),(-H/2+.022,H/2-.022),(z-.006,z+.006),'grafito',.002)
        o.caja((W/2-.21,W/2+.004),(-H/2-.003,H/2+.003),(-F/2-.004,F/2+.004),'verde',.004 if o.d<2 else 0)
        for s in (-1,1):
            with o.en(gy=90-90*s):
                a=-.67 if s>0 else -(W/2-.212)
                if o.d<2:
                    pantalla(o,'led' if s>0 else 'led-i',a+.8,0,F/2-.0095,1.6,H-.046)
                else:
                    for j in (.06,-.1):
                        o.caja((a+.08,a+1.2),(j-.03,j+.03),(F/2-.011,F/2-.008),'negro')
                x=-.915*s
                with o.en(x=x,z=F/2-.066,s=.62):
                    with o.en(gx=90):
                        with o.ctx(lam='viajeros'):
                            o.torno([(0,.090),(.39,.090),(.39,.097),(0,.097)],44,'reloj',uv='plano')
                        o.torno([(.385,.08),(.385,.148),(.398,.158),(.418,.152),(.428,.128),(.43,.08)],44,'aluminio')
                    if o.d<2:
                        manos(o,'' if s>0 else '-dorso')
                if not o.d:
                    for q in (-1,1):
                        for j in (-1,1):o.tornillo((q*(W/2-.03)-(.0 if q*s<0 else .215*q),j*(H/2-.011),F/2),(0,0,1),.005)
        if not o.d:
            for i in range(14):                                                   # rejilla de ventilación del techo
                o.caja((-.35+i*.05,-.35+i*.05+.028),(H/2,H/2+.0012),(-.05,.05),'negro')
            o.tubo([(.745,-y-.014,0),(.745,H/2+.02,.0)],.006,6,'goma')


@modelo('pantalla-vertical', lod=(18, 68), suelo=False)
def vertical(o):
    """Televisor de 75 pulgadas en vertical, de pared: el de los vestíbulos nuevos. Apoyo en el borde inferior, dorso en z=0."""
    w,h=.93,1.655
    with o.en(y=h/2+.02):
        if o.d<2:
            o.caja((-.30,.30),(-.45,.45),(0,.014),'grafito',.002)
        with o.en(z=.012):
            tele(o,w,h,'vertical',dorso=False)


@modelo('pantalla-mural', lod=(16, 60), suelo=False)
def mural(o):
    """Televisor de 43 pulgadas de pared, como los que flanquean las escaleras. Centro en el origen, dorso en z=0."""
    if o.d<2:
        o.caja((-.22,.22),(-.16,.16),(0,.014),'grafito',.002)
    with o.en(z=.012):
        tele(o,.95,.535,'anden',dorso=False)


def manos(o,sufijo):
    for h, largo, ancho, z in [('hora',.23,.031,.117),('minuto',.319,.022,.13),('segundo',.32,.008,.144)]:
        if h=='segundo' and o.d:
            continue
        pieza = o.movil('aguja-'+h+sufijo, (0,0,z), (0,0,1), recorrido=-2*pi)
        material='rojo' if h=='segundo' else 'negro'
        with o.ctx(pieza=pieza):
            o.caja((-ancho/2,ancho/2),(-.047,largo),(z,z+.006),material,.002)
            if h=='segundo':
                with o.en(gx=90,z=z,y=largo):
                    o.torno([(0,0),(.029,0),(.029,.006),(0,.006)],22,material)
    o.tubo([(0,0,.108),(0,0,.166)],.019,16,'rojo')


@modelo('reloj-doble', lod=(17, 74), anima=dict(tipo='reloj'), suelo=False)
def reloj(o):
    cuelgue(o, 0, -.55, .033)
    with o.en(y=-.968):
        with o.en(gx=90):
            o.torno([(.379,-.167),(.41,-.167),(.429,-.154),(.431,.154),(.41,.167),
                     (.379,.167),(.379,-.167)],48,'fundicion')
        for s in (-1,1):
            with o.en(gy=s*90+90):
                with o.en(gx=90):
                    with o.ctx(lam='viajeros'):
                        o.torno([(0,.090),(.39,.090),(.39,.097),(0,.097)],52,
                                'reloj',uv='plano')
                    if not o.d:
                        o.torno([(.379,.162),(.388,.162),(.39,.169),(.377,.169),(.377,.162)],52,'aluminio')
                if o.d<2:
                    manos(o,'' if s<0 else '-dorso')


@modelo('aguja-reloj', lod=(25, 100), anima=dict(tipo='reloj'), suelo=False)
def aguja(o):
    # Centro sobre el eje, escalable para los relojes de fachada.
    manos(o,'')


@modelo('topera', lod=(19, 62), anima=dict(tipo='topera',ancho=1.435), suelo=False)
def topera(o):
    """Tope de fricción. El eje X se ajusta al ancho de vía; Y=0 en cabeza de carril."""
    D = o.d
    with o.ctx(pieza='tope'):
        for s in (-1, 1):
            x = .7175*s
            with o.en(x=x):
                o.caja((-.089,.089),(.012,.153),(-.918,.786),'fundicion',.008)
                for z in (-.56,.441):
                    o.caja((-.108,.108),(-.094,.177),(z-.157,z+.157),'fundido',.011)
                    if not D:
                        for xx in (-.071,.071):
                            for zz in (-.093,.093):
                                o.torno([(.015,.176),(.015,.193),(0,.193)],6,'inox',x=xx,z=z+zz)
                        for q in (-1, 1):
                            with o.en(gy=q*90,z=z):
                                o.caja((-.129,.129),(-.019,.096),(.107,.114),'inox')
                                for j in (-.094,0,.094):
                                    o.tornillo((j,.04,.114),r=.012)
                o.prisma([(-.803,.135),(-.559,.135),(.396,.93),(.396,.183),
                          (.551,.183),(.551,1.094),(.32,1.094)],-.083,.083,
                         'zy', .014,celda='amarillo')
                if D<2:
                    o.perfil([(0,.145,-.212),(0,.569,.339)],.082,.071,'fundido')
                    o.caja((-.132,.132),(.820,1.186),(.424,.644),'grafito',.014)
        o.caja((-1.09,1.09),(.812,1.187),(.538,.681),'rojo',.012)
        for i in range(-2,3):
            o.caja((i*.43-.11,i*.43+.11),(.818,1.181),(.68,.684),'blanco',.002)
        for x in (-.877,.877):
            with o.en(x=x,y=1.0,gx=90,z=.68):
                if D<2:
                    o.torno([(.113,0),(.108,.105),(.081,.122),(.073,.135),(.073,.225),
                             (.082,.25),(.134,.257),(.148,.269),(.155,.296),(0,.313)],
                            28,'fundicion')
                    o.torno([(.077,.143),(.079,.143),(.079,.229),(.077,.229)],24,'inox')
                else:
                    o.torno([(.123,0),(.123,.308),(0,.308)],22,'fundicion')
        if D<2:
            for x in (-.395,.395):
                o.caja((x-.086,x+.086),(1.185,1.236),(.486,.661),'grafito')
                with o.en(x=x,y=1.252,z=.575):
                    o.torno([(.051,-.017),(.054,.027),(.046,.066),(0,.081)],17,'rojo',
                            mat='lampara',tinte=[.47,.007,.004])
            o.caja((-.824,.824),(.295,.399),(-.481,-.396),'fundido')
            for s in (-1,1):
                o.perfil([(s*.67,.306,-.462),(-s*.711,.83,.31)],.074,.070,'amarillo')
