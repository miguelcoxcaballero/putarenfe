"""Public passenger interiors digitised in the same OSM survey as the tracks.

The listed way IDs are a manual selection. An unlabelled room, technical
enclosure or non-public area is never inferred to be a passenger facility.
Closed outlines are simplified to centimetres. Where an access map only
supplies a centreline, retain it as evidence and flag its width as inferred.
"""
from shapely.geometry import LineString,Polygon
from geometry import quantize,q

def way_url(i):
    return 'https://www.openstreetmap.org/way/'+str(i)

class Interior:
    def __init__(self,scene):
        self.p=scene
        self.s=scene.scene
        self.ways={i:(tag,points) for i,tag,points in scene.clip['ways']}

    def public(self,i):
        tag,points=self.ways[i]
        if tag.get('access') in ('no','private') or tag.get('foot') in ('no','private'):
            raise ValueError(f'No es un espacio público de viajeros {i}')
        return [self.p.project(*xy) for xy in points]

    def cite(self,i,title,scope,tier='plan'):
        url=way_url(i)
        if not any(t['url']==url for t in self.s['sources']):
            self.p.cite(url,title,scope)
        if tier=='plan' and self.s['tier']!='plan':
            self.s['tier']='plan'
            self.s['source']=url
            self.s['planKind']='indoor'
            self.s['notes']=self.s['notes'].replace('Plano ferroviario simplificado. Se muestran las vías del entorno de viajeros. ','')
        elif tier=='rail':
            self.s.setdefault('planKind','access')

    def surface(self,i,kind,name,level='P0',width=None,feature=None):
        path=self.public(i)
        if width:
            poly=LineString(path).buffer(width/2,cap_style='flat',join_style='mitre')
        else:
            if len(path)<4 or path[0]!=path[-1]:raise ValueError(f'Contorno abierto {i}')
            poly=Polygon(path)
        if not poly.is_valid:poly=poly.buffer(0)
        if not poly.is_valid or poly.area<.5 or poly.geom_type!='Polygon':
            raise ValueError(f'Área no válida {i}')
        points=quantize(poly.simplify(.12).exterior.coords,2)
        if len(points)<4 or not Polygon(points).is_valid:raise ValueError(f'Polígono degenerado {i}')
        row=dict(kind=kind,name=name,level=level,osmWay=i,points=points)
        if width:row['estimatedWidth']=width
        self.s.setdefault('rooms',[]).append(row)
        if feature:
            if feature is True:
                x0,z0,x1,z1=poly.bounds
                x,z=poly.representative_point().coords[0]
                w=min(12,(x1-x0)*.69)
                d=min(9,(z1-z0)*.64)
                angle=0
            else:
                x,z,w,d,*rest=feature
                angle=rest[0] if rest else 0
            self.p.feature(kind,name,x,z,w,d,level,angle=angle,osmWay=i)

    def rooms(self,level,rows):
        for i,kind,name,*feature in rows:
            self.surface(i,kind,name,level,feature=feature[0] if feature else None)

    def replace(self,*kinds):
        self.s['features']=[f for f in self.s['features'] if f['kind'] not in kinds]

def sorolla(a):
    a.cite(1278933269,'Joaquín Sorolla · plano interior de viajeros',
        'Vestíbulo, accesos sur y norte, taquillas, comercios a ambos lados de la sala y servicios de la galería lateral.')
    a.replace('ticket','cafe','wc','info','taxi')
    a.rooms('P0',(
        (1278933269,'hall','Vestíbulo y galería hacia las vías laterales'),
        (1278933243,'cafe','Restaurante y cafetería',(106,-159,9,13)),
        (1278933245,'retail','Parafarmacia',True),
        (1278933246,'ticket','Billetes · iryo',(127.5,-153,6.1,5.2)),
        (1278933247,'ticket','Billetes · Renfe',(137.1,-154,7,5)),
        (1278933250,'cafe','Restauración',(140.7,-189,7,12)),
        (1278933253,'cafe','Cafetería del acceso sur',(61.4,-117,11,14)),
        (1278933254,'retail','Alquiler de vehículos'),
        (1278933255,'retail','Alquiler de vehículos'),
        (1278933256,'retail','Alquiler de vehículos'),
        (1278933257,'retail','Alquiler de vehículos'),
        (1278933260,'cafe','Bebidas y horchata',True),
        (1278933262,'wc','Aseos',True),
        (1278933263,'retail','Productos valencianos',True),
        (1278933264,'retail','Alimentación'),
        (1278933266,'retail','Tienda de regalos',True),
        (1278933268,'info','Información turística',True),
        (1278933271,'retail','Complementos',True),
        (1278933272,'retail','Alimentación'),
        (1278933273,'cafe','Café',True),
        (1278933274,'retail','Agencia de viajes'),
    ))
    p=a.p
    p.feature('entry','Acceso norte',151.2,-203.5,6.3,1.8)
    p.feature('entry','Acceso junto a las taquillas',114.8,-172.1,3.2,1.5)
    p.feature('entry','Acceso lateral de San Vicente',85,-140,12,1.7,angle=13)
    p.feature('taxi','Taxis',121,-204,18,4)
    p.feature('retail','Alquiler de vehículos',62.3,-91.8,12,4)
    p.feature('wc','Aseos de la galería',160.3,-116.8,7.3,6.7)

def nord(a):
    a.cite(1279776119,'Estació del Nord · plano del vestíbulo',
        'Corredor transversal, accesos de Xàtiva, información y atención turística a la derecha de la entrada.')
    a.cite(1279912031,'Estació del Nord · planta pública de la nave',
        'Vestíbulo ante los andenes, pasillos de acceso y galerías comerciales de Bailén y Alicante.')
    a.replace('cafe','retail','wc','info')
    a.rooms('P0',(
        (1279776119,'corridor','Paso del vestíbulo modernista'),
        (1279912031,'hall','Cabecera de los andenes'),
        (1279776113,'info','Información ferroviaria',(-22.8,4,8,3.8)),
        (1279776115,'info','Atención turística',(-28.5,-11,6.3,4.2)),
        (1279912014,'corridor','Paso a la calle Bailén'),
        (1279912016,'retail','Comercio del vestíbulo',True),
        (1279912017,'corridor','Acceso de Bailén'),
        (1279912018,'retail','Complementos',True),
        (1279912020,'retail','Alimentación',True),
        (1279912021,'retail','Cambio de moneda'),
        (1279912022,'retail','Farmacia',True),
        (1279912023,'wc','Aseos',True),
        (1279912024,'cafe','Cafetería de Bailén',(-22.9,87.4,8,15)),
        (1279912026,'retail','Regalos',True),
        (1279912028,'retail','Comercios de Alicante',(33.1,51.5,6.5,14)),
        (1279912029,'retail','Loterías'),
        (1279912030,'cafe','Panadería y café',True),
        (1279912032,'lounge','Alojamiento'),
    ))
    p=a.p
    p.feature('entry','Acceso de Bailén junto a los andenes',-33.1,113.3,8.2,2,angle=90)
    p.feature('wc','Aseos del ala Alicante',33.6,96.8,6,6)

PUBLIC = {'03216':sorolla,'65000':nord}

def apply_interiors(scene):
    key=scene.scene['id']
    if key in PUBLIC: PUBLIC[key](Interior(scene))

def concordia(a):
    a.rooms('P0',(
       (967947178,'hall','Vestíbulo de La Concordia'),
       (967947177,'ticket','Billetes de ancho métrico'),
       (968104583,'cafe','Cafetería de la terminal'),
    ))
    a.rooms('P1',(
       (967947202,'corridor','Paso al andén'),
       (967947204,'corridor','Paso al andén'),
    ))

def abando(a):
    a.cite(44111840,'Bilbao Abando · Vialia',
       'Perímetro del cuerpo de entrada por la plaza Circular. Se distinguen las galerías en la planta baja y la entreplanta.')
    a.cite(496213852,'Bilbao Abando · corredor peatonal',
        'Planta pública de los pasillos y locales de la plaza Circular. Recorrido de las dos escaleras entre niveles.')
    p=a.p
    p.hall('Vialia · plaza Circular',9.6,-116,48,38,4.5,'P0','classic')
    p.hall('Vialia · planta superior',9.6,-116,48,38,4.5,'P1','classic')
    p.hall('Galería de la plaza',9.6,-119,48,32,8.5,'P2','classic')
    a.replace('lift','escalator')
    for f in a.s['features']:
        if f['kind']=='entry' and f['name']=='Plaza Circular':f['z']=-134.4
    a.surface(496213852,'corridor','Galería de acceso a Vialia',width=4.8)
    a.surface(1106907154,'corridor','Enlace con el Metro',width=3.8)
    a.surface(1106907155,'corridor','Pasillo de la plaza',width=4)
    a.rooms('P0',(
        (496205893,'cafe','Cafetería',True),
        (496209630,'retail','Loterías',True),
        (496209633,'retail','Dulces',True),
    ))
    p.feature('escalator','Subida a entreplanta',-1.7,-99.3,3.8,21,'P0',to='P1')
    p.feature('escalator','Subida a andenes',18.8,-99,3.8,21,'P1',to='P2')
    p.feature('lift','Ascensor de la plaza',16.5,-106.1,3,3,'P0',to='P2')
    p.feature('lift','Ascensor de la plaza',1.1,-104.3,3,3,'P0',to='P2')
    p.feature('taxi','Taxis de Abando',-19.5,-108.5,12,4,angle=90)
    p.feature('entry','Acceso lateral',55,-55.4,8,2,angle=-90)
    a.s['notes']=('Edificio de viajeros y planta pública de Vialia según la cartografía. '
        'Se han simplificado las curvas del haz y los límites de la plaza. '
        'Anchura de las galerías, altura de pisos, vidriera y servicios de las plantas altas aproximados.')

def vitoria(a):
    a.cite(460985489,'Vitoria-Gasteiz · distribución interior',
        'Pasillo de entrada entre plaza y andenes, taquillas, información, cafetería y aseos de la planta baja.')
    a.replace('ticket','cafe','info','lift')
    a.surface(460985489,'corridor','Paso del vestíbulo',width=4.5)
    a.rooms('P0',(
       (504870239,'cafe','Cafetería y tienda',(0,16.3,8.8,14)),
       (504870241,'wc','Aseos',True),
       (504870247,'info','Atención al viajero',(3.7,-15.6,3.2,2.4)),
       (504870248,'ticket','Venta de billetes',(-3.8,-15.6,8.7,2.8)),
    ))
    a.p.feature('entry','Salida al andén',-9.2,-4.8,4,1.6,angle=90)
    a.p.feature('lift','Ascensor',-16.4,-36.2,2.8,2.8,'N1',to='P0')
    a.p.feature('lift','Ascensor',-32.9,-36.9,2.8,2.8,'N1',to='P0')

def santa_ana(a):
    a.cite(1484888624,'Antequera Santa Ana · plano de viajeros',
        'Vestíbulo de acceso, pasillos, conexión de la sala de embarque con la venta de billetes y paso inferior.')
    a.rooms('P0',(
       (1484888624,'hall','Vestíbulo de viajeros'),
       (1484888625,'ticket','Venta de billetes'),
    ))
    a.surface(1484888617,'corridor','Paso inferior','N1',width=4.2)
    a.surface(1484888616,'corridor','Vestíbulo de entrada',width=4.5)
    a.surface(1484888619,'corridor','Paso hacia los andenes',width=3.2)
    a.replace('lift')
    a.p.feature('lift','Ascensor',-56.4,-69.4,3,3,'N1',to='P0')
    a.p.feature('lift','Ascensor',-72.2,-69.6,3,3,'N1',to='P0')
    a.p.feature('lift','Ascensor',-15.2,-50.3,3,3,'N1',to='P0')
    a.p.hall('Acceso desde el vestíbulo',-16.7,-57,8.7,13,4,'N1')

def vigo(a):
    a.cite(1091229714,'Vialia Vigo · galerías de la estación',
        'Eje principal de la segunda planta comercial, ramales transversales y locales públicos con referencia de directorio.')
    a.cite(1091113796,'Vialia Vigo · primera planta',
        'Pasillo longitudinal sobre el patio de vías, aseos y conexiones entre plantas.')
    a.cite(1092478357,'Vialia Vigo · áreas de estancia',
        'Contornos cartografiados de la sala de descanso y el espacio de trabajo de Vialia.')
    a.s['notes']=('Dos galerías de Vialia sobre el vestíbulo y la terminal subterránea. '
        'Se conserva el trazado de locales y áreas de descanso de la segunda planta. '
        'Andenes reconstruidos entre ejes rectificados, cubiertas y perímetros simplificados. '
        'Alturas, comunicaciones verticales, locales comerciales y mobiliario son aproximaciones.')
    p=a.p
    p.level('P2','Galería superior de Vialia',13)
    for h in a.s['halls']:
        if h['level']=='P1':
            h.update(x=-18.7,z=205.3,w=108.1,d=429.4,h=6.5)
    p.hall('Vialia · locales y restauración',-18.7,205.3,108.1,429.4,6.6,'P2','modern')
    a.surface(1091113796,'corridor','Galería principal','P1',width=8)
    a.surface(1091229714,'corridor','Galería superior','P2',width=7)
    a.surface(1091229705,'corridor','Paso lateral','P2',width=6)
    a.surface(1091229713,'corridor','Pasillo transversal','P2',width=7)
    for i in range(1092478344,1092478384):
        if i not in a.ways:continue
        tag,points=a.ways[i]
        number=tag.get('name','')
        if not number.isdigit() or tag.get('indoor')!='room' or tag.get('level')!='2':continue
        a.surface(i,'retail','Local '+number,'P2')
    a.rooms('P2',(
      (1092478357,'lounge','Zona de descanso',True),
      (1092478358,'lounge','Espacio de trabajo',True),
    ))
    for f in a.s['features']:
        if f['kind']=='cafe':f['level']='P2'
    p.feature('wc','Aseos de Vialia',-60.5,124.6,6.2,7,'P1')
    p.feature('cafe','Restauración',17.8,198.1,8,10,'P2')
    p.feature('cafe','Restauración',-37.3,287.9,11,7,'P2')
    p.feature('escalator','Planta superior de Vialia',-4.8,31.4,4,13,'P1',to='P2')
    p.feature('escalator','Planta superior de Vialia',-29.9,171.5,4,24,'P1',to='P2',angle=90)
    p.feature('escalator','Planta superior de Vialia',-13.6,270,4,14,'P1',to='P2',angle=14)

PUBLIC.update({'05451':concordia,'13200':abando,'11208':vitoria,'02003':santa_ana,'08223':vigo})
