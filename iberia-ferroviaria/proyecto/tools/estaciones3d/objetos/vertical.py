"""Módulos de comunicaciones verticales, ajustados en tiempo de ejecución a cada planta."""
import math
import numpy as np
from generar import modelo
from _mob_nucleo import rrect
from accesos import punto, rotulo
import vertical_mecanicas as em

H_BASE = 5.
RUN = H_BASE / math.tan(math.pi/6)
TOTAL = RUN + sum(em.APOYO[30])
PIE = TOTAL*.5-em.APOYO[30][0]
CABEZA = -TOTAL*.5+em.APOYO[30][1]
ZPEL = PIE + em.APOYO[30][0] - em.VUELO - em.PEINE


def encajar(o, nombre, modulo):
    celdas={'acero-inox':'inox','chapa-blanca':'gris-claro','aluminio':'aluminio',
            'aluminio-placa':'inox','acero-pintado':'goma','pintura-estriada':'amarillo',
            'aluminio-estriado':'aluminio'}
    for t in modulo.t:
        mat=t['mat']
        argumentos=dict(pieza=nombre,lam='mobiliario',angulo=t['liso'],sin_ao=not t['ao'])
        if mat in ('vidrio','vidrio-mate'):
            argumentos.update(mat='vidrio',doble=True)
        elif mat=='lampara':
            argumentos.update(mat=mat,tinte=[.04,.39,.17] if t['tinte'][1]>.5 else [.28,.28,.28])
        elif t.get('tex'):
            argumentos.update(lam='viajeros',celda=t['tex'],UV=t['U'],doble=True)
        elif mat=='aluminio-estriado':
            u=t['U'].copy()
            u[:,0]+=.5
            u[:,1]=np.abs(u[:,1])/.4
            argumentos.update(lam='viajeros',celda='estrias',UV=u)
        else:
            celda=celdas[mat]
            if mat=='acero-pintado' and (t['tinte'] or [0])[0]>1:
                celda='amarillo' if t['tinte'][1]>.3 else 'rojo'
            argumentos.update(celda=celda)
        o.poner(t['P'], t['F'], **argumentos)


@modelo('escalera-mecanica','rampa-mecanica',lod=(13,45),suelo=False,anima=dict(
    tipo='escalera', alto=H_BASE, largo=TOTAL, ancho=1., angulo=30, modulo=em.LT,
    inferior=em.APOYO[30][0], superior=em.APOYO[30][1], empalmeInf=em.EMP_PIE,
    empalmeSup=em.EMP_CAB, radioInf=em.R_BAJO, radioSup=em.R_ALTO,
    peine=em.VUELO+em.PEINE, pie=PIE, cabeza=CABEZA, origenPel=ZPEL))
def escalera(o):
    """El navegador ensambla el tramo repetido y la cadena (descenso o subida)."""
    D=o.d
    with o.en(z=PIE):
        encajar(o,'pie',em.extremo(30,'pie',D))
    with o.en(z=CABEZA,y=H_BASE):
        encajar(o,'cabeza',em.extremo(30,'cabeza',D))
    # Módulo sin girar. Se conservan el paso y los dos radios del alzado original.
    with o.en(z=0,y=H_BASE/2):
        encajar(o,'tramo',em.tramo(D))
    with o.en(z=ZPEL):
        if o.id=='rampa-mecanica':
            # Compuesta por tablillas sin contrahuella. La cinemática mantiene
            # cada extremo de la tablilla en su correspondiente eslabón.
            with o.ctx(pieza='peldano'):
                o.caja((-.498,.498),(-.05,.004),(-em.PASO+.001,0),'fundido')
                o.cuadro((-.461,.006,0),(.922,0,0),(0,0,-.398),lam='viajeros',
                         celda='estrias')
                for s in (-1,1):
                    with o.en(x=s*.479):
                        o.caja((-.018,.018),(.002,.006),(-.398,0),'amarillo')
                        if D==0:
                            o.tornillo((0,.006,-.19),(0,1,0),.005)
        else:
            encajar(o,'peldano',em.peldano(D))


@modelo('pasillo-rodante',lod=(15,58),suelo=False,anima=dict(
    tipo='pasillo',alto=0.,largo=20.,ancho=1.,peine=.8,velocidad=.5))
def pasillo(o):
    """Pasillo horizontal. Peines en ±9,20 m y retorno oculto bajo la chapa."""
    D=o.d
    with o.ctx(pieza='estructura'):
        # Los faldones encajan en el pavimento. El resto del foso no es visible.
        o.caja((-.526,.526),(-.052,.001),(-9.22,9.22),'fundido',b=0)
        for s in (-1,1):
            with o.en(x=s*.635):
                o.caja((-.132,.132),(-.052,.236),(-9.57,9.57),'inox',.011)
                o.caja((-.106,.106),(.231,.264),(-9.49,9.49),'aluminio',.004)
                # Barandilla de vidrio templado y tapeta continua de caucho.
                a=[(9.198+.321*math.sin(t),.676+.321*math.cos(t))
                   for t in np.linspace(0,math.pi,o.n(15,9,5))]
                contorno=[(-9.198,.25),(9.198,.25)]+a[::-1]+[(-z,y) for z,y in a]
                o.prisma(contorno,-.007,.007,plano='zy',mat='vidrio',doble=True)
                for signo in (-1,1):
                    with o.en(gy=(signo<0)*180):
                        camino=[(0,.997,-.004)]+[(0,y,z) for z,y in a]+[(0,.355,8.981),(0,.262,8.845)]
                        o.perfil(camino,.09,.056,'goma',.011)
                        if D<2:
                            o.caja((-.054,.054),(.262,.413),(8.731,8.993),'inox',.013)
                            o.caja((-.089,.089),(.043,.193),(9.559,9.58),'goma',.008)
                            o.caja((-.04,.04),(.101,.137),(9.579,9.584),mat='lampara',
                                   tinte=[.087,.56,.27] if signo<0 else [.68,.04,.008])
                if D<2:
                    o.caja((-.028,.028),(.947,.982),(-9.163,9.163),'inox')
                    for z in range(-8,9,2):
                        o.caja((-.009,.009),(.264,.946),(z-.004,z+.004),'inox',0)
                    with o.en(x=-s*.131):
                        o.caja((-.004,.004),(.033,.046),(-9.218,9.218),'goma',0)
                        o.caja((-.005,.005),(.197,.211),(-9.228,9.228),mat='lampara',tinte=[.42,.4,.32])
            with o.en(gy=(s<0)*180):
                o.caja((-.501,.501),(-.041,.014),(9.181,9.592),'aluminio')
                o.caja((-.76,.76),(-.041,.013),(9.583,9.999),'aluminio')
                o.caja((-.499,.499),(.013,.016),(9.181,9.224),'amarillo',0)
                if D<2:
                    o.cuadro((-.461,.015,9.57),(.922,0,0),(0,0,-.331),lam='viajeros',celda='estrias')
                    for x in (-.689,-.449,.449,.689):
                        o.tornillo((x,.013,9.93),(0,1,0),.008)
        # Una única paleta instanciada por el visor cada 400 mm de cadena.
    with o.ctx(pieza='paleta'):
        o.caja((-.498,.498),(-.036,.006),(-.199,.199),'fundido',0)
        o.cuadro((-.461,.008,.199),(.922,0,0),(0,0,-.398),lam='viajeros',celda='estrias')
        for s in (-1,1):
            with o.en(x=s*.479):
                o.caja((-.018,.018),(.005,.008),(-.199,.199),'amarillo',0)
                if not D:
                    o.tornillo((0,.008,0),(0,1,0),.005)


def caja_cabina(o):
    """Cabina panorámica con techo luminoso, pasamanos, zócalo y espejo."""
    D=o.d
    with o.ctx(pieza='cabina'):
        o.caja((-.89,.89),(-.143,.007),(-.914,.865),'fundido',.012)
        o.caja((-.855,.855),(.005,.017),(-.903,.843),'granito',.006)
        o.caja((-.895,.895),(2.31,2.489),(-.921,.86),'aluminio',.01)
        o.caja((-.872,.872),(0,2.359),(-.902,-.872),'inox',.004)
        for s in (-1,1):
            with o.en(x=s*.862):
                o.caja((-.026,.026),(0,2.369),(-.884,.824),'inox',.006)
            if D<2:
                with o.en(x=s*.824):
                    o.caja((-.019,.019),(.082,2.23),(-.872,.777),'roble',.005,veta='y')
                o.tubo([(s*.768,.93,-.703),(s*.768,.93,.587)],.021,12,'inox')
                for z in (-.684,.568):
                    o.tubo([(s*.767,.93,z),(s*.815,.93,z)],.013,10,'inox')
        if D<2:
            o.caja((-.761,.761),(.561,2.238),(-.87,-.855),'cromo')
            o.caja((-.64,.64),(2.296,2.307),(-.593,.563),mat='lampara',tinte=[.34,.31,.277])
            o.caja((-.863,.863),(2.189,2.329),(.79,.839),'inox')
            if not D:
                with o.en(x=.798,gy=-90):
                    rotulo(o,'pisos',-.484,1.269,0,.119,.306)
        for s in (-1,1):
            with o.en(x=s*.692):
                o.caja((-.176,.176),(.018,2.218),(.73,.782),'inox')
        if D<2:
            for x in (-.56,.56):
                o.caja((x-.033,x+.033),(2.456,2.784),(-.407,.441),'grafito')


def hojas(o):
    for s,lado in [(-1,'izq'),(1,'der')]:
        for cabina in [False,True]:
            if o.d==2 and cabina:
                continue
            pieza = o.movil(('cabina-' if cabina else '')+'hoja-'+lado,(0,0,0),(s,0,0),
                            mueve='desliza',recorrido=.534)
            with o.ctx(pieza=pieza), o.en(x=s*.261,z=.843 if cabina else .99):
                o.caja((-.258,.258),(.019,2.207),(-.022,.022),'inox',.005,veta='y')
                if o.d<2 and not cabina:
                    o.caja((-.242,.242),(.054,2.159),(.015,.026),'aluminio',.003,veta='y')
                    o.caja((-.23,.23),(.123,.14),(.023,.026),'grafito',.002)
                    if not o.d:
                        with o.en(x=-s*.241):
                            o.caja((-.006,.006),(.018,2.18),(.023,.028),'goma',.002)


def portico(o):
    """Se repite el dintel, la puerta y la botonera en cada parada del ascensor."""
    D=o.d
    with o.ctx(pieza='puerta-planta'):
        for s in (-1,1):
            x=.789*s
            with o.en(x=x):
                o.caja((-.267,.267),(.011,2.446),(1.017,1.072),'inox',.005)
                if D<2:
                    o.caja((-.227,.227),(.152,2.365),(1.066,1.079),'aluminio',.01)
                    o.caja((-.217,.217),(.179,2.34),(1.076,1.089),'inox',.003)
                    if s==1:
                        rotulo(o,'pisos',0,1.071,1.09,.135,.371)
                    punto(o,-s*.238,1.966,1.074,ancho=.013,alto=.24)
        o.caja((-1.056,1.056),(2.182,2.553),(.929,1.08),'inox',.007)
        o.caja((-.614,.614),(2.246,2.498),(1.076,1.098),'negro',.005)
        rotulo(o,'ascensor',0,2.376,1.101,.883,.213)
        o.caja((-.576,.576),(.003,.017),(.826,1.101),'inox',.002)
        if not D:
            for z in [.884,.929,.987,1.023]:
                o.caja((-.518,.518),(.016,.018),(z-.005,z+.005),'negro',.0005)
            for s in (-1,1):
                x=.937*s
                with o.en(x=x):
                    o.tornillo((0,2.383,1.081))


@modelo('ascensor',lod=(16,57),anima=dict(tipo='ascensor',alto=H_BASE,ancho=2.2,fondo=2.2,paso=1.044,
                                                       coronacion=3.30))
def ascensor(o):
    D=o.d
    alto=H_BASE+3.3
    with o.ctx(pieza='fuste'):
        for s in (-1,1):
            x=s*1.04
            for z in (-1.04,1.04):
                o.caja((x-.061,x+.061),(0,alto),(z-.061,z+.061),'fundido',.009)
            o.caja((x-.01,x+.01),(.052,alto-.13),(-.995,.995),mat='vidrio',doble=True)
            if D<2:
                with o.en(x=s*.958):
                    o.caja((-.025,.025),(.032,alto-.12),(-.048,.05),'inox',.003)
                for z in (-.453,.453):
                    o.caja((x-.013,x+.013),(.058,alto-.107),(z-.016,z+.016),'aluminio',.002)
        o.caja((-.985,.985),(.041,alto-.116),(-1.06,-1.035),mat='vidrio',doble=True)
        o.caja((-1.096,1.096),(alto-.134,alto),(-1.096,1.096),'fundido',.01)
        if D<2:
            for x in (-.8,.8):
                for z in (-.73,-.692,-.654):
                    o.tubo([(x,.034,z),(x,alto-.136,z)],.011,8,'grafito')
        for s in (-1,1):
            x=1.054*s
            for y in np.linspace(.134,alto-.064,6 if D<2 else 4):
                o.caja((x-.034,x+.034),(y-.04,y+.041),(-1.016,1.016),'fundido',.003)
                if s<0:
                    o.caja((-.985,.985),(y-.04,y+.04),(-1.098,-1.031),'fundido',.003)
    with o.ctx(pieza='frente'):
        o.caja((-.994,.994),(2.516,H_BASE),(.99,1.036),mat='vidrio',doble=True)
        o.caja((-.994,.994),(H_BASE-.126,H_BASE),(.982,1.071),'fundido')
    with o.ctx(pieza='cierre'):
        o.caja((-.994,.994),(H_BASE+2.49,alto-.102),(.99,1.063),'fundido')
        if D<2:
            o.etq('rejilla',0,H_BASE+2.824,1.067,1.119,.271)
    portico(o)
    caja_cabina(o)
    hojas(o)
