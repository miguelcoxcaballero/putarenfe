import {Ground} from './geo.js';
import {horizontal,design,standard} from './alineacion.js';
import {refine,fullProfile} from './lidar.js';

let terrain=null,preload=null,region=null,task=null,previous=null;
async function getTerrain(name){
  if(name!==region){region=name;terrain=null;preload=null;previous=null}
  if(!preload)preload=Ground.get(name,true).then(g=>{
    if(name===region)terrain=g;
    return g;
  }).catch(()=>Ground.get(name,false));
  return preload;
}

async function project(input,signal){
  const {id,region:name,points,options,online=true,precision=false}=input;
  const post=data=>{if(!signal.aborted)self.postMessage({id,...data})};
  const check=()=>signal.throwIfAborted();
  const norm=standard(options);
  let base=terrain?.region===name?terrain:null;
  if(!base){
    post({stage:'loading'});
    // Do not block a first preview on the 16 MB contour atlas.
    const high=getTerrain(name);
    if(input.preview){
      const g=new Ground(name,input.preview.scale,input.preview.data);
      const path=horizontal(g,points,norm);
      post({stage:'coarse',route:design(g,path,norm)});
    }
    base=await high;
    check();
  }
  const key=JSON.stringify([name,points]);
  const usePrevious=previous?.key===key&&previous.precision>=Number(precision)&&online;
  let ground=usePrevious?previous.ground:base;
  let path=horizontal(ground,points,norm),route=design(ground,path,norm);
  if(!online||route.errors.some(s=>s.includes('mar.'))){
    post({stage:'done',route});return;
  }
  try{
    if(!usePrevious){
      post({stage:'atlas',route});
      const survey=await refine(base,route,(done,total)=>post({stage:'tiles',done,total}),signal,precision);
      check();
      if(survey){
        ground=survey;
        previous={key,ground,precision:Number(precision)};
        path=horizontal(ground,points,norm);
        route=design(ground,path,norm);
        route.survey={...route.survey,orientation:'corredor'};
      }else route.survey={...route.survey,offline:true};
    }
    if(precision){
      post({stage:'detail',route});
      const data=await fullProfile(path,(done,total)=>post({stage:'profile',done,total}),signal);
      check();
      const resolved=design(ground,path,norm,data);
      resolved.survey={...route.survey,level:'mdt05',step:5,count:data.count,coverage:data.coverage};
      route=resolved;
    }
  }catch(error){
    check();
    route.survey={...route.survey,offline:true};
  }
  post({stage:'done',route});
}
self.onmessage=({data})=>{
  if(data.type==='preload'){getTerrain(data.region).catch(()=>{preload=null});return}
  task?.abort();
  if(data.type==='cancel')return;
  const {signal}=task=new AbortController();
  project(data,signal).catch(e=>{
    if(!signal.aborted)self.postMessage({id:data.id,stage:'error',message:e.message||'No se pudo calcular la vía.'});
  });
};
