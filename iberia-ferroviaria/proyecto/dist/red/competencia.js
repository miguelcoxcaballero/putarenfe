// Competencia: reparto de vías por estación, pujas y cuota de cada operador.
import {mapita} from './ventanas.js';
import {obj,vacio} from './piezas.js';
import {salidas,anden} from './pantalla.js';
import {board,journeyPaths} from './circulacion.js';
import {tren,boton,hojas,corto} from './dibujos-obra.js';
import {clamp} from './geo.js';
import {MARCAS} from './rivales.js';
import {CANON,TOPE_CANON,costeCanon} from './surcos.js';
import {brandLogo} from '../brands.js';
import {$,esc,icon,sub,row,clock,num,money,pct,notice,prosa} from './ui.js';

const nombre=t=>t.quien==='propio'?'ten fe':MARCAS[t.quien].nombre;
const INICIO=300,FIN=1500,TOPE=Math.min(TOPE_CANON,5000);
const COLOR={propio:'#8f1a78',iryo:MARCAS.iryo.color,ouigo:MARCAS.ouigo.color};
// El esquema enseña las horas que caben. Las flechas pasan a las siguientes.
const tramo=()=>innerWidth<700?100:innerWidth<1500?240:330;
const desde=g=>g.page.desde=clamp(g.page.desde??Math.floor((g.s.minute-45)/30)*30,INICIO,FIN-tramo());
const marca=k=>brandLogo(k==='propio'?'Tenfe':MARCAS[k].nombre,{decorative:true});
export const compite=(cat,id)=>!!cat.rivals?.vias[id];
// La estación con más pelea del día: menos minutos libres por vía.
function reñida(g){
  const q=g.sim.slots;if(!q)return null;
  const uso=id=>q.libro[id].reduce((n,v)=>n+v.reduce((a,z)=>a+z.b-z.a,0),0)/q.libro[id].length;
  return Object.keys(q.libro).sort((a,b)=>uso(b)-uso(a))[0];
}
const paradas=(g)=>Object.keys(g.cat.rivals.vias).map(id=>[id,g.cat.name(id,g.s)]).filter(q=>!/^st\d/.test(q[1])).sort((a,b)=>a[1].localeCompare(b[1],'es'));
// Estación elegida, con el mismo control que Horarios. Al tocarla se abre la lista entera con los trenes de hoy.
const estacion=(g,id,abierta)=>`<div class="sv-elige"><button type="button" class="sv-estacion" id="slots-station" data-do="slot-elige" aria-expanded="${!!abierta}" title="Cambiar de estación"><small>Estación</small><b>${esc(corto(g.cat.name(id,g.s)))}</b>${icon('pencil',16)}</button>${abierta?`<div class="sv-lista">${paradas(g).map(([k,n])=>`<button type="button" data-do="slot-estacion" data-id="${esc(k)}" aria-pressed="${k===id}"><b>${esc(corto(n))}</b><span>${num(g.sim.slots.libro[k]?.flat().length||0)}</span></button>`).join('')}</div>`:''}</div>`;
// Abanico de agujas: dos vías de entrada que se abren a todos los andenes.
function abanico(n){
  const y=i=>(i+.5)/n*100,m=(n-1)/2;
  return `<svg class="sv-agujas" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${Array.from({length:n},(_,i)=>{const abajo=i>m,o=abajo?y(Math.ceil(m)):y(Math.floor(m)),d=Math.abs(i-m)/(m||1);return `<path d="M0 ${o.toFixed(2)}H${(14+(1-d)*26).toFixed(1)}L${(50+(1-d)*26).toFixed(1)} ${y(i).toFixed(2)}H100" vector-effect="non-scaling-stroke"/>`}).join('')}</svg>`;
}
function cuadro(g,id,elegido){
  const {libro,waits}=g.sim.slots,vias=g.cat.rivals.vias[id],t0=desde(g),n=tramo(),t1=t0+n,x=t=>((t-t0)/n*100).toFixed(2),horas=[],now=g.s.minute;
  for(let t=Math.ceil(t0/30)*30;t<t1;t+=30)horas.push(`<time class="${t%60?'':'h'}" style="left:${x(t)}%">${clock(t)}</time>`);
  return `<div class="sv-esquema" data-key="cuadro-${esc(id)}" style="--vias:${vias.length}"><div class="sv-horas"><button type="button" data-do="slot-hora" data-id="-1" aria-label="Horas anteriores"${t0<=INICIO?' disabled':''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button><button type="button" data-do="slot-hora" data-id="1" aria-label="Horas siguientes"${t1>=FIN?' disabled':''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button><div>${horas.join('')}</div></div>
    <div class="sv-vias">${abanico(vias.length)}${vias.map((v,i)=>`<div class="sv-via${libro[id][i].some(z=>z.a<=now&&z.b>=now)?' ocupada':''}"><b title="Vía ${esc(v)}">${esc(v)}</b><span>${libro[id][i].filter(z=>z.b>t0+1&&z.a<t1-1).map(({a,b,t})=>{const l=Math.max(t0,a),r=Math.min(t1,b);
        return `<button type="button" data-do="slot-pick" data-id="${esc(t.id)}" class="${t.id===elegido?'elegido':''}${waits.has(t.id)?' espera':''}" aria-label="${esc(nombre(t)+', vía '+v+', de '+clock(a)+' a '+clock(b))}" style="left:${x(l)}%;width:calc(${((r-l)/n*100).toFixed(2)}% - 2px);--c:${COLOR[t.quien]}"></button>`}).join('')}</span></div>`).join('')}
      <div class="sv-ahora"><i id="ahora-vias" style="left:${x(now)}%"${now<t0||now>t1?' hidden':''}></i></div></div></div>`;
}
// Trenes de hoy por compañía en esta estación.
const leyenda=(g,id)=>{
  const n={propio:0,iryo:0,ouigo:0};
  for(const v of g.sim.slots.libro[id])for(const z of v)n[z.t.quien]++;
  return `<div class="sv-marcas">${Object.entries(n).map(([k,c])=>`<span style="--c:${COLOR[k]}" title="${c} trenes hoy"><i></i>${marca(k)}<b>${num(c)}</b></span>`).join('')}</div>`;
};
// La fila del panel para un tren del reparto.
function filaDe(g,t,id){
  const b=board(g.cat,g.sim,id,g.s.date,Math.max(0,(t.paradas.find(p=>p.id===id)?.a??t.sale)-30)),f=b.departures.find(r=>r.id===t.id)||b.arrivals.find(r=>r.id===t.id);
  if(f)return f;
  const r=t.row,l=t.linea;
  return {id:t.id,dep:t.sale,destination:r?g.cat.name(r.to.id,g.s):g.cat.name(l.plan.stops.at(t.back?0:-1).id,g.s),origin:'',product:r?r.product:'',number:r?r.number:'',platform:t.via?.[id]||''};
}
const coste=(g,l,b)=>money((Math.max(l.canon||0,b.oferta-CANON+50)-(l.canon||0))*(l.stats?.trips||0)*30.4/1e6);
// Mesa de ofertas: la hora en juego y las dos cantidades sobre la misma base.
function subasta(g){
  const b=g.s.surcos.subasta,l=b&&g.sim.service(b.linea);if(!l)return '';
  const mio=CANON+(l.canon||0),max=Math.max(mio,b.oferta),r=g.cat.rivals.rows[b.base],barra=(k,v)=>`<div class="sb-oferta"><span>${marca(k)}</span><i><u style="width:${(v/max*100).toFixed(1)}%;background:${COLOR[k]}"></u></i><b>${num(v)} €</b></div>`;
  return `<section class="sb-mesa"><div class="sb-foto">${g.photos.image('portraits/rival/determined',g.s.date,'')}</div><div class="sb-datos">
    <h3>${esc(g.cat.name(b.estacion,g.s))}</h3>
    ${anden({clave:'puja',tren:{id:'puja',dep:b.hora,destination:r?g.cat.name(r.to?.id||g.cat.byIndex[r.calls.at(-4)]?.id,g.s):'',product:MARCAS[b.rival].nombre,number:r?.number||''},minuto:()=>g.s.minute,fecha:g.s.date,alto:150})}
    <div class="sb-ofertas">${barra(b.rival,b.oferta)}${barra('propio',mio)}</div><p>Por tren, en la línea ${esc(l.name)}</p>
    <div class="sb-manos"><button type="button" class="btn" data-do="slot-vista" data-id="vias">Ver las vías</button><button type="button" class="btn" data-do="bid-yield" title="Su tren saldrá delante del tuyo">Ceder la hora</button>${boton({accion:'bid-match',texto:'Igualar',dato:'+'+coste(g,l,b)+' al mes'})}</div></div></section>`;
}
// Canon por línea sobre una regla común: cuanto más paga, antes elige vía.
const canon=(g,l)=>{
  const v=Math.min(l.canon||0,TOPE),q=g.sim.slots,esperan=q?[...q.waits.keys()].filter(k=>k.startsWith(l.id+'.')).length:0;
  return `<div class="sv-canon" data-key="canon-${esc(l.id)}" style="--v:${(v/TOPE*100).toFixed(2)}%"><label for="canon-${esc(l.id)}">${esc(l.name)}</label>
    <span class="sv-regla"><input type="range" id="canon-${esc(l.id)}" data-canon="${esc(l.id)}" min="0" max="${TOPE}" step="50" value="${v}"><svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><path d="${Array.from({length:11},(_,i)=>`M${i*10} 0v8`).join('')}" vector-effect="non-scaling-stroke"/></svg><i aria-hidden="true"></i></span>
    <output id="out-${esc(l.id)}">${num(CANON+v)} €</output><small id="cost-${esc(l.id)}">${v?'+'+money(costeCanon(l))+' al mes':''}</small><em class="${esperan?'mal':'bien'}">${esperan?num(esperan)+(esperan===1?' espera':' esperan'):'Con vía'}</em></div>`;
};
function slots(g,p){
  if(!g.sim.slots)return {title:'Andenes',content:vacio('aviso','Sin horarios de la competencia')};
  const puja=g.s.surcos.subasta,id=compite(g.cat,p.id)?p.id:p.id=puja?.estacion||reñida(g);
  if(puja&&p.vista!=='vias'){const m=subasta(g);if(m)return {title:'Puja por un andén',cover:true,content:m,focus:{ids:[puja.estacion]}}}
  const S=g.sim.slots,lineas=g.sim.ops.list.filter(l=>!l.paused&&!l.blocked&&l.plan.ok&&!l.freight&&[...S.byTrain.values()].some(t=>t.linea?.id===l.id&&t.via?.[id]||t.linea?.id===l.id&&t.culpa===id));
  const todos=S.libro[id].flat().filter(z=>z.a>=g.s.minute-20).sort((a,b)=>a.a-b.a),elegido=S.byTrain.has(p.tren)?p.tren:(todos.find(z=>z.t.quien==='propio')||todos[0])?.t.id,t=S.byTrain.get(elegido);
  const muchas=g.cat.rivals.vias[id].length>9&&innerHeight<900,n=innerWidth<700||muchas?2:innerHeight>900?5:3,total=Math.ceil(lineas.length/n),h=p.hoja=clamp(p.hoja||0,0,Math.max(0,total-1));
  return {title:'Andenes',cover:true,focus:{ids:[id]},fit:()=>g.atlas.focusNode(g.cat.node(id,g.s)),content:`<div class="sv-mesa">
    <div class="sv-alto">${estacion(g,id,p.elige)}${puja?boton({accion:'slot-vista',id:'puja',texto:'Puja abierta'}):''}${leyenda(g,id)}</div>
    ${cuadro(g,id,elegido)}
    <div class="sv-bajo"><div class="sv-tren">${t?anden({clave:'reparto',numero:t.via?.[id]||'',tren:filaDe(g,t,id),minuto:()=>g.s.minute,fecha:g.s.date,alto:muchas?190:250,accion:'trip'}):''}</div>
      <div class="sv-canones">${lineas.length?`<div class="sv-cab"><span>Canon por tren</span><em aria-hidden="true">${[0,.5,1].map(k=>`<s>${num(CANON+TOPE*k)}</s>`).join('')}</em>${hojas('slot-hoja',h,total)}</div>${lineas.slice(h*n,h*n+n).map(l=>canon(g,l)).join('')}`:`<div class="sv-sin"><b>Ninguna línea tuya para aquí</b></div>`}</div></div></div>`};
}
// Cuota estimada por relación: tus líneas frente a cada rival.
function cuotas(g){
  const m=g.cat.rivals.carga(g.s),tuyo=g.sim.ops.byOd,L=[];
  for(const [k,peso] of m){
    const mio=tuyo.get(k)||0,[a,b]=k.split('|');
    const partes=Object.entries(m.marcas).map(([op,q])=>[op,q.get(k)?.peso||0]),total=mio+peso;
    const trenes=Object.values(m.marcas).reduce((n,q)=>n+(q.get(k)?.trenes||0),0);
    L.push({k,nombre:g.cat.name(a,g.s)+' - '+g.cat.name(b,g.s),mio:mio/total,partes:partes.map(([op,v])=>[op,v/total]),orden:trenes*(mio?3:1),total});
  }
  return L.sort((a,b)=>b.orden-a.orden);
}
const rutasDe=(g,filas)=>{
  const vistos=new Set(),r=[];
  for(const f of filas){const k=[f.from.id,f.to.id].sort().join();if(!vistos.has(k)){vistos.add(k);r.push(...journeyPaths(g.cat,f))}}
  return r;
};
// Un solo relieve con la red de cada operador en su color, las segundas algo desplazadas para que se vean las dos.
function redes(g,marcas){
  const r=marcas.map(x=>rutasDe(g,x.filas).filter(q=>q.length>1)),svg=mapita(r.flat(),{color:marcas[0].m.color,prop:1.7}),paso=+(svg.match(/--grueso:([\d.]+)/)?.[1]||1);
  let i=0;
  return svg.replace(/<path class="hecho"/g,t=>{let n=i++,k=0;while(k<r.length-1&&n>=r[k].length)n-=r[k++].length;return k?`${t} style="stroke:${marcas[k].m.color}" transform="translate(${paso*.9} ${paso*.9})"`:t});
}
function rivals(g,p){
  const q=g.sim.slots;if(!q)return slots(g,p);
  const marcas=Object.values(MARCAS).map(m=>({m,filas:q.filas.filter(r=>r.rival===m.id)}));
  const vivas=marcas.filter(x=>x.filas.length),ver=p.id;
  const grupos=vivas.filter(x=>!ver||x.m.id===ver).map(x=>{
    const vistos=new Set(),paths=[];
    for(const r of x.filas){const k=[r.from.id,r.to.id].sort().join();if(vistos.has(k))continue;vistos.add(k);paths.push(...journeyPaths(g.cat,r))}
    return {main:x.m.id===ver||vivas.length<2,color:x.m.color,paths};
  });
  const puntos=grupos.flatMap(x=>x.paths.flat()),C=vivas.length?cuotas(g):[],suma=C.reduce((n,c)=>n+c.total,0)||1;
  const cuota=k=>C.length?C.reduce((n,c)=>n+c.total*(k==='propio'?c.mio:c.partes.find(x=>x[0]===k)?.[1]||0),0)/suma:k==='propio'?1:0;
  const V=[['propio',cuota('propio'),0],...vivas.map(x=>[x.m.id,cuota(x.m.id),x.filas.length])].sort((a,b)=>b[1]-a[1]),max=V[0][1]||1;
  const modelo=k=>k==='propio'?'s103':k;
  const filas=V.map(([k,v,n],i)=>{const dentro=`<span class="rv-logo">${marca(k)}</span><span class="rv-alzado">${tren(modelo(k),g.s.date)||`<small>${num(n)} trenes hoy</small>`}</span><strong>${num(v*100)}<small>%</small></strong><i class="rv-barra"><u style="width:${(v/max*100).toFixed(1)}%"></u></i>`;
    return k==='propio'?`<div class="rv-fila" style="--c:${COLOR[k]}">${dentro}</div>`:`<button type="button" class="rv-fila" data-do="rival-pick" data-id="${k}" aria-pressed="${ver===k}" title="Ver su red" style="--c:${COLOR[k]}" aria-label="${esc(MARCAS[k].nombre+', '+pct(v)+' de los viajeros, '+num(n)+' trenes hoy')}">${dentro}</button>`}).join('');
  const N=innerWidth<700?4:innerHeight>900?12:8,total=Math.ceil(C.length/N),h=p.hoja=clamp(p.hoja||0,0,Math.max(0,total-1));
  const sal=q.filas.filter(r=>r.dep>=g.s.minute&&(!ver||r.rival===ver)).slice(0,innerHeight>900?8:5).map(r=>({id:r.id,dep:r.dep,destination:g.cat.name(r.to.id,g.s),origin:g.cat.name(r.from.id,g.s),product:r.product,number:r.number,platform:'',stops:[]}));
  return {title:'Competencia',cover:true,focus:{paths:grupos,ids:[]},fit:()=>puntos.length&&g.atlas.fit(puntos,{maxScale:8}),
    content:`<div class="rv-hoja${vivas.length?'':' solo'}"><div class="rv-filas">${filas}</div>${vivas.length?`<div class="rv-lado">${g.s.surcos.subasta?boton({accion:'slots',texto:'Puja abierta por un andén'}):''}<div class="rv-red">${redes(g,vivas.filter(x=>!ver||x.m.id===ver))}</div>${sal.length?salidas({clave:'rivales',filas:sal,minuto:()=>g.s.minute,fecha:g.s.date,compacta:true,accion:'trip'}):''}</div>
      <div class="rv-relaciones"><div class="rv-cab"><span>Viajeros por relación</span>${hojas('rival-hoja',h,total)}</div>${C.slice(h*N,h*N+N).map(c=>`<div class="rv-relacion" role="img" aria-label="${esc(prosa(c.nombre)+', ten fe '+pct(c.mio)+c.partes.filter(q=>q[1]).map(([k,v])=>', '+MARCAS[k].nombre+' '+pct(v)).join(''))}"><b>${esc(prosa(c.nombre))}</b><i>${[['propio',c.mio],...c.partes].filter(q=>q[1]>.001).map(([k,v])=>`<u style="flex-grow:${v.toFixed(4)};background:${COLOR[k]}">${v>.13?Math.round(v*100):''}</u>`).join('')}</i></div>`).join('')}</div>`:`<div class="rv-nadie">${g.photos.image('rescate/mega-mediterraneo',g.s.date,'')}<b>Sin competencia todavía</b></div>`}</div>`};
}
// Aviso y acceso desde la ficha de una línea.
export function enLinea(g,l){
  const q=g.sim.slots;if(!q||l.freight||l.paused||l.blocked)return '';
  const mios=q.trenes.filter(t=>t.linea?.id===l.id);if(!mios.length)return '';
  const e=mios.filter(t=>q.waits.has(t.id)),donde=e[0]&&q.waits.get(e[0].id).station;
  return `<div>${sub('Andenes y competencia')}${row('slots',donde||mios[0].paradas[0].id,e.length?num(e.length)+(e.length===1?' tren espera':' trenes esperan')+' vía en '+g.cat.name(donde,g.s):'Todos los trenes tienen vía',
    'Canon de '+num(CANON+(l.canon||0))+' € por tren'+(l.stats.lost>0?', '+num(l.stats.lost)+' viajeros eligen a la competencia':''),e.length?'triangle-alert':'layers-3')}</div>`;
}
export function input(g,el,value,finished){
  const id=el.dataset.canon;if(!id)return;
  const l=g.sim.service(id);if(!l)return true;
  if(finished){g.sim.setCanon(id,+value);g.changed();return true}
  $('#out-'+id).textContent=num(CANON+ +value)+' €';
  $('#cost-'+id).textContent=+value?'+'+money(+value*(l.stats?.trips||0)*30.4/1e6)+' al mes':'';
  el.closest('.sv-canon')?.style.setProperty('--v',(+value/TOPE*100).toFixed(2)+'%');
  return true;
}
export function tick(g,newDay,plans){
  if(g.page.kind==='slots'){
    if(newDay||plans){if(!document.activeElement?.matches('[data-canon]'))g.render();return}
    const n=$('#ahora-vias');if(n){const x=(g.s.minute-desde(g))/tramo();n.style.left=(100*x).toFixed(2)+'%';n.hidden=x<0||x>1}
  }
  if(g.page.kind==='rivals'&&newDay)g.render();
}
export const panels={slots,rivals};
export const actions={
  slots:(g,id)=>g.open('slots',id||''),
  rivals:(g,id)=>g.open('rivals',id||''),
  'slot-pick':(g,id)=>{g.page.tren=g.page.tren===id?null:id;g.render()},
  'rival-pick':(g,id)=>{g.page.id=g.page.id===id?'':id;g.render()},
  'slot-elige':g=>{g.page.elige=!g.page.elige;g.render(false)},
  'slot-estacion':(g,id)=>{g.page.id=id;g.page.tren=null;g.page.elige=false;g.page.hoja=0;g.render(false)},
  'slot-hora':(g,id)=>{g.page.desde=desde(g)+Number(id)*(tramo()-30);g.render(false)},
  'slot-hoja':(g,id)=>{g.page.hoja=Math.max(0,+id);g.render(false)},
  'slot-vista':(g,id)=>{g.page.vista=id;g.render(false)},
  'rival-hoja':(g,id)=>{g.page.hoja=Math.max(0,+id);g.render(false)},
  'bid-match':g=>{g.sim.matchBid();g.changed();notice('Conservas tu andén. El rival buscará otra hora.','ok')},
  'bid-yield':g=>{g.sim.yieldBid();g.changed();notice('Le has cedido la hora. Su tren ya sale en los paneles.','info')}
};
