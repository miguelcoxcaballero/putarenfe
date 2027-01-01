import {PROJECTS} from '../data.js';
import * as I from '../infra.js';
import {project,coordinates,clamp,distance,lengths,pointAt} from './geo.js';
import {getGeometry,plainNode,addDays,daysBetween} from './catalogo.js';
import {consultationEnd} from './estudios.js';
import {exposure,riskEvents} from './riesgos.js';
import {sorteo} from '../complementos/estacion-viva/modelo.js';
import {publish,historicEdition} from './diario.js';
import {money,initial,date,num,distanceLabel} from './ui.js';

export const publicJobs=(s,cat=null)=>I.publicWorks(s).map(job=>{
  const segments=job.segments.concat((cat?.junctions||[]).filter(e=>e.plan===job.id).map(e=>e.id));
  const km=segments.reduce((z,id)=>z+(cat?.proposals?.[id]?.km||I.TRAMO[id]?.km||0),0);
  const total=daysBetween(job.start,job.date),remaining=Math.max(0,daysBetween(s.date,job.date));
  return {...job,segments,km:job.newKm||km||job.km,start:job.start,due:job.date,remaining,progress:job.done?1:clamp(1-remaining/Math.max(1,total),0,.9999),totalDays:total};
});
const specials=['basque','almeria'];
export const PROJECT_LIST=PROJECTS.filter(j=>!specials.includes(j.id));
export const PHASES=['Estudio informativo','Expropiaciones','Plataforma y estructuras','Montaje de vía','Energía y señalización','Pruebas de circulación','En servicio'];
export const jobPhase=job=>job.done?PHASES[6]:job.paused?'Obra pausada':
  job.noticeRemaining>0?'Información pública':job.studyId&&job.progress<.07?'Proyecto constructivo':PHASES[[.07,.15,.65,.82,.93,1.01].findIndex(x=>job.progress<x)];
export const jobDate=(s,job)=>job.done?job.completed||job.due:job.paused?'':job.type==='public'?job.date:addDays(s.date,job.remaining);
export const jobPaths=(net,job)=>job.route?.pts?[job.route.pts]:job.segments?.map(id=>net.byId.get(id)).filter(Boolean).map(getGeometry)||[];
export function stateShare(s){
  return s.difficulty==='hard'?.41:s.difficulty==='easy'?.77:.62;
}
export function budget(s,route,options={},stopCount=0){
  const exp=exposure(route,options);
  const adaptations=route.markers?.filter(t=>t.adapt).length||0;
  const connections=adaptations*(route.tracks===1?3.2:5.4);
  const stations=stopCount*(route.speed>=220?21:8.5)+connections;
  const gross=exp.base+stations,subsidy=stateShare(s),total=gross*(1-subsidy);
  const deposit=total*.12,remaining=total-deposit;
  const consultation=route.markers?consultationEnd(s.date):null;
  const noticeDays=consultation?daysBetween(s.date,consultation):0;
  const days=noticeDays+Math.round(exp.duration*30.4375);
  return {...exp,gross,subsidy,stations,connections,adaptations,total,deposit,monthly:remaining/exp.duration,
    riskReserve:exp.reserve*(1-subsidy),duration:exp.duration+Math.ceil(noticeDays/30.4375),
    consultation,noticeDays,days,due:addDays(s.date,days)};
}
function seeded(s,label){
  let i=0;
  return ()=>sorteo(s.seed,label,s.next,s.date,++i);
}
function jobRecord(s,opts,plan,events,fields){
  const days=plan.days??Math.max(1,Math.round(plan.duration*30.4375));
  return {id:'W'+s.next++,start:s.date,progress:0,totalDays:days,remaining:days,paused:false,done:false,
    cost:plan.total,gross:plan.gross,subsidy:plan.subsidy,paid:plan.deposit,
    originalCost:plan.total,originalDays:days,initialDate:addDays(s.date,days),events,options:{...opts},...fields};
}
export function authorizeTrack(s,cat,draft,route){
  if(!route?.valid)throw Error(route?.errors?.[0]||'Termina de calcular la vía antes de contratarla.');
  const requested=draft.nodes;
  const a=requested[0],b=requested.at(-1),marks=route.markers;
  if(!a||!b||a.id===b.id)throw Error('Faltan las dos cabeceras.');
  if(marks){
    if(marks.length!==requested.length||marks.some((m,i)=>m.id!==requested[i].id))throw Error('El informe corresponde a otras estaciones.');
    if(draft.stops?.length)throw Error('Para incluir nuevas estaciones hay que revisar primero sus emplazamientos.');
  }else if(distance(coordinates(a),route.pts[0])>.18||distance(coordinates(b),route.pts.at(-1))>.18){
    throw Error('El estudio corresponde a otros puntos. Vuelve a calcularlo.');
  }
  const station=(value,km,index,point,m={})=>{
    const existing=cat.node(value.id,s);
    const [lon,lat]=point;
    const axis={lon,lat,km,bearing:m.bearing,half:m.half,altitude:m.altitude,terminal:m.terminal};
    if(existing&&['city','station','junction','new','terminal'].includes(existing.kind)){
      const node=cat.terminal(value.id,s);
      if(!node)throw Error('Selecciona una estación concreta.');
      return {...plainNode(node),...axis};
    }
    return {id:'nx'+s.next+'-'+index,name:value.name||'Nueva estación',...axis,
      population:Math.max(500,value.population||1000),town:value.town,kind:'new'};
  };
  const stops=marks?marks.map((m,i)=>station(requested[i],m.km,i,route.pts[m.index],m)):[station(a,0,'a',route.pts[0])];
  if(!marks){
    const extra=(route.catchment?.stops||[]).filter(n=>draft.stops?.includes(n.id)).sort((u,v)=>u.km-v.km);
    const cum=lengths(route.pts);
    for(const n of extra){
      const [lon,lat]=pointAt(route.pts,cum,n.km/route.km*cum.at(-1));
      stops.push({id:'nx'+s.next+'-'+stops.length,km:n.km,name:n.name,population:n.population,lon,lat,town:n.id,kind:'new'});
    }
    stops.push(station(b,route.km,'b',route.pts.at(-1)));
  }
  for(let i=1;i<stops.length;i++)if(stops[i].km-stops[i-1].km<.7)throw Error('Separa las nuevas estaciones al menos 700 metros.');
  const options={study:!!draft.study,accelerate:!!draft.accelerate};
  const calc=budget(s,route,options,stops.filter(n=>n.kind==='new').length);
  if(!s.unlimited&&s.cash<calc.deposit)throw Error('No hay saldo para el anticipo de '+money(calc.deposit)+'. Puedes solicitar crédito en Finanzas.');
  const events=riskEvents(route,options,seeded(s,'obra')).map(e=>({...e,gross:e.amount,amount:e.amount*(1-calc.subsidy)}));
  const name=String(draft.name||a.name+' – '+b.name).trim().slice(0,72);
  return jobRecord(s,options,calc,events,{type:'track',name,stops,route,km:route.km,
    studyId:draft.studyId,consultation:calc.consultation,noticeRemaining:calc.noticeDays,
    risk:calc.probability,riskReserve:calc.riskReserve});
}
const dimensions={
  burgosvitoria:[1250,.19,'Vitoria-Gasteiz enlaza con la línea de Burgos sin cambiar de ancho.'],
  navarra:[2080,.29,'Una nueva salida hacia Pamplona desde el valle del Ebro.'],
  extremadura:[3700,.32,'Completa el acceso rápido entre Madrid y Plasencia por Talavera.'],
  cartagena:[775,.14,'Nueva rama de ancho internacional hacia el puerto de Cartagena.'],
  cantabria:[4600,.61,'El paso hacia Santander exige atravesar la cordillera Cantábrica.'],
  huelva:[1430,.22,'Permite continuar desde Sevilla hasta Huelva sin transbordo.'],
  cerdedo:[2500,.58,'Enlace entre Ourense y Pontevedra por el interior de Galicia.']
};
export function proposed(s,net){
  return PROJECT_LIST.filter(j=>!s.jobs.some(k=>k.project===j.id)).map(project=>{
    const [cost,tunnels,description]=dimensions[project.id];
    const segments=net.cat.base.filter(d=>d.plan===project.id),km=segments.reduce((z,t)=>z+t.km,0);
    const lookup=segments.map(e=>net.cat.proposals?.[e.id]).filter(Boolean);
    const resolved=lookup.length===segments.length&&lookup.length>0;
    const sum=k=>lookup.reduce((acc,r)=>acc+(r[k]||0),0);
    const estimate={km,min:resolved?Math.min(...lookup.map(r=>r.min)):0,max:resolved?Math.max(...lookup.map(r=>r.max)):tunnels*1900,earth:resolved?sum('earth'):km*.22,
      tunnels:resolved?sum('tunnels'):km*tunnels,bridges:resolved?sum('bridges'):km*.091,urban:resolved?sum('urban'):km*.068,
      depth:resolved?Math.max(...lookup.map(r=>r.depth)):tunnels*850,height:resolved?Math.max(...lookup.map(r=>r.height)):84,speed:300,gauge:'std',
      months:project.duration,cost:resolved?Math.max(cost*.78,sum('cost')):cost};
    const plan=budget(s,estimate);
    return {id:project.id,estimate,name:project.name,region:project.region,description,km,cost:plan.total,plan,segments:segments.map(t=>t.id),
      type:'proposal',paths:segments.map(e=>e.pts),resolved};
  });
}
export function authorizeProposal(s,net,id){
  const p=proposed(s,net).find(j=>j.id===id);
  if(!p)throw Error('Este proyecto ya está contratado.');
  if(!s.unlimited&&s.cash<p.plan.deposit)throw Error('Falta el anticipo de '+money(p.plan.deposit)+'.');
  const events=riskEvents(p.estimate,{},seeded(s,'trazado')).map(e=>({...e,gross:e.amount,amount:e.amount*(1-p.plan.subsidy)}));
  return jobRecord(s,{},p.plan,events,{type:'project',name:p.name,project:p.id,segments:p.segments,
    stops:segmentStops(net,p.segments),km:p.km,risk:p.plan.probability,riskReserve:p.plan.riskReserve});
}
const segmentStops=(net,segments)=>{
  const edges=segments.map(id=>net.byId.get(id)).filter(Boolean);
  return [...new Set(edges.flatMap(e=>[e.a,e.b]))].map(id=>net.cat.node(id,net.s)).filter(n=>n&&n.kind!=='junction').map(plainNode);
};
// Las bifurcaciones de la red no siempre son estaciones comerciales.
// El borrador puede prolongarse más allá de la obra, pero el itinerario
// ha de utilizarla. En una Y se ofrecen sus tres recorridos sin retroceder.
const linesAfter={
  'ext-platform':['pla cac mer bad'],'ext-power':['pla cac mer bad'],
  'burgos-av':['vll bur'],'murcia-av':['elx mur'],pajares:['leo ovi'],
  almeria:['mur lor alm'],basque:['vit bil','vit don','bil don'],
  burgosvitoria:['bur vit'],navarra:['zar pam'],extremadura:['mad tal pla'],
  cartagena:['mur car'],cantabria:['pal san'],huelva:['sev hue'],cerdedo:['our pon']
};
export function projectServices(sim,job){
  if(!job?.done)return [];
  const {s,cat,net}=sim;
  const preset=linesAfter[job.project||job.id];
  if(preset){
    return preset.map((str,i)=>({
      stations:str.split(' '),
      prefer:job.segments[i===2?1:0],
      freight:false
    }));
  }
  const prefer=job.type==='track'?job.id:job.segments?.[0];
  const ids=(job.stops||[]).map(t=>t.id);
  const nodes=ids.map(t=>cat.node(t,s));
  const freight=nodes.some(n=>n?.cargo);
  if(!freight){
    if(ids.length<2)return [];
    return [{stations:ids.length<=22?ids:ids.slice(0,21).concat(ids.at(-1)),prefer,freight}];
  }
  const terminals=nodes.filter(n=>n?.cargo||n?.kind==='new').map(n=>n.id);
  // Un enlace de puerto a estación encamina hasta otra terminal de carga.
  // Probamos las más próximas en orden, sin convertir un apeadero en puerto.
  if(terminals.length===1){
    const from=terminals[0],near=nodes.find(n=>n.id!==from);
    const order=cat.terminals.filter(n=>n.id!==from&&net.adjacent(n.id).length)
      .sort((a,b)=>distance(coordinates(near),coordinates(a))-distance(coordinates(near),coordinates(b)));
    for(const n of order){
      const ids=[from,n.id];
      if(net.plan(ids,'s333',{prefer}).ok||net.plan(ids,'s253',{prefer}).ok){
        terminals.push(n.id);break;
      }
    }
  }
  return [{stations:terminals.length<=22?terminals:terminals.slice(0,21).concat(terminals.at(-1)),prefer,freight}];
}
export function linePreferences(sim){
  const found=new Map();
  for(const j of sim.jobs){
    if(!j.done)continue;
    if(j.type==='track')found.set(j.id,j.name);
    else for(const id of j.segments||[]){
      const e=sim.net.byId.get(id);
      if(!e)continue;
      const name=[e.a,e.b].map(k=>sim.cat.name(k,sim.s)).join(' – ');
      found.set(id,j.name+(j.segments.length>1?' · '+name:''));
    }
  }
  return [...found];
}
export function upgradeOptions(s,net,id){
  const edge=net.byId.get(id);
  // Los corredores logísticos se solapan con otros tramos. Son itinerarios
  // completos para encaminar trenes, no contratos de plataforma modificables.
  if(!edge||edge.built===false||edge.cargoOnly||edge.connector)return [];
  const taken=s.jobs.some(j=>!j.done&&j.segments?.includes(id));
  if(taken)return [];
  const estimates=[
    edge.e==='no'&&['electric','Electrificación a 25 kV',{e:'25kv'},1.75,8],
    edge.e==='no'&&edge.g!=='met'&&['dc','Electrificación a 3 kV',{e:'3kv'},1.2,7],
    edge.g==='ib'&&['mixed','Tercer carril para ancho mixto',{g:'mixto'},2.3,12],
    edge.v<(edge.g==='met'?90:edge.g==='ib'?200:320)&&['speed','Renovación y señalización',{v:Math.min(edge.g==='met'?90:edge.g==='ib'?200:320,edge.v+(edge.g==='met'?10:20))},1.95,6],
    edge.tracks===1&&['double','Duplicación de la vía',{tracks:2},6.6,13]
  ].filter(Boolean);
  return estimates.map(([op,name,apply,unit,period])=>{
    const km=edge.km,duration=Math.ceil(period+Math.sqrt(km)*1.13),cost=km*unit+4.5;
    const spec={km,min:0,max:420,earth:km*.05,tunnels:edge.tunnel||0,bridges:edge.bridge||0,urban:km*.18,depth:80,height:42,speed:apply.v||edge.v,gauge:apply.g||edge.g,months:duration,cost};
    const total=budget(s,spec);
    return {id:op,name,km,apply,total,spec};
  });
}
export function authorizeUpgrade(s,net,id,op){
  const option=upgradeOptions(s,net,id).find(x=>x.id===op);
  if(!option)throw Error('Esta mejora no está disponible.');
  if(!s.unlimited&&s.cash<option.total.deposit)throw Error('La obra requiere '+money(option.total.deposit)+' de anticipo.');
  const e=net.byId.get(id),events=riskEvents(option.spec,{},seeded(s,'mejora')).map(t=>({...t,gross:t.amount,amount:t.amount*(1-option.total.subsidy)}));
  const name=option.name+' · '+net.cat.name(e.a,s)+' – '+net.cat.name(e.b,s);
  return jobRecord(s,{},option.total,events,{type:'upgrade',name,op,apply:option.apply,km:e.km,segments:[e.id],
    stops:segmentStops(net,[e.id]),risk:option.total.probability,riskReserve:option.total.riskReserve});
}
export function tickJob(s,job,charge,emit){
  if(job.done||job.paused)return false;
  if(job.noticeRemaining>0){
    // La información pública no acelera con bonificaciones de obra. Las
    // certificaciones mensuales comienzan después de cerrar este trámite.
    job.noticeRemaining--;job.remaining--;
    return false;
  }
  const advance=(1-job.progress)/Math.max(1,job.remaining);
  job.progress=Math.min(1,job.progress+advance);
  job.remaining=Math.max(0,job.remaining-1);
  for(const event of job.events){
    if(event.applied||job.progress<event.phase)continue;
    event.applied=true;event.date=s.date;
    job.cost+=event.amount;job.gross+=event.gross;
    job.remaining+=event.days;job.totalDays+=event.days;
    const story=publish(s,{title:'La obra de '+job.name+' se encarece '+money(event.gross),section:'Obras',topic:event.title,weight:3,
      image:event.key==='water'?'rescate/evento-tuneles':'rescate/evento-desprendimiento',
      lead:event.text,paragraphs:['Los técnicos amplían el plazo '+event.days+' días. La nueva previsión de apertura es el '+date(jobDate(s,job),'long')+'.',
        'El nuevo coste total es de '+money(job.gross)+'. La aportación adicional de la compañía, una vez descontada la financiación pública, asciende a '+money(event.amount)+'.'],
      link:{type:'job',id:job.id,caption:'Revisar el contrato'}});
    emit('overrun',job,story);
  }
  const due=(job.cost-job.paid)/(job.remaining+1);
  job.paid+=due;charge(due);
  if(job.remaining>0)return false;
  job.progress=1;job.done=true;job.completed=s.date;
  if(job.type==='track'){
    for(const n of job.stops)if(n.kind==='new')s.nodes[n.id]={...n,count:0,kind:'new',opened:s.date};
  }
  if(job.type==='project'){
    for(const id of job.segments)s.infra.t[id].b=true;
  }
  if(job.type==='upgrade'){
    const id=job.segments[0];
    if(s.infra.t[id])Object.assign(s.infra.t[id],job.apply);
    else s.upgrades[id]={...s.upgrades[id],...job.apply};
  }
  s.infra.ver++;
  const story=publish(s,{title:job.name+(job.type==='upgrade'||job.stops.some(t=>t.id.startsWith('mg'))?' entra en servicio':' ya admite viajeros'),section:'Obras',topic:'Apertura',weight:4,
    image:job.type==='upgrade'?'rescate/tech-ertms':'rescate/hito',
    lead:'La compañía entrega '+distanceLabel(job.km)+' de infraestructura tras '+num(job.totalDays)+' días de trabajo.',
    paragraphs:['El coste final asciende a '+money(job.gross)+'. Ten fe ha aportado '+money(job.cost)+'.',
      job.route?'La línea tiene '+distanceLabel(job.route.tunnels)+' en túnel y '+distanceLabel(job.route.bridges)+' sobre viaductos.':'Los trenes compatibles pueden utilizar el trazado a partir de hoy.'],
    link:{type:'job',id:job.id,caption:'Programar un tren'}});
  emit('opened',job,story);
  return true;
}
