// The same asset, clock, service board and animation work on both a detailed
// architectural model and an assembled station. A missing file leaves just
// that prop on its procedural alternative.
import * as T from './vendor/three.js';

const byFeature={
  escalator:['escalera-mecanica'],lift:['ascensor'],gate:['torno-paso'],
  check:['escaner-equipajes','arco-detector','poste-cinta'],
  ticket:['expendedora-tenfe','expendedora-rodalies'],info:['mostrador-info'],
  taxi:['taxi-madrid','taxi-barcelona']
};
const needs=(layout,building)=>{
  const requested=new Set();
  for(const f of layout.features)for(const id of byFeature[f.kind]||[])requested.add(id);
  if(layout.platforms.length&&!building?.layers?.rails)
    for(const id of ['banco-anden','papelera','monitor-colgado'])requested.add(id);
  if(layout.tracks.some(t=>!t.through)&&!building?.layers?.rails)requested.add('topera');
  if(!building?.layers?.services)
    for(const id of ['banco-vestibulo','papelera','teleindicador','reloj-doble'])requested.add(id);
  if(layout.city!=='mad')requested.delete('taxi-madrid');
  if(layout.city!=='bcn'&&layout.id!=='71801')requested.delete('taxi-barcelona');
  if(!layout.features.some(f=>/rodalies/i.test(f.name)))requested.delete('expendedora-rodalies');
  return requested;
};

export async function equipment(layout,look,options,traffic,extra,signal){
  const module=extra.objetos;
  if(!module?.crearObjetos||!module.modelo)return null;
  const building=extra.building,manual=building?.manual??new Set();
  const ids=new Set(),pending=new Map(),benches=[...building?.benches||[]];
  await Promise.all([...needs(layout,building)].map(async id=>{
    if(manual.has(id)&&building?.layers?.services)return;
    try{if(await module.modelo(id))ids.add(id)}
    catch(error){extra.issue?.('objetos.'+id,error)}
  }));
  if(signal?.aborted)return null;
  const palette=!building?.taller?module.crearPaleta?.(look):null;
  const things=module.crearObjetos({taller:building?.taller||palette,luz:building?.illumination,
    look,layout,date:options.date,minute:options.minute});
  things.actualizar({date:options.date,minute:options.minute,rows:traffic});
  let closed=false;
  return {
    manual,benches,
    get count(){return [...things.tipos.values()].reduce((n,t)=>n+t.sitios.length,0)},
    prepare(batch,level,layer){
      batch.hasModel=id=>ids.has(id);
      batch.furnitureLayer=layer;
      batch.cityCode=layout.city;
      batch.place=(id,x,y,z,yaw=0,datos={})=>{
        if(!ids.has(id))return false;
        const [px,py,pz]=batch.point(x,y,z),m=batch.transform.elements;
        const giro=yaw+Math.atan2(m[8],m[10]);
        if(id.startsWith('banco-'))benches.push({id,x:px,y:py,z:pz,giro});
        const key=level.id+'|'+layer;
        if(!pending.has(key))pending.set(key,[]);
        pending.get(key).push({id,x:px,y:py,z:pz,giro,datos});
        return true;
      };
    },
    attach(row){
      for(const layer of ['rails','services']){
        const key=row.level.id+'|'+layer,list=pending.get(key);
        if(!list?.length)continue;
        pending.delete(key);
        const group=new T.Group();
        group.name='Equipamiento · '+row.level.name;
        row[layer].add(group);
        const added=things.colocar(group,list).then(async({obstaculos})=>{
          if(closed)return;
          if(row.lighting?.obstacles)row.lighting.obstacles.push(...obstaculos);
          look.invalidate();
        }).catch(error=>extra.issue?.('objetos',error));
        look.pending.push(added);
      }
    },
    tick(dt,camera,trenes,personas){return things.tick(dt,{camera,trenes,personas})},
    update(rows,settings){things.actualizar({date:settings.date,minute:settings.minute,rows})},
    dispose(){if(closed)return;closed=true;things.dispose();palette?.dispose()}
  };
}
