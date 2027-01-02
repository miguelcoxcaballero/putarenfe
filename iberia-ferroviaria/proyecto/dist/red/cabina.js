import {legend} from './demografia.js';
import {MARCA,setEra} from './material.js';
import {obj,marcoDe,cabeceras} from './piezas.js';
import {hora} from './pantalla.js';
import {gestos,teclado,terminos} from './cabina-ayuda.js';
import {SPEEDS} from './campanas.js';
import {$,$$,ib,icon,esc,num,date,clock,money,initial,setText,web,VERSION} from './ui.js';
import {RAD,file} from './geo.js';
import {addDays,daysBetween} from './catalogo.js';
import {nextMonth} from './partida.js';

export const dock=[
  ['lines','Líneas','route','lines line editor train cargo dispatch incident-train schedules journey connections combination'],
  ['build','Construir','train-track','build projects project infra'],
  ['stations','Estaciones','landmark','stations place management slots rivals'],
  ['fleet','Trenes','train-front','fleet model'],
  ['finances','Finanzas','chart-column','finances'],
  ['goals','Retos','trophy','goals guide boardroom campaign direction commissions assignment policies measure territory request-line platform annual achievements town']
];
// Fichas hermanas: se cambia de una a otra desde la cabecera del panel.
const groups=[
  [['lines','Líneas'],['schedules','Horarios'],['dispatch','Control']],
  [['stations','Estaciones'],['slots','Andenes'],['rivals','Competencia']],
  [['build','Vía nueva'],['projects','Obras']]
];
export function groupTabs(kind){
  const list=groups.find(l=>l.some(([k])=>k===kind));
  return list?`<nav class="group-tabs">${list.map(([k,label])=>`<button data-do="${k}" aria-pressed="${k===kind}">${label}</button>`).join('')}</nav>`:'';
}
// Páginas dentro de una ventana: se cambia de hoja sin volver a pintar y se recuerda la última.
const hojas={};
export const hoja=(grupo,n=0)=>hojas[grupo]??n;
export const fichas=(grupo,lista,n=hoja(grupo))=>`<div class="fichero" role="group">${lista.map((t,i)=>`<button type="button" data-ira="${grupo}:${i}" aria-pressed="${i===n}">${t}</button>`).join('')}</div>`;
export const pasa=(grupo,total,n=hoja(grupo))=>total<2?'':`<div class="cab-pasa" data-pasa="${grupo}" data-total="${total}"><button type="button" data-hoja="-1" aria-label="Anterior">${icon('chevron-left',22)}</button><output>${n+1} de ${total}</output><button type="button" data-hoja="1" aria-label="Siguiente">${icon('chevron-right',22)}</button></div>`;
function pinta(grupo){
  const n=hojas[grupo];
  for(const m of $$(`[data-paginas="${grupo}"]`))[...m.children].forEach((h,i)=>{h.hidden=i!==n});
  for(const m of $$(`[data-pasa="${grupo}"]`))$('output',m).textContent=n+1+' de '+m.dataset.total;
  for(const m of $$(`[data-ira^="${grupo}:"]`))m.setAttribute('aria-pressed',String(m.dataset.ira===grupo+':'+n));
}
if(globalThis.document){
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('[data-hoja],[data-ira],[data-dia],[data-mes]');if(!b)return;
    if(b.dataset.dia)return elige(b.dataset.dia);
    if(b.dataset.mes){const [a,m]=cal.mes.split('-').map(Number),x=new Date(Date.UTC(a,m-1+ +b.dataset.mes,1));cal.mes=x.toISOString().slice(0,7);return repasa()}
    if(b.dataset.ira){const [g,n]=b.dataset.ira.split(':');hojas[g]=+n;return pinta(g)}
    const c=b.closest('[data-pasa]'),g=c.dataset.pasa,total=+c.dataset.total,ahora=parseInt($('output',c).textContent)-1;
    hojas[g]=(ahora+ +b.dataset.hoja+total)%total;pinta(g);
  });
  // Las reglas son un control de rango invisible encima del dibujo: aquí se mueve la marca y la cifra.
  document.addEventListener('input',e=>{
    const t=e.target,caja=t.type==='range'&&t.closest('[data-regla]');
    if(caja){const v=(t.value-t.min)/(t.max-t.min);caja.style.setProperty('--v',v.toFixed(4));$('output',caja).textContent=Math.round(v*100)}
    if(t.id==='jump-to'&&t.value)elige(t.value,true);
  });
}
export function dashboard(g){
  return `<section class="atlas" id="atlas"></section>
    <div class="cockpit">
      <button id="map-legend" class="chrome" data-do="layers" hidden></button>
      <div class="left-top">
        ${ib('menu','Menú de partida (Esc)','menu')}
        <button data-do="home" class="home-button" title="Volver a la vista nacional"><img src="${MARCA}" alt="ten fe"></button>
      </div>
      <div class="right-top latest">
        ${ib('lookup','Buscar ciudad o estación (F)','search','','atlas-search')}
        ${ib('paper','Periódico EL RAÍL','newspaper','','paper-btn')}
        ${ib('sound','Activar o silenciar','volume-x','','sound-trigger')}
      </div>
      <div class="coach-zone" id="coach"></div>
      <div class="side-tools">
        <div class="side-group">
          ${ib('home','Ver todo el mapa (Inicio)','locate','','extra')}
          <button data-do="tilt" class="ib toggle-tilt extra" title="Inclinar el mapa (T)">3D</button>
          ${ib('areas','Península e islas','globe-2','','extra')}
        </div>
        <div class="side-group">
          <button type="button" data-do="north" class="ib north" title="Orientar al norte (N)" aria-label="Orientar al norte (N)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 16 12H8z" fill="#f0603c"/><path d="M12 22 8 12h8z" fill="currentColor"/></svg></button>
          ${ib('layers','Capas del mapa (M)','layers')}
          ${ib('zoom','Acercar (+)','plus','1.65')}${ib('zoom','Alejar (-)','minus','.606')}
        </div>
      </div>
      <div id="map-detail" hidden></div>
      <div id="follow-info" hidden></div>
      <div class="dashboard-bottom">
        <div class="transport">
          <i class="hueco-tableta" aria-hidden="true"></i>
          <div class="cab-marcha" role="group" aria-label="Velocidad">${ib('pause','Pausa o continuar (Espacio)','pause','','pause-btn')}${SPEEDS.slice(1).map((v,i)=>`<button type="button" data-do="speed" data-id="${i+1}" title="${esc(v.description)}">${esc(v.label)}</button>`).join('')}
            <button type="button" id="speed-cycle" data-do="speeds" title="Velocidad">1×</button></div>
        </div>
        <nav class="dock" aria-label="Gestión ferroviaria">
          ${dock.map(([key,label])=>`<button data-do="${key}" title="${label}" class="dock-btn">${obj(key==='build'?'via':marcoDe(key).objeto,26)}<span>${label}</span></button>`).join('')}
        </nav>
        <div class="readings">
          <button data-do="finances" class="readout"><b id="balance"></b><small>Caja</small></button>
          <button data-do="lines" class="readout"><b id="riders"></b><small>Viajeros hoy</small></button>
          <button data-do="dispatch" class="readout"><b id="ontime"></b><small>Puntualidad</small></button>
        </div>
        <div class="more-map"><div class="scale-bar"><span id="scale-value"></span><i></i></div></div>
      </div>
    </div>
    <aside id="sheet" class="sheet" hidden aria-label="Gestión de la red"></aside>
    <div id="floater" hidden></div>`;
}
const el=id=>document.getElementById(id);
export function widgets(g,force=false){
  const {s,sim}=g;
  if(!s||!sim||!el('balance'))return;
  const speed=g.speed,paused=!speed,prev=g.lastShown||{};
  if(force||prev.date!==s.date){
    const brand=MARCA,img=$('.home-button img');
    if(img.src!==brand)img.src=brand;
    setEra(s.date);
    // La flecha de la caja compara con lo que había al empezar el día anterior.
    Object.assign(prev,{date:s.date,cajaAntes:prev.cajaHoy??s.cash,cajaHoy:s.cash});
  }
  setText(el('balance'),s.unlimited?'Sin límite':money(s.cash,s.cash<1e3?1:0));
  el('balance').classList.toggle('low',!s.unlimited&&s.cash<50);
  const salto=s.unlimited?0:s.cash-(prev.cajaAntes??s.cash);el('balance').dataset.va=salto>.05?'sube':salto<-.05?'baja':'';
  setText(el('riders'),num(s.daily?.riders??(s.all.riders-(g.dayStart||0))));
  const current=s.month.trips?100*(1-s.month.delayed/s.month.trips):s.punctuality;
  setText(el('ontime'),num(current)+' %');
  const marker=el('ontime').closest('button');
  marker.title='Puntualidad del mes, abrir el centro de control';el('ontime').classList.toggle('low',current<80);
  marker.classList.toggle('traffic-issues',g.sim.today.some(t=>!t.reply&&t.delay>=20&&t.start>=s.minute&&t.start-s.minute<=90));
  if(force||speed!==prev.speed){
    const toggle=$('.pause-btn');
    toggle.innerHTML=icon(paused?'play':'pause',22);
    for(const b of $$('.cab-marcha [data-do=speed]'))b.setAttribute('aria-pressed',String(+b.dataset.id===speed));
    toggle.setAttribute('aria-pressed',String(paused));
    toggle.setAttribute('aria-label',paused?'Continuar, espacio':'Pausa, espacio');
    setText(el('speed-cycle'),paused?'Pausa':SPEEDS[speed].label);
    $('.transport').classList.toggle('paused',paused);
    prev.speed=speed;
  }
  if(force||prev.sound!==g.pref.sound){
    for(const n of $$('.sound-trigger'))n.innerHTML=icon(g.pref.sound?'volume-2':'volume-x',20);
    prev.sound=g.pref.sound;
  }
  const unseen=s.press.filter(q=>!q.read).length;
  if(force||unseen!==prev.unseen){
    const button=$('.paper-btn');button.dataset.count=unseen>9?'9+':unseen||'';
    button.title='EL RAÍL, '+(unseen?unseen+' sin leer':'Portada');
    prev.unseen=unseen;
  }
  if(force||prev.pending!==sim.purpose.pendiente){
    const button=$('.dock-btn[data-do="goals"]');
    prev.pending=sim.purpose.pendiente;
    button.dataset.pending=prev.pending||'';
    button.title='Retos y carrera, '+(prev.pending?prev.pending+(prev.pending===1?' asunto pendiente':' asuntos pendientes'):'Todo al día');
  }
  if(force||prev.goal!==sim.coaching?.id||prev.help!==s.coach){
    const q=sim.coaching;prev.goal=q?.id;prev.help=s.coach;
    el('coach').innerHTML=s.coach&&q?`<div class="suggestion"><button data-do="hacer" data-id="${q.id}" title="${esc(q.text)}"><b>${esc(q.title)}</b><small>+${num(q.award)} M€</small></button>${ib('hide-coach','Ocultar consejo','x','','small')}</div>`:'';
  }
  g.lastShown=prev;
}
export function navActive(g){
  const key=g.page?.kind;
  $$('.dock-btn').forEach((el,i)=>{
    const active=dock[i][3].split(' ').includes(key);
    el.classList.toggle('current',active);el.setAttribute('aria-pressed',String(active));
  });
  const root=el('root');root.classList.toggle('with-panel',!!key);
  root.classList.toggle('folded',!!g.folded&&!!key);
  $('.atlas-search')?.classList.toggle('current',key==='lookup');
}
export function viewport(g,cam){
  const north=$('.north svg'),ruler=$('.scale-bar');
  if(!north||!ruler)return;
  const heading='rotate('+(-cam.bearing/RAD).toFixed(2)+'deg)';
  if(north.style.transform!==heading)north.style.transform=heading;
  const km=cam.kmPerPixel*93,base=10**Math.floor(Math.log10(km));
  const size=base*(km/base<2?1:km/base<5?2:5),px=Math.round(size/cam.kmPerPixel);
  setText(el('scale-value'),size>=1?num(size)+' km':num(size*1000)+' m');
  if(ruler.style.width!==px+'px')ruler.style.width=px+'px';
  const k=el('map-legend'),layer=g.atlas?.style?.layer;
  if(k&&k.dataset.layer!==layer){
    k.innerHTML=legend(layer);
    k.dataset.layer=layer||'';k.hidden=!k.innerHTML;
  }
  const tilt=$('.toggle-tilt');
  setText(tilt,cam.pitch<.1?'3D':Math.round(cam.pitch/RAD)+'°');
  const title='Perspectiva '+Math.round(cam.pitch/RAD)+'°, cambiar con T';
  if(tilt.title!==title)tilt.title=title;
}

// Velocidades en grande, para el móvil.
export const speedsPanel=g=>`<section class="speed-menu" role="group" aria-label="Velocidad">${SPEEDS.map((v,i)=>`<button type="button" data-do="speed" data-id="${i}" aria-pressed="${i===g.speed}" title="${esc(v.description)}">${i?esc(v.label):icon('pause',22)}</button>`).join('')}</section>`;

// Calendario mensual con los hitos de la red. Se toca un día y se avanza hasta él.
const cal={hoy:'',mes:'',meta:'',hitos:[]};
function elige(d,mes=true){
  if(d<=cal.hoy||daysBetween(cal.hoy,d)>3650)return;
  cal.meta=d;if(mes)cal.mes=d.slice(0,7);repasa();
}
function repasa(){const n=$('.cab-calendario');if(n)n.outerHTML=calendario()}
function calendario(){
  const {hoy,mes,meta,hitos}=cal,uno=mes+'-01',dias=daysBetween(hoy,meta),hueco=(new Date(uno+'T00:00Z').getUTCDay()+6)%7,inicio=addDays(uno,-hueco);
  const celdas=Array.from({length:42},(_,i)=>{
    const d=addDays(inicio,i),h=hitos.filter(x=>x.dia===d),fuera=d.slice(0,7)!==mes;
    return `<button type="button" data-dia="${d}"${d<=hoy?' disabled':''} class="${[fuera&&'cab-fuera',d===hoy&&'cab-hoy',h.length&&'cab-hito'].filter(Boolean).join(' ')}" aria-pressed="${d===meta}" aria-label="${esc(date(d,'long')+(h.length?', '+h.map(x=>x.nombre).join(', '):''))}"${h.length?` title="${esc(h.map(x=>x.nombre).join(', '))}"`:''}><b>${+d.slice(8)}</b>${h.slice(0,1).map(x=>`<span>${obj(x.o,18)}<em>${esc(x.nombre)}</em></span>`).join('')}</button>`}).join('');
  const salto=(d,t)=>`<button type="button" data-dia="${d}" aria-pressed="${d===meta}">${t}</button>`;
  return `<div class="cab-calendario"><div class="cab-mes"><div class="cab-mes-alto"><h3>${esc(initial(date(uno,'month')))}</h3><button type="button" data-mes="-1" aria-label="Mes anterior"${mes<=hoy.slice(0,7)?' disabled':''}>${icon('chevron-left',24)}</button><button type="button" data-mes="1" aria-label="Mes siguiente">${icon('chevron-right',24)}</button></div>
      <div class="cab-semana" aria-hidden="true">${[...'LMXJVSD'].map(x=>`<span>${x}</span>`).join('')}</div><div class="cab-dias">${celdas}</div></div>
    <div class="cab-avance"><div class="cab-meta"><b>${+meta.slice(8)}</b><span>${esc(initial(date(meta,'month')))}<small>${esc(initial(date(meta,'week')))}, ${dias===1?'mañana':'en '+num(dias)+' días'}</small></span></div>
      <div class="cab-segmento">${salto(addDays(hoy,1),'1 día')}${salto(addDays(hoy,7),'1 semana')}${salto(nextMonth(hoy),'1 mes')}${salto(addDays(hoy,365),'1 año')}</div>
      <input type="hidden" id="jump-to" value="${meta}"><button type="button" class="btn primary" data-do="jump">Avanzar</button>
      <div class="cab-hitos">${hitos.slice(0,5).map(h=>`<button type="button" ${h.accion?`data-do="${h.accion}"`:`data-dia="${h.dia}"`}>${obj(h.o,24)}<b>${esc(h.nombre)}</b><small>${esc(date(h.dia))}</small></button>`).join('')}</div></div></div>`;
}
export const calendarPanel=g=>{
  const {sim,s}=g,mail=sim.purpose.estado(),pending=[mail.dilema,...mail.encargos].filter(m=>m&&m.fase!=='curso');
  const plazo=pending.map(m=>m===mail.dilema||!m.hasta?nextMonth(m?.hasta||s.date):m.hasta).sort()[0];
  const hitos=sim.public.filter(p=>!p.done&&p.date>s.date).map(p=>({dia:p.date,nombre:p.name.replace(/\s+[–—]\s+/g,'-'),o:'via'}));
  if(pending.length)hitos.push({dia:plazo,nombre:pending.length===1?'Responder a una petición':'Responder a '+pending.length+' peticiones',o:'carta',accion:'commissions'});
  if(s.date<'2027-01-01')hitos.push({dia:'2027-01-01',nombre:'Nueva imagen de ten fe',o:'tren-av'});
  hitos.sort((a,b)=>a.dia.localeCompare(b.dia));
  const meta=addDays(s.date,1);Object.assign(cal,{hoy:s.date,meta,mes:meta.slice(0,7),hitos});
  return calendario();
};

// Pausa: la columna de la portada sobre el mapa, con la hora de la pantalla de estación.
cabeceras.set('game-menu',(c,t,{id,cerrar,g})=>`<div class="cab-pausa-alto"><h2 id="${id}"><span class="solo-voz">${esc(t)}. </span>${esc(g.s.name)}</h2>${cerrar}</div>`);
export function menuPanel(g){
  const {s}=g,op=(a,t,o)=>`<button type="button" class="opening-choice" data-do="${a}">${obj(o,28)}<span>${t}</span></button>`,dato=(o,v,t)=>`<div>${obj(o,24)}<dt class="solo-voz">${t}</dt><dd title="${t}">${v}</dd></div>`;
  return `<div class="cab-pausa-hora">${hora({minuto:s.minute,clave:'pausa'})}<span>${esc(initial(date(s.date,'paper')))}</span>
      <dl class="cab-pausa-datos">${dato('moneda',s.unlimited?'Sin límite':esc(money(s.cash)),'Caja')}${dato('desvio',num(s.services.length),'Líneas')}${dato('tren-av',num(Object.values(s.fleet).reduce((n,f)=>n+(f.qty||0),0)),'Trenes')}</dl></div>
    <nav class="opening-nav"><button type="button" class="opening-choice opening-play" data-do="close-modal">${obj('seguir',32)}<b>Seguir</b></button>${op('save','Guardar','guardar')}${op('saves','Partidas guardadas','archivador')}${op('settings','Ajustes','ajustes')}${op('music','Banda sonora','vinilo')}${op('help','Ayuda','ayuda')}${op('title','Salir al inicio','salir')}</nav>`;
}

// Ajustes: dos columnas de líneas, con reglas graduadas para los volúmenes.
const RAYAS=Array.from({length:51},(_,i)=>`<path d="M${i*4+1} ${i%5?8:2}V18"/>`).join('');
export const regla=(key,nombre,v,o='')=>`<div class="cab-regla" data-regla style="--v:${v}">${o?obj(o,24):''}<b>${nombre}</b><span><svg viewBox="0 0 202 20" preserveAspectRatio="none" aria-hidden="true">${RAYAS}</svg><svg class="cab-llena" viewBox="0 0 202 20" preserveAspectRatio="none" aria-hidden="true">${RAYAS}</svg><i></i><input type="range" min="0" max="1" step=".01" data-pref="${key}" value="${v}" aria-label="${nombre}"></span><output>${Math.round(v*100)}</output></div>`;
const casilla=(key,on,o,texto,nota,grupo='pref')=>`<label class="cab-casilla" title="${esc(nota)}">${obj(o,24)}<b>${esc(texto)}</b><input type="checkbox" role="switch" data-${grupo}="${key}"${on?' checked':''} aria-label="${esc(texto+'. '+nota)}"></label>`;
const eleccion=(key,nombre,lista,v,o)=>`<div class="cab-eleccion">${obj(o,24)}<b>${nombre}</b><div class="cab-segmento" role="radiogroup" aria-label="${nombre}">${lista.map(([id,t])=>`<label><input type="radio" name="p-${key}" data-pref="${key}" value="${id}"${id===v?' checked':''}><span>${t}</span></label>`).join('')}</div></div>`;
export function preferencesPanel(g){
  const p=g.pref;
  return `<div class="cab-ajustes"><section><h3>Sonido</h3>${casilla('sound',p.sound,'sonido','Sonido','Música, ambiente y voces')}${regla('music','Música',p.music,'altavoz')}${regla('effects','Ambiente',p.effects,'anden')}${regla('speech','Voces',p.speech,'megafono')}
      <h3>Avisos</h3>${casilla('titulares',p.titulares!==false,'periodico','Noticias','Cada noticia sale en la tableta y el reloj espera')}${casilla('autoSpeech',p.autoSpeech,'radio','Voces automáticas','Los personajes hablan solos en la guía y en las inauguraciones')}${casilla('subtitulos',p.subtitulos!==false,'chat','Subtítulos','Texto de las voces y de la megafonía')}${g.sim?casilla('coach',g.s.coach,'bandera','Objetivos','Objetivos de inicio','session'):''}</section>
    <section><h3>Mapa</h3>${casilla('auto3d',p.map.auto3d!==false,'estacion','Entrar al acercarse','Al acercarte entras en la estación en 3D','map')}${casilla('reference',p.reference,'tren-cercanias','Otros trenes','Trenes de los horarios reales que no son tuyos')}${casilla('online',p.online,'montana','Relieve detallado','Descarga terreno detallado al acercar el mapa')}
      <h3>Gráficos</h3>${eleccion('graphics','Vista 3D',[['auto','Auto'],['webgpu','Alta'],['webgl','Media'],['flat','Sin 3D']],p.graphics,'estacion')}${eleccion('quality','Detalle',[['low','Bajo'],['auto','Auto'],['high','Alto']],p.quality,'ojo')}${g.sim?'<p>La vista 3D cambia al volver a abrir el juego.</p>':''}</section>
    <footer><button type="button" class="btn" data-do="full">Pantalla completa</button><button type="button" class="btn" data-do="help">Ayuda</button><button type="button" class="btn" data-do="credits">Créditos</button></footer></div>`;
}

export function helpPanel(){
  const n=hoja('ayuda');
  return `${fichas('ayuda',['Gestos','Teclado','Términos'])}<div class="cab-ayuda" data-paginas="ayuda">${[gestos,teclado,terminos].map((f,i)=>`<div${i===n?'':' hidden'}>${f()}</div>`).join('')}</div>`;
}

// Capas: miniaturas reales del mapa con cada capa puesta.
const CAPAS=[['atlas','Relieve'],['aerial','Satélite'],['schematic','Esquema'],['altitude','Altitud'],['people','Población'],['access','Cercanía'],['gauge','Ancho'],['power','Electricidad'],['vmax','Velocidad']];
const DETALLES=[['track','Vías','via'],['lines','Líneas','desvio'],['trains','Trenes','tren-av'],['jobs','Obras','excavadora'],['showStations','Apeaderos','anden'],['cargo','Mercancías','tren-carga'],['towns','Pueblos','pueblo'],['names','Nombres','idioma'],['borders','Fronteras','mapa'],['grid','Cuadrícula','plano']];
export function layersPanel(g){
  const {style}=g.atlas;
  return {title:'Capas',content:`<div class="cab-capas">${CAPAS.map(([key,t])=>`<button type="button" data-do="layer" data-id="${key}" aria-pressed="${style.layer===key}"><img src="${file('red/media/capas/'+key+'.webp')}" alt=""><b>${t}</b></button>`).join('')}</div>
    <div class="cab-segmento cab-luz" role="group" aria-label="Luz del mapa">${[['day','Día'],['auto','Hora real'],['night','Noche']].map(([id,t])=>`<button type="button" data-do="lamp" data-id="${id}" aria-pressed="${(style.light||'auto')===id}">${t}</button>`).join('')}</div>
    <div class="cab-detalles">${DETALLES.map(([k,t,o])=>`<label><input type="checkbox" data-map="${k}"${style[k]?' checked':''}>${obj(o,20)}${t}</label>`).join('')}<label><input type="checkbox" data-pref="reference"${g.pref.reference?' checked':''}>${obj('tren-cercanias',20)}Otros trenes</label><button type="button" data-do="sources">Fuentes</button></div>`};
}

export function atlasSources(){
  const links=[['Instituto Geográfico Nacional','https://www.ign.es/'],['OpenStreetMap y colaboradores, ODbL','https://www.openstreetmap.org/copyright'],['Copernicus, Sentinel','https://dataspace.copernicus.eu/'],['ESA WorldCover','https://esa-worldcover.org/'],['Instituto Nacional de Estadística','https://www.ine.es/'],['Datos abiertos del operador ferroviario, CC BY 4.0','https://data.renfe.com/']];
  return `<div class="cab-fuentes"><img src="${file('red/media/capas/peninsula.webp')}" alt=""><div><nav>${links.map(([name,url])=>`<a href="${url}" target="_blank" rel="noopener">${name}${icon('external-link',18)}</a>`).join('')}</nav>
    <p>Trazados, presupuestos y planos incluyen estimaciones de juego. Las fechas futuras son previsiones.</p><button type="button" class="btn" data-do="credits">Créditos</button></div></div>`;
}

export function creditsPanel(){
  const licencias=[
    ['Salamander Grand Piano: Alexander Holm, CC BY 3.0','https://sfzinstruments.github.io/pianos/salamander/'],
    ['Guitarra y bajo: tonejs-instruments, Nicholaus Brosowsky, CC BY 3.0','https://github.com/nbrosowsky/tonejs-instruments'],
    ['Orquesta: VSCO 2 y VCSL, Versilian Studios, CC0','https://github.com/sgossner/VSCO-2-CE'],
    ['Megafonía en español: Sharvard corpus, Universidad de Edimburgo, CC BY 3.0','https://datashare.ed.ac.uk/handle/10283/574'],
    ['Megafonía en inglés: LibriVox, dominio público','https://librivox.org'],
    ['Voz en catalán y valenciano: Festcat, Universitat Politècnica de Catalunya, CC BY-SA 3.0','https://festcat.talp.cat/'],
    ['Voz en gallego: Celtia, Proxecto Nós (USC), Apache 2.0','https://huggingface.co/proxectonos'],
    ['Voz en euskera: Maider, HiTZ (UPV/EHU), CC BY 4.0','https://huggingface.co/HiTZ'],
    ['Trenes: grabaciones adaptadas de iainmccurdy, qubodup, av1985_, newlocknew, Shuhmi, ultradust, YleArkisto, InspectorJ, bpayri y susoooo, CC BY','https://freesound.org/'],
    ['Trenes y botones: otras grabaciones de Freesound, CC0','https://creativecommons.org/publicdomain/zero/1.0/deed.es']],
  datos=[
    ['Edificios: Dirección General del Catastro, datos transformados','https://www.catastro.hacienda.gob.es/webinspire/index.html'],
    ['Edificios: Diputaciones Forales de Álava, Bizkaia y Gipuzkoa','https://b5m.gipuzkoa.eus/'],
    ['Edificios: Gobierno de Navarra, IDENA, CC BY 4.0','https://idena.navarra.es/'],
    ['Maqueta de ciudad: derivada de OpenStreetMap, ODbL 1.0','https://www.openstreetmap.org/copyright'],
    ['Horarios: datos abiertos del operador ferroviario, CC BY 4.0','https://data.renfe.com/'],
    ['Horarios de los rivales: Punto de Acceso Nacional de Transporte, Ministerio de Transportes','https://nap.transportes.gob.es/licencia-datos'],
    ['Horarios de los rivales: Clément Desouche, CC BY 4.0','https://clementdesouche.fr/gtfs']];
  const lista=l=>`<ul>${l.map(([name,url])=>{const [a,...b]=name.split(': ');return `<li><a href="${url}" target="_blank" rel="noopener"><b>${a}</b>${b.join(': ')}</a></li>`}).join('')}</ul>`,n=Math.min(hoja('creditos'),3);
  const partes=[
    `<div class="cab-autoria"><img class="cab-maqueta" src="${file('red/media/dioramas/lineas.webp')}" alt=""><img src="${MARCA}" alt="ten fe"><h3>Iberia <br>Ferroviaria</h3><p>Un juego de gestión de <b>Miguel Cox Caballero</b></p><small>Ten fe es una compañía ficticia. Esta simulación independiente emplea nombres de lugares y datos ferroviarios públicos. Versión ${VERSION}.</small></div>`,
    `<dl><dt>Estaciones y trenes</dt><dd>Modelos propios, renderizados en Blender Cycles</dd><dt>Retratos y retos</dt><dd>Generación de imágenes</dd><dt>Música</dt><dd>Original de Iberia Ferroviaria</dd><dt>Efectos</dt><dd>Creados con Sound y editados para el juego</dd><dt>Programas y letras</dt><dd>Three.js, Lucide, Host Grotesk, Barlow, Inter, Archivo y Manrope</dd></dl><nav><a class="btn" href="${web('dialogos.html')}">Auditorio de voces</a><button type="button" class="btn" data-do="sources">Cartografía</button><a class="btn" href="${web('clasico.html')}">Versión clásica</a></nav>`,
    lista(licencias),lista(datos)];
  return `<div class="cab-creditos">${fichas('creditos',['Autoría','Arte','Sonido','Datos'],n)}<div data-paginas="creditos">${partes.map((x,i)=>`<section${i===n?'':' hidden'}>${x}</section>`).join('')}</div></div>`;
}
export const areasPanel=()=>`<div class="cab-areas">${[['peninsula','Península'],['balear','Baleares']].map(([id,t])=>`<button type="button" data-do="area" data-id="${id}"><img src="${file('red/media/capas/'+id+'.webp')}" alt=""><b>${t}</b></button>`).join('')}</div>`;
