// Edificios según fotografías: Badajoz, Huelva, Algeciras y Ronda.
import {span} from './geometry.js';
import {planta,faja,cornisa,reloj,relojDePared,techo,lado,testero,sitio,pi,admin,letras,cortina,juntas,calle,cuerpo,dosaguas,ventanaArco,muroArcos} from './fachadas-piezas.js';

// ---------- Badajoz: bloque central de piedra clara con celosía de lamas y alas de listones blancos sobre madera.
function badajoz(base,b,layout,r,minuto){
  const {w,d}=r,pd=0xded8ca,ju=0xb9b2a2,ho=0xd2cfc7,ma=0xb98a5e,C=23,H=11.2,h=6.4,M=3.1,A=(d-C)/2;
  const lamas=(x,W,y0,y1,z,p,col=0xf2f1ec)=>{const n=Math.round(W/p);for(let i=0;i<=n;i++)b.box(x-W/2+i*W/n,(y0+y1)/2,z,.1,y1-y0,.34,col,'paint')};
  calle(b,r,1,()=>{
    b.at(0,0,w/2,0,()=>{
      for(const k of [-1,1])b.at(k*(C/2+A/2),0,0,0,()=>{
        const n=6,B=A/n;for(let i=0;i<=n;i++)b.box(-A/2+i*B+(i===0?.55:i===n?-.55:0),M/2,-.3,i&&i<n?1.9:1.1,M,.6,ho,'paint');for(let i=0;i<n;i++)cortina(b,B-1.7,M,{x:-A/2+(i+.5)*B,z:-.45,m:1.4,t:2.4,tono:0x5d7077,col:0x25292b});
        b.box(0,(M+h)/2,-.45,A,h-M,.5,ma,'paint');for(let i=0;i<4;i++)b.wall(-A/2+(i+.5)*A/4,h-.75,-.18,1.9,.5,0x2c3a40,'window');lamas(0,A-.2,M,h,0,k>0?.95:.55);b.box(0,h+.08,-.1,A+.1,.18,.8,0x3a3e40,'metal');b.box(0,M-.02,-.1,A,.14,.7,0x3a3e40,'metal');
        if(k>0){const t='BADAJOZ';[...t].forEach((c,i)=>b.sign(-A/2+1.9+i*2.35,4.35,.22,1.9,1.9,c,0,{fg:'#2b2521',fontSize:1,weight:600,recorte:true}))}else admin(b,2,4.6,.24,1.5,null,'#17795a');
      });
      b.at(0,0,.5,0,()=>{b.box(0,(3.5+H)/2,-.5,C,H-3.5,1,pd,'paint');juntas(b,C,H-3.5,2.3,.72,ju,{y:3.5,z:.01});for(const k of [-1,1])b.box(k*(C/2-1.4),1.75,-.5,2.8,3.5,1,pd,'paint');
        cortina(b,C-5.6,3.45,{z:-.7,m:2,t:2.5,tono:0x6d8389,col:0x25292b});b.box(0,7.35,.03,13,5.1,.06,0x4a555a,'paint');b.box(0,7.35,.02,13.4,5.5,.04,0xefece4,'paint');lamas(0,12.6,4.95,9.75,.2,.62);
        b.box(0,3.75,2,C-4,.24,4.2,0xe2e3df,'metal');for(const k of [-1,1])for(const z of [3.4])b.column(k*7.6,1.85,z,.09,3.7,0x5b6266);b.at(-C/2+2.3,8.6,0,0,()=>relojDePared(b,0,0,.06,1.15,minuto))});
    });
    b.at(0,0,-w/2,pi,()=>{const n=15,B=d/n;for(let i=0;i<=n;i++)b.box(-d/2+i*B,M/2,-.3,2,M,.6,0xe3c49b,'paint');for(let i=0;i<n;i++)b.wall(-d/2+(i+.5)*B,M/2,-.3,B-2,M,0x5d7077,'glass');b.box(0,(M+h)/2,-.3,d,h-M,.6,0xe3c49b,'paint');b.box(0,(h+H)/2,-.5,C,H-h,1,pd,'paint');juntas(b,C,H-h,2.3,.72,ju,{y:h,z:.01})});
    for(const k of [-1,1]){b.at(k*C/2,0,.25,k*pi/2,()=>{b.box(0,(h+H)/2,-.3,w+.4,H-h,.6,pd,'paint');juntas(b,w,H-h,2.3,.72,ju,{y:h,z:.01})});b.at(k*d/2,0,0,k*pi/2,()=>{b.box(0,h/2,-.3,w,h,.6,ho,'paint');lamas(0,w-.3,M,h,.1,.55)});b.box(k*(C/2+A/2),h+.02,0,A,.16,w-.4,0xc9ccca,'metal')}
    b.box(0,H+.05,.2,C,.2,w+.6,0xd6d1c5,'paint');
  });
  sitio(b,r,()=>techo(b,w,d,M+1.6));
}

// ---------- Huelva: caja de tablas de madera en voladizo sobre el vidrio y pórtico blanco con paños de teja.
function huelva(base,b,layout,r){
  const {w,d}=r,H=8.2,M=3.9,bl=0xe9e8e3,te=0x96402a,T=[0x7b4a34,0xa9744c,0xc39468,0x5f3b2c],L=w/2+2;
  let s=11;const a=()=>(s=(s*57+29)%991)/991;
  const tablas=(W,y0,y1)=>{b.wall(0,(y0+y1)/2,-.75,W,y1-y0,0x5b4438,'paint');for(let y=y0+.1,f=0;y<y1;y+=.27,f++){let x=-W/2-a()*3;while(x<W/2){const l=2.4+a()*3.6,x0=Math.max(-W/2,x),x1=Math.min(W/2,x+l);if(x1-x0>.3&&a()>.13)b.box((x0+x1)/2,y,-.1-(f%2)*.16,x1-x0-.05,.13,.16,T[Math.floor(a()*4)],'paint');x+=l+.1}}span(-W/2+.2,W/2-.2,2.2,q=>b.box(q,(y0+y1)/2,-.4,.1,y1-y0,.14,0x3a2f2a,'metal'))};
  const atras=()=>{b.box(0,2.9,-.3,w,5.8,.6,bl,'paint');for(let i=0;i<7;i++)b.wall(-w/2+(i+.5)*w/7,2.2,.02,1.3,2.2,0x3b4a50,'window')};
  sitio(b,r,()=>{
    testero(b,r,-1,()=>{
      b.at(-w/4+1,0,1.2,0,()=>tablas(L+2,M,H));cortina(b,L-.6,M,{x:-w/2+L/2,m:2.1,t:2.7,tono:0x6b838a,col:0x2b3032});for(let i=0;i<4;i++)b.column(-w/2+2+i*8,M/2,1.5,.26,M,0xd8d5cd,'paint');
      const P=w/2-2,px=w/2-P/2;b.at(w/4+P/2-P/2+1,0,-1.5,0,()=>tablas(P+1,M+1,H));
      b.at(px,0,1.6,0,()=>{const h=5.3;b.box(0,h-.85,-.6,P,1.7,1.2,bl,'paint');for(const k of [-1,1])b.box(k*(P/2-.45),h/2,-.6,.9,h,1.2,bl,'paint');for(let i=0;i<4;i++){const q=-P/2+.9+(i+.5)*(P-1.8)/4,W=(P-1.8)/4;cortina(b,W*.62,h-1.7,{x:q-W*.19,z:-.5,m:1.8,t:2.5,tono:0x5f777e,col:0x2b3032});b.box(q+W*.31,(h-1.7)/2,-.35,W*.38,h-1.7,.3,te,'paint');for(let y=.4;y<h-1.8;y+=.4)b.box(q+W*.31,y,-.19,W*.38,.03,.03,0x7a3220,'paint')}
        letras(b,-P/2+4.6,h-.8,.04,5,1.05,'HUELVA',null,'#4a4f52');admin(b,-P/2+9.3,h-.85,.04,.95)});
    });
    testero(b,r,1,atras);
    for(const k of [-1,1])lado(b,r,k,()=>{if(k>0)b.at(d/2-5,0,1.2,0,()=>{});b.box(0,2.1,-.3,d,4.2,.6,bl,'paint');b.at(0,0,.3,0,()=>tablas(d+1,4.2,H))});
    b.box(0,H-.35,0,w-.4,.25,d-.4,0xd5d3cc,'paint');techo(b,w,d,M+.9);
  });
}
function huelvaAla(base,b,layout,r){
  const {w,d}=r,H=6.4,bl=0xefeee9;sitio(b,r,()=>{for(const k of [-1,1])lado(b,r,k,()=>{b.box(0,H/2,-.3,d,H,.6,bl,'paint');juntas(b,d,H,3.2,1.6,0xd0cec6);for(let i=0;i<5;i++)b.wall(-d/2+(i+.5)*d/5,2.3,.03,1.5,2.3,0x3b4a50,'window')});testero(b,r,1,()=>{cortina(b,w,3.9,{m:2.1,t:2.7,tono:0x6b838a,col:0x2b3032});b.box(0,5.15,-.3,w,2.5,.6,bl,'paint');b.sign(0,4.9,.03,3.6,.7,'Huelva',0,{bg:'#3c4244',fg:'#ffffff',fontSize:.8,weight:600})});b.box(0,H+.05,0,w,.2,d,0xd5d3cc,'paint')});techo(b,w,d,4.8,r.x,r.z)}

// ---------- Algeciras: volúmenes blancos escalonados con arcos muy abiertos y torre del reloj.
function algeciras(base,b,layout,r,minuto){
  const {w,d}=r,bl=0xefebe0,H=6.3,H2=9.6,vd=0x2d3a3e,tx=-7.4;
  sitio(b,r,()=>{
    testero(b,r,-1,()=>{
      muroArcos(b,w,H,[{x:-16.4,w:5.6,h:3.7,y:1.1},{x:-11.6,w:3.6,h:3.5,y:0},{x:.5,w:5.2,h:4,y:0},{x:7,w:4.6,h:3.6,y:1.1},{x:12.4,w:4.6,h:3.6,y:1.1},{x:17.6,w:4.2,h:3.5,y:1.1}],bl,{g:.9,tono:vd,mat:'glass',vid:0x6f858b});
      b.box(0,H+.1,-.3,w+.1,.22,1.3,0xdcd6c8,'paint');
      // Torre
      b.box(tx,6.7,.5,4.9,13.4,4.6,bl,'paint');b.box(tx,2.2,2.84,5.1,.16,.12,0xd2ccbd,'paint');reloj(b,tx,11.5,2.86,1.7,minuto,'#f7f5ec');admin(b,tx,8.9,2.84,1.35,null,'#1d6b4b');
      b.box(tx,13.45,.5,5.1,.16,4.8,0xdcd6c8,'paint');
      // Cuerpo alto retranqueado
      b.at(2.5,0,-5,0,()=>{b.at(0,H,0,0,()=>muroArcos(b,30,H2-H,[-11.5,-5.5,.5,6.5,12].map(x=>({x,w:3.9,h:1.9,y:.15})),bl,{g:.6,tono:vd,mat:'window',vid:0x35464c}));letras(b,8.2,H2-.3,.12,6.8,1,'ALGECIRAS',null,'#5a5f61');admin(b,13.2,H2-.4,.12,.9,null,'#1d6b4b')});
    });
    testero(b,r,1,()=>{muroArcos(b,w,H,[-15.5,-9.3,-3.1,3.1,9.3,15.5].map(x=>({x,w:4.8,h:4,y:0})),bl,{g:.7,tono:vd,mat:'glass',vid:0x6f858b});b.at(0,H,-4,0,()=>muroArcos(b,30,H2-H,[-12,-6,0,6,12].map(x=>({x,w:3.9,h:1.9,y:.15})),bl,{g:.6,tono:vd,mat:'window',vid:0x35464c}))});
    for(const k of [-1,1])lado(b,r,k,()=>{muroArcos(b,d,H,[-11,-3.7,3.7,11].map(x=>({x,w:4.6,h:3.6,y:1.1})),bl,{g:.7,tono:vd,mat:'glass',vid:0x6f858b})});
    for(const k of [-1,1])b.at(k*15-(k>0?2.5+.0:2.5)+0,H,.5,k*pi/2,()=>{b.box(0,(H2-H)/2,-.3,d-9,H2-H,.6,bl,'paint')});
    b.box(-2.5,H2-.1,.5,30,.2,d-9,0xd8d3c6,'paint');b.box(0,H-.05,0,w-.8,.2,d-.8,0xd8d3c6,'paint');
    techo(b,w,d,5.4);
  });
}

// ---------- Ronda: sillarejo dorado, recercados blancos en arco y zócalo granate, con dos alas bajas.
function ronda(base,b,layout,r,minuto){
  const {w,d}=r,pd=0xbaa276,bl=0xefebe0,gr=0x632a28,H1=4.7,H=9,C=36,x0=2.26,B=C/7;
  const piedra=(W,y,h,x=0)=>{let s=3;const a=()=>(s=(s*61+17)%983)/983;for(let q=y+.2;q<y+h-.1;q+=.52){let p=x-W/2+a();while(p<x+W/2-.6){const l=.45+a()*.55;if(a()>.45)b.box(p+l/2,q,.0,l,.36,.05,[0xa88e62,0xc9b488,0xa0875e,0xbda87f][Math.floor(a()*4)],'paint');p+=l+.35+a()*.5}}};
  const bajo=(L,n,x=0)=>{planta(b,L,n,{x0:x,alto:H1,o:1.5,base:.05,h:3.3,col:pd,arco:true,cerco:bl,carp:gr,vidrio:'glass',tono:0x7f8f90});const P=L/n;for(let i=0;i<n;i++){const q=x-L/2+(i+.5)*P;for(const k of [-1,1])b.box(q+k*.9,1.35,.05,.3,2.7,.16,bl,'paint');b.box(q,1.6,-.24,.1,3,.08,gr,'metal')}for(let i=0;i<=n;i++){const W=i&&i<n?P-2.1:(P-2.1)/2,q=x-L/2+i*P,c=i===0?q+W/2:i===n?q-W/2:q;b.box(c,.5,.07,W,1,.14,gr,'paint');piedra(W,1,H1-1.4,c)}};
  calle(b,r,-1,()=>{
    for(const s of [1,-1])b.at(0,0,s*w/2,s>0?0:pi,()=>{const c=s*x0,A=d/2+c-C/2,D=d/2-c-C/2;bajo(C,7,c);bajo(A,Math.round(A/5),-d/2+A/2);bajo(D,Math.round(D/5),d/2-D/2);for(const [W,x] of [[A,-d/2+A/2],[D,d/2-D/2]])cornisa(b,W,H1-.1,bl,.35,x);
      b.box(c,H1+.05,.05,C,.4,.3,bl,'paint');b.box(c,(H1+H)/2,-.3,C,H-H1,.6,pd,'paint');piedra(C-1,H1+.3,H-H1-.6,c);for(let i=0;i<7;i++){const q=c-C/2+(i+.5)*B;b.box(q,H1+1.75,.04,2,2.3,.12,pd,'paint');ventanaArco(b,q,H1+.95,1.15,2.3,{vid:0x4a4544,marco:bl,z:.11,ancho:.34,carp:gr});b.box(q,H1+.85,.1,2,.2,.28,bl,'paint')}for(const k of [-1,1])b.box(c+k*(C/2-.3),H/2,.05,.6,H,.2,bl,'paint');cornisa(b,C,H-.05,bl,.45,c);
      if(s>0){letras(b,c-B/2,H1+1.5,.1,3.1,.85,'RONDA',null,'#2f3a38');admin(b,c+B/2,H1+1.42,.1,.8);admin(b,c+C/2-B,H1+2.9,.1,.95);for(let i=0;i<6;i++){const u=i/5*2-1;b.box(c+B+u*1.9,4.35-.35*u*u,.75,.8,.08,1.5,0x5b2a28,'metal',0,0,-u*.3)}}else{reloj(b,c+4,3.6,.6,.8,minuto);b.sign(c-8,3.9,.16,3.2,.62,'Ronda',0,{bg:'#3c4244',fg:'#ffffff',fontSize:.8,weight:600})}});
    for(const s of [-1,1]){b.at(s*d/2,0,0,s*pi/2,()=>{bajo(w,2);cornisa(b,w,H1-.1,bl,.35)});b.at(x0+s*C/2,0,0,s*pi/2,()=>{b.box(0,(H1+H)/2,-.3,w,H-H1,.6,pd,'paint');piedra(w-1,H1+.3,H-H1-.6);cornisa(b,w,H-.05,bl,.45)})}
    dosaguas(b,C,w,H+.35,2.3,{x:x0,col:0xdcc4a4,v:.5,muro:pd});for(const [W,x] of [[d/2+x0-C/2,-d/2+(d/2+x0-C/2)/2],[d/2-x0-C/2,d/2-(d/2-x0-C/2)/2]])dosaguas(b,W,w,H1+.3,1.9,{x,col:0xdcc4a4,v:.35,muro:pd});
  });
  sitio(b,r,()=>techo(b,w,d,H1-.2));
}

export const SUR={
  '37606':{'Vestíbulo':badajoz},
  '43019':{'Vestíbulo':huelva,'Ala de viajeros':huelvaAla},
  '55020':{'Vestíbulo':algeciras},
  '55007':{'Edificio de viajeros':ronda}
};
