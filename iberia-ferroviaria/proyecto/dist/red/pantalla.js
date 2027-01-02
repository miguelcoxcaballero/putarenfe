// Las pantallas de estación dentro de los menús: mismo motor, misma letra y mismos colores que
// las del visor 3D (complementos/pantallas/adif.js). Todo lo que sea una hora de tren va aquí.
//
//   salidas({filas,filasVisibles,minuto,fecha,estacion,zona,acceso,accion,clave})   llegadas({...})
//   anden({numero,tren,minuto,fecha,alto,accion,clave})                              hora({minuto})
//
// filas: {id,dep,arrival,delay,destination,origin,product,number,platform,line,local,stops:[{n,t}]}
// (es lo que devuelve board() de circulacion.js). Con `accion`, cada fila es un botón data-do/data-id.
// `minuto` puede ser una función: la hora y los segundos corren solos.
import {tablero,via,reloj,cargaLetra,hora as hh} from '../complementos/pantallas/adif.js';
import {esc} from './ui.js';

const vivas=new Map();let turno=0,serie=0,letra=false;
const valor=m=>typeof m==='function'?m():m??0;
const quieto=()=>globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches;
const frase=(r,llega)=>`${hh(llega?r.arrival:r.dep)}, ${r.product||''} ${r.number||''} ${llega?'de '+(r.origin||''):'a '+(r.destination||'')}${r.delay>0?', nueva hora '+hh((llega?r.arrival:r.dep)+r.delay):''}${r.platform?', vía '+r.platform:''}`;

function monta(tipo,o,aspecto,dentro,nombre){
  const k=o.clave||'p'+(++serie);vivas.set(k,{tipo,o});arranca();
  return `<div class="pantalla-adif ${o.cls||''}" style="aspect-ratio:${aspecto}"><canvas data-pantalla="${esc(k)}" role="img" aria-label="${esc(nombre)}"></canvas>${dentro}</div>`;
}
const lista=modo=>o=>{
  const n=o.filasVisibles||Math.max(1,o.filas.length),ancho=o.compacta===true?820:o.compacta||1280,llega=modo==='llegadas';
  const filas=o.filas.slice(o.desde||0,(o.desde||0)+n);
  const botones=o.accion?`<div class="pantalla-filas" style="--n:${n+1}">${filas.map((r,i)=>`<button type="button" style="--i:${i+1}" data-do="${esc(o.accion)}" data-id="${esc(r.ref??r.id)}" aria-label="${esc(frase(r,llega))}"></button>`).join('')}</div>`:'';
  return monta('lista',{...o,filas,modo,n},`${ancho}/${80*(n+1)}`,botones,(llega?'Llegadas':'Salidas')+(o.estacion?' de '+o.estacion:'')+(o.accion?'':': '+filas.map(r=>frase(r,llega)).join('; ')));
};
export const salidas=lista('salidas');
export const llegadas=lista('llegadas');
export const anden=o=>monta('anden',o,`960/${o.alto||135}`,o.accion?`<button type="button" class="pantalla-entera" data-do="${esc(o.accion)}" data-id="${esc(o.tren?.ref??o.tren?.id??'')}" aria-label="${esc(o.tren?frase(o.tren):'Vía '+(o.numero||''))}"></button>`:'','Vía '+(o.numero||'')+(o.tren?', '+frase(o.tren):''));
export const hora=(o={})=>monta('hora',o,'290/80','','Hora');

function arranca(){
  if(turno||typeof requestAnimationFrame==='undefined')return;
  if(!letra)cargaLetra().then(()=>{letra=true;for(const q of vivas.values())q.sello=''});
  let antes=0;
  const vuelta=T=>{
    turno=requestAnimationFrame(vuelta);
    if(T-antes<66)return;antes=T;
    const hay=document.querySelectorAll('canvas[data-pantalla]');
    if(!hay.length){if(!vivas.espera)vivas.espera=T;if(T-vivas.espera>1500){cancelAnimationFrame(turno);turno=0;vivas.clear();vivas.espera=0}return}
    vivas.espera=0;
    for(const c of hay){
      const q=vivas.get(c.dataset.pantalla);if(!q||!c.clientWidth)continue;
      const d=Math.max(q.o.nitidez||1,Math.min(2,globalThis.devicePixelRatio||1)),W=Math.round(c.clientWidth*d),H=Math.round(c.clientHeight*d),m=valor(q.o.minuto),t=quieto()?null:T;
      const sello=[W,H,Math.floor(m*60),t==null?'':Math.floor(T/66)].join();
      if(q.sello===sello&&q.lienzo===c)continue;q.sello=sello;q.lienzo=c;
      if(c.width!==W||c.height!==H){c.width=W;c.height=H}
      const g=c.getContext('2d',{alpha:false}),f=valor(q.o.fecha);
      // El tablero reparte las filas por la proporción: se fija la que se pidió, o llena el hueco con `ajusta`.
      if(q.tipo==='lista')tablero(g,W,q.o.ajusta?H:W*80*(q.o.n+1)/(q.o.compacta===true?820:q.o.compacta||1280),{...q.o,minuto:m,fecha:f,t});
      else if(q.tipo==='anden')via(g,W,H,{numero:q.o.numero,tren:q.o.tren&&{falta:q.o.tren.dep+(q.o.tren.delay||0)-m,...q.o.tren},minuto:m,fecha:f,t});
      else reloj(g,W,H,{minuto:m});
    }
  };
  turno=requestAnimationFrame(vuelta);
}
