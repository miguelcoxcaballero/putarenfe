// La costa, los límites administrativos y las vías comparten la misma malla
// y proyección. Sólo viajan de nuevo cuando cambia la infraestructura o la
// topografía. Durante el gesto hay como máximo un trabajo y un sustituto.
import {capture,grids,geometry} from './fotograma.js';

const close=plate=>{plate?.base?.close();plate?.tracks?.close()};
function edges(net){
  return net.map(({g,e,v,k,gtfs,gap,custom,geom,pts,reverse,cargoOnly})=>({
    g,e,v,k,gtfs:!!gtfs,gap,custom:!!custom,geom,pts:geom?undefined:pts,reverse,cargoOnly
  }));
}
const signature=(c,style,night,ratio,pad)=>[
  c.region,c.w,c.h,c.x,c.y,c.cx,c.cy,c.scale,c.pitch,c.bearing,c.factor,c.h0,
  style.grid,style.borders,style.track,style.layer,night,ratio,pad
].join(' ');
export class Press {
  constructor(change){
    if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined')return;
    try{
      const worker=this.worker=new Worker(new URL('./calcografia-worker.js',import.meta.url),{type:'module'});
      worker.onmessage=({data})=>{
        if(data.warm){
          this.detailed=true;this.key=null;
          change();return;
        }
        const work=this.running;
        this.running=null;
        if(!work||this.stopped){close(data);return}
        close(this.plate);this.plate=data;
        this.key=work.key;work.receive(data);
        if(this.next){const next=this.next;this.next=null;this.send(next)}
      };
      worker.onerror=e=>{e.preventDefault();this.dispose();change()};
    }catch{this.dispose()}
  }
  warm(){
    if(!this.worker||this.requested)return;
    this.requested=true;this.worker.postMessage({warm:true});
  }
  release(){
    close(this.plate);this.plate=this.key=null;
  }
  dispose(){
    this.stopped=true;this.worker?.terminate();this.worker=null;
    this.running?.receive(null);this.next?.receive(null);
    this.next=this.running=this.grid=this.edges=null;this.release();
  }
  render(c,view,style,night,net,ratio,pad){
    const grid=c.factor?grids.get(c.liveCam||c):null;
    const key=signature(c,style,night,ratio,pad);
    if(!this.running&&this.plate&&key===this.key&&grid===this.grid&&net?.edges===this.edges)return this.plate;
    return new Promise(receive=>{
      const job={key,view,style:{...style},camera:capture(c),night,ratio,pad};
      const work={receive,key,grid,edges:net?.edges,job};
      if(this.running){this.next?.receive(null);this.next=work}
      else this.send(work);
    });
  }
  send(work){
    this.running=work;
    const {grid,edges:network,job}=work;
    if(this.grid!==grid){this.grid=grid;job.grid=geometry(grid)}
    if(this.edges!==network){this.edges=network;job.network=network?edges(network):null}
    try{this.worker.postMessage(job)}
    catch{this.dispose()}
  }
}
