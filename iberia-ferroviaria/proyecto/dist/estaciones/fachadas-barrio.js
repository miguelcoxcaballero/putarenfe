// Séptima serie de edificios propios, según fotografías: estaciones de barrio y Logroño.
import {span} from './geometry.js';
import {lado,testero,pi,admin,letras,pilar,relojDePared,marquesina} from './fachadas-piezas.js';
import {caja,corona,placa,cada} from './fachadas-modernas.js';
import {anexo} from './fachadas-urbanas.js';

const cuadro=(b,p,col,mat='paint')=>b.panel(p,col,mat);
// Losa plana con vuelo, canto de color y cara inferior propia. v=[x0,x1,z0,z1] son los vuelos.
function alero(b,w,d,y,g,v,canto,bajo,alto=canto,mat='metal'){
  const x0=-w/2-v[0],x1=w/2+v[1],z0=-d/2-v[2],z1=d/2+v[3];b.box((x0+x1)/2,y+g/2,(z0+z1)/2,x1-x0,g,z1-z0,canto,mat);
  b.box((x0+x1)/2,y-.02,(z0+z1)/2,x1-x0-.3,.04,z1-z0-.3,bajo,'paint');b.box((x0+x1)/2,y+g+.02,(z0+z1)/2,x1-x0-.3,.04,z1-z0-.3,alto,'paint');
}

// Un pie de cubierta no se planta delante de la puerta.
const libre=(E,s,z)=>!E[s>0?'x1':'x0'].some(p=>Math.abs((s>0?-z:z)-p.t)<p.w/2+1.2);

// ---------- Logroño: cubierta de aluminio facetada en arco sobre vidrio, y detrás el parque con sus linternas.
const logrono=(base,b,layout,r)=>{
  const {w,d}=r,nx=8,nz=5,X0=-w/2-5,AX=(w+10)/nx,Z0=-d/2-9,AZ=12,fin=Z0+nz*AZ,R=6.1,arco=[5,6.6,9.2,11.2,11.9,11.2,9.2,6.6,5];
  const H=(i,j)=>{const k=j/nz;return (arco[i]+((i+j)%2?-.75:.75)*(i&&i<nx?1:.3))*(1-k*k)+R*k*k};
  const f=(x,z)=>{if(z>=fin)return R;const u=Math.min(nx-.001,Math.max(0,(x-X0)/AX)),v=Math.min(nz-.001,Math.max(0,(z-Z0)/AZ)),i=u|0,j=v|0,p=u-i,q=v-j,a=H(i,j),c=H(i+1,j),e=H(i,j+1),g=H(i+1,j+1);
    return (i+j)%2?(p+q<1?a+(c-a)*p+(e-a)*q:g+(e-g)*(1-p)+(c-g)*(1-q)):(p>q?a+(c-a)*p+(g-c)*q:a+(e-a)*q+(g-e)*p)};
  const vidrio=0x9fbcc4,acero=0x39434a;
  caja(base,b,layout,r,{H:4.4,col:0xe6e8e7,g:.16,cielo:0,losa:0,pilares:0,carp:acero,coro:acero,pw:16,ph:4.1,puerta:{m:2,t:2.6,tono:vidrio},
    huecos:(k,L)=>cada(L,Math.round(L/9),{w:8.4,y0:.2,y1:4.1,m:2.1,t:2,tono:vidrio})},()=>{
    corona(b,-w/2+.1,w/2-.1,-d/2+.1,d/2-.1,4.5,f,{col:acero,m:2.1,tono:vidrio});
    const P=(i,j,s)=>[X0+i*AX,H(i,j)+s,Z0+j*AZ],col=[0xdfe3e4,0xd2d7d9,0xe8ebeb];
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const T=(i+j)%2?[[[i,j],[i,j+1],[i+1,j]],[[i+1,j+1],[i+1,j],[i,j+1]]]:[[[i,j],[i+1,j+1],[i+1,j]],[[i,j],[i,j+1],[i+1,j+1]]];
      T.forEach((t,n)=>{const c=col[(i*2+j+n)%3];cuadro(b,t.map(([u,v])=>P(u,v,.45)),c,'metal');cuadro(b,[...t].reverse().map(([u,v])=>P(u,v,0)),[0xf0f1ef,0xe4e6e5,0xfafaf8][(i+j*2+n)%3]);
        for(let q=0;q<3;q++){const u=t[q],v=t[(q+1)%3];b.beam(P(...u,-.02),P(...v,-.02),.09,.06,0xc3c8ca,'metal')}})}
    for(let i=0;i<nx;i++)cuadro(b,[P(i+1,0,0),P(i,0,0),P(i,0,.45),P(i+1,0,.45)],0xf4f5f4,'metal');
    for(let j=0;j<nz;j++){cuadro(b,[P(nx,j+1,0),P(nx,j,0),P(nx,j,.45),P(nx,j+1,.45)],0xf4f5f4,'metal');cuadro(b,[P(0,j,0),P(0,j+1,0),P(0,j+1,.45),P(0,j,.45)],0xf4f5f4,'metal')}
    for(const i of [1,3,5,7]){const z=Z0+3.4,x=X0+i*AX;for(const s of [-1,1]){const q=x+s*AX*.8;b.beam([x,0,z],[q,f(q,z),z-1],.34,.34,0xf4f5f4,'paint')}}
    // Parque sobre la estación: césped, sendero y linternas blancas de celosía.
    const L=d/2-fin;b.box(0,R+.2,fin+L/2,w+.6,.5,L,0xd6d5ce,'paint');b.box(0,R+.5,fin+L/2,w-1,.12,L-1,0x7f9a55,'turf');b.box(0,R+.57,fin+L/2,5,.05,L-1,0xd8c9a4,'paint');
    for(const [x,z] of [[-20,fin+18],[20,fin+18],[-20,fin+46],[20,fin+46]])if(z<d/2-8){const q=6,n=12,A=i=>i/n*pi*2;b.column(x,R+.75,z,q+.5,.5,0xf1f2ef,'paint');
      for(let i=0;i<n;i++){const p=A(i),u=A(i+1),m=A(i+.5),l=[x+Math.cos(p)*q,R+.9,z+Math.sin(p)*q],t=[x+Math.cos(u)*q,R+.9,z+Math.sin(u)*q],h=[x+Math.cos(m)*q*.86,R+4.4,z+Math.sin(m)*q*.86],v=[x+Math.cos(m+pi*2/n)*q*.86,R+4.4,z+Math.sin(m+pi*2/n)*q*.86];
        b.panel([l,h,t],0xb9d0d6,'glass');b.panel([t,h,v],0xb9d0d6,'glass');for(const [a,c] of [[l,h],[h,t],[h,v]])b.beam(a,c,.14,.14,0xf6f7f5,'paint')}b.column(x,R+4.5,z,q*.9,.22,0xf1f2ef,'paint')}
    testero(b,r,-1,()=>{const t=5.4;b.box(t,5,.3,15,1.1,.25,0xe9ebea,'metal');letras(b,t-1.6,5,.46,7.4,.82,'LOGROÑO','#e9ebea','#3b4347');admin(b,t+4.9,5,.46,.8,'#e9ebea')});
  });
  for(let z=-d/2+9;z<d/2-4;z+=13)for(const x of [-w*.3,-w*.1,w*.1,w*.3])pilar(base,layout,r,x,z,.5,f(x,z),0xf1f2f0,'paint');
};
// ---------- Zabálburu: cuerpo rojo de chapa bajo un volumen facetado de cobre que vuela sobre la acera.
const COBRE=0xb47c48,cobre2=0x9c6738;
const zabalburu=(base,b,layout,r)=>caja(base,b,layout,r,{H:3.5,col:0xc43a30,mat:'corrugated',coro:0x7c241d,carp:0x2c3133,cielo:0,losa:0,pilares:0,pw:8,ph:3,
  huecos:(k,L,e)=>k==='z1'?[]:e?[]:[{x:L*.18,w:L*.45,y0:.9,y1:3}],
  cara(k,L,e){if(!e.length)return;const t=e[0].t;b.box(t,3.2,.3,9,.3,.5,0xe7e5df,'paint')}},(E,H)=>{
    const {w,d}=r,q=(x,y,z)=>[x,y,z],A=[q(-w/2-.3,H,-d/2-3.4),q(w/2+.3,H,-d/2-3.4),q(w/2+.3,H,d/2+.3),q(-w/2-.3,H,d/2+.3)],B=[q(-w/2-1.5,H+1.5,-d/2-4.6),q(w/2+1.3,H+2.1,-d/2-4.2),q(w/2+1,H+3.6,d/2+1.2),q(-w/2-1,H+2.9,d/2+.8)];
    b.panel(A,0xeceae4,'paint');
    for(let i=0;i<4;i++){const j=(i+1)%4;b.panel([A[j],A[i],B[i],B[j]],i%2?cobre2:COBRE,'metal');const n=Math.round(Math.hypot(A[j][0]-A[i][0],A[j][2]-A[i][2])/.6);for(let k=1;k<n;k++){const m=(u,v)=>u.map((g,s)=>g+(v[s]-g)*k/n);b.beam(m(A[i],A[j]),m(B[i],B[j]),.05,.06,0x8a5a30,'metal')}}
    b.panel([B[3],B[2],B[1]],0xa9713f,'metal');b.panel([B[3],B[1],B[0]],0xa06a3a,'metal');
    testero(b,r,-1,()=>b.at(0,0,4.15,0,()=>letras(b,0,4.35,.1,7,.85,'Zabálburu','#b47c48','#fff4e2')));
    for(let z=-d/2+3;z<d/2;z+=4)b.box(0,H-.05,z,w*.7,.06,.14,0xfff0d0,'light');
  });
const pasarelaCobre=(base,b,layout,r)=>caja(base,b,layout,r,{H:3.4,col:0x9c6738,mat:'metal',coro:0x7f522c,carp:0x8d979b,cielo:0xe9e7e0,losa:0xa06a3a,pilares:0,pw:6,ph:3,
  huecos:(k,L)=>k[0]==='x'?[{x:0,w:L-1.2,y0:.9,y1:3.1,m:1.3,t:9,tono:0xb5d0cb}]:[]});
// ---------- San Mamés: prismas de panel gris claro, ciegos, con el acceso acristalado en rojo.
const sanMames=(alto,rotulo)=>(base,b,layout,r)=>caja(base,b,layout,r,{H:alto,col:0xcfd3d4,px:3,py:1.5,junta:0xaeb4b6,coro:0xe3e6e6,carp:0x2d3336,pw:10,ph:3.6,puerta:{tono:0xa8454a,hondo:1.4},
  huecos:(k,L,e)=>e?[]:L>24?[{x:-L*.2,w:L*.34,y0:.3,y1:3.4}]:[{x:L*.2,w:L*.34,y0:.3,y1:3.4}],
  cara(k,L,e,H){for(const s of [-1,1])b.panel([[s*L/2,H-1.6,.02],[s*(L/2-3.6),H,.02],[s*L/2,H,.02]][s>0?'reverse':'slice'](),0xb9bfc1,'paint');if(!e.length||!rotulo)return;const t=e[0].t;
    b.box(t,3.9,1.3,10.6,.5,2.9,0xc8202c,'paint');for(const s of [-1,1])b.box(t+s*5.1,1.9,1.3,.4,3.8,2.9,0xc8202c,'paint');b.at(0,0,2.76,0,()=>letras(b,t,3.9,.03,5,.42,'San Mamés','#c8202c','#ffffff'));admin(b,t+2,H-1.3,.06,1,'#cfd3d4')}});
// ---------- Málaga-Centro Alameda: pórtico de chapa gris junto al río con el nombre en relieve.
const portico=(nombre)=>(base,b,layout,r)=>caja(base,b,layout,r,{H:3.9,col:0xc4c5c0,mat:'metal',px:1.5,junta:0xa3a5a1,coro:0xd8d9d4,carp:0x596064,cielo:0x6b7174,pilares:0,pw:6.4,ph:3,puerta:{hondo:1.1},
  huecos:(k,L,e)=>e?[]:k==='z1'?[]:[{x:0,w:L*.5,y0:1,y1:2.9}],
  cara(k,L,e){if(!e.length)return;const t=Math.max(-L/2+4.4,Math.min(L/2-4.4,e[0].t));b.box(t,3.75,.55,8.6,1.3,1.1,0xcfd0cb,'metal');for(const s of [-1,1])b.box(t+s*3.9,1.6,.55,.8,3.2,1.1,0xcfd0cb,'metal');b.at(0,0,1.1,0,()=>{letras(b,t-.5,3.8,.05,6,.55,nombre,'#cfd0cb','#4b5154');b.sign(t+3.6,3.8,.06,.62,.62,'C',0,{bg:'#c8202c',fg:'#ffffff',fontSize:.8,recorte:false})})}});
// ---------- Cortadura: piedra clara y una cubierta larga de chapa nervada, gastada por la sal.
const cortadura=(base,b,layout,r)=>caja(base,b,layout,r,{H:3.7,col:0xddd6c4,px:2.4,py:1.2,junta:0xbfb7a3,coro:0xc6beab,carp:0x36413f,pw:8,ph:3,losa:0,
  huecos:(k,L,e)=>k[0]==='x'?cada(L,Math.round(L/5.6),{w:3.4,y0:1.3,y1:3}):[],
  cara(k,L,e){if(e.length)placa(b,e[0].t,4.25,2.95,'Cortadura',5.4,.7)}},()=>{const {w,d}=r;
    for(let x=-w/2-2.6;x<w/2+2.6;x+=.42){const k=(Math.round(x*5)%3+3)%3;b.box(x,4.02,0,.4,.1,d+5,[0xb77b4c,0xd8cdb6,0xc49262][k],'paint')}
    alero(b,w,d,4.12,.34,[2.8,2.8,2.6,2.6],0x4a5a58,0xa9835c,0xb8bab6);for(const s of [-1,1])span(-d/2+2,d/2-2,6.5,z=>b.column(s*(w/2+2.1),2.05,z,.11,4.1,0x2f4a48,'metal'))});
// ---------- Torre Baró: bloque blanco con cubierta granate y la rodela de la red.
const torreBaro=(base,b,layout,r)=>caja(base,b,layout,r,{H:3.8,col:0xe9e7e0,px:0,zh:1,zoc:0xb9b6ad,coro:0xcfccc4,carp:0x6d2730,pw:7.6,ph:3,losa:0,
  huecos:(k,L,e)=>k[0]==='x'?cada(L,Math.round(L/5),{w:2.6,y0:1.3,y1:2.9}):[{x:0,w:2.6,y0:1.3,y1:2.9}],
  cara(k,L,e){if(!e.length)return;const t=e[0].t;b.at(0,0,2.24,0,()=>{letras(b,t,4.32,.03,7.4,.56,'Torre Baró-Vallbona','#7d2c36','#ffffff');b.sign(t-4.6,4.32,.04,.72,.72,'R',0,{bg:'#f07f1a',fg:'#ffffff',fontSize:.8,recorte:false})})}},
  E=>{const {w,d}=r;alero(b,w,d,3.9,.84,[2.2,2.2,2.2,2.2],0x7d2c36,0xe9e5dc,0x6b262f);for(const s of [-1,1])span(-d/2+1,d/2-1,5,z=>libre(E,s,z)&&b.box(s*(w/2+1.7),1.95,z,.18,3.9,.18,0x7d2c36,'metal'))});
// ---------- Los Prados: cuerpo de ladrillo bajo una pérgola de acero pardo.
const prados=(base,b,layout,r)=>caja(base,b,layout,r,{H:r.h>4.8?4:3.6,col:0xf0bb98,mat:'brick',coro:0xd9d3c6,carp:0x4a3b33,pw:7.4,ph:3,
  huecos:(k,L,e)=>e?[]:[{x:0,w:L*.5,y0:1,y1:2.9}],
  cara(k,L,e,H){if(!e.length)return;b.at(0,0,2.1,0,()=>placa(b,e[0].t,H+.5,.02,'Los Prados',4.6,.62))}},(E,H)=>{const {w,d}=r;
    for(const s of [-1,1]){b.box(s*(w/2+2),H+.45,0,.16,.3,d+4,0x4a3b33,'metal');span(-d/2+1,d/2-1,4.4,z=>libre(E,s,z)&&b.box(s*(w/2+2),(H+.4)/2,z,.16,H+.4,.16,0x4a3b33,'metal'))}
    span(-d/2-1.6,d/2+1.6,.62,z=>b.box(0,H+.68,z,w+5,.16,.1,0x5d4a3e,'metal'))});
// ---------- Calzada de Asturias: muros de hormigón bajo una cubierta blanca de lamas, inclinada.
const calzada=(base,b,layout,r)=>caja(base,b,layout,r,{H:3.2,col:0xc9c7bf,px:2.4,py:0,junta:0xa9a79f,coro:0xb7b5ad,carp:0x5a6265,pw:6.4,ph:2.8,losa:0,cielo:0,pilares:0,
  huecos:(k,L,e)=>k[0]==='x'?cada(L,4,{w:4.2,y0:1,y1:2.8}):[]},E=>{const {w,d}=r,y=x=>3.75+x*.09;
    b.panel([[-w/2-.8,y(-w/2-.8),d/2+1.4],[w/2+2.4,y(w/2+2.4),d/2+1.4],[w/2+2.4,y(w/2+2.4),-d/2-1.4],[-w/2-.8,y(-w/2-.8),-d/2-1.4]],0xe9eeec,'paint');
    b.panel([[-w/2-.8,y(-w/2-.8)-.05,-d/2-1.4],[w/2+2.4,y(w/2+2.4)-.05,-d/2-1.4],[w/2+2.4,y(w/2+2.4)-.05,d/2+1.4],[-w/2-.8,y(-w/2-.8)-.05,d/2+1.4]],0xf3f4f0,'paint');
    for(let x=-w/2-.7;x<w/2+2.3;x+=.5)b.box(x,y(x)-.16,0,.07,.22,d+2.8,0xffffff,'paint');
    span(-d/2+.4,d/2-.4,4.7,z=>{for(const x of [-w/2-.25,w/2+1.9])if(x<0||libre(E,1,z))b.box(x,y(x)/2-.1,z,.14,y(x)-.2,.14,0xf1f2ef,'metal');b.beam([-w/2-.7,y(-w/2-.7)-.34,z],[w/2+2.3,y(w/2+2.3)-.34,z],.12,.2,0xf1f2ef,'metal')});
    corona(b,-w/2+.1,w/2-.1,-d/2+.1,d/2-.1,3.3,x=>y(x)-.3,{col:0xe7eae8,m:2.3});
    lado(b,r,1,()=>b.at(0,0,2.36,0,()=>placa(b,0,4.15,.1,'Calzada de Asturias',7,.62)))});
// ---------- Avilés, apeadero: marco blanco grueso con el frente de vidrio.
const avilesApeadero=(base,b,layout,r)=>caja(base,b,layout,r,{H:5,col:0xf1f2f0,g:.5,coro:0xffffff,carp:0xaeb6b8,cielo:0xffffff,pilares:0,pw:5.4,ph:3.2,puerta:{hondo:.6,tono:0xa9c6c6},
  huecos:(k,L,e)=>e?[{x:-L/2+4.6,w:6.8,y0:.35,y1:4.2,m:2.2,t:9,tono:0xa9c6c6},{x:L/2-4.6,w:6.8,y0:.35,y1:4.2,m:2.2,t:9,tono:0xa9c6c6}]:k[0]==='x'?cada(L,3,{w:6,y0:.35,y1:4.2,m:2,t:9,tono:0xa9c6c6}):[{x:0,w:L-2.4,y0:.35,y1:4.2,m:2.2,t:9,tono:0xa9c6c6}],
  cara(k,L,e){if(e.length)placa(b,e[0].t,4.1,.1,'Avilés Apeadero',4.8,.62)}});
// ---------- Vallobín: ladrillo entre marcos oscuros, con una tira de vidrio amarillo verdoso.
const vallobin=(base,b,layout,r)=>caja(base,b,layout,r,{H:4.2,col:0xe6b692,mat:'brick',coro:0x3b4145,carp:0x32383b,pilares:0,pw:6,ph:3.1,
  huecos:(k,L,e)=>[{x:-L*.38,w:1.5,y0:.2,y1:3.9,m:1.5,t:1.3,tono:0xb8c53a},...(e?[]:[{x:L*.15,w:L*.4,y0:1.1,y1:3}])],
  cara(k,L,e,H){for(const s of [-1,1])b.box(s*(L/2-.1),H/2,.1,.46,H,.3,0x3b4145,'metal');b.box(0,H+.1,.1,L+.2,.5,.34,0x3b4145,'metal');if(e.length)placa(b,L*.32,2.6,.12,'Vallobín',3.2,.62)}});
// ---------- Cartagena, plaza de Bastarreche: enfoscado ocre, tejado bajo a dos aguas y marquesina de hormigón.
const bastarreche=(base,b,layout,r)=>caja(base,b,layout,r,{H:4.6,col:0xd9a850,zh:1.1,zoc:0xa9a79f,coro:0xe7dcc0,carp:0x5a5f60,pw:9,ph:3.2,losa:0,
  huecos:(k,L,e)=>e?[{x:-L*.36,w:3.4,y0:1.3,y1:3},{x:L*.36,w:3.4,y0:1.3,y1:3}]:cada(L,Math.max(2,Math.round(L/5)),{w:2.3,y0:1.3,y1:3}),
  cara(k,L,e,H){if(k[0]==='x')b.panel([[-L/2,H,0],[L/2,H,0],[0,H+1.9,0]],0xd9a850,'paint');if(!e.length)return;const t=e[0].t;b.box(t,3.55,1.5,11,.3,3.4,0xc9c6bd,'paint');for(const s of [-1,1])b.box(t+s*4.9,1.7,2.6,.4,3.4,.4,0xb9b6ad,'paint');
    letras(b,t-3.2,4.15,.06,6.4,.5,'CARTAGENA','#d9a850','#4b4033');relojDePared(b,t+3.6,4.15,.06,.42,0,0x3a3329)}},(E,H)=>{const {w,d}=r,v=.7,T=0xe0b49a;
    b.panel([[-w/2-v,H-.05,d/2+v],[w/2+v,H-.05,d/2+v],[w/2+v,H+2.05,0],[-w/2-v,H+2.05,0]],T,'clay');b.panel([[w/2+v,H-.05,-d/2-v],[-w/2-v,H-.05,-d/2-v],[-w/2-v,H+2.05,0],[w/2+v,H+2.05,0]],T,'clay');b.box(0,H+2.08,0,w+1.4,.16,.4,0x9a5238,'paint')});
// ---------- Lorca-San Diego: paneles de gres ocre, celosías blancas y una cubierta blanca curva sobre pies en V.
const lorca=(base,b,layout,r)=>caja(base,b,layout,r,{H:3.7,col:0xc8935c,px:1.8,py:.6,junta:0xa2733f,coro:0xefeee9,carp:0xf1f1ee,pw:8.6,ph:3.1,losa:0,cielo:0,pilares:0,puerta:{tono:0x8fb2bb},
  huecos:(k,L,e)=>cada(L,Math.round(L/4.6),{w:3.6,y0:.5,y1:3.2,m:.9,t:.9,tono:0x9fbcc2})},E=>{
    const {w,d}=r,X0=-w/2-3.2,X1=w/2+4.4,n=12,y=x=>4.5+.9*Math.sin((x-X0)/(X1-X0)*pi*1.15-.35),x=i=>X0+(X1-X0)*i/n,z=d/2+2.2;
    for(let i=0;i<n;i++){const a=x(i),c=x(i+1);b.panel([[a,y(a)+.3,z],[c,y(c)+.3,z],[c,y(c)+.3,-z],[a,y(a)+.3,-z]],0xf4f4f1,'paint');b.panel([[a,y(a),-z],[c,y(c),-z],[c,y(c),z],[a,y(a),z]],0xf7f6f2,'paint');for(const s of [-1,1]){const q=[[a,y(a),s*z],[c,y(c),s*z],[c,y(c)+.3,s*z],[a,y(a)+.3,s*z]];b.panel(s>0?q:q.reverse(),0xffffff,'paint')}}
    for(const [a,s] of [[X0,-1],[X1,1]]){const q=[[a,y(a),z],[a,y(a),-z],[a,y(a)+.3,-z],[a,y(a)+.3,z]];b.panel(s>0?q:q.reverse(),0xffffff,'paint')}
    corona(b,-w/2+.1,w/2-.1,-d/2+.1,d/2-.1,3.8,y,{col:0xf1f1ee,m:1.8,tono:0x9fbcc2});
    span(-d/2+2,d/2-2,7.6,q=>{for(const s of [-1,1]){if(libre(E,1,q)&&libre(E,1,q+1))b.beam([w/2+2.6,0,q],[w/2+2.6+s*.9,y(w/2+2.6+s*.9),q+s*.9],.2,.2,0xf4f4f1,'paint');b.beam([-w/2-2,0,q],[-w/2-2,y(-w/2-2),q+s*.9],.18,.18,0xf4f4f1,'paint')}});
    lado(b,r,1,()=>{const q=-d/2+1.2;b.box(q,2,6,1.7,4,.3,0x4b2f2b,'metal');b.sign(q,2.6,6.17,1.56,.3,'Lorca-San Diego',0,{bg:'#4b2f2b',fg:'#ffffff',fontSize:.74});b.sign(q,3.6,6.17,.6,.6,'C',0,{bg:'#c8202c',fg:'#ffffff',fontSize:.8,recorte:false});placa(b,0,4.1,.12,'Lorca-San Diego',6.4,.66)});
  });
// ---------- Ategorrieta: caseta blanca con franja y borde de cubierta en rojo.
const ategorrieta=(base,b,layout,r)=>caja(base,b,layout,r,{H:3,col:0xf0efea,zh:1,zoc:0xc62a33,coro:0xe2e1dc,carp:0x6a7073,pilares:0,cielo:0xf4f3ef,losa:0,pw:4.4,ph:2.7,g:.16,
  huecos:(k,L,e)=>k[0]==='x'?cada(L,Math.max(2,Math.round(L/4.8)),{w:3.2,y0:1.1,y1:2.6}):[],
  cara(k,L,e){if(e.length)b.at(0,0,1.12,0,()=>letras(b,e[0].t,3.27,.03,3.6,.34,'Ategorrieta','#c62a33','#ffffff'))}},()=>alero(b,r.w,r.d,3.05,.44,[1.1,1.1,1,1],0xc62a33,0xf2f1ec,0xb9bcba));
// ---------- Gros: sillería arenisca del ensanche donostiarra y marquesina ligera. Sin fotografía del acceso.
const gros=rotulo=>(base,b,layout,r)=>caja(base,b,layout,r,{H:r.h-.4,col:0xd9c9a2,px:1.6,py:.8,junta:0xb9a87f,zh:1,zoc:0xa39a86,coro:0x59666b,carp:0x38474a,pw:9,ph:3.3,
  huecos:(k,L,e)=>cada(L,Math.max(2,Math.round(L/5)),{w:2.9,y0:1.1,y1:Math.min(3.9,r.h-1.5)}),
  cara(k,L,e,H){b.box(0,H-.5,.08,L+.2,.2,.3,0xe7dcc0,'paint');if(!e.length||!rotulo)return;const t=e[0].t;marquesina(b,10.5,3.65,2.6,0x59666b,t);placa(b,t,4.15,2.5,'Gros',3.2,.74);admin(b,t+6.8,4.4,.1,.66,'#d9c9a2')}});

export const BARRIO={
  '81100':{'Vestíbulo de Logroño':logrono},
  '13205':{'Vestíbulo':zabalburu,'Pasarela de acceso':pasarelaCobre},
  '13208':{'Vestíbulo':sanMames(7.2,true),'Vestíbulo de intercambio':sanMames(5,false),'Distribuidor de Cercanías':sanMames(5,false)},
  '54517':{'Acceso de Comandante Benítez':portico('Málaga Centro-Alameda'),'Acceso de la ribera occidental':portico('Málaga Centro-Alameda')},
  '51407':{'Vestíbulo':cortadura},
  '78801':{'Vestíbulo':torreBaro},
  '54412':{'Vestíbulo':prados,'Acceso al paso inferior':prados},
  '15401':{'Vestíbulo':calzada},
  '05221':{'Vestíbulo':avilesApeadero},
  '05300':{'Vestíbulo':vallobin},
  '05951':{'Vestíbulo':bastarreche},
  '06005':{'Vestíbulo':lorca},
  '11513':{'Vestíbulo':ategorrieta,'Acceso del otro andén':ategorrieta},
  '11512':{'Vestíbulo':gros(true),'Paso sobre las vías':gros(false)},
  // Cuerpos añadidos, con la piedra, el revoco o el panel del edificio al que se pegan.
  '05000':{'Galería lateral':anexo({col:0xf0ebdf,junta:0xd2ccbd,pie:0xd8b98c})},
  '10000':{'Vestíbulo de Cercanías':anexo({col:0xf1eee5,junta:0xd3cfc4,pie:0xe2ddd0}),'Pabellón del paseo de la Florida':anexo({col:0xf1eee5,junta:0xd3cfc4,pie:0xe2ddd0}),'Pabellón del intercambiador':anexo({col:0xf1eee5,junta:0xd3cfc4,pie:0xe2ddd0})},
  '15100':{'Galería de la estación histórica':anexo({col:0xd8d5dc,junta:0xb6b3bd,pie:0xe9e4d8}),'Paso a la galería histórica':anexo({col:0xd8d5dc,junta:0xb6b3bd,pie:0xe9e4d8})},
  '21010':{'Acceso a la terminal de ancho métrico':anexo({col:0xe3ddcf,junta:0xc3bcab})},
  '30100':{'Galería comercial':anexo({col:0xe0bc86,junta:0xbf9a64,pie:0xd2ab72}),'Acceso desde el paseo de la Estación':anexo({col:0xe0bc86,junta:0xbf9a64,pie:0xd2ab72})},
  '11208':{'Acceso del Campus':anexo({col:0xd9b283,junta:0xb58a56,pie:0xc89a63})},
  '15410':{'Acceso de la calle Carlos Marx':anexo({col:0xe3e4e2,junta:0xb4b9ba,pie:0x8b9498,coro:0x5f6a70})},
  '31400':{'Acceso desde la plaza':anexo({col:0xe9e7e1,junta:0xc4c1b8,pie:0xd6d2c8,coro:0x8a9296}),'Acceso desde los autobuses':anexo({col:0xe9e7e1,junta:0xc4c1b8,pie:0xd6d2c8,coro:0x8a9296})},
  '06006':{'Vestíbulo de Sutullena':anexo({col:0xf0e6d4,junta:0xcfc2aa,pie:0xa8402f})},
  '31412':{'Estación provisional':anexo({col:0xf2f4f4,junta:0xbfc6c8,pie:0x2f8a63}),'Terminal auxiliar':anexo({col:0xeceeee,junta:0xc4c9ca,pie:0x2f8a63}),'Distribuidor de cabecera':anexo({col:0xeceeee,junta:0xc4c9ca,pie:0x2f8a63})},
  '60600':{'Galería de Vialia':anexo({col:0xe2d3b6,junta:0xc0b090,pie:0xb5603c}),'Vestíbulo de trenes':anexo({col:0xe2d3b6,junta:0xc0b090,pie:0xb5603c})}
};
for(const s of Object.values(BARRIO))for(const k of Object.keys(s))if(/Vialia/.test(k))s[k.replaceAll('Vialia','Vialío')]=s[k];
