// Piezas comunes a las cuatro escenas: mismo grano, misma viñeta y misma luz cálida.
export const TAU=Math.PI*2,cl=(v,a=0,b=1)=>v<a?a:v>b?b:v,mx=(a,b,t)=>a+(b-a)*t;
export const sm=(a,b,v)=>{v=cl((v-a)/(b-a));return v*v*(3-2*v)};
export const out=(a,b,v)=>1-Math.pow(1-cl((v-a)/(b-a)),3);
export const az=(n,s=0)=>{const x=Math.sin(n*127.1+s*311.7)*43758.5453;return x-Math.floor(x)};
export const nz=(x,s=0)=>{const i=Math.floor(x),f=x-i,u=f*f*(3-2*f);return mx(az(i,s),az(i+1,s),u)};
export const hx=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
export const rgb=(c,a=1)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;
export const mc=(a,b,t)=>[0,1,2].map(i=>mx(a[i],b[i],t));
export const lienzo=(w,h)=>{w=Math.max(1,w|0);h=Math.max(1,h|0);return typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):Object.assign(document.createElement('canvas'),{width:w,height:h})};
// Encaja una imagen de iw×ih cubriendo W×H con el centro (cx,cy) de la imagen y un aumento.
export const cubre=(W,H,iw,ih,z=1,cx=.5,cy=.5)=>{
  const s=Math.max(W/iw,H/ih)*z,w=iw*s,h=ih*s;
  return {s,w,h,x:cl(W/2-cx*w,W-w,0),y:cl(H/2-cy*h,H-h,0)};
};
let grano=null,vin=null,clave='';
export function remate(c,W,H,t,fuerza=1){
  if(clave!==W+'x'+H){
    clave=W+'x'+H;vin=lienzo(W/8,H/8);const g=vin.getContext('2d'),w=vin.width,h=vin.height;
    let q=g.createRadialGradient(w*.52,h*.42,Math.min(w,h)*.28,w*.5,h*.48,Math.hypot(w,h)*.6);
    q.addColorStop(0,'rgba(20,4,16,0)');q.addColorStop(1,'rgba(16,3,13,.46)');g.fillStyle=q;g.fillRect(0,0,w,h);
    q=g.createLinearGradient(0,h*.62,0,h);q.addColorStop(0,'rgba(16,3,13,0)');q.addColorStop(1,'rgba(16,3,13,.74)');g.fillStyle=q;g.fillRect(0,0,w,h);
  }
  if(!grano){
    grano=lienzo(220,220);const g=grano.getContext('2d'),d=g.createImageData(220,220);
    for(let i=0;i<d.data.length;i+=4){const v=Math.random()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=16}
    g.putImageData(d,0,0);
  }
  c.globalAlpha=fuerza;c.drawImage(vin,0,0,W,H);c.globalAlpha=1;
  const k=Math.floor(t*24),e=Math.max(1,Math.round(H/900)),x=-az(k,1)*220*e,y=-az(k,2)*220*e;
  c.globalCompositeOperation='overlay';
  for(let i=x;i<W;i+=220*e)for(let j=y;j<H;j+=220*e)c.drawImage(grano,i,j,220*e,220*e);
  c.globalCompositeOperation='source-over';
}
export async function imagen(url){
  const r=await fetch(url,{priority:'high'});if(!r.ok)throw Error(url);
  return createImageBitmap(await r.blob());
}
export const json=async url=>(await fetch(url)).json();
export async function letra(nombre,url,peso='400'){
  try{const f=new FontFace(nombre,`url(${url})`,{weight:peso});const l=await f.load();(globalThis.fonts||document.fonts).add(l)}catch{/* queda la de reserva */}
}
