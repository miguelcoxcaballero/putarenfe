import * as T from './vendor/three.js';
import {seeded,clamp} from './layout.js';
import {contains,worldPoint} from './structure.js';
import {gatePoint,securityPlan} from './seguridad.js';
import {colour,TAU} from './geometry.js';

const coats=[0x243753,0x243440,0x38435b,0x595546,0xcac0a9,0x9b493e,0x493f3c,0x345768,
  0x254d45,0xa48d6f,0x354e74,0xc48e41,0x5c3243,0x2b3135,0xf2e5cf,0x636e6a,0x83645a];
const trousers=[0x242834,0x343b43,0x364b65,0x344961,0x201e24,0x515756,0x59524a,0x8c8577];
const heads=[0x42322b,0x211c22,0x191922,0x554237,0x8b6749,0xa9977a,0x423328,0x7f7c74];
const complexions=[0x754937,0xb78865,0xe3ad8b,0xf1c5a5,0xd29977,0xbb8464,0x87513e];
const luggage=[0x434b54,0x7c4349,0x2d5376,0x4c402e,0x6a7645,0x493748,0x23252e];
const shoe=0x262227,silver=0x949da3;
const pick=(rand,p)=>p[Math.floor(rand()*p.length)];
function persona(rand,a,b,level,still=false){
  const dx=b.x-a.x,dz=b.z-a.z;
  const length=Math.hypot(dx,dz);
  const height=.899+rand()*.162,age=rand();
  const bag=rand(),type=bag<.282?'case':bag<.517?'pack':'';
  return {a,dx,dz,level,y:level.y,length,height,phase:rand()*1e3,speed:still?0:.81+rand()*.739,
    bearing:length>.001?Math.atan2(dx,dz):rand()*TAU,
    coat:pick(rand,coats),trousers:pick(rand,trousers),head:pick(rand,complexions),
    hair:age>.882?0xa9a59e:pick(rand,heads),long:rand()>.711,
    bag:pick(rand,luggage),type,scarf:rand()>.668,wide:.931+rand()*.159,eye:rand()};
}
function routeClear(layout,level,a,b,margin=.347){
  const lane=securityPlan(layout).level(level);
  if(!lane.canMove(a,b,margin)||!lane.canMove(b,a,margin))return false;
  const count=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)*.59);
  for(let i=0;i<=count;i++){
    const u=count?i/count:0;
    const x=a.x+(b.x-a.x)*u,z=a.z+(b.z-a.z)*u;
    if(level.features.some(f=>!['entry','taxi','bus','gate','check'].includes(f.kind)&&contains(f,x,z,margin)))return false;
  }
  return true;
}
function routes(layout,detailed){
  const rand=seeded('viajeros-'+layout.id),list=[];
  for(const l of layout.levels){
    for(const p of l.platforms){
      const n=clamp(Math.round(p.d/(detailed?37:91)),2,detailed?12:5);
      const track=l.tracks.find(t=>p.tracks.includes(t.n));
      const stop=track?.through?p.z-Math.min(63,p.d*.35):(track?.z0??p.z-p.d*.5)+9;
      for(let j=0;j<n;j++){
        const s=j%2?1:-1;
        const x=s*Math.max(.38,p.w*.5-1.5-rand()*.52);
        let z=clamp(stop+rand()*Math.min(149,p.d*.477),p.z-p.d*.5+3,p.z+p.d*.5-8);
        if(j>=n*.721)z=p.z+(rand()-.5)*p.d*.81;
        const a={x:p.x+x,z};
        const b={x:a.x+(rand()-.5)*.24,z:Math.min(z+6.721+rand()*26.41,p.z+p.d*.5-1.946)};
        if(!routeClear(layout,l,a,b,.149))continue;
        list.push(persona(rand,a,b,l,rand()<.231));
      }
    }
    for(const r of l.halls){
      if(r.style==='sants-hotel')continue;
      const n=clamp(Math.round(r.w*r.d/(detailed?228:596)),1,detailed?36:14);
      for(let j=0;j<n;j++){
        for(let trial=0;trial<8;trial++){
          const along=r.d>r.w?rand()>.246:rand()>.7;
          let x=(rand()-.5)*r.w*.838,z=(rand()-.5)*r.d*.837;
          if(r.style==='atocha-historic')x=(j%2?1:-1)*r.w*(.333+rand()*.076);
          const length=3.71+rand()*28.947;
          const sign=rand()>.5?1:-1;
          const a=worldPoint(r,x,z);
          const b=worldPoint(r,clamp(x+(along?0:sign*length),-r.w*.46,r.w*.46),
            clamp(z+(along?sign*length:0),-r.d*.466,r.d*.466));
          if(Math.hypot(a.x-b.x,a.z-b.z)<2.414||!routeClear(layout,l,a,b))continue;
          list.push(persona(rand,a,b,l,rand()<.218));break;
        }
      }
    }
    const access=securityPlan(layout).level(l);
    for(const g of access.gates){
      const a=gatePoint(g,-2.62),b=gatePoint(g,2.62);
      if(!g.active||!access.canMove(a,b,.2))continue;
      const p=persona(rand,a,b,l);p.gate=g;p.type='case';p.speed=.93;
      list.push(p);
    }
    for(const f of l.features){
      if(f.kind!=='gate')continue;
      if(f.kind==='gate'&&!detailed)continue;
      const n=f.kind==='check'?(detailed?5:3):1;
      for(let i=0;i<n;i++){
        const x=clamp((i-(n-1)*.5)*1.233,-f.w*.429,f.w*.429);
        const z=-f.d*.5-1.42-rand()*3.847;
        const a=worldPoint(f,x,z),p=worldPoint(f,x+.041,z+1.331);
        if(!routeClear(layout,l,a,p,.127))continue;
        list.push(persona(rand,a,p,l,true));
      }
    }
  }
  return list;
}

const position=new T.Vector3(),scale=new T.Vector3(),rotation=new T.Quaternion(),m=new T.Matrix4(),
  orientation=new T.Matrix4(),axis=new T.Vector3(),up=new T.Vector3(0,1,0),euler=new T.Euler();

// Shared animated instance buffers: one buffer per section shape, not one
// draw or JavaScript object per body part. Local poses articulate shoulders,
// elbows, hips and knees independently, including a ground-contact phase.
export class Crowd{
  constructor(layout,look){
    this.look=look;this.layout=layout;this.people=routes(layout,look.detailed);
    this.group=new T.Group();this.group.name='Viajeros';
    this.actual=[];this.populate();
    this.level=null;this.last=-1e6;
  }
  posiciones(){return this.actual}
  replan(){
    for(const mesh of this.meshes.values()){mesh.removeFromParent();mesh.dispose()}
    this.people=routes(this.layout,this.look.detailed);this.actual.length=0;this.last=-1e6;this.populate();
  }
  populate(){
    const {look}=this;
    this.meshes=new Map();
    const n=this.people.length;
    for(const [shape,count,material] of [['tube',13,'cloth'],['taper',4,'cloth'],
      ['oval',7,'cloth'],['box',11,'cloth'],['plane',1,'aoLight']]){
      const mesh=new T.InstancedMesh(look.geo(shape),look.mat(material),Math.max(1,n*count));
      mesh.name='Viajeros · '+shape;
      mesh.setColorAt(0,colour(0xffffff));
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.instanceColor.setUsage(T.DynamicDrawUsage);
      mesh.castShadow=look.detailed&&shape!=='plane';mesh.receiveShadow=shape!=='plane';
      mesh.frustumCulled=false;mesh.count=0;
      this.meshes.set(shape,mesh);this.group.add(mesh);
    }
  }
  put(shape,color){
    const mesh=this.meshes.get(shape);
    if(mesh.count>=mesh.instanceMatrix.count)return;
    const n=mesh.count++;
    mesh.setMatrixAt(n,m.premultiply(orientation));
    mesh.setColorAt(n,colour(color));
  }
  part(shape,x,y,z,w,h,d,color,pitch=0,roll=0){
    position.set(x,y,z);scale.set(w,h,d);
    rotation.setFromEuler(euler.set(pitch,0,roll));
    m.compose(position,rotation,scale);
    this.put(shape,color);
  }
  bone(a,b,w,color,shape='tube',d=w){
    axis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    scale.set(w,axis.length()+.018,d);
    rotation.setFromUnitVectors(up,axis.normalize());
    position.set((a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5);
    m.compose(position,rotation,scale);
    this.put(shape,color);
  }
  draw(p,time,camera){
    const t=time+p.phase,speed=p.speed;
    const interval=p.length/Math.max(.15,speed),cycle=interval+1.13;
    const tau=t%(cycle*2),forward=tau<cycle,phase=tau%cycle;
    const movement=clamp(phase/interval,0,1);
    if(p.gate&&(!forward||phase>interval))return;
    const u=!speed?0:forward?movement:1-movement;
    const x=p.a.x+p.dx*u,z=p.a.z+p.dz*u;
    const pos=p.pos||={};
    Object.assign(pos,{x,y:p.y,z});
    if(p.gate?.kind==='check'){
      pos.canal=p.gate.id;pos.maleta=true;pos.progreso=u;p.type='';
    }
    this.actual.push(pos);
    const dx=x-camera.x,dy=p.y-camera.y,dz=z-camera.z;
    const distance=Math.hypot(dx,dy,dz);
    const close=distance<(this.look.detailed?76:31);
    const tiny=distance>(this.look.detailed?210:108);
    if(distance>(this.maxDistance||600))return;
    const turn=clamp((phase-interval-.27)/.744,0,1);
    const angle=p.bearing+(forward?0:Math.PI)+turn*Math.PI;
    const stride=speed?Math.min(1,Math.min(phase,interval-phase)*3):0;
    const gain=clamp(stride,0,1);
    const theta=t*TAU*(.714+speed*.183);
    const bob=(1-Math.cos(theta*2))*.019*gain;
    const hip=.887+bob;
    const lean=.056*gain;
    orientation.makeRotationY(angle);
    orientation.scale(position.set(p.height*p.wide,p.height,p.height));
    orientation.setPosition(x,p.y+.011,z);
    this.part('plane',0,.017,-.062,1.386,1.776,1,0xffffff,-Math.PI*.5);
    this.part('taper',0,1.167+bob,.016,.468,.62,.307,p.coat,Math.PI+lean);
    this.part('oval',0,1.618+bob,.043,.218,.303,.241,p.head,.071);
    this.part('oval',0,1.708+bob,.018,.247,.199,.265,p.hair,.127);
    if(tiny){
      this.part('box',0,.461,0,.319,.956,.238,p.trousers);return;
    }
    this.part('oval',0,1.425+bob,.023,.472,.193,.294,p.coat,lean);
    this.part('tube',0,1.494+bob,.037,.136,.162,.133,p.head);
    if(p.long)this.part('oval',0,1.577+bob,-.076,.259,.356,.169,p.hair,-.213);
    if(p.scarf)this.part('oval',0,1.461+bob,.027,.278,.154,.348,p.bag);
    if(close){
      this.part('oval',0,1.611+bob,.149,.061,.084,.057,p.head,.186);
      for(const s of [-1,1]){
        this.part('box',s*.047,1.651+bob,.156,.022,.011,.011,0x453526);
        this.part('oval',s*.106,1.619+bob,.011,.043,.081,.057,p.head);
      }
    }
    for(const s of [-1,1]){
      const v=theta+(s<0?Math.PI:0);
      const reach=Math.sin(v)*gain;
      const swing=Math.max(0,Math.cos(v))*gain;
      const footZ=.302*reach;
      const footY=.096+.128*swing;
      const knee=[s*.105,(hip+footY)*.5+.023,.055+footZ*.514+.118*swing];
      const hipPoint=[s*.094,hip,0],foot=[s*.114,footY,footZ];
      this.bone(knee,hipPoint,.172,p.trousers,'tube',.191);
      this.bone(foot,knee,.128,p.trousers,'tube',.144);
      this.part('box',s*.114,footY-.039,footZ+.048,.131,.103,.247,shoe,.077-.196*swing);
      const rolling=s===1&&p.type==='case';
      const wrist=[s*.276,.856+bob,rolling?-.192:.137-reach*.271];
      const elbow=[s*.261,1.137+bob,rolling?-.121:-.049-reach*.134];
      this.bone(elbow,[s*.188,1.434+bob,.018],.133,p.coat);
      this.bone(wrist,elbow,.114,p.coat);
      if(close)this.part('oval',wrist[0],wrist[1]-.031,wrist[2],.091,.139,.109,p.head);
    }
    if(p.type==='case'){
      this.part('box',.291,.323,-.467,.357,.553,.267,p.bag,.371);
      this.part('box',.291,.318,-.463,.377,.041,.294,0x373743,.371);
      this.bone([.287,.531,-.391],[.287,.891,-.175],.026,silver);
      this.part('box',.286,.879,-.181,.144,.048,.054,shoe);
      this.part('box',.289,.049,-.536,.284,.089,.092,shoe);
    }else if(p.type==='pack'){
      this.part('box',0,1.233+bob,-.179,.302,.448,.209,p.bag,.091);
      for(const s of [-1,1])this.bone([s*.143,1.149+bob,.106],[s*.158,1.476+bob,.082],.044,p.bag);
    }
  }
  refresh(time,camera,force=false){
    if(!force&&time-this.last<(this.look.detailed?.05:.137))return false;
    this.last=time;this.actual.length=0;
    for(const mesh of this.meshes.values())mesh.count=0;
    for(const p of this.people)if(!this.level||p.y<this.level.y+.015)this.draw(p,time,camera);
    for(const mesh of this.meshes.values()){
      mesh.visible=mesh.count>0;
      mesh.instanceMatrix.needsUpdate=true;
      mesh.instanceColor.needsUpdate=true;
    }
    return true;
  }
}
