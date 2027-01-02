// Edificios de viajeros según fotografías: Xàtiva, Sagunt y Alcázar de San Juan.
import {span} from './geometry.js';
import {planta,faja,cornisa,reloj,techo,sillares,balaustrada,lado,testero,sitio,pi,admin,letras,cortina,juntas,arcada,cuerpo,calle,dosaguas} from './fachadas-piezas.js';

// ---------- Xàtiva: dos plantas en rosa asalmonado, recercados crema, frontón con volutas y pórtico rojo de entrada.
function xativa(base,b,layout,r,minuto){
  const {w,d}=r,ro=0xe09a7c,cr=0xf0e6cd,zo=0x8d9498,H1=4.3,H2=4.1,H=H1+H2,rojo='#c4262e';
  const cara=(L,n)=>{
    planta(b,L,n,{alto:H1,o:1.5,base:.05,h:3.1,col:ro,arco:true,cerco:cr,carp:0x3c4448,vidrio:'glass',tono:0x8fa4a8});b.box(0,H1,.05,L,.24,.24,cr,'paint');
    const B=L/n;for(let i=0;i<=n;i++){const x=-L/2+i*B,W=i&&i<n?B-2.1:(B-2.1)/2+.2,c=i===0?x+W/2:i===n?x-W/2:x;b.box(c,.45,.05,W,.9,.12,zo,'paint')}
    planta(b,L,n,{y:H1,alto:H2,o:1.15,base:.35,h:2.45,col:ro,carp:0x4a3a34,vidrio:'glass',tono:0x5f6a70});
    for(let i=0;i<n;i++){const x=-L/2+(i+.5)*B,y=H1+2.8;b.box(x,y+.22,.07,1.75,.44,.2,cr,'paint');for(const k of [-1,1])b.box(x+k*.76,y-.12,.07,.24,.5,.2,cr,'paint');b.box(x,H1+.3,.12,1.5,.1,.34,cr,'paint');b.box(x,H1+1.25,.2,1.3,.06,.05,0x2c2f31,'metal');span(x-.62,x+.62,.15,q=>b.box(q,H1+.8,.2,.03,.9,.03,0x2c2f31,'metal'))}
    for(const k of [-1,1])b.box(k*(L/2-.35),H/2,.06,.7,H,.16,cr,'paint');cornisa(b,L,H-.05,cr,.6)};
  calle(b,r,-1,()=>{
    cuerpo(b,0,0,d,w,(L,q)=>cara(L,q==='f'||q==='t'?18:3));
    dosaguas(b,d,w,H+.35,1.7,{col:0xc99a78,v:.5,muro:ro});
    b.at(6,0,w/2,0,()=>{b.box(0,H+1.35,-.1,12.4,1.7,.5,cr,'paint');b.box(0,H+2.3,-.05,13,.24,.8,cr,'paint');for(const k of [-1,1]){b.ball(k*6.7,H+.95,-.1,1.5,1.3,.5,cr,'paint');b.ball(k*6.3,H+1.7,-.1,.8,.8,.5,cr,'paint')}letras(b,-1.3,H+1.42,.17,5.4,1.15,'Xàtiva','#e6dbc0','#3a3f42');for(const x of [2.6,4.3]){b.ball(x,H+1.42,.16,1.35,1.35,.14,0xd06a3a,'paint');b.ball(x,H+1.42,.2,x>3?.75:.6,x>3?.75:.8,.14,0xf3eee0,'paint')}b.ball(4.3,H+1.42,.24,.42,.42,.14,0xd06a3a,'paint')});
    // Pórtico de granito y vigas rojas junto al quiosco, en el extremo de la plaza.
    b.at(-d/2+5.5,0,w/2+2.6,0,()=>{for(const x of [-6.2,-1.6,3]){b.box(x,3.4,0,1,6.8,.9,0xc9c8c2,'paint');juntas(b,1,6.8,2,.85,0xa7a69f,{x,z:.47})}for(const z of [0])b.box(-.6,6,z,12.4,.22,.22,0xb3262d,'metal');b.box(-.6,3.55,-.3,12.4,.85,.3,0xc4262e,'metal');b.box(-.6,3.7,-1.6,12.4,.14,2.4,0xb9bdbd,'metal');letras(b,.7,3.57,-.13,2.3,.6,'Xàtiva',rojo);admin(b,4.3,3.57,-.13,.56,rojo,'#ffffff');for(const x of [-4.4,-3.5])b.ball(x,3.57,-.14,.62,.62,.05,0xffffff,'paint');b.column(5.5,1.8,-.3,.09,3.6,0x5b6468,'metal')});
    b.at(0,0,-w/2,pi,()=>{for(const x of [-22,14])b.sign(x,4.9,.14,3,.6,'Xàtiva',0,{bg:rojo,fg:'#ffffff',fontSize:.8,weight:700});reloj(b,2,3.5,.45,.8,minuto)});
  });
  sitio(b,r,()=>techo(b,w,d,H1-.25));
}

// ---------- Sagunt: cuerpo central crema con hastial y óculo, recercados granates y alas con terraza de balaustres.
const cremaSagunt=0xf0e4c0,granate=0x7c2b2b,zocaloSagunt=0xd8d3c6;
const plantaSagunt=(b,L,n,alto,o,base,h,y=0)=>{planta(b,L,n,{y,alto,o,base,h,col:cremaSagunt,cerco:granate,carp:0x4a2422,vidrio:'glass',tono:0x7f939a});if(!y){const B=L/n;for(let i=0;i<=n;i++){const W=(i&&i<n?B-o-.5:(B-o)/2-.1),x=-L/2+i*B,c=i===0?x+W/2:i===n?x-W/2:x;if(W>.1)b.box(c,.5,.05,W,1,.12,zocaloSagunt,'paint')}}};
function sagunt(base,b,layout,r,minuto){
  const {w,d}=r,C=13.6,A=(d-C)/2,H1=4.4,H=8,rj='#c8242c';
  calle(b,r,1,()=>{
    for(const k of [-1,1])cuerpo(b,k*(C/2+A/2),-.4,A,w-.8,(L,q)=>{if((q==='d'&&k<0)||(q==='i'&&k>0))return;plantaSagunt(b,L,q==='f'||q==='t'?4:4,H1,1.15,1.15,1.7);b.box(0,H1-.1,.06,L,.26,.3,granate,'paint');for(const s of [-1,1])b.box(s*(L/2-.2),H1/2,.05,.4,H1,.14,granate,'paint');balaustrada(b,L,H1+.05,0xeee2bf,0,-.1,3)});
    for(const k of [-1,1])b.box(k*(C/2+A/2),H1-.1,-.4,A,.24,w-1.4,0xb0694a,'paint');
    cuerpo(b,0,.2,C,w+.6,(L,q)=>{
      const f=q==='f'||q==='t';if(!f){b.box(0,(H1+H)/2,-.3,L,H-H1,.5,cremaSagunt,'paint');b.box(0,H1/2,-.3,L,.01,.5,cremaSagunt,'paint');for(const x of [-2.6,2.6]){b.wall(x,H1+1.9,.02,1,1.7,0x3c4b52,'window');b.box(x,H1+1.9,.0,1.4,2.1,.02,granate,'paint')}return}
      plantaSagunt(b,L,5,H1,1.25,.05,2.7);plantaSagunt(b,L,5,H-H1,1.15,.9,1.9,H1);for(const s of [-1,1])b.box(s*(L/2-.28),H/2,.07,.56,H,.18,granate,'paint');
      b.panel([[-L/2,H,0],[L/2,H,0],[0,H+3.4,0]],cremaSagunt,'paint');for(const s of [-1,1])b.beam([s*(L/2+.5),H-.2,.3],[0,H+3.42,.3],.14,.42,granate);b.box(0,H,.03,L,.12,.1,granate,'paint');
      if(q==='f'){letras(b,-4.3,H+.1,.12,3.3,1,'Sagunt',rj);admin(b,0,H+.1,.12,.8,'#e3d6b0','#3d4a47');b.sign(4.3,H+.1,.12,3.3,1,'R  C',0,{bg:rj,fg:'#ffffff',fontSize:.8,weight:800});reloj(b,0,H+1.75,.1,1.25,minuto)}else reloj(b,0,H+1.5,.1,1,minuto);
    });
    b.at(0,0,.2,pi/2,()=>dosaguas(b,w+.6,C,H,3.4,{col:0xbb8a68,v:.45}));
  });
  sitio(b,r,()=>techo(b,w-1,d,H1-.35));
}
// Ala del paso inferior, con la misma terraza de balaustres y puertas de vidrio.
function saguntPaso(base,b,layout,r){
  const {w,d}=r,H=r.h-1;
  calle(b,r,1,()=>{cuerpo(b,0,0,d,w,(L,q)=>{if(q==='f'){const V=8;for(const k of [-1,1])b.at(k*(V/2+(L-V)/4),0,0,0,()=>plantaSagunt(b,(L-V)/2,2,H,1.5,1.2,1.7));b.box(0,(3.1+H)/2,-.3,V,H-3.1,.6,cremaSagunt,'paint');cortina(b,V,3.1,{z:-.2,m:1.6,t:2.5,col:0x6a2a28});b.sign(0,3.75,.04,2.6,.62,'Sagunt',0,{bg:'#c8242c',fg:'#ffffff',fontSize:.8,weight:700})}else plantaSagunt(b,L,q==='t'?6:3,H,1.5,1.2,1.7);
    b.box(0,H-.1,.06,L,.26,.3,granate,'paint');for(const s of [-1,1])b.box(s*(L/2-.2),H/2,.05,.4,H,.14,granate,'paint');balaustrada(b,L,H+.05,0xeee2bf,0,-.1,3)});b.box(0,H-.06,0,d-.8,.22,w-.8,0xb0694a,'paint')});
  sitio(b,r,()=>techo(b,w,d,H-.35));
}

// ---------- Alcázar de San Juan: ladrillo, sillares blancos, azulejo amarillo en las enjutas y reloj sobre la cornisa.
const ladA=0xd99a7a,colA=0xb5603f,piA=0xefe8d8,azA='#e6dd8e';
function ventanaA(b,x,y,w,h){b.box(x,y+h/2,.0,w+.5,h+.3,.12,piA,'paint');b.wall(x,y+h/2,.075,w,h,0x40545e,'window');b.box(x,y+h/2,.09,.07,h,.05,0xe9e6de,'metal');b.box(x,y+h*.66,.09,w,.06,.05,0xe9e6de,'metal');b.box(x,y-.14,.12,w+.8,.2,.36,piA,'paint');for(const k of [-1,1])for(const q of [0,1])b.box(x+k*(w/2+.3),y+q*h*.5+.3,.06,.34,.4,.16,piA,'paint');arcada(b,x,y+h-.35,w/2+.1,.08,piA,{g:.24,sale:.24,n:9});b.box(x,y+h+.52,.1,.3,.44,.3,piA,'paint')}
function cenefa(b,L,y){b.box(0,y,.0,L,.9,.16,piA,'paint');b.box(0,y,.06,L-.5,.56,.1,0xddd68c,'paint');span(-L/2+.6,L/2-.6,.62,x=>{b.ball(x,y,.11,.34,.3,.03,0x5f9a86,'paint');b.box(x+.31,y,.11,.05,.34,.03,0x6b84b4,'paint')})}
// Un tramo de fachada entre pilastras; puertas=true abre los tres grandes arcos.
function tramoA(b,L,n,puertas,H,plano=false){
  const H1=5.1,B=L/n;
  if(puertas)planta(b,L,n,{alto:H1,o:2.6,base:.05,h:3.75,col:colA,lad:ladA,arco:true,cerco:piA,carp:0xa87a2e,vidrio:'glass',tono:0x9fb2b0,luz:true});
  else{b.box(0,H1/2,-.27,L,H1,.5,colA,'paint');b.wall(0,H1/2,.012,L,H1,ladA,'brick');b.wall(0,H1/2,-.54,L,H1,0xeee8db,'paint',pi);for(let i=0;i<n;i++)if(!plano)ventanaA(b,-L/2+(i+.5)*B,1.35,1.3,1.5)}
  b.box(0,(H1+H)/2,-.27,L,H-H1,.5,colA,'paint');b.wall(0,(H1+H)/2,.012,L,H-H1,ladA,'brick');
  for(let i=0;i<n;i++)ventanaA(b,-L/2+(i+.5)*B,H1+1.35,1.25,1.9);
  // Enjutas de azulejo sobre la línea de arcos.
  if(!plano){for(let i=0;i<=n;i++)for(const s of [-1,1]){const x=-L/2+i*B,lim=Math.min(B*.46,1.9);if((i===0&&s<0)||(i===n&&s>0))continue;b.panel(s>0?[[x+.12,4,.04],[x+lim,4.72,.04],[x+.12,4.72,.04]]:[[x-lim,4.72,.04],[x-.12,4,.04],[x-.12,4.72,.04]],0xe0d98c,'paint');b.beam([x+s*.1,3.94,.06],[x+s*lim,4.74,.06],.1,.1,piA);for(const q of [.35,.75])b.ball(x+s*lim*q,4.58-.16*(1-q),.05,.3,.18,.03,0x5f9a86,'paint')}b.box(0,4.82,.06,L,.18,.2,piA,'paint')}
  b.box(0,H1+.16,.07,L,.2,.24,piA,'paint');b.box(0,.4,.07,L,.8,.2,0xcfc8b8,'paint');
}
function alcazar(base,b,layout,r,minuto){
  const {w,d}=r,H=9.2,T=[7.2,11.4,7.2];T.push(d-T[0]-T[1]-T[2]);
  calle(b,r,-1,()=>{
    b.at(0,0,w/2,0,()=>{let x=-d/2;for(const [i,L] of T.entries()){const c=x+L/2,cen=i===1;b.at(c,0,cen?.5:0,0,()=>{const h=cen?H+.5:H;tramoA(b,L,cen?3:i===3?3:2,cen,h,i===3);cornisa(b,L,h,piA,.5);b.at(0,0,0,0,()=>cenefa(b,L,h+1));b.box(0,h+1.5,0,L+.2,.18,.5,piA,'paint');for(const s of [-1,1])sillares(b,s*(L/2-.45),.8,h-.9,piA,.9,.26);
        if(cen){b.sign(-.6,5.87,.2,7.6,.74,'ALCÁZAR DE SAN JUAN',0,{bg:'#8e4630',fg:'#ffffff',recorte:true,fontSize:.86,weight:800});admin(b,4.1,5.87,.2,.56,'#8e4630','#4fd09b');b.box(0,h+1.75,0,1.6,.4,.5,piA,'paint');b.at(0,h+2.9,0,0,()=>{b.ball(0,0,0,1.9,1.9,.3,0x26343f,'metal');reloj(b,0,0,.2,1.55,minuto)})}});x+=L}});
    b.at(0,0,-w/2,pi,()=>andenA(b,d,7,minuto));
  });
  sitio(b,r,()=>{for(const s of [-1,1])testero(b,r,s,()=>{b.box(0,H/2,-.3,w,H,.5,colA,'paint');b.wall(0,H/2,.012,w,H,ladA,'brick');for(const x of [-w*.25,w*.25])ventanaA(b,x,6.45,1.25,1.9);cornisa(b,w,H,piA,.5)});b.box(0,H+.1,0,w-.6,.3,d-.6,0x9a938a,'paint');techo(b,w,d,4.9)});
}
// Lado de vías: naranja sobre zócalo blanco y gris, con pilastras y puertas de arco rebajado.
function andenA(b,L,n,minuto,H=9.2,rot=true){
  const or=0xc9683a,bl=0xf0ece2,gr=0x8f989c,B=L/n;
  planta(b,L,n,{alto:4.9,o:1.6,base:.05,h:3.5,col:or,cerco:bl,carp:0x26302f,vidrio:'glass',tono:0x8fa3a6});for(let i=0;i<=n;i++){const x=-L/2+i*B,c=i===0?x+.5:i===n?x-.5:x;b.box(c,2.45,.05,1,4.9,.14,bl,'paint');b.box(c,.4,.08,1.02,.8,.16,gr,'paint')}
  if(H>5.5)planta(b,L,n,{y:4.9,alto:H-4.9,o:1.2,base:1,h:1.9,col:or,cerco:bl,carp:0x26302f,vidrio:'glass',tono:0x6f8790});cornisa(b,L,H,bl,.4);
  if(rot)for(const x of L>40?[-L*.3,L*.12]:[-B*1.5]){b.sign(x,4.1,.5,3.6,.6,'Alcázar de San Juan',0,{bg:'#3c4244',fg:'#ffffff',fontSize:.74,weight:600});reloj(b,x+4,3.6,.45,.8,minuto)}
}
function alcazarAla(base,b,layout,r,minuto){
  const {w,d}=r,H=9.2;
  sitio(b,r,()=>{
    for(const s of [-1,1])testero(b,r,s,()=>{const n=4,B=w/n;for(let i=0;i<n;i++)b.at(-w/2+(i+.5)*B,0,0,0,()=>{tramoA(b,B,2,false,H,true);for(const x of [-B/4,B/4]){b.ball(x,2.2,.02,1.5,1.5,.22,piA,'paint');b.ball(x,2.2,.08,1.05,1.05,.2,0x40545e,'window')}});for(let i=0;i<=n;i++)sillares(b,Math.max(-w/2+.45,Math.min(w/2-.45,-w/2+i*B)),.8,H-.9,piA,.8,.26);cornisa(b,w,H,piA,.5);cenefa(b,w,H+1);b.box(0,H+1.5,0,w+.2,.18,.5,piA,'paint')});
    lado(b,r,-1,()=>{tramoA(b,d,3,true,H);for(const k of [-1,1])sillares(b,k*(d/2-.45),.8,H-.9,piA,.9,.26);cornisa(b,d,H,piA,.5);cenefa(b,d,H+1)});lado(b,r,1,()=>andenA(b,d,3,minuto,H,false));
    b.box(0,H+.1,0,w-.6,.3,d-.6,0x9a938a,'paint');techo(b,w,d,4.9);
  });
}
// Fonda y dependencias de la isleta: nave larga de una planta con teja.
function alcazarIsleta(base,b,layout,r,minuto){
  const {w,d}=r,H=5.4;
  calle(b,r,1,()=>{for(const s of [-1,1])b.at(0,0,s*w/2,s>0?0:pi,()=>andenA(b,d,30,minuto,H,true));for(const s of [-1,1])b.at(s*d/2,0,0,s*pi/2,()=>andenA(b,w,2,minuto,H,false));dosaguas(b,d,w,H+.3,2.2,{col:0xbb8a68,v:.4,muro:0xc9683a})});
  sitio(b,r,()=>techo(b,w,d,4.7));
}

export const LEVANTE={
  '64100':{'Edificio de viajeros':xativa},
  '65200':{'Edificio de viajeros':sagunt,'Acceso al paso inferior':saguntPaso},
  '60400':{'Taquillas':alcazar,'Pabellón de acceso':alcazarAla,'Pabellón de la isleta':alcazarIsleta}
};
