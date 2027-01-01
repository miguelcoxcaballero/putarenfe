import {RAD} from './geo.js';
export const bearing=(a,b)=>(360+Math.atan2((b[0]-a[0])*Math.cos(a[1]*RAD),b[1]-a[1])/RAD)%360;
export const deltaAngle=(a,b)=>Math.abs((a-b+540)%360-180);
export const unit=angle=>[Math.sin(angle*RAD),Math.cos(angle*RAD)];
export function offset(p,angle,metres){
  const [e,n]=unit(angle);
  return [p[0]+e*metres/(111195*Math.cos(p[1]*RAD)),p[1]+n*metres/111195];
}
