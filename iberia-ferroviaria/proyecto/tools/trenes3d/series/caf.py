"""CAF Civia, 449 y 599. Articulaciones, acceso PMR y tres formas de cabina.

El Civia monta bogies motores compartidos entre las cajas y bogies remolque
en las cabeceras. Se conserva esa estructura en el 449. El 599 es diésel y
lleva dos bogies bajo cada uno de sus tres coches y equipo propio bajo caja.
"""
from series.partes import *


def frente_civia():
    return MorroPlano(3.28,
        perfil=[(.512,.325),(.753,.15),(1.254,.064),(1.536,.047),(1.87,.074),
                (2.12,.154),(2.93,.488),(3.46,.75),(3.655,.89),(3.96,1.396)],
        vuelta=[(0,0),(.617,.04),(.976,.114),(1.225,.237),(1.47,.485)],
        arista=[(.5,.238),(1.3,.28),(1.92,.291),(2.7,.165),(3.46,.184),(3.9,.357)])


def morro_md(diesel):
    # La cabina del 599 es más tendida; las dos tienen un pequeño quiebro
    # a la altura de los faros y un portón continuo debajo.
    a=1.38 if diesel else 1.
    return MorroPlano(4.01 if diesel else 3.53,
        perfil=[(.529,.401),(1.,.05),(1.31,0.),(1.618,.032),(1.85,.137*a),
                (2.2,.289*a),(2.82,.656*a),(3.362,1.044*a),
                (3.609,1.292*a),(3.974,1.796*a)],
        vuelta=[(0,0),(.71,.033),(.913,.076),(1.174,.268),(1.471,.73)],
        arista=[(.5,.26),(1.22,.373),(1.71,.411),(2.94,.388),(3.9,.214)])


def capota(v):
    """Tapa cerrada del enganche automático, con el hueco del gancho de remolque."""
    if v.cerca:
        v.piel.junta(radios([(-.79,.617,.12),(.79,.617,.12),(.905,1.07,.2),(.846,1.462,.16),
                             (.39,1.249,.5),(-.39,1.249,.5),(-.846,1.462,.16),(-.905,1.07,.2)],6),
                     'frontal',ancho=.016,hondo=.010,cerrada=True)
        v.piel.abrir(ovalo(0,.79,.071,.092,18),'frontal',material='negro',canto='goma',hundido=.07,orden=9)


def testero_civia(v):
    c=v.piel
    # Contorno oval del panel oscuro, algo más cerrado por debajo.
    n=52 if v.cerca else 20
    a=np.arange(n)*2*np.pi/n
    x,y=[np.sign(f)*np.abs(f)**(2/2.35) for f in (np.cos(a),np.sin(a))]
    escudo(v,[(1.141*p*(1-.07*max(0,-q)),2.741+1.012*q) for p,q in zip(x,y)])
    luna=radios([(-1.013,3.204,.17),(1.013,3.204,.17),(.993,2.788,.195),
                 (.815,2.307,.21),(-.815,2.307,.21),(-.993,2.788,.195)],6)
    marco_frontal(v,luna,junta=.031)
    indicador(v,2.089,1.219,.17)
    if v.cerca:
        for s in (-1,1):
            v.limpia((.673,2.298),(.778,2.68),((.852,3.104),(.701,2.346)),72,lado=s)
    banda_lateral(v,[(1.228,2.345,.051),(1.784,2.368,.046),(1.845,3.215,.063),(1.372,3.175,.113)])
    # Óptica superior central y dos ópticas independientes en cada costado.
    faro_alto(v,.097,3.461,.056)
    a=9 if v.cerca else 4
    for x,y,r,s in ((.882,1.828,.067,-.079),(1.131,2.035,.069,-.064)):
        cont=ovalo(x,y,.155,.07,a*2,2.42)
        d=np.array(cont)-[x,y]
        ang=.648 if x<1 else .755
        b=d@np.array([[math.cos(ang),math.sin(ang)],[-math.sin(ang),math.cos(ang)]])+[x,y]
        v.faro(b.tolist(),lamparas=[(x+.033,y+.024,r*.687)],
               pilotos=[(x-.047,y-.036,.035)],hondo=.089,junta=.011)
    capota(v)
    if not v.lejano:
        for s in (-1,1):
            v.malla.caja(s*1.061,1.038,.269,.475,.509,.369,'carroceria:caja',bisel=.061)
            for i in range(3 if v.cerca else 0):
                v.malla.caja(s*1.061,.942+.081*i,.079,.362,.017,.041,'carroceria:caja',bisel=.007)
        v.malla.añadir(quitapiedras([(0,.139),(.619,.196),(.973,.265),(1.26,.548)],
                                   .283,.768,'gris_oscuro',vuelo=.071))
    if v.cerca:
        c.junta([(1.06,1.29),(1.08,1.95),(1.138,2.21),(1.219,2.46),(1.307,3.13),
                 (1.824,3.453),(2.086,3.594)],ancho=.013)
        for x,y,r in ((.735,3.448,.046),(.047,1.827,.028)):
            c.abrir(ovalo(x,y,r,r*.79,16),'frontal',material='gris_bogie',canto='goma',hundido=.008,orden=9)
    servicio(v,2.143,1.179,3.303,w=.68,ventana=False)
    return 0.63,2.41,1.353,2.176


def testero_md(v,diesel):
    c=v.piel
    escudo(v,[(-.896,1.733,.166),(.896,1.733,.166),(.837,2.767,.395),
              (.711,3.645,.135),(.585,3.887,.136),(-.585,3.887,.136),
              (-.711,3.645,.135),(-.837,2.767,.395)])
    luna=radios([(-.716,2.316,.034),(.716,2.316,.034),(.648,3.119,.037),(-.648,3.119,.037)],5)
    marco_frontal(v,luna,junta=.047,limpia=((.017,2.206),(-.35,2.701),((-.59,3.024),(-.069,2.381)),71))
    indicador(v,3.279,1.091,.145)
    escudo(v,[(-.40,3.50,.10),(.40,3.50,.10),(.36,3.72,.10),(-.36,3.72,.10)],'negro',3.)
    faro_alto(v,.095,3.609,.067)
    # Ópticas de esquinas redondeadas, algo tumbadas hacia fuera.
    v.faro(radios([(.475,1.875,.07),(.735,1.845,.08),(.775,2.115,.06),(.515,2.13,.06)],5),
           lamparas=[(.625,2.005,.085)],pilotos=[(.66,1.90,.03)],hondo=.113)
    z=2.349 if diesel else 2.109
    banda_lateral(v,[(z,2.063,.025),(z+.453,2.063,.033),(z+.453,2.903,.031),(z,2.903,.041)])
    if v.cerca:
        compuerta=radios([(-.834,.63,.096),(.834,.63,.096),(.834,1.417,.12),
                         (.74,1.655,.22),(-.74,1.655,.22),(-.834,1.417,.12)],6)
        c.junta(compuerta,'frontal',ancho=.022,hondo=.013,cerrada=True)
        c.junta(ovalo(0,1.99,.27,.115,26),'frontal',cerrada=True,ancho=.009)
        c.abrir(ovalo(0,1.98,.035,.035,12),'frontal',material='negro',hundido=.03,orden=9)
        franja_testero(v, [(-.832,1.057),(-.538,1.029),(0,1.016),(.538,1.029),(.832,1.057)],.01)
        c.junta([(1.029,.941),(1.16,1.514),(1.407,1.906),(1.745,2.244),(z-.1,2.919),(z+.19,3.211)],ancho=.01)
        c.junta(rect(z-.62,2.254,z-.17,2.673,.025,3),cerrada=True,ancho=.009)
        for lado in (-1,1):
            p,n=c.en(.106,.926,'frontal',lado,.016)
            v.malla.cilindro(p,p+n*.045,.027,'acero_oscuro',8)
            v.malla.tubo([p,p+np.array((-.049,-.129,-.062)),p+np.array((-.067,-.147,.025))],.012,'cable_rojo',6)
        servicio(v,z+.973,1.167,3.202,.697,ventana=False)
    if not v.lejano:
        for s in (-1,1):
            # Topes de absorción que sobresalen a cada lado del portón.
            v.malla.caja(1.17*s,1.113,.43,.40,.31,.50,'carroceria:caja',bisel=.07)
        v.malla.añadir(quitapiedras([(0,.64),(.838,.686),(1.138,.934),(1.236,1.571)],.207,.781,'gris_oscuro',vuelo=.057))
    return (.984 if diesel else .736),z+.871,1.427,2.142


def cajon(v,es_civia,diesel):
    h=3.817 if es_civia else 3.914
    w=1.47
    # Esquinas del bastidor y cornisa. El piso bajo se encaja entre los
    # rodajes compartidos del remolque central.
    return [(0,.524),(w-.202,.524,.105),(w-.054,.86,.206),(w,1.119,.083),
            (w,2.838,.66),(w-.064,3.318,.239),(w-.127,h-.211,.31),
            (w-.39,h-.034,.312),(.602,h,.331),(0,h)]


def techo(v):
    nivel=v.nivel
    diesel=v.tren.id=='r599'
    civia=v.tren.id=='r465'
    largo=v.largo
    h=3.965 if diesel else 4.265
    if diesel:
        equipo_techo(v,4.35 if v.cabina else .42,(largo/2)-1.6,.226,2.144,2,(4 if v.cerca else 0),(.8,.36))
        equipo_techo(v,largo-7.9,largo-.359,.215,2.173,2,4,(.85,.3))
        if v.cerca:
            for x in (-.68,.64):
                v.malla.cilindro((x,3.857,largo*.594),(x,4.103,largo*.594),.081,'acero_oscuro',11)
                v.malla.cilindro((x,4.104,largo*.594),(x,4.109,largo*.594),.063,'negro',10)
    else:
        # Cada lado tiene una aleta que sigue la cubierta y oculta los cofres.
        z0=1.958 if v.cabina and civia else 3.287 if v.cabina else .18
        z1=largo-.165
        superior=4.163 if civia else 4.148
        for s in (-1,1):
            perfil=[(z0,v.alto-.254),(z0+.671,superior-.15),(z0+.835,superior-.038),
                    (z0+1.052,superior),(z1-.314,superior),(z1,superior-.243),(z1,v.alto-.247)]
            v.malla.prisma(perfil,'x',s*1.052-.048,s*1.052+.048,
                           'gris_oscuro' if civia else 'carroceria:techo')
            if v.cerca:
                n=max(1,int((z1-z0-1.6)/1.64))
                for i in range(n):
                    z=z0+1.09+i*1.64
                    for j in range(6):
                        v.malla.caja(s*1.106,superior-.268+j*.039,z+.748,.014,.014,1.492,'gris_equipo')
        fin=largo-4.726 if v.cabina else largo-.845
        v.malla.añadir(caja_techo((fin+z0+1.6)/2,fin-z0-1.6,1.77,h-v.alto-.037,
                               v.alto-.014,'gris_equipo',rejas=3,ventiladores=5 if civia else 4,nivel=nivel))
        if v.cabina:
            v.pantografo(0,largo-1.615,v.alto-.018,'dsa200',sentido=-1,alto_aislador=.153)
            subestacion(v,largo-1.615)
        # Techo fijo, incluidos los remates de las turbinas de ventilación.
        v.ficha['alto_fijo']=h
    if v.cerca:
        if v.cabina:
            v.malla.añadir(antena(3.566,v.alto-.02,'aleta'))
            v.malla.añadir(antena(4.174,v.alto-.011,'seta'))
        elif not diesel:
            v.malla.añadir(linea_techo([(-.84,h-.043,.459),(-.84,h-.043,largo-.394)],base=v.alto-.168))


def plataformas(v,civia,diesel):
    l=v.largo
    bajo=v.id=='accesible'
    if civia:
        centros=[6.852,l-3.385] if v.cabina else [3.398,l-3.398]
        ancho=1.3
    elif diesel:
        centros=[9.325] if v.cabina else [l*.5]
        ancho=1.027
    else:
        centros=[10.963] if v.cabina else [l*.5]
        ancho=1.051
    suelo=.712 if bajo else 1.167 if civia else 1.224
    y0=suelo+.737
    y1=suelo+1.707 if civia else suelo+1.616
    ypuerta=suelo-.044 if bajo else .942 if civia else 1.01
    techo=3.197 if bajo else 3.387
    for z in centros:
        hojas(v,z,ancho,ypuerta,3.146 if bajo else 3.275 if civia else 3.343,
              (y0,y1),2 if civia else 1, 'recta',1 if z<l/2 else -1)
    fuera=ancho/2+.299
    division=[3.03 if civia and v.cabina else 3.814 if v.cabina else .087]
    for z in centros:
        division.extend((z-fuera,z+fuera))
    division.append(l-.086)
    zonas=[]
    for i,(a,b) in enumerate(zip(division[::2],division[1::2])):
        alto=bajo and i in (0,len(centros))
        piso_alto=1.167 if civia else 1.224
        elev=piso_alto if alto else suelo
        yi=(piso_alto+.727) if alto else y0
        yf=(piso_alto+1.656) if alto else y1
        pared0= .474 if i==0 and v.cabina else .43 if i==0 else .19
        pared1=.425 if i==len(centros) else .19
        w0,w1=a+pared0,b-pared1
        if w1-w0>.70:
            n=max(1,round((w1-w0)/(1.46 if civia else 1.75)))
            vent=ventanas(v,w0,w1,yi,yf,n,.096 if civia else .074,radio=.037,corrida=True)
        else:
            vent=[]
        zonas.append((a,b,elev,(yi,yf),vent))
    return zonas,centros,fuera,suelo,techo


def interior(v,zonas,centros,fuera,suelo,techo):
    bajo=v.id=='accesible'
    civia=v.tren.id=='r465'
    if civia:
        plazas=[12,42,12] if v.cabina else [4,25,4] if bajo else [12,32,12]
    elif v.tren.id=='s449':
        plazas=[22,38] if v.cabina else [15,16] if bajo else [28,28]
    else:
        plazas=[16,51] if v.cabina else [26,27]
    v.ficha['plazas']=sum(plazas)
    for i,(a,b,elev,yv,huecos) in enumerate(zonas):
        rampa=bajo and i in (0,len(centros))
        margen=min(2.044,(b-a)*.57) if rampa else 0
        a1,b1=(a,b-margen) if margen and i==0 else (a+margen,b) if margen else (a,b)
        if b1-a1>.72:
            paso=.875 if civia else .93
            dist='2+1' if bajo and civia and i==1 else '2+2'
            interior_viajeros(v,a1,b1,elev,3.378 if rampa else techo,yv,huecos,
                              dist,paso=paso,mesas=() if civia or b1-a1<5.4 else ((a1+b1)/2,),
                              maletero=not civia,alto_butaca=1.024 if civia else 1.157,asiento=.46,
                              abierto=civia,plazas=plazas[i],enfrentadas=civia)
        if margen:
            if i==0:
                piso(v,b1,b,elev,suelo,ancho=1.274,guia=True)
            else:
                piso(v,a,a1,suelo,elev,ancho=1.274,guia=True)
    for z in centros:
        v.vestibulo(z-fuera,z+fuera,suelo,techo,puerta_sala=(None,None) if civia else (True,True))
        if v.cerca and civia:
            barras(v,[z-.4,z+.4],suelo,techo,xs=(0.,),horizontal=True)
    if v.cerca:
        # Luminarias longitudinales y barras de sujeción de los coches urbanos.
        a=zonas[0][0]
        if civia:
            for s in (-1,1):
                v.malla.cilindro((.624*s,techo-.19,a),(.624*s,techo-.19,v.largo-.2),.019,'aluminio',7)
                for z in np.arange(a+.273,v.largo-.218,1.47):
                    v.malla.cilindro((.624*s,techo-.19,z),(.624*s,techo,z),.014,'aluminio',6)
                if bajo and s==1:
                    for z in np.arange(centros[0]+2.31,centros[-1]-1.1,1.9):
                        v.malla.cilindro((s*.78,suelo+.526,z),(s*.78,techo,z),.021,'tapizado:pasamanos',7)
        assert sum(i['pieza'].startswith('butaca-') for i in v.instancias)==sum(plazas)
        if bajo:
            # Plaza reservada a silla de ruedas junto al acceso.
            z=centros[0]+1.255
            v.malla.caja(.98,suelo+.022,z,.64,.018,1.165,'gris_oscuro',tinte=0x456b8c)


def coche(t,vid):
    v=t.vehiculo(vid)
    civia=t.id=='r465'
    diesel=t.id=='r599'
    l=v.largo
    morro=(frente_civia() if civia else morro_md(diesel)) if v.cabina else None
    v.casco(cajon(v,civia,diesel),morro)
    if v.cabina:
        z0,z1,piso_cab,pupitre=testero_civia(v) if civia else testero_md(v,diesel)
    zonas=plataformas(v,civia,diesel)
    # Una sola suspensión por hueco. La última caja gira 180 grados.
    if diesel:
        a=4.638 if v.cabina else 3.294
        b=l-3.294
        bogies(v,[a,b],nombre='motor' if v.cabina else 'portador',altura=1.057)
        bajos(v,a+2.10,b-2.10,.565,.932,rejas=(0,2,3,7))
        if v.cerca:
            for z in (a+2.858,b-2.875):
                v.malla.caja(0,.499,z,1.87,.186,1.804,'gris_oscuro',bisel=.024)
    else:
        sep=t.cab['separacion']
        a=3.63 if civia else 4.302
        if v.cabina:
            bogies(v,[a],nombre='portador',altura=1.094)
        else:
            liberar(v,.01,1.941,1.092)
        liberar(v,l-.01,1.941,1.092)
        bogies(v,[l+sep/2],compartido=True,altura=None)
        bajos(v,a+2.15 if v.cabina else 2.111,l-2.11,.572,.916,rejas=(1,3,6))
    techo(v)
    articular(v,1.167 if civia else 1.224,3.368,'fin' if v.cabina else 'ambos')
    v.cerrar_casco()
    if not v.lejano:
        if v.cabina:
            cabina(v,z0,z1,piso_cab,1.058,pupitre,techo=3.384)
            piso(v,z1,zonas[0][0][0],piso_cab,zonas[3],ancho=1.17)
        interior(v,*zonas)


def montar(t,nivel):
    diesel=t.id=='r599'
    registrar_fuelle(t,nivel,1.178 if t.id=='r465' else 1.224,3.368,1.065)
    registrar_bogies(t,nivel,1668,.421 if not diesel else .438,2.475,
                     'cuna' if t.id=='r465' else 'sobre',motor=True)
    registrar_bogies(t,nivel,1668,.421 if not diesel else .438,2.475,'sobre','portador',False)
    for vid in t.datos:
        coche(t,vid)


def definir(id_):
    civia,diesel=id_=='r465',id_=='r599'
    nombre={'r465':'Serie 465 · Civia','s449':'Serie 449 · Media Distancia','r599':'Serie 599 · Media Distancia'}[id_]
    largo=98.05 if civia else 75.93 if diesel else 98.06
    sep=.5 if not diesel else .635
    lc=22.15 if civia else (25.544 if diesel else 22.155)
    lm=round((largo-2*lc-sep*(2 if diesel else 4))/(1 if diesel else 3),3)
    vehiculos=[dict(id='cabeza',largo=lc,cabina=True),dict(id='accesible',largo=lm)]
    formado=[dict(vehiculo='cabeza',pantos=[] if diesel else ['abajo'])]
    if not diesel:
        vehiculos.append(dict(id='remolque',largo=lm))
        formado.append(dict(vehiculo='remolque'))
    formado.append(dict(vehiculo='accesible'))
    if not diesel:
        formado.append(dict(vehiculo='remolque',girado=True))
    formado.append(dict(vehiculo='cabeza',girado=True,pantos=[] if diesel else ['arriba']))
    cot=cotas(largo, None if diesel else 2.94)
    if not diesel:
        cot.append(('altura fija sobre el carril','cabeza.alto_fijo',4.265))
    alias=('s465','civia','r464','r463','s464','s463') if civia else ('s599',) if diesel else ('r449',)
    nota='La pieza de acceso central y su rampa representan la zona para viajeros con movilidad reducida. '
    if diesel:
        nota+='La anchura y la altura del 599 se estiman a partir de las fotografías.'
    else:
        nota+='Bogies compartidos y equipos de cubierta. Los remates de ventilación completan la altura fija indicada.'
    ref='https://www.renfe.com/es/es/cercanias/cercanias-madrid/rodajes/unidad-465'
    extras=[dict(que='paso libre de puerta',modelo='cabeza.puertas.0.ancho',real=1.3,fuente=ref)] if civia else []
    t=ficha(id_,nombre,vehiculos,formado,cot,1668,sep,articulo='Civia' if civia else None,
            alias=alias,notas=nota,referencias=[ref] if civia else [],extras=extras)
    t.cab.update(ejes=12,plazas=277 if civia else 187 if diesel else 263,vmax=120 if civia else 160)
    if not diesel:
        t.cab['tensiones']=['3 kV CC']
    libreas=('cercanias-antigua','cercanias-nueva','rodalies-antigua','lottu-antigua') if civia else ('regional-antigua','regional-nueva')
    def ajustes(familia,epoca):
        if civia:
            todo=dict(y_faldon=.941,y_techo=3.529,y_franja=1.153,grosor_franja=.173,y_bajos=.788)
            cab=dict(frontal='redondo',y_luna0=2.307,y_luna1=3.204,y_anillo=1.592,
                     z_anillo=1.491,z_codo=2.569,z_marca=2.06,
                     y_marca=1.646,y_rotulo=1.82,z_rotulo=2.103,capota=1.17,y_emblema=1.362,
                     y_frente=1.19 if epoca=='nueva' else 1.37 if familia=='rodalies' else .985)
            return {'*':todo,'cabeza':cab,'accesible':dict(bici=1)}
        todo=dict(y_faldon=.965,y_techo=3.617,y_franja=1.067,grosor_franja=.145,y_bajos=.758)
        cab=dict(y_frente=1.36,alto_frente=.185,y_antifaz=1.743,y_luna0=2.316,y_luna1=3.119,
                 d_frente=.315,capo=False,emblema_morro=(1.433,1.65))
        if diesel:
            cab['ancho_antifaz']=.87                  # dentro de las caras que miran al frente
        if diesel and epoca=='nueva':
            # Cuña del techo sobre la cabina: el morro conserva el color de la caja.
            cab['mascara']=[(4.03,3.745),(2.9,3.73),(2.2,3.70),(1.75,3.585),(1.75,9),(4.03,9)]
        return {'*':todo,'cabeza':cab,'accesible':dict(y_rotulo=1.321)}
    return t,montar,libreas,ajustes
