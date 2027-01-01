import {justa,suelta} from '../complementos/memoria.js';
import {atrozos,deuna} from '../complementos/turno.js';
import {Ground,clamp,file,KM,toLon,toLat,RAD,mix} from './geo.js';
import {rectangle,inside,grow} from './camara.js';
import {printRelief} from './grabado.js';
import {fetchPatch,requestFor} from './lidar.js';

const make=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const asImage=async url=>{
  const source=new Image();
  source.decoding='async';source.src=url;await source.decode();return source;
};
const cancelled=e=>e?.name==='AbortError';
const iq=(x,y,n)=>Math.round(n*clamp(x/y,0,1));
function imageFade(img){
  const w=img.width,h=img.height,c=make(w,h),ctx=c.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(img,0,0);
  ctx.globalCompositeOperation='destination-in';
  for(let i=0;i<2;i++){
    const g=ctx.createLinearGradient(0,0,i?w:0,i?0:h);
    g.addColorStop(0,'#0000');g.addColorStop(.065,'#000');g.addColorStop(.93,'#000');g.addColorStop(1,'#0000');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  }
  return c;
}
function makeNoise(){
  const c=make(256,256),ctx=c.getContext('2d',{willReadFrequently:true}),im=ctx.createImageData(256,256);
  let seed=5011;
  for(let i=0;i<im.data.length;i+=4){
    seed=Math.imul(seed,1664525)+1013904223|0;
    im.data[i]=im.data[i+1]=im.data[i+2]=seed>0?255:0;im.data[i+3]=(seed>>>28);
  }
  ctx.putImageData(im,0,0);
  return c;
}
const isLowPower=()=>navigator.deviceMemory<=4||navigator.hardwareConcurrency<=3;
function paintImage(ctx,img,rect,box){
  if(!img)return;
  const sx=ctx.canvas.width/box.width,sy=ctx.canvas.height/box.height;
  const x=(rect.w-box.w)*sx,y=(rect.n-box.n)*sy;
  ctx.drawImage(img,x,y,rect.width*sx,rect.height*sy);
}
const imageUrl=(z,x,y)=>'https://www.ign.es/wmts/pnoa-ma?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=OI.OrthoimageCoverage&STYLE=default&TILEMATRIXSET=GoogleMapsCompatible&TILEMATRIX='+z+'&TILEROW='+y+'&TILECOL='+x+'&FORMAT=image/jpeg';
const tiles=new Map();
async function getTile(z,x,y,signal){
  const key=z+'/'+x+'/'+y;
  if(tiles.has(key)){
    const tex=tiles.get(key);tiles.delete(key);tiles.set(key,tex);return tex;
  }
  const r=await fetch(imageUrl(z,x,y),{signal,credentials:'omit',referrerPolicy:'no-referrer'});
  if(!r.ok)throw Error('Mosaico no disponible.');
  const bitmap=await createImageBitmap(await r.blob());
  tiles.set(key,bitmap);
  if(tiles.size>(justa()?56:104))tiles.delete(tiles.keys().next().value);
  return bitmap;
}
export function requestsFor(box,cam,quality='normal'){
  // Escoger el nivel más alto que cubra la ventana completa con un
  // presupuesto acotado. Al encuadrar una garganta, la primera tesela
  // que se recibe es la del centro, la de mayor interés para el jugador.
  const limit=quality==='high'?42:quality==='low'?20:30;
  let z=clamp(Math.ceil(8+Math.log2(KM*cam.scale/242)),9,18);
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
    this.noise=makeNoise();this.prepared=false;this.disposed=false;
    this.resetCanvas();
    this.cam.heightAt=(x,y)=>this.zAt(x,y);
  }
  resetCanvas(){
    const node=make(1,1);node.className='terrain';
    node.setAttribute('aria-hidden','true');
    if(this.canvas)this.canvas.replaceWith(node);else this.parent.prepend(node);
    this.canvas=node;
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
    return {name,box:rectangle(name),ground,img:imageFade(img)};
  }
  async setRegion(name){
    this.cancel();this.local=null;this.ortho=null;
    this.sheet=await this.loadSheet(name);this.grid=null;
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
    this.grid=null;this.resetCanvas();
    this.ctx=this.canvas.getContext('2d',{alpha:false});
    if(this.prepared){this.resize();this.paint(true);this.events.engine?.(this.engine)}
  }
  resize(){
    const cam=this.cam;
    this.dpr=Math.min(devicePixelRatio||1,this.opts.quality==='high'?2:isLowPower()?1.15:1.55)*(this.ease||1);
    if(this.renderer){
      this.renderer.setPixelRatio(this.dpr);
      this.renderer.setSize(cam.w,cam.h,false);
    }else{
      this.canvas.width=Math.round(cam.w*this.dpr);
      this.canvas.height=Math.round(cam.h*this.dpr);
      this.ctx?.setTransform(this.dpr,0,0,this.dpr,0,0);
    }
    this.grid=null;
  }
  raw(x,y){
    if(this.local){
      const p=this.local.at(toLon(x),toLat(y));
      if(Number.isFinite(p))return Math.max(0,p);
    }
    const sheet=this.sheet;
    if(!sheet)return 0;
    const b=sheet.box;
    if(x>=b.w&&x<=b.e&&y>=b.n&&y<=b.s)return sheet.ground.elevation(x,y);
    return this.outer?.ground.elevation(x,y)||0;
  }
  zAt(x,y){
    const g=this.grid;
    if(!g||x<g.w||x>=g.e||y<g.n||y>=g.s)return this.raw(x,y);
    const a=(x-g.w)*g.rx,b=(y-g.n)*g.ry,i=Math.floor(a),j=Math.floor(b);
    const k=j*g.cols+i,l=k+g.cols,h=g.heights;
    return mix(mix(h[k],h[k+1],a-i),mix(h[l],h[l+1],a-i),b-j);
  }
  destroyMesh(){
    if(this.mesh){
      this.scene?.remove(this.mesh);
      this.mesh.geometry.dispose();this.mesh.material.map?.dispose();
      this.mesh.material.dispose();this.mesh=null;
    }
  }
  rebuild(view,quick){this.obra=null;deuna(this.levanta(view,quick))}
  // La lámina fina se prepara a trozos y sustituye a la anterior cuando está entera.
  mejora(view){
    const cam=this.cam,o=this.obra;
    if(o&&inside(o.box,view)&&o.scale>cam.scale*.64&&o.scale<cam.scale*1.9&&!this.otraVez)return;
    this.otraVez=false;
    const nueva=this.obra={box:null,scale:cam.scale};
    const paso=this.levanta(view,false,nueva);
    atrozos(paso,()=>this.obra===nueva&&!this.disposed&&nueva.box&&inside(nueva.box,cam.bounds(4))||!nueva.box&&this.obra===nueva)
      .then(()=>{if(this.obra===nueva){this.obra=null;if(!this.disposed)this.events.change?.('relief')}})
      .catch(()=>{if(this.obra===nueva)this.obra=null});
  }
  *levanta(view,quick,obra=null){
    const cam=this.cam;
    const low=this.opts.quality==='low'||isLowPower()||this.software;
    const box=grow(view,quick?.42:cam.zoom>2?.24:.16),escala=cam.scale;
    if(obra)obra.box=box;
    const sz=clamp(Math.max(box.width,box.height)*cam.scale*this.dpr,820,quick?1580:low?2048:justa()?2560:3328);
    const w=Math.ceil(sz*Math.min(1,box.width/box.height)),h=Math.ceil(sz*Math.min(1,box.height/box.width));
    const surface=make(w,h);
    const base=surface.getContext('2d',{alpha:false,willReadFrequently:this.software||!this.renderer});
    base.fillStyle='#153645';base.fillRect(0,0,w,h);
    base.imageSmoothingEnabled=true;
    base.imageSmoothingQuality='high';
    if(this.outer)paintImage(base,this.outer.img,this.outer.box,box);
    yield;
    paintImage(base,this.sheet.img,this.sheet.box,box);
    yield;
    if(this.ortho&&this.ortho.region===cam.region&&this.ortho.scale>cam.scale*.33&&this.ortho.scale<cam.scale*3.1){
      paintImage(base,this.ortho.img,this.ortho.box,box);
      yield;
    }
    if(this.style==='atlas'&&!quick&&cam.scale>1.85){
      yield* printRelief(base,cam,{...box,raw:(x,y)=>this.raw(x,y)},
        {software:low,local:this.local,night:this.renderer?0:this.dark,gpu:!!this.renderer});
    }
    // Preserve the geographic colours, then unify paper, ocean and roads.
    if(this.style!=='aerial'){
      base.globalCompositeOperation='soft-light';base.fillStyle='rgba(221,218,191,.24)';base.fillRect(0,0,w,h);
      base.globalCompositeOperation='source-over';
      base.fillStyle='rgba(241,234,201,.046)';base.fillRect(0,0,w,h);
    }
    if(this.style==='schematic'){
      base.globalCompositeOperation='saturation';base.fillStyle='rgba(83,83,83,.90)';base.fillRect(0,0,w,h);
      base.globalCompositeOperation='source-over';base.fillStyle='rgba(246,242,224,.50)';base.fillRect(0,0,w,h);
    }
    // Con tarjeta gráfica la noche es un tinte sobre la lámina: no hay que volver a pintarla.
    const dim=this.renderer?0:this.dark;
    if(dim>0){
      base.globalCompositeOperation='multiply';base.fillStyle=`rgba(32,59,103,${dim*.92})`;base.fillRect(0,0,w,h);
      base.globalCompositeOperation='source-over';base.fillStyle=`rgba(7,21,39,${dim*.55})`;base.fillRect(0,0,w,h);
    }
    yield;
    base.globalAlpha=.44;base.fillStyle=base.createPattern(this.noise,'repeat');base.fillRect(0,0,w,h);base.globalAlpha=1;
    const res=this.engine==='2D'?52:quick?142:low?236:this.opts.quality==='high'?584:408;
    const cols=Math.max(16,Math.floor(w*res/sz)+1),rows=Math.max(16,Math.floor(h*res/sz)+1);
    const heights=new Float32Array(rows*cols),rx=(cols-1)/box.width,ry=(rows-1)/box.height;
    for(let j=0;j<rows;j++){
      if(j%24===0)yield;
      const y=box.n+j/ry;
      for(let i=0;i<cols;i++)heights[j*cols+i]=this.raw(box.w+i/rx,y);
    }
    const grid={...box,rx,ry,cols,rows,heights,surface,scale:escala,quick};
    if(this.renderer)yield* this.makeMesh(grid);
    else{this.grid=grid;this.destroyMesh()}
  }
  *makeMesh(g){
    const cam=this.cam,T=this.T;
    const {cols,rows,heights:h,surface}=g;
    const geom=new T.PlaneGeometry(g.width,g.height,cols-1,rows-1);
    geom.rotateX(-Math.PI/2);
    const positions=geom.getAttribute('position'),colour=new Float32Array(positions.count*3);
    const kx=g.rx/(2*1000*cam.latitudeScale),ky=g.ry/(2*1000*cam.latitudeScale);
    const intensity=(this.style==='schematic'?.38:1)*1*
      (this.style==='atlas'&&!g.quick&&cam.scale>1.85?1-.40*clamp((cam.scale-1.6)/2.75,0,1):1);
    const maxLift=clamp(7/Math.sqrt(Math.max(.9,cam.scale)),1.6,6);
    for(let j=0;j<rows;j++){
      if(j%32===0)yield;
      for(let i=0;i<cols;i++){
        const k=j*cols+i,z=h[k];
        positions.setY(k,z);
        const dx=(h[k+(i<cols-1?1:0)]-h[k-(i?1:0)])*kx;
        const dy=(h[k+(j<rows-1?cols:0)]-h[k-(j?cols:0)])*ky;
        const sun=(dx*.79+dy*.61)*maxLift;
        const shade=clamp(sun,-.58,.44)*intensity*clamp(z/35,.1,1);
        const snow=clamp((z-1700)/1250,0,1);
        colour[k*3]=1+shade*1.12+snow*.06;
        colour[k*3+1]=1+shade+snow*.07;
        colour[k*3+2]=1+shade*.78+snow*.12;
      }
    }
    geom.setAttribute('color',new T.Float32BufferAttribute(colour,3));
    const map=new T.CanvasTexture(surface);map.colorSpace=T.SRGBColorSpace;
    if(this.software){map.generateMipmaps=false;map.minFilter=T.LinearFilter}
    suelta(map);
    const material=new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide});
    material.toneMapped=false;
    this.tint(material);
    this.destroyMesh();this.grid=g;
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
    const cam=this.cam;
    cam.update();
    const view=cam.bounds(10);
    const falta=!this.grid||!inside(this.grid,view)||this.grid.scale<cam.scale*.37;
    if(this.renderer&&!this.software&&this.grid){
      // Con tarjeta gráfica nunca se para el gesto: si la lámina se queda corta se
      // levanta una ligera, y la buena llega detrás.
      if(falta){this.rebuild(view,true);cam.update()}
      if(force)this.otraVez=true;
      if(!quick&&(this.otraVez||this.grid.quick||this.grid.scale<cam.scale*.64))this.mejora(view);
    }else if(force||falta||this.grid.scale<cam.scale*(quick?.37:.64)||(!quick&&this.grid.quick)){
      this.rebuild(view,quick);cam.update();
    }
    const g=this.grid;
    if(this.renderer){
      const c=this.aperture,D=20000;
      c.left=-cam.cx/cam.scale;c.right=(cam.w-cam.cx)/cam.scale;c.top=cam.cy/cam.scale;c.bottom=-(cam.h-cam.cy)/cam.scale;
      c.position.set(-cam.s*cam.st*D,cam.ct*D,cam.c*cam.st*D);
      c.up.set(cam.s*cam.ct,cam.st,-cam.c*cam.ct);
      c.lookAt(0,0,0);c.updateProjectionMatrix();
      this.mesh.position.set(g.w+g.width/2-cam.x,-cam.h0,g.n+g.height/2-cam.y);
      this.mesh.scale.set(1,Math.max(1e-8,cam.factor),1);
      try{this.renderer.render(this.scene,c)}
      catch(e){this.fallback(e)}
    }else{
      const ctx=this.ctx;
      ctx.save();ctx.translate(cam.cx,cam.cy);ctx.scale(cam.scale,cam.scale*cam.ct);
      ctx.rotate(-cam.bearing);
      ctx.drawImage(g.surface,g.w-cam.x,g.n-cam.y,g.width,g.height);
      ctx.restore();
    }
  }
  async detail(){
    const cam=this.cam;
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
      fetchPatch(req,signal).then(grid=>{
        if(this.disposed||signal.aborted||region!==cam.region)return;
        this.local=grid;this.events.change?.('height');
      }).catch(e=>{if(!cancelled(e)&&this.opts.diagnostics)console.warn(e)});
    }
    const list=requestsFor(box,cam,this.opts.quality);
    if(!list.length)return;
    const sx=256/list[0].width;
    const img=make(Math.min(3200,Math.ceil(box.width*sx)),Math.min(3200,Math.ceil(box.height*sx)));
    const ctx=img.getContext('2d',{willReadFrequently:true});
    let active=0,ok=0,published=0;
    const publish=last=>{
      if(!ok||ok===published||signal.aborted||this.disposed||region!==cam.region)return;
      // Nunca perder el área completa si se mueve la cámara sobre una
      // misma colección de imágenes en caché.
      if(!last&&(published||list.length<8||ok<Math.ceil(list.length*.4)))return;
      if(!last&&this.ortho?.z===list[0].z&&inside(this.ortho.box,view))return;
      this.ortho={region,box,img:imageFade(img),scale,z:list[0].z,count:ok,total:list.length};
      published=ok;
      this.events.change?.('photo');
    };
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
    await Promise.all([worker(),worker(),worker(),worker()]);
    if(signal.aborted||this.disposed||!ok||region!==cam.region)return;
    publish(true);
    if(ok<list.length)this.search=null;
  }
  cancel(){this.request?.abort();this.request=null;this.search=null}
  dispose(){
    this.disposed=true;this.cancel();this.destroyMesh();
    this.renderer?.dispose();this.canvas.remove();
    this.grid=null;this.ortho=null;this.sheet=null;this.outer=null;
  }
}
