// Precipitation in metres, not an overlay on the camera. Drops use the same
// depth buffer as vehicles and doors and are excluded from roofed spaces.
import * as T from './vendor/three.js';
import {clamp,rad,seeded} from './layout.js';

const unit=x=>Number.isFinite(x)?clamp(x,0,1):0;
const wrap=(v,p)=>v-p*Math.floor(v/p+.5);
export function atmosphere(options={},enabled=true){
  if(!enabled)return {cloud:.25,fog:0,intensity:0,rain:false,snow:false,storm:false};
  const {rain=false,snow=false,storm=false}=options;
  const intensity=rain||snow?unit(options.intensity??.61):0;
  const cloud=Math.max(unit(options.cloud??.25),intensity?.68+.32*intensity:0);
  return {cloud,intensity,rain,snow,storm,fog:unit(options.fog)};
}

export function solar(layout,minute,date,preset){
  // Solar position on the Iberian peninsula. The simulation uses civil
  // minutes, including the last-Sunday changes of time in Spain. Seasonal
  // declination and equation of time use NOAA's fractional-year series.
  const [year,month,day]=String(date||'2026-06-21').slice(0,10).split('-').map(Number);
  const midnight=Date.UTC(year,month-1,day),start=Date.UTC(year,0,1);
  const now=midnight+(minute||0)*60000;
  const lastSunday=(month,h)=>{
    const last=Date.UTC(year,month,0,h);
    return last-new Date(last).getUTCDay()*86400000;
  };
  const summer=now>=lastSunday(3,2)&&now<lastSunday(10,3);
  const gamma=2*Math.PI*(now-start-43200000)/(Date.UTC(year+1,0,1)-start);
  const c=Math.cos(gamma),s=Math.sin(gamma),c2=Math.cos(gamma*2),s2=Math.sin(gamma*2);
  const eq=229.18*(.000075+.001868*c-.032077*s-.014615*c2-.040849*s2);
  const lon=Number.isFinite(layout.lon)?layout.lon:-3.68;
  const hour=preset==='day'?13:preset==='night'?23:(minute+4*lon+eq)/60-(summer?2:1);
  const declination=.006918-.399912*c+.070257*s-.006758*c2+.000907*s2
    -.002697*Math.cos(3*gamma)+.00148*Math.sin(3*gamma);
  const latitude=rad(layout.lat||40);
  const base=Math.sin(latitude)*Math.sin(declination),scale=Math.cos(latitude)*Math.cos(declination);
  const angle=preset==='sunset'?Math.acos(clamp((Math.sin(.171)-base)/scale,-1,1)):rad(15*(hour-12));
  const elevation=preset==='day'?.847:Math.asin(clamp(base+scale*Math.cos(angle),-1,1));
  const daylight=clamp((elevation+.22)/.309,0,1);
  const gold=clamp(1-Math.abs(elevation-.08)/.37,0,1);
  const azimuth=Math.PI+Math.atan2(Math.sin(angle),
    Math.cos(angle)*Math.sin(latitude)-Math.tan(declination)*Math.cos(latitude));
  const yaw=rad(layout.bearing||0)-azimuth;
  return {daylight,gold,elevation,yaw};
}

export function roofMap(layout){
  const top=layout.halls.concat(layout.roofs).map(r=>{
    const theta=rad(r.angle||0);
    return {x:r.x,z:r.z,w:r.w*.5+.35,d:r.d*.5+.35,y:r.y+(r.h||6),
      c:Math.cos(theta),s:Math.sin(theta)};
  }).sort((a,b)=>b.y-a.y);
  // Intersect a vertical drop with the highest roof. The outlines also
  // cover stairs beneath a plaza or concourse on a higher level.
  return (x,z)=>{
    for(const r of top){
      const dx=x-r.x,dz=z-r.z;
      if(Math.abs(r.c*dx-r.s*dz)<=r.w&&Math.abs(r.s*dx+r.c*dz)<=r.d)return r.y;
    }
    return layout.bottom-.665;
  };
}
function particles(n){
  const positions=new T.BufferAttribute(new Float32Array(12*n),3).setUsage(T.DynamicDrawUsage);
  const colors=new T.BufferAttribute(new Uint8Array(16*n),4,true).setUsage(T.DynamicDrawUsage);
  const indices=new Uint16Array(n*6);
  for(let i=0;i<n;i++){
    const k=4*i;
    indices.set([k,k+1,k+2,k,k+2,k+3],6*i);
  }
  const geo=new T.BufferGeometry();
  geo.setIndex(new T.BufferAttribute(indices,1));
  geo.setAttribute('position',positions);geo.setAttribute('color',colors);
  const mat=new T.MeshBasicMaterial({transparent:true,vertexColors:true,
    depthWrite:false,side:T.DoubleSide,fog:false});
  mat.forceSinglePass=true;
  const mesh=new T.Mesh(geo,mat);
  mesh.frustumCulled=false;mesh.visible=false;mesh.name='Precipitación';
  return mesh;
}

export function precipitation(scene,layout,gpu){
  const roof=roofMap(layout),random=seeded('lluvia'+layout.id);
  const count=gpu.software?985:gpu.detailed?3710:1772;
  let mesh,seeds;
  function prepare(){
    mesh=particles(count);
    seeds=new Float32Array(4*count);
    for(let i=0;i<seeds.length;i++)seeds[i]=random();
    scene.add(mesh);
  }
  return function refresh(time,camera,range,data,section,journey=null){
    const {intensity:k,snow,storm,daylight}=data;
    if(!k||range>126||section){
      if(mesh)mesh.visible=false;
      return 0;
    }
    if(!mesh)prepare();
    const {position:eye,matrixWorld}=camera,m=matrixWorld.elements;
    const {geometry:g,material}=mesh,pos=g.attributes.position,col=g.attributes.color;
    const N=Math.ceil(count*(.16+.84*k)),speed=snow?1.154:8.1;
    const wx=storm?3.5:snow?.433:1.04,wz=storm?-1.17:snow?-.189:-.246;
    const width=snow?.021:.008;
    const dim=1-clamp((range-64)/62,0,1);
    const cx=eye.x-m[8]*8,cy=eye.y-m[9]*6.5,cz=eye.z-m[10]*8;
    let active=0;
    for(let i=0;i<N;i++){
      const j=i*4,t=seeds[j],v=.75+.43*t;
      const wander=snow?.174*Math.sin(time*(1.9+t)+24*t):0;
      const x=cx+wrap(29*seeds[j+1]+wx*time+wander-cx,29);
      const y=cy+wrap(18*seeds[j+2]-speed*v*time-cy,18);
      const z=cz+wrap(29*seeds[j+3]+wz*time-wander*.53+(journey?.distance||0)-cz,29);
      const dx=x-eye.x,dy=y-eye.y,dz=z-eye.z;
      const depth=-dx*m[8]-dy*m[9]-dz*m[10];
      if(depth<.951||depth>24)continue;
      if(journey?.active){
        const {height,width,length}=journey.profile;
        if(y<-.22||Math.abs(x)<width*.5+.15&&z>0&&z<length&&y<height+.15)continue;
      }else if(y<roof(x,z)+.122)continue;
      const dist=dx*dx+dy*dy+dz*dz;
      if(dist>535)continue;
      const w=width*(.69+.45*t+depth*.027),length=snow?w:(.118+.137*k)*v;
      const train=journey?.playing?journey.speed/3.6:0;
      const ux=length*(snow?m[4]:-wx/speed),uy=length*(snow?m[5]:1),
        uz=length*(snow?m[6]:-wz/speed)-Math.min(.61,train*(snow?.003:.009));
      const p=4*active++;
      pos.setXYZ(p,x+ux,y+uy,z+uz);
      pos.setXYZ(p+1,x+w*m[0],y+w*m[1],z+w*m[2]);
      pos.setXYZ(p+2,x-ux*.73,y-uy*.73,z-uz*.73);
      pos.setXYZ(p+3,x-w*m[0],y-w*m[1],z-w*m[2]);
      const alpha=dim*clamp((535-dist)*.0057,0,1)*clamp((depth-.951)*.59,0,1);
      const low=snow?.83:.068;
      col.setXYZW(p,1,1,1,alpha*low);
      col.setXYZW(p+1,1,1,1,alpha);
      col.setXYZW(p+2,1,1,1,alpha*(snow?.83:.58));
      col.setXYZW(p+3,1,1,1,alpha);
    }
    mesh.visible=active>0;
    if(active){
      material.color.set(snow?0xf1f6ff:0xc2d6ec).multiplyScalar(.69+.31*daylight);
      material.opacity=snow?.89:.35+.21*k;
      g.setDrawRange(0,6*active);
      col.needsUpdate=pos.needsUpdate=true;
    }
    return active;
  };
}
