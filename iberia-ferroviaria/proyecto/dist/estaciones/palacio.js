// Madrid-Atocha. The 1892 street front, cast-iron screen, mansards, lawn
// and 1992 clock tower are separate constructions. Floor positions come
// from the public station record. Ornament is a procedural interpretation.
import {span,centers,blend,tone} from './geometry.js';
import {paired,worldPoint} from './structure.js';
import {bench,bin,signBox} from './infrastructure.js';

const iron=0x284142,steel=0x5d7173,coal=0x26373e,gray=0x9a9892,
  stone=0xbeb3a4,bronze=0xab8949,clay=0xbf754f,terra=0xd99466,lime=0xe6b186;
const pi=Math.PI;
export function rise(rx,base,peak,x){
  const y=peak-base,r=(rx*rx+y*y)/(2*y);
  return peak-r+Math.sqrt(Math.max(0,r*r-x*x));
}
function circle(b,x,y,z,rx,ry,radius,c,n=18){
  for(let i=0;i<n;i++){
    const a=pi*2*i/n,k=pi*2*(i+1)/n;
    b.beam([x+rx*Math.cos(a),y+ry*Math.sin(a),z],[x+rx*Math.cos(k),y+ry*Math.sin(k),z],radius*2,radius*2,c);
  }
}
function returnWall(b,x,z,h,w,col){
  b.box(x,h*.5,z,w,h,.372,col,'paint');
  b.box(x,.587,z,w+.083,1.173,.49,gray,'paint');
  b.box(x,1.218,z+.07,w+.113,.136,.628,stone,'paint');
}
function columns(b,x,z,bottom,h){
  const w=.43;
  b.column(x,bottom+h*.5,z,w*.28,h,terra,'paint');
  b.column(x,bottom+.231,z,w*.474,.443,clay,'paint');
  b.column(x,bottom+.496,z,w*.387,.171,lime,'paint');
  b.column(x,bottom+h-.249,z,w*.376,.469,clay,'paint');
  b.box(x,bottom+h-.061,z,w,.193,w,terra,'paint');
}
function twinWindow(b,x,z,w,bottom,h,pilaster=true){
  const center=bottom+h*.5;
  b.wall(x,center,z,w,h,[0x151f26,0x243b45,0x6a8491,0x445667],'window');
  b.box(x,bottom-.052,z+.082,w+.21,.174,.322,stone,'paint');
  b.box(x,bottom+h+.032,z+.063,w+.15,.168,.323,clay,'paint');
  for(const side of [-1,1]){
    const p=x+side*(w*.5+.047);
    b.box(p,center,z+.064,.128,h,.202,terra,'paint');
    b.box(p,center+h*.356,z+.12,.205,h*.287,.23,clay,'paint');
    b.box(p,bottom+.247,z+.083,.179,.433,.273,clay,'paint');
  }
  if(pilaster)columns(b,x,z+.174,bottom,h);
  else b.box(x,center,z+.067,.096,h,.131,coal,'steel');
  b.box(x,bottom+h*.776,z+.067,w,.088,.131,coal,'steel');
}
function frieze(b,w,h){
  for(const [dy,height,d,c] of [
    [-.968,.191,.668,clay],[-.722,.269,.53,terra],[-.535,.12,.622,clay],
    [-.384,.204,.697,lime],[-.233,.112,.823,clay],[-.076,.204,1.012,terra],
    [.082,.133,1.153,stone],[.42,.51,.671,clay],[.748,.16,.772,terra]]){
    b.box(0,h+dy,.094,w+.29,height,d,c,'paint');
  }
  if(b.detailed)centers(-w*.5,w*.5,.373,x=>{
    b.box(x,h-.667,.371,.143,.235,.176,lime,'paint');
  });
}
function face(b,w,h,panels,facade=true){
  const plinth=h*.102,deck=h*.459;
  b.wall(0,h*.5,0,w,h,0xffdac7,'brick');
  b.box(0,plinth*.49,.052,w,plinth,.306,gray,'paint');
  b.box(0,plinth,.107,w,.135,.362,stone,'paint');
  const dx=w/panels;
  for(let j=0;j<=panels;j++){
    const x=(j-panels*.5)*dx;
    if(j<panels){
      const size=dx*.619,c=x+dx*.5;
      twinWindow(b,c,.035,size,plinth+.182,deck-plinth-.951,false);
      twinWindow(b,c,.042,size*1.029,deck+.576,h-deck-2.441);
    }
    const mid=h*.458;
    b.box(x,mid,.147,.406,h*.904,.295,clay,'paint');
    b.box(x,plinth*.67,.183,.556,plinth*1.32,.414,stone,'paint');
    b.box(x,h-1.397,.192,.577,.676,.516,terra,'paint');
    b.box(x,h-1.148,.244,.727,.203,.611,lime,'paint');
    if(facade){
      for(const s of [-1,1])b.box(x+s*.141,mid+.2,.306,.06,h*.721,.071,terra,'paint');
      b.box(x,h+.699,.36,.712,.943,.552,clay,'paint');
      b.box(x,h+1.174,.392,.864,.154,.619,lime,'paint');
      b.ball(x,h+.78,.717,.484,.653,.139,terra,'paint');
      b.ball(x,h+.388,.598,.286,.376,.267,lime,'paint');
    }
  }
  for(const [dy,t,d,c] of [[-.257,.149,.534,clay],[.021,.384,.517,terra],[.288,.131,.587,lime]]){
    b.box(0,deck+dy,.139,w+.216,t,d,c,'paint');
  }
  frieze(b,w,h);
}

function mansard(b,w,d,h,length){
  const count=b.detailed?9:5;
  function ring(t){
    const shrink=2.14*(1-Math.cos(t*pi*.5));
    const a=w*.5-shrink,c=d*.5-shrink;
    const y=h+.594+2.35*Math.sin(t*pi*.5);
    return [[-a,y,-c],[a,y,-c],[a,y,c],[-a,y,c]];
  }
  let prev=ring(0);
  for(let j=0;j<count;j++){
    const next=ring((j+1)/count);
    for(let i=0;i<4;i++){
      const n=(i+1)%4;
      const uv=[[0,j*3.59/count],[length[i],j*3.59/count],
        [length[i],(j+1)*3.59/count],[0,(j+1)*3.59/count]];
      b.panel([prev[i],prev[n],next[n],next[i]],0x687a89,'slates',uv);
      b.beam(prev[i],next[i],.11,.12,steel);
    }
    prev=next;
  }
  b.floor(0,h+2.943,0,w-4.27,d-4.27,0x66767d,'slates');
  for(const s of [-1,1]){
    const z=s*(d*.5-2.1),y=h+3;
    b.box(0,y,z,w-4.1,.183,.199,iron,'steel');
    b.box(0,y+.329,z,w-4.165,.088,.11,iron,'steel');
    b.box(0,y+1.093,z,w-4.11,.093,.119,iron,'steel');
    span(-w*.5+2.11,w*.5-2.11,.47,(x,i,n)=>{
      const post=i===0||i===n;
      const height=post?2.203:1.425;
      b.box(x,y+height*.5,z,.055,height,.072,coal,'steel');
      b.ball(x,y+height,z,.124,.301,.119,iron,'metal');
      if(b.detailed){
        b.box(x+.179,y+.207,z,.229,.234,.047,iron,'steel',0,0,.785);
        for(const k of [-1,1])b.box(x+k*.123,y+1.205,z,.056,.321,.091,iron,'steel',0,0,-.669*k);
      }
    });
    if(s<0)signBox(b,0,y+.726,z-.063,w-4.409,.61,'MADRID · ZARAGOZA · ALICANTE',pi,
      {bg:'#243939',fg:'#b8b39f',fontSize:.76,weight:570},false);
    b.box(s*(w*.5-2.06),y+.118,0,.163,.269,d-4.28,iron,'metal');
  }
  centers(-w*.475,w*.475,w*.2,x=>{
    b.wall(x,h+1.064,-d*.5-.056,w*.136,.543,0x4c6168,'window',pi);
    b.box(x,h+1.348,-d*.5-.127,w*.146,.096,.292,iron,'metal');
    for(const s of [-1,1])b.box(x+s*w*.025,h+1.06,-d*.5-.147,.046,.541,.067,iron,'steel');
  });
}

export function palacioWing(base,b,layout,r){
  const {w,d,h}=r,rx=w*.5;
  const side=Math.sign(r.x-layout.halls.find(q=>q.style==='atocha-historic').x);
  const front=-d*.5-1.596,headDepth=15.821,start=front+headDepth,end=d*.5;
  const width=w+.253;
  paired(base,b,r,()=>{
    b.at(0,0,front,pi,()=>face(b,width,h,5));
    for(const s of [-1,1]){
      b.at(s*width*.5,0,front+headDepth*.5,s*pi*.5,()=>face(b,headDepth,h,5,false));
    }
    b.at(0,0,start,0,()=>face(b,w,h,5,false));
    b.at(0,0,front+headDepth*.5,0,()=>mansard(b,width,headDepth,h,[width,headDepth,width,headDepth]));
    const len=end-start,roofY=h-.641;
    b.at(side*rx,0,(start+end)*.5,side*pi*.5,()=>{
      b.wall(0,roofY*.5,0,len,roofY,0xffe6d3,'brick');
      b.box(0,.514,.053,len,.985,.381,gray,'paint');
      b.box(0,5.234,.137,len,.249,.398,terra,'paint');
      b.box(0,5.442,.159,len,.111,.463,lime,'paint');
      b.box(0,roofY-.285,.095,len,.466,.669,clay,'paint');
      centers(-len*.5,len*.5,4.489,(x,step)=>{
        const gl=(cy,height)=>b.wall(x,cy,.027,step*.556,height,
          [0x2d3e45,0x273b45,0x49616c,0x5a7075],'window');
        gl(2.92,3.8);gl(8.13,3.66);
        b.box(x,5.358,.066,.132,8.589,.124,iron,'steel');
        b.box(x-step*.5,5.761,.073,.359,10.854,.517,clay,'paint');
        b.box(x-step*.5,10.621,.107,.628,.529,.738,terra,'paint');
        b.box(x-step*.5,.676,.129,.484,1.368,.572,stone,'paint');
        if(b.detailed){
          twinWindow(b,x,.039,step*.556,5.857,3.702);
          b.box(x,4.374,.086,step*.638,.113,.242,terra,'paint');
        }
      });
    });
    b.at(0,0,end,0,()=>face(b,w,roofY,4,false));
    base.box(0,-.443,front+.808,width,.793,1.734,stone,'paint');
    b.box(0,roofY-.131,(start+end)*.5,w+.196,.271,len+.174,0x9d816d,'paint');
    for(const s of [-1,1]){
      const x=s*rx;
      b.panel([[x,roofY,end],[x,roofY,start],[0,roofY+1.849,start],[0,roofY+1.849,end]],
        0xd7e2dc,'clay');
      b.box(x,roofY+.076,(start+end)*.5,.257,.244,len+.511,0x92725e,'metal');
    }
    b.box(0,roofY+1.843,(start+end)*.5,.322,.179,len+.05,terra,'paint');
    b.panel([[-rx,roofY,end],[rx,roofY,end],[0,roofY+1.86,end]],0xbb6543,'paint');
    centers(start,end,12.72,z=>{
      base.box(side*(rx-.743),roofY*.5,z,.76,roofY,.607,0xb9684a,'paint');
      base.box(side*(rx-.743),.578,z,.911,1.139,.813,stone,'paint');
    });
  });
}

function cartouche(b,minute){
  const y=9.119;
  b.box(0,6.016,.299,7.611,.474,.667,steel,'steel');
  for(const s of [-1,1]){
    const tail=[s*3.465,6.297,.347],top=[s*.744,y+1.146,.421];
    b.panel([tail,[s*.173,6.299,.348],top],0x293f4b,'steel');
    b.beam(tail,top,.251,.253,iron);
    b.beam([s*.236,6.214,.468],[s*1.898,y-.546,.431],.218,.224,steel);
    circle(b,s*2.311,6.823,.52,.45,.398,.087,steel,11);
    for(let j=0;j<3;j++)b.box(s*(.261+j*.27),y+1.968,.507,.178,.664,.216,bronze,'metal',0,0,-s*(j+1)*.19);
  }
  b.box(0,y,.362,2.447,2.532,.5,iron,'steel');
  circle(b,0,y,.507,1.473,1.473,.177,steel,23);
  circle(b,0,y,.61,1.179,1.179,.073,bronze,24);
  b.sign(0,y,.674,2.257,2.257,String(Math.floor(minute)),0,{style:'clock',bg:'#263e47'});
  b.box(0,y+1.524,.563,1.439,.218,.348,bronze,'metal');
  b.box(0,y+1.753,.568,1.486,.148,.327,bronze,'metal');
}
export function palacioScreen(b,w,eave,h,minute){
  const rx=w*.5,floor=5.728;
  const height=x=>rise(rx,eave,h,x);
  const n=32,dx=w/n;
  // Violet-grey panes are glazed on both sides. A full-span UV frame keeps
  // reflections continuous through the cast-iron verticals.
  for(let i=0;i<n;i++){
    const x=-rx+dx*i,k=x+dx,y0=height(x),y1=height(k);
    const uv=[[i/n,0],[(i+1)/n,0],[(i+1)/n,(y1-floor)/(h-floor)],[i/n,(y0-floor)/(h-floor)]];
    b.panel([[x,floor,0],[k,floor,0],[k,y1,0],[x,y0,0]],i%2?0x9db5be:0x9fb7c8,'screen',uv);
    b.box(x,(floor+y0)*.5,.07,i%4?.113:.146,y0-floor,.246,iron,'steel');
    b.box(x+.084,(floor+y0)*.5,.182,.047,y0-floor,.074,steel,'steel');
    const p=[x,y0,.181],q=[k,y1,.181];
    b.beam(p,q,.516,.505,iron);
    b.beam([x,y0-.257,.49],[k,y1-.257,.49],.103,.079,steel);
    b.beam([x,y0-.889,.217],[k,y1-.889,.217],.161,.214,steel);
    b.beam([x,y0-.89,.212],[k,y1,.212],.071,.144,iron);
    if(i%4===0){
      b.box(x,y0+.327,.128,.071,1.134,.109,iron,'steel');
      b.ball(x,y0+.919,.128,.193,.274,.197,bronze,'metal');
    }
    const a=x+dx*.5,y=Math.min(y0,y1)-1.197;
    for(const s of [-1,1]){
      b.beam([a,y-.53,.139],[a+s*dx*.401,y+.23,.139],.066,.123,steel);
      if(b.detailed)b.beam([a,y+.81,.142],[a+s*dx*.41,y+.23,.142],.071,.104,steel);
    }
    if(b.detailed)b.box(a,(y+floor)*.5,.079,.045,y-floor,.084,iron,'steel');
  }
  for(let y=floor+1.486;y<h-.451;y+=1.486){
    const radius=(rx*rx+(h-eave)**2)/(2*(h-eave));
    const len=y<eave?w:2*Math.sqrt(Math.max(0,radius**2-(y-h+radius)**2));
    b.box(0,y,.064,len,.052,.085,0x4a606a,'steel');
  }
  b.box(0,floor-.13,.018,w,.67,.91,terra,'paint');
  b.box(0,floor+.18,.028,w,.164,1.04,stone,'paint');
  b.box(0,floor+.367,.032,w,.104,.81,iron,'metal');
  b.box(0,floor+.692,.067,w,.041,.107,steel,'metal');
  b.box(0,floor+1.184,.127,w,.068,.094,steel,'metal');
  span(-w*.49,w*.49,.647,x=>b.box(x,floor+.738,.129,.052,1.034,.082,iron,'metal'));
  const bays=11,step=w/bays;
  for(let i=0;i<bays;i++){
    const x=-rx+step*(i+.5),entrance=Math.abs(i-5)<2;
    const rw=step*.363;
    for(const s of [-1,1]){
      const p=x+s*(step*.5-rw*.5);
      b.wall(p,2.679,.014,rw,5.358,0xffd5bd,'brick');
      b.box(p,.458,.097,rw+.022,.911,.322,gray,'paint');
    }
    if(!entrance){
      b.wall(x,2.128,.025,step-rw*2,4.254,[0x2a343a,0x47535d,0x536571,0x486570],'window');
      b.box(x,2.123,.067,.089,4.248,.092,iron,'steel');
      b.box(x,2.794,.067,step*.63,.119,.133,coal,'steel');
    }
    b.wall(x,4.833,.016,step-rw*2,1.023,0xffd9be,'brick');
    b.box(x,4.351,.106,step-1.01,.181,.329,clay,'paint');
    b.box(x,4.004,.139,step-1.37,.081,.217,terra,'paint');
    const boundary=x-step*.5;
    returnWall(b,boundary,.109,5.22,.487,clay);
  }
  b.box(0,5.011,.172,w,.124,.473,lime,'paint');
  cartouche(b,minute);
  b.column(0,h+5.798,.019,.052,7.477,iron);
}

function lamp(b,x,y,z){
  const col=0x364448;
  b.column(x,y+.418,z,.161,.836,col,'metal');
  b.column(x,y+2.814,z,.076,5.638,col,'metal');
  b.column(x,y+5.357,z,.193,.221,col,'steel');
  b.column(x,y+5.872,z,.334,.759,col,'steel','taper');
  b.column(x,y+5.79,z,.265,.524,0xf6e6c6,'light');
  b.column(x,y+6.139,z,.429,.106,col,'metal');
  b.column(x,y+6.285,z,.359,.256,col,'steel','taper');
  b.column(x,y+6.647,z,.067,.477,col);
  if(b.detailed)for(const p of [-1,1])b.box(x+p*.273,y+5.849,z,.047,.712,.041,col,'steel');
  b.contact(x,y,z,1.74,1.974,.67);
}

export function forecourt(b,r,level){
  const front=-r.d*.5;
  if(level){
    const center=worldPoint(r,0,front-5.3);
    (level.aprons||=[]).push({...center,w:82,d:10.941,angle:r.angle,y:r.y,level:r.level,name:'Explanada de la estación'});
  }
  b.at(0,0,front,0,()=>{
    b.box(0,-.534,-5.656,87.44,1.043,11.331,0xcac6b9,'paint');
    b.floor(0,-.002,-5.656,87.438,11.328,0xfffcf5,'concrete');
    b.floor(0,.008,-1.529,84,.431,0x90897f,'floor');
    b.floor(0,.009,-8.843,84,.289,0x90897f,'floor');
    b.floor(0,-.006,-16.568,87.438,11.137,0xe5e1d6,'concrete');
    const outline=[[-51.36,-30.9],[-39.37,-35.87],[-23.09,-42.249],[-8.37,-46.032],[4.12,-47.271],
      [10.147,-46.8],[14.701,-44.66],[18.532,-40.11],[20.33,-34.96],[21.21,-29.45],[20.11,-23.112],
      [17.706,-18.231],[12.148,-14.005],[7.954,-12.06],[2.22,-11.133],[-4.136,-11.466],[-13.928,-13.398],
      [-22.334,-15.995],[-32.268,-21.207],[-44.329,-27.185],[-49.82,-29.575]];
    const center=[-10.14,-28.3];
    for(let i=0;i<outline.length;i++){
      const a=outline[i],p=outline[(i+1)%outline.length];
      const px=[...a],q=[...p];
      const edge=([x,z])=>[x,.189+Math.max(0,-z-10)*.073,z];
      const v=edge(px),w=edge(q);
      const mid=edge(center);
      const uv=[v,w,mid].map(([x,,z])=>[x,-z]);
      const color=i%3?0xc7fcbb:0xc9f9b9;
      b.panel([v,w,mid],color,'turf',uv);
      b.panel([v,w,[w[0],-.9,w[2]],[v[0],-.9,v[2]]],stone,'paint');
      b.beam(v,w,.162,.209,0xc9bca6,'paint');
      const outside=([x,y,z])=>[x+(x-center[0])*.109,y-.21,z+(z-center[1])*.127];
      const f=outside(v),k=outside(w);
      b.panel([v,w,k,f],0xedece7,'concrete',[a,p,[k[0],k[2]],[f[0],f[2]]]);
      b.panel([f,k,[k[0],-1,k[2]],[f[0],-1,f[2]]],stone,'paint');
      if(i>10&&i<19){
        const lift=q=>[q[0],q[1]+.86,q[2]];
        b.beam(v,lift(v),.076,.073,coal);
        b.beam(lift(v),lift(w),.066,.081,iron);
        if(b.detailed)b.beam([v[0],v[1]+.386,v[2]],[w[0],w[1]+.386,w[2]],.063,.059,iron);
      }
    }
    for(const x of [-36.36,-18.916,17.119,35.467]){
      lamp(b,x,0,-7.171);
      const side=Math.sign(x);
      bench(b,x-side*3.87,0,-8.28,0,5,0x786952,true);
      bin(b,x-side*6.124,0,-8.13);
    }
    for(const s of [-1,1]){
      b.box(s*43.917,-.277,-10.97,.543,1.451,22.415,0xbac0b9,'paint');
      b.box(s*43.917,.462,-10.97,.728,.173,22.57,0xe0d5c3,'paint');
      b.box(s*41.571,-.422,49.76,4.322,.787,99.55,0xd1b793,'paint');
      b.floor(s*41.571,-.021,49.76,4.322,99.55,0xf8eee0,'concrete');
      span(8.27,42.85,3.217,x=>{
        b.column(s*x,.354,-2.889,.077,.71,coal);
        b.column(s*x,.652,-2.889,.079,.081,0xefe9d2,'paint');
        b.contact(s*x,0,-2.889,.559,.678,.48);
      });
      if(b.detailed)span(12.54,93.461,19.5,z=>lamp(b,s*42.642,-.023,z));
    }
    b.contact(0,.008,-.197,101.2,9.029,.52);
  });
}

// 7.56 × 7.56 m footprint, measured from OSM way 307557636. The 45 m
// elevation is taken from the garden level, following Aróstegui, fig. 5.251.
export function clockTower(base,b,minute,x,z){
  const w=7.56,h=45;
  base.box(x,6.009,z,w,12.029,w,0xb65a38,'paint');
  b.box(x,h*.5,z,w-.117,h,w-.117,0x9f4b32,'paint');
  for(let i=0;i<4;i++){
    b.at(x,0,z,i*pi*.5,()=>{
      b.wall(0,h*.5,w*.5,w,h,0xffc7ab,'brick');
      b.box(0,h-4.531,w*.5+.043,w-.345,7.304,.141,0xe6daa7,'paint');
      const y=h-4.55;
      const theta=minute*pi/360;
      const minuteHand=minute*pi/30;
      for(let j=0;j<12;j++){
        const a=j*pi/6;
        b.box(Math.sin(a)*3.11,y+Math.cos(a)*3.11,w*.5+.149,.049,.461,.045,0x745a37,'metal',0,0,-a);
      }
      b.beam([0,y,w*.5+.181],[Math.sin(theta)*2.12,y+Math.cos(theta)*2.12,w*.5+.181],.121,.091,coal);
      b.beam([0,y,w*.5+.251],[Math.sin(minuteHand)*2.94,y+Math.cos(minuteHand)*2.94,w*.5+.251],.083,.076,coal);
      b.box(0,h-.193,w*.5,.475,.35,.313,terra,'paint');
      b.box(0,h-8.489,w*.5,w,.173,.247,clay,'paint');
      b.box(0,h-8.703,w*.5,w,.082,.226,lime,'paint');
    });
  }
  b.box(x,h+.117,z,w+.355,.228,w+.355,0xb47651,'paint');
  b.box(x,h+.273,z,w+.432,.092,w+.432,0xaa9880,'metal');
}
