// La maqueta es parte del gesto. Cada lote pequeño puede seguir en el cuadro
// siguiente aunque el usuario mantenga el zoom. Las texturas del interior
// conservan su espera normal en complementos/turno.
import {cuadro,quieto} from '../complementos/turno.js';

let inicio=-Infinity,pendiente;
export async function reparte(signal){
  if(signal?.aborted)return;
  if(typeof document==='undefined'){
    // Atender una cancelación aunque aún se estén triangulando las manzanas.
    if(typeof self==='undefined'||performance.now()-inicio<13)return;
    if(globalThis.scheduler?.yield)await scheduler.yield();
    else await new Promise(resolve=>setTimeout(resolve,0));
    inicio=performance.now();return;
  }
  if(performance.now()-inicio<(quieto()?9:3))return;
  pendiente??=cuadro().then(()=>{inicio=performance.now();pendiente=null});
  await pendiente;
}
