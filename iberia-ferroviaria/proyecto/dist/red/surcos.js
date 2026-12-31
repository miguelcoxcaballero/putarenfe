// Reparto de vías. En las estaciones de alta velocidad cada tren ocupa un andén
// unos minutos. Se asigna por canon ofrecido: primero quien más paga. Quien no
// encuentra hueco espera fuera (tus trenes) o se busca otra hora (los rivales).
import {departuresOf,timetableFor,runs} from './horas.js';
import {STOCK} from './material.js';
import {MARCAS,HITOS} from './rivales.js';
import {clamp} from './geo.js';
import {publish} from './diario.js';
import {num,clock} from './ui.js';
import {sorteo} from '../complementos/estacion-viva/modelo.js';

export const CANON=600;             // euros por tren que ya incluye el peaje de todos
export const TOPE_CANON=9000;
const ESPERA=30,HOLGURA=2,TOPE_EXTRA=36;
export const inicial=()=>({extra:[],subasta:null,historia:[],siguiente:1,calma:0});
export function revisa(s,check){
  const q=s.surcos;if(q===undefined)return;
  const fin=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
  check(q&&typeof q==='object'&&Array.isArray(q.extra)&&q.extra.length<=60&&Array.isArray(q.historia)&&q.historia.length<=60);
  for(const x of q.extra)check(fin(x.base,0,2000)&&fin(x.mueve,-1200,1200)&&fin(x.puja,0,60000)&&fin(x.n,0,1e6)&&/^\d{4}-\d\d-\d\d$/.test(x.desde));
  for(const l of s.services)check(l.canon===undefined||fin(l.canon,0,TOPE_CANON));
}
const pujaRival=(s,r)=>{
  if(r.puja!==undefined)return r.puja;
  const punta=r.dep>=390&&r.dep<=560||r.dep>=990&&r.dep<=1170;
  return Math.round((250+1700*sorteo(s.seed,r.id,'puja'))*(punta?1.35:1)/50)*50;
};
// Minutos que un tren retiene la vía según empiece, acabe o solo pare.
const ocupa=(tipo,llega,sale)=>tipo==='origen'?[sale-18,sale+1]:tipo==='final'?[llega-1,llega+14]:[llega-1,Math.max(sale,llega+2)+1];
const deAltaVelocidad=m=>m&&!m.freight&&(m.gauge==='std'||m.gauge==='variable');

function propios(sim,iso){
  const lista=[],{vias}=sim.cat.rivals;
  for(const l of sim.ops.list){
    if(l.paused||l.blocked||!l.stats||!runs(iso,l.days)||!deAltaVelocidad(STOCK[l.model]))continue;
    if(!l.plan.stops.some(q=>vias[q.id]))continue;
    for(const back of [false,true]){
      const horas=timetableFor(l,back),n=horas.length-1;
      const paradas=horas.flatMap((q,i)=>vias[q.id]?[{id:q.id,tramo:ocupa(i===0?'origen':i===n?'final':'paso',q.arrival,q.departure)}]:[]);
      if(paradas.length)for(const [i,t] of departuresOf(l,back).entries())
        lista.push({id:l.id+(back?'.v.':'.i.')+i,linea:l,back,index:i,quien:'propio',sale:t,puja:CANON+(l.canon||0),
          paradas:paradas.map(p=>({id:p.id,a:p.tramo[0]+t,b:p.tramo[1]+t}))});
    }
  }
  return lista;
}
function ajenos(sim,iso){
  const {vias}=sim.cat.rivals,L=[];
  for(const row of sim.cat.rivals.activos(iso,sim.s.surcos.extra)){
    const c=row.calls,n=c.length-4,paradas=[];
    for(let i=0;i<c.length;i+=4){
      const id=row.ids[i/4];if(!vias[id])continue;
      const [a,b]=ocupa(i===0?'origen':i===n?'final':'paso',c[i+1],c[i+2]);paradas.push({id,a,b});
    }
    L.push({id:row.id,row,quien:row.rival,sale:row.dep,puja:pujaRival(sim.s,row),paradas});
  }
  return L;
}
const CAMBIOS=[0,...Array.from({length:9},(_,i)=>[(i+1)*5,-(i+1)*5]).flat()];
const ESPERAS=Array.from({length:ESPERA/3+1},(_,i)=>i*3);
export function reparte(sim,iso){
  const s=sim.s,{vias}=sim.cat.rivals;
  const trenes=[...propios(sim,iso),...ajenos(sim,iso)].sort((a,b)=>b.puja-a.puja||(b.quien==='propio')-(a.quien==='propio')||a.sale-b.sale);
  const libro=Object.fromEntries(Object.entries(vias).map(([k,v])=>[k,v.map(()=>[])]));
  const hueco=(id,a,b)=>libro[id].findIndex(q=>!q.some(z=>a<z.b+HOLGURA&&b>z.a-HOLGURA));
  const waits=new Map(),filas=[],caidos=[];
  for(const t of trenes){
    let hecho=false,culpa=null;
    for(const d of t.quien==='propio'?ESPERAS:CAMBIOS){
      const sitios=t.paradas.map(p=>hueco(p.id,p.a+d,p.b+d));
      const falla=sitios.indexOf(-1);
      if(falla>=0){culpa??=t.paradas[falla].id;continue}
      t.d=d;t.via={};
      t.paradas.forEach((p,i)=>{libro[p.id][sitios[i]].push({a:p.a+d,b:p.b+d,t});t.via[p.id]=vias[p.id][sitios[i]]});
      hecho=true;break;
    }
    if(t.quien==='propio'){
      if(!hecho)t.d=ESPERA;
      if(culpa)waits.set(t.id,{min:Math.max(6,t.d),station:culpa});
    }else if(hecho)filas.push(t.d?sim.cat.rivals.mueve(t.row,t.d,{via:t.via}):{...t.row,via:t.via});
    if(!hecho)caidos.push({t,culpa});
    t.culpa=culpa;
  }
  // El rival que se quedó con tu hora sale delante: tu tren espera a que despeje.
  for(const x of s.surcos.extra)for(const t of trenes){
    if(t.quien!=='propio'||t.linea.id!==x.linea||t.puja>=x.puja)continue;
    const p=t.paradas.find(p=>p.id===x.estacion);
    if(p&&Math.abs(p.b-1-x.hora)<9&&!waits.has(t.id)){t.d=Math.max(t.d,7);waits.set(t.id,{min:t.d,station:x.estacion})}
  }
  const byTrain=new Map(trenes.map(t=>[t.id,t]));
  return {iso,libro,trenes,byTrain,waits,filas:filas.sort((a,b)=>a.dep-b.dep),caidos};
}
export function delDia(sim,iso){
  const s=sim.s,wd=new Date(iso+'T12:00Z').getUTCDay();
  const n=sim.cat.rivals.rows.reduce((k,r)=>k+(r.desde<=iso),0);
  const k=[sim.planVer,wd,n,s.surcos.extra.map(x=>x.n).join('.')].join('/');
  sim.repartos??=new Map();
  let q=sim.repartos.get(k);
  if(!q){if(sim.repartos.size>16)sim.repartos.clear();sim.repartos.set(k,q=reparte(sim,iso))}
  return q;
}
export const costeCanon=l=>(l.canon||0)*(l.stats?.trips||0)*30.4/1e6;
// Un rival mira tu línea más rentable y pide su mejor hora.
function objetivo(sim){
  const {s,cat}=sim,C=[];
  for(const l of sim.ops.list){
    if(l.paused||l.blocked||l.freight||!l.stats||!deAltaVelocidad(STOCK[l.model])||l.stats.profit<=0)continue;
    const ids=l.plan.stops.map(q=>q.id),ciudad=id=>cat.places[id]?.city||id,ciudades=ids.map(ciudad);
    for(const r of cat.rivals.rows){
      if(r.desde>s.date)continue;
      const a=ciudades.indexOf(ciudad(r.ids[0])),b=ciudades.indexOf(ciudad(r.ids.at(-1)));
      if(a<0||b<0||a===b)continue;
      C.push({l,r,back:a>b,a,valor:l.stats.profit*(.4+l.stats.occupancy)*(r.ids.length<4?1.1:1)});
    }
  }
  if(!C.length)return null;
  const max=Math.max(...C.map(q=>q.valor)),buenas=C.filter(q=>q.valor>max*.55);
  const q=buenas[Math.floor(sorteo(s.seed,s.date,'objetivo')*buenas.length)];
  const horas=timetableFor(q.l,q.back),stop=q.l.plan.stops[q.a].id,h=horas.find(z=>z.id===stop);
  if(!h)return null;
  const salidas=departuresOf(q.l,q.back).map(t=>t+h.departure).filter(t=>t>360&&t<1290);
  const libres=salidas.filter(t=>!s.surcos.extra.some(x=>x.base===q.r.base&&Math.abs(q.r.dep+x.mueve-t)<25));
  if(!libres.length)return null;
  const punta=libres.filter(t=>t<570||t>960),L=punta.length?punta:libres;
  return {...q,estacion:stop,hora:L[Math.floor(sorteo(s.seed,s.date,'hora')*L.length)]};
}
function abre(sim,x){
  const s=sim.s;s.surcos.extra.push(x);sim.cat.rivals.cargas.clear();
}
const guarda=(s,texto,quien)=>{s.surcos.historia.unshift({fecha:s.date,texto,quien});s.surcos.historia.length=Math.min(24,s.surcos.historia.length)};
export function mesSurcos(sim){
  const s=sim.s,q=s.surcos;
  if(!sim.cat.rivals)return;
  let cambia=false;
  if(q.subasta){cede(sim,true);cambia=true}
  if(q.extra.length&&sorteo(s.seed,s.date,'retira')<.07){
    const x=q.extra.shift(),r=sim.cat.rivals.rows[x.base];cambia=true;
    if(r)guarda(s,MARCAS[r.rival].nombre+' retira un tren de las '+clock(r.dep+x.mueve)+' por falta de viajeros.',r.rival);
  }
  if(q.calma>0){q.calma--;return cambia}
  const p={easy:.28,hard:.62}[s.difficulty]??.42;
  if(sorteo(s.seed,s.date,'subasta')>p||q.extra.length>=TOPE_EXTRA)return cambia;
  const o=objetivo(sim);if(!o)return cambia;
  const marca=MARCAS[o.r.rival],mueve=Math.round(o.hora-6-o.r.dep);
  const oferta=Math.min(TOPE_CANON,Math.round((CANON+(o.l.canon||0)+350+1500*sorteo(s.seed,s.date,'oferta')*(s.difficulty==='hard'?1.4:1))/50)*50);
  q.subasta={n:q.siguiente++,rival:o.r.rival,base:o.r.base,mueve,linea:o.l.id,estacion:o.estacion,hora:Math.round(o.hora),oferta,fecha:s.date};
  const sitio=sim.cat.name(o.estacion,s);
  const story=publish(s,{title:marca.nombre+' puja por tu andén de las '+clock(o.hora)+' en '+sitio,section:'Economía',topic:'Competencia',weight:2,place:sitio,
    lead:'La compañía ofrece '+num(oferta)+' euros por tren para salir a la misma hora que '+o.l.name+'.',image:'rescate/evento-auditoria',
    paragraphs:['Quien más paga elige andén. Si ten fe iguala la oferta, conserva la hora y el rival busca otro hueco. Si no contesta antes del cierre de mes, '+marca.nombre+' pondrá el tren.',
      'Cuando no quedan vías libres, los trenes que han ofrecido menos esperan en la señal de entrada.'],
    link:{type:'slots',id:o.estacion,caption:'Ver el reparto de vías'}});
  sim.emit('bid',{...q.subasta,marca:marca.nombre,sitio},story);
  return cambia;
}
export function iguala(sim){
  const s=sim.s,b=s.surcos.subasta;if(!b)throw Error('La puja ya se ha resuelto.');
  const l=s.services.find(l=>l.id===b.linea);
  if(!l)throw Error('Esa línea ya no circula.');
  l.canon=Math.min(TOPE_CANON,Math.max(l.canon||0,b.oferta-CANON+50));
  s.surcos.subasta=null;s.surcos.calma=2;
  guarda(s,'Igualas la oferta de '+MARCAS[b.rival].nombre+' para la salida de las '+clock(b.hora)+'.','propio');
  sim.changed();return l;
}
export function cede(sim,plazo=false){
  const s=sim.s,b=s.surcos.subasta;if(!b)return;
  s.surcos.subasta=null;
  abre(sim,{n:b.n,base:b.base,mueve:b.mueve,puja:b.oferta,desde:s.date,linea:b.linea,estacion:b.estacion,hora:b.hora});
  guarda(s,MARCAS[b.rival].nombre+' estrena un tren a las '+clock(b.hora)+(plazo?'. No respondiste a su puja.':'. Le cediste la hora.'),b.rival);
  if(!plazo)sim.changed();
}
export function fijaCanon(sim,id,valor){
  const l=sim.s.services.find(l=>l.id===id);
  if(!l||!Number.isFinite(valor))throw Error('Canon no válido.');
  l.canon=clamp(Math.round(valor/50)*50,0,TOPE_CANON);if(!l.canon)delete l.canon;
  sim.changed();return l.canon||0;
}
export function hitoRival(sim){
  const s=sim.s,h=HITOS[s.date];if(!h)return;
  const story=publish(s,{key:'rival-'+s.date,title:h[1],lead:h[2],section:'Economía',topic:'Competencia',weight:3,image:'rescate/evento-auditoria',
    paragraphs:['Sus trenes ya aparecen en el mapa y en los paneles de las estaciones. Parte de los viajeros elegirá su billete, aunque la competencia también anima a viajar a quien antes no lo hacía.',
      'Las vías de cada estación se reparten entre todos. En las horas punta tiene preferencia quien ofrece un canon más alto.'],
    link:{type:'rivals',caption:'Ver la competencia'}});
  if(story)sim.emit('rival',h,story);
}
