// Expediciones que no han llegado al cambiar de día. Se guardan los tiempos y
// los identificadores de las vías, nunca los vértices de la cartografía.
// Una apertura o un cambio de material no debe desviar a un tren en marcha.
import {daysBetween} from './catalogo.js';
import {STOCK} from './material.js';

export function rememberNight(s,slot){
  if(slot.arrival+slot.delay<1440)return;
  const {service:l,...entry}=slot;
  const key=l.id+'.'+s.date;
  let group=s.transit[key];
  if(!group){
    const {plan,stats,id,name,color,stations,model,freight,cargo,explicit,first,last,out,back,offset,count}=l;
    const compact={...plan,segments:plan.segments.map(z=>({...z,edge:z.edge.id}))};
    const {passengers,trips,capacity,loads,teu,tonnes}=stats;
    const service={id,name,color,stations,model,freight,cargo,explicit,first,last,out,back,offset,count,plan:compact,
      stats:{passengers,trips,capacity,loads,teu,tonnes,freight}};
    group=s.transit[key]={day:s.date,service,slots:[]};
  }
  group.slots.push(entry);
}
export function restoreNights(sim){
  const {s,net}=sim;
  sim.nights=[];
  sim.byNight=new Map();
  for(const [key,record] of Object.entries(s.transit)){
    const {day,service:l,slots}=record;
    if(day>=s.date)continue;
    const age=daysBetween(day,s.date)*1440;
    const running=slots.filter(t=>t.arrival+t.delay>=age);
    if(!running.length){delete s.transit[key];continue}
    const segments=l.plan.segments.map(z=>({...z,edge:net.byId.get(z.edge)}));
    if(segments.some(z=>!z.edge))continue;
    const service={...l,plan:{...l.plan,segments}};
    for(const entry of running){
      const late={...entry,id:entry.id+'.'+day,service,day,age};
      sim.nights.push(late);
      sim.byNight.set(late.id,late);
    }
  }
}
export function checkNights(s,check,finite,safeId){
  if(!s.transit)return;
  check(typeof s.transit==='object'&&!Array.isArray(s.transit));
  for(const [key,{service:l,day,slots}] of Object.entries(s.transit)){
    check(safeId(key)&&safeId(l.id)&&Object.hasOwn(STOCK,l.model)&&/^\d{4}-\d\d-\d\d$/.test(day)&&day<=s.date);
    check(Array.isArray(slots)&&slots.length<=128);
    check(Array.isArray(l.plan?.segments)&&Array.isArray(l.plan.stops)&&l.plan.stops.length>=2&&l.plan.stops.length<=22);
    check(l.plan.segments.every(z=>safeId(z.edge)&&finite(z.arrive)&&finite(z.depart)));
    for(const t of slots)check(safeId(t.id)&&finite(t.start,0,1439)&&finite(t.index,0,63)&&finite(t.arrival)&&finite(t.delay));
  }
}
