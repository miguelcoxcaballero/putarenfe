// Pantallas de carga. Son cuatro escenas que se turnan: la ventanilla, el panel de paletas, las
// maquetas de las grandes obras y el billete. Se dibujan en otro hilo para que no se paren
// mientras se abre la partida, y siguen el avance real: si carga en tres segundos, duran tres.
import {esc} from './ui.js';
import {getLocal} from './memoria.js';

export const ESCENAS=['relieve','billete','paletas'];
const CLAVE='iberia-8-carga';
let lista=null;
const turno=()=>{
  const u=getLocal(CLAVE,{})||{},n=((u.n??-1)+1)|0;
  try{localStorage.setItem(CLAVE,JSON.stringify({n}))}catch{}
  return {escena:ESCENAS[n%ESCENAS.length],vuelta:n};
};
const puede=()=>typeof Worker!=='undefined'&&!!HTMLCanvasElement.prototype.transferControlToOffscreen;

// Otro hilo si se puede; si no, el mismo dibujo en la página.
function motor(cv){
  let w=null;const cola=[];
  let lista=false,avisa=null;const pronta=new Promise(r=>{avisa=r}),oye=d=>{if(d?.lista){lista=true;avisa()}};
  const aqui=async()=>{const m=await import('./carga/obrero.js');m.avisos(oye);w={postMessage:d=>m.recibe(d)};for(const [d] of cola.splice(0))m.recibe(d)};
  const manda=(d,t)=>{if(w)w.postMessage(d,t);else cola.push([d,t])};
  if(puede()){
    try{
      w=new Worker(new URL('./carga/obrero.js',import.meta.url),{type:'module',name:'pantalla de carga'});
      w.addEventListener('error',()=>{});w.addEventListener('message',e=>oye(e.data));
    }catch{w=null}
  }
  if(!w)aqui();
  return {manda,hilo:!!w,pronta,get lista(){return lista},cierra(){manda({que:'fin'});if(w?.terminate)setTimeout(()=>w.terminate(),60)}};
}

const medida=()=>{const d=Math.min(devicePixelRatio||1,innerWidth*innerHeight>9e5?1.5:2);return {W:Math.round(innerWidth*d),H:Math.round(innerHeight*d),d}};

// Nada más salir la portada se deja lista la próxima escena: imágenes descargadas y primer cuadro
// ya pintado en su propio lienzo. Al abrir la partida solo hay que colgar ese lienzo en la página.
export function precarga(iso='2027-01-01'){
  if(lista||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const t=turno(),cv=document.createElement('canvas');lista={...t,cv,motor:motor()};
  cv.setAttribute('aria-hidden','true');
  const o=lista.motor.hilo?cv.transferControlToOffscreen():cv;
  lista.motor.manda({que:'prepara',escena:t.escena,vuelta:t.vuelta,base:new URL('./media/carga/',import.meta.url).href,letras:new URL('./fonts/',import.meta.url).href,pequeño:Math.min(innerWidth,innerHeight)<620,cv:o,iso,...medida()},lista.motor.hilo?[o]:undefined);
}

export function abreCarga(overlay,{nombre='Iberia Ferroviaria',fecha='',paso='Preparando la red',iso='2027-01-01'}={}){
  const quieto=matchMedia('(prefers-reduced-motion:reduce)').matches;
  overlay.innerHTML=`<div class="carga" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="Abriendo la partida">
    <div class="carga-pie"><div class="carga-titulo"><b>${esc(nombre)}</b><span>${esc(fecha)}</span></div>
      <div class="carga-via"><i></i><em></em></div><p class="carga-paso">${esc(paso)}</p></div></div>`;
  const caja=overlay.firstElementChild,via=caja.querySelector('.carga-via'),texto=caja.querySelector('.carga-paso');
  let m=null,vivo=true,p=0,inicio=performance.now();
  const talla=()=>m?.manda({que:'talla',...medida()});
  if(!quieto){
    if(!lista)precarga(iso);
    m=lista?.motor;const t=lista;lista=null;
    if(m){
      caja.prepend(t.cv);
      m.manda({que:'abre',...medida(),nombre,fecha,iso});
      // El tiempo en pantalla cuenta desde que se ve la escena.
      if(!m.lista)m.pronta.then(()=>{inicio=performance.now()});
      addEventListener('resize',talla);
    }
  }
  const avanza=(v,txt)=>{
    if(!vivo)return;
    p=Math.max(p,Math.min(1,v));
    // La vía corre con una transición del navegador: se mueve aunque la página esté ocupada.
    via.style.setProperty('--p',p);via.style.setProperty('--t',(v>=1?.5:1.5)+'s');
    caja.setAttribute('aria-valuenow',Math.round(p*100));
    if(txt)texto.textContent=txt;
    m?.manda({que:'avance',p});
  };
  requestAnimationFrame(()=>{caja.classList.add('on');avanza(.04)});
  const limpia=()=>{if(!vivo)return;vivo=false;removeEventListener('resize',talla);m?.cierra()};
  return {
    avanza,
    async fin(){
      if(!vivo)return;
      // Si carga enseguida, la escena corre más deprisa pero se llega a ver; si no llegó a estar, no se espera.
      const ver=m?.lista?1500-(performance.now()-inicio):0;
      if(ver>0){avanza(.86);await new Promise(r=>setTimeout(r,ver))}
      avanza(1,'En marcha');
      await new Promise(r=>setTimeout(r,m?.lista?1050:60));
      caja.classList.add('sale');
      await new Promise(r=>setTimeout(r,quieto?60:420));
      limpia();caja.remove();
    },
    // Deja pintar un cuadro entre dos tareas largas.
    respira:()=>new Promise(r=>{requestAnimationFrame(()=>setTimeout(r,0));setTimeout(r,80)}),
    corta:limpia
  };
}
