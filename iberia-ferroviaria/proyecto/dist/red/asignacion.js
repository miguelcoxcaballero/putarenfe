// Qué tren hace cada ruta. El calendario publicado solo da el producto y el número; la serie
// sale del núcleo, de la relación y de la vía que pisa: ancho y catenaria mandan siempre.
// Donde la flota real no tiene modelo propio se usa su pariente de carrocería:
// 447 con el 446, 448 y 470 con el 440, 598 con el 599, 596 con el 594 y 121 con el 120.
import {getGeometry} from './catalogo.js';
export const enCatalunya=s=>s.lon>.42&&s.lat>40.55&&s.lat<42.6;
const cerca=(s,lon,lat,r=.9)=>Math.abs(s.lon-lon)<r*1.3&&Math.abs(s.lat-lat)<r;
const NUCLEOS=[
  ['madrid',-3.7,40.4,.75],['valencia',-.45,39.4,.95],['murcia',-.9,38,.7],['malaga',-4.55,36.7,.4],
  ['sevilla',-5.9,37.4,.5],['cadiz',-6.2,36.6,.4],['asturias',-5.9,43.35,.5],['santander',-3.95,43.3,.42],
  ['bilbao',-3.05,43.2,.35],['donostia',-2.05,43.2,.35],['zaragoza',-.95,41.7,.4]
];
export const nucleoDe=s=>enCatalunya(s)?'catalunya':NUCLEOS.find(([,x,y,r])=>cerca(s,x,y,r))?.[0]||'';

const vias=new WeakMap();
// Resumen de la vía de un recorrido: parte sin catenaria y anchos que pisa.
export function viaDe(row,cat){
  let v=vias.get(row);if(v)return v;
  let km=0,no=0,met=0,ib=0,std=0;const c=row.calls;
  for(let j=0;j+4<c.length;j+=4){
    const e=cat.segment(c[j],c[j+4],row.kind);if(!e||e.sameSite)continue;
    const d=e.km||1;km+=d;if(e.e==='no')no+=d;
    if(e.g==='met')met+=d;else if(e.g==='ib')ib+=d;else if(e.g==='std')std+=d;
  }
  km||=1;v={km,diesel:no/km,met:met/km>.5,iberica:ib/km>.03,internacional:std/km>.03};
  // Un enlace suelto sin catenaria en el mapa no convierte en diésel una línea electrificada.
  v.sinCatenaria=v.diesel>.1;vias.set(row,v);return v;
}
const turno=(row,n)=>(Number.parseInt(row.number,10)||0)%n;
const entre=(row,a,b)=>a.test(row.from.name)&&b.test(row.to.name)||a.test(row.to.name)&&b.test(row.from.name);
const toca=(row,a)=>a.test(row.from.name)||a.test(row.to.name);
const pasa=(row,cat,a)=>{for(let j=0;j<row.calls.length;j+=4)if(a.test(cat.byIndex[row.calls[j]].name))return true;return false};

function cercanias(row,cat,v,fecha){
  const l=row.product,n=/^R/.test(l)?'catalunya':nucleoDe(row.from)||nucleoDe(row.to);
  if(v.sinCatenaria)return 'r592';
  switch(n){
    // Los de gran capacidad se estrenaron en la C7 el 31 de agosto de 2026.
    case 'madrid':
      if(l==='C7'&&fecha>='2026-08-31'&&turno(row,5)<2)return 's452';
      if(l==='C5')return turno(row,5)<3?'s446':'r465';
      if(/^C(8|10)/.test(l)||l==='C3')return turno(row,6)<2?'s450':l==='C3'?'r465':'s446';
      return /^C[27]/.test(l)&&turno(row,5)===1?'s446':'r465';
    case 'catalunya':
      if(/^R2/.test(l))return turno(row,3)===0?'s450':turno(row,3)===1?'r465':'s446';
      if(/^R[14]$/.test(l))return turno(row,2)?'r465':'s446';
      // R3, R7, R8, R11 y las de Girona van con 447.
      if(/^(R[378]|R11|RG\d)$/.test(l))return 's446';
      return turno(row,4)===1?'s449':'s440';
    case 'valencia':return turno(row,2)?'r465':'s446';
    case 'bilbao':case 'donostia':case 'santander':return 's446';
    default:return 'r465';
  }
}
function regional(row,cat,v){
  const cata=enCatalunya(row.from)&&enCatalunya(row.to);
  if(v.sinCatenaria){
    if(toca(row,/^(Alcoi|Alicante)/)&&!toca(row,/Ciudad Real/))return 'r592';
    if(entre(row,/Vigo|Santiago|Vilagarc/,/Coruña|Santiago|Vilagarc|Vigo/))return 'r599';
    // El TRD: Ferrol, Lugo, Monforte, Sanabria, Soria, Canfranc y Teruel.
    if(toca(row,/Ferrol|Lugo|Monforte|Carballi|Sanabria|Soria|Canfranc|Ferreruela|Encinacorba|Teruel|Villarreal de Huerva/)&&!toca(row,/Val[eè]ncia-/))return 's594';
    if(entre(row,/Ourense/,/Santiago|Coruña/))return 's594';
    return 'r599';
  }
  if(entre(row,/Vigo|Santiago|Vilagarc/,/Coruña|Santiago|Vilagarc/))return 'r599';
  if(cata)return toca(row,/Portbou|Figueres|Girona|Cerb/)?'s446':turno(row,4)===1?'s449':'s440';
  // Andalucía, el eje gallego del Miño y Madrid a Jaén llevan el 449.
  if(toca(row,/Cádiz|Sevilla|Huelva|Jaén|Córdoba|Palma del Río|Villa del Río|Villarrubia|Alcolea|Linares|Vigo|Ponferrada/))return 's449';
  return 's440';
}
function avant(row,cat,v){
  if(v.iberica||/EXP/.test(row.product))return 's120';
  if(toca(row,/Valladolid|Segovia/))return turno(row,3)?'s114':'s120';
  if(entre(row,/Toledo/,/Madrid/))return turno(row,2)?'s104':'s114';
  return 's104';
}
function ave(row,cat,v){
  if(v.iberica||toca(row,/Vigo|Coruña|Santiago|Ourense|Gij[oó]n|Oviedo|Avil/))return 's106v';
  if(toca(row,/Lyon|Marseille|Perpignan/))return 's100';
  if(pasa(row,cat,/^Barcelona-Sants|^Figueres-Vilafant|^Lleida/))return 's103';
  if(entre(row,/Madrid/,/Sevilla/))return turno(row,4)===0?'s112':'s100';
  if(toca(row,/Málaga|Granada/))return turno(row,4)===0?'s112':'s103';
  if(entre(row,/Madrid/,/Val[eè]ncia|Requena|Castell/))return turno(row,3)===0?'s106f':'s112';
  if(toca(row,/Calatayud|Zaragoza/))return 's103';
  return 's112';
}
function intercity(row,cat,v){
  if(entre(row,/Vigo/,/Porto/))return 'r592';
  if(v.sinCatenaria||toca(row,/Badajoz|Cartagena|Lorca|Lugo|Almería|Algeciras|Ronda|Ferrol/))return 's730';
  if(toca(row,/Cádiz|Huelva|Santander|Gij[oó]n|Avil[eé]s|Vigo|Ourense|León|Ponferrada/))return 's130';
  if(entre(row,/Madrid/,/Ourense|Santiago|Coruña|Vigo/))return 's730';
  if(pasa(row,cat,/^València|^Valencia/)&&toca(row,/Barcelona/))return 's130';
  return 's120';
}
export function serieDe(row,cat,fecha=''){
  const v=viaDe(row,cat),l=row.product;
  if(v.met)return v.diesel>.1?(v.km>60||turno(row,2)?'s2700':'s2400'):'s3600';
  if(l==='AVLO')return v.iberica||toca(row,/Gij[oó]n|Avil|Vigo|Coruña/)?'s106v':'s106avlo';
  if(l==='AVE Euromed')return 's130';
  if(l.startsWith('AVANT'))return avant(row,cat,v);
  if(l==='AVE')return ave(row,cat,v);
  if(l==='Intercity'||l==='CHARTER')return intercity(row,cat,v);
  return row.local?cercanias(row,cat,v,fecha):regional(row,cat,v);
}

// Una línea propia de Cercanías que no sale de Cataluña también viste de Retardies.
const zonas=new WeakMap();
export function retardies(plan,model){
  if(model?.family!=='local'||!plan?.segments?.length)return false;
  if(!zonas.has(plan))zonas.set(plan,plan.segments.every(({edge})=>{
    const p=getGeometry(edge);if(!p?.length)return false;
    return [p[0],p.at(-1)].every(q=>enCatalunya({lon:q[0],lat:q[1]}));
  }));
  return zonas.get(plan);
}
