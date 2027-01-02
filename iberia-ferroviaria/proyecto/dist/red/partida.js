import {signature,effect,resolve,RESPONSES} from './regulacion.js';
import {rememberNight,restoreNights,checkNights} from './nocturnos.js';
import {commodity} from './logistica.js';
import {meta} from './metas.js';
import {Proposito} from '../complementos/proposito/index.js';
import {localWeather} from './tiempo.js';
import * as I from '../infra.js';
import {sorteo} from '../complementos/estacion-viva/modelo.js';
import {clamp} from './geo.js';
import {addDays,daysBetween} from './catalogo.js';
import {MODELS,STOCK,FAMILIES,ERA,palette,newBrand,fareFor,productName,serviceProduct} from './material.js';
import {scenario} from './campanas.js';
import {RailNet} from './red.js';
import {draftService,departuresOf,timetableFor,makeInitial,operatingPlan,previewService,runs,unitsFor,leaseEntry,TRACK_LIMIT} from './operaciones.js';
import {checkStudies,orderStudy,decideStudy,reportStudies,matchStudy} from './estudios.js';
import {publicJobs,jobDate,jobPaths,authorizeTrack,authorizeProposal,authorizeUpgrade,tickJob} from './obras.js';
import {delDia,mesSurcos,hitoRival,iguala,cede,fijaCanon,revisa,inicial} from './surcos.js';
import {publish,careerEdition,historicEdition,monthlyEdition,brandEdition,initialEdition} from './diario.js';
import {stationMonth,stationSpec} from './terminales.js';
import {esc,money,num,pct,clock,date,color} from './ui.js';

export const SCHEMA=8;
export const GAME_ID='iberia-ferroviaria';
export const PAYLOAD=20*1024*1024;
const totals=()=>({income:0,expenses:0,invested:0,station:0,fares:0,assistance:0,orders:0,finances:0,other:0,
  operations:0,incidents:0,satisfactionSum:0,managed:0,minutesSaved:0,management:0,maintenance:0,rentals:0,interest:0,payroll:0,tracks:0,riders:0,trips:0,
  delayed:0,passengerKm:0,trainKm:0,teu:0,tonnes:0,tonneKm:0,freight:0,byLine:{}});
const rateFor=s=>s.difficulty==='easy'?.022:s.difficulty==='hard'?.051:.034;
const equipment={
  s253:1,s333:1,s103:3,s100:3,s112:4,s120:4,s130:4,s730:3,s104:3,s114:2,r465:5,r599:4,r592:3,s449:2,s446:2,s2400:2,s2700:2,s106v:2,s106f:2
};
export const coaching=[
  {id:'line',title:'Pon tu primer tren en marcha',text:'Elige dos ciudades conectadas, ajusta las salidas y estrena tu primera línea.',action:'new-line',label:'Crear línea',award:20},
  {id:'ridership',title:'Tus primeros 100.000 viajeros',text:'Deja circular los trenes. Puedes acelerar el reloj o saltar una semana.',action:'calendar',label:'Ver calendario',award:8},
  {id:'station',title:'Haz crecer una estación',text:'Asume la gestión de una estación e inicia una mejora en el vestíbulo, el control o los andenes.',action:'stations',label:'Estaciones',award:12},
  {id:'route',title:'Abre camino',text:'Compara trazados, revisa los costes y comienza una obra en la red.',action:'build',label:'Construir',award:55},
  {id:'profit',title:'Mantén el equilibrio',text:'Cierra tres meses con más ingresos que gastos operativos.',action:'finances',label:'Ver cuentas',award:45}
];
export function createState(config={},seed){
  const scene=scenario(config.id);
  const day=scene.unlimited?clamp(+config.startYear||2027,2022,2031)+'-01-01':scene.date;
  const difficulty=scene.unlimited?'standard':(['standard','easy','hard'].includes(config.difficulty)?config.difficulty:'standard');
  const cash=scene.funds*(difficulty==='easy'?1.5:difficulty==='hard'?.63:1);
  const s={game:GAME_ID,schema:SCHEMA,seed:seed??Math.floor(Math.random()*2147483647),name:String(config.company||'ten fe').trim().slice(0,38)||'ten fe',
    date:day,minute:scene.minute,start:day,created:Date.now(),scenario:scene.id,unlimited:!!scene.unlimited,difficulty,next:1,nextNews:1,
    cash,debt:0,loans:[],infra:I.initialInfra(),projects:[],tenfe:{game:{advances:{}},megas:[]},nodes:{},upgrades:{},
    services:[],jobs:[],studies:[],proposal:null,reformas:{},orders:[],fleet:{},stations:{},hubs:{},reports:[],press:[],ledger:[],satisfaction:83,punctuality:93,
    month:totals(),all:{riders:0,trips:0,teu:0,tonnes:0,tonneKm:0,passengerKm:0,trainKm:0,delayed:0,profit:0,capital:0,months:0},
    coach:config.teach!==false,goals:{},awards:[],effects:{},purpose:null,autoMaintain:true,skipStationEvents:false,
    guideSeen:{},view:{},alerts:[],initialCash:cash};
  I.applyHistoric(s,s.date);
  for(const m of MODELS){
    const qty=(!s.unlimited&&m.year>+day.slice(0,4))?0:Math.ceil((equipment[m.id]||0)*scene.fleet);
    s.fleet[m.id]={qty,condition:m.old?81:92,age:Math.max(0,+day.slice(0,4)-m.year)*.56,maintenance:0};
  }
  return s;
}
export function validation(s,cat){
  const check=(test,why='Está incompleta o pertenece a otra versión.')=>{if(!test)throw Error('No se puede cargar la partida. '+why)};
  const finite=(v,min=0,max=1e12)=>Number.isFinite(v)&&v>=min&&v<=max;
  const safeId=x=>typeof x==='string'&&/^[a-zA-Z0-9._:-]{1,130}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x);
  const isRecord=v=>v&&typeof v==='object'&&!Array.isArray(v);
  check(isRecord(s)&&s.game===GAME_ID&&s.schema===SCHEMA,
    s?.month!==undefined&&s?.infra?'Este archivo pertenece al modo clásico. Ábrelo desde su menú de partidas.':'Elige un archivo de Iberia Ferroviaria 8.');
  check(/^\d{4}-\d\d-\d\d$/.test(s.date)&&s.date>='2022-01-01'&&s.date<'2501-01-01'&&Number.isFinite(Date.parse(s.date))&&addDays(s.date,0)===s.date);
  check(finite(s.minute,0,1440)&&finite(s.cash,-1e12)&&finite(s.debt)&&finite(s.next,1)&&finite(s.nextNews,1)&&finite(s.seed));
  check(isRecord(s.infra?.t)&&isRecord(s.tenfe?.game)&&I.TRAMOS.every(t=>s.infra.t[t.id]&&finite(s.infra.t[t.id].v,1,440)));
  check(isRecord(s.nodes)&&isRecord(s.fleet)&&isRecord(s.stations)&&isRecord(s.month)&&isRecord(s.all));
  check(['services','jobs','orders','press','reports','ledger','loans','alerts','projects','awards'].every(k=>Array.isArray(s[k])&&s[k].length<2000));
  for(const [id,n] of Object.entries(s.nodes))check(safeId(id)&&n.id===id&&finite(n.lat,25,48)&&finite(n.lon,-20,8));
  for(const line of s.services){
    check(safeId(line.id)&&Object.hasOwn(STOCK,line.model)&&Array.isArray(line.stations)&&line.stations.length>=2&&line.stations.length<=22&&line.stations.every(k=>safeId(k)&&(!cat||cat.node(k,s))));
    check(finite(line.fare,.5,STOCK[line.model].freight?2500:500)&&finite(line.count,1,64)&&typeof line.name==='string'&&/^#[a-f0-9]{6}$/i.test(line.color));
    if(line.explicit)for(const times of [line.out,line.back])check(Array.isArray(times)&&times.length>0&&times.length<=64&&times.every(t=>finite(t,0,1439)));
  }
  checkNights(s,check,finite,safeId);
  checkStudies(s,check,finite,safeId);
  revisa(s,check);
  if(s.control)check(Array.isArray(s.control)&&s.control.length<=40);
  if(s.responses){
    check(isRecord(s.responses));
    for(const response of Object.values(s.responses))check(response&&Object.hasOwn(RESPONSES,response.action)&&finite(response.price));
  }
  if(s.operated)check(isRecord(s.operated));
  for(const job of s.jobs){
    check(['track','project','upgrade'].includes(job.type)&&finite(job.remaining)&&finite(job.progress,0,1.00001)&&finite(job.cost)&&finite(job.paid)&&safeId(job.id));
    if(job.type==='track')check(Array.isArray(job.route?.pts)&&job.route.pts.length>1&&job.route.pts.every(pt=>finite(pt[0],-21,8)&&finite(pt[1],24,48))&&Array.isArray(job.stops));
  }
  for(const m of MODELS){
    if(!s.fleet[m.id])s.fleet[m.id]={qty:0,condition:96,age:0,maintenance:0};
    check(finite(s.fleet[m.id].qty,0,500000)&&finite(s.fleet[m.id].condition,0,100));
  }
  return s;
}
export function parseSave(raw,cat){
  if(typeof raw!=='string'||raw.length>PAYLOAD)throw Error('Elige un archivo JSON de menos de 20 MB.');
  let value;
  try{
    value=JSON.parse(raw.replace(/^\uFEFF/,''),(key,val)=>['__proto__','constructor','prototype'].includes(key)?undefined:val);
  }catch{throw Error('El archivo no contiene una partida JSON válida.')}
  return validation(value,cat);
}
export const timetableDay=(date,pattern)=>runs(date,pattern);
function entry(s,family,amount,label){
  s.ledger.unshift({day:s.date,minute:Math.floor(s.minute),family,amount,label});
  s.ledger.length=Math.min(165,s.ledger.length);
}
function serviceReport(op,s){
  const item=s.month.byLine[op.id]??={name:op.name,riders:0,trips:0,expenses:0,income:0,delayed:0};
  item.teu??=0;
  item.tonnes??=0;
  return item;
}
const currentMonth=iso=>iso.slice(0,7);
export const nextMonth=iso=>new Date(Date.UTC(+iso.slice(0,4),+iso.slice(5,7),1)).toISOString().slice(0,10);
export const liabilityLimit=s=>s.unlimited?1e10:Math.max(1100,Math.min(4500,1600+s.all.months*6+s.services.length*44));
export const insolvent=s=>!s.unlimited&&s.cash<0&&s.debt>=liabilityLimit(s)-1;
export const workPayments=s=>s.jobs.filter(j=>!j.done&&!j.paused).reduce((a,j)=>{
  const lead=j.noticeRemaining||0;
  return a+(j.cost-j.paid)*clamp((30.4375-lead)/Math.max(1,j.remaining-lead),0,1);
},0);
// Ten fe es pública. Cada 1 de enero el Estado retira parte del beneficio
// del año anterior que no se ha invertido en obras, trenes ni estaciones. No
// toca el dinero que hace falta para devolver los préstamos.
export const DIVIDEND=.7;
export const dividendDue=(s,year)=>s.unlimited?0:Math.max(0,Math.min(s.cash-s.debt,DIVIDEND*s.reports.filter(r=>r.month.startsWith(year))
  .reduce((n,r)=>n+r.profit-r.invested,s.date.startsWith(year)?s.month.income-s.month.expenses-s.month.invested:0)));
export const fundingLeft=s=>s.jobs.filter(j=>!j.done).reduce((a,j)=>a+j.cost-j.paid,0);
function constructionPace(job,speed=1){
  const was=job.pace||1;
  if(!job.remaining||speed===was)return;
  const before=job.remaining;
  job.pace=clamp(speed,.75,1.25);
  const fixed=job.noticeRemaining||0;
  job.remaining=fixed+Math.max(1,Math.round((before-fixed)*was/job.pace));
  job.totalDays+=job.remaining-before;
}
function defaults(s){
  s.studies??=[];s.proposal??=null;s.reformas??={};
  for(const stats of [s.month,s.all]){
    stats.teu??=0;stats.tonnes??=0;stats.tonneKm??=0;stats.freight??=0;
  }
  s.surcos??=inicial();
  s.transit??={};s.control??=[];s.responses??={};s.operated??={};
  for(const field of ['incidents','satisfactionSum','managed','minutesSaved'])s.month[field]??=0;
  s.awards??=[];s.goals??={};s.effects??={};s.guideSeen??={};s.view??={};s.hubs??={};s.upgrades??={};s.alerts??=[];
}
export class Simulation{
  static start(cat,config={},seed){
    const s=createState(config,seed);
    const net=new RailNet(cat,s);
    makeInitial(s,cat,net,scenario(config.id).lines);
    initialEdition(s);
    const sim=new Simulation(cat,s,net);
    // El relevo llega con la explotación del día en marcha. El presupuesto
    // del escenario es el saldo al tomar el mando, después de las salidas
    // de la mañana. No se repiten al editar o al recuperar la partida.
    s.ridersAtDawn=0;
    if(s.services.length&&s.minute>0){
      const available=s.cash;
      sim.operate(0,s.minute);
      s.initialCash=available-(s.cash-available);
      s.cash=available;
      if(s.month.trips)s.punctuality=100*(1-s.month.delayed/s.month.trips);
    }
    return sim;
  }
  constructor(cat,s,net){
    defaults(s);
    this.cat=cat;this.s=s;this.net=net||new RailNet(cat,s);
    this.events=[];this.revision=0;this.dayVer=0;this.timeVer=0;
    this.replan();this.events=[];
    this.purpose=new Proposito(s.purpose||{semilla:s.seed,fecha:s.date,libre:s.unlimited});
    this.purpose.abrir(this.snapshot());
    s.purpose=this.purpose.toJSON();
    this.purposePlan=this.revision;
  }
  // El balance toma una foto al cerrar el mes. Cuando cambia la red, una
  // consulta actualiza los tiempos de enlace pero no madura proyectos ni cobra.
  insight(){
    const foto=this.snapshot();
    if(this.purposePlan!==this.revision){
      this.purpose.actualizar(foto);this.purposePlan=this.revision;
    }else this.purpose.foto=foto;
    return this.purpose;
  }
  decision(id,option){
    const r=this.purpose.elegir(id,option);
    if(!r.ok)throw Error(r.motivo||'Ya no se puede contestar a esa propuesta.');
    this.emit('decision',r.avisos[0]);return r;
  }
  policy(id,level){
    const r=this.purpose.politica(id,level,this.snapshot());
    if(!r.ok)throw Error(r.motivo||'No se puede aplicar esa medida.');
    this.emit('decision',r.avisos[0]);return r;
  }
  get year(){return +this.s.date.slice(0,4)}
  get coaching(){return coaching.find(o=>!this.s.goals[o.id])}
  get late(){return this.s.date>=ERA}
  get serviceCount(){return this.ops.list.filter(l=>!l.paused&&!l.blocked).length}
  get jobs(){return this.public.concat(this.s.jobs)}
  get works(){return this.jobs.filter(q=>!q.done).map(job=>({...job,paths:jobPaths(this.net,job)}))}
  get aim(){return scenario(this.s.scenario)}
  emit(key,record,story){
    this.events.push({key,record,story});
    if(this.events.length>80)this.events.shift();
  }
  drain(){const q=this.events;this.events=[];return q}
  changed(reason='schedule'){
    this.revision++;
    if(reason!=='quiet')this.replan();
    if(this.purpose)this.checkScenario();
  }
  checkScenario(){
    const s=this.s;
    if(s.completed||s.unlimited)return;
    const goal=meta(this);
    if(!goal.final)return;
    s.completed={...goal,fecha:s.date};
    this.income(goal.premio,'assistance');
    entry(s,'award',goal.premio,goal.nombre);
    const story=publish(s,{title:'La compañía cumple su objetivo en «'+goal.nombre+'»',topic:'Reto superado',
      lead:'La empresa recibe '+money(goal.premio)+' para su siguiente proyecto.',section:'Economía',weight:4,
      paragraphs:[...goal.tareas.map(t=>t.nombre+'.'),'La red continuará en servicio con los horarios y contratos vigentes.'],
      image:'rescate/fin-victoria',link:{type:'goals',caption:'Ver los retos'}});
    this.emit('scenario',s.completed,story);
  }
  replan(){
    const s=this.s;this.planVer=(this.planVer||0)+1;
    this.net.refresh();this.public=publicJobs(s,this.cat);
    this.ops=operatingPlan(this.cat,this.net,s);
    this.generateDay();
  }
  generateDay(){
    this.dayVer++;
    const s=this.s;
    const departures=[];
    const day=s.date,wd=new Date(day+'T12:00Z').getUTCDay();
    let average=0,riders=0,sat=0,dailyFixed=0,fixedIdles=0;
    this.slots=this.cat.rivals?delDia(this,day):null;
    if(this.cat.rivals)this.cat.rivals.hoy=new Map(this.slots.filas.map(r=>[r.id,r]));
    for(const l of this.ops.list){
      if(l.paused||l.blocked||!l.stats)continue;
      const stats=l.stats;
      dailyFixed+=stats.fixed;
      if(!runs(day,l.days))continue;
      const {local:commuter,freight,teu:teuMax}=STOCK[l.model];
      const weekly=freight?[.56,.98,1.04,1.09,1.14,1.04,.68]:commuter?[.61,1.06,1.04,1.05,1.03,1.03,.69]:[.97,.98,.92,.95,.99,1.21,.98];
      const month=Number(day.slice(5,7));
      const demand=weekly[wd]*(freight?(month===8?.83:l.cargo==='cold'&&month<=4?1.12:1):commuter&&month===8?.72:!commuter&&(month===7||month===8||month===12)?1.113:1);
      const n=stats.trips,price=stats.income/Math.max(1,stats.passengers);
      const kmPerTraveler=stats.passengerKm/Math.max(1,stats.passengers);
      for(const back of [false,true]){
        const slots=departuresOf(l,back);
        const point=this.cat.node(back?l.stations.at(-1):l.stations[0],s);
        for(let index=0;index<slots.length;index++){
          const start=slots[index];
          if(l.started===day&&l.startedAt>start)continue;
          const id=l.id+(back?'.v.':'.i.')+index;
          if(Object.hasOwn(s.operated,id)&&s.operated[id]!==start)continue;
          const peak=start>=405&&start<=540||start>=980&&start<=1170;
          const weight=freight?(peak?.94:1.04):peak?(commuter?1.31:1.074):start>1290||start<320?.78:commuter?.91:.985;
          const error=.944+.112*sorteo(s.seed,day,l.id,'demand',index,back);
          const fraction=Math.min(demand*weight*error,1/Math.max(.05,stats.peak));
          const load=Math.max(0,Math.round(stats.passengers/n*fraction));
          const teu=freight?clamp(Math.round(stats.teu/n*demand*weight*error),0,teuMax):0;
          const tonnes=teu*commodity(l.cargo).mass;
          const draw=sorteo(s.seed,day,l.id,'delay',index,back);
          // La inclemencia solo puede afectar a nuestros trenes, nunca al GTFS.
          const weather=draw>stats.regularity-.23&&draw<=stats.regularity?
            localWeather(this.cat,point,day,start,s.seed):null;
          const climate=weather&&draw>stats.regularity-weather.risk;
          const isLate=draw>stats.regularity||climate;
          const turno=this.slots?.waits.get(id);
          const baseDelay=Math.max(turno?.min||0,isLate?6+Math.round((climate?23:35)*sorteo(s.seed,day,l.id,'minutes',index,back)**2):0);
          const reply=isLate||turno?s.responses[signature(id,start,l.model)]?.action:null;
          const {delay,harm,refund}=effect(baseDelay,reply);
          const satisfaction=clamp(stats.satisfaction-harm,0,100);
          const income=(freight?teu*l.fare/1e6:load*price)*(1-refund);
          const handling=freight?(teu-stats.teu/n)*2*commodity(l.cargo).handling/1e6:0;
          const cost=(stats.costs-stats.fixed)/n+.000043*delay+handling;
          const slot={id,turno:turno?.station,baseDelay,reply,satisfaction,service:l,index,back,start,arrival:start+l.plan.minutes,
            passengers:load,freight,teu,tonnes,income,cost,grant:stats.grant/n,delay,weather:climate?(weather.temperature>39?'Calor extremo':weather.kind):null,trainKm:l.plan.km,passengerKm:kmPerTraveler*load};
          departures.push(slot);
          riders+=load;sat+=satisfaction*load;average+=(delay>5?0:1);
        }
      }
    }
    for(const [id,n] of Object.entries(this.ops.free)){
      const m=STOCK[id];
      if(n&&m)fixedIdles+=n*(m.price*13+81)/1e6;
    }
    this.fixedIdles=fixedIdles;
    this.overheads=(s.services.length?(.026+s.services.length*.00075):.00055)*(s.difficulty==='easy'?.65:1);
    this.fixed=dailyFixed+fixedIdles+this.overheads;
    this.today=departures.sort((a,b)=>a.start-b.start);
    this.byDuty=new Map(departures.map(d=>[d.id,d]));
    restoreNights(this);
    this.expected={riders,tonnes:departures.reduce((n,t)=>n+t.tonnes,0),departures:departures.length,satisfaction:riders?sat/riders:0,
      punctuality:departures.length?average/departures.length*100:100,
      income:departures.reduce((x,a)=>x+a.income+a.grant,0),
      costs:departures.reduce((x,a)=>x+a.cost,0)+this.fixed+s.debt*rateFor(s)/365.25+
        Object.values(s.responses).reduce((n,q)=>n+q.price,0)};
  }
  dispatch(id,action){
    const t=this.byDuty.get(id),s=this.s;
    const result=resolve(this,id,action);
    serviceReport(t.service,s).expenses+=result.price;
    s.month.managed++;s.month.minutesSaved+=result.initial-result.delay;
    if(result.price)entry(s,'incident',-result.price,RESPONSES[action].label+', '+result.number);
    this.generateDay();this.revision++;
    this.emit('dispatch',result);
    return result;
  }
  matchBid(){return iguala(this)}
  yieldBid(){return cede(this)}
  setCanon(id,v){return fijaCanon(this,id,v)}
  slotsOn(iso){return iso===this.s.date?this.slots:this.cat.rivals?delDia(this,iso):null}
  service(id){return this.ops.byId.get(id)}
  draft(stops=[]){return draftService(this.s.services.length,stops)}
  quote(draft){return previewService(draft,this.cat,this.net,this.s,this.ops)}
  afford(amount){
    if(!Number.isFinite(amount)||amount<0)throw Error('Importe incorrecto.');
    if(!this.s.unlimited&&this.s.cash<amount)throw Error('No hay saldo suficiente. Puedes solicitar un préstamo en Finanzas.');
  }
  invest(amount){
    if(!Number.isFinite(amount)||amount<0)throw Error('El presupuesto no es válido.');
    const s=this.s;
    s.cash-=amount;s.month.invested+=amount;s.all.capital+=amount;
  }
  pay(amount,reason){this.afford(amount);this.invest(amount);entry(this.s,'investment',-amount,reason)}
  income(amount,category='other'){
    if(!Number.isFinite(amount))return;
    const s=this.s;s.cash+=amount;s.month.income+=amount;s.month[category]=(s.month[category]||0)+amount;
  }
  expense(amount,category='operations'){
    if(!Number.isFinite(amount)||amount<=0)return;
    const s=this.s;s.cash-=amount;s.month.expenses+=amount;s.month[category]=(s.month[category]||0)+amount;
  }
  award(id){
    const s=this.s,q=coaching.find(o=>o.id===id);
    if(!q||s.goals[id])return;
    s.goals[id]=s.date;s.awards.push({id,date:s.date,amount:q.award});
    this.income(q.award,'assistance');entry(s,'award',q.award,q.title);
    if(s.coach)this.emit('award',q);
  }
  saveService(draft){
    const s=this.s,cat=this.cat;
    const q=this.quote(draft);
    if(q.blocked||!q.plan.ok)throw Error(q.blocked||q.plan.reason);
    if(insolvent(s)&&!q.paused&&(q.rented>(this.service(q.id)?.rented||0)||!s.services.some(l=>l.id===q.id)))
      throw Error('No queda tesorería ni crédito. Vende trenes, reduce salidas o sube los ingresos antes de contratar más servicios.');
    if(!q.paused&&q.crowd>TRACK_LIMIT&&q.crowd>(this.ops.byId.get(q.id)?.crowd||0))
      throw Error('La vía está llena. En el tramo más cargado pasarían '+q.crowd+' trenes por hora y sentido, y caben '+TRACK_LIMIT+'. Reduce salidas o usa otro recorrido.');
    if(!draft.id&&s.services.length>=170)throw Error('Se ha alcanzado el máximo de 170 líneas de esta partida.');
    this.rent(q);
    const index=s.services.findIndex(l=>l.id===q.id);
    const original=index>=0?s.services[index]:null;
    const raw=String(draft.name||'').trim();
    const name=raw?raw.slice(0,58):cat.name(q.stations[0],s)+' – '+cat.name(q.stations.at(-1),s);
    const line={id:original?.id||'L'+s.next++,name,model:q.model,color:color(q.color),stations:[...q.stations],
      count:q.explicit?q.out.length:Math.round(q.count),first:q.first,last:q.last,offset:q.offset||0,days:q.days,dwell:clamp(q.dwell||2,1,20),
      priority:q.priority==='distance'?'distance':'time',prefer:q.prefer||null,fare:q.fare,lease:q.lease!==false,
      paused:!!q.paused,explicit:!!q.explicit,started:original?.started||s.date,startedAt:original?original.startedAt||0:Math.ceil(s.minute),reference:q.reference||null,original:original?.original||false};
    if(q.freight)line.cargo=q.cargo;
    if(q.canon>0)line.canon=q.canon;
    if(q.explicit){line.out=[...q.out];line.back=[...q.back]}
    if(index>=0)s.services[index]=line;
    else{
      s.services.push(line);
      const m=STOCK[line.model];
      const product=serviceProduct(line,s.date);
      const story=publish(s,{title:line.name+' estrena un nuevo servicio de '+product,
        lead:'Ten fe programa '+line.count+' trenes por sentido con '+m.name+'. El trayecto tendrá '+q.plan.stops.length+' paradas y un tiempo previsto de '+(q.plan.minutes<60?q.plan.minutes+' minutos':Math.floor(q.plan.minutes/60)+' h '+(Math.round(q.plan.minutes%60)||'')).trim()+(q.plan.minutes>=60&&Math.round(q.plan.minutes%60)?' min':'')+'.',
        image:'train-photos/'+m.photo,section:'Red',place:cat.name(q.stations[0],s),weight:2,
        paragraphs:m.freight?['La primera salida está fijada a las '+clock(departuresOf(line)[0])+'. La tarifa del porte es de '+num(line.fare,2)+' euros por TEU.',
          'La compañía estima que circularán '+num(q.stats.tonnes)+' toneladas netas de mercancías al día en las doce plataformas de cada convoy.']:
          ['La primera salida está fijada a las '+clock(departuresOf(line)[0])+'. El precio de referencia para recorrer la línea completa será de '+num(line.fare,2)+' euros.',
        'La dirección prevé transportar '+num(q.stats.passengers)+' personas al día. La cifra final dependerá de los horarios, la competencia con otros servicios y la regularidad de los trenes.'],
        link:{type:'line',id:line.id,caption:'Ver los horarios'}});
      this.emit('line',line,story);this.award('line');
    }
    this.changed();return this.service(line.id);
  }
  rent(q){
    const s=this.s,amount=leaseEntry(q,this.service(q.id));
    if(!amount||s.unlimited)return;
    if(s.cash<amount)throw Error('El alquiler exige '+money(amount)+' de entrada y la caja no llega. Reduce salidas, usa trenes propios o pide un préstamo.');
    this.expense(amount,'rentals');entry(s,'service',-amount,'Entrada del alquiler, '+STOCK[q.model].name);
  }
  pauseService(id){
    const line=this.s.services.find(l=>l.id===id);
    if(!line)return;
    if(line.paused&&insolvent(this.s)&&this.quote({...line,paused:false}).stats?.profit<0)
      throw Error('El banco no permite reanudar una línea en pérdidas mientras no haya tesorería ni crédito.');
    line.paused=!line.paused;this.changed();
  }
  removeService(id){
    this.s.services=this.s.services.filter(l=>l.id!==id);this.changed();
  }
  commitJob(job){
    constructionPace(job,this.s.effects?.ritmoObra);
    this.invest(job.paid);entry(this.s,'investment',-job.paid,'Anticipo, '+job.name);
    this.s.jobs.push(job);this.award('route');
    const story=publish(this.s,{title:(job.studyId?'Sale a información pública el trazado de ':'Comienzan las obras de ')+job.name,section:'Obras',weight:2,
      lead:'La intervención tiene un presupuesto de '+money(job.gross)+' y una primera previsión de entrega en '+date(job.initialDate,'month')+'.',
      image:job.route?.tunnels>10?'rescate/evento-tuneles':'rescate/mega-mediterraneo',
      paragraphs:[...(job.studyId?['El estudio informativo se expone durante 30 días hábiles. La tramitación simplificada del juego incluye la aprobación del proyecto y la ocupación de los terrenos necesarios.']:[]),
      'El plan de financiación asigna a la compañía '+money(job.cost)+' a lo largo de la obra. El resto procede de fondos públicos de la simulación.',
      'La estimación inicial sitúa en un '+pct(job.risk)+' la probabilidad de que se produzca al menos un desvío de costes o plazo.'],
      link:{type:'job',id:job.id,caption:'Ver el avance'}});
    this.changed('quiet');this.emit('started',job,story);return job;
  }
  requestStudy(draft){return orderStudy(this,draft)}
  archiveStudy(id,reopen=false){return decideStudy(this,id,reopen)}
  build(draft,route){
    const report=matchStudy(this,draft,route);
    const job=authorizeTrack(this.s,this.cat,draft,route);
    if(report){
      report.status='awarded';report.jobId=job.id;report.decision=this.s.date;
    }
    return this.commitJob(job);
  }
  develop(id){return this.commitJob(authorizeProposal(this.s,this.net,id))}
  improve(id,op){return this.commitJob(authorizeUpgrade(this.s,this.net,id,op))}
  pauseWork(id){
    const j=this.s.jobs.find(j=>j.id===id&&!j.done);
    if(!j)return;
    j.paused=!j.paused;this.changed('quiet');
  }
  finishWork(id){
    const work=this.s.jobs.find(j=>j.id===id&&!j.done);
    if(!work||!this.s.unlimited)throw Error('La entrega instantánea requiere construcción libre.');
    work.paused=false;
    while(!work.done)tickJob(this.s,work,n=>this.invest(n),(...args)=>this.emit(...args));
    this.changed();return work;
  }
  advancePublic(id){
    const job=publicJobs(this.s,this.cat).find(j=>j.id===id&&j.forecast&&!j.done);
    if(!job||job.remaining<=31||job.advance>=18)throw Error('No se puede adelantar más esta obra.');
    const amount=Math.min(3,Math.max(1,Math.floor(job.remaining/31)-1),18-job.advance);
    const cost=job.km*amount*.32;
    this.pay(cost,'Cofinanciación, '+job.name);
    this.s.tenfe.game.advances[id]=job.advance+amount;
    this.changed();return publicJobs(this.s,this.cat).find(j=>j.id===id);
  }
  loan(amount){
    const s=this.s;
    if(!Number.isFinite(amount)||amount<1||amount+s.debt>liabilityLimit(s))throw Error('La cantidad supera la línea de crédito.');
    s.cash+=amount;s.debt+=amount;s.month.finances+=amount;entry(s,'loan',amount,'Préstamo a tipo fijo');this.changed();
  }
  repay(amount){
    const s=this.s;
    if(!Number.isFinite(amount)||amount<=0||!s.debt)throw Error('No hay deuda que amortizar.');
    amount=Math.min(amount,s.debt);this.afford(amount);
    s.cash-=amount;s.debt-=amount;s.month.finances-=amount;entry(s,'loan',-amount,'Amortización de deuda');this.changed();
  }
  order(model,qty=1,now=false){
    qty=Math.floor(qty);
    const m=STOCK[model],s=this.s;
    if(!m||!Number.isFinite(qty)||qty<1||qty>50||(!s.unlimited&&m.year>this.year))throw Error('Pedido no disponible.');
    const cost=m.price*qty*(now&&!s.unlimited?1.19:1);
    this.pay(cost,'Compra, '+qty+' × '+m.name);
    const due=now?s.date:addDays(s.date,Math.ceil(m.lead*30.4375));
    const purchase={model,qty,due,start:s.date,cost,id:'F'+s.next++,type:'stock'};
    if(now)this.deliver(purchase);else s.orders.push(purchase);
    this.changed();return purchase;
  }
  // Compra con condiciones propias: segunda mano o fabricantes de Trenes Pop.
  encarga({model,qty,cost,due,now,condition,age,origen}){
    const m=STOCK[model],s=this.s;
    if(!m||!(cost>0)||!(qty>=1&&qty<=50))throw Error('Pedido no disponible.');
    this.pay(cost,'Compra, '+qty+' × '+m.name);
    const purchase={model,qty,due,start:s.date,cost,id:'F'+s.next++,type:'stock',condition,age,origen};
    if(now)this.deliver(purchase);else s.orders.push(purchase);
    this.changed();return purchase;
  }
  overhaul(model){
    const m=STOCK[model],s=this.s,f=s.fleet[model];
    if(!m||!f?.qty||f.maintenance||f.condition>=98)throw Error('No hay una revisión pendiente.');
    const cost=m.price*f.qty*.046;
    this.pay(cost,'Revisión general, '+m.name);f.maintenance=Math.max(1,Math.ceil(f.qty*.24));
    const job={id:'M'+s.next++,type:'maintenance',model,start:s.date,due:addDays(s.date,35),cost,qty:f.qty};
    s.orders.push(job);this.changed();return job;
  }
  sell(model){
    const s=this.s,f=s.fleet[model],m=STOCK[model];
    if(!m||!(this.ops.free[model]>=1)||f.maintenance)throw Error('Libera una unidad antes de venderla.');
    const amount=saleValue(m,f);f.qty--;s.cash+=amount;s.month.finances+=amount;
    entry(s,'finance',amount,'Venta, '+m.name);this.changed();return amount;
  }
  deliver(order){
    const s=this.s,f=s.fleet[order.model];
    if(order.type==='maintenance'){
      f.maintenance=0;f.condition=98;
    }else{
      const k=f.qty/(f.qty+order.qty);
      f.age=f.age*k+(order.age||0)*(1-k);f.condition=f.condition*k+(order.condition||99)*(1-k);f.qty+=order.qty;
    }
    this.emit('delivered',order);
  }
  operate(start,end){
    const s=this.s,m=s.month;
    const fraction=(end-start)/1440;
    this.expense(this.overheads*fraction,'management');
    this.expense(this.fixedIdles*fraction,'maintenance');
    this.expense(s.debt*rateFor(s)/365.25*fraction,'interest');
    for(const l of this.ops.list){
      if(l.paused||l.blocked||!l.stats)continue;
      this.expense(l.stats.lease*fraction,'rentals');
      this.expense((l.stats.fixed-l.stats.lease)*fraction,'payroll');
      serviceReport(l,s).expenses+=l.stats.fixed*fraction;
    }
    for(const t of this.today){
      if(t.start<start||t.start>=end||Object.hasOwn(s.operated,t.id))continue;
      s.operated[t.id]=t.start;
      m.satisfactionSum+=t.satisfaction*t.passengers;
      rememberNight(s,t);
      const r=serviceReport(t.service,s);
      r.trips++;r.teu+=t.teu;r.tonnes+=t.tonnes;r.riders+=t.passengers;r.income+=t.income+t.grant;r.expenses+=t.cost;
      if(t.delay>5)r.delayed++;
      for(const size of [m,s.all]){
        size.teu+=t.teu;size.tonnes+=t.tonnes;size.tonneKm+=t.tonnes*t.trainKm;
        size.riders+=t.passengers;size.trips++;size.delayed+=Number(t.delay>5);
        size.trainKm+=t.trainKm;size.passengerKm+=t.passengerKm;
      }
      this.income(t.income,t.freight?'freight':'fares');this.income(t.grant,'assistance');this.expense(t.cost);
    }
    if(s.all.riders>=100000)this.award('ridership');
    if(s.scenario==='empty'&&!s.completed&&s.all.riders>=1000000)this.checkScenario();
  }
  advance(minutes,{haltBrand=false}={}){
    const s=this.s;
    if(!Number.isFinite(minutes)||minutes<=0)return 0;
    let left=Math.min(minutes,1440*366*50);
    while(left>.00000001){
      const step=Math.min(1440-s.minute,left);
      this.operate(s.minute,s.minute+step);
      s.minute+=step;left-=step;
      if(s.minute>=1440-1e-8){
        if(s.date>='2499-12-31'){s.minute=1439.9999;this.emit('end');break}
        this.midnight();
        if(haltBrand&&s.date===ERA)break;
      }
    }
    this.timeVer++;
    return minutes-left;
  }
  to(day,minute=480,opts={}){
    const n=daysBetween(this.s.date,day);
    if(!Number.isFinite(n)||n<0||n>18300)throw Error('Elige una fecha futura a menos de 50 años.');
    return this.advance(n*1440+minute-this.s.minute,opts);
  }
  midnight(){
    const s=this.s,previous=s.date;
    this.s.minute=0;
    s.ridersAtDawn=s.all.riders;
    const tomorrow=addDays(s.date,1);
    let plansChanged=false;
    const closed=currentMonth(s.date)!==currentMonth(tomorrow);
    const netChange=closed?this.finishMonth():0;
    if(closed)plansChanged=true;
    s.date=tomorrow;s.responses={};s.operated={};
    reportStudies(this);
    if(netChange){
      if(netChange>0)this.income(netChange,'assistance');else this.expense(-netChange,'management');
      entry(s,'direction',netChange,'Carrera, encargos y puesta en marcha de medidas');
    }
    if(this.slotsMoved){plansChanged=true;this.slotsMoved=false}
    if(this.cat.rivals?.rows.some(r=>r.desde===s.date)){plansChanged=true;hitoRival(this)}
    if(s.date.endsWith('-01-01'))this.dividend(previous.slice(0,4));
    const before=this.public;
    const reports=I.applyHistoric(s,s.date);
    if(reports.length||s.date==='2022-07-01'){
      if(!reports.length)s.infra.ver++;
      plansChanged=true;
      for(const job of before.filter(x=>!x.done&&x.date<=s.date)){
        const article=historicEdition(s,job);
        this.emit('public',job,article);
      }
    }
    if(s.date===ERA){
      const edition=brandEdition(s);
      for(const e of Object.values(s.stations))e.imagen2027=1;
      this.emit('brand',null,edition);plansChanged=true;
    }
    for(const job of s.jobs){
      if(job.done||job.paused)continue;
      const finished=tickJob(s,job,n=>{this.invest(n);s.month.tracks+=n},(...args)=>this.emit(...args));
      if(finished)plansChanged=true;
    }
    for(const order of s.orders){
      if(order.due<=s.date){
        this.deliver(order);order.done=true;plansChanged=true;
      }
    }
    if(s.orders.some(o=>o.done))s.orders=s.orders.filter(o=>!o.done);
    if(s.unlimited&&s.cash<0)s.cash=0;
    if(s.cash<0&&!s.unlimited){
      const margin=liabilityLimit(s)-s.debt;
      if(margin>0){
        const tranch=Math.min(margin,Math.ceil((-s.cash+75)/25)*25);
        s.cash+=tranch;s.debt+=tranch;s.month.finances+=tranch;
        entry(s,'loan',tranch,'Póliza de tesorería');this.emit('credit',tranch);
      }
      if(s.cash<0){
        let halted=0;
        for(const j of s.jobs)if(!j.done&&!j.paused){j.paused=true;halted++}
        if(halted)this.emit('insufficient',halted);
        if(this.intervene())plansChanged=true;
      }
    }
    if(plansChanged)this.changed();
    else{
      this.public=publicJobs(s,this.cat);
      this.generateDay();
    }
  }
  // Agotado el crédito, el banco interviene. Cada día se suspenden las tres
  // líneas que más pierden y, si no queda ninguna, se vende un tren parado.
  intervene(){
    const s=this.s;
    const lines=this.ops.list.filter(l=>!l.paused&&!l.blocked&&l.stats?.profit<0)
      .sort((a,b)=>a.stats.profit-b.stats.profit).slice(0,3);
    for(const l of lines)s.services.find(x=>x.id===l.id).paused=true;
    if(lines.length){
      this.emit('intervened',lines.map(l=>l.name));
      return true;
    }
    const spare=MODELS.filter(m=>this.ops.free[m.id]>=1&&!s.fleet[m.id].maintenance)
      .sort((a,b)=>saleValue(b,s.fleet[b.id])-saleValue(a,s.fleet[a.id]))[0];
    if(spare)this.sell(spare.id);
    return false;
  }
  finishMonth(){
    const s=this.s,m=s.month;
    for(const [id,f] of Object.entries(s.fleet)){
      if(!f.qty)continue;
      const model=STOCK[id],use=clamp(1-(this.ops.free[id]||0)/f.qty,0,1);
      const wear=(model.old?.68:.39)*(.32+use)*clamp((f.age+24)/28,.83,2.1);
      f.age+=1/12;
      f.condition=clamp(f.condition-wear,12,100);
      if(s.autoMaintain&&f.condition<74&&!f.maintenance){
        const cost=f.qty*model.price*.024;
        this.expense(cost,'maintenance');f.condition=Math.min(96,f.condition+18);
        entry(s,'service',-cost,'Revisión preventiva, '+model.name);
      }
    }
    stationMonth(this);
    this.slotsMoved=mesSurcos(this);
    if(s.effects?.subvencionMes>0)this.income(s.effects.subvencionMes,'assistance');
    if(s.effects?.subvencionMes<0)this.expense(-s.effects.subvencionMes,'management');
    if(s.effects?.ingresoMes)this.income(s.effects.ingresoMes,'other');
    if(s.effects?.fijoMes)this.expense(s.effects.fijoMes,'management');
    // Los premios se abonan antes de cerrar las cuentas para que consten en ellas.
    if(m.income>m.expenses&&m.trips>0&&s.reports.length>=2&&s.reports.slice(0,2).every(r=>r.profit>0&&r.trips>0))this.award('profit');
    if(Object.values(s.stations).some(e=>e.obras?.length||Object.keys(e.hechas||{}).length))this.award('station');
    const net=m.income-m.expenses;
    s.punctuality=m.trips?100*(1-m.delayed/m.trips):0;
    const current=m.riders&&m.satisfactionSum?m.satisfactionSum/m.riders:s.satisfaction;
    s.satisfaction=Math.round(clamp(.6*s.satisfaction+.4*current,0,100));
    const top=Object.values(m.byLine).filter(r=>r.riders>0).sort((a,b)=>b.riders-a.riders)[0];
    const record={...m,month:currentMonth(s.date),cash:s.cash,debt:s.debt,profit:net,
      top:top?{name:top.name,riders:top.riders}:null,punctuality:s.punctuality,satisfaction:s.satisfaction};
    s.all.months++;s.all.profit+=net;
    s.reports.unshift(record);s.reports.length=Math.min(120,s.reports.length);
    // Keep detail of old per-line statements for just one year.
    if(s.reports[12])delete s.reports[12].byLine;
    const report=monthlyEdition(s,record);
    this.emit('month',record,report);
    s.month=totals();
    return this.purposeMonth(record);
  }
  dividend(year){
    const s=this.s,amount=dividendDue(s,year);
    if(amount<5)return;
    s.cash-=amount;s.month.finances-=amount;entry(s,'finance',-amount,'Dividendo al Estado de '+year);
    publish(s,{title:'El Estado cobra '+money(amount)+' de dividendo de ten fe',section:'Economía',topic:'Presupuestos',weight:2,
      lead:'La compañía entrega el '+pct(DIVIDEND)+' del beneficio de '+year+' que no reinvirtió.',image:'rescate/evento-auditoria',
      paragraphs:['El reparto descuenta lo gastado en obras, trenes y estaciones durante el año. Cuanto más se invierta en la red, menos dinero sale de la empresa.'],
      link:{type:'finances',caption:'Consultar las cuentas'}});
    this.emit('dividend',amount);
  }
  purposeMonth(record){
    const s=this.s;
    const r=this.purpose.cerrarMes(this.snapshot(record));
    if(r.repetido)return 0;
    const {ingresoUnico,...efectos}=r.efectos;
    s.effects=efectos;
    record.career={level:this.purpose.datos.carrera.nivel,coverage:this.purpose.region.pais.conTren,
      saved:this.purpose.region.pais.vaciada.salvados,co2:this.purpose.region.pais.co2Evitado};
    // La mejora del ritmo se aplica únicamente al trabajo pendiente, sin
    // adelantar de nuevo toda la obra en los cierres posteriores.
    for(const job of s.jobs)if(!job.done)constructionPace(job,efectos.ritmoObra);
    for(const story of careerEdition(s,r))this.emit('career',r.subida||r.informeAnual,story);
    if(!r.subida&&!r.informeAnual&&r.nuevos.length)this.emit('commission',r.nuevos[0]);
    if(r.logros.length)this.emit('unlocked',r.logros);
    return ingresoUnico;
  }
  snapshot(report=null){
    const s=this.s,stats=report||s.month,days=Math.max(1,+s.date.slice(8));
    const ids=new Set([...Object.keys(this.ops.totals),...Object.keys(s.stations)]);
    const estaciones=[...ids].map(id=>{
      const t=this.ops.totals[id]||{travelers:0};
      const n=this.cat.node(id,s),e=s.stations[id];
      return {id,nombre:n.name,lon:n.lon,lat:n.lat,pueblo:n.town,nivel:e?.nivel||Math.min(5,Math.ceil(Math.sqrt((n.count||0)/22)))||1,
        viajerosDia:Math.round(t.travelers),satisfaccion:e?.reputacion||s.satisfaction};
    });
    const servicios=this.ops.list.filter(l=>!l.paused&&!l.blocked&&l.plan.ok).map(l=>{
      const m=STOCK[l.model],rep=stats.byLine?.[l.id];
      const horarios=[false,true].map(back=>{
        const paradas=timetableFor(l,back);
        return {salidas:departuresOf(l,back),paradas:paradas.map(k=>k.id),llegadas:paradas.map(k=>k.arrival)};
      });
      return {id:l.id,nombre:l.name,producto:({ave:'AVE',avlo:'AVLO',avant:'Avant',intercity:'Intercity',regional:'Regional',local:'Cercanías',narrow:'Cercanías',freight:'Mercancías'})[m.family],
        toneladasMes:rep?.tonnes||0,teuMes:rep?.teu||0,modelo:m.id,dias:l.days,horarios,salidas:horarios[0].salidas,paradas:l.plan.stops.map(r=>r.id),minutos:l.plan.stops.map(x=>x.arrival),trenesDia:l.count,
        ocupacion:l.stats.occupancy,puntualidad:l.stats.regularity*100,tarifa:l.fare,km:l.plan.km,viajerosMes:rep?.riders||0,
        resultadoMes:rep?rep.income-rep.expenses:l.stats.profit*days};
    });
    return {fecha:(report?.month||s.date.slice(0,7))+'-01',semilla:s.seed,caja:s.cash,ingresosMes:stats.income,gastosMes:stats.expenses,inversionMes:stats.invested,
      viajerosMes:stats.riders,puntualidad:report&&!report.trips?undefined:s.punctuality,estaciones,servicios,obras:this.jobs.map(j=>({id:j.id,nombre:j.name,
        tipo:j.type==='upgrade'?'mejora':'nueva',estado:j.done?'abierta':'obra',avance:j.progress,km:j.km,paradas:j.stops?.map(st=>st.id)||[],fin:jobDate(s,j)?.slice(0,7)})),
      material:Object.entries(s.fleet).filter(([,f])=>f.qty).map(([modelo,f])=>({modelo,unidades:f.qty,edad:f.age,estado:f.condition})),
      pueblos:this.cat.towns.rows};
  }
}
export const saleValue=(m,f)=>m.price*.56*(f.condition/100)*clamp(1-f.age/60,.24,1);
export const interestRate=rateFor;
