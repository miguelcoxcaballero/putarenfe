import {vista} from '../complementos/memoria.js';
import {cargoPanel} from './mercancias.js';
import {lookup,stations,place,management,cromo,ponDetalladas} from './estaciones-menus.js';
import {angosta,grafica} from './estaciones-dibujos.js';
import {vacio,pista} from './piezas.js';
import {localWeather,normals} from './tiempo.js';
import {file,unproject,clamp,coordinates,distance} from './geo.js';
import {shortName,addDays,referenceDay,stationId} from './catalogo.js';
import {board,serviceDepartures,tablonDelDia,visitBoard,visitDayBoard,visitPasos} from './circulacion.js';
import {productName,STOCK,trainColor} from './material.js';
import {stationSnapshot,assumeStation,manageStation} from './terminales.js';
import {resolveStation,simulateTraffic} from '../estaciones/layout.js';
import {tableroHTML,actualizaTablero} from '../complementos/pantallas/adif.js';
import {accesoDe,variosAccesos,viaDe} from '../complementos/pantallas/accesos.js';
import {juntaDia} from '../complementos/pantallas/dia.js';
import {abreFaja} from './carga.js';
import * as S from '../complementos/estacion-viva/index.js';
import {$,$$,icon,esc,ib,btn,row,tabs,sub,blurb,field,checked,selected,options,clock,readTime,date,money,signed,pct,num,short,setText,notice,progress,metric,ratio,pair,empty,color,disabled,labelMonth,distanceLabel,euro,initial} from './ui.js';

const tag=label=>`<span class="tag">${esc(label)}</span>`;
const kind=n=>n.cargo?'container':n.kind==='city'?'building-2':n.kind==='town'?'map-pin':n.kind==='new'?'map-pin-plus':n.plan?'box':'train-front';
const code=n=>n.code?', '+n.code:'';
const label=n=>n.cargo?'Terminal de mercancías':n.kind==='city'?n.stations.length+(n.stations.length===1?' estación, ':' estaciones, ')+short(n.population)+' hab.':n.kind==='town'?'Núcleo, '+num(n.population)+' habitantes':n.kind==='new'?'Estación de tu red':'Estación'+code(n);
export function finder(action,{filter='all',placeholder='Buscar ciudad o estación',id='',value='',inline=false,limit=9,label=''}={}){
  return `<div class="finder ${inline?'inline':''}">
    ${label?'<label for="'+esc(id||'find-'+action)+'">'+esc(label)+'</label>':''}
    <div class="finder-field">${icon('search',17)}
    <input type="search" autocapitalize="off" autocomplete="off" spellcheck="false" aria-label="${esc(label||placeholder)}" enterkeyhint="search" data-find="${action}" data-filter="${filter}" data-limit="${limit}" id="${esc(id||'find-'+action)}" value="${esc(value)}" placeholder="${esc(placeholder)}"></div>
    <div class="finder-results" hidden></div></div>`;
}
const searchRow=(action,n)=>row(action,n.id,n.name,label(n),kind(n),n.plan?tag('3D'):'');
// En el álbum, la lupa y el patio, lo encontrado son estampas.
const cromado=el=>!!el.closest('.panel-lookup,.panel-stations,.panel-cargo');
export function results(g,el){
  if(!el)return;
  const needle=el.value.trim(),box=el.closest('.finder'),output=$('.finder-results',box),action=el.dataset.find;
  box.closest('#sheet.editing')?.classList.toggle('searching',!!needle);
  if(!needle){output.hidden=true;output.replaceChildren();if(box.classList.contains('inline'))$('#default-find')?.removeAttribute('hidden');return}
  const items=g.cat.search(needle,{filter:el.dataset.filter,state:g.s,limit:Number(el.dataset.limit)||10});
  const found=items.length?items.map(n=>cromado(el)?cromo(action,n):searchRow(action,n)).join(''):cromado(el)?vacio('lupa','Sin resultados'):empty('Sin coincidencias','','search');
  output.innerHTML=found;output.hidden=false;
  if(box.classList.contains('inline'))$('#default-find')?.setAttribute('hidden','');
  output.scrollTop=0;
  // En pantallas bajas los resultados quedaban debajo del pie de la ficha.
  const body=box.closest('.panel-body')?.getBoundingClientRect(),over=body?output.getBoundingClientRect().bottom+8-body.bottom:0;
  if(over>0)box.closest('.panel-body').scrollTop+=Math.min(over,box.getBoundingClientRect().top-body.top-8);
}
export function enter(g,el){
  if(!el.dataset.find)return false;
  const b=$('.finder-results:not([hidden]) button',el.closest('.finder'));if(b)b.click();else results(g,el);
  return true;
}
export function closeSearch(){
  let any=false;
  for(const node of $$('.finder:not(.inline) .finder-results:not([hidden])')){
    node.hidden=true;any=true;
  }
  return any;
}
export function input(g,el,value,finished){
  if(el.dataset.find&&!finished){results(g,el);return true}
  if(el.dataset.palanca){
    // Palanca con muescas: se mueve mientras se arrastra y se aplica al soltar.
    const i=+el.value,caja=el.closest('.es-regla'),nombre=el.dataset.nombres.split('|')[i],k=el.dataset.palanca,v=el.dataset.valores.split('|')[i];
    caja.style.setProperty('--v',(i/+el.max).toFixed(4));setText($('output',caja),nombre);el.setAttribute('aria-valuetext',nombre);
    if(finished){manageStation(g.sim,g.page.id,'policy',{[k]:['limpieza','renta'].includes(k)?Number(v):v});g.changed()}
    return true;
  }
  if(el.dataset.policy&&finished){
    const k=el.dataset.policy;
    const v=['limpieza','renta'].includes(k)?Number(value):value;
    manageStation(g.sim,g.page.id,'policy',{[k]:v});
    g.changed();return true;
  }
  return false;
}
// Estaciones con modelo propio y luz calculada. Encabezan la lista de visitas.
const detailed=new Set();
ponDetalladas(n=>detailed.has(String(n.plan?.id)));
if(typeof document!=='undefined')fetch(new URL('../complementos/estaciones3d/modelos/indice.json',import.meta.url))
  .then(r=>r.ok?r.json():null).then(d=>{for(const id of Object.keys(d?.estaciones||{}))detailed.add(id)}).catch(()=>{});
export function planNode(cat,p){
  return cat.byCode[p.id]||cat.stations.find(n=>n.plan?.id===p.id)||cat.node(stationId(p.id))||null;
}
// El tablón de la ficha es el mismo que cuelga en la estación 3D. La vía sale del
// mismo reparto que usa la visita, así que coincide al entrar.
// Lengua propia en la megafonía, según la provincia del municipio más cercano.
const LENGUAS={ca:['08','17','25','43'],va:['03','12','46'],gl:['15','27','32','36'],eu:['01','20','48']};
export function lenguaDe(cat,n){
  if(!Number.isFinite(n?.lon))return null;
  const prov=String(cat.towns.near([n.lon,n.lat],25)[0]?.row[5]||'').slice(0,2);
  return Object.keys(LENGUAS).find(k=>LENGUAS[k].includes(prov))||null;
}
const plans=new Map();
function platforms(g,id,data){
  const plan=g.cat.node(id,g.s)?.kind==='city'?null:g.cat.plan(id,g.s);
  if(!plan)return null;
  let q=plans.get(plan.id);
  if(!q){
    plans.set(plan.id,q={});
    resolveStation({station:plan.id}).then(r=>{q.layout=r.layout;refreshBoard(g)}).catch(()=>{});
  }
  if(!q.layout)return null;
  try{
    const rows=simulateTraffic(q.layout,{minute:g.s.minute,departures:data.departures,arrivals:data.arrivals},q.rows);
    q.rows=rows;
    return new Map(rows.filter(r=>!r.arrivalOnly).map(r=>[String(r.id)+'@'+Math.round(r.dep),r.platform]));
  }catch{return null}
}
function boardData(g,id){
  const {s,cat,sim}=g,data=board(cat,sim,id,s.date,s.minute);
  const via=platforms(g,id,data);
  // Los próximos llevan la vía del reparto. El resto del día se ve al desplazar la pantalla.
  const cerca=data.departures.map(t=>({...t,key:t.id+'@'+Math.round(t.dep),platform:via?.get(String(t.id)+'@'+Math.round(t.dep))||''}));
  const {filas,inicio}=juntaDia(tablonDelDia(cat,sim,id,s.date,s.minute),cerca,s.minute);
  if(!filas.length)return null;
  const buttons=filas.map(t=>`<button type="button" data-do="trip" data-id="${esc(t.id)}" aria-label="${esc([clock(t.dep),t.destination,t.product+' '+t.number,t.platform&&'vía '+t.platform,t.delay>0&&'retraso de '+Math.round(t.delay)+' minutos'].filter(Boolean).join(', '))}"></button>`).join('');
  const plan=cat.plan(id,s)?.id??id;
  return {data,buttons,options:{acceso:variosAccesos(plan)?r=>accesoDe(plan,r):null,viaDe:(r,f)=>viaDe(plan,r,f),modo:'salidas',filas,inicio,visibles:Math.min(angosta()||innerHeight<860?5:6,filas.length),fecha:s.date,minuto:s.minute,reloj:()=>g.s.minute}};
}
function refreshBoard(g){
  const box=$('#live-departures');
  if(!box||g.page.kind!=='place')return;
  const q=boardData(g,g.page.id);
  if(!q||!actualizaTablero(box,q.options,q.buttons))box.innerHTML=stopBoard(g,g.page.id,q);
}
export function stopBoard(g,id,q=boardData(g,id)){
  if(!q)return vacio('reloj','Sin salidas');
  return tableroHTML(q.options,q.buttons);
}
export function weatherRow(g,n){
  const w=localWeather(g.cat,n,g.s.date,g.s.minute,g.s.seed);
  return `<button type="button" class="es-tiempo" data-do="weather" data-id="${esc(n.id)}" title="${esc(w.kind)}" aria-label="${esc(w.temperature+' °C, '+w.kind)}">${icon(w.icon,26)}<b>${w.temperature}°</b></button>`;
}
function forecast(g,id){
  const n=g.cat.node(id,g.s),ref=normals(g.cat,n);
  const horas=[0,3,6,9,12,15,18,21].map(h=>{
    const t=Math.floor(g.s.minute/60)*60+60*h;
    return {t,...localWeather(g.cat,n,addDays(g.s.date,Math.floor(t/1440)),t%1440,g.s.seed)};
  });
  const sources=ref.refs.map(({r,km})=>r[2]+' ('+r[6]+', '+num(km)+' km)').join(', '),v=horas.map(w=>w.temperature),lo=Math.min(...v),hi=Math.max(...v);
  g.modal('weather',shortName(n.name),`<div class="es-pronostico"><ul>${horas.map(w=>`<li title="${esc(w.kind)}"><small>${w.t%1440/60} h</small>${icon(w.icon,38)}<b>${w.temperature}°</b></li>`).join('')}</ul>
    ${grafica({series:[{v,color:'#e14924'}],min:lo-3,max:hi+3,formato:x=>num(x)+'°',nombre:'Temperatura en las próximas 21 horas'})}
    ${pista('Tormenta, niebla, calor y nieve pueden retrasar tus trenes. Tiempo simulado con las normales mensuales de AEMET de '+sources+'.')}</div>`);
}
// Desde la portada se visitan a media mañana, con sol en las cubiertas. En una partida manda su reloj.
const visitTime=(g,minute)=>g.preview?Math.max(690,minute):minute;
export function updateVisit(g){
  const v=g.viewer;
  if(!v?.api||!v.station)return;
  const minute=visitTime(g,g.s.minute);
  v.api.update({date:g.s.date,minute,...localWeather(g.cat,g.cat.node(v.station,g.s),g.s.date,minute,g.s.seed),...visitBoard(g.cat,g.sim,v.station,g.s.date,minute,g.preview?'real':'auto')});
}
// La lámina de catálogo y la cámara frontal comparten encuadre 3:2.
// Conservamos la lámina hasta que el visor tenga las mallas y el primer
// cuadro. El botón permite salir incluso si aún no llegó el módulo 3D.
function showTrain(g,mount,train,close,signal){
  const m=STOCK[train.model],day=train.date||g.s.date;
  const id=m&&'train-photos/'+m.photo;
  if(train.journey||!m||!g.photos.items.get(id)?.modelo3d)return;
  const poster=document.createElement('section');
  poster.className='train-plate';
  poster.setAttribute('aria-label','Taller de material');
  poster.innerHTML=g.photos.image(id,day,m.name,'',true)+
    '<header>'+ib('leave-plate','Volver','arrow-left')+'<div><b>'+esc(m.name)+'</b><small>'+
    esc(productName(m,day))+', '+num(m.speed)+' km/h, '+num(m.length,1)+' m</small></div></header>';
  mount.inert=true;mount.classList.add('over','blending');
  mount.before(poster);
  const back=poster.querySelector('button');
  back.onclick=e=>{e.stopPropagation();close()};
  back.focus({preventScroll:true});
  const stop=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}};
  window.addEventListener('keydown',stop,{signal,capture:true});
  const remove=()=>poster.remove();
  signal.addEventListener('abort',remove,{once:true});
  return ()=>{
    window.removeEventListener('keydown',stop,true);poster.inert=true;
    mount.inert=false;mount.classList.remove('blending');
    mount.querySelector('.estaciones-viewer')?.shadowRoot?.querySelector('canvas:not([hidden])')?.focus({preventScroll:true});
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)remove();
    else setTimeout(remove,440);
  };
}
// Entre la estación y el viaje (o al revés) cambia el visor entero. Mientras llega el siguiente se queda
// puesto el último cuadro, que es lo mismo que se va a ver: ni pantalla de carga ni mapa de por medio.
function congela(mount){
  const c=mount.querySelector('.estaciones-viewer')?.shadowRoot?.querySelector('canvas:not([hidden])');if(!c?.width)return null;
  const q=document.createElement('canvas'),k=Math.min(1,1920/c.width);q.width=c.width*k;q.height=c.height*k;
  try{q.getContext('2d').drawImage(c,0,0,q.width,q.height)}catch{return null}
  q.className='visitor';q.style.cssText='width:100%;height:100%;object-fit:cover;pointer-events:none;z-index:2147480000';q.setAttribute('aria-hidden','true');
  document.body.append(q);let t=setTimeout(()=>q.remove(),30000);
  return ()=>{clearTimeout(t);requestAnimationFrame(()=>requestAnimationFrame(()=>q.remove()))};
}
const suelta=g=>{g.cuadroFijo?.();g.cuadroFijo=null};
export async function visit(g,id,mode='home',train=null,lugar=null){
  if(!g.ready||g.viewer)return;
  const n=g.cat.node(id,g.s),plan=train?null:g.cat.plan(n?.id||id,g.s);
  if(!train&&!plan)throw Error('Esta estación aún no tiene una visita 3D.');
  const code=plan?.id,station=plan&&planNode(g.cat,plan);
  const mount=document.createElement('div'),controller=new AbortController();
  const view=g.viewer={station:station?.id,controller,api:null,plan,mount,train};
  const arrival=!train&&mode!=='plan'&&!lugar;
  // Mientras llegan los materiales buenos, la franja de abajo lo cuenta. La estación
  // sigue a la vista y el mapa sigue dejando retroceder durante la aproximación.
  const faja=!train?abreFaja({nombre:plan.name,id:code,lat:n?.lat,lon:n?.lon,iso:g.s.date,volumen:g.pref.sound?(g.pref.effects??.55):0}):null;
  let entrada,show;
  const close=(back={})=>{
    if(view!==g.viewer)return;
    g.viewer=null;faja?.corta();
    const fade=arrival&&g.atlas.approach.entry?.live&&(back.reverse||mode==='atlas')
      &&!matchMedia('(prefers-reduced-motion: reduce)').matches&&view.api?.park();
    if(arrival)g.atlas.approach.end(back);
    else{g.root.inert=false;g.atlas.setHidden(false)}
    const release=()=>{controller.abort();view.api?.dispose();mount.remove()};
    if(fade){
      mount.inert=true;mount.classList.add('blending','leaving');
      setTimeout(release,205);
    }else release();
    vista(false);
    g.lastFrame=performance.now();g.closeViewer=null;
    g.updateMarkers();g.audio?.exitStation?.();
    if(train?.backToGallery&&!back.depart&&g.ready)train.backToGallery();
  };
  g.closeViewer=close;
  // Lo que más memoria pide es la vista 3D: antes de abrirla, la partida queda a salvo.
  if(!g.preview)g.save();
  vista(true);
  const act=(action,key)=>{close({depart:true});return g.run(()=>g.do(action,key))};
  g.stopFollow();g.closeFloat();if(g.modalName)g.dismiss();
  mount.className='visitor'+(train?'':' over');mount.setAttribute('role','dialog');
  mount.setAttribute('aria-label',train?'Visita al tren':plan.name);
  document.body.append(mount);
  try{
    if(arrival)entrada=g.atlas.approach.start(plan,mount,close,mode==='atlas');
    else if(train){
      g.root.inert=true;g.atlas.setHidden(true);
      show=showTrain(g,mount,train,close,controller.signal);
      if(!show)mount.innerHTML=progress('Preparando el tren…','');
    }
    else{mount.classList.add('blending');g.root.inert=true}
    const {openStation,openTrain}=await import(file('estaciones/index.js'));
    if(g.viewer!==view)return;
    if(train)mount.replaceChildren();
    // Una sola escucha en captura incluye las botoneras del tren y el editor en el árbol de sombra.
    mount.addEventListener('click',e=>{
      const b=e.composedPath().find(n=>n.dataset&&(n.dataset.action||n.dataset.o||n.dataset.g||n.dataset.l||n.id==='build-editor'));
      if(!b||b.disabled)return;
      const {action,id,o,g:grupo,l}=b.dataset;
      g.audio?.gesture(action||(b.id==='build-editor'?'editor':l?'level':'tool'),true,id||o||grupo||l);
    },{capture:true,signal:controller.signal});
    mount.addEventListener('iberia-reforma',e=>g.audio?.gesture('place-piece',true,e.detail),{signal:controller.signal});
    const day=train?.date||g.s.date,minute=train?g.time:visitTime(g,g.time);
    const c=g.atlas.state(),[lon,lat]=unproject([c.x,c.y]);
    const weather=localWeather(g.cat,station||n||(Number.isFinite(train?.lon)?train:{lon,lat}),day,minute,g.s.seed);
    const identity={date:day,minute,...weather,signal:controller.signal,focus:mode==='atlas'?'exterior':mode,entrada,quality:g.pref.quality,showCity:!!entrada||g.pref.quality!=='low',engine:g.pref.graphics==='webgl'?'webgl2':g.pref.graphics,
      onClose:close,sound:g.pref.sound,onSound:()=>{g.do('sound');return g.pref.sound},
      onAction:(key,destination)=>{
        const candidate=g.cat.node(destination,g.s)||station;
        if(key==='change-station')return act('visit',candidate?.id||destination);
        if(key==='new-service')return act('new-line',candidate?.id);
        if(key==='timetable')return act('schedules',candidate?.id);
      },onSelectTrain:key=>act('trip',key),onTravel:(key,stop,lugar)=>{
        if(lugar){g.lugarTren=lugar;g.cuadroFijo=congela(mount)}
        return Promise.resolve(act('ride',key+'|'+(stop||station.id))).finally(()=>{if(!g.viewer)suelta(g)});
      }};
    if(train){
      view.api=await openTrain(mount,{...identity,...train,embedded:!!show,onStation:(id,lugar)=>{
        if(!lugar)return act('visit',id);
        g.cuadroFijo=congela(mount);close({depart:true});return g.run(()=>visit(g,id,'walk',null,lugar).finally(()=>{if(!g.viewer)suelta(g)}));
      }});
      if(g.cuadroFijo){await view.api?.ready;if(view===g.viewer)suelta(g)}
      if(show&&g.viewer===view){
        await view.api.ready;
        if(g.viewer===view)show();
      }
    }
    else{
      const getBoard=(iso,m)=>visitBoard(g.cat,g.sim,station.id,iso,m,g.preview?'real':'auto');
      const data=getBoard(day,minute);
      faja?.datos({salen:(data.departures||[]).filter(r=>r.dep>=minute&&!r.last).slice(0,12).map(r=>({dep:r.dep,fin:r.fin,destination:r.destination,product:r.product,number:r.number,platform:r.platform??r.track?.n}))});
      entrada?.traffic({date:day,minute,...weather,...data});
      const ficha={...identity,lugar,onProgress:(texto,v)=>faja?.avanza(.06+v*.62,texto),embedded:true,station:code,city:plan.city,
        reforma:g.s.reformas?.[code],freeReform:!!(g.preview||g.s.unlimited),
        checkReform:euro=>{if(!g.preview&&!g.s.unlimited&&euro/1e6>g.s.cash)throw Error('Falta saldo para contratar la reforma.')},
        onReform:(design,euro)=>{
          if(!g.preview&&!g.s.unlimited)g.sim.expense(euro/1e6,'works');
          (g.s.reformas??={})[code]=design;
          if(!g.preview){g.changed();g.save()}
        },lengua:lenguaDe(g.cat,station),getBoard,
        getDia:(iso,m,llegadas)=>visitDayBoard(g.cat,g.sim,station.id,iso,m,g.preview?'real':'auto',llegadas),getPasos:iso=>visitPasos(g.cat,g.sim,station.id,iso),...data,
        // Otra fase de la obra: se levanta de nuevo la estación con ese plano.
        onFase:async fase=>{
          if(view!==g.viewer)return;
          view.api=null;
          // El plano precargado pertenece a la fecha de la partida. Una
          // visita histórica explícita necesita también su playa de vías.
          const entrada=ficha.entrada&&{...ficha.entrada,plano:null};
          view.api=await openStation(mount,{...ficha,entrada,fase});
        }};
      view.api=await openStation(mount,ficha);
      if(view===g.viewer)await view.api?.ready;
      if(view===g.viewer)suelta(g);
      if(view===g.viewer){
        if(arrival)await g.atlas.approach.reveal(view.api);
        else{g.atlas.setHidden(true);mount.classList.remove('blending')}
      }
      // La estación ya se ve; la franja se retira cuando tiene puestos todos sus materiales.
      if(faja){
        const api=view.api,tope=performance.now()+45000;
        const mira=()=>{
          if(view!==g.viewer)return faja.corta();
          const v=api?.vestida??1;
          if(v>=1||performance.now()>tope)return faja.fin();
          faja.viste(v);setTimeout(mira,160);
        };
        mira();
      }
    }
    if(view!==g.viewer)view.api?.dispose();else g.audio?.station?.(view);
  }catch(e){if(view===g.viewer)suelta(g);if(view!==g.viewer||controller.signal.aborted)return;close();throw e}
}
export const panels={cargo:(g,p)=>cargoPanel(g,p,finder('place',{filter:'freight',inline:true,placeholder:'Buscar',label:'Buscar terminal',limit:angosta()?4:8})),lookup,stations,place,management};
export const actions={
  'freight-tab':(g,id)=>{g.page.tab=id;g.render(false)},
  'find-place':(g,id)=>g.open('place',id),
  'focus-node':(g,id)=>{g.atlas.focusNode(g.cat.node(id,g.s));if(g.mobile){g.folded=true;g.render()}},
  weather:forecast,
  visit:(g,id)=>visit(g,id),
  plan:(g,id)=>visit(g,id,'plan'),
  claim:g=>{g.claim();g.closePage()},
  'station-tab':(g,id)=>{Object.assign(g.page,{tab:id,sel:''});g.render(false)},
  'elige-postal':(g,id)=>{g.page.sel=id;g.render()},
  'elige-ruta':(g,id)=>{g.page.ruta=id;g.render()},
  'station-mode':(g,id)=>{Object.assign(g.page,{tab:id,zona:''});g.render(false)},
  zona:(g,id)=>{g.page.zona=g.page.zona===id?'':id;if(g.s.stations[g.page.id])g.page.suceso=g.s.stations[g.page.id].evento;g.render()},
  suceso:g=>{Object.assign(g.page,{suceso:null,zona:''});g.render()},
  assume:(g,id)=>{assumeStation(g.sim,id);g.changed();notice('Estación incorporada a tu gestión.','ok')},
  contract:(g,id)=>{
    const e=g.s.stations[g.page.id],item=S.mejoras(e).find(x=>x.id===id);
    const extra=Math.max(0,item.coste-e.caja);
    g.ask(item.nombre,'Duración estimada de '+labelMonth(item.plazo)+'. La estación aporta '+money((item.coste-extra)/1e6)+' y tu compañía aporta '+money(extra/1e6)+'.','Contratar',()=>{
      notice(manageStation(g.sim,g.page.id,'works',id),'work');g.changed();
    });
  },
  'claim-station':(g,id)=>{notice(manageStation(g.sim,g.page.id,'claim',id),'ok');g.changed()},
  'cash-station':(g,id)=>{manageStation(g.sim,id,'cash',1);g.changed();notice('Aportación registrada.','ok')},
  incident:(g,id)=>{notice(manageStation(g.sim,g.page.id,'event',id),'info');g.changed()}
};
export function tick(g,newDay,plans){
  if(g.page.kind==='place'){
    const climate=$('#weather-live'),hour=Math.floor(g.s.minute/30);
    if(climate&&(newDay||g.page.forecast!==hour)){climate.innerHTML=weatherRow(g,g.cat.node(g.page.id,g.s));g.page.forecast=hour}
    const value=Math.floor(g.s.minute),now=performance.now();
    // Como mucho una vez por segundo, aunque el juego vaya a toda velocidad.
    if(g.page.tick!==value&&!(now-g.page.tickAt<1000)){g.page.tick=value;g.page.tickAt=now;refreshBoard(g)}
  }
  if(plans&&['management','stations'].includes(g.page.kind)&&!document.activeElement?.matches('input,select'))g.render();
}
