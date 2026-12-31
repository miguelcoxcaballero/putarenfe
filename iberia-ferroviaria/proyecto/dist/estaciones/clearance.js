// A small spatial index of oriented profiles near eye height. An escalator
// can pass above a waiting area and a bank of signs above a platform. An XZ
// footprint alone cannot tell whether a camera fits below them.
const pitch=3.25;
const bin=(x,z)=>Math.floor(x/pitch)*65536+Math.floor(z/pitch);
const clear=(m,i,x,y,z,pad)=>{
  const dx=x-m[i],dy=y-m[i+1],dz=z-m[i+2];
  return Math.abs(dx*m[i+3]+dy*m[i+4]+dz*m[i+5])>m[i+6]+pad||
    Math.abs(dx*m[i+7]+dy*m[i+8]+dz*m[i+9])>m[i+10]+pad||
    Math.abs(dx*m[i+11]+dy*m[i+12]+dz*m[i+13])>m[i+14]+pad;
};
export function clearances(row){
  const grid=new Map(),values=[];
  const bottom=row.level.y+.756,top=row.level.y+5.73;
  for(const name of ['base','cover','rails','services']){
    if(row.pack?.[name])continue;
    for(const mesh of row[name].children){
      if(!mesh.userData.stationBatch||mesh.material.transparent)continue;
      const m=mesh.instanceMatrix.array;
      for(let i=0;i<m.length;i+=16){
        const x=m[i+12],y=m[i+13],z=m[i+14];
        const dy=Math.abs(m[i+1])+Math.abs(m[i+5])+Math.abs(m[i+9]);
        if(y+dy*.5<bottom||y-dy*.5>top||dy<.056)continue;
        const w=Math.hypot(m[i],m[i+1],m[i+2]);
        const h=Math.hypot(m[i+4],m[i+5],m[i+6]);
        const d=Math.hypot(m[i+8],m[i+9],m[i+10]);
        if(!(w*h*d>.004)||Math.min(w,h,d)<.014)continue;
        const dx=.43+(Math.abs(m[i])+Math.abs(m[i+4])+Math.abs(m[i+8]))*.5;
        const dz=.43+(Math.abs(m[i+2])+Math.abs(m[i+6])+Math.abs(m[i+10]))*.5;
        if(dx*dz>264)continue;
        const index=values.length;
        values.push(x,y,z,m[i]/w,m[i+1]/w,m[i+2]/w,w*.5,
          m[i+4]/h,m[i+5]/h,m[i+6]/h,h*.5,m[i+8]/d,m[i+9]/d,m[i+10]/d,d*.5);
        for(let a=Math.floor((x-dx)/pitch);a<=Math.floor((x+dx)/pitch);a++){
          for(let b=Math.floor((z-dz)/pitch);b<=Math.floor((z+dz)/pitch);b++){
            const id=a*65536+b,group=grid.get(id);
            if(group)group.push(index);else grid.set(id,[index]);
          }
        }
      }
    }
  }
  if(!values.length)return null;
  const data=new Float32Array(values);
  function blocked(x,y,z,pad=.11){
    const group=grid.get(bin(x,z));
    if(!group)return false;
    for(const i of group)if(!clear(data,i,x,y,z,pad))return true;
    return false;
  }
  function cost(eye,at){
    if(blocked(eye[0],eye[1],eye[2],.239))return 180;
    const dx=at[0]-eye[0],dy=at[1]-eye[1],dz=at[2]-eye[2];
    const d=Math.hypot(dx,dy,dz);
    for(let i=.238;i<Math.min(7.7,d*.84);i+=.213){
      const f=i/d;
      if(blocked(eye[0]+dx*f,eye[1]+dy*f,eye[2]+dz*f,i<1?.209:.133))return 74/(1+i*.7);
    }
    return 0;
  }
  return {blocked,cost};
}
