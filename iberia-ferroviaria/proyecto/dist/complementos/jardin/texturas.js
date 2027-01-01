// Texturas procedurales: atlas de hojas y cortezas (color, relieve, brillo y paso de luz)
// y tierra de jardinera. Se calculan una vez por página, en memoria, sin descargar nada.
import * as T from '../../estaciones/vendor/three.js';
import {COLUMNAS,FILAS,pinta,lim,azar,nube,ruido,cresta,relieve} from './hojas.js';
import {seeded} from '../../estaciones/layout.js';

const TRILINEAL=1008;                                   // LinearMipmapLinearFilter
const {sin,cos,abs,pow,max,floor}=Math;
function textura(datos,w,h,srgb,repite,ani,lista=true){
  const t=new T.DataTexture(datos,w,h,T.RGBAFormat,T.UnsignedByteType);
  t.magFilter=T.LinearFilter;t.minFilter=TRILINEAL;t.generateMipmaps=true;t.anisotropy=ani;
  if(srgb)t.colorSpace=T.SRGBColorSpace;
  t.wrapS=t.wrapT=repite?T.RepeatWrapping:T.ClampToEdgeWrapping;
  if(lista)t.needsUpdate=true;
  return t;
}
// Lo que pinta el obrero llega más tarde: mientras, las láminas están vacías y las plantas,
// ocultas. Si no hay obrero se pinta aquí mismo.
const pedidos=new Map();
function encarga(lado){
  if(!pedidos.has(lado))pedidos.set(lado,new Promise((ok,mal)=>{
    const w=new Worker(new URL('./hojas-obrero.js',import.meta.url),{type:'module'}),fin=setTimeout(()=>{w.terminate();mal(Error('tarda'))},12000);
    w.onmessage=({data})=>{clearTimeout(fin);w.terminate();data.error?mal(Error(data.error)):ok(data.d)};
    w.onerror=()=>{clearTimeout(fin);w.terminate();mal(Error('obrero de hojas'))};
  }).catch(()=>pinta(lado)));
  return pedidos.get(lado);
}
export function atlas(lado,ani=4){
  const alto=lado/COLUMNAS*FILAS,nueva=(srgb,a)=>{const t=textura(null,lado,alto,srgb,false,a,false);return t};
  const t={map:nueva(true,ani),normalMap:nueva(false,ani),roughnessMap:nueva(false,2),listo:null,puesto:false};
  const pon=d=>{
    for(const [k,datos] of [['map',d.color],['normalMap',d.normal],['roughnessMap',d.brillo]]){
      t[k].image={data:datos,width:lado,height:alto};
      if(k==='map'){t[k].mipmaps=d.niveles;t[k].generateMipmaps=false}
      t[k].needsUpdate=true;
    }
    t.puesto=true;
  };
  if(typeof Worker==='function'&&typeof OffscreenCanvas==='function')t.listo=encarga(lado).then(pon);
  else{pon(pinta(lado));t.listo=Promise.resolve()}
  return t;
}

// Tierra húmeda con mantillo de corteza, hojarasca y piedrecillas. Empalma por los cuatro lados.
let suelo=null;
export function tierra(ani=4){
  if(!suelo){
    const n=512,c=new Uint8Array(n*n*4),H=new Float32Array(n*n),col=new Float32Array(n*n*3);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const q=y*n+x,u=x/n,v=y/n,g=nube(u*12,v*12,12),f=ruido(u*96,v*96,96),t=.13+.10*g+.09*(f-.5);
      col[q*3]=t*1.18;col[q*3+1]=t*.93;col[q*3+2]=t*.70;H[q]=.28+.3*g+.16*f;
    }
    const r=seeded('mantillo');
    const trozo=(cx,cy,an,l,w,rgb,alto,hoja)=>{
      const R=Math.ceil(l*.5+2),ca=cos(an),sa=sin(an);
      for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++){
        const a=(i*ca+j*sa)/(l*.5),b=(-i*sa+j*ca)/(w*.5),lim1=hoja?1-a*a:1,d=hoja?abs(b)/(lim1>0?lim1:.0001):max(abs(a),abs(b));
        if(abs(a)>1||d>1)continue;
        const q=(((cy+j|0)%n+n)%n)*n+(((cx+i|0)%n+n)%n),s=hoja?(1-.35*cresta(b,.22)):(.82+.3*azar(floor(b*3+9),cx));
        col[q*3]=rgb[0]*s;col[q*3+1]=rgb[1]*s;col[q*3+2]=rgb[2]*s;H[q]=max(H[q],alto*(1-.4*d*d));
      }
    };
    for(let k=0;k<760;k++){
      const s=r(),t=.17+.23*r();
      if(s<.70)trozo(r()*n,r()*n,r()*7,8+22*r(),4+7*r(),[t*1.25,t*.90,t*.62],.55+.4*r(),false);
      else if(s<.90)trozo(r()*n,r()*n,r()*7,18+24*r(),8+9*r(),r()<.3?[.33,.31,.14]:[.36*(.7+.5*r()),.23*(.7+.5*r()),.11],.8,true);
      else trozo(r()*n,r()*n,r()*7,4+7*r(),4+6*r(),[t*1.5,t*1.45,t*1.35],.8,true);
    }
    for(let q=0;q<n*n;q++){for(let k=0;k<3;k++)c[q*4+k]=255*lim(pow(col[q*3+k],.62));c[q*4+3]=255}
    suelo={n,c,normal:relieve(H,n,n,4.5,0)};
  }
  return {map:textura(suelo.c,suelo.n,suelo.n,true,true,ani),normalMap:textura(suelo.normal,suelo.n,suelo.n,false,true,ani)};
}
