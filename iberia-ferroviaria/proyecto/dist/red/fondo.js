// Cola de dos puestos: lo que está pintando el trabajador y la última cámara
// solicitada. No acumula fotogramas de sitios que ya han quedado atrás.
import {build} from './relieve-capa.js';
import {inside} from './camara.js';

export function fits(work,view,cam,version){
  return !!work&&work.version===version&&work.region===cam.region&&inside(work.box,view)&&
    work.scale>=cam.scale*.66&&work.scale<=cam.scale*1.67;
}
export class Cartographer{
  constructor(source,ready){
    this.source=source;this.ready=ready;this.sent={};
    if(typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined'&&typeof createImageBitmap==='function'){
      try{
        const worker=this.worker=new Worker(new URL('./relieve-worker.js',import.meta.url),{type:'module'});
        worker.onmessage=({data})=>data.fine?this.alAfinar?.():this.complete(data);
        worker.onerror=e=>{e.preventDefault();this.fallback()};
      }catch{}
    }
  }
  fallback(){
    this.worker?.terminate();this.worker=null;this.sent={};
    const job=this.next||this.running;this.running=this.next=null;
    if(job&&!this.disposed)this.request(job);
  }
  request(job){
    if(this.disposed||job.version!==this.source.version)return;
    if(this.running){this.next=job;return}
    this.running=job;
    if(this.worker)this.submit(job).catch(()=>this.fallback());
    else{
      this.timer=setTimeout(()=>{
        if(this.disposed)return;
        this.running=this.next||this.running;this.next=null;
        if(this.running.version!==this.source.version){this.running=null;return}
        this.complete(build(this.source,this.running));
      },0);
    }
  }
  fine(region,ready){if(this.worker){this.alAfinar=ready;this.worker.postMessage({fine:region})}}
  async submit(job){
    const changes={},transfer=[];
    for(const key of ['sheet','outer','local','ortho']){
      const item=this.source[key];
      if(this.sent[key]===item)continue;
      this.sent[key]=item;
      if(item?.img){
        const bitmap=await createImageBitmap(item.img);
        transfer.push(bitmap);
        changes[key]={...item,img:bitmap};
      }else changes[key]=item;
    }
    if(this.disposed||this.running!==job||!this.worker){
      for(const img of transfer)img.close();
      return;
    }
    this.worker.postMessage({changes,job},transfer);
  }
  complete(grid){
    const job=this.running,pending=this.next;
    this.running=this.next=null;
    if(!this.disposed&&job?.version===this.source.version)this.ready({job,grid});
    else grid.surface?.close?.();
    if(pending&&!this.running&&!this.disposed)this.request(pending);
  }
  dispose(){
    this.disposed=true;this.worker?.terminate();clearTimeout(this.timer);
    this.sent={};this.running=this.next=null;
  }
}
