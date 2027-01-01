// Antes de pedir el callejero vectorial basta una única hoja del acceso.
// La selección sigue al ratón o al centro de los dos dedos, incluso cuando
// la ciudad no está todavía en el centro de la cámara.
import {file,clamp} from './geo.js';
const root='red/atlas/calles/avance/';
const dist=(a,x,y)=>Math.hypot(a.x-x,a.y-y);
export class StreetPreview{
  constructor(compact){
    this.limit=compact?2:4;this.pages=new Map();
  }
  open(){
    if(!this.index&&!navigator.connection?.saveData){
      this.index=fetch(file(root+'index.json'),{priority:'low'}).then(r=>r.ok?r.json():null).catch(()=>null);
    }
    return this.index;
  }
  async seek(cam,changed,cursor){
    if(cam.region!=='peninsula'||cam.scale<1.17||this.disposed||navigator.connection?.saveData)return;
    const index=await this.open();
    if(!index||this.disposed)return;
    this.span=index.span;
    const [x,y]=cursor?cam.groundAt(...cursor,true):[cam.x,cam.y];
    let best,d=index.span*.48;
    for(const entry of index.pages){
      const offset=dist(entry,x,y);
      if(offset<d){best=entry;d=offset}
    }
    if(!best||this.loading?.id===best.id)return;
    if(this.pages.has(best.id)){
      const page=this.pages.get(best.id);
      this.pages.delete(best.id);this.pages.set(best.id,page);
      return;
    }
    if(this.loading&&dist(this.loading,x,y)<index.span*.68)return;
    this.loading?.ctrl.abort();
    const ctrl=new AbortController(),{signal}=ctrl;
    this.loading={...best,ctrl};
    try{
      const response=await fetch(file(root+best.id+'.webp')+'?v='+best.hash,{signal,priority:'low'});
      if(!response.ok||signal.aborted)return;
      const image=await createImageBitmap(await response.blob());
      if(signal.aborted||this.disposed){image.close();return}
      this.pages.set(best.id,{...best,image,at:performance.now()});
      while(this.pages.size>this.limit){
        const id=this.pages.keys().next().value;
        this.pages.get(id).image.close();this.pages.delete(id);
      }
      changed?.();
    }catch{
      // Sin hoja previa se conserva la cartografía local habitual.
    }finally{
      if(this.loading?.ctrl===ctrl)this.loading=null;
    }
  }
  draw(ctx,c,view,night,quick){
    const span=this.span;
    if(!span||!this.pages.size||c.region!=='peninsula'||c.scale<3.15)return;
    const r=span/2;
    let page,d=Infinity;
    for(const p of this.pages.values()){
      if(p.x+r<view.w||p.x-r>view.e||p.y+r<view.n||p.y-r>view.s)continue;
      const delta=dist(p,c.x,c.y);
      if(delta<d){page=p;d=delta}
    }
    if(!page)return;
    const x=page.x-r,y=page.y-r,w=Math.max(view.w,x),n=Math.max(view.n,y);
    const dx=Math.min(x+span,view.e)-w,dy=Math.min(y+span,view.s)-n;
    if(dx<=0||dy<=0)return;
    const k=page.image.width/span;
    ctx.save();
    const age=quick?clamp((performance.now()-page.at)/125,.25,1):1;
    ctx.globalAlpha*=age*clamp((c.scale-3.15)*.055,.03,night?.28:.78);
    ctx.translate(c.cx,c.cy);ctx.scale(c.scale,c.scale*c.ct);ctx.rotate(-c.bearing);
    ctx.drawImage(page.image,(w-x)*k,(n-y)*k,dx*k,dy*k,w-c.x,n-c.y,dx,dy);
    ctx.restore();
  }
  dispose(){
    this.disposed=true;this.loading?.ctrl.abort();this.loading=null;
    for(const page of this.pages.values())page.image.close();
    this.pages.clear();this.index=null;
  }
}
