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
    const footprint=slope.y.mul(S.float(1).sub(S.smoothstep(slope.z,slope.z.add(39),S.abs(p.x))));
    const ground=S.mix(y.sub(valley),u.y.sub(4.5).sub(valley),footprint);
    return S.mix(S.vec3(x,ground,zz),p,remote.mul(S.float(1).sub(footprint)));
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

// Keep the contact wire and its supports physical. A pole that passes
// directly between an exterior camera and the train fades across the sight
// line. From the cab, a window or the far side it stays completely opaque.
export function offsetPoles(){
  const facing=S.uniform(new T.Vector4(0,0,1,0));
  const paint=new Map(),direction=new T.Vector3();
  const alpha=S.Fn(()=>{
    const delta=S.positionWorld.sub(S.cameraPosition).toVar();
    const t=delta.dot(facing.xyz).toVar();
    const lateral=delta.sub(facing.xyz.mul(t)).length();
    const distance=facing.w.sub(t);
    const outside=S.smoothstep(S.float(1.34),S.float(2.84),distance);
    const radius=t.mul(.185).clamp(.97,5.6);
    const block=S.float(1).sub(S.smoothstep(radius.mul(.61),radius,lateral));
    return S.float(1).sub(block.mul(outside).mul(.919));
  })();
  function apply(node){
    node.traverse(q=>{
      if(!q.isMesh||q.material.transparent)return;
      const source=q.material;
      if(!paint.has(source)){
        const m=copySurface(source);
        m.positionNode=source.positionNode||null;
        m.transparent=true;m.depthWrite=false;m.forceSinglePass=true;
        m.opacityNode=alpha;paint.set(source,m);
      }
      q.material=paint.get(source);
    });
  }
  function eye(camera,range){
    camera.getWorldDirection(direction);
    facing.value.set(direction.x,direction.y,direction.z,range||0);
  }
  return {apply,eye,dispose(){for(const m of paint.values())m.dispose();paint.clear()}};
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
  let latest=-Infinity,closed=false,site=null;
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
      const shoulder=site?.urbanRadius?176:21;
      values[row*2+k+1]=site?Math.max(0,Math.min(1,(s-z-site.from+shoulder)/shoulder,(site.to-s+z+shoulder)/shoulder)):0;
      values[row*2+k+2]=site?.urbanRadius||site?.radius||0;
    }
    table.needsUpdate=true;
  }
  return {apply,update,station(next){latest=-Infinity;site=next},dispose(){
    closed=true;table.dispose();
    for(const entries of maps){
      for(const [source,material] of entries)if(source!==material)material.dispose();
      entries.clear();
    }
  }};
}
