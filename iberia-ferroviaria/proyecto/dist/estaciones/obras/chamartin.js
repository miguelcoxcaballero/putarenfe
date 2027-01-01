import {via,anden,sala,techo,cosa,pieza,quitar} from '../obras.js';
export default {
  estacion:'17000',titulo:'Ampliación de Madrid Chamartín Clara Campoamor',promotor:'Admin Alta Velocidad',avance:.7,
  resumen:'Chamartín se convierte en la gran estación de alta velocidad del norte de Madrid. El vestíbulo ya se ha ampliado y las vías pasantes conectan con Atocha. Falta la terminal norte y cubrir las vías con un parque.',
  datos:[['Vestíbulo ampliado','18.000 m²'],['Vías internacionales','12, pasantes'],['Pasarelas de embarque','6'],['Terminal norte','Prevista para 2030']],
  hitos:[['1975-02-28','Se completa la estación de los años setenta'],['2022-07-01','Entra en servicio el túnel con Atocha'],['2026-07-31','Termina el vestíbulo ampliado'],['2030-12-31','Abre la terminal norte',1]],
  fases:{
    durante:{desde:'2020-01-01',aprox:true,texto:'Los trenes de alta velocidad ya usan doce vías con seis pasarelas de embarque. En la cabecera norte preparan la cimentación de la segunda terminal.',esquema:'Trece vías ibéricas y doce internacionales en servicio.',
      piezas:[pieza('grua',112,190,6,6,{h:42,largo:52,pluma:2.9,gancho:20}),pieza('grua',-124,170,6,6,{h:38,largo:48,pluma:.2,gancho:20}),pieza('valla',118,220,24,150),pieza('valla',-128,200,22,170),pieza('estructura',120,206,16,40,{h:7.4,hecho:.5}),pieza('tierra',-128,220,18,80),pieza('excavadora',-128,214,6,6,{giro:20}),pieza('camion',-128,190,3,9),pieza('camion',118,170,3,9,{cuba:true}),pieza('acopio',118,256,12,10),pieza('monton',-128,250,14,12),pieza('casetas',-130,150,13,3,{giro:90}),pieza('cuadrilla',118,180,12,10,{n:6})]},
    despues:{desde:'2030-12-31',previsto:true,texto:'Una segunda terminal cruza la cabecera norte y un parque cubre las vías. Los viajeros pueden entrar por los dos extremos de los andenes.',esquema:'Los mismos andenes, con acceso por los dos lados.',
      piezas:[pieza('edificio',0,168,236,40,{alto:7.8,h:9,nombre:'Chamartín Norte'}),pieza('losaPlaza',0,268,236,140,{h:7.8,pilares:[88,66.5,51,33,2,-18.7,-30.6,-46.5,-58,-69.6,-86]}),pieza('jardin',130,200,18,160),pieza('jardin',-134,200,18,160)]}
  },
  fuentes:['Admin Alta Velocidad, ficha de la ampliación','OpenStreetMap, vías y andenes']
};
