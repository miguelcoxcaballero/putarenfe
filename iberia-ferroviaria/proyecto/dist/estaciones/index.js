// Public entry points for the station layer and the rolling-stock collection.
// One mount owns one viewer. Closing aborts fetches, disarms controls and
// releases both the GPU backend and all resources created for that view.
import {normalTime,resolveStation,simulateTraffic} from './layout.js';
import {createShell} from './shell.js';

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
  let closed=false,inPlan=false,latest=null,initial=true,busy=null;
  const api={
    dispose,focus,update,close,
    get engine(){return view?.engine||'canvas2d'},
    get mode(){return inPlan?'plan':view?.status?.mode},
    get status(){return (inPlan?plan:view)?.status||latest},
    get layout(){return layout},
    get model(){return view?.model},
    get root(){return root},
    get ready(){return shell?.ready},
    info:()=>view?.info()||{engine:'canvas2d'}
  };
  function dispose(){
    if(closed)return;
    closed=true;ctrl.abort();
    input.signal?.removeEventListener('abort',dispose);
    view?.dispose();plan?.dispose();shell?.dispose();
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
    options={...options,...patch,minute:normalTime(patch.minute??options.minute)};
    rows=simulateTraffic(layout,options);
    view?.update(options,rows);plan?.update(options,rows);
    shell.update(options,rows,view?.model);
  }
  async function diagram(force=false){
    if(closed)return;
    if(!plan){
      busy||=import('./blueprint.js').then(({makeDiagram})=>{
        if(closed)return;
        plan=makeDiagram(shell.planCanvas,layout,options,rows,handlers);
        busy=null;
      });
      await busy;
    }
    if(!plan||closed)return;
    inPlan=true;
    view?.visibility(false);shell.mode(true,force||!view);
    plan.visibility(true);plan.focus(latest?.level?.id||layout.main.level);
  }
  function focus(name,detail={},instant=false){
    if(closed)return false;
    if(name==='plan')return diagram();
    if(!view||inPlan&&layout.byId.has(name))return plan?.focus(name,detail);
    if(inPlan){
      inPlan=false;plan?.visibility(false);shell.mode(false,false);view.visibility(true);
      if(name==='3d'){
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
    if(name==='focus')return focus(arg.name,arg.detail);
    if(name==='keydown'||name==='keyup')return target?.key(arg,name==='keydown');
    return target?.command(name,arg);
  };
  const handlers={
    change(status){if(!inPlan)latest=status;shell?.status(status)},
    pick(detail){shell?.pick(detail)},
    rotate(value){shell?.rotate(value)},
    frame(data){if(!inPlan)shell?.frame(data)},
    hide(){shell?.pick(null)},
    progress(text,amount){shell?.progress(text,amount)},
    ready(stats){initial=false;shell?.loaded(stats)},
    issue(error){
      if(closed)return;
      shell?.issue(error);
      diagram(true).catch(e=>shell?.issue(e,true));
    }
  };
  if(input.signal?.aborted)throw input.signal.reason||new DOMException('Cancelado','AbortError');
  mounts.set(mount,api);
  input.signal?.addEventListener('abort',dispose,{once:true});
  mount.appendChild(host);
  shell=createShell(root,route,studio,signal);
  try{
    const engine=import('./renderer.js');
    handlers.progress(studio?'Preparando material':'Abriendo planos',.16);
    if(studio){
      const {studioLayout}=await engine;
      layout=studioLayout(options);
    }else({layout,siblings}=await resolveStation(options,signal));
    if(closed)return api;
    rows=simulateTraffic(layout,options);
    shell.populate(layout,siblings,options,rows);
    if(options.engine!=='canvas2d'){
      try{
        const {makeView}=await engine;
        handlers.progress('Iniciando motor 3D',.31);
        view=await makeView(shell.canvas,options,layout,rows,handlers,signal);
        if(closed){view.dispose();return api}
        shell.engine(view.engine,view);
        shell.update(options,rows,view.model);
      }catch(error){
        if(closed)return api;
        shell.issue(error);
      }
    }
    if(!view||options.focus==='plan')await diagram(!view);
    if(!view||inPlan){initial=false;shell.loaded({engine:'canvas2d'})}
    return api;
  }catch(error){
    if(closed)return api;
    dispose();throw error;
  }
}
