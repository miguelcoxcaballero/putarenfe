// Tercera serie de edificios propios, según fotografías: Valladolid, Salamanca, Irun, Cartagena, Zamora, Ávila,
// Burgos, Huesca, Castelló, Puertollano, Gijón, Ourense, Mérida, Jaén, Ferrol y Príncipe Pío.
import {span} from './geometry.js';
import {sillares,balaustrada,columna,alero,marquesina,planta,faja,cornisa,tronco,reloj,relojDePared,techo,lado,testero,sitio,tejado,pi} from './fachadas-piezas.js';

const admin=(b,x,y,z,h,bg,fg='#17795a')=>b.sign(x,y,z,h*3.1,h,'admin',0,{bg,fg,fontSize:.9,weight:740});
const letras=(b,x,y,z,w,h,t,bg,fg='#ffffff')=>b.sign(x,y,z,w,h,t,0,{bg,fg,fontSize:.9,weight:800});
// Muro cortina: vidrio con montantes y travesaños.
const cortina=(b,W,h,{x=0,y=0,z=0,m=1.6,t=1.6,col=0x3a4247,tono=0x8fb0bb,mat='glass'}={})=>{b.wall(x,y+h/2,z,W,h,tono,mat);const n=Math.max(1,Math.round(W/m));for(let i=0;i<=n;i++)b.box(x-W/2+i*W/n,y+h/2,z+.05,.08,h,.16,col,'metal');for(let q=t;q<h-.2;q+=t)b.box(x,y+q,z+.05,W,.06,.12,col,'metal')};
const juntas=(b,W,h,px,py,col,{x=0,y=0,z=.02}={})=>{const n=Math.max(1,Math.round(W/px));for(let i=1;i<n;i++)b.box(x-W/2+i*W/n,y+h/2,z,.03,h,.02,col,'paint');for(let q=py;q<h-.1;q+=py)b.box(x,y+q,z,W,.03,.02,col,'paint')};
const ladrillo=(b,W,h,{x=0,y=0,z=0,col=0xb8664a,g=.6}={})=>{b.box(x,y+h/2,z-g/2-.02,W,h,g,col,'paint');b.wall(x,y+h/2,z+.01,W,h,0xffffff,'brick')};
// Arco grande moldurado sobre la fachada.
const arcada=(b,x,y,r,z,col,{g=.5,sale=.4,n=18}={})=>{for(let i=0;i<n;i++){const t=(i+.5)/n*pi;b.box(x+Math.cos(t)*(r+g/2),y+Math.sin(t)*(r+g/2),z,g,(r+g)*pi/n*1.04,sale,col,'paint',0,0,t)}};
const abanico=(b,x,y,r,z,col,vid,mat='glass')=>{const n=14;for(let i=0;i<n;i++){const a=i/n*pi,c=(i+1)/n*pi;b.panel([[x,y,z],[x+Math.cos(a)*r,y+Math.sin(a)*r,z],[x+Math.cos(c)*r,y+Math.sin(c)*r,z]],vid,mat);if(i%2===0)b.beam([x,y,z+.05],[x+Math.cos(a)*r,y+Math.sin(a)*r,z+.05],.07,.08,col)}for(const k of [.4,.7])for(let i=0;i<n;i++){const a=i/n*pi,c=(i+1)/n*pi;b.beam([x+Math.cos(a)*r*k,y+Math.sin(a)*r*k,z+.05],[x+Math.cos(c)*r*k,y+Math.sin(c)*r*k,z+.05],.06,.08,col)}};

// ---------- Valladolid-Campo Grande: cabezal de piedra con tres grandes arcos y alas de ladrillo.
function valladolid(base,b,layout,r,minuto){
  const {w,d}=r,la=0xb8735f,cr=0xe9e1cf,C=21,H1=5.6,H2=4.6,H=H1+H2;
  const ala=(W,n,x)=>b.at(x,0,0,0,()=>{planta(b,W,n,{alto:H1,o:1.9,h:4.1,col:la,arco:true,cerco:cr,carp:0x2b5b52,vidrio:'glass',tono:0xa9bfc0});faja(b,W,H1,.4,.3,cr);planta(b,W,n,{y:H1,alto:H2,o:1.5,base:1,h:2.5,col:la,cerco:cr,carp:0xece8de});cornisa(b,W,H+.15,cr,.5);b.box(0,.45,.06,W,.9,.2,0xb9b0a0,'paint');for(let i=0;i<=n;i++)b.box(-W/2+i*W/n,H/2,.04,.5,H,.14,cr,'paint')});
  sitio(b,r,()=>{
    for(const s of [1,-1])lado(b,r,s,()=>{
      if(s<0){ala(d,20,0);return}
      const A=(d-C)/2;for(const k of [-1,1])ala(A,8,k*(C/2+A/2));
      b.at(0,0,1.6,0,()=>{const hh=12.6;planta(b,C-4,3,{alto:hh,o:3.9,h:9.6,col:cr,arco:true,cerco:0xd6cbb4,carp:0x2b5b52,vidrio:'glass',tono:0xa9bfc0,luz:true});for(const k of [-1,1]){b.box(k*(C/2-1),hh/2,-.6,2,hh,2.4,cr,'paint');for(const q of [-.6,.6])columna(b,k*(C/2-1)+q,.85,1.2,hh-2,.3,0xd6cbb4);b.box(k*(C/2-1),.6,.8,2.1,1.2,1,0xb9b0a0,'paint')}
        for(let i=-1;i<=1;i++){const x=i*(C-4)/3;b.box(x,4.6,-.1,3.9,.5,.4,0x2b5b52,'metal')}cornisa(b,C+.4,hh+.1,cr,.8);b.box(0,hh+1.2,-.2,C,1.1,.8,cr,'paint');for(const k of [-1,1])for(const q of [C/2-.6,C/4])b.ball(k*q,hh+2.3,-.2,.8,1.1,.8,0xd6cbb4,'paint','ball');
        b.box(0,hh+2.4,-.1,5.4,2.6,.9,cr,'paint');arcada(b,0,hh+3.5,1.9,0,0xd6cbb4,{g:.6,sale:1});for(const k of [-1,1])b.ball(k*3.4,hh+2,0,1.9,1.5,.7,cr,'paint');reloj(b,0,hh+3.3,.5,2.2,minuto);b.ball(0,hh+5.8,0,1.3,1.4,.8,0xd6cbb4,'paint');
        letras(b,0,hh-1,.1,12,.75,'VALLADOLID  CAMPO GRANDE','#cfc4ad','#4a3b2a');marquesina(b,C-3,4.3,2.6,0x2b5b52)});
    });
    for(const s of [-1,1])testero(b,r,s,()=>ala(w,3,0));
    tronco(b,0,0,H+.5,w+.6,d+.6,w-4,d-4,2.4,0x6b7076);b.box(-1,H+2.4,0,w-1,4.2,C-1,cr,'paint');tronco(b,-.5,0,H+4.4,w+.4,C+.6,w-5,C-7,2.6,0x6b7076);
    techo(b,w,d,H1-.2);
  });
}

// ---------- Salamanca: cajas de arenisca con grandes escaparates inclinados.
function salamanca(base,b,layout,r){
  const {w,d}=r,ar=0xeadab8,ju=0xc4a778,H=13,me=0xc3c8ca;
  const cara=(W,hueco)=>{const n=Math.max(2,Math.round(W/16)),B=W/n;for(let i=0;i<n;i++){const x=-W/2+(i+.5)*B,o=hueco?6.4:4,h=hueco?9:3.4,A=(B-o)/2;for(const k of [-1,1])b.box(x+k*(o/2+A/2),H/2,-.4,A,H,.8,ar,'paint');b.box(x,h+(H-h)/2,-.4,o,H-h,.8,ar,'paint');
    if(hueco){b.panel([[x-o/2,0,.1],[x+o/2,0,.1],[x+o/2,h,2],[x-o/2,h,2]],0x8fb0bb,'glass');for(let k=0;k<=4;k++)b.beam([x-o/2+k*o/4,0,.12],[x-o/2+k*o/4,h,2.02],.09,.12,me);for(let q=1;q<6;q++)b.beam([x-o/2,h*q/6,.12+1.9*q/6],[x+o/2,h*q/6,.12+1.9*q/6],.07,.1,me);for(const k of [-1,1])b.panel(k>0?[[x+o/2,0,.1],[x+o/2,0,0],[x+o/2,h,0],[x+o/2,h,2]]:[[x-o/2,0,0],[x-o/2,0,.1],[x-o/2,h,2],[x-o/2,h,0]],0x9fb9bf,'metal');b.box(x,h+.08,1,o+.3,.16,2.2,me,'metal')}else cortina(b,o,h,{x,z:-.3})}
    juntas(b,W,H,2.4,1.1,ju);b.box(0,H+.1,-.2,W,.25,1.1,me,'metal')};
  sitio(b,r,()=>{
    for(const s of [1,-1])lado(b,r,s,()=>{cara(d,s>0);if(s>0)for(const x of [-d*.19,d*.34]){letras(b,x,11,.1,4.6,1.3,'Vialío','#d9c298','#1f8a4f');letras(b,x+8.4,10.9,.1,11.4,.9,'ESTACIÓN DE SALAMANCA','#d9c298','#4b4f50')}});
    for(const s of [-1,1])testero(b,r,s,()=>{cara(w,false);letras(b,-4,10.4,.1,4.2,1.2,'Vialío','#d9c298','#1f8a4f');admin(b,2.4,10.3,.1,1,'#d9c298')});
    b.box(0,H-.2,0,w-1,.3,d-1,0xb9bbb6,'paint');techo(b,w,d,8.6,0xe9e3d6);
    for(const x of [-w*.27,w*.27])for(let i=0;i<8;i++)base.column(x,4.3,-d/2+(i+.5)*d/8,.34,8.6,0xd9d2c2);
  });
}

// ---------- Irun: vidrio con lamas oscuras bajo una gran losa blanca que termina en punta.
function irun(base,b,layout,r){
  const {w,d}=r,H=10.6,la=0x3a4044,bl=0xf0f2f1;
  sitio(b,r,()=>{
    const P=[[-w/2-5,d/2+5],[-w/2-5,-d/2-5],[w/2+4,-d/2-9],[w/2+17,-d/2-16],[w/2+6,d/2+5]],y=p=>H+.3+(p[0]+w/2)/w*1.9,T=P.map(p=>[p[0],y(p)+.9,p[1]]),B=P.map(p=>[p[0],y(p),p[1]]);
    for(const [i,j,k] of [[0,4,2],[4,3,2],[0,2,1]]){b.panel([T[i],T[j],T[k]],0xd6dad9,'metal');b.panel([B[k],B[j],B[i]],bl,'metal')}for(let i=0;i<5;i++){const j=(i+1)%5;b.panel([B[j],B[i],T[i],T[j]],bl,'paint');b.panel([B[i],B[j],T[j],T[i]],bl,'paint')}
    const cara=(W,t)=>{cortina(b,W,H,{m:2.2,t:2.6,col:0x23282b,tono:0x7fa0ad});for(let q=3.2;q<5.9;q+=.3)b.box(0,q,.35,W,.16,.24,la,'metal');b.box(0,6.2,.5,W+1,.5,1.1,bl,'paint');b.box(0,2.9,.5,W+1,.4,1.1,bl,'paint');span(-W/2,W/2,8.5,x=>b.box(x,H/2,.1,.5,H,.6,0xd6dad9,'paint'));if(t){letras(b,W*.28,4.5,.62,7,1.7,'IRUN','#3a4044');admin(b,W*.28+7.2,4.4,.62,1.3,'#3a4044','#35c08a')}};
    for(const s of [-1,1])testero(b,r,s,()=>cara(w,true));for(const s of [-1,1])lado(b,r,s,()=>cara(d,s>0));
    b.box(0,H-.1,0,w-.6,.2,d-.6,0xe6e2d8,'paint');for(let i=0;i<9;i++)b.box(-w/2+(i+.5)*w/9,H-.24,0,.34,.08,d*.86,0xfff4dc,'light');
    for(let i=0;i<8;i++)for(const z of [-d*.24,d*.24])base.column(-w/2+(i+.5)*w/8,H/2,z,.36,H,0xe3e5e3);
  });
}

// ---------- Cartagena: modernista de ladrillo pajizo, recercados blancos, gran arco y marquesina de hierro y vidrio.
function cartagena(base,b,layout,r,minuto){
  const {w,d}=r,la=0xd9bd93,bl=0xf3eee2,C=35,A=(w-C)/2,H1=6.2,H2=5;
  const baja=(W,n)=>{planta(b,W,n,{alto:H1,o:2.1,base:.4,h:4.3,col:la,arco:true,cerco:bl,carp:0x2f5d50,vidrio:'glass',tono:0xa9bfc0});b.box(0,.45,.08,W,.9,.24,0xcfc6b4,'paint');for(let i=0;i<=n;i++)sillares(b,-W/2+i*W/n,.9,H1-1,bl,.7,.16)};
  const frente=(calle)=>{
    for(const k of [-1,1])b.at(k*(C/2+A/2),0,0,0,()=>{baja(A,3);cornisa(b,A,H1+.15,bl,.5);balaustrada(b,A,H1+.7,bl,0,-.05,A/3)});
    b.at(0,0,.9,0,()=>{
      if(calle){const V=11.5,S=(C-V)/2;for(const k of [-1,1])b.at(k*(V/2+S/2),0,0,0,()=>{baja(S,3);faja(b,S,H1,.45,.35,bl);planta(b,S,3,{y:H1,alto:H2,o:1.6,base:1.1,h:2.7,col:la,arco:true,cerco:bl,carp:0x2f5d50});for(let i=0;i<=3;i++)sillares(b,-S/2+i*S/3,H1+.3,H2-.4,bl,.6,.16)});
        const R=4.6,y=5.6;for(const k of [-1,1])b.box(k*(V/2-.55),5.6,-.1,1.1,11.2,1,bl,'paint');for(let i=0;i<8;i++){const a=i/8*pi,c=(i+1)/8*pi,q=(t,m)=>[Math.cos(t)*m,y+Math.sin(t)*m];const [x0,y0]=q(a,R),[x1,y1]=q(c,R);b.panel([[x0,y0,.02],[x0,11.2,.02],[x1,11.2,.02],[x1,y1,.02]],la,'paint')}
        b.box(0,y-.2,0,V-2,.4,.6,bl,'paint');abanico(b,0,y,R,-.3,0x2f5d50,0xa9bfc0);arcada(b,0,y,R,.2,bl,{g:.8,sale:.7});for(let i=0;i<5;i++)cortina(b,1.7,5.2,{x:-3.8+i*1.9,z:-.3,col:0x2f5d50});for(let i=0;i<=5;i++)columna(b,-4.75+i*1.9,.05,0,5.4,.2,bl);
        // Marquesina en abanico.
        for(let i=0;i<10;i++){const a=i/10*pi,c=(i+1)/10*pi,p=(t,m)=>[Math.cos(t)*m*1.25,m<2?6:5.1,.3+Math.sin(t)*m*.8];b.panel([p(a,1),p(a,5),p(c,5),p(c,1)],0xc3d6d0,'glass');b.beam(p(a,1),p(a,5),.07,.12,0x4c6a60);b.beam(p(a,5),p(c,5),.12,.3,0x4c6a60)}
        cornisa(b,C+.3,H1+H2+.15,bl,.7);balaustrada(b,C,H1+H2+.75,bl,0,-.05,C/8);b.box(0,13.2,.1,7,2.6,.8,bl,'paint');arcada(b,0,14.4,1.7,.1,bl,{g:.7,sale:.9});for(const k of [-1,1]){b.ball(k*3.6,13.2,.1,2.1,1.8,.7,bl,'paint');b.ball(k*(C/2-.5),13.6,0,.8,1.4,.8,bl,'paint','ball')}reloj(b,0,14.3,.56,2,minuto);b.ball(0,16.8,.1,1.2,1.3,.7,bl,'paint');b.sign(0,12.55,.54,6.4,.66,'CARTAGENA',0,{bg:'#f3eee2',fg:'#5b4630',fontSize:.84,weight:760});
      }else{baja(C,9);faja(b,C,H1,.45,.35,bl);planta(b,C,9,{y:H1,alto:H2,o:1.6,base:1.1,h:2.7,col:0xd5aa90,arco:true,cerco:bl,carp:0x2f5d50});cornisa(b,C,H1+H2+.15,bl,.6);balaustrada(b,C,H1+H2+.75,bl,0,-.05,C/8);b.sign(0,H1+H2+1.3,.3,8,.9,'CARTAGENA',0,{bg:'#f3eee2',fg:'#5b4630',fontSize:.84,weight:760})}
    });
  };
  sitio(b,r,()=>{
    testero(b,r,-1,()=>frente(true));testero(b,r,1,()=>frente(false));for(const s of [-1,1])lado(b,r,s,()=>{baja(d,2);cornisa(b,d,H1+.15,bl,.5);b.at(0,H1,-A,0,()=>{b.box(0,H2/2,-.2,d,H2,.5,la,'paint');cornisa(b,d,H2+.15,bl,.5)})});
    b.box(0,H1+.2,0,w-.5,.3,d-.5,0xb39a7c,'paint');b.box(0,H1+H2,0,C-.5,.3,d-.5,0xb39a7c,'paint');techo(b,w,d,H1-.15);
  });
}

// ---------- Zamora: plateresco en arenisca dorada, torres con galería y pórtico de tres arcos.
function zamora(base,b,layout,r,minuto){
  const {w,d}=r,ar=0xe2bf83,cl=0xefd29c,os=0xa98550,H1=6.4,H2=5,H=H1+H2,C=15,T=6.2;
  const sill=(W,y0,y1)=>{for(let y=y0+.6;y<y1;y+=.6)b.box(0,y,.012,W,.03,.02,os,'paint')};
  const cresteria=(W,y,z=0)=>{b.box(0,y+.5,z,W,.7,.3,ar,'paint');span(-W/2+.4,W/2-.4,1.5,x=>{b.column(x,y+1.3,z,.1,1.1,cl);b.ball(x,y+1.9,z,.3,.5,.3,cl,'paint','ball')})};
  const torre=(x,h)=>b.at(x,0,1.4,0,()=>{b.box(0,h/2-1.6,-T/2+.1,T,h-3.2,T,ar,'paint');sill(T,0,h-3.2);for(const k of [-1,1])sillares(b,k*(T/2-.4),0,h-3.2,cl,.8,.3);for(const y of [H1,h-3.3]){b.box(0,y,-T/2,T+.5,.36,T+.5,cl,'paint')}b.wall(0,2.9,.18,1.7,3.2,0x3d4a50,'window');b.box(0,4.7,.3,2.5,.35,.4,cl,'paint');b.wall(0,H1+2.4,.18,1.5,2.5,0x3d4a50,'window');for(const k of [-1,1])b.box(k*1,H1+2.4,.3,.36,3,.34,cl,'paint');b.box(0,H1+4,.3,2.7,.4,.5,cl,'paint');
    for(let i=0;i<=4;i++)for(const q of [-1,1]){columna(b,-T/2+.3+i*(T-.6)/4,-T/2+.1+q*(T/2-.3),h-3,2.4,.16,cl);columna(b,q*(T/2-.3),-T+.4+i*(T-.6)/4,h-3,2.4,.16,cl)}b.box(0,h-1.8,-T/2,T-1.4,2.4,T-1.4,0x5c4a36,'paint');b.box(0,h-.4,-T/2,T+.7,.5,T+.7,cl,'paint');for(const k of [-1,1])for(const q of [-.1,-T+.1]){b.column(k*T/2,h+.7,q,.14,1.9,cl);b.ball(k*T/2,h+1.8,q,.45,.7,.45,cl,'paint','ball')}tronco(b,0,-T/2,h-.1,T,T,T*.3,T*.3,1,0xa8785a,'clay')});
  sitio(b,r,()=>{
    for(const s of [-1,1])lado(b,r,s,()=>{
      const A=(d-C)/2;for(const k of [-1,1])b.at(k*(C/2+A/2),0,0,0,()=>{planta(b,A,7,{alto:H1,o:2.9,h:4.6,col:ar,arco:true,cerco:cl,carp:0x5b4630,vidrio:'glass',tono:0xa9bfc0});sill(A,0,H1);faja(b,A,H1,.4,.3,cl);planta(b,A,7,{y:H1,alto:H2,o:1.5,base:1.2,h:2.5,col:ar,cerco:cl,carp:0xe9e0cc});sill(A,H1,H);cornisa(b,A,H+.1,cl,.5);cresteria(A,H+.6)});
      planta(b,C,3,{alto:H1+.6,o:3.9,h:6,col:ar,arco:true,cerco:cl,carp:0x5b4630,vidrio:'glass',tono:0xa9bfc0,luz:true});b.at(0,H1+.6,.3,0,()=>balaustrada(b,C,0,cl,0,.2,3.7));planta(b,C,7,{y:H1+.6,alto:H2-.4,o:1.1,base:1.3,h:2.3,col:ar,arco:true,cerco:cl,carp:0xe9e0cc});cornisa(b,C,H+.3,cl,.5);cresteria(C,H+.8);
      b.box(0,H+1.9,.1,4,2.4,.6,ar,'paint');for(const k of [-1,1])b.ball(k*2.7,H+1.5,.1,2,1.6,.5,cl,'paint');arcada(b,0,H+2.9,1.3,.1,cl,{g:.5,sale:.7});reloj(b,0,H+2.7,.46,1.6,minuto);
      if(s<0){torre(-C/2-T/2,17.5);torre(C/2+T/2,17.5);torre(-d/2+T/2,15);torre(d/2-T/2,15);b.box(d/2-12,4.4,9,2,8.8,.7,0x3d444a,'metal');b.box(d/2-13.2,4.8,9,.5,9.4,.72,0x1f8a5f,'metal');b.sign(d/2-12,7.6,9.37,1.8,.6,'ZAMORA',0,{bg:'#3d444a',fg:'#ffffff',fontSize:.9,weight:760})}
    });
    for(const s of [-1,1])testero(b,r,s,()=>{planta(b,w,2,{alto:H1,o:2.9,h:4.6,col:ar,arco:true,cerco:cl,carp:0x5b4630});planta(b,w,3,{y:H1,alto:H2,o:1.5,base:1.2,h:2.5,col:ar,cerco:cl,carp:0xe9e0cc});cornisa(b,w,H+.1,cl,.5)});
    b.at(0,0,0,0,()=>tejado(b,w-.6,d-.6,H+.5,1.6));techo(b,w,d,H1-.2,0xe9d9b8);
  });
}

// ---------- Ávila: zócalo de granito con puertas de vidrio, friso claro con el nombre y mansarda de pizarra azul.
function avila(base,b,layout,r){
  const {w,d}=r,gr=0xb9b6ae,cr=0xf0e9d8,pz=0x3e4a66,H=6.2;
  sitio(b,r,()=>{
    for(const s of [-1,1])lado(b,r,s,()=>{planta(b,d,13,{alto:4.3,o:3.1,h:3.4,col:gr,carp:0xe3e6e6,vidrio:'glass',tono:0xa9bfc0,luz:true});juntas(b,d,4.3,2.9,1.4,0x8f8c85);b.box(0,4.4,.06,d,.2,.5,0xa5a29a,'paint');b.box(0,5.4,-.2,d,1.9,.5,cr,'paint');cornisa(b,d,H+.15,0xcfc9bb,.45);if(s<0){letras(b,-2.6,5.4,.1,6.4,1.2,'ÁVILA','#f0e9d8','#4a4f55');admin(b,3.4,5.35,.1,1,'#f0e9d8')}else letras(b,0,5.4,.1,5,.9,'ÁVILA','#f0e9d8','#4a4f55')});
    for(const s of [-1,1])testero(b,r,s,()=>{planta(b,w,3,{alto:4.3,o:2,base:.9,h:2.4,col:gr,carp:0xe3e6e6});b.box(0,5.4,-.2,w,1.9,.5,cr,'paint');cornisa(b,w,H+.15,0xcfc9bb,.45)});
    tronco(b,0,0,H+.5,w+.5,d+.5,w-4,d-4,4.2,pz);tronco(b,0,0,H+4.7,w-4,d-4,2,d-12,1.3,pz);
    for(const s of [-1,1])for(let i=0;i<9;i++){const z=-d/2+(i+.5)*d/9;b.at(s*(w/2-1),H+.9,z,s*pi/2,()=>{b.box(0,1.1,0,1.9,2.2,1.6,cr,'paint');b.wall(0,1.15,.82,1.2,1.5,0x3d4a50,'window');b.box(0,1.15,.86,.08,1.5,.05,0xf3f1ea,'paint');b.box(0,2.3,0,2.3,.2,2,pz,'paint');b.panel([[-1.2,2.4,1],[1.2,2.4,1],[0,3.1,1]],cr,'paint')})}
    techo(b,w,d,5.6);
  });
}

// ---------- Burgos-Rosa Manzano: muro de piedra gris, gran cristalera y losa plateada muy volada en cuña.
function burgos(base,b,layout,r){
  const {w,d}=r,pi1=0xa9a59c,H=11.5,V=14,ala=10;
  sitio(b,r,()=>{
    const a=-w/2-V,c=w/2+2,y=x=>H+3.2*(c-x)/(c-a)-1.2,Z=d/2+3;
    b.panel([[a,y(a)+.9,Z],[c,y(c)+.9,Z],[c,y(c)+.9,-Z],[a,y(a)+.9,-Z]],0xc9cdd0,'corrugated');b.panel([[a,y(a),-Z],[c,y(c),-Z],[c,y(c),Z],[a,y(a),Z]],0xdcdfe0,'metal');for(const s of [-1,1])b.beam([a,y(a)+.45,s*Z],[c,y(c)+.45,s*Z],.16,.9,0xd6d9da,'metal');b.box(a,y(a)+.45,0,.16,.9,2*Z,0xd6d9da,'metal');
    lado(b,r,-1,()=>{const G=d-2;cortina(b,G,y(-w/2)-.1,{m:1.9,t:2.1,tono:0x86b2c8});b.box(0,2.1,2.4,20,4.2,.1,0xe6e9e9,'glass');cortina(b,20,4,{z:4.6,m:1.4,t:2.6,tono:0x9fc0cc,col:0xe6e9e9});for(const s of [-1,1])b.at(s*10,0,2.3,s*pi/2,()=>cortina(b,4.6,4,{m:1.5,t:2.6,tono:0x9fc0cc,col:0xe6e9e9}));b.box(0,4.3,2.3,20.4,.6,5,0xf0f2f1,'paint');letras(b,-1.5,5.15,4.5,12.5,1.1,'BURGOS ROSA MANZANO','#6f93a4');admin(b,7.3,5.1,4.5,1,'#6f93a4','#2fd093')});
    for(const s of [-1,1])testero(b,r,s,()=>{for(let i=0;i<6;i++){const x0=-w/2+i*w/6,x1=x0+w/6,X=s>0?1:-1,h=Math.min(y(X*x0),y(X*x1));b.box((x0+x1)/2,i*0+Math.min(h,ala)/2,-.3,w/6,Math.min(h,ala),.7,pi1,'paint');if(h>ala)cortina(b,w/6,h-ala,{x:(x0+x1)/2,y:ala,z:-.1})}juntas(b,w,ala,1.8,.62,0x8b877e,{z:.07});admin(b,s>0?-w*.3:w*.3,7.6,.12,1.7,'#a9a59c')});
    lado(b,r,1,()=>cortina(b,d,7.2,{m:2.2,t:2.4}));
    for(const z of [-d*.3,d*.3])for(let i=0;i<4;i++){const x=-w*.36+i*w*.24;base.column(x,y(x)/2,z,.3,y(x),0xd6d9da)}
    for(const z of [-d*.3,-d*.1,d*.1,d*.3])b.beam([-w/2+3,y(-w/2+3)-.15,z],[w/2-3,y(w/2-3)-.15,z],.34,.1,0xfff4dc,'light');
  });
}

// ---------- Huesca: marquesina de madera muy ancha y dos bloques rosados encima.
function huesca(base,b,layout,r){
  const {w,d}=r,ma=0x6f4630,ro=0xd7a78c,H=7.2;
  sitio(b,r,()=>{
    b.box(0,H+.7,-5,w+9,.9,d+11,0x8a5a3c,'paint');b.box(0,H+.2,-5,w+8.4,.14,d+10.4,0xb97d50,'paint');span(-w/2-3.6,w/2+3.6,.9,x=>b.box(x,H+.1,-5,.1,.1,d+10,0x8a5a3c,'paint'));
    for(const s of [-1,1])testero(b,r,s,()=>{cortina(b,w*.5,H,{m:2.2,t:2.5,tono:0x9fb9bf});for(const k of [-1,1])b.at(k*w*.375,0,0,0,()=>{b.box(0,H/2,-.3,w*.25,H,.7,ma,'paint');juntas(b,w*.25,H,1.1,7,0x54321f,{z:.07});for(const q of [-1,0,1])b.wall(q*w*.075,2.2,.08,w*.055,3.2,0x2f3b40,'window')});if(s<0){letras(b,w*.14,H+.72,10.56,6.4,.86,'HUESCA','#6f4630');admin(b,-1,H+.7,10.56,.8,'#6f4630','#35c08a');span(-w/2,w/2,9,x=>b.column(x,H/2,7.6,.2,H,0x3a3330))}});
    for(const s of [-1,1])lado(b,r,s,()=>{b.box(0,H/2,-.3,d,H,.6,ma,'paint');juntas(b,d,H,1.1,7,0x54321f);for(let i=0;i<5;i++)b.wall(-d/2+(i+.5)*d/5,2.3,.05,4.4,3.2,0x2f3b40,'window')});
    for(const [x,W,z,D,h] of [[-w*.3,16,0,14,19],[w*.2,18,2,14,10]]){b.box(x,H+1.1+h/2,z,W,h,D,ro,'paint');const n=Math.round(h/3.1);for(const [X,Z,g,L] of [[x,z-D/2,pi,W],[x,z+D/2,0,W],[x-W/2,z,-pi/2,D],[x+W/2,z,pi/2,D]])b.at(X,H+1.1,Z,g,()=>{for(let j=0;j<n;j++)for(let i=0;i<5;i++){const q=-L/2+(i+.5+(j%2?.12:-.12))*L/5;b.wall(q,(j+.55)*h/n,.09,1.25,1.25,0x2f3b40,'window');b.box(q,(j+.55)*h/n,.03,1.5,1.5,.04,0xb98a70,'paint')}});b.box(x,H+1.3+h,z,W+.3,.4,D+.3,0xbd8d73,'paint')}
    techo(b,w,d,H-.1,0xe9dfd0);for(const x of [-w*.3,0,w*.3])for(const z of [-d*.25,d*.25])base.box(x,H/2,z,.7,H,.7,0xd9cfc0,'paint');
  });
}

// ---------- Castelló: caja blanca de paneles con banda verde, alero curvo de ala y cuerpo de vidrio azul con parasoles.
function castello(base,b,layout,r){
  const {w,d}=r,H=12,bl=0xeef0ee,L=d*.56,G=d-L;
  sitio(b,r,()=>{
    lado(b,r,1,()=>{
      const x0=-d/2+L/2,x1=d/2-G/2;
      b.box(x0,4+(H-4)/2,-.3,L,H-4,.7,bl,'paint');juntas(b,L,H-4,3.1,1.35,0xc3c8c6,{x:x0,y:4,z:.07});b.wall(x0,3.2,-.1,L,1.5,0xa9cdb4,'window');for(let i=0;i<=22;i++)b.box(x0-L/2+i*L/22,3.2,0,.08,1.5,.14,0xdfe5e1,'metal');cortina(b,L,2.45,{x:x0,z:-.5,m:2,t:2.2});
      b.box(x0-9,7.2,-.1,5,4.4,.5,0x3e6b8f,'window');for(const q of [-1,0,1])b.box(x0-9+q*2.4,7.2,.2,.12,4.4,.12,bl,'metal');letras(b,x0+7,7,.1,9.4,1.3,'CASTELLÓ','#eef0ee','#4b5054');admin(b,x0+15,6.9,.1,1.1,'#eef0ee');admin(b,x0-19,9.6,.1,1.4,'#eef0ee');
      // Alero en ala.
      const n=14,W=L-6,yy=u=>H-1.1+2.6*Math.sin(u*pi*.9),v=u=>3+8*Math.sin(u*pi);for(let i=0;i<n;i++){const u=i/n,q=(i+1)/n,xa=x0-W/2+u*W,xb=x0-W/2+q*W;b.panel([[xa,yy(u)+.5,v(u)],[xb,yy(q)+.5,v(q)],[xb,yy(q)+.7,-1],[xa,yy(u)+.7,-1]],0xd6dad8,'metal');b.panel([[xb,yy(q),v(q)],[xa,yy(u),v(u)],[xa,yy(u)+.1,-1],[xb,yy(q)+.1,-1]],0xf6f7f5,'metal');b.panel([[xa,yy(u),v(u)],[xb,yy(q),v(q)],[xb,yy(q)+.5,v(q)],[xa,yy(u)+.5,v(u)]],bl,'paint')}
      b.column(x0-W*.32,yy(.18)/2,v(.18)-1,.3,yy(.18),bl);
      cortina(b,G,4.2,{x:x1,m:2,t:2.2,tono:0x6fa3cf,col:0xdfe3e3});cortina(b,G,H-2.8,{x:x1,y:4.2,m:2,t:2.2,tono:0x4f86b8,mat:'window',col:0xdfe3e3});for(let y=3.4;y<H+1.2;y+=.75)b.box(x1,y,.9,G,.1,.5,0xdfe3e3,'metal');span(x1-G/2,x1+G/2,5.6,q=>b.box(q,(H+1.4)/2+1,.9,.14,H-1,.6,0xdfe3e3,'metal'));b.box(x1,H+1.6,.3,G+.6,.5,2.6,bl,'paint');
    });
    lado(b,r,-1,()=>{b.box(0,H/2+1.6,-.3,d,H-3.2,.7,bl,'paint');juntas(b,d,H-3.2,3.1,1.35,0xc3c8c6,{y:3.2,z:.07});cortina(b,d,3.2,{z:-.3,m:2.4})});for(const s of [-1,1])testero(b,r,s,()=>{b.box(0,H/2,-.3,w,H,.7,bl,'paint');juntas(b,w,H,3.1,1.35,0xc3c8c6,{z:.07});b.wall(0,3,.08,w*.7,1.5,0xa9cdb4,'window')});
    b.box(0,H-.1,0,w-.8,.3,d-.8,0xc9cdca,'paint');techo(b,w,d,8.2,0xf3f2ec);for(const x of [-w*.22,w*.22])for(let i=0;i<7;i++)base.column(x,4.1,-d/2+(i+.5)*d/7,.38,8.2,0xe3e5e1);
  });
}

// ---------- Puertollano: dos torreones de ladrillo con el acceso hundido entre ellos y alas bajas.
function puertollano(base,b,layout,r,minuto){
  const {w,d}=r,la=0xbb6b50,T=9.5,G=10.5,A=(d-2*T-G)/2,Ha=5.4;
  sitio(b,r,()=>{
    lado(b,r,-1,()=>{
      for(const k of [-1,1]){const h=k<0?13:16;b.at(k*(G/2+T/2),0,2.2,0,()=>{ladrillo(b,T,h,{col:la});for(const q of [-1,1])b.at(q*T/2,0,-4,q*pi/2,()=>ladrillo(b,8,h,{col:la}));b.box(0,h+.05,-4,T+.2,.25,8.4,0x8c4c38,'paint');b.wall(-1.5,2.2,.05,1.6,2.2,0x28323a,'window');if(k<0)admin(b,0,h-3,.1,1.9,'#a9553d','#0f5f45');else relojDePared(b,0,h-3.4,.1,1.5,minuto,0x54281c)});
        b.at(k*(G/2+T+A/2),0,0,0,()=>{ladrillo(b,A,3.1,{col:la});b.wall(0,3.9,-.1,A,1.5,0x6d8a92,'window');for(let i=0;i<=14;i++)b.box(-A/2+i*A/14,3.9,0,.12,1.5,.16,0x3a3f42,'metal');b.box(0,4.85,.7,A,.4,2.8,0x4b5053,'metal')})}
      cortina(b,G,11,{z:-.6,m:1.5,t:2.7,tono:0xb79aa4,col:0x54494b});marquesina(b,G,6.7,2.4,0x4b4547);letras(b,-1,7.25,2.3,7,.8,'PUERTOLLANO','#4b4547');admin(b,4,7.2,2.3,.7,'#4b4547','#35c08a');
    });
    lado(b,r,1,()=>{ladrillo(b,d,1,{col:la});cortina(b,d,3.4,{y:1,z:-.1,m:2.4,t:2.2});b.box(0,4.85,.7,d,.5,2.8,0x4b5053,'metal')});for(const s of [-1,1])testero(b,r,s,()=>{ladrillo(b,w,Ha,{col:la});b.wall(0,2.6,.05,6,2.4,0x28323a,'window')});
    b.box(0,Ha-.1,0,w+.6,.4,d+.6,0x8f8a83,'paint');b.box(-w*.14,Ha+4,0,w*.5,8,G+T,la,'paint');techo(b,w,d,5);
  });
}

// ---------- Gijón-Sanz Crespo: pabellón ligero de chapa y vidrio translúcido sobre pilares verdosos.
function gijon(base,b,layout,r){
  const {w,d}=r,H=7.8,ve=0x8fb9ae;
  sitio(b,r,()=>{
    const cara=(W,t)=>{cortina(b,W,4.7,{z:-4*(t?1:0),m:2.2,t:2.4});b.box(0,5.1,0,W,.6,.5,0xf1f3f2,'paint');b.box(0,6.6,-.1,W,2.4,.3,0xc3ccca,'paint');for(let i=0;i<=Math.round(W/1.3);i++)b.box(-W/2+i*W/Math.round(W/1.3),6.6,.1,.07,2.4,.1,0xe3e8e6,'metal');b.box(0,H+.05,0,W+.3,.3,.7,0x8f9796,'metal');span(-W/2+.3,W/2-.3,4.5,x=>b.column(x,2.4,-.1,.13,4.8,ve));if(t){letras(b,1,5.15,.27,6,.95,'GIJÓN','#f1f3f2','#4a4f52');b.box(-W*.28,1,-1.6,W*.26,2,.16,0xf3f5f4,'paint')}};
    for(const s of [-1,1])testero(b,r,s,()=>cara(w,s<0));for(const s of [-1,1])lado(b,r,s,()=>cara(d,false));
    b.box(0,H,0,w-.4,.25,d-.4,0x7f8785,'corrugated');b.box(0,4.9,0,w-.6,.16,d-.6,0xf0f1ee,'paint');for(let i=0;i<7;i++)b.box(-w/2+(i+.5)*w/7,4.78,0,.3,.08,d*.8,0xfff4dc,'light');
    b.box(w*.18,3.4,-d/2-7,.5,6.8,.5,0x5a3527,'metal');for(const k of [-1,1])b.beam([w*.18,4.6,-d/2-7],[w*.18+k*.9,7.2,-d/2-7],.3,.3,0x5a3527,'metal');
  });
}

// ---------- Ourense: granito, portada central con gran ventanal, reloj y galería alta bajo tejado volado.
function ourense(base,b,layout,r,minuto){
  const {w,d}=r,gr=0xb3a182,cl=0xcbb999,os=0x8c7b5e,tej=0xa5644a,C=13.5,H1=5.4,H2=4.4,H=H1+H2;
  const sill=(W,y0,y1)=>{for(let y=y0+.55;y<y1;y+=.55)b.box(0,y,.012,W,.03,.02,os,'paint')};
  const ala=(W,n,calle)=>{planta(b,W,n,{alto:H1,o:2.3,h:3.9,col:gr,arco:true,cerco:cl,carp:0x3a3f42,vidrio:'glass',tono:0xa9bfc0});if(calle)for(let i=0;i<n;i++)b.box(-W/2+(i+.5)*W/n,3.5,.2,2.3,.7,.5,[0x1f6b4a,0xa8302b,0x2a5d9c][i%3],'paint');sill(W,0,H);faja(b,W,H1,.3,.25,cl);planta(b,W,n,{y:H1,alto:H2,o:1.5,base:.3,h:2.7,col:gr,cerco:cl,carp:0xeae6da});for(let i=0;i<n;i++){const x=-W/2+(i+.5)*W/n;b.box(x,H1+.2,.5,2.5,.18,1,cl,'paint');b.box(x,H1+1.15,.95,2.5,.07,.07,0x2b2e30,'metal');for(let k=0;k<=8;k++)b.box(x-1.2+k*.3,H1+.7,.95,.04,.9,.04,0x2b2e30,'metal')}b.at(0,H,0,0,()=>alero(b,W,.2,1,tej,0x5f4a35))};
  sitio(b,r,()=>{
    for(const s of [-1,1])lado(b,r,s,()=>{
      const A=(d-C)/2;for(const k of [-1,1])b.at(k*(C/2+A/2),0,0,0,()=>ala(A,6,s<0));
      if(s>0){b.at(0,0,0,0,()=>ala(C,2,false));return}
      b.at(0,0,1.8,0,()=>{const h=14.6,o=8,y1=9.4;for(const k of [-1,1])b.box(k*(C/2-(C-o)/4),h/2,-.6,(C-o)/2,h,2.4,gr,'paint');b.box(0,y1+(h-y1)/2,-.6,o,h-y1,2.4,gr,'paint');sill(C,0,h);cortina(b,o,y1,{z:-.5,m:1.6,t:1.55,col:0x23282b,tono:0x5f7f92});for(const k of [-1,1])b.box(k*(o/2+.2),y1/2,.65,.4,y1,.3,cl,'paint');b.box(0,y1+.2,.65,o+.8,.4,.3,cl,'paint');
        b.at(0,0,.62,0,()=>{reloj(b,0,10.9,.06,1.7,minuto);for(let i=0;i<6;i++){const x=(i-2.5)*1.5;b.wall(x,13.1,.03,.85,1.9,0x3d4a50,'window');b.box(x,14.15,.08,1.2,.2,.24,cl,'paint')}b.box(0,12,.08,10,.22,.4,cl,'paint')});marquesina(b,o+2,4.1,3,0x6f8288);letras(b,-.8,4.75,2.9,6,1,'OURENSE','#5d7078');admin(b,4,4.7,2.9,.8,'#5d7078','#35c08a');b.at(0,h,.6,0,()=>alero(b,C,.2,1.5,tej,0x5f4a35))});
      b.at(0,0,0,0,()=>{});
    });
    for(const s of [-1,1])testero(b,r,s,()=>ala(w,3,false));
    b.at(0,0,0,0,()=>tejado(b,w+1.4,d+1.4,H+.1,2.6));b.box(0,12.1,0,w+1.4,5,C-.4,gr,'paint');b.at(0,0,0,0,()=>tejado(b,w+4.4,C+2,14.5,2));techo(b,w,d,H1-.2);
  });
}

// ---------- Mérida: ladrillo claro con dos órdenes de arcos de cerco blanco y marquesina de vidrio oscuro.
function merida(base,b,layout,r){
  const {w,d}=r,la=0xcf9f76,bl=0xf3efe6,C=26,H=9.4,HC=11.6;
  const paño=(W,n,h)=>{planta(b,W,n,{alto:4.7,o:1.9,h:3.7,col:la,arco:true,cerco:bl,carp:0x2b3033,vidrio:'glass',tono:0xa9bfc0});planta(b,W,n,{y:4.7,alto:h-4.7,o:1.9,base:.9,h:2.9,col:la,arco:true,cerco:bl,carp:0x2b3033});for(let i=0;i<n;i++)for(const k of [-1,1])b.box(-W/2+(i+.5)*W/n+k*1.12,6.5,.06,.36,1.9,.18,bl,'paint');for(let y=.35;y<h;y+=.35)b.box(0,y,.006,W,.02,.01,0xa97c58,'paint');b.box(0,h+.1,0,W+.2,.3,.9,0xb98a66,'paint')};
  sitio(b,r,()=>{
    for(const s of [-1,1])lado(b,r,s,()=>{const A=(d-C)/2;for(const k of [-1,1])b.at(k*(C/2+A/2),0,0,0,()=>paño(A,9,H));b.at(0,0,1.4,0,()=>{paño(C,7,HC);for(const k of [-1,1])b.at(k*C/2,0,-.9,k*pi/2,()=>b.box(0,HC/2,-.2,1.8,HC,.4,la,'paint'));if(s<0){letras(b,-1.6,10.4,.12,6,1.1,'MÉRIDA','#b98a66');admin(b,3.9,10.35,.12,.9,'#b98a66','#0f5f45');b.box(0,3.5,2.6,17,.16,5,0x3b4649,'glass');b.box(0,3.6,2.6,17.2,.2,.2,0x23302f,'metal');for(const x of [-8.4,-2.8,2.8,8.4]){b.column(x,1.75,4.8,.12,3.5,0x23302f);b.beam([x,3.5,.1],[x,3.5,5.1],.14,.24,0x23302f)}}})});
    for(const s of [-1,1])testero(b,r,s,()=>paño(w,4,H));b.box(0,H+.1,0,w-.5,.3,d-.5,0xa98f78,'paint');b.box(0,HC-.6,0,w+.6,2,C-.4,la,'paint');techo(b,w,d,4.6);
  });
}

// ---------- Jaén: volumen ciego de hormigón claro, galería de huecos cuadrados y acceso bajo dintel.
function jaen(base,b,layout,r){
  const {w,d}=r,ho=0xe3cfb4,os=0xc0a888,K=14,H=8.4,HK=13.5;
  sitio(b,r,()=>{
    testero(b,r,-1,()=>{
      const L=w-K,x=K/2,k=-w/2+K/2;b.box(k,HK/2,-1.4,K,HK,6,ho,'paint');juntas(b,K,HK,3.5,2.25,os,{x:k,z:1.62});admin(b,k-1.6,11,1.68,1.9,'#e3cfb4');
      const n=12,B=L/n;b.box(x,H-.5,0,L,1,1.4,ho,'paint');b.box(x,4.6,0,L,1.1,1.4,ho,'paint');for(let i=0;i<=n;i++)b.box(x-L/2+i*B,H/2,0,.75,H,1.4,ho,'paint');for(let i=0;i<n;i++){const q=x-L/2+(i+.5)*B;b.wall(q,6.4,-.5,B-.75,2.5,0x3d4a50,'window');b.wall(q,2,-.5,B-.75,4,0xa9bfc0,'glass');b.box(q,2,-.45,.1,4,.12,0x3a3f42,'metal')}
      const e=.6;b.box(e,4.9,2.4,11,2.2,3.6,os,'paint');for(const q of [-1,1])b.box(e+q*4.9,1.9,3.4,1,3.8,1.2,os,'paint');letras(b,e-1.4,4.9,4.24,5.2,1.1,'JAÉN','#c0a888','#3d4144');admin(b,e+3.2,4.85,4.24,.95,'#c0a888');b.box(e,8.7,.3,12.5,3.6,1.6,ho,'paint');span(e-5.4,e+5.4,1.2,q=>b.box(q,8.6,1.2,.3,2.9,.5,os,'paint'));
    });
    for(const s of [-1,1])lado(b,r,s,()=>{planta(b,d,6,{alto:H,o:2.4,base:1,h:2.6,col:ho,carp:0x3a3f42});juntas(b,d,H,4.4,2.1,os)});testero(b,r,1,()=>{planta(b,w,14,{alto:5,o:3.2,h:4,col:ho,vidrio:'glass',tono:0xa9bfc0});b.box(0,6.7,-.3,w,3.4,.6,ho,'paint')});
    b.box(0,H,0,w-.5,.3,d-.5,0xbfb3a0,'paint');techo(b,w,d,4.9,0xf0e6d6);
  });
}

// ---------- Ferrol: cuerpo blanco con tres celosías oscuras, alas de ventana corrida y porche continuo.
function ferrol(base,b,layout,r){
  const {w,d}=r,bl=0xf3f3ef,pz=0x4a4e54,C=15.5,A=(w-C)/2,H=7.4;
  sitio(b,r,()=>{
    for(const s of [-1,1])testero(b,r,s,()=>{
      for(const k of [-1,1])b.at(k*(C/2+A/2),0,0,0,()=>{cortina(b,A,3.5,{z:-.6,m:2.4,t:2.3});for(let i=0;i<=6;i++)b.box(-A/2+i*A/6,1.9,0,.6,3.8,.6,0xcfcabd,'paint');b.box(0,4.1,.2,A,.7,1,bl,'paint');planta(b,A,9,{y:4.4,alto:3,o:1.9,base:.7,h:1.7,col:bl,carp:0x3a3f42});b.box(0,H+.1,.3,A,.3,1.4,bl,'paint')});
      if(s>0){b.box(0,5.9,-.3,C,3.6,.6,bl,'paint');cortina(b,C,4.2,{z:-.3});return}
      b.at(0,0,1.6,0,()=>{const h=12.4;b.box(0,4.2+(h-4.2)/2,-2,C,h-4.2,5,bl,'paint');for(const k of [-1,1])b.box(k*(C/2-.5),2.1,-.4,1,4.2,1.6,0xcfcabd,'paint');cortina(b,C-2,4,{z:-.5,m:2.2});for(const x of [-4.6,0,4.6]){b.box(x,7.8,.52,3.3,5.6,.1,0x54585a,'paint');for(let i=0;i<9;i++)for(let j=0;j<7;j++)b.box(x-1.38+j*.46+(i%2?.12:-.12),5.35+i*.62,.62,.34,.16,.16,0xa9aba6,'paint');for(const k of [-1,1])b.box(x+k*1.8,7.8,.6,.3,6.2,.3,bl,'paint')}
        letras(b,-1.7,11.6,.56,6.4,1.1,'FERROL','#f3f3ef','#3f464c');admin(b,4,11.55,.56,.95,'#f3f3ef');b.box(0,h+.1,-2,C+1,.3,6,bl,'paint');tronco(b,0,-2,h+.2,C+.6,5.6,C*.5,.6,1.5,pz);b.box(0,4.1,1.4,C+1,.35,3.4,bl,'paint')});
    });
    for(const s of [-1,1])lado(b,r,s,()=>{planta(b,d,6,{alto:4.3,o:2,base:1,h:2.4,col:bl,carp:0x3a3f42});planta(b,d,6,{y:4.3,alto:3.1,o:1.9,base:.7,h:1.7,col:bl,carp:0x3a3f42})});
    b.at(0,0,0,pi/2,()=>tejadoPizarra(b,d+1.2,w+1.2,H+.2,2.2,pz));b.box(0,(H+12)/2,0,C-.4,12-H,d-3,bl,'paint');tronco(b,0,0,12,C+.4,d-2,C*.5,2,1.6,pz);techo(b,w,d,4.1);
  });
}
function tejadoPizarra(b,w,d,y,h,col){tronco(b,0,0,y,w,d,.4,Math.max(1,d-w),h,col)}

// ---------- Príncipe Pío: cabecera blanca entre dos torres con cúpula, arco central con reloj y marquesina de hierro.
function principePio(base,b,layout,r,minuto){
  const {w,d}=r,bl=0xefebe1,cl=0xddd7c8,pz=0x6f777c,T=11,H=10.5,V=15,W=w-2*T;
  const torre=(x,z)=>b.at(x,0,z,0,()=>{
    for(const [X,Z,g] of [[0,T/2,0],[0,-T/2,pi],[T/2,0,pi/2],[-T/2,0,-pi/2]])b.at(X,0,Z,g,()=>{planta(b,T,1,{alto:5.6,o:3,h:4.6,col:bl,arco:true,cerco:cl,carp:0x3a4440});faja(b,T,5.6,.3,.3,cl);planta(b,T,3,{y:5.6,alto:4.9,o:1.5,base:.8,h:3,col:bl,arco:true,cerco:cl,carp:0x3a4440});cornisa(b,T,10.7,cl,.7);planta(b,T-1,3,{y:11.3,alto:4,o:1.4,base:.6,h:2.5,col:bl,arco:true,cerco:cl,carp:0x3a4440});cornisa(b,T-1,15.4,cl,.6);for(const k of [-1,1])sillares(b,k*(T/2-.5),0,10.5,cl,1,.2);balaustrada(b,T,11.2,bl,0,.1,3.4)});
    b.box(0,15.8,0,T-.6,.4,T-.6,cl,'paint');b.column(0,17,0,T*.4,2.2,bl);b.ball(0,18,0,T*.84,7.6,T*.84,pz,'paint','ball');for(let i=0;i<12;i++){const a=i/12*2*pi;for(let k=0;k<6;k++){const t=k/6*pi/2,u=(k+1)/6*pi/2,R=T*.43;b.beam([Math.cos(a)*R*Math.cos(t),18+3.85*Math.sin(t),Math.sin(a)*R*Math.cos(t)],[Math.cos(a)*R*Math.cos(u),18+3.85*Math.sin(u),Math.sin(a)*R*Math.cos(u)],.14,.14,cl,'paint')}}b.column(0,22.6,0,.7,1.8,bl);b.ball(0,23.7,0,1.7,1.3,1.7,pz,'paint','ball');b.column(0,24.9,0,.06,1.6,0x3a4440);
  });
  sitio(b,r,()=>{
    for(const k of [-1,1])torre(k*(w/2-T/2),-d/2+T/2-1.5);
    testero(b,r,-1,()=>{
      const A=(W-V)/2;for(const k of [-1,1])b.at(k*(V/2+A/2),0,0,0,()=>{planta(b,A,2,{alto:H,o:3.4,h:5.2,col:bl,carp:0x3a4440,vidrio:'glass',tono:0xa9bfc0});b.box(0,7.8,.06,A,2.6,.14,cl,'paint');for(let i=0;i<4;i++)b.wall(-A/2+(i+.5)*A/4,7.8,.15,1.4,1.9,0x3d4a50,'window');for(let i=0;i<=2;i++)for(const q of i===1?[-.5,.5]:[0])columna(b,-A/2+(i?i===2?A-.5:A/2:.5)+q,.5,0,H-.4,.32,bl);cornisa(b,A,H+.15,cl,.7);balaustrada(b,A,H+.75,bl,0,0,A/3)});
      b.at(0,0,1.2,0,()=>{const R=5.6,y=8.4;b.box(0,6.9,-.4,V,.9,1,cl,'paint');for(let i=0;i<3;i++)cortina(b,3.6,6.4,{x:(i-1)*4.3,z:-.4,m:1.2,t:2.2,col:0x3a4440});for(let i=0;i<=3;i++)b.box((i-1.5)*4.3,3.3,-.2,.8,6.6,1,bl,'paint');for(const k of [-1,1])b.box(k*(V/2-.6),y/2+1,-.3,1.4,y+4,1.6,bl,'paint');abanico(b,0,y-1,R,-.3,0x3a4440,0x6d8792,'window');arcada(b,0,y-1,R,.1,bl,{g:1.1,sale:1.2});b.box(0,y+6.2,0,V*.5,.8,1.4,cl,'paint');reloj(b,0,y+1.4,.3,2.8,minuto);b.ball(0,y+7.2,0,2,1.8,1,cl,'paint');b.sign(0,6.9,.14,11,.66,'ESTACIÓN DEL NORTE',0,{bg:'#ddd7c8',fg:'#4b4438',fontSize:.84,weight:740})});
      b.box(0,5.6,3.4,W,.2,4.6,0x3a4440,'metal');span(-W/2,W/2,.55,x=>b.box(x,5.3,5.7,.3,.5,.05,0x3a4440,'metal'));span(-W/2+1.5,W/2-1.5,5,x=>b.tube([x,8,.3],[x,5.7,5.4],.05,0x3a4440));
    });
    for(const s of [-1,1])lado(b,r,s,()=>{planta(b,d,12,{alto:H,o:3,h:6.4,col:bl,arco:true,cerco:cl,carp:0x3a4440});cornisa(b,d,H+.15,cl,.6);balaustrada(b,d,H+.75,bl,0,0,6)});
    testero(b,r,1,()=>{planta(b,w,9,{alto:H,o:4,h:7,col:bl,arco:true,cerco:cl,carp:0x3a4440,vidrio:'glass',tono:0xa9bfc0});cornisa(b,w,H+.15,cl,.5)});
    b.at(0,0,T/2,0,()=>{const q=w/2-1,y=H+.5,h=5,e=d/2-T/2-.5;for(const s of [-1,1]){const P=[[s*q,y,e],[s*q,y,-e],[0,y+h,-e],[0,y+h,e]];b.panel(s>0?P:P.reverse(),0x8b9397,'corrugated')}for(const s of [-1,1]){const P=[[-q,y,s*e],[q,y,s*e],[0,y+h,s*e]];b.panel(s>0?P:P.reverse(),0x6d8792,'window')}});techo(b,w,d,H-.3);
  });
}
// El edificio de ladrillo del paseo de la Florida, adosado a la nave.
function florida(base,b,layout,r,minuto){
  const ro=0xb4604c,bl=0xf3eee2,L=86,n=15,H1=6,H2=5;
  b.at(r.x+r.w/2+6.4,r.y,r.z+r.d*.06,pi/2,()=>{
    planta(b,L,n,{alto:H1,o:3.1,h:4.9,col:ro,arco:true,cerco:bl,carp:0x3a4440,vidrio:'glass',tono:0xa9bfc0,luz:true});for(let i=0;i<=n;i++){sillares(b,-L/2+i*L/n,0,H1+H2,bl,.9,.16)}b.box(0,.5,.08,L,1,.24,0xc9c1b2,'paint');faja(b,L,H1,.6,.4,bl);planta(b,L,n,{y:H1,alto:H2,o:1.7,base:1,h:2.9,col:ro,cerco:bl,carp:0xece8de});cornisa(b,L,H1+H2+.2,bl,.7);
    b.panel([[-L/2,11.9,.6],[L/2,11.9,.6],[L/2-1.2,14.6,-1.4],[-L/2+1.2,14.6,-1.4]],0xa9654a,'clay');for(let i=0;i<n;i++)if(Math.abs(i-7)>1&&i%2){const x=-L/2+(i+.5)*L/n;b.box(x,13.2,0,1.9,2.4,1.6,bl,'paint');b.wall(x,13.2,.82,1.1,1.6,0x3d4a50,'window');b.ball(x,14.5,.1,1.9,1,1.5,bl,'paint')}
    b.box(0,13.3,.5,11,2.6,1.2,bl,'paint');for(const k of [-1,1])b.ball(k*5.6,13,.5,2.6,2,1,bl,'paint');arcada(b,0,15,1.8,.5,bl,{g:.9,sale:1.3});reloj(b,0,14.9,1.2,2.4,minuto);b.ball(0,17.6,.5,1.6,1.4,1,bl,'paint');b.sign(0,12.6,1.12,10,.66,'PRÍNCIPE PÍO',0,{bg:'#f3eee2',fg:'#5b3a30',fontSize:.84,weight:760});
    b.box(0,11.7,-3.2,L,.3,6.2,0x9c8f7e,'paint');for(const k of [-1,1])b.at(k*L/2,0,-3.1,k*pi/2,()=>{planta(b,6.4,2,{alto:H1,o:1.8,h:4.3,col:ro,arco:true,cerco:bl,carp:0x3a4440});planta(b,6.4,2,{y:H1,alto:H2,o:1.4,base:1,h:2.7,col:ro,cerco:bl,carp:0xece8de});cornisa(b,6.4,H1+H2+.2,bl,.7)});
  });
  return false;
}

export const INTERIOR={
  '10600':{'Vestíbulo':valladolid},
  '30100':{'Vestíbulo':salamanca},
  '11600':{'Vestíbulo de Irun':irun},
  '61307':{'Vestíbulo de la plaza de México':cartagena},
  '30200':{'Edificio de viajeros':zamora},
  '10400':{'Edificio de viajeros':avila},
  '11014':{'Vestíbulo':burgos},
  '74200':{'Vestíbulo':huesca},
  '65300':{'Vestíbulo del Pintor Oliet':castello},
  '37300':{'Vestíbulo':puertollano},
  '15410':{'Vestíbulo de Sanz Crespo':gijon},
  '22100':{'Edificio de viajeros':ourense},
  '37500':{'Edificio de viajeros':merida},
  '03100':{'Vestíbulo':jaen},
  '21010':{'Vestíbulo':ferrol},
  '10000':{'Cuerpo de la antigua estación':principePio,'Galería de la antigua estación':florida}
};
