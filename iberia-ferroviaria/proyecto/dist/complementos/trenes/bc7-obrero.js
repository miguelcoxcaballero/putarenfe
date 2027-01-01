// Comprime una franja de imagen en BC7 (modo 6): un byte por punto en la gráfica en vez de
// cuatro, sin pérdida que se aprecie. Cada bloque de 4×4 guarda dos colores y dieciséis pasos.
function bloque(d,o,paso,sale,k){
  let r0=255,g0=255,b0=255,r1=0,g1=0,b1=0,sr=0,sg=0,sb=0;
  for(let y=0;y<4;y++)for(let x=0,p=o+y*paso;x<4;x++,p+=4){
    const r=d[p],g=d[p+1],b=d[p+2];sr+=r;sg+=g;sb+=b;
    if(r<r0)r0=r;if(r>r1)r1=r;if(g<g0)g0=g;if(g>g1)g1=g;if(b<b0)b0=b;if(b>b1)b1=b;
  }
  sr/=16;sg/=16;sb/=16;
  let ax=r1-r0,ay=g1-g0,az=b1-b0,A=[sr,sg,sb],B=A,lo=0,hi=0;
  const plano=ax+ay+az<2;
  if(!plano){
    let rr=0,rg=0,rb=0,gg=0,gb=0,bb=0;
    for(let y=0;y<4;y++)for(let x=0,p=o+y*paso;x<4;x++,p+=4){
      const r=d[p]-sr,g=d[p+1]-sg,b=d[p+2]-sb;rr+=r*r;rg+=r*g;rb+=r*b;gg+=g*g;gb+=g*b;bb+=b*b;
    }
    if(rg<0&&rr>=gg)ay=-ay;else if(rg<0)ax=-ax;
    if((rr>=gg?rb:gb)<0)az=-az;
    for(let i=0;i<4;i++){
      const x=ax*rr+ay*rg+az*rb,y=ax*rg+ay*gg+az*gb,z=ax*rb+ay*gb+az*bb,l=Math.hypot(x,y,z);
      if(l<1e-6)break;ax=x/l;ay=y/l;az=z/l;
    }
    const l=Math.hypot(ax,ay,az)||1;ax/=l;ay/=l;az/=l;lo=1e9;hi=-1e9;
    for(let y=0;y<4;y++)for(let x=0,p=o+y*paso;x<4;x++,p+=4){
      const t=(d[p]-sr)*ax+(d[p+1]-sg)*ay+(d[p+2]-sb)*az;if(t<lo)lo=t;if(t>hi)hi=t;
    }
    A=[sr+ax*lo,sg+ay*lo,sb+az*lo];B=[sr+ax*hi,sg+ay*hi,sb+az*hi];
  }
  const q=v=>v<=1?0:v>=255?127:Math.round((v-1)/2);
  let a=A.map(q),b=B.map(q);
  const ix=new Uint8Array(16);
  if(!plano){
    const ex=b[0]-a[0],ey=b[1]-a[1],ez=b[2]-a[2],e2=(ex*ex+ey*ey+ez*ez)*2;
    if(e2)for(let y=0,i=0;y<4;y++)for(let x=0,p=o+y*paso;x<4;x++,p+=4,i++){
      const t=((d[p]-1-2*a[0])*ex+(d[p+1]-1-2*a[1])*ey+(d[p+2]-1-2*a[2])*ez)/e2*15;
      ix[i]=t<=0?0:t>=15?15:t+.5;
    }
    if(ix[0]>7){const t=a;a=b;b=t;for(let i=0;i<16;i++)ix[i]=15-ix[i]}
  }
  // 7 bits de modo, seis colores de 7, dos opacidades a tope, dos bits comunes a 1 e índices.
  const w0=(64|a[0]<<7|b[0]<<14|a[1]<<21|b[1]<<28)>>>0;
  const w1=(b[1]>>>4|a[2]<<3|b[2]<<10|127<<17|127<<24|1<<31)>>>0;
  const w2=(1|ix[0]<<1|ix[1]<<4|ix[2]<<8|ix[3]<<12|ix[4]<<16|ix[5]<<20|ix[6]<<24|ix[7]<<28)>>>0;
  const w3=(ix[8]|ix[9]<<4|ix[10]<<8|ix[11]<<12|ix[12]<<16|ix[13]<<20|ix[14]<<24|ix[15]<<28)>>>0;
  sale[k]=w0;sale[k+1]=w1;sale[k+2]=w2;sale[k+3]=w3;
}
export function comprime(d,w,h){
  const s=new Uint32Array((w>>2)*(h>>2)*4);let k=0;
  for(let y=0;y<h;y+=4)for(let x=0;x<w;x+=4,k+=4)bloque(d,(y*w+x)*4,w*4,s,k);
  return new Uint8Array(s.buffer);
}
// La mitad de tamaño, promediando luz y no números: así las rayas finas no se apagan de lejos.
export function mitad(d,w,h){
  const W=w>>1,H=h>>1,s=new Uint8ClampedArray(W*H*4);
  for(let y=0,k=0;y<H;y++)for(let x=0;x<W;x++,k+=4){
    const o=(y*w+x)*8,q=o+w*4;
    for(let c=0;c<3;c++){const a=d[o+c],b=d[o+4+c],e=d[q+c],f=d[q+4+c];s[k+c]=Math.sqrt((a*a+b*b+e*e+f*f)/4)}
    s[k+3]=255;
  }
  return s;
}
if(typeof WorkerGlobalScope!=='undefined')onmessage=({data:{id,b,niveles}})=>{
  try{
    let w=b.width,h=b.height;const c=new OffscreenCanvas(w,h),g=c.getContext('2d',{alpha:false,willReadFrequently:true});
    g.drawImage(b,0,0);b.close();let d=g.getImageData(0,0,w,h).data;const s=[];
    for(let n=0;n<niveles;n++){if(n){d=mitad(d,w,h);w>>=1;h>>=1}s.push(comprime(d,w,h))}
    postMessage({id,s},s.map(x=>x.buffer));
  }catch(e){postMessage({id,error:String(e)})}
};
