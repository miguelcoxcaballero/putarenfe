// Planimetría del atlas. Cada fotograma toma una imagen ya trazada y la
// coloca en su nueva posición. La descarga, descompresión, índice espacial
// y dibujo de manzanas y calles quedan fuera del bucle de la cámara.
import {toLon,toLat,file,clamp} from './geo.js';
import {justa} from '../complementos/memoria.js';
import {capture,grids,geometry} from './fotograma.js';
import {drift} from './movimiento.js';
import {Plans,paint} from './calles-capa.js';
import {StreetPreview} from './anticipo.js';
const level=6.5;
const pageAt=(x,y)=>Math.floor(toLon(x)*2)+'_'+Math.floor(toLat(y)*2);
// La manzana de debajo de la cámara puede ser precisamente la última en
// llegar. Una tesela de la periferia no sustituye al plano de acceso.
export function centerReady(sheet,c,index){
  if(!sheet?.keys||!index)return true;
  const key=pageAt(c.x,c.y);
  return !index[key]||sheet.keys.includes(key);
}
export function streetKeys(cam,index,compact){
  const center=cam.lonlat,px=center[0]*2,py=center[1]*2;
  const box=cam.bounds(220);
  const x0=toLon(box.w)*2,x1=toLon(box.e)*2,y0=toLat(box.s)*2,y1=toLat(box.n)*2;
  const keys=[];
  for(let x=Math.floor(x0-.055);x<=Math.floor(x1+.055);x++){
    for(let y=Math.floor(y0-.055);y<=Math.floor(y1+.055);y++){
      const key=x+'_'+y;if(!index[key])continue;
      const dx=Math.abs(px-x-.5),dy=Math.abs(py-y-.5);
      const cost=Math.max(0,dx-.5)**2+Math.max(0,dy-.5)**2;
      keys.push({key,cost});
    }
  }
  keys.sort((a,b)=>a.cost-b.cost||index[a.key][1]-index[b.key][1]);
  const selected=[];
  let budget=compact?152000:240000;
  for(const {key} of keys){
    if(selected.length>=(cam.scale<level?2:compact?7:12))break;
    if(index[key][0]>budget&&selected.length)continue;
    budget-=index[key][0];selected.push(key);
  }
  return selected;
}
function layerFit(sheet,c,quick){
  const k=sheet.camera,ratio=c.scale/k.scale,drift=Math.hypot((c.x-k.x)*c.scale,(c.y-k.y)*c.scale);
  if(k.region!==c.region||k.w!==c.w||k.h!==c.h)return false;
  const limit=quick?.155:.018;
  return Math.abs(Math.log(ratio))<limit&&Math.abs(k.bearing-c.bearing)<limit*.55&&
    Math.abs(k.pitch-c.pitch)<limit*.55&&drift<(quick?sheet.pad*.36:26);
}
export class Streets{
  constructor(){
    this.compact=justa();this.loaded=new Map();this.wanted=[];this.revision=0;
    this.preview=new StreetPreview(this.compact);
    this.labels=[];this.disposed=false;
  }
  open(){
    if(this.worker||this.plans)return;
    if(typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined'){
      try{
        const worker=this.worker=new Worker(new URL('./calles-worker.js',import.meta.url),{type:'module'});
        worker.onmessage=({data})=>this.receive(data);
        worker.onerror=e=>{e.preventDefault();this.fallback()};
        return;
      }catch{}
    }
    this.fallback();
  }
  fallback(){
    this.worker?.terminate();this.worker=null;
    this.running=this.pending=null;this.lastGrid=null;this.loaded.clear();
    if(this.disposed)return;
    this.plans=new Plans(data=>this.receive(data));
    if(this.wanted.length)this.plans.cover(this.wanted,this.compact);
  }
  receive(data){
    if(this.disposed){data.image?.close?.();return}
    if(data.forget){this.loaded.delete(data.forget);return}
    if(data.loaded){
      this.loaded.set(data.loaded,{count:data.count});
      if(this.wanted.includes(data.loaded)){
        this.revision++;
        this.change?.();
      }
      return;
    }
    const job=this.running;this.running=null;
    if(!job){data.image?.close?.();return}
    const pending=this.pending;this.pending=null;
    if(!pending||!this.sheet||layerFit(job.frame,pending.frame.camera,true)){
      this.sheet?.image.close?.();
      this.sheet={...job.frame,...data,grid:job.grid};
      this.change?.();
    }else data.image.close?.();
    if(pending)this.submit(pending);
  }
  warm(cam,change,cursor){
    if(this.disposed)return;
    this.preview.seek(cam,change,cursor);
    if(cam.region==='canarias'||cam.scale<(navigator.connection?.saveData?level:3.85)){
      if(this.wanted.length)this.cover([]);
      return;
    }
    const now=performance.now(),p=this.last;
    if(p&&now-p.at<85&&p.region===cam.region&&Math.hypot(cam.x-p.x,cam.y-p.y)*cam.scale<155&&Math.abs(Math.log(cam.scale/p.scale))<.32)return;
    this.load(cam,change).catch(()=>{});
  }
  async load(cam,change){
    if(this.disposed||cam.region==='canarias'||cam.scale<(navigator.connection?.saveData?level:3.85))return;
    this.change=change;
    const previous=this.last,now=performance.now();
    const update=!previous||now-previous.at>10000;
    this.last={x:cam.x,y:cam.y,scale:cam.scale,region:cam.region,at:now};
    if(!this.index){
      if(this.task)return this.task;
      this.task=fetch(file('red/atlas/calles/index.json')).then(r=>r.ok?r.json():{}).then(index=>{
        this.index=index;
        if(!this.disposed)this.load(cam,this.change);
      }).finally(()=>{this.task=null});
      return this.task;
    }
    const keys=streetKeys(cam,this.index,this.compact);
    if(!update&&this.wanted.length===keys.length&&keys.every((k,i)=>this.wanted[i]===k))return;
    if(keys.length)this.open();
    this.cover(keys);
  }
  cover(keys){
    this.wanted=keys;
    if(this.worker)this.worker.postMessage({keys,compact:this.compact});
    else this.plans?.cover(keys,this.compact);
  }
  submit(job){
    if(this.running){this.pending=job;return}
    this.running=job;
    const {frame,grid}=job;
    if(this.worker){
      const req={frame};
      if(this.lastGrid!==grid){
        req.grid=geometry(grid);this.lastGrid=grid;
      }
      this.worker.postMessage(req);
    }else{
      this.timer=setTimeout(()=>{
        if(this.disposed)return;
        const latest=this.pending||job;
        this.running=latest;this.pending=null;
        const result=paint(this.plans.tiles.values(),latest.frame,latest.grid);
        this.receive(result);
      },0);
    }
  }
  draw(ctx,c,view,st,night,quick){
    this.labels=[];
    if(st.layer==='aerial'||st.streets===false||this.disposed)return;
    if(c.scale<level)return this.preview.draw(ctx,c,view,night,quick);
    const layer=st.layer==='altitude'?'altitude':'atlas',revision=this.revision;
    const grid=c.factor?grids.get(c.liveCam||c):null;
    const sheet=this.sheet;
    const valid=s=>s&&s.layer===layer&&s.night===night&&s.revision===revision&&
      (quick||!Object.hasOwn(s,'grid')||s.grid===grid)&&layerFit(s,c,quick);
    if((!quick||this.worker)&&this.loaded.size&&!valid(sheet)&&!valid(this.pending?.frame||this.running?.frame)){
      const pad=Math.ceil((c.bleed||180)+Math.min(132,Math.min(c.w,c.h)*.14));
      const pixels=(c.w+2*pad)*(c.h+2*pad);
      const ratio=Math.min(devicePixelRatio||1,this.compact?1.26:1.75,Math.sqrt((this.compact?1850000:3750000)/pixels));
      const frame={camera:capture(c),view:c.bounds(pad),night,layer,pad,ratio,revision,keys:[...this.loaded.keys()]};
      this.submit({frame,grid});
    }
    const early=()=>{
      this.preview.draw(ctx,c,view,night,quick);
      if(layer==='atlas')this.district?.draw(ctx,c,night);
    };
    if(!sheet||sheet.features===0||sheet.camera.region!==c.region||sheet.night!==night||sheet.layer!==layer)return early();
    const k=sheet.camera,zoom=c.scale/k.scale;
    if(zoom<.45||zoom>2.65||c.x>sheet.view.e||c.x<sheet.view.w||c.y>sheet.view.s||c.y<sheet.view.n)return early();
    const m=drift(k,c),p=sheet.pad;
    if(!m)return early();
    if(!centerReady(sheet,c,this.index))early();
    ctx.save();ctx.transform(...m);
    ctx.globalAlpha*=Math.min(1,(zoom-.28)*3,(4.5-zoom)*.67);
    ctx.drawImage(sheet.image,-p,-p,k.w+2*p,k.h+2*p);
    ctx.restore();
    if(quick||zoom<.72||zoom>1.38)return;
    this.labels=sheet.labels.map(({x,y,a,...data})=>({
      ...data,x:m[0]*x+m[2]*y+m[4],y:m[1]*x+m[3]*y+m[5],
      a:a===0?0:Math.atan2(m[1]*Math.cos(a)+m[3]*Math.sin(a),m[0]*Math.cos(a)+m[2]*Math.sin(a))
    })).filter(r=>r.x>=0&&r.x<=c.w&&r.y>=0&&r.y<=c.h);
  }
  annotate(ctx,space,night){
    if(!this.labels?.length)return;
    ctx.save();
    let n=0;
    for(const {x,y,a,title,type} of this.labels){
      const road=type===1;
      ctx.font=road?'540 10.5px Inter':'italic 520 13.2px Literaria';
      const w=ctx.measureText(title).width,h=13;
      const bw=Math.abs(w*Math.cos(a))+Math.abs(h*Math.sin(a)),bh=Math.abs(h*Math.cos(a))+Math.abs(w*Math.sin(a));
      if(!space.register(x-bw/2-5,y-bh/2-6,bw+10,bh+12))continue;
      ctx.save();
      ctx.translate(x,y);ctx.rotate(a);
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
      ctx.lineWidth=3.1;ctx.strokeStyle=night?'#132233ec':'#f7f3e4ed';
      ctx.fillStyle=night?'#d7e3de':type===6?'#315937':type===4||type===5?'#26596a':'#454538';
      ctx.strokeText(title,0,0);ctx.fillText(title,0,0);ctx.restore();
      if(++n>=22)break;
    }
    ctx.restore();
  }
  dispose(){
    clearTimeout(this.timer);
    this.disposed=true;this.preview.dispose();this.plans?.dispose();this.worker?.terminate();
    this.sheet?.image.close?.();
    this.running=this.pending=this.sheet=this.lastGrid=null;
    this.loaded.clear();this.labels=[];this.change=null;
  }
}
