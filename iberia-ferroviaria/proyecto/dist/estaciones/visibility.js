// When GPU acceleration is emulated, one draw can contain several thousand
// pillars and members spread over 700 metres. Clip the *instances* without
// splitting the station into hundreds of draw calls. The original transforms
// are retained once, so changing floors and returning is lossless.
import * as T from './vendor/three.js';

class VisibleInstances{
  constructor(mesh){
    this.mesh=mesh;this.n=mesh.count;
    this.matrix=mesh.instanceMatrix.array.slice();
    this.colors=mesh.instanceColor?.array.slice();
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
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.instanceColor?.setUsage(T.DynamicDrawUsage);
  }
  refresh(planes,eye,depth,threshold,active){
    const {mesh,matrix:m,colors,metrics,visible}=this;
    const dest=mesh.instanceMatrix.array,cc=mesh.instanceColor?.array;
    let count=0,touched=false;
    const thin=threshold*(active?.691:.326),small=threshold*(active?2.16:.832);
    outer:for(let i=0;i<this.n;i++){
      const k=i*16,x=m[k+12],y=m[k+13],z=m[k+14],r=metrics[i*3];
      const dx=x-eye.x,dy=y-eye.y,dz=z-eye.z;
      const d=Math.sqrt(dx*dx+dy*dy+dz*dz)-r;
      if(d>depth||metrics[i*3+1]<small*d||
        (metrics[i*3+2]<thin*d&&metrics[i*3+1]<Math.max(4.4,small*d*7)))continue;
      for(let j=0;j<6;j++){
        const p=planes[j],n=p.normal;
        if(n.x*x+n.y*y+n.z*z+p.constant< -r)continue outer;
      }
      if(visible[count]!==i){
        touched=true;visible[count]=i;
        for(let j=0;j<16;j++)dest[count*16+j]=m[k+j];
        if(cc)for(let j=0;j<3;j++)cc[count*3+j]=colors[i*3+j];
      }
      count++;
    }
    if(touched){
      mesh.instanceMatrix.needsUpdate=true;
      if(cc)mesh.instanceColor.needsUpdate=true;
    }
    mesh.count=count;mesh.visible=count!==0;
  }
}
export function selectiveDrawing(model){
  const layers=[];
  for(const row of model.levels){
    for(const key of ['base','rails','cover','services']){
      if(row.pack?.[key])continue;
      const obj=row[key];
      const group=[];
      for(const mesh of obj.children){
        if(mesh.isInstancedMesh&&mesh.count>32)group.push(new VisibleInstances(mesh));
      }
      layers.push({container:row.container,obj,group});
    }
  }
  const matrix=new T.Matrix4(),frustum=new T.Frustum();
  return function refresh(camera,height,range,active){
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(matrix,camera.coordinateSystem);
    const threshold=2/(camera.projectionMatrix.elements[5]*Math.max(100,height));
    const depth=active?Math.max(67,range*1.72+40):Math.max(135,range*1.91+52);
    for(const {container,obj,group} of layers){
      if(!container.visible||!obj.visible)continue;
      for(const region of group)region.refresh(frustum.planes,camera.position,depth,threshold,active);
    }
    if(model.crowd?.look?.software){
      model.crowd.maxDistance=active?Math.max(35,range+.16*depth):Math.min(190,depth*.76);
    }
    for(const entry of model.fleet.items){
      const z=entry.group.position.z;
      const dist=Math.hypot(entry.x-camera.position.x,Math.max(0,
        z-camera.position.z,camera.position.z-z-entry.stock.length));
      entry.group.visible=entry.exposed!==false&&dist<depth;
    }
  };
}
