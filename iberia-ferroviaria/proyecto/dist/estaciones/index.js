// Public entry points for the station layer and the rolling-stock collection.
// One mount owns one viewer. Closing aborts fetches, disarms controls and
// releases both the GPU backend and all resources created for that view.
import {aprieta} from '../complementos/memoria.js';
import {PAREJAS} from './parejas.js';
import {normalTime,servesPassengers,resolveStation,simulateTraffic} from './layout.js';
import {Rotaciones} from './rotacion.js';
import {workbench} from './editor.js';
import {applyStock} from './mobiliario.js';
import {clean,securityEdits} from './reformas.js';
import {recuerda} from '../complementos/objetos/epoca.js';
import {construir} from './construir.js';
import {configureSecurity} from './seguridad.js';
import {createShell} from './shell.js';
import {Replay,VisitClock,approach,nextMove} from './replay.js';

const mounts=new WeakMap();
export function openStation(mount,options={}){return open(mount,options,false)}
export function openTrain(mount,options={}){return open(mount,options,true)}

// El visor, sus complementos y el modelo del edificio se piden nada más entrar, a la vez que el
// plano. En fila india la red se llevaba más de la mitad de la espera.
function adelanta(codigo,signal){
  const callado=()=>{};
  import('./renderer.js').catch(callado);
  import('./extensions.js').then(m=>m.calienta()).catch(callado);
  if(codigo)import('../complementos/estaciones3d/index.js').then(m=>m.precarga(String(codigo),signal,'high')).catch(callado);
}

async function open(mount,input,studio){
  if(!mount?.appendChild)throw TypeError('Hace falta un elemento para el visor.');
  mounts.get(mount)?.dispose();
  const ctrl=new AbortController(),signal=ctrl.signal;
  const host=document.createElement('div');
  host.className='estaciones-viewer';host.lang='es';
  host.style.cssText='display:block;position:absolute;inset:0;isolation:isolate;overflow:hidden';
  const root=host.attachShadow({mode:'open'});
  const previous=document.activeElement;
  let view=null,plan=null,layout,siblings=[],rows=[],shell;
  let options={date:'2025-01-01',source:'simulated',...input,minute:normalTime(input.minute)};
  if(!studio&&options.engine!=='canvas2d')adelanta(options.station,signal);
  let closed=false,inPlan=false,latest=null,replacing=false,busy=null,parked=false;
  let playback=null,beforeReplay=null,visit=null,seekTimer=0;
  let rotaciones=null,guion=null,trazado=null;
  const activeRows=()=>visit?.rows||rows;
  const activeOptions=()=>visit?.settings||options;
  const api={
    // Cuánto falta por vestir de la vista 3D: 1 cuando ya está con todos sus materiales.
    get vestida(){return view?.revelado?.()?.avance??(view?1:0)},
    dispose,focus,update,close,activity,
    // Deja el último fotograma en el compositor durante la salida al mapa.
    // No se lee el framebuffer ni se mantiene un segundo bucle de dibujado.
    park(){
      if(closed||!input.entrada)return false;
      parked=true;view?.visibility(false);plan?.visibility(false);
      return true;
    },
    get engine(){return view?.engine||'canvas2d'},
    // Alineación entre el primer fotograma y el último gesto sobre el atlas.
    align(pose){
      if(!input.entrada||closed||inPlan||!view||!pose)return;
      const rig=view.rig;if(rig.curva)pose=rig.curva.posePlano(pose);
      if(Object.keys(pose).every(k=>Math.abs(pose[k]-rig.pose[k])<1e-6))return;
      rig.zoomMax=Math.max(rig.zoomMax,pose.range*1.6);
      rig.go(pose,{instant:true});return true;
    },
    get mode(){return inPlan?'plan':view?.status?.mode},
    get status(){return (inPlan?plan:view)?.status||latest},
    get layout(){return layout},
    get model(){return view?.model},
    get journey(){return studio?view?.model?.journey||null:null},
    travel(action='toggle',value){
      if(!studio||!view||inPlan)return false;
      return view.command(action==='toggle'?'journey':'journey-'+action,value);
    },
    get replay(){return playback?.state||visit?.clock.state||null},
    get root(){return root},
    get ready(){return shell?.ready},
    info:()=>view?.info()||{engine:'canvas2d'},
    // Megafonía prevista; solo mientras la estación vive a su ritmo.
    get avisos(){return visit&&!playback?.active&&!inPlan?guion?.avisos:null},
    get traffic(){return closed||!layout?[]:activeRows()},
    // Trenes que se oyen desde la cámara, con su fase exacta.
    sounds(){const a=closed||studio||inPlan?null:activity();return a&&!a.journey?view?.sounds?.(a.playing):null}
  };
  // Lightweight spatial-audio snapshot. The route and visit clocks are
  // local to the viewer and never modify the running simulation.
  function activity(){
    const config=activeOptions(),nav=!inPlan&&view?.nav;
    const item=nav?.item,model=view?.model;
    const trip=studio&&!inPlan&&model?.journey?.active?model.journey:null;
    const replay=playback?.state||visit?.clock.state;
    const minute=trip?.minute??replay?.minute??config.minute;
    const playing=!!(!closed&&(trip?.playing||replay?.running));
    let speed=0;
    if(playing){
      if(trip)speed=trip.velocity??trip.speed;
      else if(item){
        const dist=t=>approach(item.row,t,item.stay,item.track);
        speed=Math.abs(dist(minute+1/120)-dist(minute-1/120))*3.6;
      }
    }
    const row=studio?config:item?.row;
    return {studio,mode:api.mode,inside:nav?.inside?.id||null,walk:!!(nav?.rig?.walk&&!nav.inside),
      engine:inPlan?'canvas2d':api.engine,journey:!!trip,playing,km:trip?.km||0,
      pk:trip?.pk??((trip?.distance||0)/1000),speed,terrain:trip?.terrain||0,
      stopped:!!trip?.clock?.stop,arrived:!!trip?.clock?.arrived,rate:trip?.clock?.rate??1,ritmo:replay?.rate??1,lengua:options.lengua||null,
      station:trip?.clock?.stop?.id||null,platform:trip?.clock?.stop&&trip?.station?.track?.n||null,
      model:studio?model?.stock?.v?.model||config.model:item?.stock?.v?.model||null,
      product:row?.product??null,number:row?.number??null,
      minute,date:trip?.date??replay?.date??config.date,
      doors:studio?model?.aperture||0:item?.aperture||0,rain:!!config.rain,snow:!!config.snow};
  }
  function dispose(){
    if(closed)return;
    closed=true;ctrl.abort();
    input.signal?.removeEventListener('abort',dispose);
    clearTimeout(seekTimer);
    visit?.clock.dispose();playback?.dispose();view?.dispose();plan?.dispose();shell?.dispose();
    if(mounts.get(mount)===api)mounts.delete(mount);
    host.remove();
    if(!parked&&previous?.isConnected)previous.focus?.({preventScroll:true});
  }
  function close(){
    if(closed)return;
    if(input.entrada&&input.onClose){
      input.onClose();
      if(!parked)dispose();
    }else{dispose();input.onClose?.()}
  }
  function update(patch={}){
    if(closed||!layout)return;
    options={...options,...patch,minute:normalTime(patch.minute??options.minute)};
    rows=reparte(options,rows);
    // Keep an independent visit on its chosen day even if the simulator
    // updates the underlying game. Closing the visit restores the latest state.
    if(visit)return;
    if(playback?.active)playback.command('stop');
    playback=null;
    view?.update(options,rows);plan?.update(options,rows);
    shell.update(options,rows,view?.model);
  }
  function displayOptions(state=playback?.state){
    return {...activeOptions(),visiting:!!visit,
      minute:state?.minute??activeOptions().minute,replayKey:state?.row.key??null};
  }
  function snapshot(){
    return view&&{status:view.status,pose:{...view.rig.pose},journey:!!view.model?.journey?.active};
  }
  function restore(saved){
    if(!view||!saved)return;
    const {status,pose}=saved;
    const mode=status.mode==='floor'?status.level.id:status.mode;
    view.focus(mode,{feature:status.selection,room:status.selection,train:status.train,inside:status.inside?.id,
      track:status.mode==='track'?status.selection:null,id:status.selection?.id},true);
    if(view.status.roof!==status.roof)view.command('roof');
    view.rig.go(pose,{instant:true,walk:status.walk,inside:!!status.inside});
  }
  function preview(state,change){
    if(closed)return;
    if(change==='select'||!state){
      if(state&&!beforeReplay)beforeReplay={original:snapshot(),diagram:plan?.status?.level?.id};
      const current=displayOptions(state);
      view?.update(current,activeRows());plan?.update(current,activeRows());
      if(state){
        const detail={train:state.row.key,track:state.row.platform,replay:true,arrival:state.arrival};
        if(inPlan)plan.focus('train',detail);
        else view?.focus('train',detail,false);
      }else{
        if(view?.status.mode==='train')restore(beforeReplay?.original);
        if(inPlan&&beforeReplay?.diagram)plan.focus(beforeReplay.diagram);
        beforeReplay=null;
      }
    }else{
      view?.seek(state.minute,state.running?state.rate:1);plan?.seek(state.minute);
    }
    if(!state&&visit)shell.replay(visit.clock.state,'select');
    else shell.replay(state,change);
  }
  // Vías y rotaciones de todo el día: el tren que sale es el mismo que llegó.
  function reparte(datos,antes){
    if(!rotaciones&&!studio&&options.getDia)rotaciones=new Rotaciones(layout,options.getDia);
    return simulateTraffic(layout,{...datos,pasos:options.getPasos?.(String(datos.date).slice(0,10)),plan:rotaciones?.de(datos.date,datos.minute)},antes);
  }
  // El guion de avisos fija el segundo exacto en que asoma y en que cierra cada tren.
  function dirige(minuto,ritmo,dia,nuevo){
    if(!guion||playback?.active)return;
    const t=trazado;
    if(!nuevo&&t&&t.ritmo===ritmo&&t.dia===dia&&minuto>=t.minuto&&minuto-t.minuto<.05*Math.max(1,ritmo*.3)&&!guion.avisos.some(a=>a.inicio>t.minuto&&a.inicio<=minuto))return;
    trazado={minuto,ritmo,dia};
    guion.traza(visit.rows,minuto,ritmo,dia);
  }
  function visitorTime(state,change){
    if(closed)return;
    clearTimeout(seekTimer);seekTimer=0;
    if(!state){
      visit=null;playback=null;
      view?.update(displayOptions(),rows);plan?.update(displayOptions(),rows);
      shell.update(options,rows,view?.model);shell.replay(null,'stop');
      return;
    }
    // Scrub the entire day without rebuilding the scene for every pointer
    // sample. Give immediate feedback on the clock, then settle the board.
    if(change==='seek'){
      shell.replay(state,change);
      seekTimer=setTimeout(()=>visitorTime(state,'settled'),90);
      return;
    }
    const {minute,date}=state,last=visit.settings;
    const refresh=!!options.getBoard&&(date!==visit.day||Math.abs(minute-visit.checked)>=7.5);
    let data;
    if(refresh){
      visit.day=date;visit.checked=minute;
      try{data=options.getBoard(date,minute)}
      catch(error){options.onExtensionIssue?.('horarios',error)}
    }
    dirige(minute,state.running?state.rate:1,date,refresh||change==='select');
    const changed=change==='select'||refresh||Math.floor(last.minute)!==Math.floor(minute);
    visit.settings={...last,...data,minute,date,visiting:true};
    if(data)visit.rows=reparte(visit.settings,visit.rows);
    if(refresh||change==='select'){
      view?.update(displayOptions(),visit.rows);plan?.update(displayOptions(),visit.rows);
      view?.seek(minute,state.running?state.rate:0);
    }else{
      view?.seek(minute,state.running?state.rate:0);plan?.seek(minute);
    }
    if(changed)shell.update(visit.settings,visit.rows,view?.model);
    shell.replay(state,change);
  }
  function transport({command,key,value,arrival}={}){
    if(closed||studio||!layout)return false;
    if(command==='visit'){
      if(playback?.active)playback.command('stop');
      playback=null;
      if(visit)return true;
      visit={settings:options,day:options.date,checked:options.minute,rows,
        clock:new VisitClock(options,visitorTime)};
      return visit.clock.start();
    }
    if(command==='start'){
      if(visit?.clock.running)visit.clock.command('toggle');
      if(seekTimer)visitorTime(visit.clock.state,'settled');
      playback?.dispose();
      playback=new Replay(activeRows(),activeOptions(),preview);
      return playback.select(key,arrival);
    }
    if(playback?.active)return playback.command(command,value);
    // La estación no se queda sin reloj: «volver» la pone a la hora de la partida.
    if(command==='stop'&&visit)return visit.clock.reset(options);
    if(command==='next'&&visit){
      const {clock}=visit,day=Math.floor(clock.minute/1440)*1440,at=nextMove(activeRows(),clock.minute-day);
      return clock.command('next',at===undefined?undefined:at+day);
    }
    return visit?.clock.command(command,value)||false;
  }
  async function diagram(force=false){
    if(closed||!layout)return;
    if(!plan){
      busy||=import('./blueprint.js').then(({makeDiagram})=>{
        if(closed)return;
        plan=makeDiagram(shell.planCanvas,layout,displayOptions(),activeRows(),handlers);
        busy=null;
      });
      await busy;
    }
    if(!plan||closed)return;
    inPlan=true;
    view?.visibility(false);shell.mode(true,force||!view);
    plan.visibility(true);
    if(playback?.active)plan.focus('train',{track:playback.state.row.platform,replay:true});
    else plan.focus(latest?.level?.id||layout.main.level);
    shell.loaded({engine:'canvas2d'});
  }
  async function create3D(previousView){
    const {makeView}=await import('./renderer.js');
    if(closed)return;
    handlers.progress('Iniciando motor 3D',.31);
    const previousRows=activeRows();
    const config={...displayOptions(),focus:previousView?.status?.level?.id||options.focus};
    view=await makeView(shell.canvas,config,layout,previousRows,handlers,signal);
    if(closed){view.dispose();return}
    if(previousRows!==activeRows()||playback?.active||visit)view.update(displayOptions(),activeRows());
    shell.engine(view.engine,view);
    shell.update(activeOptions(),activeRows(),view.model);
    if(inPlan){
      // The visitor may already be navigating the floor plan while the
      // building downloads. Preserve their location, selection and drawer.
      view.visibility(false);shell.allow3D();
    }else restore(previousView);
  }
  // Si la gráfica se queda sin memoria la estación se rehace en 3D, cada vez con menos peso.
  // El plano queda solo para equipos sin gráfica, y aun así se vuelve a probar.
  let caidas=0,ultimaCaida=0,otraCaida=null,vuelta=0,vueltas=0;
  async function replace3D(changes={},error=null){
    if(closed)return;
    if(replacing){if(error)otraCaida=error;return}
    replacing=true;clearTimeout(vuelta);
    try{
      const saved=snapshot()||salvado;
      const suelta3D=()=>{const v=view;view=null;v?.dispose()};
      suelta3D();
      for(;;){
        if(error){
          input.onRendererIssue?.(error);
          if(performance.now()-ultimaCaida>90000)caidas=0;
          caidas++;ultimaCaida=performance.now();
          if(caidas>5)break;
          aprieta();
          changes={engine:caidas<2?options.engine:'webgl2',quality:caidas>1?'low':options.quality};
          shell.resetCanvas();shell.recupera();
          // El navegador tarda un momento en devolver la memoria de la vista caída.
          await new Promise(r=>setTimeout(r,[250,900,2000,3500,5000][caidas-1]));
          if(closed)return;
        }else shell.resetCanvas();
        options={...options,...changes,...(studio?{journey:!!saved?.journey}:{})};
        if(visit)visit.settings={...visit.settings,...changes};
        otraCaida=null;
        try{
          await create3D(saved);
          if(closed)return;
          if(otraCaida)throw otraCaida;
          if(inPlan){view.visibility(false);shell.mode(true,false);shell.loaded({engine:'canvas2d'})}
          return;
        }catch(failure){
          if(closed)return;
          error=failure;suelta3D();
        }
      }
      salvado=saved;
      shell.issue(error);
      shell.engine('canvas2d',null);
      await diagram(true);
      if(vueltas++<2)vuelta=setTimeout(()=>{if(!closed&&!view){caidas=3;inPlan=false;shell.mode(false,false);replace3D({engine:'webgl2',quality:'low'})}},20000);
    }catch(error){
      if(!closed)shell.issue(error,true);
    }finally{replacing=false}
  }
  let salvado=null;
  function focus(name,detail={},instant=false){
    if(closed)return false;
    if(name==='plan')return diagram();
    if(!view||inPlan&&name!=='3d')return plan?.focus(name,detail);
    if(inPlan){
      inPlan=false;plan?.visibility(false);shell.mode(false,false);view.visibility(true);
      if(name==='3d'){
        if(playback?.active)return view.focus('train',{train:playback.state.row.key,
          replay:true,arrival:playback.state.arrival},true);
        const level=plan?.status?.level?.id;
        name=studio?'home':level||latest?.mode||'home';
      }
    }
    return view.focus(name,detail,instant);
  }
  const route=(name,arg)=>{
    if(closed)return;
    const target=inPlan?plan:view;
    if(name==='close')return close();
    if(name==='journey-station'){
      const stop=view?.model?.journey?.clock?.stop;
      if(!stop?.visitable||typeof options.onStation!=='function')return false;
      dispose();options.onStation(stop.id);return true;
    }
    if(name==='select-train')return options.onSelectTrain?.(arg);
    if(name==='change-station'&&arg===PAREJAS[layout.id]&&!inPlan&&view?.aVecina){
      view.aVecina().then(()=>{if(!closed)options.onAction?.(name,arg)});return;
    }
    if(name==='fase'){
      const otra=options.onFase;dispose();
      return otra?otra(arg):openStation(mount,{...input,fase:arg});
    }
    if(['new-service','timetable','change-station'].includes(name))return options.onAction?.(name,arg||layout.id);
    if(name==='sound')return options.sound=options.onSound?.();
    if(name==='update')return update(arg);
    if(name==='playback')return transport(arg);
    if(name==='focus')return focus(arg.name,arg.detail);
    if(name==='quality')return replace3D({quality:arg});
    if(name==='light'||name==='city'){
      const patch=name==='light'?{lighting:arg}:{showCity:arg};
      options={...options,...patch};
      if(visit)visit.settings={...visit.settings,...patch};
    }
    if(name==='lever')return !inPlan&&view?.rig.lever(arg.x,arg.y);
    if(name==='keydown'||name==='keyup')return target?.key(arg,name==='keydown');
    return target?.command(name,arg);
  };
  const handlers={
    change(status){
      if(inPlan!==(status?.mode==='plan'))return;
      if(!inPlan)latest=status;
      shell?.status(status);
    },
    pick(detail){shell?.pick(detail)},
    rotate(value){shell?.rotate(value)},
    frame(data){if(inPlan===(data.status?.mode==='plan'))shell?.frame(data)},
    travel(row,lugar){
      if(!visit?.clock.running||typeof options.onTravel!=='function'||row.id===undefined)return false;
      queueMicrotask(()=>{if(!closed)options.onTravel(row.id,row.station,lugar)});return true;
    },
    // Ha bajado andando en una parada del viaje: sigue en esa estación, en el mismo punto del andén.
    apea(id,lugar){
      if(typeof options.onStation!=='function')return false;
      queueMicrotask(()=>{if(!closed)options.onStation(id,lugar)});return true;
    },
    hide(){shell?.pick(null)},
    progress(text,amount){shell?.progress(text,amount);options.onProgress?.(text,amount)},
    ready(stats){shell?.loaded(stats)},
    issue(error){
      if(closed)return;
      replace3D({},error);
    }
  };
  if(input.signal?.aborted)throw input.signal.reason||new DOMException('Cancelado','AbortError');
  mounts.set(mount,api);
  input.signal?.addEventListener('abort',dispose,{once:true});
  mount.appendChild(host);
  shell=createShell(root,route,studio,signal);
  if(options.embedded)shell.canvas.closest('#view').classList.add('embedded');
  try{
    handlers.progress(studio?'Preparando material':'Abriendo planos',.16);
    if(studio){
      const {studioLayout}=await import('./studio.js');
      layout=studioLayout(options);
    }else({layout,siblings}=await (options.entrada?.plano||resolveStation(options,signal)));
    if(closed)return api;
    if(!studio){
      const key='tenfe.reformas.1.'+layout.id;
      let saved=input.reforma;
      if(!input.onReform)try{saved=JSON.parse(localStorage.getItem(key))}catch{}
      options.reforma=clean(layout,saved);
      recuerda(layout,options.reforma.pantallas);
      applyStock(layout,options.reforma);
      configureSecurity(layout,securityEdits(options.reforma));
      root.getElementById('build-editor')?.addEventListener('click',e=>{
        e.stopPropagation();
        const en3D=!inPlan&&!!view?.model?.reform;
        const aplica=async (draft,price,level)=>{
          const edits=securityEdits(draft);
          input.checkReform?.(price);
          const base=options.reforma;
          try{
            applyStock(layout,draft);
            if(view?.model){
              await view.model.security.refresh(edits);
              view.model.reform.show(draft,activeRows(),activeOptions().minute);
            }else configureSecurity(layout,edits);
            if(closed)return;
            if(input.onReform)input.onReform(draft,price);
            else localStorage.setItem(key,JSON.stringify(draft));
          }catch(err){
            applyStock(layout,base);
            configureSecurity(layout,securityEdits(base));
            await view?.model?.security.refresh();
            view?.model?.reform.show(base,activeRows(),activeOptions().minute);
            throw err;
          }
          options.reforma=draft;recuerda(layout,draft.pantallas);
          if(visit)visit.settings.reforma=draft;
          if(view&&!inPlan)view.invalidate();
          else plan?.update(activeOptions(),activeRows());
        };
        const libre=input.freeReform||!input.onReform;
        // Con la maqueta delante se construye sobre ella; en el plano, sobre el plano.
        if(en3D)api.obra=construir({root,view,layout,initial:options.reforma,aplica,signal,libre,filas:()=>[activeRows(),activeOptions().minute],origen:e.currentTarget});
        else workbench(root,layout,options.reforma,plan?.status?.level,aplica,signal,libre);
      },{signal});
    }
    await shell.styles;
    if(closed)return api;
    if(!studio)import('../complementos/megafonia/guion.js').then(async m=>{const voces=await m.cargarIndices(options.lengua);if(!closed)guion=new m.Guion(voces)}).catch(()=>{});
    rows=reparte(options);
    shell.populate(layout,siblings,options,rows);
    if(options.engine!=='canvas2d'){
      const build=create3D().catch(error=>replace3D({},error));
      // A 2D plan is usable without waiting for textures or shader compilation.
      if(options.focus==='plan')await diagram();
      await Promise.race([build,shell.ready]);
    }
    if(!closed&&!inPlan&&(!view||options.focus==='plan'))await diagram(!view);
    // La estación funciona desde que se entra: trenes, puertas y avisos a su hora.
    if(!closed&&!studio&&options.clock!==false&&layout.tracks.some(servesPassengers))transport({command:'visit'});
    return api;
  }catch(error){
    if(closed)return api;
    dispose();throw error;
  }
}
