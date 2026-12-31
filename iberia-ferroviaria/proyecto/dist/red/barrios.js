// Planimetric context for the last zooms of the atlas. OSM features remain
// flat linework. The only buildings opened as detailed 3D scenes are stations.
import {toLon,toLat,toX,toY,clamp} from './geo.js';
import {json,decode} from './catalogo.js';
import {line} from './carta.js';
const source='red/atlas/calles/';
const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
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
    for(let i=0;i<data.length;i++){
      const [type,raw,title]=data[i],p=decode(raw),xy=new Float64Array(p.length*2);
      let w=Infinity,e=-Infinity,n=Infinity,s=-Infinity;
      for(let j=0;j<p.length;j++){
        const lon=xy[2*j]=toX(p[j][0]),lat=xy[2*j+1]=toY(p[j][1]);
        w=Math.min(lon,w);e=Math.max(lon,e);n=Math.min(lat,n);s=Math.max(s,lat);
      }
      const feature={type,title,w,e,n,s,xy};
      if(e-w>10||s-n>10)this.large.push(feature);
      else for(const key of boundingCells(feature)){
        if(!this.cells.has(key))this.cells.set(key,[]);
        this.cells.get(key).push(feature);
      }
      if(i%7200===7199){
        await nextFrame();
        if(gone())return false;
      }
    }
    return true;
  }
}
function tileKeys(view,pad){
  const box=[toLon(view.w),toLon(view.e),toLat(view.s),toLat(view.n)];
  const keys=[];
  for(let a=Math.floor((box[0]-pad)*2);a<=Math.floor((box[1]+pad)*2);a++){
    for(let b=Math.floor((box[2]-pad)*2);b<=Math.floor((box[3]+pad)*2);b++)keys.push(a+'_'+b);
  }
  return keys;
}
export class Streets{
  constructor(){
    this.loaded=new Map();this.fetchers=new Map();this.labels=[];this.disposed=false;
  }
  async load(cam,change){
    if(cam.scale<6.45||cam.region==='canarias'||this.disposed)return;
    if(!this.index){
      this.task??=json(source+'index.json').catch(()=>({}));
      this.index=await this.task;
    }
    const keys=tileKeys(cam.bounds(),.021);
    const center=tileKeys({w:cam.x,e:cam.x,n:cam.y,s:cam.y},0)[0];
    const priority=k=>k===center?1e8:0;
    this.wanted=keys.filter(k=>this.index[k]).sort((a,b)=>priority(b)-priority(a)||this.index[a][1]-this.index[b][1]).slice(0,12);
    if(this.disposed)return;
    let inView=0;
    for(const k of this.wanted){
      if(this.loaded.has(k)){inView+=this.loaded.get(k).count;continue}
      if(inView>240000)break;
      inView+=this.index[k][0];
      if(this.fetchers.has(k))continue;
      this.fetchers.set(k,true);
      this.fetch(k).then(ok=>{
        if(ok&&!this.disposed&&this.wanted?.includes(k)){
          clearTimeout(this.timer);
          this.timer=setTimeout(change,110);
        }
      }).catch(()=>{}).finally(()=>this.fetchers.delete(k));
    }
    this.trim();
  }
  async fetch(k){
    const data=await json(source+k+'.bin');
    if(this.disposed||!this.wanted.includes(k))return false;
    const tile=new Tile();
    const ok=await tile.parse(data,()=>this.disposed||!this.wanted.includes(k));
    if(!ok||this.disposed)return false;
    this.loaded.set(k,tile);this.trim();
    return true;
  }
  trim(){
    let total=0;
    for(const t of this.loaded.values())total+=t.count;
    for(const [k,t] of this.loaded){
      if(total<265000)break;
      if(!this.wanted.includes(k)){this.loaded.delete(k);total-=t.count}
    }
  }
  draw(ctx,c,view,st,night,quick){
    this.labels=[];
    if(c.scale<6.5||!this.loaded.size||st.layer==='aerial'||st.streets===false||quick&&c.scale<15)return;
    const seen=new Set(),cells=boundingCells(view),groups=Array.from({length:9},()=>new Path2D());
    const names=new Set();
    const active=keepAtZoom.map((at,k)=>c.scale>=at&&(!quick||k<2||k===4||k===5));
    const build=obj=>{
      if(!active[obj.type]||obj.e<view.w||obj.w>view.e||obj.s<view.n||obj.n>view.s||seen.has(obj))return;
      seen.add(obj);
      const {type,title,xy}=obj,path=groups[type];
      const width=(obj.e-obj.w)*c.scale,height=(obj.s-obj.n)*c.scale;
      if(type>=5&&width+height<3.8)return;
      const isPlace=type===6||type===5||type===8;
      if(!quick&&title&&c.scale>=46&&!names.has(title)&&width+height>Math.max(58,title.length*6)&&this.labels.length<110){
        const [x,y]=c.xy((obj.w+obj.e)*.5,(obj.s+obj.n)*.5);
        let a=isPlace?0:Math.atan2(xy.at(-1)-xy[1],xy.at(-2)-xy[0])-c.bearing;
        if(Math.cos(a)<0)a+=Math.PI;
        if(c.onMap([x,y])&&(isPlace||Math.abs(Math.sin(a))<.91)){
          this.labels.push({x,y,title,type,a,area:width+height});names.add(title);
        }
      }
      for(let i=0;i<xy.length;i+=2){
        const p=c.xy(xy[i],xy[i+1]);
        if(i===0)path.moveTo(...p);else path.lineTo(...p);
      }
      if(type>=5)path.closePath();
    };
    for(const tile of this.loaded.values()){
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
    if(st.layer==='altitude')ctx.globalAlpha*=.43;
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
    this.labels.sort((a,b)=>b.area-a.area);
  }
  annotate(ctx,space,night){
    if(!this.labels?.length)return;
    ctx.save();
    let n=0;
    for(const {x,y,a,title,type} of this.labels){
      const road=type===1;
      ctx.font=road?'540 10.5px Inter':'italic 520 13.2px Literaria';
      const w=ctx.measureText(title).width,h=13;
      const bw=Math.abs(w*Math.cos(a))+Math.abs(h*Math.sin(a)),bh=Math.abs(h*Math.cos(a))+Math.abs(w*Math.sin(a));
      if(!space.register(x-bw/2-5,y-bh/2-6,bw+10,bh+12))continue;
      ctx.save();
      ctx.translate(x,y);ctx.rotate(a);
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
      ctx.lineWidth=3.1;ctx.strokeStyle=night?'#132233ec':'#f7f3e4ed';
      ctx.fillStyle=night?'#d7e3de':type===6?'#315937':type===4||type===5?'#26596a':'#454538';
      ctx.strokeText(title,0,0);ctx.fillText(title,0,0);ctx.restore();
      if(++n>=22)break;
    }
    ctx.restore();
  }
  dispose(){
    clearTimeout(this.timer);
    this.disposed=true;this.loaded.clear();this.labels=[];
  }
}
