"""Public passenger infrastructure in the north and north-west."""
from geometry import Scene
from railplan import Plan,side,island
from references import wiki

PLANS={
    # At Campo Grande the platform extensions are split into additional
    # polygons with an A suffix. They are continuations of the same islands.
    '10600':Plan(
        65.2,{1:-17.7,2:-21.5,3:-31.1,4:-34.3,5:-42.6},
        [side(1,-237,299,5.4),island(2,3,-236,296),island(4,5,-150,250)],
        (0,-.5,14,113,12),style='campo-grande',service='ld',
        services={1:'av',2:'av',3:'av'},mapped_numbers=True,passage=13,
        extras=(('Pabellón sur',13.5,-51,13,12,10,'P0','classic'),
                ('Pabellón norte',13.5,50,13,12,10,'P0','classic')),
        roofs=((-18,-.5,22,113,11,'P0','campo-grande'),
               (-38.4,-12,4.7,78,5,'P0','canopy')),
        sources=(('https://www.openstreetmap.org/way/62566310','Campo Grande · edificio de viajeros',
                  'Planta del edificio histórico, acceso central y pabellones extremos.'),
                 ('https://www.openstreetmap.org/way/1284411023','Campo Grande · marquesina',
                  'Huella de la marquesina histórica de 22 × 113 m.')),
        public_entry=(7.3,-.6,-90),
        features=(('ticket','Venta de billetes',0,-24,5,10),('info','Información',2,14,4,3),
                  ('wc','Aseos',0,42,6,6),('cafe','Cafetería',-1,31,8,10)),
        notes='Configuración del edificio histórico anterior al nuevo vestíbulo. Se omite la playa de mercancías.'),
    '15211':Plan(
        42.5,{2:21.9,1:25.7,5:32,3:38.7,'4AM':52.2,'2AM':60.9,'1AM':63.9,'3AM':72.3},
        [side(2,-141,190,-7.3),island(1,5,-142,188),
         island('4AM','2AM',-105,34),island('1AM','3AM',-141,59)],
        (1,-2,20,86,13),style='oviedo',service='cer',services={1:'ld',2:'ld'},
        mapped_numbers=True,passage=-24,public_entry=(-8.2,-2.7,90),
        roofs=((47,0,81,270,8,'P0','slab'),),
        features=(('ticket','Billetes',-2,-30,6,7),('gate','Acceso a Cercanías',8,0,12,2,'P0',None,90),
                  ('cafe','Cafetería',-1,21,9,13),('info','Información',1,5,4,3)),
        sources=(('https://www.openstreetmap.org/way/80580823','Estación del Norte de Oviedo','Edificio, fachada y acceso principal.'),
                 (wiki('Estación de Oviedo'),'Oviedo · edificio y vías','Losa, cuatro andenes y distinción entre vías de ancho ibérico y métrico.')),
        notes='Se muestra el haz principal bajo la Losa sin ramales laterales ni maniobras. AM identifica las vías de ancho métrico.'),
}

def leon(code,clip):
    p=Scene(code,clip,150.8,'modern','hybrid','rail',center=(10,190))
    p.cite('https://www.openstreetmap.org/way/109878162','León · estación de viajeros',
           'Vestíbulo en cabecera, cuatro toperas de superficie, andenes pasantes 9 y 11 y zona histórica.',True)
    p.cite(wiki('Estación de León'),'León · evolución de la terminal',
           'Relación de la terminal en superficie con la posterior estación pasante.')
    p.scene['notes']=('Se combinan las dos estaciones. Las longitudes siguen los polígonos públicos actuales en lugar del primer '
        'proyecto provisional. Alturas, zonas interiores y comunicaciones verticales aproximadas.')
    p.level('N1','Andén pasante hacia Asturias',-7.5)
    p.level('P0','Vestíbulo y terminal',0)
    p.track(1,39.7,132,382,type='av',through=False)
    p.track(2,35.4,132,496,type='av',through=False)
    p.track(3,26.2,133,496,type='ld',through=False)
    p.track(4,22.1,133,282,type='md',through=False)
    p.track(9,-10.9,-153,244,'N1','av')
    p.track(11,-20.8,-153,244,'N1','av')
    p.platform([1],43.5,248,4.1,236)
    p.platform_between(2,3,130,483)
    p.platform([4],17.7,197.5,5.3,137)
    p.platform_between(9,11,-97,171)
    p.hall('Vestíbulo de cabecera',25.5,119,40,22,7)
    p.hall('Acceso a la estación pasante',-14.5,119,40,48,7)
    p.hall('Antigua estación del Norte',2.8,2,11.7,89.5,12,'P0','classic')
    p.hall('Galería de la estación histórica',1,70,10,49,6)
    p.roof(-13,2,24,90,7.3,'N1','slab')
    p.roof(-16,-98,21,105,7.3,'N1','slab')
    for a in p.scene['platforms'][:3]:p.roof(a['x'],196,a['w'],125,5.5)
    p.feature('entry','Acceso principal',27.6,106,10,2)
    p.feature('entry','Acceso de la estación histórica',7,4.4,10,2,angle=-90)
    p.feature('ticket','Billetes',0,111,8,4)
    p.feature('info','Información',9,118,4,3)
    p.feature('check','Embarque de alta velocidad',31,123,12,6)
    p.feature('wc','Aseos',-27,124,6,6)
    p.feature('escalator','Acceso a las vías 9 y 11',-15.9,111,3.8,17,'N1',to='P0')
    p.feature('lift','Ascensor del andén pasante',-15.9,132,3,3,'N1',to='P0')
    p.feature('stairs','Salida a la galería',-15.9,5,3.8,16,'N1',to='P0')
    return p

def abando(code,clip):
    p=Scene(code,clip,231.1,'abando','terminus','rail',center=(19,79),name='Bilbao Abando Indalecio Prieto')
    p.cite('https://www.openstreetmap.org/way/28776478','OpenStreetMap · Bilbao Abando',
           'Cabecera y haz de ocho vías. Los andenes curvos se han representado mediante rectas.',True)
    p.cite(wiki('Estación de Abando Indalecio Prieto'),'Abando · disposición por plantas',
           'Tres niveles de servicio, vidriera, cinco andenes y comunicación con el Metro.')
    p.scene['notes']=('Orientación y planta de vías tomadas de la cartografía. La organización por niveles sigue la descripción '
        'del edificio. Alturas, interiores comerciales y posiciones de los servicios estimados.')
    p.level('P0','Acceso y Metro',0)
    p.level('P1','Entreplanta comercial',4.5)
    p.level('P2','Andenes y vidriera',9)
    for j,u in enumerate((-6.5,-2.2,6.8,11.4,20.9,24.9,36,39.7)):
        p.track(j+1,u,-82 if j<6 else -44,[298,244,244,245,245,280,280,322][j],
                'P2','cer' if j<6 else 'ld')
    p.platform([1],-11.6,102.5,6.7,375,'P2')
    p.platform_between(2,3,-85,240)
    p.platform_between(4,5,-85,237)
    p.platform_between(6,7,-85,281)
    p.platform([8],43.6,138.5,4.1,371,'P2')
    p.hall('Plaza Circular',9,-73,48,48,4.5,'P0','classic')
    p.hall('Galería de acceso',44,-60,22,38,4.5,'P0','classic')
    p.hall('Galería comercial',9,-73,48,48,4.5,'P1','classic')
    p.hall('Restauración',44,-60,22,38,4.5,'P1','classic')
    p.hall('Vestíbulo de la vidriera',9,-94,50,18,14,'P2','abando')
    p.hall('Vestíbulo lateral',43,-66,18,38,10,'P2','classic')
    p.roof(16,6,64,182,22,'P2','abando')
    p.feature('entry','Plaza Circular',8,-97,14,2)
    p.feature('metro','Metro Bilbao · Abando',-10,-63,8,4,angle=90)
    p.feature('retail','Galería de tiendas',26,-70,9,22)
    p.feature('cafe','Restauración',43,-59,13,20,'P1')
    p.feature('retail','Galería de tiendas',24,-66,9,22,'P1')
    p.feature('wc','Aseos',-8,-62,7,5,'P1')
    p.feature('ticket','Venta de billetes',-4,-96,11,4,'P2')
    p.feature('info','Información al viajero',24,-93,5,3,'P2')
    p.feature('gate','Acceso a Cercanías',8,-87,20,2,'P2')
    p.feature('escalator','Subida a entreplanta',5,-78,5,10,'P0',to='P1')
    p.feature('escalator','Subida a andenes',7,-90,5,10,'P1',to='P2',angle=180)
    p.feature('lift','Ascensor',15,-91,3,3,'P0',to='P2')
    return p

def gijon(code,clip):
    p=Scene(code,clip,226.5,'modern','terminus','rail',center=(8,121))
    p.cite('https://www.openstreetmap.org/way/84658593','Xixón · Sanz Crespo',
           'Planta en L, posición de los seis topes y líneas centrales de los tres andenes.',True)
    p.cite(wiki('Estación de Gijón'),'Estación de Gijón','Configuración de terminal, dos anchos y volúmenes del edificio.')
    p.scene['notes']=('Se representan los tres andenes compartidos por líneas de ancho ibérico y métrico. '
        'Las longitudes siguen los tramos públicos cartografiados. Altura y distribución de servicios aproximadas.')
    p.level('P0','Vestíbulo y andenes',0)
    for n,x,z1 in ((3,-22,212),(1,-14.6,212),(2,-9.9,360),(12,-2,360),(11,1.8,181),(13,8.2,181)):
        p.track(n,x,7,z1,type='ld' if n in (1,2) else 'cer')
    p.platform_between(3,1,0,198)
    p.platform_between(2,12,-2,350)
    p.platform_between(11,13,1,175)
    p.hall('Vestíbulo de Sanz Crespo',4,-12.5,54,25,6)
    p.hall('Acceso de la calle Carlos Marx',36,-9,12,44,10)
    p.roof(-7,60,37,120,6,'P0','canopy')
    p.feature('entry','Acceso principal',18.3,-25.9,11,2)
    p.feature('ticket','Billetes',-7,-19,12,4)
    p.feature('gate','Cercanías',4,-4,12,2)
    p.feature('info','Información',18,-12,4,3)
    p.feature('wc','Aseos',35,-20,6,6)
    return p

def aviles(code,clip):
    p=Scene(code,clip,154.6,'classic','through','rail',center=(15,-10))
    p.cite('https://www.openstreetmap.org/way/94135018','OpenStreetMap · Avilés',
           'Edificio principal, anexo y huellas de las tres plataformas.',True)
    p.cite(wiki('Estación de Avilés'),'Avilés · estación intermodal','Pasarela hacia la vía métrica y distribución de los andenes.')
    p.scene['notes']=('Se distinguen los dos anchos. Posiciones aproximadas de la pasarela y de los servicios. '
        'La numeración de vías métricas y vías de paso es orientativa.')
    p.level('P0','Andenes y vestíbulo',0)
    p.level('P1','Pasarela a vía métrica',6)
    for n,x in ((1,10.9),(2,17.2),(3,22.4),(4,27.1),(5,35),('1AM',40.9),('2AM',49)):
        p.track(n,x,-105,109,type='cer',passenger=n not in (3,4,5))
    p.platform([1],6.9,12,4.3,102)
    p.platform_between(1,2,-48,71)
    p.platform_between('1AM','2AM',-79,53)
    p.hall('Estación de Avilés',-2,-8,12,62,10)
    p.hall('Anexo de la estación',-12,-28,14,18,7)
    p.hall('Pasarela hacia los andenes de ancho métrico',22,-24,51,4,3.2,'P1','modern')
    p.roof(13.9,3,3.2,62,5)
    p.roof(44.9,-20,4.2,58,5)
    for x in (0,44.9):p.feature('stairs','Acceso a la pasarela',x,-17,3.1,13,'P0',to='P1',angle=180)
    p.feature('ticket','Venta de billetes',-2,4,5,6)
    p.feature('entry','Acceso principal',-8,-5,7,2,angle=90)
    p.feature('cafe','Cafetería',-2,14,7,8)
    return p

PLANS.update({'15100':leon,'13200':abando,'15410':gijon,'16403':aviles})
