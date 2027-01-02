import {sala,techo,cosa,pieza,quitar} from '../obras.js';
export default {
  estacion:'20309',titulo:'Nueva área intermodal de Lugo',promotor:'Admin, Xunta de Galicia y Concello de Lugo',coste:'22,3 millones de euros la parte ferroviaria',avance:.5,
  resumen:'Lugo estrena estación junto a la antigua, que se conserva. Una nave de pizarra y vidrio comparte vestíbulo con los autobuses a través de una pasarela, y un paso bajo las vías une la ciudad con el parque del Sagrado Corazón.',
  datos:[['Inversión ferroviaria','22,3 M€ con IVA'],['Pasarela entre tren y autobús','Casi 10 m de ancho'],['Paso bajo las vías','Un lado para viajeros y otro para la ciudad'],['Aparcamiento','Subterráneo, el doble de plazas que antes'],['Vías retiradas','5, 7 y 9']],
  hitos:[['2024-03-01','Empiezan las obras'],['2024-06-14','Se retiran las vías 5, 7 y 9'],['2025-12-31','Plazo que anunció el ministerio'],['2028-06-30','Apertura en la partida',1]],
  fases:{
    antes:{texto:'La estación de siempre: un edificio pequeño junto al andén principal, naves ferroviarias en desuso y un talud que separa la ciudad del parque.',esquema:'Vías ibéricas con un andén lateral y otro central.'},
    durante:{desde:'2024-03-01',texto:'Los trenes siguen parando. Al lado se levanta la estructura del edificio nuevo, se empuja el cajón del paso bajo las vías y se sostiene el talud del parque con pilotes.',esquema:'Las vías en servicio no cambian.',
      piezas:[pieza('estructura',-17,28,18,80,{h:7,hecho:.6}),pieza('pantallas',-34,-16,14,36,{hecho:.5,giro:90}),pieza('tierra',-34,-20,26,30),pieza('grua',-32,14,6,6,{h:34,largo:40,pluma:2.7,gancho:14}),pieza('valla',-24,18,34,118),pieza('excavadora',-32,-24,6,6,{giro:60}),pieza('camion',-36,0,3,9,{giro:12}),pieza('monton',-38,-34,11,9),pieza('acopio',-34,46,9,11),pieza('casetas',-35,64,13,3,{giro:90}),pieza('cuadrilla',-24,-4,10,18,{n:6}),pieza('cuadrilla',-18,50,10,18,{n:5}),pieza('andamio',-27.5,40,40,1,{h:7,giro:-90}),pieza('tierra',30,-14,14,26),pieza('excavadora',30,-10,6,6,{giro:200}),pieza('rotulo',-40,76,9,1,{giro:-90,texto:'Nueva estación de Lugo',pie:'La estación sigue abierta'})]},
    despues:{desde:'2028-06-30',previsto:true,aprox:true,texto:'El vestíbulo nuevo da a una plaza más baja, con jardín y cafetería. La pasarela de acero corten lleva a los autobuses sin pisar la calle. La estación antigua sigue en pie, a su lado. El ministerio anunció 2025 y todavía no hay otra fecha oficial: la de la partida es una estimación.',esquema:'Mismas vías, con acceso nuevo al andén central.',
      plano(p){
        p.halls.push(sala('Nueva estación de Lugo',-16,28,19.6,88,7.6),sala('Paso bajo las vías',-3,14,44,9,3.4,'modern','N1'));
        p.features=p.features.filter(f=>f.kind!=='ticket');
        p.features.push(cosa('entry','Plaza de la estación',-26.4,36,7,1.8,'P0',{angle:90}),cosa('entry','Salida al andén',-5.6,44,6,1.8,'P0',{angle:-90}),cosa('entry','Salida al andén',-5.6,56,6,1.8,'P0',{angle:-90}),cosa('ticket','Billetes',-20,54,6,3),cosa('cafe','Cafetería',-18,2,8,7),cosa('info','Información',-20,26,3,2),cosa('wc','Aseos',-20,65,5,4),
          cosa('stairs','Paso bajo las vías',-15,24,3.4,10,'N1',{to:'P0'}),cosa('lift','Ascensor del vestíbulo',-20.6,14,2.6,2.6,'N1',{to:'P0'}),cosa('stairs','Andén central',11.94,24,3,10,'N1',{to:'P0'}),cosa('lift','Ascensor del andén central',11.94,13,2.6,2.6,'N1',{to:'P0'}));
      },
      piezas:[pieza('pavimento',-36,40,18,70),pieza('jardin',-38,-10,20,26,{cada:60}),pieza('pasarela',-29,-34,9.6,34,{h:.9,giro:0}),pieza('edificio',-30,-92,38,70,{h:8,nombre:'Autobuses de Lugo'}),pieza('jardin',34,-10,16,60,{cada:70}),pieza('arbol',-34,24,6,6,{h:7}),pieza('arbol',-34,58,6,6,{h:6})]}
  },
  fuentes:['La Moncloa, visita a las obras de junio de 2024','Presentación de la nueva área intermodal de Lugo, 2024','Xunta de Galicia, notas de 2026']
};
