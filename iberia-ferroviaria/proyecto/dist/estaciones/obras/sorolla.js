import {via,anden,sala,techo,cosa,pieza,quitar} from '../obras.js';
const nuevas=[68.8,73,86.5,90.7],cabecera=m=>nuevas.map(x=>pieza('via',x,-38,4,350,{nivel:'anden',...m}));
export default {
  estacion:'03216',titulo:'Canal de acceso y ampliación de València Joaquín Sorolla',promotor:'Admin Alta Velocidad, Generalitat y Ayuntamiento',coste:'665 millones de euros',avance:.55,
  resumen:'Todas las vías que llegan a la ciudad pasan bajo tierra. Joaquín Sorolla deja de ser provisional: gana vías, andenes de 400 metros y un vestíbulo elevado sobre ellos. En superficie queda el bulevar García Lorca.',
  datos:[['Vías','11, con andenes de hasta 400 m'],['Muros pantalla','Más del 80 %'],['Losas','Más del 50 %'],['Excavación','Más del 25 %'],['Financiación','50 % Estado, 25 % Generalitat y 25 % Ayuntamiento']],
  hitos:[['2010-12-18','Se inaugura Joaquín Sorolla'],['2023-05-31','Empieza el canal de acceso'],['2027-03-31','Vuelven a Sorolla los trenes de Barcelona',1],['2028-06-30','Termina el canal de acceso',1]],
  fases:{
    antes:{texto:'La estación de 2010, pensada como provisional: seis vías internacionales en fondo de saco y tres ibéricas en un lateral descubierto.',esquema:'Seis vías internacionales y tres ibéricas.'},
    durante:{desde:'2023-05-01',texto:'Los trenes entran por desvíos mientras se hacen los muros del canal. Al este ya se ven los andenes nuevos, con sus marquesinas a medio montar.',esquema:'Nueve vías en servicio y cuatro en montaje.',
      piezas:[...cabecera({hecho:.7}),pieza('anden',79.75,-38,9.6,340,{nivel:'anden',hecho:.8,marquesina:true,cubierto:.4}),pieza('anden',95.6,-38,5.6,340,{nivel:'anden',hecho:.6,marquesina:true,cubierto:0}),
        pieza('grua',104,40,6,6,{h:38,largo:46,pluma:2.8,gancho:16}),pieza('grua',40,300,6,6,{h:36,largo:44,pluma:.6}),pieza('valla',106,-20,14,300,{abierto:[3]}),pieza('pantallas',20,330,46,130,{hecho:.5}),pieza('valla',20,330,60,150),pieza('tierra',20,372,40,50),
        pieza('excavadora',12,366,6,6,{giro:40}),pieza('camion',30,350,3,9,{giro:14}),pieza('monton',26,388,18,12),pieza('casetas',106,-90,13,3,{giro:90}),pieza('acopio',105,-60,10,12),pieza('camion',106,10,3,9,{cuba:true}),pieza('cuadrilla',80,60,8,30,{n:6}),pieza('cuadrilla',20,350,20,14,{n:6}),pieza('rotulo',104,-178,9,1,{giro:90,texto:'Ampliación de Joaquín Sorolla',pie:'Canal de acceso a València'})]},
    despues:{desde:'2028-06-30',previsto:true,texto:'Once vías, andenes de 400 metros y un vestíbulo que los cruza por arriba. Los trenes desaparecen bajo un bulevar al salir de la estación.',esquema:'Diez vías internacionales y una ibérica.',
      plano(p){
        for(const t of p.tracks)if(['8','9'].includes(t.n)){t.gauge=1435;t.type='av'}
        nuevas.slice(0,2).forEach((x,i)=>p.tracks.push(via(10+i,x,-210,135,'P0','av',1435)));
        p.platforms=p.platforms.map(a=>a.x===65.3?{...a,tracks:['9','10']}:a);p.platforms.push(anden([11],79.75,-38,9.6,340));
      },
      piezas:[...cabecera(),pieza('anden',79.75,-38,9.6,340,{nivel:'anden',marquesina:true}),pieza('anden',95.6,-38,5.6,340,{nivel:'anden',marquesina:true}),pieza('edificio',70,-30,68,40,{alto:8,h:7,nombre:'València Joaquín Sorolla'}),
        pieza('jardin',14,350,60,160,{palmeras:true,cada:170}),pieza('jardin',108,-30,14,250,{cada:110}),pieza('pavimento',54,350,12,160)]}
  },
  fuentes:['Valencia Plaza, proyecto del canal de acceso','elDiario.es, diciembre de 2026','OpenStreetMap, vías en construcción']
};
