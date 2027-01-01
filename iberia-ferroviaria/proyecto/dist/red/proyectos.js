import {clamp,coordinates,distance} from './geo.js';
import {lineSlice} from './red.js';
import {fold} from './poblacion.js';
import {getGeometry,addDays} from './catalogo.js';
import {jobPhase,jobDate,jobPaths,projectServices,proposed,upgradeOptions,publicJobs,PHASES} from './obras.js';
import {dossiers,summaryName,profile,budgetDetail,riskDetail,bindProfile} from './trazado.js';
import {gaugeName,gaugeSize,powerName} from './material.js';
import {mapita,ficha,galeria,avance} from './ventanas.js';
import {FASES,NOMBRE_FASE,cargarObra,faseDe,conObra} from '../estaciones/obras.js';
import {planNode} from './paradas.js';
import {$,$$,icon,esc,ib,btn,row,tabs,sub,blurb,field,checked,selected,options,clock,readTime,date,money,signed,pct,num,short,setText,notice,progress,metric,ratio,pair,empty,color,disabled,labelMonth,distanceLabel,euro,initial,travelTime,signClass,toggle,saveFile} from './ui.js';

const label=job=>job.type==='public'?job.forecast?'Plan público · simulación':'Obra histórica':job.type==='track'?'Vía propia':job.type==='project'?'Proyecto cofinanciado':job.type==='upgrade'?'Mejora':'Proyecto disponible';
const edgeName=(g,e)=>g.cat.name(e.a,g.s)+' – '+g.cat.name(e.b,g.s);
const engineeringTypes={via:'Vía cartografiada',obra:'Obra cartografiada',propuesta:'Propuesta cartografiada',calculo:'Conexión simulada',base:'Eje de referencia'};
const engineeringName=(g,e)=>edgeName(g,e).replaceAll('Nudo de Bergara · ','Bergara ');
const projectsList=g=>publicJobs(g.s,g.cat).concat(g.s.jobs);
const findJob=(g,id)=>projectsList(g).find(j=>j.id===id)||proposed(g.s,g.sim.net).find(j=>j.id===id);
const opening=(g,j)=>date(jobDate(g.s,j));
const target=(g,j)=>j.type==='proposal'?j.paths:jobPaths(g.sim.net,j);
const workTile=(g,j)=>ficha({accion:'project',id:j.id,titulo:j.name,
  imagen:mapita(target(g,j),{hecho:j.done?1:j.progress,color:j.done?'#4fd6a4':'#ffb643'}),marca:distanceLabel(j.km,0),
  nota:j.done?'Abierta el '+opening(g,j):j.paused?'En pausa':'Abre el '+opening(g,j),
  pie:j.done?'':avance(j.progress,jobPhase(j),j.paused?'red':j.type==='public'?'gold':'')});
// Estaciones con obra real: foto de la fase en la que está hoy y su próximo hito.
let estaciones=null;
function stationWorks(g){
  if(!estaciones){
    estaciones=[];
    Promise.all(conObra.map(async id=>({id,o:await cargarObra(id)}))).then(l=>{estaciones=l;if(g.page?.kind==='projects')g.render()}).catch(()=>{});
  }
  const hoy=g.s.date,lista=estaciones.map(({id,o})=>{
    const n=planNode(g.cat,{id});if(!n)return null;
    const fase=faseDe(o,hoy),hito=o.hitos.find(h=>h[0]>hoy);
    if(fase==='despues')return null;
    return {orden:hito?.[0]||'9',html:ficha({accion:'visit',id:n.id,titulo:n.name,marca:NOMBRE_FASE[fase],
      imagen:`<img src="${new URL(`../estaciones/obras/${id}-${fase}.webp`,import.meta.url).href}" alt="" loading="lazy" onerror="this.src=this.src.replace(/-\\w+\\.webp/,'-despues.webp');this.onerror=null">`,
      nota:hito?hito[1]+', '+date(hito[0],'month'):o.titulo})};
  }).filter(Boolean).sort((a,b)=>a.orden.localeCompare(b.orden));
  return lista.length?`<div>${sub('Estaciones en obra')}${galeria(lista.map(x=>x.html),'chica')}</div>`:'';
}
function infraRows(g,query=''){
  const needle=fold(query),list=g.sim.net.edges.filter(e=>!needle?e.base:fold(edgeName(g,e)).includes(needle));
  const choices=list.filter(e=>upgradeOptions(g.s,g.sim.net,e.id).length>0);
  return choices.slice(0,55).map(e=>row('infra',e.id,edgeName(g,e),distanceLabel(e.km)+' · '+num(e.v)+' km/h · '+gaugeName(e.g),'train-track')).join('')||
    empty('Sin tramos para mejorar','Elige otra estación o espera a que terminen las obras.','train-track');
}
function projects(g,p){
  const list=projectsList(g),active=list.filter(j=>!j.done),done=list.filter(j=>j.done),tab=p.tab||'active';
  const lines=[tabs('project-filter',[['active','En obra'],['ideas','Proyectos'],['infra','Mejoras'],['done','Abiertas']],tab)];
  if(tab==='active'){
    lines.push(dossiers(g.s));
    if(active.length)lines.push(galeria(active.sort((a,b)=>a.remaining-b.remaining).map(j=>workTile(g,j))));
    else lines.push(empty('Sin obras pendientes','Elige un proyecto o crea una vía nueva.','hard-hat',btn('project-filter','Ver proyectos','map','ideas')));
    lines.push(stationWorks(g));
  }else if(tab==='ideas'){
    const opts=proposed(g.s,g.sim.net);
    lines.push(opts.length?galeria(opts.map(j=>ficha({accion:'project',id:j.id,titulo:j.name,imagen:mapita(target(g,j),{hecho:0}),marca:distanceLabel(j.km,0),
      pie:`<span class="linea-datos"><b>${money(j.cost,0)}</b><small>${labelMonth(j.plan.duration)} de obra</small></span>`}))):empty('Todos contratados','','circle-check'));
  }else if(tab==='infra'){
    lines.push(`<div class="stack tight">
      ${field('Buscar un extremo del tramo','<input type="search" data-infra id="infra-search" placeholder="Ej. Zaragoza">')}
      <div id="infra-choices">${infraRows(g)}</div></div>`);
  }else{
    lines.push(done.length?galeria(done.sort((a,b)=>String(jobDate(g.s,b)).localeCompare(jobDate(g.s,a))).map(j=>workTile(g,j)),'chica'):empty('Sin inauguraciones aún','','train-track'));
  }
  return {title:'Obras e infraestructura',cover:true,content:`<div class="stack">${lines.join('')}</div>`,footer:btn('build','Construir una vía','train-track','','primary wide tall')};
}
function project(g,p){
  const {s,sim}=g,j=findJob(g,p.id);if(!j)return;
  const paths=target(g,j),pub=j.type==='public',proposed=j.type==='proposal',r=j.route;
  const live=[],ends=(j.segments||[]).map(id=>sim.net.byId.get(id)).filter(Boolean);
  const routes=ends.map(e=>g.cat.proposals?.[e.id]).filter(Boolean);
  function surveyEntries(){
    if(!ends.length)return '';
    return `<div>${sub(routes.length?'Explorar el trazado':'Tramos')}
      ${ends.map(e=>{
        const route=g.cat.proposals?.[e.id];
        if(!route)return pair(edgeName(g,e),distanceLabel(e.km));
        return row('engineering',e.id,engineeringName(g,e),distanceLabel(route.km,2)+' · '+distanceLabel(route.tunnels)+' en túnel · '+distanceLabel(route.bridges)+' en viaducto','mountain');
      }).join('')}</div>`;
  }
  let footer='';
  if(proposed){
    live.push(`<p>${esc(j.description)}</p><div class="metrics three">${metric('Recorrido',distanceLabel(j.km,0))}
      ${metric('Túnel',distanceLabel(j.estimate.tunnels,0))}${metric('Viaducto',distanceLabel(j.estimate.bridges,0))}</div>`);
    live.push(surveyEntries(),budgetDetail(j.plan),riskDetail(j.plan));
    footer=btn('develop','Contratar proyecto','hard-hat',j.id,'primary wide tall');
  }else{
    live.push(`<div class="stack tight">
      <div class="flex split"><b>${jobPhase(j)}</b><b>${pct(j.progress,1)}</b></div>
      ${ratio(j.progress,pub?'gold':'')}
      ${pair('Comienzo',date(j.start))}${pair(j.done?'Inauguración':'Apertura estimada',j.paused?'En pausa':opening(g,j))}
      ${pair('Longitud',distanceLabel(j.km))}</div>`);
    if(pub){
      live.push(blurb(j.forecast?'Esta fecha de apertura es un supuesto de la simulación. La inversión conjunta puede adelantarla hasta 18 meses.':'La red reproduce su calendario histórico de apertura.','calendar'));
      if(j.forecast&&!j.done&&j.remaining>31&&j.advance<18){
        const months=Math.min(3,Math.max(1,Math.floor(j.remaining/31)-1),18-j.advance);
        live.push(`<div class="stack tight">${pair('Adelanto acumulado',labelMonth(j.advance))}${btn('advance-public','Adelantar '+labelMonth(months)+' · '+money(j.km*months*.32),'fast-forward',j.id,'soft wide')}</div>`);
      }
    }else{
      live.push(`<div class="stack tight">${sub('Financiación')}
        <div>${pair('Coste total',money(j.gross))}${pair('Aportación de la compañía',money(j.cost))}
        ${pair('Pagado',money(j.paid))}${pair('Pendiente',money(Math.max(0,j.cost-j.paid)))}
        ${pair('Sobrecoste acumulado',money(j.cost-j.originalCost))}${pair('Riesgo al contratar',pct(j.risk,1))}</div></div>`);
      for(const event of j.events.filter(e=>e.applied))live.push(blurb(event.title+' · '+date(event.date)+' · +'+money(event.amount)+' y '+num(event.days)+' días. '+event.text,'triangle-alert','warn'));
      if(r){
        live.push(`<div>${sub('Perfil · '+summaryName(r))}${profile(r)}
          ${pair('Velocidad de diseño',num(r.speed)+' km/h')}\n${pair('Ancho de vía',gaugeSize(r.gauge))}${pair('Electrificación',powerName(r.power))}
          ${pair('Vías',r.tracks)}\n${pair('Pendiente máxima',num(r.maxGrade,1)+' ‰')}</div>`);
      }
    }
    live.push(surveyEntries());
    if(j.stops?.length)live.push(`<div>${sub('Estaciones')}\n${j.stops.map(n=>j.done?row('place',n.id,n.name,Number.isFinite(n.km)?'PK '+num(n.km,1):'','map-pin'):pair(n.name,n.kind==='new'?'Nueva':'Existente')).join('')}</div>`);
    if(j.done){
      const services=projectServices(g.sim,j);
      if(services.length>1){
        live.push(`<div>${sub('Programar un tren')}${services.map((q,i)=>row('open-service',j.id+'|'+i,
          q.stations.map(id=>g.cat.name(id,s)).join(' – '),'Nueva línea por el trazado abierto','route')).join('')}</div>`);
      }
      footer=services.length===1?btn('open-service',services[0].freight?'Programar mercancías':'Programar un tren','train-front',j.id,'primary tall wide'):
        btn('new-line','Crear línea','plus','','primary tall wide');
    }else{
      if(!pub&&s.unlimited)live.push(btn('finish-work','Terminar ahora','circle-check',j.id,'wide'));
      footer=`<div class="actions even">${!pub?btn('pause-work',j.paused?'Reanudar':'Pausar',j.paused?'play':'pause',j.id):''}
        ${!j.paused?btn('skip','Ir a la apertura','calendar-clock',jobDate(s,j),'primary tall'):''}</div>`;
    }
  }
  const style={main:true,color:j.done?'#31b091':'#ffb643',dash:j.done?null:[7,4]};
  return {title:j.name,overline:label(j),head:ib('fit-job','Ver recorrido','scan',j.id,'small'),content:`<div class="stack">${live.join('')}</div>`,footer,
    focus:{id:j.id,paths:routes.length?ends.map(e=>({...style,paths:[getGeometry(e)],civil:g.cat.proposals[e.id]})):[{...style,paths,civil:r||null}]},
    fit:()=>g.atlas.fit(paths.flat(),{maxScale:48,pitch:.7}),after:()=>bindProfile(g,r)};
}
function engineering(g,p){
  const r=g.cat.proposals?.[p.id],edge=g.sim.net.byId.get(p.id);
  if(!r||!edge)return;
  const survey=r.survey,qualified=survey.level==='mdt05';
  const civil=r.structures.map((s,i)=>({...s,i})).sort((a,b)=>b.length-a.length);
  const coverage=Object.entries(engineeringTypes).filter(([id])=>r.types[id]>.0001);
  const profileTitle=qualified?'IGN · MDT05 cada 5 m':'Relieve del atlas';
  const content=`<div class="stack">
    <div class="metrics three">${metric('Longitud',distanceLabel(r.km,2))}${metric('Velocidad',num(edge.v)+' km/h')}${metric('Pendiente máx.',num(r.maxGrade,1)+' ‰')}</div>
    <div>${sub('Perfil longitudinal') }${profile(r)}
      ${pair('Terreno',profileTitle)}
      ${qualified?pair('Muestras de elevación',num(survey.count)):''}
      ${pair('Ancho de vía',gaugeSize(edge.g))}${pair('Electrificación',powerName(edge.e))}
    </div>
    <div>${sub('Procedencia del eje')}
      ${coverage.map(([id,text])=>pair(text,distanceLabel(r.types[id],2))).join('')}
      <p class="smallprint">${r.ways.length?'La planta sigue los ejes de OpenStreetMap. Se conservan las estructuras que tienen etiqueta. ':'El juego ha calculado el eje entre las cabeceras. '}La rasante, los tramos sin datos y las conexiones simuladas son estimaciones del juego.</p>
    </div>
    ${civil.length?`<div>${sub('Túneles y viaductos · '+num(civil.length))}
      ${civil.length>16?'<small>Se muestran los 16 más largos.</small>':''}
      ${civil.slice(0,16).map(s=>row('civil-section',s.i,(s.type===1?'Túnel':'Viaducto')+' · '+distanceLabel(s.length,2),
        'PK '+num(s.from,2)+' – '+num(s.to,2)+' · '+num(s.max)+' m de '+(s.type===1?'cobertura':'altura'),s.type===1?'tunnel':'milestone')).join('')}</div>`:''}
  </div>`;
  return {title:engineeringName(g,edge),overline:'Cuaderno de obra',content,
    head:ib('fit-civil','Ver todo el tramo','scan',p.id,'small'),
    focus:{paths:[{main:true,paths:[r.pts],color:'#14977d',civil:r}]},
    fit:()=>g.atlas.fit(r.pts,{maxScale:76,pitch:.7}),after:()=>bindProfile(g,r)};
}
export function leavePanel(g,kind){
  if(g.atlas&&(kind==='engineering'||kind==='project'))g.atlas.crosshair=null;
}
function infra(g,p){
  const e=g.sim.net.byId.get(p.id);if(!e)return;
  const choices=upgradeOptions(g.s,g.sim.net,e.id),pts=getGeometry(e);
  return {title:edgeName(g,e),overline:'Renovación de vía',
    content:`<div class="stack">
      <div>${pair('Longitud',distanceLabel(e.km))}\n${pair('Velocidad actual',num(e.v)+' km/h')}\n${pair('Electrificación',powerName(e.e))}\n${pair('Ancho',gaugeSize(e.g))}</div>
      <div>${sub('Actuaciones disponibles')}\n${choices.map(o=>row('improve',o.id,o.name+(o.apply.v?' · '+num(o.apply.v)+' km/h':''),money(o.total.total)+' · '+labelMonth(o.total.duration),'wrench')).join('')||empty('Sin mejoras disponibles','','circle-check')}</div>
    </div>`,fit:()=>g.atlas.fit(pts,{maxScale:54}),focus:{ids:[e.a,e.b],paths:[{main:true,paths:[pts],color:'#eb972b'}]}};
}
export function input(g,el,value,finished){
  if(el.dataset.infra!==undefined&&!finished){$('#infra-choices').innerHTML=infraRows(g,value);return true}
}
export function tick(g,newDay,plans){
  if(newDay&&['projects','project','infra'].includes(g.page.kind)&&!document.activeElement?.matches('input,select'))g.render();
}
export const panels={projects,project,infra,engineering};
export const actions={
  'project-filter':(g,id)=>{g.page.tab=id;g.render(false)},
  'fit-civil':(g,id)=>{g.atlas.marker=null;g.atlas.fit(g.cat.proposals[id].pts,{maxScale:76,pitch:.7})},
  'civil-section':(g,id)=>{
    const r=g.cat.proposals[g.page.id],s=r?.structures[Number(id)];
    if(s)g.showWork(lineSlice(r,s.from,s.to),s);
  },
  'fit-job':(g,id)=>g.atlas.fit(target(g,findJob(g,id)).flat(),{maxScale:68}),
  'pause-work':(g,id)=>{g.sim.pauseWork(id);g.changed()},
  'finish-work':(g,id)=>{g.sim.finishWork(id);g.changed()},
  'advance-public':(g,id)=>{g.sim.advancePublic(id);g.changed();notice('Apertura adelantada en el calendario.','work')},
  'develop':(g,id)=>{
    const j=findJob(g,id);
    g.ask(j.name,'Se descontarán '+money(j.plan.deposit)+' ahora. Coste previsto de tu parte de la obra, '+money(j.plan.total)+'.','Contratar',()=>{
      const work=g.sim.develop(id);g.changed(false);g.open('project',work.id,{replace:true});
    });
  },
  'improve':(g,id)=>{
    const edge=g.page.id,o=upgradeOptions(g.s,g.sim.net,edge).find(o=>o.id===id);
    if(!o)return;
    const a=o.total;g.ask(o.name,'Anticipo de '+money(a.deposit)+' y coste previsto de '+money(a.total)+'. Riesgo de desviación del '+pct(a.probability)+'.','Iniciar',()=>{
      const j=g.sim.improve(edge,id);g.changed(false);g.open('project',j.id,{replace:true});
    });
  }
};
