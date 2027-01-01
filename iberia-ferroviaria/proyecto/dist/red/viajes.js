import {boardingLink} from './embarque.js';
import {itinerary} from './recorrido.js';
import {coordinates,clamp,project,lengths,pointAt} from './geo.js';
import {planGeometry,planPoints} from './red.js';
import {callRows,journeyPaths,trainDuty,serviceDepartures,serviceArrivals} from './circulacion.js';
import {referenceDay,shortName,addDays} from './catalogo.js';
import {finder,visit} from './paradas.js';
import {template,chip} from './lineas.js';
import {fromSchedule,STOCK,productName,rowProduct,colorFor} from './material.js';
import {$,$$,icon,esc,ib,btn,row,tabs,sub,blurb,field,checked,selected,options,clock,readTime,date,money,signed,pct,num,short,setText,notice,progress,metric,ratio,pair,empty,color,disabled,labelMonth,distanceLabel,euro,initial,travelTime,signClass,toggle,saveFile,csv} from './ui.js';

const root=(g,id)=>({station:id||'mad',to:'',day:referenceDay(g.s.date,g.cat.feed),from:Math.max(0,Math.floor(g.s.minute/60)*60),number:'',scope:'',arrivals:false,limit:40,which:'real'});
const filters=[['','Todos los servicios'],['fast','Alta velocidad'],['ld','Larga y media distancia'],['local','Cercanías y vía estrecha']];
// La fecha de la partida decide la marca, igual que en los paneles de las estaciones.
const brandDay=(g,day)=>day===referenceDay(g.s.date,g.cat.feed)?g.s.date:g.cat.feed.dates[day];
const brand=(g,r)=>r.calls&&r.day!==undefined?rowProduct(r,brandDay(g,r.day)):r.product;
const times=(g,q)=>{
  if(q.which==='own'){
    const incoming=q.arrivals;
    const own=(incoming?serviceArrivals:serviceDepartures)(g.sim,q.station,q.from,4000);
    const match=q.to?g.cat.options(q.to,g.s):null;
    const rows=[];
    for(const row of own){
      if(q.number&&!row.number.includes(q.number)&&!row.product.toLowerCase().includes(q.number.toLowerCase()))continue;
      const duty=trainDuty(g.sim,row.id);
      if(!duty)continue;
      const offset=-duty.age,calls=duty.calls;
      const j=calls.findIndex(c=>c.id===row.station&&c.arrival+offset===row.arrival);
      if(j<0)continue;
      const options=incoming?calls.slice(0,j).reverse():calls.slice(j+1);
      const end=match?options.find(c=>match.includes(c.id)):options.at(-1);
      if(!end)continue;
      rows.push({row,station:g.cat.node(row.station,g.s),minute:incoming?row.arrival:row.dep,
        other:g.cat.node(end.id,g.s),otherTime:offset+(incoming?end.departure:end.arrival)});
    }
    return rows;
  }
  return g.cat.departures(q.station,q.day,{showArrivals:q.arrivals,from:q.from,scope:q.scope,number:q.number,destination:q.to,limit:Infinity});
};
function timetableRow(g,t,q){
  const r=t.row;
  return `<button data-do="trip" data-id="${esc(r.id)}" class="timetable-row item">
    <span><b>${clock(t.minute)}${t.minute>=1440?'<sup>+1</sup>':''}</b><small>${esc(r.number)}</small></span>
    <span><b>${esc(shortName(t.other.name))}</b><small>${esc(brand(g,r))} · ${esc(shortName(t.station.name))}</small></span>
    <span><time>${clock(t.otherTime)}</time><small>${travelTime(Math.abs(t.minute-t.otherTime))}</small></span>
    ${icon('chevron-right',14)}</button>`;
}
const searchStation=(g,n,action,title)=>{
  if(n)return `<button data-do="${action}-change" class="chosen-place"><span><small>${title}</small><b class="ell">${esc(g.cat.name(n,g.s))}</b></span>${icon('x',15)}</button>`;
  return finder(action,{filter:'service',placeholder:title,id:'search-'+action});
};
function results(g){
  const q=g.schedule,rows=times(g,q);
  const title=q.arrivals?'Llegadas':'Salidas';
  return `<div class="stack tight">
    ${sub(title+' · '+num(rows.length),btn('schedule-csv','CSV','download','','tiny ghost'))}
    <div>${rows.slice(0,q.limit).map(t=>timetableRow(g,t,q)).join('')||empty('Sin circulaciones','Cambia la estación, la hora o el día de referencia.','clock-3',btn('first-hour','Ver todo el día','sun','','tiny'))}</div>
    ${q.limit<rows.length?btn('later-slots','Mostrar más','chevron-down','','wide'):''}
  </div>`;
}
function calendar(g,q,table){
  const {dates}=g.cat.feed,sorted=dates.slice().sort(),i=sorted.indexOf(table.date);
  const on=referenceDay(g.s.date,g.cat.feed);
  const go=(step,label)=>btn('time-day',label,'chevron-'+(step<0?'left':'right'),dates.indexOf(sorted[i+step]),'tiny',disabled(!sorted[i+step]));
  const select=sorted.map(day=>[dates.indexOf(day),initial(date(day,'wd'))+' '+date(day)]);
  return `<div class="timetable-days">
    <div>${go(-1,'Anterior')}<select data-query="day" aria-label="Fecha del horario publicado">${options(select,q.day)}</select>${go(1,'Siguiente')}</div>
    <div><small>${num(table.rows.filter(r=>!r.section).length)} servicios · GTFS</small>${q.day===on?`<small>${table.date===g.s.date?'Fecha de la partida':'Día de referencia'}</small>`:btn('time-day','Volver al día de referencia','calendar-days',on,'tiny ghost')}</div>
  </div>`;
}
function schedules(g,p){
  if(!g.schedule||p.id&&p.id!==g.schedule.last)g.schedule={...root(g,p.id),last:p.id};
  const q=g.schedule,real=q.which==='real',table=g.cat.day(q.day);
  const station=g.cat.node(q.station,g.s),to=g.cat.node(q.to,g.s);
  const content=`<div class="stack">
    ${tabs('time-source',[['real','Horarios reales'],['own','Mi red']],q.which)}
    ${real?calendar(g,q,table):''}
    <div class="consulta"><div class="stack tight">
      ${searchStation(g,q.station,'time-from','Estación de consulta')}
      ${searchStation(g,q.to,'time-to',q.arrivals?'Filtrar por origen':'Filtrar por destino')}
      ${q.to&&q.station?btn('reverse-time','Intercambiar','arrow-up-down','','tiny ghost'):''}
      <div class="two">${field('Desde las',`<input type="time" data-query="from" id="query-hour" value="${clock(q.from)}">`)}
        ${field('Número o servicio',`<input type="search" data-query="number" id="query-product" placeholder="AVE, 00621…" value="${esc(q.number)}">`)}</div>
      ${real?`<select aria-label="Tipo de servicio" data-query="scope">${options(filters,q.scope)}</select>`:''}
      ${real&&q.station&&q.to?btn('connect-search','Buscar viaje con enlaces','arrow-left-right','','soft wide'):''}</div>
      <div class="stack tight">${tabs('time-side',[['depart','Salidas'],['arrive','Llegadas']],q.arrivals?'arrive':'depart')}
      <section id="gt-results">${station?results(g):blurb('Elige la estación de consulta.')}</section></div></div>
  </div>`;
  return {title:'Horarios',head:ib('time-info','Fuentes y días de referencia','info','','small'),cover:true,content,
    footer:g.preview?`<div class="actions even">${btn('title','Menú','arrow-left')}${btn('claim','Jugar','play','','primary')}</div>`:
      real?`<div class="flex split"><span class="smallprint">Datos publicados · Sin tiempo real</span>${ib('time-info','Fuentes','info','','small')}</div>`:'',
    focus:{ids:[q.station,q.to].filter(Boolean)},fit:()=>{if(to&&station)g.atlas.fit([coordinates(to),coordinates(station)])}};
}
function patch(g,values){
  Object.assign(g.schedule,{limit:40},values);g.render(true);
}
function clear(g,which){
  patch(g,which==='time-to'?{to:''}:{station:''});
  $('#search-'+which)?.focus();
}
function scheduleCSV(g){
  const q=g.schedule;
  const rows=times(g,q);
  const date0=q.which==='real'?g.cat.feed.dates[q.day]:g.s.date;
  const cells=[['Fecha','Servicio','Número','Estación','Hora',q.arrivals?'Origen':'Destino','Hora en la otra estación']];
  for(const t of rows)cells.push([date0,brand(g,t.row),t.row.number,t.station.name,clock(t.minute),t.other.name,clock(t.otherTime)]);
  saveFile('horarios-'+date0+'.csv',csv(cells),'text/csv;charset=utf-8');
}
export function input(g,el,value,finished){
  if(!el.dataset.query||!g.schedule)return;
  const key=el.dataset.query;
  if(!finished&&key!=='number')return true;
  if(key==='day'){patch(g,{day:+value});return true}
  if(key==='from')value=Number.isFinite(readTime(value))?readTime(value):0;
  Object.assign(g.schedule,{[key]:value,limit:40});
  if(g.schedule.station)$('#gt-results').innerHTML=results(g);return true;
}
function details(g,id){
  const rt=g.cat.journey(id),own=rt?null:trainDuty(g.sim,id);
  if(!rt&&!own)return;
  const calls=rt?callRows(g.cat,rt):own.calls,model=rt?fromSchedule(rt,g.cat):own.model;
  const ref=!!rt,start=rt?rt.dep:own.start,end=rt?rt.arr:own.end,number=rt?rt.number:own.number;
  const product=rt?brand(g,rt):own.product;
  const tint=ref?colorFor(model,g.s.date):own.service.color;
  const paths=rt?journeyPaths(g.cat,rt):planGeometry(own.service.plan);
  const ids=calls.map(c=>c.id),nodeIds=ids.filter(k=>g.cat.node(k,g.s));
  const points=paths.length?paths.flat():ids.map(k=>coordinates(g.cat.node(k,g.s)));
  return {id,rt,own,calls,model,ref,start,end,number,product,tint,paths,ids:nodeIds,points,delay:own?.delay||0};
}
function currentLeg(g,a){
  const t=g.time+(g.playback?0:a.own?a.own.age:a.end>=1440&&g.time<a.end-1440?1440:0);
  const active=!a.own||g.sim.byDuty.has(a.id)||g.sim.byNight.has(a.id)||!!g.playback;
  const i=a.calls.findIndex(c=>c.arrival+a.delay>t);
  const inMotion=active&&i>0&&t>=a.start+a.delay;
  return {t,active,i,inMotion,leg:inMotion?a.calls[i-1]:null};
}
function liveStatus(g,a){
  const {t,active:live,leg}=currentLeg(g,a);
  const prev=a.start+a.delay>t,after=a.end+a.delay<t;
  const next=live&&!prev&&!after?a.calls.findIndex(c=>c.arrival+a.delay>t):-1;
  const fraction=clamp((t-a.start-a.delay)/Math.max(1,a.end-a.start),0,1);
  const message=!live?'Hoy no circula':prev?'Salida a las '+clock(a.start+a.delay):after?'Trayecto terminado':next>0?'Siguiente · '+g.cat.name(a.calls[next].id,g.s):'En la estación';
  return `<div class="stack tight">
    <div class="flex split"><b class="ell">${esc(message)}</b><time>${clock(next>0?a.calls[next].arrival+a.delay:t)}</time></div>
    ${ratio(fraction,'','Avance del tren')}
    ${leg?.freight?pair('Carga neta',num(leg.tonnes)+' t · '+num(leg.teu)+' TEU'):leg&&a.own?pair('A bordo',num(leg.onboard)+' viajeros · '+pct(leg.occupancy,1)):''}
    <div class="flex split"><small class="weak">${g.playback?'Reproducción del viaje':a.ref?'Horario publicado':'Reloj de la partida'}</small>
       <small class="${a.delay?'warn':'positive'}">${a.delay?'Demora · '+a.delay+' min'+(a.own?.weather?' · '+esc(a.own.weather):''):a.ref?'Sin datos de demora':live?'En hora':''}</small></div>
    </div>`;
}
function journey(g,p){
  const a=details(g,p.id);if(!a)return;
  p.train=a;
  const {rt,own,model,number,product,start,end,paths,ids,tint,calls}=a,m=STOCK[model],ref=!!rt;
  const canPlay=!rt?.bus&&paths.length>0;
  const rows=calls.map((c,i)=>{
    const n=g.cat.node(c.id,g.s),last=i===calls.length-1;
    return `<li class="stop-row" data-call="${i}"><i></i>
      <button data-do="place" data-id="${esc(c.id)}"><span><b>${esc(shortName(n.name))}</b>
      <small>${esc(i===0?'Origen':last?'Destino':c.pick===false&&c.drop===false?'Punto de control':c.pick===false?'Solo bajada':c.drop===false?'Solo subida':n.code||'Parada')}</small></span>
      <em>${i?clock(c.arrival):''}${i&&!last&&c.departure!==c.arrival?' · ':''}${!i||!last&&c.departure!==c.arrival?clock(c.departure):''}</em></button>
      ${n.plan?ib('visit','Entrar en 3D','box',n.id,'small'):''}</li>`;
  }).join('');
  return {title:product+' '+number,overline:rt?.rival?'Competencia':ref?'GTFS · '+date(g.cat.feed.dates[rt.day]):'Servicio '+own.service.id,
    head:ib('fit-trip','Centrar recorrido','scan','','small'),cover:true,content:`<div class="stack">
      <div class="trip-endpoints"><div><b>${clock(start)}</b><span>${esc(g.cat.name(ids[0],g.s))}</span></div>
        <small>${travelTime(end-start)}${icon('arrow-right',16)}</small>
        <div><b>${clock(end)}${end>=1440?'<sup>+1</sup>':''}</b><span>${esc(g.cat.name(ids.at(-1),g.s))}</span></div></div>
      <section id="duty-status">${liveStatus(g,a)}</section>
      ${own&&!g.playback&&!own.age&&start+a.delay>g.s.minute?boardingLink(g,own.service,a.id):''}
      ${own&&g.sim.byDuty.get(a.id)?.baseDelay>5?row('incident-train',a.id,'Parte de circulación',g.sim.byDuty.get(a.id).reply?'Respuesta registrada':a.start>=g.s.minute?'Puedes intervenir en origen':'Salida cerrada','radio'):''}
      ${m?`<button data-do="trip-view" data-id="${esc(a.id)}" class="model-choice">
        ${g.photos.image('train-photos/'+m.photo,g.s.date,m.name,'',true)}<span><small>${ref?'Material estimado':'Material asignado'}</small><b>${esc(m.name)}</b></span>${icon('box',17)}</button>`:''}
      ${ref&&!rt.bus&&paths.length<calls.length-1?blurb('Hay tramos sin geometría disponible. Solo se representan los recorridos documentados.','info'):''}
      ${ref&&calls.some(c=>c.edge?.source==='IGN IGR-RT')?blurb('El mapa usa el eje de referencia del IGN en parte del recorrido. La vía concreta puede cambiar por obras.','map'):''}
      ${rt?.bus?blurb('Este viaje se presta por carretera. No admite material ferroviario.','bus'):''}
      <div>${sub(calls.length+' paradas',rt?.rival?btn('rivals','Competencia','users',rt.rival,'tiny ghost'):ref&&!rt.bus?btn('trip-template','Usar en mi red','copy',p.id,'tiny ghost'):own&&g.sim.service(own.service.id)?btn('line',own.service.id,'route',own.service.id,'tiny ghost'):'')}
        <ol class="stop-list" style="--ink-line:${color(tint)}">${rows}</ol></div>
      ${ref?blurb('Los horarios son los publicados por el operador. La posición se interpola entre paradas.','info'):''}
    </div>`,footer:canPlay?`<div class="actions even">${btn('play-trip',g.playback?'Volver al reloj':'Reproducir',g.playback?'clock-3':'play',a.id)}
      ${btn('follow',g.follow?'Dejar de seguir':'Seguir tren',g.follow?'locate-off':'locate',a.id,'primary tall')}</div>`:'',
    fit:()=>g.atlas.fit(a.points,{maxScale:55}),
    focus:{unit:a.id,id:own?.service.id,ids,paths:[{main:true,paths,color:color(tint)}],pins:ids.map((k,i)=>({node:g.cat.node(k,g.s),soft:true,color:color(tint)}))}};
}
function playTrip(g,id,follow=true){
  const a=g.page.train;
  if(!a)return;
  if(g.playback){
    g.stopPlayback();g.render();return;
  }
  const old=g.speed;
  g.playback={ref:a.ref,day:a.rt?.day,t:a.start+a.delay,end:a.end+a.delay,previous:old};
  g.setSpeed(2);g.render();
  if(follow&&g.follow!==id)track(g,id);
}
function track(g,id){
  if(g.follow===id){g.stopFollow();return}
  let u=g.traffic.unit(id,g.time,!!g.playback);
  if(u?.waiting||!u){
    if(!g.playback)playTrip(g,id,false);
    u=g.traffic.unit(id,g.time,!!g.playback);
  }
  if(!u)throw Error('En este momento no hay una posición disponible.');
  if(!g.speed)g.setSpeed(1);
  g.follow=id;
  if(g.mobile){g.folded=true;g.render()}
  g.atlas.fit([u.position.point],{pitch:.76,scale:Math.max(g.atlas.cam.scale,15),time:510});
  followChanged(g);followTick(g,u);
}
export function followTick(g,u){
  const n=$('#follow-info');if(!n)return;
  if(n.hidden||!n.children.length){
    n.hidden=false;
    n.innerHTML=`<button data-do="follow" data-id="${esc(u.id)}" class="chrome chasing">${icon('train-front',18)}
      <span>${esc(u.label)}</span><b></b>${icon('x',14)}</button>`;
  }
  setText($('b',n),num(u.position.kmh||0)+' km/h');
}
export function followChanged(g){
  const main=$('.panel-foot [data-do=follow]');
  if(main)main.innerHTML=icon(g.follow?'locate-off':'locate',17)+'<span>'+(g.follow?'Dejar de seguir':'Seguir tren')+'</span>';
}
export function tick(g,newDay,plans){
  if(g.page.kind!=='journey')return;
  if(newDay||plans){g.render();return}
  const a=g.page.train,n=$('#duty-status');
  if(!a||!n)return;
  n.innerHTML=liveStatus(g,a);
  if(a.own&&!g.playback&&a.start+a.delay<=g.s.minute)$('#sheet .board-at')?.remove();
  const {i}=currentLeg(g,a);
  for(const el of $$('[data-call]'))el.classList.toggle('active',Number(el.dataset.call)===i);
}
export const panels={schedules,journey};
export const actions={
  'trip':(g,id)=>g.open('journey',id),
  // Se ha salido de una estación dentro del tren: el viaje sigue desde ese andén.
  'ride':async(g,value)=>{
    const [id,from]=value.split('|');
    g.open('journey',id,{focus:false});
    return actions['trip-view'](g,id,from);
  },
  'trip-view':async(g,id,from)=>{
    const a=details(g,id);
    if(!a?.model||a.rt?.bus)return;
    const {leg,active,t}=currentLeg(g,a);
    const info={model:a.model,product:a.product,number:a.number,
      destination:g.cat.name(a.ids.at(-1),g.s),origin:g.cat.name(a.ids[0],g.s),
      line:a.own?.service.name||a.rt?.product||''};
    if(a.own)Object.assign(info,{occupancy:active?leg?.occupancy||0:0,onboard:leg?.onboard||0});
    const m=STOCK[a.model];
    if(m?.freight){
      const load=leg||a.calls[0];
      Object.assign(info,{freight:true,teu:load.teu||0,tonnes:load.tonnes||0,occupancy:load.occupancy||0,coches:13});
    }
    if(a.points.length>1){
      const session=g.session;
      const here=from&&a.calls.slice(0,-1).find(c=>c.id===from);
      const route=await itinerary(g,a,here?(here.departure??here.arrival)+a.delay+.4:active?t:a.start);
      if(!g.ready||g.session!==session||g.viewer||g.page?.id!==id)return;
      if(route){
        info.recorrido=route;info.journey=true;
      }
      const cum=lengths(a.points),km=cum.at(-1),point=pointAt(a.points,cum,route?km*route.pk/route.km:km*.5);
      const current=g.atlas.units?.find(unit=>unit.id===a.id)?.position;
      const speed=current?.kmh||Math.min(m?.speed||100,km*60/Math.max(1,a.end-a.start));
      if(point)Object.assign(info,{speed,lon:point[0],lat:point[1],altitude:g.atlas.surface.raw(...project(point))});
    }
    return visit(g,'',info.journey?m.freight?'cabina':'ventanilla':'home',info);
  },
  'time-day':(g,id)=>{if(g.cat.feed.dates[+id])patch(g,{day:+id})},
  'time-source':(g,id)=>patch(g,{which:id}),
  'time-side':(g,id)=>patch(g,{arrivals:id==='arrive'}),
  'time-from':(g,id)=>patch(g,{station:id}),
  'time-to':(g,id)=>patch(g,{to:id}),
  'time-from-change':g=>clear(g,'time-from'),
  'time-to-change':g=>clear(g,'time-to'),
  'reverse-time':g=>patch(g,{station:g.schedule.to,to:g.schedule.station}),
  'first-hour':g=>patch(g,{from:0}),
  'later-slots':g=>patch(g,{limit:g.schedule.limit+50}),
  'schedule-csv':g=>scheduleCSV(g),
  'time-info':g=>g.modal('sources-time','Horarios reales',`<div class="stack"><p>Se incluyen los horarios públicos de alta velocidad, larga y media distancia y Cercanías de España. Puedes ver cada recorrido, filtrar por destino, exportar la tabla y utilizar las paradas en una nueva línea.</p>
    ${pair('Días publicados',num(g.cat.feed.dates.length))}
    ${pair('Circulaciones',num(g.cat.feed.journeys.reduce((n,rows)=>n+rows.length,0)))}
    ${pair('Estaciones',num(g.cat.feed.stations.length))}
    ${g.cat.feed.sources.map(s=>pair(s.file||'GTFS',date(s.generated))).join('')}
    ${blurb('Fuera de las fechas disponibles se usa el mismo día de la semana de referencia. Nochevieja, Año Nuevo y Reyes tienen horario especial. Los modelos, la posición y las vías de salida son estimaciones, sin seguimiento en directo.')}
    <details><summary>Servicios por fecha</summary>${g.cat.feed.dates.slice().sort().map(day=>pair(initial(date(day,'paper')),num(g.cat.feed.journeys[g.cat.feed.dates.indexOf(day)].length))).join('')}</details>
    <a class="btn" href="https://data.renfe.com/" target="_blank" rel="noopener">Datos abiertos del operador ${icon('external-link',15)}</a></div>`),
  'play-trip':(g,id)=>playTrip(g,id),
  'follow':(g,id)=>track(g,id),
  'fit-trip':g=>{g.stopFollow();g.atlas.fit(g.page.train.points,{maxScale:55})},
  'trip-template':g=>{
    const a=g.page.train;if(!a||!a.ref)return;
    const stops=a.calls.filter(c=>c.pick||c.drop).map(c=>c.id);
    template(g,stops,a.model,a.id,a.start);
  }
};
