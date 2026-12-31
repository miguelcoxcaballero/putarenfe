// Señalización del vidrio transparente, como la obliga la norma: dos bandas, una a la altura
// de la cintura y otra a la de los ojos. Se corta cada cristal que llega hasta el suelo a esas
// dos cotas y sobre el corte se pega la banda. En las hojas de las puertas automáticas la banda
// es verde y lleva el adhesivo redondo, para distinguir de lejos por dónde se pasa.
import * as T from '../../estaciones/vendor/three.js';
const COTAS=[.95,1.52],ALTO=.075,PASO=.6;
const _a=new T.Vector3(),_b=new T.Vector3(),_c=new T.Vector3(),_m=new T.Matrix4();

export class Marcas{
  constructor(){this.tramos=[[],[]]}
  // Un corte horizontal: de (x0,z0) a (x1,z1) a la cota k de una planta que está a la altura y.
  corte(k,y,x0,z0,x1,z1){
    let dx=x1-x0,dz=z1-z0;const l=Math.hypot(dx,dz);if(l<.03)return;
    dx/=l;dz/=l;if(dx<-1e-4||Math.abs(dx)<=1e-4&&dz<0){dx=-dx;dz=-dz}
    const p=x0*dx+z0*dz,q=x1*dx+z1*dz,n=-x0*dz+z0*dx;
    this.tramos[k].push({y,dx,dz,n,a:Math.min(p,q),b:Math.max(p,q),
      clave:Math.round(y*4)+'|'+Math.round(Math.atan2(dz,dx)*40)});
  }
  malla(geo,y,matriz=null){
    const p=geo.attributes.position,ix=geo.index?.array,n=ix?ix.length:p.count;
    for(let i=0;i<n;i+=3){
      _a.fromBufferAttribute(p,ix?ix[i]:i);_b.fromBufferAttribute(p,ix?ix[i+1]:i+1);_c.fromBufferAttribute(p,ix?ix[i+2]:i+2);
      if(matriz){_a.applyMatrix4(matriz);_b.applyMatrix4(matriz);_c.applyMatrix4(matriz)}
      for(let k=0;k<2;k++){
        const h=y+COTAS[k],r=[];
        for(const [u,v] of [[_a,_b],[_b,_c],[_c,_a]])if(u.y<h!==v.y<h){const t=(h-u.y)/(v.y-u.y);r.push(u.x+(v.x-u.x)*t,u.z+(v.z-u.z)*t)}
        if(r.length!==4)continue;
        // Un cristal tumbado (lucernario, marquesina) no se confunde con un hueco.
        const e=Math.max(_a.y,_b.y,_c.y)-Math.min(_a.y,_b.y,_c.y),
          nx=(_b.y-_a.y)*(_c.z-_a.z)-(_b.z-_a.z)*(_c.y-_a.y),ny=(_b.z-_a.z)*(_c.x-_a.x)-(_b.x-_a.x)*(_c.z-_a.z),nz=(_b.x-_a.x)*(_c.y-_a.y)-(_b.y-_a.y)*(_c.x-_a.x);
        if(e<.2||Math.abs(ny)>.3*Math.hypot(nx,ny,nz))continue;
        this.corte(k,y,...r);
      }
    }
  }
  // Cajas instanciadas de las estaciones corrientes.
  cajas(mesh,y){
    const n=mesh.count,e=_m.elements,g=mesh.geometry;
    if(!g.boundingBox)g.computeBoundingBox();
    const lamina=g.boundingBox.max.z-g.boundingBox.min.z<.01;
    for(let i=0;i<n;i++){
      mesh.getMatrixAt(i,_m);
      if(Math.abs(e[5])<.6)continue;
      const lo=e[13]-Math.abs(e[5])/2,hi=e[13]+Math.abs(e[5])/2,x=lamina||Math.hypot(e[0],e[2])>Math.hypot(e[8],e[10])?0:8;
      for(let k=0;k<2;k++)if(lo<y+COTAS[k]&&hi>y+COTAS[k])this.corte(k,y,e[12]-e[x]/2,e[14]-e[x+2]/2,e[12]+e[x]/2,e[14]+e[x+2]/2);
    }
  }
  geometria(){
    // Solo los paños con vidrio a las dos alturas: una ventana con antepecho no hace falta marcarla.
    const pos=[],uv=[],idx=[];
    for(let k=0;k<2;k++){
      const otro=new Map();
      for(const t of this.tramos[1-k]){if(!otro.has(t.clave))otro.set(t.clave,[]);otro.get(t.clave).push(t)}
      for(const t of this.tramos[k]){
        const m=(t.a+t.b)/2;
        if(!otro.get(t.clave)?.some(q=>Math.abs(q.n-t.n)<.12&&q.a-.15<m&&q.b+.15>m))continue;
        const j=pos.length/3,y=t.y+COTAS[k];
        for(const [s,h,v] of [[t.a,-1,0],[t.b,-1,0],[t.b,1,1],[t.a,1,1]]){
          pos.push(s*t.dx-t.n*t.dz,y+h*ALTO/2,s*t.dz+t.n*t.dx);uv.push(s/PASO,v);
        }
        idx.push(j,j+1,j+2,j,j+2,j+3);
      }
    }
    if(!idx.length)return null;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(idx);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
    return g;
  }
}
const hechos={};
function lienzo(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function material(clase){
  if(hechos[clase])return hechos[clase];
  const puerta=clase!=='banda',sello=clase==='sello',c=sello?lienzo(256,256):lienzo(512,64),g=c.getContext('2d');
  if(sello){
    g.fillStyle='#fff';g.beginPath();g.arc(128,128,124,0,7);g.fill();
    g.fillStyle='#00845a';g.beginPath();g.arc(128,128,112,0,7);g.fill();
    g.strokeStyle='#fff';g.fillStyle='#fff';g.lineWidth=13;g.lineCap='round';
    g.fillRect(122,62,12,132);
    for(const s of [-1,1]){g.beginPath();g.moveTo(128+s*28,128);g.lineTo(128+s*80,128);g.moveTo(128+s*58,104);g.lineTo(128+s*82,128);g.lineTo(128+s*58,152);g.stroke()}
  }else{
    g.fillStyle=puerta?'rgba(0,150,100,.5)':'rgba(255,255,255,.34)';g.fillRect(0,0,512,64);
    g.fillStyle=puerta?'rgba(255,255,255,.96)':'rgba(255,255,255,.95)';
    for(let i=0;i<8;i++){g.beginPath();g.roundRect(i*64+9,14,46,36,8);g.fill()}
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=T.RepeatWrapping;t.anisotropy=8;
  const m=new T.MeshBasicMaterial({map:t,color:sello||puerta?0xc9d0cd:0xb4bbbb,transparent:true,depthWrite:false,side:T.DoubleSide});
  m.name='señal de vidrio';m.userData={noCast:true,order:5};
  return hechos[clase]=m;
}
function monta(geo,clase){
  const q=new T.Mesh(geo,material(clase));
  q.name='señal de vidrio';q.renderOrder=5;q.matrixAutoUpdate=false;q.castShadow=q.receiveShadow=false;
  q.userData={estatica:false,stationPart:false,movil:true,noCast:true};
  return q;
}
// Vidrieras de una estación corriente: las que llegan al suelo llevan sus dos bandas.
export function senalar(grupos,y){
  const marcas=new Marcas();
  for(const g of grupos)g.traverse(o=>{
    if(!o.isMesh||!o.material?.transparent||!/vidrio|cristal|glass/i.test(o.material.name))return;
    if(o.isInstancedMesh)marcas.cajas(o,y);else marcas.malla(o.geometry,y);
  });
  return banda(marcas);
}
export function banda(marcas,puerta=false){const g=marcas.geometria();return g?monta(g,puerta?'puerta':'banda'):null}
// Adhesivo de «puerta automática» en el centro de la hoja, en las coordenadas de la hoja.
export function sello(caja){
  const x=(caja.min.x+caja.max.x)/2,z=(caja.min.z+caja.max.z)/2,g=new T.PlaneGeometry(.21,.21);
  if(caja.max.z-caja.min.z>caja.max.x-caja.min.x)g.rotateY(Math.PI/2);
  g.translate(x,1.235,z);g.computeBoundingBox();g.computeBoundingSphere();
  return monta(g,'sello');
}
