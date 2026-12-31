// Lectura de los ficheros del taller: TFE1 (mallas de estaciones y de objetos) y TFS1
// (sondas). Las posiciones se pasan a metros al abrir; normales, color y mapa de luz se
// quedan como vienen, sobre la memoria del fichero.
import * as T from '../../estaciones/vendor/three.js';

export async function descomprime(respuesta){
  const buf=await respuesta.arrayBuffer(),b=new Uint8Array(buf,0,Math.min(4,buf.byteLength));
  // Algún servidor ya entrega el .bin descomprimido (Content-Encoding: gzip).
  if(b[0]!==0x1f||b[1]!==0x8b)return buf;
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
export function abre(buf,firma){
  const v=new DataView(buf),s=String.fromCharCode(v.getUint8(0),v.getUint8(1),v.getUint8(2),v.getUint8(3));
  if(s!==firma)throw Error('Fichero '+firma+' no reconocido: '+s);
  const n=v.getUint32(4,true),cab=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,8,n)));
  return {cab,buf,base:(8+n+3)&~3};
}
export async function trae(url,firma,signal){
  const r=await fetch(url,{signal});
  if(!r.ok)throw Error('No está '+url+' ('+r.status+')');
  return abre(await descomprime(r),firma);
}
const vista=(f,Tipo,en,n)=>{
  const o=f.base+en;
  return o%Tipo.BYTES_PER_ELEMENT?new Tipo(f.buf.slice(o,o+n*Tipo.BYTES_PER_ELEMENT)):new Tipo(f.buf,o,n);
};

// Una malla del fichero → geometría de Three, en metros.
export function geometria(f,m){
  const g=new T.BufferGeometry(),n=m.vertices;
  g.setAttribute('position',new T.BufferAttribute(posiciones(f,m),3));
  if(m.nor)g.setAttribute('normal',new T.BufferAttribute(vista(f,Int8Array,m.nor.en,n*4),4,true));
  if(m.uv0){
    const q=vista(f,Uint16Array,m.uv0.en,n*2),u=new Float32Array(n*2),{escala:[a,b],origen:[c,d]}=m.uv0;
    for(let i=0;i<n;i++){u[i*2]=q[i*2]*a+c;u[i*2+1]=q[i*2+1]*b+d}
    g.setAttribute('uv',new T.BufferAttribute(u,2));
  }
  if(m.uv1&&(m.lamina??-1)>=0)g.setAttribute('uv1',new T.BufferAttribute(vista(f,Uint16Array,m.uv1.en,n*2),2,true));
  if(m.col)g.setAttribute('color',new T.BufferAttribute(vista(f,Uint8Array,m.col.en,n*4),4,true));
  g.setIndex(new T.BufferAttribute(vista(f,m.idx.tipo==='u32'?Uint32Array:Uint16Array,m.idx.en,m.indices),1));
  g.computeBoundingBox();g.computeBoundingSphere();
  if(!m.nor)g.computeVertexNormals();
  return g;
}
// Matrices 3×4 por filas (como las da Blender/numpy) o 4×4 por columnas.
export function copias(f,m){
  const n=m.copias.n,a=vista(f,Float32Array,m.copias.en,n*12),r=[];
  for(let i=0;i<n;i++){
    const o=i*12;
    r.push(new T.Matrix4().set(a[o],a[o+1],a[o+2],a[o+3],a[o+4],a[o+5],a[o+6],a[o+7],a[o+8],a[o+9],a[o+10],a[o+11],0,0,0,1));
  }
  return r;
}
export const reales=(f,en,n)=>vista(f,Float32Array,en,n);
export const octetos=(f,en,n)=>vista(f,Uint8Array,en,n);
// Vértices en metros de una malla (para medir obstáculos y muestras).
export function posiciones(f,m){
  const p=vista(f,Int16Array,m.pos.en,m.vertices*4),r=new Float32Array(m.vertices*3),{escala:s,origen:o}=m.pos;
  for(let i=0;i<m.vertices;i++)for(let k=0;k<3;k++)r[i*3+k]=p[i*4+k]*s[k]+o[k];
  return r;
}
