"""Conjuntos de montaje comunes a las distintas familias de la red.

Todas las cotas están en metros sobre la cara superior del carril. El origen
longitudinal es el testero delantero. El ancho de vía se expresa en mm.
"""
from taller import *
from libreas.parche import capo


def ficha(modelo, nombre, vehiculos, formacion, dimensiones, via, separacion,
          articulo=None, notas='', alias=(), referencias=(), extras=()):
    """Guarda cotas contrastables, separadas de estimaciones para el simulador."""
    numero = modelo.lstrip('sr')
    art = articulo or 'Serie_%s_de_Renfe' % numero
    url = 'https://es.wikipedia.org/wiki/' + art
    reales = [dict(que=que, modelo=ruta, real=real, fuente=url)
              for que, ruta, real in dimensiones if real is not None]
    comunes = ('El reparto de longitudes entre cajas, la posición de las ventanas y ejes, '
               'los perfiles de cabina, el equipo eléctrico y los interiores son '
               'aproximaciones visuales. Los huecos se incluyen en la longitud total. ')
    tren = Tren(modelo, nombre, vehiculos, formacion,
                alias=list(dict.fromkeys([modelo, numero, *alias])), separacion=separacion,
                fuentes=[url, *referencias, 'Referencias visuales en docs/train-photo-credits.md'],
                notas=comunes + notas, reales=[*reales, *extras])
    tren.cab['ancho_via'] = via
    return tren


def cotas(largo, ancho=None, alto=None, coche='cabeza'):
    return [('longitud total', 'largo_total', largo),
            ('anchura de caja', coche+'.ancho', ancho),
            ('altura de caja', coche+'.alto', alto)]


def seccion(ancho, alto, bajo=.44, cintura=1.1, arista=.14, caida=.64, retranqueo=.11):
    """Caja ferroviaria con rodapié sesgado, pared y hombro de curvatura continua."""
    w = ancho/2
    return [(0, bajo), (w-.20, bajo, arista),
            (w-.04, bajo+.48*(cintura-bajo), arista), (w, cintura, .28),
            (w, alto-caida-.50, 1.65), (w-retranqueo*.4, alto-caida, .72),
            (w-retranqueo-.12, alto-.13, .50), (.66, alto, .85), (0, alto)]


def registrar_bogies(t, nivel, via, radio=.445, empate=2.50, tipo='doble',
                     nombre='motor', motor=True, discos=2, **op):
    if tipo == 'tractora':
        marco = bogie_locomotora(empate, radio, via, nivel=nivel, **op)
    else:
        marco = bogie_convencional(empate, radio, via, motor, nivel, primaria=tipo, **op)
    t.pieza('bogie-'+nombre, marco)
    if nivel != 'lejano':
        t.pieza('eje-'+nombre, eje_montado(radio, via, discos_rueda=motor,
                    discos_eje=discos if not motor else 0, r_disco=min(radio*.78, .32),
                    reductora=motor and nivel=='cerca', nivel=nivel))
    if not hasattr(t,'rodaje'):
        t.rodaje = {}
    t.rodaje[nombre] = (radio, empate)


def registrar_fuelle(t, nivel, suelo, techo, ancho, pliegues=5, z=0.):
    """Mangas exteriores de goma, chapa de paso y forro interior transitable."""
    sep = t.cab['separacion']
    if nivel == 'lejano':
        t.pieza('fuelle', Malla().caja(0,(suelo+techo)/2,sep/2,ancho*1.6,techo-suelo,sep,'fuelle'))
        return
    w, y0, y1 = ancho, suelo-.145, techo+.09
    c = radios([(-w,y0,.12),(w,y0,.12),(w, y1-.18,.15),(w-.17,y1,.15),
                (-w+.17,y1,.15),(-w,y1-.18,.15)], 3 if nivel=='cerca' else 1)
    g = fuelle(c, sep, pliegues, nivel=nivel, marco=None)
    if nivel == 'cerca':
        g.añadir(enlace_bajo(sep,y=max(.53,suelo-.22)))
        g.caja(0,suelo-.03,sep/2,1.08,.06,sep+.09,'antideslizante')
        g.caja(0,suelo+.006,sep/2,.95,.012,sep-.05,'aluminio')
        for s in (-1,1):
            g.caja(.54*s,(suelo+techo)/2,sep/2,.04,techo-suelo,sep+.02,'tapizado:pared')
            g.cilindro((s*.48, suelo+.91, .03),(s*.48, suelo+.91, sep-.03),.019,'aluminio',8)
        g.caja(0,techo+.018,sep/2,1.1,.035,sep+.02,'tapizado:pared')
        g.caja(0,techo-.007,sep/2,.4,.012,.16,'interior_luz')
    t.pieza('fuelle',g)


def articular(v, suelo, techo, paso='ambos'):
    if paso:
        v.paso_intercirculacion(paso, ancho=.98, y0=suelo, y1=techo)
    v.poner_pieza('fuelle',z=v.largo,union=True)


def bogies(v, centros, nombre='motor', altura=1., holgura=.23, compartido=False):
    """Paso de rueda recortado y ejes independientes de la caja y sus oscilaciones."""
    radio, empate = v.tren.rodaje[nombre]
    for z in centros:
        if compartido:
            v.poner_pieza('bogie-'+nombre, z=z, union=True, bogie=1)
            if not v.lejano:
                for s in (-1,1):
                    v.poner_pieza('eje-'+nombre,z=z+s*empate/2,y=radio,radio=radio,union=True)
        else:
            v.bogie('bogie-'+nombre,z,empate=empate)
            if not v.lejano:
                v.rueda('eje-'+nombre,z,radio,(-empate/2,empate/2))
        if altura and not compartido:
            liberar(v, z, empate/2+radio+holgura, altura)


def liberar(v, z, h, altura):
    # Recorte trapezoidal de los faldones. Los extremos de caja terminan en
    # un testero. Una décima evita degenerar la cuaderna de remate.
    if v.lejano:
        return
    a, b = max(.08,z-h), min(v.largo-.08,z+h)
    if b-a < .16 or altura <= v.piel.seccion(np.array([0]))[0,1]+.06:
        return
    v.piel.recorte([(a,.12),(a+.08,altura-.08),(a+.16,altura),
                     (b-.16,altura),(b-.08,altura-.08),(b,.12)])
    # Viga de apoyo detrás del faldón. Sin ella se vería el andén opuesto
    # a través del forjado en los planos a ras de vía.
    ancho = v.ancho-.45
    v.malla.caja(0,altura+.053,(a+b)/2,ancho,.136,b-a-.164,'bajo')
    if b-a>2.8 and v.cerca:
        v.malla.caja(0,altura-.04,(a+b)/2,ancho-.45,.11,b-a-.40,'gris_oscuro')


def bajos(v, z0, z1, y0=.38, y1=.92, rejas=(1,3), cajas=False, deposito=False):
    """Registros, rejillas de refrigeración e instrumentación bajo el piso."""
    if v.lejano or z1-z0 < .65:
        return
    n = max(2,round((z1-z0)/1.50))
    paso = (z1-z0)/n
    if not cajas and v.cerca:
        for zz in np.linspace(z0,z1,n+1):
            v.piel.junta([(zz,y0),(zz,y1)],ancho=.009)
    for i in range(n):
        z=z0+(i+.5)*paso
        if not cajas:
            if i in rejas:
                v.rejilla((z-.35*paso,y0+.065,z+.35*paso,y1-.075),laminas=7)
            elif v.cerca:
                for l in (-1,1):
                    p,m=v.piel.en(z,y1-.08,'lateral',l)
                    v.malla.tornillos([p],m,.014,.006,'negro',6)
        elif deposito and i in (n//2, n//2+1):
            if i==n//2:
                v.malla.caja(0,(y0+y1)/2,z+.5*paso,2.18,y1-y0-.02,2*paso-.05,'gris_bogie',bisel=.09)
                if v.cerca:
                    for q in (z-.15*paso,z+1.15*paso):
                        v.malla.caja(0,(y0+y1)/2,q,2.205,y1-y0,.055,'acero_oscuro')
                    for l in (-1,1):
                        v.malla.cilindro((l*1.05,y1-.15,z),(l*1.12,y1-.15,z),.07,'amarillo',10)
        else:
            w=.93+(i%3)*.10
            a=y0+.055*(i%3)
            v.malla.caja(0,(a+y1)/2,z,2*w,y1-a,paso-.055,'gris_bogie',bisel=.023 if v.cerca else 0)
            if v.cerca:
                for s in (-1,1):
                    v.malla.caja(s*(w+.006),(a+y1)/2,z,.016,y1-a-.06,paso-.15,'gris_equipo')
                    if i in rejas:
                        for k in range(6):
                            v.malla.caja(s*(w+.019),a+.12+k*.044,z,.015,.022,paso*.65,'negro')
                    else:
                        v.malla.caja(s*(w+.018),y1-.09,z,.012,.025,.16,'goma')
    if cajas and v.cerca:
        for s in (-1,1):
            v.malla.cilindro((s*.72,y1,z0-.2),(s*.72,y1,z1+.2),.028,'acero_oscuro',6)


def servicio(v,z,y0=1.16,y1=3.30,w=.72,ventana=True,radio=.08):
    """Puerta de maquinista sin apertura desde el andén."""
    if v.lejano:
        return
    c=v.piel
    if ventana:
        v.ventana(z-w*.31,z+w*.31,y1-.99,y1-.18,.072,apuntar=False)
    if v.cerca:
        c.junta(rect(z-w/2,y0,z+w/2,y1,radio,4),ancho=.013,cerrada=True)
        for lado in (-1,1):
            for dz in (-w*.56,w*.56):
                puntos=[]
                for y,a in ((y0+.10,0),(y0+.15,.046),(y0+1.06,.046),(y0+1.11,0)):
                    puntos.append(c.en(z+dz,y,'lateral',lado,a)[0])
                v.malla.tubo(puntos,.015,'acero',7)
                for q in (puntos[0],puntos[-1]):
                    v.malla.esfera(*q,.016,.029,.029,'gris_bogie',8,4)
            p,n=c.en(z+w*.31,y0+.88,'lateral',lado)
            v.malla.añadir(tirador_puerta(p,n))
            for y in (y0-.04,y0-.31):
                p,_=c.en(z,y,'lateral',lado)
                if abs(p[0])>1.10:
                    v.malla.caja(p[0],y,z,.125,.027,w*.71,'antideslizante',bisel=.008)
            for y in (y0+.21,y1-.19):
                p,_=c.en(z-w*.49,y,'lateral',lado,.008)
                v.malla.caja(*p,.036,.091,.032,'gris_equipo',bisel=.005)


def hojas(v, z, ancho, y0, y1, yv, n=1, vent='recta', sentido=1, accesible=True, vieja=False):
    if vent=='oval':
        luz=dict(ovalo=(ancho*.25, (yv[1]-yv[0])*.58),y=sum(yv)/2,exp=2.4)
    elif vent=='estrecha':
        # Mirilla vertical de extremos redondos (serie 100, Coradia).
        luz=dict(ancho=.27,y0=max(yv[0]-.14,y0+.5),y1=yv[1]-.02,radio=.13)
    elif vent=='larga':
        luz=dict(ancho=ancho/(n*1.45),y0=y0+.35,y1=y1-.18,radio=.105)
    else:
        # Medido en fotografías de andén: el cristal ocupa menos de media hoja
        # en las puertas de una hoja y poco más de la mitad en las de dos.
        luz=dict(ancho=ancho/(n*(2.15 if n==1 else 1.74)),y0=yv[0]+(.03 if n==1 else 0),y1=yv[1],radio=.095)
    v.puerta(z, ancho, y0, y1, radio=.064 if vieja else .095,
             hojas=n, ventana=luz, boton='hoja' if n==1 else 'lado',
             estribo=.045, estribo_movil=accesible, tirador=not vieja,
             apertura='corredera' if vieja else 'encajable',
             hundida=.042 if vieja else .003, desliza=sentido,
             dura=2.45 if n>1 else 2.85)


def ventanas(v,a,b,y0,y1,n,marco=.10,hueco=.10,radio=.074,corrida=False):
    if b-a < .42 or n<1:
        return []
    if corrida:
        v.ventana(a,b,y0,y1,radio,divisiones=np.linspace(a,b,n+1)[1:-1],ancho_division=marco)
        return [(a,b)]
    paso=(b-a+hueco)/n
    huecos=[]
    for i in range(n):
        p,q=a+i*paso,a+(i+1)*paso-hueco
        v.ventana(p,q,y0,y1,radio)
        huecos.append((p,q))
    return huecos


def marco_frontal(v,contorno,visera=None,junta=.027,limpia=None):
    """Parabrisas curvo, material de borde y junta. Las cotas son de alzado."""
    c=v.piel
    c.ventana(contorno,'frontal',junta=junta,vidrio='vidrio',jamba=.081,nombre='parabrisas')
    if visera:
        c.ventana(visera,'frontal',junta=.014,vidrio='vidrio_oscuro',jamba=.015,nombre='visera')
    if not v.lejano:
        ys=np.array(contorno)[:,1]
        z0=float(c.en(.001,min(ys),'frontal')[0][2])
        z1=float(c.en(.001,max(ys),'frontal')[0][2])
        v.ficha['parabrisas']=dict(z0=round(z0,3),z1=round(z1,3))
    if limpia:
        v.limpia(*limpia[:3],arco=limpia[3])


def franja_testero(v, trazado, ancho=.014):
    if v.cerca:
        v.piel.junta(trazado,'frontal',ancho=ancho,hondo=.008)


def cierre_morro(v,yb,yt,ancho=.85,partida=True,inclinacion=.0):
    """Compuerta practicable del acoplador con cierre central y dos tiradores."""
    if not v.cerca:
        return
    h=yt-yb
    p=radios([(-ancho,yb,.18),(ancho,yb,.18),(ancho-inclinacion,yt,.18),(-ancho+inclinacion,yt,.18)],5)
    v.piel.junta(p,'frontal',ancho=.011,hondo=.013,cerrada=True)
    if partida:
        franja_testero(v,[(.001,yb),(.001,yt)],.014)
    for s in (-1,1):
        p,n=v.piel.en(.078,yb+.09,'frontal',s,.002)
        v.malla.tornillos([p],n,.012,.005,'gris_oscuro',7)


def faro_alto(v,x,y,r=.072):
    """Pareja de ópticas de largo alcance en la parte alta del testero."""
    v.faro(ovalo(x,y,r*1.37,r*1.37,16 if v.cerca else 8),lamparas=[(x,y,r)],hondo=r*1.2,fondo='gris_oscuro')


def banda_lateral(v,pts):
    v.piel.ventana(radios(pts,4 if v.cerca else 1),junta=.028,vidrio='vidrio',jamba=.065,nombre='luneta de cabina')
    p=np.asarray(pts)
    v.ficha['ventanas'].append(dict(z0=float(p[:,0].min()),z1=float(p[:,0].max()),y0=float(p[:,1].min()),y1=float(p[:,1].max()),radio=.05,lados='ambos'))


def equipo_techo(v,z0,z1,alto=.18,ancho=2.15,ventiladores=2,rejillas=5,rampa=(.5,.4)):
    """Módulo de climatización con carenado continuo y tapas de inspección."""
    nivel=v.nivel
    v.malla.añadir(carena(v.piel,z0,z1,ancho,alto,rampa,nivel=nivel))
    if v.lejano or z1-z0<sum(rampa)+.72:
        return
    z=(z0+z1+rampa[0]-rampa[1])/2
    l=z1-z0-sum(rampa)-.14
    v.malla.añadir(caja_techo(z,l,ancho*.665,.062,v.alto+alto-.065,'gris_equipo',rejas=rejillas,ventiladores=ventiladores,nivel=nivel,bisel=.013))
    if v.cerca:
        for s in (-1,1):
            v.malla.caja(s*ancho*.366,v.alto+alto-.009,z,.043,.027,l,'acero_oscuro')


def subestacion(v,z,sentido=-1,tipo='dsa350',base=None):
    """Seccionador, soporte, pasatapas y alimentación del pantógrafo."""
    base=base or v.alto
    if not v.cerca:
        return
    a=z+sentido*1.25
    b=z+sentido*2.35
    for x,zz in ((-.45,a),(.45,a),(-.32,b)):
        v.malla.añadir(aislador((x,base-.11,zz),(x,base+.24,zz),.064,4))
    v.malla.cilindro((-.45,base+.24,a),(.45,base+.24,a),.031,'gris_oscuro',8)
    v.malla.tubo([(-.45,base+.24,a),(-.32,base+.27,b),(-.13,base+.30,b+sentido*.31),
                  (-.13,base-.04,b+sentido*.44)],.021,'cable_rojo',7)
    v.malla.caja(.36,base+.034,b,.5,.082,.55,'gris_oscuro',bisel=.018)
    v.malla.cilindro((.36,base+.065,b),(.36,base+.14,b),.065,'aislador',8)


def indicador(v,y,ancho=1.145,alto=.188,x=0.,color='#ffb344',apertura=True):
    """Cajetín del indicador frontal y malla curva de los LED del servicio.

    El mensaje y el número de línea se pintan en el navegador cuando llega
    el servicio. Las coordenadas de la pantalla quedan medidas en el morro.
    """
    if v.lejano:
        return
    c=v.piel
    if apertura:
        c.abrir(rect(x-ancho*.5-.033,y-alto*.5-.024,x+ancho*.5+.033,y+alto*.5+.024,
                     .044,4 if v.cerca else 2),'frontal',material='negro',hundido=.008,
                canto='goma',orden=10,nombre='teleindicador de destino')
    nx,ny=14,4
    xs=np.linspace(x-ancho/2,x+ancho/2,nx+1)
    ys=np.linspace(y-alto/2,y+alto/2,ny+1)
    puntos=np.array([(xx,yy) for yy in ys for xx in xs])
    uv=c.a_uv(np.stack([np.maximum(.00001,np.abs(puntos[:,0])),puntos[:,1]],-1),'frontal')
    p=c.S(uv[:,0],uv[:,1])+c.normal(uv[:,0],uv[:,1])*.004
    p[:,0]*=np.sign(puntos[:,0])
    v.ficha.setdefault('destinos',[]).append(dict(nx=nx,ny=ny,p=p.round(5).ravel().tolist(),color=color,
                                                  ancho=ancho,alto=alto,uso='servicio'))


def escudo(v,puntos,material='gris_oscuro',orden=2.7):
    """Inserto de fibra en el frontal, separado de las lunas y ópticas."""
    if v.lejano:
        return
    v.piel.abrir(radios(puntos,5 if v.cerca else 2),'frontal',nombre='marco de fibra',
                 material=material,canto='goma',hundido=.003,orden=orden)


def acoplador(v,altura=1.014,hueco=.70,y0=.61,y1=1.495,z=.143):
    """Acoplador a la vista en la abertura inferior del testero."""
    c=v.piel
    if v.lejano:
        return
    c.abrir(rect(-hueco,y0,hueco,y1,.166,5),'frontal',material='negro',canto='gris_oscuro',
            hundido=.414 if v.cerca else 0,orden=8,nombre='hueco del acoplador')
    if v.cerca:
        v.malla.añadir(enganche_scharfenberg(z,altura,hasta=.875))
        for s in (-1,1):
            v.malla.caja(s*.316,altura+.042,z+.206,.102,.479,.14,'gris_bogie',bisel=.024)
            v.malla.caja(s*.241,altura+.16,z+.09,.052,.095,.073,'amarillo',bisel=.012)
            v.malla.caja(s*.203,altura+.386,z+.176,.386,.088,.232,'gris_oscuro',bisel=.027)
            v.malla.tubo([(s*.153,altura-.144,z+.22),(s*.278,altura-.30,z+.36),
                          (s*.436,altura-.31,z+.64)],.027,'cable',6)
    else:
        v.malla.caja(0,altura,z+.2,.51,.39,.5,'gris_bogie')


def piso(v,a,b,ya,yb,ancho=1.15,guia=False):
    """Rampa interior de transición entre plataformas a distinta cota."""
    if v.lejano or b-a<.08:
        return
    v.malla.cuadro([(-ancho,ya,a),(-ancho,yb,b),(ancho,yb,b),(ancho,ya,a)],
                    'tapizado:suelo',doble=True)
    if v.cerca and guia:
        for s in (-1,1):
            x=s*(ancho-.095)
            v.malla.tubo([(x,ya,a+.033),(x,ya+.89,a+.033),(x,yb+.89,b-.033),
                          (x,yb,b-.033)],.019,'aluminio',7)


def escalera(v, x, a, b, ya, yb, ancho=.756, color='tapizado:equipo'):
    """Tramo recto de acceso a un salón de dos pisos, con pasamanos."""
    if v.lejano or abs(b-a)<.15:
        return
    if not v.cerca:
        v.malla.cuadro([(x-ancho/2,ya,a),(x-ancho/2,yb,b),
                        (x+ancho/2,yb,b),(x+ancho/2,ya,a)],'tapizado:suelo',doble=True)
        return
    m=Malla()
    n=max(1,round(abs(yb-ya)/.164))
    p=(b-a)/n
    h=(yb-ya)/n
    for i in range(n):
        y=ya+h*i+max(0,h)
        z=a+p*(i+.5)
        m.caja(x,y-abs(h)/2-.016,z,ancho,abs(h)+.032,abs(p)+.001,color)
        m.caja(x,y+.002,z,ancho-.024,.008,abs(p)-.032,'tapizado:suelo')
        m.caja(x,y+.004,z-(abs(p)*.5-.017)*np.sign(p*h),ancho-.012,.009,.023,'amarillo')
    # Zancas laterales y fondo liso: por debajo no se ve el revés de los peldaños.
    baja=abs(h)+.075
    ci=np.sign(p)
    A,B=a-.012*ci,b+.012*ci
    for s in (-1,1):
        xs=x+s*(ancho/2+.006)
        m.cuadro([(xs,ya-baja,A),(xs,yb-baja,B),(xs,yb+.058,B),(xs,ya+.058,A)],'tapizado:pared',doble=True)
    m.cuadro([(x-ancho/2-.006,ya-baja,A),(x-ancho/2-.006,yb-baja,B),
              (x+ancho/2+.006,yb-baja,B),(x+ancho/2+.006,ya-baja,A)],'tapizado:pared',doble=True)
    for s in (-1,1):
        xa=x+s*(ancho/2-.022)
        m.tubo([(xa,ya,a),(xa,ya+.874,a),(xa,ya+.917,a+.043*np.sign(p)),
                (xa,yb+.917,b-.043*np.sign(p)),(xa,yb+.874,b),(xa,yb,b)],.019,'aluminio',8)
        m.cuadro([(xa,ya+.16,a),(xa,yb+.16,b),(xa,yb+.72,b),(xa,ya+.72,a)],
                 'vidrio_claro',doble=True)
        m.cilindro((xa,ya-.061,a),(xa,yb-.061,b),.046,'tapizado:equipo',7)
    v.malla.añadir(m.marcar(interior=True))


def cafeteria(v,a,b,suelo,techo):
    """Barra de servicio, vitrinas, mesas altas y cafetera de dos grupos."""
    if not v.cerca or b-a<4.2:
        return
    m=Malla()
    l=min(4.958,(b-a)*.53)
    z=a+(b-a)*.62
    m.caja(-.756,suelo+.489,z,1.055,.978,l,'tapizado:equipo',bisel=.062)
    m.caja(-.681,suelo+.976,z,1.187,.059,l+.054,'tapizado:mesa',bisel=.019)
    m.caja(-.209,suelo+.813,z,.061,.092,l-.019,'tapizado:asiento')
    m.caja(-.209,suelo+.274,z,.05,.058,l-.021,'tapizado:fuelle')
    m.caja(-.721,techo-.094,z,1.201,.191,l+.209,'tapizado:pared',bisel=.036)
    for x in (-.292,-.807):
        m.caja(x,techo-.192,z,.075,.016,l-.171,'interior_luz')
    for zn in np.linspace(z-l*.47,z+l*.47,5):
        m.caja(-.222,suelo+.55,zn,.036,.842,.016,'tapizado:fuelle')
    # Vitrina de botellas y estantes.
    for y in (suelo+1.068,suelo+1.362):
        m.caja(-.917,y,z-.726,.52,.034,1.304,'tapizado:mesa')
        for k in range(7):
            x=-1.014 if k%2 else -.86
            zk=z-1.228+.164*k
            color=('boton_verde','gris_bogie','tapizado:asiento2')[k%3]
            m.cilindro((x,y+.016,zk),(x,y+.185,zk),.037,color,8)
            m.cilindro((x,y+.185,zk),(x,y+.212,zk),.037,color,8,r2=.016)
            m.cilindro((x,y+.212,zk),(x,y+.246,zk),.016,color,8)
            m.cilindro((x,y+.065,zk),(x,y+.139,zk),.038,'blanco',8)
    m.caja(-.618,suelo+1.362,z-.726,.018,.615,1.315,'vidrio_claro')
    m.caja(-.905,suelo+1.211,z+.519,.349,.419,.839,'acero_oscuro',bisel=.041)
    m.caja(-.703,suelo+1.346,z+.519,.272,.144,.838,'aluminio',bisel=.018)
    m.caja(-.641,suelo+1.044,z+.519,.235,.048,.826,'gris_oscuro')
    for zz in (z+.32,z+.67):
        m.cilindro((-.635,suelo+1.208,zz),(-.635,suelo+1.278,zz),.048,'gris_oscuro',10)
        m.cilindro((-.612,suelo+1.233,zz),(-.495,suelo+1.233,zz),.015,'negro',8)
        m.cilindro((-.636,suelo+1.073,zz),(-.636,suelo+1.152,zz),.049,'blanco',10)
    # Repisa junto a la ventana y taburetes.
    m.caja(1.057,suelo+.981,(a+b)*.5,.394,.035,b-a-.641,'tapizado:mesa',bisel=.012)
    for zz in np.arange(a+1.036,b-.827,1.293):
        m.cilindro((.754,suelo,zz),(.754,suelo+.645,zz),.045,'aluminio',9)
        m.cilindro((.754,suelo+.635,zz),(.754,suelo+.711,zz),.159,'tapizado:asiento',12)
        m.cilindro((.754,suelo+.145,zz),(.754,suelo+.169,zz),.118,'gris_equipo',10)
    v.malla.añadir(m.marcar(interior=True))
