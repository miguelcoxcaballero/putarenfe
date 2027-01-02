// Piezas comunes de las fachadas con edificio propio: plantas de muro con huecos, cornisas, cubiertas y relojes.
import {span} from './geometry.js';
import {contains,worldPoint} from './structure.js';
export const pi=Math.PI;

// Una planta de muro con sus huecos abiertos: machones, antepecho, dintel, cerco y carpintería.
export function planta(b,W,n,{y=0,alto,o,base=0,h,col,cerco=null,arco=false,carp=0x6b7377,vidrio='window',tono=0x3d4a50,cruz=true,x0=0,g=.5,luz=false,lad=null}){
  const B=W/n,f=arco?o*.5:0,mu=lad!==null?cerco??0xeee8db:col,den=(x,c,a,h)=>{if(y<.5)b.wall(x,c,-g-.012,a,h,0xeee8db,'paint',pi)};
  for(let i=0;i<=n;i++){const w=i&&i<n?B-o:(B-o)/2,c=x0-W/2+i*B,x=i===0?c+w/2:i===n?c-w/2:c;b.box(x,y+alto/2,-g/2,w,alto,g,mu,'paint');den(x,y+alto/2,w,alto);if(lad!==null)b.wall(x,y+alto/2,.012,w,alto,lad,'brick')}
  for(let i=0;i<n;i++){
    const x=x0-W/2+(i+.5)*B,sube=y+base+h;
    apunta(b,x-o/2-(cerco!==null?.27:0),x+o/2+(cerco!==null?.27:0),y+base,sube+(cerco!==null?.27:0));
    if(base>.01){b.box(x,y+base/2,-g/2,o,base,g,mu,'paint');if(base>.3)den(x,y+base/2,o,base);if(lad!==null)b.wall(x,y+base/2,.012,o,base,lad,'brick')}
    if(alto-base-h>.01){b.box(x,sube+(alto-base-h)/2,-g/2,o,alto-base-h,g,mu,'paint');den(x,sube+(alto-base-h)/2,o,alto-base-h);if(lad!==null)b.wall(x,sube+(alto-base-h)/2,.012,o,alto-base-h,lad,'brick')}
    if(vidrio)b.wall(x,y+base+h/2,-g*.55,o,h,tono,vidrio);
    if(arco){
      // Enjutas que cierran el medio punto contra el dintel recto.
      const cy=sube-f;
      for(const s of [-1,1])for(let k=0;k<5;k++){
        const u0=k/5,u1=(k+1)/5,v=q=>cy+f*Math.sqrt(Math.max(0,1-q*q)),q=[[x+s*o/2*u0,v(u0),-.02],[x+s*o/2*u1,v(u1),-.02],[x+s*o/2*u1,sube+.02,-.02],[x+s*o/2*u0,sube+.02,-.02]];
        if(lad!==null)for(const c of q)c[2]=.012;b.panel(s>0?q:q.reverse(),lad??col,lad!==null?'brick':'paint');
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
// Muro interior entre dos cuerpos de un edificio, con un paso ancho en el centro.
export const tabique=(b,L,H,G,col,P=3.2,A=3)=>{for(const k of [-1,1])b.box(k*(L+P)/4,H/2,-.3,(L-P)/2,H,G,col,'paint');b.box(0,(H+A)/2,-.3,P,H-A,G,col,'paint')};
export const sitio=(b,r,fn)=>b.at(r.x,r.y,r.z,(r.angle||0)*pi/180,fn);
// Columna interior en coordenadas del edificio; se omite si cae sobre un mueble o un acceso.
export function pilar(base,layout,r,x,z,g,h,col,mat){
  const p=worldPoint(r,x,z);
  if(layout.features.some(f=>(f.level===r.level||f.to===r.level)&&contains(f,p.x,p.z,g*.5+.35)))return;
  sitio(base,r,()=>base.box(x,h/2,z,g,h,g,col,mat));
}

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

// El fondo solo se pinta cuando el rótulo es una placa (se pide con placa=true).
export const admin=(b,x,y,z,h,bg,fg='#17795a',placa=false)=>b.sign(x,y,z,h*3.1,h,'admin',0,{bg,fg,fontSize:.9,weight:740,recorte:!placa});
export const letras=(b,x,y,z,w,h,t,bg,fg='#ffffff',placa=false)=>b.sign(x,y,z,w,h,t,0,{bg,fg,fontSize:/[ÁÉÍÓÚÑÜ]/.test(t)?.79:.9,weight:800,recorte:!placa});
// Muro cortina: vidrio con montantes y travesaños.
export const cortina=(b,W,h,{x=0,y=0,z=0,m=1.6,t=1.6,col=0x3a4247,tono=0x8fb0bb,mat='glass'}={})=>{b.wall(x,y+h/2,z,W,h,tono,mat);const n=Math.max(1,Math.round(W/m));for(let i=0;i<=n;i++)b.box(x-W/2+i*W/n,y+h/2,z+.05,.08,h,.16,col,'metal');for(let q=t;q<h-.2;q+=t)b.box(x,y+q,z+.05,W,.06,.12,col,'metal')};
// Las juntas del despiece se cortan en los huecos que ya tiene ese mismo paño de muro.
const vanos=new WeakMap();
const clave=b=>Array.from(b.transform.elements,v=>v.toFixed(2)).join();
export const apunta=(b,x0,x1,y0,y1)=>{const k=clave(b);let m=vanos.get(b);if(!m)vanos.set(b,m=new Map());(m.get(k)||m.set(k,[]).get(k)).push([x0,x1,y0,y1])};
const libres=(a,c,tapan)=>{let r=[[a,c]];for(const [p,q] of tapan)r=r.flatMap(([u,v])=>q<=u||p>=v?[[u,v]]:[[u,p],[q,v]]);return r.filter(([u,v])=>v-u>.04)};
export function hilada(b,x0,x1,y,z,a,c,col){const V=vanos.get(b)?.get(clave(b))||[];for(const [u,v] of libres(x0,x1,V.filter(h=>y>h[2]&&y<h[3])))b.box((u+v)/2,y,z,v-u,a,c,col,'paint')}
export const juntas=(b,W,h,px,py,col,{x=0,y=0,z=.02}={})=>{
  const V=vanos.get(b)?.get(clave(b))||[],n=Math.max(1,Math.round(W/px));
  for(let i=1;i<n;i++){const q=x-W/2+i*W/n;for(const [u,v] of libres(y,y+h,V.filter(h=>q>h[0]&&q<h[1]).map(h=>[h[2],h[3]])))b.box(q,(u+v)/2,z,.03,v-u,.02,col,'paint')}
  for(let q=py;q<h-.1;q+=py)hilada(b,x-W/2,x+W/2,y+q,z,.03,.02,col);
};
export const ladrillo=(b,W,h,{x=0,y=0,z=0,col=0xb8664a,g=.6}={})=>{b.box(x,y+h/2,z-g/2-.02,W,h,g,col,'paint');b.wall(x,y+h/2,z+.01,W,h,0xffffff,'brick')};
// Arco grande moldurado sobre la fachada.
export const arcada=(b,x,y,r,z,col,{g=.5,sale=.4,n=18}={})=>{for(let i=0;i<n;i++){const t=(i+.5)/n*pi;b.box(x+Math.cos(t)*(r+g/2),y+Math.sin(t)*(r+g/2),z,g,(r+g)*pi/n*1.04,sale,col,'paint',0,0,t)}};
export const abanico=(b,x,y,r,z,col,vid,mat='glass')=>{const n=14;for(let i=0;i<n;i++){const a=i/n*pi,c=(i+1)/n*pi;b.panel([[x,y,z],[x+Math.cos(a)*r,y+Math.sin(a)*r,z],[x+Math.cos(c)*r,y+Math.sin(c)*r,z]],vid,mat);if(i%2===0)b.beam([x,y,z+.05],[x+Math.cos(a)*r,y+Math.sin(a)*r,z+.05],.07,.08,col)}for(const k of [.4,.7])for(let i=0;i<n;i++){const a=i/n*pi,c=(i+1)/n*pi;b.beam([x+Math.cos(a)*r*k,y+Math.sin(a)*r*k,z+.05],[x+Math.cos(c)*r*k,y+Math.sin(c)*r*k,z+.05],.06,.08,col)}};
// Cuerpo de cuatro caras; cara(largo,lado) con lado f (calle), t (andén), d e i.
export const cuerpo=(b,x,z,W,D,cara)=>{for(const [X,Z,g,L,k] of [[x,z+D/2,0,W,'f'],[x,z-D/2,pi,W,'t'],[x+W/2,z,pi/2,D,'d'],[x-W/2,z,-pi/2,D,'i']])b.at(X,0,Z,g,()=>cara(L,k))};
// Ejes de la fachada larga: x a lo largo y +z hacia la calle, que está en el lado s de la sala.
export const calle=(b,r,s,fn)=>sitio(b,r,()=>b.at(0,0,0,s*pi/2,fn));
export function dosaguas(b,W,D,y,h,{x=0,z=0,col=0xc9a98c,mat='clay',v=.4,muro=null,mm='paint'}={}){
  const q=D/2+v,e=W/2+v,y0=y-v*h/(D/2);
  b.panel([[x-e,y0,z+q],[x+e,y0,z+q],[x+e,y+h,z],[x-e,y+h,z]],col,mat);b.panel([[x+e,y0,z-q],[x-e,y0,z-q],[x-e,y+h,z],[x+e,y+h,z]],col,mat);
  b.panel([[x+e,y0-.12,z+q],[x-e,y0-.12,z+q],[x-e,y+h-.12,z],[x+e,y+h-.12,z]],0xb9b2a4,'paint');b.panel([[x-e,y0-.12,z-q],[x+e,y0-.12,z-q],[x+e,y+h-.12,z],[x-e,y+h-.12,z]],0xb9b2a4,'paint');
  if(muro!==null){const a=W/2;b.panel([[x+a,y,z+D/2],[x+a,y,z-D/2],[x+a,y+h-.1,z]],muro,mm);b.panel([[x-a,y,z-D/2],[x-a,y,z+D/2],[x-a,y+h-.1,z]],muro,mm)}
}
// Ventana de medio punto superpuesta al muro, con su marco.
export function ventanaArco(b,x,y,w,h,{vid=0x3b4a4e,marco=0xf2eee3,z=.03,ancho=.26,carp=null,mat='window'}={}){
  const r=w/2,c=y+h-r,n=8;b.wall(x,(y+c)/2,z,w,c-y,vid,mat);
  for(let i=0;i<n;i++){const p=i/n*pi,q=(i+1)/n*pi;b.panel([[x,c,z],[x+Math.cos(p)*r,c+Math.sin(p)*r,z],[x+Math.cos(q)*r,c+Math.sin(q)*r,z]],vid,mat)}
  arcada(b,x,c,r,z,marco,{g:ancho,sale:.14,n:9});for(const k of [-1,1])b.box(x+k*(r+ancho/2),(y+c)/2,z,ancho,c-y,.14,marco,'paint');
  if(carp!==null){b.box(x,(y+c+r)/2,z+.03,.07,c+r-y-.05,.05,carp,'metal');b.box(x,c,z+.03,w,.07,.05,carp,'metal')}
}
// Muro con huecos de arco rebajado o de medio punto: {x,w,h,y}. El hueco llega a y+h… con antepecho si y>0.
export function muroArcos(b,W,H,A,col,{g=.7,tono=0x2d3a3e,vid=0x6f858b,mat='glass'}={}){
  const cortes=[-W/2,...A.flatMap(a=>[a.x-a.w/2,a.x+a.w/2]),W/2].sort((p,q)=>p-q);
  for(let i=0;i<cortes.length;i+=2){const p=cortes[i],q=cortes[i+1];if(q-p>.01)b.box((p+q)/2,H/2,-g/2,q-p,H,g,col,'paint')}
  for(const a of A){const n=16,R=a.w/2,f=Math.min(R*.92,a.h*.72),c=a.h-f,y=t=>c+f*Math.sqrt(Math.max(0,1-t*t));b.box(a.x,(a.h+H)/2+.02,-g/2,a.w,H-a.h-.04,g,col,'paint');if(a.y>0)b.box(a.x,a.y/2,-g/2,a.w,a.y,g*.9,col,'paint');
    for(let i=0;i<n;i++){const t=-1+i*2/n,u=t+2/n,p=a.x+t*R,q=a.x+u*R;b.panel([[p,y(t),0],[q,y(u),0],[q,a.h+.03,0],[p,a.h+.03,0]],col,'paint');b.panel([[q,y(u),-g],[p,y(t),-g],[p,a.h+.03,-g],[q,a.h+.03,-g]],col,'paint');b.panel([[p,y(t),-g],[q,y(u),-g],[q,y(u),0],[p,y(t),0]],col,'paint');b.panel([[p,a.y,-g*.6],[q,a.y,-g*.6],[q,y(u),-g*.6],[p,y(t),-g*.6]],vid,mat)}
    for(const k of [-.34,.34])b.box(a.x+k*R,(a.y+y(k))/2,-g*.58,.09,y(k)-a.y,.1,tono,'metal');b.box(a.x,c,-g*.58,a.w-.1,.09,.1,tono,'metal')}
}
