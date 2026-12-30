import * as J from './conexiones.js';
// Panels for the playable map. All dates, budgets and paths come from the simulation.
import * as E from './engine.js';
import * as I from './infra.js';
import * as O from './operations.js';
import * as Lines from './lines.js';
import {CITIES, CITY, PROJECTS} from './data.js';

const esc = v => String(v??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const n = v => Math.round(v).toLocaleString('es-ES');
const sign = v => (v>=0?'+':'−')+Math.abs(v).toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})+' M€';
const duration = v=>v<60?Math.round(v)+' min':Math.floor(v/60)+' h '+String(Math.round(v)%60).padStart(2,'0');
const date = job => job.date ? job.date.split('-').reverse().join('/') : E.dateOf(job.due);
const cityList = [...CITIES].sort((a,b)=>a.name.localeCompare(b.name,'es'));
const swatches = ['Verde','Carmín','Azul','Ocre','Violeta','Celeste','Oliva','Naranja'];

export function controlHTML(s,small,routeColor) {
  const routes=s.routes.filter(r=>r.active).sort((a,b)=>Number(!!b.designed)-Number(!!a.designed));
  const stats=E.balance(s), stopped=s.ops.phase==='running'||s.ended;
  const jobs=I.publicWorks(s).filter(p=>!p.done);
  const key=jobs.filter(j=>j.id==='pajares'||j.id==='basque');
  const display=[...key,...jobs.filter(j=>!key.includes(j))].slice(0,2).sort((a,b)=>a.due-b.due);
  return `<div class="rc-top"><span>Centro de control</span><button data-action="control-toggle" aria-expanded="${!small}" aria-label="${small?'Desplegar':'Recoger'} el panel">${small?'＋':'−'}</button></div>
    ${small?'':`<div class="rc-detail">
      <div class="rc-kpi"><div><small>Viajeros / mes</small><b>${n(stats.passengers)}</b></div><div><small>Saldo previsto</small><b class="${stats.net>=0?'gain':'loss'}">${sign(stats.net)}</b></div></div>
      <button data-action="plan-list" class="rc-label"><span>${routes.length} línea${routes.length===1?'':'s'} en servicio</span><span>Ver red ›</span></button>
      <div class="rc-routes">${routes.slice(0,5).map(r=>`<button data-action="route" data-id="${r.id}" title="${esc(E.routeName(r))} · ${r.frequency} salidas por sentido · ocupación media"><i style="background:${routeColor(r)}"></i><span>${esc(E.routeName(r))}</span><b>${n(100*E.metrics(s,r).occupancy)} %</b></button>`).join('')}</div>
      ${display.length?`<button class="rc-label" data-action="view-works"><span>Obras públicas</span><span>Ver todas ›</span></button>
      ${display.map(p=>`<button class="rc-job" data-action="visit-work" data-id="${p.id}" title="${p.forecast?'Previsión del juego':'Hito histórico'} · ${date(p)}"><span>${esc(p.name)}</span><b>${p.forecast?'≈ ':''}${p.date.slice(0,4)}</b><i><u style="width:${100*O.constructionStatus(s,p).progress}%"></u></i></button>`).join('')}`:''}
    </div>`}
    <div class="rc-actions"><button class="rc-primary" data-action="plan-line" ${stopped?'disabled':''} title="${stopped?'Termina la jornada para planificar':'Crear línea (L)'}">＋ Crear línea</button><button data-action="view-works">Obras</button><button data-action="board-open">Horarios</button></div>`;
}

export function plannerHTML(s,d,q,error=''){
  const stops=d.via, valid=q&&!q.reason, lot=q?.lot;
  const label=q?.old?.active?'Guardar cambios':'Inaugurar · 4 M€';
  const slots=Number.isInteger(d.frequency)&&d.frequency>0&&d.frequency<=12&&Number.isFinite(d.first)&&Number.isFinite(d.last)?O.departures({...d,designed:true}):[];
  const txt=error||q?.reason||'';
  return `<header><div><small>Plan de servicio</small><h2>${d.id?'Editar línea':'Crear línea'}</h2></div><button data-action="plan-cancel" aria-label="Cerrar sin guardar">×</button></header>
    <div class="lp-scroll">
      <div class="lp-section"><b>Paradas · ${stops.length}/${Lines.MAX_STOPS}</b>${stops.length>1?'<button data-action="plan-reverse">⇅ Invertir</button>':''}</div>
      <p>Marca las ciudades en el mapa o elígelas aquí, por orden.</p>
      <ol style="--ink:${d.color}">${stops.map((c,i)=>`<li><i>${i+1}</i><strong>${esc(CITY[c].name)}</strong>${i?`<button data-action="plan-up" data-id="${i}" aria-label="Subir ${esc(CITY[c].name)}">↑</button>`:''}<button data-action="plan-remove" data-id="${i}" aria-label="Quitar ${esc(CITY[c].name)}">×</button></li>`).join('')}</ol>
      ${stops.length<Lines.MAX_STOPS?`<select id="lpCity" aria-label="Añadir parada"><option value="">＋ ${stops.length?'Añadir parada':'Elegir origen'}</option>${cityList.filter(c=>!stops.includes(c.id)).map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>`:''}
      ${!stops.length?`<button class="lp-demo" data-action="plan-demo">Probar Madrid → Segovia → Valladolid</button>`:''}
      ${q||stops.length>=2?`<div class="lp-section"><b>Identidad</b></div>
      <input id="lpName" maxlength="54" aria-label="Nombre de línea" placeholder="${esc(stops.map(c=>CITY[c].name).filter((c,i)=>!i||i===stops.length-1).join(' — '))}" value="${esc(d.name)}">
      <div class="lp-colors">${Lines.COLORS.map((color,i)=>`<button style="--swatch:${color}" data-action="plan-color" data-id="${color}" aria-label="${swatches[i]}" aria-pressed="${color===d.color}">${color===d.color?'✓':''}</button>`).join('')}</div>
      <div class="lp-section"><b>Servicio diario</b>${lot?.path.ok?`<strong>${n(q.route.km)} km · ${duration(q.minutes)}</strong>`:''}</div>
      <div class="lp-grid">
        <label>Primera salida<input id="lpFirst" type="time" min="04:00" max="23:59" value="${O.clockText(d.first)}"></label>
        <label>Última salida<input id="lpLast" type="time" min="04:00" max="23:59" value="${O.clockText(d.last)}" ${d.frequency===1?'disabled':''}></label>
        <label>Por sentido<select id="lpFrequency">${Array.from({length:12},(_,i)=>`<option value="${i+1}" ${d.frequency===i+1?'selected':''}>${i+1} salida${i?'s':''}</option>`).join('')}</select></label>
        <label>Billete (€)<input id="lpFare" type="number" min="1.5" max="150" step="0.1" placeholder="${q?.route.fare??'Auto'}" value="${d.fare??''}"></label>
      </div>
      <p class="lp-slots">${slots.map(v=>O.clockText(v)).join(' · ')}</p>
      ${q?`<label>Material rodante<select id="lpFleet"><option value="">Auto · ${esc(lot.m.name)}</option>${q.lots.map(x=>`<option value="${x.f.id}" ${x.f.id===d.fleet?'selected':''}>${esc(x.m.name)} · ${x.path.ok?x.free+' libres':'incompatible'}</option>`).join('')}</select></label>
      ${lot.path.ok?`<p>${lot.units} trenes necesarios · ${lot.free} libres en el lote</p>`:''}`:''}`:''}
      ${!q&&!txt?'<div class="lp-help">Elige al menos dos ciudades. La línea usará vías existentes. Para tender vía nueva, ve a Obras → Proyectos.</div>':''}
    </div>
    <footer>${txt?`<div role="alert" class="lp-error">${esc(txt)}</div>`:q?.forecast?`<div class="lp-forecast"><span>${n(q.forecast.passengers)} viajeros/mes</span><strong>${sign(q.forecast.net)}/mes</strong></div>`:''}
    <button class="rc-primary" data-action="plan-submit" ${valid?'':'disabled'}>${q?label:'Elige dos paradas'}</button></footer>`;
}

export function priorityButton(s,p){
  if(!p||p.done||s.ended)return '';
  if(p.advance||p.prioritised)return '<small>Obra reforzada</small>';
  try{
    const q=E.priorityQuote(s,p.id);
    return `<button class="btn small" data-action="invest-early" data-id="${p.id}">Adelantar ${q.months} mes${q.months===1?'':'es'} · ${q.cost} M€</button>`;
  }catch{return '';}
}

export function workList(s,nameOf){
  const list=I.constructionJobs(s).sort((a,b)=>Number(a.done)-Number(b.done)||a.due-b.due);
  const row=p=>{
    const st=O.constructionStatus(s,p),pct=n(100*st.progress);
    const label=p.type==='public'?(p.forecast?'Previsión del juego':'Calendario histórico'):'Obra propia';
    return `<article class="work-ticket ${p.done?'complete':''}"><small>${label} · ${date(p)}</small><h3>${esc(nameOf(p))}</h3>
      <div><span>${st.stage}${p.delay?' · +'+p.delay+' meses':''}</span><b>${pct} %</b></div>
      <div class="work-progress"><i style="width:${pct}%"></i></div>
      <div><button class="btn small" data-action="visit-work" data-id="${p.id}">Ver en mapa</button>${priorityButton(s,p)}</div></article>`;
  };
  const major=s.tenfe.megas.filter(p=>p.stage<4).map(p=>{
    const q=J.megaQuote(s,p.id);
    return `<article class="work-ticket"><small>Megaproyecto · ${p.stage} de 4 fases</small><h3>${esc(q.definition.name)}</h3><p>${esc(q.phase)} · ${p.due?'Hasta '+E.dateOf(p.due):esc(q.reason||'Pendiente de adjudicar')}${p.automatic?' · Continuidad activada':''}</p><div><button class="btn small" data-action="mega-list">Ver fases</button></div></article>`;
  }).join('');
  const active=list.filter(p=>!p.done),done=list.filter(p=>p.done);
  return `<div class="work-note"><strong>${I.occupiedCrews(s)} de 3 cuadrillas en uso</strong><p>Las obras públicas avanzan con el calendario sin usar tus cuadrillas. Sus porcentajes son estimaciones. Puedes financiar proyectos y adelantar aperturas futuras.</p><button class="btn primary" data-action="works-tab" data-id="projects">Explorar proyectos</button> <button class="btn" data-action="mega-list">Megaproyectos</button></div>
    <div class="work-grid">${major}${active.map(row).join('')}</div>
    ${done.length?`<h2 class="section">En servicio · ${done.length}</h2><div class="work-grid">${done.reverse().map(row).join('')}</div>`:''}`;
}
export function projects(s){
  const options=PROJECTS.filter(d=>!I.constructionJobs(s).some(p=>p.id===d.id));
  return `<div class="work-note"><strong>Tender vía nueva</strong><p>Las obras ocupan una cuadrilla. Una vez abiertas, podrás programar trenes sobre la nueva infraestructura. Plazos y costes simulados.</p><button class="btn primary" data-action="new-line">＋ Trazar vía propia</button></div>
    <div class="work-grid">${options.map(p=>{
      const q=E.projectQuote(s,p.id), km=I.TRAMOS.filter(t=>t.plan===p.id).reduce((v,t)=>v+t.km,0);
      return `<article class="work-ticket"><small>${esc(p.region)} · ${n(km)} km</small><h3>${esc(p.name)}</h3><p>${esc(p.desc)}</p><div>${q.months} meses · ${E.dateOf(q.due)}</div>
      <div><button class="btn small" data-action="visit-work" data-id="${p.id}">Mapa</button><button class="btn small primary" data-action="project" data-id="${p.id}" ${s.ended?'disabled':''}>Financiar · ${q.cost} M€</button></div></article>`;
    }).join('')}</div>${options.length?'':'<p>Ya has contratado todos los proyectos disponibles.</p>'}`;
}
export function delegateDialog(s){
  return `<div class="content"><div class="kicker">Dirección · ${E.dateOf(s.month)}</div><h1>Delegar la gestión</h1><p>Tu equipo resolverá los sucesos y las decisiones del consejo con prioridad al servicio y al gasto bajo. Pagará los gastos de sus decisiones y mantendrá tus líneas y encargos.</p><p>Las obras, las entregas, los ingresos y las elecciones seguirán su curso. La partida se guardará al terminar.</p>
    <div class="actions">${[1,3,6,12].map(m=>`<button class="btn ${m===3?'primary':''}" data-action="delegate-run" data-id="${m}">${m} mes${m===1?'':'es'}</button>`).join('')}<button class="btn" data-action="close-modal">Cancelar</button></div></div>`;
}
export function reportHTML(s,r,nameOf){
  return `<div class="content"><div class="kicker">Balance · ${E.dateOf(s.month)}</div><h1>${s.ended?'Fin del mandato':r.months+' mes'+(r.months===1?'':'es')+' de gestión'}</h1>
    <dl class="figures"><div><dt>Viajeros</dt><dd>${n(r.passengers)}</dd></div><div><dt>Explotación</dt><dd>${sign(r.net)}</dd></div><div><dt>Cambio en caja</dt><dd>${sign(r.difference)}</dd></div></dl>
    ${r.openings.length?`<h2 class="section">Puestas en servicio</h2><ul>${r.openings.map(p=>`<li>${esc(nameOf(p))} · ${date(p)}</li>`).join('')}</ul>`:''}
    <details class="delegation-log"><summary>${r.decisions.length} decisiones de tu equipo</summary>${r.decisions.map(([m,title,label])=>`<p><b>${E.dateOf(m)} · ${esc(title)}</b><br>${esc(label)}</p>`).join('')}</details>
    <div class="actions"><button class="btn primary" data-action="close-modal">Volver al mapa</button>${s.ended?'':'<button class="btn" data-action="delegate">Seguir delegando</button>'}</div></div>`;
}

// Compare the same origins on the current network and on a temporary copy
// with just the selected project open. Never move the campaign clock for a quote.
const corridors={
 'ext-platform':['pla','cac','mer','bad'],'ext-power':['pla','cac','mer','bad'],
 'burgos-av':['vll','bur'],'murcia-av':['ali','mur'],pajares:['leo','ovi','gij'],
 basque:['bil','vit'],almeria:['mur','alm'],burgosvitoria:['bur','vit'],
 navarra:['zar','pam'],extremadura:['mad','bad'],cartagena:['mur','car'],
 cantabria:['pal','san'],huelva:['sev','hue'],cerdedo:['our','pon'],
};
export function projectStops(s,id){
  const c=s.infra.custom.find(p=>p.id===id);
  if(c&&[c.a,c.b].every(name=>CITIES.some(city=>city.id===name)))return [c.a,c.b];
  return corridors[id]||[];
}
function bestRun(s,via){
  const plans=[I.PROFILES.ave,I.PROFILES.alvia,I.PROFILES.hybrid].map(profile=>I.plan(s,via,profile)).filter(p=>p.ok);
  return plans.sort((a,b)=>a.minutes-b.minutes)[0];
}
export function corridorHTML(s,id,job){
  const via=projectStops(s,id);
  if(!via.length)return '';
  const current=bestRun(s,via);
  const value=p=>p?duration(p.minutes+(via.length-2)*2):'Sin conexión';
  let result='<p>Mejor tiempo estimado · '+value(current)+'</p>';
  if(!job?.done){
    const sim={...s,infra:{...s.infra,t:{...s.infra.t},c:[...s.infra.c]}};
    const segments=job?.segments||I.allTramos(s).filter(t=>t.plan===id||t.id===id).map(t=>t.id);
    for(const key of segments){
      const d=I.tramoDef(s,key),st=sim.infra.t[key]={...s.infra.t[key]};
      const changes=d.hist?.find(([day])=>day===job?.date)?.[1];
      if(changes){
        if('built' in changes)st.b=changes.built;
        if(changes.elec&&st.e==='no')st.e=changes.elec;
        if(changes.speed)st.v=Math.max(changes.speed,st.v);
        if(changes.gauge)st.g=changes.gauge;
        if(changes.changer)for(const node of [d.a,d.b])if(I.NODES[node].changerName&&!sim.infra.c.includes(node))sim.infra.c.push(node);
      }else st.b=true;
    }
    const after=bestRun(sim,via);
    result=`<p>Tiempo estimado con el tren compatible más rápido</p>
      <div class="corridor-compare"><span>Hoy<b>${value(current)}</b></span><span>Con la obra<b>${value(after)}</b></span></div>`;
  }
  return `<section class="corridor-impact"><h3>${via.map(c=>esc(CITY[c].name)).join(' → ')}</h3>${result}
    ${job?.done?`<button class="btn primary" data-action="service-on-track" data-id="${id}">Crear servicio aquí</button>`:''}</section>`;
}
