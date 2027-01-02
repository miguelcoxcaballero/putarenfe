// Consejo de dirección y primeros pasos.
import {actors,voices as grabaciones,situation,subjects,portrait,titleOf,mandosVoz} from './voces.js';
import {planGeometry} from './red.js';
import {mapita} from './ventanas.js';
import {coaching,nextMonth} from './partida.js';
import {addDays} from './catalogo.js';
import {STOCK} from './material.js';
import {newLine} from './lineas.js';
import {btn,esc,icon,signed,money,pct,num,short,date,travelTime} from './ui.js';
import {clamp} from './geo.js';
import {readVoice} from './sonido.js';
import {obj} from './piezas.js';
import {retos,tira,centra,fotoMedida,mejoras,delNivel,puntos} from './direccion.js';

const voices={line:'1mv6adg',ridership:'nkkhn0',station:'z7gbtm',route:'195bbfb',profit:'1pw3f47'};
const labels=['Explotación','Tarifas','Material','Territorio','Inversión'];
const name=(g,id)=>g.cat.name(id,g.s);
const path=(g,ids)=>ids.map(id=>name(g,id)).join(' – ');

export function entry(g,ids,model=null,count=5){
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

// Atajos del objetivo en curso: propuestas ya calculadas, estaciones con más gente, la línea que pierde.
const atajo=(accion,id,icono,titulo,dato='',tono='',dibujo='')=>`<button type="button" class="${dibujo?'con-mapa':''}" data-do="${accion}" data-id="${esc(id)}">${dibujo||obj(icono,26)}<b>${esc(titulo)}</b><em class="${tono}">${esc(dato)}</em></button>`;
export function atajos(g,id){
  const {s,sim}=g,l=[];
  if(id==='line'){
    for(const {d,q,label} of introLines(g).slice(0,3))l.push(atajo('learn-line',d.stations.join(',')+'|'+d.model+'|'+d.count,'tren-av',label,signed(q.stats.profit)+' al día',q.stats.profit>=0?'bien':'mal',mapita(planGeometry(q.plan),{color:'#e14924',prop:1.3})));
    if(s.scenario==='brand'&&!sim.late)l.push(atajo('skip','2027-01-01','calendario','1 de enero de 2027'));
  }else if(id==='ridership'){
    const lleno=sim.ops.list.filter(q=>!q.paused&&!q.blocked&&!q.freight).sort((a,b)=>b.stats.denied-a.stats.denied)[0],hoy=sim.expected.riders,d=Math.min(7,Math.max(1,Math.ceil((1e5-s.all.riders)/Math.max(1,hoy))));
    if(hoy)l.push(atajo('skip',addDays(s.date,d),'calendario',d===1?'Avanzar un día':'Avanzar '+d+' días','+'+short(hoy*d)+' viajeros','bien'));
    if(lleno)l.push(atajo('line',lleno.id,'viajeros',lleno.name,num(lleno.stats.denied)+' sin plaza','mal'));
  }else if(id==='station'){
    let ids=Object.entries(sim.ops.totals).filter(([id,o])=>o.travelers>0&&g.cat.plan(id,s)).sort((a,b)=>b[1].travelers-a[1].travelers).slice(0,3).map(([id])=>id);
    if(!ids.length)ids=['st60000','st71801','st04040'];
    for(const k of ids)l.push(atajo('management',k,'estacion',name(g,k),s.stations[k]?'En gestión':short(sim.ops.totals[k]?.travelers||0)+' al día'));
  }else if(id==='route')l.push(atajo('example-work','vll,sal','via','Valladolid – Salamanca'),atajo('example-work','ovi,leo','tunel','Oviedo – León'));
  else if(id==='profit'){
    const peor=worst(g);if(peor)l.push(atajo('line',peor.id,'retraso',peor.name,signed(peor.stats.profit)+' al día',peor.stats.profit<0?'mal':'bien'));
    l.push(atajo('skip',nextMonth(s.date),'calendario','Cerrar el mes',signed(s.month.income-s.month.expenses),s.month.income>=s.month.expenses?'bien':'mal'));
  }
  return `<div class="dx-atajos" role="group" aria-label="Sugerencias">${l.join('')}</div>`;
}
// Botón de voz: el altavoz lo actualiza por sus tres piezas (i, span y em).
const escucha=(g,q)=>{const on=g.speaker?.id===q.id&&g.speaker.playing;return `<button type="button" class="dx-voz" data-do="voice" data-id="${esc(q.id)}" aria-pressed="${!!on}"><i>${icon(on?'pause':'play',14)}</i><span>${on?'Pausar':'Escuchar, '+Math.ceil(q.duration)+' s'}</span><em style="width:${g.speaker?.id===q.id?g.speaker.progress*100:0}%"></em></button>${mandosVoz(g,q.id)}`};
const vozDe=(g,id)=>id==='line'&&g.s.scenario==='today'?'xundv2':voices[id];
/** Una frase sobre el reto elegido. La voz dice algo más; su texto sale en el rótulo mientras suena. */
export function consejo(g,id,frase){
  const q=grabaciones.get(vozDe(g,id));if(!q)return '';
  const quien=actors.find(a=>a.id===q.person)?.name||'';
  return `<div class="dx-dice"><img alt="" src="${esc(portrait(q))}"><p><b>${esc(quien)}</b>${esc(frase||q.text)}</p>${escucha(g,q)}</div>`;
}
function guide(g,p){
  const q=coaching.find(o=>o.id===p.id)||g.sim.coaching||coaching[0];
  return {...retos(g,q.id),after:(_,__,enter)=>{
    centra();
    if(!enter||g.s.guideSeen[q.id])return;
    g.s.guideSeen[q.id]=true;
    if(g.pref.autoSpeech&&g.s.coach)readVoice(g,vozDe(g,q.id),true);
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
// Cada consejero defiende las medidas de lo suyo, de más a menos querida.
const DEFENSA={president:['estacion-viva','arte','museo','asiento-silencio'],minister:['abono-gratis','taquilla','tarifa-rural'],successor:['seguridad-agil','maquinistas'],treasury:['precio-dinamico','control-billetes','conduccion'],
  riders:['wifi','atencion','cafeteria','devolucion-retraso'],workshop:['formacion','limpieza'],adif:['noche-via','cabras','solar','conduccion'],mayor:['parada-demanda','autobus','tarifa-rural'],rival:['mercancias-noche','bicis','mascotas']};
// En cada asunto, dos voces enfrentadas y lo que pide cada una.
const ASUNTOS=[
  [[['riders','maquinistas'],['riders','atencion']],[['treasury','conduccion'],['treasury','control-billetes']]],
  [[['riders','abono-gratis'],['riders','devolucion-retraso']],[['treasury','precio-dinamico'],['treasury','control-billetes'],['mayor','tarifa-rural']]],
  [[['workshop','formacion'],['workshop','limpieza']],[['riders','wifi'],['riders','bicis'],['riders','asiento-silencio']]],
  [[['mayor','parada-demanda'],['mayor','autobus'],['mayor','tarifa-rural']],[['adif','cabras'],['adif','noche-via'],['rival','mascotas']]],
  [[['adif','solar'],['adif','noche-via'],['successor','maquinistas']],[['treasury','mercancias-noche'],['treasury','conduccion']]]
];
/** La medida que pone sobre la mesa: la votada este mes, la primera que se puede aprobar o la que ya está en vigor. */
function ponencia(g,a,opciones,no){
  const todas=a.familias.flatMap(f=>f.politicas),mes=g.s.date.slice(0,7),l=opciones.map(([who,id])=>({who,m:todas.find(m=>m.id===id)})).filter(q=>q.m&&q.m.id!==no);
  const votada=l.find(q=>q.m.nivel&&q.m.desdeFecha?.slice(0,7)===mes);
  if(votada)return {...votada,v:votada.m.niveles[votada.m.nivel-1],votada:true};
  const sube=q=>q.m.niveles[q.m.nivel],libre=l.find(q=>sube(q)?.abierto&&q.m.abierta&&!q.m.nivel)||l.find(q=>sube(q)?.abierto&&q.m.abierta)||l.find(q=>q.m.nivel)||l[0];
  return {...libre,v:sube(libre)||libre.m.niveles.at(-1),vigor:!sube(libre)};
}
const CONTRA={happy:'worried',proud:'worried',determined:'worried',worried:'determined',angry:'determined',surprised:'determined',disappointed:'determined'};
function boardroom(g,p){
  const topic=clamp(Number(p.topic)||0,0,4),a=g.sim.insight().politicas();
  const [what,number,mood,action,id,call]=advice(g,topic),[lado1,lado2]=ASUNTOS[topic];
  const B=ponencia(g,a,lado2),A=ponencia(g,a,p.speaker&&p.speaker!==B.who?DEFENSA[p.speaker].map(id=>[p.speaker,id]):lado1,B.m.id);
  const postura=(q,otra,lado)=>{
    const voz=situation(q.who,topic,lado==='uno'?mood:CONTRA[mood])||situation(q.who,topic,'determined'),quien=actors.find(a=>a.id===q.who),cuesta=q.v.nivel-q.m.nivel,libres=a.libres+(otra.votada?1:0),puede=q.v.abierto&&q.m.abierta&&libres>=cuesta&&!q.m.bloqueo||otra.votada&&q.v.abierto&&q.m.abierta&&libres>=cuesta;
    const mando=q.votada?`<span class="dx-vigor">${obj('check',22)}Aprobada</span>`:q.vigor?`<span class="dx-vigor">${obj('check',22)}En vigor</span>`:`<button type="button" class="dx-vota" data-do="council-vote" data-id="${esc([q.m.id,q.v.nivel,otra.votada?otra.m.id:''].join('|'))}"${puede?'':' disabled'}>${!q.v.abierto||!q.m.abierta?obj('candado',18)+'Nivel '+q.v.pide:!puede?'Faltan puntos':otra.votada?'Cambiar a esta':'Aprobar'}</button>`;
    return `<article class="${lado} ${q.votada?'votada':otra.votada?'descartada':''}"><figure><img alt="" src="${esc(portrait(voz))}"><figcaption><b>${esc(quien?.name||'')}</b><small>${esc(titleOf[q.who]||'')}</small></figcaption></figure>
      <div><span class="dx-escena">${fotoMedida(g,q.m.id)}</span><h3>${esc(q.m.nombre)}</h3><p title="${esc(q.m.explica)}">${esc(q.v.nombre)}</p>
        <span class="dx-mejoras">${mejoras(delNivel(q.v))}</span><p class="dx-coste">${puntos(Math.max(1,q.votada||q.vigor?q.m.nivel:cuesta))}<b class="${q.v.netoMes<0?'mal':'bien'}">${esc(signed(q.v.netoMes))}<small> al mes</small></b></p>
        <footer>${mando}${escucha(g,voz)}</footer></div></article>`};
  return {title:'Consejo',overline:date(g.s.date,'long'),cover:true,after:centra,
    content:`${tira(labels.map((n,i)=>`<button type="button" data-do="agenda" data-id="${i}" aria-pressed="${i===topic}">${n}</button>`).join(''),'Orden del día',`<span class="dx-puntos" title="Puntos de dirección libres">${Array.from({length:a.cupo},(_,i)=>`<i class="${i<a.libres?'':'gastado'}"></i>`).join('')}<b>${a.libres} de ${a.cupo} libres</b></span>`)}
    <div class="dx dx-consejo"><header class="dx-orden"><p><b>${esc(what)}</b><span>${esc(number)}</span></p>${btn(action,call,'arrow-right',id)}</header>
      <div class="dx-debate">${postura(A,B,'uno')}<i class="dx-contra">o</i>${postura(B,A,'dos')}</div>
      <div class="dx-mesa" role="group" aria-label="Pedir otra opinión">${actors.map(a=>{const q=situation(a.id,topic,mood);return q?`<button type="button" data-do="select-actor" data-id="${a.id}" title="${esc(titleOf[a.id])}" aria-pressed="${a.id===A.who||a.id===B.who}"><img alt="" src="${esc(portrait(q))}"><b>${esc(a.name)}</b></button>`:''}).join('')}</div></div>`,footer:' '};
}
export const panels={guide,boardroom};
export const actions={
  // Aprueba la medida de un lado. Si este mes ya se votó la del otro, la retira antes.
  'council-vote':(g,id)=>{
    const [k,nivel,otra]=id.split('|');
    if(otra)g.sim.policy(otra,0);
    g.sim.policy(k,+nivel);g.changed();
  },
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
