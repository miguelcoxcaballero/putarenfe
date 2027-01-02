import {esc,clock,preciseTime,localDate,arrivalAt,featureLabels,servesPassengers,trackWidths,gameName,stationName} from './layout.js';
import {displayedProduct,newLook,vehicleFor} from './liveries.js';
import {icon,tecla,GESTOS} from './signos.js';
import {fotoEstacion} from '../red/ventanas.js';
import {locator} from './local-map.js';
import {PAREJAS} from './parejas.js';
import {fichaObra} from './ficha-obra.js';
import {tableroHTML,actualizaTablero} from '../complementos/pantallas/adif.js';
import {accesoDe,variosAccesos,viaDe} from '../complementos/pantallas/accesos.js';
import {juntaDia,filasQueCaben} from '../complementos/pantallas/dia.js';

const css=new URL('./viewer.css',import.meta.url);
const atlas=new URL('./textures/sources.json',import.meta.url);
const threeLicence=new URL('./vendor/THREE-LICENSE.txt',import.meta.url);
const credit='https://www.openstreetmap.org/copyright';
const names={webgpu:'WebGPU',webgl2:'WebGL 2',canvas2d:'Plano 2D'};
const tierNames={plan:'Plano de estación',rail:'Trazado ferroviario',area:'Esquema de entorno',studio:'Modelo de colección'};
const tierNotes={
  plan:'La geometría sigue el plano público de la estación. Acabados, equipos, mobiliario y viajeros son una recreación.',
  rail:'Se representan las vías, los andenes y las construcciones identificables en la cartografía. La distribución interior es orientativa.',
  area:'La ficha sitúa la estación en su entorno. Las dimensiones y la disposición de servicios son aproximadas.'
};
const buttons={
  exterior:['overview','General'],facade:['facade','Fachada'],cut:['cut','Sección'],
  hall:['hall','Vestíbulo'],platforms:['platforms','Andenes'],security:['security','Control'],
  train:['train','Tren'],walk:['walk','A pie'],front:['front','Cabecera'],nose:['eye','Morro'],
  side:['side','Perfil'],rear:['rear','Cola'],top:['overview','Cenital'],whole:['whole','Completo'],
  cabina:['cab','Cabina'],salon:['seat','Salón']
};
const quickOrder=['exterior','facade','cut','hall','platforms','security','train','walk'];
const collectionOrder=['front','nose','side','rear','top','whole','cabina','salon'];
const on=(el,name,fn,signal)=>el.addEventListener(name,fn,{signal});
const safeLink=url=>/^https?:\/\//i.test(String(url))?esc(url):'#';
const matchText=s=>String(s??'').toLocaleLowerCase('es').normalize('NFD')
  .replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,' ').trim();
function uiText(value){return esc(String(value??'').replace(/\bRenfe\b/gi,'Operador ferroviario'))}
function modelLabel(model){
  const n=String(model||'').replace(/^[sr](?=\d)/i,'').replace(/(avlo|f|v)$/i,'');
  return /^\d+$/.test(n)?'Serie '+n:String(model||'Tren').toUpperCase();
}
function btn(action,label,symbol='',text='',cssClass='',more=''){
  return `<button type="button" class="${cssClass}" data-action="${esc(action)}" aria-label="${esc(label)}" title="${esc(label)}" ${more}>${symbol?icon(symbol):''}${text?'<span>'+esc(text)+'</span>':''}</button>`;
}
const small=(action,label,symbol,more='')=>btn(action,label,symbol,'','icon-btn',more);
const header=(title,code)=>`<div class="drawer-header"><div><h2>${esc(title)}</h2>${code?`<small>${esc(code)}</small>`:''}</div>${small('dismiss','Cerrar panel','close')}</div>`;
const dot=`<span class="dot" aria-hidden="true"></span>`;

function routeProfile(canvas,axis){
  const c=canvas.getContext('2d');
  if(!c||!axis)return;
  const w=canvas.width=716,h=canvas.height=59;
  const height=[];
  let min=Infinity,max=-Infinity;
  for(let i=0;i<=w;i++){
    const z=axis.geo(axis.end*i/w).altitude;
    min=Math.min(min,z);max=Math.max(max,z);height.push(z);
  }
  c.beginPath();c.moveTo(0,h-4);
  for(let i=0;i<=w;i++)c.lineTo(i,h-11-40*(height[i]-min)/Math.max(30,max-min));
  c.lineTo(w,h-4);c.lineTo(0,h-4);
  c.strokeStyle='#fff';c.lineWidth=1.6;c.stroke();
  c.fillStyle='#ffffff38';c.fill();
  const at=s=>Math.round(w*s/axis.end);
  for(const t of axis.runs){
    if(!t.type)continue;
    c.fillStyle=t.type===1?'#e59b75':'#7fc4fe';
    c.fillRect(at(t.s),h-7,Math.max(2,at(t.end)-at(t.s)),5);
  }
  for(const station of axis.calls){
    c.fillStyle='#efeedd';
    c.fillRect(Math.min(w-2,at(station.s)),h-11,2,11);
  }
}
let fonts;
function loadFonts(){
  if(!('FontFace' in window)||fonts)return;
  // La letra de los menús y de las pantallas de estación. Dentro del juego ya está cargada.
  if([...document.fonts].some(f=>f.family.replace(/["']/g,'')==='Panel IF')){fonts=true;return}
  const f=new window.FontFace('Panel IF','url('+new URL('../red/fonts/panel.woff2',import.meta.url)+')',{weight:'300 800',display:'swap'});
  document.fonts.add(f);fonts=f.load().catch(()=>{});
}

export function createShell(root,route,studio,signal){
  loadFonts();
  root.innerHTML=`<link rel="stylesheet" href="${css.href}">
    <div id="view" class="view loading ${studio?'studio':'station'}" role="region" aria-label="${studio?'Visor de material rodante':'Visor de estación'}">
      <div class="stage">
        <canvas id="space" tabindex="0" aria-label="Maqueta tridimensional. Arrastra para girar y mueve la rueda para acercarte."></canvas>
        <canvas id="plan" tabindex="0" hidden aria-label="Plano interactivo. Arrastra para desplazarte y mueve la rueda para ampliar."></canvas>
      </div>
      <div class="hud">
        <div class="heading panel">
          ${small('back',studio?'Volver a la colección':'Volver al mapa','back')}
          <button type="button" data-action="station-menu" class="station-title" id="station-menu">
            <span class="kind" id="section-title">${studio?'Colección':'Estación'}</span>
            <strong id="title">Iberia Ferroviaria</strong>
          </button>
          <div class="sibling-symbol" hidden>${icon('down',15)}</div>
          <button id="ver-obra" type="button" data-action="obra" aria-expanded="false" title="Informe de la obra de esta estación" aria-label="Informe de obra" hidden>${icon('work',22)}<span>En obras</span></button>
        </div>
        <button type="button" class="context" id="context" data-action="locations"
          title="Explorar la estación" aria-label="Explorar la estación" aria-expanded="false" hidden>
          ${icon('pin',14)}<span></span>${icon('down',13)}
        </button>
        <div class="tools panel">
          <button type="button" class="time" data-action="${studio?'era':'trains'}" aria-label="${studio?'Cambiar librea':'Salidas, llegadas y hora de visita'}">
            <span class="kind" id="day"></span>
            <strong id="minute"></strong>
          </button>
          <span class="rule"></span>
          ${studio?small('auto','Giro automático','rotate','aria-pressed="false"'):small('trains','Próximas salidas','timetable','aria-expanded="false"')}
          ${small('lights','Luz y entorno','daylight','aria-expanded="false"')}
          ${small('sound','Activar o silenciar el sonido','sound-on','id="sound" hidden')}
          ${small('help','Ayuda y controles','help')}
          ${studio?'':btn('new-service','Crear una línea aquí','','Crear línea','primary')}
        </div>
        <div id="floors" class="floors panel" role="toolbar" aria-label="Plantas y cubierta" hidden></div>
        <div class="right-tools">
          <button type="button" class="compass panel" data-action="north" title="Orientar al norte" aria-label="Orientar al norte" ${studio?'hidden':''}>
            <svg aria-hidden="true" viewBox="0 0 52 52">
              <g id="needle"><path fill="#ff7853" d="M26 10 32 27 26 24 20 27Z"/><path fill="#c6d5d4" d="M26 42 20 27 26 30 32 27Z"/>
              <text x="26" y="8" text-anchor="middle" fill="#e1eeea" font-size="8" font-weight="800">N</text></g>
            </svg>
          </button>
          <div class="zoom panel">
            ${small('zoom-in','Acercar','plus')}
            ${small('zoom-out','Alejar','minus')}
            <span class="horizontal-rule"></span>
            ${small('rotate-left','Girar a la izquierda','left')}
            ${small('rotate-right','Girar a la derecha','clockwise')}
          </div>
          ${btn('plan','Ver plano en dos dimensiones','plan','2D','switch panel')}
        </div>
        <div id="era" class="era panel" hidden>
          ${btn('legacy','Librea anterior a 2027','','Original')}
          ${btn('modern','Librea desde enero de 2027','','2027')}
        </div>
        ${studio?`<div id="journey" class="journey panel" hidden>
          ${btn('journey','Mostrar recorrido de muestra','route','En ruta','run','aria-pressed="false"')}
          ${small('journey-play','Pausar el recorrido','pause','hidden')}
          ${btn('journey-speed','Cambiar la velocidad de muestra','','120 km/h','run-speed','hidden')}
          ${btn('window','Mirar por la ventanilla','landscape','Ventanilla','run-window','hidden')}
          <section id="line-board" aria-label="Reproducción del viaje" hidden>
            <div class="line-summary"><span id="line-phase"></span><time id="line-time"></time></div>
            <div class="line-next"><strong id="line-station"></strong><span id="line-distance"></span></div>
            <div class="line-chart">
              <canvas id="line-slope" width="716" height="59" aria-hidden="true"></canvas>
              <i id="line-head"></i>
            </div>
            <div class="line-actions">
              ${small('journey-prev','Parada anterior','previous')}
              <input id="line-seek" type="range" min="0" max="1" value="0" step=".001" aria-label="Kilómetro del recorrido">
              ${small('journey-next','Siguiente parada','next')}
              ${btn('journey-rate','Ritmo de reproducción','','1×')}
            </div>
            <div class="line-readings"><span id="line-pk"></span><span id="line-structure"></span></div>
            <div class="line-stop" id="line-stop" hidden>
              ${btn('journey-station','Entrar en la estación','facade','Entrar en estación')}
              ${btn('back','Volver al mapa','back','Volver al mapa')}
            </div>
          </section>
        </div>`:''}
        <section id="aboard" class="aboard panel" aria-label="Puesto a bordo" hidden>
          ${small('aboard-prev','Retroceder','previous')}
          <div class="aboard-controls">
            <label class="aboard-title"><span id="aboard-name"></span>
              <select id="aboard-car" aria-label="Elegir coche y planta" hidden></select>${icon('down')}
            </label>
            <input id="aboard-seek" type="range" min="0" max="1" value="0" step=".01" aria-label="Posición en el coche">
          </div>
          ${small('aboard-next','Avanzar','next')}
        </section>
        <div id="walkpad" class="walkpad" role="application" aria-label="Palanca para caminar" hidden>
          <i id="lever"></i>
        </div>
        <button type="button" class="locator panel" id="locator" data-action="map"
          title="Alternar plano de situación (M)" aria-label="Plano de situación" aria-expanded="true" hidden>
          <canvas id="nearby" aria-hidden="true"></canvas>
          <span>${icon('plan',14)}<b></b></span>
        </button>
        <button type="button" class="transfer panel" id="transfer" data-action="transfer" hidden></button>
        <div class="carriage panel" id="carriage" role="group" aria-label="Vistas a bordo del tren" hidden>
          ${btn('car-cab','Ver la cabina del tren','cab','Cabina')}
          ${btn('car-room','Ver los espacios de viajeros','seat','Salón')}
          ${btn('car-window','Mirar por la ventanilla','landscape','Ventanilla')}
          ${btn('car-platform','Volver al andén','platforms','Andén')}
        </div>
        <section class="replay panel" id="playback" aria-label="Reproducción de la circulación" hidden>
          <div class="replay-summary">
            <strong id="replay-label">Reproducción</strong><time id="replay-time"></time>
            <span id="replay-title"></span>
            ${btn('board','Ver desde el tren','cab','Cabina','board','hidden')}
            ${small('replay-stop','Volver a la hora de la partida (Esc)','close')}
          </div>
          <div class="replay-buttons">
            ${small('replay-prev','Tren anterior','previous')}
            ${small('replay-toggle','Pausar (Espacio)','pause')}
            ${small('replay-next','Tren siguiente','next')}
            <input id="replay-position" type="range" min="0" max="1000" value="0" step="1" aria-label="Posición en la reproducción">
            ${btn('replay-rate','Cambiar la velocidad','','1×')}
            ${btn('replay-phase','Cambiar entre llegada y salida','','Salida')}
          </div>
        </section>
        <div class="dock" id="dock">
          <nav class="tabs panel" id="tabs" aria-label="Vistas rápidas"></nav>
          ${studio?'':'<button class="tab construir" id="build-editor" title="Reformar la estación" type="button">'+icon('build',26)+'<span>Construir</span></button>'}
        </div>
        <div class="foot">
          <button type="button" class="source" data-action="sources" aria-label="Fuentes y fidelidad del modelo">
            ${dot}<b id="engine">3D</b><span id="tier"></span>${icon('info',13)}
          </button>
          <a href="${credit}" target="_blank" rel="noopener noreferrer" class="credit" ${studio?'hidden':''}>© OpenStreetMap contributors</a>
        </div>
        <aside id="drawer" class="drawer panel" role="dialog" hidden></aside>
        <button type="button" class="restore icon-btn panel" data-action="clean" aria-label="Mostrar controles" title="Mostrar controles (H)" hidden>
          ${icon('restore')}
        </button>
        <aside id="selection" class="selection panel" hidden></aside>
        <div id="note" role="status" aria-live="polite" class="note panel" hidden></div>
      </div>
      <div id="loader" class="loader">
        <div class="loader-inner">
          <svg width="64" height="44" viewBox="0 0 64 44" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
            <path d="M5 38V22a27 20 0 0 1 54 0v16M11 38V22a21 14 0 1 1 42 0v16M2 39h60M6 22h52M18 22v16m28-16v16M26 22l-3 16m15-16 3 16M25 29h14M24 34h16"/>
          </svg>
          <h2 id="loader-title">Iberia Ferroviaria</h2>
          <div class="loader-track"><i></i></div>
          <p id="load-text">Abriendo planos</p>
          ${btn('quick-plan','Abrir el plano 2D mientras carga el modelo','plan','Explorar en 2D','quick-plan','hidden')}
        </div>
        ${btn('back','Cancelar y volver','back','Volver','cancel')}
      </div>
    </div>`;
  const $=selector=>root.querySelector(selector);
  const el=id=>root.getElementById(id);
  // A warm module cache and a cold stylesheet are common on the first 2D
  // opening. Measuring the 300×150 default canvas would hide the train.
  const stylesheet=$('link[rel="stylesheet"]');
  const styles=new Promise(resolve=>{
    if(stylesheet.sheet)return resolve();
    stylesheet.addEventListener('load',resolve,{once:true});
    stylesheet.addEventListener('error',resolve,{once:true});
    signal.addEventListener('abort',resolve,{once:true});
  });
  let canvas=el('space');
  const planCanvas=el('plan'),view=el('view'),drawer=el('drawer'),selection=el('selection');
  const map=el('locator'),transfer=el('transfer'),showMap=locator(el('nearby'));
  const player=el('playback'),seek=el('replay-position');
  const transport=(command,params={})=>route('playback',{command,...params});
  let layout,siblings=[],options={},rows=[],model,state,selected=null,openPanel=null,api=null;
  let isPlan=false,forcePlan=false,engineKey='canvas2d',loaded=false,noticeTimer=0,steps=new Map();
  let tripKey='',routeKey='',lastRoute=null,aboardKey='',choices=null;
  let shots=[],lastSchedule='',lastMinute=-1,previousFocus=null,lastNeedle=NaN,lastStatus='';
  let light='auto',showCity=false,clean=false,isMapped=true,walkFrame=null,connection=null,replayState=null;
  let arrivals=false;
  let resolveReady;
  let ready=new Promise(resolve=>{resolveReady=resolve});
  const focus=(name,detail={})=>route('focus',{name,detail});
  const note=text=>{
    clearTimeout(noticeTimer);
    const n=el('note');n.textContent=text;n.hidden=false;
    noticeTimer=setTimeout(()=>{n.hidden=true},3800);
  };
  function title(){
    const modelName=studio?modelLabel(options.model):'';
    const name=studio?modelName+', '+displayedProduct(options.product,options.date):stationName(layout.name);
    el('title').textContent=name;
    el('section-title').textContent=studio?(model?.journey?.active?model.journey.clock?'Viaje simulado':'Recorrido de muestra':'Material rodante'):('Estación  /  '+layout.id);
    el('station-menu').title=studio?'Ficha de la serie':siblings.length>1?'Cambiar de estación':'Ficha de la estación';
    el('station-menu').setAttribute('aria-label',el('station-menu').title+'. '+name);
    $('.sibling-symbol').hidden=studio||siblings.length<2;
    el('loader-title').textContent=name;
    el('tier').textContent=tierNames[layout.tier]||tierNames.rail;
  }
  function time(){
    const minute=Math.floor(options.minute);
    view.dataset.epoca='nueva';
    if(studio){
      const modern=newLook(options.date);
      el('day').textContent='Librea';
      el('minute').textContent=modern?'2027':'Original';
      el('era').hidden=false;
      for(const b of el('era').querySelectorAll('button'))
        b.setAttribute('aria-pressed',String((b.dataset.action==='modern')===modern));
      return;
    }
    const dp=localDate(options.date);
    const date=dp.replace(/\.$/,'');
    if(el('day').textContent!==date)el('day').textContent=date;
    if(minute!==lastMinute){el('minute').textContent=clock(minute);lastMinute=minute}
  }
  function shotsAvailable(){
    const main=studio?collectionOrder:quickOrder;
    return main.filter(key=>{
      if(studio&&key==='cabina')return !isPlan&&api?.model?.interiors?.some(v=>v.id==='cabina');
      if(studio&&key==='salon')return !isPlan&&api?.model?.interiors?.some(v=>!v.id.startsWith('cabina'));
      if(studio)return !isPlan||['side','rear','whole'].includes(key);
      if(isPlan&&['walk','cut','facade'].includes(key))return false;
      if(key==='facade')return layout.halls.some(h=>!['sants-hotel','slab'].includes(h.style));
      if(key==='security')return !!layout.checkpoint;
      if(key==='hall')return layout.halls.length>0;
      if(key==='train')return layout.tracks.some(servesPassengers);
      if(key==='platforms')return layout.tracks.length>0;
      if(key==='walk')return !!(layout.halls.length||layout.platforms.length);
      return true;
    });
  }
  function tabs(){
    shots=shotsAvailable();
    el('tabs').dataset.count=String(shots.length);
    el('tabs').innerHTML=shots.map((name,i)=>{
      const [symbol,label]=buttons[name];
      return btn('shot',label+' '+(i+1),symbol,label,'tab',`data-shot="${name}" aria-pressed="false"`);
    }).join('');
    for(const [i,t] of [...el('tabs').children].entries())t.setAttribute('aria-label',buttons[shots[i]][1]);
  }
  function floors(){
    const panel=el('floors');
    if(studio){
      panel.hidden=isPlan;
      panel.innerHTML=btn('roof','Mostrar u ocultar la nave','facade','','icon-btn','aria-pressed="true"')+
        small('cargo','Cambiar carga de contenedores','cargo','hidden')+
        small('doors','Abrir puertas','doors','hidden aria-pressed="false"')+
        small('pantograph','Bajar pantógrafo','pantograph','hidden aria-pressed="true"');
      return;
    }
    panel.hidden=layout.levels.length<2&&isPlan;
    panel.innerHTML=(isPlan?'':small('roof','Mostrar u ocultar la cubierta','roof','aria-pressed="true"'))+
      (layout.levels.length>1?(!isPlan?'<span class="horizontal-rule"></span>':'')+
      [...layout.levels].reverse().map(l=>`<button type="button" data-action="level" data-id="${esc(l.id)}" class="floor" title="${esc(l.name)}" aria-label="${esc(l.id+', '+l.name)}" aria-pressed="false">
        <b>${esc(l.id)}</b><span>${esc(l.name)}</span></button>`).join(''):'');
  }
  function mark(){
    if(!state)return;
    for(const b of el('tabs').children){
      const active=b.dataset.shot===(state.shot||state.mode);
      b.setAttribute('aria-pressed',String(active));
    }
    for(const b of root.querySelectorAll('[data-action="level"]'))
      b.setAttribute('aria-pressed',String(b.dataset.id===state.level?.id));
    const roof=$('[data-action="roof"]');
    if(roof){
      roof.setAttribute('aria-pressed',String(!!state.roof));
      roof.title=studio?(state.roof?'Ocultar nave':'Mostrar nave'):(state.roof?'Ocultar cubierta':'Mostrar cubierta');
      roof.innerHTML=icon(studio?'facade':state.roof?'roof':'off');
    }
    el('walkpad').hidden=!state.walk||isPlan;
    if(isPlan||state.mode!=='train'||studio)el('carriage').hidden=true;
    map.hidden=!state.walk||isPlan;
    if(!map.hidden)map.querySelector('b').textContent=state.level?.id||'';
    else {transfer.hidden=true;connection=null;walkFrame=null}
    const c=el('context');
    c.hidden=studio;
    c.querySelector('span').textContent=(state.level?.id&&state.mode!=='exterior'?
      state.level.id+'  ':'')+(state.room||'Vista general');
    c.title=c.querySelector('span').textContent+', Explorar la estación';
  }
  let faseVista=null;
  let apartado='portada';
  const hojaObra=()=>fichaObra(layout,faseVista||layout.fase,String(options.date||'').slice(0,10),icon,apartado);
  function populate(data,other,config,departures){
    layout=data;siblings=other;options=config;rows=departures;
    el('sound').hidden=!options.onSound;el('sound').innerHTML=icon(options.sound?'sound-on':'sound-off');
    showCity=!!options.showCity;light=options.lighting||(studio&&!options.recorrido?'day':'auto');
    $('[data-action="quick-plan"]').hidden=config.engine==='canvas2d';
    title();time();tabs();floors();
    el('ver-obra').hidden=!layout?.obra;faseVista=layout?.fase;
  }
  function engine(name,viewer){
    engineKey=name;api=viewer;
    tripKey='';
    if(!viewer)model=null;
    el('engine').textContent=isPlan?'Plano 2D':names[name]||'3D';
  }
  function allow3D(){
    forcePlan=false;
    $('[data-action="plan"]').hidden=false;
    if(isPlan&&loaded)note('Modelo 3D disponible');
  }
  function resetCanvas(){
    dismiss();pick(null);
    if(loaded)ready=new Promise(resolve=>{resolveReady=resolve});
    loaded=false;
    view.classList.add('loading');el('loader').hidden=false;
    const fresh=canvas.cloneNode(false);
    fresh.hidden=false;fresh.width=300;fresh.height=150;
    canvas.replaceWith(fresh);canvas=fresh;
    lastStatus='';
    if(studio)rotate(false);
  }
  function mode(value,forced){
    isPlan=value;forcePlan=!!forced;
    canvas.hidden=value;planCanvas.hidden=!value;
    view.classList.toggle('is-plan',value);
    const b=$('[data-action="plan"]');
    b.hidden=forcePlan;
    b.innerHTML=icon(isPlan?'box':'plan')+'<span>'+(isPlan?'3D':'2D')+'</span>';
    b.title=isPlan?'Volver al modelo 3D':'Abrir plano 2D';
    b.setAttribute('aria-label',b.title);
    $('[data-action="lights"]').hidden=value;
    if(studio)$('[data-action="auto"]').hidden=value;
    if(studio){tripKey='';showTrip()}
    if(isPlan)$('[data-action="board"]').hidden=true;
    el('engine').textContent=value?'Plano 2D':names[engineKey];
    selection.hidden=true;dismiss();tabs();floors();mark();
    (isPlan?planCanvas:canvas).focus({preventScroll:true});
  }
  function update(settings,traffic,world){
    options=settings;rows=traffic;
    if(world)model=world;
    if(studio)title();
    time();
    if(openPanel==='trains'){
      if(boardKey()!==lastSchedule)redrawBoard();
    }
  }
  function status(s){
    state=s;
    if(!layout)return;
    const key=[state.level?.id,state.mode,state.shot,state.room,state.roof,state.walk,isPlan].join('|');
    if(key!==lastStatus){mark();lastStatus=key}
    selection.hidden=true;selected=null;
  }
  function progress(label,n){
    el('load-text').textContent=label;
    $('.loader-track i').style.transform='scaleX('+n+')';
  }
  function loadedView(info){
    if(loaded)return;
    loaded=true;view.classList.remove('loading');el('loader').hidden=true;
    (isPlan?planCanvas:canvas).focus({preventScroll:true});
    resolveReady(info);
  }
  function recupera(){progress('Aligerando la vista',.4)}
  function issue(error,fatal=false){
    if(fatal){
      progress('No se pudo abrir la estación.',1);return;
    }
    el('load-text').textContent='Abriendo el plano interactivo';
  }
  function showLine(trip,active){
    const clock=active&&!isPlan&&trip.clock;
    const board=el('line-board');
    if(!clock){
      if(!board.hidden){el('journey').classList.remove('has-line');board.hidden=true}
      return;
    }
    if(board.hidden){el('journey').classList.add('has-line');board.hidden=false}
    const stop=clock.stop,next=stop||clock.nextStop;
    const seek=el('line-seek');
    if(lastRoute!==clock.axis){
      routeKey='';lastRoute=clock.axis;
      seek.max=String(clock.km);
      routeProfile(el('line-slope'),clock.axis);
    }
    const time=preciseTime(clock.minute);
    const pk=clock.pk.toFixed(2);
    const velocity=Math.round(clock.velocity);
    const key=[pk,time,velocity,clock.speed,clock.limit,trip.terrain,clock.rate,clock.arrived,
      stop?.s,next?.s,clock.playing,trip.station?.layout?.id].join('|');
    if(key===routeKey)return;
    routeKey=key;
    const label=clock.arrived?'Llegada':stop?'Parada':'Próxima parada';
    const dist=Math.max(0,(next?.pk??clock.km)-clock.pk);
    el('line-phase').textContent=label;
    el('line-time').textContent=time;
    el('line-station').textContent=stationName(next?.nombre||options.destination||'Fin de línea');
    el('line-distance').textContent=clock.arrived?'Fin de línea':stop?
      clock.dwell>0?'Sale en '+Math.ceil(clock.dwell)+' s':'En estación':
      dist>=1?dist.toFixed(1).replace('.',',')+' km':Math.round(dist*1000)+' m';
    el('line-pk').textContent='PK '+pk.replace('.',',')+' / '+clock.km.toFixed(1).replace('.',',')+' km';
    const section=trip.section,location=trip.coords;
    const piece=stop&&trip.station?.stop===stop?'Vía '+trip.station.track.n:
      trip.terrain===1?'Túnel':trip.terrain===2?'Viaducto':
      section.vias>1?'Vía doble':'Vía única';
    const elevation=location&&Number.isFinite(location.altitude)?Math.round(location.altitude)+' m':'';
    el('line-structure').textContent=piece+', '+elevation;
    el('line-head').style.left=(100*clock.pk/clock.km)+'%';
    seek.value=String(clock.pk);
    seek.setAttribute('aria-valuetext',el('line-pk').textContent);
    $('[data-action="journey-rate"]').textContent=clock.rate+'×';
    const speed=$('[data-action="journey-speed"]');
    speed.textContent=velocity+' km/h';
    speed.title=speed.ariaLabel='Velocidad objetivo '+clock.speed+' km/h, Límite '+Math.round(clock.limit)+' km/h';
    const actions=el('line-stop');
    const visit=stop?.visitable===true&&typeof options.onStation==='function';
    actions.hidden=!clock.arrived&&!visit;
    actions.querySelector('[data-action="journey-station"]').hidden=!visit;
    actions.querySelector('[data-action="back"]').hidden=!clock.arrived;
  }
  function showTrip(){
    const train=api?.model,trip=train?.journey,active=!!trip?.active;
    const windowView=train?.interiors?.some(v=>v.id.startsWith('ventanilla'));
    showLine(trip,active);
    const key=[isPlan,!!train,active,trip?.playing,trip?.speed,windowView,trip?.clock?.arrived].join('|');
    if(tripKey===key)return;
    tripKey=key;
    view.classList.toggle('travelling',active&&!isPlan);
    $('.credit').hidden=!active||!trip?.clock||isPlan;
    const bar=el('journey');
    bar.hidden=isPlan||!train;
    el('floors').hidden=isPlan||active;
    el('section-title').textContent=active?trip.clock?'Viaje simulado':'Recorrido de muestra':'Material rodante';
    const b=$('[data-action="journey"]');
    b.title=b.ariaLabel=active?'Volver a la exposición':trip?.clock?'Mostrar la línea':'Mostrar recorrido de muestra';
    b.setAttribute('aria-pressed',String(active));
    b.innerHTML=icon(active?'facade':'route')+'<span>'+(active?'Exposición':'En ruta')+'</span>';
    $('[data-action="window"]').hidden=!windowView;
    const play=$('[data-action="journey-play"]');
    play.hidden=!active;
    play.innerHTML=icon(trip?.playing?'pause':'play');
    play.title=play.ariaLabel=trip?.playing?'Pausar el recorrido':trip?.clock?.arrived?'Repetir el viaje':'Reanudar el recorrido';
    const speed=$('[data-action="journey-speed"]');
    speed.hidden=!active;
    if(active&&!trip.clock){
      speed.textContent=trip.speed+' km/h';
      speed.title=speed.ariaLabel='Cambiar velocidad, '+trip.speed+' km/h';
    }
  }
  function showAboard(p){
    const node=el('aboard'),hidden=!p||isPlan;
    if(node.hidden!==hidden)node.hidden=hidden;
    const key=p?[p.name,p.seats,p.value,p.max].join('|'):'';
    if(hidden||key===aboardKey&&choices===p.coaches)return;
    aboardKey=key;
    const slider=el('aboard-seek');
    slider.step=p.seats?'1':'.01';slider.max=String(p.max);slider.value=String(p.value);
    el('aboard-name').textContent=p.name;
    const cars=el('aboard-car');
    if(choices!==p.coaches){
      choices=p.coaches;
      cars.hidden=!(choices?.length>1);
      cars.replaceChildren(...(choices||[]).map((v,i)=>new window.Option(v.name,String(i))));
    }
    if(!cars.hidden)cars.value=String(p.coach);
    slider.setAttribute('aria-valuetext',p.name);
    node.title=p.seats?'Elige coche y mueve el deslizador para cambiar de butaca':'Camina por el pasillo con W y S o la rueda. Mayús y rueda para acercar la vista.';
    const prev=$('[data-action="aboard-prev"]'),next=$('[data-action="aboard-next"]');
    prev.ariaLabel=prev.title=p.seats?'Butaca anterior':'Retroceder un metro';
    next.ariaLabel=next.title=p.seats?'Siguiente butaca':'Avanzar un metro';
    prev.disabled=p.value<=0;next.disabled=p.value>=p.max;
  }
  function frame(data){
    showAboard(!replayState&&data.status?.aboard);
    if(studio){
      showTrip();
      const controls=api?.model?.controls;
      if(!controls)return;
      if(shotsAvailable().join()!==shots.join()){tabs();mark()}
      for(const [key,value] of Object.entries(controls)){
        const button=$('[data-action="'+key+'"]');
        if(!button)continue;
        if(button.hidden!==(value==null))button.hidden=value==null;
        if(value==null)continue;
        const title=key==='cargo'?'Cambiar carga, '+value+' TEU':key==='doors'?(value?'Cerrar puertas':'Abrir puertas'):
          (value?'Bajar pantógrafo':'Subir pantógrafo');
        if(button.title!==title){
          button.title=button.ariaLabel=title;
          if(key!=='cargo')button.setAttribute('aria-pressed',String(value));
        }
      }
      return;
    }
    if(!layout)return;
    const active=data.status,available=active?.interiors||[];
    const carriage=el('carriage');
    const choices=!isPlan&&!replayState&&available.length>0&&active?.train;
    if(carriage.hidden===!!choices)carriage.hidden=!choices;
    if(choices){
      const current=active.inside,cab=$('[data-action="car-cab"]'),room=$('[data-action="car-room"]');
      const onCab=current?.id?.startsWith('cabina');
      const onWindow=current?.id?.startsWith('ventanilla');
      cab.hidden=!available.some(v=>v.id.startsWith('cabina'));
      const windows=available.filter(v=>v.id.startsWith('ventanilla'));
      const view=$('[data-action="car-window"]');
      view.hidden=!windows.length;
      if(windows.length){
        const next=windows[(windows.indexOf(current)+1)%windows.length];
        if(view.dataset.id!==next.id){
          view.dataset.id=next.id;
          view.title=view.ariaLabel='Ver '+next.name;
        }
      }
      if(view.ariaPressed!==String(!!onWindow))view.ariaPressed=String(!!onWindow);
      const platform=$('[data-action="car-platform"]');
      platform.hidden=!current;
      if(cab.ariaPressed!==String(!!onCab))cab.ariaPressed=String(!!onCab);
      if(room.ariaPressed!==String(!!current&&!onCab&&!onWindow))room.ariaPressed=String(!!current&&!onCab&&!onWindow);
      const inside=available.filter(v=>!v.id.startsWith('cabina')&&!v.id.startsWith('ventanilla'));
      room.hidden=!inside.length;
      const next=inside[(inside.indexOf(current)+1)%inside.length];
      if(next&&room.dataset.id!==next.id){
        room.dataset.id=next.id;
        room.title=room.ariaLabel='Ver '+next.name;
        room.querySelector('span').textContent=next.id==='salon'?'Salón':current&&inside.length>1?'Siguiente':next.name;
      }
    }
    if(replayState&&!isPlan){
      const current=data.status,views=current.interiors||[],board=$('[data-action="board"]');
      board.hidden=!views.length||!replayState.visit&&current.train?.row?.key!==replayState.row.key;
      if(!board.hidden){
        const index=views.indexOf(current.inside),next=views[index+1];
        const id=next?.id||'platform',label=!next?'Andén':id.startsWith('cabina')?'Cabina':'Salón';
        const title=next?'Ver desde el tren, '+next.name:'Volver al andén';
        if(board.dataset.id!==id){
          board.dataset.id=id;board.title=board.ariaLabel=title;
          board.innerHTML=icon(!next?'platforms':label==='Cabina'?'cab':'seat',13)+'<span>'+label+'</span>';
        }
      }
    }
    const degrees=180-layout.bearing+data.heading;
    if(!Number.isFinite(lastNeedle)||Math.abs(degrees-lastNeedle)>.17){
      el('needle').setAttribute('transform','rotate('+degrees+' 26 26)');
      lastNeedle=degrees;
    }
    if(!data.status?.walk||isPlan)return;
    walkFrame=data;
    if(isMapped&&!clean)showMap(data.status,data.pose);
    const link=data.status.connection;
    if(link!==connection){
      connection=link;transfer.hidden=!link;
      if(link){
        const label=link.board?'Subir al tren':(link.riding?'Ascensor a ':link.up?'Subir a ':'Bajar a ')+link.dest;
        const via=link.board?link.dest+', '+link.name:link.riding?'Omitir trayecto':featureLabels[link.feature.kind]||'Enlace';
        transfer.innerHTML=icon(link.board?'train':link.up?'up':'down',17)+
          `<span><strong>${esc(label)}</strong><small>${esc(via)}</small></span><kbd>↵</kbd>`;
        transfer.title=transfer.ariaLabel=label+', '+link.name+', '+via;
      }
    }
  }
  function toggleMap(){
    isMapped=!isMapped;
    map.setAttribute('aria-expanded',String(isMapped));
    if(isMapped&&walkFrame)showMap(walkFrame.status,walkFrame.pose,true);
  }
  function replay(value,change){
    const last=replayState;
    replayState=value;
    player.hidden=!value;
    // La hora de visita está siempre en marcha: ocupa una barra fina.
    player.classList.toggle('visit',!!value?.visit);
    view.classList.toggle('replaying',!!value&&!value.visit);
    if(!value)return;
    if(!last||change==='select'||value.visit!==last.visit||value.date!==last.date){
      $('[data-action="board"]').hidden=true;
      const row=value.row;
      const title=el('replay-title');
      el('replay-label').textContent=value.visit?'Hora de visita':'Reproducción';
      title.textContent=value.visit?localDate(value.date):
        'Vía '+row.platform+', '+(value.arrival&&row.origin?'De '+row.origin:row.destination);
      title.title=value.visit?'Reloj independiente de la partida':
        [displayedProduct(row.product,options.date),row.number,row.origin,row.destination].filter(Boolean).join(', ');
      for(const b of player.querySelectorAll('[data-action="replay-prev"],[data-action="replay-next"]')){
        b.hidden=!value.visit&&value.count<=1;
        const prev=b.dataset.action==='replay-prev';
        b.title=b.ariaLabel=value.visit?(prev?'Retroceder 5 min':'Ir al siguiente tren'):(prev?'Tren anterior':'Tren siguiente');
      }
      const stop=$('[data-action="replay-stop"]');
      stop.title=stop.ariaLabel=!value.visit&&options.visiting?'Volver a la hora de visita (Esc)':'Volver a la hora de la partida (Esc)';
      seek.max=value.visit?'1439':'1000';
      seek.setAttribute('aria-label',value.visit?'Hora de la visita':'Posición en la reproducción');
      const phase=$('[data-action="replay-phase"]');
      phase.hidden=!value.phase;
      phase.querySelector('span').textContent=value.arrival?'Llegada':'Salida';
      phase.title=value.arrival?'Ver salida':'Ver llegada';
      phase.setAttribute('aria-label',phase.title);
    }
    if(!last||last.rate!==value.rate)
      $('[data-action="replay-rate"] span').textContent=value.rate+'×';
    if(!last||last.running!==value.running||(last.progress===1)!==(value.progress===1)){
      const button=$('[data-action="replay-toggle"]');
      button.innerHTML=icon(value.running?'pause':value.progress===1?'restart':'play',16);
      button.title=(value.running?'Pausar':value.progress===1?'Repetir':'Continuar')+' (Espacio)';
      button.setAttribute('aria-label',button.title);
    }
    const time=preciseTime(value.minute);
    if(time!==el('replay-time').textContent){
      el('replay-time').textContent=time;
      seek.setAttribute('aria-valuetext',time);
    }
    const progress=value.visit?Math.floor(value.minute):Math.round(value.progress*1000);
    if(Number(seek.value)!==progress)seek.value=String(progress);
  }
  function rotate(value){
    const button=$('[data-action="auto"]');
    if(button)button.setAttribute('aria-pressed',String(!!value));
  }
  function dismiss(){
    if(!openPanel)return false;
    const old=openPanel;
    drawer.hidden=true;openPanel=null;view.classList.remove('drawer-open');
    const control=$('[data-action="'+old+'"][aria-expanded]');
    if(control)control.setAttribute('aria-expanded','false');
    if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
    previousFocus=null;return true;
  }
  // Cada fila de la pantalla es un botón: enseña el tren si está en la estación
  // y, si no, reproduce su llegada o su salida.
  function boardButton(r){
    const index=rows.indexOf(r),place=arrivals?r.origin||'Sin origen indicado':r.destination;
    const here=model?.fleet?.items.some(i=>i.inScene&&i.row.key===r.key);
    const label=[clock(arrivals?r.arrival:r.dep),displayedProduct(r.product,options.date)+' '+(r.number||''),(arrivals?'desde ':'a ')+place,
      r.platform&&'vía '+r.platform,r.delay>0&&'retraso de '+Math.round(r.delay)+' minutos',here?'ver el tren':index<0?'ver el viaje':'reproducir'].filter(Boolean).join(', ');
    return `<button type="button" data-action="${here?'see-row':r.track?'replay-start':'departure'}" data-id="${esc(r.key)}" data-index="${index}" aria-label="${esc(label)}" title="${here?'Ver el tren':index<0?'Ver el viaje':'Reproducir'}"></button>`;
  }
  const boardOptions=({filas,inicio})=>({modo:arrivals?'llegadas':'salidas',ancha:true,...(llega=>({acceso:variosAccesos(layout)?r=>accesoDe(layout,r,llega):null,viaDe:(r,f)=>viaDe(layout,r,f)}))(arrivals),filas,inicio,visibles:Math.min(filas.length,boardFit()),estacion:layout?.name||'',fecha:options.date,minuto:options.minute,reloj:()=>options.minute});
  let dayRows={filas:[],inicio:0};
  const boardFit=()=>filasQueCaben(Math.min(920,innerWidth-44),(root.host?.clientHeight||innerHeight)-(innerWidth<720?330:285));
  // El día entero: los trenes de esta franja con su vía y los demás según el horario.
  function boardRows(){
    let dia=[];
    try{dia=options.getDia?.(options.date,options.minute,arrivals)||[]}
    catch(error){options.onExtensionIssue?.('horarios',error)}
    return dayRows=juntaDia(dia,rows,options.minute,arrivals);
  }
  const boardKey=(q=boardRows())=>[arrivals,!!options.visiting,options.reference,options.source,options.date,q.filas.length,q.inicio,
    ...rows.map((r,i)=>[r.key,r.delay,r.platform,r.track?1:0].join(':'))].join('|');
  drawer.addEventListener('rueda',e=>{const b=drawer.querySelector('.board-now');if(b)b.hidden=e.detail.ahora});
  function redrawBoard(){
    const list=boardRows(),tabs=[...drawer.querySelectorAll('.board-tabs button')];
    if(list.filas.length&&tabs.length&&tabs[1].ariaPressed===String(arrivals)&&
      actualizaTablero(drawer.querySelector('.drawer-body'),boardOptions(list),list.filas.map(boardButton).join(''))){lastSchedule=boardKey(list);return}
    const target=root.activeElement?.dataset.action;
    drawer.innerHTML=schedule();
    if(target&&target.startsWith('board-'))drawer.querySelector('[data-action="'+target+'"]')?.focus({preventScroll:true});
  }
  // Las dos estaciones que comparten vías se cambian desde el propio panel.
  function pareja(){
    const otra=PAREJAS[layout.id];
    if(!otra||typeof options.onAction!=='function')return '';
    const corto={'03216':'Joaquín Sorolla','65000':'Estació del Nord','60000':'Puerta de Atocha','18000':'Atocha Cercanías'};
    return `<div class="board-pair" role="group" aria-label="Estación del panel">${Object.keys(PAREJAS).filter(k=>k===layout.id||k===otra)
      .map(k=>btn('change-station','Ver '+corto[k],'',corto[k],'',`data-id="${k}" aria-pressed="${k===layout.id}"`)).join('')}</div>`;
  }
  function schedule(){
    const list=boardRows();
    lastSchedule=boardKey(list);
    return `<div class="drawer-header board-head">
      <div class="board-tabs" role="group" aria-label="Panel de horarios">
        ${btn('board-departures','Ver salidas','','Salidas','',`aria-pressed="${!arrivals}"`)}
        ${btn('board-arrivals','Ver llegadas','','Llegadas','',`aria-pressed="${arrivals}"`)}
        ${btn('board-now','Volver al próximo tren','','Ahora','board-now','hidden')}
      </div>${pareja()}${small('dismiss','Cerrar pantalla','close')}</div>
      <div class="drawer-body">
      ${list.filas.length?tableroHTML(boardOptions(list),list.filas.map(boardButton).join('')):
        '<p>No hay '+(arrivals?'llegadas':'salidas')+' previstas hoy.</p>'}
      ${typeof options.onAction==='function'?`<div class="board-actions">${btn('timetable','Ver todos los horarios','timetable','Todos los horarios')}${btn('new-service','Crear una línea desde esta estación','new','Nueva línea')}</div>`:''}</div>`;
  }
  function dimensions(points){
    const measures=(points||[]).filter(m=>m.que&&Number.isFinite(m.real)&&Number.isFinite(m.modelo));
    if(!measures.length)return '';
    const notes=new Map(),length=n=>n.toLocaleString('es-ES',{maximumFractionDigits:3});
    const rows=measures.map(({que,real,modelo,fuente,nota})=>{
      let suffix='';
      if(fuente||nota){
        const key=JSON.stringify([fuente,nota]);
        if(!notes.has(key))notes.set(key,{fuente,nota,id:notes.size+1});
        suffix=`<sup>${notes.get(key).id}</sup>`;
      }
      return `<tr><th scope="row">${uiText(que)}${suffix}</th><td>${length(real)}</td><td>${length(modelo)}</td></tr>`;
    }).join('');
    const citations=[...notes.values()].map(({fuente,nota})=>{
      const link=/^https?:\/\//.test(fuente||'')?
        `<a href="${safeLink(fuente)}" target="_blank" rel="noopener noreferrer">Fuente ${icon('out',11)}</a>`:uiText(fuente||'');
      return `<li>${[link,uiText(nota||'')].filter(Boolean).join(', ')}</li>`;
    }).join('');
    return `<details class="dimensions"><summary>Medidas del edificio, ${measures.length} cotas</summary>
      <p class="caption">Comparación en metros. Las medidas tomadas sobre planos o imágenes tienen un margen de error.</p>
      <table><thead><tr><th>Elemento</th><th>Referencia</th><th>Modelo</th></tr></thead><tbody>${rows}</tbody></table>
      ${citations?'<ol>'+citations+'</ol>':''}</details>`;
  }
  function sourceSheet(){
    if(studio){
      const v=model?.stock?.v||vehicleFor(options,options.date);
      const n=model?.stock?.count||v.count;
      const len=model?.stock?.length||(v.single?v.head+(n-1)*(v.car+.32):(n-2)*v.car+2*v.head+(n-1)*.32);
      const format=x=>x.toLocaleString('es-ES',{maximumFractionDigits:2});
      const od=[options.origin,options.destination].filter(Boolean).map(uiText).join(' → ');
      const occupancy=Number.isFinite(options.occupancy)?Math.round(100*Math.max(0,Math.min(options.occupancy,1))):null;
      const journey=[options.number&&'Tren '+uiText(options.number),od].filter(Boolean).join(', ');
      const riders=Number.isFinite(options.onboard)?format(Math.max(0,Math.round(options.onboard)))+' a bordo':'';
      const freight=model?.train?.userData?.teu;
      const seating=model?.train?.userData?.aforo?.();
      const capacity=freight?.capacidad??((n-1)*3);
      const current=freight?.usados??options.teu??Math.round(capacity*(options.occupancy??1));
      const tonnage=Number.isFinite(options.tonnes)&&(!freight||options.teu===current)?', '+format(options.tonnes)+' t':'';
      const local=model?.journey?.station;
      const town=local?.model?.city?.userData;
      const credits=(town?.fuentes||[]).filter(f=>/^https?:\/\//.test(f.url||''));
      const backdrop=local?`<h4>${uiText(local.layout.name)}, Vía ${esc(local.track.n)}</h4>
        <p>La posición de la vía y los andenes procede del mismo plano que la visita a la estación.
        Las calles se dibujan según OpenStreetMap.${town?.procedencia==='volumen'?
          ' El relieve urbano combina cotas de edificios y estimaciones.':town?' La altura de las manzanas es simbólica.':''}</p>
        <div class="references">${credits.map(f=>`<a href="${safeLink(f.url)}" target="_blank" rel="noopener noreferrer">
          <strong>${uiText(f.title)} ${icon('out',13)}</strong><small>${uiText(f.scope)}</small></a>`).join('')}</div>`:'';
      const trip=v.freight?(n-1)+' plataformas, '+current+' de '+capacity+' TEU'+tonnage:
        [riders,occupancy!==null?occupancy+' % de ocupación':''].filter(Boolean).join(', ');
      return header(modelLabel(v.model),'Ficha de material')+
        `<div class="drawer-body"><h3>${esc(displayedProduct(options.product,options.date))}</h3>
        ${journey?'<p>'+journey+'</p>':''}
        ${trip?'<p>'+trip+'</p>':''}
        ${!v.freight&&seating?.capacidad?`<p>${format(seating.plazas)} plazas sentadas${seating.dePie?' y '+format(seating.dePie)+' de pie':''}.
        ${seating.dePie&&occupancy!=null?'En este trayecto se representan '+format(seating.sentados)+' viajeros sentados y '+format(seating.enPie)+' de pie.':''}</p>`:''}
        ${v.freight?'<p>Un TEU equivale a un contenedor de 20 pies. Cada plataforma admite tres. El cambio de carga en esta vista no altera el servicio.</p>':''}
        ${model?.journey?.active?model.journey.clock?
          '<h3>Viaje simulado, '+format(model.journey.km)+' km</h3><p>El itinerario, las paradas y las estructuras siguen la red del juego. Los edificios de estación se incorporan al acercarse a una vía compatible. En los demás casos se representa un andén de referencia. El relieve, la vegetación y las bocas de túnel son recreaciones. La vía elegida, la velocidad y el reloj de esta visita no modifican la partida.</p>'+
          '<p>La gráfica muestra el perfil de elevación. El naranja indica túnel y el azul viaducto. Los trazos blancos señalan las paradas.</p>'+
          backdrop+'<p><a href="'+credit+'" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a></p>':
          '<p>'+esc(model.journey.profile.name)+', Paisaje de muestra adaptado al clima regional. El relieve, la vía y los hitos no reproducen un trayecto topográfico.</p>':''}
        <div class="facts"><div><strong>${n}</strong><span>Vehículos</span></div>
        <div><strong>${format(len)} m</strong><span>Longitud</span></div>
        <div><strong>${format(v.width)} m</strong><span>Anchura</span></div>
        <div><strong>${format(v.height)} m</strong><span>Altura</span></div></div>
        <p>Dimensiones de referencia de la composición representada. Los detalles de carrocería y el acabado son aproximados.</p>
        <p>La fecha de la partida selecciona la librea. Aquí puedes comparar épocas sin modificar la partida.</p>
        ${technical()}</div>`;
    }
    const notes=Array.isArray(layout.notes)?layout.notes.join(' '):layout.notes;
    const sources=layout.sources.filter(s=>/^https?:\/\//.test(s.url||''));
    const city=model?.city?.userData;
    if(city?.fuentes)for(const f of city.fuentes){
      if(/^https?:\/\//.test(f.url||'')&&!sources.some(s=>s.url===f.url))sources.push(f);
    }
    const contextInfo=!city?'':city.procedencia==='volumen'?
      `<p>El relieve representa ${city.cantidad.toLocaleString('es-ES')} volúmenes del entorno. ${Number.isFinite(city.reales)?
        'El '+city.reales+' % de las alturas del conjunto se basa en cotas o recuentos de plantas. Las demás son estimaciones.':''}</p>`:
      '<p>El relieve urbano usa las manzanas de OpenStreetMap con altura simbólica uniforme.</p>';
    const stats=[[layout.levels.length,'Plantas'],[layout.tracks.filter(servesPassengers).length,'Vías de viajeros'],
      [layout.platforms.length,'Andenes'],[layout.rooms.length||layout.halls.length,layout.rooms.length?'Recintos cartografiados':'Espacios']];
    const building=model?.building;
    const views=building?.views?.filter(v=>/^https?:\/\//.test(v.url||''))||[];
    const imagery=views.length?`<h4>Referencias visuales</h4><div class="references">${views.map(v=>
      `<a href="${safeLink(v.url)}" target="_blank" rel="noopener noreferrer"><strong>${uiText(v.name)} ${icon('out',13)}</strong></a>`).join('')}</div>`:'';
    const modelInfo=building?`<p>${building.baked?
      'La luz del edificio combina mapas precalculados con la hora de la partida.':
      'La iluminación del edificio se estima a partir de su geometría y la hora de la partida.'}</p>
      ${dimensions(building.measurements)}`:'';
    const foto=fotoEstacion(layout.id);
    return header('Sobre la estación','')+
      `<div class="drawer-body sobre">${foto?`<div class="sobre-foto">${foto}</div>`:''}
      <div class="facts">${stats.map(([n,s])=>`<div><strong>${n}</strong><span>${s}</span></div>`).join('')}</div>
      <details name="sobre"><summary>${icon('info',18)}Modelo</summary><p>${tierNotes[layout.tier]||tierNotes.rail}</p>${modelInfo}${notes?'<p>'+uiText(notes)+'</p>':''}
      ${contextInfo}${imagery}</details>
      <details name="sobre"><summary>${icon('search',18)}Documentación</summary>
      <div class="references">${sources.map(s=>`<a href="${safeLink(s.url)}" target="_blank" rel="noopener noreferrer">
        <strong>${uiText(s.title||'Documento')}&nbsp;${icon('out',13)}</strong>
        ${s.scope?'<span>'+uiText(s.scope)+'</span>':''}</a>`).join('')}</div>${technical()}</details>
      <p class="caption">Cartografía de <a href="${credit}" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a> bajo ODbL.</p></div>`;
  }
  function technical(){
    return `<h4>Visualización</h4>
      <p>${esc(isPlan?'Plano interactivo en 2D':names[engineKey]+(api?.software?', modo de bajo consumo':''))}. 
      Los acabados y la iluminación se recrean para el juego.</p>
      <div class="links"><a href="${atlas.href}" target="_blank" rel="noopener">Materiales, Poly Haven CC0 ${icon('out',12)}</a>
      <a href="${threeLicence.href}" target="_blank" rel="noopener">Three.js r188, MIT ${icon('out',12)}</a></div>`;
  }
  function stationSheet(){
    if(studio||siblings.length<2)return sourceSheet();
    const por=porHoja(141,innerWidth<720?2:3,-115);
    return header('Estaciones','')+
      `<div class="drawer-body">${hojas('hermanas',siblings,por,s=>{const f=fotoEstacion(s.id);return `<button type="button" class="hermana" data-action="change-station" data-id="${esc(s.id)}" aria-pressed="${s.id===layout.id}" title="${esc(s.name)}"><span>${f||icon('facade',40)}</span><b>${esc(stationName(s.name).replace(/^(Madrid|Barcelona|València|Sevilla|Zaragoza)[ -](?=\S{4})/,''))}</b></button>`},'hermanas')}
        ${btn('sources','Ver documentación','info','Sobre la estación','wide light')}</div>`;
  }
  // Páginas dentro de una ficha: caben las que caben y el resto pasa de hoja.
  const vueltas={};
  const porHoja=(alto,columnas,otros=0)=>Math.max(2,Math.floor(((root.host?.clientHeight||innerHeight)-452-otros)/alto))*columnas;
  function hojas(grupo,lista,por,pinta,cls=''){
    const t=Array.from({length:Math.max(1,Math.ceil(lista.length/por))},(_,i)=>lista.slice(i*por,i*por+por)),n=Math.min(vueltas[grupo]||0,t.length-1);
    return `<div data-hojas="${grupo}">${t.map((q,i)=>`<div class="${cls}"${i===n?'':' hidden'}>${q.map(pinta).join('')}</div>`).join('')}</div>${t.length>1?`<div class="pasa" data-grupo="${grupo}" data-total="${t.length}">${small('hoja','Anterior','prev','data-id="-1"')}<output>${n+1} de ${t.length}</output>${small('hoja','Siguiente','right','data-id="1"')}</div>`:''}`;
  }
  function pasaHoja(b){
    const c=b.closest('.pasa'),g=c.dataset.grupo,t=+c.dataset.total,n=vueltas[g]=(Math.min(vueltas[g]||0,t-1)+ +b.dataset.id+t)%t;
    c.querySelector('output').textContent=n+1+' de '+t;
    [...drawer.querySelector(`[data-hojas="${g}"]`).children].forEach((x,i)=>{x.hidden=i!==n});
  }
  let apartadoLugar='';
  function locations(){
    const here=state?.level?.id;
    const types={check:'security',gate:'security',ticket:'ticket',info:'info',
      metro:'metro',lift:'lift',escalator:'up',stairs:'up',garden:'garden'};
    const signo=(r,kind)=>{
      if(kind==='room')return 'hall';
      if(kind==='view')return 'camera';
      if(types[r.kind])return types[r.kind];
      const n=matchText(r.name);
      return /aseo|bano|lavabo/.test(n)?'toilet':/cafe|restaur|bar\b|gastro|comida/.test(n)?'food':/tienda|local|comerc|kiosco|libreria|farmacia/.test(n)?'shop':/taquilla|billete|venta/.test(n)?'ticket':/acceso|salida|puerta|entrada/.test(n)?'door':/aparca|parking/.test(n)?'parking':/bus/.test(n)?'bus':/ascensor/.test(n)?'lift':/escalera/.test(n)?'up':'pin';
    };
    const place=([r,index,kind])=>{
      const name=r.name||featureLabels[r.kind]||'Espacio',label=name+(r.to?', '+r.to:'');
      return btn('place',label,signo(r,kind),label,'lugar',`data-kind="${kind}" data-index="${index}" data-floor="${esc(r.level)}"`);
    };
    const ancho=root.host?.clientWidth||innerWidth,columnas=ancho<720?1:ancho<1000?2:3,carril=Math.floor((columnas*275-40)/48),levels=[...layout.levels].sort((a,b)=>b.y-a.y);
    const vistas=isPlan?[]:(model?.building?.views||[]).map((v,i)=>[v,i,'view']);
    const secciones=levels.map(l=>{
      const names=new Set(),features=l.features.filter(f=>{
        const key=f.name+'|'+f.to;
        if(names.has(key))return false;
        names.add(key);return true;
      });
      const tracks=l.tracks.map(t=>btn('place',
        'Vía '+t.n+(t.projected?' en proyecto':t.historical?' histórica':''),'',String(t.n),
        'rail-key'+(t.projected||t.historical?' inactive':''),
        `data-kind="track" data-index="${layout.tracks.indexOf(t)}" data-floor="${esc(l.id)}"`)).join('');
      const sitios=[...l.halls.map(h=>[h,layout.halls.indexOf(h),'room']),...features.map(f=>[f,f.fid,'feature']),
        ...l.rooms.filter(r=>!l.features.some(f=>f.name===r.name)).sort((a,b)=>a.name.localeCompare(b.name,'es',{numeric:true})).map(r=>[r,r.index,'zone'])];
      return [l.id,l.name,`${tracks?`<div class="rail-keys">${icon('platforms',22)}${tracks}</div>`:''}${hojas('planta-'+l.id,sitios,porHoja(56,columnas,tracks?Math.ceil(l.tracks.length/carril)*48+14:0),place,'lugares')}`];
    });
    if(vistas.length)secciones.unshift(['vistas','Vistas',hojas('vistas',vistas,vistas.length<=porHoja(56,columnas,-94)?vistas.length:porHoja(56,columnas,-42),place,'lugares')]);
    if(!secciones.some(q=>q[0]===apartadoLugar))apartadoLugar=state?.mode!=='exterior'&&secciones.some(q=>q[0]===here)?here:secciones[0]?.[0];
    const search=layout.features.length+layout.tracks.length+layout.rooms.length>7;
    return header('Explorar','')+
      (search?`<label class="place-search">${icon('search',20)}
         <input type="search" id="find-place" placeholder="Vía, sala o servicio" aria-label="Buscar en la estación" autocomplete="off"></label>`:'')+
      `<div class="drawer-body places">
        <div id="all-places"><div class="fichas" role="group" aria-label="Plantas">${secciones.map(([id,nombre])=>btn('place-tab',nombre,id==='vistas'?'camera':'',id==='vistas'?'Vistas':id,'',`data-id="${esc(id)}" aria-pressed="${id===apartadoLugar}"`)).join('')}</div>
        ${secciones.map(([id,nombre,html])=>`<section data-seccion="${esc(id)}"${id===apartadoLugar?'':' hidden'}>${id==='vistas'?'':`<div class="planta-alto"><h3>${esc(nombre)}</h3>${btn('level','Ver '+nombre,'cut','Ver planta','',`data-id="${esc(id)}"`)}</div>`}${html}</section>`).join('')}</div>
        <div id="found" class="lugares" aria-live="polite" hidden></div></div>`;
  }
  function filterPlaces(){
    const field=el('find-place'),all=el('all-places'),results=el('found');
    const q=matchText(field.value),terms=q.split(' ');
    all.hidden=!!q;results.hidden=!q;results.replaceChildren();
    if(!q)return;
    const source=all.querySelectorAll('[data-action="place"]');
    for(const place of source){
      const label=place.getAttribute('aria-label');
      const level=place.dataset.floor;
      const plain=matchText(level+' '+label);
      if(!terms.every(word=>/^\d+$/.test(word)?plain.split(' ').includes(word):plain.includes(word)))continue;
      const result=place.cloneNode(true);
      result.className='lugar';
      result.innerHTML=`<b>${esc(level)}</b><span>${esc(label)}</span>`;
      if(results.children.length>=porHoja(56,innerWidth<720?1:innerWidth<1000?2:3,-94))break;
      results.appendChild(result);
    }
    if(!results.children.length)results.innerHTML='<p class="caption">Sin resultados</p>';
    results.parentElement.scrollTop=0;
  }
  function cleanView(value){
    dismiss();pick(null);
    clean=value;
    view.classList.toggle('clean',clean);
    $('.restore').hidden=!clean;
    (isPlan?planCanvas:canvas).focus({preventScroll:true});
  }
  function illumination(){
    const modes=[['day','daylight','Día'],['sunset','sunset','Tarde'],['night','moon','Noche']];
    if(!studio||options.recorrido)modes.unshift(['auto','clock',studio?'Trayecto':'Hora']);
    const quality=options.quality||'auto';
    const chosen=api?.detailed?'Alta':'Ligera';
    const N=[['low','Ligera'],['auto','Auto'],['high','Alta']],i=Math.max(0,N.findIndex(q=>q[0]===quality));
    return header('Luz',(!studio||options.recorrido)&&Number.isFinite(options.temperature)?`${options.kind||''}, ${Math.round(options.temperature)} °C`:'')+
      `<div class="drawer-body"><div class="luces" role="group" aria-label="Luz">${modes.map(([key,symbol,label])=>btn('light',label,symbol,label,'luz',
        `data-id="${key}" aria-pressed="${key===light}"`)).join('')}</div>
        ${api?.hasCity&&!studio?`<button type="button" class="llave" data-action="city" role="switch" aria-checked="${showCity}" aria-pressed="${showCity}">${icon('city',24)}<span>Edificios del entorno</span><i></i></button>`:''}
        <div class="calidad" role="group" aria-label="Calidad gráfica"><span>Detalle<output>${N[i][1]}${quality==='auto'?', '+chosen.toLowerCase():''}</output></span><div>${N.map(([key,label])=>`<button type="button" data-action="quality" data-id="${key}" aria-pressed="${key===quality}" aria-label="Detalle: ${label}" title="${label}"><i></i></button>`).join('')}</div></div>
        ${btn('clean','Ocultar controles (H)','clean','Vista limpia','wide light')}
      </div>`;
  }
  function help(){
    const dedos=matchMedia('(pointer:coarse)').matches,D=dedos?'Dedo':'',andar=!studio&&!isPlan;
    const gestos=isPlan?[['arrastrar','Mover'],['acercar','Acercar'],['pulsar','Consultar']]:
      [['girar','Girar'],['mover','Mover'],['acercar','Acercar'],['pulsar','Consultar']];
    const vistas=`1 a ${shots.length}`,teclas=dedos?[]:[...(andar?[[['W','A','S','D'],'Andar'],[['Mayús'],'Correr'],[['Intro'],'Cambiar de planta'],[['M'],'Plano']]:isPlan?[]:[[['W','A','S','D'],'Mover']]),
      ...(isPlan?[]:[[['Q','E'],'Girar'],[[vistas],'Vistas']]),...(studio?[]:[[['L'],'Explorar']]),[['H'],'Ocultar controles'],[['Esc'],'Volver']];
    return header('Controles','')+`<div class="drawer-body"><div class="gestos">${gestos.map(([g,n])=>`<figure>${GESTOS[g+D]}<figcaption>${n}</figcaption></figure>`).join('')}${dedos&&andar?`<figure>${GESTOS.palanca}<figcaption>Andar</figcaption></figure>`:''}</div>
      ${teclas.length?`<dl class="teclas">${teclas.map(([k,n])=>`<div><dt>${k.map(t=>tecla(esc(t),t.length>1)).join('')}</dt><dd>${n}</dd></div>`).join('')}</dl>`:''}
      ${btn('sources','Ver fuentes y modelos','info',studio?'Ficha de material':'Sobre la estación','wide light')}</div>`;
  }
  function toggle(panel,refresh=false){
    if(openPanel===panel&&!refresh){dismiss();return}
    if(!refresh){
      dismiss();previousFocus=root.activeElement;selection.hidden=true;
    }
    openPanel=panel;drawer.dataset.panel=panel;
    drawer.innerHTML=({trains:schedule,sources:sourceSheet,'station-menu':stationSheet,lights:illumination,locations,help,obra:hojaObra})[panel]();
    drawer.hidden=false;view.classList.add('drawer-open');
    drawer.setAttribute('aria-label',drawer.querySelector('h2')?.textContent||'Opciones');
    const control=$('[data-action="'+panel+'"][aria-expanded]');
    if(control)control.setAttribute('aria-expanded','true');
    if(!refresh){
      const autoFocus=panel==='locations'&&matchMedia('(pointer:fine)').matches&&el('find-place');
      (autoFocus||drawer.querySelector('button'))?.focus({preventScroll:true});
    }
  }
  function pick(detail){
    if(!detail||studio){selection.hidden=true;selected=null;return}
    dismiss();selected=detail;let title='',subtitle='',commands='',symbol='pin';
    const {feature:f,room:r,train:t,track:k}=detail;
    if(f){
      title=f.name;subtitle=(featureLabels[f.kind]||'Servicio')+', '+f.level;symbol=f.kind==='check'?'security':'pin';
      commands=btn('inspect','Encuadrar servicio','eye','Acercar','wide');
      if(f.to&&layout.byId.has(f.to))
        commands+=btn('level','Ir a '+f.to,'overview',f.to,'wide primary',`data-id="${esc(f.to)}"`);
    }else if(t){
      title=displayedProduct(t.row.product,options.date)+' '+t.row.number;
      subtitle='Vía '+t.track.n+', '+(t.row.last||t.row.arrivalOnly?'llega de '+t.row.origin:t.row.destination);
      if(Number.isFinite(t.row.onboard))subtitle+=', '+Math.round(t.row.onboard).toLocaleString('es-ES')+' a bordo';
      commands=btn('inspect','Acercar al tren','eye','Ver tren','wide');
      if(t.row.id!==undefined&&options.onSelectTrain)commands+=btn('train-detail',
        'Abrir servicio','train','Servicio','wide primary');
      symbol='train';
    }else if(r){
      title=r.name;subtitle=r.level+', '+(r.area?Math.round(r.area).toLocaleString('es-ES',{useGrouping:'always'})+' m²':Math.round(r.w)+' × '+Math.round(r.d)+' m');
      commands=btn('inspect','Encuadrar sala','eye','Acercar','wide');symbol='hall';
    }else if(k){
      title='Vía '+k.n;subtitle=k.projected?'En proyecto':k.historical?'Trazado histórico':k.passenger===false?'Vía de paso':k.through?'Vía pasante':'Vía terminal';
      const gauges=trackWidths(k);
      if(gauges.length)subtitle+=', '+gauges.join(' / ')+' mm';
      if(servesPassengers(k))commands=btn('trains','Consultar salidas','clock','Salidas','wide');
      symbol='platforms';
    }
    selection.innerHTML=`<div class="selection-title">${icon(symbol,22)}<div><strong>${esc(title)}</strong><small>${esc(subtitle)}</small></div>
      ${small('unpick','Cerrar selección','close')}</div><div class="inline-actions">${commands}</div>`;
    selection.hidden=false;
  }
  function act(b){
    const {action:a,id,shot,index}=b.dataset;
    if(a==='back')return route('close');
    if(a==='quick-plan')return focus('plan');
    if(a==='journey'){
      if(b.disabled)return;
      b.disabled=true;
      if(!api?.model?.journey)note('Preparando el paisaje');
      Promise.resolve(route('journey')).then(changed=>{
        if(!changed||signal.aborted)return;
        const trip=api?.model?.journey;
        note(trip?.active?trip.clock?'Reproducción independiente de la partida':trip.profile.name+', Paisaje de muestra':'Nave de exposición');
        showTrip();
      }).catch(()=>note('No se pudo preparar el recorrido.')).finally(()=>{b.disabled=false});
      return;
    }
    if(a==='aboard-prev'||a==='aboard-next'){
      const p=api.status?.aboard;
      if(p)route('aboard',p.value+(a==='aboard-prev'?-1:1));
      return;
    }
    if(a.startsWith('journey-')){
      route(a);
      if(signal.aborted)return;
      if(a==='journey-speed'&&api.model?.journey?.clock)note('Velocidad objetivo, '+api.model.journey.speed+' km/h');
      showTrip();return;
    }
    if(a==='window'){
      dismiss();focus('ventanilla');
      if(state?.inside)note(state.inside.name+', Arrastra para mirar alrededor');
      return;
    }
    if(a==='dismiss')return dismiss();
    if(a==='hoja')return pasaHoja(b);
    if(a==='place-tab'){
      apartadoLugar=id;
      for(const t of drawer.querySelectorAll('[data-action="place-tab"]'))t.setAttribute('aria-pressed',String(t.dataset.id===id));
      for(const q of drawer.querySelectorAll('[data-seccion]'))q.hidden=q.dataset.seccion!==id;
      return;
    }
    if(a==='unpick')return pick(null);
    if(a==='board-now'){drawer.querySelector('tablero-estacion')?.ahora?.();return}
    if(a==='board-arrivals'||a==='board-departures'){
      arrivals=a==='board-arrivals';redrawBoard();return;
    }
    if(a==='board'||a.startsWith('car-')){
      const current=api?.status,views=current?.interiors||[];
      if(a==='car-platform'&&current?.entered){
        route('disembark');canvas.focus({preventScroll:true});return;
      }
      const shot=a==='car-cab'?views.find(v=>v.id.startsWith('cabina'))?.id:
        a==='car-platform'||id==='platform'?null:id;
      const key=replayState?.row?.key??current?.train?.row?.key;
      if(!key)return;
      focus('train',{train:key,inside:shot,replay:!!replayState?.row,arrival:replayState?.arrival});
      if(state?.inside)note(state.inside.name+', Arrastra para mirar alrededor');
      canvas.focus({preventScroll:true});
      return;
    }
    if(a.startsWith('replay-')){
      const key=rows[Number(index)]?.key;
      if(a==='replay-start'||a==='replay-visit'){dismiss();pick(null)}
      if(!transport(a.slice(7),{key,arrival:arrivals}))note('No hay trenes asignados a una vía.');
      (isPlan?planCanvas:canvas).focus({preventScroll:true});
      return;
    }
    if(a==='map')return toggleMap();
    if(a==='transfer'){
      const link=connection;
      pick(null);dismiss();
      if(link)route('transfer',link);
      canvas.focus({preventScroll:true});
      return;
    }
    if(a==='clean')return cleanView(!clean);
    if(['trains','lights','help','sources','station-menu','locations'].includes(a))return toggle(a);
    if(a==='place'){
      const kind=b.dataset.kind;
      const value=({room:layout.halls,zone:layout.rooms,view:model?.building?.views,
        feature:layout.features,track:layout.tracks})[kind]?.[Number(index)];
      if(!value)return;
      if(kind==='zone'){dismiss();focus('room',{room:value});return pick({room:value})}
      if(kind==='view'){dismiss();return focus('view',{id:value.id})}
      dismiss();focus(kind,{[kind]:value});
      if(kind==='track'||kind==='feature'&&value.to)pick({[kind]:value,kind});
      return;
    }
    if(a==='light'){light=id;route('light',id);return toggle('lights',true)}
    if(a==='city'){showCity=!showCity;route('city',showCity);return toggle('lights',true)}
    if(a==='cargo'){
      const payload=route('cargo');
      if(payload)note('Carga de muestra, '+payload.usados+' de '+payload.capacidad+' TEU');
      return;
    }
    if(a==='sound'){b.innerHTML=icon(route('sound')?'sound-on':'sound-off');return}
    if(a==='doors'||a==='pantograph'){
      const value=route(a);
      note(a==='doors'?(value?'Apertura de puertas':'Cierre de puertas'):
        (value?'Elevación del pantógrafo':'Descenso del pantógrafo'));
      return;
    }
    if(a==='quality'){
      dismiss();
      if((options.quality||'auto')!==id)route('quality',id);
      return;
    }
    if(a==='obra'){apartado='portada';return toggle('obra')}
    if(a==='obra-apartado'||a==='obra-foto'){
      if(a==='obra-foto'){faseVista=id;apartado='fases'}else apartado=id;
      toggle('obra',true);drawer.querySelector('.pestanas [aria-current=page]')?.focus({preventScroll:true});return;
    }
    if(a==='obra-fase'){faseVista=id;toggle('obra',true);drawer.querySelector(`[data-action="obra-fase"][data-id="${id}"]`)?.focus({preventScroll:true});return}
    if(a==='obra-ver'){dismiss();return route('fase',id)}
    if(a==='change-station'){
      if(layout.id!==id)route(a,id);dismiss();return;
    }
    if(a==='departure'||a==='see-row'){
      const row=rows[Number(index)]||dayRows.filas.find(r=>r.key===id);if(!row)return;
      if(a==='departure'&&options.onSelectTrain&&row.id!==undefined)route('select-train',row.id);
      else {
        dismiss();focus('train',{train:row.key,track:row.platform});
      }
      return;
    }
    if(a==='inspect'){
      const item=selected;if(!item)return;
      pick(null);
      return focus(item.train?'train':item.feature?'feature':'room',item);
    }
    if(a==='train-detail'&&selected?.train)return route('select-train',selected.train.row.id);
    if(a==='era'||a==='legacy'||a==='modern'){
      const next=a==='era'?!newLook(options.date):a==='modern';
      return route('update',{date:next?'2027-01-01':'2026-12-31'});
    }
    dismiss();pick(null);
    if(a==='shot'){
      focus(shot);
      if(studio&&state?.inside){
        const more=api.model.interiors.filter(q=>!q.id.startsWith('ventanilla')&&(shot==='cabina')===q.id.startsWith('cabina')).length>1;
        note(state.inside.name+(more?', Pulsa de nuevo para otra vista':', Arrastra para mirar alrededor'));
      }
      return;
    }
    if(a==='level')return focus(id);
    if(a==='plan')return focus(isPlan?'3d':'plan');
    if(a==='step')return;
    route(a);
  }
  on(root,'input',e=>{
    if(e.target.id==='find-place')filterPlaces();
    if(e.target===seek)transport('seek',{value:Number(seek.value)/Number(seek.max)});
    if(e.target.id==='line-seek')route('journey-seek',Number(e.target.value));
    if(e.target.id==='aboard-seek')route('aboard',Number(e.target.value));
    if(e.target.id==='aboard-car'){
      const p=api.status.aboard,from=p?.coaches?.[p.coach],to=p?.coaches?.[Number(e.target.value)];
      if(from&&to)route('aboard',Math.min(to.last,to.first+p.value-from.first));
    }
  },signal);
  on(root,'click',e=>{
    const b=e.target.closest?.('[data-action]');
    if(b)act(b);
    else if(!e.target.closest?.('#drawer')&&openPanel)dismiss();
  },signal);
  on(root,'pointerdown',e=>{
    const pad=e.target.closest?.('#walkpad');
    if(!pad)return;
    e.preventDefault();pad.setPointerCapture?.(e.pointerId);steps.set(e.pointerId,pad);lean(e);
  },signal);
  const lean=e=>{
    const pad=steps.get(e.pointerId);if(!pad)return;
    const r=pad.getBoundingClientRect(),R=r.width*.36;
    let x=(e.clientX-r.left-r.width/2)/R,y=(e.clientY-r.top-r.height/2)/R;
    const m=Math.hypot(x,y);if(m>1){x/=m;y/=m}
    el('lever').style.transform=`translate(${x*R}px,${y*R}px)`;pad.classList.toggle('run',m>.94);
    route('lever',m<.12?{x:0,y:0}:{x,y:-y});
  };
  on(root,'pointermove',lean,signal);
  const release=e=>{
    const pad=steps.get(e.pointerId);if(!pad)return;
    steps.delete(e.pointerId);pad.classList.remove('run');el('lever').style.transform='';route('lever',{x:0,y:0});
  };
  // Mantener pulsado es caminar o girar: nunca el menú del navegador.
  for(const name of ['contextmenu','selectstart','dragstart'])on(root,name,e=>{
    if(!e.target.closest?.('input,textarea,.drawer'))e.preventDefault();
  },signal);
  for(const name of ['pointerup','pointercancel','lostpointercapture'])on(root,name,release,signal);
  on(window,'keydown',e=>{
    if(root.host.closest('[inert]')||root.querySelector('.refit[open]')||signal.aborted||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||!view.isConnected)return;
    if(e.code==='Escape'){
      e.preventDefault();e.stopPropagation();
      if(clean)return cleanView(false);
      if(dismiss())return;
      if(selected)return pick(null);
      if(state?.inside&&!studio&&!isPlan){
        focus('train',{train:state.train?.row?.key,replay:!!replayState?.row,arrival:replayState?.arrival});
        return;
      }
      if(replayState)return transport('stop');
      if(state?.walk&&!isPlan)return focus('cut');
      return route('close');
    }
    if(e.code==='Enter'&&openPanel==='locations'&&root.activeElement===el('find-place')){
      e.preventDefault();
      if(el('find-place')?.value)el('found').querySelector('button')?.click();
      return;
    }
    if(!loaded||openPanel)return;
    if(root.activeElement===el('aboard-car')||
      root.activeElement===el('aboard-seek')&&/^Arrow|^(End|Home|PageUp|PageDown)$/.test(e.code))return;
    if(studio&&api?.model?.journey?.active&&!isPlan){
      const slider=root.activeElement===el('line-seek');
      if(slider&&/^Arrow|^(End|Home|PageUp|PageDown)$/.test(e.code))return;
      if(e.code==='Space'&&(slider||root.activeElement===canvas||!root.activeElement)){
        e.preventDefault();if(!e.repeat){route('journey-play');showTrip()}return;
      }
    }
    if(replayState&&e.code==='Space'&&(!root.activeElement||[canvas,planCanvas,seek].includes(root.activeElement))){
      e.preventDefault();if(!e.repeat)transport('toggle');return;
    }
    if(root.activeElement===seek&&replayState&&/^Arrow|^(End|Home|PageUp|PageDown)$/.test(e.code))return;
    if(e.code==='KeyM'&&state?.walk&&!isPlan){e.preventDefault();return toggleMap()}
    if((e.code==='Enter'||e.code==='NumpadEnter')&&state?.walk&&connection&&!isPlan&&!e.repeat&&
       (root.activeElement===canvas||root.activeElement===transfer)){
      e.preventDefault();return act(transfer);
    }
    if(e.code==='KeyH'){e.preventDefault();return cleanView(!clean)}
    if(clean&&e.code==='KeyL')cleanView(false);
    if(/^Digit[1-9]$/.test(e.code)){
      const key=shots[Number(e.code[5])-1];if(key){e.preventDefault();focus(key)}return;
    }
    if(e.code==='Home'){e.preventDefault();return focus('home')}
    if(e.code==='KeyL'&&!studio){e.preventDefault();return toggle('locations')}
    if(e.key==='+'||e.key==='='||e.key==='-'){e.preventDefault();return route(e.key==='-'?'zoom-out':'zoom-in')}
    if(e.key==='?'){e.preventDefault();return toggle('help')}
    if(e.code==='KeyP'&&!forcePlan){e.preventDefault();return focus(isPlan?'3d':'plan')}
    if(route('keydown',e.code)){e.preventDefault();e.stopPropagation()}
  },signal);
  on(window,'keyup',e=>route('keyup',e.code),signal);
  function dispose(){clearTimeout(noticeTimer);resolveReady({disposed:true})}
  return {get canvas(){return canvas},planCanvas,styles,get ready(){return ready},resetCanvas,populate,engine,allow3D,mode,status,update,replay,pick,frame,rotate,
    progress,loaded:loadedView,issue,recupera,dispose};
}
