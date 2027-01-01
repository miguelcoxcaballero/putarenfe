// Short, user-directed walks. Plan on the public floor only, using exactly
// the same clearances as the first-person camera. Escalators, trains and
// lifts keep their own controls and never form implicit shortcuts.
const spacing=.438;
const sample=.173;
const offsets=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[1,-1],[-1,-1],[-1,1]];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const key=(x,z)=>x+z*1024;
const from=(p,x,z)=>({x:p.x+x*spacing,z:p.z+z*spacing});

export function push(heap,item){
  let i=heap.length;
  while(i){
    const parent=(i-1)>>1;
    if(heap[parent].rank<=item.rank)break;
    heap[i]=heap[parent];i=parent;
  }
  heap[i]=item;
}
export function pop(heap){
  const top=heap[0],last=heap.pop();
  if(!heap.length)return top;
  let i=0;
  while(2*i+1<heap.length){
    let best=i*2+1;
    if(best+1<heap.length&&heap[best+1].rank<heap[best].rank)best++;
    if(last.rank<=heap[best].rank)break;
    heap[i]=heap[best];i=best;
  }
  heap[i]=last;
  return top;
}

export function clearWalk(paths,level,a,b){
  if(paths.allowed&&!paths.allowed(level,a,b))return false;
  const n=Math.max(1,Math.ceil(distance(a,b)/sample));
  for(let i=1;i<=n;i++){
    const t=i/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
    if(!paths.surface(level,x,z))return false;
  }
  return true;
}

function simplify(paths,level,trail){
  const points=[];
  let start=trail[0];
  for(let i=2;i<trail.length;i++){
    if(clearWalk(paths,level,start,trail[i]))continue;
    start=trail[i-1];points.push(start);
  }
  points.push(trail.at(-1));
  return points;
}

// Weighted A* with a local search budget. A tap across a track or through
// a courtyard is rejected instead of initiating a tour of the station.
// Yield between batches to keep pointer/keyboard input responsive.
export function* walkPath(paths,level,start,destination){
  if(!level||!paths.surface(level,start.x,start.z))return null;
  const goal=paths.nextTo(level,destination,1.42);
  if(!goal)return null;
  const length=distance(start,goal);
  if(length>41.8||length<.19)return null;
  if(clearWalk(paths,level,start,goal))return [goal];
  const limit=length*1.41+7;
  const best=new Map([[0,0]]),closed=new Set(),cache=new Map();
  const pending=[{at:start,i:0,j:0,len:0,rank:length}];
  while(pending.length&&closed.size<1700){
    const current=pop(pending);
    const id=key(current.i,current.j);
    if(closed.has(id))continue;
    closed.add(id);
    const {at}=current;
    const span=distance(at,goal);
    if((span<1.38||closed.size%9===1)&&current.len+span<limit&&clearWalk(paths,level,at,goal)){
      const trail=[goal];
      for(let node=current;node;node=node.parent)trail.push(node.at);
      return simplify(paths,level,trail.reverse());
    }
    if(closed.size%12===0)yield;
    for(const [x,z] of offsets){
      const i=current.i+x,j=current.j+z,k=key(i,j);
      if(closed.has(k))continue;
      const len=current.len+spacing*(x&&z?Math.SQRT2:1);
      if(len>=(best.get(k)??Infinity)-.001)continue;
      const pos=from(start,i,j),remain=distance(pos,goal);
      if(len+remain>limit)continue;
      if(!cache.has(k))cache.set(k,!!paths.surface(level,pos.x,pos.z));
      if(!cache.get(k)||!clearWalk(paths,level,at,pos))continue;
      best.set(k,len);
      push(pending,{at:pos,i,j,len,parent:current,rank:len+remain*1.21});
    }
  }
  return null;
}

export class Footpath{
  constructor(paths,level,origin,destination){
    this.level=level.id;this.paths=paths;this.plan=paths.security;
    this.guided=true;
    this.distance=distance(origin,destination);
    this.points=[];
    this.search=walkPath(paths,level,{x:origin.x,z:origin.z},destination);
    this.progress=0;
  }
  prepare(time=5){
    if(!this.search)return true;
    const start=performance.now();
    do{
      const {done,value}=this.search.next();
      if(!done)continue;
      this.points=value||[];
      this.search=null;
      return true;
    }while(performance.now()-start<time);
    return false;
  }
  // Follow each segment without stepping over a corner on a slow frame.
  advance(p,dt,instant=false){
    if(!this.points.length||this.paths.security!==this.plan)return false;
    this.progress+=dt;
    const steady=Math.min(1,.38+this.progress*1.93);
    const stride=Math.min(3.21,1.08+this.distance*1.26);
    let step=instant?Infinity:dt*steady*stride;
    while(step>0&&this.points.length){
      const q=this.points[0];
      const d=distance(p,q);
      if(this.plan){
        const k=d>step?step/d:1,b={x:p.x+(q.x-p.x)*k,z:p.z+(q.z-p.z)*k};
        if(!this.plan.level(this.level).canMove(p,b,.16,this.paths.onGate))return false;
      }
      if(step>=d){
        p.x=q.x;p.z=q.z;step-=d;
        this.points.shift();
      }else{
        p.x+=(q.x-p.x)*step/d;p.z+=(q.z-p.z)*step/d;
        step=0;
      }
    }
    this.distance=0;
    for(let i=0;i<this.points.length;i++)
      this.distance+=distance(i?this.points[i-1]:p,this.points[i]);
    if(!instant&&this.points.length){
      const aim=this.points[0],angle=Math.atan2(p.x-aim.x,p.z-aim.z)-p.yaw;
      const delta=Math.atan2(Math.sin(angle),Math.cos(angle));
      const max=dt*1.73;
      p.yaw+=Math.max(-max,Math.min(max,delta*(1-Math.exp(-4.3*dt))));
      p.tilt+=(.098-p.tilt)*(1-Math.exp(-3.23*dt));
    }
    return !!this.points.length;
  }
}
