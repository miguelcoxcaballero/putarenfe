// Niveles de detalle, cuantización y texturas de los viajeros.
// node empaquetar.mjs <trabajo> <salida> <carpeta con node_modules: meshoptimizer y sharp>
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';

const [ruta,salida,mods,mods2]=process.argv.slice(2);
const req=createRequire(path.join(path.resolve(mods),'x.js')),req2=createRequire(path.join(path.resolve(mods2||mods),'x.js'));
const {MeshoptSimplifier:S,MeshoptEncoder:C}=await import(pathToFileURL(req.resolve('meshoptimizer')));
await S.ready;await C.ready;
const sharp=req2('sharp');
const bruto=JSON.parse(fs.readFileSync(path.join(ruta,'bruto.json')));
const de=(s,T)=>{const b=Buffer.from(s,'base64');return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};

// Atlas 4×4: 15 cuerpos y, en la última tesela, los objetos.
const LADO=2048,T=512,N=1024,TN=256;
const orden=[...bruto.cuerpos.map(c=>c.nombre)];
const casilla=n=>n==='atrezo'?15:orden.indexOf(n);

const trozos=[];let total=0;
const poner=buf=>{const o=total;trozos.push(buf);total+=buf.length;return o};
// Enteros de 16 bits: diferencia con el anterior, zigzag y planos de byte.
function planos(q,comp){
  const n=q.length/comp,s=Buffer.alloc(q.length*2);
  for(let c=0;c<comp;c++){
    let a=0;
    for(let i=0;i<n;i++){const v=q[i*comp+c],d=((v-a)<<16)>>16;a=v;const z=((d<<1)^(d>>15))&65535;s[c*n*2+i]=z&255;s[c*n*2+n+i]=z>>8}
  }
  return s;
}
function planos8(q,comp){
  const n=q.length/comp,s=Buffer.alloc(q.length);
  for(let c=0;c<comp;c++){let a=0;for(let i=0;i<n;i++){const v=q[i*comp+c];s[c*n+i]=(v-a)&255;a=v}}
  return s;
}
function indices(ix){
  let h=0;const q=new Uint16Array(ix.length);
  for(let i=0;i<ix.length;i++){const d=h-ix[i];q[i]=d;if(!d)h++}
  const s=Buffer.alloc(q.length*2);for(let i=0;i<q.length;i++){s[i]=q[i]&255;s[q.length+i]=q[i]>>8}
  return s;
}
const oct=(x,y,z)=>{const s=Math.abs(x)+Math.abs(y)+Math.abs(z);let a=x/s,b=y/s;if(z<0){const c=(1-Math.abs(b))*(a<0?-1:1);b=(1-Math.abs(a))*(b<0?-1:1);a=c}
  return [Math.round((a*.5+.5)*255),Math.round((b*.5+.5)*255)]};

function malla(m,ca,niveles){
  let pos=de(m.pos,Float32Array),nor=de(m.nor,Float32Array),uv=de(m.uv,Float32Array),hu=de(m.hueso,Uint8Array),pe=de(m.peso,Uint8Array),zo=de(m.zona,Uint8Array),tri=de(m.tri,Uint32Array);
  const n=m.n,lods=[tri];
  const at=new Float32Array(n*5);
  for(let i=0;i<n;i++){at[i*5]=nor[i*3];at[i*5+1]=nor[i*3+1];at[i*5+2]=nor[i*3+2];at[i*5+3]=uv[i*2];at[i*5+4]=uv[i*2+1]}
  for(const t of niveles){
    const [r,e]=S.simplifyWithAttributes(tri,pos,3,at,5,[.35,.35,.35,.05,.05],null,t*3,1,['Permissive','Prune']);
    let q=r;
    if(q.length>t*3*1.02){const [w]=S.simplifySloppy(tri,pos,3,null,t*3,1);q=w}
    lods.push(q);
    if(process.env.VER)console.log('   ',m.nombre,'→',q.length/3,'error',e.toFixed(4));
  }
  // Orden único de vértices para todos los niveles.
  const junto=new Uint32Array(lods.reduce((a,l)=>a+l.length,0));let o=0;const tramos=[];
  for(const l of lods){const [,]=[0];const c=l.slice();junto.set(c,o);tramos.push([o,c.length]);o+=c.length}
  const [mapa,unicos]=C.reorderMesh(tri.slice(),true,true);
  // `reorderMesh` devuelve el nuevo orden para LOD0; se aplica a todos.
  const nuevo=Uint32Array.from(junto,i=>mapa[i]);
  const sin=new Map();
  const V={p:new Float32Array(unicos*3),n:new Uint16Array(unicos*2),u:new Uint16Array(unicos*2),h:new Uint8Array(unicos*3),w:new Uint8Array(unicos*2),z:new Uint8Array(unicos)};
  const min=[1e9,1e9,1e9],max=[-1e9,-1e9,-1e9];
  for(let i=0;i<n;i++){const j=mapa[i];if(j===0xffffffff)continue;
    for(let k=0;k<3;k++){const x=pos[i*3+k];V.p[j*3+k]=x;min[k]=Math.min(min[k],x);max[k]=Math.max(max[k],x);V.h[j*3+k]=hu[i*3+k]}
    const w=oct(nor[i*3],nor[i*3+1],nor[i*3+2]);V.n[j*2]=w[0];V.n[j*2+1]=w[1];
    V.w[j*2]=pe[i*3];V.w[j*2+1]=pe[i*3+1];V.z[j]=zo[i];
    const cx=ca%4,cy=3-(ca>>2);
    V.u[j*2]=Math.round((cx+uv[i*2])/4*65535);V.u[j*2+1]=Math.round((cy+uv[i*2+1])/4*65535);
  }
  const q=new Uint16Array(unicos*3);
  for(let i=0;i<unicos;i++)for(let k=0;k<3;k++)q[i*3+k]=Math.round((V.p[i*3+k]-min[k])/(max[k]-min[k]||1)*4095);
  for(const [a,l] of tramos){const s=nuevo.slice(a,a+l);const r=C.reorderMesh?s:s;nuevo.set(r,a)}
  const r5=x=>+x.toFixed(5);
  return {n:unicos,min:min.map(r5),max:max.map(r5),lod:tramos,
    o:[poner(planos(q,3)),poner(planos8(Uint8Array.from(V.n),2)),poner(planos(V.u,2)),poner(planos8(V.h,3)),poner(planos8(V.w,2)),poner(planos8(V.z,1)),poner(indices(nuevo))]};
}
const cab={cuerpos:[],atrezo:[]};
for(const c of bruto.cuerpos){
  const ca=casilla(c.nombre);
  const a=malla(c,ca,[700]),b=malla({...c.lejos,nombre:c.nombre},ca,[]);
  cab.cuerpos.push({nombre:c.nombre,...a,lejos:b,juntas:c.juntas,fin:c.fin,espalda:c.espalda,busto:c.busto,flanco:c.flanco});
  console.log(c.nombre.padEnd(10),a.lod.map(l=>l[1]/3).join(' / '),'/',b.lod[0][1]/3,'·',a.n,'vértices');
}
for(const c of bruto.atrezo){
  const t=de(c.tri,Uint32Array).length/3;
  const a=malla(c,15,[Math.max(12,Math.round(t*.42)),Math.max(12,Math.round(t*.12))]);
  cab.atrezo.push({nombre:c.nombre,...a});
  console.log(c.nombre.padEnd(10),a.lod.map(l=>l[1]/3).join(' / '),'·',a.n,'vértices');
}
let cb=Buffer.from(JSON.stringify(cab));while(cb.length%4)cb=Buffer.concat([cb,Buffer.from(' ')]);
const l=Buffer.alloc(4);l.writeUInt32LE(cb.length);
const z=zlib.gzipSync(Buffer.concat([l,cb,...trozos]),{level:9});
fs.mkdirSync(salida,{recursive:true});
fs.writeFileSync(path.join(salida,'viajeros.bin'),z);
const comp=async(cual,lado,t)=>{
  const partes=[];
  for(const n of [...orden,'atrezo']){const c=casilla(n);partes.push({input:await sharp(path.join(ruta,`${n}-${cual}.png`)).resize(t,t,{kernel:'mitchell'}).toBuffer(),left:c%4*t,top:(c>>2)*t})}
  return sharp({create:{width:lado,height:lado,channels:3,background:{r:128,g:128,b:cual==='color'?128:255}}}).composite(partes).removeAlpha().png().toBuffer();
};
const color=await comp('color',LADO,T),rel=await comp('relieve',N,TN);
await sharp(color).webp({quality:Number(process.env.Q||80),effort:6,smartSubsample:true}).toFile(path.join(salida,'viajeros-color.webp'));
// El relieve lleva X en rojo, Y en verde y nada en azul: JPEG sin submuestreo.
const {data,info}=await sharp(rel).raw().toBuffer({resolveWithObject:true});
for(let i=0;i<data.length;i+=info.channels)data[i+2]=128;
await sharp(data,{raw:info}).jpeg({quality:Number(process.env.QN||84),chromaSubsampling:'4:4:4',mozjpeg:true}).toFile(path.join(salida,'viajeros-relieve.jpg'));
for(const f of ['viajeros.bin','viajeros-color.webp','viajeros-relieve.jpg'])console.log(f,(fs.statSync(path.join(salida,f)).size/1024).toFixed(0),'KB');
