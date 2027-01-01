import {sentidos,sentidosPropios,trenesDePaso} from './sentidos.js';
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
// Paradas que quedan (o las ya hechas, en llegadas), como en los tablones de estación.
function publishedStops(cat,c,j,offset,showArrivals){
  const stops=[];
  for(let i=showArrivals?4:j+4;i<(showArrivals?j:c.length-4);i+=4)
    if((c[i+3]&3)!==3)stops.push({n:shortName(cat.byIndex[c[i]].name),t:c[i+1]+offset});
  return {stops,fin:c[c.length-3]+offset};
}
// Una parada puede tener dos horas diferentes y autorizar solo la bajada.
// Se mantiene el identificador de expedición en los dos tablones. En GTFS,
// 24:xx pertenece al servicio del día anterior, aunque ya haya cambiado la fecha.
function publishedCalls(cat,id,day,minute,limit,showArrivals){
  const items=[],event=showArrivals?'arrival':'dep',earliest=Math.floor(minute)-28;
  for(const period of [-1,0,1]){
    const offset=period*1440;
    if(earliest-offset>=2000)continue;
    const iso=period?addDays(day,period):day;
    const table=referenceDay(iso,cat.feed),reference=cat.feed.dates[table];
    const calls=cat.departures(id,table,{showArrivals,from:Math.max(0,earliest-offset),limit:limit+28});
    for(const entry of calls){
      const {row,j}=entry;
      if(row.bus||row.rival)continue;
      const model=fromSchedule(row,cat,iso),c=row.calls,arrival=c[j+1]+offset,dep=c[j+2]+offset;
      items.push({id:row.id,number:row.number,model,product:rowProduct(row,addDays(day,Math.floor((showArrivals?arrival:dep)/1440))),
        dep,arrival,first:j===0,last:j===c.length-4,destination:shortName(row.to.name),station:entry.station.id,
        line:row.local?row.product:'',origin:shortName(row.from.name),local:!!row.local,reference,day:iso,delay:0,...sentidos(cat,row,j),
        ...publishedStops(cat,c,j,offset,showArrivals)});
    }
    // La última hora válida puede sobrepasar las 24:00. Esperamos a mezclar
    // el siguiente día si puede haber otra circulación anterior a esa hora.
    items.sort((a,b)=>a[event]-b[event]);
    if(items.length>=limit&&items[limit-1][event]<offset+1440)break;
  }
  return items.slice(0,limit);
}
export function publishedDepartures(cat,id,day,minute,limit=60){
  return publishedCalls(cat,id,day,minute,limit,false);
}
export function publishedArrivals(cat,id,day,minute,limit=60){
  return publishedCalls(cat,id,day,minute,limit,true);
}
// Asignación por tramo. Los billetes de un viaje incluyen viajeros que ya
// se han bajado, de modo que no se pueden dividir directamente por el aforo.
// Se conserva la demanda diaria de cada tramo y la variación de su expedición.
export function tripLoad(service,slot,leg){
  const q=service?.stats;
  if(q?.freight){
    const teu=slot?.teu??Math.round(q.teu/q.trips);
    const tonnes=slot?.tonnes??Math.round(q.tonnes/q.trips);
    return {freight:true,onboard:0,teu,tonnes,occupancy:teu/STOCK[service.model].teu};
  }
  if(!q||!q.trips||!q.capacity||!q.loads.length)return {onboard:0,occupancy:0};
  const i=clamp(leg,0,q.loads.length-1);
  const factor=Number.isFinite(slot?.passengers)&&q.passengers?slot.passengers*q.trips/q.passengers:1;
  const capacity=Math.max(1,Math.round(q.capacity/q.trips));
  const onboard=clamp(Math.round(q.loads[i]/q.trips*factor),0,capacity);
  return {onboard,occupancy:onboard/capacity};
}
function ownStops(cat,s,calls,i,start,showArrivals){
  const stops=(showArrivals?calls.slice(1,i):calls.slice(i+1,-1)).map(q=>({n:cat.name(q.requested,s),t:start+q.arrival}));
  return {stops,fin:start+calls.at(-1).arrival};
}
function serviceCalls(sim,id,from,limit,withTomorrow,showArrivals,iso){
  const {s,cat}=sim;
  const ids=new Set(cat.options(id,s)),list=[];
  const event=showArrivals?'arrival':'dep';
  if(iso===s.date)for(const slot of sim.nights||[]){
    const {service,day,age,back,index,delay}=slot;
    if(service.freight&&!cat.node(id,s)?.cargo)continue;
    const calls=timetableFor(service,back);
    for(let i=showArrivals?1:0;i<calls.length-(showArrivals?0:1);i++){
      const call=calls[i];
      if(!ids.has(call.id))continue;
      const dep=slot.start+call.departure-age,arrival=slot.start+call.arrival-age,at=showArrivals?arrival:dep;
      if(at+delay<from||!withTomorrow&&at>=1440)continue;
      const leg=showArrivals?i-1:i;
      const load=tripLoad(service,slot,back?calls.length-2-leg:leg);
      list.push({id:slot.id,number:departureNo(service,back,index),...load,model:service.model,
        product:productName(STOCK[service.model],addDays(iso,Math.floor(at/1440))),dep,arrival,
        station:call.id,delay,first:i===0,last:i===calls.length-1,destination:cat.name(calls.at(-1).requested,s),
        origin:cat.name(calls[0].requested,s),line:service.name,local:!!STOCK[service.model]?.local,service:service.id,day,ref:false,...sentidosPropios(service.plan,i,calls.length,back),
        ...ownStops(cat,s,calls,i,slot.start-age,showArrivals)});
    }
  }
  for(const dayOffset of withTomorrow?[-1,0,1]:[-1,0]){
    if(iso===s.date&&dayOffset===-1)continue;
    const day=addDays(iso,dayOffset);
    for(const service of sim.ops.list){
      if(!service.plan.ok||service.blocked||service.paused||!runs(day,service.days))continue;
      if(service.freight&&!cat.node(id,s)?.cargo)continue;
      for(const back of [false,true]){
        const calls=timetableFor(service,back),slots=departuresOf(service,back);
        for(let i=showArrivals?1:0;i<calls.length-(showArrivals?0:1);i++){
          const call=calls[i];
          if(!ids.has(call.id))continue;
          const destination=cat.name(calls.at(-1).requested,s);
          const origin=cat.name(calls[0].requested,s);
          const leg=showArrivals?i-1:i;
          for(let index=0;index<slots.length;index++){
            if(day===service.started&&service.startedAt>slots[index])continue;
            const start=slots[index]+dayOffset*1440;
            const dep=start+call.departure,arrival=start+call.arrival;
            const at=showArrivals?arrival:dep;
            const id=service.id+(back?'.v.':'.i.')+index;
            const slot=day===s.date?sim.byDuty.get(id):null,delay=slot?.delay||0;
            if(day===s.date&&!slot)continue;
            if(at+(withTomorrow?delay:0)<from||!withTomorrow&&at>=1440)continue;
            const number=departureNo(service,back,index);
            const load=tripLoad(service,slot,back?calls.length-2-leg:leg);
            list.push({id,number,...load,product:productName(STOCK[service.model],addDays(iso,Math.floor(at/1440))),model:service.model,
              dep,arrival,station:call.id,delay,first:i===0,last:i===calls.length-1,
              destination,origin,line:service.name,local:!!STOCK[service.model]?.local,service:service.id,day,ref:false,...sentidosPropios(service.plan,i,calls.length,back),
              ...ownStops(cat,s,calls,i,start,showArrivals)});
          }
        }
      }
    }
  }
  return list.sort((a,b)=>a[event]-b[event]).slice(0,limit);
}
export function serviceDepartures(sim,id,from=0,limit=160,withTomorrow=false,iso=sim.s.date){
  return serviceCalls(sim,id,from,limit,withTomorrow,false,iso);
}
export function serviceArrivals(sim,id,from=0,limit=160,withTomorrow=false,iso=sim.s.date){
  return serviceCalls(sim,id,from,limit,withTomorrow,true,iso);
}
// Trenes de la competencia en el tablón, con la vía que les ha tocado.
function rivalCalls(cat,sim,id,day,minute,showArrivals){
  if(!cat.rivals||!id)return [];
  const ids=new Set(cat.options(id)),L=[],desde=Math.floor(minute)-28;
  for(const p of [0,1]){
    const iso=p?addDays(day,1):day,o=p*1440;
    for(const row of sim?sim.slotsOn(iso).filas:cat.rivals.activos(iso)){
      const c=row.calls,n=c.length-4;
      for(let j=showArrivals?4:0;j<c.length-(showArrivals?0:4);j+=4){
        const st=cat.byIndex[c[j]].id;if(!ids.has(st))continue;
        const arrival=c[j+1]+o,dep=c[j+2]+o;if((showArrivals?arrival:dep)<desde)continue;
        L.push({id:row.id,number:row.number,model:row.rival,rival:row.rival,product:row.product,dep,arrival,first:j===0,last:j===n,
          destination:shortName(row.to.name),origin:shortName(row.from.name),station:st,line:'',local:false,reference:iso,day:iso,delay:0,
          platform:row.via?.[st],...sentidos(cat,row,j),...publishedStops(cat,c,j,o,showArrivals)});
      }
    }
  }
  return L;
}
const mezcla=(a,b,k)=>b.length?a.concat(b).sort((x,y)=>x[k]-y[k]).slice(0,80):a;
export function board(cat,sim,station,day,minute,which='auto'){
  const base=boardBase(cat,sim,station,day,minute,which);
  if(which==='own')return base;
  const departures=base.departures.map(t=>conVia(sim,t)),arrivals=base.arrivals.map(t=>conVia(sim,t));
  return {...base,departures:mezcla(departures,rivalCalls(cat,sim,station,day,minute,false),'dep'),
    arrivals:mezcla(arrivals,rivalCalls(cat,sim,station,day,minute,true),'arrival')};
}
// La visita de María Zambrano incluye las dos vías del túnel urbano.
// El GTFS y las partidas distinguen ambas estaciones. Combinamos las
// llamadas únicamente al mirar el edificio completo, sin tocar el grafo.
const localNode=(cat,id)=>id==='st54413'?cat.byCode['54500']?.id:null;
function joinCalls(primary,local,field){
  return primary.concat(local).sort((a,b)=>a[field]-b[field]);
}
export function visitBoard(cat,sim,id,day,minute,which='auto'){
  const base=board(cat,sim,id,day,minute,which),also=localNode(cat,id);
  if(!also)return base;
  const local=board(cat,sim,also,day,minute,which);
  return {...base,source:local.source==='simulated'?local.source:base.source,
    departures:joinCalls(base.departures,local.departures,'dep'),
    arrivals:joinCalls(base.arrivals,local.arrivals,'arrival')};
}
// Los que cruzan la estación sin parar, para verlos pasar por las vías que no tienen andén.
const pasan=new Map();
export function visitPasos(cat,sim,id,day){
  const k=id+'|'+day,q=pasan.get(k);if(q&&q.sim===sim)return q.L;
  const rivales=cat.rivals?(sim?sim.slotsOn(day).filas:cat.rivals.activos(day)):[];
  const L=trenesDePaso(cat,id,referenceDay(day,cat.feed),day,rivales);
  if(pasan.size>6)pasan.delete(pasan.keys().next().value);pasan.set(k,{sim,L});return L;
}
export function visitDayBoard(cat,sim,id,day,minute,which='auto',arrivals=false){
  const read=node=>tablonDelDia(cat,sim,node,day,minute,which,arrivals);
  const base=read(id),also=localNode(cat,id);
  return also?joinCalls(base,read(also),arrivals?'arrival':'dep'):base;
}
// Todas las salidas o llegadas del día, hasta la madrugada siguiente. Se guarda media hora de juego.
const dias=new Map();
export function tablonDelDia(cat,sim,id,day,minute,which='auto',llegadas=false){
  const k=[id,day,which,llegadas].join('|'),tramo=Math.floor(minute/30),q=dias.get(k);
  if(q&&q.tramo===tramo&&q.sim===sim)return q.filas;
  const campo=llegadas?'arrival':'dep';
  const propios=sim&&which!=='real'?(llegadas?serviceArrivals:serviceDepartures)(sim,id,0,1e4,true,day).map(t=>conVia(sim,t)):[];
  const base=conHorario(propios,(llegadas?publishedArrivals:publishedDepartures)(cat,id,day,28,1e4),llegadas);
  const filas=base.concat(rivalCalls(cat,sim,id,day,28,llegadas)).filter(t=>t[campo]>=0&&t[campo]<1620);
  if(dias.size>26)dias.delete(dias.keys().next().value);
  dias.set(k,{tramo,sim,filas});
  return filas;
}
// Tus trenes circulan junto a los del horario. Si uno tuyo cubre el mismo viaje a la misma
// hora, sustituye al publicado: así no aparece dos veces.
export function conHorario(propios,horario,llegadas){
  if(!propios.length)return horario;
  const campo=llegadas?'arrival':'dep',lugar=llegadas?'origin':'destination',por=new Map();
  for(const t of propios){const k=t[lugar];if(!por.has(k))por.set(k,[]);por.get(k).push(t[campo])}
  return propios.concat(horario.filter(t=>!por.get(t[lugar])?.some(h=>Math.abs(h-t[campo])<=10))).sort((a,b)=>a[campo]-b[campo]);
}
function conVia(sim,t){
  const via=t.day===sim?.s.date&&sim.slots?.byTrain.get(t.id)?.via?.[t.station];
  return via?{...t,platform:via}:t;
}
function boardBase(cat,sim,station,day,minute,which='auto'){
  if(sim&&which!=='real'){
    const from=Math.floor(minute)-28;
    const departures=serviceDepartures(sim,station,from,62,true,day);
    const arrivals=serviceArrivals(sim,station,from,62,true,day);
    if(which==='own')return {departures,arrivals,source:'simulated',reference:day};
    const nearby=(t,event)=>t[event]+t.delay>=minute-9&&t[event]+t.delay<=minute+156;
    const reference=cat.feed.dates[referenceDay(day,cat.feed)];
    if(departures.length||arrivals.length)return {
      departures:conHorario(departures,publishedDepartures(cat,station,day,minute,62),false).slice(0,80),
      arrivals:conHorario(arrivals,publishedArrivals(cat,station,day,minute,62),true).slice(0,80),
      source:departures.some(t=>nearby(t,'dep'))||arrivals.some(t=>nearby(t,'arrival'))?'simulated':'scheduled',reference};
  }
  const departures=publishedDepartures(cat,station,day,minute,62);
  const arrivals=publishedArrivals(cat,station,day,minute,62);
  return {departures,arrivals,source:'scheduled',reference:cat.feed.dates[referenceDay(day,cat.feed)]};
}
export function trainDuty(sim,id){
  const slot=sim.byNight?.get(id)||sim.byDuty.get(id);
  const match=/^(L\d+)\.([iv])\.(\d+)$/.exec(slot?.day?id.slice(0,-11):id);
  if(!match)return null;
  const l=slot?.service||sim.service(match[1]);
  if(!l?.plan?.ok)return null;
  const out=match[2]==='i',index=Number(match[3]);
  if(index>=departuresOf(l,!out).length)return null;
  const task=duty(l,out,index,slot?.day||sim.s.date,slot?.delay||0);
  for(let i=0;i<task.calls.length;i++){
    const final=i===task.calls.length-1;
    Object.assign(task.calls[i],final?{onboard:0,occupancy:0}:tripLoad(l,slot,out?i:task.calls.length-2-i));
  }
  return {...task,id,age:slot?.age||0,weather:slot?.weather};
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
    if(row.bus||row.section)continue;
    for(let i=Math.floor(row.dep/10);i<=Math.floor(row.arr/10)&&i<buckets.length;i++)buckets[i]?.push(row);
  }
  return buckets;
};
export class Traffic{
  constructor(sim){
    this.sim=sim;this.cat=sim.cat;this.tables=new Map();this.active=new Map();this.version=-1;
  }
  unit(id,t=this.sim.s.minute,playback=false){
    if(!id)return null;
    const day=this.sim.s.date;
    const row=this.cat.journey(id);
    if(row&&row.bus)return null;
    if(row)return this.realUnit(row,day,t,true);
    const entry=this.sim.byNight?.get(id)||this.sim.byDuty.get(id);
    if(!entry){
      if(!playback)return null;
      const task=trainDuty(this.sim,id);
      if(!task)return null;
      return movingOwn({...task,back:!task.out},day,t,true);
    }
    return movingOwn(entry,day,t+(playback?0:entry.age||0),true);
  }
  realUnit(row,day,t,selected=false){
    if(row.bus)return null;
    if(row.arr>=1440&&t<row.arr-1440)t+=1440;
    const position=this.cat.position(row,selected?clamp(t,row.dep,row.arr):t);
    if(!position)return null;
    const product=rowProduct(row,day),id=row.id,model=fromSchedule(row,this.cat,day),m=STOCK[model];
    return {id,selected,rival:row.rival,number:row.number,label:product+' '+row.number,product,ref:true,row,position,
      color:colorFor(model,day),model,meters:m?.length,local:!!row.local,
      intercity:['regional','intercity'].includes(m?.family),date:day,elapsed:t-row.dep,waiting:t<row.dep||t>row.arr};
  }
  visible(cam,{select=null,reference=true,day=null,limit=180,minute=null,service=null,playback=false}={}){
    const {sim,cat}=this,s=sim.s,t=minute??s.minute;
    const units=[],chosen=select?this.unit(select,t,playback):null;
    const playerDay=s.date;
    if(day==null){
      for(const entry of sim.today){
        if(entry.id===select||service&&entry.service.id!==service)continue;
        if(t<entry.start+entry.delay||t>entry.arrival+entry.delay)continue;
        const u=movingOwn(entry,playerDay,t);
        if(u&&inView(cam,u.position.point))units.push(u);
      }
      if(!playback)for(const entry of sim.nights||[]){
        if(entry.id===select||service&&entry.service.id!==service)continue;
        const u=movingOwn(entry,playerDay,t+entry.age);
        if(u&&inView(cam,u.position.point))units.push(u);
      }
    }
    if(day==null&&sim.slots&&!service)for(const row of sim.slots.filas){
      if(row.id===select||t<row.dep||t>row.arr||units.length>=limit)continue;
      const u=this.realUnit(row,playerDay,t);
      if(u&&inView(cam,u.position.point))units.push(u);
    }
    if(reference||day!=null){
      const d=day??referenceDay(s.date,cat.feed),date0=day==null?playerDay:cat.feed.dates[d];
      const past=day??referenceDay(behind(playerDay),cat.feed);
      const tables=[[d,t],...(t<300?[[past,t+1440]]:[])];
      const seen=new Set(),near=cam?.scale>2;
      for(const [which,clock] of tables){
        if(!this.tables.has(which)){
          if(this.tables.size>=4)this.tables.delete(this.tables.keys().next().value);
          this.tables.set(which,buildBuckets(cat,which));
        }
        const bucket=this.tables.get(which)[Math.floor(clock/10)]||[];
        for(const row of bucket){
          if(row.id===select||day==null&&row.rival||clock<row.dep||clock>row.arr||units.length>=limit)continue;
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
