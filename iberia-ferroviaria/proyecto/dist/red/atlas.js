import {Approach} from './aparicion.js';
import {toca} from '../complementos/turno.js';
import {threshold} from './enlace.js';
import {communityLayer} from './demografia.js';
import {Streets} from './barrios.js';
import {Camera} from './camara.js';
import {Terrain,darkAt} from './relieve.js';
import {Cartographer,Collision,disk,line} from './carta.js';
import {networkLines,focusRoutes,assignCitySigns,surveyPins,rolling,flagLabel} from './signos.js';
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
    this.canvas=make(el,'ink');this.top=make(el,'rolling');
    this.cam=new Camera(el.clientWidth||innerWidth,el.clientHeight||innerHeight);
    this.painter=new Cartographer(cat);this.streets=new Streets();
    this.style={...STYLE_DEFAULT,...opts.map};
    this.surface=new Terrain(el,this.cam,opts,{
      engine:engine=>events.engine?.(engine),
      change:what=>{if(what==='relief')this.dirty=true;else this.detailDirty=true;this.schedule()},
    });
    this.approach=new Approach(this);
    this.overlay=document.createElement('div');this.overlay.className='map-tip';this.overlay.hidden=true;
    el.append(this.overlay);
    el.setAttribute('role','application');el.setAttribute('tabindex','0');
    el.setAttribute('aria-label','Atlas ferroviario interactivo. Arrastra para moverte. Usa la rueda o las teclas más y menos para acercarte. Pulsa inicio para ver toda la red.');
    this.bind();this.layout();
  }
  async open(state){
    const fonts=Promise.allSettled(['600 12px Inter','italic 400 14px Literaria','500 13px Literaria'].map(f=>document.fonts.load(f)));
    this.surface.style=this.material();
    this.surface.dark=darkAt(this.minute??560,this.style.light);
    await Promise.all([this.surface.open(),this.painter.load(),fonts]);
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
    c.resize(this.el.clientWidth||innerWidth,this.el.clientHeight||innerHeight);
    const dpr=this.dpr=Math.min(window.devicePixelRatio||1,this.opts.quality==='low'?1.25:2.08)*[1,1,.85,.72][this.ease];
    this.surface.ease=[1,.84,.74,.64][this.ease];this.inkCam=null;
    for(const ctx of [this.canvas,this.top]){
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
    this.schedule();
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
  // Transformación que lleva la tinta ya dibujada a la posición actual de la cámara.
  drift(){
    const k=this.inkCam,c=this.cam;
    if(!k||k.region!==c.region||k.w!==c.w||k.h!==c.h)return null;
    const [o,p,q]=k.corners.map(([x,y])=>c.xy(x,y,k.height));
    return [(p[0]-o[0])/c.w,(p[1]-o[1])/c.w,(q[0]-o[0])/c.h,(q[1]-o[1])/c.h,o[0],o[1]];
  }
  carry(){
    const m=this.drift();if(!m)return false;
    const c=this.cam,scale=Math.hypot(m[0],m[1]),edge=.075;
    const x=c.w/2*m[0]+c.h/2*m[2]+m[4]-c.w/2,y=c.w/2*m[1]+c.h/2*m[3]+m[5]-c.h/2;
    const away=Math.abs(x)>c.w*edge||Math.abs(y)>c.h*edge||scale<.86||scale>1.24||Math.abs(m[1])>.06||Math.abs(m[3]/scale-1)>.12;
    // Nunca se gasta en tinta más de un tercio del tiempo.
    if(away&&now()-this.inkAt>this.inkCost*2.2)return false;
    this.canvas.canvas.style.transform=`matrix(${m.map(v=>+v.toFixed(5)).join(',')})`;
    this.moved=m;return true;
  }
  mark(){
    const c=this.cam;
    this.inkCam={region:c.region,w:c.w,h:c.h,height:c.factor?c.h0/c.factor:0,corners:[[0,0],[c.w,0],[0,c.h]].map(p=>c.groundAt(...p,true))};
    this.canvas.canvas.style.transform='';this.moved=null;
  }
  // Si el aparato no llega, se baja un punto la resolución del terreno antes que perder fluidez.
  pulse(ms){
    if(this.opts.quality==='high'||this.surface.software||ms>120)return;
    this.slow=clamp(this.slow+(ms>21?1:-1.5),0,120);
    if(this.slow>=100&&this.ease<3){this.ease++;this.slow=0;this.layout()}
  }
  setUnits(units,rate=0){
    this.units=units;this.trails.push(units,this.rate=rate,now());
    this.trainFrame();
  }
  trainFrame(){
    if(!this.ready||this.disposed||this.hidden)return;
    const ctx=this.top,c=this.cam;
    ctx.clearRect(0,0,c.w,c.h);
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
    const c=this.cam,ctx=this.canvas,v=c.bounds(40),painter=this.painter;
    if(!c.w||!c.h)return;
    if((this.quick||gliding||only)&&this.carry()){
      this.trainFrame();this.events.view?.(c,this.surface,this.painter);return;
    }
    const begin=now(),style=this.style,data=this.data,night=this.surface.dark>.42,quick=this.quick&&this.inkCost>15;
    const labels=new Collision(),targets=this.targets=[];
    for(const r of this.events.obstacles?.()||[])labels.register(...r,true);
    ctx.clearRect(0,0,c.w,c.h);
    painter.background(ctx,c,v,style,night,quick);
    this.streets.draw(ctx,c,v,style,night,quick);
    communityLayer(ctx,c,v,style,data,targets,quick);
    const thematic=style.layer==='people'||style.layer==='access';
    ctx.save();
    if(thematic)ctx.globalAlpha=.5;
    painter.railways(ctx,c,v,data.net,style,night,quick);
    ctx.restore();
    networkLines(ctx,c,v,data,style,night,quick,targets);
    focusRoutes(ctx,c,v,data,night,quick,targets);
    this.approach.cut(ctx,c);
    this.places=assignCitySigns(ctx,c,labels,this.cat,data,style,night,quick,targets,v,this.surface.dark);
    if(style.names!==false&&!quick)painter.placeNames(ctx,c,labels,night);
    if(style.names!==false&&!quick)this.streets.annotate(ctx,labels,night);
    surveyPins(ctx,c,data,targets,labels);
    this.mark();this.inkAt=now();this.inkNight=this.nightStep(this.surface.dark);
    this.inkCost+=(this.inkAt-begin-this.inkCost)*.3;
    this.trainFrame();
    this.events.view?.(c,this.surface,this.painter);
  }
  schedule(ground=false){
    if(ground)this.dirty=true;
    if(this.drawFrame||this.disposed||this.hidden||!this.ready)return;
    this.drawFrame=requestAnimationFrame(()=>{
      this.drawFrame=0;this.draw();
    });
  }
  change(quick=true){
    this.quick=quick;this.dirty=true;this.schedule();
    this.overlay.hidden=true;
    if(quick){
      toca(240);
      clearTimeout(this.timer);
      this.timer=setTimeout(()=>this.settle(),220);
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
    this.streets.load(this.cam,()=>this.schedule()).catch(()=>{});
    if(this.cam.scale>=3.45&&!this.painter.rails)this.painter.railDetails().then(()=>this.schedule());
  }
  state(){return {...this.cam.state(),region:this.cam.region}}
  setHidden(hidden){
    this.hidden=hidden;
    if(hidden){
      this.interrupt();this.surface.cancel();this.overlay.hidden=true;
    }else{
      this.layout();this.settle();
    }
  }
  interrupt(){
    if(this.animation)cancelAnimationFrame(this.animation);
    this.animation=0;clearTimeout(this.timer);this.approach.interrupt();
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
    const step=now=>{
      if(this.disposed||this.hidden)return;
      const t=motion()||!time?1:clamp((now-start)/time,0,1);
      c.transition(target,t,from);this.quick=t<1;this.dirty=true;
      this.schedule();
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
    if(this.moved){
      const [a,b,d,e,f,g]=this.moved,det=a*e-b*d||1,u=x-f,v=y-g;
      x=(e*u-d*v)/det;y=(a*v-b*u)/det;
    }
    for(let i=this.targets.length-1;i>=0;i--){
      const r=this.targets[i];if(!r.path&&(!stations||r.node?.plan)&&hit(r,x,y))return r;
    }
    if(stations)return null;
    const ctx=this.canvas;
    ctx.lineWidth=this.cam.w<720?17:10;
    for(let i=this.targets.length-1;i>=0;i--){
      const r=this.targets[i];
      if(r.path&&(!planning||r.group)&&ctx.isPointInStroke(r.path,x*this.dpr,y*this.dpr))return r;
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
    const label=detail??(n?(n.name+(n.plan?' · Visita 3D':'')):p?.service?.name||p?.unit?.label||p?.job?.name);
    if(!label||this.quick){o.hidden=true;return}
    o.textContent=label;o.hidden=false;
    o.style.left=Math.max(8,Math.min(c.w-o.offsetWidth-8,x+13))+'px';
    o.style.top=(y<70?y+21:y-o.offsetHeight-16)+'px';
  }
  bind(){
    const el=this.el,c=this.cam;
    const on=(t,f,o)=>el.addEventListener(t,f,{signal:this.abort.signal,...o});
    const coords=e=>[e.clientX-el.getBoundingClientRect().left,e.clientY-el.getBoundingClientRect().top];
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
        if(!this.approach.entry&&e.pointerType==='mouse'&&!this.pointer.size)this.hint(...p);
        return;
      }
      const prev=this.pointer.get(e.pointerId);
      this.pointer.set(e.pointerId,p);
      if(this.pointer.size>1){
        this.click=null;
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
      }else c.move(dx,dy);
      this.change();
    };
    on('pointerdown',e=>{
      if(this.hidden||!this.ready||e.button>2)return;
      if(!this.approach.entry)this.interrupt();
      el.setPointerCapture(e.pointerId);
      const p=coords(e);this.pointer.set(e.pointerId,p);
      this.adjust=e.button===2||e.button===1||e.shiftKey;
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
          else this.zoom(2.2,...p);
          this.lastTap=null;
        }else{
          this.lastTap={time:at,p};
          this.events.select?.(item,pt,e);
        }
      }else if(!this.approach.entry)this.settle();
      this.click=null;
    };
    on('pointercancel',up);on('pointerup',up);on('lostpointercapture',up);
    on('pointerleave',()=>{this.overlay.hidden=true;this.events.pointer?.(null)});
    on('wheel',e=>{
      if(this.hidden||!this.ready)return;
      e.preventDefault();
      const p=coords(e),dy=e.deltaY*(e.deltaMode===1?20:1);
      if(e.shiftKey&&!this.approach.entry){this.interrupt();c.pitch+=dy*.003;c.update();this.change()}
      else this.zoom(Math.exp(-clamp(dy,-300,300)*(e.ctrlKey?.009:.00254)),...p);
    },{passive:false});
    on('contextmenu',e=>e.preventDefault());
    on('keydown',e=>{
      if(this.hidden||this.approach.entry||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||!this.ready)return;
      const move=([x,y])=>{this.interrupt();c.move(x,y);this.change()};
      const actions={'+':()=>this.zoom(1.46),'=':()=>this.zoom(1.46),'-':()=>this.zoom(1/1.46),
        Home:()=>this.home(),ArrowLeft:()=>move([55,0]),ArrowRight:()=>move([-55,0]),
        ArrowUp:()=>move([0,55]),ArrowDown:()=>move([0,-55]),n:()=>this.north(),t:()=>this.tilt()};
      if(actions[e.key]){e.preventDefault();e.stopPropagation();actions[e.key]()}
    });
    this.resizeObserver=new ResizeObserver(()=>this.layout());this.resizeObserver.observe(this.el);
  }
  dispose(){
    this.disposed=true;this.interrupt();cancelAnimationFrame(this.drawFrame);cancelAnimationFrame(this.pinchFrame);
    this.abort.abort();this.resizeObserver?.disconnect();
    this.approach.dispose();this.streets.dispose();this.surface.dispose();this.canvas.canvas.remove();this.top.canvas.remove();this.overlay.remove();
    this.pointer.clear();this.painter.rails=null;
  }
}
