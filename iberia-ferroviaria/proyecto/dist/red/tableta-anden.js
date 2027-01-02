// El Andén, la red social. El hilo se hace con lo que pasa en la partida: los mensajes de los viajeros,
// las noticias de El Raíl con su foto, los partes de ten fe y lo que sueltan los personajes.
// Lo que toca el jugador (me gusta, reenviar, guardar, seguir, publicar) queda en la partida, en `s.anden`.
import {PERSONAJES} from '../complementos/proposito/anden-textos.js';
import {avatarSVG,avatarDe} from '../complementos/proposito/anden.js';
import {actors,voices,portrait,titleOf} from './voces.js';
import {photo} from './prensa.js';
import {STOCK} from './material.js';
import {fotoEstacion} from './ventanas.js';
import {nearestTerminal} from './logistica.js';
import {cause} from './regulacion.js';
import {addDays} from './catalogo.js';
import {ciudad} from './tableta-vistas.js';
import {trayecto} from './tableta-avisos.js';
import {suerte} from './tableta-correo.js';
import {esc,icon,date,num,short,initial,$} from './ui.js';

const ve=(id,dentro,cls='',mas='')=>`<button type="button" class="${cls}" data-do="tab-ve" data-id="${esc(id)}" ${mas}>${dentro}</button>`;
const hace=(k,id,dentro,cls='',mas='')=>`<button type="button" class="${cls}" data-do="tab-social" data-id="${k}|${esc(id)}" ${mas}>${dentro}</button>`;
const fuente=h=>h.match(/src="([^"]+)"/)?.[1]?.replace(/&amp;/g,'&')||'';
const minutos=(f,h)=>Date.parse(f)/6e4+(+h.slice(0,2))*60+ +h.slice(3,5);
const llano=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
// Lo que guarda la partida.
export const rama=s=>{const r=s.anden??={};r.gusta??={};r.reenvio??={};r.guarda??={};r.sigo??={rail:1,tenfe:1,successor:1};r.mios??=[];r.muro??=[];return r};

/* ---- Cuentas ---- */
const CARGO={president:'Presidente del Gobierno. Aquí escribo yo, casi siempre.',minister:'Lo mío son los trenes y los titulares.',successor:'Ministro. Contesto a todo el mundo, a cualquier hora.',treasury:'Hacienda somos todos, pero la calculadora es mía.',adif:'Infraestructuras de Admin. Balasto, traviesas y paciencia.',
  workshop:'Jefe de taller. Si suena raro, tráelo.',riders:'Asociación de viajeros. Llevo la cuenta de sus minutos.',mayor:'Alcalde de Villanueva del Andén. Una parada, por favor.',rival:'Autocares Meseta. Salimos llueva o no.'};
const CUENTA={president:'@pedro_sancho',minister:'@raquel_sanz',successor:'@oscar_del_puente',treasury:'@charo_tijera',adif:'@benito_balasto',workshop:'@fermin_bogie',riders:'@marisa_anden',mayor:'@paco_terruno',rival:'@inigo_asfalto'};
const FAMA={president:1.9e6,successor:412e3,minister:188e3,rail:1.2e6,tenfe:640e3,mayor:3100,rival:22e3,riders:46e3,treasury:61e3,adif:18e3,workshop:8700};
const perfil=(g,k)=>{
  if(k==='rail')return {k,n:'El Raíl',c:'@el_rail',bio:'Diario de la red. Noticias de trenes, vías y estaciones.',ok:1,cara:'<i class="an-rail">R</i>'};
  if(PERSONAJES[k]&&k!=='pueblo'&&k!=='alcaldia'){const p=PERSONAJES[k];return {k,n:p.autor,c:p.cuenta,bio:p.oficio+'. '+initial(p.mania)+'.',donde:p.ciudad,ok:k==='tenfe',cara:avatarSVG(avatarDe(k,g.s.date>='2027'?'nueva':'antigua'),48)}}
  const a=actors.find(x=>x.id===k);if(a)return {k,n:a.name,c:CUENTA[k],bio:CARGO[k],donde:titleOf[k],ok:1,cara:`<img src="${esc(portrait({person:k,mood:'determined'}))}" alt="">`};
  return null;
};
const fama=k=>FAMA[k]||Math.round(40+suerte('fama',k)**3*5200);

/* ---- Publicaciones ---- */
// Guarda lo que escriben los viajeros: la partida solo conserva las trece últimas.
export function archiva(g,lista){
  const r=rama(g.s),hay=new Set(r.muro.map(m=>m.id));let n=0;
  for(const m of lista)if(!hay.has(m.id)){r.muro.push({id:m.id,k:m.personaje,a:m.autor,c:m.cuenta,t:m.texto,f:m.fecha,h:m.hora,r:m.respuestaA,l:m.lugar,s:m.servicio,g:m.tema,m:m.animo});n++}
  if(r.muro.length>160)r.muro=r.muro.slice(-160);return n;
}
// Una frase de cada personaje y asunto: cinco asuntos por nueve personas.
let dichos=null;
const frases=()=>dichos??=(()=>{const m=new Map();for(const q of voices.values())if(q.kind==='Situación'&&q.text.length<=270){const k=q.person+q.title;(m.get(k)||m.set(k,[]).get(k)).push(q)}return [...m.values()]})();
const mcd=(a,b)=>b?mcd(b,a%b):a;
function deFama(s,dia){
  const d=Math.round(Date.parse(dia)/864e5);if(suerte(s.seed,'dicho',d)>.5)return null;
  const l=frases();if(!l.length)return null;let paso=13;while(mcd(paso,l.length)>1)paso++;
  const bien=s.punctuality>=85&&s.satisfaction>=60,grupo=l[(d*paso)%l.length],q=grupo.find(x=>bien?/happy|proud/.test(x.mood):/angry|worried|disappointed/.test(x.mood))||grupo[0];
  const m=8*60+Math.floor(suerte(s.seed,d,'h')*780);return {id:'v'+d,k:q.person,t:q.text,f:dia,h:String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'),voz:q.id,m:bien?1:-1};
}
function partes(g){
  // Los avisos de la cuenta oficial: los tres retrasos mayores que ya han salido o están a punto.
  const s=g.s;return g.sim.today.filter(t=>t.delay>=15&&!t.freight&&t.start<=s.minute+10).sort((a,b)=>b.start-a.start).slice(0,3).map(t=>{const m=Math.max(1,Math.floor(Math.min(t.start,s.minute))),c=cause(s,t);
    return {id:'p'+s.date+t.id,k:'tenfe',t:`Circulación. El tren ${trayecto(g,t)} de las ${String(Math.floor(t.start/60)).padStart(2,'0')}:${String(Math.floor(t.start%60)).padStart(2,'0')} lleva ${num(t.delay)} minutos de retraso. Motivo: ${c[0].toLowerCase()+c.slice(1)}. Sentimos las molestias.`,f:s.date,h:String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'),s:t.service.id,g:'retraso',m:-1}});
}
let hecho={};
// Todo lo publicado, de lo último a lo primero.
function hilo(g){
  const s=g.s,r=rama(s),hora=s.date+Math.floor(s.minute/5)+'|'+s.press.length+'|'+r.muro.length+'|'+r.mios.length+'|'+r.mios[0]?.rs?.length;
  if(hecho.s===s&&hecho.hora===hora)return hecho.l;
  const ahora=Date.parse(s.date)/6e4+s.minute,l=[];
  l.push(...r.muro,...partes(g),...r.mios);
  for(const a of s.press){const m=7*60+Math.floor(suerte(a.id)*900);l.push({id:'n'+a.id,k:'rail',t:a.title,x:a.lead,f:a.date,h:String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'),nota:a,m:0})}
  for(let i=0;i<150;i++){const q=deFama(s,addDays(s.date,-i));if(q)l.push(q)}
  const visto=new Set();
  const todo=l.map(m=>({...m,en:minutos(m.f,m.h)})).filter(m=>{if(m.nota&&m.en>ahora)m.en=ahora-Math.floor(suerte(m.id,'hoy')*Math.min(70,Math.max(1,m.nota.date===s.date?s.minute:70)));const k=llano(m.t).slice(0,90);if(m.en>ahora||visto.has(k))return false;visto.add(k);return true}).sort((a,b)=>b.en-a.en);
  const ids=new Set(todo.map(m=>m.id)),hijas=new Map();
  for(const m of todo)if(m.r&&ids.has(m.r))(hijas.get(m.r)||hijas.set(m.r,[]).get(m.r)).unshift(m);else m.r=null;
  for(const m of todo)for(const q of m.rs||[]){const en=minutos(q.f,q.h);if(en<=ahora)(hijas.get(m.id)||hijas.set(m.id,[]).get(m.id)).push({...q,en,r:m.id})}
  hecho={s,hora,l:{todo,hijas,ahora}};return hecho.l;
}
const fotos=new Map();
function imagen(g,m){
  if(m.nota)return photo(g,m.nota,'',true);
  if(fotos.has(m.id))return fotos.get(m.id);
  let r='';
  if(m.l&&/estacion|inaugur|obra/.test(m.g||'')){const q=nearestTerminal(g.cat,g.s,m.l,6),n=q&&g.cat.node(q.id,g.s);if(n?.plan)r=fotoEstacion(n.plan.id)}
  if(!r&&m.s&&!/retraso/.test(m.g||'')&&suerte(m.id,'foto')<.6){const q=g.sim.service(m.s),t=q&&STOCK[q.model];if(t)r=`<img src="${esc(g.photos.url('train-photos/'+t.photo,g.s.date))}" alt="" loading="lazy" decoding="async">`}
  if(!r&&m.foto)r=`<img src="${esc(m.foto)}" alt="" loading="lazy" decoding="async">`;
  fotos.set(m.id,r);return r;
}
const hace_=(a,b,f)=>{const m=Math.max(0,Math.round(a-b));return m<1?'ahora':m<60?m+' min':m<1440?Math.floor(m/60)+' h':m<1440*7?Math.floor(m/1440)+' d':date(f,'short')};
// El alcance crece en las primeras horas y depende de quién lo escribe.
const cifra=n=>n>0?short(n):'';
const cuentas=(m,ahora)=>{const f=fama(m.k||m.c),h=Math.max(0,(ahora-m.en)/60),k=1-Math.exp(-h/9),base=(12+Math.sqrt(f)*6)*(.35+suerte(m.id,'g')*1.5)*(m.nota?.5:1);return {gusta:Math.round(base*k),reenvio:Math.round(base*k*(.08+suerte(m.id,'r')*.16)),vistas:Math.round(base*k*(22+suerte(m.id,'v')*30))+Math.round(h*3)}};
const quien=(g,m)=>{const p=perfil(g,m.k);if(p)return p;return {k:m.c||m.k,n:m.a,c:m.c,cara:avatarSVG(avatarDe(m.k),48),bio:m.k==='alcaldia'?'Cuenta del ayuntamiento':'Pueblo con estación y memoria'}};
const sello='<svg class="an-ok" viewBox="0 0 24 24" width="18" height="18" role="img" aria-label="Cuenta verificada"><path fill="currentColor" d="m12 1.500 3 2.300 3.700-.4 1.400 3.500 3.500 1.400-.4 3.700 2.300 3-2.300 3-.1.1.4 3.600-3.500 1.400-1.400 3.500-3.700-.4-2.900 2.200-3-2.300-3.700.4-1.400-3.500L.4 21.700l.4-3.700-2.300-3z" transform="translate(1.300 -1)scale(.89)"/><path d="m7.500 12.300 3 3 6-6.300" fill="none" stroke="#fff" stroke-width="2.300" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const cara=(p,cls='')=>ve('perfil='+p.k+'&hilo=',p.cara,'an-cara '+cls,`aria-label="Perfil de ${esc(p.n)}" tabindex="-1"`);
const enlaza=t=>esc(t).replace(/(^|\s)([#@][\wáéíóúñ]+)/gi,'$1<i>$2</i>');

function mensaje(g,m,{todo,hijas,ahora},gran=false,une=false){
  const r=rama(g.s),p=quien(g,m),c=cuentas(m,ahora),img=imagen(g,m),n=(hijas.get(m.id)||[]).length,si=k=>!!r[k][m.id];
  const accion=(k,ic,v,t)=>hace(k,m.id,`<i>${icon(ic,20)}</i>${v===''?'':`<span>${v}</span>`}`,'an-'+k,`aria-pressed="${si(k)}" aria-label="${t}"`);
  const cab=`<header>${ve('perfil='+p.k+'&hilo=',`<b>${esc(p.n)}</b>`,'an-nombre')}${p.ok?sello:''}<small>${esc(p.c)}</small>${gran?'':`<small>${hace_(ahora,m.en,m.f)}</small>`}</header>`;
  return `<article class="an-post${gran?' gran':''}${une?' une':''}" data-key="${esc(m.id)}">${cara(p)}<div>${cab}
    <button type="button" class="an-texto" data-do="${m.nota?'read':'tab-ve'}" data-id="${esc(m.nota?m.nota.id:'hilo='+m.id)}">${m.nota?`<span>${esc(m.x||m.t)}</span>`:`<span>${enlaza(m.t)}</span>`}</button>
    ${m.nota?`<button type="button" class="an-tarjeta" data-do="read" data-id="${esc(m.nota.id)}">${img}<b>${esc(m.t)}</b></button>`:img?`<figure>${img}</figure>`:''}
    ${gran?`<p class="an-cuando">${m.h}, ${date(m.f,'medium')}, <b>${short(c.vistas)}</b> visualizaciones</p>`:''}
    <footer>${ve('hilo='+m.id+'&contesta=1',`<i>${icon('message-circle',20)}</i><span>${n||''}</span>`,'an-contesta','aria-label="Responder"')}${accion('reenvio','repeat-2',cifra(c.reenvio+si('reenvio')),'Reenviar')}${accion('gusta','heart',cifra(c.gusta+si('gusta')),'Me gusta')}<span class="an-vistas">${icon('chart-no-axes-column-increasing',20)}${cifra(c.vistas)}</span>${accion('guarda','bookmark','','Guardar')}${m.s&&g.sim.service(m.s)?`<button type="button" class="an-linea" data-do="line" data-id="${esc(m.s)}" aria-label="Abrir la línea" title="Abrir la línea">${icon('train-front',20)}</button>`:''}</footer></div></article>`;
}

/* ---- Publicar ---- */
const ideas=g=>{
  const s=g.s,l=[],tarde=g.sim.today.filter(t=>t.delay>=15).length,obra=g.sim.works?.find(j=>!j.done);
  if(tarde)l.push(['disculpa','Pedir perdón',`Hoy hay ${tarde===1?'un tren':num(tarde)+' trenes'} con retraso. Lo sentimos, estamos en ello y damos la cara.`]);
  if(s.punctuality>=80)l.push(['presume','Presumir',`${num(s.punctuality,0)} % de puntualidad. No lo decimos nosotros, lo dice el reloj.`]);
  if(obra)l.push(['obra','Contar la obra',`Seguimos en obras: ${obra.name||'una vía nueva'}. Ya falta menos.`]);
  l.push(['pregunta','Preguntar','¿Qué línea os gustaría que reforzáramos?']);return l;
};
const redactor=(g,v,a='')=>{const p=perfil(g,'tenfe');return `<form class="an-redacta" data-key="redacta${esc(a)}" onsubmit="return false"><span class="an-cara">${p.cara}</span><div><textarea id="an-nuevo" maxlength="220" rows="2" placeholder="${a?'Escribe tu respuesta':'¿Qué pasa en la red?'}" aria-label="${a?'Respuesta':'Publicación nueva'}"></textarea>
  <p>${a?'':ideas(g).map(([k,n])=>hace('idea',k,n,'an-idea')).join('')}${hace('publica',a,a?'Responder':'Publicar','an-publica')}</p></div></form>`};
const REPLICAS={
  disculpa:[['nerea','Gracias por decirlo. Ahora decídselo a mi profesora.'],['anselmo','Tomo nota de las disculpas. Las adjunto a la reclamación.'],['reme','Hijos, se os perdona. Traigo croquetas para la espera.'],['riders','Disculpas aceptadas. El minuto siguiente ya cuenta.']],
  presume:[['dato','Confirmo el dato. Me ha dolido un poco.'],['reloj','Yo también acierto. Dos veces al día.'],['jacinto','La puntualidad es de la circulación, no del tren. Enhorabuena a la circulación.'],['nerea','El mío entra en el otro porcentaje.']],
  obra:[['carmen','Doy fe. Huele a balasto recién puesto.'],['aurelio','La he visto desde la valla. Van bien, aunque yo habría empezado por el otro lado.'],['sonia','¿Con ascensor? Pregunto por un carrito.'],['mayor','¿Y la de mi pueblo?']],
  pregunta:[['eutimio','La mía. Con dos trenes al día, cualquiera lo nota.'],['pau','Cercanías en hora punta. Gracias, un pie que no era mío.'],['suso','Depende.'],['alex','La que una las dos ciudades de siempre. Noa y yo lo agradecemos.'],['rival','Ninguna. Están bien así.']],
  otra:[['paloma','He leído esto desde el andén 4. Apruebo.'],['tomas','Lo cuento en el próximo coche.'],['loli','Aquí en la cantina se está comentando.'],['suso','Según se mire.'],['marta','¿Y las bicis?']]
};
export function social(g,par,tab){
  const i=par.indexOf('|'),k=par.slice(0,i),id=par.slice(i+1),r=rama(g.s),v=tab.ver,caja=$('#an-nuevo',tab.vistaN);
  if(k==='idea'){const q=ideas(g).find(x=>x[0]===id);if(q&&caja){caja.value=q[2];v.idea=q;caja.focus({preventScroll:true})}return}
  if(k==='sigue'){if(r.sigo[id])delete r.sigo[id];else r.sigo[id]=1}
  else if(k==='publica'){
    const t=caja?.value.trim();if(!t)return caja?.focus();
    const s=g.s,h=Math.floor(s.minute),reloj=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(Math.floor(m)%60).padStart(2,'0'),cual=!id&&v.idea?.[2]===t?v.idea[0]:/perd[oó]n|sentimos|disculp/i.test(t)?'disculpa':/\?/.test(t)?'pregunta':/obra|v[ií]a nueva/i.test(t)?'obra':/puntual/i.test(t)?'presume':'otra';
    const l=REPLICAS[cual].slice().sort((a,b)=>suerte(t,a[0],h)-suerte(t,b[0],h)).slice(0,id?1:3);let m=h;
    const rs=l.map(([q,x],j)=>{m+=4+Math.floor(suerte(t,q)*26);return {id:'r'+s.next+'-'+j,k:q,t:x,f:m>=1440?addDays(s.date,1):s.date,h:reloj(m),m:0}});
    r.mios.unshift({id:'m'+s.next++,k:'tenfe',t,f:s.date,h:reloj(h),r:id||undefined,rs,m:0});r.mios.length=Math.min(60,r.mios.length);
    caja.value='';caja.blur();v.idea=null;v.contesta='';tab.suena([['pulsador',1.5,0,.6]]);
  }else{
    if(r[k][id])delete r[k][id];else{r[k][id]=1;if(k==='gusta')tab.suena([['pulsador',1.6,0,.45]])}
    const b=tab.vistaN.querySelector(`[data-do=tab-social][data-id="${CSS.escape(par)}"] i`);if(b&&r[k][id]&&!matchMedia('(prefers-reduced-motion:reduce)').matches)b.animate([{scale:.6},{scale:1.35,offset:.45},{scale:1}],{duration:340,easing:'cubic-bezier(.2,.8,.2,1)'});
  }
  hecho={};g.laterSave();tab.pintaVista(true);
}

/* ---- Pantallas ---- */
function lado(g,v,d){
  const r=rama(g.s),t=d.todo.slice(0,140),ends=new Map();
  for(const l of g.sim.ops.list){const p=l.plan?.ok?l.plan.stops:[];for(const q of [p[0],p.at(-1)])if(q){const n=ciudad(g,q.id);if(!ends.has(n))ends.set(n,0)}}
  for(const m of t){const x=llano(m.t+' '+(m.x||''));for(const n of ends.keys())if(x.includes(llano(n)))ends.set(n,ends.get(n)+1)}
  const causas=new Map();for(const q of g.sim.today)if(q.delay>5){const c=cause(g.s,q);causas.set(c,(causas.get(c)||0)+1)}
  const peor=[...causas].sort((a,b)=>b[1]-a[1])[0],top=[...ends].filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).slice(0,4);
  const sig=actors.map(a=>a.id).concat('jacinto','paloma','reloj','dato').filter(k=>!r.sigo[k]).slice(0,3).map(k=>perfil(g,k));
  return `<aside><label class="an-busca">${icon('search',20)}<input type="search" id="an-busca" data-busca value="${esc(v.busca||'')}" placeholder="Buscar" aria-label="Buscar en El Andén"></label>
    <section><h3>Qué está pasando</h3>${peor?`<button type="button" data-do="tab-app" data-id="averias"><small>En la red, ahora</small><b>${esc(peor[0])}</b><small>${num(peor[1])} ${peor[1]===1?'tren afectado':'trenes afectados'}</small></button>`:''}
      ${top.map(([n,c])=>ve('busca='+n+'&hilo=&perfil=&parte=inicio',`<small>Tendencia</small><b>${esc(n)}</b><small>${num(c)} ${c===1?'publicación':'publicaciones'}</small>`)).join('')}</section>
    ${sig.length?`<section><h3>A quién seguir</h3>${sig.map(p=>`<div>${cara(p)}${ve('perfil='+p.k+'&hilo=',`<b>${esc(p.n)}</b><small>${esc(p.c)}</small>`)}${hace('sigue',p.k,'Seguir','an-sigue')}</div>`).join('')}</section>`:''}</aside>`;
}
function pinta(g,v,t){
  const d=hilo(g),r=rama(g.s),parte=v.parte||'inicio',n=+v.n||18,mini=t.lw<600,alto=t.lh>t.lw;
  const MENU=[['inicio','Inicio','house'],['respuestas','Respuestas','bell'],['guardados','Guardados','bookmark']];
  const nav=`<nav class="an-menu" aria-label="El Andén"><i class="an-logo" aria-hidden="true"><svg viewBox="17 20 86 88" width="38" height="38"><path fill="currentColor" d="M36 24h48a16 16 0 0 1 16 16v34a16 16 0 0 1-16 16H62L44 104V90h-8a16 16 0 0 1-16-16V40a16 16 0 0 1 16-16z"/><path fill="#fff" d="M40 35h40a8 8 0 0 1 8 8v13H32V43a8 8 0 0 1 8-8zM52 70h16v6H52z"/><circle cx="39" cy="73" r="6" fill="#fff"/><circle cx="81" cy="73" r="6" fill="#fff"/></svg></i>
    ${MENU.map(([k,x,i])=>ve(`parte=${k}&hilo=&perfil=&busca=&n=18`,icon(i,26)+`<span>${x}</span>`,'',`aria-pressed="${!v.hilo&&!v.perfil&&!v.busca&&parte===k}"`)).join('')}${ve('perfil=tenfe&hilo=&n=18',icon('user',26)+'<span>Perfil</span>','',`aria-pressed="${v.perfil==='tenfe'}"`)}${ve('parte=inicio&hilo=&perfil=&busca=&foco=1',icon('pencil',22)+'<span>Publicar</span>','an-nueva')}</nav>`;
  const lista=l=>l.slice(0,n).map(m=>{const h=(d.hijas.get(m.id)||[])[0];return mensaje(g,m,d,false,!!h&&!v.perfil)+(h&&!v.perfil?mensaje(g,h,d):'')}).join('');
  let cab,cuerpo,total=0;
  const atras=`<header class="an-cab">${ve(v.hilo?'hilo=&contesta=':v.busca?'busca=':'perfil=',icon('arrow-left',24),'an-atras','aria-label="Atrás"')}`;
  if(v.hilo&&d.todo.some(m=>m.id===v.hilo)){
    const m=d.todo.find(x=>x.id===v.hilo),madre=m.r&&d.todo.find(x=>x.id===m.r);
    cab=`${atras}<h2>Publicación</h2></header>`;
    cuerpo=(madre?mensaje(g,madre,d,false,true):'')+mensaje(g,m,d,true)+redactor(g,v,m.id)+(d.hijas.get(m.id)||[]).map(x=>mensaje(g,x,d)).join('');
  }else if(v.perfil){
    const l=d.todo.filter(m=>quien(g,m).k===v.perfil),p=perfil(g,v.perfil)||(l[0]?quien(g,l[0]):null);total=l.length;
    if(!p){v.perfil='';return pinta(g,v,t)}
    const yo=p.k==='tenfe';
    cab=`${atras}<h2>${esc(p.n)}<small>${num(l.length)} ${l.length===1?'publicación':'publicaciones'}</small></h2></header>`;
    cuerpo=`<div class="an-perfil" data-key="perfil"><i style="background:${['#5b064b','#2f5f66','#8a4b1a','#24507c','#1b6b46'][Math.floor(suerte(p.k,'b')*5)]}"></i><span class="an-cara">${p.cara}</span>${yo?'':hace('sigue',p.k,r.sigo[p.k]?'Siguiendo':'Seguir','an-sigue',`aria-pressed="${!!r.sigo[p.k]}"`)}<h3>${esc(p.n)}${p.ok?sello:''}</h3><small>${esc(p.c)}</small><p>${esc(p.bio||'')}</p><p class="an-datos">${p.donde?`<span>${icon('map-pin',18)}${esc(p.donde)}</span>`:''}<span><b>${short(fama(p.k)+(r.sigo[p.k]&&!yo?1:0))}</b> seguidores</span></p></div>${lista(l)}`;
  }else if(v.busca){
    const q=llano(v.busca),l=d.todo.filter(m=>llano(m.t+' '+(m.x||'')+' '+(quien(g,m).n||'')).includes(q));total=l.length;
    cab=`${atras}<h2>${esc(v.busca)}<small>${num(l.length)} resultados</small></h2></header>`;cuerpo=lista(l)||'<p class="an-nada">Nadie ha hablado de esto</p>';
  }else{
    const raiz=d.todo.filter(m=>!m.r),sig=parte==='personas'?raiz.filter(m=>r.sigo[quien(g,m).k]):parte==='guardados'?d.todo.filter(m=>r.guarda[m.id]):parte==='respuestas'?d.todo.filter(m=>m.k!=='tenfe'&&(/tenfe|ten fe/i.test(m.t)||r.mios.some(x=>x.id===m.r))).concat(r.mios.flatMap(x=>d.hijas.get(x.id)||[])).sort((a,b)=>b.en-a.en):raiz;total=sig.length;
    cab=`<header class="an-cab an-dos">${parte==='inicio'||parte==='personas'?ve('parte=inicio&n=18','Para ti','',`aria-pressed="${parte==='inicio'}"`)+ve('parte=personas&n=18','Siguiendo','',`aria-pressed="${parte==='personas'}"`):`<h2>${parte==='guardados'?'Guardados':'Respuestas'}</h2>`}</header>`;
    cuerpo=(parte==='inicio'?redactor(g,v):'')+(lista(sig)||`<p class="an-nada">${parte==='guardados'?'Aún no has guardado nada':'Nada por aquí'}</p>`);
  }
  return `<div class="tab-an">${nav}<main>${cab}<div class="an-hilo" data-mas="${total>n?1:''}" data-sitio="${esc((v.hilo||'')+(v.perfil||'')+(v.busca||'')+parte)}">${cuerpo}</div></main>${mini||alto?'':lado(g,v,d)}</div>`;
}
export const vista={pinta,viva:4000,atras:v=>{for(const k of ['hilo','perfil','busca'])if(v[k]){v[k]='';return true}return false},
  tras:(g,v,t)=>{const c=$('#an-nuevo',t.vistaN);if(c&&(v.foco||v.contesta)){v.foco=v.contesta='';c.focus({preventScroll:true})}}};
export const cuantas=g=>hilo(g).todo;
