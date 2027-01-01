// Suelos pintados en el modo construir. Cada losa nueva sale de recortar las caras del pavimento que
// ya había, a milímetro y medio por encima: hereda su luz, respeta huecos, bordes y escaleras, y la
// línea amarilla y los botones, que van más altos, quedan encima.
import * as T from './vendor/three.js';
import {rad} from './layout.js';
import {leePlanta} from './planta.js';
import {curvaActiva,trocea} from './curva.js';

const raiz=new URL('../complementos/suelos/',import.meta.url),ALZA=.0015;
let muestrario=null;
export const muestra=id=>new URL(id+'.webp',raiz).href;
export const suelosDisponibles=()=>muestrario||=fetch(new URL('catalogo.json',raiz)).then(r=>{if(!r.ok)throw Error('Sin muestrario de suelos');return r.json()})
  .then(d=>{d.por=new Map(d.suelos.map(s=>[s.id,s]));return d}).catch(e=>{muestrario=null;throw e});

// Esquina de una celda de la retícula, en el plano de la estación.
export function esquina([x,z,w,d,angle],i,j){
  const a=rad(angle),c=Math.cos(a),s=Math.sin(a),u=i*w,v=j*d;
  return {x:x+u*c+v*s,z:z-u*s+v*c};
}
export function celda([x,z,w,d,angle],p){
  const a=rad(angle),c=Math.cos(a),s=Math.sin(a),X=p.x-x,Z=p.z-z;
  return [Math.floor((X*c-Z*s)/w),Math.floor((X*s+Z*c)/d)];
}
// Tramos de una fila iguales a los de la siguiente se cosen en un solo paño.
function panos(t){
  const r=[],abre=new Map();let fila=null;
  const filas=new Map();for(let i=0;i<t.length;i+=3)(filas.get(t[i+1])||filas.set(t[i+1],[]).get(t[i+1])).push([t[i],t[i+2]]);
  for(const j of [...filas.keys()].sort((a,b)=>a-b)){
    if(fila!==null&&j!==fila+1)abre.clear();fila=j;
    const ya=new Set();
    for(const [i,n] of filas.get(j)){const k=i+'/'+n;ya.add(k);const q=abre.get(k);if(q)q[3]++;else{const c=[i,j,n,1];abre.set(k,c);r.push(c)}}
    for(const k of [...abre.keys()])if(!ya.has(k))abre.delete(k);
  }
  return r;
}
// Recorte de un polígono por el semiplano eje·p ≤ tope. Vértices: [x,y,z,u1,v1].
function recorta(p,ax,az,tope){
  const r=[];let a=p[p.length-1],da=a[0]*ax+a[2]*az-tope;
  for(const b of p){
    const db=b[0]*ax+b[2]*az-tope;
    if(da<=0!==db<=0){const t=da/(da-db);r.push(a.map((v,i)=>v+(b[i]-v)*t))}
    if(db<=0)r.push(b);
    a=b;da=db;
  }
  return r;
}

export class Pintura{
  constructor(levels,look){this.levels=levels;this.look=look;this.hechas=new Map();this.cerrada=false;this.turno=0}
  material(src,s){
    const k='suelo:'+s.id;
    if(src._taller&&src._pide){
      src._taller.catalogo[k]||=s.ficha;
      const m=src._taller.material({...src._pide,material:k,tinte:null,textura:null,doble:true,tinta:false});
      m.name='Pavimento nuevo';return m;
    }
    const m=this.look.acabados?.propio?.(k,s.ficha);if(m)return m;
    const c=s.ficha.color||[1,1,1];
    return (this.simples||=new Map()).get(k)||this.simples.set(k,new T.MeshStandardMaterial({color:new T.Color(...c.map(v=>Math.min(1,v*.6))),roughness:.6,vertexColors:true})).get(k);
  }
  // Primero el suelo de siempre, luego el pintado sin escribir profundidad y después todo lo demás:
  // así no parpadean entre sí y lo que va pegado al pavimento sigue por encima.
  asienta(src,mallas,m){
    for(const q of mallas||[])if(!q.material.transparent)q.renderOrder=-3;
    m.renderOrder=-2;const k=m.material;if(k.depthWrite){k.depthWrite=false;k.polygonOffset=true;k.polygonOffsetFactor=-2;k.polygonOffsetUnits=-8;k.needsUpdate=true}
  }
  teje(p,s){
    const row=this.levels.find(q=>q.level.id===p.level);if(!row)return null;
    const planta=leePlanta(row),por=new Map(),[ox,oz,w,d,angle]=p.ret,a=rad(angle),c=Math.cos(a),e=Math.sin(a);
    for(const [i,j,n,m] of panos(p.t)){
      const q=[esquina(p.ret,i,j),esquina(p.ret,i+n,j),esquina(p.ret,i+n,j+m),esquina(p.ret,i,j+m)],xs=q.map(k=>k.x),zs=q.map(k=>k.z);
      // Ejes de la losa: u = (x·c − z·e), v = (x·e + z·c).
      const u0=ox*c-oz*e+i*w,v0=ox*e+oz*c+j*d;
      for(const t of planta.suelos.cerca(Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs))){
        const g=t.g;let r=[0,7,14].map(o=>[g[o],g[o+1],g[o+2],g[o+5],g[o+6]]);
        r=recorta(r,c,-e,u0+n*w);if(r.length>2)r=recorta(r,-c,e,-u0);if(r.length>2)r=recorta(r,e,c,v0+m*d);if(r.length>2)r=recorta(r,-e,-c,-v0);
        if(r.length<3)continue;
        const src=t.s.malla.material;let o=por.get(src);if(!o)por.set(src,o={pos:[],uv:[],uv1:[],idx:[],luz:!!t.s.malla.geometry.attributes.uv1});
        const b=o.pos.length/3;
        for(const k of r){o.pos.push(k[0],k[1]+ALZA,k[2]);o.uv.push((k[0]-ox)*c-(k[2]-oz)*e,(k[0]-ox)*e+(k[2]-oz)*c);o.uv1.push(k[3],k[4])}
        const s=(r[1][2]-r[0][2])*(r[2][0]-r[0][0])-(r[1][0]-r[0][0])*(r[2][2]-r[0][2]);
        for(let k=2;k<r.length;k++)s>0?o.idx.push(b,b+k-1,b+k):o.idx.push(b,b+k,b+k-1);
      }
    }
    const t0=new Map();for(const s of planta.suelos.lista)(t0.get(s.malla.material)||t0.set(s.malla.material,[]).get(s.malla.material)).push(s.malla);
    const grupo=new T.Group();grupo.name='Reforma · suelo';grupo.userData.ajeno=true;
    for(const [src,o] of por){
      let g=new T.BufferGeometry();const n=o.pos.length/3,N=new Float32Array(n*3);for(let i=1;i<N.length;i+=3)N[i]=1;
      g.setAttribute('position',new T.BufferAttribute(new Float32Array(o.pos),3));g.setAttribute('normal',new T.BufferAttribute(N,3));
      g.setAttribute('uv',new T.BufferAttribute(new Float32Array(o.uv),2));if(o.luz)g.setAttribute('uv1',new T.BufferAttribute(new Float32Array(o.uv1),2));
      g.setAttribute('color',new T.BufferAttribute(new Float32Array(n*3).fill(1),3));
      g.setIndex(o.idx);const k=curvaActiva();if(k)g=trocea(g,k.tramo);
      const m=new T.Mesh(g,this.material(src,s));this.asienta(src,t0.get(src),m);m.name='Suelo nuevo';m.receiveShadow=true;m.castShadow=false;m.matrixAutoUpdate=false;
      grupo.add(m);
    }
    row.container.add(grupo);
    return grupo;
  }
  suelta(g){if(!g)return;g.removeFromParent();for(const m of g.children)m.geometry.dispose()}
  // Deja en la maqueta justo los suelos de la lista; los que no cambian ni se tocan.
  async muestra(lista=[]){
    const t=++this.turno;let d=null;
    if(lista.length){try{d=await suelosDisponibles()}catch{return}}
    if(this.cerrada||t!==this.turno)return;
    const quedan=new Map();
    for(const p of lista){const s=d.por.get(p.suelo);if(!s)continue;const k=p.level+'|'+p.suelo+'|'+p.ret.join()+'|'+p.t.join();quedan.set(k,this.hechas.get(k)||this.teje(p,s))}
    for(const [k,g] of this.hechas)if(!quedan.has(k))this.suelta(g);
    this.hechas=quedan;this.look.invalidate();
  }
  // Pincelada en curso.
  async trazo(p){
    if(!p){this.suelta(this.mano);this.mano=null;this.look.invalidate();return}
    const d=await suelosDisponibles().catch(()=>null),s=d?.por.get(p.suelo);if(!s||this.cerrada)return;
    const g=this.teje(p,s);this.suelta(this.mano);this.mano=g;if(g)for(const m of g.children)m.renderOrder=-1;this.look.invalidate();
  }
  dispose(){this.cerrada=true;for(const g of this.hechas.values())this.suelta(g);this.suelta(this.mano);this.hechas.clear();for(const m of this.simples?.values()||[])m.dispose()}
}
