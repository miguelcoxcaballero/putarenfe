// Piezas comunes de las fachadas con edificio propio: plantas de muro con huecos, cornisas, cubiertas y relojes.
import {span} from './geometry.js';
export const pi=Math.PI;

// Una planta de muro con sus huecos abiertos: machones, antepecho, dintel, cerco y carpintería.
export function planta(b,W,n,{y=0,alto,o,base=0,h,col,cerco=null,arco=false,carp=0x6b7377,vidrio='window',tono=0x3d4a50,cruz=true,x0=0,g=.5,luz=false}){
  const B=W/n,f=arco?o*.5:0;
  for(let i=0;i<=n;i++){const w=i&&i<n?B-o:(B-o)/2,c=x0-W/2+i*B,x=i===0?c+w/2:i===n?c-w/2:c;b.box(x,y+alto/2,-g/2,w,alto,g,col,'paint')}
  for(let i=0;i<n;i++){
    const x=x0-W/2+(i+.5)*B,sube=y+base+h;
    if(base>.01)b.box(x,y+base/2,-g/2,o,base,g,col,'paint');
    if(alto-base-h>.01)b.box(x,sube+(alto-base-h)/2,-g/2,o,alto-base-h,g,col,'paint');
    if(vidrio)b.wall(x,y+base+h/2,-g*.55,o,h,tono,vidrio);
    if(arco){
      // Enjutas que cierran el medio punto contra el dintel recto.
      const cy=sube-f;
      for(const s of [-1,1])for(let k=0;k<5;k++){
        const u0=k/5,u1=(k+1)/5,v=q=>cy+f*Math.sqrt(Math.max(0,1-q*q)),q=[[x+s*o/2*u0,v(u0),-.02],[x+s*o/2*u1,v(u1),-.02],[x+s*o/2*u1,sube+.02,-.02],[x+s*o/2*u0,sube+.02,-.02]];
        b.panel(s>0?q:q.reverse(),col,'paint');
      }
      if(cerco!==null){for(let k=0;k<9;k++){const t=(k+.5)/9*pi;b.box(x+Math.cos(t)*(f+.14),cy+Math.sin(t)*(f+.14),.05,.3,f*.37,.16,cerco,'paint',0,0,t)}b.box(x,sube+.2,.1,.42,.62,.26,cerco,'paint')}
      if(vidrio)b.box(x,cy,-g*.5,o,.09,.09,carp,'metal');
    }else if(cerco!==null){
      b.box(x,sube+.13,.05,o+.56,.26,.2,cerco,'paint');for(const s of [-1,1])b.box(x+s*(o/2+.13),y+base+h/2,.04,.26,h,.16,cerco,'paint');
    }
    if(cerco!==null&&base>.3)b.box(x,y+base-.07,.1,o+.6,.16,.34,cerco,'paint');
    if(vidrio)for(const s of cruz?[-1,0,1]:[-1,1])b.box(x+s*(o/2-.04),y+base+h/2,-g*.5,.08,h,.09,carp,'metal');
    if(vidrio)b.box(x,y+base+h*.68,-g*.5,o,.08,.09,carp,'metal');
    if(luz)b.box(x,sube-.22,-g-.5,o*.6,.05,.4,0xffe4b8,'light');
  }
}
export const faja=(b,W,y,a=.3,v=.25,col=0xd9c9a2,x=0)=>b.box(x,y,v*.5-.1,W+v,a,v+.3,col,'paint');
export function cornisa(b,W,y,col,v=.5,x=0){
  b.box(x,y,v*.3,W,.32,v*.6+.4,col,'paint');b.box(x,y+.33,v*.55,W+v,.2,v+.4,col,'paint');
  span(x-W/2+.3,x+W/2-.3,.8,q=>b.box(q,y+.14,v*.6,.22,.24,v*.5,col,'paint'));
}
// Tronco de pirámide, para mansardas y cubiertas a cuatro aguas.
export function tronco(b,x,z,y,w0,d0,w1,d1,h,col,mat='paint'){
  const p=(w,d,yy)=>[[x-w/2,yy,z+d/2],[x+w/2,yy,z+d/2],[x+w/2,yy,z-d/2],[x-w/2,yy,z-d/2]],a=p(w0,d0,y),c=p(w1,d1,y+h);
  for(let i=0;i<4;i++){const j=(i+1)%4;b.panel([a[i],a[j],c[j],c[i]],col,mat)}
  b.panel([c[0],c[1],c[2],c[3]],col,mat);
}
export function mansarda(b,x,z,y,w,d,h,col=0x434853){
  tronco(b,x,z,y,w+.5,d+.5,w*.86,d*.86,h*.42,col);tronco(b,x,z,y+h*.42,w*.86,d*.86,w*.6,d*.6,h*.3,col);tronco(b,x,z,y+h*.72,w*.6,d*.6,w*.24,d*.24,h*.2,col);
  b.box(x,y+h*.94,z,w*.27,.18,d*.27,0x8b8f97,'metal');b.column(x,y+h*.94+.9,z,.07,1.8,0x565b63);b.ball(x,y+h*.94+1.5,z,.34,.34,.34,0x565b63,'metal','ball');
}
export function cupulin(b,x,z,y,w,col=0x434853){
  tronco(b,x,z,y,w+.5,w+.5,w*.82,w*.82,w*.26,col);tronco(b,x,z,y+w*.26,w*.82,w*.82,w*.3,w*.3,w*.34,col);tronco(b,x,z,y+w*.6,w*.3,w*.3,w*.06,w*.06,w*.34,col);
  b.column(x,y+w*.94+.5,z,.045,1.3,0x565b63);
}
export function reloj(b,x,y,z,d,minuto,bg='#f5f1e6'){
  b.sign(x,y,z,d,d,String(Math.round(minuto)),0,{style:'clock',bg});
  for(let i=0;i<20;i++){const a=i/20*pi*2;b.box(x+Math.sin(a)*d*.55,y+Math.cos(a)*d*.55,z-.02,d*.185,.14,.14,0xe5d8b6,'paint',0,0,-a)}
}
// Esfera sin caja, con las horas puestas en la pared, como en Alicante y Tarragona.
export function relojDePared(b,x,y,z,r,minuto,col=0x1d2022){
  for(let i=0;i<12;i++){const a=i/12*pi*2;b.box(x+Math.sin(a)*r,y+Math.cos(a)*r,z,.11,i%3?r*.2:r*.3,.08,col,'metal',0,0,-a)}
  const m=minuto%60/60*pi*2,h=minuto%720/720*pi*2;
  for(const [a,l,w] of [[h,.5,.15],[m,.78,.1]])b.box(x+Math.sin(a)*r*l*.42,y+Math.cos(a)*r*l*.42,z+.07,w,r*l,.05,col,'metal',0,0,-a);
}
export const techo=(b,w,d,y,col=0xeee9dd,paso=6.5)=>{b.box(0,y,0,w-.9,.22,d-.9,col,'paint');span(-d/2+3.2,d/2-3.2,paso,z=>{for(const x of w>24?[-w*.3,0,w*.3]:[0])b.box(x,y-.14,z,1.5,.07,.34,0xfff0d4,'light')})};
export const lado=(b,r,s,fn)=>b.at(s*r.w/2,0,0,s*pi/2,fn),testero=(b,r,s,fn)=>b.at(0,0,s*r.d/2,s>0?0:pi,fn);
export const sitio=(b,r,fn)=>b.at(r.x,r.y,r.z,(r.angle||0)*pi/180,fn);

export function tejado(b,w,d,y,h){
  const q=w*.5+.3,e=d/2+.2,c=Math.max(0,e-w*.5);
  for(const s of [-1,1]){b.panel(s>0?[[q,y,e],[q,y,-e],[0,y+h,-c],[0,y+h,c]]:[[-q,y,-e],[-q,y,e],[0,y+h,c],[0,y+h,-c]],0xd2bda2,'clay');b.panel(s>0?[[-q,y,e],[q,y,e],[0,y+h,c]]:[[q,y,-e],[-q,y,-e],[0,y+h,-c]],0xcbb59a,'clay')}
}

// Almenado de esquinas con sillares, balaustrada y columna, que se repiten en varias.
export const sillares=(b,x,y,h,col,an=.9,sale=.14)=>{for(let i=0,k=y+.28;k<y+h;k+=.56,i++)b.box(x,k,.04,i%2?an:an*.68,.5,sale,col,'paint')};
export const balaustrada=(b,W,y,col,x=0,z=0,pilar=4)=>{b.box(x,y+.1,z,W,.2,.42,col,'paint');b.box(x,y+.98,z,W,.16,.46,col,'paint');span(x-W/2+.2,x+W/2-.2,.5,q=>b.box(q,y+.54,z,.17,.72,.17,col,'paint'));span(x-W/2+.25,x+W/2-.25,pilar,q=>b.box(q,y+.6,z,.5,1.2,.5,col,'paint'))};
export const columna=(b,x,z,y,h,r,col)=>{b.column(x,y+h/2,z,r,h,col);b.box(x,y+.16,z,r*2.9,.32,r*2.9,col,'paint');b.box(x,y+h-.18,z,r*3.1,.36,r*3.1,col,'paint')};
// Alero de teja muy volado, con canes de madera.
export const alero=(b,W,y,v,col=0x9c5a3c,mad=0x4a342a)=>{b.panel([[-W/2-.4,y-.5,v],[W/2+.4,y-.5,v],[W/2+.4,y+.35,-.3],[-W/2-.4,y+.35,-.3]],col,'clay');b.panel([[W/2+.4,y-.62,v],[-W/2-.4,y-.62,v],[-W/2-.4,y-.1,-.1],[W/2+.4,y-.1,-.1]],mad,'paint');span(-W/2,W/2,.9,x=>b.beam([x,y-.3,0],[x,y-.66,v-.1],.14,.2,mad,'paint'))};
export const marquesina=(b,W,y,v,col,x=0)=>{b.box(x,y,v/2,W,.34,v,col,'metal');b.box(x,y-.19,v/2,W-.3,.05,v-.3,0xe8e6df,'paint');span(x-W/2+1.5,x+W/2-1.5,3,q=>b.box(q,y-.23,v*.55,1.3,.05,.3,0xffe9c8,'light'))};

