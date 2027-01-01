import {actors,interview,situation,subjects,portrait} from './voces.js';
import {planGeometry} from './red.js';
import {mapita,ficha,galeria,avance} from './ventanas.js';
import {coaching,nextMonth} from './partida.js';
import {addDays} from './catalogo.js';
import {STOCK} from './material.js';
import {newLine} from './lineas.js';
import {btn,ib,blurb,esc,icon,row,sub,money,signed,pct,num,date,metric,travelTime,tabs} from './ui.js';
import {clamp} from './geo.js';
import {readVoice} from './sonido.js';

const taskName={line:'Abrir una línea',ridership:'Conseguir viajeros',station:'Mejorar una estación',route:'Construir',profit:'Acabar en positivo'};
const voices={line:'1mv6adg',ridership:'nkkhn0',station:'z7gbtm',route:'195bbfb',profit:'1pw3f47'};
const labels=['Explotación','Tarifas','Material','Territorio','Inversión'];
const name=(g,id)=>g.cat.name(id,g.s);
const path=(g,ids)=>ids.map(id=>name(g,id)).join(' – ');
const lineGoal=(id,done)=>done?'Cumplido':taskName[id];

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
const estimate=(g,{d,q,label},i)=>ficha({accion:'learn-line',id:d.stations.join(',')+'|'+d.model+'|'+d.count,titulo:label,
  imagen:mapita(planGeometry(q.plan),{color:['#3fc7b4','#ff9a5c','#6db4ff'][i]}),marca:travelTime(q.plan.minutes),nota:STOCK[d.model].name+', '+d.count+' por sentido',
  pie:`<span class="linea-datos"><b class="${q.stats.profit>=0?'positive':'negative'}">${signed(q.stats.profit)}</b><small>al día</small></span>${avance(q.stats.occupancy,'Ocupación')}`});
function goal(g,q){
  const {s,sim}=g;
  if(q.id==='line'){
    const c=sim.public.find(v=>v.id===s.scenario);
    const opening=c&&!c.done?row('project',c.id,'Ver la apertura',c.name+' · '+date(c.date),'hard-hat'):'';
    const newYear=s.scenario==='brand'&&!sim.late?row('skip','2027-01-01','Avanzar al estreno','El reto cuenta las líneas creadas ya en 2027','calendar-days'):'';
    const list=introLines(g);
    return [
      'Elige una propuesta. En la pantalla siguiente podrás mover paradas, cambiar el tren y ajustar horarios. El coste estimado incluye el alquiler de las unidades que falten.',
      `${opening}${newYear}<div>${sub('Previsión por servicio')}${galeria(list.map((q,i)=>estimate(g,q,i)))}</div>
      ${blurb('Guardar la línea la pone en marcha. Para ver un tren, abre una de sus salidas y entra en 3D.','train-front')}`,
      ['new-line','Elegir mis propias paradas','map-pin']
    ];
  }
  if(q.id==='ridership'){
    const candidates=sim.ops.list.filter(l=>!l.paused&&!l.blocked&&!l.freight);
    const busiest=candidates.sort((a,b)=>b.stats.denied-a.stats.denied)[0];
    const expected=sim.expected.riders,d=Math.max(1,Math.ceil((100000-s.all.riders)/Math.max(1,expected)));
    return [
      'Cada salida suma sus viajeros al arrancar. Puedes dejar que pase el tiempo o saltar varios días. Los trenes seguirán circulando y las obras avanzarán durante el salto.',
      `<div class="metrics">${metric('Viajeros',num(s.all.riders),'Objetivo de 100.000')}${metric('Previsión de hoy',num(expected),'En toda tu red')}</div>
        ${busiest?row('line',busiest.id,busiest.name,pct(busiest.stats.occupancy)+' de ocupación · '+num(busiest.stats.denied)+' sin plaza en un día tipo','train-front'):''}`,
      expected?['skip',d===1?'Avanzar un día':'Avanzar '+Math.min(d,7)+' días','fast-forward',addDays(s.date,Math.min(d,7))]:['new-line','Abrir una línea','route']
    ];
  }
  if(q.id==='station'){
    const options=Object.entries(sim.ops.totals).filter(([id,o])=>o.travelers>0&&g.cat.plan(id,s));
    let ids=options.sort((a,b)=>b[1].travelers-a[1].travelers).slice(0,3).map(([id])=>id);
    if(!ids.length)ids=['st60000','st71801','st04040'];
    return [
      'Entra en la ficha de una estación y asume su gestión. Abre Mejoras para revisar las colas y el aforo. Elige la intervención que resuelva la limitación más grave.',
      `<div>${sub('Estaciones con visita en 3D')}${ids.map(id=>row('management',id,name(g,id),
        num(sim.ops.totals[id]?.travelers||0)+' viajeros previstos · '+(s.stations[id]?'En gestión':'Ver diagnóstico'),'landmark')).join('')}</div>`,
      ['stations','Ver todas las estaciones','map']
    ];
  }
  if(q.id==='route')return [
    'Elige las cabeceras y las localidades intermedias. Orienta los andenes nuevos y encarga el estudio de viabilidad. Cuando llegue el informe, compara los trazados y decide si merece la pena construir.',
    `<div>${sub('Dos estudios para empezar')}
      ${row('example-work','vll,sal','Valladolid – Salamanca','Compara poblaciones y longitud','train-track')}
      ${row('example-work','ovi,leo','Oviedo – León','Prueba a cruzar la cordillera Cantábrica','mountain')}</div>
      ${blurb('El estudio se paga al encargarlo. La obra requiere otro anticipo y solo se inicia al elegir un trazado.','coins')}`,
    ['build','Proyectar otra línea','pencil']
  ];
  const deficit=worst(g);
  return [
    'El beneficio operativo se calcula al cerrar cada mes. Una línea con plazas vacías puede necesitar menos trenes. Si la demanda supera el aforo, ensaya una frecuencia adicional.',
    `<div class="metrics">${metric('Este mes',signed(s.month.income-s.month.expenses),'Resultado provisional')}${metric('Hoy',signed(sim.expected.income-sim.expected.costs),'Estimación operativa')}</div>
    ${deficit?row('line',deficit.id,deficit.name,signed(deficit.stats.profit)+' al día · '+pct(deficit.stats.occupancy)+' ocupación','chart-column'):''}
    ${row('skip',nextMonth(s.date),'Cerrar el mes',date(nextMonth(s.date),'long'),'calendar-days')}`,
    ['finances','Revisar las cuentas','wallet']
  ];
}
function guide(g,p){
  const q=coaching.find(o=>o.id===p.id)||g.sim.coaching||coaching[0],number=coaching.indexOf(q);
  const [lead,body,action]=goal(g,q);
  const [key,title,symbol,id='']=action;
  const speaker=q.id==='line'&&g.s.scenario==='today'?'xundv2':voices[q.id];
  const complete=!!g.s.goals[q.id];
  return {title:q.title,overline:'Primeros pasos · '+(number+1)+' de 5',cover:true,
    head:ib('goals','Ver mis retos','trophy','','small'),
    content:`<div class="stack director">
      <div class="lesson-progress">${coaching.map((o,i)=>`<button class="${o===q?'on':''} ${g.s.goals[o.id]?'done':''}" data-do="lesson" data-id="${o.id}" title="${esc(o.title)}" aria-label="${esc(o.title)}"><i></i></button>`).join('')}</div>
      <p class="lead-career">${esc(lead)}</p>
      ${body}
      ${interview(g,speaker)}
      <div class="flex split"><b>${esc(lineGoal(q.id,complete))}</b><span class="tag">${complete?'Cobrado':'Premio'} · ${money(q.award,0)}</span></div>
      ${btn('boardroom','Consultar al consejo','messages-square','','wide')}
    </div>`,footer:btn(key,title,symbol,id,'primary wide tall'),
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
  if(id===1&&risky)return [risky.name,signed(risky.stats.profit)+' al día · '+pct(risky.stats.occupancy)+' de ocupación',risky.stats.profit<0?'angry':'determined','edit-line',risky.id,'Revisar la tarifa'];
  if(id===2&&aging)return [STOCK[aging[0]].name,'Conservación del parque · '+num(aging[1].condition)+' %',aging[1].condition<74?'worried':'happy','model',aging[0],'Visitar el taller'];
  if(id===3&&lowest)return [name(g,lowest[0]),num(lowest[1].travelers)+' viajeros estimados al día',s.stations[lowest[0]]?'proud':'determined','territory','','Examinar el territorio'];
  if(id===4&&project)return [project.name,date(project.due||project.initialDate)+' · '+pct(project.progress),project.progress>.7?'happy':'determined','project',project.id,'Examinar las obras'];
  return ['Tu compañía',s.services.length+' servicios · '+money(s.cash),'determined','new-line','','Abrir una línea'];
}
const defaultPeople=['riders','treasury','workshop','mayor','adif'];
function boardroom(g,p){
  const topic=clamp(Number(p.topic)||0,0,4);
  const [what,number,mood,action,id,call]=advice(g,topic);
  const speaker=p.speaker||defaultPeople[topic];
  const idle=!p.speaker&&action==='new-line';
  const current=idle?{id:voices.line}:situation(speaker,topic,mood);
  const items=actors.map(person=>{
    const q=situation(person.id,topic,mood);
    return `<button type="button" class="cast-portrait" data-do="select-actor" data-id="${person.id}" title="${esc(person.name)}" aria-label="${esc(person.name)}" aria-pressed="${person.id===speaker}">
      <img alt="" src="${esc(portrait(q))}"></button>`;
  }).join('');
  return {title:'Consejo de dirección',overline:date(g.s.date,'long'),cover:true,
    content:`<div class="stack">
      ${tabs('agenda',labels.map((n,i)=>[i,n]),topic,'meeting-index')}
      <div class="dos-tercios"><div class="board-photo">${g.photos.image(['rescate/etapa-s1','rescate/etapa-s2','rescate/etapa-s3','rescate/etapa-s4','rescate/etapa-s5'][topic],g.s.date,'','',true)}
        <span><small>${esc(idle?'Antes de la primera salida':subjects[topic])}</small><b>${esc(what)}</b><strong>${esc(number)}</strong></span></div>
      <div class="stack"><div>${sub('Pedir otra opinión')}<div class="cast-row">${items}</div></div>
      ${interview(g,current.id)}</div></div>
      ${row('commissions','','Buzón de dirección','Encargos y compromisos pendientes','mail')}
      ${row('guide','','Primeros pasos','Cinco prácticas sobre tu red','book-open')}
    </div>`,footer:btn(action,call,'arrow-right',id,'primary wide tall')};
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
