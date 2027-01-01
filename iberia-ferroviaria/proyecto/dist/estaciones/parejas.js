import {streetLevel} from './subsuelo.js';
// Estaciones contiguas que se enseñan en la misma escena.
export const PAREJAS={'03216':'65000','65000':'03216','60000':'18000','18000':'60000'};

const rad=Math.PI/180;
// Del plano de b al plano de a. Los dos están en metros y orientados con su propio rumbo.
export function encaje(a,b){
  const o=a.origin,q=b.origin,A=a.bearing*rad,B=b.bearing*rad;
  const e=(q.lon-o.lon)*111320*Math.cos(o.lat*rad),n=(q.lat-o.lat)*111050;
  const pasa=(x,z)=>{
    const E=e-x*Math.cos(B)+z*Math.sin(B),N=n+x*Math.sin(B)+z*Math.cos(B);
    return [-E*Math.cos(A)+N*Math.sin(A),E*Math.sin(A)+N*Math.cos(A)];
  };
  const [x,z]=pasa(0,0),[ux,uz]=pasa(1,0);
  return {x,z,giro:Math.atan2(-(uz-z),ux-x),y:streetLevel(a)-streetLevel(b),pasa};
}
