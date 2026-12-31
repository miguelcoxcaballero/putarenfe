"""Material de vía métrica. Apolo, 2700 y unidades eléctricas 3600.

Los bastidores, llantas, cajas de grasa y bogies se construyen para vía de
1.000 mm. Las formas de cabina se basan en los tres testeros observados.
"""
from series.partes import *


def perfil(tipo):
    if tipo=='s2400':
        return [(0,.764),(1.124,.764,.074),(1.275,.934,.067),(1.275,3.126,.074),
                (1.238,3.311,.088),(1.012,3.562,.106),(.681,3.6,.269),(0,3.6)]
    if tipo=='s2700':
        return [(0,.547),(1.119,.547,.128),(1.275,.877,.122),(1.275,2.833,.312),
                (1.214,3.368,.232),(.985,3.677,.179),(.668,3.74,.374),(0,3.74)]
    return [(0,.547),(1.144,.547,.171),(1.27,.789,.122),(1.27,2.883,.355),
            (1.199,3.33,.23),(.999,3.548,.26),(.713,3.615,.21),(0,3.615)]


def morro(tipo):
    if tipo=='s2400':
        return MorroPlano(1.874,perfil=[(.764,.067),(1.153,.016),(2.528,0),
                     (3.321,.037),(3.519,.066),(3.6,.142)],
                     vuelta=[(0,0),(.93,.003),(1.138,.018),(1.279,.108)],
                     arista=[(.76,.086),(1.161,.058),(3.339,.051),(3.606,.127)])
    if tipo=='s2700':
        return MorroPlano(3.441,perfil=[(.537,.21),(1.071,.035),(1.418,.017),
                     (1.872,.076),(2.539,.278),(3.17,.483),(3.506,.652),(3.74,.941)],
                     vuelta=[(0,0),(.478,.029),(.872,.063),(1.089,.116),(1.274,.362)],
                     arista=[(.54,.158),(1.211,.214),(2.671,.151),(3.46,.193),(3.74,.266)])
    return MorroPlano(2.917,perfil=[(.55,.186),(.866,.027),(1.126,.006),
                     (1.59,.061),(2.36,.162),(3.124,.278),(3.416,.395),(3.62,.766)],
                     vuelta=[(0,0),(.814,.039),(.978,.067),(1.172,.167),(1.27,.32)],
                     arista=[(.56,.221),(1.121,.097),(2.651,.131),(3.614,.227)])


def frontal_apolo(v):
    c=v.piel
    escudo(v,[(-1.111,1.949,.019),(1.111,1.949,.019),(1.111,2.994,.019),(-1.111,2.994,.019)],'negro')
    marco_frontal(v,rect(-1.048,1.994,1.048,2.943,.021,3),junta=.037)
    indicador(v,3.073,1.002,.139)
    faro_alto(v,.114,3.329,.085)
    if v.cerca:
        for lado in (-1,1):
            v.limpia((.192,1.925),(.482,2.264),((.28,2.082),(.921,2.563)),63,lado=lado)
        c.abrir(rect(.591,3.237,.969,3.394,.027,3),'frontal',material='negro',hundido=.024)
    banda_lateral(v,[(.348,1.991,.033),(1.03,1.991,.036),(1.03,2.941,.031),(.348,2.941,.031)])
    if v.cerca:
        c.junta(rect(.329,1.033,1.112,3.108,.039,4),cerrada=True,ancho=.014)
        for lado in (-1,1):
            p,n=c.en(.977,1.795,'lateral',lado)
            v.malla.añadir(tirador_puerta(p,n))
            v.malla.caja(lado*1.193,.775,.743,.195,.039,.693,'antideslizante')
    v.faro(rect(.795,1.546,1.066,1.678,.018,3),
           lamparas=[(.969,1.611,.054)],pilotos=[(.857,1.61,.043)],hondo=.093,junta=.012)
    v.faro(rect(.816,.857,1.027,1.051,.023,3),
           lamparas=[(.915,.952,.064)],hondo=.068,junta=.012)
    acoplador(v,altura=.824,hueco=.464,y0=.522,y1=1.073,z=.104)
    if not v.lejano:
        for s in (-1,1):
            v.malla.caja(s*.871,.714,.136,.624,.235,.293,'gris_bogie',bisel=.028)
    return .169,1.787,1.197,1.894


def frontal_2700(v):
    c=v.piel
    # División asimétrica de las lunas. El lado estrecho lleva matrícula.
    escudo(v,[(-.839,1.854,.041),(.839,1.854,.041),(.957,2.999,.049),
              (-.957,2.999,.049)],'negro')
    luna=radios([(-.783,1.909,.023),(.797,1.909,.023),(.882,2.957,.021),(-.873,2.957,.021)],3)
    marco_frontal(v,luna,junta=.042,limpia=((.147,1.863),(.58,2.419),
                         ((.207,1.971),(.738,2.832)),-68))
    c.abrir(rect(.199,1.915,.267,2.951),'frontal',material='gris_oscuro',orden=10,lados='derecho')
    c.junta([(.238,1.248),(.238,1.881)],'frontal',lados='derecho',ancho=.016)
    escudo(v,[(-1.054,3.077,.026),(-.959,3.398,.029),(.959,3.398,.029),
              (1.054,3.077,.026)],'negro')
    escudo(v,[(-.466,3.421,.028),(.466,3.421,.028),(.316,3.036,.022),(-.316,3.036,.022)],
               'gris_equipo',orden=3)
    faro_alto(v,.146,3.225,.097)
    indicador(v,2.827,.847,.145,x=-.246)
    banda_lateral(v,[(.805,1.739,.065),(1.778,1.997,.113),(1.914,3.167,.137),
                      (1.429,3.134,.129),(1.112,2.815,.068)])
    if v.cerca:
        c.junta([(.693,1.341),(1.581,1.736),(1.981,1.894),(2.094,2.974),
                 (2.144,3.445)],ancho=.012)
    v.faro(ovalo(.631,1.386,.079,.077,13),lamparas=[(.631,1.386,.052)],
           pilotos=[(.674,1.346,.022)],fondo='negro',hondo=.089,junta=.011)
    acoplador(v,altura=.851,hueco=.545,y0=.518,y1=1.242,z=.142)
    if not v.lejano:
        for lado in (-1,1):
            for j in range(4):
                v.malla.caja(.882*lado,.662+.063*j,.167,.53,.031,.081,'aluminio')
    return .597,2.226,1.132,1.804


def frontal_3600(v):
    c=v.piel
    escudo(v,[(-1.078,1.762,.03),(1.078,1.762,.03),(.961,3.206,.062),(-.961,3.206,.062)],'negro')
    luna=radios([(-.997,1.915,.018),(.997,1.915,.018),(.913,2.961,.018),(-.913,2.961,.018)],4)
    marco_frontal(v,luna,junta=.041,limpia=((.027,1.756),(-.372,2.292),
                         ((-.904,2.139),(-.039,1.968)),65))
    indicador(v,3.054,1.493,.142)
    faro_alto(v,.113,3.302,.086)
    banda_lateral(v,[(.594,1.848,.027),(2.056,1.926,.011),(2.056,3.005,.047),
                     (.986,3.005,.061)])
    c.abrir(rect(1.109,1.871,1.155,3.013),'lateral',material='negro',orden=10)
    if v.cerca:
        c.junta(rect(1.113,1.078,1.839,3.155,.076,4),cerrada=True,ancho=.014)
        for lado in (-1,1):
            for z in (1.054,1.895):
                x=1.283*lado
                v.malla.tubo([(x,1.169,z),(1.317*lado,1.211,z),
                              (1.317*lado,2.018,z),(x,2.057,z)],.014,'aluminio',7)
            for y in (.832,.649):
                v.malla.caja(lado*1.178,y,1.481,.17,.029,.552,'antideslizante',bisel=.008)
    v.faro(rect(.694,1.142,.856,1.309,.014,4),lamparas=[(.766,1.23,.055)],
           pilotos=[(.807,1.184,.026)],fondo='negro',hondo=.085,junta=.009)
    acoplador(v,altura=.811,hueco=.418,y0=.531,y1=.959,z=.072)
    return .435,2.207,1.163,1.798


def accesos(v):
    l=v.largo
    tipo=v.tren.id
    if tipo=='s2400':
        z=[4.066] if v.cabina else [2.361]
        suelo=1.115
        ancho=.942
        p=[4,23 if v.id=='cabeza' else 24] if v.cabina else [4,42]
    elif tipo=='s2700':
        z=[5.156]
        suelo=1.036
        ancho=.987
        p=[8,37]
    else:
        z=[4.437,l-1.312]
        suelo=1.084
        ancho=1.005
        p=[4,45 if v.id=='cabeza' else 46,0]
    margen=ancho/2+.198
    y0,y1=(1.788,2.817) if tipo=='s2700' else (1.869,2.927)
    for centro in z:
        hojas(v,centro,ancho,.874,3.078,(y0,y1),2,
              'larga' if tipo!='s2400' else 'recta',1 if centro<l/2 else -1,True,
              vieja=tipo=='s2400')
    inicio=2.258 if v.cabina and tipo!='s2400' else 1.832 if v.cabina else .087
    div=[inicio]
    for centro in z:
        div.extend((centro-margen,centro+margen))
    div.append(l-.107)
    salas=[]
    for j,(a,b) in enumerate(zip(div[::2],div[1::2])):
        x,y=a+.191,b-.187
        n=max(1,round((y-x)/1.61))
        if y-x>.65:
            huecos=ventanas(v,x,y,y0,y1,n,.094,.084,.048,True)
        else:
            huecos=[]
        salas.append((a,b,huecos,p[j]))
    return z,suelo,margen,(y0,y1),salas


def amueblar(v,datos,puesto):
    z,suelo,margen,yv,salas=datos
    techo=3.152 if v.tren.id=='s2400' else 3.232
    if puesto:
        a,b,p,q=puesto
        cabina(v,a,b,p,.929,q,techo=3.186)
        piso(v,b,salas[0][0],p,suelo,1.046)
    for centro in z:
        v.vestibulo(centro-margen,centro+margen,suelo,techo,puerta_sala=(None,None))
    for a,b,huecos,plazas in salas:
        if not plazas:
            piso(v,a,b,suelo,suelo,1.163)
            continue
        interior_viajeros(v,a,b,suelo,techo,yv,huecos,
                          '2+1' if v.tren.id=='s2400' and v.cabina and b-a>4 else '2+2',
                          plazas=plazas,alto_butaca=1.058 if v.tren.id=='s3600' else 1.133,
                          asiento=.423,enfrentadas=v.tren.id!='s2700',maletero=v.tren.id!='s3600',abierto=True)
    if v.cerca:
        if v.tren.id=='s3600':
            for lado in (-1,1):
                v.malla.cilindro((lado*.558,2.984,salas[0][0]+.13),
                                 (lado*.558,2.984,v.largo-.233),.017,'aluminio',7)
        v.ficha['plazas']=sum(s[3] for s in salas)
        assert v.ficha['plazas']==sum(p['pieza'].startswith('butaca-') for p in v.instancias)


def coche(t,vid):
    v=t.vehiculo(vid)
    tipo=t.id
    apolo=tipo=='s2400'
    electrico=tipo=='s3600'
    l=v.largo
    v.casco(perfil(tipo),morro(tipo) if v.cabina else None)
    puesto=None
    if v.cabina:
        puesto=(frontal_apolo if apolo else frontal_3600 if electrico else frontal_2700)(v)
    info=accesos(v)
    # Bo'2' y 2'Bo'. Los Apolo reformados concentran los ejes motores en
    # el extremo interior; las unidades eléctricas lo hacen en las cabeceras.
    p=2.768 if v.cabina else 2.362
    q=l-2.329
    portal='portador'
    for i,z in enumerate((p,q)):
        motriz=v.cabina and i==(1 if apolo else 0)
        bogies(v,[z],nombre='motor' if motriz else portal,altura=.932)
    bajos(v,p+1.815,q-1.815,.352,.812,(0,3,5),cajas=True,deposito=not electrico)
    if electrico:
        v.pantografo(0,2.217,3.591,'faiveley',sentido=1,alto_aislador=.126)
        subestacion(v,2.217,1)
        v.malla.añadir(caja_techo(10.646,8.094,1.799,.109,3.597,'carroceria:techo',
                                  rejas=2,ventiladores=2,nivel=v.nivel))
    else:
        z=l-.549
        alto=.149 if apolo else .046
        if not v.lejano:
            v.malla.añadir(caja_techo(l*.497,6.515,1.585,alto,v.alto-.034,
                                      'gris_equipo',rejas=3,ventiladores=2,nivel=v.nivel))
        if v.cerca:
            for x in (-.533,.533):
                v.malla.cilindro((x,v.alto-.166,z),(x,v.alto+.059,z),.059,'acero_oscuro',10)
                v.malla.cilindro((x,v.alto+.056,z),(x,v.alto+.061,z),.041,'negro',10)
            for z in (3.14,l-2.5):
                v.piel.junta([(z,.833),(z,1.002)],ancho=.009)
    if v.cerca and v.cabina:
        v.malla.añadir(antena(3.673,v.alto-.016,'seta'))
    articular(v,info[1],3.157,'fin' if v.cabina else 'ambos')
    v.cerrar_casco()
    if not v.lejano:
        amueblar(v,info,puesto)


def montar(t,nivel):
    h=1.115 if t.id=='s2400' else 1.036 if t.id=='s2700' else 1.084
    registrar_fuelle(t,nivel,h,3.157,.899,5)
    for nombre,motor in (('motor',True),('portador',False)):
        registrar_bogies(t,nivel,1000,.369,2.044,'doble' if t.id=='s2400' else 'sobre',
                         nombre,motor,alto=.792,x_largo=.778)
    for vid in t.datos:
        coche(t,vid)


def definir(id_):
    apolo=id_=='s2400'
    electrico=id_=='s3600'
    largo=51.246 if apolo else 34.8 if electrico else 35.
    paso=17.15 if apolo else largo/2
    sep=.474
    lc=round(paso-sep/2,3)
    nombre={'s2400':'Serie 2400 · Apolo','s2700':'Serie 2700 · Vía métrica',
            's3600':'Serie 3600 · Eléctrica de vía métrica'}[id_]
    vehiculos=[dict(id='cabeza',largo=lc,cabina=True)]
    formado=[dict(vehiculo='cabeza',pantos=['abajo'] if electrico else [])]
    if apolo:
        vehiculos.append(dict(id='remolque',largo=round(largo-2*paso-sep,3)))
        formado.append(dict(vehiculo='remolque'))
    if apolo or electrico:
        vehiculos.append(dict(id='cola',largo=lc,cabina=True,misma_lamina='cabeza'))
    formado.append(dict(vehiculo='cola' if apolo or electrico else 'cabeza',girado=True,
                        pantos=['arriba'] if electrico else []))
    ref=['https://trenesytiempos.blogspot.com/2019/07/cronicas-de-la-via-estrecha-el-espiritu.html'] if electrico else []
    cot=[] if electrico else cotas(largo,2.55,3.6 if apolo else 3.74)
    nota='Un pantógrafo y un bogie motor por coche. Las dimensiones de la serie 3600 son estimadas.' if electrico else (
         'La rama de tres coches representa el Apolo. Al pedir dos coches se monta el Miniapolo de 34,300 m.' if apolo else
         'La distribución de las 90 plazas y la rampa de acceso se interpretan a partir de las vistas públicas.')
    t=ficha(id_,nombre,vehiculos,formado,cot,1000,sep,
            referencias=ref,notas=nota)
    t.cab.update(vmax=80 if apolo else 100 if electrico else 120,ejes=len(formado)*4,
                 plazas=101 if apolo else 99 if electrico else 90)
    if electrico:
        t.cab['tensiones']=['1,5 kV CC']
    if apolo:
        t.cab['formaciones']={'2':[formado[0],formado[-1]]}
    libs=('regional-antigua','regional-nueva','cercanias-antigua','cercanias-nueva')
    def ajustes(familia,epoca):
        cab=dict(frontal='plano',y_luna0=1.933,y_luna1=2.941,
                 y_frente=1.463 if apolo else 1.594 if not electrico else 1.541,
                 y_antifaz=1.845,z_anillo=.637 if apolo else 1.519,
                 y_marca=1.392,z_marca=1.759,z_rotulo=2.741,y_rotulo=1.502)
        return {'*':dict(y_techo=3.256,y_faldon=.854,y_franja=1.042,grosor_franja=.152,
                         y_bajos=.732),'cabeza':cab}
    return t,montar,libs,ajustes
