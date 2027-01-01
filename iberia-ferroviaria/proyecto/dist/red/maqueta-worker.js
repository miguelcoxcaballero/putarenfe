import {Survey} from './enlace.js';
import {Raster} from './raster-urbano.js';
let raster;
onmessage=({data})=>{
  if(data.replace){
    raster.setPaper(data.span,data.paper);
  }else if(data.paper){
    const s=Object.setPrototypeOf(data.survey,Survey.prototype);
    raster=new Raster(new OffscreenCanvas(1,1),s,data.span,data.paper);
  }else if(data.batch){
    raster.batch(data.batch,data.geometry);
  }else{
    const {camera,phase,light,growth,height}=data;
    camera.heightAt=()=>height;
    raster.draw(camera,phase,light,growth);
    const image=raster.canvas.transferToImageBitmap();
    postMessage({image,rect:raster.rect},[image]);
  }
};
