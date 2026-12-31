// Canonical points are always [longitude, latitude] in degrees. Rendering uses
// Web Mercator kilometres (+y south), all alignment calculations use ground metres.
export const ASSETS=new URL(typeof __DIST_ROOT__==='undefined'?'../':__DIST_ROOT__,import.meta.url);
export const file=name=>new URL(name,ASSETS).href;
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
export const mix=(a,b,t)=>a+(b-a)*t;
export const RAD=Math.PI/180;
export const KM=40075.01668557849/256;
export const REGIONS={
  marco:{name:'Europa occidental',id:'marco',rect:[108,84,36,28],center:[-2,39],km:2200},
  peninsula:{name:'Península y Baleares',id:'peninsula',rect:[119,91,14,12],center:[-3.54,40.31],km:1068},
  canarias:{name:'Canarias',id:'canarias',rect:[114,105,6,4],center:[-15.73,28.46],km:548}
};
export const regionFor=p=>p[1]<31?'canarias':'peninsula';
export const toX=lon=>lon*(256/360)*KM;
export const toY=lat=>-Math.asinh(Math.tan(clamp(lat,-84.9,84.9)*RAD))*(128/Math.PI)*KM;
export const toLon=x=>x*(360/256)/KM;
export const toLat=y=>Math.atan(Math.sinh(-y*Math.PI/(128*KM)))/RAD;
export const project=([lon,lat])=>[toX(lon),toY(lat)];
export const unproject=([x,y])=>[toLon(x),toLat(y)];
export const coordinates=node=>[node.lon,node.lat];
export function distance(a,b){
  const dlat=(b[1]-a[1])*RAD*.5,dlon=(b[0]-a[0])*RAD*.5;
  return 12742.0176*Math.asin(Math.min(1,Math.sqrt(Math.sin(dlat)**2+Math.cos(a[1]*RAD)*Math.cos(b[1]*RAD)*Math.sin(dlon)**2)));
}
export function lengths(pts){
  const cum=new Float64Array(pts.length);
  for(let i=1;i<pts.length;i++)cum[i]=cum[i-1]+distance(pts[i-1],pts[i]);
  return cum;
}
export function indexAt(cum,km){
  let a=0,b=cum.length-1;
  while(b-a>1){const m=(a+b)>>1;if(cum[m]<=km)a=m;else b=m}
  return a;
}
export function pointAt(pts,cum,km){
  if(km<=0||pts.length<2)return pts[0];
  if(km>=cum.at(-1))return pts.at(-1);
  const a=indexAt(cum,km),t=clamp((km-cum[a])/(cum[a+1]-cum[a]||1),0,1);
  return [mix(pts[a][0],pts[a+1][0],t),mix(pts[a][1],pts[a+1][1],t)];
}
export function sampleEvery(pts,step,min=1,max=5000) {
  const cum=lengths(pts),km=cum.at(-1),n=clamp(Math.ceil(km/step),min,max);
  return {km,step:km/n,pts:Array.from({length:n+1},(_,i)=>pointAt(pts,cum,km*i/n))};
}
export function thinPath(pts,precision=.03){
  if(pts.length<3)return pts;
  const scale=111.2*Math.cos(pts[0][1]*RAD);
  const queue=[[0,pts.length-1]],keep=new Uint8Array(pts.length);
  keep[0]=keep[pts.length-1]=1;
  while(queue.length){
    const [a,b]=queue.pop(),p=pts[a],q=pts[b],x=(q[0]-p[0])*scale,y=(q[1]-p[1])*111.2,len=x*x+y*y||1;
    let err=precision**2,k=-1;
    for(let i=a+1;i<b;i++){
      const dx=(pts[i][0]-p[0])*scale,dy=(pts[i][1]-p[1])*111.2,t=clamp((dx*x+dy*y)/len,0,1),d=(dx-t*x)**2+(dy-t*y)**2;
      if(d>err){k=i;err=d}
    }
    if(k<0)continue;
    keep[k]=1;
    if(k>a+1)queue.push([a,k]);
    if(k<b-1)queue.push([k,b]);
  }
  return pts.filter((_,i)=>keep[i]);
}

// A byte-aligned delta raster. Zero is seawater. Of other values the low
// two bits (after subtracting 1) encode lakes and built-up areas.
const heightOf=v=>v===0?0:((v-1)&~3)+2;
export class Ground {
  constructor(region,scale,data){
    this.region=region;this.scale=scale;this.data=data;
    const [x,y,w,h]=REGIONS[region].rect;
    this.w=w*scale;this.h=h*scale;this.x=(x-128)*KM;this.y=(y-128)*KM;
    this.pixel=KM/scale;
    this.resolution=Math.round(this.pixel*1000*Math.cos(REGIONS[region].center[1]*RAD));
    if(!data||data.length!==this.w*this.h)throw new Error('El modelo de elevaciones está incompleto.');
  }
  info(){return {region:this.region,scale:this.scale,data:this.data}}
  contains(p){
    const x=(toX(p[0])-this.x)/this.pixel,y=(toY(p[1])-this.y)/this.pixel;
    return x>=0&&x<this.w&&y>=0&&y<this.h;
  }
  raw(lon,lat){
    const x=Math.floor((toX(lon)-this.x)/this.pixel),y=Math.floor((toY(lat)-this.y)/this.pixel);
    if(x<0||y<0||x>=this.w||y>=this.h)return 0;
    return this.data[y*this.w+x];
  }
  flags(lon,lat){
    const v=this.raw(lon,lat);
    return v===0?4:(v-1)&3;
  }
  at(lon,lat){return this.elevation(toX(lon),toY(lat))}
  elevation(x,y){
    x=(x-this.x)/this.pixel-.5;
    y=(y-this.y)/this.pixel-.5;
    if(x<0||y<0||x>=this.w-1||y>=this.h-1)return 0;
    const a=x|0,b=y|0,k=b*this.w+a,dx=x-a,dy=y-b,f=this.data,r=k+this.w;
    return mix(mix(heightOf(f[k]),heightOf(f[k+1]),dx),mix(heightOf(f[r]),heightOf(f[r+1]),dx),dy);
  }
  static async unpack(region,detail,bytes){
    const scale=region==="marco"?64:detail?512:128,[,,dx,dy]=REGIONS[region].rect;
    const width=dx*scale,height=dy*scale,n=width*height;
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    // Read byte planes directly into their destination to cap peak memory.
    const data=new Uint16Array(n);
    const reader=stream.getReader();
    let offset=0;
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      const split=clamp(n-offset,0,value.length);
      if(split)data.set(value.subarray(0,split),offset);
      for(let i=split;i<value.length;i++)data[offset+i-n]|=value[i]<<8;
      offset+=value.length;
    }
    if(offset!==2*n)throw new Error('Descarga del terreno incompleta.');
    for(let j=0,k=0;j<height;j++)for(let i=0,v=0;i<width;i++,k++){
      v=(v+data[k])&65535;
      data[k]=v;
    }
    return new Ground(region,scale,data);
  }
  static async get(region,detail=false){
    const r=await fetch(file('red/atlas/'+region+(detail?'-terreno.bin':'-vista.bin')));
    if(!r.ok)throw Error('No se pudo leer el mapa. Comprueba tu conexión.');
    return Ground.unpack(region,detail,await r.arrayBuffer());
  }
}
