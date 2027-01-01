// One instanced draw can span a 700 m station. Compact the visible instances
// instead of submitting every truss and every sleeper. Only immutable batches
// created here are eligible. Animated people and imported layers own their LOD.
import {curvaActiva,enCurva} from './curva.js';
import * as T from './vendor/three.js';
import {surveyDrawing} from './pack-visibility.js';

const zero={x:0,y:0,z:0};
function intersects(planes,x,y,z,r){
  for(let i=0;i<6;i++){
    const p=planes[i],n=p.normal;
    if(n.x*x+n.y*y+n.z*z+p.constant< -r)return false;
  }
  return true;
}
class VisibleInstances{
  constructor(mesh){
    this.mesh=mesh;this.n=mesh.count;
    this.matrix=mesh.instanceMatrix.array.slice();
    this.colors=mesh.instanceColor?.array.slice();
    // The material pack adds metre-scale UVs and per-instance texture jitter.
    // These must move with each matrix when the visible batch is compacted.
    this.dimensions=mesh.geometry.attributes.medida;
    this.measures=this.dimensions?.array.slice();
    this.visible=new Int32Array(mesh.count);
    this.metrics=new Float32Array(mesh.count*3);
    const m=this.matrix;
    for(let i=0;i<mesh.count;i++){
      const k=i*16;
      const x=Math.hypot(m[k],m[k+1],m[k+2]);
      const y=Math.hypot(m[k+4],m[k+5],m[k+6]);
      const z=Math.hypot(m[k+8],m[k+9],m[k+10]);
      const max=Math.max(x,y,z),min=Math.min(x,y,z);
      this.metrics[i*3]=Math.sqrt(x*x+y*y+z*z)*.5;
      this.metrics[i*3+1]=max;
      this.metrics[i*3+2]=x+y+z-max-min;
      this.visible[i]=i;
    }
    const curva=curvaActiva();
    if(curva&&enCurva(mesh)){
      const q={};this.centros=new Float32Array(mesh.count*2);
      for(let i=0;i<mesh.count;i++){curva.va(m[i*16+12],m[i*16+14],q);this.centros[i*2]=q.x;this.centros[i*2+1]=q.z;this.metrics[i*3]*=curva.estira(m[i*16+12])}
    }
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.instanceColor?.setUsage(T.DynamicDrawUsage);
    this.dimensions?.setUsage(T.DynamicDrawUsage);
  }
  refresh(context,origin){
    const {mesh,matrix:m,colors,metrics,visible,dimensions,measures,centros:c}=this;
    const {planes,eye,depth,thin,small}=context;
    const shadows=mesh.castShadow&&context.shadows;
    const dest=mesh.instanceMatrix.array,cc=mesh.instanceColor?.array,mm=dimensions?.array;
    let count=0,touched=false;
    for(let i=0;i<this.n;i++){
      const k=i*16,x=c?c[i*2]:m[k+12]+origin.x,y=m[k+13]+origin.y,z=c?c[i*2+1]:m[k+14]+origin.z,r=metrics[i*3];
      const dx=x-eye.x,dy=y-eye.y,dz=z-eye.z;
      const d=Math.sqrt(dx*dx+dy*dy+dz*dz)-r;
      if(d>depth||metrics[i*3+1]<small*d||
        (metrics[i*3+2]<thin*d&&metrics[i*3+1]<Math.max(3.21,small*d*7))||!intersects(planes,x,y,z,r)){
        if(!shadows?.length)continue;
        let keep=false;
        for(const shadow of shadows)if(r*2>=shadow.texel*.57&&intersects(shadow.planes,x,y,z,r)){
          keep=true;break;
        }
        if(!keep)continue;
      }
      if(visible[count]!==i){
        touched=true;visible[count]=i;
        for(let j=0;j<16;j++)dest[count*16+j]=m[k+j];
        if(cc)for(let j=0;j<3;j++)cc[count*3+j]=colors[i*3+j];
        if(mm)for(let j=0;j<4;j++)mm[count*4+j]=measures[i*4+j];
      }
      count++;
    }
    if(touched){
      mesh.instanceMatrix.needsUpdate=true;
      if(cc)mesh.instanceColor.needsUpdate=true;
      if(mm)dimensions.needsUpdate=true;
    }
    mesh.count=count;mesh.visible=count!==0;
  }
}
function staticGroup(container,obj,min){
  const group=[];
  for(const mesh of obj.children){
    if(mesh.isInstancedMesh&&mesh.userData.stationBatch&&mesh.count>min)
      group.push(new VisibleInstances(mesh));
  }
  return {container,obj,group,revision:-1,z:NaN};
}
function refreshLayer(layer,context,origin=zero){
  if(layer.revision===context.revision&&layer.z===origin.z)return;
  layer.revision=context.revision;layer.z=origin.z;
  for(const region of layer.group)region.refresh(context,origin);
}
export function selectiveDrawing(model,{software=true,sun=null,hdr=false}={}){
  const layers=[],trainBatches=new WeakMap();
  const hardware=!!(hdr&&model.building?.illumination);
  const survey=software&&!sun||hardware?surveyDrawing(model):null;
  const minimum=software?22:103;
  for(const row of model.levels){
    for(const key of ['base','rails','cover','services']){
      if(row.pack?.[key]){
        // Generated fittings can supplement an otherwise surveyed layer.
        for(const sub of row[key].children)if(sub.isGroup&&sub.children.some(q=>q.userData.stationBatch))
          layers.push(staticGroup(row.container,sub,minimum));
        continue;
      }
      layers.push(staticGroup(row.container,row[key],minimum));
    }
  }
  const matrix=new T.Matrix4(),previous=new T.Matrix4(),frustum=new T.Frustum();
  const lastSun=new T.Vector3(),context={revision:0,depth:0,planes:frustum.planes,hardware};
  return function refresh(camera,height,range,active,rings=null,quality=3){
    const threshold=2/(camera.projectionMatrix.elements[5]*Math.max(100,height));
    const depth=software?
      active?Math.max(78,range*1.72+40):Math.max(147,range*1.91+52):
      active?Math.max(265,range*2.15+109):Math.max(448,range*2.43+252);
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const shadows=[];
    if(rings)for(const l of rings){
      const s=l.shadow;
      if(!s.needsUpdate&&!s.autoUpdate)continue;
      s.updateMatrices(l);
      shadows.push({planes:s.getFrustum().planes,texel:2*s.camera.right/s.mapSize.x});
    }
    if(!previous.equals(matrix)||context.active!==active||context.threshold!==threshold||
      context.quality!==quality||shadows.length||rings&&context.shadows?.length||
      (sun&&!sun.position.equals(lastSun))){
      previous.copy(matrix);
      frustum.setFromProjectionMatrix(matrix,camera.coordinateSystem);
      context.eye=camera.position;context.depth=depth;context.threshold=threshold;context.active=active;
      context.thin=threshold*(software?active?.691:.326:active?.351:.148);
      context.small=threshold*(software?active?2.16:.832:active?1.084:.428);
      context.quality=quality;context.full=quality===3&&hardware;context.shadows=shadows;
      if(sun&&!rings){
        // Keep off-screen casters if their shadow could be visible.
        sun.updateMatrixWorld();sun.target.updateMatrixWorld();
        sun.shadow.updateMatrices(sun);
        shadows.push({planes:sun.shadow.getFrustum().planes,texel:2*sun.shadow.camera.right/sun.shadow.mapSize.x});
        lastSun.copy(sun.position);
      }
      context.revision++;
    }
    survey?.(context,range);
    for(const layer of layers){
      if(!layer.container.visible||!layer.obj.visible)continue;
      refreshLayer(layer,context);
    }
    if(model.crowd?.look?.software){
      model.crowd.maxDistance=active?Math.max(35,range+.16*depth):Math.min(190,depth*.76);
    }
    for(const entry of model.fleet.items){
      const g=entry.group,z=g.position.z;
      if(model.fleet.curva){
        const q=model.fleet.curva.va(entry.x,z+entry.stock.length/2);
        g.visible=entry.exposed!==false&&entry.inScene&&Math.hypot(q.x-camera.position.x,q.z-camera.position.z)-entry.stock.length/2<depth;continue;
      }
      const dist=Math.hypot(entry.x-camera.position.x,Math.max(0,
        z-camera.position.z,camera.position.z-z-entry.stock.length));
      g.visible=entry.exposed!==false&&entry.inScene&&dist<depth;
      if(!g.visible||g.userData.addon||g.userData.ligero)continue;
      let layer=trainBatches.get(g);
      if(!layer){
        layer=staticGroup(g,g,minimum);
        trainBatches.set(g,layer);
      }
      refreshLayer(layer,context,g.position);
    }
  };
}
