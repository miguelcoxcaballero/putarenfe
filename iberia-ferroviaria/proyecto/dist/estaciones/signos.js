// Pictogramas de la visita: los mismos de los menús, los cuatro que faltaban y los gestos de la ayuda.
import {picto,PICTOS} from '../red/pictos.js';
import {icon as linea} from './icons.js';
const IGUAL={overview:'capa',facade:'estacion',hall:'viajeros',platforms:'anden',security:'maleta',train:'tren-av',timetable:'panel',daylight:'dia',moon:'noche','sound-on':'sonido','sound-off':'silencio',help:'ayuda',
  search:'lupa',camera:'ojo',eye:'ojo',cab:'maquinista',seat:'plaza',doors:'puerta',pantograph:'catenaria',cargo:'contenedor',landscape:'montana',route:'via',clock:'reloj',up:'escalera',city:'ciudad',settings:'engranaje',plan:'mapa',play:'seguir',pause:'pausa',new:'plus',
  lift:'ascensor',stairs:'escalera',metro:'metro',ticket:'taquilla',garden:'hoja',work:'casco',shop:'tienda',toilet:'aseo',bus:'autobus',parking:'aparcamiento',food:'cafe',door:'salir',build:'llave',hecho:'check'};
const PROPIO={
  cut:'<path fill-rule="evenodd" d="M24 4 44 14v30H4V14zM24 9.500 10 16.500V22h28v-5.500zM10 27v12h11V27zm17 0v12h11V27z"/>',
  walk:'<circle cx="28" cy="7" r="4.500"/><path fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="m14 25 4-7 8-3 2 12-7 7-5 9m12-16 6 7 2 9M27 17l5 6 6 1"/>',
  sunset:'<path d="M12 31a12 12 0 0 1 24 0zM4 34h40v4H4zm8 7h24v3H12zM22 6h4v8h-4zM7.500 16.300l2.800-2.800 5 5-2.800 2.800zm33 0-2.800-2.800-5 5 2.800 2.800z"/>',
  pin:'<path fill-rule="evenodd" d="M24 3a15 15 0 0 1 15 15c0 11-15 27-15 27S9 29 9 18A15 15 0 0 1 24 3zm0 9.500a5.500 5.500 0 1 0 0 11 5.500 5.500 0 0 0 0-11z"/>',
  roof:'<path d="M24 6 3 21.500l3 4L24 12.300l18 13.200 3-4zM24 17 10 27.300V42h28V27.300z"/>',
  off:'<path d="M24 6 3 21.500l3 4L24 12.300l18 13.200 3-4z"/><path fill="none" stroke="currentColor" stroke-width="3.500" d="M11.700 28v12.300h24.600V28"/>',
  pared:'<path d="M4 8h18v9H4zm22 0h18v9H26zM4 20h8v9H4zm12 0h16v9H16zm20 0h8v9h-8zM4 32h18v9H4zm22 0h18v9H26z"/>',
  losas:'<path d="M14 10h9l-2 9H10.500zm12 0h9l3.500 9H28zM9.500 22h11l-2 15H3.500zm18.500 0h11.500l6 15H30z"/>',
  zona:'<path fill-rule="evenodd" d="M24 3 41 9v13c0 11-7 18-17 23C14 40 7 33 7 22V9zm-2.500 29L35 18.500l-3.300-3.300L21.500 25.400l-5-5-3.300 3.300z"/>',
  mover:'<path d="m24 2 9 10h-6v9h9v-6l10 9-10 9v-6h-9v9h6l-9 10-9-10h6v-9h-9v6L2 24l10-9v6h9v-9h-6z"/>',
  rotar:'<path fill="none" stroke="currentColor" stroke-width="5.500" d="M38.500 30A15.500 15.500 0 1 1 35 13"/><path d="M42 4v17H25z"/>',
  basura:'<path fill-rule="evenodd" d="M18 4h12l2 4h9v5H7V8h9zM10 16h28l-2.500 28h-23zm8 5 1 18h3l-1-18zm9 0-1 18h3l1-18z"/>',
  info:'<path fill-rule="evenodd" d="M24 4a20 20 0 1 1 0 40 20 20 0 0 1 0-40zm-3 17v14h6V21zm3-9.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z"/>'
};
export const icon=(n,lado=22)=>{
  if(PROPIO[n])return `<svg class="picto" viewBox="0 0 48 48" width="${lado}" height="${lado}" fill="currentColor" aria-hidden="true">${PROPIO[n]}</svg>`;
  const k=IGUAL[n];return k&&PICTOS[k]?picto(k,lado):linea(n,lado);
};
// Dibujos de gesto: ratón, dedos y teclas.
const G=(d,w=132,h=84)=>`<svg class="gesto" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const raton=b=>`<rect x="47" y="14" width="38" height="58" rx="19"/>${b===0?'<path class="lleno" d="M64.500 15.300V38H48.300v-5a17.700 17.700 0 0 1 16.200-17.700z"/>':b===2?'<path class="lleno" d="M67.500 15.300V38h16.200v-5a17.700 17.700 0 0 0-16.200-17.700z"/>':''}<path d="M47 39h38M66 14v25"/>${b===1?'<rect class="lleno" x="61" y="20" width="10" height="16" rx="5"/>':''}`;
const dedo=(x,y)=>`<circle class="lleno" cx="${x}" cy="${y}" r="10"/><circle cx="${x}" cy="${y}" r="16"/>`;
const punta=(x,y,a)=>`<path class="vivo" d="m-8-7 8 7-8 7" transform="translate(${x} ${y}) rotate(${a})"/>`;
const flecha=(x,y,X,Y)=>{const a=Math.atan2(Y-y,X-x)*180/Math.PI;return `<path class="vivo" d="M${x} ${y}L${X} ${Y}"/>${punta(X,Y,a)}`};
const arco=`<path class="vivo" d="M14 58c10 18 94 18 104 0"/>${punta(118,58,-62)}${punta(14,58,242)}`;
const arco2=`<path class="vivo" d="M14 26c-8 20-4 34 6 44m98-44c8 20 4 34-6 44"/>${punta(20,70,48)}${punta(112,70,132)}`;
export const tecla=(t,ancho=false)=>`<kbd class="tecla${ancho?' ancha':''}">${t}</kbd>`;
export const GESTOS={
  girar:G(raton(0)+arco2),mover:G(raton(2)+flecha(36,43,14,43)+flecha(96,43,118,43)+flecha(106,30,106,12)+flecha(106,56,106,74)),
  acercar:G(raton(1)+flecha(106,38,106,14)+flecha(106,48,106,72)),pulsar:G(raton(0)+'<path class="vivo" d="M30 14l6 7M20 30l9 3M102 14l-6 7M112 30l-9 3"/>'),arrastrar:G(raton(0)+flecha(96,43,120,43)+flecha(36,43,12,43)),
  girarDedo:G(dedo(66,32)+arco),moverDedo:G(dedo(46,42)+dedo(86,42)+flecha(66,16,66,4).replace(/66 4/,'66 4')+flecha(22,42,8,42)+flecha(110,42,124,42)),
  acercarDedo:G(dedo(48,54)+dedo(84,30)+flecha(30,66,14,77)+flecha(102,18,118,7)),pulsarDedo:G(dedo(66,42)+'<path class="vivo" d="M30 18l9 7M24 42h10M102 18l-9 7M108 42H98"/>'),arrastrarDedo:G(dedo(66,42)+flecha(92,42,118,42)+flecha(40,42,14,42)),
  palanca:G('<circle cx="66" cy="42" r="34"/><circle class="lleno" cx="76" cy="32" r="14"/>'+flecha(96,14,112,2))
};
