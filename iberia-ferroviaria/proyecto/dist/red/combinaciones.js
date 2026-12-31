import {findConnections,sortOptions} from './enlaces.js';
import {coordinates} from './geo.js';
import {getGeometry} from './catalogo.js';
import {newLine} from './lineas.js';
import {icon,esc,ib,btn,tabs,sub,blurb,clock,date,num,travelTime,pair,empty,color,notice,initial} from './ui.js';

const palette=['#117f79','#d2762b','#764b91'];
const hour=n=>clock(n)+(n>=1440?' (+1)':'');
const station=(g,i)=>g.cat.name(g.cat.byIndex[i].id,g.s);
const label=x=>x.changes?x.changes===1?'1 cambio':x.changes+' cambios':'Directo';
const marginOf=p=>p.margin||12;
const maxChanges=p=>p.maxChanges??1;
const endpoints=(g,q)=>g.cat.name(q.station,g.s)+' → '+g.cat.name(q.to,g.s);

function calculation(g,p){
  const q=p.query;
  if(!q)return [];
  const key=maxChanges(p)+'-'+marginOf(p);
  if(p.computed!==key){
    p.results=findConnections(g.cat,{...q,margin:marginOf(p),changes:maxChanges(p)});
    p.computed=key;
  }
  return p.results;
}
function alternatives(g,p){
  const q=p.query;
  if(!q)return;
  const sort=p.sort||'arrival',results=sortOptions(calculation(g,p),sort);
  const a=g.cat.node(q.station,g.s),b=g.cat.node(q.to,g.s);
  const date0=g.cat.feed.dates[q.day];
  const option=v=>{
    const legs=v.legs,badges=legs.map((l,i)=>`<i style="--stage:${palette[i]}">${esc(l.product)} ${esc(l.number)}</i>`).join(icon('arrow-right',12));
    const transfers=legs.slice(1).map(l=>station(g,l.from)).join(' · ');
    return `<button type="button" class="rail-option item" data-do="combination" data-id="${p.results.indexOf(v)}">
      <span class="flex split"><b>${hour(v.dep)} ${icon('arrow-right',15)} ${hour(v.arr)}</b><strong>${travelTime(v.minutes)}</strong></span>
      <span class="leg-badges">${badges}</span>
      <span class="flex split"><small>${esc(label(v)+(transfers?' en '+transfers:''))}</small>${icon('chevron-right',16)}</span>
    </button>`;
  };
  return {title:endpoints(g,q),overline:initial(date(date0,'hud'))+' · Desde las '+clock(q.from),cover:true,
    content:`<div class="stack">
       <div class="stack tight">
         ${sub('Transbordos máximos')}
         ${tabs('connect-changes',[[0,'Directo'],[1,'Uno'],[2,'Dos']],maxChanges(p))}
       </div>
       ${maxChanges(p)?`<div class="stack tight">
         ${sub('Tiempo mínimo de enlace')}
         ${tabs('connect-margin',[[8,'8 min'],[12,'12 min'],[20,'20 min'],[30,'30 min']],marginOf(p))}
       </div>`:''}
       <div class="stack tight">
         ${sub(num(results.length)+(results.length===1?' propuesta':' propuestas'))}
         ${tabs('connect-sort',[['arrival','Llegar antes'],['duration','Menos tiempo'],['departure','Salir antes']],sort)}
         <div>${results.slice(0,p.limit||24).map(option).join('')||empty('Sin combinación','Prueba con otra hora o amplía el número de transbordos.','clock-3')}</div>
         ${results.length>(p.limit||24)?btn('more-options','Mostrar más','chevron-down','','wide'):''}
       </div>
       ${blurb('Trenes publicados en el día elegido a partir de esa hora. El buscador descarta esperas de más de tres horas, viajes de más de 18 horas y combinaciones peores que otra disponible. Los enlaces son estimaciones, sin garantía comercial.')}
    </div>`,footer:btn('back','Cambiar estaciones o fecha','arrow-left','','wide'),
    focus:{ids:[q.station,q.to]},fit:()=>g.atlas.fit([coordinates(a),coordinates(b)],{maxScale:44})};
}
function combination(g,p){
  const v=p.option;
  if(!v)return;
  const pins=[],ids=[],paths=[],points=[],content=[];
  let incomplete=0;
  for(let i=0;i<v.legs.length;i++){
    const l=v.legs[i],row=g.cat.journey(l.id);
    if(!row)return;
    const c=row.calls,tracks=[],shade=palette[i];
    for(let j=l.j;j<l.k;j+=4){
      const e=g.cat.segment(c[j],c[j+4],row.kind);
      if(!e){incomplete++;continue}
      const path=getGeometry(e);
      if(path?.length){tracks.push(path);points.push(path[0],path.at(-1))}
    }
    const a=g.cat.byIndex[l.from],b=g.cat.byIndex[l.to];
    paths.push({main:true,paths:tracks,color:shade});
    if(i===0||l.walk){
      ids.push(a.id);points.push(coordinates(a));
      pins.push({node:a,id:a.id,soft:i!==0,label:'A',endpoint:i===0,color:shade});
    }
    ids.push(b.id);points.push(coordinates(b));
    pins.push({node:b,id:b.id,label:String.fromCharCode(66+i),endpoint:i===v.legs.length-1,color:shade});
    if(i){
      const wait=l.dep-v.legs[i-1].arr;
      content.push(`<div class="train-change">${icon(l.walk?'footprints':'arrow-left-right',17)}<div>
        <strong>${l.walk?'Cambio a pie':'Transbordo'} · ${travelTime(wait)}</strong>
        <small>${esc(l.walk?l.walk.title+' · se reservan al menos '+num(Math.max(p.margin,l.walk.minutes))+' min':station(g,l.from)+' · mínimo '+num(p.margin)+' min')}</small>
      </div>${a.plan?ib('visit','Ver estación en 3D','box',a.id,'small'):''}</div>`);
    }
    content.push(`<section class="leg-card" style="--stage:${color(shade)}">
      <button data-do="trip" data-id="${esc(l.id)}" class="flex split">
        <b>${esc(l.product)} ${esc(l.number)}</b><small>${travelTime(l.arr-l.dep)}</small>${icon('chevron-right',15)}
      </button>
      <button data-do="place" data-id="${esc(a.id)}"><time>${hour(l.dep)}</time><span>${esc(station(g,l.from))}</span></button>
      <button data-do="place" data-id="${esc(b.id)}"><time>${hour(l.arr)}</time><span>${esc(station(g,l.to))}</span></button>
    </section>`);
  }
  pins.sort((a,b)=>Number(!!b.endpoint)-Number(!!a.endpoint));
  const express=[v.legs[0].from,...v.legs.map(l=>l.to)].map(i=>g.cat.byIndex[i].id);
  const idea=!v.legs.some(l=>l.walk)&&v.changes>0?btn('direct-route','Estudiar servicio sin transbordo','route',express.join(','),'primary wide'):'';
  return {title:hour(v.dep)+' → '+hour(v.arr),overline:date(g.cat.feed.dates[p.day],'hud')+' · '+label(v),cover:true,
    content:`<div class="stack">
      <div>${pair('Tiempo total',travelTime(v.minutes))}${v.changes?pair('Tiempo de conexión',travelTime(v.wait)):''}</div>
      <div>${content.join('')}</div>
      ${incomplete?blurb('El mapa deja sin dibujar las secciones sin trazado documentado.','info'):''}
      ${blurb('Pulsa el número de tren para ver todas sus paradas o subir a bordo. Los tiempos de espera incluyen el desplazamiento entre andenes.')}
      ${idea}
    </div>`,footer:btn('back','Comparar propuestas','arrow-left','','wide'),
    focus:{ids,paths,pins,compactPins:true},fit:()=>g.atlas.fit(points,{maxScale:54})};
}
const change=(key,number=true)=>(g,id)=>{g.page[key]=number?+id:id;g.page.limit=24;g.render(false)};
export const panels={connections:alternatives,combination};
export const actions={
  'connect-search':g=>{
    const q={...g.schedule};
    if(q.arrivals)[q.station,q.to]=[q.to,q.station];
    if(!q.station||!q.to)return;
    g.open('connections','',{query:q});
  },
  'more-options':g=>{g.page.limit=(g.page.limit||24)+24;g.render()},
  'connect-margin':change('margin'),'connect-changes':change('maxChanges'),'connect-sort':change('sort',false),
  'combination':(g,id)=>g.open('combination',id,{option:g.page.results[+id],margin:marginOf(g.page),day:g.page.query.day}),
  'direct-route':(g,id)=>{
    newLine(g,id.split(','));
    notice('Comprueba qué tren puede cubrir el trayecto completo y ajusta el horario.','info');
  }
};
