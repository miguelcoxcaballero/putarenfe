import {enLinea} from './competencia.js';
import {meshButton,meshActions} from './malla.js';
import {boardingLink,boardAt} from './embarque.js';
import {deskLink} from './control.js';
import {projectServices,linePreferences} from './obras.js';
import {FREIGHT,commodity,cargoDraft,nearestTerminal} from './logistica.js';
import {file,clamp,coordinates,distance} from './geo.js';
import {shortName,addDays,referenceDay,stationId} from './catalogo.js';
import {planGeometry,planPoints} from './red.js';
import {patterns,departuresOf,departureNo,duty,runs,leaseMonthly,leaseEntry,timetableFor,TRACK_EASY,TRACK_LIMIT} from './operaciones.js';
import {productName,STOCK,MODELS,trainColor,palette,gaugeName,gaugeSize,traction,fareFor,trainName} from './material.js';
import {finder,visit} from './paradas.js';
import {$,$$,icon,esc,ib,btn,row,tabs,sub,blurb,field,checked,selected,options,clock,readTime,date,money,signed,pct,num,short,setText,notice,progress,metric,ratio,pair,empty,color,disabled,labelMonth,distanceLabel,euro,initial,travelTime,signClass,toggle,saveFile,csv} from './ui.js';

const tag=label=>`<span class="tag">${esc(label)}</span>`;
export const chip=l=>`<i class="line-chip" style="--ink-line:${color(l.color)}">${esc(l.id)}</i>`;
export const lineName=(g,stations)=>stations.length>1?g.cat.name(stations[0],g.s)+' – '+g.cat.name(stations.at(-1),g.s):'Mi nueva línea';
const volume=q=>q.freight?num(q.tonnes)+' t · '+num(q.teu)+' TEU':num(q.passengers)+' viajeros';
const capacity=m=>m.freight?m.teu+' TEU':num(m.capacity)+' plazas';
const lineState=l=>l.blocked?'Requiere atención':l.paused?'En pausa':'En servicio';
const unitCount=n=>num(n)+(n===1?' tren':' trenes');
const stationsOn=(g,plan)=>plan.stops.map(t=>g.cat.node(t.id,g.s));
const modelPhoto=(g,m,cls)=>g.photos.image('train-photos/'+m.photo,g.s.date,m.name,cls,true);
const pin=(g,id,i,shade='#6fdac4',soft=false)=>({id,node:g.cat.node(id,g.s),label:i+1,color:shade,soft});
const trainTitle=(m,s)=>productName(m,s.date)+' · '+m.name;
const editTabs=[['route','Paradas'],['time','Horario'],['train','Tren y tarifa']];
const modes=[['detail','Servicio'],['times','Salidas'],['numbers','Cuentas']];
function lines(g,p){
  const {sim,s}=g;
  const sort=p.tab||'all';
  const list=sim.ops.list.filter(l=>sort==='all'||(sort==='running'?!l.blocked&&!l.paused:l.blocked||l.paused));
  const balance=sim.expected.income-sim.expected.costs;
  const rowTemplate=l=>`<button data-do="line" data-id="${esc(l.id)}" class="line-row item">
    <span class="flex line-row-head">${chip(l)}<b class="ell">${esc(l.name)}</b>${icon('chevron-right',16)}</span>
    <span class="line-row-main"><span>${l.blocked||l.paused?`<b class="warn">${lineState(l)}</b>`:`${esc(STOCK[l.model].name)} · ${unitCount(l.need)}`}</span>
    ${l.stats&&!l.paused&&!l.blocked?`<b class="${signClass(l.stats.profit)}">${signed(l.stats.profit)}</b>`:''}</span>
    ${l.stats&&!l.blocked&&!l.paused?`<span class="line-row-data">${num(l.count)} por sentido · ${travelTime(l.plan.minutes)} · ${volume(l.stats)}</span>
      ${ratio(l.stats.occupancy,l.stats.peak>.96?'gold':'','Ocupación')}`:''}</button>`;
  return {title:'Mis líneas',overline:num(sim.serviceCount)+' en servicio',cover:true,
    head:ib('new-line','Crear línea','plus','','small'),
    content:`<div class="stack">
      <div class="actions even">${btn('new-line','Crear línea','circle-plus','','primary tall')}${btn('cargo','Mercancías','container','','tall')}</div>
      ${sim.serviceCount?deskLink(sim):''}
      ${sim.expected.tonnes?pair('Mercancías hoy',num(sim.expected.tonnes)+' t'):''}
      ${sim.ops.list.length?`<div class="metrics">
        ${metric('Viajeros previstos',num(sim.expected.riders),'Hoy · '+unitCount(sim.today.length))}
        ${metric('Resultado previsto',signed(balance),'Hoy · sin obras',signClass(balance))}</div>
        ${tabs('lines-filter',[['all','Todas'],['running','Activas'],['paused','Detenidas']],sort)}
        <div>${list.map(rowTemplate).join('')||empty('No hay líneas en este grupo','','list')}</div>`:
        empty('Elige dos ciudades','Hay vías disponibles en todo el país. Elige un origen, un destino y la frecuencia de los trenes.','route',btn('first-line','Probar Madrid – Sevilla','play','','soft'))}
      ${blurb('Pulsa una línea para seguir un tren, modificar las paradas o cambiar el precio. Las cifras de cada servicio son estimaciones diarias.')}
      </div>`,
    footer:`<div class="flex split"><span class="smallprint">¿No hay vía entre dos puntos?</span>${btn('build','Construir','train-track','','tiny')}</div>`};
}
function strip(g,l){
  const m=STOCK[l.model];
  return `<button type="button" class="train-strip" data-do="view-train" data-id="${esc(l.model)}">
    ${modelPhoto(g,m,'strip-photo')}<span><b>${esc(trainTitle(m,g.s))}</b>
      <small>${num(m.speed)} km/h · ${capacity(m)}</small></span><i>${icon('box',16)} 3D</i></button>`;
}
const callRow=(g,call,i,active=false)=>`<li class="stop-row ${active?'active':''}"><i></i>
  <button data-do="place" data-id="${esc(call.id)}"><span><b>${esc(g.cat.name(call.id,g.s))}</b>
    <small>${Number.isFinite(call.km)?distanceLabel(call.km):''}</small></span>
    <em>${i?travelTime(call.arrival):'Origen'}</em></button></li>`;
function timetable(g,l,back){
  const slots=departuresOf(l,back),stops=timetableFor(l,back);
  if(!l.plan.ok)return '';
  const a=g.cat.name(stops[0].id,g.s),b=g.cat.name(stops.at(-1).id,g.s);
  const runsToday=runs(g.s.date,l.days);
  return `<div class="stack tight">
    <div class="flex split"><b>${esc(a)} → ${esc(b)}</b>${ib('reverse-table','Cambiar sentido','arrow-left-right','','small')}</div>
    ${!runsToday||l.paused?blurb(l.paused?'Línea en pausa.':'Hoy no tiene servicio.','clock','warn'):''}
    <div>${slots.map((start,i)=>{
      const end=start+l.plan.minutes,id=l.id+(back?'.v.':'.i.')+i,delay=g.sim.byDuty.get(id)?.delay||0;
      const active=g.sim.byDuty.has(id)&&g.s.minute>=start+delay&&g.s.minute<=end+delay;
      return `<button class="call-service item ${active?'en-route':''}" data-do="trip" data-id="${esc(id)}"><time>${clock(start)}</time>${icon('arrow-right',14)}
        <time>${clock(end)}${end>=1440?'<sup>+1</sup>':''}</time><small>${departureNo(l,back,i)}</small>
        <span>${active?'En ruta':delay&&end>=g.s.minute?'+'+delay+' min':travelTime(l.plan.minutes)}</span>${icon('chevron-right',15)}</button>`;
    }).join('')}</div>
    ${btn('export-schedule','Descargar horario CSV','download',l.id,'soft wide')}
  </div>`;
}
function line(g,p){
  const l=g.sim.service(p.id);if(!l)return;
  const q=l.stats,plan=l.plan,m=STOCK[l.model],stats=[];
  const tab=p.tab||'detail';
  const active=!l.paused&&!l.blocked;
  const moving=[...g.sim.nights,...g.sim.today].filter(t=>t.service.id===l.id&&
    t.start+t.delay<=g.s.minute+(t.age||0)&&t.arrival+t.delay>=g.s.minute+(t.age||0));
  p.validUntil=1440;
  for(const t of [...g.sim.nights,...g.sim.today]){
    if(t.service.id!==l.id)continue;
    const d=t.delay-(t.age||0);
    for(const k of [t.start,t.start+d,t.arrival+d])if(k>=g.s.minute)p.validUntil=Math.min(p.validUntil,k+1);
  }
  const ids=plan.ok?plan.stops.map(t=>t.id):l.stations;
  stats.push(`<div class="flex split">${chip(l)}<b class="fill ${l.blocked?'warn':active?'positive':'weak'}">${lineState(l)}</b>
    ${btn('pause-line',l.paused?'Reanudar':'Pausar',l.paused?'play':'pause',p.id,'tiny')}</div>`);
  if(l.blocked)stats.push(blurb(l.blocked,'triangle-alert','warn'));
  if(plan.ok)stats.push(tabs('line-tab',modes,tab));
  if(tab==='detail'||!plan.ok){
    if(active)stats.push(boardingLink(g,l));
    stats.push(strip(g,l));
    if(plan.ok){
      stats.push(`<div class="metrics three">${metric('Trayecto',distanceLabel(plan.km,0))}${metric('Tiempo',travelTime(plan.minutes))}${metric(m.freight?'€/TEU':'Billete',euro(l.fare,1))}</div>`);
      if(m.freight)stats.push(`<div>${pair('Carga',commodity(l.cargo).name)}${pair('Previsión diaria',volume(q))}${pair('Capacidad por tren',m.teu+' TEU · '+num(m.teu*commodity(l.cargo).mass)+' t')}</div>`);
      if(moving.length)stats.push(`<div>${sub('Ahora en marcha')}\n${moving.slice(0,4).map(t=>row('trip',t.id,productName(m,g.s.date)+' '+departureNo(l,t.back,t.index),
        clock(t.start)+' → '+clock(t.arrival)+' · '+volume(t),'train-front',t.delay?tag('+'+t.delay+' min'):tag('En hora'))).join('')}</div>`);
      stats.push(`<div>${sub('Paradas',btn('line-tab','Horarios','clock-3','times','tiny ghost'))}<ol class="stop-list" style="--ink-line:${color(l.color)}">
        ${plan.stops.map((call,i)=>callRow(g,call,i)).join('')}</ol></div>`);
      stats.push(`<div>${pair('Frecuencia',l.count+' por sentido')}\n${pair('Calendario',patterns[l.days])}\n${pair('Primera / última salida',clock(departuresOf(l)[0])+' / '+clock(departuresOf(l).at(-1)))}
        ${pair('Parque asignado',unitCount(l.need))}${pair('En alquiler',unitCount(l.rented))}
        ${pair('Punta de velocidad',num(plan.maxSpeed)+' km/h')}\n${plan.changes?pair('Cambios de ancho',num(plan.changes)):''}</div>`);
    }
    stats.push(enLinea(g,l));
    stats.push(`<div class="actions">${btn('clone-line','Duplicar','copy',l.id,'tiny')}\n${btn('remove-line','Retirar línea','trash-2',l.id,'tiny danger')}</div>`);
  }else if(tab==='times')stats.push(timetable(g,l,!!p.back));
  else if(q&&m.freight){
    const r=g.s.month.byLine[l.id];
    stats.push(`<div class="metrics">${metric('Resultado diario',signed(q.profit),'Estimación',signClass(q.profit))}
      ${metric('Toneladas/día',num(q.tonnes),num(q.teu)+' TEU')}
      ${metric('Ocupación media',pct(q.occupancy,1))}${metric('Puntualidad',pct(q.regularity,1))}</div>
      <div>${sub('Presupuesto diario')}
${pair('Portes',money(q.income))}${pair('Manipulación',money(-q.loading))}
      ${q.shunting?pair('Maniobras contratadas',money(-q.shunting)):''}${pair('Energía',money(-q.energy))}${pair('Canon de vía',money(-q.access))}
      ${pair('Vagones y terminales',money(-(q.wagons||0)))}
      ${pair('Mantenimiento y personal',money(-(q.costs-q.energy-q.access-q.lease-q.loading-q.shunting-(q.wagons||0))))}${pair('Alquiler',money(-q.lease))}${pair('Resultado diario',signed(q.profit),signClass(q.profit))}</div>
      <div>${sub('Este mes')}
${pair('Circulaciones',num(r?.trips||0))}${pair('Carga neta',num(r?.tonnes||0)+' t')}
        ${pair('Contenedores equivalentes',num(r?.teu||0)+' TEU')}${pair('Resultado',signed((r?.income||0)-(r?.expenses||0)))}</div>`);
    if(q.balance<.9)stats.push(blurb('Una punta carga bastante más que la otra, así que parte de los vagones vuelve vacía. Entre terminales parecidas el tren se aprovecha mejor.','container'));
    if(q.denied)stats.push(blurb('Quedan '+num(q.denied)+' TEU diarios sin atender. Valora añadir una salida.','container'));
  }else if(q){
    const r=g.s.month.byLine[l.id];
    stats.push(`<div class="metrics">${metric('Resultado diario',signed(q.profit),'Estimación',signClass(q.profit))}${metric('Viajeros/día',num(q.passengers))}
      ${metric('Ocupación media',pct(q.occupancy,1))}${metric('Satisfacción',num(q.satisfaction)+' / 100')}</div>`);
    stats.push(`<div>${sub('Presupuesto diario')}\n${pair('Billetes',money(q.income))}${pair('Servicio público',money(q.grant))}
      ${pair('Energía',money(-q.energy))}${pair('Canon de vía',money(-q.access))}${pair('Alquiler',money(-q.lease))}\n${pair('Mantenimiento y personal',money(-(q.costs-q.energy-q.access-q.lease)))}
      ${pair('Resultado diario',signed(q.profit),signClass(q.profit))}</div>`);
    stats.push(`<div>${sub('Este mes')}${pair('Circulaciones',num(r?.trips||0))}${pair('Viajeros',num(r?.riders||0))}${pair('Resultado',signed((r?.income||0)-(r?.expenses||0)))}</div>`);
    stats.push(`<div>${sub('Ocupación por tramo')}\n${q.loads.map((load,i)=>`<div class="stack tight flow-item">
      ${pair(g.cat.name(l.stations[i],g.s)+' – '+g.cat.name(l.stations[i+1],g.s),pct(load/q.capacity,1))}${ratio(load/q.capacity,load>.93*q.capacity?'gold':'')}</div>`).join('')}</div>`);
    if(l.crowd>TRACK_EASY)stats.push(crowded(l));
    if(q.denied>0)stats.push(blurb('Se estima que '+num(q.denied)+' viajeros al día se quedarían sin plaza. Puedes ampliar las frecuencias.','users','warn'));
  }
  return {title:l.name,head:ib('fit-line','Encuadrar línea','scan',l.id,'small'),cover:true,content:`<div class="stack">${stats.join('')}</div>`,
    footer:`<div class="actions even">${btn('edit-line','Editar línea','pencil',l.id,'primary tall')}
      ${plan.ok?btn('line-tab',tab==='times'?'Servicio':'Salidas',tab==='times'?'route':'clock-3',tab==='times'?'detail':'times','tall'):''}</div>`,
    focus:{id:l.id,ids,paths:[{main:true,paths:planGeometry(plan),color:color(l.color)}],pins:ids.map((k,i)=>pin(g,k,i,l.color,true))},
    fit:()=>g.atlas.fit(planPoints(plan),{maxScale:54})};
}
export function newLine(g,stations=[],base=null,{prefer=null,reset=false,manual=false}={}){
  const draft=base?structuredClone(base):g.sim.draft(stations);
  if(prefer)draft.prefer=prefer;
  g.line={draft,manual:manual||!!base,tab:'route',automatic:!base?.fare,choices:[],snapshot:null};
  refreshDraft(g,true);
  g.line.opened=JSON.stringify(draft);
  g.open('editor',draft.id||'',{reset});
}
// Cerrar la ficha no guarda el borrador, pero deja volver a él.
export function leavePanel(g,kind,next){
  const a=g.line;
  if(kind==='editor'&&!next&&a?.draft.stations.length>1&&JSON.stringify(a.draft)!==a.opened)
    notice(a.draft.id?'Has cerrado la línea sin guardar los cambios.':'Has cerrado la línea nueva sin inaugurarla.','info','resume-line','Recuperar',9000);
}
function refreshDraft(g,routing=false){
  const a=g.line,d=a.draft;
  if(routing){
    const max=g.s.unlimited?2500:g.sim.year;
    a.choices=g.sim.net.suggest(d.stations,max,d.prefer,!!STOCK[d.model]?.freight);
    const first=a.choices[0];
    if(first&&(!a.manual||!a.choices.some(item=>item.model.id===d.model)))d.model=first.model.id;
  }
  if(a.automatic)d.fare=null;
  a.snapshot=g.sim.quote(d);
}
const crowded=l=>l.crowd>TRACK_EASY?blurb('En el tramo más cargado coinciden '+l.crowd+' trenes por hora y sentido. Caben '+TRACK_LIMIT+', pero desde '+TRACK_EASY+' cada uno resta puntualidad.','triangle-alert','warn'):'';
const servicePreview=(g,a)=>{
  const q=a.snapshot;
  if(q.stations.length<2&&q.freight)return blurb(q.stations.length?'Elige la terminal de destino.':'Selecciona dos terminales de mercancías en el mapa o búscalas por nombre.','container');
  if(q.stations.length<2)return blurb(q.stations.length?'Ahora añade el destino y las paradas intermedias.':'Marca dos ciudades o estaciones en el mapa. También puedes buscarlas por nombre.','mouse-pointer-click');
  if(q.blocked||!q.plan.ok){
    const build=!q.plan.ok&&q.stations.length>=2?btn('build-line','Estudiar una vía nueva','train-track','','wide'):'';
    return `<div class="stack tight">${blurb(q.blocked||q.plan.reason,'triangle-alert','warn')}${build}</div>`;
  }
  const entrance=g.s.unlimited?0:leaseEntry(q,g.sim.service(q.id));
  return `<div class="service-budget">
    <div class="metrics three">${metric('Distancia',distanceLabel(q.plan.km,0))}${metric('Duración',travelTime(q.plan.minutes))}${metric(q.freight?'Porte/TEU':'Billete',euro(q.fare,1))}</div>
    <div>${q.freight?pair('Carga diaria',volume(q.stats)):pair('Viajeros diarios',num(q.stats.passengers))}${pair('Ocupación media',pct(q.stats.occupancy,1))}
    ${pair('Resultado diario',signed(q.stats.profit),signClass(q.stats.profit))}</div>
    ${crowded(q)}
    <div class="rolling-plan">${icon('train-front',16)}<span><b>${unitCount(q.need)}</b> · ${q.rented?num(q.rented)+' en alquiler':'todos en propiedad'}</span>
    ${q.rented?`<span class="weak">${money(q.stats.lease)}/día</span>`:''}</div>
    ${entrance?pair('Entrada del alquiler',money(entrance)):''}
  </div>`;
};
const inlineDeparture=(t,id)=>`<input type="time" required data-line="${id}" id="line-${id}" step="60" value="${clock(t)}">`;
const datesText=ts=>ts.map(clock).join(', ');
function timeForm(g,a){
  const d=a.draft,custom=d.explicit;
  return `<div class="stack">
    ${field('Días de servicio',`<select data-line="days" id="line-days">${options(Object.entries(patterns),d.days)}</select>`)}
    <div id="mesh-launch">${meshButton(a.snapshot,a.invalid)}</div>
    ${tabs('line-mode',[['regular','Frecuencia regular'],['manual','Horas exactas']],custom?'manual':'regular')}
    ${custom?`<div class="stack tight">
      ${field('Salidas de ida',`<textarea id="line-out" rows="3" data-line="out" spellcheck="false">${datesText(d.out)}</textarea>`)}
      ${field('Salidas de vuelta',`<textarea id="line-back" rows="3" data-line="back" spellcheck="false">${datesText(d.back)}</textarea>`)}
      <small class="smallprint">Introduce horas como 06:35, 10:40, 17:20. Programa las mismas circulaciones en ambos sentidos, con tres minutos de separación como mínimo.</small></div>`:
      `<div class="stack">
        <div class="two">${field('Primera salida',inlineDeparture(d.first,'first'))}\n${field('Última salida',inlineDeparture(d.last,'last'))}</div>
        <div class="stack tight">
          <div class="flex split"><label for="line-count"><b>Salidas por sentido</b></label><output id="count-view" class="tag">${d.count}</output></div>
          <div class="flex">${ib('delta-count','Quitar una salida','minus','-1','small')}<input type="range" min="1" max="64" step="1" data-line="count" id="line-count" value="${d.count}">${ib('delta-count','Añadir una salida','plus','1','small')}</div>
        </div>
        <div class="two">${field('Desfase de la vuelta',`<input type="number" step="1" min="-180" max="180" value="${d.offset}" data-line="offset" id="line-offset">`,'','Minutos respecto a la ida')}
        ${field('En cada parada',`<input type="number" min="1" max="20" value="${d.dwell}" data-line="dwell" id="line-dwell">`,'','Minutos de espera')}</div>
        <div class="slots-table"><span>Ida</span><p id="out-slots">${datesText(departuresOf(d))}</p><span>Vuelta</span><p id="back-slots">${datesText(departuresOf(d,true))}</p></div>
      </div>`}
  </div>`;
}
function trainPicker(g,a){
  const {draft:d,choices}=a,m=STOCK[d.model];
  const prefs=linePreferences(g.sim);
  const optionsList=choices?.length?choices.map(c=>[c.model.id,c.model.name+' · '+travelTime(c.plan.minutes)]):MODELS.filter(t=>t.freight===m.freight&&(g.s.unlimited||t.year<=g.sim.year)).map(t=>[t.id,t.name+' · '+num(t.speed)+' km/h']);
  return `<div class="stack tight">
    ${field(choices?.length?'Tren compatible · '+optionsList.length+' modelos':'Modelo de tren',`<select data-line="model" id="line-model">${options(optionsList,m.id)}</select>`)}
    ${strip(g,d)}
    <div>${pair('Ancho de vía',gaugeSize(m.gauge))}${pair('Tracción',traction(m))}${pair('En propiedad y libres',unitCount(a.snapshot.available))}</div>
    ${toggle('lease',d.lease,'Alquilar si hace falta','El coste de las unidades alquiladas ya está incluido en el resultado.','line')}
    ${m.freight?cargoSelector(d):''}
    <hr><div class="two">${field(m.freight?'Porte por TEU (€)':'Billete completo (€)',`<input type="number" data-line="fare" id="line-fare" min="${m.freight?1:.5}" max="${m.freight?2500:500}" step=".1" value="${a.snapshot.fare||''}" placeholder="Automático">`)}
    <div class="auto-price">${btn('reset-price','Tarifa sugerida','rotate-ccw','','wide')}</div></div>
    ${field('Elegir itinerario',`<select data-line="priority" id="line-priority">${options([['time','Menor tiempo'],['distance','Menos kilómetros']],d.priority)}</select>`)}
    ${prefs.length?field('Preferencia de vía',`<select data-line="prefer" id="line-prefer">${options([['','Toda la red'],...prefs],d.prefer||'')}</select>`):''}
  </div>`;
}
function cargoSelector(d){
  const unit=commodity(d.cargo);
  return `<div>${field('Tipo de mercancía',`<select data-line="cargo" id="line-cargo">${options(Object.entries(FREIGHT).map(([k,v])=>[k,v.name]),d.cargo)}</select>`,'',unit.from+' · '+unit.mass+' t netas por TEU')}
     <p class="smallprint">Un TEU equivale a un contenedor de 20 pies. Cada tren admite 36 TEU. El precio cubre el trayecto completo.</p></div>`;
}
function routeForm(g,a){
  const d=a.draft,q=a.snapshot;
  const n=d.stations.length;
  const quick=q.freight?(n?['mg1','mg23','mg2','mg22','mg3'].filter(k=>k!==d.stations[0]).slice(0,4):['mg1,mg23','mg2,mg22','mg0,mg22']):
    (n?['mad','sev','zar','bcn','vll','vlc'].filter(k=>k!==d.stations[0]).slice(0,4):['mad,sev','mad,zar,bcn','leo,ovi']);
  const controls=d.stations.map((id,i)=>{
    const selected=q.plan.ok?q.plan.stops[i].id:id,terminal=g.cat.node(selected,g.s),label=g.cat.name(id,g.s);
    return `<li class="order-stop"><i>${i+1}</i><span><b>${esc(label)}</b>
      ${terminal&&terminal.id!==id?`<small>${esc(terminal.name)}</small>`:q.plan.ok?`<small>${distanceLabel(q.plan.stops[i].km)} · ${i?travelTime(q.plan.stops[i].arrival):'Origen'}</small>`:''}</span>
      ${ib('move-up','Subir parada','arrow-up',i,'small',disabled(!i))}
      ${ib('move-down','Bajar parada','arrow-down',i,'small',disabled(i===n-1))}
      ${ib('remove-stop','Eliminar parada','x',i,'small')}</li>`;
  }).join('');
  return `<div class="stack">
    <div class="service-ident">
      ${field('Nombre de la línea',`<input id="line-name" type="text" data-line="name" autocomplete="off" maxlength="58" placeholder="${esc(lineName(g,d.stations))}" value="${esc(d.name)}">`)}
      ${field('Color',`<input id="line-color" type="color" data-line="color" value="${color(d.color)}">`)}
    </div>
    ${q.freight?cargoSelector(d):''}
    <div>${sub(q.freight?'Terminales':'Itinerario',n>1?btn('invert-line','Invertir','arrow-up-down','','tiny ghost'):'')}
      <ol class="order-stops" style="--ink-line:${color(d.color)}">${controls}</ol>
      ${n<22?finder('add-stop',{filter:q.freight?'freight':'service',placeholder:q.freight?'Buscar terminal…':n?'Añadir parada…':'Busca el origen…'}):blurb('Ya hay 22 paradas en esta línea.')}
    </div>
    ${n<2?`<div class="quick-pairs">${sub(n?'Siguientes destinos':'Prueba una ruta')}
      ${quick.map(r=>btn(n?'add-stop':'example-line',n?g.cat.name(r,g.s):lineName(g,r.split(',')),'',r,'tiny')).join('')}</div>`:''}
    ${q.plan.ok?`<button data-do="edit-tab" data-id="train" class="model-choice">
      ${modelPhoto(g,STOCK[d.model],'')}<span><small>${a.manual?'Tren elegido':'Tren recomendado'}</small><b>${esc(STOCK[d.model].name)}</b></span>${icon('chevron-right',17)}</button>`:''}
  </div>`;
}
function editor(g,p){
  if(!g.line)return;
  const a=g.line,d=a.draft,q=a.snapshot,tab=a.tab;
  const content=tab==='route'?routeForm(g,a):tab==='time'?timeForm(g,a):trainPicker(g,a);
  const ids=q.plan.ok?q.plan.stops.map(t=>t.id):d.stations;
  const paths=q.plan.ok?planGeometry(q.plan):[];
  return {title:d.id?'Editar '+d.id:'Crear línea',overline:q.freight?'Servicio de mercancías':'Servicio de viajeros',head:ib('fit-draft','Centrar recorrido','scan','','small'),editing:true,cover:true,
    content:`<div class="stack">${tabs('edit-tab',editTabs,tab)}${content}<section id="service-preview">${servicePreview(g,a)}</section></div>`,
    footer:`<div class="flex">${tab==='route'?ib('undo-stop','Deshacer última parada','undo-2','','',disabled(!d.stations.length)):ib('edit-tab','Volver a las paradas','arrow-left','route')}
      ${tab!=='time'?btn('edit-tab','Horario','clock-3','time'):btn('edit-tab','Material','train-front','train')}
      ${btn('save-line',d.id?'Guardar':'Inaugurar','check','','primary tall fill',disabled(!!q.blocked||!q.plan.ok))}</div>`,
    focus:{planning:true,freight:q.freight,id:d.id,ids,pins:ids.map((id,i)=>pin(g,id,i)),paths:paths.length?[{main:true,color:color(d.color),paths}]:[]},
    fit:()=>{if(d.stations.length>1)fitDraft(g);else if(!d.stations.length&&g.atlas.cam.scale>5)g.atlas.home()}};
}
function fitDraft(g){
  const a=g.line;
  if(!a)return;
  const points=a.snapshot.plan.ok?planPoints(a.snapshot.plan):a.draft.stations.map(k=>coordinates(g.cat.node(k,g.s)));
  if(points.length)g.atlas.fit(points,{maxScale:25,padding:55});else g.atlas.home();
}
function updateDraft(g,routing=false,fit=false){
  refreshDraft(g,routing);g.render(true);
  if(fit)fitDraft(g);
}
function reorder(g,id,step){
  const a=g.line.draft.stations,i=Number(id);
  if(i<0||i>=a.length)return;
  const [k]=a.splice(i,1);
  if(step)a.splice(clamp(i+step,0,a.length),0,k);
  updateDraft(g,true);
}
function add(g,n){
  if(!n)return;
  if(STOCK[g.line.draft.model].freight&&!n.cargo&&n.kind!=='new'){
    n=nearestTerminal(g.cat,g.s,coordinates(n));
    if(!n){notice('Busca una terminal de carga o crea un apartadero en tu red.','info');return}
  }
  if(['foreign','town'].includes(n.kind)){
    const near=g.cat.stations.map(s=>({id:s.id,d:distance(coordinates(n),coordinates(s))})).sort((a,b)=>a.d-b.d)[0];
    if(near?.d<=2.4)n=g.cat.node(near.id,g.s);
    else{notice(n.name+' no tiene una estación disponible. Puedes construir una vía hasta allí.','work','build','Construir');return}
  }
  const a=g.line.draft.stations;
  if(a.length>=22)throw Error('Admite hasta 22 paradas por línea.');
  if(a.at(-1)===n.id)throw Error('Elige otra estación para continuar.');
  a.push(n.id);g.line.tab='route';g.folded=false;
  updateDraft(g,true);
  if(g.mobile&&a.length>2)$('#find-add-stop')?.scrollIntoView({block:'nearest'});
}
export function tap(g,item,point){
  if(item?.node)return add(g,item.node);
  const c=g.atlas.cam;
  const tolerance=clamp(17*c.kmPerPixel,.09,6);
  const near=(STOCK[g.line.draft.model].freight?g.cat.terminals:g.cat.stations).concat(Object.values(g.s.nodes)).map(n=>({n,d:distance(point,coordinates(n))})).sort((a,b)=>a.d-b.d)[0];
  if(near?.d<tolerance)return add(g,near.n);
  notice(STOCK[g.line.draft.model].freight?'Pulsa una de las terminales de mercancías.':'Pulsa sobre una ciudad o una estación de la red.','info');
}
function save(g){
  if(g.line.invalid)throw Error('Revisa las salidas en los dos sentidos.');
  const edit=g.line.draft.id;
  const service=g.sim.saveService(g.line.draft);
  g.line=null;g.history=g.history.filter(p=>p.kind!=='editor'&&p.kind!=='line');
  g.changed(false);g.open('line',service.id,{replace:true});
  notice((edit?'Cambios guardados en ':'Inaugurada ')+service.name+'.','train');
}
function csvSchedule(g,l){
  const table=[['Línea','Tren','Sentido','Orden','Estación','Código','Llegada','Salida','km','Calendario']];
  for(const back of [false,true])departuresOf(l,back).forEach((_,i)=>{
    const train=duty(l,!back,i,g.s.date);
    for(const [k,c] of train.calls.entries()){
      const n=g.cat.node(c.id,g.s);
      table.push([l.name,train.number,back?'Vuelta':'Ida',k+1,n.name,n.code||'',k?clock(c.arrival):'',k===train.calls.length-1?'':clock(c.departure),num(c.km,2),patterns[l.days]]);
    }
  });
  saveFile('horarios-'+l.id+'.csv',csv(table),'text/csv;charset=utf-8');
}
const parseTimes=t=>t.trim().split(/[,; \n]+/).filter(Boolean).map(k=>readTime(k.padStart(5,'0')));
export function input(g,el,value,finished){
  if(!g.line||g.page?.kind!=='editor'||!el.dataset.line)return;
  const field=el.dataset.line,a=g.line,d=a.draft;
  if(field==='name'){d.name=value;return true}
  if(field==='color'){
    d.color=color(value);
    $('.order-stops')?.style.setProperty('--ink-line',d.color);
    for(const r of g.focus.paths||[])r.color=d.color;
    g.atlas.schedule();return true;
  }
  if(field==='count'){
    d.count=value;refreshDraft(g);
    setText($('#count-view'),num(d.count));setText($('#out-slots'),datesText(departuresOf(d)));
    setText($('#back-slots'),datesText(departuresOf(d,true)));
    $('#service-preview').innerHTML=servicePreview(g,a);
    if($('#mesh-launch'))$('#mesh-launch').innerHTML=meshButton(a.snapshot,a.invalid);
    $('[data-do=save-line]').disabled=!!a.snapshot.blocked;
    return true;
  }
  if(['out','back'].includes(field)){
    const slots=parseTimes(value);
    d[field]=slots;
    a.invalid=d.out.concat(d.back).some(n=>!Number.isInteger(n));
    if(!a.invalid)refreshDraft(g);
    $('#service-preview').innerHTML=a.invalid?blurb('Escribe horas en formato 06:45.','clock','warn'):servicePreview(g,a);
    if($('#mesh-launch'))$('#mesh-launch').innerHTML=meshButton(a.snapshot,a.invalid);
    $('[data-do=save-line]').disabled=a.invalid||!!a.snapshot.blocked;
    return true;
  }
  if(!finished)return true;
  if(field==='first'||field==='last'){
    const t=readTime(value);if(!Number.isFinite(t)){el.value=clock(d[field]);return true}
    d[field]=t;
  }else if(field==='fare'){
    a.automatic=!Number.isFinite(value)||!value;
    d.fare=a.automatic?null:STOCK[d.model].freight?clamp(value,1,2500):clamp(value,.5,500);
  }else if(field==='offset'||field==='dwell'){
    d[field]=clamp(Math.round(value||0),field==='dwell'?1:-180,field==='dwell'?20:180);
  }else{
    if(field==='model')a.manual=true;
    if(field==='cargo')a.automatic=true;
    d[field]=value;
  }
  updateDraft(g,['prefer','model','priority'].includes(field));return true;
}
export function tick(g,newDay,plans){
  if(g.page.kind==='line'){
    // Actualizar únicamente al pasar una salida o llegada, sin reconstruir
    // el panel en cada fotograma ni interrumpir una pulsación.
    const changed=g.page.validUntil<=g.s.minute;
    if(newDay||plans||changed)g.render();
  }
  if(g.page.kind==='lines'&&newDay)g.render();
  if(g.page.kind==='editor'&&plans&&g.line&&!document.activeElement?.matches('input,textarea,select'))updateDraft(g,true);
}
export function template(g,stations,model,reference,at){
  const list=stations.length>22?stations.filter((_,i)=>Math.round(i*21/(stations.length-1))!==Math.round((i-1)*21/(stations.length-1))||i===0):stations;
  const draft=g.sim.draft(list.slice(0,22));
  if(STOCK[model])draft.model=model;
  draft.reference=reference;draft.first=clamp(at%1440,0,1420);draft.last=draft.first;draft.offset=0;draft.count=1;
  newLine(g,[],draft);
  g.line.automatic=true;
  notice(stations.length>22?'Se han tomado 22 paradas representativas. Ajusta la frecuencia.':'Paradas y hora de origen copiadas. El tiempo de viaje se calcula para tu tren.','info');
}
export const panels={editor,line,lines};
export const actions={
  ...meshActions(updateDraft),
  'board-at':boardAt,
  'resume-line':g=>{if(g.line)g.open('editor',g.line.draft.id||'')},
  'new-line':(g,id)=>newLine(g,id?[id]:[]),
  'freight-line':(g,id)=>{
    const [ids,kind,model]=id.split('|');
    const d=cargoDraft(g.sim,ids?ids.split(','):[],model,kind||'general');
    newLine(g,[],d);g.line.manual=!!model;
  },
  'first-line':g=>newLine(g,['mad','sev']),
  'example-line':(g,id)=>{g.line.draft.stations=id.split(',');updateDraft(g,true,true)},
  'lines-filter':(g,id)=>{g.page.tab=id;g.render(false)},
  'line-tab':(g,id)=>{g.page.tab=id;g.render(false)},
  'fit-line':(g,id)=>g.atlas.fit(planPoints(g.sim.service(id)?.plan),{maxScale:52}),
  'fit-draft':g=>fitDraft(g),
  'pause-line':(g,id)=>{g.sim.pauseService(id);g.changed()},
  'clone-line':(g,id)=>{
    const l=structuredClone(g.s.services.find(l=>l.id===id));l.id=null;l.name+=' · 2';l.color=palette[g.s.services.length%palette.length];l.paused=false;
    newLine(g,[],l);
  },
  'remove-line':(g,id)=>{
    const l=g.sim.service(id);g.ask('Retirar '+l.name,'Se cancelarán todas sus salidas y los trenes volverán al parque. La infraestructura seguirá disponible.','Retirar',()=>{
      g.sim.removeService(id);g.changed(false);g.open('lines','',{reset:true});
    },true);
  },
  'reverse-table':g=>{g.page.back=!g.page.back;g.render(true)},
  'edit-line':(g,id)=>newLine(g,[],g.s.services.find(l=>l.id===id)),
  'edit-tab':(g,id)=>{g.line.tab=id;g.render(false)},
  'line-mode':(g,id)=>{
    const d=g.line.draft;g.line.invalid=false;
    if(id==='manual'&&!d.explicit){d.out=departuresOf(d);d.back=departuresOf(d,true);d.explicit=true}
    if(id==='regular')d.explicit=false;
    updateDraft(g);
  },
  'add-stop':(g,id)=>add(g,g.cat.node(id,g.s)),
  'move-up':(g,id)=>reorder(g,id,-1),
  'move-down':(g,id)=>reorder(g,id,1),
  'remove-stop':(g,id)=>reorder(g,id,0),
  'undo-stop':g=>{g.line.draft.stations.pop();updateDraft(g,true)},
  'invert-line':g=>{g.line.draft.stations.reverse();updateDraft(g,true)},
  'delta-count':(g,id)=>{g.line.draft.count=clamp(g.line.draft.count+Number(id),1,64);updateDraft(g)},
  'reset-price':g=>{g.line.automatic=true;updateDraft(g)},
  'save-line':g=>save(g),
  'export-schedule':(g,id)=>csvSchedule(g,g.sim.service(id)),
  'view-train':(g,id)=>visit(g,'','home',{model:id,product:productName(STOCK[id],g.s.date),...(STOCK[id].freight?{freight:true,teu:27,tonnes:351,occupancy:.75,coches:13}:{})}),
  'open-service':(g,id)=>{
    const [key,which]=id.split('|');
    const job=g.sim.jobs.find(j=>j.id===key);
    const option=projectServices(g.sim,job)[Number(which)||0];
    if(!option)return newLine(g);
    const {stations,prefer,freight}=option;
    newLine(g,stations,freight?cargoDraft(g.sim,stations):null,{prefer});
  }
};
