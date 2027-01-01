"""Tracción distribuida. Dos generaciones de Pendolino, CAF 120 y ETR 1000.

Además del parque real se modela el prototipo AV 2030 de la partida. Es una
propuesta visual propia y carece deliberadamente de una ficha de cotas reales.
"""
from series.partes import *


def pendolino(nuevo):
    if nuevo:
        # Cotas tomadas de vistas laterales reales: pendiente única desde la
        # compuerta hasta la cornisa y un labio inferior que casi roza la vía.
        return Morro(7.21,
            techo=[(0,1.02),(.03,1.205),(.1,1.375),(.25,1.525),(.5,1.655),(.82,1.825),(1.2,2.075),
                   (1.87,2.56),(2.5,2.985),(3.05,3.305),(3.5,3.515),(4.0,3.695),(4.75,3.875),(6.1,4.016)],
            bajo=[(0,1.02),(.04,.80),(.15,.60),(.42,.435),(1.2,.345),(3.2,.33),(4.8,.40)],
            planta=[(0,0),(.03,.41),(.12,.73),(.35,.975),(.8,1.13),(1.6,1.255),
                    (2.8,1.352),(4.2,1.415),(5.7,1.43)],
            cintura=[(0,1.02),(1.,1.14),(3.2,1.45),(5.8,1.85)],
            formas=[(0,2.3,2.7),(.6,2.45,3.),(1.8,2.3,3.1),(3.1,2.3,3.3),
                    (4.5,2.45,3.7),(5.8,2.65,4.2)],tol=.003)
    return Morro(6.552,
        techo=[(0,1.139),(.029,1.308),(.193,1.539),(.492,1.749),(1.038,2.071),
               (1.66,2.337),(2.116,2.531),(3.165,3.605),(3.454,3.791),
               (4.132,3.968),(5.271,4.071)],
        bajo=[(0,1.139),(.052,.899),(.228,.711),(.495,.613),(1.629,.518),(4.598,.433)],
        planta=[(0,0),(.033,.415),(.212,.831),(.612,1.108),(1.116,1.236),
                (2.476,1.331),(3.678,1.392),(5.306,1.425)],
        cintura=[(0,1.139),(.979,1.212),(2.518,1.542),(4.633,1.738)],
        formas=[(0,2.242,2.741),(.624,2.811,3.231),(2.063,2.749,3.803),
                (3.506,2.886,4.243),(5.952,3.221,4.731)],tol=.003)


def cara_104(v):
    c=v.piel
    escudo(v,[(-.912,2.408,.026),(.912,2.408,.026),(.736,3.498,.061),(-.736,3.498,.061)])
    marco_frontal(v,radios([(-.861,2.536,.047),(.861,2.536,.047),(.726,3.417,.035),
                         (-.726,3.417,.035)],6),junta=.039,
                   limpia=((.066,2.512),(-.348,2.905),((-.762,3.235),(.095,2.711)),81))
    c.ventana(radios([(-.305,3.548,.068),(.305,3.548,.068),(.226,3.774,.045),
                      (-.226,3.774,.045)],4),'frontal',vidrio='vidrio_claro',junta=.024)
    faro_alto(v,.086,3.644,.075)
    banda_lateral(v,[(2.119,2.294,.096),(3.411,2.257,.106),(4.111,2.375,.108),
                     (4.132,3.254,.096),(3.863,3.331,.117),(3.414,3.169,.108)])
    v.faro(radios([(.639,1.713,.069),(1.014,1.681,.136),(.964,2.048,.081),(.527,2.067,.084)],6),
           lamparas=[(.765,1.927,.095)],pilotos=[(.88,1.801,.061)],hondo=.144,junta=.018)
    cierre_morro(v,.693,1.531,.915,True,.135)
    if v.cerca:
        c.junta([(1.026,1.205),(1.613,1.782),(2.186,2.134),
                 (3.682,3.389),(4.223,3.609)],ancho=.013)
        c.junta(rect(4.566,1.477,5.031,2.554,.073,3),cerrada=True,ancho=.011)
    return 2.118,4.319,1.686,2.322


def cara_114(v):
    """Frente del Pendolino de segunda generación, según fotografías de la 114."""
    c=v.piel
    luna=radios([(-.62,2.43,.10),(.62,2.43,.10),(.735,2.95,.3),(.60,3.43,.09),
                 (-.60,3.43,.09),(-.735,2.95,.3)],5)
    marco_frontal(v,luna,junta=.03,limpia=((.06,2.36),(-.20,2.76),((-.42,3.02),(.10,2.50)),80))
    banda_lateral(v,[(4.00,2.475,.05),(5.76,2.52,.05),(6.06,3.345,.05),(5.86,3.345,.1),(5.0,3.06,.5)])
    # Foco superior tras su propia ventanilla trapezoidal.
    c.ventana(radios([(-.20,3.545,.04),(.20,3.545,.04),(.29,3.765,.05),
                      (-.29,3.765,.05)],4),'frontal',vidrio='vidrio_claro',junta=.02)
    v.faro(ovalo(.002,3.655,.105,.082,16 if v.cerca else 8),lamparas=[(.002,3.655,.058)],
           hondo=.07,lados='derecho',fondo='aluminio')
    # Óptica almendrada, tumbada en el hombro del morro.
    v.faro(radios([(1.50,1.545,.07),(1.72,1.475,.11),(2.34,1.70,.25),(2.66,1.955,.07),
                   (2.50,2.035,.09),(1.93,1.865,.25)],6),vista='lateral',
           lamparas=[(2.24,1.832,.072),(1.84,1.66,.05)],pilotos=[(1.66,1.575,.034)],
           fondo='aluminio',hondo=.11,junta=.014,vidrio='vidrio_claro')
    # Compuerta entera del morro, con la boca del enganche a la vista.
    if v.cerca:
        c.junta([(-1.0,1.565),(-.6,1.60),(0,1.612),(.6,1.60),(1.0,1.565)],'frontal',ancho=.013)
        c.junta([(.52,1.60),(1.28,1.50),(1.66,1.22),(1.72,.86),(1.50,.55),(.95,.43)],ancho=.014)
        franja_testero(v,[(.001,.84),(.001,1.60)],.009)
        c.abrir(radios([(-.20,.67,.02),(.06,.67,.02),(.06,.80,.05),(-.20,.80,.02)],3),'frontal',
                material='negro',hundido=.09,orden=9)
        # Tapas de la máscara: rejilla bajo la luna y trampilla de la punta.
        c.junta(rect(-.24,2.225,.24,2.325,.02,3),'frontal',ancho=.008,cerrada=True)
        for y in (2.25,2.275,2.30):
            c.junta([(-.20,y),(.20,y)],'frontal',ancho=.006)
        c.junta(radios([(-.19,1.885,.05),(.19,1.885,.05),(.235,1.985,.05),(-.235,1.985,.05)],4),
                'frontal',ancho=.008,cerrada=True)
        # Cortes del carenado en el costado y portezuela inclinada.
        c.junta([(4.06,2.43),(4.06,1.98),(4.06,.72)],ancho=.010)
        c.junta([(5.86,2.47),(5.05,1.18),(4.92,.92)],ancho=.012)
        c.junta([(2.92,.98),(3.94,1.12),(3.94,2.02),(2.98,1.66)],ancho=.010,cerrada=True)
    else:
        c.abrir(rect(-.20,.67,.06,.80,.02,2),'frontal',material='negro',hundido=0,orden=9)
    return 2.50,5.0,1.72,2.33


def morro_120():
    return Morro(5.827,
        techo=[(0,1.152),(.028,1.408),(.107,1.653),(.258,1.931),(.374,2.109),
               (.686,2.418),(1.222,2.963),(1.812,3.604),(2.103,3.876),
               (2.657,4.043),(3.855,4.088)],
        bajo=[(0,1.152),(.038,.909),(.118,.726),(.281,.541),(.673,.459),(2.556,.424)],
        planta=[(0,0),(.031,.507),(.103,.861),(.263,1.038),(.721,1.193),
                (1.459,1.302),(2.729,1.385),(4.246,1.432)],
        cintura=[(0,1.152),(.626,1.215),(1.693,1.53),(3.217,1.756)],
        formas=[(0,2.799,3.495),(.325,3.178,3.884),(1.815,3.551,3.844),
                (3.128,3.321,4.064),(4.769,3.825,4.521)],tol=.003)


def cara_120(v):
    c=v.piel
    # Panel gris atornillado bajo la luna, con las dos ópticas trapezoidales.
    escudo(v,[(-.90,2.285,.03),(-.84,1.955,.10),(.84,1.955,.10),(.90,2.285,.03)])
    luna=radios([(-.792,2.342,.021),(.792,2.342,.021),(.732,3.178,.026),(-.732,3.178,.026)],4)
    marco_frontal(v,luna,junta=.041,limpia=((.11,2.271),(-.233,2.722),((-.631,3.044),(.161,2.451)),75))
    v.faro(radios([(.485,2.035,.035),(.775,2.035,.05),(.845,2.215,.035),(.455,2.215,.03)],4),
           lamparas=[(.59,2.125,.07)],pilotos=[(.74,2.13,.036)],hondo=.12,
           junta=.010,fondo='gris_oscuro',vidrio='vidrio_claro')
    if v.cerca:
        for lado in (-1,1):
            for x,y in ((.05,2.255),(.38,2.255),(.72,2.255),(.07,1.985),(.40,1.985),(.74,1.99)):
                p,n=c.en(x,y,'frontal',lado,.001)
                v.malla.tornillos([p],n,.011,.004,'acero',7)
    escudo(v,[(-.791,3.471,.021),(.791,3.471,.021),(.728,3.703,.025),(-.728,3.703,.025)],'negro')
    faro_alto(v,.094,3.583,.081)
    banda_lateral(v,[(1.665,1.94,.03),(2.60,1.94,.03),(2.60,2.75,.03),(2.07,2.75,.03)])
    servicio(v,3.059,1.167,3.323,.785,True)
    if v.cerca:
        c.junta(radios([(-.802,.762,.168),(.802,.762,.168),(.748,1.578,.156),
                        (-.748,1.578,.156)],6),'frontal',cerrada=True,ancho=.021)
        c.junta(radios([(-1.073,.544,.238),(1.073,.544,.238),
                        (1.034,1.788,.185),(-1.034,1.788,.185)],5),'frontal',cerrada=True,ancho=.016)
        franja_testero(v,[(.003,.958),(.346,.958),(.67,.967)],.011)
        for lado in (-1,1):
            p,n=c.en(.195,.645,'frontal',lado,.013)
            v.malla.tubo([p,p+(.02*lado,-.053,-.037),p+(.023*lado,-.117,.009)],.014,'rojo',7)
        c.junta([(.592,.856),(.799,1.916),(1.395,2.502),(2.009,3.105),(2.817,3.775)],ancho=.014)
    return .852,3.383,1.419,2.168


def morro_yaire():
    """Perfil del ETR 1000 medido sobre fotografías laterales en Atocha.

    La línea superior sube casi recta desde el enganche hasta la cornisa: no hay
    pico de pato. Cotas en metros desde la punta."""
    return Morro(6.72,
        techo=[(0,.86),(.1,1.165),(.23,1.30),(.43,1.43),(1.05,1.77),(1.45,2.005),
               (2.,2.345),(2.8,2.83),(3.26,3.09),(3.93,3.41),(4.63,3.69),(5.47,3.9),(6.2,3.992)],
        bajo=[(0,.86),(.04,.60),(.15,.43),(.4,.30),(1.,.265),(3.,.275)],
        planta=[(0,0),(.03,.42),(.12,.73),(.3,.94),(.62,1.075),(1.25,1.205),
                (2.25,1.335),(3.5,1.42),(5.1,1.455)],
        cintura=[(0,.86),(.5,.95),(1.5,1.08),(3.3,1.36),(5.3,1.72)],
        formas=[(0,2.35,2.6),(.5,2.5,2.9),(1.8,2.3,3.1),(3.1,2.3,3.2),
                (4.3,2.42,3.5),(5.5,2.78,4.1)],tol=.003)


def cara_yaire(v):
    c=v.piel
    luna=radios([(-.47,2.27,.10),(.47,2.27,.10),(.70,3.08,.10),(.58,3.27,.12),
                 (-.58,3.27,.12),(-.70,3.08,.10)],5)
    marco_frontal(v,luna,junta=.03,limpia=((.20,2.18),(.40,2.52),((-.13,2.42),(.52,2.98)),-62))
    banda_lateral(v,[(4.40,2.39,.05),(5.02,2.45,.05),(5.06,3.07,.06),(4.44,2.99,.06)])
    # Foco redondo en la lengüeta negra que cuelga de la luna.
    v.faro(ovalo(.002,2.135,.125,.108,20),lamparas=[(.002,2.135,.074)],hondo=.09,
           lados='derecho',fondo='negro')
    # Ópticas rasgadas que suben por el costado, con guías de LED delante.
    v.faro(radios([(.64,1.385,.02),(.69,1.305,.03),(1.42,1.535,.2),(2.2,1.755,.05),
                   (2.05,1.925,.06),(1.6,1.80,.3)],6),vista='lateral',
           lamparas=[(1.965,1.785,.066),(1.62,1.69,.045)],fondo='negro',hondo=.10,junta=.016,vidrio='vidrio_oscuro')
    cierre_morro(v,.44,1.44,.90,False,.12)
    # Rejillas grises de la compuerta del acoplador.
    c.abrir(radios([(.21,.79,.03),(.60,.80,.04),(.69,.98,.03),(.24,.945,.03)],4),'frontal',
            material='gris_oscuro',hundido=.02,orden=8)
    if v.cerca:
        for i in range(4):
            z=.86+.105*i
            y=1.405+.033*i
            c.abrir([(z,y),(z+.035,y-.005),(z+.10,y+.085),(z+.066,y+.088)],
                    material='piloto',orden=10,hundido=.004)
        for i in range(5):
            y=.822+.03*i
            c.junta([(.25+.01*i,y),(.60+.014*i,y)],'frontal',ancho=.006,orden=9)
        # Cortes del carenado: capó, diagonal del costado y unión con la caja.
        c.junta([(2.02,2.27),(2.38,1.62),(2.70,1.0),(2.72,.40)],ancho=.022)
        c.junta([(2.70,1.0),(3.70,1.43),(4.89,1.97),(5.54,2.30),(6.45,2.69)],ancho=.018)
        c.junta([(6.50,2.70),(6.52,3.3),(6.56,3.82)],ancho=.016)
        c.junta([(1.44,1.50),(2.31,1.83),(2.50,1.37),(1.62,1.25)],ancho=.009,cerrada=True)
        for z,y in ((1.75,1.31),(2.38,1.42)):
            p,n=c.en(z,y,'lateral',1,.001)
            for lado in (-1,1):
                p,n=c.en(z,y,'lateral',lado,.001)
                v.malla.tornillos([p],n,.02,.005,'acero',9)
        # Faldón desmontable tras el corte, con su escalón y registros.
        c.junta([(2.72,.86),(6.9,.86)],ancho=.014)
        for z in (3.05,6.6):
            for lado in (-1,1):
                p,n=c.en(z,.66,'lateral',lado,.001)
                v.malla.tornillos([p],n,.026,.006,'acero',9)
    return 2.86,5.35,1.79,2.45


def acceso_maquinista(v,z=7.52):
    """Puerta estrecha del maquinista: hoja enrasada, tirador rojo y dos asideros."""
    if v.lejano:
        return
    c=v.piel
    y0,y1,w=1.20,3.10,.62
    c.junta(rect(z-w/2,y0,z+w/2,y1,.11,5),ancho=.014,cerrada=True)
    if not v.cerca:
        return
    c.junta(rect(z-w/2-.05,y0-.05,z+w/2+.05,y1+.05,.14,5),ancho=.008,cerrada=True)
    c.abrir(rect(z-w*.34,y0+.16,z-w*.08,y0+.60,.05,4),material='negro',hundido=.035,orden=8)
    c.abrir(rect(z-.28,.99,z+.28,1.13,.05,4),material='negro',hundido=.06,orden=8)
    for lado in (-1,1):
        p,n=c.en(z-w*.21,y0+.38,'lateral',lado)
        v.malla.añadir(tirador_puerta(p,n))
        for s in (-1,1):
            zz=z+s*(w/2+.13)
            q=[c.en(zz,y,'lateral',lado,a)[0] for y,a in ((1.06,0),(1.10,.05),(2.66,.05),(2.70,0))]
            v.malla.tubo(q,.017,'acero',8)


def morro_flecha(iryo):
    k=1 if iryo else 1.16
    return Morro(8.522*k,
        techo=[(0,1.012),(.053,1.21),(.278,1.449),(.816*k,1.621),
               (1.687*k,1.876),(2.86*k,2.284),(3.58*k,2.584),(4.646*k,3.321),
               (5.313*k,3.786),(5.924*k,3.968),(7.292*k,4.012)],
        bajo=[(0,1.012),(.051,.861),(.25,.622),(.837,.541),(1.731,.438),(4.336,.396)],
        planta=[(0,0),(.028,.363),(.163,.763),(.564,.962),(1.499*k,1.137),
                (3.271*k,1.276),(4.633*k,1.365),(6.836*k,1.437 if iryo else 1.526)],
        cintura=[(0,1.012),(1.782*k,1.095),(3.646*k,1.354),(5.822*k,1.751)],
        formas=[(0,2.267,2.596),(.591,2.432,2.809),(2.318*k,2.168,3.067),
                (3.918*k,2.327,3.167),(5.447*k,2.428,3.526),(6.81*k,2.786,4.122)],tol=.003)


def cara_flecha(v,iryo):
    c=v.piel
    k=1 if iryo else 1.16
    luna=radios([(-.728,2.671,.118),(.728,2.671,.118),(.693,3.467,.101),
                 (.386,3.669,.183),(-.386,3.669,.183),(-.693,3.467,.101)],5)
    marco_frontal(v,luna,junta=.04,limpia=((.076,2.601),(.401,2.973),
                       ((-.107,2.806),(.659,3.358)),-67))
    banda_lateral(v,[(4.714*k,2.572,.083),(5.441*k,2.451,.113),
                      (5.829*k,2.518,.085),(5.787*k,3.256,.07),(5.21*k,3.281,.104)])
    if iryo:
        c.ventana(ovalo(.002,2.422,.144,.147,16),'frontal',vidrio='vidrio_claro',
                  mat_junta='negro',junta=.063)
        v.faro(ovalo(.003,2.43,.101,.104,16),lamparas=[(.003,2.43,.079)],hondo=.096,lados='derecho')
    else:
        faro_alto(v,.089,3.781,.064)
    # Las ópticas del ETR se prolongan sobre los flancos de la caja.
    v.faro(radios([(.61,1.501,.061),(.853,1.519,.042),(1.041,2.122,.086),
                   (.937,2.25,.056),(.768,2.092,.043)],6),
           lamparas=[(.924,2.068,.064),(.826,1.818,.045)],
           pilotos=[(.746,1.662,.046)],fondo='negro',hondo=.108,junta=.014)
    cierre_morro(v,.681,1.463,.943,True,.125)
    if v.cerca:
        for i in range(3):
            y=1.654+.057*i
            x=.739+.024*i
            c.abrir([(x-.043,y),(x+.099,y+.021),(x+.099,y+.046),(x-.043,y+.025)],
                    'frontal',material='piloto' if iryo else 'faro',orden=10,hundido=.004)
        c.junta([(1.736*k,.833),(2.177*k,1.538),(3.513*k,1.943),
                 (4.677*k,2.313),(5.943*k,2.463)],ancho=.01)
        c.junta([(2.518*k,1.411),(4.518*k,2.012),(5.354*k,2.217),
                 (6.256*k,2.686),(6.812*k,3.424)],ancho=.009)
        for z in (4.389*k,5.487*k):
            c.abrir(rect(z-.085,1.421,z+.085,1.471,.015,3),material='gris_oscuro',hundido=.021)
    return (3.776 if iryo else 4.22)*k,6.113*k,1.803,2.482


# Longitud, anchura, altura total, longitud nominal de cabina, suelo,
# primer acceso de viajeros, primer bogie, número de coches y velocidad.
SERIES={
    's104': (107.10,2.92,4.200,27.421,1.261,8.527,5.447,4,250),
    's114': (107.90,2.92,4.123,27.718,1.269,7.236,5.452,4,250),
    's120': (106.96,2.92,4.230,27.545,1.242,9.151,4.536,4,250),
    'iryo': (202.,2.924,4.08,26.945,1.254,7.52,4.30,8,350),
    'av2030': (200.,3.15,4.02,27.214,1.019,9.357,7.918,8,350)
}

# Reparto físico estimado por coche a partir del aforo de cada versión.
# El 104 reserva el primer coche a preferente y cafetería. La misma
# función la cumplen los dos primeros vehículos del 120.
PLAZAS={
    's104':dict(cabeza=31,panto=73,cola=60),
    's114':dict(cabeza=52,panto=66),
    's120':dict(cabeza=37,primera=44,panto=82,cola=75),
    'iryo':dict(cabeza=53,panto=66,salon=66,preferente=49,cafeteria=0),
    'av2030':dict(cabeza=60,panto=90,salon=90,preferente=60,cafeteria=0),
}


def cobertura(v,con_panto,h):
    tipo=v.tren.id
    nivel=v.nivel
    largo=v.largo
    if con_panto:
        p=largo-2.147
        v.pantografo(0,p,v.alto-.045,'dsa350' if tipo in ('iryo','av2030') else 'faiveley_rojo',
                     sentido=-1,alto_aislador=.126)
        subestacion(v,p)
        if tipo=='s120':
            v.pantografo(1,2.119,v.alto-.045,'dsa200',sentido=1,alto_aislador=.122)
            subestacion(v,2.119,1)
    a=(8.35 if tipo=='av2030' else 6.881) if v.cabina else 5.703 if con_panto and tipo=='s120' else .449
    b=largo-5.597 if con_panto else largo-.486
    alt=max(.063,h-v.alto)
    an=1.814 if tipo in ('s104','s114') else 2.058
    if b-a>3.1:
        v.malla.añadir(caja_techo((a+b)/2,b-a,an,alt+.022,v.alto-.022,
                            'gris_equipo',rejas=3,ventiladores=4,nivel=nivel))
    if v.cerca:
        if v.cabina:
            v.malla.añadir(antena(a+.684,h-.026,'aleta'))
            v.malla.añadir(antena(a+2.314,h-.026,'seta'))
        if con_panto:
            v.malla.añadir(linea_techo([(-.712,h+.042,a+.661),(-.712,h+.042,b-.231)],base=h-.079))
        if tipo in ('s104','s114'):
            # Aireadores encajados en los hombros redondeados del Pendolino.
            for z in np.arange(a-.452,b-1.11,3.097):
                v.rejilla((z,3.531,z+1.064,3.827),laminas=6,hondo=.029)
                for k in (-1,1):
                    v.piel.junta([(z+.611+k*.689,3.427),(z+.611+k*.689,3.885)],ancho=.009)
    v.ficha['alto_fijo']=h


def salones(v):
    tipo=v.tren.id
    l=v.largo
    largo,w,alto,lc,suelo,puerta,b0,nc,vel=SERIES[tipo]
    yy=(1.847 if tipo=='av2030' else 1.925,2.765)
    if tipo=='iryo':
        yy=(1.865,2.635)
    p0=puerta if v.cabina else 1.559
    # Los cuatro coches del CAF llevan un acceso desplazado respecto al
    # centro. Los Pendolino y la rama italiana mantienen accesos extremos.
    p1=l-1.561
    centros=[p0] if tipo=='s120' else [p0,p1]
    if tipo=='s120' and not v.cabina:
        centros=[3.207,l-3.207]
    if tipo in ('s104','s114') and v.cabina:
        centros=[p0,l-1.697]
    if tipo=='iryo':
        # Accesos pegados al fuelle, fuera de los bogies. El coche extremo
        # solo lleva viajeros por la cola.
        centros=[l-1.02] if v.cabina else [1.02,l-1.02]
        if v.cabina:
            acceso_maquinista(v)
    for z in centros:
        hojas(v,z,.907 if tipo!='av2030' else 1.083,suelo-.158,3.249,yy,
              1,'recta',1 if z<l/2 else -1)
    ini=(3.657 if tipo=='s120' else 4.431 if tipo=='s104' else 5.332 if tipo=='s114'
         else 8.25 if tipo=='iryo' else 7.24) if v.cabina else .068
    div=[ini]
    for z in centros:
        div.extend((z-.847,z+.847))
    div.append(l-.079)
    salas=[]
    for i,(a,b) in enumerate(zip(div[::2],div[1::2])):
        if b-a<.569:
            continue
        x=a+.294 if i else a+.497
        y=b-.343
        if tipo=='s120' and i==0 and v.cabina:
            x=a+.030
        n=max(1,round((y-x)/(1.89 if tipo=='iryo' else 1.695 if tipo!='s120' else 1.982)))
        huecos=ventanas(v,x,y,*yy,n,marco=.063,hueco=.42 if tipo=='iryo' else .074,radio=.124 if tipo=='s104' else .085,
                         corrida=tipo in ('s120','av2030'))
        salas.append((a,b,huecos))
    return centros,ini,salas,yy


def interior(v,eq,puesto):
    tipo=v.tren.id
    f=SERIES[tipo][4]
    te=3.347 if tipo!='av2030' else 3.217
    centros,ini,salas,yy=eq
    if v.cabina:
        a,b,p,q=puesto
        cabina(v,a,b,p,1.004,q,techo=3.497)
        piso(v,b,ini,p,f,1.026)
    for z in centros:
        v.vestibulo(z-.845,z+.845,f,te,puerta_sala=(True,True))
    plazas=PLAZAS[tipo][v.id]
    v.ficha['plazas']=plazas
    zonas=[]
    for i,(a,b,huecos) in enumerate(salas):
        if b-a<1.26:
            piso(v,a,b,f,f,1.117)
            continue
        if tipo=='s104' and v.id=='cabeza' and b-a>11.8:
            fin=a+4.993
            zonas.append((a,fin,[(x,min(y,fin)) for x,y in huecos if x<fin],True))
            huecos=[(max(x,fin),y) for x,y in huecos if y>fin]
            a=fin
        es_bar=v.id=='cafeteria' or (tipo=='s120' and v.id=='cabeza' and i==0)
        zonas.append((a,b,huecos,es_bar))
    pesos=np.array([0 if bar else b-a for a,b,_,bar in zonas])
    total=max(.01,sum(pesos))
    filas=np.diff(np.r_[0,np.rint(np.cumsum(pesos)*plazas/total)]).astype(int)
    for (a,b,huecos,bar),n in zip(zonas,filas):
        primera=v.id in ('primera','preferente') or (tipo in ('s104','s120') and v.id=='cabeza')
        prop='2+1' if primera else '3+2' if tipo=='av2030' else '2+2'
        if bar:
            prop='sin'
        interior_viajeros(v,a,b,f,te,yy,huecos,prop,plazas=int(n),
                paso=.946 if tipo=='iryo' else .894,asiento=.448 if tipo=='av2030' else .472,
                mesas=() if b-a<7.53 or bar else ((a+b)/2,),
                maletero=not bar,vista='cafeteria' if bar else 'preferente' if primera else 'salon',
                nombre='Cafetería' if bar else 'Preferente' if primera else 'Salón')
        if bar:
            cafeteria(v,a,b,f,te)
    if v.cerca:
        assert sum(i['pieza'].startswith('butaca-') for i in v.instancias)==plazas


def coche(t,vid):
    v=t.vehiculo(vid)
    tipo=t.id
    largo,w,h,lc,suelo,puerta,b0,nc,vel=SERIES[tipo]
    mor=None
    puesto=None
    l=v.largo
    if v.cabina:
        if tipo=='s120':
            mor=morro_120()
        elif tipo in ('s104','s114'):
            mor=pendolino(tipo=='s114')
        else:
            mor=morro_yaire() if tipo=='iryo' else morro_flecha(False)
    alto=dict(s104=4.101,s114=4.036,s120=4.101,iryo=4.017,av2030=4.014)[tipo]
    v.casco(seccion(w,alto,.427 if tipo!='iryo' else .285,1.065,.129,.791 if tipo!='s120' else .56),mor)
    if v.cabina:
        puesto=(cara_120(v) if tipo=='s120' else cara_114(v) if tipo=='s114' else
               cara_104(v) if tipo=='s104' else cara_yaire(v) if tipo=='iryo' else cara_flecha(v,False))
    eq=salones(v)
    a=b0 if v.cabina else 3.102
    b=l-3.102
    bogies(v,[a,b],altura=.996 if tipo=='av2030' else .76 if tipo=='iryo' else 1.112)
    bajos(v,a+2.115,b-2.115,.473,.926 if tipo=='av2030' else 1.008,(0,3,7))
    cobertura(v,vid in ('panto','primera'),h)
    if v.cabina and not v.lejano:
        if tipo!='s114': v.malla.añadir(quitapiedras([(0,.976),(.69,1.08),(.997,1.305),(1.13,1.976)] if tipo!='iryo'
                                   else [(0,.80),(.45,.90),(.74,1.15),(.86,1.7)],
                                   .23 if tipo!='iryo' else .15,.718 if tipo!='iryo' else .36,'gris_oscuro',vuelo=.079))
    articular(v,suelo,3.349,'fin' if v.cabina else 'ambos')
    v.cerrar_casco()
    if not v.lejano:
        if v.cabina and tipo!='s120':
            capo(v,y=1.66 if tipo=='iryo' else 1.715 if tipo=='s114' else 2.151 if tipo!='s104' else 2.106,ancho=.70 if tipo=='iryo' else .487,
                 nx=11 if v.cerca else 5,ny=6 if v.cerca else 3)
        interior(v,eq,puesto)


def montar(t,nivel):
    registrar_fuelle(t,nivel,SERIES[t.id][4],3.349,1.026,6)
    registrar_bogies(t,nivel,1435,.448 if t.id!='s120' else .457,2.679,
                     'cuna' if t.id in ('s104','s114') else 'sobre',motor=True)
    for vid in t.datos:
        coche(t,vid)


def definir(id_):
    largo,w,h,lc,suelo,puerta,b0,nc,vel=SERIES[id_]
    ficticio=id_=='av2030'
    bi=id_=='s120'
    nombre={'s104':'Serie 104 · Avant','s114':'Serie 114 · Avant',
            's120':'Serie 120 · CAF','iryo':'ETR 1000 · Caracol Rossa','av2030':'AV 2030 · Concepto'}[id_]
    sep=.526
    l=round((largo-2*lc)/(nc-2)-sep,3)
    vehiculos=[dict(id='cabeza',largo=round(lc-sep/2,3),cabina=True),dict(id='panto',largo=l)]
    if bi or id_=='s104':
        vehiculos.append(dict(id='cola',largo=round(lc-sep/2,3),cabina=True,misma_lamina='cabeza'))
    if bi:
        vehiculos.append(dict(id='primera',largo=l,misma_lamina='panto'))
    if nc==8:
        vehiculos.extend([dict(id='salon',largo=l),dict(id='cafeteria',largo=l,misma_lamina='salon'),
                          dict(id='preferente',largo=l,misma_lamina='salon')])
    formado=[dict(vehiculo='cabeza'),dict(vehiculo='primera' if bi else 'panto',pantos=['abajo','abajo'] if bi else ['abajo'])]
    if nc==8:
        formado.extend(dict(vehiculo=vid,girado=i>1) for i,vid in enumerate(
                       ('salon','salon','cafeteria','preferente')))
    formado+=[dict(vehiculo='panto',girado=True,pantos=['arriba','abajo'] if bi else ['arriba']),
              dict(vehiculo='cola' if bi or id_=='s104' else 'cabeza',girado=True)]
    cot=cotas(largo,w)
    cot.append(('altura fija sobre el carril','cabeza.alto_fijo',h))
    if ficticio:
        t=Tren(id_,nombre,vehiculos,formado,alias=['av2030','future'],separacion=sep,
               notas='Diseño ficticio sugerido por la fotografía conceptual de la partida. Sin cotas de un tren real.')
        t.cab.update(ancho_via=1435,concepto=True)
    else:
        t=ficha(id_,nombre,vehiculos,formado,cot,1435,sep,
                articulo='Frecciarossa_1000' if id_=='iryo' else None,
                alias=('etr1000','frecciarossa','s109') if id_=='iryo' else ('s121',) if bi else (),
                notas='La altura del equipo fijo se modela con carenas, ventilación y cubierta. '
                      'Los dos bogies de cada coche comparten geometría, sin distinguir ejes motores y portadores.')
    t.cab.update(vmax=vel,ejes=4*nc,tensiones=['25 kV CA','3 kV CC'] if bi else ['25 kV CA'],
                 plazas=sum(PLAZAS[id_][c['vehiculo']] for c in formado))
    if bi:
        libreas=('alvia-antigua','intercity-antigua','intercity-nueva','avant-antigua','avant-nueva')
    elif id_=='iryo':
        libreas=('iryo-antigua','ave-antigua','ave-nueva')
    elif ficticio:
        libreas=('ave-antigua','ave-nueva')
    else:
        libreas=('avant-antigua','avant-nueva')
    def ajustes(familia,epoca):
        cab=dict(y_luna0=2.519,y_luna1=3.419,y_antifaz=2.376,
                 y_frente=2.126,z_rotulo=5.884,y_rotulo=2.163,
                 emblema_morro=(3.836,1.719),capo=False,frente=False,
                 z_capo=1.446 if id_=='s104' else 1.55,
                 alto_capo=.228,z_faldon=1.309)
        if id_=='s120':
            cab.update(y_luna0=2.342,y_luna1=3.178,y_antifaz=1.935,
                       z_rotulo=5.792,y_rotulo=1.664,y_frente=1.335,capo=False,frente=True,trampilla=True,alto_frente=.185,
                       banda_larga=(1.70,3.72,1.895,2.795),
                       mascara=[(.20,9),(.20,2.05),(.36,2.02),(.70,2.30),(1.25,2.86),(1.80,3.38),
                                (2.35,3.60),(3.0,3.66),(3.6,3.62),(3.9,9)],
                       emblema_morro=(1.692,1.428))
        if id_=='s114':
            # Máscara oscura de la punta al techo y raya morada que la acompaña.
            cab.update(y_luna0=2.43,y_luna1=3.43,z_capo=.66,alto_capo=.17,
                       y_frente=1.70,z_rotulo=8.967,y_rotulo=2.141,y_franja_morro=.80,
                       mascara=[(.80,9),(.80,1.83),(1.15,1.955),(1.7,2.105),(2.3,2.295),(3.3,2.68),
                                (4.3,3.035),(5.3,3.34),(6.2,3.50),(6.62,3.53),(6.86,3.75),(6.95,9)],
                       arco_morro=[(6.35,3.43),(5.4,3.19),(4.3,2.70),(3.4,2.235),(2.85,1.955),(2.4,1.68),
                                   (1.8,1.415),(1.2,1.30),(.6,1.245),(0,1.235)])
        if id_ in ('iryo','av2030'):
            cab.update(y_luna0=2.671,y_luna1=3.669,y_antifaz=2.478,emblema_morro=(5.132,1.773),
                       z_capo=2.542,y_frente=1.967,y_rotulo=1.972,z_rotulo=6.821,alto_capo=.291)
        return {'*':dict(y_faldon=.941,y_techo=3.521,y_franja=1.19 if id_=='s114' else 1.082,
                         grosor_franja=.105 if id_=='s114' else .15),
                'cabeza':cab}
    return t,montar,libreas,ajustes
