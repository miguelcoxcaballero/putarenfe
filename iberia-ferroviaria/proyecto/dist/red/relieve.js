import {justa,suelta} from '../complementos/memoria.js';
import {Ground,clamp,file,KM,toLon,toLat} from './geo.js';
import {rectangle,inside,grow,extent} from './camara.js';
import {registration,drift,cssMatrix,marginNeeded} from './movimiento.js';
import {grids,geometry,elevation} from './fotograma.js';
import {Cartographer,fits} from './fondo.js';
import {raw,tint,clipImage,photoBlend} from './relieve-capa.js';
import {fetchPatch,requestFor} from './lidar.js';

const make=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const asImage=async url=>{
  const source=new Image();
  source.decoding='async';source.src=url;await source.decode();return source;
};
// El fundido se aplica solo al asomar los bordes de la textura de detalle.
const feather=42;
const softEdges=['right','bottom'].map(dir=>
  `linear-gradient(to ${dir},transparent,#000 ${feather}px,#000 calc(100% - ${feather}px),transparent)`).join(',');
const cancelled=e=>e?.name==='AbortError';
export const contains=(m,c,pad)=>marginNeeded(m,c)<=pad;
const isLowPower=()=>navigator.deviceMemory<=4||navigator.hardwareConcurrency<=3;
const imageUrl=(z,x,y)=>'https://www.ign.es/wmts/pnoa-ma?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=OI.OrthoimageCoverage&STYLE=default&TILEMATRIXSET=GoogleMapsCompatible&TILEMATRIX='+z+'&TILEROW='+y+'&TILECOL='+x+'&FORMAT=image/jpeg';
const tiles=new Map();
// El IGN pinta el mar y lo que queda fuera de España de un color plano. Ahí se deja ver la carta.
const MAR=[32,26,38];let lavadero;
function sinMar(bitmap){
  lavadero??=make(256,256).getContext('2d',{willReadFrequently:true});
  const k=lavadero;k.clearRect(0,0,256,256);k.drawImage(bitmap,0,0,256,256);
  const im=k.getImageData(0,0,256,256),d=im.data;let n=0;
  for(let i=0;i<d.length;i+=4){
    const r=d[i],g=d[i+1],b=d[i+2];
    if(r>248&&g>248&&b>248){d[i+3]=0;n++;continue}
    if(g>r+1||g>b)continue;
    const e=Math.max(Math.abs(r-MAR[0]),Math.abs(g-MAR[1]),Math.abs(b-MAR[2]));
    if(e<15){d[i+3]=e<7?0:(e-7)*32;n++}
  }
  if(n<160)return null;
  k.putImageData(im,0,0);return k.canvas;
}
async function getTile(z,x,y,signal){
  const key=z+'/'+x+'/'+y;
  if(tiles.has(key)){
    const tex=tiles.get(key);tiles.delete(key);tiles.set(key,tex);return tex;
  }
  const r=await fetch(imageUrl(z,x,y),{signal,credentials:'omit',referrerPolicy:'no-referrer'});
  if(!r.ok)throw Error('Mosaico no disponible.');
  let bitmap=await createImageBitmap(await r.blob());
  if(z<14){
    const limpio=sinMar(bitmap);
    if(limpio){const b=createImageBitmap(limpio);bitmap.close();bitmap=await b}
  }
  if(signal.aborted){bitmap.close();throw signal.reason}
  tiles.set(key,bitmap);
  if(tiles.size>(justa()?56:190))tiles.delete(tiles.keys().next().value);
  return bitmap;
}
export function requestsFor(box,cam,quality='normal'){
  // Escoger el nivel más alto que cubra la ventana completa con un
  // presupuesto acotado. Al encuadrar una garganta, la primera tesela
  // que se recibe es la del centro, la de mayor interés para el jugador.
  const limit=quality==='low'?20:justa()?30:isLowPower()?40:quality==='high'?104:72;
  let z=clamp(Math.ceil(8+Math.log2(KM*cam.scale*Math.min(globalThis.devicePixelRatio||1,1.5)/242)),9,18);
  let items=[];
  for(;z>=9;z--){
    items=[];
    const step=KM/2**(z-8),off=2**(z-1);
    const x0=Math.floor(box.w/step)+off,y0=Math.floor(box.n/step)+off;
    const x1=Math.floor(box.e/step)+off,y1=Math.floor(box.s/step)+off;
    const w=rectangle(cam.region);
    for(let i=x0;i<=x1;i++)for(let j=y0;j<=y1;j++){
      const left=(i-off)*step,top=(j-off)*step;
      if(left>w.e||top>w.s||left+step<w.w||top+step<w.n)continue;
      items.push({z,x:i,y:j,w:left,n:top,width:step,height:step,
        cost:(left+step/2-cam.x)**2+(top+step/2-cam.y)**2});
    }
    if(items.length<=limit)break;
  }
  return items.sort((a,b)=>a.cost-b.cost);
}
export function darkAt(minute,setting='auto'){
  if(setting==='day')return 0;
  if(setting==='night')return 1;
  const hr=(minute/60)%24;
  if(hr>=8.25&&hr<19.7)return 0;
  const darkness=hr>12?(hr-19.7)/1.8:(8.25-hr)/1.8;
  return Math.round(40*clamp(darkness,0,1))/40;
}
export class Terrain {
  constructor(parent,camera,options,callbacks){
    this.parent=parent;this.cam=camera;this.opts=options;this.events=callbacks;
    this.style='atlas';this.dark=0;this.engine='2D';
    this.version=0;this.prepared=false;this.disposed=false;
    this.cartographer=new Cartographer(this,work=>this.receive(work));
    this.base=make(1,1);this.base.className='terrain-fringe';
    this.base.setAttribute('aria-hidden','true');
    this.paper=this.base.getContext('2d',{alpha:false});
    this.resetCanvas();this.canvas.before(this.base);
    this.cam.heightAt=(x,y)=>this.zAt(x,y);
  }
  resetCanvas(){
    const node=make(1,1);node.className='terrain';
    node.setAttribute('aria-hidden','true');
    if(this.canvas)this.canvas.replaceWith(node);else this.parent.prepend(node);
    this.canvas=node;this.feather=false;this.joined=null;
  }
  async open(){
    const extra=this.loadSheet('marco').then(x=>this.outer=x).catch(()=>null);
    const gpu=this.gpu().catch(e=>{if(!this.disposed)this.fallback(e)});
    await Promise.all([this.setRegion(this.cam.region),extra,gpu]);
    if(this.disposed)return;
    this.prepared=true;
    this.resize();
    this.cam.update();this.paint(true);
    this.events.engine?.(this.engine);
  }
  async loadSheet(name){
    const [ground,img]=await Promise.all([Ground.get(name),asImage(file('red/atlas/'+name+'.webp'))]);
    return {name,box:rectangle(name),ground,img};
  }
  async setRegion(name){
    this.cancel();this.local=null;this.ortho=null;
    const sheet=await this.loadSheet(name);
    if(this.disposed)return;
    this.sheet=sheet;this.version++;
    this.frame=this.edges=this.job=null;
    this.ready?.grid.surface?.close?.();this.ready=null;
    this.grid?.surface?.close?.();this.grid=null;
    grids.delete(this.cam);
    this.cam.region=name;
    this.cam.home();
  }
  async gpu(){
    if(this.opts.graphics==='flat')throw Error('2D solicitado');
    const T=this.T=await import(file('estaciones/vendor/three.js'));
    if(this.disposed)return;
    // Some Linux software adapters successfully submit commands yet have no
    // usable presentation surface. Prefer hardware adapters in automatic mode.
    let forceWebGL=this.opts.graphics==='webgl'||!navigator.gpu;
    if(!forceWebGL&&this.opts.graphics!=='webgpu'){
      const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'}).catch(()=>null);
      const info=adapter?.info;
      forceWebGL=!adapter||info?.isFallbackAdapter||/swiftshader|llvmpipe/i.test(info?.description+' '+info?.architecture);
    }
    if(this.disposed)return;
    const r=new T.WebGPURenderer({canvas:this.canvas,antialias:false,alpha:false,forceWebGL,powerPreference:'high-performance'});
    this.renderer=r;
    await r.init();
    if(this.disposed){r.dispose();return}
    const webgpu=!!r.backend?.isWebGPUBackend;
    this.engine=webgpu?'WebGPU':'WebGL 2';
    const info=r.backend?.adapter?.info||r.backend?.device?.adapterInfo;
    const gl=webgpu?null:r.backend?.gl;
    const dbg=gl?.getExtension('WEBGL_debug_renderer_info');
    const renderer=dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):'';
    this.software=!!(/SwiftShader|llvmpipe/i.test(renderer)||info?.isFallbackAdapter||/swiftshader|llvmpipe/i.test(info?.description+' '+info?.architecture));
    if(this.opts.diagnostics&&info)console.log('Adaptador',info.description,info.architecture,info.isFallbackAdapter);
    if(webgpu)r.backend?.device?.lost.then(()=>{
      if(!this.disposed&&this.renderer===r)this.fallback();
    });
    this.scene=new T.Scene();
    this.scene.background=new T.Color(0x244b59);
    this.aperture=new T.OrthographicCamera(-1,1,1,-1,.1,54000);
    this.cam.flat=false;
    this.canvas.addEventListener('webglcontextlost',event=>{
      event.preventDefault();
      if(!this.disposed)this.fallback();
    });
  }
  fallback(e){
    if(this.opts.diagnostics&&e)console.warn(e);
    this.engine='2D';this.cam.flat=true;
    this.destroyMesh();
    const old=this.renderer;this.renderer=null;
    this.shade?.remove();this.shade=null;
    try{old?.dispose()}catch{}
    this.grid=null;grids.delete(this.cam);this.resetCanvas();
    this.ctx=this.canvas.getContext('2d',{alpha:false});
    if(this.prepared){this.resize();this.paint(true);this.events.engine?.(this.engine)}
  }
  resize(){
    const cam=this.cam;
    this.join(null);
    const dpr=Math.min(devicePixelRatio||1,this.opts.quality==='high'?2:isLowPower()?1.15:1.55)*(this.ease||1);
    const pad=Math.round(Math.min(cam.bleed||134,this.software?75:justa()?98:180));
    const w=cam.w+pad*2,h=cam.h+pad*2;
    if(this.canvas.width>1&&this.width===w&&this.height===h&&this.pad===pad&&this.dpr===dpr)return;
    this.width=w;this.height=h;this.pad=pad;this.dpr=dpr;
    this.version++;this.frame=this.edges=this.job=null;
    this.ready?.grid.surface?.close?.();this.ready=null;
    this.fade?.cancel();
    for(const node of [this.base,this.canvas]){
      Object.assign(node.style,{position:'absolute',willChange:'transform',pointerEvents:'none',transformOrigin:'0 0',
        left:-pad+'px',top:-pad+'px',right:'auto',bottom:'auto',width:w+'px',height:h+'px',transform:''});
    }
    if(this.renderer){
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(w,h,false);
    }else{
      this.canvas.width=Math.round(w*dpr);this.canvas.height=Math.round(h*dpr);
      this.ctx?.setTransform(dpr,0,0,dpr,0,0);
    }
  }
  raw(x,y){return raw(this,x,y)}
  zAt(x,y){
    const g=this.grid;
    if(!g||x<g.w||x>=g.e||y<g.n||y>=g.s)return this.raw(x,y);
    return elevation(g,x,y);
  }
  destroyMesh(){
    if(this.mesh){
      this.scene?.remove(this.mesh);
      this.mesh.geometry.dispose();this.mesh.material.map?.dispose();
      this.mesh.material.dispose();this.mesh=null;
    }
  }
  // La lámina exacta tiene margen alrededor del encuadre. En el gesto se
  // mueve por el compositor. Si se ve más allá, una segunda lámina de la
  // propia cartografía cubre inmediatamente los cuatro bordes.
  preview(c){
    const base=this.base,old=this.edges;
    const m=drift(old,c),alpha=photoBlend(this.ortho,c.region,c.scale);
    if(m&&contains(m,c,old.pad)&&c.scale/old.scale<2.32&&old.version===this.version&&
      old.dark===this.dark&&Math.abs(alpha-old.alpha)<.17){
      base.style.transform=cssMatrix(m,old.pad,old.sx,old.sy);return;
    }
    // El lienzo de fondo siempre tiene el norte arriba. El compositor hace
    // el giro y la inclinación junto con el desplazamiento del jugador.
    const corners=[[0,0],[c.w,0],[0,c.h],[c.w,c.h]].map(p=>c.groundAt(...p,true));
    const b=extent(corners),x=(b.w+b.e)/2,y=(b.n+b.s)/2;
    const pad=Math.ceil(Math.max(c.w,c.h)*.45+Math.max(b.width*c.scale-c.w,b.height*c.scale-c.h,0)*.5);
    const w=c.w+pad*2,h=c.h+pad*2;
    const box={w:x-w/(2*c.scale),n:y-h/(2*c.scale),e:x+w/(2*c.scale),s:y+h/(2*c.scale)};
    // En un barrio caben unos pocos píxeles de la hoja de España. Muestrear
    // solo su resolución nativa abarata las panorámicas y evita picos en 4K.
    const source=alpha?this.ortho:this.sheet,density=source.img.width/source.box.width;
    const ratio=Math.min(1,Math.sqrt((justa()?320000:660000)/(w*h)),Math.max(.055,density*1.52/c.scale));
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if(base.width!==width||base.height!==height){base.width=width;base.height=height}
    // Que el compositor transforme la textura en su tamaño nativo, sin
    // preparar una capa de varios megapíxeles para cada gesto del usuario.
    Object.assign(base.style,{left:-pad+'px',top:-pad+'px',width:width+'px',height:height+'px'});
    const ctx=this.paper;
    ctx.save();ctx.fillStyle='#153645';ctx.fillRect(0,0,width,height);
    const draw=src=>clipImage(ctx,src,box,box.w,box.n,width*c.scale/w,height*c.scale/h);
    draw(this.outer);draw(this.sheet);
    if(alpha){ctx.globalAlpha=alpha;draw(this.ortho);ctx.globalAlpha=1}
    tint(ctx,width,height,this.style,this.shade?this.dark*.7:this.dark,true);
    ctx.restore();
    const dx=c.w/(2*c.scale),dy=c.h/(2*c.scale);
    this.edges={region:c.region,w:c.w,h:c.h,height:c.factor?c.h0/c.factor:0,
      corners:[[x-dx,y-dy],[x+dx,y-dy],[x-dx,y+dy]],
      scale:c.scale,pad,sx:w/width,sy:h/height,version:this.version,dark:this.dark,alpha};
    base.style.transform=cssMatrix(drift(this.edges,c),pad,w/width,h/height);
  }
  slide(){
    const c=this.cam,m=drift(this.frame,c),node=this.canvas;
    if(this.fade?.playState==='running')this.fade.cancel();
    const k=m?c.scale/this.frame.scale:0;
    const alpha=clamp(Math.min((k-.38)*2.65,(3.25-k)*.78),0,1);
    const fadeEdge=alpha>0&&!contains(m,c,this.pad-feather);
    if(alpha<1||fadeEdge)this.preview(c);
    if(fadeEdge!==this.feather){
      this.feather=fadeEdge;
      node.style.maskImage=fadeEdge?softEdges:'';
      node.style.maskComposite=fadeEdge?'intersect':'';
    }
    node.style.transform=alpha?cssMatrix(m,this.pad):'';
    node.style.opacity=alpha===1?'':String(alpha);
    if(this.shade)this.shade.hidden=!this.dark;
  }
  // En 2D la carta y el relieve tienen una proyección idéntica. Una sola
  // lámina opaca reduce mucho la composición por software. El exterior de
  // la estación vuelve a disponer de las capas independientes que necesita.
  print(ctx,c,pad){
    if(this.renderer||!this.grid||c.region!==this.job?.region)return false;
    const g=this.grid,view=c.bounds(pad+1),zoom=c.scale/g.scale;
    ctx.save();
    if(!inside(g,view)||zoom<.5||zoom>3){
      this.preview(this.cam);
      const m=drift(this.edges,c);
      const p=this.edges.pad;
      ctx.fillStyle='#153645';ctx.fillRect(-pad,-pad,c.w+2*pad,c.h+2*pad);
      if(m){
        ctx.save();ctx.transform(...m);
        ctx.drawImage(this.base,-p,-p,c.w+2*p,c.h+2*p);ctx.restore();
      }
    }
    if(zoom>=.5&&zoom<=3){
      ctx.translate(c.cx,c.cy);ctx.scale(c.scale,c.scale*c.ct);
      ctx.rotate(-c.bearing);
      ctx.drawImage(g.surface,g.w-c.x,g.n-c.y,g.width,g.height);
    }
    ctx.restore();
    return true;
  }
  join(registration,pad){
    if(!registration){
      if(!this.joined)return;
      this.joined=null;
      this.canvas.hidden=this.base.hidden=false;
      if(this.prepared&&!this.disposed)this.paint(false,this.moving);
      return;
    }
    this.joined=registration;this.joinPad=pad;
    this.canvas.hidden=true;
    this.fringe();
  }
  fringe(){
    const c=this.cam,m=drift(this.joined,c);
    const show=this.underlay||!contains(m,c,this.joinPad-28);
    if(show)this.preview(c);
    if(this.base.hidden===show)this.base.hidden=!show;
  }
  queue(view){
    const c=this.cam,latest=this.cartographer.next||this.cartographer.running;
    if(fits(latest,view,c,this.version)||fits(this.ready?.job,view,c,this.version))return;
    const box=grow(view,c.zoom>2?.16:.11);
    this.cartographer.request({box,region:c.region,latitudeScale:c.latitudeScale,version:this.version,
      low:this.opts.quality==='low'||isLowPower()||this.software,compact:justa(),high:this.opts.quality==='high',
      scale:c.scale,gpu:!!this.renderer,style:this.style,dpr:this.dpr,night:this.renderer?0:this.dark});
  }
  receive(work){
    if(this.disposed||work.job.region!==this.cam.region){work.grid.surface?.close?.();return}
    this.ready?.grid.surface?.close?.();this.ready=work;
    if(!this.moving)this.events.change?.('surface');
  }
  install(work){
    const g=work.grid;
    this.grid?.surface?.close?.();
    this.grid=g;this.job=work.job;
    grids.set(this.cam,geometry(g));
    if(this.renderer)this.makeMesh();
    this.cam.update();
  }
  makeMesh(){
    this.destroyMesh();
    const T=this.T,g=this.grid;
    const geom=new T.BufferGeometry();
    for(const [name,array] of Object.entries(g.buffers)){
      const a=new T.BufferAttribute(array,name==='index'?1:name==='uv'?2:3);
      if(name==='index')geom.setIndex(a);else geom.setAttribute(name,a);
    }
    delete g.buffers;
    let surface=g.surface;
    if(surface.close){
      // Three espera un lienzo con la orientación de CanvasTexture. Transferir
      // el bitmap evita una lectura de vuelta desde la tarjeta gráfica.
      const sheet=make(surface.width,surface.height),ctx=sheet.getContext('bitmaprenderer');
      if(ctx)ctx.transferFromImageBitmap(surface);
      else{sheet.getContext('2d').drawImage(surface,0,0);surface.close()}
      surface=g.surface=sheet;
    }
    const map=new T.CanvasTexture(surface);map.colorSpace=T.SRGBColorSpace;
    if(this.software){map.generateMipmaps=false;map.minFilter=T.LinearFilter}
    suelta(map);
    const material=new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide});
    material.toneMapped=false;
    this.tint(material);
    this.mesh=new T.Mesh(geom,material);this.mesh.frustumCulled=false;
    this.scene.add(this.mesh);
  }
  tint(material=this.mesh?.material){
    const a=this.renderer?this.dark*.92:0,b=this.renderer?this.dark*.55:0;
    material?.color.setRGB(1-a+a*32/255,1-a+a*59/255,1-a+a*103/255,this.T.SRGBColorSpace);
    if(!this.shade){
      this.shade=document.createElement('div');this.shade.className='terrain-shade';
      this.canvas.after(this.shade);
    }
    this.shade.hidden=!b;this.shade.style.opacity=b.toFixed(3);
  }
  // Devuelve si hay que repintar la lámina (solo cuando no hay tarjeta gráfica).
  setDark(value){
    if(this.renderer){this.dark=value;if(this.mesh)this.tint();return false}
    const step=Math.round(value*8)/8;
    if(step===this.dark)return false;
    this.dark=step;return true;
  }
  paint(force=false,quick=false){
    if(this.disposed||!this.prepared)return;
    if(force)this.version++;
    const cam=this.cam;
    this.moving=quick;
    const search=this.search;
    if(search&&(cam.scale<1.85||Math.abs(Math.log(search.scale/cam.scale))>.69||
      cam.x<search.box.w||cam.x>search.box.e||cam.y<search.box.n||cam.y>search.box.s))this.cancel();
    cam.update();
    const view=cam.bounds(this.pad+2);
    const fresh=fits(this.ready?.job,view,cam,this.version);
    if(fresh&&(!quick||this.joined)){
      const work=this.ready;this.ready=null;
      this.install(work);
    }
    const covered=fits(this.job,view,cam,this.version);
    if(!covered){
      const urgent=!this.grid||cam.scale/this.grid.scale>(this.joined?2.16:1.8)||cam.scale/this.grid.scale<.62||
        !inside(this.grid,cam.bounds(-Math.min(cam.w,cam.h)*.12));
      if(!quick||urgent&&this.cartographer.worker&&performance.now()>=(this.rushUntil||0)&&performance.now()-(this.sentAt||0)>340){
        this.sentAt=performance.now();this.queue(view);
      }
    }
    if(this.joined){this.fringe();return}
    if(quick||!covered){this.slide();return}
    this.present();
  }
  present(){
    const cam=this.cam,g=this.grid,pad=this.pad;
    if(this.renderer){
      const c=this.aperture,D=20000;
      c.left=-(cam.cx+pad)/cam.scale;c.right=(cam.w+pad-cam.cx)/cam.scale;
      c.top=(cam.cy+pad)/cam.scale;c.bottom=-(cam.h+pad-cam.cy)/cam.scale;
      c.position.set(-cam.s*cam.st*D,cam.ct*D,cam.c*cam.st*D);
      c.up.set(cam.s*cam.ct,cam.st,-cam.c*cam.ct);
      c.lookAt(0,0,0);c.updateProjectionMatrix();
      this.mesh.position.set(g.w+g.width/2-cam.x,-cam.h0,g.n+g.height/2-cam.y);
      this.mesh.scale.set(1,Math.max(1e-8,cam.factor),1);
      try{this.renderer.render(this.scene,c)}
      catch(e){this.fallback(e);return}
      if(this.shade)this.shade.hidden=!this.dark;
    }else{
      const ctx=this.ctx;
      ctx.save();ctx.translate(cam.cx+pad,cam.cy+pad);ctx.scale(cam.scale,cam.scale*cam.ct);
      ctx.rotate(-cam.bearing);
      ctx.drawImage(g.surface,g.w-cam.x,g.n-cam.y,g.width,g.height);
      ctx.restore();
    }
    const node=this.canvas,from=node.style.opacity;
    node.style.opacity='';node.style.transform='';
    if(this.feather){node.style.maskImage='';node.style.maskComposite='';this.feather=false}
    this.frame={...registration(cam),scale:cam.scale};
    this.fade?.cancel();
    if(from&&Number(from)<.98&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
      this.fade=node.animate?.([{opacity:Number(from)},{opacity:1}],{duration:148,easing:'ease-out'});
  }
  // Sin el IGN, el trabajador abre la malla fina que ya viene con el juego.
  afina(){
    if(justa()||navigator.connection?.saveData&&this.opts.online||this.fina===this.cam.region)return;
    this.fina=this.cam.region;this.cartographer.fine(this.fina,()=>{if(!this.disposed){this.version++;this.events.change?.('height')}});
  }
  async detail(){
    const cam=this.cam;
    if(this.prepared&&!this.disposed&&!this.opts.online&&cam.scale>=3.4)this.afina();
    if(!this.prepared||this.disposed||!this.opts.online||cam.scale<1.85)return;
    const view=cam.bounds();
    if(this.search&&inside(this.search.box,view)&&Math.abs(Math.log(this.search.scale/cam.scale))<.38)return;
    this.cancel();
    const box=grow(view,cam.scale>14?.085:.13),scale=cam.scale,region=cam.region;
    const ctl=this.request=new AbortController(),signal=AbortSignal.any?AbortSignal.any([ctl.signal,AbortSignal.timeout(21000)]):ctl.signal;
    this.search={box,scale};
    const rect=rectangle(region);
    const bbox=[toLon(Math.max(box.w,rect.w)),toLat(Math.min(box.s,rect.s)),toLon(Math.min(box.e,rect.e)),toLat(Math.max(box.n,rect.n))];
    const center=cam.lonlat;
    const coverage=region==='canarias'||(center[0]>-9.5&&center[0]<4.55&&center[1]<44.1&&center[1]>35.0);
    if(coverage&&scale>=3.4){
      const req=requestFor(bbox,2,this.opts.quality==='high'&&!isLowPower()?1024:736);
      const tarda=setTimeout(()=>this.afina(),5200);signal.addEventListener('abort',()=>clearTimeout(tarda),{once:true});
      fetchPatch(req,signal).then(grid=>{
        clearTimeout(tarda);
        if(this.disposed||signal.aborted||region!==cam.region)return;
        this.local=grid;this.events.change?.('height');
      }).catch(e=>{if(!cancelled(e))this.afina();if(!cancelled(e)&&this.opts.diagnostics)console.warn(e)});
    }
    const list=requestsFor(box,cam,this.opts.quality);
    if(!list.length)return;
    const sx=256/list[0].width;
    const img=make(Math.min(3200,Math.ceil(box.width*sx)),Math.min(3200,Math.ceil(box.height*sx)));
    const ctx=img.getContext('2d',{willReadFrequently:true});
    // De cerca entra la foto de vuelo, más oscura y azulada que la de satélite: se iguala.
    if(list[0].z>=14&&'filter' in ctx)ctx.filter='brightness(1.2) saturate(1.16) sepia(.1)';
    let active=0,ok=0,published=0;
    const publish=last=>{
      if(!ok||ok===published||signal.aborted||this.disposed||region!==cam.region)return;
      // Nunca perder el área completa si se mueve la cámara sobre una
      // misma colección de imágenes en caché.
      if(!last&&(published||list.length<8||ok<Math.ceil(list.length*.4)))return;
      if(!last&&this.ortho?.z===list[0].z&&inside(this.ortho.box,view))return;
      this.ortho={region,box,img,scale,z:list[0].z,count:ok,total:list.length};
      published=ok;
      this.events.change?.('photo');
    };
    // Primero una pasada gruesa, con pocas teselas, para no mirar un borrón mientras llega la fina.
    const z0=list[0].z-2;
    if(list.length>12&&z0>=9&&!(this.ortho?.region===region&&inside(this.ortho.box,view)&&this.ortho.z>=z0-1)){
      const step=list[0].width*4,vistas=new Map();
      for(const r of list){const x=r.x>>2,y=r.y>>2;vistas.set(x+'/'+y,{x,y,w:r.w-(r.x&3)*r.width,n:r.n-(r.y&3)*r.height})}
      await Promise.all([...vistas.values()].map(async r=>{
        try{
          const t=await getTile(z0,r.x,r.y,signal);if(signal.aborted)return;
          ctx.drawImage(t,(r.w-box.w)*img.width/box.width,(r.n-box.n)*img.height/box.height,step*img.width/box.width,step*img.height/box.height);ok++;
        }catch{}
      }));
      if(signal.aborted)return;
      if(ok){
        // Se entrega una copia pequeña: la grande se sigue rellenando.
        const k=Math.min(1,.27),previa=make(Math.ceil(img.width*k),Math.ceil(img.height*k));
        previa.getContext('2d').drawImage(img,0,0,previa.width,previa.height);
        this.ortho={region,box,img:previa,scale,z:z0,count:0,total:list.length};this.events.change?.('photo');
      }
      ok=0;
    }
    const worker=async()=>{
      while(!signal.aborted&&active<list.length){
        const r=list[active++];
        try{
          const source=await getTile(r.z,r.x,r.y,signal);
          if(signal.aborted)return;
          const x=(r.w-box.w)*img.width/box.width,y=(r.n-box.n)*img.height/box.height;
          const w=r.width*img.width/box.width,h=r.height*img.height/box.height;
          ctx.drawImage(source,Math.round(x),Math.round(y),Math.round(x+w)-Math.round(x),Math.round(y+h)-Math.round(y));
          ok++;
          publish(false);
        }catch(e){if(signal.aborted)return}
      }
    };
    await Promise.all(Array.from({length:list.length>30?9:5},worker));
    if(signal.aborted||this.disposed||!ok||region!==cam.region)return;
    publish(true);
    if(ok<list.length)this.search=null;
  }
  cancel(){this.request?.abort();this.request=null;this.search=null}
  dispose(){
    this.disposed=true;this.cancel();this.destroyMesh();
    this.cartographer.dispose();this.fade?.cancel();
    this.base.remove();this.shade?.remove();
    this.grid?.surface?.close?.();this.ready?.grid.surface?.close?.();this.ready=null;
    grids.delete(this.cam);
    this.renderer?.dispose();this.canvas.remove();
    this.grid=null;this.ortho=null;this.sheet=null;this.outer=null;
  }
}
