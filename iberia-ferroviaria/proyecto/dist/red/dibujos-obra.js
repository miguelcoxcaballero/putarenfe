// Láminas técnicas de construcción y competencia: foto de la vía elegida, sección transversal acotada,
// regla de velocidad, diagrama de fases y barras de reparto. Colores planos y una sola letra.
import {esc,num} from './ui.js';
import {clamp,file} from './geo.js';
import {obj} from './piezas.js';

const MES=new Intl.DateTimeFormat('es-ES',{timeZone:'UTC',month:'short',year:'numeric'});
export const mes=iso=>{const d=new Date(String(iso||'').slice(0,10)+'T12:00Z');return Number.isFinite(d.getTime())?MES.format(d).replace(/\./g,'').replace(' de ',' '):'-'};
// Nombre de estación sin el apellido de homenaje, para rótulos.
export const corto=n=>String(n||'').replace(/-(Almudena Grandes|Clara Campoamor)\b/g,'').replace(/\s+[–—]\s+/g,' - ');
export const dura=m=>m<24?num(m)+(Math.round(m)===1?' mes':' meses'):num(m/12,1)+' años';
const CORTAS=['Estudio','Suelo','Plataforma','Vía','Energía','Pruebas'];
const f1=v=>Math.round(v*10)/10;
export const TINTA_VIA={std:'#1464d2',ib:'#d21f2e',met:'#b07708',mixto:'#12954a'};

/* ---------- Trenes reales ---------- */
let perfiles=null;
if(globalThis.document)import('./perfiles.js').then(m=>{perfiles=m}).catch(()=>{});
// Alzado del tren con su librea de la fecha. Sin imagen no se inventa ninguno.
export function tren(id,fecha,cls=''){
  let u='';try{u=perfiles?.perfil?.(id,fecha)||''}catch{}
  return u?`<img class="ob-tren ${cls}" src="${esc(u)}" alt="" decoding="async" draggable="false">`:'';
}
// El mismo tren en tres cuartos, con su sombra, para verlo en grande.
export function recorta(id,fecha,cls=''){
  let u='';try{u=perfiles?.recorte?.(id,fecha)||''}catch{}
  return u?`<img class="ob-recorte ${cls}" src="${esc(u)}" alt="" decoding="async" draggable="false">`:'';
}
// Modelo de ten fe que aprovecha una velocidad de diseño: [foto de taller, tope].
const ESCALA=[['2400',80],['440',100],['592',120],['449',160],['334',200],['120',250],['100',300],['106',330],['103',350]];
export const trenPara=(v,carga=false)=>'train-photos/'+(carga?'253':ESCALA.find(x=>v<=x[1])?.[0]||'103');

/* ---------- Vía ---------- */
// Fotografía de la vía que se contrata: columnas por ancho y filas por electrificación.
export function fotoVia({gauge='std',power='25kv',tracks=2},texto=''){
  const c=gauge==='mixto'?2:gauge==='std'||gauge==='met'?0:1,f=power==='no'?0:power==='25kv'?1:2;
  return `<div class="ob-foto-via" role="img" aria-label="${esc(texto||'Vía')}" style="background-image:url('${file('fototeca/vias/via-'+clamp(tracks,1,3)+'.webp')}');background-position:${c*50}% ${f*50}%"></div>`;
}
// Sección transversal acotada, a 20 unidades por metro.
export function seccion({gauge='std',power='25kv',tracks=2,speed=250}){
  const K=21,cx=210,y=132,dos=tracks>1,eje=speed>300?4.7:speed>250?4.5:speed>160?4.3:4,plat=(dos?eje:0)+(speed>250?9.3:speed>160?8.3:7.6),ejes=dos?[cx-eje*K/2,cx+eje*K/2]:[cx],ancho=gauge==='ib'?1.668:gauge==='met'?1:1.435,tinta=TINTA_VIA[gauge]||TINTA_VIA.std;
  // Testero de un tren de alta velocidad a escala dentro del gálibo: 2,9 m de ancho y 3,9 de alto.
  const frente=x=>`<g transform="translate(${f1(x)} ${y-16})"><path d="M-29-6-31-40C-31-64-19-80 0-80S31-64 31-40L29-6 23 0H-23z" fill="#5b064b"/><path d="M-20-46C-20-62-12-70 0-70S20-62 20-46L16-40H-16z" fill="#2a0c25"/><path d="M-27-29h12l-3 6h-8zM27-29H15l3 6h8z" fill="#fffdf8"/><path d="M-11-12H11V-5H-11z" fill="#2a0c25"/></g>`;
  const P=plat*K/2,via=x=>{const a=ancho*K/2,r=[x-a,x+a];if(gauge==='mixto')r.push(x-a+1.668*K);
    return `<path d="M${f1(x-27)} ${y-9}h54v5h-54z" fill="#d9cfbf"/>${frente(x)}${r.map(q=>`<path d="M${f1(q-1.6)} ${y-15}h3.2v6h-3.2z" fill="${tinta}"/>`).join('')}<path d="M${f1(x-35)} ${y-16}v-64q0-24 24-26h22q24 2 24 26v64z" fill="none" stroke="#35062c" stroke-dasharray="4 3" opacity=".6"/>`};
  const poste=(x,s)=>{const c=s<0?ejes[0]:ejes.at(-1);return `<path d="M${f1(x)} ${y}V18" stroke="#35062c" stroke-width="3"/><path d="M${f1(x)} 24H${f1(c)}M${f1(x)} 46 ${f1(c+s*14)} 24" stroke="#35062c" fill="none"/><circle cx="${f1(c)}" cy="27" r="2.4" fill="#e14924"/><path d="m${f1(c-9)} 35 9-8 9 8" fill="none" stroke="#35062c" stroke-width="1.5"/>`};
  const cota=(a,b,h,t)=>`<path d="M${f1(a)} ${h-5}v10M${f1(b)} ${h-5}v10M${f1(a)} ${h}H${f1(b)}" stroke="#75596b"/><text x="${f1((a+b)/2)}" y="${h+17}" text-anchor="middle">${t}</text>`;
  return `<svg class="ob-seccion" viewBox="0 8 420 184" role="img" aria-label="Sección de la plataforma, ${num(plat,1)} metros de ancho${dos?' y '+num(eje,1)+' entre ejes':''}">
    <path d="M0 184 ${f1(cx-P-62)} 184 ${f1(cx-P)} ${y+12}H${f1(cx+P)}L${f1(cx+P+62)} 184H420v16H0z" fill="#e6dac4"/><path d="M${f1(cx-P)} ${y+12}H${f1(cx+P)}L${f1(cx+P-9)} ${y+4}H${f1(cx-P+9)}z" fill="#c2b49c"/>
    <path d="M${f1(ejes[0]-52)} ${y+4}l16-13H${f1(ejes.at(-1)+36)}l16 13z" fill="#968a7c"/>${ejes.map(via).join('')}
    ${power!=='no'?poste(ejes[0]-3.35*K,-1)+(dos?poste(ejes[1]+3.35*K,1):''):''}
    ${dos?cota(ejes[0],ejes[1],y+18,num(eje,1)+' m'):''}${dos?'':cota(cx-P,cx+P,y+20,num(plat,1)+' m')}</svg>`;
}

/* ---------- Regla de velocidad ---------- */
const MIN=60,MAX=350,pos=v=>(100*(clamp(v,MIN,MAX)-MIN)/(MAX-MIN)).toFixed(2);
export const regla=v=>`<div class="ob-regla-v" id="ob-regla" style="--v:${pos(v)}%"><input type="range" min="${MIN}" max="${MAX}" value="${v}" step="5" data-track="speed" id="design-speed" aria-label="Velocidad de diseño, en kilómetros por hora">
  <span class="ob-escala" aria-hidden="true">${Array.from({length:30},(_,i)=>60+i*10).map(k=>`<i class="${k%50?'':'m'}" style="left:${pos(k)}%">${k%50?'':`<b>${k}</b>`}</i>`).join('')}</span><span class="ob-marca" aria-hidden="true"></span></div>`;
export const posicion=pos;
/* ---------- Andén orientado ---------- */
// Gira un instrumento arrastrando y avisa al control accesible que lleva dentro.
function agarra(caja,entrada,angulo){
  if(!caja||!entrada)return;
  const mide=e=>{const v=angulo(e,caja.getBoundingClientRect());if(+entrada.value===v)return;entrada.value=v;entrada.dispatchEvent(new Event('input',{bubbles:true}))};
  caja.addEventListener('pointerdown',e=>{if(e.button)return;caja.setPointerCapture(e.pointerId);caja.classList.add('girando');mide(e)});
  caja.addEventListener('pointermove',e=>{if(caja.classList.contains('girando'))mide(e)});
  const suelta=()=>{if(!caja.classList.contains('girando'))return;caja.classList.remove('girando');entrada.dispatchEvent(new Event('change',{bubbles:true}))};
  caja.addEventListener('pointerup',suelta);caja.addEventListener('pointercancel',suelta);
}
export const animaBrujula=()=>agarra(document.querySelector('.ob-compas'),document.getElementById('axis-slider'),(e,r)=>
  (Math.round(Math.atan2(e.clientX-r.left-r.width/2,-(e.clientY-r.top-r.height/2))*180/Math.PI)+360)%180);
export function brujula(az,sugerido){
  const q=(a,r)=>{const g=(a-90)*Math.PI/180;return f1(120+r*Math.cos(g))+' '+f1(120+r*Math.sin(g))},t=[];
  for(let a=0;a<360;a+=5)t.push(`<path d="M${q(a,a%90?a%30?103:99:95)}L${q(a,108)}" stroke-width="${a%30?1:2}"/>`);
  return `<svg class="ob-brujula" viewBox="0 0 240 240" aria-hidden="true"><circle cx="120" cy="120" r="108" fill="#fffdf8" stroke="#35062c" stroke-width="1.5"/><g stroke="#35062c">${t.join('')}</g>
    <path d="M${q(sugerido,94)}L${q(sugerido+180,94)}" stroke="#1b7a4b" stroke-width="2" stroke-dasharray="6 5"/><path d="M0 0h10l-5 9z" fill="#1b7a4b" transform="rotate(${sugerido} 120 120) translate(115 14)"/>
    <g id="ob-anden" style="transform:rotate(${az}deg)"><path d="M113 18v204M127 18v204" stroke="#35062c" stroke-width="2"/><path d="M120 18v204" stroke="#35062c" stroke-width="20" stroke-dasharray="2 7" opacity=".4"/><path d="M90 62h17v116H90zM133 62h17v116h-17z" fill="#5b064b"/><path d="M105 62v116M135 62v116" stroke="#f3b04a" stroke-width="2"/></g>
    <g class="ob-rumbo"><text x="120" y="40" class="n">N</text><text x="205" y="125">E</text><text x="120" y="210">S</text><text x="35" y="125">O</text></g></svg>`;
}

/* ---------- Obra: fotografía de la fase y diagrama ---------- */
const LIMITES=[0,.07,.15,.65,.82,.93,1];
export const faseNum=(n,hecha)=>{if(hecha)return 6;const i=LIMITES.findIndex((x,i)=>n<LIMITES[i+1]);return i<0?5:i};
const FOTO_FASE=['evento-fondos','evento-fondos','mega-teruel','tech-bateadora','tech-bateadora','tech-ultrasonidos','mega-mediterraneo'];
export const fotoFase=k=>'rescate/'+FOTO_FASE[k];
// Siete fases sobre el calendario. Las hechas van llenas, la actual a medias y la raya es hoy.
export function diagrama(inicio,fin,hoy,avance,nombres,hecha=false){
  const k=faseNum(avance,hecha),d=s=>Date.parse(String(s).slice(0,10)),a=d(inicio),b=Math.max(d(fin||hoy),d(hoy),a+864e5),T=b-a,h=clamp((d(hoy)-a)/T,0,1);
  // La parte hecha acaba hoy y el resto se reparte hasta la apertura.
  const x=v=>hecha?v:avance<=0?v:v<=avance?v/avance*h:h+(v-avance)/(1-avance)*(1-h);
  const años=[];for(let y=new Date(a).getUTCFullYear()+1;y<=new Date(b).getUTCFullYear();y++)años.push([y,(Date.UTC(y,0,1)-a)/T]);
  const paso=Math.ceil(años.length/5)||1;
  return `<div class="ob-fases" role="img" aria-label="${esc('Fase actual, '+nombres[k]+'. '+num(avance*100)+' por ciento')}"><div class="ob-anos" aria-hidden="true">${años.filter((_,i)=>i%paso===0&&años[i][1]<.9).map(([y,p])=>`<i style="left:${(p*100).toFixed(1)}%">${y}</i>`).join('')}</div>
    ${nombres.slice(0,6).map((t,i)=>{const p=x(LIMITES[i]),q=x(LIMITES[i+1]),m=i<k?1:i===k?clamp((avance-LIMITES[i])/(LIMITES[i+1]-LIMITES[i]),0,1):0;
      return `<div class="${i<k?'hecha':i===k?'ahora':''}"><b>${esc(CORTAS[i]||t)}</b><span><i style="left:${(p*100).toFixed(1)}%;width:${Math.max(.8,(q-p)*100).toFixed(1)}%;--m:${(m*100).toFixed(0)}%"></i></span></div>`}).join('')}
    ${hecha?'':`<span class="ob-hoy" style="--h:${h.toFixed(4)}" aria-hidden="true"></span>`}</div>`;
}

/* ---------- Piezas comunes ---------- */
// Barra horizontal partida: [color, parte, nombre, texto].
export const reparto=(lista,cls='')=>`<div class="ob-partes ${cls}"><div>${lista.map(([c,v,n])=>v>.001?`<i style="flex-grow:${v.toFixed(4)};background:${c}" title="${esc(n)}"></i>`:'').join('')}</div><p>${lista.map(([c,v,n,t=''])=>`<span style="--c:${c}"><b>${esc(t)}</b><small>${esc(n)}</small></span>`).join('')}</p></div>`;
export const cifra=(o,v,n,tono='',dentro=false)=>`<span class="ob-cifra ${tono}" title="${esc(n)}" aria-label="${esc(n+', '+v)}">${o?obj(o,22):''}<b>${esc(v)}</b>${dentro?`<small>${esc(n)}</small>`:''}</span>`;
export const boton=({accion,id='',texto,dato='',no=false,cls='',nombre=''})=>`<button type="button" class="btn ${cls||'primary'} ob-boton" data-do="${accion}" data-id="${esc(id)}"${nombre?` aria-label="${esc(nombre)}"`:''}${no?' disabled aria-disabled="true"':''}><span>${esc(texto)}</span>${dato?`<b>${esc(dato)}</b>`:''}</button>`;
export const hojas=(accion,i,n)=>n<2?'':`<nav class="ob-hojas" aria-label="Páginas"><button type="button" data-do="${accion}" data-id="${i-1}" aria-label="Anterior"${i?'':' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button><span>${i+1} / ${n}</span><button type="button" data-do="${accion}" data-id="${i+1}" aria-label="Siguiente"${i<n-1?'':' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button></nav>`;
// Contrato: imagen a sangre, cuatro datos y la firma.
export function contrato(g,{titulo,imagen,datos,texto='Firmar',accion,sonido=''}){
  g.modal('ob-contrato',titulo,`<div class="ob-contrato-foto">${imagen}</div><div class="ob-contrato-datos">${datos.map(q=>cifra(q[0],q[1],q[2],q[3]||'',true)).join('')}</div>
    <div class="ob-contrato-pie"><button type="button" class="btn" data-do="close-modal">Cancelar</button><button type="button" class="btn primary" data-do="confirm">${esc(texto)}</button></div>`,'medium',{submit:accion,confirmSound:sonido});
}
