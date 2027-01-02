// Aplicaciones propias de la tableta: Tiempo, Mapas, Fotos y Recortes. Cada una devuelve su HTML
// a partir del juego y de `v`, lo que se ha tocado dentro.
import {localWeather} from './tiempo.js';
import {cause} from './regulacion.js';
import {addDays,cityName} from './catalogo.js';
import {project} from './geo.js';
import {planGeometry} from './red.js';
import {mapita,fotoEstacion} from './ventanas.js';
import {STOCK,poster} from './material.js';
import {photo} from './prensa.js';
import {esc,icon,date,initial,num,color,clock} from './ui.js';

const media=n=>new URL('media/'+n,import.meta.url).href;
const ve=(id,dentro,cls='',mas='')=>`<button type="button" data-do="tab-ve" data-id="${esc(id)}" class="${cls}" ${mas}>${dentro}</button>`;
const pestanas=(k,lista,hoy)=>`<nav class="tab-fichas">${lista.map(([id,t])=>ve(k+'='+id,esc(t),'',`aria-pressed="${id===hoy}"`)).join('')}</nav>`;
const hojas=(n,total)=>total<2?'':`<nav class="tab-hojas">${ve('hoja='+(n+total-1)%total,icon('chevron-left',24),'','aria-label="Página anterior"')}<span>${n+1} / ${total}</span>${ve('hoja='+(n+1)%total,icon('chevron-right',24),'','aria-label="Página siguiente"')}</nav>`;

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
function tiempo(g,v){
  const s=g.s,c=CIUDADES[+v.ciudad||0],w=(l,m,d=s.date)=>tiempoEn(g,l,d,m),hoy=w(c,s.minute);
  const t0=Math.ceil(s.minute/180)*180,horas=Array.from({length:6},(_,i)=>{const t=t0+i*180;return {t:t%1440,...w(c,t%1440,addDays(s.date,Math.floor(t/1440)))}});
  const dias=Array.from({length:6},(_,i)=>{const d=addDays(s.date,i+1);return {d,min:w(c,360,d).temperature,max:w(c,930,d).temperature,w:w(c,840,d)}});
  const tarde=new Map();for(const t of g.sim.today){if(t.delay<=5)continue;const k=cause(s,t),q=tarde.get(k)||{n:0,max:0};q.n++;q.max=Math.max(q.max,t.delay);tarde.set(k,q)}
  const causas=[...tarde].sort((a,b)=>b[1].n-a[1].n).slice(0,4),tope=causas[0]?.[1].n||1;
  const svg=mapita([[[-3.7,40]]],{prop:RELIEVE,min:5000}),[x,y,an]=svg.match(/viewBox="(\S+) (\S+) (\S+)/).slice(1).map(Number),al=an/RELIEVE;
  const marcas=CIUDADES.map((l,i)=>{const [a,b]=project([l.lon,l.lat]),q=w(l,s.minute);return ve('ciudad='+i,`${cielo(q,30)}<b>${q.temperature}°</b>`,'tab-marca',`style="left:${((a-x)/an*100+(l.nombre==='Sevilla'?-3:l.nombre==='Málaga'?5:0)).toFixed(1)}%;top:${Math.max(6.5,Math.min(93.5,(b-y)/al*100)).toFixed(1)}%" aria-pressed="${l===c}" aria-label="${esc(l.nombre+', '+q.temperature+' grados, '+q.kind)}" title="${esc(l.nombre)}"`)}).join('');
  return `<div class="tab-tiempo"><div class="tab-tizq"><div class="tab-tmapa">${svg}${marcas}</div>
      <div class="tab-causas"><h3>Retrasos de hoy</h3>${causas.map(([k,q])=>`<p title="Hasta ${num(q.max)} minutos"><span>${esc(k)}</span><i style="--n:${(q.n/tope).toFixed(3)}"></i><b>${num(q.n)}</b></p>`).join('')||'<p><span>Ninguno. Todo sale a su hora.</span></p>'}</div></div>
    <section><header>${cielo(hoy,84)}<p><b>${hoy.temperature}°</b><span>${esc(c.nombre)}<small>${esc(hoy.kind)}</small></span></p></header>
      <ol class="tab-horas">${horas.map(h=>`<li><small>${clock(h.t)}</small>${cielo(h,38)}<b>${h.temperature}°</b></li>`).join('')}</ol>
      <ol class="tab-dias">${dias.map(d=>`<li><b>${esc(initial(date(d.d,'week')))}</b>${cielo(d.w,32)}<small>${Math.min(d.min,d.max)}°</small><i></i><span>${Math.max(d.min,d.max)}°</span></li>`).join('')}</ol></section></div>`;
}

/* Mapas */
const CAPAS=[['atlas','Relieve'],['aerial','Satélite'],['schematic','Esquema'],['altitude','Curvas'],['people','Población'],['access','Cobertura'],['gauge','Ancho'],['power','Tensión'],['vmax','Velocidad']];
let redVista={};
function dibujoRed(g){
  if(redVista.sim===g.sim&&redVista.rev===g.sim.revision)return redVista.svg;
  const svg=mapita([[[-3.7,40]]],{prop:RELIEVE,min:5000}),an=+svg.match(/viewBox="\S+ \S+ (\S+)/)[1],pasos=an/900;
  const lineas=g.sim.ops.list.filter(l=>l.plan?.ok).map(l=>{let d='';for(const r of planGeometry(l.plan)){let ux=1e9,uy=1e9;r.forEach((p,i)=>{const [x,y]=project(p);if(i&&i<r.length-1&&Math.hypot(x-ux,y-uy)<pasos*2)return;d+=(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1);ux=x;uy=y})}return {d,c:color(l.color)}});
  const paradas=new Map();for(const l of g.sim.ops.list){const p=l.plan?.ok?l.plan.stops:[];for(const q of [p[0],p.at(-1)]){const n=q&&g.cat.node(q.id,g.s);if(n)paradas.set(n.city||n.id,{p:[n.lon,n.lat],n:n.city&&cityName(n.city)!==n.city?cityName(n.city):g.cat.name(n.id,g.s)})}}
  const dentro=lineas.map(l=>`<path d="${l.d}" fill="none" stroke="#fff" stroke-width="${pasos*6}" stroke-linejoin="round"/>`).join('')+lineas.map(l=>`<path d="${l.d}" fill="none" stroke="${l.c}" stroke-width="${pasos*3.400}" stroke-linejoin="round"/>`).join('')
    +[...paradas.values()].map(({p,n})=>{const [x,y]=project(p),dcha=p[0]>1;return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${pasos*4.500}" fill="#fff" stroke="#35062c" stroke-width="${pasos*2.200}"/><text x="${(x+pasos*(dcha?-11:11)).toFixed(1)}" y="${(y+pasos*(p[1]>43?22:6)).toFixed(1)}" text-anchor="${dcha?'end':'start'}" font-size="${(pasos*19).toFixed(1)}" stroke-width="${(pasos*4.500).toFixed(1)}">${esc(n)}</text>`}).join('');
  redVista={sim:g.sim,rev:g.sim.revision,svg:svg.replace('</svg>',()=>dentro+'</svg>')};return redVista.svg;
}
function mapas(g,v,t){
  const puesta=g.atlas?.style?.layer,l=g.sim.ops.list,por=t.lw<600?3:8,total=Math.max(1,Math.ceil(l.length/por)),h=Math.min(+v.hoja||0,total-1);
  return `<div class="tab-mapas"><div class="tab-plano">${dibujoRed(g)}</div>
    ${l.length?`<aside><h3>Tus líneas</h3>${l.slice(h*por,h*por+por).map(q=>`<button type="button" data-do="line" data-id="${esc(q.id)}"><i style="background:${color(q.color)}"></i><b>${esc(q.name)}</b></button>`).join('')}${hojas(h,total)}</aside>`:''}
    <nav class="tab-capas" aria-label="Capas del mapa">${CAPAS.map(([k,n])=>`<button type="button" data-do="tab-capa" data-id="${k}" aria-pressed="${puesta===k}"><img src="${media('capas/'+k+'.webp')}" alt=""><b>${n}</b></button>`).join('')}</nav></div>`;
}

/* Fotos */
const fuente=html=>html.match(/src="([^"]+)"/)?.[1]?.replace(/&amp;/g,'&')||'';
function carrete(g,cual){
  const s=g.s,r=[];
  if(cual==='trenes')for(const m of Object.values(STOCK)){if(s.fleet[m.id]?.qty)r.push({u:g.photos.url('train-photos/'+m.photo,s.date),t:m.name})}
  if(cual==='estaciones'){
    const ids=new Set();for(const l of g.sim.ops.list)for(const p of l.plan?.ok?l.plan.stops:[])ids.add(p.id);
    for(const id of ids){const n=g.cat.node(id,s),u=n?.plan&&fuente(fotoEstacion(n.plan.id));if(u)r.push({u,t:g.cat.name(id,s)})}
  }
  if(cual==='red'){
    for(const [u,t] of [[poster(s.date,'sierra'),'AVE en el viaducto'],[poster(s.date,'anden'),'AVE en el andén'],[media('portada/chamartin.webp'),'Madrid Chamartín'],[media('portada/franca-vestibulo.webp'),'Barcelona Estació de França'],[media('portada/delicias.webp'),'Zaragoza Delicias'],[media('portada/nord.webp'),'València Nord'],[media('portada/abando.webp'),'Bilbao Abando'],[media('portada/sorolla-vestibulo.webp'),'València Joaquín Sorolla'],[g.photos.url('rescate/mega-mediterraneo',s.date),'Corredor mediterráneo'],[g.photos.url('rescate/territorio-extremadura',s.date),'Entre encinas, en Extremadura'],[g.photos.url('rescate/etapa-s5',s.date),'Viaducto en el norte'],[g.photos.url('rescate/mega-taller',s.date),'En el taller']])r.push({u,t});
    const ya=new Set(r.map(x=>x.u));for(const a of s.press){const u=fuente(photo(g,a));if(u&&!ya.has(u)){ya.add(u);r.push({u,t:a.caption||a.title})}}
  }
  return r;
}
function fotos(g,v,t){
  const album=v.album||'red',l=carrete(g,album),por=t.lw<600?8:t.lw>t.lh?12:15,total=Math.max(1,Math.ceil(l.length/por)),h=Math.min(+v.hoja||0,total-1);
  if(v.foto){
    const i=Math.min(+v.foto-1,l.length-1),f=l[i],puesto=(g.pref.fondoTableta||poster(g.s.date,'anden'))===f.u;
    return `<div class="tab-foto"><header>${ve('foto=',icon('arrow-left',24),'','aria-label="Volver al álbum"')}<b>${esc(f.t)}</b><button type="button" data-do="tab-papel" data-id="${esc(f.u)}" aria-pressed="${puesto}">${puesto?'Es tu fondo':'Poner de fondo'}</button></header>
      <figure><img src="${esc(f.u)}" alt="${esc(f.t)}"></figure>${ve('foto='+((i+l.length-1)%l.length+1),icon('chevron-left',34),'ant','aria-label="Foto anterior"')}${ve('foto='+((i+1)%l.length+1),icon('chevron-right',34),'sig','aria-label="Foto siguiente"')}</div>`;
  }
  return `<div class="tab-fotos"><header><h2>Fotos</h2>${pestanas('hoja=0&album',[['red','La red'],['trenes','Trenes'],['estaciones','Estaciones']],album)}${hojas(h,total)}</header>
    ${l.length?`<div class="tab-carrete">${l.slice(h*por,h*por+por).map((f,i)=>ve('foto='+(h*por+i+1),`<img src="${esc(f.u)}" alt="" loading="lazy" decoding="async">${album==='red'?'':`<b>${esc(f.t)}</b>`}`,'',`aria-label="${esc(f.t)}" data-key="${esc(f.u)}"`)).join('')}</div>`:`<div class="tab-nada">${icon('camera',54)}<b>${album==='trenes'?'Aún no tienes trenes':'Aún no paras en ninguna estación con foto'}</b></div>`}</div>`;
}

/* Recortes: lo que la prensa ha dicho de la compañía */
function recortes(g,v,t){
  const l=g.s.press.filter(a=>a.kind!=='forecast'),por=t.lw<600?3:t.lw>t.lh?6:8,total=Math.max(1,Math.ceil(l.length/por)),h=Math.min(+v.hoja||0,total-1);
  return `<div class="tab-recortes"><header><h2>Recortes</h2>${hojas(h,total)}</header>${l.length?`<div data-n="${Math.min(por,l.length-h*por)}">${l.slice(h*por,h*por+por).map((a,i)=>`<button type="button" data-key="${esc(a.id)}" data-do="read" data-id="${esc(a.id)}">${photo(g,a)}<b>${esc(a.title)}</b><small>${date(a.date)}</small></button>`).join('')}</div>`:`<div class="tab-nada">${icon('newspaper',54)}<b>Aún no has salido en el periódico</b></div>`}</div>`;
}

export const vistas={
  tiempo:{pinta:tiempo,viva:true},
  mapas:{pinta:mapas},
  fotos:{pinta:fotos,atras:v=>{if(!v.foto)return false;v.foto='';return true}},
  recortes:{pinta:recortes}
};
