// Aplicaciones propias de la tableta: Tiempo, Mapas y Fotos. Cada una devuelve su HTML
// a partir del juego y de `v`, lo que se ha tocado dentro.
import {localWeather} from './tiempo.js';
import {cause} from './regulacion.js';
import {addDays,cityName} from './catalogo.js';
import {project} from './geo.js';
import {planGeometry,followPlan} from './red.js';
import {mapita,fotoEstacion} from './ventanas.js';
import {STOCK,poster} from './material.js';
import {photo} from './prensa.js';
import {esc,icon,date,initial,num,color,clock} from './ui.js';

const media=n=>new URL('media/'+n,import.meta.url).href;
const ve=(id,dentro,cls='',mas='')=>`<button type="button" data-do="tab-ve" data-id="${esc(id)}" class="${cls}" ${mas}>${dentro}</button>`;
export const ciudad=(g,id)=>{const n=g.cat.node(id,g.s),c=n?.city&&cityName(n.city);return c&&c!==n.city?c:g.cat.name(id,g.s)};

/* Tiempo */
const lugar=(nombre,lon,lat,izq)=>({nombre,lon,lat,izq});
export const MADRID=lugar('Madrid',-3.69,40.41);
const CIUDADES=[MADRID,lugar('Barcelona',2.14,41.38,1),lugar('València',-.38,39.47),lugar('Sevilla',-5.98,37.39,1),lugar('Zaragoza',-.91,41.66),lugar('Málaga',-4.43,36.71),lugar('Bilbao',-2.93,43.26),lugar('A Coruña',-8.4,43.35),lugar('Oviedo',-5.85,43.36),lugar('Valladolid',-4.73,41.64,1),lugar('Badajoz',-6.97,38.88),lugar('Murcia',-1.13,37.98),lugar('Palma',2.65,39.57)];
// De noche desde que se pone el sol en el centro del país, no según la temperatura.
function noche(d,m){
  const dia=(Date.parse(d)-Date.parse(d.slice(0,4)+'-01-01'))/864e5,dec=-.4093*Math.cos(2*Math.PI*(dia+10)/365),medio=Math.acos(Math.max(-1,Math.min(1,-Math.tan(.705)*Math.tan(dec))))*720/Math.PI;
  const verano=d.slice(5)>='03-29'&&d.slice(5)<'10-26',cenit=720+15+(verano?120:60);return m<cenit-medio||m>cenit+medio;
}
export const tiempoEn=(g,l,d=g.s.date,m=g.s.minute)=>({...localWeather(g.cat,l,d,m,g.s.seed),noche:noche(d,m)});
// Cielos macizos, del mismo dibujo que el icono.
const SOL='<circle cx="32" cy="32" r="15" fill="#f8b84e"/>',LUNA='<path fill="#fbf0cf" d="M40 47a18 18 0 1 1-4-33 15 15 0 0 0 4 33z"/>',NUBE='<path fill="#fff" d="M19 46a11 11 0 0 1-1-22 15 15 0 0 1 28-2 12.500 12.500 0 0 1 1 24z"/>',ALTA='<path fill="#fff" d="M19 38a10 10 0 0 1-1-20 14 14 0 0 1 26-2 11.500 11.500 0 0 1 1 22z"/>';
export function cielo(w,lado=40){
  const d=w.snow?ALTA+'<g fill="#fff"><circle cx="21" cy="48" r="3"/><circle cx="32" cy="54" r="3"/><circle cx="43" cy="48" r="3"/></g>'
    :w.storm?ALTA+'<path fill="#f8b84e" d="M34 40 24 53h7l-3 10 12-14h-7l4-9z"/>'
    :w.rain?ALTA+'<path d="m22 44-4 9m15-9-4 9m15-9-4 9" stroke="#8fd0f2" stroke-width="4" stroke-linecap="round"/>'
    :w.fog>.45?'<path d="M10 22h34M18 32h36M10 42h40" stroke="#fff" stroke-width="5" stroke-linecap="round"/>'
    :w.cloud>.73?NUBE:w.cloud>.25?`<g transform="translate(-9 -9) scale(.95)">${w.noche?LUNA:SOL}</g><g transform="translate(6 8)scale(.92)">${NUBE}</g>`:w.noche?LUNA:SOL;
  return `<svg class="tab-cielo" viewBox="0 0 64 64" width="${lado}" height="${lado}" aria-hidden="true">${d}</svg>`;
}
// El relieve completo, de Galicia a Mallorca.
const RELIEVE=2640/1800;
const cielos=w=>w.noche?'#12263f':w.storm||w.rain?'#3f5a70':w.snow?'#6b8296':w.fog>.45||w.cloud>.73?'#5b7a92':'#2b76ab';
function tiempo(g,v){
  const s=g.s,c=CIUDADES[+v.ciudad||0],w=(l,m,d=s.date)=>tiempoEn(g,l,d,m),hoy=w(c,s.minute);
  const extremos=(l,d)=>{const t=[300,420,600,780,930,1080,1260].map(m=>w(l,m,d).temperature);return [Math.min(...t),Math.max(...t)]};
  const h0=Math.ceil(s.minute/60),horas=Array.from({length:24},(_,i)=>{const h=h0+i;return {t:h%24,...w(c,h%24*60,addDays(s.date,Math.floor(h/24)))}});
  const dias=Array.from({length:10},(_,i)=>{const d=addDays(s.date,i);return {d,i,r:extremos(c,d),w:w(c,840,d)}}),min=Math.min(...dias.map(d=>d.r[0])),max=Math.max(...dias.map(d=>d.r[1])),an=Math.max(1,max-min);
  const tono=t=>t<5?'#8fc7ef':t<12?'#8fd6c3':t<19?'#d8d56a':t<27?'#f3b04a':'#ee7b3c';
  const tarde=g.sim.today.filter(t=>t.delay>5&&t.weather),lluvia=CIUDADES.filter(l=>{const q=w(l,s.minute);return q.rain||q.snow}),frio=CIUDADES.map(l=>[l,w(l,s.minute).temperature]).sort((a,b)=>a[1]-b[1]);
  const [lo,hi]=dias[0].r,tarjeta=(i,t,dentro,cls='')=>`<section class="ti-c ${cls}"><h3>${icon(i,18)}${t}</h3>${dentro}</section>`;
  return `<div class="tab-ti" style="--cielo:${cielos(hoy)}"><nav aria-label="Ciudades" data-sitio="ciudades">${CIUDADES.map((l,i)=>{const q=w(l,s.minute),[a,b]=extremos(l,s.date);return ve('ciudad='+i,`<b>${esc(l.nombre)}</b><strong>${q.temperature}°</strong><small>${esc(q.kind)}</small><small>Máx. ${Math.max(b,q.temperature)}°, mín. ${Math.min(a,q.temperature)}°</small>`,'',`data-key="c${i}" style="background:${cielos(q)}" aria-pressed="${l===c}"`)}).join('')}</nav>
    <main data-sitio="t${CIUDADES.indexOf(c)}"><header><h2>${esc(c.nombre)}</h2><b>${hoy.temperature}°</b><p>${esc(hoy.kind)}</p><p>Máx. ${Math.max(hi,hoy.temperature)}°, mín. ${Math.min(lo,hoy.temperature)}°</p></header>
      ${tarjeta('clock','Previsión por horas',`<ol class="ti-horas">${horas.map((h,i)=>`<li><small>${i?String(h.t).padStart(2,'0'):'Ahora'}</small>${cielo(h,34)}<b>${i?h.temperature:hoy.temperature}°</b></li>`).join('')}</ol>`)}
      ${tarjeta('calendar-days','Previsión de 10 días',`<ol class="ti-dias">${dias.map(d=>`<li><b>${d.i?esc(initial(date(d.d,'wd'))):'Hoy'}</b>${cielo(d.w,30)}<small>${d.r[0]}°</small><i><u style="left:${((d.r[0]-min)/an*100).toFixed(1)}%;right:${((max-d.r[1])/an*100).toFixed(1)}%;background:${tono((d.r[0]+d.r[1])/2)}"></u></i><span>${d.r[1]}°</span></li>`).join('')}</ol>`)}
      <div class="ti-pares">${tarjeta('train-front','Trenes y tiempo',`<b>${num(tarde.length)}</b><p>${tarde.length?(tarde.length===1?'tren retrasado':'trenes retrasados')+' por el tiempo en toda la red':'retrasos por el tiempo hoy'}</p>`)}
        ${tarjeta('cloud-rain','Lluvia y nieve',`<b>${hoy.rain||hoy.snow?Math.round(hoy.intensity*12*10)/10+' mm':'0 mm'}</b><p>${lluvia.length?'Ahora también en '+esc(lluvia.filter(l=>l!==c).slice(0,2).map(l=>l.nombre).join(' y ')||c.nombre):'No llueve en ninguna ciudad de la red'}</p>`)}
        ${tarjeta('gauge','Temperaturas',`<b>${frio[0][1]}° a ${frio.at(-1)[1]}°</b><p>De ${esc(frio[0][0].nombre)} a ${esc(frio.at(-1)[0].nombre)}</p>`)}
        ${tarjeta('eye','Visibilidad',`<b>${hoy.fog>.45?'Baja':hoy.rain||hoy.snow?'Media':'Buena'}</b><p>${hoy.fog>.45?'Niebla en la vía':hoy.noche?'Noche cerrada, señales encendidas':'Las señales se ven de lejos'}</p>`)}</div></main></div>`;
}

/* Mapas */
const CAPAS=[['atlas','Relieve'],['aerial','Satélite'],['schematic','Esquema'],['altitude','Curvas'],['people','Población'],['access','Cobertura'],['gauge','Ancho'],['power','Tensión'],['vmax','Velocidad']];
// Un color por línea, para que no haya dos iguales en el mapa.
const TINTAS=['#c0392b','#1f6fb5','#2f8f4e','#8e44ad','#d9822b','#0f8b8d','#b83280','#6b5b2e','#4053c9','#7a9a1c','#a0522d','#555f6b'];
const tinta=i=>TINTAS[i%TINTAS.length];
let redVista={};
function dibujoRed(g){
  if(redVista.sim===g.sim&&redVista.rev===g.sim.revision)return redVista;
  const svg=mapita([[[-3.7,40]]],{prop:RELIEVE,min:5000}),[x0,y0,an]=svg.match(/viewBox="(\S+) (\S+) (\S+)/).slice(1).map(Number),paso=an/1024;
  const lineas=g.sim.ops.list.map((l,i)=>{if(!l.plan?.ok)return null;let d='';const caja=[1e9,1e9,-1e9,-1e9];for(const r of planGeometry(l.plan)){let ux=1e9,uy=1e9;r.forEach((p,k)=>{const [x,y]=project(p);if(k&&k<r.length-1&&Math.hypot(x-ux,y-uy)<paso*2)return;d+=(k?'L':'M')+x.toFixed(1)+' '+y.toFixed(1);ux=x;uy=y;caja[0]=Math.min(caja[0],x);caja[1]=Math.min(caja[1],y);caja[2]=Math.max(caja[2],x);caja[3]=Math.max(caja[3],y)})}return {id:l.id,d,c:tinta(i),caja}}).filter(Boolean);
  const paradas=new Map();for(const l of g.sim.ops.list){const p=l.plan?.ok?l.plan.stops:[];for(const q of [p[0],p.at(-1)]){const n=q&&g.cat.node(q.id,g.s);if(n)paradas.set(n.city||n.id,{p:project([n.lon,n.lat]),sur:n.lat,este:n.lon,n:ciudad(g,n.id),id:n.id})}}
  return redVista={sim:g.sim,rev:g.sim.revision,svg,x0,y0,an,al:an/RELIEVE,paso,lineas,paradas:[...paradas.values()]};
}
function enMarcha(g){
  const t=g.time??g.s.minute,r=[];
  for(const e of g.sim.today){const k=t-e.start-e.delay;if(k<0||k>e.service.plan.minutes)continue;const p=followPlan(e.service.plan,k,e.back);if(p)r.push({id:e.id,linea:e.service.id,p:project(p.point),tarde:e.delay>5});if(r.length>=140)break}
  return r;
}
function mapas(g,v,t){
  const m=dibujoRed(g),z=+v.z||1,sel=g.sim.ops.list.findIndex(l=>l.id===v.linea),l=g.sim.ops.list[sel],trenes=enMarcha(g),e=m.paso/Math.max(1,z*.8),busca=(v.busca||'').toLowerCase(),filas=g.sim.ops.list.map((q,i)=>({q,i})).filter(({q})=>!busca||q.name.toLowerCase().includes(busca));
  const pc=(x,y)=>`left:${((x-m.x0)/m.an*100).toFixed(2)}%;top:${((y-m.y0)/m.al*100).toFixed(2)}%`;
  const orden=m.lineas.slice().sort((a,b)=>(a.id===v.linea)-(b.id===v.linea));
  const trazos=orden.map(q=>`<path d="${q.d}" fill="none" stroke="#fff" stroke-width="${(e*6.5).toFixed(1)}" stroke-linejoin="round" stroke-linecap="round"${l&&q.id!==l.id?' opacity=".25"':''}/><path d="${q.d}" fill="none" stroke="${q.c}" stroke-width="${(e*4).toFixed(1)}" stroke-linejoin="round" stroke-linecap="round"${l&&q.id!==l.id?' opacity=".3"':''}/>`).join('');
  return `<div class="tab-ma"><div class="ma-plano" data-sitio="plano"><div style="width:${z*100}%">${m.svg.replace('</svg>',()=>trazos+'</svg>')}
      ${m.paradas.map(p=>`<button type="button" class="ma-ciudad${p.este>1?' izq':''}${p.sur<37.5?' sube':''}" style="${pc(...p.p)}" data-do="place" data-id="${esc(p.id)}"><i></i><b>${esc(p.n)}</b></button>`).join('')}
      ${trenes.filter(q=>!l||q.linea===l.id).map(q=>`<button type="button" class="ma-tren${q.tarde?' tarde':''}" data-key="${esc(q.id)}" style="${pc(...q.p)}" data-do="trip" data-id="${esc(q.id)}" aria-label="Tren en marcha${q.tarde?', con retraso':''}">${icon('train-front',15)}</button>`).join('')}</div></div>
    <aside><label class="ma-busca">${icon('search',20)}<input type="search" id="ma-busca" data-busca value="${esc(v.busca||'')}" placeholder="Buscar una línea" aria-label="Buscar una línea"></label>
      ${l?`<div class="ma-ficha">${ve('linea=',icon('x',20),'ma-x','aria-label="Cerrar"')}<h3>${esc(l.name)}</h3><p>${num(trenes.filter(q=>q.linea===l.id).length)} trenes en marcha, ${num(g.sim.today.filter(q=>q.service.id===l.id).length)} hoy</p><button type="button" class="ma-abre" data-do="line" data-id="${esc(l.id)}">Abrir la línea</button></div>`
        :`<h3>Tus líneas</h3><ol data-sitio="lineas">${filas.map(({q,i})=>`<li data-key="${esc(q.id)}">${ve('linea='+q.id,`<i style="background:${tinta(i)}">${icon('train-front',18)}</i><span><b>${esc(q.name)}</b><small>${num(trenes.filter(x=>x.linea===q.id).length)} en marcha</small></span>`)}</li>`).join('')||'<li class="nada">No hay líneas</li>'}</ol>`}</aside>
    <div class="ma-botones">${ve('capas='+(v.capas?'':'1'),icon('layers',24),'',`aria-label="Elegir mapa" aria-pressed="${!!v.capas}"`)}${ve('z='+Math.min(3.2,z*1.5).toFixed(2),icon('plus',24),'','aria-label="Acercar"')}${ve('z='+Math.max(1,z/1.5).toFixed(2),icon('minus',24),'','aria-label="Alejar"')}</div>
    ${v.capas?`<div class="ma-capas"><header><h3>Mapa del juego</h3>${ve('capas=',icon('x',20),'ma-x','aria-label="Cerrar"')}</header><div>${CAPAS.map(([k,n])=>`<button type="button" data-do="tab-capa" data-id="${k}" aria-pressed="${g.atlas?.style?.layer===k}"><img src="${media('capas/'+k+'.webp')}" alt=""><b>${n}</b></button>`).join('')}</div></div>`:''}</div>`;
}

/* Fotos */
const fuente=html=>html.match(/src="([^"]+)"/)?.[1]?.replace(/&amp;/g,'&')||'';
function carrete(g,cual){
  const s=g.s,r=[],ya=new Set(),inicio=s.press.at(-1)?.date||s.date,pon=(u,t,d,a)=>{if(u&&!ya.has(u)){ya.add(u);r.push({u,t,d,a})}};
  if(cual==='todas'||cual==='prensa')for(const a of s.press)pon(fuente(photo(g,a,'',true)),a.caption||a.title,a.date);
  if(cual==='todas'||cual==='estaciones'){
    const ids=new Set();for(const l of g.sim.ops.list)for(const p of l.plan?.ok?l.plan.stops:[])ids.add(p.id);
    for(const id of ids){const n=g.cat.node(id,s);if(n?.plan)pon(fuente(fotoEstacion(n.plan.id)),g.cat.name(id,s),inicio)}
  }
  if(cual==='todas'||cual==='trenes')for(const m of Object.values(STOCK))if(s.fleet[m.id]?.qty)pon(g.photos.url('train-photos/'+m.photo,s.date),m.name,inicio);
  if(cual==='todas'||cual==='red')for(const [u,t] of [[poster(s.date,'sierra'),'AVE en el viaducto'],[poster(s.date,'anden'),'AVE en el andén'],[media('portada/chamartin.webp'),'Madrid Chamartín'],[media('portada/franca-vestibulo.webp'),'Barcelona Estació de França'],[media('portada/delicias.webp'),'Zaragoza Delicias'],[media('portada/nord.webp'),'València Nord'],[media('portada/abando.webp'),'Bilbao Abando'],[media('portada/sorolla-vestibulo.webp'),'València Joaquín Sorolla'],[g.photos.url('rescate/mega-mediterraneo',s.date),'Corredor mediterráneo'],[g.photos.url('rescate/territorio-extremadura',s.date),'Entre encinas, en Extremadura'],[g.photos.url('rescate/etapa-s5',s.date),'Viaducto en el norte'],[g.photos.url('rescate/mega-taller',s.date),'En el taller']])pon(u,t,inicio);
  return r.sort((a,b)=>b.d.localeCompare(a.d));
}
const ALBUMES=[['todas','Biblioteca','image'],['red','Paisajes','mountain'],['trenes','Trenes','train-front'],['estaciones','Estaciones','building-2'],['prensa','El Raíl','newspaper']];
function fotos(g,v,t){
  const album=v.album||'todas',l=carrete(g,album);
  if(v.foto&&l.length){
    const i=Math.max(0,Math.min(+v.foto-1,l.length-1)),f=l[i],puesto=(g.pref.fondoTableta||poster(g.s.date,'anden'))===f.u,tira=l.slice(Math.max(0,i-9),i+10),en=Math.max(0,i-9);
    return `<div class="tab-fo visor"><header>${ve('foto=',icon('chevron-left',26)+'<span>'+ALBUMES.find(a=>a[0]===album)[1]+'</span>','fo-atras')}<p><b>${esc(f.t)}</b><small>${esc(date(f.d,'long'))}</small></p><button type="button" data-do="tab-papel" data-id="${esc(f.u)}" aria-pressed="${puesto}">${puesto?'Es tu fondo':'Poner de fondo'}</button></header>
      <figure><img src="${esc(f.u)}" alt="${esc(f.t)}"></figure>${i?ve('foto='+i,icon('chevron-left',34),'ant','aria-label="Foto anterior"'):''}${i<l.length-1?ve('foto='+(i+2),icon('chevron-right',34),'sig','aria-label="Foto siguiente"'):''}
      <nav aria-label="Más fotos">${tira.map((q,k)=>ve('foto='+(en+k+1),`<img src="${esc(q.u)}" alt="">`,'',`data-key="${esc(q.u)}" aria-pressed="${en+k===i}" aria-label="${esc(q.t)}"`)).join('')}</nav></div>`;
  }
  const grupos=new Map();l.forEach((f,i)=>{const k=f.d.slice(0,7);(grupos.get(k)||grupos.set(k,[]).get(k)).push({f,i})});
  return `<div class="tab-fo"><nav class="fo-lado"><h2>Fotos</h2>${ALBUMES.map(([k,n,i])=>ve('album='+k,icon(i==='image'?'grid-2x2':i,22)+`<span>${n}</span>`,'',`aria-pressed="${k===album}"`)).join('')}</nav>
    <main data-sitio="${album}">${[...grupos].map(([m,q])=>`<section data-key="${m}"><h3>${esc(initial(date(m+'-01','month')))}<small>${q.length} ${q.length===1?'foto':'fotos'}</small></h3><div>${q.map(({f,i})=>ve('foto='+(i+1),`<img src="${esc(f.u)}" alt="" loading="lazy" decoding="async">`,'',`data-key="${esc(f.u)}" aria-label="${esc(f.t)}"`)).join('')}</div></section>`).join('')||`<div class="tab-nada">${icon('camera',54)}<b>${album==='trenes'?'Aún no tienes trenes':'Aún no hay fotos aquí'}</b></div>`}</main></div>`;
}

export const vistas={
  tiempo:{pinta:tiempo,viva:5000},
  mapas:{pinta:mapas,viva:900,atras:v=>{for(const k of ['capas','linea'])if(v[k]){v[k]='';return true}return false}},
  fotos:{pinta:fotos,atras:v=>{if(!v.foto)return false;v.foto='';return true}}
};
