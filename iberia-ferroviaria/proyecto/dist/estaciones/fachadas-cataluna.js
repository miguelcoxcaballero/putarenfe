// Edificios según fotografías: Camp de Tarragona, Figueres-Vilafant, Figueres y Calatayud.
import {span} from './geometry.js';
import {planta,faja,cornisa,reloj,relojDePared,techo,lado,testero,sitio,pi,admin,letras,cortina,juntas,ladrillo,cuerpo,calle} from './fachadas-piezas.js';

const ALT=12.6;
// ---------- Camp de Tarragona: gran losa blanca sobre pilares, vidrio de doble altura, prismas de piedra y pórtico de acceso.
function camp(base,b,layout,r,minuto){
  const {w,d}=r,pi1=0xe6dccb,ju=0xbfb4a0,bl=0xe9ebea,az=0x2b5f93,H=ALT;
  const piedra=(W,h,o={})=>{b.box(o.x||0,h/2+(o.y||0),(o.z||0)-.3,W,h,.6,pi1,'paint');juntas(b,W,h,1.3,.65,ju,{x:o.x||0,y:o.y||0,z:(o.z||0)+.008})};
  calle(b,r,1,()=>{
    // Nave de vidrio (centro) y dos cuerpos bajos de piedra a los lados.
    const N=50,x0=18.5-0,A=d/2+x0-N/2,B=d/2-x0-N/2;
    b.at(x0,0,w/2,0,()=>{cortina(b,N,H,{m:2.4,t:1.9,tono:0x86b4c4,col:0x2d4f74});
      b.at(0,0,1.9,0,()=>{b.box(0,4.05,-.9,13,1.9,3.9,pi1,'paint');juntas(b,13,1.9,1.45,.65,ju,{y:3.1,z:1.06});for(const x of [-6.1,0,6.1]){b.box(x,1.55,-.9,.95,3.1,3.9,pi1,'paint');juntas(b,.95,3.1,1,.65,ju,{x,z:1.06})}for(const x of [-3.05,3.05])cortina(b,5.1,3.05,{x,z:-.4,m:1.7,t:2.4,tono:0x6f98a0,col:0x2b3436});letras(b,-.4,4.35,1.09,9.4,.95,'CAMP DE TARRAGONA','#c9bda8','#7b8084');admin(b,4.6,3.55,1.09,.56,'#d3c8b4')})});
    b.at(x0-N/2-10.5,0,w/2+5,0,()=>{cuerpo(b,0,-6.5,21,13,(L,q)=>{piedra(L,9.2);if(q==='f'){admin(b,-5,7,.05,1.7,'#d8cdba');b.wall(6,1.5,.03,2,2.8,0x2c3b40,'window')}if(q==='d'){b.box(-1,6.4,.05,2.6,2.6,.06,0xf0efe8,'paint');relojDePared(b,-1,6.4,.1,1.1,minuto)}});b.box(0,9.25,-6.5,21.3,.2,13.3,0xcfc6b6,'paint')});
    const Lz=A-21;if(Lz>1)b.at(-d/2+Lz/2,0,w/2,0,()=>{piedra(Lz,6.2);for(let i=0;i<4;i++)b.wall(-Lz/2+(i+.5)*Lz/4,3.2,.03,Lz/6,1.4,0x2c4250,'window')});
    b.at(d/2-B/2,0,w/2,0,()=>{piedra(B,6.2);b.wall(0,3.6,.03,B-3,1.5,0x2c4250,'window')});
    // Losa volada, más alta hacia la plaza.
    const zs=[-w/2-2,w/2-6,w/2+13],y=z=>H+.35+(z>w/2-6?(z-w/2+6)*.07:(z-w/2+6)*-.035),X0=x0-N/2-5,X1=x0+N/2+6;
    for(let i=0;i<2;i++){const a=zs[i],c=zs[i+1];b.panel([[X0,y(c)+1.5-i*.3,c],[X1,y(c)+1.5-i*.3,c],[X1,y(a)+1.5,a],[X0,y(a)+1.5,a]],0xd3d7d7,'metal');b.panel([[X1,y(c),c],[X0,y(c),c],[X0,y(a),a],[X1,y(a),a]],0xf1f2ef,'paint');
      for(const [X,s] of [[X0,-1],[X1,1]]){const P=[[X,y(c),c],[X,y(a),a],[X,y(a)+1.5,a],[X,y(c)+1.5-i*.3,c]];b.panel(s>0?P:P.reverse(),bl,'paint')}}
    const f=zs[2],n=10;for(let i=0;i<n;i++){const u=i/n,v=(i+1)/n,xa=X0+(X1-X0)*u,xb=X0+(X1-X0)*v,k=q=>y(f)+.35*Math.sin(q*pi);b.panel([[xa,y(f),f],[xb,y(f),f],[xb,k(v)+1.3,f],[xa,k(u)+1.3,f]],bl,'paint')}
    for(const x of [X0+4,x0-6,x0+18])b.column(x,y(w/2+10)/2,w/2+10,.55,y(w/2+10),0xe4e2dc,'paint');
    b.at(0,0,-w/2,pi,()=>{cortina(b,N,5.6,{x:-x0,m:2.4,t:1.9,tono:0x86b4c4,col:az});b.at(-x0,5.6,0,0,()=>cortina(b,N,H-5.8,{m:2.4,t:1.9,tono:0x86b4c4,col:az}));b.at(d/2-A/2,0,0,0,()=>piedra(A,6.2));b.at(-d/2+B/2,0,0,0,()=>piedra(B,6.2))});
    for(const s of [-1,1])b.at(s*d/2,0,0,s*pi/2,()=>piedra(w,6.2));
    for(const [L,x] of [[A,-d/2+A/2],[B,d/2-B/2]]){b.box(x,6.15,0,L,.3,w,0xcdccc6,'paint');b.box(x,5.7,0,L-.8,.1,w-.8,0xf1efe9,'paint')}
    for(const [X,s] of [[x0-N/2,-1],[x0+N/2,1]])b.at(X,6.3,0,s*pi/2,()=>cortina(b,w-.4,H-6.3,{m:2.6,t:1.9,tono:0x86b4c4,col:az}));
    for(const z of [-w/4,w/4])for(const x of [x0-17,x0,x0+17]){base.at?.(r.x,0,r.z,pi/2,()=>base.column(x,H/2,z,.4,H,0xe9e8e3,'paint'));b.box(x,H+.1,z,2.6,.1,.34,0xfff4dc,'light')}
  });
}
// Pasarela azul de celosía con dos cubiertas plegadas sobre los andenes.
function campPasarela(base,b,layout,r){
  const {w,d}=r,az=0x24579a,H=4.9,as=layout.platforms.map(a=>a.x-r.x);
  sitio(b,r,()=>{
    for(const s of [-1,1])testero(b,r,s,()=>{b.wall(0,H/2+.1,-.15,w,H-.5,0x9cc3d0,'glass');for(const y of [.05,H])b.box(0,y,0,w,.5,.5,az,'metal');const n=18;for(let i=0;i<=n;i++)b.box(-w/2+i*w/n,H/2,.02,.26,H,.3,az,'metal');for(let i=0;i<n;i++){const e=i<n/2;b.beam([-w/2+i*w/n,e?H:0,.04],[-w/2+(i+1)*w/n,e?0:H,.04],.2,.2,az)}});
    b.box(0,H+.35,0,w,.25,d+.3,0xdfe3e3,'metal');b.box(0,H+.1,0,w-.4,.1,d-.5,0xf1f2ef,'paint');for(let i=0;i<9;i++)b.box(-w/2+(i+.5)*w/9,H+.02,0,.34,.08,d-2,0xfff4dc,'light');
    for(const x of as){const W=12,D=d/2+1.2,t=H+5;const a=[[x-W,H+.5,D],[x+W,H+.5,D],[x+W,H+.5,-D],[x-W,H+.5,-D]],p=[[x-1.5,t,0],[x+1.5,t,0]];b.panel([a[0],a[1],p[1],p[0]],0xd9dddd,'metal');b.panel([a[2],a[3],p[0],p[1]],0xd9dddd,'metal');b.panel([a[1],a[2],p[1]],0xc9cfcf,'metal');b.panel([a[3],a[0],p[0]],0xc9cfcf,'metal')}
  });
}

// ---------- Figueres-Vilafant: marco blanco en voladizo sobre el vidrio y dos alas bajas con visera.
function vilafant(base,b,layout,r,minuto){
  const {w,d}=r,bl=0xeff1f0,gr=0xb6bcbf,ju=0xc2c8c9,C=17,x0=3,h=4.3,H=10.6;
  const chapa=(W,y,hh,z,o={})=>{b.box(o.x||0,y+hh/2,z-.3,W,hh,.6,bl,'paint');juntas(b,W,hh,3,1.5,ju,{x:o.x||0,y,z:z+.008})};
  calle(b,r,1,()=>{
    const A=d/2+x0-C/2,B=d/2-x0-C/2,xa=-d/2+A/2,xb=d/2-B/2;
    b.at(0,0,w/2,0,()=>{
      b.at(xa,0,0,0,()=>{cortina(b,A*.72,h-.8,{x:A*.14,m:2.6,t:2.6,tono:0x7f9a4a,col:0x3a4144});b.box(-A*.36,(h-.8)/2,-.3,A*.28,h-.8,.6,gr,'paint');juntas(b,A*.28,h-.8,1.6,.8,0x7d8487,{x:-A*.36,z:.01})});
      b.at(xb,0,0,0,()=>{b.box(0,1.55,-.3,B,3.1,.6,gr,'paint');juntas(b,B,3.1,1.8,.8,0x7d8487,{z:.01});b.wall(0,3.3,-.05,B,.55,0x35474e,'window')});
      for(const [W,x] of [[A,xa],[B,xb]]){b.box(x,h,1.5,W+.3,1.15,4.2,bl,'paint');juntas(b,W,1.1,3.4,2,ju,{x,y:h-.55,z:3.62});for(let i=0;i<4;i++){const q=x-W/2+(i+.5)*W/4;b.column(q,(h-.5)/2,3.1,.1,h-.5,0x6b7376);b.box(q,h-.62,1.6,1.3,.06,.3,0xfff4dc,'light')}}
      // Marco central.
      b.at(x0,0,0,0,()=>{
        b.box(-C/2+1.3,2.1,3.1,2.6,4.2,6.4,bl,'paint');b.box(-C/2+1.3,(4.2+H)/2,3.1,2.6,H-4.2,6.4,bl,'paint');b.box(0,H-1.15,3.1,C,2.3,6.6,bl,'paint');juntas(b,C,2.3,3.4,2.6,ju,{y:H-2.3,z:6.41});juntas(b,2.6,H-2.3,3,1.9,ju,{x:-C/2+1.3,z:6.31});
        cortina(b,C-2.6,H-2.3,{x:1.3,z:-.1,m:2.05,t:2.5,tono:0x6fa3b2,col:0x4f5b60});b.at(C/2,0,3,pi/2,()=>cortina(b,.4,H-2.3,{x:2.7,m:1,t:2.5}));
        letras(b,-1.2,H-1.1,6.44,9.6,1,'FIGUERES-VILAFANT','#d9dcdb','#3b4144');admin(b,6.2,H-1.1,6.44,1,'#d9dcdb');for(const x of [-3.6,0,3.6])b.ball(x+1.2,H-2.34,3.2,.7,.1,.7,0xfff4dc,'light');relojDePared(b,5.4,6.6,.12,.8,minuto)});
    });
    b.at(x0,0,-w/2,pi,()=>{b.box(0,H/2,-.3,C,H,.6,bl,'paint');juntas(b,C,H,3,1.5,ju);b.wall(0,7,.03,C-4,2,0x35474e,'window')});
    for(const s of [-1,1])b.at(x0+s*C/2,0,0,s*pi/2,()=>chapa(w,h,H-h,0));
    for(const [W,x] of [[A,xa],[B,xb]]){b.at(x,0,-w/2,pi,()=>{b.box(0,h/2,-.3,W,h,.6,gr,'paint');b.wall(0,2.9,.03,W*.8,1,0x35474e,'window')});b.box(x,h+.45,-.5,W,.25,w,0xdadddc,'paint');b.box(x,h-.5,0,W-.6,.1,w-.8,0xf1f2ef,'paint')}
    for(const s of [-1,1])b.at(s*d/2,0,0,s*pi/2,()=>{b.box(0,h/2,-.3,w,h,.6,gr,'paint');juntas(b,w,h,1.8,.8,0x7d8487,{z:.01})});
    b.box(x0,H+.05,0,C,.25,w,0xdadddc,'paint');b.box(x0,H-.5,0,C-.6,.1,w-.8,0xf1f2ef,'paint');for(const z of [-8,0,8])for(const x of [-5,0,5]){b.box(x0+x,H-.62,z,.4,.14,.4,0xfff4dc,'light')}
  });
}

// ---------- Figueres: años cincuenta, liso en crema, con balcones hundidos, zócalo de mármol rojizo y cuatro grandes huecos.
function figueres(base,b,layout,r,minuto){
  const {w,d}=r,cr=0xf0e8cf,ma=0xb5806c,ve=0x33493f,H1=4.3,H=8.6,C=18;
  calle(b,r,-1,()=>{
    const A=(d-C)/2;
    for(const s of [1,-1])b.at(0,0,s*w/2,s>0?0:pi,()=>{
      for(const k of [-1,1]){const x=k*(C/2+A/2);planta(b,A,5,{x0:x,alto:H1,o:1.5,base:1.1,h:1.9,col:cr,carp:ve,vidrio:'glass',tono:0x8aa0a0});b.box(x,.5,.05,A,1,.14,ma,'paint')}
      planta(b,C,4,{alto:H1,o:3.9,base:.05,h:3.3,col:cr,carp:ve,vidrio:'glass',tono:0x8fa7a6,luz:true});for(let i=0;i<=4;i++)b.box(-C/2+i*C/4,.6,.06,.62,1.2,.18,ma,'paint');for(let i=0;i<4;i++)for(const q of [-1,1])b.box(-C/2+(i+.5)*C/4+q*.65,1.6,-.22,.1,3.2,.1,ve,'metal');
      b.box(0,H1+.05,.35,d+.4,.26,1,cr,'paint');
      const n=12,B=d/n;b.box(0,(H1+H)/2,-.55,d,H-H1,.5,0xe3d9bb,'paint');
      for(let i=0;i<n;i++){const x=-d/2+(i+.5)*B,bal=i%3===1&&i!==5&&i!==6;if(i===5||i===6){b.box(x,(H1+H)/2,-.15,B,H-H1,.32,cr,'paint');continue}const o=bal?2.5:1.3,h=bal?2:1.6,y=H1+(bal?.9:1.25),S=(B-o)/2;for(const k of [-1,1])b.box(x+k*(o/2+S/2),(H1+H)/2,-.15,S,H-H1,.32,cr,'paint');b.box(x,(H1+y)/2,-.15,o,y-H1,.32,cr,'paint');b.box(x,(y+h+H)/2,-.15,o,H-y-h,.32,cr,'paint');b.wall(x,y+h/2,-.28,o,h,0x3e5257,'window');if(bal){b.box(x,y+.5,.0,o,.06,.05,0x3c3f3e,'metal');for(let q=-o/2+.15;q<o/2;q+=.22)b.box(x+q,y+.25,0,.03,.5,.03,0x3c3f3e,'metal')}}
      juntas(b,d,H-H1,B/2,9,0xd8cdb0,{y:H1,z:.02});
      if(s>0){b.at(0,0,0,0,()=>{b.box(0,7.3,.02,2.3,2.3,.06,0xf4eedd,'paint');relojDePared(b,0,7,.1,.95,minuto);for(let i=0;i<24;i++){const a=i/12*pi;b.box(Math.cos(a)*1.2,7+Math.sin(a)*1.2,.07,.3,.07,.06,0x3a3d3c,'metal',0,0,a+pi/2)}letras(b,-.9,4.95,.3,4.4,.76,'FIGUERES','#dcd2b6','#5d6566');admin(b,2.9,4.95,.3,.68,'#dcd2b6')})}
      else for(const x of [-14,12])b.sign(x,3.6,.12,3.2,.56,'Figueres',0,{bg:'#3c4244',fg:'#ffffff',fontSize:.8,weight:600});
    });
    for(const s of [-1,1])b.at(s*d/2,0,0,s*pi/2,()=>{b.box(0,H/2,-.3,w,H,.6,cr,'paint');b.box(0,.5,.05,w,1,.14,ma,'paint');for(const x of [-w/4,w/4])for(const y of [2.1,6.2])b.wall(x,y,.02,1.4,1.7,0x3e5257,'window')});
    b.box(0,H+.22,0,d+2.2,.4,w+2.2,0xe6ddc3,'paint');b.box(0,H+.5,0,d+1.8,.2,w+1.8,0x8d8a80,'paint');
  });
  sitio(b,r,()=>techo(b,w,d,H1-.2));
}

// ---------- Calatayud: muro de ladrillo con un gran arco rebajado de vidrio sobre una viga blanca.
function calatayud(base,b,layout,r,minuto){
  const {w,d}=r,la=0xb0563c,LA=0xe0977e,H=10.4,V=5,L=d-7,R=2.9,arco=x=>V+.5+R*Math.sqrt(Math.max(0,1-(2*x/L)**2));
  calle(b,r,-1,()=>{
    b.at(0,0,w/2,0,()=>{
      for(const k of [-1,1]){const W=(d-L)/2;b.box(k*(d/2-W/2),H/2,-.45,W,H,.9,la,'paint');b.wall(k*(d/2-W/2),H/2,.012,W,H,LA,'brick')}
      const n=26;for(let i=0;i<n;i++){const a=-L/2+i*L/n,c=a+L/n,m=Math.max(arco(a),arco(c));b.panel([[a,arco(a),.012],[c,arco(c),.012],[c,H-.95,.012],[a,H-.95,.012]],LA,'brick');b.box((a+c)/2,(m+H-.95)/2,-.47,L/n,H-.95-m,.86,la,'paint');b.panel([[a,V,-.5],[c,V,-.5],[c,arco(c)-.02,-.5],[a,arco(a)-.02,-.5]],0x9fc0c6,'glass');b.panel([[a,arco(a),-.5],[c,arco(c),-.5],[c,arco(c),.02],[a,arco(a),.02]].reverse(),0xc06a50,'paint')}
      for(let i=1;i<10;i++){const x=-L/2+i*L/10;b.box(x,(V+arco(x))/2,-.48,.09,arco(x)-V,.12,0x515a5d,'metal')}
      // Hilada de huecos cuadrados bajo la coronación.
      b.box(0,H-.17,-.45,L,.34,.9,la,'paint');b.wall(0,H-.17,.012,L,.34,LA,'brick');b.box(0,H-.85,-.45,L,.22,.9,la,'paint');b.wall(0,H-.85,.012,L,.22,LA,'brick');const m=26;for(let i=0;i<m;i++){b.box(-L/2+(i+.5)*L/m-.3,H-.54,-.45,L/m-.42,.42,.9,la,'paint');b.wall(-L/2+(i+.5)*L/m-.3,H-.54,.012,L/m-.42,.42,LA,'brick')}b.box(0,H+.04,-.45,d,.1,1,0x8f4631,'paint');
      b.box(0,V-.05,.35,L+3.4,.85,.9,0xe9e6de,'paint');for(const k of [-1,1]){b.box(k*(L/2+1.5),V+.3,.35,.5,1.6,.9,0xe9e6de,'paint')}
      letras(b,-.6,V-.03,.83,5.6,.7,'CALATAYUD','#d5d1c7','#4b5154');admin(b,3.9,V-.03,.83,.62,'#d5d1c7');
      cortina(b,L,V-.45,{z:-.4,m:L/11,t:3.3,tono:0xa7c6cb,col:0x525b5e});
      admin(b,-d/2+3.1,8.3,.05,1.5,'#9a4a33','#0d6b4d');b.at(d/2-3,7.6,0,0,()=>relojDePared(b,0,0,.06,1.25,minuto,0x2a2322));
    });
    for(const s of [-1,1])b.at(s*d/2,0,0,s*pi/2,()=>{b.box(-.3,3.1,-.3,w-.6,6.2,.6,0xe9e3d3,'paint');b.wall(0,4.4,.02,w*.5,1.4,0x3d5158,'window')});
    // Lado de andén: vidrio bajo una visera cilíndrica con el nombre de la estación.
    b.at(0,0,-w/2,pi,()=>{cortina(b,d,3.5,{m:2.2,t:2.6,tono:0x7f9aa0,col:0x3a4144});b.box(0,4,-.2,d,1,.5,0xe9e3d3,'paint');b.box(0,4.15,1.2,d+2,.5,2.8,0x9aa3a8,'metal');b.at(0,4.15,2.6,0,()=>b.solid('box',0,0,0,d+2,.62,.62,0xaab2b6,'metal',0,pi/4));letras(b,0,4.95,2.3,15,.72,'ESTACIÓN DE CALATAYUD','#d9d6cc','#6a7276');b.box(0,5.55,-.6,d-4,2.2,.4,0xe9e3d3,'paint');for(let i=0;i<8;i++)b.wall(-d/2+3+(i+.5)*(d-6)/8,5.7,-.38,1.1,1.1,0x3d5158,'window')});
    b.box(0,6.3,-.5,d-.4,.3,w-1.4,0xbcb6a8,'paint');
  });
  sitio(b,r,()=>{techo(b,w,d,5.9);});
}

export const CATALUNA={
  '04104':{'Vestíbulo del Camp':camp,'Pasarela de los andenes':campPasarela},
  '04307':{'Vestíbulo':vilafant},
  '79309':{'Edificio de viajeros':figueres},
  '70600':{'Vestíbulo':calatayud}
};
