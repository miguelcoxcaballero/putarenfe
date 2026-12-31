// Floor contours in local metres. They describe passenger spaces and public
// services. Keep the actual polygons in the floor plan and in hit testing.
export function insideRoom(room,x,z){
  const pts=room.points;
  if(!pts||Math.abs(x-room.x)>room.w*.5||Math.abs(z-room.z)>room.d*.5)return false;
  let inside=false;
  for(let i=0,k=pts.length-1;i<pts.length;k=i++){
    const [x0,z0]=pts[k],[x1,z1]=pts[i];
    if((z0>z)!==(z1>z)&&x<x0+(x1-x0)*(z-z0)/(z1-z0))inside=!inside;
  }
  return inside;
}
function anchor(room){
  // A bounding-box centre can be in a wall on L-shaped galleries. Sample
  // scan lines and prefer the widest interior interval near the centre.
  let score=-1,point={x:room.x,z:room.z};
  for(let i=1;i<20;i++){
    const z=room.z+room.d*(i/20-.5),cuts=[];
    for(let j=1;j<room.points.length;j++){
      const [x0,z0]=room.points[j-1],[x1,z1]=room.points[j];
      if((z0>z)===(z1>z))continue;
      cuts.push(x0+(x1-x0)*(z-z0)/(z1-z0));
    }
    cuts.sort((a,b)=>a-b);
    for(let k=1;k<cuts.length;k+=2){
      const size=(cuts[k]-cuts[k-1])*(1-Math.abs(i-10)*.038);
      if(size>score){score=size;point={x:(cuts[k]+cuts[k-1])*.5,z}}
    }
  }
  return point;
}
export function publicRoom(raw,index){
  const points=[];
  for(const p of raw.points||[]){
    if(!Array.isArray(p)||p.length<2||!Number.isFinite(p[0])||!Number.isFinite(p[1]))continue;
    const prev=points.at(-1);
    if(!prev||prev[0]!==p[0]||prev[1]!==p[1])points.push(p.slice(0,2));
  }
  if(points.length<3)return null;
  if(points.at(-1)[0]!==points[0][0]||points.at(-1)[1]!==points[0][1])points.push([...points[0]]);
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity,surface=0;
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i],p=points[i-1];
    x0=Math.min(x,x0);x1=Math.max(x,x1);z0=Math.min(z,z0);z1=Math.max(z,z1);
    surface+=x*p[1]-z*p[0];
  }
  const area=Math.abs(surface)*.5;
  if(area<.041)return null;
  const room={...raw,points,area,index,angle:0,x:(x0+x1)*.5,z:(z0+z1)*.5,w:x1-x0,d:z1-z0};
  room.anchor=anchor(room);
  return room;
}
export function roomAt(level,x,z){
  return level.rooms?.find(room=>insideRoom(room,x,z));
}
