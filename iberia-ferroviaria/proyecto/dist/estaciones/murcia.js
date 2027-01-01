// Edificio histórico de Murcia del Carmen, la estación de MZA de la plaza de la Industria.
// Medido sobre fotografías de la fachada: once vanos de 3,73 m en el cuerpo central de dos plantas (cuatro, tres y
// cuatro), alas de una planta, zócalo de piedra, recercados blancos en arco rebajado y remate con reloj.
import {span} from './geometry.js';
import {hallFloor} from './structure.js';
const pi=Math.PI,ladrillo=0xe2a67c,blanco=0xf3efe4,piedra=0x9d978b,puerta=0x6d2222,verde=0x2c5a48,hierro=0x3b3f3e;

// Recercado en arco rebajado alrededor de un hueco de ancho o que arranca en y y mide h hasta la clave.
function marco(b,x,y,o,h,g=.34,sale=.16){
  const f=o*.17,R=(o*o/4+f*f)/(2*f),cy=y+h-R,a=Math.asin(o/2/R),n=6,pie=y+h-f;
  for(const s of [-1,1]){
    b.box(x+s*(o+g)/2,(y+pie)/2,sale/2,g,pie-y,sale,blanco,'paint');
    b.box(x+s*(o+g)/2,y+(pie-y)*.52,sale*.7,g*1.22,.3,sale*1.4,blanco,'paint');
  }
  for(let i=0;i<n;i++){
    const t=-a+2*a*(i+.5)/n,r=R+g/2,l=2*(R+g)*Math.sin(a/n)+.03;
    b.box(x+Math.sin(t)*r,cy+Math.cos(t)*r,sale/2,l,g,sale,blanco,'paint',0,0,-t);
  }
  b.box(x,y+h+g*.5,sale*.75,g*.95,g*1.55,sale*1.5,blanco,'paint');
  // Enjutas: completan el muro entre el arco y el dintel recto.
  for(const s of [-1,1])for(let i=0;i<3;i++){
    const u0=i/3,u1=(i+1)/3,v=q=>cy+Math.sqrt(R*R-(o/2*q)**2);
    b.panel([[x+s*o/2*u0,v(u0),0],[x+s*o/2*u1,v(u1),0],[x+s*o/2*u1,y+h+.02,0],[x+s*o/2*u0,y+h+.02,0]].slice()[s>0?'slice':'reverse'](),ladrillo,'paint');
  }
}
function balcon(b,x,y,w){
  b.box(x,y-.1,.42,w,.2,.86,blanco,'paint');b.box(x,y+.98,.78,w,.14,.16,blanco,'paint');
  for(const s of [-1,1]){b.box(x+s*(w/2-.09),y+.48,.78,.2,.96,.2,blanco,'paint');b.box(x+s*w*.3,y-.42,.3,.24,.5,.56,blanco,'paint');b.box(x+s*(w/2-.06),y+.5,.4,.08,.9,.7,blanco,'paint')}
  for(let i=1;i<9;i++)b.solid('ball',x-w/2+i*w/9,y+.44,.78,.13,.86,.13,i%2?blanco:0xe5b59c,'paint');
}
function planta(b,n,B,y,alto,o,h,base,tipo,calle){
  // Muro de una planta: machones, antepecho y dintel, con el hueco abierto de verdad.
  const W=n*B;
  for(let i=0;i<=n;i++){
    const c=-W/2+i*B,w=i&&i<n?B-o:(B-o)/2,x=i===0?c+w/2:i===n?c-w/2:c;
    b.box(x,y+alto/2,-.26,w,alto,.52,ladrillo,'paint');
  }
  for(let i=0;i<n;i++){
    const x=-W/2+(i+.5)*B,centro=Math.abs(i-(n-1)/2)<1.5&&n===11;
    if(base>0)b.box(x,y+base/2,-.26,o,base,.52,ladrillo,'paint');
    b.box(x,y+base+h+(alto-base-h)/2,-.26,o,alto-base-h,.52,ladrillo,'paint');
    marco(b,x,y+base,o,h);
    const z=-.3,claro=tipo==='puerta'&&(centro||i%3!==1);
    b.wall(x,y+base+h/2,z,o,h,claro?0xbfd3cf:0x3a464a,claro?'glass':'window');
    const c=calle?(tipo==='puerta'?(claro?hierro:puerta):puerta):verde;
    for(const s of [-1,0,1])b.box(x+s*(o/2-.05),y+base+h/2,z,.1,h,.09,c,'paint');
    b.box(x,y+base+h*.72,z,o,.1,.1,c,'paint');
    if(tipo==='puerta'&&!claro)for(const s of [-1,1])b.box(x+s*o*.25,y+base+h*.28,z+.03,o*.42,h*.5,.05,c,'paint');
    if(tipo==='puerta')b.box(x,y+base+h-.34,z-.9,o*.6,.06,.5,0xffe2b0,'light');
  }
  if(tipo==='puerta')for(let i=0;i<=n;i++){
    const c=-W/2+i*B,w=i&&i<n?B-o-.68:(B-o)/2-.34,x=i===0?c+w/2:i===n?c-w/2:c;
    b.box(x,y+.5,.05,w,1,.16,piedra,'granite');
  }
}
function cornisa(b,w,y,v=.55){
  b.box(0,y,v*.3,w,.34,v*.6+.5,blanco,'paint');b.box(0,y+.36,v*.55,w+v,.2,v+.5,blanco,'paint');b.box(0,y+.56,v*.68,w+v*1.3,.16,v*1.3+.5,blanco,'paint');
  span(-w/2+.25,w/2-.25,.62,x=>b.box(x,y+.2,v*.62,.2,.22,v*.5,blanco,'paint'));
}
function pretil(b,w,y,n){
  b.box(0,y+.42,-.1,w,.84,.34,ladrillo,'paint');b.box(0,y+.92,-.1,w+.2,.18,.5,blanco,'paint');b.box(0,y+.06,-.1,w,.14,.42,blanco,'paint');
  for(let i=0;i<=n;i++)b.box(-w/2+w*i/n,y+.5,-.06,.62,1,.5,blanco,'paint');
}
function remate(b,y,nombre){
  // Cuerpo del reloj entre volutas, con el rótulo de la compañía debajo.
  b.box(0,y+.5,.06,7.6,1.02,.5,blanco,'paint');b.sign(0,y+.5,.33,3.2,.72,'MZA',0,{bg:'#f3efe4',fg:'#5b4630',fontSize:.9,weight:800});
  b.box(0,y+2.9,0,3.7,3.9,.62,blanco,'paint');
  for(const s of [-1,1]){b.box(s*1.72,y+2.75,.1,.5,3.6,.7,blanco,'paint');b.solid('ball',s*2.5,y+1.9,0,1.5,1.7,.5,blanco,'paint');b.solid('ball',s*3.3,y+1.35,0,1.15,1.05,.45,blanco,'paint');b.solid('ball',s*2.25,y+3,0,.8,1.1,.45,blanco,'paint')}
  for(let i=0;i<9;i++){const t=(i/8-.5)*2.6;b.box(Math.sin(t)*1.9,y+4.2+Math.cos(t)*1.05,.12,.72,.42,.8,blanco,'paint',0,0,-t*.72)}
  b.box(0,y+4.75,0,2.7,.9,.55,blanco,'paint');b.solid('ball',0,y+5.55,.1,.8,.9,.6,blanco,'paint');
  for(let i=0;i<16;i++){const a=i/16*pi*2;b.box(Math.sin(a)*1.13,y+3.35+Math.cos(a)*1.13,.36,.46,.2,.2,0xe7e0cf,'paint',0,0,-a)}
  b.sign(0,y+3.35,.47,2.02,2.02,nombre,0,{style:'clock',bg:'#f3efe4'});
}
export function murciaHistorica(base,cover,layout,r,minute){
  const {w,d}=r,B=3.73,C=11*B,ala=(d-C)/2,na=Math.max(1,Math.round(ala/B)),Ba=ala/na,H1=5.6,H2=5.9,Ha=6.1;
  cover.at(r.x,r.y,r.z,(r.angle||0)*pi/180,()=>{
    for(const lado of [1,-1])cover.at(lado*w/2,0,0,lado*pi/2,()=>{
      const calle=lado>0;
      planta(cover,11,B,0,H1,1.8,3.95,0,'puerta',calle);
      cover.box(0,H1+.08,.08,C+.2,.3,.5,blanco,'paint');
      planta(cover,11,B,H1+.2,H2,1.55,2.75,.55,'balcon',calle);
      for(let i=0;i<11;i++){const x=-C/2+(i+.5)*B;if(calle)balcon(cover,x,H1+.72,2.35);else cover.box(x,H1+.66,.1,2.2,.16,.34,blanco,'paint')}
      for(const k of [-5.5,-1.5,1.5,5.5]){const x=k*B-(k<0?-1:1)*(Math.abs(k)>5?.28:0);cover.box(x,(H1+H2)/2+.1,.1,.56,H1+H2+.2,.3,blanco,'paint')}
      cornisa(cover,C+.3,H1+H2+.35);pretil(cover,C,H1+H2+.98,11);
      if(calle)remate(cover,H1+H2+1.1,String(Math.round(minute)));
      for(const s of [-1,1])cover.solid('ball',s*(C/2-.2),H1+H2+2.35,-.1,.7,1,.7,blanco,'paint');
      for(const s of [-1,1])cover.at(s*(C/2+ala/2),0,0,0,()=>{
        planta(cover,na,Ba,0,Ha,1.8,3.95,0,'puerta',calle);cornisa(cover,ala,Ha+.1,.42);pretil(cover,ala,Ha+.72,na);
        if(calle&&na>3)cover.sign(0,Ha-.62,.13,5.4,.72,'MURCIA',0,{bg:'#d39a72',fg:'#f7f1e2',fontSize:.82,weight:760});
      });
    });
    for(const s of [-1,1]){
      cover.at(0,0,s*C/2,s>0?0:pi,()=>{cover.box(0,(Ha+H1+H2+.35)/2,-.26,w,H1+H2+.35-Ha,.52,ladrillo,'paint');cover.at(0,0,0,0,()=>{cornisa(cover,w,H1+H2+.35);pretil(cover,w,H1+H2+.98,3)})});
      cover.at(0,0,s*d/2,s>0?0:pi,()=>{planta(cover,2,w/2-.01,0,Ha,1.8,3.95,0,'puerta',false);cornisa(cover,w,Ha+.1,.42);pretil(cover,w,Ha+.72,3)});
    }
    cover.box(0,H1+H2+.2,0,w-.4,.3,C-.3,0xb9a58c,'clay');cover.box(0,H1+.02,0,w-.7,.24,C-.6,0xe8e2d2,'paint');
    for(const s of [-1,1])cover.box(0,Ha+.02,s*(C+ala)/2,w-.5,.3,ala-.3,0xb9a58c,'clay');
    span(-d/2+4,d/2-4,7,z=>cover.box(0,(Math.abs(z)<C/2?H1:Ha)-.2,z,1.3,.08,1.3,0xffecc8,'light'));
  });
}
export const esMurcia=r=>r.style==='murcia-mza';
