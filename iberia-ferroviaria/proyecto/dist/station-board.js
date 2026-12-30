// Local snapshots of the two GTFS feeds. The compact representation is documented
// in tools/import_renfe.py. No client search or saved game is sent to Renfe.
import {CITIES,CITY} from './data.js';
import {clockText} from './operations.js';

const esc = v=>String(v??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const fold = v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const displayDate = date=>new Date(date+'T12:00:00Z').toLocaleDateString('es-ES',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const minutes = t=>{const [h,m]=t.split(':').map(Number);return Number.isFinite(h+m)?h*60+m:0;};
const runtime = m=>m<60?m+' min':Math.floor(m/60)+' h '+String(m%60).padStart(2,'0');
const stationName = (data,index)=>data.stations[index][1];
const indexCache = new WeakMap();
export function defaults(){return {from:'Madrid',to:'Barcelona-Sants',time:'05:00',type:'all',day:0,limit:30,detail:null,mode:'renfe'};}
export function stationIndex(data){
  if(indexCache.has(data))return indexCache.get(data);
  const info=data.stations.map(([code,name,x,y])=>{
    let city=null,distance=10;
    for(const c of CITIES){
      const d=Math.hypot((x-c.lon)*85,(y-c.lat)*111);
      if(d<distance){city=c.id;distance=d;}
    }
    return {code,name,city,value:fold([code,name,CITY[city]?.name].join(' '))};
  });
  indexCache.set(data,info);return info;
}
function stationSet(index,text){
  const query=fold(text);
  if(!query)return null;
  const parts=query.split(' '), result=new Set();
  index.forEach((st,i)=>{if(parts.every(part=>st.value.includes(part)))result.add(i);});
  return result;
}
// The result keeps offsets in the source row, so the selected intermediate
// origin, pickup restrictions and the arrival after midnight survive a search.
export function find(data,q){
  const info=stationIndex(data),from=stationSet(info,q.from),to=stationSet(info,q.to);
  const first=minutes(q.time),list=[],seen=new Set();
  if(!from&&!to||from?.size===0||to?.size===0)return [];
  data.journeys[q.day].forEach(([line,number,local,calls],id)=>{
    if(q.type==='local'&&!local||q.type==='national'&&local||q.type==='ave'&&!/^AVE|^AVLO/.test(line))return;
    for(let start=0;start<calls.length-4;start+=4){
      const origin=calls[start],dep=calls[start+2];
      if((from?!from.has(origin):start!==0)||dep<first||(calls[start+3]&1))continue;
      for(let end=start+4;end<calls.length;end+=4){
        const dest=calls[end],arr=calls[end+1];
        if((to?!to.has(dest):end!==calls.length-4)||(calls[end+3]&2)||origin===dest)continue;
        const key=[line,number,origin,dest,dep,arr].join('/');
        if(!seen.has(key)){
          list.push({id,start,end,origin,dest,dep,arr,line,number,local});
          seen.add(key);
        }
        return;
      }
    }
  });
  return list.sort((a,b)=>a.dep-b.dep||a.arr-b.arr||a.id-b.id);
}
export function template(data,day,item){
  const [line,number,,calls]=data.journeys[day][item.id], info=stationIndex(data);
  const via=[];
  for(let i=item.start;i<=item.end;i+=4){
    const city=info[calls[i]].city;
    if((i===item.start||i===item.end)&&!city)return null;
    if(city&&city!==via.at(-1))via.push(city);
  }
  if(via.length<2||via.length>10||via.length!==new Set(via).size||item.dep<240||item.dep>=1440)return null;
  return {via,first:item.dep,last:Math.min(1439,item.dep+480),frequency:1,name:(line+' '+number+' · '+CITY[via[0]].name+' — '+CITY[via.at(-1)].name).slice(0,54)};
}
export function load(){
  if(globalThis.TENFE_RENFE)return Promise.resolve(globalThis.TENFE_RENFE);
  return fetch('assets/renfe.json').then(r=>{if(!r.ok)throw Error('GTFS '+r.status);return r.json();});
}
export function toolbar(mode){
  return `<div class="board-toggle"><button class="btn ${mode==='renfe'?'primary':''}" data-action="board-mode" data-id="renfe">Horarios Renfe</button><button class="btn ${mode==='map'?'primary':''}" data-action="board-mode" data-id="map">Mapa AVE y Alvia · oct 2026</button></div>`;
}
export function panel(data,q,error){
  if(!data)return error?'<p class="callout">No se ha podido cargar el fichero de horarios. El mapa y tu partida siguen disponibles.</p><button class="btn" data-action="board-retry">Reintentar</button>':'<p role="status">Cargando el panel de Renfe…</p>';
  const count=data.journeys[q.day].length.toLocaleString('es-ES');
  return `<section class="gtfs">
    <div class="gtfs-info"><h2>Salidas y llegadas</h2><span>${count} circulaciones · ${data.stations.length.toLocaleString('es-ES')} estaciones en el catálogo</span></div>
    <div class="gtfs-dates">${data.dates.map((day,i)=>`<button data-action="board-day" data-id="${i}" aria-pressed="${q.day===i}">${displayDate(day)}</button>`).join('')}</div>
    <div class="gtfs-fields">
      <label>Origen<input class="board-input" type="search" id="boardFrom" aria-label="Origen" placeholder="Ciudad, estación o código" value="${esc(q.from)}" autocomplete="off" list="boardFromList"><datalist id="boardFromList"></datalist></label>
      <button class="btn" data-action="board-swap" aria-label="Intercambiar origen y destino">⇄</button>
      <label>Destino<input class="board-input" type="search" id="boardTo" aria-label="Destino" placeholder="Cualquier destino" value="${esc(q.to)}" autocomplete="off" list="boardToList"><datalist id="boardToList"></datalist></label>
      <label>Desde las<input class="board-input" type="time" id="boardTime" value="${esc(q.time)}"></label>
      <label>Servicio<select class="board-input" id="boardType">${[['all','Todos'],['ave','AVE y Avlo'],['national','AV, Larga y Media Distancia'],['local','Cercanías y Rodalies']].map(([k,v])=>`<option value="${k}" ${q.type===k?'selected':''}>${v}</option>`).join('')}</select></label>
    </div>
    <div class="board-credit">Renfe Operadora · <a href="https://data.renfe.com/" rel="noopener" target="_blank">Datos abiertos</a> · <a href="https://creativecommons.org/licenses/by/4.0/deed.es" rel="noopener" target="_blank">CC BY 4.0</a>. Horarios programados para estas tres fechas, sin información en directo. Busca conexiones directas o deja el destino vacío.</div>
    <div id="gtfsResults"></div></section>`;
}
export function suggestions(data,text){
  const index=stationIndex(data),set=stationSet(index,text);
  if(!set)return '';
  return [...set].slice(0,16).map(i=>`<option value="${esc(index[i].name)}">${esc(index[i].code)}</option>`).join('');
}
export function results(data,q,rows){
  if(!rows.length)return `<div class="work-note"><h3>${!q.from.trim()&&!q.to.trim()?'Escribe un origen o un destino':'Sin trenes directos para estos filtros'}</h3><p>Prueba otra fecha, una hora más temprana o una estación cercana.</p><button class="btn" data-action="board-reset">Ver un ejemplo</button></div>`;
  return `<div class="departures-title"><b>${rows.length} viaje${rows.length===1?'':'s'} sin transbordo</b><span>Elige un tren para ver todas las paradas</span></div>
    <div class="departures-table">
    ${rows.slice(0,q.limit).map((r,i)=>`<button data-action="board-trip" data-id="${i}">
      <span class="dep-pair"><time>${clockText(r.dep)}</time><b>${esc(stationName(data,r.origin))}</b></span>
      <span class="dep-pair"><time>${clockText(r.arr)}</time><b>${esc(stationName(data,r.dest))}</b></span>
      <span class="dep-train">${esc(r.line)} <small>${esc(r.number)}</small></span>
      <span class="dep-duration">${runtime(r.arr-r.dep)} <strong>›</strong></span></button>`).join('')}</div>
    ${rows.length>q.limit?`<button class="btn" data-action="board-more">Ver más trenes (${rows.length-q.limit})</button>`:''}`;
}
export function detail(data,q,r,canPlan){
  const [line,number,local,calls]=data.journeys[q.day][r.id];
  const draft=template(data,q.day,r);
  let list='';
  for(let i=0;i<calls.length;i+=4){
    const f=calls[i+3];
    list+=`<li class="${i<r.start||i>r.end?'outside':i===r.start||i===r.end?'end':''}"><span>${esc(stationName(data,calls[i]))}<small>${f===3?'Sin servicio comercial':f===1?'Solo bajada':f===2?'Solo subida':''}</small></span><time>${i===0?'—':clockText(calls[i+1])}</time><time>${i===calls.length-4?'—':clockText(calls[i+2])}</time></li>`;
  }
  return `<div class="content"><div class="kicker">Renfe · ${displayDate(data.dates[q.day])} · ${local?'Cercanías / Rodalies':'AV / LD / MD'}</div>
    <h1>${esc(line)} ${esc(number)}</h1><p>${esc(stationName(data,r.origin))} → ${esc(stationName(data,r.dest))} · ${runtime(r.arr-r.dep)}</p>
    <ul class="board-calls"><li><b>Estación</b><b>Llega</b><b>Sale</b></li>${list}</ul>
    ${canPlan&&draft?`<p class="small">Usa la salida de las ${clockText(r.dep)} y estas ciudades como plantilla. La duración y el regreso se calcularán según tus vías y tus trenes.</p><p><b>${draft.via.map(id=>esc(CITY[id].name)).join(' → ')}</b></p>`:canPlan?'<p class="small">Para crear una línea se necesitan dos ciudades distintas del mapa y una salida a partir de las 04:00.</p>':''}
    <div class="actions">${canPlan&&draft?'<button class="btn primary" data-action="board-line">Usar como plantilla</button>':''}<button class="btn" data-action="board-back">Volver a horarios</button></div></div>`;
}
