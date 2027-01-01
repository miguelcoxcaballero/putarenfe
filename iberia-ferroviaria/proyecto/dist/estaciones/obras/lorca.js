import {via,anden,sala,techo,cosa,pieza,quitar} from '../obras.js';
const X={1:-25.6,2:-21.8,3:-12.9,4:-9.1};
export default {
  estacion:'06006',titulo:'Soterramiento de Lorca Sutullena',promotor:'Admin Alta Velocidad',coste:'Unos 400 millones de euros',
  resumen:'La línea de Murcia a Almería cruza Lorca bajo tierra. La estación de Sutullena pasa a un nivel inferior y desaparecen seis pasos a nivel.',
  datos:[['Túnel','Unos 2,9 km'],['Andenes','Dos laterales de alta velocidad y uno central de Cercanías'],['Pasos a nivel suprimidos','6'],['Murcia a Almería','60 % ejecutado']],
  hitos:[['2024-06-30','Se adjudica la obra'],['2028-12-31','Vuelve el tren a Lorca',1]],
  fases:{
    antes:{texto:'Una estación sencilla con dos vías de ancho ibérico en medio de la ciudad. Los coches esperaban en los pasos a nivel a cada lado.',esquema:'Dos vías de ancho ibérico en superficie.',playa:'06006-antes',plano(p){p.playaObra={nuevas:'fuera'}}},
    durante:{desde:'2024-09-01',aprox:true,texto:'No circulan trenes. Las pantalladoras abren los muros del túnel junto al edificio antiguo y el autobús cubre el trayecto hasta Murcia.',esquema:'Sin servicio. Cuatro vías nuevas previstas bajo tierra.',playa:null,
      plano(p){p.projected=true;for(const t of p.tracks){t.projected=true}p.features=p.features.filter(f=>f.kind!=='entry')},
      piezas:[pieza('pantallas',-17,-30,34,190,{hecho:.4}),pieza('valla',-17,0,44,250),pieza('grua',-44,-30,6,6,{h:34,largo:42,pluma:0,gancho:14}),pieza('tierra',-17,90,32,60),pieza('excavadora',-22,80,6,6,{giro:20}),pieza('excavadora',-10,102,6,6,{giro:150,torre:-.8}),pieza('camion',-16,64,3,9,{giro:6}),pieza('monton',-20,112,16,10),pieza('acopio',-48,20,12,10),pieza('casetas',-48,50,19,3,{giro:90}),pieza('andamio',7.4,27,11,3,{h:10}),pieza('cuadrilla',-16,46,16,14,{n:7}),pieza('rotulo',20,34,8,1,{giro:90,texto:'Soterramiento de Lorca',pie:'Autobús a Murcia'})]},
    despues:{desde:'2028-12-31',previsto:true,texto:'Cuatro vías bajo un paseo arbolado. El edificio histórico se restaura y un pabellón de vidrio baja a los andenes.',esquema:'Dos vías internacionales y dos mixtas bajo tierra.',playa:null,
      plano(p){
        p.levels.unshift({id:'N1',name:'Andenes',y:-8.2});
        p.tracks=[via(1,X[1],-215,215,'N1','av',1435,{through:true}),via(3,X[2],-215,215,'N1','cer',1668,{gauges:[1435,1668],through:true}),via(4,X[3],-215,215,'N1','cer',1668,{gauges:[1435,1668],through:true}),via(2,X[4],-215,215,'N1','av',1435,{through:true})];
        p.tracks.sort((a,b)=>a.n-b.n);p.platforms=[anden([1],-30.4,0,6,400,'N1'),anden([3,4],-17.35,0,5.4,200,'N1'),anden([2],-4.3,0,6,400,'N1')];
        p.roofs=[techo(-17.3,0,36,440,7.9,'slab','N1')];p.halls.push(sala('Vestíbulo de Sutullena',-17.3,4,36,34,7.5));
        p.features=[cosa('entry','Alameda de Cervantes',12.9,-4.5,7,2,'P0',{angle:90}),cosa('entry','Paseo de Sutullena',-17.3,21,8,2),cosa('ticket','Billetes',-28,14,6,3),cosa('info','Información',-22,17,3,2),cosa('wc','Aseos',-4,17,5,4)];
        for(const [n,x] of [['1',-30.4],['3 y 4',-17.35],['2',-4.3]])p.features.push(cosa('escalator','Andén de la vía '+n,x,2,2.6,17,'N1',{to:'P0'}),cosa('lift','Ascensor de la vía '+n,x,-14,2.4,2.4,'N1',{to:'P0'}));
      },
      piezas:[pieza('jardin',-17,92,34,130,{palmeras:true,cada:130}),pieza('jardin',-17,-90,34,130,{palmeras:true,cada:130}),pieza('pavimento',20,0,14,70)]}
  },
  fuentes:['Corresponsables, adjudicación del soterramiento','OpenStreetMap, vías en construcción']
};
