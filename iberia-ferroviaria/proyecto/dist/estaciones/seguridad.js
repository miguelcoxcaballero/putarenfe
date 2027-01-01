// Access rules for the game. The editor, the first person camera, pedestrian
// guides and the simulated passengers all read this same plan. No DOM or GPU
// state, so a proposed edit can be tested before it replaces the live model.
import {rad} from './layout.js';
import {initialDistricts,MODULE_WIDTH,forward} from './recintos.js';
import {Mancha} from './salas.js';

const plans=new WeakMap(),original=new WeakMap();
const walls=new Set(['wall','glass','window','partition']);
const EPS=1e-7;
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
const valid=r=>finite(r)&&Number.isFinite(r.w)&&Number.isFinite(r.d)&&r.w>0&&r.d>0;
const heading=angle=>((angle+180)%360+360)%360-180;
const byT=(a,b)=>a-b;
const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
const same=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.z-b.z)<EPS;
const onFloor=(floors,x,z)=>floors.some(r=>inside(r,x,z,EPS));
const contact=.45;
export const gateLane=g=>g.kind==='check'?-.87:0;
export const gatePoint=(g,distance=0,offset=0)=>forward(g,gateLane(g)+offset,distance);

function box(r){
  const angle=Number.isFinite(r.angle)?heading(r.angle):0;
  const c=Math.cos(rad(angle)),s=Math.sin(rad(angle));
  const w=r.w*.5,d=r.d*.5;
  return {...r,angle,c,s,dx:Math.abs(c)*w+Math.abs(s)*d,dz:Math.abs(c)*d+Math.abs(s)*w};
}
function inside(r,x,z,pad=0){
  const u=x-r.x,v=z-r.z;
  return Math.abs(u)<=r.dx+pad*1.415&&Math.abs(v)<=r.dz+pad*1.415&&
    Math.abs(u*r.c-v*r.s)<=r.w*.5+pad&&Math.abs(u*r.s+v*r.c)<=r.d*.5+pad;
}

// Liang–Barsky in local coordinates. Intersect the actual segment rather than
// sampling at a spacing that can miss a glass panel, a thin repaint or a corner.
function interval(r,a,b,pad=0){
  const x=a.x-r.x,z=a.z-r.z,dx=b.x-a.x,dz=b.z-a.z;
  if(Math.abs(x+dx*.5)>r.dx+Math.abs(dx)*.5+pad*1.415+EPS||
    Math.abs(z+dz*.5)>r.dz+Math.abs(dz)*.5+pad*1.415+EPS)return null;
  let lo=0,hi=1;
  for(let i=0;i<2;i++){
    const p=i?x*r.s+z*r.c:x*r.c-z*r.s;
    const d=i?dx*r.s+dz*r.c:dx*r.c-dz*r.s;
    const radius=(i?r.d:r.w)*.5+pad;
    if(Math.abs(d)<1e-10){
      if(Math.abs(p)>radius+EPS)return null;
    }else{
      const u=(-radius-p)/d,v=(radius-p)/d;
      lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));
      if(lo>hi+EPS)return null;
    }
  }
  return [lo,hi];
}

// Una zona es un rectángulo o una mancha de celdas: la sala entera que se llenó de un toque.
const manchas=new WeakMap();
function zona(z){
  if(!z.celdas)return box(z);
  let m=manchas.get(z.celdas);if(!m)manchas.set(z.celdas,m=new Mancha(z));
  return {...box({...z,x:m.x,z:m.z,w:m.w,d:m.d,angle:0}),m};
}
const cubre=(r,x,z,pad=0)=>r.m?r.m.dentro(x,z):inside(r,x,z,pad);
const corta=(r,a,b)=>r.m?r.m.cortes(a,b):interval(r,a,b);

function overlaps(a,b){
  const c=Math.abs(a.c*b.c+a.s*b.s),s=Math.abs(a.c*b.s-a.s*b.c);
  const x=b.x-a.x,z=b.z-a.z;
  const separate=(p,q)=>Math.abs(x*p.c-z*p.s)*2>=p.w+c*q.w+s*q.d-1e-5||
    Math.abs(x*p.s+z*p.c)*2>=p.d+s*q.w+c*q.d-1e-5;
  return !separate(a,b)&&!separate(b,a);
}

function pieces(list){
  const cuts=list.sort(byT),result=[0];
  for(const t of cuts)if(t>result.at(-1)+1e-9&&t<1-1e-9)result.push(t);
  result.push(1);
  return result;
}

function classify(zones){
  // The paint stack is ordered. Erasing a stripe is just another stroke,
  // including when it cuts through a factory district or overlaps several.
  return (x,z)=>{
    for(let i=zones.length-1;i>=0;i--)if(cubre(zones[i],x,z))return zones[i].secure!==false;
    return false;
  };
}

function perimeters(level,zones,floors,secure,gates,solids){
  const borders=[],partitions=solids.filter(r=>walls.has(r.kind));
  const openings=gates.filter(g=>g.active);
  const cutters=[...zones,...floors,...partitions,...openings];
  function edge(a,b,angle,index,cerrado=false){
    const cuts=[];
    for(const r of cutters){
      const cut=corta(r,a,b);
      if(cut)cuts.push(...cut);
    }
    const ordered=pieces(cuts);
    let previous;
    for(let i=1;i<ordered.length;i++){
      const lo=ordered[i-1],hi=ordered[i],p=lerp(a,b,(lo+hi)*.5);
      if(!onFloor(floors,p.x,p.z))continue;
      // The top stroke owns collinear sides. Avoid doubled glass at seams.
      let hidden=false;
      for(let j=index+1;j<zones.length;j++)if(cubre(zones[j],p.x,p.z,EPS)){hidden=true;break}
      if(hidden)continue;
      const dx=.0001*Math.sin(rad(angle)),dz=.0001*Math.cos(rad(angle));
      const behind=secure(p.x-dx,p.z-dz),ahead=secure(p.x+dx,p.z+dz);
      if(behind===ahead)continue;
      const g=openings.find(g=>inside(g,p.x,p.z,EPS)&&
        Math.abs((p.x-g.x)*g.s+(p.z-g.z)*g.c)<=contact+EPS);
      const wall=partitions.some(r=>inside(r,p.x,p.z,.001));
      const kind=wall?'wall':g?.kind||(cerrado?'wall':'glass'),id=g?.id;
      const start=lerp(a,b,lo),end=lerp(a,b,hi);
      const normal=heading(angle+(ahead?0:180));
      if(previous&&previous.kind===kind&&previous.id===id&&previous.angle===normal&&same(previous.b,start)){
        previous.b=end;
      }else{
        previous={level,kind,id,angle:normal,a:start,b:end};
        borders.push(previous);
      }
    }
  }
  zones.forEach((r,i)=>{
    if(r.m){for(const t of r.m.tramos)edge(t.a,t.b,t.angle,i,!t.abierto);return}
    const u=r.w*.5,v=r.d*.5;
    const a=forward(r,-u,-v),b=forward(r,u,-v),c=forward(r,u,v),d=forward(r,-u,v);
    edge(a,b,r.angle,i);edge(b,c,r.angle+90,i);
    edge(c,d,r.angle+180,i);edge(d,a,r.angle-90,i);
  });
  return borders;
}

function reason(g,floors,secure,solids,occupied){
  const exit=g.kind==='exit';
  for(const x of [-.29,0,.29]){
    const a=gatePoint(g,-contact-.001,x),b=gatePoint(g,contact+.001,x);
    if(!onFloor(floors,a.x,a.z)||!onFloor(floors,b.x,b.z))return 'fuera del suelo';
    if(secure(a.x,a.z)!==exit||secure(b.x,b.z)===exit)return 'fuera del límite o al revés';
  }
  if(occupied.some(other=>overlaps(g,other)))return 'coincide con otro paso';
  const a=gatePoint(g,-g.d*.5-.25),b=gatePoint(g,g.d*.5+.25);
  if(solids.some(s=>interval(s,a,b,.26)))return 'paso ocupado';
  return '';
}

// One-way permission exists only in the pedestrian lane. The scanner belt,
// control desk, side panes and centre islands remain physical obstacles.
function fittings(g){
  const part=(x,z,w,d)=>box({...forward(g,x,z),angle:g.angle,w,d,kind:'equipment'});
  if(g.kind==='check')return [part(.51,0,1.88,4.6),part(-1.55,0,.08,3.8)];
  return [-1,1].map(side=>part(1.38*side,0,.45,1.03));
}

function matching(gates,p,dx,dz,fromSecure){
  for(const g of gates){
    if(!g.active||fromSecure!==(g.kind==='exit')||dx*g.s+dz*g.c<=0)continue;
    const x=p.x-g.x,z=p.z-g.z;
    if(Math.abs(x*g.s+z*g.c)>contact+EPS)continue;
    if(Math.abs(x*g.c-z*g.s-gateLane(g))<=(fromSecure?.98:.465)+EPS)return g;
  }
  return null;
}

function onLevel(l,base,edits,removed){
  const id=l.id;
  const here=f=>String(f.level)===id;
  const list=k=>(Array.isArray(edits[k])?edits[k]:[]).filter(f=>f&&here(f));
  const zones=[...base.zones.filter(here),...list('zones')].filter(valid).map(zona);
  const solids=list('solids').filter(valid).map(box);
  const secure=classify(zones);
  const floors=[...l.halls.filter(h=>h.style!=='sants-hotel'),...l.platforms,...l.aprons||[]].map(box);
  const additions=kind=>list(kind+'s').filter(finite).map((g,i)=>({...g,kind,original:false,id:g.id??kind+':'+id+':new'+i}));
  const gates=[...base.gates.filter(g=>here(g)&&!removed.has(g.id)),...additions('check'),...additions('exit')]
    .map(g=>box({...g,level:id,w:MODULE_WIDTH,d:g.kind==='check'?5:1}));
  const occupied=[],warnings=[];
  for(const g of gates){
    g.reason=reason(g,floors,secure,solids,occupied);
    g.active=!g.reason;
    if(g.active)occupied.push(g);
    else warnings.push((g.kind==='check'?'Control':'Salida')+' sin servicio: '+g.reason);
  }
  const checks=gates.filter(g=>g.kind==='check'),exits=gates.filter(g=>g.kind==='exit');
  const borders=perimeters(id,zones,floors,secure,gates,solids);
  const glass=borders.filter(e=>e.kind==='glass').map(({a,b,angle})=>
    box({...lerp(a,b,.5),angle,w:Math.hypot(a.x-b.x,a.z-b.z),d:.073,kind:'boundary'}));
  const fixtures=[...solids,...glass,...gates.flatMap(fittings)];
  function blocked(x,z,pad=.16){
    for(const r of fixtures)if(inside(r,x,z,pad))return true;
    return false;
  }
  // Inspect *every* change of district along a segment, including a trip
  // with both endpoints public that crosses a restricted painted island.
  function crosses(a,b,observer){
    if(!zones.length)return true;
    const cuts=[];
    for(const r of zones){
      const cut=corta(r,a,b);
      if(cut)cuts.push(...cut);
    }
    if(!cuts.length)return true;
    const order=pieces(cuts);
    let from=secure(a.x,a.z);
    const dx=b.x-a.x,dz=b.z-a.z;
    for(let i=1;i<=order.length;i++){
      const u=order[i-1],v=order[i]??1;
      const mid=(u+v)*.5;
      const to=secure(a.x+dx*mid,a.z+dz*mid);
      if(to!==from){
        const p=lerp(a,b,u);
        const gate=matching(gates,p,dx,dz,from);
        if(!gate)return false;
        observer?.(gate,p);
        from=to;
      }
    }
    return true;
  }
  function canMove(a,b,pad=.16,observer){
    if(!finite(a)||!finite(b))return false;
    for(const r of fixtures)if(interval(r,a,b,pad))return false;
    return crosses(a,b,observer);
  }
  const canPlace=g=>!reason(box(g),floors,secure,solids,occupied.filter(q=>q.id!==g.id));
  return {id,zones,solids,checks,exits,gates,borders,warnings,secure,blocked,canMove,crosses,canPlace,
    onFloor:(x,z)=>onFloor(floors,x,z)};
}

export function previewSecurity(layout,edits={}){
  if(!original.has(layout))original.set(layout,initialDistricts(layout));
  const base=original.get(layout),removed=new Set(edits?.removed||[]);
  const levels=layout.levels.map(l=>onLevel(l,base,edits||{},removed));
  const byId=new Map(levels.map(l=>[l.id,l]));
  const level=l=>byId.get(l?.id??l);
  for(const l of levels){
    if(!l.borders.length||l.gates.some(g=>g.active))continue;
    const link=layout.features.some(f=>f.to&&(f.level===l.id||f.to===l.id)&&
      level(f.level)?.secure(f.x,f.z)&&level(f.to)?.secure(f.x,f.z));
    if(!link)l.warnings.push('Zona sin paso en esta planta');
  }
  const warnings=levels.flatMap(l=>l.warnings.map(w=>l.id+': '+w));
  if(levels.some(l=>l.borders.length)){
    if(!levels.some(l=>l.checks.some(g=>g.active)))warnings.push('Sin entrada de equipajes operativa');
    if(!levels.some(l=>l.exits.some(g=>g.active)))warnings.push('Sin puerta de salida operativa');
  }
  function linked(from,a,to,b){
    const lo=level(from),hi=level(to);
    if(!lo||!hi||!finite(a)||!finite(b))return false;
    if(lo===hi)return lo.canMove(a,b);
    // Stairs and lifts can carry a screened traveller to another screened
    // floor. Changing the active floor must never itself grant permission.
    return lo.secure(a.x,a.z)===hi.secure(b.x,b.z);
  }
  return {levels,level,warnings,linked};
}

export function configureSecurity(layout,edits={}){
  const plan=previewSecurity(layout,edits);
  plans.set(layout,plan);
  return plan;
}

export function securityPlan(layout){
  return plans.get(layout)||configureSecurity(layout);
}
