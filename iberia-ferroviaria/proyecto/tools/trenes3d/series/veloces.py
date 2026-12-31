"""Tracción distribuida. Dos generaciones de Pendolino, CAF 120 y ETR 1000.

Además del parque real se modela el prototipo AV 2030 de la partida. Es una
propuesta visual propia y carece deliberadamente de una ficha de cotas reales.
"""
from series.partes import *


def pendolino(nuevo):
    if nuevo:
        return Morro(7.21,
            techo=[(0,1.128),(.031,1.268),(.176,1.477),(.598,1.711),(1.485,2.053),
                   (2.141,2.302),(2.692,2.603),(3.523,3.257),(3.941,3.627),
                   (4.356,3.888),(4.829,3.957),(5.958,4.016)],
            bajo=[(0,1.128),(.039,.961),(.163,.782),(.522,.627),(1.571,.526),(4.788,.429)],
            planta=[(0,0),(.026,.371),(.18,.751),(.514,.984),(1.273,1.137),
                    (2.565,1.267),(3.713,1.342),(5.607,1.415)],
            cintura=[(0,1.128),(.982,1.219),(3.174,1.525),(5.831,1.905)],
            formas=[(0,2.21,2.677),(.598,2.414,2.965),(2.336,2.523,3.155),
                    (3.694,2.398,3.524),(5.596,2.572,4.168)],tol=.003)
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
    c=v.piel
    luna=radios([(-.77,2.566,.081),(.77,2.566,.081),(.694,3.298,.07),
                 (.486,3.469,.155),(-.486,3.469,.155),(-.694,3.298,.07)],5)
    marco_frontal(v,luna,junta=.043,limpia=((.047,2.628),(-.233,3.011),((-.605,3.251),(.141,2.747)),82))
    banda_lateral(v,[(3.189,2.354,.059),(4.226,2.228,.134),(5.807,2.458,.098),
                     (5.996,3.227,.067),(5.426,3.114,.057),(4.306,2.823,.094)])
    c.ventana(radios([(-.313,3.599,.053),(.313,3.599,.053),(.212,3.819,.056),
                      (-.212,3.819,.056)],4),'frontal',vidrio='vidrio_claro',junta=.024)
    faro_alto(v,.084,3.685,.065)
    # La óptica se alarga por el hombro del morro hacia la luneta lateral.
    v.faro(radios([(.587,1.625,.064),(.907,1.693,.096),(1.044,2.177,.095),
                   (.936,2.268,.091),(.774,2.107,.046)],5),
           lamparas=[(.914,2.049,.075),(.786,1.827,.041)],
           pilotos=[(.736,1.758,.05)],hondo=.132,junta=.014)
    cierre_morro(v,.659,1.612,.935,True,.146)
    if v.cerca:
        c.junta([(1.602,1.158),(2.153,1.611),(2.763,2.014),
                 (3.336,2.228),(4.036,2.29)],ancho=.01)
        c.junta(rect(3.267,1.238,4.439,1.833,.067,3),cerrada=True,ancho=.009)
    return 2.816,5.182,1.753,2.377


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
    escudo(v,[(-.917,2.219,.173),(-.686,1.952,.231),(.686,1.952,.231),
              (.917,2.219,.173),(.811,3.267,.034),(-.811,3.267,.034)])
    luna=radios([(-.792,2.342,.021),(.792,2.342,.021),(.732,3.178,.026),(-.732,3.178,.026)],4)
    marco_frontal(v,luna,junta=.041,limpia=((.11,2.271),(-.233,2.722),((-.631,3.044),(.161,2.451)),75))
    v.faro(ovalo(.554,2.149,.142,.126,22 if v.cerca else 8),
           lamparas=[(.541,2.156,.084)],pilotos=[(.643,2.126,.034)],hondo=.133,
           junta=.008,fondo='negro')
    escudo(v,[(-.791,3.471,.021),(.791,3.471,.021),(.728,3.703,.025),(-.728,3.703,.025)])
    faro_alto(v,.094,3.583,.081)
    banda_lateral(v,[(1.709,2.016,.031),(2.56,2.016,.031),(2.56,2.881,.05),
                     (2.155,2.913,.033)])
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
    return 3.776*k,6.113*k,1.803,2.482


# Longitud, anchura, altura total, longitud nominal de cabina, suelo,
# primer acceso de viajeros, primer bogie, número de coches y velocidad.
SERIES={
    's104': (107.10,2.92,4.200,27.421,1.261,8.527,5.447,4,250),
    's114': (107.90,2.92,4.123,27.718,1.269,7.236,5.901,4,250),
    's120': (106.96,2.92,4.230,27.545,1.242,9.151,4.536,4,250),
    'iryo': (202.,2.924,4.08,26.945,1.254,7.902,6.387,8,350),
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
    a=6.881 if v.cabina else 5.703 if con_panto and tipo=='s120' else .449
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
    yy=(1.847 if tipo=='av2030' else 1.925,2.765 if tipo!='iryo' else 2.817)
    p0=puerta if v.cabina else 1.559
    # Los cuatro coches del CAF llevan un acceso desplazado respecto al
    # centro. Los Pendolino y la rama italiana mantienen accesos extremos.
    p1=l-1.561
    centros=[p0] if tipo=='s120' else [p0,p1]
    if tipo=='s120' and not v.cabina:
        centros=[3.207,l-3.207]
    if tipo in ('s104','s114') and v.cabina:
        centros=[p0,l-1.697]
    for z in centros:
        hojas(v,z,.907 if tipo!='av2030' else 1.083,suelo-.158,3.249,yy,
              1,'larga' if tipo in ('iryo','av2030') else 'recta',1 if z<l/2 else -1)
    ini=(3.657 if tipo=='s120' else 4.431 if tipo=='s104' else 5.332 if tipo=='s114'
         else 6.189 if tipo=='iryo' else 7.24) if v.cabina else .068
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
        n=max(1,round((y-x)/(1.695 if tipo!='s120' else 1.982)))
        huecos=ventanas(v,x,y,*yy,n,marco=.063,hueco=.074,radio=.124 if tipo=='s104' else .085,
                         corrida=tipo in ('iryo','s120','av2030'))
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
            mor=morro_flecha(tipo=='iryo')
    alto=dict(s104=4.101,s114=4.036,s120=4.101,iryo=4.017,av2030=4.014)[tipo]
    v.casco(seccion(w,alto,.427,1.065,.129,.791 if tipo!='s120' else .56),mor)
    if v.cabina:
        puesto=(cara_120(v) if tipo=='s120' else cara_114(v) if tipo=='s114' else
               cara_104(v) if tipo=='s104' else cara_flecha(v,tipo=='iryo'))
    eq=salones(v)
    a=b0 if v.cabina else 3.102
    b=l-3.102
    bogies(v,[a,b],altura=.996 if tipo=='av2030' else 1.112)
    bajos(v,a+2.115,b-2.115,.473,.926 if tipo=='av2030' else 1.008,(0,3,7))
    cobertura(v,vid in ('panto','primera'),h)
    if v.cabina and not v.lejano:
        v.malla.añadir(quitapiedras([(0,.976),(.69,1.08),(.997,1.305),(1.13,1.976)],
                                   .23,.718,'gris_oscuro',vuelo=.079))
    articular(v,suelo,3.349,'fin' if v.cabina else 'ambos')
    v.cerrar_casco()
    if not v.lejano:
        if v.cabina and tipo!='s120':
            capo(v,y=2.151 if tipo!='s104' else 2.106,ancho=.487,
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
            's120':'Serie 120 · CAF','iryo':'Frecciarrosa · YaIré','av2030':'AV 2030 · Concepto'}[id_]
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
        libreas=('iryo-antigua',)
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
                       z_rotulo=5.792,y_rotulo=1.664,y_frente=1.335,capo=False,frente=True,trampilla=True,
                       emblema_morro=(1.692,1.428))
        if id_=='s114':
            cab.update(y_luna0=2.566,y_luna1=3.469,y_antifaz=2.258,z_capo=1.709,
                       y_frente=1.959,z_rotulo=8.967,y_rotulo=2.141)
        if id_ in ('iryo','av2030'):
            cab.update(y_luna0=2.671,y_luna1=3.669,y_antifaz=2.478,emblema_morro=(5.132,1.773),
                       z_capo=2.542,y_frente=1.967,y_rotulo=1.972,z_rotulo=6.821,alto_capo=.291)
        return {'*':dict(y_faldon=.941,y_techo=3.521,y_franja=1.082,grosor_franja=.15),
                'cabeza':cab}
    return t,montar,libreas,ajustes
