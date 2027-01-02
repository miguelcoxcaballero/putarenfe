// A floor-by-floor diagram for the game. It follows public passenger
// spaces in the plan, not actual access rules or accessibility guarantees.
// The first-person controller separately checks walls and furniture.
import {rad,clamp,liftDoor,animationTrack,servesPassengers} from './layout.js';
import {push,pop} from './walking.js';
import {gatePoint,securityPlan} from './seguridad.js';

const cache=new WeakMap();
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const offset=(f,d)=>({x:f.x+d*Math.sin(rad(f.angle)),z:f.z+d*Math.cos(rad(f.angle))});
const lifts=new Set(['lift','stairs','escalator']);
const symbol={lift:'Ascensor',stairs:'Escalera',escalator:'Escalera mecánica'};
const around=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,-1],[-1,1],[1,-1]];
const horizontal=(a,b)=>a.level===b.level;
const pointName=label=>String(label||'Acceso').replace(/\s+/g,' ').trim();

function grid(layout){
  const plan=securityPlan(layout);
  if(cache.has(plan))return cache.get(plan);
  const {bounds,levels}=layout;
  const pitch=clamp(Math.sqrt(bounds.w*bounds.d*levels.length/287000),.89,2.1);
  const cols=Math.ceil(bounds.w/pitch)+10,rows=Math.ceil(bounds.d/pitch)+10;
  const count=cols*rows,left=bounds.left-4*pitch,top=bounds.near-4*pitch;
  const extent=new Uint8Array(count*levels.length);
  const layer=new Map(levels.map((l,i)=>[l.id,count*i]));
  const point=index=>({
    x:left+index%cols*pitch,z:top+Math.floor(index%count/cols)*pitch,
    level:levels[Math.floor(index/count)].id
  });
  const index=(x,z,l)=>layer.get(l)+Math.round((z-top)/pitch)*cols+Math.round((x-left)/pitch);
  function fill(r,value,pad=0,l=r.level){
    const w=r.w*.5+pad,d=r.d*.5+pad;
    if(w<.01||d<.01||!layer.has(l))return;
    const a=rad(r.angle||0),c=Math.cos(a),s=Math.sin(a);
    const dx=Math.abs(c)*w+Math.abs(s)*d,dz=Math.abs(c)*d+Math.abs(s)*w;
    const x0=Math.max(1,Math.floor((r.x-left-dx)/pitch)),x1=Math.min(cols-2,Math.ceil((r.x-left+dx)/pitch));
    const z0=Math.max(1,Math.floor((r.z-top-dz)/pitch)),z1=Math.min(rows-2,Math.ceil((r.z-top+dz)/pitch));
    for(let j=z0;j<=z1;j++){
      const z=top+j*pitch-r.z;
      let id=layer.get(l)+j*cols+x0;
      for(let i=x0;i<=x1;i++,id++){
        const x=left+i*pitch-r.x;
        if(Math.abs(x*c-z*s)<=w&&Math.abs(z*c+x*s)<=d)extent[id]=value;
      }
    }
  }
  for(const l of levels){
    for(const h of l.halls)if(h.style!=='sants-hotel')fill(h,1,.26);
    for(const a of l.aprons||[])fill(a,1,.26);
    for(const p of l.platforms)fill(p,1,.09);
    for(const t of l.tracks)fill({x:t.x,z:(t.z0+t.z1)*.5,w:3.26,d:t.z1-t.z0,level:l.id},0);
    for(const f of l.features){
      if(['wc','retail','cafe','info','ticket'].includes(f.kind))fill(f,0,-.17);
      if(f.to&&lifts.has(f.kind)){
        for(const target of [f.level,f.to])fill(f,0,-.21,target);
      }
    }
  }
  // Only test expensive segment intersections near a boundary or a solid.
  // Narrow check lanes get their own directed edges below, independent of
  // grid spacing. A two-metre grid would otherwise miss them altogether.
  const relevant=new Uint8Array(extent.length);
  const sector=i=>plan.levels[Math.floor(i/count)];
  for(const l of plan.levels){
    const touch=r=>{
      const dx=Math.abs(r.w)+Math.abs(r.d);
      const x0=Math.max(0,Math.floor((r.x-left-dx*.5)/pitch)-2),x1=Math.min(cols-1,Math.ceil((r.x-left+dx*.5)/pitch)+2);
      const z0=Math.max(0,Math.floor((r.z-top-dx*.5)/pitch)-2),z1=Math.min(rows-1,Math.ceil((r.z-top+dx*.5)/pitch)+2);
      for(let j=z0;j<=z1;j++){
        const k=layer.get(l.id)+j*cols;
        relevant.fill(1,k+x0,k+x1+1);
      }
    };
    for(const s of l.solids)touch(s);
    for(const g of l.gates)touch(g);
    for(const {a,b} of l.borders){
      const n=Math.max(1,Math.ceil(distance(a,b)/9));
      for(let i=0;i<n;i++)touch({x:a.x+(b.x-a.x)*(i+.5)/n,z:a.z+(b.z-a.z)*(i+.5)/n,w:9,d:0});
    }
  }
  for(let i=0;i<extent.length;i++)if(relevant[i]&&extent[i]){
    const p=point(i);
    if(sector(i).blocked(p.x,p.z,.12))extent[i]=0;
  }
  function nearest(q,l,max,through=false){
    const n=index(q.x,q.z,l),base=layer.get(l);
    if(!Number.isFinite(n))return -1;
    let best=-1,score=max+.001;
    const span=Math.ceil(max/pitch);
    for(let j=-span;j<=span;j++)for(let i=-span;i<=span;i++){
      const k=n+i+j*cols;
      if(k<base||k>=base+count||!extent[k])continue;
      const p=point(k),d=distance(q,p);
      if(d>=score)continue;
      const s=sector(k);
      if(s.secure(q.x,q.z)!==s.secure(p.x,p.z)||through&&!s.canMove(q,p,.1))continue;
      if(d<score){score=d;best=k}
    }
    return best;
  }
  const links=new Map();
  for(const f of layout.features){
    if(!f.to||!lifts.has(f.kind)||!layer.has(f.to))continue;
    const lift=f.kind==='lift',out=lift?liftDoor(f):-1;
    const a=nearest(offset(f,out*(f.d*.5+.7)),f.level,4.2);
    const b=nearest(offset(f,(lift?out:1)*(f.d*.5+.7)),f.to,4.2);
    if(a<0||b<0||!plan.linked(f.level,point(a),f.to,point(b)))continue;
    const rise=Math.abs(layout.byId.get(f.level).y-layout.byId.get(f.to).y);
    const length=Math.hypot(lift?0:f.d,rise);
    for(const [from,to] of [[a,b],[b,a]]){
      const row=links.get(from)||[];
      row.push({to,feature:f,length,penalty:lift?9:2});
      links.set(from,row);
    }
  }
  for(const l of plan.levels)for(const f of l.gates){
    if(!f.active)continue;
    const d=f.kind==='check'?2.74:1.04;
    const start=gatePoint(f,-d),end=gatePoint(f,d);
    const from=nearest(start,l.id,2.1*pitch,true),to=nearest(end,l.id,2.1*pitch,true);
    if(from<0||to<0||!l.canMove(start,end,.12))continue;
    const length=2*d+distance(point(from),start)+distance(end,point(to));
    const via=[start,gatePoint(f),end].map(p=>({...p,level:l.id}));
    const row=links.get(from)||[];
    row.push({to,feature:f,length,penalty:f.kind==='check'?5:1,via});
    links.set(from,row);
  }
  const g={cols,extent,point,pitch,links,nearest,sector,relevant};
  cache.set(plan,g);
  return g;
}

function findPath(g,access,goals){
  const {cols,extent,point,pitch,links,relevant,sector}=g;
  const length=new Float64Array(extent.length);
  length.fill(Infinity);
  const parents=new Int32Array(extent.length);
  parents.fill(-1);
  const transfers=new Map(),origins=new Map();
  const queue=[];
  for(const q of access){
    if(q.node<0||q.penalty>=length[q.node])continue;
    origins.set(q.node,q);length[q.node]=q.penalty;
    push(queue,{node:q.node,rank:q.penalty,len:q.penalty});
  }
  const positions=goals.map(q=>point(q.node));
  const offsets=around.map(([i,j])=>[i+j*cols,i,j*cols,pitch*(i&&j?Math.SQRT2:1)]);
  while(queue.length){
    const {node,len}=pop(queue);
    if(length[node]<len)continue;
    const goal=goals.find(q=>q.node===node);
    if(goal){
      const chain=[];
      let current=node;
      while(current!==-1){
        chain.push({...point(current),transition:transfers.get(current)});
        if(parents[current]===-1)break;
        current=parents[current];
      }
      return {entry:origins.get(current),chain:chain.reverse(),goal};
    }
    const insert=(candidate,total,transition)=>{
      if(total>=length[candidate]-.0001)return;
      length[candidate]=total;
      parents[candidate]=node;
      if(transition)transfers.set(candidate,transition);
      else if(transfers.has(candidate))transfers.delete(candidate);
      const q=point(candidate);
      let best=Infinity;
      for(const target of positions)best=Math.min(best,distance(target,q));
      push(queue,{node:candidate,len:total,rank:total+best*1.065});
    };
    for(const [delta,x,z,d] of offsets){
      const n=node+delta;
      if(!extent[n]||x&&z&&(!extent[node+x]||!extent[node+z]))continue;
      if(relevant[n]||relevant[node]){
        const s=sector(node),a=point(node),b=point(n);
        if(s.secure(a.x,a.z)!==s.secure(b.x,b.z)||!s.canMove(a,b,.12))continue;
      }
      insert(n,len+d);
    }
    const ramps=links.get(node);
    if(ramps)for(const link of ramps)insert(link.to,len+link.length+link.penalty,link);
  }
  return null;
}

// Remove collinear samples. Keep corners at full plan resolution.
function compress(path){
  if(path.length<3)return path;
  const kept=[path[0]];
  let dx=0,dz=0;
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],x=b.x-a.x,z=b.z-a.z;
    if(i>1&&(Math.abs(x-dx)>.001||Math.abs(z-dz)>.001))kept.push(a);
    dx=x;dz=z;
  }
  kept.push(path.at(-1));
  return kept;
}

function describe(layout,trip,label){
  const {entry,goal,chain}=trip;
  const steps=[];
  let points=[],origin=entry.name,metres=0;
  const close=(title,link=null)=>{
    const path=compress(points);
    let length=0;
    for(let i=1;i<path.length;i++)length+=distance(path[i-1],path[i]);
    metres+=length+(link?.length||0);
    const level=layout.byId.get(path[0].level);
    steps.push({level,points:path,start:path[0],end:path.at(-1),origin,title,length,link});
  };
  for(const p of chain){
    if(p.transition?.via){
      const [a,middle,b]=p.transition.via,check=p.transition.feature.kind==='check';
      points.push(a,middle);
      close(check?'Control de equipaje':'Puerta de salida',{...p.transition,length:0});
      origin=check?'Zona de embarque':'Vestíbulo público';
      points=[middle,b];
    }else if(p.transition){
      const f=p.transition.feature;
      const kind=f.ramp?'Rampa mecánica':symbol[f.kind]||'Enlace';
      close(kind+' a '+p.level,p.transition);
      origin=kind+' desde '+points.at(-1).level;
      points=[];
    }
    points.push(p);
  }
  close(label);
  return {steps,entry,goal,metres,trace:true};
}

export function directions(layout,track,position=null){
  if(!track||!servesPassengers(track))return null;
  const candidate=animationTrack(layout,track);
  const via=String(candidate.n);
  const platforms=layout.platforms.filter(p=>p.tracks.includes(via)&&p.level===candidate.level);
  if(!platforms.length)return null;
  const g=grid(layout);
  const targets=platforms.map(platform=>{
    const lo=Math.max(candidate.z0,platform.z-platform.d*.5);
    const hi=Math.min(candidate.z1,platform.z+platform.d*.5);
    const z=candidate.through?(lo+hi)*.5:lo+Math.min(32,(hi-lo)*.31);
    const x=platform.x+Math.sign(candidate.x-platform.x)*Math.max(0,platform.w*.5-1.42);
    const target={x,z,level:platform.level};
    return {node:g.nearest(target,platform.level,4.2),target,platform};
  });
  const goals=targets.filter(t=>t.node>=0);
  const access=[];
  if(position){
    const node=g.nearest(position,position.level,2.5);
    if(node>=0)access.push({node,name:'Tu posición',penalty:0});
  }
  if(!access.length){
    for(const f of layout.features){
      if(f.kind!=='entry'||f.hidden||f.closed)continue;
      if(layout.id==='04040'&&f.name==='Avenida de Navarra')continue;
      const node=g.nearest(f,f.level,5.3);
      if(node<0)continue;
      access.push({node,name:pointName(f.name),feature:f,
        penalty:/salida|llegada/i.test(f.name)?52:/principal/i.test(f.name)?0:10});
    }
  }
  const halls=layout.halls.filter(h=>h.style!=='sants-hotel').sort((a,b)=>b.w*b.d-a.w*a.d);
  if(!access.length&&halls.length)for(const h of halls){
    const node=g.nearest(h,h.level,8);
    if(node>=0)access.push({node,name:pointName(h.name),penalty:0});
  }
  const label='Vía '+via;
  const trip=access.length&&goals.length&&findPath(g,access,goals);
  if(trip)return {track,via,...describe(layout,trip,label)};
  // A plan can omit a passage. Keep the platform findable without drawing
  // an invented path across the rails or claiming a continuous route.
  const goal=targets[0],at=goal.target,level=layout.byId.get(candidate.level);
  return {trace:false,metres:0,track,via,goal,steps:[{level,start:at,end:at,points:[at],length:0,
    origin:'Ubicación del andén',title:label}]};
}
