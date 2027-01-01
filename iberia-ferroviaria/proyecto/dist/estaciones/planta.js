// Lectura de una planta ya levantada: qué suelo se pisa, de qué está hecho y por dónde pasan las
// paredes, los cristales y las puertas. Sale de la propia geometría que se ve, sea un modelo a
// medida o una estación montada por piezas, así que lo que se construye encima cuadra con ella.
import * as T from './vendor/three.js';

// Lo que va pintado o encajado en el pavimento no se cambia al cambiar el suelo.
const FIJO=/borde|canto|banda|boton|podot|t[aá]ctil|estri|linea|junta|z[oó]calo|rodapi|tipograf|vial|raya|amarill|anagrama|visto|bocel|alcorque|tierra|cesped|rail|carril|balast|ballast|traviesa|light|rotulo|pantalla|^ao/i;
const AJENO=/^(Reforma|En la mano|Equipaje|Control de equipajes|Viajeros|Trenes)/;

function recorre(row,f){
  const raiz=row.container,inv=new T.Matrix4(),M=new T.Matrix4(),I=new T.Matrix4();
  raiz.updateMatrixWorld(true);inv.copy(raiz.matrixWorld).invert();
  const baja=(o,grupo)=>{
    if(AJENO.test(o.name)||o.userData?.ajeno)return;
    if(o.isMesh&&o.geometry?.attributes?.position&&!Array.isArray(o.material)){
      M.multiplyMatrices(inv,o.matrixWorld);
      if(o.isInstancedMesh){for(let i=0;i<o.count;i++){o.getMatrixAt(i,I);f(o,I.premultiply(M),grupo)}}
      else f(o,M,grupo);
    }
    for(const q of o.children)baja(q,grupo);
  };
  for(const k of ['base','rails','services','cover'])if(row[k])baja(row[k],k);
}
const _a=new T.Vector3(),_b=new T.Vector3(),_c=new T.Vector3(),_k=new T.Box3();
function caras(o,M,f){
  const p=o.geometry.attributes.position,ix=o.geometry.index,n=ix?ix.count:p.count;
  for(let i=0;i<n;i+=3){
    const a=ix?ix.getX(i):i,b=ix?ix.getX(i+1):i+1,c=ix?ix.getX(i+2):i+2;
    _a.fromBufferAttribute(p,a).applyMatrix4(M);_b.fromBufferAttribute(p,b).applyMatrix4(M);_c.fromBufferAttribute(p,c).applyMatrix4(M);
    f(_a,_b,_c,a,b,c);
  }
}

const lecturas=new WeakMap();
export function leePlanta(row){
  let q=lecturas.get(row);if(!q)lecturas.set(row,q=new Planta(row));
  return q;
}
class Planta{
  constructor(row){this.row=row;this.y=row.level.y;this.cortes=new Map()}
  // Tramos [x0,z0,x1,z1…] por los que la obra corta un plano horizontal a h metros del suelo.
  corte(h){
    if(this.cortes.has(h))return this.cortes.get(h);
    const Y=this.y+h,s=[];
    recorre(this.row,(o,M)=>{
      if(o.name.startsWith('Cintas')||o.userData.grupoPersonas)return;
      o.geometry.boundingBox||o.geometry.computeBoundingBox();
      _k.copy(o.geometry.boundingBox).applyMatrix4(M);if(_k.min.y>Y||_k.max.y<Y)return;
      caras(o,M,(a,b,c)=>{
        const p=a.y-Y,q=b.y-Y,r=c.y-Y;
        if(p>0===q>0&&q>0===r>0)return;
        const e=[];
        for(const [u,v,m,n] of [[a,b,p,q],[b,c,q,r],[c,a,r,p]])if(m>0!==n>0){const t=m/(m-n);e.push(u.x+(v.x-u.x)*t,u.z+(v.z-u.z)*t)}
        if(e.length===4&&Math.abs(e[0]-e[2])+Math.abs(e[1]-e[3])>.004)s.push(...e);
      });
    });
    const r=Float32Array.from(s);this.cortes.set(h,r);return r;
  }
  // Caras de pavimento, con su malla de origen para heredar luz y despiece.
  get suelos(){
    if(this._s)return this._s;
    const r=[];
    recorre(this.row,(o,M,grupo)=>{
      if(grupo==='cover'||o.isInstancedMesh&&o.count>400||o.material.transparent||FIJO.test(o.material.name)||!/·.*·/.test(o.name)&&FIJO.test(o.name))return;   // «N1·rails·losa·306» nombra el lote, no el material
      _k.copy(o.geometry.boundingBox||(o.geometry.computeBoundingBox(),o.geometry.boundingBox)).applyMatrix4(M);
      if(_k.min.y>this.y+.06||_k.max.y<this.y-.09)return;
      // En las estaciones por piezas, las rayas del andén son pintura unos milímetros por encima de la losa.
      const t=[],at=o.geometry.attributes,tope=/^(paint|flat)$/.test(o.material.name)?.005:.06;
      caras(o,M,(a,b,c,i,j,k)=>{
        if(Math.abs(a.y-this.y)>.09||a.y>this.y+tope||Math.max(a.y,b.y,c.y)-Math.min(a.y,b.y,c.y)>.02)return;
        const s=(b.z-a.z)*(c.x-a.x)-(b.x-a.x)*(c.z-a.z);if(Math.abs(s)<1e-5)return;
        // Las caras de abajo de una losa miran al suelo.
        if(at.normal&&!o.isInstancedMesh&&at.normal.getY(i)<.5)return;
        const g=[];
        for(const [v,n] of [[a,i],[b,j],[c,k]])g.push(v.x,v.y,v.z,at.uv?at.uv.getX(n):v.x,at.uv?at.uv.getY(n):v.z,at.uv1?at.uv1.getX(n):0,at.uv1?at.uv1.getY(n):0);
        t.push({g,x0:Math.min(a.x,b.x,c.x),x1:Math.max(a.x,b.x,c.x),z0:Math.min(a.z,b.z,c.z),z1:Math.max(a.z,b.z,c.z)});
      });
      if(t.length)r.push({malla:o,caras:t});
    });
    // Índice por cuadros de 8 m.
    const L=8,idx=new Map();
    for(const s of r)for(const t of s.caras){
      t.s=s;
      for(let i=Math.floor(t.x0/L);i<=Math.floor(t.x1/L);i++)for(let j=Math.floor(t.z0/L);j<=Math.floor(t.z1/L);j++){const k=i+'/'+j;(idx.get(k)||idx.set(k,[]).get(k)).push(t)}
    }
    return this._s={lista:r,cerca(x0,z0,x1,z1){
      const v=new Set();
      for(let i=Math.floor(x0/L);i<=Math.floor(x1/L);i++)for(let j=Math.floor(z0/L);j<=Math.floor(z1/L);j++)for(const t of idx.get(i+'/'+j)||[])if(t.x0<x1&&t.x1>x0&&t.z0<z1&&t.z1>z0)v.add(t);
      return v;
    }};
  }
  // Pavimento que hay bajo un punto.
  bajo(x,z){
    let m=null;
    for(const t of this.suelos.cerca(x-.01,z-.01,x+.01,z+.01)){
      const g=t.g,d=(ax,az,bx,bz)=>(bx-ax)*(z-az)-(bz-az)*(x-ax),a=d(g[0],g[2],g[7],g[9]),b=d(g[7],g[9],g[14],g[16]),c=d(g[14],g[16],g[0],g[2]);
      if((a>=-1e-6&&b>=-1e-6&&c>=-1e-6||a<=1e-6&&b<=1e-6&&c<=1e-6)&&(!m||g[1]>m.g[1]))m=t;
    }
    return m;
  }
  // Retícula del pavimento que se pisa: el origen, el giro y el tamaño de sus propias losas.
  reticula(x,z){
    const t=this.bajo(x,z);if(!t)return null;
    const g=t.g,losa=despiece(t.s.malla.material)||[.6,.6];
    // uv = uv0 + J·(p−p0): de ahí salen los ejes de las losas en planta.
    const ax=g[7]-g[0],az=g[9]-g[2],bx=g[14]-g[0],bz=g[16]-g[2],D=ax*bz-az*bx,du=g[10]-g[3],dv=g[11]-g[4],eu=g[17]-g[3],ev=g[18]-g[4];
    let ux=(du*bz-eu*az)/D,uz=(eu*ax-du*bx)/D,vx=(dv*bz-ev*az)/D,vz=(ev*ax-dv*bx)/D,k=Math.hypot(ux,uz),q=Math.hypot(vx,vz);
    if(!(k>.2&&k<5&&q>.2&&q<5)){ux=1;uz=0;vx=0;vz=1;k=q=1}
    const giro=Math.atan2(-uz,ux),lado=(v,s)=>{let a=v/s,n=1;while(a*n<.42)n++;while(a/n>1.3)n++;return a*n<.42||a>1.3?(a>1.3?a/Math.ceil(a/1.3):a*n):a*n};
    const w=lado(losa[0],k),d=lado(losa[1],q),c=Math.cos(giro),s=Math.sin(giro);
    // Una junta pasa por uv=0: se busca la más próxima al origen de la planta.
    const det=ux*vz-uz*vx,U=g[3]-(ux*g[0]+uz*g[2]),V=g[4]-(vx*g[0]+vz*g[2]);
    let ox=det?(-U*vz+V*uz)/det:0,oz=det?(-V*ux+U*vx)/det:0;
    if(!Number.isFinite(ox+oz))ox=oz=0;
    const i=Math.round((-ox*c+oz*s)/w),j=Math.round((-ox*s-oz*c)/d);ox+=(i*w)*c+(j*d)*s;oz+=-(i*w)*s+(j*d)*c;
    const r=v=>Math.round(v*1000)/1000;
    return {x:r(ox),z:r(oz),w:r(w),d:r(d),angle:r(giro*180/Math.PI),y:g[1]};
  }
}
export function despiece(m){
  const p=m?._p?.medida;if(p&&m._r?.losa)return [p.z,p.w];
  const l=m?._r?.losa;return Array.isArray(l)&&l[1]<10?l:null;
}
