// Consejo de dirección y primeros pasos.
import {actors,voices as grabaciones,situation,subjects,portrait,titleOf} from './voces.js';
import {planGeometry} from './red.js';
import {mapita} from './ventanas.js';
import {coaching,nextMonth} from './partida.js';
import {addDays} from './catalogo.js';
import {STOCK} from './material.js';
import {newLine} from './lineas.js';
import {btn,esc,icon,signed,money,pct,num,short,date,travelTime} from './ui.js';
import {clamp} from './geo.js';
import {readVoice} from './sonido.js';
import './direccion.js';

const voices={line:'1mv6adg',ridership:'nkkhn0',station:'z7gbtm',route:'195bbfb',profit:'1pw3f47'};
const labels=['Explotación','Tarifas','Material','Territorio','Inversión'];
const name=(g,id)=>g.cat.name(id,g.s);
const path=(g,ids)=>ids.map(id=>name(g,id)).join(' – ');
const captura=(goal,n)=>`<img src="${new URL('media/guia/'+goal+'-'+n+'.webp',import.meta.url).href}" alt="" decoding="async">`;

function entry(g,ids,model=null,count=5){
  const stations=ids.split(' '),sim=g.sim;
  const compatible=sim.net.suggest(stations,g.s.unlimited?2500:sim.year);
  const choice=compatible.find(t=>t.model.id===model)||compatible[0];
  if(!choice)return null;
  const d=sim.draft(stations);
  Object.assign(d,{model:choice.model.id,count});
  const q=sim.quote(d);
  return q.blocked||!q.stats?null:{d,q,label:path(g,stations)};
}
function introLines(g){
  const id=g.s.scenario,day=g.s.date;
  const first=id==='pajares'?['leo ovi','s130',6]:id==='history'&&day>='2022-07-21'?['mad vll bur','s100']:
    id==='basque'&&g.sim.public.find(j=>j.id==='basque')?.done?['bil vit don','s130']:
    id==='brand'?['bcn zar','s103']:['mad sal','s130',4];
  const options=[first,['bcn gir','s104',6],['sev mal','s112'],['mad zar bcn','s103',8]];
  if(!g.sim.serviceCount)options.unshift(options.pop());
  const suggestions=[];
  for(const params of options){
    const sample=entry(g,...params);
    if(sample)suggestions.push(sample);
    if(suggestions.length===3)break;
  }
  return suggestions;
}

// Cada reto en tres pasos, con el nombre corto que se ve en pantalla.
const PASOS={
  line:['Abrir una línea',['Elige una relación','Ajusta tren y horario','Guarda y circula']],
  ridership:['Llegar a 100.000 viajeros',['Pon el tiempo en marcha','Busca trenes llenos','Añade salidas']],
  station:['Mejorar una estación',['Abre una estación','Asume su gestión','Encarga una mejora']],
  route:['Construir vía',['Elige origen y destino','Repasa el trazado','Encarga el estudio']],
  profit:['Tres meses en positivo',['Revisa las cuentas','Corrige la que pierde','Cierra el mes']]
};
const relacion=(g,{d,q,label},i)=>`<button type="button" class="dx-relacion-nueva" data-do="learn-line" data-id="${esc(d.stations.join(',')+'|'+d.model+'|'+d.count)}"><span class="dx-escena">${mapita(planGeometry(q.plan),{color:'#e14924',prop:1.15})}</span>
  <b>${esc(label)}</b><span class="dx-datos"><span><b>${travelTime(q.plan.minutes)}</b><small>de viaje</small></span><span class="${q.stats.profit>=0?'bien':'mal'}"><b>${signed(q.stats.profit)}</b><small>al día</small></span><span><b>${pct(q.stats.occupancy)}</b><small>ocupación</small></span></span><small>${esc(STOCK[d.model].name)}, ${d.count} trenes por sentido</small></button>`;
const fila=(accion,id,titulo,dato='')=>`<button type="button" data-do="${accion}" data-id="${esc(id)}"><b>${esc(titulo)}</b><em>${esc(dato)}</em>${icon('chevron-right',18)}</button>`;
function goal(g,q){
  const {s,sim}=g;
  if(q.id==='line'){
    const c=sim.public.find(v=>v.id===s.scenario),list=introLines(g);
    const extra=(c&&!c.done?fila('project',c.id,'Ver la apertura',c.name+', '+date(c.date)):'')+(s.scenario==='brand'&&!sim.late?fila('skip','2027-01-01','Avanzar al 1 de enero de 2027'):'');
    return [`<div class="dx-relaciones">${list.map((q,i)=>relacion(g,q,i)).join('')}</div>${extra?`<div class="dx-filas">${extra}</div>`:''}`,['new-line','Elegir mis propias paradas','map-pin']];
  }
  const pasos=`<ol class="dx-capturas">${PASOS[q.id][1].map((t,i)=>`<li><span class="dx-escena">${captura(q.id,i+1)}</span><p><i>${i+1}</i>${t}</p></li>`).join('')}</ol>`;
  if(q.id==='ridership'){
    const busiest=sim.ops.list.filter(l=>!l.paused&&!l.blocked&&!l.freight).sort((a,b)=>b.stats.denied-a.stats.denied)[0];
    const expected=sim.expected.riders,d=Math.max(1,Math.ceil((100000-s.all.riders)/Math.max(1,expected)));
    return [pasos+`<div class="dx-filas"><div><b>Previsión de hoy</b><em>${num(expected)} viajeros</em></div>${busiest?fila('line',busiest.id,busiest.name,num(busiest.stats.denied)+' sin plaza'):''}</div>`,
      expected?['skip',d===1?'Avanzar un día':'Avanzar '+Math.min(d,7)+' días','fast-forward',addDays(s.date,Math.min(d,7))]:['new-line','Abrir una línea','route']];
  }
  if(q.id==='station'){
    let ids=Object.entries(sim.ops.totals).filter(([id,o])=>o.travelers>0&&g.cat.plan(id,s)).sort((a,b)=>b[1].travelers-a[1].travelers).slice(0,3).map(([id])=>id);
    if(!ids.length)ids=['st60000','st71801','st04040'];
    return [pasos+`<div class="dx-filas">${ids.map(id=>fila('management',id,name(g,id),s.stations[id]?'En gestión':num(sim.ops.totals[id]?.travelers||0)+' viajeros')).join('')}</div>`,['stations','Ver todas las estaciones','map']];
  }
  if(q.id==='route')return [pasos+`<div class="dx-filas">${fila('example-work','vll,sal','Valladolid – Salamanca','Meseta')}${fila('example-work','ovi,leo','Oviedo – León','Cordillera Cantábrica')}</div>`,['build','Proyectar otra línea','pencil']];
  const deficit=worst(g);
  return [pasos+`<div class="dx-filas"><div><b>Este mes</b><em>${signed(s.month.income-s.month.expenses)}</em></div>${deficit?fila('line',deficit.id,deficit.name,signed(deficit.stats.profit)+' al día'):''}${fila('skip',nextMonth(s.date),'Cerrar el mes',date(nextMonth(s.date),'long'))}</div>`,['finances','Revisar las cuentas','wallet']];
}
// Botón de voz: el altavoz lo actualiza por sus tres piezas (i, span y em).
const escucha=(g,q)=>{const on=g.speaker?.id===q.id&&g.speaker.playing;return `<button type="button" class="dx-voz" data-do="voice" data-id="${esc(q.id)}" aria-pressed="${!!on}"><i>${icon(on?'pause':'play',14)}</i><span>${on?'Pausar':'Escuchar, '+Math.ceil(q.duration)+' s'}</span><em style="width:${g.speaker?.id===q.id?g.speaker.progress*100:0}%"></em></button>`};
function guide(g,p){
  const q=coaching.find(o=>o.id===p.id)||g.sim.coaching||coaching[0],number=coaching.indexOf(q);
  const [body,[key,title,symbol,id='']]=goal(g,q),[titulo,pasos]=PASOS[q.id];
  const speaker=q.id==='line'&&g.s.scenario==='today'?'xundv2':voices[q.id],voz=grabaciones.get(speaker),complete=!!g.s.goals[q.id];
  return {title:'Primeros pasos',overline:q.title,cover:true,
    content:`<div class="dx dx-guia"><aside><nav aria-label="Lecciones">${coaching.map((o,i)=>`<button type="button" class="${g.s.goals[o.id]?'hecha':''}" data-do="lesson" data-id="${o.id}"${o===q?' aria-current="step"':''}><i>${g.s.goals[o.id]?icon('check',16):i+1}</i><b>${PASOS[o.id][0]}</b></button>`).join('')}</nav>
      ${voz?`<div class="dx-consejero"><img alt="" src="${esc(portrait(voz))}">${escucha(g,voz)}</div>`:''}</aside>
      <section data-do-lesson="${q.id}"><header><h3>${esc(titulo)}</h3><p>${complete?'Cobrado':'Premio'} <b>${money(q.award,0)}</b></p></header>${q.id==='line'?`<ol class="dx-orden">${pasos.map((t,i)=>`<li><i>${i+1}</i>${t}</li>`).join('')}</ol>`:''}${body}</section></div>`,
    footer:btn(key,title,symbol,id,'primary'),
    after:(_,__,enter)=>{
      if(!enter||g.s.guideSeen[q.id])return;
      g.s.guideSeen[q.id]=true;
      if(g.pref.autoSpeech&&g.s.coach)readVoice(g,speaker,true);
      g.laterSave();
    }};
}
const inService=g=>g.sim.ops.list.filter(l=>l.stats&&!l.paused&&!l.blocked);
const worst=g=>inService(g).sort((a,b)=>a.stats.profit-b.stats.profit)[0];
function advice(g,id){
  const active=inService(g),s=g.s;
  const risky=worst(g),full=active.sort((a,b)=>b.stats.denied-a.stats.denied)[0];
  const aging=Object.entries(s.fleet).filter(([,n])=>n.qty>0).sort(([,a],[,b])=>a.condition-b.condition)[0];
  const lowest=Object.entries(g.sim.ops.totals).filter(([id,q])=>q.travelers>0&&!g.cat.node(id,s)?.cargo).sort((a,b)=>a[1].travelers-b[1].travelers)[0];
  const project=g.sim.works.sort((a,b)=>a.remaining-b.remaining)[0];
  if(id===0&&full)return [full.name,num(full.stats.denied)+' sin plaza en un día tipo',full.stats.denied>0?'worried':'proud','edit-line',full.id,'Revisar las salidas'];
  if(id===1&&risky)return [risky.name,signed(risky.stats.profit)+' al día, '+pct(risky.stats.occupancy)+' de ocupación',risky.stats.profit<0?'angry':'determined','edit-line',risky.id,'Revisar la tarifa'];
  if(id===2&&aging)return [STOCK[aging[0]].name,'Conservación del parque, '+num(aging[1].condition)+' %',aging[1].condition<74?'worried':'happy','model',aging[0],'Visitar el taller'];
  if(id===3&&lowest)return [name(g,lowest[0]),num(lowest[1].travelers)+' viajeros estimados al día',s.stations[lowest[0]]?'proud':'determined','territory','','Examinar el territorio'];
  if(id===4&&project)return [project.name,date(project.due||project.initialDate)+', '+pct(project.progress),project.progress>.7?'happy':'determined','project',project.id,'Examinar las obras'];
  return ['Tu compañía',s.services.length+' servicios, '+money(s.cash),'determined','new-line','','Abrir una línea'];
}
const defaultPeople=['riders','treasury','workshop','mayor','adif'];
// Quién lleva la contraria en cada asunto, y con qué ánimo.
const enfrente=['treasury','riders','treasury','treasury','minister'],CONTRA={happy:'worried',proud:'worried',determined:'worried',worried:'determined',angry:'determined',surprised:'determined',disappointed:'determined'};
function boardroom(g,p){
  const topic=clamp(Number(p.topic)||0,0,4);
  const [what,number,mood,action,id,call]=advice(g,topic);
  const speaker=p.speaker||defaultPeople[topic],idle=!p.speaker&&action==='new-line';
  const current=grabaciones.get((idle?{id:voices.line}:situation(speaker,topic,mood)).id);
  const otro=enfrente[topic]===current.person?'president':enfrente[topic],replica=situation(otro,topic,CONTRA[mood])||situation(otro,topic,'determined');
  const persona=q=>actors.find(a=>a.id===q.person);
  const postura=(q,lado)=>`<article class="${lado}"><img alt="" src="${esc(portrait(q))}"><div><small>${esc(titleOf[q.person]||'')}</small><b>${esc(persona(q)?.name||'')}</b><p>${esc(q.text)}</p>${escucha(g,q)}</div></article>`;
  return {title:'Consejo',overline:date(g.s.date,'long'),cover:true,
    content:`<div class="dx dx-consejo"><div class="dx-segmentos" role="group" aria-label="Orden del día">${labels.map((n,i)=>`<button type="button" data-do="agenda" data-id="${i}" aria-pressed="${i===topic}">${n}</button>`).join('')}</div>
      <div class="dx-debate">${postura(current,'uno')}<section><div class="dx-escena">${g.photos.image(['rescate/etapa-s2','rescate/tech-dinamico','rescate/mega-taller','rescate/territorio-soria','rescate/mega-teruel'][topic],g.s.date,'','',true)}</div><small>${esc(idle?'Antes de la primera salida':subjects[topic])}</small><h3>${esc(what)}</h3><p>${esc(number)}</p></section>${replica?postura(replica,'dos'):''}</div>
      <div class="dx-mesa" role="group" aria-label="Pedir otra opinión">${actors.map(a=>{const q=situation(a.id,topic,mood);return q?`<button type="button" data-do="select-actor" data-id="${a.id}" title="${esc(a.name)}" aria-label="${esc(a.name)}" aria-pressed="${a.id===current.person}"><img alt="" src="${esc(portrait(q))}"><small>${esc(titleOf[a.id])}</small></button>`:''}).join('')}</div></div>`,footer:btn(action,call,'arrow-right',id,'primary')};
}
export const panels={guide,boardroom};
export const actions={
  lesson:(g,id)=>{g.speaker?.stop();g.open('guide',id,{replace:true})},
  'learn-line':(g,id)=>{
    const [ids,model,count]=id.split('|');
    const d=g.sim.draft(ids.split(','));
    d.count=+count;d.model=model;
    newLine(g,[],d,{manual:true});
  },
  agenda:(g,id)=>{g.speaker?.stop();g.page.topic=+id;g.page.speaker=null;g.render(false)},
  'select-actor':(g,id)=>{
    if(!actors.some(p=>p.id===id))return;
    if(g.page.speaker!==id)g.speaker?.stop();
    g.page.speaker=id;g.render();
    const topic=g.page.topic||0;
    readVoice(g,situation(id,topic,advice(g,topic)[2]).id,true);
  }
};
export function tick(g,newDay,plans){
  if(g.page&&(g.page.kind==='boardroom'||g.page.kind==='guide')&&(plans||newDay))g.render();
}
