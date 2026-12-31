import * as T from './vendor/three.js';
import {Batch,span,centers,blend,tone} from './geometry.js';
import {vehicleFor,liveryMaterial} from './liveries.js';
import {clamp} from './layout.js';
import {canvasOf,drawnTexture} from './materials.js';
import {drawBadge} from '../red/galleta.js';

// The driving profile is a loft of measured-scale, curved cross sections.
// (distance along the cab, half-width, lower edge, roof relative to the body).
// The cab is a distinct form for each family; the S-112's low beak, for
// example, does not share the Velaro or the flat-front commuter profile.
const curves={
  velaro:[[0,.012,.99,.204],[.018,.23,.79,.243],[.062,.422,.62,.284],[.123,.573,.523,.332],[.206,.701,.467,.413],[.313,.79,.457,.5],[.439,.864,.45,.65],[.575,.924,.46,.812],[.698,.963,.46,.919],[.8,.985,.46,.974],[.91,.996,.46,.996],[1,1,.46,1]],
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
  CAB=0x111d29,GLAZE=0x182737;
function lerp(a,b,t){return a+(b-a)*t}
function interpolate(arr,t) {
  let i=1;
  while(i<arr.length-1&&t>arr[i][0])i++;
  const p=arr[i-1],q=arr[i],f=clamp((t-p[0])/(q[0]-p[0]),0,1);
  return [t,lerp(p[1],q[1],f),lerp(p[2],q[2],f),lerp(p[3],q[3],f)];
}

const work=new T.Vector3();
class Skin {
  constructor(v,material){
    this.v=v;this.material=material;this.p=[];this.uv=[];this.ix=[];
  }
  car(b,length,height,end,detail){
    const v=this.v,w=v.width*.5;
    const rings=end?curves[v.nose].map(([t,r,lo,hi])=>[t*v.cab,r,lo,.46+(height-.46)*hi]):
      [[0,.951,.494,height-.09],[.084,.991,.468,height-.024],[.228,1,.46,height]];
    rings.push([length-.22,1,.46,height],[length-.084,.989,.468,height-.018],[length,.956,.492,height-.071]);
    const profile=detail?sections:sections.filter((_,i)=>[0,2,4,6,8,10,12,14,16].includes(i));
    for(const side of [-1,1]){
      const row=(end?0:2)+(side>0?1:0);
      const n=profile.length;
      for(let j=0;j<rings.length;j++){
        const [z,r,lo,hi]=rings[j];
        for(let i=0;i<n;i++){
          const [a,t]=profile[i],x=side*w*r*a,y=lerp(lo,hi,t);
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

function patch(b,pt,side,a,z1,z2,u1,u2,color,mat,expand=.017,max=5) {
  let previous;
  for(let i=0;i<=max;i++){
    const t=i/max,z=a*lerp(z1,z2,t);
    const from=typeof u1==='function'?u1(t):u1;
    const to=typeof u2==='function'?u2(t):u2;
    const current=[];
    const n=max===1?1:Math.max(3,Math.round((to-from)*1.25));
    for(let j=0;j<=n;j++)current.push(pt(z,lerp(from,to,j/n),side,expand));
    if(previous){
      const size=Math.max(previous.length,current.length)-1;
      for(let j=0;j<size;j++){
        const prev=k=>previous[Math.round(k*(previous.length-1)/size)];
        const next=k=>current[Math.round(k*(current.length-1)/size)];
        b.panel([prev(j),prev(j+1),next(j+1),next(j)],color,mat);
      }
    }
    previous=current;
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
  for(const s of [-1,1]){
    const windshield=t=>low+Math.pow(2*t-1,2)*.86;
    patch(b,pt,s,a,front-.013,back+.015,t=>windshield(t)-.65,16,BLACK,'window',.026,detail?8:4);
    patch(b,pt,s,a,front,back,windshield,15.92,CAB,'window',.05,detail?8:4);
    // Fitted pilot's side window and the swept dark mask around it.
    const maskStart=front+.065;
    patch(b,pt,s,a,maskStart,.975,t=>9.71-2.36*Math.min(1,t*3),t=>12.25-2.77*t,BLACK,'window',.027,detail?8:3);
    patch(b,pt,s,a,maskStart+.105,.922,t=>8.18-.6*t,t=>10.26-.84*t,GLAZE,'window',.057,detail?6:3);
    if(detail){
      const glassTop=pt(a*back,12.5,s,.07);
      b.tube(pt(a*front,13.3,s,.08),glassTop,.013,0x74828f,'metal');
      const p=pt(a*front,14.4,s,.087),q=pt(a*(back-.077),13.3,s,.087);
      b.tube(p,q,.017,BLACK);b.tube(q,pt(a*(back-.1),15.75,s,.08),.018,BLACK);
      b.tube(pt(a*.71,7.77,s,.061),pt(a*.717,9.78,s,.065),.035,0x363938);
    }
    // Lamp housings have visible bezels, light cores, and red markers on the
    // rear cab. They do not spawn a heavyweight point light per vehicle.
    const lf=t=>9.67-1.6*t,lt=t=>10.77-1.76*t;
    patch(b,pt,s,a,o1,o2,t=>lf(t)-.44,t=>lt(t)+.3,0x263244,'metal',.039,4);
    const lamp=rear?0xf2412e:0xfff5cc;
    patch(b,pt,s,a,o1+.012,o2-.018,lf,lt,lamp,'light',.069,4);
    if(detail){
      b.ball(...pt((o1+.041)*a,10.08,s,.079),.073,.089,.129,lamp,'light');
      const j=pt(.858*a,7.23,s,.01);
      b.ball(...j,.124,.092,.271,0x4f5356,'metal');
      b.tube(pt(a*.76,6.51,s,.017),pt(a*.952,6.41,s,.017),.014,STEEL,'metal');
    }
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
  }else{
    b.ball(0,1.062,.066,.288,.154,.156,v.enamel,'train');
    if(detail){
      b.tube([-.24,1.02,.021],[.24,1.02,.021],.016,0x575258,'paint');
      b.ball(0,1.217,.107,.177,.054,.072,lamp,'light');
    }
  }
}

function sideWindow(b,x,y,z,w,h,side,detail,tint){
  const yaw=side*Math.PI*.5;
  if(!detail){
    b.wall(x,y,z,w,h,tint,'window',yaw);return;
  }
  // Chamfered corners and a rubber bead around the smoked glazing.
  function octagon(dx,dw,dh,r,col,mat){
    const q=w*.5+dw,p=h*.5+dh;
    b.panel([[-q+r,-p],[q-r,-p],[q,-p+r],[q,p-r],[q-r,p],[-q+r,p],[-q,p-r],[-q,-p+r]]
      .map(([u,v])=>[x+dx*side,y+v,z-side*u]),col,mat,Array(8).fill([0,0]));
  }
  octagon(0,.035,.035,.101,0x0d1520,'paint');
  octagon(.016,0,0,.083,tint,'window');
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
  const gauge=v.width<2.6?.5:v.family==='ave'||v.family==='avant'||v.family==='avlo'?.718:.835;
  b.box(0,.525,z,1.87,.461,2.97,0x272d32,'steel');
  if(!detail)return;
  for(const a of [-1,1]) {
    const p=z+a*1.07;
    b.tube([-gauge-.12,.421,p],[gauge+.12,.421,p],.13,0x474a4c,'steel','column');
    for(const s of [-1,1]){
      const x=s*gauge;
      b.tube([x-.087,.42,p],[x+.087,.42,p],.42,0x6b6460,'rail','column');
      b.tube([x+s*.084,.42,p],[x+s*.157,.42,p],.344,RUBBER,'steel','column');
      b.tube([x+s*.14,.42,p],[s*1.094,.42,p],.135,0x665c56,'steel','column');
      b.box(s*1.021,.52,p,.239,.226,.404,0x4e5053,'steel');
      b.column(s*1.042,.656,p,.119,.26,0x303038,'steel');
    }
    b.box(a*.982,.697,z,.22,.187,2.46,0x434844,'steel');
    b.column(a*1.02,.641,z,.216,.263,0x383c3e,'metal');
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
  if(end||v.car>16)bogie(b,end?Math.max(2.42,v.cab*.827):2.42,v,detail);
  bogie(b,L-(v.car<16?1.007:2.42),v,detail);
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
  if((power&&end)||(!v.power&&(index===1||(count>5&&index===count-2))))
    pantograph(b,L-3.117,H,detail);
  if(detail){
    centers(from+.71,L-1.28,3.8,(z,step)=>{
      b.box(0,.582,z,2.09,.379,step*.831,0x4a4649,'steel');
      for(const s of [-1,1])b.box(s*1.037,.569,z,.074,.26,step*.765,0x37383f,'rail');
    });
  }
}

const separation=.32;
const trainLength=(v,count)=>2*v.head+(count-2)*v.car+(count-1)*separation;
export function stockFor(row,date,available){
  const v=vehicleFor(row,date);
  let count=v.count;
  while(count>2&&trainLength(v,count)>available)count--;
  return {v,count,length:trainLength(v,count),key:v.key+'.'+count};
}

// One mesh for all curved bodywork, repeated fittings via hardware instancing.
// A near-camera version adds extra detailing around the cab and first cars.
export function makeTrain(look,stock,quality=1){
  const {v,count,length}=stock;
  const b=new Batch(look,v.label+' · '+v.model.toUpperCase());
  const skin=new Skin(v,liveryMaterial(look,v));
  let offset=0;
  for(let i=0;i<count;i++){
    const rear=i===count-1,end=!i||rear,L=end?v.head:v.car;
    const H=!end&&v.power&&!v.double?v.height-.31:v.height;
    const detail=quality>1||quality===1&&(i<=1||rear);
    b.at(0,0,rear?offset+L:offset,rear?Math.PI:0,()=>{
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
