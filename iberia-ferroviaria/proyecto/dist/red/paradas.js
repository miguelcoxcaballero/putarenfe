import {vista} from '../complementos/memoria.js';
import {ficha,galeria,fotoEstacion} from './ventanas.js';
import {compite} from './competencia.js';
import {cargoPanel,terminalSheet} from './mercancias.js';
import {localWeather,normals} from './tiempo.js';
import {file,unproject,clamp,coordinates,distance} from './geo.js';
import {shortName,addDays,referenceDay,stationId} from './catalogo.js';
import {board,serviceDepartures,tablonDelDia,visitBoard,visitDayBoard,visitPasos} from './circulacion.js';
import {productName,STOCK,trainColor} from './material.js';
import {stationSnapshot,assumeStation,manageStation} from './terminales.js';
import {resolveStation,simulateTraffic} from '../estaciones/layout.js';
import {tableroHTML,actualizaTablero} from '../complementos/pantallas/adif.js';
import {accesoDe,variosAccesos,viaDe} from '../complementos/pantallas/accesos.js';
import {juntaDia} from '../complementos/pantallas/dia.js';
import {abreFaja} from './carga.js';
import * as S from '../complementos/estacion-viva/index.js';
import {$,$$,icon,esc,ib,btn,row,tabs,sub,blurb,field,checked,selected,options,clock,readTime,date,money,signed,pct,num,short,setText,notice,progress,metric,ratio,pair,empty,color,disabled,labelMonth,distanceLabel,euro,initial} from './ui.js';

const tag=label=>`<span class="tag">${esc(label)}</span>`;
const kind=n=>n.cargo?'container':n.kind==='city'?'building-2':n.kind==='town'?'map-pin':n.kind==='new'?'map-pin-plus':n.plan?'box':'train-front';
const code=n=>n.code?', '+n.code:'';
const label=n=>n.cargo?'Terminal de mercancías':n.kind==='city'?n.stations.length+(n.stations.length===1?' estación, ':' estaciones, ')+short(n.population)+' hab.':n.kind==='town'?'Núcleo, '+num(n.population)+' habitantes':n.kind==='new'?'Estación de tu red':'Estación'+code(n);
const planLabel=(cat,plan)=>{
  const stat=cat.stats[plan.id];
  return stat?stat[0]+(stat[0]===1?' vía, ':' vías, ')+stat[1]+(stat[1]===1?' andén, ':' andenes, ')+stat[2]+(stat[2]===1?' nivel':' niveles'):'Visita 3D';
};
const shortLabel=n=>shortName(n.name);
export function finder(action,{filter='all',placeholder='Buscar ciudad o estación',id='',value='',inline=false,limit=9,label=''}={}){
  return `<div class="finder ${inline?'inline':''}">
    ${label?'<label for="'+esc(id||'find-'+action)+'">'+esc(label)+'</label>':''}
    <div class="finder-field">${icon('search',17)}
    <input type="search" autocapitalize="off" autocomplete="off" spellcheck="false" aria-label="${esc(label||placeholder)}" enterkeyhint="search" data-find="${action}" data-filter="${filter}" data-limit="${limit}" id="${esc(id||'find-'+action)}" value="${esc(value)}" placeholder="${esc(placeholder)}"></div>
    <div class="finder-results" hidden></div></div>`;
}
const searchRow=(action,n)=>row(action,n.id,n.name,label(n),kind(n),n.plan?tag('3D'):'');
export function results(g,el){
  if(!el)return;
  const needle=el.value.trim(),box=el.closest('.finder'),output=$('.finder-results',box),action=el.dataset.find;
  box.closest('#sheet.editing')?.classList.toggle('searching',!!needle);
  if(!needle){output.hidden=true;output.replaceChildren();if(box.classList.contains('inline'))$('#default-find')?.removeAttribute('hidden');return}
  const items=g.cat.search(needle,{filter:el.dataset.filter,state:g.s,limit:Number(el.dataset.limit)||10});
  const found=items.length?items.map(n=>searchRow(action,n)).join(''):empty('Sin coincidencias','Prueba con otro nombre o el código de la estación.','search');
  output.innerHTML=found;output.hidden=false;
  if(box.classList.contains('inline'))$('#default-find')?.setAttribute('hidden','');
  output.scrollTop=0;
  // En pantallas bajas los resultados quedaban debajo del pie de la ficha.
  const body=box.closest('.panel-body')?.getBoundingClientRect(),over=body?output.getBoundingClientRect().bottom+8-body.bottom:0;
  if(over>0)box.closest('.panel-body').scrollTop+=Math.min(over,box.getBoundingClientRect().top-body.top-8);
}
export function enter(g,el){
  if(!el.dataset.find)return false;
  const b=$('.finder-results:not([hidden]) button',el.closest('.finder'));if(b)b.click();else results(g,el);
  return true;
}
export function closeSearch(){
  let any=false;
  for(const node of $$('.finder:not(.inline) .finder-results:not([hidden])')){
    node.hidden=true;any=true;
  }
  return any;
}
export function input(g,el,value,finished){
  if(el.dataset.find&&!finished){results(g,el);return true}
  if(el.dataset.policy&&finished){
    const k=el.dataset.policy;
    const v=['limpieza','renta'].includes(k)?Number(value):value;
    manageStation(g.sim,g.page.id,'policy',{[k]:v});
    g.changed();return true;
  }
  return false;
}
// Estaciones con modelo propio y luz calculada. Encabezan la lista de visitas.
const detailed=new Set();
if(typeof document!=='undefined')fetch(new URL('../complementos/estaciones3d/modelos/indice.json',import.meta.url))
  .then(r=>r.ok?r.json():null).then(d=>{for(const id of Object.keys(d?.estaciones||{}))detailed.add(id)}).catch(()=>{});
function stationRow(g,n){
  const traffic=g.sim.ops.totals[n.id],plan=n.plan;
  const detail=plan?planLabel(g.cat,plan):traffic?num(traffic.travelers)+' viajeros estimados':'Estación'+code(n);
  return `<div class="station-row item">
    <button class="where" data-do="place" data-id="${esc(n.id)}">${icon(kind(n),18)}<span><b>${esc(shortName(n.name))}</b><small>${esc(detail)}</small></span></button>
    ${plan?btn('visit','3D','box',n.id,'mini-3d tiny'):ib('schedules','Horarios','clock-3',n.id,'small')}</div>`;
}
export function planNode(cat,p){
  return cat.byCode[p.id]||cat.stations.find(n=>n.plan?.id===p.id)||cat.node(stationId(p.id))||null;
}
function lookup(g){
  const {cat}=g;
  const popular=['mad','bcn','vlc','sev','zar','bil','mal','ovi','leo'].map(k=>cat.node(k)).filter(Boolean);
  return {title:'Buscar en el mapa',content:`<div class="stack">
    ${finder('find-place',{id:'find-all',inline:true,limit:40,placeholder:'Pueblo, ciudad, estación o código'})}
    <div id="default-find">${sub('Destinos frecuentes')}\n${popular.map(n=>searchRow('find-place',n)).join('')}</div>
    </div>`,after:(_,__,enter)=>{if(enter)$('#find-all').focus({preventScroll:true})}};
}
function stations(g,p){
  const {cat,sim,s}=g;
  const own=Object.keys(s.stations).map(k=>cat.node(k,s)).filter(Boolean);
  const served=Object.keys(sim.ops.totals).map(k=>cat.node(k,s)).filter(n=>n&&!n.cargo)
    .sort((a,b)=>sim.ops.totals[b.id].travelers-sim.ops.totals[a.id].travelers);
  const tab=p.tab||'plans',plans=cat.plans.map(plan=>planNode(cat,plan)).filter(Boolean);
  const choices=[['plans','En 3D'],['served','Con servicio'],['manage','En gestión']];
  const count=p.count||18;
  let section='';
  if(tab==='plans'){
    const rows=[...new Map(plans.map(n=>[n.plan?.id,n])).values()];
    const best=rows.filter(n=>detailed.has(String(n.plan?.id))),others=rows.filter(n=>!best.includes(n));
    section=`${best.length?`<div>${sub('Modeladas al detalle',tag(num(best.length)))}
      ${galeria(best.map(n=>ficha({accion:'visit',id:n.id,titulo:shortName(n.name),imagen:fotoEstacion(n.plan.id),nota:planLabel(g.cat,n.plan)})))}</div>`:''}<div>${sub(best.length?'Las demás estaciones':'Recorrer una estación',tag(num(others.length)+' modelos'))}
      ${galeria(others.slice(0,count).map(n=>ficha({accion:'visit',id:n.id,titulo:shortName(n.name),imagen:fotoEstacion(n.plan.id),nota:planLabel(g.cat,n.plan)})),'chica')}
      ${count<others.length?btn('more-stations','Mostrar más','chevron-down','','wide'):''}</div>`;
  }else if(tab==='manage'){
    section=own.length?`<div>${sub('Mis estaciones')}${own.map(n=>{
      const e=s.stations[n.id];return row('management',n.id,n.name,e.evento?'Hay una decisión pendiente':num(e.obras.length)+' mejoras en curso, '+money(e.caja/1e6),'landmark',tag(num(e.reputacion,1)+' / 100'));
    }).join('')}</div>`:empty('Tu primera estación','Abre la ficha de una estación para gestionar los turnos, las obras y los locales.','landmark',btn('station-tab','Elegir estación','arrow-left','plans','primary'));
  }else{
    section=served.length?`<div>${sub('Tráfico de tu red',tag(served.length+' estaciones'))}
      ${served.map(n=>row('place',n.id,n.name,num(sim.ops.totals[n.id].travelers)+' viajeros en tus trenes, '+sim.ops.totals[n.id].lines.length+' líneas',kind(n),n.plan?tag('3D'):'')).join('')}</div>`:
      empty('Aún no hay servicios','Une dos estaciones para empezar.','train-front',btn('new-line','Crear línea','plus','','primary'));
  }
  return {title:'Estaciones',cover:true,content:`<div class="stack">${tabs('station-tab',choices,tab)}
    ${finder('place',{filter:tab==='plans'?'plans':'station',inline:true,placeholder:tab==='plans'?'Buscar entre las estaciones 3D':'Nombre o código de estación',limit:48})}
    <div id="default-find">${section}</div></div>`,
    footer:g.preview?`<div class="actions even">${btn('title','Menú','arrow-left')}${btn('claim','Jugar','play','','primary')}</div>`:''};
}
const serviceLabel=(g,l)=>`<button data-do="line" data-id="${esc(l.id)}" class="row"><i class="line-chip" style="--ink-line:${color(l.color)}">${esc(l.id)}</i>
  <span><b>${esc(l.name)}</b><small>${num(l.count)} por sentido, ${esc(STOCK[l.model].name)}</small></span>${icon('chevron-right',17)}</button>`;
// El tablón de la ficha es el mismo que cuelga en la estación 3D. La vía sale del
// mismo reparto que usa la visita, así que coincide al entrar.
// Lengua propia en la megafonía, según la provincia del municipio más cercano.
const LENGUAS={ca:['08','17','25','43'],va:['03','12','46'],gl:['15','27','32','36'],eu:['01','20','48']};
export function lenguaDe(cat,n){
  if(!Number.isFinite(n?.lon))return null;
  const prov=String(cat.towns.near([n.lon,n.lat],25)[0]?.row[5]||'').slice(0,2);
  return Object.keys(LENGUAS).find(k=>LENGUAS[k].includes(prov))||null;
}
const plans=new Map();
function platforms(g,id,data){
  const plan=g.cat.node(id,g.s)?.kind==='city'?null:g.cat.plan(id,g.s);
  if(!plan)return null;
  let q=plans.get(plan.id);
  if(!q){
    plans.set(plan.id,q={});
    resolveStation({station:plan.id}).then(r=>{q.layout=r.layout;refreshBoard(g)}).catch(()=>{});
  }
  if(!q.layout)return null;
  try{
    const rows=simulateTraffic(q.layout,{minute:g.s.minute,departures:data.departures,arrivals:data.arrivals},q.rows);
    q.rows=rows;
    return new Map(rows.filter(r=>!r.arrivalOnly).map(r=>[String(r.id)+'@'+Math.round(r.dep),r.platform]));
  }catch{return null}
}
function boardData(g,id){
  const {s,cat,sim}=g,data=board(cat,sim,id,s.date,s.minute);
  const via=platforms(g,id,data);
  // Los próximos llevan la vía del reparto. El resto del día se ve al desplazar la pantalla.
  const cerca=data.departures.map(t=>({...t,key:t.id+'@'+Math.round(t.dep),platform:via?.get(String(t.id)+'@'+Math.round(t.dep))||''}));
  const {filas,inicio}=juntaDia(tablonDelDia(cat,sim,id,s.date,s.minute),cerca,s.minute);
  if(!filas.length)return null;
  const buttons=filas.map(t=>`<button type="button" data-do="trip" data-id="${esc(t.id)}" aria-label="${esc([clock(t.dep),t.destination,t.product+' '+t.number,t.platform&&'vía '+t.platform,t.delay>0&&'retraso de '+Math.round(t.delay)+' minutos'].filter(Boolean).join(', '))}"></button>`).join('');
  const plan=cat.plan(id,s)?.id??id;
  return {data,buttons,options:{acceso:variosAccesos(plan)?r=>accesoDe(plan,r):null,viaDe:(r,f)=>viaDe(plan,r,f),modo:'salidas',filas,inicio,visibles:Math.min(7,filas.length),fecha:s.date,minuto:s.minute,reloj:()=>g.s.minute}};
}
function refreshBoard(g){
  const box=$('#live-departures');
  if(!box||g.page.kind!=='place')return;
  const q=boardData(g,g.page.id);
  if(!q||!actualizaTablero(box,q.options,q.buttons))box.innerHTML=stopBoard(g,g.page.id,q);
}
function stopBoard(g,id,q=boardData(g,id)){
  if(!q)return '';
  return `<div>${sub('Próximas salidas',btn('schedules','Ver horario','clock-3',id,'ghost tiny'))}
    ${tableroHTML(q.options,q.buttons)}
    <small class="smallprint">${q.data.source==='scheduled'?'Horario de referencia, ':'Tus trenes y el horario de referencia, '}${date(q.data.reference)}</small>
    </div>`;
}
function weatherRow(g,n){
  const w=localWeather(g.cat,n,g.s.date,g.s.minute,g.s.seed);
  return `<button type="button" class="location-weather" data-do="weather" data-id="${esc(n.id)}">
    ${icon(w.icon,17)}<b>${w.temperature} °C</b><span>${esc(w.kind)}</span>
    <small>Previsión</small>${icon('chevron-right',14)}</button>`;
}
function forecast(g,id){
  const n=g.cat.node(id,g.s),ref=normals(g.cat,n);
  const rows=[0,3,6,9,12,15,18,21].map(h=>{
    const t=Math.floor(g.s.minute/60)*60+60*h,day=addDays(g.s.date,Math.floor(t/1440));
    const w=localWeather(g.cat,n,day,t%1440,g.s.seed);
    return `<div class="forecast"><time>${clock(t)}${t>=1440?'<sup>+1</sup>':''}</time>
      ${icon(w.icon,19)}<span class="fill">${esc(w.kind)}</span><b>${w.temperature} °C</b></div>`;
  }).join('');
  const sources=ref.refs.map(({r,km})=>`<a href="https://www.aemet.es/es/serviciosclimaticos/datosclimatologicos/valoresclimatologicos?l=${r[0]}&amp;k=${r[1]}" target="_blank" rel="noopener">${esc(r[2])}</a> (${r[6]}, ${num(km)} km)`).join(', ');
  g.modal('weather','El tiempo en '+n.name,`<div class="stack">
    <div><div class="eyebrow">Simulación, ${date(g.s.date)}</div>${rows}</div>
    ${blurb('Las tormentas, la niebla, el calor extremo y la nieve pueden retrasar tus salidas. Las horas de referencia del horario oficial se mantienen.','info')}
    <small class="smallprint">El tiempo de esta partida se genera con las normales mensuales de AEMET y la altitud local. Observatorios de referencia en ${sources}.</small></div>`);
}
function place(g,p){
  const {sim,cat,s}=g,n=cat.node(p.id,s);
  if(!n)return;
  if(n.cargo)return terminalSheet(g,n);
  const ids=cat.options(n.id,s);
  const plans=n.stations?.filter(t=>t.plan)||[],city=n.kind==='city';
  const lines=sim.ops.list.filter(l=>l.plan.ok&&l.plan.stops.some(q=>ids.includes(q.id)));
  const traffic=ids.reduce((a,id)=>a+(sim.ops.totals[id]?.travelers||0),0);
  const focus={ids:[n.id,...(city&&plans.length<12?plans.map(t=>t.id):[])]};
  const accessible=!['town','foreign'].includes(n.kind);
  const data=cat.stats[n.plan?.id];
  const summary=city?[['Población',short(n.population)],['Estaciones',num(ids.length)],['Viajeros/día',num(traffic)]]:
    data?[['Vías',data[0]],['Andenes',data[1]],['Niveles',data[2]]]:
    accessible?[['Trenes/día',num(sim.ops.totals[n.id]?.trips||0)],['Viajeros/día',num(traffic)],['Líneas',lines.length]]:
    [['Población',num(n.population)],['Altitud',Number.isFinite(n.altitude)?num(n.altitude)+' m':'—']];
  const body=[];
  if(n.plan){
    const foto=fotoEstacion(n.plan.id);
    if(foto)body.push(`<button type="button" class="foto-estacion" data-do="visit" data-id="${esc(n.id)}" aria-label="Entrar en 3D">${foto}</button>`);
    body.push(`<div class="actions">${btn('visit','Entrar en 3D','box',n.id,'primary tall fill')}${btn('plan','Plantas','layers-3',n.id,'tall')}</div>`);
  }
  if(accessible)body.push(`<section id="live-departures">${stopBoard(g,n.id)}</section>`);
  body.push(`<div class="metrics ${summary.length===3?'three':''}">${summary.map(([a,b])=>metric(a,b)).join('')}</div>`);
  body.push(`<div id="weather-live">${weatherRow(g,n)}</div>`);
  if(city){
    body.push(`<div>${sub('Estaciones',btn('focus-node','Ver en mapa','locate',n.id,'ghost tiny'))}
      ${n.stations.slice(0,p.count||6).map(t=>stationRow(g,t)).join('')}
      ${ids.length>(p.count||6)?btn('more-stations','Ver las '+ids.length+' estaciones','chevron-down','','wide'):''}</div>`);
  }else if(accessible){
    body.push(`<div class="actions even">${btn('management',s.stations[n.id]?'Gestionar':'Gestión','sliders-horizontal',n.id)}${btn('schedules','Horarios','clock-3',n.id)}</div>`);
  }else{
    body.push(blurb('Aquí puedes construir una estación al crear un nuevo trazado.','train-track'));
    const near=cat.stations.map(s=>({n:s,d:distance(coordinates(n),coordinates(s))})).filter(o=>o.d<65).sort((a,b)=>a.d-b.d).slice(0,4);
    if(near.length)body.push(`<div>${sub('Estaciones más próximas')}${near.map(r=>row('place',r.n.id,r.n.name,'A '+distanceLabel(r.d),kind(r.n))).join('')}</div>`);
  }
  const andenes=city?n.stations.find(t=>compite(cat,t.id)):compite(cat,n.id)?n:null;
  if(andenes&&sim.slots){
    const q=sim.slots.libro[andenes.id].flat(),ajenos=q.filter(z=>z.t.quien!=='propio').length;
    body.push(row('slots',andenes.id,'Reparto de andenes',num(q.length-ajenos)+' trenes tuyos y '+num(ajenos)+' de la competencia','layers-3'));
  }
  const population=n.town&&sim.purpose.pueblo(n.town);
  if(population)body.push(row('town',n.town,'Conexiones de '+population.nombre,
    num(population.poblacion)+' habitantes, acceso al tren '+population.acceso+'/100','map-pinned'));
  if(lines.length)body.push(`<div>${sub('Líneas de tu red')}${lines.map(l=>serviceLabel(g,l)).join('')}</div>`);
  if(!city&&n.city&&cat.node(n.city,s))body.push(btn('place','Otras estaciones de '+cat.name(n.city,s),'building-2',n.city,'ghost'));
  if(n.plan)body.push(blurb(n.plan.tier==='plan'?'La ficha de planta distingue los elementos documentados y los recreados.':'Vías y andenes según cartografía. La arquitectura interior es una interpretación para el juego.','info'));
  return {title:n.name,overline:city?'Ciudad':kind(n)==='map-pin'?'Núcleo de población':'Estación'+code(n),head:ib('focus-node','Centrar en el mapa','locate',n.id,'small'),
    content:`<div class="stack">${body.join('')}</div>`,
    footer:`<div class="actions even">${accessible?btn('new-line','Crear línea','route',n.id,'primary'):''}${btn('build-from','Construir vía','train-track',n.id,accessible?'':'primary')}</div>`,
    focus,fit:()=>g.atlas.focusNode(n)};
}
const cash=v=>money(v/1e6);
function management(g,p){
  const {sim,cat,s}=g;
  const snap=stationSnapshot(cat,s,sim.ops,p.id);
  if(!snap||snap.n.kind==='town')return;
  const {n,managed,state:e}=snap,q=S.evaluarEstacion(e);
  const tab=p.tab||'desk',lines=[];
  const claims=S.retos(e);
  if(managed)lines.push(tabs('station-mode',[['desk','Gestión'],['works','Mejoras'],['results','Barrio'],['goals','Retos']],tab));
  if(tab==='desk'){
    if(e.evento){
      const event=S.fichaEvento(e,e.evento);
      lines.push(`<div class="stack tight station-event"><h3>${esc(event.nombre)}</h3><p>${esc(event.texto)}</p>
        ${event.decisiones.map(d=>row('incident',d.id,d.texto,cash(d.coste)+', '+num(d.prevision.colaMin,1)+' min de cola previstos','arrow-right')).join('')}</div>`);
    }
    const a=metric;
    lines.push(`<div class="metrics">${a('Caja de la estación',cash(e.caja))}${a('Viajeros/día',num(e.viajerosDia))}${a('Espera estimada',num(q.colaMin,1)+' min')}${a('Satisfacción',num(q.satisfaccion,1)+' / 100')}</div>`);
    if(!managed)lines.push(blurb('Al asumir la gestión recibes una caja local y decides los gastos. Cada mes recibes parte de su beneficio, según los viajeros que lleguen en tus trenes.','info'));
    const tips=S.consejos(e,2);
    if(tips.length)lines.push(`<div>${sub('Informe de operación')}${tips.map(t=>`<div class="tip-station"><b>${esc(t.problema)}</b><p>${esc(t.consejo)}</p>${managed&&t.mejora?btn('station-upgrade','Ver mejora','arrow-right',t.mejora,'tiny'):''}</div>`).join('')}</div>`);
    if(managed){
      if(e.obras.length)lines.push(`<div>${sub('En construcción')}${e.obras.map(w=>`<div class="stack tight">${pair(w.nombre,labelMonth(w.restan))}${ratio(1-w.restan/w.plazo)}</div>`).join('')}</div>`);
      lines.push(`<div class="stack tight">
        ${field('Turnos del control',`<select data-policy="turnos">${options([['justos','Mínimos'],['medidos','Según la demanda'],['todos','Todos abiertos']],e.turnos)}</select>`)}
        <div class="two">${field('Limpieza',`<select data-policy="limpieza">${options([[.5,'Básica'],[1,'Normal'],[1.5,'Reforzada'],[2,'Intensiva']],e.limpieza)}</select>`)}
        ${field('Alquiler de tiendas',`<select data-policy="renta">${options([.6,.8,1,1.2,1.5,1.8].map(x=>[x,pct(x)]),e.renta)}</select>`)}</div>
        ${pair('Ingresos brutos diarios',cash(q.ingresosDia))}${pair('Capacidad estimada',num(q.capacidadDia)+' viajeros')}
        ${btn('cash-station','Aportar 1 M€','wallet',n.id,'wide')}</div>`);
    }
  }else if(tab==='works'){
    const available=S.mejoras(e);
    lines.push(`<div>${pair('Tesorería de la estación',cash(e.caja))}${pair('Obras simultáneas',e.obras.length+' / 3')}</div>
      <p class="smallprint">El resto se carga a tu compañía cuando la caja local no cubre el importe.</p>`);
    for(const a of available){
      const impact=a.efecto?`<div class="comparison">${pair(a.efecto.nombre,num(a.efecto.antes,1)+' → '+num(a.efecto.despues,1)+' '+a.efecto.unidad)}</div>`:'';
      lines.push(`<div class="improvement" id="option-${esc(a.id)}"><h3>${esc(a.nombre)}</h3><p>${esc(a.texto)}</p>${impact}
        ${a.disponible||a.enCurso?'':`<small>Requisito sin cumplir: ${esc(a.requisitos.filter(r=>!r.cumplido).map(r=>r.texto).join(', '))}</small>`}
        <div class="flex split"><b>${cash(a.coste)}, ${labelMonth(a.plazo)}</b>${btn('contract',a.enCurso?'En curso':'Contratar','hammer',a.id,'primary tiny',disabled(!a.disponible||e.obras.length>=3))}</div></div>`);
    }
  }else if(tab==='results'){
    const zone=S.fichaBarrio(e.barrio),future=S.evolucionBarrio(e,12);
    lines.push(`<div>${sub('Entorno urbano')}<div class="metrics">
      ${metric('Densidad',pct(zone.densidad,1),'En un año, '+pct(future.densidad,1))}${metric('Suelo',euro(zone.precioSuelo,0)+'/m²','En un año, '+euro(future.precioSuelo,0))}
      </div>${pair('Vivienda',num(zone.vivienda)+' m²')}${pair('Comercio',num(zone.comercio)+' m²')}${pair('Oficinas',num(zone.oficinas)+' m²')}</div>`);
    const reviews=S.valoraciones(e,{n:5,hora:Math.floor(s.minute/60),semilla:s.seed+e.meses});
    lines.push(`<div>${sub('Lo que dicen los viajeros')}\n${reviews.map(o=>`<div class="tip-station"><b>${esc(o.autor)}, ${esc(o.hora)}</b><span class="star">${esc('★'.repeat(Math.round(o.estrellas)))}</span><p>${esc(o.texto)}</p></div>`).join('')}</div>`);
  }else if(tab==='goals'){
    for(const c of claims)lines.push(`<div class="stack tight">
      <span class="eyebrow">${esc(c.cadena)}, ${c.paso}/${c.pasos}</span><h3>${esc(c.titulo)}</h3><p>${esc(c.texto)}</p>${ratio(c.progreso)}
      <div class="flex split">${tag('+'+cash(c.recompensa.euros))}${btn('claim-station','Cobrar','trophy',c.id,'tiny primary',disabled(!c.cumplido))}</div></div>`);
    if(!claims.length)lines.push(empty('Todos los retos cumplidos','','trophy'));
  }
  return {title:n.name,overline:'Gestión de estación',content:`<div class="stack">${lines.join('')}</div>`,
    head:n.plan?ib('visit','Visita 3D','box',n.id):'',
    footer:!managed?btn('assume','Asumir la gestión','landmark',n.id,'primary wide tall'):tab==='desk'?btn('station-mode','Ver mejoras disponibles','hammer','works','primary wide'):'',
    fit:()=>g.atlas.focusNode(n,48),focus:{ids:[n.id]}};
}
// Desde la portada se visitan a media mañana, con sol en las cubiertas. En una partida manda su reloj.
const visitTime=(g,minute)=>g.preview?Math.max(690,minute):minute;
export function updateVisit(g){
  const v=g.viewer;
  if(!v?.api||!v.station)return;
  const minute=visitTime(g,g.s.minute);
  v.api.update({date:g.s.date,minute,...localWeather(g.cat,g.cat.node(v.station,g.s),g.s.date,minute,g.s.seed),...visitBoard(g.cat,g.sim,v.station,g.s.date,minute,g.preview?'real':'auto')});
}
// La lámina de catálogo y la cámara frontal comparten encuadre 3:2.
// Conservamos la lámina hasta que el visor tenga las mallas y el primer
// cuadro. El botón permite salir incluso si aún no llegó el módulo 3D.
function showTrain(g,mount,train,close,signal){
  const m=STOCK[train.model],day=train.date||g.s.date;
  const id=m&&'train-photos/'+m.photo;
  if(train.journey||!m||!g.photos.items.get(id)?.modelo3d)return;
  const poster=document.createElement('section');
  poster.className='train-plate';
  poster.setAttribute('aria-label','Taller de material');
  poster.innerHTML=g.photos.image(id,day,m.name,'',true)+
    '<header>'+ib('leave-plate','Volver','arrow-left')+'<div><b>'+esc(m.name)+'</b><small>'+
    esc(productName(m,day))+', '+num(m.speed)+' km/h, '+num(m.length,1)+' m</small></div></header>';
  mount.inert=true;mount.classList.add('over','blending');
  mount.before(poster);
  const back=poster.querySelector('button');
  back.onclick=e=>{e.stopPropagation();close()};
  back.focus({preventScroll:true});
  const stop=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}};
  window.addEventListener('keydown',stop,{signal,capture:true});
  const remove=()=>poster.remove();
  signal.addEventListener('abort',remove,{once:true});
  return ()=>{
    window.removeEventListener('keydown',stop,true);poster.inert=true;
    mount.inert=false;mount.classList.remove('blending');
    mount.querySelector('.estaciones-viewer')?.shadowRoot?.querySelector('canvas:not([hidden])')?.focus({preventScroll:true});
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)remove();
    else setTimeout(remove,440);
  };
}
export async function visit(g,id,mode='home',train=null){
  if(!g.ready||g.viewer)return;
  const n=g.cat.node(id,g.s),plan=train?null:g.cat.plan(n?.id||id,g.s);
  if(!train&&!plan)throw Error('Esta estación aún no tiene una visita 3D.');
  const code=plan?.id,station=plan&&planNode(g.cat,plan);
  const mount=document.createElement('div'),controller=new AbortController();
  const view=g.viewer={station:station?.id,controller,api:null,plan,mount,train};
  const arrival=!train&&mode!=='plan';
  // Mientras llegan los materiales buenos, la franja de abajo lo cuenta. La estación
  // sigue a la vista y el mapa sigue dejando retroceder durante la aproximación.
  const faja=!train?abreFaja({nombre:plan.name,id:code,lat:n?.lat,lon:n?.lon,iso:g.s.date,volumen:g.pref.sound?(g.pref.effects??.55):0}):null;
  let entrada,show;
  const close=(back={})=>{
    if(view!==g.viewer)return;
    g.viewer=null;faja?.corta();
    const fade=arrival&&g.atlas.approach.entry?.live&&(back.reverse||mode==='atlas')
      &&!matchMedia('(prefers-reduced-motion: reduce)').matches&&view.api?.park();
    if(arrival)g.atlas.approach.end(back);
    else{g.root.inert=false;g.atlas.setHidden(false)}
    const release=()=>{controller.abort();view.api?.dispose();mount.remove()};
    if(fade){
      mount.inert=true;mount.classList.add('blending','leaving');
      setTimeout(release,205);
    }else release();
    vista(false);
    g.lastFrame=performance.now();g.closeViewer=null;
    g.updateMarkers();g.audio?.exitStation?.();
    if(train?.backToGallery&&!back.depart&&g.ready)train.backToGallery();
  };
  g.closeViewer=close;
  // Lo que más memoria pide es la vista 3D: antes de abrirla, la partida queda a salvo.
  if(!g.preview)g.save();
  vista(true);
  const act=(action,key)=>{close({depart:true});return g.run(()=>g.do(action,key))};
  g.stopFollow();g.closeFloat();if(g.modalName)g.dismiss();
  mount.className='visitor'+(train?'':' over');mount.setAttribute('role','dialog');
  mount.setAttribute('aria-label',train?'Visita al tren':plan.name);
  document.body.append(mount);
  try{
    if(arrival)entrada=g.atlas.approach.start(plan,mount,close,mode==='atlas');
    else if(train){
      g.root.inert=true;g.atlas.setHidden(true);
      show=showTrain(g,mount,train,close,controller.signal);
      if(!show)mount.innerHTML=progress('Preparando el tren…','');
    }
    else{mount.classList.add('blending');g.root.inert=true}
    const {openStation,openTrain}=await import(file('estaciones/index.js'));
    if(g.viewer!==view)return;
    if(train)mount.replaceChildren();
    // Una sola escucha en captura incluye las botoneras del tren y el editor en el árbol de sombra.
    mount.addEventListener('click',e=>{
      const b=e.composedPath().find(n=>n.dataset&&(n.dataset.action||n.dataset.o||n.dataset.g||n.dataset.l||n.id==='build-editor'));
      if(!b||b.disabled)return;
      const {action,id,o,g:grupo,l}=b.dataset;
      g.audio?.gesture(action||(b.id==='build-editor'?'editor':l?'level':'tool'),true,id||o||grupo||l);
    },{capture:true,signal:controller.signal});
    mount.addEventListener('iberia-reforma',e=>g.audio?.gesture('place-piece',true,e.detail),{signal:controller.signal});
    const day=train?.date||g.s.date,minute=train?g.time:visitTime(g,g.time);
    const c=g.atlas.state(),[lon,lat]=unproject([c.x,c.y]);
    const weather=localWeather(g.cat,station||n||(Number.isFinite(train?.lon)?train:{lon,lat}),day,minute,g.s.seed);
    const identity={date:day,minute,...weather,signal:controller.signal,focus:mode==='atlas'?'exterior':mode,entrada,quality:g.pref.quality,showCity:!!entrada||g.pref.quality!=='low',engine:g.pref.graphics==='webgl'?'webgl2':g.pref.graphics,
      onClose:close,sound:g.pref.sound,onSound:()=>{g.do('sound');return g.pref.sound},
      onAction:(key,destination)=>{
        const candidate=g.cat.node(destination,g.s)||station;
        if(key==='change-station')return act('visit',candidate?.id||destination);
        if(key==='new-service')return act('new-line',candidate?.id);
        if(key==='timetable')return act('schedules',candidate?.id);
      },onSelectTrain:key=>act('trip',key),onTravel:(key,stop)=>act('ride',key+'|'+(stop||station.id))};
    if(train){
      view.api=await openTrain(mount,{...identity,...train,embedded:!!show,onStation:id=>act('visit',id)});
      if(show&&g.viewer===view){
        await view.api.ready;
        if(g.viewer===view)show();
      }
    }
    else{
      const getBoard=(iso,m)=>visitBoard(g.cat,g.sim,station.id,iso,m,g.preview?'real':'auto');
      const data=getBoard(day,minute);
      faja?.datos({salen:(data.departures||[]).filter(r=>r.dep>=minute&&!r.last).slice(0,12).map(r=>({dep:r.dep,fin:r.fin,destination:r.destination,product:r.product,number:r.number,platform:r.platform??r.track?.n}))});
      entrada?.traffic({date:day,minute,...weather,...data});
      const ficha={...identity,onProgress:(texto,v)=>faja?.avanza(.06+v*.62,texto),embedded:true,station:code,city:plan.city,
        reforma:g.s.reformas?.[code],freeReform:!!(g.preview||g.s.unlimited),
        checkReform:euro=>{if(!g.preview&&!g.s.unlimited&&euro/1e6>g.s.cash)throw Error('Falta saldo para contratar la reforma.')},
        onReform:(design,euro)=>{
          if(!g.preview&&!g.s.unlimited)g.sim.expense(euro/1e6,'works');
          (g.s.reformas??={})[code]=design;
          if(!g.preview){g.changed();g.save()}
        },lengua:lenguaDe(g.cat,station),getBoard,
        getDia:(iso,m,llegadas)=>visitDayBoard(g.cat,g.sim,station.id,iso,m,g.preview?'real':'auto',llegadas),getPasos:iso=>visitPasos(g.cat,g.sim,station.id,iso),...data,
        // Otra fase de la obra: se levanta de nuevo la estación con ese plano.
        onFase:async fase=>{
          if(view!==g.viewer)return;
          view.api=null;
          // El plano precargado pertenece a la fecha de la partida. Una
          // visita histórica explícita necesita también su playa de vías.
          const entrada=ficha.entrada&&{...ficha.entrada,plano:null};
          view.api=await openStation(mount,{...ficha,entrada,fase});
        }};
      view.api=await openStation(mount,ficha);
      if(view===g.viewer)await view.api?.ready;
      if(view===g.viewer){
        if(arrival)await g.atlas.approach.reveal(view.api);
        else{g.atlas.setHidden(true);mount.classList.remove('blending')}
      }
      // La estación ya se ve; la franja se retira cuando tiene puestos todos sus materiales.
      if(faja){
        const api=view.api,tope=performance.now()+45000;
        const mira=()=>{
          if(view!==g.viewer)return faja.corta();
          const v=api?.vestida??1;
          if(v>=1||performance.now()>tope)return faja.fin();
          faja.viste(v);setTimeout(mira,160);
        };
        mira();
      }
    }
    if(view!==g.viewer)view.api?.dispose();else g.audio?.station?.(view);
  }catch(e){if(view!==g.viewer||controller.signal.aborted)return;close();throw e}
}
export const panels={cargo:(g,p)=>cargoPanel(g,p,finder('place',{filter:'freight',placeholder:'Buscar terminal…'})),lookup,stations,place,management};
export const actions={
  'freight-tab':(g,id)=>{g.page.tab=id;g.render(false)},
  'find-place':(g,id)=>g.open('place',id),
  'focus-node':(g,id)=>{g.atlas.focusNode(g.cat.node(id,g.s));if(g.mobile){g.folded=true;g.render()}},
  weather:forecast,
  visit:(g,id)=>visit(g,id),
  plan:(g,id)=>visit(g,id,'plan'),
  claim:g=>{g.claim();g.closePage()},
  'more-stations':g=>{g.page.count=(g.page.count||18)+32;g.render()},
  'station-tab':(g,id)=>{g.page.tab=id;g.page.count=18;g.render(false)},
  'station-mode':(g,id)=>{g.page.tab=id;g.render(false)},
  'station-upgrade':(g,id)=>{g.page.tab='works';g.render(false);document.getElementById('option-'+id)?.scrollIntoView({block:'center'})},
  assume:(g,id)=>{assumeStation(g.sim,id);g.changed();notice('Estación incorporada a tu gestión.','ok')},
  contract:(g,id)=>{
    const e=g.s.stations[g.page.id],item=S.mejoras(e).find(x=>x.id===id);
    const extra=Math.max(0,item.coste-e.caja);
    g.ask(item.nombre,'Duración estimada de '+labelMonth(item.plazo)+'. La estación aporta '+cash(item.coste-extra)+' y tu compañía aporta '+cash(extra)+'.','Contratar',()=>{
      notice(manageStation(g.sim,g.page.id,'works',id),'work');g.changed();
    });
  },
  'claim-station':(g,id)=>{notice(manageStation(g.sim,g.page.id,'claim',id),'ok');g.changed()},
  'cash-station':(g,id)=>{manageStation(g.sim,id,'cash',1);g.changed();notice('Aportación registrada.','ok')},
  incident:(g,id)=>{notice(manageStation(g.sim,g.page.id,'event',id),'info');g.changed()}
};
export function tick(g,newDay,plans){
  if(g.page.kind==='place'){
    const climate=$('#weather-live'),hour=Math.floor(g.s.minute/30);
    if(climate&&(newDay||g.page.forecast!==hour)){climate.innerHTML=weatherRow(g,g.cat.node(g.page.id,g.s));g.page.forecast=hour}
    const value=Math.floor(g.s.minute),now=performance.now();
    // Como mucho una vez por segundo, aunque el juego vaya a toda velocidad.
    if(g.page.tick!==value&&!(now-g.page.tickAt<1000)){g.page.tick=value;g.page.tickAt=now;refreshBoard(g)}
  }
  if(plans&&['management','stations'].includes(g.page.kind)&&!document.activeElement?.matches('input,select'))g.render();
}
