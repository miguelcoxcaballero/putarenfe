// Lo que queda detrás de los tornos en las estaciones sin control de equipajes. Cada fila de tornos
// parte su vestíbulo en dos; del lado de los andenes se entra con billete.
import {rad} from './layout.js';

const dentro=(r,x,z,m=.6)=>{const a=rad(r.angle||0),c=Math.cos(a),s=Math.sin(a),X=x-r.x,Z=z-r.z;return Math.abs(X*c-Z*s)<=r.w/2+m&&Math.abs(X*s+Z*c)<=r.d/2+m};
export const conTornos=layout=>!layout.features.some(f=>f.kind==='check')&&layout.features.some(f=>f.kind==='gate');
export function mitades(layout,l){
  if(!conTornos(layout))return [];
  const r=[];
  for(const g of l.features.filter(f=>f.kind==='gate')){
    const a=rad(g.angle||0),s=Math.sin(a),c=Math.cos(a),lado=p=>(p.x-g.x)*s+(p.z-g.z)*c;let n=0;
    for(const f of l.features){
      if(!f.to||!['stairs','escalator','lift'].includes(f.kind)||!layout.byId.get(f.to)?.platforms.length)continue;
      const v=lado(f);n+=Math.sign(v)*(Math.abs(v)>1)/(4+Math.hypot(f.x-g.x,f.z-g.z));
    }
    if(Math.abs(n)<.004)for(const p of l.platforms){
      const v=lado({x:Math.max(p.x-p.w/2,Math.min(p.x+p.w/2,g.x)),z:Math.max(p.z-p.d/2,Math.min(p.z+p.d/2,g.z))});n+=Math.sign(v)*(Math.abs(v)>1)/(4+Math.abs(v));
    }
    for(const h of l.halls)if(dentro(h,g.x,g.z))r.push({sala:h,x:g.x,z:g.z,s:Math.sign(n||1)*s,c:Math.sign(n||1)*c});
  }
  return r;
}
