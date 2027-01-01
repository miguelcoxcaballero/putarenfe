// Derive the new catalogue from the actual previous in-game keys, not filenames alone.
import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {PORTRAITS} from '../../dist/assets/portraits.js';
import {TRAIN_PHOTOS} from '../../dist/assets/train-photos.js';
import {CHARACTERS} from '../../dist/story.js';
import {livery2027} from './libreas.mjs';
import {MODELS} from '../../dist/red/material.js';
import assert from 'node:assert/strict';

const base=fileURLToPath(new URL('../../dist/',import.meta.url));
const sha=b=>createHash('sha256').update(b).digest('hex');
const plan=[];
async function entry(id,original,img,name) {
  const {width,height}=await sharp(img).metadata();
  const record={id,original,url:'fototeca/'+id+'.webp',name,width,height,sourceSha256:sha(img)};
  if(livery2027.has(id))Object.assign(record,{livery2027:livery2027.get(id),url2027:'fototeca/2027/'+id+'.webp'});
  plan.push(record);
}
for (const [person,poses] of Object.entries(PORTRAITS)){
  for(const [mood,uri] of Object.entries(poses)) {
    await entry('portraits/'+person+'/'+mood,'assets/portraits.js#'+person+'/'+mood,Buffer.from(uri.split(',')[1],'base64'),CHARACTERS[person].name+' · '+mood);
  }
}
const desc={};
for(const file of ['PROMPT-FOTOS.md','PROMPT-AVERIAS-IMAGENES.md']){
  const content=readFileSync(new URL('../../../docs/'+file,import.meta.url),'utf8');
  for(const [,key,description] of content.matchAll(/^- \*\*([-\w]+)\.webp\*\* \(\d+×\d+\): (.+)$/gm)){
    desc[key]=description;
  }
}
for(const family of ['rescate','train-photos','interiores','logos','vias']){
  for(const file of readdirSync(base+'assets/'+family).sort()){
    if(!/\.(webp|png)$/.test(file))continue;
    const original='assets/'+family+'/'+file;
    const key=file.split('.')[0];
    const content=readFileSync(base+original);
    if(family==='train-photos')assert.equal(sha(content),sha(Buffer.from(TRAIN_PHOTOS[key].src.split(',')[1],'base64')));
    if(family==='rescate')assert(desc[key],key);
    await entry(family+'/'+key,original,content,family==='rescate'?desc[key]:family==='train-photos'?TRAIN_PHOTOS[key].label:key);
  }
}
// Las incorporaciones de la flota actual no tienen un original en la edición clásica.
for(const serie of ['253','333','etr1000','euroduplex','106v']){
  const nueva='train-photos/'+serie;
  const m=MODELS.find(q=>q.photo===serie||serie==='106v'&&q.id==='s106v');
  plan.push({id:nueva,original:null,url:'fototeca/'+nueva+'.webp',name:'ten fe · '+m.name,
    width:1536,height:1024,sourceSha256:null,livery2027:livery2027.get(nueva),
    url2027:'fototeca/2027/'+nueva+'.webp'});
}
assert.equal(plan.length,197);
assert.equal(plan.length,new Set(plan.map(r=>r.id)).size);
assert.equal(livery2027.size,plan.filter(r=>r.url2027).length);
const out=new URL('plan.json',import.meta.url);
writeFileSync(out,JSON.stringify(plan,null,2)+'\n');
console.log(plan.length,'entradas en',out.pathname);
