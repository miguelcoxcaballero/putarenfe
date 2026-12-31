"""Directed interpretations of published passenger floor plans.

These are simplified, independently modelled measurements and spatial
relations. Do not copy or bundle the source maps. See docs/PLANOS.md for
the difference between measured geometry and indicative features.
"""
from geometry import Scene, custom_url, rotate

THESIS='https://tecnica-vialibre.es/documentos/Libros/BorjaArostegui_Tesis.pdf'
ATOCHA_RENFE=custom_url('madrid-puerta-atocha-almudena-grandes')
ATOCHA_GUIDE='https://www.seat61.com/stations/madrid-atocha.htm'

def atocha(code,clip):
    p=Scene(code,clip,139,'atocha-av','terminus','plan',center=(0,200))
    p.cite(THESIS+'#page=248','Estudio Rafael Moneo · planos de Puerta de Atocha',
           'B. Aróstegui, figs. 5.102 y 5.103. Embarque, conexiones, comercios y ocho andenes.',True)
    p.cite(THESIS+'#page=364','Adif · nivel de llegadas y cubiertas',
           'Figs. 5.277, 5.278 y 5.282. Pasarela de 103,7 × 33,15 m a 9 m sobre los andenes.')
    p.cite(ATOCHA_RENFE,'Renfe · Madrid Puerta de Atocha','Identidad de la parada y jardín tropical.')
    p.cite(ATOCHA_GUIDE,'The Man in Seat 61 · Madrid Atocha','Uso actual de las plantas, enlaces y servicios al viajero.')
    p.cite('https://www.openstreetmap.org/way/255246387','OpenStreetMap · antigua estación',
           'Giro de la nave y dimensiones de las alas respecto al nuevo haz de vías.')
    p.cite('https://www.openstreetmap.org/way/733993037','OpenStreetMap · Puerta de Atocha',
           'Perímetro, orientación, numeración y posición de los topes de las vías 1 a 15.')
    p.scene['notes']=('Edificio histórico y terminal de alta velocidad. La estación de Cercanías se visita aparte. '
        'Se han simplificado la inclinación de los vestíbulos, el abanico de vías y las cubiertas. '
        'Los controles y servicios son elementos escénicos, sin ubicación exacta. No se representan obras temporales.')
    p.level('P0','Andenes y jardín tropical',0)
    p.level('P1','Embarque superior',6.3)
    p.level('P2','Pasarela de llegadas',9)
    # Projected axes near the head of the platforms, followed by start and
    # end chainages measured on the public station map (not track lengths).
    x=[57,43.2,39.2,27.7,22.8,12.6,6.4,-6.8,-11.9,-24.2,-30.2,-41.2,-45.6,-57,-62.5]
    start=[116.5,83.3,81.7,78.5,76.3,72.6,72.3,67.9,67.9,63.8,63.1,59.1,58.5,90.9,90.5]
    end=[574,573,570,571,571,571,565,564,562,561,560,558,555,554,432]
    for i,axis in enumerate(x):
        p.track(i+1,axis,start[i],end[i],type='av')
    for j in range(0,14,2):
        p.platform_between(j+1,j+2,62+.21*((x[j]+x[j+1])/2),min(end[j:j+2])-3)
    p.platform([15],-68,240,7.5,376)
    # The long axis of the former trainshed deviates from the AV terminal.
    # y is the level floor datum. The three public levels are flattened.
    def old(dx,dz):
        a,b=rotate(dx,dz,-11.9)
        return 12+a,-74+b
    p.hall('Nave histórica de Alberto de Palacio',12,-74,49,152,26,'P0','atocha-historic',-11.9)
    for sign,where in ((-1,'Méndez Álvaro'),(1,'Ciudad de Barcelona')):
        p.hall('Ala de '+where,*old(32*sign,-1),15,148,12,'P0','classic',-11.9)
    p.hall('Vestíbulo de salidas',-4,31,125,65,6.3,'P0','atocha-av',-11.9)
    p.hall('Enlace con Atocha Cercanías',84,40,52,16,6.3,'P0','modern')
    p.hall('Sala de embarque superior',-5,43,124,46,8.2,'P1','atocha-av',-11.9)
    p.hall('Vestíbulo de llegadas',94,77,64,43,6,'P2','modern')
    p.hall('Galería de conexión',67,199,10,205,4.2,'P2','modern')
    p.hall('Pasarela sobre las vías',2,318,103.7,33.15,4.2,'P2','modern')
    p.hall('Enlace de la pasarela',63,318,19,33.15,4.2,'P2','modern')
    # Four roof families visible in the longitudinal and transverse sections.
    p.roof(-5,117,138,108,14.4,style='atocha-av')
    p.roof(-5,208,138,74,10,style='canopy')
    p.roof(-5,311.4,138,132.8,14,style='atocha-av')
    p.roof(3,469,119,182,10,style='canopy')
    p.roof(-66,404,17,52,9,style='canopy')
    def former(kind,name,dx,dz,w,d,**kw):
        p.feature(kind,name,*old(dx,dz),w,d,angle=-11.9,**kw)
    former('garden','Jardín tropical',0,-7,31,104)
    former('entry','Plaza del Emperador Carlos V',0,-76,16,3)
    former('entry','Acceso de Méndez Álvaro',-39,-38,3,13)
    former('taxi','Taxis de la antigua estación',-47,-35,7,30)
    former('ticket','Venta de billetes',-31,13,9,28)
    former('retail','Galería de tiendas',30,8,11,45)
    former('retail','Cafeterías',-30,-26,10,24)
    former('info','Información al viajero',19,60,5,3)
    former('escalator','Embarque en planta primera',0,77,6.5,20,to='P1')
    former('lift','Ascensor de salidas',-11,74,3,3,to='P1')
    p.feature('metro','Cercanías y Metro',108,40,5,10,angle=90)
    p.feature('entry','Acceso de Cercanías',61,40,3,9,angle=90)
    p.feature('ticket','Atención y billetes',-37,11,21,4,angle=-11.9)
    p.feature('retail','Tiendas del vestíbulo',-22,24,25,5,angle=-11.9)
    p.feature('wc','Aseos',-53,22,10,7,angle=-11.9)
    p.feature('check','Control de equipajes',30,43,15,5,angle=-11.9)
    p.feature('check','Control de equipajes',1,34,14,5,'P1',angle=-11.9)
    p.feature('retail','Sala Club',-42,31,20,10,'P1',angle=-11.9)
    p.feature('wc','Aseos',43,40,8,5,'P1',angle=-11.9)
    p.feature('entry','Llegadas · Ciudad de Barcelona',125,76,3,17,'P2',angle=90)
    p.feature('taxi','Taxis de llegadas',113,48,20,9,'P2')
    p.feature('info','Conexiones y salidas',96,83,7,3,'P2')
    p.feature('escalator','Acceso a salidas',58,62,4,15,'P1',to='P2',angle=90)
    for i,a in enumerate(p.scene['platforms']):
        u=a['x']
        label='Vías '+' y '.join(a['tracks']) if len(a['tracks'])>1 else 'Vía 15'
        p.feature('gate',label,u,56+u*.21,5,2.4,'P0',angle=-11.9)
        p.feature('gate',label,u,56+u*.21,5,2.4,'P1',angle=-11.9)
        p.feature('escalator','Rampa de embarque',u,76+u*.21,3.8,22,'P0',to='P1',angle=180)
        if i<7:
            p.feature('escalator','Rampa de llegadas',u,290,3.8,26,'P0',to='P2')
            p.feature('lift','Ascensor de llegadas',u,318,3.2,3.2,'P0',to='P2')
    return p

LANDMARKS={'60000':atocha}

def atocha_cercanias(code,clip):
    p=Scene(code,clip,140.35,'atocha-cercanias','through','plan',center=(0,160))
    p.cite(THESIS+'#page=235','Atocha Cercanías · plantas y sección de Moneo',
           'B. Aróstegui, figs. 5.80 a 5.86. Distribución a las cotas 628,5, 624,5, 620,3, 617 y 611,9 m.',True)
    p.cite(THESIS+'#page=250','Ampliación de Cercanías','Fig. 5.104. Evolución de las conexiones con los andenes.')
    p.cite(ATOCHA_GUIDE,'The Man in Seat 61 · Madrid Atocha','Vestíbulo, accesos a Cercanías y conexión con alta velocidad.')
    p.cite('https://www.openstreetmap.org/way/255246391','OpenStreetMap · Atocha Cercanías',
           'Longitud y posición de las cinco islas y relación con la zona de intercambio.')
    p.scene['notes']=('Cinco cotas del proyecto original, referidas al vestíbulo. Se representan diez vías aun cuando haya cierres por obras. '
        'Se han rectificado las curvas del haz y simplificado los enlaces verticales. La ubicación de los servicios es orientativa.')
    p.level('N2','Andenes de Cercanías',-8.4)
    p.level('N1','Distribuidor',-3.3)
    p.level('P0','Vestíbulo',0)
    p.level('P1','Intercambiador',4.2)
    p.level('P2','Rotonda y plaza',8.2)
    for i,x in enumerate((32.2,21.7,17.6,7.2,3.2,-6.8,-11.3,-21,-25.5,-35.1)):
        p.track(i+1,x,0,410,'N2','cer')
    for j,end in enumerate((296,395,377,347,314)):
        p.platform_between(2*j+1,2*j+2,84,end)
    p.hall('Distribuidor de andenes',-2,94,77,29,3.3,'N1','modern')
    p.hall('Vestíbulo de Cercanías',-2,27,84,105,4.2,'P0','atocha-cercanias')
    p.hall('Enlace con la estación histórica',-2,-38,91,25,4.2,'P0','modern')
    p.hall('Galería de intercambio',1,-7,84,69,4,'P1','atocha-cercanias')
    p.hall('Rotonda de Atocha',-3,-1,35,35,10,'P2','atocha-cercanias')
    for x in (-39,36):
        p.hall('Pasillo lateral',x,170,7,181,4.2,'P0','modern')
    for z in (169,255):
        p.hall('Pasarela de distribución',-1.5,z,68,11,4.2,'P0','modern')
    p.roof(-2,195,82,267,12.6,'N2','slab')
    p.feature('entry','Plaza del Embarcadero',-3,-18,14,3,'P2')
    p.feature('taxi','Taxis y autobuses',-4,-35,31,9,'P2')
    p.feature('metro','Metro · Atocha',41,-18,5,12,'P1',angle=90)
    p.feature('entry','Avenida de la Ciudad de Barcelona',38,-40,15,3,'P1')
    p.feature('entry','Alta velocidad y largo recorrido',-45,-37,3,14,angle=270)
    p.feature('entry','Jardín tropical',-43,5,3,12,angle=270)
    p.feature('ticket','Billetes de Cercanías',19,14,14,4)
    p.feature('info','Información y atención al viajero',-20,13,9,4)
    p.feature('gate','Acceso a los andenes',-1,45,43,3)
    p.feature('retail','Galería comercial',24,-26,19,7,'P1')
    p.feature('wc','Aseos',29,92,8,7,'N1')
    p.feature('wc','Aseos',-34,92,8,7,'N1')
    for x in (11,-17):
        p.feature('escalator','Escaleras del intercambiador',x,-3,5,12,'P0',to='P1')
        p.feature('escalator','Subida a la rotonda',x,-3,5,12,'P1',to='P2')
    p.feature('lift','Ascensor del vestíbulo',2,-2,3.2,3.2,'P0',to='P1')
    for i,a in enumerate(p.scene['platforms']):
        x=a['x']
        p.feature('escalator','Andén '+str(i+1),x,76,3.4,11,'N1',to='P0',angle=180)
        p.feature('escalator','Subida al distribuidor',x,101,3.4,14,'N2',to='N1',angle=180)
        p.feature('stairs','Acceso al vestíbulo',x,157,3.6,24,'N2',to='P0')
        p.feature('escalator','Acceso al vestíbulo',x,267,3.4,24,'N2',to='P0',angle=180)
        p.feature('lift','Ascensor del andén',x,255,3.2,3.2,'N2',to='P0')
    return p

LANDMARKS['18000']=atocha_cercanias

TRENSCAT='https://www.trenscat.com/renfe/'

def sants(code,clip):
    p=Scene(code,clip,51,'sants','through','plan',center=(-15,-57))
    p.cite('https://www.barcelona-tourist-guide.com/en/transport/stations/estacio-sants/maps-barcelona-sants.html',
           'Adif · plano de Barcelona Sants','Plano de viajeros de 2008 reproducido por Barcelona Tourist Guide. '
           'Accesos, separación de vestíbulos, núcleos de escaleras, venta y servicios.',True)
    p.cite(TRENSCAT+'images/bcnsants/vestibul_sants.gif','Trenscat · axonometría de Sants',
           'Enlaces de las plazas con el vestíbulo, accesos a Metro y andenes.')
    p.cite(TRENSCAT+'barcelonasants_ct.html','Trenscat · Barcelona Sants',
           'Siete andenes, seis vías en ancho estándar y ocho en ancho ibérico.')
    p.cite('https://www.seat61.com/stations/barcelona-sants.htm','The Man in Seat 61 · Barcelona Sants',
           'Uso de las vías y conexiones con el hotel y el metro.')
    p.cite(custom_url('barcelona-sants'),'Renfe · Barcelona Sants','Nombre y contexto urbano de la estación.')
    p.cite('https://www.openstreetmap.org/way/134565983','OpenStreetMap · Sants',
           'Dimensiones de la losa en superficie. Huella del hotel y longitudes de los andenes del plano de vías.')
    p.scene['notes']=('Composición anterior a la ampliación de Sants. El plano de viajeros se ha ajustado a las huellas públicas del edificio. '
        'Se han rectificado las curvas de las vías. Las alturas y los elementos de atención al público son aproximados. '
        'El hotel se representa solo como volumen exterior.')
    p.level('N1','Andenes',-7)
    p.level('P0','Vestíbulo de Sants',0)
    p.level('P1','Cubierta y hotel',7.4)
    axes=[36.6,25.5,20.6,6.6,1.6,-11.7,-16.9,-30,-35.6,-48.7,-53.9,-66.9,-72.2,-86.7]
    ranges=[(-229,102),(-262,140),(-264,101),(-254,143),(-254,145),(-254,146),(-254,36)]
    for j,u in enumerate(axes):
        z0,z1=ranges[j//2]
        p.track(j+1,u,z0-16,z1+18,'N1','av' if j<6 else 'cer' if j<12 else 'md')
    for j,(z0,z1) in enumerate(ranges):
        p.platform_between(2*j+1,2*j+2,z0,z1,gap=1.84)
    p.hall('Vestíbulo de Barcelona Sants',-14.5,-105.5,136,150,7.4,'P0','sants')
    p.hall('Hotel sobre la estación',-17.5,-128,105,50,21,'P1','sants-hotel')
    # The published Adif passenger diagram has Joan Peiró at the top and
    # Països Catalans at the bottom. Its 606 by 633 reference box maps to
    # the street-level OSM outline (136 by 150 metres).
    def adif(kind,name,u,v,w,d,angle=0):
        p.feature(kind,name,-82.5+(u-22)*136/606,-180.5+(v-293)*150/633,w,d,angle=angle)
    for u in (68,318,577):
        adif('entry','Plaça de Joan Peiró',u,293,11,2)
    for u in (339,474):
        adif('entry','Plaça dels Països Catalans',u,926,12,2,180)
    adif('taxi','Taxis de Joan Peiró',575,249,21,5)
    adif('bus','Autobuses urbanos',270,250,27,6)
    adif('metro','Metro L3 y L5',611,560,12,5,90)
    adif('wc','Aseos',609,630,7,10)
    adif('wc','Aseos accesibles',431,345,8,7)
    adif('wc','Aseos',98,900,8,5)
    adif('lounge','Sala Club',157,525,17,11)
    adif('ticket','Billetes de Rodalies',163,579,18,5)
    adif('ticket','Venta anticipada',251,579,16,5)
    adif('ticket','Venta de alta velocidad',443,579,12,5)
    adif('info','Información y atención al viajero',398,576,5,4)
    adif('check','Control de equipajes de alta velocidad',504,595,14,7)
    adif('gate','Acceso a Rodalies',244,714,21,3)
    adif('gate','Acceso a regionales',166,772,7,3)
    adif('retail','Comercios',129,359,16,14)
    adif('retail','Comercios',231,359,16,14)
    adif('cafe','Restauración',561,853,20,17)
    adif('retail','Comercios',400,840,13,16)
    adif('lounge','Sala de espera de alta velocidad',566,461,7,16)
    adif('lift','Acceso al hotel',470,318,3.8,3.8)
    p.scene['features'][-1]['to']='P1'
    for j,a in enumerate(p.scene['platforms']):
        u=a['x']
        if j<3:
            p.feature('gate','Vías '+' y '.join(a['tracks']),u,-155,5,2)
            p.feature('escalator','Acceso a alta velocidad',u,-145,4,15,'N1',to='P0',angle=180)
            p.feature('lift','Ascensor de andén',u,-134,3.2,3.2,'N1',to='P0')
        else:
            p.feature('escalator','Acceso al andén',u,-68,3.6,14,'N1',to='P0',angle=180)
            p.feature('lift','Ascensor de andén',u,-52,3.2,3.2,'N1',to='P0')
            p.feature('stairs','Escaleras',u,-42,3.4,12,'N1',to='P0')
    p.roof(-25,-218,137,75,6.9,'N1','slab')
    p.roof(-25,13,137,86,6.9,'N1','slab')
    p.roof(-15,79,118,46,6.9,'N1','slab')
    p.roof(-24,124,94,44,6.9,'N1','slab')
    return p

LANDMARKS['71801']=sants
