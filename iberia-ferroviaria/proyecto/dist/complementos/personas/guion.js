// Guiones: qué hace cada persona, segundo a segundo. Son bucles cerrados y deterministas:
// dado un instante se sabe dónde está, hacia dónde mira y qué gesto hace, sin guardar
// estado. Por eso la escena es idéntica en pausa, al volver a la pestaña o en dos equipos.
import {GESTO} from './animacion.js';

const {hypot,atan2,PI,min,max,sqrt,floor}=Math,TAU=PI*2;
export const suave=(a,b,x)=>{const t=x<=a?0:x>=b?1:(x-a)/(b-a);return t*t*(3-2*t)};
const corto=a=>{while(a>PI)a-=TAU;while(a<-PI)a+=TAU;return a};
export const mezclaGiro=(a,b,t)=>a+corto(b-a)*t;

// Recorrido con las esquinas redondeadas, medido por distancia.
export class Camino{
  constructor(p,r=1.1){
    const q=[];
    for(let i=0;i<p.length;i++){
      const b=p[i],a=p[i-1],c=p[i+1];
      if(!a||!c){q.push(b);continue}
      const l1=hypot(b[0]-a[0],b[2]-a[2]),l2=hypot(c[0]-b[0],c[2]-b[2]),k=min(r,l1*.48,l2*.48);
      if(k<.05){q.push(b);continue}
      const e=b.map((x,j)=>x+(a[j]-x)*k/l1),f=b.map((x,j)=>x+(c[j]-x)*k/l2);
      for(let j=0;j<=6;j++){const u=j/6,v=1-u;q.push(b.map((x,m)=>v*v*e[m]+2*u*v*x+u*u*f[m]))}
    }
    this.p=q;this.s=[0];this.g=[];
    for(let i=1;i<q.length;i++){
      const dx=q[i][0]-q[i-1][0],dz=q[i][2]-q[i-1][2],l=hypot(dx,q[i][1]-q[i-1][1],dz);
      this.s.push(this.s[i-1]+l);this.g.push(l>1e-4?atan2(dx,dz):this.g[i-2]||0);
    }
    this.L=this.s.at(-1);this.g0=this.g[0]||0;this.g1=this.g.at(-1)||0;
  }
  en(s,E){
    const S=this.s,n=S.length;let a=0,b=n-1;
    if(n<2){[E.x,E.y,E.z]=this.p[0];return}
    while(b-a>1){const m=a+b>>1;if(S[m]<=s)a=m;else b=m}
    const u=max(0,min(1,(s-S[a])/(S[b]-S[a]||1))),p=this.p[a],q=this.p[b];
    E.x=p[0]+(q[0]-p[0])*u;E.y=p[1]+(q[1]-p[1])*u;E.z=p[2]+(q[2]-p[2])*u;
    // El rumbo se suaviza entre los centros de los tramos vecinos.
    const g=this.g,h=S[b]-S[a],w=min(h*.5,.35);let y=g[a];
    if(a>0&&s-S[a]<w)y=mezclaGiro(g[a-1],g[a],.5+.5*(s-S[a])/w);
    else if(a<g.length-1&&S[b]-s<w)y=mezclaGiro(g[a],g[a+1],.5-.5*(S[b]-s)/w);
    E.yaw=y;
  }
}

const JUNTOS=.31;
const RAMPA=.55,FUNDIDO=.55,CRUCE=.38;
export class Guion{
  constructor(){this.t=[];this.T=0}
  poner(o){o.t0=this.T;this.T+=o.d;this.t.push(o);return this}
  // Quieto en un sitio. `a` es el rumbo; si cambia respecto a lo anterior, gira al empezar.
  quieto(d,p,a,gesto,x={}){return d>.02?this.poner({q:0,d,p,a,gesto,...x}):this}
  anda(p,v,gesto,x={}){
    const c=p instanceof Camino?p:new Camino(p);
    if(c.L<.05)return this;
    const r=min(RAMPA,c.L/v*.8);
    return this.poner({q:1,c,v,r,d:c.L/v+r,gesto,...x});
  }
  monta(a,b,d,gesto,x={}){return this.poner({q:2,a,b,d,g:atan2(b[0]-a[0],b[2]-a[2]),gesto,...x})}
  una(d,p,a,gesto,x={}){return this.poner({q:3,d,p,a,gesto,...x})}
  oculto(d){return d>0?this.poner({q:9,d}):this}
  cerrar(T){if(T>this.T)this.oculto(T-this.T);return this}
  // Vueltas del paso en un tramo: empieza y acaba con los pies a la par (fase .31 u .81),
  // ajustando la zancada un pelo. Así nadie arranca ni frena con las piernas abiertas.
  vueltas(a,g,k){return max(.5,Math.round(2*a.c.L/(g.S*k))/2)}
  // Escribe en E la situación en el instante t. `k` = zancada propia (pierna × escala).
  // `vida` es el reloj de los gestos de quien está parado: así, con el tiempo a x30 o en pausa,
  // la gente respira a su ritmo aunque su itinerario vaya deprisa.
  en(t,E,k,fase,vida=t){
    const T=this.T,L=this.t;
    t%=T;if(t<0)t+=T;
    let i=L.length-1;while(i>0&&L[i].t0>t)i--;
    const a=L[i],u=t-a.t0;
    E.v=0;if(a.q===9)return false;
    const b=L[(i||L.length)-1],previo=b.q!==9&&!a.entra;
    let v=1;
    if(a.entra)v=suave(0,FUNDIDO,u);
    if(a.sale)v=min(v,1-suave(a.d-FUNDIDO,a.d,u));
    if(v<.012)return false;
    E.v=min(v,.995);E.anda=a.q===1;E.equipaje=!a.sinMaleta;
    const g=GESTO[a.gesto];let f;
    if(a.q===1){
      const {c,r,d}=a,s=u<r?a.v*u*u/(2*r):u>d-r?c.L-a.v*(d-u)*(d-u)/(2*r):a.v*(u-r*.5);
      c.en(s,E);f=JUNTOS+s/c.L*this.vueltas(a,g,k);
    }else if(a.q===2){
      const w=u/a.d;
      if(a.curva)a.curva(w,E);
      else for(let j=0;j<3;j++){const x=a.a[j]+(a.b[j]-a.a[j])*w;if(j===0)E.x=x;else if(j===1)E.y=x;else E.z=x}
      E.yaw=a.g;f=vida/g.seg+fase;
    }else{
      [E.x,E.y,E.z]=a.p;E.yaw=a.a;f=a.q===3?(a.reves?1-u/a.d:u/a.d):vida/g.seg+fase;
      const n=L[(i+1)%L.length];
      if(previo&&u<.75){const y=b.q===1?b.c.g1:b.q===2?b.g:b.a;E.yaw=mezclaGiro(y,a.a,suave(0,.75,u))}
      if(a.q===0&&n.q===1&&a.d-u<.6&&!n.entra)E.yaw=mezclaGiro(a.a,n.c.g0,suave(.6,0,a.d-u));
    }
    const n=g.n;let x=g.una?max(0,min(.9999,f))*(n-1):(f-floor(f))*n,j=floor(x);
    E.gesto=a.gesto;E.f0=g.fila+j;E.f1=g.fila+(g.una?min(j+1,n-1):(j+1)%n);E.m=x-j;
    if(previo&&u<CRUCE&&b.gesto!==a.gesto){
      const h=GESTO[b.gesto];let w;
      if(b.q===1)w=JUNTOS+this.vueltas(b,h,k);else if(b.q===3)w=b.reves?0:.9999;else w=vida/h.seg+fase;
      if(!h.una)w-=floor(w);
      const p=suave(0,CRUCE,u);
      E.f0=h.fila+min(h.n-1,floor(w*h.n));E.f1=g.fila+min(n-1,Math.round(x)%n);E.m=p;
    }
    return true;
  }
}

// Validate the final, rounded paths, including the short sections added by a
// train at a platform. Checking only start/end points misses thin repaints and
// excursions into the other district. Hidden cuts restart the same scene.
// ¿Algún paso del guion cruza o pisa una vía de su planta?
export function pisaVia(level,script){
  const toca=(x,z)=>level.tracks.some(t=>Math.abs(x-t.x)<1.3&&z>t.z0-.5&&z<t.z1+.5);
  for(const t of script.t){
    if(t.q===9)continue;
    const P=t.q===1?t.c.p:t.q===2?[t.a,t.b]:[t.p];
    for(let i=0;i<P.length;i++){
      const a=P[i],b=P[i+1]||a;if(Math.abs(a[1]-level.y)>.9)continue;
      const n=Math.ceil(Math.hypot(a[0]-b[0],a[2]-b[2])/.8)||1;
      for(let k=0;k<=n;k++)if(toca(a[0]+(b[0]-a[0])*k/n,a[2]+(b[2]-a[2])*k/n))return true;
    }
  }
  return false;
}
export function recorridoValido(layout,plan,level,script){
  const first=plan.level(level);
  if(!first.zones.length&&!first.solids.length&&!first.gates.length&&layout.levels.length===1)return true;
  const point=p=>({x:p[0],z:p[2]});
  const floor=p=>{
    if(Math.abs(level.y-p[1])<.9)return first;
    let best=level;
    for(const l of layout.levels)if(Math.abs(l.y-p[1])<Math.abs(best.y-p[1]))best=l;
    return plan.level(best);
  };
  let previous=null,sector=null;
  function test(p){
    const l=floor(p),q=point(p);
    if(l.blocked(q.x,q.z,.185))return false;
    if(previous){
      if(l===sector){
        if(!l.canMove(previous,q,.185))return false;
      }else{
        const mid={x:(q.x+previous.x)*.5,z:(q.z+previous.z)*.5};
        if(!plan.linked(sector,previous,l,q)||!sector.canMove(previous,mid,.185)||
          !plan.linked(sector,mid,l,mid)||!l.canMove(mid,q,.185))return false;
      }
    }
    previous=q;sector=l;
    return true;
  }
  for(const t of script.t){
    if(t.q===9||t.entra)previous=null;
    if(t.q===9)continue;
    if(t.q===1){
      for(const p of t.c.p)if(!test(p))return false;
    }else if(t.q===2){
      // Montado en una mecánica no se pisa el suelo de en medio: cuentan el que se deja y el de llegada.
      if(!test(t.a))return false;
      const l=floor(t.b),q=point(t.b);
      if(l===sector){if(!test(t.b))return false}
      else{if(l.blocked(q.x,q.z,.185)||!plan.linked(sector,previous,l,q))return false;previous=q;sector=l}
    }else if(!test(t.p))return false;
    if(t.sale)previous=null;
  }
  return true;
}
