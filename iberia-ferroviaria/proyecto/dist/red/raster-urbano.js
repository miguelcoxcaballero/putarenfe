// Rasterizador de la vista del barrio para equipos sin aceleración 3D.
import {focal,smooth} from './enlace.js';
import {clamp} from './geo.js';
import {shadeMap,shadeTable} from './sombras-urbanas.js';

function image(width,height){
  const pixels=new ImageData(width,height);
  return {pixels,ink:new Uint32Array(pixels.data.buffer),depth:new Float32Array(width*height)};
}
const rgba=(r,g,b,a)=>r|(g<<8)|(b<<16)|(a<<24);

export class Raster {
  setPaper(span,paper){
    this.span=span;this.paperMap=paper;
  }
  constructor(canvas,survey,span,paper){
    this.canvas=canvas;this.survey=survey;this.span=span;this.paperMap=paper;
    this.ctx=canvas.getContext('2d',{alpha:true});
    this.batches=new Map();
  }
  batch(name,data){
    if(!data)return;
    if(name!=='trains'&&name!=='yard')this.shadow=null;
    const {vertices,indices}=data;
    this.batches.set(name,{vertices,indices,xyz:new Float32Array(vertices.length/5*3)});
  }
  draw(c,phase,light,growth){
    const s=this.survey;if(!s)return true;
    const busy=phase>0&&phase<1||c.moving;
    const worker=typeof document==='undefined';
    const scale=Math.min(worker?1.58:1.13,Math.sqrt((busy?258000:worker?1260000:865000)/(c.w*c.h)));
    const cv=this.canvas,width=Math.round(c.w*scale),height=Math.round(c.h*scale);
    if(!this.frame||width!==cv.width||height!==cv.height){
      cv.width=width;cv.height=height;this.frame=image(width,height);
    }
    const {ink,depth,pixels}=this.frame;
    const p=s.pose(c),{x,z}=s.bounds,f=focal(c)*scale;
    const cx=c.cx*scale,cy=(c.cy-(c.heightAt(...s.map(x,z))*c.factor-c.h0)*c.st*c.scale*(1-phase))*scale;
    const cs=Math.cos(p.yaw),sn=Math.sin(p.yaw),ct=Math.cos(p.tilt),st=Math.sin(p.tilt);
    const blend=smooth(phase),edge=1-smooth((phase-.08)/.9);
    const n=1/Math.min(1950,this.span),step=1024/this.span;
    const tex=this.paperMap,shade=(.86+.125*phase),day=clamp(1-light,0,1);
    const value=1+((growth.sun?.exposure??1)-1)*blend,gold=(growth.sun?.warm??0)*blend;
    const r=1-.132*blend*day,g=1-.113*blend*day,b=1-.056*blend*day;
    const red=shade*(day*.82+.18)*value*(1+.075*gold)*r,green=shade*(day*.734+.266)*value*(1-.018*gold)*g;
    const blue=shade*(day*.63+.37)*value*(1-.125*gold)*b,night=1-day;
    const sun=growth.sun;
    if(worker&&!busy&&phase>.5&&day>.06&&(growth.city>.25||growth.station>.25)){
      this.shadow=shadeMap(this.batches,s,sun,this.shadow);
    }
    const field=this.shadow?.field,stepShadow=this.shadow?.scale;
    const shades=field&&day>.06&&blend>0&&shadeTable(growth.city,growth.station,.238*blend*day);
    // Se invierte la homografía una vez por fila de píxeles. En esa fila la
    // profundidad del plano horizontal es constante incluso en perspectiva.
    for(let j=0,k=0;j<height;j++){
      const y=(j-cy)/f,along=y*p.range/Math.max(.05,st+y*blend*ct);
      const distance=p.range-along*ct*blend,dx=distance/f*cs,dz=-distance/f*sn;
      let u=p.x-x+along*sn-dx*cx,v=p.z-z+along*cs-dz*cx;
      const back=along*ct/distance-1e-6;
      for(let i=0;i<width;i++,k++,u+=dx,v+=dz){
        const off=(clamp(512+u*step|0,0,1023)+(clamp(512+v*step|0,0,1023)<<10))<<2;
        const alpha=edge?255*(1-edge*smooth(((u*u+v*v)*n*n-.072)/.164)):255;
        let tint=0;
        if(shades){
          const a=512+u*stepShadow|0,b=512+v*stepShadow|0;
          if((a|b)>>>10===0)tint=shades[field[(b<<10)+a]];
        }
        ink[k]=rgba(tex[off]*red*(1-tint)+8*night,tex[off+1]*green*(1-.91*tint)+11*night,
          tex[off+2]*blue*(1-.74*tint)+20*night,alpha);
        depth[k]=back;
      }
    }
    for(const {vertices,indices,xyz} of this.batches.values()){
      for(let i=0,k=0;i<vertices.length;i+=5,k+=3){
        const x=vertices[i]-p.x,z=vertices[i+2]-p.z,group=vertices[i+4],part=group|0;
        const high=Math.max(.027,vertices[i+1]-s.floor);
        const progress=part===3||part===7?smooth(((part===3?growth.city:growth.trees)-.34*(group-part))/.54):
          part===4?smooth((growth.station-.21*(group-4))/.67):part===2?smooth(growth.yard*2):1;
        const y=high*progress,along=x*sn+z*cs,forward=along*ct+y*st;
        const w=p.range-blend*forward;
        xyz[k]=cx+(cs*x-sn*z)*f/w;xyz[k+1]=cy+(along*st-y*ct)*f/w;
        xyz[k+2]=w>1?forward/w:-Infinity;
      }
      this.triangles(xyz,vertices,indices,width,height,night,value,gold,blend);
    }
    this.ctx.putImageData(pixels,0,0);
    return true;
  }
  triangles(xyz,v,idx,w,h,night,value,gold,blend){
    const {ink,depth}=this.frame;
    const k=blend*(1-night),red=1-.132*k,green=1-.113*k,blue=1-.056*k;
    for(let k=0;k<idx.length;k+=3){
      const a=idx[k]*3,b=idx[k+1]*3,c=idx[k+2]*3;
      const x=xyz[a],y=xyz[a+1],z=xyz[a+2],x1=xyz[b],y1=xyz[b+1],x2=xyz[c],y2=xyz[c+1];
      const left=Math.max(0,Math.ceil(Math.min(x,x1,x2))),right=Math.min(w-1,Math.floor(Math.max(x,x1,x2)));
      const top=Math.max(0,Math.ceil(Math.min(y,y1,y2))),bottom=Math.min(h-1,Math.floor(Math.max(y,y1,y2)));
      if(left>right||top>bottom||!Number.isFinite(z+xyz[b+2]+xyz[c+2]))continue;
      const ux=x1-x,uy=y1-y,vx=x2-x,vy=y2-y,det=ux*vy-uy*vx;
      if(Math.abs(det)<.01)continue;
      const color=v[idx[k]*5+3],part=v[idx[k]*5+4]|0;
      const light=night&&part===3&&Math.abs(v[idx[k]*5+1]-v[idx[k+1]*5+1])>2?.055:0;
      const shade=value*(part===3||part===5?1:1-.145*blend);
      const warm=night*(part===1?17:part===2?60:part===4?((color&255)-(color>>16)>18?65:10):
        part===5&&v[idx[k]*5+4]>5?100:0);
      const rgb=part===6?rgba(243,45,21,0):rgba((color>>16)*(1-.82*night)*shade*(1+.075*gold)*red+night*(9+light*250)+warm,
        (color>>8&255)*(1-.73*night)*shade*(1-.018*gold)*green+night*(11+light*180)+warm*.76,
        (color&255)*(1-.63*night)*shade*(1-.125*gold)*blue+20*night+warm*.46,0);
      const g1=part===4?(v[idx[k+1]*5+3]&255)-(color&255):0;
      const g2=part===4?(v[idx[k+2]*5+3]&255)-(color&255):0;
      const metal=g1||g2;
      const m=vy/det,l=-uy/det,uz=xyz[b+2]-z,vz=xyz[c+2]-z;
      for(let j=top;j<=bottom;j++){
        // Las vías son cintas muy largas y estrechas. Limita la búsqueda
        // al intervalo de la fila que intersecta el triángulo.
        let lo=left,hi=right;
        if(right-left>10){
          let min=Infinity,max=-Infinity;
          if(y!==y1&&(j-y)*(j-y1)<=0){min=max=x+ux*(j-y)/uy}
          if(y!==y2&&(j-y)*(j-y2)<=0){
            const q=x+vx*(j-y)/vy;min=Math.min(q,min);max=Math.max(q,max);
          }
          if(y1!==y2&&(j-y1)*(j-y2)<=0){
            const q=x1+(x2-x1)*(j-y1)/(y2-y1);min=Math.min(q,min);max=Math.max(q,max);
          }
          lo=Math.max(lo,Math.ceil(min));hi=Math.min(hi,Math.floor(max));
        }
        let u=m*(lo-x)-vx*(j-y)/det,r=l*(lo-x)+ux*(j-y)/det;
        for(let i=lo,at=w*j+lo;i<=hi;i++,at++,u+=m,r+=l){
          if(u<-.00001||r<-.00001||u+r>1.00001)continue;
          const d=z+uz*u+vz*r;
          if(d<depth[at])continue;
          let paint=rgb;
          if(metal){
            const reflect=Math.round((u*g1+r*g2)*shade*(1-night*.72));
            paint=rgba(clamp((rgb&255)+reflect,0,255),clamp((rgb>>8&255)+reflect,0,255),clamp((rgb>>16&255)+reflect,0,255),0);
          }
          ink[at]=(ink[at]&0xff000000)|paint;
          depth[at]=d;
        }
      }
    }
  }
}
