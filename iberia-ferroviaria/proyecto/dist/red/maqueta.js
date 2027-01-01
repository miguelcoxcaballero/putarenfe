// Geometría intermedia entre el mapa nacional y los detalles de la estación.
// Un vértice son x, y, z en metros del plano, un color sRGB y el orden de
// aparición. No se monta un motor de escenas o un material por edificio.
import {railOffsets,rad,clamp} from '../estaciones/layout.js';
import {surfacePlan,streetLevel,portalClearance} from '../estaciones/subsuelo.js';
import {crearCiudad} from '../complementos/ciudad/index.js';
import {descomprime} from '../complementos/estaciones3d/lector.js';
import {file} from './geo.js';

let index;
export async function hull(id,signal){
  const root='red/atlas/volumenes/';
  const rows=await (index??=fetch(file(root+'indice.json')).then(r=>r.ok?r.json():{}).catch(()=>({})));
  if(!rows[id]||signal.aborted)return;
  const r=await fetch(file(root+id+'.bin')+'?v='+rows[id].revision,{signal});
  if(!r.ok||signal.aborted)return;
  return outline(await descomprime(r));
}

const shade=(color,k)=>((color>>16)*k|0)<<16|((color>>8&255)*k|0)<<8|((color&255)*k|0);
class Mesh {
  constructor(count=2000){
    this.vertices=new Float32Array(count*5);this.indices=new Uint32Array(count*2);
    this.n=0;this.length=0;
  }
  vertex(x,y,z,color,group){
    let i=this.n*5,v=this.vertices;
    if(i===v.length){this.vertices=new Float32Array(i*2);this.vertices.set(v);v=this.vertices}
    v[i++]=x;v[i++]=y;v[i++]=z;v[i++]=color;v[i]=group;
    return this.n++;
  }
  triangle(i,j,k){
    if(this.length+3>this.indices.length){
      const a=new Uint32Array(this.indices.length*2);a.set(this.indices);this.indices=a;
    }
    const a=this.indices;a[this.length++]=i;a[this.length++]=j;a[this.length++]=k;
  }
  panel(a,b,c,d,color,group){
    const i=this.vertex(...a,color,group);
    this.vertex(...b,color,group);this.vertex(...c,color,group);this.vertex(...d,color,group);
    this.triangle(i,i+1,i+2);this.triangle(i,i+2,i+3);
  }
  box(x,y,z,w,h,d,angle,color,group,wall=color){
    const c=Math.cos(angle),s=Math.sin(angle);
    const xyz=(u,v,t)=>[x+u*c+t*s,y+v,z+t*c-u*s];
    const side=v=>[xyz(-w*.5,v,-d*.5),xyz(w*.5,v,-d*.5),xyz(w*.5,v,d*.5),xyz(-w*.5,v,d*.5)];
    const top=side(h);
    this.panel(...top,color,group);
    if(h<.27)return;
    const base=side(0);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      this.panel(base[i],base[j],top[j],top[i],shade(wall,[.77,.94,.84,.68][i]),group);
    }
  }
  finish(){
    return {vertices:this.vertices.subarray(0,this.n*5),indices:this.indices.subarray(0,this.length)};
  }
}

// IFV1 conserva las caras del modelo completo en pasos de 5 cm.
export function outline(buf){
  const h=new DataView(buf),n=h.getUint32(4,true);
  if(h.getUint32(0)!==0x49465631||buf.byteLength!==8+n*20)throw Error('Volumen de estación incompleto');
  const g=new Mesh(n*3);
  for(let i=0;i<n;i++){
    let j=8+i*20;
    const v=h.getUint16(j,true),color=((v>>11)*255/31|0)<<16|((v>>5&63)*255/63|0)<<8|((v&31)*255/31|0);
    let z=0,y=-100;
    for(let k=0;k<3;k++){
      j+=6;z+=h.getInt16(j,true)/60;y=Math.max(y,h.getInt16(j-2,true)/20);
    }
    const order=4+clamp(.19+z/1600+y/75,0,.81);
    for(let k=0;k<3;k++){
      const t=10+i*20+k*6;
      g.vertex(h.getInt16(t,true)/20,h.getInt16(t+2,true)/20,h.getInt16(t+4,true)/20,color,order);
    }
    g.triangle(i*3,i*3+1,i*3+2);
  }
  return g.finish();
}

export async function blocks(layout,relieve,compact,signal){
  const floor=streetLevel(layout);
  const city=await crearCiudad({layout,look:{software:compact},relieve,y:floor,signal,excluir:portalClearance(layout)});
  if(!city)return;
  const mesh=city.children[0],geom=mesh.geometry;
  try{
    if(signal.aborted)return;
    const {position:p,color,bloque}=geom.attributes;
    const {x:ox,z:oz}=layout.bounds,g=new Mesh(p.count);
    const srgb=Uint8Array.from({length:256},(_,i)=>Math.round(255*Math.pow(i/255,.455)));
    for(let i=0;i<p.count;i++){
      const x=bloque.getX(i)-ox,z=bloque.getY(i)-oz;
      const order=3+clamp(.00102*Math.sqrt(x*x+z*z)+.12*Math.sin(.53*x+.6*z),.01,.92);
      const c=color.array,j=i*4;
      g.vertex(p.getX(i),floor+p.getY(i),p.getZ(i),srgb[c[j]]<<16|srgb[c[j+1]]<<8|srgb[c[j+2]],order);
    }
    return {vertices:g.vertices,indices:geom.index.array,count:city.userData.cantidad};
  }finally{geom.dispose();mesh.material.dispose()}
}

// Los polígonos están en decímetros en playa.v y las vías del plano en
// metros. El ancho mixto conserva su tercer carril. Ningún túnel se extruye.
export function yard(layout){
  const g=new Mesh(8500),floor=streetLevel(layout);
  const path=(p,track,y,old)=>{
    let a,b;
    const offsets=old?[]:railOffsets(track);
    for(let i=0;i<p.length;i+=2){
      const j=Math.max(0,i-2),k=Math.min(i+2,p.length-2);
      const dx=p[k]-p[j],dz=p[k+1]-p[j+1],len=Math.hypot(dx,dz)||1;
      a=b;
      b=(t,h)=>[p[i]+t*dz/len,y+h,p[i+1]-t*dx/len];
      if(!a)continue;
      const strip=(x,w,h,color)=>g.panel(a(x-w,h),a(x+w,h),b(x+w,h),b(x-w,h),color,1);
      const elevated=y-floor>2;
      if(elevated){
        for(const t of [-2.32,2.32])g.panel(a(t,-2),a(t,-.91),b(t,-.91),b(t,-2),0x837c70,1);
      }
      strip(0,2.32,-.925,old?0xb7af97:0xa8a297);
      if(!old)strip(0,1.42,-.814,0x897f71);
      for(const x of offsets)strip(x,.19,-.681,0x494848);
    }
  };
  const above=layout.tracks.filter(t=>t.y>=floor-.3);
  for(const v of layout.playa?.v||[]){
    const y=layout.byId.get(v.l)?.y??floor+1.025;
    if(v.b||y<floor-.3)continue;
    path(v.p.map(n=>n*.1),{gauges:v.g},y,v.o);
  }
  for(const t of above)path([t.x,t.z0,t.x,t.z1],t,t.y,t.historical);
  const sy=above.find(t=>layout.playa?.v?.some(v=>!v.b&&v.l===t.level))?.y??floor+1.025;
  for(const [x0,x1,z] of layout.playa?.c||[]){
    for(const x of [x0,x1])g.box(x,sy-.9,z,.38,8,.38,0,0x828580,1);
    g.box((x0+x1)/2,sy+6.84,z,x1-x0,.5,.5,0,0x747873,1);
  }
  for(const [x,z,r,l] of layout.playa?.t||[])if(!l)g.box(x,sy-.68,z,2.46,1.16,.32,rad(r),0xa54635,1);
  for(const [x,z,r,l] of layout.playa?.s||[])if(!l)g.box(x+1.95*Math.cos(rad(r)),sy-.68,z-1.95*Math.sin(rad(r)),.53,4.2,.53,0,0x303338,1);
  for(const a of layout.platforms){
    if(a.y<floor-.3)continue;
    const angle=rad(a.angle),c=Math.cos(angle),s=Math.sin(angle);
    g.box(a.x,a.y-.91,a.z,a.w,.91,a.d,angle,0xd1cabc,2,0xa69f94);
    for(const side of [-1,1]){
      const x=side*(a.w*.5-.52);
      g.box(a.x+x*c,a.y+.025,a.z-x*s,.33,.06,a.d,angle,0xecc270,2);
    }
  }
  return g.finish();
}

// Edificios sin malla de taller. La huella, la altura y el giro proceden siempre
// del plano. Los accesos de las estaciones subterráneas quedan en la calle.
export function massing(layout){
  const g=new Mesh(),{street,portals}=surfacePlan(layout);
  for(const p of portals)g.box(p.x,street,p.z,p.w||5,2.7,p.d||3,0,0x59818c,4);
  for(const r of [...layout.halls,...layout.roofs]){
    if(r.y<street-.3)continue;
    const angle=rad(r.angle),historic=/historic|classic|brick|toledo/.test(r.style);
    const order=4+clamp(.24+r.z/1900+(r.y+r.h)/83,.01,.79);
    const roof=layout.roofs.includes(r),eave=r.y+r.h,glass=historic?0xbf9270:0x73949a;
    const panel=(z,w,d,y,h,color,wall=color,step=0)=>
      g.box(r.x+z*Math.sin(angle),y,r.z+z*Math.cos(angle),w,h,d,angle,color,order+step,wall);
    if(!roof){
      panel(0,r.w,r.d,r.y-.15,r.h,0xc0bbb0,glass);
      panel(0,r.w+.5,r.d+.5,r.y,.78,0xb4ada2,0xb4ada2);
      for(let y=r.y+3.9;y<eave-.1;y+=4.2)panel(0,r.w+.32,r.d+.32,y,.43,0xc4bfb4,0xc4bfb4);
    }
    panel(0,r.w+.82,r.d+.72,eave,.67,historic?0xab7255:roof?0xd4d3c8:0xbdb7a6,0x9b988f,.06);
    const n=clamp(Math.round(r.d/12),1,38);
    for(let i=0;i<n;i++){
      const z=r.d*((i+.5)/n-.5);
      if(roof){
        for(const x of [-1,1]){
          const u=x*r.w*.33;
          g.box(r.x+u*Math.cos(angle)+z*Math.sin(angle),r.y,r.z-u*Math.sin(angle)+z*Math.cos(angle),.47,r.h,.47,angle,0x858984,order);
        }
      }
      panel(z,r.w*.94,Math.min(2.45,r.d*.09),eave+.65,.28,0x829c9e,0x849090,.08);
    }
  }
  return g.finish();
}
