"""Cercanías de vía ibérica. Series 440R, 446, 450 y 452.

Las cajas de dos niveles incluyen escaleras independientes, pasamanos y dos
salones completos. Los bogies se quedan fuera del tramo de piso rebajado.
"""
from series.partes import *

RODAJES='https://www.renfe.com/es/es/cercanias/cercanias-madrid/rodajes/unidad-'
ALSTOM='https://www.alstom.com/es/press-releases-news/2021/3/alstom-fabricara-152-trenes-de-cercanias-xtrapolis-de-gran-capacidad'
ALSTOM2='https://www.alstom.com/es/press-releases-news/2024/4/el-ministro-de-transportes-oscar-puente-y-el-presidente-de-renfe-raul-blanco-visitan-el-centro-industrial-de-alstom-en-santa-perpetua-de-mogoda'


def morro_plano(tipo):
    # El parabrisas de la 440 reformada se acerca más a la vertical. La 446
    # tiene el frente tendido: el punto más adelantado queda sobre los topes.
    if tipo=='s446':
        return MorroPlano(2.473,
            perfil=[(.542,.205),(.871,.052),(1.19,0.),(1.376,.021),(2.05,.171),
                    (2.6,.311),(3.15,.459),(3.72,.622),(3.916,.754)],
            vuelta=[(0,0),(.715,.017),(1.186,.042),(1.351,.088),(1.462,.211)],
            arista=[(.545,.145),(1.192,.134),(1.961,.11),(3.539,.131),(3.916,.227)])
    doble=tipo=='s450'
    a=1.36 if doble else .83 if tipo=='s440' else 1.
    h=4.293 if doble else 3.916
    return MorroPlano(2.608 if doble else 2.273,
        perfil=[(.542,.255),(.871,.089),(1.376,.017),(1.635,.003),
                (1.97,.024),(2.652,.124*a),(3.451,.257*a),(h-.167,.36*a),(h,.469*a)],
        vuelta=[(0,0),(.715,.017),(1.186,.042),(1.351,.088),(1.462,.211)],
        arista=[(.545,.145),(1.192,.134),(1.961,.11),(3.539,.131),(h,.227)])


def morro_452():
    return MorroPlano(4.898,
       perfil=[(.538,.318),(.859,.051),(1.342,.009),(1.674,.071),
               (1.852,.15),(2.074,.379),(2.746,1.063),(3.326,1.617),
               (3.594,1.968),(3.818,2.411),(4.091,3.291)],
       vuelta=[(0,0),(.772,.067),(1.073,.176),(1.34,.407),(1.471,.749)],
       arista=[(.536,.236),(1.318,.211),(1.781,.343),(2.572,.456),(3.349,.326),(4.091,.312)])


def cabina_plana(v):
    c=v.piel
    t=v.tren.id
    d=t=='s450'
    r=t=='s440'
    y0,y1=(2.218,3.247) if d else (2.125,3.132) if r else (2.098,3.079)
    exterior=1.173 if d else 1.274
    if r:
        pass    # el panel negro corrido y su marca van pintados en la lámina
    if r:
        y0=2.20
        luna=radios([(.035,y0,.042),(exterior,y0,.039),(exterior-.018,y1,.038),(.034,y1,.032)],4)
    else:
        luna=radios([(-exterior,y0,.039),(exterior,y0,.039),(exterior-.045,y1,.041),(-exterior+.045,y1,.041)],5)
    marco_frontal(v,luna,junta=.043)
    if v.cerca:
        for lado in (-1,1):
            if d:
                v.limpia((.459,y0-.044),(.662,y0+.173),
                    ((.121,y0+.109),(.993,y0+.197)),84,lado=lado)
            else:
                v.limpia((.33,y0-.066),(.115,y0+.359),
                    ((.096,y0+.069),(.284,y1-.086)),72,lado=lado)
    indicador(v,3.443 if d else 3.259 if r else 3.24,1.151 if d else 1.053,.176 if d else .145)
    z=.922 if d else .672 if r else .889
    banda_lateral(v,[(z,2.088,.038),(z+.773,2.088,.044),
                      (z+.791,3.096,.037),(z+.144,3.096,.044)])
    if v.cerca:
        c.junta(rect(z-.147,1.191,z+.873,3.343,.037,3),cerrada=True,ancho=.013)
        for lado in (-1,1):
            p,n=c.en(z+.762,1.929,'lateral',lado)
            v.malla.añadir(tirador_puerta(p,n))
            for dz in (-.226,.94):
                pts=[c.en(z+dz,h,'lateral',lado,o)[0] for h,o in ((1.313,0),(1.356,.047),(2.013,.047),(2.069,0))]
                v.malla.tubo(pts,.017,'aluminio',7)
    if not d and not r and not v.lejano:
        # Pilotos de gálibo en las esquinas de la visera.
        c.abrir(rect(.87,3.43,1.20,3.61,.02,3),'frontal',material='negro',hundido=.01,canto='goma',orden=8)
        for x in (.96,1.11):
            c.abrir(ovalo(x,3.52,.048,.048,10),'frontal',material='piloto',hundido=.014,orden=9)
    # Ópticas rectangulares y dos faros superiores dentro de sus marcos.
    y=1.648 if d else 1.588 if r else 1.292
    if d:    # faros altos y teleindicador comparten un mismo panel negro
        escudo(v,[(-.64,3.325,.03),(.64,3.325,.03),(.64,3.86,.03),(-.64,3.86,.03)],'negro')
    else:
        escudo(v,[(-.281,3.532 if d else 3.353,.016),(.281,3.532 if d else 3.353,.016),
                  (.281,3.844 if d else 3.618,.016),(-.281,3.844 if d else 3.618,.016)],'negro')
    faro_alto(v,.106,3.693 if d else 3.489,.083)
    if r:
        # La reforma dejó un faro rectangular y, al lado, un piloto redondo saliente.
        v.faro(rect(.70,y-.095,.965,y+.095,.03,4),lamparas=[(.832,y,.07)],hondo=.11,fondo='gris_oscuro',junta=.016)
        v.faro(ovalo(1.13,y,.105,.105,18 if v.cerca else 8),pilotos=[(1.13,y,.085)],lamparas=[],hondo=.05,fondo='gris_bogie',junta=.02)
    else:
        v.faro(rect(.79 if d else .86,y-.112,1.214 if d else 1.31,y+.109,.026,4),
           lamparas=[(.93 if d else 1.205,y,.076)],pilotos=[(1.11 if d else .985,y,.06)],
           hondo=.126,fondo='gris_oscuro',junta=.024)
    acoplador(v,altura=1.002,hueco=.641 if d else .613,y0=.511,y1=1.28 if r or d else 1.174,z=.072)
    if not v.lejano:
        for s in (-1,1):
            m=v.malla
            if not d:
                # Tope de goma estriado, casi enrasado y vuelto hacia el costado.
                m.caja(s*1.06,.905,.155,.53,.37,.32,'gris_oscuro',bisel=.055)
                if v.cerca:
                    m.caja(s*1.02,.905,-.006,.37,.27,.02,'gris_bogie',bisel=.008)
                    for i in range(6):
                        m.caja(s*(1.236+.014*i),.905,.012+.017*i,.007,.31,.02,'negro')
                continue
            m.caja(s*1.013,.932 if d else .904,.075,.704,.42 if d else .354,.537,
                   'gris_oscuro',bisel=.061)
            if v.cerca:
                for i in range(4):
                    m.caja(s*1.079,.843+.063*i,-.192,.274,.021,.015,'negro')
                for i in (-1,1):
                    m.caja(s*(1.025+i*.282),.941,-.197,.039,.266,.022,'gris_bogie')
                m.cilindro((s*1.174,1.097,.335),(s*1.187,.575,.386),.053,'gris_bogie',9)
        v.malla.añadir(quitapiedras([(0,.188),(.649,.19),(1.089,.315),(1.355,.632)],
                                   .192,.684,'gris_oscuro',vuelo=.071))
    return .416 if d else .285,2.239 if d else 1.922,1.384,2.083 if d else 1.984


def cabina_452(v):
    c=v.piel
    escudo(v,[(-1.129,2.136,.174),(-1.036,3.508,.138),(-.541,3.875,.318),
              (.541,3.875,.318),(1.036,3.508,.138),(1.129,2.136,.174)],'gris_oscuro')
    luna=radios([(-.971,2.276,.091),(.971,2.276,.091),(.836,3.207,.083),(-.836,3.207,.083)],6)
    marco_frontal(v,luna,junta=.036,limpia=((.108,2.239),(-.39,2.772),
                                         ((-.777,3.112),(.015,2.383)),74))
    indicador(v,3.387,1.037,.156)
    faro_alto(v,.086,3.68,.065)
    banda_lateral(v,[(1.966,2.163,.031),(2.495,2.163,.036),(2.532,3.013,.044),
                      (2.396,3.016,.028)])
    servicio(v,3.031,1.157,3.351,.712)
    # Ópticas finas que suben por el borde de la línea de cintura.
    v.faro(radios([(.517,1.651,.034),(.915,1.642,.07),(1.291,1.764,.056),
                   (1.283,1.863,.041),(.466,1.787,.036)],5),
           lamparas=[(.897,1.727,.05),(1.051,1.747,.04)],pilotos=[(.706,1.725,.044)],
           hondo=.115,junta=.011,fondo='negro')
    acoplador(v,altura=1.015,hueco=.618,y0=.499,y1=1.557,z=.089)
    if v.cerca:
        c.junta([(.343,1.318),(.657,1.324),(1.714,1.578),(2.376,1.891)],ancho=.011)
        for j in range(2):
            c.abrir(rect(1.079+j*.247,1.433,1.279+j*.247,1.472,.01,2),
                    material='gris_bogie',hundido=.009)
    if not v.lejano:
        v.malla.añadir(quitapiedras([(0,.238),(.727,.347),(1.074,.451),(1.37,.687)],
                                   .228,.592,'gris_bogie',vuelo=.054))
    return 1.116,3.452,1.411,2.142


def perfil(tipo,dos):
    if dos:
        return [(0,.255),(1.259,.255,.083),(1.451,.426,.081),
                (1.46,2.617,9.),(1.433,3.627,1.13),(1.25,4.117,.274),
                (1.071,4.25,.211),(.782,4.288,.314),(0,4.3)]
    if tipo=='s452':
        return [(0,.431),(1.238,.431,.129),(1.463,.745,.179),
                (1.477,2.598,2.073),(1.407,3.532,.415),(1.071,3.941,.398),(.719,4.062,.353),(0,4.088)]
    w=1.45 if tipo=='s440' else 1.47
    return [(0,.624),(w-.17,.624,.08),(w,.98,.083),(w,2.882,1.63),
            (w-.046,3.377,.243),(w-.181,3.709,.255),(w-.51,3.877,.33),(.515,3.916,.312),(0,3.916)]


def datar(v,dos):
    l=v.largo
    tipo=v.tren.id
    motor=v.cabina
    nueva=tipo=='s452'
    if dos:
        ancho=1.462 if nueva else 1.300 if motor else 1.800
        p0=6.362 if motor else 2.592 if nueva else 3.018
        p1=l-(3.256 if motor else p0)
        centros=(p0,p1)
        piso=.745 if nueva else 1.179
        plazas=(29,29) if nueva else (76,52) if motor else (96,92)
    elif nueva:
        ancho=1.462
        centros=(7.789,l-2.441) if motor else (2.568,l-2.568)
        piso=.745
        plazas=(13,16,6) if motor else (6,20,6)
    elif tipo=='s446':
        ancho=1.30
        centros=(5.657,l*.524,l-4.237) if motor else (4.257,l*.5,l-4.257)
        piso=1.183
        plazas=(12,24,28,16) if motor else (16,24,24,16)
    else:
        ancho=1.304
        centros=(6.311,l-6.107) if motor else (6.071,l-6.071)
        piso=1.218
        plazas=(16,44,20) if motor else (20,44,20)
    fuera=ancho/2+.299
    yv=(piso+.737,piso+1.713)
    for z in centros:
        hojas(v,z,ancho,piso-.087 if nueva else .943,2.994 if nueva else 3.312,yv,2,
              'estrecha' if nueva else 'recta',1 if z<l/2 else -1,True)
    inicio=3.639 if nueva and motor else 2.333 if motor else .099
    if dos:
        a,b=centros[0]+fuera,centros[1]-fuera
        n=5 if nueva else 7 if motor else 9
        vb=ventanas(v,a+.77,b-.747,1.073,1.839,n,.079,.12,.066,True)
        va=ventanas(v,a+.35,b-.342,2.987,3.736,n,.077,.096,.067,True)
        if motor:
            v.ventana(2.471,4.701,1.914,3.047,.063)
        return centros,fuera,piso,plazas,(a,b,vb,va)
    division=[inicio]
    for z in centros:
        division.extend([z-fuera,z+fuera])
    division.append(l-.094)
    zonas=[]
    for j,(a,b) in enumerate(zip(division[::2],division[1::2])):
        c,d=a+(.293 if j==0 else .19),b-(.336 if j==len(centros) else .19)
        n=max(1,round((d-c)/1.558))
        if motor and j==0 and nueva:
            luz=radios([(c,yv[0],.022),(d,yv[0],.034),(d,yv[1],.031),(c+.539,yv[1],.029)],4)
            v.piel.ventana(luz,junta=.018,nombre='ventana de esquina')
            v.ficha['ventanas'].append(dict(z0=c,z1=d,y0=yv[0],y1=yv[1],radio=.035,lados='ambos'))
            ventanas_=[(c,d)]
        else:
            ventanas_=ventanas(v,c,d,*yv,n,.075,.076,.064 if tipo=='s440' else .034,True)
        zonas.append((a,b,ventanas_,yv))
    return centros,fuera,piso,plazas,zonas


def amueblar(v,dos,datos,puesto):
    centros,fuera,suelo,plazas,zonas=datos
    tipo=v.tren.id
    nueva=tipo=='s452'
    te=3.254 if nueva else 3.434
    if puesto:
        a,b,p,q=puesto
        cabina(v,a,b,p,1.109,q,techo=3.317 if not nueva else 3.476)
        piso(v,b,3.652 if nueva else 2.418,p,suelo,1.149)
    for i,z in enumerate(centros):
        v.vestibulo(z-fuera,z+fuera,suelo,te,puerta_sala=(None,None))
        if v.cerca:
            barras(v,[z-.44,z+.44],suelo,te,xs=(0.,) if not dos else (-.197,),horizontal=True)
    if dos:
        a,b,vb,va=zonas
        f0,f1=.325,2.323
        if nueva:
            f0,f1=.336,2.334
        # Dos salones con 1,905 m libres. Los peldaños de bajada quedan
        # a la izquierda del tabique central y la subida al otro lado.
        pa,pb=a+1.142,b-1.142
        if v.cabina:
            pa,pb=a+.933,b-.933
        for k,(f,y,huecos,num) in enumerate(((f0,(1.073,1.839),vb,plazas[0]),
                                              (f1,(2.987,3.736),va,plazas[1]))):
            esp=1.297 if nueva and k else .084 if k else 0
            j=pa+esp
            fin=pb-esp
            interior_viajeros(v,j,fin,f,f+1.905,y,huecos,
                              '2+2' if nueva else '2+3',
                              paso=.845,maletero=False,asiento=.448 if nueva else .415,
                              alto_butaca=1.012,plazas=num,enfrentadas=True,
                              vista='superior' if k else 'salon',
                              nombre='Piso superior' if k else 'Piso inferior')
            if v.cerca:
                for costado in (-1,1):
                    for z in np.linspace(j+.515,fin-.515,max(1,round((fin-j)/1.867))):
                        m=v.malla
                        m.caja(costado*.807,f+1.789,z,.378,.035,.314,
                               'tapizado:equipo',giro=(0,0,-12*costado))
                        m.caja(costado*.797,f+1.767,z,.276,.014,.249,
                               'interior_luz',giro=(0,0,-12*costado))
            if k:
                escalera(v,.654,a,j,suelo,f,.878)
                escalera(v,.654,b,fin,suelo,f,.878)
            else:
                escalera(v,-.547,a,j,suelo,f,.924)
                escalera(v,-.547,b,fin,suelo,f,.924)
        if v.cerca:
            for izq,der in ((a,pa),(pb,b)):
                v.malla.caja(.025,1.761,(izq+der)*.5,.117,2.743,der-izq,'tapizado:pared')
                v.malla.caja(-1.209,1.452,(izq+der)*.5,.267,1.941,der-izq,'tapizado:equipo')
                v.malla.caja(1.238,2.689,(izq+der)*.5,.157,1.961,der-izq,'tapizado:equipo')
            v.ficha.update(altura_libre=1.905,plazas_inf=plazas[0],plazas_sup=plazas[1])
        if v.cabina:
            interior_viajeros(v,2.383,centros[0]-fuera,suelo,te,(1.914,3.047),
                              [(2.471,4.701)],'sin',maletero=True,vista=None,abierto=True)
        else:
            piso(v,.012,centros[0]-fuera,suelo,suelo,1.274)
        piso(v,centros[1]+fuera,v.largo-.012,suelo,suelo,1.274)
    else:
        for (a,b,huecos,yv),n in zip(zonas,plazas):
            # El 440 reformado conserva dos plataformas. El espacio central
            # de los demás coches se reserva a la circulación de Cercanías.
            interior_viajeros(v,a,b,suelo,te,yv,huecos,
                              '2+2',paso=.831,maletero=tipo=='s440',plazas=n,
                              enfrentadas=True,alto_butaca=1.054 if tipo!='s440' else 1.128,
                              abierto=True,asiento=.465)
        if v.cerca:
            for s in (-1,1):
                a=zonas[0][0]+.117
                v.malla.cilindro((.624*s,te-.22,a),(.624*s,te-.22,v.largo-.211),.017,'aluminio',7)
                for z in np.arange(a+.084,v.largo-.211,1.68):
                    v.malla.cilindro((.624*s,te-.22,z),(.624*s,te,z),.015,'aluminio',6)
    if v.cerca:
        v.ficha['plazas']=sum(plazas)
        asientos=[p for p in v.instancias if p['pieza'].startswith('butaca-')]
        assert len(asientos)==v.ficha['plazas'],(tipo,v.id,len(asientos),plazas)


def cubierta(v,dos):
    tipo=v.tren.id
    nivel=v.nivel
    l=v.largo
    h=v.alto
    if dos:
        if v.cabina:
            # La plataforma de equipo de la motriz tiene cubierta rebajada
            # en la zona del primer bogie y un captador por caja motora.
            v.pantografo(0,2.423,4.254,'faiveley_rojo',sentido=1,alto_aislador=.11)
        if v.cerca:
            for z in np.linspace(1.836,l-1.867,6):
                v.piel.junta([(z,3.922),(z,4.22)],ancho=.013)
            for z in (2.074,l-1.989):
                v.rejilla((z-.582,3.402,z+.717,3.651),laminas=6,hondo=.027)
        return
    q=[]
    if (tipo=='s446' and not v.cabina) or (tipo=='s440' and v.id=='cabeza'):
        q=[(3.018,1),(l-2.143,-1)]
    elif tipo=='s452' and v.id=='central':
        q=[(l-1.821,-1)]
    for i,(z,d) in enumerate(q):
        v.pantografo(i,z,h-.047,'am18' if tipo=='s440' else 'faiveley_rojo',
                     sentido=d,alto_aislador=.129)
        subestacion(v,z,d)
    a=6.369 if len(q)==2 else 3.654 if v.cabina else .642
    b=l-5.571 if q else l-.467
    alto=4.185 if tipo=='s446' else 4.26 if tipo=='s440' else 4.295
    v.ficha['alto_fijo']=alto
    v.malla.añadir(caja_techo((a+b)*.5,b-a,1.894,alto-h+.026,h-.026,'gris_equipo',
                        rejas=5,ventiladores=3,nivel=nivel))
    if v.cerca:
        for k in (-1,1):
            v.malla.caja(k*.978,(alto+h)*.5,(a+b)*.5,.062,alto-h,b-a,'gris_bogie')
            for z in np.arange(a+.256,b-.121,1.098):
                v.malla.caja(k*1.012,(alto+h)*.5,z,.014,alto-h,.039,'gris_oscuro')
        if v.cabina:
            v.malla.añadir(antena(3.119 if tipo!='s452' else 4.118,h-.014,'seta'))
        if q:
            v.malla.añadir(linea_techo([(-.998,alto+.052,a),(-.998,alto+.052,b)],base=alto-.128))


def coche(t,vid):
    v=t.vehiculo(vid)
    tipo=t.id
    dos=tipo=='s450' or vid=='doble'
    nueva=tipo=='s452'
    mor=(morro_452() if nueva else morro_plano(tipo)) if v.cabina else None
    v.casco(perfil(tipo,dos),mor)
    puesto=(cabina_452(v) if nueva else cabina_plana(v)) if v.cabina else None
    datos=datar(v,dos)
    l=v.largo
    motor=v.cabina and vid!='cola'
    if nueva:
        # La distribución longitudinal de ejes del 452 se interpreta a partir
        # de las vistas públicas del fabricante, sin un plano certificado.
        if v.cabina:
            bogies(v,[4.568],altura=1.041)
        else:
            liberar(v,.015,1.877,.972)
        liberar(v,l-.015,1.877,.972)
        bogies(v,[l+t.cab['separacion']/2],nombre='portador',compartido=True,altura=None)
        if not dos:
            bajos(v,6.718 if v.cabina else 2.235,l-2.016,.458,.682,(0,3,7))
    else:
        a=3.558 if v.cabina else 2.943
        b=l-2.942
        bogies(v,[a,b],nombre='motor' if motor else 'portador',altura=1.014 if dos else 1.073)
        if not dos:
            bajos(v,a+2.104,b-2.104,.365,.927,(0,2,6),cajas=True)
        if v.cerca:
            for z in np.arange(2.63,l-1.58,2.192):
                v.piel.junta([(z,.702),(z,.941)],ancho=.009)
    cubierta(v,dos)
    articular(v,datos[2],3.307,'fin' if v.cabina else 'ambos')
    v.cerrar_casco()
    if not v.lejano:
        amueblar(v,dos,datos,puesto)


def montar(t,nivel):
    suelo=.745 if t.id=='s452' else 1.218 if t.id=='s440' else 1.183
    registrar_fuelle(t,nivel,suelo,3.311,1.037,6)
    r=.447 if t.id!='s452' else .419
    e=2.531 if t.id!='s452' else 2.417
    registrar_bogies(t,nivel,1668,r,e,'sobre',motor=True)
    registrar_bogies(t,nivel,1668,r,e,'sobre','portador',False)
    for vid in t.datos:
        coche(t,vid)


def _frente_rojo(F,v,C):
    # La versión de dos pisos lleva también en rojo el marco de la luna.
    from trazos import rect as caja
    if v.a('y_luna0')>2.2:
        F.dibuja(caja(-1.6,2.10,1.6,3.31),C['mascara'])


def _panel_440(F,v,C):
    # Parabrisas, marca y faros comparten el mismo panel negro; debajo, tope gris.
    import rotulos as R
    from trazos import rect as caja
    F.dibuja(caja(-.4,1.05,.4,1.45),C['caja'])
    F.dibuja(caja(-1.262,1.40,1.262,3.20,.06),'#17191C')
    F.dibuja(caja(-1.6,0,1.6,1.10),C['faldon'])
    F.rotulo(R.ten_fe(),0,1.80,.15,'#FFFFFF')


def definir(id_):
    r=id_=='s440'
    d=id_=='s450'
    n=id_=='s452'
    nombre,l,w,h,lc,vel,plazas={
        's446':('Serie 446 · Cercanías',75.993,2.94,4.185,25.726,100,240),
        's440':('Serie 440R · Regional',80.164,2.90,4.26,26.747,140,244),
        's450':('Serie 450 · Dos pisos',159.40,2.92,4.30,27.086,140,1008),
        's452':('Serie 452 · Gran capacidad',100.,2.954,4.30,18.733,140,250)}[id_]
    sep=.5 if not n else .44
    ncoches=6 if d or n else 3
    vehiculos=[dict(id='cabeza',largo=round(lc-sep/2,3),cabina=True)]
    alias=()
    if n:
        vehiculos.extend([dict(id='doble',largo=18.136),dict(id='central',largo=round((l-2*lc)/2-18.136-2*sep,3))])
        formado=[dict(vehiculo='cabeza'),dict(vehiculo='central',pantos=['abajo']),
                 dict(vehiculo='doble'),dict(vehiculo='doble',girado=True),
                 dict(vehiculo='central',girado=True,pantos=['arriba']),dict(vehiculo='cabeza',girado=True)]
    else:
        lm=round((l-2*lc)/(ncoches-2)-sep,3)
        vehiculos.append(dict(id='remolque',largo=lm))
        if r:
            vehiculos.append(dict(id='cola',largo=round(lc-sep/2,3),cabina=True,misma_lamina='cabeza'))
            formado=[dict(vehiculo='cabeza',pantos=['abajo','arriba']),
                     dict(vehiculo='remolque'),dict(vehiculo='cola',girado=True)]
            alias=('s440r','s470')
        elif d:
            formado=[dict(vehiculo='cabeza',pantos=['arriba'])]
            formado.extend(dict(vehiculo='remolque',girado=j>1) for j in range(4))
            formado.append(dict(vehiculo='cabeza',girado=True,pantos=['arriba']))
            alias=('s451',)
        else:
            formado=[dict(vehiculo='cabeza'),dict(vehiculo='remolque',pantos=['abajo','arriba']),
                     dict(vehiculo='cabeza',girado=True)]
            alias=('s447',)
    cot=[] if n else cotas(l,w,h if d else None)
    if not d and not n:
        cot.append(('altura fija sobre el carril','cabeza.alto_fijo',h))
    extras=[]
    ref=(ALSTOM,ALSTOM2) if n else () if r else (RODAJES+id_[1:],)
    if n:
        extras=[dict(que='longitud total',modelo='largo_total',real=100.,fuente=ALSTOM)]
        nota='El reparto de los dos coches de dos pisos, anchura, altura y 250 plazas sentadas son hipótesis visuales. Alstom anuncia más de 900 plazas totales y doce puertas por costado.'
    elif d:
        for que,modelo,real in (('paso libre de la motriz','cabeza.puertas.0.ancho',1.300),
                               ('paso libre del remolque','remolque.puertas.0.ancho',1.800),
                               ('altura de los dos salones','cabeza.altura_libre',1.905)):
            extras.append(dict(que=que,modelo=modelo,real=real,fuente=ref[0]))
        nota='Para las plazas se toma el reparto por pisos de la sección Equipos de la ficha del operador, 76+52 en la motriz y 96+92 en el remolque. La sección Prestaciones menciona otra configuración.'
    elif r:
        nota='Versión posterior a la reforma de la serie original, sin puerta de intercomunicación en el frontal.'
    else:
        extras=[dict(que='paso libre',modelo='cabeza.puertas.0.ancho',real=1.3,fuente=ref[0])]
        nota='Captación mediante dos pantógrafos situados en la cubierta del remolque central.'
    t=ficha(id_,nombre,vehiculos,formado,cot,1668,sep,alias=alias,referencias=ref,
            notas=nota,extras=extras)
    t.cab.update(vmax=vel,ejes=14 if n else ncoches*4,tensiones=['3 kV CC'],plazas=plazas)
    libs=('cercanias-antigua','cercanias-nueva','rodalies-antigua','lottu-antigua')
    if r:
        libs=('regional-antigua','regional-nueva',*libs[:3])
    if d or n:
        libs=libs[:3]
    def ajustes(familia,epoca):
        y0,y1=(2.218,3.247) if d else (2.125,3.132) if r else (2.276,3.207) if n else (2.098,3.079)
        op=dict(frontal='redondo' if n else 'plano',y_luna0=y0,y_luna1=y1,
                y_anillo=1.963,z_anillo=2.733 if n else .721 if d else .496 if r else .62,
                cuna=(.889,2.66) if not (n or d or r) else None,
                y_frente=1.856 if d else 1.661 if r else 1.816 if n else 1.727,
                z_rotulo=3.821 if n else 2.115,y_rotulo=1.689 if n else 2.998,
                z_marca=2.212,y_marca=1.632,y_antifaz=1.317 if r else 1.916)
        if r:
            op.update(extra_frente=_panel_440,y_paragolpes=1.10,z_paragolpes=.80,alto_frente=.001)
        if not (n or r):
            op.update(y_paragolpes=1.10 if not d else 1.02,z_paragolpes=.80,y_frente=1.80 if not d else 1.915,
                      extra_frente=_frente_rojo if familia=='cercanias' and epoca=='antigua' else None)
        return {'*':dict(y_faldon=.721 if n else .889 if d else .977,
                         y_techo=3.962 if d else 3.517,y_franja=.702 if n else 1.163,
                         grosor_franja=.141,y_bajos=.656 if n or d else .806),
                'cabeza':op,'colores':dict(asiento='#8C879C' if d else '#B62C35' if not n else '#48545A',
                                            asiento2='#B22729' if d or n else '#656668',mesa='#BCBABC')}
    return t,montar,libs,ajustes
