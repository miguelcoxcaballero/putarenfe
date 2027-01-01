// Cada slot de veinte pies (TEU) es una unidad de capacidad. Las doce
// plataformas admiten 3 TEU cada una. Toneladas NETAS de mercancía por TEU,
// costes en euros de 2026 y elasticidades son supuestos de la simulación.
import {distance,coordinates,clamp} from './geo.js';
import {STOCK,fareFor} from './material.js';

export const FREIGHT={
  general:{name:'Carga general',mass:13,handling:12,index:1,rate:1,from:'Puertos y centros logísticos'},
  cold:{name:'Refrigerados',mass:12,handling:19,index:.68,rate:1.26,from:'Hortalizas, fruta y congelados'},
  auto:{name:'Componentes',mass:9,handling:14,index:.7,rate:1.19,from:'Fábricas de automóviles'},
  heavy:{name:'Carga densa',mass:18,handling:16,index:.85,rate:1.14,from:'Cerámica y productos industriales'}
};
export const commodity=k=>Object.hasOwn(FREIGHT,k)?FREIGHT[k]:FREIGHT.general;
export function freightRate(m,km,kind){
  return Math.round(fareFor(m,km)*commodity(kind).rate);
}
export function supply(n,kind){
  if(!n)return 0;
  const source=n.source;
  if(kind==='auto')return [34,35,36,37,38,39].includes(source)?1.9:n.weight>=5?.88:.51;
  if(kind==='heavy')return [4,5,6,14,15,16,40,41,42,43].includes(source)?1.6:n.weight>=4?1:.75;
  if(kind==='cold')return [0,1,2,7,8,9,10,11,12,13,18,19,20,36].includes(source)||n.id==='mg47'?1.73:.81;
  return 1;
}
export function nearestTerminal(cat,s,point,limit=28){
  let best,score=-Infinity;
  for(const n of [...cat.terminals,...Object.values(s.nodes)]){
    if(n.kind==='new'&&!n.cargo)continue;
    const d=distance(point,coordinates(n));
    const x=(n.weight||2)*.34-d;
    if(d<=limit&&x>score){best=n;score=x}
  }
  return best;
}
export function cargoDraft(sim,ids,model=null,kind='general'){
  const d=sim.draft(ids);
  return {...d,model:model||'s253',cargo:kind,first:285,last:1170,count:2,dwell:15,offset:65,color:'#7b4a2d',days:'work'};
}

export function cargoMarket(r,p,cat,s){
  const first=cat.node(p.stops[0].id,s),last=cat.node(p.stops.at(-1).id,s);
  const key='mg|'+[first.id,last.id].sort().join('|')+'|'+r.cargo;
  const capacity=Math.sqrt((first.trains||3)*(last.trains||3));
  const group=commodity(r.cargo),traction=STOCK[r.model];
  const demandFactor=clamp(s.effects?.demanda?.['Mercancías']||1,.67,1.5);
  const target=freightRate(traction,p.km,r.cargo);
  const price=clamp(Math.exp(-1.26*(r.fare/target-1)),.05,1.74);
  const speed=clamp((p.km*60/Math.max(1,p.minutes)/67)**.47,.45,1.18);
  const access=clamp(1-Math.max(0,120-p.km)/180,.35,1)*clamp(1-(p.km-400)/1700,.45,1.12);
  const one=supply(first,r.cargo),two=supply(last,r.cargo);
  const supplyIndex=Math.max(one,two);
  // La carga no sale igual de las dos puntas: cuanto más desiguales, más vagones vuelven vacíos.
  const rich=one*(first.trains||3)**.5,poor=two*(last.trains||3)**.5;
  const balance=.5+.5*(Math.min(rich,poor)/Math.max(rich,poor))**.8;
  const priority=Math.max(.02,Math.min(3.2,(r.count*.5)**.38)*speed*price);
  const strength=s.difficulty==='easy'?1.14:s.difficulty==='hard'?.89:1;
  const teus=2*36*(.38+.38*capacity)*group.index*demandFactor*price*speed*access*supplyIndex*strength*.8;
  return [{priority,key,teus:Math.max(0,Math.round(teus)),balance}];
}
export function cargoLoad(r,s,byOd,trips,dailyLease){
  const p=r.plan,m=STOCK[r.model],container=commodity(r.cargo);
  const available=m.teu*trips,q=r.market[0],share=q.priority/(byOd.get(q.key)||q.priority);
  const potential=Math.round(q.teus*clamp(share,0,1));
  const condition=s.fleet[m.id]?.condition||94;
  const switching=p.segments.reduce((sum,z)=>sum+(z.edge.shunt||0),0);
  const regularity=clamp(.967-(100-condition)*.00146-p.km*.000058-p.stops.length*.008+(s.effects?.puntualidad||0)/100,.58,.991);
  const teu=Math.min(Math.round(available*(q.balance??1)),Math.round(potential*(.72+.28*regularity)));
  const tons=teu*container.mass,occupancy=teu/available;
  const trainKm=p.km*trips;
  const access=trainKm*1.38;
  const load=(.78+.22*occupancy*container.mass/13);
  const energy=trainKm*load*(m.power==='electric'?1.92:3.85);
  const wear=trainKm*(m.price*.065+1.24)*(1+(100-condition)*.008);
  const shunting=trips*(switching>0&&m.power==='electric'?185+switching*24:0);
  const loading=teu*container.handling*2;
  const staff=trips*(Math.ceil(p.minutes/60)*92+p.stops.length*62);
  const lease=r.rented*dailyLease(m);
  // Doce plataformas Sgnss por composición, en alquiler, y el acceso a la terminal en cada punta.
  const wagons=r.activeFleet*12*34,yards=trips*2*165;
  const fixed=r.activeFleet*177+lease+wagons+yards;
  const costs=(energy+access+wear+shunting+loading+staff)*clamp(s.effects?.costeOperacion||1,.72,1.38)+fixed;
  const income=teu*r.fare;
  return {freight:true,teu,teuCapacity:available,tonnes:tons,tonneKm:tons*p.km,
    passengers:0,passengerKm:0,grant:0,capacity:0,seats:0,trips,trainKm,
    costs:costs/1e6,income:income/1e6,profit:(income-costs)/1e6,wear:wear/1e6,energy:energy/1e6,access:access/1e6,
    lease:lease/1e6,fixed:fixed/1e6,shunting:shunting/1e6,loading:loading/1e6,wagons:(wagons+yards)/1e6,balance:q.balance??1,
    occupancy,peak:occupancy,potential,denied:Math.max(0,potential-teu),regularity,satisfaction:Math.round(100*regularity),
    stops:p.stops.map(()=>0),loads:p.segments.map(()=>0)};
}
