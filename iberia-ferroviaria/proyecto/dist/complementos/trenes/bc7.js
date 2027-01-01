// Láminas de tren comprimidas para la gráfica. Una librea entera a 4096 puntos pesa 20 MB en
// vez de 85, así que todos los trenes del andén pueden ir nítidos a la vez. La comprimen unos
// obreros aparte, por franjas, para no parar la imagen. Si el equipo no admite el formato, o
// algo falla, devuelve null y la lámina se sube como siempre.
import * as T from '../../estaciones/vendor/three.js';
const FRANJA=256,NIVELES=7,BC7=36492;
let hay=null;
export function admite(){
  if(hay!==null)return hay;
  try{
    const g=typeof OffscreenCanvas==='function'&&typeof Worker==='function'&&typeof createImageBitmap==='function'&&
      new OffscreenCanvas(1,1).getContext('webgl2');
    hay=!!(g&&g.getExtension('EXT_texture_compression_bptc'));
    g&&g.getExtension('WEBGL_lose_context')?.loseContext();
  }catch{hay=false}
  return hay;
}
let obreros=null,turno=0,reposo=0;const espera=new Map();
function cuadrilla(){
  clearTimeout(reposo);
  return obreros||(obreros=Array.from({length:Math.max(1,Math.min(4,(navigator.hardwareConcurrency||4)-1))},()=>{
    const w=new Worker(new URL('./bc7-obrero.js',import.meta.url),{type:'module'});
    w.onmessage=({data})=>{const e=espera.get(data.id);espera.delete(data.id);data.error?e?.[1](Error(data.error)):e?.[0](data.s)};
    w.onerror=()=>{for(const e of espera.values())e[1](Error('obrero de láminas'));espera.clear();hay=false};
    return w;
  }));
}
export async function comprimida(imagen){
  const w=imagen.width,h=imagen.height;
  if(!admite()||w%256||h%FRANJA)return null;
  try{
    const Q=cuadrilla(),n=h/FRANJA,partes=await Promise.all(Array.from({length:n},async(_,i)=>{
      const b=await createImageBitmap(imagen,0,i*FRANJA,w,FRANJA,{premultiplyAlpha:'none',colorSpaceConversion:'none'}),id=++turno;
      return new Promise((ok,mal)=>{espera.set(id,[ok,mal]);Q[id%Q.length].postMessage({id,b,niveles:NIVELES},[b])});
    }));
    const t=new T.Texture();
    t.isCompressedTexture=true;t.format=BC7;t.type=T.UnsignedByteType;t.generateMipmaps=false;
    t.mipmaps=Array.from({length:NIVELES},(_,k)=>{
      const data=new Uint8Array((w>>k)*(h>>k));let o=0;for(const p of partes){data.set(p[k],o);o+=p[k].length}
      return {data,width:w>>k,height:h>>k};
    });
    t.image={width:w,height:h};t.needsUpdate=true;
    return t;
  }catch(e){console.warn('Lámina sin comprimir.',e?.message||e);return null}
  finally{if(!espera.size)reposo=setTimeout(()=>{if(!espera.size&&obreros){for(const o of obreros)o.terminate();obreros=null}},20000)}
}
