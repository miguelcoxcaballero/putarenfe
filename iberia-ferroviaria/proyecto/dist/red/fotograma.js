// Coordenadas en píxeles lógicos. El paso de una cámara ortográfica a otra
// es afín en la horizontal que pasa por el punto de mira. No se repiten ni
// las transformaciones CSS de la tinta ni el desplazamiento del jugador.
import {mix} from './geo.js';
import {registration} from './movimiento.js';
export const grids=new WeakMap();
export const capture=c=>({
  ...registration(c),x:c.x,y:c.y,cx:c.cx,cy:c.cy,
  scale:c.scale,bearing:c.bearing,c:c.c,s:c.s,pitch:c.pitch,ct:c.ct,st:c.st,
  factor:c.factor,h0:c.h0
});
// Misma interpolación bilineal para el relieve, el trazado y las calles.
export function elevation(g,x,y){
  const a=(x-g.w)*g.rx,b=(y-g.n)*g.ry,i=Math.floor(a),j=Math.floor(b);
  const k=j*g.cols+i,l=k+g.cols,h=g.heights;
  return mix(mix(h[k],h[k+1],a-i),mix(h[l],h[l+1],a-i),b-j);
}
export function geometry(g){
  if(!g)return null;
  const {w,n,e,s,rx,ry,cols,heights}=g;
  return {w,n,e,s,rx,ry,cols,heights};
}
