import * as T from './vendor/three.js';
import {Batch,span,centers,blend,tone} from './geometry.js';
import {vehicleFor,liveryMaterial} from './liveries.js';
import {clamp} from './layout.js';
import {canvasOf,drawnTexture} from './materials.js';
import {driverCab,fairing,carriageGlass} from './glazing.js';
import {drawBadge} from '../red/galleta.js';

// The driving profile is a loft of measured-scale, curved cross sections.
// (distance along the cab, half-width, lower edge, roof relative to the body).
// The cab is a distinct form for each family; the S-112's low beak, for
// example, does not share the Velaro or the flat-front commuter profile.
const curves={
  velaro:[[0,.012,1.214,.238],[.009,.231,.924,.286],[.038,.454,.696,.333],[.096,.616,.539,.381],[.186,.749,.465,.454],[.291,.806,.451,.542],[.419,.869,.45,.69],[.557,.918,.46,.845],[.686,.958,.46,.925],[.8,.985,.46,.973],[.91,.996,.46,.995],[1,1,.46,1]],
  duck:[[0,.03,1.04,.2],[.02,.37,.784,.219],[.067,.566,.56,.248],[.135,.69,.474,.286],[.26,.775,.45,.34],[.39,.832,.45,.399],[.485,.879,.46,.465],[.57,.907,.46,.58],[.665,.94,.46,.749],[.75,.97,.46,.903],[.839,.99,.46,.98],[.942,1,.46,1],[1,1,.46,1]],
  avr:[[0,.014,.963,.21],[.024,.319,.725,.256],[.096,.515,.59,.312],[.197,.694,.477,.385],[.305,.811,.46,.476],[.405,.865,.46,.549],[.50,.9,.46,.673],[.623,.935,.46,.831],[.726,.961,.46,.94],[.836,.986,.46,.984],[.952,1,.46,1],[1,1,.46,1]],
  tgv:[[0,.12,.87,.179],[.021,.336,.694,.249],[.079,.535,.581,.298],[.185,.715,.49,.375],[.323,.875,.46,.469],[.43,.93,.46,.549],[.587,.98,.46,.81],[.694,.992,.46,.954],[.812,1,.46,.989],[1,1,.46,1]],
  pendolino:[[0,.095,.99,.224],[.023,.341,.745,.253],[.102,.584,.575,.318],[.23,.765,.486,.402],[.389,.857,.46,.531],[.525,.912,.46,.666],[.653,.944,.46,.828],[.762,.98,.46,.948],[.879,.993,.46,.994],[1,1,.46,1]],
  caf:[[0,.115,.86,.219],[.028,.432,.683,.293],[.086,.679,.516,.371],[.197,.806,.46,.446],[.346,.871,.46,.548],[.559,.934,.46,.751],[.69,.963,.46,.906],[.795,.98,.46,.972],[.9,.995,.46,.996],[1,1,.46,1]],
  civia:[[0,.193,.763,.266],[.038,.534,.602,.323],[.108,.742,.501,.393],[.199,.825,.46,.486],[.338,.898,.46,.627],[.48,.93,.46,.789],[.62,.965,.46,.913],[.74,.987,.46,.973],[.848,.998,.46,.995],[1,1,.46,1]],
  classic:[[0,.65,.68,.315],[.031,.754,.531,.441],[.094,.836,.486,.553],[.21,.915,.46,.689],[.386,.95,.46,.84],[.527,.965,.46,.94],[.658,.982,.46,.978],[.795,.998,.46,.996],[1,1,.46,1]]
};
// Profile from bottom centre to roof centre. Both sides are continuous apart
// from the sill, where a deliberate tangent break separates the skirt.
const sections=[[0,0],[.6,0],[.865,.014],[.938,.051],[.967,.115],[.989,.19],[.999,.288],
  [1,.422],[.997,.596],[.983,.739],[.958,.818],[.907,.893],[.827,.943],[.716,.973],
  [.552,.99],[.322,.998],[0,1]];
const BLACK=0x171d24,RUBBER=0x262930,STEEL=0x6a7077,ALLOY=0xb6b8bb,
  CAB=0x111d29;
function lerp(a,b,t){return a+(b-a)*t}
function interpolate(arr,t) {
  let i=1;
  while(i<arr.length-1&&t>arr[i][0])i++;
  const p=arr[i-1],q=arr[i],f=clamp((t-p[0])/(q[0]-p[0]),0,1);
  return [t,lerp(p[1],q[1],f),lerp(p[2],q[2],f),lerp(p[3],q[3],f)];
}

// Cubic interpolation with bounded tangents removes break lines on the
// long nose. Width and sill cannot overshoot either neighbouring section.
function smoothSections(rings,steps){
  if(steps<=1)return rings;
  const result=[];
  for(let i=0;i<rings.length-1;i++){
    const a=rings[Math.max(0,i-1)],p=rings[i],q=rings[i+1],b=rings[Math.min(rings.length-1,i+2)];
    const dz=q[0]-p[0];
    result.push(p);
    for(let j=1;j<steps;j++){
      const t=j/steps,m=t*t,n=m*t;
      const row=[lerp(p[0],q[0],t)];
      for(let k=1;k<4;k++){
        const d=q[k]-p[k];
        const slope=(l,r)=>d===0?0:d*clamp((r[k]-l[k])/(r[0]-l[0])*dz/d,0,2.1);
        row.push((2*n-3*m+1)*p[k]+(n-2*m+t)*slope(a,q)+(3*m-2*n)*q[k]+(n-m)*slope(p,b));
      }
      result.push(row);
    }
  }
  result.push(rings.at(-1));return result;
}
const trucks=(v,L,end)=>{
  const rear=L-(v.car<16?1.007:2.42);
  return end||v.car>16?[end?Math.max(2.42,v.cab*.797):2.42,rear]:[rear];
};
function wheelArches(profile,locations,length){
  const rings=[...profile];
  for(const z of locations)for(const d of [-1.908,-1.741,-1.556,1.556,1.741,1.908]){
    const p=z+d;
    if(p<.259||p>length-.239||profile.some(r=>Math.abs(p-r[0])<.026))continue;
    rings.push(interpolate(profile,p));
  }
  return rings.sort(([x],[y])=>x-y);
}
const work=new T.Vector3();
class Skin {
  constructor(v,material){
    this.v=v;this.material=material;this.p=[];this.uv=[];this.ix=[];
  }
  car(b,length,height,end,detail){
    const v=this.v,w=v.width*.5;
    let rings=end?smoothSections(curves[v.nose].map(([t,r,lo,hi])=>[t*v.cab,r,lo,.46+(height-.46)*hi]),detail?3:2):
      [[0,.951,.494,height-.09],[.084,.991,.468,height-.024],[.228,1,.46,height]];
    rings.push([length-.22,1,.46,height],[length-.084,.989,.468,height-.018],[length,.956,.492,height-.071]);
    const centers=trucks(v,length,end);
    rings=wheelArches(rings,centers,length);
    const profile=detail||end?sections:sections.filter((_,i)=>[0,2,4,6,8,10,12,14,16].includes(i));
    for(const side of [-1,1]){
      const row=(end?0:2)+(side>0?1:0);
      const n=profile.length;
      for(let j=0;j<rings.length;j++){
        const [z,r,lo,hi]=rings[j];
        const distance=Math.min(...centers.map(c=>Math.abs(z-c)));
        const lift=.564*clamp((1.908-distance)/.342,0,1);
        for(let i=0;i<n;i++){
          const [a,t]=profile[i],x=side*w*r*a;
          const base=lerp(lo,hi,t),y=base+lift*clamp((1.51-base)/1.05,0,1);
          const k=this.p.length/3;
          work.set(x,y,z).applyMatrix4(b.transform);
          this.p.push(work.x,work.y,work.z);
          // Keep the livery horizontal along the cab instead of projecting
          // stripes up its roof and down the other side.
          const h=clamp((height-y)/(height-.46),.006,.994);
          this.uv.push(side>0?1-z/length:z/length,1-(row+h)*.25);
          if(i&&j) {
            if(side>0)this.ix.push(k-n-1,k-n,k,k-n-1,k,k-1);
            else this.ix.push(k-n-1,k,k-n,k-n-1,k-1,k);
          }
        }
      }
    }
    const pt=(z,u,side,expand=.015)=>{
      // u walks along the upper half of the profile, in vertex units; this
      // produces glazing which sits immediately above the curved body shell.
      const k=Math.min(sections.length-2,Math.floor(u)),f=u-k;
      const a=sections[k],c=sections[k+1],x=lerp(a[0],c[0],f),y=lerp(a[1],c[1],f);
      const [,r,lo,hi]=interpolate(rings,z);
      return [side*(w*r*x+expand*x),lerp(lo,hi,y)+expand*Math.max(0,(y-.5)*2),z];
    };
    return pt;
  }
  attach(b){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    g.setIndex(this.ix);
    g.computeVertexNormals();g.computeBoundingSphere();
    const m=new T.Mesh(g,this.material);
    m.name='Carrocería · '+this.v.label;
    m.castShadow=true;m.receiveShadow=true;m.matrixAutoUpdate=false;
    b.group.add(m);
  }
}

function noseBadge(b,v,pt,front){
  const ink=v.family==='cercanias'?'#c91835':'#f8f6f1';
  const key='Galleta 2027 · '+ink;
  let mat=b.look.materials.get(key);
  if(!mat){
    const c=canvasOf(192,192),g=c.getContext('2d');
    drawBadge(g,4,4,184,ink);
    mat=new T.MeshBasicMaterial({map:drawnTexture(c,8),side:T.DoubleSide,
      toneMapped:false,transparent:true,depthWrite:false,alphaTest:.16});
    mat.name=key;mat.userData={noCast:true,order:5};b.look.materials.set(key,mat);
  }
  const short=v.cab<4;
  const z=v.cab*front*(short?.599:.653);
  const diam=short?.321:.464,run=diam*(short?.531:.899);
  const make=(u,t)=>{
    const localZ=z+(t-.5)*run,side=u<.5?1:-1;
    const x0=pt(localZ,15,side,.031)[0];
    const q=16-Math.abs((u-.5)*diam/x0);
    return pt(localZ,clamp(q,13,16),side,.032);
  };
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    const u=i*.25,t=j*.25;
    const uv=[[u,t],[u+.25,t],[u+.25,t+.25],[u,t+.25]];
    b.panel(uv.map(([x,y])=>make(x,y)),0xffffff,mat,uv);
  }
}

function cab(b,v,pt,rear,detail) {
  const shape=v.nose,a=v.cab;
  const flat=shape==='classic',local=v.local;
  const [front,back,low,o1,o2]=({
    classic:[.082,.446,11.06,.035,.16],civia:[.257,.61,10.26,.076,.25],
    caf:[.337,.665,10.21,.118,.275],duck:[.555,.72,10.8,.169,.33],
    avr:[.402,.674,10.57,.16,.315],tgv:[.422,.643,10.43,.119,.296],
    pendolino:[.411,.729,10.61,.14,.309]
  })[shape]||[.358,.682,10.43,.116,.273];
  driverCab(b,v,pt,rear,detail,[front,back,low,o1,o2]);
  if(detail)fairing(b,v,pt);
  for(const s of [-1,1]){
    if(v.power){
      // Narrow access door and roof grilles on dedicated power cars.
      const z=a+.43;
      b.box(s*(v.width*.5+.002),1.92,z,.03,1.95,.621,0x37323b,'paint');
      b.box(s*(v.width*.5+.02),1.92,z,.022,1.89,.57,v.enamel,'train');
      b.box(s*(v.width*.5+.044),2.394,z,.024,.57,.45,CAB,'window');
    }
  }
  if(v.modern)noseBadge(b,v,pt,front);
  const lamp=rear?0xeb312d:0xf4f5ea;
  if(flat||local){
    b.box(0,.881,.085,v.width*.61,.37,.244,RUBBER,'paint');
    b.box(0,.815,-.162,.272,.202,.462,0x4d565d,'steel');
    b.ball(0,.816,-.378,.39,.33,.15,BLACK,'steel');
    b.ball(0,1.368,.014,.26,.115,.107,lamp,'light');
  }
}

function sideWindow(b,x,y,z,w,h,side,detail,tint){
  const yaw=side*Math.PI*.5;
  const pane=carriageGlass(b.look);
  const c=blend(0xe4f0f3,tint,.114);
  if(!detail){
    b.wall(x,y,z,w,h,c,pane,yaw,[[0,0],[1,0],[1,1],[0,1]]);return;
  }
  // Chamfered corners and a rubber bead around the smoked glazing.
  function octagon(dx,dw,dh,r,col,mat){
    const q=w*.5+dw,p=h*.5+dh;
    const points=[[-q+r,-p],[q-r,-p],[q,-p+r],[q,p-r],[q-r,p],[-q+r,p],[-q,p-r],[-q,-p+r]];
    b.panel(points.map(([u,v])=>[x+dx*side,y+v,z-side*u]),col,mat,
      points.map(([u,v])=>[u/(q*2)+.5,v/(p*2)+.5]));
  }
  octagon(0,.035,.035,.101,0x0d1520,'paint');
  octagon(.016,0,0,.083,c,pane);
  b.wall(x+.019*side,y+h*.414,z,w*.917,.016,0x68676e,'metal',yaw);
}

function passengerSide(b,v,end,L,H,detail,index,side) {
  const x=v.width*.5,s=side,local=v.local,dd=v.double;
  const start=end?v.cab+.48:.42;
  const width=local?1.44:v.family==='regional'?1.26:.965;
  const talgo=v.car<15.5;
  const doors=local?[start+1.6,L-2.1]:talgo?[(index%2?L-1.01:start+.74)]:
    (end?[start+1.08,L-1.41]:[1.448,L-1.428]);
  if(local&&L-start>18.6)doors.splice(1,0,(start+L)*.5);
  const runs=[];
  let prev=start;
  for(const z of doors){
    const low=z-width*.5-.25,hi=z+width*.5+.25;
    if(low-prev>1.3)runs.push([prev,low]);
    prev=hi;
    const doorHeight=local?2.36:2.17;
    const deck=local?.61:.79,cy=deck+doorHeight*.5;
    const yaw=s*Math.PI*.5;
    b.box(s*x,cy,z,.044,doorHeight+.064,width+.089,BLACK,'paint');
    b.box(s*(x+.022),cy,z,.025,doorHeight,width,v.door,'train');
    for(let k=0;k<(local?2:1);k++){
      const dz=z+(local?(k?.25:-.25)*width:0);
      sideWindow(b,s*(x+.042),cy+.295,dz,width*(local?.33:.595),.704,s,detail,0x1b2c37);
    }
    if(local)b.wall(s*(x+.061),cy,z,.028,doorHeight,0x3e373c,'paint',yaw);
    b.box(s*(x+.035),deck-.036,z,.155,.066,width+.089,0xb7b9b8,'metal');
    if(detail){
      b.box(s*(x+.084),deck-.159,z,.24,.063,width,.7>deck?RUBBER:STEEL,'steel');
      b.box(s*(x+.064),cy-.216,z-.305*width,.058,.182,.056,0x46494f,'metal');
      b.box(s*(x+.062),cy+.15,z-.64*width,.037,.13,.115,0x44e99a,'light');
      b.sign(s*(x+.043),cy+.54,z-.82*width,.272,.278,String(index+1),yaw,
        {bg:'#161e2d',fg:'#ffd379',fontSize:.76});
    }
  }
  if(L-.48-prev>1.45)runs.push([prev,L-.48]);
  for(const [a,q] of runs){
    const n=Math.max(Math.round((q-a)/(local?2.2:1.955)),1);
    const d=(q-a)/n,ws=Math.min(d*(local?.76:.754),1.88);
    const y=.46+(H-.46)*.498;
    const tint=b.look.night?0x5d5145:0x182635;
    for(let i=0;i<n;i++){
      const z=a+(i+.5)*d;
      const color=blend(tint,b.look.night?0xf1c792:0x46647d,((i*7+index*11)%23)/90);
      if(dd){
        sideWindow(b,s*(x-.014),1.327,z,ws,.593,s,detail,color);
        sideWindow(b,s*(x-.027),3.12,z,ws,.662,s,detail,color);
      }else sideWindow(b,s*(x+.012),y,z,ws,local?.885:.762,s,detail,color);
    }
    if(detail&&q-a>2.66){
      const z=a+.633;
      b.wall(s*(x+.015),y-.689,z,1.394,.166,0x181b24,'window',s*Math.PI*.5);
      b.sign(s*(x+.022),y-.689,z,1.35,.138,v.label+'    '+String(index+1).padStart(2,'0'),s*Math.PI*.5,
        {bg:'#161e29',fg:'#ffd27c',weight:600,resolution:42});
    }
  }
}

function bogie(b,z,v,detail){
  const gauge=(v.gauge?v.gauge/2000:v.width<2.6?.5:['ave','avant','avlo','iryo','ouigo'].includes(v.family)?.7175:.834)+.0365;
  const narrow=v.width<2.6,k=narrow?.793:1;
  b.box(0,.657,z,1.944*k,.461,2.97,0x282e34,'steel');
  b.box(0,.906,z,2.159*k,.192,3.124,0x3f454a,'steel');
  for(const a of [-1,1]){
    const p=z+a*1.07;
    if(detail)b.tube([-gauge-.12,.421,p],[gauge+.12,.421,p],.13,0x474a4c,'steel','column');
    for(const s of [-1,1]){
      const x=s*gauge;
      b.tube([x-.087,.42,p],[x+.087,.42,p],.42,0x615e5d,'rail',detail?'wheel':'tube');
      if(!detail)continue;
      b.tube([x+s*.084,.42,p],[x+s*.157,.42,p],.344,RUBBER,'steel','wheel');
      b.tube([x+s*.14,.42,p],[s*1.094*k,.42,p],.135,0x665c56,'steel','column');
      const axle=s*1.102*k;
      b.tube([axle-s*.06,.42,p],[axle+s*.094,.42,p],.211,0x424649,'steel','column');
      b.tube([axle+s*.094,.42,p],[axle+s*.117,.42,p],.106,0x73706a,'metal','column');
      b.box(s*1.043*k,.55,p,.226,.196,.495,0x515459,'steel');
      b.column(s*1.052*k,.763,p,.12,.329,0x303038,'steel');
      if(b.detailed)for(let j=0;j<4;j++)b.column(s*1.052*k,.646+.073*j,p,.139,.032,0x656365,'rail');
    }
    const x=a*1.116*k;
    b.box(x,.728,z,.187,.241,2.46,0x343b40,'steel');
    b.column(x,.776,z,.216,.263,0x232729,'metal');
    b.column(x,.891,z,.236,.065,0x555452,'metal');
    for(const s of [-1,1]){
      b.box(x+a*.058,.492,z+s*.701,.117,.139,.562,0x4a4b49,'steel');
      b.tube([x,.817,z+s*.341],[x,.424,z+s*.926],.059,0x656667,'metal');
      b.tube([x,.74,z+s*.447],[x,.524,z+s*.81],.084,0x484742,'paint');
    }
  }
}

function pantograph(b,z,h,detail) {
  const y=h+.089,top=5.28; // Matches the contact wire at track level.
  b.box(0,y,z,1.34,.103,2.12,0x43454b,'steel');
  for(const s of [-1,1]){
    b.tube([s*.314,y+.081,z-.69],[s*.21,y+(top-y)*.51,z+.93],.041,0x812d22);
    b.tube([s*.21,y+(top-y)*.51,z+.93],[s*.39,top-.084,z-.25],.033,STEEL);
    b.tube([s*.378,top-.095,z-.423],[s*.378,top-.095,z-.063],.024,0x433f43);
    if(detail)for(const t of [-1,1])b.column(s*.53,y+.058,z+t*.656,.085,.15,0x803627);
  }
  for(const p of [z-.421,z-.071]){
    b.tube([-.838,top-.021,p],[.838,top-.021,p],.023,0x383438);
    for(const s of [-1,1])b.tube([s*.838,top-.021,p],[s*.977,top-.152,p],.019,STEEL);
  }
}

function carFittings(b,v,L,H,end,rear,index,detail,count) {
  const x=v.width*.5,u=end?v.cab*.84:1.49;
  const power=end&&v.power;
  b.box(0,.587,(u+L)*.5,1.83,.412,L-u-.264,0x353942,'steel');
  if(!power)for(const side of [-1,1])passengerSide(b,v,end,L,H,detail,index,side);
  for(const z of trucks(v,L,end))bogie(b,z,v,detail);
  if(!rear){
    // Bellows and articulated couplers fit the space between car ends.
    b.box(0,H*.525,L+.105,v.width*.854,H-.908,.461,BLACK,'cloth');
    if(detail)for(let k=0;k<4;k++){
      b.box(0,H*.529,L+.027+k*.088,v.width*.885,H-.856,.043,0x3c393c,'cloth');
    }
  }
  const from=end?v.cab+.6:1.2;
  b.box(0,H-.049,(from+L-.76)*.5,v.width*.554,.146,L-.76-from,0x7b7f82,'aluminium');
  const cool=power?2:1;
  for(let k=0;k<cool;k++){
    const z=lerp(from,L-.608,(k+.5)/cool);
    const length=power?2.96:3.64;
    b.box(0,H+.019,z,1.71,.172,length,0x7e8183,'steel');
    b.box(0,H+.109,z,1.57,.057,length-.14,0x4a4e54,'steel');
    if(detail){
      span(z-length*.44,z+length*.44,.214,p=>b.box(0,H+.142,p,1.49,.045,.066,0xa0a4a8,'aluminium'));
      for(const s of [-1,1])b.box(s*x*.61,H-.058,(from+L-.75)*.5,.083,.147,L-.86-from,ALLOY,'metal');
    }
  }
  if(!/^(r59|s33[34]|s594|s2400|s2700)/.test(v.model)&&((power&&end)||(!v.power&&(index===1||(count>5&&index===count-2)))))
    pantograph(b,L-3.117,H,detail);
  if(detail){
    centers(from+.71,L-1.28,3.8,(z,step)=>{
      b.box(0,.582,z,2.09,.379,step*.831,0x4a4649,'steel');
      for(const s of [-1,1])b.box(s*1.037,.569,z,.074,.26,step*.765,0x37383f,'rail');
    });
  }
}

const separation=.32;
const trainLength=(v,count)=>v.single?v.head+(count-1)*(v.car+separation):
  2*v.head+(count-2)*v.car+(count-1)*separation;
export function stockFor(row,date,available){
  const v=vehicleFor(row,date);
  if(row.gauge)v.gauge=Number(row.gauge);
  let count=v.count;
  while(count>2&&trainLength(v,count)>available)count--;
  return {v,count,length:trainLength(v,count),key:v.key+'.'+count};
}

// S-253 fallback for low bandwidth or a catalogue without the workshop pack.
// Each 60-foot flat carries three TEU, either 40+20 ft or 20+20+20 ft.
const colours=[0x944533,0x356369,0x39648a,0xd7d1c5,0xa04d39,0x315e4e];
export function containers(i){
  return (i%3===0?[1,1,1]:i%2===0?[2,1]:[1,2]).map((units,j)=>({
    units,colour:colours[(i*5+j*3)%colours.length]}));
}
function containerWagon(b,v,i,detail){
  const L=v.car;
  for(const z of [2.192,L-2.192])bogie(b,z,v,detail);
  b.box(0,1.076,L/2,2.77,.274,L,0x663832,'steel');
  for(const s of [-1,1]){
    b.box(s*1.32,.862,L/2,.136,.343,L*.664,0x5d3532,'steel');
    b.box(s*.921,.934,L+.138,.183,.263,.408,0x2a2c31,'steel');
    b.box(s*1.395,1.078,1.3,.014,.089,.587,0xf0c640);
  }
  let z=(L-18.288)*.5;
  for(const {units,colour} of containers(i)){
    const d=units*6.096-.043,mid=z+d*.5;
    b.box(0,2.512,mid,2.427,2.591,d,colour,'paint');
    for(const s of [-1,1]){
      for(const end of [-1,1])b.box(s*1.217,2.51,mid+end*(d*.5-.041),.108,2.601,.094,colour,'steel');
      if(detail){
        span(z+.24,z+d-.24,.28,u=>b.box(s*1.215,2.51,u,.067,2.323,.111,colour,'paint'));
        for(const x of [.22,.88])b.box(s*x,2.477,z+d+.015,.036,2.389,.039,0xa09d91,'aluminium');
        b.box(s*1.259,3.45,z+.7,.029,.263,.734,0xe6e1d3,'paint');
      }
    }
    z+=units*6.096;
  }
}

// One mesh for all curved bodywork, repeated fittings via hardware instancing.
// A near-camera version adds extra detailing around the cab and first cars.
export function makeTrain(look,stock,quality=1){
  const {v,count,length}=stock;
  const b=new Batch(look,v.label+' · '+v.model.toUpperCase());
  const skin=new Skin(v,liveryMaterial(look,v));
  let offset=0;
  for(let i=0;i<count;i++){
    const rear=i===count-1,end=!i||rear&&!v.single,L=end?v.head:v.car;
    const H=!end&&v.power&&!v.double?v.height-.31:v.height;
    const detail=quality>1||quality===1&&(i<=1||rear);
    b.at(0,0,rear&&end?offset+L:offset,rear&&end?Math.PI:0,()=>{
      if(v.freight&&i){
        containerWagon(b,v,i,detail&&i<3);
        b.contact(0,.027,L*.5,4.17,L*1.61,1);
        return;
      }
      const pt=skin.car(b,L,H,end,detail);
      if(end)cab(b,v,pt,rear,detail);
      carFittings(b,v,L,H,end,rear,i,detail,count);
      b.contact(0,.027,L*.5,4.17,L*1.61,1);
    });
    offset+=L+separation;
  }
  skin.attach(b);
  b.group.userData={length,family:v.family,model:v.model,count,quality};
  return b.finish();
}
