// Public Spanish elevation services. Neither service needs an account.
// Use only the requested corridor; cached data never contains player details.
import {clamp,distance,indexAt,lengths,mix,pointAt,thinPath,RAD} from './geo.js';
export const MDT='https://servicios.idee.es/wcs-inspire/mdt';
export const PROFILE='https://api-processes.idee.es/processes/elevationProfile/execution?f=json';
const CACHE='tenfe-mdt02-v1';
const loaded=new Map();
const keep=(map,key,value,limit)=>{
  map.delete(key);map.set(key,value);
  if(map.size>limit)map.delete(map.keys().next().value);
  return value;
};
function signalFor(signal,ms){
  if(typeof AbortSignal.any==='function')return AbortSignal.any([signal,AbortSignal.timeout(ms)].filter(Boolean));
  const ctl=new AbortController();
  const id=setTimeout(()=>ctl.abort(),ms);
  signal?.addEventListener('abort',()=>{clearTimeout(id);ctl.abort()},{once:true});
  return ctl.signal;
}

// Baseline, uncompressed signed-16 TIFF as advertised and returned by WCS.
// Check IFD dimensions and strip sizes before allocating the elevation array.
export function readGrid(buf){
  const v=new DataView(buf),order=v.getUint16(0),le=order===0x4949;
  const u16=i=>v.getUint16(i,le),u32=i=>v.getUint32(i,le);
  if((!le&&order!==0x4d4d)||u16(2)!==42)throw Error('El IGN no devolvió una tesela de elevaciones.');
  const pos=u32(4),count=u16(pos),tag={};
  if(count>256||pos+2+count*12>buf.byteLength)throw Error('Cabecera TIFF incorrecta.');
  for(let i=0;i<count;i++){
    const t=pos+2+i*12,key=u16(t),kind=u16(t+2),n=u32(t+4);
    if(![256,257,258,259,273,277,278,279,339].includes(key))continue;
    if(![3,4].includes(kind)||n>10000)throw Error('Formato de elevación desconocido.');
    const unit=kind===3?2:4,offset=n*unit<=4?t+8:u32(t+8);
    tag[key]=Array.from({length:n},(_,j)=>unit===2?u16(offset+j*2):u32(offset+j*4));
  }
  const w=tag[256]?.[0],h=tag[257]?.[0],rows=tag[278]?.[0]||h;
  if(!w||!h||w*h>4e6||tag[258]?.[0]!==16||tag[259]?.[0]!==1||
    (tag[277]?.[0]||1)!==1||!tag[273]||!tag[279])throw Error('Formato no admitido del servicio geográfico.');
  const data=new Int16Array(w*h);
  for(let i=0;i<Math.ceil(h/rows);i++){
    const n=Math.min(rows,h-i*rows)*w,start=tag[273][i];
    if(start===undefined||tag[279][i]!==2*n||start+2*n>buf.byteLength)throw Error('El IGN devolvió una tesela incompleta.');
    const first=i*rows*w;
    if(le&&start%2===0)data.set(new Int16Array(buf,start,n),first);
    else for(let j=0;j<n;j++)data[first+j]=v.getInt16(start+j*2,le);
  }
  return {w,h,data};
}

export function requestFor(bounds,step,limit=768){
  const [west,south,east,north]=bounds,cos=Math.cos((south+north)*.5*RAD);
  const sx=(east-west)*111195*cos,sy=(north-south)*111195;
  const pixel=Math.max(step,Math.max(sx,sy)/limit);
  const w=clamp(Math.round(sx/pixel),2,limit),h=clamp(Math.round(sy/pixel),2,limit);
  const bbox=bounds.map(v=>v.toFixed(7)).join(',');
  const url=MDT+`?service=WCS&version=1.0.0&request=GetCoverage&coverage=Elevacion4258_2&crs=EPSG:4258&bbox=${bbox}&width=${w}&height=${h}&format=image/tiff`;
  return {url,w,h,bounds,step:Math.max(sx/w,sy/h)};
}
export class Patch {
  constructor(req,grid){
    Object.assign(this,grid);
    if(grid.w!==req.w||grid.h!==req.h)throw Error('El tamaño del recorte no coincide.');
    [this.west,this.south,this.east,this.north]=req.bounds;
    this.dx=this.w/(this.east-this.west);this.dy=this.h/(this.north-this.south);
    this.step=req.step;
  }
  covers(lon,lat){
    return lon>=this.west&&lon<=this.east&&lat>=this.south&&lat<=this.north;
  }
  at(lon,lat){
    if(!this.covers(lon,lat))return NaN;
    const x=clamp((lon-this.west)*this.dx-.5,0,this.w-1.00001);
    const y=clamp((this.north-lat)*this.dy-.5,0,this.h-1.00001);
    const i=x|0,j=y|0,n=j*this.w+i,k=n+this.w,f=this.data;
    const a=f[n],b=f[n+1],c=f[k],d=f[k+1];
    // Service voids include -32768 and -36. Spain also has a few low areas
    // below mean sea level, so do not simply classify zero as a void.
    if(Math.min(a,b,c,d)<-12||Math.max(a,b,c,d)>4350)return NaN;
    return mix(mix(a,b,x-i),mix(c,d,x-i),y-j);
  }
}

async function persisted(url,response){
  if(typeof caches==='undefined')return null;
  try{
    const cache=await caches.open(CACHE);
    if(!response)return await cache.match(url);
    const list=await cache.keys();
    for(let i=0;i<list.length-43;i++)await cache.delete(list[i]);
    await cache.put(url,response);
  }catch{}
  return null;
}
export async function fetchPatch(req,signal){
  if(loaded.has(req.url))return loaded.get(req.url);
  const cached=await persisted(req.url);
  const res=cached||await fetch(req.url,{credentials:'omit',referrerPolicy:'no-referrer',signal:signalFor(signal,18000)});
  if(!res.ok)throw Error('El servicio de elevaciones está temporalmente indisponible.');
  const buf=await res.arrayBuffer(),patch=new Patch(req,readGrid(buf));
  if(!cached)persisted(req.url,new Response(buf,{headers:{'Content-Type':'image/tiff'}}));
  return keep(loaded,req.url,patch,28);
}

export class Survey {
  constructor(base,patches,coverage){
    this.base=base;this.patches=patches.slice().sort((a,b)=>a.step-b.step);
    this.resolution=Math.max(2,Math.round(this.patches.at(-1)?.step||base.resolution));
    this.survey={level:'mdt02',step:this.resolution,finest:Math.round(this.patches[0]?.step||this.resolution),patches:patches.length,coverage};
  }
  contains(p){return this.base.contains(p)}
  at(lon,lat){
    for(const patch of this.patches){
      if(!patch.covers(lon,lat))continue;
      const z=patch.at(lon,lat);
      if(Number.isFinite(z))return z;
    }
    return this.base.at(lon,lat);
  }
  flags(lon,lat){
    const mask=this.base.flags(lon,lat);
    if(mask&4){
      for(const patch of this.patches)if(patch.covers(lon,lat)&&patch.at(lon,lat)>2)return mask&~4;
    }
    return mask;
  }
}
function patchAlong(pts,cum,from,to,margin,step,limit){
  const p=pointAt(pts,cum,from),q=pointAt(pts,cum,to);
  let west=Math.min(p[0],q[0]),east=Math.max(p[0],q[0]),south=Math.min(p[1],q[1]),north=Math.max(p[1],q[1]);
  for(let k=indexAt(cum,from)+1;k<pts.length&&cum[k]<to;k++){
    west=Math.min(west,pts[k][0]);east=Math.max(east,pts[k][0]);
    south=Math.min(south,pts[k][1]);north=Math.max(north,pts[k][1]);
  }
  const dy=margin/111195,dx=dy/Math.cos((north+south)*.5*RAD);
  return requestFor([west-dx,south-dy,east+dx,north+dy],step,limit);
}
export function corridorRequests(plan,precise=false){
  const pts=plan.pts,cum=lengths(pts),km=cum.at(-1),n=clamp(Math.ceil(km/(precise?12:30)),1,precise?42:16);
  const requests=[];
  for(let i=0;i<n;i++){
    const margin=clamp(km*35,180,precise?1600:3900);
    requests.push(patchAlong(pts,cum,km*i/n,km*(i+1)/n,margin,2,precise?1024:736));
  }
  // Inspect the largest vertical differences at native 2m. Deduplicate
  // nearby structure locations. At short range the full window is native.
  if(requests.some(r=>r.step>2.6)){
    const features=[...plan.structures].sort((a,b)=>b.max-a.max).map(s=>(s.from+s.to)*.5);
    const chosen=[];
    for(const t of [...features,km*.5,.1,km-.1]){
      if(chosen.every(s=>Math.abs(s-t)>1.2))chosen.push(t);
      if(chosen.length===(precise?6:2))break;
    }
    for(const t of chosen)requests.push(patchAlong(pts,cum,t,t,510,2,512));
  }
  return requests;
}
async function runJobs(list,limit,worker,signal){
  let next=0;
  const result=[];
  async function run(){
    while(next<list.length){
      signal?.throwIfAborted();
      const i=next++;
      result[i]=await worker(list[i],i);
    }
  }
  await Promise.all(Array.from({length:Math.min(limit,list.length)},run));
  return result;
}
export async function refine(base,plan,progress,signal,precise=false){
  const list=corridorRequests(plan,precise);
  let done=0,errors=0;
  const patches=(await runJobs(list,3,async req=>{
    if(errors>=3&&done===errors){done++;return null}
    try{return await fetchPatch(req,signal)}
    catch(e){signal?.throwIfAborted();errors++;return null}
    finally{progress?.(++done,list.length)}
  },signal)).filter(Boolean);
  if(!patches.length)return null;
  const all=plan.pts.filter(([x,y])=>patches.some(p=>Number.isFinite(p.at(x,y)))).length;
  if(!all)return null;
  return new Survey(base,patches,Math.round(all/plan.pts.length*100));
}

const profiles=new Map();
async function requestHeights(path,spacing,signal){
  const geom='MULTIPOINT ('+path.map(([x,y])=>`(${x.toFixed(6)} ${y.toFixed(6)})`).join(',')+')';
  const key=spacing+geom;
  if(profiles.has(key))return profiles.get(key);
  const res=await fetch(PROFILE,{method:'POST',headers:{'Content-Type':'application/json'},
    credentials:'omit',referrerPolicy:'no-referrer',signal:signalFor(signal,85000),
    body:JSON.stringify({inputs:{geom,formato:'wkt',distance:spacing,crs:4326,withCoord:false,withDistances:true}})});
  if(!res.ok)throw Error('No se pudo completar el perfil del IGN.');
  const json=await res.json();
  if(!Array.isArray(json.values)||!Array.isArray(json.distancias_sub)||json.values.length!==json.distancias_sub.length+1)throw Error('Perfil del IGN incompleto.');
  return keep(profiles,key,json,48);
}
// Optional final engineering survey. The centreline is resampled by the IGN
// over MDT05 at the native 5m interval, in independently cancellable sections.
export async function fullProfile(path,progress,signal){
  const pts=thinPath(path,.003),cum=lengths(pts),km=cum.at(-1);
  const n=Math.ceil(km/12),jobs=Array.from({length:n},(_,i)=>i);
  let done=0;
  const parts=await runJobs(jobs,2,async i=>{
    const a=i*km/n,b=(i+1)*km/n,p=[pointAt(pts,cum,a)];
    for(let j=indexAt(cum,a)+1;j<pts.length&&cum[j]<b-.0005;j++)if(cum[j]>a+.0005)p.push(pts[j]);
    p.push(pointAt(pts,cum,b));
    const data=await requestHeights(p,5,signal);
    progress?.(++done,n);
    return data;
  },signal);
  const ds=[0],h=[];
  for(let i=0;i<parts.length;i++){
    const item=parts[i],d=item.distancias_sub;
    if(!i)h.push(item.values[0]);
    const sum=d.reduce((a,b)=>a+b,0)||1;
    let offset=0;
    for(let j=0;j<d.length;j++){
      offset+=d[j];
      ds.push((i+offset/sum)/n);h.push(item.values[j+1]);
    }
  }
  const valid=h.filter(v=>Number.isFinite(v)&&v>-12&&v<4200).length;
  if(valid<h.length*.6)throw Error('El corredor sale de la cobertura del IGN.');
  return {count:h.length,coverage:Math.round(100*valid/h.length),at(t){
    const i=indexAt(ds,t),a=h[i],b=h[i+1];
    if(!Number.isFinite(a+b)||a==null||b==null||Math.min(a,b)<-12)return NaN;
    return mix(a,b,clamp((t-ds[i])/(ds[i+1]-ds[i]||1),0,1));
  }};
}

// Perfil nativo PNOA. WCS devuelve rectángulos. Un corredor diagonal de
// 100 km consultado de una vez pediría aproximadamente 1.250 millones de
// celdas, casi todas inútiles. Seccionamos por PK con una orla de 6 m.
// Los bloques mantienen los 2 m de muestreo en ambas direcciones.
export function nativeRequests(path){
  const cum=lengths(path),km=cum.at(-1),samples=Math.max(32,Math.ceil(km*500));
  const jobs=[];
  let bytes=0;
  // Cada rectángulo utiliza como máximo 1.024 x 1.024 celdas.
  // El reparto uniforme evita una última tesela de muy pocos metros.
  const parts=Math.max(1,Math.ceil(km/1.94));
  for(let i=0;i<parts;i++){
    const start=Math.floor(samples*i/parts),end=Math.floor(samples*(i+1)/parts);
    const r=patchAlong(path,cum,km*start/samples,km*end/samples,6,2,1024);
    // Redondear el número de celdas al alza. Un ancho menor que un píxel
    // de origen no aporta más precisión altimétrica que la fuente de 2 m.
    const [west,south,east,north]=r.bounds;
    const w=Math.min(1024,Math.ceil((east-west)*111195*Math.cos((north+south)*.5*RAD)/2));
    const h=Math.min(1024,Math.ceil((north-south)*111195/2));
    r.step=2;r.w=w;r.h=h;
    r.url=r.url.replace(/width=\d+&height=\d+/,'width='+w+'&height='+h);
    jobs.push({start,end,req:r});
    bytes+=w*h*2+800;
  }
  return {km,cum,samples,jobs,bytes};
}
export function nativeEstimate(path){
  const {jobs,bytes}=nativeRequests(path);
  return {tiles:jobs.length,bytes};
}
export async function nativeProfile(path,progress,signal,get=fetchPatch){
  const {km,cum,samples,jobs}=nativeRequests(path);
  const heights=new Float32Array(samples+1).fill(NaN);
  let done=0,errors=0,empty=0,hits=0;
  // Dos consultas concurrentes. No se repiten solicitudes si el servicio
  // está caído. Se puede cancelar sin perder la última alternativa.
  await runJobs(jobs,2,async ({start,end,req})=>{
    if((errors+empty)>=3&&!hits)throw Error('El IGN no tiene cobertura de detalle en esta zona.');
    let patch;
    try{patch=await get(req,signal)}
    catch(error){signal?.throwIfAborted();errors++}
    if(patch){
      const initial=hits;
      for(let j=start;j<=end;j++){
        if(Number.isFinite(heights[j]))continue;
        const xy=pointAt(path,cum,km*j/samples),h=patch.at(xy[0],xy[1]);
        if(Number.isFinite(h)&&h>-12&&h<4200){heights[j]=h;hits++}
      }
      if(initial===hits)empty++;
    }
    progress?.(++done,jobs.length);
  },signal);
  if(hits<heights.length*.6)throw Error('Cobertura insuficiente en el trazado.');
  const coverage=hits/heights.length;
  return {step:2,count:hits,total:heights.length,coverage:Math.floor(coverage*1000)/10,
    patches:jobs.length-empty-errors,missing:heights.length-hits,errors,
    at(t){
      const u=clamp(t,0,1)*samples,i=Math.floor(u),j=Math.min(samples,i+1);
      if(u-i<1e-7)return heights[i];
      if(j-u<1e-7)return heights[j];
      return mix(heights[i],heights[j],u-i);
    }};
}
