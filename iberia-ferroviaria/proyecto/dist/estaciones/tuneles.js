// Contrabóveda, hastiales y losa entre las cubiertas modeladas y los
// extremos de las vías. Se ocultan al abrir el nivel en sección.
import {perforate,undergroundPlan} from './subsuelo.js';

function boca(b,t,y,h){
  const alto=Math.min(5.58,h-.15);
  b.at(t.x,y,t.z-t.side*.045,t.side>0?Math.PI:0,()=>{
    b.wall(0,alto*.5,0,3.98,alto,0x151d22,'flat');
    b.wall(0,alto*.487,.013,3.636,alto*.974,0x070c0f,'flat');
    const d=Math.abs(t.end-t.z)-.04;
    for(const s of [-1,1]){
      b.box(s*1.939,alto*.487,.083,.162,alto*.974,.187,0x484e50,'paint');
      if(d>0)b.box(s*t.gauge,.372,d/2,.067,.062,d,0x787777,'rail');
      for(let j=0;j<3;j++)b.box(s*1.94,.97+j*.25,.192,.155,.132,.029,0xe3c273,'paint');
    }
    b.box(0,alto-.061,.072,3.98,.16,.219,0x505251,'steel');
  });
}

// Luminarias sobre la banda de circulación. Las losas existentes tienen
// sus propias líneas de luz. En los huecos no se tiende nada.
function alumbrado(b,level,plan){
  const stops=plan.gaps.concat(level.roofs.map(r=>[
    r.x-r.w/2-.16,r.x+r.w/2+.16,r.z-r.d/2-.2,r.z+r.d/2+.2
  ]));
  const h=plan.top;
  for(const p of level.platforms){
    const axes=p.w<4.2?[0]:[-1,1];
    for(const s of axes){
      const x=p.x+s*(p.w/2-1.42),z0=p.z-p.d/2,z1=p.z+p.d/2;
      for(const [a,c,n,f] of perforate([[x-.16,x+.16,z0,z1]],stops)){
        if(f-n<.8||c-a<.318)continue;
        b.box(x,h-.087,(n+f)/2,.308,.174,f-n,0x535758,'steel');
        const count=Math.ceil((f-n)/5.5),spacing=(f-n)/count;
        for(let i=0;i<count;i++){
          const z=n+spacing*(i+.5);
          b.box(x,h-.213,z,.17,.082,spacing-.47,0xfff0d7,'light');
          if(b.detailed)b.box(x,h-.113,z-spacing*.444,.4,.19,.085,0xadb4b5,'metal');
        }
      }
    }
  }
}

export function metroEnclosure(b,layout,level,lights=true){
  const plan=undergroundPlan(layout,level);
  if(!plan)return;
  const {bottom,top,floor,ceiling,edges,tubes}=plan,h=top-bottom;
  const shade=layout.id==='15100'?0x914946:0x567780;
  for(const [a,c,n,f] of floor)b.floor((a+c)/2,bottom,(n+f)/2,c-a,f-n,0x545450,'cutBed');
  for(const [a,c,n,f] of ceiling){
    if(c-a<.0001||f-n<.0001)continue;
    const uv=[[a,-f],[c,-f],[c,-n],[a,-n]];
    b.floor((a+c)/2,top,(n+f)/2,c-a,f-n,0x777e81,'cutConcrete',uv);
  }
  for(const [x,z,u,v,side] of edges){
    const length=Math.hypot(u-x,v-z);
    if(length<.0001)continue;
    const long=x===u;
    b.at((x+u)/2,bottom,(z+v)/2,long?Math.PI*.5*side:side>0?0:Math.PI,()=>{
      b.wall(0,h/2,0,length,h,long?0x858889:0x494e4e,'cutConcrete');
      b.wall(0,.622,.014,length,1.244,0x424649,'paint');
      if(!long)return;
      b.wall(0,2.822,.021,length,.229,shade,'paint');
      b.wall(0,h-.51,.018,length,.281,0x464d51,'steel');
      for(let d=Math.ceil(z/3.5)*3.5;d<v;d+=3.5){
        const a=((z+v)/2-d)*side;
        b.wall(a,h/2,.012,.042,h,0x39464d,'paint');
        if(d%14===0&&d>z+1.6&&d<v-1.6){
          const y=Math.min(h-.94,4.173);
          b.wall(a,y,.034,3.09,.178,0x293438,'paint');
          b.wall(a,y,.047,2.92,.094,0xfff0d7,'light');
        }
      }
    });
  }
  if(lights&&level.tracks.length)alumbrado(b,level,plan);
  for(const t of tubes)boca(b,t,bottom,h);
}
