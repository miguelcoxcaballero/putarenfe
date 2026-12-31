// Adapter for surveyed station packs. A level can supply all four layers or
// just one; missing layers use the same local plan as the loaded model.
import * as T from './vendor/three.js';
import {destroyTree} from './geometry.js';
import {clamp} from './layout.js';

const parts=['base','cover','rails','services'];
const xyz=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
function levelRows(raw){
  const value=raw.levels??raw.niveles;
  if(value instanceof Map)return [...value];
  if(Array.isArray(value))return value.map(r=>[r.id??r.level?.id??r.level??r.nivel,r]);
  return Object.entries(value||{});
}
function cameras(list,layout){
  const items=Array.isArray(list)?list:Object.entries(list||{}).map(([id,v])=>({id,...v}));
  return items.filter(v=>xyz(v.ojo??v.eye)&&xyz(v.mira??v.target)).map((v,i)=>{
    const eye=v.ojo??v.eye,target=v.mira??v.target;
    const floor=String(v.nivel??v.level??'');
    const nearest=layout.levels.reduce((a,b)=>
      Math.abs(target[1]-a.y-1.6)<Math.abs(target[1]-b.y-1.6)?a:b);
    const level=layout.byId.has(floor)?floor:nearest.id;
    const id=String(v.id??i);
    return {id,level,name:String(v.nombre??v.name??id),eye,target,
      fov:clamp(Number(v.fov)||48,21,91),roof:v.cubierta!==false&&v.roof!==false,
      url:v.foto??v.url};
  });
}
function release(pack){
  if(typeof pack?.dispose==='function')return pack.dispose();
  if(!pack)return;
  const root=new T.Group();
  for(const [,r] of levelRows(pack))for(const p of parts)if(r?.[p]?.isObject3D)root.add(r[p]);
  destroyTree(root);
}

export async function loadBuilding(layout,look,settings,extra,signal){
  if(!extra.cargarEstacion3d)return null;
  let pack;
  try{
    const {date,minute}=settings;
    pack=await extra.cargarEstacion3d({layout,look,date,minute,signal,objetos:extra.objetos});
    if(!pack)return null;
    // Keep the obstacle list and the set of manually placed props in sync.
    // A doorway in a loaded concourse should not get a second set of gates.
    if(pack.pendiente)await pack.pendiente;
    if(signal?.aborted){release(pack);return null}
    const levels=new Map(),placed=new Set();
    for(const [id,row] of levelRows(pack)){
      if(!layout.byId.has(String(id))||!row)continue;
      const layer={};
      for(const p of parts){
        const obj=row[p];
        if(!obj?.isObject3D||placed.has(obj))continue;
        layer[p]=obj;placed.add(obj);
      }
      if(!Object.keys(layer).length)continue;
      layer.obstacles=(row.obstacles??row.obstaculos??[]).filter(o=>
        [o.x,o.z,o.r].every(Number.isFinite)&&o.r>0);
      levels.set(String(id),layer);
    }
    if(!levels.size)throw Error('El modelo no incluye plantas de esta estación.');
    const data=pack.ficha??pack.hoja??pack;
    const equipment=[...(pack.cosas?.tipos?.values()||[])];
    const benches=equipment.filter(t=>/^banco-/.test(t.id))
      .flatMap(t=>t.sitios.map(({x,y,z,giro})=>({id:t.id,x,y,z,giro})));
    const measured=data.exactitud??data.measurements;
    const views=cameras(data.vistas??data.views,layout);
    let disposed=false;
    const hooks=new Set(['daylight','luz','tick','update']);
    function call(name,...args){
      if(disposed||!hooks.has(name)||typeof pack[name]!=='function')return;
      try{return pack[name](...args)}
      catch(error){hooks.delete(name);extra.issue?.('estaciones3d.'+name,error)}
    }
    return {
      levels,views,measurements:Array.isArray(measured)?measured:[],
      manual:new Set(equipment.map(t=>t.id)),benches,layers:pack.sustituye,
      taller:pack.taller,illumination:pack.iluminacion,
      partCount:placed.size,
      daylight:(value,sun)=>pack.luz?call('luz',{...sun,night:1-value}):call('daylight',value),
      tick:(dt,seconds,camera,trenes,personas)=>pack.luz?
        call('tick',dt,{seconds,camera,trenes,personas}):call('tick',dt,seconds,camera),
      update:(rows,options)=>call('update',rows,options),
      dispose(){
        if(disposed)return;disposed=true;
        // A pack with its own lifetime may retain shared resources. Detach
        // those before the viewer disposes the meshes that it owns.
        if(typeof pack.dispose==='function'){
          for(const obj of placed)obj.removeFromParent();
          try{pack.dispose()}catch(error){extra.issue?.('estaciones3d.dispose',error)}
        }
        placed.clear();
      }
    };
  }catch(error){
    if(pack)try{release(pack)}catch{}
    if(!signal?.aborted)extra.issue?.('estaciones3d',error);
    return null;
  }
}
