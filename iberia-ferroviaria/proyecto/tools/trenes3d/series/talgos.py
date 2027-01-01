"""Composiciones Talgo. Tractoras Bo'Bo', rodales independientes, piso bajo.

El perfil alar del 112, la cabina del 130 y el capó del 106 se dibujan por
separado. La rama 730 comparte con la 130 únicamente sus dos cabezas.
"""
from series.partes import *


def morro_112():
    # Pico plano y transición a la joroba de la cabina. En la sección de
    # z=4,10 se combinan la repisa exterior y el cuello de la luna.
    cintura=Seccion([(0,.54),(.98,.54,.24),(1.32,.81,.24),(1.36,1.30,.26),
                    (1.20,1.98,.37),(.98,2.24,.14),(.89,2.66,.35),(.58,2.86,.24),(0,2.88)])
    return Morro(7.7,
        techo=[(0,1.02),(.035,1.145),(.16,1.322),(.52,1.475),(1.14,1.682),
               (2.12,2.016),(3.28,2.36),(3.67,2.476),(4.12,2.961),(4.64,3.588),
               (4.92,3.798),(5.44,3.968),(6.20,3.997)],
        bajo=[(0,1.02),(.048,.89),(.18,.75),(.54,.686),(1.25,.601),(2.62,.49),(4.60,.434)],
        planta=[(0,0),(.022,.406),(.09,.79),(.28,1.042),(.68,1.134),
                (1.6,1.217),(3.,1.302),(4.26,1.379),(5.8,1.435)],
        cintura=[(0,1.02),(.67,1.055),(2.48,1.165),(4.1,1.312),(6.36,1.78)],
        formas=[(0,2.36,2.62),(.33,3.90,3.2),(1.52,4.14,3.6),(3.4,3.7,4.6),
                (4.10,cintura),(5.30,2.5,4.52),(6.94,3.15,4.55)],tol=.003)


def cara_112(v):
    c=v.piel
    cristal=radios([(-.64,2.561,.095),(.64,2.561,.095),(.661,3.414,.095),
                    (.47,3.631,.208),(-.47,3.631,.208),(-.661,3.414,.095)],5)
    visera=radios([(-.58,3.64,.05),(.58,3.64,.05),(.53,3.742,.04),(-.53,3.742,.04)],3)
    marco_frontal(v,cristal,visera,junta=.037,limpia=((.46,2.56),(.22,2.99),((-.12,2.7),(.50,3.315)),-53))
    banda_lateral(v,[(4.12,2.521,.045),(5.70,2.682,.12),(5.927,3.018,.16),
                      (5.70,3.428,.17),(5.26,3.464,.14),(4.86,3.23,.09)])
    # Ópticas rectangulares ligeramente trapezoidales, integradas en el pico.
    v.faro(radios([(.563,1.54,.035),(1.012,1.51,.045),(1.087,1.937,.055),(.68,1.964,.025)],4),
           lamparas=[(.892,1.814,.071),(.953,1.678,.048)], pilotos=[(.74,1.783,.053)],hondo=.145)
    cierre_morro(v,.775,1.425,.882,True,.106)
    if v.cerca:
        for i in (.196,):
            c.abrir([(i-.118,2.184),(i+.057,2.186),(i+.082,2.341),(i-.107,2.345)],'frontal',
                    material='negro',hundido=.022,canto='goma',orden=7,nombre='toma de aire')
        for s in (-1,1):
            # Señal de acceso al depósito del limpiaparabrisas y raíl de desagüe
            a=c.linea_sobre([(3.06,1.68),(3.84,1.865),(4.61,2.08),(5.64,2.585)],'lateral',s,.008)
            v.malla.tubo(a,.014,'acero_oscuro',6)
            c.abrir([(3.41,1.387),(3.87,1.419),(3.86,1.572)],'lateral',
                    material='negro',lados='derecho' if s>0 else 'izquierdo',hundido=.022,orden=7)
        c.junta([(4.3,.57),(4.33,1.561),(4.76,1.91),(5.83,2.48),(6.08,2.93),(6.08,3.42)],ancho=.012)
    if not v.lejano:
        v.malla.añadir(quitapiedras([(0,.71),(.68,.77),(.95,.976),(1.07,1.42),(1.13,2.45)],
                                  .20,.742,'gris_bogie',vuelo=.105))
        if v.cerca:
            for x in (-.48,.48):
                for i in range(3):
                    v.malla.caja(x,.348+.07*i,.722,.28,.036,.056,'negro')
    return 3.74,6.17,6.524,1.828


def morro_130():
    # Trampilla de enganche redondeada y dos quiebros en el perfil vertical.
    return Morro(5.77,
        techo=[(0,1.144),(.024,1.285),(.10,1.423),(.34,1.545),(.86,1.721),
               (1.88,2.165),(2.34,2.328),(2.59,2.561),(3.4,3.628),
               (3.68,3.866),(4.13,4.002),(4.82,4.026)],
        bajo=[(0,1.144),(.034,.952),(.18,.756),(.64,.62),(1.53,.504),(3.44,.43)],
        planta=[(0,0),(.033,.352),(.17,.715),(.44,.974),(.98,1.154),
                (1.92,1.276),(3.03,1.407),(4.39,1.464)],
        cintura=[(0,1.144),(.6,1.156),(2.603,1.39),(4.43,1.716)],
        formas=[(0,2.19,2.27),(.51,2.53,2.25),(1.65,3.01,2.97),
                (2.50,3.53,3.06),(3.69,2.85,4.13),(4.96,3.15,4.56)])


def cara_130(v):
    c=v.piel
    cristal=radios([(-.646,2.535,.125),(.646,2.535,.125),(.69,3.437,.074),(-.69,3.437,.074)],5)
    visera=radios([(-.683,3.468,.023),(.683,3.468,.023),(.595,3.817,.102),(-.595,3.817,.102)],4)
    marco_frontal(v,cristal,visera,junta=.041,limpia=((0,2.453),(-.244,2.879),((-.484,3.22),(.015,2.594)),58))
    banda_lateral(v,[(2.847,2.465,.05),(4.109,2.621,.19),
                     (4.377,3.09,.23),(3.759,3.486,.12),(3.574,3.41,.03)])
    faro_alto(v,.153,3.624,.082)
    # Óptica en gota sobre el hombro: punta hacia el enganche y vientre atrás.
    v.faro(radios([(.50,1.475,.03),(1.18,1.50,.20),(1.70,1.70,.13),(1.72,1.945,.10),
                   (1.25,1.86,.3)],6),vista='lateral',
           lamparas=[(1.47,1.77,.088)],pilotos=[(1.14,1.66,.055)],hondo=.13,
           fondo='gris_oscuro',vidrio='vidrio_claro',junta=.016)
    cierre_morro(v,.667,1.45,.768,False,-.142)
    if v.cerca:
        for i in range(5):
            y=2.012+i*.055
            c.abrir(rect(-.462,y,.462,y+.037,.012,2),'frontal',material='negro',
                    hundido=.026,canto='gris_oscuro',orden=7,nombre='toma de aire')
        c.junta([(2.014,.65),(2.045,1.434),(2.097,1.88),(2.45,2.322),(3.37,2.48),(4.216,3.023)],ancho=.01)
        c.abrir([(2.312,1.506),(2.756,1.561),(2.754,1.698)],'lateral',material='negro',hundido=.015,orden=7)
        c.abrir(ovalo(0,.82,.078,.043,16),'frontal',material='negro',hundido=.052,canto='negro',orden=11)
    if not v.lejano:
        v.malla.añadir(quitapiedras([(0,.36),(.47,.44),(.82,.78),(.95,1.24),(1.04,2.62)],.208,.63,'gris_bogie'))
        if v.cerca:
            for s in (-1,1):
                for j in range(4):
                    v.malla.caja(.27*s,.315+.055*j,.355,.343,.023,.063,'negro',giro=(0,-s*9,0))
    return 2.74,4.41,4.878,1.772


def morro_106():
    return Morro(6.88,
        techo=[(0,.744),(.014,.958),(.132,1.258),(.363,1.534),(.786,1.879),
               (1.592,2.356),(2.449,2.918),(3.61,3.508),(4.705,3.815),(5.641,3.871)],
        bajo=[(0,.744),(.027,.651),(.138,.544),(.49,.444),(1.053,.366),(2.57,.352),(4.82,.398)],
        planta=[(0,0),(.047,.415),(.192,.722),(.595,.98),(1.314,1.212),
                (2.43,1.379),(3.618,1.459),(5.16,1.493)],
        cintura=[(0,.744),(.85,1.013),(2.46,1.283),(4.637,1.743)],
        formas=[(0,2.52,2.12),(.54,2.34,3.2),(1.52,2.484,3.875),
                (2.77,2.648,4.088),(4.47,2.883,4.421),(5.47,3.05,4.87)])


def cara_106(v):
    c=v.piel
    cristal=radios([(-.725,2.593,.12),(.725,2.593,.12),(.781,3.408,.156),(-.781,3.408,.156)],6)
    visera=radios([(-.77,3.451,.055),(.77,3.451,.055),(.705,3.614,.11),(-.705,3.614,.11)],4)
    marco_frontal(v,cristal,visera,junta=.04,limpia=((.48,2.581),(.242,2.964),((.545,2.678),(-.06,3.249)),62))
    banda_lateral(v,[(2.631,2.403,.077),(4.282,2.575,.163),(4.442,3.125,.114),
                     (3.889,3.265,.113),(3.419,3.107,.11)])
    v.faro(radios([(.62,1.763,.071),(.829,1.606,.079),(1.097,1.745,.165),
                   (1.126,2.032,.127),(1.01,2.163,.095)],6),
           lamparas=[(.946,1.846,.098),(.992,1.99,.052)],pilotos=[(.832,1.789,.049)],hondo=.13,fondo='gris_oscuro')
    faro_alto(v,.106,2.39,.07)
    cierre_morro(v,.469,1.559,.894,True,.155)
    if v.cerca:
        for j in range(5):
            c.abrir(rect(-.453,2.002+j*.048,.453,2.028+j*.048,.009,2),'frontal',
                    material='negro',hundido=.022,canto='gris_oscuro',orden=7)
        for z,y in ((1.85,1.008),(2.91,1.071),(4.016,1.44)):
            c.junta(rect(z-.275,y-.169,z+.275,y+.169,.038,3),cerrada=True,ancho=.008)
            for s in (-1,1):
                for a,b in ((-.23,-.13),(-.23,.13),(.23,-.13),(.23,.13)):
                    p,n=c.en(z+a,y+b,'lateral',s)
                    v.malla.tornillos([p],n,.012,.005,'gris_equipo',6)
        c.junta([(1.29,.934),(1.42,1.512),(1.855,1.934),(2.437,2.28),(3.921,3.425)],ancho=.010)
    if not v.lejano:
        v.malla.añadir(quitapiedras([(0,.422),(.83,.646),(1.06,1.051),(1.19,3.72)],.215,.442,'gris_oscuro',vuelo=.034))
    return 2.194,4.628,5.092,1.782


def rodal(v):
    z=v.largo+v.tren.cab['separacion']/2
    v.poner_pieza('rodal',z=z,union=True,bogie=1)
    if v.cerca:
        v.poner_pieza('semiejes',z=z,y=.44,radio=.44,union=True)


def tractora(t,nivel):
    v=t.vehiculo('cabeza')
    pato,abril=t.id=='s112',t.id=='s106'
    perfil,cara=(morro_112,cara_112) if pato else (morro_106,cara_106) if abril else (morro_130,cara_130)
    h,w=(4.,2.942) if pato else (3.88,3.0) if abril else (4.03,2.96)
    v.casco(seccion(w,h,.424,1.09,.113,.72),perfil())
    inicio,tabique,puerta,emblema=cara(v)
    servicio(v,puerta,y0=1.20,y1=3.485,w=.682,ventana=False)
    z1, z2=(6.12 if pato else 4.93 if abril else 4.51),v.largo-2.85
    bogies(v,[z1,z2],altura=1.015)
    bajos(v,z1+2.18,z2-2.18,.476,.94,(0,3))
    if not v.lejano:
        n=6 if pato or abril else 4
        paso=(v.largo-puerta-1.10)/n
        for i in range(n):
            z=puerta+.705+paso*i
            v.rejilla((z,h-.56,z+paso-.055,h-.313),laminas=6,hondo=.029)
            if v.cerca:
                v.piel.junta([(z-.029,h-.7),(z-.029,h-.172)],ancho=.011)
        if v.cerca:
            for p in (v.largo-.604,puerta+1.23):
                v.piel.junta(rect(p-.193,1.41,p+.193,1.84,.016,2),cerrada=True)
            v.malla.añadir(antena(puerta+.15,h-.012))
            v.malla.añadir(antena(puerta+1.25,h-.006,'seta'))
    # En la 112 un solo pantógrafo de alterna por cabeza. Las bitensión
    # incorporan además un pantógrafo de continua en sentido opuesto.
    p=v.largo-2.01
    v.pantografo(0,p,h-.015,'dsa350',sentido=-1,alto_aislador=.11)
    subestacion(v,p,-1)
    if not pato:
        q=puerta+2.353
        v.pantografo(1,q,h-.015,'dsa200',sentido=1,alto_aislador=.115)
        subestacion(v,q,1)
    a=puerta+2.014 if pato else q+2.97
    b=p-2.89
    if b>a+.6:
        v.malla.añadir(caja_techo((a+b)/2,b-a,1.382,.102,h-.044,
                              ventiladores=3 if b-a>4 else 1,nivel=nivel))
        if v.cerca:
            v.malla.añadir(linea_techo([(.93,h+.14,a),(.93,h+.14,b)],base=h-.105))
    articular(v,t.suelo,t.techo,None)
    if t.id!='s730':
        rodal(v)
    v.cerrar_casco()
    if not v.lejano:
        cabina(v,inicio,tabique,suelo=1.68 if pato else 1.57,ancho=.967,pupitre=2.384,techo=3.467)
        if v.cerca:
            v.malla.caja(0,1.76,tabique+.032,2.35,1.4,.039,'gris_oscuro')
            for x in (-1,1):
                v.malla.caja(.81*x,2.45,tabique-.023,.257,.41,.048,'gris_bogie')
                v.malla.caja(.81*x,2.45,tabique-.047,.213,.33,.007,'negro')


def pasajero(t,nivel,id_='remolque'):
    v=t.vehiculo(id_)
    abr=t.id=='s106'
    extremo=id_.startswith('extremo')
    bar=id_=='cafeteria'
    primera=id_=='preferente' or extremo and '-avlo' not in id_
    h,w=(3.33,3.2) if abr else (3.365,2.942)
    v.casco(seccion(w,h,.425 if abr else .503,1.003,.108,.41,.112))
    yv=(1.448,2.345) if abr else (1.563,2.382)
    puerta=1.357 if abr else 1.428
    hojas(v,puerta,.962 if abr else .839,t.suelo-.066,t.techo+.074,yv,
          vent='recta',sentido=1)
    a,b=puerta+1.15,v.largo-1.35
    if extremo:
        a+=.34
    huecos=ventanas(v,a,b,*yv,6 if abr else 5,marco=.096,hueco=.133,radio=.064,corrida=True)
    for z in (.03,v.largo-.03):
        liberar(v,z,.815,.893)
    bajos(v,.91,v.largo-.91,y0=.532,y1=.867,rejas=(2,5))
    if v.cerca:
        for z in (.79,v.largo-.84):
            v.piel.junta([(z,.915),(z,h-.137)],ancho=.009)
        for z in (v.largo-3.397,v.largo-2.45):
            v.rejilla((z,2.74,z+.899,3.018),laminas=7)
        v.malla.añadir(caja_techo(v.largo-2.52,3.56,1.568,.068,h-.04,ventiladores=2,nivel=nivel))
    articular(v,t.suelo,t.techo,'fin' if extremo else 'ambos')
    rodal(v)
    v.cerrar_casco()
    if not v.lejano:
        v.vestibulo(.065,puerta+.822,t.suelo,t.techo,puerta_sala=(not extremo,True))
        if bar:
            interior_viajeros(v,puerta+.824,v.largo-.053,t.suelo,t.techo,yv,huecos,'sin',
                              maletero=False,vista='cafeteria',nombre='Cafetería')
            cafeteria(v,puerta+.824,v.largo-.053,t.suelo,t.techo)
            return
        clase='2+2' if abr else '2+1'
        dist=clase if primera else ('3+2' if abr else '2+2')
        interior_viajeros(v,puerta+.824,v.largo-.394,t.suelo,t.techo,yv,huecos,dist,
                          paso=.831 if abr else .916,mesas=() if abr else ((a+b)/2,),
                          asiento=.451 if abr and primera else .409 if abr else .475,
                          alto_butaca=1.143,plazas=v.ficha['plazas'],
                          vista='preferente' if primera else 'salon',
                          nombre='Preferente' if primera else 'Salón')
        piso(v,v.largo-.394,v.largo,t.suelo,t.suelo,1.206)
        if v.cerca:
            # Bastidores detrás del último par de asientos.
            for s in (-1,1):
                for y in (.16,.64,1.12):
                    v.malla.caja(s*.867,t.suelo+y,v.largo-.359,.63,.033,.356,'aluminio')


def cet(t,nivel):
    """Coche extremo técnico del 730. El bogie está junto a la tractora."""
    v=t.vehiculo('cet')
    v.casco(seccion(2.957,3.82,.468,1.08,.14,.536))
    bogies(v,[2.694],'portador',altura=1.05)
    liberar(v,v.largo-.03,.81,.891)
    bajos(v,4.983,v.largo-.94,.514,.928,rejas=(1,3,5))
    if not v.lejano:
        for i,(z,l) in enumerate(((1.04,2.582),(4.43,3.15),(8.319,1.85),(11.421,1.91))):
            v.rejilla((z,1.64,z+l,3.24),laminas=17,hondo=.06)
            if v.cerca:
                for q in np.arange(z+.395,z+l,.46):
                    for s in (-1,1):
                        v.malla.caja(s*1.472,2.443,q,.027,1.605,.039,'gris_equipo')
        servicio(v,v.largo-1.095,y1=3.206,w=.78)
        v.malla.añadir(caja_techo(6.274,8.35,1.946,.158,3.744,rejas=8,ventiladores=5,nivel=nivel))
    articular(v,t.suelo,t.techo,None)
    rodal(v)
    v.cerrar_casco()


def montar(t,nivel):
    via=t.cab['ancho_via']
    registrar_bogies(t,nivel,via,.48,2.68,'tractora')
    registrar_fuelle(t,nivel,t.suelo,t.techo,.867 if t.id=='s106' else .745,6)
    t.pieza('rodal',rodal_talgo(.44,via,nivel,alto=2.136))
    if nivel=='cerca':
        t.pieza('semiejes',semieje_talgo(.44,via,nivel))
    tractora(t,nivel)
    if t.id=='s730':
        registrar_bogies(t,nivel,via,.48,2.68,'doble','portador',False,alto=.982)
        cet(t,nivel)
    for vid in t.datos:
        if vid not in ('cabeza','cet'):
            pasajero(t,nivel,vid)


def definir(id_):
    if id_=='s334':
        from series.diesel import remolcado
        return remolcado()
    nombres={'s112':'Serie 112 · Talgo 350','s130':'Serie 130 · Talgo 250',
             's730':'Serie 730 · Talgo 250 Dual','s106':'Serie 106 · Talgo Avril'}
    pato,abr,dual=id_=='s112',id_=='s106',id_=='s730'
    largo={'s112':200.244, 's130':180.,'s730':186.,'s106':201.8}[id_]
    via=1435 if pato or abr else 1668
    n=10 if abr or pato else 9
    sep=.42
    lmot=20.25 if pato else 20.86 if abr else 17.174
    lpas=12.72
    lext=round((largo-(n+3)*sep-2*lmot-n*lpas)/2,4)
    ext='cet' if dual else 'extremo'
    # Las tres variantes de Avril comparten la caja exterior. La distribución
    # real cambia con la densidad de plazas y la presencia de cafetería.
    aforos={'s112':(27,35,31),'s130':(23,33,22),'s730':(0,34,27),'s106':(40,49,0)}
    ex,rm,pref=aforos[id_]
    coches=[dict(id='cabeza',largo=lmot,cabina=True),dict(id=ext,largo=lext,plazas=ex),
            dict(id='remolque',largo=lpas,plazas=rm),
            dict(id='cafeteria',largo=lpas,plazas=0,misma_lamina='remolque')]
    if pref:
        coches.append(dict(id='preferente',largo=lpas,plazas=pref,misma_lamina='remolque'))
    if abr:
        for nombre,p in (('remolque-avlo',50),('remolque-variable',47),('remolque-snack',45),
                         ('extremo-avlo',43),('extremo-variable',42)):
            ref=nombre.split('-')[0]
            coches.append(dict(id=nombre,largo=lpas if ref=='remolque' else lext,plazas=p,misma_lamina=ref))
    formacion=[dict(vehiculo='cabeza',pantos=['abajo'] if pato else ['abajo','abajo']),dict(vehiculo=ext)]
    formacion += [dict(vehiculo='cafeteria' if i==n//2 else 'preferente' if pref and i==0 else 'remolque',
                       girado=i>=n//2) for i in range(n)]
    formacion += [dict(vehiculo=ext,girado=True,sinRodal=dual),
                   dict(vehiculo='cabeza',girado=True,pantos=['arriba'] if pato else ['arriba','abajo'])]
    d=cotas(largo,2.942 if pato else 2.96 if not abr else None,4.0 if pato else 4.03 if not abr else None)
    if not dual:
        d.append(('altura del remolque','remolque.alto',3.33 if abr else 3.365))
    if dual or abr:
        d.append(('anchura del remolque','remolque.ancho',3.2 if abr else 2.942))
    notas=('Dos coches extremos técnicos con generador y bogie convencional y nueve remolques.' if dual else
           'Las ramas de ancho fijo y variable comparten la carrocería. Se adapta el rodaje al carril.' if abr else
           'Las tripletas de clase preferente se representan en los dos extremos de la rama de viajeros.')
    t=ficha(id_,nombres[id_],coches,formacion,d,via,sep,
            articulo='Talgo_AVRIL' if abr else None,notas=notas,
            alias=('s106f','106f','s106v','106v','s106avlo','106avlo','avril') if abr else
                  ('102','s102','pato') if pato else (),
            referencias=['https://es.wikipedia.org/wiki/Serie_106_de_Renfe'] if abr else [])
    t.suelo,t.techo=(.76,2.895) if abr else (.784,2.915)
    t.cab['piso']=t.suelo
    t.cab['plazas']={'s112':365,'s130':299,'s730':265,'s106':521}[id_]
    t.cab['vmax']=330 if abr or pato else 250
    if abr:
        variantes={}
        for nombre,clave,p in (('s106avlo','avlo',581),('s106v','variable',507)):
            rama=[]
            for c in formacion:
                vid=c['vehiculo']
                if vid in ('extremo','remolque'):
                    vid=vid+'-'+clave
                elif vid=='cafeteria' and clave=='avlo':
                    vid='remolque-snack'
                rama.append({**c,'vehiculo':vid})
            variantes[nombre]=dict(plazas=p,formacion=rama)
        t.cab['variantes']=variantes
    t.cab['ejes']=22 if dual else 8+n+3
    t.cab['tensiones']=['25 kV CA'] if pato else ['25 kV CA','3 kV CC']
    if not pato:
        t.cab['ancho_variable']=True
    if dual:
        t.cab['bimodo']=True
    if pato:
        libs=('ave-antigua','ave-nueva')
    elif abr:
        libs=('ave-antigua','ave-nueva','avlo-antigua','avlo-nueva')
    elif dual:
        libs=('alvia-antigua','intercity-nueva')
    else:
        libs=('alvia-antigua','intercity-nueva','intercity-antigua','euromed-antigua','ave-nueva')
    def ajustes(familia,epoca):
        cab=dict(capo=True,frente=False,z_capo=1.493 if pato else .681 if abr else 1.035,
                 alto_capo=(.2 if familia=='intercity' else .39) if epoca=='nueva' else .212,emblema_morro=(3.008,1.51) if pato else (2.17,1.383) if abr else (3.095,1.743),
                 y_faldon=.941,y_techo=3.318,d_mascara=.221,y_rotulo=2.445,
                 z_rotulo=lmot*.636,y_franja_morro=1.008,y_franja=1.174,
                 grosor_franja=.171,z_faldon=1.22 if pato else .832)
        if pato:
            cab['mascara']=[(2.62,4.2),(2.62,2.162),(3.144,2.199),(3.638,2.283),
                             (4.25,2.351),(5.4,2.523),(5.87,2.699),(6.09,3.015),
                             (6.165,3.342),(6.063,3.73),(5.784,4.1)]
        elif abr:
            cab.update(variante='s106',y_faldon=.791,y_franja=.839,y_labio=.514)
        else:
            cab['mascara']=[(2.17,4.4),(2.185,2.247),(2.866,2.304),
                             (3.77,2.41),(4.19,2.566),(4.425,2.862),(4.571,3.542),(4.26,4.1)]
        pas=dict(y_faldon=.767,y_franja=.958,grosor_franja=.17,y_techo=3.039)
        if abr:
            pas.update(variante='s106',y_franja=.801)
        return {'cabeza':cab,'extremo':{**pas,'numero':1},'remolque':pas,'cet':dict(y_faldon=.86,y_techo=3.399)}
    return t,montar,libs,ajustes
