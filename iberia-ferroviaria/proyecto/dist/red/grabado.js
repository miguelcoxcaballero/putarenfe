// Segundo sombreado cartográfico. Pendiente en metros reales, luz del NO
// y curvatura multiescala para distinguir crestas, laderas y fondos de valle.
// Se calcula al asentar la cámara sobre el mismo DEM que usa la malla.
import {clamp} from './geo.js';

export function reliefInk(z,w,h,mx,my,weight){
  const pixels=new Uint8ClampedArray(w*h*4);
  const ax=.39/mx,ay=.31/my,at=1/Math.sqrt(mx*my);
  const noon=clamp(Math.log2(Math.max(15,mx)/15)*.065,0,.32);
  for(let y=1;y<h-1;y++){
    const up=Math.min(y,4)*w,dn=Math.min(h-y-1,4)*w;
    for(let x=1;x<w-1;x++){
      const i=y*w+x,value=z[i];
      if(!(value>2))continue;
      const back=Math.min(x,4),next=Math.min(w-1-x,4);
      const west=z[i-back],east=z[i+next],north=z[i-up],south=z[i+dn];
      // Evita dibujar la discretización vertical de 1 m del MDT como
      // pequeñas terrazas cuando se inspecciona el entorno de una estación.
      const a=z[i+1]-z[i-1],b=z[i+w]-z[i-w];
      const nx=(Math.abs(a)>1?a:0)*ax,ny=(Math.abs(b)>1?b:0)*ay;
      const lx=(east-west)*ax/4,ly=(south-north)*ay/4;
      const ridge=(value*4-west-east-north-south)*at;
      const slope=Math.hypot(lx,ly);
      const u=(nx+ny)*.47+(lx+ly)*.53;
      const tone=(u*(1.85+noon)+ridge*.072-.032*slope)/Math.sqrt(1+6*slope*slope);
      if(Math.abs(tone)<.004)continue;
      const j=i*4;
      if(tone>0){
        pixels[j]=255;pixels[j+1]=240;pixels[j+2]=197;
        pixels[j+3]=weight*Math.min(99,123*tone);
      }else{
        pixels[j]=12;pixels[j+1]=33;pixels[j+2]=51;
        pixels[j+3]=weight*Math.min(139,-189*tone);
      }
    }
  }
  return pixels;
}

export function printRelief(ctx,camera,height,{software,local,night,gpu}){
  const box=height;
  const max=software?472:748;
  const target=Math.max(box.width,box.height);
  const step=Math.max(target/max,(local?.step||205)/(1000*camera.latitudeScale)*.77);
  const cols=Math.floor(box.width/step),rows=Math.floor(box.height/step);
  if(cols<32||rows<32)return;
  const field=new Float32Array(cols*rows);
  const dx=box.width/cols,dy=box.height/rows;
  for(let j=0;j<rows;j++){
    const y=box.n+(j+.5)*dy;
    for(let i=0;i<cols;i++)field[j*cols+i]=height.raw(box.w+(i+.5)*dx,y);
  }
  const scale=clamp((camera.scale-1.6)/2.75,0,1)*clamp(2.5-Math.log2(camera.scale/56),.48,1);
  const level=scale*(gpu?.83:1.04)*(1-night*.42);
  const image=reliefInk(field,cols,rows,dx*1000*camera.latitudeScale,dy*1000*camera.latitudeScale,level);
  const layer=typeof document==='undefined'?new OffscreenCanvas(cols,rows):document.createElement('canvas');
  layer.width=cols;layer.height=rows;
  layer.getContext('2d').putImageData(new ImageData(image,cols,rows),0,0);
  ctx.drawImage(layer,0,0,ctx.canvas.width,ctx.canvas.height);
}
