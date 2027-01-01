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
            techo=[(0,1.10),(.05,1.315),(.14,1.475),(.27,1.625),(.7,1.93),(1.13,2.185),
                   (1.55,2.45),(2.2,2.84),(2.7,3.10),(3.3,3.325),(3.8,3.48),(4.5,3.69),
                   (5.2,3.845),(6.3,3.965)],
            bajo=[(0,1.10),(.03,.93),(.13,.76),(.43,.63),(1.1,.53),(3.2,.48)],
            planta=[(0,0),(.03,.42),(.14,.77),(.42,1.0),(.95,1.14),(1.7,1.24),
                    (2.9,1.335),(4.3,1.40),(5.7,1.435)],
            cintura=[(0,1.10),(.8,1.25),(2.2,1.42),(4.,1.6),(5.8,1.75)],
            formas=[(0,2.2,2.5),(.45,2.32,3.0),(1.65,2.34,3.5),
                    (3.6,2.34,3.7),(5.3,2.5,3.5),(6.4,3.0,3.6)],tol=.003)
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
    """Frente del Euroduplex según fotografías en Chamartín, Albacete y Santa Justa."""
    c=v.piel
    luna=radios([(-.70,2.52,.09),(.70,2.52,.09),(.60,3.19,.10),(-.60,3.19,.10)],6)
    marco_frontal(v,luna,junta=.034,limpia=((.05,2.44),(.30,2.70),((-.15,2.62),(.52,3.06)),-62))
    # Ventanilla pentagonal del maquinista, dentro del disco rosa.
    banda_lateral(v,[(3.56,2.72,.07),(3.80,2.50,.09),(4.22,2.60,.05),(4.22,2.92,.05),(4.12,2.94,.05)])
    # Ópticas a los lados de la rejilla central, justo sobre la compuerta.
    v.faro(radios([(.37,1.735,.02),(.80,1.655,.05),(.945,1.80,.06),(.84,1.905,.05),(.40,1.90,.02)],5),
           lamparas=[(.72,1.785,.067)],pilotos=[(.50,1.815,.045)],hondo=.11,junta=.012)
    c.abrir(rect(.012,1.745,.345,1.885,.015,2),'frontal',material='negro',hundido=.03,orden=7)
    if v.cerca:
        for k in range(6):
            x=.04+.054*k
            c.junta([(x,1.76),(x,1.875)],'frontal',ancho=.013,material='gris_oscuro',orden=8)
        # Registros bajo la luna, cono del morro y corte de la cabina.
        for x in (.14,.40):
            c.junta(rect(x-.10,2.30,x+.10,2.36,.02,3),'frontal',ancho=.007,cerrada=True)
        c.junta([(.84,2.01),(.80,1.75),(.77,1.2),(.80,.62)],ancho=.014)
        c.junta([(4.53,3.55),(4.50,2.4),(4.50,1.02)],ancho=.016)
        c.junta([(1.15,1.84),(1.83,2.13),(1.90,2.05),(1.82,1.28),(1.14,1.30)],ancho=.011,cerrada=True)
        c.junta(rect(1.97,1.31,2.27,1.60,.04,4),ancho=.011,cerrada=True)
        for z,y in ((1.28,1.72),(1.28,1.42)):
            c.abrir(rect(z-.055,y-.012,z+.055,y+.012,.005,2),material='negro',hundido=.012)
        for z in (.96,2.46):
            c.junta(rect(z-.035,1.52,z+.035,1.76,.03,4),ancho=.007,cerrada=True)
        for z in np.linspace(5.02,6.3,2):
            c.junta([(z-.28,3.43),(z+.28,3.48)],ancho=.007)
    cierre_morro(v,.66,1.60,.80,True,.17)
    return 2.38,5.2,1.83,2.47


def tractora(t,duplex):
    v=t.vehiculo('cabeza')
    c=v.casco(seccion(2.904 if duplex else 2.814,4.01,.471,1.038,.106,.64),
              morro(duplex))
    a,b,p,q=cara_duplex(v) if duplex else cara_100(v)
    puerta=5.72 if duplex else 5.921
    servicio(v,puerta,1.276,3.336,.742,False)
    l=v.largo
    bogies(v,[5.18 if duplex else 5.464,l-3.041],altura=1.124)
    bajos(v,7.764,l-5.347,.519,1.077,(1,4,7))
    if not v.lejano:
        v.malla.añadir(quitapiedras([(0,1.021),(.461,1.203),(.803,1.316),
                                   (1.028,1.751),(1.163,2.441)],.17 if duplex else .213,.60 if duplex else .673,'gris_oscuro' if duplex else 'gris_bogie',vuelo=.089))
        c.junta([(puerta+.412,2.876),(l-.087,2.876)],ancho=.02)
        n=8
        paso=(l-puerta-.994-(.18 if duplex else 0))/n
        for i in range(n):
            z=puerta+.728+(.18 if duplex else 0)+paso*i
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
    # En el coche contiguo a la tractora la puerta va detrás del bogie, con el
    # furgón y su puerta de servicio por delante y cinco ventanas después.
    puerta=6.253 if v.id=='extremo' else 2.408
    yi,yf=1.913,2.733
    hojas(v,puerta,.868,1.019,3.178,(yi,yf),1,'estrecha')
    a,b=puerta+.869,l-.528
    if v.id=='extremo':
        huecos=ventanas(v,9.471,b-.497,yi,yf,5,.09,.513,.122)
        v.ventana(1.364,1.66,1.934,2.717,.131,apuntar=False)
        servicio(v,1.512,1.019,3.178,.868,False)
        if v.cerca:
            for z in (.63,5.311):
                v.piel.junta([(z,1.866),(z+.577,1.866)],ancho=.011)
            v.piel.junta(rect(4.871,1.203,5.014,1.389,.02,3),ancho=.008,cerrada=True)
        return puerta,a,b,(yi,yf),huecos
    n=8 if not bar else 5
    huecos=ventanas(v,a+.401,b-.541,yi,yf,n,.09,.133,.122)
    if bar:
        ventanas(v,a+.401,b-.541,2.917,3.27,n,.091,.133,.086)
    return puerta,a,b,(yi,yf),huecos


def interior_s100(v,geometria,bar):
    puerta,a,b,yv,huecos=geometria
    h,t=v.tren.suelo,v.tren.techo
    v.vestibulo(puerta-.897,a-.011,h,t,puerta_sala=(v.id!='extremo',True))
    piso(v,0,puerta-.894,h,h,1.205)
    if bar:
        interior_viajeros(v,a,b,h,t,(yv[0],3.275),huecos,'sin',maletero=False,
                          vista='cafeteria',nombre='Cafetería')
        cafeteria(v,a,b,h,t)
    else:
        primera = v.id in ('preferente','extremo')
        interior_viajeros(v,a,b,h,t,yv,huecos,'2+1' if primera else '2+2',
                          paso=1.058 if primera else .865,mesas=((a+b)/2,),
                          plazas=38 if primera else 59,         # 329 en total
                          asiento=.493 if primera else .465,
                          vista='preferente' if primera else 'salon',
                          nombre='Preferente' if primera else 'Salón')


def ventanas_duplex(v,bar):
    """Un único acceso por costado, junto al extremo del coche y fuera del bogie.

    En los coches extremos queda en la punta contraria a la tractora: el bogie
    propio, los registros técnicos y una puerta ciega ocupan el otro lado."""
    l=v.largo
    d=2.760
    extremo=v.id=='extremo'
    p=l-d if extremo else d
    a,b=(1.62,p-.917) if extremo else (p+.917,l-1.62)
    # Hoja estrecha de cristal: la ventanilla real no llega a un palmo y medio.
    v.puerta(p,.903,.512,2.620,radio=.13,ventana=dict(ancho=.30,y0=1.27,y1=2.13,radio=.12),
             boton='hoja',estribo=.045,estribo_movil=True,hundida=.006,desliza=-1 if extremo else 1,dura=2.85)
    ba,bb=(5.62,b-.20) if extremo else (a+.279,l-2.62)
    ventanas_bajas=ventanas(v,ba,bb,1.087,1.769,7,.095,.36,.13)
    ventanas_altas=ventanas(v,a+.096,b-.174,2.879,3.562,8 if extremo else 7,.095,.36,.13)
    if extremo and v.cerca:
        c=v.piel
        c.junta(rect(.62,1.06,1.30,2.95,.05,4),ancho=.012,cerrada=True)
        c.junta(rect(2.75,1.18,4.05,2.15,.04,4),ancho=.010,cerrada=True)
        for z in (.72,2.90,3.90):
            for lado in (-1,1):
                q,n=c.en(z,1.35,'lateral',lado,.001)
                v.malla.tornillos([q],n,.02,.006,'gris_oscuro',8)
    return p,a,b,ventanas_bajas,ventanas_altas


def interior_duplex(v,geometria,bar):
    p,a,b,vb,va=geometria
    l=v.largo
    extremo=v.id=='extremo'
    # Todo se describe con el acceso al principio del coche y E lo refleja
    # cuando está al final.
    E=(lambda x,y:(l-y,l-x)) if extremo else (lambda x,y:(x,y))
    m=(lambda z:l-z) if extremo else (lambda z:z)
    d=m(p)
    a,b=E(a,b)
    # Dos niveles superpuestos. El embarque se hace por el piso inferior y
    # la intercirculación entre remolques se hace exclusivamente en el alto.
    s0,s1=.393,2.323
    tope=l-5.45 if extremo else l-2.42
    v.vestibulo(*E(d-.789,a-.014),.54,2.698,puerta_sala=(None,False) if extremo else (False,None))
    if v.cerca:
        for cam in v.ficha.get('interiores',()):
            if cam['id']=='vestibulo':
                cam.update(ojo=[.732,1.867,m(d-.375)],mira=[-1.071,1.564,m(d+.212)])
    n=36 if extremo else 34
    interior_viajeros(v,*E(a+.355,tope),s0,2.217,(1.087,1.769),vb,'2+2',
                      paso=.851,mesas=((p+.917+tope)/2,) if not extremo else (),maletero=False,asiento=.443,
                      nombre='Piso inferior',plazas=25 if bar else n)
    interior_viajeros(v,*E(a,b+.067),s1,4.101,(2.879,3.562),va,'sin' if bar else '2+2',
                      paso=.862,maletero=False,asiento=.443,
                      vista='cafeteria' if bar else 'superior',
                      nombre='Cafetería' if bar else 'Piso superior',plazas=None if bar else n)
    if bar:
        cafeteria(v,*E(a,b),s1,4.101)
    piso(v,*E(a,a+.355),*((s0,.54) if extremo else (.54,s0)),1.27)
    piso(v,*E(.015,d-1.385),s1,s1,1.206)
    piso(v,*E(b,l-.01),s1,s1,1.233)
    piso(v,*E(d-1.385,a),s1,s1,.489)
    escalera(v,-.919,m(a+.185),m(a-2.266),.537,s1,.733)
    if v.cerca:
        # Puente de paso hacia el coche vecino: fondo con luz y petos que cierran
        # el piso alto visto desde la plataforma.
        q,r=E(1.50,a+.02)
        v.malla.caja(0,2.268,(q+r)/2,1.02,.09,r-q,'tapizado:pared')
        v.malla.caja(.12,2.219,(q+r)/2,.34,.012,(r-q)*.72,'interior_luz')
        v.malla.caja(.505,3.16,(q+r)/2,.03,1.74,r-q,'tapizado:pared')
        v.malla.caja(-.505,2.72,(q+r)/2,.03,.86,r-q,'tapizado:pared')
        v.malla.caja(-.505,3.17,(q+r)/2,.05,.04,r-q,'aluminio')
        for s in (-1,1):
            v.malla.caja(s*.508,2.236,(q+r)/2,.044,.03,r-q,'aluminio')
        # Testero del salón alto a los dos lados del paso.
        y=np.linspace(2.225,4.10,7)
        x=v.piel.seccion(v.piel.seccion.t_de_y(y))[:,0]-.07
        for s in (-1,1):
            pol=[(s*.49,y[0])]+[(s*h,k) for h,k in zip(x,y)]+[(s*.49,y[-1])]
            v.malla.prisma(pol if s>0 else pol[::-1],'z',m(a)-.02,m(a)+.02,'tapizado:pared')
        q,r=E(b,l)
        for s in (-1,1):
            v.malla.caja(s*1.164,s1+.631,(q+r)/2,.202,1.284,l-b-.04,'tapizado:equipo')
        v.malla.caja(0,1.307,m(tope+.024),2.716,1.843,.044,'tapizado:pared')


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
        liberar(v,.01,2.02,1.084)
    liberar(v,l-.01,2.02,1.084)
    bogies(v,[l+t.cab['separacion']/2],nombre='jacobs',compartido=True,altura=None)
    bajos(v,5.414 if vid=='extremo' else 2.313,l-2.362,.508,.865 if duplex else .998,(1,4,7))
    if duplex:
        if v.cerca:
            for z in np.linspace(.787,l-.787,7):
                v.piel.junta([(z,3.836),(z,4.248)],ancho=.008)
    else:
        # El primer coche continúa el carenado gris de la tractora.
        za=7.41 if vid=='extremo' else .55
        zm,lt=(za+l-.55)/2,l-.55-za
        if vid=='extremo':
            v.malla.añadir(carena(v.piel,.012,7.283,2.337,.262,(.03,2.316),hombro=.262,nivel=v.nivel))
            if v.cerca:
                for z in (1.386,2.747,4.116):
                    v.malla.caja(0,v.alto+.285,z,1.71,.006,.017,'gris_oscuro')
        v.malla.añadir(caja_techo(zm,lt-.151,1.863,.133,3.84,'gris_equipo',
                                  rejas=4,ventiladores=3 if lt>15 else 2,nivel=v.nivel))
        if v.cerca:
            for s in (-1,1):
                v.malla.caja(s*.944,3.893,zm,.016,.119,lt+.027,'carroceria:techo')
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
    nombre='Euroduplex · Dos pisos' if duplex else 'Serie 100 · AVE'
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
            alias=('euroduplex','duplex','tgvduplex') if duplex else ('s101','s100f'))
    t.suelo=2.323 if duplex else 1.261
    t.techo=4.096 if duplex else 3.333
    t.cab.update(ejes=26,vmax=320 if duplex else 300,plazas=509 if duplex else 329,
                 tensiones=['25 kV CA'] if duplex else ['25 kV CA','3 kV CC'])
    libreas=('ouigo-antigua','ave-antigua','ave-nueva') if duplex else ('ave-antigua','ave-nueva')
    def ajustes(familia,epoca):
        if duplex:
            return {'*':dict(y_faldon=.646,y_techo=3.82,y_bajos=.667),
                    'cabeza':dict(z_disco=3.98,y_disco0=.62,y_disco1=3.10,
                         z_acanalado=6.62,y_acanalado0=1.291,y_acanalado1=2.821,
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
