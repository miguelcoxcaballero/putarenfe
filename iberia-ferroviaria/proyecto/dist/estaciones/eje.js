// Eje real de una estación en curva, sin nada de 3D: lo comparten el modelo y el plano.
// eje(z) es la línea central; un punto (x, z) del plano cae en eje(z) + (x - x0)·normal(z).
export class Eje{
  constructor(p){
    this.x0=p.x0;this.s0=p.s0;this.paso=p.paso;this.n=p.eje.length/3;this.e=Float64Array.from(p.eje);
    let k=0;for(let i=1;i<this.n;i++)k=Math.max(k,Math.abs(this.e[i*3+2]-this.e[i*3-1])/this.paso);
    this.radio=1/Math.max(k,1e-5);
    // Largo máximo de una arista: la flecha de la cuerda queda por debajo de un centímetro y medio.
    this.tramo=Math.max(3,Math.min(14,Math.sqrt(8*this.radio*.013)));
    this._={};
  }
  eje(z,r={}){
    const {e,paso:h}=this,u=(z-this.s0)/h,i=Math.max(0,Math.min(this.n-2,Math.floor(u))),t=Math.max(0,Math.min(1,u-i)),f=(u-i-t)*h;
    const a=i*3,b=a+3,t2=t*t,t3=t2*t,h0=2*t3-3*t2+1,h1=3*t2-2*t3,g0=(t3-2*t2+t)*h,g1=(t3-t2)*h,g=e[a+2]+(e[b+2]-e[a+2])*t;
    r.x=e[a]*h0+e[b]*h1+g0*Math.sin(e[a+2])+g1*Math.sin(e[b+2])+f*Math.sin(g);
    r.z=e[a+1]*h0+e[b+1]*h1+g0*Math.cos(e[a+2])+g1*Math.cos(e[b+2])+f*Math.cos(g);
    r.giro=g;return r;
  }
  // Del plano al terreno.
  va(x,z,r={}){
    this.eje(z,r);const d=x-this.x0;r.x+=d*Math.cos(r.giro);r.z-=d*Math.sin(r.giro);return r;
  }
  // Del terreno al plano.
  vuelve(X,Z,r={}){
    const q=this._,lejos=1500;let z=0,mejor=Infinity;
    for(let s=this.s0-lejos;s<=this.s0+this.paso*this.n+lejos;s+=this.paso){this.eje(s,q);const d=(X-q.x)**2+(Z-q.z)**2;if(d<mejor){mejor=d;z=s}}
    for(let k=0;k<9;k++){this.eje(z,q);z+=Math.max(-40,Math.min(40,(X-q.x)*Math.sin(q.giro)+(Z-q.z)*Math.cos(q.giro)))*.92}
    this.eje(z,q);r.x=this.x0+(X-q.x)*Math.cos(q.giro)-(Z-q.z)*Math.sin(q.giro);r.z=z;r.giro=q.giro;return r;
  }
  // Una pose de cámara (punto de mira, rumbo y distancia) de un lado a otro.
  poseReal(p){const q=this.va(p.x,p.z);return {...p,x:q.x,z:q.z,yaw:p.yaw+q.giro}}
  posePlano(p){const q=this.vuelve(p.x,p.z);return {...p,x:q.x,z:q.z,yaw:p.yaw-q.giro}}
  // Cuánto se estira lo que queda por fuera de la curva.
  estira(x){return 1+Math.abs(x-this.x0)/this.radio}
}
