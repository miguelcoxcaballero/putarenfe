// Ventanas grandes: ocupan el mapa y dejan ver sus bordes. Aquí viven las piezas que las hacen visuales.
import {project} from './geo.js';
import {esc,icon,ib,num,ratio} from './ui.js';

// Lo que se consulta va en ventana grande. Lo que se señala sobre el mapa sigue en la ficha lateral.
export const GRANDES=new Set('lines schedules dispatch projects stations slots rivals fleet model finances goals campaign direction commissions policies measure platform annual achievements boardroom guide cargo'.split(' '));

// Encaje de media/relieve-base.webp en las coordenadas del atlas.
const S=1.7736933467812335,X0=-283.8647015228477+(120-1471.5)/S,Y0=-4868.425103954164+(220-1168.5)/S,W=2640/S,H=1800/S;
const BASE=new URL('media/relieve-base.webp',import.meta.url).href;
const r1=v=>Math.round(v*10)/10;
function traza(puntos,paso){
  let d='',ux=1e9,uy=1e9;const n=puntos.length-1;
  puntos.forEach((p,i)=>{
    const [x,y]=project(p);
    if(i&&i<n&&Math.hypot(x-ux,y-uy)<paso)return;
    d+=(i?'L':'M')+r1(x)+' '+r1(y);ux=x;uy=y;
  });
  return d;
}
// Mapa en miniatura con el relieve del juego. `hecho` pinta en firme la parte terminada.
export function mapita(rutas,{color='#ffb643',hecho=1,prop=16/9,min=190}={}){
  const pts=rutas.flat().map(project);if(!pts.length)return '';
  let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;
  for(const [x,y] of pts){a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)}
  let w=Math.max(min,(c-a)*1.35,(d-b)*1.5*prop),h=w/prop;
  if(w>W){w=W;h=w/prop}if(h>H){h=H;w=h*prop}
  const x=Math.max(X0,Math.min(X0+W-w,(a+c-w)/2)),y=Math.max(Y0,Math.min(Y0+H-h,(b+d-h)/2));
  const lineas=rutas.filter(r=>r.length>1).map(r=>traza(r,w/170)),k=Math.max(0,Math.min(1,hecho));
  const ps=(cls,mas='')=>lineas.map(q=>`<path class="${cls}" d="${q}" ${mas}/>`).join('');
  return `<svg class="mapita" viewBox="${r1(x)} ${r1(y)} ${r1(w)} ${r1(h)}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style="--trazo:${esc(color)};--grueso:${r1(w/80)}">
    <image href="${BASE}" x="${X0.toFixed(2)}" y="${Y0.toFixed(2)}" width="${W.toFixed(2)}" height="${H.toFixed(2)}"/>
    ${ps('fondo')}${k<1?ps('falta'):''}${k>0?ps('hecho',`pathLength="1" stroke-dasharray="${k===1?'none':k.toFixed(3)+' 2'}"`):''}</svg>`;
}
// Ficha con imagen: la imagen manda y el texto cabe en dos líneas.
export const ficha=({accion,id='',imagen='',titulo,nota='',pie='',cls='',marca=''})=>`<button type="button" class="ficha ${cls}" data-do="${accion}" data-id="${esc(id)}">
  <span class="ficha-foto">${imagen}${marca?`<em>${esc(marca)}</em>`:''}</span><span class="ficha-texto"><b>${esc(titulo)}</b>${nota?`<small>${esc(nota)}</small>`:''}${pie}</span></button>`;
export const galeria=(lista,cls='')=>`<div class="galeria ${cls}">${lista.join('')}</div>`;
export const avance=(n,texto,cls='')=>`<span class="ficha-avance">${ratio(n,cls,texto)}<span><small>${esc(texto)}</small><b>${num(n*100,0)} %</b></span></span>`;
// Barras horizontales desde una misma base, una por concepto.
export function barras(filas,color,formato){
  const max=Math.max(1e-9,...filas.map(f=>Math.abs(f[1])));
  return `<div class="barras">${filas.map(([k,v])=>`<div title="${esc(k+': '+formato(v))}"><span>${esc(k)}</span><i><u style="width:${(100*Math.abs(v)/max).toFixed(1)}%;background:${color}"></u></i><b>${esc(formato(v))}</b></div>`).join('')}</div>`;
}
// Estaciones con foto propia en los menús.
const FOTOS=new Set(['03216','04040','13200','17000','51003','54413','60000','65000','71801','79400','92102']);
export const fotoEstacion=id=>FOTOS.has(String(id))?`<img src="${new URL('media/estaciones/'+id+'.webp',import.meta.url).href}" alt="" loading="lazy" decoding="async">`:'';
export const cruz=()=>ib('close-panel','Cerrar','x','','close');
export {icon};
