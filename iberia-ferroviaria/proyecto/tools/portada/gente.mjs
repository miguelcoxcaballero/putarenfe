// Vuelca los viajeros del juego con cada gesto ya aplicado: node gente.mjs salida.bin
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const f0=globalThis.fetch;globalThis.fetch=async(u,o)=>String(u).startsWith('file:')?new Response(await readFile(fileURLToPath(u))):f0(u,o);
globalThis.location??={href:'file:///'};
const D=new URL('../../dist/complementos/personas/',import.meta.url),A=await import(new URL('animacion.js',D)),M=await import(new URL('malla.js',D)),R=await import(new URL('reparto.js',D));
const cab=await M.cargarModelos(),V=new R.Vestuario(cab,'2026-03-16',1);
const CUERPOS=['joven','ejecutivo','abrigo','cazadora','camisero','plumas','falda','gabardina','jubilado','madre'],G={andar:32,andarMaleta:32,esperar:8,movil:8,panel:8,hablar:12,escuchar:12};
const rot=(q,v)=>{const [x,y,z,w]=q,a=[y*v[2]-z*v[1]+w*v[0],z*v[0]-x*v[2]+w*v[1],x*v[1]-y*v[0]+w*v[2]];return [v[0]+2*(y*a[2]-z*a[1]),v[1]+2*(z*a[0]-x*a[2]),v[2]+2*(x*a[1]-y*a[0])]};
const sal=[];let en=0;const idx={cuerpos:[],colores:{}};const mete=a=>{const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength);sal.push(b);const o=en;en+=b.length;const r=-en&3;if(r){sal.push(Buffer.alloc(r));en+=r}return o};
let azar=7;const r=()=>(azar=(azar*16807)%2147483647)/2147483647;
const mover=(at,huesos,k)=>{const P=at.position.array,H=at.hueso.array,W=at.peso.array,n=P.length/3,o=new Float32Array(n*3);
  for(let i=0;i<n;i++){const v=[P[i*3],P[i*3+1],P[i*3+2]];for(let j=0;j<3;j++){const w=W[i*4+j]/255;if(!w)continue;const [q,x,e]=huesos[H[i*4+j]],u=rot(q,v.map(a=>a*e));for(let c=0;c<3;c++)o[i*3+c]+=(u[c]+x[c])*w}}return o};
for(const nombre of CUERPOS){
  const c=cab.cuerpos.find(c=>c.nombre===nombre);if(!c)continue;
  const m=c.niveles[0],med=Object.assign(A.medir(c.juntas,c.fin),{espalda:c.espalda,busto:c.busto,flanco:c.flanco});
  const q={nombre,alto:med.alto,n:m.at.position.count,gestos:{}};
  // Sin las correas de mochila y bandolera (zonas 8 y 9).
  const z=m.at.hueso.array,ix=[];for(let i=0;i<m.ix.length;i+=3)if(z[m.ix[i]*4+3]<8)ix.push(m.ix[i],m.ix[i+1],m.ix[i+2]);
  q.ix=mete(new Uint32Array(ix));q.ni=ix.length;q.zona=mete(Uint8Array.from({length:q.n},(_,i)=>z[i*4+3]));
  const mal=cab.atrezo.find(a=>a.nombre==='maleta')?.niveles?.[0];if(mal){q.mn=mal.at.position.count;q.mix=mete(new Uint32Array(mal.ix));q.mni=mal.ix.length}
  for(const [g,n] of Object.entries(G)){const G0=A.GESTO[g],fr=[];
    for(let f=0;f<n;f++){const p=A.posturaDe(med,g,f/n),h=[];
      for(let i=0;i<A.NH;i++){if(i<A.CUERPO){const a=p.G[i],b=rot(a,med.J[i]);h.push([a,p.P[i].map((x,k)=>x-b[k]),1])}else{const b=p.ob[A.HUESOS[i]];h.push([b[1],b[0],b[2]])}}
      const e={p:mete(mover(m.at,h))};if(mal&&g==='andarMaleta')e.m=mete(mover(mal.at,h));fr.push(e)}
    q.gestos[g]={n,seg:G0.seg,S:G0.S*(med.kp||1),fr}}
  q.ropa=Array.from({length:8},()=>{const p=V.persona(r,{cuerpo:nombre});return [p.piel,p.pelo,p.abrigo,p.camisa,p.pantalon,p.zapato,p.acento]});idx.cuerpos.push(q)}
const j=Buffer.from(JSON.stringify(idx)),L=Buffer.alloc(4);L.writeUInt32LE(j.length);const pad=Buffer.alloc(-(4+j.length)&3);await writeFile(process.argv[2],Buffer.concat([L,j,pad,...sal]));console.log(idx.cuerpos.map(c=>[c.nombre,c.n,c.alto.toFixed(2),c.mn]).join(' | '),(en/1e6).toFixed(1),'MB',cab.atrezo.map(a=>a.nombre).join(','));
