// Low-power rendering of surveyed buildings. Keep the workshop coordinates
// and the full navigation mesh. Draw only the visible islands and copies.
// In each island the principal faces come first, and small details such as
// rivets can be dropped once they project to less than a pixel.
import {curvaActiva} from './curva.js';
import * as T from './vendor/three.js';

const {sqrt,abs,min,max}=Math;
const matrix=new T.Matrix4(),box=new T.Box3();
const limits=[0,.006,.01,.016,.026,.042,.068,.11,.178,.288,.466,.754,1.22,1.974,3.194];
const limit2=limits.map(x=>x*x);
const full=limits.length-1;

function band(metric2){
  let lo=0,hi=full;
  while(lo<hi){
    const k=(lo+hi+1)>>1;
    if(metric2>=limit2[k])lo=k;
    else hi=k-1;
  }
  return lo;
}

// Use physical area with a lower bound for long lines and narrow strips.
// The bound keeps rail heads, long handrails and tension rods continuous.
function classify(pos,index,first,length){
  const order=new Uint8Array(length/3),count=new Uint32Array(limits.length);
  for(let i=first,j=0;i<first+length;i+=3,j++){
    const a=3*index[i],b=3*index[i+1],c=3*index[i+2];
    const x=pos[b]-pos[a],y=pos[b+1]-pos[a+1],z=pos[b+2]-pos[a+2];
    const u=pos[c]-pos[a],v=pos[c+1]-pos[a+1],w=pos[c+2]-pos[a+2];
    const h=y*w-z*v,k=z*u-x*w,l=x*v-y*u;
    const area=sqrt(h*h+k*k+l*l);
    const edge=max(x*x+y*y+z*z,u*u+v*v+w*w,(x-u)**2+(y-v)**2+(z-w)**2);
    const tier=band(max(area*.788,edge*.0049));
    order[j]=tier;count[tier]+=3;
  }
  for(let i=full-1;i>=0;i--)count[i]+=count[i+1];
  const offset=count.slice(),copy=index.slice(first,first+length);
  for(let i=length-3,j=length/3-1;i>=0;i-=3,j--){
    const k=first+(offset[order[j]]-=3);
    index[k]=copy[i];index[k+1]=copy[i+1];index[k+2]=copy[i+2];
  }
  return count;
}

function bounds(b){
  const curva=curvaActiva();if(curva)b=curva.caja(b);
  const a=b.min,d=b.max;
  const x=(a.x+d.x)*.5,y=(a.y+d.y)*.5,z=(a.z+d.z)*.5;
  const w=d.x-x,h=d.y-y,l=d.z-z;
  return {x,y,z,w,h,l,size:max(w,h,l)*2};
}

function inside({x,y,z,w,h,l},planes){
  // An axis-aligned box avoids selecting an entire platform because a sphere
  // of 250 m radius overlaps the back of the camera.
  for(const p of planes){
    const n=p.normal;
    const d=n.x*x+n.y*y+n.z*z+p.constant;
    if(d<-(abs(n.x)*w+abs(n.y)*h+abs(n.z)*l)-.027)return false;
  }
  return true;
}

function distance(b,ctx,cast){
  let d=Infinity;
  if(inside(b,ctx.planes)){
    if(ctx.full)return 0;
    const {x,y,z,w,h,l}=b,eye=ctx.eye;
    const a=max(0,abs(eye.x-x)-w),c=max(0,abs(eye.y-y)-h),e=max(0,abs(eye.z-z)-l);
    d=sqrt(a*a+c*c+e*e);
    if(d>ctx.detailDepth&&b.size<4.64||d>ctx.hullDepth&&b.size<27.7)d=Infinity;
  }
  // Cached shadow rings cost nothing until they move. On a refresh their
  // off-camera occluders must still be submitted. Match the size of one
  // shadow texel in metres, not its apparent distance from the eye.
  if(cast&&ctx.shadows)for(const ring of ctx.shadows){
    if(ring.distance<d&&inside(b,ring.planes))d=ring.distance;
  }
  return d;
}
function detail(d,ctx,scale=1){
  const r=max(0,d-4.6)*ctx.pixel/scale;
  return band(r*r);
}

class StationCopies{
  constructor(mesh,cache){
    this.mesh=mesh;
    const g=mesh.geometry,ix=g.index;
    if(!cache.has(g))cache.set(g,classify(g.attributes.position.array,ix.array,0,ix.count));
    this.counts=cache.get(g);
    this.instances=[];
    const copies=mesh.isInstancedMesh;
    const n=copies?mesh.count:1;
    if(copies){
      this.source=mesh.userData.surveyInstances=mesh.instanceMatrix.array.slice();
      this.visible=Int32Array.from({length:n},(_,i)=>i);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    }
    for(let i=0;i<n;i++){
      if(copies)mesh.getMatrixAt(i,matrix);else matrix.copy(mesh.matrix);
      const b=bounds(box.copy(g.boundingBox).applyMatrix4(matrix));
      b.scale=matrix.getMaxScaleOnAxis();
      this.instances.push(b);
    }
    // All copies of the same steelwork share an index buffer. The amount
    // shown is specific to this local group, chosen immediately before draw.
    this.indices=ix.count;
    mesh.onBeforeRender=(renderer,scene,camera,geometry)=>geometry.setDrawRange(0,this.indices);
  }
  refresh(context){
    const {mesh,source,visible,counts,instances}=this;
    let closest=full,n=0,dirty=false;
    for(let i=0;i<instances.length;i++){
      const b=instances[i],d=distance(b,context,mesh.castShadow);
      if(d===Infinity)continue;
      const k=detail(d,context,b.scale);
      if(!counts[k])continue;
      closest=min(k,closest);
      if(source&&visible[n]!==i){
        const dest=mesh.instanceMatrix.array;
        visible[n]=i;dirty=true;
        for(let j=0;j<16;j++)dest[n*16+j]=source[i*16+j];
      }
      n++;
    }
    if(dirty)mesh.instanceMatrix.needsUpdate=true;
    if(source)mesh.count=n;
    this.indices=counts[closest];
    mesh.visible=!!(n&&this.indices);
  }
}

class StationIslands{
  constructor(mesh){
    this.mesh=mesh;
    const g=mesh.geometry,ix=g.index,pos=g.attributes.position.array;
    const pieces=g.userData.piezas||[{first:0,length:ix.count,box:g.boundingBox}];
    this.parts=pieces.map(p=>{
      const counts=classify(pos,ix.array,p.first,p.length);
      return {first:p.first,counts,b:bounds(p.box),n:p.length};
    });
    this.source=g.userData.surveyIndices=ix.array.slice();
    ix.setUsage(T.DynamicDrawUsage);
  }
  refresh(context){
    const {mesh,parts,source}=this,geom=mesh.geometry,ix=geom.index;
    let changed=false;
    for(const part of parts){
      const d=distance(part.b,context,mesh.castShadow);
      const n=d===Infinity?0:part.counts[detail(d,context)];
      if(n!==part.n){changed=true;part.n=n}
    }
    if(!changed)return;
    let total=0;
    for(const p of parts){
      if(!p.n)continue;
      ix.array.set(source.subarray(p.first,p.first+p.n),total);
      total+=p.n;
    }
    mesh.visible=total>0;
    if(!total)return;
    geom.setDrawRange(0,total);
    ix.clearUpdateRanges();ix.addUpdateRange(0,total);
    ix.needsUpdate=true;
  }
}

export function surveyDrawing(model){
  const layers=[],copies=new WeakMap();
  for(const row of model.levels){
    if(!row.pack)continue;
    for(const key of ['base','cover','rails','services']){
      const group=row.pack[key],items=[];
      if(!group)continue;
      group.traverse(mesh=>{
        if(!mesh.userData.stationPart||!mesh.geometry?.index)return;
        items.push(mesh.userData.estatica?new StationIslands(mesh):new StationCopies(mesh,copies));
      });
      layers.push({row,group,items,revision:-1});
    }
  }
  if(!layers.length)return null;
  return (ctx,range)=>{
    if(ctx.hardware){
      const fast=ctx.quality<2;
      ctx.detailDepth=(ctx.active&&fast?115:236)+range*1.78;
      ctx.hullDepth=(ctx.active&&fast?234:470)+range*2.15;
      ctx.pixel=ctx.threshold*(ctx.active?fast?1.12:.675:fast?.59:.371);
      for(const ring of ctx.shadows)ring.distance=ctx.full?0:4.6+.53*ring.texel/ctx.pixel;
    }else{
      ctx.detailDepth=(ctx.active?52:99)+range*1.12;
      ctx.hullDepth=(ctx.active?103:191)+range*1.52;
      ctx.pixel=ctx.threshold*(ctx.active?1.87:.92);
    }
    for(const layer of layers){
      if(!layer.row.container.visible||!layer.group.visible||layer.revision===ctx.revision)continue;
      layer.revision=ctx.revision;
      for(const item of layer.items)item.refresh(ctx);
    }
  };
}
