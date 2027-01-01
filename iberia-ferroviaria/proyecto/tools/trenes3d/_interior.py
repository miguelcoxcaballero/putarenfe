"""Interiores que se ven por la ventana, en malla barata: suelo, paredes con
sus huecos, techo con tira de luz, butacas, mesas, maleteros y puesto de mando."""
import numpy as np
from _malla import Malla, radios


def butaca(m, x, y, z, sentido=1, ancho=.47, alto=1.16, mat='tapizado:asiento', cabezal='tapizado:asiento2', brazo=True):
    """Butaca con el respaldo inclinado. sentido=+1 mira hacia el morro (−z)."""
    s = sentido
    m.caja(x, y + .40, z - s * .06, ancho, .13, .47, mat)
    m.caja(x, y + .18, z, ancho * .5, .32, .22, 'gris_oscuro')
    m.caja(x, y + .40 + (alto - .40) / 2, z + s * .245, ancho, alto - .40, .11, mat, giro=(s * 13, 0, 0))
    m.caja(x, y + alto - .11, z + s * .315, ancho * .86, .20, .10, cabezal, giro=(s * 13, 0, 0))
    if brazo:
        m.caja(x + ancho / 2 + .025, y + .61, z - s * .03, .05, .05, .38, 'gris_oscuro')


def _asiento(v, x, suelo, z, sentido, ancho, alto, asa=0):
    """Una sola geometría por tipo de butaca con el origen en la base.

    El canto de la carcasa, el pliegue lumbar y las patas son visibles desde
    el pasillo. El respaldo de los coches de largo recorrido lleva bandeja.
    """
    t = v.tren
    urbano = alto < 1.10
    key = 'butaca-%d-%d-%d' % (round(ancho*1000),round(alto*1000),asa)
    if key not in t.piezas:
        m = Malla()
        w, h = ancho*.5, alto
        tap, borde = 'tapizado:asiento', 'tapizado:asiento2'
        casco, pata = ('tapizado:mesa' if urbano else 'tapizado:equipo'), 'tapizado:fuelle'
        m.caja(0,.177,.084,.093,.342,.143,pata)
        m.caja(0,.031,.038,w*1.35,.052,.247,casco)
        m.caja(0,.336,.007,w*1.93,.077,.401,pata)
        # Curva continua de la base al respaldo y apoyo cervical.
        fondo = .295 if urbano else .323
        perfil=[(-.257,.338),(.17,.335),(.237,.37),(.238,.561),(fondo,h-.09),
                (fondo-.007,h-.03),(fondo-.047,h),(fondo-.134,h),
                (fondo-.159,h-.063),(.102,.633),(.099,.54),(.142,.458),
                (-.197,.473),(-.262,.455),(-.28,.419)]
        m.prisma(perfil,'x',-w,w,tap,bisel=.021,angulo=42)
        m.prisma([(.172,.347),(.242,.368),(.252,.596),(fondo+.024,h-.071),
                  (fondo+.007,h-.025),(fondo-.029,h-.025),(.188,.627)],
                 'x',-w-.005,w+.005,casco,angulo=38)
        if asa:
            # Asa diagonal roja en las dos butacas que dan al pasillo.
            q=asa
            m.tubo([(q*(w-.016),h-.148,fondo+.006),(q*(w+.006),h-.061,fondo-.004),
                    (q*(w-.009),h+.018,fondo-.031),(q*(w-.082),h+.063,fondo-.056),
                    (q*(w-.148),h+.057,fondo-.063),(q*(w-.171),h-.012,fondo-.071)],
                    .017,'rojo',6)
        elif urbano:
            # Asa en la coronación del respaldo de Cercanías.
            m.tubo([(-w*.799,h-.032,fondo-.08),(-w*.799,h+.026,fondo-.082),
                    (-w*.688,h+.056,fondo-.089),(w*.679,h+.056,fondo-.089),
                    (w*.799,h+.026,fondo-.082),(w*.799,h-.032,fondo-.08)],.017,borde,6)
            for lado in (-1,1):
                m.caja(lado*w*.799,h-.022,fondo-.08,.042,.062,.047,casco)
        else:
            m.caja(0,h-.107,fondo-.121,w*1.74,.224,.119,borde,
                   giro=(10,0,0),bisel=.028)
            m.caja(0,h-.336,fondo-.012,.328,.229,.038,'tapizado:mesa',
                   giro=(10,0,0),bisel=.012)
            m.caja(0,h-.196,fondo+.012,.05,.058,.022,pata,giro=(10,0,0))
            _bandeja(m,w,h,casco,pata)
            for lado in (-1,1):
                m.prisma([(-.196,.578),(.118,.565),(.207,.559),(.224,.611),
                          (.18,.636),(-.181,.633),(-.216,.613)],
                         'x',lado*(w+.012)-.013,lado*(w+.012)+.013,pata,angulo=36)
        t.pieza(key, m.marcar(interior=True))
    v.poner_pieza(key,x=x,y=suelo,z=z,giro=180 if sentido<0 else 0)


def _bandeja(m,w,h,casco,pata):
    """Portadocumentos, apoyos y abatibles de los coches de largo recorrido."""
    mesa='tapizado:mesa'
    # Dos escalones del molde de la bandeja y retenedor de media vuelta.
    m.caja(0,h-.336,.329,.296,.193,.008,mesa,giro=(10,0,0),tinte=0xE2E0DA)
    m.caja(0,h-.336,.334,.278,.176,.004,mesa,giro=(10,0,0))
    m.caja(0,h-.205,.351,.023,.082,.016,casco,giro=(10,0,0))
    m.cilindro((0,h-.187,.351),(0,h-.187,.364),.008,pata,7)
    for lado in (-1,1):
        x=lado*.142
        m.cilindro((x-.017,h-.453,.307),(x+.017,h-.453,.307),.016,pata,7)
        m.caja(x,h-.433,.316,.025,.037,.018,casco,giro=(10,0,0))
        # Apoyabrazos con reposamanos y mando de reclinado.
        m.caja(lado*(w+.012),.628,-.023,.039,.02,.316,pata)
        m.caja(lado*(w+.012),.638,-.119,.024,.004,.046,casco)
    # Acolchado de la parte superior, con cubrecabecero en las plazas anchas.
    if w>.239:
        m.prisma([(.128,h-.141),(.128,h-.046),(.136,h-.007),(.169,h+.007),
                  (.252,h+.005),(.26,h-.004),(.171,h-.002),(.145,h-.018),
                  (.137,h-.049),(.138,h-.144)],'x',-.129,.129,'tapizado:pared')
    # Revistero elástico. Se dibujan las hojas y la trama en el plano
    # inclinado del bolsillo para que sigan la forma del respaldo.
    base=.437
    def hoja(x0,y0,x1,y1,d,color):
        p=[(x,y,.263+(y-base)*.233+d) for x,y in
           ((x0,y0),(x1,y0),(x1,y1),(x0,y1))]
        m.cuadro(p,mesa,tinte=color)
    hoja(-.154,base,.154,.603,0.,0x24242B)
    hoja(-.105,.451,.113,.655,.003,0xF1F1E9)
    hoja(-.095,.585,.103,.621,.004,0x314866)
    hoja(-.094,.63,-.007,.641,.005,0xAF334D)
    hoja(-.112,.454,.047,.618,.007,0x365568)
    hoja(-.102,.557,.036,.574,.008,0xEAC76B)
    for x in np.linspace(-.144,.144,13):
        hoja(x-.002,base,x+.002,.601,.011,0x23242D)
    for y in np.linspace(base,.586,7):
        hoja(-.149,y,.149,y+.004,.012,0x353942)
    for y in (base,.593):
        m.caja(0,y,.27+(y-base)*.233,.319,.014,.025,pata)
    for x in (-.156,.156):
        m.caja(x,.524,.271,.014,.177,.045,pata,giro=(13,0,0))


def _equipaje(m, x, y, z, lado, rng):
    """Maleta de cabina tumbada. Asa hacia el pasillo y cremallera perimetral."""
    cuerpo = int(rng.choice([0x214561, 0x913845, 0x52575b, 0x927756, 0x326b68, 0x41404a]))
    largo = rng.uniform(.465,.604)
    ancho = rng.uniform(.306,.373)
    alto = rng.uniform(.197,.242)
    m.caja(x,y+alto*.5,z,ancho,alto,largo,'gris_oscuro',bisel=.038,tinte=cuerpo)
    m.caja(x,y+alto*.486,z,ancho+.007,.016,largo-.039,'tapizado:fuelle')
    px=x-lado*ancho*.5
    asa=px-lado*.033
    m.tubo([(px+lado*.012,y+.139,z-.091),(asa,y+.143,z-.067),
            (asa,y+.143,z+.067),(px+lado*.012,y+.139,z+.091)],
            .011,'tapizado:fuelle',5)
    if rng.random()<.57:
        m.caja(asa-lado*.006,y+.104,z+.037,.006,.081,.037,'tapizado:pared',giro=(14,0,0))
    for s in (-1,1):
        xw=x+s*(ancho*.5-.043)
        m.cilindro((xw-.015,y+.039,z-largo*.5),(xw+.015,y+.039,z-largo*.5),
                   .024,'tapizado:fuelle',7)


def _vista(v, id_, nombre, ojo, mira, fov):
    coords=lambda p:[round(float(x),4) for x in p]
    v.ficha.setdefault('interiores', []).append(dict(id=id_,nombre=nombre,
                                                     ojo=coords(ojo),mira=coords(mira),fov=fov))


def _anchos(v, z, ys, grosor):
    """Semiancho interior a cada altura en la cota z (también en el morro)."""
    c = v.piel
    t = np.linspace(0, 1, 801)
    u = float(np.clip(c.morro.u_de_z(z), c.u0, c.u1)) if c.morro.largo else z
    q = c.morro.punto(np.full(801, u), t)
    k = int(np.argmax(q[:, 1] > q[0, 1] + 1e-6))
    y = np.maximum.accumulate(q[k:, 1]) + np.arange(801 - k) * 1e-9
    return np.maximum(np.interp(ys, y, q[k:, 0]) - grosor, .05)


def interior_viajeros(v, z0, z1, suelo=1.25, techo=3.28, ventanas=(1.95, 2.79), huecos=None, dist='2+2', paso=.92, giro_centro=True,
                      mesas=(), maletero=True, luz=True, filas=None, grosor=.095, tabiques=(), asiento=.47, alto_butaca=1.16,
                      espacio_mesa=1.95, vista="salon", nombre="Salón", abierto=False, plazas=None, enfrentadas=False):
    """Sala de viajeros entre z0 y z1. Sigue el estrechamiento del morro.
      ventanas  (y0, y1) del hueco visto desde dentro
      huecos    [(z0, z1), …] de cada ventana; None = banda corrida
      dist      '2+2', '2+1', '3+2', o 'metro' (asientos longitudinales)
      mesas     z de las mesas (cuatro plazas enfrentadas)
      filas     lista propia [(z, sentido)…] si no vale el reparto automático"""
    m = Malla()
    if v.lejano:
        return m
    if v.cerca and vista and z1-z0>2.65:
        altura=min(techo-.29,suelo+1.512)
        xp=-.214 if dist=='2+3' else .214 if dist=='3+2' else 0
        _vista(v,vista,nombre,(xp,altura,z0+.613),(xp,altura-(z1-z0)*.058,z1-.32),64)
    lm = v.piel.morro.largo
    est = [z0] + [z for z in np.arange(z0 + .6, min(lm, z1) - .3, .6)] + ([lm] if z0 < lm < z1 - .1 else []) + [z1]

    def alturas(z):
        """La sección interior a la cota z: (x, y) de suelo a techo."""
        cima = float(v.piel.S(np.array([v.piel.morro.u_de_z(z) if lm else z]), np.array([1.]))[0, 1])
        te = min(techo, cima - (.059 if suelo>2.2 else .16))
        y = np.array([suelo, min(ventanas[0] - .03, te - .5), min(ventanas[1] + .03, te - .2), te - .14, te])
        x = _anchos(v, z, y, grosor)
        x[-1] = max(.1, min(x[-1], x[-2]) - .22)
        return x, y
    S = [alturas(z) for z in est]
    p, q = 'tapizado:pared', 'tapizado:suelo'
    huecos_ = sorted(huecos) if huecos is not None else [(z0, z1)]

    def tira(i0, f0, i1, f1, s, mat, tapa=False):
        """Banda longitudinal entre dos puntos de la sección, en el lado s."""
        P = []
        for (x, y), z in zip(S, est):
            xa = [x[0], x[1], x[2], x[3], x[4], x[4] * .5, 0.]
            ya = [y[0], y[1], y[2], y[3], y[4], y[4] + .04, y[4] + .05]
            P += [(s * xa[i0] * f0, ya[i0], z), (s * xa[i1] * f1, ya[i1], z)]
        F = []
        for k in range(len(est) - 1):
            a, b, c, d = 2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2
            if tapa:                              # la pared entre ventanas
                F_ = []
                za, zb = est[k], est[k + 1]
                u = za
                for h0, h1 in huecos_ + [(zb, zb)]:
                    if h0 > u + .02 and u < zb - .02:
                        e = min(h0, zb)
                        r = [np.array(P[a]) + (np.array(P[d]) - P[a]) * ((g - za) / (zb - za)) for g in (u, e)]
                        t = [np.array(P[b]) + (np.array(P[c]) - P[b]) * ((g - za) / (zb - za)) for g in (u, e)]
                        w = [r[0], t[0], t[1], r[1]]
                        m.cuadro(w if s < 0 else w[::-1], mat)
                    u = max(u, h1)
                continue
            F += [[a, b, c], [a, c, d]] if s < 0 else [[a, c, b], [a, d, c]]
        if F:
            m.poner(P, F, mat, angulo=25)
    for s in (-1, 1):
        tira(0, 1, 1, 1, s, p)
        tira(2, 1, 3, 1, s, p)
        tira(3, 1, 4, 1, s, p)
        tira(4, 1, 5, 1, s, p)
        tira(5, 1, 6, 1, s, p)
        tira(1, 1, 2, 1, s, p, True)
        P = [(s * x[0] * f, y[0], z) for (x, y), z in zip(S, est) for f in (0, 1)]
        F = [f for k in range(len(est) - 1) for f in ([2 * k, 2 * k + 3, 2 * k + 1], [2 * k, 2 * k + 2, 2 * k + 3])]
        m.poner(P, F if s > 0 else np.array(F)[:, ::-1], q, angulo=25)
    W = float(min(x[1] for x, _ in S)) if lm <= z0 else None
    ancho = lambda z: W if W else float(_anchos(v, z, np.array([1.8]), grosor)[0])
    # Mamparas a ambos lados del pasillo. El hueco se prolonga hasta el
    # vestíbulo. En los salones diáfanos sólo se rematan los testeros.
    for z in (z0, z1) + tuple(tabiques):
        x, y = alturas(z)
        final = z < .62 or v.largo-z < .62
        if not (abierto and not final and z not in tabiques):
            for lado in (-1,1):
                ab = min(.485, x[1]-.02)
                P = [(ab,suelo),(x[0],suelo),(x[1],y[1]),(x[2],y[2]),
                     (x[3],y[3]),(x[4],y[4]),(min(ab,x[4]),y[4])]
                P = np.array([(lado*a,b,z) for a,b in P])
                F = [[0,j,j+1] for j in range(1,len(P)-1)]
                m.poner(P,F,'tapizado:pared',angulo=12)
                m.poner(P,np.array(F)[:,::-1],'tapizado:pared',angulo=12)
                if v.cerca:
                    m.caja(lado*ab,(suelo+y[4])*.5,z,.025,y[4]-suelo,.054,'tapizado:equipo')
            if v.cerca and final:
                # Continuidad de suelo, techo y pasamanos hasta la plataforma.
                a=0 if z<.62 else v.largo
                l=abs(z-a)
                if l>.002:
                    m.caja(0,suelo-.02,(z+a)/2,1.005,.04,l,'tapizado:suelo')
                    m.caja(0,y[-1]-.014,(z+a)/2,.98,.028,l,'tapizado:pared')
                    for lado in (-1,1):
                        m.caja(.49*lado,(y[-1]+suelo)/2,(z+a)/2,.03,y[-1]-suelo,l,'tapizado:pared')
        if v.cerca:
            # Cubrir la junta entre la zona de viajeros y el vestíbulo.
            m.caja(0,suelo-.026,z,x[0]*2,.042,.183,'tapizado:suelo')
            m.caja(0,y[-1]+.027,z,x[-1]*2,.042,.183,'tapizado:pared')
    if v.cerca:
        x, y = S[-1]
        l = z1-z0
        # Dos difusores longitudinales con separadores, rejillas de retorno,
        # rodapiés y recercados de ventana.
        n = max(1, round(l/2.39))
        for lado in (-1,1):
            xm = min(x[4]*.66,.594)
            m.caja(lado*xm,y[-1]-.003,(z0+z1)/2,.156,.043,l,'tapizado:equipo')
            m.caja(lado*(xm+.11),y[-1]-.009,(z0+z1)/2,.029,.026,l,'tapizado:fuelle')
            for j in range(n):
                zz=z0+(j+.5)*l/n
                if luz:
                    m.caja(lado*xm,y[-1]-.026,zz,.131,.012,l/n-.057,'interior_luz')
                if lado>0:
                    # Junta entre paneles, altavoz y detector sobre el pasillo.
                    m.caja(0,y[-1]+.0295,z0+j*l/n+.02,2*xm-.17,.004,.006,'tapizado:equipo')
                    m.cilindro((0,y[-1]+.046,zz),(0,y[-1]+.028,zz),.072,'tapizado:equipo',14)
                    if j%2:
                        m.cilindro((.0,y[-1]+.046,zz+.34),(0,y[-1]+.004,zz+.34),.045,'tapizado:equipo',12,r2=.034)
                m.caja(lado*.285,y[-1]+.029,zz,.008,.006,l/n-.05,'tapizado:equipo')
            if lm <= z0:
                m.caja(lado*(x[0]-.009),suelo+.052,(z0+z1)/2,.043,.109,l,'tapizado:equipo')
                m.caja(lado*(x[1]-.021),ventanas[0]-.037,(z0+z1)/2,.064,.04,l,'tapizado:mesa')
                for a,b in huecos_:
                    a,b=max(a,z0),min(b,z1)
                    if b-a<=.05:
                        continue
                    ya,yb=ventanas
                    d=min(.085,(z1-z0)*.02)
                    marco=Malla()
                    fuera_=radios([(a-d,ya-.05,.10),(b+d,ya-.05,.10),(b+d,yb+.05,.10),(a-d,yb+.05,.10)],4)
                    luz_=radios([(a+.02,ya+.012,.085),(b-.02,ya+.012,.085),(b-.02,yb-.012,.085),(a+.02,yb-.012,.085)],4)
                    marco.prisma(fuera_,'x',-.024,.082,'tapizado:pared',agujeros=[luz_])
                    # El costado se inclina: el marco sigue la pared en altura.
                    for g in marco.trozos:
                        t_=np.clip((g.P[:,1]-ya)/(yb-ya),-.1,1.1)
                        g.P[:,0]=lado*(g.P[:,0]+x[1]+(x[2]-x[1])*t_)
                        if lado<0:
                            g.N[:,0]*=-1
                            g.F=g.F[:,::-1]
                    m.añadir(marco)
                    if maletero and dist!='sin':
                        # Cortinilla enrollable con su contrapeso, a medio palmo.
                        m.cilindro((lado*(x[2]-.035),yb+.01,a+.05),(lado*(x[2]-.035),yb+.01,b-.05),.022,'tapizado:equipo',8)
                        # Cada viajero la deja a su altura.
                        cae=(.05,.05,.11,.05,.19,.07)[int(a*7+lado*2)%6]
                        m.caja(lado*(x[2]-.012),yb+.01-cae/2,(a+b)/2,.005,cae,b-a-.14,'tapizado:equipo')
                        m.caja(lado*(x[2]-.012),yb+.01-cae,(a+b)/2,.014,.016,b-a-.13,'aluminio')
    elif luz:
        m.caja(0,techo+.011,(z0+z1)/2,.47,.038,z1-z0,'interior_luz')
    if maletero:
        x, y = S[-1]
        ym, xm = y[4] - .42, x[3] - .02
        for s in (-1, 1):
            m.caja(s * (xm - .22), ym, (z0 + z1) / 2, .46, .035, z1 - z0 - .3, 'gris_claro')
            if luz:
                m.cuadro([(s * (xm - .44), ym - .022, z0 + .2), (s * (xm - .36), ym - .022, z0 + .2), (s * (xm - .36), ym - .022, z1 - .2), (s * (xm - .44), ym - .022, z1 - .2)][::s], 'interior_luz')
            if v.cerca:
                rng = np.random.default_rng(int(z0 * 100) + 7 + s)
                rail=s*(xm-.437)
                zc,lz=(z0+z1)/2,z1-z0-.302
                # Canto redondeado, pletina de retención y ménsulas de fundición
                # por debajo de la balda. Nada sube hasta el techo.
                m.cilindro((rail,ym+.002,z0+.151),(rail,ym+.002,z1-.151),.021,'aluminio',8)
                m.caja(rail+s*.012,ym+.058,zc,.008,.05,lz,'vidrio_claro')
                m.cilindro((rail+s*.012,ym+.087,z0+.151),(rail+s*.012,ym+.087,z1-.151),.008,'aluminio',6)
                n=max(1,round((z1-z0)/1.785))
                for j,zz in enumerate(np.linspace(z0+.198,z1-.198,n+1)):
                    m.caja(rail+s*.012,ym+.05,zz,.014,.075,.03,'aluminio')
                    m.prisma([(s*(xm-.40),ym-.017),(s*(xm-.02),ym-.017),(s*(xm-.02),ym-.115),(s*(xm-.07),ym-.105)],
                             'z',zz-.014,zz+.014,'aluminio')
                    if j<n and (z1-z0-.396)/n>.83 and rng.random()<.64:
                        zm=zz+(z1-z0-.396)/n*rng.uniform(.396,.601)
                        _equipaje(m,s*(xm-.214),ym+.018,zm,s,rng)
    # butacas
    if v.cerca:
        izq, der = ([int(n) for n in dist.split('+')] if '+' in dist else (0, 0))
        if '+' in dist:
            faltan=0
            if plazas is not None:
                nf=int(np.ceil(plazas/(izq+der)))
                faltan=nf*(izq+der)-plazas
                a,b=z0+.419,z1-.408
                posiciones=np.linspace(a,b,nf)
                # Reservar el hueco de la mesa antes de repartir las filas.
                # Así no atraviesa los respaldos al fijar un aforo concreto.
                if mesas:
                    hueco=min(espacio_mesa-.24,b-a-max(nf-2,0)*.699)
                    mesas=()
                    if nf>1 and hueco>=1.201 and not enfrentadas:
                        iz=(nf+1)//2
                        p=(b-a-hueco)/max(1,nf-2)
                        k=(a+b-hueco)/2 if nf==2 else a+(iz-1)*p
                        posiciones=np.r_[np.linspace(a,k,iz),np.linspace(k+hueco,b,nf-iz)]
                        mesas=(k+hueco*.5,)
                filas=[(float(z),(-1 if i%2==0 else 1) if enfrentadas else
                        (-1 if i<nf/2 else 1)) for i,z in enumerate(posiciones)]
                if nf==1:
                    filas=[((a+b)*.5,1)]
            if filas is None:
                filas, cen = [], (z0 + z1) / 2
                zz = z0 + .65
                mesas = sorted(mesas)
                while zz < z1 - .55:
                    cerca_mesa = [t for t in mesas if abs(t - zz) < espacio_mesa / 2 + .25]
                    if cerca_mesa:
                        t = cerca_mesa[0]
                        filas += [(t - espacio_mesa / 2 + .12, -1), (t + espacio_mesa / 2 - .12, 1)]
                        zz = t + espacio_mesa / 2 - .12 + paso
                        continue
                    filas.append((zz, 1 if (zz > cen or not giro_centro) else -1))
                    zz += paso
            for j,(zz,s) in enumerate(filas):
                w = min(ancho(zz - .3), ancho(zz + .3)) if lm > z0 else ancho(zz)
                for lado, n in ((-1,izq),(1,der)):
                    # Plazas ausentes junto a las escaleras, la zona de PMR
                    # o el extremo del coche. Los demás bancos quedan enteros.
                    omitir=0
                    if j==0 and lado==1 and faltan:
                        omitir=min(n,faltan)
                        faltan-=omitir
                    if j==len(filas)-1 and faltan:
                        omitir=min(n,faltan)
                        faltan-=omitir
                    for i in range(n-omitir):
                        if plazas is not None or n>=3:
                            x=w-.021-asiento*(i+.5)-.007*i
                        else:
                            x=w-.05-asiento*(i+.5)-.035*i
                        if x>asiento*.49 or plazas is not None:
                            asa=-lado*s if v.tren.id=='s450' and i==n-1 else 0
                            _asiento(v,lado*x,suelo,zz,s,asiento-.024,alto_butaca,asa)
            for t in mesas:
                for lado, n in ((-1, izq), (1, der)):
                    w = asiento * n - .05
                    m.caja(lado * (ancho(t) - .04 - w / 2), suelo + .72, t, w, .035, .62, 'tapizado:mesa')
                    m.caja(lado * (ancho(t) - .10), suelo + .36, t, .06, .70, .30, 'gris_claro')
        elif dist == 'metro':
            for lado in (-1, 1):
                for a, b in (filas or [(z0 + .4, z1 - .4)]):
                    w = ancho((a + b) / 2)
                    m.caja(lado * (w - .24), suelo + .42, (a + b) / 2, .44, .08, b - a, 'tapizado:asiento')
                    m.caja(lado * (w - .05), suelo + .78, (a + b) / 2, .07, .62, b - a, 'tapizado:asiento')
    m.marcar(interior=True)
    v.malla.añadir(m)
    return m


def paso_sala():
    """Unión de suelos y herrajes de la mampara del vestíbulo."""
    m=Malla()
    m.caja(0,-.021,0,.974,.064,.378,'gris_bogie',bisel=.007)
    m.caja(0,.011,0,.847,.008,.279,'antideslizante')
    for lado in (-1,1):
        m.caja(0,.013,lado*.153,.879,.009,.021,'aluminio')
        m.caja(lado*.419,.991,0,.022,1.948,.067,'gris_equipo')
        m.caja(lado*.403,.991,0,.009,1.948,.048,'gris_bogie')
    m.caja(0,1.993,0,.977,.087,.194,'gris_equipo',bisel=.011)
    m.caja(0,1.951,0,.842,.011,.061,'gris_bogie')
    m.caja(0,.074,0,.82,.101,.024,'aislador_gris')
    # Marcas de contraste en la puerta de vidrio.
    for y in (.834,1.381):
        for i in range(-5,6):
            if i:
                m.caja(.072*i,y,0,.055,.021,.006,'aislador_gris')
    return m.marcar(interior=True)


def vestibulo(v, z0, z1, suelo, techo=3.25, grosor=.10, barras_=True, luz=True, pared='tapizado:pared', papelera=True, puerta_sala=(1, 1)):
    """Plataforma: suelo, tabiques con puerta de vidrio a la sala, techo con
    foco, pasamanos junto a las puertas y papelera."""
    m = Malla()
    if v.cerca:
        c = v.piel
        y = np.linspace(suelo, techo, 7)
        x = np.minimum(c.seccion(c.seccion.t_de_y(np.minimum(y, v.alto - .05)))[:, 0] - grosor, 9)
        if z1-z0>1.17 and v.ficha['puertas']:
            ojo=min(techo-.25,suelo+1.49)
            _vista(v,'vestibulo','Vestíbulo',(-.81,ojo,z0+.216),(1.24,ojo-.352,z1-.361),79)
        m.cuadro([(-x[0], suelo, z0), (-x[0], suelo, z1), (x[0], suelo, z1), (x[0], suelo, z0)], 'tapizado:suelo')
        q = [(-x[-1], techo, z0), (x[-1], techo, z0), (x[-1], techo, z1), (-x[-1], techo, z1)]
        m.cuadro(q, pared, doble=True)
        if luz:
            m.caja(0, techo - .008, (z0 + z1) / 2, .55, .016, min(.5, z1 - z0 - .2), 'interior_luz')
        pol = [(-a, b) for a, b in zip(x, y)] + [(a, b) for a, b in zip(x[::-1], y[::-1])]
        pol = np.array(pol[::-1])
        for z, s, pu in ((z0, 1, puerta_sala[0]), (z1, -1, puerta_sala[1])):
            if pu is None:
                # Coches urbanos de salones abiertos, sin mampara divisoria.
                continue
            ag = [np.array([(-.42, suelo + .001), (.42, suelo + .001), (.42, suelo + 1.98), (-.42, suelo + 1.98)])] if pu else []
            m.prisma(pol, 'z', z - .02, z + .02, pared, agujeros=[a[::-1] for a in ag])
            if pu:
                m.cuadro([(-.42, suelo, z), (.42, suelo, z), (.42, suelo + 1.98, z), (-.42, suelo + 1.98, z)][::-s], 'vidrio_claro', doble=True)
                m.caja(0, suelo + 1.0, z + s * .02, .035, .5, .03, 'aluminio')
                if .24<z<v.largo-.24:
                    if 'paso-sala' not in v.tren.piezas:
                        v.tren.pieza('paso-sala',paso_sala())
                    v.poner_pieza('paso-sala',y=suelo,z=z)
        pu = [p for p in v.ficha['puertas'] if z0 <= p['z'] <= z1]
        for p in pu:
            w = p['ancho'] / 2
            # La hoja enrasada llega más alto que el falso techo y más bajo
            # que el piso del coche. Cerrar ambos retornos evita ver a través
            # del coche cuando la hoja está abierta.
            def retorno(ya, yb, lado):
                if yb - ya < .001:
                    return
                ya, yb = max(.26, ya), min(v.alto - .04, yb)
                y_med = (ya + yb) / 2
                xx = c.seccion(c.seccion.t_de_y(np.array([ya, yb])))[:, 0] - .095
                a, b = p['z'] - w, p['z'] + w
                borde = [(lado * xx[0], ya, a), (lado * xx[1], yb, a), (lado * xx[1], yb, b), (lado * xx[0], ya, b)]
                m.cuadro(borde, 'tapizado:pared', doble=True)
                m.caja(lado * (xx.mean() + .008), y_med, p['z'], .016, (yb - ya) * .68, 2 * w - .03, 'gris_oscuro')
            for lado in {'ambos': (1, -1), 'derecho': (1,), 'izquierdo': (-1,)}[p['lados']]:
                retorno(techo, p['y1'], lado)
                retorno(p['y1'] - .02, techo + .01, lado)      # dintel si la hoja queda más baja
                retorno(p['y0'], suelo, lado)
                # pared a los lados del hueco
                for a, b in ((z0, p['z'] - w), (p['z'] + w, z1)):
                    if b - a < .02:
                        continue
                    for i in range(6):
                        r = [(lado * x[i], y[i], a), (lado * x[i + 1], y[i + 1], a), (lado * x[i + 1], y[i + 1], b), (lado * x[i], y[i], b)]
                        m.cuadro(r if lado < 0 else r[::-1], pared, doble=True)
                xx = lado * (x[2] - .06)
                if barras_:
                    for s in (-1, 1):
                        zz = p['z'] + s * (w + .05)
                        m.tubo([(xx + lado * .05, suelo + .75, zz), (xx, suelo + .80, zz), (xx, suelo + 1.65, zz), (xx + lado * .05, suelo + 1.70, zz)], .015, 'tapizado:pasamanos', 6)
                m.caja(lado * (x[0] + .02), suelo + .006, p['z'], .16, .012, 2 * w, 'antideslizante')
                m.caja(lado * (x[0] - .036), suelo + .013, p['z'], .028, .003, 2 * w - .04, 'amarillo')
                # Pasamanos curvos accesibles desde el borde del andén.
                for s in (-1, 1):
                    zz = p['z'] + s * (w - .072)
                    pts = [(xx, suelo + a, zz + s * b) for a,b in
                           ((.58,.13),(.63,.035),(.70,0),(1.54,0),(1.62,.035),(1.68,.13))]
                    m.tubo(pts,.019, 'aluminio', 8)
                    for q in (pts[0],pts[-1]):
                        m.cilindro(q, (q[0] + lado * .075, q[1], q[2]), .031, 'gris_oscuro', 8)
                # Dos luminarias bajo el dintel, a la altura de la entrada.
                m.caja(lado * (x[-1] - .09), techo - .032, p['z'], .11, .055, w * 1.24, 'gris_oscuro')
                m.caja(lado * (x[-1] - .085), techo - .061, p['z'], .065, .008, w * 1.15, 'interior_luz')
        # Extintor con soporte metálico en el rincón interior de la plataforma.
        if papelera and z1 - z0 > 1.10:
            xx, zz = .79, z1 - .147
            m.caja(xx, suelo + .52, zz + .076, .21, .53, .048, 'gris_oscuro')
            m.cilindro((xx, suelo + .19, zz), (xx, suelo + .66, zz), .076, 'rojo', 12)
            m.cilindro((xx, suelo + .66, zz), (xx, suelo + .71, zz), .076, 'rojo', 12, r2=.036)
            m.caja(xx, suelo + .735, zz, .145, .034, .05, 'gris_oscuro')
            m.caja(xx, suelo + .53, zz - .074, .076, .09, .009, 'blanco')
            m.cilindro((xx, suelo + .33, zz), (xx, suelo + .38, zz), .079, 'aluminio', 12)
            m.tubo([(xx, suelo + .70, zz), (xx - .096, suelo + .74, zz), (xx - .107, suelo + .32, zz)], .012, 'goma', 5)

        m.marcar(interior=True)
        v.malla.añadir(m)
    return m


def barras(v, zs, suelo=1.0, techo=3.1, xs=(-.45, .45), mat='tapizado:pasamanos', horizontal=True):
    """Barras de agarre de cercanías."""
    m = Malla()
    if not v.cerca:
        return m
    for z in zs:
        for x in xs:
            m.cilindro((x, suelo, z), (x, techo, z), .017, mat, 6, tapas=False)
    if horizontal and len(zs) > 1:
        for x in xs:
            m.cilindro((x, techo - .25, min(zs)), (x, techo - .25, max(zs)), .015, mat, 6, tapas=False)
    m.marcar(interior=True)
    v.malla.añadir(m)
    return m


def cabina(v, z0, z1, suelo=1.45, ancho=1.0, pupitre=2.0, asiento_z=None, techo=None, mat='gris_oscuro', x_asiento=0., mirador=False):
    """Puesto de conducción: suelo, tabique trasero, pupitre con pantallas,
    palancas y butaca. z0 = frente del pupitre, z1 = tabique."""
    m = Malla()
    if not v.cerca:
        return m
    # Tres escuelas de pupitre: la envolvente clara de la alta velocidad actual,
    # la gris con alas de las unidades modernas y la recta de relojes.
    id_=v.tren.id
    clara=id_ in ('iryo','ouigo','s103','s106','av2030','s452','s104','s114','s120')
    clasica=id_ in ('s440','s446','s450','s2400','r592','s594','s334','s333','s100','s3600')
    if clara and mat=='gris_oscuro':
        mat='gris_cabina'
    m.cuadro([(-ancho, suelo, z0 - .1), (-ancho, suelo, z1), (ancho, suelo, z1), (ancho, suelo, z0 - .1)], 'negro')
    te = techo or (v.alto - .35)
    y = np.linspace(suelo, te, 5)
    xs = _anchos(v, z1, y, .09)
    P = np.array([(-a, b, z1) for a, b in zip(xs, y)] + [(a, b, z1) for a, b in zip(xs[::-1], y[::-1])])
    F = np.array([[0, i, i + 1] for i in range(1, len(P) - 1)])
    if mirador:
        # Mampara del salón mirador en los Velaro. La óptica se ve a través
        # de esta lámina transparente desde la mesa de reuniones.
        m.poner(P,F,'vidrio_claro',angulo=5)
        m.poner(P,F[:,::-1],'vidrio_claro',angulo=5)
        m.caja(0,suelo+.171,z1,2*xs[0],.342,.04,'tapizado:equipo')
        for lado in (-1,1):
            m.caja(lado*.441,2.225,z1,.025,1.092,.036,'tapizado:fuelle')
            m.caja(lado*.408,2.162,z1+.029,.023,.228,.023,'aluminio')
        for y in (suelo+.369,te-.224):
            w=_anchos(v,z1,np.array([y]),.092)[0]
            m.caja(0,y,z1,2*w,.045,.039,'tapizado:fuelle')
    else:
        m.poner(P, F, 'gris_cabina' if clara else 'gris_oscuro', angulo=5)
        # Del lado de los viajeros el tabique es una pared más, con la puerta
        # de servicio, su mirilla y el tirador.
        m.poner(P+(0,0,.022), F[:, ::-1], 'tapizado:pared', angulo=5)
        hp=min(1.93,te-suelo-.12)
        for zz,cara in ((z1-.008,-1),(z1+.030,1)):
            col='tapizado:puerta' if cara>0 else 'gris_cabina' if clara else 'gris_oscuro'
            m.caja(0,suelo+hp/2+.01,zz,.68,hp,.018,col,bisel=.006)
            m.caja(.262,suelo+1.02,zz+cara*.022,.028,.17,.026,'aluminio',bisel=.006)
            m.caja(0,suelo+1.52,zz+cara*.011,.21,.30,.006,'negro')
            m.caja(-.02,suelo+.19,zz+cara*.011,.56,.22,.006,'aluminio')
    xp = np.clip(x_asiento,-.13,.13)
    # Posición de los ojos sobre el respaldo, ajustada a la inclinación de
    # la luna. Una cámara fija por extremo permite viajar en ambos sentidos.
    asiento = asiento_z or min(z0+1.175,z1-.38)
    ojo = min(te-.265, max(suelo+1.194,pupitre+.426))
    _vista(v,'cabina','Cabina',(x_asiento,ojo,asiento-.062),
           (x_asiento*.14,ojo-.526,asiento-2.423),71)
    w = min(ancho*.93, .93)
    zp = z0+.289
    alto_p = min(.195,w*.23)
    ancho_p = alto_p*3.50
    yp = pupitre+.024
    v.ficha['pupitre']=dict(x=round(float(xp),4),y=round(yp,4),z=round(zp,4),
                            ancho=round(ancho_p,4),alto=round(alto_p,4),giro=-19.)
    m.prisma([(z0,suelo),(z0+.482,suelo),(z0+.508,pupitre-.196),
              (z0+.667,pupitre-.136),(z0+.662,pupitre-.08),
              (z0+.312,pupitre-.075),(z0+.215,pupitre+.126),
              (z0+.058,pupitre+.133),(z0,pupitre+.09)],
             'x',-w,w,mat,bisel=.021)
    # Visera del conjunto de instrumentos, bisel, tornillos y teclas blandas.
    m.caja(xp,yp-.008,zp-.026,ancho_p+.062,alto_p+.054,.042,'negro',giro=(-19,0,0),bisel=.007)
    m.caja(xp,yp+alto_p/2+.033,zp-.063,ancho_p+.102,.023,.162,'gris_oscuro',bisel=.008)
    for lado in (-1,1):
        for s in (-1,1):
            x=xp+lado*(ancho_p*.5+.019)
            y=yp+s*(alto_p*.5+.006)
            z=zp-s*alto_p*.167
            m.cilindro((x,y,z-.016),(x,y,z+.003),.0037,'aluminio',7)
        # Tracción, freno, base sectorial, escala y empuñadura moldeada.
        x=lado*w*.796
        z=z0+.49
        m.caja(x,pupitre-.074,z,.173,.038,.268,'gris_bogie',bisel=.006)
        m.caja(x,pupitre-.054,z,.057,.006,.219,'negro')
        for k in range(10):
            m.caja(x-.047*lado,pupitre-.053,z-.094+.021*k,.027 if k%3==0 else .015,.003,.003,'blanco')
        m.cilindro((x,pupitre-.066,z),(x,pupitre+.077,z-.032),.012,'aluminio',10)
        m.cilindro((x-.039,pupitre+.082,z-.032),(x+.039,pupitre+.082,z-.032),.028,'negro',12)
        for k in (-1,1):
            m.cilindro((x+.036*k,pupitre+.082,z-.032),(x+.042*k,pupitre+.082,z-.032),.021,
                       'cable_rojo' if lado<0 else 'aluminio',10)
        # Banco de pulsadores laterales, con testigos y selectores rotativos.
        xx=xp+lado*(ancho_p*.5+.105)
        m.caja(xx,yp-.012,zp-.031,.139,.189,.04,'negro',giro=(-19,0,0))
        for j in range(4):
            for i in range(3):
                x0=xx+(i-1)*.039
                y0=yp+.049-.041*j
                z0_=zp-.022+.014*j
                color=('gris_equipo','gris_bogie','blanco','boton_verde','amarillo','rojo')[(j+i*3)%6]
                m.caja(x0,y0,z0_,.026,.024,.021,color,giro=(-19,0,0),bisel=.003)
        for j in range(5):
            x=xp+lado*(.082+.051*j)
            m.caja(x,pupitre-.069,z+.036,.038,.015,.083,'negro')
            m.caja(x,pupitre-.061,z+.048,.033,.016,.045,'gris_equipo',giro=(-11,0,0))
            m.caja(x,pupitre-.056,z+.013,.018,.006,.006,'amarillo' if j==3 else 'blanco')
        # Bandeja lateral y rejillas del sistema de ventilación.
        m.caja(lado*(w+.014),pupitre-.116,z0+.454,.098,.067,.513,'gris_bogie')
        for j in range(6):
            m.caja(lado*w*.794,pupitre+.134,z0+.069+.014*j,w*.28,.004,.006,'negro')
        if clasica:
            # Manómetros y voltímetro redondos sobre la visera, con su luneta.
            for j in range(2):
                x=xp+lado*(ancho_p*.5+.235+.112*j)
                if abs(x)>w-.05:
                    continue
                m.cilindro((x,yp+.012,zp-.060),(x,yp+.030,zp-.008),.050,'aluminio',20)
                m.cilindro((x,yp+.0302,zp-.0075),(x,yp+.0312,zp-.0045),.043,'blanco',20)
                m.caja(x+.008,yp+.041,zp-.0035,.005,.034,.003,'rojo' if j else 'negro',giro=(-19,0,-24+40*j))
                m.cilindro((x,yp+.031,zp-.005),(x,yp+.033,zp-.001),.007,'negro',10)
        else:
            # Alas laterales: pantalla de vídeo y de diagnosis, inclinadas
            # hacia el maquinista, y teléfono de tren-tierra.
            x=xp+lado*min(w-.12,ancho_p*.5+.315)
            m.caja(x,yp+.006,zp-.012,.262,.198,.034,'negro',giro=(-19,-lado*24,0),bisel=.007)
            m.caja(x-lado*.004,yp+.011,zp+.005,.226,.158,.006,'pantalla_cabina',giro=(-19,-lado*24,0))
            for k in range(6):
                m.caja(x+(-.08+.032*k)*.91,yp-.078,zp+.034+lado*(-.08+.032*k)*.40,.019,.011,.008,'gris_equipo',giro=(-19,-lado*24,0))
    # Pulsador de seta en resalte, giratorio de luces y radio enclavada.
    x = xp + .376
    z = z0+.541
    for base,r,h_,mat_ in ((-.079,.06,.02,'amarillo'),(-.059,.024,.042,'negro'),
                           (-.017,.041,.013,'rojo'),(-.004,.038,.009,'rojo')):
        m.cilindro((x,pupitre+base,z),(x,pupitre+base+h_,z),r,mat_,16)
    m.cilindro((xp,pupitre-.082,z),(xp,pupitre-.058,z),.042,'gris_bogie',16)
    m.caja(xp,pupitre-.046,z,.019,.027,.063,'negro',giro=(0,30,0))
    xx=xp-.379
    m.caja(xx,pupitre-.068,z-.026,.12,.028,.226,'negro',bisel=.011)
    m.caja(xx,pupitre-.044,z-.025,.048,.045,.184,'gris_oscuro',bisel=.017)
    for k in (-1,1):
        m.caja(xx,pupitre-.029,z-.025+.088*k,.073,.053,.058,'gris_oscuro',bisel=.011)
    m.tubo([(xx,pupitre-.047,z+.086),(xx-.047,pupitre-.077,z+.147),
            (xx-.073,pupitre-.205,z+.124),(xx-.012,pupitre-.262,z+.036)],.005,'negro',6)
    # Franja superior en la unión de la bandeja con el parabrisas.
    m.caja(0,pupitre+.121,z0+.057,w*2.15,.026,.065,'negro',bisel=.008)
    butaca(m,x_asiento,suelo-.042,asiento,1,.52,1.215,'gris_oscuro','negro')
    m.marcar(interior=True)
    v.malla.añadir(m)
    return m
