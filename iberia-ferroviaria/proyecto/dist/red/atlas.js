import {toca} from '../complementos/turno.js';
import {Approach} from './aparicion.js';
import {Ink} from './tinta.js';
import {Glide,WheelMotion} from './movimiento.js';
import {threshold} from './enlace.js';
import {Streets} from './barrios.js';
import {Camera} from './camara.js';
import {Terrain,darkAt} from './relieve.js';
import {disk,line} from './carta.js';
import {rolling,flagLabel} from './signos.js';
import {RAD,regionFor,coordinates,distance,project,clamp,toLat,unproject} from './geo.js';
import {shortName} from './catalogo.js';
import {Trails} from './estela.js';

const make=(parent,cls)=>{
  const canvas=document.createElement('canvas');
  canvas.className=cls;canvas.setAttribute('aria-hidden','true');parent.append(canvas);
  return canvas.getContext('2d',{alpha:true,willReadFrequently:false});
};
const motion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const now=()=>performance.now();
const pxDist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const center=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
const hit=(r,x,y)=>{
  const b=r.box;
  return b&&x>=b[0]-3&&x<=b[0]+b[2]+3&&y>=b[1]-3&&y<=b[1]+b[3]+3||Math.hypot(x-r.x,y-r.y)<r.r;
};
const priority=p=>p?.type==='place'||p?.type==='pin'||p?.type==='waypoint';
export const STYLE_DEFAULT={layer:'atlas',light:'auto',grid:true,track:true,lines:true,trains:true,names:true,borders:true,towns:true,jobs:true,auto3d:true};
export class Atlas{
  constructor(el,cat,opts={},events={}){
    this.hidden=false;
    this.el=el;this.cat=cat;this.opts=opts;this.events=events;
    this.abort=new AbortController();this.disposed=false;
    this.data={};this.units=[];this.targets=[];this.movers=[];
    this.trails=new Trails();this.rate=0;this.ease=0;this.slow=0;this.inkCost=12;
    this.pointer=new Map();this.pinch=null;this.dirty=true;this.quick=false;
    this.canvas=make(el,'ink');
    this.ink=new Ink(this,make(el,'ink-stage'));this.top=make(el,'rolling');
    this.top.canvas.hidden=true;
    this.cam=new Camera(el.clientWidth||innerWidth,el.clientHeight||innerHeight);
    this.painter=this.ink.painter;this.streets=new Streets();
    this.streetChange=()=>{this.refreshInk=true;this.schedule()};
    this.style={...STYLE_DEFAULT,...opts.map};
    this.surface=new Terrain(el,this.cam,opts,{
      engine:engine=>events.engine?.(engine),
      change:what=>{
        if(what==='surface'){this.dirty=true;this.refreshInk=true}
        else this.detailDirty=true;
        this.schedule();
      },
    });
    const edge=this.edge=document.createElement('div');edge.className='atlas-edge';
    edge.setAttribute('aria-hidden','true');this.canvas.canvas.before(edge);
    this.approach=new Approach(this);
    this.overlay=document.createElement('div');this.overlay.className='map-tip';this.overlay.hidden=true;
    el.append(this.overlay);
    el.setAttribute('role','application');el.setAttribute('tabindex','0');
    el.setAttribute('aria-label','Atlas ferroviario interactivo. Arrastra para moverte. Usa la rueda o las teclas más y menos para acercarte. Pulsa inicio para ver toda la red.');
    this.bind();this.layout();
  }
  async open(state,paso=()=>{}){
    const fonts=Promise.allSettled(['600 12px Inter','italic 400 14px Literaria','500 13px Literaria'].map(f=>document.fonts.load(f)));
    this.surface.style=this.material();
    if(this.style.streets!==false)this.streets.preview.open();
    this.surface.dark=darkAt(this.minute??560,this.style.light);
    let hechas=0;const una=x=>{paso(++hechas/4);return x};
    await Promise.all([this.surface.open().then(una),this.painter.load().then(una),fonts.then(una)]);
    if(this.disposed)return;
    this.ready=true;
    if(state?.x!=null){
      if(state.region&&this.cam.region!==state.region)await this.surface.setRegion(state.region);
      this.cam.assign(state);this.surface.paint(true);
    }
    this.draw();
    this.loadDetails();
  }
  material(){
    return this.style.layer==='aerial'?'aerial':['schematic','gauge','vmax','power','people','access'].includes(this.style.layer)?'schematic':'atlas';
  }
  layout(){
    const c=this.cam;
    this.origin=null;
    c.resize(this.el.clientWidth||innerWidth,this.el.clientHeight||innerHeight);
    const dpr=this.dpr=Math.min(window.devicePixelRatio||1,this.opts.quality==='low'?1.25:2.08)*[1,1,.85,.72][this.ease];
    this.surface.ease=[1,.84,.74,.64][this.ease];this.inkCam=null;
    this.ink.layout(c.w,c.h,dpr);
    for(const ctx of [this.top]){
      ctx.canvas.width=Math.round(c.w*dpr);ctx.canvas.height=Math.round(c.h*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
    }
    if(this.ready){
      this.surface.resize();this.schedule(true);
    }
  }
  setStyle(patch){
    Object.assign(this.style,patch);
    const style=this.material(),dark=darkAt(this.minute??560,this.style.light);
    if(this.surface.style!==style){this.surface.style=style;this.detailDirty=true}
    if(this.surface.setDark(dark))this.detailDirty=true;
    this.dirty=true;
    this.schedule();
  }
  setData(data){
    this.data=data;
    this.refreshInk=true;this.schedule();
    this.el.classList.toggle('planning',!!data.focus?.planning);
  }
  setMargin(m){
    this.cam.setMargins(m);
    this.schedule();
  }
  setMinute(t){
    this.minute=t;
    const dark=darkAt(t,this.style.light);
    if(dark===this.lastDark)return;
    this.lastDark=dark;
    if(this.surface.setDark(dark)){this.detailDirty=true;return this.schedule()}
    this.dirty=true;
    // La tinta solo cambia al encender o apagar las luces, no en cada minuto del ocaso.
    this.queue(this.inkCam&&this.inkNight===this.nightStep(dark));
  }
  nightStep(d){return d>.42?1+Math.round(d*2):0}
  // Repinta solo el terreno y lleva la tinta a cuestas.
  queue(carry){
    if(carry)this.carryOnly??=true;else this.carryOnly=false;
    this.schedule();
  }
  // El mapa sigue a un tren: la tinta acompaña y se renueva de tarde en tarde.
  glide(fast){this.gliding=now();this.fastGlide=fast;this.dirty=true;this.schedule()}
  carry(){
    if(!this.ink.track())return false;
    this.ink.request();return true;
  }
  // Si el aparato no llega, se baja un punto la resolución del terreno antes que perder fluidez.
  pulse(ms){
    if(this.opts.quality==='high'||this.surface.software||ms>120)return;
    this.slow=clamp(this.slow+(ms>21?1:-1.5),0,120);
    if(this.slow>=100&&this.ease<3){this.ease++;this.slow=0;this.layout()}
  }
  setUnits(units,rate=0){
    this.units=units;this.trails.push(units,this.rate=rate,now());
    // Si la cámara ya espera un fotograma, el nuevo recuento viaja en él.
    // Así no se borra y dibuja dos veces el lienzo durante la simulación.
    if(!this.drawFrame&&!this.animation)this.trainFrame();
  }
  trainFrame(){
    if(!this.ready||this.disposed||this.hidden)return;
    const ctx=this.top,c=this.cam;
    const active=this.ink.veil||this.crosshair||this.marker||this.style.trains&&(this.units.length||this.trails.map.size);
    if(!active&&!this.hadTraffic)return;
    if(ctx.canvas.hidden===!!active)ctx.canvas.hidden=!active;
    this.hadTraffic=!!active;
    ctx.clearRect(0,0,c.w,c.h);
    if(this.ink.veil)this.ink.bearings.paint(ctx,this.ink.veil);
    if(this.style.trains)this.trails.draw(ctx,c,now(),this.surface.dark>.44);
    this.movers=this.style.trains?rolling(ctx,c,this.units,this.surface.dark>.44,this.quick,this.places,this.trails.window>0,this.rate>=100):[];
    if(this.crosshair){
      const [x,y]=c.screen(this.crosshair);
      disk(ctx,x,y,9,'#122637b9','#fff5d5',2);
      disk(ctx,x,y,4,'#ffb438');
    }
    if(this.marker){
      const [x,y]=c.screen(this.marker.point);
      disk(ctx,x,y,8.2,'#0e293cec','#fffbe7',1.9);disk(ctx,x,y,3.8,'#75eed4');
      if(this.marker.label)flagLabel(ctx,x,y-22,this.marker.label);
    }
  }
  draw(){
    if(!this.ready||this.disposed||this.hidden)return;
    if(this.approach.draw())return;
    const gliding=now()-(this.gliding||-1e4)<400,only=this.carryOnly;this.carryOnly=undefined;
    if(this.detailDirty||this.dirty){
      this.surface.paint(this.detailDirty,this.quick||gliding&&this.fastGlide);
      this.detailDirty=false;this.dirty=false;
    }
    if((this.quick||gliding)&&!this.approach.entry&&this.style.layer!=='aerial'&&this.style.streets!==false){
      this.streets.warm(this.cam,this.streetChange,this.pinch?.center||this.approach.cursor);
    }
    if(!this.approach.entry&&this.style.track!==false&&this.cam.scale>=(navigator.connection?.saveData?3.45:1.75))this.warmRails();
    if((this.quick||gliding||only)&&this.carry()){
      this.trainFrame();this.events.view?.(this.cam,this.surface,this.painter);return;
    }
    this.ink.draw();
  }
  schedule(ground=false){
    if(ground)this.dirty=true;
    if(this.drawFrame||this.disposed||this.hidden||!this.ready||this.wheelMotion&&this.animation)return;
    this.drawFrame=requestAnimationFrame(()=>{
      this.drawFrame=0;this.draw();
    });
  }
  change(quick=true){
    this.quick=quick;this.dirty=true;this.schedule();
    this.overlay.hidden=true;
    if(quick){
      toca(150);
      clearTimeout(this.timer);
      if(!this.pointer.size&&!this.wheelMotion)this.timer=setTimeout(()=>this.settle(),110);
    }
  }
  settle(){
    if(this.disposed||this.hidden)return;
    clearTimeout(this.timer);
    this.quick=false;this.schedule(true);
    this.loadDetails();this.events.settle?.(this.cam);
  }
  loadDetails(){
    if(!this.ready||this.hidden||this.disposed||this.approach.entry)return;
    this.surface.detail().catch(()=>{});
    if(this.style.streets!==false&&this.style.layer!=='aerial')this.streets.preview.seek(this.cam,this.streetChange);
    this.streets.load(this.cam,this.streetChange).catch(()=>{});
    if(this.cam.scale>=3.45)this.warmRails();
  }
  warmRails(){
    if(this.ink.press.worker)return this.ink.press.warm();
    if(!this.painter.railTask&&!this.painter.rails)this.painter.railDetails().then(()=>{
      if(this.painter.rails){this.refreshInk=true;this.schedule()}
    });
  }
  state(){return {...this.cam.state(),region:this.cam.region}}
  setHidden(hidden){
    this.hidden=hidden;
    if(hidden){
      this.interrupt();this.ink.cancel();this.ink.finish();this.surface.cancel();this.overlay.hidden=true;
    }else{
      // ResizeObserver ya conserva el tamaño cuando el visor está encima.
      // Con el mismo encuadre se reutiliza el mapa que hay tras la estación.
      if(this.cam.w!==(this.el.clientWidth||innerWidth)||this.cam.h!==(this.el.clientHeight||innerHeight))this.layout();
      this.settle();
    }
  }
  interrupt(){
    if(this.animation)cancelAnimationFrame(this.animation);
    this.animation=0;this.wheelMotion=null;clearTimeout(this.timer);this.approach.interrupt();
    this.overlay.hidden=true;
  }
  async region(id,reset=true){
    if(id===this.cam.region)return;
    this.interrupt();
    this.events.busy?.(true);
    try{
      await this.surface.setRegion(id);
      this.detailDirty=true;this.events.region?.(id);
      if(reset)this.settle();
    }finally{this.events.busy?.(false)}
  }
  animate(target,time=410,after){
    this.interrupt();
    const c=this.cam,from=c.state(),start=performance.now();
    if(time>=360){
      const d=Math.hypot((target.x??c.x)-c.x,(target.y??c.y)-c.y);
      const screens=d*Math.max(c.scale,target.scale||c.scale)/Math.min(c.w,c.h);
      const scale=Math.abs(Math.log((target.scale||c.scale)/c.scale));
      time=Math.max(time,Math.min(1260,285+Math.max(Math.log1p(screens)*135,scale*126)));
    }
    const step=now=>{
      if(this.disposed||this.hidden)return;
      const t=motion()||!time?1:clamp((now-start)/time,0,1);
      c.transition(target,t,from);
      if(t<1)this.rollingFrame();
      if(t<1)this.animation=requestAnimationFrame(step);
      else{
        this.animation=0;this.settle();after?.();
      }
    };
    this.animation=requestAnimationFrame(step);
  }
  home(time){this.animate(this.cam.home(true),time)}
  async fit(points,options={}){
    if(!points?.length||this.disposed)return;
    const region=regionFor(points[0]);
    if(region!==this.cam.region)await this.region(region,false);
    this.animate(this.cam.target(points,options),options.time??435,options.after);
  }
  center(point,scale=null,time=390){
    this.fit([point],{scale:scale??Math.max(this.cam.scale,11),time});
  }
  focusNode(node,scale){
    const c=this.cam;
    if(!node)return;
    if(node.stations?.length>1&&scale===undefined){
      this.fit(node.stations.map(coordinates),{maxScale:94});
    }else this.center(coordinates(node),scale??(node.plan?145:Math.max(c.scale,14)));
  }
  closest(px,py,dist,preferred=this.approach.preferred){
    const c=this.cam;
    let best=null,limit=dist+Math.min(168,c.w*.26);
    for(const p of this.cat.plans){
      // El acceso del plano y la posición del icono (horarios) no siempre
      // coinciden. En las estaciones contiguas manda el rótulo señalado.
      const n=this.cat.byCode[p.id],at=[px,py];
      let d=pxDist(c.screen([p.lon,p.lat]),at);
      if(n&&n.plan===p)d=Math.min(d,pxDist(c.screen([n.lon,n.lat]),at));
      if(p===preferred&&d<limit)return p;
      if(d<dist){best=p;dist=d}
    }
    return best;
  }
  tryEnter(px,py,preferred){
    const c=this.cam;
    this.approach.cursor=[px,py];this.approach.skip=null;this.approach.preferred=preferred;
    if(!this.style.auto3d||this.data.focus?.planning||this.approach.entry||c.scale<threshold(c))return;
    const candidate=this.closest(px,py,Math.max(68,Math.min(c.w,c.h)*.24));
    if(candidate)this.events.visit?.(candidate,'atlas');
  }
  zoom(mult,px=this.cam.cx,py=this.cam.cy){
    if(this.approach.zoom(mult,px,py))return;
    this.interrupt();
    this.events.manual?.();
    const preferred=mult>1&&this.cam.scale>24&&this.find(px,py,true)?.node.plan;
    this.cam.zoomAt(px,py,mult);
    if(mult<1){this.approach.cursor=[px,py];this.approach.preferred=null}
    this.change();
    if(mult>1)this.tryEnter(px,py,preferred);
  }
  scroll(mult,px=this.cam.cx,py=this.cam.cy){
    if(motion()||this.approach.entry||this.approach.returning||this.pointer.size)return this.zoom(mult,px,py);
    this.approach.zoom(mult,px,py);
    const c=this.cam;
    if(this.wheelMotion){
      const m=this.wheelMotion;
      // Si una etiqueta se recoloca bajo la rueda no hemos cambiado de
      // estación. Sólo un desplazamiento deliberado cambia el destino.
      if(Math.hypot(m.anchorX-px,m.anchorY-py)>20){
        m.anchorX=px;m.anchorY=py;
        m.hit=c.scale>24&&this.find(px,py,true)?.node.plan;
      }else if(!m.hit&&c.scale>24)m.hit=this.approach.tile?.plan||this.find(px,py,true)?.node.plan;
      m.add(mult,px,py);return;
    }
    const hit=c.scale>24&&this.find(px,py,true)?.node.plan;
    this.interrupt();this.events.manual?.();
    const m=this.wheelMotion=new WheelMotion(now()-12);
    m.anchorX=px;m.anchorY=py;m.hit=hit;m.add(mult,px,py);
    const step=t=>{
      if(this.wheelMotion!==m||this.hidden||this.disposed)return;
      const factor=m.step(t);
      c.zoomAt(m.px,m.py,factor);
      if(c.scale===c.minScale&&m.left<0||c.scale===c.maxScale&&m.left>0)m.left=0;
      if(factor>1)this.tryEnter(m.px,m.py,m.hit);
      else if(factor<1){this.approach.cursor=[m.px,m.py];this.approach.preferred=null}
      // tryEnter puede haber cedido el gesto a la estación.
      if(this.wheelMotion!==m)return;
      this.rollingFrame();
      if(m.left)this.animation=requestAnimationFrame(step);
      else{this.wheelMotion=null;this.animation=0;this.change()}
    };
    this.animation=requestAnimationFrame(step);
  }
  rollingFrame(){
    // Ya estamos en un requestAnimationFrame. Volver a encolar draw aquí
    // daría siempre un fotograma de retraso con respecto al puntero.
    if(this.drawFrame)cancelAnimationFrame(this.drawFrame);
    this.drawFrame=0;this.quick=true;this.dirty=true;this.draw();
  }
  coast(glide,t){
    const c=this.cam;
    if(!glide||motion()||this.data.focus?.planning||!glide.start(t,Math.min(c.w,c.h)))return this.settle();
    this.interrupt();
    const step=time=>{
      if(this.disposed||this.hidden)return;
      const [x,y,more]=glide.step(time);
      c.move(x,y);this.rollingFrame();
      if(more)this.animation=requestAnimationFrame(step);
      else{this.animation=0;this.settle()}
    };
    this.animation=requestAnimationFrame(step);
  }
  adopt(pointers){
    this.pointer.clear();this.click=null;
    for(const [id,p] of pointers){
      try{this.el.setPointerCapture(id);this.pointer.set(id,[p.x,p.y])}catch{}
    }
    const [a,b]=this.pointer.values();
    this.pinch=b?{center:center(a,b),dist:pxDist(a,b)}:null;
  }
  north(){this.animate({...this.cam.state(),bearing:Math.round(this.cam.bearing/(2*Math.PI))*Math.PI*2},300,()=>{this.cam.bearing=0;this.cam.update()})}
  tilt(d){this.animate({...this.cam.state(),pitch:d==null?(this.cam.pitch>=50*RAD?0:this.cam.pitch<17*RAD?28*RAD:54*RAD):d*RAD},255)}
  find(x,y,stations=false){
    const planning=this.data.focus?.planning;
    if(!stations&&!planning){
      for(let i=this.movers.length-1;i>=0;i--)if(hit(this.movers[i],x,y))return this.movers[i];
    }
    if(this.ink.veil>.5){
      const hits=this.ink.bearings.targets;
      for(let i=hits.length-1;i>=0;i--){
        const row=hits[i];if((!stations||row.node?.plan)&&hit(row,x,y))return row;
      }
      return null;
    }
    if(this.moved){
      const [a,b,d,e,f,g]=this.moved,det=a*e-b*d||1,u=x-f,v=y-g;
      x=(e*u-d*v)/det;y=(a*v-b*u)/det;
    }
    if(stations){
      // Durante el relevo de dos láminas el dedo puede seguir una placa que
      // se acaba de desplazar para dejar sitio a la estación contigua.
      // Prioridad al icono, luego al texto y en un pellizco al más próximo.
      let closest=null,dist=Infinity,label=null;
      for(const row of this.targets){
        if(!row.node?.plan)continue;
        const d=Math.hypot(row.x-x,row.y-y);
        if(d<dist){dist=d;closest=row}
        if(row.box&&hit(row,x,y))label=row;
      }
      if(dist<closest?.r)return closest;
      if(label)return label;
      return this.pointer.size>=2&&dist<28?closest:null;
    }
    for(let i=this.targets.length-1;i>=0;i--){
      const r=this.targets[i];if(!r.path&&hit(r,x,y))return r;
    }
    const ctx=this.canvas;
    ctx.lineWidth=this.cam.w<720?17:10;
    for(let i=this.targets.length-1;i>=0;i--){
      const r=this.targets[i];
      if(r.path&&(!planning||r.group)&&ctx.isPointInStroke(r.path,(x+this.ink.pad)*this.ink.dpr,(y+this.ink.pad)*this.ink.dpr))return r;
    }
    return null;
  }
  hint(x,y){
    const o=this.overlay,p=this.find(x,y),c=this.cam;
    this.el.classList.toggle('active-point',!!p);
    const ll=c.pick(x,y);
    this.events.pointer?.(ll,this.surface.raw(...project(ll)));
    const detail=this.events.tooltip?.(p,ll);
    const n=p?.node;
    const label=detail??(n?(n.name+(n.plan?', visita 3D':'')):p?.service?.name||p?.unit?.label||p?.job?.name);
    if(!label||this.quick){o.hidden=true;return}
    o.textContent=label;o.hidden=false;
    o.style.left=Math.max(8,Math.min(c.w-o.offsetWidth-8,x+13))+'px';
    o.style.top=(y<70?y+21:y-o.offsetHeight-16)+'px';
  }
  bind(){
    const el=this.el,c=this.cam;
    const on=(t,f,o)=>el.addEventListener(t,f,{signal:this.abort.signal,...o});
    const coords=e=>{
      // Durante una rueda o un arrastre todo el atlas permanece inmóvil en
      // la página. Leer el layout tras mover las capas fuerza un repintado.
      if(!this.origin||!this.pointer.size&&!this.wheelMotion)this.origin=el.getBoundingClientRect();
      const rect=this.origin;
      return [e.clientX-rect.left,e.clientY-rect.top];
    };
    // Los dos pointermove llegan por separado. Muestra el gesto conjunto
    // una vez por fotograma y conserva el icono que había entre los dedos.
    const pinch=()=>{
      this.pinchFrame=0;
      if(this.disposed||this.hidden||!this.pinch||this.pointer.size<2)return;
      const [a,b]=this.pointer.values(),cen=center(a,b),d=pxDist(a,b),old=this.pinch;
      const preferred=old.preferred||(c.scale>24&&this.find(...old.center,true)?.node.plan);
      const dx=cen[0]-old.center[0],dy=cen[1]-old.center[1];
      if(this.approach.entry&&Math.abs(d-old.dist)<1.25){
        if(dx||dy)this.approach.drag(dx,dy,false);
        old.center=cen;return;
      }
      const mult=d/Math.max(1,old.dist);
      this.pinch={center:cen,dist:d,preferred};
      if(this.approach.zoom(mult,...cen))return;
      this.interrupt();
      c.move(dx,dy);c.zoomAt(...cen,mult);
      if(d>old.dist)this.tryEnter(...cen,preferred);
      this.change();
    };
    const dragMove=e=>{
      if(this.hidden||!this.ready||this.disposed)return;
      const p=coords(e);
      if(!this.pointer.has(e.pointerId)){
        if(!this.quick&&!this.approach.entry&&e.pointerType==='mouse'&&!this.pointer.size)this.hint(...p);
        return;
      }
      const prev=this.pointer.get(e.pointerId);
      this.pointer.set(e.pointerId,p);
      if(this.pointer.size>1){
        this.click=this.inertia=null;
        if(!this.pinchFrame)this.pinchFrame=requestAnimationFrame(pinch);
        return;
      }
      if(this.approach.entry){this.approach.drag(p[0]-prev[0],p[1]-prev[1],this.adjust);return}
      if(this.click&&pxDist(this.click.p,p)<4)return;
      if(this.click){this.click=null;this.events.manual?.()}
      this.approach.cursor=null;this.approach.preferred=null;
      const dx=p[0]-prev[0],dy=p[1]-prev[1];
      if(this.adjust){
        c.bearing-=dx*.006;c.pitch+=dy*.0045;c.update();
      }else{
        c.move(dx,dy);
        this.inertia?.push(dx,dy,e.timeStamp);
      }
      this.change();
    };
    on('pointerdown',e=>{
      if(this.hidden||!this.ready||e.button>2)return;
      if(!this.approach.entry)this.interrupt();
      el.setPointerCapture(e.pointerId);
      const p=coords(e);this.pointer.set(e.pointerId,p);
      this.adjust=e.button===2||e.button===1||e.shiftKey;
      this.inertia=!this.adjust&&this.pointer.size===1&&!this.approach.entry?new Glide(e.timeStamp):null;
      this.click=!this.approach.entry&&this.pointer.size===1&&e.button===0?{p,time:performance.now()}:null;
      if(this.pointer.size===2){
        this.events.manual?.();
        const [a,b]=this.pointer.values();
        const origin=center(a,b);
        this.pinch={center:origin,dist:pxDist(a,b),preferred:c.scale>24&&this.find(...origin,true)?.node.plan};
      }
    });
    on('pointermove',dragMove);
    const up=e=>{
      if(!this.pointer.has(e.pointerId))return;
      if(this.pinchFrame){cancelAnimationFrame(this.pinchFrame);pinch()}
      this.pointer.delete(e.pointerId);
      if(el.hasPointerCapture(e.pointerId))el.releasePointerCapture(e.pointerId);
      if(this.pointer.size<2)this.pinch=null;
      if(this.pointer.size>0)return;
      const p=coords(e);this.overlay.hidden=true;
      if(this.click&&e.type==='pointerup'){
        const item=this.find(...p),pt=c.pick(...p),at=performance.now();
        if(this.lastTap&&at-this.lastTap.time<295&&pxDist(p,this.lastTap.p)<12&&!this.data.focus?.planning){
          if(item?.node?.plan)this.events.visit?.(item.node.plan);
          else this.scroll(2.2,...p);
          this.lastTap=null;
        }else{
          this.lastTap={time:at,p};
          this.events.select?.(item,pt,e);
        }
        if(this.quick&&!this.approach.entry&&!this.animation)this.settle();
      }else if(!this.approach.entry)this.coast(e.type==='pointerup'?this.inertia:null,e.timeStamp);
      this.inertia=null;
      this.click=null;
    };
    on('pointercancel',up);on('pointerup',up);on('lostpointercapture',up);
    on('pointerleave',()=>{this.overlay.hidden=true;this.events.pointer?.(null)});
    on('wheel',e=>{
      if(this.hidden||!this.ready)return;
      e.preventDefault();
      const p=coords(e),dy=e.deltaY*(e.deltaMode===1?20:1);
      if(e.shiftKey&&!this.approach.entry){this.interrupt();c.pitch+=dy*.003;c.update();this.change()}
      else if(dy)this.scroll(Math.exp(-clamp(dy,-300,300)*(e.ctrlKey?.009:.00254)),...p);
    },{passive:false});
    on('contextmenu',e=>e.preventDefault());
    on('keydown',e=>{
      if(this.hidden||this.approach.entry||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||!this.ready)return;
      const move=([x,y])=>{this.interrupt();c.move(x,y);this.change()};
      const actions={'+':()=>this.scroll(1.46),'=':()=>this.scroll(1.46),'-':()=>this.scroll(1/1.46),
        Home:()=>this.home(),ArrowLeft:()=>move([55,0]),ArrowRight:()=>move([-55,0]),
        ArrowUp:()=>move([0,55]),ArrowDown:()=>move([0,-55]),n:()=>this.north(),t:()=>this.tilt()};
      if(actions[e.key]){e.preventDefault();e.stopPropagation();actions[e.key]()}
    });
    this.resizeObserver=new ResizeObserver(()=>this.layout());this.resizeObserver.observe(this.el);
  }
  dispose(){
    this.disposed=true;this.interrupt();cancelAnimationFrame(this.drawFrame);cancelAnimationFrame(this.pinchFrame);
    this.abort.abort();this.resizeObserver?.disconnect();
    this.approach.dispose();this.edge.remove();this.ink.dispose();this.streets.dispose();this.surface.dispose();this.canvas.canvas.remove();this.top.canvas.remove();this.overlay.remove();
    this.pointer.clear();this.painter.rails=null;
  }
}
