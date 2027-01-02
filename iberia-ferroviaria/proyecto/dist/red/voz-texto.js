// Texto de todo lo que se oye, palabra a palabra.
//
//   sigue(elemento, audio, id)   escribe el texto de la voz en el elemento y resalta la palabra que
//                                suena. Va con audio.currentTime: vale al pausar, al saltar y a otra
//                                velocidad. Devuelve una función que lo deja como estaba.
//   <p data-voz="ID">texto</p>   lo mismo sin llamar a nada, para las voces de los personajes
//                                (g.speaker). También tras volver a pintar el menú.
//
// Si suena un personaje y su texto no está a la vista, sale un rótulo arriba. La megafonía de la
// estación tiene el suyo, con la estética de las pantallas de Admin.
// Los tiempos salen de tools/voz-texto: voz-tiempos.json y complementos/megafonia/textos.json.
import {esc,icon} from './ui.js';
import {voices,actors,portrait} from './voces.js';
import {picto} from './pictos.js';
import {savePrefs} from './memoria.js';
import {reparte} from '../complementos/megafonia/texto.js';

if(globalThis.document?.head){const hoja=document.createElement('link');hoja.rel='stylesheet';hoja.href=new URL('voz-texto.css',import.meta.url).href;document.head.append(hoja)}
let marcas;
const listas=new Map();
/** Comienzo de cada palabra de una voz y final de la última, en segundos. */
export async function tiempos(id){
  if(listas.has(id))return listas.get(id);
  const todo=await (marcas||=fetch(new URL('voz-tiempos.json',import.meta.url)).then(r=>r.ok?r.json():{}).catch(()=>{marcas=null;return {}}));
  let s=0;const l=todo[id]?.map(x=>(s+=x)/100)||null;if(l)listas.set(id,l);return l;
}
/** Pone cada palabra en su etiqueta sin tocar espacios ni párrafos. */
export function pinta(el,texto=el.textContent){
  if(el.vt?.texto===texto&&el.vt.l[0]?.isConnected)return el.vt;
  const l=[],f=document.createDocumentFragment();
  for(const q of texto.trim().match(/[ \n\r\t]+|[^ \n\r\t]+/g)||[]){
    if(/^[ \n\r\t]/.test(q)){f.append(q);continue}
    const s=document.createElement('span');s.className='vt-p';s.textContent=q;l.push(s);f.append(s);
  }
  el.replaceChildren(f);return el.vt={texto,l,i:-2};
}
// Palabra i sonando; las de antes, dichas; las de después, pendientes.
function marca(el,i){
  const v=el.vt;if(!v||v.i===i)return;
  v.i=i;v.l.forEach((s,k)=>{s.className=k<i?'vt-p vt-ya':k===i?'vt-p vt-va':'vt-p'});
  const s=v.l[Math.max(0,Math.min(i,v.l.length-1))];if(!s)return;
  // Si el hueco es más bajo que el texto, pasa de página cuando la palabra queda fuera.
  let c=el;for(let n=0;n<3&&c;n++,c=c.parentElement){
    if(c.scrollHeight<=c.clientHeight+6||getComputedStyle(c).overflowY==='visible')continue;
    const a=s.getBoundingClientRect(),b=c.getBoundingClientRect();
    if(a.top<b.top-3||a.bottom>b.bottom+3){c.scrollTop+=a.top-b.top-c.clientTop-2;v.caja=c}
    break;
  }
}
function suelta(el){const v=el.vt;el.classList.remove('vt-viva');if(v){marca(el,-1);if(v.caja)v.caja.scrollTop=0;v.caja=null;v.i=-2}}
const palabraEn=(t,s)=>{let a=0,b=t.length;while(a<b){const m=a+b>>1;if(t[m]<=s)a=m+1;else b=m}return a-1};
export function sigue(el,audio,id){
  let t=null,vivo=true;
  const texto=voices.get(id)?.text,v=pinta(el,texto||el.textContent);el.classList.add('vt-viva');marca(el,-1);
  const para=()=>{if(!vivo)return;vivo=false;suelta(el)};
  tiempos(id).then(l=>{
    const d=voices.get(id)?.duration||audio.duration;
    t=l?.length===v.l.length+1?l:d?[...reparte(v.l.map(s=>s.textContent),.1,d-.2),d]:null;
  });
  const paso=()=>{
    if(!vivo)return;
    if(!el.isConnected||audio.ended)return para();
    if(t)marca(el,palabraEn(t,audio.currentTime));
    requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);return para;
}

// ---------- Rótulos ----------
const mando=(acc,dibujo,nombre,on)=>`<button type="button" data-vt="${acc}" aria-label="${nombre}" title="${nombre}"${on===undefined?'':` aria-pressed="${on}"`}>${icon(dibujo,22)}</button>`;
const visible=e=>{const r=e.getBoundingClientRect();return r.width>1&&r.height>1&&r.bottom>0&&r.top<innerHeight};
// Los mandos de la estación viven en su propio árbol de sombra.
const mandosDe=r=>[...r.querySelectorAll('button,a[href],input,[role=button],.panel,.coach,.toast'),...[...r.children].flatMap(x=>x.shadowRoot?mandosDe(x.shadowRoot):[...x.children].flatMap(y=>y.shadowRoot?mandosDe(y.shadowRoot):[]))];
// El primer hueco libre de arriba, lo más centrado que se pueda, sin pisar ningún mando.
function coloca(caja,raiz){
  const W=innerWidth,M=W<720?8:12,quiere=Math.min(caja===voz?760:640,W-2*M),basta=Math.min(470,W-2*M),L=[];
  for(const b of mandosDe(raiz)){
    if(caja.contains(b)||b.closest('#atlas,.vt-rotulo'))continue;
    const r=b.getBoundingClientRect();if(r.width&&r.height&&r.top<innerHeight*.5&&r.width<W*.9&&getComputedStyle(b).visibility!=='hidden')L.push(r);
  }
  caja.style.width=quiere+'px';
  for(let y=M;y<innerHeight*.45;y+=6){
    const h=caja.offsetHeight||70;let x=M;const huecos=[];
    for(const r of L.filter(r=>r.top<y+h+6&&r.bottom>y-6).sort((a,b)=>a.left-b.left)){if(r.left-8>x)huecos.push([x,r.left-8]);x=Math.max(x,r.right+8)}
    if(x<W-M)huecos.push([x,W-M]);
    const g=huecos.filter(([a,b])=>b-a>=basta).map(([a,b])=>{const w=Math.min(quiere,b-a),i=Math.min(Math.max(W/2-w/2,a),b-w);return [i,w]}).sort((p,q)=>Math.abs(p[0]+p[1]/2-W/2)-Math.abs(q[0]+q[1]/2-W/2))[0];
    if(g){Object.assign(caja.style,{top:y+'px',left:g[0]+'px',width:g[1]+'px'});return}
  }
  Object.assign(caja.style,{top:M+'px',left:(W-quiere)/2+'px'});
}
let g,voz=null,mega=null,paraVoz=null,vivas=new Map(),turno=0;
const quiere=()=>g.pref.subtitulos!==false;
function rotulo(clase,html,raiz){
  const c=document.createElement('div');c.className='vt-rotulo '+clase;c.innerHTML=html;raiz.append(c);
  c.addEventListener('click',e=>{const b=e.target.closest('[data-vt]');if(!b)return;e.stopPropagation();mandos[b.dataset.vt]?.(b)});
  return c;
}
const mandos={
  repite:()=>g.speaker?.repite(),
  muda:()=>{g.speaker?.calla(!g.pref.vozMuda);estado()},
  para:()=>{const s=g.speaker;if(s?.id)s.speak(s.id)},
  'mega-repite':()=>g.audio?.pa?.repite(),
  'mega-muda':()=>{g.pref.megafoniaMuda=!g.pref.megafoniaMuda;savePrefs(g.pref);estado()}
};
function estado(){
  for(const [c,k,on] of [[voz,'muda',g.pref.vozMuda],[mega,'mega-muda',g.pref.megafoniaMuda]]){
    const b=c?.querySelector(`[data-vt=${k}]`);if(!b||b.getAttribute('aria-pressed')===String(!!on))continue;
    b.setAttribute('aria-pressed',String(!!on));b.innerHTML=icon(on?'volume-x':'volume-2',22);
  }
  const p=voz?.querySelector('[data-vt=para]'),s=!!g.speaker?.playing;
  if(p&&p.dataset.on!==String(s)){p.dataset.on=s;p.innerHTML=icon(s?'pause':'play',22);p.title=s?'Pausar':'Seguir';p.setAttribute('aria-label',p.title)}
}
function cierraVoz(){paraVoz?.();paraVoz=null;voz?.remove();voz=null}
function personajes(){
  const s=g.speaker,id=quiere()?s?.id:null;let aLaVista=false;
  for(const [el,q] of vivas)if(q.id!==id||!el.isConnected){q.para();vivas.delete(el)}
  if(id)for(const el of document.querySelectorAll(`[data-voz="${CSS.escape(id)}"]`)){
    if(!vivas.has(el))vivas.set(el,{id,para:sigue(el,s.media,id)});
    aLaVista||=visible(el);
  }
  if(!id||aLaVista){if(voz)cierraVoz();return}
  if(voz?.dataset.id!==id){
    cierraVoz();const q=voices.get(id);if(!q)return;
    voz=rotulo('vt-persona',`<img alt="" src="${esc(portrait(q))}"><div><b>${esc(actors.find(a=>a.id===q.person)?.name||'')}</b><p class="vt-texto"></p></div><nav>${mando('para','pause','Pausar')}${mando('repite','rotate-ccw','Repetir')}${mando('muda',g.pref.vozMuda?'volume-x':'volume-2','Silenciar la voz',!!g.pref.vozMuda)}</nav>`,document.body);
    voz.dataset.id=id;paraVoz=sigue(voz.querySelector('.vt-texto'),s.media,id);
  }
  if(turno%6===0||!voz.style.top)coloca(voz,document.body);
}
function megafonia(){
  const pa=g.audio?.pa,l=pa?.linea,raiz=g.viewer?.mount;
  if(!l?.frases.length||!raiz||!quiere()||g.modalName){mega?.remove();mega=null;return}
  if(!mega?.isConnected)mega=rotulo('vt-mega',`<i>${picto('megafono',30)}</i><p class="vt-texto"></p><nav>${mando('mega-repite','rotate-ccw','Repetir el aviso')}${mando('mega-muda',g.pref.megafoniaMuda?'volume-x':'volume-2','Silenciar la megafonía',!!g.pref.megafoniaMuda)}</nav>`,raiz);
  const t=pa.ahora,f=l.frases.findLast(x=>x.ini<=t+.12)||l.frases[0],k=l.id+'/'+l.frases.indexOf(f),p=mega.querySelector('p');
  if(mega.dataset.k!==k){
    mega.dataset.k=k;p.lang=f.lengua==='va'?'ca':f.lengua;p.vt=null;p.scrollTop=0;
    // Las horas inglesas llegan en dos trozos y se leen juntas.
    pinta(p,f.palabras.map(([w,,junto],i)=>(i&&!junto?' ':'')+w).join(''));p.classList.add('vt-viva');
    p.tiempos=f.palabras.filter(w=>!w[2]);coloca(mega,raiz);
  }else if(turno%6===0)coloca(mega,raiz);
  marca(p,t>f.fin+.1?p.tiempos.length:palabraEn(p.tiempos.map(w=>w[1]-.04),t));
}
/** Se llama una vez al abrir la partida: vigila las voces y pinta sus textos. */
export function vigila(juego){
  const nuevo=!g;g=juego;if(!nuevo)return;
  setInterval(()=>{turno++;if(!g.pref)return;personajes();estado()},130);
  const paso=()=>{try{megafonia()}catch{mega?.remove();mega=null}requestAnimationFrame(paso)};paso();
  addEventListener('resize',()=>{if(voz)coloca(voz,document.body);if(mega&&g.viewer)coloca(mega,g.viewer.mount)});
}
