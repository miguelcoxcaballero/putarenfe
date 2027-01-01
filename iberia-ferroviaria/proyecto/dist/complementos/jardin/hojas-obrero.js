// Pinta el atlas de hojas fuera del hilo de la imagen.
import {pinta} from './hojas.js';
onmessage=({data})=>{
  try{
    const d=pinta(data.lado),pasan=new Set([d.color.buffer,d.normal.buffer,d.brillo.buffer,...d.niveles.map(n=>n.data.buffer)]);
    postMessage({d},[...pasan]);
  }catch(e){postMessage({error:String(e?.message||e)})}
};
