// Instala el lote entero sólo después de validar la procedencia de todas sus
// tomas. Dejamos la ficha completa de Blender con las herramientas de edición,
// fuera de los datos que descarga el juego al arrancar.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {MODELS,productName} from '../../dist/red/material.js';
import {familyOf} from '../../dist/estaciones/liveries.js';
import {camaras} from '../../dist/estaciones/taller-vistas.js';
import {livery2027} from './libreas.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const dir=fileURLToPath(new URL('./',import.meta.url));
const catalogue=root+'dist/fototeca/manifest.json';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const digest=b=>createHash('sha256').update(b).digest('hex');
const epochs=[['antigua',''],['nueva','2027']];
const models=read(root+'dist/complementos/trenes/modelos/indice.json');
export const engine='Blender Cycles';
export const sources=dir+'taller.json';
const plan=read(dir+'plan.json');
const byId=new Map(plan.map(row=>[row.id,row]));
const expected=new Map();
for(const m of MODELS){
  const key=m.id==='s106v'?'106v':m.photo;
  expected.set(key,{id:'train-photos/'+key,m});
}
assert.equal(expected.size,MODELS.length);
for(const [key,model] of [['bcbb','s103'],['dorfler','s120']]){
  expected.set(key,{id:'rescate/tren-'+key,m:MODELS.find(m=>m.id===model),offer:true});
}
export const plates=new Set([...expected.values()].map(({id})=>id));
const known=new Map();
function source(record,relative){
  assert.equal(record.ruta,relative);
  if(!known.has(relative))known.set(relative,digest(fs.readFileSync(root+relative)));
  assert.equal(record.sha256,known.get(relative),'Fuente modificada en '+relative);
}
function cameras(item,offer){
  const p=item.camara;
  assert.equal(p.focal,54);
  assert(p.posicion.length===3&&p.posicion.every(Number.isFinite));
  assert(Number.isFinite(p.desplazamiento)&&Number.isFinite(p.giro));
  assert(p.encuadre.length===4&&p.encuadre.every(Number.isFinite));
  if(!offer){
    const ref=camaras[item.foto];
    assert(ref,'Cámara del visor para '+item.foto);
    const values=[...p.posicion,p.giro,p.desplazamiento];
    for(let i=0;i<5;i++)assert(Math.abs(ref[i]-values[i])<.0002,'Cámara del taller distinta en '+item.foto);
  }
}
export async function inspect(records,folder=null,partial=false){
  const items=new Map(),outputs=new Map(),unique=new Set();
  for(const item of records){
    const {id,foto,epoca,serie,archivo}=item;
    const target=expected.get(foto);
    assert(target,'Toma desconocida '+foto);
    const {m,offer}=target;
    const planRow=byId.get(target.id);
    assert(planRow,'Falta en el inventario '+target.id);
    const epoch=epochs.find(([name])=>name===epoca);
    assert(epoch,epoca);
    const key=epoch[1];
    assert.equal(id,m.id,archivo);
    assert.equal(archivo,foto+'-'+epoca+'.webp');
    const master=Object.keys(models).find(k=>k===id||models[k].alias.includes(id));
    assert.equal(serie,master,archivo);
    const family=familyOf(productName(m,key?'2027-01-01':'2026-12-31'),m.id);
    assert.equal(family,livery2027.get(planRow.id),archivo);
    const paint=(!key&&family==='intercity'?'alvia':family)+'-'+epoca;
    assert.equal(item.librea,paint,archivo);
    const base='dist/complementos/trenes/modelos/'+serie+'/';
    source(item.ficha,base+'ficha.json');
    source(item.malla,base+'cerca.malla');
    source(item.textura,base+'libreas/'+paint+'.webp');
    source(item.nave,'dist/estaciones/taller.js');
    const spec=read(root+base+'ficha.json');
    Object.assign(spec,spec.variantes?.[id]);
    assert.deepEqual(item.vehiculos,spec.formacion.map(c=>c.vehiculo),archivo);
    assert.equal(item.anchoVia,id==='s106v'?1668:spec.ancho_via,archivo);
    assert.match(item.motor,/Blender .*Cycles/);
    assert(item.muestras>0);
    cameras(item,offer);
    const url=planRow['url'+key];
    assert(!outputs.has(url),'Toma repetida '+url);
    const bytes=fs.readFileSync(folder?path.join(folder,archivo):root+'dist/'+url);
    assert.equal(item.bytes,bytes.length,archivo);
    assert.equal(item.sha256,digest(bytes),archivo);
    assert(!unique.has(item.sha256),'Fotos idénticas '+archivo);unique.add(item.sha256);
    const {width,height,format,hasAlpha}=await sharp(bytes).metadata();
    assert.equal(format,'webp');
    assert(!hasAlpha);
    assert.deepEqual([width,height],item.resolucion);
    assert.deepEqual([width,height],[1536,1024]);
    const row=items.get(planRow.id)||{id:planRow.id,original:planRow.original,sourceSha256:planRow.sourceSha256,
      livery2027:family,modelo3d:id,tool:engine};
    const values={url,width,height,bytes:item.bytes,sha256:item.sha256,render:item.archivo,quality:item.calidadWebP};
    for(const [field,value] of Object.entries(values))row[field+key]=value;
    items.set(row.id,row);outputs.set(url,bytes);
  }
  if(!partial){
    assert.equal(records.length,expected.size*2,'Faltan tomas');
    assert.deepEqual(new Set(items.keys()),plates);
    for(const [key] of expected){
      const [a,b]=epochs.map(([epoch])=>records.find(row=>row.foto===key&&row.epoca===epoch));
      assert.deepEqual(a.camara,b.camara,'El encuadre ha cambiado en '+key);
    }
  }
  return {items,outputs};
}
function write(file,bytes){
  fs.mkdirSync(path.dirname(file),{recursive:true});
  const tmp=file+'.writing-'+process.pid;
  fs.writeFileSync(tmp,bytes);fs.renameSync(tmp,file);
}

// Las tarjetas del parque y de segunda mano no necesitan decodificar una
// fotografía de 1,6 millones de píxeles por tren. El pequeño fondo de la
// ficha se incluye en el inventario para que aparezca en el primer cuadro.
export function miniUrl(url){return url.replace(/^fototeca\//,'fototeca/fichas/')}
export async function thumbnail(url,original){
  const width=648,height=432;
  const reduce=(w,h,quality)=>sharp(original).resize(w,h).webp({quality,effort:5}).toBuffer();
  const data=await reduce(width,height,84);
  const sample=await reduce(36,24,46);
  return {data,mini:{url:miniUrl(url),width,height,bytes:data.length,sha256:digest(data),sample:sample.toString('base64')}};
}
async function install(folder,partial){
  const {imagenes,equivalencias}=read(path.join(folder,'catalogo.json'));
  const {items,outputs}=await inspect(imagenes,folder,partial);
  if(partial)return console.log(outputs.size,'tomas verificadas. No se ha modificado la web.');
  const old=read(catalogue);
  const all=plan.map(f=>items.get(f.id)||old.items.find(i=>i.id===f.id));
  const thumbnails=new Map();
  for(const item of items.values())for(const [,key] of epochs){
    const url=item['url'+key],{mini,data}=await thumbnail(url,outputs.get(url));
    thumbnails.set(mini.url,data);item['mini'+key]=mini;
  }
  const miniBytes=[...thumbnails.values()].reduce((total,bytes)=>total+bytes.length,0);
  const next={schema:2,tool:'image_gen.imagegen + '+engine,expected:plan.length,expected2027:livery2027.size,complete:true,
    thumbnails:thumbnails.size,bytes:all.reduce((total,row)=>total+row.bytes+(row.bytes2027||0),miniBytes),items:all};
  const hashes=all.flatMap(row=>[row.sha256,row.sha2562027]).filter(Boolean);
  assert.equal(new Set(hashes).size,next.expected+next.expected2027);
  for(const group of [outputs,thumbnails])for(const [url,bytes] of group)write(root+'dist/'+url,bytes);
  const json=data=>JSON.stringify(data,null,2)+'\n';
  write(sources,json({schema:1,equivalencias,imagenes:[...imagenes].sort((a,b)=>a.archivo.localeCompare(b.archivo,'es'))}));
  write(catalogue,json(next));
  console.log(outputs.size,'renders en la fototeca.',next.bytes,'bytes en total.');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  assert(process.argv[2],'Uso: node tools/fototeca/taller.mjs carpeta-de-renders [--verificar]');
  await install(process.argv[2],process.argv.includes('--verificar'));
}
