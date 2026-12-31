// Nivel de calidad elegido midiendo. Todos los niveles comparten los programas de
// los materiales: cambian la resolución interna y los pases de pantalla, así que el
// paso de uno a otro no compila nada ni da tirones.
//
//   0  mínima    sin oclusión, reflejos ni resplandor; resolución al 60 %
//   1  baja      resplandor; resolución al 78 %
//   2  media     oclusión, reflejos y haces a media resolución; hasta 1080p reales
//   3  alta      más muestras; hasta la densidad de la pantalla
import {limita} from './nucleo.js';
const TOPE=[620000,1150000,2080000,3700000],FACTOR=[.6,.78,1,1.5],MUESTRAS=[10,14,18,22];

export class Niveles{
  constructor(gpu,nivel){
    this.gpu=gpu;this.auto=!Number.isFinite(nivel);
    this.max=gpu.compact?2:3;
    this.n=this.auto?gpu.full?3:gpu.compact?1:gpu.slow?0:2:limita(Math.round(nivel),0,3);
    this.ms=0;this.lista=[];this.fallos=[0,0,0,0];this.ultimo=0;this.sigue=0;this.k=1;
    if(gpu.full)this.auto=false;                           // «alta» la elige la persona
  }
  get muestras(){return MUESTRAS[this.n]}
  fija(n){this.auto=n==='auto'||n===undefined||n===null;if(!this.auto)this.n=limita(Math.round(n),0,3);this.lista=[];return this.n}
  escala(w,h){
    const d=Math.min(globalThis.devicePixelRatio||1,2);
    // En un teléfono hay pocos puntos CSS y mucha densidad: a 0,78 se veía borroso y sobraba presupuesto.
    const fina=this.gpu.compact&&d>1&&this.n>0?1.5:1,pedida=this.n>2?Math.min(d,FACTOR[3]):Math.min(d,1)*FACTOR[this.n]*fina;
    this.k=Math.min(pedida,Math.sqrt(TOPE[this.n]/(w*h)));
    return this.k;
  }
  empieza(){this.t0=performance.now()}
  // Mide el trabajo real de la GPU de vez en cuando (no el ritmo de la pantalla).
  acaba(imagen,moviendo){
    const cpu=performance.now()-this.t0;
    if(!this.auto||this.midiendo||imagen.serie<12||imagen.sonda?.ocupada||imagen.serie%5)return;
    this.midiendo=true;const t0=this.t0,fin=()=>{
      this.midiendo=false;
      if(imagen.muerta)return;
      this.apunta(Math.max(cpu,performance.now()-t0),imagen);
    };
    const b=imagen.renderer.backend;
    if(b?.isWebGPUBackend)b.device?.queue.onSubmittedWorkDone().then(fin,()=>{this.midiendo=false});
    else{
      const gl=b?.gl;if(!gl||gl.isContextLost()){this.midiendo=false;return}
      const v=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
      const mira=()=>{
        if(imagen.muerta||gl.isContextLost()){this.midiendo=false;return}
        const s=gl.clientWaitSync(v,0,0);
        if(s===gl.TIMEOUT_EXPIRED&&performance.now()-t0<900){setTimeout(mira,1);return}
        gl.deleteSync(v);fin();
      };
      setTimeout(mira,1);
    }
  }
  apunta(ms,imagen){
    this.lista.push(ms);if(this.lista.length>9)this.lista.shift();
    const o=[...this.lista].sort((a,b)=>a-b);this.ms=+o[o.length>>1].toFixed(1);
    const ahora=performance.now();
    if(this.lista.length<5||ahora-this.ultimo<1800)return;
    let n=this.n;
    if(this.ms>19&&n>0){this.fallos[n]=ahora;n--}
    // Sube solo con holgura y sin volver a un nivel que falló hace poco.
    else if(this.ms<8.5&&n<this.max&&(!this.fallos[n+1]||ahora-this.fallos[n+1]>45000))n++;
    if(n===this.n)return;
    this.n=n;this.lista=[];this.ultimo=ahora;
    imagen.resize(imagen.tamano.w,imagen.tamano.h);imagen.pide(24);
  }
}
