// Adaptadores sin WebGL 2 o con rasterización por software. El mismo lote
// de triángulos se proyecta en una imagen con profundidad. La cámara no espera
// a los píxeles. En cada entrega vemos la proyección correspondiente al gesto.
import {cartography,paperSpan} from '../estaciones/urban.js';
import {capture} from './fotograma.js';
import {carryTown} from './movimiento.js';
import {Raster} from './raster-urbano.js';

export class CanvasTown {
  constructor(canvas){
    this.canvas=canvas;this.compact=true;
    this.ctx=canvas.getContext('2d',{alpha:true});
    this.batches=new Map();this.revision=0;
    canvas.style.transformOrigin='0 0';
  }
  clear(){
    this.worker?.terminate();this.worker=null;
    this.bitmap?.close();this.bitmap=null;
    this.canvas.width=this.canvas.height=1;
    carryTown(this);
    this.paperMap=this.survey=this.raster=this.last=this.running=null;
    this.visiblePhase=undefined;this.pending=false;
    this.batches.clear();this.revision++;
  }
  dispose(){this.clear();this.canvas.remove()}
  replacePaper(layout,survey){
    this.survey=survey;this.span=paperSpan(layout);
    const map=cartography(layout,this.span,false,1024);
    this.paperMap=map.getContext('2d').getImageData(0,0,1024,1024).data;
    map.width=map.height=1;
    this.revision++;
    if(this.raster)this.raster.setPaper(this.span,this.paperMap);
    this.worker?.postMessage({replace:true,paper:this.paperMap,span:this.span});
  }
  paper(layout,survey){
    this.replacePaper(layout,survey);
    if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined'||this.failed)return;
    try{
      const worker=this.worker=new Worker(new URL('./maqueta-worker.js',import.meta.url),{type:'module'});
      worker.onmessage=({data})=>{
        if(this.worker!==worker){data.close();return}
        this.bitmap=data;
      };
      worker.onerror=e=>{e.preventDefault();if(this.worker===worker)this.fallback()};
      worker.postMessage({paper:this.paperMap,survey,span:this.span});
    }catch{this.fallback()}
  }
  fallback(){
    this.worker?.terminate();this.worker=this.running=null;
    this.bitmap?.close();this.bitmap=null;
    this.failed=true;carryTown(this);
    this.last=null;this.pending=false;
  }
  batch(name,data){
    if(!data)return;
    const geometry={vertices:data.vertices,indices:data.indices};
    this.batches.set(name,geometry);this.revision++;
    this.raster?.batch(name,geometry);
    this.worker?.postMessage({batch:name,geometry});
  }
  draw(c,phase,light,growth,moving=false){
    const s=this.survey;if(!s)return true;
    const mark=[this.revision,c.w,c.h,c.scale,c.x,c.y,c.pitch,c.bearing,c.cx,c.cy,c.h0,phase,light,
      growth.city,growth.station,growth.yard,growth.trees,moving];
    if(this.bitmap){
      const bitmap=this.bitmap;this.bitmap=null;
      if(this.canvas.width!==bitmap.width||this.canvas.height!==bitmap.height){
        this.canvas.width=bitmap.width;this.canvas.height=bitmap.height;
      }
      this.ctx.globalCompositeOperation='copy';
      this.ctx.drawImage(bitmap,0,0);bitmap.close();
      this.last=this.running;this.running=null;
    }
    const last=this.last;
    if(last&&mark.every((q,i)=>last.mark[i]===q)){
      carryTown(this);this.visiblePhase=phase;
      this.pending=!!this.running;
      return true;
    }
    if(!this.worker){
      if(!this.raster){
        this.raster=new Raster(this.canvas,this.survey,this.span,this.paperMap);
        for(const [name,geometry] of this.batches)this.raster.batch(name,geometry);
      }
      this.last={mark};this.visiblePhase=phase;
      return this.raster.draw(c,phase,light,growth);
    }
    if(!this.running){
      const camera=capture(c),height=c.heightAt(...s.map(s.bounds.x,s.bounds.z));
      camera.moving=moving;
      this.running={camera,phase,mark};
      this.worker.postMessage({camera,height,phase,light,growth});
    }
    this.pending=true;
    if(!last)return false;
    carryTown(this,c,last.camera);
    this.visiblePhase=last.phase;
    return true;
  }
}
