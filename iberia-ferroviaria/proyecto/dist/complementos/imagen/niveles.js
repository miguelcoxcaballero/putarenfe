// Nivel de calidad elegido midiendo. Todos los niveles comparten los programas de
// los materiales: cambian la resolución interna y los pases de pantalla, así que el
// paso de uno a otro no compila nada ni da tirones.
//
//   0  mínima    sin oclusión, reflejos ni resplandor; resolución al 82 %
//   1  baja      resplandor; resolución al 92 %
//   2  media     oclusión, reflejos y haces a media resolución; hasta 1080p reales
//   3  alta      más muestras; hasta la densidad de la pantalla
import {limita} from './nucleo.js';
import {aprieto} from '../memoria.js';
const TOPE=[1150000,1650000,2300000,3700000],FACTOR=[.82,.92,1,1.5],MUESTRAS=[10,14,18,22];

export class Niveles{
  constructor(gpu,nivel){
    this.gpu=gpu;this.auto=!Number.isFinite(nivel);
    this.max=Math.min(gpu.compact?2:3,[3,3,1,0][aprieto()]);
    this.n=this.auto?gpu.full?3:gpu.compact?1:gpu.slow?0:2:limita(Math.round(nivel),0,3);
    this.ms=0;this.lista=[];this.fallos=[0,0,0,0];this.ultimo=0;this.sigue=0;this.k=1;
    // Lo que tarda la pantalla en pedir otra imagen: 16,7 ms a 60 Hz, 8,3 a 120.
    this.pantalla=16.7;this.previo=0;this.ritmo=16.7;this.saltos=[];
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
  empieza(){
    const t=this.t0=performance.now(),d=t-this.previo;this.previo=t;
    if(d>3&&d<120){this.ritmo+=(d-this.ritmo)*.05;this.saltos.push(d);if(this.saltos.length>90){this.pantalla=Math.max(6.9,Math.min(16.7,[...this.saltos].sort((a,b)=>a-b)[9]));this.saltos=[]}}
  }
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
    const lento=Math.max(this.ms,this.ritmo>this.pantalla*1.4?this.ritmo:0);
    if(this.lista.length<(lento>34?3:5)||ahora-this.ultimo<(lento>34?600:1800))return;
    let n=this.n;
    const plazo=Math.max(8.3,this.pantalla);
    if(lento>plazo*1.2&&n>0){this.fallos[n]=ahora;n--}
    // Sube solo con holgura y sin volver a un nivel que falló hace poco.
    else if(this.ms<plazo*.55&&this.ritmo<this.pantalla*1.25&&n<this.max&&(!this.fallos[n+1]||ahora-this.fallos[n+1]>90000))n++;
    if(n===this.n)return;
    this.n=n;this.lista=[];this.ultimo=ahora;
    imagen.resize(imagen.tamano.w,imagen.tamano.h);imagen.pide(24);
  }
}
