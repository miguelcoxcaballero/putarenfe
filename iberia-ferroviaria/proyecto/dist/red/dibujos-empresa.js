// Lo que comparten el parque, las cuentas y Trenes Pop: el tren de perfil y el paso de página.
import {perfil as ruta,recorte} from './perfiles.js';
import {esc,icon,disabled} from './ui.js';
export const lim=(n,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(+n)?+n:a));
// Alzado de 50 metros a 28 px por metro, con el morro a la derecha y las ruedas en el borde inferior.
// Si la serie aún no lo tiene, ocupa su sitio la foto de taller, recortada.
export const perfil=(g,m,dia)=>{const src=ruta(m.id,dia);return src?`<img class="em-perfil" src="${src}" width="1400" height="140" alt="" decoding="async" draggable="false">`:g.photos.image('train-photos/'+m.photo,dia,'','em-perfil-foto')};
// El coche de cabeza entero, del mismo alzado y a la misma escala: cabe donde no entran los 50 metros.
export const cabeza=(g,m,dia)=>{const src=ruta(m.id,dia);return src?`<img class="em-perfil" src="${src.replace('/perfiles/','/coches/')}" alt="" decoding="async" draggable="false">`:g.photos.image('train-photos/'+m.photo,dia,'','em-perfil-foto')};
// El tren en tres cuartos, sin fondo. Si falta su recorte, la foto de taller de esa misma serie.
export const tresCuartos=(g,m,dia)=>{const src=recorte(m.id,dia);return src?`<img class="em-recorte" src="${src}" width="960" height="540" alt="" decoding="async" draggable="false">`:g.photos.image('train-photos/'+m.photo,dia,'','em-perfil-foto')};
export const conPerfil=(m,dia)=>!!ruta(m.id,dia);
// Anterior, número de página y siguiente. Con una sola página no aparece.
export const paginas=(accion,n,de,{antes='Anterior',despues='Siguiente',paso=i=>i}={})=>de<2?'':`<nav class="em-paginas" aria-label="Páginas"><button type="button" data-do="${accion}" data-id="${esc(paso(n-1))}" aria-label="${antes}"${disabled(n<1)}>${icon('chevron-left',24)}</button><span>${n+1}<small> / ${de}</small></span><button type="button" data-do="${accion}" data-id="${esc(paso(n+1))}" aria-label="${despues}"${disabled(n>=de-1)}>${icon('chevron-right',24)}</button></nav>`;
