// Piezas de las ventanas de estaciones y de mercancías: fotos, cifras, gráficas, regla de pasos y el mapa de la red.
import {esc,num,clock} from './ui.js';
import {fotoEstacion} from './ventanas.js';
import {obj} from './piezas.js';
import {shortName} from './catalogo.js';
import {project,coordinates} from './geo.js';
export const angosta=()=>!!globalThis.matchMedia?.('(max-width:700px)').matches;
// Cuántas filas entran en una ventana grande de ordenador, quitando lo que ya ocupan las demás piezas.
export const caben=(otros,alto,min=3,movil=4)=>angosta()?movil:Math.max(min,Math.floor(((globalThis.innerHeight||900)-240-otros)/alto));
export const trozos=(lista,n)=>Array.from({length:Math.ceil(lista.length/n)},(_,i)=>lista.slice(i*n,i*n+n));
// Páginas de una lista: las que no tocan quedan ocultas y las flechas cambian sin volver a pintar.
const hojas={},hoja=g=>hojas[g]||0;
const flecha=(d,nombre)=>`<button type="button" data-es-pasa="${d}" aria-label="${nombre}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="${d<0?'M15 5 8 12l7 7':'m9 5 7 7-7 7'}"/></svg></button>`;
const pasa=(grupo,total)=>`<div class="es-pasa" data-grupo="${grupo}" data-total="${total}">${flecha(-1,'Anterior')}<output>${Math.min(hoja(grupo),total-1)+1} de ${total}</output>${flecha(1,'Siguiente')}</div>`;
if(typeof document!=='undefined')document.addEventListener('click',e=>{
  const b=e.target.closest?.('[data-es-pasa]');if(!b)return;
  const c=b.closest('.es-pasa'),g=c.dataset.grupo,t=+c.dataset.total,n=hojas[g]=(Math.min(hoja(g),t-1)+ +b.dataset.esPasa+t)%t;
  c.querySelector('output').textContent=n+1+' de '+t;
  document.querySelectorAll(`[data-paginas="${g}"]`).forEach(l=>[...l.children].forEach((x,i)=>{x.hidden=i!==n}));
});
export const paginado=(grupo,lista,por,pinta,cls='')=>{
  const t=trozos(lista,por),n=Math.min(hoja(grupo),Math.max(0,t.length-1));
  return `<div class="es-paginas ${cls}" data-paginas="${grupo}" style="--n:${por}">${t.map((q,i)=>`<div${i===n?'':' hidden'}>${q.map(pinta).join('')}</div>`).join('')}</div>${t.length>1?pasa(grupo,t.length):''}`;
};
// Nombre para rótulos pequeños: sin la ciudad delante cuando no cabe.
export const corto=(n,max=19)=>{const t=shortName(n.name);return t.length>max&&/^[^ -]+[- ].{5,}/.test(t)?t.replace(/^[^ -]+[- ]/,''):t};
const PRINCIPAL={mad:'60000',bcn:'71801',vlc:'03216',sev:'51003',zar:'04040',bil:'13200',mal:'54413',ovi:'15211',leo:'15100'};
export function fotoDe(n){
  if(!n)return '';
  if(n.plan)return fotoEstacion(n.plan.id);
  if(n.kind!=='city')return '';
  return fotoEstacion(PRINCIPAL[n.id]||'')||(n.stations||[]).filter(t=>t.plan).map(t=>fotoEstacion(t.plan.id)).find(Boolean)||'';
}
// El relieve de la península, sacado del propio mapa del juego (tools/estaciones-ui/relieve.cjs).
const S=1.05,W=1700/S,H=1240/S,X0=-261.6008033641929-W/2,Y0=-4844.168570470277-H/2;
const RELIEVE=new URL('media/estaciones-ui/relieve.webp',import.meta.url).href;
const punto=c=>{const [x,y]=project(c);return [x,y]};
// Sin foto propia, el lugar se enseña sobre el relieve.
export const situacion=(n,w=200,otros=[])=>{
  const h=w*.75,[x,y]=punto(coordinates(n)),cx=Math.max(X0,Math.min(X0+W-w,x-w/2)),cy=Math.max(Y0,Math.min(Y0+H-h,y-h/2)),c=(q,r,f)=>{const [a,b]=q;return `<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="${(w*r).toFixed(1)}" fill="${f}" stroke="#fffdf8" stroke-width="${(w*r*.35).toFixed(1)}"/>`};
  return `<svg class="es-situacion" viewBox="${cx.toFixed(1)} ${cy.toFixed(1)} ${w} ${h.toFixed(1)}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><image href="${RELIEVE}" x="${X0.toFixed(2)}" y="${Y0.toFixed(2)}" width="${W.toFixed(2)}" height="${H.toFixed(2)}"/>${otros.map(o=>c(punto(coordinates(o)),.009,'#5b064b')).join('')}${c([x,y],.02,'#d33f1c')}</svg>`;
};
export const imagen=n=>fotoDe(n)||situacion(n);

export const cifra=(o,valor,nombre,cls='',texto='')=>`<li class="${cls}" title="${esc(nombre)}">${obj(o,26)}<span><b>${esc(valor)}</b><small>${esc(texto||nombre)}</small></span></li>`;
export const cifras=(l,cls='')=>`<ul class="es-cifras ${cls}">${l.filter(Boolean).join('')}</ul>`;
export const barra=(n,estado='',nombre='')=>`<i class="es-barra ${estado}" ${nombre?`role="img" aria-label="${esc(nombre)}" title="${esc(nombre)}"`:'aria-hidden="true"'}><u style="width:${(Math.max(0,Math.min(1,n))*100).toFixed(1)}%"></u></i>`;
export const estado=n=>n>.66?'bien':n>.36?'medio':'mal';

// Regla de pasos: marcas, el tramo elegido y la cifra. Dentro, un control de rango de los de siempre.
export const regla=({clave,nombre,pasos,valor})=>{
  const i=Math.max(0,pasos.findIndex(p=>String(p[0])===String(valor))),n=pasos.length-1;
  return `<label class="es-regla" style="--v:${(i/n).toFixed(4)}"><span>${esc(nombre)}<output>${esc(pasos[i][1])}</output></span><span class="es-regla-guia" aria-hidden="true">${pasos.map((_,k)=>`<i style="--k:${(k/n).toFixed(4)}"></i>`).join('')}<u></u></span>
    <input type="range" min="0" max="${n}" step="1" value="${i}" data-palanca="${esc(clave)}" data-valores="${esc(pasos.map(p=>p[0]).join('|'))}" data-nombres="${esc(pasos.map(p=>p[1]).join('|'))}" aria-label="${esc(nombre)}" aria-valuetext="${esc(pasos[i][1])}"></label>`;
};
// Gráfica de línea o de área con sus ejes. series: [{v:[…],color,area}]
export function grafica({series,x=[],min=0,max=null,formato=v=>num(v),marca=null,nombre=''}){
  const tope=max??Math.max(...series.flatMap(s=>s.v))*1.12,Y=v=>((1-(v-min)/Math.max(1e-9,tope-min))*100).toFixed(2);
  const guias=[1,.5,0].map(k=>min+(tope-min)*k);
  return `<div class="es-grafica" role="img" aria-label="${esc(nombre)}"><div class="es-eje">${guias.map(v=>`<span>${esc(formato(v))}</span>`).join('')}</div><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${guias.map(v=>`<path d="M0 ${Y(v)}H100" stroke="#35062c" stroke-opacity=".16"/>`).join('')}
    ${series.map(s=>{const p=s.v.map((v,i)=>`${(i/(s.v.length-1)*100).toFixed(2)} ${Y(v)}`).join('L');return (s.area?`<path d="M0 100L${p}L100 100z" fill="${s.color}" fill-opacity=".16"/>`:'')+`<path d="M${p}" fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linejoin="round"/>`}).join('')}
    ${marca!==null?`<path d="M${(marca*100).toFixed(2)} 0V100" stroke="#e14924" stroke-width="1.5"/>`:''}</svg><div class="es-eje-x">${x.map(([,l])=>`<span>${esc(l)}</span>`).join('')}</div></div>`;
}
// Mapa de la red sobre el relieve: trazos con grosor y puntos con tamaño. Todo se puede tocar.
const traza=r=>'M'+r.map(c=>punto(c).map(v=>v.toFixed(1)).join(' ')).join('L');
export function mapaRed({rutas=[],puntos=[]}){
  const k=H/560;
  return `<svg class="es-mapa" viewBox="${X0.toFixed(1)} ${Y0.toFixed(1)} ${W.toFixed(1)} ${H.toFixed(1)}" preserveAspectRatio="xMinYMid slice"><image href="${RELIEVE}" x="${X0.toFixed(2)}" y="${Y0.toFixed(2)}" width="${W.toFixed(2)}" height="${H.toFixed(2)}"/>
    ${rutas.map(r=>`<g class="es-ruta ${r.elegida?'elegida':''}" ${r.accion?`data-do="${r.accion}" data-id="${esc(r.id)}"`:''}><title>${esc(r.nombre)}</title>${(()=>{const d=r.g.filter(l=>l.length>1).map(traza).join(''),q=n=>(n*k).toFixed(1);return `<path class="toca" d="${d}" stroke-width="${q(22)}"/><path class="borde" d="${d}" stroke-width="${q((r.ancho||4)+3)}"/><path d="${d}" stroke-width="${q(r.ancho||4)}"/>`})()}</g>`).join('')}
    ${puntos.map(p=>{const [x,y]=punto(p.c),r=(p.r||5)*k;return `<g class="es-punto ${p.cls||''}" ${p.accion?`data-do="${p.accion}" data-id="${esc(p.id)}"`:''}><title>${esc(p.nombre)}</title>${p.accion?`<circle class="toca" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${Math.max(r,14*k).toFixed(1)}"/>`:''}<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" stroke-width="${(2*k).toFixed(1)}"/>${p.rotulo?`<text x="${(x+(p.izq?-1:1)*(r+6*k)).toFixed(1)}" y="${(y+5*k).toFixed(1)}" text-anchor="${p.izq?'end':'start'}" font-size="${(16*k).toFixed(1)}" stroke-width="${(4*k).toFixed(1)}">${esc(p.rotulo)}</text>`:''}</g>`}).join('')}</svg>`;
}
// Recorte de la maqueta: x, y, ancho y alto en tantos por ciento de la imagen.
export const MAQUETA=new URL('media/estaciones-ui/corte.webp',import.meta.url).href;
export const ZONA3D={cars:[3.5,58.5,10,9.5],bicis:[12.5,57.5,6,9.5],bus:[4,48.5,14,12],escaner:[20,47.5,8.5,18.5],tornos:[31.5,52,7.5,13.5],panel:[43.5,34,14.5,14],sala:[40,50,21.5,17.5],boveda:[39,12,22.5,35],club:[62,29.5,19,18.5],tienda:[62.3,48.5,10.5,17],aseos:[73.8,48.5,7.5,17],
  clima:[62,18,16,8.5],solar:[19.5,33.5,20,12.5],anden:[39.5,67.5,14,17],ascensor:[34.5,47,5.3,35],escalera:[51,58.5,11.5,24],torre:[85.5,5,8,58],senal:[26.5,66.5,6,8],columnas:[23.5,66.5,10.5,15],tren:[63,66.5,18,16],calle:[2,44,16.5,25]};
export const trozo=k=>{
  const [x,y,w,h]=ZONA3D[k]||ZONA3D.sala;
  return `<i class="es-trozo" aria-hidden="true" style="aspect-ratio:${(w*2000/(h*940)).toFixed(3)};background-image:url('${MAQUETA}');background-size:${(10000/w).toFixed(1)}% auto;background-position:${(x/(100-w)*100).toFixed(2)}% ${(y/(100-h)*100).toFixed(2)}%"></i>`;
};
