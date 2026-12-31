export const SCENARIOS=[
  {id:'today',date:'2026-03-16',minute:483,name:'Al frente de la red',place:'Madrid',route:'Madrid · Chamartín',image:'anden',focus:'mad',goal:'Abre tres líneas, mejora una estación, empieza una obra y encadena tres meses en beneficios.',blurb:'Ocho servicios ya están en marcha. Elige la siguiente conexión, fija los horarios y sigue a los trenes en el mapa.',funds:2750,fleet:1,lines:8},
  {id:'history',date:'2022-01-03',minute:472,name:'Cambio de ancho',place:'Valladolid',route:'Valladolid · Campo Grande',image:'sierra',focus:'vll',goal:'Lleva la alta velocidad a Burgos y prepara la llegada a Asturias.',blurb:'En 2022 la variante de Pajares sigue en obras. La red convencional y los trenes de ancho variable sostienen el norte.',funds:2160,fleet:1,lines:6},
  {id:'pajares',date:'2023-11-28',minute:928,name:'La última rampa',place:'León',route:'León · Oviedo',image:'sierra',focus:'leo',goal:'Aprovecha la variante para mejorar el viaje de León a Oviedo.',blurb:'Falta un día para abrir Pajares. Compara los tiempos, reajusta la frecuencia y enlaza Asturias con Madrid.',funds:1260,fleet:1,lines:6},
  {id:'brand',date:'2026-12-31',minute:1422,name:'Año nuevo, tren nuevo',place:'Barcelona',route:'Barcelona · Sants',image:'anden',focus:'bcn',goal:'Asiste al cambio de imagen y estrena una línea con material renovado.',blurb:'Quedan 18 minutos para las uvas. La edición de Año Nuevo de EL RAÍL anuncia la nueva imagen de ten fe.',funds:2950,fleet:1,lines:8},
  {id:'basque',date:'2030-11-30',minute:915,name:'Tres capitales',place:'Vitoria-Gasteiz',route:'Vitoria · Bilbao · Donostia',image:'sierra',focus:'vit',goal:'Une las tres capitales cuando se abra la Y vasca.',blurb:'La Y vasca encara las últimas pruebas de la simulación. Planifica los enlaces y coloca material en las cabeceras.',funds:3300,fleet:1,lines:8,forecast:true},
  {id:'empty',date:'2026-05-04',minute:480,name:'Tu propia compañía',place:'España',route:'Red abierta',image:'sierra',focus:null,goal:'Crea una red desde cero y transporta a un millón de personas.',blurb:'Las vías ya existen. Tú decides qué ciudades unir, dónde comprar trenes y qué horarios ofrecer desde el primer día.',funds:3200,fleet:.3,lines:0},
  {id:'free',date:'2027-01-01',minute:556,name:'Construcción libre',place:'España',route:'Todo el territorio',image:'sierra',focus:null,goal:'Experimenta con los trazados, el material y las estaciones.',blurb:'Fondos ilimitados y posibilidad de terminar tus obras al instante. Elige la época y conserva las reglas físicas del ferrocarril.',funds:6000,fleet:1.55,lines:0,unlimited:true}
];
export const scenario=id=>SCENARIOS.find(c=>c.id===id)||SCENARIOS[0];
export const SPEEDS=[
  {n:0,label:'Pausa',description:'Detener la simulación'},
  {n:1,label:'1×',description:'Un minuto por segundo'},
  {n:6,label:'6×',description:'Seis minutos por segundo'},
  {n:30,label:'30×',description:'Media hora por segundo'},
  {n:240,label:'4 h',description:'Cuatro horas por segundo'},
  {n:1440,label:'1 día',description:'Un día por segundo'},
  {n:10080,label:'7 días',description:'Una semana por segundo'}
];
export const campaignTitle=c=>c?.name||'Al frente de la red';
