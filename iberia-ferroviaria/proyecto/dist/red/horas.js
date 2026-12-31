import {clamp} from './geo.js';
import {STOCK} from './material.js';

export const patterns={all:'Todos los días',work:'De lunes a viernes',rest:'Sábados y domingos',fri:'Viernes y domingos'};
export function runs(day,pattern){
  if(!pattern||pattern==='all')return true;
  const n=new Date(day+'T12:00Z').getUTCDay();
  return pattern==='work'?n>=1&&n<=5:pattern==='rest'?n===6||n===0:pattern==='fri'?n===5||n===0:true;
}
export function regular(first=390,last=1260,count=5){
  const n=clamp(Math.round(count),1,64);
  return Array.from({length:n},(_,i)=>Math.round(first+(n<=1?0:i*(last-first)/(n-1))));
}
export function checkedTimes(values){
  return Array.isArray(values)&&values.length>0&&values.length<=64&&values.every((t,i)=>Number.isInteger(t)&&t>=0&&t<1440&&(!i||t-values[i-1]>=3));
}
export function departuresOf(line,returning=false){
  if(line.explicit)return (returning?line.back:line.out)||[];
  const d=returning?line.offset||0:0;
  return regular(line.first+d,line.last+d,line.count);
}
export function departureNo(l,returning,index){
  const series=Math.max(1,Number(l.id?.replace(/\D/g,''))||1);
  return String((series*100+index*2+Number(returning))%100000).padStart(5,'0');
}
function table(times,opposite,turnround){
  const events=[...times.map(n=>[n,1]),...opposite.map(n=>[n+turnround,-1])];
  // Periodic vehicle diagram. A train arriving after midnight is available
  // to the next service day, after a minimum reversal time.
  let current=0,peak=0;
  for(const [,d] of events.sort((a,b)=>a[0]-b[0]||a[1]-b[1])){
    current+=d;peak=Math.max(peak,current);
  }
  return peak;
}
export function unitsFor(line,plan){
  if(!plan?.ok)return 0;
  const turnaround=STOCK[line.model]?.freight?85:STOCK[line.model]?.local?7:16;
  const a=departuresOf(line),b=departuresOf(line,true),time=plan.minutes+turnaround;
  return table(a,b,time)+table(b,a,time);
}
export function timetableFor(service,returning=false){
  if(!service.plan?.ok)return [];
  const p=service.plan;
  return returning?p.stops.slice().reverse().map(stop=>({...stop,km:p.km-stop.km,arrival:p.minutes-stop.departure,departure:p.minutes-stop.arrival})):p.stops;
}
