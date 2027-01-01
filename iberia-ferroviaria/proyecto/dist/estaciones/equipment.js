// The same asset, clock, service board and animation work on both a detailed
// architectural model and an assembled station. A missing file leaves just
// that prop on its procedural alternative.
import * as T from './vendor/three.js';
import {clamp} from './layout.js';
import {stockFixture} from './mobiliario.js';
import {liftPlacement} from './lift.js';

const byFeature={
  escalator:['escalera-mecanica'],lift:['ascensor'],gate:['torno-paso'],
  check:['escaner-equipajes','poste-cinta'],
  ticket:['expendedora-tenfe','expendedora-rodalies'],info:['mostrador-info'],
  taxi:['taxi-madrid','taxi-barcelona','taxi-sevilla','taxi-valencia','taxi-bilbao']
};
const needs=(layout,building)=>{
  const requested=new Set();
  for(const f of layout.features)for(const id of byFeature[f.kind]||[])requested.add(id);
  if(layout.features.some(f=>f.ramp))requested.add('rampa-mecanica');
  if(layout.platforms.length&&!building?.layers?.rails)
    for(const id of ['banco-anden','papelera','monitor-colgado','panel-led'])requested.add(id);
  if(layout.tracks.some(t=>!t.through)&&!building?.layers?.rails)requested.add('topera');
  if(!building?.layers?.services)
    for(const id of ['banco-vestibulo','papelera','teleindicador','reloj-doble'])requested.add(id);
  if(layout.city!=='mad')requested.delete('taxi-madrid');
  if(layout.city!=='sev')requested.delete('taxi-sevilla');
  if(layout.city!=='vlc')requested.delete('taxi-valencia');
  if(layout.city!=='bil')requested.delete('taxi-bilbao');
  if(layout.city!=='bcn'&&layout.id!=='71801')requested.delete('taxi-barcelona');
  if(!layout.features.some(f=>/rodalies|retardies/i.test(f.name)))requested.delete('expendedora-rodalies');
  return requested;
};

// One chain coordinate drives the step geometry, passengers, and the camera
// when the player stands still on the belt. The two transition radii differ.
export function conveyor(f,h,definition,profile){
  const lanes=clamp(Math.floor((f.w+.127)/1.536),1,5),pitch=f.w/lanes;
  const width=clamp((pitch-.04)/1.58,.69,1.17);
  const r=profile({...definition,alto:Math.abs(h),largo:f.d,ancho:width});
  const sign=Math.sign(h);
  function sample(t){
    const [x,y]=r.en(t);
    return {z:sign*(r.sz*x-r.pie),y:f.y+Math.min(0,h)+y};
  }
  const lower=sample(0),upper=sample(r.L);
  const start=h>0?lower:upper,end=h>0?upper:lower;
  function phase(z){
    if(z<=start.z)return h>0?0:r.L;
    if(z>=end.z)return h>0?r.L:0;
    let a=0,b=r.L;
    for(let i=0;i<16;i++){
      const m=(a+b)*.5;
      if((sample(m).z-z)*sign<0)a=m;else b=m;
    }
    return (a+b)*.5;
  }
  function lane(x){
    const i=clamp(Math.floor((x+f.w*.5)/pitch),0,lanes-1);
    const center=(i-(lanes-1)*.5)*pitch;
    const inside=Math.abs(x-center)<=.428*width;
    return {center,inside,dir:i%2===0?1:-1};
  }
  return {lanes,pitch,width,length:r.L,start,end,sample,phase,lane};
}

// Los modelos del mobiliario se van trayendo mientras se abre el edificio.
export const warmEquipment=(layout,module)=>{if(module?.modelo)for(const id of needs(layout,null))module.modelo(id)};

export async function equipment(layout,look,options,traffic,extra,signal){
  const module=extra.objetos;
  if(!module?.crearObjetos||!module.modelo)return null;
  const building=extra.building,manual=building?.manual??new Set();
  const ids=new Set(),pending=new Map(),benches=[...building?.benches||[]],inclines=new Map();
  await Promise.all([...needs(layout,building)].map(async id=>{
    try{
      const asset=await module.modelo(id);
      if(!asset)return;
      ids.add(id);
      if(!module.alzado||!asset.cab?.anima?.modulo)return;
      for(const f of layout.features){
        if(f.kind!=='escalator'||id!==(f.ramp?'rampa-mecanica':'escalera-mecanica'))continue;
        const h=layout.byId.get(f.to)?.y-f.y;
        if(Math.abs(h)>=1.71)inclines.set(f,conveyor(f,h,asset.cab.anima,module.alzado));
      }
    }
    catch(error){extra.issue?.('objetos.'+id,error)}
  }));
  if(signal?.aborted)return null;
  const palette=!building?.taller?module.crearPaleta?.(look):null;
  const things=module.crearObjetos({taller:building?.taller||palette,luz:building?.illumination,
    look,layout,date:options.date,minute:options.minute});
  things.actualizar({date:options.date,minute:options.minute,rows:traffic});
  let closed=false,extras=null;
  return {
    manual,manualByLevel:building?.manualByLevel,benches,inclines,
    lift:f=>liftPlacement(things.tipos.values(),f),
    get count(){return [...things.tipos.values()].reduce((n,t)=>n+t.sitios.length,0)},
    prepare(batch,level,layer){
      batch.hasModel=id=>ids.has(id);
      batch.inclines=inclines;
      batch.furnitureLayer=layer;
      batch.cityCode=layout.city;
      batch.place=(id,x,y,z,yaw=0,datos={})=>{
        if(!ids.has(id))return false;
        const [px,py,pz]=batch.point(x,y,z),m=batch.transform.elements;
        const giro=yaw+Math.atan2(m[8],m[10]);
        if(id.startsWith('banco-'))benches.push({id,x:px,y:py,z:pz,giro,stock:stockFixture(layout,id,{x:px,y:py,z:pz,giro})});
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
    // Pantallas de serie que el jugador puede pasar de LED a tele y al revés.
    get pantallas(){return [...things.serie,...building?.cosas?.serie||[]]},
    cambiaPantallas(c){return Promise.all([things.cambia(c),building?.cosas?.cambia?.(c)])},
    // Juego aparte para las reformas: se pone y se quita sin tocar el de la estación.
    get reforma(){
      if(!extras&&!closed){extras=module.crearObjetos({taller:building?.taller||palette,look,layout,date:options.date,minute:options.minute});extras.layout=null;extras.actualizar({date:options.date,minute:options.minute,rows:traffic})}
      return extras;
    },
    tick(dt,camera,trenes,personas){const a=things.tick(dt,{camera,trenes,personas,minute:trenes?.minute}),b=extras?.tick(dt,{camera,minute:trenes?.minute});return a||b},
    update(rows,settings){for(const t of [things,extras])t?.actualizar({date:settings.date,minute:settings.minute,rows})},
    dispose(){if(closed)return;closed=true;extras?.dispose();things.dispose();palette?.dispose()}
  };
}
