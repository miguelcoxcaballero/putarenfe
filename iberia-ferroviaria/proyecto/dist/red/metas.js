// Las metas se pueden lograr con una red distinta a la inicial. Se compara
// el servicio en explotación, no el nombre de la línea elegida por el jugador.
import {STOCK} from './material.js';
import {num,short} from './ui.js';

const premios={today:80,history:140,pajares:120,brand:60,basque:180,empty:125,free:0};
const destino=(sim,s)=>s.stations.map(id=>{
  const n=sim.cat.node(id,sim.s);
  return n?.kind==='city'?id:n?.city||id;
});
const cumple=(nombre,hecha,accion,id='')=>({nombre,hecha:!!hecha,accion,id});
export function meta(sim){
  const {s}=sim,id=s.scenario;
  if(s.completed)return s.completed;
  const activas=sim.ops.list.filter(r=>r.plan?.ok&&!r.paused&&!r.blocked&&!STOCK[r.model]?.freight);
  const viajando=activas.map(r=>({...r,ciudades:destino(sim,r)}));
  const hay=(...ids)=>viajando.filter(r=>ids.every(k=>r.ciudades.includes(k)));
  const obras=sim.public;
  const abierto=k=>obras.some(r=>r.id===k&&r.done),nuevas=activas.filter(r=>!r.original);
  // Abrir la línea no basta. Tiene que llevar viajeros, contados en los
  // balances del último año y en el mes en curso.
  const viajeros=(lineas,total)=>{
    const meses=[s.month,...s.reports.slice(0,12)];
    const n=lineas.reduce((n,r)=>n+meses.reduce((m,q)=>m+(q.byLine?.[r.id]?.riders||0),0),0);
    return cumple('Llevar a '+num(total)+' viajeros en esas líneas'+(n<total?' · '+short(n):''),n>=total,'lines');
  };
  const tareas=[];
  let propuesta='';
  switch(id){
    case 'today':
      tareas.push(cumple('Abrir tres líneas de viajeros'+(nuevas.length<3?' · '+nuevas.length+' de 3':''),nuevas.length>=3,'new-line'),
        cumple('Asumir una estación y mejorarla',s.goals.station,'stations'),
        cumple('Empezar una obra en la red',s.goals.route,'build'),
        cumple('Cerrar tres meses seguidos con beneficio',s.goals.profit,'finances'));
      break;
    case 'history':
      propuesta='mad,vll,bur';
      tareas.push(cumple('Abrir un servicio rápido a Burgos',s.date>='2022-07-21'&&hay('bur').some(r=>STOCK[r.model].speed>=200),'propose-route',propuesta),
        cumple('Ofrecer 5 trenes entre León y Oviedo por sentido',hay('leo','ovi').reduce((n,r)=>n+r.count,0)>=5,'lines'),
        viajeros(viajando.filter(r=>r.ciudades.includes('bur')||r.ciudades.includes('leo')&&r.ciudades.includes('ovi')),350000));
      break;
    case 'pajares':{
      propuesta='leo,ovi';
      const n=hay('leo','ovi').reduce((n,r)=>n+r.count,0);
      tareas.push(cumple('Inaugurar la variante',abierto('pajares'),'project','pajares'),
        cumple('Llegar a 6 trenes por sentido · '+n+' actuales',n>=6,'propose-route',propuesta),
        viajeros(hay('leo','ovi'),300000));
      break;
    }
    case 'brand':
      propuesta='bcn,zar';
      tareas.push(cumple('Entrar en 2027',sim.late,'calendar'),
        cumple('Estrenar una línea después del cambio de imagen',nuevas.some(r=>r.started>='2027-01-01'),'propose-route',propuesta),
        viajeros(nuevas.filter(r=>r.started>='2027-01-01'),200000));
      break;
    case 'basque':{
      propuesta='bil,vit,don';
      const v=['vit','bil','don'],enlaces=v.map(a=>v.filter(b=>a!==b&&hay(a,b).length));
      tareas.push(cumple('Poner en servicio la Y vasca',abierto('basque'),'project','basque'),
        cumple('Conectar Bilbao, Vitoria y Donostia entre sí',enlaces.every(e=>e.length),'propose-route',propuesta),
        viajeros(viajando.filter(r=>v.filter(k=>r.ciudades.includes(k)).length>1),400000));
      break;
    }
    case 'empty':
      tareas.push(cumple('Abrir una primera línea',activas.length,'new-line'),
        cumple(short(s.all.riders)+' de '+num(1000000)+' viajeros',s.all.riders>=1000000,'lines'));
      break;
  }
  return {id,nombre:sim.aim.name,tareas,propuesta,premio:premios[id]||0,
    final:!!tareas.length&&tareas.every(t=>t.hecha),progreso:tareas.length?tareas.filter(t=>t.hecha).length/tareas.length:0};
}
