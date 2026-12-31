import {readFile} from 'node:fs/promises';
import sharp from 'sharp';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const src=await readFile(path.join(process.argv[2],'mask/marco-surface.bin'));
const data=new Int16Array(src.buffer,src.byteOffset,src.byteLength/2);
const surface=Buffer.alloc(data.length),w=4608,h=3584;
const clamp=x=>Math.min(255,Math.max(0,Math.round(x))),sat=x=>Math.min(1,Math.max(0,x));
for(let i=0;i<surface.length;i+=3){
  const z=data[i],y=Math.floor(i/(3*w)),shade=data[i+1]/1024;
  if(!data[i+2]){
    const a=Math.exp(Math.min(0,z)/420),b=sat(-z/4800);
    surface[i]=clamp(28-b*11+a*10);
    surface[i+1]=clamp(72-b*25+a*41);
    surface[i+2]=clamp(93-b*31+a*33);
    continue;
  }
  const green=sat(1.7-y/h*2.7),high=sat((z-1650)/1100),tone=shade*66;
  surface[i]=clamp((178-92*green)*(1-high)+235*high+tone);
  surface[i+1]=clamp((163-37*green)*(1-high)+240*high+tone);
  surface[i+2]=clamp((120-25*green)*(1-high)+241*high+tone);
}
await sharp(surface,{raw:{width:w,height:h,channels:3}}).resize(w/2).webp({quality:79}).toFile(fileURLToPath(new URL('../../dist/red/atlas/marco.webp',import.meta.url)));
