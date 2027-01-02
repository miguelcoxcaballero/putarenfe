// Entrada desde la calle. Los andenes obligan a levantar el vestíbulo cerca de un metro sobre la acera:
// delante de cada puerta va un rellano con su escalinata y, donde cabe, una rampa pegada a la fachada.
import {contains,worldPoint,localPoint} from './structure.js';
import {streetLevel} from './subsuelo.js';

const PI=Math.PI,RELLANO=1.75,HUELLA=.34,RAMPA=1.45,PENDIENTE=.1;
const lados=r=>[[0,r.d/2,r.w,0],[0,-r.d/2,r.w,PI],[r.w/2,0,r.d,PI/2],[-r.w/2,0,r.d,-PI/2]];

// Cuánto baja la calle respecto al vestíbulo y qué puntos quedan ya fuera del edificio.
export function cimiento(layout,l){
  const fondo=l.y-streetLevel(layout);if(!(fondo>.25&&fondo<1.75))return null;
  return {y:l.y,fondo,fuera:(x,z)=>!l.halls.some(h=>contains(h,x,z,.08))&&!l.platforms.some(p=>contains(p,x,z,.1))&&
    !(l.aceras||[]).some(p=>contains(p,x,z,.1))&&!l.tracks.some(t=>Math.abs(x-t.x)<2.2&&z>t.z0&&z<t.z1)};
}

// Dónde va cada escalinata: el borde del edificio más cercano a la puerta que dé al aire libre.
export function gradasDe(layout,l){
  const alto=l.y-streetLevel(layout),hechas=[];
  if(!(alto>.25&&alto<1.75))return hechas;
  const libre=(x,z,m=.15)=>!l.halls.some(h=>contains(h,x,z,m))&&!l.platforms.some(p=>contains(p,x,z,.3))&&
    !(l.aceras||[]).some(p=>contains(p,x,z,.1))&&!l.tracks.some(t=>Math.abs(x-t.x)<2.6&&z>t.z0-1&&z<t.z1+1)&&
    !l.features.some(f=>['stairs','escalator','lift','metro'].includes(f.kind)&&contains(f,x,z,.4));
  for(const e of l.features){
    if(e.kind!=='entry'||e.streetLift)continue;
    const op=[];
    for(const r of l.halls){
      const q=localPoint(r,e.x,e.z);
      for(const [cx,cz,largo,yaw] of lados(r)){
        const c=Math.cos(yaw),s=Math.sin(yaw),t=(q.x-cx)*c-(q.z-cz)*s,n=(q.x-cx)*s+(q.z-cz)*c;
        if(Math.abs(t)>largo/2||Math.abs(n)>4.2)continue;
        const w=Math.min(Math.max(e.w,e.d,2.4)+1.3,largo-.2,12),giro=(r.angle||0)*PI/180+yaw;
        const en=(a,b)=>worldPoint(r,cx+c*a+s*b,cz-s*a+c*b);
        const despeja=(a,b,hondo)=>{for(let k=0;k<=4;k++)for(const h of hondo){const p=en(a+(b-a)*k/4,h);if(!libre(p.x,p.z))return false}return true};
        if(!despeja(t-w/2,t+w/2,[.5,1.6,RELLANO+alto/.165*HUELLA]))continue;
        op.push({r,t,n,w,giro,en,despeja,largo});
      }
    }
    const o=op.sort((a,b)=>Math.abs(a.n)-Math.abs(b.n))[0];if(!o)continue;
    const L=alto/PENDIENTE,p=o.en(o.t,0);
    const choca=(a,b)=>hechas.some(g=>{for(let k=0;k<=5;k++){const q=o.en(a+(b-a)*k/5,1),d=Math.hypot(q.x-g.x,q.z-g.z);if(d<g.w/2+.6)return true}return false});
    if(choca(o.t-o.w/2,o.t+o.w/2))continue;
    const cabe=[1,-1].filter(k=>{const a=o.t+k*o.w/2,b=a+k*(L+.8);return o.despeja(a+k*.2,b,[.5,1.9])&&!choca(a,b)});
    // Mejor hacia el lado en que la rampa queda entera delante de la fachada.
    cabe.sort((a,b)=>(o.largo/2-a*o.t)<(o.largo/2-b*o.t)?1:-1);
    hechas.push({x:p.x,z:p.z,y:l.y,giro:o.giro,w:o.w,alto,rampa:cabe[0]||0,L,hacia:-o.n,puerta:e});
  }
  return hechas;
}

// Con pórtico o contrafuertes, el rellano llega hasta pasarlos y los peldaños empiezan delante.
export function adelanta(gradas,pies=[]){
  for(const g of gradas){
    const c=Math.cos(g.giro),s=Math.sin(g.giro);let n=0;
    for(const [x,z,u,v] of pies){
      const dx=x-g.x,dz=z-g.z,t=dx*c-dz*s,a=Math.abs(u[0]*c-u[1]*s)+Math.abs(v[0]*c-v[1]*s),m=dx*s+dz*c,h=Math.abs(u[0]*s+u[1]*c)+Math.abs(v[0]*s+v[1]*c);
      if(Math.abs(t)-a<g.w/2-.05&&m+h>n&&m+h<5.2&&m>-.6)n=m+h;
    }
    g.avance=n>.02?n+.04:0;
  }
  return gradas;
}

const piedra=0xcfcac0,canto=0xa9a499,acero=0x8d979d;
function pasamanos(b,a,c,postes){
  for(const h of [.94,.66])b.tube([a[0],a[1]+h,a[2]],[c[0],c[1]+h,c[2]],h>.9?.024:.016,acero);
  for(let i=0;i<=postes;i++){const k=i/postes,y=a[1]+(c[1]-a[1])*k;b.column(a[0]+(c[0]-a[0])*k,y+.47,a[2]+(c[2]-a[2])*k,.021,.94,acero)}
}
export function dibujaGradas(b,gradas){
  for(const g of gradas)b.at(g.x,g.y,g.z,g.giro,()=>{
    const {w,alto,L,avance=0}=g;
    if(avance)b.box(0,-alto/2-.006,avance/2,w,alto,avance,canto,'concrete'),b.floor(0,.0035,avance/2,w,avance,piedra,'granite');
    b.at(0,0,avance,0,()=>{
    const n=Math.max(1,Math.ceil(alto/.168)-1),sube=alto/(n+1),fin=RELLANO+n*HUELLA;
    b.box(0,-alto/2-.006,RELLANO/2+.03,w,alto,RELLANO-.06,canto,'concrete');
    b.floor(0,.004,RELLANO/2+.02,w,RELLANO-.04,piedra,'granite');
    b.floor(0,.009,RELLANO-.42,w-.1,.4,0xb9b2a2,'paint');
    for(let i=0;i<n;i++){
      const h=alto-(i+1)*sube,z=RELLANO+(i+.5)*HUELLA;
      b.box(0,-alto+h/2,z,w,h,HUELLA+.02,canto,'concrete');
      b.floor(0,-alto+h+.003,z,w,HUELLA+.02,piedra,'granite');
      b.floor(0,-alto+h+.006,z+HUELLA/2-.03,w-.06,.045,0x5c5a55,'paint');
    }
    const ejes=[-w/2+.09,w/2-.09];if(w>7.4)ejes.push(0);
    for(const x of ejes)pasamanos(b,[x,0,RELLANO-.05],[x,-alto+sube*.4,fin+.12],2);
    for(const s of [-1,1])if(s!==g.rampa)pasamanos(b,[s*(w/2-.09),0,.3],[s*(w/2-.09),0,RELLANO-.05],1);
    if(g.rampa){
      const s=g.rampa,z0=.24,z1=z0+RAMPA,x0=s*w/2,x1=x0+s*L,pend=Math.hypot(L,alto);
      const cara=(z,f)=>{const q=[[x0,0,z],[x1,-alto+.015,z],[x1,-alto-.02,z],[x0,-alto-.02,z]];b.panel(f*s>0?q:q.reverse(),canto,'concrete')};
      cara(z1,-1);cara(z0,1);
      b.box((x0+x1)/2,-alto/2-.052,(z0+z1)/2,pend,.11,RAMPA,piedra,'granite',0,0,-s*Math.atan2(alto,L));
      b.floor(x1+s*.55,-alto+.012,(z0+z1)/2,1.1,RAMPA,0xb9b2a2,'paint');
      for(const z of [z0+.06,z1-.06])pasamanos(b,[x0,0,z],[x1,-alto,z],Math.ceil(L/1.7));
      // El frente del rellano que no ocupa la rampa también lleva barandilla.
      pasamanos(b,[s*(w/2-.09),0,z1],[s*(w/2-.09),0,RELLANO-.05],1);
    }
    });
  });
}
