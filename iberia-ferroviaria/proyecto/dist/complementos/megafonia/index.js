// Megafonía de estación con los trenes de la partida: en la lengua propia del
// territorio (catalán, valenciano, gallego o euskera), en español y en inglés.
//
// Los avisos se montan con fragmentos grabados (tools/megafonia/voces.py): producto,
// destino, hora y vía. Solo se descargan los que hacen falta. La sala añade el altavoz,
// una segunda bocina algo más lejos y una cola de eco corta, para que se entienda.
import {pausa} from './guion.js';
import {textosVoz,palabras} from './texto.js';

const limita=(v,a,b)=>Math.min(b,Math.max(a,v));
// Un paquete por idioma: índice de fragmentos y un .bin que se lee a trozos.
class Voz{
  constructor(ctx,idioma){
    this.ctx=ctx;this.idioma=idioma;this.hechos=new Map();
    this.url=new URL('voz-'+idioma+'.bin',import.meta.url);
    this.indice=fetch(new URL('voz-'+idioma+'.json',import.meta.url)).then(r=>r.ok?r.json():{}).catch(()=>({}));
  }
  async trozo(k){
    if(this.hechos.has(k))return this.hechos.get(k);
    const p=(async()=>{
      const i=(await this.indice)[k];if(!i)return null;
      let datos;
      if(this.todo)datos=(await this.todo).slice(i[0],i[0]+i[1]);
      else{
        const r=await fetch(this.url,{headers:{Range:`bytes=${i[0]}-${i[0]+i[1]-1}`}});
        if(!r.ok)return null;
        const b=await r.arrayBuffer();
        if(r.status===206&&b.byteLength<=i[1])datos=b;
        else{this.todo=Promise.resolve(b);datos=b.slice(i[0],i[0]+i[1])}   // el servidor no sirve trozos
      }
      return recorta(this.ctx,await this.ctx.decodeAudioData(datos));
    })().catch(()=>null);
    this.hechos.set(k,p);
    if(this.hechos.size>220)this.hechos.delete(this.hechos.keys().next().value);
    if(await p===null)this.hechos.delete(k);
    return p;
  }
}
// Habla más deprisa sin subir el tono: se solapan ventanas de 32 ms buscando en cada
// una el punto donde la onda casa mejor con la anterior.
export function acelera(ctx,b,vel){
  if(Math.abs(vel-1)<.02)return b;
  const x=b.getChannelData(0),sr=b.sampleRate,N=Math.round(sr*.032)&~1,H=N>>1,S=Math.round(sr*.009),n=Math.max(N,Math.floor(x.length/vel)),y=new Float32Array(n+N);
  const win=new Float32Array(N);for(let i=0;i<N;i++)win[i]=.5-.5*Math.cos(2*Math.PI*i/N);
  let pos=0;
  for(let o=0,k=0;o<n;o+=H,k++){
    let ideal=Math.round(o*vel),q=ideal;
    if(k){
      let mejor=-Infinity;const ref=pos+H;
      for(let d=-S;d<=S;d+=2){
        const p=ideal+d;if(p<0||p+N>=x.length||ref+H>=x.length)continue;
        let c=0;for(let i=0;i<H;i+=4)c+=x[p+i]*x[ref+i];
        if(c>mejor){mejor=c;q=p}
      }
    }
    q=Math.max(0,Math.min(x.length-1,q));
    for(let i=0;i<N&&q+i<x.length;i++)y[o+i]+=x[q+i]*((k||i>=H)?win[i]:1);
    pos=q;
  }
  const r=ctx.createBuffer(1,n,sr);r.copyToChannel(y.subarray(0,n),0);return r;
}
// El MP3 añade silencio a los lados: sin quitarlo, la frase sonaría a trompicones.
function recorta(ctx,b){
  const d=b.getChannelData(0),u=.006;let i=0,j=d.length-1;
  while(i<j&&Math.abs(d[i])<u)i++;while(j>i&&Math.abs(d[j])<u)j--;
  i=Math.max(0,i-220);j=Math.min(d.length,j+660);
  const q=ctx.createBuffer(1,Math.max(1,j-i),b.sampleRate);q.copyToChannel(d.subarray(i,j),0);return q;
}

export class Megafonia{
  constructor(ctx,salida){
    this.ctx=ctx;this.es=new Voz(ctx,'es');this.en=new Voz(ctx,'en');this.lenguas={};
    this.dichos=new Set();this.sonando=false;this.vivo=true;
    // Altavoz de techo: sin graves ni brillo, y un poco apretado.
    const e=this.entrada=ctx.createGain(),pa=ctx.createBiquadFilter(),pb=ctx.createBiquadFilter(),pr=ctx.createBiquadFilter(),comp=ctx.createDynamicsCompressor();
    pa.type='highpass';pa.frequency.value=270;pa.Q.value=.7;pb.type='lowpass';pb.frequency.value=4800;pb.Q.value=.6;
    pr.type='peaking';pr.frequency.value=1750;pr.Q.value=.8;pr.gain.value=3.2;
    comp.threshold.value=-24;comp.ratio.value=3.2;comp.attack.value=.006;comp.release.value=.2;
    const lejos=this.lejos=ctx.createBiquadFilter();lejos.type='lowpass';lejos.frequency.value=9000;
    const nivel=this.nivel=ctx.createGain();nivel.gain.value=0;
    e.connect(pa);pa.connect(pr);pr.connect(pb);pb.connect(comp);comp.connect(lejos);
    lejos.connect(nivel);
    for(const [t,g] of [[.047,.3],[.104,.17]]){const r=ctx.createDelay(.3),a=ctx.createGain();r.delayTime.value=t;a.gain.value=g;lejos.connect(r);r.connect(a);a.connect(nivel)}
    const sala=ctx.createConvolver(),h=this.eco=ctx.createGain();h.gain.value=.2;sala.buffer=reverberacion(ctx,1.5);
    lejos.connect(sala);sala.connect(h);h.connect(nivel);
    nivel.connect(salida);
  }
  // Se oye en el vestíbulo, el embarque y los andenes; desde fuera, apenas; en el tren, apagado.
  mezcla(a){
    const m=a.mode,fuera=['exterior','facade','home','cut'].includes(m)&&!a.walk,tren=!!a.inside;
    const v=tren?(a.doors>.3?.34:.1):fuera?.16:.8,t=this.ctx.currentTime;
    this.nivel.gain.setTargetAtTime(a.playing&&!this.muda?v:0,t,.25);
    this.lejos.frequency.setTargetAtTime(tren&&a.doors<=.3?750:fuera?2600:9000,t,.25);
    this.eco.gain.setTargetAtTime(m==='platforms'||m==='track'?.13:.22,t,.3);
  }
  // avisos: el guion de la estación (guion.js). Aquí solo se leen a su hora.
  tick(a,avisos){
    if(!this.vivo||!a||a.studio||a.journey){this.calla();return}
    this.mezcla(a);
    // Con el juego en pausa la frase se queda a medias y sigue por donde iba.
    if(a.pausa??!a.playing)this.congela();else this.descongela();
    if(!a.playing)return;
    this.propia=a.lengua?this.lenguas[a.lengua]||=new Voz(this.ctx,a.lengua):null;
    const m=a.minute,antes=this.minuto,ritmo=a.ritmo||1;this.minuto=m;
    if(antes!==undefined&&(a.date!==this.dia||m<antes-.05||m-antes>3*Math.max(1,ritmo/10)))this.corta();   // al cambiar de hora se calla
    this.dia=a.date;
    for(const q of avisos||[]){
      if(this.dichos.has(q.clave)||q.fin<m)continue;
      const falta=(q.inicio-m)*60/ritmo;
      if(falta>14)break;
      this.pide(q);
      if(falta<=.02&&!this.sonando){this.dichos.add(q.clave);if(this.dichos.size>400)this.dichos.delete(this.dichos.values().next().value);this.lee(q,-falta)}
    }
  }
  voz(l){return l==='propia'?this.propia:this[l]}
  pide(q){return q.lista||=Promise.all(q.frases.map(async([l,ks])=>Promise.all(ks.map(async k=>{const b=await this.voz(l)?.trozo(k);return b&&{k,b:acelera(this.ctx,b,q.vel)}}))))}
  async lee(q,tarde){
    this.sonando=true;this.ultimo=q;const turno=this.turno=(this.turno||0)+1,t0=this.ctx.currentTime;
    try{
      const [frases,T]=await Promise.all([this.pide(q),textosVoz()]);
      if(!this.vivo||turno!==this.turno)return;
      tarde+=this.ctx.currentTime-t0;
      let t=this.ctx.currentTime+.04;
      const k=Math.min(1.5,q.vel);
      if(q.sintonia&&tarde<1.2)t=this.sintonia(t,k)+.35/k;
      this.dicho=frases.map(l=>l.filter(Boolean).map(x=>x.k).join(' '));this.texto=q.frases[0]?.[1];
      // La línea que se lee: cada palabra con el instante en que suena, para los subtítulos.
      const linea=this.linea={id:turno,frases:[]};
      frases.forEach((l,n)=>{
        if(!l.every(Boolean))return;
        const lengua=q.frases[n][0]==='propia'?this.propia?.idioma:q.frases[n][0],f={lengua,ini:t,palabras:[]};let s=t;
        for(const {k,b} of l){for(const [w,d,junto] of palabras(T,lengua,k,b.duration*q.vel))f.palabras.push([w,s+d/q.vel,junto]);s+=b.duration+pausa(k)/q.vel}
        t=this.frase(l,t,q.vel);f.fin=t;t+=.55/q.vel;if(f.palabras.length)linea.frases.push(f);
      });
      this.acaba=t;
      await new Promise(r=>{this.despierta=r;this.arma()});
    }finally{if(turno===this.turno){this.sonando=false;this.fuentes=[];this.linea=null;this.helado=null}}
  }
  arma(){clearTimeout(this.espera);this.espera=setTimeout(()=>this.despierta?.(),Math.max(0,(this.acaba-this.ctx.currentTime)*1000-260))}
  suena(b,t,desde=0){
    const f=this.ctx.createBufferSource();f.buffer=b;f.connect(this.entrada);f.start(t,desde);f.desde=t-desde;(this.fuentes||=[]).push(f);
  }
  congela(){
    if(!this.sonando||!this.linea||this.helado)return;
    this.helado=this.ctx.currentTime;clearTimeout(this.espera);
    for(const f of this.fuentes)try{f.stop()}catch{/* ya había acabado */}
  }
  descongela(){
    if(!this.helado)return;
    const t=this.ctx.currentTime,va=this.helado,d=t-va,antes=this.fuentes;this.helado=null;this.fuentes=[];
    for(const f of antes)if(f.buffer&&f.desde+f.buffer.duration>va)this.suena(f.buffer,Math.max(t,f.desde+d),Math.max(0,va-f.desde));
    for(const f of this.linea?.frases||[]){f.ini+=d;f.fin+=d;for(const w of f.palabras)w[1]+=d}
    this.acaba+=d;this.arma();
  }
  // Instante de la frase para los subtítulos, parado mientras lo está el juego.
  get ahora(){return this.helado||this.ctx.currentTime}
  repite(){const q=this.ultimo;if(!q)return;this.corta();this.lee({...q,sintonia:false},0)}
  frase(l,t,vel=1){
    for(const {k,b} of l){
      this.suena(b,t);
      t+=b.duration+pausa(k)/vel;
    }
    return t;
  }
  // Cuatro notas propias, de lámina, con la caída larga.
  sintonia(t,k=1){
    const c=this.ctx;
    [[659.3,0],[830.6,.24],[987.8,.48],[1318.5,.76]].forEach(([f,d],i)=>{
      d/=k;
      for(const [n,v] of [[1,.16],[2,.05],[3.93,.018]]){
        const o=c.createOscillator(),g=c.createGain();o.frequency.value=f*n;
        g.gain.setValueAtTime(0,t+d);g.gain.linearRampToValueAtTime(v,t+d+.008);g.gain.exponentialRampToValueAtTime(.0004,t+d+(i===3?1.5:.95)/Math.sqrt(n));
        o.connect(g);g.connect(this.entrada);o.start(t+d);o.stop(t+d+1.7);(this.fuentes||=[]).push(o);
      }
    });
    return t+1.75/k;
  }
  corta(){
    for(const f of this.fuentes||[])try{f.stop()}catch{/* ya había acabado */}
    this.fuentes=[];this.turno=(this.turno||0)+1;clearTimeout(this.espera);this.despierta?.();this.sonando=false;this.linea=this.helado=null;
  }
  calla(){if(this.sonando)this.corta();this.minuto=undefined;this.nivel.gain.setTargetAtTime(0,this.ctx.currentTime,.1)}
}
// Sala grande pero amortiguada: primeras reflexiones y una cola que pierde agudos.
function reverberacion(ctx,s){
  const n=ctx.sampleRate*s|0,b=ctx.createBuffer(2,n,ctx.sampleRate);
  for(let c=0;c<2;c++){
    const d=b.getChannelData(c);let y=0;
    for(let i=0;i<n;i++){const q=i/n,k=limita(.62-q*.55,.06,1);y+=k*((Math.random()*2-1)-y);d[i]=y*Math.pow(1-q,3.1)*(i<ctx.sampleRate*.018?0:1)}
    for(const [m,g] of [[.021,.5],[.033,.38],[.049,.3],[.071,.2]])d[(m+c*.004)*ctx.sampleRate|0]+=g;
  }
  return b;
}
