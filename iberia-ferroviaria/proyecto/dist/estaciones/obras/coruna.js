import {via,anden,sala,techo,cosa,pieza,quitar} from '../obras.js';
export default {
  estacion:'31412',titulo:'Estación intermodal de A Coruña',promotor:'Admin Alta Velocidad',avance:.95,
  resumen:'La estación de San Cristovo, de 1935, conserva su nave de piedra y se une a una terminal de autobuses. Durante la obra los trenes paran 350 metros antes, en una estación provisional.',
  datos:[['Estación provisional','4,5 millones de euros y tres andenes'],['Aparcamiento','610 plazas'],['Reparación de la bóveda','1,73 millones y 16 meses']],
  hitos:[['2024-12-14','Los trenes pasan a la terminal provisional'],['2026-11-03','Abre la estación de autobuses'],['2026-12-31','Terminan los trabajos ferroviarios'],['2027-06-30','Vuelven los trenes a San Cristovo, pendiente de autorización',1]],
  fases:{
    antes:{texto:'La gran nave de San Cristovo con los trenes hasta la cabecera y las oficinas a los lados. Los autobuses estaban al otro lado de la ciudad.',esquema:'Seis vías de ancho ibérico en fondo de saco.',
      plano(p){quitar(p,{salas:[/auxiliar/]});p.features=p.features.filter(f=>f.z<60)},piezas:[pieza('jardin',40,-160,14,70),pieza('pavimento',-2,-226,70,16)]},
    durante:{desde:'2022-06-01',aprox:true,texto:'La nave histórica está cerrada para la obra. Los viajeros usan la terminal provisional de la avenida del Ferrocarril, con tres andenes cortos.',esquema:'Vías recortadas hasta la terminal provisional.',
      plano(p){
        for(const t of p.tracks)t.z0=41.5;p.aceras=[{x:-3.2,z:37.4,w:52,d:6,level:'P0'}];for(const a of p.platforms){const f=a.z+a.d/2;a.z=(40+f)/2;a.d=f-40}
        p.features=p.features.filter(f=>f.z>60);p.halls.find(h=>/auxiliar/.test(h.name)).name='Estación provisional';p.roofs=[techo(5.75,120,8,90,4.8),techo(-9.5,120,5,90,4.8),techo(-24,120,7,90,4.8)];p.features.push(cosa('ticket','Billetes',34,140,6,3));
      },
      piezas:[pieza('valla',-6,-40,58,130),pieza('grua',30,-70,6,6,{h:38,largo:46,pluma:2.7,gancho:20}),pieza('andamio',-2,-190,59,3,{h:15}),pieza('tierra',-8,-40,40,110),pieza('pantallas',-8,-60,34,60,{hecho:.8}),pieza('excavadora',-14,0,6,6,{giro:60}),pieza('camion',4,-8,3,9,{giro:14}),pieza('acopio',-12,12,14,9),pieza('casetas',-46,-20,19,3,{giro:90}),pieza('cuadrilla',-6,-20,22,20,{n:7}),pieza('monton',12,8,10,9),pieza('rotulo',34,40,8,1,{giro:90,texto:'Intermodal de A Coruña',pie:'Estación provisional abierta'})]},
    despues:{desde:'2027-06-30',previsto:true,texto:'Los trenes vuelven bajo la bóveda y los autobuses tienen su terminal al lado. Una plaza enlaza las dos estaciones con el barrio de Os Mallos.',esquema:'Seis vías de ancho ibérico preparadas para el cambio.',
      plano(p){quitar(p,{salas:[/auxiliar/]});p.features=p.features.filter(f=>f.z<60);p.features.push(cosa('bus','Autobuses',40,-96,8,4))},
      piezas:[pieza('edificio',52,-60,26,92,{h:8,nombre:'Estación de autobuses'}),pieza('pavimento',36,-150,14,84),pieza('jardin',52,-150,16,60),pieza('pavimento',-2,-226,70,16)]}
  },
  fuentes:['Quincemil, El Español, diciembre de 2026','OpenStreetMap, vías y andenes']
};
