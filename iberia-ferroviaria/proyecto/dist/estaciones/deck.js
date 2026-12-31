// The station outline on a traveller map is not the shape of the slab. In
// particular, the concourse of Chamartín is divided by open courtyards. Use
// the actual triangles in the local station mesh for the walking camera and
// the crowd. Keep projected triangles rather than sampling a raster, so a
// narrow bridge or a diagonal opening stays at its surveyed coordinates.
import * as T from './vendor/three.js';
import {contains} from './structure.js';

const pitch=3.625;
const {abs,min,max,floor}=Math;
const cell=(x,z)=>floor(x/pitch)*65536+floor(z/pitch);
function bin(grid,x0,z0,x1,z1,i){
  for(let u=floor(x0/pitch);u<=floor(x1/pitch);u++){
    for(let v=floor(z0/pitch);v<=floor(z1/pitch);v++){
      const k=u*65536+v,g=grid.get(k);
      if(g)g.push(i);else grid.set(k,[i]);
    }
  }
}
function build(row){
  const y=row.level.y,paving=[],barriers=[],walk=new Map(),edges=new Map();
  const m=new T.Matrix4(),local=new T.Matrix4(),box=new T.Box3();
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  const p=new T.Vector3(),q=new T.Vector3();
  const lower=y+.864,upper=y+1.66;
  const line=(u,v,h,out)=>out.copy(u).lerp(v,(h-u.y)/(v.y-u.y));
  function cross(h){
    // Intersect a wall or parapet with a horizontal cut at belt / eye level.
    const ab=(a.y<h)!==(b.y<h),bc=(b.y<h)!==(c.y<h);
    if(ab)line(a,b,h,p);
    else if(bc)line(b,c,h,p);
    else return;
    if(ab&&bc)line(b,c,h,q);
    else line(c,a,h,q);
    const dx=q.x-p.x,dz=q.z-p.z,len=dx*dx+dz*dz;
    if(len<.000025)return;
    bin(edges,min(p.x,q.x)-.425,min(p.z,q.z)-.425,
      max(p.x,q.x)+.425,max(p.z,q.z)+.425,barriers.length);
    barriers.push(p.x,p.z,dx,dz,1/len);
  }
  function read(o,ground){
    if(!o.isMesh||o.isSkinnedMesh||o.userData.stationBatch||o.userData.movil)return;
    const geo=o.geometry,pos=geo.attributes.position;
    if(!pos||pos.itemSize!==3)return;
    if(!geo.boundingBox)geo.computeBoundingBox();
    // On low-power devices the renderer compacts the visible subset in
    // place. Navigation must always see the complete source geometry.
    const ix=geo.userData.surveyIndices||geo.index?.array,n=ix?ix.length:pos.count;
    const original=o.userData.surveyInstances;
    const count=o.isInstancedMesh?(original?original.length/16:o.count):1;
    o.updateWorldMatrix(true,false);
    const floorMaterial=ground&&!o.material?.transparent&&!/vidrio|cristal|glass/i.test(o.name);
    for(let k=0;k<count;k++){
      if(o.isInstancedMesh){
        if(original)local.fromArray(original,k*16);else o.getMatrixAt(k,local);
        m.multiplyMatrices(o.matrixWorld,local);
      }
      else m.copy(o.matrixWorld);
      box.copy(geo.boundingBox).applyMatrix4(m);
      if(box.max.y<y-.044||box.min.y>upper)continue;
      const slab=floorMaterial&&box.min.y<=y+.044;
      if(!slab&&box.max.y<lower)continue;
      for(let i=0;i<n;i+=3){
        a.fromBufferAttribute(pos,ix?ix[i]:i).applyMatrix4(m);
        b.fromBufferAttribute(pos,ix?ix[i+1]:i+1).applyMatrix4(m);
        c.fromBufferAttribute(pos,ix?ix[i+2]:i+2).applyMatrix4(m);
        const bottom=min(a.y,b.y,c.y),top=max(a.y,b.y,c.y);
        if(bottom<lower&&top>=lower)cross(lower);
        else if(bottom<upper&&top>=upper)cross(upper);
        if(!slab||top>y+.044||bottom<y-.044||top-bottom>.016)continue;
        const bx=b.x-a.x,bz=b.z-a.z,cx=c.x-a.x,cz=c.z-a.z;
        const det=bx*cz-bz*cx;
        if(abs(det)<.001)continue;
        bin(walk,min(a.x,b.x,c.x)-.006,min(a.z,b.z,c.z)-.006,
          max(a.x,b.x,c.x)+.006,max(a.z,b.z,c.z)+.006,paving.length);
        paving.push(a.x,a.z,cz/det,-cx/det,-bz/det,bx/det);
      }
    }
  }
  for(const name of ['base','rails','cover']){
    row.pack[name]?.traverse(o=>read(o,name!=='cover'));
  }
  const planes=new Float32Array(paving),lines=new Float32Array(barriers);
  function supported(x,z){
    if(!planes.length)return true;
    const list=walk.get(cell(x,z));
    if(!list)return false;
    for(const i of list){
      const dx=x-planes[i],dz=z-planes[i+1];
      const u=dx*planes[i+2]+dz*planes[i+3];
      if(u<-.000015||u>1.000015)continue;
      const v=dx*planes[i+4]+dz*planes[i+5];
      if(v>=-.000015&&u+v<=1.000015)return true;
    }
    return false;
  }
  function blocked(x,z,r){
    const list=edges.get(cell(x,z));
    if(!list)return false;
    for(const i of list){
      const dx=x-lines[i],dz=z-lines[i+1],u=lines[i+2],v=lines[i+3];
      const a=max(0,min(1,(dx*u+dz*v)*lines[i+4]));
      if((dx-u*a)**2+(dz-v*a)**2<r*r)return true;
    }
    return false;
  }
  return {supported,blocked,triangles:planes.length/6,walls:lines.length/5};
}

export function surveyedDeck(row){
  if(!row.pack?.base&&!row.pack?.rails)return null;
  const reserve=[...(!row.pack.base?row.level.halls:[]),
    ...(!row.pack.rails?[...row.level.platforms,...row.level.aprons||[]]:[])];
  let index;
  const get=()=>index||=build(row);
  return {
    get triangles(){return get().triangles},
    get walls(){return get().walls},
    supports(x,z,r=.109){
      if(reserve.some(f=>contains(f,x,z,-r)))return true;
      const {supported}=get();
      return supported(x,z)&&(!r||(supported(x+r,z)&&supported(x-r,z)&&supported(x,z+r)&&supported(x,z-r)));
    },
    blocked(x,z,r=.171){return get().blocked(x,z,min(r,.413))}
  };
}
