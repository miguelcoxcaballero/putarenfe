// Cada línea del jugador conserva sus días de salida. En la malla de una
// semana, una llegada del viernes de madrugada puede proceder del jueves.
// No se cuentan horarios GTFS como si fuesen ingresos de esta compañía.
import {departuresOf,timetableFor,departureNo} from './horas.js';

const masks={all:127,work:31,rest:96,fri:80};
const week=p=>masks[p]||127;
const days=n=>{let count=0;while(n){n&=n-1;count++}return count};
const rot=(mask,n)=>{const shift=(7+n%7)%7;return ((mask<<shift)|(mask>>(7-shift)))&127};
function station(index,id,cat,s){
  if(!index.has(id))index.set(id,{min:cat.node(id,s)?.trunk?10:6,in:[],out:[]});
  return index.get(id);
}
export function connectionIndex(list,cat,s,omit=null){
  const index=new Map();
  for(const l of list){
    if(l===omit||l.id&&l.id===omit?.id||l.freight||l.paused||l.blocked||!l.plan?.ok)continue;
    for(const back of [false,true]){
      const table=timetableFor(l,back),times=departuresOf(l,back);
      for(let j=0;j<table.length;j++){
        const c=table[j],v=station(index,c.id,cat,s);
        times.forEach((start,i)=>{
          const item={id:l.id,name:l.name,back,mask:week(l.days),number:departureNo(l,back,i),index:i};
          if(j)v.in.push({...item,t:start+c.arrival,at:table[j-1].id,from:table[0].id});
          if(j+1<table.length)v.out.push({...item,t:start+c.departure,at:table[j+1].id,to:table.at(-1).id});
        });
      }
    }
  }
  for(const v of index.values())for(const table of [v.in,v.out]){
    table.sort((a,b)=>a.t-b.t);
  }
  return index;
}
function lower(table,t){
  let top=table.length,lo=0;
  while(lo<top){const i=(lo+top)>>1;if(table[i].t<t)lo=i+1;else top=i}
  return lo;
}
export function opportunities(line,index,back,i,t0,table=timetableFor(line,back)){
  const out=[],mask=week(line.days),n=days(mask);
  for(let j=0;j<table.length;j++){
    const c=table[j],hub=index.get(c.id);
    if(!hub)continue;
    const prev=table[j-1]?.id,next=table[j+1]?.id;
    for(const incoming of [false,true]){
      if(incoming?!next:!prev)continue;
      const t=t0+(incoming?c.departure:c.arrival);
      const connections=incoming?hub.in:hub.out;
      if(!connections.length)continue;
      const a=incoming?t-60:t+hub.min,b=incoming?t-hub.min:t+60;
      const found=new Map();
      const lastDay=Math.floor((b-connections[0].t)/1440);
      for(let shift=Math.ceil((a-connections.at(-1).t)/1440);shift<=lastDay;shift++){
        const d=shift*1440;
        for(let x=lower(connections,a-d);x<connections.length;x++){
          const r=connections[x];
          const target=r.t+d;
          if(target>b)break;
          if(r.id===line.id||r.at===prev||r.at===next)continue;
          const compatible=mask&rot(r.mask,-shift);
          if(!compatible)continue;
          const wait=Math.abs(target-t);
          // Algo de holgura protege el enlace frente a incidencias.
          const buffer=wait-hub.min;
          const comfort=buffer<5?.58+buffer*.084:1/(1+(buffer-5)/21);
          const weight=days(compatible)/n*comfort,key=r.id+'/'+Number(r.back);
          if((found.get(key)?.weight||0)>=weight)continue;
          found.set(key,{stop:c.id,incoming,back,i,at:t,other:target,wait,minimum:hub.min,
            arrival:Math.min(t,target),departure:Math.max(t,target),origin:incoming?r.from:table[0].id,
            to:incoming?table.at(-1).id:r.to,id:r.id,otherBack:r.back,otherIndex:r.index,name:r.name,
            number:r.number,days:compatible,weight});
        }
      }
      out.push(...found.values());
    }
  }
  return out;
}
export function connectionsFor(line,index){
  if(!line.plan?.ok||line.freight||line.blocked)return null;
  let score=0,wait=0;
  const items=[],strength=new Map(),count=departuresOf(line).length+departuresOf(line,true).length;
  for(const back of [false,true]){
    const table=timetableFor(line,back);
    departuresOf(line,back).forEach((t,i)=>{
      for(const row of opportunities(line,index,back,i,t,table)){
        score+=row.weight;wait+=row.wait;
        strength.set(row.stop,(strength.get(row.stop)||0)+row.weight);
        items.push(row);
      }
    });
  }
  // Factor de demanda, limitado para que una lanzadera saturada no genere
  // viajeros sin límite. El cálculo de ocupación impone plazas por tramo.
  const bonus=new Map();
  for(const [id,points] of strength)bonus.set(id,.125*(1-Math.exp(-points*1.6/count)));
  return {items,score,bonus,wait:items.length?wait/items.length:0};
}

// Ajusta las horas sin cambiar el orden de las circulaciones ni el intervalo
// de servicio más de 30 minutos. Programación dinámica por sentido. Retiene
// el horario actual ante empate y exige tres minutos de separación.
export function coordinate(line,index,maxShift=30,only=null){
  const shift=Math.min(60,Math.max(0,Math.floor(maxShift)));
  let changes=0,minutes=0;
  const solve=back=>{
    const times=departuresOf(line,back),table=timetableFor(line,back);
    if(line.freight||!times.length||!line.plan?.ok)return times.slice();
    let prev=null;
    for(let i=0;i<times.length;i++){
      const radius=!only||only.back===back&&only.i===i?shift:0;
      const best=[];
      let parent=null,k=0;
      for(let t=Math.max(0,times[i]-radius);t<=Math.min(1439,times[i]+radius);t++){
        if(prev){
          while(k<prev.length&&prev[k].t<=t-3){
            if(!parent||prev[k].score>parent.score)parent=prev[k];
            k++;
          }
          if(!parent)continue;
        }
        const weight=opportunities(line,index,back,i,t,table).reduce((a,r)=>a+r.weight,0);
        const delta=Math.abs(times[i]-t);
        best.push({t,parent,score:(parent?.score||0)+weight-delta*.009-(delta?.03:0)});
      }
      prev=best;
    }
    const result=[];
    let node=prev.reduce((a,b)=>a.score>=b.score?a:b);
    for(let i=times.length-1;i>=0;i--){
      result[i]=node.t;
      if(times[i]!==node.t){changes++;minutes+=Math.abs(times[i]-node.t)}
      node=node.parent;
    }
    return result;
  };
  return {out:solve(false),back:solve(true),changes,minutes};
}
