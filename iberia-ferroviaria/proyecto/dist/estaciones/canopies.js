import {cubiertaPropia} from './cubiertas-propias.js';
import {footprint,span,centers,blend,tone} from './geometry.js';
import {paired,contains,localPoint,worldPoint,slabVoids} from './structure.js';
import {clamp} from './layout.js';
import {perforate} from './subsuelo.js';
import {signBox} from './infrastructure.js';

const steel=0x909a9b,iron=0x46525c,edge=0x708083,alu=0xb3b6b5,cement=0xc4bfb4,
      ivory=0xebe8de,pine=0x284243,glass=0x89adb5,slate=0x747f85;
const pi=Math.PI;
function columnsFor(layout,r){
  const axes=layout.byId.get(r.level).platforms.map(p=>({p,...localPoint(r,p.x,p.z)}))
    .filter(q=>Math.abs(q.x)<r.w*.5+1&&Math.abs(q.z)<(q.p.d+r.d)*.5)
    .sort((a,b)=>a.x-b.x);
  return axes;
}
function post(b,x,z,h,form='metal'){
  const square=form==='square',main=form==='moneo';
  if(square){
    b.box(x,h*.5,z,.782,h,.782,0xaaa79f,'paint');
    b.box(x,.856,z,.871,1.71,.876,0x6a6e71,'steel');
    b.box(x,1.638,z,.892,.088,.899,0xd4c674,'paint');
    b.box(x,h-.324,z,1.41,.647,1.276,0xc0bcb2,'paint');
  }else if(main){
    b.column(x,h*.5,z,.471,h,0xb4b5ad,'paint');
    b.column(x,1.185,z,.517,2.38,0xc2c3bd,'aluminium');
    b.column(x,.146,z,.554,.298,0x858889,'aluminium');
    b.column(x,2.396,z,.539,.088,0x798086,'metal');
    b.column(x,h-.239,z,.631,.542,0xa7a699,'aluminium');
  }else{
    b.box(x,h*.5,z,.214,h,.175,0x8e9697,'steel');
    for(const s of [-1,1])b.box(x,h*.5,z+s*.138,.407,h,.09,0x8e989b,'steel');
    b.box(x,.182,z,.665,.361,.632,0x777e81,'metal');
    b.box(x,1.17,z,.536,1.952,.543,0xadaead,'aluminium');
  }
  b.contact(x,0,z,2.378,2.397,.93);
}
function pickPost(layout,r,x,z){
  // Cuentan también los accesos que suben desde la planta de abajo, con sitio para entrar y salir de ellos.
  const point=worldPoint(r,x,z),pisa=layout.features.filter(f=>f.level===r.level||f.to===r.level);
  const choca=(q,m)=>pisa.some(f=>contains(f,q.x,q.z,m)||f.to&&contains({...f,d:f.d+2.6},q.x,q.z,Math.min(m,.3)));
  if(!choca(point,.705))return z;
  for(const offset of [2.4,-2.4,4.7,-4.7,7,-7,8.6,-8.6,10.2,-10.2])
    if(Math.abs(z+offset)<r.d*.5&&!choca(worldPoint(r,x,z+offset),.757))return z+offset;
  return null;
}

function truss(b,p,q,depth,color,web){
  b.beam(p,q,.128,.211,color);
  if(!b.detailed)return;
  const a=[p[0],p[1]+depth,p[2]],c=[q[0],q[1]+depth*.72,q[2]];
  b.beam(a,c,.105,.173,color);
  b.beam(p,a,.064,.097,web);
  b.beam(q,c,.062,.091,web);
  b.beam(p,c,.071,.129,web);
}

function vault(b,w,d,h,clearance,classic=false,chamartin=false){
  const n=b.detailed?20:12;
  const shade=classic?pine:chamartin?0x994b37:0x89938f;
  const arch=(j,z,y=0)=>{
    const a=pi*j/n;
    return [w*.5*Math.cos(a),clearance+(h-clearance)*Math.sin(a)+y,z];
  };
  for(let i=0;i<n;i++){
    const a=arch(i,-d*.5),q=arch(i+1,-d*.5),c=arch(i+1,d*.5),p=arch(i,d*.5);
    const glazing=Math.abs(i+.5-n*.5)<n*(classic?.186:.097);
    const coat=chamartin?0xd77555:classic?0xb7b6ac:0xd9d8d0;
    b.panel([a,q,c,p],glazing?(chamartin?0xeee9dd:glass):coat,glazing?'skylight':'corrugated');
    if(chamartin&&glazing){
      centers(-d*.5,d*.5,4.7,(z)=>{
        b.beam(arch(i,z,.065),arch(i+1,z,.065),.118,.182,0xe2dfd8,'paint');
      });
    }
    b.beam(a,p,.124,.193,shade);
    for(const z of [-d*.5,d*.5]){
      const p=arch(i,z),q=arch(i+1,z);
      b.panel([p,q,[q[0],clearance-.15,z],[p[0],clearance-.15,z]],0x72959c,'glass');
      b.beam(p,[p[0],clearance-.157,z],.081,.109,shade);
      b.beam(p,q,.219,.188,shade);
    }
  }
  const spacing=b.detailed?10.7:17.1;
  span(-d*.5,d*.5,spacing,(z,i)=>{
    const tone=chamartin?0xe1dfd5:classic?0x3e5b55:0xc2cac9;
    for(let j=0;j<n;j++){
      const p=arch(j,z,-.661),q=arch(j+1,z,-.661);
      truss(b,p,q,.573,tone,shade);
    }
    if(i%2===0){
      const p=arch(Math.floor(n*.31),z,-.716),q=arch(Math.ceil(n*.69),z,-.716);
      b.beam(p,q,.08,.221,shade);
      b.beam([p[0],p[1]-.12,p[2]],[q[0],q[1]-.12,q[2]],.052,.157,0xffefd7,'light');
    }
  });
  for(const s of [-1,1]){
    b.box(s*w*.5,clearance-.22,0,.389,.583,d,shade,'steel');
    b.box(s*w*.5,clearance+.061,0,.787,.211,d+.644,alu,'aluminium');
    b.box(0,clearance-.144,s*d*.5,w,.263,.261,shade,'steel');
  }
}
export function archedCanopy(base,b,layout,r) {
  const {w,d,h,style}=r;
  const classic=['franca','abando','valencia-nord','historic'].includes(style);
  const chamartin=style==='chamartin';
  const count=chamartin?9:style==='franca'?2:Math.max(1,Math.round(w/46));
  const clear=chamartin?Math.max(h*.58,h-5.67):Math.max(5.39,h*.525);
  const axes=columnsFor(layout,r);
  paired(base,b,r,()=>{
    // Chamartín has four narrow red barrel vaults on each side of a
    // wider central span. Keep the junctions aligned with the supports.
    const cuts=[-w*.5];
    for(let i=0;i<count;i++){
      const step=chamartin?w*(i===4?20:15.5)/144:w/count;
      const x=cuts.at(-1)+step*.5;
      cuts.push(x+step*.5);
      b.at(x,0,0,0,()=>vault(b,step,d,h,clear,classic,chamartin));
    }
    const xs=chamartin?cuts:axes.length?axes.map(o=>o.x):[-w*.485,w*.485];
    for(const x of xs){
      centers(-d*.5,d*.5,chamartin?16.61:20.13,(z)=>{
        const j=pickPost(layout,r,x,z);
        if(j===null)return;
        post(base,x,j,clear-.17,classic?'metal':'moneo');
        for(const s of [-1,1]){
          b.beam([x,clear-1.534,j],[x,clear-.214,j+s*2.844],.182,.243,classic?pine:steel);
        }
      });
      b.box(x,clear-.27,0,.391,.49,d,classic?pine:iron,'steel');
    }
  });
}

// Puerta de Atocha: the original hypostyle roof. Eight ribs grow from each
// capital. The diagonal quartet branches off towards the corners, while
// cruciform daylight slots separate adjacent 16.60 × 17.66 m modules.
function hypostyle(base,b,layout,r){
  const {w,d,h}=r;
  const axes=columnsFor(layout,r);
  const px=axes.length?axes.map(q=>q.x):[];
  if(!px.length)centers(-w*.5,w*.5,17.66,x=>px.push(x));
  paired(base,b,r,()=>{
    const k=px.length;
    for(let i=0;i<k;i++){
      const x=px[i],left=i?(x+px[i-1])*.5:-w*.5,right=i+1<k?(px[i+1]+x)*.5:w*.5;
      const width=right-left;
      centers(-d*.5,d*.5,16.60,(z,step)=>{
        const dx=(left+right)*.5,depth=step-.802;
        const j=pickPost(layout,r,x,z);
        const y=h-.198,root=h-2.117;
        b.box(dx,y,z,width-.693,.251,depth,0xa19e90,'paint');
        b.floor(dx,y+.132,z,width-.724,depth-.036,0xe5e4d7,'corrugated');
        b.floor(dx,y+.086,z+step*.5-.211,width,.839,glass,'skylight');
        b.floor(right-.168,y+.086,z,.772,step-.146,glass,'skylight');
        b.box(dx,h+.013,z+step*.5-.173,width,.153,.146,slate,'metal');
        b.box(right-.141,h+.013,z,.148,.154,step,slate,'metal');
        b.box(dx,y-.202,z+step*.5-.226,width-.618,.046,.183,0xfff1d0,'light');
        if(j===null)return;
        post(base,x,j,root+.135,'moneo');
        b.column(x,root+.264,j,.857,.424,0xb9b7ac,'paint');
        const center=[x,root,j];
        for(let l=0;l<8;l++){
          const a=pi*.25*l,q=Math.cos(a),u=Math.sin(a);
          const sx=Math.abs(q)<.001?x:q<0?left+.187:right-.187;
          const sz=z+(Math.abs(u)<.001?0:Math.sign(u)*depth*.49);
          const p=[sx,y-.172,sz];
          b.beam(center,p,.218,l%2?.334:.436,0xa4a69e);
          b.beam([x,root+.117,j],[sx,y-.066,sz],.398,.082,0xc7c9c0);
          if(l%2&&b.detailed){
            for(const fraction of [.227,.482,.724]){
              const junction=[x+(sx-x)*fraction,root+(y-.172-root)*fraction,j+(sz-j)*fraction];
              b.beam(junction,[sx,y-.158,junction[2]],.116,.249,0xc1bfb5);
              b.beam(junction,[junction[0],y-.158,sz],.116,.249,0xc1bfb5);
            }
          }
        }
        // A squat lantern / service cover above each module.
        b.column(dx,h+.206,z,.976,.486,0x9ca39e,'metal');
        b.column(dx,h+.488,z,.849,.149,0x707a7b,'steel');
      });
    }
  });
}

// The later arrivals hall is a different roof. Six bays of ruled surfaces
// carry triangular north-facing clerestories, above the 9 m transfer bridge.
function arrivalsRoof(base,b,layout,r) {
  const {w,d,h}=r;
  const axes=columnsFor(layout,r).slice(-7).map(q=>q.x);
  paired(base,b,r,()=>{
    const bays=6,step=d/bays;
    const supports=axes.length===7?axes:Array.from({length:7},(_,i)=>(i-3)*w/8);
    const cuts=[-w*.5,...supports,w*.5].sort((a,b)=>a-b);
    for(const x of supports)for(let k=0;k<bays;k++){
      const z=-d*.5+(k+.5)*step,p=pickPost(layout,r,x,z);
      if(p!==null)post(base,x,p,h-.24,'moneo');
      b.box(x,h-.169,z,.437,.636,step,0xc7c8bd,'paint');
    }
    for(let i=1;i<cuts.length;i++){
      const x0=cuts[i-1],x1=cuts[i],width=x1-x0;
      if(width<.2)continue;
      for(let j=0;j<bays;j++){
        const z0=-d*.5+j*step,z1=z0+step;
        const a=[x0,h,z0],c=[x0,h,z1],p=[x1,h,z0],e=[x1,h,z1];
        const high=[x1,h+3.26,z0+step*.32];
        const highLow=[x1,h,z0+step*.32];
        // Join straight generators of the saddle; the top is not a flat quad.
        const n=b.detailed?8:4;
        let oldA=c,oldB=e;
        for(let k=1;k<=n;k++){
          const u=k/n;
          const q=[x0,h+(1-u)*u*.163,z1-step*u];
          const v=[x1,h+3.26*u,z1-step*u*.68];
          b.panel([oldA,oldB,v,q],j%2?0xd4d7d4:0xdce0dc,'corrugated');
          b.beam([q[0],q[1]-.173,q[2]],[v[0],v[1]-.173,v[2]],.179,.224,0xced0c8);
          oldA=q;oldB=v;
        }
        b.panel([a,p,high],0x8dafb6,'skylight');
        b.panel([p,highLow,high],0x89a7ad,'glass');
        b.beam(a,p,.193,.254,0xe4e3d8);b.beam(a,high,.207,.238,0xe7e6dc);
        b.beam(high,e,.271,.341,0xcfd2cb);
        if(b.detailed)for(let k=1;k<7;k++){
          const u=k/7;
          b.beam([x0+width*u,h,z0],[x0+width*u,h+3.26*u,z0+step*.32*u],.069,.114,iron);
        }
        b.beam([a[0],h-.392,z0],[e[0],h-.392,z0],.086,.164,0xfff1d1,'light');
      }
    }
  });
}

// In a station box the edge of a platform slab often runs over a track. The
// slab then meets its neighbour halfway, or passes the loading gauge. A wall
// on that edge would cut the train in two along its whole length.
function clearTracks(layout,r){
  const tier=layout.byId.get(r.level),walls=[true,true],grow=[0,0];
  if(!r.angle)for(const [i,s] of [-1,1].entries()){
    const edge=r.x+s*r.w*.5;
    const along=q=>Math.min(q.z1??q.z+q.d*.5,r.z+r.d*.5)-Math.max(q.z0??q.z-q.d*.5,r.z-r.d*.5)>1;
    // Al librar una vía el borde puede caer sobre la siguiente: se repite hasta quedar despejado.
    let reach=0;
    for(let k=0;k<6;k++){
      const over=tier.tracks.filter(t=>Math.abs(s*(t.x-edge)-reach)<1.9&&along(t));
      if(!over.length)break;
      reach=Math.max(...over.map(t=>s*(t.x-edge)))+2.2;
    }
    if(!reach)continue;
    const gaps=tier.roofs.filter(q=>q!==r&&!q.angle&&along(q)&&s*(q.x-r.x)>0)
      .map(q=>s*(q.x-edge)-q.w*.5).filter(g=>g>-.5&&g<reach+4.5);
    walls[i]=!gaps.length;
    grow[i]=gaps.length?Math.max(0,Math.min(...gaps)*.5):reach;
  }
  return {...r,x:r.x+(grow[1]-grow[0])*.5,w:r.w+grow[0]+grow[1],walls};
}
function spansWithout(lo,hi,gaps){
  let at=lo;
  const spans=[];
  for(const [a,b] of gaps.sort((a,b)=>a[0]-b[0])){
    if(a>=hi)break;
    if(a>at+.01)spans.push([(at+a)*.5,a-at]);
    at=Math.max(at,b);
  }
  if(hi>at+.01)spans.push([(hi+at)*.5,hi-at]);
  return spans;
}
function flatSlab(base,b,layout,r,open=false){
  r=clearTracks(layout,r);
  const {w,d,h}=r;
  const axes=columnsFor(layout,r);
  const gaps=slabVoids(layout,r);
  const along=(x,width,len=d,extra=[])=>spansWithout(-len/2,len/2,[...gaps,...extra]
    .filter(([a,b])=>x+width/2>a&&x-width/2<b).map(g=>g.slice(2)));
  const across=(z,depth,len)=>spansWithout(-len/2,len/2,gaps
    .filter(([,,n,f])=>z+depth/2>n&&z-depth/2<f).map(g=>g.slice(0,2)));
  const halls=r.y<0?layout.byId.get(r.level).halls.map(q=>{
    const p=localPoint(r,q.x,q.z);
    return [p.x-q.w/2,p.x+q.w/2,p.z-q.d/2,p.z+q.d/2];
  }):[];
  paired(base,b,r,()=>{
    if(!open){
      for(const [a,c,n,f] of perforate([[-w/2,w/2,-d/2,d/2]],gaps)){
        if(c-a<.0001||f-n<.0001)continue;
        b.box((a+c)/2,h-.246,(n+f)/2,c-a,.49,f-n,0xbcbab1,'paint');
        b.floor((a+c)/2,h+.016,(n+f)/2,c-a,f-n,0xf5f2e9,'concrete');
      }
    }
    for(const s of [-1,1]){
      for(const [z,len] of along(s*w/2,.232,d+.241))b.box(s*w*.5,h-.331,z,.232,.731,len,0x807e76,'steel');
      for(const [x,len] of across(s*d/2,.232,w+.179))b.box(x,h-.314,s*d*.5,len,.713,.232,0x85877f,'steel');
      if(r.walls[s<0?0:1])for(const [z,len] of along(s*w/2,.14,d,halls)){
        b.wall(s*w*.5,h*.406,z,len,h*.853,0xada79c,'concrete',s*pi*.5);
        if(r.y<0)b.wall(s*w*.5,-.55,z,len,1.08,0x535759,'concrete',s*pi*.5);
      }
    }
    const supports=axes.map(q=>q.x);
    if(!supports.length)centers(-w*.5,w*.5,12,x=>supports.push(x));
    for(const x of supports){
      for(const [z,len] of along(x,1.24))b.box(x,h-.698,z,1.24,.434,len,0xa19f95,'paint');
      for(const s of [-1,1])for(const [z,len] of along(x+s*1.606,.264,d-.31)){
        b.box(x+s*1.606,h-.683,z,.264,.141,len,alu,'aluminium');
        if(len>.18)b.box(x+s*1.605,h-.775,z,.181,.045,len-.15,0xfff2d8,'light');
      }
      centers(-d*.5,d*.5,13.54,(z)=>{
        const p=pickPost(layout,r,x,z);
        if(p!==null&&!gaps.some(([a,c,n,f])=>x+.46>a&&x-.46<c&&p+.46>n&&p-.46<f)){
          post(base,x,p,h-.548,'square');
          if(layout.style==='sants'){
            base.box(x,1.815,p,.89,.26,.895,0x34616e,'paint');
            base.box(x,.121,p,.897,.241,.91,0x3e4548,'steel');
          }
        }
      });
    }
    span(-d*.5,d*.5,6.1,z=>{
      for(const [x,len] of across(z,.319,w-.25))b.box(x,h-.655,z,len,.338,.319,0xbdbaae,'paint');
    });
    if(layout.style==='atocha-cercanias'){
      // Cross-shaped roof lanterns above the commuter train hall.
      centers(-w*.5,w*.5,17.4,(x)=>{
        centers(-d*.5,d*.5,17.6,z=>{
          b.box(x,h+.331,z,3.8,.644,3.8,0x97948d,'paint');
          b.floor(x,h+.666,z,3.411,3.411,0x7f9da4,'window');
          for(const k of [-1,1])b.box(x+k*.557,h+.724,z,.107,.201,3.487,alu,'metal');
        });
      });
    }
  });
}
export function santsUndercroft(base,cover,layout,level){
  if(level.id!=='N1'||layout.id!=='71801')return;
  const hall=layout.halls.find(r=>r.style==='sants');
  if(!hall)return;
  // The actual slab is hallFloor on P0, with its vertical circulation
  // cutouts. Its grid below connects both underground approach boxes.
  flatSlab(base,cover,layout,{...hall,level:level.id,y:level.y,h:hall.y-level.y,
    x:-8.5,w:144.5},true);
}

// Low steel platform awnings. The long ridge lights run above the paired
// tracks, with the supports located on the platforms, never on a rail.
// Estadio Olímpico. Marquesina de acero verde, lamas en el fondo y
// carteles longitudinales según la foto del andén en Sevilla Actualidad.
// Las medidas de los módulos son aproximaciones sobre el plano de vías.
function olimpico(base,b,layout,r){
  const axis=columnsFor(layout,r)[0];
  if(!axis)return lowCanopy(base,b,layout,r);
  const {w,d,h}=r,green=0x23504b,dark=0x1b403e,side=Math.sign(r.x);
  const rear=axis.x+side*(axis.p.w/2-.16),post=axis.x+side*.66;
  paired(base,b,r,()=>{
    b.box(0,h-.08,0,w,.16,d,0x899894,'corrugated');
    for(const s of [-1,1]){
      b.box(s*(w-.12)/2,h-.19,0,.14,.41,d,green,'steel');
      b.box(0,h-.24,s*(d-.11)/2,w,.47,.12,dark,'steel');
    }
    for(const x of [rear,post,axis.x-side*1.6])b.box(x,h-.41,0,.17,.48,d,green,'steel');
    const bays=Math.round(d/6.8),step=(d-1)/bays;
    for(let i=0;i<=bays;i++){
      const z=-(d-1)/2+step*i;
      b.box(0,h-.61,z,w-.25,.23,.17,dark,'steel');
      // El acceso desde escalera y ascensor queda libre de lamas y soportes.
      if(z+r.z<26)continue;
      base.box(post,(h-.66)/2,z,.24,h-.66,.24,green,'steel');
      base.box(post,.12,z,.36,.24,.36,0x8c9188,'concrete');
      base.contact(post,0,z,1.56,1.56,.84);
      for(const s of [-1,1])b.beam([post,h-1.6,z],[post+s*1.38,h-.67,z],.085,.11,green);
      if(i===bays)continue;
      const mid=z+step/2;
      for(const y of [.23,2.24])base.box(rear,y,mid,.13,.099,step,dark,'steel');
      centers(z,z+step,base.detailed?.197:.396,v=>base.box(rear,1.19,v,.12,2.25,base.detailed?.099:.18,green,'steel'));
      const labelX=rear-side*.22;
      for(const t of [-1,1])b.box(labelX,(h+2.52)/2,mid+1.47*t,.073,h-3.1,.073,dark,'steel');
      signBox(b,labelX,2.67,mid,4.2,.53,'Estadio Olímpico',-side*pi/2,{bg:'#ba2d3e',fg:'#ffffff'});
    }
    centers(-d/2,d/2,4.6,z=>b.box(axis.x-side*1.61,h-.69,z,.19,.04,3.8,0xfff8e3,'light'));
  });
}

function lowCanopy(base,b,layout,r){
  const {w,d,h,style}=r;
  const axes=columnsFor(layout,r).map(q=>q.x);
  const wide=layout.style==='atocha-av'||style==='sorolla'||w>25;
  if(!axes.length)centers(-w*.5,w*.5,17,x=>axes.push(x));
  const skin=style==='sorolla'?0xc6ceca:0xbdbfb8;
  const supports=axes.filter(x=>Math.abs(x)<w*.5+.56);
  paired(base,b,r,()=>{
    for(const x of supports){
      centers(-d*.5,d*.5,16.6,(z)=>{
        const p=pickPost(layout,r,x,z);
        if(p===null)return;
        post(base,x,p,h-.53);
        for(const s of [-1,1]){
          b.beam([x,h-2.229,p],[x+s*Math.min(w*.397,3.024),h-.391,p],.127,.211,alu);
          b.beam([x,h-1.719,p],[x,h-.391,p+s*2.771],.107,.197,alu);
        }
      });
      b.box(x,h-.521,0,.361,.746,d,0x747d81,'steel');
      b.box(x,h-.862,0,.664,.13,d,0xa0a5a4,'aluminium');
      for(const s of [-1,1]){
        b.box(x+s*1.096,h-.366,0,.227,.157,d-.221,0x8f9a9d,'metal');
        b.box(x+s*1.096,h-.458,0,.141,.032,d-.319,0xffefcf,'light');
      }
    }
    const cuts=[-w*.5,...supports,w*.5].sort((a,b)=>a-b);
    for(let i=1;i<cuts.length;i++){
      const width=cuts[i]-cuts[i-1];
      if(width<.2)continue;
      const x=(cuts[i]+cuts[i-1])*.5;
      const light=wide&&width>7.328;
      const V=light?Math.min(2.047,width*.187):0;
      const top=h+(light?1.531:.181);
      for(const s of [-1,1]){
        const a=x+s*width*.5,q=x+s*V;
        b.panel([[a,h-.191,-d*.5],[q,h+.086,-d*.5],[q,h+.086,d*.5],[a,h-.191,d*.5]],skin,'corrugated');
        b.box(a,h-.098,0,.211,.256,d,slate,'steel');
        if(light){
          b.panel([[q,h+.086,-d*.5],[x,top,-d*.5],[x,top,d*.5],[q,h+.086,d*.5]],glass,'skylight');
          b.box(q,h+.081,0,.253,.367,d+.22,alu,'aluminium');
        }
        span(-d*.5,d*.5,b.detailed?4.15:8.3,z=>{
          b.beam([a,h-.326,z],[q,h-.066,z],.113,.299,alu);
          if(light)b.beam([q,h+.084,z],[x,top,z],.12,.154,alu);
        });
      }
      b.box(x,top,0,.227,.199,d+.178,alu,'metal');
    }
    for(const s of [-1,1]){
      b.box(0,h-.143,s*d*.5,w,.56,.253,0x87908d,'aluminium');
      b.box(s*w*.5,h-.136,0,.273,.58,d,0x818b8b,'aluminium');
    }
  });
}

export function buildRoof(base,b,layout,r){
  const style=r.style||layout.style;
  if(cubiertaPropia(b,layout,r))return;
  if(layout.id==='51051'&&style==='canopy')return olimpico(base,b,layout,r);
  if(style==='atocha-av'){
    return r.z<0?hypostyle(base,b,layout,r):arrivalsRoof(base,b,layout,r);
  }
  if(['chamartin','arch','franca','abando','valencia-nord','historic'].includes(style))
    return archedCanopy(base,b,layout,r);
  if(['slab','sants','atocha-cercanias','oviedo','logrono'].includes(style))
    return flatSlab(base,b,layout,r);
  return lowCanopy(base,b,layout,r);
}
