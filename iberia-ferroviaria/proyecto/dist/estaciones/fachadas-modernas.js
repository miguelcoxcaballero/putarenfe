// Quinta serie de edificios propios, según fotografías: estaciones contemporáneas de alta velocidad y de Cercanías
// que antes compartían una misma caja de vidrio. Cada una lleva sus materiales, su cubierta y su entrada.
import {span} from './geometry.js';
import {localPoint} from './structure.js';
import {techo,lado,testero,sitio,pi,admin,letras,cortina,dosaguas,pilar,relojDePared,marquesina} from './fachadas-piezas.js';
import {casa} from './fachadas-provincias.js';

const ROJO='#d0202d',rojo=0xd0202d,GRIS='#4c5154';
// Entradas de la calle que caen en cada lado del edificio, en la coordenada de ese lado.
function entradas(layout,r){
  const e={x1:[],x0:[],z1:[],z0:[]};
  for(const f of layout.features){
    if(f.kind!=='entry'||f.level!==r.level)continue;
    const q=localPoint(r,f.x,f.z),x=q.x??q[0],z=q.z??q[1],W=r.w/2,D=r.d/2;
    if(Math.abs(Math.abs(x)-W)<2.6&&Math.abs(z)<D)e[x>0?'x1':'x0'].push({t:x>0?-z:z,w:f.w});
    else if(Math.abs(Math.abs(z)-D)<2.6&&Math.abs(x)<W)e[z>0?'z1':'z0'].push({t:z>0?x:-x,w:f.w});
  }
  return e;
}
// Muro con huecos rectangulares, juntas del despiece, cara interior clara y carpintería en cada hueco.
function muro(b,L,H,huecos,o){
  const V=huecos.map(h=>({x0:Math.max(-L/2+.3,h.x-h.w/2),x1:Math.min(L/2-.3,h.x+h.w/2),y0:h.y0||0,y1:Math.min(h.y1,H-.3),h})).filter(v=>v.x1-v.x0>.4).sort((a,b)=>a.x0-b.x0),G=o.g||.24;
  const pieza=(x0,x1,y0,y1)=>{
    if(x1-x0<.02||y1-y0<.02)return;
    const tramo=(a,c,col,mat)=>{b.box((x0+x1)/2,(a+c)/2,-G/2,x1-x0,c-a,G,col,mat);if(o.px)for(let q=Math.ceil((x0+.1)/o.px)*o.px;q<x1-.1;q+=o.px)b.box(q,(a+c)/2,.006,.03,c-a,.012,o.junta,'paint');if(o.py)for(let q=Math.ceil((a+.1)/o.py)*o.py;q<c-.1;q+=o.py)b.box((x0+x1)/2,q,.006,x1-x0,.03,.012,o.junta,'paint')};
    const k=o.zh||0;if(k>y0&&k<y1){tramo(y0,k,o.zoc,o.zmat||o.mat||'paint');tramo(k,y1,o.col,o.mat||'paint')}else tramo(y0,y1,k>=y1?o.zoc:o.col,k>=y1?o.zmat||o.mat||'paint':o.mat||'paint');
    b.box((x0+x1)/2,(y0+y1)/2,-G-.05,x1-x0,y1-y0,.1,o.dentro??0xf0ede6,'paint');
  };
  let x=-L/2;
  for(const v of V){
    if(v.x0<x-.01)continue;
    pieza(x,v.x0,0,H);pieza(v.x0,v.x1,0,v.y0);pieza(v.x0,v.x1,v.y1,H);
    const h=v.h,w=v.x1-v.x0,c=(v.x0+v.x1)/2;
    b.at(0,0,-(h.hondo??.12),0,()=>{
      cortina(b,w,v.y1-v.y0,{x:c,y:v.y0,m:h.m||1.6,t:h.t||1.7,col:h.carp??o.carp??0x3a4247,tono:h.tono??0x8fb0bb});
      if(h.lamas)span(v.x0,v.x1,h.lamas,q=>b.box(q,(v.y0+v.y1)/2,.16,.07,v.y1-v.y0,.22,h.lcol??0xdfe1e0,'paint'));
    });
    if((h.hondo??.12)>.3){const q=h.hondo;for(const s of [v.x0,v.x1])b.box(s,(v.y0+v.y1)/2,-q/2,.1,v.y1-v.y0,q,o.col,o.mat||'paint');b.box(c,v.y1,-q/2,w,.1,q,o.col,o.mat||'paint')}
    x=v.x1;
  }
  pieza(x,L/2,0,H);
  if(o.coro!==0)b.box(0,H+.06,-G/2,L+.1,.14,G+.3,o.coro??o.col,'metal');
}
// Edificio de muros: reparte huecos por lados y abre la entrada donde la tiene el plano.
function caja(base,b,layout,r,o,mas){
  const {w,d}=r,E=entradas(layout,r),H=o.H||r.h;
  sitio(b,r,()=>{
    for(const [k,L,pone] of [['x1',d,f=>lado(b,r,1,f)],['x0',d,f=>lado(b,r,-1,f)],['z1',w,f=>testero(b,r,1,f)],['z0',w,f=>testero(b,r,-1,f)]])pone(()=>{
      const e=E[k],P=e.map(q=>({x:q.t,w:Math.max(q.w+1.6,o.pw||9),y1:o.ph||3.5,...o.puerta}));
      const libres=(o.huecos?.(k,L,e.length>0)||[]).filter(h=>!P.some(p=>Math.abs(p.x-h.x)<(p.w+h.w)/2+.5));
      if(!o.sin?.includes(k))muro(b,L,H,[...P,...libres],o);
      o.cara?.(k,L,e,H);
    });
    if(o.cielo!==0)techo(b,w,d,H-.35,o.cielo||0xf2f0ea,o.paso||6);
    if(o.losa!==0)b.box(0,H-.05,0,w-.5,.12,d-.5,o.losa??0xa9aba9,'paint');
    mas?.(E,H);
  });
  const nx=Math.floor(w/(o.luzx||11)),nz=Math.floor(d/(o.luzz||10));
  if(o.pilares!==0)for(let i=1;i<=nx;i++)for(let j=1;j<=nz;j++)pilar(base,layout,r,-w/2+i*w/(nx+1),-d/2+j*d/(nz+1),.55,H-.4,o.pcol||0xdedcd6,'paint');
}
// Cubierta continua: una superficie con su cara inferior y su canto.
function piel(b,f,x0,x1,z0,z1,nx,nz,g,arriba,abajo,mat='metal'){
  const X=i=>x0+(x1-x0)*i/nx,Z=j=>z0+(z1-z0)*j/nz;
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const a=X(i),c=X(i+1),e=Z(j),h=Z(j+1);
    b.panel([[a,f(a,h)+g,h],[c,f(c,h)+g,h],[c,f(c,e)+g,e],[a,f(a,e)+g,e]],arriba,mat);b.panel([[a,f(a,e),e],[c,f(c,e),e],[c,f(c,h),h],[a,f(a,h),h]],abajo,'paint')}
  for(let i=0;i<nx;i++){const a=X(i),c=X(i+1);b.panel([[a,f(a,z1),z1],[c,f(c,z1),z1],[c,f(c,z1)+g,z1],[a,f(a,z1)+g,z1]],arriba,'metal');b.panel([[c,f(c,z0),z0],[a,f(a,z0),z0],[a,f(a,z0)+g,z0],[c,f(c,z0)+g,z0]],arriba,'metal')}
  for(let j=0;j<nz;j++){const a=Z(j),c=Z(j+1);b.panel([[x1,f(x1,c),c],[x1,f(x1,a),a],[x1,f(x1,a)+g,a],[x1,f(x1,c)+g,c]],arriba,'metal');b.panel([[x0,f(x0,a),a],[x0,f(x0,c),c],[x0,f(x0,c)+g,c],[x0,f(x0,a)+g,a]],arriba,'metal')}
}
// Vidrio desde la coronación del muro hasta la cubierta, que sube y baja.
function corona(b,x0,x1,z0,z1,y0,f,{col=0x3d464b,m=2.6,tono=0x8fb0bb}={}){
  const paño=(a,c)=>{const n=Math.max(1,Math.round(Math.hypot(c[0]-a[0],c[1]-a[1])/m));for(let i=0;i<=n;i++){const p=i/n,x=a[0]+(c[0]-a[0])*p,z=a[1]+(c[1]-a[1])*p,y=f(x,z);if(y>y0+.1)b.box(x,(y0+y)/2,z,.1,y-y0,.1,col,'metal');
    if(i<n){const q=(i+1)/n,u=a[0]+(c[0]-a[0])*q,v=a[1]+(c[1]-a[1])*q,k=f(u,v);if(Math.max(y,k)>y0+.1)b.panel([[x,y0,z],[u,y0,v],[u,Math.max(k,y0),v],[x,Math.max(y,y0),z]],tono,'glass');for(let t=y0+2;t<Math.min(y,k);t+=2)b.beam([x,t,z],[u,t,v],.05,.07,col)}}};
  paño([x0,z1],[x1,z1]);paño([x1,z1],[x1,z0]);paño([x1,z0],[x0,z0]);paño([x0,z0],[x0,z1]);
}
const luces=(b,f,w,d,paso=6)=>span(-d/2+4,d/2-4,paso,z=>{for(const x of w>20?[-w*.28,0,w*.28]:[0])b.box(x,f(x,z)-.12,z,2.4,.07,.16,0xfff0d4,'light')});
const placa=(b,x,y,z,t,w=5,h=.8)=>{b.box(x,y,z,w,h,.12,rojo,'paint');letras(b,x,y,z+.07,w*.86,h*.68,t,ROJO,'#ffffff',true)};
const cada=(L,n,h)=>Array.from({length:n},(_,i)=>({x:-L/2+(i+.5)*L/n,...h}));

// ---------- Antequera-Santa Ana: muros de piedra, vidrio hasta un gran plano que se levanta hacia la plaza y pies en V.
function santaAna(base,b,layout,r){
  const {w,d}=r,S=z=>{const t=Math.max(0,Math.min(1,(z+d/2)/d));return 6.6+7.6*t*t*(3-2*t)},f=(x,z)=>S(z)-(x<-7?2.3:x>14?1.5:0);
  caja(base,b,layout,r,{H:3.4,col:0xb9b7b0,px:2.4,py:1.1,junta:0x8f8d87,cielo:0,losa:0,pilares:0,ph:3,pw:12,
    huecos:(k,L,e)=>e?[]:cada(L,Math.round(L/9),{w:5.4,y0:1,y1:2.9}),
    cara(k,L,e){if(!e.length)return;const t=e[0].t;b.box(t,3.3,.7,13,.7,1.5,0xc23a2a,'paint');for(const s of [-1,1])b.box(t+s*6.2,1.6,.7,.7,3.2,1.5,0xc23a2a,'paint');letras(b,t-13,2.5,.06,8.6,.7,'ANTEQUERA-SANTA ANA','#b9b7b0',GRIS);admin(b,t-13,1.5,.06,.6,'#b9b7b0')}
  },()=>{
    corona(b,-w/2+.2,w/2-.2,-d/2+.2,d/2-.2,3.5,f);
    for(const [a,c,v] of [[-w/2-2,-7,7],[-7,14,13],[14,w/2+2,5]]){const g=(x,z)=>S(Math.min(z,d/2+v))+Math.max(0,z-d/2)*.16-(c<=-6.9?2.3:a>=13.9?1.5:0);piel(b,g,a,c,-d/2-2,d/2+v,2,14,.55,0x9ea3a6,0xf1f0ec)}
    for(const x of [-5.5,12.5])for(const k of [-1,1])b.beam([x,0,d/2+5.5],[x+k*2.2,S(d/2)+.6,d/2+5.5+k*3],.34,.34,0xf3f3f0,'paint');
    luces(b,(x,z)=>f(x,z),w,d,7);
  });
  for(let z=-d/2+10;z<d/2-4;z+=12)for(const x of [-7,14])pilar(base,layout,r,x,z,.5,S(z)-(x<0?2.3:1.5),0xf0efeb,'paint');
}
// ---------- Antequera AV: paneles en dos tonos, reloj de agujas en la esquina y porche metálico gris.
function antequera(base,b,layout,r,minuto){
  caja(base,b,layout,r,{H:7.6,col:0xe7e2c8,zh:3.7,zoc:0xd2ba74,px:3.6,py:1.22,junta:0xb9b39a,coro:0xd9d5c0,pw:26,ph:3.3,
    huecos:(k,L,e)=>k[0]==='x'?[{x:L*.18,w:L*.42,y0:2,y1:5.2,lamas:.35,lcol:0x8d8a7a,hondo:.3}]:e?[]:cada(L,3,{w:7,y0:1.1,y1:3.2}),
    cara(k,L,e,H){if(k[0]==='x')relojDePared(b,k==='x1'?L*.5-4.6:-L*.5+4.6,4.9,.1,1.5,minuto,0x3a3d3f);if(!e.length)return;
      const t=e[0].t;b.box(t,3.75,2.1,30,.5,4.2,0x6d7578,'metal');b.box(t,3.47,2.1,29.6,.06,4,0xe9e8e2,'paint');span(t-14.4,t+14.4,4.8,x=>b.box(x,1.75,3.9,.22,3.5,.22,0x4f575b,'metal'));letras(b,t-9,5.9,.08,7,.95,'ANTEQUERA','#e7e2c8','#3e4244');admin(b,t-3,5.9,.08,.8,'#e7e2c8')}
  },(E,H)=>{for(const s of [-1,1]){b.box(s*(r.w/2-.5),H+1,0,.05,.05,r.d-1,0xbfc2c2,'metal');span(-r.d/2+.5,r.d/2-.5,2.4,z=>b.box(s*(r.w/2-.5),H+.55,z,.05,1,.05,0xbfc2c2,'metal'))}});
}
// ---------- Requena-Utiel: ladrillo gris oscuro bajo un ala blanca curva con el sofito de madera.
function requenaUtiel(base,b,layout,r){
  const {w,d}=r,f=(x,z)=>5.3+2.1*Math.cos(z/(d/2+7)*1.25)+.011*(x+3)*(x+3);
  caja(base,b,layout,r,{H:4.6,col:0x64676a,px:1.2,py:.3,junta:0x505356,coro:0x4b4d4e,carp:0x2d3235,pw:16,ph:3.8,losa:0,cielo:0,pilares:0,
    huecos:(k,L)=>k==='x1'?cada(L,7,{w:7.5,y0:0,y1:3.7}):k==='x0'?cada(L,7,{w:3,y0:1.3,y1:3.5}):[{x:0,w:8,y0:1,y1:3.7}],
    cara(k,L,e){if(!e.length)return;const t=e[0].t;for(const s of [-1,1])b.box(t+s*9.6,2,1.2,2.6,4,2.4,s<0?0xc9c9c4:0x3a3c3d,'paint');letras(b,t-14.5,3,.06,6.2,.74,'REQUENA-UTIEL','#64676a');admin(b,t-9.6,3.1,2.42,.5,'#c9c9c4')}
  },()=>{
    corona(b,-w/2+.2,w/2-.2,-d/2+.2,d/2-.2,4.7,f);piel(b,f,-w/2-7.5,w/2+2.5,-d/2-6,d/2+6,8,20,.6,0xe9ebec,0x9a6f4b);luces(b,f,w,d,6);
    for(const z of [-26,-13,13,26]){b.column(-w/2-4.6,1.6,z,.3,3.2,0xf0f0ec,'paint');for(const k of [-1,1])for(const q of [-1,1])b.beam([-w/2-4.6,3.1,z],[-w/2-4.6+k*2.3,f(-w/2-4.6+k*2.3,z+q*2.4),z+q*2.4],.15,.15,0xf0f0ec,'paint')}
  });
  for(let z=-d/2+8;z<d/2;z+=11)pilar(base,layout,r,2,z,.4,f(2,z),0xf0efeb,'paint');
}
// ---------- Elche AV: prisma blanco de paneles verticales con ventanas oscuras de suelo a techo.
const elcheAV=(base,b,layout,r)=>caja(base,b,layout,r,{H:7.8,col:0xf0f0ec,px:1.8,junta:0xc4c6c4,coro:0xd9dbd9,carp:0x25292b,pw:11,ph:3.6,
  huecos:(k,L,e)=>e?[-.43,-.34].map(t=>({x:t*L,w:2.2,y0:0,y1:4.4,tono:0x6f8790})):k==='z0'?cada(L,4,{w:8,y0:0,y1:4}):cada(L,5,{w:2.2,y0:0,y1:4.4,tono:0x6f8790}),
  cara(k,L,e){if(!e.length)return;for(const q of e)b.at(q.t,0,0,0,()=>marquesina(b,11,3.85,3.2,0xe6e7e4));letras(b,-L*.22,6.2,.08,11,1.15,'ELCHE / ELX AV','#f0f0ec','#55595b');admin(b,-L*.22+8.2,6.1,.08,1,'#f0f0ec')}});
// ---------- Guadalajara-Yebes: piedra rojiza baja, gran disco de hormigón sobre la entrada, tambor y torre del reloj.
function guadalajara(base,b,layout,r,minuto){
  const {w,d}=r,pz=0xc98a63;
  caja(base,b,layout,r,{H:5.2,col:pz,px:1.5,py:.75,junta:0x9a6747,coro:0xd8d3c6,pw:16,ph:3.9,
    huecos:(k,L,e)=>e?[{x:-L*.4,w:5,y0:1.2,y1:3.4}]:k==='x0'?cada(L,3,{w:6,y0:0,y1:3.4}):cada(L,Math.round(L/9),{w:6.2,y0:1.2,y1:3.6}),
    cara(k,L,e){if(!e.length)return;const t=e[0].t;letras(b,t-11.2,3.6,.06,6.6,.72,'GUADALAJARA-YEBES','#c98a63','#3a3c3c');admin(b,t-11.2,2.6,.06,.55,'#c98a63')}
  },(E,H)=>{
    const q=E.z1[0]||{t:0},x=0,R=13.5;b.at(q.t,0,d/2+2,-pi/2,()=>{for(let i=0;i<36;i++){const a=i/36*pi*2,c=(i+1)/36*pi*2,p=(q,k,y)=>[x+Math.cos(q)*k,y,Math.sin(q)*k];b.panel([p(c,R,H+1.3),p(a,R,H+1.3),p(a,3,H+2),p(c,3,H+2)],0xc9c7bf,'paint');b.panel([p(a,R,H+1),p(c,R,H+1),p(c,2,H+.3),p(a,2,H+.3)],0xe6e3da,'paint');b.panel([p(a,R,H+1),p(a,R,H+1.3),p(c,R,H+1.3),p(c,R,H+1)],0xb5b2a8,'paint');b.panel([p(c,3,H+2),p(a,3,H+2),[x,H+2.05,0],[x,H+2.05,0]],0xc9c7bf,'paint');if(i%3===0)b.box(x+Math.cos(a)*9,H+.72,Math.sin(a)*9,.5,.06,.5,0xfff0d4,'light')}
    b.column(x+5.5,(H+.5)/2,0,.6,H+.5,0xd5d2c8,'paint');});
    b.column(-w*.28,H+1.7,0,8.4,3.4,pz,'paint');b.column(-w*.28,H+2.2,0,8.46,1.3,0x3d4a50,'window');b.column(-w*.28,H+3.5,0,9,.35,0xd8d3c6,'paint');
    b.column(-w*.06,13,-d*.2,1.9,26,0xd6d3c9,'paint');b.column(-w*.06,25.2,-d*.2,2,2.6,0xbfbcb1,'paint');for(let i=0;i<4;i++)b.at(-w*.06,24.9,-d*.2,i*pi/2,()=>b.sign(0,0,2.06,1.9,1.9,String(Math.round(minuto)),0,{style:'clock',bg:'#f4f2ea'}));
  });
}
// ---------- Medina del Campo AV: ladrillo ocre, zócalo de vidrio tras un marco gris y la celosía de la pasarela asomando.
const medinaAV=(base,b,layout,r)=>caja(base,b,layout,r,{H:7.4,col:0xc99a5b,px:1.5,py:.3,junta:0xb0834a,coro:0x8d9294,pw:20,ph:3.3,
  huecos:(k,L,e)=>e?[...Array.from({length:7},(_,i)=>({x:-L*.5+4+i*1.5,w:.6,y0:.4,y1:3.2})),{x:L*.36,w:7,y0:1,y1:3.2}]:k==='x0'?cada(L,5,{w:6,y0:0,y1:3.4}):[{x:0,w:5,y0:1,y1:3.2}],
  cara(k,L,e){if(!e.length)return;const t=e[0].t;b.box(t,3.55,.9,22,.5,1.8,0x9aa0a2,'metal');for(const s of [-1,1])b.box(t+s*10.8,1.7,.9,.4,3.4,1.8,0x9aa0a2,'metal');letras(b,t-1,5.7,.07,11,.95,'MEDINA DEL CAMPO AV','#c99a5b','#3a3c3c');admin(b,t+7.2,5.6,.07,.8,'#c99a5b')}
},(E,H)=>{const z=-4.5,c=0x343a3d;b.box(0,H+.3,z,r.w,.3,8,c,'metal');b.box(0,H+3.5,z,r.w,.3,8.4,c,'metal');for(const s of [-1,1]){const q=z+s*3.9,n=4;b.wall(0,H+1.9,q,r.w,3,0x8fa9b1,'glass');for(let i=0;i<n;i++){const a=-r.w/2+i*r.w/n,e=a+r.w/n;b.beam([a,H+.4,q],[i%2?a:e,i%2?H+.4:H+3.4,q],.16,.16,c);b.beam([i%2?a:a,i%2?H+3.4:H+.4,q],[e,i%2?H+.4:H+3.4,q],.16,.16,c);b.box(a,H+1.9,q,.16,3.1,.16,c,'metal')}}});
// ---------- Ametzola: pabellón de vidrio verdoso bajo un plano inclinado, muro rojizo en la entrada y torre de luz.
function ametzola(base,b,layout,r){
  const {w,d}=r,f=(x,z)=>7.6+(x/w*3.4)-(z/d)*6.2;
  caja(base,b,layout,r,{H:2.4,col:0x8a4a38,px:2,junta:0x6a3526,cielo:0,losa:0,pilares:0,pw:11,ph:2.3,coro:0x6a3526,
    huecos:(k,L,e)=>e?[]:cada(L,Math.max(2,Math.round(L/6)),{w:4.4,y0:.3,y1:2}),
    cara(k,L,e){if(!e.length)return;const t=e[0].t;b.box(t,4.1,1.3,13,.6,2.8,0x7a3b2b,'paint');letras(b,t,4.1,2.74,6,.5,'AMETZOLA','#7a3b2b','#f2efe8',true)}
  },()=>{
    corona(b,-w/2+.2,w/2-.2,-d/2+.2,d/2-.2,2.5,f,{col:0x6a5c48,tono:0x7f9d92});piel(b,f,-w/2-2.5,w/2+3.5,-d/2-5,d/2+2.5,3,8,.5,0x5c675f,0xc9ac7e);luces(b,f,w,d,5);
    for(const x of [-w*.36,-w*.12,w*.12,w*.36])b.beam([x,0,-d/2-1.2],[x,f(x,-d/2-3),-d/2-3],.2,.26,0x6a5c48);
    const tx=w/2+6,tz=-d/2-5;b.box(tx,8.5,tz,2.3,17,2.3,0xb56a3a,'metal');for(let y=1;y<17;y+=1.5)for(let i=0;i<4;i++)b.at(tx,y+.6,tz,i*pi/2,()=>b.wall(0,0,1.17,1.9,1.2,y>9?0xf4efe2:0xe7a265,y>9?'light':'paint'));
  });
  for(const z of [-d*.25,d*.05,d*.32])for(const x of [-w*.25,w*.25])pilar(base,layout,r,x,z,.36,f(x,z),0x6a5c48,'metal');
}
// ---------- Autonomía: muros de arenisca, torreón con las agujas del reloj, alero de chapa y linterna de vidrio.
function autonomia(base,b,layout,r,minuto){
  const {w,d}=r,ar=0xcdc09c;
  caja(base,b,layout,r,{H:4.6,col:ar,px:1.2,py:.6,junta:0xa99c78,pw:12,ph:3.1,
    huecos:(k,L,e)=>e?[]:k[0]==='x'?cada(L,10,{w:1.9,y0:1.1,y1:2.9}):[{x:0,w:5,y0:.9,y1:3.3}],
    cara(k,L,e){if(!e.length)return;const t=e[0].t;b.panel([[t-9,3.5,3.4],[t+8,3.9,4.4],[t+8,4.3,0],[t-9,3.9,0]],0x5b6164,'metal');b.panel([[t+8,3.75,4.4],[t-9,3.35,3.4],[t-9,3.75,0],[t+8,4.15,0]],0xe6e5df,'paint');placa(b,t,3.1,.1,'Autonomía',4,.6)}
  },(E,H)=>{const z=d/2-3.2;b.box(0,H+1.5,z,w+.3,3,6.6,ar,'paint');b.at(w/2+.16,H+.9,z,pi/2,()=>relojDePared(b,0,0,.05,1.3,minuto,0x2b2d2e));const k=0x4a7d74;b.wall(1,H+1.2,-7,0,0,k,'glass');for(const s of [-1,1])b.at(s*1.6,0,-4,s*pi/2,()=>cortina(b,14,1.9,{y:H+.1,m:1.4,col:0x3b4a47,tono:0x86b5aa}));b.box(0,H+2.05,-4,3.6,.14,14.4,0x3b4a47,'metal')});
}
// ---------- Cáceres: piedra clara, cuerpo central alto con un gran ventanal y pérgola de acero en la plaza.
function caceres(base,b,layout,r){
  const {w,d}=r,C=25,H=6.2,A=11,pz=0xd9d3c3,o={col:pz,px:1.6,py:.7,junta:0xb5ae9c,coro:0xc9c2b0,carp:0x3d4448};
  caja(base,b,layout,r,{...o,H,pw:20,ph:3.7,puerta:{hondo:.7},
    huecos:(k,L)=>k[0]==='x'?cada(L,13,{w:3.5,y0:1,y1:4.2}):[{x:0,w:6,y0:1,y1:4.2}],
    cara(k,L,e){if(!e.length)return;const t=e[0].t;b.box(t,4.15,2.6,23,.28,5.2,0x50585c,'metal');for(let i=0;i<9;i++)b.box(t,4.35,.6+i*.55,23,.1,.14,0x50585c,'metal');for(const x of [-10.5,-3.5,3.5,10.5])b.box(t+x,2,4.9,.24,4,.24,0x50585c,'metal')}
  },()=>{
    for(const s of [-1,1])b.at(s*w/2,H,0,s*pi/2,()=>{muro(b,C,A-H,[{x:0,w:18.5,y0:.1,y1:3.7,m:1.55,t:.9,carp:0xeeeeea,hondo:.5}],o);if(s>0){letras(b,0,4.28,.06,4.6,.66,'CÁCERES','#d9d3c3','#3a3f41');admin(b,4,4.24,.06,.5,'#d9d3c3')}});
    for(const s of [-1,1])b.at(0,H,s*C/2,s>0?0:pi,()=>muro(b,w,A-H,[],o));b.box(0,A-.1,0,w-.5,.14,C-.5,0xa9aba9,'paint');
  });
}
// ---------- Campus de Rabanales: bajo, de bloque blanco con la entrada hundida tras una reja oscura.
const rabanales=(base,b,layout,r)=>caja(base,b,layout,r,{H:5.2,col:0xeae7de,px:.9,py:.3,junta:0xd3cfc3,coro:0xd5d2c8,pw:11,ph:3.3,carp:0x2c2f30,puerta:{hondo:1,lamas:.42,lcol:0x4a4038},
  huecos:(k,L)=>k==='x0'?cada(L,3,{w:5,y0:0,y1:3.2}):[],
  cara(k,L,e){if(e.length){letras(b,-2,4.3,.06,12.5,.62,'CAMPUS UNIVERSITARIO DE RABANALES','#eae7de','#4b4f51');admin(b,8.2,4.3,.06,.6,'#eae7de')}}});
// ---------- Cartuja: volúmenes blancos de la Expo, con un gran cubo ciego sobre el vestíbulo.
const cartuja=(base,b,layout,r)=>caja(base,b,layout,r,{H:6.4,col:0xf1f0ea,px:3.2,py:1.6,junta:0xcfcdc4,pw:15,ph:3.6,
  huecos:(k,L,e)=>e?[{x:L*.05,w:14,y0:1,y1:3.4},{x:-L*.22,w:14,y0:1,y1:3.4}]:cada(L,Math.round(L/8),{w:5.6,y0:0,y1:3.6}),
  cara(k,L,e){if(e.length){marquesina(b,18,3.9,3.6,0xe4e4df,e[0].t);placa(b,e[0].t,5,.08,'Cartuja',4.4,.9)}}
},(E,H)=>{b.box(r.w*.16,H+4,-r.d*.2,15,8,17,0xf3f2ec,'paint');for(const y of [2.6,5.3])b.box(r.w*.16,H+y,-r.d*.2,15.05,.04,17.05,0xcfcdc4,'paint');span(-r.w/2+2,r.w/2-2,1.1,x=>b.box(x,H+.7,r.d*.25,.5,.9,12,0x8d9294,'metal'))});
// ---------- Estadio Olímpico: estructura de acero verde, chapa grecada y barrotes.
const olimpico=(base,b,layout,r)=>caja(base,b,layout,r,{H:5,col:0xe3e6e1,mat:'corrugated',coro:0x1f4a3a,carp:0x1f4a3a,pw:10,ph:3.2,
  huecos:(k,L)=>cada(L,Math.round(L/5),{w:4,y0:.9,y1:3.3}),
  cara(k,L,e){span(-L/2+.2,L/2-.2,5,x=>b.box(x,2.5,.14,.3,5,.3,0x1f4a3a,'metal'));if(e.length)placa(b,e[0].t,4.1,.34,'Estadio Olímpico',5,.8)}
},(E,H)=>{b.box(0,H+.35,0,r.w+5,.3,r.d+5,0x1f4a3a,'metal');b.box(0,H+.18,0,r.w+4.8,.05,r.d+4.8,0xe7e9e5,'paint')});
// ---------- San Bernardo: zócalo de ladrillo, cubierta curva de chapa sobre celosías y cuña blanca con el rótulo.
function sanBernardo(base,b,layout,r){
  const {w,d}=r,f=(x,z)=>5.6+2.3*Math.cos(x/(w/2+3)*1.3);
  caja(base,b,layout,r,{H:3.7,col:0xd98a6e,mat:'brick',coro:0xd9d5ca,cielo:0,losa:0,pilares:0,pw:13,ph:3.2,
    huecos:(k,L,e)=>e?[]:cada(L,Math.round(L/6),{w:4,y0:1,y1:3}),
    cara(k,L,e){if(!e.length)return;const t=e[0].t;b.box(t+8.2,3.6,1.4,1.2,7.2,3.4,0xefece4,'paint');b.box(t,3.75,1.6,15,.4,3.2,0xefece4,'paint');placa(b,t+1,4.5,1.7,'San Bernardo',6,.9)}
  },()=>{
    corona(b,-w/2+.2,w/2-.2,-d/2+.2,d/2-.2,3.8,f,{col:0x8b3a2c});piel(b,f,-w/2-2,w/2+2,-d/2-3,d/2+2,12,1,.35,0x8a9194,0xe9e6dd,'corrugated');luces(b,f,w,d);
    span(-d/2+3,d/2-3,6.6,z=>{for(let i=0;i<12;i++){const a=-w/2+i*w/12,c=a+w/12;b.beam([a,f(a,z)-.3,z],[c,f(c,z)-.3,z],.12,.14,0x8b3a2c);b.beam([a,f(a,z)-(i%2?.3:1.1),z],[c,f(c,z)-(i%2?1.1:.3),z],.07,.07,0x8b3a2c)}});
  });
  for(let z=-d/2+9.6;z<d/2-3;z+=9.9)for(const x of [-w*.26,w*.26])pilar(base,layout,r,x,z,.34,f(x,z)-.3,0x8b3a2c,'metal');
}
// ---------- Virgen del Rocío: pabellones de ladrillo y pavés sobre el viaducto, con tejados de teja y cerchas azules.
const rocio=(base,b,layout,r)=>caja(base,b,layout,r,{H:4,col:0xc98468,mat:'brick',zh:0,coro:0x2f4660,carp:0x2f4660,pw:9,ph:3.1,luzx:30,pilares:0,
  huecos:(k,L)=>k[0]==='x'?cada(L,Math.round(L/6.2),{w:4.5,y0:.9,y1:3.3,m:.5,t:.5,tono:0xdfe6e2}):[],
  cara(k,L,e){if(e.length)placa(b,e[0].t,3.55,.1,'Virgen del Rocío',5,.7)}
},(E,H)=>{b.at(0,0,0,pi/2,()=>dosaguas(b,r.d,r.w,H+.1,r.w*.2,{col:0xa8694a,muro:0x2f4660,mm:'glass',v:1.1}))});
// ---------- Bahía de Cádiz (Segunda Aguada, Estadio y San Severiano): piedra ostionera, portada de jambas inclinadas y cubierta parda.
const ostionera=(nombre,roja)=>(base,b,layout,r)=>caja(base,b,layout,r,{H:4.6,col:0xcfbd98,px:1.1,py:.62,junta:0xa8966f,coro:0xb8a680,pw:11,ph:3.3,carp:0x3a3530,puerta:{hondo:.8},
  huecos:(k,L,e)=>k[0]==='x'?cada(L,Math.round(L/6.5),{w:1.6,y0:.9,y1:3.3}):cada(L,2,{w:4,y0:1,y1:3.3}),
  cara(k,L,e){if(!e.length)return;const t=e[0].t,p=0xd6c5a1;b.at(t,0,0,0,()=>{for(const s of [-1,1])b.panel(s>0?[[6,0,2.2],[8.6,0,2.2],[8.6,5.6,1],[6.9,5.6,1]]:[[-8.6,0,2.2],[-6,0,2.2],[-6.9,5.6,1],[-8.6,5.6,1]],p,'paint');for(const s of [-1,1]){b.box(s*7.6,2.8,.5,1.9,5.6,1,p,'paint');b.panel(s>0?[[8.6,0,2.2],[8.6,0,0],[8.6,5.6,0],[8.6,5.6,1]]:[[-8.6,0,0],[-8.6,0,2.2],[-8.6,5.6,1],[-8.6,5.6,0]],p,'paint');b.panel(s>0?[[6,0,0],[6,0,2.2],[6.9,5.6,1],[6.9,5.6,0]]:[[-6,0,2.2],[-6,0,0],[-6.9,5.6,0],[-6.9,5.6,1]],0xb9a781,'paint')}b.box(0,4.9,.55,13.8,1.5,1.1,p,'paint');if(roja)placa(b,0,4.9,1.16,nombre,5.6,.8);else letras(b,0,4.9,1.14,6,.66,nombre,'#5b4a3a','#f4efe3',true);admin(b,8,4.7,1.1,.4,'#d6c5a1')})}
},(E,H)=>{const q=r.w/2+.9,y=H+.4;for(const s of [-1,1])b.panel(s>0?[[q,y,r.d/2],[q,y,-r.d/2],[1.6,y+1.5,-r.d/2+3],[1.6,y+1.5,r.d/2-3]]:[[-q,y,-r.d/2],[-q,y,r.d/2],[-1.6,y+1.5,r.d/2-3],[-1.6,y+1.5,-r.d/2+3]],0x5f4c40,'metal');for(const s of [-1,1])b.panel(s>0?[[-q,y,r.d/2],[q,y,r.d/2],[1.6,y+1.5,r.d/2-3],[-1.6,y+1.5,r.d/2-3]]:[[q,y,-r.d/2],[-q,y,-r.d/2],[-1.6,y+1.5,-r.d/2+3],[1.6,y+1.5,-r.d/2+3]],0x5f4c40,'metal');b.box(0,y+1.9,0,3.2,.9,r.d-6.4,0x8fa9b1,'window');b.box(0,y+2.4,0,3.8,.12,r.d-5.8,0x5f4c40,'metal');b.box(0,y-.1,0,2*q,.16,r.d,0xe3dccb,'paint')});
// ---------- Victoria Kent: granito gris, gran frente de vidrio, caja de lamas blancas y una cubierta que vuela inclinada.
const kent=(base,b,layout,r)=>caja(base,b,layout,r,{H:r.h,col:0x8d8f90,px:1.6,py:.8,junta:0x6f7172,pw:17,ph:4.9,coro:0xe8e9e7,
  huecos:(k,L,e)=>e?[]:k[0]==='x'?cada(L,6,{w:5,y0:1.2,y1:3.8}):[{x:0,w:12,y0:1,y1:4}],
  cara(k,L,e){if(!e.length)return;const t=e[0].t;placa(b,t-12,3.6,.1,'Victoria Kent',6,.9);b.box(t+12.4,4.3,1.5,7.4,2.9,3,0xe9eae8,'paint');for(let y=3;y<5.7;y+=.22)b.box(t+12.4,y,3.04,7.4,.1,.1,0xcfd2d1,'paint')}});
const kentAlto=(base,b,layout,r)=>{const {w,d}=r,f=(x)=>4.3-x/w*2.2;caja(base,b,layout,r,{H:2.9,col:0xe9eae8,px:0,py:.3,junta:0xc6cac9,cielo:0,losa:0,pilares:0,pw:8,ph:2.6,coro:0xd9dbda,huecos:(k,L)=>cada(L,Math.round(L/5),{w:3.9,y0:.9,y1:2.5})},()=>{corona(b,-w/2+.2,w/2-.2,-d/2+.2,d/2-.2,3,f);piel(b,f,-w/2-9,w/2+2.5,-d/2-4,d/2+4,2,1,.5,0xdfe1df,0xf4f4f1);luces(b,f,w,d)})};
// ---------- Villaverde Bajo: hormigón blanco y una galería de medio cañón que atraviesa el edificio.
const villaverdeBajo=(base,b,layout,r)=>caja(base,b,layout,r,{H:5.2,col:0xdcdad2,px:2.4,py:1.3,junta:0xb9b7ae,pw:8,ph:3.6,
  huecos:(k,L,e)=>cada(L,Math.round(L/8),{w:5.2,y0:1.2,y1:3.3}),
  cara(k,L,e){if(e.length)placa(b,e[0].t-9,4.3,.08,'Villaverde Bajo',6,.8)}
},(E,H)=>{const e=(E.x0[0]||{t:0}).t,R=4.6;for(let i=0;i<14;i++){const a=i/14*pi,c=(i+1)/14*pi,p=(q,x)=>[x,3.4+Math.sin(q)*R,e+Math.cos(q)*R];b.panel([p(a,-r.w/2-3.4),p(a,r.w/2+1),p(c,r.w/2+1),p(c,-r.w/2-3.4)],0x9db4b8,i>3&&i<10?'window':'metal')}
  for(const x of [-r.w/2-3.4,-r.w/2-.2])for(let i=0;i<14;i++){const a=i/14*pi,c=(i+1)/14*pi;b.beam([x,3.4+Math.sin(a)*R,e+Math.cos(a)*R],[x,3.4+Math.sin(c)*R,e+Math.cos(c)*R],.24,.24,0x4f575b)}
  for(const s of [-1,1])b.box(-r.w/2-3.3,1.7,e+s*R,.24,3.4,.24,0x4f575b,'metal')});
// ---------- Villaverde Alto: galería baja de vidrio con marquesina gris y faja roja.
const villaverdeAlto=(base,b,layout,r)=>caja(base,b,layout,r,{H:4.8,col:0xd8d9d6,px:2.2,junta:0xb3b6b4,coro:0x777d80,pw:9,ph:3.3,
  huecos:(k,L)=>cada(L,Math.max(2,Math.round(L/6)),{w:5.2,y0:.8,y1:3.4}),
  cara(k,L,e){b.box(0,3.95,.1,L,.42,.2,rojo,'paint');for(const q of e){marquesina(b,11,3.7,3.4,0x777d80,q.t);placa(b,q.t,4.4,.24,'Villaverde Alto',5,.8)}}
},(E,H)=>{b.box(0,H+.3,0,r.w+2.6,.26,r.d+2,0x777d80,'metal')});
// ---------- València-Cabanyal: muro de travertino y, retranqueada, una cubierta ondulada de madera sobre vidrio.
function cabanyal(base,b,layout,r,minuto){
  const {w,d}=r,f=(x,z)=>6.7+1.1*Math.sin(z/d*6.6+.9)+.022*x*x*.35;
  caja(base,b,layout,r,{H:4.2,col:0xe2d9c0,px:1.3,py:.5,junta:0xc2b797,coro:0xd2c8ac,cielo:0,losa:0,pilares:0,pw:14,ph:3.2,puerta:{hondo:.5},
    huecos:(k,L,e)=>e?[{x:L*.4,w:5,y0:2.2,y1:2.9}]:cada(L,Math.round(L/8),{w:5.4,y0:.9,y1:3.1}),
    cara(k,L,e){if(!e.length)return;const t=e[0].t;letras(b,t-13.4,3.2,.06,9,.72,'VALÈNCIA-CABANYAL','#e2d9c0','#45494a');admin(b,t-13.4,2.2,.06,.6,'#e2d9c0');b.sign(t+11.5,3.4,.16,1.5,1.5,String(Math.round(minuto)),0,{style:'clock',bg:'#f7f5ee'})}
  },()=>{
    const X=w/2-2.2,D=d/2-2.2;b.box(0,4.2,d/2-1.2,w,.14,2.2,0xbdb9ad,'paint');b.box(0,4.2,-d/2+1.2,w,.14,2.2,0xbdb9ad,'paint');for(const s of [-1,1])b.box(s*(w/2-1.2),4.2,0,2.2,.14,d,0xbdb9ad,'paint');
    corona(b,-X,X,-D,D,4.25,f,{col:0x5a6468});piel(b,f,-w/2-1.5,w/2+1.5,-d/2-1.5,d/2+1.5,6,26,.4,0x8f979a,0xb07c4f);luces(b,f,w,d);
    span(-D,D,5.1,z=>{for(const s of [-1,1])b.beam([s*X,4.3,z],[s*(w/2+1),f(s*(w/2+1),z),z],.16,.2,0xa97043,'floor')});
  });
  for(const z of [-d*.3,0,d*.3])for(const x of [-w*.22,w*.22])pilar(base,layout,r,x,z,.42,f(x,z),0xe7e3d8,'paint');
}
// ---------- València-Sant Isidre: piedra tostada y nave de cinc a dos aguas con el testero de vidrio sobre la entrada.
const santIsidre=(base,b,layout,r)=>caja(base,b,layout,r,{H:3.9,col:0xb98f6e,px:1.4,py:.7,junta:0x94704f,pw:8.6,ph:3.5,coro:0xc9c4b8,
  huecos:(k,L)=>cada(L,Math.round(L/6),{w:4,y0:1.2,y1:2.9}),
  cara(k,L,e){if(e.length)placa(b,e[0].t-7.6,3.2,.08,'València-Sant Isidre',5.6,.72)}
},(E,H)=>{dosaguas(b,r.w+1.4,11,H+.1,3.4,{z:-(E.x1[0]?.t||0),col:0xa9b1b3,mat:'metal',muro:0x8fb0bb,mm:'glass',v:.4})});
// ---------- Asamblea de Madrid-Entrevías: caja oscura y dos bóvedas blancas de celosía levantadas sobre ella.
function entrevias(base,b,layout,r){
  const {w,d}=r,bl=0xf3f3ee;
  caja(base,b,layout,r,{H:6.4,col:0x5f666a,mat:'metal',px:1.5,junta:0x474d50,coro:0x3c4245,pw:20,ph:4,
    huecos:(k,L,e)=>e?[{x:-L*.36,w:9,y0:1,y1:3.6},{x:L*.36,w:9,y0:1,y1:3.6}]:cada(L,Math.round(L/8),{w:6,y0:1,y1:3.8}),
    cara(k,L,e){if(!e.length)return;const t=e[0].t;marquesina(b,24,4.3,4.6,0x6b7377,t);placa(b,t,5,.12,'Asamblea de Madrid-Entrevías',11,.9)}
  },(E,H)=>{
    for(const s of [-1,1]){const zc=s*d*.25,R=d*.25+2.2,N=14,M=8,X0=-w/2-3,X1=w/2+9,y=(i)=>H+.8+Math.sin(i/N*pi)*R*.62,z=i=>zc-Math.cos(i/N*pi)*R,x=j=>X0+(X1-X0)*j/M;
      for(let i=0;i<N;i++)for(let j=0;j<M;j++){b.beam([x(j),y(i),z(i)],[x(j+1),y(i+1),z(i+1)],.13,.13,bl,'paint');b.beam([x(j+1),y(i),z(i)],[x(j),y(i+1),z(i+1)],.13,.13,bl,'paint');b.panel([[x(j),y(i)+.1,z(i)],[x(j),y(i+1)+.1,z(i+1)],[x(j+1),y(i+1)+.1,z(i+1)],[x(j+1),y(i)+.1,z(i)]],0xdfe8e8,'glass')}
      for(let i=0;i<N;i++)for(const q of [X0,(X0+X1)/2,X1])b.beam([q,y(i),z(i)],[q,y(i+1),z(i+1)],.4,.5,bl,'paint');
      for(const q of [0,N])b.beam([X0,y(q),z(q)],[X1,y(q),z(q)],.5,.5,bl,'paint')}
    for(const z of [-d/2-2,0,d/2+2])b.beam([w/2+7.4,0,z],[w/2+7.4,H+.9,z],.6,.6,bl,'paint');
  });
}
// ---------- Zaragoza-Portillo: granito granate y cúpula gris de costillas sobre el vestíbulo.
const portillo=(base,b,layout,r)=>caja(base,b,layout,r,{H:5.8,col:0x5a3433,px:1.6,py:.9,junta:0x41211f,coro:0x6b3f3d,pw:15,ph:3.9,pilares:1,
  huecos:(k,L,e)=>e?[]:[{x:0,w:12,y0:1,y1:3.6}],
  cara(k,L,e){if(!e.length)return;const t=e[0].t;b.box(t,4.35,2.2,20,.6,4.4,0xa5aaab,'metal');b.box(t,4.02,2.2,19.6,.05,4.2,0xefeee9,'paint');b.box(t,4.4,4.46,20,.66,.1,rojo,'paint');letras(b,t,4.4,4.53,5,.5,'Portillo',ROJO,'#ffffff',true);for(const s of [-9.4,9.4])b.column(t+s,2,4,.14,4,0xb9bdbe,'metal');admin(b,t+12.6,4.4,.08,.7,'#5a3433')}
},(E,H)=>{
  const R=10.5,N=24,M=6,p=(i,j)=>{const a=i/N*pi*2,q=j/M*1.05;return [Math.cos(a)*R*Math.cos(q)/1,H+.7+Math.sin(q)*R*.55,Math.sin(a)*R*Math.cos(q)]};
  b.column(0,H+.35,0,R+.2,.9,0x8fb0bb,'window');for(let i=0;i<N;i++){for(let j=0;j<M;j++)b.panel([p(i+1,j),p(i,j),p(i,j+1),p(i+1,j+1)],0x9aa1a4,'metal');for(let j=0;j<M;j++)b.beam(p(i,j),p(i,j+1),.14,.16,0x7c8386)}b.column(0,p(0,M)[1],0,R*.52,.2,0xbfd3d8,'window');
});
// ---------- Fabra i Puig: pabellón de ladrillo rojo con pilastras crema, puertas de arco y peto.
const fabra=(base,b,layout,r)=>casa(base,b,layout,r,{col:0xa8492f,lad:0xc9694c,cerco:0xf0e6cf,zoc:0xd6cbb3,zh:.9,o:2.6,h:4.1,H1:5.9,B:7,p:1,tejado:'peto',fa:.6,carp:0x4a3d33,cuerpos:[[-r.d/2,r.d/2,1]],
  cara(q,calle,H1){for(let i=0;i<=4;i++)for(const k of i===0||i===4?[0]:[-.55,.55])b.box(-q.L/2+i*q.L/4+k+(i===0?.5:i===4?-.5:0),H1/2,.12,.66,H1,.34,0xf0e6cf,'paint')},
  testero(s,q,H1){for(const x of [-r.w/2+.5,-4.2,4.2,r.w/2-.5])b.box(x,H1/2,.12,.7,H1,.34,0xf0e6cf,'paint');b.box(0,H1+1.05,.2,6.2,.9,.12,0x2b2f33,'paint');letras(b,0,H1+1.05,.28,4.6,.6,'Fabra i Puig','#2b2f33','#ffffff',true)}});
// ---------- Sant Andreu: planta de esquinas redondeadas, pizarra gris y un gran alero blanco curvo.
function santAndreu(base,b,layout,r){
  const {w,d}=r,E=entradas(layout,r),H=5.4,n=52,A=w/2,B=d/2,k=.4,P=(t,s=0)=>{const c=Math.cos(t),q=Math.sin(t);return [Math.sign(c)*Math.abs(c)**k*(A+s),Math.sign(q)*Math.abs(q)**k*(B+s)]};
  const e=E.z0[0]||E.z1[0],cara=E.z0[0]?-1:1,ex=e?-cara*-e.t*(cara<0?-1:1):0;
  sitio(b,r,()=>{
    for(let i=0;i<n;i++){const a=P(i/n*pi*2),c=P((i+1)/n*pi*2),mx=(a[0]+c[0])/2,mz=(a[1]+c[1])/2,L=Math.hypot(c[0]-a[0],c[1]-a[1]),yaw=Math.atan2(c[0]-a[0],c[1]-a[1])-pi/2,vid=mz*cara>B*.8&&Math.abs(mx-ex)<7.4;
      b.at(mx,0,mz,yaw,()=>{if(vid){cortina(b,L,H,{m:1.5,t:1.8});return}b.box(0,H/2,0,L+.03,H,.3,0x54585b,'paint');for(const y of [.9,1.8,2.7,3.6,4.5])b.box(0,y,0,L+.03,.03,.4,0x3f4346,'paint')});
      if(!vid)b.at(mx*.982,0,mz*.982,yaw,()=>b.box(0,H/2,0,L+.03,H,.1,0xf0ede6,'paint'));
      const p=P(i/n*pi*2,1.9),q=P((i+1)/n*pi*2,1.9),y=H+.05,g=.75;b.panel([[p[0],y,p[1]],[q[0],y,q[1]],[q[0],y+g,q[1]],[p[0],y+g,p[1]]],0xe9ebea,'metal');b.panel([[q[0],y,q[1]],[p[0],y,p[1]],[p[0],y+g,p[1]],[q[0],y+g,q[1]]],0xe9ebea,'metal');b.panel([[q[0],y+g,q[1]],[p[0],y+g,p[1]],[0,y+g+.25,0],[0,y+g+.25,0]],0xc9cccb,'metal');b.panel([[p[0],y,p[1]],[q[0],y,q[1]],[0,y,0],[0,y,0]],0xf3f3ef,'paint')}
    span(-d/2+4,d/2-4,5,z=>{for(const x of [-w*.25,0,w*.25])b.box(x,H-.02,z,1.8,.07,.3,0xfff0d4,'light')});
    testero(b,r,cara,()=>{const t=e?e.t:0;b.box(t-3.4,4.55,.3,3.6,.6,.1,0xf1f1ee,'paint');letras(b,t-3.4,4.55,.37,3.1,.42,'Sant Andreu','#f1f1ee','#2b2f33',true);admin(b,t+3.4,4.55,.3,.6,'#8fb0bb')});
  });
  for(const x of [-w*.24,w*.24])for(const z of [-d*.24,d*.24])pilar(base,layout,r,x,z,.5,H,0xe7e7e2,'paint');
}
// ---------- Ramón y Cajal: nave de chapa gris oscura con franja de vidrio y rótulo rojo.
const cajal=(base,b,layout,r)=>caja(base,b,layout,r,{H:5,col:0x6a7074,mat:'metal',px:1.2,junta:0x555b5e,coro:0x50565a,pw:11,ph:3.5,
  huecos:(k,L)=>cada(L,Math.round(L/5),{w:4.4,y0:1.4,y1:3.2}),cara(k,L,e){if(e.length){b.box(e[0].t,4.1,.5,14,.9,1,0x6a7074,'metal');placa(b,e[0].t,4.1,1.07,'Ramón y Cajal',6,.7)}}});
// ---------- Aeropuerto T4: las olas de bambú de la terminal, sobre pies amarillos en Y.
function t4(base,b,layout,r){
  const {w,d}=r,H=5.4,f=(x,z)=>H+.9+1.35*Math.cos(x/w*pi*4)+.25*Math.cos(z/d*pi*2);
  sitio(b,r,()=>{
    for(const s of [-1,1]){lado(b,r,s,()=>cortina(b,d,H,{m:2,t:1.8,col:0xb9bdbe}));testero(b,r,s,()=>cortina(b,w,H,{m:2,t:1.8,col:0xb9bdbe}))}
    corona(b,-w/2,w/2,-d/2,d/2,H,f,{col:0xb9bdbe});piel(b,f,-w/2-2.5,w/2+2.5,-d/2-3,d/2+3,32,2,.4,0xc2c6c7,0xd3a55c);
    for(let x=-w/2-2;x<w/2+2.4;x+=.62)b.beam([x,f(x,0)-.05,-d/2-2.8],[x,f(x,0)-.05,d/2+2.8],.07,.09,0xb98742,'paint');
    for(const x of [-w*.25,w*.25])span(-d/2+5,d/2-5,6,z=>b.box(x,f(x,z)-.16,z,.9,.07,.9,0xfff0d4,'light'));
  });
  const ama=[0xd9a31c,0xe0b32a,0xe6c33d];
  for(const x of [-w*.25,w*.25])[-d*.32,-d*.02,d*.3].forEach((z,i)=>{pilar(base,layout,r,x,z,.7,2.2,0xbfbdb6,'paint');sitio(b,r,()=>{for(const k of [-1,1])b.beam([x,2.1,z],[x+k*3.6,f(x+k*3.6,z)-.1,z],.34,.44,ama[i],'paint')})});
}
// ---------- La Peña: basa de hormigón y cuerpo de chapa granate con un ventanal de luz cálida.
const pena=(base,b,layout,r)=>caja(base,b,layout,r,{H:6.4,col:0x6d2733,mat:'corrugated',zh:2.9,zoc:0xc9c3b3,zmat:'paint',px:0,coro:0x53202a,pw:8,ph:2.8,
  huecos:(k,L)=>k[0]==='x'?[{x:-L*.3,w:5,y0:3.4,y1:5.9,tono:0xf0b25e,m:1.7,t:1.2}]:[{x:0,w:7,y0:3.4,y1:5.8}],
  cara(k,L,e){if(!e.length)return;marquesina(b,9,3.05,2.4,0x6b5a4b,e[0].t);placa(b,e[0].t,4.6,.1,'La Peña',3,.7)}});
export const MODERNAS={
  '02003':{'Vestíbulo':santaAna},'02030':{'Vestíbulo':antequera},'03213':{'Vestíbulo':requenaUtiel},'03410':{'Vestíbulo':elcheAV},'04007':{'Vestíbulo':guadalajara},
  '08240':{'Vestíbulo':medinaAV},'13206':{'Acceso de Gordóniz':ametzola},'13207':{'Vestíbulo':autonomia},'35400':{'Vestíbulo':caceres},'37001':{'Vestíbulo':villaverdeAlto},
  '50417':{'Vestíbulo':rabanales},'51050':{'Vestíbulo':cartuja},'51051':{'Vestíbulo':olimpico},'51100':{'Vestíbulo':sanBernardo},
  '51110':{'Vestíbulo':rocio,'Pabellón del segundo andén':rocio},'51404':{'Vestíbulo':ostionera('Segunda Aguada')},'51409':{'Vestíbulo':ostionera('Estadio')},'51414':{'Vestíbulo':ostionera('San Severiano',true)},
  '54501':{'Vestíbulo Este':kent,'Vestíbulo Oeste':kent,'Pabellón Este':kentAlto,'Pabellón Oeste':kentAlto},'60100':{'Vestíbulo':villaverdeBajo},'65003':{'Vestíbulo':cabanyal},
  '66212':{'Vestíbulo':santIsidre},'70002':{'Vestíbulo':entrevias},'70806':{'Vestíbulo':portillo},'78802':{'Vestíbulo':fabra},'79004':{'Vestíbulo':santAndreu},
  '97201':{'Vestíbulo':cajal},'98305':{'Vestíbulo':t4},'13119':{'Acceso de La Peña':pena}
};

export {entradas,muro,caja,piel,corona,luces,placa,cada};
