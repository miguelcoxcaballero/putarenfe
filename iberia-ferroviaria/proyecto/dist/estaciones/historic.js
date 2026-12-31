import {footprint,span,centers,TAU,blend,tone} from './geometry.js';
import {paired,glazedSide} from './structure.js';
import {signBox,shortName} from './infrastructure.js';
import {palacioWing,palacioScreen,forecourt,clockTower,rise} from './palacio.js';

const iron=0x284441,edge=0x43615b,bronze=0x977846,copper=0x817049,
      terra=0xa55235,brick=0xb4553b,stone=0xb1aaa0,ivory=0xe0cba6,
      ochre=0xc79649,glass=0x659896,zinc=0x8e9894;
const pi=Math.PI;
function arch(b,x,y,z,rx,ry,radius,col,n=14){
  let a=[x+rx,y,z];
  for(let i=1;i<=n;i++){
    const t=i*pi/n;
    const c=[x+Math.cos(t)*rx,y+Math.sin(t)*ry,z];
    b.beam(a,c,radius*2,radius*2,col,'steel');
    a=c;
  }
}
function windowArch(b,x,z,w,lower,spring,rise,valencia=false){
  const half=w*.5,bar=valencia?0x477468:iron;
  b.wall(x,(lower+spring)*.5,z,w,spring-lower,0x35464a,'window');
  let previous=[x+half,spring,z];
  for(let i=1;i<=9;i++){
    const t=pi*i/9;
    const point=[x+Math.cos(t)*half,spring+Math.sin(t)*rise,z];
    b.panel([previous,point,[x,spring,z]],0x466062,'window');
    if(i%3===0)b.beam([x,spring,z+.013],[point[0],point[1],z+.013],.036,.054,bar);
    previous=point;
  }
  arch(b,x,spring,z+.081,half+.071,rise+.048,.086,valencia?ivory:0xb26b44,10);
  b.box(x,spring,z+.074,w+.073,.142,.143,bar,'steel');
  b.box(x,(lower+spring)*.5,z+.056,.072,spring-lower,.092,bar,'metal');
  for(const s of [-1,1]){
    b.box(x+s*(half+.071),(lower+spring)*.5,z+.06,.167,spring-lower,.16,valencia?ivory:terra,'paint');
    b.box(x+s*half,spring,z+.096,.272,.211,.28,ivory,'paint');
  }
  b.box(x,lower,z+.139,w+.33,.138,.441,valencia?ivory:stone,'paint');
}

// Side pavilions follow the 1892 terminal's brick and ceramic construction.
// The tall pilasters, granite base and upper ironwork belong to the building,
// not to the cartographic silhouettes around it.
// Most provincial fronts are pale render or stone. Brick is kept for the ones
// known for it. Each building carries the name of its own station.
const brickwork=/toledo/;
function pavilionFace(b,w,h,flagship,valencia=false,name='',red=false) {
  const block=valencia?0xead6a6:red?terra:0xe6dcc6,trim=valencia?0xbd8b35:red?0xc08257:0xc4b08c;
  const h1=h*.455,h2=h*.858;
  if(red)b.wall(0,h*.5,0,w,h,0xffe6d9,'brick');
  else b.wall(0,h*.5,0,w,h,block,'paint');
  b.box(0,.41,.026,w,.83,.337,stone,'paint');
  b.box(0,.872,.068,w,.121,.422,0xc3b7a3,'paint');
  const spacing=flagship?4.128:5.76;
  const count=Math.max(2,Math.round(w/spacing)),dx=w/count;
  for(let i=0;i<count;i++){
    const x=-w*.5+(i+.5)*dx;
    if(flagship||b.detailed||i%2===0){
      const size=Math.min(dx*.599,3.346);
      windowArch(b,x,.031,size,.984,h1-1.42,.825,!red);
      windowArch(b,x,.036,size*.887,h1+.497,h2-1.177,.653,!red);
    }else{
      b.wall(x,h*.249,.033,dx*.617,h*.266,0x37484d,'window');
      b.wall(x,h*.673,.033,dx*.526,h*.271,0x365056,'window');
    }
    const p=x-dx*.5;
    b.box(p,h*.434,.14,.482,h*.861,.384,block,'paint');
    b.box(p,.876,.17,.607,1.576,.523,stone,'paint');
    b.box(p,h2-.167,.203,.769,.351,.697,trim,'paint');
    b.box(p,h2+.229,.186,.941,.137,.858,ivory,'paint');
    if(flagship){
      b.box(x,h*.904,.101,dx*.844,.614,.171,red?0x784331:0xa8946f,'paint');
      b.ball(x,h*.904,.242,.556,.687,.173,0xb58856,'metal');
      for(const s of [-1,1]){
        b.ball(x+s*dx*.233,h*.891,.196,.332,.163,.173,trim,'steel','leaf',0,0,s*.377);
        b.box(p+s*.176,h*.523,.36,.069,h*.591,.064,trim,'paint');
      }
    }
    if(valencia){
      for(const side of [-1,1]){
        b.ball(x+side*.37,h*.894,.308,.461,.46,.206,0xe38728,'paint');
        b.ball(x+side*.57,h*.919,.299,.436,.158,.17,0x386043,'leaf','oval',0,0,.49*side);
      }
    }
  }
  for(const [y,height,depth,col] of [
    [h1,.291,.597,trim],[h1+.239,.132,.693,stone],
    [h2,.167,.671,trim],[h2+.173,.178,.69,block],
    [h-.518,.168,.707,trim],[h-.299,.247,.88,block],[h-.107,.162,1.043,stone]]){
    b.box(0,y,.098,w+.31,height,depth,col,'paint');
  }
  if(flagship){
    b.box(0,h+.168,.249,w+.4,.128,.296,iron,'steel');
    b.box(0,h+1.23,.249,w+.4,.103,.15,iron,'steel');
    span(-w*.5,w*.5,.402,x=>b.box(x,h+.68,.23,.053,1.18,.065,iron,'steel'));
    if(!valencia&&name)signBox(b,0,h+.706,.402,Math.min(w*.79,11.3),.704,
      shortName(name).toUpperCase(),0,{bg:'#253934',fg:'#bdb5a0',fontSize:.66,weight:580},false);
    for(const s of [-1,1]){
      const x=s*(w*.5-.307);
      b.box(x,h+.511,.09,1.58,1.319,1.46,block,'paint');
      b.box(x,h+1.224,.09,1.73,.207,1.544,stone,'paint');
      b.column(x,h+1.569,.09,.379,.618,trim);
      b.ball(x,h+2.013,.09,.689,.734,.676,stone,'paint','ball');
    }
  }
}

export function historicPavilion(base,b,layout,r) {
  if(layout.halls.some(h=>h.style==='atocha-historic'))return palacioWing(base,b,layout,r);
  const {w,d,h}=r;
  const valencia=/valencia|nord/.test(layout.style)||/valencia|nord/.test(r.style);
  const red=brickwork.test(r.style)||brickwork.test(layout.style);
  // Under another storey, as on the street floors of Abando, the slab above is
  // the roof. A pitched one would come up through the platforms.
  const under=layout.levels.some(l=>l.y>r.y+h-1&&l.y<r.y+h+2.6&&[...l.halls,...l.platforms]
    .some(q=>Math.abs(q.x-r.x)<(q.w+w)*.5-1&&Math.abs(q.z-r.z)<(q.d+d)*.5-1));
  paired(base,b,r,()=>{
    b.at(0,0,-d*.5,pi,()=>pavilionFace(b,w,h,!under,valencia,layout.name,red));
    b.at(0,0,d*.5,0,()=>pavilionFace(b,w,h,false,valencia,'',red));
    const side=r.x<(layout.halls.find(q=>q.style==='atocha-historic')?.x||0)?-1:1;
    b.at(side*w*.5,0,0,side*pi*.5,()=>pavilionFace(b,d,h,false,valencia,'',red));
    if(valencia)b.at(-side*w*.5,0,0,-side*pi*.5,()=>pavilionFace(b,d,h,false,true));
    const rx=w*.5;
    b.box(0,h-.204,0,w+.263,.413,d+.231,0x6a6c69,'paint');
    if(!under)for(const s of [-1,1]){
      const x=s*rx;
      b.panel([[x,h,d*.5],[x,h,-d*.5],[0,h+2.366,-d*.5],[0,h+2.366,d*.5]],0xc9a18f,'corrugated');
      b.box(x,h+.11,0,.279,.241,d+.601,0x747775,'metal');
    }
    if(!under)b.box(0,h+2.313,0,.438,.191,d+.051,0x8e877b,'metal');
    if(!under)for(const s of [-1,1]){
      const z=s*(d*.5-.416);
      b.panel([[-rx,h,z],[rx,h,z],[0,h+2.38,z]],red?0xad6143:0xddd2ba,'paint');
    }
    centers(-d*.5,d*.5,13.4,(z)=>{
      const x=side*(w*.5-.718);
      base.box(x,h*.5,z,.733,h,.711,red?0xb9684a:0xe0d6c1,'paint');
      base.box(x,.512,z,.929,1.031,.941,stone,'paint');
    });
    if(w>12&&d>48&&!under){
      // Front two-storey pavilion set slightly proud of the body of the wing.
      b.box(0,h+.637,-d*.5+7.328,w+.24,1.478,14.682,red?0xa75534:0xddd2ba,'paint');
      b.box(0,h+1.484,-d*.5+7.328,w+.609,.222,15.1,0xc6b5a2,'paint');
      b.floor(0,h+1.602,-d*.5+7.328,w+.18,14.7,0xf5ebde,'concrete');
    }
  });
}

function ironCrest(b,roofY){
  // Stylised cast-iron crown with an open armillary sphere on the ridge.
  b.box(0,roofY+.303,0,3.52,.493,.666,iron,'metal');
  b.box(0,roofY+.674,0,2.489,.334,.761,edge,'metal');
  b.column(0,roofY+1.001,0,.441,.514,iron);
  const y=roofY+2.038;
  b.ball(0,y,0,1.537,1.567,1.522,0x577672,'metal','ball');
  for(let j=0;j<4;j++){
    b.at(0,y,0,j*pi*.25,()=>{
      arch(b,0,0,0,.843,.825,.05,bronze,11);
      arch(b,0,0,0,.843,-.825,.05,bronze,11);
    });
  }
  b.column(0,y+.975,0,.073,.494,bronze);
  b.ball(0,y+1.288,0,.322,.318,.322,bronze,'metal');
  for(const s of [-1,1]){
    b.tube([s*.537,roofY+.621,0],[s*3.302,roofY+.791,0],.1,iron);
    for(let i=0;i<7;i++){
      const x=s*(1.304+i*.334),j=roofY+.746+i*.104;
      b.ball(x,j,0,.247,1.269-i*.089,.239,edge,'metal','oval',0,0,s*.893);
    }
  }
}

function curtain(b,w,base,peak){
  const rx=w*.5,ry=peak-base;
  const height=x=>rise(rx,base,peak,x);
  const baseline=2.983;
  const n=20,dx=w/n;
  for(let i=0;i<n;i++){
    const x=-rx+dx*i,k=x+dx,y0=height(x),y1=height(k);
    const jamb=i%4===0?.178:.089;
    b.panel([[x,baseline,0],[k,baseline,0],[k,y1,0],[x,y0,0]],i%2?0x648f8f:0x729499,'skylight');
    b.box(x,(baseline+y0)*.5,.04,jamb,y0-baseline,.212,iron,'steel');
    if(b.detailed)b.box(x+dx*.5,(baseline+(y0+y1)*.5)*.5,.072,.036,(y0+y1)*.5-baseline,.075,edge,'metal');
    const p=[x,y0,.181],q=[k,y1,.181];
    b.beam(p,q,.306,.351,iron);b.beam([x,y0-.777,.161],[k,y1-.777,.161],.137,.188,edge);
  }
  for(let y=baseline;y<peak-.35;y+=1.46){
    const radius=(rx*rx+ry*ry)/(2*ry);
    const len=y<base?w:2*Math.sqrt(Math.max(0,radius**2-(y-peak+radius)**2));
    b.box(0,y,.096,len,.067,.117,iron,'steel');
  }
  b.box(0,baseline,.149,w,.469,.404,iron,'steel');
  b.box(0,baseline+.331,.174,w,.096,.61,bronze,'metal');
  b.box(0,base,.151,w,.241,.314,iron,'steel');
}

export function historicNave(base,b,r,minute,level){
  const {w,d,h}=r,rx=w*.5;
  const eave=h*.432,ry=h-eave;
  const radius=(rx*rx+ry*ry)/(2*ry),half=Math.asin(rx/radius);
  const curve=(t,z,inset=0)=>{
    const a=half*(1-2*t/pi);
    return [(radius-inset)*Math.sin(a),h-radius+(radius-inset)*Math.cos(a),z];
  };
  paired(base,b,r,()=>{
    b.at(0,0,-d*.5,pi,()=>{
      palacioScreen(b,w,eave,h,minute);
      ironCrest(b,h);
    });
    forecourt(base,r,level);
    clockTower(base,b,minute,36.36,72.86);
    b.at(0,0,d*.5,0,()=>curtain(b,w,eave,h));
    // The historic De Dion vault has ten great untied iron trusses over a
    // span of 48.76 m. The outer and inner chord, web and riveted feet are
    // separate, so the geometry reads from inside as well as above the roof.
    for(let i=0;i<10;i++){
      const z=-d*.5+i*d/9;
      const n=b.detailed?38:24;
      for(let j=0;j<n;j++){
        const a=pi*j/n,k=pi*(j+1)/n;
        const p=curve(a,z,.174),q=curve(k,z,.174);
        const u=curve(a,z,1.374),v=curve(k,z,1.374);
        b.beam(p,q,.211,.318,iron);
        b.beam(u,v,.213,.303,edge);
        b.beam(j%2?p:u,j%2?v:q,.107,.177,iron);
        b.beam(p,u,.101,.165,iron);
        if(b.detailed){
          for(const s of [-1,1])b.beam([u[0],u[1],z+s*.168],[v[0],v[1],z+s*.168],.041,.07,0x69716a);
        }
      }
      for(const s of [-1,1]){
        const x=s*(rx-.765);
        base.box(x,.653,z,1.417,1.324,1.381,stone,'paint');
        base.box(x,1.283,z,1.522,.224,1.48,0xc6bdad,'paint');
        base.box(x,1.508,z,1.336,.229,1.18,iron,'metal');
        base.box(x,eave*.5+.811,z,.741,eave-1.481,.63,iron,'steel');
        base.box(x,eave*.515+.633,z,.903,eave-1.382,.347,edge,'steel');
        base.box(x,eave-.341,z,1.424,.734,1.061,iron,'metal');
        base.contact(x,0,z,2.893,2.983,.72);
        for(let l=0;l<5;l++){
          const y=1.613+(eave-1.93)*l/5;
          b.beam([x-s*.456,y,z+.322],[x+s*.446,y+(eave-1.93)*.2,z+.32],.092,.106,edge);
        }
      }
    }
    const count=b.detailed?40:28;
    for(let i=0;i<count;i++){
      const a=i*pi/count,k=(i+1)*pi/count;
      const crown=Math.abs((a+k)*.5-pi*.5);
      const hasLight=crown<.378||(crown>1.17&&crown<1.46);
      const p=curve(a,-d*.5),q=curve(k,-d*.5),r0=curve(k,d*.5),s=curve(a,d*.5);
      b.panel([p,q,r0,s],hasLight?0x94b3ac:0xc7ccc1,hasLight?'skylight':'corrugated');
      b.beam(p,s,.132,.143,hasLight?edge:zinc);
    }
    for(const s of [-1,1]){
      const x=s*rx;
      b.box(x,eave,0,.463,.529,d+1.1,edge,'metal');
      b.box(x,eave+.381,0,.611,.183,d+.81,zinc,'metal');
      b.at(x,0,0,s*pi*.5,()=>{
        b.wall(0,7.718,-.343,d,6.41,0xffdfcb,'brick');
        b.box(0,4.771,-.249,d,.478,.867,terra,'paint');
        b.box(0,10.569,-.212,d,.416,.805,0x9a5638,'paint');
        centers(-d*.5,d*.5,5.617,(x,step)=>{
          b.box(x-step*.5,7.777,-.399,.404,6.661,.678,0xa96242,'paint');
          b.wall(x,7.918,-.416,step*.643,3.82,0x425658,'window',pi);
          b.box(x,7.918,-.434,.119,3.821,.125,iron,'steel');
          b.box(x,8.081,-.434,step*.643,.143,.151,iron,'steel');
        });
      });
      // Internal iron gallery over each of the lateral arcades.
      base.box(s*(rx-1.88),4.456,0,3.74,.292,d-.424,0x9f8464,'paint');
      base.box(s*(rx-3.639),4.604,0,.211,.319,d-.78,iron,'metal');
      base.box(s*(rx-3.639),5.491,0,.091,.119,d-.715,edge,'metal');
      span(-d*.5,d*.5,b.detailed?1.179:2.437,z=>base.box(s*(rx-3.639),5.02,z,.063,1.011,.084,iron,'metal'));
      centers(-d*.5,d*.5,8.436,(z)=>{
        const x=s*(rx-3.646);
        base.column(x,2.277,z,.11,4.532,iron);
        base.column(x,.378,z,.177,.769,edge);
        base.column(x,4.089,z,.248,.367,edge);
      });
    }
    span(-d*.5,d*.5,3.741,z=>{
      const a=curve(1.184,z,.022),p=curve(1.568,z,.014),k=curve(1.961,z,.022);
      b.beam(a,p,.067,.087,edge);b.beam(p,k,.067,.087,edge);
    });
    b.box(0,h+.247,0,1.414,.621,d+.671,edge,'metal');
    b.box(0,h+.667,0,1.923,.182,d+.767,zinc,'metal');
  });
}

// Valencian modernisme uses a light stucco wall, orange-tree ornament and
// castellated towers, rather than the Madrid terminal's red brick pavilions.
export function nordFacade(base,cover,r,minute) {
  const {w,d,h}=r;
  paired(base,cover,r,()=>{
    cover.at(0,0,-d*.5,pi,()=>{
      pavilionFace(cover,w,h,false,true);
      for(const x of [-w*.443,0,w*.443]){
        const width=w*(x?.118:.157);
        cover.box(x,h*.58,1.193,width,h*1.164,2.51,0xe9d2a4,'paint');
        cover.at(x,0,2.44,0,()=>pavilionFace(cover,width,h*1.14,false,true));
        span(x-width*.468,x+width*.468,1.07,p=>{
          cover.box(p,h*1.169,2.591,.499,h*.086,.627,0xf1d7ab,'paint');
        });
        if(!x){
          cover.sign(0,h*.948,2.841,2.223,2.223,String(Math.round(minute)),0,{style:'clock',bg:'#d6ba81'});
          cover.sign(0,h*.496,2.967,width*.85,.807,'VALÈNCIA NORD',0,{bg:'#294636',fg:'#f0d7b4'});
          cover.column(0,h*1.24,2.153,.088,1.819,bronze);
          for(const s of [-1,1])cover.ball(s*.725,h*1.282,2.145,1.692,.319,.597,bronze,'metal','oval',0,0,s*.39);
        }
      }
    });
    for(const side of [-1,1]){
      cover.at(side*w*.5,0,0,side*pi*.5,()=>pavilionFace(cover,d,h,false,true));
    }
    cover.box(0,h-.137,0,w+.231,.296,d+.162,0xaf9270,'paint');
    cover.floor(0,h+.018,0,w,d,0xd4c4a8,'corrugated');
    if(w>18)span(-w*.424,w*.424,8.43,x=>{
      base.column(x,h*.5,0,.227,h,0x36574e);
      base.column(x,.32,0,.388,.648,stone);
      base.column(x,h-.272,0,.496,.549,0x4f7064);
    });
  });
}
