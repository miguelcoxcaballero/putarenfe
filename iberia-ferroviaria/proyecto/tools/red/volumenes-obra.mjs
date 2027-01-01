// Los volúmenes del vuelo se obtienen de las mismas instancias y superficies
// de la fase de la visita. Evita construir grúas y estructuras en el navegador.
import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {Batch,shapeGeometry} from '../../dist/estaciones/geometry.js';
import {Matrix4} from '../../dist/estaciones/vendor/three.js';
import {tieneObra,cargarObra,planoDeFase} from '../../dist/estaciones/obras.js';
import {colocarPiezas} from '../../dist/estaciones/piezas.js';
import {normalise} from '../../dist/estaciones/layout.js';
import {streetLevel} from '../../dist/estaciones/subsuelo.js';

const root=fileURLToPath(new URL('../../dist/',import.meta.url));
const dir=root+'estaciones/',out=root+'red/atlas/volumenes/obras/';
const read=f=>JSON.parse(fs.readFileSync(f));
const digest=x=>createHash('sha256').update(x).digest('hex').slice(0,16);
const srgb=l=>Math.round(255*Math.max(0,Math.min(1,1.055*Math.pow(l,1/2.4)-.055)));
const unit=new Map(),paint={id:1};
// Sólo se exporta el color de vértice. No se crean texturas de traviesas,
// carteles o pavimento táctil para una vista a cientos de metros.
export const look={detailed:false,software:true,mat:()=>paint,sign:()=>({material:paint}),
  materials:{has:()=>true,get:()=>paint}};

function bake(layout){
  const scene=new Batch(look),surface=streetLevel(layout);
  for(const level of layout.levels){
    scene.at(0,level.y,0,0,()=>colocarPiezas(scene,scene,layout,level));
  }
  return volume([scene],surface-.05,layout.id,5100);
}
export function volume(batches,surface,id,limit){
  const faces=[];
  function append(pos,indices,col,solid){
    for(let i=0;i<(indices?.length??pos.length/3);i+=3){
      const a=(indices?indices[i]:i)*3,b=(indices?indices[i+1]:i+1)*3,c=(indices?indices[i+2]:i+2)*3;
      const top=Math.max(pos[a+1],pos[b+1],pos[c+1]);
      if(top<surface)continue;
      const x=pos[b]-pos[a],y=pos[b+1]-pos[a+1],z=pos[b+2]-pos[a+2];
      const u=pos[c]-pos[a],v=pos[c+1]-pos[a+1],w=pos[c+2]-pos[a+2];
      const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
      const area=Math.hypot(nx,ny,nz);
      if(area<.125||solid&&ny<-.98*area)continue;
      const k=.74+.25*Math.abs(ny)/area+.18*(nx*.83-nz*.55)/area;
      const [r,g,q]=[0,1,2].map(j=>srgb(col[(solid?0:a)+j]*k+.019));
      const values=[(r>>3)<<11|(g>>2)<<5|(q>>3)];
      for(const j of [a,b,c])values.push(Math.round(pos[j]*20),Math.round(pos[j+1]*20),Math.round(pos[j+2]*20));
      if(!values.every(Number.isFinite)||values.slice(1).some(v=>Math.abs(v)>32767))throw Error('Pieza inválida en '+id);
      faces.push({importance:area*(1+Math.min(9,Math.max(0,top-surface)/4)),values});
    }
  }
  const matrix=new Matrix4();
  for(const scene of batches)for(const {data,shape} of scene.instances.values()){
    const name=shape==='ball'||shape==='oval'||shape==='lowball'?'leaf':shape;
    if(!unit.has(name))unit.set(name,shapeGeometry(name));
    const g=unit.get(name);
    for(let i=0;i<data.length;i+=19){
      const pos=g.attributes.position.clone().applyMatrix4(matrix.fromArray(data,i));
      append(pos.array,g.index?.array,data.slice(i+16,i+19),true);
    }
  }
  for(const scene of batches)for(const s of scene.surfaces.values())append(s.position,s.indices,s.color,false);
  faces.sort((a,b)=>b.importance-a.importance);
  const count=Math.min(faces.length,limit);
  if(!count)return;
  const raw=Buffer.alloc(8+20*count);raw.write('IFV1');raw.writeUInt32LE(count,4);
  for(let i=0;i<count;i++)for(let k=0;k<10;k++)raw.writeUInt16LE(faces[i].values[k]&65535,8+i*20+k*2);
  return {blob:gzipSync(raw,{level:9}),count};
}
export async function works(){
  fs.mkdirSync(out,{recursive:true});
  const filename=out+'indice.json',prev=fs.existsSync(filename)?read(filename):{},result={};
  const source=digest([fileURLToPath(import.meta.url),...['piezas','geometry','subsuelo','layout','obras'].map(f=>dir+f+'.js')].map(f=>digest(fs.readFileSync(f))).join(''));
  for(const name of fs.readdirSync(dir+'planos').sort()){
    const id=name.replace(/\.json$/,'');
    if(!tieneObra(id))continue;
    const raw=read(dir+'planos/'+name),obra=await cargarObra(id);
    for(const fase of Object.keys(obra.fases)){
      const key=id+'-'+fase,prior=prev[key],file=out+key+'.bin',plan=planoDeFase(raw,obra,fase);
      if(!plan.piezas?.length)continue;
      const fuente=digest(source+JSON.stringify(plan));
      if(prior?.fuente===fuente&&fs.existsSync(file)&&digest(fs.readFileSync(file))===prior.revision){
        result[key]=prior;continue;
      }
      const mesh=bake(normalise(plan));if(!mesh)continue;
      const {blob,count}=mesh;
      fs.writeFileSync(file,blob);
      result[key]={fuente,cara:count,bytes:blob.length,revision:digest(blob)};
      console.log(key,count,blob.length,'B');
    }
  }
  const text=JSON.stringify(result,null,2)+'\n';
  if(!fs.existsSync(filename)||fs.readFileSync(filename,'utf8')!==text)fs.writeFileSync(filename,text);
  for(const g of unit.values())g.dispose();
  unit.clear();
}
