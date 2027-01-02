import {footprint,span,centers,blend,tone} from './geometry.js';
import {rad,clamp} from './layout.js';
import {streetLevel,trench,perforate,throughOpenings,encima} from './subsuelo.js';
import {shortName,signBox} from './infrastructure.js';

const gunmetal=0x465059,steel=0x737f85,alu=0xb3b6b5,cement=0xc4bfb4,
      ivory=0xebe8de,pine=0x264243,glass=0x73949f,wood=0xb98859;
const access=new Set(['lift','stairs','escalator']);

export function localPoint(r,x,z) {
  const a=rad(r.angle||0),c=Math.cos(a),s=Math.sin(a);
  return {x:c*(x-r.x)-s*(z-r.z),z:s*(x-r.x)+c*(z-r.z)};
}
export function worldPoint(r,x,z) {
  const a=rad(r.angle||0),c=Math.cos(a),s=Math.sin(a);
  return {x:r.x+c*x+s*z,z:r.z-s*x+c*z};
}
export function contains(r,x,z,margin=0){
  const q=localPoint(r,x,z);
  return Math.abs(q.x)<=r.w*.5+margin&&Math.abs(q.z)<=r.d*.5+margin;
}

export function paired(a,b,r,fn){
  return footprint(a,r,()=>footprint(b,r,fn));
}

export function railGuard(b,x,z,w,yaw=0,height=1.09){
  if(w<.18)return;
  b.at(x,0,z,yaw,()=>{
    b.wall(0,height*.524,0,w,height-.147,0x93bac2,'glass');
    b.box(0,.068,0,w,.121,.113,steel,'aluminium');
    b.box(0,height,0,w+.022,.063,.078,alu,'metal');
    span(-w*.5,w*.5,2.1,dx=>b.box(dx,height*.5,0,.056,height,.071,alu,'steel'));
  });
}

export function landingHoles(layout,r){
  const holes=[];
  for(const f of layout.features){
    if(!access.has(f.kind)||!f.to)continue;
    const dest=layout.byId.get(f.to);
    if(!dest)continue;
    const from=Math.min(f.y,dest.y),to=Math.max(f.y,dest.y);
    if(from>=r.y-.01||to<r.y-.01)continue;
    const p=localPoint(r,f.x,f.z);
    const angle=rad(f.angle-r.angle);
    const w=Math.abs(Math.cos(angle))*f.w+Math.abs(Math.sin(angle))*f.d;
    const d=Math.abs(Math.cos(angle))*f.d+Math.abs(Math.sin(angle))*f.w;
    const a=clamp(p.x-w*.5-.076,-r.w*.5,r.w*.5),b=clamp(p.x+w*.5+.076,-r.w*.5,r.w*.5);
    const c=clamp(p.z-d*.5-.076,-r.d*.5,r.d*.5),e=clamp(p.z+d*.5+.076,-r.d*.5,r.d*.5);
    if(b-a>.28&&e-c>.28)holes.push({a,b,c,e,lift:f.kind==='lift'});
  }
  return holes;
}

// Split a floor slab into horizontal bands around landings. This leaves real
// openings for lifts and escalators, even when the hall follows a skew axis.
// Las vías fijan una rasante de calle más baja que el vestíbulo. Solo
// prolongamos el borde del forjado para mantener el gálibo de la planta baja.
export function foundation(layout,r){
  const depth=r.y>layout.bottom+.1?.461:.881;
  const drop=r.level==='P0'?r.y-streetLevel(layout):0;
  return {depth,skirt:Math.max(0,drop-depth)};
}
export function hallFloor(b,layout,r,index){
  const {w,d}=r,L=-w*.5,R=w*.5,N=-d*.5,F=d*.5;
  const holes=landingHoles(layout,r);
  const stripes=[...new Set([N,F,...holes.flatMap(h=>[h.c,h.e])])].sort((a,b)=>a-b);
  const top=r.y>layout.bottom+.1,close=r.style==='atocha-historic';
  const baseColor=layout.id==='78806'?0x777e81:layout.id==='78804'?0x8c9395:layout.id==='78805'?0xbbbdbb:r.style==='sants'?0xe6ded0:close?0xf9edda:0xf5f2eb;
  const {depth,skirt}=foundation(layout,r);
  const grain=close?'concrete':'granite';
  footprint(b,r,()=>{
    const slab=(a,k,c,e)=>{
      const x=(a+k)*.5,z=(c+e)*.5,s=k-a,t=e-c;
      if(s<.004||t<.004)return;
      // Preserve one UV frame across bands so seams stay on the tile grid.
      const uv=[[a,-e],[k,-e],[k,-c],[a,-c]];
      b.box(x,-depth*.5-.014,z,s,depth,t,top?0x9b9ba0:cement,'paint');
      b.floor(x,.00055*(index%7),z,s,t,baseColor,grain,uv);
    };
    for(let i=1;i<stripes.length;i++){
      const c=stripes[i-1],e=stripes[i],z=(c+e)*.5;
      const cut=holes.filter(h=>h.c<z&&h.e>z).sort((a,b)=>a.a-b.a);
      let cursor=L;
      for(const h of cut){
        if(h.a>cursor)slab(cursor,h.a,c,e);
        cursor=Math.max(cursor,h.b);
      }
      if(cursor<R)slab(cursor,R,c,e);
    }
    for(const h of holes){
      const x=(h.a+h.b)*.5,z=(h.c+h.e)*.5;
      if(h.lift)continue;
      if(h.b-h.a>h.e-h.c){
        for(const k of [h.c,h.e])railGuard(b,x,k,h.b-h.a);
      }else for(const k of [h.a,h.b])railGuard(b,k,z,h.e-h.c,Math.PI*.5);
    }
    for(const side of [-1,1]){
      if(skirt>0){
        const y=-depth-skirt*.5;
        b.box(side*(w*.5-.093),y,0,.183,skirt+.047,d-.006,cement,'concrete');
        b.box(0,y,side*(d*.5-.093),Math.max(.01,w-.372),skirt+.047,.183,cement,'concrete');
      }
      b.box(side*w*.5,-.137,0,.098,.29,d+.11,alu,'aluminium');
      b.box(0,-.136,side*d*.5,w,.29,.097,alu,'aluminium');
      if(w>12&&d>15){
        b.floor(side*(w*.5-1.071),.009,0,.136,d-1.46,0x9b8e79,'floor');
        b.floor(0,.009,side*(d*.5-1.071),w-1.46,.136,0x9b8e79,'floor');
      }
    }
    if(top){
      for(const side of [-1,1]){
        b.box(side*(w*.5-.19),-.395,0,.352,.211,d,steel,'steel');
        b.box(0,-.395,side*(d*.5-.15),w-.73,.211,.317,steel,'steel');
      }
    }
  });
}

export function glazedSide(b,width,h,options={}){
  const {from=0,frame=steel,tint=glass,spacing=2.3,perforate,low=.221,thick=.098}=options;
  const step=Math.max(1,Math.round(width/spacing)),dx=width/step;
  const top=from+h;
  for(let i=0;i<step;i++){
    const x=-width*.5+dx*(i+.5);
    const open=perforate?.(x)||false;
    const bottom=from+Math.min(open?Math.max(h*.55,3.12):low,h-.18);
    if(!open&&low>0)b.box(x,from+Math.min(low,h)*.5,0,dx,Math.min(low,h),.147,0x757975,'metal');
    b.wall(x,(bottom+top)*.5,0,dx,top-bottom,tint,'glass');
    if(!open&&h>2.65){
      b.box(x,from+h*.565,.011,dx,.062,.105,frame,'metal');
      if(b.detailed)b.box(x,from+1.23,.003,dx,.03,.12,0xd7e6df,'aluminium');
    }
    b.box(x-dx*.5,(bottom+top)*.5,0,thick,top-bottom,.119,frame,'steel');
  }
  b.box(width*.5,from+h*.5,0,thick,h,.118,frame,'steel');
  b.box(0,top-.036,0,width,.119,.18,frame,'steel');
}

function duct(b,x,z,y,d,style) {
  const color=style==='sants'?0xe1e1dc:0xa2a9ad;
  b.box(x,y,z,.287,.151,d,color,'aluminium');
  b.box(x,y-.085,z,.192,.036,d-.12,0xfff0cc,'light');
}

function column(b,x,z,h,style){
  const sants=style==='sants',a=style==='atocha-av';
  const r=sants?.731:a?.383:.301;
  if(sants){
    b.box(x,h*.5,z,r*2,h,r*2,0xb7ae9d,'paint');
    b.box(x,.45,z,r*2+.145,.91,r*2+.145,0xa7a19c,'aluminium');
    b.box(x,h-.313,z,r*2+.66,.62,r*2+.66,0xe0dace,'paint');
    for(const side of [-1,1]){
      b.box(x,h*.5,z+side*r,r*1.969,h-.48,.069,0xcac1b2,'paint');
      b.box(x+side*r,h*.5,z,.072,h-.48,r*1.969,0xbfb8ab,'paint');
    }
  }else{
    b.column(x,h*.5,z,r,h,a?0xb7b5ac:0xc2c0bc,'paint');
    b.column(x,.164,z,r+.104,.328,0x747c82,'metal');
    b.column(x,h-.213,z,r+.146,.424,alu,'aluminium');
    b.column(x,1.311,z,r+.076,2.11,alu,'aluminium');
    b.column(x,2.405,z,r+.077,.047,gunmetal,'steel');
  }
  b.contact(x,0,z,2.9+r,2.9+r,.81);
}

// Aberturas en la losa de la estación, sus vigas y sus líneas de luz.
// Recortamos las instalaciones con el mismo hueco que el forjado.
export function slabVoids(layout,r,y=r.y+r.h-.51){
  if(r.y>=0)return [];
  return throughOpenings(layout,y).map(([a,b,n,f])=>{
    const corners=[localPoint(r,a,n),localPoint(r,b,n),localPoint(r,b,f),localPoint(r,a,f)];
    const x=corners.map(p=>p.x),z=corners.map(p=>p.z);
    return [Math.min(...x),Math.max(...x),Math.min(...z),Math.max(...z)];
  }).filter(([a,b,n,f])=>a<r.w/2&&b>-r.w/2&&n<r.d/2&&f>-r.d/2);
}
// El gálibo de los pasillos se mide hasta la rasante o el forjado
// inmediatamente superior, incluido en estaciones con terminal de superficie.
export function buriedHallHeight(layout,r){
  const level=layout.byId.get(r.level),street=streetLevel(layout);
  if(r.y>=street-.3||trench(level))return null;
  const roof=Math.min(street-.117,encima(layout,r.y,[[r.x-r.w/2,r.x+r.w/2,r.z-r.d/2,r.z+r.d/2]]).y-.514);
  return Math.min(r.h,roof-r.y);
}

// Acabados de los vestíbulos soterrados. Las juntas de la pared se
// interrumpen en accesos, pasillos y comunicaciones entre dos salas.
function sotano(b,layout,r){
  const {w,d,h}=r;
  const sagrera=layout.id==='78806',arc=layout.id==='78804',passeig=layout.id==='71802';
  const oscuro=sagrera||arc;
  const techo=oscuro?0x34383b:passeig?0xe8e5de:0xbabcbb;
  const gaps=slabVoids(layout,r,r.y+h-.32);
  const hits=(x,z,a,c)=>gaps.some(([l,r,n,f])=>l<x+a&&r>x-a&&n<z+c&&f>z-c);
  for(const [a,c,n,f] of perforate([[-w/2,w/2,-d/2,d/2]],gaps)){
    if(c-a>.001&&f-n>.001)b.box((a+c)/2,h-.156,(n+f)/2,c-a,.296,f-n,techo,'paint');
  }
  if(sagrera&&w>9){
    // Grandes discos luminosos sobre el pavimento de granito oscuro.
    centers(-w/2,w/2,4.87,(x,dx)=>{
      centers(-d/2,d/2,4.87,(z,dz)=>{
        const radius=Math.min(1.38,dx*.32,dz*.32);
        if(hits(x,z,radius+.065,radius+.065))return;
        b.column(x,h-.346,z,radius+.065,.132,0x151d22,'steel');
        b.column(x,h-.424,z,radius,.06,0xf6f8f2,'light');
      });
    });
    return;
  }
  centers(-w/2,w/2,passeig?3.7:4.7,(x,step)=>{
    if(!hits(x-step*.49,0,.016,d/2))b.box(x-step*.49,h-.33,0,.032,.069,d,oscuro?0x15191e:0x858783,'metal');
    centers(-d/2,d/2,arc?6.2:3.34,(z,dz)=>{
      const lum=arc?dz*.91:.55;
      if(hits(x,z,passeig?.16:Math.min(step*.34,.475),lum*.5))return;
      if(passeig){
        b.column(x,h-.333,z,.135,.05,0x9ea0a2,'steel');
        b.column(x,h-.364,z,.105,.032,0xfff3dd,'light');
      }else{
        b.box(x,h-.336,z,arc?.116:Math.min(step*.68,.95),.053,lum,0xfff6e5,'light');
      }
    });
  });
  centers(-d/2,d/2,2.1,z=>{if(!hits(0,z,w/2,.009))b.box(0,h-.325,z,w,.061,.018,0x767a7b,'steel')});
}
function subterraneanWall(b,layout,len,h,passage){
  const dark=layout.id==='78806'||layout.id==='78804';
  const tone=layout.id==='79009'?0xdac6a0:layout.id==='18002'?0xb39a7c:dark?0x778387:0xd9d8d1;
  centers(-len*.5,len*.5,1.386,(x,step)=>{
    if(passage(x)||passage(x-step*.41)||passage(x+step*.41))return;
    b.box(x,h/2,0,step-.01,h,.117,tone,'paint');
    b.box(x,.121,-.068,step,.241,.046,0x6d7274,'steel');
    b.box(x,h-.298,-.069,step,.398,.051,dark?0x374245:0xc2c3bd,'metal');
  });
}
function glassHall(b,cover,layout,r) {
  const {w,d,style}=r;
  const buried=buriedHallHeight(layout,r),h=buried??r.h;
  const sants=style==='sants',atocha=style==='atocha-av',chamartin=style==='chamartin';
  const underground=buried!==null;
  const clearance=Math.max(2.5,chamartin?h*.58-.12:h-.32);
  const tier=layout.byId.get(r.level);
  const occupied=(x,z,margin)=>{
    const p=worldPoint(r,x,z);
    return tier.features.some(f=>contains(f,p.x,p.z,margin));
  };
  paired(b,cover,r,()=>{
    const gap=sants?14.1:atocha?16.62:13.6;
    if(!chamartin&&w>gap*1.67&&d>gap*1.29){
      centers(-w*.5,w*.5,gap,(x)=>{
        centers(-d*.5,d*.5,gap,(z)=>{
          if(occupied(x,z,1.19))return;
          column(b,x,z,h-.211,style);
        });
      });
    }
    const mat=sants?0x645c56:atocha?0x485c5d:0x626e76;
    for(const [x,z,len,yaw] of [[0,d*.5,w,0],[0,-d*.5,w,Math.PI],
      [w*.5,0,d,Math.PI*.5],[-w*.5,0,d,-Math.PI*.5]]){
      cover.at(x,0,z,yaw,()=>{
        const passage=t=>{
          const p=cover.point(t,0,.226);
          return (tier.connector&&contains(tier.connector,p[0],p[2],.16))||tier.halls.some(hall=>hall!==r&&contains(hall,p[0],p[2],.748))||
            tier.features.some(f=>(f.kind==='entry'||f.kind==='gate')&&contains(f,p[0],p[2],1.847))||
            tier.platforms.some(f=>contains(f,p[0],p[2],.72))||(tier.aceras||[]).some(f=>contains(f,p[0],p[2],.3));
        };
        if(underground)return subterraneanWall(cover,layout,len,clearance,passage);
        glazedSide(cover,len,clearance,{spacing:sants?2.54:2.198,frame:mat,perforate:passage,
          tint:sants?0x72949d:0x96aeb0,low:.48});
        cover.box(0,clearance-.032,.047,len,.302,.29,mat,'steel');
        cover.box(0,clearance-.23,.004,len,.045,.367,0xe8ece5,'light');
        if(sants){
          const skirt=Math.min(2.4,h*.3);
          cover.box(0,h-skirt*.45,.686,len+.74,skirt,1.383,0xb7b3a5,'paint');
          for(let j=1;j<=6;j++)
            cover.box(0,h-skirt*(j*.137),1.389,len+.71,.092,.171,0x716d61,'metal');
          cover.box(0,h-.2,2.027,len+1.418,.347,3.154,0xd2cabb,'paint');
          if(len>75)signBox(cover,0,h-skirt*.487,1.661,16,.91,'BARCELONA  SANTS',0,
            {bg:'#243333',fg:'#f5f4ed',fontSize:.79,weight:580},false);
        }
        if(!sants&&len>24){
          span(-len*.5,len*.5,8.35,k=>{
            cover.box(k,clearance*.5,.027,.194,clearance,.217,mat,'steel');
          });
        }
      });
      // Thin railings persist when the exterior façade is hidden. Keep all
      // entrances and inter-hall paths clear.
      if(r.y>layout.bottom+.1&&!underground){
        b.at(x,0,z,yaw,()=>{
          centers(-len*.5,len*.5,5.1,(d0,k)=>{
            const [px,,pz]=b.point(d0,0,.325);
            if(tier.halls.some(q=>q!==r&&contains(q,px,pz,2.5)))return;
            if(tier.features.some(q=>contains(q,px,pz,2.5)))return;
            // El andén pegado al vestíbulo es continuación de su suelo, no un borde.
            if(tier.platforms.some(q=>contains(q,px,pz,1.1)))return;
            railGuard(b,d0,0,k);
          });
        });
      }
    }
    if(underground)return sotano(cover,layout,{...r,h});
    if(chamartin&&r.w>60&&r.d>30)return;
    // Light coffers along the ceiling also leave structure visible from a
    // traveller's eye height and in a deliberate vertical section.
    const rib=sants?5.4:5.86;
    centers(-w*.5,w*.5,rib,(x,step)=>{
      cover.box(x,h-.273,0,sants?.352:.19,.281,d-.18,sants?0xc1beb8:steel,'steel');
      if(d>3.1)duct(cover,x+step*.31,0,h-.397,d-.676,style);
    });
    if(w>3&&d>3){
      centers(-d*.5,d*.5,sants?6:11.2,(z)=>{
        cover.box(0,h-.239,z,w-.267,.303,.21,sants?0x8c8d8c:0xacb0af,'steel');
      });
    }
    // A lower room under the next slab has a ceiling but no duplicate roof.
    // The storey above has to cover it: the hotel at Sants takes up a quarter
    // of the concourse and the rest of the deck is open to the sky.
    if(layout.halls.some(k=>k!==r&&Math.abs(k.y-r.y-h)<.28&&contains(k,r.x,r.z)&&k.w*k.d>w*d*.7))return;
    const roofTop=h-.011;
    const base=atocha?0x998876:sants?0xc6beb0:0xc0beba;
    cover.box(0,h-.139,0,w+.428,.252,d+.428,base,'paint');
    // Two millimetres above the slab the two planes fight for the same depth.
    cover.floor(0,roofTop+.024,0,w+.414,d+.414,0xe9e6da,sants?'concrete':'corrugated');
    if(w>18&&d>18){
      for(const s of [-1,1]){
        cover.box(s*(w*.5+.19),h+.105,0,.147,.355,d+.62,alu,'metal');
        cover.box(0,h+.105,s*(d*.5+.19),w+.62,.355,.147,alu,'metal');
      }
      centers(-w*.5+2,w*.5-2,7.63,(x)=>{
        cover.box(x,h+.047,0,.087,.119,d-.316,0xc3bfb5,'aluminium');
      });
    }
    if(!sants&&w>38&&d>22)for(const s of [-1,1]){
      const x=s*w*.382,z=-d*.273,v=Math.min(8,d*.251);
      cover.box(x,h+.428,z,3.21,.85,v,0x999e9d,'metal');
      for(let j=0;j<2;j++){
        cover.column(x,h+.912,z+(j-.5)*v*.39,1.262,.136,0x737c7c);
        cover.column(x,h+.998,z+(j-.5)*v*.39,1.07,.043,0x41494b);
      }
    }
  });
}

export function circularRotunda(base,cover,r) {
  const R=Math.min(r.w,r.d)*.5,h=r.h;
  paired(base,cover,r,()=>{
    const n=38;
    for(let i=0;i<n;i++){
      const t=2*Math.PI*i/n,z=R*Math.cos(t),x=R*Math.sin(t),s=2*R*Math.tan(Math.PI/n);
      base.at(x,0,z,t,()=>{
        if(!(i%2)){
          base.column(s*.48,h*.5,0,.173,h,0x666a62);
          base.column(s*.48,.402,0,.278,.804,0xb8b3a2);
        }
      });
      cover.at(x,0,z,t,()=>{
        if(i%9!==0){
          cover.wall(0,h*.485,0,s,h*.918,0x68979f,'glass');
          cover.box(s*.48,h*.471,0,.073,h*.94,.117,pine,'metal');
        }
        cover.box(0,h-.736,0,s+.04,1.416,.518,0x92573e,'paint');
        for(let j=0;j<3;j++)cover.box(0,h-.368-j*.412,.287,s+.027,.087,.1,0x774e37,'steel');
        cover.box(0,h+.573,0,s+.071,.091,.109,0x567170,'steel');
      });
      cover.beam([x,h-.165,z],[0,h-.165,0],.094,.268,pine);
    }
    cover.column(0,h+.104,0,R, .276,0xb7b0a1,'paint');
    cover.column(0,h+.357,0,R*.698,.245,0x777e78);
    cover.column(0,h+.531,0,R*.61,.173,0x85a4a8,'skylight');
    cover.column(0,h+.726,0,1.26,.391,pine);
  });
}

export function santsHotel(b,r) {
  const {w,d,h}=r,storeys=6,step=h/storeys;
  footprint(b,r,()=>{
    b.box(0,h*.5,0,w-.48,h,d-.48,0xbcb8b0,'paint');
    for(const [x,z,len,yaw] of [[0,d*.5,w,0],[0,-d*.5,w,Math.PI],
      [w*.5,0,d,Math.PI*.5],[-w*.5,0,d,-Math.PI*.5]]){
      b.at(x,0,z,yaw,()=>{
        for(let k=0;k<storeys;k++){
          const y=(k+.5)*step;
          b.wall(0,y,-.101,len-.22,step*.908,0x293d49,'window');
          b.box(0,y-step*.47,0,len+.567,.25,.58,0xb5b0a6,'paint');
          b.box(0,y+step*.398,.099,len+.228,.209,.343,0xebe5db,'paint');
          centers(-len*.5,len*.5,2.973,(q,dx,i)=>{
            b.box(q-dx*.5,y,.093,.213,step-.129,.474,0xc9c6c0,'paint');
            b.box(q,y,-.054,.063,step-.218,.127,0x626b6d,'steel');
            if(i%7===k%7)b.wall(q,y,-.07,dx-.21,step*.726,0x746d5a,'window');
          });
        }
        if(len>=w*.91)signBox(b,-len*.31,h-1.689,.327,17.41,1.61,'HOTEL   SANTS',0,
          {bg:'#252d2f',fg:'#ffffff',fontSize:.713},false);
      });
    }
    b.box(0,h+.152,0,w+.8,.339,d+.8,0xc6c2b9,'paint');
    b.floor(0,h+.329,0,w,d,0xffffff,'concrete');
    for(const s of [-1,1]){
      b.box(s*w*.5,h+.598,0,.184,.727,d,alu,'metal');
      b.box(0,h+.598,s*d*.5,w,.727,.184,alu,'metal');
    }
    centers(-w*.42,w*.42,15.92,(x,step)=>{
      b.box(x,h+1.195,0,step*.56,1.786,d*.427,0xa8a698,'paint');
      for(const s of [-1,1]){
        b.column(x,h+2.25,s*d*.102,2.083,.371,0x85898a);
        b.column(x,h+2.456,s*d*.102,1.927,.091,0x4c575c);
      }
    });
  });
}

export function modernHall(b,cover,layout,r){
  if(r.style==='sants-hotel')return santsHotel(cover,r);
  if(r.style==='atocha-cercanias'&&/rotonda/i.test(r.name))return circularRotunda(b,cover,r);
  return glassHall(b,cover,layout,r);
}
