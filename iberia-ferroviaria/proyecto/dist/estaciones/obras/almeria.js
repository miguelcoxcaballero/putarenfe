import {via,anden,sala,techo,cosa,pieza,quitar} from '../obras.js';
const X=[-23.7,-34.3,-38.1,-46.7,-50.6,-60.7];
export default {
  estacion:'56312',titulo:'Soterramiento y estación intermodal de Almería',promotor:'Admin, Junta de Andalucía y Ayuntamiento',coste:'235 millones de euros la segunda fase',avance:.7,
  resumen:'El tren entra en Almería por un túnel de 1,9 km. La estación baja de nivel, estrena edificio y comparte solar con una terminal de autobuses. Mientras dura la obra, los trenes salen de Huércal Viator.',
  datos:[['Vías','6, bajo la calle'],['Edificio ferroviario','2.775 m² en dos plantas'],['Terminal de autobuses','2.250 m² y 26 dársenas'],['Túnel','1,9 km con vía doble'],['Vía por montar','8,7 km']],
  hitos:[['2026-08-11','Más de 2 km de vía nueva ya montada en el acceso'],['2027-12-31','Vuelven los trenes a la ciudad',1]],
  fases:{
    antes:{texto:'Seis vías en superficie que terminaban junto a la estación de 1893, separada de los barrios por la playa de vías.',esquema:'Seis vías de ancho ibérico en superficie.',playa:'56312-antes',plano(p){p.playaObra={nuevas:'fuera'}}},
    durante:{desde:'2024-01-01',aprox:true,texto:'La estación está cerrada. Donde estaban los andenes se hacen los muros del túnel, la losa y los nuevos andenes. Los viajeros suben al tren en Huércal Viator.',esquema:'Sin servicio. Las seis vías nuevas están en montaje.',playa:null,
      plano(p){
        quitar(p,{vias:[1,2,3,4,5,6],techos:()=>false});p.projected=true;p.levels.unshift({id:'N1',name:'Andenes en obra',y:-7.6});
        p.tracks=X.map((x,i)=>via(i+1,x,-205,175,'N1',i<3?'av':'md',1435,{projected:true,...(i>2?{gauges:[1435,1668]}:{})}));
        p.platforms=[anden([1,2],-29,-10,7.2,380,'N1'),anden([3,4],-42.4,-10,5.2,380,'N1'),anden([5,6],-55.65,-10,6.7,380,'N1')];
        p.features=p.features.filter(f=>f.kind!=='entry'||f.z<-100);
      },
      piezas:[pieza('pantallas',-42,104,46,170,{hecho:.45}),pieza('grua',-10,20,6,6,{h:38,largo:44,pluma:2.6,gancho:13}),pieza('grua',-72,90,6,6,{h:32,largo:38,pluma:.5}),pieza('valla',-40,60,80,310),pieza('estructura',4,15,24,40,{h:5.2,hecho:.5}),pieza('tierra',-42,150,40,80),
        pieza('excavadora',-50,150,6,6,{giro:30}),pieza('excavadora',-35,166,6,6,{giro:200,torre:1.4}),pieza('camion',-42,128,3,9,{giro:8}),pieza('camion',-14,60,3,9,{giro:70,cuba:true}),pieza('monton',-30,186,16,12),pieza('acopio',-12,84,14,10),pieza('casetas',20,64,19,3,{giro:180}),pieza('cuadrilla',-44,92,16,16,{n:8}),pieza('rotulo',-6,-92,9,1,{giro:90,texto:'Almería, estación intermodal',pie:'Trenes en Huércal Viator'})]},
    despues:{desde:'2027-12-31',previsto:true,texto:'Andenes bajo la calle, un vestíbulo nuevo junto a la estación histórica y los autobuses a un paso. Sobre el túnel queda un parque.',esquema:'Seis vías bajo tierra: internacionales y de ancho mixto.',playa:null,
      plano(p){
        quitar(p,{vias:[1,2,3,4,5,6],techos:()=>false,salas:[/intermodal/],cosas:[/./]});p.levels.unshift({id:'N1',name:'Andenes',y:-7.6});
        p.tracks=X.map((x,i)=>via(i+1,x,-205,300,'N1',i<3?'av':'md',1435,i>2?{gauges:[1435,1668]}:{}));
        p.platforms=[anden([1,2],-29,-10,7.2,380,'N1'),anden([3,4],-42.4,-10,5.2,380,'N1'),anden([5,6],-55.65,-10,6.7,380,'N1')];
        p.roofs=[techo(-42,45,48,510,7.3,'slab','N1')];
        p.halls.push(sala('Vestíbulo intermodal',-40,-62,48,32,10));
        p.features=[cosa('entry','Plaza de la Estación',-16,-58,9,2,'P0',{angle:90}),cosa('entry','Edificio histórico',-10.7,-133,7,2,'P0',{angle:90}),cosa('ticket','Billetes',-56,-70,7,3),cosa('check','Embarque',-42,-68,12,6),cosa('cafe','Cafetería',-22,-72,7,5),cosa('info','Información',-26,-52,3,2),cosa('wc','Aseos',-58,-52,6,4),cosa('bus','Autobuses',24,-44,8,4)];
        for(const [n,x] of [['1 y 2',-29],['3 y 4',-42.4],['5 y 6',-55.65]])p.features.push(cosa('escalator','Andén de las vías '+n,x,-58,2.8,16,'N1',{to:'P0'}),cosa('lift','Ascensor de las vías '+n,x,-74,2.5,2.5,'N1',{to:'P0'}));
      },
      piezas:[pieza('edificio',18,-20,26,86,{h:6.5,nombre:'Estación de autobuses',giro:0}),pieza('jardin',-42,70,46,200,{palmeras:true,cada:190}),pieza('pavimento',-6,-90,16,120),pieza('palmera',-4,-150,6,6,{h:11}),pieza('palmera',-4,-132,6,6,{h:13}),pieza('palmera',-4,-114,6,6,{h:10})]}
  },
  fuentes:['La Moncloa, visita a las obras de agosto de 2026','EsRadio Almería, diciembre de 2026','OpenStreetMap, vías en construcción']
};
