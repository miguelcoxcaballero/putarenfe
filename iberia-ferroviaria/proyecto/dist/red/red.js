// Service routing uses the railway graph, unlike civil engineering, which
// solves over land. A vertex includes both a physical station and the gauge
// at which the train arrives. A gauge change needs a real changer and time.
import * as I from '../infra.js';
import {coordinates,clamp,distance,lengths,pointAt,mix} from './geo.js';
import {getGeometry,geometryPosition} from './catalogo.js';
import {joinPlatform} from './curvas.js';
import {STOCK,MODELS,gaugeName,powerName} from './material.js';

class Heap{
  data=[];
  add(entry){
    const a=this.data;
    let i=a.length;
    while(i>0){
      const p=(i-1)>>1;
      if(a[p].weight<=entry.weight)break;
      a[i]=a[p];i=p;
    }
    a[i]=entry;
  }
  take(){
    const a=this.data,v=a[0],x=a.pop();
    if(a.length){
      let i=0;
      for(;;){
        let j=i*2+1;
        if(j>=a.length)break;
        if(j+1<a.length&&a[j+1].weight<a[j].weight)j++;
        if(a[j].weight>=x.weight)break;
        a[i]=a[j];i=j;
      }
      a[i]=x;
    }
    return v;
  }
}
function timing(edge,m,mode){
  if(edge.cargoOnly&&!m.freight)return null;
  const powered=m.voltages.includes(edge.e);
  if(m.power==='electric'&&!powered)return null;
  const max=m.freight?100:m.power==='hybrid'&&!powered?180:m.speed;
  const top=Math.min(max,mode==='ib'?220:999,edge.v);
  // Medias comprobadas con el GTFS de 2027 a igualdad de paradas. Incluyen el
  // margen de regularidad y las limitaciones que no figuran en el trazado.
  const pace=edge.g==='met'?.69:m.local?(top<100?.76:.81):top<100?.64:top>230?.71:.68;
  const average=Math.max(16,top*pace);
  const bands=[];
  let minutes=0,km=0;
  const reach=(end,limit)=>{
    if(end<=km)return;
    const v=Math.min(average,limit*.92);
    const time=60*(end-km)/v;
    bands.push({km,end,v,from:minutes,to:minutes+time});km=end;minutes+=time;
  };
  for(const z of edge.limits||[]){reach(z.from,top);reach(z.to,z.limit)}
  reach(edge.km,top);
  const run=minutes+(m.freight&&powered&&edge.shunt>0?14+edge.shunt*1.6:0);
  return {top,run,bands:edge.limits?.length?bands:null,fuel:m.power==='diesel'||!powered};
}
function options(edge,model){
  if(model.gauge==='variable')return edge.g==='mixto'?['std','ib']:edge.g==='met'?[]:[edge.g];
  return edge.g===model.gauge||edge.g==='mixto'&&model.gauge!=='met'?[model.gauge]:[];
}
function profileKey(m){return [m.gauge,m.power,m.speed,m.voltages.join('/'),m.local,!!m.freight].join(':')}
const inRange=(v,a,b)=>v>=a&&v<=b;
function affectedByHistory(edge,catalogue){
  if(!edge.gtfs)return null;
  const a=catalogue.node(edge.a),b=catalogue.node(edge.b);
  if(a.lon>-6.7&&a.lon<-4.2&&b.lon>-6.7&&b.lon<-4.2&&Math.min(a.lat,b.lat)<42.65&&Math.max(a.lat,b.lat)>43&&edge.v>=150)return '2023-11-29';
  if(edge.g==='std'&&[a.city,b.city].includes('mur'))return '2022-12-20';
  if(edge.g==='std'&&[a.city,b.city].includes('bur'))return '2022-07-21';
  if((edge.e==='25kv'||edge.v>=175)&&[a.city,b.city].some(x=>['pla','cac','mer','bad'].includes(x)))return '2023-12-14';
  if(edge.g==='std'&&[a.city,b.city].includes('mad')&&[a.code,b.code].includes('17000')&&
    [a.city,b.city].some(x=>['mur','vlc','cue','ali','elx','alb'].includes(x)))return '2022-07-01';
  return null;
}
export function lineSlice(route,startKm,endKm){
  const pts=route.pts,cum=lengths(pts);
  const start=startKm/route.km*cum.at(-1),end=endKm/route.km*cum.at(-1);
  const out=[pointAt(pts,cum,start)];
  for(let i=1;i<pts.length-1;i++)if(cum[i]>start+.0001&&cum[i]<end-.0001)out.push(pts[i]);
  out.push(pointAt(pts,cum,end));return out;
}
export function customTracks(job){
  const {route,stops}=job;
  const list=[];
  for(let i=1;i<stops.length;i++){
    const a=stops[i-1],b=stops[i],km=b.km-a.km;
    const sets=(type)=>route.structures.filter(s=>s.type===type)
      .reduce((sum,s)=>sum+Math.max(0,Math.min(s.to,b.km)-Math.max(s.from,a.km)),0);
    list.push({id:'job-'+job.id+'-'+i,a:a.id,b:b.id,km,custom:job.id,pts:lineSlice(route,a.km,b.km),g:route.gauge,e:route.power,v:route.speed,
      platforms:{[a.id]:a,[b.id]:b},
      limits:route.limits?.map(z=>({...z,from:clamp(z.from-a.km,0,km),to:clamp(z.to-a.km,0,km)})).filter(z=>z.to>z.from),
      offset:a.km,tunnel:sets(1),bridge:sets(2),tracks:route.tracks});
  }
  return list;
}
const defaultFailure='No se ha encontrado una vía compatible entre esas paradas.';
export class RailNet{
  constructor(catalogue,state){
    this.cat=catalogue;this.s=state;this.version=-1;this.refresh();
  }
  refresh(){
    const cat=this.cat,s=this.s;
    if(this.version===s.infra.ver)return;
    this.version=s.infra.ver;
    this.adj=new Map();this.byId=new Map();this.edges=[];this.upcoming=[];this.results=new Map();
    const add=(a,b,e,reverse)=>{
      if(!this.adj.has(a))this.adj.set(a,[]);
      this.adj.get(a).push({e,to:b,reverse});
    };
    const register=e=>{
      this.byId.set(e.id,e);
      if(e.a===e.b||!e.km||!cat.node(e.a,s)||!cat.node(e.b,s))return;
      if(e.built===false){this.upcoming.push(e);return}
      this.edges.push(e);
      add(e.a,e.b,e,false);add(e.b,e.a,e,true);
    };
    this.changers=new Set();
    for(const id of s.infra.c){
      for(const key of cat.options(id,s))this.changers.add(key);
      if(cat.preferred[id])this.changers.add(cat.preferred[id].id);
    }
    for(const e of cat.base){
      const {b,g,v,e:power}=s.infra.t[e.id];
      register({...e,built:b,g,v,e:power});
    }
    // Las tres bifurcaciones de la Y se ponen en servicio con los
    // ramales, sin anticipar en el grafo la fecha de apertura.
    for(const e of cat.junctions||[]){
      const arms=cat.base.filter(x=>x.plan===e.plan);
      register({...e,built:arms.length>0&&arms.every(x=>s.infra.t[x.id]?.b)});
    }
    for(const edge of cat.links.values()){
      if(edge.opens===undefined)edge.opens=affectedByHistory(edge,cat);
      if(edge.opens&&(s.date<edge.opens||edge.opens==='2023-11-29'))continue;
      // The reference journey may use a through variable-gauge train. The
      // playable graph splits the northern route at the actual changer.
      if(s.upgrades?.[edge.id])register({...edge,...s.upgrades[edge.id]});else register(edge);
    }
    for(const edge of cat.freight||[])if(!edge.opens||edge.opens<=s.date)register(edge);
    for(const job of s.jobs||[]){
      if(job.type!=='track'||!job.done)continue;
      for(const e of customTracks(job))register(s.upgrades?.[e.id]?{...e,...s.upgrades[e.id]}:e);
    }
  }
  adjacent(id){
    this.refresh();
    return this.cat.options(id,this.s).flatMap(key=>this.adj.get(key)||[]);
  }
  plan(ids,model,opts={}){
    this.refresh();
    const m=typeof model==='string'?STOCK[model]:model;
    if(!m||ids.length<2)return {ok:false,reason:'Elige dos o más paradas.'};
    const endpoints=ids.map(id=>this.cat.node(id,this.s));
    if(!m.freight&&endpoints.some(n=>n?.cargo))return {ok:false,reason:'El servicio de viajeros necesita estaciones de viajeros.'};
    if(m.freight&&endpoints.some(n=>!n?.cargo&&n?.kind!=='new'))return {ok:false,reason:'Selecciona una terminal de mercancías o una estación de tu propia red.'};
    const key=[profileKey(m),ids.join(','),opts.prefer||'',opts.priority||'',opts.dwell??''].join('|');
    if(this.results.has(key))return this.results.get(key);
    const p=this.route(ids,m,opts);
    if(this.results.size>=480)this.results.delete(this.results.keys().next().value);
    this.results.set(key,p);
    return p;
  }
  route(ids,m,opts){
    const terminalCost=id=>{
      const n=this.cat.node(id,this.s);
      if(!n?.city||n.trunk||n.intercity>4||n.kind==='new'||m.gauge==='met')return 0;
      return m.local?6:20;
    };
    const choices=ids.map(id=>new Set(this.cat.options(id,this.s)));
    if(choices.some(v=>!v.size))return {ok:false,reason:'Una de las paradas aún no está disponible.'};
    for(let i=0;i<ids.length-1;i++){
      if([...choices[i]].some(k=>choices[i+1].has(k)))return {ok:false,reason:'Usa dos estaciones distintas. Para enlazar varias terminales, elige sus nombres completos.'};
    }
    const heap=new Heap(),cost=new Map();
    const offer=(entry)=>{
      const key=entry.stop+'|'+entry.at+'|'+entry.mode+'|'+Number(entry.uses);
      if((cost.get(key)??Infinity)<=entry.weight)return;
      entry.key=key;cost.set(key,entry.weight);heap.add(entry);
    };
    for(const [i,at]of [...choices[0]].entries()){
      offer({at,stop:0,weight:Math.min(3,i*.75)+(choices[0].size>1?terminalCost(at):0),mode:'',prev:null,uses:false});
    }
    const target=choices.length-1;
    let found=null,farthest=0;
    while(heap.data.length){
      const v=heap.take();
      if(cost.get(v.key)<v.weight)continue;
      farthest=Math.max(farthest,v.stop);
      if(v.stop===target){
        if(!opts.prefer||v.uses){found=v;break}
        continue;
      }
      const changer=this.changers.has(v.at);
      for(const {e,to,reverse} of this.adj.get(v.at)||[]){
        if(to===v.prev?.at&&v.stop===v.prev.stop)continue;
        const stop=v.stop+Number(choices[v.stop+1].has(to));
        if(e.cargoOnly&&!m.freight)continue;
        if(m.freight&&e.gtfs&&e.gap>1.3)continue;
        if(e.cargoOnly&&stop===v.stop&&to.startsWith('mg'))continue;
        for(const mode of options(e,m)){
          const change=!!v.mode&&v.mode!==mode;
          if(change&&!changer)continue;
          const time=timing(e,m,mode);
          if(!time)continue;
          const wait=change?I.CHANGE_MINUTES:0;
          const approach=stop>v.stop?Math.min(4,Math.max(1,time.top/90)):0;
          // Prefer real public corridors over equally fast inferred links.
          const inferred=e.gtfs?(e.gap*.5+.35+Math.max(0,e.km-30)*.008):0;
          const cost=opts.priority==='distance'?e.km*.52:time.run;
          const endCost=stop>v.stop&&choices[stop].size>1?terminalCost(to):0;
          const weight=v.weight+cost+wait+approach+inferred+endCost;
          offer({at:to,e,mode,reverse,stop,weight,wait,approach,time,prev:v,
            uses:v.uses||!!opts.prefer&&(e.custom===opts.prefer||e.id===opts.prefer)});
        }
      }
    }
    if(!found){
      const unavailable=ids.find(k=>!this.adjacent(k).length);
      let reason=defaultFailure;
      if(unavailable)reason=this.cat.name(unavailable,this.s)+' todavía no tiene conexión. Puedes construirla en Infraestructura.';
      else if(opts.prefer)reason='La obra seleccionada no enlaza estas paradas con el tren elegido.';
      else{
        const station=ids[farthest+1];
        const from=this.cat.name(ids[farthest],this.s),to=this.cat.name(station,this.s);
        const here=this.adjacent(station);
        if(here.length&&!here.some(({e})=>options(e,m).length))reason=to+' no dispone de vía de ancho '+(m.gauge==='variable'?'ibérico ni internacional':gaugeName(m.gauge).toLowerCase())+'.';
        else if(m.power==='electric'&&here.length&&!here.some(({e})=>m.voltages.includes(e.e)))reason='La alimentación de la vía en '+to+' es incompatible. Prueba material diésel o híbrido.';
        else reason='No hay continuidad para este tren entre '+from+' y '+to+'. Revisa el ancho de vía y la catenaria.';
      }
      return {ok:false,reason,farthest};
    }
    return this.buildPlan(found,ids,m,opts);
  }
  buildPlan(found,ids,m,opts){
    const chain=[];
    for(let v=found;v?.prev;v=v.prev)chain.push(v);
    chain.reverse();
    const stops=[{id:chain[0].prev.at,requested:ids[0],arrival:0,departure:0,km:0}];
    const segments=[];
    const dwell=clamp(opts.dwell??(m.local?1:2),1,20);
    let elapsed=0,km=0,maxSpeed=0,diesel=0,changes=0;
    for(const v of chain){
      const final=v.stop===ids.length-1;
      const arrive=v.stop!==v.prev.stop;
      const depart=elapsed+v.wait;
      const loss=(v.prev.prev===null?Math.min(3.9,v.time.top/100):0)+v.approach;
      const duration=v.time.run+loss,km0=km;
      elapsed=depart+duration;
      if(arrive)elapsed=Math.ceil(elapsed);
      km+=v.e.km;maxSpeed=Math.max(maxSpeed,v.time.top);
      if(v.time.fuel)diesel+=v.e.km;
      if(v.wait)changes++;
      let edge=v.e;
      if(!edge.custom){
        const earlier=v.prev.e?.platforms?.[v.prev.at],later=chain[segments.length+1]?.e.platforms?.[v.at];
        if(earlier||later){
          let pts=getGeometry(edge);
          if(earlier)pts=joinPlatform(pts,v.reverse,earlier);
          if(later)pts=joinPlatform(pts,!v.reverse,later);
          edge={...edge,pts,cum:lengths(pts)};
        }
      }
      segments.push({edge,bands:v.time.bands,from:v.prev.at,to:v.at,reverse:v.reverse,mode:v.mode,depart,arrive:elapsed,
        wait:v.wait,speed:v.time.top,km0,km,stop:v.prev.stop});
      if(arrive){
        const arrival=elapsed;
        if(!final)elapsed+=dwell;
        stops.push({id:v.at,requested:ids[v.stop],arrival,departure:elapsed,km});
      }
    }
    return {ok:true,segments,stops,minutes:elapsed,km,maxSpeed,diesel,changes};
  }
  suggest(ids,year,prefer=null,freight=false){
    if(ids.length<2)return [];
    const result=[];
    const available=MODELS.filter(m=>m.year<=year&&m.freight===freight);
    for(const m of available){
      const p=this.plan(ids,m,{prefer});
      if(!p.ok)continue;
      const rank=p.minutes*(1+(p.km<110&&!m.local&&m.speed>260?.3:0))+m.price*.19+p.changes;
      result.push({model:m,plan:p,rank});
    }
    return result.sort((a,b)=>a.rank-b.rank);
  }
}
export function followPlan(plan,elapsed,returning=false){
  if(!plan?.ok||!plan.segments.length)return null;
  const t=returning?plan.minutes-elapsed:elapsed;
  let lo=0,hi=plan.segments.length-1;
  while(lo<hi){
    const mid=(lo+hi)>>1;
    if(plan.segments[mid].arrive<t)lo=mid+1;else hi=mid;
  }
  const seg=plan.segments[lo],e=seg.edge;
  let f=clamp((t-seg.depart)/(seg.arrive-seg.depart),0,1);
  let speed=Math.min(seg.speed,Math.round(60*e.km/(seg.arrive-seg.depart)));
  if(seg.bands){
    const time=(seg.reverse?1-f:f)*seg.bands.at(-1).to;
    const z=seg.bands.find(b=>b.to>=time)||seg.bands.at(-1);
    const part=mix(z.km,z.end,(time-z.from)/(z.to-z.from))/e.km;
    f=seg.reverse?1-part:part;speed=Math.round(z.v*seg.bands.at(-1).to/(seg.arrive-seg.depart));
  }
  const u=seg.reverse?1-f:f,sign=seg.reverse!==returning?-1:1;
  const point=geometryPosition(e,u);
  const delta=Math.min(.01,.08/e.km);
  const next=geometryPosition(e,u+sign*delta);
  const km=seg.km0+e.km*f,waiting=t<seg.depart;
  return {point,next,edge:e,km,stop:seg.stop,waiting,seg,progress:km/plan.km,
    kmh:waiting?0:speed};
}
export function planGeometry(plan){
  return plan?.ok?plan.segments.map(s=>getGeometry(s.edge)):[];
}
export function planPoints(plan){
  return plan?.ok?plan.segments.flatMap(s=>s.reverse?getGeometry(s.edge).slice().reverse():getGeometry(s.edge)):[];
}
