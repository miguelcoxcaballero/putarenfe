import * as T from './vendor/three.js';
import {clamp,rad,deg} from './layout.js';

const pi=Math.PI;
const v=new T.Vector3(),w=new T.Vector3(),arriba=new T.Vector3(0,1,0);
const fields=['x','y','z','yaw','tilt','range'];
const norm=a=>Math.atan2(Math.sin(a),Math.cos(a));
const mix=(a,b,t)=>a+(b-a)*t;
const easing=x=>x*x*(3-2*x);
const point=e=>({x:e.clientX,y:e.clientY});
const length=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const midpoint=(a,b)=>({x:(a.x+b.x)*.5,y:(a.y+b.y)*.5});

export function pose(eye,at,walk=false){
  const [x,y,z]=walk?eye:at;
  const dx=eye[0]-at[0],dy=eye[1]-at[1],dz=eye[2]-at[2];
  return {x,y,z,yaw:Math.atan2(dx,dz),tilt:Math.atan2(dy,Math.hypot(dx,dz)),
    range:walk?0:Math.hypot(dx,dy,dz)};
}
export function orbitPose(point,range,yaw=34,tilt=36){
  return {x:point[0],y:point[1],z:point[2],range,yaw:rad(yaw),tilt:rad(tilt)};
}

// Orbit and walking share a pose. In walking mode the orbit radius is exactly
// zero and the pivot is the viewer's eye; this avoids pointer lock on mobile.
export class Rig {
  constructor(canvas,camera,bounds,callbacks={}){
    this.canvas=canvas;this.camera=camera;this.bounds=bounds;
    this.fov=camera.fov;
    this.callbacks=callbacks;
    this.stick={x:0,y:0};this.active=true;this.keys=new Set();this.pointers=new Map();
    this.pose=orbitPose([bounds.x,1,bounds.z],70);
    this.walk=false;this.inside=false;this.rotate=false;this.zoomMin=1.92;
    this.zoomMax=Math.max(bounds.w,bounds.d)*3.63+89;
    this.floor=0;this.ceiling=45;this.alza=0;this.suelto=false;
    this.abort=new AbortController();
    const on=(target,name,fn,passive=false)=>target.addEventListener(name,fn,{passive,signal:this.abort.signal});
    on(canvas,'pointerdown',e=>this.down(e));
    on(canvas,'pointermove',e=>this.move(e));
    on(canvas,'pointerup',e=>this.up(e,false));
    on(canvas,'pointercancel',e=>this.up(e,true));
    on(canvas,'lostpointercapture',e=>this.up(e,true));
    on(canvas,'contextmenu',e=>e.preventDefault());
    on(canvas,'wheel',e=>this.wheel(e));
    on(window,'blur',()=>this.release());
  }
  release(){
    const active=this.keys.size||this.pointers.size;
    this.keys.clear();this.pointers.clear();this.stick.x=this.stick.y=0;this.canvas.classList.remove('dragging');
    this.tap=null;
    if(active)this.callbacks.invalidate?.();
  }
  dispose(){this.release();this.abort.abort();this.active=false}
  lens(fov=this.fov){
    if(!Number.isFinite(fov)||this.camera.fov===fov)return;
    this.camera.fov=fov;this.camera.updateProjectionMatrix();
  }
  // En una estación en curva la lógica sigue en el plano recto: `camera` es la del plano y `lente` la que pinta.
  sincroniza(){
    const k=this.curva;if(!k)return;
    const c=this.camera,r=this.lente,p=this.pose;
    if(this.inside){r.position.copy(c.position);r.quaternion.copy(c.quaternion)}
    else{
      const q=k.va(p.x,p.z),dx=c.position.x-p.x,dz=c.position.z-p.z,co=Math.cos(q.giro),s=Math.sin(q.giro);
      r.position.set(q.x+dx*co+dz*s,c.position.y,q.z+dz*co-dx*s);
      r.rotation.set(c.rotation.x,c.rotation.y+q.giro,0,'YXZ');
    }
    r.userData.paseante=c.userData.paseante;
    if(r.fov!==c.fov||r.aspect!==c.aspect||r.near!==c.near||r.far!==c.far){
      r.fov=c.fov;r.aspect=c.aspect;r.near=c.near;r.far=c.far;r.updateProjectionMatrix();
    }
    r.updateMatrixWorld(true);
  }
  // Lo mismo que el mando, visto desde el terreno: para la luz, la niebla y los pases de imagen.
  get mundo(){
    if(!this.curva)return this;
    return {camera:this.lente,pose:this.inside?this.pose:this.curva.poseReal(this.pose),walk:this.walk,inside:this.inside,animation:this.animation,moving:this.moving,rotate:this.rotate};
  }
  get giroLocal(){return this.curva&&!this.inside?this.curva.eje(this.pose.z).giro:0}
  project(x,y,z){
    const k=this.curva;
    if(k){const q=this.inside?{x,z}:k.va(x,z);v.set(q.x,y,q.z).applyMatrix4(this.lente.matrixWorldInverse)}
    else v.set(x,y,z).applyMatrix4(this.camera.matrixWorldInverse);
    if(v.z>-.01)return null;
    const distance=-v.z;
    v.applyMatrix4(this.camera.projectionMatrix);
    return {x:(1+v.x)*.5,y:(1-v.y)*.5,distance};
  }
  ray(x,y){
    if(!this.curva)return this.rayo(x,y,this.camera);
    const hit=this.ground(x,y);
    if(hit)return hit.clone().sub(this.camera.position).normalize();
    return this.rayo(x,y,this.lente).applyAxisAngle(arriba,-this.giroLocal);
  }
  rayo(x,y,camera){
    const r=this.canvas.getBoundingClientRect();
    const u=(x-r.left)/Math.max(1,r.width),t=(y-r.top)/Math.max(1,r.height);
    return v.set(u*2-1,1-t*2,.5).unproject(camera).sub(camera.position).normalize().clone();
  }
  ground(x,y,height=this.floor){
    const camera=this.lente||this.camera,ray=this.rayo(x,y,camera),eye=camera.position;
    if(Math.abs(ray.y)<.043)return null;
    const t=(height-eye.y)/ray.y;
    if(t<0||t>this.zoomMax*1.41)return null;
    w.copy(eye).addScaledVector(ray,t);
    if(this.curva&&!this.inside){const q=this.curva.vuelve(w.x,w.z);w.x=q.x;w.z=q.z}
    return w.clone();
  }
  down(e){
    if(!this.active)return;
    e.preventDefault();
    this.stopTween();
    this.canvas.focus({preventScroll:true});
    this.canvas.setPointerCapture?.(e.pointerId);
    this.pointers.set(e.pointerId,point(e));
    this.dragPan=!this.walk&&(e.button===1||e.button===2||e.shiftKey||e.ctrlKey);
    this.tap=this.pointers.size===1&&e.button===0?{...point(e),id:e.pointerId}:null;
    this.canvas.classList.add('dragging');
    this.autorotate(false);
  }
  move(e){
    if(!this.active||!this.pointers.has(e.pointerId))return;
    e.preventDefault();
    const last=this.pointers.get(e.pointerId);
    const current=point(e),dx=current.x-last.x,dy=current.y-last.y;
    this.pointers.set(e.pointerId,current);
    if(this.tap&&length(current,this.tap)>5)this.tap=null;
    if(this.pointers.size>1){
      const other=[...this.pointers.entries()].find(([id])=>id!==e.pointerId)[1];
      const prev=midpoint(last,other),next=midpoint(current,other);
      if(!this.walk){
        this.pan(next.x-prev.x,next.y-prev.y);
        this.zoom(clamp(length(last,other)/Math.max(1,length(current,other)),.69,1.43),next);
      }else this.walkDelta(0,(length(current,other)-length(last,other))*.041);
    }else if(this.dragPan)this.pan(dx,dy);
    else {
      const rate=this.walk?.00412:.00597;
      this.pose.yaw-=dx*rate;
      this.pose.tilt=clamp(this.pose.tilt+dy*rate,this.walk?-1.39:-.249,1.53);
      if(!this.walk)this.limitTilt();
    }
    this.change();
  }
  up(e,cancel){
    if(!this.pointers.has(e.pointerId))return;
    this.pointers.delete(e.pointerId);
    if(!this.pointers.size)this.canvas.classList.remove('dragging');
    if(!cancel&&this.tap?.id===e.pointerId&&length(this.tap,point(e))<6){
      const time=performance.now();
      const twice=this.lastTap&&time-this.lastTap.time<300&&length(this.lastTap,point(e))<24;
      this.lastTap={time,...point(e)};
      this.callbacks.onPick?.(e.clientX,e.clientY,!!twice);
    }
    this.tap=null;
  }
  wheel(e){
    if(!this.active)return;
    e.preventDefault();this.stopTween();
    const delta=clamp(e.deltaY*(e.deltaMode===1?17:e.deltaMode===2?180:1),-340,340);
    if(this.inside&&!e.shiftKey&&this.callbacks.aisle?.(-delta*.0085)){
      this.change();return;
    }
    if(this.walk)this.walkDelta(0,-delta*.018);
    else this.zoom(Math.exp(delta*.00171),point(e));
    this.change();
  }
  zoom(factor,anchor=null){
    if(this.walk){this.walkDelta(0,(1-factor)*3.73);return}
    const p=this.pose;
    const old=Math.max(this.zoomMin,p.range);
    // El mapa continúa el mismo gesto si el encuadre ya abarca la estación.
    if(factor>1&&this.callbacks.pullBack?.(p,old*factor,this.pointers))return;
    p.range=clamp(old*factor,this.zoomMin,this.zoomMax);
    const ratio=p.range/old;
    if(anchor&&Math.abs(ratio-1)>.0005){
      const hit=this.ground(anchor.x,anchor.y,p.y);
      if(hit&&Math.hypot(hit.x-p.x,hit.z-p.z)<old*2.7){
        p.x=mix(hit.x,p.x,ratio);p.z=mix(hit.z,p.z,ratio);
      }
    }
    this.limitTilt();this.limitPan();
  }
  pan(dx,dy){
    const p=this.pose,height=Math.max(1,this.canvas.clientHeight);
    const scale=2*p.range*Math.tan(rad(this.camera.fov)*.5)/height;
    if(this.walk)return this.walkDelta(-dx*.0091,dy*.0091);
    const x=-dx*scale,z=-dy*scale/Math.max(.328,Math.sin(p.tilt));
    p.x+=x*Math.cos(p.yaw)+z*Math.sin(p.yaw);
    p.z+=z*Math.cos(p.yaw)-x*Math.sin(p.yaw);
    this.limitPan();
  }
  walkDelta(right,forward){
    const p=this.pose;
    if(this.inside){
      p.yaw-=right*.296;
      this.lens(clamp(this.camera.fov*Math.exp(-forward*.105),25,105));
      return;
    }
    const x=p.x+right*Math.cos(p.yaw)-forward*Math.sin(p.yaw);
    const z=p.z-right*Math.sin(p.yaw)-forward*Math.cos(p.yaw);
    if(this.callbacks.walk){
      const value=this.callbacks.walk(x,z,p);
      if(!value)return;
      p.x=value.x;p.y=value.y;p.z=value.z;
    }else{p.x=x;p.z=z}
    this.limitPan();
  }
  limitPan(){
    if(this.suelto)return;                     // a bordo manda el tren, aunque salga del plano
    const b=this.bounds,p=this.pose;
    const margin=Math.max(23,.32*Math.max(b.w,b.d));
    p.x=clamp(p.x,b.left-margin,b.right+margin);
    p.z=clamp(p.z,b.near-margin,b.far+margin);
  }
  limitTilt(){
    if(this.walk)return;
    const p=this.pose,min=this.floor+.247;
    const threshold=Math.asin(clamp((min-p.y)/Math.max(1,p.range),-.741,.911));
    p.tilt=clamp(p.tilt,Math.max(-.411,threshold),1.551);
  }
  command(key){
    this.stopTween();
    switch(key){
      case 'zoom-in':this.zoom(.766);break;
      case 'zoom-out':this.zoom(1.307);break;
      case 'rotate-left':this.pose.yaw+=pi/9;break;
      case 'rotate-right':this.pose.yaw-=pi/9;break;
      case 'tilt-up':this.pose.tilt-=.169;break;
      case 'tilt-down':this.pose.tilt+=.169;break;
      case 'auto':this.autorotate(!this.rotate);break;
      default:return false;
    }
    this.limitTilt();
    if(this.walk)this.pose.tilt=clamp(this.pose.tilt,-1.47,1.49);
    this.change();
    return true;
  }
  autorotate(value){
    if(this.rotate===!!value)return;
    this.rotate=!!value;
    this.callbacks.onRotate?.(this.rotate);
    this.callbacks.invalidate?.();
  }
  stopTween(){
    const a=this.animation;
    if(!a)return;
    // A user can start walking as soon as the button is pressed. Complete
    // transitions to or from eye height before taking manual camera input.
    // Otherwise an interrupted flight leaves its pivot above the floor.
    if(this.walk||a.start.range===0){
      Object.assign(this.pose,a.end);this.apply();
    }
    this.animation=null;
  }
  go(target,{instant=false,walk=false,inside=false,duration=700,through=null}={}){
    if(!through&&(inside||this.inside))instant=true;
    this.stopTween();this.inside=inside;this.walk=walk||inside;this.release();
    this.canvas.classList.toggle('walking',this.walk);
    if(instant||this.callbacks.reduced?.()){
      this.pose={...target};
    }else{
      const start={...this.pose},end={...target};
      end.yaw=start.yaw+norm(end.yaw-start.yaw);
      const mid=through?{...through,yaw:start.yaw+norm(through.yaw-start.yaw)}:null;
      if(mid)end.yaw=mid.yaw+norm(end.yaw-mid.yaw);
      this.animation={start,end,mid,duration,time:performance.now(),
        lift:mid||walk&&start.range===0?0:Math.min(Math.hypot(end.x-start.x,end.z-start.z)*.109,38)};
    }
    this.change(false);
  }
  key(code,pressed){
    if(!pressed){if(this.keys.delete(code))this.callbacks.invalidate?.();return false}
    const valid=['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',
      'ShiftLeft','ShiftRight','PageUp','PageDown','KeyR','KeyF'];
    if(!this.active||!valid.includes(code))return false;
    if(this.keys.has(code))return true;
    this.stopTween();this.keys.add(code);this.autorotate(false);
    this.callbacks.invalidate?.();
    return true;
  }
  // Palanca analógica: x a la derecha, y hacia delante, de -1 a 1.
  lever(x=0,y=0){
    if(!this.active)return false;
    if((x||y)&&!this.stick.x&&!this.stick.y){this.stopTween();this.autorotate(false)}
    this.stick.x=x;this.stick.y=y;this.callbacks.invalidate?.();return true;
  }
  get moving(){
    return !!(this.stick.x||this.stick.y)||this.keys.size>Number(this.keys.has('ShiftLeft'))+Number(this.keys.has('ShiftRight'));
  }
  tick(dt,now){
    if(!this.active)return false;
    let changed=false;
    const p=this.pose;
    if(this.animation){
      const a=this.animation,t=clamp((now-a.time)/a.duration,0,1),u=easing(t);
      const enter=a.mid&&t<.42,from=!a.mid||enter?a.start:a.mid,to=enter?a.mid:a.end;
      const phase=a.mid?easing(enter?t/.42:(t-.42)/.58):u;
      for(const field of fields)p[field]=mix(from[field],to[field],phase);
      p.y+=4*u*(1-u)*a.lift;
      if(t>=1)this.stopTween();
      changed=true;
    }else if(this.rotate){
      p.yaw+=dt*.169;
      changed=true;
    }
    const keys=this.keys;
    if(this.moving){
      const down=(...codes)=>Number(codes.some(c=>keys.has(c)));
      const {stick}=this,push=Math.hypot(stick.x,stick.y),fast=down('ShiftLeft','ShiftRight')?2.45:push>.94?1.75:1;
      const forward=down('KeyW','ArrowUp')-down('KeyS','ArrowDown')+stick.y,
        right=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')+stick.x;
      if(this.walk){
        const scale=dt*3.46*fast/Math.max(1,Math.hypot(right,forward));
        const moved=forward&&this.inside&&this.callbacks.aisle?.(forward*scale*.54);
        this.walkDelta(right*scale,moved?0:forward*scale);
      }else{
        const speed=dt*fast*Math.max(1.922,p.range*.639);
        p.x+=speed*(Math.cos(p.yaw)*right-Math.sin(p.yaw)*forward);
        p.z-=speed*(Math.sin(p.yaw)*right+Math.cos(p.yaw)*forward);
        this.limitPan();
      }
      p.yaw+=dt*1.053*(down('KeyQ')-down('KeyE'));
      p.tilt=clamp(p.tilt+dt*.88*(down('KeyF')-down('KeyR')),this.walk?-1.44:-.33,1.49);
      if(!this.walk)this.limitTilt();
      if(down('PageUp'))this.zoom(Math.exp(-dt*1.37));
      if(down('PageDown'))this.zoom(Math.exp(dt*1.37));
      changed=true;
    }
    if(changed)this.apply();
    return changed;
  }
  apply(){
    const p=this.pose,c=this.camera;
    c.userData.paseante=this.walk&&!this.inside;
    const tilt=!this.walk&&this.sectionTilt?this.sectionTilt(p):p.tilt;
    const horizontal=Math.cos(tilt)*p.range;
    c.position.set(p.x+Math.sin(p.yaw)*horizontal,p.y+Math.sin(tilt)*p.range+(this.walk&&this.alza||0),p.z+Math.cos(p.yaw)*horizontal);
    c.rotation.set(-tilt,p.yaw,0,'YXZ');
    // Keep fine depth resolution from a human eye to a city-wide overview.
    const near=this.walk?.044:clamp(p.range*.00335,.052,1.9);
    if(Math.abs(c.near-near)>.0004){c.near=near;c.updateProjectionMatrix()}
    c.updateMatrixWorld(true);
    this.sincroniza?.();
  }
  change(user=true){
    this.apply();
    this.callbacks.invalidate?.();
    if(user)this.callbacks.onMove?.();
  }
  get heading(){return deg(this.pose.yaw+this.giroLocal)}
}
