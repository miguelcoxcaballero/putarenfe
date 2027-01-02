// Piezas de proyectos en marcha: pasarela de acero corten, pérgola de madera y caja de la alta velocidad.
import {span} from './geometry.js';
const corten=0x7d4a33,pino=0xb98a57,hormigon=0xbdb9ae;

// Pasarela de acero corten con toldos plegados y tirantes, según las láminas de la estación intermodal de Lugo.
export function pasarela(b,p){
  const L=p.d,w=p.w,h=p.h||0;
  b.box(0,h-.35,0,w,.5,L,hormigon,'concrete');b.floor(0,h-.08,0,w-.2,L,0xcfc8ba,'granite');
  for(const s of [-1,1]){
    b.box(s*w/2,h-.35,0,.16,.9,L+.1,corten,'metal');b.box(s*w/2,h+1.1,0,.12,.08,L,corten,'metal');
    span(-L/2+.15,L/2-.15,.32,z=>b.box(s*w/2,h+.5,z,.05,1.15,.09,corten,'metal'));
  }
  const u=p.toldo||3.6,x0=-w/2+u/2+.4,n=Math.max(2,Math.round(L/6)),l=L/n;
  for(let i=0;i<n;i++){
    const z=-L/2+i*l,y=q=>h+3.2+(q?0:.75);
    for(const k of [0,1]){const a=z+k*l/2,c=a+l/2,P=[[x0-u/2,y(k),a],[x0-u/2,y(1-k),c],[x0+u/2,y(1-k)+.25,c],[x0+u/2,y(k)+.25,a]];b.panel(P,0x8a5338,'paint');b.panel(P.map(v=>[v[0],v[1]-.06,v[2]]).reverse(),0x9c6444,'paint')}
    const m=z+l/2;b.column(x0,h+2.9,m,.11,5.8,corten,'metal');for(const s of [-1,1])for(const q of [-1,1])b.tube([x0,h+5.6,m],[x0+s*u*.46,y(1)+.1,m+q*l*.46],.025,corten);
  }
}

// Gran pérgola de madera laminada sobre el patio intermodal: lamas a la sombra y pilares en abanico.
export function pergola(b,p){
  const {w,d}=p,h=p.h||9,nx=Math.max(2,Math.round(w/12)),nz=Math.max(2,Math.round(d/12));
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const x=-w/2+(i+.5)*w/nx,z=-d/2+(j+.5)*d/nz;b.column(x,h*.24,z,.3,h*.48,pino,'floor');b.box(x,.3,z,1,.6,1,hormigon,'concrete');
    for(let k=0;k<8;k++){const a=k/8*Math.PI*2,R=5.2;b.beam([x,h*.44,z],[x+Math.cos(a)*R,h-.5,z+Math.sin(a)*R],.2,.34,pino,'floor')}
  }
  for(const s of [-1,1]){b.box(s*w/2,h-.1,0,.35,.9,d+.4,pino,'floor');b.box(0,h-.1,s*d/2,w,.9,.35,pino,'floor')}
  span(-w/2+2,w/2-2,4,x=>b.box(x,h-.25,0,.26,.6,d,pino,'floor'));
  span(-d/2+.4,d/2-.4,.95,z=>b.box(0,h+.16,z,w,.28,.12,0xc79a66,'floor'));
}

// La caja de hormigón por la que ya pasan los trenes: muros, pilares entre vías y losa de cubierta a medio cerrar.
export function cajaAV(b,p){
  const {w,d}=p,h=p.h||9,k=p.hecho??1,l=d*k,z0=-d/2+l/2;
  for(const s of [-1,1]){b.box(s*w/2,h/2,0,.9,h,d,hormigon,'concrete');span(-d/2+4,d/2-4,8,z=>b.box(s*(w/2-.55),h/2,z,.3,h,.7,0xa9a59a,'concrete'));span(-d/2+6,d/2-6,16,z=>b.box(s*(w/2+.5),h*.62,z,.1,1.6,6,0x3d474b,'window'))}
  for(const x of p.pilares||[])span(-d/2+5,d/2-5,15,z=>{b.box(x,h/2,z,1,h,1.6,hormigon,'concrete');b.box(x,h-.6,z,4.4,.8,1.8,0xb2aea3,'concrete')});
  b.box(0,h+.35,z0,w+1,.9,l,hormigon,'concrete');span(-d/2+5,-d/2+l,15,z=>b.box(0,h-.35,z,w,.7,1.1,0xb2aea3,'concrete'));
  if(k<1)for(let x=-w/2+1;x<w/2;x+=1.4)b.tube([x,h+.4,-d/2+l],[x,h+.5,-d/2+l+1.6],.02,0x8a4b2c,'steel');
  if(p.parque)for(let i=0;i<Math.floor(d/26);i++){const z=-d/2+13+i*26;b.floor(0,h+.83,z,w-2,23,0x7f9c5c,'turf');for(let q=0;q<5;q++){const x=-w/2+8+q*(w-16)/4+((i*7+q*3)%5-2),H=4.5+((i*5+q)%4),c=[0x5d8040,0x6a8d48,0x527438][(i+q)%3];b.column(x,h+.8+H*.22,z+((q*5+i)%9-4),.14,H*.5,0x6d5440,'floor');for(let g=0;g<4;g++)b.ball(x+Math.cos(g*1.6)*H*.16,h+.8+H*(.56+g*.09),z+((q*5+i)%9-4)+Math.sin(g*1.6)*H*.16,H*.42,H*.34,H*.42,c,'leaf')}b.box(0,h+.86,z+12.6,w-2,.08,2.6,0xcfc0a2,'concrete')}
}

// Nave ferroviaria antigua: ladrillo, tejado a dos aguas y portones ciegos.
export function nave(b,p){
  const {w,d}=p,h=p.h||6,t=2.6;
  for(const s of [-1,1]){b.box(s*(w/2-.25),h/2,0,.5,h,d,0xa8634a,'paint');b.at(s*w/2,0,0,s*Math.PI/2,()=>{b.wall(0,h/2,.03,d,h,0xffffff,'brick');span(-d/2+4,d/2-4,7,x=>{b.box(x,h*.45,.06,2.6,h*.6,.1,0x5b5349,'paint');b.box(x,h*.78,.1,3,.3,.16,0xcbb895,'paint')})});
    b.at(0,0,s*d/2,s>0?0:Math.PI,()=>{b.wall(0,h/2,.03,w,h,0xffffff,'brick');b.panel([[-w/2,h,.03],[w/2,h,.03],[0,h+t,.03]],0xa8634a,'paint');b.box(0,2.3,.08,4.4,4.6,.12,0x6b4a35,'floor')});
    const P=[[s*(w/2+.5),h-.15,d/2+.5],[s*(w/2+.5),h-.15,-d/2-.5],[0,h+t+.1,-d/2-.5],[0,h+t+.1,d/2+.5]];b.panel(s>0?P:P.slice().reverse(),0x9a6a52,'clay');b.panel(s>0?P.slice().reverse():P,0x6e5a4b,'paint')}
}
