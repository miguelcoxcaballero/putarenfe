// Planificación sobre los pasos GTFS. Cada etapa conserva los índices de
// subida y bajada del tren. No hay transbordos ficticios entre terminales.
import {addDays} from './catalogo.js';

// Pares separados por el propio GTFS dentro de un intercambiador.
// Los márgenes a pie son supuestos prudentes del juego. Nunca se enlazan
// dos recintos por tener la misma ciudad ni por la mera proximidad GPS.
export const INTERCHANGES=[
  ['18000','60000',24,'Atocha · Cercanías y alta velocidad'],
  ['54500','54413',18,'Málaga María Zambrano · Cercanías y larga distancia'],
  ['05451','13200',16,'Bilbao · La Concordia y Abando']
];
function interchanges(cat){
  const paths=new Map();
  for(const [a,b,minutes,title] of INTERCHANGES){
    const i=cat.indexes['st'+a],j=cat.indexes['st'+b];
    if(!Number.isInteger(i)||!Number.isInteger(j))continue;
    paths.set(i,{other:j,minutes,title});paths.set(j,{other:i,minutes,title});
  }
  return paths;
}
function stops(cat,id){
  return new Set(cat.options(id).map(code=>cat.indexes[code]).filter(Number.isInteger));
}
const add=(map,index,item)=>{
  const items=map.get(index);
  if(items)items.push(item);
  else map.set(index,[item]);
};
function leg(row,offset,j,k){
  const cc=row.calls;
  return {id:row.id,day:row.day,number:row.number,product:row.product,from:cc[j],to:cc[k],
    j,k,dep:offset+cc[j+2],arr:offset+cc[k+1]};
}
const canBoard=(row,j)=>!row.bus&&j<row.calls.length-4&&!(row.calls[j+3]&1);
const canExit=(row,j)=>j>0&&!(row.calls[j+3]&2);
function sale(ts,t){
  let a=0,b=ts.length;
  while(a<b){
    const c=(a+b)>>>1;
    if(ts[c].dep<t)a=c+1;
    else b=c;
  }
  return a;
}
// Se indexan los posibles últimos trenes desde el destino. Un tren que
// sale después puede llegar antes. Buscar solo la salida más próxima
// eliminaría enlaces útiles con trenes más rápidos.
function onward(ends,previous,margin,avoid){
  const arr=ends.get(previous.to);
  if(!arr)return null;
  let best=null;
  for(let i=sale(arr,previous.arr+margin);i<arr.length;i++){
    const c=arr[i];
    if(c.dep>previous.arr+180||best&&c.dep>=best.arr)break;
    if(c.id===previous.id||c.id===avoid||c.to===previous.from||c.dep<previous.arr+(c.walk?.minutes||0))continue;
    if(!best||c.arr<best.arr||c.arr===best.arr&&c.dep<best.dep)best=c;
  }
  return best;
}
const byDeparture=(a,b)=>a.dep-b.dep||a.arr-b.arr;
function displayOptions(choices){
  const seen=new Set(),results=[];
  for(const legs of choices){
    const first=legs[0],last=legs.at(-1),dep=first.dep,arr=last.arr;
    if(arr<dep||arr-dep>1080)continue;
    const key=legs.map(r=>[r.number,r.product,r.dep,r.from,r.arr,r.to].join('.')).join('/');
    if(seen.has(key))continue;
    seen.add(key);
    results.push({legs,dep,arr,changes:legs.length-1,minutes:arr-dep,
      wait:legs.reduce((s,t,i)=>i?s+t.dep-legs[i-1].arr:0,0)});
  }
  // Conservar los viajes directos. Eliminar un transbordo si un viaje
  // igual o mejor sale más tarde, llega antes y exige menos cambios.
  const fastest=[Infinity,Infinity,Infinity];
  const options=[];
  for(const item of results.sort((a,b)=>b.dep-a.dep||a.changes-b.changes||a.arr-b.arr||a.wait-b.wait)){
    if(item.changes&&fastest[item.changes]<=item.arr)continue;
    for(let i=item.changes;i<fastest.length;i++)fastest[i]=Math.min(fastest[i],item.arr);
    options.push(item);
  }
  return options;
}
export function findConnections(cat,{station,to,from=0,day=0,margin=12,changes=1}){
  const start=stops(cat,station),end=stops(cat,to);
  if(!start.size||!end.size||![...start].some(x=>!end.has(x)))return [];
  margin=Math.round(Math.max(5,Math.min(60,Number(margin)||12)));
  const tables=[],iso=cat.feed.dates[day];
  if(!iso)return [];
  for(const d of [-1,0,1]){
    const i=cat.feed.dates.indexOf(addDays(iso,d));
    if(i<0)continue;
    tables.push({table:cat.day(i),offset:d*1440});
  }
  const departures=new Map(),finishes=new Map(),choices=[],links=interchanges(cat);
  for(const {table,offset} of tables){
    if(offset<=0)for(const station of start){
      for(const [i,j] of table.byStop[station]){
        const row=table.rows[i],c=row.calls,minute=c[j+2]+offset;
        if(!canBoard(row,j)||minute<from||minute>=1440)continue;
        for(let k=j+4;k<c.length;k+=4){
          if(!canExit(row,k)||start.has(c[k])||c[k+1]<c[j+2])continue;
          const part=leg(row,offset,j,k);
          if(end.has(part.to)){choices.push([part]);break}
          if(changes)add(departures,part.to,part);
        }
      }
    }
    if(!changes)continue;
    for(const target of end)for(const [i,k] of table.byStop[target]){
      const row=table.rows[i],c=row.calls;
      if(row.bus||!canExit(row,k)||c[k+1]+offset<from+margin||c[k+1]+offset>2520)continue;
      for(let j=k-4;j>=0;j-=4){
        if(!canBoard(row,j)||start.has(c[j])||end.has(c[j])||c[j+2]+offset<from+margin||c[k+1]<c[j+2])continue;
        const ride=leg(row,offset,j,k),walk=links.get(c[j]);
        add(finishes,c[j],ride);
        if(walk)add(finishes,walk.other,{...ride,walk});
      }
    }
  }
  for(const rows of finishes.values())rows.sort(byDeparture);
  for(const [via,rows] of departures){
    if(!finishes.has(via))continue;
    for(const first of rows){
      const last=onward(finishes,first,margin);
      if(last)choices.push([first,last]);
    }
  }
  if(changes>=2){
    // Para dos transbordos, solo se examinan las paradas alcanzables
    // desde el origen. Cada posible tren intermedio se evalúa una vez.
    const candidates=[...departures].map(([via,firsts])=>[via,firsts,null]);
    for(const [via,firsts] of departures){
      const walk=links.get(via);
      if(walk)candidates.push([walk.other,firsts,walk]);
    }
    for(const [via,firsts,walk] of candidates){
      firsts.sort((a,b)=>a.arr-b.arr);
      const min=Math.max(margin,walk?.minutes||0);
      const early=firsts[0].arr+min,late=firsts.at(-1).arr+180;
      for(const {table,offset} of tables){
        for(const [i,j] of table.byStop[via]){
          const row=table.rows[i],c=row.calls,minute=c[j+2]+offset;
          if(!canBoard(row,j)||minute<early||minute>late)continue;
          let last=null,middle=null;
          for(let k=j+4;k<c.length;k+=4){
            if(!canExit(row,k)||c[k+1]<c[j+2])continue;
            if(end.has(c[k])||start.has(c[k]))break;
            if(last&&c[k+1]+offset>=last.arr||via===c[k]||!finishes.has(c[k]))continue;
            const candidate=leg(row,offset,j,k),result=onward(finishes,candidate,margin);
            if(result&&(!last||result.arr<last.arr)){middle=candidate;last=result}
          }
          if(!last)continue;
          let first=null;
          for(const item of firsts){
            if(item.arr>minute-min)break;
            if(item.arr<minute-180||item.id===row.id||item.id===last.id||first&&item.dep<=first.dep)continue;
            first=item;
          }
          if(first)choices.push([first,walk?{...middle,walk}:middle,last]);
        }
      }
    }
  }
  return displayOptions(choices).sort((a,b)=>a.arr-b.arr||a.changes-b.changes||b.dep-a.dep);
}
export function sortOptions(rows,sort='arrival'){
  return [...rows].sort((a,b)=>
    (sort==='duration'?a.minutes-b.minutes:sort==='departure'?a.dep-b.dep:0)||
    a.arr-b.arr||a.changes-b.changes||b.dep-a.dep);
}
