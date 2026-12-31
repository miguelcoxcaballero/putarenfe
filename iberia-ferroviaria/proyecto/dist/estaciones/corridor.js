// Demonstration line for the rolling-stock collection. Local +Z points from
// the leading cab to the rear. Advance the infrastructure past the vehicle,
// preserving metric pitch at the steel wheels even after very long runs.
import * as T from './vendor/three.js';
import {Batch} from './geometry.js';
import {seeded} from './layout.js';

const iron=0x5c6366,galvanized=0x818682,aluminium=0x9ca49f,insulator=0x536b62;
const step=54;
function rail(b,x,start,end,ballast){
  // Avoid triangles spanning kilometres through the near clipping plane.
  // On mobile and software depth buffers they can draw over a window frame.
  for(let at=start;at<end;at+=18){
    const d=Math.min(18,end-at),z=at+d/2;
    b.box(x,-.145,z,.149,.032,d,0x76513f,'rail');
    b.box(x,-.076,z,.035,.111,d,0x774632,'rail');
    b.box(x,-.029,z,.072,.054,d,0x786052,'rail');
    b.box(x,-.003,z,.068,.009,d,0xcacdd0,'metal');
    ballast.floor(x,-.237,z,.426,d,0x846758,'ballast');
  }
}

function support(b,x,side,z,h,zig,ac,detail){
  const mast=x+side*(ac?3.681:3.147);
  const pin=x+zig,holder=h+1.462;
  b.box(mast,-.231,z,.706,.459,.806,0xb6b1a5,'paint');
  b.box(mast,.034,z,.378,.083,.46,iron,'steel');
  b.box(mast,4.01,z,.123,7.99,.186,galvanized,'steel');
  for(const s of [-1,1])b.box(mast+s*.081,4.01,z,.037,7.993,.284,aluminium,'steel');
  b.beam([mast,holder-.91,z],[x-side*.43,holder,z],.085,.082,iron);
  b.beam([mast,holder+.793,z],[x+side*.12,holder,z],.034,.038,galvanized);
  b.beam([mast,h+.49,z],[x+side*.39,h+.403,z],.055,.046,galvanized);
  b.beam([x+side*.67,h+.401,z],[pin,h+.051,z],.027,.023,iron);
  b.beam([x+side*1.03,h+.406,z],[x+side*.342,holder-.19,z],.03,.026,iron);
  b.box(pin,h+.05,z,.063,.078,.147,iron,'rail');
  if(ac){
    b.box(mast+side*.412,7.734,z,.911,.066,.132,iron,'steel');
    b.column(mast+side*.783,7.269,z,.064,.877,insulator,'paint','tube');
    b.beam([mast+side*.783,6.83,z],[mast+side*.783,6.83,z+step],.039,.039,0x2d3536);
  }
  if(!detail)return;
  // Insulators, a short identification plate and the anchor studs.
  for(const y of [h+.487,holder-.832,holder+.701]){
    b.box(mast-side*.36,y,z,.479,.106,.091,insulator,'paint');
    for(let i=0;i<5;i++)b.box(mast-side*(.19+i*.081),y,z,.031,.184,.174,0x354a44,'paint');
  }
  b.box(mast,2.52,z,.246,.352,.307,0xd7d8ca,'paint');
  b.box(mast,2.555,z,.189,.044,.318,0x141d2a,'paint');
  for(const q of [-1,1])for(const s of [-1,1])
    b.box(mast+q*.134,.089,z+s*.181,.042,.092,.042,0x3f4544,'rail');
}

function wire(b,x,z,h,isAC,zig,detailed){
  const wire=isAC?.022:.025;
  b.beam([x+zig,h,z],[x-zig,h,z+step],wire,wire,0x56514c);
  if(!isAC&&detailed)b.beam([x+zig+.089,h,z],[x-zig+.089,h,z+step],wire,wire,0x605955);
  let prev;
  const n=detailed?8:4;
  for(let i=0;i<=n;i++){
    const u=i/n,upper=h+1.456-3.24*u*(1-u),Z=z+step*u;
    const point=[x+zig*(1-u*2),upper,Z];
    if(i&&i<n)b.beam(point,[point[0],h,Z],.015,.015,0x4c4845);
    if(prev)b.beam(prev,point,.021,.021,0x414244);
    prev=point;
  }
}

// All objects in the same row share a translation. Cyclic intervals are
// independent, so the poles move four to five times farther than one row
// of sleepers before their local coordinates wrap.
export function corridor(look,profile){
  const {length:L,dual,spacing,gauge,wireHeight:h,ac,terrace}=profile;
  const group=new T.Group(),moving=[];
  const row=(name,period,callback,cast=true)=>{
    const b=new Batch(look,name);
    callback(b);
    const layer=b.finish();
    if(!cast)for(const m of layer.children)m.castShadow=false;
    group.add(layer);if(period)moving.push({layer,period});
  };
  const tracks=dual?[0,-spacing]:[0];
  const full=1120,short=look.software?115:248;
  const lines=dual?[[-1,-spacing],[1,0]]:[[1,0]];
  const g=(gauge+72)/2000;
  row('Plataforma ferroviaria',8.48,b=>{
    for(const x of tracks){
      const flatWidth=gauge===1000?3.005:3.631,from=-full-105,to=L+full;
      for(let z=from;z<to;z+=48){
        b.floor(x,-.251,z+24,flatWidth,48,0xe7deda,'ballast');
        for(const s of [-1,1]){
          const left=x+s*(flatWidth/2-.003),right=left+s*.452;
          b.panel([[left,-.251,z],[left,-.251,z+48],[right,-.531,z+48],[right,-.531,z]],
            s>0?0xd4cdcd:0xbab4aa,'ballast');
        }
      }
    }
  },false);
  row('Carriles de acero',0,b=>{
    const from=-full-60,to=L+full+60;
    for(const x of tracks)for(const q of [-g,g])rail(b,x+q,from,to,b);
    // Flat service road, cable ducts and the shoulder meeting the slope.
    for(let z=from;z<to;z+=36){
      b.floor(-terrace,-.548,z+18,2*(terrace+5.106),36,0xd6c6ab,'ballast');
      for(const s of [-1,1]){
        const x=-terrace+s*(terrace+4.47);
        b.box(x,-.539,z+18,.426,.315,36,0x928e85,'paint');
        b.floor(x,-.377,z+18,.512,36,0xafaca3,'paint');
      }
    }
    if(!look.detailed)b.contact(0,-.116,L*.5,4.18,L+1.14,.91);
  },false);
  row('Traviesas',.6,b=>{
    const r=seeded('traviesas'),from=-Math.ceil(short/.6),to=Math.ceil((L+short)/.6);
    for(const x of tracks)for(let i=from;i<=to;i++){
      const z=i*.6;
      b.box(x,-.231,z,gauge===1000?1.933:2.536,.142,.263,r()>.36?0x9a9287:0x92897c,'paint');
    }
  },false);
  if(look.detailed)row('Sujeciones y placas',.6,b=>{
    for(const x of tracks)for(let i=-45;i<(L+29)/.6;i++)for(const ax of [x-g,x+g]){
      const z=i*.6;
      b.box(ax,-.154,z,.336,.021,.172,0x3c3938,'paint');
      for(const s of [-1,1])b.box(ax+s*.111,-.125,z,.051,.056,.127,0x824938,'rail');
    }
  },false);
  if(h>0)row(ac?'Línea aérea de 25 kV':'Línea aérea de 3 kV',2*step,b=>{
    const reverse=dual&&spacing<4.2;
    for(const [side,x] of lines){
      for(let i=-18;i<Math.ceil(L/step)+17;i++){
        const z=step*i,zig=(i%2?.2:-.2)*(reverse?side:1);
        const detail=look.detailed&&z>-270&&z<L+167;
        support(b,x,side,z,h,zig,ac,detail);
        wire(b,x,z,h,ac,zig,detail);
      }
    }
  },true);
  row('Hitos laterales y cierre',108,b=>{
    for(const s of [-1,1]){
      const z0=-736,z1=L+720,x=-terrace+s*(terrace+7.82);
      if(ac){
        for(const y of [-.61,.14,.53])for(let z=z0;z<z1;z+=18)b.box(x,y,z+9,.022,.028,18,0x70736c,'steel');
        const t=look.detailed?3:6;
        for(let z=z0;z<z1;z+=t)b.box(x,-.43,z,.065,2.24,.058,0x686b66,'paint');
      }
      for(let i=-6;i<6+L/108;i++){
        const z=108*i,px=-terrace+s*(terrace+2.629);
        b.box(px,.018,z,.098,1.121,.189,0xe6e1d3,'paint');
        b.box(px,.385,z,.108,.174,.198,0x443f39,'paint');
        b.box(px,.385,z,.112,.067,.201,s>0?0xe9a03b:0xcad3cf,'flat');
      }
    }
  },false);
  row('Cartel de referencia',540,b=>{
    const ref=profile.marker;
    for(let i=-2;i<3;i++){
      const z=i*540-128,x=3.12;
      b.box(x,.548,z,.087,2.229,.063,galvanized,'steel');
      b.box(x,1.619,z,.692,.832,.078,0xe4e5e3,'paint');
      b.sign(x,1.739,z+.047,.621,.468,String(ref),0,{bg:'#f3f1e8',fg:'#1b2030',fontSize:.74,weight:730});
      b.sign(x,1.364,z+.047,.618,.273,'4',0,{bg:'#1d2434',fg:'#f2f1e9',fontSize:.84});
    }
  },false);
  return {group,move(distance){for(const {layer,period} of moving)layer.position.z=distance%period}};
}
