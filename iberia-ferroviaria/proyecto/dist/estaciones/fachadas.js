// Edificios de viajeros con fachada propia, compuestos sobre fotografías: Lleida-Pirineus, Alacant-Terminal,
// Girona, Tarragona, Albacete-Los Llanos y Granada. La planta y las cotas salen del plano de cada estación;
// aquí van el ritmo de huecos, los cuerpos, los remates y los materiales.
import {span} from './geometry.js';
const pi=Math.PI;

// Una planta de muro con sus huecos abiertos: machones, antepecho, dintel, cerco y carpintería.
function planta(b,W,n,{y=0,alto,o,base=0,h,col,cerco=null,arco=false,carp=0x6b7377,vidrio='window',tono=0x3d4a50,cruz=true,x0=0,g=.5,luz=false}){
  const B=W/n,f=arco?o*.5:0;
  for(let i=0;i<=n;i++){const w=i&&i<n?B-o:(B-o)/2,c=x0-W/2+i*B,x=i===0?c+w/2:i===n?c-w/2:c;b.box(x,y+alto/2,-g/2,w,alto,g,col,'paint')}
  for(let i=0;i<n;i++){
    const x=x0-W/2+(i+.5)*B,sube=y+base+h;
    if(base>.01)b.box(x,y+base/2,-g/2,o,base,g,col,'paint');
    if(alto-base-h>.01)b.box(x,sube+(alto-base-h)/2,-g/2,o,alto-base-h,g,col,'paint');
    b.wall(x,y+base+h/2,-g*.55,o,h,tono,vidrio);
    if(arco){
      // Enjutas que cierran el medio punto contra el dintel recto.
      const cy=sube-f;
      for(const s of [-1,1])for(let k=0;k<5;k++){
        const u0=k/5,u1=(k+1)/5,v=q=>cy+f*Math.sqrt(Math.max(0,1-q*q)),q=[[x+s*o/2*u0,v(u0),-.02],[x+s*o/2*u1,v(u1),-.02],[x+s*o/2*u1,sube+.02,-.02],[x+s*o/2*u0,sube+.02,-.02]];
        b.panel(s>0?q:q.reverse(),col,'paint');
      }
      if(cerco!==null){for(let k=0;k<9;k++){const t=(k+.5)/9*pi;b.box(x+Math.cos(t)*(f+.14),cy+Math.sin(t)*(f+.14),.05,.3,f*.37,.16,cerco,'paint',0,0,t)}b.box(x,sube+.2,.1,.42,.62,.26,cerco,'paint')}
      b.box(x,cy,-g*.5,o,.09,.09,carp,'metal');
    }else if(cerco!==null){
      b.box(x,sube+.13,.05,o+.56,.26,.2,cerco,'paint');for(const s of [-1,1])b.box(x+s*(o/2+.13),y+base+h/2,.04,.26,h,.16,cerco,'paint');
    }
    if(cerco!==null&&base>.3)b.box(x,y+base-.07,.1,o+.6,.16,.34,cerco,'paint');
    for(const s of cruz?[-1,0,1]:[-1,1])b.box(x+s*(o/2-.04),y+base+h/2,-g*.5,.08,h,.09,carp,'metal');
    b.box(x,y+base+h*.68,-g*.5,o,.08,.09,carp,'metal');
    if(luz)b.box(x,sube-.22,-g-.5,o*.6,.05,.4,0xffe4b8,'light');
  }
}
const faja=(b,W,y,a=.3,v=.25,col=0xd9c9a2,x=0)=>b.box(x,y,v*.5-.1,W+v,a,v+.3,col,'paint');
function cornisa(b,W,y,col,v=.5,x=0){
  b.box(x,y,v*.3,W,.32,v*.6+.4,col,'paint');b.box(x,y+.33,v*.55,W+v,.2,v+.4,col,'paint');
  span(x-W/2+.3,x+W/2-.3,.8,q=>b.box(q,y+.14,v*.6,.22,.24,v*.5,col,'paint'));
}
// Tronco de pirámide, para mansardas y cubiertas a cuatro aguas.
function tronco(b,x,z,y,w0,d0,w1,d1,h,col,mat='paint'){
  const p=(w,d,yy)=>[[x-w/2,yy,z+d/2],[x+w/2,yy,z+d/2],[x+w/2,yy,z-d/2],[x-w/2,yy,z-d/2]],a=p(w0,d0,y),c=p(w1,d1,y+h);
  for(let i=0;i<4;i++){const j=(i+1)%4;b.panel([a[i],a[j],c[j],c[i]],col,mat)}
  b.panel([c[0],c[1],c[2],c[3]],col,mat);
}
function mansarda(b,x,z,y,w,d,h,col=0x434853){
  tronco(b,x,z,y,w+.5,d+.5,w*.86,d*.86,h*.42,col);tronco(b,x,z,y+h*.42,w*.86,d*.86,w*.6,d*.6,h*.3,col);tronco(b,x,z,y+h*.72,w*.6,d*.6,w*.24,d*.24,h*.2,col);
  b.box(x,y+h*.94,z,w*.27,.18,d*.27,0x8b8f97,'metal');b.column(x,y+h*.94+.9,z,.07,1.8,0x565b63);b.ball(x,y+h*.94+1.5,z,.34,.34,.34,0x565b63,'metal','ball');
}
function cupulin(b,x,z,y,w,col=0x434853){
  tronco(b,x,z,y,w+.5,w+.5,w*.82,w*.82,w*.26,col);tronco(b,x,z,y+w*.26,w*.82,w*.82,w*.3,w*.3,w*.34,col);tronco(b,x,z,y+w*.6,w*.3,w*.3,w*.06,w*.06,w*.34,col);
  b.column(x,y+w*.94+.5,z,.045,1.3,0x565b63);
}
function reloj(b,x,y,z,d,minuto,bg='#f5f1e6'){
  b.sign(x,y,z,d,d,String(Math.round(minuto)),0,{style:'clock',bg});
  for(let i=0;i<20;i++){const a=i/20*pi*2;b.box(x+Math.sin(a)*d*.55,y+Math.cos(a)*d*.55,z-.02,d*.185,.14,.14,0xe5d8b6,'paint',0,0,-a)}
}
// Esfera sin caja, con las horas puestas en la pared, como en Alicante y Tarragona.
function relojDePared(b,x,y,z,r,minuto,col=0x1d2022){
  for(let i=0;i<12;i++){const a=i/12*pi*2;b.box(x+Math.sin(a)*r,y+Math.cos(a)*r,z,.11,i%3?r*.2:r*.3,.08,col,'metal',0,0,-a)}
  const m=minuto%60/60*pi*2,h=minuto%720/720*pi*2;
  for(const [a,l,w] of [[h,.5,.15],[m,.78,.1]])b.box(x+Math.sin(a)*r*l*.42,y+Math.cos(a)*r*l*.42,z+.07,w,r*l,.05,col,'metal',0,0,-a);
}
const techo=(b,w,d,y,col=0xeee9dd,paso=6.5)=>{b.box(0,y,0,w-.9,.22,d-.9,col,'paint');span(-d/2+3.2,d/2-3.2,paso,z=>{for(const x of w>24?[-w*.3,0,w*.3]:[0])b.box(x,y-.14,z,1.5,.07,.34,0xfff0d4,'light')})};
const lado=(b,r,s,fn)=>b.at(s*r.w/2,0,0,s*pi/2,fn),testero=(b,r,s,fn)=>b.at(0,0,s*r.d/2,s>0?0:pi,fn);
const sitio=(b,r,fn)=>b.at(r.x,r.y,r.z,(r.angle||0)*pi/180,fn);

// ---------- Lleida-Pirineus: dos pabellones con mansarda, cuerpo central entre torrecillas y reloj en el hastial.
function lleida(base,b,layout,r,minuto){
  const {w,d}=r,P=16.5,C=23,E=(d-2*P-2*0-C)/2,col=0xe3d3b0,cla=0xefe5cb,som=0xcdbb95,H=[5.6,4.1,3.2],HT=H[0]+H[1]+H[2];
  const pisos=(W,n,x0,z,o,extra)=>b.at(0,0,z,0,()=>{
    planta(b,W,n,{x0,alto:H[0],o:o*1.18,h:4.3,col,cerco:cla,arco:true,vidrio:extra?'window':'glass',tono:extra?0x3d4a50:0xa9bfc0,luz:true});faja(b,W,H[0],.34,.32,cla,x0);
    for(let y=.55;y<H[0]-.4;y+=.62)for(let i=0;i<=n;i++){const B=W/n;b.box(x0-W/2+i*B,y,.03,Math.max(.3,B-o*1.18-.66),.5,.1,som,'paint')}
    planta(b,W,n,{x0,y:H[0]+.1,alto:H[1],o,base:.75,h:2.7,col,cerco:cla,carp:0xdfe3e0});faja(b,W,H[0]+H[1]+.1,.24,.22,cla,x0);
    planta(b,W,n,{x0,y:H[0]+H[1]+.2,alto:H[2],o:o*.92,base:.6,h:1.9,col,cerco:cla,carp:0xdfe3e0});
  });
  sitio(b,r,()=>{
    for(const s of [-1,1])lado(b,r,s,()=>{
      const calle=s<0;
      for(const k of [-1,1]){
        const x=k*(C/2+E/2);pisos(E,8,x,0,1.75,!calle);cornisa(b,E,HT+.35,cla,.5,x);b.box(x,HT+1.15,-.1,E,.85,.34,col,'paint');
        for(let i=0;i<=8;i++)b.box(x-E/2+i*E/8,HT+1.25,-.08,.62,1.2,.5,cla,'paint');
      }
      if(!calle){pisos(C,6,0,0,1.75,true);cornisa(b,C,HT+.35,cla);return}
      // Cuerpo central: tres grandes vanos, marquesina de vidrio, torrecillas y hastial con reloj.
      const M=12.4,T=(C-M)/2;
      pisos(M,3,0,.5,2.7,false);b.box(0,HT+.9,.2,M,1.5,.7,col,'paint');cornisa(b,M,HT+1.5,cla,.6);
      for(const k of [-1,1]){
        const x=k*(M/2+T/2);b.at(x,0,1.3,0,()=>{
          for(const y of [0])planta(b,T,1,{y,alto:H[0],o:1.5,base:1.1,h:2.9,col,cerco:cla});faja(b,T,H[0],.34,.32,cla);
          planta(b,T,1,{y:H[0]+.1,alto:H[1],o:2.3,base:.6,h:2.9,col,cerco:cla,carp:0xdfe3e0});faja(b,T,H[0]+H[1]+.1,.24,.22,cla);
          planta(b,T,1,{y:H[0]+H[1]+.2,alto:5.2,o:2,base:.7,h:2.5,col,cerco:cla,carp:0xdfe3e0});cornisa(b,T,HT+2.2,cla,.6);
        });
        for(const q of [-1,1])b.box(x+q*(T/2-.25),(HT+2.2)/2,-.4,.5,HT+2.2,3.4,col,'paint');
        b.box(x,HT+2.6,-.3,T+.5,.3,4,cla,'paint');cupulin(b,x,-.3,HT+2.75,T*.82);
      }
      b.box(0,HT+3.3,.1,6.2,3.4,.9,col,'paint');for(const k of [-1,1]){b.box(k*3,HT+3.2,.3,.7,3.6,1,cla,'paint');b.ball(k*3.9,HT+2.3,.2,1.5,1.5,.6,cla,'paint')}
      cornisa(b,6.4,HT+5.1,cla,.5);b.panel([[-3.5,HT+5.6,.55],[3.5,HT+5.6,.55],[0,HT+7.1,.55]],cla,'paint');b.panel([[3.5,HT+5.6,-.3],[-3.5,HT+5.6,-.3],[0,HT+7.1,-.3]],cla,'paint');
      for(const k of [-1,1])b.beam([k*3.6,HT+5.6,.15],[0,HT+7.2,.15],1,.2,cla,'paint');b.ball(0,HT+7.5,.1,.7,.7,.7,cla,'paint');reloj(b,0,HT+3.5,.62,2.1,minuto);
      // Marquesina
      b.panel([[-7,5.35,4.9],[7,5.35,4.9],[7,6.05,.7],[-7,6.05,.7]],0xa8cfcb,'glass');for(let i=0;i<=10;i++)b.beam([-7+i*1.4,5.3,4.9],[-7+i*1.4,6,.7],.06,.12,0x6f8c8c);
      b.box(0,5.32,4.95,14.2,.3,.1,0x6f8c8c,'metal');b.sign(0,6.75,1.02,9,.95,'LLEIDA  PIRINEUS',0,{bg:'#8d9ba0',fg:'#ffffff',fontSize:.72,weight:700});
      for(const k of [-1,1])b.tube([k*5.6,8.6,.6],[k*5.6,5.45,4.4],.035,0x5d6a6d);
    });
    // Pabellones de los extremos, tres metros por delante del resto.
    for(const k of [-1,1])b.at(0,0,k*(d/2-P/2),0,()=>{
      const A=w+3,x=-1.5;
      for(const [W,px,pz,g] of [[P,x-A/2,0,-pi/2],[P,x+A/2,0,pi/2],[A,x,k*P/2,k>0?0:pi]])b.at(px,0,pz,g,()=>{
        const n=W===P?3:4;pisos(W,n,0,0,2.1,px>0||W!==P);planta(b,W,n*2,{y:HT+.2,alto:3.4,o:1.25,base:.9,h:1.7,col,cerco:cla,carp:0xdfe3e0});cornisa(b,W,HT+3.8,cla,.7);faja(b,W,HT+.2,.4,.4,cla);
        for(const s of [-1,1])b.box(s*(W/2-.5),(HT+3.6)/2,.06,1,HT+3.6,.24,cla,'paint');
      });
      b.box(x,HT+2,-k*(P/2-.25),A,4,.5,col,'paint');b.box(x,HT+4.2,0,A,.25,P,cla,'paint');mansarda(b,x,0,HT+4.3,A-.6,P-.6,5.2);
    });
    b.box(0,HT+.55,0,w-.4,.25,d-2*P,0xb7b2a6,'paint');b.at(0,0,0,0,()=>techo(b,w,d,H[0]-.1));
    for(let z=-C/2-E;z<=C/2+E;z+=E/4)base.box(w*.2,H[0]/2,z,.6,H[0],.6,cla,'paint');
  });
}

// ---------- Alacant-Terminal: torre de piedra con el reloj entre dos prismas de vidrio azul y alas bajas.
function alicante(base,b,layout,r,minuto){
  const {w,d}=r,H=14.2,T=7.2,V=9.6,A=(w-T-2*V)/2,ala=8.4,pie=0xcfcac0,som=0xb4afa6,azul=0x2c5783;
  sitio(b,r,()=>{
    testero(b,r,-1,()=>{
      // Torre, con las hiladas de la piedra marcadas.
      b.box(0,H/2,.5,T,H,1.6,pie,'paint');for(let y=.9;y<H;y+=.92)b.box(0,y,1.305,T,.03,.02,som,'paint');
      relojDePared(b,0,H-3.3,1.36,1.75,minuto);b.sign(0,6.35,1.34,6.4,.72,'ALACANT TERMINAL',0,{bg:'#cfcac0',fg:'#23282b',fontSize:.78,weight:760});
      b.wall(.7,3.9,1.33,3.1,1.5,0x25323a,'window');b.sign(.7,5,1.35,3,.42,'INFO ALICANTE',0,{bg:'#14365c',fg:'#ffffff',fontSize:.6,weight:700});b.box(0,1.1,1.9,T,2.2,1.6,pie,'paint');
      for(let i=0;i<9;i++)b.ball(-2.6+i*.62,2.6+(i%3)*.3,1.9,1,1+(i%2)*.7,1,0x44682f,'leaf');
      for(const s of [-1,1]){
        const x=s*(T/2+V/2);
        b.box(x,5+(H-5.3)/2,-.2,V,H-5.3,2.8,azul,'window');
        for(let i=0;i<=5;i++)b.box(x-V/2+i*V/5,5+(H-5.3)/2,1.22,.06,H-5.3,.05,0x23405f,'metal');for(let y=5;y<=H-.3;y+=1.48)b.box(x,y,1.22,V,.06,.05,0x23405f,'metal');
        b.box(x,H-.2,-.2,V+.1,.2,2.9,0x1f2c3a,'metal');
        // Porche con escalinata y puertas de vidrio.
        b.wall(x,2.5,-1.6,V,5,0x9fb6bd,'glass');for(let i=0;i<=6;i++)b.box(x-V/2+i*V/6,2.5,-1.58,.08,5,.1,0x2b3033,'metal');b.box(x,2.7,-1.56,V,.1,.1,0x2b3033,'metal');
        for(let i=0;i<5;i++)b.box(x,.08+.15*i*.5,2.9-i*.34,V,.16,.36,som,'paint');b.box(x,4.9,-.7,V,.16,1.8,0x2b3033,'metal');b.box(x,4.78,-.6,V*.7,.05,.4,0xffe2b4,'light');
        // Alas: piedra lisa, ventanas bajas y coronación partida.
        const q=s*(w/2-A/2);b.at(q,0,0,0,()=>{planta(b,A,2,{alto:ala-1.3,o:2.1,base:1.9,h:2.1,col:pie,carp:0x23282b,tono:0x28343b});b.box(0,ala-.5,.12,A,1.6,.9,som,'paint');b.box(0,ala+.38,.16,A+.2,.18,1.1,pie,'paint')});
      }
    });
    for(const s of [-1,1])lado(b,r,s,()=>{planta(b,d,4,{alto:ala-1.3,o:2,base:1.9,h:2.2,col:pie,carp:0x23282b});b.box(0,ala-.5,.05,d,1.6,.8,som,'paint')});
    b.box(0,ala+.25,d*.04,w,.3,d*.92,0xa9a59b,'paint');b.box(0,ala+(H-ala)/2,-d*.5+4.2,T+2*V-.2,H-ala-.4,5.4,0xbdb8ae,'paint');techo(b,w,d,ala-.1);
  });
}
// La nave histórica: cerchas blancas y cubierta traslúcida a dos aguas.
function naveAlicante(base,b,layout,r){
  const {w,d,h}=r;
  sitio(b,r,()=>{
    for(const s of [-1,1])b.panel(s>0?[[w/2,h-3.4,d/2],[w/2,h-3.4,-d/2],[0,h+1.6,-d/2],[0,h+1.6,d/2]]:[[-w/2,h-3.4,-d/2],[-w/2,h-3.4,d/2],[0,h+1.6,d/2],[0,h+1.6,-d/2]],0xdce8ea,'glass');
    span(-d/2+.3,d/2-.3,5,z=>{
      b.tube([-w/2,h-3.6,z],[w/2,h-3.6,z],.07,0xf2f2ee);
      for(const s of [-1,1]){b.tube([s*w/2,h-3.5,z],[0,h+1.5,z],.09,0xf2f2ee);for(let i=1;i<5;i++){const x=s*w/2*i/5;b.tube([x,h-3.6,z],[x,h+1.5-i,z],.04,0xf2f2ee);b.tube([x,h-3.6,z],[s*w/2*(i-1)/5,h+1.5-(i-1),z],.04,0xf2f2ee)}b.column(s*(w/2-.3),(h-3.6)/2,z,.17,h-3.6,0xe9e6dd)}
    });
    for(const s of [-1,1])for(let i=0;i<5;i++)b.box(s*w/2*i/5,h+1.55-i,0,.09,.12,d,0xf2f2ee,'metal');
    span(-d/2+3,d/2-3,7.5,z=>{for(const s of [-1,1])b.box(s*w*.25,h-3.75,z,1.3,.08,.3,0xfff0d4,'light')});
  });
}

// ---------- Girona: gran paño de hormigón inclinado que vuela sobre la planta baja acristalada, bajo el viaducto.
function girona(base,b,layout,r,minuto){
  const {w,d}=r,hor=0xb9b5aa,osc=0x8f8b82,z0=-d/2,z1=d/2;
  sitio(b,r,()=>{
    lado(b,r,-1,()=>{
      // Del lado de la calle el paño sube de un extremo al otro.
      const H0=8.6,H1=11.4,y0=3.9,v=2.2,top=x=>H0+(H1-H0)*(x+d/2)/d,n=18;
      for(let i=0;i<n;i++){const a=-d/2+i*d/n,c=a+d/n;
        b.panel([[a,y0,.7],[c,y0,.7],[c,top(c),v],[a,top(a),v]],hor,'paint');b.panel([[c,y0,.1],[a,y0,.1],[a,top(a),.9],[c,top(c),.9]],hor,'paint');
        b.panel([[a,top(a),v],[c,top(c),v],[c,top(c),.9],[a,top(a),.9]],osc,'paint');b.beam([c,y0,.72],[c,top(c),v+.02],.05,.05,osc,'paint');
      }
      b.box(0,y0-.05,-.3,d,.2,2.2,osc,'paint');b.wall(0,y0/2,-1.5,d,y0,0x9db4b8,'glass');
      for(let i=0;i<=30;i++)b.box(-d/2+i*d/30,y0/2,-1.46,.09,y0,.12,0x2e3437,'metal');b.box(0,2.75,-1.46,d,.1,.12,0x2e3437,'metal');
      for(let i=0;i<=9;i++)b.box(-d/2+i*d/9,y0/2,-.4,.9,y0,1.1,hor,'paint');
      for(const s of [-1,1])b.box(s*d/2,(y0+top(s*d/2))/2-1.9,.2,.5,top(s*d/2),2.6,hor,'paint');
      const tx=d*.08,ty=7.1,zs=.7+(ty-y0)/(top(tx)-y0)*(v-.7)+.34;
      b.sign(tx,ty,zs,11,1.9,'GIRONA',0,{bg:'#c6bfac',fg:'#ffffff',fontSize:.94,weight:800});b.sign(tx+10,ty-.2,zs-.02,5.6,1.25,'admin',0,{bg:'#c6bfac',fg:'#17795a',fontSize:.9,weight:700});
      reloj(b,-d*.3,7,zs+.1,2.3,minuto,'#e9ecec');
      span(-d*.18,d*.3,4.6,x=>b.box(x,3.45,1.1,3.6,.08,2.2,0x2c3a3f,'metal'));
      // Chimeneas de acero de la acera.
      for(const x of [-d*.36,d*.16,d*.47]){b.column(x,6.4,6.5,.24,12.8,0xd9dcdb);b.column(x,12.9,6.5,.3,.5,0x9aa0a1)}
    });
    for(const s of [-1,1])testero(b,r,s,()=>{for(let i=0;i<=6;i++)b.box(-w/2+i*w/6,3.4,0,.9,6.8,.7,hor,'paint');b.wall(0,1.9,-.2,w,3.8,0x9db4b8,'glass');b.box(0,5.3,0,w,3,.5,hor,'paint')});
    lado(b,r,1,()=>{for(let i=0;i<=12;i++)b.box(-d/2+i*d/12,3.4,0,.9,6.8,.7,hor,'paint');b.box(0,3.4,-.3,d,6.8,.2,0xd8d3c6,'paint')});
    // Techo de lamas con las líneas de luz del vestíbulo.
    b.box(0,6.75,0,w-.6,.2,d-.6,0xded9cc,'paint');span(-w/2+4,w/2-4,7.2,x=>b.box(x,6.6,0,.34,.1,d*.9,0xfff4dc,'light'));
    for(const x of [-w*.22,w*.22])for(let i=0;i<9;i++)base.box(x,3.35,-d/2+(i+.5)*d/9,1.1,6.7,1.1,0xd5cfc0,'paint');
  });
}

// ---------- Tarragona: cuerpo central forrado de piedra gris con el reloj, alas de dos plantas lisas.
function tarragona(base,b,layout,r,minuto){
  const {w,d}=r,C=19.5,A=(d-C)/2,pie=0xddd3bf,gris=0x8f979b,H=9.3,HC=12.4,pl=(W,n,x0,calle)=>{
    planta(b,W,n,{x0,alto:4.7,o:1.5,base:calle?1.1:0,h:calle?2.3:3.2,col:pie,cerco:0xcfc4ad,carp:0xe7e9e6});planta(b,W,n,{x0,y:4.7,alto:H-4.7,o:1.25,base:1.1,h:1.9,col:pie,cerco:0xcfc4ad,carp:0xe7e9e6});b.box(x0,H+.12,.14,W+.2,.28,.9,0xcabfa8,'paint');b.box(x0,.45,.04,W,.9,.14,0xb8ae9b,'paint');
  };
  sitio(b,r,()=>{
    lado(b,r,-1,()=>{
      for(const s of [-1,1])pl(A,9,s*(C/2+A/2),true);
      b.at(0,0,1.1,0,()=>{
        // Aplacado en losas de tonos distintos, como el mármol gris de la portada.
        const nx=12,ny=8;for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
          const x=-C/2+(i+.5)*C/nx,y=4.3+(j+.5)*(HC-4.3)/ny;if(j>1&&j<4&&[2,3,5,6,8,9].includes(i)&&(i%3!==1))if([-5.7,0,5.7].some(k=>Math.abs(x-k)<1.1))continue;
          const t=.9+.2*(((i*37+j*61)%11)/11);b.box(x,y,-.2,C/nx-.015,(HC-4.3)/ny-.015,.4,Math.round(0x8f*t)<<16|Math.round(0x97*t)<<8|Math.round(0x9b*t),'paint');
        }
        b.box(0,8.3,-.5,C,8,.3,gris,'paint');for(const x of [-5.7,0,5.7]){b.wall(x,7.3,-.02,1.35,2.3,0x6d8ca8,'window');b.box(x,8.5,.05,1.7,.14,.2,0xd8dadb,'paint');for(const k of [-.66,0,.66])b.box(x+k,7.3,.02,.08,2.3,.08,0xe7e9e6,'metal')}
        for(const s of [-1,1])b.box(s*(C/2-1.7),2.2,-.3,3.4,4.4,.6,gris,'paint');
        b.wall(0,2.1,-.5,C-6.8,4.2,0xa9bfc0,'glass');for(let i=0;i<=8;i++)b.box(-(C-6.8)/2+i*(C-6.8)/8,2.1,-.46,.1,4.2,.12,0x8a8f90,'metal');b.box(0,2.8,-.46,C-6.8,.12,.12,0x8a8f90,'metal');b.box(0,4,-1.4,8,.06,.5,0xffe4b8,'light');
        b.box(0,4.55,1.2,C-4.4,.75,3.2,0x6c7376,'paint');b.box(0,4.97,1.2,C-4,.12,3.6,0xc4c6c4,'paint');b.sign(-1.6,4.56,2.83,8,.68,'TARRAGONA',0,{bg:'#7f8688',fg:'#ffffff',fontSize:.92,weight:780});b.sign(4.6,4.53,2.83,3,.56,'admin',0,{bg:'#7f8688',fg:'#1fa477',fontSize:.92,weight:700});
        relojDePared(b,0,HC-1.9,.06,1.25,minuto,0x17191a);b.box(0,HC+.1,-.1,C+.3,.24,1,0xb4babc,'paint');
        for(const s of [-1,1])b.box(s*C/2,HC/2,-.9,.5,HC,1.6,gris,'paint');
      });
      b.box(0,(H+HC)/2,-w*.35,C,HC-H,w*.7,gris,'paint');
    });
    lado(b,r,1,()=>pl(d,22,0,false));for(const s of [-1,1])testero(b,r,s,()=>pl(w,4,0,true));
    b.box(0,H+.15,0,w-.3,.3,d-.3,0xb3a894,'clay');techo(b,w,d,4.6);b.box(0,4.85,0,w-.9,.2,d-.9,0xd9d2c2,'paint');
    for(let i=0;i<11;i++)base.box(w*.12,2.3,-d/2+(i+.5)*d/11,.55,4.6,.55,0xd8ceb9,'paint');
  });
}

// ---------- Albacete-Los Llanos: caja oscura con lamas naranjas y zócalo mostaza, vestíbulo de vidrio y gran voladizo con lucernarios.
function albacete(base,b,layout,r,minuto){
  const {w,d}=r,H=13.2,caja=d*.4,vest=d-caja,ne=0x4b5259,mo=0xd9931f,nar=0xe8641b,x1=-d/2+caja/2,x2=d/2-vest/2;
  sitio(b,r,()=>{
    lado(b,r,-1,()=>{
      // Caja comercial.
      b.box(x1,1.5,-.3,caja,3,.6,0x8d9294,'paint');for(let i=0;i<7;i++){b.wall(x1-caja/2+(i+.5)*caja/7,1.5,.03,caja/7-2.4,2.3,0x2f3a40,'window')}
      b.box(x1,4.6,-.1,caja,3.2,.9,mo,'paint');for(let i=1;i<16;i++)b.box(x1-caja/2+i*caja/16,4.6,.36,.03,3.2,.02,0xb9780f,'paint');for(const y of [3.8,5.4])b.box(x1,y,.36,caja,.03,.02,0xb9780f,'paint');
      b.box(x1,(6.2+H)/2,-.2,caja,H-6.2,.7,ne,'metal');for(let i=1;i<22;i++)b.box(x1-caja/2+i*caja/22,(6.2+H)/2,.16,.035,H-6.2,.03,0x363c42,'metal');
      for(let i=0;i<30;i++){const q=(i*.618)%1,y=7.1+((i*.377)%1)*(H-9);b.box(x1-caja/2+1.5+q*(caja-3),y+.6,.2,.24,1.5+(i%3)*.35,.08,i%3?nar:0xd23b2a,'paint')}
      b.box(x1,H+.15,-.2,caja+.3,.3,1,0xc99a3a,'metal');
      // Vestíbulo: muro de vidrio con travesaños y puertas bajo un cajón claro.
      b.wall(x2,H/2-.2,-3.4,vest,H-.4,0x7fa3b8,'glass');for(let i=0;i<=12;i++)b.box(x2-vest/2+i*vest/12,H/2-.2,-3.34,.09,H-.4,.16,0x3a4247,'metal');for(let y=1.5;y<H;y+=1.5)b.box(x2,y,-3.34,vest,.06,.12,0x3a4247,'metal');
      b.sign(-3.5,8.6,-3.2,9.5,1.1,'ESTACIÓN DE',0,{bg:'#55707f',fg:'#ffffff',fontSize:.84,weight:800});b.sign(-3.5,7.5,-3.2,9.5,1.1,'ALBACETE',0,{bg:'#55707f',fg:'#ffffff',fontSize:.9,weight:800});b.sign(-3.5,6.4,-3.2,9.5,1.1,'LOS LLANOS',0,{bg:'#55707f',fg:'#ffffff',fontSize:.88,weight:800});
      // Voladizo perforado por cajones naranjas de luz.
      const V=9.5,nx=7,nz=3,cw=vest/nx,cd=(V+3)/nz;
      b.box(x2,H+.75,V/2-1.5,vest+.6,.14,V+3.4,0xaeb2b2,'metal');
      for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=x2-vest/2+(i+.5)*cw,z=-3+(j+.5)*cd,hueco=(i*5+j*3)%4!==0;
        if(!hueco){b.box(x,H+.3,z,cw,.8,cd,0x54493f,'paint');continue}
        const o=cw*.62,e=cd*.5;for(const s of [-1,1]){b.box(x+s*(cw+o)/4,H+.3,z,(cw-o)/2,.8,cd,0x54493f,'paint');b.box(x,H+.3,z+s*(cd+e)/4,o,.8,(cd-e)/2,0x54493f,'paint')}
        b.box(x,H+.62,z,o,.06,e,0xffb04a,'light');for(const s of [-1,1]){b.box(x+s*o/2,H+.28,z,.05,.7,e,0xf0931d,'paint');b.box(x,H+.28,z+s*e/2,o,.7,.05,0xf0931d,'paint')}}
      for(const x of [x2-vest*.32,x2+vest*.02,x2+vest*.36])b.tube([x,0,5],[x+(x>x2?-.8:.8),H,4.6],.2,0xb9bec0);
      b.box(d/2+.25,H/2+.3,1.5,.6,H+1.4,V+3.4,0xc9c6bd,'paint');
      // Tótem entre los dos cuerpos.
      b.box(x1+caja/2-.4,H*.72,2.6,3.6,H*1.44,1.2,0x2f363c,'metal');for(const s of [0,pi])b.sign(x1+caja/2-.4,H*1.3,2.6+(s?-.63:.63),3,1.1,'admin',s,{bg:'#2f363c',fg:'#35c08a',fontSize:.9,weight:700});
    });
    for(const s of [-1,1])testero(b,r,s,()=>{b.box(0,H/2,-.2,w,H,.5,s<0?ne:0xc9c6bd,'metal');for(let i=1;i<18;i++)b.box(-w/2+i*w/18,H/2,.07,.035,H,.03,s<0?0x363c42:0xa9a69d,'metal')});
    lado(b,r,1,()=>{b.wall(0,3,-.1,d,6,0x9db4b8,'glass');for(let i=0;i<=24;i++)b.box(-d/2+i*d/24,3,0,.1,6,.16,0x3a4247,'metal');b.box(0,9.6,0,d,7.2,.4,ne,'metal')});
    b.box(0,H+.1,0,w-.5,.3,d-.5,0xb9bcbb,'corrugated');
    // Dentro, el mismo techo oscuro con lucernarios cálidos y pilares de acero.
    b.box(0,9.4,0,w-1,.2,d-1,0x6a5a4a,'paint');for(let i=0;i<6;i++)for(let j=0;j<13;j++)if((i*3+j*5)%4)b.box(-w/2+(i+.5)*w/6,9.27,-d/2+(j+.5)*d/13,2.1,.08,1.2,(i+j)%3?0xffc46a:0xfff0d4,'light');
    for(const x of [-w*.24,w*.24])for(let i=0;i<7;i++)base.column(x,4.65,-d/2+(i+.5)*d/7,.36,9.3,0xc3c7c8);
  });
}

// ---------- Granada: edificio encalado con recercados grises y marquesina de hierro a todo lo largo.
function granada(base,b,layout,r){
  const {w,d}=r,C=31,A=(d-C)/2,cal=0xf4f1ea,gr=0x8d8f92,H1=5.5,H2=4.5,pi1={alto:H1,o:1.45,h:3.3,col:cal,cerco:gr,carp:0x7d6a4f};
  const esquina=(W,y,h)=>{for(const s of [-1,1])for(let i=0,k=y+.28;k<y+h;k+=.56,i++)b.box(s*(W/2-(i%2?.3:.42)),k,.05,i%2?.6:.84,.5,.14,0xb9b2a6,'paint')};
  sitio(b,r,()=>{
    for(const s of [-1,1])lado(b,r,s,()=>{
      for(const k of [-1,1])b.at(k*(C/2+A/2),0,0,0,()=>{planta(b,A,7,{...pi1,luz:s<0});cornisa(b,A,H1+.15,0xe7e2d6,.4);esquina(A,0,H1)});
      planta(b,C,7,{...pi1,vidrio:'glass',tono:0xa9bfc0,luz:true});faja(b,C,H1,.3,.25,gr);planta(b,C,7,{y:H1+.1,alto:H2,o:1.35,base:.9,h:2.3,col:cal,cerco:gr,carp:0x9a7d52});cornisa(b,C,H1+H2+.3,0xe7e2d6,.55);b.box(0,H1+H2+1,-.1,C,.8,.4,cal,'paint');b.box(0,H1+H2+1.45,-.05,C+.3,.16,.6,0xe7e2d6,'paint');esquina(C,H1+.3,H2-.3);
      b.box(0,.4,.05,d,.8,.14,gr,'paint');
      if(s>0)return;
      b.sign(0,H1+H2-.42,.12,6.6,.85,'GRANADA',0,{bg:'#f4f1ea',fg:'#3a3f44',fontSize:.9,weight:780});
      // Marquesina sobre ménsulas de fundición.
      const V=5.2,n=20;b.panel([[-d/2+2,4.5,V],[d/2-2,4.5,V],[d/2-2,5.25,.1],[-d/2+2,5.25,.1]],0x55585c,'corrugated');b.panel([[d/2-2,4.44,V],[-d/2+2,4.44,V],[-d/2+2,5.18,.1],[d/2-2,5.18,.1]],0x6b6558,'corrugated');
      b.box(0,4.36,V,d-3.8,.34,.12,0x3b3f43,'metal');span(-d/2+2.2,d/2-2.2,.55,x=>b.box(x,4.1,V,.32,.22,.03,0x3b3f43,'metal'));
      for(let i=0;i<=n;i++){const x=-d/2+2.4+i*(d-4.8)/n;b.beam([x,5.1,.1],[x,4.45,V],.09,.14,0x3b3f43);b.tube([x,2.9,.15],[x,4.62,3.1],.055,0x3b3f43);for(let k=0;k<5;k++){const t=k/5*pi/2,u=(k+1)/5*pi/2;b.tube([x,3+1.5*Math.sin(t),.2+1.7*(1-Math.cos(t))],[x,3+1.5*Math.sin(u),.2+1.7*(1-Math.cos(u))],.04,0x3b3f43)}b.box(x,2.9,.12,.2,.7,.2,0x3b3f43,'metal')}
    });
    for(const s of [-1,1])testero(b,r,s,()=>{planta(b,w,3,pi1);cornisa(b,w,H1+.15,0xe7e2d6,.4);esquina(w,0,H1)});
    for(const s of [-1,1]){b.box(0,H1+H2/2+.3,s*(C/2-.2),w-.6,H2+.6,.4,cal,'paint');b.at(0,0,s*(C+A)/2,0,()=>tejado(b,w,A,H1+.5,1.7))}
    b.at(0,0,0,0,()=>tejado(b,w-.6,C,H1+H2+.7,2.1));techo(b,w,d,H1-.25);
  });
}
function tejado(b,w,d,y,h){
  const q=w*.5+.3,e=d/2+.2,c=Math.max(0,e-w*.5);
  for(const s of [-1,1]){b.panel(s>0?[[q,y,e],[q,y,-e],[0,y+h,-c],[0,y+h,c]]:[[-q,y,-e],[-q,y,e],[0,y+h,c],[0,y+h,-c]],0xd2bda2,'clay');b.panel(s>0?[[-q,y,e],[q,y,e],[0,y+h,c]]:[[q,y,-e],[-q,y,-e],[0,y+h,-c]],0xcbb59a,'clay')}
}
// El vestíbulo de la alta velocidad: caja de vidrio bajo una losa oscura que sube y vuela hacia la plaza.
function granadaNueva(base,b,layout,r){
  const {w,d}=r,h0=7.4,h1=11.2,v=6.5,te=0x4a5054;
  sitio(b,r,()=>{
    const y=z=>h1+(h0-h1)*(z+d/2+v)/(d+v+1.5),a=-d/2-v,c=d/2+1.5,W=w/2+2.5;
    b.panel([[-W,y(a)+.5,a],[-W,y(c)+.5,c],[W,y(c)+.5,c],[W,y(a)+.5,a]],0x6d7376,'metal');b.panel([[W,y(a),a],[W,y(c),c],[-W,y(c),c],[-W,y(a),a]],0xd9d9d3,'metal');
    b.panel([[W,y(a),a],[-W,y(a),a],[-W,y(a)+.5,a],[W,y(a)+.5,a]],te,'metal');for(const s of [-1,1])b.beam([s*W,y(a)+.25,a],[s*W,y(c)+.25,c],.12,.56,te);
    const vidrio=(W0,hh,n)=>{b.wall(0,hh/2,0,W0,hh,0x86a9b4,'glass');for(let i=0;i<=n;i++)b.box(-W0/2+i*W0/n,hh/2,.05,.08,hh,.16,0x39434a,'metal');for(let q=1.5;q<hh;q+=1.5)b.box(0,q,.05,W0,.06,.12,0x39434a,'metal')};
    testero(b,r,-1,()=>{vidrio(w,y(-d/2)-.05,32);b.sign(0,y(-d/2)-1.3,.2,8,1.1,'GRANADA',0,{bg:'#6f8b94',fg:'#ffffff',fontSize:.86,weight:760})});
    testero(b,r,1,()=>vidrio(w,y(d/2)-.05,32));
    for(const s of [-1,1])lado(b,r,s,()=>{b.wall(0,3.6,0,d,7.2,0x86a9b4,'glass');for(let i=0;i<=8;i++)b.box(-d/2+i*d/8,3.6,.05,.08,7.2,.16,0x39434a,'metal')});
    for(const x of [-w*.4,-w*.13,w*.13,w*.4]){b.column(x,y(a+1.4)/2,a+1.4,.17,y(a+1.4),0xc6cacb);base.column(x,y(d*.12)/2,d*.12,.24,y(d*.12),0xd8dbda)}
    span(-w/2+4,w/2-4,6.4,x=>{for(const z of [-d*.3,d*.1])b.box(x,y(z)-.1,z,.3,.08,5,0xfff4dc,'light')});
  });
}

const PROPIAS={
  '78400':{'Edificio de viajeros':lleida},
  '60911':{'Vestíbulo histórico':alicante,'Nave histórica':naveAlicante},
  '79300':{'Vestíbulo de Girona':girona},
  '71500':{'Estación de Tarragona':tarragona},
  '60600':{'Vestíbulo':albacete},
  '05000':{'Edificio histórico':granada,'Vestíbulo':granadaNueva}
};
export const fachadaPropia=(layout,r)=>PROPIAS[layout.id]?.[r.name]||null;
