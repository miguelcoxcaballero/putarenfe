// Especies del invernadero de Atocha. Cada función devuelve una malla a escala real para un
// nivel de detalle: 0 de cerca, 1 a media distancia, 2 lejos.
import {Malla,hoja,rombo,tubo,fronda,abanico,ramo,perfiles,loseta,tinta,funde,mezcla,TAU} from './malla.js';
import {seeded} from '../../estaciones/layout.js';

const {sin,cos,PI,pow,min,max,floor}=Math;
const ORO=2.39996;                                      // ángulo áureo: así reparten las hojas las plantas
const rango=(r,a,b)=>a+(b-a)*r();
const elige=(r,l)=>l[floor(r()*l.length)];

// --- Palmeras -----------------------------------------------------------------
function estipite(m,r,{alto,radio,base=1.5,curva=.5,lados,tramos,color,colorAlto,tile='anillado',vuelta=2}){
  const an=r()*TAU,d=curva*alto*.06,pts=[];
  for(let k=0;k<=tramos;k++){
    const t=k/tramos,b=1+(base-1)*pow(1-t,6)+.10*sin(t*PI*.9),x=d*(t*t)+.02*sin(t*7);
    pts.push([cos(an)*x,alto*t-.12*(1-t),sin(an)*x,radio*b*(1-.18*t)]);
  }
  tubo(m,pts,{lados,color:tinta(color),colorAlto:tinta(colorAlto),tile,luz:[.55,.9],peso:[0,.10],vueltas:vuelta});
  return pts.at(-1);
}
// Palma real australiana (Archontophoenix): tronco gris anillado, capitel verde y copa limpia.
export function palmaReal(d,s=1){
  const m=new Malla(),r=seeded('real'+s),alto=10,c=estipite(m,r,{alto,radio:.115,base:1.75,curva:rango(r,.15,.9),lados:[11,7,4][d],tramos:[14,7,3][d],color:0x9c9b95,colorAlto:0xaaa9a0});
  const [x,y,z]=c,cap=1.15;
  tubo(m,[[x,y-.05,z,.10],[x,y+.12,z,.135],[x,y+cap*.55,z,.115],[x,y+cap,z,.065]],{lados:[9,6,4][d],color:tinta(0x7f9b52),colorAlto:tinta(0x5d8a3a),luz:[.8,.8],peso:[.1,.12]});
  const n=[15,13,9][d];
  for(let k=0;k<n;k++){
    const f=k/n,an=k*ORO+rango(r,-.12,.12),al=mezcla(1.32,-.22,pow(f,.8)),q=.9+.2*r();
    fronda(m,{r,base:[x+.05*cos(an),y+cap-.12*f,z+.05*sin(an)],rumbo:an,alza:al,caida:mezcla(1.05,1.25,f),curva:1.25,desvio:rango(r,-.25,.25),largo:3.0*q,pares:[34,19,8][d],
      folio:{largo:.78,ancho:[.055,.094,.21][d],abre:[1.25,.62],V:.28,cae:.30},color:elige(r,[0x3f6a2a,0x47722c,0x3a6330]),punta:elige(r,[0x66903c,0x5c8838]),raquis:0x86984a,grosor:.021,
      giro:rango(r,-.5,.5),detalle:d,luz:[mezcla(.75,.5,f),mezcla(1,.78,f)],peso:[.12,1],fase:r(),desde:.13});
  }
  if(d<2)for(let k=0;k<3;k++){                         // racimos de frutos bajo el capitel
    const an=k*2.1+1;
    for(let j=0;j<(d?4:9);j++)hoja(m,{base:[x+.11*cos(an),y+.02,z+.11*sin(an)],rumbo:an+rango(r,-.6,.6),alza:-.35,caida:1.1,largo:rango(r,.4,.75),ancho:.028,n:d?1:3,pliegue:.9,tile:'petalo',color:tinta(0xb9b06a),punta:tinta(j%3?0xb8452a:0xd9a34a),luz:[.6,.8],peso:[.1,.6]});
  }
  return m;
}
// Pindó o coco plumoso (Syagrus): copa despeinada, folíolos en varios planos, vainas secas.
export function pindo(d,s=1){
  const m=new Malla(),r=seeded('pindo'+s),alto=9,c=estipite(m,r,{alto,radio:.15,base:1.35,curva:rango(r,.2,1),lados:[11,7,4][d],tramos:[14,7,3][d],color:0x8b8983,colorAlto:0x918c82});
  const [x,y,z]=c;
  tubo(m,[[x,y-.25,z,.13],[x,y+.15,z,.20],[x,y+.55,z,.15],[x,y+.95,z,.05]],{lados:[9,6,4][d],color:tinta(0x7f7058),colorAlto:tinta(0x7d8450),tile:'yagua',luz:[.7,.7],peso:[.1,.12]});
  const n=[17,14,10][d];
  for(let k=0;k<n;k++){
    const f=k/n,an=k*ORO+rango(r,-.2,.2),al=mezcla(1.36,-.45,pow(f,.85)),q=.88+.24*r(),seca=f>.93;
    fronda(m,{r,base:[x+.08*cos(an),y+.62-.45*f,z+.08*sin(an)],rumbo:an,alza:al,caida:mezcla(1.25,1.15,f),curva:1.35,desvio:rango(r,-.3,.3),largo:3.3*q,pares:[38,20,8][d],
      folio:{largo:.70,ancho:[.039,.078,.19][d],abre:[1.2,.55],V:.12,cae:.62},plumosa:d===2?0:.42,color:seca?0x8d7443:elige(r,[0x40662f,0x4c7236,0x395d2c]),punta:seca?0xa58a55:elige(r,[0x6b8f45,0x5f8640]),
      raquis:seca?0x9a7f50:0x7c8a45,grosor:.024,giro:rango(r,-.4,.4),detalle:d,luz:[mezcla(.72,.45,f),mezcla(1,.72,f)],peso:[.12,1],fase:r(),desde:.16});
  }
  return m;
}
// Livistona: hojas en abanico con las puntas colgando.
export function livistona(d,s=1){
  const m=new Malla(),r=seeded('livistona'+s),alto=7.5,c=estipite(m,r,{alto,radio:.14,base:1.5,curva:rango(r,.1,.7),lados:[11,7,4][d],tramos:[12,6,3][d],color:0x85817a,colorAlto:0x8a8274});
  const [x,y,z]=c;
  tubo(m,[[x,y-.5,z,.13],[x,y,z,.21],[x,y+.45,z,.10]],{lados:[8,6,4][d],color:tinta(0x756750),colorAlto:tinta(0x7a8046),tile:'yagua',luz:[.6,.65],peso:[.1,.1]});
  const n=[22,18,13][d];
  for(let k=0;k<n;k++){
    const f=k/n,an=k*ORO+rango(r,-.15,.15),al=mezcla(1.35,-.75,pow(f,.9)),L=rango(r,1.15,1.55),b=[x+.09*cos(an),y+.25-.4*f,z+.09*sin(an)];
    const o={base:b,rumbo:an,alza:al,caida:.35,largo:L};
    if(d<2)hoja(m,{...o,ancho:.05,n:d?1:3,pliegue:.7,tile:'tallo',color:tinta(0x7c8b45),punta:tinta(0x8d9a50),perfil:()=>.8,luz:[.5,.7],peso:[.1,.3]});
    abanico(m,{...o,r,radio:rango(r,.78,.98),rayos:30,color:elige(r,[0x4b7233,0x43692f,0x557a35]),punta:f>.85?0x9a9150:0x7b9a4a,detalle:d,luz:[mezcla(.7,.45,f),mezcla(1,.7,f)],peso:[.3,1],fase:r(),cuelga:.55,quiebro:.45});
  }
  return m;
}
// Kentia (Howea): la palmera de interior, frondas oscuras muy arqueadas. Alto total ~4,5 m.
export function kentia(d,s=1){
  const m=new Malla(),r=seeded('kentia'+s),troncos=s%2?1:3;
  for(let q=0;q<troncos;q++){
    const g=q*2.2+r(),e=troncos>1?.34:0,h=rango(r,1.1,2.2),mm=new Malla(),c=estipite(mm,r,{alto:h,radio:.055,base:1.4,curva:1,lados:[8,6,3][d],tramos:[7,4,2][d],color:0x6f7a4a,colorAlto:0x6d8a45});
    const n=[9,8,7][d];
    for(let k=0;k<n;k++){
      const f=k/n,an=k*ORO+rango(r,-.2,.2),al=mezcla(1.45,.55,f);
      fronda(mm,{r,base:[c[0],c[1]-.12*f,c[2]],rumbo:an,alza:al,caida:mezcla(1.15,1.75,f),curva:1.7,largo:rango(r,1.9,2.6),pares:[26,16,8][d],
        folio:{largo:.60,ancho:[.050,.075,.15][d],abre:[1.15,.7],V:-.02,cae:.50},color:elige(r,[0x2d5226,0x345a2a,0x294b26]),punta:elige(r,[0x4c7634,0x54803a]),raquis:0x6d8440,grosor:.013,
        giro:rango(r,-.3,.3),detalle:d,luz:[mezcla(.6,.45,f),mezcla(1,.8,f)],peso:[.08,.9],fase:r(),desde:.34});
    }
    m.suma(mm,e*cos(g),0,e*sin(g),r()*TAU,1,1);
  }
  return m;
}
// Helecho arborescente (Cyathea).
export function helechoArboreo(d,s=1){
  const m=new Malla(),r=seeded('cyathea'+s),c=estipite(m,r,{alto:3,radio:.10,base:1.5,curva:.8,lados:[9,6,4][d],tramos:[8,4,2][d],color:0x4d443a,colorAlto:0x574c3e,tile:'fibra'});
  const [x,y,z]=c,n=[14,12,9][d];
  for(let k=0;k<n;k++){
    const f=k/n,an=k*ORO+rango(r,-.15,.15);
    fronda(m,{r,base:[x+.05*cos(an),y,z+.05*sin(an)],rumbo:an,alza:mezcla(1.2,.15,f),caida:mezcla(1.1,1.0,f),curva:1.4,largo:rango(r,1.7,2.15),pares:[22,13,6][d],
      folio:{largo:.46,ancho:[.125,.19,.34][d],abre:[1.35,.85],V:.05,cae:.22},tile:'pinna',color:elige(r,[0x3f6e2c,0x487a30]),punta:0x78a043,raquis:0x5a4a2c,grosor:.014,detalle:d,peine:'peineHelecho',
      luz:[mezcla(.7,.5,f),1],peso:[.08,.9],fase:r(),desde:.10,forma:t=>pow(sin(PI*pow(min(1,max(0,t)),.62)),.75)});
  }
  if(d===0)for(let k=0;k<5;k++)hoja(m,{base:[x,y,z],rumbo:k*1.3,alza:1.5,caida:-2.5,curva:2.2,largo:rango(r,.35,.6),ancho:.03,n:5,tile:'fibra',color:tinta(0x7b6a35),perfil:()=>.8,luz:[.8,1]});
  return m;
}

// --- Hojas grandes --------------------------------------------------------------
// Platanera: seudotallo de vainas y limbos enormes que el roce del aire va rasgando.
export function platanera(d,s=1){
  const m=new Malla(),r=seeded('musa'+s),tallos=[3,2,2][d];
  for(let q=0;q<tallos;q++){
    const an0=q*2.3+r(),R=q?rango(r,.35,.6):0,h=q===0?rango(r,2.0,2.5):rango(r,.8,1.6),k0=h/2.3,x=R*cos(an0),z=R*sin(an0),ix=.10*cos(an0),iz=.10*sin(an0);
    tubo(m,[[x,-.05,z,.15*k0+.02],[x+ix*.3,h*.35,z+iz*.3,.115*k0+.015],[x+ix,h,z+iz,.065*k0+.012]],{lados:[9,6,4][d],color:tinta(0x7d7a45),colorAlto:tinta(0x7f9a4c),tile:'tallo',luz:[.45,.85],peso:[0,.12]});
    const n=q===0?[9,8,6][d]:[6,5,3][d];
    for(let k=0;k<n;k++){
      const f=(k+.5)/n,an=k*ORO+r()*.4,L=rango(r,1.75,2.35)*(.55+.45*k0),W=L*.27,col=elige(r,[0x4f8032,0x588a35,0x45742e]),pun=elige(r,[0x7ea645,0x6f9c40]);
      const base=[x+ix+.03*cos(an),h-.05*f,z+iz+.03*sin(an)],alza=mezcla(1.45,.55,f),luz=[mezcla(.8,.55,f),mezcla(1,.75,f)],fase=r();
      if(d===2){hoja(m,{base,rumbo:an,alza,caida:mezcla(.9,1.75,f),curva:1.6,largo:L*1.15,ancho:W,n:3,pliegue:.3,perfil:perfiles.remo,tile:'platano',color:col,punta:pun,luz,peso:[.1,.8],fase});continue}
      limboRasgado(m,r,{base,rumbo:an,alza,caida:mezcla(.8,1.8,f),L,W,col,pun,luz,fase,roto:mezcla(.15,.8,f),d});
    }
  }
  return m;
}
function limboRasgado(m,r,{base,rumbo,alza,caida,L,W,col,pun,luz,fase,roto,d}){
  // Pecíolo y nervio en un solo tubo; el limbo va por tiras a cada lado.
  const n=d===0?12:6,pe=.2,ejeL=[],tot=L*(1+pe);let [x,y,z]=base;const dir=t=>alza-caida*pow(t,1.6);
  for(let k=0;k<=n;k++){const t=k/n;ejeL.push([x,y,z,dir(t)]);const a=dir((k+.5)/n),p=tot/n;x+=cos(rumbo)*cos(a)*p;y+=sin(a)*p;z+=sin(rumbo)*cos(a)*p}
  tubo(m,ejeL.map((q,k)=>[q[0],q[1]-.008,q[2],.021*(1-.86*k/n)]),{lados:d?3:4,color:tinta(0xa3ad62),colorAlto:tinta(0xb5bf70),luz,peso:[.05,.8],fase});
  const en=t=>{const f=min(.9999,max(0,t))*n,k=floor(f),q=f-k,a=ejeL[k],b=ejeL[k+1];return [mezcla(a[0],b[0],q),mezcla(a[1],b[1],q),mezcla(a[2],b[2],q),mezcla(a[3],b[3],q)]};
  const lx=-sin(rumbo),lz=cos(rumbo),[U0,tv,U1,tz]=loseta('platano'),U=[U0,0,U1];
  for(const lado of [-1,1]){
    let t=pe/(1+pe);
    while(t<.995){
      const paso=(d===0?rango(r,.05,.13):rango(r,.13,.24)),t1=min(1,t+paso),suelto=r()<roto?rango(r,.15,.75):rango(r,-.03,.05);
      const vi=m.nv,ii=m.i.length,g=.28-suelto,hueco=suelto>.1?.012:0,ids=[];
      for(const tt of [t+hueco,t1-hueco*.5]){
        const u=(tt-pe/(1+pe))/(1-pe/(1+pe)),q=en(tt),w=W*.5*perfiles.remo(min(.9995,max(.002,u))),ca=cos(g),sa=sin(g),a=q[3];
        const ux=-cos(rumbo)*sin(a),uy=cos(a),uz=-sin(rumbo)*sin(a),av=.05*w;       // las tiras apuntan un poco hacia la punta
        const ex=q[0]+(lx*lado*ca+ux*sa)*w+cos(rumbo)*av,ey=q[1]+uy*sa*w-suelto*w*.18,ez=q[2]+(lz*lado*ca+uz*sa)*w+sin(rumbo)*av;
        const mx=mezcla(q[0],ex,.55),my=mezcla(q[1],ey,.55)+w*.07,mz=mezcla(q[2],ez,.55),c=funde(col,pun,u),lu=mezcla(luz[0],luz[1],u),v=tv+tz*u;
        ids.push(m.vertice(q[0],q[1],q[2],U[0]+U[2]*.5,v,c,lu*.93,.05+.8*u*u,fase),
          m.vertice(mx,my,mz,U[0]+U[2]*(.5+lado*.28),v,c,lu,.12+.8*u*u,fase+t),
          m.vertice(ex,ey,ez,U[0]+U[2]*(.5+lado*.49),v,c,lu,.25+.85*u*u,fase+t));
      }
      const [a,b,c,e,f,h]=ids;
      if(lado>0){m.quad(a,b,f,e);m.quad(b,c,h,f)}else{m.quad(b,a,e,f);m.quad(c,b,f,h)}
      m.suaviza(vi,ii);t=t1;
    }
  }
}
// Strelitzia gigante (S. nicolai): palas en abanico sobre pecíolos largos.
export function strelitziaGrande(d,s=1){
  const m=new Malla(),r=seeded('nicolai'+s),pies=[3,3,2][d];
  for(let q=0;q<pies;q++){
    const a0=q*2.1+r()*.6,R=q?rango(r,.35,.65):0,x=R*cos(a0),z=R*sin(a0),plano=r()*PI,h=rango(r,.5,1.7),n=[8,7,5][d];
    tubo(m,[[x,-.05,z,.10],[x,h*.5,z,.085],[x,h,z,.07]],{lados:[7,5,3][d],color:tinta(0x7a6a4c),colorAlto:tinta(0x7c8a4c),tile:'anillado',luz:[.45,.6]});
    for(let k=0;k<n;k++){
      const f=k/(n-1)-.5,lado=f<0?1:0,an=plano+(lado?PI:0)+rango(r,-.16,.16),al=PI/2-Math.abs(f)*1.55,P=rango(r,1.15,1.7)*(1-.3*Math.abs(f)),fase=r();
      const b=[x+f*.12*cos(plano),h-.05,z+f*.12*sin(plano)],lz=[.5+.1*r(),.8];
      // Pecíolo y limbo: el limbo se quiebra hacia fuera.
      const e=hoja(m,{base:b,rumbo:an,alza:al,caida:.25,largo:P,ancho:.05,n:d===2?1:3,pliegue:1.0,perfil:t=>.9-.35*t,tile:'tallo',color:tinta(0x7f9a50),punta:tinta(0x96aa5a),luz:lz,peso:[.02,.35],fase});
      const L=rango(r,1.0,1.45);
      hoja(m,{base:[e.x,e.y,e.z],rumbo:an+rango(r,-.25,.25),alza:al-.28,caida:mezcla(.75,1.25,r()),curva:1.5,largo:L,ancho:L*.44,n:[8,5,3][d],pliegue:.34,onda:d===0?.10:0,giro:rango(r,-.5,.5),perfil:perfiles.huevo,tile:'platano',
        color:elige(r,[0x44702f,0x4c7a33,0x3d662c]),punta:elige(r,[0x6d9440,0x7ba148]),luz:[.75,1],peso:[.35,1],fase});
    }
  }
  return m;
}
// Ave del paraíso (S. reginae), con sus flores naranjas y azules.
export function avePaiso(d,s=1){
  const m=new Malla(),r=seeded('reginae'+s),n=[20,13,8][d];
  for(let k=0;k<n;k++){
    const an=k*ORO,R=.16*Math.sqrt(k/n),al=mezcla(1.5,.85,k/n)+rango(r,-.08,.08),P=rango(r,.45,.8),fase=r();
    const e=hoja(m,{base:[R*cos(an),-.02,R*sin(an)],rumbo:an,alza:al,caida:.25,largo:P,ancho:.026,n:d?1:2,pliegue:.9,perfil:()=>.8,tile:'tallo',color:tinta(0x6f8c50),luz:[.35,.75],peso:[0,.3],fase});
    hoja(m,{base:[e.x,e.y,e.z],rumbo:an,alza:al-.05,caida:.55,largo:rango(r,.36,.5),ancho:.15,n:[5,3,2][d],pliegue:.55,perfil:perfiles.huevo,tile:'ancha',color:elige(r,[0x47704a,0x4e7a4c]),punta:0x7a9c62,luz:[.75,1],peso:[.3,.9],fase});
  }
  if(d<2)for(let k=0;k<4;k++){
    const an=k*1.9+r(),h=rango(r,1.0,1.25),R=.14+.22*r(),x=R*cos(an),z=R*sin(an);
    tubo(m,[[x*.3,0,z*.3,.012],[x*.7,h*.6,z*.7,.011],[x,h,z,.010]],{lados:3,color:tinta(0x7a9455),luz:[.4,1],peso:[0,.6]});
    hoja(m,{base:[x,h,z],rumbo:an,alza:.12,caida:-.1,largo:.21,ancho:.045,n:3,pliegue:1.05,tile:'petalo',color:tinta(0x6d8a4a),punta:tinta(0xb6544a),luz:[1,1],peso:[.6,.7]});
    for(let j=0;j<(d?3:6);j++)hoja(m,{base:[x+.05*cos(an),h+.015,z+.05*sin(an)],rumbo:an+rango(r,-.5,.5),alza:mezcla(1.45,.55,j/6),caida:.15,largo:rango(r,.13,.18),ancho:.034,n:2,pliegue:.5,tile:'petalo',
      color:tinta(j%3===2?0x2f3f9a:0xf08a1c),punta:tinta(j%3===2?0x3f58c4:0xf7a02c),luz:[1,1],peso:[.65,.8]});
  }
  return m;
}
// Monstera: hojas acorazonadas con los cortes profundos hasta cerca del nervio.
export function monstera(d,s=1){
  const m=new Malla(),r=seeded('monstera'+s),n=[17,13,9][d];
  for(let k=0;k<n;k++){
    const f=k/n,an=k*ORO+rango(r,-.25,.25),al=mezcla(1.45,.28,pow(f,.8)),P=mezcla(1.35,.85,f)*rango(r,.8,1.1),fase=r(),R=.14*Math.sqrt(f);
    const e=hoja(m,{base:[R*cos(an),0,R*sin(an)],rumbo:an,alza:al,caida:.55,largo:P,ancho:.030,n:d===2?1:3,pliegue:.9,perfil:()=>.8,tile:'tallo',color:tinta(0x5a7a3c),punta:tinta(0x7a9650),luz:[.3,.75],peso:[0,.35],fase});
    const L=rango(r,.52,.80)*(1-.2*f),lob=d===0?13:d===1?7:3;
    hoja(m,{base:[e.x-.10*L*cos(an),e.y+.015,e.z-.10*L*sin(an)],rumbo:an+rango(r,-.35,.35),alza:rango(r,-.55,.05),caida:.75,largo:L,ancho:L*.94,n:lob,pliegue:.16,giro:rango(r,-.4,.4),onda:.03,
      perfil:perfiles.corazon,recorte:d===2?null:(q,N)=>q>1&&q<N-1&&q%2===0?.36:1,tile:'monstera',color:elige(r,[0x2c5a28,0x34642c,0x3a6b2e]),punta:elige(r,[0x4d8238,0x457a34]),luz:[mezcla(.95,.65,f),mezcla(1,.8,f)],peso:[.35,.8],fase});
  }
  if(d===0)for(let k=0;k<5;k++){const an=r()*TAU;tubo(m,[[.05*cos(an),.35,.05*sin(an),.008],[.22*cos(an),.18,.22*sin(an),.007],[.32*cos(an),-.03,.32*sin(an),.006]],{lados:3,color:tinta(0x6b5a3e),tile:'corteza',luz:[.3,.3]})}
  return m;
}
// Oreja de elefante (Alocasia).
export function alocasia(d,s=1){
  const m=new Malla(),r=seeded('alocasia'+s),n=[11,9,7][d];
  tubo(m,[[0,-.03,0,.06],[.01,.28,.01,.05]],{lados:[6,4,3][d],color:tinta(0x6a5f42),tile:'fibra',luz:[.4,.5]});
  for(let k=0;k<n;k++){
    const f=k/n,an=k*ORO+rango(r,-.2,.2),al=mezcla(1.5,.75,f),P=rango(r,.85,1.35),fase=r();
    const e=hoja(m,{base:[.03*cos(an),.24,.03*sin(an)],rumbo:an,alza:al,caida:.3,largo:P,ancho:.042,n:d===2?1:3,pliegue:.9,perfil:t=>1-.5*t,tile:'tallo',color:tinta(0x6f9146),punta:tinta(0x86a653),luz:[.4,.8],peso:[0,.4],fase});
    const L=rango(r,.62,.92);
    hoja(m,{base:[e.x-.20*L*cos(an),e.y+.10*L,e.z-.20*L*sin(an)],rumbo:an+rango(r,-.2,.2),alza:rango(r,-.7,-.25),caida:.5,largo:L*1.15,ancho:L*.80,n:[7,5,3][d],pliegue:.26,onda:d===0?.07:0,perfil:t=>pow(min(1,t*4.5+.12),.7)*pow(max(0,1-pow(t,1.6)),.75),
      tile:'monstera',color:elige(r,[0x44782f,0x4e8534]),punta:0x74a344,luz:[mezcla(.95,.7,f),1],peso:[.4,.9],fase});
  }
  return m;
}
// Ficus de hoja grande: arbolillo de copa cerrada y hojas lustrosas.
export function ficus(d,s=1){
  const m=new Malla(),r=seeded('ficus'+s),alto=3.1,ramas=[];
  tubo(m,[[0,-.05,0,.07],[.03,.6,.02,.055],[.0,1.2,.05,.045]],{lados:[7,5,3][d],color:tinta(0x7d7262),tile:'corteza',luz:[.4,.6]});
  const n=[9,8,6][d];
  for(let k=0;k<n;k++){
    const an=k*ORO,f=k/n,b=[0,.55+.75*f,.03],al=mezcla(.65,1.35,f)+rango(r,-.1,.1),L=rango(r,1.05,1.75)*(1-.12*f),p=[b];
    for(let j=1;j<=3;j++){const t=j/3,a=al+.25*t;p.push([b[0]+cos(an)*cos(a)*L*t,b[1]+sin(a)*L*t,b[2]+sin(an)*cos(a)*L*t])}
    if(d<2)tubo(m,p.map((q,j)=>[...q,.022*(1-.25*j)]),{lados:d?3:5,color:tinta(0x83786a),colorAlto:tinta(0x7f8a58),tile:'corteza',luz:[.35,.6],peso:[0,.3]});
    ramas.push({p,an});
  }
  const porRama=[22,13,8][d];
  for(const {p,an} of ramas)for(let k=0;k<porRama;k++){
    const t=.22+.78*(k+.5)/porRama,i=min(2,floor(t*3)),q=t*3-i,a=p[i],b=p[i+1],x=mezcla(a[0],b[0],q),y=mezcla(a[1],b[1],q),z=mezcla(a[2],b[2],q);
    const g=an+k*ORO,L=rango(r,.24,.34)*(d===2?1.5:d===1?1.2:1),fuera=min(1,Math.hypot(x,z)/1.1),l=mezcla(.5,1,min(1,.35*fuera+.75*y/alto)),jov=t>.93;
    (d===0?hoja:rombo)(m,{base:[x,y,z],rumbo:g,alza:rango(r,-.05,.75),caida:.65,largo:L,ancho:L*.48,n:3,pliegue:.30,giro:rango(r,-.3,.3),perfil:perfiles.huevo,tile:'ancha',
      color:jov?0x8a7a3c:elige(r,[0x274a24,0x2f5528,0x355e2b]),punta:jov?0x9aa04a:elige(r,[0x44702f,0x3f6a2e]),luz:[l*.9,l],peso:[.25,.6],fase:r()});
  }
  return m;
}
// Cica: corona rígida de hojas pinnadas sobre un tronco corto.
export function cica(d,s=1){
  const m=new Malla(),r=seeded('cica'+s),h=.55;
  tubo(m,[[0,-.05,0,.17],[0,h*.5,0,.19],[0,h,0,.13]],{lados:[9,7,4][d],color:tinta(0x5b4a36),tile:'corteza',luz:[.45,.7],tapa:true});
  const n=[30,18,10][d];
  for(let k=0;k<n;k++){
    const f=k/n,an=k*ORO;
    fronda(m,{r,base:[.06*cos(an),h-.02,.06*sin(an)],rumbo:an,alza:mezcla(1.25,.05,f),caida:.75,curva:1.5,largo:rango(r,.85,1.1),pares:[24,12,4][d],
      folio:{largo:.15,ancho:[.013,.026,.085][d],abre:[1.15,.8],V:.45,cae:.05},color:elige(r,[0x27461f,0x2f5224]),punta:0x4d7332,raquis:0x6b7a38,grosor:.008,detalle:d,simple:true,luz:[.6,mezcla(1,.75,f)],peso:[.03,.35],fase:r(),desde:.10,
      forma:t=>pow(sin(PI*pow(min(1,max(0,t)),.7)*.9+.2),.5)});
  }
  if(d===0)for(let k=0;k<7;k++)hoja(m,{base:[0,h,0],rumbo:k*1.7,alza:1.25,caida:-.3,largo:.2,ancho:.05,n:2,tile:'fibra',color:tinta(0xb08a4a),luz:[.8,.9]});
  return m;
}
// Helecho de espada (Nephrolepis).
export function helecho(d,s=1){
  const m=new Malla(),r=seeded('nephrolepis'+s),n=[19,12,8][d];
  for(let k=0;k<n;k++){
    const f=k/n,an=k*ORO+rango(r,-.2,.2),L=rango(r,.62,.95);
    fronda(m,{r,base:[.04*cos(an),0,.04*sin(an)],rumbo:an,alza:mezcla(1.45,.55,f),caida:mezcla(1.5,1.35,f),curva:1.4,largo:L,pares:[17,9,3][d],folio:{largo:.095,ancho:[.038,.068,.20][d],abre:[1.45,1.2],V:.12,cae:.15},tile:'pinna',
      color:elige(r,[0x4b7c2f,0x558733,0x43702c]),punta:elige(r,[0x86ab4a,0x7aa244]),raquis:0x7a7440,grosor:.004,detalle:d,simple:true,peine:'peineHelecho',luz:[mezcla(.5,.35,f),mezcla(1,.8,f)],peso:[.02,.75],fase:r(),desde:.08,
      forma:t=>pow(sin(PI*pow(min(1,max(0,t)),.55)*.97+.08),.6)});
  }
  return m;
}
// Mata de hojas lanceoladas: aspidistra, calatea o dracena según colores.
export function mata(d,s=1,o={}){
  const {n=[30,18,10],alto=.62,ancho=.13,tile='foliolo',colores=[0x2f5a2a,0x37652e],puntas=[0x568038],caida=.75,abre=.5,perfil=perfiles.lanza,peciolo=.28}=o,m=new Malla(),r=seeded('mata'+s+tile+alto);
  for(let k=0;k<n[d];k++){
    const f=k/n[d],an=k*ORO+rango(r,-.3,.3),R=.20*Math.sqrt(f)*alto/.6,al=mezcla(1.5,1.5-abre*1.6,f),fase=r();let b=[R*cos(an),-.01,R*sin(an)];
    if(peciolo&&d<2){const e=hoja(m,{base:b,rumbo:an,alza:al,caida:.1,largo:alto*peciolo,ancho:.014,n:1,pliegue:.7,perfil:()=>1,tile:'tallo',color:tinta(0x5c7a3c),luz:[.25,.5],peso:[0,.1],fase});b=[e.x,e.y,e.z]}
    const L=alto*rango(r,.75,1.1)*(d===2?1+peciolo:1);
    hoja(m,{base:b,rumbo:an,alza:al,caida:caida*rango(r,.7,1.3),curva:1.6,largo:L,ancho:ancho*(d===2?1.35:1)*rango(r,.85,1.15),n:[5,3,2][d],pliegue:.38,giro:rango(r,-.35,.35),perfil,tile,color:elige(r,colores),punta:elige(r,puntas),luz:[.45,mezcla(1,.8,f)],peso:[.03,.6],fase});
  }
  return m;
}
export const aspidistra=(d,s)=>mata(d,s);
export const calatea=(d,s)=>mata(d,s,{n:[26,16,9],alto:.50,ancho:.20,tile:'calatea',colores:[0x5a8a4c,0x64945a],puntas:[0x86b070],caida:1.0,abre:.62,perfil:perfiles.huevo,peciolo:.45});
// Dracena / cordilina: penachos de cintas sobre cañas, algunas rojizas.
export function dracena(d,s=1){
  const m=new Malla(),r=seeded('dracena'+s),rojo=s%2===0,canas=[4,3,3][d];
  for(let q=0;q<canas;q++){
    const a=q*1.9+r(),h=rango(r,.55,2.0),x=.13*cos(a),z=.13*sin(a),X=x+h*.10*cos(a),Z=z+h*.10*sin(a);
    tubo(m,[[x,-.05,z,.028],[mezcla(x,X,.4),h*.5,mezcla(z,Z,.4),.024],[X,h,Z,.022]],{lados:[6,4,3][d],color:tinta(0x8a7c64),tile:'anillado',luz:[.45,.75],peso:[0,.15]});
    const n=[26,16,9][d];
    for(let k=0;k<n;k++){const f=k/n,an=k*ORO;
      hoja(m,{base:[X,h-.20*f,Z],rumbo:an,alza:mezcla(1.45,-.1,f),caida:mezcla(.7,1.25,f),largo:rango(r,.42,.62),ancho:[.052,.07,.11][d],n:[4,2,2][d],pliegue:.4,perfil:perfiles.cinta,tile:'foliolo',
        color:rojo?elige(r,[0x5a2433,0x6e2a3c]):elige(r,[0x3a682d,0x457433]),punta:rojo?0xa04a5c:0x86a650,luz:[.6,mezcla(1,.75,f)],peso:[.1,.7],fase:r()});}
  }
  return m;
}
// Tapiz: mata rastrera de hojas pequeñas (hiedra, potos, tradescantia).
export function tapiz(d,s=1){
  const m=new Malla(),r=seeded('tapiz'+s),n=[92,44,15][d],pal=[[0x3b6a2c,0x44762f,0x86a94a],[0x2c5527,0x325e2a,0x4f7f38],[0x55803a,0x6a9244,0xb2bf68]][s%3];
  if(d>0){
    for(let k=0;k<(d===1?5:2);k++){
      const an=k*2.1+s,R=k?.30:0;
      ramo(m,{x:R*cos(an),y:.09+.03*(k%3),z:R*sin(an),rumbo:an,alza:PI/2-(k?.32:.05),lado:d===1?.86:1.5,giro:k*1.3+s,tile:'ramaMenuda',color:pal[k%2],punta:funde(pal[1],pal[2],.35),luz:[.7,.95],peso:[.05,.2],n:2,abomba:.12,fase:k*.3});
    }
    return m;
  }
  for(let k=0;k<n;k++){
    const f=(k+.5)/n,an=k*ORO,R=.62*Math.sqrt(f)*rango(r,.85,1.1),h=.20*(1-f*.75)*rango(r,.5,1.2)+.02,L=rango(r,.10,.17)*[1,1.35,2.2][d];
    rombo(m,{base:[R*cos(an)-.05*cos(an),h,R*sin(an)-.05*sin(an)],rumbo:an+rango(r,-1.1,1.1),alza:rango(r,-.1,.8),caida:.8,largo:L,ancho:L*.72,pliegue:d?0:.25,tile:'ancha',color:elige(r,pal.slice(0,2)),punta:r()<.18?pal[2]:pal[1],luz:[.55,mezcla(.75,1,h/.22)],peso:[.05,.35],fase:r()});
  }
  return m;
}
// Hojas flotantes de nenúfar con alguna flor.
export function nenufar(d,s=1){
  const m=new Malla(),r=seeded('nenufar'+s),n=[7,6,4][d];
  for(let k=0;k<n;k++){
    const an=k*ORO,R=.42*Math.sqrt(k/n),x=R*cos(an),z=R*sin(an),q=rango(r,.11,.18),a0=r()*TAU,lados=[14,9,6][d],c=elige(r,[0x4d7a38,0x5a8840,0x6f8a48,0x7a6a45]),[tu,tv,ts,tz]=loseta('ancha');
    const C=m.vertice(x,.012,z,tu+ts*.5,tv+tz*.1,tinta(c),.9,0,0,0,1,0);let p=null;
    for(let j=0;j<=lados;j++){const g=a0+.22+(TAU-.44)*j/lados,b=m.vertice(x+q*cos(g),.014+.006*sin(g*3),z+q*sin(g),tu+ts*(.5+.45*cos(g)),tv+tz*(.5+.45*sin(g)),funde(c,0x8fa552,.35),1,0,0,0,1,0);if(p!==null)m.tri(C,b,p);p=b}
  }
  if(d<2)for(let j=0;j<(d?8:14);j++)hoja(m,{base:[.08,.02,.05],rumbo:j*ORO,alza:mezcla(1.3,.35,j/14),caida:-.35,largo:.085,ancho:.032,n:2,pliegue:.4,tile:'petalo',color:tinta(0xe9b8cb),punta:tinta(0xfbeef2),luz:[1,1]});
  return m;
}
// Papiro: tallos con penacho redondo.
export function papiro(d,s=1){
  const m=new Malla(),r=seeded('papiro'+s),n=[15,11,8][d];
  for(let k=0;k<n;k++){
    const an=k*ORO,R=.18*Math.sqrt(k/n),h=rango(r,1.1,1.9),al=1.5-.35*k/n,x=R*cos(an)+cos(an)*cos(al)*h,z=R*sin(an)+sin(an)*cos(al)*h,y=sin(al)*h;
    tubo(m,[[R*cos(an),-.1,R*sin(an),.011],[x,y,z,.006]],{lados:3,color:tinta(0x5f8a42),colorAlto:tinta(0x729c4c),luz:[.4,.9],peso:[0,.7]});
    const p=[20,12,7][d];
    for(let j=0;j<p;j++)rombo(m,{base:[x,y,z],rumbo:j*ORO,alza:mezcla(1.4,-.2,j/p),caida:.9,largo:rango(r,.18,.27),ancho:[.012,.02,.045][d],pliegue:0,tile:'foliolo',color:0x5f9040,punta:0x9ab95a,luz:[.8,1],peso:[.7,1],fase:r()});
  }
  return m;
}
// Arbolillo de copa densa (Ficus benjamina, pachira): ramilletes recortados que cierran el dosel.
export function arbolillo(d,s=1){
  const m=new Malla(),r=seeded('benjamina'+s),alto=4.4,R=1.35,n=[64,40,17][d];
  const p=[[0,-.05,0,.075],[.05,.8,.03,.06],[-.03,1.7,.06,.05],[.02,2.6,0,.035]];
  tubo(m,p,{lados:[7,5,3][d],color:tinta(0x8a8174),tile:'corteza',luz:[.35,.5]});
  if(d<2)for(let k=0;k<6;k++){const an=k*ORO,y=1.0+k*.28;tubo(m,[[0,y,.03,.026],[.45*cos(an),y+.45,.45*sin(an),.018],[.85*cos(an),y+.85,.85*sin(an),.008]],{lados:3,color:tinta(0x857c6e),tile:'corteza',luz:[.35,.6],peso:[0,.2]})}
  for(let k=0;k<n;k++){
    const f=(k+.5)/n,an=k*ORO,h=1-2*f,q=pow(r(),.35),rr=R*Math.sqrt(max(0,1-h*h))*q*(.85+.3*r()),y=2.75+h*1.55*q,x=rr*cos(an),z=rr*sin(an),l=mezcla(.42,1,min(1,max(0,.55*q*q+.45*(y-1.2)/3.1)));
    ramo(m,{x,y,z,rumbo:an+rango(r,-.5,.5),alza:mezcla(-.15,1.25,(h+1)/2)+rango(r,-.35,.35),lado:rango(r,.75,1.05)*[1,1.25,1.85][d],giro:r()*TAU,tile:'ramaFicus',color:elige(r,[0x33592a,0x3b652d,0x2d5027]),punta:elige(r,[0x5b8a3c,0x4d7a35,0x6d9644]),luz:[l*.85,l],peso:[.15,.5],fase:r(),n:d===0?2:1});
  }
  m.abomba(0,0,2.4,0,.35);
  return m;
}
// Ravenala, la palmera del viajero: abanico plano de palas sobre un estípite. Preside el jardín.
export function ravenala(d,s=1){
  const m=new Malla(),r=seeded('ravenala'+s),h=2.6,n=[17,15,11][d];
  tubo(m,[[0,-.1,0,.22],[0,h*.4,0,.17],[0,h,0,.19]],{lados:[11,7,4][d],color:tinta(0x837c70),colorAlto:tinta(0x7d7c58),tile:'anillado',luz:[.45,.6],vueltas:2});
  for(let k=0;k<n;k++){
    const f=k/(n-1)-.5,a=f*2.55,lado=f<0?PI:0,al=PI/2-Math.abs(a),fase=r(),P=mezcla(2.5,1.9,Math.abs(f)*2)*rango(r,.92,1.06);
    const b=[f*.42,h-.25+.22*(1-Math.abs(f)*2),(k%2-.5)*.07],lz=[.55,.85];
    const e=hoja(m,{base:b,rumbo:lado,alza:al,caida:.10,largo:P,ancho:.13,n:d===2?1:4,pliegue:1.05,perfil:t=>1-.62*pow(t,.6),tile:'tallo',color:tinta(0x8fa062),punta:tinta(0x9fb468),luz:lz,peso:[0,.22],fase});
    const L=rango(r,1.75,2.25);
    hoja(m,{base:[e.x,e.y,e.z],rumbo:lado+rango(r,-.10,.10),alza:al+rango(r,-.05,.02),caida:mezcla(.18,.62,Math.abs(f)*2)*rango(r,.7,1.4),curva:1.7,largo:L,ancho:L*.32,n:[9,5,3][d],pliegue:.30,onda:d===0?.09:0,giro:rango(r,-1.1,1.1),perfil:perfiles.remo,tile:'platano',
      color:elige(r,[0x47752f,0x4f8034,0x3e682b]),punta:elige(r,[0x6f9b42,0x7fa84a]),luz:[.8,1],peso:[.22,.9],fase});
  }
  return m;
}
// Cocotero joven: estípite corto y frondas de más de cuatro metros que caen sobre el paseo.
export function cocotero(d,s=1){
  const m=new Malla(),r=seeded('coco'+s),h=1.5,c=estipite(m,r,{alto:h,radio:.16,base:1.5,curva:1.4,lados:[11,7,4][d],tramos:[5,3,2][d],color:0x8a857a,colorAlto:0x8f8468});
  const [x,y,z]=c,n=[17,15,11][d];
  tubo(m,[[x,y-.1,z,.17],[x,y+.25,z,.20],[x,y+.7,z,.06]],{lados:[8,6,4][d],color:tinta(0x7c7057),colorAlto:tinta(0x8a9450),tile:'yagua',luz:[.55,.7],peso:[0,.05]});
  for(let k=0;k<n;k++){
    const f=k/n,an=k*ORO+rango(r,-.15,.15);
    fronda(m,{r,base:[x+.09*cos(an),y+.42-.3*f,z+.09*sin(an)],rumbo:an,alza:mezcla(1.42,.35,pow(f,.8)),caida:mezcla(.95,1.55,f),curva:1.6,desvio:rango(r,-.2,.2),largo:rango(r,3.6,4.5),pares:44,
      folio:{largo:.86,ancho:.060,abre:[1.25,.6],V:.05,cae:.62},color:elige(r,[0x4a7430,0x547e34,0x436b2d]),punta:elige(r,[0x7ea048,0x739842]),raquis:0x9aa552,grosor:.028,giro:rango(r,-.6,.6),detalle:d,
      luz:[mezcla(.7,.5,f),mezcla(1,.85,f)],peso:[.06,1],fase:r(),desde:.17});
  }
  return m;
}
// Ciprés de los pantanos (Taxodium), el árbol del estanque: tronco abierto en contrafuertes.
export function taxodio(d,s=1){
  const m=new Malla(),r=seeded('taxodio'+s),alto=7.5,la=[14,9,5][d],[tu,tv,ts,tz]=loseta('corteza'),vi=m.nv,ii=m.i.length;let previo=null;
  const cotas=[-.35,0,.25,.7,1.4,2.8,4.6,6.4,7.4];
  cotas.forEach((y,k)=>{
    const t=max(0,y)/alto,b=.17*(1-t*.86)+.42*pow(max(0,1-max(0,y)/1.5),2.4),fila=[];
    for(let j=0;j<=la;j++){const a=j/la*TAU,q=b*(1+.34*pow(max(0,1-y/1.6),1.5)*cos(a*5+1)+.05*cos(a*11)),u=j/la*3%2;fila.push(m.vertice(q*cos(a),y,q*sin(a),tu+ts*(u>1?2-u:u),tv+tz*(k%2),funde(0xa58d78,0x93806c,t),mezcla(.6,.9,t)))}
    if(previo)for(let j=0;j<la;j++)m.quad(previo[j],previo[j+1],fila[j+1],fila[j]);previo=fila;
  });
  for(let k=ii;k<m.i.length;k+=3){const a=m.i[k+1];m.i[k+1]=m.i[k+2];m.i[k+2]=a}
  m.suaviza(vi,ii);
  const n=[30,22,12][d];
  for(let k=0;k<n;k++){
    const f=k/n,an=k*ORO,y=2.5+4.8*f,L=mezcla(2.1,.55,f)*rango(r,.8,1.1),al=.32-.25*(1-f);
    if(d<2)tubo(m,[[0,y,0,.024],[cos(an)*L*.55,y+L*.55*sin(al)+.05,sin(an)*L*.55,.014],[cos(an)*L,y+L*sin(al)-.08,sin(an)*L,.005]],{lados:3,color:tinta(0x86705a),tile:'corteza',luz:[.5,.8],peso:[0,.3]});
    const c=[6,4,2][d];
    for(let j=0;j<c;j++){
      const t=(j+.8)/c,x=cos(an)*L*t,z=sin(an)*L*t,l=mezcla(.6,1,.5*t+.5*f);
      ramo(m,{x:x+rango(r,-.12,.12),y:y+L*t*sin(al)-.02,z:z+rango(r,-.12,.12),rumbo:an+rango(r,-.6,.6),alza:rango(r,.75,1.35),lado:rango(r,.62,.85)*[1,1.2,1.9][d]*(1-.3*f),giro:r()*TAU,tile:'ramaAguja',color:elige(r,[0x6b9340,0x7ba34a]),punta:0x9cbc5c,luz:[l*.9,l],peso:[.1,.6],fase:r(),n:1});
    }
  }
  m.abomba(0,0,4.6,0,.2);
  return m;
}
export const ESPECIES={arbolillo,ravenala,cocotero,taxodio,palmaReal,pindo,livistona,kentia,helechoArboreo,platanera,strelitziaGrande,avePaiso,monstera,alocasia,ficus,cica,helecho,aspidistra,calatea,dracena,tapiz,nenufar,papiro};
