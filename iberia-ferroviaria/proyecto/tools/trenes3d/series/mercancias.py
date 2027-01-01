"""TRAXX F140 DC o Prima 333.3. Plataformas de 60 pies y contenedores ISO.

Longitudes entre caras exteriores de topes. Las estructuras abiertas de las
plataformas, los largueros y las traviesas se modelan aparte del cargamento.
"""
from series.partes import *
from series.diesel import cerrar_locomotora

TRAXX='https://en.wikipedia.org/wiki/Alstom_Traxx'
ISO='https://en.wikipedia.org/wiki/Intermodal_container'
SUELO=1.155
LARGO=19.74
VEINTE=6.058
CUARENTA=12.192
RIESGO='#F0C13D'
# Color de los contenedores. No hay marcas de navieras reales.
CAJAS={'teja':0xa94833,'oceano':0x285587,'vino':0x7d312e,'abeto':0x24574d,
       'mostaza':0xc68531,'frigorifico':0xd9d8c8}


def perfil_cabina():
    return MorroPlano(3.606,perfil=[(.831,.69),(1.236,.487),(1.425,.434),
           (1.773,.449),(2.119,.498),(2.323,.577),(2.881,.829),
           (3.607,1.173),(4.113,1.412),(4.225,1.566)],
           vuelta=[(0,0),(.694,.005),(1.013,.028),(1.232,.057),(1.49,.239)],
           arista=[(.85,.024),(1.747,.054),(2.391,.084),(3.36,.096),(4.241,.121)])


def frontal(v):
    c=v.piel
    escudo(v,[(-1.232,2.246,.017),(1.232,2.246,.017),
              (1.176,3.892,.015),(-1.176,3.892,.015)],'gris_bogie')
    luna=radios([(.034,2.776,.016),(1.188,2.776,.031),(1.127,3.836,.038),(.034,3.836,.021)],3)
    marco_frontal(v,luna,junta=.031)
    if v.cerca:
        for lado in (-1,1):
            v.limpia((.641,2.539),(.299,2.889),((.116,2.513),(.227,3.572)),76,lado=lado)
            v.malla.caja(lado*.438,2.514,.652,.127,.106,.114,'negro',bisel=.015)
            puntos=[c.en(x,y,'frontal',lado,k)[0] for x,y,k in ((1.207,2.131,.018),
                    (1.246,2.159,.055),(1.237,2.517,.054),(1.219,2.559,.014))]
            v.malla.tubo(puntos,.017,'gris_claro',7)
        c.abrir(rect(-.316,3.894,.316,4.163,.031,4),'frontal',material='gris_bogie',orden=3)
    faro_alto(v,.13,4.018,.081)
    v.faro(rect(.656,1.291,1.222,1.659,.024,4),lamparas=[(.832,1.468,.108)],
           pilotos=[(1.122,1.466,.071)],fondo='gris_bogie',hondo=.159,junta=.022)
    banda_lateral(v,[(1.754,2.661,.088),(2.396,2.661,.091),(2.396,3.458,.082),
                     (2.095,3.458,.084),(1.754,3.092,.026)])
    servicio(v,2.928,1.354,3.484,.729,ventana=False,radio=.042)
    if v.cerca:
        c.junta([(1.513,2.368),(2.153,3.528),(3.416,3.528),(3.416,1.291)],ancho=.013)
        for lado in (-1,1):
            p=[c.en(z,y,'lateral',lado,k)[0] for z,y,k in
               ((.828,1.254,.012),(.815,1.292,.059),(.945,2.567,.061),(.961,2.601,.008))]
            v.malla.tubo(p,.014,'gris_claro',6)
            # Dos peldaños empotrados y agarraderas junto al testero.
            for y in (.402,.71,1.01):
                v.malla.caja(lado*1.252,y,.816,.242,.039,.398,'antideslizante',bisel=.011)
            v.malla.caja(lado*1.374,.806,.811,.052,.926,.511,'gris_bogie',bisel=.012)
            for x in (.574,.629):
                c.abrir(rect(x,1.728,x+.031,1.879,.011,4),'frontal',material='gris_claro',orden=10)
        v.malla.añadir(topes_y_gancho(z=.529,y=1.03,ancho=.937,largo=.496,placa=(.571,.428)))
    elif not v.lejano:
        for lado in (-1,1):
            v.malla.caja(lado*.937,1.035,.199,.541,.381,.349,'gris_oscuro')
    if not v.lejano:
        v.malla.caja(0,.943,.696,2.653,.611,.379,'gris_bogie',bisel=.022)
        v.malla.añadir(quitapiedras([(0,.432),(.682,.438),(.979,.524),(1.148,.707)],
                           .206,.69,'gris_bogie',vuelo=.154))
    return 1.261,3.033,1.853,2.591,3.716


def locomotora(t,nivel):
    v=t.vehiculo('cabeza')
    l=v.largo
    v.largo=l/2
    v.casco([(0,.854),(1.357,.854,.041),(1.4885,1.214,.062),
             (1.4885,3.501,.063),(1.292,3.869,.082),(.921,4.216,.058),
             (.36,4.225,.059),(0,4.225)],perfil_cabina(),remate=(0.,0.))
    puesto=frontal(v)
    bogies(v,[4.25],altura=1.28)
    if not v.lejano:
        v.rejilla((3.878,3.653,7.017,4.002),laminas=6,hondo=.038)
        if v.cerca:
            v.piel.junta([(3.509,1.389),(3.509,3.567)],ancho=.014)
            for i,z in enumerate([3.92,5.68,7.072,8.205]):
                v.piel.abrir(rect(z-.086,1.337,z+.086,1.518,.007,3),'lateral',material='gris_bogie',hundido=.04)
                for lado in (-1,1):
                    v.malla.cilindro((lado*1.439,1.429,z),(lado*1.498,1.429,z),.029,'acero_oscuro',6)
            # Planchas de acceso al transformador y al cajón de resistencias.
            for y in (1.626,3.573):
                v.piel.junta([(3.531,y),(v.largo-.036,y)],ancho=.01)
            for lado in (-1,1):
                for z in np.arange(3.918,8.953,.543):
                    v.malla.cilindro((lado*1.371,3.721,z),(lado*1.418,3.738,z),.012,'acero',6)
                for z in (2.679,3.229):
                    v.malla.caja(lado*1.372,.822,z,.167,.648,.042,'gris_oscuro',bisel=.014)
                for y in (.499,.766,1.018):
                    v.malla.caja(lado*1.412,y,2.948,.22,.031,.504,'antideslizante',bisel=.009)
    cerrar_locomotora(v,l,4.25,puesto)
    bajos(v,6.543,l-6.543,.438,.973,(1,4,6),cajas=True)
    for i,(z,d) in enumerate(((3.771,1),(l-3.771,-1))):
        v.pantografo(i,z,4.193,'dsa200',sentido=d,alto_aislador=.108)
        subestacion(v,z,d,base=4.212)
    if not v.lejano:
        v.malla.añadir(caja_techo(l/2,4.914,1.594,.042,4.207,'gris_bogie',
                                 rejas=5,ventiladores=2,nivel=nivel,bisel=.021))
        if v.cerca:
            v.malla.añadir(linea_techo([(-.733,4.448,5.417),(-.733,4.448,13.412)],base=4.212))
            for z in (2.861,l-2.861):
                v.malla.añadir(antena(z,4.195,'seta'))
    v.ficha['alto_fijo']=4.225


def cabina_blanca(L,v,C):
    # La capota de la cabina es blanca por completo, también en los hombros.
    from trazos import rect as caja
    z=v.a('z_techo')-.03
    for a,b in ((-1,z),(v.L-z,v.L+1)):       # las dos cabinas
        L.dibuja(caja(a,3.30,b,9),C['caja'])
    y,g=v.a('y_franja'),v.a('grosor_franja')
    L.dibuja(caja(v.L-v.a('panel')[0]+.06,y-g/2,v.L+1,y+g/2),C['franja'])


def frente_blanco(F,v,C):
    # Testero blanco con la banda morada en las esquinas y el bajo gris.
    import rotulos as R
    from trazos import rect as caja
    F.dibuja(caja(-2,1.257,2,5),C['caja'])
    for s in (-1,1):
        a,b=sorted((s*.93,s*2))
        F.dibuja(caja(a,1.373,b,1.581),C['franja'])
    F.rotulo(R.ten_fe(),0,1.93,.15,C['texto'])
    F.rotulo(R.texto('253 053-3','barlow-condensed-700-normal'),0,1.50,.13,'#3A3D42')


def techo_blanco(T,v,C):
    from trazos import rect as caja
    z=v.a('z_techo')-.03
    for a,b in ((-1,z),(v.L-z,v.L+1)):
        T.dibuja(caja(a,-3,b,3),C['caja'])


def rotulos_plataforma(L,v,C):
    """Tara, masa bruta, código dimensional y placa del bastidor."""
    import rotulos as R
    fuente='barlow-condensed-700-normal'
    L.llena('#393E44')
    for i,codigo in enumerate(('22 G1','42 G1','42 R1')):
        a=(i*2.7)+.511
        L.caja(a,a+2.464,1.304,2.203,'#232F32')
        L.rotulo(R.texto(codigo,fuente,0),a+.473,1.741,.249,'#F5F0DD')
        L.rotulo(R.texto('MAX GROSS',fuente,0),a+1.689,1.948,.118,'#F5F0DD')
        L.rotulo(R.texto('30 480 KG',fuente,0),a+1.689,1.622,.171,'#FFFFFF')
        L.caja(a+1.035,a+1.047,1.422,2.079,'#D6C467')
    L.caja(.511,4.542,2.403,3.492,'#2E3138')
    L.rotulo(R.texto('33 TEN     71  ES-TF',fuente,0),2.511,3.234,.167,'#E7E5D2')
    L.rotulo(R.texto('455  7  041 ·  Sgnss',fuente,0),2.511,2.744,.252,'#F8F5DE')
    for i in range(8):
        col=RIESGO if i%2 else '#29292A'
        L.caja(.544+i*.235,.778+i*.235,3.672,4.031,col)
    L.caja(9.61,12.232,1.322,2.241,'#F8F1D8')
    L.rotulo(R.texto('ALTA TENSIÓN',fuente,0),10.921,1.982,.185,'#993033')
    L.rotulo(R.texto('PELIGRO',fuente,0),10.921,1.622,.28,'#222327')


def placa(m,t,puntos,rectangulo,material='carroceria'):
    x0,y0,x1,y1=rectangulo
    xy=[(x0,y0),(x1,y0),(x1,y1),(x0,y1)]
    uv=np.array([t.atlas.uv(*t.atlas.costado('plataforma',-1,*q)) for q in xy])
    m.poner(puntos,[(0,1,2),(0,2,3)],material,uv=uv,angulo=1)


def chapa_grecada(m,x,h,l,z0,color):
    """Pared de chapa plegada con perfil de trapecios."""
    signo=np.sign(x)
    n=round(l/.285)
    largo=l/n
    perfil=[]
    for i in range(n):
        for f,d in ((0,.0),(.229,.0),(.381,.033),(.841,.033)):
            perfil.append((x-signo*d,z0+(i+f)*largo))
    perfil.append((x,z0+l))
    puntos=np.array([(px,y,pz) for px,pz in perfil for y in (.055,h-.067)])
    a=np.arange(0,len(puntos)-2,2)
    caras=np.c_[np.r_[a,a],np.r_[a+1,a+3],np.r_[a+3,a+2]]
    m.poner(puntos,caras[:,::int(signo)],'gris_equipo',tinte=color,angulo=8)


def contenedor(t,clave,largo,nivel):
    """Caja seca o frigorífica, con puertas dobles y barras de cierre."""
    m=Malla()
    color=CAJAS[clave]
    x,h,z=1.219,2.591,largo*.5
    def cuerpo(xp,yp,zp,a,b,d,bisel=0):
        m.caja(xp,yp,zp,a,b,d,'gris_equipo',tinte=color,bisel=bisel)
    if nivel=='lejano':
        cuerpo(0,h/2,0,x*2,h,largo)
        return m
    if nivel=='medio':
        cuerpo(0,h/2,0,x*2-.031,h-.019,largo-.02)
        for s in (-1,1):
            m.caja(s*x,h/2,z-.067,.011,h,.119,'gris_bogie',tinte=0x5E6262)
            m.caja(s*x,h/2,-z+.067,.011,h,.119,'gris_bogie',tinte=0x5E6262)
        return m
    # Están apoyados en cuatro piezas de esquina, con travesaños de refuerzo.
    cuerpo(0,h-.039,0,2*x-.08,.074,largo-.09,.011)
    cuerpo(0,.062,0,2*x-.076,.061,largo-.13,.008)
    for lado in (-1,1):
        a,b=lado*x,lado*z
        chapa_grecada(m,a,h,largo-.23,-z+.115,color)
        for y in (.057,h-.056):
            cuerpo(lado*(x-.025),y,0,.053,.088,largo-.095,.007)
        for d in (-1,1):
            cuerpo(lado*(x-.052),h*.5,d*(z-.059),.111,h-.121,.123,.009)
            for y in (.043,h-.043):
                m.caja(lado*(x-.065),y,d*(z-.071),.131,.086,.146,'gris_bogie',tinte=color,bisel=.01)
                m.caja(lado*(x+.002),y,d*(z-.076),.009,.039,.056,'negro',bisel=.004)
        # Cerraderos del extremo de puertas.
        cuerpo(lado*.563,h/2,z-.039,1.101,h-.147,.064,.013)
        for y in np.arange(.303,h-.187,.437):
            cuerpo(lado*.54,y,z-.003,.956,.226,.041,.018)
        for px in (.235,.753):
            xp=lado*px
            m.cilindro((xp,.115,z+.031),(xp,h-.106,z+.031),.026,'aluminio',8)
            for y in (.156,.712,1.511,2.417):
                m.caja(xp,y,z+.031,.098,.064,.073,'gris_claro',bisel=.009)
            m.cilindro((xp,.824,z+.043),(xp+lado*.326,.824,z+.043),.022,'acero',7)
            m.caja(xp+lado*.282,.819,z+.038,.061,.14,.037,'gris_bogie')
        for y in (.254,.926,1.686,2.338):
            m.caja(lado*1.118,y,z+.014,.167,.071,.047,'acero_oscuro',bisel=.007)
        # Placa de carga en ambos costados, mirando hacia el exterior.
        izquierda=lado<0
        z1,z2=z-1.189,z-.229
        if not izquierda:
            z1,z2=z2,z1
        y1,y2=1.907,2.251
        indice=2 if clave=='frigorifico' else 1 if largo>10 else 0
        origen=.511+indice*2.7
        fuera=a+np.sign(a)*.012       # por delante de las grecas, para que se lea entera
        placa(m,t,[(fuera,y1,z1),(fuera,y1,z2),(fuera,y2,z2),(fuera,y2,z1)],
              (origen+.011,1.315,origen+2.451,2.187))
        m.caja(a*1.003,.317,-z+.471,.008,.221,.24,'amarillo',giro=(45,0,0))
    cuerpo(0,h/2,-z+.036,2*x-.129,h-.145,.064)
    if clave=='frigorifico':
        m.rejilla((-.91,.732,-z-.036),(1.82,0,0),(0,1.551,0),(0,0,-1),17)
        m.caja(.477,.412,-z-.02,.556,.377,.071,'gris_bogie',bisel=.018)
    else:
        for x0 in np.linspace(-1.017,1.017,8):
            cuerpo(x0,h/2,-z+.012,.109,h-.285,.047,.009)
    m.caja(0,h/2,z,.046,h-.122,.052,'gris_oscuro')
    for z0 in np.arange(-z+.318,z-.179,.363):
        cuerpo(0,h+.006,z0,2.171,.014,.078)
    return m


def bastidor(t,nivel):
    """Plataforma portacontenedores de bastidor abierto con dos bogies Y25."""
    m=Malla()
    a,b=.623,LARGO-.623
    c=LARGO/2
    gris=0x4C515B
    if nivel=='lejano':
        return m.caja(0,.992,c,2.551,.261,LARGO-.3,'gris_bogie')
    for s in (-1,1):
        x=s*1.232
        # Largueros de altura variable entre apoyos.
        m.prisma([(a,.91),(a+3.073,.91),(a+4.083,.632),(b-4.083,.632),
                  (b-3.073,.91),(b,.91),(b,1.126),(a,1.126)],'x',x-.053,x+.053,
                 'gris_equipo',tinte=gris,angulo=22)
        m.caja(x,1.114,c,.154,.043,b-a,'gris_equipo',tinte=gris)
        for z in (a,b):
            m.caja(0,.986,z,2.612,.312,.163,'gris_equipo',tinte=gris)
            m.caja(s*.548,1.074,z,.911,.083,.948,'antideslizante')
        if nivel=='cerca':
            m.caja(x,.649,c,.123,.043,b-a-8.16,'gris_bogie')
            for z in (a+.105,a+6.224,a+12.178,b-.11):
                m.caja(s*1.146,1.105,z,.232,.102,.198,'gris_oscuro')
                m.cilindro((s*1.146,1.143,z),(s*1.146,1.196,z),.056,'amarillo',8)
            for z in (a+.246,a+1.747,a+5.444,b-.247,b-1.747,b-5.444):
                m.caja(s*1.29,.993,z,.015,.136,.187,'amarillo')
            m.cilindro((s*.373,.816,a+.25),(s*.373,.816,b-.25),.033,'acero_oscuro',6)
            m.tubo([(x,.833,c-4.918),(x+s*.205,.894,c-4.771),(x+s*.205,.89,c-3.381),(x,.873,c-3.246)],.016,'amarillo',6)
            z0,z1=(c-2.331,c-.971) if s<0 else (c-.971,c-2.331)
            placa(m,t,[(s*1.288,.702,z0),(s*1.288,.702,z1),(s*1.288,1.074,z1),
                       (s*1.288,1.074,z0)],(.522,2.411,4.52,3.474))
            # Volante del freno de estacionamiento.
            rueda=[(s*1.367,.829+.177*math.sin(q),c+2.118+.177*math.cos(q))
                   for q in np.arange(0,2*math.pi,math.pi/10)]
            m.tubo(rueda,.015,'amarillo',6,cerrado=True)
            for i in (0,5):
                m.cilindro(rueda[i],rueda[i+10],.011,'amarillo',6)
    for z in (2.77,LARGO-2.77):
        m.caja(0,.994,z,2.357,.185,.409,'gris_bogie')
    for z in np.linspace(1.048,LARGO-1.048,9):
        m.caja(0,1.012,z,2.417,.157,.129,'gris_equipo',tinte=gris)
    m.caja(0,.971,c,.507,.212,b-a,'gris_bogie')
    if nivel=='cerca':
        m.añadir(topes_y_gancho(z=.594,y=1.027,largo=.587,placa=(.439,.363)))
        m.añadir(topes_y_gancho(z=.594,y=1.027,largo=.587,placa=(.439,.363)),z=LARGO,giro=180)
        for x in (-.834,.834):
            m.cilindro((x,.737,c-1.014),(x,.737,c+.169),.156,'gris_bogie',11,bisel=.031)
            m.caja(x,.673,c+1.644,.291,.246,.783,'gris_bogie',bisel=.034)
    return m


def plataforma(t,vid,nivel):
    v=t.vehiculo(vid)
    c=LARGO/2
    v.ficha.update(ancho=2.74,alto=round(SUELO+2.591,3),alto_cornisa=SUELO,
                   largo_cabina=0.,contenedores=3,piso=SUELO)
    bogies(v,[2.77,LARGO-2.77],nombre='y25',altura=None)
    v.poner_pieza('bastidor')
    # Los alojamientos del eje del gancho se conservan al vaciar el vagón.
    for z in (.787,LARGO-.787):
        v.malla.caja(0,.837,z,.914,.203,.597,'gris_bogie')
    # En el vagón mixto se carga una de 20, otra de 40 o ambas. El campo
    # cupo guarda los estados admitidos en TEU, un bit por estado (1 a 3).
    def montar(color,z,cupo,giro=0):
        v.poner_pieza('caja-'+color,z=z,y=SUELO,giro=giro,cupo=cupo,
                      teu=2 if color in ('teja','oceano','frigorifico') else 1)
    if vid in ('plataforma','frigo','azul'):
        montar('abeto' if vid=='frigo' else 'vino' if vid=='azul' else 'mostaza',c-6.113,5,180)
        montar('frigorifico' if vid=='frigo' else 'oceano' if vid=='azul' else 'teja',c+3.066,6)
    else:
        montar('vino' if vid=='cola' else 'abeto',c-6.116,6,180)
        montar('mostaza',c,5)
        montar('abeto' if vid=='cola' else 'vino',c+6.116,6)
    if vid=='cola':
        # Dos señales rojas en la traviesa posterior, visibles con o sin caja.
        for s in (-1,1):
            x=s*1.242
            v.malla.caja(x,1.317,LARGO-.566,.167,.355,.117,'gris_bogie',bisel=.013)
            v.malla.cilindro((x,1.346,LARGO-.51),(x,1.346,LARGO-.451),.067,'piloto',12)
            if nivel=='cerca':
                v.malla.caja(x,1.187,LARGO-.505,.137,.075,.016,'blanco')
                v.malla.caja(x,1.188,LARGO-.493,.069,.073,.013,'rojo',giro=(0,0,45))


def montar(t,nivel):
    registrar_bogies(t,nivel,1668,.46,1.8,'doble','y25',False,0,alto=.886,antilazo=False)
    if t.cab.get('diesel'):
        from series.prima import locomotora_prima
        locomotora_prima(t,nivel)
    else:
        registrar_bogies(t,nivel,1668,.625,2.6,'tractora')
        locomotora(t,nivel)
    t.pieza('bastidor',bastidor(t,nivel))
    for clave in CAJAS:
        largo=CUARENTA if clave in ('teja','oceano','frigorifico') else VEINTE
        t.pieza('caja-'+clave,contenedor(t,clave,largo,nivel))
    for vid in t.datos:
        if vid!='cabeza':
            plataforma(t,vid,nivel)


def definir(id_='s253'):
    diesel=id_=='s333'
    vehiculos=[dict(id='cabeza',largo=22.33 if diesel else 18.9,cabina=True),
               dict(id='plataforma',largo=LARGO)]
    vehiculos.extend(dict(id=nombre,largo=LARGO,misma_lamina='plataforma')
                     for nombre in ('triple','frigo','azul','cola'))
    rama=[dict(vehiculo='cabeza') if diesel else dict(vehiculo='cabeza',pantos=['abajo','arriba'])]
    rama.extend(dict(vehiculo=n) for n in ('plataforma','azul','triple','frigo','plataforma',
                  'triple','azul','plataforma','azul','frigo','plataforma','cola'))
    notas=('La rama de ejemplo tiene doce plataformas portacontenedores de 60 pies y 19,74 metros '
           'entre topes. Es una interpretación visual de una Sgnss de dos bogies con capacidad de '
           'tres TEU. El número de plataformas y el grado de carga varían en la simulación. '
           'La pintura de 2027 de Mercancías es una propuesta para el juego.')
    if diesel:
        from series.prima import ficha_prima
        t,ajustes=ficha_prima(vehiculos,rama,notas,[ISO])
        return t,montar,('mercancias-antigua','mercancias-nueva'),ajustes
    t=ficha(id_,'Serie 253 · TRAXX F140 DC con portacontenedores',vehiculos,rama,
            [('longitud de la locomotora','cabeza.largo',18.9),
             ('anchura de la locomotora','cabeza.ancho',2.977),
             ('altura de la locomotora','cabeza.alto',4.225)],
            1668,0.,referencias=[TRAXX,ISO],
            alias=('traxx','s253','mercancias'),notas=notas)
    t.cab.update(ejes=52,vmax=140,vmax_remolcado=120,teu=36,plazas=0,
                 mercancias=True,acoplable=False,intercirculaciones=0,
                 tensiones=['3 kV CC'],potencia=5400)
    def ajustes(familia,epoca):
        return {'cabeza':dict(**(dict(extra=cabina_blanca,extra_techo=techo_blanco,extra_frente=frente_blanco) if epoca=='antigua' else {}),z_techo=3.494,y_techo=3.748,y_faldon=1.322,y_bajos=1.257,
                       panel=(3.521,15.379),y_panel1=3.642,y_panel0=.451,
                       y_franja=1.477,grosor_franja=.207,frontal='plano',y_luna0=2.776,
                       y_luna1=3.836,y_frente=1.948,placa='253 053-3',sin_marca_cabina=True,
                       z_rotulo=9.401,y_rotulo=2.764,alto_rotulo=.498),
                'plataforma':dict(extra=rotulos_plataforma,fuerza_juntas=0,y_techo=3.719,y_faldon=.82)}
    return t,montar,('mercancias-antigua','mercancias-nueva'),ajustes

