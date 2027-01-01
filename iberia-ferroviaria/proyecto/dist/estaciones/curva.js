// Estaciones en curva. El plano, los viajeros, las pantallas y los paseos trabajan en recto;
// aquí se dobla lo que se ve, siguiendo el eje real de los andenes (tools/estaciones/pliegues.py).
// eje(z) es la línea central; un punto (x, z) del plano cae en eje(z) + (x - x0)·normal(z).
import * as T from './vendor/three.js';

let activa=null;
export const curvaActiva=()=>activa;
export const activarCurva=c=>{activa=c||null;if(c)engancha()};

export class Curva{
  constructor(p){
    this.x0=p.x0;this.s0=p.s0;this.paso=p.paso;this.n=p.eje.length/3;this.e=Float64Array.from(p.eje);
    let k=0;for(let i=1;i<this.n;i++)k=Math.max(k,Math.abs(this.e[i*3+2]-this.e[i*3-1])/this.paso);
    this.radio=1/Math.max(k,1e-5);
    // Largo máximo de una arista: la flecha de la cuerda queda por debajo de un centímetro y medio.
    this.tramo=Math.max(3,Math.min(14,Math.sqrt(8*this.radio*.013)));
    this._={};
  }
  eje(z,r={}){
    const {e,paso:h}=this,u=(z-this.s0)/h,i=Math.max(0,Math.min(this.n-2,Math.floor(u))),t=Math.max(0,Math.min(1,u-i)),f=(u-i-t)*h;
    const a=i*3,b=a+3,t2=t*t,t3=t2*t,h0=2*t3-3*t2+1,h1=3*t2-2*t3,g0=(t3-2*t2+t)*h,g1=(t3-t2)*h,g=e[a+2]+(e[b+2]-e[a+2])*t;
    r.x=e[a]*h0+e[b]*h1+g0*Math.sin(e[a+2])+g1*Math.sin(e[b+2])+f*Math.sin(g);
    r.z=e[a+1]*h0+e[b+1]*h1+g0*Math.cos(e[a+2])+g1*Math.cos(e[b+2])+f*Math.cos(g);
    r.giro=g;return r;
  }
  // Del plano al terreno.
  va(x,z,r={}){
    this.eje(z,r);const d=x-this.x0;r.x+=d*Math.cos(r.giro);r.z-=d*Math.sin(r.giro);return r;
  }
  // Del terreno al plano.
  vuelve(X,Z,r={}){
    const q=this._,lejos=1500;let z=0,mejor=Infinity;
    for(let s=this.s0-lejos;s<=this.s0+this.paso*this.n+lejos;s+=this.paso){this.eje(s,q);const d=(X-q.x)**2+(Z-q.z)**2;if(d<mejor){mejor=d;z=s}}
    for(let k=0;k<9;k++){this.eje(z,q);z+=Math.max(-40,Math.min(40,(X-q.x)*Math.sin(q.giro)+(Z-q.z)*Math.cos(q.giro)))*.92}
    this.eje(z,q);r.x=this.x0+(X-q.x)*Math.cos(q.giro)-(Z-q.z)*Math.sin(q.giro);r.z=z;r.giro=q.giro;return r;
  }
  // Una pose de cámara (punto de mira, rumbo y distancia) de un lado a otro.
  poseReal(p){const q=this.va(p.x,p.z);return {...p,x:q.x,z:q.z,yaw:p.yaw+q.giro}}
  posePlano(p){const q=this.vuelve(p.x,p.z);return {...p,x:q.x,z:q.z,yaw:p.yaw-q.giro}}
  // Cuánto se estira lo que queda por fuera de la curva.
  estira(x){return 1+Math.abs(x-this.x0)/this.radio}
  caja(b){
    const q=this._,r=new T.Box3(),n=Math.max(1,Math.ceil((b.max.z-b.min.z)/this.paso));
    for(let i=0;i<=n;i++)for(const x of [b.min.x,b.max.x]){
      this.va(x,b.min.z+(b.max.z-b.min.z)*i/n,q);r.expandByPoint(_p.set(q.x,b.min.y,q.z));
    }
    r.max.y=b.max.y;r.min.x-=.1;r.min.z-=.1;r.max.x+=.1;r.max.z+=.1;return r;
  }
  nodos(){
    if(this._nodos)return this._nodos;
    const S=T.TSL,v=[];
    for(let i=0;i<this.n;i++)v.push(new T.Vector4(this.e[i*3],this.e[i*3+1],this.e[i*3+2],0));
    return this._nodos={tabla:S.uniformArray(v,'vec4'),fuerza:S.uniform(0).onObjectUpdate(({object},yo)=>{yo.value=enCurva(object)?1:0}),
      plano:S.varyingProperty('vec3','posicionPlano')};
  }
  dobla(){
    const S=T.TSL,{tabla,fuerza,plano}=this.nodos(),{float,vec2,vec4}=S,L=S.positionLocal,N=S.normalLocal;
    const w=S.modelWorldMatrix.mul(vec4(L,1)).xyz.toVar();
    plano.assign(w);
    const u=w.z.sub(this.s0).div(this.paso).toVar(),i=u.floor().clamp(0,this.n-2).toVar(),t=u.sub(i).clamp(0,1).toVar(),f=u.sub(i).sub(t).mul(this.paso).toVar();
    const a=tabla.element(i.toInt()).toVar(),b=tabla.element(i.toInt().add(1)).toVar(),t2=t.mul(t).toVar(),t3=t2.mul(t).toVar();
    const h1=t2.mul(3).sub(t3.mul(2)).toVar(),h0=float(1).sub(h1),g0=t3.sub(t2.mul(2)).add(t).mul(this.paso),g1=t3.sub(t2).mul(this.paso);
    const g=S.mix(a.z,b.z,t).toVar(),s=g.sin().toVar(),c=g.cos().toVar(),d=w.x.sub(this.x0).toVar();
    const e=a.xy.mul(h0).add(b.xy.mul(h1)).add(vec2(a.z.sin(),a.z.cos()).mul(g0)).add(vec2(b.z.sin(),b.z.cos()).mul(g1)).add(vec2(s,c).mul(f)).toVar();
    const p=S.vec3(e.x.add(d.mul(c)),w.y,e.y.sub(d.mul(s)));
    L.assign(S.mix(L,S.modelWorldMatrixInverse.mul(vec4(p,1)).xyz,fuerza));
    // El giro es alrededor de la vertical del mundo, que en la estación es también la de cada pieza.
    N.assign(S.mix(N,S.vec3(N.x.mul(c).add(N.z.mul(s)),N.y,N.z.mul(c).sub(N.x.mul(s))),fuerza));
  }
}
const _p=new T.Vector3(),_s=new T.Sphere(),_q={};
// Un grupo marca lo suyo con userData.curva: true se dobla, false se queda como está.
export function enCurva(o){
  for(;o;o=o.parent){const c=o.userData.curva;if(c!==undefined)return c}
  return false;
}
// Posición en el plano recto, que es donde se midieron las sondas, los reflejos y las texturas ancladas.
export const posicionPlano=()=>activa?activa.nodos().plano:T.TSL.positionWorld;

let hecho=false;
function engancha(){
  if(hecho)return;hecho=true;
  const N=T.NodeMaterial.prototype,posa=N.setupPosition;
  N.setupPosition=function(e){const r=posa.call(this,e);if(activa&&!this.vertexNode)activa.dobla();return r};
  const F=T.Frustum.prototype,mira=F.intersectsObject;
  F.intersectsObject=function(o,camara){
    if(!activa||!enCurva(o))return mira.call(this,o,camara);
    const g=o.geometry,b=o.boundingSphere!==undefined?(o.boundingSphere||(o.computeBoundingSphere(),o.boundingSphere)):(g.boundingSphere||(g.computeBoundingSphere(),g.boundingSphere));
    _s.copy(b).applyMatrix4(o.matrixWorld);const k=activa.estira(_s.center.x)+_s.radius/activa.radio;
    activa.va(_s.center.x,_s.center.z,_q);_s.center.x=_q.x;_s.center.z=_q.z;_s.radius*=Math.min(k,2.4);
    return this.intersectsSphere(_s);
  };
}

// Parte los triángulos largos a lo largo de la vía. Cada arista se corta siempre por su mitad,
// así que dos triángulos vecinos comparten los cortes y no se abren grietas.
export function trocea(g,tramo,matriz=null){
  const P=g.attributes.position;if(!P)return g;
  const m=matriz?.elements,Z=(x,y,z)=>m?m[2]*x+m[6]*y+m[10]*z:z;
  const ix=g.index?g.index.array:Uint32Array.from({length:P.count},(_,i)=>i),z=Array.from({length:P.count},(_,i)=>Z(P.getX(i),P.getY(i),P.getZ(i)));
  let hace=false;
  for(let i=0;i<ix.length&&!hace;i+=3){const a=z[ix[i]],b=z[ix[i+1]],c=z[ix[i+2]];hace=Math.max(a,b,c)-Math.min(a,b,c)>tramo}
  if(!hace)return g;
  const at=Object.entries(g.attributes).map(([k,a])=>({k,a,n:a.itemSize,v:Array.from(a.array)})),corte=new Map(),sale=[];
  const medio=(a,b)=>{
    const k=a<b?a*67108864+b:b*67108864+a;let i=corte.get(k);if(i!==undefined)return i;
    i=z.length;z.push((z[a]+z[b])/2);for(const {n,v} of at)for(let j=0;j<n;j++)v.push((v[a*n+j]+v[b*n+j])/2);
    corte.set(k,i);return i;
  };
  const pila=[];
  for(let i=0;i<ix.length;i+=3){
    pila.push(ix[i],ix[i+1],ix[i+2]);
    while(pila.length){
      const c=pila.pop(),b=pila.pop(),a=pila.pop(),ab=Math.abs(z[a]-z[b]),bc=Math.abs(z[b]-z[c]),ca=Math.abs(z[c]-z[a]),k=Math.max(ab,bc,ca);
      if(k<=tramo){sale.push(a,b,c);continue}
      // Con dos aristas iguales manda el par de índices: el vecino decide lo mismo.
      if(k===ab){const q=medio(a,b);pila.push(a,q,c,q,b,c)}
      else if(k===bc){const q=medio(b,c);pila.push(a,b,q,a,q,c)}
      else{const q=medio(c,a);pila.push(a,b,q,q,b,c)}
    }
  }
  const r=new T.BufferGeometry();
  for(const {k,a,n,v} of at)r.setAttribute(k,new T.BufferAttribute(new a.array.constructor(a.array.constructor===Float32Array?v:v.map(Math.round)),n,a.normalized));
  r.setIndex(new T.BufferAttribute(z.length>65535?Uint32Array.from(sale):Uint16Array.from(sale),1));
  Object.assign(r.userData,g.userData);r.computeBoundingBox();r.computeBoundingSphere();
  return r;
}
// Copias largas de una forma simple: cada una se reparte en trozos seguidos. data: 16 de matriz + 3 de color.
const partibles=new Set(['box','tube','column','wheel']);
export function reparte(data,forma,tramo){
  if(!partibles.has(forma))return data;
  const r=[];let cambia=false;
  for(let o=0;o<data.length;o+=19){
    const L=[Math.abs(data[o+2]),Math.abs(data[o+6]),Math.abs(data[o+10])],e=forma==='box'?L.indexOf(Math.max(...L)):1,n=Math.ceil(L[e]/tramo);
    if(n<2){for(let j=0;j<19;j++)r.push(data[o+j]);continue}
    cambia=true;
    for(let k=0;k<n;k++){
      const t=(k+.5)/n-.5,q=r.length;for(let j=0;j<19;j++)r.push(data[o+j]);
      for(let j=0;j<3;j++){r[q+12+j]+=data[o+e*4+j]*t;r[q+e*4+j]/=n}
    }
  }
  return cambia?r:data;
}
