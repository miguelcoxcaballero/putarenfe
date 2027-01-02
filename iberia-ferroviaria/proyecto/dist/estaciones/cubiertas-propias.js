// Cubiertas de andén dibujadas según fotografías: la gran cercha de Medina del Campo y los tejadillos a dos aguas de Miranda.
import {span} from './geometry.js';

// Nave de hierro a dos aguas, con los hastiales cerrados por celosía y vidrio.
function cercha(b,r){
  const {w,d}=r,ro=0x7e2f2c,gr=0x6c777c,y=r.h*.6,H=r.h*.46,a=w/2,Y=x=>y+H*(1-Math.abs(x)/a);
  b.at(r.x,r.y||0,r.z,0,()=>{
    for(const s of [-1,1]){
      const p=[[s*(a+.7),y-.2],[0,y+H+.12]],q=(t)=>[p[0][0]+(p[1][0]-p[0][0])*t,p[0][1]+(p[1][1]-p[0][1])*t];
      for(const [t0,t1,mat,c] of [[0,.42,'corrugated',0x6b4a44],[.42,.62,'skylight',0xc9d6d8],[.62,1,'corrugated',0x6b4a44]]){
        const A=q(t0),B=q(t1),z=d/2+.3,P=[[A[0],A[1],z],[A[0],A[1],-z],[B[0],B[1],-z],[B[0],B[1],z]];
        b.panel(s>0?P:P.slice().reverse(),c,mat);const u=P.map(v=>[v[0],v[1]-.1,v[2]]);b.panel(s>0?u.reverse():u,mat==='skylight'?c:0x8c6a60,mat==='skylight'?mat:'paint');
      }
      b.box(s*(a-.7),y-.45,0,.3,.9,d,ro,'paint');span(-d/2+.6,d/2-.6,1.25,z=>b.box(s*(a-.7)+s*.17,y-.45,z,.06,.9,.1,0x9c4640,'paint'));
      span(-d/2+.5,d/2-.5,7.8,z=>{const x=s*(a-1.1);b.column(x,(y-.9)/2,z,.17,y-.9,gr,'metal');b.box(x,.45,z,.62,.9,.62,gr,'paint');b.box(x,y-1,z,.6,.24,.6,gr,'metal');for(const k of [-1,1])b.beam([x,y-2.4,z],[x,y-.8,z+k*1.7],.09,.14,gr);b.beam([x,y-2.3,z],[x-s*1.9,y-.4,z],.09,.14,gr)});
    }
    b.box(0,y+H+.3,0,1.6,.5,d,0x5d4038,'metal');
    span(-d/2+.3,d/2-.3,8.4,(z,i,n)=>{
      const fin=i===0||i===n;b.box(0,y-.1,z,w-1,.34,.26,ro,'paint');for(const s of [-1,1])b.beam([s*a,y-.1,z],[0,y+H-.1,z],.26,.34,ro);
      const m=fin?16:8;for(let k=1;k<m;k++){const x=-a+k*w/m;b.box(x,(y+Y(x))/2,z,fin?.09:.12,Y(x)-y,.12,ro,'paint');const e=k<m/2?1:-1,x1=x-e*w/m;b.beam([x,y,z],[x1,Math.max(y,Y(x1)),z],.08,.1,ro);if(fin)b.beam([x,Y(x),z],[x1,y,z],.07,.08,ro)}
      if(fin){const Z=z;b.panel([[-a,y,Z],[a,y,Z],[0,y+H,Z]],0x9fb0b0,'glass');for(let q=1;q<4;q++){const h=y+q*H/4,W=w*(1-q/4);b.box(0,h,Z,W,.09,.12,ro,'paint')}}
    });
    span(-d/2+5,d/2-5,8.4,z=>{for(const x of [-w*.3,w*.3]){b.box(x,y-.7,z,1.5,.12,.3,0xfff0d4,'light');b.box(x,y-.35,z,.04,.6,.04,gr,'metal')}});
  });
}

// Tejadillo a dos aguas con guardamalletas blancas y ménsulas de hierro, sobre una fila de columnas junto a la vía.
function aguas(b,layout,r){
  const {w,d}=r,ma=0x6a5c50,gr=0x8698a0,y=4.5,H=1.9,a=w/2+.5,hall=layout.halls.filter(h=>h.level===r.level&&h.h>5).sort((p,q)=>Math.abs(p.x-r.x)-Math.abs(q.x-r.x))[0],s=!hall||r.x>hall.x?1:-1;
  b.at(r.x,r.y||0,r.z,0,()=>{
    for(const k of [-1,1])for(const [t0,t1,mat,c] of [[0,.55,'corrugated',0x8d7a66],[.55,.82,'skylight',0xd9dfd6],[.82,1,'corrugated',0x8d7a66]]){
      const q=t=>[k*a*(1-t),y+H*t],A=q(t0),B=q(t1),z=d/2+.5,P=[[A[0],A[1],z],[A[0],A[1],-z],[B[0],B[1],-z],[B[0],B[1],z]];b.panel(k>0?P:P.slice().reverse(),c,mat);const u=P.map(v=>[v[0],v[1]-.07,v[2]]);b.panel(k>0?u.reverse():u,mat==='skylight'?c:0xb5a892,mat==='skylight'?mat:'paint');
    }
    for(const k of [-1,1])b.box(k*a,y-.14,0,.1,.34,d+1,0xe9e6dc,'paint');
    for(const Z of [-1,1]){const z=Z*(d/2+.5);for(const k of [-1,1]){b.beam([k*a,y-.05,z],[0,y+H-.05,z],.08,.36,0xe9e6dc);span(.3,a-.3,.5,x=>b.ball(k*x,y+H*(1-x/a)-.27,z,.3,.26,.07,0xe9e6dc,'paint'))}b.box(0,y+.5,z-Z*.2,a*1.5,.12,.1,ma,'paint');for(let i=-3;i<=3;i++)b.box(i*a*.2,y+.5+(H-.6)*(1-Math.abs(i)*.25)/2,z-Z*.2,.06,(H-.6)*(1-Math.abs(i)*.25),.06,ma,'paint')}
    span(-d/2+.6,d/2-.6,5.6,z=>{
      const x=s*(w/2-.75);b.column(x,2.25,z,.13,4.5,gr,'metal');b.box(x,.35,z,.44,.7,.44,gr,'paint');b.box(x,4.1,z,.36,.18,.36,gr,'metal');
      b.box(0,y-.02,z,w+.4,.16,.12,ma,'paint');for(const k of [-1,1])b.beam([k*a*.95,y,z],[0,y+H-.15,z],.1,.15,ma);b.box(0,y+H/2,z,.09,H,.09,ma,'paint');
      for(let i=0;i<4;i++){const t=i/4*Math.PI/2,u=(i+1)/4*Math.PI/2,R=1.3,p=q=>[x-s*(R-R*Math.cos(q)),y-1.4+R*Math.sin(q),z];b.beam(p(t),p(u),.07,.1,gr)}
    });
    span(-d/2+3,d/2-3,7,z=>b.box(0,y-.14,z,1.4,.08,.24,0xfff0d4,'light'));
  });
}
// Marquesina de madera laminada: pilares en V, costillas y tablero, como en los proyectos nuevos.
function madera(b,r){
  const {w,d}=r,h=r.h||5,pin=0xb98a57;
  b.at(r.x,r.y||0,r.z,0,()=>{
    b.box(0,h+.42,0,w,.16,d,0x62686a,'metal');b.box(0,h+.3,0,w-.1,.1,d-.1,0xcba36f,'floor');for(const s of [-1,1])b.box(s*w/2,h+.3,0,.14,.42,d+.1,pin,'floor');
    span(-d/2+.6,d/2-.6,2.4,z=>b.box(0,h+.08,z,w-.3,.36,.16,pin,'floor'));b.box(0,h-.2,0,.3,.5,d-1,pin,'floor');
    span(-d/2+4,d/2-4,9.6,z=>{b.box(0,.3,z,.7,.6,.7,0xbdb9ae,'concrete');for(const s of [-1,1])b.beam([0,.5,z],[0,h-.3,z+s*1.9],.22,.3,pin,'floor');b.box(0,h-.52,z+4.8,.3,.08,3,0xfff0d4,'light')});
  });
}
export function cubiertaPropia(b,layout,r){
  if(r.style==='cercha'){cercha(b,r);return true}
  if(r.style==='madera'){madera(b,r);return true}
  if(r.style==='aguas'){aguas(b,layout,r);return true}
}
