// Expedientes de iniciativa propia. El estudio y la obra tienen presupuestos,
// plazos y estados independientes. No se toca el grafo al encargar el estudio.
import {clamp,distance,coordinates,regionFor} from './geo.js';
import {addDays,daysBetween} from './catalogo.js';
import {standard} from './alineacion.js';
import {proposalNode,isNew,stationPlans,bearing,deltaAngle} from './accesos.js';
import {fits} from './curvas.js';
import {publish} from './diario.js';
import {date,distanceLabel,money} from './ui.js';

export const corridorName=d=>String(d.name?.trim()||[d.nodes[0]?.name,d.nodes.at(-1)?.name].join(' – ')).slice(0,72);
export const openStudy=d=>d.status==='pending'||d.status==='ready';
export const reportOf=(s,id)=>s.studies?.find(t=>t.id===id);
export const timeUsed=(s,d)=>clamp(daysBetween(d.start,s.date)/Math.max(1,daysBetween(d.start,d.due)),0,1);
export function plusMonths(iso,months){
  const [year,month,day]=iso.split('-').map(Number);
  const last=new Date(Date.UTC(year,month+months,0)).getUTCDate();
  return new Date(Date.UTC(year,month-1+months,Math.min(last,day))).toISOString().slice(0,10);
}
// Calendario de simulación. Se excluyen fines de semana y los festivos
// nacionales de fecha fija, sin modelar traslados ni fiestas autonómicas.
const holidays=new Set(['01-01','01-06','05-01','08-15','10-12','11-01','12-06','12-08','12-25']);
export function consultationEnd(iso){
  let day=iso;
  for(let n=0;n<30;){
    day=addDays(day,1);
    const weekday=new Date(day+'T12:00Z').getUTCDay();
    if(weekday&&weekday!==6&&!holidays.has(day.slice(5)))n++;
  }
  return day;
}
export function studyQuote(s,nodes){
  let km=0,stops=0;
  nodes.forEach((n,i)=>{
    if(i)km+=distance(coordinates(n),coordinates(nodes[i-1]));
    if(isNew(n))stops++;
  });
  const months=clamp(2+Math.ceil(Math.sqrt(km)/4)+(nodes.length-2)*.5,3,18);
  const fee=Math.round((.09+km*.008+stops*.135+nodes.length*.035)*1000)/1000;
  return {km,months:Math.ceil(months),start:s.date,due:plusMonths(s.date,Math.ceil(months)),fee};
}
export function constraints(stations,requireAxis=false){
  if(stations.length<2||stations.length>14)return 'Elige dos cabeceras y hasta doce estaciones intermedias.';
  const first=regionFor(stations[0].point);
  for(let i=0;i<stations.length;i++){
    const s=stations[i],p=s.point;
    if(!Number.isFinite(p[0]+p[1])||p[0]<-19.1||p[0]>5||p[1]<26.8||p[1]>44.9||p[1]>30.1&&p[1]<34||regionFor(p)!==first){
      return 'Sitúa todas las estaciones en la misma región del mapa.';
    }
    if(i&&i<stations.length-1&&s.terminal)return s.name+' es de fondo de saco. Usa una estación pasante o sitúala en un extremo.';
    if(requireAxis&&s.editable&&(!s.confirmed||!Number.isFinite(s.bearing)))return 'Confirma la posición y la orientación de '+s.name+'.';
    for(let j=0;j<i;j++){
      const a=stations[j];
      if(a.id===s.id)return 'La propuesta repite '+s.name+'.';
      if(distance(p,a.point)<.75)return 'Separa '+a.name+' y '+s.name+' al menos 750 m.';
    }
    if(i&&requireAxis&&!fits(stations[i-1],s))return 'No hay espacio para el giro entre '+stations[i-1].name+' y '+s.name+'. Aleja o gira el andén.';
  }
  return '';
}
export function studyOptions(draft){
  const {speed,tracks,gauge,power,mixed,landMode}=standard(draft);
  return {speed,tracks,gauge,power,mixed,landMode,
    study:!!draft.study,accelerate:!!draft.accelerate,chosen:clamp(Math.trunc(draft.chosen)||0,0,3)};
}
function proposalKey(draft){
  return JSON.stringify(draft.nodes.map(n=>[n.id,n.lon,n.lat,n.bearing]));
}
export function orderStudy(sim,draft){
  const {s,net}=sim,nodes=draft.nodes.map(proposalNode);
  const stations=stationPlans(net,nodes,draft),issue=constraints(stations,true);
  if(issue)throw Error(issue);
  for(const [i,t] of stations.entries()){
    if(t.editable&&!Number.isFinite(nodes[i].bearing))throw Error('Falta la orientación de '+t.name+'.');
  }
  const key=proposalKey({nodes});
  if(s.studies.some(t=>openStudy(t)&&proposalKey(t)===key))throw Error('Ya hay un expediente para esta propuesta. Ábrelo en Obras.');
  const quote=studyQuote(s,nodes),name=corridorName(draft);
  if(quote.due>'2499-12-31')throw Error('El estudio rebasa el límite del calendario.');
  sim.pay(quote.fee,'Estudio de viabilidad · '+name);
  s.month.tracks+=quote.fee;
  const item={id:'EV'+s.next++,status:'pending',nodes,name,...quote,choice:studyOptions(draft)};
  s.studies.push(item);s.proposal=null;
  sim.changed('quiet');
  return item;
}
export function reportStudies(sim){
  const {s}=sim;
  for(const item of s.studies){
    if(item.status!=='pending'||item.due>s.date)continue;
    item.status='ready';item.reported=s.date;
    const story=publish(s,{title:'Ten fe recibe el estudio de '+item.name,section:'Obras',topic:'Estudio de viabilidad',weight:3,
      image:'rescate/mega-mediterraneo',
      lead:'Los técnicos entregan el expediente de un corredor de '+distanceLabel(item.km)+' entre las localidades propuestas.',
      paragraphs:['El estudio, encargado el '+date(item.start,'long')+' por '+money(item.fee)+', compara las alternativas y la posibilidad de mantener la red actual.',
        'La dirección deberá elegir un trazado para iniciar la tramitación y reservar fondos. La entrega del informe no supone contratar las obras.'],
      link:{type:'study',id:item.id,caption:'Examinar el estudio'}});
    sim.emit('study',item,story);
  }
}
export function decideStudy(sim,id,reopen=false){
  const item=reportOf(sim.s,id);
  if(!item||item.status!==(reopen?'archived':'ready'))throw Error('El expediente ya no está disponible para esta decisión.');
  item.status=reopen?'ready':'archived';
  if(reopen)delete item.decision;else item.decision=sim.s.date;
  sim.changed('quiet');
  return item;
}
export function matchStudy(sim,draft,route){
  // Los tramos ya definidos que se importan en construcción libre (sin
  // informe ni datos de sondeo) conservan la interfaz de la versión 8.
  if(sim.s.unlimited&&!route?.survey&&!route?.markers&&!draft.studyId)return null;
  const item=reportOf(sim.s,draft.studyId);
  if(!item||item.status!=='ready'||item.due>sim.s.date)throw Error('Espera al informe de viabilidad antes de contratar la obra.');
  const fail=()=>{throw Error('El trazado no corresponde a las estaciones estudiadas. Vuelve a abrir el informe.')};
  if(proposalKey(item)!==proposalKey(draft)||route.markers?.length!==item.nodes.length)fail();
  const stations=stationPlans(sim.net,item.nodes,route);
  for(const [i,station] of stations.entries()){
    const m=route.markers[i],p=route.pts[m?.index];
    if(!p||m.id!==station.id||distance(p,station.point)>.001)fail();
    const u=route.pts[m.index-1],v=route.pts[m.index+1];
    if(u&&deltaAngle(station.direction,bearing(u,p))>.05||v&&deltaAngle(station.direction,bearing(p,v))>.05)fail();
  }
  return item;
}
export function checkStudies(s,check,finite,safeId){
  const proposal=d=>{
    check(Array.isArray(d?.nodes)&&d.nodes.length<=14&&typeof d.name==='string'&&d.name.length<=100);
    for(const n of d.nodes){
      check(safeId(n.id)&&finite(n.lat,25,48)&&finite(n.lon,-20,8)&&typeof n.name==='string'&&n.name.length<=220);
      check(n.bearing==null||finite(n.bearing,0,360));
    }
  };
  if(s.proposal)proposal(s.proposal);
  if(s.studies==null)return;
  check(Array.isArray(s.studies)&&s.studies.length<2000);
  const seen=new Set();
  for(const t of s.studies){
    proposal(t);
    check(t.nodes.length>=2&&safeId(t.id)&&!seen.has(t.id)&&finite(t.fee)&&finite(t.km,.5));
    check(finite(t.months,3,18)&&Number.isInteger(t.months)&&/^\d{4}-\d\d-\d\d$/.test(t.start)&&t.start<=s.date&&plusMonths(t.start,t.months)===t.due);
    check(['pending','ready','archived','awarded'].includes(t.status)&&((t.status==='pending')===(s.date<t.due)));
    check(t.status!=='awarded'||s.jobs.some(j=>j.id===t.jobId));
    seen.add(t.id);
  }
}
