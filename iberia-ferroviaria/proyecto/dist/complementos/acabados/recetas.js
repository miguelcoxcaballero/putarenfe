// Catálogo de acabados. Longitudes en metros; colores y medias en luz lineal.
//   c/n/o      texturas de color, normal y ORM (texturas/<id>_c.webp…)
//   lado       tamaño real de la pieza de textura
//   losa       despiece [ancho, alto]; traba, junta, bisel, rejunte, tinte (tono por loseta)
//   rug        rugosidad en el 0 y en el 1 del canal G
//   macro      variación de tono a gran escala; pisado, la del brillo; sucio, manchas
//   pie        zócalo de suciedad en piezas altas; arista y roce, cantos matados y gastados
//   f0         reflectancia de frente (0,04 dieléctrico común; los suelos encerados, algo más)
const crema=[.64,.545,.40],terracota=[.36,.158,.105];
export const recetas={
  // ---- suelos interiores ----
  terrazo:{c:'terrazo',o:'terrazo',lado:1.2,losa:[.6,.6],junta:.003,bisel:.004,canto:.25,rug:[.10,.34],f0:.05,
    volteo:true,
    macro:.025,pisado:.13,pulido:.07,tinte:.03,ondas:.35,asiento:.004,sucio:.05,rejunte:[.27,.25,.22]},
  granitoPulido:{c:'granito',o:'granito',lado:1.2,losa:[.6,.6],junta:.003,bisel:.003,canto:.25,rug:[.08,.26],f0:.05,color:[1.18,1.16,1.13],
    volteo:true,
    macro:.025,pisado:.12,pulido:.06,tinte:.05,ondas:.3,asiento:.004,sucio:.05,rejunte:[.13,.125,.115]},
  marmolRojo:{c:'rojo',o:'rojo',lado:2.4,losa:[.9,.6],volteo:true,junta:.0024,bisel:.003,canto:.2,rug:[.05,.24],f0:.055,color:[1.0,1.0,1.0],
    macro:.03,pisado:.10,pulido:.08,tinte:.14,vira:[.04,.0,-.03],ondas:.3,asiento:.005,sucio:.04,rejunte:[.10,.075,.065]},
  marmolCrema:{c:'caliza',o:'caliza',lado:1.6,losa:[.6,.6],junta:.0022,bisel:.003,canto:.2,rug:[.05,.27],f0:.052,volteo:true,color:[.92,.97,1.06],
    macro:.025,pisado:.11,pulido:.07,tinte:.05,vira:[.01,.0,-.02],ondas:.3,asiento:.005,sucio:.05,rejunte:[.30,.25,.18]},
  caliza:{c:'caliza',n:'caliza',o:'caliza',lado:1.6,losa:[.9,.6],junta:.004,bisel:.005,canto:.4,rug:[.42,.78],
    macro:.10,pisado:.06,tinte:.07,sucio:.35,pie:.3,rejunte:[.30,.26,.20]},
  // ---- andenes y vía ----
  anden:{c:'granito',n:'granito',o:'granito',lado:1.2,losa:[.6,.4],traba:.5,junta:.005,bisel:.005,canto:.4,rug:[.46,.86],f0:.045,color:[1.12,1.10,1.06],
    relieve:.8,macro:.12,pisado:.14,tinte:.07,asiento:.012,ondas:.4,sucio:.42,rejunte:[.12,.115,.105]},
  // Pieza de borde de andén y peldaños: el mismo granito, cortado al largo.
  granitoBorde:{c:'granito',n:'granito',o:'granito',lado:1.2,losa:[1.2,60],junta:.005,bisel:.004,canto:.3,rug:[.36,.72],f0:.045,color:[1.3,1.27,1.21],
    relieve:.5,macro:.10,pisado:.12,tinte:.06,sucio:.35,arista:.010,roce:.14,rejunte:[.15,.14,.13]},
  traviesa:{c:'hormigon',n:'hormigon',o:'hormigon',lado:2.4,rug:[.60,1],color:[.78,.79,.80],macro:.12,pisado:.04,sucio:.6,lote:.16,arista:.012,roce:.10},
  podotactil:{c:'podotactil',n:'podotactil',o:'podotactil',lado:.478,rug:[.38,.86],relieve:.95,macro:.10,pisado:.10,sucio:.45},
  balasto:{c:'balasto',n:'balasto',o:'balasto',lado:1.6,rug:[.72,1],relieve:1,macro:.20,macroLado:6.1,pisado:.02,sucio:.55},
  asfalto:{c:'asfalto',n:'asfalto',o:'asfalto',lado:1,rug:[.62,.98],color:[1.35,1.33,1.3],macro:.18,pisado:.08,sucio:.2},
  goma:{c:'goma',n:'goma',o:'goma',lado:.3,rug:[.34,.74],macro:.10,pisado:.10,sucio:.3},
  // ---- muros y techos ----
  hormigon:{c:'hormigon',n:'hormigon',o:'hormigon',lado:2.4,losa:[2.4,1.2],junta:.007,bisel:.007,canto:.35,juntaK:.45,rug:[.52,.98],
    color:[1.06,1.07,1.10],macro:.10,pisado:.05,tinte:.045,sucio:.30,pie:.30,conos:true,arista:.012,roce:.06,rejunte:[.20,.19,.175]},
  ladrillo:{c:'ladrillo',n:'ladrillo',o:'ladrillo',lado:[1,.96],rug:[.55,1],relieve:1,macro:.16,pisado:.03,sucio:.34},
  ladrilloClaro:{c:'ladrillo',n:'ladrillo',o:'ladrillo',lado:[1,.96],gris:.186,media:terracota,croma:.12,color:[.60,.455,.285],
    mortero:[.40,.36,.30],rug:[.55,1],macro:.12,pisado:.03,sucio:.28},
  // Bandejas de chapa lacada de Sants: módulos de 3 m con perfil ancho y focos redondos.
  techoSants:{losa:[3,.6],junta:[.05,.006],bisel:.012,canto:.5,rug:[.20,.34],f0:.055,piel:.7,ondas:.9,ondasLado:1.7,asiento:.018,macro:.03,pisado:.05,
    tinte:.05,sucio:.08,rejunte:[.42,.40,.36],juntaK:.6,focos:[3,2.4,.105]},
  techo:{losa:[1.2,.3],junta:.006,bisel:.010,canto:.55,rug:[.24,.38],f0:.05,piel:.7,ondas:.9,ondasLado:1.7,asiento:.016,macro:.03,pisado:.05,
    tinte:.03,sucio:.10,rejunte:[.10,.095,.09],juntaK:.7},
  placa:{losa:[.6,.6],junta:.008,bisel:.006,canto:.4,rug:[.70,.86],macro:.04,pisado:.03,tinte:.025,sucio:.12,asiento:.006,
    rejunte:[.42,.41,.39],juntaK:.6},
  maderaTecho:{c:'madera',n:'madera',o:'madera',lado:[.6,2.4],losa:[.12,60],junta:.012,bisel:.006,canto:.5,rug:[.36,.66],
    macro:.10,pisado:.05,tinte:.13,sucio:.10,rejunte:[.02,.016,.012],juntaK:.95},
  madera:{c:'madera',n:'madera',o:'madera',lado:[.6,2.4],rug:[.28,.62],macro:.08,pisado:.06,sucio:.12,lote:.18,arista:.004,roce:.10},
  chapa:{c:'chapa',n:'chapa',o:'chapa',lado:1,rug:[.30,.62],metal:.0,f0:.06,relieve:1,color:[1.18,1.17,1.14],macro:.10,pisado:.08,sucio:.34},
  // ---- metales y pintura ----
  pintura:{rug:[.38,.56],piel:.45,ondas:.45,macro:.035,pisado:.07,sucio:.10,pie:.22,arista:.006,roce:.10},
  acero:{rug:[.34,.50],metal:.10,f0:.06,piel:.35,ondas:.4,macro:.06,pisado:.08,sucio:.16,pie:.2,arista:.005,roce:.16,imprimacion:[1.5,1.45,1.4]},
  cepillado:{rug:[.22,.36],metal:.55,cepillo:[.55,3.7],macro:.05,pisado:.08,sucio:.10,arista:.004,roce:.22,imprimacion:[1.5,1.5,1.5]},
  aluminio:{rug:[.24,.38],metal:.62,cepillo:[.5,3.3],ondas:.35,macro:.05,pisado:.08,sucio:.10,arista:.004,roce:.18,imprimacion:[1.4,1.4,1.4]},
  inox:{rug:[.18,.30],metal:1,cepillo:[.8,2.6],ondas:.4,macro:.04,pisado:.10,sucio:.08,arista:.003,roce:.2},
  carril:{rug:[.20,.42],metal:.75,cepillo:[.5,2.2],macro:.10,pisado:.10,sucio:.2,arista:.004,roce:.2},
  pulido:{rug:[.20,.34],f0:.05,piel:.6,ondas:.3,macro:.05,pisado:.10,sucio:.14,arista:.004,roce:.12},
  // ---- vidrio ----
  vidrio:{vidrio:true,rug:[.05,.09],velo:.075,tono:.75,piel:1.9,macro:.0,pisado:.03,sucio:0,ondas:.5,ondasLado:3.1,arista:0},
  lucernario:{vidrio:true,rug:[.16,.30],velo:.24,tono:1.0,piel:2.4,macro:.0,pisado:.05,sucio:0,ondas:.3,arista:0},
  ventana:{rug:[.05,.10],f0:.075,losa:[1.24,1.31],junta:.0001,juntaK:0,losas:false,tinte:.22,macro:.10,pisado:.03,sucio:.06,ondas:1.0,ondasLado:2.7,
    asiento:.03,arista:0}
};
// El mapa de luz del visor (lightmap.js) reconoce los suelos por el nombre del material.
const comoSuelo={granite:['terrazo','granitoPulido','marmolRojo','marmolCrema'],concrete:['anden'],ballast:['balasto'],'Pavimento podotáctil':['podotactil']};
for(const id in recetas)recetas[id].id=recetas[id].nombre=id;
for(const n in comoSuelo)for(const id of comoSuelo[n])recetas[id].nombre=n;

// Nombres genéricos del visor → acabado. Solo se aplican a los lotes de obra de la estación:
// los trenes y los viajeros siguen con los materiales de Look.
export const generico={paint:'pintura',steel:'acero',metal:'cepillado',aluminium:'aluminio',rail:'carril',floor:'pulido',glass:'vidrio',
  skylight:'lucernario',window:'ventana',brick:'ladrillo',ballast:'balasto',granite:'terrazo',concrete:'hormigon',corrugated:'chapa'};

// Suelo de cada casa, a partir de fotos (LEEME.md). [receta, tinte].
export const suelos={
  sants:['marmolRojo',0xffffff],
  'atocha-historic':['granitoPulido',0xe9dccb],
  'atocha-av':['granitoPulido',0xf2efe9],
  'atocha-cercanias':['terrazo',0xe9e5dd],
  'santa-justa':['marmolCrema',0xf8f5ef],
  chamartin:['terrazo',0xf2f1ee],
  'valencia-nord':['marmolCrema',0xf3e8d6],
  classic:['marmolCrema',0xefe4d2]
};
export const suelo=estilo=>suelos[estilo]||['terrazo',0xf2eee6];
// Techo de las salas, sea cubierta o forjado del piso de arriba.
export const techos={sants:['techoSants',0xf1ebdf],'atocha-av':['placa',0xf2f0ea],'atocha-cercanias':['placa',0xf2f0ea],'santa-justa':['techo',0xf3efe6],chamartin:['techo',0xf4f3ef]};
export const techo=estilo=>techos[estilo]||['techo',0xf1eee6];
