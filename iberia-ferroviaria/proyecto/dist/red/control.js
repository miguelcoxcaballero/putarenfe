import {canDecide,risks,cause,tripName,tripNo,effect,RESPONSES,connections} from './regulacion.js';
import {planGeometry,planPoints} from './red.js';
import {getGeometry,cityName} from './catalogo.js';
import {project} from './geo.js';
import {STOCK,productName} from './material.js';
import {interview} from './voces.js';
import {timetableFor} from './operaciones.js';
import {obj} from './piezas.js';
import {salidas,llegadas,anden} from './pantalla.js';
import {fotoEstacion} from './ventanas.js';
import {icon,ib,esc,num,color,date,clock,money,pct,row,disabled,notice,$} from './ui.js';

const medio=n=>new URL('media/control/'+n,import.meta.url).href;
const train=(g,t)=>tripNo(t)+', '+tripName(g.cat,g.s,t);
const extremos=t=>{const p=t.service.plan.stops;return t.back?[p.at(-1).id,p[0].id]:[p[0].id,p.at(-1).id]};
// En la pared basta la ciudad; el nombre entero de la estación queda en la etiqueta accesible.
const ciudad=(g,id)=>{const n=g.cat.node(id,g.s),c=n?.city&&cityName(n.city);return c&&c!==n.city?c:g.cat.name(id,g.s)};
const dia=g=>g.s.date;
// Un tren propio con la forma de fila de las pantallas de estación.
const deTren=(g,t)=>{
  const calls=timetableFor(t.service,t.back),de=calls[0],a=calls.at(-1),via=id=>g.sim.slots?.byTrain.get(t.id)?.via?.[id];
  return {id:t.id,de:de.id,dep:t.start,arrival:t.start+a.arrival,delay:t.delay,origin:g.cat.name(de.id,g.s),destination:g.cat.name(a.id,g.s),product:productName(STOCK[t.service.model],dia(g)),
    number:tripNo(t),platform:via(de.id),llegaVia:via(a.id),stops:calls.slice(1,-1).map(c=>({n:g.cat.name(c.id,g.s),t:t.start+c.arrival})),fin:t.start+a.arrival};
};
const grado=m=>m>=30?'mucho':m>15?'medio':m>5?'poco':'nada';
// Cada causa tiene su dibujo y su escena.
const MOTIVOS=[[/nieve|nev/i,'nieve'],[/viento|rachas/i,'viento'],[/torm|lluv|dana/i,'lluvia'],[/revisi|taller/i,'llave'],[/freno/i,'freno'],[/puerta/i,'puerta'],
  [/maniobra|plataforma/i,'contenedor'],[/rotaci/i,'tren-cercanias'],[/señal|vía libre/i,'semaforo-rojo'],[/velocidad/i,'cronometro'],[/calor/i,'rayo']];
export const motivo=texto=>(MOTIVOS.find(([r])=>r.test(texto))||[0,'aviso'])[1];

// Lo que resuelve cada avería: qué se manda, con qué dibujo y cómo se cuenta después.
// Maquetas de cada causa: «causa-familia» con la pintura de 2026 o de 2027. Solo se usa la que
// lleva el tren que toca; si no existe todavía, se ve ese mismo tren en el taller.
const MAQUETAS=new Set('lluvia-ave-2027 nieve-intercity-2027 viento-regional-2027 puerta-local-2027 senal-avant-2027 puerta-ave senal-ave puerta-regional senal-regional puerta-intercity lluvia-ave viento-ave nieve-ave lluvia-regional viento-regional'.split(' '));
const escena=(causa,m,fecha)=>{
  const k=(causa==='semaforo-rojo'?'senal':causa)+'-'+m.family+(fecha>='2027-01-01'?'-2027':'');
  return MAQUETAS.has(k)?new URL('media/dioramas/averia-'+k+'.webp',import.meta.url).href:'';
};
const taller=['Enviar mecánico','llave','Mecánico enviado'];
const REMEDIO={otro:['Enviar equipo','casco','Equipo enviado'],'semaforo-rojo':['Enviar técnico','semaforo-verde','Técnico enviado'],senal:['Enviar técnico','semaforo-verde','Técnico enviado'],freno:taller,puerta:taller,llave:taller,'tren-cercanias':['Tren de reserva','tren-av','Reserva en marcha'],cronometro:['Liberar la vía','semaforo-verde','Vía liberada']};

export function deskLink(sim){
  const n=risks(sim).length;
  return row('dispatch','','Centro de control','','radio',n?`<span class="tag warn">${num(n)}</span>`:'');
}

// ---------------------------------------------------------------- Sala
// Doce teles iguales de 16:9 en cuatro columnas. Las dos de los lados van giradas: su contenido
// sigue la perspectiva de la foto. Cada pieza de información ocupa una tele entera.
const ESQUINAS={C: [[0.29044, 0.04318], [0.70956, 0.04318], [0.70956, 0.77993], [0.29044, 0.77993]], I: [[0.06232, 0.01143], [0.29062, 0.04324], [0.29062, 0.7799], [0.06232, 0.79443]], D: [[0.70938, 0.04324], [0.93768, 0.01143], [0.93768, 0.79443], [0.70938, 0.7799]]};
const urgente=g=>risks(g.sim).sort((a,b)=>b.delay-a.delay||a.start-b.start);
const tele=(nombre,dentro,cls='')=>`<section class="tele ${cls}" aria-label="${esc(nombre)}">${dentro}</section>`;
const cifra=(picto,valor,nombre)=>`<div title="${esc(nombre)}" role="group" aria-label="${esc(nombre+': '+valor)}">${obj(picto,24)}<b>${esc(valor)}</b></div>`;

function horas(g,hechos){
  const h=Array.from({length:24},()=>[0,0]);for(const t of hechos){const q=h[Math.floor(t.start/60)%24];q[0]++;if(t.delay<=5)q[1]++}
  const max=Math.max(4,...h.map(q=>q[0]));
  return `<div class="horas-dia" role="img" aria-label="Trenes por hora y cuántos salieron en hora">${h.slice(5).map(([n,b],i)=>`<i title="${i+5}:00, ${num(b)} de ${num(n)} en hora"><u style="height:${100*(n-b)/max}%"></u><s style="height:${100*b/max}%"></s></i>`).join('')}</div><div class="horas-eje"><span>6</span><span>12</span><span>18</span><span>24</span></div>`;
}
function dispatch(g,p){
  const {s,sim}=g,cola=urgente(g),m=s.minute,hoy=sim.today;
  // La misma cifra que la barra. Las columnas son las horas de hoy: lo que ha salido y lo previsto.
  const ver=s.month.trips?100*(1-s.month.delayed/s.month.trips):s.punctuality;
  const quedan=hoy.filter(t=>t.start+t.delay>=m).sort((a,b)=>a.start-b.start),veces=new Map();
  for(const t of quedan){const id=extremos(t)[0];veces.set(id,(veces.get(id)||0)+1)}
  // Las dos pantallas son de una sola estación: la que más trenes despacha en lo que queda de día.
  const puesto=[...veces].sort((a,b)=>b[1]-a[1])[0]?.[0],sitio=puesto?g.cat.name(puesto,s):'';
  const sale=quedan.filter(t=>extremos(t)[0]===puesto).slice(0,4).map(t=>deTren(g,t));
  const llega=hoy.filter(t=>extremos(t)[1]===puesto&&t.arrival+t.delay>=m).sort((a,b)=>a.arrival+a.delay-b.arrival-b.delay).slice(0,4).map(t=>({...deTren(g,t),platform:sim.slots?.byTrain.get(t.id)?.via?.[extremos(t)[1]]}));
  const k=Math.min(p.turno||0,Math.max(0,cola.length-1)),sig=cola[k],marcha=hoy.filter(t=>m>=t.start+t.delay&&m<=t.arrival+t.delay).length;
  const minuto=()=>g.time??s.minute,comun={filasVisibles:4,compacta:760,ajusta:true,nitidez:2,minuto,fecha:s.date,estacion:sitio,rotulo:true,accion:'incident-train'};
  const caso=sig?`<button type="button" class="camara" data-do="incident-train" data-id="${esc(sig.id)}" aria-label="${esc('Atender '+train(g,sig)+', '+cause(s,sig)+', '+num(sig.delay)+' minutos')}">
      <img src="${esc(g.photos?.url('train-photos/'+STOCK[sig.service.model].photo,s.date))}" alt=""><span${cola.length>1?' class="con-nav"':''}>${obj(motivo(cause(s,sig)),26)}<em>+${num(sig.delay)}${cola.length>1?'':' min'}</em></span><strong>Atender</strong></button>
      ${cola.length>1?`<nav><button type="button" data-do="dispatch-page" data-id="-1" aria-label="Anterior"${disabled(!k)}>${icon('chevron-left',20)}</button><b>${k+1}/${num(cola.length)}</b><button type="button" data-do="dispatch-page" data-id="1" aria-label="Siguiente"${disabled(k>=cola.length-1)}>${icon('chevron-right',20)}</button></nav>`:''}`
    :`<div class="despejado">${obj('check',44)}<b>Todo en hora</b></div>`;
  const ultimas=(s.control||[]).slice(0,4);
  // Mientras no haya decisiones, esa tele es la cámara de la estación con la próxima salida.
  const vista=[...sale.map(t=>t.de),'60000'].map(id=>[id,fotoEstacion(id)]).find(v=>v[1]);
  return {title:'Centro de control',content:`<div class="sala-control"><img class="sala-foto" src="${medio('sala.webp')}" alt="">
    <div class="muro izquierda">${tele('Próximas salidas',salidas({...comun,clave:'sala-sale',filas:sale}))}${tele('Trenes que llegan',llegadas({...comun,clave:'sala-llega',filas:llega,accion:'trip'}))}${tele('Por resolver',caso,'tele-caso')}</div>
    <div class="muro centro"><section class="red-viva" aria-label="La red en directo"><canvas id="pared-red"></canvas></section><i class="junta v"></i><i class="junta a"></i><i class="junta b"></i><div id="pared-avisos"></div></div>
    <div class="muro derecha">
      ${tele('Puntualidad del mes y trenes de hoy',`<h3>Puntualidad</h3><b class="gran-cifra ${ver==null||ver>=90?'':ver>=75?'regular':'mal'}">${ver==null?'–':num(ver)+' %'}</b>${horas(g,hoy)}`,'tele-puntual')}
      ${tele('Ahora mismo',`<div class="cuatro">${cifra('tren-av',num(marcha),'Trenes en marcha')}${cifra('viajeros',num(cola.reduce((n,t)=>n+t.passengers,0)),'Viajeros con demora')}${cifra('cronometro',num(hoy.reduce((n,t)=>n+t.delay,0)/Math.max(1,hoy.length),1)+' min','Retraso medio de hoy')}${cifra('moneda',s.month.incidents?money(s.month.incidents,0):'0 €','Gasto en averías este mes')}</div>`)}
      ${!ultimas.length&&vista?tele('Cámara de '+g.cat.name(vista[0],s),`<button type="button" class="camara" data-do="station" data-id="${esc(vista[0])}" aria-label="${esc(g.cat.name(vista[0],s))}">${vista[1]}<span><b>${esc(g.cat.name(vista[0],s))}</b></span></button>`,'tele-estacion'):tele('Últimas decisiones',`<h3>Decisiones</h3>${ultimas.length?`<ol class="hechas">${ultimas.map(q=>`<li title="${esc((RESPONSES[q.action]?.label||'')+', '+q.title)}">${obj({crew:'llave',care:'personas',carry:'reloj'}[q.action]||'check',20)}<time>${clock(q.minute)}</time><span>${esc(q.title.split(/ [–-] /)[1]||q.title)}</span><b>${q.delay<=5?'En hora':'+'+num(q.delay)}</b></li>`).join('')}</ol>`:'<p class="nada">Ninguna</p>'}`,'tele-hechas')}
    </div></div>`,after:pared};
}
// Lleva un rectángulo de w por h a cuatro esquinas de la foto.
function perspectiva(w,h,q){
  const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=q,dx1=x1-x2,dx2=x3-x2,dy1=y1-y2,dy2=y3-y2,sx=x0-x1+x2-x3,sy=y0-y1+y2-y3,D=dx1*dy2-dx2*dy1,g=(sx*dy2-dx2*sy)/D,k=(dx1*sy-sx*dy1)/D;
  const a=x1-x0+g*x1,b=x3-x0+k*x3,d=y1-y0+g*y1,e=y3-y0+k*y3;
  return `matrix3d(${[a/w,d/w,0,g/w,b/h,e/h,0,k/h,0,0,1,0,x0,y0,0,1].map(n=>n.toFixed(8)).join()})`;
}
function encaja(sala){
  const W=sala.clientWidth,H=sala.clientHeight;if(!W||!H)return;
  const plana=W/H<1.45;sala.classList.toggle('plana',plana);
  const foto=sala.querySelector('.sala-foto'),muros={I:'.izquierda',C:'.centro',D:'.derecha'};
  if(plana){sala.style.setProperty('--tele',Math.min(W-16,620)+'px');for(const s of Object.values(muros))sala.querySelector(s).style.cssText='';return}
  const w=Math.min(Math.max(W,H/.48),H/.44),h=w*.48,x=(W-w)/2,t=w*(ESQUINAS.C[1][0]-ESQUINAS.C[0][0])/2;
  foto.style.cssText=`left:${x}px;width:${w}px;height:${h}px`;sala.style.setProperty('--tele',t.toFixed(2)+'px');
  for(const [k,s] of Object.entries(muros)){
    const ancho=k==='C'?2*t:t,alto=t*27/16,e=sala.querySelector(s);
    e.style.width=ancho+'px';e.style.height=alto+'px';e.style.transform=perspectiva(ancho,alto,ESQUINAS[k].map(([a,b])=>[x+a*w,b*h]));
  }
}

// La pared: la red iluminada, los trenes en marcha y los avisos en su sitio.
const CAJA=(()=>{const a=project([-9.75,43.95]),b=project([4.5,35.75]);return [a[0],a[1],b[0]-a[0],b[1]-a[1]]})();
let fondo=null;
function plano(ancho,alto){
  const k=Math.min(ancho/CAJA[2],alto/CAJA[3])*.97,dx=(ancho-CAJA[2]*k)/2,dy=(alto-CAJA[3]*k)/2;
  return ([x,y])=>[dx+(x-CAJA[0])*k,dy+(y-CAJA[1])*k];
}
function trazo(ctx,pts,xy){
  let u,v;pts.forEach((p,i)=>{const [x,y]=xy(project(p));if(!i){ctx.moveTo(x,y);u=x;v=y}else if(i===pts.length-1||Math.abs(x-u)+Math.abs(y-v)>1.2){ctx.lineTo(x,y);u=x;v=y}});
}
const costas=()=>import('./catalogo.js').then(async({json,decode})=>[(await json('red/atlas/costas.bin')).filter(([z])=>!+z).map(([,c])=>decode(c)),(await json('red/atlas/fronteras.json')).country||[]]);
let perfiles=null;
function pintaFondo(g,w,h,d){
  const clave=[w,h,d,g.sim.net?.version,g.sim.ops?.list.map(l=>l.id+l.color+(l.plan?.km||0)).join(),!!perfiles?.length].join();
  if(fondo?.clave===clave)return fondo.lienzo;
  const c=document.createElement('canvas');c.width=w*d;c.height=h*d;const x=c.getContext('2d'),xy=plano(w,h);x.scale(d,d);x.lineJoin=x.lineCap='round';
  x.strokeStyle='#ffffff0a';x.lineWidth=1;x.beginPath();for(let i=0;i<w;i+=26){x.moveTo(i+.5,0);x.lineTo(i+.5,h)}for(let i=0;i<h;i+=26){x.moveTo(0,i+.5);x.lineTo(w,i+.5)}x.stroke();
  if(perfiles?.length){
    x.save();x.beginPath();for(const r of perfiles[0]){trazo(x,r,xy);
      // La costa de África sale del marco: se cierra por debajo.
      const [u,v]=[r[0],r.at(-1)];if(u[1]<37&&v[1]<37&&Math.hypot(u[0]-v[0],u[1]-v[1])>.2){const q=xy(project(u)),z=xy(project(v));x.lineTo(z[0],h+40);x.lineTo(q[0],h+40);x.closePath()}
      // Y la de Francia, por la esquina de arriba.
      else if(u[1]>42&&v[1]>42&&Math.hypot(u[0]-v[0],u[1]-v[1])>.2){const q=xy(project(u)),z=xy(project(v));x.lineTo(z[0]>q[0]?w+40:z[0],z[0]>q[0]?z[1]:-40);x.lineTo(w+40,-40);x.lineTo(z[0]>q[0]?q[0]:w+40,z[0]>q[0]?-40:q[1]);x.closePath()}}x.fillStyle='#1a3254';x.fill();x.strokeStyle='#6f8fb8';x.lineWidth=1.3;x.stroke();x.restore();
    x.beginPath();for(const r of perfiles[1])trazo(x,r,xy);x.setLineDash([3,5]);x.strokeStyle='#6f8fb880';x.stroke();x.setLineDash([]);
  }
  x.beginPath();for(const e of g.sim.net?.edges||[])trazo(x,getGeometry(e),xy);x.strokeStyle='#a9bdd659';x.lineWidth=1;x.stroke();
  for(const l of g.sim.ops?.list||[]){if(!l.plan?.ok)continue;
    x.beginPath();for(const r of planGeometry(l.plan))trazo(x,r,xy);x.strokeStyle='#102341';x.lineWidth=6;x.stroke();x.strokeStyle=color(l.color,'#f3b04a');x.lineWidth=2.8;x.stroke()}
  fondo={clave,lienzo:c};return c;
}
function pared(g,p,entra){
  const lienzo=$('#pared-red');if(!lienzo)return;
  const sala=lienzo.closest('.sala-control');sala.classList.toggle('entra',entra);encaja(sala);
  if(typeof ResizeObserver!=='undefined'){let n=0;const o=new ResizeObserver(()=>{if(!sala.isConnected)return o.disconnect();if(n++)pared(g,p,false)});o.observe(sala)}
  if(!perfiles){perfiles=[];costas().then(r=>{perfiles=r}).catch(()=>{})}
  const w=lienzo.clientWidth,h=lienzo.clientHeight,d=Math.min(2,devicePixelRatio||1),xy=plano(w,h),ctx=lienzo.getContext('2d');
  if(!w||!h)return;
  lienzo.width=w*d;lienzo.height=h*d;
  const cola=urgente(g),sitio=new Map();
  // Dos avisos casi en el mismo punto (Atocha y Chamartín) se juntan en el mayor.
  const lugar=id=>{const n=g.cat.node(id,g.s);return n&&xy(project([n.lon,n.lat]))};
  for(const t of cola){const id=extremos(t)[0],u=lugar(id);if(!u)continue;
    const q=[...sitio].find(([k])=>{const v=lugar(k);return Math.abs(v[0]-u[0])<58&&Math.abs(v[1]-u[1])<24});if(q)q[1].n++;else sitio.set(id,{t,n:1})}
  $('#pared-avisos').innerHTML=[...sitio].slice(0,9).map(([id,{t,n}])=>{
    const nodo=g.cat.node(id,g.s);if(!nodo)return '';const [x,y]=xy(project([nodo.lon,nodo.lat])),cruza=(u,v)=>u<w/2+9&&v>w/2-9||v>w-4||u<4,izq=cruza(x+8,x+58)&&!cruza(x-58,x-8),j=sala.classList.contains('plana')?null:[h/3,2*h/3].find(q=>Math.abs(y-q)<20),sube=j==null?0:(y<j?j-20:j+20)-y;
    return `<button type="button" class="baliza ${grado(t.delay)}${izq?' izq':''}" style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}px;--sube:${sube.toFixed(0)}px" data-do="incident-train" data-id="${esc(t.id)}" aria-label="${esc(nodo.name+', '+num(t.delay)+' minutos tarde')}"><i></i><b>+${num(t.delay)}</b>${n>1?`<em>${n}</em>`:''}</button>`}).join('');
  const quieto=matchMedia('(prefers-reduced-motion:reduce)').matches;let antes=0;
  const cuadro=T=>{
    if(!lienzo.isConnected)return;
    if(T-antes>80){antes=T;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,lienzo.width,lienzo.height);ctx.drawImage(pintaFondo(g,w,h,d),0,0);ctx.scale(d,d);
      
      for(const e of g.sim.today){const t=g.time??g.s.minute;if(t<e.start+e.delay||t>e.arrival+e.delay)continue;
        const u=g.traffic.unit?.(e.id,t,false),q=u?.position?.point;if(!q)continue;
        const [x,y]=xy(Array.isArray(q)?project(q):project([q.lon,q.lat]));
        ctx.beginPath();ctx.arc(x,y,4,0,7);ctx.fillStyle=e.delay>5?'#ffb02e':'#5fe0af';ctx.fill();ctx.lineWidth=1.6;ctx.strokeStyle='#102341';ctx.stroke()}}
    if(!quieto||!antes||!perfiles?.length)requestAnimationFrame(cuadro);
  };
  requestAnimationFrame(cuadro);
}

// ---------------------------------------------------------------- Avería
function sheet(g,p){
  const {sim,s,cat}=g,t=sim.byDuty.get(p.id);
  if(!t)return {title:'Resuelta',content:`<div class="averia cerrada">${obj('check',64)}<button type="button" class="btn" data-do="dispatch" data-id="">Centro de control</button></div>`};
  const calls=timetableFor(t.service,t.back),m=STOCK[t.service.model],por=cause(s,t),fila=deTren(g,t);
  const pendiente=canDecide(s,t),riesgo=connections(sim,t),q=effect(t.baseDelay,'crew'),salvados=riesgo.filter(a=>t.delay-q.delay>=a.extra).length,tarde=t.start+t.delay;
  const maqueta=escena(motivo(por),m,s.date),agrado=Math.round(t.satisfaction??s.satisfaction);
  const tope=Math.max(t.delay,t.baseDelay,10),enlaces=riesgo.reduce((n,x)=>n+x.projected,0);
  const nota=id=>effect(t.baseDelay,id).harm,[manda,util,mandado]=REMEDIO[motivo(por)]||REMEDIO.otro,NOMBRE={crew:manda,care:'Atender viajeros',carry:'Esperar'},DIBUJO={crew:util,care:'personas',carry:'reloj'};
  const barra=(min,cls='')=>`<i class="regla ${cls}"><u style="width:${100*min/tope}%"></u></i>`;
  const opcion=id=>{
    const a=RESPONSES[id],caro=a.price>s.cash&&a.price>0&&!s.unlimited,min=id==='crew'?q.delay:t.delay,n=nota(id);
    return `<button type="button" class="opcion${id==='crew'?' principal':''}" data-do="dispatch-action" data-id="${id}" aria-label="${esc(NOMBRE[id]+', demora de '+num(min)+' minutos, '+(t.freight?'':'satisfacción menos '+num(n,1)+', ')+(a.price?money(a.price):'sin coste')+(id==='crew'&&salvados?', '+num(salvados)+' enlaces a salvo':''))}"${disabled(caro)}>
      ${obj(DIBUJO[id],34)}<b>${NOMBRE[id]}</b><em>+${num(min)} min</em>${barra(min)}
      <span class="coste">${obj('moneda',18)}${a.price?money(a.price):'0 €'}</span>${t.freight||n<.05?'':`<span class="agrado" title="Satisfacción de los viajeros">${obj('estrella',17)}${num(agrado)} <i>→</i> ${num(Math.max(0,agrado-n))}</span>`}</button>`;
  };
  return {title:por,content:`<div class="averia">
    <div class="averia-foto${maqueta?' maqueta':''}"><img src="${esc(maqueta||g.photos?.url('train-photos/'+m.photo,s.date))}" alt="${esc(productName(m,s.date))}"></div>
    ${anden({clave:'averia',numero:String(fila.platform||''),tren:fila,minuto:()=>g.time??s.minute,fecha:s.date,alto:150,accion:'trip'})}
    <aside><div class="averia-motivo">${obj(motivo(por),60)}<b${t.delay>5&&!t.reply?'':' class="bien"'}>${t.delay?'+'+num(t.delay)+'<small>min</small>':'En hora'}</b></div>
      <div class="averia-datos"><span>${obj(t.freight?'contenedor':'viajeros',24)}<b>${t.freight?num(t.tonnes)+' t':num(t.passengers)}</b>${t.freight?'':'viajeros'}</span>
        ${riesgo.length&&pendiente?`<span class="mal" title="${esc('Enlaces en riesgo: '+riesgo.slice(0,8).map(x=>cat.name(x.station,s)+', '+num(x.projected)).join('. '))}">${obj('desvio',24)}<b>${num(enlaces)}</b>sin enlace</span>`:''}</div>
      ${pendiente?`<div class="opciones">${['crew',...(t.passengers>0?['care']:[]),'carry'].map(opcion).join('')}</div>`
        :`<div class="averia-hecha">${obj('check',40)}<b>${t.reply?{crew:mandado,care:'Viajeros atendidos',carry:'En espera'}[t.reply]:t.delay>5?tarde>s.minute?'Sale con retraso':'Ha salido':'En hora'}</b></div>
          ${t.reply?`<dl class="antes"><dt>Antes</dt><dd>${barra(t.baseDelay)}<b>+${num(t.baseDelay)} min</b></dd><dt>Ahora</dt><dd>${barra(t.delay,'bien')}<b>+${num(t.delay)} min</b></dd><dt>Coste</dt><dd class="solo"><b>${RESPONSES[t.reply].price?money(RESPONSES[t.reply].price):'0 €'}</b></dd></dl>`:''}
          ${tarde>=s.minute?`<button type="button" class="btn primary" data-do="board-at" data-id="${esc(s.date+'|'+t.id)}">Ir a la salida, ${clock(tarde)}</button>`:''}`}
    </aside></div>`,
    focus:{id:t.service.id,ids:calls.map(c=>c.id),paths:[{main:true,paths:planGeometry(t.service.plan),color:'#e38b35'}]},
    fit:()=>g.atlas.fit(planPoints(t.service.plan),{maxScale:68})};
}
export const panels={dispatch,'incident-train':sheet};
export const actions={
  'dispatch-page':(g,id)=>{g.page.turno=Math.max(0,(g.page.turno||0)+Number(id));g.render(false)},
  'dispatch-action':(g,id)=>{
    const rec=g.sim.dispatch(g.page.id,id);
    g.speaker?.stop();g.changed();
    if(g.page?.kind!=='incident-train')notice('Tren '+rec.number+', '+RESPONSES[id].label+', '+(rec.delay?'+'+num(rec.delay)+' min':'En hora'),'ok','dispatch','Ver control');
  }
};
export function tick(g,newDay,plans){
  const p=g.page;
  if(!p||!Object.hasOwn(panels,p.kind))return;
  const t=g.s.date+'-'+Math.floor(g.s.minute);
  if(p.stamp!==t||plans||newDay){
    p.stamp=t;
    if(p.kind==='incident-train'&&newDay)return g.open('dispatch','',{replace:true});
    g.render();
  }
}
