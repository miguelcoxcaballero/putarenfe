// La costa, los límites administrativos y las vías comparten la misma malla
// y proyección. Sólo viajan de nuevo cuando cambia la infraestructura o la
// topografía. Durante el gesto hay como máximo un trabajo y un sustituto.
import {drift,marginNeeded} from './movimiento.js';
import {justa} from '../complementos/memoria.js';
import {clamp} from './geo.js';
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
  constructor(change,refresh){
    this.n=0;this.compact=justa();
    if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined')return;
    try{
      const worker=this.worker=new Worker(new URL('./calcografia-worker.js',import.meta.url),{type:'module'});
      worker.onmessage=({data})=>{
        if(data.ticket){
          if(this.masking?.ticket!==data.ticket)data.paper?.close();
          else{this.masking.resolve(data.paper);this.masking=null}
          return;
        }
        if(data.quick){
          const q=this.drawing;this.drawing=null;
          if(!q||this.stopped||q.cancelled){data.quick.close();return}
          this.sketch?.image.close();this.sketch={...q,image:data.quick};
          refresh?.();return;
        }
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
  mask(source,night){
    this.masking?.resolve(null);
    const ticket=++this.n;
    return new Promise(resolve=>{
      this.masking={ticket,resolve};
      try{this.worker.postMessage({ticket,source,night,small:this.compact})}
      catch{this.masking=null;resolve(null)}
    });
  }
  // Las vías de detalle se dibujan durante el gesto en el mismo trabajador
  // que las ha descifrado. Se anticipa el final de la rueda y se reutiliza
  // esa imagen hasta que cambien considerablemente el rumbo o la escala.
  imprint(ctx,c,night,motion){
    if(!this.worker||!this.detailed||c.scale<10)return;
    const q=this.sketch,m=q&&q.night===night&&drift(q.camera,c);
    if(m){
      const k=c.scale/q.camera.scale,p=q.pad;
      if(k>.44&&k<2.8){
        ctx.save();ctx.transform(...m);
        ctx.globalAlpha*=clamp(Math.min((c.scale-10)/10,(k-.44)*4,(2.8-k)*1.3),0,1);
        ctx.drawImage(q.image,-p,-p,c.w+2*p,c.h+2*p);
        ctx.restore();
      }
      if(k>.73&&k<1.6&&marginNeeded(m,c)<p-24)return;
    }
    if(this.drawing)return;
    const cam=Object.assign(Object.create(Object.getPrototypeOf(c)),c);
    if(motion?.left)cam.zoomAt(motion.px,motion.py,Math.exp(clamp(motion.left,-.42,.59)));
    const pad=Math.ceil(Math.min(this.compact?162:278,Math.min(c.w,c.h)*.31));
    const ratio=Math.min(1.15,Math.sqrt((this.compact?830000:1610000)/((c.w+2*pad)*(c.h+2*pad))));
    const camera=capture(cam);
    this.drawing={camera,night,pad};
    this.worker.postMessage({sketch:true,camera,ratio,pad,night,view:cam.bounds(pad)});
  }
  release(){
    if(this.drawing)this.drawing.cancelled=true;
    this.sketch?.image.close();this.sketch=null;
    close(this.plate);this.plate=this.key=null;
  }
  dispose(){
    this.masking?.resolve(null);this.masking=null;this.drawing=null;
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
