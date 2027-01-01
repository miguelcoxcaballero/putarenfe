import {via,anden,sala,techo,cosa,pieza,quitar} from '../obras.js';
const mixtas=p=>{for(const t of p.tracks)if(['1','2'].includes(t.n)){t.gauges=[1435,1668];t.type='cer'}};
const pilares=[3.8,-8.95,-20.65,-30.5],plaza=m=>pieza('losaPlaza',-12,-108,46,124,{h:7.4,pilares,...m});
export default {
  estacion:'11511',titulo:'Nueva estación de Donostia para la Y vasca',promotor:'Euskal Trenbide Sarea, por encargo de Admin',avance:.95,
  resumen:'La estación del Norte se rehace sin dejar de dar servicio. Gana tres andenes de alta velocidad, un vestíbulo excavado bajo las vías y una plaza elevada que une Egia con Tabakalera.',
  datos:[['Vías y andenes','6 vías y 5 andenes'],['Andenes de alta velocidad','3, de hasta 410 m'],['Vestíbulo subterráneo','Más de 7.000 m²'],['Plaza sobre las vías','5.723 m²'],['Paso de Egia','De 7 a 30 m de ancho']],
  hitos:[['2025-11-30','Entran en servicio las dos vías generales de ancho mixto'],['2025-12-31','Termina la obra civil ferroviaria'],['2026-01-31','Abre el paso de Egia en todo su ancho'],['2027-12-31','Primeros trenes de alta velocidad en la Y vasca',1]],
  fases:{
    antes:{texto:'La estación de 1864 bajo su marquesina de hierro. Cuatro vías de ancho ibérico, dos andenes útiles y un pasadizo de siete metros para cruzar entre barrios.',esquema:'Trazado orientativo de la estación antigua.',playa:'11511-antes',
      plano(p){
        p.playaObra={nuevas:'fuera'};quitar(p,{vias:[5,6],salas:[/nueva estación/],techos:r=>r.x>2||r.x<-15});
        for(const t of p.tracks){t.gauge=1668;t.type=t.n==='3'?'ld':t.type}
        for(const a of p.platforms){if(a.x===3.8){a.d=300;a.z=20}if(a.x===-20.65){a.d=300;a.z=20}}
        p.features=p.features.filter(f=>!(f.kind==='check'||f.kind==='wc'&&f.z<0||f.x===-8.95||f.kind==='bus'));p.features.push(cosa('wc','Aseos',27,100,4,3));
      },piezas:[pieza('pavimento',40,67,12,90),pieza('arbol',43,40,4,4,{h:7}),pieza('arbol',43,95,4,4,{h:7}),pieza('jardin',-42,40,12,200)]},
    durante:{desde:'2019-01-01',aprox:true,texto:'Las vías generales ya llevan tres carriles. Los andenes centrales esperan a la alta velocidad mientras se remata la plaza y se equipa el vestíbulo subterráneo.',esquema:'Dos vías mixtas en servicio. Las cuatro centrales, montadas y a la espera.',playa:'11511',
      plano(p){mixtas(p);for(const t of p.tracks)if(!['1','2'].includes(t.n))t.projected=true},
      piezas:[plaza({acabada:false}),pieza('grua',-38,-40,6,6,{h:34,largo:40,pluma:-.7,gancho:15}),pieza('valla',-44,-95,16,150,{abierto:[1]}),pieza('casetas',-45,-50,13,3,{giro:90}),pieza('andamio',24.8,-31.5,16,3,{h:9,giro:180}),pieza('acopio',-44,-130,10,12),pieza('camion',-44,-88,3,9),pieza('cuadrilla',-44,-112,8,14,{n:5}),pieza('rotulo',38,20,8,1,{giro:90,texto:'Donostia, nueva estación',pie:'Y vasca'})]},
    despues:{desde:'2027-12-31',previsto:true,texto:'Trenes de alta velocidad y Cercanías comparten la estación. La plaza de Tabakalera pasa por encima y el vestíbulo bajo las vías enlaza con los autobuses.',esquema:'Cuatro vías internacionales entre dos generales de ancho mixto.',playa:'11511-despues',
      plano(p){p.playaObra={nuevas:'servicio'};mixtas(p);for(const t of p.tracks)if(!['1','2'].includes(t.n)){t.gauge=1435;t.type='av'}},
      piezas:[plaza(),pieza('pavimento',-44,-90,18,170),pieza('arbol',-46,-40,4,4,{h:7}),pieza('arbol',-46,-70,4,4,{h:6}),pieza('arbol',-46,-120,4,4,{h:7}),pieza('pavimento',40,67,12,90)]}
  },
  fuentes:['Gobierno Vasco, visita a las obras de enero de 2026','OpenStreetMap, vías y andenes']
};
