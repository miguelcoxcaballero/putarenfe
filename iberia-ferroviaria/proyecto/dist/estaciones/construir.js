// Modo construir. Se trabaja sobre la propia estación: la maqueta se aclara, la cámara sube y
// las piezas se llevan con el ratón o el dedo hasta su sitio. Nada se paga hasta pulsar Construir.
import {stockItems,applyStock} from './mobiliario.js';
import {tools,clean,hit,isFloor,isZone,isGate,cost,bill,preview,fitGate,fitDoor,builtPieces,placementProblem,securityEdits,isHung,celdasDe,tramosDe,PINTAR,RESTAURAR} from './reformas.js';
import {groups as comunes,icon,rate} from './editor.js';
import {Salas,Mancha,PASO} from './salas.js';
import {mitades,conTornos} from './zonas.js';
import {leePlanta} from './planta.js';
import {suelosDisponibles,muestra,celda,esquina} from './suelos3d.js';
import {rad,clamp} from './layout.js';
import {tipoDe,PRECIO} from '../complementos/objetos/epoca.js';

const euros=n=>Math.round(n).toLocaleString('es-ES',{useGrouping:'always'})+' €',snap=x=>Math.round(x*4)/4,same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// Aquí el suelo se pinta con pincel, losa a losa, con todos los pavimentos de la red.
const groups=comunes.map(([n,k])=>n==='Acabados'?['Suelos',['pincel']]:[n,k]);
const ALTO={mural:2.4,vertical:1.69,monitor:3.95,panel:3.62,banco:.89,retardies:1.93,info:1.4,embarque:1.4,bolardo:.9,wall:3.24,window:3.24,door:3.24,seat:.89,planter:1.1,board:3.47,clock:3.2,dispenser:1.93,bin:.94,rope:1,check:2.3,exit:1.25};
const FAMILIA={Distribución:'wall',Suelos:'stone',Equipamiento:'seat',Pantallas:'panel',Servicios:'dispenser',Accesos:'secure'};
const foto=k=>new URL('./catalogo/'+k+'.webp',import.meta.url).href;
const clase=document.documentElement.classList;

export function construir({root,view,layout,initial,aplica,signal,libre=false,filas=()=>[[],720],origen=null}){
  const space=root.getElementById('space'),box=root.getElementById('view');
  if(!space||box.querySelector('.obra3d'))return;
  const {rig,nav,model}=view,quieto=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const ui=document.createElement('div');
  ui.className='obra3d';
  ui.innerHTML=`<canvas class="o3-guia" aria-hidden="true"></canvas><i class="o3-barrido"></i>
  <header class="o3-alto"><div class="o3-titulo"><b>Construir</b><span></span></div>
    <div class="o3-plantas" role="toolbar" aria-label="Plantas"></div>
    <div class="o3-cuenta"><button data-o="undo" aria-label="Deshacer" title="Deshacer (Ctrl Z)"><svg viewBox="0 0 24 24"><path d="M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3"/></svg></button><button data-o="redo" aria-label="Rehacer" title="Rehacer (Ctrl Y)"><svg viewBox="0 0 24 24"><path d="m15 5 5 5-5 5M20 10H10a6 6 0 0 0 0 12h3"/></svg></button>
      <output></output><button data-o="discard" class="o3-deja">Cancelar</button><button data-o="apply" class="o3-hecho">Construir</button></div></header>
  <p class="o3-nota" role="status"></p>
  <section class="o3-paleta"><nav role="tablist">${groups.map(([n])=>`<button role="tab" data-g="${n}">${icon(FAMILIA[n])}<span>${n}</span></button>`).join('')}</nav>
    <div class="o3-fichas"></div>
    <div class="o3-modos"><button data-o="move"><svg viewBox="0 0 24 24"><path d="M12 3v18M3 12h18M12 3l-3 3m3-3 3 3M12 21l-3-3m3 3 3-3M3 12l3-3m-3 3 3 3M21 12l-3-3m3 3-3 3"/></svg>Mover</button><button data-o="rotate" title="Girar (R)"><svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.5 6M20 4v7h-7"/></svg>Girar</button><button data-o="erase"><svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/></svg>Quitar</button></div></section>`;
  box.append(ui);
  const $=s=>ui.querySelector(s),guia=$('.o3-guia'),ctx=guia.getContext('2d'),nota=$('.o3-nota'),fichas=$('.o3-fichas');
  const original=clean(layout,initial),past=[],future=[];
  let state=original,l=layout.byId.get(nav.level?.id)||layout.byId.get(layout.main.level),layer,plan,stock=[];
  let mode='seat',grupo='Equipamiento',angle=0,ghost=null,drag=null,focus=null,id=0,vivo=true,cuadro=0,huella='',pulso=null,raton=null,tarde=0,reason='';
  let suelo=null,ancho=3,pincelada=null,bajo=null,salas=null,sobre=null,muestrario=null,pintado=0;

  // ---- la maqueta se aclara y la cámara sube
  const r0=box.getBoundingClientRect(),o=origen?.getBoundingClientRect?.();
  ui.style.setProperty('--ox',(o?o.left+o.width/2-r0.left:r0.width/2)+'px');ui.style.setProperty('--oy',(o?o.top+o.height/2-r0.top:r0.height)+'px');
  box.classList.add('construyendo');clase.add('construyendo');
  requestAnimationFrame(()=>ui.classList.add('on'));
  const antes={pose:{...rig.pose},walk:rig.walk,level:nav.level?.id,roof:nav.roof},pick=rig.callbacks.onPick,pull=rig.callbacks.pullBack;
  rig.callbacks.onPick=()=>{};rig.callbacks.pullBack=null;
  function encuadra(primera){
    const p={...rig.pose},cerca=primera&&!antes.walk&&p.range<160||primera&&antes.walk;
    view.focus(l.id);
    const f=rig.animation?.end||rig.pose,hall=[...l.halls].sort((a,b)=>b.w*b.d-a.w*a.d)[0];
    let c=cerca?{x:p.x,z:p.z}:hall||f;
    // Nada de abrir sobre un hueco: si lo que se mira casi no tiene suelo, se busca la sala o el andén más cercano.
    const firme=q=>{let n=0;for(let i=-2;i<3;i++)for(let j=-2;j<3;j++)if(nav.paths?.surface(l,q.x+i*5,q.z+j*5))n++;return n/25};
    if(nav.paths&&firme(c)<.4){
      const cerca=q=>Math.hypot(q.x-c.x,q.z-c.z),sitios=[...l.halls,...l.platforms].flatMap(h=>{
        const a=rad(h.angle||0),n=Math.max(1,Math.floor(h.d/40));
        return Array.from({length:n},(_,i)=>{const d=((i+.5)/n-.5)*h.d;return {x:h.x+Math.sin(a)*d,z:h.z+Math.cos(a)*d}});
      }).sort((a,b)=>cerca(a)-cerca(b));
      const mejor=sitios.find(q=>firme(q)>.5)||sitios.map(q=>({q,f:firme(q)})).sort((a,b)=>b.f-a.f)[0]?.q;
      if(mejor&&firme(mejor)>firme(c))c=mejor;
    }
    const rango=clamp(cerca&&!antes.walk?p.range*.9:hall?Math.max(hall.w,hall.d)*.58:f.range*.7,15,58);
    rig.go({x:c.x,y:l.y,z:c.z,range:rango,yaw:cerca?p.yaw:f.yaw,tilt:.86},{duration:quieto?1:950});
  }

  // ---- estado
  // Pantallas de serie de la estación: se pasan de LED a tele, y al revés, tocándolas o todas de golpe.
  const serie=()=>model.reform.pantallas||[],tipoEn=(q,e)=>tipoDe(layout,q.fam,q.s,e.pantallas);
  const obraPantallas=(a,b)=>serie().reduce((n,q)=>{const t=tipoEn(q,b);return n+(t===tipoEn(q,a)?0:PRECIO[q.fam][t])},0);
  const importe=()=>bill(original,state)+obraPantallas(original,state);
  function todas(tipo){
    const n=serie().filter(q=>tipoEn(q,state)!==(tipo||tipoDe(layout,q.fam,q.s,null))).length;
    if(!n){say(tipo==='led'?'Todas son ya paneles LED.':tipo?'Todas son ya teles.':'Están como vinieron.');return}
    change({...state,pantallas:tipo?{todas:tipo}:null});
    say(`${n} ${n===1?'pantalla cambiada':'pantallas cambiadas'} ${tipo==='led'?'a panel LED':tipo?'a tele':'a las de siempre'}.`);
  }
  function pantallaEn(e){
    const r=box.getBoundingClientRect();let m=null,c=54;
    for(const q of serie()){
      if(q.nivel!==l.id)continue;
      const p=rig.project(q.x,q.y-(q.fam==='anden'?.7:1.6),q.z);if(!p)continue;
      const d=Math.hypot(p.x*r.width+r.left-e.clientX,p.y*r.height+r.top-e.clientY);if(d<c){c=d;m=q}
    }
    return m;
  }
  function cambiaUna(q){
    const t=tipoEn(q,state)==='led'?'tele':'led',p=state.pantallas||{};
    change({...state,pantallas:{...p,una:{...p.una,[q.clave]:t}}});
    say(`${q.s.datos?.via?'Vía '+q.s.datos.via+', ':''}${t==='led'?'panel LED':'tele'}, ${euros(PRECIO[q.fam][t])}`);
  }
  function refresh(monta=true){
    stock=stockItems(layout,l,state);plan=preview(layout,state);layer=plan.level(l.id);
    const total=importe();
    $('.o3-cuenta output').classList.toggle('hay',!!total);$('.o3-cuenta output').textContent=total?(libre?'Ensayo, ':'')+euros(total):'Sin cambios';
    $('[data-o=undo]').disabled=!past.length;$('[data-o=redo]').disabled=!future.length;$('[data-o=apply]').disabled=same(original,state);
    if(monta){
      applyStock(layout,state);model.reform.show(state,...filas());
      clearTimeout(tarde);tarde=setTimeout(()=>vivo&&model.security?.refresh?.(securityEdits(state)),260);
    }
    huella='';salas=null;sobre=null;
  }
  const sonido=kind=>box.dispatchEvent(new CustomEvent('iberia-reforma',{detail:kind,bubbles:true,composed:true}));
  function change(next){
    const q=clean(layout,next);if(same(state,q))return;
    if(past.length>48)past.shift();past.push(state);state=q;future.length=0;refresh();sonido(mode);
  }
  const visible=r=>r.level===l.id;
  const problem=(r,skip=drag?.piece?.id)=>!r?'':!hit(layout.bounds,r,10)?'Coloca la pieza dentro de la estación.':placementProblem(l,r,[...state.items,...stock,...layer.gates],skip);
  const m2=n=>Math.round(n).toLocaleString('es-ES',{useGrouping:'always'})+' m²';
  const say=s=>{nota.classList.remove('no');if(nota.textContent!==s)nota.textContent=s};
  const hint=()=>mode==='cambiar'?(serie().some(q=>q.nivel===l.id)?'Toca una pantalla para pasarla de LED a tele, o al revés.':'En esta planta no hay pantallas de serie. Prueba en otra.'):mode==='move'?'Arrastra una pieza para llevarla a otro sitio. Con un dedo en el suelo se gira la vista.':mode==='erase'?'Toca lo que quieras quitar.':
    mode==='door'?'Pon el paso sobre un tabique.':isGate(mode)?'Ponlo sobre el borde de la zona segura. La flecha indica por dónde se pasa.':mode==='secure'?(conTornos(layout)?'En verde claro, lo que ya queda tras los tornos. Toca una sala para hacerla zona segura.':layer.zones.length?'Toca una sala y se llena hasta las paredes y las puertas. Tócala otra vez para dejarla pública.':'Estación abierta, sin zona segura. Toca una sala y se llena hasta sus paredes y puertas.'):
    mode==='pincel'?(!muestrario?'Cargando los suelos…':suelo?'Arrastra para pintar losa a losa. Las líneas y los botones del andén se conservan.':'Arrastra para recuperar el suelo original.'):
    tools[mode][5]==='area'?'Arrastra en el suelo para cubrirlo.':tools[mode][5]==='line'?'Arrastra de un extremo a otro.':mode==='mural'?'Acércala a una pared y toca para colgarla.':(matchMedia('(pointer:coarse)').matches?'Un toque':'Un clic')+' la coloca. Mantén pulsado y arrastra para girarla.';
  function pinta(){
    for(const b of ui.querySelectorAll('[data-g]'))b.setAttribute('aria-selected',b.dataset.g===grupo);
    for(const b of ui.querySelectorAll('.o3-modos [data-o],.o3-fichas [data-o]'))b.classList.toggle('elegida',b.dataset.o===mode);
    for(const b of ui.querySelectorAll('[data-s]'))b.classList.toggle('elegida',mode==='pincel'&&b.dataset.s===(suelo||''));
    for(const b of ui.querySelectorAll('[data-n]'))b.setAttribute('aria-pressed',+b.dataset.n===ancho);
  }
  function catalogo(g){
    grupo=g;const [,keys]=groups.find(q=>q[0]===g);
    if(g==='Suelos'){
      fichas.innerHTML=`<div class="o3-pincel" role="group" aria-label="Tamaño del pincel">${[[1,'1 losa'],[3,'3 × 3'],[7,'7 × 7'],[0,'Sala entera']].map(([n,t])=>`<button data-n="${n}">${t}</button>`).join('')}</div>
        <button data-s="" class="o3-suelo"><span class="o3-foto"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 9h11a5 5 0 0 1 0 10H8M8 5 4 9l4 4"/></svg></span><b>Suelo original</b><small>${euros(RESTAURAR)}/m²</small></button>`+
        (muestrario?.suelos||[]).map(s=>`<button data-s="${s.id}" class="o3-suelo" title="${s.nombre}, ${s.lugar}"><span class="o3-foto"><img src="${muestra(s.id)}" alt="" loading="lazy"></span><b>${s.nombre}</b><small>${s.lugar}</small></button>`).join('');
      fichas.scrollLeft=0;
      if(!muestrario)suelosDisponibles().then(d=>{muestrario=d;if(suelo===null)suelo=d.suelos[0].id;if(vivo&&grupo==='Suelos'){catalogo('Suelos');pinta();say(hint())}}).catch(()=>say('No se han podido cargar los suelos.'));
      return;
    }
    const cambio=g!=='Pantallas'||!serie().length?'':`<div class="o3-pincel o3-mejora" role="group" aria-label="Cambiar las pantallas de la estación"><button data-p="tele">Todas a teles</button><button data-p="led">Todas a LED</button><button data-p="">Como estaban</button><button data-o="cambiar">Una a una</button></div>`;
    fichas.innerHTML=cambio+keys.map(k=>`<button data-o="${k}"><span class="o3-foto"><img src="${foto(k)}" alt="" loading="eager">${icon(k)}</span><b>${tools[k][0]}</b><small>${rate(k)}</small></button>`).join('');
    for(const i of fichas.querySelectorAll('img'))i.onerror=()=>i.remove();
    fichas.scrollLeft=0;
  }
  function tool(k){
    mode=k;drag=null;lleva(null);sobre=null;bajo=null;if(pincelada){pincelada=null;model.reform.trazo?.(null)}if(k!=='move')focus=null;
    const g=groups.find(([,q])=>q.includes(k));if(g&&g[0]!==grupo)catalogo(g[0]);
    space.style.cursor=k==='move'?'grab':'crosshair';say(hint());pinta();huella='';
  }
  function plantas(){
    const c=$('.o3-plantas');
    c.innerHTML=[...layout.levels].filter(q=>q.halls.length||q.platforms.length).sort((a,b)=>b.y-a.y).map(q=>`<button data-l="${q.id}" aria-pressed="${q.id===l.id}" title="${q.name.replace(/"/g,'')}">${q.id}</button>`).join('');
    $('.o3-titulo span').textContent=l.name;c.hidden=c.children.length<2;
  }
  const planta=q=>{if(!q||q===l)return;l=q;salas=null;lleva(null);focus=null;plantas();refresh(false);encuadra(false)};

  // ---- colocar
  function point(e){const g=rig.ground(e.clientX,e.clientY,l.y);return g?{x:snap(g.x),z:snap(g.z),u:e.clientX,v:e.clientY}:null}
  function find(p){
    const items=state.items.filter(visible).reverse(),pick=r=>r.celdas?!!layer.zones.find(z=>z.id===r.id)?.m.dentro(p.x,p.z):hit(r,p,.3);
    return items.find(r=>r.kind==='door'&&pick(r))||items.find(r=>!isFloor(r.kind)&&!isZone(r.kind)&&pick(r))||layer.gates.find(g=>g.original&&pick(g))||stock.find(pick)||items.find(pick);
  }
  function position(p,loose){
    const src=drag?.piece,k=src?.kind||mode;if(!tools[k]||!p)return null;
    const [,w,d,,,form]=tools[k],start=drag?.start||p;
    const r={kind:k,w,d,angle,level:l.id,...src,id:src&&!src.original?src.id:'i'+Date.now().toString(36)+(++id),x:p.x+(src?src.x-start.x:0),z:p.z+(src?src.z-start.z:0)};
    if(!src&&form){
      const dx=p.x-start.x,dz=p.z-start.z,n=Math.hypot(dx,dz);
      if(n>.4&&form==='line'){const yaw=-Math.atan2(dz,dx),a=loose?yaw:Math.round(yaw*12/Math.PI)*Math.PI/12;r.w=Math.min(n,180);r.angle=a*180/Math.PI;r.x=start.x+.5*r.w*Math.cos(a);r.z=start.z-.5*r.w*Math.sin(a)}
      else if(n>.4){r.w=clamp(Math.abs(dx),.5,180);r.d=clamp(Math.abs(dz),.5,180);r.x=start.x+Math.sign(dx)*r.w/2;r.z=start.z+Math.sign(dz)*r.d/2;r.angle=0}
    }
    if(k==='mural')return aPared(r,p);
    return isGate(k)?fitGate(r,layer.borders,layer.canPlace):k==='door'?fitDoor(r,state.items):r;
  }
  const fila=()=>model.levels.find(q=>q.level.id===l.id);
  // La tele busca la pared más próxima y mira hacia donde está el ratón.
  function aPared(r,p){
    const s=[...[fila()].filter(Boolean).map(q=>leePlanta(q).corte(2.1))];
    for(const t of state.items)if(t.level===l.id&&['wall','window'].includes(t.kind)){const a=rad(t.angle),c=Math.cos(a),n=Math.sin(a);for(const v of [-t.d/2,t.d/2])s.push([t.x-t.w/2*c+v*n,t.z+t.w/2*n+v*c,t.x+t.w/2*c+v*n,t.z-t.w/2*n+v*c])}
    let m=null,lejos=2.6;
    for(const q of s)for(let i=0;i+3<q.length;i+=4){
      const dx=q[i+2]-q[i],dz=q[i+3]-q[i+1],n=Math.hypot(dx,dz);if(n<.3)continue;
      const t=clamp(((p.x-q[i])*dx+(p.z-q[i+1])*dz)/(n*n),0,1),x=q[i]+t*dx,z=q[i+1]+t*dz,d=Math.hypot(p.x-x,p.z-z);
      if(d<lejos){lejos=d;let nx=-dz/n,nz=dx/n;if((p.x-x)*nx+(p.z-z)*nz<0){nx=-nx;nz=-nz}m={...r,x:x+nx*.012,z:z+nz*.012,angle:Math.atan2(nx,nz)*180/Math.PI}}
    }
    return m||{...r,suelta:true};
  }
  // ---- el cubo: de la sala que se toca hasta sus paredes, puertas y tornos
  // Una puerta abierta se reconoce por su dintel: a esa altura la pared sigue de lado a lado.
  function dinteles(p){
    const altas=l.halls.filter(h=>h.h>6),s=Array.from(p.corte(2.72));
    if(altas.length){const q=p.corte(4.3);for(let i=0;i<q.length;i+=4){const c={x:(q[i]+q[i+2])/2,z:(q[i+1]+q[i+3])/2};if(altas.some(h=>hit(h,c)))s.push(q[i],q[i+1],q[i+2],q[i+3])}}
    return s;
  }
  // Detrás de los tornos ya hay una zona de acceso con billete: se enseña marcada desde el principio.
  let deSerie=null;
  function tornos(){
    if(!conTornos(layout))return [];
    if(deSerie?.l===l&&deSerie.s===salas&&salas)return deSerie.m;
    const s=lasSalas(),m=[],v=new Set();for(let k=0;k<s.n;k++){const e=s.E[k];if(e&&!v.has(e)&&(s.suelo[k]===11||s.suelo[k]===2)&&!s.S[k]){v.add(e);if(s.areas[e]>3)m.push(s.mancha(e))}}
    deSerie={l,s,m};return m;
  }
  function lasSalas(){
    if(salas)return salas;
    const q=fila(),losas=[...l.halls.filter(h=>h.style!=='sants-hotel').map(r=>({...r,clase:1})),...l.platforms.map(r=>({...r,clase:2})),...(l.aprons||[]).map(r=>({...r,clase:3}))];
    const cierres=[...l.features.filter(f=>f.kind==='entry').map(f=>({...f,d:.5})),...l.features.filter(f=>f.kind==='gate').map(f=>({...f,d:Math.min(f.d,1)})),...layer.gates.map(g=>({...g,d:.5})),...layer.solids.filter(s=>['wall','window'].includes(s.kind)),...state.items.filter(i=>i.kind==='door'&&visible(i))];
    return salas=new Salas({losas,barreras:q?[leePlanta(q).corte(1.25),dinteles(leePlanta(q))]:[],cierres,mitades:mitades(layout,l),segura:layer.secure});
  }
  function salaEn(p){const s=lasSalas(),id=s.sala(p.x,p.z);return !id?null:sobre?.id===id?sobre:{id,...s.mancha(id)}}
  function llena(p){
    const m=salaEn(p);if(!m?.celdas){say('Toca el suelo de una sala o de un andén.');niega();return}
    const mia=m.segura&&state.items.filter(i=>i.kind==='secure'&&visible(i)).reverse().find(i=>{const z=layer.zones.find(q=>q.id===i.id);return z&&(z.m?z.m.dentro(p.x,p.z):hit(i,p))});
    if(mia&&mia.celdas){change({...state,items:state.items.filter(i=>i!==mia)});say('Sala abierta al público.');return}
    if(state.items.length>=320){say('Has llegado al límite de 320 piezas.');return}
    change({...state,items:[...state.items,{id:'z'+Date.now().toString(36)+(++id),kind:m.segura?'public':'secure',level:l.id,x:p.x,z:p.z,w:1,d:1,angle:0,celdas:m.celdas,abierto:m.abierto}]});
    say(m.segura?'Sala abierta al público.':`Zona segura, ${m2(m.area)}. Ponle un control y una salida en el borde.`);
  }
  // ---- el pincel: las celdas siguen las losas del pavimento que se pisa
  function bajoPincel(p){const q=fila();return q?leePlanta(q).reticula(p.x,p.z):null}
  function marca(p){
    const t=pincelada,[i,j]=celda(t.ret,p),de=t.ultima||[i,j],n=Math.max(Math.abs(i-de[0]),Math.abs(j-de[1]),1),r=(ancho-1)/2;
    for(let k=0;k<=n;k++){const a=Math.round(de[0]+(i-de[0])*k/n),b=Math.round(de[1]+(j-de[1])*k/n);for(let u=-r;u<=r;u++)for(let v=-r;v<=r;v++)t.c.add((a+u)+'/'+(b+v))}
    t.ultima=[i,j];t.nueva=true;huella='';
  }
  function empieza(p){
    const q=bajoPincel(p);if(!q){say('Aquí no hay suelo que pintar.');niega();return false}
    // Sobre un suelo ya pintado se sigue con su misma retícula.
    pincelada={ret:[q.x,q.z,q.w,q.d,q.angle],c:new Set()};
    if(ancho===0){
      const m=salaEn(p),t=pincelada;if(!m?.celdas){pincelada=null;return false}
      const dentro=new Mancha({celdas:m.celdas}),e=[[m.x0,m.z0],[m.x1,m.z0],[m.x0,m.z1],[m.x1,m.z1]].map(([x,z])=>celda(t.ret,{x,z}));
      const i0=Math.min(...e.map(k=>k[0])),i1=Math.max(...e.map(k=>k[0])),j0=Math.min(...e.map(k=>k[1])),j1=Math.max(...e.map(k=>k[1]));
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const a=esquina(t.ret,i+.5,j+.5);if(dentro.dentro(a.x,a.z)||[[.06,.06],[.94,.06],[.06,.94],[.94,.94]].some(([u,v])=>{const c=esquina(t.ret,i+u,j+v);return dentro.dentro(c.x,c.z)}))t.c.add(i+'/'+j)}
    }else marca(p);
    return true;
  }
  const comoTramo=t=>{const c=new Map();for(const k of t.c)c.set(k,suelo);return tramosDe(new Map([['',{level:l.id,ret:t.ret,c}]]))[0]};
  function pinceladaViva(){
    if(!pincelada?.nueva||!suelo||performance.now()-pintado<90)return;
    pincelada.nueva=false;const t0=performance.now();model.reform.trazo?.(comoTramo(pincelada));pintado=performance.now()+(performance.now()-t0)*2;
  }
  function acaba(cancela){
    const t=pincelada;pincelada=null;if(!t)return;
    if(cancela){model.reform.trazo?.(null);return}
    const m=celdasDe(state.suelos),k=l.id+'|'+t.ret.join(),losa=t.ret[2]*t.ret[3];
    // Lo pintado antes con otra retícula debajo de la pincelada se quita, para no apilar suelos.
    for(const [q,o] of m)if(o.level===l.id&&q!==k)for(const c of [...o.c.keys()]){const [i,j]=c.split('/').map(Number);if(t.c.has(celda(t.ret,esquina(o.ret,i+.5,j+.5)).join('/')))o.c.delete(c)}
    let q=m.get(k);if(!q)m.set(k,q={level:l.id,ret:t.ret,c:new Map()});
    for(const c of t.c)suelo?q.c.set(c,suelo):q.c.delete(c);
    for(const [n,o] of m)if(!o.c.size)m.delete(n);
    change({...state,suelos:tramosDe(m)});
    setTimeout(()=>vivo&&!pincelada&&model.reform.trazo?.(null),120);
    say((suelo?muestrario.por.get(suelo).nombre:'Suelo original')+', '+m2(t.c.size*losa));
  }
  function lleva(r){
    ghost=r;reason=r?.suelta?'Acércala a una pared.':problem(r);model.reform.phantom(r);huella='';
    if(r)say(reason||tools[r.kind][0]+(tools[r.kind][5]?', '+r.w.toFixed(1).replace('.',',')+(tools[r.kind][5]==='area'?' × '+r.d.toFixed(1).replace('.',','):'')+' m':'')+', '+euros(cost(r)));
  }
  function suelta(r,piece){
    if(!r)return;
    if(reason=r.suelta?'Acércala a una pared.':problem(r,piece?.id)){say(reason);niega();return}
    if(state.items.length>=320&&(!piece||piece.original)){say('Has llegado al límite de 320 piezas.');return}
    focus=r.id;pulso={r,t:performance.now()};
    change({...state,items:state.items.filter(q=>q.id!==piece?.id).concat(r),removed:piece?.original?[...state.removed,piece.id]:state.removed});
    if(isGate(r.kind)){const g=layer.gates.find(q=>q.id===r.id);say(g?.active?'Paso abierto. La flecha marca el sentido.':g?.reason||'Acércalo al borde de la zona segura.')}
  }
  const niega=()=>{sonido('fail');nota.classList.remove('no');void nota.offsetWidth;nota.classList.add('no')};
  function quita(r){
    if(!r)return;pulso={r,t:performance.now(),sale:1};if(focus===r.id)focus=null;
    change(r.original?{...state,removed:[...state.removed,r.id]}:{...state,items:state.items.filter(q=>q.id!==r.id)});
  }
  function gira(){
    angle=(angle+90)%360;
    const fijo=stock.find(q=>q.id===focus),sel=mode==='move'&&(fijo||state.items.find(i=>i.id===focus&&visible(i)));
    if(!sel){if(ghost&&raton)lleva(position(point(raton),false));return}
    const q={...sel,angle:(sel.angle+90)%360},no=problem(q,sel.id);if(no){say(no);niega();return}
    if(fijo){const n='s'+Date.now().toString(36);focus=n;change({...state,items:[...state.items,{...q,id:n,original:undefined}],removed:[...state.removed,fijo.id]})}
    else change({...state,items:state.items.map(i=>i.id===focus?q:i)});
  }

  // ---- dedos y ratón. Con una herramienta se dibuja; con dos dedos o el botón derecho se mueve la cámara.
  const dedos=new Map();let cede=false;
  const esc=f=>e=>{if(e.target===space)f(e)};
  const baja=esc(e=>{
    dedos.set(e.pointerId,e);raton=e;
    if(dedos.size>1){
      if(drag){drag=null;lleva(null);for(const q of dedos.values())if(q!==e)rig.down({pointerId:q.pointerId,clientX:q.clientX,clientY:q.clientY,button:0,preventDefault(){}})}
      cede=true;return;
    }
    // Con el botón derecho se gira la vista; con el central se desplaza.
    if(e.button===2&&!e.shiftKey)setTimeout(()=>{rig.dragPan=false});
    if(e.button!==0||e.shiftKey&&mode==='move'||cede)return;
    if(mode==='cambiar'){
      const q=pantallaEn(e);if(!q)return;
      e.stopPropagation();e.preventDefault();rig.stopTween();cambiaUna(q);return;
    }
    const p=point(e);if(!p)return;
    if(mode==='secure'||mode==='pincel'){
      e.stopPropagation();e.preventDefault();rig.stopTween();space.setPointerCapture?.(e.pointerId);
      const q=fino(e);if(mode==='pincel'&&(!muestrario||!empieza(q)))return;
      drag={start:q,piece:null,id:e.pointerId,zona:mode==='secure',pinta:mode==='pincel'};return;
    }
    const piece=mode==='move'?find(p):null;
    if(mode==='move'){focus=piece?.id||null;huella='';if(!piece)return}
    e.stopPropagation();e.preventDefault();rig.stopTween();space.focus({preventScroll:true});space.setPointerCapture?.(e.pointerId);
    const q=mode==='mural'?fino(e):p;
    drag={start:q,piece,id:e.pointerId,quita:mode==='erase',rota:!piece&&!!tools[mode]&&!tools[mode][5]&&mode!=='mural'&&!isGate(mode)&&mode!=='door'};
    if(!drag.quita)lleva(position(q,e.shiftKey));
  });
  let mira=null;
  const fino=e=>{const g=rig.ground(e.clientX,e.clientY,l.y);return g&&{x:g.x,z:g.z,u:e.clientX,v:e.clientY}};
  // Mantener pulsado y arrastrar gira la pieza alrededor de donde se ha puesto.
  function rota(e){
    const s=drag.start;if(!drag.gira&&Math.hypot(e.clientX-s.u,e.clientY-s.v)<9)return;
    const q=fino(e);if(!q)return;drag.gira=true;space.style.cursor='grabbing';
    const a=Math.atan2(q.x-s.x,q.z-s.z)*180/Math.PI;angle=((e.shiftKey?a:Math.round(a/15)*15)+360)%360;lleva(position(s,false));
  }
  const mueve=esc(e=>{
    if(dedos.has(e.pointerId))dedos.set(e.pointerId,e);raton=e;
    if(cede)return;
    if(drag){e.stopPropagation();
      if(drag.id!==e.pointerId||drag.zona)return;
      if(drag.pinta){const p=fino(e);if(p&&ancho)marca(p);return}
      if(drag.rota){rota(e);return}
      if(!drag.quita){const p=point(e);if(p)lleva(position(p,e.shiftKey))}return}
    if(!dedos.size&&e.pointerType!=='touch'){
      if(mode==='cambiar'){const q=pantallaEn(e);space.style.cursor=q?'pointer':'crosshair';if(q!==mira){mira=q;huella=''}return}
      if(mode==='secure'||mode==='pincel'){
        const p=fino(e);if(!p)return;
        if(mode==='secure'||ancho===0){const m=salaEn(p);if(m?.id!==sobre?.id||!m!==!sobre){sobre=m;huella='';if(m?.area)say((mode==='pincel'?'Sala':m.segura?'Zona segura':'Sala pública')+', '+m2(m.area))}}
        else{const q=muestrario&&bajoPincel(p);bajo=q?{ret:[q.x,q.z,q.w,q.d,q.angle],p}:null;huella=''}
        return;
      }
      if(tools[mode]){const p=point(e);if(p)lleva(position(mode==='mural'?fino(e):p,false))}
      else{const p=point(e),q=p&&find(p);space.style.cursor=q?(mode==='erase'?'pointer':'move'):mode==='move'?'grab':'crosshair';if(mode==='erase'&&focus!==(q?.id||null)){focus=q?.id||null;huella=''}}
    }
  });
  const sube=esc(e=>{
    dedos.delete(e.pointerId);
    if(cede){if(!dedos.size)cede=false;return}
    if(!drag||drag.id!==e.pointerId)return;
    e.stopPropagation();
    const {start,piece}=drag,p=(mode==='mural'?fino(e):point(e))||start,cancela=e.type!=='pointerup';
    if(drag.zona){drag=null;if(!cancela&&Math.hypot(start.u-p.u,start.v-p.v)<14)llena(start);return}
    if(drag.pinta){drag=null;acaba(cancela);return}
    if(drag.rota){const r=cancela?null:position(start,false);drag=null;space.style.cursor='crosshair';if(r)suelta(r,null);if(e.pointerType==='touch')lleva(null);else if(!reason)say(hint());return}
    if(drag.quita){drag=null;if(!cancela&&Math.hypot(start.u-p.u,start.v-p.v)<14)quita(find(start));return}
    const r=cancela?null:position(p,e.shiftKey);
    if(r&&(!piece||Math.hypot(start.u-p.u,start.v-p.v)>4))suelta(r,piece);
    drag=null;if(e.pointerType==='touch'||mode==='move')lleva(null);else if(!reason)say(hint());
  });
  const padre=space.parentElement,oye=(t,n,f,c)=>t.addEventListener(n,f,c);
  const pares=[[padre,'pointerdown',baja],[padre,'pointermove',mueve],[padre,'pointerup',sube],[padre,'pointercancel',sube],[space,'pointerleave',()=>{if(!drag){if(ghost)lleva(null);sobre=bajo=null;huella=''}}]];
  for(const [t,n,f] of pares)oye(t,n,f,true);

  // ---- rejilla, zonas y contornos, dibujados encima con la misma cámara
  const P=(x,y,z)=>{const q=rig.project(x,y,z);return q&&[q.x*guia.width,q.y*guia.height]};
  const raya=(a,b)=>{if(!a||!b)return;ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1])};
  const esquinas=(r,y)=>{const a=rad(r.angle||0),c=Math.cos(a),s=Math.sin(a);return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{u*=r.w/2;v*=r.d/2;return P(r.x+u*c+v*s,y,r.z-u*s+v*c)})};
  const plano=(r,y,relleno,borde,g=1.5)=>{const q=esquinas(r,y);if(q.some(k=>!k))return;ctx.beginPath();q.forEach((k,i)=>i?ctx.lineTo(...k):ctx.moveTo(...k));ctx.closePath();if(relleno){ctx.fillStyle=relleno;ctx.fill()}if(borde){ctx.lineWidth=g*dpr;ctx.strokeStyle=borde;ctx.stroke()}};
  const caja=(r,h,color,g=2)=>{const a=esquinas(r,l.y+.02),b=esquinas(r,l.y+h);if([...a,...b].some(k=>!k))return;ctx.beginPath();for(let i=0;i<4;i++){const j=(i+1)%4;raya(a[i],a[j]);raya(b[i],b[j]);raya(a[i],b[i])}ctx.strokeStyle=color;ctx.lineWidth=g*dpr;ctx.lineJoin='round';ctx.stroke()};
  let dpr=1;
  const celdasBajo=({ret,p})=>{const [a,b]=celda(ret,p),r=(ancho-1)/2,s=[];for(let u=-r;u<=r;u++)for(let v=-r;v<=r;v++)s.push((a+u)+'/'+(b+v));return s};
  function manchaEn(c,y,color){
    ctx.beginPath();
    for(let i=0;i<c.length;i+=4){const a=c[i]*PASO,b=c[i+1]*PASO,w=c[i+2]*PASO,d=c[i+3]*PASO,q=[P(a,y,b),P(a+w,y,b),P(a+w,y,b+d),P(a,y,b+d)];if(q.some(k=>!k))continue;q.forEach((k,n)=>n?ctx.lineTo(...k):ctx.moveTo(...k));ctx.closePath()}
    ctx.fillStyle=color;ctx.fill();
  }
  function dibuja(ahora){
    if(!vivo)return;cuadro=requestAnimationFrame(dibuja);pinceladaViva();
    const p=rig.pose,k=[p.x,p.y,p.z,p.yaw,p.tilt,p.range].map(v=>v.toFixed(3)).join()+guia.clientWidth+'x'+guia.clientHeight;
    if(k===huella&&!pulso)return;huella=k;
    dpr=Math.min(devicePixelRatio||1,2);const W=Math.round(guia.clientWidth*dpr),H=Math.round(guia.clientHeight*dpr);
    if(guia.width!==W||guia.height!==H){guia.width=W;guia.height=H}
    ctx.clearRect(0,0,W,H);
    const y=l.y+.03,R=clamp(p.range*.75,10,46),paso=R>30?2:1,x0=Math.round(p.x/paso)*paso,z0=Math.round(p.z/paso)*paso,suelos=[...l.halls,...l.platforms,...(l.aprons||[])];
    // La rejilla solo cubre suelo pisable, y se apaga con la distancia.
    ctx.save();ctx.beginPath();for(const r of suelos){const q=esquinas(r,y);if(q.some(k=>!k))continue;q.forEach((k,i)=>i?ctx.lineTo(...k):ctx.moveTo(...k));ctx.closePath()}ctx.clip();
    for(let i=-R;i<=R;i+=paso){const f=Math.sqrt(Math.max(0,1-(i/R)**2))*R;for(const [a,b] of [[P(x0+i,y,z0-f),P(x0+i,y,z0+f)],[P(x0-f,y,z0+i),P(x0+f,y,z0+i)]]){ctx.beginPath();raya(a,b);ctx.strokeStyle=`rgba(126,26,98,${(i%5?.13:.26)*(1-Math.abs(i/R)*.7)})`;ctx.lineWidth=(i%5?1:1.4)*dpr;ctx.stroke()}}
    const zonas=grupo==='Accesos';
    if(zonas)for(const z of layer.zones){const c=z.secure===false?'rgba(120,130,140,.20)':'rgba(25,170,125,.26)';z.celdas?manchaEn(z.celdas,y,c):plano(z,y,c,null)}
    if(zonas)for(const m of tornos()){manchaEn(m.celdas,y,'rgba(25,170,125,.17)')}
    if(sobre?.celdas&&!drag)manchaEn(sobre.celdas,y,mode==='pincel'?'rgba(163,18,122,.22)':sobre.segura?'rgba(224,110,46,.14)':'rgba(20,178,126,.38)');
    ctx.restore();
    if(zonas){ctx.beginPath();for(const e of layer.borders)raya(P(e.a.x,y,e.a.z),P(e.b.x,y,e.b.z));ctx.strokeStyle='#0c9c72';ctx.lineWidth=3*dpr;ctx.stroke();
      for(const g of layer.gates){const a=rad(g.angle),s=Math.sin(a),c=Math.cos(a),q=(u,v)=>P(g.x+u*c+v*s,y,g.z-u*s+v*c);ctx.beginPath();raya(q(0,-1.3),q(0,1.3));raya(q(-.6,.5),q(0,1.3));raya(q(.6,.5),q(0,1.3));ctx.strokeStyle=g.active===false?'#d2432f':'#06694d';ctx.lineWidth=4*dpr;ctx.lineCap='round';ctx.stroke()}}
    if(mode==='pincel'){
      const t=pincelada||bajo,s=pincelada?(suelo?null:pincelada.c):bajo&&ancho?celdasBajo(bajo):null;
      if(t&&s){ctx.beginPath();for(const k of s){const [i,j]=k.split('/').map(Number),q=[[0,0],[1,0],[1,1],[0,1]].map(([u,v])=>{const c=esquina(t.ret,i+u,j+v);return P(c.x,y,c.z)});if(q.some(k=>!k))continue;q.forEach((k,n)=>n?ctx.lineTo(...k):ctx.moveTo(...k));ctx.closePath()}
        ctx.fillStyle='rgba(163,18,122,.16)';ctx.fill();ctx.strokeStyle='#a3127a';ctx.lineWidth=1.4*dpr;ctx.stroke()}
    }
    if(mode==='cambiar')for(const q of serie())if(q.nivel===l.id){
      const c=P(q.x,q.y-(q.fam==='anden'?.7:1.6),q.z);if(!c||c[0]<0||c[1]<0||c[0]>W||c[1]>H)continue;
      const led=tipoEn(q,state)==='led',R=(q===mira?11:7)*dpr;ctx.beginPath();ctx.arc(c[0],c[1],R,0,7);ctx.fillStyle=led?'#e9912a':'#1f8fd6';ctx.fill();ctx.lineWidth=2.2*dpr;ctx.strokeStyle='#fff';ctx.stroke();
    }
    const sel=state.items.find(i=>i.id===focus)||stock.find(i=>i.id===focus)||layer.gates.find(i=>i.id===focus);
    if(sel&&visible(sel)&&!ghost&&(mode==='move'||mode==='erase'))sel.celdas?manchaEn(sel.celdas,y,'rgba(224,68,46,.3)'):isFloor(sel.kind)||isZone(sel.kind)?plano(sel,y,'rgba(163,18,122,.15)','#a3127a',2.5):caja(sel,ALTO[sel.kind]||1,mode==='erase'?'#e0442e':'#a3127a',2.5);
    if(ghost){const c=reason?'#e0442e':'#0b9a6d';plano(ghost,y,reason?'rgba(224,68,46,.24)':'rgba(20,178,126,.22)',c,2);if(!isFloor(ghost.kind)&&!isZone(ghost.kind))caja(ghost,ALTO[ghost.kind]||1,c,2)}
    if(pulso){const u=(ahora-pulso.t)/480;if(u>=1)pulso=null;else{const f=1-(1-u)**3,r={...pulso.r,w:pulso.r.w+f*1.5,d:pulso.r.d+f*1.5};plano(r,y,null,pulso.sale?`rgba(224,68,46,${1-u})`:`rgba(163,18,122,${1-u})`,4*(1-u)+1)}}
  }

  // ---- órdenes
  async function orden(k){
    if(tools[k]||k==='pincel'||k==='cambiar'||k==='move'||k==='erase')return tool(k);
    if(k==='rotate')return gira();
    if(k==='discard')return cierra(false);
    lleva(null);drag=null;
    if(k==='undo'&&past.length){future.push(state);state=past.pop();refresh()}
    if(k==='redo'&&future.length){past.push(state);state=future.pop();refresh()}
    if(k==='apply'){
      ui.inert=true;
      try{clearTimeout(tarde);await aplica(state,importe(),l);cierra(true)}
      catch(e){ui.inert=false;refresh();say(e.message);niega()}
    }
  }
  ui.onclick=e=>{const b=e.target.closest('button');e.stopPropagation();if(!b)return;if(b.dataset.p!==undefined){if(mode!=='cambiar')tool('cambiar');todas(b.dataset.p)}else if(b.dataset.s!==undefined){suelo=b.dataset.s;tool('pincel')}else if(b.dataset.n){ancho=+b.dataset.n;if(mode!=='pincel')tool('pincel');else{sobre=bajo=null;pinta();huella=''}}else if(b.dataset.g){const k=groups.find(q=>q[0]===b.dataset.g)[1][0];tool(k)}else if(b.dataset.l)planta(layout.byId.get(b.dataset.l));else orden(b.dataset.o)};
  for(const n of ['pointerdown','wheel','dblclick'])ui.addEventListener(n,e=>e.stopPropagation(),{passive:true});
  const teclas=e=>{
    if(e.target.matches?.('input,select,textarea'))return;
    const k=e.key;
    if(k==='Escape'){if(ghost||drag){drag=null;tool('move')}else cierra(false)}
    else if((e.ctrlKey||e.metaKey)&&/^[zy]$/i.test(k))orden(/z/i.test(k)&&!e.shiftKey?'undo':'redo');
    else if(e.code==='KeyR'&&!e.ctrlKey&&!e.metaKey)gira();
    else if(k==='Delete'||k==='Backspace')quita(state.items.find(q=>q.id===focus)||stock.find(q=>q.id===focus)||layer.gates.find(q=>q.original&&q.id===focus));
    else return;
    e.preventDefault();e.stopImmediatePropagation();
  };
  addEventListener('keydown',teclas,true);
  const mirada=setInterval(()=>{const q=nav.level;if(q&&q!==l&&!rig.animation&&layout.byId.has(q.id)){l=layout.byId.get(q.id);plantas();refresh(false)}},500);

  function cierra(hecho){
    if(!vivo)return;vivo=false;
    cancelAnimationFrame(cuadro);clearTimeout(tarde);clearInterval(mirada);removeEventListener('keydown',teclas,true);signal.removeEventListener('abort',sal);
    for(const [t,n,f] of pares)t.removeEventListener(n,f,true);
    rig.callbacks.onPick=pick;rig.callbacks.pullBack=pull;space.style.cursor='';
    model.reform.phantom(null);model.reform.trazo?.(null);
    if(!hecho&&!same(original,state)){applyStock(layout,original);model.reform.show(original,...filas());model.security?.refresh?.(securityEdits(original))}
    clase.remove('construyendo');box.classList.remove('construyendo');ui.classList.remove('on');ui.inert=true;
    setTimeout(()=>ui.remove(),quieto?0:420);view.invalidate();
  }
  const sal=()=>cierra(false);
  signal.addEventListener('abort',sal,{once:true});
  plantas();catalogo(grupo);refresh(false);encuadra(true);tool('seat');cuadro=requestAnimationFrame(dibuja);
  return {cierra,orden,salas:lasSalas,get estado(){return state}};
}
