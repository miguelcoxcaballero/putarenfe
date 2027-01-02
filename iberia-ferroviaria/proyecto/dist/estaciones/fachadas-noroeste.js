// Edificios según fotografías: Pontevedra, Lugo, Segovia, Guadalajara, Ciudad Real y Cuenca.
import {span} from './geometry.js';
import {planta,faja,cornisa,tronco,reloj,techo,sillares,lado,testero,sitio,pi,admin,letras,cortina,juntas,arcada,abanico,marquesina,cuerpo,calle,dosaguas,apunta} from './fachadas-piezas.js';

// ---------- Pontevedra: granito tostado, hastial amarillo con gran medio punto acristalado y terrazas corridas.
function pontevedra(base,b,layout,r,minuto){
  const {w,d}=r,pd=0xd8c6a6,cl=0xe6d8bc,am=0xeec274,re=0x5a5148,H1=5.2,H=8.4,C=14.6,x0=-14.4;
  const arcos=(L,n,x=0)=>{planta(b,L,n,{x0:x,alto:H1,o:2.9,base:.05,h:4,col:pd,arco:true,cerco:cl,carp:0x3d4446,vidrio:'glass',tono:0x8fa6a8});juntas(b,L,H1,1.5,.56,0xb19c78,{x,z:.01})};
  const alta=(L,n,x=0)=>{b.box(x,(H1+H)/2,-2.1,L,H-H1,.5,am,'paint');const B=L/n;for(let i=0;i<=n;i++)b.box(x-L/2+i*B,(H1+H)/2,-1.95,1.5,H-H1,.6,pd,'paint');for(let i=0;i<n;i++){const q=x-L/2+(i+.5)*B;b.wall(q,H1+1.5,-1.82,B-2.2,2.1,0x3d4c50,'window');b.box(q,H1+1.5,-1.8,.08,2.1,.06,0xece8de,'metal')}
    b.box(x,H1+.08,-.7,L,.3,2.6,cl,'paint');b.box(x,H1+1.15,.1,L,.09,.1,re,'metal');b.box(x,H1+.35,.1,L,.07,.08,re,'metal');span(x-L/2+.1,x+L/2-.1,.24,q=>b.box(q,H1+.75,.1,.05,.8,.04,re,'metal'));b.box(x,H+.05,-.6,L,.3,2.8,cl,'paint')};
  calle(b,r,1,()=>{
    for(const s of [1,-1])b.at(0,0,s*w/2,s>0?0:pi,()=>{const c=s*x0,A=d/2+c-C/2,B=d/2-c-C/2;if(s>0){arcos(A,4,-d/2+A/2);alta(A,4,-d/2+A/2);arcos(B,11,d/2-B/2);alta(B,11,d/2-B/2)}else{arcos(d,17);b.box(0,(H1+H)/2,-.3,d,H-H1,.6,pd,'paint');for(let i=0;i<17;i++)b.wall(-d/2+(i+.5)*d/17,H1+1.7,.02,1.3,1.7,0x3d4c50,'window');faja(b,d,H1,.26,.2,cl);cornisa(b,d,H-.1,cl,.4)}});
    dosaguas(b,d,w,H+.25,2.6,{col:0xdcc4a4,v:.6,muro:pd});
    for(const s of [-1,1])b.at(s*d/2,0,0,s*pi/2,()=>{arcos(w,3);b.box(0,(H1+H)/2,-.3,w,H-H1,.6,pd,'paint');faja(b,w,H1,.26,.2,cl);for(const x of [-w/4,w/4])b.wall(x,H1+1.7,.02,1.3,1.7,0x3d4c50,'window')});
    // Cuerpo central.
    b.at(x0,0,w/2+1.1,0,()=>{const HH=9.6,R=4.1,cy=6.1;
      b.box(0,4.35,-.5,C,2.1,1,pd,'paint');for(const x of [-C/2+.9,-3.1,-.9+2.5-.0,C/2-.9]){}for(const [x,W] of [[-C/2+1.3,2.6],[-2.25,1.5],[2.25,1.5],[C/2-1.3,2.6]])b.box(x,1.65,-.5,W,3.3,1,pd,'paint');
      for(const x of [-3.85,0,3.85])cortina(b,x?1.7+.0:3,3.25,{x,z:-.5,m:1.5,t:2.5,tono:0x6a8084,col:0x2f3537});juntas(b,C,2.1,1.6,.55,0xb19c78,{y:3.3,z:.01});
      letras(b,-4.3,4.35,.03,2.7,.62,'Vialío','#b7a27e','#1f8a50');letras(b,1.5,4.35,.03,7.6,.62,'ESTACIÓN DE PONTEVEDRA','#b7a27e','#4a3d2c');b.box(0,5.55,.15,C+.4,.4,1.6,cl,'paint');
      for(const k of [-1,1]){b.box(k*(C/2-.95),(5.5+HH)/2,-.3,1.9,HH-5.5,1.1,pd,'paint');sillares(b,k*(C/2-.95),5.6,HH-6,cl,1.7,.5)}
      // Paño amarillo con el hueco de medio punto.
      const n=24,T=x=>HH+.2+(1-Math.abs(x)/(C/2))*2.9;for(let i=0;i<n;i++){const a=-C/2+1.9+i*(C-3.8)/n,c=a+(C-3.8)/n,y=x=>Math.abs(x)<R?cy+Math.sqrt(R*R-x*x):5.7;b.panel([[a,y(a),-.05],[c,y(c),-.05],[c,T(c),-.05],[a,T(a),-.05]],am,'paint')}
      for(const k of [-1,1])b.panel(k>0?[[C/2-1.9,HH,.02],[C/2,HH,.02],[C/2-1.9,T(C/2-1.9),.02]]:[[-C/2,HH,.02],[-C/2+1.9,HH,.02],[-C/2+1.9,T(C/2-1.9),.02]],am,'paint');
      abanico(b,0,cy,R,-.35,0x39434a,0x5f7f8c,'window');arcada(b,0,cy,R,.02,cl,{g:.6,sale:.5,n:20});b.box(0,5.9,-.2,2*R,.4,.5,cl,'paint');reloj(b,0,cy+1.8,-.1,1.7,minuto,'#f4f6f4');admin(b,0,HH+1.5,.02,.8,'#dcae5e','#1b6b4c');
      for(const k of [-1,1])b.beam([k*(C/2+.5),HH-.1,.2],[0,HH+3.25,.2],.5,.5,cl);b.at(0,0,-4.2,pi/2,()=>dosaguas(b,8.6,C,HH+.15,3.1,{col:0xdcc4a4,v:.35}));for(const k of [-1,1])b.box(k*(C/2-.3),(H1+HH)/2,-4.2,.6,HH-H1,7.6,pd,'paint')});
  });
  sitio(b,r,()=>techo(b,w,d,H1-.2));
}

// ---------- Lugo: dos plantas blancas y amarillas con recercado de piedra, teja y losa corrida de hormigón.
function lugo(base,b,layout,r,minuto){
  const {w,d}=r,bl=0xf3efe2,am=0xecd9a0,pd=0xb9a98c,gr=0xb3aea2,H1=4.6,H=8.9;
  calle(b,r,-1,()=>{
    cuerpo(b,0,0,d,w,(L,q)=>{const t=q==='d'||q==='i',n=t?3:13,B=L/n;
      planta(b,L,n,{alto:H1,o:1.35,base:.05,h:3.3,col:am,arco:true,cerco:bl,carp:0x4a3a30,vidrio:'glass',tono:0x7f9294});for(let i=0;i<=n;i++){const W=(i&&i<n?B-1.95:(B-1.95)/2),x=-L/2+i*B,c=i===0?x+W/2:i===n?x-W/2:x;b.box(c,.35,.05,W,.7,.14,gr,'paint')}
      b.box(0,(H1+H)/2,-.3,L,H-H1,.6,bl,'paint');for(let i=0;i<n;i++){const x=-L/2+(i+.5)*B,cen=!t&&i>4&&i<8;b.box(x,H1+2.1,.02,1.75,2.5,.1,pd,'paint');b.wall(x,H1+2.1,.085,1.2,2,0x3b4a4e,'window');b.box(x,H1+2.1,.1,.07,2,.05,0x4a3a30,'metal');if(cen){arcada(b,x,H1+3,.6,.05,pd,{g:.28,sale:.14,n:9});b.ball(x,H1+3.05,.07,1.15,1.1,.06,0x3b4a4e,'paint')}}
      for(const k of [-1,1])b.box(k*(L/2-.4),H/2,.06,.8,H,.2,pd,'paint');faja(b,L,H1,.28,.2,pd);cornisa(b,L,H-.1,bl,.5);
      if(q==='f'){b.box(0,H1-.1,1.1,19,.9,2.3,0xb7b1a2,'paint');letras(b,-1,H1-.08,2.27,2.9,.72,'LUGO','#a8a293','#ffffff');admin(b,2.2,H1-.08,2.27,.66,'#a8a293')}if(q==='t'){b.sign(-9,3.9,.14,2.6,.56,'Lugo',0,{bg:'#3c4244',fg:'#ffffff',fontSize:.8,weight:600});reloj(b,4,3.6,.45,.8,minuto)}});
    dosaguas(b,d,w,H+.35,2,{col:0xdcc4a4,v:.5,muro:bl});
  });
  sitio(b,r,()=>techo(b,w,d,H1-.2));
}

// ---------- Segovia: cuerpo central de cinco ejes a dos alturas y alas bajas, en ladrillo rojo y piedra.
function segovia(base,b,layout,r,minuto){
  const {w,d}=r,la=0xa84c36,LA=0xdd9c86,pd=0xe7dfcc,H1=5.4,H=10.4,C=21,A=(d-C)/2;
  const dos=(L,n,x0=0)=>{planta(b,L,n,{x0,alto:H1,o:1.5,base:.35,h:3.7,col:la,lad:LA,arco:true,cerco:pd,carp:0x3f5147,vidrio:'glass',tono:0x8fa6a8});b.box(x0,.4,.07,L,.8,.2,0xb5afa4,'paint');const B=L/n;for(let i=0;i<=n;i++)b.box(Math.max(x0-L/2+.25,Math.min(x0+L/2-.25,x0-L/2+i*B)),H1/2,.05,.5,H1,.14,pd,'paint')};
  calle(b,r,-1,()=>{
    for(const k of [-1,1]){cuerpo(b,k*(C/2+A/2),0,A,w-.8,(L,q)=>{if((q==='d'&&k<0)||(q==='i'&&k>0))return;dos(L,q==='f'||q==='t'?7:3);cornisa(b,L,H1,pd,.5)});
      const x=k*(C/2+A/2);b.at(0,0,0,0,()=>dosaguas(b,A,w-.8,H1+.5,1.9,{x,col:0xdcc4a4,v:.3,muro:la}))}
    cuerpo(b,0,.1,C,w+.4,(L,q)=>{const t=q==='d'||q==='i';if(!t){dos(L,5);planta(b,L,5,{y:H1,alto:H-H1,o:1.3,base:1,h:2.9,col:la,lad:LA,arco:true,cerco:pd,carp:0xe9e6de,vidrio:'window',tono:0x3e5257});const B=L/5;for(let i=0;i<=5;i++)b.box(Math.max(-L/2+.3,Math.min(L/2-.3,-L/2+i*B)),H/2,.07,.6,H,.18,pd,'paint')}
      else{b.box(0,(H1+H)/2,-.3,L,H-H1,.6,la,'paint');b.wall(0,(H1+H)/2,.012,L,H-H1,LA,'brick');for(const k of [-1,1])b.box(k*(L/2-.4),(H1+H)/2,.07,.8,H-H1,.18,pd,'paint')}
      faja(b,L,H1,.45,.3,pd);cornisa(b,L,H,pd,.8);if(q==='f'){letras(b,-.9,H1+.06,.4,4.6,.72,'SEGOVIA','#d3c9b2','#4b4f50');admin(b,2.8,H1+.06,.4,.62,'#d3c9b2')}if(q==='t')reloj(b,2.1,3.7,.5,.8,minuto)});
    tronco(b,0,.1,H+.5,C+1,w+1.4,C-8,.6,2.7,0xdcc4a4,'clay');
  });
  sitio(b,r,()=>techo(b,w-.8,d,H1-.25));
}

// ---------- Guadalajara: fachada salmón de dos plantas con balcones y cuerpo central blanco sobre vidrio.
function guadalajara(base,b,layout,r,minuto){
  const {w,d}=r,sa=0xe5a07e,bl=0xf1ede4,gr=0x9ba2a5,H1=4.2,H=7.9,C=15,A=(d-C)/2;
  const balcon=(x,W)=>{b.box(x,H1+.2,.45,W,.16,.9,bl,'paint');for(const y of [.35,.75,1.1])b.box(x,H1+y+.2,.86,W,.05,.05,0x4b5053,'metal');span(x-W/2,x+W/2,W/10,q=>b.box(q,H1+.75,.86,.05,1.1,.05,0x4b5053,'metal'))};
  calle(b,r,-1,()=>{
    for(const s of [1,-1])b.at(0,0,s*w/2,s>0?0:pi,()=>{
      if(s<0){const or=0xdda679;planta(b,d,14,{alto:H1,o:1.5,base:.05,h:3.3,col:or,arco:true,cerco:0x6a4634,carp:0xeeeae0,vidrio:'glass',tono:0x8fa6a8});const B=d/14;for(let i=0;i<=14;i++){const W=i&&i<14?B-2.1:(B-2.1)/2,x=-d/2+i*B,c=i===0?x+W/2:i===14?x-W/2:x;b.box(c,.65,.05,W,1.3,.12,gr,'paint')}b.box(0,(H1+H)/2,-.3,d,H-H1,.6,sa,'paint');for(let i=0;i<14;i++)b.wall(-d/2+(i+.5)*B,H1+1.8,.02,1.1,1.6,0x3e4d52,'window');b.sign(-11,3.8,.5,3.6,.56,'Guadalajara',0,{bg:'#3c4244',fg:'#ffffff',fontSize:.78,weight:600});reloj(b,4,3.5,.5,.8,minuto);return}
      for(const k of [-1,1]){const x=k*(C/2+A/2);planta(b,A,5,{x0:x,alto:H1,o:1.35,base:.05,h:2.9,col:sa,arco:true,cerco:bl,carp:0x3e4648,vidrio:'glass',tono:0x7f9294});const B=A/5;for(let i=0;i<=5;i++){const W=i&&i<5?B-1.95:(B-1.95)/2,q=x-A/2+i*B,c=i===0?q+W/2:i===5?q-W/2:q;b.box(c,.55,.05,W,1.1,.12,gr,'paint')}
        b.box(x,(H1+H)/2,-.3,A,H-H1,.6,sa,'paint');for(let i=0;i<5;i++){const q=x-A/2+(i+.5)*B;b.box(q,H1+1.6,.02,1.5,2.5,.08,bl,'paint');b.wall(q,H1+1.55,.07,1.1,2.3,0x3e4d52,'window')}balcon(x,A*.62);b.sign(x+B/2,H1+1.9,.05,2.1,.5,'ten fe',0,{bg:'#b8202c',fg:'#ffffff',fontSize:.8,weight:700})}
      b.at(0,0,.35,0,()=>{b.box(0,(H1-.4+H)/2,-.4,C,H-H1+.6,.8,bl,'paint');cortina(b,C-1.6,H1-.6,{z:-.3,m:1.6,t:2.6,tono:0x86a2a8,col:0xdfe2e0});for(const k of [-1,1])b.box(k*(C/2-.4),H1/2,-.3,.8,H1,.9,bl,'paint');for(const x of [-4.4,0,4.4]){b.wall(x,H1+1.6,.02,1.4,2.3,0x3e4d52,'window');b.box(x,H1+1.6,.03,.07,2.3,.05,0xe9e6de,'metal')}balcon(0,C-3);admin(b,0,H-.55,.05,.95,'#dedad0')});
    });
    for(const s of [-1,1])b.at(s*d/2,0,0,s*pi/2,()=>{b.box(0,H/2,-.3,w,H,.6,sa,'paint');b.box(0,.55,.05,w,1.1,.12,gr,'paint');for(const x of [-w/4,w/4])for(const y of [2.2,H1+1.7])b.wall(x,y,.02,1.1,1.7,0x3e4d52,'window')});
    b.box(0,H+.08,0,d+.8,.22,w+.8,bl,'paint');dosaguas(b,d,w,H+.35,1.9,{col:0xd2b898,v:.45,muro:sa});
  });
  sitio(b,r,()=>techo(b,w,d,H1-.25));
}

// ---------- Ciudad Real: bloque de piedra artificial de tres plantas abierto en V y gran mirador de acero y vidrio.
const PA=0xdcc8a6,PJ=0xbba682;
const franjas=(b,W,H,n,p,o={})=>{const h=H/p;b.box(o.x||0,H/2,-.3,W,H,.6,PA,'paint');for(let j=o.desde||0;j<p;j++)for(let i=0;i<n;i++){const x=(o.x||0)-W/2+(i+.5)*W/n;apunta(b,x-W/n*.27,x+W/n*.27,j*h+h*.28,j*h+h*.72)}juntas(b,W,H,1.1,.4,PJ,{x:o.x||0,z:.006});for(let j=o.desde||0;j<p;j++){b.box(o.x||0,j*h+h*.86,.05,W,.34,.16,0xe7d8ba,'paint');for(let i=0;i<n;i++){const x=(o.x||0)-W/2+(i+.5)*W/n;b.wall(x,j*h+h*.5,.03,W/n*.52,h*.42,0x2b3a44,'window');b.box(x,j*h+h*.27,.06,W/n*.58,.12,.2,0xe7d8ba,'paint')}}};
function ciudadReal(base,b,layout,r){
  const {w,d}=r,H=8.4,P=14.6;
  calle(b,r,-1,()=>{
    for(const s of [1,-1])b.at(0,0,s*w/2,s>0?0:pi,()=>{
      if(s<0)franjas(b,d,H,36,2);else{const a=10.4,c=24.8,L=d/2+a,R=d/2-c;franjas(b,L,H,21,2,{x:-d/2+L/2});franjas(b,R,H,11,2,{x:d/2-R/2});b.box((a+c)/2,(4.5+H)/2,-.3,c-a,H-4.5,.6,PA,'paint')}
      b.box(0,H+.1,.5,d+1,.4,1.8,0xe7d8ba,'paint')});
    for(const s of [-1,1])b.at(s*d/2,0,0,s*pi/2,()=>{franjas(b,w,H,5,2);b.box(0,H+.1,.5,w+1,.4,1.8,0xe7d8ba,'paint')});
    b.box(17.6,H+(P-H)/2,0,46,P-H,w-3,PA,'paint');b.box(17.6,P+.05,0,46.4,.3,w-2.6,0xb3a78f,'paint');b.box(0,H+.2,0,d-.4,.3,w-.4,0xb3a78f,'paint');
  });
  sitio(b,r,()=>techo(b,w,d,5.2));
}
function ciudadRealPlaza(base,b,layout,r){
  const {w,d}=r,P=14.6,ac=0x252c33,B=15;
  sitio(b,r,()=>b.at(0,0,0,-pi/2,()=>{
    const f=w/2,z0=-w/2;
    // Dos brazos macizos que se abren hacia la plaza, con el frente achaflanado.
    for(const k of [-1,1]){
      const ai=[k*(d/2+.2),f-7],af=[k*(d/2+4.6),f-.5],ae=[k*(d/2+B),f-4.5],at=[k*(d/2+B),z0-.4],ab=[k*(d/2+.2),z0-.4],P5=[ab,ai,af,ae,at];
      for(let i=0;i<4;i++){const p=P5[i],q=P5[i+1],L=Math.hypot(q[0]-p[0],q[1]-p[1]),m=[(p[0]+q[0])/2,(p[1]+q[1])/2],a=Math.atan2(k*(q[1]-p[1]),k*-(q[0]-p[0]))*1,nx=-(q[1]-p[1])/L*-k,nz=(q[0]-p[0])/L*-k*-1;
        b.at(m[0],0,m[1],Math.atan2(-k*(q[1]-p[1]),k*(q[0]-p[0])),()=>{if(i===0){if(L>1)franjas(b,L,P,5,3);}else if(i===1){b.box(0,P/2,-.3,L,P,.6,PA,'paint');for(const y of [2.4,7.2,11.6])apunta(b,-L*.38,L*.38,y-1.4,y+1.4);juntas(b,L,P,1.1,.4,PJ,{z:.006});for(const y of [2.4,7.2,11.6])b.wall(0,y,.03,L*.74,2.7,0x24323c,'window');for(const y of [4.5,9.4,13.9])b.box(0,y,.05,L,.34,.16,0xe7d8ba,'paint')}else franjas(b,L,P,i===2?4:6,3);if(i===2)admin(b,0,P+.85,-.1,1.5,'#cdb892')})}
      const T=P5.map(p=>[p[0],P+.02,p[1]]);const o=k>0?T:T.slice().reverse();b.panel([o[0],o[1],o[2],o[3]].reverse(),0xb3a78f,'paint');b.panel([o[0],o[3],o[4]].reverse(),0xb3a78f,'paint');b.panel([o[0],o[1],o[2],o[3]],0xb3a78f,'paint');b.panel([o[0],o[3],o[4]],0xb3a78f,'paint');
    }
    // Fondo acristalado y cuerpo de ventanas corridas sobre la entrada.
    b.at(0,0,f-7.4,0,()=>{cortina(b,d+.6,4.6,{m:1.8,t:3,tono:0x6f8a94,col:ac});b.box(0,5.1,-.1,d+.6,1,.7,PA,'paint');b.wall(0,7,0,d+.4,2.8,0x24323c,'window');b.box(0,9,-.1,d+.6,1.2,.7,PA,'paint');b.wall(0,11.2,0,d+.4,3.2,0x24323c,'window');for(let i=-4;i<=4;i++)b.box(i*1.7,9.2,.05,.1,7.4,.1,ac,'metal');b.box(0,13.7,-.1,d+.6,1.8,.7,PA,'paint')});
    for(const k of [-1,1])b.column(k*5.7,7.4,f+.4,.55,14.8,0xcdb48c,'paint');
    b.box(0,5.55,f-3.2,d-2,.4,8.2,0xb98f5c,'paint');b.box(0,5.95,f+.95,11,.16,.3,0x3a4043,'metal');letras(b,-1.2,6.45,f+1.02,7.2,.95,'CIUDAD REAL','#5e6568','#ffffff');admin(b,4.3,6.45,f+1.02,.8,'#5e6568','#4fd09b');
    // Mirador de barras: prisma a dos aguas que cae hacia el interior.
    const N=[[-6.4,12.2],[-6.4,16],[0,19.6],[6.4,16],[6.4,12.2]],z1=f+4.6,z2=f-6.4,at=(q,t)=>[q[0]*(1-.12*t),q[1]-t*(q[1]>12.5?1.2:-.6),z1+(z2-z1)*t];
    for(let j=0;j<4;j++){b.panel([at(N[j],0),at(N[j],1),at(N[j+1],1),at(N[j+1],0)],0x5f8494,'glass');b.panel([at(N[j],0),at(N[j+1],0),at(N[j+1],1),at(N[j],1)],0x5f8494,'glass');for(let i=0;i<5;i++){const t=i/5,u=(i+1)/5;b.beam(at(N[j],t),at(N[j],u),.16,.16,ac);b.beam(at(N[j+1],t),at(N[j+1],u),.16,.16,ac);b.beam(at(N[j],t),at(N[j+1],t),.13,.13,ac);b.beam(i%2?at(N[j],t):at(N[j+1],t),i%2?at(N[j+1],u):at(N[j],u),.1,.1,ac)}b.beam(at(N[j],1),at(N[j+1],1),.13,.13,ac)}
    for(let i=-3;i<=3;i++){const x=i*1.8,y=x0=>16+(1-Math.abs(x0)/6.4)*3.6;b.beam([x,12.2,z1],[x,y(x),z1],.11,.11,ac);if(i<3)b.beam([x,i%2?12.2:y(x),z1],[x+1.8,i%2?y(x+1.8):12.2,z1],.09,.09,ac)}b.beam([-6.4,12.2,z1],[6.4,12.2,z1],.18,.18,ac);b.beam([-6.4,14.2,z1],[6.4,14.2,z1],.11,.11,ac);b.beam([-6.4,16,z1],[6.4,16,z1],.11,.11,ac);
    for(const k of [-1,1])b.beam([k*6.4,14.6,f-1],[k*(d/2+6),13.6,f-4],.3,.5,0xcdb48c);
    // Pérgola verde del aparcamiento.
    b.box(0,3.65,f+12,44,.4,3.4,0x565d60,'metal');b.box(0,3.4,f+12,43,.12,3,0xb98f5c,'paint');let i=0;span(-21,21,1.75,x=>{const c=[0x2f8a4e,0x9fbf3a,0x3a4043,0x56a845][i++%4];if(Math.abs(x)>3.2)for(const z of [-1.5,1.5])b.box(x,1.7,f+12+z,.26,3.4,.34,c,'metal',0,0,i%3?0:.07)});
  }));
  sitio(b,r,()=>b.box(1.5,5.1,0,w-5,.16,d-.6,0xeee9dd,'paint'));
}

// ---------- Cuenca-Fernando Zóbel: caja larguísima de lamas de acero corten volada sobre vidrio y un muro de piedra clara.
const CO=0x7c5140,lamas=(b,W,y0,h,z=0)=>{
  b.wall(0,y0+h/2,z-.55,W,h,0x2a1c18,'paint');for(const y of [y0+.25,y0+h-.25])b.box(0,y,z-.25,W,.5,.7,CO,'metal');
  const n=Math.round(W/.95);let s=7;const a=()=>(s=(s*73+41)%997)/997-.5;for(let i=0;i<n;i++){const x=-W/2+(i+.5)*W/n,p=x+a()*1.1,q=x+a()*1.1,m=x+a()*1.5,c=i%3?CO:0x8c6350;for(const [u,v,y1,y2] of [[p,m,y0+.4,y0+h*.5],[m,q,y0+h*.5,y0+h-.4]])b.beam([Math.max(-W/2+.2,Math.min(W/2-.2,u)),y1,z-.08-(i%2)*.1],[Math.max(-W/2+.2,Math.min(W/2-.2,v)),y2,z-.08-(i%2)*.1],.52,.05,c,'metal')}};
const BAJO=4.4,ALTO=6.2;
function cuencaCaja(b,x,z,W,D,tapas){for(const [X,Z,g,L,si] of [[x,z+D/2,0,W,1],[x,z-D/2,pi,W,1],[x+W/2,z,pi/2,D,tapas[1]],[x-W/2,z,-pi/2,D,tapas[0]]])if(si)b.at(X,0,Z,g,()=>lamas(b,L,BAJO,ALTO));b.box(x,BAJO+ALTO+.05,z,W,.25,D,0x6d4a3c,'metal');b.box(x,BAJO-.05,z,W-.2,.2,D-.2,0x4a3a34,'paint')}
function cuenca(base,b,layout,r){
  const {w,d}=r,D=18.5,zc=10.9,pd=0xece5d6,ju=0xcabfa9,V=6.6;
  sitio(b,r,()=>{
    cuencaCaja(b,2.5,zc,w+5,D,[0,1]);
    b.at(39,0,zc,pi/2,()=>admin(b,-4.6,BAJO+3.9,.16,2,'#6f3a28','#22b07a'));
    b.at(0,0,d/2-1.6,0,()=>{cortina(b,w-2,BAJO-.15,{x:-1,m:2.4,t:2.8,tono:0x8fb0b8,col:0x3b4245});for(let i=0;i<9;i++)b.column(-w/2+4+i*8,BAJO/2,1.5,.32,BAJO,0xd9d6cd,'paint')});
    // Cuerpo bajo de piedra por detrás.
    const zb=-d/2,Dp=d-D-1;for(const [X,Z,g,L] of [[0,zb,pi,w],[w/2,zb+Dp/2,pi/2,Dp],[-w/2,zb+Dp/2,-pi/2,Dp]])b.at(X,0,Z,g,()=>{b.box(0,V/2,-.3,L,V,.6,pd,'paint');juntas(b,L,V,3.2,.66,ju);if(L===w)for(let i=0;i<9;i++)b.wall(-w/2+(i+.5)*w/9,3.4,.03,3.4,1.6,0x2f4048,'window')});
    b.box(0,V+.05,zb+Dp/2+.5,w,.3,Dp+1,0xcfc8b9,'paint');b.at(w/2,0,zb+Dp+2.5,pi/2,()=>cortina(b,7,BAJO,{m:1.8,t:2.8}));
    b.box(0,BAJO-.2,0,w-.8,.1,d-.8,0xeae4d8,'paint');for(let i=0;i<8;i++)for(const z of [-9,3,11])b.box(-w/2+(i+.5)*w/8,BAJO-.28,z,2.2,.07,.34,0xfff0d4,'light');
  });
}
function cuencaPaso(base,b,layout,r){
  const {w,d}=r;sitio(b,r,()=>{cuencaCaja(b,0,0,w+4.5,d,[1,0]);for(const s of [-1,1])testero(b,r,s,()=>cortina(b,w,BAJO-.15,{m:2.4,t:2.8,tono:0x8fb0b8,col:0x3b4245}));lado(b,r,-1,()=>cortina(b,d,BAJO-.15,{m:2.4,t:2.8,tono:0x8fb0b8}));for(let i=0;i<8;i++)b.box(-w/2+(i+.5)*w/8,BAJO-.2,0,.34,.08,d-4,0xfff0d4,'light')})
}
function cuencaMuro(base,b,layout,r){
  const {w,d}=r,pd=0xefe8d9,ju=0xcabfa9,h=u=>4.6+2*u;
  sitio(b,r,()=>{
    lado(b,r,1,()=>{b.panel([[-d/2,0,0],[d/2,0,0],[d/2,h(0),0],[-d/2,h(1),0]],pd,'paint');for(let y=.66;y<6.4;y+=.66){const L=Math.min(d,(h(1)-y)/2*d);b.box(-d/2+L/2,y,.01,L,.03,.02,ju,'paint')}span(-d/2+3,d/2-3,3.2,x=>{const H=h(.5-x/d);b.box(x,H/2,.01,.03,H,.02,ju,'paint')});letras(b,-d*.12,4,.06,19,1.25,'CUENCA FERNANDO ZÓBEL','#d9cfba','#5d6366');admin(b,d*.15,4,.06,1.3,'#d9cfba')});
    lado(b,r,-1,()=>{b.panel([[-d/2,0,0],[d/2,0,0],[d/2,h(1),0],[-d/2,h(0),0]],pd,'paint');for(let i=0;i<6;i++)b.wall(-d/2+(i+.5)*d/6,2.4,.03,5,1.6,0x2f4048,'window')});
    for(const s of [-1,1])testero(b,r,s,()=>{const H=h(s>0?1:0);b.box(0,H/2,-.1,w,H,.2,pd,'paint')});b.panel([[-w/2,h(1),d/2],[w/2,h(1),d/2],[w/2,h(0),-d/2],[-w/2,h(0),-d/2]],0xcfc8b9,'paint');b.box(0,4.3,0,w-.6,.1,d-.6,0xeae4d8,'paint');
  });
}
function cuencaEntrada(base,b,layout,r){const {w,d}=r;sitio(b,r,()=>{for(const s of [-1,1]){testero(b,r,s,()=>cortina(b,w,BAJO-.3,{m:2,t:2.8}));}lado(b,r,1,()=>cortina(b,d,BAJO-.3,{m:2,t:2.8}));b.box(0,BAJO-.2,0,w,.2,d,0x4a3a34,'paint')})}

export const NOROESTE={
  '23004':{'Vestíbulo':pontevedra},
  '20309':{'Edificio de viajeros':lugo},
  '12100':{'Edificio de viajeros':segovia},
  '70200':{'Vestíbulo':guadalajara},
  '37200':{'Vestíbulo':ciudadReal,'Acceso desde la plaza':ciudadRealPlaza},
  '03208':{'Vestíbulo de Fernando Zóbel':cuenca,'Distribuidor de andenes':cuencaPaso,'Ala lateral':cuencaMuro,'Entrada lateral':cuencaEntrada}
};
