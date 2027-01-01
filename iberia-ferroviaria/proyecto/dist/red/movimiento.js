// Los impulsos se suman en escala logarítmica. Ni el tamaño del salto de la
// rueda ni el número de eventos que entregue el navegador cambia el destino.
import {clamp} from './geo.js';
export class WheelMotion{
  constructor(t){
    this.time=t;this.left=0;this.px=this.py=0;
  }
  add(factor,x,y){
    this.left+=Math.log(Math.max(.001,factor));
    this.px=x;this.py=y;
  }
  step(time){
    const dt=clamp(time-this.time,4,50);this.time=time;
    const gain=1-Math.exp(-dt/38);
    const inc=clamp(this.left*gain,-.29,.29);
    const move=Math.abs(this.left-inc)<.0017?this.left:inc;
    this.left-=move;
    return Math.exp(move);
  }
}

// Velocidad en píxeles por ms. El impulso se desvanece según el tiempo
// transcurrido, igual en un teléfono de 60 Hz y en un monitor de 144 Hz.
export class Glide{
  constructor(t){
    this.time=t;this.vx=this.vy=0;this.samples=0;this.last=0;
  }
  push(dx,dy,t){
    const dt=clamp(t-this.time,5,118);this.time=t;
    const k=dt>80||!this.samples?1:1-Math.exp(-dt/29);
    this.vx+=(dx/dt-this.vx)*k;
    this.vy+=(dy/dt-this.vy)*k;
    this.samples++;
  }
  start(t,span){
    const speed=Math.hypot(this.vx,this.vy);
    if(this.samples<2||t-this.time>80||speed<.13)return false;
    const d=Math.min(1,span*.21/(speed*78),2.65/speed)*Math.exp(-Math.max(0,t-this.time)/50);
    this.x=this.vx*d*78;this.y=this.vy*d*78;this.time=t;
    return Math.hypot(this.x,this.y)>5;
  }
  step(t){
    const k=1-Math.pow(1-clamp((t-this.time)/234,0,1),3);
    const diff=k-this.last;this.last=k;
    return [this.x*diff,this.y*diff,k<1];
  }
}

// Proyección afín exacta del plano horizontal que contenía la tinta. El
// margen también se transforma. Los hit tests quedan en coordenadas lógicas.
export function registration(cam){
  return {region:cam.region,w:cam.w,h:cam.h,height:cam.factor?cam.h0/cam.factor:0,
    corners:[[0,0],[cam.w,0],[0,cam.h]].map(p=>cam.groundAt(...p,true))};
}
export function drift(k,c){
  if(!k||k.region!==c.region||k.w!==c.w||k.h!==c.h)return null;
  const [o,p,q]=k.corners.map(([x,y])=>c.xy(x,y,k.height));
  return [(p[0]-o[0])/c.w,(p[1]-o[1])/c.w,(q[0]-o[0])/c.h,(q[1]-o[1])/c.h,o[0],o[1]];
}
export function cssMatrix(m,pad,sx=1,sy=1){
  const [a,b,c,d,e,f]=m;
  return 'matrix('+[a*sx,b*sx,c*sy,d*sy,e+pad*(1-a-c),f+pad*(1-b-d)].map(q=>Math.round(q*1e6)/1e6).join(',')+')';
}
// Al arrastrar se puede llegar a ver la orla de la imagen anterior. El
// fundido se aplica una sola vez en la parte que no se ve en reposo.
export function softenEdges(ctx,c,pad,width=26){
  const edge=(x,y,w,h,dx,dy)=>{
    const ramp=ctx.createLinearGradient(x,y,x+dx,y+dy);
    ramp.addColorStop(0,'#000');ramp.addColorStop(1,'#0000');
    ctx.fillStyle=ramp;ctx.fillRect(x,y,w,h);
  };
  const w=c.w+pad*2,h=c.h+pad*2,r=Math.min(pad,width);
  ctx.save();ctx.globalCompositeOperation='destination-out';ctx.globalAlpha=1;
  edge(-pad,-pad,r,h,r,0);edge(c.w+pad,-pad,-r,h,-r,0);
  edge(-pad,-pad,w,r,0,r);edge(-pad,c.h+pad,w,-r,0,-r);
  ctx.restore();
}
// Margen que falta en las cuatro esquinas de pantalla, en píxeles del
// fotograma original. Si es negativo aún hay papel de sobra al girar.
export function marginNeeded(m,c){
  if(!m)return Infinity;
  const [a,b,u,v,x,y]=m,d=a*v-b*u;
  if(Math.abs(d)<1e-10)return Infinity;
  let gap=-Infinity;
  for(const i of [0,c.w])for(const j of [0,c.h]){
    const p=((i-x)*v-(j-y)*u)/d,q=((j-y)*a-(i-x)*b)/d;
    gap=Math.max(gap,-p,p-c.w,-q,q-c.h);
  }
  return gap;
}
// Al alejar la cámara, la última vista del edificio puede ser menor que
// la pantalla. Su borde se disuelve en las calles sin esperar al dibujante.
export function carryTown(scene,c,last){
  const style=scene.canvas.style;
  const m=last&&drift(last,c);
  style.transform=m?cssMatrix(m,0):'';
  const gap=m?marginNeeded(m,c):0;
  const edge=gap>.25?Math.round(clamp(2+gap*1.35,6,Math.min(c.w,c.h)*.28)):0;
  scene.exposed=edge?clamp(gap/(.12*Math.min(c.w,c.h)),0,1):0;
  if(edge===scene.edge)return;
  scene.edge=edge;
  style.maskImage=edge?['right','bottom'].map(dir=>
    `linear-gradient(to ${dir},transparent,#000 ${edge}px,#000 calc(100% - ${edge}px),transparent)`).join(','):'';
  style.maskComposite=edge?'intersect':'';
}
