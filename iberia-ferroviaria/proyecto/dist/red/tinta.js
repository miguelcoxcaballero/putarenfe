// La cartografía vectorial se dibuja fuera de la vista. Hasta terminarla,
// el compositor mueve la versión anterior con la misma cámara que el relieve.
import {drift,cssMatrix,registration} from './movimiento.js';
import {communityLayer} from './demografia.js';
import {Cartographer,Collision} from './carta.js';
import {Press} from './calcografia.js';
import {contains} from './relieve.js';
import {Bearings} from './referencia-rapida.js';
import {clamp} from './geo.js';
import {networkLines,focusRoutes,assignCitySigns,surveyPins} from './signos.js';

const idle=windowTimeout=>typeof requestIdleCallback==='function'?
  requestIdleCallback(windowTimeout,{timeout:45}):setTimeout(windowTimeout,0);
const stop=handle=>typeof cancelIdleCallback==='function'?cancelIdleCallback(handle):clearTimeout(handle);
const time=()=>performance.now();

export class Ink {
  constructor(atlas,buff){
    this.a=atlas;this.back=buff;
    this.painter=new Cartographer(atlas.cat);
    this.press=new Press(()=>{atlas.refreshInk=true;atlas.schedule()});
    this.bearings=new Bearings(atlas);this.veil=0;
  }
  layout(w,h,dpr){
    this.cancel();this.finish();this.press.release();this.resetGuide();
    // Una sola orla compartida por calles, vías y rótulos. No multiplica la
    // resolución del terreno. Se limita la memoria en pantallas retina.
    const generous=w>=740&&dpr<=1.5&&!(navigator.deviceMemory<=2);
    this.pad=this.a.cam.bleed=Math.round(generous?Math.min(348,Math.max(170,Math.min(w,h)*.432)):
      Math.min(205,Math.max(72,Math.min(w,h)*.225)));
    const pad=this.pad,W=w+pad*2,H=h+pad*2;
    const density=this.dpr=Math.min(dpr,Math.sqrt(5100000/(W*H)));
    for(const ctx of [this.a.canvas,this.back]){
      const el=ctx.canvas;
      el.width=Math.round(W*density);el.height=Math.round(H*density);
      Object.assign(el.style,{left:-pad+'px',top:-pad+'px',width:W+'px',height:H+'px',transform:''});
      ctx.setTransform(density,0,0,density,pad*density,pad*density);
    }
    this.back.canvas.style.opacity='0';
    this.a.inkCam=this.a.moved=null;
  }
  cancel(){
    if(!this.job)return;
    stop(this.job.handle);this.job=null;
    this.back.restore();
  }
  finish(){
    if(!this.fade)return;
    this.fade.old.cancel();this.fade.fresh.cancel();this.fade=null;
  }
  resetGuide(){
    cancelAnimationFrame(this.guideFrame);this.guideFrame=0;
    this.recovery=null;this.veil=this.strength=0;
    this.a.canvas.canvas.style.opacity=this.a.top.canvas.style.opacity;
    this.a.surface.underlay=false;
  }
  opacity(){
    const a=this.a,alpha=a.top.canvas.style.opacity;
    const value=this.veil?(Number(alpha||1)*(1-this.veil)).toFixed(3):alpha;
    if(a.canvas.canvas.style.opacity!==value)a.canvas.canvas.style.opacity=value;
  }
  guide(){
    const a=this.a,previous=this.veil;
    let k=this.strength;
    if(this.recovery){
      const t=clamp((time()-this.recovery.start)/142,0,1);
      if(t>=1)this.recovery=null;
      else{
        k=Math.max(k,this.recovery.from*(1-t*t*(3-2*t)));
        if(!this.guideFrame)this.guideFrame=requestAnimationFrame(()=>{
          this.guideFrame=0;
          if(!a.disposed&&!a.hidden){this.guide();a.trainFrame()}
        });
      }
    }
    if(k===previous)return;
    this.veil=k;this.opacity();
    const s=a.surface;
    if(s.underlay!==!!k){
      s.underlay=!!k;
      if(s.joined)s.fringe();
    }
  }
  track(){
    const a=this.a,m=drift(a.inkCam,a.cam);
    if(!m)return false;
    const z=Math.hypot(m[0],m[1]),dx=m[4]+a.cam.w*.5*(m[0]-1)+a.cam.h*.5*m[2];
    const now=time();
    if(this.lastScale&&now-this.lastAt<180&&Math.abs(Math.log(a.cam.scale/this.lastScale))>.088){
      a.surface.rushUntil=now+104;
    }
    this.lastScale=a.cam.scale;this.lastAt=now;
    const dy=m[5]+a.cam.h*.5*(m[3]-1)+a.cam.w*.5*m[1];
    const pan=Math.max(Math.abs(dx),Math.abs(dy))/Math.max(.5,z);
    // Al acercar, el papel ya cubre la pantalla. Reservar la guía para los
    // cambios de escala grandes evita componer dos mapas en un gesto corto.
    const bound=a.surface.joined?.733:.565;
    const zoom=z>=1?(Math.log(z)-bound)/.325:(-Math.log(z)-.316)/.326;
    this.strength=clamp(Math.max(zoom,(pan-this.pad*.83)/Math.max(58,this.pad*.52)),0,1);
    if(this.strength)this.finish();
    this.guide();
    // Durante una traslación pura se puede copiar píxel a píxel. Usar
    // el píxel físico más cercano evita que el texto oscile entre nítido
    // y borroso. No se redondean la cámara, los giros o la escala.
    let tx;
    if(a.surface.joined&&Math.abs(m[0]-1)+Math.abs(m[3]-1)+Math.abs(m[1])+Math.abs(m[2])<1e-7){
      const ratio=window.devicePixelRatio||1;
      tx='translate('+Math.round(m[4]*ratio)/ratio+'px,'+Math.round(m[5]*ratio)/ratio+'px)';
    }else tx=cssMatrix(m,this.pad);
    a.canvas.canvas.style.transform=this.veil>=1?'':tx;
    a.moved=m;
    if(this.fade){
      const old=drift(this.fade.key,a.cam);
      if(old)this.back.canvas.style.transform=cssMatrix(old,this.pad);
    }
    return true;
  }
  need(){
    const a=this.a,c=a.cam,m=a.moved;
    const joined=!!a.surface.joined;
    if(!m||a.refreshInk&&time()-a.inkAt>(joined?422:235))return true;
    const [u,v,,t]=m;
    // Cuánto margen se ve de verdad. Trasladar una lámina dentro de su orla
    // no exige volver a colocar las etiquetas. Ampliar no descubre bordes.
    const scale=Math.hypot(u,v),guard=Math.min(joined?30:56,this.pad*.42);
    return scale<(joined?.738:.796)||scale>(joined?1.86:1.58)||Math.abs(v)>.094||Math.abs(t/scale-1)>.143||
      !contains(m,c,this.pad-guard);
  }
  request(quick=true){
    if(this.job){
      if(!quick)this.a.refreshInk=true;
      return;
    }
    if(quick&&!this.need())return;
    if(quick&&this.veil===1&&time()<this.a.surface.rushUntil)return;
    if(quick&&this.fade&&time()-this.fade.start<54)return;
    this.finish();
    const a=this.a,c=Object.assign(Object.create(Object.getPrototypeOf(a.cam)),a.cam,{liveCam:a.cam});
    const job=this.job={cam:c,key:registration(c),time:0,passes:this.layer(c,quick,true)};
    a.refreshInk=false;
    const step=deadline=>{
      if(this.job!==job)return;
      if(a.hidden||a.disposed||c.region!==a.cam.region){this.cancel();return}
      if(Math.abs(Math.log(c.scale/a.cam.scale))>.55||
        Math.hypot(c.x-a.cam.x,c.y-a.cam.y)*a.cam.scale>this.pad*1.35){
        this.cancel();a.refreshInk=true;a.schedule();return;
      }
      const begin=time();
      let done=false;
      do{
        const pass=job.passes.next(job.result);job.result=undefined;
        if(pass.value?.then){
          job.time+=time()-begin;
          pass.value.then(value=>{
            if(this.job!==job)return;
            job.result=value;
            if(quick)job.handle=idle(step);
            else step();
          });
          return;
        }
        done=pass.done;
      }while(!done&&time()-begin<3.2&&(!deadline||deadline.timeRemaining()>1));
      job.time+=time()-begin;
      if(!done){job.handle=idle(step);return}
      this.job=null;
      const ratio=c.scale/a.cam.scale;
      // Descartar un sector completamente rebasado, pero conservar siempre
      // el que se está mostrando hasta tener un sustituto válido.
      if(ratio<.60||ratio>1.72||Math.hypot(c.x-a.cam.x,c.y-a.cam.y)*a.cam.scale>this.pad*1.35){
        a.refreshInk=true;a.schedule();return;
      }
      const moved=c.scale!==a.cam.scale||c.x!==a.cam.x||c.y!==a.cam.y||c.pitch!==a.cam.pitch||c.bearing!==a.cam.bearing||
        c.cx!==a.cam.cx||c.cy!==a.cam.cy||c.h0!==a.cam.h0;
      this.present(job.key,job.time,quick||moved);
      if(a.refreshInk||moved&&this.need()||!a.quick&&(quick||moved))a.schedule();
    };
    this.back.save();
    if(quick&&(!this.press.worker||a.surface.joined&&!this.veil))job.handle=idle(step);
    else step();
  }
  draw(){
    if(this.a.inkCam&&this.press.worker&&this.track()){
      this.a.trainFrame();
      this.a.events.view?.(this.a.cam,this.a.surface,this.painter);
      this.request(false);return;
    }
    this.cancel();this.finish();
    const a=this.a,c=a.cam,start=time();
    this.back.save();
    for(const _ of this.layer(c,false)){}
    this.present(registration(c),time()-start,false);
    a.refreshInk=false;
  }
  *layer(c,quick,concurrent=false){
    const a=this.a,ctx=this.back,style={...a.style},data=a.data,painter=this.painter;
    const v=c.bounds(this.pad+18),night=a.surface.dark>.42,labels=new Collision();
    for(const r of a.events.obstacles?.()||[])labels.register(...r,true);
    const targets=[];
    let plate;
    if(concurrent&&this.press.worker){
      const task=this.press.render(c,v,style,night,data.net,this.dpr,this.pad);
      plate=task?.then?yield task:task;
    }
    const margin=this.pad;
    ctx.clearRect(-margin,-margin,c.w+2*margin,c.h+2*margin);
    const joined=!a.approach.tile&&!a.approach.entry&&!a.approach.returning&&a.surface.print(ctx,c,margin);
    if(joined){
      const radius=Math.max(c.w,c.h)*.78;
      const vignette=ctx.createRadialGradient(c.w*.5,c.h*.5,radius*.21,c.w*.5,c.h*.5,radius);
      vignette.addColorStop(0,'#0c182900');vignette.addColorStop(.7,'#15262510');vignette.addColorStop(1,'#0c182946');
      ctx.fillStyle=vignette;ctx.fillRect(-margin,-margin,c.w+2*margin,c.h+2*margin);
    }
    const copy=image=>ctx.drawImage(image,-this.pad,-this.pad,c.w+2*this.pad,c.h+2*this.pad);
    if(!plate)painter.background(ctx,c,v,style,night,quick);
    else{
      if(plate.base)copy(plate.base);
      painter.equidistance=plate.equidistance;
    }
    yield;
    a.streets.draw(ctx,c,v,style,night,quick);
    communityLayer(ctx,c,v,style,data,targets,quick);
    yield;
    const thematic=style.layer==='people'||style.layer==='access';
    if(plate)copy(plate.tracks);
    else{
      ctx.save();
      if(thematic)ctx.globalAlpha=.5;
      painter.railways(ctx,c,v,data.net,style,night,quick);
      ctx.restore();
    }
    yield;
    networkLines(ctx,c,v,data,style,night,quick,targets);
    focusRoutes(ctx,c,v,data,night,quick,targets);
    a.approach.cut(ctx,c);
    yield;
    const places=assignCitySigns(ctx,c,labels,a.cat,data,style,night,quick,targets,v,a.surface.dark);
    if(style.names!==false&&!quick)painter.placeNames(ctx,c,labels,night);
    if(style.names!==false&&!quick)a.streets.annotate(ctx,labels,night);
    surveyPins(ctx,c,data,targets,labels);
    if(joined){
      // Fundir solo el collar, fuera de pantalla en reposo.
      ctx.globalCompositeOperation='destination-out';
      const edge=(x,y,w,h,dx,dy)=>{
        const ramp=ctx.createLinearGradient(x,y,x+dx,y+dy);
        ramp.addColorStop(0,'#000');ramp.addColorStop(1,'#0000');
        ctx.fillStyle=ramp;ctx.fillRect(x,y,w,h);
      };
      const w=c.w+margin*2,h=c.h+margin*2;
      edge(-margin,-margin,26,h,26,0);edge(c.w+margin,-margin,-26,h,-26,0);
      edge(-margin,-margin,w,26,0,26);edge(-margin,c.h+margin,w,-26,0,-26);
    }
    this.next={targets,places,joined};
    ctx.restore();
  }
  present(key,cost,moving){
    const a=this.a,c=a.cam,old=a.canvas,previous=a.inkCam;
    const fresh=this.back,before=old.canvas,after=fresh.canvas;
    const joined=this.next.joined,opaque=joined&&!!a.surface.joined;
    a.surface.join(joined?key:null,this.pad);
    a.edge.hidden=joined;
    const alpha=a.top.canvas.style.opacity,veil=this.veil;
    after.className='ink';before.className='ink-stage';
    after.style.opacity=alpha;before.style.opacity='0';
    this.back=old;a.canvas=fresh;
    a.inkCam=key;a.targets=this.next.targets;a.places=this.next.places;
    a.inkAt=time();a.inkNight=a.nightStep(a.surface.dark);
    a.inkCost+=(cost-a.inkCost)*.3;
    this.bearings.update();
    if(veil&&!this.recovery&&!matchMedia('(prefers-reduced-motion: reduce)').matches)this.recovery={start:time(),from:veil};
    if(moving)this.track();
    else{after.style.transform='';a.moved=null;this.strength=0;this.guide()}
    this.opacity();
    if(!veil&&!this.veil&&previous&&previous.region===c.region&&!a.approach.entry&&!a.approach.returning&&
        before.animate&&!alpha&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const m=drift(previous,c);
      if(m&&Math.abs(m[4])<c.w&&Math.abs(m[5])<c.h){
        before.style.transform=cssMatrix(m,this.pad);
        const timing={duration:moving?74:112,easing:'ease-out'};
        const upper=before.nextElementSibling===after;
        const fade=this.fade={key:previous,start:time(),
          old:before.animate([{opacity:1},{opacity:opaque&&upper?1:0}],timing),
          fresh:after.animate([{opacity:opaque?(upper?0:1):.25},{opacity:1}],timing)};
        fade.old.onfinish=()=>{if(this.fade===fade)this.fade=null};
      }
    }
    if(moving)this.lastQuick=time();
    a.trainFrame();a.events.view?.(c,a.surface,a.painter);
  }
  dispose(){
    this.finish();this.cancel();this.press.dispose();this.resetGuide();this.painter.disposed=true;
    this.back.canvas.width=this.back.canvas.height=1;
    this.back.canvas.remove();this.next=null;
  }
}
