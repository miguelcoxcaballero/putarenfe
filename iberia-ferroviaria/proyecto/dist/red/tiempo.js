// Clima de partida reproducible. Las normales son de AEMET. La sucesión de
// frentes, su severidad y sus efectos operativos son hipótesis de simulación.
import {NORMALES} from './normales.js';
import {clamp,mix,distance,coordinates} from './geo.js';

const cache=new WeakMap(),cycle=Math.PI*2;
const fade=t=>t*t*(3-2*t);
const square=t=>t*t+(1-t)*(1-t);
function hash(seed,x,y,z){
  let h=seed^Math.imul(x,0x75837b37)^Math.imul(y,0x5347d9bb)^Math.imul(z,0x3c6ef35f);
  h=Math.imul(h^h>>>16,0x85ebca6b);h=Math.imul(h^h>>>13,0xc2b2ae35);h^=h>>>16;
  return ((h&255)+(h>>>8&255)+(h>>>16&255)+(h>>>24)-510)/147.8005;
}
// Campo continuo en espacio y tiempo. Normalizamos su varianza para que las
// ciudades entre celdas no tengan menos precipitaciones que sus vecinas.
function field(seed,x,y,t){
  const u=Math.floor(x),v=Math.floor(y),d=Math.floor(t);
  const a=fade(x-u),b=fade(y-v),c=fade(t-d);
  const planes=z=>mix(mix(hash(seed,u,v,z),hash(seed,u+1,v,z),a),
    mix(hash(seed,u,v+1,z),hash(seed,u+1,v+1,z),a),b);
  return mix(planes(d),planes(d+1),c)/Math.sqrt(square(a)*square(b)*square(c));
}
const probability=v=>1/(1+Math.exp(-(1.5976*v+.07056*v*v*v)));

export function normals(cat,n){
  if(cache.has(n))return cache.get(n);
  const p=coordinates(n);
  const height=n.altitude??cat.towns?.byCode(n.town)?.[4]??cat.towns?.near(p,9,0)?.[0]?.row[4];
  const refs=NORMALES.map(r=>{
    const km=distance(p,[r[3],r[4]]);
    return {r,km,w:1/(64+km**2+((height??r[5])-r[5])**2*.0018)};
  }).sort((a,b)=>b.w-a.w).slice(0,4);
  const total=refs.reduce((v,o)=>v+o.w,0);
  const months=Array.from({length:12},(_,i)=>{
    const row=new Float64Array(7);
    for(const {r,w} of refs){
      const temp=clamp((r[5]-(height??r[5]))*.0059,-12,8),m=r[7][i];
      for(let j=0;j<7;j++)row[j]+=((m[j]??0)+(j<2?temp:0))*w/total;
    }
    return row;
  });
  const result={height,refs,months};
  cache.set(n,result);return result;
}
const dates=new Map();
function calendar(date){
  if(!dates.has(date)){
    if(dates.size>428)dates.clear();
    const day=Date.parse(date)/86400000,m=+date.slice(5,7)-1,dt=+date.slice(8,10);
    const year=+date.slice(0,4);
    const length=offset=>new Date(Date.UTC(year,m+offset+1,0)).getUTCDate();
    dates.set(date,{day,m,dt,len:length(0),prevLen:length(-1),nextLen:length(1)});
  }
  return dates.get(date);
}
export function localWeather(cat,node,date,minute,seed){
  const n=node??cat.node('mad');
  if(minute<0||minute>=1440){
    date=new Date(Date.parse(date)+Math.floor(minute/1440)*86400000).toISOString().slice(0,10);
    minute=(minute%1440+1440)%1440;
  }
  const {months}=normals(cat,n), {day,m,dt,len,prevLen,nextLen}=calendar(date);
  const {lon:x,lat:y}=n,clock=minute/1440,t=day+clock;
  const offset=dt-1+clock-len*.5;
  const r=months[m],next=months[(m+(offset>=0?1:11))%12];
  const k=Math.abs(offset)*2/(len+(offset>=0?nextLen:prevLen));
  const norm=i=>mix(r[i],next[i],k);
  // A low pressure system moves eastward. Slow temperature changes are
  // shared over a larger area than rain and isolated convection.
  const front=field(seed^451,x/3.2-.8*t,y/2.5+.09*t,t*1.35);
  const local=field(seed^109,x/1.25-1.6*t,y/.87,t*3.4);
  const wet=probability(.82*front+.5724*local);
  const anomaly=field(seed^931,x/4.5-.22*t,y/3.6,t*.45);
  const hours=clock*24;
  const low=norm(1),high=norm(0),mean=(low+high)*.5;
  const cloud=clamp((.55-wet)*2.1,0,1);
  const heat=Math.cos(cycle*(hours-15.5+(x+3)/15)/24);
  const value=mean+((high-low)*.5*(1-cloud*.38))*heat+clamp(1.05+(high-low)*.17,1.9,3.55)*anomaly-.9*cloud;
  const threshold=clamp(norm(3)*(.0062+.00018*norm(3)),.0002,.25);
  const precip=wet<threshold;
  const snow=precip&&value<clamp(.65+norm(4)*.33,.65,1.6)&&mean<10;
  const rain=precip&&!snow;
  const intensity=precip?clamp(.17+(.9-wet/threshold)*.64+norm(2)/780,.1,1):0;
  const storm=rain&&value>7&&wet<Math.min(.046,norm(5)*.009);
  const fogField=probability(field(seed^251,x*.8,y*1.1,t*1.45));
  const fog=clamp((.015+norm(6)*.024-fogField)*7,0,1)*clamp(.35-heat,0,1)*(rain?.42:1);
  const kind=snow?'Nieve':storm?'Tormenta':rain?(intensity>.7?'Lluvia intensa':'Lluvia'):fog>.45?'Niebla':cloud>.73?'Nuboso':cloud>.25?'Nubes y claros':'Despejado';
  const icon=snow?'cloud-snow':storm?'cloud-lightning':rain?'cloud-rain':fog>.45?'wind':cloud>.25?'cloud-sun':heat<-.36?'moon':'sun';
  const risk=snow?.07+intensity*.15:storm?.13:fog>.67?.04:rain?.025*intensity:value>39?.032:0;
  return {temperature:Math.round(value),rain,snow,storm,fog,cloud,intensity,kind,icon,risk};
}
