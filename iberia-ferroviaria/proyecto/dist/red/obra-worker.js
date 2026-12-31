import {Ground} from './geo.js';
import {ALTERNATIVES,solution,design,standard,annotate} from './alineacion.js';
import {refine,fullProfile} from './lidar.js';
import {Towns} from './poblacion.js';

let terrain=null,preload=null,region=null,task=null,previous=null,townsPromise=null;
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
  let base=terrain?.region===name?terrain:null;
  townsPromise??=Towns.get().catch(()=>null);
  if(!base){
    post({stage:'loading'});
    // Do not block a first preview on the 16 MB contour atlas.
    const high=getTerrain(name);
    if(input.preview){
      const g=new Ground(name,input.preview.scale,input.preview.data);
      const {route}=solution(g,points,norm,null,purpose);
      post({stage:'coarse',route});
    }
    base=await high;
    check();
  }
  const towns=await townsPromise;
  check();
  const key=JSON.stringify([name,points]);
  const usePrevious=previous?.key===key&&previous.precision>=Number(precision)&&online;
  let ground=usePrevious?previous.ground:base;
  const slots=[],routes=[];
  // Yield between alternatives so a moving slider cancels obsolete calculations.
  async function compare(soil){
    const sequence=[selected,...ALTERNATIVES.map((_,i)=>i).filter(i=>i!==selected)];
    slots.length=0;routes.length=0;
    for(const i of sequence){
      check();
      slots[i]=solution(soil,points,options,towns,ALTERNATIVES[i].id,routes.filter(Boolean));
      const r=slots[i].route;
      if(soil.patches){
        const used=r.pts.filter(([x,y])=>soil.patches.some(p=>Number.isFinite(p.at(x,y)))).length;
        r.survey={...r.survey,coverage:Math.round(100*used/r.pts.length)};
      }
      routes[i]=r;
      if(i===selected)post({stage:'sketch',route:r});
      await new Promise(resolve=>setTimeout(resolve,0));
    }
  }
  await compare(ground);
  check();
  const done=()=>post({stage:'done',routes,route:routes[selected]});
  if(!online||routes[selected].errors.some(s=>s.includes('mar.'))){done();return}
  try{
    if(!usePrevious||routes[selected].survey.coverage<84){
      post({stage:'atlas',route:routes[selected],routes});
      const survey=await refine(base,routes[selected],(done,total)=>post({stage:'tiles',done,total}),signal,precision);
      check();
      if(survey){
        ground=survey;
        previous={key,ground,precision:Number(precision)};
        await compare(ground);
      }else for(const r of routes)r.survey={...r.survey,offline:true};
    }
    if(precision){
      const {path,route}=slots[selected];
      post({stage:'detail',route,routes});
      const data=await fullProfile(path,(done,total)=>post({stage:'profile',done,total}),signal);
      check();
      const resolved=design(ground,path,norm,data);
      resolved.survey={...route.survey,level:'mdt05',step:5,count:data.count,coverage:data.coverage};
      routes[selected]=annotate(resolved,towns,purpose);
    }
  }catch(error){
    check();
    for(const r of routes.filter(Boolean))r.survey={...r.survey,offline:true};
  }
  done();
}
self.onmessage=({data})=>{
  if(data.type==='preload'){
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
