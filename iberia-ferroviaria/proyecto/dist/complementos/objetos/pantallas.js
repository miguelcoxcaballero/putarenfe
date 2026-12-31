// Pantallas y teleindicadores: se dibujan en un lienzo con los trenes de verdad de la
// partida. Las que enseñan lo mismo comparten lienzo. Cuando una línea cambia, la nueva
// entra desde abajo y empuja a la vieja; el resto del panel no se toca.
import * as T from '../../estaciones/vendor/three.js';
import {departureAt,arrivalAt,upcoming,upcomingArrivals} from '../../estaciones/layout.js';

const FUENTE='"Barlow","Inter","Roboto","Helvetica Neue",Arial,sans-serif';
const hora=m=>{const t=((Math.floor(m)%1440)+1440)%1440;return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')};
const lienzo=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const limita=(v,a,b)=>Math.min(b,Math.max(a,v)),suave=v=>v*v*(3-2*v);
const falta=(r,m,llega=false)=>(llega?arrivalAt(r,m):departureAt(r,m))-m;
const LINEA={C1:'#66aede',C2:'#008c4a',C3:'#7b3f98',C4:'#0d5ba5',C5:'#f9b233',C6:'#e2202c',C7:'#e3000f',C8:'#8a8d8f',C9:'#a65e1a',C10:'#a8c41b',R1:'#73b0df',R2:'#009640',R3:'#e63027',R4:'#f6a22d'};
const COLOR=p=>/avlo/i.test(p)?'#4b2a8c':/avant/i.test(p)?'#b0205a':/ave|alta/i.test(p)?'#6b1f6b':/ouigo/i.test(p)?'#0aa5c8':/iryo/i.test(p)?'#e31b2f':/alvia|euromed|intercity/i.test(p)?'#7a3b8f':/media|regional|md/i.test(p)?'#e06a00':/cercan|rodal/i.test(p)?'#c8102e':'#51606e';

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

export class Pantallas{
  constructor({look,layout,calidad=2}){
    Object.assign(this,{look,layout,calidad});this.hechas=new Map();this.rows=[];this.minute=null;this.sucio=true;this.reloj=0;
    document.fonts?.ready?.then(()=>this.pide());
  }
  pide(){this.sucio=true}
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
    const uso=d.uso||p.uso||'salidas',via=uso==='anden'||uso==='coche'?this.via(s,d):null;
    const texto=r?{texto:d.texto??r.texto,fondo:d.fondo||r.fondo||'#12304f',letra:d.letra||r.letra||'#fff'}:null;
    const pagina=Math.max(0,Math.floor(d.pagina??p.pagina??0));
    const k=[uso,(w/h).toFixed(2),via,uso==='anuncio'?Math.floor((s.azar||0)*4):'',texto?JSON.stringify(texto):'',d.nivel||'',pagina].join('|');
    let q=this.hechas.get(k);
    if(!q){
      const a=limita(w/h,.2,12),max=this.calidad>1?1024:512,W=a>=1?max:Math.round(max*a/64)*64||64,H=a>=1?Math.max(64,Math.round(max/a/8)*8):max;
      const cv=lienzo(W,H),t=new T.CanvasTexture(cv);
      t.colorSpace=T.SRGBColorSpace;t.anisotropy=this.calidad>1?8:2;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;
      const mat=new T.MeshBasicMaterial({map:t,toneMapped:false,side:T.FrontSide});
      mat.name=texto?'rotulo':'pantalla';mat.userData.noCast=true;
      if(texto){mat.toneMapped=true}
      q={cv,g:cv.getContext('2d',{alpha:false}),t,mat,W,H,uso,via,pagina,texto,lineas:[],vivo:false,n:Math.floor((s.azar||0)*4)};
      this.hechas.set(k,q);this.dibuja(q,1);
    }
    return q.mat;
  }
  tick(dt,{rows,minute}){
    const m=Math.floor(minute??0);
    if(rows!==this.rows||m!==this.minute){this.rows=rows||[];this.minute=m;this.sucio=true}
    let vivo=false;
    if(this.sucio){this.sucio=false;for(const q of this.hechas.values())this.prepara(q)}
    this.reloj+=dt;
    const toca=this.reloj>.04||!dt;
    for(const q of this.hechas.values())if(q.vivo){vivo=true;q.t0+=dt||3;if(toca)this.dibuja(q)}
    if(toca)this.reloj=0;
    return vivo;
  }
  // Contenido que toca ahora: líneas con una clave; si la clave cambia, esa línea se anima.
  contenido(q){
    const m=this.minute??0,llega=q.uso==='llegadas';
    const v=(llega?upcomingArrivals:upcoming)(this.rows,m,120).filter(r=>falta(r,m,llega)<900);
    if(q.uso==='anden'||q.uso==='coche'){
      const misma=r=>String(r.platform??r.track?.n??'')===q.via;
      const trenes=v.filter(misma);
      if(q.uso==='anden'){
        // Una composición que termina su recorrido no produce una salida.
        // La vía muestra su procedencia mientras entra y desembarca.
        const entrada=upcomingArrivals(this.rows,m-2,120).find(r=>misma(r)&&
          (r.last||r.arrivalOnly)&&falta(r,m,true)<=12);
        if(entrada&&(!trenes.length||falta(entrada,m,true)<falta(trenes[0],m)))
          trenes.unshift({...entrada,finEnVia:true});
      }
      return trenes.slice(0,3);
    }
    if(q.uso==='salidas'||llega){
      const n=this.filas(q),inicio=(q.pagina||0)*n;
      return inicio<v.length?v.slice(inicio,inicio+n):v.slice(0,n);
    }
    return [];
  }
  filas(q){return limita(Math.round((q.H/q.W)*13.5)-1,2,14)}
  prepara(q){
    if(q.texto||q.uso==='plano'||q.uso==='anuncio'){if(!q.hecho){q.hecho=true;this.pinta(q)}return}
    const l=this.contenido(q),n=q.uso==='anden'||q.uso==='coche'?1:this.filas(q),nuevas=[];
    let cambia=false;
    for(let i=0;i<n;i++){
      const r=l[i]||null,c=r?[r.key??r.id,r.number,r.dep,r.arrival,r.origin,r.destination,r.delay,r.platform,q.uso==='anden'?falta(r,this.minute)<=0:''].join():'';
      const a=q.lineas[i];
      if(a&&a.c===c)nuevas.push({c,r,de:null});else{nuevas.push({c,r,de:a?a.r:null,muda:!!a});cambia||=!!a}
    }
    q.lineas=nuevas;q.t0=0;q.vivo=cambia;
    if(!cambia)this.dibuja(q,1);
  }
  dibuja(q,fijo){
    if(q.texto||q.uso==='plano'||q.uso==='anuncio'){this.pinta(q);return}
    const T_=.7,u=i=>fijo?1:limita((q.t0-i*.07)/T_,0,1),n=q.lineas.length;
    this.pinta(q,(i,ancho,x,y,h,pinta)=>{
      const l=q.lineas[i];if(!l)return;const k=l.muda?suave(u(i)):1;
      const g=q.g;g.save();g.beginPath();g.rect(x,y,ancho,h);g.clip();
      if(k<1&&l.de!==undefined){g.save();g.translate(0,-h*k);pinta(l.de);g.restore()}
      g.translate(0,h*(1-k));pinta(l.r);g.restore();
    });
    if(!fijo&&u(n-1)>=1){q.vivo=false;for(const l of q.lineas)l.muda=false}
  }
  pinta(q,linea){
    const g=q.g,{W,H}=q,p=this['_'+q.uso]||this._salidas;
    g.setTransform(1,0,0,1,0,0);p.call(this,g,W,H,q,linea||((i,a,x,y,h,f)=>f(q.lineas[i]?.r)));
    q.t.needsUpdate=true;this.look?.invalidate?.();
  }
  _salidas(g,W,H,q,linea){
    const n=this.filas(q),cab=H/(n+1.25)*1.25,h=(H-cab)/n,x=W*.022,llega=q.uso==='llegadas';
    g.fillStyle='#070b12';g.fillRect(0,0,W,H);
    g.fillStyle=llega?'#0f5c3f':'#0b3a66';g.fillRect(0,0,W,cab);
    const s=cab*.56;
    escribe(g,llega?'Llegadas':'Salidas',x,cab*.53,W*.3,s,{peso:700});
    g.font=`700 ${s}px ${FUENTE}`;const w0=g.measureText(llega?'Llegadas':'Salidas').width;
    escribe(g,llega?'Arrivals':'Departures',x+w0+s*.4,cab*.55,W*.3,s*.72,{peso:400,color:'#b9d3ec'});
    escribe(g,hora(this.minute??0),W-x,cab*.53,W*.2,s*1.05,{peso:700,lado:'right'});
    const col=W>H*1.25?[.022,.135,.55,.80,.875]:[.022,.17,.60,.0,.88],peq=h*.27;
    const t=Math.min(h*.56,W*.042);
    for(let i=0;i<n;i++)linea(i,W,0,cab+i*h,h+.5,r=>{
      const y=cab+i*h,c=y+h*.52;
      g.fillStyle=i%2?'#0a101a':'#101a29';g.fillRect(0,y,W,h+1);
      if(!r){
        if(!i)escribe(g,llega?'Sin llegadas previstas':'Sin salidas previstas',x,c,W-x*2,t*.82,{peso:500,color:'#98b0cc'});
        return;
      }
      const tarde=(r.delay||0)>0,f=falta(r,this.minute,llega);
      escribe(g,hora(llega?r.arrival:r.dep),W*col[0],c,W*.105,t,{peso:700,color:'#ffd43b'});
      escribe(g,llega?(r.origin||r.origen||'—'):r.destination,W*col[1],c,W*(col[2]-col[1]-.012),t,{peso:600});
      const pr=String(r.local&&r.line||r.product||''),px=t*.72,lc=LINEA[pr.toUpperCase().replace(/\s/g,'')];
      g.fillStyle=lc||COLOR(pr);const aw=W*((col[3]||col[4])-col[2]-.02),bw=Math.min(aw,W*.11);
      g.beginPath();g.roundRect?.(W*col[2],c-t*.55,bw,t*1.1,t*.16);g.fill();
      escribe(g,pr,W*col[2]+bw/2,c+t*.03,bw*.88,px,{peso:700,lado:'center'});
      escribe(g,r.number,W*col[2]+bw+t*.35,c,aw-bw-t*.4,px,{peso:500,color:'#cfd9e6'});
      if(col[3]){
        const o=tarde?'+'+Math.round(r.delay)+' min':f<=0?'En vía':f<=3?'Próximo':'';
        if(o)escribe(g,o,W*col[3],c,W*.07,px*.95,{peso:600,color:tarde?'#ff8a5c':'#7ee2a8'});
      }
      if(r.platform)escribe(g,r.platform,W*.955,c,W*.05,t*1.08,{peso:700,lado:'center'});
    });
    escribe(g,'Vía',W*.955,cab*.86,W*.05,Math.min(cab*.2,peq*1.2),{peso:500,lado:'center',color:'#b9d3ec'});
  }
  _anden(g,W,H,q,linea){
    g.fillStyle='#060a11';g.fillRect(0,0,W,H);
    const a=Math.min(H,W*.34),bv=Math.min(W*.2,H*.9);
    g.fillStyle='#0b3a66';g.fillRect(0,0,bv,H);
    escribe(g,'Vía',bv/2,H*.2,bv*.8,a*.14,{peso:500,lado:'center',color:'#cfe2f5'});
    escribe(g,q.via||'–',bv/2,H*.58,bv*.86,Math.min(a*.58,bv*.8),{peso:700,lado:'center'});
    linea(0,W-bv,bv,0,H,r=>{
      g.fillStyle='#060a11';g.fillRect(bv,0,W-bv,H);
      const x=bv+a*.12,w=W-bv-a*.24;
      if(!r){escribe(g,'Próximo tren sin asignar',x,H*.5,w,a*.17,{peso:500,color:'#8796a8'});return}
      const f=Math.round(falta(r,this.minute,r.finEnVia)),pr=String(r.local&&r.line||r.product||''),t=a*.34;
      const destino=r.finEnVia?(r.origin||r.origen?'De '+(r.origin||r.origen):'Fin de trayecto'):r.destination;
      escribe(g,destino,x,H*.36,w,t,{peso:700});
      escribe(g,hora(r.finEnVia?r.arrival:r.dep),x,H*.74,w*.26,t*.86,{peso:700,color:'#ffd43b'});
      const bx=x+w*.28,bw=Math.min(w*.24,t*3);
      g.fillStyle=LINEA[pr.toUpperCase().replace(/\s/g,'')]||COLOR(pr);g.beginPath();g.roundRect?.(bx,H*.74-t*.42,bw,t*.84,t*.12);g.fill();
      escribe(g,pr,bx+bw/2,H*.75,bw*.88,t*.52,{peso:700,lado:'center'});
      escribe(g,r.number,bx+bw+t*.3,H*.745,w*.16,t*.5,{peso:500,color:'#cfd9e6'});
      const o=r.finEnVia?f<=0?'Fin de trayecto':'Llegada':(r.delay||0)>0?'+'+Math.round(r.delay)+' min':f<=0?'En vía':f+' min';
      escribe(g,o,x+w,H*.745,w*.24,t*.74,{peso:700,lado:'right',color:(r.delay||0)>0?'#ff8a5c':'#7ee2a8'});
    });
  }
  _coche(g,W,H,q,linea){
    linea(0,W,0,0,H,r=>{
      g.fillStyle='#060a11';g.fillRect(0,0,W,H);
      if(!r){escribe(g,'Vía '+(q.via||'–'),W/2,H/2,W*.9,H*.5,{lado:'center',color:'#8796a8'});return}
      escribe(g,`${r.product} ${r.number} · ${r.destination}`,W*.03,H*.5,W*.72,H*.46,{peso:600});
      escribe(g,hora(r.dep),W*.97,H*.5,W*.2,H*.5,{peso:700,lado:'right',color:'#ffd43b'});
    });
  }
  _hora(g,W,H){
    g.fillStyle='#060a11';g.fillRect(0,0,W,H);
    escribe(g,hora(this.minute??0),W/2,H*.53,W*.92,Math.min(H*.8,W*.36),{peso:700,lado:'center',color:'#ffd43b'});
  }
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
  dispose(){for(const q of this.hechas.values()){q.t.dispose();q.mat.dispose();q.cv.width=q.cv.height=1}this.hechas.clear()}
}
