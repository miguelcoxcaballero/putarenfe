// Desde proyecto: node tools/red/periferia.mjs --manzanas /cache/manzanas.
// Ver manzanas.py para preparar los extractos. Papel de la ciudad fuera
// del radio de las fachadas. El vértice de referencia es el del levantamiento
// de la estación. Se conservan el norte de OSM y la escala en metros.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import sharp from 'sharp';
import {decode} from '../../dist/red/catalogo.js';
import {Survey} from '../../dist/red/enlace.js';
import {project,toLon,toLat} from '../../dist/red/geo.js';
import {normalise} from '../../dist/estaciones/layout.js';

const root=fileURLToPath(new URL('../../dist/',import.meta.url));
const dir=root+'red/atlas/calles/',out=dir+'periferia/';
const read=f=>JSON.parse(fs.readFileSync(f));
const index=read(dir+'index.json'),plans=read(root+'estaciones/planos/index.json');
const args=process.argv.slice(2),cache=new Map();
if(args[0]!=='--manzanas'||!args[1])throw Error('Indica --manzanas y la carpeta de salida de tools/red/manzanas.py');
const from=args[1],filter=args.slice(2);
const references=read(root+'red/atlas/fuentes-vias.json'),partners=new Map();
const sources=[];
for(const name of fs.readdirSync(from).sort()){
  const place=path.join(from,name),meta=path.join(place,'indice.json');
  if(!fs.existsSync(meta))continue;
  const area=read(meta);
  if(!references.some(o=>o.sha256===area.source))throw Error('Extracto desconocido '+name);
  sources.push(area.source);
  for(const id of area.stations){
    if(!partners.has(id))partners.set(id,[]);
    partners.get(id).push(path.join(place,id+'.jsonl.gz'));
  }
}
if(!filter.length&&sources.length!==references.length)throw Error('Faltan extractos de OpenStreetMap');
const span=4608,size=1280,r=span/2,k=size/span;
const source=new Map();
sharp.concurrency(1);sharp.cache(false);
fs.mkdirSync(out,{recursive:true});
const hash=data=>createHash('sha256').update(data).digest('hex').slice(0,12);
function feature(role,code){
  const points=decode(code).map(project);
  let w=Infinity,n=Infinity,s=-Infinity,e=-Infinity;
  for(const [x,y] of points){w=Math.min(x,w);e=Math.max(x,e);n=Math.min(y,n);s=Math.max(y,s)}
  return {role,w,n,e,s,points};
}
// Los haces de vías de la maqueta terminan donde se recortó el modelo
// de la estación. Continúan en el papel los ejes de superficie del atlas.
const rails=fs.readFileSync(root+'red/atlas/vias.bin');
const network=JSON.parse(gunzipSync(rails)).filter(row=>row[3]!==1)
  .map(([,,,structure,code])=>feature(structure===2?9:8,code));
function tile(name){
  if(cache.has(name)){
    const row=cache.get(name);cache.delete(name);cache.set(name,row);return row;
  }
  const lines=[];
  const buf=fs.readFileSync(dir+name+'.bin');
  source.set(name,hash(buf));
  for(const [role,code] of JSON.parse(gunzipSync(buf))){
    if(role===3||role===8)continue;
    lines.push(feature(role,code));
  }
  cache.set(name,lines);
  if(cache.size>7)cache.delete(cache.keys().next().value);
  return lines;
}
async function bake(plan){
  const origin=new Survey(normalise(plan)),{e:x,s:y}=origin;
  const reach=r*Math.SQRT2/origin.k,groups=Array.from({length:16},()=>[]),keys=[];
  const seen=new Set(),extra=partners.get(plan.id)||[];
  function line(role,points){
    const coords=[];
    let w=size,n=size,e=0,s=0;
    for(const [east,south] of points){
      const m=origin.local(east,south);
      const u=Math.round((m.x+r)*k),v=Math.round((m.z+r)*k);
      w=Math.min(w,u);n=Math.min(n,v);e=Math.max(e,u);s=Math.max(s,v);
      const p=u+','+v;
      if(coords.at(-1)!==p)coords.push(p);
    }
    if(w>=size||n>=size||e<1||s<1)return;
    const polygon=(role>=5&&role<=7)||role===10||role>=12;
    if(coords.length>(polygon?2:1))groups[role].push('M'+coords.join(' ')+(polygon?'Z':''));
  }
  for(const file of extra){
    const lines=gunzipSync(fs.readFileSync(file)).toString().trim().split('\n');
    for(const row of lines){
      const [id,role,points]=JSON.parse(row);
      if(seen.has(id))continue;
      seen.add(id);
      line(role,points.map(([lon,lat])=>project([lon*1e-5,lat*1e-5])));
    }
  }
  function draw(rows){
    for(const row of rows){
      if(row.w>x+reach||row.e<x-reach||row.s<y-reach||row.n>y+reach)continue;
      if(row.role===7&&(extra.length||(row.e-row.w+row.s-row.n)*origin.k<14))continue;
      line(row.role,row.points);
    }
  }
  draw(network);
  for(let i=Math.floor(toLon(x-reach-5)*2);i<=Math.floor(toLon(x+reach+5)*2);i++){
    for(let j=Math.floor(toLat(y+reach+5)*2);j<=Math.floor(toLat(y-reach-5)*2);j++){
      const key=i+'_'+j;if(!index[key])continue;
      keys.push(key);
      draw(tile(key));
    }
  }
  if(!groups.some(g=>g.length))return;
  const layers=[];
  function plot(type,hue,width){
    const paths=groups[type];
    const attr=width?`fill="none" stroke="${hue}" stroke-width="${width}"`:`fill="${hue}"`;
    for(let i=0;i<paths.length;i+=320)layers.push(`<path ${attr} d="${paths.slice(i,i+320).join('')}"/>`);
  }
  plot(6,'#b3c5ad');plot(5,'#91bac1');plot(4,'#87b1be',1.72);
  plot(10,'#d4cfc5');
  plot(7,'#c8cac3');plot(13,'#cbd0c9');plot(12,'#c4c9c4');
  plot(11,'#c4bcb0',2.45);plot(11,'#a8a398',.91);
  plot(8,'#c8c0b3',3.3);plot(8,'#b3ada3',1.3);
  plot(15,'#ede7d7');plot(14,'#aeb7b4');plot(14,'#929d9e',.86);
  plot(2,'#c6c5ba',1.85);
  plot(1,'#bfbeb1',3);plot(0,'#bfbeb1',4.24);
  plot(2,'#faf9ef',1.46);plot(1,'#fcfbf4',2.45);plot(0,'#fffdf4',3.65);
  plot(0,'#e1ddc2',.83);
  plot(9,'#ada79c',3.3);plot(9,'#ddd6c9',2.45);plot(9,'#a8a095',1.2);
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
  <rect width="100%" height="100%" fill="#e3e3da"/>
  <g stroke-linejoin="round" stroke-linecap="round">${layers.join('')}</g></svg>`;
  const bytes=await sharp(Buffer.from(svg)).webp({quality:79,effort:4}).toBuffer();
  fs.writeFileSync(out+plan.id+'.webp',bytes);
  console.log(plan.id,bytes.length,groups.map(g=>g.length).join('/'));
  return {x:origin.e,y:origin.s,bearing:plan.bearing||0,hash:hash(bytes),tiles:keys};
}
const pages={};
for(const entry of plans){
  if(filter.length&&!filter.includes(entry.id))continue;
  const plan=read(root+'estaciones/planos/'+(entry.file||entry.id+'.json'));
  pages[entry.id]=await bake({...entry,...plan});
}
if(!filter.length)fs.writeFileSync(out+'index.json',JSON.stringify({span,pages,lines:hash(rails),sources,source:Object.fromEntries(source)})+'\n');
else if(filter.length){const f=out+"index.json",d=read(f);Object.assign(d.pages,pages);Object.assign(d.source,Object.fromEntries(source));fs.writeFileSync(f,JSON.stringify(d)+"\n")}
