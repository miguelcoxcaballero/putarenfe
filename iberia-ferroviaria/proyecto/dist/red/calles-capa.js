// Este módulo puede ejecutarse en el trabajador o, en navegadores antiguos,
// con tandas breves en la ventana. Las formas se conservan una sola vez.
import {file,clamp,toX,toY} from './geo.js';
import {elevation} from './fotograma.js';
const source='red/atlas/calles/';
const worker=typeof document==='undefined';
const yieldTask=()=>new Promise(resolve=>setTimeout(resolve,0));
const chunk=2.2;
const cell=(a,b)=>a*65536+b;
function boundingCells(box){
  const cells=[];
  for(let i=Math.floor(box.w/chunk);i<=Math.floor(box.e/chunk);i++){
    for(let j=Math.floor(box.n/chunk);j<=Math.floor(box.s/chunk);j++)cells.push(cell(i,j));
  }
  return cells;
}
const keepAtZoom=[6.5,17.2,38,103,7,10,19,91,36];
class Tile{
  constructor(){this.cells=new Map();this.large=[];this.count=0}
  async parse(data,gone){
    this.count=data.length;
    let start=performance.now();
    for(let i=0;i<data.length;i++){
      const [type,raw,title]=data[i],xy=coordinates(raw);
      data[i]=null;
      let w=Infinity,e=-Infinity,n=Infinity,s=-Infinity;
      for(let j=0;j<xy.length;j+=2){
        const lon=xy[j],lat=xy[j+1];
        w=Math.min(lon,w);e=Math.max(lon,e);n=Math.min(lat,n);s=Math.max(s,lat);
      }
      const feature={type,title,w,e,n,s,xy};
      if(e-w>10||s-n>10)this.large.push(feature);
      else for(const key of boundingCells(feature)){
        if(!this.cells.has(key))this.cells.set(key,[]);
        this.cells.get(key).push(feature);
      }
      if((i&511)===511&&performance.now()-start>(worker?25:4)){
        await yieldTask();
        start=performance.now();
        if(gone())return false;
      }
    }
    return true;
  }
}

// Mismo delta zigzag de catalogo.decode, sin listas intermedias de parejas
// de coordenadas. El archivo de Madrid contiene más de noventa mil líneas.
function coordinates(code){
  let n=0;
  for(let i=0;i<code.length;i++)if(code.charCodeAt(i)<95)n++;
  if(n%2)throw Error('Geometría incompleta.');
  const xy=new Float64Array(n);
  let i=0,x=0,y=0;
  function read(){
    let value=0,shift=0,b;
    do{
      if(i>=code.length||shift>30)throw Error('Geometría incompleta.');
      b=code.charCodeAt(i++)-63;value|=(b&31)<<shift;shift+=5;
    }while(b>=32);
    return value&1?~(value>>1):value>>1;
  }
  for(let j=0;j<n;j+=2){
    xy[j]=toX((x+=read())*1e-5);xy[j+1]=toY((y+=read())*1e-5);
  }
  if(i<code.length)throw Error('Geometría incompleta.');
  return xy;
}

export class Plans{
  constructor(report){
    this.report=report;this.tiles=new Map();this.requests=new Map();this.wanted=new Set();this.failed=new Map();
  }
  cover(keys,compact){
    this.compact=compact;this.wanted=new Set(keys);
    for(const [key,ctrl] of this.requests)if(!this.wanted.has(key))ctrl.abort();
    for(const key of keys){
      const tile=this.tiles.get(key);
      if(tile){this.tiles.delete(key);this.tiles.set(key,tile)}
    }
    this.trim();this.start();
  }
  trim(){
    let count=0;
    for(const tile of this.tiles.values())count+=tile.count;
    for(const [key,tile] of this.tiles){
      if(count<=(this.compact?155000:265000)&&this.tiles.size<=26)break;
      if(!this.wanted.has(key)){this.tiles.delete(key);count-=tile.count;this.report({forget:key})}
    }
  }
  start(){
    for(const key of this.wanted){
      if(this.requests.size>=(this.compact?2:3))break;
      if(this.tiles.has(key)||this.requests.has(key)||this.failed.get(key)>performance.now())continue;
      const ctrl=new AbortController();
      this.requests.set(key,ctrl);
      this.fetch(key,ctrl.signal).catch(()=>{
        if(!ctrl.signal.aborted)this.failed.set(key,performance.now()+8000);
      }).finally(()=>{
        this.requests.delete(key);this.start();
      });
    }
  }
  async fetch(key,signal){
    const r=await fetch(file(source+key+'.bin'),{signal,priority:'low'});
    if(!r.ok)throw Error('Tesela no disponible');
    const data=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
    if(signal.aborted)return;
    const tile=new Tile();
    const ok=await tile.parse(data,()=>signal.aborted);
    if(!ok||signal.aborted)return;
    this.tiles.set(key,tile);this.trim();
    this.report({loaded:key,count:tile.count});
  }
  dispose(){
    this.wanted.clear();this.tiles.clear();
    for(const ctrl of this.requests.values())ctrl.abort();
  }
}
function line(ctx,path,width,color,dash){
  ctx.lineWidth=width;ctx.strokeStyle=color;ctx.lineCap='round';ctx.lineJoin='round';
  if(dash)ctx.setLineDash(dash);ctx.stroke(path);if(dash)ctx.setLineDash([]);
}
export function paint(tiles,{camera:c,night,view,layer,pad,ratio},grid){
  const width=c.w+pad*2,height=c.h+pad*2,labels=[];
  const image=worker?new OffscreenCanvas(1,1):document.createElement('canvas');
  image.width=Math.round(width*ratio);image.height=Math.round(height*ratio);
  const ctx=image.getContext('2d',{alpha:true});
  ctx.setTransform(image.width/width,0,0,image.height/height,0,0);ctx.translate(pad,pad);
  c.xy=(x,y)=>{
    const z=c.factor&&grid&&x>=grid.w&&x<grid.e&&y>=grid.n&&y<grid.s?elevation(grid,x,y)*c.factor-c.h0:0;
    const dx=x-c.x,dy=y-c.y;
    return [c.cx+(c.c*dx+c.s*dy)*c.scale,c.cy+((-c.s*dx+c.c*dy)*c.ct-z*c.st)*c.scale];
  };
  c.onMap=([x,y])=>x>-pad&&x<=c.w+pad&&y>-pad&&y<=c.h+pad;
  const seen=new Set(),cells=boundingCells(view),groups=Array.from({length:9},()=>new Path2D());
  const names=new Set();
  const active=keepAtZoom.map((at,k)=>c.scale>=at);
  const build=obj=>{
    if(!active[obj.type]||obj.e<view.w||obj.w>view.e||obj.s<view.n||obj.n>view.s||seen.has(obj))return;
    seen.add(obj);
    const {type,title,xy}=obj,path=groups[type];
    const width=(obj.e-obj.w)*c.scale,height=(obj.s-obj.n)*c.scale;
    if(type>=5&&width+height<3.8)return;
    const isPlace=type===6||type===5||type===8;
    if(title&&c.scale>=46&&!names.has(title)&&width+height>Math.max(58,title.length*6)&&labels.length<110){
      const [x,y]=c.xy((obj.w+obj.e)*.5,(obj.s+obj.n)*.5);
      let a=isPlace?0:Math.atan2(xy.at(-1)-xy[1],xy.at(-2)-xy[0])-c.bearing;
      if(Math.cos(a)<0)a+=Math.PI;
      if(c.onMap([x,y])&&(isPlace||Math.abs(Math.sin(a))<.91)){
        labels.push({x,y,title,type,a,area:width+height});names.add(title);
      }
    }
    for(let i=0;i<xy.length;i+=2){
      const p=c.xy(xy[i],xy[i+1]);
      if(i===0)path.moveTo(p[0],p[1]);else path.lineTo(p[0],p[1]);
    }
    if(type>=5)path.closePath();
  };
  for(const tile of tiles){
    for(const row of tile.large)build(row);
    for(const cell of cells){
      const list=tile.cells.get(cell);
      if(list)for(const obj of list)build(obj);
    }
  }
  const fill=(i,color)=>{if(active[i]){ctx.fillStyle=color;ctx.fill(groups[i])}};
  const paint=(i,width,color,dash=null)=>{if(active[i])line(ctx,groups[i],width,color,dash)};
  const z=c.scale,scale=clamp(z/112,.39,3.8);
  ctx.save();ctx.globalAlpha=clamp(.17+(z-6.5)*.021,.18,.88);
  if(layer==='altitude')ctx.globalAlpha*=.43;
  fill(6,night?'#153d3cbd':'#86a677bf');
  fill(8,night?'#253546a7':'#cebea577');
  fill(5,night?'#0c2836':'#3c899e');
  paint(4,1.3+scale*.85,night?'#2e6582':'#438397');
  if(!night&&active[7]){
    ctx.save();ctx.translate(.81*scale,1.22*scale);fill(7,'#3e454278');ctx.restore();
  }
  fill(7,night?'#394657bd':'#e1d8c6df');
  paint(7,.71,night?'#61768654':'#817664a3');
  const walk=clamp(scale*.6,.68,1.8);
  paint(3,walk,night?'#617184':'#f7f2e4',[2.2,2.4]);
  paint(2,.96+scale*1.35,night?'#313d48':'#756e65b3');
  paint(1,1.45+scale*2.35,night?'#182e3d':'#796a55aa');
  paint(0,2.25+scale*3.1,night?'#192d40':'#795b43ad');
  paint(2,.37+scale*1.18,night?'#9b8a6e':'#f6edd8');
  paint(1,.78+scale*2.06,night?'#cca06e':'#f9f2d5');
  paint(0,1.15+scale*2.67,night?'#ffd18e':'#ebc98e');
  ctx.restore();
  labels.sort((a,b)=>b.area-a.area);
  return {labels,features:seen.size,image:worker?image.transferToImageBitmap():image};
}
