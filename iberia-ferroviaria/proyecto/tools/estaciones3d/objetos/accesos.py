"""Escenografía de atención al público. Equipos genéricos, sin mecanismos internos."""
from math import pi
import numpy as np
from _mob_nucleo import filete, rrect
from generar import LIBREAS, modelo
from mobiliario import pie, pantalla


def rotulo(o, nombre, x, y, z, w, h):
    o.etq(nombre, x, y, z, w, h, lam='viajeros')


def punto(o, x, y, z, color=(.02,.52,.21), ancho=.032, alto=.009):
    o.caja((x-ancho/2,x+ancho/2),(y-alto/2,y+alto/2),(z,z+.004),'blanco',.001,
           mat='lampara',tinte=color)


def envolvente(o, ancho, y0, y1, z0, z1, material, radio=.034):
    if o.d==2:
        o.caja((-ancho/2,ancho/2),(y0,y1),(z0,z1),material)
        return
    o.prisma(rrect(-ancho/2,ancho/2,z0,z1,radio,o.n(5,2)),y0,y1,
             b=.004 if not o.d else 0,seg=2,celda=material)


@modelo('torno-paso', lod=(12, 39), anima=dict(tipo='torno'))
def torno(o):
    """Módulo de 92 cm, dos pilastras simétricas, lunas abatibles y lector inclinado."""
    D = o.d
    for s, lado in [(-1,'izq'),(1,'der')]:
        with o.en(x=s*.397):
            envolvente(o,.121,.001,.079,-.612,.612,'goma')
            envolvente(o,.112,.049,.865,-.644,.644,'inox',.051)
            envolvente(o,.118,.854,.975,-.655,.655,'grafito',.055)
            if not D:
                envolvente(o,.121,.899,.910,-.651,.651,'cromo',.052)
                for q in (-1,1):
                    with o.en(gy=q*90):
                        o.caja((-.426,.426),(.173,.818),(.052,.057),'aluminio',.004)
                        o.caja((-.437,-.431),(.145,.827),(.047,.058),'negro',.001)
                        o.caja((.431,.437),(.145,.827),(.047,.058),'negro',.001)
                        o.tornillo((-.392,.79,.058),(0,0,1),.005)
                        o.tornillo((.392,.214,.058),(0,0,1),.005)
            if D<2:
                with o.en(gy=90+90*s):
                    with o.en(y=.939,z=.485,gx=-76):
                        o.caja((-.055,.055),(-.10,.118),(-.012,.059),'plastico',.012)
                        rotulo(o,'valida',0,.014,.059,.096,.137)
                        punto(o,0,-.074,.059,ancho=.076,alto=.007)
                    o.caja((-.046,.046),(.710,.837),(.62,.653),'grafito',.007)
                    rotulo(o,'pasar',0,.774,.653,.082,.084)
                with o.en(gy=s*90):
                    o.caja((-.527,.527),(.942,.957),(.056,.060),'blanco',.001,
                           mat='lampara',tinte=[.04,.36,.15])
        if D<2:
            x=s*.321
            o.tubo([(x,.22,0),(x,.814,0)],.017,12,'aluminio')
            nombre = o.movil('hoja-'+lado,(x,0,0),(0,1,0),recorrido=-s*.48*pi)
            with o.en(x=x,s=[-s,1,1]), o.ctx(pieza=nombre):
                if not D:
                    o.prisma(rrect(.004,.312,.258,.869,.039,4),-.005,.005,'xy',
                             b=.001,mat='vidrio')
                else:
                    o.caja((.004,.312),(.258,.869),(-.005,.005),mat='vidrio')
                for y in (.607,.647):
                    o.caja((.014,.303),(y,y+.018),(-.006,.006),'blanco',.0007)
                for y in (.35,.713):
                    o.caja((0,.042),(y,y+.05),(-.013,.013),'aluminio',.003)
                    o.tornillo((.022,y+.025,.013))


@modelo('arco-detector', lod=(17, 47))
def arco(o):
    for s in (-1,1):
        with o.en(x=.443*s):
            o.caja((-.059,.059),(.035,2.104),(-.279,.279),'gris-claro',.012)
            o.caja((-.084,.084),(0,.073),(-.303,.303),'grafito',.011)
            if o.d<2:
                for t in (-1,1):
                    with o.en(gy=90+90*t):
                        o.caja((-.056,.056),(.062,2.105),(.273,.291),'aluminio',.005)
                        o.caja((-.015,.015),(.142,2.062),(.287,.295),'grafito',.002)
                        punto(o,0,1.853,.295,ancho=.012,alto=.271)
                        if not o.d:
                            o.tornillo((.032,.128,.291))
                            o.tornillo((.032,2.019,.291))
                            o.caja((-.057,.057),(.876,.956),(.29,.295),'azul',.002)
    o.caja((-.503,.503),(2.09,2.259),(-.284,.284),'grafito',.014)
    for s in (-1,1):
        with o.en(gy=90+90*s):
            o.caja((-.482,.482),(2.094,2.116),(.268,.289),'verde',.004)
            if o.d<2:
                rotulo(o,'pasar',0,2.185,.285,.12,.12)
                for x in (-.256,.256):
                    punto(o,x,2.229,.284,ancho=.296,alto=.008)


def bandeja(o):
    uno = rrect(-.212,.212,-.307,.307,.041,o.n(4,2))
    dos = rrect(-.202,.202,-.295,.295,.032,o.n(4,2))
    o.prisma(uno,.002,.013,celda='gris-claro',b=.003)
    o.prisma(uno,.011,.078,huecos=[dos],celda='gris-claro',b=.002)
    if not o.d:
        o.prisma(rrect(-.223,.223,-.318,.318,.041,4),.065,.077,
                 huecos=[dos],celda='gris-claro',b=.003)


def maleta(o):
    envolvente(o,.401,.003,.218,-.285,.285,'poli-marino',.047)
    envolvente(o,.407,.071,.091,-.288,.288,'cremallera',.047)
    if not o.d:
        for x in np.linspace(-.149,.149,6):
            o.prisma(rrect(x-.013,x+.013,-.254,.255,.012,3),.216,.223,
                     celda='poli-marino',b=.002)
        for z in (-.193,.203):
            o.caja((.19,.208),(.068,.095),(z-.022,z+.022),'cromo')
        o.etq('etiqueta-viaje',.101,.15,.285,.098,.064)
        o.perfil(filete([(-.062,.083,.281),(-.064,.083,.315),(.072,.083,.315),
                         (.069,.083,.281)],.016,4),.022,.025,'goma')
        for s in (-1,1):
            o.tubo([(.152*s,.063,-.304),(.164*s,.063,-.304)],.029,12,'goma')


def monitor(o):
    o.caja((-.103,.103),(0,.018),(-.096,.096),'grafito')
    o.caja((-.042,.042),(.016,.259),(-.069,-.024),'grafito')
    with o.en(y=.269,gx=-9):
        o.prisma(rrect(-.224,.224,-.149,.149,.01,2),-.038,.02,
                 'xy',.004,celda='negro')
        rotulo(o,'monitor',0,.003,.02,.413,.264)
        punto(o,.183,-.139,.02,ancho=.009,alto=.004)


@modelo('escaner-equipajes', lod=(15, 54),
        anima=dict(tipo='rayosx',cinta=dict(z0=1.48,z1=-1.48,y=.737)))
def equipajes(o):
    D = o.d
    for x in (-.406,.406):
        for z in (-.482,.482):
            pie(o,x,z,.066)
    envolvente(o,1.01,.058,.672,-.612,.612,'grafito',.048)
    envolvente(o,1.04,.123,.555,-.617,.617,'azul',.054)
    for s in (-1,1):
        with o.en(x=.443*s):
            o.caja((-.08,.08),(.613,1.419),(-.626,.626),'gris-claro',.019)
            if D<2:
                for t in (-1,1):
                    with o.en(gy=90+90*t):
                        o.caja((-.071,.071),(.643,1.382),(.61,.638),'aluminio',.008)
                        punto(o,0,1.319,.64,ancho=.076)
                        o.tornillo((-.039,.765,.638))
        if D<2:
            with o.en(gy=90*s):
                o.caja((-.437,.437),(.802,1.36),(.519,.529),'gris',.003)
                o.etq('rejilla',0,.279,.522,.616,.151)
                o.caja((-.5,.5),(.47,.489),(.513,.524),'inox')
                o.etq('teclado',.319,1.083,.531,.133,.176)
    o.caja((-.524,.524),(1.304,1.514),(-.629,.629),'gris-claro',.019)
    o.caja((-.361,.361),(.612,.734),(-1.745,1.745),'goma',.014)
    for s in (-1,1):
        with o.en(gy=90+90*s):
            o.caja((-.517,.517),(1.335,1.486),(.623,.639),'grafito',.009)
            rotulo(o,'equipaje',0,1.41,.641,.734,.144)
            if D<2:
                for i in range(10):
                    x=-.351+i*.0702
                    o.caja((x,x+.068),(.785,1.333),(.588,.606),'goma',b=.001)
            else:
                o.caja((-.356,.356),(.733,1.31),(.568,.582),'goma')
            for x in (-.382,.382):
                o.caja((x-.027,x+.027),(.595,.751),(.619,1.744),'inox',.006)
                if D<2:
                    o.caja((x-.015,x+.015),(.015,.634),(1.441,1.479),'fundido')
                    pie(o,x,1.465)
                    o.perfil([(x,.595,.667),(x,.429,1.465)],.019,.022,'fundido')
                    for zz in (.753,1.118,1.553):
                        o.tornillo((x,.751,zz),(0,1,0),.006)
            if D<2:
                o.tubo([(-.354,.663,1.715),(.354,.663,1.715)],.075,14,'inox')
                for i in range(4):
                    z=1.715-i*.093
                    o.caja((-.346,.346),(.722,.735),(z-.003,z+.003),'grafito',b=0)
            o.caja((-.408,.408),(.638,.691),(1.741,1.755),'amarillo',.002)
    if D<2:
        with o.en(x=-.787,z=-.21):
            o.caja((-.28,.271),(.744,.827),(-.382,.395),'gris-claro',.017)
            o.caja((-.237,-.181),(.017,.748),(-.313,.323),'fundido')
            with o.en(y=.827,z=-.208):
                monitor(o)
            if not D:
                o.caja((-.181,.145),(.827,.851),(.054,.214),'grafito')
                for i in range(5):
                    o.caja((-.163,.126),(.849,.854),(.066+i*.029,.085+i*.029),'negro',b=0)
        for nombre, y, z, f in [('maleta',.737,-.97,maleta),('bandeja',.737,1.075,bandeja)]:
            pieza=o.movil(nombre,(0,y,z),(0,0,1))
            with o.en(y=y,z=z), o.ctx(pieza=pieza,sin_ao=True):
                f(o)


def pago(o):
    o.caja((-.095,.095),(-.20,.20),(-.023,.024),'grafito',.009)
    o.caja((-.085,.085),(.111,.148),(.019,.032),'goma')
    o.caja((-.074,.074),(.119,.132),(.032,.035),'negro',.001)
    rotulo(o,'tarjeta',0,.17,.025,.134,.03)
    punto(o,0,.148,.033,ancho=.124,alto=.004)
    if not o.d:
        with o.en(y=-.018,z=.041,gx=-11):
            o.caja((-.071,.071),(-.12,.107),(-.035,.037),'inox',.006)
            o.etq('teclado',0,-.008,.037,.119,.205)
            o.caja((-.078,-.069),(-.125,.114),(-.041,.081),'grafito')
            o.caja((.069,.078),(-.125,.114),(-.041,.081),'grafito')
    else:
        o.etq('teclado',0,-.029,.026,.13,.217)


@modelo('expendedora-tenfe', lod=(12, 46), variantes=LIBREAS)
@modelo('expendedora-rodalies', lod=(12, 46))
def maquina(o):
    D = o.d
    marcas=['rodalies'] if o.id=='expendedora-rodalies' else ['antes','nueva']
    envolvente(o,.812,.002,.104,-.282,.332,'grafito')
    envolvente(o,.873,.098,1.889,-.32,.293,'gris-claro',.062)
    envolvente(o,.892,.129,.19,-.329,.304,'inox')
    if D<2:
        o.caja((-.366,.366),(.231,.801),(.285,.309),'aluminio',.01)
        o.caja((-.344,.344),(.248,.787),(.304,.317),'gris-claro',.006)
        o.caja((-.224,.224),(.607,.743),(.313,.326),'negro',.013)
        o.caja((-.205,.205),(.636,.718),(.324,.332),'grafito',.005)
        o.caja((-.216,.216),(.606,.634),(.323,.405),'inox',.005)
        o.caja((-.224,.224),(.744,.791),(.312,.333),'grafito',.005)
        rotulo(o,'recogida',0,.769,.334,.325,.043)
        o.caja((-.361,.359),(.823,1.515),(.278,.315),'grafito',.021)
        with o.en(x=.253,y=1.262,z=.326):
            pago(o)
        with o.en(x=.252,y=.976,z=.338,gx=-12):
            o.caja((-.084,.084),(-.086,.091),(-.041,.032),'negro',.013)
            rotulo(o,'aproxima',0,.001,.034,.142,.163)
        o.caja((-.349,.114),(1.077,1.466),(.315,.349),'negro',.011)
        o.caja((-.349,.114),(.861,1.041),(.313,.357),'gris',.012)
        for i in range(2):
            x=-.232+i*.232
            o.caja((x-.097,x+.097),(.917,.983),(.354,.379),'grafito',.009)
            o.caja((x-.076,x+.076),(.946,.97),(.377,.389),'negro',.002)
            punto(o,x,.974,.388,ancho=.129,alto=.005)
        if not D:
            for x in (-.354,.34):
                for y in (.284,.75,1.49):
                    o.tornillo((x,y,.318))
            rotulo(o,'servicio',0,.439,.319,.195,.071)
            for s in (-1,1):
                with o.en(gy=90*s):
                    o.etq('rejilla',0,.344,.439,.326,.124)
                    o.etq('rejilla',0,1.35,.439,.326,.124)
    else:
        o.caja((-.345,.345),(.851,1.51),(.292,.319),'negro')
        o.caja((-.324,.116),(1.074,1.438),(.319,.336),'gris-claro')
        o.caja((-.194,.194),(.632,.773),(.293,.337),'grafito')
    for marca in marcas:
        with o.ctx(var=None if len(marcas)==1 else marca):
            color={'antes':'morado','nueva':'marino','rodalies':'naranja'}[marca]
            envolvente(o,.893,1.541,1.927,-.324,.323,color,.041)
            envolvente(o,.895,.092,.146,-.333,.313,color,.04)
            rotulo(o,marca+'-marca',0,1.743,.324,.823,.209)
            if D<2:
                rotulo(o,marca+'-pantalla',-.117,1.271,.351,.431,.323)
                punto(o,0,1.564,.325,ancho=.657,alto=.008)
                for s in (-1,1):
                    with o.en(gy=90*s):
                        o.caja((-.254,-.183),(.138,1.558),(.426,.442),color)


@modelo('mostrador-embarque','mostrador-info',lod=(16,53))
def mostrador(o):
    info=o.id=='mostrador-info'
    D=o.d
    o.caja((-.949,.949),(.002,.113),(-.318,.336),'grafito',.013)
    o.caja((-.982,.982),(.096,.883),(.212,.356),'gris-claro',.012)
    o.caja((-.982,.982),(.852,.91),(-.34,.384),'roble',.012,veta='x')
    for s in (-1,1):
        x=.801*s
        o.caja((x-.183,x+.183),(.106,.864),(-.312,.338),'gris-claro',.014)
        if D<2:
            with o.en(x=x,gy=180):
                for y in (.123,.358,.593):
                    o.caja((-.166,.166),(y,y+.219),(.313,.328),'crema')
                    o.caja((-.056,.056),(y+.169,y+.193),(.327,.363),'inox')
            o.caja((x-.063,x+.063),(.905,1.091),(.21,.306),'inox',.005)
    o.caja((-1.02,1.02),(1.058,1.097),(.093,.409),'roble',.009,veta='x')
    o.caja((-.963,.963),(.774,.829),(.351,.364),'verde')
    if D<2:
        if info:
            rotulo(o,'informacion',0,.464,.357,.293,.375)
        else:
            rotulo(o,'embarque',0,.49,.357,1.43,.323)
        o.caja((-.16,.16),(.909,.926),(-.19,.044),'grafito')
        o.caja((-.039,.039),(.912,1.196),(-.11,-.071),'grafito')
        with o.en(y=1.225,z=-.118,gx=12,gy=180):
            o.caja((-.276,.276),(-.174,.174),(-.024,.02),'negro',.01)
            rotulo(o,'panel',0,0,.021,.526,.32)
        o.caja((-.792,-.612),(.91,1.075),(-.285,-.058),'grafito',.015)
        o.caja((-.765,-.641),(1.071,1.095),(-.26,-.102),'plastico')
        with o.en(x=.53,y=1.103,z=.232,gx=-59):
            o.caja((-.065,.065),(-.12,.101),(-.039,.042),'negro',.008)
            rotulo(o,'valida',0,0,.042,.118,.148)
    else:
        o.caja((-.247,.247),(.906,1.373),(-.14,-.098),'negro')
