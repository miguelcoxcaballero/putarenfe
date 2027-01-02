// Cuarta serie de edificios propios, según fotografías: Ponferrada, Avilés, Linares-Baeza, Talavera, Plasencia,
// La Encina, Requena, León (vía métrica), Lorca-Sutullena y los cuerpos laterales de otras estaciones.
import {span} from './geometry.js';
import {balaustrada,columna,marquesina,planta,faja,cornisa,tronco,reloj,techo,lado,testero,sitio,pi,admin,letras,ladrillo,dosaguas,arcada,ventanaArco} from './fachadas-piezas.js';

// Lado de la calle: el que no mira a las vías de su planta.
const calleDe=(layout,r)=>{const v=layout.byId.get(r.level).tracks,m=v.reduce((a,t)=>a+t.x,0)/(v.length||1);return r.x>=m?1:-1};
// Cubierta a cuatro aguas con su alero y el sofito claro.
function faldones(b,z,w,d,y,h,col,mat='clay',v=.6){
  const l=Math.max(.3,d-w),a=Math.max(.3,w-d);
  tronco(b,0,z,y+.1,w+2*v,d+2*v,a,l,h,col,mat);b.box(0,y,z,w+2*v,.16,d+2*v,0xe9e3d4,'paint');b.box(0,y+.1,z,w+2*v+.1,.12,d+2*v+.1,0x8b8478,'metal');
}
// Edificio de cuerpos en fila. Cada cuerpo ocupa de a hasta c a lo largo y tiene una o dos plantas.
export function casa(base,b,layout,r,o){
  const {w,d}=r,K=calleDe(layout,r),H1=o.H1||4.8,H2=o.H2||3.9,cu=(o.cuerpos||[[-d/2,d/2,2]]).map(([a,c,p,x])=>({a,c,p,L:c-a,z:(a+c)/2,...x}));
  const lad=o.lad?{lad:o.lad}:{},col=o.col,cer=o.cerco,luz=o.luz??true;
  const baja=(L,n,x)=>{planta(b,L,n,{x0:x,alto:H1,o:o.o||1.5,base:0,h:o.h||3.1,col,cerco:cer,arco:o.arco!==false,carp:o.carp??0x4a4f50,vidrio:'glass',tono:0xa9bfc0,...lad});b.box(x,(o.zh||.9)/2,.05,L,o.zh||.9,.14,o.zoc||0xb5ab9a,'paint')};
  const alta=(L,n,x)=>planta(b,L,n,{x0:x,y:H1+.1,alto:H2,o:o.o2||o.o||1.3,base:.8,h:o.h2||2,col,cerco:cer,arco:!!o.arco2,carp:o.carp??0x4a4f50,...lad});
  const esquinas=(L,x,alto)=>{if(o.cadena)for(const s of [-1,1])for(let y=.3,i=0;y<alto;y+=.56,i++)b.box(x+s*(L/2-(i%2?.3:.42)),y,.05,i%2?.6:.84,.5,.16,o.cadena,'paint')};
  sitio(b,r,()=>{
    for(const s of [-1,1])lado(b,r,s,()=>{
      for(const q of cu){const x=-s*q.z,n=Math.max(1,Math.round(q.L/(q.B||o.B||3.8)));
        baja(q.L,n,x);faja(b,q.L,H1,o.fa||.3,.26,cer,x);if(q.p>1){alta(q.L,n,x);cornisa(b,q.L,H1+H2+.1,cer,.4,x)}esquinas(q.L,x,q.p>1?H1+H2:H1);
        b.at(x,0,0,0,()=>o.cara?.(q,s===K,H1,H2));
      }
      o.lado?.(s===K,s);
    });
    for(const s of [-1,1])testero(b,r,s,()=>{const q=s>0?cu.at(-1):cu[0],n=Math.max(1,Math.round(w/(o.B||3.8)));baja(w,n,0);faja(b,w,H1,o.fa||.3,.26,cer);if(q.p>1){alta(w,n,0);cornisa(b,w,H1+H2+.1,cer,.4)}esquinas(w,0,q.p>1?H1+H2:H1);o.testero?.(s,q,H1,H2)});
    // Costados altos de los cuerpos de dos plantas sobre sus vecinos bajos.
    cu.forEach((q,i)=>{if(q.p>1)for(const s of [-1,1]){const v=cu[i+s];if(v&&v.p<2)b.at(0,0,q.z+s*q.L/2,s>0?0:pi,()=>{const n=Math.max(1,Math.round(w/(o.B||3.8)));alta(w,n,0);cornisa(b,w,H1+H2+.1,cer,.4)})}
      const y=q.p>1?H1+H2+.15:H1+.15,t=q.tejado||o.tejado||'faldones',tc=o.teja??0xb4573a,mat=o.tmat||'clay';
      if(t==='faldones')faldones(b,q.z,w,q.L,y,q.th||Math.min(w,q.L)*.24,tc,mat,o.v);
      else if(t==='dosaguas')b.at(0,0,q.z,pi/2,()=>dosaguas(b,q.L,w,y,w*.24,{col:tc,mat,muro:o.lad?o.lad:col,mm:o.lad?'brick':'paint',v:.5}));
      else{b.box(0,y,q.z,w-.3,.2,q.L-.3,0x8d8c88,'paint');b.at(0,0,q.z,0,()=>{for(const s of [-1,1]){b.box(s*(w/2-.1),y+.6,0,.35,1.1,q.L,col,'paint');b.box(0,y+.6,s*(q.L/2-.1),w,1.1,.35,col,'paint');b.box(s*(w/2-.1),y+1.2,0,.6,.18,q.L+.3,cer,'paint');b.box(0,y+1.2,s*(q.L/2-.1),w+.3,.18,.6,cer,'paint')}})}
    });
    techo(b,w,d,H1-.25,o.techo||0xf1ede2,Math.min(6.5,Math.max(4,d/Math.max(1,Math.round(d/6)))));
    o.remate?.(H1,H2,cu,K);
  });
}
const tercio=(d,C,z=0)=>[[-d/2,z-C/2,1],[z-C/2,z+C/2,2],[z+C/2,d/2,1]];
// Marquesina de andén sobre columnas de hierro.
const portico=(b,L,y,v,col,x=0,paso=5.5)=>{b.box(x,y+.15,v/2,L,.16,v,col,'metal');b.box(x,y-.02,v-.1,L,.42,.12,col,'metal');span(x-L/2+.8,x+L/2-.8,paso,q=>{b.beam([q,y-.1,.1],[q,y-.1,v-.1],.1,.16,col);b.beam([q,y-1,.1],[q,y-.15,1.2],.07,.09,col)})};
const pinaculo=(b,x,y,z,h,col)=>{b.box(x,y+.25,z,.62,.5,.62,col,'paint');for(let i=0;i<4;i++)b.box(x,y+.5+h*(i+.5)/4,z,.46-.1*i,h/4,.46-.1*i,col,'paint');b.ball(x,y+.6+h,z,.24,.24,.24,col,'paint','ball')};

// ---------- Ponferrada: crema y oliva, porche de pilares de granito con balcón, reloj en frontón y torreones.
function ponferrada(base,b,layout,r,minuto){
  const d=r.d,C=34,T=11,cr=0xe9e2c6,ol=0xcfc68b,gr=0xc4ab86;
  casa(base,b,layout,r,{col:cr,cerco:ol,zoc:gr,zh:1.4,arco:false,o:1.5,h:3,o2:1.5,h2:1.7,B:4.1,teja:0x8a6a52,cuerpos:[[-d/2,-C/2-T,1],[-C/2-T,-C/2,2],[-C/2,C/2,2],[C/2,C/2+T,2],[C/2+T,d/2,1]],
    cara(q,calle,H1,H2){
      if(Math.abs(q.z)>1){if(q.p>1)for(const k of [-1,1])b.box(k*(q.L/2-.35),(H1+H2)/2,.1,.7,H1+H2,.24,ol,'paint');return}
      b.box(0,H1+.45,.06,q.L,.6,.2,gr,'paint');
      if(!calle){portico(b,q.L+2*T,H1-.15,4.2,0xd9dcdc);return}
      const v=3.4;b.box(0,H1-.05,v/2,q.L,.5,v,ol,'paint');b.box(0,H1-.32,v/2,q.L-.4,.06,v-.4,0xf0ead6,'paint');
      for(let i=0;i<=6;i++){const x=-q.L/2+.6+i*(q.L-1.2)/6;tronco(b,x,v-.5,0,.95,.95,.72,.72,H1-.7,gr);b.box(x,H1-.55,v-.5,1.1,.36,1.1,gr,'paint');b.ball(x,H1+.95,v-.4,.68,.68,.68,gr,'paint','ball');b.box(x,H1+.4,v-.4,.5,.5,.5,gr,'paint')}
      b.box(0,H1+1.15,v-.3,q.L,.06,.06,0x6b5a3c,'metal');span(-q.L/2,q.L/2,.28,x=>b.box(x,H1+.68,v-.3,.035,.95,.035,0x6b5a3c,'metal'));
      letras(b,0,H1+.02,v+.04,7.4,.62,'PONFERRADA','#cfc68b','#5b5d52');admin(b,5.9,H1,v+.04,.62,'#cfc68b');
      const y=H1+H2+.2;b.at(0,y,.25,0,()=>{b.box(0,.5,0,5.6,1.1,.6,ol,'paint');for(let i=0;i<12;i++){const a=(i+.5)/12*pi;b.box(Math.cos(a)*1.25,1+Math.sin(a)*.95,0,1.5,.9,.58,ol,'paint',0,0,a+pi/2)}arcada(b,0,1,2.1,.1,0xdfd8ae,{g:.3,sale:.8,n:14});reloj(b,0,1.25,.42,1.7,minuto)});
      for(const x of [-7,7])pinaculo(b,x,y-.1,0,1.5,gr);
    },
    remate(H1,H2,cu){for(const q of cu)if(q.p>1&&q.z)for(const s of [-1,1])for(const t of [-1,1])pinaculo(b,s*(r.w/2-.4),H1+H2+.2,q.z+t*(q.L/2-.5),1.3,gr)}});
}
// Cuerpo sencillo con la paleta de su edificio principal.
const cuerpo=o=>(base,b,layout,r,minuto)=>casa(base,b,layout,r,{...o,cuerpos:o.reparte?.(r)||[[-r.d/2,r.d/2,o.p||2]],H1:o.H1||(o.p===1?Math.min(r.h-.6,5.2):Math.min(5,r.h*.52)),H2:o.H2||Math.min(4,r.h*.4)});

// ---------- Avilés: granito dorado y entrepaños blancos, ático con frontón curvo, alas con óculos y pizarra.
function aviles(base,b,layout,r,minuto){
  const d=r.d,C=19,pi1=0xb89b6d,bl=0xf3efe2;
  casa(base,b,layout,r,{col:bl,cerco:pi1,zoc:0xa58a61,zh:1.1,o:1.7,h:3.4,o2:1.7,h2:2.3,H1:5.3,H2:4.5,B:4.4,fa:.5,teja:0x4d545c,tmat:'paint',cuerpos:[[-d/2,-C/2,1],[-C/2,C/2,2,{tejado:'peto',B:6.2}],[C/2,d/2,1]],
    cara(q,calle,H1,H2){
      const n=Math.round(q.L/(q.B||4.4)),B=q.L/n,H=q.p>1?H1+H2:H1;
      for(let i=0;i<=n;i++)for(const k of i===0||i===n?[0]:[-.9,.9]){b.box(-q.L/2+i*B+k+(i===0?.45:i===n?-.45:0),H/2,.1,.8,H,.3,pi1,'paint')}
      if(q.p<2)return;
      for(let y=.6;y<H1-.4;y+=.6)b.box(0,y,.12,q.L,.05,.3,0x8f7650,'paint');
      b.box(0,H1+.45,.14,q.L,.5,.34,pi1,'paint');
      if(calle){b.at(0,H+1.3,.1,0,()=>{b.box(0,.35,0,5.2,.9,.7,pi1,'paint');for(let i=0;i<10;i++){const a=(i+.5)/10*pi;b.box(Math.cos(a)*1.1,.8+Math.sin(a)*.7,0,1.2,.75,.6,pi1,'paint',0,0,a+pi/2)}arcada(b,0,.8,1.8,.1,0x9c8058,{g:.28,sale:.8,n:12});b.ball(0,1.2,.4,.9,1.1,.3,0xa58a61,'paint')});
        letras(b,0,H1+.45,.33,4.4,.58,'AVILÉS','#b89b6d','#f4f2ea');admin(b,5.6,H1+.45,.33,.58,'#b89b6d','#f4f2ea')}
      for(const k of [-1,-.33,.33,1])b.box(k*(q.L/2-.5),H+1.75,.0,1,.9,.8,pi1,'paint');
    },
    lado(calle){if(!calle)portico(b,d*.8,4.9,4.4,0x3c444b)},
    remate(H1,H2){for(const s of [-1,1])for(const z of [-1,1])b.at(s*(r.w/2-1.4),H1+1.5,z*(C/2+2.2),s*pi/2,()=>{arcada(b,0,0,.75,0,pi1,{g:.35,sale:.6,n:10});b.at(0,0,0,0,()=>arcada(b,0,0,-.75,0,pi1,{g:-.35,sale:.6,n:10}));b.ball(0,0,-.1,1.4,1.4,.2,0x39464d,'window','ball')})}});
}
// ---------- Linares-Baeza: blanco con soportal de arcos, tejadillo de teja y ventanas con recerco ocre.
function linares(base,b,layout,r){
  const d=r.d,C=38,bl=0xf6efdd,oc=0xd8c08a;
  casa(base,b,layout,r,{col:bl,cerco:oc,zoc:0xb9b2a6,arco:false,o:1.5,h:2.9,o2:1.2,h2:1.5,H1:5,H2:3.9,B:4.7,teja:0xbd7a52,v:.45,cuerpos:tercio(d,C),
    cara(q,calle,H1,H2){
      if(q.p<2)return;
      if(!calle){portico(b,q.L,H1-.1,4.4,0xe4e4df);return}
      const v=3.2,n=7,B=q.L/n;for(let i=0;i<n;i++)b.at(-q.L/2+(i+.5)*B,0,v,0,()=>{const R=1.75,y=1.75,W=B,top=H1-.5;for(const k of [-1,1])b.box(k*(R+W/2)/2,top/2,-.25,W/2-R,top,.5,bl,'paint');
        for(let j=0;j<12;j++){const t=-1+j/6,u=t+1/6,f=p=>y+R*Math.sqrt(Math.max(0,1-p*p));b.panel([[t*R,f(t),0],[u*R,f(u),0],[u*R,top,0],[t*R,top,0]],bl,'paint');b.panel([[u*R,f(u),-.5],[t*R,f(t),-.5],[t*R,top,-.5],[u*R,top,-.5]],bl,'paint');b.panel([[t*R,f(t),-.5],[u*R,f(u),-.5],[u*R,f(u),0],[t*R,f(t),0]],bl,'paint')}
        for(const k of [-1,1])b.box(k*(R+W/2)/2,.45,-.2,W/2-R,.9,.66,0xb9b2a6,'paint')});
      b.panel([[-q.L/2-.3,H1-.55,v+.5],[q.L/2+.3,H1-.55,v+.5],[q.L/2+.3,H1+.55,0],[-q.L/2-.3,H1+.55,0]],0xbd7a52,'clay');b.box(0,H1-.62,v/2,q.L,.1,v,bl,'paint');
      letras(b,-1,H1-1,v+.03,8.6,.62,'LINARES-BAEZA','#f6efdd','#54585a');admin(b,5.4,H1-1,v+.03,.62,'#f6efdd');admin(b,-9.4,H1+2.4,.07,1,'#f6efdd','#1f5c50');
    }});
}
// ---------- Talavera: ladrillo y granito, frontón con azulejos azules y torreones en las esquinas.
function talavera(base,b,layout,r,minuto){
  const d=r.d,C=18,gr=0xb7b3a8,la=0xd58a6c;
  const azulejo=(x,y,w,h,z=.14)=>{b.box(x,y,z,w,h,.06,0xe7ecf1,'paint');for(let i=0;i<Math.max(2,Math.round(w*h*3));i++){const u=Math.sin(i*12.9)*.5,v=Math.sin(i*78.2+1)*.5;b.box(x+u*w*.86,y+v*h*.86,z+.035,.16,.16,.02,i%3?0x3d6fb3:0x7fa3d1,'paint',0,0,i)}};
  casa(base,b,layout,r,{col:0xb4553f,lad:la,cerco:gr,zoc:gr,zh:1.2,o:1.9,h:3.6,o2:1.1,h2:2.3,arco2:true,H1:5.2,H2:4.6,B:4.6,teja:0xb9603f,carp:0x3b3d40,cuerpos:[[-d/2,-C/2,1,{B:3.6}],[-C/2,C/2,2,{tejado:'peto'}],[C/2,d/2,1,{B:3.6}]],
    cara(q,calle,H1,H2){
      if(q.p<2)return;const H=H1+H2;
      for(const k of [-1,1]){b.box(k*(q.L/2-1.05),H/2,.12,2.1,H+1.3,.34,gr,'paint');for(let y=.7;y<H1;y+=.7)b.box(k*(q.L/2-1.05),y,.3,2.1,.05,.04,0x8f8b80,'paint');azulejo(k*(q.L/2-1.05),H1+2.1,1.1,3,.32);b.box(k*(q.L/2-1.05),H+.1,.3,.8,.7,.06,0x9c4634,'paint')}
      b.box(0,H1+H2-.4,.08,q.L-4,1,.2,gr,'paint');for(const x of [-4.4,-1.6,1.6,4.4])azulejo(x,H-.4,2.2,.62,.2);
      if(calle){b.at(0,H+1.2,.06,0,()=>{b.panel([[-q.L/2+1.6,0,.12],[q.L/2-1.6,0,.12],[0,2.1,.12]],la,'brick');b.beam([-q.L/2+1.4,.05,.2],[0,2.2,.2],.5,.34,gr,'paint');b.beam([q.L/2-1.4,.05,.2],[0,2.2,.2],.5,.34,gr,'paint');for(const k of [-1,1])azulejo(k*2.4,.62,2.4,.7,.2);b.box(0,2.1,.1,2.4,1.9,.6,gr,'paint');arcada(b,0,2.6,1,.1,gr,{g:.35,sale:.9,n:10});b.ball(0,2.4,.45,.9,1.3,.25,0xd8d4c8,'paint')});
        letras(b,0,H1+.05,.62,7,.6,'TALAVERA DE LA REINA','#33383b','#ffffff',true)}
      else{b.box(0,H1+.1,.24,3.7,1.1,.1,0xf1f3f4,'paint');letras(b,0,H1+.34,.31,3.3,.42,'TALAVERA','#f1f3f4','#27343f',true);letras(b,0,H1-.14,.31,3.3,.36,'DE LA REINA','#f1f3f4','#27343f',true);reloj(b,4.7,3.4,.5,.95,minuto)}
    }});
}
// ---------- Plasencia: blanco con cadenas de piedra tostada, hastiales con óculo y marquesina gris.
function plasencia(base,b,layout,r){
  const d=r.d,C=14,pi1=0xb48f63;
  casa(base,b,layout,r,{col:0xf6f4ee,cerco:pi1,cadena:pi1,zoc:0xa9865c,zh:.7,o:1.5,h:3,o2:1.4,h2:2.2,arco2:true,H1:4.7,H2:4.1,B:4.4,teja:0xb7593b,tejado:'dosaguas',cuerpos:tercio(d,C),
    cara(q,calle,H1){if(q.p<2)return;if(calle){letras(b,0,H1+.02,.62,5,.5,'PLASENCIA','#39434a','#ffffff',true)}},
    lado(calle){if(!calle)portico(b,d*.92,4.1,4.6,0x6d757b)},
    testero(s,q,H1){b.at(0,H1+1.1,.1,0,()=>{arcada(b,0,0,.42,0,pi1,{g:.22,sale:.2,n:10});b.at(0,0,0,0,()=>arcada(b,0,0,-.42,0,pi1,{g:-.22,sale:.2,n:10}));b.ball(0,0,0,.84,.84,.1,0x2f3a40,'window','ball')});b.box(0,H1-.9,.08,2.6,.8,.08,0x31584d,'paint');letras(b,0,H1-.9,.14,2.3,.56,'PLASENCIA','#f4f2ea','#31584d',true)}});
}
// ---------- La Encina: crema verdosa con recercos grises, un torreón en cada extremo y marquesina verde.
function encina(base,b,layout,r,minuto){
  const d=r.d,T=11,ve=0x2f6b4f,gr=0x6b6f66;
  casa(base,b,layout,r,{col:0xe6e6cd,cerco:gr,cadena:gr,zoc:gr,zh:1,o:1.3,h:2.9,o2:1.3,h2:2.1,arco2:true,H1:4.6,H2:3.8,B:3.6,carp:0x9c2f2c,teja:0xcf8159,tejado:'dosaguas',cuerpos:[[-d/2,-d/2+T,2],[-d/2+T,d/2-T,1],[d/2-T,d/2,2]],
    lado(calle){if(!calle){portico(b,d*.86,4.3,5,ve);b.box(0,3.75,.07,3.6,.8,.08,0xf4f2ea,'paint');letras(b,0,3.75,.13,3.2,.56,'LA ENCINA','#f4f2ea','#2f4479',true);reloj(b,4.4,3.3,.5,.9,minuto)}},
    testero(s,q,H1){b.box(0,H1+.25,.3,3.9,.95,.08,0xf4f2ea,'paint');letras(b,0,H1+.25,.36,3.5,.66,'LA ENCINA','#f4f2ea','#2f4479',true);admin(b,-3.6,H1+.3,.3,.5,'#f4f2ea','#17795a',true)}});
}
// ---------- Requena: nave baja amarilla con arcos de medio punto y tejado a cuatro aguas.
const requena=(base,b,layout,r)=>casa(base,b,layout,r,{col:0xedd29b,cerco:0xf3e6c6,zoc:0xc9a878,zh:.8,o:1.7,h:3.4,H1:5.6,B:4,teja:0x9a6c4f,cuerpos:[[-r.d/2,r.d/2,1]],
  lado(calle){if(calle){b.box(0,4.72,.16,5.4,.74,.1,0xc8202f,'paint');letras(b,0,4.72,.23,4.2,.54,'REQUENA','#c8202f','#ffffff',true)}else portico(b,r.d*.8,4.3,4,0x59636a)}});
// ---------- León, vía métrica: crema con zócalo gris, aleros muy volados y rótulo cerámico.
function leonMetrica(base,b,layout,r,minuto){
  const d=r.d,C=21,ma=0x4b3426;
  casa(base,b,layout,r,{col:0xefe8d6,cerco:0xd9cfb9,zoc:0xa9a59c,zh:1.2,o:1.4,h:3,o2:1.2,h2:1.9,arco2:true,H1:4.7,H2:3.8,B:3.7,carp:ma,teja:0x8a5b43,v:1.3,cuerpos:tercio(d,C),
    lado(calle,s){
      const L=calle?11:d*.9,v=calle?3.4:3.9;b.panel([[-L/2,3.55,v],[L/2,3.55,v],[L/2,4.5,0],[-L/2,4.5,0]],0x8a5b43,'clay');b.panel([[L/2,3.45,v],[-L/2,3.45,v],[-L/2,4.4,0],[L/2,4.4,0]],ma,'paint');
      if(calle)for(const x of [-4.8,-1.7,1.7,4.8]){b.box(x,.5,v-.3,.6,1,.6,0xa9a59c,'paint');b.box(x,2.2,v-.3,.2,2.5,.2,ma,'paint')}else span(-L/2+1,L/2-1,5.2,x=>{b.beam([x,2.7,.1],[x,3.6,v*.62],.12,.14,ma);b.beam([x,3.5,.1],[x,3.5,v-.2],.1,.14,ma)});
      if(!calle)reloj(b,6,3.3,.55,.85,minuto);
    },
    testero(s,q,H1){b.box(0,H1-1,.12,2.7,1,.08,0x2c7a86,'paint');letras(b,0,H1-1,.18,2.3,.7,'LEÓN','#e6c437','#23363c',true)},
    remate(H1,H2){b.box(1.5,H1+H2+2.9,-3,.9,2.2,.9,0xa55b3f,'paint')}});
}
// ---------- Lorca-Sutullena: entrepaños rojos con recercos crema, cuerpo central de dos plantas.
function sutullena(base,b,layout,r){
  const d=r.d,cr=0xf0dfba,ro=0xa94a40;
  casa(base,b,layout,r,{col:ro,cerco:cr,zoc:0xcdbb9a,zh:1,o:1.5,h:3,o2:1.3,h2:2,arco:false,H1:4.8,H2:3.9,B:3.9,teja:0xc07a54,cuerpos:tercio(d,25),
    cara(q,calle,H1,H2){const n=Math.round(q.L/3.9),H=q.p>1?H1+H2:H1;for(let i=0;i<=n;i++)b.box(-q.L/2+i*q.L/n+(i===0?.3:i===n?-.3:0),H/2,.06,.62,H,.18,cr,'paint');if(q.p>1&&calle)letras(b,0,H1+.02,.62,6,.5,'LORCA-SUTULLENA','#33383b','#ffffff',true)},
    lado(calle){if(!calle){const L=d*.7;b.panel([[-L/2,3.7,4.2],[L/2,3.7,4.2],[L/2,4.55,0],[-L/2,4.55,0]],0xc07a54,'clay');b.panel([[L/2,3.6,4.2],[-L/2,3.6,4.2],[-L/2,4.45,0],[L/2,4.45,0]],0xefe6d4,'paint');span(-L/2+.6,L/2-.6,5,x=>b.beam([x,2.9,.1],[x,3.75,2.6],.09,.12,0x6f2f2a))}}});
}
const obrador=cuerpo({col:0xa9543f,lad:0xcf8468,cerco:0xe4d9c4,zoc:0xb5ab9a,arco:false,o:1.2,h:2.5,h2:1.5,B:3.4,teja:0xa9573b,tejado:'dosaguas',p:1,H1:4.2});
export const PROVINCIAS={
  '20200':{'Edificio de viajeros':ponferrada,'Pabellón de viajeros':cuerpo({col:0xe9e2c6,cerco:0xcfc68b,zoc:0xc4ab86,zh:1.4,arco:false,o:1.5,h:2.8,h2:1.6,B:4.1,teja:0x8a6a52,p:1})},
  '16403':{'Estación de Avilés':aviles,'Anexo de la estación':cuerpo({col:0xa9543f,lad:0xcf8468,cerco:0xe4d9c4,zoc:0xa58a61,arco:true,o:1.5,h:3,B:4,teja:0xa9573b,p:1})},
  '50300':{'Edificio de viajeros':linares},
  '35200':{'Edificio de viajeros':talavera},
  '30002':{'Edificio de viajeros':plasencia},
  '60900':{'Edificio de viajeros':encina},
  '66202':{'Edificio de viajeros':requena},
  '05778':{'Edificio de viajeros':leonMetrica},
  '06006':{'Edificio de viajeros':sutullena},
  '15400':{'Edificio histórico':obrador},
  '16401':{'Edificio de viajeros':obrador},
  '37500':{'Cuerpo lateral':cuerpo({col:0xf3eee0,cerco:0xd9b878,zoc:0xb9ad98,o:1.3,h:2.7,B:3.6,teja:0xb9603f,p:1})},
  '03100':{'Ala lateral del edificio':cuerpo({col:0xe7e0cf,cerco:0xcabfa8,zoc:0xb3aa98,o:1.4,h:3,h2:2,arco2:true,B:4,teja:0xb06a48})},
  '10600':{'Pabellón sur':cuerpo({col:0xb8735f,cerco:0xe9e1cf,zoc:0xb9b0a0,o:1.9,h:3.9,h2:2.4,B:4.2,teja:0x6b7076,tmat:'paint'}),'Pabellón norte':cuerpo({col:0xb8735f,cerco:0xe9e1cf,zoc:0xb9b0a0,o:1.9,h:3.9,h2:2.4,B:4.2,teja:0x6b7076,tmat:'paint'})},
  '61307':{'Ala sur':cuerpo({col:0xefe3c8,cerco:0xd3b37c,zoc:0xb5a78c,o:1.6,h:3.2,B:4.1,teja:0xb06a48,p:1}),'Ala norte':cuerpo({col:0xefe3c8,cerco:0xd3b37c,zoc:0xb5a78c,o:1.6,h:3.2,B:4.1,teja:0xb06a48,p:1})},
  '60911':Object.fromEntries(['Ala de llegadas','Ala de las salas de espera','Prolongación del ala norte'].map(n=>[n,cuerpo({col:0xf0e7d2,cerco:0xdccdae,zoc:0xb9ad98,o:1.6,h:3.1,h2:1.9,B:4.3,teja:0xb9a58a,tejado:'peto'})])),
  '14223':{'Galería de enlace':cuerpo({col:0xf1e6c9,cerco:0xe0cda0,zoc:0xb9ad98,arco:false,o:2.2,h:3.2,B:4,teja:0xb9603f,tejado:'peto',p:1,H1:4.7})},
  '10000':{'Pabellón de acceso':cuerpo({col:0xb5543f,cerco:0xeee6d6,cadena:0xeee6d6,zoc:0xb9b0a0,o:1.9,h:3.9,h2:2.3,H1:5.4,H2:4.2,B:4.5,teja:0x8d4031})}
};
