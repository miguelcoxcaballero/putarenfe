// Public routes in plan coordinates. Both landings of every stair/escalator
// are navigable even when the plan stores only its lower end. This is a
// visitor camera, not a reconstruction of actual access restrictions.
import {clamp,liftDoor} from './layout.js';
import {gatePoint,securityPlan} from './seguridad.js';
import {contains,localPoint,worldPoint} from './structure.js';
import {roomAt} from './rooms.js';
import {pose} from './controls.js';
import {gardenPath} from './garden.js';

const eyeHeight=1.697;
const slopes=new Set(['escalator','stairs']);
const solids=new Set(['wc','ticket','retail','cafe','lounge','info','lift']);
const publicRooms=new Set(['corridor','hall','lounge']);
const walkable=q=>q&&q.style!=='sants-hotel';
const area=(a,b)=>b.w*b.d-a.w*a.d;
const at=(point,level)=>[point.x,level.y+eyeHeight,point.z];
const slopeRun=f=>Math.min(.966*f.d,Math.max(f.d-2.161,f.d*.713));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

function connection(f,level,dest){
  const sign=f.level===level.id?-1:1;
  const lift=f.kind==='lift';
  const position=worldPoint(f,0,lift?0:sign*f.d*.5);
  return {feature:f,level:level.id,dest:dest.id,name:dest.name,up:level.y<dest.y,sign,lift,
    x:position.x,z:position.z};
}

export class Paths {
  constructor(layout,model){
    this.layout=layout;
    this.inclines=model.inclines;
    this.available=new Map();
    for(const row of model.levels){
      const l=row.level;
      const spans=[...l.halls.filter(walkable).sort(area),...l.platforms.slice().sort(area),...l.aprons||[]];
      const obstacles=row.lighting.obstacles||[];
      const objects=l.features.filter(f=>solids.has(f.kind)||f.kind==='garden');
      const walkways=model.building?.walkways?.filter(p=>p.level===l.id)||[];
      this.available.set(l.id,{spans,obstacles,objects,links:[],slopes:[],walkways,clearance:row.clearance,deck:row.deck});
    }
    for(const f of layout.features){
      if(!f.to||(!slopes.has(f.kind)&&f.kind!=='lift'))continue;
      const a=layout.byId.get(f.level),b=layout.byId.get(f.to);
      if(!a||!b||a===b)continue;
      const from=this.available.get(a.id),to=this.available.get(b.id);
      if(slopes.has(f.kind)){from.slopes.push(f);to.slopes.push(f)}
      else to.objects.push(f);
      if(from.spans.length&&to.spans.length){
        from.links.push(connection(f,a,b));
        to.links.push(connection(f,b,a));
      }
    }
  }
  get security(){return securityPlan(this.layout)}
  allowed(l,a,b,observer){return this.security.level(l).canMove(a,b,.16,observer)}
  approach(link,p){
    if(!link||!p)return false;
    const {feature:f,lift,level,dest}=link;
    const extent=lift?Math.min(f.w,f.d)*.5:0;
    if(distance(p,link)>4.16+extent||Math.abs(this.layout.byId.get(level).y+eyeHeight-p.y)>1.16)return false;
    const landing=lift?link:worldPoint(f,0,-link.sign*f.d*.5);
    // A transfer can only be made at the corresponding connection, never
    // by selecting a stair across the concourse from another district.
    const sector=this.security.level(level);
    return sector.canMove(p,link)&&sector.secure(p.x,p.z)===sector.secure(link.x,link.z)&&
      this.security.linked(level,link,dest,landing);
  }
  publicStart(preferred){
    const levels=[preferred,...this.layout.levels.filter(l=>l!==preferred)].filter(Boolean);
    for(const l of levels){
      const sector=this.security.level(l);
      for(const g of sector.checks){
        if(!g.active)continue;
        const goal=gatePoint(g,1.35);
        for(const z of [-5.2,-3.3,-1.7]){
          const q=this.nextTo(l,gatePoint(g,z),1.33);
          if(!q||sector.secure(q.x,q.z))continue;
          return {level:l,pose:pose(at(q,l),[goal.x,l.y+1.463,goal.z],true)};
        }
      }
    }
    for(const l of levels){
      for(const entry of l.features){
        if(entry.kind!=='entry'||entry.hidden||entry.closed)continue;
        const next=this.start(l,entry);
        if(next&&!this.security.level(l).secure(next.x,next.z))return {level:l,pose:next};
      }
    }
    return null;
  }
  links(l){return this.available.get(l.id).links}
  has(l){return this.available.get(l.id)?.spans.length>0}
  closest(l,p,types){
    let best,d=Infinity;
    for(const link of this.links(l)){
      if(types&&!types(link))continue;
      const extent=link.lift?Math.min(link.feature.w,link.feature.d)*.5:0;
      const r=distance(p,link)-extent;
      if(r<d){best=link;d=r}
    }
    return {link:best,d};
  }
  nearby(l,p){
    if(!l||!p||Math.abs(p.y-l.y-eyeHeight)>1.16)return null;
    const {link,d}=this.closest(l,p);
    return d<=4.16&&this.approach(link,p)?link:null;
  }
  surface(l,x,z){
    if(!l||this.security.level(l).blocked(x,z))return null;
    const {objects,obstacles,slopes,walkways,clearance,deck}=this.available.get(l.id);
    for(const belt of walkways){
      const dx=x-belt.x,dz=z-belt.z;
      const off=Math.abs(dx*belt.cos-dz*belt.sin);
      if(off>.412&&off<.931&&Math.abs(dx*belt.sin+dz*belt.cos)<belt.half+.49)return null;
    }
    // Floors are cut around wells and flights. Disallow stepping through
    // the middle of a stair opening from the floor on either side.
    for(const f of slopes){
      if(!contains(f,x,z,.103))continue;
      const {z:local}=localPoint(f,x,z);
      if((l.id===f.level?-local:local)<slopeRun(f)*.5-.062)return null;
    }
    const inRoom=roomAt(l,x,z);
    if(inRoom&&!publicRooms.has(inRoom.kind))return null;
    let result=inRoom||l.halls.find(r=>walkable(r)&&contains(r,x,z,-.112))||
      l.aprons?.find(r=>contains(r,x,z,.139))||l.platforms.find(r=>contains(r,x,z,-.287));
    // Cada suelo se recorta unos centímetros por su borde. Donde dos se tocan, ese recorte no es un borde.
    if(!result){
      let n=0,otro;
      for(const r of l.halls)if(walkable(r)&&contains(r,x,z,.42)){n++;otro=r}
      for(const r of l.platforms)if(contains(r,x,z,.42)){n++;otro=r}
      for(const r of l.aprons||[])if(contains(r,x,z,.42)){n++;otro=r}
      if(n>1)result=otro;
    }
    if(deck&&(!deck.supports(x,z)||deck.blocked(x,z)))return null;
    // A real floor can extend beyond a simplified rectangle on a passenger
    // map, notably the mezzanine in Atocha's historic hall. Its measured
    // slab and balustrades take precedence there, never the track bed.
    if(!result){
      if(!deck?.triangles||l.tracks.some(t=>z>t.z0-.35&&z<t.z1+.35&&Math.abs(t.x-x)<1.956))return null;
      result=l;
    }
    if(clearance?.blocked(x,l.y+eyeHeight,z,.159)||clearance?.blocked(x,l.y+.926,z,.129))return null;
    for(const q of obstacles){
      if(q.stock?.retired)continue;
      if(Math.abs(x-q.x)>q.r*1.415+.31||Math.abs(z-q.z)>q.r*1.415+.31)continue;
      if(q.w&&q.d?contains(q,x,z,.139):(q.x-x)**2+(q.z-z)**2<(q.r+.201)**2)return null;
    }
    for(const f of objects){
      if(!contains(f,x,z,.183))continue;
      if(f.kind!=='garden'||!gardenPath(f,x,z))return null;
    }
    return result;
  }
  // Prefer the precise requested point, then the closest valid point in a
  // small circle. Search the actual halls and platforms only as a last resort.
  nextTo(l,point,radius=3.5,bias=0){
    if(!point||!Number.isFinite(point.x)||!Number.isFinite(point.z))return null;
    if(this.surface(l,point.x,point.z))return point;
    for(let d=.43;d<=radius;d+=Math.max(.471,d*.255)){
      const n=Math.max(8,Math.ceil(d*4.04));
      for(let i=0;i<n;i++){
        const angle=bias+Math.PI*2*i/n;
        const x=point.x+d*Math.sin(angle),z=point.z+d*Math.cos(angle);
        if(this.surface(l,x,z))return {x,z};
      }
    }
    return null;
  }
  nearestFloor(l,point){
    // A public floor plan can omit part of a linking gallery. Land near its
    // represented end instead of teleporting to the centre of a distant hall.
    const candidates=this.available.get(l.id).spans.map(h=>{
      const local=localPoint(h,point.x,point.z);
      const w=Math.max(.02,h.w*.5-.785),d=Math.max(.02,h.d*.5-.785);
      return worldPoint(h,clamp(local.x,-w,w),clamp(local.z,-d,d));
    }).sort((a,b)=>distance(a,point)-distance(b,point));
    for(const corner of candidates){
      const q=this.nextTo(l,corner,5.83);
      if(q)return q;
    }
    return null;
  }
  start(l,preferred,yaw=0){
    if(preferred){
      const where=this.nextTo(l,preferred,5.64);
      if(where)return {x:where.x,y:l.y+eyeHeight,z:where.z,yaw,range:0,tilt:.041};
    }
    for(const h of this.available.get(l.id).spans){
      const start=-Math.min(h.d*.381,42);
      for(const [x,z] of [[0,start],[-.213,start],[.187,start],[.351,-start],[-.377,-start],[0,0]]){
        const origin=worldPoint(h,h.w*x,z);
        const point=this.nextTo(l,origin,Math.min(3.13,h.w*.309));
        if(!point)continue;
        const target=worldPoint(h,0,z<0?2:-2);
        return pose(at(point,l),[target.x,l.y+1.482,target.z],true);
      }
    }
    return null;
  }
  // Un punto de embarque a pie de escalera o de ascensor. La posición
  // inicial de la estación puede estar a otra cota o tras el control.
  approachPoint(link){
    const l=this.layout.byId.get(link.level),f=link.feature;
    const signs=link.lift?[liftDoor(f),-liftDoor(f)]:[link.sign];
    for(const dir of signs)for(const d of [1.12,.54,1.9,0,2.77]){
      for(const width of [0,.28,-.28,.65,-.65]){
        const v=worldPoint(f,Math.min(3,f.w)*width,dir*(f.d*.5+d));
        const p=this.nextTo(l,v,.91);
        if(!p)continue;
        const eye=pose(at(p,l),[link.x,l.y+1.54,link.z],true);
        if(this.approach(link,eye))return eye;
      }
    }
    return null;
  }
  landing(link,p){
    if(!this.approach(link,p))return null;
    const f=link.feature,l=this.layout.byId.get(link.dest);
    const anchor=link.lift?link:worldPoint(f,0,-link.sign*f.d*.5);
    const valid=q=>q&&this.security.linked(link.level,p,l,q)&&this.allowed(l,anchor,q);
    const off=link.lift?liftDoor(f):-link.sign;
    const exits=link.lift&&!f.liftExit?[off,-off]:[off];
    for(const dir of exits){
      const target=worldPoint(f,0,dir*(f.d*.5+7));
      for(const width of [0,.28,-.28,.86,-.86]){
        const origin=worldPoint(f,width*f.w,dir*(f.d*.5+1.116));
        const point=this.nextTo(l,origin,1.633);
        if(valid(point))return pose(at(point,l),[target.x,l.y+1.474,target.z],true);
      }
    }
    const point=worldPoint(f,0,off*(f.d*.5+1.116));
    const next=this.start(l,this.nearestFloor(l,point)||point,p.yaw);
    return valid(next)&&distance(anchor,next)<6?next:null;
  }
  // La placa de embarque: entre el suelo de la planta y el primer peldaño el hueco del forjado
  // deja unos centímetros que no son ni una cosa ni la otra.
  sill(l,x,z){
    return this.available.get(l.id).slopes.some(f=>{
      const q=localPoint(f,x,z),z1=(l.id===f.level?-q.z:q.z)-f.d*.5;
      return z1>-.1&&z1<.5&&Math.abs(q.x)<f.w*.5-.08;
    });
  }
  step(l,x,z,prior){
    const libre=this.allowed(l,prior,{x,z});
    for(const f of this.available.get(l.id).slopes){
      if(!contains(f,x,z,-.047))continue;
      if(!libre&&!contains(f,prior.x,prior.z,-.047))return null;
      const q=localPoint(f,x,z);
      const ascent=clamp(q.z/slopeRun(f)+.5,0,1);
      const next=this.layout.byId.get(f.to);
      const profile=this.inclines?.get(f);
      if(profile){
        // Se entra de frente y la barandilla encarrila: nadie tiene que apuntar al centro de la
        // cinta. Si al lado hay otra que va en su sentido, se va hacia esa.
        const lejos=localPoint(f,prior.x,prior.z),va=Math.sign(q.z-lejos.z)*Math.sign(next.y-f.y||1);
        let c=profile.lane(q.x).center;
        if(profile.lanes>1&&va&&(q.z<profile.start.z+.5||q.z>profile.end.z-.5)){
          let mejor=Infinity;
          for(let i=0;i<profile.lanes;i++){const k=(i-(profile.lanes-1)*.5)*profile.pitch;if(profile.lane(k).dir===va&&Math.abs(k-q.x)<mejor){mejor=Math.abs(k-q.x);c=k}}
        }
        const libre=.2*profile.width,d=q.x-c;
        if(Math.abs(d)>libre){
          const meta=c+Math.sign(d)*libre,x1=q.x+clamp(meta-q.x,-.13,.13),w=worldPoint(f,x1,q.z);x=w.x;z=w.z;q.x=x1;
        }
      }
      const y=profile?profile.sample(profile.phase(q.z)).y:f.y+(next.y-f.y)*ascent;
      if(Math.abs(y+eyeHeight-prior.y)>.613)continue;
      const level=ascent>.5?next:this.layout.byId.get(f.level);
      if(level!==l){
        // A media escalera lo que cuenta son sus dos embarques, no la zona que quede encima o debajo.
        const k=(l.id===f.level?-1:1)*f.d*.5;
        if(!this.security.linked(l,worldPoint(f,0,k),level,worldPoint(f,0,-k)))return null;
      }
      return {x,z,y:y+eyeHeight,level};
    }
    if(!libre)return null;
    if(Math.abs(l.y+eyeHeight-prior.y)>.517||!this.surface(l,x,z)&&!this.sill(l,x,z))return null;
    return {x,z,y:l.y+eyeHeight,level:l};
  }
  ride(l,p,dt){
    for(const belt of this.available.get(l.id).walkways){
      const dx=p.x-belt.x,dz=p.z-belt.z;
      if(!belt.speed||Math.abs(p.y-belt.y-eyeHeight)>.139||
        Math.abs(dx*belt.cos-dz*belt.sin)>.437||Math.abs(dx*belt.sin+dz*belt.cos)>belt.half)continue;
      return {x:p.x+belt.sin*belt.speed*dt,z:p.z+belt.cos*belt.speed*dt};
    }
    if(!this.inclines?.size)return null;
    for(const f of this.available.get(l.id).slopes){
      const belt=this.inclines.get(f);
      if(!belt||!contains(f,p.x,p.z))continue;
      const q=localPoint(f,p.x,p.z),lane=belt.lane(q.x);
      if(!lane.inside||q.z<belt.start.z||q.z>belt.end.z)continue;
      const t=belt.phase(q.z),at=belt.sample(t);
      if(Math.abs(at.y+eyeHeight-p.y)>.139)continue;
      const next=belt.sample(clamp(t+lane.dir*.5*dt,0,belt.length));
      if(Math.abs(next.z-q.z)>.0001)return worldPoint(f,q.x,next.z);
    }
    return null;
  }
  move(l,x,z,prior){
    // Wheel and pinch inputs can move several metres per event. Subdivide so
    // a large delta can't tunnel through a column, a shop front or a rail.
    const dx=x-prior.x,dz=z-prior.z;
    const steps=clamp(Math.ceil(Math.hypot(dx,dz)/.182),1,112);
    const sx=dx/steps,sz=dz/steps;
    let q={x:prior.x,y:prior.y,z:prior.z,level:l};
    for(let i=0;i<steps;i++){
      const n=this.step(q.level,q.x+sx,q.z+sz,q)||
        (sx&&this.step(q.level,q.x+sx,q.z,q))||
        (sz&&this.step(q.level,q.x,q.z+sz,q));
      if(!n)break;
      if(this.onGate&&n.level===q.level){
        const sector=this.security.level(q.level);
        if(sector.secure(q.x,q.z)!==sector.secure(n.x,n.z))sector.crosses(q,n,this.onGate);
      }
      q=n;
    }
    return q;
  }
}
