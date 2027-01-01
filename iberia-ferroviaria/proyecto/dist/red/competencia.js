// Competencia: reparto de vías por estación, pujas y cuota de cada operador.
import {mapita} from './ventanas.js';
import {MARCAS} from './rivales.js';
import {CANON,TOPE_CANON,costeCanon} from './surcos.js';
import {journeyPaths} from './circulacion.js';
import {brandLogo} from '../brands.js';
import {coordinates} from './geo.js';
import {$,esc,btn,ib,icon,blurb,sub,row,pair,empty,options,clock,num,money,pct,date,color,notice,prosa} from './ui.js';

const tinte=(g,t)=>t.quien==='propio'?'var(--propio)':MARCAS[t.quien].color;
const nombre=t=>t.quien==='propio'?'ten fe':MARCAS[t.quien].nombre;
const INICIO=300,FIN=1500,PX=1.35;
export const compite=(cat,id)=>!!cat.rivals?.vias[id];
// La estación con más pelea del día: menos minutos libres por vía.
function reñida(g){
  const q=g.sim.slots;if(!q)return null;
  const uso=id=>q.libro[id].reduce((n,v)=>n+v.reduce((a,z)=>a+z.b-z.a,0),0)/q.libro[id].length;
  return Object.keys(q.libro).sort((a,b)=>uso(b)-uso(a))[0];
}
const paradas=(g)=>Object.keys(g.cat.rivals.vias).map(id=>[id,g.cat.name(id,g.s)]).sort((a,b)=>a[1].localeCompare(b[1],'es'));
function cuadro(g,id,elegido){
  const {libro}=g.sim.slots,vias=g.cat.rivals.vias[id],ancho=(FIN-INICIO)*PX;
  const x=t=>((t-INICIO)*PX).toFixed(1);
  const horas=Array.from({length:20},(_,i)=>i+5).map(h=>`<time style="left:${x(h*60)}px">${h%24}</time>`).join('');
  const filas=vias.map((v,i)=>`<div class="via"><b>${esc(v)}</b><span style="width:${ancho}px">${libro[id][i].filter(z=>z.b>INICIO&&z.a<FIN).map(({a,b,t})=>
    `<button type="button" data-do="slot-pick" data-id="${esc(t.id)}" data-key="${esc(t.id)}" class="${t.id===elegido?'elegido':''}" aria-label="${esc(nombre(t)+', vía '+v+', de '+clock(a)+' a '+clock(b))}" style="left:${x(Math.max(INICIO,a))}px;width:${Math.max(4,(b-a)*PX-1.5).toFixed(1)}px;--c:${tinte(g,t)}"></button>`).join('')}</span></div>`).join('');
  return `<div class="cuadro-vias" data-key="cuadro-${esc(id)}"><div class="via horas"><b></b><span style="width:${ancho}px">${horas}</span></div>${filas}
    <i id="ahora-vias" style="left:${(+x(g.s.minute)+34).toFixed(1)}px"></i></div>`;
}
const leyenda=(g,id)=>{
  const n={propio:0,iryo:0,ouigo:0};
  for(const v of g.sim.slots.libro[id])for(const z of v)n[z.t.quien]++;
  return `<div class="leyenda-vias">${Object.entries(n).map(([k,c])=>`<span><i style="background:${k==='propio'?'var(--propio)':MARCAS[k].color}"></i>${k==='propio'?'ten fe':MARCAS[k].nombre} <b>${num(c)}</b></span>`).join('')}</div>`;
};
function subasta(g){
  const b=g.s.surcos.subasta;if(!b)return '';
  const l=g.sim.service(b.linea);if(!l)return '';
  const extra=Math.max(l.canon||0,b.oferta-CANON+50)-(l.canon||0);
  return `<section class="puja" style="--c:${MARCAS[b.rival].color}"><small>Puja abierta hasta fin de mes</small>
    <h3>${MARCAS[b.rival].nombre} quiere salir a las ${clock(b.hora)} de ${esc(g.cat.name(b.estacion,g.s))}</h3>
    <p>Ofrece ${num(b.oferta)} € por tren, a la misma hora que tu línea ${esc(l.name)}. Tú pagas ${num(CANON+(l.canon||0))} €. Si le cedes el sitio, su tren saldrá delante del tuyo.</p>
    <div class="actions even">${btn('bid-yield','Ceder la hora','x')}${btn('bid-match','Igualar por '+money(extra*(l.stats?.trips||0)*30.4/1e6)+' al mes','check','','primary')}</div></section>`;
}
function ficha(g,id){
  const t=g.sim.slots.byTrain.get(id);if(!t)return '';
  const l=t.linea,r=t.row;
  const titulo=l?l.name:MARCAS[t.quien].nombre+' '+r.number;
  const que=l?(t.d?'Espera '+t.d+' min para entrar':'Sale a su hora'):g.cat.name(r.from.id,g.s)+' – '+g.cat.name(r.to.id,g.s)+(t.d?' · movido '+(t.d>0?'+':'')+t.d+' min':'');
  return `<div class="tren-via" style="--c:${tinte(g,t)}"><div><b>${esc(titulo)}</b><small>${esc(prosa(que))}</small></div><strong>${num(t.puja)} €<small>por tren</small></strong>
    ${btn('trip','Ver tren','train-front',t.id,'tiny')}</div>`;
}
const canon=(g,l)=>{
  const v=l.canon||0,q=g.sim.slots,esperan=q?[...q.waits.keys()].filter(k=>k.startsWith(l.id+'.')).length:0;
  return `<div class="canon" data-key="canon-${esc(l.id)}"><label for="canon-${esc(l.id)}"><b>${esc(l.name)}</b><output id="out-${esc(l.id)}">${num(CANON+v)} €</output></label>
    <input type="range" id="canon-${esc(l.id)}" data-canon="${esc(l.id)}" min="0" max="${Math.min(TOPE_CANON,5000)}" step="50" value="${Math.min(v,5000)}">
    <small><span id="cost-${esc(l.id)}">${v?money(costeCanon(l))+' más al mes':'Canon básico'}</span><span class="${esperan?'warn':'positive'}">${esperan?num(esperan)+(esperan===1?' tren espera vía':' trenes esperan vía'):'Todos con vía'}</span></small></div>`;
};
function slots(g,p){
  if(!g.sim.slots)return {title:'Andenes',content:empty('Sin datos de competencia','Vuelve a abrir la partida para descargar los horarios.','triangle-alert')};
  const id=compite(g.cat,p.id)?p.id:p.id=g.s.surcos.subasta?.estacion||reñida(g);
  const lineas=g.sim.ops.list.filter(l=>!l.paused&&!l.blocked&&l.plan.ok&&!l.freight&&[...g.sim.slots.byTrain.values()].some(t=>t.linea?.id===l.id&&t.via?.[id]||t.linea?.id===l.id&&t.culpa===id));
  return {title:'Andenes',cover:true,focus:{ids:[id]},fit:()=>g.atlas.focusNode(g.cat.node(id,g.s)),content:`<div class="stack">
    ${subasta(g)}
    <label class="elige-estacion"><span>Vías de alta velocidad en</span><select data-slots="station" id="slots-station">${options(paradas(g),id)}</select></label>
    ${cuadro(g,id,p.tren)}
    ${leyenda(g,id)}
    ${p.tren?ficha(g,p.tren):'<p class="smallprint">Toca un bloque para ver qué tren ocupa la vía y cuánto paga.</p>'}
    ${lineas.length?`<div>${sub('Tu canon por tren')}<p class="smallprint">Quien más paga elige vía. Súbelo en las líneas que no puedan esperar.</p>${lineas.map(l=>canon(g,l)).join('')}</div>`:
      blurb('Ninguna de tus líneas de alta velocidad usa esta estación.','train-front')}
    </div>`,footer:btn('rivals','Ver la competencia','users','','wide'),after:coloca};
}
// Cuota estimada por relación: tus líneas frente a cada rival.
function cuotas(g){
  const m=g.cat.rivals.carga(g.s),tuyo=g.sim.ops.byOd,L=[];
  for(const [k,peso] of m){
    const mio=tuyo.get(k)||0,[a,b]=k.split('|');
    const partes=Object.entries(m.marcas).map(([op,q])=>[op,q.get(k)?.peso||0]),total=mio+peso;
    const trenes=Object.values(m.marcas).reduce((n,q)=>n+(q.get(k)?.trenes||0),0);
    L.push({k,nombre:g.cat.name(a,g.s)+' – '+g.cat.name(b,g.s),mio:mio/total,partes:partes.map(([op,v])=>[op,v/total]),orden:trenes*(mio?3:1)});
  }
  return L.sort((a,b)=>b.orden-a.orden);
}
const rutasDe=(g,filas)=>{
  const vistos=new Set(),r=[];
  for(const f of filas){const k=[f.from.id,f.to.id].sort().join();if(!vistos.has(k)){vistos.add(k);r.push(...journeyPaths(g.cat,f))}}
  return r;
};
function rivals(g,p){
  const q=g.sim.slots;if(!q)return slots(g,p);
  const marcas=Object.values(MARCAS).map(m=>({m,filas:q.filas.filter(r=>r.rival===m.id)}));
  const vivas=marcas.filter(x=>x.filas.length),ver=p.id;
  const grupos=vivas.filter(x=>!ver||x.m.id===ver).map(x=>{
    const vistos=new Set(),paths=[];
    for(const r of x.filas){const k=[r.from.id,r.to.id].sort().join();if(vistos.has(k))continue;vistos.add(k);paths.push(...journeyPaths(g.cat,r))}
    return {main:x.m.id===ver||vivas.length<2,color:x.m.color,paths};
  });
  const puntos=grupos.flatMap(x=>x.paths.flat());
  return {title:'Competencia',cover:true,focus:{paths:grupos,ids:[]},fit:()=>puntos.length&&g.atlas.fit(puntos,{maxScale:8}),content:`<div class="stack">
    ${subasta(g)}
    ${vivas.length?`<div class="marcas">${vivas.map(({m,filas})=>`<button type="button" data-do="rival-pick" data-id="${m.id}" aria-pressed="${ver===m.id}" style="--c:${m.color}">${mapita(rutasDe(g,filas),{color:m.color})}${brandLogo(m.nombre,{decorative:true})}
      <b>${num(filas.length)} trenes hoy</b><small>${num(filas.length*m.plazas)} plazas</small></button>`).join('')}</div>`:
      empty('Todavía viajas en solitario','Los primeros rivales llegarán en los próximos meses.','train-front')}
    <div class="mitades">${vivas.length?`<div>${sub('Reparto de viajeros')}${cuotas(g).slice(0,p.todo?40:8).map(c=>`<div class="cuota"><div><b>${esc(prosa(c.nombre))}</b><span>${c.mio?'ten fe '+pct(c.mio):'Sin trenes tuyos'}</span></div>
      <i>${c.mio?`<u style="width:${c.mio*100}%;background:var(--propio)"></u>`:''}${c.partes.filter(q=>q[1]).map(([op,v])=>`<u style="width:${v*100}%;background:${MARCAS[op].color}"></u>`).join('')}</i></div>`).join('')}
      ${p.todo?'':btn('rivals-all','Ver todas las relaciones','chevron-down','','wide')}</div>`:''}
    ${vivas.length?`<div>${sub('Próximas salidas')}${q.filas.filter(r=>r.dep>=g.s.minute&&(!ver||r.rival===ver)).slice(0,7).map(r=>`<button type="button" class="row" data-do="trip" data-id="${esc(r.id)}"><i class="line-chip" style="--ink-line:${MARCAS[r.rival].color}">${clock(r.dep)}</i>
      <span><b>${esc(g.cat.name(r.from.id,g.s))} - ${esc(g.cat.name(r.to.id,g.s))}</b><small>${esc(r.product+' '+r.number)}</small></span>${icon('chevron-right',17)}</button>`).join('')||'<p class="smallprint">No quedan salidas hoy.</p>'}</div>`:''}</div>
    ${g.s.surcos.historia.length?`<div>${sub('Últimos movimientos')}${g.s.surcos.historia.slice(0,6).map(h=>`<div class="nota-rival"><small>${date(h.fecha,'short')}</small><p>${esc(h.texto)}</p></div>`).join('')}</div>`:''}
    <p class="smallprint">Horarios reales de sus equivalentes en una semana de marzo de 2027. Las cuotas y las pujas son de la partida.</p></div>`,
    footer:btn('slots','Ver el reparto de andenes','layers-3','','wide')};
}
// Aviso y acceso desde la ficha de una línea.
export function enLinea(g,l){
  const q=g.sim.slots;if(!q||l.freight||l.paused||l.blocked)return '';
  const mios=q.trenes.filter(t=>t.linea?.id===l.id);if(!mios.length)return '';
  const e=mios.filter(t=>q.waits.has(t.id)),donde=e[0]&&q.waits.get(e[0].id).station;
  return `<div>${sub('Andenes y competencia')}${row('slots',donde||mios[0].paradas[0].id,e.length?num(e.length)+(e.length===1?' tren espera':' trenes esperan')+' vía en '+g.cat.name(donde,g.s):'Todos los trenes tienen vía',
    'Canon de '+num(CANON+(l.canon||0))+' € por tren'+(l.stats.lost>0?' · '+num(l.stats.lost)+' viajeros eligen a la competencia':''),e.length?'triangle-alert':'layers-3')}</div>`;
}
export function input(g,el,value,finished){
  if(el.dataset.slots){if(finished){g.page.id=value;g.page.tren=null;g.render(false)}return true}
  const id=el.dataset.canon;if(!id)return;
  const l=g.sim.service(id);if(!l)return true;
  if(finished){g.sim.setCanon(id,+value);g.changed();return true}
  $('#out-'+id).textContent=num(CANON+ +value)+' €';
  $('#cost-'+id).textContent=+value?money(+value*(l.stats?.trips||0)*30.4/1e6)+' más al mes':'Canon básico';
  return true;
}
export function tick(g,newDay,plans){
  if(g.page.kind==='slots'){
    if(newDay||plans){if(!document.activeElement?.matches('[data-canon]'))g.render();return}
    const n=$('#ahora-vias');if(n)n.style.left=((g.s.minute-INICIO)*PX+34).toFixed(1)+'px';
  }
  if(g.page.kind==='rivals'&&newDay)g.render();
}
// Al abrir, el cuadro se coloca en la hora de la partida y luego respeta tu posición.
function coloca(g,p){
  const c=$('.cuadro-vias');if(!c)return;
  c.scrollLeft=p.x??Math.max(0,(g.s.minute-INICIO)*PX-110);
  c.onscroll=()=>{p.x=c.scrollLeft};
}
export const panels={slots,rivals};
export const actions={
  slots:(g,id)=>g.open('slots',id||''),
  rivals:(g,id)=>g.open('rivals',id||''),
  'slot-pick':(g,id)=>{g.page.tren=g.page.tren===id?null:id;g.render()},
  'rival-pick':(g,id)=>{g.page.id=g.page.id===id?'':id;g.render()},
  'rivals-all':g=>{g.page.todo=true;g.render()},
  'bid-match':g=>{g.sim.matchBid();g.changed();notice('Conservas tu andén. El rival buscará otra hora.','ok')},
  'bid-yield':g=>{g.sim.yieldBid();g.changed();notice('Le has cedido la hora. Su tren ya sale en los paneles.','info')}
};
