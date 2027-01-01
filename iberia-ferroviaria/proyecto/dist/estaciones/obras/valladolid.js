import {via,anden,sala,techo,cosa,pieza,quitar} from '../obras.js';
export default {
  estacion:'10600',titulo:'Nueva estación de Valladolid Campo Grande',promotor:'Admin Alta Velocidad',coste:'215,8 millones de euros',
  resumen:'Un edificio nuevo cruza sobre las vías al norte de la marquesina histórica. Duplica el espacio para viajeros y suma dos vías de alta velocidad.',
  datos:[['Edificio de viajeros','7.900 m² sobre las vías'],['Vías internacionales','5, antes 3'],['Vías ibéricas','3'],['Plazo','43 meses'],['Fachada','Escalinata con rampas y mecánicas']],
  hitos:[['2025-07-31','Se adjudica la obra'],['2025-11-30','Se desmonta la catenaria de las vías de servicio'],['2026-03-31','Derribo de la antigua Estación Gourmet'],['2026-06-01','Empieza la obra'],['2029-12-31','Apertura del edificio nuevo',1]],
  fases:{
    antes:{texto:'El edificio de 1895 con su gran marquesina, tres vías internacionales y dos ibéricas. La pasarela cruza al barrio de las Delicias.',esquema:'Tres vías internacionales y dos ibéricas.'},
    durante:{desde:'2026-06-01',texto:'Los pilotes del edificio puente se hincan entre vías en servicio. Al norte ya no queda nada de la antigua nave y empiezan los andenes nuevos.',esquema:'Cinco vías en servicio. Tres más en preparación.',
      plano(p){},
      piezas:[pieza('estructura',20,128,26,48,{h:7.4,hecho:.55}),pieza('estructura',-46,128,20,48,{h:7.4,hecho:.3}),pieza('grua',26,90,6,6,{h:40,largo:50,pluma:2.9,gancho:18}),pieza('grua',-50,168,6,6,{h:36,largo:44,pluma:.25,gancho:16}),pieza('valla',22,124,32,90,{abierto:[]}),pieza('valla',-50,110,24,190),pieza('tierra',-50,60,20,80),pieza('via',-41,40,4,160,{hecho:.6,nivel:'anden'}),pieza('excavadora',-50,70,6,6,{giro:20}),pieza('camion',-50,42,3,9),pieza('camion',22,92,3,9,{giro:90,cuba:true}),pieza('acopio',-51,20,12,10),pieza('monton',-50,92,13,11),pieza('casetas',34,160,13,3,{giro:-90}),pieza('cuadrilla',20,104,14,10,{n:6}),pieza('rotulo',34,84,9,1,{giro:90,texto:'Valladolid, nueva estación',pie:'43 meses de obra'})]},
    despues:{desde:'2029-12-31',previsto:true,texto:'El vestíbulo elevado mira a la ciudad por una escalinata. La estación histórica y su marquesina quedan a un lado y los andenes ganan vías de los dos anchos.',esquema:'Cinco vías internacionales y tres ibéricas.',playa:null,
      plano(p){
        quitar(p,{vias:[4,5],salas:[/Pasarela|Distribuidor/],cosas:[/^(?!.*(Billetes|Información|Aseos|Cafeter|Acceso|entry|Entrada)).*(ascensor|escaler|mecánica|pasarela|andén)/i],techos:r=>r.x>-20});
        p.features=p.features.filter(f=>!['escalator','lift','stairs'].includes(f.kind));for(const t of p.tracks){t.z0=-330;t.z1=330;t.through=true}
        const t={through:true};p.tracks.push(via(4,-23.84,-330,330,'P0','av',1435,t),via(5,-33.4,-330,330,'P0','av',1435,t),via(6,-36.9,-330,330,'P0','ld',1668,t),via(7,-46.4,-330,330,'P0','md',1668,t),via(8,-50,-330,330,'P0','md',1668,t));
        p.platforms.push(anden([4,5],-28.6,0,6.1,520),anden([6,7],-41.65,20,6.1,400),anden([8],-54.3,20,5.2,400));
        p.halls.push(sala('Vestíbulo sobre las vías',-14,122,86,52,11,'modern','P1'));
        for(const [n,x] of [['1',-2.86],['2 y 3',-15.84],['4 y 5',-28.6],['6 y 7',-41.65],['8',-54.3]])p.features.push(cosa('escalator','Andén de la vía '+n,x,112,2.4,15,'P0',{to:'P1'}),cosa('lift','Ascensor de la vía '+n,x,134,2.3,2.3,'P0',{to:'P1'}));
        p.features.push(cosa('entry','Escalinata de Recondo',28.5,122,12,2,'P1',{angle:90}),cosa('ticket','Billetes',18,140,8,3,'P1'),cosa('check','Embarque',2,122,10,6,'P1',{angle:90}),cosa('cafe','Cafetería',20,102,8,5,'P1'),cosa('wc','Aseos',10,142,6,4,'P1'));
        p.roofs.push(techo(-28.6,-40,5.6,170,5.2),techo(-41.65,-40,5.6,170,5.2),techo(-54.3,-40,4.8,170,5.2));
      },
      piezas:[pieza('pavimento',46,122,24,80),pieza('jardin',46,40,18,70),pieza('arbol',54,96,4,4,{h:7}),pieza('arbol',54,148,4,4,{h:7})]}
  },
  fuentes:['Diario de León, junio de 2026','Construible, diseño de la estación','OpenStreetMap, vías y andenes']
};
