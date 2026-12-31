"""Paradas de taxis. Dos siluetas de flota dibujadas a partir de sus cotas generales.

Una berlina híbrida de Madrid y un familiar de Barcelona, en metros. Las ópticas,
anagramas, placas y números de licencia son recreaciones para el simulador.
"""
from functools import lru_cache
import math
import numpy as np
from scipy.interpolate import PchipInterpolator
from _mob_lamina import celda
from generar import modelo
import exterior_lamina as rotulos


def esmalte(nombre, color, rug=.18, metal=.05):
    @celda(nombre, 208, 144, (1.51, 1.04), lam='taxi')
    def tono(h):
        h.liso(color, rug=rug, metal=metal, piel=.0003, manchas=.007, var=.002)


def senal(nombre, ancho, rug=.29, metal=.02):
    w, h = rotulos._CELDAS[nombre]
    @celda(nombre, w, h, (ancho, ancho*h/w), lam='taxi')
    def placa(hoja):
        hoja.liso('#e9e9e6', rug=rug, metal=metal, manchas=.006)
        hoja.tinta(rotulos._PINTA[nombre], alto=.014)


for tono, color in [('carroceria','#e9e9e6'), ('carbon','#101115'), ('ambar','#efb300'),
                    ('franja','#c70b31'), ('azul','#1264a7'), ('guia','#f94837'),
                    ('franja-sevilla','#008449'),('franja-malaga','#209bd2')]:
    esmalte(tono, color)
esmalte('luneta', '#253237', .088, .58)
esmalte('luna', '#3c5056', .077, .49)
esmalte('espejo', '#acb9bf', .035, .92)
esmalte('tira', '#d2d3d4', .074, .93)
esmalte('goma', '#191b1d', .68, 0)
esmalte('caucho', '#18191b', .737, 0)
esmalte('negro', '#0a0a0a', .36, 0)
esmalte('grafito', '#303138', .44, .23)
esmalte('aluminio', '#afb0b4', .22, .71)
esmalte('faro', '#eef7fe', .12, .17)
for marca, ancho in [('matricula',.521),('matricula@c',.521),('matricula-azul',.521),('taxi-modulo',.49),
                     ('taxi-puerta@madrid',.275),('taxi-puerta@barcelona',.26),('rejilla-panal',.58),
                     ('optica',.369),('piloto',.388),('taxi-puerta@sevilla',.298),
                     ('taxi-puerta@valencia',.302),('taxi-puerta@bilbao',.273),
                     ('taxi-puerta@malaga',.291)]:
    senal(marca, ancho, .55 if marca=='rejilla-panal' else .16)

# z / semiancho / cintura / altura de la línea central / semiancho del techo.
# Una serie de secciones transversales describe toda la espalda y el capó, de
# forma que las juntas y las lunas se apoyan en la propia chapa.
MADRID = [
    (-2.235,.803,.924,1.009,.677),(-2.187,.851,.979,1.075,.671),
    (-2.076,.863,1.007,1.118,.649),(-1.85,.867,1.011,1.201,.634),
    (-1.57,.869,.996,1.285,.626),(-1.29,.871,.981,1.373,.619),
    (-.898,.871,.961,1.457,.626),(-.477,.873,.934,1.489,.627),
    (-.172,.873,.918,1.484,.629),(.118,.872,.905,1.45,.632),
    (.424,.871,.895,1.355,.645),(.747,.867,.89,1.205,.661),
    (1.097,.867,.873,1.037,.703),(1.294,.871,.85,.951,.725),
    (1.657,.872,.776,.861,.731),(1.945,.849,.69,.777,.728),
    (2.116,.799,.632,.704,.701),(2.235,.695,.589,.623,.639)
]
BARCELONA = [
    (-2.335,.842,.918,1.02,.68),(-2.312,.875,.971,1.109,.659),
    (-2.241,.895,.983,1.284,.651),(-2.117,.901,.97,1.407,.645),
    (-1.923,.903,.964,1.443,.649),(-1.415,.907,.951,1.467,.65),
    (-1.086,.908,.946,1.476,.653),(-.351,.907,.929,1.483,.653),
    (-.093,.906,.918,1.477,.651),(.304,.9,.909,1.432,.646),
    (.616,.898,.898,1.276,.681),(.94,.899,.887,1.056,.719),
    (1.134,.902,.859,.965,.754),(1.586,.902,.813,.889,.76),
    (2.01,.896,.755,.834,.758),(2.181,.857,.722,.784,.737),
    (2.335,.751,.683,.723,.647)
]


def superficie(o, nodos, celda, espejo=False, recorte=None):
    """La retícula sigue el sentido de avance y un meridiano. Se pueden
    invertir las UV al reflejar la malla, para que las licencias se lean."""
    g = np.asarray(nodos, float)
    nv, nu = g.shape[0]-1, g.shape[1]-1
    gu, gv = np.gradient(g, axis=1), np.gradient(g, axis=0)
    n = np.cross(gu, gv)
    n /= np.maximum(1e-12, np.linalg.norm(n, axis=2, keepdims=True))
    a = (np.arange(nv)[:,None]*(nu+1)+np.arange(nu)).ravel()
    f = np.concatenate([np.stack([a,a+1,a+nu+2],1), np.stack([a,a+nu+2,a+nu+1],1)])
    u,v = np.meshgrid(np.linspace(0,1,nu+1),np.linspace(0,1,nv+1))
    if espejo:
        u=1-u
    if recorte is not None:
        x0,y0,x1,y1=recorte
        u=x0+u*(x1-x0)
        v=y0+v*(y1-y0)
    o.poner(g.reshape(-1,3),f,n.reshape(-1,3),np.c_[u.ravel(),v.ravel()],celda=celda)


class Turismo:
    def __init__(self, obra):
        self.o=obra
        self.familiar=obra.id.endswith('barcelona')
        self.ciudad=obra.id.split('-')[-1]
        self.pintura='carbon' if self.familiar else 'carroceria'
        self.zf=2.335 if self.familiar else 2.235
        self.ejes=(-1.292,1.394) if self.familiar else (-1.353,1.347)
        self.r=.318 if self.familiar else .311
        self.paso=self.r+.047
        s=np.asarray(BARCELONA if self.familiar else MADRID)
        self.s=s
        self.curva=PchipInterpolator(s[:,0],s[:,1:])

    def seccion(self,z):
        z=np.asarray(z)
        ancho,b,h,t=np.moveaxis(self.curva(z),-1,0)
        d=np.minimum(abs(z-self.ejes[0]),abs(z-self.ejes[1]))
        normal=np.where(d<=self.paso,1,np.clip(1-(d-self.paso)/.044,0,1))
        piso=.151+.089*(abs(z)/self.zf)**6
        hueco=np.sqrt(np.clip(self.paso**2-d**2,0,None))
        bajo=np.maximum(piso,piso+(self.r+hueco-piso)*normal)
        realce=.014*normal
        alto=h-b
        def p(x,y):
            # Planta redondeada de los dos escudos y resalte de los parachoques.
            forma=(.109*(x/.807)**2+.084*(x/.877)**6) * (z/self.zf)**15
            parachoques=(.023*(y-.477)**2 + .029*(np.maximum(0,(.331-y))/.199)**2)*(z/self.zf)**11
            return np.stack((x,y,z-forma-parachoques),axis=-1)
        a=ancho
        return np.stack((
            p(a-.099+.086*normal,bajo),
            p(a-.038+.043*normal,bajo+(b-bajo)*.062),
            p(a-.016+realce,bajo+(b-bajo)*.134),
            p(a-.029+realce*2,bajo+(b-bajo)*.286),
            p(a-.009+realce,bajo+(b-bajo)*.484),
            p(a+.003,bajo+(b-bajo)*.765),
            p(a-.004,bajo+(b-bajo)*.909),
            p(a-.029,b),
            p(a-.055,b+alto*.118),
            p(t*.35+(a-.063)*.65,b+alto*.479),
            p(t+.06,b+alto*.829),
            p(t+.017,b+alto*.909),
            p(t-.033,b+alto*.944),
            p(t*.717,b+alto*.979),
            p(t*.286,b+alto*.996),
            p(t*0,h)
        ),axis=-2)

    def malla(self,z,v,dx=0.,dy=0.):
        """Puntos de la sección y su interpolación entre dos aristas."""
        z,v=np.broadcast_arrays(z,v)
        g=self.seccion(z.ravel())
        j=np.clip(np.floor(v).astype(int).ravel(),0,14)
        i=np.arange(len(j))
        q=(v.ravel()-j)[:,None]
        rr=g[i,j]*(1-q)+g[i,j+1]*q
        return rr.reshape(z.shape+(3,)) + (dx,dy,0)

    def chapa(self):
        o=self.o
        z=np.linspace(-self.zf,self.zf,o.n(47,22,10))
        z=np.concatenate((z,self.s[:,0]))
        for centro in self.ejes:
            angulos=np.linspace(0,np.pi,o.n(16,9,6))
            z=np.concatenate((z,centro+self.paso*np.cos(angulos),
                centro+np.array([-1,1])*(self.paso+.044)))
        s=np.unique(z.round(6))[::-1]
        g=self.seccion(s)
        ids=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15] if o.d==0 else (
            [0,1,2,4,5,7,9,10,11,13,15] if o.d==1 else [0,1,4,7,9,11,15])
        superficie(o,g[:,ids,:].transpose(1,0,2),self.pintura)
        # Rejilla de las caras delantera y trasera. La curvatura del remate
        # coincide con las aristas exteriores del costado.
        for j in (0,-1):
            fila=g[j]
            u=np.linspace(0,1,o.n(9,6,3))
            if j<0:
                u=u[::-1]
            puntos=[]
            for i in range(8):
                x=fila[i,0]
                xx=x*u
                yy=fila[i,1]+.017*(1-u**2)*max(0,(i-4)/3)
                zz=np.sign(fila[i,2])*(abs(fila[i,2])+.109*((x/.807)**2-(xx/.807)**2)+
                                      .084*((x/.877)**6-(xx/.877)**6))
                puntos.append(np.stack((xx,yy,zz),1))
            superficie(o,np.stack(puntos),self.pintura)
            # Une la cintura al capó o al portón. Un abanico por arista
            # mantiene los faros apoyados al girar alrededor del vehículo.
            borde=np.asarray(puntos[-1])
            if j<0:
                borde=borde[::-1]
            centro=(borde[0]+fila[15])*.5
            m=np.concatenate((borde,fila[8:],centro[None]))
            n=len(m)-1
            f=np.array([[n,k,(k+1)%n] for k in range(n)])
            if j<0:
                f=f[:,::-1]
            o.poner(m,f,celda=self.pintura,angulo=68.)
        # Forros de los pasos de rueda
        for centro in self.ejes:
            ang=np.linspace(-.19,np.pi+.19,o.n(20,10,5))
            y=self.r+(self.paso+.001)*np.sin(ang)
            z=centro+(self.paso+.001)*np.cos(ang)
            w=np.broadcast_to(np.array([.56,.856])[:,None],(2,len(ang)))
            superficie(o,np.stack(np.broadcast_arrays(w,y,z),-1),'goma')
            # La boca del arco sigue su parámetro angular incluso al bajar
            # de la horizontal. Recalcular y en función de z introduciría
            # un retroceso en cada extremo del tubo de la aleta.
            arco=self.malla(z,np.zeros_like(z),.006)
            arco[:,1]=y+.002
            if o.d<2:
                o.tubo(arco,.009,seg=o.n(7,4),celda=self.pintura)

    def ventana(self,z0,z1,tapa=10.4):
        o=self.o
        def tramo(zf,zr,lo,hi,base,material):
            u,v=np.meshgrid(np.linspace(0,1,o.n(17,11,7)),np.linspace(0,1,o.n(7,4,3)))
            z=zf[0]+v*(zf[1]-zf[0])+u*((zr[0]-zf[0])+v*(zr[1]-zf[1]+zf[0]-zr[0]))
            techo=hi-.13*(2*u-1)**6
            superficie(o,self.malla(z,lo+v*(techo-lo),base),'luneta' if material=='vidrio' and o.d==2 else material)
        tramo(z0,z1,7.075,tapa,.011,'negro')
        a=.032 if o.d<2 else .044
        tramo((z0[0]-a,z0[1]-a),(z1[0]+a,z1[1]+a),7.282,tapa-.23,.017,'luna')

    def cristal(self,frente=True):
        o=self.o
        if frente:
            lo,hi=(1.143,.238) if self.familiar else (1.327,.158)
        else:
            lo,hi=(-2.314,-1.993) if self.familiar else (-2.126,-1.242)
        u,v=np.meshgrid(np.linspace(0,1,o.n(12,7,4)),np.linspace(0,1,o.n(13,8,5)))
        if not frente:
            v=1-v
        def cristal(inicio,fin,anillo,separa,celda):
            z=inicio+v*(fin-inicio)-.064*u**2*(1-v)
            puntos=self.malla(z,15-u*(15-anillo),.001,separa)
            superficie(o,puntos,celda)
        cristal(lo,hi,10.04,.012,'negro')
        signo=1 if frente else -1
        cristal(lo-.037*signo,hi+.033*signo,10.36,.021,'luna' if frente else 'luneta')

    def puerta(self):
        o=self.o
        # Dos paños amarillos en Barcelona; banda roja sobre las aletas
        # blancas y escudo municipal en las puertas delanteras de Madrid.
        u,v=np.meshgrid(np.linspace(0,1,o.n(21,12,7)),np.linspace(0,1,o.n(9,7,5)))
        if self.familiar:
            z0,z1=.993,-1.147
            z=u*(z1-z0)+z0
            superficie(o,self.malla(z,1.08+v*5.96,.008),'ambar')
        else:
            z=.771-.483*v-u*.183
            textura={'sevilla':'franja-sevilla','valencia':'ambar','malaga':'franja-malaga'}.get(self.ciudad,'franja')
            superficie(o,self.malla(z,.873+v*6.085,.009),textura)
        # La lectura de la placa se conserva al duplicar el costado.
        zs=-.587 if self.ciudad in ('sevilla','valencia','bilbao','malaga') else .466 if self.familiar else .668
        zs0=zs-(.147 if self.familiar else .128)
        z=zs0+(.284 if self.familiar else .23)*(1-u)
        y=3.686+1.146*v
        superficie(o,self.malla(z,y,.014),'taxi-puerta@'+self.ciudad,
                   espejo=self.invertido)
        if o.d<2:
            for z0,z1 in [(.978,1.005),(-.036,-.007),(-1.087,-1.281)]:
                t=np.linspace(0,1,o.n(11,7))
                s=z0+(z1-z0)*t
                o.tubo(self.malla(s,1+6*t,.017),.005,seg=4,celda='negro')
            t=np.linspace(.979,-1.084,o.n(16,10))
            for g,col,r in [(1.083,'negro',.008),(6.963,'tira',.009)]:
                o.tubo(self.malla(t,t*0+g,.013),r,seg=o.n(7,4),celda=col)
            for z in (.115,-.946):
                x,y,z=self.malla(z,5.84,.022)
                o.caja((x-.017,x+.023),(y-.021,y+.021),(z-.084,z+.076),'tira',b=.012)
                if o.d==0:
                    for s in (-.06,.046):
                        o.caja((x-.021,x+.003),(y-.019,y+.019),(z+s-.015,z+s+.015),'aluminio',b=.005)

    def costado(self):
        o=self.o
        # Vidrios laterales y junquillos. Tres luces de ventanilla de
        # tamaños distintos, con el pilar B y la luna fija del maletero.
        if self.familiar:
            tramos=[((1.033,.274),(-.06,-.087),10.549),
                    ((-.066,-.092),(-1.297,-1.172),10.55),
                    ((-1.304,-1.178),(-2.127,-1.96),10.31)]
        else:
            tramos=[((1.145,.082),(-.083,-.115),10.56),
                    ((-.094,-.119),(-1.196,-.943),10.47),
                    ((-1.29,-1.094),(-1.792,-1.363),9.547)]
        for a,b,h in tramos:
            self.ventana(a,b,h)
        self.puerta()
        if o.d==2:
            return
        x,y,z=self.malla(.802,7.297,.004)
        # Espejo en brazo corto, carcasa de dos piezas e intermitente.
        o.tubo([(x,y,z),(x+.065,y+.045,z-.051),(x+.116,y+.056,z-.056)],.026,7,'negro')
        with o.en(x=x+.141,y=y+.082,z=z-.05,gy=-10):
            o.caja((-.089,.089),(-.061,.052),(-.043,.047),self.pintura,b=.026)
            o.caja((-.092,.089),(-.059,-.017),(-.043,.049),'negro',b=.014)
            o.caja((-.078,.079),(-.045,.04),(-.049,-.04),'espejo',b=.004)
            if o.d==0:
                o.caja((.006,.082),(-.019,-.009),(.044,.051),'faro',b=.002)
        if self.familiar:
            # Carriles longitudinales del familiar
            t=np.linspace(-1.818,.217,o.n(14,8))
            o.tubo(self.malla(t,12.42,0,.026),.019,7,'tira')
            for z in (-1.823,-.971,.216):
                p=self.malla(z,12.42)
                o.tubo([p-(0,.016,0),p+(0,.021,0)],.024,7,'negro')

    def testero(self,frente=True):
        o=self.o
        signo=1 if frente else -1
        f=self.familiar
        # Los pilotos están pegados al mismo perfil que se usó para cerrar
        # la aleta y se inclinan hacia atrás al girar las esquinas de la caja.
        def cara(x0,x1,y0,y1,celda,retro=.0,alza=.0,adelanta=.0):
            u,v=np.meshgrid(np.linspace(0,1,o.n(13,8,4)),np.linspace(0,1,o.n(6,4,3)))
            s=u if frente else 1-u
            x=x0+(x1-x0)*s
            y=y0+(y1-y0)*v+s*alza
            z=(self.zf+.016+adelanta-.109*(x/.807)**2-.084*(x/.877)**6
               -.03*(y-.477)**2-min(.007,retro)*s**2)
            superficie(o,np.stack((x,y,z*signo),-1),celda,espejo=self.invertido)
        if frente:
            if f:
                cara(.421,.799,.512,.657,'optica',.133,.06)
                cara(.0,.411,.501,.656,'rejilla-panal')
                cara(.001,.455,.198,.391,'rejilla-panal')
                cara(.516,.696,.238,.354,'negro')
                cara(.536,.646,.277,.317,'faro',adelanta=.009)
            else:
                cara(.372,.692,.456,.571,'optica',.102,.099)
                cara(.0,.377,.467,.529,'negro')
                cara(.0,.415,.221,.393,'rejilla-panal')
                cara(.496,.648,.221,.346,'negro')
                cara(.535,.616,.246,.303,'optica',adelanta=.009)
        else:
            if f:
                cara(.423,.858,.692,.887,'piloto',.062,.018)
                cara(.62,.765,.329,.359,'guia')
            else:
                cara(.529,.816,.497,.893,'piloto',.047,.048)
                cara(.056,.552,.762,.815,'guia')
        if o.d==2:
            return
        # Remate inferior de paragolpes, junta de portón y espejo retrovisor.
        for altura,material,r in [(.181,'negro',.012),(.402,'negro',.004)]:
            x=np.linspace(0,.708,o.n(12,6))
            z=(self.zf+.007-.109*(x/.807)**2-.084*(x/.877)**6)*signo
            o.tubo(np.stack((x,x*0+altura,z),1),r,5,material)
        if not frente:
            t=np.linspace(0,1,o.n(11,6))
            z=-self.zf+.154-.026*np.sin(t*np.pi)
            o.tubo(self.malla(z,4.027+t*2.99,.005),.007,5,'negro')

    def frontal(self,frente=True):
        o=self.o
        y=.441 if frente else .563
        z=self.zf+.024
        with o.en(gy=0 if frente else 180):
            o.caja((-.276,.276),(y-.068,y+.068),(z-.041,z),'negro',b=.009)
            q='matricula-azul' if not frente else 'matricula@c' if self.familiar else 'matricula'
            o.etq(q,0,y,z,.52,.11,sale=.002)
            if o.d==2:
                return
            altura=.591 if frente else .811
            with o.en(y=altura,z=z+.001,gx=90):
                o.torno([(0,-.013),(.044,-.011),(.05,0),(.04,.008),(0,.008)],18,'tira')
                o.torno([(0,.007),(.038,.009),(.034,.012),(0,.013)],18,'negro')
                o.torno([(0,.013),(.016,.014),(0,.016)],14,'azul')

    def limpiaparabrisas(self):
        o=self.o
        if o.d>0:
            return
        for x0,x1 in [(-.627,-.092),(-.047,.571)]:
            t=np.linspace(0,1,16)
            x=x0+(x1-x0)*t
            z=(1.017 if self.familiar else 1.189)+.054*t
            p=self.malla(z,15-np.abs(x)*6.12,0,.031)
            p[:,0]*=np.sign(x)
            o.tubo(p,.006,5,'goma')
            q=p[10]-(0,.031,-.088)
            o.tubo([p[8],q],.008,6,'negro')

    def modulo(self):
        o=self.o
        z=-.111 if self.familiar else -.266
        y=float(self.curva(z)[2])
        with o.en(y=y,z=z):
            o.caja((-.213,.213),(-.019,.026),(-.102,.102),'goma',b=.011)
            o.prisma([(-.266,.019),(.266,.019),(.237,.164),(-.237,.164)],-.064,.064,
                     plano='xy',b=.012,seg=2,celda='carroceria')
            for s in (0,180):
                with o.en(gy=s):
                    o.etq('taxi-modulo',0,.088,.065,.474,.128,sale=.001)
        if o.d==0:
            x,y,z=self.malla(-1.41,15,0,-.004)
            o.tubo([(0,y,z),(0,y+.045,z-.036),(0,y+.125,z-.099)],.007,6,'negro')
            o.caja((-.023,.023),(y-.017,y+.036),(z-.057,z+.035),'goma',b=.014)

    def montar(self):
        o=self.o
        o.caja((-.599,.599),(.145,.213),(-1.959,1.959),'goma',b=.023)
        for signo in (1,-1):
            self.invertido=signo==-1
            with o.en(s=(signo,1.,1.)):
                self.chapa()
                self.costado()
                for frente in [True,False]:
                    self.cristal(frente)
                    self.testero(frente)
                for z in self.ejes:
                    with o.en(x=.771 if self.familiar else .742,y=self.r,z=z,gx=11*signo+z*13):
                        for t in neumatico(self.familiar,self.r,o.d):
                            o.poner(t.P,t.F,N=t.N,celda={'goma':'caucho','llanta':'aluminio',
                                'disco':'grafito','cromo':'tira','plastico-gris':'grafito'}.get(t.mat,'negro'))
        self.modulo()
        self.frontal()
        self.frontal(False)
        self.limpiaparabrisas()


@lru_cache(None)
def neumatico(familiar,radio,detalle):
    from exterior_coches import rueda
    return rueda(R=radio,ancho=.209 if familiar else .198,r_llanta=.217 if familiar else .203,
                 tipo='doble' if familiar else 'cinco',nivel=detalle).trozos


@modelo('taxi-madrid','taxi-barcelona','taxi-sevilla','taxi-valencia','taxi-bilbao','taxi-malaga',lod=(13,43))
def taxi(o):
    with o.ctx(lam='taxi',celda='carroceria'):
        Turismo(o).montar()
