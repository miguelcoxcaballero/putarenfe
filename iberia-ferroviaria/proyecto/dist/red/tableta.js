// La tableta vive en la barra, en el sitio del reloj: su pantalla de bloqueo es la hora del juego.
// Al tocarla sale al centro con su pantalla de inicio y la barra se corre para llenar el hueco.
// Lo que ya es un panel o una ventana del juego se enseña dentro sin cambiar nada: la tableta mueve
// aquí #sheet y #overlay mientras está abierta y los devuelve a su sitio al cerrarse. Lo demás
// tiene su archivo: tableta-correo, tableta-anden, tableta-musica, tableta-calendario y tableta-vistas.
import {APPS,DOCK,REJILLA,icono,glifo} from './tableta-iconos.js';
import {vistas,cielo,tiempoEn,MADRID,ciudad} from './tableta-vistas.js';
import * as correo from './tableta-correo.js';
import * as anden from './tableta-anden.js';
import * as musica from './tableta-musica.js';
import * as calendario from './tableta-calendario.js';
import {Avisos,vistaAverias,graves} from './tableta-avisos.js';
import {panels as control} from './control.js';
import {$,$$,esc,icon,date,initial,clock,money,signed,num,setText,funde,prosa} from './ui.js';
import {cause,tripNo} from './regulacion.js';
import {timetableFor} from './operaciones.js';
import {STOCK,productName,poster} from './material.js';
import {photo} from './prensa.js';
import {salidas,hora} from './pantalla.js';

Object.assign(vistas,{correo:correo.vista,anden:anden.vista,musica:musica.vista,calendario:calendario.vista,averias:vistaAverias(control)});
const porModal={},porPanel={};
for(const [id,a] of Object.entries(APPS)){for(const m of a.modales||[])porModal[m]=id;for(const p of a.paneles||[])porPanel[p]=id}
const quieta=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const MARCO=2816/2155,CANTO=8.5/281.6;      // cuerpo de 281,6 × 215,5 mm y borde negro de 8,5 mm
const SALIDA=280;                           // lo que tarda en salir o volver, en milisegundos
const VUELVE=new Set(['close-panel','close-modal','back','pop-compra','confirm']);

// Próximos trenes propios, con la forma de fila de las pantallas de estación.
export function misSalidas(g,n){
  // Una sola estación, como en un panel de verdad: la que más trenes despacha de aquí a la noche.
  const sale=t=>t.service.plan.stops.at(t.back?-1:0).id,l=g.sim.today.filter(t=>!t.freight&&t.start+(t.delay||0)>=g.s.minute),c=new Map();
  for(const t of l)c.set(sale(t),(c.get(sale(t))||0)+1);
  const aqui=[...c].sort((a,b)=>b[1]-a[1])[0]?.[0];
  return l.filter(t=>sale(t)===aqui).slice(0,n).map(t=>{
    const calls=timetableFor(t.service,t.back),de=calls[0],a=calls.at(-1);
    return {id:t.id,dep:t.start,arrival:t.start+a.arrival,delay:t.delay,origin:ciudad(g,de.id),destination:ciudad(g,a.id),product:productName(STOCK[t.service.model],g.s.date),
      number:tripNo(t),platform:g.sim.slots?.byTrain.get(t.id)?.via?.[de.id],stops:calls.slice(1,-1).map(c=>({n:ciudad(g,c.id),t:t.start+c.arrival}))};
  });
}

class Tableta{
  constructor(g){
    this.g=g;this.estado='asoma';this.app='';this.vistoAnden=null;this.mensajes=0;this.ultimoAviso=null;this.ver={};
    const n=this.nodo=document.createElement('div');n.id='tableta';n.dataset.estado='asoma';
    n.innerHTML=`<button type="button" class="tab-fondo" data-do="tab-cierra" aria-label="Guardar la tableta" tabindex="-1"></button>
      <button type="button" class="tab-saliente" data-do="tableta" title="Abrir la tableta" aria-label="Abrir la tableta"><b class="tab-globo" hidden></b></button>
      <section class="tab-cuerpo" role="dialog" aria-label="Tableta" inert>
        <i class="tab-camara" aria-hidden="true"></i>
        <div class="tab-pantalla"><div class="tab-lienzo">
          <img class="tab-papel" alt="" draggable="false">
          <div class="tab-inicio"></div>
          <div class="tab-app" hidden><div class="tab-hueco" tabindex="-1"><div class="tab-vista"></div></div></div>
          <div class="tab-estado"><time></time><span class="tab-dia"></span><span class="tab-senal">${glifo.wifi}<em></em>${glifo.bateria}</span></div>
          <div class="tab-bloqueo" aria-hidden="true"><span id="hud-clock">${hora({minuto:()=>this.minuto,clave:'tableta-hora',nitidez:2})}</span><span id="hud-day"></span></div>
          <div class="tab-aviso" role="status" hidden></div>
          <button type="button" class="tab-gesto" data-do="tab-inicio" aria-label="Volver al inicio de la tableta" title="Inicio"></button>
        </div></div>
      </section>
      <button type="button" class="tab-cerrar" data-do="tab-cierra" title="Guardar la tableta (Esc)" aria-label="Guardar la tableta">${icon('x',26)}</button>`;
    document.body.append(n);
    const q=s=>$(s,n);
    Object.assign(this,{cuerpo:q('.tab-cuerpo'),pantalla:q('.tab-pantalla'),lienzo:q('.tab-lienzo'),inicioN:q('.tab-inicio'),appN:q('.tab-app'),hueco:q('.tab-hueco'),vistaN:q('.tab-vista'),globo:q('.tab-globo'),saliente:q('.tab-saliente'),gesto:q('.tab-gesto'),papel:q('.tab-papel'),cintaN:q('.tab-aviso')});
    this.sitios={};this.avisador=new Avisos(this);
    this.sheet=$('#sheet');this.overlay=g.overlay;
    this.mide=this.mide.bind(this);this.tecla=this.tecla.bind(this);this.toque=this.toque.bind(this);
    addEventListener('resize',this.mide);addEventListener('keydown',this.tecla,true);addEventListener('click',this.toque,true);
    n.addEventListener('keydown',e=>{if(g.viewer)e.stopPropagation()});
    // Las listas largas siguen al llegar abajo; las búsquedas se hacen al escribir.
    this.vistaN.addEventListener('scroll',e=>{const c=e.target;if(c.dataset?.sitio!==undefined)this.sitios[this.app+c.dataset.sitio]=c.scrollTop;if(c.dataset?.mas&&c.scrollHeight-c.scrollTop-c.clientHeight<700){c.dataset.mas='';this.ver.n=(+this.ver.n||18)+18;this.pintaVista(true)}},{capture:true,passive:true});
    this.vistaN.addEventListener('input',e=>{if(e.target.dataset.busca===undefined)return;this.ver.busca=e.target.value;this.ver.n=18;this.pintaVista(true)});
    this.ojo=new MutationObserver(()=>this.sincroniza());
    this.ojo.observe(this.overlay,{childList:true});this.ojo.observe(this.sheet,{childList:true,attributes:true,attributeFilter:['hidden','class']});
    // El gesto de inicio también se puede arrastrar hacia arriba.
    let y=null;this.gesto.addEventListener('pointerdown',e=>{y=e.clientY;this.gesto.setPointerCapture(e.pointerId)});
    this.gesto.addEventListener('pointerup',e=>{const sube=y!==null&&y-e.clientY>24;y=null;if(sube){this.arrastrado=performance.now();this.inicio()}});
    this.fondo();this.mide();this.pinta();
    this.reloj=setInterval(()=>this.late(),400);
  }
  fuera(){
    clearInterval(this.reloj);this.ojo.disconnect();this.avisador.fuera();
    removeEventListener('resize',this.mide);removeEventListener('keydown',this.tecla,true);removeEventListener('click',this.toque,true);
    this.devuelve();this.nodo.remove();
  }
  get abierta(){return this.estado==='abierta'}
  get tapado(){return !!this.g.modalName||!!this.g.viewer}
  // Dentro de una estación manda la hora de la visita.
  get minuto(){const {g}=this;return g.viewer?.api?.replay?.minute??g.time??g.s?.minute??0}
  suena(r){this.g.audio?.clic?.(r)}

  /* Medidas: el cuerpo conserva siempre su proporción; lo de dentro se compone a tamaño de tableta y se escala entero. */
  mide(){
    const W=innerWidth,H=innerHeight,pie=H>W*1.04,asp=pie?1/MARCO:MARCO,movil=Math.min(W,H)<600;
    const libreX=W-(pie||movil?12:W/H>1.5?24:132),libreY=H-(pie?132:movil?12:24);
    const ancho=Math.floor(Math.min(libreX,libreY*asp)),alto=ancho/asp,canto=CANTO*(pie?alto:ancho),n=this.nodo;
    const x=(W-ancho)/2,y=(H-alto)/2;
    n.classList.toggle('tab-pie',pie);
    // Dentro: 1024 × 768 puntos en horizontal, 768 × 1024 en vertical y, en el teléfono, el tamaño que se lea bien.
    const pw=ancho-2*canto,corto=Math.min(pw,pw*(pie?4/3:3/4)),mini=corto<500,base=mini?corto/.92:768;
    const lw=pie?base:base*4/3,lh=pie?base*4/3:base;
    n.classList.toggle('tab-mini',mini);this.lw=lw;this.lh=lh;this.k=pw/lw;
    const h=this.sitio(W,H),ps=h.w/ancho,px=h.x-x,py=h.y-y;
    for(const [k,v] of Object.entries({'--ta':ancho,'--tx':x,'--ty':y,'--tc':canto,'--lw':lw,'--lh':lh,'--px':px,'--py':py,'--tp':pw}))n.style.setProperty(k,v.toFixed(2)+'px');
    n.style.setProperty('--k',this.k.toFixed(5));n.style.setProperty('--ps',ps.toFixed(5));
    // La pantalla de bloqueo se compone a su tamaño real y se agranda lo que la tableta encoge.
    const canto0=canto*ps;n.style.setProperty('--r',(1/ps/this.k).toFixed(4));n.style.setProperty('--bw',(h.w-2*canto0).toFixed(1)+'px');n.style.setProperty('--bh',(H-h.pie-h.y-canto0).toFixed(1)+'px');
    n.style.setProperty('--pie',h.pie+'px');
    Object.assign(this.saliente.style,{left:h.x+'px',top:h.y+'px',width:h.w+'px',height:(H-h.pie-h.y)+'px'});
    const c=$('.tab-cerrar',n).style;c.left=Math.min(W-52,pie?x+ancho-48:x+ancho+12)+'px';c.top=Math.max(4,pie?y-52:y)+'px';
  }

  // Dónde asoma: en el hueco de la barra o, dentro de una estación, en la esquina que le deja el visor.
  sitio(W,H){
    const seguro=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-bottom'))||0;
    if(this.g.viewer){const ancha=W>=1100,pie=ancha?0:64+seguro,y=ancha?H-64-seguro-28:H-pie-44-28;return {x:0,w:196,y,pie}}
    const r=$('.hueco-tableta')?.getBoundingClientRect(),q=r?.height?r:this.hueco0||{left:0,top:H-66,width:194,bottom:H};
    if(r?.height)this.hueco0={left:r.left,top:r.top,width:r.width,bottom:r.bottom};
    const chica=small();return {x:q.left+4,w:q.width-8,y:q.top-(chica?10:26),pie:chica?H-q.bottom:0};
  }
  // La barra se corre hacia el hueco (o le hace sitio) moviéndose solo con transform.
  corre(fuera){
    const c=$('.cockpit'),piezas=$$('.cab-marcha,.dock,.readings',c||document.body);if(!c||c.classList.contains('sin-tableta')===fuera)return;
    const antes=piezas.map(n=>n.getBoundingClientRect().left);c.classList.toggle('sin-tableta',fuera);if(quieta())return;
    this.pasos??=[];
    piezas.forEach((n,i)=>{
      this.pasos[i]?.cancel();const d=antes[i]-n.getBoundingClientRect().left;
      if(Math.abs(d)>.5)this.pasos[i]=n.animate([{transform:`translateX(${d.toFixed(1)}px)`},{transform:'none'}],{duration:SALIDA,easing:'cubic-bezier(.2,.8,.2,1)'});
    });
  }

  /* Inicio */
  fondo(){const u=this.g.pref.fondoTableta||poster(this.g.s?.date||'2027-01-01','anden');if(this.papel.getAttribute('src')!==u)this.papel.src=u}
  avisos(){
    const {s,sim}=this.g;
    return {rail:s.press.filter(a=>!a.read).length,correo:(sim.purpose.pendiente||0)+correo.sinLeer(this.g),anden:this.mensajes,averias:graves(this.g).length};
  }
  inicioHTML(){
    const {g}=this,{s,sim}=g,a=s.press[0],w=tiempoEn(g,MADRID),filas=misSalidas(g,4),n=this.avisos();
    const mes=s.month.income-s.month.expenses,max=Math.max(...[780,930].map(m=>tiempoEn(g,MADRID,s.date,m).temperature),w.temperature),min=Math.min(...[300,420].map(m=>tiempoEn(g,MADRID,s.date,m).temperature),w.temperature);
    const app=(id,nombre=true)=>`<button type="button" class="tab-icono" data-key="i-${id}" data-do="tab-app" data-id="${id}" aria-label="${esc(APPS[id].n+(n[id]?', '+n[id]+' sin leer':''))}">${icono(id,g)}${nombre?`<span>${esc(APPS[id].n)}</span>`:''}${n[id]?`<b class="tab-globo">${n[id]>99?'99+':n[id]}</b>`:''}</button>`;
    return prosa(`<div class="tab-widgets">
      ${a?`<button type="button" class="tab-w tab-noticia" data-do="read" data-id="${esc(a.id)}">${photo(g,a,'',true)}<span><em class="tab-mancheta" aria-hidden="true">EL RA<i>Í</i>L</em><b>${esc(a.title)}</b><small>${date(a.date,'short')}</small></span></button>`:''}
      <div class="tab-w tab-trenes${filas.length?'':' nada'}">${filas.length?salidas({filas,filasVisibles:4,compacta:true,minuto:()=>g.time??0,fecha:()=>s.date,accion:'trip',clave:'tableta'}):`<button type="button" data-do="new-line">${icon('route',30)}<b>Crea tu primera línea</b></button>`}</div>
      <button type="button" class="tab-w tab-wt" data-do="tab-app" data-id="tiempo" aria-label="Tiempo en Madrid, ${w.temperature} grados, ${esc(w.kind)}">${cielo(w,46)}<span><b>${w.temperature}°</b><small>Madrid</small></span><p>${esc(w.kind)}<br>Máx. ${max}°, mín. ${min}°</p></button>
      <button type="button" class="tab-w tab-wc" data-do="finances"><small>Caja</small><b>${s.unlimited?'Sin límite':money(s.cash,s.cash<1e3?1:0)}</b><p class="${mes<0?'mal':'bien'}">${signed(mes)} este mes</p></button></div>
      <nav class="tab-rejilla" aria-label="Aplicaciones">${REJILLA.map(id=>app(id)).join('')}</nav>
      <nav class="tab-dock" aria-label="Aplicaciones principales">${DOCK.map(id=>app(id)).join('')}</nav>`);
  }
  pinta(){
    const {g}=this;if(!g.s||!g.sim)return;
    const s=g.s,h=clock(g.time??s.minute),q=x=>$(x,this.nodo),dia=initial(date(s.date,'week'))+', '+date(s.date,'long').replace(/ de \d+$/,'');
    setText(q('.tab-estado time'),h);setText(q('.tab-dia'),initial(date(s.date,'wd'))+' '+date(s.date,'short'));
    setText(q('#hud-day'),initial(date(s.date,'wd'))+' '+date(s.date,'medium'));
    const t=this.total;this.saliente.setAttribute('aria-label',h+', '+dia+'. Abrir la tableta'+(t?', '+t+(t===1?' aviso':' avisos'):''));
    const carga=Math.max(18,Math.round(100-((s.minute+1020)%1440)/1440*78));setText(q('.tab-senal em'),carga+' %');this.nodo.style.setProperty('--carga',carga/100);
    if(this.abierta&&!this.app&&!this.ocupada){
      const molde=document.createElement('div');molde.className='tab-inicio';molde.innerHTML=this.inicioHTML();funde(this.inicioN,molde);
    }
    const viva=this.abierta&&vistas[this.app]?.viva;if(viva&&performance.now()-(this.vistaEn||0)>viva)this.pintaVista();
  }
  late(){
    const {g}=this;if(!g.ready||!g.s)return;
    if(this.visor!==g.viewer){this.visor=g.viewer;if(this.abierta&&this.enVisor!==g.viewer)this.cierra(true);this.mide();this.sello=''}
    this.avisador.late();
    if(this.abierta&&this.app)vistas[this.app]?.late?.(g,this);
    const t=performance.now(),s=g.s,sello=s.date+Math.floor(s.minute);
    if(t-(this.ultimoMuro||-9e9)>4000){this.ultimoMuro=t;this.muro()}
    const n=this.avisos(),total=Math.min(99,n.rail+n.correo+n.anden+n.averias);
    if(total!==this.total){
      if(this.total!==undefined&&total>this.total&&!g.modalName&&!g.viewer&&!$('.titular')&&g.speed<4)this.suena([['campanilla',1.3,0,.3]]);
      this.total=total;this.globo.hidden=!total;setText(this.globo,String(total||''));this.sello='';
    }
    if(this.sello===sello||t-(this.pintado||0)<(this.abierta?400:900))return;
    this.sello=sello;this.pintado=t;this.pinta();
  }
  // Mensajes nuevos en El Andén desde la última vez que se abrió.
  muro(){
    const s=this.g.s,hora=s.date+Math.floor(s.minute/60);if(hora===this.horaMuro)return;this.horaMuro=hora;
    let l=[];try{l=this.g.sim.insight().dia({fecha:s.date},s.minute/60).mensajes}catch{return}
    anden.archiva(this.g,l);
    if(!this.vistoAnden||this.app==='anden')this.vistoAnden=new Set(l.map(m=>m.id));
    this.mensajes=l.filter(m=>!this.vistoAnden.has(m.id)).length;
  }

  /* Abrir y guardar */
  abre(){
    if(this.abierta||!this.g.ready)return;
    this.enVisor=this.g.viewer;const v=$('.visitor');if(v)v.inert=true;
    this.estado='abierta';this.base=this.g.page;this.desde=this.app?'fuera':'inicio';
    clearTimeout(this.fin);this.mide();this.fondo();this.pinta();this.nodo.classList.remove('tab-vuelve');this.nodo.dataset.estado='abierta';this.corre(true);this.cuerpo.inert=false;this.g.root.inert=true;
    document.documentElement.classList.add('con-tableta');
    if(!this.app)this.cuerpo.querySelector('.tab-icono')?.focus({preventScroll:true});
  }
  cierra(ya=false){
    if(!this.abierta)return;
    if(ya)this.suelta();
    const n=this.nodo;this.estado='asoma';n.classList.add('tab-vuelve');n.dataset.estado='asoma';this.corre(false);this.cuerpo.inert=true;this.ocupada=true;
    document.documentElement.classList.remove('con-tableta');const v=$('.visitor');if(v)v.inert=false;
    clearTimeout(this.fin);
    const fin=()=>{if(!quieta()&&this.cuerpo.getAnimations().some(a=>a.playState==='running'))return this.fin=setTimeout(fin,60);n.classList.remove('tab-vuelve');this.suelta();this.ocupada=false;this.g.root.inert=this.tapado;this.sello='';if(!this.tapado)this.saliente.focus({preventScroll:true})};
    if(ya){this.ocupada=false;this.g.root.inert=this.tapado;this.fin=setTimeout(()=>n.classList.remove('tab-vuelve'),SALIDA)}else this.fin=setTimeout(fin,quieta()?0:SALIDA+10);
  }
  // Cierra en el juego lo que hubiera dentro y devuelve los contenedores a su sitio.
  suelta(){
    const g=this.g,antes=this.ocupada;this.ocupada=true;
    if(g.modalName&&this.hueco.contains(this.overlay)&&(porModal[g.modalName]||g.modalName==='confirm'))g.dismiss();
    if(g.page&&this.hueco.contains(this.sheet)&&porPanel[g.page.kind]===this.app)g.closePage();
    this.devuelve();this.app='';this.appN.hidden=true;this.appN.className='tab-app';this.nodo.dataset.app='';this.vistaN.replaceChildren();this.ver={};this.ocupada=antes;
  }
  devuelve(){
    if(this.hueco.contains(this.sheet)&&this.g.root.isConnected){const f=$('#floater');f?f.before(this.sheet):this.g.root.append(this.sheet)}
    if(this.hueco.contains(this.overlay))$('#notices').after(this.overlay);
  }
  hospeda(n){
    if(this.hueco.contains(n))return;
    const a=document.activeElement,dentro=n.contains(a),cuerpo=$('.panel-body',n),y=cuerpo?.scrollTop;
    this.hueco.append(n);if(y)cuerpo.scrollTop=y;if(dentro)a.focus({preventScroll:true});
  }
  // Dice qué hay que enseñar mirando el estado del juego. Se puede llamar las veces que haga falta.
  sincroniza(){
    const g=this.g;if(this.ocupada||!g.ready)return;
    const m=g.modalName,k=g.page?.kind,mia=porModal[m]||g.page!==this.base&&porPanel[k];
    // Lo que ya tiene aplicación propia se abre en ella y la ventana de antes se cierra.
    if(mia&&vistas[mia]&&(this.abierta||APPS[mia].sola)){this.ocupada=true;if(m)g.dismiss();else g.closePage();this.ocupada=false;return this.lanza(mia)}
    if(g.viewer!==(this.abierta?this.enVisor:null)){if(this.abierta)this.cierra(true);return}
    if(m){
      const app=porModal[m];
      if(m==='confirm'){if(this.abierta)this.hospeda(this.overlay);return}
      if(app&&(this.abierta||APPS[app].sola))return this.muestra(app,this.overlay);
      if(this.abierta)this.cierra(true);
      this.devuelve();return;
    }
    const app=k&&g.page!==this.base&&porPanel[k];
    if(app&&(this.abierta||APPS[app].sola))return this.muestra(app,this.sheet);
    if(!this.abierta)return;
    g.root.inert=true;
    // Una ficha del mapa pedida desde la tableta: se guarda y, si se estaba en una estación, se sale.
    if(k&&g.page!==this.base){this.cierra(true);if(g.viewer)g.closeViewer?.();return}
    if(this.app&&!vistas[this.app]){
      if(this.desde==='fuera'||!VUELVE.has(this.mando))return this.cierra(true);
      this.recoge();
    }
  }
  muestra(app,host){
    const nueva=this.app!==app;
    if(nueva){this.vistaN.replaceChildren();this.app=app;this.nodo.dataset.app=app;this.appN.className='tab-app tab-a-'+app;this.appN.hidden=false}
    if(host)this.hospeda(host);
    if(app==='anden'){this.mensajes=0;this.vistoAnden=null;this.horaMuro=''}
    if(!this.abierta)this.abre();else if(nueva)this.crece();
    if(host===this.sheet)this.base=null;      // esa ficha es la aplicación, no lo que había detrás
    this.g.root.inert=true;
    if(!this.hueco.contains(document.activeElement))this.hueco.focus({preventScroll:true});
  }
  // De icono a pantalla completa y vuelta.
  marcoIcono(){
    const i=$(`.tab-icono[data-id="${this.app}"] .tab-ico`,this.inicioN);if(!i)return null;
    const a=i.getBoundingClientRect(),b=this.lienzo.getBoundingClientRect(),{lw,lh,k}=this,c=Math.min(lw,lh),s=a.width/k/c,dx=(lw-c)/2,dy=(lh-c)/2;
    return {transform:`translate(${((a.left-b.left)/k-dx*s).toFixed(1)}px,${((a.top-b.top)/k-dy*s).toFixed(1)}px) scale(${s.toFixed(4)})`,clipPath:`inset(${dy}px ${dx}px round ${c*.23}px)`};
  }
  crece(){
    const d=this.marcoIcono();if(!d||quieta())return;
    this.appN.animate([{...d,opacity:.2},{opacity:1,offset:.3},{transform:'none',clipPath:'inset(0 0 round 0)',opacity:1}],{duration:320,easing:'cubic-bezier(.2,.8,.2,1)'});
  }
  recoge(antes){
    const d=this.marcoIcono(),fin=()=>{antes?.();this.suelta();this.ocupada=false;this.base=this.g.page;this.g.root.inert=this.abierta;this.desde='inicio';this.sello='';this.pinta();$(`.tab-icono`,this.inicioN)?.focus({preventScroll:true})};
    if(!d||quieta())return fin();
    this.ocupada=true;
    this.appN.animate([{transform:'none',clipPath:'inset(0 0 round 0)',opacity:1},{opacity:1,offset:.7},{...d,opacity:0}],{duration:280,easing:'cubic-bezier(.3,0,.2,1)'}).onfinish=fin;
  }
  inicio(){
    if(!this.abierta||this.ocupada)return;
    if(this.app){this.suena([['pulsador',.95,0,.5]]);this.recoge()}else{this.suena([['seguro',.9,0,.6]]);this.cierra()}
  }
  // Cambia de aplicación sin pasar por el inicio.
  cambia(f){if(this.app)this.suelta();this.base=this.g.page;f()}
  lanza(id,ver={}){
    const a=APPS[id],g=this.g;if(!a||this.ocupada)return;
    if(!this.inicioN.firstChild)this.pinta();
    this.mando='';if(this.app&&this.app!==id)this.suelta();
    if(a.hace){if(g.page&&a.paneles){this.ocupada=true;g.closePage();this.ocupada=false}this.base=null;if(!a.paneles)this.base=g.page;return g.do(a.hace)}
    this.suena([['pulsador',1.2,0,.6]]);this.ver={...ver};this.muestra(id);this.pintaVista(true);
  }
  pintaVista(ya=false){
    const v=vistas[this.app];if(!v||!ya&&document.activeElement?.localName==='textarea'&&this.vistaN.contains(document.activeElement))return;
    this.vistaEn=performance.now();
    const molde=document.createElement('div');molde.className='tab-vista';molde.innerHTML=prosa(v.pinta(this.g,this.ver,this));funde(this.vistaN,molde);
    // Cada lista recuerda por dónde iba; una pantalla nueva empieza arriba.
    for(const c of $$('[data-sitio]',this.vistaN))if(c.sitio!==c.dataset.sitio){c.sitio=c.dataset.sitio;c.scrollTop=this.mando==='back'||this.vuelve?this.sitios[this.app+c.sitio]||0:0}
    this.vuelve=false;v.tras?.(this.g,this.ver,this);
  }

  /* Teclas y toques */
  toque(e){const b=e.target.closest?.('[data-do]');if(!b||!this.nodo.contains(b))return;this.mando=b.dataset.do;if(this.vistaN.contains(b)){this.vuelve=/^(hilo|perfil|busca|foto)=(&|$)/.test(b.dataset.id||'');if(!/^tab-/.test(this.mando))setTimeout(()=>this.abierta&&this.pintaVista(),90)}}
  tecla(e){
    if(!this.abierta)return;
    if(e.key!=='Escape'){return}
    this.mando='back';
    if(!this.g.viewer&&(this.g.modalName||this.app&&!vistas[this.app]))return;
    e.preventDefault();e.stopPropagation();
    if(this.app&&vistas[this.app]?.atras?.(this.ver,this)){this.suena([['pulsador',.95,0,.5]]);return this.pintaVista(true)}
    if(this.desde==='fuera'){this.suena([['seguro',.9,0,.6]]);return this.cierra()}
    this.inicio();
  }
}
const small=()=>innerWidth<=720;

let tab=null;
export function init(g){tab?.fuera();tab=new Tableta(g)}
export function dispose(){tab?.fuera();tab=null}
// Lo que llega de fuera: una noticia o un encargo nuevo.
export function avisa(g,que,a){
  if(!tab)return false;
  if(que==='noticia')tab.avisador.pide({clave:'noticia',app:'rail',titulo:'El Raíl',texto:a.title,caduca:()=>a.read,abre:()=>g.do('read',a.id)});
  else tab.avisador.pide({clave:'encargo',app:'correo',titulo:a.pide?.quien||'Consejo de dirección',texto:a.titulo||'Encargo nuevo',abre:()=>tab.lanza('correo',a.id?{id:'e:'+a.id}:{})});
  return true;
}
export const actions={
  'tableta':()=>tab?.abre(),
  'tab-cierra':()=>{if(!tab||tab.ocupada)return;tab.suena([['seguro',.9,0,.6]]);tab.cierra()},
  'tab-inicio':()=>{if(performance.now()-(tab?.arrastrado||-999)>400)tab?.inicio()},
  'tab-app':(g,id)=>tab?.lanza(id),
  // Dentro de una aplicación propia: clave=valor.
  'tab-ve':(g,id)=>{for(const par of id.split('&')){const [k,v]=par.split('=');tab.ver[k]=v}tab.pintaVista(true)},
  'platform':()=>tab?.lanza('anden'),
  'tab-musica':(g,id)=>musica.toca(g,id,tab),
  'tab-carta':(g,id)=>tab?.lanza('correo',{id:'e:'+id}),
  'tab-social':(g,id)=>anden.social(g,id,tab),
  'tab-responde':(g,id)=>correo.responde(g,id,tab),
  'tab-averia':(g,id)=>tab?.lanza('averias',{id}),
  'tab-remedio':(g,id)=>{const [tren,que]=id.split('|');g.sim.dispatch(tren,que);g.speaker?.stop();g.changed();tab.sello='';tab.pintaVista(true)},
  'tab-aviso':()=>tab.avisador.siguiente(),
  'tab-calla':()=>tab.avisador.calla(),
  'tab-capa':(g,id)=>{tab.cierra(true);return g.setMap({layer:id})},
  'tab-papel':(g,id)=>{g.updatePreference('fondoTableta',id);tab.fondo();tab.pintaVista()}
};
