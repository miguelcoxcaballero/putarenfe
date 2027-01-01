// Enlaces al haz de vías. En el plano local E,N resolvemos dos giros
// separados por una recta común. Cada giro es clotoide–arco–clotoide,
// con curvatura nula en las tangencias y máxima 1/R en la parte circular.
// No se aplica el suavizado del corredor sobre estos puntos de control.
import {RAD,clamp,distance,lengths,indexAt,sampleEvery} from './geo.js';
import {bearing,deltaAngle,offset} from './eje-local.js';

const PI=Math.PI,wrap=a=>a-2*PI*Math.floor((a+PI)/(2*PI));
const velocity=r=>Math.floor(Math.sqrt(200*r/11.8)/5)*5;
const angle=(a,b,sx)=>Math.atan2(b[1]-a[1],(b[0]-a[0])*sx);

// Integrales de Fresnel de la transición de longitud L hasta la abscisa
// s. Al limitar L/R a 0,24, el ángulo máximo de la espiral es de 0,12 rad.
function ramp(r,L,s){
  if(!s)return [0,0];
  const h=s*s/(2*r*L),h2=h*h;
  return [s*(1+h2*(-1/10+h2*(1/216-h2/9360))),
    s*h*(1/3+h2*(-1/42+h2*(1/1320-h2/75600)))];
}
function bend(delta,r){
  const turn=Math.abs(delta),half=turn*.5;
  const L=Math.min(r*turn,r*.24,velocity(r)*1.12);
  const [x,y]=ramp(r,L,L);
  const chord=2*(x*Math.cos(half)+y*Math.sin(half)+r*Math.sin(half-L/(2*r)));
  return {r,delta,L,x,y,chord,length:r*turn+L};
}
function atBend(curve,s){
  const {r,delta,L,x,y,chord,length}=curve;
  const sign=Math.sign(delta),turn=Math.abs(delta);
  if(s<=L){
    const [u,v]=ramp(r,L,s);
    return [u,v*sign];
  }
  if(s<length-L){
    const first=L/(2*r),a=first+(s-L)/r;
    return [x+r*(Math.sin(a)-Math.sin(first)),sign*(y+r*(Math.cos(first)-Math.cos(a)))];
  }
  const [u,v]=ramp(r,L,Math.max(0,length-s));
  return [chord*Math.cos(turn/2)-u*Math.cos(turn)-v*Math.sin(turn),
    sign*(chord*Math.sin(turn/2)-u*Math.sin(turn)+v*Math.cos(turn))];
}
// Rumbo de la recta común por anulación del residuo transversal. Si el
// origen es un fondo de saco se prueban ambos lados del haz, sin invertir
// su sentido para acortar artificialmente la salida.
function tangent(d,alpha,gamma,r){
  const choices=v=>Math.abs(v)>1.65?[v,v-Math.sign(v)*2*PI]:[v];
  let best=null,score=Infinity;
  for(const a of choices(wrap(alpha)))for(const b of choices(wrap(gamma))){
    const trial=beta=>{
      const c=bend(beta-a,r),e=bend(b-beta,r);
      const f=d*Math.sin(beta)+c.chord*Math.sin((a-beta)/2)+e.chord*Math.sin((b-beta)/2);
      return {c,e,f,beta};
    };
    let p=trial(-PI/2);
    for(let i=1;i<=20;i++){
      const q=trial(-PI/2+i*PI/20);
      if(p.f*q.f<=0){
        let lo=p,hi=q;
        for(let j=0;j<34;j++){
          const mid=trial((lo.beta+hi.beta)*.5);
          if(lo.f*mid.f<=0)hi=mid;else lo=mid;
        }
        const {c,e,beta}=hi;
        const line=d*Math.cos(beta)-c.chord*Math.cos((a-beta)/2)-e.chord*Math.cos((b-beta)/2);
        const length=c.length+line+e.length;
        const left=Math.abs(c.delta),right=Math.abs(e.delta);
        if(line>=-.00001&&Math.max(left,right)<3.9&&left+right<5.4&&length<score){
          score=length;best={c,e,beta,line:Math.max(0,line),length};
        }
      }
      p=q;
    }
  }
  return best;
}
function coordinatesOf(start,end,sx,phi,solution){
  const {c,e,beta,line}=solution;
  const pts=[start];
  const add=(base,x,y,theta)=>{
    const u=x*Math.cos(theta)-y*Math.sin(theta);
    const v=x*Math.sin(theta)+y*Math.cos(theta);
    const q=[base[0]+u/(111195*sx),base[1]+v/111195];
    if(distance(pts.at(-1),q)>.0005)pts.push(q);
  };
  const arc=(curve,theta)=>{
    const base=pts.at(-1);
    const count=Math.ceil(curve.length/Math.min(64,.032*curve.r,Math.max(8,curve.L/5)));
    for(let i=1;i<=count;i++)add(base,...atBend(curve,curve.length*i/count),theta);
  };
  arc(c,phi+beta-c.delta);
  const base=pts.at(-1),count=Math.ceil(line/275);
  for(let i=1;i<=count;i++)add(base,line*i/count,0,phi+beta);
  arc(e,phi+beta);
  pts[pts.length-1]=end;
  return pts;
}
function link(a,b,from,to,r){
  const sx=Math.cos(a[1]*RAD),phi=angle(a,b,sx);
  const d=111195*Math.hypot((b[0]-a[0])*sx,b[1]-a[1]);
  if(d<5)return null;
  const first=angle(a,offset(a,from,10),sx);
  const last=angle(b,offset(b,to,10),sx);
  const solution=tangent(d,first-phi,last-phi,r);
  if(!solution||solution.length>d*2.9+880)return null;
  const {c,e}=solution;
  return {pts:coordinatesOf(a,b,sx,phi,solution),length:solution.length,
    limit:Math.max(c.length,e.length)>4?velocity(r):Infinity,
    radius:r,bends:Number(c.length>4)+Number(e.length>4),longest:Math.max(c.L,e.L)};
}
function radii(norm,purpose){
  const r=Math.max(235,Math.min(1420,.65*norm.radius));
  const factor=({time:1.26,people:.74,earth:.91})[purpose]||1;
  return [...new Set([Math.ceil(norm.radius*1.04),Math.round(r*factor),Math.round(r*.68*factor),Math.round(r*.43*factor),
    Math.round(245*factor),225].map(v=>Math.max(225,v)))];
}
function impact(ground,pts,norm,purpose,land){
  let cost=0,km=0;
  let p=pts[0],z=ground.at(...p);
  for(let i=1;i<pts.length;i++){
    const q=pts[i],d=distance(p,q);
    if(i<pts.length-1&&d<.1)continue;
    const mask=ground.flags(...q),h=ground.at(...q);
    const price=land?land(q,mask):mask&2?20:0;
    cost+=d*((mask&4?180:mask&1?15:0)+price+Math.min(5,Math.abs((h-z)/d)/norm.grade)*(purpose==='earth'?9:3));
    km+=d;p=q;z=h;
  }
  return km?cost/km:0;
}
function score(ground,curve,span,norm,purpose,land){
  const speed=Math.min(norm.speed,curve.limit),ref=Math.min(norm.speed,150);
  const slow=Math.max(0,ref/speed-1);
  // Equivalencia aproximada entre segundos de acceso y metros de obra.
  const length=curve.length-span;
  const delay=slow*curve.length*(purpose==='time'?.8:.4);
  const civil=impact(ground,curve.pts,norm,purpose,land);
  return length+delay+civil*curve.length*(purpose==='earth'?.027:.011)+span*.027;
}
function access(ground,base,from,norm,purpose,land){
  const {point:p,direction:dir,half}=from;
  const lengthsFrom=lengths(base),km=lengthsFrom.at(-1);
  const start=offset(p,dir,half);
  const turn=deltaAngle(dir,bearing(p,base[Math.min(base.length-1,4)]))*RAD;
  const wanted=Math.max(500,Math.min(1400,.65*norm.radius)*(1.28+1.25*turn))+half;
  const options=new Set(),rads=radii(norm,purpose);
  for(const scale of [.45,.74,1,1.48,2.1,3.3]){
    const target=Math.min(km*.44,Math.max(.15+half*.001,wanted*.001*scale));
    const i=Math.min(base.length-2,indexAt(lengthsFrom,target));
    if(i>0&&lengthsFrom[i]*1000>half+65)options.add(i);
  }
  let best=null,cost=Infinity;
  for(const i of options){
    const end=base[i],to=bearing(end,base[i+1]),span=lengthsFrom[i]*1000-half;
    for(const r of rads){
      const curve=link(start,end,dir,to,r);
      if(!curve)continue;
      const value=score(ground,curve,span,norm,purpose,land);
      if(value<cost){best={...curve,i};cost=value}
    }
  }
  return best;
}
// En un enlace muy corto el empalme puede ocupar todo el tramo. En ese
// caso el eje del corredor desaparece y varios estudios podrían coincidir.
// Se ensayan también desvíos aguas abajo de la garganta, todavía tangentes
// a la estación. La ganancia en suelo se sopesa con la vía adicional.
function direct(ground,a,b,norm,purpose,land,prior){
  const first=offset(a.point,a.direction,a.half),last=offset(b.point,b.direction,-b.half);
  const span=distance(first,last)*1000;
  const samples=pts=>sampleEvery(pts,.05,20,20).pts;
  const previous=prior.filter(t=>t.linked).map(t=>samples(t.linked));
  const distinct=pts=>{
    if(!previous.length)return true;
    const trial=samples(pts);
    return previous.every(other=>trial.some((p,i)=>distance(p,other[i])>.035));
  };
  let best=null,alternative=null,least=Infinity,cost=Infinity;
  function compare(l,r){
    const start=l?offset(a.point,a.direction,a.half+l):first;
    const end=r?offset(b.point,b.direction,-b.half-r):last;
    for(const rad of radii(norm,purpose)){
      const curve=link(start,end,a.direction,b.direction,rad);
      if(!curve)continue;
      if(l)curve.pts.unshift(first);
      if(r)curve.pts.push(last);
      curve.length+=l+r;
      const pts=[a.point,...curve.pts,b.point];
      if(crossing(pts))continue;
      const value=score(ground,curve,span,norm,purpose,land);
      if(!l&&!r&&value<least){best=curve;least=value}
      if(value<cost&&distinct(pts)){alternative=curve;cost=value}
    }
  }
  compare(0,0);
  if(previous.length&&(!best||!distinct([a.point,...best.pts,b.point]))){
    const step=clamp(span*.1,60,155);
    for(const n of [step,2*step,3*step]){
      compare(n,0);compare(0,n);compare(n,n);
    }
  }
  return alternative||best;
}
export function approach(ground,base,a,b,norm,purpose,land,prior=[]){
  const left=access(ground,base,a,norm,purpose,land);
  const right=access(ground,base.slice().reverse(),{...b,direction:(b.direction+180)%360},norm,purpose,land);
  const section=(curve,from,to)=>({from,to,limit:Math.min(curve.limit,norm.speed),radius:curve.radius,
    transitions:2*curve.bends,spiral:Math.round(curve.longest)});
  if(left&&right&&left.i+right.i<base.length-1){
    const middle=base.slice(left.i+1,base.length-right.i-1);
    const path=[a.point,...left.pts,...middle,...right.pts.reverse(),b.point];
    return {path,zones:[section(left,0,left.pts.length),section(right,path.length-1-right.pts.length,path.length-1)]};
  }
  const whole=direct(ground,a,b,norm,purpose,land,prior);
  if(!whole)return null;
  const path=[a.point,...whole.pts,b.point];
  return {path,zones:[section(whole,0,path.length-1)]};
}
export function crossing(path){
  // Detectar un bucle local al volver hacia una terminal, sin comparar
  // todos los pares de segmentos en un itinerario de cientos de km.
  const cells=new Map();
  const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i];
    for(let x=Math.floor(Math.min(a[0],b[0])*125);x<=Math.floor(Math.max(a[0],b[0])*125);x++){
      for(let y=Math.floor(Math.min(a[1],b[1])*125);y<=Math.floor(Math.max(a[1],b[1])*125);y++){
        const key=x*10000+y,list=cells.get(key)||[];
        for(const j of list){
          if(j===i-1)continue;
          const c=path[j-1],d=path[j];
          if(turn(a,b,c)*turn(a,b,d)<0&&turn(c,d,a)*turn(c,d,b)<0)return true;
        }
        list.push(i);cells.set(key,list);
      }
    }
  }
  return false;
}

// Ensayo de cabida previo al encargo. En un corredor largo es posible
// desplazar el enlace libremente y será el optimizador el que lo resuelva.
export function fits(a,b){
  if(distance(a.point,b.point)>3.5)return true;
  const start=offset(a.point,a.direction,a.half),end=offset(b.point,b.direction,-b.half);
  return !!link(start,end,a.direction,b.direction,225);
}

// El catálogo histórico puede situar un tren en el centro del vestíbulo
// GTFS. En una circulación que continúa por la obra propia, enlazar el
// extremo de esa geometría con el andén físico sin alterar los datos GTFS.
export function joinPlatform(pts,reverse,stop){
  if(!Number.isFinite(stop?.bearing)||pts.length<2)return pts;
  const path=reverse?pts.slice().reverse():pts,p=[stop.lon,stop.lat];
  const cum=lengths(path),len=cum.at(-1);
  if(!len)return pts;
  const targetAt=d=>{
    const i=indexAt(cum,d),next=path[i+1];
    const f=(d-cum[i])/(cum[i+1]-cum[i]||1);
    const target=path[i].map((v,j)=>v+(next[j]-v)*f);
    return {i,target,angle:bearing(path[i],next)};
  };
  const max=len*.44,base=Math.min(max,1.35);
  const dir=stop.bearing+(stop.terminal||deltaAngle(stop.bearing,bearing(p,targetAt(base).target))<90?0:180);
  const start=offset(p,dir,Math.min(stop.half||100,base*260));
  const result=(head,i)=>reverse?[...head,...path.slice(i+1)].reverse():[...head,...path.slice(i+1)];
  // Buscar una tangencia más lejos si el primer intento cae en una curva
  // de la línea original. No cortar la otra garganta al enlazar dos obras.
  const tests=[base,Math.min(max,2.1),Math.min(max,3.55),base*.74,base*.5];
  for(const d of new Set(tests)){
    const {target,i,angle}=targetAt(d);
    const curve=link(start,target,dir,angle,225);
    if(curve&&!crossing([p,...curve.pts]))return result([p,...curve.pts],i);
  }
  // Tramos heredados de GTFS que solo unen dos centros de estación. Si
  // no hay espacio ni geometría suficiente para resolver el enlace físico,
  // interpolar ambas tangentes exclusivamente para el dibujo del tren.
  // Nunca se utiliza esta aproximación para admitir una obra nueva.
  const {target,i,angle}=targetAt(base);
  const reach=distance(start,target)*330;
  const c=offset(start,dir,reach),q=offset(target,angle,-reach);
  const head=[p,start];
  for(let n=1;n<32;n++){
    const t=n/32,u=1-t;
    head.push(start.map((x,j)=>u*u*u*x+3*u*u*t*c[j]+3*u*t*t*q[j]+t*t*t*target[j]));
  }
  head.push(target);
  return result(head,i);
}
