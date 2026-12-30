import * as U from './tenfe.js';
import {validInduction} from './induction-runtime.js';
import {ENCOUNTER} from './encounters.js';
import * as T from './tycoon.js';
import * as M from './marketplace.js';
import {MODELS,MODEL,HISTORICAL_ORDERS,PROJECTS,CITY,CITIES,POP} from './data.js';
import {ALL_ROUTES,ROUTE_DEF,makeRoute} from './network.js';
import {CHAPTERS,DECISIONS,EVENTS} from './story.js';
import * as I from './infra.js';
import * as V from './verdad.js';
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const effectiveMonth=s=>s.tenfe?.game||s.tycoon?.mode==='free'?s.month:Math.min(s.month,347);
export const yearOf=s=>2022+Math.floor(effectiveMonth(s)/12);
export const economicYear=s=>Math.min(2050,yearOf(s));
export const dateOf=(m)=>new Date(Date.UTC(2022+Math.floor(m/12),m%12,1)).toLocaleDateString('es-ES',{month:'long',year:'numeric',timeZone:'UTC'});
export const routeName=r=>r.name||r.ends.map(id=>CITY[id]?.name||id).join(' — ');
export const gameDate=s=>new Date(Date.UTC(yearOf(s),effectiveMonth(s)%12,s.ops?.day||1)).toISOString().slice(0,10);
const copy=x=>JSON.parse(JSON.stringify(x));
// Servicios con los que arranca la campaña: fracción de la oferta publicada y material.
const START_SERVICE={'madrid-barcelona':[.25,'s112'],'madrid-valencia':[.3,'s103'],'madrid-sevilla':[.3,'s100'],'madrid-malaga':[.25,'s112'],'madrid-alicante':[.3,'s103'],'madrid-santander':[.5,'s130'],'madrid-pamplona':[.4,'s130'],'madrid-badajoz':[.35,'s730']};
export const maxFrequency=r=>r.real?r.baseFrequency:Math.min(36,r.capacityLimit||12);
/** Índice de costes: energía, personal y canon suben cada año; las tarifas, solo si las sube el jugador. */
export const costIndex=s=>1+.0205*Math.max(0,economicYear(s)-2022);
export function initialState(seed=72022){
 const s={version:4,tycoon:T.initialTycoon(),stations:{},requests:[],month:0,seed,cash:500,debt:0,reputation:50,satisfaction:58,policy:'public',started:false,ended:false,maintenance:1,chapter:0,claimed:[],decided:[],flags:{},history:[],log:[],orders:[],projects:[],refits:[],routes:copy(ALL_ROUTES),fleet:[],infra:I.initialInfra(),nextId:20,stats:{requests:0,refurbished:0,purchased:0,delivered:0,upgrades:0,built:0,passengers:0},last:{revenue:0,cost:0,subsidy:0,net:0,passengers:0},seen:[],event:null,events:[],verdad:V.fresh()};
 [['s100',12,56,1992],['s112',22,78,2010],['s103',16,82,2007],['s130',14,72,2008],['s730',8,74,2012],['s120',8,64,2006]].forEach(([model,qty,condition,born],i)=>s.fleet.push({id:'f'+i,model,qty,condition,born,origin:'Parque inicial'}));
 for(const r of s.routes){const st=START_SERVICE[r.id];if(!st)continue;const f=s.fleet.find(f=>f.model===st[1]);if(!routeCheck(s,r,MODEL[f.model]).ok)continue;r.active=true;r.fleet=f.id;r.frequency=Math.max(1,Math.round(maxFrequency(r)*st[0]));r.units=requiredUnits(s,r,MODEL[f.model],r.frequency);}
 historic(s);T.offer(s);generateRequest(s,true);generateRequest(s,true);log(s,'Te sientas en el despacho','Ocho servicios funcionan a medio gas. El resto de la red espera trenes, obras o que alguien se acuerde de ella.');return s;
}
export function random(s){s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;return s.seed/4294967296;}
export function log(s,title,body){s.log.unshift({month:effectiveMonth(s),title,body});s.log=s.log.slice(0,100);}
// ---- Red: qué puede circular por cada relación
/** Recorrido de la relación con un modelo de tren: tiempo, kilómetros, cambios de ancho y, si no puede, qué falta. */
export function routeCheck(s,r,m){return I.plan(s,r.via,I.profileOf(m));}
/** Lo que permite la red para AVE, Alvia eléctrico y Alvia híbrido. */
export function routeOptions(s,r){return {ave:I.plan(s,r.via,I.PROFILES.ave),alvia:I.plan(s,r.via,I.PROFILES.alvia),hybrid:I.plan(s,r.via,I.PROFILES.hybrid)};}
export const canRun=(s,r,m)=>!!m&&!m.road&&routeCheck(s,r,m).ok;
export function isUnlocked(s,r){const o=routeOptions(s,r);return o.ave.ok||o.alvia.ok||o.hybrid.ok;}
export function product(s,r){const f=r.fleet&&s.fleet.find(f=>f.id===r.fleet);return f?MODEL[f.model].family:null;}
/** Mejor producto posible hoy: AVE si la red lo permite; si no, Alvia. */
export function bestProduct(s,r){const o=routeOptions(s,r);return o.ave.ok?'AVE':o.alvia.ok||o.hybrid.ok?'Alvia':null;}
export function requiredUnits(s,r,m,f){
 return T.requiredUnits(s,r,m,f);
}
export const available=(s,f,except=null)=>f.qty-s.routes.filter(r=>r.active&&r.fleet===f.id&&r.id!==except).reduce((n,r)=>n+r.units,0);
export function metrics(s,r,override={}){
 r={...r,...override};const f=s.fleet.find(f=>f.id===r.fleet),m=f&&MODEL[f.model];
 if(!r.active||!m)return {passengers:0,revenue:0,cost:0,subsidy:0,net:0,occupancy:0,share:0,punctuality:0,trainTime:0,busShare:.62,otherShare:.38,wanted:0,rivalShares:{}};
 const p=routeCheck(s,r,m),km=r.real?r.km:(p.km||r.km),pathMin=p.ok?p.minutes:km/1.5;
 const tx=T.effects(s,r),vm=V.routeMods(s,r,m.family),ux=U.effects(s,r);
 const trainTime=Math.max(.2,(((r.real&&r.minutes?(r.minutes+pathMin)/2:pathMin+(r.designed?2*(r.via.length-2):0))/60+.1)*tx.speed-(p.changes?.length||0)*tx.changer/60)*vm.speed),busTime=km/73+.5;
 const year=yearOf(s),season=1+.10*Math.sin(s.month/12*Math.PI*2),recovery=Math.min(1.25,.72+s.month*.009);
 const growth=1+Math.min(.55,(year-2022)*.012),ave=m.family==='AVE';
 const stops=r.designed?r.via:r.ends;
 const stationBoost=1+.06*stops.reduce((sum,c)=>sum+(s.stations?.[c]||0),0);
 const on=k=>s.flags[k]>s.month,demand=r.demand*recovery*growth*season*stationBoost*tx.demand*(ave?1.15:1)*(on('passes')&&!ave?1.15:1)*(on('hype')&&ave?1.1:1)*(on('tourism')?1.1:1)*vm.demand*ux.demand;
 const reliability=clamp(67+tx.quality+vm.rel+ux.quality+f.condition*.29+(s.maintenance-1)*7+r.level*2+(stationBoost-1)*12-(p.changes?.length||0)*1.5-(on('strike')?10:0)-(on('heat')?5:0),50,99);
 const rivals=T.competition(s,r);
 const rivalW=rivals.map(c=>[c.id,Math.exp(clamp(1.6-trainTime*.2-c.fare/35+c.frequency*.045+(c.quality-80)*.018,-3,4))*.16]),rivalWeight=rivalW.reduce((n,x)=>n+x[1],0);
 // Campaña del autobús: rebaja periódica, o billetes a cinco euros cuando Autocares Meseta lo anuncia.
 const busFare=s.flags.busfive>s.month?Math.max(5,km*.03):Math.max(4,km*.066)*(s.flags.buswar>s.month?.78:1);
 const fare=r.fare*tx.fare*vm.fare*(ux.yield||1);
 const trainWeight=Math.exp(clamp(1.6-trainTime*.2-fare/35+Math.min(r.frequency,40)*.045+(reliability-80)*.018+(s.reputation-50)*.012+r.level*.12,-3,4));
 const busWeight=Math.exp(clamp(1.1-busTime*.2-busFare/35,-3,4));
 const otherWeight=.33+rivalWeight,weight=trainWeight+busWeight+otherWeight;
 const share=trainWeight/weight,capacity=m.seats*r.frequency*2*30*tx.staff*vm.service;
 const parallel=s.routes.filter(x=>x.active&&x.id!==r.id&&(r.designed||x.designed)&&r.ends.every(c=>x.ends.includes(c)));
 const retained=r.frequency/(r.frequency+parallel.reduce((sum,x)=>sum+x.frequency*.65,0));
 const wanted=demand*share*retained,passengers=Math.round(Math.min(capacity*.98,wanted)),revenue=passengers*fare*(tx.refund?1-(100-reliability)*.0005:1)/1e6;
 // Coste por tren-km: energía (el híbrido quema gasóleo), personal, canon y mantenimiento (parámetros de juego).
 const energy=V.energyFactor(s),trainKm=r.frequency*2*30*km*vm.service,operating=trainKm*(m.energy*2.8*energy+(ave?17:12))*costIndex(s)/1e6;
 const cost=operating*tx.cost*ux.cost*(m.power==='hybrid'&&tx.hydrogen?.92:1)+r.units*.03*s.maintenance+.06+r.level*.025;
 const subsidy=ave?0:trainKm*(s.policy==='public'?2.2:1.6)/1e6+.04;
 return {passengers,revenue,cost,subsidy,net:revenue+subsidy-cost,occupancy:capacity?passengers/capacity:0,share,punctuality:reliability,trainTime,busShare:busWeight/weight,otherShare:otherWeight/weight,wanted,rivalShares:Object.fromEntries(rivalW.map(([id,w])=>[id,w/weight]))};
}
export function balance(s){
 const parts=s.routes.filter(r=>r.active).map(r=>metrics(s,r));
 const sum=k=>parts.reduce((n,p)=>n+p[k],0),passengers=sum('passengers');
 const overhead=(9+s.fleet.reduce((n,f)=>n+f.qty*.035,0))*costIndex(s)+s.debt*.004;
 // Las transferencias del Estado pueden congelarse; las comarcas solo pagan los meses en que se cumple su contrato.
 const subsidy=(sum('subsidy')+(s.policy==='public'?3.5:2))*V.transferFactor(s)+(s.flags.rural>s.month&&V.ruralOk(s)?6:0);
 const cost=sum('cost')+overhead+T.monthlyCost(s),revenue=sum('revenue');
 return {passengers,revenue,cost,subsidy,net:revenue+subsidy-cost,punctuality:parts.length?sum('punctuality')/parts.length:0,share:parts.length?sum('share')/parts.length:0,busShare:parts.length?sum('busShare')/parts.length:0};
}
export function configureRoute(s,id,fleetId,frequency,fare){
 ensurePlaying(s);const r=s.routes.find(x=>x.id===id),f=s.fleet.find(x=>x.id===fleetId);
 if(!r||!f)throw Error('Elige una relación y un tren, que no es tan difícil.');
 const m=MODEL[f.model];frequency=Number(frequency);fare=Number(fare);
 if(!Number.isInteger(frequency)||frequency<1||frequency>maxFrequency(r)||!Number.isFinite(fare)||fare<1.5||fare>150)throw Error(`Entre 1 y ${maxFrequency(r)} salidas por sentido, y una tarifa de 1,5 a 150 €.`);
 if(m.road)throw Error('Los autobuses son para transbordos.');
 if(r.designed&&frequency>1&&r.last-r.first<15*(frequency-1))throw Error('Amplía la franja de salidas en Editar línea.');
 const p=routeCheck(s,r,m);
 if(!p.ok)throw Error(`El ${m.family} no puede ir por ahí. ${I.faultText(s,I.keyFault(s,p.faults)||p.faults[0])}.`);
 if(f.condition<30)throw Error('Este tren está para el desguace. Mándalo al taller antes de sacarlo.');
 const units=requiredUnits(s,r,m,frequency);
 if(available(s,f,r.id)<units)throw Error(`Necesitas ${units} trenes y en ese lote solo quedan ${available(s,f,r.id)} libres.`);
 const opening=!r.active,oldFare=r.fare;if(opening&&s.cash<4)throw Error('Ni para los 4 M€ de la reapertura llega la caja.');
 if(opening){s.cash-=4;V.noteSpend(s,4);}Object.assign(r,{fleet:fleetId,frequency,fare,units,active:true});delete r.cut;
 if(opening){log(s,'Servicio en marcha',routeName(r)+' · '+m.family);V.note(s,'open',{route:r.id,terr:V.isTerritory(r)});}
 else if(fare!==oldFare&&oldFare>0)V.note(s,'fare',{route:r.id,pct:(fare-oldFare)/oldFare});
 return r;
}
export function closeRoute(s,id){ensurePlaying(s);const r=s.routes.find(r=>r.id===id);if(!r||!r.active)throw Error('Ese servicio ya está cerrado.');r.active=false;r.fleet=null;r.units=0;s.reputation=clamp(s.reputation-1,5,100);log(s,'Servicio suspendido',routeName(r));V.note(s,'cut',{route:r.id,terr:V.isTerritory(r)});}
function ensureCrew(s){if(s.tenfe?.game&&I.occupiedCrews(s)>=3)throw Error('Las tres cuadrillas están ocupadas.');}
export function upgradeRoute(s,id){ensurePlaying(s);ensureCrew(s);const r=s.routes.find(r=>r.id===id);if(!r||r.level>=3)throw Error('Ya está al máximo. Más no se puede.');if(s.projects.some(p=>p.id==='upgrade-'+id&&!p.done))throw Error('La mejora ya está en marcha.');const cost=12+12*r.level;spend(s,cost);s.projects.push({id:'upgrade-'+id,type:'upgrade',route:id,due:s.month+4,started:s.month,cost,done:false});log(s,'Mejora contratada',routeName(r)+' · información, accesibilidad y fiabilidad.');}
export function purchaseQuote(s,model,qty,listing=null){
 const m=MODEL[model];qty=Number(qty);if(!m||!Number.isInteger(qty)||qty<1||qty>30)throw Error('Entre 1 y 30 unidades.');
 const price=m.price*(1+Math.max(0,economicYear(s)-2022)*.018),total=price*qty;
 const backlog=s.orders.filter(o=>!o.historical&&o.marketplace?.state!=='used'&&o.delivered<o.qty).reduce((n,o)=>n+o.qty-o.delivered,0);
 const lead=Math.max(m.family==='Regional'||m.road?1:16,m.lead+Math.floor(backlog/10)*2+(s.flags.backlog>s.month?8:0)-(s.flags.factory>s.month?6:0));
 const standard={total,deposit:total*.3,remaining:total*.7,lead,last:lead+Math.ceil(qty/2)-1,unit:price};
 let quote=listing?M.quoteListing(s,model,qty,listing,standard):standard;
 if(s.tenfe?.game){const factor=quote.item?.state==='used'&&s.tenfe.game.tech.includes('segunda')?.75:1;quote={...quote,total:quote.total*factor,deposit:quote.deposit*factor,remaining:quote.remaining*factor,unit:quote.unit*factor,lead:Math.min(3,quote.lead),last:Math.min(3,quote.lead)+Math.ceil(qty/2)-1};}
 return quote;
}
export function buy(s,model,qty,listing=null){
 ensurePlaying(s);if(!MODEL[model]||!listing&&yearOf(s)<MODEL[model].year)throw Error('Ese modelo todavía no se vende.');
 const q=purchaseQuote(s,model,qty,listing);qty=Number(qty);spend(s,q.deposit);
 const id='o'+s.nextId++,o={id,model,qty,delivered:0,start:s.month,first:s.month+q.lead,next:s.month+q.lead,total:q.total,remaining:q.remaining,unit:q.unit,delay:0,historical:false};
 if(q.item){const item=q.item;o.marketplace={listing:item.id,state:item.state,maker:item.maker,condition:item.condition,born:yearOf(s)-item.age,depositRate:q.depositRate};if(item.state==='used'){const market=M.ensureMarketplace(s);market.sold[item.id]=(market.sold[item.id]||0)+qty;o.delayChecked=true;}}
 s.orders.push(o);s.stats.purchased+=qty;
 if(q.lead===0){o.delivered=qty;addPurchasedFleet(s,o,qty);s.stats.delivered+=qty;log(s,'Compra en Trenespop',`${qty} × ${MODEL[model].name} · ${o.marketplace.condition} % de estado. Ya están en tu parque.`);}
 else log(s,q.item?'Compra en Trenespop':'Pedido firmado',`${qty} × ${MODEL[model].name}${q.item?' · '+q.item.maker:''}. Primera entrega: ${dateOf(s.month+q.lead)}${q.item?.state==='used'?'.':', si el fabricante quiere.'}`);
 return id;
}
export function marketplaceFavorite(s,listing){return M.favorite(s,listing);}
export function refurbishQuote(s,id,qty=1){
 const f=s.fleet.find(f=>f.id===id);qty=Number(qty);
 if(!f||!MODEL[f.model]||!Number.isInteger(qty)||qty<1||available(s,f)<qty)throw Error('Solo se reforman trenes libres del lote.');
 const discount=s.tenfe?.game?.tech.includes('contrato')?.25:0,perUnit=MODEL[f.model].price*.12*(1-discount);
 return {qty,free:available(s,f),perUnit,total:qty*perUnit,discount,duration:5,due:s.month+5};
}
export function refurbish(s,id,qty){
 ensurePlaying(s);const q=refurbishQuote(s,id,qty),f=s.fleet.find(f=>f.id===id);
 spend(s,q.total);f.qty-=q.qty;
 s.refits.push({id:'ref'+s.nextId++,model:f.model,qty:q.qty,started:s.month,due:q.due,originalDue:q.due,cost:q.total,born:f.born,maker:f.maker||MODEL[f.model].maker,fromCondition:f.condition,interiorBefore:f.interiorRefitted===true||/^Reforma /.test(f.origin||''),interiorAfter:true,done:false});
 log(s,'Al taller',q.qty+' × '+MODEL[f.model].name+' · 5 '+(s.tenfe?.game?'turnos':'meses')+'.');
}
export function sell(s,id,qty){ensurePlaying(s);const f=s.fleet.find(f=>f.id===id);qty=Number(qty);if(!f||!Number.isInteger(qty)||qty<1||available(s,f)<qty)throw Error('Solo se venden trenes libres.');const value=qty*MODEL[f.model].price*.23*(f.condition/100);s.cash+=value;f.qty-=qty;log(s,'Venta de material',qty+' × '+MODEL[f.model].name+' · '+value.toFixed(1)+' M€.');}
// ---- Obras
export function projectQuote(s,id){
 const def=PROJECTS.find(p=>p.id===id);
 if(!def)throw Error('Proyecto desconocido.');
 if(I.constructionJobs(s).some(job=>job.id===id))throw Error('El proyecto ya está contratado.');
 // The concession covers the remaining civil works. Earlier design work is sunk.
 const due=s.tenfe?.game?s.month+Math.max(6,Math.ceil(def.duration/3)):Math.max(s.month+def.duration,(def.earliest-2022)*12);
 return {def,cost:def.cost,due,months:due-s.month};
}
export function startProject(s,id){
 ensurePlaying(s);ensureCrew(s);
 const {def,cost,due}=projectQuote(s,id);
 spend(s,cost);
 const job={id,type:'infrastructure',started:s.month,due,originalDue:due,cost,done:false,delay:0};
 s.projects.push(job);
 log(s,'Obra adjudicada',def.name+' · fin previsto en '+dateOf(due));
 V.note(s,'workStart',{id,terr:workTerritory(s,job)});
 return job;
}
/** ¿Usa este servicio el tramo con su tren actual? */
export function routeUses(s,r,tramo){const f=s.fleet.find(f=>f.id===r.fleet);return !!f&&routeCheck(s,r,MODEL[f.model]).tramos.some(t=>t.id===tramo);}
const worksDiscount=s=>s.flags.eufunds>s.month?.6:1;
export function workQuote(s,kind,target){
 if(kind==='changer'){if(!I.changerPossible(s,target))throw Error('Ahí no pinta nada un cambiador de ancho.');if(s.projects.some(p=>!p.done&&p.type==='changer'&&p.target===target))throw Error('Ya se está construyendo.');return {cost:Math.round(I.CHANGER_WORK.cost*worksDiscount(s)),months:I.CHANGER_WORK.months,closes:false,affected:[],label:I.CHANGER_WORK.label};}
 const w=I.tramoWorks(s,target).find(x=>x.work===kind);
 if(!w)throw Error('Esa obra no tiene sentido en este tramo.');if(w.busy)throw Error('Ya hay máquinas trabajando en este tramo.');
 const affected=w.closes?s.routes.filter(r=>r.active&&routeUses(s,r,target)):[];
 return {cost:Math.round(w.cost*worksDiscount(s)),months:s.tenfe?.game?Math.max(1,Math.ceil(w.duration/6*(s.tenfe.game.tech.includes('bateadora')?.8:1))):w.duration,closes:!!w.closes,affected,label:w.label};
}
/** paid: lo que paga Tenfe cuando el Ministerio cofinancia la obra (por defecto, todo). */
export function startWork(s,kind,target,paid=null){
 ensurePlaying(s);if(s.tenfe?.game&&I.occupiedCrews(s)>=3)throw Error('Las tres cuadrillas están ocupadas. Termina una fase antes de encargar otra.');const q=workQuote(s,kind,target),pay=paid??q.cost;if(pay>0)spend(s,pay);
 const id='w-'+kind+'-'+target+'-'+s.nextId++,name=kind==='changer'?'Cambiador de ancho en '+I.NODES[target].name:q.label+' · '+I.tramoDef(s,target).name;
 s.projects.push({id,type:kind==='changer'?'changer':'tramo',work:kind,target,started:s.month,due:s.month+q.months,originalDue:s.month+q.months,cost:q.cost,done:false,delay:0});
 for(const r of q.affected){r.active=false;r.fleet=null;r.units=0;r.cut=id;V.note(s,'cut',{route:r.id,terr:V.isTerritory(r)});}
 if(q.closes)s.reputation=clamp(s.reputation-1-q.affected.length,5,100);
 s.infra.ver++;log(s,'Obra adjudicada',name+(q.affected.length?' · '+q.affected.length+' servicios cortados mientras dure':''));V.note(s,'workStart',{id,terr:workTerritory(s,s.projects.at(-1))});return id;
}
export function newLineQuote(a,b){if(!I.NODES[a]||!I.NODES[b]||a===b)throw Error('Elige dos sitios distintos.');const ca=I.NODES[a],cb=I.NODES[b],rad=Math.PI/180;const dlat=(cb.lat-ca.lat)*rad,dlon=(cb.lon-ca.lon)*rad;const hav=Math.sin(dlat/2)**2+Math.cos(ca.lat*rad)*Math.cos(cb.lat*rad)*Math.sin(dlon/2)**2;const km=Math.round(6371*2*Math.asin(Math.sqrt(hav))*1.2);return {km,cost:Math.round(km*1.1+25),duration:Math.round(42+km/10)};}
export function trackQuote(s,a,b){
 const q=newLineQuote(a,b);
 const duplicate=I.allTramos(s).some(t=>t.kind==='lav'&&((t.a===a&&t.b===b)||(t.a===b&&t.b===a)));
 const reason=s.ended?'La partida ha terminado.':s.infra.custom.length>=40?'Has alcanzado el máximo de 40 vías nuevas.':
   duplicate?'Ya hay alta velocidad en servicio o proyectada entre esos dos puntos.':
   s.tenfe?.game&&I.occupiedCrews(s)>=3?'Las tres cuadrillas están ocupadas.':
   !q.km?'Los dos puntos están demasiado cerca.':s.cash<q.cost?'Faltan '+Math.ceil(q.cost-s.cash)+' M€ para adjudicar.':'';
 return {...q,due:s.month+q.duration,reason};
}
export function buildLine(s,a,b){
 ensurePlaying(s);ensureCrew(s);
 const q=trackQuote(s,a,b);
 if(q.reason)throw Error(q.reason);
 spend(s,q.cost);const id='lav'+s.nextId++;
 s.infra.custom.push({id,a,b,km:q.km});s.infra.t[id]={g:'std',e:'25kv',v:300,b:false};s.infra.ver++;
 s.projects.push({id,type:'custom',target:id,started:s.month,due:s.month+q.duration,originalDue:s.month+q.duration,cost:q.cost,done:false,delay:0});
 if(CITIES.some(c=>c.id===a)&&CITIES.some(c=>c.id===b)&&!s.routes.some(r=>r.ends.includes(a)&&r.ends.includes(b)))s.routes.push(makeRoute('svc-'+id,[a,b],[a,b],'new',{custom:true}));
 log(s,'Línea nueva adjudicada','LAV '+I.NODES[a].name+' — '+I.NODES[b].name+' · '+q.km+' km.');return id;
}
/** Crea una relación nueva entre dos ciudades; el trazado lo decide la red. */
export function createService(s,a,b){
 ensurePlaying(s);
 if(!CITIES.some(c=>c.id===a)||!CITIES.some(c=>c.id===b)||a===b)throw Error('Elige dos ciudades distintas.');
 if(s.routes.some(r=>(r.ends[0]===a&&r.ends[1]===b)||(r.ends[0]===b&&r.ends[1]===a)))throw Error('Esa relación ya existe. Búscala en la lista.');
 if(s.routes.filter(r=>r.custom).length>=40)throw Error('Ya tienes demasiadas relaciones inventadas.');
 const r=makeRoute('svc-'+s.nextId++,[a,b],[a,b],'new',{custom:true});s.routes.push(r);log(s,'Relación nueva en estudio',routeName(r));return r.id;
}
export function loan(s,amount){ensurePlaying(s);amount=Number(amount);if(!Number.isFinite(amount)||![100,-100].includes(amount))throw Error('Operación no válida.');if(amount>0&&s.debt+amount>1500)throw Error('El banco ya no te coge el teléfono: tope de 1.500 M€.');if(amount<0&&(s.debt<100||s.cash<100))throw Error('Para amortizar 100 M€ hay que tenerlos, en la caja y en la deuda.');s.cash+=amount;s.debt+=amount;if(amount>0&&(s.last?.net||0)<0)V.note(s,'misuse');}
export function ensurePlaying(s){if(s.ended)throw Error('La campaña ha terminado. Puedes mirar las cuentas o empezar otra.');}
export function spend(s,cost){if(!Number.isFinite(cost)||cost<0)throw Error('Importe no válido.');if(cost>0&&s.cash<cost)throw Error('No hay dinero. Ni para eso ni para casi nada: mira Finanzas.');s.cash-=cost;V.noteSpend(s,cost);}
/** Decisión con fecha o imprevisto pendiente. Los hitos de obra solo salen cuando la obra ya ha abierto de verdad. */
function storyDecision(s){if(!s.started||s.ended)return null;const ev=s.event?EVENTS.find(e=>e.id===s.event):null,randomEvent=ev?{...ev,event:true}:null;if(s.tycoon.mode==='free')return randomEvent;return DECISIONS.find(d=>s.month>=d.at&&!s.decided.includes(d.id)&&V.dueNow(s,d))||randomEvent;}
export const storyPending=s=>!!storyDecision(s);
/** Lo pendiente con sus opciones reales: coste, detalle, motivo si no se puede elegir y de qué tren, línea o estación se habla. */
export function pendingDecision(s){if(!s.started||s.ended)return null;const d=storyDecision(s)||(s.tycoon.encounter&&ENCOUNTER[s.tycoon.encounter]?ENCOUNTER[s.tycoon.encounter]:null);return d?V.view(s,d):null;}
/** Antes de enseñar un encuentro: si ya no es verdad, se descarta. */
export function revalidateScene(s){return V.revalidate(s);}
/** Prepara un encuentro concreto solo si ahora es verdad. */
export function stageScene(s,id){return V.stage(s,id);}
/** Imprevisto del mes: sale al azar entre los que encajan con la fecha y lo que está pasando. */
function rollEvent(s){
 if(s.event||s.month<3||(s.tycoon.mode==='campaign'&&s.month>=346)||random(s)>.32)return;
 const recent=new Set((s.events||[]).filter(e=>s.month-e.month<30).map(e=>e.id)),busy=s.projects.some(p=>!p.done&&p.type!=='upgrade');
 const pool=EVENTS.filter(e=>!recent.has(e.id)&&s.month>=(e.from||0)&&(!e.months||e.months.includes(s.month%12))&&(!e.needsWorks||busy)&&V.eventEligible(s,e));
 // La instancia y, si es una apuesta, la tirada se fijan al aparecer: no se puede volver a tirar.
 if(pool.length){const e=pool[Math.floor(random(s)*pool.length)];s.event=e.id;V.freezeEvent(s,e);}
}
/** Elige una opción: se valida todo antes de tocar el estado y una apuesta usa la tirada fijada al aparecer. */
export function decide(s,id,index){ensurePlaying(s);const d=pendingDecision(s);if(!d||d.id!==id||!d.choices[index])throw Error('Decisión no disponible.');const c=d.choices[index];
 const win=V.apply(s,d,index);
 if(!d.tycoon){if(d.event){s.events=[...(s.events||[]),{id,month:s.month}].slice(-60);s.event=null;}else s.decided.push(id);}
 log(s,d.title,c.label+(win===true?' · salió bien':win===false?' · salió mal':''));
 V.revalidate(s);return win;}
export const dailyTrains=s=>s.routes.filter(r=>r.active).reduce((n,r)=>n+r.frequency*2,0);
/** Ciudades con un AVE en servicio que llega hasta ellas. */
export function aveCities(s){const set=new Set();for(const r of s.routes)if(r.active&&product(s,r)==='AVE')for(const c of (r.designed?r.via:r.ends))if(CITIES.some(x=>x.id===c))set.add(c);return set;}
export function objectiveValue(s,key){switch(key){case 'active':return s.routes.filter(r=>r.active).length;case 'trains':return dailyTrains(s);case 'requests':return s.stats.requests||0;case 'stations':return Object.values(s.stations||{}).reduce((a,b)=>a+b,0);case 'satisfaction':return Math.round(s.satisfaction);case 'solvent':return s.cash>s.debt?1:0;case 'projects':return s.projects.filter(p=>p.type==='infrastructure'&&p.done).length;case 'electrified':return Math.round(s.infra.done.elec);case 'converted':return Math.round(s.infra.done.conv);case 'changers':return s.infra.done.changers;case 'aveCities':return aveCities(s).size;case 'alvia':return s.routes.filter(r=>r.active&&product(s,r)==='Alvia').length;case 'mediterranean':{const r=s.routes.find(r=>r.id==='valencia-barcelona');return (r&&routeOptions(s,r).ave.ok?1:0)+(s.projects.some(p=>p.id==='almeria'&&p.done)?1:0);}default:return s.stats[key]||0;}}
export function chapterReady(s){if(s.tenfe?.game||s.tycoon.mode==='free')return false;const c=CHAPTERS[s.chapter];return !!c&&yearOf(s)>=c.year&&c.objectives.every(([k,target])=>objectiveValue(s,k)>=target)&&!s.claimed.includes(c.id);}
export function claimChapter(s){ensurePlaying(s);if(!chapterReady(s))throw Error('Aún faltan objetivos o no ha empezado la etapa.');const c=CHAPTERS[s.chapter];s.claimed.push(c.id);s.cash+=c.reward;s.reputation=clamp(s.reputation+5,0,100);log(s,'Capítulo completado',c.title+' · '+c.reward+' M€ de financiación.');V.note(s,'claim',{id:c.id});if(s.chapter<4)s.chapter++;}
/** Etapa abierta y apretada: ya ha empezado, faltan objetivos y la siguiente llega en menos de un año. */
export function chapterTight(s){const c=CHAPTERS[s.chapter],next=CHAPTERS[s.chapter+1];return !!c&&!!next&&!s.claimed.includes(c.id)&&yearOf(s)>=c.year&&(next.year-2022)*12-s.month<=12&&!c.objectives.every(([k,t])=>objectiveValue(s,k)>=t);}
function addFleet(s,model,qty,origin){const f=s.fleet.find(f=>f.origin===origin&&f.model===model&&f.born===yearOf(s));if(f)f.qty+=qty;else s.fleet.push({id:'f'+s.nextId++,model,qty,condition:100,born:yearOf(s),origin});}
function addPurchasedFleet(s,o,qty){
 if(!o.marketplace){addFleet(s,o.model,qty,'Compra '+o.id);return;}
 const p=o.marketplace,origin='Trenespop '+o.id,existing=s.fleet.find(f=>f.origin===origin&&f.model===o.model);
 // Delivered batches keep their own condition: earlier batches may already have been operating.
 if(existing&&existing.condition===p.condition)existing.qty+=qty;
 else s.fleet.push({id:'f'+s.nextId++,model:o.model,qty,condition:p.condition,born:p.state==='used'?p.born:yearOf(s),origin,maker:p.maker});
}
function historic(s){
 for(const h of HISTORICAL_ORDERS){if(h.signed>s.month||h.tender||!h.model)continue;let o=s.orders.find(o=>o.id===h.id);if(!o){o={id:h.id,model:h.model,qty:h.qty,delivered:0,historical:true,start:h.signed,first:h.start,next:h.start,total:0,remaining:0};s.orders.push(o);}if(s.month<h.start)continue;const target=Math.min(h.qty,1+Math.floor((s.month-h.start)*(h.qty-1)/(h.span-1)));const count=target-o.delivered;if(count>0){addFleet(s,h.model,count,'Contrato '+h.id);o.delivered+=count;if(s.month%6===0||o.delivered===h.qty)log(s,'Llegan trenes del contrato',h.name+': '+o.delivered+' de '+h.qty+'.');}}
}
/** Obras históricas de la red que ya han llegado a su fecha. */
export function advanceInfra(s,date=gameDate(s)){
 const openings=I.applyHistoric(s,date);
 for(const [title,body] of openings)log(s,title,body);
 if(openings.length && s.tenfe?.game){
   // A new supply voltage can invalidate a single-voltage train.
   migrateServices(s);
   const g=s.tenfe.game;
   for(const [title,body] of openings)g.news.unshift({image:'mega-mediterraneo',title,body,turn:s.month-g.origin+1});
   g.news=g.news.slice(0,80);
 }
 return openings;
}
export function priorityQuote(s,id){
 const job=I.constructionJobs(s).find(x=>x.id===id&&!x.done);
 if(!job || job.type==='public'&&!job.forecast)throw Error('Esta obra sigue el calendario histórico.');
 if(job.advance||job.prioritised)throw Error('Ya has reforzado esta obra.');
 const remaining=job.due-s.month;
 if(remaining<3)throw Error('La obra está en pruebas finales.');
 const months=Math.min(12,Math.max(1,Math.floor(remaining*.25)));
 const cost=Math.max(4,Math.ceil((PROJECTS.find(x=>x.id===id)?.cost||job.cost||40)*.18));
 return {job,months,cost,due:job.due-months};
}
export function prioritise(s,id){
 ensurePlaying(s);
 const {job,months,cost,due}=priorityQuote(s,id);
 spend(s,cost);
 if(job.type==='public'){
   s.tenfe.game.advances||={};
   s.tenfe.game.advances[id]=months;
 }else{job.due=due;job.prioritised=true;}
 log(s,'Refuerzo de obra', (job.name||PROJECTS.find(x=>x.id===id)?.name||'Obra propia')+' · '+cost+' M€ para adelantar '+months+' meses.');
}

function finishWork(s,p){
 if(p.type==='upgrade'){const r=s.routes.find(r=>r.id===p.route);r.level++;s.stats.upgrades++;log(s,'Mejora terminada',routeName(r));return;}
 if(p.type==='tramo'){const st=s.infra.t[p.target],d=I.tramoDef(s,p.target);if(p.work==='configuration'){Object.assign(st,p.configuration);s.infra.done.conv+=d.km;s.infra.done.elec+=p.configuration.e!==d.elec?d.km:0;}
 else if(p.work==='renew'){st.v=Math.max(st.v,220);}else if(p.work==='electrify'){st.e='25kv';s.infra.done.elec+=d.km;}else{st.g=p.work==='mixed'?'mixto':'std';s.infra.done.conv+=d.km;}log(s,'Obra terminada',I.WORKS[p.work].label+' · '+d.name);}
 else if(p.type==='changer'){if(!s.infra.c.includes(p.target))s.infra.c.push(p.target);s.infra.done.changers++;log(s,'Cambiador en servicio',I.NODES[p.target].name+': los Alvia ya pueden cambiar de ancho aquí.');}
 else if(p.type==='custom'){s.infra.t[p.target].b=true;s.stats.built++;s.infra.done.lav+=I.tramoDef(s,p.target).km;log(s,'Línea nueva en servicio',I.tramoDef(s,p.target).name+'. Ahora toca ponerle trenes.');}
 else{const def=PROJECTS.find(x=>x.id===p.id);for(const t of I.TRAMOS)if(t.plan===p.id){s.infra.t[t.id].b=true;s.infra.done.lav+=t.km;}log(s,'Alta velocidad inaugurada',def.name+'. Con cinta, discurso y todo.');}
 s.infra.ver++;
 if(p.work==='configuration')for(const r of s.routes){const f=s.fleet.find(f=>f.id===r.fleet),plan=f?routeCheck(s,r,MODEL[f.model]):routeOptions(s,r).hybrid;r.capacityLimit=Math.max(12,(plan.tramos.length?Math.min(...plan.tramos.map(t=>(s.infra.t[t.id]?.lanes||1)*12)):12));}
 for(const r of s.routes)if(r.cut===p.id){delete r.cut;}
 V.note(s,'work',{id:p.id,type:p.type,delay:p.delay||0,terr:workTerritory(s,p)});
}
/** ¿Toca la obra una ciudad de la España que espera? */
function workTerritory(s,p){if(!p)return false;if(p.type==='upgrade')return V.isTerritory(s.routes.find(r=>r.id===p.route)||{ends:[]});const nodes=p.type==='changer'?[p.target]:p.type==='infrastructure'?I.TRAMOS.filter(t=>t.plan===p.id).flatMap(t=>[t.a,t.b]):(()=>{const d=I.tramoDef(s,p.target);return d?[d.a,d.b]:[];})();return nodes.some(n=>V.TERRITORY.includes(n));}
export function step(s){
 if(s.ended||!s.started||s.tenfe?.game?.event)return false;
 // Un encuentro que ha dejado de ser verdad no bloquea el cierre: se descarta en silencio.
 V.revalidate(s);if(pendingDecision(s))return false;
 const contracts=T.assessContracts(s,r=>metrics(s,r));
 const b=balance(s);s.cash+=b.net;s.last=b;s.stats.passengers+=b.passengers;
 organicBaseline(s);
 const punctuality=b.punctuality||50;const coverage=s.routes.filter(r=>r.active).length;
 const target=clamp(24+Math.min(1,coverage/40)*28+Math.min(1,dailyTrains(s)/700)*14+s.reputation*.3+(punctuality-85)*.6,15,96);s.satisfaction=s.satisfaction*.84+target*.16;
 s.fleet.forEach(f=>{if(f.qty>0){const use=f.qty-available(s,f);f.condition=clamp(f.condition-(use>0?.29:.08)*(s.tycoon.tech.includes('predictive')?.8:1)*(s.tycoon.policies.includes('outsource')?1.2:1)*V.wearFactor(s,f)*U.effects(s).wear+(s.maintenance-1)*.35,15,100);}});
 s.history.push({month:s.month,cash:s.cash,...b,satisfaction:s.satisfaction});s.history=s.history.slice(-348);
 settleRequests(s);V.closeMonth(s);
 // El mes se cierra con su calendario completo: las obras fechadas hasta el último día ya están abiertas.
 advanceInfra(s,monthEnd(s));
 s.month++;if(s.ops)s.ops.day=1;
 historic(s);advanceInfra(s);
 for(const o of s.orders.filter(o=>!o.historical&&o.delivered<o.qty&&s.month>=o.next)){
  if(!o.delayChecked){o.delayChecked=true;if(random(s)<(s.tenfe?.game?.08:.28)){const delay=2+Math.floor(random(s)*5);o.delay=delay;o.next+=delay;log(s,'El fabricante se retrasa',MODEL[o.model].name+' · +'+delay+' meses. Qué sorpresa.');V.note(s,'delay',{order:o.id});continue;}}
  const count=Math.min(2,o.qty-o.delivered),due=count*o.unit*(1-(o.marketplace?.depositRate??.3));
  if(s.cash<due){if(o.blocked!==s.month-1)log(s,'Entrega retenida por impago',MODEL[o.model].name+': faltan '+due.toFixed(1)+' M€ en caja.');o.blocked=s.month;continue;}
  s.cash-=due;o.remaining=Math.max(0,o.remaining-due);o.delivered+=count;o.next=s.month+1;s.stats.delivered+=count;addPurchasedFleet(s,o,count);log(s,o.marketplace?.state==='used'?'Llegan los trenes de ocasión':'Trenes nuevos',count+' × '+MODEL[o.model].name+' listos para salir.');
 }
 for(const r of s.refits.filter(r=>!r.done&&s.month>=r.due)){r.done=true;s.fleet.push({id:'f'+s.nextId++,model:r.model,qty:r.qty,condition:98,born:r.born,maker:r.maker||MODEL[r.model].maker,interiorRefitted:true,origin:'Reforma '+r.id});s.stats.refurbished+=r.qty;log(s,'Vuelven del taller',r.qty+' unidades como nuevas. Casi.');V.note(s,'refit',{fleet:s.fleet.at(-1).id});}
 for(const p of s.projects.filter(p=>!p.done&&s.month>=p.due)){
  if(p.type!=='upgrade'&&p.type!=='changer'&&!p.delayChecked){p.delayChecked=true;if(random(s)<(s.tenfe?.game?.08:.22)){p.delay=s.tenfe?.game?1:3+Math.floor(random(s)*7);p.due+=p.delay;log(s,'La obra se alarga','+'+p.delay+' meses. Ha aparecido algo debajo de la vía, como siempre.');V.note(s,'delay',{work:p.id});continue;}}
  p.done=true;finishWork(s,p);
 }
 rollEvent(s);
 if(s.month%18===0&&(s.tycoon.mode==='free'||s.month<340)){s.flags.buswar=s.month+6;const v=V.ensure(s);v.busWarFrom=s.month;v.busWarAt={bus:b.busShare,share:b.share};log(s,'Autocares Meseta baja precios','Seis meses de autobús a precio de chicle para robarte viajeros.');}
 if(s.month%12===0&&s.satisfaction>=70)s.reputation=clamp(s.reputation+1,0,100);
 if(s.cash<0){if(s.debt<1500){const rescue=Math.min(100,1500-s.debt);s.cash+=rescue;s.debt+=rescue;s.reputation=clamp(s.reputation-5,5,100);if(s.tenfe)s.tenfe.bailouts.push({month:s.month,amount:rescue});log(s,'Crédito puente automático',rescue+' M€ para seguir pagando nóminas. Revisa los servicios que pierden dinero.');}else if(s.cash<-100){s.ended=true;s.ending='insolvency';log(s,'Fin del mandato','Sin caja y sin crédito: Hacienda interviene la compañía.');}}
 if(s.tycoon.mode==='free'||s.month<346)generateRequest(s);
 T.tick(s,contracts);
 if(!s.tenfe?.game&&s.tycoon.mode==='campaign'&&s.month>=348){s.ended=true;s.ending='2050';log(s,'31 de diciembre de 2050','Se acabó tu mandato. Tu legado te espera en Campaña.');}
 V.afterMonth(s,b);
 U.tick(s,b);
 return true;
}
const monthEnd=s=>new Date(Date.UTC(yearOf(s),effectiveMonth(s)%12+1,0)).toISOString().slice(0,10);
/** Primer encargo: cuenta lo que transporta la red por encima de lo que habría llevado la red firmada, este mismo mes. */
function organicBaseline(s){for(const q of s.tycoon.contracts){if(q.status!=='active'||q.goal!=='passengers'||!Array.isArray(q.snap))continue;let n=0;for(const x of q.snap){const r=s.routes.find(r=>r.id===x.id);if(r&&s.fleet.some(f=>f.id===x.fleet))n+=metrics(s,r,{active:true,fleet:x.fleet,frequency:x.frequency,fare:x.fare}).passengers;}q.organic=Math.round((q.organic||0)+n);}}
// ---- Ciudades: estaciones mejorables y peticiones con plazo y recompensa (parámetros de juego).
export const STATION_LEVELS=['Apeadero','Estación renovada','Intercambiador','Gran estación'];
export function stationCost(s,city){const lv=s.stations?.[city]||0;const pop=POP[city]||60;return Math.round((4+Math.sqrt(pop)*.35)*(lv+1));}
export function upgradeStation(s,city){ensurePlaying(s);if(!CITY[city])throw Error('Ciudad desconocida.');s.stations||={};const lv=s.stations[city]||0;if(lv>=3)throw Error('Más bonita no se puede poner.');spend(s,stationCost(s,city));s.stations[city]=lv+1;s.reputation=clamp(s.reputation+1,5,100);log(s,'Estación mejorada',CITY[city].name+' · '+STATION_LEVELS[lv+1]+'.');}
export const cityRoutes=(s,city)=>s.routes.filter(r=>(r.designed?r.via:r.ends).includes(city));
export function requestDone(s,q){const r=s.routes.find(r=>r.id===q.route);if(!r)return false;if(q.type==='open')return r.active;if(q.type==='more')return r.active&&r.frequency>=q.target;if(q.type==='fare')return r.active&&r.fare<=q.target;if(q.type==='station')return (s.stations?.[q.city]||0)>=q.target;if(q.type==='ave')return r.active&&product(s,r)==='AVE';return false;}
export const REQUEST_CLOSES=3;
const requestCity=q=>CITY[q.city]?.name||q.city;
function dropRequest(s,q,title,body){s.requests=s.requests.filter(x=>x!==q);s.reputation=clamp(s.reputation-(q.type==='ave'?4:2),5,100);log(s,title,body);V.note(s,'reqExpired',{city:q.city,terr:V.TERRITORY.includes(q.city)});}
/** Tras cada acción: una petición cumplida empieza a contar cierres; si se deshace antes de cobrar, se pierde el premio. */
export function checkRequests(s){s.requests||=[];s.stats.requests||=0;const out={started:[],broken:[]};for(const q of [...s.requests]){const done=requestDone(s,q);if(q.serving&&!done){dropRequest(s,q,'Petición incumplida',requestCity(q)+': has deshecho lo prometido antes de cobrar.');out.broken.push(q);}else if(!q.serving&&done){q.serving=true;q.kept=0;log(s,'Petición en marcha',requestCity(q)+' · se cobra tras '+REQUEST_CLOSES+' cierres de mes cumpliéndola.');out.started.push(q);}}return out;}
/** Al cerrar el mes: cada cierre con el servicio pedido cuenta; al tercero, se cobra. */
function settleRequests(s){s.requests||=[];s.stats.requests||=0;for(const q of [...s.requests]){const done=requestDone(s,q);if(done){q.serving=true;q.kept=(q.kept||0)+1;if(q.kept>=REQUEST_CLOSES){s.cash+=q.reward;s.reputation=clamp(s.reputation+(q.type==='ave'?5:2),5,100);s.satisfaction=clamp(s.satisfaction+1,0,100);s.stats.requests++;s.requests=s.requests.filter(x=>x!==q);log(s,'Petición cumplida',requestCity(q)+' · +'+q.reward+' M€ tras '+REQUEST_CLOSES+' meses de servicio.');}}else if(q.serving)dropRequest(s,q,'Petición incumplida',requestCity(q)+': el servicio pedido no ha llegado al tercer cierre.');else if(s.month>=q.until)dropRequest(s,q,'Petición ignorada',requestCity(q)+' se acordará de ti en las próximas elecciones.');}}
export function generateRequest(s,force=false){
 s.requests||=[];if(s.requests.length>=4||(!force&&random(s)>.7))return null;
 const roll=random(s);
 // ¡Queremos AVE!: una ciudad con Alvia que reclama su AVE.
 if(!force&&roll<.22&&!s.requests.some(q=>q.type==='ave')){
  const pool=s.routes.filter(r=>r.active&&product(s,r)==='Alvia'&&r.ends.some(c=>POP[c]&&c!=='mad'&&c!=='bcn'));
  if(pool.length){const r=pool[Math.floor(random(s)*pool.length)],city=r.ends.find(c=>POP[c]&&c!=='mad'&&c!=='bcn');const q={type:'ave',id:'q'+s.nextId++,city,route:r.id,until:s.month+36,reward:Math.round(30+random(s)*25)};s.requests.push(q);return q;}
 }
 const pool=s.routes.filter(r=>isUnlocked(s,r)&&!s.requests.some(q=>q.route===r.id)&&r.ends.some(c=>POP[c]));if(!pool.length)return null;
 const r=pool[Math.floor(random(s)*pool.length)],city=r.ends.find(c=>POP[c]&&c!=='mad')||r.ends.find(c=>POP[c])||r.ends[0],max=maxFrequency(r);let q;
 if(!r.active)q={type:'open'};else if(r.frequency<max&&roll<.6)q={type:'more',target:Math.min(max,r.frequency+Math.max(1,Math.ceil(max*.2)))};else if(roll<.8&&(s.stations?.[city]||0)<3)q={type:'station',target:(s.stations?.[city]||0)+1};else q={type:'fare',target:Math.max(2,Math.round(r.fare*.85))};
 Object.assign(q,{id:'q'+s.nextId++,city,route:r.id,until:s.month+4,reward:Math.round(6+random(s)*10+Math.sqrt(r.km)*.6)});s.requests.push(q);return q;}
export const cityPopulation=id=>POP[id]||null;
export function finalScore(s){return Math.round(clamp(s.routes.filter(r=>r.active).length/45*15+dailyTrains(s)/900*10+aveCities(s).size/40*10,0,35)+s.satisfaction*.3+clamp((s.cash-s.debt)/1000*15,0,15)+s.claimed.length*4-5*V.brokenPledges(s));}
function migrate(s){
 if(!s||typeof s!=='object'||!Array.isArray(s.routes))return s;
 if(s.version!==4)throw Error('Esta partida es de una versión anterior del juego, sin los nuevos sistemas de gestión. Empieza una campaña nueva.');
 s.stations||={};s.requests||=[];if(!s.verdad||typeof s.verdad!=='object')s.verdad=V.fresh();
 // Un encuentro guardado sin su instancia viene de la rotación antigua: no se sabe si es verdad, así que no se juega.
 if(s.tycoon?.encounter&&s.verdad.scene?.id!==s.tycoon.encounter)s.tycoon.encounter=null;
 const known=new Set(s.routes.map(r=>r.id));
 for(const r of s.routes){const def=ROUTE_DEF[r.id];if(!def)continue;for(const k of ['real','baseFrequency','peak','minutes','products','stations','name','via','kind'])if(def[k]!==undefined&&!(s.tenfe?.game&&['real','baseFrequency'].includes(k)))r[k]=def[k];}
 for(const def of ALL_ROUTES)if(!known.has(def.id)){
  const r=copy(def);
  if(s.tenfe?.game)Object.assign(r,{active:false,fleet:null,units:0,frequency:r.real?Math.min(2,r.baseFrequency):2,demand:Math.max(r.demand,24000)});
  s.routes.push(r);
 }
 // Red de la revisión 2: tramos nuevos, rampa de Pajares aparte y velocidades reales. Solo las partidas anteriores
 // reasignan o suspenden los servicios que la tensión de la catenaria deja sin tren; las actuales se validan tal cual.
 const legacy=!!s.infra&&typeof s.infra==='object'&&(s.infra.rev||1)<I.NET_REVISION;
 I.migrateInfra(s);
 for(const t of I.TRAMOS)if(!s.infra?.t?.[t.id])throw Error('La red guardada no coincide con la del juego.');
 if(legacy)migrateServices(s);
 if(s.tenfe?.game && s.tenfe.game.calendar===undefined){
   s.tenfe.game.calendar=1;
   // Recover published timetables in old saves when this preserves both
   // capacity and reservations. Keep an in-progress operating day untouched.
   if(s.ops?.phase!=='running')for(const r of s.routes){
     const def=ROUTE_DEF[r.id];if(!def?.real||r.real||r.frequency>def.baseFrequency)continue;
     const offered={...r,real:true,baseFrequency:def.baseFrequency};
     const f=r.active&&s.fleet.find(f=>f.id===r.fleet);
     if(r.active&&(!f||!MODEL[f.model]||requiredUnits(s,offered,MODEL[f.model],r.frequency)>r.units))continue;
     Object.assign(r,offered);
   }
   advanceInfra(s);
   historic(s);
 }
 return s;
}
/** Servicios que la red ya no admite con su tren (la tensión de la catenaria cuenta): otro lote compatible o, si no hay, se suspenden. */
function migrateServices(s){
 if(!Array.isArray(s.fleet)||!Array.isArray(s.projects)||!Array.isArray(s.log)||!s.infra?.t||!Array.isArray(s.infra.c)||!Array.isArray(s.infra.custom)||!s.infra.custom.every(c=>I.NODES[c?.a]&&I.NODES[c?.b]))return; // lo demás lo rechaza validateSave
 for(const r of s.routes){
  if(!r?.active||!Array.isArray(r.via))continue;const f=s.fleet.find(f=>f.id===r.fleet);
  if(!f||!MODEL[f.model]||canRun(s,r,MODEL[f.model]))continue;
  const p=routeCheck(s,r,MODEL[f.model]),k=I.keyFault(s,p.faults),why=k?I.faultText(s,k,true):'la vía ya no lo admite';
  const fits=s.fleet.filter(x=>x.id!==f.id&&x.qty>0&&x.condition>=30&&MODEL[x.model]&&canRun(s,r,MODEL[x.model])&&available(s,x)>=requiredUnits(s,r,MODEL[x.model],r.frequency));
  const alt=fits.find(x=>MODEL[x.model].family===MODEL[f.model].family)||fits[0];
  if(alt){r.fleet=alt.id;r.units=requiredUnits(s,r,MODEL[alt.model],r.frequency);log(s,'Material cambiado',routeName(r)+': '+MODEL[f.model].name+' no puede ir ('+why+'). Pasa a '+MODEL[alt.model].name+'.');}
  else{r.active=false;r.fleet=null;r.units=0;log(s,'Servicio suspendido',routeName(r)+': '+MODEL[f.model].name+' no puede ir ('+why+'). Compra un tren que sí.');}
 }
}
export function validateSave(input){
 const s=migrate(copy(input));if(!validInduction(s.tutorial,s))throw Error('El progreso del turno guiado no es válido.');if(s.version!==4||!Number.isInteger(s.month)||s.month<0||s.month>(s.tenfe?.game||s.tycoon?.mode==='free'?12000:348)||!Array.isArray(s.routes)||!Array.isArray(s.fleet)||!Array.isArray(s.orders))throw Error('No es una partida válida de Iberia Ferroviaria.');
 if(!U.validation(s.tenfe,s))throw Error('La campaña unificada guardada no es válida.');
 if(!T.valid(s.tycoon))throw Error('La gestión estratégica guardada no es válida.');
 const numeric=['cash','debt','reputation','satisfaction','seed','nextId','chapter','maintenance'];for(const k of numeric)if(!Number.isFinite(s[k]))throw Error('La partida contiene valores no válidos.');
 if(s.routes.length>400||s.fleet.length>3000||s.orders.length>3000||s.chapter<0||s.chapter>4)throw Error('Partida fuera de los límites admitidos.');
 for(const k of ['refits','projects','history','log','claimed','decided','seen','events'])if(!Array.isArray(s[k]))throw Error('Falta información de la partida.');
 if(s.event!==null&&!EVENTS.some(e=>e.id===s.event))throw Error('Imprevisto desconocido.');
 if(!s.stats||!s.flags||!s.last||s.debt<0||s.debt>1500||s.maintenance<.6||s.maintenance>1.5)throw Error('Estado económico no válido.');
 const safeId=v=>typeof v==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(v),node=v=>!!I.NODES[v]||!!CITY[v];
 const n=s.infra;if(!n||!Number.isInteger(n.ver)||typeof n.t!=='object'||!Array.isArray(n.c)||!Array.isArray(n.h)||!Array.isArray(n.custom)||!n.done||n.rev!==I.NET_REVISION)throw Error('Red no válida.');
 if(n.custom.length>40||n.custom.some(c=>!safeId(c.id)||!I.NODES[c.a]||!I.NODES[c.b]||!Number.isFinite(c.km)||c.km<=0))throw Error('Líneas propias no válidas.');
 for(const [id,st] of Object.entries(n.t)){if(!I.TRAMO[id]&&!n.custom.some(c=>c.id===id))throw Error('Tramo desconocido.');if(!['ib','std','mixto'].includes(st.g)||!['25kv','3kv','no'].includes(st.e)||!Number.isFinite(st.v)||st.v<20||st.v>400||typeof st.b!=='boolean')throw Error('Estado de vía no válido.');}
 if(Object.values(n.t).some(st=>st.lanes!==undefined&&![1,2,3].includes(st.lanes)))throw Error('Número de vías no válido.');
 if(s.routes.some(r=>r.capacityLimit!==undefined&&(!Number.isInteger(r.capacityLimit)||r.capacityLimit<1||r.capacityLimit>36)))throw Error('Capacidad de línea inválida.');
 if(n.c.some(c=>!I.NODES[c])||['elec','conv','changers','lav'].some(k=>!Number.isFinite(n.done[k])||n.done[k]<0))throw Error('Cambiadores no válidos.');
 const routeIds=new Set();
 for(const r of s.routes){if(!safeId(r.id)||routeIds.has(r.id)||!Array.isArray(r.via)||r.via.length<2||!r.via.every(node)||!Array.isArray(r.ends)||!r.ends.every(id=>CITY[id])||!Number.isFinite(r.demand)||r.demand<0||!Number.isFinite(r.level)||r.level<0||r.level>3||!Number.isFinite(r.km)||r.km<0||!Number.isFinite(r.fare)||!Number.isInteger(r.frequency)||r.frequency<1||r.frequency>maxFrequency(r)||!Number.isInteger(r.units)||r.units<0)throw Error('Relación no válida.');routeIds.add(r.id);}
 for(const r of s.routes){
  if(r.color!==undefined&&(typeof r.color!=='string'||!/^#[0-9a-f]{6}$/i.test(r.color)))throw Error('Color de línea incorrecto.');
  if(r.designed!==undefined && (r.designed!==true||!r.custom||!r.id.startsWith('svc-')||r.real||
    typeof r.name!=='string'||!r.name.trim()||r.name.length>54||/[<>\x00-\x1f]/.test(r.name)||!r.color||
    r.via.length>10||new Set(r.via).size!==r.via.length||r.via.some(c=>!CITIES.some(x=>x.id===c))||
    r.ends.length!==2||r.ends[0]!==r.via[0]||r.ends[1]!==r.via.at(-1)||r.fare<1.5||r.fare>150||
    ![r.first,r.last].every(v=>Number.isInteger(v)&&v>=240&&v<=1439)||
    r.frequency>1&&r.last-r.first<15*(r.frequency-1)))throw Error('Plan de línea incorrecto.');
 }
 if(!T.validReferences(s))throw Error('El encargo guardado apunta a una conexión desconocida.');
 for(const k of ['refurbished','purchased','delivered','upgrades','built','passengers'])if(!Number.isFinite(s.stats[k])||s.stats[k]<0)throw Error('Estadísticas no válidas.');
 for(const o of s.orders)if(!safeId(o.id)||!MODEL[o.model]||!Number.isInteger(o.qty)||o.qty<1||!Number.isInteger(o.delivered)||o.delivered<0||o.delivered>o.qty||!Number.isFinite(o.next)||!Number.isFinite(o.remaining)||o.remaining<0||(!o.historical&&(!Number.isFinite(o.unit)||o.unit<0)))throw Error('Pedido no válido.');
 if(s.orders.some(o=>!M.validMarketplaceOrder(o,s))||!M.validMarketplace(s))throw Error('Los pedidos o el stock de Trenespop no son válidos.');
 for(const p of s.projects){if(!safeId(p.id)||!['upgrade','infrastructure','custom','tramo','changer'].includes(p.type)||!Number.isFinite(p.due)||!Number.isFinite(p.started))throw Error('Obra no válida.');
  if(p.work==='configuration'&&(!p.configuration||!['ib','std','mixto'].includes(p.configuration.g)||!['no','3kv','25kv'].includes(p.configuration.e)||![1,2,3].includes(p.configuration.lanes)||typeof p.closes!=='boolean'))throw Error('Configuración de obra no válida.');
  if((p.type==='infrastructure'&&!PROJECTS.some(d=>d.id===p.id))||(p.type==='upgrade'&&!routeIds.has(p.route))||(p.type==='tramo'&&(!n.t[p.target]||!I.WORKS[p.work]))||(p.type==='changer'&&!I.NODES[p.target])||(p.type==='custom'&&!n.custom.some(c=>c.id===p.target)))throw Error('Obra no válida.');}
 for(const r of s.refits)if(!safeId(r.id)||!MODEL[r.model]||!Number.isInteger(r.qty)||r.qty<1||!Number.isFinite(r.due)||!Number.isFinite(r.born)||(r.cost!==undefined&&(!Number.isFinite(r.cost)||r.cost<0))||(r.started!==undefined&&(!Number.isFinite(r.started)||r.started>r.due))||['interiorBefore','interiorAfter','done'].some(k=>r[k]!==undefined&&typeof r[k]!=='boolean'))throw Error('Reforma no válida.');
 const ids=new Set();for(const f of s.fleet){if(!safeId(f.id)||ids.has(f.id)||!MODEL[f.model]||!Number.isInteger(f.qty)||f.qty<0||!Number.isFinite(f.born)||!Number.isFinite(f.condition)||f.condition<0||f.condition>100||(f.interiorRefitted!==undefined&&typeof f.interiorRefitted!=='boolean'))throw Error('Flota no válida.');ids.add(f.id);}
 for(const f of s.fleet)if(available(s,f)<0)throw Error('Hay trenes asignados dos veces.');
 for(const r of s.routes.filter(r=>r.active)){const f=s.fleet.find(f=>f.id===r.fleet);if(!f||!canRun(s,r,MODEL[f.model]))throw Error('Hay un tren asignado a una línea por la que no puede circular.');}
 if(s.stations!==undefined&&(typeof s.stations!=='object'||Array.isArray(s.stations)||Object.entries(s.stations).some(([k,v])=>!CITY[k]||!Number.isInteger(v)||v<0||v>3)))throw Error('Estaciones no válidas.');
 if(s.requests!==undefined&&(!Array.isArray(s.requests)||s.requests.length>10||s.requests.some(q=>!safeId(q.id)||!routeIds.has(q.route)||!CITY[q.city]||!['open','more','fare','station','ave'].includes(q.type)||!Number.isFinite(q.reward)||q.reward<0||q.reward>100||!Number.isFinite(q.until)||(q.serving!==undefined&&typeof q.serving!=='boolean')||(q.kept!==undefined&&(!Number.isInteger(q.kept)||q.kept<0||q.kept>REQUEST_CLOSES)))))throw Error('Peticiones no válidas.');
 if(!V.valid(s.verdad,s))throw Error('El registro de compromisos y efectos no es válido.');
 if(s.ops){const o=s.ops;if(!Number.isInteger(o.day)||o.day<1||o.day>new Date(Date.UTC(yearOf(s),effectiveMonth(s)%12+1,0)).getUTCDate()||!Number.isFinite(o.minute)||o.minute<0||o.minute>5000||!['planning','running','review'].includes(o.phase)||!Array.isArray(o.incidents)||!Array.isArray(o.resolved)||o.incidents.length>50||o.resolved.length>50||!['balanced','punctual'].includes(o.priority)||!Number.isInteger(o.completed)||o.completed<0)throw Error('Jornada guardada no válida.');for(const x of o.incidents)if(typeof x.trip!=='string'||!routeIds.has(x.route)||!Number.isFinite(x.at)||x.at<0||!Number.isFinite(x.delay)||x.delay<0||x.delay>500||typeof x.reason!=='string')throw Error('Incidencia inválida.');if(o.surges!==undefined&&(!Array.isArray(o.surges)||o.surges.length>10||o.surges.some(x=>!routeIds.has(x.route)||!Number.isFinite(x.need)||!Number.isFinite(x.bonus)||x.bonus>5)))throw Error('Jornada guardada no válida.');if(o.choices!==undefined&&(typeof o.choices!=='object'||Array.isArray(o.choices)||Object.values(o.choices).some(v=>!['team','bus','wait','ownbus','aume','abandon'].includes(v))))throw Error('Jornada guardada no válida.');if(o.last){if(typeof o.last.date!=='string'||['trains','late','punctuality','passengers','net','first','last','incidents','attended'].some(k=>!Number.isFinite(o.last[k])))throw Error('Resumen de jornada inválido.');}}
 if(s.event&&s.verdad.frozen?.id!==s.event)V.freezeEvent(s,EVENTS.find(e=>e.id===s.event));
 for(const q of s.tycoon.contracts)if(q.status==='active'&&q.goal==='passengers'&&!Array.isArray(q.snap)){q.organic=0;q.snap=s.routes.filter(r=>r.active).map(r=>({id:r.id,fleet:r.fleet,frequency:r.frequency,fare:r.fare}));}
 V.revalidate(s);
 return s;
}
// verdad.js usa estas funciones del motor sin importarlo (el empaquetado no admite ciclos).
V.bind({metrics,balance,available,product,routeCheck,routeOptions,isUnlocked,maxFrequency,requiredUnits,canRun,random,log,aveCities,dailyTrains,routeUses,startWork,yearOf,dateOf,costIndex,storyPending,chapterTight});

U.bind({balance,log,advanceInfra,historic,pastDecisions:s=>DECISIONS.filter(d=>d.at<s.month).map(d=>d.id),spend,ensurePlaying,metrics,routeName,pendingDecision,chapterReady,canRun,requiredUnits,available,random,generateRequest,routeOptions});
