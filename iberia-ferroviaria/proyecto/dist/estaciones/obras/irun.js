import {via,anden,sala,techo,cosa,pieza,quitar} from '../obras.js';
export default {
  estacion:'11600',titulo:'Nueva estación puente de Irun',promotor:'Admin',coste:'Casi 75 millones de euros',avance:.8,
  resumen:'El edificio pasa por encima de diez vías y une dos barrios. La playa de vías se reordena con andenes más anchos para Cercanías, larga distancia y trenes internacionales.',
  datos:[['Edificio','Puente sobre 10 vías'],['Aparcamiento','150 plazas y 5 dársenas'],['Cubierta','180 paneles solares'],['Tercer carril de Astigarraga a Irun','Más de 226 millones de euros']],
  hitos:[['2022-12-09','Se presenta la nueva estación'],['2026-01-13','Abren las vías 1, 2 y 3 y el vestíbulo de Cercanías'],['2026-01-19','Vuelven los Intercity directos'],['2027-12-31','Plena operatividad',1]],
  fases:{
    antes:{texto:'Una estación de frontera a ras de vía, con el edificio a un lado y una playa enorme que cortaba la ciudad.',esquema:'Vías actuales con los andenes de la estación antigua.',
      plano(p){quitar(p,{salas:[/Vestíbulo/],cosas:[/./],niveles:['P1']});p.halls.push(sala('Edificio de viajeros',33,40,13,92,9.5,'classic'));p.roofs=[techo(22.2,40,5,110,5.2),techo(10.25,30,4.6,110,5)];p.features=[cosa('entry','Calle Estación',39.5,40,7,2,'P0',{angle:90}),cosa('ticket','Billetes',33,60,5,3),cosa('wc','Aseos',33,5,5,3),cosa('cafe','Cantina',33,22,6,4)]},
      piezas:[pieza('pavimento',46,40,12,110),pieza('arbol',49,10,4,4,{h:7}),pieza('arbol',49,70,4,4,{h:7})]},
    durante:{desde:'2023-01-01',aprox:true,texto:'El primer módulo del edificio ya atiende a los viajeros de las vías 1, 2 y 3. Detrás siguen los andenes de larga distancia y el resto del puente.',esquema:'Tres vías en servicio. Las demás se renuevan.',
      plano(p){for(const t of p.tracks)if(+t.n>3)t.projected=true},
      piezas:[pieza('grua',-24,-34,6,6,{h:36,largo:44,pluma:.35,gancho:22}),pieza('valla',-24,120,26,160,{abierto:[]}),pieza('andamio',-50,62,34,3,{h:16,giro:-56}),pieza('acopio',-24,90,12,10),pieza('excavadora',-24,140,6,6,{giro:20}),pieza('camion',-22,165,3,9),pieza('monton',-25,180,14,10),pieza('cuadrilla',-24,110,12,16,{n:6}),pieza('casetas',-62,110,19,3,{giro:90}),pieza('rotulo',46,-22,8,1,{giro:90,texto:'Nueva estación de Irun',pie:'Abierta por fases'})]},
    despues:{desde:'2027-12-31',previsto:true,texto:'El vestíbulo cruza las diez vías y termina en una plaza nueva. Todos los andenes tienen ascensor y los trenes de los dos anchos comparten estación.',esquema:'Vías ibéricas e internacionales en paralelo.',
      piezas:[pieza('pavimento',58,10,22,60),pieza('arbol',62,-8,4,4,{h:6}),pieza('arbol',62,10,4,4,{h:7}),pieza('arbol',62,28,4,4,{h:6}),pieza('jardin',-70,90,20,110)]}
  },
  fuentes:['La Moncloa, diciembre de 2022','El Cronista, enero de 2026','OpenStreetMap, vías y andenes']
};
