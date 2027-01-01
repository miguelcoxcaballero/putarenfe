// Adapter for surveyed station packs. A level can supply all four layers or
// just one; missing layers use the same local plan as the loaded model.
import * as T from './vendor/three.js';
import {destroyTree} from './geometry.js';
import {clamp} from './layout.js';
import {liftPlacement} from './lift.js';
import {avancePasillo} from '../complementos/objetos/animaciones.js';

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
    let eye=v.ojo??v.eye,target=v.mira??v.target;
    let fov=clamp(Number(v.fov)||48,8,105);
    // The tight perspective of these two reference photographs fills a
    // portrait viewport with an elevator shaft or with the cladding. Keep
    // the same elevation and subject with some room for the HUD and crop.
    if(layout.id==='04040'){
      if(v.id==='llegadas'){eye=[29.34,11.02,-284.115];target=[11.69,18.112,-222.514];fov=59}
      if(v.id==='vestibulo'){eye=[-22.2,9.688,195.52];target=[-22.12,12.46,181.5];fov=68}
    }
    if(layout.id==='51003'&&v.id==='portada'){
      eye=[82,5.2,-361.6];target=[2.4,9.79,-261.4];fov=29.5;
    }
    const floor=String(v.nivel??v.level??'');
    // At ground level the photographer can be looking at the ceiling or
    // across a mezzanine. Use their footing, not the height of the subject.
    const height=layout.levels.some(l=>Math.abs(eye[1]-l.y-1.65)<1.9)?eye[1]:target[1];
    const nearest=layout.levels.reduce((a,b)=>
      Math.abs(height-a.y-1.65)<Math.abs(height-b.y-1.65)?a:b);
    const level=layout.byId.has(floor)?floor:nearest.id;
    const id=String(v.id??i);
    return {id,level,name:String(v.nombre??v.name??id),eye,target,
      fov,roof:v.cubierta!==false&&v.roof!==false,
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
      const layer={additions:{}};
      for(const p of parts){
        const obj=row[p];
        if(!obj?.isObject3D||placed.has(obj))continue;
        layer[p]=obj;placed.add(obj);
      }
      for(const p of parts){
        const obj=row.additions?.[p];
        if(!obj?.isObject3D||placed.has(obj))continue;
        layer.additions[p]=obj;placed.add(obj);
      }
      if(Object.keys(layer).length===1&&!Object.keys(layer.additions).length)continue;
      layer.obstacles=(row.obstacles??row.obstaculos??[]).filter(o=>
        [o.x,o.z,o.r].every(Number.isFinite)&&o.r>0);
      levels.set(String(id),layer);
    }
    if(!levels.size)throw Error('El modelo no incluye plantas de esta estación.');
    const data=pack.ficha??pack.hoja??pack;
    const equipment=[...(pack.cosas?.tipos?.values()||[])];
    const manualByLevel=new Map(layout.levels.map(l=>[l.id,new Set(equipment
      .filter(t=>t.grupo.userData.nivel===l.id).map(t=>t.id))]));
    const benches=equipment.filter(t=>/^banco-/.test(t.id))
      .flatMap(t=>t.sitios.map(({x,y,z,giro,stock})=>({id:t.id,x,y,z,giro,stock})));
    const walkways=equipment.filter(t=>t.id==='pasillo-rodante').flatMap(t=>t.sitios.map(s=>{
      const {x,y,z,giro,datos}=s;
      const cfg=t.mod.cab.anima,length=datos.largo||cfg.largo;
      return {x,y,z,level:t.grupo.userData.nivel,sin:Math.sin(giro),cos:Math.cos(giro),
        half:length*(.5-cfg.peine/cfg.largo),speed:cfg.velocidad*avancePasillo(datos)};
    }));
    const measured=data.exactitud??data.measurements;
    const views=cameras(data.vistas??data.views,layout);
    if(layout.id==='13200'&&levels.get('P2')?.base){
      // Both symbols overlap escalators on the source diagram. The shafts
      // fit the two slab openings of the three-dimensional model. Retain the
      // unmodified survey anchors for map labels and source comparisons.
      for(const f of layout.features){
        if(f.kind!=='lift'||f.level!=='P0'||f.to!=='P2')continue;
        const x=f.anchor?.x??f.x;
        if(x!==-17.9&&x!==-2.5)continue;
        f.anchor={x,z:f.z};
        f.x=x===-17.9?-17.02:-3.94;
        f.liftExit=1;
      }
      const note='En el modelo 3D de Abando, las cabinas de los dos ascensores de la plaza se han separado 0,88 y 1,44 m de los puntos del plano para dejar libre el paso a las escaleras.';
      const notes=[layout.notes].flat().filter(Boolean);
      if(!notes.includes(note))layout.notes=[...notes,note];
    }
    if(layout.id==='04040'&&levels.get('P1')?.base){
      // The general plan also marks the hotel entrance on Avenida de
      // Navarra. In the surveyed section it is beyond the passenger floors.
      // Keep the eight public access points, with the original coordinates.
      const hotel=layout.features.find(f=>f.level==='P1'&&f.kind==='entry'&&
        f.name==='Avenida de Navarra'&&Math.abs(f.x-66.8)<.1&&Math.abs(f.z+38.3)<.1);
      if(hotel){
        const l=layout.byId.get(hotel.level);
        l.features=l.features.filter(f=>f!==hotel);
        layout.features=layout.features.filter(f=>f!==hotel);
        layout.features.forEach((f,i)=>{f.fid=i});
      }
    }
    let disposed=false;
    const hooks=new Set(['daylight','luz','tick','update']);
    function call(name,...args){
      if(disposed||!hooks.has(name)||typeof pack[name]!=='function')return;
      try{return pack[name](...args)}
      catch(error){hooks.delete(name);extra.issue?.('estaciones3d.'+name,error)}
    }
    return {
      levels,views,measurements:Array.isArray(measured)?measured:[],
      lift:f=>liftPlacement(equipment,f),
      baked:!!(data.sondas||data.luz?.laminas?.length),
      manual:new Set(equipment.map(t=>t.id)),manualByLevel,benches,walkways,layers:pack.sustituye,
      count:equipment.reduce((n,t)=>n+t.sitios.length,0),
      taller:pack.taller,illumination:pack.iluminacion,get cosas(){return pack.cosas||null},
      partCount:placed.size,
      daylight:(value,sun)=>pack.luz?call('luz',{...sun,night:1-value}):call('daylight',value),
      tick:(dt,seconds,camera,trenes,personas)=>pack.luz?
        call('tick',dt,{seconds,camera,trenes,personas}):call('tick',dt,seconds,camera),
      update:(rows,options)=>call('update',rows,options),
      // La luz horneada entra antes de compilar nada: si llega con el primer cuadro, cambian todos
      // los programas y hay que traducirlos otra vez con la página parada.
      conecta(scene){try{pack.conecta?.(scene)}catch(error){extra.issue?.('estaciones3d.luz',error)}},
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
