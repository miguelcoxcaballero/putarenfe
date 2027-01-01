import {MODEL} from '../data.js';
import {file,clamp} from './geo.js';
import {MARCAS} from './rivales.js';

// Models are representative consists for the operating simulation. The same
// vehicle keeps its serial number, capacity and performance after repainting.
export const ERA='2027-01-01';
export const newBrand=iso=>!!iso&&iso>=ERA;
// Los menús visten la imagen vigente en la fecha de la partida.
export function setEra(iso){
  const root=globalThis.document?.documentElement;
  if(root)root.dataset.epoca=newBrand(iso)?'nueva':'clasica';
}
export const brandImage=iso=>file('red/media/tenfe'+(newBrand(iso)?'-2027':'')+'.svg');
export const poster=(iso,scene='anden')=>file('red/media/'+scene+(newBrand(iso)?'-2027':'')+'.webp');
export const FAMILIES={
  ave:{label:'AVE',color:'#871858',renew:'#1375a9',fare:.155,service:'Larga distancia'},
  avlo:{label:'Avlo',color:'#ce4b8e',renew:'#008c83',fare:.077,service:'Larga distancia'},
  avant:{label:'Avant',color:'#956329',renew:'#497ab8',fare:.115,service:'Regional'},
  intercity:{label:'Alvia',color:'#87347f',renew:'#750854',fare:.134,service:'Larga distancia'},
  regional:{label:'Media Distancia',color:'#ea7536',renew:'#e14924',fare:.085,service:'Regional'},
  local:{label:'Cercanías',color:'#d5313b',renew:'#d93137',fare:.065,service:'Cercanías'},
  freight:{label:'Mercancías',color:'#755348',renew:'#772653',fare:.51,service:'Mercancías'},
  narrow:{label:'Ancho métrico',color:'#197788',renew:'#007974',fare:.059,service:'Cercanías'}
};
export const familyName=(family,date)=>newBrand(date)&&family==='intercity'?'Intercity':newBrand(date)&&family==='regional'?'Regional':FAMILIES[family]?.label||family;
export const gaugeName=g=>({uic:'Internacional',std:'Internacional',ib:'Ibérico',met:'Métrico',mixto:'Mixto',variable:'Variable'})[g]||g;
export const gaugeSize=g=>({uic:'1.435 mm',std:'1.435 mm',ib:'1.668 mm',met:'1.000 mm',mixto:'1.435 y 1.668 mm',variable:'1.435 ↔ 1.668 mm'})[g];
export const powerName=p=>({'25kv':'25 kV','3kv':'3 kV','1.5kv':'1,5 kV',no:'Sin catenaria',other:'1,5 kV'})[p]||p;
const types=[
  // id, public designation, family, gauge, drive, km/h, seats, M€, power supply, year, entry
  ['s103','S-103 Velaro','ave','std','electric',350,404,33,'25kv',2007,'Ocho coches de tracción distribuida. Su punta técnica supera la velocidad autorizada en la red.'],
  ['s112','S-112 Pato','ave','std','electric',330,365,25,'25kv',2010,'Dos cabezas motrices y doce remolques articulados. Adecuado para enlaces de alta velocidad.'],
  ['s100','S-100','ave','std','electric',300,329,16,'25kv 3kv',1992,'La primera generación de alta velocidad en España, con dos motrices y ocho remolques articulados.'],
  ['s106f','S-106 Avril','ave','std','electric',330,521,29,'25kv 3kv',2024,'Caja ancha y coches de piso bajo. Alta capacidad en líneas de ancho internacional.'],
  ['s106avlo','S-106 Avlo','avlo','std','electric',330,581,30,'25kv 3kv',2024,'Configuración de alta densidad para competir en precio en corredores de gran demanda.'],
  ['s106v','S-106 Avril variable','ave','variable','electric',330,507,31,'25kv 3kv',2024,'Cambia de ancho sin transbordo. La velocidad efectiva depende del tramo y del ancho.'],
  ['etr1000','ETR 1000 Frecciarrosa','ave','std','electric',350,461,36,'25kv',2022,'Ocho coches con la mitad de los ejes motores. Es el mismo tren de YaIré, aquí con los colores de ten fe.'],
  ['euroduplex','Euroduplex de dos pisos','ave','std','electric',320,509,31,'25kv',2022,'Dos motrices y ocho coches de dos pisos articulados. Es el tren de OuiOui: más plazas en los mismos doscientos metros.'],
  ['s104','S-104','avant','std','electric',250,237,14,'25kv',2004,'Cuatro coches para alta velocidad de media distancia. Permite rotaciones cortas entre capitales.'],
  ['s114','S-114','avant','std','electric',250,236,16,'25kv',2011,'Unidad de cuatro coches y alta aceleración, destinada a tráficos frecuentes.'],
  ['s120','S-120','intercity','variable','electric',250,238,18,'25kv 3kv',2006,'Rodadura desplazable y tracción distribuida para servicios entre la red convencional y la rápida.'],
  ['s130','S-130 Patito','intercity','variable','electric',250,299,21,'25kv 3kv',2007,'Ramas articuladas enmarcadas por dos motrices. Aprovecha los cambiadores de ancho de la red.'],
  ['s730','S-730 híbrido','intercity','variable','hybrid',250,265,24,'25kv 3kv',2012,'Los dos furgones generadores alimentan la tracción en vías sin catenaria. Puede cambiar de ancho.'],
  ['s334','334 y Talgo','intercity','ib','diesel',200,290,11,'',2006,'Locomotora diésel con una rama remolcada para larga distancia convencional.'],
  ['s449','S-449','regional','ib','electric',160,263,7.2,'3kv',2008,'Cinco coches eléctricos con acceso de piso bajo. Pensado para servicios regionales de gran capacidad.'],
  ['r599','S-599','regional','ib','diesel',160,187,4.6,'',2008,'Automotor diésel de tres coches. Comunicaciones regionales en líneas sin electrificar.'],
  ['s594','S-594 TRD','regional','ib','diesel',160,126,3.8,'',1997,'Unidad diésel de dos coches para trayectos interurbanos con menos demanda.'],
  ['r592','S-592 Camello','regional','ib','diesel',120,220,1.8,'',1981,'Tres coches y un coste de compra reducido a cambio de más mantenimiento y menor velocidad.'],
  ['r465','S-465 Civia','local','ib','electric',120,277,5.1,'3kv',2004,'Cinco coches articulados. Las puertas anchas y la aceleración permiten paradas muy próximas.'],
  ['s446','S-446','local','ib','electric',100,240,3.4,'3kv',1989,'Unidad de tres coches para trayectos urbanos cortos con gran rotación.'],
  ['s450','S-450 Doble piso','local','ib','electric',140,1008,8.7,'3kv',1993,'Seis coches de dos pisos. Ofrece muchas plazas en ejes metropolitanos saturados.'],
  ['s452','S-452 Gran capacidad','local','ib','electric',140,250,10.6,'3kv',2027,'Tren de gran capacidad con coches de dos alturas. Entrada en flota y configuración simuladas.'],
  ['s440','S-440','regional','ib','electric',140,244,1.7,'3kv',1974,'Unidad histórica de tres coches que admite una segunda vida con una gran revisión.'],
  ['s2400','S-2400 Apolo','narrow','met','diesel',80,101,2.1,'',1983,'Automotor diésel para la red de vía estrecha. Puede circular bajo catenaria.'],
  ['s2700','S-2700','narrow','met','diesel',120,90,3.1,'',2009,'Dos coches, ancho de un metro y tracción diésel para los servicios de la cornisa.'],
  ['s3600','S-3600','narrow','met','electric',100,99,3.8,'other',2000,'Unidad eléctrica de vía métrica. Exige electrificación compatible en toda la ruta.'],
  ['s253','S-253 TRAXX','freight','ib','electric',140,0,5.25,'3kv',2008,'Locomotora Bo′Bo′ de 5.400 kW y doce plataformas Sgnss de 60 pies. Requiere 3 kV. En los ramales de puerto sin catenaria contrata maniobras de último kilómetro.'],
  ['s333','S-333.3 Prima','freight','ib','diesel',120,0,3.8,'',2002,'Locomotora diésel Co′Co′ con doce plataformas Sgnss. Puede enlazar puertos y centros de carga a través de líneas sin catenaria.'],
  ['av2030','AV 2030 · Concepto','ave','std','electric',350,540,36,'25kv',2030,'Prototipo ficticio de nueva generación disponible a partir de 2030 en la simulación.']
];
// Configuración elegida para cada unidad. Las plazas de pie solo se
// aplican a servicios metropolitanos y a las unidades de vía métrica.
// Fuentes y diferencias entre lotes en docs/AFOROS-8.md.
const metropolitan={r465:997,s446:759,s450:1844,s452:927,s2400:350,s2700:90,s3600:244};
export const MODELS=types.map(([id,name,family,gauge,power,speed,seats,price,v,year,description])=>{
  const voltages=v?v.split(' '):[];
  const photo=({av2030:'future',etr1000:'etr1000',euroduplex:'euroduplex',s106f:'106',s106v:'106'})[id]||id.slice(1);
  const local=['local','narrow'].includes(family);
  const energy=power==='diesel'?1.44:power==='hybrid'?1.23:.86;
  const old=year<1998;
  const lead=MODEL[id]?.lead||Math.ceil(price**.5*1.95);
  // Longitud de la composición completa también usada en el visor 3D.
  const length=({av2030:200,r465:98.05,r592:70.214,r599:75.93,s100:200.15,s103:200.32,s104:107.1,
    s106f:201.8,s106v:201.8,s106avlo:201.8,s112:200.244,etr1000:202,euroduplex:200.19,s114:107.9,s120:106.96,s130:180,
    s2400:51.246,s253:255.78,s2700:35,s333:259.21,s334:190.46,s3600:34.8,s440:80.164,
    s446:75.993,s449:98.06,s450:159.4,s452:100,s594:47.348,s730:186})[id]||200;
  const capacity=metropolitan[id]??seats;
  const freight=family==='freight';
  return {id,name,family,gauge,power,speed,seats,capacity,freight,teu:freight?36:0,standing:capacity-seats,price,voltages,year,description,photo,local,energy,old,lead,length};
});
export const STOCK=Object.fromEntries(MODELS.map(m=>[m.id,m]));
export const traction=m=>m.power==='diesel'?'Diésel':(m.power==='hybrid'?'Híbrido · ':'')+m.voltages.map(powerName).join(' / ');
export const trainName=(model,date)=>familyName(model.family,date)+' · '+model.name;
export const trainColor=(model,date)=>FAMILIES[model.family]?.[newBrand(date)?'renew':'color']||'#516879';
export const productName=(model,date)=>familyName(model.family,date);
export function colorFor(id,date){
  if(MARCAS[id])return MARCAS[id].color;
  const m=STOCK[id];
  return m?trainColor(m,date):'#594c88';
}
export function fromSchedule(row,catalogue){
  const l=row.product;
  if(row.bus)return 'bus';
  if(row.rival)return row.rival;
  if(l==='AVLO')return 's106avlo';
  if(l==='AVE Euromed')return 's106v';
  if(l.startsWith('AVANT'))return +row.number%2?'s104':'s114';
  if(l==='Intercity'){
    return /Cartagena|Galicia|Extremadura|Badajoz|Lugo|Almería|Ferrol|Algeciras/.test(row.from.name+row.to.name)?'s730':+row.number%2?'s130':'s120';
  }
  if(l==='AVE'){
    return /Vigo|Coruña|Asturias|Oviedo|Gijón/.test(row.from.name+row.to.name)?'s106v':['s103','s112','s106f','s100'][Number.parseInt(row.number,10)%4]||'s103';
  }
  const link=catalogue.segment(row.calls[0],row.calls[4],row.kind);
  if(link?.g==='met')return link.e==='no'?'s2700':'s3600';
  if(row.local)return +row.number%7===1?'s446':'r465';
  return link?.e==='no'?'r599':'s449';
}
export function rowProduct(row,date){
  if(row.bus)return 'Autobús';
  if(row.rival)return MARCAS[row.rival].nombre;
  if(row.local)return row.product;
  if(row.product==='AVE Euromed')return newBrand(date)?(date<'2027-07-01'?'AVE Euromed':'AVE'):'Euromed';
  if(row.product==='AVLO')return 'Avlo';
  if(row.product.startsWith('AVANT'))return row.product.replace('AVANT','Avant');
  if(row.product==='Regional'&&!newBrand(date))return 'Media Distancia';
  if(row.product==='Intercity'&&!newBrand(date))return 'Alvia';
  return row.product;
}
export function fareFor(model,km){
  const rate=FAMILIES[model.family].fare;
  if(model.freight)return Math.round(km*rate+48);
  const fare=rate*km+Math.max(1.3,model.speed*.016);
  return Math.round(clamp(fare,1.4,model.local?12:145)*10)/10;
}
export const palette=['#d84535','#076c90','#722c69','#078568','#9a4f19','#2456ae','#dc4167','#7053b1','#bf8808','#385958','#cb5928','#88354b'];
