"""Automotores diésel 592 y 594 y la locomotora 334 con una rama Talgo.

El Camello conserva el frontal antiguo de tres lunas. El TRD está representado
tras la reforma que sustituyó el fuelle neumático por un testero de fibra.
"""
from series.partes import *
import atlas as _atlas


def caja(camello):
    if camello:
        return [(0,.789),(1.251,.789,.068),(1.43,1.118,.074),(1.43,3.124,.095),
                (1.387,3.372,.13),(1.196,3.519,.199),(.596,3.668,.353),(0,3.693)]
    return [(0,.365),(1.058,.365,.095),(1.334,1.052,.112),(1.4685,1.28,.074),
            (1.4685,2.677,.931),(1.39,3.459,.479),(1.216,3.786,.276),(.804,3.888,.392),(0,3.888)]


def frontal(camello):
    if camello:
        return MorroPlano(2.139,perfil=[(.778,.317),(1.167,.218),(1.578,.196),
                          (2.128,.221),(3.079,.265),(3.499,.289),(3.693,.371)],
                          vuelta=[(0,0),(.93,.005),(1.182,.011),(1.427,.02)],
                          arista=[(.787,.034),(1.159,.047),(3.199,.045),(3.679,.149)])
    return MorroPlano(2.649,perfil=[(.369,.371),(.812,.151),(1.229,.093),
                          (1.831,.057),(2.061,.086),(2.836,.251),(3.448,.392),(3.845,.567),(3.888,.721)],
                          vuelta=[(0,0),(.794,.022),(1.05,.061),(1.278,.147),(1.469,.379)],
                          arista=[(.367,.151),(1.216,.164),(3.212,.163),(3.897,.206)])


def topes(v, z, y, x, ancho=.388, alto=.408, longitud=.329, redondo=False):
    if v.lejano:
        return
    m=v.malla
    for s in (-1,1):
        a,b=s*x,z+longitud
        m.caja(a,y,b,.386,.378,.051,'gris_bogie',bisel=.022)
        m.cilindro((a,y,z+.046),(a,y,b),.115,'acero_oscuro',12)
        m.cilindro((a,y,z+.135),(a,y,b),.134,'gris_bogie',12)
        if redondo:
            m.prisma(radios([(a-ancho/2,y-alto/2,.132),(a+ancho/2,y-alto/2,.132),
                             (a+ancho/2,y+alto/2,.132),(a-ancho/2,y+alto/2,.132)],5),
                     'z',z,z+.051,'gris_bogie',bisel=.009)
        else:
            m.caja(a,y,z+.025,ancho,alto,.05,'gris_bogie',bisel=.018)
        if v.cerca:
            for dx in (-.152,.152):
                for dy in (-.147,.147):
                    m.cilindro((a+dx,y+dy,b-.037),(a+dx,y+dy,b),.015,'acero',6)


def frontal_592(v):
    c=v.piel
    escudo(v,[(-1.428,2.043,.009),(1.428,2.043,.009),(1.402,3.33,.028),
              (1.192,3.502,.091),(.507,3.632,.054),(-.507,3.632,.054),
              (-1.192,3.502,.091),(-1.402,3.33,.028)],'gris_oscuro')
    # Las tres lunas se leen como una sola banda oscura bajo la visera gris.
    escudo(v,[(-1.372,2.075,.03),(1.372,2.075,.03),(1.335,3.175,.03),(-1.335,3.175,.03)],'vidrio_oscuro',3.)
    marco_frontal(v,rect(.41,2.166,1.328,3.091,.084,5),junta=.038)
    marco_frontal(v,rect(-.248,2.227,.248,3.067,.078,4),junta=.034)
    faro_alto(v,.127,3.389,.088)
    if v.cerca:
        for lado in (-1,1):
            v.limpia((.894,3.151),(.842,2.634),((.63,2.347),(.701,2.921)),64,lado=lado)
            # Retrovisor rectangular sobre su brazo.
            z=.631
            v.malla.tubo([(lado*1.418,3.094,z),(lado*1.567,3.011,z),
                          (lado*1.578,2.463,z),(lado*1.412,2.359,z)],.016,'acero_oscuro',6)
            v.malla.caja(lado*1.568,2.735,z,.16,.399,.069,'gris_oscuro',bisel=.031)
            v.malla.caja(lado*1.568,2.735,z+.035,.148,.372,.012,'acero',bisel=.005)
        # Pilotos ovalados en la visera y canto que la separa de las lunas.
        c.abrir(ovalo(1.06,3.385,.115,.055,16),'frontal',material='negro',hundido=.01,orden=8)
        c.abrir(ovalo(1.02,3.385,.045,.040,10),'frontal',material='piloto',hundido=.014,orden=9)
        c.abrir(ovalo(1.10,3.385,.045,.040,10),'frontal',material='piloto',hundido=.014,orden=9)
        c.junta([(-1.37,3.225),(1.37,3.225)],'frontal',ancho=.022)
    banda_lateral(v,[(.775,2.204,.033),(1.466,2.204,.032),
                     (1.466,3.107,.046),(.775,3.107,.043)])
    v.rejilla((1.527,2.696,1.818,3.117),laminas=6,hondo=.024)
    if v.cerca:
        c.junta(rect(.452,1.255,1.866,3.266,.034,3),cerrada=True,ancho=.013)
        for lado in (-1,1):
            p,n=c.en(.561,1.922,'lateral',lado)
            v.malla.añadir(tirador_puerta(p,n))
    v.faro(rect(.945,1.50,1.285,1.69,.094,6),lamparas=[(1.20,1.595,.07)],
           pilotos=[(1.035,1.595,.062)],fondo='gris_bogie',hondo=.13,junta=.02)
    if not v.lejano:
        v.malla.añadir(quitapiedras([(0,.33),(.9,.35),(1.13,.42)],.20,.60,'gris_oscuro',vuelo=.03))
    acoplador(v,altura=1.029,hueco=.641,y0=.786,y1=1.393,z=.074)
    topes(v,.017,1.058,1.006,longitud=.218)
    if v.cerca:
        # Manga de freno y cables dobles en el lado izquierdo del vehículo.
        for s in (-1,1):
            v.malla.tubo([(s*.608,1.331,.154),(s*.672,.845,.087),
                          (s*.52,.639,.161),(s*.376,.687,.298),
                          (s*.437,.96,.527)],.021,'cable',6,blando=1)
    return .351,1.931,1.295,2.027


def frontal_594(v):
    c=v.piel
    escudo(v,[(-.904,2.044,.092),(.904,2.044,.092),(.872,3.259,.135),
              (.519,3.327,.104),(-.519,3.327,.104),(-.872,3.259,.135)],'negro')
    marco_frontal(v,radios([(-.833,2.107,.068),(.833,2.107,.068),
                      (.781,3.203,.082),(-.781,3.203,.082)],5),
                  junta=.027,limpia=((.147,1.942),(-.214,2.322),
                                    ((-.421,2.536),(.261,2.06)),84))
    escudo(v,[(-.314,3.398,.046),(.314,3.398,.046),(.314,3.739,.046),
              (-.314,3.739,.046)],'gris_oscuro')
    faro_alto(v,.129,3.572,.083)
    v.faro(rect(.504,1.247,1.018,1.627,.039,4),lamparas=[(.747,1.432,.116)],
           pilotos=[(.564,1.433,.048)],fondo='gris_claro',hondo=.12,junta=.034)
    acoplador(v,altura=.763,hueco=.764,y0=.371,y1=.992,z=.084)
    servicio(v,1.663,y0=1.243,y1=3.291,w=.73,radio=.082)
    if v.cerca:
        c.junta(rect(-.449,1.496,.449,1.898,.022,2),'frontal',ancho=.008,cerrada=True)
        for x in (-.239,.239):
            v.malla.cilindro((x,3.821,.897),(x,3.947,.897),.044,'aluminio',8)
        v.malla.añadir(quitapiedras([(0,.317),(.748,.378),(.98,.427),(1.271,.604)],
                                   .214,.483,'gris_bogie',vuelo=.071))
    return .467,2.18,1.29,1.988


def accesos(v,camello):
    l=v.largo
    if camello:
        centros=[7.418,l-5.342] if v.cabina else [5.211,l-5.211]
        ancho=.817
        plazas=[16,36,20] if v.cabina else [16,44,16]
        suelo=1.233
        yv=(1.926,2.931)
        # Una sección estrecha ante el primer acceso aloja el aseo.
        ini=2.052 if v.cabina else .119
    else:
        centros=[13.756]
        ancho=1.306
        plazas=[36,27]
        suelo=1.241
        yv=(1.963,2.956)
        ini=2.373
    fuera=ancho/2+.299
    ejes=[ini]
    for z in centros:
        hojas(v,z,ancho,1.029 if camello else 1.091,3.121 if camello else 3.16,
              yv,1 if camello else 2,'recta',1 if z<l/2 else -1,True,vieja=camello)
        ejes.extend([z-fuera,z+fuera])
    ejes.append(l-.133)
    zonas=[]
    for j,(a,b) in enumerate(zip(ejes[::2],ejes[1::2])):
        x,y=a+.291,b-.272
        if camello:
            n=(3,5,3)[j] if v.cabina else (3,6,3)[j]
            huecos=ventanas(v,x,y,*yv,n,.129,.312,.061)
        else:
            n=(6,5)[j]
            huecos=ventanas(v,x,y,*yv,n,.092,.146,.039,True)
            if v.cerca:
                for yy in (1.456,1.537,1.618,1.699,1.78,1.861,
                           3.054,3.135,3.216,3.297,3.378,3.459,3.54):
                    # Chapa ondulada del origen danés de la serie.
                    c=v.piel
                    for lado in (-1,1):
                        p,norm=c.en((x+y)/2,yy,'lateral',lado,.001)
                        v.malla.cilindro((p[0],p[1],a+.038),(p[0],p[1],b-.038),
                                         .008,'gris_claro',5)
        zonas.append((a,b,huecos,plazas[j]))
    return centros,fuera,zonas,suelo,yv


def montaje_automotor(t,nivel):
    camello=t.id=='r592'
    registrar_fuelle(t,nivel,1.233 if camello else 1.241,3.213,1.037,7)
    for clave,es_motor in (('motor',True),('portador',False)):
        registrar_bogies(t,nivel,1668,.432 if camello else .425,
                         2.46 if camello else 2.51,'doble' if camello else 'sobre',
                         clave,es_motor,alto=.982)
    for id_ in t.datos:
        v=t.vehiculo(id_)
        l=v.largo
        v.casco(caja(camello),frontal(camello) if v.cabina else None)
        if v.cabina:
            puesto=frontal_592(v) if camello else frontal_594(v)
        centros,margen,zonas,s,yv=accesos(v,camello)
        a,b=(3.192 if v.cabina else 2.965),l-3.032
        bogies(v,[a],nombre='motor' if v.cabina else 'portador',altura=1.042)
        bogies(v,[b],nombre='motor' if v.cabina and camello else 'portador',altura=1.042)
        bajos(v,a+2.139,b-2.139,.442,.982,(0,2,4,6),cajas=True,deposito=v.cabina)
        if camello:
            # Una joroba de aire acondicionado sobre cada puerta de viajeros.
            for centro in centros:
                equipo_techo(v,centro-1.071,centro+1.069,.265,2.29,1,3,(.329,.366))
                if not v.lejano:
                    for lado in (-1,1):
                        rejilla=Malla()
                        rejilla.rejilla((lado*1.124,3.589,centro-.624),
                                   (0,0,1.248),(0,.336,0),(lado,0,0),4,mat='gris_oscuro')
                        v.malla.añadir(rejilla)
            v.ficha['alto_fijo']=3.965
        else:
            for z in (5.819,17.542):
                v.malla.añadir(caja_techo(z,2.87,1.472,.119,3.809,
                              'gris_equipo',rejas=3,ventiladores=1,nivel=nivel))
            if v.cerca:
                for j in range(10):
                    z=a+2.438+1.223*j
                    if z+1.081<b-2.09:
                        v.rejilla((z,.541,z+1.081,.992),hondo=.084,laminas=6)
        if v.cerca:
            for z in (l-1.417,l-1.882):
                v.malla.cilindro((.524,v.alto-.171,z),(.524,v.alto+.084,z),.083,'acero_oscuro',10)
                v.malla.cilindro((.524,v.alto+.08,z),(.524,v.alto+.086,z),.068,'negro',10)
            if v.cabina:
                v.malla.añadir(antena(3.045,v.alto-.021,'seta'))
        articular(v,s,3.213,'fin' if v.cabina else 'ambos')
        v.cerrar_casco()
        if v.lejano:
            continue
        if v.cabina:
            u,q,p,r=puesto
            cabina(v,u,q,p,1.094,r,techo=3.214,x_asiento=.807 if camello else 0)
            piso(v,q,zonas[0][0],p,s,1.185)
        for z in centros:
            v.vestibulo(z-margen,z+margen,s,3.282,puerta_sala=(True,True))
        for u,w,huecos,n in zonas:
            interior_viajeros(v,u,w,s,3.282,yv,huecos,'2+2',
                         plazas=n,asiento=.46,alto_butaca=1.133 if camello else 1.177,
                         mesas=((u+w)/2,) if not camello else (),enfrentadas=camello)


def definir(id_):
    camello=id_=='r592'
    sep=.544
    total=70.214 if camello else 47.348
    lc=23.271 if camello else round((total-sep)/2,3)
    vehiculos=[dict(id='cabeza',largo=lc,cabina=True)]
    rama=[dict(vehiculo='cabeza')]
    if camello:
        vehiculos.append(dict(id='remolque',largo=round(total-2*lc-2*sep,3)))
        rama.append(dict(vehiculo='remolque'))
    rama.append(dict(vehiculo='cabeza',girado=True))
    nombre='Serie 592 · Camello' if camello else 'Serie 594 · Tren Regional Diésel'
    cot=cotas(total,2.86 if camello else 2.937,None if camello else 3.888)
    if camello:
        cot.append(('altura fija sobre el carril','cabeza.alto_fijo',3.965))
    nota=('La subserie 592.0 tiene el testero original de tres lunas y dos acondicionadores de techo por coche.' if camello
          else 'Testero de fibra posterior a la reforma de 2007-2008.')
    t=ficha(id_,nombre,vehiculos,rama,cot,1668,sep,notas=nota)
    t.cab.update(ejes=12 if camello else 8,vmax=120 if camello else 160,plazas=220 if camello else 126)
    libs=('regional-antigua','regional-nueva','cercanias-antigua','cercanias-nueva') if camello else ('regional-antigua','regional-nueva')
    def ajustes(familia,epoca):
        return {'*':dict(y_techo=3.391,y_faldon=1.018,y_franja=1.389 if camello else 1.122,
                    grosor_franja=.131,y_bajos=.848 if camello else .532),
                'cabeza':dict(frontal='plano',y_luna0=2.166 if camello else 2.107,
                    y_luna1=3.091 if camello else 3.257,
                    y_frente=1.80 if camello else 1.71,alto_frente=.15 if camello else .155,mascara=False,d_frente=.292 if camello else .397,
                    y_antifaz=2.043 if camello else 2.003,z_anillo=.515 if camello else 1.79,
                    z_marca=2.271,y_marca=1.611,**(dict(z_rotulo=2.06,y_rotulo=2.43,alto_rotulo=.115) if camello else dict(z_rotulo=2.97,y_rotulo=1.748)))}
    return t,montaje_automotor,libs,ajustes


def cerrar_locomotora(v, largo, centro_bogie, puesto):
    """Reflejar la mitad del tractor mediante giro, sin invertir los rótulos.

    Ambas cabinas son reales y pertenecen a la misma locomotora. Las luces
    de la cabina trasera se mantienen apagadas mientras remolca vagones.
    """
    assert abs(2*v.largo-largo)<.001
    v.cerrar_casco()
    if v.cerca:
        a,b,p,q,techo=puesto
        cabina(v,a,b,p,1.082,q,techo=techo)
    segunda=Malla().añadir(v.malla,giro=180,z=largo)
    for t in segunda.trozos:
        # Una rotación de media vuelta intercambia los dos costados del
        # atlas. El eje longitudinal de la fila opuesta ya está invertido.
        if t.uv is not None:
            x=t.uv[:,0]*_atlas.ANCHO
            y=t.uv[:,1]*v.atlas.alto-v.hueco.y0
            lateral=(x<_atlas.HUECO)&(y>=0)&(y<2*_atlas.FILA)
            t.uv[lateral,1] += np.where(y[lateral]<_atlas.FILA,1,-1)*_atlas.FILA/v.atlas.alto
        if t.mat in ('faro','piloto'):
            t.mat='gris_claro' if t.mat=='faro' else 'rojo'
    v.malla.añadir(segunda)
    v.largo=largo
    bogies(v,[largo-centro_bogie],altura=None)
    # La cabina inactiva lleva las escobillas en posición de reposo.
    if v.cerca:
        for i in v.instancias:
            if 'movil' in i and v.moviles[i['movil']]['tipo']=='limpia':
                v.malla.añadir(v.tren.piezas[i['pieza']],giro=180,z=largo)
    for ventana in list(v.ficha['ventanas']):
        v.ficha['ventanas'].append({**ventana,'z0':largo-ventana['z1'],'z1':largo-ventana['z0']})


def frontal_334(v):
    c=v.piel
    luna=radios([(-.90,2.58,.03),(.90,2.58,.03),(.97,2.66,.03),(.945,3.33,.03),(.80,3.50,.03),
                 (-.80,3.50,.03),(-.945,3.33,.03),(-.97,2.66,.03)],3)
    marco_frontal(v,luna,junta=.037,limpia=((.259,2.487),(.14,2.657),((-.207,2.648),(.619,2.672)),-69))
    faro_alto(v,.144,3.86,.102)
    banda_lateral(v,[(1.321,2.56,.026),(2.419,2.56,.033),(2.416,3.324,.063),
                      (1.866,3.324,.041)])
    if v.cerca:
        # La capota de la cabina se remata con un junquillo negro continuo.
        c.junta([(1.119,2.30),(2.10,2.30),(2.56,2.72),(2.72,3.62),(2.72,4.0)],ancho=.034)
        c.junta([(-1.361,2.30),(1.361,2.30)],'frontal',ancho=.034)
        c.junta([(-.86,2.52),(-.88,2.37),(.88,2.37),(.86,2.52)],'frontal',ancho=.007)
        c.junta([(1.957,2.546),(1.957,3.334)],ancho=.034)
        c.abrir(rect(-.331,3.687,.331,4.017,.086,4),'frontal',
                material='gris_bogie',hundido=.061,orden=3)
        for lado in (-1,1):
            puntos=[]
            for x,y,k in ((.47,2.06,.015),(.50,2.055,.06),(.921,2.067,.062),
                          (1.256,2.043,.056),(1.301,2.031,.0)):
                puntos.append(c.en(x,y,'frontal',lado,k)[0])
            v.malla.tubo(puntos,.018,'aluminio',6)
        c.abrir(rect(.02,2.02,.42,2.215,.01,2),'frontal',material='blanco',hundido=.006,orden=8,lados='derecho')
        for x,w in ((.05,.16),(.30,.085)):
            c.abrir(rect(x,2.045,x+w,2.19,.02,4),'frontal',
                    material='rojo',hundido=.02,orden=9,lados='derecho')
        # Tomas de aire a los lados del foco superior y espejos.
        v.rejilla((.40,3.735,.72,3.93),'frontal',laminas=8,a_lo_largo=False,mat='gris_claro')
        for lado in (-1,1):
            v.malla.caja(lado*1.63,2.93,1.30,.085,.42,.17,'negro',bisel=.03)
            v.malla.tubo([(lado*1.43,3.05,1.50),(lado*1.56,3.09,1.38),(lado*1.62,3.05,1.31)],.014,'negro',6)
            v.malla.tubo([(lado*1.46,2.74,1.50),(lado*1.56,2.77,1.38),(lado*1.62,2.80,1.31)],.014,'negro',6)
    for x in (.877,1.126):
        v.faro(ovalo(x,1.57,.108,.108,14),
               lamparas=[(x,1.57,.078)] if x>1 else [],
               pilotos=[(x,1.57,.076)] if x<1 else [],hondo=.117,junta=.016)
    if not v.lejano:
        v.malla.caja(0,.944,.651,2.791,.523,.296,'gris_bogie',bisel=.042)
        v.malla.añadir(topes_y_gancho(z=.539,y=1.023,ancho=.939,largo=.524,placa=(.571,.422)))
        v.malla.añadir(quitapiedras([(0,.463),(.713,.467),(.98,.537),(1.334,.786)],
                                    .179,.753,'gris_bogie',vuelo=.138))
        if v.cerca:
            for lado in (-1,1):
                v.malla.caja(lado*.765,.516,.477,.428,.035,.267,'antideslizante',bisel=.011)
                v.malla.tubo([(lado*1.217,.926,.511),(lado*1.218,.593,.369),
                              (lado*.997,.456,.443),(lado*.934,.718,.511)],.029,'cable',6,blando=1)
    return 1.024,2.822,1.69,2.427,3.626


def locomotora_334(t,nivel):
    v=t.vehiculo('cabeza')
    l=v.largo
    v.largo=l/2
    morro=MorroPlano(3.722,perfil=[(.895,.581),(1.224,.433),(1.309,.309),
               (1.66,.284),(2.259,.341),(2.48,.404),(2.944,.651),
               (3.547,.98),(3.915,1.287),(4.128,1.576),(4.237,1.94)],
               vuelta=[(0,0),(.786,.011),(1.149,.048),(1.497,.24)],
               arista=[(.92,.088),(1.383,.084),(2.36,.134),(3.72,.222),(4.24,.276)])
    v.casco([(0,.944),(1.362,.944,.065),(1.485,1.192,.076),(1.485,2.493,.155),
             (1.389,3.434,.38),(1.209,3.923,.18),(.776,4.194,.189),(0,4.236)],morro,
             remate=(0.,0.))
    puesto=frontal_334(v)
    servicio(v,3.405,1.363,3.504,.739,ventana=False)
    bogies(v,[3.831],altura=1.278)
    if not v.lejano:
        v.rejilla((3.839,3.447,7.994,3.938),laminas=8,hondo=.048)
        if v.cerca:
            for lado in (-1,1):
                for z in np.arange(4.079,7.965,.324):
                    m=v.malla
                    m.caja(lado*1.296,3.681,z,.054,.525,.031,'acero_oscuro',giro=(0,0,lado*19))
            # Costado derecho: radiador junto a la cabina; el resto, persianas de
            # chapa. El giro de la mitad trasera deja el otro lado como el real.
            for a,b in ((1.66,2.19),(2.205,2.735),(2.75,3.28)):
                v.rejilla((4.02,a,5.98,b),laminas=17,hondo=.05,lados='derecho',a_lo_largo=False,mat='gris_claro')
            v.piel.junta(rect(6.16,1.66,6.82,3.28,.03,3),cerrada=True,ancho=.010,lados='derecho')
            for y in np.arange(1.70,3.30,.123):
                v.piel.junta([(7.02,y),(l/2,y)],ancho=.011,lados='derecho')
                v.piel.junta([(4.02,y),(l/2,y)],ancho=.011,lados='izquierdo')
        v.malla.añadir(caja_techo(6.451,5.238,1.568,.128,4.111,'gris_equipo',
                        rejas=5,ventiladores=2,nivel=nivel,bisel=.021))
        if v.cerca:
            v.malla.añadir(antena(2.83,4.138,'seta'))
    cerrar_locomotora(v,l,3.831,puesto)
    bajos(v,6.182,l-6.182,.461,1.035,(0,3,7),cajas=True,deposito=True)
    if not v.lejano:
        # Ventilación asimétrica de las salas de máquinas y escape central.
        v.malla.añadir(caja_techo(l/2,2.996,1.362,.051,4.214,
                                 'gris_bogie',rejas=3,ventiladores=1,nivel=nivel))
        for x in (-.44,.44):
            v.malla.cilindro((x,4.192,l/2+.63),(x,4.341,l/2+.63),.141,'acero_oscuro',13)
            v.malla.cilindro((x,4.335,l/2+.63),(x,4.342,l/2+.63),.119,'negro',13)


def furgon_final(t,nivel):
    from series.talgos import rodal
    v=t.vehiculo('furgon')
    l=v.largo
    morro=MorroPlano(2.211,perfil=[(.543,.419),(1.227,.211),(1.902,.156),
                     (2.788,.316),(3.119,.576),(3.365,.877)],
                     vuelta=[(0,0),(.935,.053),(1.268,.161),(1.474,.261)],
                     arista=[(.5,.113),(1.298,.142),(2.751,.234),(3.359,.22)])
    v.casco(seccion(2.942,3.365,.487,.869,.124,.515),morro)
    if not v.lejano:
        v.malla.añadir(topes_y_gancho(z=.516,y=1.021,largo=.502))
        v.faro(ovalo(.957,1.58,.116,.116,14),pilotos=[(.957,1.58,.084)],
               hondo=.126,fondo='gris_bogie',junta=.014)
        v.faro(ovalo(.841,2.736,.082,.082,12),pilotos=[(.841,2.736,.051)],hondo=.113)
        v.piel.abrir(rect(-.841,1.974,.841,2.811,.117,5),'frontal',material='gris_equipo',hundido=.061)
        v.rejilla((2.636,1.49,4.921,2.641),laminas=13)
        v.rejilla((7.914,1.52,10.384,2.719),laminas=16)
        servicio(v,1.883,1.042,2.829,.703)
        servicio(v,6.518,1.042,2.829,.703)
        v.ventana(5.194,5.792,1.83,2.52,.053)
        v.malla.añadir(caja_techo(5.646,6.006,1.968,.118,3.341,
                         'gris_equipo',rejas=4,ventiladores=3,nivel=nivel,bisel=.013))
    liberar(v,1.453,.892,.894)
    liberar(v,l-.012,.811,.894)
    v.poner_pieza('rodal',z=1.453,bogie=1)
    if v.cerca:
        v.poner_pieza('semiejes',z=1.453,y=.44,radio=.44)
    rodal(v)
    articular(v,t.suelo,t.techo,'fin')
    v.cerrar_casco()


def montar_remolcado(t,nivel):
    from series.talgos import pasajero
    via=t.cab['ancho_via']
    registrar_bogies(t,nivel,via,.4825,2.737,'tractora')
    registrar_fuelle(t,nivel,t.suelo,t.techo,.782,6)
    t.pieza('rodal',rodal_talgo(.44,via,nivel,alto=2.143))
    if nivel=='cerca':
        t.pieza('semiejes',semieje_talgo(.44,via,nivel))
    locomotora_334(t,nivel)
    furgon_final(t,nivel)
    for vid in ('remolque','preferente','cafeteria'):
        pasajero(t,nivel,vid)


def _costado_334(L,v,C):
    import rotulos as R
    L.rotulo(R.ten_fe(),1.86,2.12,.15,C['texto'])


def _frente_334(F,v,C):
    import rotulos as R
    from trazos import rect as caja
    F.dibuja(caja(-1.6,3.2,1.6,4.4),C['caja'])   # la capota es blanca hasta arriba
    for s in (-1,1):                     # carenados blancos de los faros
        F.dibuja(rect_livrea(s),C['caja'])
    F.rotulo(R.ten_fe(),-.06,1.895,.165,C['texto'])
    n=v.numero or v.a('unidad')
    F.rotulo(R.texto('334 %s'%str(n or '017')[-3:],'barlow-condensed-700-normal'),.52,1.335,.085,'#3A3D42')


def rect_livrea(s):
    from trazos import rect as caja
    a,b=sorted((s*.72,s*1.30))
    return caja(a,1.425,b,1.715,.13)


def remolcado():
    # 1 Bo'Bo', 2 furgones y 11 remolques de viajeros y cafetería.
    vehiculos=[dict(id='cabeza',largo=21.5,cabina=True,rueda=.965),
               dict(id='furgon',largo=11.77),
               dict(id='remolque',largo=12.7,plazas=31),
               dict(id='preferente',largo=12.7,misma_lamina='remolque',plazas=21),
               dict(id='cafeteria',largo=12.7,misma_lamina='remolque',plazas=0)]
    formacion=[dict(vehiculo='cabeza'),dict(vehiculo='furgon')]
    formacion+=[dict(vehiculo=v,girado=i>=6) for i,v in enumerate(
                ['preferente']*2+['cafeteria']+['remolque']*8)]
    formacion.append(dict(vehiculo='furgon',girado=True))
    ref='https://en.wikipedia.org/wiki/Stadler_Euro'
    extras=[dict(que='longitud de la locomotora',modelo='cabeza.largo',real=21.5,fuente=ref),
            dict(que='diámetro de rueda',modelo='cabeza.rueda',real=.965,fuente=ref)]
    t=ficha('s334','Serie 334 · Locomotora diésel y Talgo',vehiculos,formacion,[],1668,.44,
            extras=extras,referencias=[ref,'https://en.wikipedia.org/wiki/Talgo'],
            notas='La rama de 13 remolques es una composición de ejemplo para 290 plazas con dos furgones y cafetería. '
                  'Se toman las cotas del Euro 3000 de viajeros. Ancho de caja y altura de la locomotora estimados.')
    t.suelo,t.techo=.784,2.915
    t.cab.update(ejes=18,vmax=200,plazas=290,acoplable=False,intercirculaciones=12)
    libs=('alvia-antigua','intercity-antigua','intercity-nueva')
    def ajustes(familia,epoca):
        clasica={} if epoca=='nueva' else dict(mascara=False,cabina_blanca=2.72,y_bajos=1.27,z_faldon=.72,
            y_franja_morro=1.50,z_franja=-1,sin_producto=True,extra=_costado_334,extra_frente=_frente_334)
        if clasica:
            return {'*':dict(y_faldon=.842,y_techo=2.972,y_franja=.969,grosor_franja=.136),
                    'furgon':dict(z_rotulo=5.9),
                    'cabeza':dict(frontal='plano',y_luna0=2.58,y_luna1=3.50,y_antifaz=2.502,y_faldon=1.254,
                                  y_franja=1.50,grosor_franja=.15,y_techo=3.43,z_rotulo=8.1,y_rotulo=2.72,
                                  alto_rotulo=.30,**clasica)}
        return {'*':dict(y_faldon=.842,y_techo=2.972,y_franja=.969,grosor_franja=.136),
                'cabeza':dict(frontal='plano',y_luna0=2.553,y_luna1=3.519,y_antifaz=2.502,
                         y_frente=1.885,d_frente=.334,y_faldon=1.254,y_franja=1.426,y_techo=3.324,
                         z_rotulo=7.9,y_rotulo=2.72,alto_rotulo=.30,**clasica)}
    return t,montar_remolcado,libs,ajustes

