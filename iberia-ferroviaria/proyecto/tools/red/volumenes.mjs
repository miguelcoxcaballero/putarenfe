// Desde proyecto: node tools/red/volumenes.mjs [60000 ...]
// Fachadas y cubiertas lejanas. Las caras vienen del mismo TFE1 que se abre
// al entrar, con sus materiales y todas las matrices de instancia aplicadas.
// No se proyectan capturas ni se trasladan las plantas del subsuelo a la calle.
import fs from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {abre,geometria,copias} from '../../dist/complementos/estaciones3d/lector.js';
import {normalise} from '../../dist/estaciones/layout.js';
import {streetLevel} from '../../dist/estaciones/subsuelo.js';

const root=fileURLToPath(new URL('../../dist/',import.meta.url));
const src=root+'complementos/estaciones3d/',out=root+'red/atlas/volumenes/';
const read=f=>JSON.parse(fs.readFileSync(f));
const models=read(src+'modelos/indice.json').estaciones,common=read(src+'materiales.json');
const update=process.argv.includes('--actualizar');
const filter=process.argv.slice(2).filter(s=>s!=='--actualizar');
fs.mkdirSync(out,{recursive:true});
const index=(update||filter.length)&&fs.existsSync(out+'indice.json')?read(out+'indice.json'):{};
const clamp=(x,l,h)=>Math.max(l,Math.min(x,h));
const srgb=l=>Math.round(255*clamp(1.055*Math.pow(l,1/2.4)-.055,0,1));
function bake(id){
  const dir=src+'modelos/'+id+'/',bin=fs.readFileSync(dir+'geo.bin');
  const data=bin[0]===31?gunzipSync(bin):bin;
  const f=abre(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'TFE1');
  const layout=normalise(read(root+'estaciones/planos/'+id+'.json'));
  const floor=streetLevel(layout);
  const materials={...common,...f.cab.materiales,...read(dir+'ficha.json').materiales};
  const faces=[];
  for(const m of f.cab.mallas){
    if(m.parte==='rails'||m.parte==='services'||m.movil>=0||/letrero|tipografia|indicador-via|pantalla/i.test(m.material))continue;
    const g=geometria(f,m),ix=g.index.array;
    const rec=materials[m.material]||{},base=materials[rec.base]||{};
    const glass=(rec.clase||base.clase)==='vidrio'||/vidrio|cristal/.test(m.material);
    const color=glass?[.22,.345,.39]:rec.media||rec.color||base.media||base.color||[.49,.47,.42];
    // El albedo de cinc y aluminio incluye reflexión especular. Al reducir
    // la malla, una chapa blanca sin el cielo resultaría casi emisiva.
    const metal=clamp(rec.metal??base.metal??0,0,1);
    const paint=Array.from(color,(v,i)=>Math.max(0,v*(m.tinte?.[i]??1)/(1+metal*[4.6,3.8,2.9][i])));
    for(const matrix of m.copias?copias(f,m):[null]){
      const pos=matrix?g.attributes.position.clone().applyMatrix4(matrix).array:g.attributes.position.array;
      for(let j=0;j<ix.length;j+=3){
        const a=ix[j]*3,b=ix[j+1]*3,c=ix[j+2]*3;
        const top=Math.max(pos[a+1],pos[b+1],pos[c+1]);
        if(top<floor+.4)continue;
        const x=pos[b]-pos[a],y=pos[b+1]-pos[a+1],z=pos[b+2]-pos[a+2];
        const u=pos[c]-pos[a],v=pos[c+1]-pos[a+1],w=pos[c+2]-pos[a+2];
        const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
        const area=.5*Math.hypot(nx,ny,nz);
        if(area<.24||ny< -1.96*area&&!m.doble)continue;
        const height=clamp((top-floor)/25,0,1);
        const importance=area*(.45+height)*(m.parte==='cover'?2.8:1);
        if(importance<.39)continue;
        const k=.74+.25*Math.abs(ny)/(area*2)+.18*(nx*.83-nz*.55)/(area*2);
        const [r,g,b1]=paint.map(q=>srgb(q*k+.028));
        const values=[(r>>3)<<11|(g>>2)<<5|(b1>>3)];
        for(const i of [a,b,c])values.push(Math.round(pos[i]*20),Math.round(pos[i+1]*20),Math.round(pos[i+2]*20));
        if(!values.every(Number.isFinite)||values.slice(1).some(v=>Math.abs(v)>32767))throw Error('Vértice fuera del volumen de '+id);
        // Conservar el acabado de los paños de cubierta al llegar a la
        // marquesina. La superficie ya está dividida en módulos en TFE1.
        const chapa=m.material==='chapa-marquesina'&&ny>area*1.98&&area>1;
        faces.push({importance,values,chapa});
      }
    }
    g.dispose();
  }
  faces.sort((a,b)=>b.importance-a.importance);
  const total=faces.length,count=Math.min(total,18500);
  // Un único contador permite compartir el decodificador IFV1 entre
  // edificios. Se conserva la misma selección de caras y coordenadas.
  faces.length=count;
  const laminas=faces.reduce((n,f)=>n+Number(f.chapa),0);
  if(laminas)faces.sort((a,b)=>a.chapa-b.chapa);
  const raw=Buffer.alloc(8+20*count);raw.write('IFV1');raw.writeUInt32LE(count,4);
  for(let i=0;i<count;i++)for(let k=0;k<10;k++)raw.writeUInt16LE(faces[i].values[k]&65535,8+i*20+k*2);
  const tile=gzipSync(raw,{level:9});
  index[id]={fuente:models[id].sha256,cara:count,bytes:tile.length,revision:createHash('sha256').update(tile).digest('hex').slice(0,12)};
  if(laminas)index[id].laminas=laminas;
  fs.writeFileSync(out+id+'.bin',tile);
  console.log(id,total,'→',count,tile.length,'B');
}
const fingerprint=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0,12);
for(const id of filter.length?filter:Object.keys(models).sort()){
  if(!Object.hasOwn(models,id))throw Error('No hay malla de estación para '+id);
  const tile=out+id+'.bin',row=index[id];
  const source=[fileURLToPath(import.meta.url),src+'materiales.json',src+'modelos/'+id+'/ficha.json',root+'estaciones/planos/'+id+'.json'].map(fingerprint).join('.');
  if(update&&row?.fuente===models[id].sha256&&row.receta===source&&fs.existsSync(tile)&&row.revision===fingerprint(tile))continue;
  bake(id);
  index[id].receta=source;
}
for(const id of Object.keys(index))if(!models[id])delete index[id];
const file=out+'indice.json',text=JSON.stringify(index,null,2)+'\n';
if(!fs.existsSync(file)||fs.readFileSync(file,'utf8')!==text)fs.writeFileSync(file,text);

if(!filter.length){
  await (await import('./volumenes-fachadas.mjs')).exteriors();
  await (await import('./volumenes-obra.mjs')).works();
}
