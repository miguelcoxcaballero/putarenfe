// Installed structures use exact atlas chainages. Shapes narrow down to a
// representative Spanish tunnel, platform and railway beam viaduct, not an
// assertion that every individual headwall has been architecturally surveyed.
import * as T from './vendor/three.js';
import {Batch} from './geometry.js';
import {buildSpan,trackSection} from './corridor.js';

const pi=Math.PI;
const limit=(n,min,max)=>Math.max(min,Math.min(max,n));
function portal(b,mid,r,at,sign){
  const y=5.79;
  const arch=(theta,step,z)=>[mid+(r+step)*Math.cos(theta),y+(3.54+step)*Math.sin(theta),z];
  const front=at+sign*.76;
  for(let i=0;i<24;i++){
    const a=pi*i/24,d=pi*(i+1)/24;
    b.panel([arch(a,0,front),arch(d,0,front),arch(d,1.18,front),arch(a,1.18,front)],
      i%3===0?0xb3ada1:0xbcb7ab,'concrete');
    b.panel([arch(a,0,at),arch(a,0,front),arch(d,0,front),arch(d,0,at)],0x88847b,'concrete');
    b.panel([arch(a,1.18,at),arch(d,1.18,at),arch(d,1.18,front),arch(a,1.18,front)],0x8e8a7f,'concrete');
    b.panel([arch(a,.08,front+sign*.012),arch(d,.08,front+sign*.012),arch(d,.19,front+sign*.012),
      arch(a,.19,front+sign*.012)],0x656159,'paint');
  }
  for(const s of [-1,1]){
    const x=mid+s*(r+.586);
    b.box(x,2.489,at+.39*sign,1.18,6.602,.79,0xbfb8ab,'concrete');
    b.box(x,5.793,at+.39*sign,1.23,.191,.847,0x928e85,'concrete');
    b.box(x,.182,at+.39*sign,1.283,1.643,.92,0x96948d,'concrete');
    for(let i=0;i<3;i++){
      const z=front+sign*i*3.3,back=z+sign*3.31;
      const u=x+s*i*1.85,v=u+s*1.85;
      const h=5.42-i*1.57,k=h-1.57;
      b.panel([[u,-1,z],[u,h,z],[v,k,back],[v,-1,back]],0xa5a094,'concrete');
      b.beam([u,h,z],[v,k,back],.37,.174,0xd4cfc3,'concrete');
    }
    // Graded banks flank the retaining wall. The crown continues in
    // overburden() along the full length of the bore.
    const lip=x+s*.565,foot=lip+s*6.92;
    b.panel([[lip,5.79,at],[lip,-1.43,at],[foot,-1.43,at+sign*10.8]],0xb59b79,'ballast');
    b.panel([[lip,5.79,at],[foot,-1.43,at+sign*10.8],[lip+s*28,-2.62,at]],0xb8aa70,'turf');
    for(let i=0;i<7;i++){
      const xi=lip+s*(1.9+i*.69),yi=5.74-(xi-lip)*s*.277;
      b.ball(xi,yi,at+sign*.16,1.9+i*.11,1.29+.48*Math.sin(i),1.571,
        i%2?0x75824a:0x5c692f,'leaf','oval');
    }
  }
}

function overburden(b,r,mid,segment,start,a,c){
  const ring=(index,z)=>{
    const pk=start-z;
    const over=Math.max(0,Math.min(pk-segment.s,segment.end-pk));
    const mix=1-Math.exp(-over*.075);
    const angle=Math.PI*index/16;
    const width=r+1.17+mix*(9.68+3.18*Math.sin(pk*.027));
    const top=5.79+mix*(5.91+1.63*Math.sin(pk*.056));
    return [mid+width*Math.cos(angle),top+(4.72+mix*(3.46+.33*Math.sin(pk*.41)))*Math.sin(angle),z];
  };
  for(let i=0;i<16;i++){
    const tint=i<2||i>13?0x9d925e:i%3===0?0xc1b377:0xbcb578;
    b.panel([ring(i,a),ring(i,c),ring(i+1,c),ring(i+1,a)],tint,'turf');
  }
  for(const s of [-1,1]){
    const i=s>0?0:16;
    const foot=(z)=>[ring(i,z)[0]+s*28,-2.62,z];
    b.panel([ring(i,a),ring(i,c),foot(c),foot(a)],s>0?0xb8aa70:0xb1a566,'turf');
  }
}

// Baked light wash in the local coordinates of the tunnel lining. The
// longitudinal coordinate follows the real chainage instead of camera
// space, so pools of light travel past a passenger without adding cameras
// or one dynamic point light per lamp throughout a kilometre of tube.
function wash(look){
  const key='tunnel-light';
  if(look.materials.has(key))return key;
  const S=T.TSL;
  const mat=new T.MeshStandardNodeMaterial({side:T.DoubleSide,vertexColors:true,roughness:.86});
  mat.name='Dovelas y luminarias';
  const uv=S.uv();
  const x=S.abs(S.fract(uv.x.div(15).add(.5)).sub(.5)).mul(15);
  const offset=S.max(S.float(0),x.sub(.79));
  const span=offset.mul(offset).add(uv.y.mul(uv.y).mul(1.47));
  const core=S.float(.286).div(span.mul(2.04).add(1));
  const glow=S.float(.062).div(span.mul(.139).add(1));
  const spill=core.add(glow).add(.0045);
  mat.emissiveNode=S.vec3(.92,.896,.839).mul(spill);
  look.materials.set(key,mat);
  return key;
}

function bore(b,p,item,upper){
  const {s,end,run}=item;
  const m=-p.terrace,r=p.terrace+5.25;
  const wallY=5.79,topY=3.54;
  const lining=wash(b.look);
  const height=i=>wallY-3.49+6.46*Math.sin(i*pi/16);
  function ring(i,z){
    const a=i/16*pi;
    return [m+r*Math.cos(a),wallY+topY*Math.sin(a),z];
  }
  const d=end-s;
  if(Math.abs(s-run.s)<.01)portal(upper,m,r,0,1);
  if(Math.abs(end-run.end)<.01)portal(upper,m,r,-d,-1);
  for(let step=0;step<d;step+=5){
    const a=-step,c=-Math.min(d,step+5);
    overburden(upper,r,m,run,s,a,c);
    for(let i=0;i<16;i++){
      const light=i<2||i>13;
      const tint=light?0x767a80:i%4===0?0x5c6066:0x55595f;
      const u=s%15-a,v=s%15-c;
      upper.panel([ring(i,a),ring(i+1,a),ring(i+1,c),ring(i,c)],tint,lining,
        [[u,height(i)],[u,height(i+1)],[v,height(i+1)],[v,height(i)]]);
    }
    for(const side of [-1,1]){
      const x=m+side*r;
      const z=(a+c)*.5;
      const u=s%15-a,v=s%15-c;
      b.panel([[x,-.75,c],[x,wallY,c],[x,wallY,a],[x,-.75,a]],0x818082,lining,
        [[v,-4.24],[v,wallY-3.49],[u,wallY-3.49],[u,-4.24]]);
      b.box(x-side*.064,.68,z,.108,2.27,a-c,0x92908c,'concrete');
      b.box(x-side*.07,1.581,z,.152,.108,a-c,0xe1dfb6,'paint');
      b.box(x-side*.49,-.164,z,.982,.417,a-c,0x99978f,'concrete');
      b.box(x-side*.944,.043,z,.14,.123,a-c,0xc0bda5,'paint');
      for(const y of [2.28,2.524,2.711])b.box(x-side*.093,y,z,.141,.081,a-c,0x363840,'steel');
    }
  }
  for(let i=Math.ceil(s/15);i*15<end;i++){
    const z=s-i*15;
    for(const side of [-1,1]){
      const x=m+side*r;
      b.box(x-side*.159,3.54,z,.227,.28,2.096,0x2b3136,'steel');
      b.box(x-side*.291,3.492,z,.071,.122,1.916,0xffefd7,'light');
      b.box(x-side*.139,2.505,z,.148,.729,.102,0x67696e,'steel');
      b.box(x-side*.936,.196,z,.071,.112,.13,0x99ddad,'light');
      if(i%5===0){
        b.box(x-side*.18,1.18,z,.265,1.559,1.201,0x353b3b,'rail');
        b.box(x-side*.344,1.18,z,.071,1.443,1.133,0xb64335,'paint');
        b.box(x-side*.391,1.399,z,.026,.153,.379,0xfff3e8,'light');
        b.box(x-side*.391,1.399,z,.027,.384,.151,0xfff3e8,'light');
      }
    }
  }
}

function viaduct(b,p,item){
  const {s,end,run}=item,m=-p.terrace,r=p.terrace+5.32;
  const d=end-s;
  for(let step=0;step<d;step+=4){
    const a=-step,c=-Math.min(d,step+4),z=(a+c)*.5;
    b.box(m,-.972,z,r*2,.762,a-c,0xaeaca4,'concrete');
    b.box(m,-1.839,z,r*1.31,1.1,a-c,0x8e8980,'concrete');
    for(const side of [-1,1]){
      const x=m+side*(r-.17);
      b.box(x,-.499,z,.377,1.207,a-c,0xc9c5b9,'concrete');
      b.box(x,-.221,z,.436,.139,a-c,0xa9a59e,'concrete');
      b.box(x,.133,z,.347,.083,a-c,0xd9d8c8,'paint');
      for(const y of [.411,.661,.881,1.107])b.box(x,y,z,.057,.063,a-c,0x728a92,'steel');
    }
  }
  for(let k=Math.ceil(s/2);k*2<end;k++){
    const z=s-k*2;
    for(const side of [-1,1]){
      const x=m+side*(r-.17);
      b.box(x,.612,z,.083,1.05,.083,0x677a81,'steel');
      b.box(x,.224,z,.158,.182,.123,0x596062,'steel');
    }
  }
  const span=run.end-run.s,n=Math.max(1,Math.round(span/35));
  for(let k=Math.max(1,Math.ceil((s-run.s)*n/span));k<n;k++){
    const pk=run.s+k*span/n;
    if(pk>=end)break;
    const z=s-pk;
    b.box(m,-2.682,z,r*1.27,.618,2.463,0x948f85,'concrete');
    for(const side of [-1,1]){
      const x=m+side*r*.338;
      b.box(x,-19.86,z,1.856,34.4,1.94,0x98958b,'concrete');
      b.box(x,-3.546,z,2.697,1.434,2.138,0xa4a299,'concrete');
      b.box(x,-2.876,z,3.475,.441,2.193,0xb8b3a5,'concrete');
    }
  }
}

function platform(b,p,item,station){
  const from=Math.max(item.s,station.s),end=Math.min(item.end,station.end);
  if(end<=from)return;
  const y=p.gauge===1000?.54:.68;
  const edge=p.gauge===1000?1.49:1.756;
  for(let at=from;at<end;at+=4){
    const d=Math.min(4,end-at),z=item.s-at-d/2;
    b.box(edge+2.142,y*.5-.251,z,4.284,y+.478,d,0x99958d,'concrete');
    b.floor(edge+2.141,y,z,4.284,d,0xbdb9ad,'concrete');
    b.floor(edge+.247,y+.006,z,.48,d,0xe3e0d1,'paint');
    b.floor(edge+.557,y+.009,z,.14,d,0xebbc24,'paint');
    b.floor(edge+.981,y+.009,z,.43,d,0xcfcbbe,'paint');
    b.box(edge+.034,y-.067,z,.094,.133,d,0xd9d7c8,'paint');
    const x=edge+2.714;
    b.box(x,4.36,z,2.969,.195,d,0x737776,'steel');
    b.box(x-1.48,4.281,z,.08,.374,d,0xb9c2c2,'paint');
    b.box(x-1.139,4.211,z,.084,.093,d,0xfff4dd,'light');
  }
  for(let i=Math.ceil((from-station.s)/8);station.s+i*8<end;i++){
    const z=item.s-station.s-i*8;
    const x=edge+3.446;
    b.box(x,2.449,z,.19,3.751,.148,0x768089,'steel');
    b.box(x-.672,4.102,z,2.51,.182,.166,0x4f565c,'steel');
    b.beam([x,3.233,z],[x-1.622,4.024,z],.086,.096,0x525b60,'steel');
    if(i%4===1){
      b.box(x-.176,2.676,z,.123,.719,4.117,0x233d5b,'paint');
      b.sign(x-.245,2.677,z,4.02,.656,station.name,-pi*.5,
        {bg:'#153966',fg:'#ffffff',fontSize:.548,weight:730});
      b.box(x-.248,2.291,z,.097,.113,4.02,0x8bd061,'paint');
    }else if(i%4===2){
      b.box(x-.351,1.149,z,.52,.082,2.106,0x858f9b,'steel');
      b.box(x-.111,1.334,z,.084,.371,2.106,0x8b96a3,'steel');
      for(const a of [-1,1])b.box(x-.324,.92,z+a*.761,.142,.487,.106,0x515e67,'steel');
    }
  }
}

function milestone(b,item){
  for(let km=Math.ceil(item.s/1000);km*1000<item.end;km++){
    if(km<0||item.stations.length||item.run)continue;
    const z=item.s-km*1000,x=3.16;
    b.box(x,.54,z,.092,2.222,.062,0x8a8b86,'steel');
    b.box(x,1.7,z,.752,.916,.079,0xe2e1d7,'paint');
    b.sign(x,1.846,z+.046,.683,.481,String(km),0,{bg:'#f3f1e8',fg:'#182535',fontSize:.74,weight:730});
    b.sign(x,1.455,z+.046,.683,.272,'0',0,{bg:'#192433',fg:'#fffef2',fontSize:.82});
  }
}

function partition(axis,profile){
  const boundaries=new Set([-1240,0,axis.end,axis.end+1240+profile.length]);
  for(const row of [...axis.sections,...axis.runs])for(const x of [row.s,row.end]){
    if(x>=0&&x<=axis.end)boundaries.add(x);
  }
  const stops=profile.freight?[]:axis.calls.map(stop=>{
    const length=Math.max(108,profile.length+35);
    return {s:stop.s-length+10,end:stop.s+10,name:stop.nombre||'Estación'};
  });
  const marks=[...boundaries].sort((a,b)=>a-b),parts=[];
  for(let i=1;i<marks.length;i++){
    const end=marks[i],begin=marks[i-1];
    if(end-begin<.001)continue;
    const sample=limit((begin+end)*.5,0,axis.end-.001);
    const description=trackSection(profile,axis.section(sample));
    const run=axis.works((begin+end)*.5);
    for(let s=begin;s<end;s+=270){
      const to=Math.min(end,s+270);
      if(to-s<.001)continue;
      const stations=stops.filter(q=>q.s<to&&q.end>s);
      parts.push({s,end:to,profile:description,run:run?.type?run:null,stations});
    }
  }
  return parts;
}

// Keep only the geometry that can be seen. Disposing instanced attributes is
// essential for long playback; shared meshes, textures and shaders survive.
function drop(node){
  node.removeFromParent();
  node.traverse(mesh=>{
    if(mesh.isInstancedMesh)mesh.dispose();
    else mesh.geometry?.dispose();
  });
  node.clear();
}

export function trackWorks(look,profile,axis,shape,fade){
  const group=new T.Group();
  group.name='Infraestructura del recorrido';
  const parts=partition(axis,profile),loaded=new Map();
  const front=look.software?655:1100;
  const close=look.software?146:231;
  const matrix=new T.Matrix4(),frustum=new T.Frustum(),bounds=new T.Box3(),point=new T.Vector3(),p={};
  let mark=-Infinity,site=null;
  function build(item,near){
    const b=new Batch(look,'PK '+(item.s/1000).toFixed(3));
    const poles=new Batch(look,'Postes de línea');
    const roof=new Batch(look,'Bóveda y monte');
    function piece(s,end){
      if(end-s<.02)return;
      const current={...item,s,end};
      const p=item.profile,work=item.run?.type||0;
      b.at(0,0,item.s-s,0,()=>{
        poles.at(0,0,item.s-s,0,()=>buildSpan(b,p,s,end,work,near,item.stations,poles));
        if(work===1)roof.at(0,0,item.s-s,0,()=>bore(b,p,current,roof));
        if(work===2)viaduct(b,p,current);
        milestone(b,current);
        if(work!==1)for(const station of item.stations)platform(b,p,current,station);
      });
    }
    if(site&&item.s<site.exit&&item.end>site.entry){
      piece(item.s,site.entry);piece(site.exit,item.end);
    }else piece(item.s,item.end);
    const node=b.finish(),supports=poles.finish();
    node.add(supports);
    if(item.run?.type===1){node.userData.upper=roof.finish();node.add(node.userData.upper)}
    if(!near)node.traverse(m=>{m.castShadow=false});
    shape.apply(node);
    fade.apply(supports);
    node.userData.near=near;
    group.add(node);loaded.set(item,node);
    return node;
  }
  function refresh(s){
    const min=s-profile.length-front,max=s+front;
    for(const [item,node] of loaded){
      if(item.end<min-90||item.s>max+90){drop(node);loaded.delete(item)}
    }
    let a=0,b=parts.length;
    while(a<b){
      const mid=(a+b)>>>1;
      if(parts[mid].end<min)a=mid+1;
      else b=mid;
    }
    for(let i=a;i<parts.length&&parts[i].s<max;i++){
      const item=parts[i],node=loaded.get(item);
      const near=item.s<s+close&&item.end>s-profile.length-close;
      if(node&&node.userData.near===near)continue;
      if(node)drop(node);
      build(item,near);
    }
    mark=s;
  }
  return {group,station(next){
    if(next===site)return;
    for(const [item,node] of loaded){
      if(site&&item.s<site.exit&&item.end>site.entry||next&&item.s<next.exit&&item.end>next.entry){
        drop(node);loaded.delete(item);
      }
    }
    site=next;mark=-Infinity;shape.station(site);
  },cut(enabled,camera,s){
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(matrix,camera.coordinateSystem);
    for(const [item,node] of loaded){
      if(node.userData.upper)node.userData.upper.visible=!enabled;
      bounds.makeEmpty();
      const n=Math.max(1,Math.ceil((item.end-item.s)/38));
      for(let k=0;k<=n;k++){
        axis.local(s-item.s-k*(item.end-item.s)/n,p);
        bounds.expandByPoint(point.set(p.x,p.y,p.z));
      }
      const side=item.run?.type===1?52:16;
      bounds.min.x-=side;bounds.max.x+=side;
      bounds.min.y-=item.run?.type===2?40:4;
      bounds.max.y+=item.run?.type===1?29:12;
      bounds.min.z-=side;bounds.max.z+=Math.max(side,59);
      node.visible=frustum.intersectsBox(bounds)||bounds.distanceToPoint(camera.position)<27;
    }
  },move(s){
    if(Math.abs(s-mark)>18)refresh(s);
    for(const [item,node] of loaded)node.position.z=s-item.s;
  },dispose(){for(const node of loaded.values())drop(node);loaded.clear()}};
}
