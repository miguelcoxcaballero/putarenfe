import {via,anden,sala,techo,cosa,pieza,quitar} from '../obras.js';

const historico=p=>{for(const h of p.halls)if(/histórico/.test(h.name)){h.style='murcia-mza';h.x=20.6;h.w=12}for(const h of p.halls)if(/Vestíbulo de alta/.test(h.name)){h.style='murcia-nueva';h.h=12}};
const superficie={salas:[/Pasarela|Desembarco|Distribuidor|Extremo/],cosas:[/pasarela|vías 15|Cercanías/i],techos:r=>r.level==='N1',cuartos:()=>false,niveles:['P1']};
const palmeras=[[33,-262],[33,-247],[33,-208],[33,-194],[33,-182],[41,-255],[41,-205],[41,-190]].map(([x,z],i)=>pieza('palmera',x,z,6,6,{h:9+i%3*1.7}));

export default {
  estacion:'61200',titulo:'Soterramiento y nueva estación de Murcia del Carmen',
  promotor:'Admin Alta Velocidad',avance:.92,base:'durante',
  resumen:'La vía partía en dos los barrios del sur de Murcia. El proyecto baja todos los trenes a un túnel, levanta un vestíbulo nuevo junto al edificio de 1863 y convierte la antigua playa de vías en una plaza y un bulevar.',
  datos:[['Túnel urbano','6,6 km'],['Vías bajo tierra','8: cinco de ancho internacional y tres mixtas'],['Edificio nuevo','4.400 m² de estructura'],['Losa sobre las vías','66.170 m²'],['Edificio histórico','Estación de MZA, rehabilitada en 2020']],
  hitos:[['2020-02-04','Reabre el edificio histórico rehabilitado'],['2022-12-20','Llega la alta velocidad a dos vías soterradas'],['2024-05-31','Terminada la estructura del edificio nuevo'],['2025-12-31','La obra supera el 90 %'],
    ['2027-06-30','Apertura del vestíbulo nuevo, el bulevar y la plaza La Elíptica',1],['2028-12-31','Estación de autobuses bajo la plaza',1]],
  fases:{
    antes:{
      texto:'Una estación a pie de calle. El edificio histórico daba directamente al andén principal y los trenes cruzaban la ciudad en superficie, con pasos a nivel en los barrios del sur.',
      esquema:'Trazado orientativo: cinco vías de ancho ibérico en superficie.',playa:null,
      plano(p){
        historico(p);quitar(p,superficie);quitar(p,{vias:[2,4,13,15,17,19,21],salas:[/Conexión|alta velocidad/],cosas:[/alta velocidad|Billetes|soterrado|Ascensor/],techos:()=>false,niveles:['N1']});
        p.kind='through';const t={through:true};
        p.tracks=[via(1,5.4,-420,420,'P0','ld',1668,t),via(2,1.2,-420,420,'P0','md',1668,t),via(3,-10.6,-420,420,'P0','cer',1668,t),via(4,-14.8,-420,420,'P0','cer',1668,t),via(5,-26.6,-420,420,'P0','md',1668,t)];
        p.platforms=[anden([1],10.85,-160,7.3,330),anden([2,3],-4.7,-130,8.2,300),anden([4,5],-20.7,-120,8.2,270)];
        p.halls.push(sala('Cantina y consigna',20.6,-158,11,22,5,'classic'));
        p.roofs=[techo(10.9,-221,6.4,88,5.6),techo(-4.7,-190,6.4,120,5),techo(-20.7,-190,6.4,110,5)];
        p.features.push(cosa('ticket','Billetes',20.6,-238,6,3),cosa('info','Información',20.6,-208,3,2),cosa('wc','Aseos',20.6,-162,5,3));
      },
      piezas:[...palmeras,pieza('jardin',44,-226,10,70,{cada:120}),pieza('pavimento',32,-222,13,92)]
    },
    durante:{
      desde:'2018-01-01',
      texto:'Los trenes de alta velocidad ya usan dos vías subterráneas. Cercanías y Media Distancia siguen arriba mientras se terminan las otras seis vías, la losa y el vestíbulo.',
      esquema:'Dos vías en servicio bajo tierra y cinco en superficie. Las nuevas esperan el montaje.',
      plano(p){historico(p);for(const h of p.halls)if(/Conexión/.test(h.name)){h.style='modern';h.h=4.6}},
      piezas:[...palmeras,pieza('pavimento',32,-222,13,92),
        pieza('pantallas',-3,160,26,250,{hecho:.72}),pieza('tierra',-3,215,26,140),pieza('grua',17,96,6,6,{h:36,largo:42,pluma:.9,gancho:14}),pieza('grua',-10,-18,6,6,{h:30,largo:34,pluma:2.5,gancho:12}),
        pieza('valla',-1,150,40,330,{abierto:[1]}),pieza('estructura',47,-2,15,34,{h:6,hecho:.6}),pieza('andamio',9,-35.5,44,6,{h:10}),
        pieza('casetas',52,34,19,3,{giro:-90}),pieza('excavadora',-4,262,6,6,{giro:40}),pieza('excavadora',3,232,6,6,{giro:-130,torre:1.1}),pieza('camion',-9,240,3,9,{giro:12}),pieza('camion',49,62,3,9,{giro:90,cuba:true}),
        pieza('monton',5,276,15,12),pieza('monton',-9,284,11,9,{color:0xb6a78f}),pieza('acopio',-4,112,14,10),pieza('acopio',45,84,10,10),pieza('cuadrilla',-3,194,16,18,{n:7}),pieza('cuadrilla',45,20,8,8,{n:4}),
        pieza('rotulo',44,-34,9,1,{giro:90,texto:'Nueva estación de Murcia',pie:'Integración del ferrocarril en la ciudad'})]
    },
    despues:{
      desde:'2027-07-01',previsto:true,playa:'61200-despues',
      texto:'Ocho vías bajo tierra, un vestíbulo con seis hileras de lucernarios, una losa blanca quebrada que se levanta hacia la plaza y, donde estaban los andenes, la pérgola de La Elíptica entre palmeras y un bulevar arbolado.',
      esquema:'Cinco vías internacionales y tres mixtas, todas en el nivel subterráneo.',
      plano(p){
        p.playaObra={nuevas:'servicio',sinSuperficie:true};historico(p);quitar(p,superficie);quitar(p,{vias:[13,15,17,19,21],salas:[/Conexión/],techos:()=>false});
        p.levels.find(l=>l.id==='N1').name='Andenes';p.levels.find(l=>l.id==='P0').name='Vestíbulo';
        p.tracks.push(via(1,7.5,-166,320,'N1','av',1435),via(3,-5.6,-166,320,'N1','av',1435),via(5,-9.8,-166,320,'N1','md',1668,{gauges:[1435,1668]}),via(7,-16,14,266,'N1','av',1435,{passenger:false}),via(9,-21.9,-166,266,'N1','cer',1668,{gauges:[1435,1668]}));
        p.platforms.push(anden([1,3],.95,24,9.5,402,'N1'),anden([5,9],-15.85,-77,8.5,174,'N1'));
        p.roofs.push(techo(2.5,78,66,484,7.3,'slab','N1'));
        const h=p.halls.find(h=>/Vestíbulo de alta/.test(h.name));h.name='Vestíbulo de Murcia del Carmen';
        for(const [n,x] of [['1 y 3',.95],['5 y 9',-15.85]])p.features.push(cosa('escalator','Andén de las vías '+n,x,-60,3.6,16,'N1',{to:'P0'}),cosa('lift','Ascensor de las vías '+n,x,-79,2.8,2.8,'N1',{to:'P0'}));
        for(const f of p.features){if(f.kind==='check'){f.x=14;f.z=-98;f.w=16}if(f.kind==='ticket'){f.x=-10;f.z=-122}}
        p.features.push(cosa('cafe','Cafetería',-14,-98,9,6),cosa('shop','Prensa',26,-120,7,4),cosa('wc','Aseos',-14,-132,8,4),cosa('info','Información',9,-118,3,2));
      },
      piezas:[...palmeras,pieza('pavimento',32,-222,13,92),
        pieza('pavimento',-52,-86,54,112),pieza('eliptica',-53,-88,42,66),pieza('jardin',-8,146,30,250,{palmeras:true,cada:210}),pieza('pavimento',-28,146,9,250),pieza('jardin',-50,146,30,250,{cada:230}),
        pieza('pavimento',48,-60,18,150),pieza('jardin',52,-20,6,40,{palmeras:true,cada:45}),pieza('jardin',52,-100,6,40,{palmeras:true,cada:45})]
    }
  },
  fuentes:['Murcia Alta Velocidad, planos y presentaciones de 2020 y 2024','Murcia Plaza, seguimiento de la obra','Xpiral y ADN Urbano, proyecto La Elíptica (Metalocus)','OpenStreetMap, ejes de las vías nuevas']
};
