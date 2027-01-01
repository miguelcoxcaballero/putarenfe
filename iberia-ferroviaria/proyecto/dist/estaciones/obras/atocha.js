import {via,anden,sala,techo,cosa,pieza,quitar} from '../obras.js';
export default {
  estacion:'60000',titulo:'Atocha pasante bajo Méndez Álvaro',promotor:'Admin Alta Velocidad',coste:'451,6 millones de euros',avance:.2,
  resumen:'Los trenes que cruzan Madrid de norte a sur dejan de dar la vuelta. Una estación nueva a gran profundidad, bajo la calle Méndez Álvaro, recoge los dos sentidos sin tocar la nave histórica.',
  datos:[['Estación subterránea','4 vías y 2 andenes'],['Plazo','Unos 7 años'],['Empresas','Dragados, Tecsa, San José y Puentes'],['Vestíbulo','3 rampas, 1 escalera y 4 ascensores con luz natural']],
  hitos:[['1892-12-08','Se inaugura la nave de Alberto de Palacio'],['1992-04-20','Llega la alta velocidad'],['2024-01-31','Se adjudica la estación pasante'],['2031-06-30','Apertura de la estación subterránea',1]],
  fases:{
    durante:{desde:'2024-01-31',texto:'La calle Méndez Álvaro está partida por los muros de la futura estación. Dentro todo sigue igual: los trenes salen de las quince vías de siempre.',esquema:'Quince vías internacionales en servicio y cuatro en obra bajo la calle.',
      piezas:[pieza('pantallas',-104,40,30,230,{hecho:.35}),pieza('valla',-104,40,42,280),pieza('grua',-126,-20,6,6,{h:40,largo:48,pluma:0,gancho:16}),pieza('grua',-126,120,6,6,{h:34,largo:40,pluma:.5}),pieza('tierra',-104,120,28,90),pieza('excavadora',-108,110,6,6,{giro:30}),pieza('excavadora',-98,140,6,6,{giro:190,torre:1.2}),pieza('camion',-104,92,3,9),pieza('camion',-100,166,3,9,{giro:10,cuba:true}),pieza('monton',-106,172,16,12),pieza('acopio',-106,70,12,10),pieza('casetas',-120,70,19,3,{giro:90}),pieza('cuadrilla',-104,84,16,14,{n:8}),pieza('rotulo',-82,-84,9,1,{giro:-90,texto:'Nueva estación de Atocha',pie:'Méndez Álvaro'})]},
    despues:{desde:'2031-06-30',previsto:true,texto:'Cuatro vías pasantes a más de veinte metros bajo la calle. Un pabellón de vidrio trae luz natural hasta el vestíbulo y conecta con Puerta de Atocha.',esquema:'Quince vías en la terminal y cuatro pasantes bajo Méndez Álvaro.',
      plano(p){
        p.levels.unshift({id:'N3',name:'Estación pasante',y:-22},{id:'N2',name:'Vestíbulo Méndez Álvaro',y:-11});const t={through:true};
        p.tracks.push(via(21,-117.5,-170,250,'N3','av',1435,t),via(22,-105.6,-170,250,'N3','av',1435,t),via(23,-101.4,-170,250,'N3','av',1435,t),via(24,-89.5,-170,250,'N3','av',1435,t));
        p.platforms.push(anden([21,22],-111.55,40,8.5,400,'N3'),anden([23,24],-95.45,40,8.5,400,'N3'));
        p.halls.push(sala('Vestíbulo Méndez Álvaro',-103.5,40,34,76,6.5,'modern','N2'));
        p.roofs.push(techo(-103.5,40,38,420,9.6,'slab','N3'));
        for(const [n,x] of [['21 y 22',-111.55],['23 y 24',-95.45]])p.features.push(cosa('escalator','Andén de las vías '+n,x,58,3,22,'N3',{to:'N2'}),cosa('lift','Ascensor de las vías '+n,x,22,2.6,2.6,'N3',{to:'N2'}));
        p.features.push(cosa('escalator','Salida a Méndez Álvaro',-103.5,40,3,22,'N2',{to:'P0'}),cosa('lift','Ascensor a la calle',-97.5,32,2.6,2.6,'N2',{to:'P0'}),cosa('check','Embarque',-103.5,62,12,6,'N2'),cosa('entry','Méndez Álvaro',-112.5,40,8,2,'P0',{angle:-90}));
      },
      piezas:[pieza('edificio',-103.5,40,18,34,{h:8,nombre:'Méndez Álvaro'}),pieza('pavimento',-104,40,40,90),pieza('jardin',-104,130,26,70,{cada:120}),pieza('jardin',-104,-50,26,70,{cada:120})]}
  },
  fuentes:['La Moncloa, adjudicación de enero de 2024','OpenStreetMap, vías y andenes']
};
