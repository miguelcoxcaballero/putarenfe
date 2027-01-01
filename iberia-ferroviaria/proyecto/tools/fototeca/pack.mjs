// Convert the original image_gen PNG files to the web edition.
// The PNGs are kept outside the repository. No image or model is downloaded.
import {mkdirSync,existsSync,readFileSync,writeFileSync,renameSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import path from 'node:path';
import assert from 'node:assert/strict';
const here=fileURLToPath(new URL('.',import.meta.url));
const dir=fileURLToPath(new URL('../../dist/',import.meta.url));
const manifest=path.join(dir,'fototeca/manifest.json');
const recipe=path.join(here,'edicion.json');
const originalFiles=JSON.parse(readFileSync(path.join(here,'plan.json')));
const keys=new Map(originalFiles.map(entry=>[entry.id,entry]));
const sha=b=>createHash('sha256').update(b).digest('hex');
const readData=(file,fallback)=>existsSync(file)?JSON.parse(readFileSync(file,'utf8')):fallback;
const save=(file,data)=>{const tmp=file+'.writing-'+process.pid;writeFileSync(tmp,JSON.stringify(data,null,2)+'\n');renameSync(tmp,file)};
const rules=readData(recipe,{schema:1,tool:'image_gen.imagegen',sheets:{}});
const current=readData(manifest,{schema:1,tool:rules.tool,items:[]});
const items=new Map(current.items.map(x=>[x.id,x]));
const fromModel=id=>!!items.get(id)?.modelo3d;
const [,,source,add]=process.argv;
assert(source,'Usage: node tools/fototeca/pack.mjs generated_images [new-batch.json]');
const batches=add?[JSON.parse(readFileSync(add,'utf8'))]:Object.values(rules.sheets).sort((a,b)=>(a.year||0)-(b.year||0));
for (const batch of batches){
  if(batch.ids.every(id=>!id||fromModel(id)))continue;
  const variant=batch.year===2027;
  const filename=path.basename(batch.file);
  const bytes=readFileSync(path.join(source,filename));
  const digest=sha(bytes);
  if(batch.digest)assert.equal(batch.digest,digest,'Original PNG differs from the accepted rendering');
  const raw=await sharp(bytes).metadata();
  const columns=batch.columns||1,rows=batch.rows||1;
  const cw=raw.width/columns,ch=raw.height/rows;
  assert(batch.ids.length<=columns*rows&&batch.ids.length>0);
  for(const [index,id] of batch.ids.entries()){
    if(!id||fromModel(id))continue;
    const def=keys.get(id);assert(def,id);
    if(variant)assert(def.url2027&&items.get(id)?.sha256,'Missing original or livery for '+id);
    const family=id.split('/')[0],portrait=family==='portraits',logo=family==='logos',atlas=family==='vias';
    const scene=family==='rescate'&&def.width===1280;
    const crop=batch.rects?.[index]||null;
    const border=batch.border??(columns*rows>1?2:0);
    const col=index%columns,row=Math.floor(index/columns);
    const bounds=crop||[Math.round(col*cw)+border,Math.round(row*ch)+border,Math.round((col+1)*cw)-border,Math.round((row+1)*ch)-border];
    const rect={left:bounds[0],top:bounds[1],width:bounds[2]-bounds[0],height:bounds[3]-bounds[1]};
    let targetSize;
    if(!logo&&!portrait){
      const ratio=def.width/def.height;
      // The plate and the rescue cover are used full-width. The remaining
      // photos only appear on cards or in a detail popover.
      const cap=atlas||def.width===1600?def.width:scene?1088:def.width===960?912:1296;
      const width=Math.min(cap,def.width,rect.width,Math.round(rect.height*ratio));
      targetSize={width,height:Math.round(width/ratio),fit:'cover',position:'centre'};
    }
    if(logo)targetSize={width:1024,fit:'inside',withoutEnlargement:true};
    const quality0=Math.min(batch.quality??100,portrait?83:logo?92:atlas?78:def.width===1600?82:family==='interiores'?74:72);
    const budget=batch.budget??(portrait?52000:scene?107000:logo?113000:atlas?310000:def.width===960?75000:family==='interiores'?148000:169000);
    let quality=quality0,pack;
    do{
      const processed=sharp(bytes);
      if(rect.left||rect.top||rect.width!==raw.width||rect.height!==raw.height)processed.extract(rect);
      if(logo&&batch.trim)processed.trim({background:'#00000000',threshold:5});
      if(targetSize)processed.resize(targetSize);
      pack=await processed.webp({quality,effort:5,alphaQuality:100,smartSubsample:true}).toBuffer({resolveWithObject:true});
      if(pack.info.size<=budget||quality<=72)break;
      quality-=3;
    }while(true);
    const {size,width,height}=pack.info;
    const url=variant?def.url2027:def.url;
    const dest=path.join(dir,url);
    mkdirSync(path.dirname(dest),{recursive:true});
    const tmp=dest+'.tmp-'+process.pid;
    writeFileSync(tmp,pack.data);renameSync(tmp,dest);
    const record={...items.get(id),id,original:def.original,sourceSha256:def.sourceSha256};
    if(def.livery2027)record.livery2027=def.livery2027;
    const data={url,width,height,bytes:size,sha256:sha(pack.data),sheet:batch.key,cell:index,quality};
    assert.notEqual(data.sha256,record.sourceSha256);
    for(const [key,value] of Object.entries(data))record[key+(variant?'2027':'')]=value;
    items.set(id,record);
    console.log(id,width+'×'+height,quality,size);
  }
  rules.sheets[batch.key]={...batch,file:filename,digest,width:raw.width,height:raw.height};
}
const result=originalFiles.map(x=>items.get(x.id)).filter(Boolean);
const bytes=result.reduce((a,f)=>a+f.bytes+(f.bytes2027||0)+(f.mini?.bytes||0)+(f.mini2027?.bytes||0),0);
const required=new Set(result.flatMap(x=>[x.sheet,x.sheet2027]).filter(Boolean));
// Las láminas de referencia retiradas siguen documentando el encuadre del taller.
rules.sheets=Object.fromEntries(Object.entries(rules.sheets).filter(([k,s])=>required.has(k)||s.ids.every(id=>!id||fromModel(id))).sort(([k],[l])=>k.localeCompare(l)));
const found=result.flatMap(x=>[x.sha256,x.sha2562027]).filter(Boolean);
assert.equal(new Set(found).size,found.length,'Duplicate asset discovered');
const expected2027=originalFiles.filter(x=>x.url2027).length;
const expected=keys.size+expected2027;
save(recipe,rules);
save(manifest,{...current,expected:keys.size,expected2027,complete:expected===found.length,bytes,items:result});
console.log(found.length+'/'+expected,bytes,'bytes');
