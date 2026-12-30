// A draft is never part of the save. The preview and the commit use the same
// pathfinder, rolling-stock constraints and accounts as the existing network.
import * as E from './engine.js';
import * as I from './infra.js';
import {makeRoute, defaultFare, potentialDemand} from './network.js';
import {CITY, CITIES, MODEL} from './data.js';

export const COLORS = ['#087f73','#bf3453','#3662bd','#aa6212','#8244ad','#097aab','#477d32','#db4b14'];
export const MAX_STOPS = 10;
const cities = new Set(CITIES.map(c=>c.id));
const sequence = ids=>ids.join('/');
const sameStops = (a,b)=>sequence(a)===sequence(b)||sequence(a)===sequence([...b].reverse());
export function draftFor(s, id='', via=[]) {
  const old = id && s.routes.find(r=>r.id===id && r.designed);
  return old ? {id,via:[...old.via],name:old.name,color:old.color,first:old.first,last:old.last,
    frequency:old.frequency,fare:old.fare,fleet:old.fleet||''}
    : {id:'',via:[...via],name:'',color:COLORS[s.routes.filter(r=>r.designed).length%COLORS.length],
       first:390,last:1230,frequency:3,fare:null,fleet:''};
}
export function preview(s,d) {
  const old = d.id ? s.routes.find(r=>r.id===d.id&&r.designed) : null;
  if (d.id&&!old) throw Error('No se ha encontrado esa línea.');
  if (!Array.isArray(d.via)||d.via.length<2||d.via.length>MAX_STOPS||new Set(d.via).size!==d.via.length||!d.via.every(c=>cities.has(c))) {
    throw Error('Marca entre dos y diez ciudades diferentes.');
  }
  const via=[...d.via], ends=[via[0],via.at(-1)];
  const id=old?.id||'svc-'+s.nextId;
  const name=d.name.trim()||ends.map(c=>CITY[c].name).join(' — ');
  const route=makeRoute(id,ends,via,'new',{custom:true,designed:true,color:d.color,name,first:d.first,last:d.last,
    frequency:d.frequency,level:old?.level||0});
  const lots = s.fleet.filter(f=>f.qty>0&&!MODEL[f.model]?.road).map(f=>{
    const m=MODEL[f.model],path=E.routeCheck(s,route,m);
    const free=E.available(s,f,id),units=E.requiredUnits(s,route,m,route.frequency);
    return {f,m,path,free,units,ok:path.ok&&free>=units&&f.condition>=30};
  }).sort((a,b)=>Number(b.ok)-Number(a.ok)||Number(b.path.ok)-Number(a.path.ok)||a.path.minutes-b.path.minutes||b.m.seats-a.m.seats);
  const lot=lots.find(x=>x.f.id===d.fleet)||lots[0];
  if(!lot)throw Error('Necesitas trenes. Puedes adquirirlos en Trenes Pop.');
  const {f,m,path,free,units}=lot;
  route.km=path.km||route.km;
  // Intermediate cities generate local journeys. A second service between
  // the same endpoints competes with the first one in E.metrics.
  route.demand=Math.max(18000, Math.round(potentialDemand(...ends)+via.slice(1,-1).reduce((sum,c,i)=>
    sum+Math.min(24000,potentialDemand(via[i],c)*.2),0)));
  route.fare=d.fare??Math.min(145,defaultFare(route.km,m.family==='AVE'?'av':'alvia'));
  const cost=old?.active?0:4;
  const minutes=path.minutes+2*(via.length-2);
  let reason='';
  if(s.ended)reason='El mandato ha terminado.';
  else if(s.ops?.phase==='running')reason='Termina la jornada para cambiar el horario.';
  else if(!old&&s.routes.filter(r=>r.custom).length>=40)reason='Has alcanzado el máximo de 40 líneas propias.';
  else if(s.routes.some(r=>r.designed&&id!==r.id&&sameStops(r.via,via)))reason='Ya existe una línea propia con esas mismas paradas.';
  else if(!COLORS.includes(d.color)||name.length>54||/[<>\x00-\x1f]/.test(name))reason='Revisa el color y el nombre (máximo 54 caracteres).';
  else if(!Number.isInteger(d.frequency)||d.frequency<1||d.frequency>12)reason='Elige de 1 a 12 salidas por sentido.';
  else if(![d.first,d.last].every(v=>Number.isInteger(v)&&v>=240&&v<=1439)||
    (d.frequency>1&&d.last-d.first<(d.frequency-1)*15))reason='Entre las 04:00 y las 23:59, deja al menos 15 min entre salidas.';
  else if(!Number.isFinite(route.fare)||route.fare<1.5||route.fare>150)reason='El billete debe costar entre 1,50 y 150 €.';
  else if(!path.ok)reason=I.faultText(s,I.keyFault(s,path.faults)||path.faults[0])+'.';
  else if(f.condition<30)reason='Este lote necesita pasar por el taller.';
  else if(units>free)reason='Necesitas '+units+' trenes y tienes '+free+' libres. Amplía la franja, reduce salidas o cambia de lote.';
  else if(s.cash<cost)reason='Faltan fondos para abrir la línea (4 M€).';
  const forecast=path.ok&&Number.isFinite(route.fare)?E.metrics(s,route,{active:true,fleet:f.id,units}):null;
  return {route,old,lots,lot,minutes,forecast,cost,reason};
}
export function commit(s,d) {
  const {route,old,lot,reason}=preview(s,d);
  if(reason)throw Error(reason);
  // configureRoute records expenses, activity and political consequences once.
  // Keep the original object intact until all preconditions have passed.
  const index=old?s.routes.indexOf(old):s.routes.length;
  if(old)Object.assign(route,{active:old.active,fleet:old.fleet,units:old.units});
  s.routes[index]=route;
  try {
    E.configureRoute(s,route.id,lot.f.id,route.frequency,route.fare);
  } catch(error) {
    if(old)s.routes[index]=old;else s.routes.pop();
    throw error;
  }
  if(!old)s.nextId++;
  E.log(s,old?'Línea actualizada':'Línea creada',route.name+' · '+route.via.map(c=>CITY[c].name).join(' → '));
  return route;
}
