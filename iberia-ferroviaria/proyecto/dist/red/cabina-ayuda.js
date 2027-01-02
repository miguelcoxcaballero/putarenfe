// Ayuda: recortes del propio juego con la mano haciendo el gesto, el teclado y los términos.
import {file} from './geo.js';
const mano='<path d="M0 0c3 0 5 2 5 5v14l3-1c2 0 4 1 4 2 3-1 5 0 5 2 3 0 4 1 4 4v7c0 8-4 13-11 13H3c-5 0-8-3-10-7l-6-11c-1-3 2-5 5-3l3 3V5c0-3 2-5 5-5z"/>';
// [texto, recorte, mano, lo que abre «Hacer»]
const GESTOS=[
  ['Crear línea','linea',`<g class="ay-une">${mano}</g>`,'new-line|'],
  ['Construir','obra',`<g class="ay-obra">${mano}</g>`,'build|'],
  ['Mejorar estaciones','estacion','','stations|'],
  ['Mover el mapa','mapa',`<g class="ay-mueve">${mano}</g>`,''],
  ['Acelerar el tiempo','velocidad',`<g class="ay-toca"><g transform="rotate(180)">${mano}</g></g>`,'ridership'],
  ['Ganar dinero','caja','','finances|']
];
// La velocidad se guía sobre la barra: la ayuda, suelta o en la tableta, se aparta para dejarla ver.
globalThis.document?.addEventListener('click',e=>{
  if(!e.target.closest?.('.ay-gestos [data-id="ridership"]'))return;
  setTimeout(()=>{const g=globalThis.iberia,t=document.querySelector('#tableta');if(g.modalName==='help')g.closeModal();if(t&&t.dataset.estado!=='asoma')g.do('tab-cierra')},0);
});
export const gestos=()=>{
  const juega=!!globalThis.iberia?.ready;
  return `<ol class="ay-gestos">${GESTOS.map(([t,k,s,h])=>`<li><figure><img src="${file('red/media/ayuda/'+k+'.webp')}" alt="">${s?`<svg viewBox="0 0 240 134" preserveAspectRatio="${k==='velocidad'?'xMidYMax':'xMidYMid'} slice" aria-hidden="true">${s}</svg>`:''}</figure><div><b>${t}</b>${juega&&h?`<button type="button" class="btn" data-do="hacer" data-id="${h}" aria-label="Hacer: ${t}">Hacer</button>`:''}</div></li>`).join('')}</ol>`;
};

const TECLAS=[
  [['Esc',1.300,'Menú'],['1',1,'1×'],['2',1,'6×'],['3',1,'30×'],['4',1,'2 h'],['5',1,'4 h'],['6'],['7'],['8'],['9'],['0'],['+',1,'Acercar'],['−',1,'Alejar']],
  [['Tab',1.600],['Q'],['W'],['E'],['R'],['T',1,'Inclinar'],['Y'],['U'],['I'],['O'],['P',1,'Prensa'],['?',1.700,'Ayuda']],
  [['Inicio',1.900,'Todo el mapa'],['A'],['S'],['D'],['F',1,'Buscar'],['G'],['H'],['J'],['K'],['L',1,'Línea'],['Intro',2.400]],
  [['Mayús',2.300],['Z'],['X'],['C'],['V'],['B',1,'Obra'],['N',1,'Norte'],['M',1,'Capas'],[','],['.'],['↑',1,'Mover'],['']],
  [['Ctrl S',2.300,'Guardar'],['',1.400],['Espacio',5.600,'Pausa'],['',1],['←',1,''],['↓',1,''],['→',1,'']]
];
export const teclado=()=>`<div class="cab-teclas" role="img" aria-label="Teclado. ${TECLAS.flat().filter(t=>t[2]).map(t=>t[0]+': '+t[2]).join('. ')}">${TECLAS.map(f=>`<div>${f.map(([t,w=1,n])=>`<kbd style="grid-column:span ${Math.round(w*10)}"${n!==undefined?' class="cab-util"':''}><b>${t}</b>${n?`<span>${n}</span>`:''}</kbd>`).join('')}</div>`).join('')}</div>`;

const carril=(x,w,t)=>`<path d="M${x-w/2-8} 60h${w+16}M${x-w/2-4} 60v-3l2-2V44h-4v-4h12v4h-4v11l2 2v3M${x+w/2-4} 60v-3l2-2V44h-4v-4h12v4h-4v11l2 2v3"/><path class="cab-rojo" d="M${x-w/2+3} 28h${w-6}M${x-w/2+3} 24v8M${x+w/2-3} 24v8"/><text x="${x}" y="18">${t}</text>`;
const TERMINOS=[
  ['Ancho de vía','Métrico, internacional e ibérico, en metros.',carril(40,32,'1,000')+carril(120,46,'1,435')+carril(204,54,'1,668')],
  ['Ancho variable','El eje cambia de ancho al pasar despacio por el cambiador.','<path d="M8 60h92q20 0 28 6h104M8 28h92q20 0 28-6h104"/><path class="cab-rojo" d="M50 28v32M190 22v44"/><path d="M42 24h16M42 64h16M182 18h16M182 70h16"/>'],
  ['Catenaria','25 kV en alta velocidad y 3 kV en la red convencional.','<path d="M10 12h220M10 26h220M70 12v14M130 12v14M190 12v14"/><path class="cab-rojo" d="m96 54 16-26h20l-16 26"/><path d="M50 70V60q0-6 6-6h116q16 2 24 16z"/>'],
  ['TEU','Un contenedor de 20 pies. Uno de 40 ocupa dos.','<path d="M30 20h66v34H30zM42 26v22M54 26v22M66 26v22M84 26v22M112 20h100v34H112zM162 20v34M22 60h196M44 66h.100M196 66h.100"/><circle cx="48" cy="66" r="5"/><circle cx="192" cy="66" r="5"/>'],
  ['Bo′Bo′, Co′Co′','Dos o tres ejes motores en cada bogie.','<path d="M14 44V24q0-8 8-8h78v28zM134 44V24q0-8 8-8h88v28z"/><g class="cab-rojo"><circle cx="30" cy="56" r="8"/><circle cx="50" cy="56" r="8"/><circle cx="72" cy="56" r="8"/><circle cx="92" cy="56" r="8"/><circle cx="146" cy="56" r="7"/><circle cx="162" cy="56" r="7"/><circle cx="178" cy="56" r="7"/><circle cx="196" cy="56" r="7"/><circle cx="210" cy="56" r="7"/><circle cx="224" cy="56" r="7"/></g>'],
  ['PK','Distancia desde el origen de la línea.','<path d="M8 64h224M48 64V42M120 64V42M192 64V42M30 16h36v26H30zM102 16h36v26h-36zM174 16h36v26h-36z"/><text x="48" y="35">41</text><text x="120" y="35">42</text><text x="192" y="35">43</text>']
];
export const terminos=()=>`<dl class="cab-terminos">${TERMINOS.map(([t,x,s])=>`<div><svg viewBox="0 0 240 78" aria-hidden="true">${s}</svg><dt>${t}</dt><dd>${x}</dd></div>`).join('')}</dl>`;
