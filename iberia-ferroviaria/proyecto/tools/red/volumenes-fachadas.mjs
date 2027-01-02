// Fachadas construidas a partir de las plantas del visor. Las partes en TFE1
// ya llegan de volumenes.mjs y se excluyen por planta, como en la visita.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {Batch} from '../../dist/estaciones/geometry.js';
import {buildEnvelope} from '../../dist/estaciones/architecture.js';
import {tieneObra,cargarObra,planoDeFase} from '../../dist/estaciones/obras.js';
import {normalise} from '../../dist/estaciones/layout.js';
import {planoParodia} from '../../dist/estaciones/parodia.js';
import {surfacePlan} from '../../dist/estaciones/subsuelo.js';
import {streetEntrance} from '../../dist/estaciones/urban.js';
import {platformsAndTracks} from '../../dist/estaciones/infrastructure.js';
import {abre} from '../../dist/complementos/estaciones3d/lector.js';
import {capasDe} from '../../dist/complementos/estaciones3d/capas.js';
import * as extra from '../../dist/complementos/estaciones/index.js';
import {look,volume} from './volumenes-obra.mjs';

const root=fileURLToPath(new URL('../../dist/',import.meta.url));
const out=root+'red/atlas/volumenes/fachadas/',dir=root+'estaciones/',built=root+'complementos/estaciones3d/modelos/';
const read=p=>JSON.parse(fs.readFileSync(p));
const digest=x=>createHash('sha256').update(x).digest('hex').slice(0,16);
const codes=read(built+'indice.json').estaciones;
function parts(id){
  if(!codes[id])return null;
  const raw=fs.readFileSync(built+id+'/geo.bin');
  const data=raw[0]===31?gunzipSync(raw):raw;
  const {cab}=abre(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'TFE1');
  return {cab,info:read(built+id+'/ficha.json')};
}
function compose(plan,model){
  const layout=normalise(planoParodia(plan)),{street:floor,portals}=surfacePlan(layout),batches=[];
  // En las estaciones subterráneas sólo sobresalen las bocas y ascensores.
  // Para los apeaderos al aire libre se toman las luminarias y las señales.
  const facilities=new Batch(look);
  for(const p of portals)streetEntrance(facilities,p,layout);
  const openAir=!layout.halls.length&&!layout.roofs.length&&!model;
  if(openAir)for(const level of layout.levels){
    if(level.y>=floor-.3)platformsAndTracks(facilities,layout,level);
  }
  batches.push(facilities);
  const flags=model&&capasDe(model.cab,model.info,layout.levels);
  for(const level of layout.levels){
    const flagsHere=flags?.get(level.id);
    const pack={base:flagsHere?.has('base'),cover:flagsHere?.has('cover')};
    if(pack.base&&pack.cover)continue;
    const base=new Batch(look),cover=new Batch(look);
    base.estilo=cover.estilo=layout.style;
    buildEnvelope(base,cover,layout,level,{minute:720},extra,pack);
    if(!pack.base)batches.push(base);
    if(!pack.cover)batches.push(cover);
  }
  return volume(batches,openAir?floor+1.29:floor+.19,layout.id,5300);
}
function signature(){
  const modules=root+'complementos/estaciones/';
  const files=[fileURLToPath(import.meta.url),fileURLToPath(new URL('./volumenes-obra.mjs',import.meta.url)),
    ...['layout','parodia','subsuelo','architecture','structure','geometry','historic','canopies',
        'murcia','murcia-nueva','infrastructure','urban','obras'].map(name=>dir+name+'.js'),
    ...fs.readdirSync(dir).filter(f=>/^(fachadas|cubiertas|piezas-proyecto|curva).*\.js$/.test(f)).sort().map(f=>dir+f),
    root+'complementos/estaciones3d/capas.js',
    ...fs.readdirSync(modules,{recursive:true}).sort().filter(f=>f.endsWith('.js')).map(f=>path.join(modules,f))];
  return digest(files.map(f=>digest(fs.readFileSync(f))).join('.'));
}
export async function exteriors(){
  fs.mkdirSync(out,{recursive:true});
  const filename=out+'indice.json',prev=fs.existsSync(filename)?read(filename):{},result={};
  const source=signature();
  for(const summary of read(dir+'planos/index.json')){
    const id=summary.id,raw={...summary,...read(dir+'planos/'+(summary.file||id+'.json'))};
    const variants=[[id,raw]];
    if(tieneObra(id)){
      const obra=await cargarObra(id);
      for(const [fase,f] of Object.entries(obra.fases)){
        if(f.plano)variants.push([id+'-'+fase,planoDeFase(raw,obra,fase)]);
      }
    }
    let model;
    for(const [key,plan] of variants){
      const code=plan.modelo3d||id;
      const hash=source+(codes[code]?.sha256||'')+(codes[code]?digest(fs.readFileSync(built+code+'/ficha.json')):'');
      const fuente=digest(hash+JSON.stringify(plan)),prior=prev[key],file=out+key+'.bin';
      if(prior?.fuente===fuente&&(!prior.cara||fs.existsSync(file)&&digest(fs.readFileSync(file))===prior.revision)){
        result[key]=prior;continue;
      }
      if(model?.id!==code)model={id:code,parts:parts(code)};
      const mesh=compose(plan,model.parts);
      if(!mesh){result[key]={fuente,cara:0,bytes:0};continue}
      const {blob,count}=mesh;
      fs.writeFileSync(file,blob);
      result[key]={fuente,cara:count,bytes:blob.length,revision:digest(blob)};
      console.log('Fachada',key,count,blob.length,'B');
    }
  }
  const text=JSON.stringify(result,null,2)+'\n';
  if(!fs.existsSync(filename)||fs.readFileSync(filename,'utf8')!==text)fs.writeFileSync(filename,text);
}
