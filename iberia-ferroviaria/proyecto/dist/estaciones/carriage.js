// Cab, aisle and deck viewpoints are supplied by each rolling-stock model.
// Their coordinates stay in the local frame of the consist (nose at z=0).
import {clamp} from './layout.js';
import {pose} from './controls.js';

const known=new WeakMap(),empty=[];
const valid=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
function interiorPositions(raw){
  const seats=Array.isArray(raw.asientos);
  const points=seats?raw.asientos:raw.ruta;
  if(!Array.isArray(points)||points.length<2)return null;
  const positions=[],coaches=[];
  let distance=0;
  for(const p of points){
    if(!valid(p.ojo)||!valid(p.mira))continue;
    if(positions.length){
      const prev=positions.at(-1).eye;
      const span=seats?1:Math.hypot(...p.ojo.map((v,i)=>v-prev[i]));
      if(span<.001)continue;
      distance+=span;
    }
    if(seats&&p.coche!=null){
      const name=['Coche '+p.coche,p.piso].filter(Boolean).join(' · ');
      if(name!==coaches.at(-1)?.name)coaches.push({name,first:distance});
      coaches.at(-1).last=distance;
    }
    positions.push({eye:p.ojo,target:p.mira,name:p.nombre||'',distance,coach:coaches.length-1,car:p.coche});
  }
  if(!distance)return null;
  const start=positions[(seats?raw.indiceAsiento:raw.indiceRuta)||0]?.distance||0;
  return {seats,positions,coaches,start,max:distance};
}

export function interiorAt(view,meter){
  const road=view?.positions;
  if(!road)return null;
  const {seats,positions,start,max}=road;
  const pos=clamp(Number.isFinite(meter)?meter:start,0,max);
  if(seats){
    const index=Math.round(pos),entry=positions[index];
    return {...entry,value:index,max,seats,coaches:road.coaches};
  }
  const next=positions.findIndex(p=>p.distance>=pos);
  const b=positions[next<0?positions.length-1:next];
  const a=positions[Math.max(0,next-1)];
  const t=(pos-a.distance)/Math.max(.0001,b.distance-a.distance);
  const point=key=>a[key].map((x,i)=>x+t*(b[key][i]-x));
  const name='Pasillo · '+pos.toFixed(1).replace('.',',')+' de '+max.toFixed(1).replace('.',',')+' m';
  return {name,eye:point('eye'),target:point('target'),value:pos,max,seats};
}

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
    views.push({id,name,eye:raw.ojo,target:raw.mira,fov:clamp(Number(raw.fov)||68,28,106),
      travel,positions:interiorPositions(raw)});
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
  const salon=views.find(v=>v.id==='salon');
  if(salon)out.push(salon);
  for(const v of views)if(v!==salon&&!v.id.startsWith('cabina'))out.push(v);
  const {z0,z1}=item.track;
  // Disable on-board views as their car leaves the represented track. The
  // studio still exposes every cabin fitted to that train.
  return out.filter(v=>{
    const p=train.position.z+v.eye[2];
    return p>=z0-.74&&p<=z1+.74;
  });
}
