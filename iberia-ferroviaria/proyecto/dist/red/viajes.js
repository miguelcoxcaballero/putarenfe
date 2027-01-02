import {nextDeparture} from './embarque.js';
import {itinerary} from './recorrido.js';
import {coordinates,clamp,project,lengths,pointAt} from './geo.js';
import {planGeometry,planPoints} from './red.js';
import {callRows,journeyPaths,trainDuty,serviceDepartures,serviceArrivals} from './circulacion.js';
import {referenceDay,shortName,addDays} from './catalogo.js';
import {finder,visit} from './paradas.js';
import {template,vuelve} from './lineas.js';
import {MARCA,fromSchedule,STOCK,productName,rowProduct,colorFor} from './material.js';
import {cabeceras,marquesina,pista} from './piezas.js';
import {salidas,llegadas,anden} from './pantalla.js';
import {cifra,regla,corre,opciones,dura,hoja,pasahojas,movil,tinte,fechaDe,ponVias,reparteParadas,mideLienzos,repinta} from './piezas-linea.js';
import {$,$$,icon,esc,clock,readTime,date,pct,num,setText,pair,blurb,color,disabled,initial,travelTime,saveFile,csv,funde,ib} from './ui.js';

const root=(g,id)=>({station:id||'mad',to:'',fecha:g.s.date,day:referenceDay(g.s.date,g.cat.feed),from:Math.floor(g.s.minute),vivo:true,number:'',scope:'',arrivals:false,pagina:0,which:'real'});
const filtros=[['','Todos'],['fast','Alta velocidad'],['ld','Larga y media'],['local','Cercanías']];
// La fecha de la partida decide la marca, igual que en los paneles de las estaciones.
const brandDay=fechaDe,hoy=(g,q)=>q.which==='own'||q.fecha===g.s.date;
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
// Las dos pantallas del vestíbulo: a la izquierda lo que sale y a la derecha lo que llega.
const ladrillo=()=>{const m=movil(),w=m?innerWidth-24:(Math.min(1800,innerWidth-67)-36)/2,h=innerHeight-387;return {n:m?Math.max(4,Math.floor((innerHeight-414)/(innerWidth/10.3))-1):Math.max(4,Math.round(h/(80*w/1280))-1),compacta:m}};
function filasDe(g,q,arrivals){
  const clave=[q.station,q.to,q.day,q.from,q.number,q.scope,q.which,q.which==='own'?Math.floor(g.s.minute)+g.s.date:''].join();
  const memo=g.schedule.memo?.clave===clave?g.schedule.memo:g.schedule.memo={clave};
  return memo[arrivals]??=q.station?times(g,{...q,arrivals}):[];
}
function cartel(g,t,q,arrivals){
  const r=t.row,base={ref:r.id,dep:t.minute,arrival:t.minute,llega:arrivals};
  if(!r.calls)return {...r,...base,[arrivals?'origin':'destination']:shortName(t.other.name)};
  const c=r.calls,stops=[];
  for(let i=arrivals?4:t.j+4;i<(arrivals?t.j:c.length-4);i+=4)if((c[i+3]&3)!==3)stops.push({n:shortName(g.cat.byIndex[c[i]].name),t:c[i+1]});
  const nombre=shortName(t.other.name);
  return {...base,dep:c[t.j+2],arrival:c[t.j+1],station:t.station.id,day:q.fecha,model:fromSchedule(r,g.cat,q.fecha),id:r.id,product:rowProduct(r,q.fecha),number:r.number,line:r.local?r.product:'',local:!!r.local,delay:0,destination:nombre,origin:nombre,stops};
}
function pantallas(g){
  const q=g.schedule,{n,compacta}=ladrillo(),otro=!hoy(g,q);
  return (movil()?[q.arrivals]:[false,true]).map(ll=>{
    const todas=filasDe(g,q,ll),h=hoja(todas,n,q.pagina||0),vacia=q.pagina>h.i,filas=vacia?[]:h.trozo.map(t=>cartel(g,t,q,ll));
    ponVias(g,filas);reparteParadas('horario'+ll,filas,compacta?406:778);
    return `<div class="ln-pantalla ${ll?'llega':'sale'}">${(ll?llegadas:salidas)({filas,ahora:otro?0:filas.filter(r=>(ll?r.arrival:r.dep)+(r.delay||0)<Math.floor(g.s.minute)).length,filasVisibles:n,compacta,minuto:()=>g.time,fecha:()=>q.which==='real'?q.fecha:g.s.date,estacion:q.station?g.cat.name(q.station,g.s):'',accion:'trip',clave:'horario'+ll,ajusta:true,...(otro||!q.station?{cuenta:()=>999}:{})})}</div>`}).join('');
}
const avance=g=>{const q=g.schedule,{n}=ladrillo(),l=movil()?filasDe(g,q,q.arrivals):[false,true].map(v=>filasDe(g,q,v)).sort((a,b)=>b.length-a.length)[0];return pasahojas('time-hoja',hoja(l,n,q.pagina||0))};
const pon=(n,html)=>{if(!n)return;const c=n.cloneNode(false);c.innerHTML=html;mideLienzos(n,c);funde(n,c)};
const pinta=g=>{pon($('#gt-results'),pantallas(g));pon($('#gt-hojas'),avance(g))};
const lugar=(g,id,accion,nombre)=>id?`<button type="button" class="ln-lugar" data-do="${accion}-change" title="${nombre}, cambiar"><small>${nombre}</small><b>${esc(shortName(g.cat.name(id,g.s)))}</b>${icon('pencil',16)}</button>`:
  `<div class="ln-lugar">${finder(accion,{filter:'service',placeholder:nombre,id:'search-'+accion,limit:6})}</div>`;
// El día es el de la partida y los siguientes. Cada uno usa el horario de su día tipo.
function dia(g,q){
  const dias=Array.from({length:8},(_,i)=>addDays(g.s.date,i)),i=dias.indexOf(q.fecha);
  const va=(paso,t,ic)=>`<button type="button" data-do="time-day" data-id="${dias[i+paso]||''}" aria-label="${t}"${disabled(!dias[i+paso])}>${icon(ic,20)}</button>`;
  return `<div class="ln-dia">${va(-1,'Día anterior','chevron-left')}<label><select data-query="fecha" aria-label="Fecha del horario">${dias.map(d=>`<option value="${d}"${d===q.fecha?' selected':''}>${esc(initial(date(d,'wd'))+' '+date(d,'short'))}</option>`).join('')}</select></label>${va(1,'Día siguiente','chevron-right')}</div>`;
}
const horasRegla=`<svg viewBox="0 0 240 20" preserveAspectRatio="none">${Array.from({length:25},(_,h)=>`<path d="M${h*10} 20v-${h%6?h%3?5:8:13}"/>`).join('')}</svg>${[6,12,18].map(h=>`<b style="left:${h/.24}%">${h}</b>`).join('')}`;
// Lo que se usa de vez en cuando: el número de un tren y ver solo los propios.
function filtroMas(g,q){
  const puesto=q.number||q.which==='own';
  return `<div class="ln-mas"><button type="button" class="ln-mas-abre${puesto?' puesto':''}" data-do="time-mas" aria-expanded="${!!q.mas}" aria-label="Más filtros" title="Más filtros">${icon('sliders-horizontal',20)}</button>${q.mas?`<div class="ln-mas-caja">${opciones('time-source',[['real','Toda España'],['own','Mis trenes']],q.which,'Trenes')}
    <input type="search" class="ln-numero" data-query="number" id="query-product" placeholder="Número de tren" aria-label="Número o servicio" value="${esc(q.number)}"></div>`:''}</div>`;
}
function schedules(g,p){
  if(!g.schedule||p.id&&p.id!==g.schedule.last)g.schedule={...root(g,p.id),last:p.id};
  else if(!p.visto)Object.assign(g.schedule,{fecha:g.s.date,day:referenceDay(g.s.date,g.cat.feed),from:Math.floor(g.s.minute),vivo:true,pagina:0,mas:false});
  p.visto=true;
  const q=g.schedule,real=q.which==='real',station=g.cat.node(q.station,g.s),to=g.cat.node(q.to,g.s),m=movil(),tipos=real?opciones('time-tipo',filtros,q.scope,'Tipo de tren'):'';
  return {title:'Horarios',cover:true,content:`<div class="ln-horario"><div class="ln-barra-filtros">
      ${lugar(g,q.station,'time-from','Estación')}<button type="button" class="ln-gira" data-do="reverse-time" title="Intercambiar" aria-label="Intercambiar"${disabled(!q.station||!q.to)}>${icon('arrow-left-right',20)}</button>${lugar(g,q.to,'time-to','Destino')}
      ${m?opciones('time-side',[['depart','Salidas'],['arrive','Llegadas']],q.arrivals?'arrive':'depart','Sentido'):tipos}<span class="ln-hueco"></span>
      ${real&&q.station&&q.to?`<button type="button" class="btn${filasDe(g,q,false).length?'':' primary'}" data-do="connect-search" title="Viajes con cambio de tren">${icon('route',20)}Enlaces</button>`:''}${filtroMas(g,q)}</div>
      <section id="gt-results" class="ln-pantallas">${pantallas(g)}</section></div>`,
    footer:g.preview?`<div class="ln-pie"><button type="button" class="btn" data-do="title">Menú</button><span class="ln-hueco"></span><div id="gt-hojas">${avance(g)}</div><button type="button" class="btn primary" data-do="claim">Jugar</button></div>`:
      `<div class="ln-pie">${m?tipos:''}${real?dia(g,q):''}<div class="ln-desde">${regla({min:0,max:1440,paso:15,valor:q.from,datos:'data-query="from"',nombre:'Desde las',id:'query-hour',texto:clock(q.from),marcas:horasRegla})}</div>
      <div id="gt-hojas">${avance(g)}</div></div>`,
    after:()=>{$('#sheet').onpointerdown=e=>{if(!g.schedule?.mas||g.page?.kind!=='schedules'||e.target.closest('.ln-mas'))return;g.schedule.mas=false;$('.ln-mas-caja')?.remove();$('.ln-mas-abre')?.setAttribute('aria-expanded','false')}},
    focus:{ids:[q.station,q.to].filter(Boolean)},fit:()=>{if(to&&station)g.atlas.fit([coordinates(to),coordinates(station)])}};
}
cabeceras.set('schedules',(k,titulo,o)=>marquesina(k,titulo,{...o,botones:`<button type="button" class="ib" data-do="schedule-csv" title="Descargar tabla" aria-label="Descargar tabla">${icon('download',22)}</button><button type="button" class="ib" data-do="time-info" title="Fuentes y días" aria-label="Fuentes y días">${icon('info',22)}</button>`+o.botones}));
function patch(g,values){
  Object.assign(g.schedule,{pagina:0,mas:false},values);repinta(g,true);
}
const otroDia=(g,iso)=>{const hoy=iso===g.s.date;patch(g,{fecha:iso,day:referenceDay(iso,g.cat.feed),vivo:hoy,from:hoy?Math.floor(g.s.minute):360})};
function clear(g,which){
  patch(g,which==='time-to'?{to:''}:{station:''});
  $('#search-'+which)?.focus();
}
function scheduleCSV(g){
  const q=g.schedule,date0=q.which==='real'?q.fecha:g.s.date;
  const cells=[['Fecha','Sentido','Servicio','Número','Estación','Hora','Origen o destino','Hora en la otra estación']];
  for(const arrivals of [false,true])for(const t of filasDe(g,q,arrivals))cells.push([date0,arrivals?'Llegada':'Salida',brand(g,t.row),t.row.number,t.station.name,clock(t.minute),t.other.name,clock(t.otherTime)]);
  saveFile('horarios-'+date0+'.csv',csv(cells),'text/csv;charset=utf-8');
}
export function input(g,el,value,finished){
  if(!el.dataset.query||!g.schedule)return;
  const key=el.dataset.query;
  if(key==='fecha'){if(finished)otroDia(g,value);return true}
  if(key==='from'){value=Math.min(1439,typeof value==='number'?value:readTime(value)||0);g.schedule.vivo=false;if(el.type==='range')corre(el,clock(value))}
  Object.assign(g.schedule,{[key]:value,pagina:0});
  pinta(g);return true;
}
function details(g,id){
  const rt=g.cat.journey(id),own=rt?null:trainDuty(g.sim,id);
  if(!rt&&!own)return;
  const calls=rt?callRows(g.cat,rt):own.calls,model=rt?fromSchedule(rt,g.cat,g.s.date):own.model;
  const ref=!!rt,start=rt?rt.dep:own.start,end=rt?rt.arr:own.end,number=rt?rt.number:own.number;
  const product=rt?brand(g,rt):own.product;
  const tint=ref?colorFor(model,g.s.date):tinte(g,own.service);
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
const avanceViaje=(g,a)=>{const {t}=currentLeg(g,a);return clamp((t-a.start-a.delay)/Math.max(1,a.end-a.start),0,1)};
function liveStatus(g,a){
  const {active:live,leg,t}=currentLeg(g,a),prev=a.start+a.delay>t,after=a.end+a.delay<t,f=avanceViaje(g,a),km=a.own?.service.plan.km;
  const estado=!live?'No circula hoy':prev?'En origen':after?'Ha llegado':a.delay>0?'+'+a.delay+' min':'En hora';
  return `<div class="ln-cifras">${cifra(esc(estado),a.own?.weather&&a.delay?a.own.weather:'estado',{t:a.delay>5?'mal':live&&!prev&&!after?'bien':''})}${cifra(dura(a.end-a.start),km?num(km)+' km':'viaje')}${leg?.freight?cifra(num(leg.teu),'contenedores'):leg&&a.own?cifra(num(leg.onboard),pct(leg.occupancy)+' lleno'):''}</div>
    <div class="ln-via" style="--n:${f.toFixed(4)}" role="img" aria-label="Recorrido hecho, ${pct(f)}"><i></i><b></b></div><div class="ln-ejes" aria-hidden="true"><span>${clock(a.start)}</span><span>${clock(a.end+a.delay)}</span></div>`;
}
// El tren en su cabecera, para saber de qué vía sale.
const salidaDe=(g,a)=>{const c=a.calls[0];return {id:a.id,day:a.rt?fechaDe(g,a.rt.day):g.s.date,station:c.id,dep:c.departure,arrival:c.arrival,number:a.number,product:a.product,model:a.model,local:!!(a.rt?a.rt.local:STOCK[a.model]?.local)}};
// Un viaje: la pantalla del andén con todas sus paradas, el tren en grande y por dónde va.
function journey(g,p){
  const a=details(g,p.id);if(!a)return;
  p.train=a;
  const {rt,own,model,number,product,start,end,paths,ids,tint,calls}=a,m=STOCK[model],ref=!!rt,canPlay=!rt?.bus&&paths.length>0;
  const caben=movil()?6:Math.max(6,Math.min(14,Math.floor(((innerHeight-310)*960/400-150)/84))),ya=Math.max(0,currentLeg(g,a).i),h=hoja(calls.map((c,i)=>[c,i]),caben,p.hoja??Math.floor(ya/caben)),dia=rt?brandDay(g,rt.day):g.s.date;
  const cerca=!!(rt?rt.local:STOCK[model]?.local),sale=salidaDe(g,a),datos={numero:''};
  if(rt?.bus)datos.numero='BUS';else ponVias(g,[sale],()=>{datos.numero=sale.platform||''});
  const pantalla=anden(Object.assign(datos,{alto:150+84*caben,minuto:()=>g.time,fecha:()=>dia,clave:'viaje',
    tren:{id:a.id,dep:start,delay:a.delay,product,number,line:cerca?product:'',local:cerca,destination:shortName(g.cat.name(ids.at(-1),g.s)),stops:h.trozo.map(([c,i])=>({n:shortName(g.cat.name(c.id,g.s)),t:i?c.arrival:c.departure})),...(ref?{falta:99}:{})}}));
  const parte=own&&g.sim.byDuty.get(a.id)?.baseDelay>5,sig=own&&!g.playback&&!own.age&&start+a.delay>g.s.minute?nextDeparture(g.sim,own.service,a.id):null;
  const notas=[ref?'Los horarios son los publicados por el operador. La posición se calcula entre paradas.':'',ref&&!rt.bus&&paths.length<calls.length-1?'Hay tramos sin trazado disponible en el mapa.':'',rt?.bus?'Este viaje se presta por carretera.':''].filter(Boolean).join(' ');
  const b=(que,id,texto,titulo='',cls='')=>`<button type="button" class="btn ${cls}" data-do="${que}" data-id="${esc(id)}"${titulo?` title="${esc(titulo)}"`:''}>${texto}</button>`;
  return {title:product+' '+number,overline:date(dia,'short'),cover:true,content:`<div class="ln-viaje">
      <div class="ln-anden">${pantalla}<ol style="--n:${h.trozo.length}">${h.trozo.map(([c,i])=>{const n=g.cat.node(c.id,g.s);return `<li data-call="${i}"><button type="button" data-do="${n.plan?'visit':'place'}" data-id="${esc(c.id)}" aria-label="${esc(n.name+', '+clock(i?c.arrival:c.departure))}" title="${esc((n.plan?'Entrar en ':'')+n.name+(c.pick===false&&c.drop===false?', punto de control':c.pick===false?', solo bajada':c.drop===false?', solo subida':''))}"></button></li>`}).join('')}</ol>${pasahojas('trip-hoja',h)}</div>
      <div class="ln-recorrido">${m?`<button type="button" class="ln-foto" data-do="trip-view" data-id="${esc(a.id)}" title="Subir a bordo">${g.photos.image('train-photos/'+m.photo,dia,m.name,'',true)}<span><em>${esc(m.name)}</em></span></button>`:''}
        <section id="duty-status">${liveStatus(g,a)}</section></div></div>`,
    footer:`<div class="ln-pie">${notas?pista(notas,'sube'):''}${parte?b('incident-train',a.id,'Parte','','danger'):''}${rt?.rival?b('rivals',rt.rival,'Rival'):ref&&!rt.bus?b('trip-template',p.id,icon('plus',18)+'Crear línea','Crear una línea mía con estas paradas y a esta hora'):own&&g.sim.service(own.service.id)?b('line',own.service.id,'Línea '+esc(own.service.id.replace(/^L/,'')),own.service.name):''}
      <span class="ln-hueco"></span>${sig?b('board-at',sig.day+'|'+sig.id,icon('skip-forward',20)+clock(sig.minute),'Avanzar hasta la salida','board-at'):''}${canPlay?b('play-trip',a.id,icon(g.playback?'square':'play',18)+(movil()?'':g.playback?'Parar':'Ver viaje'),g.playback?'Volver al reloj':'Recorrer el viaje entero')+b('follow',a.id,g.follow?'Soltar':'Seguir tren','','primary ln-sigue'):''}</div>`,
    fit:()=>g.atlas.fit(a.points,{maxScale:55}),
    focus:{unit:a.id,id:own?.service.id,ids,paths:[{main:true,paths,color:color(tint)}],pins:ids.map(k=>({node:g.cat.node(k,g.s),soft:true,color:color(tint)}))}};
}
cabeceras.set('journey',(k,titulo,o)=>marquesina(k,titulo,{...o,antes:vuelve(o,'schedules'),botones:`<button type="button" class="ib" data-do="fit-trip" title="Ver en el mapa" aria-label="Ver en el mapa">${icon('scan',22)}</button>`+o.botones}));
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
  const main=$('#sheet .ln-sigue');
  if(main)main.textContent=g.follow?'Soltar':'Seguir tren';
}
export function tick(g,newDay,plans){
  if(g.page.kind==='schedules'){
    // Mientras no se toque la regla, el tablón sigue al reloj: al salir un tren, sube el siguiente.
    const q=g.schedule,m=Math.floor(g.s.minute);
    if(newDay&&q?.vivo){otroDia(g,g.s.date);return}
    if(!q?.vivo||q.pagina||m<=q.from||!hoy(g,q)||document.activeElement?.matches('#query-hour'))return;
    q.from=m;const r=$('#query-hour');if(r){r.value=m;corre(r,clock(m))}
    const primeras=[false,true].map(v=>g.schedule.memo?.[v]?.[0]?.minute).filter(Number.isFinite);
    if(primeras.some(t=>t<m))pinta(g);
    return;
  }
  if(g.page.kind!=='journey')return;
  if(newDay||plans){repinta(g);return}
  const a=g.page.train,n=$('#duty-status');
  if(!a||!n)return;
  const copia=n.cloneNode(false);copia.innerHTML=liveStatus(g,a);funde(n,copia);
  if(a.own&&!g.playback&&a.start+a.delay<=g.s.minute)$('#sheet .board-at')?.remove();
  const {i}=currentLeg(g,a);
  for(const el of $$('[data-call]'))el.classList.toggle('active',Number(el.dataset.call)===i);
}
export const panels={schedules,journey};
export const actions={
  'trip':(g,id)=>g.open('journey',id),
  // Se ha salido de una estación dentro del tren: el viaje sigue desde ese andén.
  'ride':async(g,value)=>{
    const [id,from]=value.split('|'),lugar=g.lugarTren;g.lugarTren=null;
    g.open('journey',id,{focus:false});
    return actions['trip-view'](g,id,from,lugar);
  },
  'trip-view':async(g,id,from,lugar=null)=>{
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
    if(lugar&&info.journey&&!m.freight)return visit(g,'','walk',{...info,lugar});
    return visit(g,'',info.journey?m.freight?'cabina':'ventanilla':'home',info);
  },
  'time-day':(g,id)=>{if(id)otroDia(g,id)},
  'time-mas':g=>patch(g,{mas:!g.schedule.mas,pagina:g.schedule.pagina}),
  'time-source':(g,id)=>patch(g,{which:id,mas:true,...(id==='own'?{fecha:g.s.date,day:referenceDay(g.s.date,g.cat.feed)}:{})}),
  'time-side':(g,id)=>patch(g,{arrivals:id==='arrive'}),
  'time-from':(g,id)=>patch(g,{station:id}),
  'time-to':(g,id)=>patch(g,{to:id}),
  'time-from-change':g=>clear(g,'time-from'),
  'time-to-change':g=>clear(g,'time-to'),
  'reverse-time':g=>patch(g,{station:g.schedule.to,to:g.schedule.station}),
  'first-hour':g=>patch(g,{from:0,vivo:false}),
  'time-hoja':(g,id)=>{g.schedule.pagina=+id;pinta(g)},
  'time-tipo':(g,id)=>patch(g,{scope:id}),
  'schedule-csv':g=>scheduleCSV(g),
  'time-info':g=>g.modal('sources-time','Horarios reales',`<div class="stack"><p>Se incluyen los horarios públicos de alta velocidad, larga y media distancia y Cercanías de España. Puedes ver cada recorrido, filtrar por destino, exportar la tabla y utilizar las paradas en una nueva línea.</p>
    ${pair('Días publicados',num(g.cat.feed.dates.length))}
    ${pair('Circulaciones',num(g.cat.feed.journeys.reduce((n,rows)=>n+rows.length,0)))}
    ${pair('Estaciones',num(g.cat.feed.stations.length))}
    ${g.cat.feed.sources.map(s=>pair(s.file||'GTFS',date(s.generated))).join('')}
    ${blurb('Fuera de las fechas disponibles se usa el mismo día de la semana de referencia. Nochevieja, Año Nuevo y Reyes tienen horario especial. Los modelos, la posición y las vías de salida son estimaciones, sin seguimiento en directo.')}
    <details><summary>Servicios por fecha</summary>${g.cat.feed.dates.slice().sort().map(day=>pair(initial(date(day,'paper')),num(g.cat.feed.journeys[g.cat.feed.dates.indexOf(day)].length))).join('')}</details>
    <a class="btn" href="https://data.renfe.com/" target="_blank" rel="noopener">Datos abiertos del operador ${icon('external-link',15)}</a></div>`),
  'trip-hoja':(g,id)=>{g.page.hoja=+id;repinta(g)},
  'play-trip':(g,id)=>playTrip(g,id),
  'follow':(g,id)=>track(g,id),
  'fit-trip':g=>{g.stopFollow();g.atlas.fit(g.page.train.points,{maxScale:55})},
  'trip-template':g=>{
    const a=g.page.train;if(!a||!a.ref)return;
    const stops=a.calls.filter(c=>c.pick||c.drop).map(c=>c.id);
    template(g,stops,a.model,a.id,a.start);
  }
};
