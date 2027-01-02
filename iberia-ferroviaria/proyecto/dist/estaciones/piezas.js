// Piezas sueltas de un plano: maquinaria y cierres de obra, estructuras a medio hacer, andenes nuevos,
// jardines y cubiertas singulares. Cada una ocupa un rectángulo (x, z, w, d, giro) del plano.
import {pasarela,pergola,cajaAV,nave} from './piezas-proyecto.js';
import {span,centers} from './geometry.js';
import {streetLevel} from './subsuelo.js';

const gris=0x8e9498,hormigon=0xbdb9ae,amarillo=0xf0b429,naranja=0xe8651c,blanco=0xf1f2ee,verde=0x1d7a5f,tierra=0x9c7f5c,madera=0xa9804f,oxido=0x8a4b2c;
const R=s=>()=>{s=Math.imul(s^s>>>15,2246822519)+0x9e3779b9|0;return ((s^s>>>13)>>>0)/4294967296};

function grua(b,p){
  const h=p.h||34,l=p.largo||38,c=p.color||amarillo;
  b.box(0,.35,0,5.2,.7,5.2,hormigon,'concrete');
  const celosia=(a,z,n,dir)=>{
    // Cuatro largueros y diagonales alternas.
    const k=.72;
    for(const s of [-1,1])for(const t of [-1,1]){
      const o=dir==='y'?[s*k,0,t*k]:[0,s*k*.8,t*k];
      b.beam(a.map((v,i)=>v+o[i]),z.map((v,i)=>v+o[i]),.15,.15,c,'paint');
    }
    for(let i=0;i<n;i++){
      const u=i/n,v=(i+1)/n,q=(r,o)=>a.map((m,j)=>m+(z[j]-m)*r+o[j]),e=i%2?1:-1;
      for(const s of [-1,1])b.beam(q(u,dir==='y'?[s*k,0,-e*k]:[0,-e*k*.8,s*k]),q(v,dir==='y'?[s*k,0,e*k]:[0,e*k*.8,s*k]),.075,.075,c,'paint');
      if(dir==='y')for(const s of [-1,1])b.beam(q(u,[-e*k,0,s*k]),q(v,[e*k,0,s*k]),.075,.075,c,'paint');
    }
  };
  celosia([0,.7,0],[0,h,0],Math.round(h/1.7),'y');
  b.box(0,h+.35,0,2.1,.7,2.1,c,'paint');
  b.box(1.25,h-.9,1.1,1.5,2.1,1.5,blanco,'paint');b.box(1.45,h-.6,1.3,1.5,1.1,1.5,0x35505c,'window');
  b.at(0,0,0,p.pluma||0,()=>{
    celosia([1,h+1.1,0],[l,h+1.1,0],Math.round(l/1.9),'x');
    celosia([-1,h+1.1,0],[-l*.32,h+1.1,0],Math.round(l*.32/1.9),'x');
    b.box(-l*.3,h-.2,0,2.4,2.9,1.5,hormigon,'concrete');
    b.beam([0,h+.7,0],[0,h+6.4,0],.3,.3,c,'paint');
    for(const x of [l*.62,-l*.3])b.tube([0,h+6.3,0],[x,h+1.8,0],.045,0x555b5e,'steel');
    const g=l*(p.carro||.58),y=p.gancho||h*.45;
    b.box(g,h+.1,0,1.3,.35,1.1,0x4b5054,'steel');
    for(const s of [-.25,.25])b.tube([g+s,h,0],[g+s,y,0],.025,0x3b4043,'steel');
    b.box(g,y-.25,0,.6,.6,.4,c,'paint');
  });
}
function valla(b,p){
  const w=p.w,d=p.d,paños=[[0,d/2,w,0],[0,-d/2,w,Math.PI],[w/2,0,d,Math.PI/2],[-w/2,0,d,-Math.PI/2]];
  paños.forEach(([x,z,l,a],i)=>{
    if(p.abierto?.includes(i))return;
    b.at(x,0,z,a,()=>{
      const n=Math.max(1,Math.round(l/2.5)),m=l/n;
      for(let k=0;k<n;k++){
        const u=-l/2+m*(k+.5);
        b.box(u,1.16,0,m-.03,2,.05,k%9===4?verde:blanco,'paint');
        b.box(u-m/2,1.1,-.06,.07,2.2,.07,gris,'steel');
        b.box(u-m/2,.1,-.35,.55,.2,.7,hormigon,'concrete');
      }
      b.box(0,2.2,0,l,.06,.07,gris,'steel');
      if(l>18&&p.rotulo!==false)for(let k=12;k<l-6;k+=40)b.sign(-l/2+k,1.3,.035,4.6,1.1,'Obras de mejora',0,{bg:'#f1f2ee',fg:'#1d7a5f',fontSize:.52});
    });
  });
}
function casetas(b,p){
  const n=Math.max(1,Math.round(p.w/6.1)),pisos=p.pisos||2;
  for(let y=0;y<pisos;y++)for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*6.1;
    b.at(x,y*2.7,0,0,()=>{
      b.box(0,1.33,0,6,2.6,2.44,y?0xe9ebe7:blanco,'paint');
      b.box(0,2.58,0,6.04,.12,2.48,verde,'paint');b.box(0,.08,0,6.04,.16,2.48,0x4b5458,'steel');
      b.box(-1.9,1.1,1.23,.9,2,.05,0xcfd4d2,'paint');
      for(const q of [0,1.9]){b.box(q,1.55,1.235,1.25,1,.05,0x2f4550,'window');b.box(q,1.55,1.23,1.36,1.11,.04,0xd6dad8,'paint')}
    });
  }
  if(pisos>1){
    b.box(0,2.72,1.85,n*6.1,.07,1.2,0x8a9094,'steel');
    span(-n*3.05,n*3.05,2,x=>{b.box(x,1.36,2.42,.06,2.72,.06,gris,'steel');b.box(x,3.3,2.42,.05,1.1,.05,amarillo,'paint')});
    b.box(0,3.84,2.42,n*6.1,.05,.05,amarillo,'paint');
    for(let i=0;i<13;i++)b.box(-n*3.05-.2-i*.28,2.6-i*.21,1.9,.3,.05,1,0x8a9094,'steel');
  }
}
function excavadora(b,p){
  const c=p.color||amarillo;
  for(const s of [-1,1]){b.box(s*1.15,.48,0,.6,.86,3.7,0x2c2f31,'cloth');for(const z of [-1.5,-.5,.5,1.5])b.solid('wheel',s*1.47,.45,z,.1,.62,.62,0x4a4d4f,'steel');}
  b.at(0,0,0,p.torre||.5,()=>{
    b.box(0,1.15,0,2.3,.25,2.3,0x3a3e41,'steel');b.box(.2,1.85,-.75,2.5,1.2,2.1,c,'paint');b.box(0,1.75,-2,2.4,1,.6,0x3a3e41,'paint');
    b.box(-.75,2.1,.95,1,1.75,1.5,c,'paint');b.box(-.75,2.25,.99,1.03,1.2,1.34,0x24343c,'window');
    b.beam([.35,1.6,.9],[.35,4.4,3.6],.42,.55,c,'paint');b.beam([.35,4.4,3.5],[.35,2.1,6.1],.34,.45,c,'paint');
    b.tube([.35,1.9,1.7],[.35,3.5,2.9],.1,0xc8ccce,'metal');b.tube([.35,4.9,3.2],[.35,3.9,4.6],.09,0xc8ccce,'metal');
    b.box(.35,1.5,6.1,1.15,.95,.9,0x55504a,'steel',0,.5);
    for(let i=-2;i<3;i++)b.box(.35+i*.24,1,6.35,.1,.3,.16,0x6b655d,'steel');
  });
}
function camion(b,p){
  const hor=p.cuba;
  b.box(0,.95,0,2.3,.3,8.2,0x3a3e41,'steel');
  b.box(0,2,3.3,2.45,2.1,1.9,p.color||blanco,'paint');b.box(0,2.4,4.02,2.2,.95,.5,0x22323a,'window');b.box(0,1,4.28,2.4,.5,.12,0x3a3e41,'paint');
  for(const s of [-.8,.8])b.box(s,1.15,4.33,.38,.2,.06,0xfff2c9,'light');
  for(const s of [-1,1])for(const z of [3,-1.2,-2.6])b.solid('wheel',s*1.05,.52,z,.34,1.04,1.04,0x232526,'cloth');
  if(hor){
    b.transformed(new (Object.getPrototypeOf(b.transform).constructor)().makeRotationX(-.16).setPosition(0,2.55,-1.2),()=>{
      b.solid('oval',0,0,0,2.4,2.4,4.9,p.color||blanco,'paint');b.solid('oval',0,0,-.2,2.43,2.43,1,naranja,'paint');
    });
    b.box(0,2.2,-3.9,1,1.6,.6,0x6a7074,'steel');
  }else{
    b.box(0,1.35,-1.1,2.4,.18,5.6,naranja,'paint');
    for(const s of [-1,1])b.box(s*1.2,2.05,-1.1,.1,1.4,5.6,naranja,'paint');
    for(const z of [1.7,-3.9])b.box(0,2.05,z,2.4,1.4,.1,naranja,'paint');
    b.ball(0,2.35,-1.1,2.2,1.5,5,tierra,'flat');
  }
}
function monton(b,p){
  const r=R(Math.round(p.x*7+p.z*13)|1),h=p.h||Math.min(p.w,p.d)*.34;
  b.grid(10,8,(u,v)=>{
    const a=(u-.5)*2,c=(v-.5)*2,k=Math.max(0,1-Math.hypot(a,c));
    return [a*p.w/2,Math.pow(k,.8)*h*(1+.16*Math.sin(u*17+v*11)),-c*p.d/2];
  },p.color||tierra,p.mat||'flat');
  for(let i=0;i<9;i++)b.ball((r()-.5)*p.w*.8,.12,(r()-.5)*p.d*.8,.3+r()*.5,.25+r()*.2,.3+r()*.4,p.color||tierra,'flat');
}
function tierraMovida(b,p){
  b.floor(0,.035,0,p.w,p.d,p.color||0xa98d69,'ballast');
  const r=R(Math.round(p.w*31+p.d)|3);
  for(let i=0;i<Math.min(7,p.w/6);i++)b.floor((r()-.5)*p.w*.8,.045+i*.001,0,.5,p.d*.96,0x8a6f4f,'flat');
}
function acopio(b,p){
  // Traviesas, carriles, ferralla y palés.
  const n=Math.max(1,Math.floor(p.w/3.4));
  for(let i=0;i<n;i++)b.at((i-(n-1)/2)*3.3,0,0,0,()=>{
    if(i%3===0)for(let y=0;y<5;y++)for(let k=-3;k<4;k++)b.box(0,.2+y*.33,k*.34,2.6,.23,.27,0xc4c0b6,'concrete');
    else if(i%3===1){for(const z of [-2,0,2])b.box(0,.1,z,2.4,.2,.2,madera,'floor');for(let k=0;k<11;k++)b.box(-1.05+k*.21,.3,0,.07,.16,Math.min(p.d,12),oxido,'steel')}
    else for(let y=0;y<2;y++)for(const z of [-.8,.8]){b.box(0,.1+y*1,z,1.25,.13,1.05,madera,'floor');b.box(0,.58+y*1,z,1.15,.78,.98,y?0xb7a58c:0xd2cdc2,y?'brick':'concrete')}
  });
}
function operario(b,x,z,yaw=0,pose=0){
  b.at(x,0,z,yaw,()=>{
    for(const s of [-1,1]){b.solid('ball',s*.1,.45,pose*s*.1,.17,.88,.19,0x2c3d55,'cloth');b.box(s*.1,.06,.05+pose*s*.1,.12,.11,.28,0x2a2622,'cloth')}
    b.solid('ball',0,1.14,0,.44,.68,.28,0xf27d1f,'cloth');b.box(0,1.06,0,.455,.06,.295,0xe9f0d8,'light');
    for(const s of [-1,1])b.beam([s*.25,1.38,0],[s*.3,.98,.16+.14*pose],.11,.12,0xf27d1f,'cloth');
    b.ball(0,1.6,.01,.2,.25,.22,0xb98a6a,'cloth');b.ball(0,1.69,0,.29,.2,.31,amarillo,'paint');b.box(0,1.66,.13,.24,.025,.14,amarillo,'paint');
  });
}
function cuadrilla(b,p){
  const r=R(Math.round(p.x*3+p.z*5)|1),n=p.n||5;
  for(let i=0;i<n;i++)operario(b,(r()-.5)*p.w,(r()-.5)*p.d,r()*6.28,r()>.5?1:0);
  for(let i=0;i<n;i++)cono(b,(r()-.5)*p.w*1.2,(r()-.5)*p.d*1.2);
}
function cono(b,x,z){b.box(x,.03,z,.4,.06,.4,0x33373a,'paint');b.solid('taper',x,.38,z,.3,.68,.3,naranja,'paint');b.column(x,.42,z,.085,.13,0xf7f4ea,'paint')}
function estructura(b,p){
  // Pórticos de hormigón con forjado, puntales y esperas de ferralla.
  const h=p.h||6,nx=Math.max(1,Math.round(p.w/8)),nz=Math.max(1,Math.round(p.d/8)),hecho=p.hecho??.65;
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
    const x=-p.w/2+p.w*i/nx,z=-p.d/2+p.d*j/nz;
    b.box(x,h/2,z,.62,h,.62,hormigon,'concrete');
    for(const s of [-.2,.2])for(const t of [-.2,.2])b.tube([x+s,h,z+t],[x+s,h+1.4,z+t],.016,oxido,'steel');
  }
  const d=p.d*hecho;
  b.box(0,h-.2,-p.d/2+d/2,p.w+1,.42,d,hormigon,'concrete');
  for(let i=0;i<=nx;i++)b.box(-p.w/2+p.w*i/nx,h-.65,0,.5,.55,p.d,0xb2aea3,'concrete');
  b.box(0,h-.08,-p.d/2+d+2,p.w,.1,4,madera,'floor');
  span(-p.w/2+1.5,p.w/2-1.5,2.6,x=>span(-p.d/2+d-1,-p.d/2+d+3.6,2.2,z=>{if(z<p.d/2){b.tube([x,0,z],[x,h-.5,z],.045,naranja,'steel')}}));
  span(-p.w/2,p.w/2,2.5,x=>{b.box(x,h+.55,-p.d/2-.4,.05,1.1,.05,amarillo,'paint')});
  for(const y of [.55,1.05])b.box(0,h+y,-p.d/2-.4,p.w,.05,.05,amarillo,'paint');
}
function andamio(b,p){
  const h=p.h||10,n=Math.max(1,Math.round(p.w/2.5)),m=Math.max(1,Math.round(h/2));
  for(let i=0;i<=n;i++)for(const z of [0,1])b.tube([-p.w/2+p.w*i/n,0,z],[-p.w/2+p.w*i/n,h+1,z],.03,0xb9bec0,'metal');
  for(let j=1;j<=m;j++){
    const y=h*j/m;b.box(0,y,.5,p.w,.05,.95,0x9a7c52,'floor');
    for(const e of [.5,1])b.tube([-p.w/2,y+e,1],[p.w/2,y+e,1],.022,0xb9bec0,'metal');
    for(let i=j%3;i<n;i+=3)b.tube([-p.w/2+p.w*i/n,y-h/m,1],[-p.w/2+p.w*(i+1)/n,y,1],.022,0xb9bec0,'metal');
  }
  if(p.malla!==false)b.wall(0,h/2,1.1,p.w,h,0x6fae8c,'glass');
}
function pantallas(b,p){
  // Cabezas de muros pantalla y losa de cubierta del túnel, a ras de calle.
  for(const s of [-1,1]){b.box(s*p.w/2,.2,0,1,.5,p.d,hormigon,'concrete');span(-p.d/2+1,p.d/2-1,1.3,z=>{for(const q of [-.3,.3])b.tube([s*p.w/2+q,.4,z],[s*p.w/2+q,1.3,z],.016,oxido,'steel')})}
  const d=p.d*(p.hecho??.7);b.box(0,.12,-p.d/2+d/2,p.w,.3,d,0xc9c5ba,'concrete');
  span(-p.d/2+d,p.d/2-2,6,z=>b.box(0,.02,z,p.w,.6,.7,0xb2aea3,'concrete'));
}
function rotulo(b,p){
  const w=p.w||9,h=p.h||4.6;
  for(const s of [-1,1])b.box(s*w*.38,(h+2)/2,-.12,.2,h+2,.2,gris,'steel');
  b.box(0,2+h/2,-.03,w,h,.08,blanco,'paint');b.box(0,2+h-.35,.02,w,.7,.03,verde,'paint');
  b.sign(0,2+h-.35,.045,w*.96,.5,'Admin · Alta velocidad'.replace(' · ','  '),0,{bg:'#1d7a5f',fg:'#ffffff',fontSize:.66});
  b.sign(0,2+h*.55,.045,w*.94,h*.3,p.texto||'Obras de la estación',0,{bg:'#f1f2ee',fg:'#173b33',fontSize:.56,weight:750});
  b.sign(0,2+h*.2,.045,w*.94,h*.2,p.pie||'Disculpen las molestias',0,{bg:'#f1f2ee',fg:'#4d625c',fontSize:.55});
}
function via(b,p){
  // Vía nueva todavía sin servicio: balasto limpio, traviesas de hormigón y carril, acabada hasta «hecho».
  const y=-.68,k=p.hecho??1,g=(p.gauge||1435)/2000,l=p.d;
  b.box(0,y-.3,0,3.7,.34,l,0xb8aa97,'ballast');
  const n=Math.floor(l*k/.6);for(let i=0;i<n;i++)b.box(0,y-.14,-l/2+.4+i*.6,2.6,.2,.27,0xc8c4b9,'concrete');
  for(const s of [-1,1])b.box(s*(g+.036),y-.01,-l/2+l*k*.5,.07,.16,l*k,0xa5714f,'rail');
}
function anden(b,p){
  const l=p.d,k=p.hecho??1;
  b.box(0,-.5,0,p.w,1,l,hormigon,'concrete');
  b.floor(0,.012,-l/2+l*k/2,p.w-.1,l*k,p.color||0xc9c5bb,'granite');
  if(k>=1)for(const s of [-1,1])b.floor(s*(p.w/2-.75),.02,0,.4,l,0xe9c14b,'paint');
  if(p.marquesina){
    const n=Math.round(l*.72/9),h=4.9;
    for(let i=0;i<=n;i++){
      const z=-l*.36+i*l*.72/n,puesto=i/n<=(p.cubierto??1);
      b.box(0,h/2,z,.34,h,.34,0x4d555a,'steel');
      for(const s of [-1,1])b.beam([0,h-.4,z],[s*p.w*.47,h+.55,z],.18,.26,0x4d555a,'steel');
      if(puesto&&i<n)for(const s of [-1,1])b.panel([[0,h+.05,z],[s*p.w*.5,h+.72,z],[s*p.w*.5,h+.72,z+l*.72/n],[0,h+.05,z+l*.72/n]].slice()[s>0?'reverse':'slice'](),blanco,'paint'),
        b.panel([[0,h+.12,z],[s*p.w*.5,h+.79,z],[s*p.w*.5,h+.79,z+l*.72/n],[0,h+.12,z+l*.72/n]].slice()[s>0?'slice':'reverse'](),0xd8dbd8,'corrugated');
    }
  }
}
function edificio(b,p){
  // Volumen de vidrio y paneles claros con cubierta volada, para terminales nuevas.
  const h=p.h||12,{w,d}=p,y=p.alto||0;
  b.box(0,y+.1,0,w,.3,d,hormigon,'concrete');
  if(y>2)span(-w/2+2,w/2-2,13,x=>span(-d/2+2,d/2-2,13,z=>b.box(x,y/2,z,.9,y,.9,hormigon,'concrete')));
  for(const [a,l,e] of [[0,w,d],[Math.PI/2,d,w],[Math.PI,w,d],[-Math.PI/2,d,w]])b.at(0,y,0,a,()=>{
    b.wall(0,h/2,e/2,l,h,0xa9c6cb,'glass');
    span(-l/2,l/2,3.2,x=>b.box(x,h/2,e/2,.12,h,.26,0x59646a,'aluminium'));
    for(const q of [.15,h*.34,h*.67])b.box(0,q,e/2,l,.16,.2,0x59646a,'aluminium');
  });
  b.box(0,y+h+.5,0,w+7,1,d+7,blanco,'paint');b.box(0,y+h-.04,0,w+6.6,.1,d+6.6,0xd9c9a8,'floor');
  span(-w/2+5,w/2-5,9,x=>b.box(x,y+h+1.25,0,3,.6,d*.82,0x9fb8bf,'skylight'));
  if(p.nombre)b.sign(0,y+h+.5,d/2+3.53,Math.min(w*.7,18),.82,p.nombre,0,{bg:'#f1f2ee',fg:'#1f3640',fontSize:.74});
}
function losaPlaza(b,p){
  // Plaza elevada sobre las vías, con jardineras y barandillas.
  const h=p.h||7,{w,d}=p;
  b.box(0,h-.45,0,w,.9,d,hormigon,'concrete');b.floor(0,h+.02,0,w-.6,d-.6,0xcfc8ba,'granite');
  for(const x of p.pilares||[])span(-d/2+2,d/2-2,10,z=>b.box(x-p.x,(h-.9)/2-.4,z,.8,h-.1,.8,hormigon,'concrete'));
  if(p.acabada!==false){
    span(-w/2+7,w/2-7,13,x=>span(-d/2+8,d/2-8,15,z=>{b.box(x,h+.3,z,4.6,.6,4.6,0xa79d8c,'concrete');b.floor(x,h+.61,z,4.2,4.2,0x6d8d4c,'turf');arbol(b,{x,z,y:h+.6,h:4.6})}));
  }
  for(const [a,l,e] of [[0,w,d],[Math.PI/2,d,w],[Math.PI,w,d],[-Math.PI/2,d,w]])b.at(0,h,0,a,()=>{b.wall(0,.6,e/2-.2,l,1.1,0xa9c6cb,'glass');b.box(0,1.16,e/2-.2,l,.06,.08,0x59646a,'aluminium')});
}
function arbol(b,p){
  const y=p.y||0,h=p.h||6,r=R(Math.round((p.x||0)*11+(p.z||0)*17)|1);
  b.beam([p.x||0,y,p.z||0],[(p.x||0)+.1,y+h*.5,p.z||0],.22,.22,0x6b513a,'floor');
  for(let i=0;i<6;i++){const a=r()*6.28,k=r()*h*.2;b.ball((p.x||0)+Math.cos(a)*k,y+h*(.55+r()*.33),(p.z||0)+Math.sin(a)*k,h*(.36+r()*.16),h*(.28+r()*.14),h*(.36+r()*.16),[0x5d7c3f,0x6d8d4c,0x4f6e3a][i%3],'leaf')}
}
function palmera(b,p){
  const h=p.h||11,r=R(Math.round(p.x*11+p.z*17)|1);let x=0,z=0;
  for(let i=0;i<7;i++){const nx=x+(r()-.5)*.14,nz=z+(r()-.5)*.14;b.tube([x,h*i/7,z],[nx,h*(i+1)/7,nz],.24-.012*i,i%2?0x8b7355:0x7c6549,'floor');x=nx;z=nz}
  b.ball(x,h,z,.95,.8,.95,0x8b7b4a,'leaf');
  for(let i=0;i<17;i++){
    const a=i*2.4,cae=i%3,l=2.9+r()*.8,c=Math.cos(a),s=Math.sin(a);let u=[x,h+.2,z],w=.28;
    for(let k=1;k<=4;k++){
      const t=k/4,v=[x+c*l*t,h+.3+Math.sin(t*2.5)*(1.25-cae*.55)-t*t*(.9+cae*.9),z+s*l*t],q=.5*Math.sin(Math.PI*Math.min(.97,t*.85+.1));
      b.panel([[u[0]-s*w,u[1]-.12,u[2]+c*w],[v[0]-s*q,v[1]-.12,v[2]+c*q],[v[0],v[1],v[2]],[u[0],u[1],u[2]]],0x5f8a45,'leaf');
      b.panel([[u[0],u[1],u[2]],[v[0],v[1],v[2]],[v[0]+s*q,v[1]-.12,v[2]-c*q],[u[0]+s*w,u[1]-.12,u[2]-c*w]],0x6c9850,'leaf');
      u=v;w=q;
    }
  }
}
function jardin(b,p){
  b.floor(0,.03,0,p.w,p.d,p.color||0x7f9c5c,'turf');
  for(const s of [-1,1]){b.box(s*p.w/2,.09,0,.18,.2,p.d,0xbab4a6,'concrete');b.box(0,.09,s*p.d/2,p.w,.2,.18,0xbab4a6,'concrete')}
  const r=R(Math.round(p.x*5+p.z*3)|1),n=Math.round(p.w*p.d/(p.cada||90));
  for(let i=0;i<n;i++){const q={x:(r()-.5)*(p.w-3),z:(r()-.5)*(p.d-3),h:4.5+r()*3.5};if(p.palmeras&&i%2)b.at(q.x,0,q.z,0,()=>palmera(b,{...q,h:8+r()*4}));else arbol(b,q)}
}
function pavimento(b,p){
  // Losas grandes con juntas de otro tono.
  const c=p.color||0xe9dfcd;b.floor(0,.022,0,p.w,p.d,c,'concrete');
  const l=p.w>p.d?p.w:p.d,a=p.w>p.d?p.d:p.w;
  span(-l/2+3,l/2-3,6,u=>p.w>p.d?b.floor(u,.028,0,.28,a,0xb9a88e,'concrete'):b.floor(0,.028,u,a,.28,0xb9a88e,'concrete'));
}
// «La Elíptica»: pérgola ovalada de la plaza de Murcia. Costillas de madera que se curvan hacia dentro, aros de
// tubo azul, correas rosas y trepadoras, según las láminas del proyecto ganador (2025).
function eliptica(b,p){
  const A=p.w/2,B=p.d/2,n=46,h=6.2,P=(a,k,y)=>[Math.cos(a)*(A-k),y,Math.sin(a)*(B-k)],r=R(77);
  const perfil=[[0,0],[-.35,1.6],[-.1,3.2],[.9,4.7],[2.7,5.8],[5.2,h]];
  b.floor(0,.03,0,A*1.1,B*1.1,0x7f9c5c,'turf');
  for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2;if(Math.abs(Math.sin(a))<.16)continue;      // dos bocas de paso
    for(let j=1;j<perfil.length;j++)b.beam(P(a,...perfil[j-1]),P(a,...perfil[j]),.2,.44-.05*j,0xa8774a,'floor');
  }
  for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2,c=(i+1)/n*Math.PI*2;
    b.tube(P(a,1.1,4.9),P(c,1.1,4.9),.07,0x2fa9cf,'paint');b.tube(P(a,5.3,h+.05),P(c,5.3,h+.05),.07,0x2fa9cf,'paint');
    for(let k=0;k<5;k++){const u=1.9+k*.75,y=5.25+k*.2;b.beam(P(a,u,y),P(c,u,y),.05,.14,[0xd4687c,0xc94f6c,0xe08a94][k%3],'paint')}
    if(i%2===0)for(let k=0;k<3;k++)b.ball(...P(a+r()*.1,1+r()*4,5.4+r()*.9),.9+r(),.45+r()*.3,.9+r(),[0x4f7a3a,0x64903f,0x3f6a34][k],'leaf');
  }
  b.at(0,0,0,0,()=>{b.column(0,2,0,.16,4,0xbfc5c8,'metal');b.box(0,4.9,0,3.2,1.9,.35,0x23303a,'screen')});
  for(let i=0;i<10;i++){const a=i/10*6.283+.3;b.at(Math.cos(a)*A*.5,0,Math.sin(a)*B*.5,-a+Math.PI/2,()=>b.box(0,.24,0,2.2,.46,.6,0xcac2b2,'concrete'))}
}
const piezas={grua,valla,casetas,excavadora,camion,monton,tierra:tierraMovida,acopio,cuadrilla,estructura,andamio,pantallas,rotulo,via,anden,edificio,losaPlaza,arbol:(b,p)=>arbol(b,{h:p.h}),palmera,jardin,pavimento,eliptica,pasarela,pergola,cajaAV,nave};
// Las que tapan el interior se ocultan con la cubierta en los cortes por planta.
const altas=new Set(['grua','edificio','losaPlaza','estructura','andamio','pergola','cajaAV','nave']);

export function colocarPiezas(base,cover,layout,level){
  const lista=(Array.isArray(layout.piezas)?layout.piezas:[]).filter(p=>(p.level||'P0')===level.id&&piezas[p.tipo]);
  if(!lista.length)return;
  const calle=streetLevel(layout)-level.y;
  for(const p of lista){
    const b=altas.has(p.tipo)?cover:base,y=(p.nivel==='anden'?0:calle)+(p.y||0);
    const q={w:6,d:6,...p,x:+p.x||0,z:+p.z||0};
    b.at(q.x,y+.02,q.z,(q.giro||0)*Math.PI/180,()=>piezas[p.tipo](b,q));
  }
}
