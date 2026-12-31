import * as S from '../complementos/estacion-viva/index.js';
import {clamp} from './geo.js';
import {initial,date,money,num,pct,clock} from './ui.js';
import {publish} from './diario.js';
import {newBrand} from './material.js';

export function stationSpec(cat,s,o,node){
  const n=cat.terminal(node,s);
  if(!n)return null;
  const stats=cat.stats?.[n.plan?.id];
  const traffic=o.totals[n.id]||{travelers:0,trips:0};
  const real=Number(n.count)||0;
  const large=real>160||n.intercity>65;
  const isFast=n.intercity>0||['60000','17000','71801','51003','50500','54413','03216','04040'].includes(n.code);
  const local=!isFast&&real>65;
  const type=local?'cercanias':isFast?(real>n.intercity*1.6?'mixta':'av'):real>=12?'regional':'apeadero';
  const base=real*(type==='av'?240:type==='mixta'?196:type==='cercanias'?153:60);
  const pasajeros=Math.round(base*.86+traffic.travelers);
  const salidas=Math.round(Math.max(0,real*.76)+traffic.trips);
  const vias=Math.max(1,stats?.[0]??Math.ceil(Math.sqrt(real/6+1)));
  const andenes=Math.max(1,stats?.[1]??Math.ceil(vias*.6));
  const niveles=stats?.[2]||1;
  const clave=n.code;
  const controles=isFast?Math.max(1,Math.ceil(pasajeros*(type==='mixta'?.54:1)/8750)):0;
  const nivel=large?4:isFast||real>80?3:real>15?2:1;
  const empresa=cat.name(n.city||n.id,s),nombre=n.name;
  return {id:n.id,nombre,ciudad:empresa,fecha:s.date.slice(0,7),semilla:s.seed+'-'+n.id,tipo:type,
    nivel,viajerosDia:pasajeros,salidasDia:salidas,vias,andenes,controles,
    locales:Math.round(clamp(pasajeros/2700,0,45)),tornos:local||type==='mixta'?Math.ceil(clamp(real/29,2,35)):0,
    largoAnden:clamp(stats?.[3]||(isFast?400:185),75,500),vestibuloM2:Math.ceil(Math.max(180*andenes,pasajeros*.13,345)),
    ascensores:Math.max(1,Math.min(andenes,niveles*2)),imagen2027:newBrand(s.date)?1:0,
    puntualidad:Math.round(s.punctuality||92),precioSuelo:large?3290:real>30?2265:1130,conservacion:82};
}
export function stationSnapshot(cat,s,o,id){
  const n=cat.terminal(id,s);
  if(!n)return null;
  const raw=stationSpec(cat,s,o,n),managed=s.stations[n.id];
  const details=managed||S.crearEstacion(raw);
  return {n,managed:!!managed,state:details,raw,stats:cat.stats?.[n.plan?.id],traffic:o.totals[n.id]};
}
export function assumeStation(sim,id){
  const {s,cat,ops}=sim,snapshot=stationSnapshot(cat,s,ops,id);
  if(!snapshot)throw Error('La estación no está disponible.');
  if(snapshot.managed)return snapshot.state;
  const e=snapshot.state;
  s.stations[e.id]=e;sim.changed('stations');
  return e;
}
export function manageStation(sim,id,action,value){
  const e=assumeStation(sim,id);
  let next=e,remember='';
  if(action==='works'){
    const item=S.mejoras(e).find(x=>x.id===value);
    if(!item)throw Error('Mejora no disponible.');
    const extra=Math.max(0,item.coste-e.caja);
    if(extra>0){
      if(sim.s.cash<extra/1e6&&!sim.s.unlimited)throw Error('Falta financiación en la caja de la compañía.');
      next=S.encargarMejora({...e,caja:e.caja+extra},value);
      sim.pay(extra/1e6,'Estación de '+e.nombre);
    }else next=S.encargarMejora(e,value);
    remember=item.nombre+' en marcha.';
  }
  if(action==='policy')next=S.fijarPolitica(e,value);
  if(action==='claim'){next=S.cobrarReto(e,value);remember='Recompensa abonada en la caja de la estación.'}
  if(action==='event'){
    const decision=S.decidirEvento(e,value);
    next=decision.estado;remember=decision.texto;
  }
  if(action==='cash'){
    if(!Number.isFinite(value)||value<.01||value>100)throw Error('Importe fuera de los límites.');
    sim.pay(value,'Aportación a '+e.nombre);next={...e,caja:e.caja+Math.round(value*1e6)};
  }
  sim.s.stations[e.id]=next;sim.changed('stations');return remember;
}
export function stationMonth(sim){
  const {s}=sim;
  for(const [id,e] of Object.entries(s.stations)){
    const reality=stationSpec(sim.cat,s,sim.ops,id);
    if(!reality)continue;
    const delta=reality.viajerosDia-(e.actualBase??e.viajeros0);
    const change=reality.salidasDia-(e.actualTrains??e.salidas0);
    const revised={...e,actualBase:reality.viajerosDia,actualTrains:reality.salidasDia,
      viajerosDia:Math.max(1,e.viajerosDia+delta),salidasDia:Math.max(1,e.salidasDia+change),
      potencial:Math.max(1,e.potencial+delta),puntualidad:s.punctuality||92,imagen2027:reality.imagen2027};
    const {estado,informe}=S.avanzarMes(revised);
    s.stations[id]=estado;
    // El administrador de la red se queda con el beneficio que generan los
    // trenes ajenos. Sin viajeros propios solo se cobra por la gestión.
    const own=(sim.ops.totals[id]?.travelers||0)/Math.max(1,reality.viajerosDia);
    sim.income(informe.aportacion/1e6*clamp(.15+own,.15,1),'station');
    const stationWorks=informe.avisos.filter(a=>a.tipo==='obra'||a.tipo==='intervencion');
    for(const a of stationWorks){
      const story=publish(s,{title:e.nombre+' · '+a.texto.split('.')[0],lead:a.texto,place:e.ciudad,
        section:'Obras',image:'rescate/mega-estacion',link:{type:'station',id,caption:'Revisar la estación'}});
      sim.emit('station',estado,story);
    }
    if(estado.evento)sim.emit('incident',estado);
  }
}
