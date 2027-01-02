// Aplicaciones de la tableta y sus iconos, dibujados sobre una rejilla de 120 puntos.
import {esc,date,initial} from './ui.js';

// `modales` y `paneles` dicen qué ventanas del juego son esta aplicación; `hace`, la acción que la abre.
// Con `sola`, la tableta se abre aunque el juego llame a esa ventana desde otro sitio.
export const APPS={
  rail:{n:'El Raíl',hace:'paper',modales:['paper'],sola:true},
  anden:{n:'El Andén',paneles:['platform'],sola:true},
  pop:{n:'Trenes Pop',hace:'trenespop',modales:['trenespop'],sola:true},
  correo:{n:'Correo'},averias:{n:'Averías'},
  musica:{n:'Música',hace:'music',modales:['music']},
  calendario:{n:'Calendario',hace:'calendar',modales:['calendar']},
  tiempo:{n:'Tiempo'},mapas:{n:'Mapas'},fotos:{n:'Fotos'},recortes:{n:'Recortes'},
  ajustes:{n:'Ajustes',hace:'settings',modales:['settings','help','credits','sources']}
};
export const DOCK=['rail','anden','pop','correo','musica'];
export const REJILLA=['averias','calendario','tiempo','mapas','fotos','ajustes'];

// Superelipse |x|⁵ + |y|⁵ = 1: la esquina continua de los iconos de sistema.
const SQ=(()=>{let d='';for(let i=0;i<96;i++){const t=i/96*Math.PI*2,c=Math.cos(t),s=Math.sin(t),f=v=>60+60*Math.sign(v)*Math.abs(v)**.4;d+=(i?'L':'M')+f(c).toFixed(2)+' '+f(s).toFixed(2)}return d+'Z'})();
const caja=(fondo,dentro)=>`<svg class="tab-ico" viewBox="0 0 120 120" aria-hidden="true"><clipPath id="tab-sq"><path d="${SQ}"/></clipPath><g clip-path="url(#tab-sq)"><path fill="${fondo}" d="M0 0h120v120H0z"/>${dentro}</g></svg>`;
const DIBUJOS={
  rail:()=>caja('#fff',`<text x="8" y="76" font-family="Cabecera,Georgia,serif" font-weight="900" font-size="39" textLength="104" lengthAdjust="spacingAndGlyphs" fill="#070707">EL RAIL</text><path d="M83.500 42.500h8l6-9.500h-8z" fill="#c93a17"/>`),
  // Un bocadillo que es también el frente de un tren.
  anden:()=>caja('#5b064b',`<path fill="#fff" d="M36 24h48a16 16 0 0 1 16 16v34a16 16 0 0 1-16 16H62L44 104V90h-8a16 16 0 0 1-16-16V40a16 16 0 0 1 16-16z"/><path fill="#5b064b" d="M40 35h40a8 8 0 0 1 8 8v13H32V43a8 8 0 0 1 8-8z"/><circle cx="39" cy="73" r="6" fill="#e14924"/><circle cx="81" cy="73" r="6" fill="#e14924"/><path fill="#5b064b" d="M52 70h16v6H52z"/>`),
  pop:()=>caja('#13c1ac',`<g transform="translate(-15.500 -3.500) scale(2.080)"><path d="M19 26a11 11 0 0 1 10-9 13 13 0 0 1 24 6 10 10 0 0 1 1 20H19a9 9 0 1 1 0-17z" fill="#fff"/><path d="M31 25h13a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H31a3 3 0 0 1-3-3v-7a3 3 0 0 1 3-3zM31 32h13M31 38l-4 5m17-5 4 5" fill="none" stroke="#006e60" stroke-width="2.300" stroke-linecap="round"/></g>`),
  correo:()=>caja('#1f5f8f',`<path fill="#fff" d="M27 34h66a8 8 0 0 1 8 8v36a8 8 0 0 1-8 8H27a8 8 0 0 1-8-8V42a8 8 0 0 1 8-8z"/><path d="M23 39.500 54 66a9.500 9.500 0 0 0 12 0l31-26.500M23 81l23-21m51 21L74 60" fill="none" stroke="#1f5f8f" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round"/>`),
  averias:()=>caja('#d8321b',`<path fill="#fff" d="M53 24a8 8 0 0 1 14 0l31 56a8 8 0 0 1-7 12H29a8 8 0 0 1-7-12z"/><path fill="#d8321b" d="M55 46h10l-1.500 23h-7z"/><circle cx="60" cy="79" r="5.500" fill="#d8321b"/>`),
  musica:()=>caja('#e14924',`<path fill="#fff" d="M47 35.500 89 26a3 3 0 0 1 3.700 3v46.500a13.500 11.500 0 1 1-8-10.500V45.500L55 52v32.500A13.500 11.500 0 1 1 47 74z"/>`),
  calendario:g=>caja('#fff',`<path fill="#e14924" d="M0 0h120v36H0z"/><text x="60" y="26" text-anchor="middle" font-family="Panel IF,sans-serif" font-weight="600" font-size="20" fill="#fff">${esc(initial(date(g.s.date,'wd')))}</text><text x="60" y="99" text-anchor="middle" font-family="Panel IF,sans-serif" font-weight="500" font-size="64" letter-spacing="-2" fill="#35062c">${+g.s.date.slice(8)}</text>`),
  tiempo:()=>caja('#2b76ab',`<circle cx="45" cy="47" r="22" fill="#f8b84e"/><path fill="#fff" d="M46 91a17 17 0 0 1-1-34 23 23 0 0 1 43-3 19 19 0 0 1 1 37z"/>`),
  mapas:()=>caja('#dfe6c8',`<path fill="#a9c6d4" d="M0 84c20-6 34 2 48 12s24 14 24 24H0z"/><path fill="#c3d0a0" d="M70 0h50v44C98 44 84 26 70 0z"/><path d="M-4 66C22 60 30 36 52 36s24 40 42 40 22-10 32-14" fill="none" stroke="#fff" stroke-width="15"/><path d="M-4 66C22 60 30 36 52 36s24 40 42 40 22-10 32-14" fill="none" stroke="#5b064b" stroke-width="7"/><path fill="#e14924" d="M52 58S32 37 32 24a20 20 0 1 1 40 0c0 13-20 34-20 34z"/><circle cx="52" cy="24" r="8" fill="#fff"/>`),
  // Un viaducto enmarcado, la foto que todo aficionado tiene.
  fotos:()=>caja('#f3b04a',`<path fill="#fff" d="M20 24h80a5 5 0 0 1 5 5v62a5 5 0 0 1-5 5H20a5 5 0 0 1-5-5V29a5 5 0 0 1 5-5z"/><path fill="#bfe0ec" d="M22 31h76v58H22z"/><path fill="#1b7a4b" d="M22 67l20-22 14 15 13-19 29 31v17H22z"/><path fill="#fff" d="M22 62h76v6h-6v21h-5V76a7 7 0 0 0-14 0v13h-5V76a7 7 0 0 0-14 0v13h-5V76a7 7 0 0 0-14 0v13h-5V68h-8z"/><path fill="#5b064b" d="M36 53h50a8 8 0 0 1 8 8v1H36z"/>`),
  recortes:()=>caja('#35062c',`<path fill="#fbf4e6" d="M28 20h64v80H28z"/><path fill="#35062c" d="M37 30h46v9H37zM37 44h30v6H37z"/><path fill="#c9b6ae" d="M37 58h20v32H37zM63 58h20v5H63zM63 67h20v5H63zM63 76h20v5H63zM63 85h12v5H63z"/><path fill="#e14924" d="M77 6h24v38l-12-10-12 10z"/>`),
  ajustes:()=>{const r=(n,a,b)=>{let d='';for(let i=0;i<n;i++){const p=(q,t)=>{const z=(i+t)/n*Math.PI*2;return (60+q*Math.sin(z)).toFixed(1)+' '+(60-q*Math.cos(z)).toFixed(1)};d+=(i?'L':'M')+p(a,-.3)+'L'+p(b,-.19)+'L'+p(b,.19)+'L'+p(a,.3)}return d+'Z'};
    return caja('#7c727a',`<path fill="#fff" fill-rule="evenodd" d="${r(12,33,41)}M60 38a22 22 0 1 0 0 44 22 22 0 0 0 0-44z"/><path fill="#fff" d="M56 36h8v17.500l15 8.700-4 7L60 60.500l-15 8.700-4-7 15-8.700z"/>`)}
};
export const icono=(id,g)=>DIBUJOS[id](g);
export const glifo={
  wifi:'<svg viewBox="0 0 20 14" width="18" height="13" aria-hidden="true"><path fill="currentColor" d="M10 13.500 7.300 10.700a4 4 0 0 1 5.400 0zM4.700 8 3 6.200a10.200 10.200 0 0 1 14 0L15.300 8a7.700 7.700 0 0 0-10.600 0zM1.400 4.600 0 3.100a14.600 14.600 0 0 1 20 0l-1.400 1.500a12.500 12.500 0 0 0-17.200 0z"/></svg>',
  bateria:'<svg class="tab-bateria" viewBox="0 0 30 14" width="28" height="13" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.200" d="M4 .9h19.500a3 3 0 0 1 3 3v6.200a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V3.900a3 3 0 0 1 3-3z"/><path fill="currentColor" d="M28 4.700a2.500 2.500 0 0 1 0 4.600z"/><rect class="tab-carga" x="2.700" y="2.700" width="22" height="8.600" rx="1.700" fill="currentColor"/></svg>'
};
