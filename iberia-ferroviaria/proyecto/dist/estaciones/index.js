// Public entry points for the station layer and the rolling-stock collection.
// One mount owns one viewer. Closing aborts fetches, disarms controls and
// releases both the GPU backend and all resources created for that view.
import {normalTime,resolveStation,simulateTraffic} from './layout.js';
import {createShell} from './shell.js';
import {Replay} from './replay.js';

const mounts=new WeakMap();
export function openStation(mount,options={}){return open(mount,options,false)}
export function openTrain(mount,options={}){return open(mount,options,true)}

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
  let closed=false,inPlan=false,latest=null,replacing=false,busy=null;
  let playback=null,beforeReplay=null;
  const api={
    dispose,focus,update,close,
    get engine(){return view?.engine||'canvas2d'},
    get mode(){return inPlan?'plan':view?.status?.mode},
    get status(){return (inPlan?plan:view)?.status||latest},
    get layout(){return layout},
    get model(){return view?.model},
    get replay(){return playback?.state||null},
    get root(){return root},
    get ready(){return shell?.ready},
    info:()=>view?.info()||{engine:'canvas2d'}
  };
  function dispose(){
    if(closed)return;
    closed=true;ctrl.abort();
    input.signal?.removeEventListener('abort',dispose);
    playback?.dispose();view?.dispose();plan?.dispose();shell?.dispose();
    if(mounts.get(mount)===api)mounts.delete(mount);
    host.remove();
    if(previous?.isConnected)previous.focus?.({preventScroll:true});
  }
  function close(){
    if(closed)return;
    dispose();input.onClose?.();
  }
  function update(patch={}){
    if(closed||!layout)return;
    if(playback?.active)playback.command('stop');
    playback=null;
    options={...options,...patch,minute:normalTime(patch.minute??options.minute)};
    rows=simulateTraffic(layout,options);
    view?.update(options,rows);plan?.update(options,rows);
    shell.update(options,rows,view?.model);
  }
  function displayOptions(state=playback?.state){
    return state?{...options,minute:state.minute,replayKey:state.row.key}:
      {...options,replayKey:null};
  }
  function snapshot(){
    return view&&{status:view.status,pose:{...view.rig.pose}};
  }
  function restore(saved){
    if(!view||!saved)return;
    const {status,pose}=saved;
    const mode=status.mode==='floor'?status.level.id:status.mode;
    view.focus(mode,{feature:status.selection,room:status.selection,train:status.train,
      track:status.mode==='track'?status.selection:null,id:status.selection?.id},true);
    if(view.status.roof!==status.roof)view.command('roof');
    view.rig.go(pose,{instant:true,walk:status.walk,inside:!!status.inside});
  }
  function preview(state,change){
    if(closed)return;
    if(change==='select'||!state){
      if(state&&!beforeReplay)beforeReplay={original:snapshot(),diagram:plan?.status?.level?.id};
      const current=displayOptions(state);
      view?.update(current,rows);plan?.update(current,rows);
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
      view?.seek(state.minute);plan?.seek(state.minute);
    }
    shell.replay(state,change);
  }
  function transport({command,key,value}={}){
    if(closed||studio||!layout)return false;
    playback??=new Replay(rows,options,preview);
    return command==='start'?playback.select(key):playback.command(command,value);
  }
  async function diagram(force=false){
    if(closed)return;
    if(!plan){
      busy||=import('./blueprint.js').then(({makeDiagram})=>{
        if(closed)return;
        plan=makeDiagram(shell.planCanvas,layout,displayOptions(),rows,handlers);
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
    const previousRows=rows;
    const config={...displayOptions(),focus:previousView?.status?.level?.id||options.focus};
    view=await makeView(shell.canvas,config,layout,rows,handlers,signal);
    if(closed){view.dispose();return}
    if(previousRows!==rows||playback?.active)view.update(displayOptions(),rows);
    shell.engine(view.engine,view);
    shell.update(options,rows,view.model);
    restore(previousView);
  }
  async function replace3D(changes={},error=null){
    if(closed||replacing)return;
    replacing=true;
    try{
      const current=view;
      const saved=snapshot();
      view=null;
      current?.dispose();
      if(error)input.onRendererIssue?.(error);
      const canRetry=!error||current?.engine==='webgpu'||current?.detailed||
        (!current&&options.engine!=='webgl2'&&navigator.gpu&&window.isSecureContext);
      if(canRetry){
        options={...options,...changes};
        shell.resetCanvas();
        try{
          await create3D(saved);
          if(!closed&&inPlan){view.visibility(false);shell.mode(true,false);shell.loaded({engine:'canvas2d'})}
          return;
        }catch(failure){
          if(closed)return;
          input.onRendererIssue?.(failure);error=failure;
          view?.dispose();view=null;
        }
      }
      shell.issue(error);
      shell.engine('canvas2d',null);
      await diagram(true);
    }catch(error){
      if(!closed)shell.issue(error,true);
    }finally{replacing=false}
  }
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
    if(name==='select-train')return options.onSelectTrain?.(arg);
    if(['new-service','timetable','change-station'].includes(name))return options.onAction?.(name,arg||layout.id);
    if(name==='update')return update(arg);
    if(name==='playback')return transport(arg);
    if(name==='focus')return focus(arg.name,arg.detail);
    if(name==='quality')return replace3D({quality:arg});
    if(name==='light')options={...options,lighting:arg};
    if(name==='city')options={...options,showCity:arg};
    if(name==='keydown'||name==='keyup')return target?.key(arg,name==='keydown');
    return target?.command(name,arg);
  };
  const handlers={
    change(status){if(!inPlan)latest=status;shell?.status(status)},
    pick(detail){shell?.pick(detail)},
    rotate(value){shell?.rotate(value)},
    frame(data){if(inPlan===(data.status?.mode==='plan'))shell?.frame(data)},
    hide(){shell?.pick(null)},
    progress(text,amount){shell?.progress(text,amount)},
    ready(stats){shell?.loaded(stats)},
    issue(error){
      if(closed)return;
      replace3D({engine:'webgl2',quality:'low'},error);
    }
  };
  if(input.signal?.aborted)throw input.signal.reason||new DOMException('Cancelado','AbortError');
  mounts.set(mount,api);
  input.signal?.addEventListener('abort',dispose,{once:true});
  mount.appendChild(host);
  shell=createShell(root,route,studio,signal);
  try{
    handlers.progress(studio?'Preparando material':'Abriendo planos',.16);
    if(studio){
      const {studioLayout}=await import('./studio.js');
      layout=studioLayout(options);
    }else({layout,siblings}=await resolveStation(options,signal));
    await shell.styles;
    if(closed)return api;
    rows=simulateTraffic(layout,options);
    shell.populate(layout,siblings,options,rows);
    if(options.engine!=='canvas2d'){
      try{await create3D()}
      catch(error){await replace3D({engine:'webgl2',quality:'low'},error)}
    }
    if(!closed&&!inPlan&&(!view||options.focus==='plan'))await diagram(!view);
    return api;
  }catch(error){
    if(closed)return api;
    dispose();throw error;
  }
}
