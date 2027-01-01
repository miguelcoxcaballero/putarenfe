// Construcción de una lámina en coordenadas geográficas. Tanto el trabajador
// como la ruta de compatibilidad usan las mismas alturas y la misma luz.
import {clamp,toLat,toLon} from './geo.js';
import {printRelief} from './grabado.js';

function make(w,h){
  if(typeof document==='undefined')return new OffscreenCanvas(w,h);
  const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}
let noise;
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
export function raw({sheet,outer,local,fine},x,y){
  if(local){
    const p=local.at(toLon(x),toLat(y));
    if(Number.isFinite(p))return Math.max(0,p);
  }
  if(!sheet)return 0;
  const b=sheet.box;
  if(fine&&fine.region===sheet.name&&x>=b.w&&x<=b.e&&y>=b.n&&y<=b.s)return fine.elevation(x,y);
  if(x>=b.w&&x<=b.e&&y>=b.n&&y<=b.s)return sheet.ground.elevation(x,y);
  return outer?.ground.elevation(x,y)||0;
}
// Se recorta antes de escalar. A pie de estación la hoja continental
// completa mediría millones de píxeles en pantalla.
export function clipImage(ctx,source,box,x,y,sx,sy){
  if(!source)return;
  const {img,box:b}=source;
  const l=Math.max(box.w,b.w),t=Math.max(box.n,b.n),w=Math.min(box.e,b.e)-l,h=Math.min(box.s,b.s)-t;
  if(w<=0||h<=0)return;
  const dx=img.width/b.width,dy=img.height/b.height;
  const rx=(l-b.w)/b.width,ry=(t-b.n)/b.height,rw=w/b.width,rh=h/b.height;
  const dstX=(l-x)*sx,dstY=(t-y)*sy,dstW=w*sx,dstH=h*sy;
  // El fundido ocupa únicamente el borde de la hoja. En el interior de la
  // península no hace falta duplicar una imagen de once millones de píxeles.
  if(rx>=.065&&ry>=.065&&rx+rw<=.93&&ry+rh<=.93){
    ctx.drawImage(img,rx*img.width,ry*img.height,w*dx,h*dy,dstX,dstY,dstW,dstH);
    return;
  }
  const width=Math.ceil(w*Math.min(dx,sx)),height=Math.ceil(h*Math.min(dy,sy));
  const patch=make(width,height),pen=patch.getContext('2d');
  pen.imageSmoothingQuality=ctx.imageSmoothingQuality;
  pen.drawImage(img,rx*img.width,ry*img.height,w*dx,h*dy,0,0,width,height);
  pen.globalCompositeOperation='destination-in';
  for(let i=0;i<2;i++){
    const u=i?rx:ry,portion=i?rw:rh;
    if(u>=.065&&u+portion<=.93)continue;
    const size=(i?width:height)/portion,start=-size*u,end=start+size;
    const g=i?pen.createLinearGradient(start,0,end,0):pen.createLinearGradient(0,start,0,end);
    g.addColorStop(0,'#0000');g.addColorStop(.065,'#000');g.addColorStop(.93,'#000');g.addColorStop(1,'#0000');
    pen.fillStyle=g;pen.fillRect(0,0,width,height);
  }
  ctx.drawImage(patch,dstX,dstY,dstW,dstH);
  patch.width=patch.height=1;
}
// Retirada gradual de las ortofotos cuando su escala ya no coincide con el
// encuadre. La transición usa la misma curva en la base y en la malla.
export function photoBlend(ortho,region,scale){
  if(!ortho||ortho.region!==region)return 0;
  const ratio=scale/ortho.scale;
  const t=clamp(Math.min((ratio-.32)/.51,(3.06-ratio)/1.64),0,1);
  return t*t*(3-2*t);
}
export function tint(base,w,h,style,night,fast=false){
  if(style!=='aerial'){
    if(!fast){
      base.globalCompositeOperation='soft-light';base.fillStyle='rgba(221,218,191,.24)';base.fillRect(0,0,w,h);
      base.globalCompositeOperation='source-over';
    }
    base.fillStyle=fast?'rgba(234,227,196,.083)':'rgba(241,234,201,.046)';base.fillRect(0,0,w,h);
  }
  if(style==='schematic'){
    base.globalCompositeOperation='saturation';base.fillStyle='rgba(83,83,83,.90)';base.fillRect(0,0,w,h);
    base.globalCompositeOperation='source-over';base.fillStyle='rgba(246,242,224,.50)';base.fillRect(0,0,w,h);
  }
  if(night>0){
    base.globalCompositeOperation='multiply';base.fillStyle=`rgba(32,59,103,${night*.92})`;base.fillRect(0,0,w,h);
    base.globalCompositeOperation='source-over';base.fillStyle=`rgba(7,21,39,${night*.55})`;base.fillRect(0,0,w,h);
  }
}
function mesh(g,job){
  const {cols,rows,heights:h}=g,n=cols*rows;
  const position=new Float32Array(n*3),color=new Float32Array(n*3),uv=new Float32Array(n*2);
  const index=new (n>=65535?Uint32Array:Uint16Array)((rows-1)*(cols-1)*6);
  const kx=g.rx/(2*1000*job.latitudeScale),ky=g.ry/(2*1000*job.latitudeScale);
  const intensity=(job.style==='schematic'?.38:1)*
    (job.style==='atlas'&&job.scale>1.85?1-.40*clamp((job.scale-1.6)/2.75,0,1):1);
  const maxLift=clamp(7/Math.sqrt(Math.max(.9,job.scale)),1.6,6);
  let o=0;
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const k=j*cols+i,z=h[k],x=i/(cols-1),y=j/(rows-1);
    position[k*3]=(x-.5)*g.width;position[k*3+1]=z;position[k*3+2]=(y-.5)*g.height;
    uv[k*2]=x;uv[k*2+1]=1-y;
    if(i+1<cols&&j+1<rows){
      index[o++]=k;index[o++]=k+cols;index[o++]=k+1;
      index[o++]=k+cols;index[o++]=k+cols+1;index[o++]=k+1;
    }
    const dx=(h[k+(i<cols-1?1:0)]-h[k-(i?1:0)])*kx;
    const dy=(h[k+(j<rows-1?cols:0)]-h[k-(j?cols:0)])*ky;
    const sun=(dx*.79+dy*.61)*maxLift;
    const shade=clamp(sun,-.58,.44)*intensity*clamp(z/35,.1,1);
    const snow=clamp((z-1700)/1250,0,1);
    color[k*3]=1+shade*1.12+snow*.06;
    color[k*3+1]=1+shade+snow*.07;
    color[k*3+2]=1+shade*.78+snow*.12;
  }
  return {position,color,uv,index};
}
// De lejos, la foto aérea acaba en la orilla: el vuelo deja un festón oscuro mar adentro.
function enTierra({sheet,outer,fine},ortho,box,w,h){
  const k=Math.min(1,520/Math.max(w,h)),c=Math.ceil(w*k),r=Math.ceil(h*k),m=make(c,r),g=m.getContext('2d'),im=g.createImageData(c,r);
  const suelo=fine&&fine.region===sheet?.name?fine:sheet?.ground,b=sheet?.box;if(!b)return null;
  let mar=0;
  for(let j=0,o=3;j<r;j++){
    const y=box.n+(j+.5)*box.height/r;
    for(let i=0;i<c;i++,o+=4){
      const x=box.w+(i+.5)*box.width/c,z=x>=b.w&&x<=b.e&&y>=b.n&&y<=b.s?suelo.elevation(x,y):outer?.ground.elevation(x,y)||0;
      const t=clamp((z-.5)/1.2,0,1);im.data[o]=255*t;if(t<1)mar++;
    }
  }
  if(!mar)return null;
  g.putImageData(im,0,0);
  const capa=make(w,h),p=capa.getContext('2d');p.imageSmoothingQuality='high';
  clipImage(p,ortho,box,box.w,box.n,w/box.width,h/box.height);
  p.globalCompositeOperation='destination-in';p.drawImage(m,0,0,w,h);
  return capa;
}
// Grano de campo para cuando la hoja de España se estira más de lo que da: tres tamaños de
// mancha sujetos al terreno, no a la pantalla, así que no bailan al mover el mapa.
let manchas;
function hazManchas(){
  const n=512,c=make(n,n),k=c.getContext('2d'),im=k.createImageData(n,n),v=new Float32Array(n*n);
  let s=90210;const azar=()=>((s=Math.imul(s^s>>>15,2246822519)+3266489917|0)>>>0)/4294967296;
  for(const [celdas,peso] of [[8,.34],[16,.3],[32,.26],[64,.24],[128,.2],[256,.15]]){
    const g=Float32Array.from({length:celdas*celdas},azar),u=celdas/n;
    for(let y=0;y<n;y++){
      const fy=y*u,j=fy|0,ty=fy-j,sy=ty*ty*(3-2*ty),j2=(j+1)%celdas;
      for(let x=0;x<n;x++){
        const fx=x*u,i=fx|0,tx=fx-i,sx=tx*tx*(3-2*tx),i2=(i+1)%celdas;
        const a=g[j*celdas+i]*(1-sx)+g[j*celdas+i2]*sx,b=g[j2*celdas+i]*(1-sx)+g[j2*celdas+i2]*sx;
        v[y*n+x]+=(a*(1-sy)+b*sy-.5)*peso;
      }
    }
  }
  for(let i=0;i<v.length;i++){const t=clamp(128+v[i]*330,0,255);im.data[i*4]=t*1.02;im.data[i*4+1]=t;im.data[i*4+2]=t*.94;im.data[i*4+3]=255}
  k.putImageData(im,0,0);return c;
}
function campo(ctx,box,scale,w,h,fuerza){
  manchas??=hazManchas();
  ctx.save();ctx.globalCompositeOperation='soft-light';
  const px=w/box.width;
  for(const [km,a] of [[24,.5],[5.2,.55],[1.3,.5]]){
    const k=km*px/512;if(k<.22||k>9)continue;
    const p=ctx.createPattern(manchas,'repeat'),e=km;
    p.setTransform(new DOMMatrix([k,0,0,k,-((box.w%e)+e)%e*px,-((box.n%e)+e)%e*px]));
    ctx.globalAlpha=a*fuerza;ctx.fillStyle=p;ctx.fillRect(0,0,w,h);
  }
  ctx.restore();
}
export function build(source,job){
  const {box,scale,dpr,low,compact,high,gpu,style,night}=job;
  const sz=clamp(Math.max(box.width,box.height)*scale*dpr,820,low?2048:compact?2560:3328);
  const w=Math.ceil(sz*Math.min(1,box.width/box.height)),h=Math.ceil(sz*Math.min(1,box.height/box.width));
  const surface=make(w,h);
  const base=surface.getContext('2d',{alpha:false,willReadFrequently:!gpu||low});
  base.fillStyle='#153645';base.fillRect(0,0,w,h);
  base.imageSmoothingQuality='high';
  const draw=img=>clipImage(base,img,box,box.w,box.n,w/box.width,h/box.height);
  draw(source.outer);draw(source.sheet);
  const {local,ortho,fine}=source;
  const alpha=photoBlend(ortho,job.region,scale);
  // Va debajo de la foto: fuera de España no hay vuelo y es lo que se ve.
  if(scale>5)campo(base,box,scale,w,h,(alpha?.7:1)*clamp((scale-5)/9,0,1)*(1-night*.5));
  if(alpha){
    const foto=scale<26&&enTierra(source,ortho,box,w,h);
    base.globalAlpha=alpha;if(foto)base.drawImage(foto,0,0,w,h);else draw(ortho);base.globalAlpha=1;
  }
  if(style==='atlas'&&scale>1.85){
    printRelief(base,job,{...box,raw:(x,y)=>raw(source,x,y)},{software:low,local:local||(fine?{step:233}:null),night,gpu});
  }
  tint(base,w,h,style,night);
  noise??=makeNoise();
  base.globalAlpha=.44;base.fillStyle=base.createPattern(noise,'repeat');base.fillRect(0,0,w,h);base.globalAlpha=1;
  const res=!gpu?52:low?236:high?584:408;
  const cols=Math.max(16,Math.floor(w*res/sz)+1),rows=Math.max(16,Math.floor(h*res/sz)+1);
  const heights=new Float32Array(rows*cols),rx=(cols-1)/box.width,ry=(rows-1)/box.height;
  for(let j=0;j<rows;j++){
    const y=box.n+j/ry;
    for(let i=0;i<cols;i++)heights[j*cols+i]=raw(source,box.w+i/rx,y);
  }
  const grid={...box,rx,ry,cols,rows,heights,scale,surface};
  if(gpu)grid.buffers=mesh(grid,job);
  return grid;
}
