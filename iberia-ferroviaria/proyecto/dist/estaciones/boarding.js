// A train seen from the walking camera exposes real door locations in the
// same coordinate frame as the vehicle mesh. The contact is only offered
// while the platform side is open, within reach of the actual doorway.
import {movingViews,trainViews} from './carriage.js';

const cache=new WeakMap();
function open(item){
  return item?.inScene&&!item.parked&&item.side&&item.aperture>.73&&
    Math.abs(item.offset)<.04&&item.group.visible&&item.group.userData.addon;
}

function entries(item){
  const {group}=item;
  const existing=cache.get(group);
  if(existing?.side===item.side&&existing.item===item)return existing.list;
  const doors=group.userData.posicionesPuertas?.(item.side)||[];
  const list=[];
  for(const d of doors){
    if(!d.acceso?.ojo||!d.acceso.mira)continue;
    const name=d.coche?'Coche '+d.coche:'Vestíbulo';
    list.push({item,door:d,name:item.row.destination||item.row.product||'Tren',
      board:true,dest:name,up:true,feature:{kind:'train'},level:item.level});
  }
  cache.set(group,{item,side:item.side,list});
  return list;
}

export function platformDoor(fleet,level,point){
  let closest=null,distance=Infinity;
  for(const item of fleet.items){
    if(item.level!==level.id||!open(item)||item.row.last||item.row.arrivalOnly)continue;
    const {position:p}=item.group;
    const outward=item.side==='derecho'?1:-1;
    const edge=(point.x-p.x)*outward-item.stock.v.width*.5;
    if(edge<-.16||edge>3.74)continue;
    for(const entry of entries(item)){
      const longitudinal=Math.abs(point.z-p.z-entry.door.z);
      if(longitudinal>Math.min(1.74,(entry.door.ancho||.86)*.5+1.12))continue;
      const d=Math.hypot(edge,longitudinal);
      if(d<distance){distance=d;closest=entry}
    }
  }
  return closest;
}

export function joinTrain(entry,level,position,paths){
  const {item,door}=entry;
  if(!open(item)||!paths.surface(level,position.x,position.z))return null;
  const origin=item.group.position;
  const sign=item.side==='derecho'?1:-1;
  const gap=item.stock.v.width*.5+.97;
  // Align with the sill on the platform first. Do not interpolate through
  // the car body, another passenger space or the furniture on the platform.
  const point={x:origin.x+sign*gap,z:origin.z+door.z,y:position.y,
    yaw:sign*Math.PI*.5,tilt:.093,range:0};
  if(paths.allowed&&!paths.allowed(level,position,point))return null;
  let clear=true;
  for(let i=1;i<=16;i++){
    const x=position.x+(point.x-position.x)*i/16;
    const z=position.z+(point.z-position.z)*i/16;
    if(!paths.surface(level,x,z)){clear=false;break}
  }
  const landing=clear?{...point,yaw:-point.yaw,tilt:.05}:{...position};
  const base=movingViews(item,false);
  const custom=trainViews({userData:{vistasInteriores:()=>[door.acceso,door.salon].filter(Boolean)}});
  if(!custom.length)return null;
  const cab=base.filter(v=>v.id.startsWith('cabina'));
  const views=[...cab,...custom,...base.filter(v=>!v.id.startsWith('cabina')&&!custom.some(q=>v.id===q.id))];
  return {item,level,door,landing,views,through:clear?point:null,entry:custom[0]};
}

export function seatOfCoach(view,coach){
  const index=view?.positions?.positions?.findIndex(p=>p.coach!==undefined&&p.car===coach);
  return index>=0?index:undefined;
}
