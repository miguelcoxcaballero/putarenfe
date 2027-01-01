// Pantallas y teleindicadores de las estaciones 3D: el diseño de Adif
// (complementos/pantallas/adif.js) con los trenes de la partida. Las que enseñan lo mismo
// comparten lienzo. Los textos que no caben, el segundero y la hora del tren que sale solo
// se mueven en las pantallas que hay cerca; el resto se redibuja cuando cambia algo.
import {zonaDe,deZona,esDe,rotuloZona} from '../pantallas/zonas.js';
import {aprieto} from '../memoria.js';
import * as T from '../../estaciones/vendor/three.js';
import {departureAt,arrivalAt,upcoming,upcomingArrivals,gameName} from '../../estaciones/layout.js';
import {tablero,vertical,via as pantallaVia,reloj,medidas,cargaLetra,LETRA,hora} from '../pantallas/adif.js';

import {materialLed,panelVia,ponVia,tableroLed,ponTablero} from '../pantallas/led.js';
import {accesoDe,variosAccesos,viaDe} from '../pantallas/accesos.js';

const FUENTE=LETRA;
const lienzo=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const limita=(v,a,b)=>Math.min(b,Math.max(a,v));
const falta=(r,m,llega=false)=>(llega?arrivalAt(r,m):departureAt(r,m))-m;
const LINEA={C1:'#66aede',C2:'#008c4a',C3:'#7b3f98',C4:'#0d5ba5',C5:'#f9b233',C6:'#e2202c',C7:'#e3000f',C8:'#8a8d8f',C9:'#a65e1a',C10:'#a8c41b',R1:'#73b0df',R2:'#009640',R3:'#e63027',R4:'#f6a22d'};

function ajusta(g,texto,w,px,peso=600,min=.62){
  let t=String(texto||'');g.font=`${peso} ${px}px ${FUENTE}`;
  let a=g.measureText(t).width,k=1;
  // Solo se recorta lo que no cabe ni estrechado: una hora nunca sale «08:…».
  if(a>w){k=Math.max(min,w/a);if(a*k>w+.5){while(t.length>3&&g.measureText(t+'…').width*k>w)t=t.slice(0,-1);t=t.trimEnd()+'…'}}
  return [t,k];
}
function escribe(g,texto,x,y,w,px,{peso=600,color='#fff',lado='left'}={}){
  const [t,k]=ajusta(g,texto,w,px,peso);
  g.save();g.fillStyle=color;g.textBaseline='middle';g.textAlign=lado;g.translate(x,y);g.scale(k,1);g.fillText(t,0,0);g.restore();
}

const QUIETO=globalThis.matchMedia?.('(prefers-reduced-motion:reduce)');
const MOVIL=new Set(['salidas','llegadas','anden','hora','vertical','led','tablero-led']);
// Avisos fijos del pie de las pantallas verticales.
const AVISO={'17000':['Este vestíbulo da acceso a las vías 1 a 13 y a la estación de Metro.','Para las vías 14 a 25, diríjase al vestíbulo principal.',
  'This hall gives access to platforms 1 to 13 and Metro.','For platforms 14 to 25, please go to the main hall.']};
const dia=d=>typeof d==='string'?d.slice(0,10):d instanceof Date&&!isNaN(d)?[d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('-'):'';

export class Pantallas{
  constructor({look,layout,calidad=2}){
    Object.assign(this,{look,layout,calidad});this.hechas=new Map();this.rows=[];this.minute=null;this.sucio=true;this.reloj=0;
    this.nombre=gameName(layout?.name||'');this.t=0;
    cargaLetra().then(()=>{this.letra=true;for(const q of this.hechas.values())q.panel?.repinta();this.pide()});
  }
  pide(){this.sucio=true}
  suelta(sitios){for(const q of this.hechas.values())for(const s of sitios)q.sitios.delete(s)}
  via(s,d){
    if(d?.via!=null)return String(d.via);
    // El andén más próximo y, dentro de él, la vía a la que mira.
    let m=null,dm=11.5;
    const vias=(this.layout?.levels||[]).filter(l=>s.y>=l.y-.1&&s.y-l.y<10.5).flatMap(l=>l.tracks||[]);
    for(const t of vias){const c=Math.abs(t.x-s.x)+Math.max(0,t.z0-s.z,s.z-t.z1)+.26*Math.abs(t.y-s.y);if(c<dm){dm=c;m=t}}
    return m?String(m.n):null;
  }
  material(m,s){
    const r=m.rotulo,p=m.pantalla||(r?{uso:'rotulo'}:{uso:'anuncio'}),d=s.datos||{},c=m.caja;
    const w=p.ancho||r?.ancho||(c?Math.max(c[3]-c[0],c[5]-c[2]):1.6),h=p.alto||r?.alto||(c?c[4]-c[1]:.9);
    if(p.uso==='led'||p.uso==='led-i'||d.led)return this.led(p,d,s,w,h);
    const uso=d.uso||p.uso||'salidas',via=uso==='anden'||uso==='coche'?this.via(s,d):null;
    const zona=uso==='salidas'||uso==='llegadas'?d.zona??p.zona??zonaDe(this.layout,s):null;
    const texto=r?{texto:d.texto??r.texto,fondo:d.fondo||r.fondo||'#12304f',letra:d.letra||r.letra||'#fff'}:null;
    const pagina=Math.max(0,Math.floor(d.pagina??p.pagina??0));
    const k=[uso,(w/h).toFixed(2),via,uso==='anuncio'?Math.floor((s.azar||0)*4):'',texto?JSON.stringify(texto):'',d.nivel||'',pagina,zona||''].join('|');
    let q=this.hechas.get(k);
    if(!q){
      const a=limita(w/h,.2,12),tope=this.calidad>1?[1280,1024,768,640][aprieto()]:1024,
        // Una pantalla pequeña no necesita tantos puntos como el panel del vestíbulo.
        max=Math.min(tope,Math.max(768,Math.ceil(Math.max(w,h)*800/64)*64)),W=a>=1?max:Math.round(max*a/64)*64||64,H=a>=1?Math.max(64,Math.round(max/a/8)*8):max;
      const cv=lienzo(W,H),t=new T.CanvasTexture(cv);
      t.colorSpace=T.SRGBColorSpace;t.anisotropy=16;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;
      // Hay 1 mm entre la lámina del teleindicador y la carcasa. Desde la
      // entrada del vestíbulo ambas pueden caer en el mismo valor de profundidad.
      const mat=new T.MeshBasicMaterial({map:t,toneMapped:false,side:T.FrontSide,
        polygonOffset:true,polygonOffsetFactor:0,polygonOffsetUnits:-4});
      mat.name=texto?'rotulo':'pantalla';mat.userData.noCast=true;
      if(texto){mat.toneMapped=true}
      q={cv,g:cv.getContext('2d',{alpha:false}),t,mat,W,H,uso,via,pagina,texto,zona,sitios:new Set(),n:Math.floor((s.azar||0)*4)};
      this.hechas.set(k,q);this.pinta(q);
    }
    q.sitios.add(s);
    return q.mat;
  }
  // Panel de diodos: la chapa serigrafiada es un lienzo quieto y lo que cambia, una matriz pequeña.
  led(p,d,s,w,h){
    const anden=p.uso==='led'||p.uso==='led-i',vuelto=p.uso==='led-i',via=anden?this.via(s,{via:vuelto?d.dorso??d.via:d.via}):null,llegada=d.uso==='llegadas';
    const zona=anden?null:d.zona??zonaDe(this.layout,s),pagina=Math.max(0,Math.floor(d.pagina||0));
    const k=['led',vuelto,via,anden?'':(w/h).toFixed(2),llegada,zona||'',pagina].join('|');
    let q=this.hechas.get(k);
    if(!q){
      const id=String(this.layout?.id||''),panel=anden?panelVia({via:via||'',id,vuelto}):tableroLed({w,h,llegada,id,acceso:variosAccesos(this.layout)});
      const mat=materialLed(panel.chapa,panel.matriz,panel.zona);
      if(!mat)return null;
      q={panel,cv:panel.cv,t:panel.chapa,mat,W:1,H:1,uso:anden?'led':'tablero-led',via,zona,pagina,llegada,sitios:new Set()};
      this.hechas.set(k,q);if(this.letra)panel.repinta();this.pinta(q);
    }
    q.sitios.add(s);return q.mat;
  }
  tick(dt,{rows,minute,date,ojo}){
    const v=minute??0,m=Math.floor(v),f=dia(date);
    if(rows!==this.rows||m!==this.minute||f!==this.fecha){this.rows=rows||[];this.minute=m;this.fecha=f;this.sucio=true}
    this.ahora=v;this.t+=dt*1000;this.reloj+=dt;
    // Al cambiar el minuto no se repintan todas de golpe: van de dos en dos, primero las más cercanas.
    if(this.sucio){this.sucio=false;for(const q of this.hechas.values())if(!q.fijo)q.toca=true}
    let lista=null;
    for(const q of this.hechas.values())if(q.toca){
      let d=ojo?1e4:0;
      if(ojo)for(const s of q.sitios)d=Math.min(d,Math.hypot(s.x-ojo.x,s.y-ojo.y,s.z-ojo.z)+(s.lod>=2?500:0));
      (lista||=[]).push([d,q]);
    }
    const pendientes=!!lista&&lista.length>2;
    if(lista)for(const [,q] of (ojo?lista.sort((a,b)=>a[0]-b[0]).slice(0,2):lista)){q.toca=false;this.pinta(q)}
    // El segundero nunca se para: cada fotograma se repasa, como mucho, la pantalla
    // visible que lleve más tiempo con un segundo viejo. Así no hay tirones.
    let puesta=pendientes;
    // Va aparte de las animaciones: con gráficos ligeros o movimiento reducido también corre.
    const real=performance.now();
    if(ojo&&real-(this.turno||0)>(this.calidad<2?90:30)){
      this.turno=real;const seg=Math.floor(v*60+1e-6);let mejor=null,nota=Infinity;
      for(const q of this.hechas.values()){
        if(!MOVIL.has(q.uso)||q.panel||q.seg===seg)continue;
        for(const s of q.sitios){
          if(s.lod>=2)continue;
          const d=Math.hypot(s.x-ojo.x,s.y-ojo.y,s.z-ojo.z),n=d-Math.min(30,Math.abs(seg-(q.seg??0)))*2;
          if(d<(this.calidad<2?32:60)&&n<nota){nota=n;mejor=q}
        }
      }
      if(mejor){this.pinta(mejor,this.calidad<2||QUIETO?.matches?null:this.t);puesta=true}
    }
    // Las matrices LED pesan muy poco: corren columna a columna, a treinta por segundo.
    if(ojo&&this.calidad&&!QUIETO?.matches&&real-(this.paso||0)>32){
      this.paso=real;let n=0;
      for(const q of this.hechas.values()){
        if(!q.panel||!q.mueve||n>7)continue;
        let d=Infinity;for(const s of q.sitios)if(s.lod<2)d=Math.min(d,Math.hypot(s.x-ojo.x,s.y-ojo.y,s.z-ojo.z));
        if(d<(q.uso==='led'?26:34)){this.pinta(q,real);n++;puesta=true}
      }
    }
    // Doce imágenes por segundo y como mucho tres lienzos: los que se pueden leer.
    if(this.calidad<2||!ojo||QUIETO?.matches||this.reloj<1/12)return puesta;
    this.reloj=0;
    const cerca=[];
    for(const q of this.hechas.values()){
      if(!MOVIL.has(q.uso)||q.panel)continue;
      let d=Infinity;
      for(const s of q.sitios)if(s.lod<2)d=Math.min(d,Math.hypot(s.x-ojo.x,s.y-ojo.y,s.z-ojo.z));
      if(d<16)cerca.push([d,q]);
    }
    cerca.sort((a,b)=>a[0]-b[0]);
    for(const [,q] of cerca.slice(0,3))this.pinta(q,this.t);
    return puesta||cerca.length>0;
  }
  // Trenes que toca enseñar ahora en esta pantalla.
  contenido(q){
    const m=this.minute??0,llega=q.uso==='llegadas'||!!q.llegada;
    const v=(llega?upcomingArrivals:upcoming)(deZona(this.rows,q.zona),m,120).filter(r=>falta(r,m,llega)<900);
    if(q.uso==='anden'||q.uso==='coche'||q.uso==='led'){
      const misma=r=>String(r.platform??r.track?.n??'')===q.via;
      const trenes=v.filter(misma);
      if(q.uso!=='coche'){
        // Una composición que termina su recorrido no produce una salida.
        // La vía muestra su procedencia mientras entra y desembarca.
        const entrada=upcomingArrivals(this.rows,m-2,120).find(r=>misma(r)&&
          (r.last||r.arrivalOnly)&&falta(r,m,true)<=12);
        if(entrada&&(!trenes.length||falta(entrada,m,true)<falta(trenes[0],m)))
          trenes.unshift({...entrada,finEnVia:true});
      }
      return trenes.slice(0,3);
    }
    if(q.uso==='salidas'||q.uso==='tablero-led'||llega){
      const n=this.filas(q),inicio=(q.pagina||0)*n;
      return inicio<v.length?v.slice(inicio,inicio+n):v.slice(0,n);
    }
    return [];
  }
  filas(q){return q.panel?q.panel.n:medidas(q.W,q.H).n}
  pinta(q,t=null){
    if(q.panel){
      const m=this.ahora??0,cat=/^(7[1-9]|04104|04307)/.test(String(this.layout?.id||''));
      if(q.uso==='led'){const r=this.contenido(q)[0]||null;q.mueve=ponVia(q.panel,r&&{...r,falta:falta(r,m,r.finEnVia)},t,{cat})}
      else q.mueve=ponTablero(q.panel,this.contenido(q),t,{cat,cuenta:r=>falta(r,m,q.llegada),accesoDe:r=>accesoDe(this.layout,r,q.llegada),viaDe:(r,f)=>viaDe(this.layout,r,f),
        aviso:cat?'PER SEGURETAT, NO PERDIN DE VISTA EL SEU EQUIPATGE.   POR SU SEGURIDAD, NO PIERDAN DE VISTA SU EQUIPAJE.':'POR SU SEGURIDAD, NO PIERDAN DE VISTA SU EQUIPAJE.   PLEASE KEEP YOUR LUGGAGE WITH YOU AT ALL TIMES.'});
      this.look?.invalidate?.();return;
    }
    const g=q.g,{W,H}=q,p=this['_'+q.uso]||this._salidas;
    q.fijo=!!q.texto||q.uso==='plano'||q.uso==='anuncio';
    g.setTransform(1,0,0,1,0,0);p.call(this,g,W,H,q,t);q.seg=Math.floor((this.ahora??0)*60+1e-6);
    q.t.needsUpdate=true;this.look?.invalidate?.();
  }
  _salidas(g,W,H,q,t){
    const modo=q.uso==='llegadas'?'llegadas':'salidas';
    tablero(g,W,H,{modo,filas:this.contenido(q),minuto:this.ahora??0,estacion:this.nombre,zona:this.rows.some(r=>esDe(r,q.zona))?rotuloZona(this.layout,q.zona):'',fecha:this.fecha,t,
      acceso:variosAccesos(this.layout)?r=>accesoDe(this.layout,r,modo==='llegadas'):null,viaDe:(r,f)=>viaDe(this.layout,r,f),cuenta:r=>falta(r,this.ahora??0,modo==='llegadas')});
  }
  _anden(g,W,H,q,t){
    const r=this.contenido(q)[0]||null,m=this.ahora??0;
    pantallaVia(g,W,H,{numero:q.via||'',tren:r&&{...r,falta:falta(r,m,r.finEnVia)},minuto:m,fecha:this.fecha,t});
  }
  _vertical(g,W,H,q,t){
    const m=this.minute??0,v=upcoming(this.rows,m,120).filter(r=>falta(r,m)<900),c=v.filter(r=>esDe(r,'cer'));
    vertical(g,W,H,{cercanias:c,larga:v.filter(r=>!c.includes(r)),minuto:this.ahora??0,fecha:this.fecha,t,
      aviso:AVISO[this.layout?.id]||null,acceso:variosAccesos(this.layout)?r=>accesoDe(this.layout,r):null,viaDe:(r,f)=>viaDe(this.layout,r,f),cuenta:r=>falta(r,this.ahora??0)});
  }
  _coche(g,W,H,q){
    const r=this.contenido(q)[0];
    g.fillStyle='#102341';g.fillRect(0,0,W,H);
    if(!r){escribe(g,'Vía '+(q.via||'–'),W/2,H/2,W*.9,H*.5,{peso:500,lado:'center'});return}
    escribe(g,`${r.product} ${r.number} · ${r.destination}`,W*.03,H*.5,W*.72,H*.46,{peso:500});
    escribe(g,hora(r.dep),W*.97,H*.5,W*.2,H*.5,{peso:500,lado:'right'});
  }
  _hora(g,W,H){reloj(g,W,H,{minuto:this.ahora??0})}
  _rotulo(g,W,H,q){
    const t=q.texto,l=String(t.texto||'').split('\n');
    g.fillStyle=t.fondo;g.fillRect(0,0,W,H);
    l.forEach((s,i)=>escribe(g,s,W/2,H*(i+.5)/l.length+H*.02,W*.92,H/l.length*.62,{peso:700,lado:'center',color:t.letra}));
  }
  _plano(g,W,H){
    // Plano de cercanías esquemático: líneas a 45°, como los de andén.
    g.fillStyle='#f6f7f8';g.fillRect(0,0,W,H);g.fillStyle='#0b3a66';g.fillRect(0,0,W,H*.09);
    escribe(g,'Plano de la red',W*.03,H*.048,W*.8,H*.05,{peso:700});
    const c=Object.values(LINEA).slice(0,7);g.lineWidth=H*.012;g.lineJoin='round';
    c.forEach((k,i)=>{
      const y=H*(.2+i*.105);g.strokeStyle=k;g.beginPath();g.moveTo(W*.05,y);g.lineTo(W*(.3+i*.02),y);g.lineTo(W*(.42+i*.02),H*.5+(i-3)*H*.018);g.lineTo(W*(.58+i*.02),H*.5+(i-3)*H*.018);g.lineTo(W*.72,H*(.9-i*.1));g.lineTo(W*.95,H*(.9-i*.1));g.stroke();
      for(let j=0;j<7;j++){const x=W*(.07+j*.033);g.fillStyle='#fff';g.beginPath();g.arc(x,y,H*.0075,0,7);g.fill();g.lineWidth=H*.004;g.strokeStyle='#222';g.stroke();g.lineWidth=H*.012;g.strokeStyle=k}
    });
  }
  _anuncio(g,W,H,q){
    // Carteles de la propia compañía: destinos y campañas, sin marcas ajenas.
    const l=[['#6b1f6b','#c2417c','Más cerca','de los tuyos'],['#0b3a66','#1fa3a0','Billete joven','Descubre la red'],['#b2451b','#f2b33d','Verano en tren','Playas del norte'],['#1d4d2b','#86b04a','Cero emisiones','Energía renovable']][q.n%4];
    const d=g.createLinearGradient(0,0,W,H);d.addColorStop(0,l[0]);d.addColorStop(1,l[1]);g.fillStyle=d;g.fillRect(0,0,W,H);
    g.globalAlpha=.16;g.fillStyle='#fff';for(let i=0;i<5;i++){g.beginPath();g.ellipse(W*(.2+i*.2),H*(1.02-i*.03),W*.42,H*(.2+i*.045),-.12*i,0,7);g.fill()}g.globalAlpha=1;
    const s=Math.min(W*.125,H*.12);
    escribe(g,l[2],W*.08,H*.3,W*.86,s,{peso:700});escribe(g,l[3],W*.08,H*.3+s*1.15,W*.86,s*.62,{peso:400});
    escribe(g,'ten fe',W*.08,H*.92,W*.5,s*.6,{peso:700});
  }
  dispose(){for(const q of this.hechas.values()){q.t.dispose();q.mat.dispose();q.panel?.matriz.dispose();q.cv.width=q.cv.height=1}this.hechas.clear()}
}
