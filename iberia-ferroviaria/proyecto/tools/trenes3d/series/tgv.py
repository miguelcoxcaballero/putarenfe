"""AVE serie 100 y rama TGV Duplex.

Cotas longitudinales entre ejes de acoplamiento. Los bogies de los ocho
remolques se reparten entre dos bogies extremos y siete bogies Jacobs.
"""
from series.partes import *


def morro(duplex):
    # La generación Duplex tiene el parabrisas corrido y una nariz más baja
    # y continua. El 100 lleva una arista lateral y dos lunas separadas.
    if duplex:
        return Morro(7.46,
            techo=[(0,1.142),(.026,1.263),(.129,1.407),(.39,1.609),
                   (.932,1.915),(1.514,2.218),(2.575,2.782),(3.742,3.376),
                   (4.248,3.547),(5.148,3.720),(6.172,3.934)],
            bajo=[(0,1.142),(.068,.92),(.21,.739),(.468,.611),(1.2,.512),(3.55,.47)],
            planta=[(0,0),(.023,.361),(.165,.783),(.613,1.047),(1.537,1.197),
                    (2.845,1.298),(4.132,1.371),(5.662,1.422)],
            cintura=[(0,1.142),(.972,1.263),(3.197,1.374),(5.794,1.687)],
            formas=[(0,2.18,2.6),(.476,2.31,3.21),(1.65,2.32,3.58),
                    (3.77,2.22,3.76),(5.37,2.41,3.42),(6.405,2.98,3.61)],tol=.003)
    return Morro(6.963,
        techo=[(0,1.107),(.031,1.293),(.129,1.455),(.315,1.578),(.815,1.792),
               (1.29,1.997),(2.17,2.379),(2.935,2.675),(3.091,2.744),
               (3.995,3.545),(4.327,3.701),(4.984,3.854),(6.014,3.97)],
        bajo=[(0,1.107),(.034,.952),(.148,.731),(.326,.626),(.816,.541),(2.386,.493)],
        planta=[(0,0),(.025,.354),(.078,.574),(.22,.824),(.694,1.027),
                (1.436,1.148),(2.423,1.257),(3.704,1.359),(5.358,1.401)],
        cintura=[(0,1.107),(.713,1.196),(2.356,1.412),(4.19,1.667)],
        formas=[(0,2.56,2.86),(.389,2.787,3.15),(1.521,2.826,3.311),
                (3.045,2.711,3.667),(4.24,2.934,4.145),(5.73,3.154,4.018)],tol=.003)


def cara_100(v):
    c=v.piel
    escudo(v,[(-1.04,2.917,.139),(-.773,3.511,.172),(.773,3.511,.172),
              (1.04,2.917,.139),(.968,2.667,.092),(-.968,2.667,.092)])
    # Dos hojas de parabrisas con brazo y escobilla independientes.
    luna=radios([(.055,2.75,.026),(.934,2.75,.039),(.826,3.407,.049),(.054,3.419,.033)],5)
    marco_frontal(v,luna,junta=.027)
    if v.cerca:
        for lado in (-1,1):
            v.limpia((.178,2.683),(.487,2.887),((.146,2.923),(.832,2.93)),73,lado=lado)
        c.abrir(rect(.084,2.584,.938,2.675,.019,3),'frontal',material='negro',hundido=.061)
        for x in np.linspace(.139,.867,5):
            c.abrir(rect(x-.012,2.57,x+.012,2.688),'frontal',material='gris_equipo',orden=12)
    banda_lateral(v,[(4.102,2.719,.071),(4.411,2.786,.076),(4.812,3.071,.102),
                      (4.873,3.411,.069),(4.418,3.401,.048)])
    v.faro(radios([(.209,1.627,.016),(.791,1.605,.101),(.854,1.801,.101),
                   (.783,1.873,.042),(.201,1.895,.014)],5),
           lamparas=[(.605,1.745,.089)],pilotos=[(.355,1.751,.062)],hondo=.117,junta=.012)
    if v.cerca:
        # Panal de ventilación sobre el panel central. Pequeñas bocas
        # superficiales con su orientación individual en el capó curvo.
        for lado in (-1,1):
            for x in (.035,.091,.147):
                for y in (1.652,1.719,1.786,1.853):
                    p,n=c.en(x,y,'frontal',lado,.002)
                    v.malla.cilindro(p,p+n*.006,.022,'negro',7)
        for lado in (-1,1):
            c.junta([(1.106,1.529),(1.322,1.906),(1.973,2.253),(2.764,2.552),
                     (3.756,2.914),(4.991,3.508)],ancho=.009,lados='izquierdo' if lado<0 else 'derecho')
        c.junta(rect(1.359,1.101,2.52,1.941,.16,5),ancho=.011,cerrada=True)
        for y in (1.335,1.676):
            c.abrir(rect(2.293,y-.013,2.396,y+.013,.011,4),material='negro',hundido=.014)
    cierre_morro(v,.705,1.503,.904,True,.106)
    return 3.021,5.535,1.873,2.484


def cara_duplex(v):
    c=v.piel
    escudo(v,[(-.894,2.734,.119),(-.699,3.387,.089),(0,3.48,.873),(.699,3.387,.089),
              (.894,2.734,.119),(.921,2.456,.09),(-.921,2.456,.09)])
    luna=radios([(-.817,2.692,.051),(.817,2.692,.051),(.631,3.329,.087),
                 (0,3.392,1.070),(-.631,3.329,.087)],6)
    marco_frontal(v,luna,junta=.036,limpia=((.047,2.638),(.326,2.883),
                       ((-.129,2.759),(.612,3.16)),-65))
    banda_lateral(v,[(3.755,2.636,.083),(4.862,2.781,.073),(5.103,3.102,.109),
                      (4.938,3.327,.09),(4.338,3.41,.076)])
    v.faro(radios([(.19,1.573,.018),(.675,1.521,.084),(.77,1.728,.044),(.212,1.807,.021)],5),
           lamparas=[(.392,1.683,.079)],pilotos=[(.59,1.635,.058)],hondo=.124,junta=.012)
    if v.cerca:
        for z in np.arange(2.621,3.711,.177):
            c.abrir([(z,2.184),(z+.091,2.214),(z+.231,2.496),(z+.163,2.483)],
                    material='gris_oscuro',hundido=.018)
        for x in (.092,.288,.484,.68):
            c.abrir(rect(x-.064,2.492,x+.064,2.593,.008,2),'frontal',material='negro',hundido=.025)
        c.junta([(1.901,1.137),(3.095,1.461),(4.371,2.024),(5.412,2.583),
                 (5.417,3.171),(4.993,3.534)],ancho=.009)
    cierre_morro(v,.701,1.42,.938,True,.074)
    return 2.789,5.823,1.822,2.462


def tractora(t,duplex):
    v=t.vehiculo('cabeza')
    c=v.casco(seccion(2.904 if duplex else 2.814,4.01,.471,1.038,.106,.64),
              morro(duplex))
    a,b,p,q=cara_duplex(v) if duplex else cara_100(v)
    puerta=6.428 if duplex else 5.921
    servicio(v,puerta,1.276,3.336,.742,False)
    l=v.largo
    bogies(v,[5.464,l-3.041],altura=1.124)
    bajos(v,7.764,l-5.347,.519,1.077,(1,4,7))
    if not v.lejano:
        v.malla.añadir(quitapiedras([(0,1.021),(.461,1.203),(.803,1.316),
                                   (1.028,1.751),(1.163,2.441)],.213,.673,'gris_bogie',vuelo=.089))
        c.junta([(puerta+.412,2.876),(l-.087,2.876)],ancho=.02)
        n=8
        paso=(l-puerta-.994)/n
        for i in range(n):
            z=puerta+.728+paso*i
            v.rejilla((z,3.325,z+paso-.077,3.773),laminas=8,hondo=.044)
            if v.cerca:
                c.junta([(z-.048,3.171),(z-.048,3.851)],ancho=.015)
                for k in range(2):
                    c.abrir(rect(z+.12+k*.91,3.098,z+.282+k*.91,3.153,.016,2),
                            material='gris_oscuro',hundido=.016)
        if v.cerca:
            for z in (puerta+.774,l-1.026):
                c.junta(rect(z,1.158,z+.467,2.358,.047,3),cerrada=True,ancho=.009)
            for y in (1.239,2.881,3.013):
                c.junta([(puerta+.649,y),(l-.044,y)],ancho=.012)
            for z in (6.778,8.094):
                v.malla.añadir(antena(z,3.992,'aleta' if z<7 else 'seta'))
    # Un captador por tensión en cada tractora. El conductor en servicio
    # queda aguas abajo de la marcha a 25 kV.
    v.pantografo(0,l-1.626,3.96,'dsa350',sentido=-1,alto_aislador=.112)
    v.pantografo(1,10.812,3.96,'dsa200',sentido=1,alto_aislador=.113)
    subestacion(v,l-1.626)
    subestacion(v,10.812,1)
    v.malla.añadir(caja_techo(15.581,3.227,1.791,.263,3.987,'gris_equipo',
                              rejas=2,ventiladores=2,nivel=v.nivel))
    if v.cerca:
        v.malla.añadir(linea_techo([(-.931,4.161,10.436),(-.931,4.161,l-2.127)],base=3.951))
    articular(v,t.suelo,t.techo,None)
    v.cerrar_casco()
    if not v.lejano:
        cabina(v,a,b,p,1.048,q,techo=3.451)
        if not duplex:
            capo(v,y=2.23,ancho=.887,nx=11 if v.cerca else 6,ny=6 if v.cerca else 4)


def ventanas_s100(v,bar):
    l=v.largo
    puerta=3.731 if v.id=='extremo' else 2.408
    yi,yf=1.913,2.733
    hojas(v,puerta,.868,1.019,3.178,(yi,yf))
    a,b=puerta+.869,l-.528
    n=8 if not bar else 5
    huecos=ventanas(v,a+.401,b-.541,yi,yf,n,.09,.133,.122)
    if bar:
        ventanas(v,a+.401,b-.541,2.917,3.27,n,.091,.133,.086)
    if v.id=='extremo':
        v.ventana(.469,2.601,yi,yf,.091)
    return puerta,a,b,(yi,yf),huecos


def interior_s100(v,geometria,bar):
    puerta,a,b,yv,huecos=geometria
    h,t=v.tren.suelo,v.tren.techo
    v.vestibulo(puerta-.897,a-.011,h,t,puerta_sala=(v.id!='extremo',True))
    if puerta>2.91:
        interior_viajeros(v,.158,puerta-.936,h,t,yv,[(.469,2.601)],'2+1',
                          maletero=False,vista=None,plazas=6)
    else:
        piso(v,0,puerta-.894,h,h,1.205)
    if bar:
        interior_viajeros(v,a,b,h,t,(yv[0],3.275),huecos,'sin',maletero=False,
                          vista='cafeteria',nombre='Cafetería')
        cafeteria(v,a,b,h,t)
    else:
        primera = v.id in ('preferente','extremo')
        interior_viajeros(v,a,b,h,t,yv,huecos,'2+1' if primera else '2+2',
                          paso=1.058 if primera else .921,mesas=((a+b)/2,),
                          plazas=38 if primera else 55,
                          asiento=.493 if primera else .465,
                          vista='preferente' if primera else 'salon',
                          nombre='Preferente' if primera else 'Salón')


def ventanas_duplex(v,bar):
    l=v.largo
    p=3.815 if v.id=='extremo' else 2.998
    a,b=p+.917,l-1.836
    hojas(v,p,.903,.512,2.687,(1.162,2.108),1,'recta',1)
    n=7
    ventanas_bajas=ventanas(v,a+.279,b-.342,1.087,1.769,n,.095,.173,.124)
    ventanas_altas=ventanas(v,a+.096,b-.174,2.879,3.562,n,.095,.173,.124)
    return p,a,b,ventanas_bajas,ventanas_altas


def interior_duplex(v,geometria,bar):
    p,a,b,vb,va=geometria
    l=v.largo
    # Dos niveles superpuestos. El embarque se hace por el piso inferior y
    # la intercirculación entre remolques se hace exclusivamente en el alto.
    s0,s1=.393,2.323
    v.vestibulo(p-.789,a-.014,.54,2.698,puerta_sala=(False,None))
    if v.cerca:
        for cam in v.ficha.get('interiores',()):
            if cam['id']=='vestibulo':
                cam.update(ojo=[.732,1.867,p-.375],mira=[-1.071,1.564,p+.212])
    n=36 if v.id=='extremo' else 34
    interior_viajeros(v,a+.355,b,s0,2.217,(1.087,1.769),vb,'2+2',
                      paso=.851,mesas=((a+b)/2,),maletero=False,asiento=.443,
                      nombre='Piso inferior',plazas=25 if bar else n)
    interior_viajeros(v,a,b+.067,s1,4.101,(2.879,3.562),va,'sin' if bar else '2+2',
                      paso=.862,maletero=False,asiento=.443,
                      vista='cafeteria' if bar else 'superior',
                      nombre='Cafetería' if bar else 'Piso superior',plazas=None if bar else n)
    if bar:
        cafeteria(v,a,b,s1,4.101)
    piso(v,a,a+.355,.54,s0,1.27)
    piso(v,.015,p-1.385,s1,s1,1.206)
    piso(v,b,l-.01,s1,s1,1.233)
    piso(v,p-1.385,a,s1,s1,.489)
    escalera(v,-.919,a+.185,a-2.266,.537,s1,.733)
    if v.cerca:
        for s in (-1,1):
            v.malla.caja(s*1.164,s1+.631,b+(l-b)/2,.202,1.284,l-b-.04,'tapizado:equipo')
        v.malla.caja(0,1.307,b+.024,2.716,1.843,.044,'tapizado:pared')


def remolque(t,vid,duplex):
    bar=vid=='cafeteria'
    v=t.vehiculo(vid)
    l=v.largo
    if duplex:
        perfil=[(0,.27),(1.153,.27,.112),(1.452,.545,.144),(1.452,2.432,1.837),
                (1.399,3.517,.516),(1.185,4.105,.298),(.823,4.316,.538),(0,4.32)]
    else:
        perfil=seccion(2.904,3.873,.478,1.095,.133,.647)
    v.casco(perfil)
    distribucion=ventanas_duplex(v,bar) if duplex else ventanas_s100(v,bar)
    # La suspensión común queda centrada en el hueco, incluido el último
    # coche girado. Se suprime sólo en el encuentro con la tractora de cola.
    if vid=='extremo':
        bogies(v,[3.137],nombre='jacobs',altura=1.081)
    else:
        liberar(v,.01,2.18,1.084)
    liberar(v,l-.01,2.18,1.084)
    bogies(v,[l+t.cab['separacion']/2],nombre='jacobs',compartido=True,altura=None)
    bajos(v,5.414 if vid=='extremo' else 2.313,l-2.362,.508,.865 if duplex else .998,(1,4,7))
    if duplex:
        if v.cerca:
            for z in np.linspace(.787,l-.787,7):
                v.piel.junta([(z,3.836),(z,4.248)],ancho=.008)
    else:
        v.malla.añadir(caja_techo(l/2,l-1.251,1.863,.133,3.84,'gris_equipo',
                                  rejas=4,ventiladores=3,nivel=v.nivel))
        if v.cerca:
            for s in (-1,1):
                v.malla.caja(s*.944,3.893,l/2,.016,.119,l-1.073,'carroceria:techo')
    articular(v,t.suelo,t.techo,'fin' if vid=='extremo' else 'ambos')
    v.cerrar_casco()
    if not v.lejano:
        if duplex:
            interior_duplex(v,distribucion,bar)
        else:
            interior_s100(v,distribucion,bar)


def montar(t,nivel):
    duplex=t.id=='ouigo'
    registrar_fuelle(t,nivel,t.suelo,t.techo,.915,7)
    registrar_bogies(t,nivel,1435,.46,3.,'tractora',motor=True)
    registrar_bogies(t,nivel,1435,.46,3.,'sobre','jacobs',False)
    tractora(t,duplex)
    for vid in t.datos:
        if vid!='cabeza':
            remolque(t,vid,duplex)


def definir(id_):
    duplex=id_=='ouigo'
    nombre='Malstom de dos pisos · OuiOui' if duplex else 'Serie 100 · AVE'
    sep=.534
    largo=200.19 if duplex else 200.15
    a,b,c=(22.15 if duplex else 22.13),21.845,18.7
    vehiculos=[dict(id='cabeza',largo=round(a-sep/2,3),cabina=True,paso=a),
               dict(id='extremo',largo=round(b-sep,3),paso=b),
               dict(id='remolque',largo=round(c-sep,3),paso=c),
               dict(id='cafeteria',largo=round(c-sep,3),paso=c,misma_lamina='remolque')]
    if not duplex:
        vehiculos.append(dict(id='preferente',largo=round(c-sep,3),paso=c,misma_lamina='remolque'))
    coches=['extremo','remolque','remolque','remolque','cafeteria',
            'remolque' if duplex else 'preferente','remolque' if duplex else 'preferente','extremo']
    formacion=[dict(vehiculo='cabeza',pantos=['abajo','abajo'])]
    for i,vid in enumerate(coches):
        formacion.append(dict(vehiculo=vid,girado=i>=4,sinRodal=i==7))
    formacion.append(dict(vehiculo='cabeza',girado=True,pantos=['arriba','abajo']))
    articulo='TGV_Duplex' if duplex else 'Serie_100_de_Renfe'
    ref='https://en.wikipedia.org/wiki/'+('TGV_2N2' if duplex else 'Renfe_Class_100')
    extras=[dict(que=que,modelo=r,real=k,fuente=ref) for que,r,k in (
        ('ancho de cabeza tractora','cabeza.ancho',2.904 if duplex else 2.814),
        ('paso de cabeza tractora','cabeza.paso',a),('paso de coche extremo','extremo.paso',b),
        ('paso de coche intermedio','remolque.paso',c),('ancho de remolque','remolque.ancho',2.904))]
    if duplex:
        extras.append(dict(que='altura de caja de los coches de dos pisos',
                           modelo='remolque.alto',real=4.32,fuente=ref))
    else:
        extras.append(dict(que='empate de bogie',modelo='cabeza.bogies.0.empate',real=3.,fuente=ref))
    nota=('La longitud de cada vehículo incluye el medio hueco de su acoplamiento. '
          'Los dos bogies extremos y los siete compartidos pertenecen a los ocho remolques. '
          'Diseño de cafetería inspirado en las fotografías de los coches bar.')
    t=ficha(id_,nombre,vehiculos,formacion,cotas(largo),1435,sep,articulo=articulo,
            notas=nota,referencias=(ref,),extras=extras,
            alias=('duplex','tgvduplex') if duplex else ('s101','s100f'))
    t.suelo=2.323 if duplex else 1.261
    t.techo=4.096 if duplex else 3.333
    t.cab.update(ejes=26,vmax=320 if duplex else 300,plazas=509 if duplex else 329,
                 tensiones=['25 kV CA'] if duplex else ['25 kV CA','3 kV CC'])
    libreas=('ouigo-antigua',) if duplex else ('ave-antigua','ave-nueva')
    def ajustes(familia,epoca):
        if duplex:
            return {'*':dict(y_faldon=.646,y_techo=3.82,y_bajos=.667),
                    'cabeza':dict(z_disco=6.152,y_disco0=1.014,y_disco1=3.341,
                         z_acanalado=7.186,y_acanalado0=1.291,y_acanalado1=2.821,
                         y_faldon=1.082,y_luna0=2.692,y_luna1=3.393,y_techo=3.337,
                         z_faldon=1.351,d_mascara=.915,y_frente=1.437),
                    'remolque':dict(y_rotulo=2.348,alto_rotulo=.553),
                    'extremo':dict(y_rotulo=2.348,alto_rotulo=.553)}
        return {'*':dict(y_faldon=1.011,y_techo=3.478,y_franja=1.077,grosor_franja=.135),
                'cabeza':dict(y_faldon=.891,y_techo=3.669,y_frente=2.205,
                            y_luna0=2.75,y_luna1=3.419,y_antifaz=2.645,capo=False,frente=False,
                            emblema_morro=(3.779,1.686),y_rotulo=2.083,z_rotulo=4.114,alto_rotulo=.229),
                'colores':dict(asiento='#B78A56',asiento2='#E5CFB1',suelo='#6E5140',equipo='#4B3642')}
    return t,montar,libreas,ajustes
