// Cada aproximación comparte un único plano entre el papel, las vías, los
// edificios y la obra. El usuario puede invertir el gesto en cualquier lote.
function portable(layout){
  const {planoDe,obra,district,districtReady,...data}=layout;
  return data;
}

export class StationBuilder {
  constructor(compact){
    this.waiting=new Map();this.serial=0;
    this.retention=compact?7500:40000;
  }
  warm(){
    if(this.idle){clearTimeout(this.idle);this.idle=null}
    if(this.worker||this.failed||typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined')return;
    try{
      const worker=this.worker=new Worker(new URL('./preparador-worker.js',import.meta.url),{type:'module'});
      this.initial=setTimeout(()=>this.stop(true),12000);
      worker.onmessage=({data:{id,value,error}})=>{
        if(this.worker!==worker){value?.image?.close?.();return}
        clearTimeout(this.initial);
        if(id===0)return;
        const resolve=this.waiting.get(id);
        if(!resolve){value?.image?.close?.();return}
        this.waiting.delete(id);
        if(error)console.warn('Preparación local de la estación',error);
        resolve(value);
      };
      worker.onerror=e=>{e.preventDefault();if(worker===this.worker)this.stop(true)};
      worker.onmessageerror=()=>{if(worker===this.worker)this.stop(true)};
    }catch{this.stop(true)}
  }
  open(layout,signal){
    if(signal.aborted)return;
    this.warm();if(!this.worker)return;
    if(this.signal)this.release();
    this.key=++this.serial;
    try{
      this.worker.postMessage({key:this.key,layout:portable(layout)});
      this.signal=signal;
      signal.addEventListener('abort',()=>{
        if(signal!==this.signal)return;
        this.worker?.postMessage({cancel:this.key});
        this.release();
        this.cool();
      },{once:true});
    }catch{this.stop(true)}
  }
  cool(){
    if(!this.signal&&this.worker&&!this.idle)this.idle=setTimeout(()=>this.stop(),this.retention);
  }
  release(){
    this.signal=null;
    for(const resolve of this.waiting.values())resolve();
    this.waiting.clear();
  }
  stop(failed=false){
    clearTimeout(this.idle);this.idle=null;
    clearTimeout(this.initial);
    this.worker?.terminate();this.worker=null;
    this.failed||=failed;this.release();
  }
  run(signal,part,options={}){
    if(!this.worker||signal!==this.signal||signal.aborted)return;
    const id=++this.serial;
    return new Promise(resolve=>{
      this.waiting.set(id,resolve);
      try{this.worker.postMessage({id,part,key:this.key,...options})}
      catch{this.stop(true)}
    });
  }
  pair(signal,layout){return this.run(signal,'pair',{other:portable(layout)})}
  paper(signal,layout,scene){
    const row=layout.district;
    if(row&&!row.source)return;
    return this.run(signal,'paper',{
      span:scene.paperSpan(layout),size:scene.paperSize(layout),pixels:!scene.gl,
      source:row?.source,extent:row?.span
    });
  }
}
