import {sala,techo,cosa,pieza,quitar} from '../obras.js';
export default {
  estacion:'11208',titulo:'Vitoria-Gasteiz para la alta velocidad',promotor:'Admin, Gobierno Vasco, Diputación y Ayuntamiento',coste:'300 millones de euros',avance:0,
  resumen:'La alta velocidad llegará a la estación de la calle Dato por la superficie. Bajo las vías se abre un vestíbulo que une el centro con el campus. El soterramiento queda para más adelante y no tiene fecha.',
  datos:[['Vestíbulo bajo las vías','6.000 m²'],['Aparcamiento','Dos plantas, unas 200 plazas'],['Viajeros previstos','4,7 millones al año'],['Andenes','Marquesinas nuevas de madera'],['Edificio de 1934','Se conserva y se amplía']],
  hitos:[['2025-08-27','Se presenta el proyecto de la estación'],['2026-10-15','Acuerdo: primero en superficie'],['2028-06-30','Salen a concurso las obras',1],['2031-06-30','Llega la alta velocidad',1]],
  fases:{
    antes:{texto:'La estación neovasca al final de la calle Dato, con tres vías en superficie y un paso estrecho entre andenes. Al otro lado queda el campus.',esquema:'Tres vías de ancho ibérico.'},
    durante:{desde:'2028-06-30',previsto:true,aprox:true,texto:'Se excava el vestíbulo por mitades, con las vías sobre puentes provisionales, y se monta la ampliación de madera junto al edificio histórico. Los trenes siguen pasando.',esquema:'Las tres vías siguen en servicio.',
      piezas:[pieza('pantallas',-38,-26,16,70,{hecho:.5}),pieza('tierra',-38,18,22,40),pieza('valla',-38,-10,30,130),pieza('grua',-46,-8,6,6,{h:36,largo:44,pluma:2.2,gancho:15}),pieza('estructura',12.7,32,14,28,{h:7.6,hecho:.5}),pieza('valla',20,32,24,40),pieza('excavadora',-36,16,6,6,{giro:30}),pieza('excavadora',-42,30,6,6,{giro:190}),pieza('camion',-44,44,3,9,{giro:10}),pieza('monton',-34,40,12,10),pieza('acopio',-46,-52,10,12),pieza('casetas',-50,-76,16,3),pieza('cuadrilla',-38,0,14,20,{n:7}),pieza('cuadrilla',14,46,12,8,{n:4}),pieza('rotulo',30,24,9,1,{giro:90,texto:'Vitoria-Gasteiz, alta velocidad',pie:'La estación sigue abierta'})]},
    despues:{desde:'2031-06-30',previsto:true,aprox:true,texto:'Un vestíbulo amplio bajo las vías, abierto a los dos lados, y andenes cubiertos con madera. El edificio histórico gana un cuerpo nuevo. El reparto de vías por ancho no está publicado: aquí la vía 1 sigue siendo ibérica y las otras dos son de ancho mixto.',esquema:'Una vía ibérica y dos de ancho mixto.',
      plano(p){
        for(const t of p.tracks)if(t.n!=='1'){t.gauges=[1435,1668];t.gauge=1435;t.type='av'}
        const n=p.levels.find(l=>l.id==='N1');n.y=-6;n.name='Vestíbulo bajo las vías';
        quitar(p,{salas:[/Paso entre/],techos:()=>false,cosas:[/^Escaleras$/,/^Ascensor$/]});
        p.roofs=[techo(-.91,-20,10.4,230,5.2,'madera'),techo(-17.09,-20,6,230,5.2,'madera')];
        p.halls.push(sala('Vestíbulo de alta velocidad',-18,-26,76,79,5,'modern','N1'),sala('Ampliación de madera',12.7,31,14.4,30,8.4),sala('Acceso del Campus',-48,-26,12,22,5.4));
        p.features.push(cosa('entry','Calle Dato',20.4,31,6,1.8,'P0',{angle:-90}),cosa('entry','Campus',-54.4,-26,6,1.8,'P0',{angle:90}),
          cosa('escalator','Vestíbulo',10.6,32,2.6,13,'N1',{to:'P0',angle:0}),cosa('stairs','Vestíbulo',-48,-26,3.2,11.5,'N1',{to:'P0'}),cosa('lift','Ascensor del Campus',-51,-34,2.6,2.6,'N1',{to:'P0'}),
          cosa('escalator','Andén de la vía 1',-.91,-36,2.4,13,'N1',{to:'P0'}),cosa('stairs','Andén de la vía 1',-.91,-8,3,11.5,'N1',{to:'P0',angle:180}),cosa('lift','Ascensor de la vía 1',-.91,-50,2.6,2.6,'N1',{to:'P0'}),
          cosa('escalator','Andén de las vías 2 y 3',-17.09,-36,2.2,13,'N1',{to:'P0'}),cosa('stairs','Andén de las vías 2 y 3',-17.09,-8,2.6,11.5,'N1',{to:'P0',angle:180}),cosa('lift','Ascensor de las vías 2 y 3',-17.09,-50,2.4,2.4,'N1',{to:'P0'}),
          cosa('ticket','Billetes',-34,-54,7,3,'N1'),cosa('cafe','Cafetería',8,-52,8,7,'N1'),cosa('info','Información',-32,-22,3,2,'N1'),cosa('wc','Aseos',-32,4,6,4,'N1'));
      },
      piezas:[pieza('pavimento',32,10,22,90),pieza('jardin',-66,-26,16,110,{cada:80}),pieza('pavimento',-57,-26,4,60)]}
  },
  fuentes:['Orain, acuerdo de octubre de 2026','Gasteiz Hoy, proyecto de la estación, agosto de 2025']
};
