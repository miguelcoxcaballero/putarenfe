// Architectural drawing primitives. Every measurement is in metres. Repeated
// solids are one instanced draw per shape and finish; custom surfaces are merged.
import {curvaActiva,trocea,reparte} from './curva.js';
import * as T from './vendor/three.js';

const UP=new T.Vector3(0,1,0), identity=new T.Matrix4(), origin=new T.Vector3();
const axis=new T.Vector3(), rotation=new T.Quaternion(), matrix=new T.Matrix4();
const position=new T.Vector3(), scale=new T.Vector3();
const colorTable=new Map();
export function colour(value) {
  if(value?.isColor)return value;
  let c=colorTable.get(value);
  if(!c) {
    c=new T.Color(value);
    if(colorTable.size>8192)colorTable.clear();
    colorTable.set(value,c);
  }
  return c;
}
export function tone(color,k) {return colour(color).clone().multiplyScalar(k);}
export function blend(a,b,t) {return colour(a).clone().lerp(colour(b),t);}
export const TAU=Math.PI*2;
export const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

// Store flat quads by material. Texture coordinates in metres by default.
class Surfaces {
  constructor() {
    this.position=[];this.uv=[];this.color=[];this.indices=[];
  }
  polygon(points,cols,uv) {
    const n=this.position.length/3, poly=Array.isArray(cols);
    for(let i=0;i<points.length;i++){
      const c=colour(poly?cols[i]:cols);
      this.position.push(...points[i]);
      this.color.push(c.r,c.g,c.b);
      this.uv.push(...uv[i]);
      if(i>=2)this.indices.push(n,n+i-1,n+i);
    }
  }
  // Share interior vertices of curved panes so their normals and reflected
  // light are continuous. Individual panels still retain a crisp perimeter.
  grid(nx,ny,getPoint,color){
    const n=this.position.length/3,step=nx+1;
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const u=i/nx,v=j/ny,k=n+j*step+i;
      const c=colour(typeof color==='function'?color(u,v):color);
      this.position.push(...getPoint(u,v));
      this.color.push(c.r,c.g,c.b);this.uv.push(u,v);
      if(i&&j)this.indices.push(k-step-1,k-step,k,k-step-1,k,k-1);
    }
  }
  build(){
    const geo=new T.BufferGeometry();
    geo.setIndex(this.indices);
    geo.setAttribute('position',new T.Float32BufferAttribute(this.position,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(this.color,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  }
}

// Unit geometry is shared across all parts of one station. Vertex colours bake
// a weak ground gradient into structural profiles, including in the low-power path.
export function shapeGeometry(shape) {
  let g;
  switch(shape){
    case 'box':g=new T.BoxGeometry();break;
    case 'plane':g=new T.PlaneGeometry();break;
    case 'column':g=new T.CylinderGeometry(.5,.5,1,12);break;
    case 'wheel':g=new T.CylinderGeometry(.5,.5,1,22);break;
    case 'tube':g=new T.CylinderGeometry(.5,.5,1,6);break;
    case 'taper':g=new T.CylinderGeometry(.345,.5,1,8);break;
    case 'ball':g=new T.SphereGeometry(.5,12,8);break;
    case 'oval':g=new T.SphereGeometry(.5,7,5);break;
    case 'leaf':g=new T.IcosahedronGeometry(.5,0);break;
    case 'lowball':g=new T.IcosahedronGeometry(.5,1);break;
    default:throw Error('Forma inválida '+shape);
  }
  const pos=g.attributes.position;
  const colors=[];
  for(let i=0;i<pos.count;i++){
    const f=shape==='plane'?1:.945+.105*pos.getY(i);
    colors.push(f,f,f);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return g;
}

const FABRICA=new Set(['brick','concrete','corrugated','granite','slates','clay','ballast','turf']);
export class Batch {
  constructor(look,name=''){
    this.look=look;
    this.group=new T.Group();
    this.group.name=name;
    this.transform=identity;
    this.instances=new Map();
    this.surfaces=new Map();
    this.tempMatrix=new T.Matrix4();
    this.tempColor=new T.Color();
    this.detailed=look.detailed;
  }
  at(x,y,z,yaw,fn) {
    const original=this.transform;
    this.transform=new T.Matrix4().makeRotationY(yaw||0).setPosition(x,y,z).premultiply(original);
    try{return fn(this)}finally{this.transform=original}
  }
  transformed(local,fn) {
    const original=this.transform;
    this.transform=local.clone().premultiply(original);
    try{return fn(this)}finally{this.transform=original}
  }
  point(...p) {
    const v=p.length===1?p[0]:p;
    if(this.transform===identity)return v;
    return position.fromArray(v).applyMatrix4(this.transform).toArray();
  }
  finishFor(mat,color,shape){
    const suite=this.look.acabados;
    if(suite&&(!shape||suite.nivel)){
      const [id,tint]=suite.elige(mat,color,this,shape);
      if(typeof id==='string'){
        const material=suite.material(id);
        if(material)return [material,Array.isArray(color)?color:tint];
      }
    }
    return [this.look.mat(mat),color];
  }
  // Lo que una fachada adelanta sobre la acera (pilares, contrafuertes, porches) baja hasta la calle
  // en vez de quedar colgado a la altura del vestíbulo. cimiento={y,fondo,fuera(x,z)}
  baja(m){
    const c=this.cimiento,e=m.elements;if(!c||Math.abs(e[4])+Math.abs(e[6])+Math.abs(e[1])+Math.abs(e[9])>1e-4||e[5]<.05)return;
    const pie=e[13]-e[5]/2;if(Math.abs(pie-c.y)>.24)return;
    if(![[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].some(([a,b])=>c.fuera(e[12]+a*e[0]+b*e[8],e[14]+a*e[2]+b*e[10])))return;
    c.pies?.push([e[12],e[14],[e[0]/2,e[2]/2],[e[8]/2,e[10]/2]]);
    const alto=e[5]+pie-c.y+c.fondo;e[13]+=(e[5]-alto)/2;e[5]=alto;
  }
  put(shape,m,color,mat='paint'){
    // Sin acabados medidos en metros, una caja con fábrica se dibuja por caras para no estirar la imagen.
    // Tampoco si los acabados no tienen esa fábrica (tejas, pizarra, ladrillo): saldrían tejas de un metro.
    if(shape==='box'&&FABRICA.has(mat)&&(!this.look.acabados?.nivel||this.finishFor(mat,color,shape)[0]===this.look.mat(mat))){
      const r=this.tempMatrix.multiplyMatrices(this.transform,m);this.baja(r);const trozos=this.huecos?.caja(r);
      this.caras(trozos||[r],color,mat);return;
    }
    const [material,tint]=this.finishFor(mat,color,shape);
    const key=shape+'|'+material.id;
    let items=this.instances.get(key);
    if(!items){items={material,shape,data:[]};this.instances.set(key,items)}
    const c=colour(tint);
    const result=this.tempMatrix.multiplyMatrices(this.transform,m);this.baja(result);
    const trozos=this.huecos&&shape==='box'?this.huecos.caja(result):null;
    if(trozos){for(const q of trozos)items.data.push(...q.elements,c.r,c.g,c.b);return}
    items.data.push(...result.elements,c.r,c.g,c.b);
  }
  caras(cajas,color,mat){
    const [material,tint]=this.finishFor(mat,color);
    let s=this.surfaces.get(material);if(!s){s=new Surfaces();this.surfaces.set(material,s)}
    for(const {elements:e} of cajas){
      const L=[0,4,8].map(i=>Math.hypot(e[i],e[i+1],e[i+2])),p=(a,b,c)=>[0,1,2].map(i=>e[i]*a+e[4+i]*b+e[8+i]*c+e[12+i]),h=.5;
      const cara=(w,t,...q)=>{if(w>.005&&t>.005)s.polygon(q,tint,[[0,0],[w,0],[w,t],[0,t]])};
      cara(L[0],L[1],p(-h,-h,h),p(h,-h,h),p(h,h,h),p(-h,h,h));cara(L[0],L[1],p(h,-h,-h),p(-h,-h,-h),p(-h,h,-h),p(h,h,-h));
      cara(L[2],L[1],p(h,-h,h),p(h,-h,-h),p(h,h,-h),p(h,h,h));cara(L[2],L[1],p(-h,-h,-h),p(-h,-h,h),p(-h,h,h),p(-h,h,-h));
      cara(L[0],L[2],p(-h,h,h),p(h,h,h),p(h,h,-h),p(-h,h,-h));cara(L[0],L[2],p(-h,-h,-h),p(h,-h,-h),p(h,-h,h),p(-h,-h,h));
    }
  }
  solid(shape,x,y,z,w,h,d,color,mat='paint',yaw=0,pitch=0,roll=0){
    if(w<=0||h<=0||d<=0)return;
    position.set(x,y,z);scale.set(w,h,d);
    if(!pitch&&!roll)rotation.setFromAxisAngle(UP,yaw);
    else rotation.setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'));
    this.put(shape,matrix.compose(position,rotation,scale),color,mat);
  }
  box(x,y,z,w,h,d,color,mat='paint',yaw=0,pitch=0,roll=0){
    // Un carril de quinientos metros y cuatro centímetros pierde precisión al recortarse y salpica píxeles: va por tramos.
    if(d>90&&w<.35&&h<.35&&!pitch&&!roll){
      const n=Math.ceil(d/48),l=d/n,s=Math.sin(yaw),c=Math.cos(yaw);
      for(let i=0;i<n;i++){const q=(i+.5)*l-d/2;this.solid('box',x+s*q,y,z+c*q,w,h,l,color,mat,yaw)}
      return;
    }
    this.solid('box',x,y,z,w,h,d,color,mat,yaw,pitch,roll);
  }
  column(x,y,z,r,h,color,mat='steel',shape='column'){
    this.solid(shape,x,y,z,r*2,h,r*2,color,mat);
  }
  ball(x,y,z,w,h,d,color,mat='paint',shape='oval',yaw=0,pitch=0,roll=0){
    this.solid(shape,x,y,z,w,h,d,color,mat,yaw,pitch,roll);
  }
  beam(a,b,w,d,color,mat='steel',shape='box') {
    axis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const dist=axis.length();if(dist<.0001)return;
    rotation.setFromUnitVectors(UP,axis.multiplyScalar(1/dist));
    position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
    scale.set(w,dist,d);
    this.put(shape,matrix.compose(position,rotation,scale),color,mat);
  }
  tube(a,b,r,color,mat='steel',shape='tube'){
    this.beam(a,b,r*2,r*2,color,mat,shape);
  }
  panel(points,color,mat='paint',uv=null){
    const [material,tint]=this.finishFor(mat,color);
    let s=this.surfaces.get(material);
    if(!s){s=new Surfaces();this.surfaces.set(material,s)}
    const pts=this.transform===identity?points:points.map(p=>this.point(p));
    if(this.cimiento&&pts.length===4){
      const c=this.cimiento,k=pts.findIndex((p,i)=>Math.abs(p[1]-c.y)<.24&&Math.abs(pts[(i+1)%4][1]-c.y)<.24&&pts[(i+2)%4][1]>p[1]+.4&&pts[(i+3)%4][1]>p[1]+.4);
      if(k>=0){
        const a=pts[k],b=pts[(k+1)%4],f=c.y-c.fondo;
        if(c.fuera(a[0],a[2])&&c.fuera(b[0],b[2])){
          const t=this.transform;this.transform=identity;this.cimiento=null;
          this.panel([[a[0],f,a[2]],[b[0],f,b[2]],[...b],[...a]],mat==='glass'||Array.isArray(color)?0xa9a499:color,mat==='glass'||mat==='window'?'concrete':mat);
          this.transform=t;this.cimiento=c;
        }
      }
    }
    if(!uv){
      const w=len(pts[0],pts[1]),d=len(pts[0],pts.at(-1));
      // Las ventanas de oficinas y viviendas: un tercio largo se enciende de noche. Lo lleva el paño en su coordenada.
      const a=pts[0],s=mat==='window'?Math.sin(a[0]*12.9898+a[1]*78.233+a[2]*37.719)*43758.5453:0,luz=s&&s-Math.floor(s)<.38?1000:0;
      uv=points.length===3?[[luz,0],[w+luz,0],[w*.5+luz,d]]:[[luz,0],[w+luz,0],[w+luz,d],[luz,d]];
    }
    const trozos=this.huecos?.pano(pts,uv);
    if(trozos){if(!Array.isArray(tint)||!trozos.length)for(const q of trozos)s.polygon(q.pts,tint,q.uv);else s.polygon(pts,tint,uv);return}
    s.polygon(pts,tint,uv);
  }
  grid(nx,ny,getPoint,color,mat='paint'){
    const material=this.look.mat(mat);
    let s=this.surfaces.get(material);
    if(!s){s=new Surfaces();this.surfaces.set(material,s)}
    s.grid(nx,ny,(u,v)=>this.point(getPoint(u,v)),color);
  }
  floor(x,y,z,w,d,color,mat='paint',uv=null){
    const l=x-w/2,r=x+w/2,n=z-d/2,f=z+d/2;
    this.panel([[l,y,f],[r,y,f],[r,y,n],[l,y,n]],color,mat,uv);
  }
  wall(x,y,z,w,h,color,mat='paint',yaw=0,uv=null){
    const dx=Math.cos(yaw)*w/2,dz=-Math.sin(yaw)*w/2;
    this.panel([[x-dx,y-h/2,z-dz],[x+dx,y-h/2,z+dz],[x+dx,y+h/2,z+dz],[x-dx,y+h/2,z-dz]],color,mat,uv);
  }
  // Flat signs share a glyph atlas. A single CanvasTexture can carry dozens
  // of platform numbers, destinations, room labels and illuminated displays.
  sign(x,y,z,w,h,text,yaw=0,opt={}){
    const item=this.look.sign(w,h,text,opt);
    if(opt.style==='clock'&&item.uv){
      // Esfera recortada en redondo: la hoja es cuadrada, pero no deben verse sus esquinas.
      const c=Math.cos(yaw),q=Math.sin(yaw),[[u0,v0],,[u1,v1]]=item.uv,n=28,p=(i,k=.478)=>{const a=i/n*Math.PI*2,e=Math.cos(a)*k,f=Math.sin(a)*k;return [[x+c*e*w,y+f*h,z-q*e*w],[u0+(u1-u0)*(.5+e),v0+(v1-v0)*(.5+f)]]},o=p(0,0);
      for(let i=0;i<n;i++){const d=p(i),g=p(i+1);this.panel([o[0],d[0],g[0]],0xffffff,item.material,[o[1],d[1],g[1]])}
      return;
    }
    this.wall(x,y,z,w,h,opt.recorte?+('0x'+(opt.fg||'#ffffff').slice(1)):0xffffff,item.material,yaw,item.uv);
  }
  floorLabel(x,y,z,w,d,text,opt={}){
    const item=this.look.sign(w,d,text,opt);
    this.floor(x,y,z,w,d,0xffffff,item.material,item.uv);
  }
  // Elliptical shadow with a soft edge. A thin transparent textured plane
  // replaces hundreds of very small dynamic shadow casters.
  contact(x,y,z,w,d,amount=1,yaw=0){
    if(w<=.003||d<=.003)return;
    this.solid('plane',x,y+.011,z,w,d,1,0xffffff,amount>.6?'ao':'aoLight',yaw,-Math.PI/2);
  }
  finish(){
    for(const [material,s] of this.surfaces){
      const curva=curvaActiva(),mesh=new T.Mesh(curva?trocea(s.build(),curva.tramo):s.build(),material);
      this.add(mesh,material);
    }
    for(const {material,shape,data:previa} of this.instances.values()){
      const curva=curvaActiva(),data=curva?reparte(previa,shape,curva.tramo*1.3):previa;
      const mesh=new T.InstancedMesh(this.look.geo(shape),material,data.length/19);
      mesh.userData.stationBatch=true;
      for(let i=0;i<mesh.count;i++){
        mesh.setMatrixAt(i,this.tempMatrix.fromArray(data,i*19));
        mesh.setColorAt(i,this.tempColor.fromArray(data,i*19+16));
      }
      this.look.acabados?.medir(mesh,data);
      mesh.computeBoundingSphere();
      this.add(mesh,material);
    }
    this.surfaces.clear();
    this.instances.clear();
    return this.group;
  }
  add(mesh,material){
    const opaque=!material.transparent;
    mesh.name=material.name;
    mesh.castShadow=opaque && !material.userData.noCast;
    mesh.receiveShadow=opaque && !material.isMeshBasicMaterial;
    mesh.renderOrder=material.userData.order||0;
    mesh.matrixAutoUpdate=false;
    this.group.add(mesh);
  }
}

// Given a path of cross-sections, bridge homologous vertices. Used for rounded
// train noses and cabins as well as vaulted glazing with a controlled silhouette.
export function loft(batch,sections,colors,material,closed=true) {
  for(let i=1;i<sections.length;i++){
    const a=sections[i-1], b=sections[i],count=closed?a.length:a.length-1;
    for(let j=0;j<count;j++){
      const k=(j+1)%a.length;
      const col=typeof colors==='function'?colors(i-1,j,a,b):colors;
      if(col===null)continue;
      batch.panel([a[j],a[k],b[k],b[j]],col,material);
    }
  }
}

// Repeated intervals distributed symmetrically between two endpoints.
export function span(lo,hi,maxSpacing,callback,atLeast=1) {
  if(hi<lo)return;
  if(hi===lo){callback(lo,0,1);return}
  const n=Math.max(atLeast,Math.ceil((hi-lo)/Math.max(maxSpacing,.001)));
  for(let i=0;i<=n;i++)callback(lo+(hi-lo)*i/n,i,n);
}
export function centers(lo,hi,spacing,callback,atLeast=1){
  if(hi<=lo)return;
  const n=Math.max(atLeast,Math.round((hi-lo)/Math.max(spacing,.001)));
  for(let i=0;i<n;i++)callback(lo+(hi-lo)*(i+.5)/n,(hi-lo)/n,i,n);
}
export function footprint(batch,r,fn){
  return batch.at(r.x,r.y,r.z,(r.angle||0)*Math.PI/180,fn);
}

export function destroyTree(root) {
  const geo=new Set(),mats=new Set(),textures=new Set();
  root.traverse(obj=>{
    if(obj.isInstancedMesh)obj.dispose();
    if(obj.geometry)geo.add(obj.geometry);
    if(obj.material) {
      for(const m of Array.isArray(obj.material)?obj.material:[obj.material])mats.add(m);
    }
    if(obj.shadow)obj.shadow.dispose();
  });
  for(const g of geo)g.dispose();
  for(const m of mats){
    for(const key of ['map','normalMap','roughnessMap','alphaMap','emissiveMap','bumpMap'])if(m[key])textures.add(m[key]);
    m.dispose();
  }
  for(const t of textures)t.dispose();
  root.clear();
}
