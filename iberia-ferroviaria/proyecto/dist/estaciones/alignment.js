// Distance is the geographical PK in the direction of travel. Coordinates
// are reconstructed by integrating unit tangents, not a Mercator projection:
// one metre of PK is one metre of rail, at any latitude or map zoom.
const angle=Math.PI/180;
const limit=(v,a,b)=>Math.max(a,Math.min(v,b));
const lerp=(a,b,t)=>a+(b-a)*t;
const number=(n,fallback)=>n!=null&&Number.isFinite(+n)?+n:fallback;
const wrap=a=>a-2*Math.PI*Math.round(a/(2*Math.PI));

function before(array,s){
  let a=0,b=array.length;
  while(a<b){
    const m=(a+b)>>>1;
    if(array[m].s<=s)a=m+1;
    else b=m;
  }
  return Math.max(0,a-1);
}

function smooth(a,radius){
  // Two moving averages give a triangular kernel without quadratic work.
  const b=new Float64Array(a.length);
  for(let pass=0;pass<2;pass++){
    const source=pass?b:a,target=pass?a:b;
    let sum=0;
    for(let i=-radius;i<source.length;i++){
      sum+=source[limit(i+radius,0,source.length-1)];
      if(i<0)continue;
      if(!i)sum+=radius*source[0];
      target[i]=sum/(2*radius+1);
      sum-=source[Math.max(0,i-radius)];
    }
  }
}

function locations(data){
  const sequence=[];
  let lastAltitude=0;
  for(const p of data?.puntos||[]){
    if(!Array.isArray(p)||![p[0],p[1],p[3]].every(Number.isFinite))continue;
    lastAltitude=number(p[2],lastAltitude);
    const s=+p[3]*1000;
    const next={s,lon:p[0],lat:p[1],h:lastAltitude,type:p[4]===1||p[4]===2?p[4]:0};
    if(sequence.length&&sequence.at(-1).s>=s){
      if(sequence.at(-1).s===s)sequence[sequence.length-1]=next;
      continue;
    }
    sequence.push(next);
  }
  return sequence;
}

function structures(raw,end){
  const result=[];
  for(let i=0;i<raw.length;i++){
    const p=raw[i],next=raw[i+1];
    const s=limit(p.s,0,end),to=limit(next?.s??end,0,end);
    if(to<=s)continue;
    const last=result.at(-1);
    if(last&&last.type===p.type)last.end=to;
    else result.push({s,end:to,type:p.type});
  }
  return result;
}

export function routeAxis(data,profile={}){
  const raw=locations(data);
  const end=number(data?.km,0)*1000||raw.at(-1)?.s;
  if(!(end>1)||raw.length<2)return null;
  // The maximum retained vector data is 7 MB even on continental journeys.
  const count=limit(Math.ceil(end/4),2,175000);
  const step=end/count;
  const e=new Float64Array(count+1),n=new Float64Array(count+1),
    h=new Float64Array(count+1),yaw=new Float64Array(count+1),rise=new Float64Array(count+1);
  const sections=(data.tramos||[]).filter(t=>Number.isFinite(t.desde)&&t.hasta>t.desde)
    .map(t=>({...t,s:t.desde*1000,end:t.hasta*1000})).sort((a,b)=>a.s-b.s);
  const runs=structures(raw,end);
  const calls=(data.paradas||[]).filter(t=>Number.isFinite(t.pk))
    .map(t=>({...t,s:limit(t.pk*1000,0,end)})).sort((a,b)=>a.s-b.s);
  // The source is simplified cartography, not engineering cant data. Smooth
  // the change of bearing, then constrain curvature to avoid kinks at atlas
  // vertices and unrealistic gradients from a surface elevation raster.
  let j=0,previous=0;
  for(let i=0;i<=count;i++){
    const s=i*step;
    while(j<raw.length-2&&raw[j+1].s<=s)j++;
    const a=raw[j],b=raw[j+1];
    const dx=(b.lon-a.lon)*Math.cos(.5*angle*(b.lat+a.lat));
    const dy=b.lat-a.lat;
    const heading=dx||dy?Math.atan2(dx,dy):previous;
    yaw[i]=previous+=wrap(heading-previous);
    rise[i]=limit((b.h-a.h)/(b.s-a.s),-.08,.08);
  }
  const speed=number(profile.top,160);
  const radius=profile.gauge===1000?118:speed>240?475:230;
  smooth(yaw,Math.max(1,Math.round((speed>240?52:24)/step)));
  smooth(rise,Math.max(2,Math.round(63/step)));
  // The simplified plan uses straight rail centrelines in station limits.
  // Maintain the PK of the stopping point and the exact metres of platform
  // while interpolating the adjacent bearings into the local station datum.
  for(let i=0;i<calls.length;i++){
    const stop=calls[i];
    if(profile.freight||!stop.visitable||!stop.plan)continue;
    const length=number(profile.length,150);
    const from=Math.max((stop.s+(calls[i-1]?.s??-1500))*.5,stop.s-length-256);
    const to=Math.min((stop.s+(calls[i+1]?.s??end+1500))*.5,stop.s+256);
    if(to-from<length+12)continue;
    const bearing=yaw[limit(Math.round((stop.s-length*.5)/step),0,count)];
    stop.flat={from,to};
    for(let k=Math.max(0,Math.floor((from-90)/step));k<=Math.min(count,Math.ceil((to+90)/step));k++){
      const offset=Math.max(0,from-k*step,k*step-to);
      const t=limit(1-offset/90,0,1),w=t*t*(3-2*t);
      yaw[k]=lerp(yaw[k],bearing,w);rise[k]*=1-w;
    }
  }
  h[0]=raw[0].h;
  for(let i=0;i<=count;i++){
    if(i>0)yaw[i]=limit(yaw[i],yaw[i-1]-step/radius,yaw[i-1]+step/radius);
    const delta=step/(speed>200?3000:1800);
    const grade=i>0?limit(rise[i],rise[i-1]-delta,rise[i-1]+delta):rise[0];
    rise[i]=limit(grade,-.04,.04);
    if(!i)continue;
    const pitch=(rise[i-1]+rise[i])*.5;
    const horizontal=step*Math.cos(pitch);
    const bearing=(yaw[i-1]+yaw[i])*.5;
    e[i]=e[i-1]+Math.sin(bearing)*horizontal;
    n[i]=n[i-1]+Math.cos(bearing)*horizontal;
    h[i]=h[i-1]+Math.sin(pitch)*step;
  }
  function point(s,out={}){
    const f=s/step,i=limit(Math.floor(f),0,count-1),t=f-i;
    const t0=limit(t,0,1);
    out.e=lerp(e[i],e[i+1],t);
    out.n=lerp(n[i],n[i+1],t);
    out.h=lerp(h[i],h[i+1],t);
    out.heading=lerp(yaw[i],yaw[i+1],t0);
    out.slope=lerp(rise[i],rise[i+1],t0);
    return out;
  }
  // Relative train coordinates, positive X to the right, +Z to the rear.
  // Sampling from one common frame keeps wheels, camera and rail aligned.
  const origin={},tmp={};
  let sin=0,cos=1,cursor=0;
  function at(s){
    cursor=s;
    point(s,origin);
    sin=Math.sin(origin.heading);cos=Math.cos(origin.heading);
    return local;
  }
  function local(z,out={}){
    point(cursor-z,tmp);
    const dx=tmp.e-origin.e,dn=tmp.n-origin.n;
    out.x=dx*cos-dn*sin;
    out.y=tmp.h-origin.h;
    out.z=-dx*sin-dn*cos;
    out.giro=origin.heading-tmp.heading;
    out.pendiente=tmp.slope;
    return out;
  }
  function geo(s){
    const i=Math.min(raw.length-2,before(raw,s));
    const a=raw[i],b=raw[i+1],t=limit((s-a.s)/(b.s-a.s),0,1);
    return {lon:lerp(a.lon,b.lon,t),lat:lerp(a.lat,b.lat,t),altitude:lerp(a.h,b.h,t)};
  }
  function works(s){
    if(s<0||s>=end)return null;
    const run=runs[before(runs,s)];
    return run&&s>=run.s&&s<run.end?run:null;
  }
  function section(s){
    const t=sections[before(sections,s)];
    return t&&s>=t.s&&s<t.end?t:data;
  }
  at(0);
  return {km:end*.001,end,at,local,point,geo,works,section,runs,calls,sections};
}

const rates=[1,3,6,15,30,60];
function referenceTime(axis,s,fallback){
  const {calls}=axis;
  if(!calls.length)return fallback;
  const i=before(calls,s);
  const a=calls[i],b=calls[i+1];
  if(Math.abs(s-a.s)<.05)return number(a.arrival,number(a.dep,fallback));
  if(!b)return number(a.dep,number(a.arrival,fallback));
  const from=number(a.dep,a.arrival),to=number(b.arrival,b.dep);
  if(!Number.isFinite(from)||!Number.isFinite(to))return fallback;
  return lerp(from,to,limit((s-a.s)/Math.max(.01,b.s-a.s),0,1));
}

export class TravelClock{
  constructor(axis,options,profile){
    this.axis=axis;this.profile=profile;
    this.speed=profile.speed;
    this.accel=profile.freight?.24:profile.top<=140?.79:.54;
    this.brake=profile.freight?.38:profile.top<=140?.83:.64;
    this.startDate=Date.parse((options.date||'2026-01-01').slice(0,10)+'T00:00:00Z');
    if(!Number.isFinite(this.startDate))this.startDate=Date.UTC(2026,0,1);
    this.absolute=number(options.minute,720);
    if(options.recorrido.pk>0){
      // After midnight a GTFS departure can be expressed as 24:xx even
      // though the simulation supplies minutes since the current midnight.
      const schedule=referenceTime(axis,options.recorrido.pk*1000,this.absolute);
      const day=Math.round((schedule-this.absolute)/1440);
      if(day){this.absolute+=day*1440;this.startDate-=day*86400000}
    }
    this.km=axis.km;
    this.rate=1;
    this.playing=false;
    this.seek(number(options.recorrido.pk,0),true);
  }
  get pk(){return this.s*.001}
  get velocity(){return this.v*3.6}
  get minute(){return ((this.absolute%1440)+1440)%1440}
  get date(){
    const day=Math.floor(this.absolute/1440);
    if(this.cachedDay!==day){
      this.cachedDay=day;
      this.iso=new Date(this.startDate+day*86400000).toISOString().slice(0,10);
    }
    return this.iso;
  }
  get terrain(){return this.axis.works(this.s)?.type||0}
  get nextStop(){return this.axis.calls[this.nextIndex]||null}
  get doors(){return !this.profile.freight&&!!this.stop&&(this.arrived||this.dwell>2.65)}
  get limit(){
    const speed=number(this.axis.section(Math.min(this.s,this.axis.end-.001)).velocidad,0);
    return speed>0?Math.min(speed,this.profile.top):this.profile.top;
  }
  target(){
    const remain=Math.max(0,(this.nextStop?.s??this.axis.end)-this.s);
    let target=Math.min(this.speed/3.6,this.limit/3.6,Math.sqrt(2*this.brake*remain));
    // An advance notice of each lower line limit prevents instantaneous
    // jumps in speed at the kilometre where the limit actually changes.
    const segments=this.axis.sections;
    for(let j=before(segments,this.s)+1;j<segments.length;j++){
      const next=segments[j],d=next.s-this.s;
      if(d<0||2*this.brake*d>target*target)break;
      if(next.velocidad>0)target=Math.min(target,Math.sqrt((next.velocidad/3.6)**2+2*this.brake*d));
    }
    // Fit the timetable where possible. Allow for acceleration to cruise
    // and braking to rest without ever exceeding the applicable limit.
    const time=(number(this.nextStop?.arrival,0)-this.absolute)*60;
    const initial=this.v||0;
    if(time>4&&remain>5&&!this.manualSpeed){
      let aim=remain/time;
      for(let j=0;j<4;j++){
        const change=aim-initial;
        const penalty=aim*aim/(2*this.brake)+Math.sign(change)*change*change/(2*(change<0?this.brake:this.accel));
        aim=limit((remain+penalty)/time,Math.min(target,.9),target);
      }
      target=aim;
    }
    return target;
  }
  seek(pk,initial=false){
    const {calls,end}=this.axis;
    this.s=limit(number(pk,0)*1000,0,end);
    if(!initial)this.absolute=referenceTime(this.axis,this.s,this.absolute);
    if(this.s<.05&&calls[0]?.s<.05){
      const dep=number(calls[0].dep,this.absolute);
      if(!initial||this.absolute<dep-4||this.absolute>dep)this.absolute=dep;
    }
    this.nextIndex=0;
    while(this.nextIndex<calls.length&&calls[this.nextIndex].s<=this.s+.02)this.nextIndex++;
    const nearby=calls[this.nextIndex-1];
    this.stop=nearby&&Math.abs(nearby.s-this.s)<.05?nearby:null;
    this.arrived=this.s>=end-.02;
    this.dwell=0;
    this.v=0;
    this.v=this.stop||this.s<.05||this.arrived?0:this.target();
    if(this.stop&&!this.arrived){
      const {arrival,dep}=this.stop;
      if(initial)this.dwell=limit((number(dep,this.absolute)-this.absolute)*60,0,1800);
      else if(this.s>.05)this.dwell=limit((number(dep,0)-number(arrival,0))*60||35,5,1800);
    }
    this.playing=false;
    this.axis.at(this.s);
  }
  jump(forward){
    const {calls}=this.axis;
    const index=this.nextIndex-(forward?0:this.stop?2:1);
    this.seek(calls[index]?.pk??(forward?this.km:0));
  }
  play(){
    if(this.arrived)this.seek(0);
    return this.playing=!this.playing;
  }
  faster(){return this.rate=rates[(rates.indexOf(this.rate)+1)%rates.length]}
  tick(dt){
    if(!this.playing||this.arrived||!(dt>0))return 0;
    let remaining=dt*this.rate;
    const old=this.s;
    // A real-time integration, not a per-frame increment. Sub-steps keep the
    // braking profile and station stop precise even at accelerated playback.
    while(remaining>1e-8&&!this.arrived){
      if(this.dwell>0){
        const n=Math.min(remaining,this.dwell);
        this.dwell-=n;remaining-=n;this.absolute+=n/60;
        if(remaining<=1e-8)break;
      }
      this.stop=null;
      const t=Math.min(.2,remaining);
      const next=this.nextStop;
      const boundary=next?.s??this.axis.end;
      const target=this.target();
      const newV=limit(target,this.v-this.brake*t,this.v+this.accel*t);
      this.s+=(this.v+newV)*.5*t;this.v=newV;
      remaining-=t;this.absolute+=t/60;
      if(this.s>=boundary-.01){
        this.s=boundary;this.v=0;this.stop=next;
        if(next)this.nextIndex++;
        if(boundary>=this.axis.end-.02){
          this.arrived=true;this.playing=false;
        }else if(next){
          const dwell=(number(next.dep,0)-this.absolute)*60;
          this.dwell=limit(dwell>0?dwell:35,8,1800);
        }
      }
    }
    this.axis.at(this.s);
    return this.s-old;
  }
}
