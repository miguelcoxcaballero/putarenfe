import {legend} from './demografia.js';
import {brandImage,setEra} from './material.js';
import {SPEEDS} from './campanas.js';
import {$,$$,icon,ib,btn,esc,num,short,date,clock,money,signed,initial,pct,setText,web,ratio,metric,sub,blurb,field,options,toggle,tabs,pair,row,empty} from './ui.js';
import {clamp,RAD,file} from './geo.js';
import {addDays} from './catalogo.js';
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
  [['lines','Mis líneas'],['schedules','Horarios'],['dispatch','Centro de control']],
  [['stations','Estaciones'],['slots','Andenes'],['rivals','Competencia']],
  [['build','Vía nueva'],['projects','Obras']]
];
export function groupTabs(kind){
  const list=groups.find(l=>l.some(([k])=>k===kind));
  return list?`<nav class="group-tabs">${list.map(([k,label])=>`<button data-do="${k}" aria-pressed="${k===kind}">${label}</button>`).join('')}</nav>`:'';
}
const gauge=(action,label,symbol,id)=>`<button data-do="${action}" class="readout" title="${label}">${icon(symbol,20)}<span><small>${label}</small><b id="${id}"></b></span></button>`;
export function dashboard(g){
  return `<section class="atlas" id="atlas"></section>
    <div class="cockpit">
      <button id="map-legend" class="chrome" data-do="layers" hidden></button>
      <div class="left-top">
        <div class="chrome brand-bar">
          ${ib('menu','Menú de partida (Esc)','menu')}
          <button data-do="home" class="home-button" title="Volver a la vista nacional"><img src="${brandImage(g.s.date)}" alt="ten fe"></button>
        </div>
      </div>
      <div class="right-top">
        <div class="chrome latest">
          <button data-do="lookup" class="ib atlas-search" title="Buscar ciudad o estación (F)" aria-label="Buscar">${icon('search',19)}</button>
          ${ib('paper','Periódico EL RAÍL','newspaper','','paper-btn')}
          ${ib('sound','Activar o silenciar','volume-x','','sound-trigger')}</div>
      </div>
      <div class="coach-zone" id="coach"></div>
      <div class="side-tools">
        <div class="chrome side-group">
          ${ib('home','Ver todo el mapa (Inicio)','locate','','extra')}
          <button data-do="tilt" class="ib toggle-tilt extra" title="Inclinar el mapa (T)">3D</button>
          ${ib('areas','Península e islas','globe-2','','extra')}
          ${ib('north','Orientar al norte (N)','navigation','','north')}
          ${ib('layers','Capas y relieve (M)','layers-3')}
          ${ib('zoom','Acercar (+)','plus','1.65')}\n${ib('zoom','Alejar (-)','minus','.606')}
        </div>
      </div>
      <div id="map-detail" hidden></div>
      <div id="follow-info" hidden></div>
      <div class="dashboard-bottom">
        <div class="chrome transport">
          <div class="clock-controls">${ib('pause','Pausa o continuar (Espacio)','pause','','pause-btn')}</div>
          <button data-do="calendar" class="date-btn" title="Calendario y avance rápido"><span id="hud-clock">08:00</span><span id="hud-day"></span></button>
          <button data-do="speeds" class="speed-cycle" title="Velocidad del reloj" id="speed-cycle">1×</button>
        </div>
        <nav class="chrome dock" aria-label="Gestión ferroviaria">
          ${dock.map(([key,label,sym])=>`<button data-do="${key}" title="${label}" class="dock-btn">${icon(sym,27)}<span>${label}</span></button>`).join('')}
        </nav>
        <div class="chrome readings">
          ${gauge('finances','Tesorería','wallet','balance')}
          ${gauge('lines','Viajeros hoy','users','riders')}
          ${gauge('dispatch','Puntualidad','timer','ontime')}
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
    const brand=brandImage(s.date),img=$('.home-button img');
    if(img.src!==brand)img.src=brand;
    setEra(s.date);
    setText(el('hud-day'),initial(date(s.date,'hud')));
    Object.assign(prev,{date:s.date});
    el('hud-day').parentNode.title=initial(date(s.date,'paper'))+', abrir calendario';
  }
  setText(el('hud-clock'),clock(s.minute));
  setText(el('balance'),s.unlimited?'Ilimitada':money(s.cash,s.cash<1e4?1:0));
  el('balance').classList.toggle('low',!s.unlimited&&s.cash<50);
  setText(el('riders'),num(s.daily?.riders??(s.all.riders-(g.dayStart||0))));
  const current=s.month.trips?100*(1-s.month.delayed/s.month.trips):s.punctuality;
  setText(el('ontime'),num(current,1)+' %');
  const marker=el('ontime').closest('button');
  marker.title='Puntualidad del mes, abrir el centro de control';
  marker.classList.toggle('traffic-issues',g.sim.today.some(t=>!t.reply&&t.delay>=20&&t.start>=s.minute&&t.start-s.minute<=90));
  if(force||speed!==prev.speed){
    const toggle=$('.pause-btn');
    toggle.innerHTML=icon(paused?'play':'pause',20);
    toggle.setAttribute('aria-pressed',String(paused));
    toggle.setAttribute('aria-label',paused?'Continuar, espacio':'Pausa, espacio');
    setText(el('speed-cycle'),paused?'Pausa':SPEEDS[speed].label);
    $('.transport').classList.toggle('paused',paused);
    prev.speed=speed;
  }
  if(force||prev.sound!==g.pref.sound){
    for(const n of $$('.sound-trigger'))n.innerHTML=icon(g.pref.sound?'volume-2':'volume-x',19);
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
    el('coach').innerHTML=s.coach&&q?`<div class="chrome suggestion">
      <button data-do="guide" data-id="${q.id}" title="${esc(q.text)}">
        <span class="coach-icon">${icon('target',22)}</span><span><small>Objetivo, ${num(q.award)} M€ de premio</small><b>${esc(q.title)}</b></span>
        ${icon('arrow-right',16)}</button>${ib('hide-coach','Ocultar consejo','x','','small')}</div>`:'';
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
  const heading='rotate('+(-cam.bearing/RAD-45).toFixed(2)+'deg)';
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
export const speedsPanel=g=>`<section class="speed-menu">
  <h3>Tiempo de juego</h3>
  ${SPEEDS.map(({description,label},i)=>`<button data-do="speed" data-id="${i}" class="${i===g.speed?'active':''}"><b>${label}</b><span>${description}</span>${icon(i===g.speed?'check':'',16)}</button>`).join('')}
  ${btn('calendar','Ir a una fecha…','calendar-days','','wide')}</section>`;
export const calendarPanel=g=>{
  const {sim,s}=g;
  const important=sim.public.filter(p=>!p.done&&p.date>s.date).sort((a,b)=>a.date.localeCompare(b.date))[0];
  const mail=sim.purpose.estado(),pending=[mail.dilema,...mail.encargos].filter(m=>m&&m.fase!=='curso');
  const deadline=pending.map(m=>m===mail.dilema||!m.hasta?nextMonth(m?.hasta||s.date):m.hasta).sort()[0];
  return `<div class="stack">
    <p class="now">${initial(date(s.date,'paper'))}, ${clock(s.minute)}</p>
    <div class="two">${btn('skip','Mañana','sun',addDays(s.date,1))}${btn('skip','Una semana','calendar',addDays(s.date,7))}${btn('skip','Próximo mes','calendar-days',nextMonth(s.date))}${btn('skip','Un año','calendar-clock',addDays(s.date,365))}</div>
    ${sub('Fecha de llegada')}<div class="flex">
      <input type="date" aria-label="Fecha de llegada" id="jump-to" value="${nextMonth(s.date)}" min="${addDays(s.date,1)}" max="${addDays(s.date,3650)}">${btn('jump','Avanzar','fast-forward','','primary')}</div>
    <div>${important?row('skip',important.date,important.name,date(important.date,'long'),'hard-hat'):''}
      ${s.date<'2027-01-01'?row('skip','2027-01-01','Año nuevo, tren nuevo','1 de enero de 2027','newspaper'):''}</div>
    ${pending.length?`<div>${row('commissions','',pending.length===1?'Un asunto sin contestar':pending.length+' asuntos sin contestar',(pending.length===1?'Vence':'El primero vence')+' el '+date(deadline)+'. Si saltas esa fecha se pierde.','mail')}</div>`:''}
    ${blurb('Los trenes, las obras y los pagos seguirán activos durante el salto. Al llegar, el juego quedará en pausa.','clock')}
  </div>`;
};
export function menuPanel(g){
  return `<div class="stack tight">
    <div class="paused-title"><b>${esc(g.s.name)}</b><span>${esc(g.sim.aim.name)}, ${date(g.s.date)}</span></div>
    ${btn('close-modal','Volver al mapa','play','','primary wide tall')}
    <div>${row('save','','Guardar ahora','','save')}\n${row('saves','','Partidas guardadas','Cargar, descargar o hacer una copia','folder-open')}
    ${row('settings','','Ajustes','','settings-2')}\n${row('music','','Banda sonora','','headphones')}
    ${row('dispatch','','Centro de control','Demoras, viajeros y enlaces','radio')}
    ${row('boardroom','','Consejo de dirección','Escuchar al equipo y tomar decisiones','messages-square')}
    ${row('help','','Cómo jugar','Controles y guía rápida','circle-help')}
    ${row('title','','Guardar y salir al menú','','home')}</div></div>`;
}
export function preferencesPanel(g){
  const p=g.pref;
  const volume=(name,key)=>field(name,`<input type="range" min="0" max="1" step=".01" data-pref="${key}" value="${p[key]}">`);
  return `<div class="stack">
    <div class="two">${field('Motor del mapa',`<select data-pref="graphics">${options([['auto','Automático'],['webgpu','WebGPU'],['webgl','WebGL 2'],['flat','Plano 2D']],p.graphics)}</select>`)}
    ${field('Detalle gráfico',`<select data-pref="quality">${options([['auto','Automático'],['low','Ligero'],['high','Máximo']],p.quality)}</select>`)}</div>
    ${g.sim?blurb('Motor en uso, '+g.engine+'. Los cambios de motor y detalle se aplican al volver a cargar la partida.','layers-3'):''}
    <div>${toggle('online',p.online,'Cargar terreno detallado','Pide teselas del relieve y datos del IGN al acercar el mapa y al trazar nuevas líneas.')}
    ${toggle('auto3d',p.map.auto3d!==false,'Entrar en 3D con el zoom','Acércate con la rueda o separa dos dedos. Al alejarte vuelves al mapa.','map')}
    ${toggle('titulares',p.titulares!==false,'Noticias en pantalla','Cada noticia de EL RAÍL se abre en el centro con su foto. El reloj espera mientras la lees.')}
    ${toggle('reference',p.reference,'Mostrar la oferta real','Dibuja los trenes de los horarios de referencia junto a tus servicios.')}\n${g.sim?toggle('coach',g.s.coach,'Objetivos de inicio','','session'):''}</div>
    <div>${toggle('sound',p.sound,'Activar sonido','Música, ambiente y voces')}
    ${toggle('autoSpeech',p.autoSpeech,'Intervenciones del reparto','En la guía de juego y al inaugurar obras históricas.')}
    <div class="three">${volume('Música','music')}\n${volume('Ambiente','effects')}\n${volume('Voces','speech')}</div></div>
    <div class="actions">${btn('full','Pantalla completa','maximize')}\n${btn('help','Controles','keyboard')}\n${btn('credits','Créditos','info')}</div>
  </div>`;
}
export function helpPanel(){
  return `<div class="stack">
    <div>${sub('1. Pon un tren en marcha')}<p>Abre Líneas y crea una línea. Pulsa en dos ciudades del mapa o busca las estaciones por su nombre. El juego te sugiere un tren compatible. Revisa la tarifa y las salidas antes de confirmar.</p></div>
    <div>${sub('2. Viaja en él')}<p>Pulsa sobre un tren en movimiento o en una salida del horario. Puedes seguirlo por el mapa. Acerca la vista a una estación con el distintivo 3D para explorarla. Al alejarte vuelves al mapa.</p></div>
    <div>${sub('3. Cambia la red')}<p>En Construir elige todas las localidades y orienta las estaciones nuevas. Encarga un estudio de viabilidad. Al cabo de unos meses podrás comparar trazados, suelo y estructuras. En Obras encontrarás los informes, las actuaciones históricas y tus proyectos.</p></div>
    <div>${sub('4. Controla los gastos')}<p>El alquiler cubre las unidades que falten. Para reducirlo, adquiere material o separa las salidas. Las obras se pagan por fases. Reserva dinero para posibles desvíos de coste.</p></div>
    <details><summary>Vocabulario ferroviario</summary>${[
      ['Ancho de vía','Distancia entre los carriles. En España conviven el ibérico (1.668 mm), el internacional de la alta velocidad (1.435 mm) y el métrico del norte (1.000 mm). Un tren solo entra donde cabe, salvo que sea de ancho variable y pase por un cambiador.'],
      ['Rodadura desplazable','Ruedas que se acercan o se separan en marcha lenta dentro de un cambiador para pasar de un ancho a otro.'],
      ['Tensión, 25 kV y 3 kV','La corriente de la catenaria. La alta velocidad usa 25 kV y casi toda la red convencional electrificada, 3 kV. Un tren eléctrico necesita una que admita. Los diésel no dependen de ella.'],
      ['LAV','Línea de alta velocidad.'],
      ['PK','Punto kilométrico: la dirección postal de la vía.'],
      ['TEU','Un contenedor de veinte pies. Uno de cuarenta cuenta como dos.'],
      ['Sgnss','Vagón plataforma de sesenta pies para llevar contenedores.'],
      ['Bo′Bo′ y Co′Co′','Cómo reparte una locomotora sus ruedas motrices: dos ejes por carro o tres.'],
      ['GTFS','El formato en que los operadores publican sus horarios.']
    ].map(([a,b])=>`<p><b>${a}.</b> ${b}</p>`).join('')}</details>
    <div>${sub('Controles del mapa')}${[['Mover','Arrastrar, flechas'],['Acercar','Rueda, + y −, Pellizcar'],['Girar','Botón derecho, dos dedos'],['Inclinar','Mayús + rueda, T'],['Norte, vista nacional','N, Inicio'],['Pausa, velocidad','Espacio, 1 a 6'],['Buscar, capas','F, M'],['Crear línea, construir vías','L, B'],['Guardar, volver','Ctrl + S, Esc']].map(([a,b])=>pair(a,b)).join('')}</div>
  </div>`;
}
export function layersPanel(g){
  const {style}=g.atlas;
  const views=[['atlas','Relieve','mountain'],['aerial','Aérea','satellite'],['schematic','Esquema','network'],['altitude','Curvas de nivel','layers-3'],
    ['people','Población','users'],['access','Cobertura','land-plot'],['gauge','Anchos','train-track'],['power','Electrificación','zap'],['vmax','Velocidades','gauge']];
  const toggles=[['track','Infraestructura'],['lines','Líneas propias'],['trains','Trenes en movimiento'],['jobs','Obras en curso'],['showStations','Estaciones menores'],['cargo','Terminales de mercancías'],['towns','Núcleos de población'],['names','Topónimos'],['borders','Fronteras'],['grid','Cuadrícula']];
  return {title:'Capas del mapa',content:`<div class="stack">
    <div class="three layer-choices">${views.map(([key,title,symbol])=>`<button data-do="layer" data-id="${key}" class="${style.layer===key?'chosen':''}" aria-pressed="${style.layer===key}">${icon(symbol,23)}${title}</button>`).join('')}</div>
    <div>${sub('Luz del mapa')}${tabs('lamp',[['auto','Reloj','sun-moon'],['day','Día','sun'],['night','Noche','moon']],style.light)}</div>
    <div>${toggles.map(([key,title])=>toggle(key,!!style[key],title,'','map')).join('')}\n${toggle('reference',g.pref.reference,'Trenes de los horarios reales')}</div>
    ${btn('sources','Fuentes cartográficas','info','','wide')}</div>`};
}
export function atlasSources(g){
  const links=[['Instituto Geográfico Nacional','https://www.ign.es/'],['OpenStreetMap y colaboradores, ODbL','https://www.openstreetmap.org/copyright'],['Copernicus, Sentinel','https://dataspace.copernicus.eu/'],['ESA WorldCover','https://esa-worldcover.org/'],['Instituto Nacional de Estadística','https://www.ine.es/'],['Datos abiertos del operador ferroviario, CC BY 4.0','https://data.renfe.com/']];
  return `<div class="stack"><p>Las vías se han trazado con cartografía abierta y recorridos de los horarios. Las fechas posteriores al inicio de la simulación pueden ser previsiones. Los trazados, presupuestos y planos interiores incluyen estimaciones de juego.</p>
    <div>${links.map(([name,url])=>`<a href="${url}" class="row" target="_blank" rel="noopener">${icon('globe',16)}<span>${name}</span>${icon('arrow-up-right',16)}</a>`).join('')}</div>
    ${btn('credits','Créditos y licencias','book-open')}</div>`;
}
export function creditsPanel(){
  return `<div class="stack">
    <div>${sub('Iberia Ferroviaria')}<p>Un juego de gestión de Miguel Cox Caballero. Ten fe es una compañía ficticia. Esta simulación independiente emplea nombres de lugares y datos ferroviarios públicos.</p></div>
    <div>${sub('Arte y sonido')}<p>La portada muestra escenas de las estaciones 3D del juego. Las fichas del taller y de Trenes Pop se han renderizado con los modelos y las pinturas del juego en Blender Cycles. Los retratos y las ilustraciones de los retos se han creado con generación de imágenes. Música original de Iberia Ferroviaria y voces de su reparto. El segundo banco de efectos de los menús se ha creado con Sound y se ha editado para el juego. Las grabaciones y su procedencia se conservan en el auditorio.</p></div>
    <div>${sub('Diseño y tecnología')}<p>Three.js, Lucide, Barlow, Inter, Archivo y Manrope, también en los rótulos de las estaciones. Las estaciones incorporan sus fuentes al consultar sus planos. Las recreaciones pueden diferir de la configuración real.</p></div>
    <div>${sub('Instrumentos y datos con licencia')}${[
      ['Salamander Grand Piano: Alexander Holm, CC BY 3.0','https://sfzinstruments.github.io/pianos/salamander/'],
      ['Guitarra y bajo: tonejs-instruments, Nicholaus Brosowsky, CC BY 3.0','https://github.com/nbrosowsky/tonejs-instruments'],
      ['Orquesta: VSCO 2 y VCSL, Versilian Studios, CC0','https://github.com/sgossner/VSCO-2-CE'],
      ['Edificios: Dirección General del Catastro, datos transformados','https://www.catastro.hacienda.gob.es/webinspire/index.html'],
      ['Edificios: Diputaciones Forales de Álava, Bizkaia y Gipuzkoa','https://b5m.gipuzkoa.eus/'],
      ['Edificios: Gobierno de Navarra, IDENA, CC BY 4.0','https://idena.navarra.es/'],
      ['Horarios: datos abiertos del operador ferroviario, CC BY 4.0','https://data.renfe.com/'],
      ['Horarios de los rivales: Punto de Acceso Nacional de Transporte, Ministerio de Transportes','https://nap.transportes.gob.es/licencia-datos'],
      ['Horarios de los rivales: Clément Desouche, CC BY 4.0','https://clementdesouche.fr/gtfs'],
      ['Voz de megafonía en español: Sharvard corpus, Universidad de Edimburgo, CC BY 3.0','https://datashare.ed.ac.uk/handle/10283/574'],
      ['Voz de megafonía en inglés: LibriVox, dominio público','https://librivox.org'],
      ['Voz en catalán y valenciano: Festcat, Universitat Politècnica de Catalunya, CC BY-SA 3.0','https://festcat.talp.cat/'],
      ['Voz en gallego: Celtia, Proxecto Nós (USC), Apache 2.0','https://huggingface.co/proxectonos'],
      ['Voz en euskera: Maider, HiTZ (UPV/EHU), CC BY 4.0','https://huggingface.co/HiTZ'],
      ['Sonidos de trenes: grabaciones adaptadas de iainmccurdy, qubodup, av1985_, newlocknew, Shuhmi, ultradust, YleArkisto, InspectorJ, bpayri y susoooo, CC BY','https://freesound.org/'],
      ['Sonidos de trenes y botones: otras grabaciones de Freesound, CC0','https://creativecommons.org/publicdomain/zero/1.0/deed.es'],
      ['Maqueta de ciudad: derivada de OpenStreetMap, ODbL 1.0','https://www.openstreetmap.org/copyright']
    ].map(([name,url])=>`<a href="${url}" class="row" target="_blank" rel="noopener">${icon('scroll-text',16)}<span>${name}</span>${icon('arrow-up-right',16)}</a>`).join('')}</div>
    <div class="actions">${btn('sources','Cartografía y datos','map')}<a class="btn" href="${web('dialogos.html')}">${icon('mic',16)}Auditorio</a><a class="btn" href="${web('clasico.html')}">${icon('folder-open',16)}Versión clásica</a></div>
    <small class="smallprint">Iberia Ferroviaria 8.3.3, ten fe</small></div>`;
}
