// La misma cámara desde Mercator (km, norte arriba) y desde la estación
// (metros, +z por las vías). El punto del catálogo es un acceso, no el origen
// topográfico del edificio. En Chamartín la diferencia supera los 400 m.
import {project,RAD,clamp} from './geo.js';
import {streetLevel} from '../estaciones/subsuelo.js';

export const threshold=c=>clamp(.405*Math.min(c.w,c.h),156,438);
export const focal=c=>c.h/(2*Math.tan((c.w/c.h<.82?57:45)*RAD/2));
export const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
export class Survey {
  constructor(layout){
    const origin=layout.origin||layout;
    [this.e,this.s]=project([origin.lon,origin.lat]);
    this.k=1000*Math.cos(origin.lat*RAD);
    this.heading=layout.bearing*RAD;
    this.sin=Math.sin(this.heading);this.cos=Math.cos(this.heading);
    this.floor=streetLevel(layout);
    this.bounds=layout.bounds;
  }
  map(x,z){
    return [this.e+(z*this.sin-x*this.cos)/this.k,this.s-(z*this.cos+x*this.sin)/this.k];
  }
  local(e,s){
    const east=(e-this.e)*this.k,north=(this.s-s)*this.k;
    return {x:north*this.sin-east*this.cos,z:east*this.sin+north*this.cos};
  }
  pose(c){
    return {...this.local(c.x,c.y),y:this.floor,yaw:this.heading-c.bearing-Math.PI,
      tilt:Math.PI*.5-c.pitch,range:focal(c)*this.k/c.scale};
  }
  // Para volver desde un giro libre, el centro es la intersección del
  // eje óptico con la calle. Conserva la orientación y la escala aparente.
  atlas(c,p){
    const tilt=clamp(p.tilt,24*RAD,89*RAD),distance=(p.y-this.floor)/Math.sin(tilt);
    const ground=distance*Math.cos(tilt);
    const [x,y]=this.map(p.x-Math.sin(p.yaw)*ground,p.z-Math.cos(p.yaw)*ground);
    return {x,y,cxRatio:.5,cyRatio:.5,pitch:Math.PI*.5-tilt,bearing:this.heading-p.yaw-Math.PI,
      scale:clamp(focal(c)*this.k/Math.max(1,p.range+distance),c.minScale,c.maxScale)};
  }
  approach(c){
    const b=this.bounds,[x,y]=this.map(b.x,b.z);
    const pitch=clamp(c.pitch*.52+.5,32*RAD,55*RAD),yaw=this.heading-c.bearing-Math.PI;
    const cs=Math.abs(Math.cos(yaw)),sn=Math.abs(Math.sin(yaw));
    const across=cs*b.w+sn*b.d,along=cs*b.d+sn*b.w;
    // Deja espacio para ver los escapes más allá de las cabeceras.
    const fit=Math.min(c.w/(across+132),c.h/(along*Math.cos(pitch)+162));
    const scale=clamp(.83*fit*this.k,threshold(c)*1.62,Math.min(c.maxScale,threshold(c)*3.45));
    return {x,y,scale,pitch,bearing:c.bearing,cxRatio:.5,cyRatio:.5};
  }
}
