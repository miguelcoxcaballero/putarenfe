// Pantallas de carga. Son cuatro escenas que se turnan: la ventanilla, el panel de paletas, las
// maquetas de las grandes obras y el billete. Se dibujan en otro hilo para que no se paren
// mientras se abre la partida, y siguen el avance real: si carga en tres segundos, duran tres.
import {esc} from './ui.js';
import {getLocal} from './memoria.js';

// Tiempo mínimo a la vista: con menos, la escena no llega a entenderse.
const VER=2600;
export const ESCENAS=['relieve','ventanilla','billete','paletas'];
const CLAVE='iberia-8-carga';
// Sin su hoja de estilos la escena existe pero no se ve. Si la página no la trae, se pone aquí.
const hoja=()=>{
  if([...document.querySelectorAll('link[rel=stylesheet]')].some(l=>/\/carga\.css/.test(l.href)))return;
  const l=document.createElement('link');l.rel='stylesheet';l.href=new URL('./carga.css',import.meta.url).href;document.head.append(l);
};
// Con las animaciones del sistema apagadas la escena se sigue viendo: dice cuánto falta. Solo se
// quitan los fundidos.
const quieto=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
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

// El panel de paletas suena: un cable une el hilo que lo dibuja con el de audio.
async function palas(m,volumen){
  const C=globalThis.AudioContext;if(!C||!globalThis.AudioWorkletNode)return null;
  let c=null;
  try{
    c=new C({latencyHint:'interactive'});c.resume().catch(()=>{});
    await c.audioWorklet.addModule(new URL('./carga/palas-sonido.js',import.meta.url));
    const n=new AudioWorkletNode(c,'palas',{numberOfInputs:0,outputChannelCount:[2]}),g=c.createGain(),{port1,port2}=new MessageChannel();
    g.gain.value=volumen*2.3;n.connect(g).connect(c.destination);
    n.port.postMessage({cable:port1},[port1]);m.manda({que:'cable',cable:port2},[port2]);
    return ()=>{g.gain.setTargetAtTime(0,c.currentTime,.12);setTimeout(()=>{n.port.postMessage('fin');c.close().catch(()=>{})},700)};
  }catch{c?.close?.().catch(()=>{});return null}
}

const medida=()=>{const d=Math.min(devicePixelRatio||1,innerWidth*innerHeight>9e5?1.5:2);return {W:Math.round(innerWidth*d),H:Math.round(innerHeight*d),d}};

// Nada más salir la portada se deja lista la próxima escena: imágenes descargadas y primer cuadro
// ya pintado en su propio lienzo. Al abrir la partida solo hay que colgar ese lienzo en la página.
export function precarga(iso='2027-01-01'){
  hoja();if(lista)return;
  const t=turno(),cv=document.createElement('canvas');lista={...t,cv,motor:motor()};
  cv.setAttribute('aria-hidden','true');
  const o=lista.motor.hilo?cv.transferControlToOffscreen():cv;
  lista.motor.manda({que:'prepara',escena:t.escena,vuelta:t.vuelta,base:new URL('./media/carga/',import.meta.url).href,letras:new URL('./fonts/',import.meta.url).href,pequeño:Math.min(innerWidth,innerHeight)<620,cv:o,iso,...medida()},lista.motor.hilo?[o]:undefined);
}

export function abreCarga(overlay,{nombre='Iberia Ferroviaria',fecha='',paso='Preparando la red',iso='2027-01-01',volumen=0}={}){
  hoja();
  overlay.innerHTML=`<div class="carga" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="Abriendo la partida">
    <div class="carga-pie"><div class="carga-titulo"><b>${esc(nombre)}</b><span>${esc(fecha)}</span></div>
      <div class="carga-via"><i></i><em></em></div><p class="carga-paso">${esc(paso)}</p></div></div>`;
  const caja=overlay.firstElementChild,via=caja.querySelector('.carga-via'),texto=caja.querySelector('.carga-paso');
  let m=null,calla=null,vivo=true,p=0,inicio=performance.now();
  const talla=()=>m?.manda({que:'talla',...medida()});
  {
    if(!lista)precarga(iso);
    m=lista?.motor;const t=lista;lista=null;
    if(m){
      caja.prepend(t.cv);
      if(volumen>0&&t.escena==='paletas')palas(m,volumen).then(f=>{if(vivo)calla=f;else f?.()});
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
  const limpia=()=>{if(!vivo)return;vivo=false;removeEventListener('resize',talla);calla?.();m?.cierra()};
  return {
    avanza,
    async fin(){
      if(!vivo)return;
      // Si carga enseguida, la escena corre más deprisa pero se llega a ver; si no llegó a estar, no se espera.
      const ver=m?.lista?VER-(performance.now()-inicio):0;
      if(ver>0){avanza(.86);await new Promise(r=>setTimeout(r,ver))}
      avanza(1,'En marcha');
      await new Promise(r=>setTimeout(r,m?.lista?1050:60));
      caja.classList.add('sale');
      await new Promise(r=>setTimeout(r,quieto()?60:420));
      limpia();caja.remove();
    },
    // Abrir la partida ocupa la página y la gráfica: antes de empezar, la escena tiene que estar a la vista.
    async visible(){
      if(m&&!m.lista)await Promise.race([m.pronta,new Promise(r=>setTimeout(r,1200))]);
      for(let i=0;i<3;i++)await new Promise(r=>{requestAnimationFrame(()=>setTimeout(r,0));setTimeout(r,120)});
    },
    // Deja pintar un cuadro entre dos tareas largas.
    respira:()=>new Promise(r=>{requestAnimationFrame(()=>setTimeout(r,0));setTimeout(r,80)}),
    corta:limpia
  };
}

// Franja de carga de las estaciones: la escena ocupa solo la parte baja de la pantalla y se funde
// con la estación, que se sigue viendo y manejando por encima. Se turnan las mismas escenas que al
// abrir partida y cada una habla del sitio: la maqueta es la gran obra más próxima, el billete sale
// de esa estación y el panel de paletas enseña sus próximos trenes.
const SITIO={pajares:[42.95,-5.85],vasca:[43.06,-2.5],madrid:[40.44,-3.69],barajas:[40.49,-3.59],guadarrama:[40.85,-4],barcelona:[41.39,2.16],
  contreras:[39.55,-1.5],almonte:[39.65,-6.4],pertus:[42.46,2.86],abdalajis:[36.95,-4.7]};
const guarda=(k,v)=>{try{localStorage.setItem(CLAVE+k,JSON.stringify(v))}catch{}};
// De las tres obras más próximas, la que lleve más tiempo sin salir.
export function obraDe(lat,lon,vistas=[]){
  const d=([a,b])=>Math.hypot(a-lat,(b-lon)*.77),k=Object.keys(SITIO);
  if(!Number.isFinite(lat+lon))return k.sort((a,b)=>vistas.indexOf(a)-vistas.indexOf(b))[0];
  const L=k.sort((a,b)=>d(SITIO[a])-d(SITIO[b])).slice(0,3).filter((q,i)=>!i||d(SITIO[q])<2.6);
  return L.sort((a,b)=>vistas.indexOf(a)-vistas.indexOf(b))[0];
}
let faja=null,traidas=false;
const medidaFaja=()=>{const d=Math.min(devicePixelRatio||1,1.5);return {W:Math.round(innerWidth*d),H:Math.round(Math.max(210,innerHeight*.5)*d),d}};
export function preparaFaja(){
  hoja();if(faja)return;
  const u=getLocal(CLAVE+'-faja',{})||{},n=((u.n??0)+1)|0,cv=document.createElement('canvas'),m=motor(),escena=ESCENAS[n%ESCENAS.length];
  guarda('-faja',{...u,n});
  const o=m.hilo?cv.transferControlToOffscreen():cv;cv.setAttribute('aria-hidden','true');faja={cv,motor:m,escena};
  const base=new URL('./media/carga/',import.meta.url).href;
  m.manda({que:'prepara',escena,faja:true,vuelta:n,base,letras:new URL('./fonts/',import.meta.url).href,pequeño:innerWidth<620,cv:o,...medidaFaja()},m.hilo?[o]:undefined);
  // Las diez maquetas pesan muy poco: se traen en un rato muerto y ya no hay que esperarlas.
  if(!traidas){traidas=true;(globalThis.requestIdleCallback||(f=>setTimeout(f,3000)))(()=>{for(const k of Object.keys(SITIO))for(const t of ['-a.webp','-b.webp','.json'])fetch(base+'relieve/'+k+t,{priority:'low'}).then(r=>r.blob()).catch(()=>{})})}
}
// Lo que tarda cada estación en este aparato se apunta, y la escena se reparte en ese tiempo.
const previsto=id=>{const t=getLocal(CLAVE+'-tiempos',{})||{};return t[id]||t.media||9};
const apunta=(id,s)=>{const t=getLocal(CLAVE+'-tiempos',{})||{};t[id]=+(t[id]?t[id]*.4+s*.6:s).toFixed(1);t.media=+(t.media?t.media*.7+s*.3:s).toFixed(1);guarda('-tiempos',t)};
export function abreFaja({nombre='',id='',lat,lon,iso='2027-01-01',volumen=0}={}){
  preparaFaja();
  const t=faja;faja=null;
  const caja=document.createElement('div');caja.className='carga-faja'+(t?' con-'+t.escena:'');
  caja.setAttribute('role','progressbar');caja.setAttribute('aria-valuemin','0');caja.setAttribute('aria-valuemax','100');caja.setAttribute('aria-label','Cargando '+nombre);
  let obra=null;
  if(t?.escena==='relieve'){
    const u=getLocal(CLAVE+'-faja',{})||{},v=u.obras||[];obra=obraDe(lat,lon,v);guarda('-faja',{...u,obras:[...v.filter(q=>q!==obra),obra]});
  }
  caja.innerHTML=`<div class="carga-pie"><div class="carga-titulo"><b>${esc(nombre)}</b><span>Abriendo la estación</span></div><div class="carga-via"><i></i><em></em></div></div>`;
  document.body.append(caja);
  const via=caja.querySelector('.carga-via'),texto=caja.querySelector('span'),nace=performance.now();
  let plazo=previsto(id),vivo=true,puesta=false,calla=null,p=0,acabados=0;
  if(t){
    caja.prepend(t.cv);const a=caja.getBoundingClientRect(),b=via.getBoundingClientRect(),q=medidaFaja(),k=q.W/a.width;
    // La barra la pinta el mismo hilo que la escena: van siempre a la par y no se paran.
    t.motor.manda({que:'abre',...q,iso,nombre,obra,lat:Number.isFinite(lat)?lat:undefined,plazo,via:{x:(b.left-a.left)*k,y:(b.top-a.top)*k,w:b.width*k,h:b.height*k}});
    if(volumen>0&&t.escena==='paletas')palas(t.motor,volumen*.6).then(f=>{if(vivo)calla=f;else f?.()});
  }
  const asoma=()=>{if(vivo&&!puesta){puesta=true;caja.classList.add('on')}};
  // Si abre en un suspiro no llega a asomar, y tampoco asoma vacía.
  setTimeout(()=>{if(!t)return asoma();t.motor.pronta.then(asoma);setTimeout(asoma,2500)},220);
  const seg=()=>(performance.now()-nace)/1000;
  const avanza=(v,txt)=>{
    if(!vivo)return;
    p=Math.max(p,Math.min(1,v));if(txt)texto.textContent=txt;caja.setAttribute('aria-valuenow',Math.round(p*100));
    if(t)t.motor.manda({que:'avance',p,plazo});else{via.style.setProperty('--p',p);via.style.setProperty('--t','1s')}
  };
  const quita=espera=>{
    if(!vivo)return;vivo=false;caja.classList.remove('on');calla?.();
    setTimeout(()=>{t?.motor.cierra();caja.remove()},espera);
  };
  return {
    avanza,
    datos(d){t?.motor.manda({que:'datos',...d})},
    // Última parte: los materiales que faltan dicen con bastante precisión cuánto queda.
    viste(v){
      const s=seg();acabados||=s;
      if(v>.12&&s-acabados>.6)plazo+=(acabados+(s-acabados)/v-plazo)*.25;
      avanza(.68+v*.3,'Poniendo los acabados');
    },
    corta:()=>quita(260),
    async fin(){if(!vivo)return;apunta(id,seg());avanza(1,'Lista');await new Promise(r=>setTimeout(r,puesta?900:0));quita(620)}};
}
