// Modelo de la playa de vías. Los datos y los recorridos están en playa.js.
import {Batch} from './geometry.js';
import {railOffsets} from './layout.js';
import {sleeperMap} from './infrastructure.js';
import {streetLevel} from './subsuelo.js';
import {contains} from './structure.js';

// Acorta las vías de un modelo propio hasta donde empieza la vía real.
export function recortarVias(grupo,layout,nivel,T){
  const vias=layout.tracks.filter(t=>t.level===nivel&&t.entero);
  if(!vias.length||!grupo)return;
  const de=(x,y,z)=>y<nivelY+.4||y>nivelY+4?vias.find(t=>Math.abs(x-t.x)<2.35&&(z<t.z0-.05||z>t.z1+.05)):null;
  const nivelY=vias[0].y,M=new T.Matrix4(),W=new T.Matrix4(),I=new T.Matrix4(),p=new T.Vector3(),q=new T.Box3();
  grupo.updateMatrixWorld(true);
  const raiz=new T.Matrix4().copy(grupo.matrixWorld).invert();
  grupo.traverse(o=>{
    if(!o.isMesh||!o.geometry?.attributes?.position)return;
    W.multiplyMatrices(raiz,o.matrixWorld);
    if(o.isInstancedMesh){
      o.geometry.boundingBox||o.geometry.computeBoundingBox();let toca=false;
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,M);I.multiplyMatrices(W,M);q.copy(o.geometry.boundingBox).applyMatrix4(I);
        const x=(q.min.x+q.max.x)/2,t=vias.find(t=>Math.abs(x-t.x)<2.35&&(q.min.z<t.z0-.05||q.max.z>t.z1+.05));
        if(!t||q.max.x-q.min.x>7||q.min.y>nivelY+.3&&q.min.y<nivelY+3.5)continue;
        const a=Math.max(q.min.z,t.z0),b=Math.min(q.max.z,t.z1);
        if(b-a<.05)M.makeScale(0,0,0);
        else{
          const k=(b-a)/(q.max.z-q.min.z),z0=a-q.min.z*k;
          // z' = z·k + z0 en el espacio del grupo
          M.premultiply(W).premultiply(new T.Matrix4().set(1,0,0,0,0,1,0,0,0,0,k,z0,0,0,0,1)).premultiply(I.copy(W).invert());
        }
        o.setMatrixAt(i,M);toca=true;
      }
      if(toca){o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere()}
      return;
    }
    const pos=o.geometry.attributes.position,inv=I.copy(W).invert();let toca=false;
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i).applyMatrix4(W);const t=de(p.x,p.y,p.z);
      if(!t)continue;
      p.z=Math.max(t.z0,Math.min(t.z1,p.z));p.applyMatrix4(inv);pos.setXYZ(i,p.x,p.y,p.z);toca=true;
    }
    if(toca)pos.needsUpdate=true;
  });
}

const grava=0xaaa59e,oxido=0x6a4832;
function orillas(q,cerrar){
  // Normal media en cada vértice, para que las cintas no se abran en las curvas.
  const n=q.length/2,N=[];
  for(let i=0;i<n;i++){
    const a=Math.max(0,i-1),b=Math.min(n-1,i+1);
    let dx=q[b*2]-q[a*2],dz=q[b*2+1]-q[a*2+1];const L=Math.hypot(dx,dz)||1;
    N.push([dz/L,-dx/L]);
  }
  return N;
}
function tender(b,v,y,lejos,orden){
  const q=v.p.map(k=>k/10),n=q.length/2;if(n<2)return;
  const N=orillas(q),rails=railOffsets({gauges:v.g,gauge:Math.max(...v.g)}),traviesas=v.o?null:sleeperMap(b.look,rails);
  const alto=y>lejos.calle+3,dy=(orden%7)*.0035;
  let s=0;
  const P=(i,x,h)=>[q[i*2]+N[i][0]*x,h,q[i*2+1]+N[i][1]*x];
  for(let i=1;i<n;i++){
    const a=i-1,L=Math.hypot(q[i*2]-q[a*2],q[i*2+1]-q[a*2+1]),s1=s+L;
    const d=Math.max(0,Math.hypot(Math.max(0,lejos.x0-q[i*2],q[i*2]-lejos.x1),Math.max(0,lejos.z0-q[i*2+1],q[i*2+1]-lejos.z1)));
    const cinta=(x0,h0,x1,h1,color,mat,uv)=>b.panel([P(a,x0,h0),P(i,x0,h0),P(i,x1,h1),P(a,x1,h1)],color,mat,uv);
    const suelo=(x0,x1)=>[P(a,x0,0),P(i,x0,0),P(i,x1,0),P(a,x1,0)].map(p=>[p[0],-p[2]]);
    const tinte=v.m?0x8d8a78:v.o?0xb9a98f:grava;
    cinta(-1.76,y-.906,1.76,y-.906,tinte,'ballast',suelo(-1.76,1.76));
    if(d<420){
      cinta(-2.75,y-1.06,-1.76,y-.906,tinte,'ballast',suelo(-2.75,-1.76));
      cinta(1.76,y-.906,2.75,y-1.06,tinte,'ballast',suelo(1.76,2.75));
    }
    if(alto){
      // Vía elevada: tablero bajo el balasto.
      cinta(-3.1,y-2.1,-3.1,y-.72,0xb5b0a4,'concrete');cinta(3.1,y-.72,3.1,y-2.1,0xb5b0a4,'concrete');
      cinta(-3.1,y-1.07,3.1,y-1.07,0xaaa59b,'concrete');cinta(3.1,y-2.1,-3.1,y-2.1,0x8f8a80,'concrete');
    }
    if(traviesas){
      const u=s,w=s1;
      cinta(-1.5,y-.837-dy,1.5,y-.837-dy,v.m?0xb9a58a:0xffffff,traviesas,[[0,u],[0,w],[3,w],[3,u]]);
      for(const x of rails){
        cinta(x-.036,y-.68,x+.036,y-.68,v.m?0x7d5a41:0xd2cfc7,v.m?'steel':'rail');
        if(d<160){
          cinta(x-.036,y-.83,x-.036,y-.68,oxido,'steel');cinta(x+.036,y-.68,x+.036,y-.83,oxido,'steel');
        }
      }
    }
    s=s1;
  }
  if(alto)for(let k=14;k<s;k+=28){
    let r=0;
    for(let i=1;i<n;i++){
      const L=Math.hypot(q[i*2]-q[i*2-2],q[i*2+1]-q[i*2-1]);
      if(r+L>=k){const t=(k-r)/L,x=q[i*2-2]+(q[i*2]-q[i*2-2])*t,z=q[i*2-1]+(q[i*2+1]-q[i*2-1])*t;
        b.column(x,(y-2.1+lejos.calle)/2,z,.62,y-2.1-lejos.calle,0xada89c,'concrete');break}
      r+=L;
    }
  }
}
function hilo(b,v,y,lejos){
  const q=v.p.map(k=>k/10),n=q.length/2;
  for(let i=1;i<n;i++){
    const [x0,z0,x1,z1]=q.slice(i*2-2,i*2+2);
    if(Math.max(lejos.z0-z0,z0-lejos.z1)>260)continue;
    b.beam([x0,y+4.6,z0],[x1,y+4.6,z1],.027,.027,0x7d6146,'steel');
    b.beam([x0,y+5.5,z0],[x1,y+5.5,z1],.027,.027,0x5d5041,'steel');
  }
}
const señal=(b,x,y,z,yaw)=>b.at(x,y-.9,z,yaw,()=>{
  b.column(1.95,2,0,.055,4,0x6d747a,'steel');
  b.box(1.95,3.65,.02,.42,1.15,.16,0x17191b,'paint');
  for(const [i,c] of [0xe0251b,0xf2b21a,0x1fae57].entries())b.ball(1.95,4.02-i*.34,-.07,.17,.17,.06,i?tenue(c):c,i?'paint':'light');
  b.box(1.95,.35,0,.34,.7,.3,0xa8a499,'concrete');
});
const tenue=c=>((c>>16&255)*.28|0)<<16|((c>>8&255)*.28|0)<<8|((c&255)*.28|0);
function topera(b,x,y,z,yaw){
  b.at(x,y,z,yaw,()=>{
    for(const s of [-1,1]){
      b.beam([s*.8,-.68,-1.5],[s*.8,.36,-.1],.16,.16,0x8f3326,'steel');
      b.box(s*.8,-.15,0,.18,1.1,.2,0x8f3326,'steel');
    }
    b.box(0,.33,-.02,2.5,.32,.18,0xab3124,'paint');b.box(0,.33,-.12,.9,.2,.05,0xf5ebca,'paint');
  });
}
function desvio(b,x,y,z,yaw,i){
  // Motor de agujas junto a la vía y bastidor de cerrojo.
  b.at(x,y,z,yaw,()=>{
    const s=i%2?1:-1;
    b.box(s*1.72,-.76,0,.62,.22,.95,0x8b8f90,'steel');b.box(s*1.72,-.63,0,.56,.05,.86,0xa9adad,'paint');
    b.box(s*.7,-.79,0,1.5,.05,.07,0x6c6f70,'steel');
  });
}
function portico(b,[x0,x1,z],y){
  for(const x of [x0,x1]){
    b.box(x,y+3.1,z,.24,8.2,.24,0x969c9f,'steel');b.box(x,y-.98,z,.7,.32,.7,0xa8a499,'concrete');
  }
  const w=x1-x0,m=(x0+x1)/2;
  for(const [h,c] of [[6.9,0x8f9699],[7.45,0x8f9699]])b.box(m,y+h,z,w,.09,.09,c,'steel');
  const k=Math.max(2,Math.round(w/1.3));
  for(let i=0;i<k;i++)b.beam([x0+w*i/k,y+(i%2?6.9:7.45),z],[x0+w*(i+1)/k,y+(i%2?7.45:6.9),z],.05,.05,0x8f9699);
}

// Boca de túnel: frente de hormigón con el arco, aletas a los lados y la losa ajardinada hasta el edificio.
function bocaTunel(b,x,y,z,g,w,L){
  b.at(x,y-1.03,z,g,()=>{
    const H=7.2,o=w-3.4,c=0xf3eee2,n=10,P=i=>{const a=Math.PI*(1-i/n);return [Math.cos(a)*o/2,4+Math.sin(a)*2.2]};
    for(const s of [-1,1]){b.box(s*(o/2+.85),H/2,.5,1.7,H,1,c,'concrete');const q=[[s*w/2,0,0],[s*(w/2+3),0,-9],[s*(w/2+3),.8,-9],[s*w/2,H,0]];b.panel(q,c,'concrete');b.panel([...q].reverse(),c,'concrete')}
    for(let i=0;i<n;i++){const u=P(i),v=P(i+1);b.panel([[v[0],v[1],0],[u[0],u[1],0],[u[0],H,0],[v[0],H,0]],c,'concrete');b.panel([[u[0],u[1],0],[v[0],v[1],0],[v[0],v[1],6],[u[0],u[1],6]],0x4c4a45,'paint')}
    b.box(0,H+.2,.3,w+.5,.45,1,0xd6d1c5,'paint');b.panel([[o/2,0,6],[-o/2,0,6],[-o/2,H,6],[o/2,H,6]],0x07080a,'paint');
    for(const s of [-1,1]){b.panel([[s*o/2,0,0],[s*o/2,4,0],[s*o/2,4,6],[s*o/2,0,6]],0x4c4a45,'paint');b.panel([[s*o/2,0,6],[s*o/2,4,6],[s*o/2,4,0],[s*o/2,0,0]],0x4c4a45,'paint');b.box(s*(w/2-.2),H/2,L/2+.5,.4,H,L,c,'concrete')}
    b.box(0,H-.1,L/2+.5,w,.4,L,0x8b9a5c,'paint');
  });
}

// Una vía no sigue por debajo de un andén ni de un edificio: se corta en su borde.
function fuera(v,suelos){
  const q=v.p.map(k=>k/10),pisa=(x,z)=>suelos.some(r=>contains(r,x,z,-.35));
  let toca=false;const tramos=[];let t=[];
  const pon=(x,z)=>{if(!pisa(x,z))t.push(Math.round(x*100)/10,Math.round(z*100)/10);else{toca=true;if(t.length>3)tramos.push(t);t=[]}};
  for(let i=0;i<q.length;i+=2){
    if(i){
      const dx=q[i]-q[i-2],dz=q[i+1]-q[i-1],n=Math.ceil(Math.hypot(dx,dz)/1.5);let cruza=false;
      for(let k=1;k<n&&!cruza;k++)cruza=pisa(q[i-2]+dx*k/n,q[i-1]+dz*k/n);
      if(cruza||pisa(q[i],q[i+1])||pisa(q[i-2],q[i-1]))for(let k=1;k<n;k++)pon(q[i-2]+dx*k/n,q[i-1]+dz*k/n);
    }
    pon(q[i],q[i+1]);
  }
  if(!toca)return [v];
  if(t.length>3)tramos.push(t);
  return tramos.map(p=>({...v,p}));
}

// Un grupo para la calle y otro por cada planta elevada con vías.
export function construirPlaya(layout,look){
  const playa=layout.playa;if(!playa)return null;
  const calle=streetLevel(layout),b=new Batch(look,'Vías de la playa'),T=layout.tracks.filter(t=>t.y>=calle-.3);
  const w=layout.bounds,lejos={calle,x0:w.x-w.w/2,x1:w.x+w.w/2,z0:w.z-w.d/2,z1:w.z+w.d/2};
  const suelo=calle+1.025,cota=l=>layout.byId.get(l)?.y??suelo;
  const propio=T.find(t=>(playa.v||[]).some(v=>!v.b&&v.l===t.level));
  for(const [i,v] of (playa.v||[]).entries()){
    const y=v.l?cota(v.l):suelo;
    if(v.b||y<calle-.3)continue;
    const suelos=layout.levels.filter(l=>Math.abs(l.y-y)<.6).flatMap(l=>[...l.platforms,...l.halls]);
    for(const t of fuera(v,suelos)){
      tender(b,t,y,lejos,i);
      if(t.e&&!t.o&&!t.m)hilo(b,t,y,lejos);
    }
  }
  const y=propio&&propio.y>suelo+1?propio.y:suelo;
  for(const [i,[x,z,g,l]] of (playa.n||[]).entries())if(!l)desvio(b,x,y,z,g,i);
  for(const [x,z,g,w,L] of playa.f||[])bocaTunel(b,x,y,z,g,w,L);
  for(const [x,z,g,l] of playa.t||[])if(!l)topera(b,x,y,z,g);
  for(const [x,z,g,l] of playa.s||[])if(!l)señal(b,x,y,z,g);
  // Cada pórtico va a la cota de las vías que cubre: las hay a pie de calle y en viaducto.
  const altas=[...new Set([...layout.tracks.filter(t=>t.y>suelo+1),...(playa.v||[]).filter(v=>v.l&&cota(v.l)>suelo+1)])];
  const sobre=([x0,x1,z])=>Math.max(y,...altas.filter(t=>t.p?
    t.p.some((q,i)=>!(i%2)&&q/10>x0-1&&q/10<x1+1&&Math.abs(t.p[i+1]/10-z)<9):
    t.x>x0-1&&t.x<x1+1&&z>t.z0-9&&z<t.z1+9).map(t=>t.p?cota(t.l):t.y));
  for(const c of playa.c||[])portico(b,c,sobre(c));
  const g=b.finish();
  g.traverse(o=>{if(o.isMesh&&/ballast|grava|travies/i.test(o.name))o.castShadow=false});
  return g;
}
