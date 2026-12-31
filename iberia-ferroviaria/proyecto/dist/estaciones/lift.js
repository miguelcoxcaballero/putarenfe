// Coupled first-person view and movable cabin. Coordinates are in station
// metres. Both floors must have a verified, unobstructed door apron. For
// other configurations the normal direct level selector remains available.
const limit=t=>Math.max(0,Math.min(1,t));
const ease=t=>t*t*(3-2*t);
const smooth=t=>t*t*t*(10+t*(6*t-15));
const mix=(a,b,t)=>a+(b-a)*t;
const towards=(a,b)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a));

export function liftPlacement(types,f){
  if(!types)return null;
  for(const t of types){
    if(t.id!=='ascensor')continue;
    for(const s of t.sitios){
      if(Math.abs(s.x-f.x)<.17&&Math.abs(s.z-f.z)<.17)return s;
    }
  }
  return null;
}

export function liftTrip(site,link,pose,from,to,paths){
  if(!site||!link.lift||!from||!to||!site.est)return null;
  const {x,y,z,giro,datos,est}=site;
  const origin=from.y-y,target=to.y-y;
  const stops=datos.paradas||[0,datos.alto];
  const a=stops.findIndex(v=>Math.abs(v-origin)<.051);
  const b=stops.findIndex(v=>Math.abs(v-target)<.051);
  if(a<0||b<0||a===b)return null;
  const dx=Math.sin(giro),dz=Math.cos(giro);
  const width=datos.fondo||link.feature.d;
  const distance=width*.5+1.014;
  const door={x:x+dx*distance,z:z+dz*distance};
  const span=Math.hypot(pose.x-door.x,pose.z-door.z);
  if(span>3.32||!paths.surface(to,door.x,door.z))return null;
  const n=Math.max(Math.ceil(span/.16),1);
  for(let i=1;i<=n;i++){
    const tx=mix(pose.x,door.x,i/n),tz=mix(pose.z,door.z,i/n);
    if(!paths.surface(from,tx,tz))return null;
  }
  const start={...pose},height=pose.y-from.y;
  const enterYaw=towards(start.yaw,giro),exitYaw=enterYaw+Math.PI;
  const landing={...door,y:to.y+height,yaw:exitYaw,tilt:.037,range:0};
  const ready=Math.max(.81,span/1.82);
  const entry=1+distance*.22;
  const inside=ready+entry;
  const depart=inside+.81;
  const duration=Math.max(2.2,Math.min(4.97,Math.abs(target-origin)*.365));
  const arrive=depart+duration,exit=arrive+.95;
  const end=exit+entry;
  let t=0;
  function release(complete=true){
    Object.assign(est,{pasajero:false,fase:'espera',parada:complete?b:a,
      y:complete?target:origin,reloj:6.42,puerta:1});
  }
  function tick(dt){
    t=Math.min(t+Math.max(0,dt),end);
    const phase=(first,last)=>ease(limit((t-first)/(last-first)));
    const approach=phase(0,ready),enter=phase(ready,inside),out=phase(exit,end);
    const moving=smooth(limit((t-depart)/duration));
    const aboard=enter-out;
    const level=mix(origin,target,moving);
    const call=phase(0,ready)-phase(inside,depart);
    const leave=phase(arrive,exit);
    Object.assign(est,{pasajero:true,fase:'espera',parada:t<arrive?a:b,
      y:level,puerta:call+leave});
    const gaze=phase(inside-.08,depart+1.04);
    const head=phase(ready+.3,inside)-phase(depart+.12,depart+1.51);
    pose.x=mix(start.x,door.x,approach)-dx*(distance+.175)*aboard;
    pose.z=mix(start.z,door.z,approach)-dz*(distance+.175)*aboard;
    pose.y=y+level+height+aboard*.019;
    pose.yaw=mix(start.yaw,enterYaw,approach)+Math.PI*gaze;
    pose.tilt=mix(start.tilt,landing.tilt,approach)+.115*head;
    return t/end;
  }
  return {link:{...link,riding:true},landing,to,release,tick};
}
