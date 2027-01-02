// Coordinates in metres relative to the station. A platform's walking surface
// defines y. +z runs down the tracks, +x is left when looking down +z.
// The public plan, the 3D view and the accessible diagram share these objects.
import {ensanchaPasos,estrechaAccesos} from './pasos.js';
import {planoParodia} from './parodia.js';
import {publicRoom} from './rooms.js';
import {cargarPlaya,tenderPlaya} from './playa.js';
import {cargarObra,faseDe,planoDeFase,archivoPlaya} from './obras.js';
import {dwellTime,clearanceAt} from './replay.js';
export const gameName=name=>String(name??'').replace(/\bRenfe\b/gi,'ten fe');
export function stationName(name) {
  return gameName(name||'Estación').replace(/^Madrid[- ]Puerta de Atocha(?:[- ]Almudena Grandes)?$/i,'Madrid Puerta de Atocha')
    .replace(/^Madrid[- ]Chamartín(?:[- ]Clara Campoamor)?$/i,'Madrid Chamartín')
    .replace(/^(Barcelona|Sevilla|Málaga|València|Madrid|Zaragoza|Valladolid|Bilbao)[- ](?!·)(.+)$/i,'$1 $2');
}
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export const rad = deg => deg * Math.PI / 180;
export const deg = angle => angle * 180 / Math.PI;
export const servesPassengers = track => track.passenger !== false && !track.projected && !track.historical;
export function trackWidths(track){
  if(track.gauges?.length)return track.gauges.map(Number).filter(n=>n>0);
  if(!(Number(track.gauge)>0))return [];
  return [track.gauge>10?Number(track.gauge):Math.round(track.gauge*1000)];
}
// El mismo código de color que el mapa: internacional azul, ibérico rojo, mixto verde.
export const gaugeColors={std:'#1464d2',ib:'#d21f2e',mixto:'#12954a',met:'#b07708'};
export const gaugeNames={std:'Ancho internacional',ib:'Ancho ibérico',mixto:'Ancho mixto',met:'Ancho métrico'};
export function gaugeKind(track){
  const w=trackWidths(track);
  return w.length>1?'mixto':(w[0]||trackGauge(track))===1435?'std':(w[0]||trackGauge(track))===1000?'met':'ib';
}
export const trackInk=track=>gaugeColors[gaugeKind(track)];
export function vehicleWidths(row){
  const model=String(row.model||'').toLowerCase();
  if(/^s(2400|2700|3600)$/.test(model))return [1000];
  if(/^s(120|130|730|106v)$/.test(model))return [1668,1435];
  if(/^(s(100|103|104|106f|106avlo|112|114)|av2030|iryo|ouigo|etr1000|euroduplex)$/.test(model))return [1435];
  if(/^[sr](253|334|440|446|449|450|452|465|592|594|599)$/.test(model))return [1668];
  if(/ouigo|iryo|ouioui|yair|^ave\b|^av[lm][oi]|^avant/i.test(row.product))return [1435];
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
export function arrivalAt(row,minute=0){
  if(row.arrival==null||!Number.isFinite(+row.arrival))return null;
  const dep=+row.dep;
  if(row.dep==null||!Number.isFinite(dep))return departureAt({dep:+row.arrival,delay:row.delay},minute);
  let delta=+row.arrival-dep;
  if(delta>720)delta-=1440;
  if(delta< -720)delta+=1440;
  return departureAt(row,minute)+delta;
}
export function upcoming(rows,minute,limit=9){
  const from=Math.floor(minute),list=[];
  for(const row of rows){
    if(row.last||row.arrivalOnly||departureAt(row,minute)<from)continue;
    list.push(row);
    if(list.length===limit)break;
  }
  return list;
}
export function upcomingArrivals(rows,minute,limit=9){
  const from=Math.floor(minute);
  return rows.filter(r=>!r.first&&r.arrival!=null&&arrivalAt(r,minute)>=from)
    .sort((a,b)=>arrivalAt(a,minute)-arrivalAt(b,minute)).slice(0,limit);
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
    return {layout:normalise(planoParodia(options.station)), siblings:arr(options.siblings)};
  }
  const list = await stationList(signal);
  const target = String(options.station?.id ?? options.station ?? '');
  const summary = list.find(s => s.id === target) ||
    list.find(s => arr(s.codes).some(c => String(c) === target)) ||
    (!target && list.find(s => s.city === options.city));
  if (!summary) throw Error('Esta estación todavía no tiene ficha en el atlas.');
  const file = String(summary.file || (summary.id + '.json'));
  if (!/^[\w.-]+\.json$/.test(file)) throw Error('Identificador de estación no válido.');
  const obra=options.sinObra?null:await cargarObra(summary.id);
  const fase=obra&&faseDe(obra,options.date,options.fase),vias=obra?archivoPlaya(obra,summary.id,fase):summary.id;
  const [raw,playa] = await Promise.all([json(assetURL(file),signal),vias&&cargarPlaya(vias,signal)]);
  const siblings = list.filter(s => s.city === summary.city),base={...summary,...raw,playa};
  const layout=normalise(planoParodia(obra?planoDeFase(base,obra,fase):base));
  if(obra){layout.obra=obra;const limpio=planoParodia({...base,playa:null,urban:null});layout.planoDe=f=>planoDeFase(limpio,obra,f)}
  return {layout,siblings};
}

// The two lower axes at María Zambrano are through tracks. Their straight
// line symbols continue underneath the lift on the public plan, beyond the
// detailed part of the platforms. Limit rendered motion to the open side
// of the distributor, keeping the original plan and the timetable intact.
export function animationTrack(layout,t){
  return layout.id==='54413'&&t?.level==='N1'?{...t,z0:Math.max(-95,t.z0),through:false}:t;
}

// Keep the plan and all track endpoints unchanged. The usable platform
// can be well away from a buffer or from the centre of a through track.
// In Toledo, for instance, track 3 continues 151.5 m past its platform.
export function berthAt(layout,t,length){
  const spare=t.z1-t.z0-length;
  const preferred=t.z0+(t.through?spare*.5:Math.min(Math.max(2,spare*.24),12));
  if(spare<3)return t.z0+spare*.5;
  let best=preferred,score=-Infinity;
  for(const p of layout.platforms){
    if(p.level!==t.level||!p.tracks.includes(t.n))continue;
    const a=Math.max(t.z0+1.5,p.z-p.d*.5),b=Math.min(t.z1-1.5,p.z+p.d*.5);
    if(b<=a)continue;
    const free=b-a-length;
    const target=t.through||free<0?(a+b-length)*.5:
      clamp(preferred,a+Math.min(5,free*.5),a+free);
    const start=clamp(target,t.z0+1.5,t.z1-length-1.5);
    const fit=Math.min(b,start+length)-Math.max(a,start)-Math.abs(start-preferred)*.001;
    if(fit>score){best=start;score=fit}
  }
  return best;
}

// En los planos de planta la explanada entre edificio y andén lateral
// queda fuera de ambas huellas. Se completa solo la franja peatonal,
// en metros de juego, sin desplazar ejes, filtros ni bocas de escalera.
const lateralLinks={
  '03213':[-11.26,-3.93,33,13],
  '08240':[5.41,8.15,-3,20],
  '02003':[15.92,17.42,-27,11],
  '60600':[.3,2.21,-124,14],
  '70600':[-19.79,-17.35,-130,15]
};
export function terminalAprons(l){
  const aprons=[];
  // Link each buffer stop to the diagonal front of its concourse. Track
  // lengths and platform starts are independent in the surveyed plans.
  for(const t of l.tracks){
    if(t.through||t.projected)continue;
    const sides=[];
    let start=t.z0-1.42;
    for(const dir of [-1,1]){
      let gap=Infinity;
      for(const p of l.platforms){
        const distance=(p.x-t.x)*dir-p.w*.5;
        if(distance<.764||distance>6.36||p.z+p.d*.5<t.z0-.7)continue;
        gap=Math.min(gap,distance);
        const z=p.z-p.d*.5;
        if(z<t.z0&&z>t.z0-71)start=Math.min(start,z);
      }
      for(const other of l.tracks){
        const distance=(other.x-t.x)*dir;
        if(distance<2.66||distance>10.95)continue;
        gap=Math.min(gap,distance*.5);
      }
      if(!Number.isFinite(gap))gap=2.38;
      const x=t.x+dir*(gap+.026);
      sides.push(x);
      for(const hall of l.halls){
        const angle=rad(hall.angle),co=Math.cos(angle),si=Math.sin(angle);
        if(Math.abs(co)<.646)continue;
        const front=hall.z+(hall.d*.5-Math.sign(co)*si*(x-hall.x))/Math.abs(co);
        if(Math.abs(co*(x-hall.x)-si*(front-hall.z))>hall.w*.5+3.517)continue;
        if(front<t.z0&&front>t.z0-69)start=Math.min(start,front-.157);
      }
    }
    const w=sides[1]-sides[0],x=(sides[0]+sides[1])*.5;
    const z=(start+t.z0)*.5,d=t.z0-start;
    aprons.push({x,z,w,d,y:l.y,level:l.id,axis:t});
  }
  if(l.connector)aprons.push(l.connector);
  for(const p of l.puertas||[])if(p.acera)aprons.push(p.acera);
  for(const p of l.aceras||[])aprons.push(p);
  return aprons;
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
  tenderPlaya(tracks,levels,raw.playa);
  const platforms = arr(raw.platforms).map(p=>({...rect(p,7,180),tracks:arr(p.tracks).map(String)}));
  // At València Nord the platform of tracks 6 and 7 widens towards track 7 from
  // its buffer stop onwards. One rectangle left a four-metre pit at the doors.
  if(String(raw.id)==='65000'){
    const i=platforms.findIndex(p=>p.w===5.2&&p.tracks.join()==='6,7');
    if(i>=0){
      const p=platforms[i],right=p.x+p.w*.5,near=p.z-p.d*.5,far=p.z+p.d*.5,edge=-22.42,stop=-30.8;
      platforms.splice(i,1,{...p,z:(near+stop)*.5,d:stop-near},
        {...p,x:(edge+right)*.5,w:right-edge,z:(stop+far)*.5,d:far-stop});
    }
  }
  const halls = arr(raw.halls).map(h=>({...rect(h,40,28),name:gameName(h.name||'Vestíbulo'),
    h:Math.max(2.4,finite(h.h,7)),style:h.style||raw.style}));
  const roofs = arr(raw.roofs).map(r=>({...rect(r,16,70),h:Math.max(2.4,finite(r.h,7)),style:r.style||raw.style}));
  const features = arr(raw.features).map((f,i)=>({...rect(f,...(sizes[f.kind]||[4,3])),fid:i,
    name:gameName(f.name||featureLabels[f.kind]||'Servicios'),to:f.to==null?null:String(f.to)}));
  // The opening onto the side platforms at Joaquín Sorolla runs N–S in
  // plan. Leave a metre of clearance beside each returned wall.
  if(String(raw.id)==='03216')for(const f of features){
    if(f.kind==='gate'&&f.x===39&&f.z===-164){f.z=-162.76;f.w=6.48;f.angle=90}
  }
  // The six high-speed boarding bridges at Chamartín have inclined moving
  // walkways. Keep their two landings in the source plan coordinate system.
  if(String(raw.id)==='17000')for(const f of features){
    if(f.kind!=='escalator'||f.to!=='P1')continue;
    const p=platforms.find(p=>p.level===f.level&&Math.abs(f.x-p.x)<p.w*.5);
    if(p&&Number(p.tracks[0])>=14){f.ramp=true;f.name='Rampa mecánica, vías '+p.tracks.join(' y ')}
  }
  for(const f of features){
    if(f.kind==='escalator'&&/^Rampa\b/i.test(f.name))f.ramp=true;
  }
  if(!propios.has(String(raw.id))){estrechaAccesos(platforms,features);ensanchaPasos(halls,features)}
  orientar(raw,features,[...platforms,...halls]);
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
    if(l.id==='P0'&&lateralLinks[raw.id]){
      const [a,b,z,d]=lateralLinks[raw.id];
      l.connector={x:(a+b)/2,w:b-a,z,d,y:l.y,level:l.id,link:true};
    }
    l.aceras=arr(raw.aceras).filter(a=>String(a.level)===l.id).map(a=>({...rect(a,3,3),puerta:true,acera:true}));
    l.extra=arr(raw.puertas).filter(a=>String(a.level)===l.id);
    l.aprons=terminalAprons(l);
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

// Sentido de escaleras y ascensores. Cada desembarco necesita suelo libre delante:
// si el plano los deja mirando a una pared o al vacío y por el otro lado hay paso,
// se les da la vuelta. Los modelos propios ya vienen colocados sobre fotografías.
export const propios=new Set(['03216','04040','13200','17000','51003','54413','60000','65000','71801','79400','92102']);
function orientar(raw,features,bases){
  if(propios.has(String(raw.id)))return;
  const suelos=new Map();
  for(const o of [...bases,...arr(raw.rooms).filter(r=>r.w&&r.d)]){
    const k=String(o.level);if(!suelos.has(k))suelos.set(k,[]);
    const a=rad(o.angle||0);suelos.get(k).push([o.x,o.z,Math.cos(a),Math.sin(a),o.w/2+.15,o.d/2+.15]);
  }
  const pisa=(S,x,z)=>S?.some(([a,b,c,s,w,d])=>{const u=x-a,v=z-b;return Math.abs(u*c-v*s)<=w&&Math.abs(u*s+v*c)<=d});
  const libre=(nivel,x,z,dx,dz,ancho)=>{
    const S=suelos.get(String(nivel));let n=0;
    for(let k=.5;k<=4;k+=.5){
      for(const s of [-.35,0,.35])if(!pisa(S,x+dx*k+s*dz*ancho,z+dz*k-s*dx*ancho))return n;
      n=k;
    }
    return n;
  };
  for(const f of features){
    if(!f.to||!['stairs','escalator','lift'].includes(f.kind))continue;
    const a=rad(f.angle||0),s=Math.sin(a),c=Math.cos(a);
    const lado=(nivel,k)=>libre(nivel,f.x+k*s*f.d/2,f.z+k*c*f.d/2,k*s,k*c,f.kind==='lift'?1:f.w);
    if(f.kind==='lift'){
      if(f.liftExit||f.streetLift)continue;
      const de=Math.min(lado(f.level,-1),lado(f.to,-1)),otro=Math.min(lado(f.level,1),lado(f.to,1));
      if(de<1.5&&otro>=1.5)f.liftExit=1;
    }else{
      const ida=Math.min(lado(f.level,-1),lado(f.to,1)),vuelta=Math.min(lado(f.level,1),lado(f.to,-1));
      if(ida<1.5&&vuelta>=1.5)f.angle=(f.angle||0)+180;
    }
  }
}

// La cabina tiene una sola puerta: hacia -z de la ficha, salvo que el plano la vuelva.
export const liftDoor=f=>f.liftExit===1?1:-1;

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
export function simulateTraffic(layout, options, previous=[]) {
  if((layout.historical||layout.projected)&&!layout.tracks.some(servesPassengers))return [];
  const minute=normalTime(options.minute);
  const rows=[],byTrip=new Map(),assignments=new Map(previous.map(row=>[row.key,row.track]));
  // The departure and arrival board share a single stop object. Use both
  // the trip id and a local time window, as the same trip can run tomorrow.
  for(const arrival of [false,true])for(const src of arr(arrival?options.arrivals:options.departures)){
    if(!src||src.freight||/^s(?:253|333)$/i.test(src.model)||/mercanc[ií]as|freight/i.test(src.product))continue;
    const time=arrival?src.arrival:src.dep;
    if(time==null||!Number.isFinite(+time))continue;
    const id=String(src.id??('row-'+rows.length));
    const dep=src.dep!=null&&Number.isFinite(+src.dep)?+src.dep:+time;
    const key=id+'@'+(src.day?src.day+'@'+(Math.round(dep)%1440+1440)%1440:Math.round(dep));
    const row={...src,key,dep,
      product:gameName(src.product||src.family||'Tren'),number:String(src.number??''),
      destination:gameName(src.destination||src.dest||src.name||'Destino'),
      origin:gameName(src.origin||src.origen||''),delay:finite(src.delay,0),
      at:departureAt({...src,dep},minute),arrivalOnly:arrival};
    let list=byTrip.get(id);
    if(!list)byTrip.set(id,list=[]);
    if(arrival&&!row.last){
      const prev=list.find(q=>!q.arrivalOnly&&(
        q.arrival!=null&&Math.abs(arrivalAt(q,minute)-arrivalAt(row,minute))<.55||
        Math.abs(q.at-row.at)<.55));
      if(prev){
        prev.arrival=+time;
        if(row.origin)prev.origin=row.origin;
        prev.desde??=row.desde;prev.hacia??=row.hacia;
        if(row.occupancy!=null)prev.arrivalOccupancy=row.occupancy;
        if(row.onboard!=null)prev.arrivalOnboard=row.onboard;
        if(row.platform!=null&&prev.platform==null)prev.platform=row.platform;
        continue;
      }
    }
    if(list.some(x=>x.key===row.key))row.key+='-arrival';
    list.push(row);rows.push(row);
  }
  rows.sort((a,b)=>a.at-b.at);
  // Cada vía guarda sus ocupaciones. Una vez dada, la vía de un tren no cambia:
  // es la que ya se ha leído en la pantalla y oído por megafonía.
  const busy=new Map();
  const slot=(r,track)=>{const stay=dwellTime(r,track),out=clearanceAt(r,minute,stay);return [out-stay-1.1,out+.9]};
  const free=(track,r)=>{const [a,b]=slot(r,track);return !(busy.get(track)||[]).some(([c,d])=>a<d&&b>c)};
  const take=(track,r)=>{if(!busy.has(track))busy.set(track,[]);busy.get(track).push(slot(r,track))};
  const tracks = layout.tracks.filter(servesPassengers).sort((a,b)=>a.n.localeCompare(b.n,'es',{numeric:true}));
  const place=(r,t)=>{if(t)take(t,r);r.track=t;r.platform=t?.n||'';r.gauge=t?trackGauge(t,r):null};
  const pending=[];
  const plan=options.plan;
  for(const r of rows){
    const fijo=plan?.get(r.key.replace(/-arrival$/,''));
    const local=r.local||/cercan|rodali|lottu|^C\d|^R\d|^RT\d|^EU\d/i.test(r.product);
    r.type=local?'cer':/^av(e|lo|mi|ant)|ouigo|iryo|ouioui|yair|alta.velocidad/i.test(r.product)?'av':
      /media|regional|^MD/i.test(r.product)?'md':'ld';
    // Las vías ibéricas de superficie y las del túnel de Málaga no son
    // intercambiables, aunque compartan ancho y la primera opción esté llena.
    const suburban=r.station==='st54500'||(r.station!=='st54413'&&r.type==='cer');
    const fits=tracks.filter(t=>canStand(t,r)&&(layout.id!=='54413'||(t.type==='cer')===suburban));
    const old=assignments.get(r.key),suya=fijo&&fits.find(t=>t.n===fijo.via&&t.level===fijo.nivel);
    // Con el plan del día se sabe qué tren físico hace el servicio y cuánto espera en su vía.
    if(suya&&fijo.llega!=null){r.estancia={llega:fijo.llega,sale:fijo.sale};r.tren=fijo.a;r.noche=fijo.noche}
    if(suya)place(r,suya);else if(old&&fits.includes(old))place(r,old);else pending.push([r,fits]);
  }
  for(const [r,fits] of pending){
    const compatible=fits.filter(t=>t.type===r.type);
    const set=compatible.length?compatible:fits;
    let t=fits.find(t=>t.n===String(r.platform??''));
    if(!t&&set.length){
      // El andén de partida depende del servicio, no de su puesto en el tablón.
      const start=Math.floor(seeded(layout.id+'|'+r.key)()*set.length);
      for(let j=0;!t&&j<set.length;j++){
        const candidate=set[(start+j)%set.length];
        if(free(candidate,r))t=candidate;
      }
      t||=fits.find(candidate=>free(candidate,r));
      // Sin hueco: la vía con menos trenes a esa hora.
      if(!t){
        const [a,b]=slot(r,set[0]),load=q=>(busy.get(q)||[]).filter(([c,d])=>a<d&&b>c).length;
        t=set.reduce((best,c)=>load(c)<load(best)?c:best);
      }
    }
    place(r,t);
  }
  for(const r of rows)orienta(layout,r);
  // Los que cruzan sin parar van por las vías sin andén; donde no las hay, por una libre.
  const pasos=[];
  for(const p of arr(options.pasos)){
    const at=departureAt({dep:p.t},minute);if(Math.abs(at-minute)>12)continue;
    const r={...p,product:gameName(p.product||'Tren'),at,dep:p.t,key:p.id+'@'+Math.round(at),delay:0};
    const sirve=t=>!t.projected&&!t.historical&&t.through&&canStand({...t,passenger:true},r);
    const a=at-.9,b=at+.9,libre=t=>!(busy.get(t)||[]).some(([c,d])=>a<d&&b>c);
    const directas=layout.tracks.filter(t=>t.passenger===false&&sirve(t)),resto=tracks.filter(t=>sirve(t)&&(t.type==='cer')===(r.local===true));
    r.type=r.local?'cer':'av';
    // Cada sentido, por su mano: la misma vía siempre para el mismo lado.
    const mano=L=>{for(const t of L){r.track=t;orienta(layout,r);t._l=r.sale}return L.slice().sort((u,v)=>v._l*(u.x-v.x))};
    const t=mano(directas).find(libre)||mano(resto).find(libre);
    if(!t)continue;
    if(!busy.has(t))busy.set(t,[]);busy.get(t).push([a,b]);
    r.track=t;r.platform=t.n;r.gauge=trackGauge(t,r);orienta(layout,r);pasos.push(r);
  }
  rows.pasos=pasos;
  return rows;
}

// Extremo de la vía por el que entra y por el que sale: el que mira hacia su recorrido.
// +1 es la punta z1 y -1 la punta z0. En un tope solo hay una boca.
export function orienta(layout,r){
  const t=r.track;if(!t?.through){r.entra=r.sale=1;return r}
  const a=(layout.bearing||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),m=(t.z0+t.z1)/2;
  const punta=(ruta,z)=>{const n=ruta?.x.length,x=n?ruta.x[n-1]:t.x,q=n?ruta.z[n-1]:z,d=Math.hypot(x-t.x,q-m)||1;return [(x-t.x)/d,(q-m)/d]};
  const A=punta(t.entrada,t.z0-50),B=punta(t.salida,t.z1+50);
  const lado=v=>{
    if(!v||!(Math.hypot(v[0],v[1])>30))return 0;
    const x=-v[0]*c+v[1]*s,z=v[0]*s+v[1]*c;
    return x*B[0]+z*B[1]>=x*A[0]+z*A[1]?1:-1;
  };
  const e=lado(r.desde),q=lado(r.hacia);
  // Si falta un extremo del viaje, sigue de frente: nadie da la vuelta para irse a cocheras.
  r.entra=e||-q||-1;r.sale=q||-e||1;
  return r;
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
