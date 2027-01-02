// Correo: los encargos y las cartas de los personajes, con su retrato y su voz.
// Las cartas llegan cuando pasa en la partida lo que cuentan; cada una guarda su fecha en `s.cartas`.
import {consecuencias} from './direccion.js';
import {voices,actors,portrait,titleOf,historicVoices} from './voces.js';
import {localWeather} from './tiempo.js';
import {mapita} from './ventanas.js';
import {project} from './geo.js';
import {esc,icon,date,initial,clock,num,money,signed} from './ui.js';

const dias=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5);
const ve=(id,dentro,cls='',mas='')=>`<button type="button" class="${cls}" data-do="tab-ve" data-id="${esc(id)}" ${mas}>${dentro}</button>`;
const nombre=p=>actors.find(a=>a.id===p)?.name||'';
// Número entre 0 y 1, siempre el mismo para la misma partida, día y motivo.
export const suerte=(...c)=>{let h=2166136261;for(const q of c.join('|'))h=Math.imul(h^q.charCodeAt(0),16777619);h^=h>>>13;h=Math.imul(h,0x5bd1e995);return ((h^h>>>15)>>>0)/4294967296};

/* ---- Cartas ---- */
// v: la grabación. si: cuándo escribe. cada: días hasta que puede repetirse. ir: lo que se puede hacer desde la carta.
const CARTAS=[
  {v:'1quionm',t:'Bienvenida al despacho',si:c=>c.primero,cada:9e5,ir:()=>['goals','','Ver los objetivos']},
  {v:'1y4jgzi',si:c=>c.calor>=39,cada:300,ir:()=>['dispatch','','Abrir el centro de control']},
  {v:'92buan',si:c=>c.nieve,cada:300,ir:()=>['dispatch','','Abrir el centro de control']},
  {v:'1cpta0f',si:c=>c.senal,cada:400,ir:c=>['tab-averia',c.senal?.id||'','Ver el tren parado']},
  {v:'pxkqze',t:'La factura de la luz',si:c=>c.mes===1&&c.dia>=8,cada:330,ir:()=>['finances','','Ver las cuentas']},
  {v:'17mfdcy',si:c=>c.mes===2&&c.dia>=5,cada:330,ir:()=>['finances','','Ver las cuentas']},
  {v:'4532o4',si:c=>c.mes===7&&c.dia>=3,cada:330,ir:()=>['lines','','Reforzar líneas']},
  {v:'1t3pno5',si:c=>c.puntual>=95&&c.viajes>600,cada:420,ir:()=>['dispatch','','Ver la puntualidad']},
  {v:'5816ig',si:c=>c.llena&&c.azar<.2,cada:400,ir:c=>['edit-line',c.llena?.id||'','Ampliar la línea']},
  {v:'1woqe5n',si:c=>c.azar<.05,cada:600,ir:()=>['stations','','Ver las estaciones']},
  {v:'1cidd9g',si:c=>c.obra&&c.azar>.4&&c.azar<.55,cada:500,ir:c=>['project',c.obra?.id||'','Ver la obra']},
  {v:'1xcccwj',si:c=>c.azar>.55&&c.azar<.6,cada:700,ir:()=>['territory','','Ver los pueblos']},
  {v:'1so72m3',si:c=>c.azar>.6&&c.azar<.66,cada:700,ir:()=>['territory','','Ver los pueblos']},
  {v:'z7gbtm',si:c=>c.azar>.66&&c.azar<.72,cada:700,ir:()=>['territory','','Ver los pueblos']},
  {v:'1d9tsir',si:c=>c.azar>.72&&c.azar<.76,cada:900,ir:()=>['platform','','Abrir El Andén']},
  {v:'1w9cklj',si:c=>c.azar>.76&&c.azar<.81,cada:700,ir:()=>['rivals','','Ver la competencia']},
  {v:'yghv3b',si:c=>c.azar>.81&&c.azar<.86,cada:700,ir:()=>['trenespop','','Abrir Trenes Pop']},
  // Lo de cada mes: la línea que pierde, los trenes llenos y el parque.
  {de:'treasury',como:'angry',tema:'Billetes de saldo',si:c=>c.pierde,cada:60,ir:c=>['edit-line',c.pierde.id,'Revisar '+c.pierde.name]},
  {de:'riders',como:'worried',tema:'El turno imposible',si:c=>c.llena,cada:75,ir:c=>['edit-line',c.llena.id,'Añadir salidas a '+c.llena.name]},
  {de:'workshop',como:'worried',tema:'Tornillos o titulares',si:c=>c.viejo,cada:90,ir:()=>['fleet','','Ir al taller']}
];
const POR_CLAVE=new Map(CARTAS.map(c=>[c.v||c.de+c.tema,c]));
const vozDe=c=>c.v?voices.get(c.v):[...voices.values()].find(q=>q.kind==='Situación'&&q.person===c.de&&q.title===c.tema&&q.mood===c.como);
function situacion(g){
  const {s,sim}=g,lugar=(lat,lon)=>({lat,lon}),w=(l,m)=>localWeather(g.cat,l,s.date,m,s.seed),vivas=sim.ops.list.filter(l=>l.stats&&!l.paused&&!l.blocked);
  const ordena=(f,n)=>vivas.filter(f).sort(n)[0];
  return {primero:!(s.cartas||[]).length,mes:+s.date.slice(5,7),dia:+s.date.slice(8),
    calor:+s.date.slice(5,7)>5&&+s.date.slice(5,7)<10?Math.max(w(lugar(37.89,-4.78),960).temperature,w(lugar(37.39,-5.98),960).temperature):0,
    nieve:[lugar(42.34,-3.7),lugar(42.6,-5.57),lugar(40.95,-5.66),lugar(40.41,-3.69)].some(l=>w(l,480).snow),
    senal:sim.today.find(t=>t.delay>=25&&t.start>s.minute&&!t.weather&&!t.turno&&suerte(s.seed,t.id,s.date)<.25),
    puntual:s.month.trips?100*(1-s.month.delayed/s.month.trips):0,viajes:s.month.trips||0,
    pierde:ordena(l=>l.stats.profit<0,(a,b)=>a.stats.profit-b.stats.profit),llena:ordena(l=>!l.freight&&l.stats.denied>40,(a,b)=>b.stats.denied-a.stats.denied),
    obra:sim.works?.find(j=>!j.done&&j.progress>.3),viejo:Object.values(s.fleet).some(f=>f.qty>0&&f.condition<62),azar:suerte(s.seed,'carta',s.date)};
}
// Se llama cada hora de la partida. Devuelve la carta nueva, si la hay.
export function llega(g){
  const s=g.s;s.cartas??=[];
  const mete=(v,mas={})=>{const c={v,f:s.date,m:Math.floor(s.minute),...mas};s.cartas.unshift(c);s.cartas.length=Math.min(40,s.cartas.length);return c};
  // Las inauguraciones tienen su propia grabación.
  for(const a of s.press.slice(0,8)){const v=historicVoices[a.key];if(v&&dias(a.date,s.date)<3&&!s.cartas.some(c=>c.v===v))return mete(v,{n:a.id})}
  if(s.minute<485||s.cartas[0]&&dias(s.cartas[0].f,s.date)<5)return null;
  const c=situacion(g);
  for(const q of CARTAS){
    const clave=q.v||q.de+q.tema,antes=s.cartas.find(x=>x.k===clave);
    if(!q.si(c)||antes&&dias(antes.f,s.date)<q.cada||!vozDe(q))continue;
    return mete(vozDe(q).id,{k:clave,ir:q.ir?.(c)});
  }
  return null;
}
export const asuntoDe=c=>POR_CLAVE.get(c.k)?.t||voices.get(c.v)?.title||'';

/* ---- Buzón ---- */
const encargosDe=g=>{const d=g.sim.purpose.estado();return [d.dilema,...d.encargos].filter(Boolean)};
export const sinLeer=g=>(g.s.cartas||[]).filter(c=>!c.l).length;
function buzon(g){
  const leidos=g.s.correo?.leidos||{};
  const a=encargosDe(g).map(m=>({id:'e:'+m.id,m,de:m.pide?.quien||'Consejo de dirección',asunto:m.titulo,texto:m.texto,fecha:[m.desde||m.fecha||g.s.date,g.s.date].sort()[0],hasta:m.hasta,curso:m.fase==='curso',nuevo:m.fase!=='curso'&&!leidos[m.id]}));
  const b=(g.s.cartas||[]).map(c=>{const q=voices.get(c.v);return q&&{id:'c:'+c.v+c.f,c,q,de:nombre(q.person),asunto:asuntoDe(c),texto:q.text,fecha:c.f,min:c.m,nuevo:!c.l}}).filter(Boolean);
  return [...a,...b];
}
const CARPETAS=[['entrada','Entrada','mail'],['encargos','Encargos','briefcase'],['personas','Dirección','users'],['cerrados','Cerrados','archive']];
const TONO=['#8a4b6d','#2f5f66','#a5651a','#2c6e4f','#4b5a94','#7a3b2e'];
const iniciales=t=>t.split(/\s+/).filter(w=>/^[A-ZÁÉÍÓÚÑÍ]/.test(w)).slice(0,2).map(w=>w[0]).join('')||t[0];
const cara=(x,cls='')=>x.q?`<img class="co-cara ${cls}" src="${esc(portrait(x.q))}" alt="">`:`<i class="co-cara ${cls}" style="background:${TONO[Math.floor(suerte(x.de)*TONO.length)]}">${esc(iniciales(x.de))}</i>`;
const cuando=(g,x)=>!x.fecha?x.hasta?'Hasta '+date(x.hasta,'short'):'':x.fecha===g.s.date?clock(x.min??540):dias(x.fecha,g.s.date)===1?'Ayer':date(x.fecha,'short');
// Las consecuencias, en palabras: qué se gana y qué se paga.
const efectos=(t,coste)=>{const l=consecuencias(t||'').map(e=>`<span class="${e.n<0?'mal':'bien'}"><b>${esc(e.v)}</b> ${esc(e.que.toLowerCase())}</span>`);if(coste)l.unshift(`<span class="mal"><b>−${num(coste)} M€</b> de coste</span>`);return l.join('')};
const sitios=m=>[m.lugar,m.hasta,...(m.lugares||[]),...(m.puntos||[])].filter(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]));

function mensaje(g,x,solo){
  if(!x)return `<article class="co-mensaje vacio">${icon('mail',64)}<p>Elige un mensaje</p></article>`;
  const atras=solo?ve('id=',icon('chevron-left',26)+'<span>Entrada</span>','co-atras'):'';
  if(x.q){
    const c=x.c,ir=c.ir;
    return `<article class="co-mensaje" data-key="${esc(x.id)}">${atras}<header>${cara(x,'g')}<div><b>${esc(x.de)}</b><small>${esc(titleOf[x.q.person]||'')}</small></div><time>${esc(initial(date(c.f,'long').replace(/ de \d+$/,'')))}, ${clock(c.m)}</time></header>
      <h2>${esc(x.asunto)}</h2>
      <button type="button" class="co-voz" data-do="voice" data-id="${esc(x.q.id)}" aria-pressed="false"><i>${icon('play',18)}</i><span>Escuchar, ${Math.ceil(x.q.duration)} s</span><em></em></button>
      <p class="co-texto" data-voz="${esc(x.q.id)}">${esc(x.q.text)}</p>
      ${ir?`<footer><button type="button" class="co-boton" data-do="${esc(ir[0])}" data-id="${esc(ir[1])}">${esc(ir[2])}</button></footer>`:''}</article>`;
  }
  const m=x.m,pts=sitios(m),cab=`${atras}<header>${cara(x,'g')}<div><b>${esc(x.de)}</b><small>${esc(m.donde||'')}</small></div>${m.hasta?`<time>${x.curso?'Entrega':'Responde'} antes del ${date(m.hasta,'short')}</time>`:''}</header><h2>${esc(m.titulo)}</h2>`;
  let mapa='';
  if(pts.length){const svg=mapita(pts.length>1?[pts.slice(0,2)]:[[pts[0]]],{color:'#e14924',prop:2.9,min:420}),k=+svg.match(/viewBox="\S+ \S+ (\S+)/)[1]/620;
    mapa=`<figure class="co-mapa">${svg.replace('</svg>',()=>pts.slice(0,2).map(p=>{const [a,b]=project(p);return `<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="${(k*8).toFixed(1)}" fill="#e14924" stroke="#fff" stroke-width="${(k*3).toFixed(1)}"/>`}).join('')+'</svg>')}</figure>`}
  if(x.curso)return `<article class="co-mensaje" data-key="${esc(x.id)}">${cab}<p class="co-texto">${esc(m.texto)}</p>
    <div class="co-avance"><b>${esc(m.objetivo?.texto||'')}</b><i><u style="width:${Math.round(100*Math.max(0,Math.min(1,+m.objetivo?.progreso||0)))}%"></u></i><p>${efectos(m.premio)}</p></div>${mapa}
    <footer><button type="button" class="co-boton" data-do="assignment" data-id="${esc(m.id)}">Abrir en el mapa</button><button type="button" class="co-boton liso" data-do="tab-responde" data-id="${esc(m.id)}|renunciar">Renunciar</button></footer></article>`;
  return `<article class="co-mensaje" data-key="${esc(x.id)}">${cab}<p class="co-texto">${esc(m.texto)}</p>${mapa}
    <div class="co-respuestas"><h3>Responder</h3>${m.opciones.map(o=>`<button type="button" data-do="tab-responde" data-id="${esc(m.id)}|${esc(o.id)}"><b>${esc(o.texto)}</b>${o.objetivo?`<small>${esc(o.objetivo)}</small>`:''}<span>${efectos(o.objetivo?o.premio:o.detalle,o.coste)}</span></button>`).join('')}</div></article>`;
}
function pinta(g,v,t){
  const todo=buzon(g),c=v.carpeta||'entrada',solo=t.lw<600,cerrados=c==='cerrados'?g.sim.purpose.estado().historial:[];
  const lista=todo.filter(x=>c==='entrada'||c==='encargos'&&x.m||c==='personas'&&x.q);
  if(v.id===undefined&&!solo)v.id=lista[0]?.id||'';
  const x=todo.find(q=>q.id===v.id);if(x)lee(g,x);
  const cuenta=k=>todo.filter(q=>q.nuevo&&(k==='entrada'||k==='encargos'&&q.m||k==='personas'&&q.q)).length;
  const carpetas=CARPETAS.map(([k,n,i])=>ve('carpeta='+k+(solo?'':'&id='),`${icon(i,22)}<span>${n}</span>${k!=='cerrados'&&cuenta(k)?`<em>${cuenta(k)}</em>`:''}`,'',`aria-pressed="${c===k}"`)).join('');
  const filas=c==='cerrados'?cerrados.map(h=>`<li class="co-cerrado"><b>${esc(h.titulo)}</b><small>${esc(initial(h.resultado))}${h.fecha?', '+esc(date(h.fecha.length===7?h.fecha+'-01':h.fecha,'month')):''}</small></li>`).join('')||'<li class="co-nada">Aún no has cerrado ningún encargo</li>'
    :lista.map(q=>`<li data-key="${esc(q.id)}">${ve('id='+q.id,`<i class="co-punto"${q.nuevo?'':' hidden'}></i>${cara(q)}<b>${esc(q.de)}</b><time>${esc(cuando(g,q))}</time><strong>${esc(q.asunto)}</strong><span>${esc(q.texto)}</span>`,'',`aria-pressed="${q.id===v.id}"`)}</li>`).join('')||'<li class="co-nada">No hay mensajes</li>';
  const titulo=CARPETAS.find(q=>q[0]===c)[1];
  return `<div class="tab-co${solo&&x?' leyendo':''}"><nav aria-label="Buzones"><h2>Buzones</h2>${carpetas}</nav>
    <section aria-label="${titulo}"><h2>${titulo}</h2><ol>${filas}</ol></section>${!solo||x?mensaje(g,c==='cerrados'?null:x,solo):''}</div>`;
}
function lee(g,x){
  if(!x.nuevo)return;x.nuevo=false;
  if(x.c)x.c.l=1;else{(g.s.correo??={}).leidos??={};g.s.correo.leidos[x.m.id]=1}
  g.laterSave();
}
export const vista={pinta,viva:true,atras:(v,t)=>{if(t.lw>=600||!v.id)return false;v.id='';return true}};

// Contesta a un encargo o a una decisión sin salir del correo.
export function responde(g,par,tab){
  const [id,op]=par.split('|'),hecho=()=>{g.sim.decision(id,op);g.changed(false);tab.pintaVista()};
  if(op==='renunciar')g.ask('Renunciar al encargo','El compromiso se cerrará como fallido. Se aplicarán las consecuencias que aceptaste al firmarlo.','Renunciar',hecho,true);
  else hecho();
}
