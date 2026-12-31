// Incidencias de explotación. Todo el estado se refiere a trenes del jugador.
// Las conexiones se deducen de paradas en la misma estación física, sin
// combinar estaciones por ciudad ni asignar ingresos a billetes de enlace.
import {timetableFor,departureNo} from './operaciones.js';
import {clamp} from './geo.js';
import {sorteo} from '../complementos/estacion-viva/modelo.js';

export const RESPONSES={
  crew:{label:'Movilizar al equipo',price:.018,icon:'wrench'},
  care:{label:'Atender a los viajeros',price:.009,icon:'users'},
  carry:{label:'Mantener el plan',price:0,icon:'clock-3'}
};
export const signature=(id,slot,model)=>id+'/'+slot+'/'+model;
export function effect(raw,action){
  const delay=action==='crew'?Math.max(1,Math.round(raw*.30)):raw;
  const care=action==='care';
  const harm=delay>5?Math.min(22,4+delay*.35):0;
  return {delay,harm:care?harm*.13:harm,refund:delay>=30?.06:0};
}
export function cause(s,t){
  if(t.weather)return t.weather;
  if(t.turno)return 'Sin vía libre en la estación';
  const key=sorteo(s.seed,s.date,t.id,'cause');
  if(key<.26)return (s.fleet[t.service.model]?.condition||99)<85?'Revisión preventiva en el taller':'Comprobación de frenos';
  if(key<.53)return t.freight?'Maniobras en la terminal':'Rotación tardía de material';
  if(key<.74)return t.freight?'Inspección de plataformas':'Avería en una puerta';
  if(key<.86)return 'Ajuste de señalización';
  return 'Limitación temporal de velocidad';
}
export const tripName=(cat,s,t)=>{
  const p=t.service.plan.stops;
  const ends=t.back?[p.at(-1),p[0]]:[p[0],p.at(-1)];
  return ends.map(n=>cat.name(n.id,s)).join(' – ');
};
export const tripNo=t=>departureNo(t.service,t.back,t.index);
export const delayKey=t=>signature(t.id,t.start,t.service.model);
export const canDecide=(s,t)=>!!(t&&t.start>=s.minute&&t.baseDelay>5&&!t.reply&&!s.operated[t.id]);
const clockCalls=t=>timetableFor(t.service,t.back);
export function risks(sim){
  return sim.today.filter(t=>canDecide(sim.s,t));
}
export function connections(sim,slot){
  if(!slot||slot.freight||!slot.passengers||slot.delay<=0)return [];
  const calls=clockCalls(slot),matches=[];
  const observed=new Set();
  for(let i=1;i<calls.length;i++){
    const c=calls[i],scheduled=slot.start+c.arrival;
    const minChange=sim.cat.node(c.id,sim.s)?.trunk?10:6;
    for(const partner of sim.today){
      if(partner.service.id===slot.service.id||partner.freight||partner.start>scheduled+minChange+slot.delay||observed.has(partner.id))continue;
      if(partner.start+partner.service.plan.minutes<scheduled+minChange)continue;
      const calls2=clockCalls(partner);
      for(let j=0;j<calls2.length-1;j++){
        const d=calls2[j];
        if(d.id!==c.id||calls2[j+1].id===calls[i-1].id||calls2[j+1].id===calls[i+1]?.id)continue;
        const dep=partner.start+d.departure;
        if(dep<scheduled+minChange||dep>scheduled+48)continue;
        const extra=Math.ceil(scheduled+slot.delay+minChange-dep-partner.delay);
        if(extra<=0)continue;
        const n=Math.floor(Math.min(slot.passengers*.10,partner.passengers*.21)*(.54+.46*sorteo(sim.s.seed,slot.id,c.id,partner.id)));
        if(!n)continue;
        matches.push({id:partner.id,number:tripNo(partner),station:c.id,to:calls2.at(-1).id,arrival:scheduled,
          dep,extra,projected:n,minChange,targetDelay:partner.delay});
        observed.add(partner.id);
      }
    }
  }
  return matches.sort((a,b)=>a.dep-b.dep||b.projected-a.projected);
}
export function resolve(sim,id,action){
  const {s}=sim,t=sim.byDuty.get(id);
  if(!canDecide(s,t))throw Error('La salida ya ha tenido lugar o ya tiene una respuesta.');
  const opt=Object.hasOwn(RESPONSES,action)&&RESPONSES[action];
  if(!opt||action==='care'&&t.freight)throw Error('La intervención no corresponde a este servicio.');
  sim.afford(opt.price);
  const old=effect(t.baseDelay),after=effect(t.baseDelay,action);
  const crisis=connections(sim,t);
  const saved=crisis.filter(q=>q.extra<=old.delay-after.delay).reduce((n,c)=>n+c.projected,0);
  const protectedCount=action==='care'?t.passengers:0;
  const record={id,action,price:opt.price,minute:Math.floor(s.minute),date:s.date,service:t.service.id,
    number:tripNo(t),title:tripName(sim.cat,s,t),cause:cause(s,t),delay:after.delay,initial:old.delay,saved,protectedCount};
  s.responses[delayKey(t)]=record;
  s.control.unshift(record);
  s.control.length=Math.min(40,s.control.length);
  sim.expense(opt.price,'incidents');
  return record;
}
