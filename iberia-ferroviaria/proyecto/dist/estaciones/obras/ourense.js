import {via,anden,sala,techo,cosa,pieza,quitar} from '../obras.js';
export default {
  estacion:'22100',titulo:'Estación intermodal de Ourense y cubrimiento de vías',promotor:'Admin Alta Velocidad',coste:'134,9 millones de euros en la licitación',
  resumen:'El proyecto del estudio Foster con G.O.C. y Cabanelas cubre las vías con una plaza, levanta un edificio nuevo y cose los barrios de A Ponte y O Vinteún.',
  datos:[['Servicio durante la obra','Al menos 3 vías ibéricas y 2 internacionales'],['Corte total','Un mes desde septiembre de 2028'],['Salida hacia Madrid','Tres meses cerrada']],
  hitos:[['2021-12-21','Llega la alta velocidad a Ourense'],['2028-09-01','Cierre de la estación durante un mes',1],['2030-05-31','Termina la obra',1]],
  fases:{
    antes:{texto:'El edificio de los años cincuenta y su marquesina siguen en pie. Dos vías internacionales mueren junto al andén principal y tres ibéricas cruzan la ciudad.',esquema:'Dos vías internacionales y tres ibéricas.'},
    durante:{desde:'2027-06-01',previsto:true,texto:'La losa avanza sobre las vías por tramos mientras siguen pasando trenes. Las grúas trabajan sobre todo de noche, entre las once y media y las cuatro y media.',esquema:'Cinco vías en servicio con cortes nocturnos.',
      piezas:[pieza('losaPlaza',12,98,44,62,{h:7.6,acabada:false,pilares:[-9.8,6.5,21.3,33]}),pieza('estructura',12,154,42,40,{h:7.6,hecho:.35}),pieza('grua',38.5,64,6,6,{h:42,largo:50,pluma:2.9,gancho:22}),pieza('grua',-22,140,6,6,{h:36,largo:42,pluma:.2,gancho:20}),pieza('valla',-26,110,20,120),pieza('casetas',-27,70,13,3,{giro:90}),pieza('acopio',-26,120,10,12),pieza('cuadrilla',-26,98,10,16,{n:6}),pieza('andamio',-17.5,42.5,17,3,{h:12}),pieza('rotulo',-30,-52,9,1,{giro:-90,texto:'Ourense, nueva estación intermodal',pie:'Trenes en servicio'})]},
    despues:{desde:'2030-05-31',previsto:true,texto:'Los trenes pasan bajo una plaza ajardinada. Encima, un vestíbulo bajo y acristalado reparte a los viajeros entre andenes, autobuses y barrios.',esquema:'Dos vías internacionales y tres ibéricas bajo la plaza.',
      plano(p){p.features.push(cosa('bus','Autobuses',-34,90,8,4))},
      piezas:[pieza('losaPlaza',10,128,52,140,{h:7.8,pilares:[-9.8,6.5,21.3,33]}),pieza('edificio',-30,118,24,76,{h:12.5,nombre:'Estación de Ourense'}),pieza('edificio',8,84,40,30,{alto:7.8,h:7}),pieza('pavimento',-34,10,14,110)]}
  },
  fuentes:['Moncloa.com, calendario de obras de diciembre de 2026','OpenStreetMap, vías y andenes']
};
