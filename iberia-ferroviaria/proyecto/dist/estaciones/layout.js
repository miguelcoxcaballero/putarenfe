// Coordinates in metres relative to the station. A platform's walking surface
// defines y. +z runs down the tracks, +x is left when looking down +z.
// The public plan, the 3D view and the accessible diagram share these objects.
import {publicRoom} from './rooms.js';
export const gameName=name=>String(name??'').replace(/\bRenfe\b/gi,'ten fe');
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export const rad = deg => deg * Math.PI / 180;
export const deg = angle => angle * 180 / Math.PI;
export const servesPassengers = track => track.passenger !== false && !track.projected && !track.historical;
export function trackWidths(track){
  if(track.gauges?.length)return track.gauges.map(Number).filter(n=>n>0);
  if(!(Number(track.gauge)>0))return [];
  return [track.gauge>10?Number(track.gauge):Math.round(track.gauge*1000)];
}
export function vehicleWidths(row){
  const model=String(row.model||'').toLowerCase();
  if(/^s(2400|2700|3600)$/.test(model))return [1000];
  if(/^s(120|130|730|106v)$/.test(model))return [1668,1435];
  if(/^(s(100|103|104|106f|106avlo|112|114)|av2030|iryo|ouigo)$/.test(model))return [1435];
  if(/^[sr](334|440|446|449|450|452|465|592|594|599)$/.test(model))return [1668];
  if(/ouigo|iryo|^ave\b|^avlo|^avant/i.test(row.product))return [1435];
  return [];
}
export function trackGauge(track,row={}){
  const widths=trackWidths(track),allowed=vehicleWidths(row);
  return allowed.find(w=>widths.includes(w))||Number(track.gauge)||widths[0]||
    allowed[0]||(track.type==='av'?1435:/metric|feve/.test(track.type)?1000:1668);
}
export function railOffsets(track){
  const widths=trackWidths(track);
  // Distances are measured between inner rail faces, not rail centres.
  const wide=widths.length?Math.max(...widths):trackGauge(track);
  const extent=wide/2000+.0365;
  const points=[-extent,extent];
  if(widths.length>1)points.push(extent-(wide-Math.min(...widths))/1000);
  return points;
}
export function canStand(track,row){
  const widths=trackWidths(track),allowed=vehicleWidths(row);
  return servesPassengers(track)&&(!widths.length||!allowed.length||allowed.some(w=>widths.includes(w)));
}
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
export function seeded(seed = 'estación') {
  let n = 0x811c9dc5;
  for (const char of String(seed)) n = Math.imul(n ^ char.charCodeAt(0), 0x01000193);
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export const clock = minute => {
  const t = ((Math.floor(minute) % 1440) + 1440) % 1440;
  return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
};
export const preciseTime=minute=>clock(minute)+':'+String(((Math.floor(minute*60)%60)+60)%60).padStart(2,'0');

// GTFS uses 24:xx for after-midnight services. Also accept a caller using
// 00:xx when the last services of the evening and the first of tomorrow
// share the board. Keep the published clock value on the row, unmodified.
export function departureAt(row,minute=0){
  if(Number.isFinite(row.at))return row.at;
  const dep=Number(row.dep),delay=Number(row.delay)||0;
  if(minute>=1080&&dep>=0&&dep<360)return dep+delay+1440;
  if(minute<240&&dep<1440&&dep+delay>=1440&&delay>0)return dep+delay-1440;
  return dep+delay;
}
export function upcoming(rows,minute,limit=9){
  const from=Math.floor(minute),list=[];
  for(const row of rows){
    if(departureAt(row,minute)<from)continue;
    list.push(row);
    if(list.length===limit)break;
  }
  return list;
}
export const featureLabels = {
  stairs:'Escaleras', escalator:'Escalera mecánica', lift:'Ascensor', entry:'Acceso',
  ticket:'Billetes', check:'Control de equipajes', wc:'Aseos', retail:'Tiendas',
  info:'Información', metro:'Metro', garden:'Jardín', gate:'Control de acceso',
  taxi:'Taxis', cafe:'Cafetería', lounge:'Sala de espera', bus:'Autobús',
  hall:'Vestíbulo',corridor:'Galería'
};
const finite = (n, fallback) => Number.isFinite(+n) ? +n : fallback;
const arr = x => Array.isArray(x) ? x : [];
const sizes = {
  stairs:[4,8], escalator:[3.8,11], lift:[2.8,3], entry:[5,1.2], ticket:[5,3.8],
  check:[11,8], wc:[6,5], retail:[7,5], info:[3.5,2], metro:[4,6], garden:[8,12],
  gate:[7,2], taxi:[6,3], cafe:[8,6], lounge:[10,5], bus:[9,3]
};
export const assetURL = filename => new URL('./planos/' + filename, import.meta.url);

async function json(url, signal) {
  const r = await fetch(url, {signal});
  if (!r.ok) throw Error('No se pudo abrir la ficha de estación (' + r.status + ').');
  return r.json();
}

let catalog;
export async function stationList(signal) {
  if (!catalog) {
    const data = await json(assetURL('index.json'), signal);
    const list = Array.isArray(data) ? data : data.stations;
    if (!Array.isArray(list)) throw Error('No se pudo leer el índice de estaciones.');
    catalog = list.map(row => ({...row, id:String(row.id), city:String(row.city)}));
  }
  return catalog;
}
export async function resolveStation(options, signal) {
  if (typeof options.station === 'object' && options.station?.levels) {
    return {layout:normalise(options.station), siblings:arr(options.siblings)};
  }
  const list = await stationList(signal);
  const target = String(options.station?.id ?? options.station ?? '');
  const summary = list.find(s => s.id === target) ||
    list.find(s => arr(s.codes).some(c => String(c) === target)) ||
    (!target && list.find(s => s.city === options.city));
  if (!summary) throw Error('Esta estación todavía no tiene ficha en el atlas.');
  const file = String(summary.file || (summary.id + '.json'));
  if (!/^[\w.-]+\.json$/.test(file)) throw Error('Identificador de estación no válido.');
  const raw = await json(assetURL(file),signal);
  const siblings = list.filter(s => s.city === summary.city);
  return {layout:normalise({...summary,...raw}),siblings};
}

export function normalise(raw) {
  const levels = arr(raw.levels).map((l,i) => ({...l,id:String(l.id),y:finite(l.y, i*6),
    name:gameName(l.name || l.id || 'Planta '+i)})).sort((a,b) => a.y-b.y);
  if (!levels.length) levels.push({id:'P0',name:'Estación',y:0});
  const byId = new Map(levels.map(l => [l.id,l]));
  const onLevel = rec => {
    const l=byId.get(String(rec.level)) || levels[0];
    return {level:l.id,y:l.y};
  };
  const rect = (r,w,d) => ({...r,...onLevel(r),x:finite(r.x,0),z:finite(r.z,0),
    w:Math.max(.15,finite(r.w,w)),d:Math.max(.15,finite(r.d,d)),
    angle:finite(r.angle,0)});
  const tracks = arr(raw.tracks).map((t,i) => {
    const start=finite(t.z0,0),end=finite(t.z1,200);
    return {...t,...onLevel(t),n:String(t.n ?? i+1),x:finite(t.x,0),
      z0:Math.min(start,end), z1:Math.max(start,end), through:t.through ?? raw.kind!=='terminus'};
  });
  const platforms = arr(raw.platforms).map(p=>({...rect(p,7,180),tracks:arr(p.tracks).map(String)}));
  const halls = arr(raw.halls).map(h=>({...rect(h,40,28),name:gameName(h.name||'Vestíbulo'),
    h:Math.max(2.4,finite(h.h,7)),style:h.style||raw.style}));
  const roofs = arr(raw.roofs).map(r=>({...rect(r,16,70),h:Math.max(2.4,finite(r.h,7)),style:r.style||raw.style}));
  const features = arr(raw.features).map((f,i)=>({...rect(f,...(sizes[f.kind]||[4,3])),fid:i,
    name:gameName(f.name||featureLabels[f.kind]||'Servicios'),to:f.to==null?null:String(f.to)}));
  // The six high-speed boarding bridges at Chamartín have inclined moving
  // walkways. Keep their two landings in the source plan coordinate system.
  if(String(raw.id)==='17000')for(const f of features){
    if(f.kind!=='escalator'||f.to!=='P1')continue;
    const p=platforms.find(p=>p.level===f.level&&Math.abs(f.x-p.x)<p.w*.5);
    if(p&&Number(p.tracks[0])>=14){f.ramp=true;f.name='Rampa mecánica · Vías '+p.tracks.join(' y ')}
  }
  if(String(raw.id)==='60000')for(const f of features){
    if(f.kind==='escalator'&&/^Rampa\b/i.test(f.name))f.ramp=true;
  }
  const rooms = arr(raw.rooms).map((r,i)=>publicRoom({...r,...onLevel(r),
    name:gameName(r.name||featureLabels[r.kind]||'Espacio')},i)).filter(Boolean);
  rooms.forEach((room,i)=>{room.index=i});
  const all = [...halls,...platforms,...roofs,...rooms,...tracks.map(t=>({...t,z:(t.z1+t.z0)/2,w:3.2,d:t.z1-t.z0}))];
  const bounds = boundingBox(all.length ? all : features);
  for (const l of levels) {
    l.bounds=boundingBox(all.filter(rec=>rec.level===l.id),bounds);
    l.tracks=tracks.filter(t=>t.level===l.id);
    l.platforms=platforms.filter(p=>p.level===l.id);
    l.halls=halls.filter(h=>h.level===l.id);
    l.roofs=roofs.filter(r=>r.level===l.id);
    l.features=features.filter(f=>f.level===l.id);
    l.rooms=rooms.filter(r=>r.level===l.id).sort((a,b)=>a.area-b.area);
  }
  const bySize=(a,b)=>b.w*b.d-a.w*a.d;
  const hall=[...halls].sort(bySize)[0];
  const platform=[...platforms].sort(bySize)[0];
  const checkpoint=features.find(f=>f.kind==='check') || features.find(f=>f.kind==='gate');
  const main=hall || platform || features[0] || {...bounds,y:levels[0].y,level:levels[0].id};
  return {...raw,id:String(raw.id),city:String(raw.city),name:gameName(raw.name||'Estación'),
    tier:raw.tier || 'rail',bearing:finite(raw.bearing,0),levels,byId,tracks,platforms,halls,
    roofs,features,rooms,bounds,hall,platform,checkpoint,main,urban:raw.urban||{},
    top:Math.max(...levels.map(l=>l.y+3),...halls.map(h=>h.y+h.h),...roofs.map(r=>r.y+r.h)),
    bottom:levels[0].y, sources:arr(raw.sources)};
}

export function boundingBox(rects, fallback) {
  if (!rects.length) return fallback || {x:0,z:0,w:60,d:100,left:-30,right:30,near:-50,far:50};
  let left=Infinity, right=-Infinity, near=Infinity, far=-Infinity;
  for (const r of rects) {
    const a=rad(r.angle||0), c=Math.abs(Math.cos(a)), s=Math.abs(Math.sin(a));
    const dx=(c*r.w+s*r.d)/2, dz=(s*r.w+c*r.d)/2;
    left=Math.min(r.x-dx,left);right=Math.max(r.x+dx,right);
    near=Math.min(r.z-dz,near);far=Math.max(r.z+dz,far);
  }
  return {x:(left+right)/2,z:(near+far)/2,w:right-left,d:far-near,left,right,near,far};
}

// No platform assignment is implied by a GTFS departure. Use rolling stock,
// then a deterministic rotation of the compatible tracks, to stage operations.
export function simulateTraffic(layout, options) {
  if((layout.historical||layout.projected)&&!layout.tracks.some(servesPassengers))return [];
  const minute=normalTime(options.minute);
  const rows = arr(options.departures)
    .filter(r=>r&&Number.isFinite(+r.dep))
    .map((r,i)=>({...r,key:String(r.id??i)+'@'+Math.round(+r.dep),dep:+r.dep,
      product:gameName(r.product||r.family||'Tren'), number:String(r.number??''),
      destination:gameName(r.destination||r.dest||r.name||'Destino'),
      delay:finite(r.delay,0),at:departureAt(r,minute)})).sort((a,b)=>a.at-b.at);
  const usedUntil = new Map();
  const tracks = layout.tracks.filter(servesPassengers).sort((a,b)=>a.n.localeCompare(b.n,'es',{numeric:true}));
  for (let i=0;i<rows.length;i++){
    const r=rows[i];
    const local=r.local||/cercan|rodali|lottu|^C\d|^R\d|^RT\d|^EU\d/i.test(r.product);
    const type=local?'cer':/^av(e|lo|ant)|ouigo|iryo|alta.velocidad/i.test(r.product)?'av':
      /media|regional|^MD/i.test(r.product)?'md':'ld';
    const fits=tracks.filter(t=>canStand(t,r));
    const compatible=fits.filter(t=>t.type===type);
    const set=compatible.length?compatible:fits;
    let t=fits.find(t=>t.n===String(r.platform??''));
    if(!t&&set.length){
      // The first candidate belongs to the service, not to its changing
      // index on the departure board. Resolve conflicts in timetable order.
      const start=Math.floor(seeded(layout.id+'|'+r.key)()*set.length);
      for(let j=0;j<set.length;j++){
        const candidate=set[(start+j)%set.length];
        if((usedUntil.get(candidate)??-Infinity)<r.at){
          t=candidate;break;
        }
      }
      if(!t)t=set.reduce((best,c)=>usedUntil.get(c)<usedUntil.get(best)?c:best);
    }
    if(t)usedUntil.set(t,r.at+(local?3:12));
    r.track=t;r.platform=t?.n || '';r.type=type;r.gauge=t?trackGauge(t,r):null;
  }
  return rows;
}

export function normalTime(value) {
  if (Number.isFinite(+value)) return +value;
  return 590;
}
export function localDate(value) {
  try {
    const date=new Date(typeof value==='string'&&value.length===10 ? value+'T12:00:00Z':value);
    return new Intl.DateTimeFormat('es-ES',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(date);
  } catch { return ''; }
}
