"""333.3 Prima de mercancías, basada en la reconstrucción de Alstom.

Las fotos de la 333.368 en Mollet, la 333.363 en Almería y la 333.325
sirven de guía para la posición de las ventanas, nervaduras, bocinas y
radiadores. El depósito y los ejes son estimaciones, sin planos de taller.
"""
from series.partes import *
from series.diesel import cerrar_locomotora

LARGO=22.33
EJE=4.604
EMPATE=3.82
R=.508
VENTILADORES=(4.763,6.657,17.184)
FUENTES=[
    'https://en.wikipedia.org/wiki/Renfe_Class_333',
    'https://commons.wikimedia.org/wiki/File:RN333-025.JPG',
    'https://commons.wikimedia.org/wiki/File:Mollet-StaRosa_071rr_26-03-2009.jpg',
    'https://commons.wikimedia.org/wiki/File:Renfe_333-363_Almer%C3%ADa.JPG',
]


def ficha_prima(vehiculos,rama,notas,referencias):
    from series.mercancias import rotulos_plataforma,cabina_blanca,techo_blanco
    t=ficha('s333','Serie 333.3 · Prima diésel con portacontenedores',vehiculos,rama,
            [('longitud de la locomotora','cabeza.largo',LARGO),
             ('anchura de la locomotora','cabeza.ancho',3.16),
             ('altura sobre la vía','cabeza.alto_fijo',4.307)],
            1668,0.,referencias=FUENTES+referencias,
            alias=('prima','3333','s3333'),notas=(
              'Se representa la 333.3 reconstruida por Alstom, de mercancías y dos bogies '
              'de tres ejes motores. Los valores del motor corresponden a su potencia bruta. '+notas))
    t.cab.update(ejes=54,vmax=120,vmax_remolcado=120,teu=36,plazas=0,
                 mercancias=True,diesel=True,acoplable=False,intercirculaciones=0,
                 tensiones=[],potencia=2460,motor='GM 16-645-E3',rodaje="Co′Co′")
    def ajustes(familia,epoca):
        return {'cabeza':dict(**(dict(extra=cabina_blanca,extra_techo=techo_blanco) if epoca=='antigua' else {}),z_techo=3.683,y_techo=3.62,y_faldon=1.317,y_bajos=1.268,
                       panel=(3.703,LARGO-3.703),y_panel1=3.397,y_panel0=1.247,
                       y_franja=1.519,grosor_franja=.189,frontal='plano',y_luna0=2.633,
                       y_luna1=3.583,y_frente=1.839,placa='333.368.9',sin_marca_cabina=True,
                       z_rotulo=LARGO/2,y_rotulo=2.746,alto_rotulo=.501,prima=True),
                'plataforma':dict(extra=rotulos_plataforma,fuerza_juntas=0,y_techo=3.719,y_faldon=.82)}
    return t,ajustes


def rodaje(t,nivel):
    """Dos bogies Co de tres ejes motores, cada eje gira por separado."""
    registrar_bogies(t,nivel,1668,R,EMPATE,'tractora',alto=1.011,muelles=0)
    if nivel=='lejano':
        return
    m=t.piezas['bogie-motor']
    # Motor central con su caja reductora hacia el extremo delantero.
    m.cilindro((-.478,.561,-.499),(.362,.561,-.499),.227,'gris_oscuro',13,bisel=.019)
    m.caja(.412,.537,-.219,.228,.411,.666,'gris_bogie',bisel=.047)
    d=Malla()
    x=1.136
    d.caja(x,.649,0,.191,.436,.416,'gris_bogie',bisel=.021)
    if nivel=='cerca':
        d.añadir(caja_grasa(0,R,x+.161,r=.153,fondo=.194))
        d.tubo([(x+.166,R,.029),(x+.174,.384,.251),(x+.114,.533,.479),
                (x+.091,.829,.622)],.014,'cable',6,blando=1)
        for s in (-1,1):
            # Suspensión primaria y muelles de la caja.
            d.caja(x,.33,s*.356,.219,.069,.358,'gris_bogie',bisel=.013)
            d.muelle(x,.376,.769,s*.339,.095,.023,4.2,'gris_oscuro',11,4)
            for i in (.735,.999):
                d.muelle(x,.869,1.249,s*i,.099,.022,5.1,'gris_oscuro',12,4)
            d.añadir(amortiguador((x+.132,.576,s*.676),(x+.132,1.164,s*.509),.033,'gris_bogie'))
            d.caja(x,.861,s*.849,.258,.115,.611,'gris_bogie',bisel=.027)
            d.caja(x,1.261,s*.849,.287,.089,.616,'gris_oscuro',bisel=.023)
            d.tubo([(x-.144,.456,s*.098),(x-.225,.386,s*.801),
                    (x-.324,.416,s*1.417)],.037,'acero_oscuro',6)
    m.añadir(d.simetrica())


def testero(v):
    c=v.piel
    m=v.malla
    luna=radios([(-1.112,2.633,.019),(1.112,2.633,.019),
                 (1.104,3.583,.023),(-1.104,3.583,.023)],4)
    marco_frontal(v,luna,junta=.042,limpia=((.082,2.458),(.186,2.782),
                                   ((.011,2.743),(.867,3.247)),82))
    if not v.lejano:
        c.abrir(rect(-.322,3.688,.322,4.038,.016,3),'frontal',
                material='gris_bogie',hundido=.052,orden=3)
    faro_alto(v,.133,3.86,.084)
    for x in (.994,1.228):
        v.faro(ovalo(x,1.548,.118,.118,15),lamparas=[(x,1.548,.081)] if x>1 else [],
               pilotos=[(x,1.548,.075)] if x<1 else [],hondo=.117,junta=.018)
    banda_lateral(v,[(1.656,2.614,.047),(2.447,2.614,.041),
                     (2.447,3.474,.049),(1.656,3.474,.048)])
    servicio(v,3.013,1.392,3.47,.755,ventana=False,radio=.084)
    if v.lejano:
        return
    m.caja(0,.965,.693,2.915,.553,.282,'gris_bogie',bisel=.037)
    m.añadir(topes_y_gancho(z=.539,y=1.033,ancho=.941,largo=.524,placa=(.571,.422)))
    m.añadir(quitapiedras([(0,.389),(.618,.404),(.983,.488),(1.354,.736)],
                          .173,.74,'gris_bogie',vuelo=.138))
    # Manguera de mando múltiple entre tomas de tres patillas.
    for x in (-.341,.341,-.036):
        p,n=c.en(abs(x),2.174,'frontal',np.sign(x),.027)
        m.caja(*p,.135,.166,.101,'rojo',bisel=.024)
        if v.cerca:
            m.cilindro(p+n*.027,p+n*.062,.049,'cable',8)
    m.tubo([(-.341,2.152,.386),(-.346,1.967,.332),(-.372,1.69,.303),
            (-.321,1.551,.292),(-.164,1.478,.295),(.049,1.489,.327),
            (.229,1.598,.343),(.327,1.824,.374),(.341,2.152,.382)],
           .031,'cable',7,blando=2)
    if not v.cerca:
        return
    c.junta([(1.586,2.558),(2.493,2.558),(2.493,3.512),(1.576,3.512)],ancho=.013)
    c.junta([(2.577,1.355),(2.577,3.518),(3.561,3.518),(3.561,1.362)],ancho=.012)
    c.junta([(1.397,3.691),(3.511,3.691),(3.688,3.71)],ancho=.023)
    c.junta([(-1.471,2.363),(1.471,2.363)],'frontal',ancho=.012)
    # Bocinas en sendos nichos y peldaños de acceso.
    c.abrir(ovalo(.776,3.861,.137,.129,12),'frontal',material='gris_claro',hundido=.079,orden=5)
    for lado in (-1,1):
        p,n=c.en(.776,3.861,'frontal',lado,-.061)
        m.cilindro(p,p+n*.074,.033,'gris_bogie',8,r2=.061)
        m.cilindro(p+n*.073,p+n*.076,.052,'negro',9)
        puntos=[c.en(x,y,'frontal',lado,k)[0] for x,y,k in
                ((.664,2.193,.006),(.702,2.193,.056),(1.296,2.193,.064),
                 (1.359,2.143,.055),(1.359,1.79,.059),(1.359,1.753,.002))]
        m.tubo(puntos,.017,'aluminio',7)
        for z in (2.718,3.321):
            m.caja(lado*1.376,.846,z,.087,.842,.066,'gris_bogie',bisel=.011)
        for y in (.477,.751,1.032):
            m.caja(lado*1.433,y,3.014,.197,.038,.651,'antideslizante',bisel=.011)
        m.caja(lado*1.309,.596,.492,.212,.048,.282,'antideslizante',bisel=.014)
        m.caja(lado*1.344,.831,.537,.073,.464,.206,'gris_bogie',bisel=.014)
        m.caja(lado*.644,1.218,.446,.411,.047,.288,'antideslizante',bisel=.008)
        for z in (3.647,8.269):
            m.caja(lado*1.578,1.434,z,.023,.174,.104,'gris_bogie',bisel=.012)
            m.cilindro((lado*1.574,1.434,z),(lado*1.617,1.434,z),.027,'acero',7)



def paneles(v):
    """Nervios de chapa visibles a contraluz, con la propia UV de pintura."""
    t=v.tren
    for lado in (-1,1):
        for y in np.linspace(1.658,3.319,12):
            # El perfil real es trapecial, con una banda plana entre nervios.
            a,b=3.882,LARGO-3.882
            perfil=[(1.556,-.026),(1.579,-.009),(1.579,.009),(1.556,.026)]
            p=[(x*lado,y+h,z) for x,h in perfil for z in (a,b)]
            uv=[t.atlas.uv(*t.atlas.costado(v.id,lado,z,yy)) for x,yy,z in p]
            # Separar las caras en las dos aristas para que cada normal
            # conserve la coordenada UV que le corresponde al pintar.
            f=np.array([(0,2,1),(2,3,1)])[:,::lado]
            for i in (0,2,4):
                xyz=np.array(p[i:i+4])
                n=np.cross(xyz[2]-xyz[0],xyz[1]-xyz[0])*lado
                normales=np.tile(n/np.linalg.norm(n),(4,1))
                v.malla.poner(xyz,f,'carroceria',uv=np.array(uv[i:i+4]),N=normales)


def turbina():
    """Ventilador axial. Las palas giran detrás de la rejilla protectora."""
    m=Malla()
    m.cilindro((0,-.021,0),(0,.021,0),.137,'acero_oscuro',16,bisel=.009)
    for i in range(9):
        a=i*(math.pi*2/9)
        x,z=math.cos(a),math.sin(a)
        # Chapa de pala helicoidal con pie y extremo de distinto calado.
        p=[(d*x-h*z,y,d*z+h*x) for d,y,h in ((.126,.013,-.024),(.674,.031,-.052),
              (.688,-.016,.134),(.172,-.021,.048))]
        m.cuadro(p,'gris_claro',doble=True)
    return m


def radiadores(v):
    """Dos ventiladores sobre los radiadores delanteros y uno bajo la cola."""
    m=v.malla
    for z in VENTILADORES:
        if v.lejano:
            m.caja(0,4.219,z,1.312,.121,1.312,'gris_bogie')
            continue
        m.cilindro((0,4.157,z),(0,4.187,z),.737,'negro',24)
        if not v.cerca:
            m.cilindro((0,4.178,z),(0,4.298,z),.713,'gris_bogie',16)
            continue
        m.torno([(.688,.002),(.692,.107),(.729,.112),(.741,.097),(.741,0)][::-1],
                'y',(0,4.182,z),'gris_bogie',36)
        v.poner_pieza('ventilador',z=z,y=4.231,rotor=1 if z<10 else -1)
        for a in range(0,180,18):
            m.caja(0,4.295,z,1.409,.014,.017,'gris_bogie',giro=(0,a,0))
        for r in (.19,.33,.495,.649):
            m.torno([(r-.007,.0),(r-.007,.012),(r+.007,.012),(r+.007,.0)][::-1],
                    'y',(0,4.295,z),'gris_bogie',28)
        m.cilindro((0,4.271,z),(0,4.295,z),.138,'gris_equipo',15)
        for a in np.arange(0,2*np.pi,np.pi/6):
            x=.719*math.cos(a)
            zp=z+.719*math.sin(a)
            m.cilindro((x,4.29,zp),(x,4.302,zp),.012,'acero',6)
    if v.cerca:
        v.tren.pieza('ventilador',turbina())
    if not v.lejano:
        for a,b in ((3.911,7.597),(7.667,10.663),(10.735,13.114),
                    (13.22,15.791),(15.874,18.423)):
            for s in (-1,1):
                m.caja(s*.814,4.173,(a+b)/2,.042,.044,b-a,'gris_equipo',bisel=.007)
            m.caja(0,4.171,a,1.649,.041,.045,'gris_bogie',bisel=.006)
        # Escape rectangular sobre el motor y admisión de la sala de máquinas.
        m.caja(0,4.197,11.331,.861,.086,.766,'gris_bogie',bisel=.018)
        m.caja(0,4.245,11.331,.661,.037,.532,'negro',bisel=.009)
        for s in (-1,1):
            m.caja(s*.334,4.259,11.331,.02,.081,.557,'acero_oscuro',bisel=.005)
            m.caja(0,4.259,11.331+s*.273,.658,.081,.019,'acero_oscuro',bisel=.004)
        m.añadir(caja_techo(14.947,1.67,1.485,.069,4.164,'gris_equipo',
                            rejas=2,nivel=v.nivel,bisel=.011))
        if v.cerca:
            m.rejilla((-.627,4.252,14.234),(1.254,0,0),(0,0,1.391),(0,1,0),12)
            for z in (2.945,LARGO-2.945):
                m.añadir(antena(z,4.157,'seta'))
                m.caja(0,4.188,z,1.362,.055,.861,'gris_claro',bisel=.013)


def deposito(v):
    m=v.malla
    z=LARGO*.5
    # Depósito central con cuna, protección inferior y dos bocas de llenado.
    m.prisma([(-.94,.331),(.94,.331),(1.174,.59),(1.174,1.081),
              (1.078,1.162),(-1.078,1.162),(-1.174,1.081),(-1.174,.59)],
             'z',z-2.916,z+2.916,'gris_bogie',bisel=.034)
    if v.lejano:
        return
    for s in (-1,1):
        m.caja(0,.935,z+s*3.395,1.873,.391,.723,'gris_bogie',bisel=.027)
        m.caja(s*1.193,.92,z-.635,.062,.371,.181,'negro',bisel=.011)
        m.cilindro((s*1.158,.921,z+.652),(s*1.293,1.031,z+.652),.074,'acero_oscuro',13)
        m.cilindro((s*1.293,1.031,z+.652),(s*1.32,1.053,z+.652),.08,'laton',12)
        if v.cerca:
            for d in (-2.61,-1.013,1.014,2.614):
                m.tubo([(s*1.115,1.18,z+d),(s*1.181,1.029,z+d),(s*1.181,.571,z+d),
                        (s*.952,.316,z+d),(0,.316,z+d)],.018,'gris_oscuro',6)
            m.cilindro((s*1.229,.781,z-.635),(s*1.229,1.041,z-.635),.016,'amarillo',7)
            m.tubo([(s*1.192,.692,z-2.816),(s*1.213,.616,z-2.827),
                    (s*1.194,.539,z-2.592),(s*1.058,.539,z-2.481)],.023,'cable',6)


def locomotora_prima(t,nivel):
    rodaje(t,nivel)
    v=t.vehiculo('cabeza')
    v.largo=LARGO/2
    morro=MorroPlano(3.676,perfil=[(.819,.691),(1.14,.529),(1.27,.477),
        (1.552,.466),(2.138,.46),(2.326,.467),(2.426,.511),(2.635,.632),
        (3.583,1.166),(3.927,1.372),(4.167,1.528)],
        vuelta=[(0,0),(.897,.009),(1.31,.019),(1.58,.116)],
        arista=[(.817,.057),(1.492,.071),(2.357,.081),(3.705,.101),(4.19,.115)])
    v.casco([(0,.861),(1.401,.861,.034),(1.58,1.211,.056),
             (1.58,1.302,.022),(1.561,1.373,.017),(1.561,3.481,.054),
             (1.154,4.054,.051),(.867,4.167,.052),(0,4.167)],morro,remate=(0.,0.))
    testero(v)
    bogies(v,[EJE],altura=1.276,holgura=.313)
    if not v.lejano:
        v.rejilla((3.917,3.602,5.641,3.968),laminas=8,hondo=.053)
        v.rejilla((5.821,3.602,7.484,3.968),laminas=8,hondo=.053)
        if v.cerca:
            v.piel.junta([(3.712,1.304),(3.712,3.461),(3.796,4.028)],ancho=.017)
            for z in (7.692,9.332):
                v.piel.junta([(z,3.566),(z,4.044)],ancho=.015)
            for z in np.arange(4.081,7.461,.296):
                for lado in (-1,1):
                    puntos=[v.piel.en(z,y,'lateral',lado,.015)[0] for y in (3.592,3.974)]
                    v.malla.cilindro(*puntos,.009,'acero_oscuro',5)
    cerrar_locomotora(v,LARGO,EJE,(1.163,3.253,1.833,2.527,3.765))
    for bogie in v.ficha['bogies']:
        bogie['ejes']=3
        if not v.lejano:
            v.rueda('eje-motor',bogie['z'],R)
    if v.cerca:
        paneles(v)
    deposito(v)
    radiadores(v)
    v.ficha['alto_fijo']=4.307

