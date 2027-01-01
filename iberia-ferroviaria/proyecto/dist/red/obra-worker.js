import {Ground} from './geo.js';
import {loadLand} from './suelo.js';
import {ALTERNATIVES,solution,design,standard,annotate} from './alineacion.js';
import {refine,fullProfile,nativeEstimate,nativeProfile} from './lidar.js';
import {Towns} from './poblacion.js';

let prepared=null,terrain=null,preload=null,region=null,task=null,previous=null,townsPromise=null;
function getTerrain(name){
  if(name!==region){region=name;terrain=null;preload=null;previous=null}
  if(!preload)preload=Ground.get(name,true).then(g=>{
    if(name===region)terrain=g;
    return g;
  }).catch(()=>Ground.get(name,false));
  return preload;
}

async function project(input,signal){
  const {id,region:name,points,options,online=true,precision=false,selected=0}=input;
  const post=data=>{if(!signal.aborted)self.postMessage({id,selected,...data})};
  const check=()=>signal.throwIfAborted();
  const norm=standard(options),purpose=ALTERNATIVES[selected].id;
  const studyKey=JSON.stringify([name,points,norm,options.axes,options.stations]);
  if(precision){
    // Un estudio detallado mantiene la planta que se acaba de elegir.
    // Se puede afinar cada alternativa sin perder las otras tres.
    const current=prepared;
    if(studyKey!==current?.key)throw Error('Recalcula las cuatro alternativas antes de solicitar el detalle.');
    const {routes,slots,ground,towns}=current,{path,layout}=slots[selected];
    const original=routes[selected];
    const native=precision===2;
    post({stage:'detail',route:original,routes});
    try{
      const data=await (native?nativeProfile:fullProfile)(path,(done,total)=>post({stage:'profile',done,total}),signal);
      check();
      const resolved=design(ground,path,norm,data,null,layout);
      resolved.survey={...original.survey,level:native?'native':'mdt05',step:native?2:5,count:data.count,
        patches:data.patches??ground.patches?.length,coverage:data.coverage,missing:data.missing,offline:false};
      routes[selected]=annotate(resolved,towns,purpose);
    }catch(error){
      check();
      post({stage:'done',routes,route:original,warning:'El IGN no ha podido completar el perfil. Se conserva el último cálculo.'});
      return;
    }
    post({stage:'done',routes,route:routes[selected]});
    return;
  }
  prepared=null;
  let base=terrain?.region===name?terrain:null;
  const soilReady=loadLand().catch(()=>null);
  townsPromise??=Towns.get().catch(()=>null);
  if(!base){
    post({stage:'loading'});
    // Do not block a first preview on the 16 MB contour atlas.
    const high=getTerrain(name);
    if(input.preview){
      const g=new Ground(name,input.preview.scale,input.preview.data);
      const {route}=solution(g,points,options,null,purpose);
      post({stage:'coarse',route});
    }
    base=await high;
    check();
  }
  const towns=await townsPromise;
  await soilReady;
  check();
  const key=JSON.stringify([name,points]);
  const usePrevious=previous?.key===key&&online;
  let ground=usePrevious?previous.ground:base;
  const slots=[],routes=[];
  // Yield between alternatives so a moving slider cancels obsolete calculations.
  async function compare(soil){
    const sequence=ALTERNATIVES.map((_,i)=>i);
    slots.length=0;routes.length=0;
    for(const i of sequence){
      check();
      slots[i]=solution(soil,points,options,towns,ALTERNATIVES[i].id,routes.filter(Boolean));
      const r=slots[i].route;
      if(soil.patches){
        const used=r.pts.filter(([x,y])=>soil.patches.some(p=>Number.isFinite(p.at(x,y)))).length;
        r.survey={...r.survey,coverage:Math.round(100*used/r.pts.length)};
      }
      if(online)r.survey={...r.survey,native:nativeEstimate(slots[i].path)};
      routes[i]=r;
      if(i===selected)post({stage:'sketch',route:r});
      await new Promise(resolve=>setTimeout(resolve,0));
    }
  }
  await compare(ground);
  check();
  const done=()=>{
    check();
    prepared={key:studyKey,routes,slots,ground,towns};
    post({stage:'done',routes,route:routes[selected]});
  };
  if(!online||routes[selected].errors.some(s=>s.includes('mar.'))){done();return}
  try{
    if(!usePrevious||routes[selected].survey.coverage<84){
      post({stage:'atlas',route:routes[selected],routes});
      const survey=await refine(base,routes[selected],(done,total)=>post({stage:'tiles',done,total}),signal);
      check();
      if(survey){
        ground=survey;
        previous={key,ground};
        await compare(ground);
      }else for(const r of routes)r.survey={...r.survey,offline:true};
    }
  }catch(error){
    check();
    for(const r of routes.filter(Boolean))r.survey={...r.survey,offline:true};
  }
  done();
}
self.onmessage=({data})=>{
  if(data.type==='preload'){
    loadLand().catch(()=>null);
    townsPromise??=Towns.get().catch(()=>null);
    getTerrain(data.region).catch(()=>{preload=null});return;
  }
  task?.abort();
  if(data.type==='cancel')return;
  const {signal}=task=new AbortController();
  project(data,signal).catch(e=>{
    if(!signal.aborted)self.postMessage({id:data.id,stage:'error',message:e.message||'No se pudo calcular la vía.'});
  });
};
