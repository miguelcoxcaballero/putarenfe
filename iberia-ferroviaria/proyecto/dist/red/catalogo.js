// Stable identifiers connect the published timetable to real station plans,
// the historic network and new player-built stops. A city is never a shortcut
// across two terminals: routing has to select an actual station in it.
import {CITIES,CITY,POP} from '../data.js';
import * as I from '../infra.js';
import {Competencia} from './rivales.js';
import {file,clamp,coordinates,distance,lengths,pointAt,mix} from './geo.js';
import {Towns,fold} from './poblacion.js';

export const decode=code=>{
  const pts=[];
  let i=0,x=0,y=0;
  function read(){
    let n=0,s=0,v;
    do{
      if(i>=code.length||s>30)throw Error('Geometría incompleta.');
      v=code.charCodeAt(i++)-63;n|=(v&31)<<s;s+=5;
    }while(v>=32);
    return n&1?~(n>>1):n>>1;
  }
  while(i<code.length){
    x+=read();y+=read();
    pts.push([x*1e-5,y*1e-5]);
  }
  return pts;
};
export async function json(name,compressed=name.endsWith('.bin')){
  const r=await fetch(file(name));
  if(!r.ok)throw Error('Falta el fichero '+name+' ('+r.status+').');
  return compressed?new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json():r.json();
}
export const stationId=code=>'st'+code;
export const gtfsType=product=>/^(AVE|AVLO|AVANT)/.test(product)?2:product==='Intercity'?0:1;
export function referenceDay(iso,feed){
  const exact=feed?.dates?.indexOf(iso)??-1;
  if(exact>=0)return exact;
  const weekday=new Date(iso+'T12:00Z').getUTCDay();
  // En campañas sin horario de ese año, respetar el tipo de día del
  // calendario navideño y el día de la semana en fechas ordinarias.
  if(feed?.week&&['12-31','01-01','01-05','01-06'].includes(iso.slice(5))){
    const index=feed.dates.findIndex(day=>day.slice(5)===iso.slice(5));
    if(index>=0)return index;
  }
  return (feed?.week||[2,0,0,0,0,0,1])[weekday]??0;
}
export function unpackCalendar(feed){
  if(feed.journeys)return feed;
  const {templates,daily,...rest}=feed;
  return {...rest,journeys:daily.map(rows=>rows.map(i=>templates[i]))};
}
export const linkKey=(a,b,k)=>((Math.min(a,b)*8192+Math.max(a,b))*4+k);
export const addDays=(iso,n)=>new Date(Date.parse(iso+'T12:00Z')+n*86400000).toISOString().slice(0,10);
export const daysBetween=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000);
export const cityName=id=>CITY[id]?.name||I.NODES[id]?.name||id;
export const shortName=name=>name?.replace('-Almudena Grandes','').replace('-Clara Campoamor','').replace('-Fernando Zóbel','').replace('-María Zambrano','').replace(/ -(?:Daniel )?Castelao/,'').replace('-Fernando III','').replace('-Joaquín Sorolla',' J. Sorolla')||'Estación';
const aliases={mad:'Madrid Atocha Chamartín',bcn:'Barcelona Sants',vlc:'Valencia València del Nord',don:'San Sebastián Donostia',ali:'Alicante Alacant',elx:'Elche Elx',aco:'La Coruña A Coruña Coruna',cas:'Castellón Castelló',scq:'Santiago de Compostela',ovi:'Oviedo Uvieu',vll:'Valladolid Campo Grande',san:'Santander',jer:'Jerez de la Frontera',vit:'Vitoria Gasteiz',mir:'Miranda de Ebro',alc:'Alcázar de San Juan',pam:'Pamplona Iruña',lle:'Lérida Lleida',gir:'Gerona Girona',bil:'Bilbo Bilbao',per:'Perpignan Perpiñán',gij:'Gijón Xixón'};
export const plainNode=({id,name,lon,lat,population,code,town,city})=>({id,name,lon,lat,population,code,town,city});
export const townNode=r=>({id:'in'+r[5],name:r[0],lon:r[1],lat:r[2],population:r[3],altitude:r[4],town:r[5],kind:'town'});
export function townNames(towns){
  return towns.rows.map(r=>fold(r[0]));
}
const nearest=(p,list,max)=>{
  let result=null,best=max;
  for(const n of list){
    if(Math.abs(n.lat-p[1])>max/100||Math.abs(n.lon-p[0])>max/70)continue;
    const d=distance(p,coordinates(n));
    if(d<best){best=d;result=n}
  }
  return result;
};
const simpleId=(a,b,k)=>'rail-'+a+'-'+b+'-'+k;
const metroCity=(n)=>{
  const t=fold(n.name);
  return CITIES.find(c=>Math.abs(n.lat-c.lat)<.16&&Math.abs(n.lon-c.lon)<.23&&
    (t===fold(c.name)||t.startsWith(fold(c.name)+' ')||t.endsWith(' '+fold(c.name))))?.id;
};
export function getGeometry(e){
  if(e.pts)return e.pts;
  if(e.geom){e.pts=decode(e.geom);if(e.reverse)e.pts.reverse()}
  else e.pts=[];
  return e.pts;
}
export function geometryPosition(e,p){
  const pts=getGeometry(e);
  if(!pts.length)return null;
  e.cum??=lengths(pts);
  return pointAt(pts,e.cum,e.cum.at(-1)*clamp(p,0,1));
}
// Tramos sin etiqueta de catenaria en OpenStreetMap que recorren a diario
// trenes eléctricos. San Fernando de Henares y Torrejón de Ardoz, C-2 y C-7.
const wired={'70101|70102':'3kv'};
function makeLink([a,b,k,geom,km,gauge,power,speed,tunnel,bridge,gap,src,generalized],catalog){
  const g=({1:'ib',2:'std',3:'mixto',4:'met'})[gauge]||(k===2?'std':'ib');
  const e=wired[catalog.byIndex[a].code+'|'+catalog.byIndex[b].code]||({1:'3kv',2:'25kv',4:'other'})[power]||(g==='std'?'25kv':'no');
  const v=clamp(speed||(g==='std'?225:g==='met'?70:120),35,320);
  return {id:simpleId(a,b,k),a:catalog.byIndex[a].id,b:catalog.byIndex[b].id,k,km,g,e,v,tunnel,bridge,gap,geom,reverse:src==='OSM-R',source:src||'OSM',generalized:generalized||0,gtfs:true};
}
// Un mismo tren sale varias veces en los horarios oficiales: por tramos, como
// Media Distancia y como Cercanías, o como Intercity y como Regional a mitad de
// camino, a veces con algún minuto de diferencia. Dos trenes no pueden coincidir
// al minuto en casi todas sus paradas. Se queda el más largo, con las paradas y
// los permisos de subida y bajada de los dos.
function markSections(rows,cat){
  const list=rows.filter(r=>!r.bus&&!r.rival),at=new Map(),numbers=new Map();
  list.sort((a,b)=>b.arr-b.dep-(a.arr-a.dep)||b.calls.length-a.calls.length||!!a.local-!!b.local||a.i-b.i);
  for(const row of list){
    const c=row.calls,hits=new Map();
    for(let i=0;i<c.length-4;i+=4)for(const o of at.get(c[i]*4096+c[i+2])||[])hits.set(o,(hits.get(o)||0)+1);
    // Con el mismo número basta con que se parezcan las horas.
    for(const o of numbers.get(row.number)||[])if(!hits.has(o)&&o.dep<=row.arr&&o.arr>=row.dep)hits.set(o,0);
    for(const o of [...hits.keys()].sort((a,b)=>hits.get(b)-hits.get(a)||a.i-b.i))
      if(row.section=absorb(o,row,cat))break;
    if(!row.section){const n=numbers.get(row.number);n?n.push(row):numbers.set(row.number,[row])}
    if(!row.section)for(let i=0;i<c.length-4;i+=4){const k=c[i]*4096+c[i+2];at.has(k)?at.get(k).push(row):at.set(k,[row])}
  }
}
function absorb(train,row,cat){
  const calls=train.calls.slice(),part=row.calls,last=part.length-4,extra=[];
  // 00190 y 37090, o 13009 y 35009: el producto cambia el número, no el final.
  const same=train.number===row.number||train.number.slice(-3)===row.number.slice(-3);
  const twin=train.number===row.number,near=(a,b)=>twin?Math.abs(a-b)<4:a===b;
  let hits=0,ends=0,common=0;
  for(let i=0,j=-4;i<=last;i+=4){
    let q=j+4;while(q<calls.length&&calls[q]!==part[i])q+=4;
    if(q>=calls.length){extra.push(i);continue}
    j=q;common++;
    if(i&&near(calls[q+1],part[i+1])||i<last&&near(calls[q+2],part[i+2])){hits++;if(!i||i===last)ends++}
    calls[q+3]&=part[i+3]|(i?0:2)|(i<last?0:1);
  }
  const share=hits/(last/4+1);
  // Un número no circula dos veces a la vez: si las horas no casan, es otra versión del mismo tren.
  if(twin&&common>1&&train.dep<row.arr&&row.dep<train.arr&&hits<common*.6)return true;
  if(hits<2||!(twin&&hits>=common*.6)&&!(share>=(same?.34:ends===2?.6:.8)))return false;
  for(const i of extra){
    // Una cabecera que el otro no pisa es otra rama: dos trenes que se acoplan.
    const branch=(!i||i===last)&&train.number!==row.number&&!(row.local&&!train.local);
    let q=0;while(q<calls.length&&calls[q+2]<=part[i+1])q+=4;
    if(!q||q>=calls.length||calls[q+1]<part[i+2]){if(branch)return false;continue}
    const a=calls[q-4],x=part[i],b=calls[q],k=train.kind,one=cat.segment(a,x,k),two=cat.segment(x,b,k),all=cat.segment(a,b,k);
    if(one&&two&&all&&one.km+two.km<all.km*1.1+1)calls.splice(q,0,x,part[i+1],part[i+2],part[i+3]|(i?0:2)|(i<last?0:1));
    else if(branch)return false;
  }
  train.calls=calls;return true;
}
// Donde la vía métrica y la ibérica van en paralelo, algunos enlaces tomaron
// la vecina en OpenStreetMap. Códigos, ancho, alimentación, km/h y si la
// comparten trenes de los dos anchos, en cuyo caso se conservan ambas vías.
const parallel=[
  ['21010','05102','met','no',70],['14223','05602','met','other',80],['05602','05651','met','other',80],
  ['05651','05655','met','other',80],['05221','16403','met','other',80],['16403','05220','met','other',80],
  ['05369','15205','met','no',70],['05369','05371','met','no',70],
  ['15206','15205','met','no',70,true],['15211','15217','met','other',80,true],
  ['16008','16009','ib','3kv',80],['16009','16010','ib','3kv',80],['16010','16011','ib','3kv',80],['16009','16011','ib','3kv',80]
];
export class Catalogue {
  static async load(){
    const [feed,links,plans,towns,stats,cargo,studies,rivals]=await Promise.all([
      json('red/atlas/calendario.bin').catch(()=>json('assets/renfe.json')),json('red/atlas/trayectos.bin'),
      json('estaciones/planos/index.json').catch(()=>[]),Towns.get(),json('red/atlas/estaciones.json').catch(()=>({})),json('red/atlas/logistica.bin').catch(()=>null),json('red/atlas/proyectos.bin').catch(()=>null),json('red/atlas/rivales.json').catch(()=>null)]);
    return new Catalogue(feed,links,plans,towns,stats,cargo,studies,rivals);
  }
  constructor(feed,links,plans,towns,stats={},cargo=null,studies=null,rivals=null){
    feed=unpackCalendar(feed);
    this.stats=stats;
    this.towns=towns;this.feed=feed;this.plans=plans;this.places={};this.links=new Map();this.indexes={};this.byCode={};
    this.stations=[];this.cities=[];this.byCity={};this.byIndex=[];this.byPlan={};this.calls={};
    for(const c of CITIES){
      const o={...c,kind:'city',population:POP[c.id]*1000,city:c.id,stations:[],tokens:fold(aliases[c.id]||c.name)};
      this.places[c.id]=o;this.cities.push(o);this.byCity[c.id]=o.stations;
    }
    const add=(code,name,lon,lat,index=-1)=>{
      const p=links.corrections[code]||[lon,lat];
      const id=stationId(code);
      const n={id,code,index,name,lon:p[0],lat:p[1],population:0,kind:'station',count:0,intercity:0};
      if(index>=0){this.byIndex[index]=n;this.indexes[id]=index}
      this.stations.push(n);this.byCode[code]=n;this.places[id]=n;
      return n;
    };
    for(let i=0;i<feed.stations.length;i++)add(...feed.stations[i],i);
    for(const plan of plans){
      this.byPlan[plan.id]=plan;
      const codes=[...new Set([plan.id,...plan.codes||[]])];
      let matched=0;
      for(const code of codes){
        const n=this.byCode[code];
        if(!n)continue;
        matched++;
        if(!n.plan||plan.id===code){n.plan=plan;n.city=plan.city}
      }
      if(!matched){
        const n=add(plan.id,plan.name,plan.lon,plan.lat);
        n.plan=plan;n.city=plan.city;
      }
    }
    for(const [type, ,local,stops] of feed.journeys[0]){
      for(let i=0;i<stops.length;i+=4){
        const n=this.byIndex[stops[i]];n.count++;
        if(!local&&type!=='Regional')n.intercity++;
      }
    }
    for(const n of this.stations){
      n.city??=metroCity(n);
      const close=towns.near(coordinates(n),5,20);
      const first=close[0];
      n.town=first?.row[5];n.population=close.reduce((sum,t)=>sum+t.row[3]*Math.exp(-t.d/3.5),0);
      if(!n.population)n.population=clamp(n.count*165,150,85000);
      n.population=Math.round(n.population);
      n.tokens=fold(n.name+' '+n.code);
    }
    const setCity=(n,id)=>{
      if(!this.byCity[id]||(this.byCity[n.city]&&n.city!==id))return;
      n.city=id;
      const list=this.byCity[id];
      if(!list.includes(n))list.push(n);
    };
    for(const n of this.stations)if(n.city)setCity(n,n.city);
    this.base=[];this.preferred={};this.junctions=[];
    this.proposals=studies?.results||{};
    for(const [id,[lon,lat,name]] of Object.entries(studies?.nodes||{})){
      this.places[id]={id,lon,lat,name,kind:'junction',trunk:true,count:0};
    }
    const endpoint=(id,p,seg)=>{
      let n=id==='req'&&seg.gauge==='std'?this.byCode['03213']:nearest(p,this.stations,.6);
      if(n&&n.city&&n.city!==id&&this.byCity[id])n=null;
      // The north and south terminals in Madrid have independent tracks.
      if(id==='mad'&&n?.code==='60000'&&seg.gauge==='ib')n=this.byCode['18000']||n;
      if(!n){
        const key='jn'+id;
        const city=CITY[id];
        n=this.places[key]??={...I.NODES[id],id:key,kind:city?.junction?'junction':'station',city:id,population:(POP[id]||3)*1000,count:0,tokens:fold(city?.name)};
        if(n.kind==='station'&&!this.stations.includes(n))this.stations.push(n);
      }
      setCity(n,id);n.trunk=true;
      const h=I.NODES[id];
      if(!this.preferred[id]||distance(p,coordinates(h))<distance(coordinates(this.preferred[id]),coordinates(h)))this.preferred[id]=n;
      return n.id;
    };
    for(const d of I.TRAMOS){
      const survey=this.proposals[d.id],old=I.tramoGeom(d).pts,pts=survey?.pts||old;
      // Las cabeceras comerciales se conservan al refinar la geometría.
      const a=survey?.a?.startsWith('yb-')?survey.a:endpoint(d.a,old[0],d);
      const b=survey?.b?.startsWith('yb-')?survey.b:endpoint(d.b,old.at(-1),d);
      this.base.push({id:d.id,a,b,pts,km:survey?.km||d.km,base:true,plan:d.plan,g:d.gauge,v:d.speed,e:d.elec,aa:d.a,bb:d.b,
        tunnel:survey?.tunnels||0,bridge:survey?.bridges||0});
    }
    for(const r of Object.values(this.proposals)){
      if(!r.connector)continue;
      this.junctions.push({id:r.id,a:r.a,b:r.b,pts:r.pts,km:r.km,g:r.gauge,e:r.power,v:r.speed,plan:r.plan,
        connector:true,base:true,tunnel:r.tunnels,bridge:r.bridges});
    }
    for(const city of this.cities){
      const first=this.preferred[city.id]||city.stations[0];
      if(first&&!city.stations.includes(first))city.stations.push(first);
      city.stations.sort((a,b)=>(b===first)-(a===first)||Number(!!b.plan)-Number(!!a.plan)||b.count-a.count);
      city.primary=first?.id;
      city.count=city.stations.reduce((s,n)=>s+n.count,0);
      city.town=towns.near(coordinates(city),3)[0]?.row[5]||first?.town;
    }
    // Pirámides, Delicias o Méndez Álvaro no traen plano ni el nombre de su
    // ciudad. Se asocian a ella para que la demanda no las cuente aparte.
    for(const n of this.stations){
      if(n.city)continue;
      n.metro=this.cities.find(c=>(n.town===c.town||c.population>2e6)&&distance(coordinates(n),coordinates(c))<5)?.id;
    }
    for(const row of links.links){
      const e=makeLink(row,this);
      this.links.set(linkKey(row[0],row[1],row[2]),e);
    }
    for(const [a,b,g,e,v,shared] of parallel){
      const i=this.byCode[a]?.index,j=this.byCode[b]?.index,link=this.links.get(linkKey(i,j,1));
      if(!link)continue;
      if(shared)this.links.set(linkKey(i,j,3),{...link,id:simpleId(i,j,3),k:3,g,e,v});
      else Object.assign(link,{g,e,v});
    }
    this.dwell=new Map();
    for(const [a,b,k] of links.sameStation||[]){
      const point=coordinates(this.byIndex[a]);
      this.dwell.set(linkKey(a,b,k),{id:'dwell-'+a+'-'+b,a:this.byIndex[a].id,b:this.byIndex[b].id,
        km:0,sameSite:true,gtfs:true,source:'GTFS',pts:[point,point]});
    }
    this.unidos=new Map();
    this.rivals=rivals?new Competencia(this,rivals):null;
    this.terminals=(cargo?.terminals||[]).map(h=>{
      const town=towns.near(coordinates(h),10)[0]?.row[5];
      const n={...h,town,kind:'terminal',cargo:true,population:0,count:0,tokens:fold(h.name+' '+h.id+' '+(h.alias||''))};
      this.places[n.id]=n;return n;
    });
    this.freight=(cargo?.links||[]).map((l,i)=>({...l,b:Number.isInteger(l.b)?this.byIndex[l.b].id:l.b,
      id:'fmg'+i,g:'ib',cargoOnly:true,source:'OSM'}));
    this.searchIndex=[...this.cities,...this.stations,...this.terminals].sort((a,b)=>(b.kind==='city')-(a.kind==='city')||b.count-a.count);
    this.sortedCities=[...this.cities].sort((a,b)=>b.population-a.population);
    this.sortedStations=[...this.stations].sort((a,b)=>Number(!!b.plan)-Number(!!a.plan)||b.count-a.count);
    this.journeys=new Map();this.dayIndexes=new Map();
  }
  node(id,state){
    if(!id)return null;
    if(typeof id==='object')return id;
    if(this.places[id])return this.places[id];
    if(state?.nodes?.[id])return state.nodes[id];
    if(id.startsWith('in')){
      const row=this.towns.byCode(id.slice(2));
      if(row)return townNode(row);
    }
    return this.preferred[id]||this.byCode[id]||null;
  }
  atCity(id){return this.byCity[id]||[]}
  terminal(id,state){const c=this.node(id,state);return c?.kind==='city'?this.node(c.primary,state):c}
  options(id,state){
    const c=this.node(id,state);
    return !c?[]:c.kind==='city'?c.stations.map(n=>n.id):[c.id];
  }
  plan(id,state){
    const n=this.node(id,state);
    return n?.plan||n?.stations?.find(s=>s.plan)?.plan||this.byPlan[id]||null;
  }
  name(id,state,full=false){
    const n=this.node(id,state);
    return n?(full?n.name:shortName(n.name)):id||'Sin nombre';
  }
  search(query,{limit=12,filter='all',state=null,near}={}){
    const q=fold(query),chunks=q.split(' ');
    const rows=[];
    for(const o of this.searchIndex.concat(Object.values(state?.nodes||{}))){
      if(filter==='freight'&&!o.cargo&&o.kind!=='new')continue;
      if(o.kind==='terminal'&&!['freight','all','build','track'].includes(filter))continue;
      if(filter==='station'&&(o.kind==='city'||o.index<0&&o.kind!=='new'))continue;
      if(filter==='plans'&&!o.plan)continue;
      const name=o.tokens||fold(o.name);
      if(!chunks.every(w=>name.includes(w)))continue;
      let rank=q?(q===fold(o.name)||q===o.code?100:name.startsWith(q)?69:name.includes(' '+q)?51:33):0;
      if(o.kind==='city')rank+=12;
      if(o.plan)rank+=2.5;
      if(o.kind==='new')rank+=7;
      rank+=Math.log10(1+(o.count||0));
      if(near)rank+=8/(distance(near,coordinates(o))+1);
      rows.push({o,rank});
    }
    if(['town','all'].includes(filter)&&q.length>=2){
      const names=new Set(rows.filter(r=>r.o.kind==='city').map(r=>fold(r.o.name)));
      for(const t of this.towns.find(q,limit*2)){
        const name=fold(t[0]);
        if(names.has(name))continue;
        const o=townNode(t);let rank=(name===q?99:name.startsWith(q)?64:37)+Math.log10(t[3]+1);
        if(near)rank+=10/(1+distance(near,coordinates(o)));
        rows.push({o,rank});
      }
    }
    return rows.sort((a,b)=>b.rank-a.rank).slice(0,limit).map(t=>t.o);
  }
  segment(a,b,mode){const key=linkKey(a,b,mode);return this.links.get(key)||this.dwell.get(key)||this.unidos.get(key)}
  // Recorrido continuo por varios tramos. No se añade a la red: solo sirve para dibujar.
  une(a,b,tramos){
    const pts=[];let km=0,min=0;
    for(const [u,v,e] of tramos){const g=getGeometry(e);pts.push(...(u<v?g:[...g].reverse()));km+=e.km;min+=e.km/Math.max(40,e.v)}
    if(pts.length>1)this.unidos.set(linkKey(a,b,2),{id:'union-'+a+'-'+b,a:this.byIndex[a].id,b:this.byIndex[b].id,k:2,km,g:'std',e:'25kv',v:Math.round(km/min),pts,source:'OSM',gtfs:true});
  }
  day(day=0){
    let result=this.dayIndexes.get(day);
    if(result){this.dayIndexes.delete(day);this.dayIndexes.set(day,result);return result}
    const byStop=Array.from(this.byIndex,()=>[]);
    const rows=this.feed.journeys[day].map(([product,number,local,calls],i)=>{
      const kind=gtfsType(product),id='gt'+day+'-'+i;
      const row={product,number,local,calls,kind,id,i,day,
        from:this.byIndex[calls[0]],to:this.byIndex[calls.at(-4)],dep:calls[2],arr:calls.at(-3),bus:product==='BUS'};
      return row;
    });
    // La competencia comparte tablón en la semana de referencia.
    for(const r of this.rivals?.activos(this.feed.dates[day])||[])rows.push({...r,i:rows.length,day});
    markSections(rows,this);
    for(const {i,calls,section} of rows)if(!section)for(let j=0;j<calls.length;j+=4)byStop[calls[j]].push([i,j]);
    for(const stop of byStop)stop.sort(([a,i],[b,j])=>rows[a].calls[i+2]-rows[b].calls[j+2]);
    result={byStop,rows,date:this.feed.dates[day]};
    if(this.dayIndexes.size>=5)this.dayIndexes.delete(this.dayIndexes.keys().next().value);
    this.dayIndexes.set(day,result);return result;
  }
  // Una visita a una estación mira dos días antes y dos después. Cada índice cuesta casi una
  // décima: se preparan de uno en uno con el mapa quieto. Devuelve si ha hecho alguno.
  calienta(iso){
    for(const k of [0,-1,1,-2,2]){
      const d=referenceDay(addDays(iso,k),this.feed);
      if(!this.dayIndexes.has(d)){this.day(d);return true}
    }
    return false;
  }
  journey(id){
    if(/^r[vx]/.test(id))return this.rivals?.journey(id)||null;
    const m=/^gt(\d{1,3})-(\d{1,6})$/.exec(id);
    return m&&+m[1]<this.feed.dates.length?this.day(+m[1]).rows[+m[2]]||null:null;
  }
  departures(id,day=0,{showArrivals=false,from=0,to=2000,limit=9000,destination=null,number='',scope=''}={}){
    const table=this.day(day),list=[];
    const indexes=new Set((id?this.options(id):[]).map(k=>this.indexes[k]).filter(k=>k!==undefined));
    const ends=new Set((destination?this.options(destination):[]).map(k=>this.indexes[k]).filter(k=>k!==undefined));
    if(id&&!indexes.size||destination&&!ends.size)return [];
    const match=(i,j)=>{
      const row=table.rows[i],c=row.calls;
      if(scope==='local'&&!row.local||scope==='ld'&&row.local||scope==='fast'&&row.kind!==2)return;
      if(number&&!fold(row.number+' '+row.product+({Intercity:' alvia',Regional:' media distancia','AVE Euromed':' euromed'}[row.product]||'')).includes(fold(number)))return;
      const minute=c[j+(showArrivals?1:2)];
      if(minute<from||minute>=to)return;
      if(!showArrivals&&(c[j+3]&1||j===c.length-4))return;
      if(showArrivals&&(c[j+3]&2||!j))return;
      let k=showArrivals?0:c.length-4;
      if(ends.size){
        const step=showArrivals?-4:4;
        for(k=j+step;k>=0&&k<c.length;k+=step){
          if(ends.has(c[k])&&!(c[k+3]&(showArrivals?1:2)))break;
        }
        if(k<0||k>=c.length)return;
      }
      list.push({row,j,k,minute,station:this.byIndex[c[j]],other:this.byIndex[c[k]],otherTime:c[k+(showArrivals?2:1)]});
    };
    if(id)for(const index of indexes)for(const [i,j] of table.byStop[index])match(i,j);
    else for(const row of table.rows)if(!row.section)match(row.i,showArrivals?row.calls.length-4:0);
    const duplicates=new Set();
    return list.sort((a,b)=>a.minute-b.minute).filter(r=>{
      const key=[r.station.id,r.other.id,r.minute,r.otherTime,r.row.product,r.row.number].join('/');
      if(duplicates.has(key))return false;
      duplicates.add(key);return true;
    }).slice(0,limit);
  }
  position(row,minute){
    const c=row.calls;
    if(minute<row.dep||minute>row.arr||row.bus)return null;
    let j=0;while(j<c.length-4&&c[j+5]<=minute)j+=4;
    if(j>=c.length-4||minute<c[j+2])return {point:coordinates(this.byIndex[c[j]]),stop:j/4,waiting:true};
    const a=c[j],b=c[j+4];
    const e=this.segment(a,b,row.kind);
    if(!e)return null;
    if(e.sameSite)return {point:e.pts[0],stop:j/4,waiting:true};
    const f=clamp((minute-c[j+2])/Math.max(1,c[j+5]-c[j+2]),0,1);
    const u=a<b?f:1-f;
    const point=geometryPosition(e,u);
    const next=geometryPosition(e,u+(a<b?.001:-.001));
    return {point,next,edge:e,stop:j/4,kmh:Math.round(e.km*60/Math.max(1,c[j+5]-c[j+2]))};
  }
}
