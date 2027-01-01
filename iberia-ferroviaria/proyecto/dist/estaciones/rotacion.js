// Rotaciones: qué tren físico hace cada servicio. El que termina en la estación
// se queda en su vía y sale más tarde con otro número, como en la realidad; los
// últimos de la noche duermen allí y abren la mañana. Se decide con el horario
// del día entero, así no cambia según la hora a la que se entre de visita.
import {servesPassengers,canStand,departureAt} from './layout.js';
import {dwellTime} from './replay.js';

const DIA=1440;
const familia=p=>{
  const s=String(p||'').toLowerCase();
  return /av(lo|mi)/.test(s)?'avmi':/oui/.test(s)||/ouigo/.test(s)?'ouioui':/iryo|yair/.test(s)?'yaire':/avant/.test(s)?'avant':/^ave/.test(s)?'ave':
    /cercan|rodal|retard|^c\d|^r\d|^rt\d/.test(s)?'cer':/alvia|intercity|euromed/.test(s)?'ld':'md';
};
// Vuelta mínima y máxima en la estación, en minutos.
const vuelta={cer:[4,70],md:[8,150],ld:[18,200],avant:[12,150],ave:[16,210],avmi:[16,210],ouioui:[20,210],yaire:[20,210]};
// La misma clave que usa el tráfico de la visita.
export const claveDe=src=>{
  const dep=Math.round(src.dep!=null&&Number.isFinite(+src.dep)?+src.dep:+src.arrival);
  return String(src.id)+'@'+(src.day?src.day+'@'+(dep%DIA+DIA)%DIA:dep);
};
const local=r=>!!r.local||familia(r.product)==='cer';
const clase=r=>local(r)?'cer':{md:'md',ld:'ld'}[familia(r.product)]||'av';

// filas: {llegadas, salidas} con las horas ya en minutos del día que se visita
// (la víspera en negativo, mañana por encima de 1440).
export function planDelDia(layout,{llegadas,salidas},previo=null){
  const tramos=[],llegan=[],salen=[],vistos=new Map();
  const apunta=(r,t,esLlegada)=>{
    if(r.freight||/^s(?:253|333)$/i.test(r.model))return;
    const k=claveDe(r);
    if(r.last&&esLlegada)llegan.push({r,k,t});
    else if(r.first&&!esLlegada)salen.push({r,k,t});
    else if(!r.first&&!r.last&&!esLlegada&&!vistos.has(k)){
      vistos.set(k,1);const s=dwellTime(r);tramos.push({claves:[k],a:t-s,b:t,r,corto:true});
    }
  };
  for(const [r,t] of llegadas)apunta(r,t,true);
  for(const [r,t] of salidas)apunta(r,t,false);
  llegan.sort((a,b)=>a.t-b.t);salen.sort((a,b)=>a.t-b.t);
  // Cada salida toma el tren compatible que menos espera; si viene del mismo sitio, mejor.
  const por=new Map();
  for(const l of llegan){const f=familia(l.r.product);if(!por.has(f))por.set(f,[]);por.get(f).push(l)}
  const suelta=(x,esLlegada)=>{const s=dwellTime(x.r);tramos.push(esLlegada?{claves:[x.k],a:x.t,b:x.t+s,r:x.r,corto:true}:{claves:[x.k],a:x.t-s,b:x.t,r:x.r,corto:true})};
  for(const s of salen){
    const f=familia(s.r.product),[min,max]=vuelta[f],L=por.get(f)||[];let mejor=null,nota=Infinity;
    const antes=previo?.get(s.k)?.de;
    for(const l of L){
      if(l.usado)continue;
      if(l.k===antes){mejor=l;break}
      const d=s.t-l.t;if(d<min)break;
      const h=((l.t%DIA)+DIA)%DIA,m=((s.t%DIA)+DIA)%DIA,noche=d<15*60&&d>180&&(h>19*60||h<150)&&m<11.5*60&&m>4*60;
      if(d>max&&!noche)continue;
      const n=d+(l.r.model!==s.r.model?400:0)+(l.r.origin&&l.r.origin!==s.r.destination?noche?240:25:0)+(l.r.line&&s.r.line&&l.r.line!==s.r.line?60:0);
      if(n<nota){nota=n;mejor=l}
    }
    // Un tren de otra serie no se convierte en este.
    if(!mejor||mejor.r.model!==s.r.model)continue;
    mejor.usado=s.usado=true;tramos.push({claves:[mejor.k,s.k],a:mejor.t,b:s.t,r:s.r,llega:mejor,sale:s,noche:s.t-mejor.t>240});
  }
  for(const l of llegan)if(!l.usado)suelta(l,true);
  for(const s of salen)if(!s.usado)suelta(s,false);

  // Reparto de vías para todo el día. Primero lo que pasa deprisa y las vueltas cortas;
  // después las esperas largas, que si no caben se van a cocheras entre medias.
  const vias=layout.tracks.filter(servesPassengers).sort((a,b)=>a.n.localeCompare(b.n,'es',{numeric:true})),ocupa=new Map(vias.map(v=>[v,[]]));
  const libre=(v,a,b)=>!ocupa.get(v).some(q=>a<q[1]&&b>q[0]);
  const caben=new Map();
  const aptas=r=>{
    const c=clase(r),sub=r.station==='st54500'||r.station!=='st54413'&&c==='cer',k=[r.model,familia(r.product),c,sub].join('|');
    if(!caben.has(k)){
      const t=vias.filter(v=>canStand(v,r)&&(layout.id!=='54413'||(v.type==='cer')===sub)),p=t.filter(v=>v.type===c);
      caben.set(k,[p.length?p:t,t]);
    }
    return caben.get(k);
  };
  const plan=new Map(),semilla=k=>{let h=7;for(const c of k)h=(h*31+c.charCodeAt(0))>>>0;return h};
  const pon=(x,fuerza)=>{
    const a=x.a-1.3,b=x.b+1.1,[mejores,todas]=aptas(x.r);if(!todas.length)return true;
    // Lo que ya se decidió la víspera sigue igual al pasar la medianoche.
    const ayer=previo&&x.claves.map(k=>previo.get(k)).find(Boolean),pedida=x.sale?.r.platform??x.llega?.r.platform??x.r.platform??ayer?.via;
    let v=pedida!=null&&todas.find(t=>t.n===String(pedida)&&(libre(t,a,b)||fuerza));
    if(!v){const i=semilla(x.claves.at(-1));for(const L of [mejores,todas]){for(let j=0;!v&&j<L.length;j++){const c=L[(i+j)%L.length];if(libre(c,a,b))v=c}if(v)break}}
    if(!v){if(!fuerza)return false;v=mejores.reduce((m,c)=>{const n=q=>ocupa.get(q).filter(w=>a<w[1]&&b>w[0]).length;return n(c)<n(m)?c:m})}
    ocupa.get(v).push([a,b]);
    for(const k of x.claves)plan.set(k,{via:v.n,nivel:v.level,...(x.llega?{llega:x.a,sale:x.b,noche:x.noche,de:x.llega.k,a:x.sale.k,producto:x.llega.r.product}:{})});
    return true;
  };
  const largo=x=>x.b-x.a;
  const orden=tramos.map(x=>({x,p:(x.sale?.r.platform??x.llega?.r.platform??x.r.platform)!=null?0:x.corto?1:largo(x)<=50?2:x.noche?3:4}))
    .sort((m,n)=>m.p-n.p||(m.p>2?largo(m.x)-largo(n.x):m.x.a-n.x.a));
  const partidos=[];
  for(const {x} of orden)if(!pon(x,false)){if(x.llega)partidos.push(x.llega,x.sale);else partidos.push(x)}
  for(const q of partidos){
    if(q.claves){pon(q,true);continue}
    const s=dwellTime(q.r),es=q.r.last;pon({claves:[q.k],a:es?q.t:q.t-s,b:es?q.t+s:q.t,r:q.r},true);
  }
  return plan;
}

// Reúne la víspera, el día y la mañana siguiente, y guarda el resultado de cada fecha.
export class Rotaciones{
  constructor(layout,getDia){this.layout=layout;this.getDia=getDia;this.dias=new Map()}
  de(fecha,minuto=600){
    if(typeof this.getDia!=='function')return null;
    const f=String(fecha).slice(0,10),base=this.getDia(f,minuto,false),ya=this.dias.get(f);
    if(ya&&ya.base===base)return ya.plan;
    const otro=d=>{const x=new Date(f+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+d);return x.toISOString().slice(0,10)};
    const junta=llegadas=>{
      const campo=llegadas?'arrival':'dep',L=new Map();
      for(const d of [-1,0,1])for(const r of this.getDia(otro(d),d?600:minuto,llegadas)||[]){
        if(r[campo]==null)continue;const t=+r[campo]+d*DIA;
        if(t<-480||t>DIA+720)continue;
        // La misma expedición sale en la tabla de dos días cuando cruza la medianoche.
        const k=claveDe(r)+'|'+Math.round(t);if(!L.has(k))L.set(k,[r,t+(d?0:Number(r.delay)||0)]);
      }
      return [...L.values()];
    };
    let plan=null;
    try{plan=planDelDia(this.layout,{llegadas:junta(true),salidas:junta(false)},ya?.plan||this.dias.get(otro(-1))?.plan)}catch{plan=ya?.plan||null}
    if(this.dias.size>3)this.dias.delete(this.dias.keys().next().value);
    this.dias.delete(f);this.dias.set(f,{base,plan});return plan;
  }
}
