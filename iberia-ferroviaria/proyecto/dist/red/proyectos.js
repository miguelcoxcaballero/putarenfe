import {clamp,coordinates,distance,lengths} from './geo.js';
import {lineSlice} from './red.js';
import {fold} from './poblacion.js';
import {getGeometry,addDays} from './catalogo.js';
import {jobPhase,jobDate,jobPaths,projectServices,proposed,upgradeOptions,publicJobs,PHASES} from './obras.js';
import {dossiers,summaryName,profile,piezas,mayores,nombra,budgetDetail,riskDetail,bindProfile} from './trazado.js';
import {gaugeName,gaugeSize,powerName} from './material.js';
import {mapita,fotoEstacion} from './ventanas.js';
import {obj,fichero,vacio} from './piezas.js';
import {faseNum,fotoFase,diagrama,seccion,fotoVia,reparto,boton,hojas,contrato,mes,dura,corto,TINTA_VIA} from './dibujos-obra.js';
import {FASES,NOMBRE_FASE,cargarObra,faseDe,conObra} from '../estaciones/obras.js';
import {planNode} from './paradas.js';
import {$,$$,icon,esc,ib,btn,row,tabs,sub,blurb,field,checked,selected,options,clock,readTime,date,money,signed,pct,num,short,setText,notice,progress,metric,ratio,pair,empty,color,disabled,labelMonth,distanceLabel,euro,initial,travelTime,signClass,toggle,saveFile} from './ui.js';

const label=job=>job.type==='public'?job.forecast?'Plan público, simulación':'Obra histórica':job.type==='track'?'Vía propia':job.type==='project'?'Proyecto cofinanciado':job.type==='upgrade'?'Mejora':'Proyecto disponible';
const edgeName=(g,e)=>g.cat.name(e.a,g.s)+' - '+g.cat.name(e.b,g.s);
const engineeringTypes={via:'Vía cartografiada',obra:'Obra cartografiada',propuesta:'Propuesta cartografiada',calculo:'Conexión simulada',base:'Eje de referencia'};
const engineeringName=(g,e)=>edgeName(g,e).replaceAll('Nudo de Bergara · ','Bergara ');
const projectsList=g=>publicJobs(g.s,g.cat).concat(g.s.jobs);
const findJob=(g,id)=>projectsList(g).find(j=>j.id===id)||proposed(g.s,g.sim.net).find(j=>j.id===id);
const opening=(g,j)=>date(jobDate(g.s,j));
const target=(g,j)=>j.type==='proposal'?j.paths:jobPaths(g.sim.net,j);
// Páginas: cada vista enseña lo que cabe y el resto espera en la siguiente.
function pagina(g,lista,n){
  const total=Math.max(1,Math.ceil(lista.length/n)),h=clamp(g.page.hoja||0,0,total-1);
  return {lista:lista.slice(h*n,h*n+n),mandos:hojas('obra-hoja',h,total)};
}
// Recorrido partido en lo construido y lo que falta, a lo largo de sus tramos.
function parte(paths,n){
  const L=paths.map(p=>lengths(p).at(-1)),meta=L.reduce((a,v)=>a+v,0)*n,si=[],no=[];let v=0;
  paths.forEach((pts,i)=>{
    const x=meta-v;v+=L[i];
    if(x>=L[i]-1e-6)si.push(pts);else if(x<=1e-6)no.push(pts);else{const q={pts,km:L[i]};si.push(lineSlice(q,0,x));no.push(lineSlice(q,x,L[i]))}
  });
  return [si,no];
}
// Las cabeceras de una obra son los nudos que solo toca un tramo.
function cabeceras(g,j){
  const n={};for(const id of j.segments||[]){const e=g.sim.net.byId.get(id);if(e)for(const k of [e.a,e.b])n[k]=(n[k]||0)+1}
  const l=Object.keys(n).filter(k=>n[k]===1);return l.length?l:(j.stops||[]).map(q=>q.id).filter(Boolean);
}
const fotoNodo=(g,id)=>{const n=g.cat.terminal(g.cat.node(id,g.s),g.s)||g.cat.node(id,g.s),k=[n?.plan?.id,n?.code,String(n?.id||'').replace(/^st/,''),...g.cat.stations.filter(q=>q.city===id).map(q=>q.code)].find(k=>k&&fotoEstacion(k));return k?[k,fotoEstacion(k)]:null};
// Trenes tuyos que usan hoy lo que se construyó.
const usan=(g,j)=>{const t=new Set(j.segments||[]);return g.sim.ops.list.reduce((n,l)=>n+(!l.paused&&!l.blocked&&l.plan?.ok&&l.plan.segments.some(z=>t.has(z.edge.id))?l.stats?.trips||0:0),0)};
const movil=()=>innerWidth<700;
const linea=n=>`<i class="ob-linea" style="--n:${(n*100).toFixed(1)}%"></i>`;
// Cada obra es una imagen a sangre con su nombre, el avance y la fecha de apertura.
const losa=(g,j,prop=2.3)=>`<button type="button" class="ob-losa" data-do="project" data-id="${esc(j.id)}" aria-label="${esc(j.name+', '+jobPhase(j)+', '+pct(j.progress))}">
  ${mapita(target(g,j),{hecho:j.done?1:j.progress,color:j.done?'#5fe0af':'#ff8a5c',prop})}<span><b>${esc(j.name)}</b><small>${j.done?'':`<em>${pct(j.progress)}</em>`}${j.paused?'En pausa':mes(jobDate(g.s,j))}</small>${j.done?'':linea(j.progress)}</span></button>`;
// Obra abierta: la estación a la que llegó, el recorrido en pequeño y lo que aporta hoy.
function abierta(g,j,fotos){
  const f=cabeceras(g,j).reverse().map(id=>fotoNodo(g,id)).find(x=>x&&!fotos.has(x[0])),n=usan(g,j);if(f)fotos.add(f[0]);
  const v=Math.max(0,...(j.segments||[]).map(id=>g.sim.net.byId.get(id)?.v||0));
  return `<button type="button" class="ob-losa con-foto" data-do="project" data-id="${esc(j.id)}" aria-label="${esc(j.name+', abierta en '+mes(jobDate(g.s,j))+', '+distanceLabel(j.km,0)+', '+num(n)+' trenes tuyos al día')}">${f?f[1]:g.photos.image(fotoFase(6),g.s.date,'')}<span class="ob-plano-obra">${mapita(target(g,j),{color:'#5fe0af',prop:1.4})}</span>
    <span><b>${esc(j.name)}</b><small><span title="Abierta">${mes(jobDate(g.s,j))}</span><em title="Longitud">${distanceLabel(j.km,0)}</em>${v?`<em title="Velocidad máxima">${num(v)} km/h</em>`:''}<em class="${n?'usa':'vacia'}" title="Trenes tuyos al día">${obj('tren-av',18)}${n?num(n)+' al día':'Sin trenes'}</em></small></span></button>`;
}
// Avance de la obra de una estación: del último dato publicado a su hito final.
function avanceEstacion(o,hoy){
  const t=x=>Date.parse(x),a=t(o.fases.durante?.desde||o.hitos[0][0]),z=t(o.hitos.at(-1)[0]),d=o.hitos.filter(h=>!h[2]).at(-1)?.[0],x=t(hoy);
  if(o.avance==null||!d)return clamp((x-a)/(z-a),0,.99);
  return x<t(d)?clamp((x-a)/(t(d)-a),0,1)*o.avance:clamp(o.avance+(1-o.avance)*(x-t(d))/(z-t(d)),0,.99);
}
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
    const inicio=o.fases.durante?.desde,futura=inicio>hoy,av=futura?0:avanceEstacion(o,hoy);
    return {orden:(futura?'8'+inicio:hito?.[0]||'9'),html:`<button type="button" class="ob-losa estacion" data-do="visit" data-id="${esc(n.id)}" aria-label="${esc(n.name+', estación en obra, '+pct(av)+(hito?', '+hito[1]:''))}">
      ${fotoEstacion(id)||mapita([[coordinates(n),coordinates(n).map(v=>v+.002)]],{color:'#ff8a5c',prop:2.3,min:60})}<span><b>${esc(corto(n.name))}</b><small>${futura?'Empieza en '+mes(inicio):`<em>${pct(av)}</em>${hito?mes(hito[0]):NOMBRE_FASE[fase]}`}</small>${futura?'':linea(av)}</span></button>`};
  }).filter(Boolean).sort((a,b)=>a.orden.localeCompare(b.orden));
  return lista.map(x=>x.html);
}
function infraRows(g,query=''){
  const needle=fold(query),list=g.sim.net.edges.filter(e=>!needle?e.base:fold(edgeName(g,e)).includes(needle));
  const choices=list.filter(e=>upgradeOptions(g.s,g.sim.net,e.id).length>0);
  if(!choices.length)return vacio('lupa','Ningún tramo con ese nombre');
  const q=pagina(g,choices,movil()?7:innerHeight>900?24:innerHeight>800?16:14);
  return `<div class="ob-tramos">${q.lista.map(e=>`<button type="button" data-do="infra" data-id="${esc(e.id)}" style="--c:${TINTA_VIA[e.g]||'#75596b'}" aria-label="${esc(edgeName(g,e)+', '+distanceLabel(e.km)+', '+num(e.v)+' km/h, '+gaugeName(e.g))}"><i></i><b>${esc(corto(edgeName(g,e)))}</b><span>${distanceLabel(e.km,0)}</span><span>${num(e.v)} km/h</span></button>`).join('')}</div>${q.mandos}`;
}
const SALAS=[['active','En obra','grua'],['ideas','Proyectos','plano'],['infra','Mejoras','llave'],['done','Abiertas','bandera']];
// La próxima apertura ocupa media ventana. El resto de obras, en losas del mismo tamaño.
function projects(g,p){
  const list=projectsList(g),active=list.filter(j=>!j.done).sort((a,b)=>(!!a.paused-!!b.paused)||a.remaining-b.remaining),done=list.filter(j=>j.done),tab=p.tab||'active',alta=innerHeight>900;
  let dentro='',mandos='';
  if(tab==='active'){
    const j=active[0],q=pagina(g,[...active.slice(1).map(x=>losa(g,x)),...stationWorks(g)],movil()?4:alta?6:4);mandos=q.mandos;
    dentro=`${j?`<button type="button" class="ob-portada" data-do="project" data-id="${esc(j.id)}" aria-label="${esc(j.name+', '+jobPhase(j)+', '+pct(j.progress))}">${g.photos.image(fotoFase(faseNum(j.progress)),g.s.date,'')}
      <span class="ob-plano-obra">${mapita(target(g,j),{hecho:j.progress,color:'#ff8a5c',prop:1.5})}</span><span class="ob-pie-foto"><b>${esc(j.name)}</b><small>${j.paused?'En pausa':jobPhase(j)}</small><strong>${pct(j.progress)}</strong><strong>${mes(jobDate(g.s,j))}</strong>${linea(j.progress)}</span></button>`:vacio('grua','Ninguna obra en marcha')}<div class="ob-losas">${dossiers(g.s,1)}${q.lista.join('')}</div>`;
  }else if(tab==='ideas'){
    const opts=proposed(g.s,g.sim.net),q=pagina(g,opts,movil()?4:6);mandos=q.mandos;
    dentro=opts.length?`<div class="ob-losas ideas">${q.lista.map(j=>`<button type="button" class="ob-losa" data-do="project" data-id="${esc(j.id)}">${mapita(target(g,j),{hecho:1,color:'#ff8a5c',prop:2.3})}<span><b>${esc(j.name)}</b><small><em>${money(j.cost,0)}</em><span class="ob-km">${distanceLabel(j.km,0)}</span><span>${dura(j.plan.duration)}</span></small></span></button>`).join('')}</div>`:vacio('check','Todo contratado');
  }else if(tab==='infra'){
    dentro=`<div class="ob-mejoras"><input type="search" data-infra id="infra-search" aria-label="Buscar un extremo del tramo" placeholder="Buscar estación" value="${esc(p.busca||'')}"><div id="infra-choices">${infraRows(g,p.busca||'')}</div></div>`;
  }else{
    const q=pagina(g,done.sort((a,b)=>String(jobDate(g.s,b)).localeCompare(jobDate(g.s,a))),movil()?4:alta?8:6),fotos=new Set();mandos=q.mandos;
    dentro=done.length?`<div class="ob-losas ideas" style="--falta:${q.lista.length<6?4-(q.lista.length%3||3):1}">${q.lista.map(j=>abierta(g,j,fotos)).join('')}</div>`:vacio('bandera','Ninguna inauguración todavía');
  }
  return {title:'Obras',cover:true,content:`<div class="ob-obras"><div class="ob-barra">${fichero('project-filter',SALAS,tab)}${mandos}${boton({accion:'build',texto:'Nueva vía'})}</div><div class="ob-lienzo de-${tab}">${dentro}</div></div>`};
}
// Expediente de una obra: foto, calendario de fases, presupuesto, riesgo y perfil.
function project(g,p){
  const {s,sim}=g,j=findJob(g,p.id);if(!j)return;
  const paths=target(g,j),pub=j.type==='public',idea=j.type==='proposal',r=j.route;
  const ends=(j.segments||[]).map(id=>sim.net.byId.get(id)).filter(Boolean),routes=ends.map(e=>g.cat.proposals?.[e.id]).filter(Boolean);
  const servicios=j.done?projectServices(sim,j):[],paradas=j.stops||[],hitos=(j.events||[]).filter(e=>e.applied);
  const fichas=[['obra',idea?'Proyecto':'Obra','grua'],!pub&&['dinero','Precio','moneda'],idea&&['riesgo','Riesgo','aviso'],(r||routes.length)&&['terreno','Perfil','montana'],(paradas.length||servicios.length>1)&&['paradas','Paradas','anden'],hitos.length&&['avisos','Avisos','aviso']].filter(Boolean);
  const tab=fichas.some(f=>f[0]===p.ficha)?p.ficha:'obra',h=[],hecho=(v,n,t='')=>`<span class="${t}"><b>${esc(v)}</b><small>${esc(n)}</small></span>`;
  if(tab==='obra'){
    if(!idea&&!j.done)h.push(diagrama(j.start,jobDate(s,j)||j.due,s.date,j.progress,PHASES));
    h.push(`<div class="ob-hechos">${hecho(distanceLabel(j.km,0),'longitud')}${idea?hecho(distanceLabel(j.estimate.tunnels,0),'túnel')+hecho(distanceLabel(j.estimate.bridges,0),'viaducto'):hecho(mes(j.start),'comienzo')+hecho(j.paused?'En pausa':mes(jobDate(s,j)),j.done?'inauguración':'apertura')}</div>`);
    if(idea)h.push(`<div class="ob-hechos">${hecho(money(j.plan.total,0),'tu parte')}${hecho(dura(j.plan.duration),'de obra')}${hecho(pct(j.plan.probability),'riesgo')}</div>`);
    if(!pub&&s.unlimited&&!j.done&&!idea)h.push(`<button type="button" class="btn" data-do="finish-work" data-id="${esc(j.id)}">Terminar ahora</button>`);
  }else if(tab==='dinero'&&idea)h.push(budgetDetail(j.plan));
  else if(tab==='dinero'){
    const falta=Math.max(0,j.cost-j.paid),extra=j.cost-j.originalCost;
    h.push(`<div class="ob-total"><b>${money(j.cost,0)}</b><small>de ${money(j.gross,0)} en total</small></div>${reparto([['#5b064b',j.paid/Math.max(j.cost,.01),'pagado',money(j.paid,0)],['#d9c7bd',falta/Math.max(j.cost,.01),'pendiente',money(falta,0)]])}
      <div class="ob-hechos">${hecho(money(j.originalCost,0),'al contratar')}${hecho((extra>=0?'+':'')+money(extra,1),'desvío',extra>.05?'mal':'')}${hecho(pct(j.risk),'riesgo previsto')}</div>`);
  }else if(tab==='riesgo')h.push(riskDetail(j.plan));
  else if(tab==='terreno'){
    if(r)h.push(profile(r,true,420,mayores(r)),seccion(r),`<div class="ob-hechos">${hecho(num(r.speed)+' km/h','velocidad')}${hecho(gaugeName(r.gauge),'ancho')}${hecho(powerName(r.power),'energía')}</div>`);
    else{const q=pagina(g,ends.filter(e=>g.cat.proposals?.[e.id]),6);h.push(`<div class="ob-tabla tramos"><div class="cab" aria-hidden="true"><span></span><span>km</span><span>túnel</span><span>viaducto</span></div>${q.lista.map(e=>{const t=g.cat.proposals[e.id];return `<button type="button" data-do="engineering" data-id="${esc(e.id)}"><b>${esc(engineeringName(g,e))}</b><span>${num(t.km,0)}</span><span>${num(t.tunnels,1)}</span><span>${num(t.bridges,1)}</span></button>`}).join('')}</div>${q.mandos}`)}
  }else if(tab==='paradas'){
    const filas=servicios.length>1?servicios.map((q,i)=>`<button type="button" data-do="open-service" data-id="${esc(j.id+'|'+i)}" title="Nueva línea por el trazado abierto">${obj(q.freight?'tren-carga':'tren-av',22)}<b>${esc([q.stations[0],q.stations.at(-1)].map(id=>g.cat.name(id,s)).join(' - '))}</b></button>`):
      paradas.map(n=>j.done?`<button type="button" data-do="place" data-id="${esc(n.id)}"><b>${esc(n.name)}</b></button>`:`<div><b>${esc(n.name)}</b><span>${n.kind==='new'?'Nueva':''}</span></div>`);
    const q=pagina(g,filas,7);h.push(`<div class="ob-tabla paradas">${q.lista.join('')}</div>${q.mandos}`);
  }else{const q=pagina(g,hitos,5);h.push(`<div class="ob-tabla avisos">${q.lista.map(e=>`<div title="${esc(e.text)}"><b>${esc(e.title)}</b><span>+${money(e.amount)}</span><span>+${num(e.days)} días</span></div>`).join('')}</div>${q.mandos}`)}
  let footer='',adelanto='';
  if(pub&&j.forecast&&!j.done&&j.remaining>31&&j.advance<18){
    const months=Math.min(3,Math.max(1,Math.floor(j.remaining/31)-1),18-j.advance),n=dura(months);
    adelanto=`<button type="button" class="btn ob-acelera" data-do="advance-public" data-id="${esc(j.id)}" title="Abrir ${n} antes" aria-label="Acelerar la obra ${n} por ${money(j.km*months*.32,0)}">${obj('velocidad',22)}<span>Acelerar<small>${n} antes, ${money(j.km*months*.32,0)}</small></span></button>`;
  }
  if(idea)footer=boton({accion:'develop',id:j.id,texto:'Contratar',dato:money(j.plan.deposit)});
  else if(j.done)footer=servicios.length===1?boton({accion:'open-service',id:j.id,texto:servicios[0].freight?'Programar mercancías':'Programar un tren'}):boton({accion:'new-line',texto:'Crear línea'});
  else footer=`<div class="ob-pie">${adelanto}${!pub&&!j.paused?`<button type="button" class="btn" data-do="pause-work" data-id="${esc(j.id)}">Pausar</button>`:''}${j.paused?boton({accion:'pause-work',id:j.id,texto:'Reanudar'}):boton({accion:'skip',id:jobDate(s,j),texto:'Ir a la apertura'})}</div>`;
  const [hechos,faltan]=parte(paths.filter(q=>q.length>1),idea?0:j.done?1:j.progress),
    estado=idea?'Proyecto':j.paused?'En pausa':jobPhase(j);
  return {title:j.name,head:ib('fit-job','Ver recorrido','scan',j.id,'small'),
    content:`<div class="ob-ficha expediente">${fichas.length>1?fichero('obra-ficha',fichas,tab):''}<div class="ob-foto-obra">${g.photos.image(fotoFase(faseNum(idea?0:j.progress,j.done)),s.date,'')}<span><b>${esc(estado)}</b>${idea||j.done?'':`<strong>${pct(j.progress)}</strong>`}</span></div><div class="ob-pagina de-${tab}">${h.join('')}</div></div>`,footer,
    focus:{id:j.id,ids:cabeceras(g,j),paths:[faltan.length&&{main:true,color:'#ffb643',dash:[7,5],paths:faltan},hechos.length&&{main:true,color:'#31d09a',paths:hechos}].filter(Boolean)},
    fit:()=>g.atlas.fit(paths.flat(),{maxScale:48,pitch:.7}),after:()=>bindProfile(g,r)};
}
function engineering(g,p){
  const r=g.cat.proposals?.[p.id],edge=g.sim.net.byId.get(p.id);
  if(!r||!edge)return;
  const civil=r.structures.map((s,i)=>({...s,i})).sort((a,b)=>b.length-a.length),q=pagina(g,civil.map((c,k)=>({...c,num:k+1})),innerHeight>900?6:3);
  q.lista=nombra(g,r,q.lista);
  return {title:engineeringName(g,edge),
    content:`<div class="ob-ficha"><div class="ob-pagina">${profile(r,true,420,q.lista)}<div class="ob-hechos"><span><b>${num(edge.v)}</b><small>km/h</small></span><span><b>${num(r.maxGrade,1)} ‰</b><small>pendiente</small></span><span><b>${gaugeName(edge.g)}</b><small>ancho</small></span></div>
      ${civil.length?`${piezas(q.lista,'civil-section')}${q.mandos}`:''}</div></div>`,
    head:ib('fit-civil','Ver todo el tramo','scan',p.id,'small'),
    focus:{paths:[{main:true,paths:[r.pts],color:'#14977d',civil:r}]},
    fit:()=>g.atlas.fit(r.pts,{maxScale:76,pitch:.7}),after:()=>bindProfile(g,r)};
}
export function leavePanel(g,kind){
  if(g.atlas&&(kind==='engineering'||kind==='project'))g.atlas.crosshair=null;
}
// Mejora de un tramo: cómo es hoy y qué cambia con cada actuación.
function infra(g,p){
  const e=g.sim.net.byId.get(p.id);if(!e)return;
  const choices=upgradeOptions(g.s,g.sim.net,e.id),pts=getGeometry(e),vias=e.tracks===1?1:2;
  const cambio=o=>({electric:['Catenaria','Diésel','25 kV','electrificacion'],dc:['Catenaria','Diésel','3 kV','catenaria'],mixed:['Tercer carril',gaugeName(e.g),'Mixto','ancho-via'],double:['Segunda vía','1 vía','2 vías','doble-via'],speed:['Más velocidad',num(e.v),num(o.apply.v)+' km/h','velocidad']})[o.id]||[o.name,'','','llave'];
  return {title:edgeName(g,e),
    content:`<div class="ob-ficha expediente"><div class="ob-foto-obra">${fotoVia({gauge:e.g,power:e.e,tracks:vias},gaugeName(e.g)+', '+powerName(e.e))}</div><div class="ob-pagina">${seccion({gauge:e.g,power:e.e,tracks:vias,speed:e.v})}
      <div class="ob-hechos"><span><b>${num(e.v)}</b><small>km/h</small></span><span><b>${distanceLabel(e.km,0)}</b><small>longitud</small></span><span><b>${gaugeName(e.g)}</b><small>ancho</small></span></div>
      ${choices.length?`<div class="ob-tabla mejoras">${choices.map(o=>{const [n,a,b,ic]=cambio(o);return `<div>${obj(ic,30)}<span class="que"><b>${esc(n)}</b><small><s>${esc(a)}</s> <em>${esc(b)}</em>, ${dura(o.total.duration)}</small></span><button type="button" class="btn" data-do="improve" data-id="${o.id}" aria-label="${esc(o.name+', '+money(o.total.total)+', '+labelMonth(o.total.duration))}">${money(o.total.total,0)}</button></div>`}).join('')}</div>`:vacio('check','Sin mejoras pendientes')}</div></div>`,
    fit:()=>g.atlas.fit(pts,{maxScale:54}),focus:{ids:[e.a,e.b],paths:[{main:true,paths:[pts],color:'#eb972b'}]}};
}
export function input(g,el,value,finished){
  if(el.dataset.infra!==undefined&&!finished){g.page.busca=value;g.page.hoja=0;$('#infra-choices').innerHTML=infraRows(g,value);return true}
}
export function tick(g,newDay,plans){
  if(newDay&&['projects','project','infra'].includes(g.page.kind)&&!document.activeElement?.matches('input,select'))g.render();
}
export const panels={projects,project,infra,engineering};
export const actions={
  'project-filter':(g,id)=>{g.page.tab=id;g.page.hoja=0;g.render(false)},
  'obra-hoja':(g,id)=>{g.page.hoja=Math.max(0,+id);g.render(false)},
  'obra-ficha':(g,id)=>{g.page.ficha=id;g.page.hoja=0;g.render(false)},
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
    const c=j.plan;
    contrato(g,{titulo:j.name,imagen:g.photos.image(fotoFase(1),g.s.date,''),datos:[['moneda',money(c.deposit),'al firmar'],['banco',money(c.total,0),'tu parte'],['aviso',pct(c.probability),'riesgo',c.probability>.5?'mal':''],['calendario',mes(c.due),'apertura']],accion:()=>{
      const work=g.sim.develop(id);g.changed(false);g.open('project',work.id,{replace:true});
    }});
  },
  'improve':(g,id)=>{
    const edge=g.page.id,o=upgradeOptions(g.s,g.sim.net,edge).find(o=>o.id===id);
    if(!o)return;
    const a=o.total;contrato(g,{titulo:o.name,imagen:g.photos.image('rescate/tech-bateadora',g.s.date,''),datos:[['moneda',money(a.deposit),'al firmar'],['banco',money(a.total,0),'coste'],['aviso',pct(a.probability),'riesgo',a.probability>.5?'mal':''],['calendario',mes(a.due),'final']],accion:()=>{
      const j=g.sim.improve(edge,id);g.changed(false);g.open('project',j.id,{replace:true});
    }});
  }
};
