import {referenceDay,addDays,shortName,getGeometry} from './catalogo.js';
import {project,coordinates,clamp} from './geo.js';
import {departuresOf,departureNo,duty,timetableFor,runs} from './operaciones.js';
import {fromSchedule,rowProduct,colorFor,STOCK,productName,newBrand} from './material.js';
import {followPlan} from './red.js';
import {clock,initial,date} from './ui.js';

function inView(c,point){
  return !c||point&&c.onMap(c.screen(point),35);
}
const behind=iso=>addDays(iso,-1);
export function callRows(cat,row){
  const calls=[];
  for(let i=0;i<row.calls.length;i+=4){
    const c=row.calls,stop=cat.byIndex[c[i]];
    calls.push({id:stop.id,node:stop,arrival:c[i+1],departure:c[i+2],pick:!(c[i+3]&1),drop:!(c[i+3]&2),
      edge:i<c.length-4&&!row.bus?cat.segment(c[i],c[i+4],row.kind):null,offset:i});
  }
  return calls;
}
export function journeyPaths(cat,row){
  const lines=callRows(cat,row);
  return lines.flatMap(call=>call.edge?[getGeometry(call.edge)]:[]);
}
export function publishedDepartures(cat,id,day,minute,limit=60){
  const reference=referenceDay(day),duration=cat.day(reference);
  const items=[];
  for(const period of [0,1]){
    const table=period?referenceDay(addDays(day,1)):reference;
    const calls=cat.departures(id,table,{from:period?0:Math.max(0,minute-28),limit:limit+3});
    for(const entry of calls){
      const row=entry.row;
      if(row.bus)continue;
      const model=fromSchedule(row,cat);
      items.push({id:row.id,number:row.number,model,product:rowProduct(row,day),dep:entry.minute+period*1440,
        arrival:row.calls[entry.j+1]+period*1440,destination:shortName(row.to.name),station:entry.station.id,
        line:row.local?row.product:'',origin:shortName(row.from.name),local:!!row.local,reference:duration.date,delay:0});
      if(items.length>=limit)break;
    }
    if(items.length>=limit)break;
  }
  return items;
}
// Asignación por tramo. Los billetes de un viaje incluyen viajeros que ya
// se han bajado, de modo que no se pueden dividir directamente por el aforo.
// Se conserva la demanda diaria de cada tramo y la variación de su expedición.
export function tripLoad(service,slot,leg){
  const q=service?.stats;
  if(!q||!q.trips||!q.capacity||!q.loads.length)return {onboard:0,occupancy:0};
  const i=clamp(leg,0,q.loads.length-1);
  const factor=slot&&q.passengers?slot.passengers*q.trips/q.passengers:1;
  const capacity=Math.max(1,Math.round(q.capacity/q.trips));
  const onboard=clamp(Math.round(q.loads[i]/q.trips*factor),0,capacity);
  return {onboard,occupancy:onboard/capacity};
}
export function serviceDepartures(sim,id,from=0,limit=160,withTomorrow=false){
  const {s,cat}=sim;
  const ids=new Set(cat.options(id,s)),list=[];
  for(const dayOffset of withTomorrow?[-1,0,1]:[-1,0]){
    const day=addDays(s.date,dayOffset);
    for(const service of sim.ops.list){
      if(!service.plan.ok||service.blocked||service.paused||!runs(day,service.days))continue;
      for(const back of [false,true]){
        const calls=timetableFor(service,back);
        for(let i=0;i<calls.length-1;i++){
          const call=calls[i];
          if(!ids.has(call.id))continue;
          const destination=cat.name(calls.at(-1).requested,s);
          const slots=departuresOf(service,back);
          for(let index=0;index<slots.length;index++){
            const start=slots[index]+dayOffset*1440;
            const dep=start+call.departure;
            if(dep<from||!withTomorrow&&dep>=1440)continue;
            const id=service.id+(back?'.v.':'.i.')+index;
            const number=departureNo(service,back,index);
            const slot=dayOffset?null:sim.byDuty.get(id);
            const load=tripLoad(service,slot,back?calls.length-2-i:i);
            list.push({id,number,...load,product:productName(STOCK[service.model],day),model:service.model,
              dep,arrival:start+call.arrival,station:call.id,delay:slot?.delay||0,
              destination,origin:cat.name(calls[0].requested,s),line:service.name,local:!!STOCK[service.model]?.local,service:service.id,day,ref:false});
          }
        }
      }
    }
  }
  return list.sort((a,b)=>a.dep-b.dep).slice(0,limit);
}
const replaceCalls=n=>n.map(a=>({...a,dep:Math.max(0,a.dep)}));
export function board(cat,sim,station,day,minute,which='auto'){
  const own=sim&&which!=='real'?serviceDepartures(sim,station,Math.max(0,Math.floor(minute)-20),62,true):[];
  if(which==='own'||which==='auto'&&own.some(t=>t.dep>=minute&&t.dep<=minute+156)){
    return {departures:replaceCalls(own),source:'simulated'};
  }
  const departures=publishedDepartures(cat,station,day,minute,62);
  return {departures,source:'scheduled',reference:cat.feed.dates[referenceDay(day)]};
}
export function trainDuty(sim,id){
  const match=/^(L\d+)\.([iv])\.(\d+)$/.exec(id);
  if(!match)return null;
  const l=sim.service(match[1]);
  if(!l?.plan?.ok)return null;
  const out=match[2]==='i',index=Number(match[3]);
  if(index>=departuresOf(l,!out).length)return null;
  const slot=sim.byDuty.get(id);
  const task=duty(l,out,index,sim.s.date,slot?.delay||0);
  for(let i=0;i<task.calls.length;i++){
    const final=i===task.calls.length-1;
    Object.assign(task.calls[i],final?{onboard:0,occupancy:0}:tripLoad(l,slot,out?i:task.calls.length-2-i));
  }
  return {...task,weather:slot?.weather};
}
function movingOwn(entry,day,minute,selected=false){
  const {service,start,back,id,index,delay}=entry,model=STOCK[service.model];
  const elapsed=minute-start-delay;
  if((elapsed<0||elapsed>service.plan.minutes)&&!selected)return null;
  const position=followPlan(service.plan,clamp(elapsed,0,service.plan.minutes),back);
  if(!position)return null;
  const number=departureNo(service,back,index),product=productName(model,day);
  const waiting=elapsed<0||elapsed>service.plan.minutes;
  const load=waiting?{onboard:0,occupancy:0}:tripLoad(service,entry,position.stop);
  return {id,selected,position,number,...load,label:product+' '+number,service,model:model.id,meters:model.length,
    local:model.local,intercity:['regional','intercity'].includes(model.family),color:service.color,day,date:day,entry,
    product,ref:false,elapsed,waiting};
}
const buildBuckets=(cat,d)=>{
  const table=cat.day(d),buckets=Array.from({length:178},()=>[]);
  for(const row of table.rows){
    if(row.bus)continue;
    for(let i=Math.floor(row.dep/10);i<=Math.floor(row.arr/10)&&i<buckets.length;i++)buckets[i]?.push(row);
  }
  return buckets;
};
export class Traffic{
  constructor(sim){
    this.sim=sim;this.cat=sim.cat;this.tables={};this.active=new Map();this.version=-1;
  }
  unit(id,t=this.sim.s.minute){
    if(!id)return null;
    const day=this.sim.s.date;
    const row=this.cat.journey(id);
    if(row&&row.bus)return null;
    if(row)return this.realUnit(row,day,t,true);
    const entry=this.sim.byDuty.get(id);
    if(!entry)return null;
    const overnight=entry.arrival+entry.delay>=1440&&t<entry.arrival+entry.delay-1440;
    return movingOwn(entry,day,t+(overnight?1440:0),true);
  }
  realUnit(row,day,t,selected=false){
    if(row.bus)return null;
    if(row.arr>=1440&&t<row.arr-1440)t+=1440;
    const position=this.cat.position(row,selected?clamp(t,row.dep,row.arr):t);
    if(!position)return null;
    const product=rowProduct(row,day),id=row.id,model=fromSchedule(row,this.cat),m=STOCK[model];
    return {id,selected,number:row.number,label:product+' '+row.number,product,ref:true,row,position,
      color:colorFor(model,day),model,meters:m?.length,local:!!row.local,
      intercity:['regional','intercity'].includes(m?.family),date:day,elapsed:t-row.dep,waiting:t<row.dep||t>row.arr};
  }
  visible(cam,{select=null,reference=true,day=null,limit=180,minute=null,service=null}={}){
    const {sim,cat}=this,s=sim.s,t=minute??s.minute;
    const units=[],chosen=select?this.unit(select,t):null;
    const playerDay=s.date;
    if(day==null){
      for(const entry of sim.today){
        if(entry.id===select||service&&entry.service.id!==service)continue;
        if(t<entry.start+entry.delay||t>entry.arrival+entry.delay)continue;
        const u=movingOwn(entry,playerDay,t);
        if(u&&inView(cam,u.position.point))units.push(u);
      }
      if(t<400){
        if(this.version!==sim.dayVer){
          this.version=sim.dayVer;this.prev=[];
          const earlier=behind(s.date);
          for(const l of sim.ops.list){
            if(l.paused||l.blocked||!l.plan.ok||!runs(earlier,l.days))continue;
            for(const back of [false,true])departuresOf(l,back).forEach((start,index)=>{
              if(start+l.plan.minutes>=1440)this.prev.push({id:l.id+(back?'.v.':'.i.')+index,service:l,start,index,back,delay:0});
            });
          }
        }
        for(const entry of this.prev){
          if(entry.id===select||service&&entry.service.id!==service)continue;
          const u=movingOwn(entry,playerDay,t+1440);
          if(u&&inView(cam,u.position.point))units.push(u);
        }
      }
    }
    if(reference||day!=null){
      const d=day??referenceDay(s.date),date0=day==null?playerDay:cat.feed.dates[d];
      const past=day??referenceDay(behind(playerDay));
      const tables=[[d,t],...(t<300?[[past,t+1440]]:[])];
      const seen=new Set(),near=cam?.scale>2;
      for(const [which,clock] of tables){
        this.tables[which]??=buildBuckets(cat,which);
        const bucket=this.tables[which][Math.floor(clock/10)]||[];
        for(const row of bucket){
          if(row.id===select||clock<row.dep||clock>row.arr||units.length>=limit)continue;
          if(day==null&&!near&&row.local)continue;
          const k=row.number+'/'+row.product+'/'+row.dep+'/'+row.from.id;
          if(seen.has(k))continue;
          const u=this.realUnit(row,date0,clock);
          if(u&&inView(cam,u.position.point)){
            seen.add(k);units.push(u);
          }
        }
      }
    }
    if(chosen)units.push(chosen);
    this.active=new Map(units.map(r=>[r.id,r]));
    return units;
  }
}
