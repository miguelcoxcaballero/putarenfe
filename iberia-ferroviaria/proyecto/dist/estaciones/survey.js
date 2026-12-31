import * as T from './vendor/three.js';
import {insideRoom} from './rooms.js';
import {centers} from './geometry.js';
import {contains} from './structure.js';

// Inlaid boundaries follow the public contours, including concave galleries.
// Keep forecourt, concourse and changes of level open for walking.
const walkways=new Set(['corridor','hall']);
const finishes={retail:0xf0dfc8,ticket:0xe9e0ca,wc:0xdbedee,cafe:0xf9dfbb,
  info:0xcadcd7,lounge:0xf1dfd3};
function floor(b,r){
  const vertices=r.points.slice(0,-1).map(([x,z])=>new T.Vector2(x,z));
  const indices=T.ShapeUtils.triangulateShape(vertices,[]);
  for(const tri of indices){
    const points=tri.map(i=>vertices[i]).reverse();
    b.panel(points.map(p=>[p.x,r.y+.0073,p.y]),finishes[r.kind]||0xf0e4d7,
      'granite',points.map(p=>[p.x,-p.y]));
  }
}
function glassFront(b,r,side,gap){
  const {p,q}=side,dx=q[0]-p[0],dz=q[1]-p[1],width=Math.hypot(dx,dz);
  if(width<.24)return;
  const x=(p[0]+q[0])*.5,z=(p[1]+q[1])*.5;
  b.at(x,r.y,z,-Math.atan2(dz,dx),()=>{
    const lintel=2.75,frame=0x5c635f;
    const run=(a,c)=>{
      if(c-a<.08)return;
      const m=(a+c)*.5,w=c-a;
      b.wall(m,1.422,0,w,2.573,0x537883,'glass');
      b.box(m,.084,0,w,.172,.12,frame,'metal');
      centers(a,c,1.51,(u,d)=>b.box(u-d*.5,1.385,0,.048,2.742,.074,frame,'aluminium'));
      b.box(m,2.613,.005,w,.035,.086,frame,'aluminium');
    };
    if(gap){
      const door=Math.min(.99,width*.317);
      run(-width*.5,-door);run(door,width*.5);
      const w=Math.min(5.43,width-.22);
      if(w>1.3){
        const label=r.name.replace(/^Local\s+(\d+)$/i,'Local · $1');
        for(const s of [-1,1])b.sign(0,2.978,s*.128,w,.337,label,s<0?Math.PI:0,
          {bg:'#28363b',fg:'#f3f0e2',weight:600,fontSize:.647});
      }
    }else run(-width*.5,width*.5);
    b.box(0,lintel+.168,0,width+.087,.522,.232,0x384446,'steel');
    b.box(0,lintel-.104,0,width+.036,.025,.113,0xfce6be,'light');
  });
}
export function surveyedRooms(b,layout,level){
  if(!level.rooms.length)return;
  const connectors=layout.features.filter(f=>f.to===level.id||f.level===level.id&&f.to);
  const corridors=level.rooms.filter(r=>walkways.has(r.kind));
  for(const r of level.rooms){
    const reachesStair=connectors.some(f=>insideRoom(r,f.x,f.z));
    const walkway=walkways.has(r.kind);
    const represented=level.features.some(f=>f.kind===r.kind&&insideRoom(r,f.x,f.z));
    if(!walkway&&!reachesStair)floor(b,r);
    const sides=[];
    for(let i=1;i<r.points.length;i++){
      const p=r.points[i-1],q=r.points[i];
      const x=(p[0]+q[0])*.5,z=(p[1]+q[1])*.5;
      const w=Math.hypot(p[0]-q[0],p[1]-q[1]);
      if(w<.031||connectors.some(f=>contains(f,x,z,.443)))continue;
      const tint=walkway?0x9d9586:0x9d8053;
      b.box(x,r.y+.01,z,w,.011,walkway?.139:.072,tint,'metal',-Math.atan2(q[1]-p[1],q[0]-p[0]));
      // Orient doors toward the gallery, never toward a service boundary.
      let score=w*.137;
      for(const path of corridors){
        const dx=path.anchor.x-x,dz=path.anchor.z-z;
        const distance=Math.max(.1,Math.hypot(dx,dz));
        if(insideRoom(path,x+dx*.61/distance,z+dz*.61/distance))score+=12;
        score+=3.8/Math.max(1,distance);
      }
      sides.push({p,q,score});
    }
    if(!represented&&r.kind==='retail'&&!reachesStair&&r.area>4&&sides.length>=3){
      const front=sides.reduce((a,b)=>a.score>b.score?a:b);
      for(const side of sides)glassFront(b,r,side,side===front);
    }
  }
}
