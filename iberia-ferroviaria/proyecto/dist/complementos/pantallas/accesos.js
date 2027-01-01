// Lo que los paneles reales de cada estación dicen de un tren: la puerta del vestíbulo por la que
// se entra («A», «B·C», «Planta primera») y la vía, que según la estación se sabe desde el principio,
// se anuncia como un grupo («1 - 6», «11 · 12») o no sale hasta que se confirma.
// Comprobado en los datos de los paneles de sesenta estaciones el 1 de enero de 2027.
import {lineaDe} from './adif.js';
const ALTA=/^(ave|avant|avlo|avmi|ouigo|ouioui|iryo|yair|euromed|intercity|alvia|talgo|trenhotel)/i,LOCAL=/cercan|rodali|retardi/i;
const LEVANTE=/murcia|alicante|alacant|castell|val[eè]ncia|orihuela|el(che|x)\b|albacete|cuenca|pamplona|iru[nñ]|logro|badajoz/i;
const ident=l=>String(l?.id??l??'');
export const esLocal=r=>r.type==='cer'||!!r.local||LOCAL.test(r.product||'')||!!lineaDe(r);
const nVia=r=>Number.parseInt(r.platform??r.track?.n);
const PUERTA={
  '71801':r=>ALTA.test(r.product||'')&&!(nVia(r)>6)?'A':'',
  '17000':r=>!esLocal(r)&&ALTA.test(r.product||'')?'A':'B·C',
  '60000':(r,llega)=>esLocal(r)||!ALTA.test(r.product||'')?'':/^(avant|ouigo|ouioui)/i.test(r.product)||!/^(iryo|yair)/i.test(r.product)&&LEVANTE.test((llega?r.origin||r.origen:r.destination)||'')?'Planta baja':'Planta primera',
  '51003':r=>esLocal(r)||!ALTA.test(r.product||'')?'C':''
};
export const variosAccesos=l=>ident(l) in PUERTA;
export const accesoDe=(l,r,llega=false)=>r&&PUERTA[ident(l)]?.(r,llega)||'';

// Estaciones que callan la vía hasta poco antes: todas las salidas o solo las que no son de cercanías.
const CALLA={'60000':1,'03216':1,'65000':1,'60911':1,'61200':1,'98305':1,'18000':1,'22100':1,'50500':2,'51003':2,'54413':2};
const escrito=([a,b])=>b-a===1?a+' · '+b:a+' - '+b;
const CHAMARTIN={C1:[[9,13]],C2:[[6,9]],C3:[[1,6]],C4:[[2,3],[4,5]],C7:[[10,11],[6,9]],C8:[[6,9],[10,11]],C10:[[6,9]]};
const GRUPO={
  '71801':(r,v)=>v<7?[[1,6]]:[[7,8],[9,10],[11,12],[13,14]],
  '17000':r=>!esLocal(r)&&ALTA.test(r.product||'')?[]:[...CHAMARTIN[lineaDe(r)?.k]||[],[1,6],[6,13],[1,13]]
};
// `f`: minutos que faltan. {texto, previa}: en verde los grupos previstos, en blanco la vía confirmada.
export function viaDe(l,r,f){
  const s=String(r.platform??''),v=nVia(r),id=ident(l),loc=esLocal(r);
  if(!s)return null;
  if(f<=(loc?12:25)||!(id in GRUPO)&&!(CALLA[id]===1||CALLA[id]===2&&!loc))return {texto:s,previa:false};
  const g=GRUPO[id]?.(r,v).find(q=>v>=q[0]&&v<=q[1]);
  return g?{texto:escrito(g),previa:true}:null;
}
