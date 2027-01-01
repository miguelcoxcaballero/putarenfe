// Estaciones en curva. El plano, los viajeros, las pantallas y los paseos trabajan en recto;
// aquí se dobla lo que se ve, siguiendo el eje real de los andenes (tools/estaciones/pliegues.py).
// eje(z) es la línea central; un punto (x, z) del plano cae en eje(z) + (x - x0)·normal(z).
import * as T from './vendor/three.js';
import {Eje} from './eje.js';

let activa=null;
export const curvaActiva=()=>activa;
export const activarCurva=c=>{activa=c||null;if(c)engancha()};

export class Curva extends Eje{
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
  const n0=P.count,p=P.array,pn=P.itemSize,crudo=!P.isInterleavedBufferAttribute&&!P.normalized;
  let ix=g.index?.array;if(!ix){ix=new Uint32Array(n0);for(let i=0;i<n0;i++)ix[i]=i}
  let z=new Float64Array(n0);
  if(crudo)for(let i=0,o=0;i<n0;i++,o+=pn)z[i]=m?m[2]*p[o]+m[6]*p[o+1]+m[10]*p[o+2]:p[o+2];
  else for(let i=0;i<n0;i++)z[i]=Z(P.getX(i),P.getY(i),P.getZ(i));
  let hace=false;
  for(let i=0;i<ix.length&&!hace;i+=3){const a=z[ix[i]],b=z[ix[i+1]],c=z[ix[i+2]];hace=Math.max(a,b,c)-Math.min(a,b,c)>tramo}
  if(!hace)return g;
  // Listas que crecen al doble: con mallas de cien mil vértices las corrientes salen caras.
  let hay=n0,cabe=n0*2;
  const crece=(v,k)=>{const r=new v.constructor(k);r.set(v);return r};
  z=crece(z,cabe);
  const at=Object.entries(g.attributes).map(([k,a])=>{const v=new Float32Array(cabe*a.itemSize);v.set(a.array.subarray(0,n0*a.itemSize));return {k,a,n:a.itemSize,v}}),corte=new Map(),sale=[];
  const medio=(a,b)=>{
    const k=a<b?a*67108864+b:b*67108864+a;let i=corte.get(k);if(i!==undefined)return i;
    if(hay===cabe){cabe*=2;z=crece(z,cabe);for(const q of at)q.v=crece(q.v,cabe*q.n)}
    i=hay++;z[i]=(z[a]+z[b])/2;for(const {n,v} of at)for(let j=0;j<n;j++)v[i*n+j]=(v[a*n+j]+v[b*n+j])/2;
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
  for(const {k,a,n,v} of at){
    const C=a.array.constructor,fin=hay*n;let q;
    if(C===Float32Array)q=v.slice(0,fin);else{q=new C(fin);for(let i=0;i<fin;i++)q[i]=Math.round(v[i])}
    r.setAttribute(k,new T.BufferAttribute(q,n,a.normalized));
  }
  r.setIndex(new T.BufferAttribute(hay>65535?Uint32Array.from(sale):Uint16Array.from(sale),1));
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
