// One floating texture, rebuilt per position (96 KiB), shared by every tree,
// portal, structure and instanced sleeper. Only the rolling stock and its
// eyes require the more precise, double-precision CPU transformations.
import * as T from './vendor/three.js';

const width=2048,step=2,zero=1640;
const S=T.TSL;

function deformation(table,land){
  return S.Fn(()=>{
    // At this point in Three the instance transform has been applied. Batch
    // nodes are world-aligned except for their common advancing Z offset.
    const p=S.positionLocal;
    const shift=S.modelPosition.z;
    const z=p.z.add(shift).toVar();
    const f=z.add(zero).div(step).clamp(0,width-1.0001).toVar();
    const i=S.int(S.floor(f)).toVar();
    const read=row=>{
      const a=S.textureLoad(table,S.ivec2(i,row));
      const b=S.textureLoad(table,S.ivec2(i.add(1),row));
      return S.mix(a,b,S.fract(f)).toVar();
    };
    const u=read(0),v=read(1);
    const dist=z.sub(f.mul(step).sub(zero));
    const back=p.y.mul(v.z).add(dist).toVar();
    const x=u.x.add(p.x.mul(v.x)).add(back.mul(v.y));
    const y=u.y.add(p.y.mul(v.w));
    const zz=u.z.sub(p.x.mul(v.y)).add(back.mul(v.x)).sub(shift);
    if(!land)return S.vec3(x,y,zz);
    const remote=S.smoothstep(S.float(80),S.float(345),S.abs(p.x));
    const slope=read(2);
    const valley=slope.x.mul(S.float(1).sub(S.smoothstep(S.float(25),S.float(108),S.abs(p.x))));
    return S.mix(S.vec3(x,y.sub(valley),zz),p,remote);
  })();
}

function copySurface(m){
  const converted=m.isMeshBasicMaterial?new T.MeshBasicNodeMaterial():new T.MeshStandardNodeMaterial();
  for(const field of ['name','side','color','map','normalMap','normalScale','roughness','roughnessMap',
    'metalness','metalnessMap','emissive','emissiveIntensity','emissiveMap','vertexColors','alphaTest',
    'transparent','opacity','depthWrite','depthTest','polygonOffset','polygonOffsetUnits','polygonOffsetFactor',
    'toneMapped','fog','forceSinglePass','envMapIntensity','blending','alphaMap','userData']){
    if(field in m&&field in converted)converted[field]=m[field];
  }
  return converted;
}

export function trackShape(axis,look){
  const row=width*4;
  const values=new Float32Array(row*3);
  const table=new T.DataTexture(values,width,3,T.RGBAFormat,T.FloatType);
  table.name='Eje ferroviario local';
  table.minFilter=table.magFilter=T.NearestFilter;
  table.generateMipmaps=false;
  const mappers=[deformation(table,false),deformation(table,true)];
  const maps=[new Map(),new Map()];
  let latest=-Infinity,closed=false;
  const q={};
  function apply(group,land=false){
    const layer=land?1:0,materials=maps[layer];
    group.traverse(mesh=>{
      if(!mesh.isMesh||mesh.userData.railAxis)return;
      const original=mesh.material;
      if(!materials.has(original)){
        const material=original.isNodeMaterial?original:copySurface(original);
        material.positionNode=mappers[layer];
        materials.set(original,material);
        if(!original.map&&look.pending.length)Promise.allSettled([...look.pending]).then(()=>{
          if(closed||!original.map||original.map===material.map)return;
          material.map=original.map;material.normalMap=original.normalMap;
          material.needsUpdate=true;look.invalidate();
        });
      }
      mesh.material=materials.get(original);
      mesh.userData.railAxis=true;
      // Frustum planes see the undecorated straight track. The coarse
      // section / tile selection still happens on CPU before rendering.
      if(!land)mesh.frustumCulled=false;
      else if(mesh.geometry){
        const g=mesh.geometry;
        if(!g.userData.railBound){
          if(!g.boundingSphere)g.computeBoundingSphere();
          g.boundingSphere.radius+=190;
          g.userData.railBound=true;
        }
      }
    });
  }
  function update(s){
    if(latest===s)return;
    latest=s;
    axis.at(s);
    for(let i=0,k=0;i<width;i++,k+=4){
      const z=step*i-zero;
      axis.local(z,q);
      const run=axis.works(s-z);
      const depth=run?.type===2?Math.min(33,Math.sqrt(run.end-run.s)*1.3,
        Math.min(s-z-run.s,run.end-s+z)*.48):0;
      values[k]=q.x;values[k+1]=q.y;values[k+2]=q.z;
      values[k+3]=q.giro;
      values[row+k]=Math.cos(q.giro);values[row+k+1]=Math.sin(q.giro);
      values[row+k+2]=Math.sin(q.pendiente);values[row+k+3]=Math.cos(q.pendiente);
      values[row*2+k]=depth;
    }
    table.needsUpdate=true;
  }
  return {apply,update,dispose(){
    closed=true;table.dispose();
    for(const entries of maps){
      for(const [source,material] of entries)if(source!==material)material.dispose();
      entries.clear();
    }
  }};
}
