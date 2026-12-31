// Bake the terrain colour texture from public satellite and elevation grids.
// The game displaces the mesh with the corresponding elevation samples.
import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import path from 'node:path';

const work=path.resolve(process.argv[2]);
const target=fileURLToPath(new URL('../../dist/red/atlas/',import.meta.url));
await mkdir(target,{recursive:true});
const sat=x=>Math.max(0,Math.min(1,x));
const byte=x=>Math.max(0,Math.min(255,Math.round(x)));
const mix=(a,b,t)=>a+(b-a)*t;
const regions={peninsula:[119,91,14,12],canarias:[114,105,6,4]};
for(const [id,[x0,y0,dx,dy]] of Object.entries(regions)){
  const width=dx*256,height=dy*256;
  const raw={width,height,channels:3},grid=await readFile(path.join(work,'mask',id+'-surface.bin'));
  const field=new Int16Array(grid.buffer,grid.byteOffset,grid.byteLength/2);
  if(field.length!==3*width*height)throw Error('Datos de superficie incompletos');
  const data=Buffer.alloc(field.length);
  for(let y=0;y<dy;y++)for(let x=0;x<dx;x++){
    const s=await sharp(path.join(work,'s2',`${x0+x}-${y0+y}.jpg`)).removeAlpha().toColourspace('srgb').raw().toBuffer();
    for(let i=0;i<256;i++)for(let j=0;j<256;j++){
      const n=((y*256+i)*width+x*256+j)*3,k=(i*256+j)*3;
      const z=field[n],normal=field[n+1]/1024,m=field[n+2];
      if(!(m&1)){
        const shelf=Math.exp(Math.min(0,z)/420),v=Math.min(1,-z/4800);
        data[n]=byte(28-v*11+shelf*10);
        data[n+1]=byte(72-v*25+shelf*41);
        data[n+2]=byte(93-v*31+shelf*33);
      }else if(m&2){
        data[n]=48;data[n+1]=122;data[n+2]=142;
      }else{
        const r=s[k],g=s[k+1],b=s[k+2];
        const missing=(r+g+b<45 || (b>r+6 && r<63 && g<68));
        const woodland=missing?.35:sat((g-r+32)/52)*sat((180-r)/90+.3);
        const luminance=missing?116:(r*.22+g*.64+b*.14);
        const light=sat((luminance-50)/160);
        const snow=sat(Math.max((z-2200)/950,(luminance-180)/60*sat((z-950)/800)));
        const rock=sat((z-1100)/800);
        const urban=(m&4)?.49:0;
        const shade=normal*(normal<0?61:54)*sat(z/25);
        const dirt=[157+light*69,143+light*68,99+light*82],forest=[57+light*76,105+light*58,83+light*46];
        for(let l=0;l<3;l++){
          const base=mix(dirt[l],forest[l],woodland);
          const green=mix(base,[s[k],s[k+1],s[k+2]][l],missing?0:.28);
          const hill=mix(green,[150,140,126][l],rock*.51);
          const city=mix(hill,[210,209,196][l],urban);
          data[n+l]=byte(mix(city,[235,240,244][l],snow)+shade);
        }
      }
    }
  }
  console.log(id,await sharp(data,{raw}).webp({quality:86,effort:5}).toFile(path.join(target,id+'.webp')));
}
