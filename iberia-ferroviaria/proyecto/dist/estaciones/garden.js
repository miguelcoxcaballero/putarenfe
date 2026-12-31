import {footprint,TAU,tone,blend,span,centers} from './geometry.js';
import {seeded} from './layout.js';
import {bench,signBox} from './infrastructure.js';

const leafPalette=[0x304c29,0x45732d,0x647735,0x36592d,0x406932,0x879a3c,0x375934];
const frondPalette=[0x698039,0x4c762f,0x789244,0x739045,0x396232,0x315832,0x447f43];
function pick(r,colors){return colors[Math.floor(r()*colors.length)]}
const mulch=0x594a35,stone=0xaf9e87;

function frond(b,point,angle,length,width,rise,droop,color,cut,n){
  const c=Math.cos(angle),s=Math.sin(angle);
  const p=(u,lateral,h=0)=>{
    const l=length*u;
    const y=point[1]+rise*Math.sin(u*Math.PI*.82)-droop*u*u;
    return [point[0]+c*l-s*lateral,y+h,point[2]+s*l+c*lateral];
  };
  let center=point,L=center,R=center;
  for(let i=1;i<=n;i++){
    const u=i/n;
    const w=width*Math.pow(Math.sin(Math.PI*u),.69);
    const l=p(u,-w,-w*.31),r=p(u,w,-w*.254),v=p(u,0);
    const deep=tone(color,.63+.37*u),light=tone(color,1.08+.48*u);
    if(cut){
      const before=(i-1)/n;
      const mid=p(before+.35/n,0);
      const q=width*Math.pow(Math.sin(Math.PI*Math.min(1,u+.03)),.63);
      const a=p(u+.065,-q,-q*.391),e=p(u+.065,q,-q*.464);
      b.panel([center,mid,a,l],[deep,light,deep,light],'leaf');
      b.panel([center,mid,e,r],[light,deep,light,deep],'leaf');
      b.beam(center,v,.052,.045,0x81934f,'leaf');
    }else{
      b.panel([center,v,l,L],[deep,light,deep,deep],'leaf');
      b.panel([center,R,r,v],[light,light,deep,light],'leaf');
    }
    center=v;L=l;R=r;
  }
}
function palm(b,x,z,h,rand){
  const dx=(rand()-.5)*h*.19,dz=(rand()-.5)*h*.11;
  const r=.179+h*.0091,y=.32;
  const top=[x+dx,y+h,z+dz];
  let prev=[x,y,z];
  const slices=b.detailed?9:5;
  for(let j=1;j<=slices;j++){
    const t=j/slices,k=t*t;
    const p=[x+dx*k,y+h*t,z+dz*k];
    b.tube(prev,p,r*(1.17-.31*t),tone(0x826341,.63+rand()*.45),'paint','taper');
    if(b.detailed){
      b.column(p[0],p[1]-.08,p[2],r*(1.235-.27*t),.091,0x5d462e,'paint','tube');
      b.column(p[0],p[1]-.27,p[2],r*(1.174-.24*t),.052,0x473d2a,'paint','tube');
    }
    prev=p;
  }
  b.ball(top[0],top[1]-.26,top[2],.737,1.321,.757,0x614d29,'leaf','oval');
  const count=b.detailed?15:10;
  for(let i=0;i<count;i++){
    const angle=i*2.399+rand()*.425;
    const t=i/count,k=.714+rand()*.32;
    const length=(2.576+h*.183)*k*(1-.287*t);
    const a=pick(rand,frondPalette);
    frond(b,top,angle,length,.33+rand()*.488,.737+2.158*t,(1-t)*2.814,a,
      b.detailed&&i%3!==0,b.detailed?11:5);
  }
  b.contact(x,.334,z,h*.952,h*.743,.64);
}
function fern(b,x,z,size,random){
  const y=.32;
  const n=b.detailed?7:4;
  for(let i=0;i<n;i++){
    const angle=i*TAU/n+random()*.458;
    const k=size*(.72+random()*.513);
    const c=pick(random,leafPalette);
    if(b.detailed)frond(b,[x,y,z],angle,k*.792,k*.207,k*.867,k*.151,c,false,4);
    else {
      const px=x+Math.sin(angle)*k*.31,pz=z+Math.cos(angle)*k*.31;
      b.ball(px,y+k*.524,pz,k*.446,k*1.339,k*.292,c,'leaf','leaf',angle,.639);
    }
  }
}

function bed(b,x,z,w,d,rand){
  const h=.313;
  b.box(x,h*.5,z,w,h,d,mulch,'paint');
  for(const s of [-1,1]){
    b.box(x+s*w*.5,.249,z,.343,.509,d+.283,stone,'paint');
    b.box(x+s*w*.5,.535,z,.398,.086,d+.329,0xab9d86,'floor');
    b.box(x,.251,z+s*d*.5,w,.493,.303,stone,'paint');
    b.box(x,.535,z+s*d*.5,w+.265,.086,.402,0xb7a58d,'floor');
  }
  const palms=Math.max(1,Math.round(d/8.51));
  for(let i=0;i<palms;i++){
    const side=i%2?1:-1;
    const px=x+side*w*(.038+rand()*.235),pz=z+d*((i+.5)/palms-.5);
    palm(b,px,pz,5.489+rand()*8.939,rand);
  }
  const count=Math.floor(w*d*(b.detailed?.162:.102));
  for(let i=0;i<count;i++){
    const px=x+(rand()-.5)*(w-1.11),pz=z+(rand()-.5)*(d-1.11);
    const k=.491+rand()*1.651;
    b.ball(px,h+k*.55,pz,2.214*k,k*1.267,k*1.764,pick(rand,leafPalette),'leaf',b.detailed?'lowball':'leaf');
    if(i%(b.detailed?2:4)===0)fern(b,px,pz,k*1.57,rand);
  }
  for(const s of [-1,1]){
    centers(z-d*.475,z+d*.475,2.52,(q)=>{
      fern(b,x+s*w*.399,q,.71+.83*rand(),rand);
    });
  }
}

export function tropicalGarden(b,r) {
  const rand=seeded('invernadero'+r.x);
  const {w,d}=r;
  footprint(b,r,()=>{
    if(w<16||d<35){
      bed(b,0,0,w,d,rand);return;
    }
    const a=d*.5-2.21,k=w*.391;
    for(const s of [-1,1]){
      const x=s*(w*.5-k*.5);
      const plot=(lo,hi)=>bed(b,x,(hi+lo)/2,k,hi-lo,rand);
      plot(-a,-d*.113);
      plot(-d*.061,d*.176);
      if(s>0)plot(d*.214,a);
      else {
        const lo=d*.224,hi=a,depth=hi-lo,z=(hi+lo)*.5;
        const pool=k*.697;
        bed(b,x-k*.378,z,k*.228,depth,rand);
        const mid=x+k*.132;
        b.box(mid,.19,z,pool,.372,depth,0x425653,'paint');
        b.floor(mid,.382,z,pool-.471,depth-.452,0x396459,'window');
        for(const t of [-1,1]){
          b.box(mid+t*pool*.5,.274,z,.402,.551,depth+.391,stone,'floor');
          b.box(mid,.274,z+t*depth*.5,pool,.551,.402,stone,'floor');
        }
        for(let i=0;i<34;i++){
          const px=mid+(rand()-.5)*(pool-.92),pz=z+(rand()-.5)*(depth-1.128);
          b.column(px,.401,pz,.139+rand()*.279,.024,pick(rand,leafPalette),'leaf','tube');
        }
      }
      centers(-d*.417,d*.417,13.43,z=>{
        bench(b,s*(w*.5+1.414),0,z,s*Math.PI*.5,5,0x455b51,true);
        b.column(s*(w*.5+.664),.614,z+2.924,.062,1.224,0x57534c,'metal');
        b.column(s*(w*.5+.664),1.248,z+2.924,.152,.172,0xf4dfa3,'light');
      });
    }
    b.floor(0,.012,0,w*.155,d-.82,0xdbcfb9,'concrete');
    for(const side of [-1,1])b.floor(side*w*.082,.025,0,.137,d-.824,0xb8945f,'floor');
    for(const s of [-1,1]){
      const z=s*(d*.5-1.213);
      signBox(b,0,1.063,z,3.456,.618,'Jardín tropical',0,
        {bg:'#23433d',band:'#af984d',fg:'#f0ebdc',fontSize:.629});
      for(const q of [-1,1])b.box(q*1.344,.47,z,.087,.943,.086,0x29443c,'metal');
    }
  });
}
