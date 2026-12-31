// Cab, aisle and deck viewpoints are supplied by each rolling-stock model.
// Their coordinates stay in the local frame of the consist (nose at z=0).
import {clamp} from './layout.js';
import {pose} from './controls.js';

const known=new WeakMap(),empty=[];
const valid=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
export function trainViews(train){
  if(!train?.userData?.vistasInteriores)return empty;
  if(known.has(train))return known.get(train);
  const views=[];
  for(const raw of train.userData.vistasInteriores()||[]){
    if(!valid(raw.ojo)||!valid(raw.mira))continue;
    const id=String(raw.id||'salon');
    const name=String(raw.nombre||(id==='cabina'?'Cabina':'Salón'));
    const q=raw.viaje;
    const travel=valid(q?.ojo)&&valid(q?.mira)?{id,name,eye:q.ojo,target:q.mira,
      fov:clamp(Number(q.fov)||Number(raw.fov)||68,28,106)}:null;
    views.push({id,name,eye:raw.ojo,target:raw.mira,fov:clamp(Number(raw.fov)||68,28,106),travel});
  }
  known.set(train,views);
  return views;
}

export function cabinPose(view,train){
  const project=train.userData.proyectarVista;
  const current=project?.({ojo:view.eye,mira:view.target});
  const q=pose(current?.ojo||view.eye,current?.mira||view.target,true);
  const origin=train.position;
  q.x+=origin.x;q.y+=origin.y;q.z+=origin.z;
  return q;
}

export function movingViews(item,arrival){
  const train=item?.group,views=trainViews(train);
  if(!item?.inScene||!views.length)return empty;
  const leads=arrival&&!item.track.through;
  const cab=views.find(v=>v.id===(leads?'cabina':'cabina-cola'))||
    views.find(v=>v.id==='cabina');
  const out=[];
  if(cab)out.push(cab);
  for(const v of views)if(!v.id.startsWith('cabina'))out.push(v);
  const {z0,z1}=item.track;
  // Disable on-board views as their car leaves the represented track. The
  // studio still exposes every cabin fitted to that train.
  return out.filter(v=>{
    const p=train.position.z+v.eye[2];
    return p>=z0-.74&&p<=z1+.74;
  });
}
