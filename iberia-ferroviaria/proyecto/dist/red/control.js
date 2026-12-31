import {canDecide,risks,cause,tripName,tripNo,effect,RESPONSES,connections} from './regulacion.js';
import {planGeometry,planPoints} from './red.js';
import {STOCK,productName} from './material.js';
import {interview} from './voces.js';
import {timetableFor} from './operaciones.js';
import {icon,ib,btn,esc,num,short,date,clock,money,pct,signed,sub,blurb,pair,metric,row,tabs,empty,disabled,notice} from './ui.js';

const tag=(text,color='')=>`<span class="tag ${color}">${esc(text)}</span>`;
const delayText=t=>t?'+'+num(t)+' min':'En hora';
const audience=t=>t.freight?num(t.tonnes)+' t':num(t.passengers)+' viajeros';
const train=(g,t)=>tripNo(t)+' · '+tripName(g.cat,g.s,t);
const preselect=t=>t.delay>15?'warn':'';
export function deskLink(sim){
  const n=risks(sim).length;
  return row('dispatch','','Centro de control',n?'Hay '+n+(n===1?' salida con demora prevista':' salidas con demora prevista'):'Consultar salidas, enlaces y demoras','radio',n?tag(num(n),'warn'):'');
}
function dispatch(g,p){
  const {s,sim}=g,tab=p.tab||'open';
  const affected=risks(sim);
  const completed=sim.today.filter(t=>Object.hasOwn(s.operated,t.id));
  const delayed=completed.filter(t=>t.delay>5);
  const list=tab==='open'?affected:sim.today.filter(t=>t.delay>5||t.reply);
  const order=[...list].sort((a,b)=>a.start-b.start);
  const risk=affected.reduce((n,t)=>n+t.passengers,0);
  const total=completed.length;
  const content=[`<div class="metrics">
    ${metric('Puntualidad de hoy',total?pct(1-delayed.length/total,1):'—',num(total)+(total===1?' salida contabilizada':' salidas contabilizadas'))}
    ${metric('Pendientes',num(affected.length),num(risk)+' viajeros previstos')}
    ${metric('Intervenciones',num(s.month.managed),'Este mes · '+money(s.month.incidents,0))}
    ${metric('Minutos recuperados',num(s.month.minutesSaved),'Este mes · en origen')}</div>`];
  content.push(tabs('dispatch-tab',[['open','Por resolver'],['all','Jornada'],['log','Decisiones']],tab));
  if(tab==='log'){
    content.push(`<div>${s.control?.map(q=>`<div class="sent-note">
      <small>${date(q.date)} · ${clock(q.minute)} · ${esc(q.number)}</small>
      <b>${esc(RESPONSES[q.action]?.label||'Respuesta')} · ${esc(q.title)}</b>
      <p>${num(q.initial)} → ${num(q.delay)} min · ${money(q.price,0)}${q.saved?' · '+num(q.saved)+' viajeros con enlace protegido':''}${q.protectedCount?' · '+num(q.protectedCount)+' viajeros atendidos':''}</p>
    </div>`).join('')||empty('Sin incidencias tratadas','Las intervenciones se registran aquí.','clipboard-list')}</div>`);
  }else{
    content.push(`<div>${sub(tab==='open'?'Próximas salidas afectadas':'Demoras de hoy')}
      ${order.map(t=>row('incident-train',t.id,clock(t.start)+' · '+tripName(g.cat,s,t),
        (t.reply?RESPONSES[t.reply].label:canDecide(s,t)?cause(s,t):'Salida cerrada')+' · '+audience(t),'train-front',tag(delayText(t.delay),preselect(t)))).join('')||
        empty('Todo en orden','Los trenes con más de cinco minutos de demora aparecerán aquí.','circle-check')}</div>`);
    content.push(blurb('Puedes intervenir hasta la hora programada de salida. Las demoras, los costes y las conexiones se simulan solo para tus líneas.','clock'));
  }
  return {title:'Centro de control',overline:date(s.date,'long')+' · '+clock(s.minute),content:`<div class="stack">${content.join('')}</div>`,
    footer:btn('lines','Mis líneas','route','','wide'),head:ib('pause','Pausa o continuar',g.speed?'pause':'play','','small')};
}
function sheet(g,p){
  const {sim,s,cat}=g,t=sim.byDuty.get(p.id);
  if(!t)return {title:'Expedición cerrada',content:empty('La jornada ha cambiado','Puedes consultar las respuestas en el registro del centro de control.','calendar-days'),footer:btn('dispatch','Volver al centro de control','radio','','wide')};
  const calls=timetableFor(t.service,t.back),from=calls[0],to=calls.at(-1),m=STOCK[t.service.model];
  const pending=canDecide(s,t),atRisk=connections(sim,t),q=effect(t.baseDelay,'crew');
  const body=[`<div class="trip-endpoints"><div><b>${clock(t.start)}</b><span>${esc(cat.name(from.id,s))}</span></div>
    <small>${delayText(t.delay)}${icon('arrow-right',16)}</small>
    <div><b>${clock(t.arrival+t.delay)}${t.arrival+t.delay>=1440?'<sup>+1</sup>':''}</b><span>${esc(cat.name(to.id,s))}</span></div></div>`,
    `<div>${pair('Causa prevista',cause(s,t))}${pair('Salida efectiva',clock(t.start+t.delay))}
      ${pair('Servicio',audience(t))}${pair('Material',m.name)}</div>`];
  if(t.reply)body.push(blurb(RESPONSES[t.reply].label+' · '+t.baseDelay+' → '+t.delay+' min. Respuesta registrada.','circle-check'));
  else if(!pending)body.push(blurb('La salida ya está cerrada. Puedes seguir el tren durante el recorrido.','clock'));
  if(atRisk.length)body.push(`<div>${sub('Enlaces en riesgo',tag(atRisk.length))}
    ${atRisk.slice(0,8).map(x=>row('trip',x.id,cat.name(x.station,s)+' → '+cat.name(x.to,s),clock(x.dep)+' · '+x.number+' · Faltan '+x.extra+' min','arrow-left-right',tag('≈ '+x.projected+' personas'))).join('')}
    <small class="smallprint">Estimación de transferencias en el mismo recinto con un margen mínimo de 6 a 10 minutos.</small></div>`);
  if(pending){
    const protectedLinks=atRisk.filter(a=>t.delay-q.delay>=a.extra).length;
    const hint={
      crew:'La demora baja de '+num(t.delay)+' a '+num(q.delay)+' min.'+(protectedLinks?protectedLinks===1?' Se salva un enlace.':' Se salvan '+num(protectedLinks)+' enlaces.':''),
      care:'Información y alternativas para '+num(t.passengers)+' viajeros. Reduce un 87 % la penalización de satisfacción. La demora se mantiene.',
      carry:'El tren conserva los '+num(t.delay)+' minutos de demora. Se aplican las consecuencias de la espera.'
    };
    body.push(`<div>${sub('Respuesta en origen')}
      ${Object.entries(RESPONSES).filter(([id])=>id!=='care'||t.passengers>0).map(([id,a])=>`<button data-do="dispatch-action" data-id="${id}" class="response-option" ${disabled(a.price>s.cash&&a.price>0&&!s.unlimited)}>
        <span>${icon(a.icon,17)}<b>${esc(a.label)}</b><strong>${a.price?money(a.price):'Sin coste'}</strong></span>
        <small>${esc(hint[id])}</small></button>`).join('')}</div>`);
    if(!t.freight)body.push(interview(g,'17x5pj5',true));
  }
  if(!pending&&t.start+t.delay>=s.minute)body.push(row('board-at',s.date+'|'+t.id,'Avanzar a la salida · '+clock(t.start+t.delay),train(g,t),'clock-3','','board-at'));
  body.push(row('trip',t.id,'Ver la circulación',train(g,t),'map-pinned'));
  return {title:cause(s,t),overline:productName(m,s.date)+' '+tripNo(t),content:`<div class="stack">${body.join('')}</div>`,
    head:ib('pause','Pausa o continuar',g.speed?'pause':'play','','small'),
    footer:btn('dispatch','Volver al centro de control','radio','','wide'),
    focus:{id:t.service.id,ids:calls.map(c=>c.id),paths:[{main:true,paths:planGeometry(t.service.plan),color:'#e38b35'}]},
    fit:()=>g.atlas.fit(planPoints(t.service.plan),{maxScale:68})};
}
export const panels={dispatch,'incident-train':sheet};
export const actions={
  'dispatch-tab':(g,id)=>{g.page.tab=id;g.render(false)},
  'dispatch-action':(g,id)=>{
    const rec=g.sim.dispatch(g.page.id,id);
    g.speaker?.stop();g.changed();
    notice('Tren '+rec.number+' · '+RESPONSES[id].label+' · '+delayText(rec.delay),'ok','dispatch','Ver control');
  }
};
export function tick(g,newDay,plans){
  const p=g.page;
  if(!p||!Object.hasOwn(panels,p.kind))return;
  const t=g.s.date+'-'+Math.floor(g.s.minute);
  if(p.stamp!==t||plans||newDay){
    p.stamp=t;
    if(p.kind==='incident-train'&&newDay)return g.open('dispatch','',{replace:true});
    g.render();
  }
}
