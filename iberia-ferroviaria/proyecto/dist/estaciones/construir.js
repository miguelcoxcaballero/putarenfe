// Modo construir. Se trabaja sobre la propia estación: la maqueta se aclara, la cámara sube y
// las piezas se llevan con el ratón o el dedo hasta su sitio. Nada se paga hasta pulsar Construir.
import {stockItems,applyStock} from './mobiliario.js';
import {tools,clean,hit,isFloor,isZone,isGate,cost,bill,preview,fitGate,fitDoor,builtPieces,placementProblem,securityEdits} from './reformas.js';
import {groups,icon,rate} from './editor.js';
import {rad,clamp} from './layout.js';

const euros=n=>Math.round(n).toLocaleString('es-ES',{useGrouping:'always'})+' €',snap=x=>Math.round(x*4)/4,same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const ALTO={wall:3.24,window:3.24,door:3.24,seat:.89,planter:1.1,board:3.47,clock:3.2,dispenser:1.93,bin:.94,rope:1,check:2.3,exit:1.25};
const FAMILIA={Distribución:'wall',Acabados:'stone',Equipamiento:'seat',Servicios:'dispenser',Accesos:'secure'};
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
    <div class="o3-modos"><button data-o="move"><svg viewBox="0 0 24 24"><path d="M12 3v18M3 12h18M12 3l-3 3m3-3 3 3M12 21l-3-3m3 3 3-3M3 12l3-3m-3 3 3 3M21 12l-3-3m3 3-3 3"/></svg>Mover</button><button data-o="rotate"><svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.5 6M20 4v7h-7"/></svg>Girar</button><button data-o="erase"><svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/></svg>Quitar</button></div></section>`;
  box.append(ui);
  const $=s=>ui.querySelector(s),guia=$('.o3-guia'),ctx=guia.getContext('2d'),nota=$('.o3-nota'),fichas=$('.o3-fichas');
  const original=clean(layout,initial),past=[],future=[];
  let state=original,l=layout.byId.get(nav.level?.id)||layout.byId.get(layout.main.level),layer,plan,stock=[];
  let mode='seat',grupo='Equipamiento',angle=0,ghost=null,drag=null,focus=null,id=0,vivo=true,cuadro=0,huella='',pulso=null,raton=null,tarde=0,reason='';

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
    const c=cerca?{x:p.x,z:p.z}:hall||f,rango=clamp(cerca&&!antes.walk?p.range*.9:hall?Math.max(hall.w,hall.d)*.58:f.range*.7,15,58);
    rig.go({x:c.x,y:l.y,z:c.z,range:rango,yaw:cerca?p.yaw:f.yaw,tilt:.86},{duration:quieto?1:950});
  }

  // ---- estado
  function refresh(monta=true){
    stock=stockItems(layout,l,state);plan=preview(layout,state);layer=plan.level(l.id);
    const total=bill(original,state);
    $('.o3-cuenta output').textContent=total?(libre?'Ensayo, ':'')+euros(total):'Sin cambios';
    $('[data-o=undo]').disabled=!past.length;$('[data-o=redo]').disabled=!future.length;$('[data-o=apply]').disabled=same(original,state);
    if(monta){
      applyStock(layout,state);model.reform.show(state,...filas());
      clearTimeout(tarde);tarde=setTimeout(()=>vivo&&model.security?.refresh?.(securityEdits(state)),260);
    }
    huella='';
  }
  const sonido=kind=>box.dispatchEvent(new CustomEvent('iberia-reforma',{detail:kind,bubbles:true,composed:true}));
  function change(next){
    const q=clean(layout,next);if(same(state,q))return;
    if(past.length>48)past.shift();past.push(state);state=q;future.length=0;refresh();sonido(mode);
  }
  const visible=r=>r.level===l.id;
  const problem=(r,skip=drag?.piece?.id)=>!r?'':!hit(layout.bounds,r,10)?'Coloca la pieza dentro de la estación.':placementProblem(l,r,[...state.items,...stock,...layer.gates],skip);
  const say=s=>{if(nota.textContent!==s)nota.textContent=s};
  const hint=()=>mode==='move'?'Arrastra una pieza para llevarla a otro sitio. Con un dedo en el suelo se gira la vista.':mode==='erase'?'Toca lo que quieras quitar.':
    mode==='door'?'Pon el paso sobre un tabique.':isGate(mode)?'Ponlo sobre el borde de la zona segura. La flecha indica por dónde se pasa.':isZone(mode)?'Arrastra en el suelo para marcar la zona.':
    tools[mode][5]==='area'?'Arrastra en el suelo para cubrirlo.':tools[mode][5]==='line'?'Arrastra de un extremo a otro.':'Toca el suelo para colocarlo. R lo gira.';
  function pinta(){
    for(const b of ui.querySelectorAll('[data-g]'))b.setAttribute('aria-selected',b.dataset.g===grupo);
    for(const b of ui.querySelectorAll('.o3-modos [data-o],.o3-fichas [data-o]'))b.classList.toggle('elegida',b.dataset.o===mode);
  }
  function catalogo(g){
    grupo=g;const [,keys]=groups.find(q=>q[0]===g);
    fichas.innerHTML=keys.map(k=>`<button data-o="${k}"><span class="o3-foto"><img src="${foto(k)}" alt="" loading="eager">${icon(k)}</span><b>${tools[k][0]}</b><small>${rate(k)}</small></button>`).join('');
    for(const i of fichas.querySelectorAll('img'))i.onerror=()=>i.remove();
    fichas.scrollLeft=0;
  }
  function tool(k){
    mode=k;drag=null;lleva(null);if(k!=='move')focus=null;
    const g=groups.find(([,q])=>q.includes(k));if(g&&g[0]!==grupo)catalogo(g[0]);
    space.style.cursor=k==='move'?'grab':'crosshair';say(hint());pinta();huella='';
  }
  function plantas(){
    const c=$('.o3-plantas');
    c.innerHTML=[...layout.levels].filter(q=>q.halls.length||q.platforms.length).sort((a,b)=>b.y-a.y).map(q=>`<button data-l="${q.id}" aria-pressed="${q.id===l.id}" title="${q.name.replace(/"/g,'')}">${q.id}</button>`).join('');
    $('.o3-titulo span').textContent=l.name;c.hidden=c.children.length<2;
  }
  const planta=q=>{if(!q||q===l)return;l=q;lleva(null);focus=null;plantas();refresh(false);encuadra(false)};

  // ---- colocar
  function point(e){const g=rig.ground(e.clientX,e.clientY,l.y);return g?{x:snap(g.x),z:snap(g.z),u:e.clientX,v:e.clientY}:null}
  function find(p){
    const items=state.items.filter(visible).reverse(),pick=r=>hit(r,p,.3);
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
    return isGate(k)?fitGate(r,layer.borders,layer.canPlace):k==='door'?fitDoor(r,state.items):r;
  }
  function lleva(r){
    ghost=r;reason=problem(r);model.reform.phantom(r);huella='';
    if(r)say(reason||tools[r.kind][0]+(tools[r.kind][5]?', '+r.w.toFixed(1).replace('.',',')+(tools[r.kind][5]==='area'?' × '+r.d.toFixed(1).replace('.',','):'')+' m':'')+', '+euros(cost(r)));
  }
  function suelta(r,piece){
    if(!r)return;
    if(reason=problem(r,piece?.id)){say(reason);niega();return}
    if(state.items.length>=320&&(!piece||piece.original)){say('Has llegado al límite de 320 piezas.');return}
    focus=r.id;pulso={r,t:performance.now()};
    change({items:state.items.filter(q=>q.id!==piece?.id).concat(r),removed:piece?.original?[...state.removed,piece.id]:state.removed});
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
    if(fijo){const n='s'+Date.now().toString(36);focus=n;change({items:[...state.items,{...q,id:n,original:undefined}],removed:[...state.removed,fijo.id]})}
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
    if(e.button!==0||e.shiftKey&&mode==='move'||cede)return;
    const p=point(e);if(!p)return;
    const piece=mode==='move'?find(p):null;
    if(mode==='move'){focus=piece?.id||null;huella='';if(!piece)return}
    e.stopPropagation();e.preventDefault();rig.stopTween();space.focus({preventScroll:true});space.setPointerCapture?.(e.pointerId);
    drag={start:p,piece,id:e.pointerId,quita:mode==='erase'};
    if(!drag.quita)lleva(position(p,e.shiftKey));
  });
  const mueve=esc(e=>{
    if(dedos.has(e.pointerId))dedos.set(e.pointerId,e);raton=e;
    if(cede)return;
    if(drag){e.stopPropagation();if(drag.id===e.pointerId&&!drag.quita){const p=point(e);if(p)lleva(position(p,e.shiftKey))}return}
    if(!dedos.size&&e.pointerType!=='touch'){
      if(tools[mode]){const p=point(e);if(p)lleva(position(p,false))}
      else{const p=point(e),q=p&&find(p);space.style.cursor=q?(mode==='erase'?'pointer':'move'):mode==='move'?'grab':'crosshair';if(mode==='erase'&&focus!==(q?.id||null)){focus=q?.id||null;huella=''}}
    }
  });
  const sube=esc(e=>{
    dedos.delete(e.pointerId);
    if(cede){if(!dedos.size)cede=false;return}
    if(!drag||drag.id!==e.pointerId)return;
    e.stopPropagation();
    const {start,piece}=drag,p=point(e)||start,cancela=e.type!=='pointerup';
    if(drag.quita){drag=null;if(!cancela&&Math.hypot(start.u-p.u,start.v-p.v)<14)quita(find(start));return}
    const r=cancela?null:position(p,e.shiftKey);
    if(r&&(!piece||Math.hypot(start.u-p.u,start.v-p.v)>4))suelta(r,piece);
    drag=null;if(e.pointerType==='touch'||mode==='move')lleva(null);else if(!reason)say(hint());
  });
  const padre=space.parentElement,oye=(t,n,f,c)=>t.addEventListener(n,f,c);
  const pares=[[padre,'pointerdown',baja],[padre,'pointermove',mueve],[padre,'pointerup',sube],[padre,'pointercancel',sube],[space,'pointerleave',()=>{if(!drag&&ghost)lleva(null)}]];
  for(const [t,n,f] of pares)oye(t,n,f,true);

  // ---- rejilla, zonas y contornos, dibujados encima con la misma cámara
  const P=(x,y,z)=>{const q=rig.project(x,y,z);return q&&[q.x*guia.width,q.y*guia.height]};
  const raya=(a,b)=>{if(!a||!b)return;ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1])};
  const esquinas=(r,y)=>{const a=rad(r.angle||0),c=Math.cos(a),s=Math.sin(a);return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{u*=r.w/2;v*=r.d/2;return P(r.x+u*c+v*s,y,r.z-u*s+v*c)})};
  const plano=(r,y,relleno,borde,g=1.5)=>{const q=esquinas(r,y);if(q.some(k=>!k))return;ctx.beginPath();q.forEach((k,i)=>i?ctx.lineTo(...k):ctx.moveTo(...k));ctx.closePath();if(relleno){ctx.fillStyle=relleno;ctx.fill()}if(borde){ctx.lineWidth=g*dpr;ctx.strokeStyle=borde;ctx.stroke()}};
  const caja=(r,h,color,g=2)=>{const a=esquinas(r,l.y+.02),b=esquinas(r,l.y+h);if([...a,...b].some(k=>!k))return;ctx.beginPath();for(let i=0;i<4;i++){const j=(i+1)%4;raya(a[i],a[j]);raya(b[i],b[j]);raya(a[i],b[i])}ctx.strokeStyle=color;ctx.lineWidth=g*dpr;ctx.lineJoin='round';ctx.stroke()};
  let dpr=1;
  function dibuja(ahora){
    if(!vivo)return;cuadro=requestAnimationFrame(dibuja);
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
    if(zonas)for(const z of layer.zones)plano(z,y,z.secure===false?'rgba(120,130,140,.20)':'rgba(25,170,125,.26)',null);
    ctx.restore();
    if(zonas){ctx.beginPath();for(const e of layer.borders)raya(P(e.a.x,y,e.a.z),P(e.b.x,y,e.b.z));ctx.strokeStyle='#0c9c72';ctx.lineWidth=3*dpr;ctx.stroke();
      for(const g of layer.gates){const a=rad(g.angle),s=Math.sin(a),c=Math.cos(a),q=(u,v)=>P(g.x+u*c+v*s,y,g.z-u*s+v*c);ctx.beginPath();raya(q(0,-1.3),q(0,1.3));raya(q(-.6,.5),q(0,1.3));raya(q(.6,.5),q(0,1.3));ctx.strokeStyle=g.active===false?'#d2432f':'#06694d';ctx.lineWidth=4*dpr;ctx.lineCap='round';ctx.stroke()}}
    const sel=state.items.find(i=>i.id===focus)||stock.find(i=>i.id===focus)||layer.gates.find(i=>i.id===focus);
    if(sel&&visible(sel)&&!ghost&&(mode==='move'||mode==='erase'))isFloor(sel.kind)||isZone(sel.kind)?plano(sel,y,'rgba(163,18,122,.15)','#a3127a',2.5):caja(sel,ALTO[sel.kind]||1,mode==='erase'?'#e0442e':'#a3127a',2.5);
    if(ghost){const c=reason?'#e0442e':'#0b9a6d';plano(ghost,y,reason?'rgba(224,68,46,.24)':'rgba(20,178,126,.22)',c,2);if(!isFloor(ghost.kind)&&!isZone(ghost.kind))caja(ghost,ALTO[ghost.kind]||1,c,2)}
    if(pulso){const u=(ahora-pulso.t)/480;if(u>=1)pulso=null;else{const f=1-(1-u)**3,r={...pulso.r,w:pulso.r.w+f*1.5,d:pulso.r.d+f*1.5};plano(r,y,null,pulso.sale?`rgba(224,68,46,${1-u})`:`rgba(163,18,122,${1-u})`,4*(1-u)+1)}}
  }

  // ---- órdenes
  async function orden(k){
    if(tools[k]||k==='move'||k==='erase')return tool(k);
    if(k==='rotate')return gira();
    if(k==='discard')return cierra(false);
    lleva(null);drag=null;
    if(k==='undo'&&past.length){future.push(state);state=past.pop();refresh()}
    if(k==='redo'&&future.length){past.push(state);state=future.pop();refresh()}
    if(k==='apply'){
      ui.inert=true;
      try{clearTimeout(tarde);await aplica(state,bill(original,state),l);cierra(true)}
      catch(e){ui.inert=false;refresh();say(e.message);niega()}
    }
  }
  ui.onclick=e=>{const b=e.target.closest('button');e.stopPropagation();if(!b)return;if(b.dataset.g){const k=groups.find(q=>q[0]===b.dataset.g)[1][0];tool(k)}else if(b.dataset.l)planta(layout.byId.get(b.dataset.l));else orden(b.dataset.o)};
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
    model.reform.phantom(null);
    if(!hecho&&!same(original,state)){applyStock(layout,original);model.reform.show(original,...filas());model.security?.refresh?.(securityEdits(original))}
    clase.remove('construyendo');box.classList.remove('construyendo');ui.classList.remove('on');ui.inert=true;
    setTimeout(()=>ui.remove(),quieto?0:420);view.invalidate();
  }
  const sal=()=>cierra(false);
  signal.addEventListener('abort',sal,{once:true});
  plantas();catalogo(grupo);refresh(false);encuadra(true);tool('seat');cuadro=requestAnimationFrame(dibuja);
  return {cierra,orden,get estado(){return state}};
}
