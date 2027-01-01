import {stockItems} from './mobiliario.js';
import {tools,clean,hit,isFloor,isZone,isGate,cost,bill,preview,fitGate,fitDoor,builtPieces,placementProblem} from './reformas.js';
import {PASO} from './salas.js';
import {rad,clamp,trackInk} from './layout.js';

const euros=n=>Math.round(n).toLocaleString('es-ES',{useGrouping:'always'})+' €';
const snap=x=>Math.round(x*4)/4;
export const groups=[
  ['Distribución',['wall','window','door']],
  ['Acabados',['tile','stone','wood']],
  ['Equipamiento',['seat','banco','clock','planter']],
  ['Pantallas',['board','monitor','panel','mural','vertical']],
  ['Servicios',['dispenser','retardies','info','embarque','bin','rope','bolardo']],
  ['Accesos',['secure','check','exit']]
];
export const symbols={
  panel:'M6 2v4M18 2v4M2 6h20v11H2z M5 9.5h.01M8 9.5h.01M11 9.5h.01M14 9.5h.01M5 13.5h.01M8 13.5h.01M11 13.5h.01M14 13.5h.01M18 9v5',
  wall:'M3 16 17 2l4 4L7 20H3z M3 16l4 4M10 9l4 4',window:'M3 3h18v18H3zM10 3v18M14 3v18M3 12h18',
  door:'M4 21V3h16v18M7 21V6h10v15M13 14h2',tile:'M3 3h18v18H3zM3 12h18M12 3v18',
  stone:'M3 3h18v18H3zM3 9h18M3 15h18M9 3v6M15 9v6M9 15v6',wood:'M3 3h18v18H3zM9 3v18M15 3v18M3 14h6M9 8h6M15 17h6',
  seat:'M4 14V6q0-2 2-2h12q2 0 2 2v8M2 14h20v4H2zM5 18v3M19 18v3M12 4v10',
  planter:'M12 15V8C9 3 6 3 3 4q0 7 9 8M12 11Q12 2 21 3q0 8-9 8M5 15h14l-2 6H7z',
  board:'M2 4h20v13H2zM12 17v4M7 21h10M6 8h3M12 8h6M6 12h3M12 12h6',
  mural:'M2 5h20v12H2zM6 9h3M12 9h6M6 13h3M12 13h6',
  vertical:'M7 2h10v17H7zM5 22h14M10 6h4M10 9h4M10 12h4',
  monitor:'M7 2v4M17 2v4M2 6h20v12H2zM6 10h3M12 10h6M6 14h3M12 14h6',
  banco:'M2 12h20v3H2zM5 15v6M19 15v6M2 7h20v3H2z',
  retardies:'M5 21V3h14v18zM8 6h8v6H8zM8 16h8',
  info:'M12 3a9 9 0 1 1-.01 0M12 11v6M12 7v.5',
  embarque:'M3 11h18v10H3zM8 11V5h8v6M6 15h12',
  bolardo:'M9 21V6q0-3 3-3t3 3v15zM6 21h12M9 9h6',
  clock:'M12 3a9 9 0 1 1-.01 0M12 7v5l3 2',
  dispenser:'M5 21V3h14v18zM8 6h8v6H8zM8 15h4M15 15h1M9 18h6',
  bin:'M4 5h16M8 5V3h8v2M6 5l1 16h10l1-16M10 9v8m4-8v8',
  rope:'M4 6v14m-2 0h4M20 6v14m-2 0h4M4 7h16v3H4z',
  secure:'M12 2 3 5v6q0 7 9 11 9-4 9-11V5zM8 11l3 3 5-6',
  public:'M8 11a4 4 0 1 0-.01 0M2 21q0-7 6-7t6 7M15 4q7 4 0 8M17 15q5 1 5 6',
  check:'M2 15h20v3H2zM6 15V4h12v11M9 15V9h6v6M5 18v3M19 18v3',
  exit:'M12 3H4v18h8M8 12h14M16 6l6 6-6 6'
};
export const icon=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${symbols[k]}"/></svg>`;
export function rate(k){
  const [,,,price,,form]=tools[k];
  return euros(price)+(form==='line'?'/m':form==='area'?'/m²':'');
}
// En planta se debe poder distinguir una hilera de asientos de un panel
// o una cinta incluso sin reconocer el color de la herramienta.
function symbolInPlan(g,r,zoom){
  const {kind:k,w,d}=r;
  if(zoom*w<7||['check','exit','wall'].includes(k)||isFloor(k)||isZone(k))return;
  g.save();
  g.translate(r.x,r.z);g.rotate(-rad(r.angle||0));
  const ink='#192e36',paper='#e0eeed';
  const slab=(x,z,a,b,c=ink)=>{g.fillStyle=c;g.fillRect(x-a/2,z-b/2,a,b)};
  const spot=(x,z,a,c=ink)=>{
    g.beginPath();g.arc(x,z,a,0,Math.PI*2);g.fillStyle=c;g.fill();
  };
  const hair=Math.min(.09,Math.max(.038,1/zoom));
  if(k==='seat'){
    slab(0,-d*.38,w,.115);
    const n=Math.max(1,Math.round(w/.7));
    for(let i=1;i<n;i++)slab(w*(i/n-.5),0,hair,d);
  }else if(k==='planter'){
    for(let i=-1;i<=1;i++){
      spot(i*w*.31,0,d*.418,'#38674d');
      spot(i*w*.31-d*.074,-d*.066,d*.237,'#94c085');
    }
  }else if(k==='dispenser'){
    slab(0,-d*.102,w*.72,d*.429);
    slab(-w*.081,d*.231,w*.316,d*.057,paper);
  }else if(k==='bin')spot(0,0,d*.364);
  else if(k==='clock'){
    spot(0,0,d*.423);
    spot(0,0,d*.315,paper);
    slab(0,-d*.107,.048,d*.297);
    slab(d*.112,0,d*.272,.048);
  }else if(k==='rope'){
    const n=Math.ceil(w/2.5);
    slab(0,0,w,hair);
    for(let i=0;i<=n;i++)spot((w-d)*(i/n-.5),0,d*.394);
  }else if(k==='board'){
    slab(0,-d*.203,w*.962,d*.425);
    for(let i=0;i<5;i++)slab((i-2)*w*.19,-d*.203,w*.141,hair,paper);
  }else if(k==='window'){
    const n=Math.ceil(w/2.23);
    for(let i=0;i<=n;i++)slab(w*(i/n-.5),0,hair,Math.max(d,2/zoom));
  }else if(k==='door'){
    for(const s of [-1,1])slab(s*w*.456,0,w*.081,d*1.35);
    slab(0,0,w*.81,hair,paper);
  }
  g.restore();
}
const palette=groups.map(([name,keys])=>`<div><h4>${name}</h4>${keys.map(k=>`<button data-ed="${k}" title="${tools[k][0]}, ${rate(k)}" style="--sw:${tools[k][4]}">${icon(k)}${tools[k][0]}</button>`).join('')}</div>`).join('');
export function workbench(root,layout,initial,at,apply,signal,free=false,resume=()=>{}){
  if(root.querySelector('.refit'))return;
  const dialog=document.createElement('dialog');
  dialog.className='refit';
  dialog.innerHTML=`<header><div><small>Reforma de estación</small><strong></strong></div><select aria-label="Planta"></select>
  <div class="rw-actions"><button data-ed="undo" title="Deshacer (Ctrl Z)">↶</button><button data-ed="redo" title="Rehacer (Ctrl Y)">↷</button>
    <button data-ed="discard">Cancelar</button><button data-ed="apply">Aplicar</button></div></header>
  <aside>${palette}</aside>
  <section><canvas tabindex="0" aria-label="Plano de reforma"></canvas>
  <div class="rw-modes"><button data-ed="move">Mover</button><button data-ed="erase">Borrar</button>
  <button data-ed="rotate">Girar 90°</button><button data-ed="pan">Desplazar</button></div>
  <div class="rw-zoom"><button data-ed="fit">Centrar</button><button data-ed="less" aria-label="Alejar">−</button><button data-ed="more" aria-label="Acercar">+</button></div>
  <output></output><div class="rw-info"><i></i><b></b></div></section>
  <footer><span></span><button data-ed="reset">Restaurar planta</button><strong></strong></footer>`;
  root.appendChild(dialog);
  const $=s=>dialog.querySelector(s),c=$('canvas'),ctx=c.getContext('2d'),sel=$('select'),note=$('output');
  $('header strong').textContent=layout.name;
  for(const l of [...layout.levels].reverse())sel.add(new Option(l.id+'  '+l.name,l.id));
  const original=clean(layout,initial),past=[],future=[];
  let stock=[],state=original,l=layout.byId.get(at)||layout.byId.get(layout.main.level),plan,layer;
  let mode='wall',angle=0,ghost=null,drag=null,ox=0,oz=0,zoom=4,w=1,h=1,id=0,focus=null;
  sel.value=l.id;
  const refresh=()=>{
    stock=stockItems(layout,l,state);
    plan=preview(layout,state);layer=plan.level(l.id);
    const total=bill(original,state);
    $('footer strong').textContent=free?'Ensayo, '+euros(total):euros(total);
    $('footer span').textContent=plan.warnings[0]||'Verde, zona segura. Gris, acceso público';
    $('footer span').title=plan.warnings.join('\n');
    $('[data-ed=undo]').disabled=!past.length;
    $('[data-ed=redo]').disabled=!future.length;
    $('[data-ed=apply]').disabled=JSON.stringify(original)===JSON.stringify(state);
    paint();
  };
  function change(next){
    const checked=clean(layout,next);
    if(JSON.stringify(state)===JSON.stringify(checked))return;
    if(past.length>48)past.shift();
    past.push(state);state=checked;future.length=0;refresh();
  }
  function metrics(){
    w=c.clientWidth;h=c.clientHeight;
    const dpr=Math.min(devicePixelRatio||1,2);
    c.width=Math.floor(w*dpr);c.height=Math.floor(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  const visible=(r)=>r.level===l.id;
  function fit(all=false){
    const a=all?l.bounds:[...l.halls].sort((a,b)=>b.w*b.d-a.w*a.d)[0]||l.bounds;
    ox=a.x;oz=a.z;
    zoom=clamp(Math.min((w-48)/a.w,(h-133)/a.d),.25,28);
  }
  function magnify(x,z,factor){
    const old=zoom;zoom=clamp(zoom*factor,.23,90);
    ox+=(x-w/2)*(1/old-1/zoom);oz+=(z-h/2)*(1/old-1/zoom);
    paint();
  }
  function problem(r,skip=drag?.piece?.id){
    if(!r)return '';
    if(!hit(layout.bounds,r,10))return 'Coloca la pieza dentro de la estación.';
    return placementProblem(l,r,[...state.items,...stock,...layer.gates],skip);
  }
  function paint(){
    if(!layer||!w||!h)return;
    const g=ctx;
    g.fillStyle='#13242d';g.fillRect(0,0,w,h);
    g.save();g.translate(w/2-ox*zoom,h/2-oz*zoom);g.scale(zoom,zoom);
    function line(x,z,X,Z,color,width=1){
      g.strokeStyle=color;g.lineWidth=width/zoom;g.beginPath();g.moveTo(x,z);g.lineTo(X,Z);g.stroke();
    }
    function box(r,color,edge,opacity=1){
      g.save();g.translate(r.x,r.z);g.rotate(-rad(r.angle||0));g.globalAlpha=opacity;
      if(color){g.fillStyle=color;g.fillRect(-r.w/2,-r.d/2,r.w,r.d)}
      if(edge){g.lineWidth=1.2/zoom;g.strokeStyle=edge;g.strokeRect(-r.w/2,-r.d/2,r.w,r.d)}
      g.restore();
    }
    for(const t of l.tracks)for(const d of [-.8,.8])line(t.x+d,t.z0,t.x+d,t.z1,trackInk(t),1.6);
    for(const r of [...l.halls,...l.platforms,...(l.aprons||[])])box(r,'#364952','#81949a');
    for(const r of state.items.filter(visible))if(isFloor(r.kind))box(r,tools[r.kind][4],'#bbb9ad',.76);
    const step=zoom>=34?.5:zoom>=11?1:zoom>=3?5:10;
    for(let i=Math.floor((ox-w/2/zoom)/step);i*step<ox+w/2/zoom;i++)line(i*step,oz-h/zoom,i*step,oz+h/zoom,'#c7e5ef18');
    for(let i=Math.floor((oz-h/2/zoom)/step);i*step<oz+h/2/zoom;i++)line(ox-w/zoom,i*step,ox+w/zoom,i*step,'#c7e5ef18');
    // Los distritos de origen pueden extenderse más allá del andén.
    // La frontera se calcula libremente, pero solo se colorea el piso útil.
    g.save();g.beginPath();
    for(const r of [...l.halls,...l.platforms,...(l.aprons||[])]){
      g.save();g.translate(r.x,r.z);g.rotate(-rad(r.angle||0));
      g.rect(-r.w/2,-r.d/2,r.w,r.d);g.restore();
    }
    g.clip();
    for(const z of layer.zones){
      const c=z.secure===false?'#364952':'#269678',o=z.secure===false?.96:.44;if(!z.celdas){box(z,c,null,o);continue}
      g.globalAlpha=o;g.fillStyle=c;for(let i=0;i<z.celdas.length;i+=4)g.fillRect(z.celdas[i]*PASO,z.celdas[i+1]*PASO,z.celdas[i+2]*PASO,z.celdas[i+3]*PASO);g.globalAlpha=1;
    }
    g.restore();
    for(const e of layer.borders)line(e.a.x,e.a.z,e.b.x,e.b.z,'#79efd1',2);
    for(const f of l.features){
      if(['check','gate'].includes(f.kind))continue;
      box(f,'#263941','#627378',.74);
      if(f.to&&f.w*zoom>18){
        g.fillStyle='#d9e2dd';g.font=`${10/zoom}px system-ui`;g.textAlign='center';g.fillText(f.to,f.x,f.z+3/zoom);
      }
    }
    for(const r of l.halls){
      if(r.w*zoom<96||r.d*zoom<35)continue;
      g.fillStyle='#d7e5e3bf';g.textAlign='center';g.font=`600 ${11/zoom}px system-ui`;
      g.fillText(r.name,r.x,r.z-r.d*.5+17/zoom,r.w*.94);
    }
    const reason=problem(ghost);
    function piece(r){
      const k=r.kind;
      if(!tools[k])return;
      const col=r.active===false||(r===ghost&&reason)?'#f58777':tools[k][4];
      box(r,col,r===ghost?'#fff':r.id===focus?'#ffcd70':col,r===ghost?.7:.97);
      symbolInPlan(g,r,zoom);
      if(isGate(k)){
        const a=rad(r.angle),s=Math.sin(a),c=Math.cos(a);
        const point=(u,v)=>[r.x+u*c+v*s,r.z-u*s+v*c];
        for(const [u,v] of [[0,-1.2],[-.65,.32],[.65,.32]])line(...point(u,v),...point(0,1.08),'#12222d',2);
      }
    }
    for(const r of stock)if(r.id!==drag?.piece?.id)piece(r);
    for(const r of builtPieces(state.items.filter(visible)))if(!isZone(r.kind)&&!isFloor(r.kind)&&!isGate(r.kind)&&r.id!==ghost?.id)piece(r);
    for(const q of layer.gates)if(q.id!==ghost?.id)piece(q);
    if(ghost)piece(ghost);
    const selected=state.items.find(i=>i.id===focus)||stock.find(i=>i.id===focus);
    if(selected&&visible(selected))box(selected,null,'#fff');
    g.restore();
    const scale=[.25,.5,1,2,5,10,20,50,100,200,500].find(k=>zoom*k>=52)||500;
    $('.rw-info i').style.width=scale*zoom+'px';$('.rw-info b').textContent=scale.toLocaleString('es-ES')+' m';
    if(ghost)note.textContent=reason||tools[ghost.kind][0]+', '+ghost.w.toFixed(2)+' × '+ghost.d.toFixed(2)+' m, '+euros(cost(ghost));
  }
  const hint=()=>(tools[mode]?rate(mode)+'. ':'')+tip();
  const tip=()=>mode==='move'?'Arrastra una pieza. Usa Girar para rotar la selección.':mode==='erase'?'Pulsa una pieza, acabado o puesto para retirarlo.':mode==='pan'?'Arrastra el plano. Amplía con dos dedos, la rueda o los botones.':
    mode==='door'?'Coloca el paso sobre el tabique. En un límite seguro se necesita un control o una salida.':isGate(mode)?'Sitúa el paso sobre el borde verde. La flecha indica el sentido de paso.':
    isZone(mode)?'Arrastra para pintar. Puedes dejar la zona abierta.':
    tools[mode]?.[5]==='area'?'Arrastra para cubrir una superficie.':tools[mode]?.[5]==='line'?'Traza de extremo a extremo. Mayús libera el ángulo.':
    'Pulsa para colocar. Gira con R. Arrastra con el botón derecho para desplazar.';
  function tool(k){
    mode=k;ghost=drag=focus=null;note.textContent=hint();
    for(const b of dialog.querySelectorAll('button[data-ed]'))b.classList.toggle('chosen',b.dataset.ed===k);
    c.style.cursor=mode==='pan'?'grab':mode==='move'?'move':'crosshair';
    paint();
  }
  function point(e){
    const r=c.getBoundingClientRect(),u=e.clientX-r.left,v=e.clientY-r.top;
    return {x:snap(ox+(u-w/2)/zoom),z:snap(oz+(v-h/2)/zoom),u,v};
  }
  function find(p){
    const items=state.items.filter(visible).reverse(),pick=r=>hit(r,p,Math.min(.85,5/zoom));
    return items.find(r=>r.kind==='door'&&pick(r))||items.find(r=>!isFloor(r.kind)&&!isZone(r.kind)&&pick(r))||
      layer.gates.find(g=>g.original&&pick(g))||stock.find(pick)||items.find(pick);
  }
  function position(p,loose=false){
    const src=drag?.piece,k=src?.kind||mode;
    if(!tools[k])return null;
    const [,w,d,,,form]=tools[k],start=drag?.start||p;
    const r={kind:k,w,d,angle,level:l.id,...src,id:src&&!src.original?src.id:'i'+Date.now().toString(36)+(++id),
      x:p.x+(src?src.x-start.x:0),z:p.z+(src?src.z-start.z:0)};
    if(!src&&form){
      const dx=p.x-start.x,dz=p.z-start.z,n=Math.hypot(dx,dz);
      if(n>.4&&form==='line'){
        const yaw=-Math.atan2(dz,dx),a=loose?yaw:Math.round(yaw*12/Math.PI)*Math.PI/12;
        r.w=Math.min(n,180);r.angle=a*180/Math.PI;r.x=start.x+.5*r.w*Math.cos(a);r.z=start.z-.5*r.w*Math.sin(a);
      }else if(n>.4){
        r.w=clamp(Math.abs(dx),.5,180);r.d=clamp(Math.abs(dz),.5,180);
        r.x=start.x+Math.sign(dx)*r.w/2;r.z=start.z+Math.sign(dz)*r.d/2;r.angle=0;
      }
    }
    return isGate(k)?fitGate(r,layer.borders,layer.canPlace):k==='door'?fitDoor(r,state.items):r;
  }
  function remove(r){
    if(!r)return;
    change(r.original?{...state,removed:[...state.removed,r.id]}:{...state,items:state.items.filter(q=>q.id!==r.id)});
  }
  // Con dos dedos se navega siempre. La primera pulsación no debe
  // colocar ni borrar mobiliario por el camino al empezar el gesto.
  const fingers=new Map();
  let gesture=null;
  function touchFrame(){
    const [a,b]=fingers.values(),u=(a.u+b.u)/2,v=(a.v+b.v)/2;
    return {u,v,gap:Math.max(4,Math.hypot(a.u-b.u,a.v-b.v))};
  }
  function stopTouch(e){
    fingers.delete(e.pointerId);
    if(!gesture)return false;
    if(fingers.size<2)gesture=fingers.size?{done:true}:null;
    note.textContent=hint();
    return true;
  }
  c.oncontextmenu=e=>e.preventDefault();
  c.onpointerdown=e=>{
    const p=point(e),pan=e.button!==0||mode==='pan';
    if(e.pointerType==='touch'){
      c.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId,p);
      if(fingers.size>=2){
        if(fingers.size===2)gesture={...touchFrame(),ox,oz,zoom};
        drag=ghost=null;note.textContent='Pellizca para ampliar o arrastra con dos dedos.';paint();
        return;
      }
    }
    if(drag||gesture)return;
    const piece=!pan&&mode==='move'?find(p):null;
    focus=piece?.id;
    drag={start:p,pan:pan||mode==='move'&&!piece,ox,oz,piece,id:e.pointerId,erase:!pan&&mode==='erase'};
    c.setPointerCapture(e.pointerId);
    ghost=drag.pan?null:position(p,e.shiftKey);paint();
  };
  c.onpointermove=e=>{
    if(drag&&drag.id!==e.pointerId)return;
    const p=point(e);
    if(fingers.has(e.pointerId))fingers.set(e.pointerId,p);
    if(gesture){
      if(gesture.done||fingers.size<2)return;
      const frame=touchFrame();
      zoom=clamp(gesture.zoom*frame.gap/gesture.gap,.23,90);
      ox=gesture.ox+(gesture.u-w/2)/gesture.zoom-(frame.u-w/2)/zoom;
      oz=gesture.oz+(gesture.v-h/2)/gesture.zoom-(frame.v-h/2)/zoom;
      paint();return;
    }
    if(drag?.pan){ox=drag.ox-(p.u-drag.start.u)/zoom;oz=drag.oz-(p.v-drag.start.v)/zoom}
    else ghost=position(p,e.shiftKey);
    paint();
  };
  c.onpointerup=e=>{
    if(stopTouch(e)||drag?.id!==e.pointerId)return;
    const p=point(e),{piece,start,pan}=drag;
    if(drag.erase){
      drag=ghost=null;
      if(Math.hypot(start.u-p.u,start.v-p.v)<12)remove(find(start));
      return;
    }
    const r=pan?null:position(p,e.shiftKey);
    drag=ghost=null;note.textContent=hint();
    if(r&&(!piece||Math.hypot(start.u-p.u,start.v-p.v)>2)){
      const reason=problem(r,piece?.id);
      if(reason){note.textContent=reason;paint();return}
      if(state.items.length>=320&&(!piece||piece.original)){note.textContent='Has alcanzado el límite de 320 piezas.';paint();return}
      const next={...state,items:state.items.filter(q=>q.id!==piece?.id).concat(r),removed:piece?.original?[...state.removed,piece.id]:state.removed};
      focus=r.id;change(next);
      if(isGate(r.kind)){
        const gate=layer.gates.find(g=>g.id===r.id);
        note.textContent=gate?.active?'Paso operativo, sentido marcado en el plano':gate?.reason||'Ajusta la posición sobre el borde.';
      }
    }
    paint();
  };
  c.onpointerleave=()=>{if(!drag){ghost=null;note.textContent=hint();paint()}};
  c.onpointercancel=c.onlostpointercapture=e=>{
    if(stopTouch(e)||drag?.id!==e.pointerId)return;
    drag=ghost=null;note.textContent=hint();paint();
  };
  c.onwheel=e=>{e.preventDefault();const p=point(e);magnify(p.u,p.v,Math.exp(-clamp(e.deltaY,-200,200)*.0028))};
  sel.onchange=()=>{l=layout.byId.get(sel.value);fit();tool(mode);refresh()};
  function close(){if(!dialog.isConnected)return;dialog.close();dialog.remove();observer.disconnect();signal.removeEventListener("abort",close);resume()}
  async function action(k){
    if(tools[k]||['move','erase','pan'].includes(k))return tool(k);
    if(k==='discard')return close();
    if(k==='fit'){fit(true);paint();return}
    if(k==='more'||k==='less')return magnify(w/2,h/2,k==='more'?1.5:1/1.5);
    ghost=drag=null;
    if(k==='rotate'){
      angle=(angle+90)%360;
      const fixed=mode==='move'&&stock.find(q=>q.id===focus);
      const selected=fixed||mode==='move'&&state.items.find(i=>i.id===focus&&visible(i));
      if(selected){
        const reason=problem({...selected,angle:(selected.angle+90)%360});
        if(reason){note.textContent=reason;paint();return}
      }
      if(fixed){
        if(state.items.length>=320){note.textContent='Has alcanzado el límite de 320 piezas.';return}
        const id='s'+Date.now().toString(36);
        change({...state,items:[...state.items,{...fixed,id,angle:(fixed.angle+90)%360}],removed:[...state.removed,fixed.id]});
        focus=id;
      }else if(selected)change({...state,items:state.items.map(i=>i.id===focus?{...i,angle:(i.angle+90)%360}:i)});
      else note.textContent='Orientación '+angle+'°';
    }
    if(k==='reset')change({suelos:(state.suelos||[]).filter(q=>!visible(q)),items:state.items.filter(q=>!visible(q)),removed:state.removed.filter(s=>s.split(':')[1]!==l.id)});
    if(k==='undo'&&past.length){future.push(state);state=past.pop();refresh()}
    if(k==='redo'&&future.length){past.push(state);state=future.pop();refresh()}
    if(k==='apply'){
      dialog.inert=true;
      try{await apply(state,bill(original,state),l);close()}
      catch(e){dialog.inert=false;note.textContent=e.message}
    }
    paint();
  }
  dialog.onclick=e=>{e.stopPropagation();const k=e.target.closest('button')?.dataset.ed;if(k)action(k)};
  dialog.onkeydown=e=>{
    e.stopPropagation();
    if(e.key==='Escape'){e.preventDefault();close()}
    else if((e.ctrlKey||e.metaKey)&&/^[zy]$/i.test(e.key)){e.preventDefault();action(e.code==='KeyZ'&&!e.shiftKey?'undo':'redo')}
    else if(e.code==='KeyR')action('rotate');
    else if(e.key==='Delete')remove(state.items.find(q=>q.id===focus&&visible(q))||stock.find(q=>q.id===focus)||layer.gates.find(q=>q.original&&q.id===focus));
  };
  dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
  signal.addEventListener('abort',close,{once:true});
  const observer=new ResizeObserver(()=>{metrics();paint()});
  dialog.showModal();metrics();fit();refresh();tool(mode);observer.observe(c);c.focus();
}
