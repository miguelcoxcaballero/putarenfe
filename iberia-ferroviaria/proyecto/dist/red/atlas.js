import {communityLayer} from './demografia.js';
import {Streets} from './barrios.js';
import {Camera} from './camara.js';
import {Terrain,darkAt} from './relieve.js';
import {Cartographer,Collision,disk,line} from './carta.js';
import {networkLines,focusRoutes,assignCitySigns,surveyPins,rolling,flagLabel} from './signos.js';
import {RAD,regionFor,coordinates,distance,project,clamp,toLat,unproject} from './geo.js';
import {shortName} from './catalogo.js';

const make=(parent,cls)=>{
  const canvas=document.createElement('canvas');
  canvas.className=cls;canvas.setAttribute('aria-hidden','true');parent.append(canvas);
  return canvas.getContext('2d',{alpha:true,willReadFrequently:cls==='ink'});
};
const motion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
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
    this.el=el;this.cat=cat;this.opts=opts;this.events=events;
    this.abort=new AbortController();this.disposed=false;
    this.data={};this.units=[];this.targets=[];this.movers=[];
    this.pointer=new Map();this.pinch=null;this.dirty=true;this.quick=false;
    this.canvas=make(el,'ink');this.top=make(el,'rolling');
    this.cam=new Camera(el.clientWidth||innerWidth,el.clientHeight||innerHeight);
    this.painter=new Cartographer(cat);this.streets=new Streets();
    this.style={...STYLE_DEFAULT,...opts.map};
    this.surface=new Terrain(el,this.cam,opts,{
      engine:engine=>events.engine?.(engine),
      change:what=>{this.detailDirty=true;this.schedule()},
    });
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
    const dpr=this.dpr=Math.min(window.devicePixelRatio||1,this.opts.quality==='low'?1.25:2.08);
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
    if(this.surface.style!==style||this.surface.dark!==dark){
      this.surface.style=style;this.surface.dark=dark;this.detailDirty=true;
    }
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
    if(this.surface.dark!==dark){
      this.surface.dark=dark;this.detailDirty=true;this.schedule();
    }
  }
  setUnits(units){
    this.units=units;
    this.trainFrame();
  }
  trainFrame(){
    if(!this.ready||this.disposed||this.hidden)return;
    const ctx=this.top,c=this.cam;
    ctx.clearRect(0,0,c.w,c.h);
    this.movers=this.style.trains?rolling(ctx,c,this.units,this.surface.dark>.44,this.quick,this.places):[];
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
    if(this.detailDirty||this.dirty){
      this.surface.paint(this.detailDirty,this.quick);
      this.detailDirty=false;this.dirty=false;
    }
    const c=this.cam,ctx=this.canvas,v=c.bounds(40),painter=this.painter;
    const style=this.style,data=this.data,night=this.surface.dark>.42,quick=this.quick;
    if(!c.w||!c.h)return;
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
    this.places=assignCitySigns(ctx,c,labels,this.cat,data,style,night,quick,targets,v,this.surface.dark);
    if(style.names!==false&&!quick)painter.placeNames(ctx,c,labels,night);
    if(style.names!==false&&!quick)this.streets.annotate(ctx,labels,night);
    surveyPins(ctx,c,data,targets,labels);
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
      clearTimeout(this.timer);
      this.timer=setTimeout(()=>this.settle(),165);
    }
  }
  settle(){
    if(this.disposed||this.hidden)return;
    clearTimeout(this.timer);
    this.quick=false;this.schedule(true);
    this.loadDetails();this.events.settle?.(this.cam);
  }
  loadDetails(){
    if(!this.ready||this.hidden||this.disposed)return;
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
    this.animation=0;clearTimeout(this.timer);clearTimeout(this.enterDelay);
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
  canEnter(px,py){
    if(!this.style.auto3d||this.data.focus?.planning||this.enterLock||this.cam.scale<173)return null;
    const c=this.cam;
    let best=null,dist=Math.max(68,Math.min(c.w,c.h)*.24);
    for(const p of this.cat.plans){
      const screen=c.screen([p.lon,p.lat]);
      const d=pxDist(screen,[px,py]);
      if(d<dist){best=p;dist=d}
    }
    return best;
  }
  tryEnter(px,py){
    clearTimeout(this.enterDelay);
    const candidate=this.canEnter(px,py);
    if(!candidate)return;
    this.enterDelay=setTimeout(()=>{
      if(!this.disposed&&!this.hidden&&this.canEnter(px,py)?.id===candidate.id){
        this.enterLock=true;this.events.visit?.(candidate);
      }
    },315);
  }
  zoom(mult,px=this.cam.cx,py=this.cam.cy){
    this.interrupt();
    this.events.manual?.();
    this.cam.zoomAt(px,py,mult);
    if(mult<1)this.enterLock=false;
    this.change();
    if(mult>1)this.tryEnter(px,py);
  }
  north(){this.animate({...this.cam.state(),bearing:Math.round(this.cam.bearing/(2*Math.PI))*Math.PI*2},300,()=>{this.cam.bearing=0;this.cam.update()})}
  tilt(d){this.animate({...this.cam.state(),pitch:d==null?(this.cam.pitch>=50*RAD?0:this.cam.pitch<17*RAD?28*RAD:54*RAD):d*RAD},255)}
  find(x,y){
    const planning=this.data.focus?.planning;
    if(!planning){
      for(let i=this.movers.length-1;i>=0;i--)if(hit(this.movers[i],x,y))return this.movers[i];
    }
    for(let i=this.targets.length-1;i>=0;i--){
      const r=this.targets[i];if(!r.path&&hit(r,x,y))return r;
    }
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
    const dragMove=e=>{
      if(this.hidden||!this.ready||this.disposed)return;
      const p=coords(e);
      if(!this.pointer.has(e.pointerId)){
        if(e.pointerType==='mouse'&&!this.pointer.size)this.hint(...p);
        return;
      }
      const prev=this.pointer.get(e.pointerId);
      this.pointer.set(e.pointerId,p);
      if(this.pointer.size>1){
        this.click=null;
        const [a,b]=this.pointer.values();
        const cen=center(a,b),d=pxDist(a,b);
        if(this.pinch){
          c.move(cen[0]-this.pinch.center[0],cen[1]-this.pinch.center[1]);
          c.zoomAt(...cen,d/Math.max(1,this.pinch.dist));
          if(d>this.pinch.dist)this.tryEnter(...cen);else this.enterLock=false;
        }
        this.pinch={center:cen,dist:d};this.change();return;
      }
      if(this.click&&pxDist(this.click.p,p)<4)return;
      if(this.click){this.click=null;this.events.manual?.()}
      const dx=p[0]-prev[0],dy=p[1]-prev[1];
      if(this.adjust){
        c.bearing-=dx*.006;c.pitch+=dy*.0045;c.update();
      }else c.move(dx,dy);
      this.change();
    };
    on('pointerdown',e=>{
      if(this.hidden||!this.ready||e.button>2)return;
      this.interrupt();el.setPointerCapture(e.pointerId);
      const p=coords(e);this.pointer.set(e.pointerId,p);
      this.adjust=e.button===2||e.button===1||e.shiftKey;
      this.click=this.pointer.size===1&&e.button===0?{p,time:performance.now()}:null;
      if(this.pointer.size===2){
        this.events.manual?.();
        const [a,b]=this.pointer.values();
        this.pinch={center:center(a,b),dist:pxDist(a,b)};
      }
    });
    on('pointermove',dragMove);
    const up=e=>{
      if(!this.pointer.has(e.pointerId))return;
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
      }else this.settle();
      this.click=null;
    };
    on('pointercancel',up);on('pointerup',up);
    on('pointerleave',()=>{this.overlay.hidden=true;this.events.pointer?.(null)});
    on('wheel',e=>{
      if(this.hidden||!this.ready)return;
      e.preventDefault();
      const p=coords(e),dy=e.deltaY*(e.deltaMode===1?20:1);
      if(e.shiftKey){this.interrupt();c.pitch+=dy*.003;c.update();this.change()}
      else this.zoom(Math.exp(-clamp(dy,-300,300)*(e.ctrlKey?.009:.00254)),...p);
    },{passive:false});
    on('contextmenu',e=>e.preventDefault());
    on('keydown',e=>{
      if(this.hidden||e.altKey||e.ctrlKey||e.metaKey||!this.ready)return;
      const move=([x,y])=>{this.interrupt();c.move(x,y);this.change()};
      const actions={'+':()=>this.zoom(1.46),'=':()=>this.zoom(1.46),'-':()=>this.zoom(1/1.46),
        Home:()=>this.home(),ArrowLeft:()=>move([55,0]),ArrowRight:()=>move([-55,0]),
        ArrowUp:()=>move([0,55]),ArrowDown:()=>move([0,-55]),n:()=>this.north(),t:()=>this.tilt()};
      if(actions[e.key]){e.preventDefault();e.stopPropagation();actions[e.key]()}
    });
    this.resizeObserver=new ResizeObserver(()=>this.layout());this.resizeObserver.observe(this.el);
  }
  dispose(){
    this.disposed=true;this.interrupt();cancelAnimationFrame(this.drawFrame);
    this.abort.abort();this.resizeObserver?.disconnect();
    this.streets.dispose();this.surface.dispose();this.canvas.canvas.remove();this.top.canvas.remove();this.overlay.remove();
    this.pointer.clear();this.painter.rails=null;
  }
}
