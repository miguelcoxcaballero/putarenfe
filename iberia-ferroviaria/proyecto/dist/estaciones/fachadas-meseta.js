// Edificios de viajeros según fotografías: Medina del Campo, Miranda de Ebro y Palencia.
import {span} from './geometry.js';
import {planta,faja,cornisa,tronco,reloj,relojDePared,techo,sillares,columna,lado,testero,sitio,pi,admin,letras,cortina,juntas,arcada,cuerpo,calle,dosaguas} from './fachadas-piezas.js';

const LAD=0xdb9a84;
// ---------- Medina del Campo: cuerpo central de piedra con tres arcos altísimos y pabellones de ladrillo en las puntas.
function medina(base,b,layout,r,minuto){
  const {w,d}=r,la=0xa84f38,pd=0xe6dfcd,H=6.3,C=15.4,P=13.5,A=(d-C-2*P)/2,piz=0x4b525a;
  const baja=(W,n)=>{planta(b,W,n,{alto:H,o:2,base:.35,h:4.2,col:la,lad:LAD,arco:true,cerco:pd,carp:0xe9e7e0,vidrio:'glass',tono:0xa9c4c6});b.box(0,.45,.07,W,.9,.2,0xbab3a4,'paint');faja(b,W,5.2,.28,.16,pd);cornisa(b,W,H-.1,pd,.5)};
  calle(b,r,-1,()=>{
    for(const k of [-1,1]){
      cuerpo(b,k*(C/2+A/2),0,A,w,(L,q)=>{if(q==='f'||q==='t')baja(L,7)});
      dosaguas(b,A,w,H+.3,3.2,{x:k*(C/2+A/2),col:piz,mat:'paint',v:.3});
      const x=k*(C/2+A+P/2);
      cuerpo(b,x,.3,P,w+1,(L,q)=>{const n=q==='f'||q==='t'?3:4;if((q==='d'&&k<0)||(q==='i'&&k>0)){b.box(0,H+2.3,-.3,L,4.8,.6,la,'paint');b.wall(0,H+2.3,.012,L,4.8,LAD,'brick');for(const u of [-1,1])sillares(b,u*(L/2-.55),H+.4,4.2,pd,1.1,.16);cornisa(b,L,10.9,pd,.6);return}
        baja(L,n);planta(b,L,n,{y:H+.3,alto:4.4,o:1.5,base:1,h:2.6,col:la,lad:LAD,cerco:pd,carp:0xe9e7e0,vidrio:'glass',tono:0xa9c4c6});for(const s of [-1,1])sillares(b,s*(L/2-.55),.9,9.8,pd,1.1,.16);cornisa(b,L,10.9,pd,.7)});
      tronco(b,x,.3,11.5,P+.8,w+1.8,P-9,w-8,2.9,piz);
    }
    cuerpo(b,0,.5,C,w+1.8,(L,q)=>{
      const HH=11.6;
      if(q==='f'||q==='t'){
        planta(b,L,3,{alto:HH,o:2.9,base:.1,h:8.9,col:pd,arco:true,cerco:0xd5cbb4,carp:0x34594f,vidrio:'glass',tono:0x9fb9bd,luz:true,g:.8});b.box(0,.6,.1,L,1.2,.24,0xbdb6a6,'paint');
        for(let i=0;i<3;i++){const x=(i-1)*L/3;b.box(x,3.1,-.35,2.9,.5,.3,0x34594f,'metal');b.box(x,9.35,.16,.7,1,.4,pd,'paint')}
        for(const k of [-1,1])for(const u of [L/2-.75,L/6])for(let y=1.2;y<9.6;y+=.62)b.box(k*u,y+.3,.1,1.25,.54,.26,pd,'paint');for(const k of [-1,1])for(const u of [L/2-.75,L/6])b.box(k*u,9.9,.16,1.5,.5,.5,0xd5cbb4,'paint');
        faja(b,L,10.5,.3,.3,pd);cornisa(b,L,HH,pd,.9);
        b.box(0,HH+1.3,-.2,5.6,1.7,.8,pd,'paint');letras(b,0,HH+1.3,.23,4.9,.62,'MEDINA DEL CAMPO','#d8cfba','#4a4338');b.box(0,HH+2.3,-.15,6,.24,1,pd,'paint');b.box(0,HH+3.1,-.2,2.4,1.5,.7,pd,'paint');arcada(b,0,HH+3.7,.75,-.2,pd,{g:.45,sale:.9,n:12});b.ball(0,HH+3.3,.14,1,1.3,.4,0xcfc4ac,'paint');for(const k of [-1,1]){b.ball(k*2.4,HH+2.9,-.2,1.2,1.1,.6,pd,'paint');b.ball(k*3.2,HH+1,-.2,.9,1.1,.6,pd,'paint')}
      }else{b.box(0,8.9,-.3,L,5.4,.6,la,'paint');b.wall(0,8.9,.02,L,5.2,LAD,'brick');for(const k of [-1,1])sillares(b,k*(L/2-.6),6.3,5.2,pd,1.2,.18);cornisa(b,L,HH,pd,.7)}
    });
    tronco(b,0,.5,12.2,C+.8,w+2.2,C-8,w-7,2.8,piz);
    b.at(0,0,-w/2-.4,pi,()=>{b.sign(-9.6,4.9,.2,4.6,.62,'Medina del Campo',0,{bg:'#3c4244',fg:'#ffffff',fontSize:.78,weight:600});b.box(-9.6,4.9,.1,4.8,.8,.16,0x3c4244,'metal');reloj(b,10,4,.6,.8,minuto)});
  });
  sitio(b,r,()=>techo(b,w,d,5.9));
}

// ---------- Miranda de Ebro: nave baja de arcos encalados entre los dos andenes, con hastiales de guardamalleta.
function miranda(base,b,layout,r,minuto){
  const {w,d}=r,oc=0xe3c892,bl=0xf0ece0,zo=0x7d8487,H=5.7;
  const cara=(L,n,f)=>{planta(b,L,n,{alto:H,o:1.7,base:.05,h:3.9,col:oc,arco:true,cerco:bl,carp:0x3b4a44,vidrio:'glass',tono:0x9fb4b4});const B=L/n;for(let i=0;i<=n;i++){const x=-L/2+i*B,W=i&&i<n?B-2.5:(B-2.5)/2+.2,c=i===0?x+W/2:i===n?x-W/2:x;b.box(c,1.25,.04,W,2.5,.1,bl,'paint');b.box(c,.3,.07,W,.6,.14,zo,'paint')}faja(b,L,H-.5,.24,.12,bl);if(f)for(const k of [-1,1])sillares(b,k*(L/2-.5),.6,H-.9,bl,1,.16)};
  calle(b,r,-1,()=>{
    cuerpo(b,0,0,d,w,(L,q)=>{const t=q==='d'||q==='i';cara(L,t?5:20,true);
      if(t){b.panel([[-L/2,H,0],[L/2,H,0],[0,H+4.3,0]],oc,'paint');for(const x of [-2.6,0,2.6])planta(b,1.7,1,{y:H-.1,x0:x,alto:2.6,o:1.1,base:.4,h:1.9,col:oc,arco:true,cerco:bl,carp:0x3b4a44,vidrio:'glass',tono:0x8ea6a8,g:.3});
        for(const k of [-1,1]){b.beam([k*(L/2+.9),H-.35,.9],[0,H+4.35,.9],.1,.5,bl);span(.5,L/2+.4,.62,x=>b.ball(k*x,H+4.05-x*4.7/(L/2+.9),.92,.4,.36,.09,bl,'paint'));for(const u of [L/2-.3,L/4])b.beam([k*u,H+4-u*.42-1.5,.05],[k*u,H+4-u*.42-.1,.9],.14,.18,0x5b4a3c)}
        b.sign(0,H+3,.06,3.4,.5,'MIRANDA DE EBRO',0,{bg:'#d9bd86',fg:'#3a3f40',recorte:true,fontSize:.84,weight:800})}});
    dosaguas(b,d,w,H,4.3,{col:0xb98a6a,mat:'clay',v:.9});
    for(const k of [-.32,.05,.36]){b.box(k*d,H+4,2,1.6,2.4,.9,oc,'paint');b.box(k*d,H+5.3,2,1.9,.24,1.2,bl,'paint')}
    for(const s of [-1,1])b.at(0,0,s*(w/2),s>0?0:pi,()=>{b.sign(0,4.9,.12,4.4,.56,'Miranda de Ebro',0,{bg:'#4a5154',fg:'#ffffff',fontSize:.8,weight:600});reloj(b,6.6,3.6,.5,.8,minuto)});
  });
  sitio(b,r,()=>techo(b,w,d,5.3));
}
// Pabellón de la plaza: dos alturas de sillarejo amarillo, cuerpo central con hastial y ventanas gemelas de medio punto.
function mirandaPlaza(base,b,layout,r){
  const {w,d}=r,am=0xe6d29a,pd=0xf1e9d2,H1=4.5,H=8.6,C=9.4,A=(d-C)/2,piz=0x66727c;
  const par=(L,n,y,alto,ba,h)=>planta(b,L,n,{y,alto,o:1.15,base:ba,h,col:am,arco:true,cerco:pd,carp:0x2c3a46,vidrio:'glass',tono:0x5f7f94});
  calle(b,r,-1,()=>{
    for(const k of [-1,1])cuerpo(b,k*(C/2+A/2),0,A,w,(L,q)=>{if((q==='d'&&k<0)||(q==='i'&&k>0))return;const n=q==='f'||q==='t'?4:3;par(L,n,0,H1,.8,2.5);faja(b,L,H1,.3,.2,pd);par(L,n,H1,H-H1,.9,2.1);for(const s of [-1,1])sillares(b,s*(L/2-.45),.5,H-.7,pd,.9,.14);b.box(0,.35,.08,L,.7,.2,0xc9bd9a,'paint');juntas(b,L,H,1.6,.55,0xd6c088,{z:.008})});
    dosaguas(b,d,w,H,2.1,{col:piz,mat:'metal',v:.8,muro:am});
    cuerpo(b,0,.3,C,w+1,(L,q)=>{
      if(q==='d'||q==='i'){b.box(0,H/2,-.3,L,H,.6,am,'paint');return}
      par(L,3,0,H1,.05,3);faja(b,L,H1,.34,.24,pd);b.box(0,H1+(H-H1)/2,-.3,L,H-H1,.5,am,'paint');for(const x of [-.75,.75]){b.wall(x,H1+2,.01,1.05,2.1,0x4f6f84,'window');arcada(b,x,H1+2.9,.5,.06,pd,{g:.22,sale:.2,n:9});b.box(x-.64,H1+1.9,.05,.2,2.1,.2,pd,'paint');b.box(x+.64,H1+1.9,.05,.2,2.1,.2,pd,'paint')}b.box(0,H1+.85,.1,3,.22,.4,pd,'paint');
      b.panel([[-L/2,H,0],[L/2,H,0],[0,H+2.2,0]],am,'paint');for(const s of [-1,1]){sillares(b,s*(L/2-.5),.5,H-.7,pd,1,.2);b.beam([s*(L/2+.9),H-.3,.7],[0,H+2.35,.7],.12,.34,0x4d4338);for(const u of [L/2-.4,L/4,.6])b.beam([s*u,H+1.1-u*.3,.05],[s*u,H+2-u*.47,.7],.13,.16,0x4d4338)}
      if(q==='f')b.sign(0,H1-.02,.25,5.6,.62,'MIRANDA DE EBRO',0,{bg:'#e3d6b2',fg:'#3a3f40',recorte:true,fontSize:.84,weight:800});
    });
    b.at(0,0,0,pi/2,()=>dosaguas(b,w+1,C,H,2.2,{col:piz,mat:'metal',v:.9}));
  });
  sitio(b,r,()=>techo(b,w,d,H1-.2));
}

// ---------- Palencia: ladrillo y recercados blancos, remate almenado con NORTE y caja metálica de entrada.
function palencia(base,b,layout,r,minuto){
  const {w,d}=r,la=0xa63f2b,bl=0xf1eee4,cr=0xeee6cf,H1=5.6,H2=4.7,H=H1+H2,C=12.6,P=11.6,A=(d-C-2*P)/2;
  const dos=(L,n,esq)=>{
    planta(b,L,n,{alto:H1,o:1.9,base:.5,h:4,col:la,lad:LAD,arco:true,cerco:bl,carp:0x8ea4a6,vidrio:'glass',tono:0x8fa9ae});b.box(0,.45,.08,L,.9,.22,0xc8c2b6,'paint');faja(b,L,H1-.15,.36,.2,bl);
    planta(b,L,n,{y:H1,alto:H2,o:1.25,base:1,h:2.3,col:la,lad:LAD,cerco:bl,carp:0xdfe3e0,vidrio:'glass',tono:0x7f9dac});cornisa(b,L,H,bl,.6);b.box(0,H+.85,-.25,L,.62,.5,la,'paint');b.box(0,H+1.2,-.25,L,.16,.66,bl,'paint');
    for(let i=0;i<=n;i++){const x=-L/2+i*L/n,c=i===0?x+.3:i===n?x-.3:x;b.box(c,H/2,.04,.5,H,.14,bl,'paint')}for(let i=0;i<=n;i+=2){const c=Math.max(-L/2+.35,Math.min(L/2-.35,-L/2+i*L/n));b.box(c,H+1.05,-.2,.7,1.1,.74,bl,'paint');b.box(c,H+1.75,-.2,.5,.34,.5,bl,'paint')}
    if(esq)for(const s of [-1,1])sillares(b,s*(L/2-.9),.9,H-1,bl,1.8,.2)};
  calle(b,r,-1,()=>{
    for(const k of [-1,1]){
      cuerpo(b,k*(C/2+A/2),0,A,w-1.6,(L,q)=>{if(q==='f'||q==='t')dos(L,7,false)});
      cuerpo(b,k*(C/2+A+P/2),0,P,w,(L,q)=>{if((q==='d'&&k<0)||(q==='i'&&k>0)){b.box(0,H/2,-.3,L,H,.5,bl,'paint');return}dos(L,q==='f'||q==='t'?3:5,true)});
    }
    b.box(0,H+.35,0,d-1,.3,w-2.2,0x8d8a86,'paint');
    cuerpo(b,0,0,C,w-1,(L,q)=>{
      if(q==='d'||q==='i')return;
      planta(b,L,3,{alto:H1,o:2.2,base:.05,h:4.4,col:bl,arco:true,cerco:cr,carp:0x8ea4a6,vidrio:'glass',tono:0x8fa9ae});planta(b,L,5,{y:H1,alto:H2,o:1.7,base:1.1,h:2.3,col:cr,carp:0xdfe3e0,vidrio:'glass',tono:0x7f9dac});
      for(const s of [-1,1])sillares(b,s*(L/2-.6),.5,H-.6,bl,1.2,.24);cornisa(b,L,H,bl,.8);b.box(0,H+.95,-.2,L,.8,.6,bl,'paint');
      b.box(0,H+1.9,-.2,5.4,1.4,.7,bl,'paint');b.panel([[-4.4,H+1.3,.02],[4.4,H+1.3,.02],[2.7,H+2.5,.02],[-2.7,H+2.5,.02]],bl,'paint');b.box(0,H+2.68,-.15,5.9,.24,1,bl,'paint');for(const s of [-1,1]){b.box(s*2.2,H+3.1,-.2,.9,.7,.7,bl,'paint');b.box(s*(L/2-.4),H+1.7,-.2,.8,1,.8,bl,'paint')}b.box(0,H+3,-.2,1.4,.4,.7,bl,'paint');
      b.sign(0,H+1.95,.18,2.5,.72,'NORTE',0,{bg:'#e4dfd2',fg:'#4b4740',recorte:true,fontSize:.9,weight:600});
    });
    b.at(0,0,(w-1)/2,0,()=>{const W=10.6,V=3.2,h=6.1,g=0xa9aeb2;b.box(0,4.55,V/2,W,3.1,V,g,'metal');juntas(b,W,3.1,3.6,1.05,0x8b9195,{y:3,z:V+.012});letras(b,-.8,4.6,V+.03,5.4,1.05,'PALENCIA','#a0a5a9');admin(b,3.7,4.6,V+.03,.95,'#a0a5a9','#0d6b4d');
      for(const s of [-1,1]){b.at(s*W/2,0,V/2,s*pi/2,()=>cortina(b,V,3,{m:1.5,t:2.5,col:0xbfc4c6}))}for(const s of [-1,1])b.at(s*(W/4+1.1),0,V,0,()=>cortina(b,W/2-2.2,3,{m:1.4,t:2.4,col:0xbfc4c6}));b.box(0,2.72,V,4.4,.5,.1,0x9fb4b8,'glass');b.box(0,2.45,V,4.4,.08,.16,0xbfc4c6,'metal')});
    b.at(0,0,-(w-1.6)/2,pi,()=>{letras(b,-18,5.02,.16,4.6,.66,'Palencia','#8c3a2b','#f2ead8');reloj(b,-12.1,3.5,.5,.8,minuto)});
  });
  sitio(b,r,()=>techo(b,w-2,d,5.1));
}

export const MESETA={
  '10500':{'Edificio de viajeros':medina},
  '11200':{'Edificio de viajeros':miranda,'Pabellón de acceso':mirandaPlaza},
  '14100':{'Edificio de viajeros':palencia}
};
