"""Madrid, Castile and the central Iberian railway corridors."""
from railplan import Plan,side,island
from geometry import Scene
from references import wiki

PLANS={
    '10000':Plan(
        321.8,{2:-19.5,3:-9.2,4:-5.3,6:2.5,7:6.7,1:21.7},
        [island(2,3,33,347),island(4,6,32,275),island(7,1,31,242)],
        (13,-22,95,96,12),kind='hybrid',style='classic',service='cer',mapped_numbers=True,
        services={3:'md',4:'md',6:'md',7:'md'},
        spans={1:(-65,265,True),2:(-65,370,True),3:(38,361,False),4:(38,291,False),6:(38,290,False),7:(37,211,False)},
        arrangement='above',public_entry=(-34,-16,90),
        roofs=((-14.4,110,7,150,6,'N1','canopy'),(-1.4,110,4.4,150,6,'N1','canopy'),(13.8,107,9,142,6,'N1','canopy')),
        features=(('metro','Metro L6, L10 y Ramal',-5,-37,11,5),('retail','Centro comercial',38,-31,22,47),
                  ('gate','Cercanías',-4,9,22,3),('ticket','Billetes',-14,-13,9,4),('bus','Intercambiador',51,13,12,4)),
        notes='Se muestran las vías de viajeros con parada cartografiada, incluidas las toperas intermedias. Se omite la red de Metro.'),
    '18101':Plan(
        16.3,{1:-20.8,2:-16.6},[side(1,14,220,-5.7),side(2,14,222,5.7)],
        (-18,29,39,44,5.3),arrangement='above',service='cer',mapped_numbers=True,level_gap=9,
        public_entry=(1,14,-90),
        extras=(('Acceso de la Puerta del Sol',4.3,-4,20.6,13,4,'P0','modern'),),
        features=(('metro','Metro L1, L2 y L3',-21,10,9,4),('gate','Acceso a Cercanías',-16,23,12,2)),
        notes='Apeadero soterrado de la Puerta del Sol. Se han agrupado los distribuidores entre la entrada y el nivel ferroviario.'),
    '18002':Plan(
        9.5,{3:-36.4,1:-31.9,2:-12.4,4:-7.9,6:31.9,8:40.1},
        [side(3,-235,-37,-5.4),island(1,2,-237,-39),side(4,-239,-41,5.4),
         side(6,-245,-46,-5.4),side(8,-248,-49,5.4)],
        (-1,-34,108,58,6),arrangement='above',service='cer',mapped_numbers=True,
        extras=(('Acceso de Castellana',-13.9,-.7,68.5,14.4,4,'P0','modern'),),
        features=(('metro','Metro L6, L8 y L10',26,-12,12,4),('ticket','Billetes',-17,-19,10,4),
                  ('gate','Cercanías',-22,-30,20,3),('gate','Cercanías',35,-32,12,3)),
        notes='Los andenes de los dos túneles se representan en una cota común. Se ha simplificado la conexión con Metro.'),
    '18001':Plan(
        19.3,{1:26.2,2:30.6},[side(1,-231,-27,-7.4),side(2,-231,-27,7.4)],
        (28,-42,33,25,4.5),arrangement='above',service='cer',mapped_numbers=True,
        features=(('gate','Cercanías',28,-46,10,3),),
        notes='Plano de las dos vías del túnel de Recoletos. El distribuidor se esquematiza en la cabecera sur.'),
    '98305':Plan(
        179.8,{1:-27.2,2:-8.1},[island(1,2,-100,134)],(-17.5,0,50,54,5.5),
        kind='terminus',arrangement='above',service='cer',inferred=True,
        features=(('metro','Metro L8',-31,13,11,4),('gate','Acceso a Cercanías',-14,-17,13,3),
                  ('ticket','Billetes',-4,20,7,4)),
        notes='Se representa la estación ferroviaria bajo la terminal T4. Se omiten el edificio aeroportuario y las vías del Metro.'),
    '35609':Plan(
        88.1,{1:63.5,2:66.9},[side(1,-133,48,-4.3),side(2,-131,47,4.1)],
        (65,20,26,38,5),arrangement='above',service='cer',level_gap=8,
        features=(('metro','Metro L3',65,35,8,3),('gate','Acceso a Cercanías',64,7,11,2)),
        notes='Se ha simplificado la galería entre la glorieta y la estación de Cercanías.'),
    '97201':Plan(
        110.6,{2:10.5,1:14.1},[side(2,-129,110,-4.8),side(1,-50,180,4.8)],
        (4,24,44,31,6),arrangement='above',service='cer',mapped_numbers=True,
        roofs=((5.8,28,4.5,99,5,'N1','canopy'),(18.9,42,4.4,115,5,'N1','canopy')),
        notes='El edificio se reduce al paso de viajeros sobre las vías.'),
    '60100':Plan(
        179.7,{1:-14.3,2:-10.6,3:-2.5,4:1.5,5:9.7,6:14.8},
        [side(1,-90,70,-5.4),island(2,3,-94,70),island(4,5,-94,52)],
        (-13.2,22.4,43.3,52.7,6),arrangement='above',service='cer',
        roofs=((-19,0,5,85,5,'N1','canopy'),(-6.5,0,4.5,85,5,'N1','canopy'),(5.5,0,4.5,85,5,'N1','canopy')),
        features=(('gate','Cercanías',-8,34,11,3),)),
    '37001':Plan(
        94.3,{3:-48.5,1:-36.6,2:-32.2,4:-20.8,6:-15.5},
        [island(3,1,-42,199),island(2,4,-41,199),side(6,-41,205,7.3)],
        (-1.2,47.9,15.1,59.4,6),service='cer',passage=28,mapped_numbers=True,
        features=(('metro','Metro L3',-1,65,8,3),)),
    '70002':Plan(
        144, {1:-16.1,2:-10.1},[side(1,-95,112,-5),side(2,-95,112,5)],
        (-8.8,22.2,39.8,57.9,7),arrangement='above',service='cer',inferred=True,
        roofs=((-20.2,5,4.8,81,5,'N1','canopy'),(-6,5,4.8,81,5,'N1','canopy')),
        features=(('gate','Cercanías',-12,44,10,3),)),
}
