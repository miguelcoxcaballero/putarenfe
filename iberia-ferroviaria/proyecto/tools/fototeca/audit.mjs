// The generated PNG masters remain off-repository. Verify the public WebP
// files, catalogue, provenance and any optional local masters independently.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import sharp from 'sharp';
import {livery2027} from './libreas.mjs';
import {engine,inspect,plates,sources,miniUrl} from './taller.mjs';
const root=fileURLToPath(new URL('../../dist/',import.meta.url));
const dir=fileURLToPath(new URL('.',import.meta.url));
const hash=b=>createHash('sha256').update(b).digest('hex');
const plan=JSON.parse(readFileSync(path.join(dir,'plan.json')));
const edition=JSON.parse(readFileSync(path.join(dir,'edicion.json')));
const manifest=JSON.parse(readFileSync(path.join(root,'fototeca/manifest.json')));
const partial=process.argv.includes('--partial');
const raw=process.argv.find(arg=>arg.startsWith('--masters='))?.slice(10);
const expected=new Map(plan.map(entry=>[entry.id,entry]));
assert.equal(manifest.tool,edition.tool+' + '+engine);
assert.equal(plan.length,197);
const renders=JSON.parse(readFileSync(sources,'utf8')).imagenes;
const {items:workshop}=await inspect(renders);
assert.equal(plan.filter(item=>item.original).length,192);
assert.equal(expected.size,manifest.expected);
assert.equal(expected.size,plan.length);
assert.equal(livery2027.size,manifest.expected2027);
const hashes=new Set(),paths=new Set(),sheets=new Set(),ids=new Set();
const total=new Map();
let bytes=0;
for(const item of manifest.items){
  const record=expected.get(item.id);
  assert(record,'Unknown id '+item.id);
  assert(!ids.has(item.id),'Double id '+item.id);
  ids.add(item.id);
  assert.equal(item.original,record.original);
  assert.equal(item.sourceSha256,record.sourceSha256);
  assert.equal(item.livery2027,livery2027.get(item.id));
  assert.equal(!!item.modelo3d,plates.has(item.id));
  if(item.modelo3d){
    const {mini,mini2027,...master}=item;
    assert.deepEqual(master,workshop.get(item.id));
    assert.ok(mini&&mini2027);
  }
  for (const epoch of ['', '2027']) {
    const field=key=>item[key+epoch];
    const url=field('url');
    if(epoch&&partial&&!url)continue;
    assert.equal(url,record['url'+epoch],item.id+' '+epoch);
    if(!url)continue;
    assert(url.startsWith('fototeca/')&&!url.includes('..')&&url.endsWith('.webp'));
    assert(!paths.has(url),'Duplicate path '+url);
    paths.add(url);
    const data=readFileSync(path.join(root,url));
    const key=hash(data);
    assert.equal(key,field('sha256'),url+' changed');
    assert.notEqual(key,item.sourceSha256,url+' unchanged');
    assert(!hashes.has(key),'Duplicate content '+url);
    hashes.add(key);
    assert.equal(data.length,field('bytes'));
    bytes+=data.length;
    const picture=sharp(data);
    const meta=await picture.metadata();
    assert.equal(meta.format,'webp');
    assert.equal(meta.width,field('width'));
    assert.equal(meta.height,field('height'));
    if(epoch){
      assert.equal(meta.width,item.width);
      assert.equal(meta.height,item.height);
    }
    const family=item.id.split('/')[0];
    if(family==='logos')assert(meta.hasAlpha,url+' lacks transparency');
    const stats=await picture.stats();
    assert(stats.channels.some(c=>c.stdev>12),url+' no image contrast');
    if(family==='logos')assert(!stats.isOpaque,url+' opaque logo');
    if(item.modelo3d){
      const m=field('mini');
      assert.equal(m.url,miniUrl(url));
      assert(!paths.has(m.url));paths.add(m.url);
      const small=readFileSync(path.join(root,m.url));
      assert.equal(hash(small),m.sha256);
      assert.equal(small.length,m.bytes);
      assert(m.bytes<data.length);
      assert.deepEqual([m.width,m.height],[648,432]);
      const {width:w,height:h,format}=await sharp(small).metadata();
      assert.deepEqual([w,h,format],[648,432,'webp']);
      const background=await sharp(Buffer.from(m.sample,'base64')).metadata();
      assert.deepEqual([background.width,background.height,background.format],[36,24,'webp']);
      bytes+=m.bytes;
    }
    if(!item.modelo3d){
      const sheet=edition.sheets[field('sheet')];
      assert(sheet,'Missing page for '+url);
      assert.equal(sheet.ids[field('cell')],item.id);
      assert.equal(sheet.year,epoch?2027:undefined);
      assert(sheet.prompt.length>32);
      assert(/^[a-f0-9]{64}$/.test(sheet.digest));
      if(raw&&!sheets.has(sheet.key))assert.equal(hash(readFileSync(path.join(raw,sheet.file))),sheet.digest);
      sheets.add(sheet.key);
    }
    const row=total.get(family)||{base:0,y2027:0,bytes:0};
    row[epoch?'y2027':'base']++;row.bytes+=data.length;
    total.set(family,row);
  }
}
for(const sheet of Object.values(edition.sheets)){
  if(!sheets.has(sheet.key))assert(sheet.ids.every(id=>!id||plates.has(id)),'Lámina sin uso '+sheet.key);
}
assert.equal(bytes,manifest.bytes);
const list=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(f=>{
  const file=path.join(dir,f.name);
  return f.isDirectory()?list(file):file.endsWith('.webp')?[path.relative(root,file).split(path.sep).join('/')]:[];
});
assert.deepEqual(new Set(list(path.join(root,'fototeca'))),paths);
assert.equal(manifest.thumbnails,renders.length);
const expectedTotal=manifest.expected+manifest.expected2027+manifest.thumbnails;
assert.equal(manifest.complete,paths.size===expectedTotal);
if(!partial)assert(manifest.complete,'Incomplete catalogue, use --partial while packaging');
console.table(Object.fromEntries(total));
console.log(paths.size+'/'+expectedTotal,'WebP,',sheets.size,'láminas y',renders.length,'renders,',bytes,'bytes.');

