// Competencia: reparto de vías por estación, pujas y cuota de cada operador.
import {mapita,fotoEstacion} from './ventanas.js';
import {obj,vacio} from './piezas.js';
import {anden} from './pantalla.js';
import {board,journeyPaths} from './circulacion.js';
import {recorta,boton,hojas,corto} from './dibujos-obra.js';
import {clamp} from './geo.js';
import {MARCAS} from './rivales.js';
import {CANON,TOPE_CANON,costeCanon} from './surcos.js';
import {brandLogo} from '../brands.js';
import {FAMILIES} from './material.js';
import {$,esc,icon,sub,row,clock,num,money,pct,notice,prosa,travelTime} from './ui.js';

const nombre=t=>t.quien==='propio'?'ten fe':MARCAS[t.quien].nombre;
const INICIO=300,FIN=1500,TOPE=Math.min(TOPE_CANON,5000);
const COLOR={propio:'#8f1a78',iryo:MARCAS.iryo.color,ouigo:MARCAS.ouigo.color};
// El esquema enseña las horas que caben. Las flechas pasan a las siguientes.
const tramo=()=>innerWidth<700?75:innerWidth<1500?165:240;
const desde=g=>g.page.desde=clamp(g.page.desde??Math.floor(((g.s.surcos.subasta?.estacion===g.page.id?g.s.surcos.subasta.hora-15:g.s.minute)-30)/30)*30,INICIO,FIN-tramo());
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
// Hora y ciudad de un tren en esta estación. Si acaba aquí, la ciudad es de donde viene.
function rotulo(g,t,id){
  const ids=t.row?t.row.ids:t.linea.plan.stops.map(q=>q.id),fin=t.back?[ids.at(-1),ids[0]]:[ids[0],ids.at(-1)],p=t.paradas.find(q=>q.id===id),n=g.cat.places[id];
  const acaba=fin[1]===id||n?.city&&g.cat.places[fin[1]]?.city===n.city,otro=acaba?fin[0]:fin[1],ciudad=g.cat.places[otro]?.city;
  return [clock(acaba?p.a+1:p.b-1),(acaba?'de ':'')+corto(g.cat.name(ciudad||otro,g.s)).replace(/ [A-Z]\. .*| - .*/,'')];
}
// Las vías con trenes ocupan el cuadro. Las libres se pliegan en una sola fila.
function cuadro(g,id,elegido){
  const {libro,waits}=g.sim.slots,vias=g.cat.rivals.vias[id],t0=desde(g),n=tramo(),t1=t0+n,x=t=>((t-t0)/n*100).toFixed(2),horas=[],now=g.s.minute;
  const b=g.s.surcos.subasta?.estacion===id?g.s.surcos.subasta:null,ve=vias.map((v,i)=>({v,z:libro[id][i].filter(z=>z.b>t0+1&&z.a<t1-1).sort((p,q)=>p.a-q.a),ya:libro[id][i].some(z=>z.a<=now&&z.b>=now)}));
  const libres=ve.length>5?ve.filter(q=>!q.z.length):[],filas=libres.length?ve.filter(q=>q.z.length):ve;
  // El tren por el que se puja es el de esa línea más próximo a la hora pedida.
  const enJuego=b&&filas.flatMap(q=>q.z).filter(z=>z.t.linea?.id===b.linea).sort((p,q)=>Math.abs(p.b-1-b.hora)-Math.abs(q.b-1-b.hora))[0];
  const px=Math.max(200,(document.querySelector('#sheet')?.clientWidth||innerWidth*.95)-(innerWidth<700?92:192))/n,mide=s=>s.length*7.3+15;
  for(let t=Math.ceil(t0/30)*30;t<t1;t+=30)horas.push(`<time class="${t%60?'':'h'}" style="left:${x(t)}%">${clock(t)}</time>`);
  const izq=z=>z===enJuego&&(t1-Math.min(t1,z.b))*px<100;
  const bloque=(v,z,sig)=>{
    const {a,b:fin,t}=z,l=Math.max(t0,a),f=Math.min(t1,fin),w=(f-l)*px,hueco=((sig?Math.min(t1,sig.a):t1)-f)*px-6-(sig&&izq(sig)?52:0),[h,c]=rotulo(g,t,id),puja=z===enJuego;
    const textos=puja?[h]:[`${h} ${c}`,c,h],cabe=textos.map(s=>mide(s)<=w?[s,'']:mide(s)<=hueco?[s,'fuera']:null).find(Boolean);
    return `<button type="button" data-do="${puja?'slot-vista':'slot-pick'}" data-id="${puja?'puja':esc(t.id)}" class="${t.id===elegido?'elegido':''}${waits.has(t.id)?' espera':''}${puja?' en-puja':''}" aria-label="${esc((puja?'Puja abierta de '+MARCAS[b.rival].nombre+'. ':'')+nombre(t)+', '+h+' '+c+', vía '+v)}" style="left:${x(l)}%;width:calc(${((f-l)/n*100).toFixed(2)}% - 2px);--c:${COLOR[t.quien]}">${cabe?`<em class="${cabe[1]}">${esc(cabe[0])}</em>`:''}${puja?`<u class="${izq(z)?'izq':''}">${marca(b.rival)}${!izq(z)&&(!sig||(sig.a-f)*px>92)?' puja':''}</u>`:''}</button>`;
  };
  return `<div class="sv-esquema" data-key="cuadro-${esc(id)}" style="--vias:${filas.length}"><div class="sv-horas"><button type="button" data-do="slot-hora" data-id="-1" aria-label="Horas anteriores"${t0<=INICIO?' disabled':''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button><button type="button" data-do="slot-hora" data-id="1" aria-label="Horas siguientes"${t1>=FIN?' disabled':''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button><div>${horas.join('')}</div></div>
    <div class="sv-vias">${filas.length?abanico(filas.length):''}${filas.map(q=>`<div class="sv-via${q.ya?' ocupada':''}"><b title="Vía ${esc(q.v)}">${esc(q.v)}</b><span>${q.z.map((z,i)=>bloque(q.v,z,q.z[i+1])).join('')}</span></div>`).join('')}
      <div class="sv-ahora"><i id="ahora-vias" style="left:${x(now)}%"${now<t0||now>t1?' hidden':''}></i></div></div>
    ${libres.length?`<p class="sv-libres">${libres.length===1?'Vía libre':'Vías libres'} ${libres.map(q=>`<b>${esc(q.v)}</b>`).join('')}</p>`:''}</div>`;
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
// Los dos trenes que quieren la misma hora, cada uno con su oferta y su decisión debajo.
function subasta(g){
  const b=g.s.surcos.subasta,l=b&&g.sim.service(b.linea);if(!l)return '';
  const mio=CANON+(l.canon||0),max=Math.max(mio,b.oferta),fila=g.cat.rivals.rows[b.base],destino=fila?corto(g.cat.name(fila.to.id,g.s)):'',foto=fotoEstacion(String(b.estacion).replace(/^st/,''));
  const pasa=t=>t.paradas.find(p=>p.id===b.estacion)?.b??1e9,nuestro=g.sim.slots.trenes.filter(t=>t.linea?.id===b.linea).sort((p,q)=>Math.abs(pasa(p)-1-b.hora)-Math.abs(pasa(q)-1-b.hora))[0];
  const parte=(k,modelo,v,accion)=>`<section class="sb-parte ${v===max?'gana':''}" style="--c:${COLOR[k]}"><span class="sb-tren">${recorta(modelo,g.s.date)}</span><div>${marca(k)}<strong>${num(v)} €</strong></div><i><u style="width:${(v/max*100).toFixed(1)}%"></u></i>${accion}</section>`;
  return `<section class="sb-mesa"><div class="sb-alto">${foto?`<div class="sb-foto">${foto}</div>`:''}<div class="sb-que"><h3>${esc(corto(g.cat.name(b.estacion,g.s)))}</h3>
      ${anden({clave:'puja',tren:{id:'puja',dep:b.hora,destination:destino,product:MARCAS[b.rival].nombre,number:fila?.number||''},minuto:()=>g.s.minute,fecha:g.s.date,alto:150,numero:nuestro?.via?.[b.estacion]||''})}<button type="button" class="btn" data-do="slot-vista" data-id="vias">Ver en las vías</button></div></div>
    <div class="sb-duelo">${parte(b.rival,b.rival,b.oferta,`<button type="button" class="btn" data-do="bid-yield" title="Su tren saldrá delante del tuyo">Ceder la hora</button>`)}
      ${parte('propio',l.model,mio,boton({accion:'bid-match',texto:innerWidth<700?'Igualar':'Igualar la oferta',dato:coste(g,l,b)+' de coste al mes'}))}</div></section>`;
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
  const n=innerWidth<700?2:innerHeight>900?4:2,total=Math.ceil(lineas.length/n),h=p.hoja=clamp(p.hoja||0,0,Math.max(0,total-1));
  return {title:'Andenes',cover:true,focus:{ids:[id]},fit:()=>g.atlas.focusNode(g.cat.node(id,g.s)),content:`<div class="sv-mesa">
    <div class="sv-alto">${estacion(g,id,p.elige)}${puja?boton({accion:'slot-vista',id:'puja',texto:'Puja abierta',dato:clock(puja.hora)}):''}${leyenda(g,id)}</div>
    ${cuadro(g,id,elegido)}
    <div class="sv-bajo"><div class="sv-tren">${t?anden({clave:'reparto',numero:t.via?.[id]||'',tren:filaDe(g,t,id),minuto:()=>g.s.minute,fecha:g.s.date,alto:190,accion:'trip'}):''}</div>
      <div class="sv-canones">${lineas.length?`<div class="sv-cab"><span>Canon por tren</span><em aria-hidden="true">${[0,.5,1].map(k=>`<s>${num(CANON+TOPE*k)}</s>`).join('')}</em>${hojas('slot-hoja',h,total)}</div>${lineas.slice(h*n,h*n+n).map(l=>canon(g,l)).join('')}`:`<div class="sv-sin"><b>Ninguna línea tuya para aquí</b></div>`}</div></div></div>`};
}
// Cuota estimada por relación: tus líneas frente a cada rival.
function cuotas(g){
  const m=g.cat.rivals.carga(g.s),tuyo=g.sim.ops.byOd,L=[];
  for(const [k,peso] of m){
    const mio=tuyo.get(k)||0,[a,b]=k.split('|'),total=mio+peso,trenes=Object.values(m.marcas).reduce((n,q)=>n+(q.get(k)?.trenes||0),0);
    L.push({k,nombre:corto(g.cat.name(a,g.s)+' - '+g.cat.name(b,g.s)),mio:mio/total,partes:Object.entries(m.marcas).map(([op,q])=>[op,(q.get(k)?.peso||0)/total]),orden:trenes,total});
  }
  return L.sort((a,b)=>b.orden-a.orden);
}
// Qué ofrece cada compañía en las relaciones elegidas: billete, viaje, trenes y el modelo que más usa.
function ofertas(g,K){
  const {places}=g.cat,ciudad=id=>places[id]?.city||places[id]?.metro||id,D={};
  const anota=(op,modelo,trenes,pares)=>{
    const v=pares.filter(q=>K.has(q.k));if(!v.length)return;
    const d=D[op]??={euros:0,viajes:0,km:0,horas:0,min:1e9,trenes:0,uso:{}};d.trenes+=trenes;d.uso[modelo]=(d.uso[modelo]||0)+trenes*v.length;
    for(const q of v){d.viajes+=trenes;d.euros+=q.euros*trenes;d.km+=q.km*trenes;d.horas+=q.min/60*trenes;d.min=Math.min(d.min,q.min)}
  };
  for(const l of g.sim.ops.list)if(!l.paused&&!l.blocked&&!l.freight&&l.plan?.ok)
    anota('propio',l.model,l.stats?.trips||0,l.market.map(q=>({k:q.key,euros:q.fare,km:q.km,min:l.plan.stops[q.j].arrival-l.plan.stops[q.i].departure})));
  for(const r of g.sim.slots.filas){
    const c=r.calls,km=[0],pares=[];
    for(let i=4;i<c.length;i+=4)km.push(km.at(-1)+(g.cat.segment(c[i-4],c[i],2)?.km||0));
    for(let i=0;i<km.length-1;i++)for(let j=i+1;j<km.length;j++){
      const a=ciudad(r.ids[i]),b=ciudad(r.ids[j]),d=km[j]-km[i];
      pares.push({k:a<b?a+'|'+b:b+'|'+a,km:d,min:c[j*4+1]-c[i*4+2],euros:Math.max(9,d*FAMILIES.ave.fare*MARCAS[r.rival].tarifa)});
    }
    anota(r.rival,r.rival,1,pares);
  }
  return D;
}
// Una ruta por pareja de extremos. Con una relación elegida basta la más corta de cada marca.
const rutasDe=(g,filas,una)=>{
  const vistos=new Set(),r=[];
  for(const f of una?[...filas].sort((a,b)=>a.ids.length-b.ids.length).slice(0,1):filas){const k=[f.from.id,f.to.id].sort().join();if(!vistos.has(k)){vistos.add(k);r.push(...journeyPaths(g.cat,f))}}
  return r.filter(q=>q.length>1);
};
// Un solo relieve con la red de cada operador en su color, las segundas algo desplazadas para que se vean las dos.
function redes(marcas){
  const r=marcas.map(x=>x.paths),svg=mapita(r.flat(),{color:marcas[0].m.color,prop:1.7}),paso=+(svg.match(/--grueso:([\d.]+)/)?.[1]||1);
  let i=0;
  return svg.replace(/<path class="hecho"/g,t=>{let n=i++,k=0;while(k<r.length-1&&n>=r[k].length)n-=r[k++].length;return k?`${t} style="stroke:${marcas[k].m.color}" transform="translate(${paso*.9} ${paso*.9})"`:t});
}
// Porcentajes enteros que siempre suman 100: el resto va a las partes con más decimales.
function enteros(l){
  const t=l.reduce((n,v)=>n+v,0)||1,e=l.map(v=>v/t*100),b=e.map(Math.floor);let falta=Math.round(e.reduce((n,v)=>n+v,0))-b.reduce((n,v)=>n+v,0);
  e.map((v,k)=>[v-b[k],k]).sort((p,q)=>q[0]-p[0]).forEach(([,k])=>{if(falta-->0)b[k]++});return b;
}
function barra(c){
  const l=[['propio',c.mio],...c.partes].filter(q=>q[1]>.001),e=enteros(l.map(q=>q[1]));
  return `<i>${l.map(([k,v],n)=>`<u style="flex-grow:${v.toFixed(4)};background:${COLOR[k]}">${v>.13?e[n]:''}</u>`).join('')}</i>`;
}
function rivals(g,p){
  const q=g.sim.slots;if(!q)return slots(g,p);
  const movil=innerWidth<700,ver=p.id,vivas=Object.values(MARCAS).map(m=>({m,filas:q.filas.filter(r=>r.rival===m.id)})).filter(x=>x.filas.length);
  const todas=vivas.length?cuotas(g):[],mias=todas.filter(c=>c.mio>0),solas=todas.filter(c=>!c.mio),modo=p.modo==='solas'&&solas.length||!mias.length?'solas':'mias',C=modo==='mias'?mias:solas;
  // La cifra grande y la lista hablan siempre de las mismas relaciones.
  const rel=C.find(c=>c.k===p.rel),base=rel?[rel]:C,K=new Set(base.map(c=>c.k)),suma=base.reduce((n,c)=>n+c.total,0)||1,D=vivas.length?ofertas(g,K):{};
  const cuota=k=>base.length?base.reduce((n,c)=>n+c.total*(k==='propio'?c.mio:c.partes.find(x=>x[0]===k)?.[1]||0),0)/suma:+(k==='propio');
  const V=['propio',...vivas.map(x=>x.m.id)].map(k=>[k,cuota(k)]).sort((a,b)=>b[1]-a[1]),E=enteros(V.map(q=>q[1]));
  const sirve=r=>{if(!rel)return true;const [a,b]=rel.k.split('|'),c=new Set(r.ids.map(id=>{const n=g.cat.places[id];return n?.city||n?.metro||id}));return c.has(a)&&c.has(b)};
  const grupos=vivas.map(x=>({...x,paths:rutasDe(g,x.filas.filter(sirve),!!rel)})).filter(x=>x.paths.length&&(!ver||x.m.id===ver));
  const mejor=(f,menos)=>{const v=V.map(([k])=>D[k]?f(D[k]):null).filter(x=>x!=null);return v.length>1?(menos?Math.min:Math.max)(...v):null};
  const F=[['billete',rel?'billete':'por 100 km',d=>rel?d.euros/d.viajes:d.euros/d.km*100,v=>num(v,v<20?1:0)+' €',true],['viaje',rel?'viaje':'de media',d=>rel?d.min:d.km/d.horas,v=>rel?travelTime(v):num(v)+' km/h',!!rel],['trenes',movil?'trenes':'trenes al día',d=>d.trenes,v=>num(v),false]];
  const op=([k,v],i)=>{
    const d=D[k],uso=d&&Object.entries(d.uso).sort((a,b)=>b[1]-a[1])[0]?.[0],dentro=`<span class="rv-foto">${recorta(k==='propio'?uso||'s103':k,g.s.date)}</span><span class="rv-logo">${marca(k)}</span><strong>${num(E[i])}<small>%</small></strong>
      <span class="rv-datos">${d?F.map(([id,t,f,txt,menos])=>{const x=f(d);return `<span class="${x===mejor(f,menos)?'mejor':''}"><b>${txt(x)}</b><small>${t}</small></span>`}).join(''):'<em>Sin trenes</em>'}</span>`;
    return k==='propio'?`<div class="rv-op" style="--c:${COLOR[k]}">${dentro}</div>`:`<button type="button" class="rv-op" data-do="rival-pick" data-id="${k}" aria-pressed="${ver===k}" title="Ver su red" aria-label="${esc(MARCAS[k].nombre+', '+pct(v)+' de los viajeros')}" style="--c:${COLOR[k]}">${dentro}</button>`;
  };
  const N=movil?4:innerHeight>900?10:6,total=Math.ceil(C.length/N),h=p.hoja=clamp(p.hoja||0,0,Math.max(0,total-1));
  return {title:'Competencia',cover:true,focus:{paths:grupos.map(x=>({main:x.m.id===ver||vivas.length<2,color:x.m.color,paths:x.paths})),ids:[]},fit:()=>grupos.length&&g.atlas.fit(grupos.flatMap(x=>x.paths.flat()),{maxScale:8}),
    content:vivas.length?`<div class="rv-hoja"><div class="rv-podio" style="--n:${V.length}">${V.map(op).join('')}</div>
      <div class="rv-total" aria-hidden="true">${V.map(([k,v])=>`<i style="flex-grow:${v.toFixed(4)};background:${COLOR[k]}"></i>`).join('')}</div>
      <div class="rv-relaciones"><div class="rv-cab"><div class="ob-opciones" role="group" aria-label="Relaciones">${[['mias','Donde compites',mias],['solas','Solo rivales',solas]].map(([k,t,l])=>`<button type="button" data-do="rival-modo" data-id="${k}" aria-pressed="${modo===k}"${l.length?'':' disabled'}>${t} <b>${num(l.length)}</b></button>`).join('')}</div>${hojas('rival-hoja',h,total)}</div>
        ${C.slice(h*N,h*N+N).map(c=>`<button type="button" class="rv-relacion" data-do="rival-rel" data-id="${esc(c.k)}" aria-pressed="${c===rel}" aria-label="${esc(prosa(c.nombre)+', ten fe '+pct(c.mio)+c.partes.filter(q=>q[1]).map(([k,v])=>', '+MARCAS[k].nombre+' '+pct(v)).join(''))}"><b>${esc(c.nombre)}</b>${barra(c)}</button>`).join('')}</div>
      <div class="rv-red">${grupos.length?redes(grupos):''}<b>${esc(rel?rel.nombre:ver?'Red de '+MARCAS[ver].nombre:'Sus redes')}</b>${g.s.surcos.subasta?boton({accion:'slots',texto:'Puja abierta'}):''}</div></div>`:
      `<div class="rv-nadie">${g.photos.image('rescate/mega-mediterraneo',g.s.date,'')}<b>Sin competencia todavía</b></div>`};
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
  'rival-modo':(g,id)=>{g.page.modo=id;g.page.rel=null;g.page.hoja=0;g.render(false)},
  'rival-rel':(g,id)=>{g.page.rel=g.page.rel===id?null:id;g.render(false)},
  'rival-hoja':(g,id)=>{g.page.hoja=Math.max(0,+id);g.render(false)},
  'bid-match':g=>{g.sim.matchBid();g.changed();notice('Conservas tu andén. El rival buscará otra hora.','ok')},
  'bid-yield':g=>{g.sim.yieldBid();g.changed();notice('Le has cedido la hora. Su tren ya sale en los paneles.','info')}
};
