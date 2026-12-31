// La tangente de salida procede de los primeros cientos de metros de vía
// junto a la estación. El sentido del eje es libre para una estación pasante.
import {coordinates,distance,lengths,pointAt,RAD} from './geo.js';
import {getGeometry} from './catalogo.js';

export function trackAxis(net,node,other,gauge){
  const origin=coordinates(node),toward=coordinates(other),sx=Math.cos(origin[1]*RAD);
  const x=(toward[0]-origin[0])*sx,y=toward[1]-origin[1];
  const len=Math.hypot(x,y);
  if(!len)return null;
  let best=Infinity,axis=null;
  for(const {e,reverse} of net.adjacent(node.id)){
    const pts=getGeometry(e);
    if(pts.length<2)continue;
    const start=reverse?pts.at(-1):pts[0];
    const gap=distance(start,origin);
    if(gap>.82)continue;
    const cum=e.cum??=lengths(pts),km=cum.at(-1);
    if(km<.08)continue;
    const span=Math.min(km,.41),end=pointAt(pts,cum,reverse?km-span:span);
    const u=(end[0]-start[0])*sx,v=end[1]-start[1],norm=Math.hypot(u,v);
    if(norm<1e-6)continue;
    const dot=(u*x+v*y)/(norm*len);
    const penalty=gap+.4*(1-Math.abs(dot))+(e.g===gauge||e.g==='mixto'?0:.085)+(e.gtfs||e.custom?0:.04);
    if(penalty<best){
      best=penalty;
      const sign=dot<0?-1:1;
      axis=[u/norm*sign,v/norm*sign];
    }
  }
  return axis;
}
export function approachAxes(net,nodes,gauge){
  return [trackAxis(net,nodes[0],nodes[1],gauge),trackAxis(net,nodes.at(-1),nodes.at(-2),gauge)];
}
