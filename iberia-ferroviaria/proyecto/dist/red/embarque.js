import {addDays,daysBetween} from './catalogo.js';
import {departuresOf,departureNo,runs,timetableFor} from './operaciones.js';
import {canDecide} from './regulacion.js';
import {clock,date,row,notice} from './ui.js';

// Los viajes futuros se consultan por horario. La demanda y la meteorología
// se resuelven cuando el reloj de juego alcanza el día en cuestión.
export function nextDeparture(sim,line,id=''){
  if(!line?.plan?.ok||line.blocked||line.paused)return null;
  const {s}=sim;
  for(let offset=0;offset<=7;offset++){
    const day=offset?addDays(s.date,offset):s.date;
    if(day>'2499-12-31')break;
    if(!runs(day,line.days))continue;
    let first=null;
    for(const back of [false,true]){
      const slots=departuresOf(line,back);
      for(let index=0;index<slots.length;index++){
        const key=line.id+(back?'.v.':'.i.')+index;
        if(id&&key!==id)continue;
        const t=offset?null:sim.byDuty.get(key);
        if(!offset&&!t)continue;
        const start=slots[index],minute=start+(t?.delay||0);
        if(!offset&&minute<s.minute||first&&minute>=first.minute)continue;
        first={day,start,id:key,back,minute,number:departureNo(line,back,index),decision:canDecide(s,t)};
      }
    }
    if(first)return first;
  }
  return null;
}
export function boardingLink(g,line,id=''){
  const t=nextDeparture(g.sim,line,id);
  if(!t)return '';
  const c=timetableFor(line,t.back),when=t.day===g.s.date?'hoy':date(t.day,'short');
  const label=t.decision?'Revisar esta salida':'Avanzar a la salida';
  const suffix=t.minute>=1440?' (+1)':'';
  return row('board-at',t.day+'|'+t.id,label+' · '+when+' '+clock(t.minute)+suffix,
    t.number+' · '+g.cat.name(c[0].id,g.s)+' → '+g.cat.name(c.at(-1).id,g.s),t.decision?'radio':'clock-3','','board-at');
}
export function boardAt(g,value){
  const [day,id]=value.split('|'),sim=g.sim;
  const l=sim.service(id.split('.')[0]);
  const target=nextDeparture(sim,l,id);
  if(!target||target.day!==day){
    g.render();
    notice('La salida ha cambiado. Consulta la siguiente.','info');
    return;
  }
  g.stopFollow();g.stopPlayback();g.setSpeed(0);
  const from=g.s.date;
  const prior=Math.floor(g.s.minute);
  const step=(date,minute)=>{
    const n=daysBetween(g.s.date,date)*1440+minute-g.s.minute;
    if(n>0)sim.advance(n,{haltBrand:true});
    return from<'2027-01-01'&&g.s.date>='2027-01-01';
  };
  // Primero se llega a la hora publicada para no dar por perdida la
  // oportunidad de intervenir. Una salida con demora puede ser a las 24:xx.
  let interrupted=step(day,target.start);
  const t=sim.byDuty.get(id);
  const review=!interrupted&&canDecide(g.s,t);
  if(t&&!review&&!interrupted)interrupted=step(day,t.start+t.delay);
  if(g.s.date!==from||g.s.minute!==prior){g.update(true);g.laterSave()}
  if(interrupted||g.modalName){g.render();return}
  if(!t){g.render();notice('Esta salida ya no está disponible.','warn');return}
  if(review)return g.open('incident-train',id);
  const actual=g.s.date===day?id:id+'.'+day;
  const u=g.traffic.unit(actual);
  if(!u||u.waiting){g.render();notice('Consulta el horario de la línea.','info');return}
  g.open('journey',actual,{focus:false});
  return g.do('follow',actual);
}
