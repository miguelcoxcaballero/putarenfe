// Desde proyecto: node tools/red/anticipo.mjs [60000 ...]
// Hoja de los accesos para el primer vuelo, hasta disponer de cada manzana.
// Misma proyección, calles, agua y parques del atlas. No lleva rótulos ni vías.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {decode} from '../../dist/red/catalogo.js';
import {project,toLon,toLat} from '../../dist/red/geo.js';
const root=fileURLToPath(new URL('../../dist/',import.meta.url));
const dir=root+'red/atlas/calles/',out=dir+'avance/';
const plans=JSON.parse(fs.readFileSync(root+'estaciones/planos/index.json'));
const names=JSON.parse(fs.readFileSync(dir+'index.json'));
const list=[],cache=new Map(),filter=process.argv.slice(2);
const span=29,size=1024,r=span/2,k=size/span;
sharp.concurrency(1);sharp.cache(false);
fs.mkdirSync(out,{recursive:true});
for(const p of plans){
  const [x,y]=project([p.lon,p.lat]);
  if(!list.some(s=>Math.hypot(s.x-x,s.y-y)<8.6))list.push({id:p.id,x,y});
}
function tile(key){
  if(cache.has(key)){
    const row=cache.get(key);cache.delete(key);cache.set(key,row);return row;
  }
  const lines=[];
  for(const [role,code] of JSON.parse(gunzipSync(fs.readFileSync(dir+key+'.bin')))){
    if(role===3||role===8)continue;
    let w=Infinity,n=Infinity,s=-Infinity,e=-Infinity;
    const points=decode(code).map(q=>{
      const [x,y]=project(q);w=Math.min(w,x);e=Math.max(e,x);n=Math.min(n,y);s=Math.max(s,y);return [x,y];
    });
    if(role>4&&(e-w+n*-1+s)*k<2.1)continue;
    lines.push({role,w,n,e,s,points});
  }
  cache.set(key,lines);if(cache.size>7)cache.delete(cache.keys().next().value);
  return lines;
}
async function bake({id,x,y}){
  const groups=Array.from({length:8},()=>[]);
  for(let i=Math.floor(toLon(x-r-5)*2);i<=Math.floor(toLon(x+r+5)*2);i++){
    for(let j=Math.floor(toLat(y+r+5)*2);j<=Math.floor(toLat(y-r-5)*2);j++){
      const key=i+'_'+j;if(!names[key])continue;
      for(const row of tile(key)){
        if(row.w>x+r||row.e<x-r||row.s<y-r||row.n>y+r)continue;
        const path=[];
        for(const [u,v] of row.points){
          const p=Math.round((u-x+r)*k)+','+Math.round((v-y+r)*k);
          if(path.at(-1)!==p)path.push(p);
        }
        if(path.length>1)groups[row.role].push('M'+path.join(' ')+(row.role>=5?'Z':''));
      }
    }
  }
  const layers=[];
  function plot(type,hue,width){
    const paths=groups[type];
    const attr=width?`fill="none" stroke="${hue}" stroke-width="${width}"`:`fill="${hue}"`;
    for(let i=0;i<paths.length;i+=320)layers.push(`<path ${attr} d="${paths.slice(i,i+320).join('')}"/>`);
  }
  plot(6,'#82a678');plot(5,'#48889c');plot(7,'#e1d6c3');
  plot(4,'#49879a',1.8);
  plot(2,'#efe7d5',.86);
  plot(1,'#968569',1.95);plot(0,'#8e7758',2.75);
  plot(1,'#fff6dc',1.22);plot(0,'#f8d48f',1.98);
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
  <defs><radialGradient id="r"><stop offset=".76" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></radialGradient>
  <mask id="v"><rect width="100%" height="100%" fill="url(#r)"/></mask></defs>
  <g mask="url(#v)" stroke-linejoin="round" stroke-linecap="round">${layers.join('')}</g></svg>`;
  const {data,info}=await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  for(let i=3;i<data.length;i+=4)data[i]=Math.round(data[i]/17)*17;
  const output=await sharp(data,{raw:info}).webp({quality:73,alphaQuality:100,effort:5}).toBuffer();
  fs.writeFileSync(out+id+'.webp',output);
  const hash=createHash('sha256').update(output).digest('hex').slice(0,12);
  console.log(id,output.length,hash);
  return {id,x:+x.toFixed(5),y:+y.toFixed(5),hash};
}
const pages=[];
for(const entry of list)if(filter.length===0||filter.includes(entry.id))pages.push(await bake(entry));
if(!filter.length)fs.writeFileSync(out+'index.json',JSON.stringify({span,pages})+'\n');
