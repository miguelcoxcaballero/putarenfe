// Coordenadas geográficas en grados. El azimut se mide desde el norte
// en el sentido de las agujas del reloj. Los vectores locales son [E,N].
import {coordinates,distance,lengths,pointAt} from './geo.js';
import {getGeometry,plainNode} from './catalogo.js';
import {AXES} from './ejes.js';

import {bearing,deltaAngle,unit} from './eje-local.js';
export {bearing,deltaAngle,unit,offset} from './eje-local.js';
const masks={std:2,ib:1,mixto:3,met:4};
export const compatible=(g,h)=>!!(masks[g]&masks[h]);
export const isNew=n=>!['city','station','junction','new','terminal'].includes(n?.kind);
export function proposalNode(n){
  const {kind,cargo,bearing,half,confirmed,home,altitude}=n;
  return {...plainNode(n),kind,cargo,bearing,half,confirmed,home,altitude};
}
// Si falta el eje en OSM, intentamos seguir la geometría del grafo. En
// particular, esto permite reutilizar las estaciones de partidas antiguas.
function adjacentAxis(net,node,gauge){
  const origin=coordinates(node);
  let cost=Infinity,axis;
  for(const {e,reverse} of net.adjacent(node.id)){
    const pts=getGeometry(e);
    if(pts.length<2)continue;
    const point=reverse?pts.at(-1):pts[0];
    const gap=distance(point,origin);
    const cum=e.cum??=lengths(pts),km=cum.at(-1);
    if(gap>.6||km<.06)continue;
    const span=Math.min(km,.17),end=pointAt(pts,cum,reverse?km-span:span);
    if(distance(point,end)<.01)continue;
    const price=gap+(compatible(e.g,gauge)?0:.14)+(e.custom?0:e.gtfs?.02:.06);
    if(price<cost){
      cost=price;
      axis={point,bearing:bearing(point,end),source:e.custom?'built':'network'};
    }
  }
  return axis;
}
function fixedAxis(net,n,gauge){
  if(isNew(n))return null;
  if(n.kind==='new'&&Number.isFinite(n.bearing)){
    return {point:coordinates(n),bearing:n.bearing,half:n.half,altitude:n.altitude,source:'built'};
  }
  const lines=AXES[n.id],mask=masks[gauge];
  if(lines?.length){
    const [lon,lat,dir,,half]=lines.find(t=>(t[3]&mask)===mask)||lines.find(t=>t[3]&mask)||lines[0];
    return {point:[lon/1e8,lat/1e8],bearing:dir/1e3,half:Math.abs(half),terminal:half<0,source:half?'plan':'osm'};
  }
  return adjacentAxis(net,n,gauge);
}
// El sentido de un andén pasante se decide una vez para ambos tramos.
// Un fondo de saco se aborda únicamente por el extremo libre del haz.
export function stationPlans(net,nodes,{gauge='std',speed=250}={}){
  const rows=nodes.map(n=>{
    const ref=fixedAxis(net,n,gauge);
    const gauges=isNew(n)?[]:[...new Set(net.adjacent(n.id).map(a=>a.e.g))];
    return {id:n.id,name:n.name,point:ref?.point||coordinates(n),terminal:!!ref?.terminal,
      bearing:ref?.bearing??n.bearing,half:ref?.half||(speed>=220?205:115),altitude:ref?.altitude,
      source:ref?.source||'project',editable:!ref,confirmed:!!ref||!!n.confirmed,
      gauges,adapt:gauges.length>0&&!gauges.some(g=>compatible(g,gauge))};
  });
  rows.forEach((s,i)=>{
    const a=rows[i-1]?.point,b=rows[i+1]?.point,p=s.point;
    const incoming=a?bearing(p,a)+180:NaN,outgoing=b?bearing(p,b):NaN;
    let ideal=incoming;
    if(!a)ideal=b?outgoing:0;
    else if(b)ideal=incoming+((outgoing-incoming+540)%360-180)*.5;
    s.suggestion=Math.round((ideal+360)%180)%180;
    if(!Number.isFinite(s.bearing))s.bearing=s.suggestion;
    const flip=s.terminal?!!a:deltaAngle(s.bearing,(ideal+360)%360)>90;
    s.direction=(360+s.bearing+(flip?180:0))%360;
    s.angleIn=a?deltaAngle((incoming+360)%360,s.direction):0;
    s.angleOut=b?deltaAngle(outgoing,s.direction):0;
  });
  return rows;
}
export function trackAxis(net,node,other,gauge){
  const [a]=stationPlans(net,[node,other],{gauge});
  return a.editable&&!Number.isFinite(node.bearing)?null:unit(a.direction);
}
export function approachAxes(net,nodes,gauge){
  return [trackAxis(net,nodes[0],nodes[1],gauge),trackAxis(net,nodes.at(-1),nodes.at(-2),gauge)];
}
