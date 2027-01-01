import {cargoMarket,cargoLoad,freightRate} from './logistica.js';
import {clamp,distance,coordinates} from './geo.js';
import {addDays,referenceDay,daysBetween} from './catalogo.js';
import {STOCK,MODELS,FAMILIES,fareFor,colorFor,productName,serviceProduct,newBrand,palette} from './material.js';
import {followPlan} from './red.js';

import {patterns,runs,departuresOf,departureNo,checkedTimes,unitsFor,timetableFor} from './horas.js';
export {patterns,runs,regular,departuresOf,departureNo,unitsFor,timetableFor} from './horas.js';
import {connectionIndex,connectionsFor} from './coordinacion.js';

export function draftService(index=0,stops=[],initial={}){
  return {id:null,stations:[...stops],name:'',model:'s103',color:palette[index%palette.length],
    count:5,first:385,last:1225,offset:12,days:'all',dwell:2,priority:'time',prefer:null,
    fare:null,explicit:false,lease:true,paused:false,...initial};
}
export function makeInitial(s,cat,net,count){
  const templates=[
    ['mad zar bcn','s103',8,387,1230,5,78,'#b13748'],
    ['mad seg vll pal leo ovi gij','s130',4,412,1120,7,67,'#176e9c'],
    ['mad cor sev','s112',7,420,1210,15,68,'#b13748'],
    ['mad cue vlc','s112',7,390,1250,15,54,'#ce651b'],
    ['mad our scq aco','s130',4,406,1110,10,76,'#11645b'],
    ['sev jer cad','r599',6,398,1220,23,14,'#287665'],
    ['bcn tar vlc','s120',5,432,1200,12,39,'#943f8b'],
    ['mad tol','s104',9,353,1260,18,14,'#805535']
  ];
  for(const [text,model,count1,first,last,offset,fare,color] of templates.slice(0,count)){
    const stations=text.split(' '),p=net.plan(stations,model);
    if(!p.ok)continue;
    const line=draftService(s.services.length,stations,{model,count:count1,first,last,offset,fare,color,original:true});
    line.id='L'+s.next++;line.name=cat.name(stations[0])+' – '+cat.name(stations.at(-1));
    line.started=s.date;s.services.push(line);
    const fleet=s.fleet[model];
    fleet.qty+=unitsFor(line,p);
  }
}
function stationPopulation(cat,s,stop){
  const n=cat.node(stop.id,s);
  const city=cat.node(stop.requested,s);
  const base=city?.kind==='city'?city.population:n?.population;
  const metro=n?.city?cat.places[n.city]?.population||0:0;
  const portion=n?.trunk||n?.intercity>4?.76:.12;
  const effect=s.effects?.demandaPueblo?.[n?.town]??1;
  return Math.max(850,base||0,metro*portion)*clamp(effect,.7,1.35);
}
const pairKey=(a,b)=>a<b?a+'|'+b:b+'|'+a;
const linkId=(cat,s,stop)=>{const n=cat.node(stop.id,s);return n?.city||n?.metro||stop.id};
function market(line,plan,cat,s){
  const list=[];
  const pops=plan.stops.map(x=>stationPopulation(cat,s,x));
  const price=Number(line.fare)||fareFor(STOCK[line.model],plan.km);
  const m=STOCK[line.model],length=plan.stops.length;
  // Los viajes dentro de una misma ciudad son distintos entre cada par de
  // estaciones. La población se reparte entre las paradas de la línea en ella.
  const cities=plan.stops.map(x=>linkId(cat,s,x)),inner={};
  for(const c of cities)inner[c]=(inner[c]||0)+1;
  for(let i=0;i<length-1;i++){
    const a=plan.stops[i];
    for(let j=i+1;j<length;j++){
      const b=plan.stops[j],km=b.km-a.km,min=b.arrival-a.departure;
      const urban=cities[i]===cities[j],split=urban?inner[cities[i]]:1;
      const A=pops[i]/split,B=pops[j]/split,big=Math.max(A,B),small=Math.min(A,B);
      const popIndex=(big/1e6)**.205*(small/1e6)**.635;
      const local=km<65;
      const speed=(km/min)*60;
      const rate=clamp(price/fareFor(m,plan.km),.25,40);
      // Fuera de Cercanías el tiempo de viaje pesa más. Es lo que devuelve lo
      // invertido en una vía nueva.
      const quality=clamp((min<28?1.06:Math.pow(speed/(local?66:132),local?.43:.75)),.45,1.62);
      const frequent=(departuresOf(line).length+departuresOf(line,true).length)*.5;
      const freq=clamp((frequent/(local?11:5))**.41,.2,1.92);
      // Sin suelo: a cinco veces la tarifa habitual ya no viaja casi nadie.
      const pull=Math.min(Math.exp(-.86*(rate-1)),1.78);
      const affluence=clamp((s.stations[a.id]?.reputacion??79)/79,.78,1.18)*clamp((s.stations[b.id]?.reputacion??79)/79,.78,1.18);
      const density=local?1.85:1;
      const capacityIndex=1+Math.log(1+Math.max(0,length-2))*.33;
      const potential=(4050*popIndex+105)*Math.exp(-km/760)*quality*freq*pull*affluence*density/capacityIndex;
      const family=FAMILIES[m.family].service;
      const benefit=s.difficulty==='easy'?1.21:s.difficulty==='hard'?.89:1;
      const modifier=clamp(s.effects?.demanda?.[family]||1,.67,1.5);
      const key=urban?pairKey(a.id,b.id):pairKey(cities[i],cities[j]);
      list.push({i,j,km,key,priority:quality*freq*pull,people:Math.round(potential*modifier*benefit),
        fare:price*Math.pow(km/plan.km,.84)});
    }
  }
  return list;
}
const indexLoad=(list,negative=false)=>{
  const byOd=new Map();
  for(const service of list){
    if(service.paused||service.blocked||!service.plan?.ok)continue;
    for(const pair of service.market)byOd.set(pair.key,(byOd.get(pair.key)||0)+pair.priority);
  }
  return byOd;
};
const dailyLease=m=>Math.max(300,m.price*1e6*.00061);
export const leaseMonthly=(model,qty)=>dailyLease(model)*qty*30.44/1e6;
// Cada tren alquilado de más se contrata con tres mensualidades de entrada.
export const leaseEntry=(r,old)=>3*leaseMonthly(STOCK[r.model],Math.max(0,r.rented-(old?.model===r.model?old.rented:0)));
// Las líneas que pasan por el mismo tramo se reparten la vía. Se cuentan los
// trenes por hora y sentido, y a partir de TRACK_EASY cada uno resta puntualidad.
export const TRACK_EASY=12,TRACK_LIMIT=24;
const hourly=l=>{const d=departuresOf(l);return d.length?d.length/(1+(d.at(-1)-d[0])/60):0};
function trackLoad(list){
  const load=new Map();
  for(const l of list){
    if(l.paused||l.blocked||!l.plan?.ok)continue;
    const n=hourly(l);for(const z of l.plan.segments)load.set(z.edge.id,(load.get(z.edge.id)||0)+n);
  }
  return load;
}
const crowding=(l,load)=>Math.round(Math.max(0,...l.plan.segments.map(z=>load.get(z.edge.id)||0)));
const conRivales=(byOd,cat,s)=>{byOd.rivales=cat.rivals?.carga(s)||null;return byOd};
function simulateLoad(r,s,byOd){
  const {plan:p,model:id,market,activeFleet}=r,m=STOCK[id];
  const trips=departuresOf(r).length+departuresOf(r,true).length;
  if(m.freight)return cargoLoad(r,s,byOd,trips,dailyLease);
  const capacity=m.capacity*trips;
  const loads=new Float64Array(p.stops.length-1);
  const stops=Array.from(p.stops,()=>0);
  let potential=0,lost=0,contested=0;
  for(const pair of market){
    const propios=byOd.get(pair.key)||pair.priority,ajeno=byOd.rivales?.get(pair.key)||0;
    // Parte de los viajeros elige a la competencia, que también crea viajes nuevos.
    const fuera=ajeno/(propios+ajeno);
    const share=clamp(pair.priority/propios*(1-fuera)*(1+.45*fuera),.05,1);
    pair.rival=fuera;
    const points=r.coordination?.bonus;
    const uplift=points?(points.get(p.stops[pair.i].id)||0)+(points.get(p.stops[pair.j].id)||0):0;
    pair.demand=Math.round(pair.people*share*(1+uplift));
    pair.connected=pair.demand-Math.round(pair.people*share);
    if(fuera){lost+=pair.people*pair.priority/propios-pair.people*share;contested+=pair.people}
    potential+=pair.demand;
    for(let k=pair.i;k<pair.j;k++)loads[k]+=pair.demand;
  }
  let passengers=0,income=0,passengerKm=0,maxLoad=0;
  const condition=s.fleet[id]?.condition||94;
  const regularity=clamp(.988-(100-condition)*.00136-Math.max(0,trips-18)*.0014-p.km*.000043-(p.changes*.012)-Math.max(0,(r.crowd||0)-TRACK_EASY)*.008+(s.effects?.puntualidad||0)/100,.54,.997);
  const demandFactor=clamp(regularity+.011,.74,1);
  const used=new Float64Array(loads.length);
  for(const pair of market){
    let tight=1;
    for(let k=pair.i;k<pair.j;k++)tight=Math.min(tight,capacity/Math.max(1,loads[k]));
    const count=Math.floor(pair.demand*tight*demandFactor);
    pair.served=count;
    passengers+=count;income+=count*pair.fare;passengerKm+=count*pair.km;
    stops[pair.i]+=count;stops[pair.j]+=count;
    for(let k=pair.i;k<pair.j;k++)used[k]+=count;
  }
  for(const n of used)maxLoad=Math.max(maxLoad,n);
  const trainKm=p.km*trips;
  const energyRate=(p.km-p.diesel)*1.78+p.diesel*3.86;
  const access=p.segments.reduce((sum,z)=>sum+z.edge.km*(z.edge.v>=220?5.7:z.edge.g==='met'?1.04:2.55),0);
  const canon=(r.canon||0)*trips;
  const running=canon+trips*(energyRate*(m.speed>260?1.45:.94)+access+Math.ceil(p.minutes/60)*120+(m.local?52:213)+p.stops.length*36);
  const wear=trainKm*(m.price*.064+1.23)*(1+(100-condition)*.008);
  const lease=r.rented*dailyLease(m);
  const grant=(m.local||m.family==='regional'||m.family==='avant')?trainKm*(m.local?4.7:3.85):0;
  const factor=clamp(s.effects?.costeOperacion||1,.72,1.38);
  const fixed=activeFleet*Math.max(m.price*36,184)+lease;
  const costs=(running+wear)*factor+fixed;
  const seats=capacity;
  const satisfaction=clamp(Math.round(84+(regularity-.91)*50-Math.max(0,potential-passengers)/Math.max(1,potential)*24-
    Math.max(0,r.fare/fareFor(m,p.km)-1)*23+Math.min(5,trips*.21)+(s.effects?.satisfaccion||0)),26,99);
  return {passengers,income:income/1e6,costs:costs/1e6,grant:grant/1e6,profit:(income+grant-costs)/1e6,passengerKm,
    trips,trainKm,lease:lease/1e6,energy:energyRate*trips/1e6,access:(access*trips+canon)/1e6,canon:canon/1e6,lost:Math.round(lost),rivals:contested>0,wear:wear/1e6,fixed:fixed/1e6,
    occupancy:passengerKm/Math.max(1,p.km*capacity),peak:maxLoad/Math.max(1,capacity),potential,denied:Math.max(0,potential-passengers),
    regularity,satisfaction,seats,stops,loads:[...used],capacity};
}
export function lineCheck(line,p,s,cat,spare=0){
  const m=STOCK[line.model];
  let reason='';
  if(!m)reason='Elige un modelo de tren.';
  else if(!s.unlimited&&m.year>+s.date.slice(0,4))reason='Disponible a partir de '+m.year+'.';
  else if(!Array.isArray(line.stations)||line.stations.length<2)reason='Marca el origen y el destino en el mapa.';
  else if(line.stations.length>22)reason='Usa un máximo de 22 paradas por servicio.';
  else if(!p?.ok)reason=p?.reason||'Selecciona una ruta conectada.';
  else if(!line.explicit&&(!Number.isFinite(line.count)||line.count<1||line.count>64||(line.last-line.first<3*(line.count-1)&&line.count>1)))reason='Deja al menos tres minutos entre trenes.';
  else if(!checkedTimes(departuresOf(line))||!checkedTimes(departuresOf(line,true)))reason='Comprueba las horas de salida en los dos sentidos.';
  else if(departuresOf(line).length!==departuresOf(line,true).length)reason='Equilibra el número de trenes de ida y vuelta.';
  else if(!patterns[line.days])reason='Elige los días de circulación.';
  else if(m.freight&&(!Number.isFinite(line.fare)||line.fare<1||line.fare>2500))reason='El porte debe estar entre 1 y 2.500 € por TEU.';
  else if(!m.freight&&(!Number.isFinite(line.fare)||line.fare<.5||line.fare>500))reason='La tarifa debe estar entre 0,50 y 500 euros.';
  else if(!line.lease&&unitsFor(line,p)>spare&&!line.paused)reason='Faltan trenes. Activa el alquiler, reduce salidas o compra material.';
  return {ok:!reason,reason};
}
export function prepareService(line,cat,net,s,free={}){
  const m=STOCK[line.model],p=net.plan(line.stations,m,line);
  const available=Math.max(0,free[line.model]||0);
  const need=p.ok?unitsFor(line,p):0;
  const r={...line,plan:p,need,available,rented:Math.max(0,need-available),activeFleet:need,paused:!!line.paused};
  if(r.explicit)r.count=departuresOf(r).length;
  r.color=line.color||colorFor(line.model,s.date);
  r.freight=!!m?.freight;
  if(r.freight)r.cargo||='general';
  if(!r.fare&&p.ok&&m)r.fare=r.freight?freightRate(m,p.km,r.cargo):fareFor(m,p.km);
  const check=lineCheck(r,p,s,cat,available);
  if(!check.ok)r.blocked=check.reason;
  r.market=p.ok&&m?(r.freight?cargoMarket:market)(r,p,cat,s):[];
  return r;
}
export function operatingPlan(cat,net,s){
  const free=Object.fromEntries(MODELS.map(m=>[m.id,Math.max(0,(s.fleet[m.id]?.qty||0)-(s.fleet[m.id]?.maintenance||0))]));
  const list=[],byId=new Map(),hubs={};
  for(const line of s.services){
    const l=prepareService(line,cat,net,s,free);
    if(l.plan.ok&&!l.paused&&!l.blocked){
      free[l.model]=Math.max(0,free[l.model]-l.need);
      if(!l.freight)for(const stop of l.plan.stops)hubs[stop.id]=(hubs[stop.id]||0)+1;
    }
    byId.set(l.id,l);list.push(l);
  }
  s.hubs=hubs;
  const byOd=conRivales(indexLoad(list),cat,s),totals={},index=connectionIndex(list,cat,s),tracks=trackLoad(list);
  for(const l of list){
    if(!l.plan.ok)continue;
    l.coordination=connectionsFor(l,index);l.crowd=crowding(l,tracks);
    l.stats=simulateLoad(l,s,byOd);
    if(l.paused||l.blocked)continue;
    for(let i=0;i<l.plan.stops.length;i++){
      const id=l.plan.stops[i].id;
      const z=totals[id]??={travelers:0,trips:0,lines:[],freight:[],tonnes:0};
      if(l.freight){z.freight.push(l.id);if(i===0||i===l.plan.stops.length-1)z.tonnes+=l.stats.tonnes;continue}
      z.travelers+=l.stats.stops[i];
      z.trips+=l.stats.trips/((!i||i===l.plan.stops.length-1)?2:1);
      z.lines.push(l.id);
    }
  }
  return {list,byId,free,totals,byOd,index};
}
export function previewService(line,cat,net,s,operating){
  const old=operating.byId.get(line.id);
  const free={...operating.free};
  if(old&&!old.paused&&old.plan.ok&&!old.blocked)free[old.model]+=old.need-old.rented;
  const r=prepareService(line,cat,net,s,free);
  const others=[...operating.list.filter(l=>l.id!==r.id&&!l.blocked),r],byOd=conRivales(indexLoad(others),cat,s);
  if(r.plan.ok){
    r.coordination=connectionsFor(r,operating.index);r.crowd=crowding(r,trackLoad(others));
    r.stats=simulateLoad(r,s,byOd);
  }
  return r;
}
export function duty(service,out,index,day,delay=0){
  const table=timetableFor(service,!out),start=departuresOf(service,!out)[index],number=departureNo(service,!out,index);
  return {id:service.id+(out?'.i.':'.v.')+index,service,number,day,out,index,start,end:start+service.plan.minutes,
    model:service.model,product:serviceProduct(service,day),delay,
    calls:table.map(row=>({...row,arrival:row.arrival+start,departure:row.departure+start}))};
}
export function allDuties(service,day){
  if(!service?.plan?.ok||service.paused||service.blocked||!runs(day,service.days))return [];
  return [true,false].flatMap(out=>departuresOf(service,!out).map((_,i)=>duty(service,out,i,day)));
}
