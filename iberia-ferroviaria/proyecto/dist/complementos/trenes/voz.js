// La voz de cada tren, con grabaciones reales (sonidos/PROCEDENCIA.md). Cada
// serie usa la toma del tren más parecido por fabricante y tracción: arranque y
// llegada enteros, sincronizados con el movimiento, y bucles de espera y rodadura.
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
// sale, llega, espera: tomas. puerta: [abre, cierra]. tono: matiz de cada serie.
const AVE={sale:'sale-ave',llega:'llega-ave',espera:'espera-ave',puerta:['abre-alta','cierra-moderna'],aviso:'aviso-moderno',interior:'dentro-ave',panto:1};
const CER={sale:'sale-cercanias',llega:'llega-cercanias',espera:'espera-cercanias',puerta:['abre-moderna','cierra-moderna'],aviso:'aviso-civia',interior:'dentro-cercanias',panto:1};
const VIEJO={...CER,sale:'sale-veterano',llega:'llega-veterano',espera:'espera-veterano',puerta:['abre-neumatica','cierra-neumatica']};
const DMU={sale:'sale-automotor',llega:'llega-locomotora',espera:'espera-automotor',puerta:['abre-moderna','cierra-moderna'],aviso:'aviso-civia',interior:'dentro-cercanias',diesel:1};
const LOCO={sale:'sale-locomotora',llega:'llega-locomotora',espera:'espera-locomotora',puerta:['abre-talgo','cierra-moderna'],aviso:'aviso-moderno',interior:'dentro-ave',diesel:1};
export const EQUIPOS={
  // Alta velocidad
  s103:{...AVE},                                                                   // Siemens: AVE grabado en Lleida
  s100:{...AVE,sale:'sale-ice',espera:'espera-tgv',tono:.97},                      // Alstom, familia TGV
  ouigo:{...AVE,sale:'sale-ice',espera:'espera-tgv',tono:1.03},
  s112:{...AVE,sale:'sale-ice',puerta:['abre-talgo','cierra-moderna'],tono:.94},   // Talgo
  s106:{...AVE,puerta:['abre-talgo','cierra-moderna'],tono:1.07},
  iryo:{...AVE,sale:'sale-iryo',llega:'llega-iryo',espera:'espera-iryo'},          // Hitachi: Frecciarossa
  s104:{...AVE,sale:'sale-regional',tono:.96},s114:{...AVE,sale:'sale-regional',tono:1.02},
  av2030:{...AVE,tono:1.12},
  // Larga y media distancia
  s120:{...AVE,sale:'sale-regional',tono:.92},
  s130:{...AVE,sale:'sale-ice',puerta:['abre-talgo','cierra-moderna'],tono:1.05},
  s730:{...AVE,sale:'sale-ice',puerta:['abre-talgo','cierra-moderna'],tono:1.05,sinHilo:LOCO},   // híbrido
  s449:{...CER,sale:'sale-regional',espera:'espera-regional'},
  // Cercanías
  r465:{...CER,sale:'sale-civia'},s452:{...CER,tono:1.06},
  s450:{...CER,sale:'sale-cercanias',puerta:['abre-ancha','cierra-ancha'],tono:.93},
  s446:{...CER,sale:'sale-sbahn',llega:'llega-metro',puerta:['abre-ancha','cierra-ancha'],espera:'espera-regional'},
  s440:{...VIEJO},s3600:{...VIEJO,sale:'sale-sbahn',llega:'llega-metro',tono:1.08},
  // Diésel
  s594:{...DMU,espera:'espera-594'},r592:{...DMU,espera:'espera-594',puerta:['abre-neumatica','cierra-neumatica'],tono:.92},
  r599:{...DMU},s2700:{...DMU,tono:1.08},s2400:{...DMU,puerta:['abre-neumatica','cierra-neumatica'],espera:'espera-pesado',tono:1.06},
  s253:{...CER,espera:'espera-regional',sale:'sale-regional',tono:.85,aviso:null,puerta:null},
  s333:{...LOCO,sale:'sale-pesado',espera:'espera-pesado',aviso:null,puerta:null},s334:{...LOCO}
};
const APODOS={s447:'s450',s451:'s450',s102:'s112',s121:'s120',s470:'s440',s448:'s440',s463:'r465',s464:'r465',s465:'r465',s592:'r592',s599:'r599',s101:'s100',s106avlo:'s106',s448r:'s440'};
export function equipo(modelo=''){
  const m=String(modelo).toLowerCase();
  const k=EQUIPOS[m]?m:APODOS[m]||Object.keys(EQUIPOS).find(x=>m.startsWith(x))||Object.keys(EQUIPOS).find(x=>x.slice(1)===m.replace(/\D/g,'').slice(0,x.length-1))||'r465';
  return {clave:k,...EQUIPOS[k]};
}
// Bajo vía sin catenaria el híbrido funciona con su grupo diésel.
export const segunVia=(e,electrico)=>!electrico&&e.sinHilo?{...e,...e.sinHilo,puerta:e.puerta,aviso:e.aviso,panto:0}:e;

let fichas;
const base=new URL('sonidos/',import.meta.url),cintas=new WeakMap();
const indice=()=>fichas||=fetch(new URL('indice.json',base)).then(r=>r.json()).catch(()=>{fichas=null;return {}});
async function cinta(ctx,k){
  let m=cintas.get(ctx);if(!m)cintas.set(ctx,m=new Map());
  if(!m.has(k))m.set(k,(async()=>{
    const f=(await indice())[k];if(!f)return null;
    const r=await fetch(new URL(k+'.mp3',base));if(!r.ok)throw Error(r.status);
    return {...f,b:await ctx.decodeAudioData(await r.arrayBuffer())};
  })().catch(()=>{m.delete(k);return null}));
  return m.get(k);
}
export const prepara=(ctx,ks)=>Promise.all(ks.map(k=>cinta(ctx,k)));
export class VozTren{
  constructor(ctx,salida,modelo,electrico=true){
    this.ctx=ctx;this.e=segunVia(equipo(modelo),electrico);this.bucles={};this.tomas=new Set();this.viva=true;
    const g=this.g=ctx.createGain();g.gain.value=0;
    const eq=this.eq=ctx.createBiquadFilter();eq.type='lowpass';eq.frequency.value=16000;eq.Q.value=.4;
    this.pan=ctx.createStereoPanner?.()||null;g.connect(eq);if(this.pan){eq.connect(this.pan);this.pan.connect(salida)}else eq.connect(salida);
    // Las tomas largas se piden al aparecer el tren, para tenerlas a su hora.
    const e=this.e;for(const k of [e.espera,e.sale,e.llega,'rueda',...(e.puerta||[]),e.aviso])if(k)cinta(ctx,k);
  }
  va(p,v,s=.15){if(Number.isFinite(v))p.setTargetAtTime(v,this.ctx.currentTime,s)}
  async bucle(n,k){
    if(this.bucles[n]?.k===k)return;
    const q=this.bucles[n]={k,v:this.ctx.createGain()};q.v.gain.value=0;q.v.connect(this.g);
    const c=await cinta(this.ctx,k);if(!c||!this.viva||this.bucles[n]!==q){if(!c&&this.bucles[n]===q)delete this.bucles[n];return}
    const s=q.s=this.ctx.createBufferSource();s.buffer=c.b;s.loop=true;[s.loopStart,s.loopEnd]=c.bucle;s.connect(q.v);
    s.start(0,c.bucle[0]+Math.random()*(c.bucle[1]-c.bucle[0]));
  }
  // desde: segundo de la toma en que se entra; hito: alinea el arranque o la parada.
  async toma(k,{vol=1,ritmo=1,hito=null,espera=0}={}){
    const t0=this.ctx.currentTime,c=await cinta(this.ctx,k);if(!c||!this.viva)return null;
    const tarde=this.ctx.currentTime-t0,s=this.ctx.createBufferSource(),v=this.ctx.createGain();
    s.buffer=c.b;s.playbackRate.value=(this.e.tono||1)*ritmo;s.connect(v);v.connect(this.g);
    let i=this.ctx.currentTime,de=0;
    if(hito!==null){const x=c.hito-(hito-tarde)*s.playbackRate.value;if(x<0)i-=x/s.playbackRate.value;else de=x}
    else i+=Math.max(0,espera-tarde);
    if(de>=c.b.duration-.2)return null;
    v.gain.setValueAtTime(0,i);v.gain.linearRampToValueAtTime(vol,i+(hito!==null&&s.buffer.duration>5?1.1:.01));
    s.start(i,de);const q={s,v,k};this.tomas.add(q);s.onended=()=>this.tomas.delete(q);return q;
  }
  corta(q,seg=.6){if(!q)return;const t=this.ctx.currentTime;q.v.gain.cancelScheduledValues(t);q.v.gain.setTargetAtTime(0,t,seg/3);try{q.s.stop(t+seg*1.6)}catch{}}
  puertas(abrir,ritmo=1){const k=this.e.puerta?.[abrir?0:1];if(k)this.toma(k,{vol:.85,ritmo:Math.min(1.25,Math.sqrt(ritmo))})}
  async aviso(seg=3.4){
    const k=this.e.aviso;if(!k)return;const c=await cinta(this.ctx,k);if(!c||!this.viva)return;
    const s=this.ctx.createBufferSource(),v=this.ctx.createGain(),t=this.ctx.currentTime;s.buffer=c.b;
    if(c.bucle){s.loop=true;[s.loopStart,s.loopEnd]=c.bucle}
    s.connect(v);v.connect(this.g);v.gain.setValueAtTime(.42,t);v.gain.setValueAtTime(.42,t+seg);v.gain.linearRampToValueAtTime(0,t+seg+.03);s.start(t,c.bucle?.[0]||0);s.stop(t+seg+.05);
  }
  pantografo(sube,ritmo=1){
    if(!this.e.panto)return;const k=1/Math.sqrt(ritmo);
    this.toma('aire',{vol:.5,ritmo:sube?1.1:.95});
    if(sube){this.toma('chasquido',{vol:.55,espera:5.6*k});this.toma('chispa',{vol:.4,espera:5.9*k})}else this.toma('chasquido',{vol:.4,espera:.15});
  }
  soltarFreno(){this.toma('aire',{vol:.6})}
  // s: {v, a, tension, llega, falta, ritmo, vol, pan, brillo, dentro}
  tick(s){
    const e=this.e,v=Math.max(0,s.v),r=s.ritmo||1;
    this.va(this.g.gain,s.vol,.12);this.va(this.eq.frequency,s.dentro?1400:clamp(16000*s.brillo,1200,16000),.15);if(this.pan)this.va(this.pan.pan,clamp(s.pan,-1,1),.12);
    const lista=r<=1.2?1:1.12;
    // Llegada: la toma acaba cuando el tren se para de verdad.
    if(!this.entra&&s.llega>1&&s.llega/r<24&&v>1){this.entra={};this.toma(e.llega,{ritmo:lista,hito:s.llega/r}).then(q=>{this.entra=q||{}})}
    // Arranque: la toma empieza con el primer movimiento.
    if(!this.parte&&s.falta<=.4&&s.falta>-14&&v>.05){this.parte={};if(this.entra?.s)this.corta(this.entra);this.toma(e.sale,{ritmo:lista,hito:s.falta/r}).then(q=>{this.parte=q||{}})}
    this.bucle('espera',e.espera);this.bucle('rueda',s.dentro?e.interior:'rueda');
    const vivo=e.diesel||(s.tension??1)>.9,enToma=[...this.tomas].some(q=>q.k===e.sale||q.k===e.llega);
    const {espera,rueda}=this.bucles;
    if(espera){this.va(espera.v.gain,vivo?(e.diesel?.62:.4)*(enToma?.35:1)*clamp(1.1-v/70,.25,1):.07,.5);if(espera.s)this.va(espera.s.playbackRate,(e.tono||1)*(e.diesel&&s.a>.05&&v>.2?1.12:1),.8)}
    if(rueda){this.va(rueda.v.gain,clamp(v/70,0,1)*(s.dentro?.9:enToma?.28:.5),.25);if(rueda.s)this.va(rueda.s.playbackRate,s.dentro?1:clamp(.7+v/200,.7,1.2),.3)}
  }
  fin(){this.viva=false;const t=this.ctx.currentTime;this.g.gain.setTargetAtTime(0,t,.15);
    for(const q of [...this.tomas,...Object.values(this.bucles)])try{q.s?.stop(t+.9)}catch{}
    setTimeout(()=>{(this.pan||this.eq).disconnect()},1200)}
}
// Reparto: suenan como mucho los cuatro trenes más cercanos al oído.
export class CoroTrenes{
  constructor(ctx,salida){Object.assign(this,{ctx,salida});this.voces=new Map()}
  calla(){for(const x of this.voces.values())x.voz.fin();this.voces.clear()}
  tick(escena,abordo=null){
    if(abordo){
      // Viaje largo: solo el propio tren, oído desde dentro.
      const k='viaje|'+abordo.modelo;for(const [q,x] of this.voces)if(q!==k){x.voz.fin();this.voces.delete(q)}
      let x=this.voces.get(k);if(!x)this.voces.set(k,x={voz:new VozTren(this.ctx,this.salida,abordo.modelo,abordo.electrico),v:abordo.v,t:this.ctx.currentTime,a:0,puerta:abordo.puertas});
      const t=this.ctx.currentTime,dt=t-x.t;if(dt>.02){x.a+=(clamp((abordo.v-x.v)/3.6/dt,-1,1)-x.a)*.35;x.v=abordo.v;x.t=t}
      if((x.puerta>.03)!==(abordo.puertas>.03))x.voz.puertas(abordo.puertas>x.puerta);x.puerta=abordo.puertas;
      x.voz.tick({v:abordo.v,a:x.a,tension:1,llega:-1,falta:1e6,ritmo:1,vol:.6,brillo:1,pan:0,dentro:abordo.dentro});return;
    }
    const {ojo,derecha,trenes,ritmo,dentro}=escena,cerca=[];
    for(const t of trenes){
      const z=clamp(ojo[2],t.z,t.z+t.largo),dx=t.x-ojo[0],dy=t.y+1.5-ojo[1],dz=z-ojo[2],d=Math.hypot(dx,dy,dz);
      if(d>150&&!this.voces.has(t.clave)||d>220)continue;
      const planta=Math.abs(dy)>4.5?.35:1,vol=dentro===t.clave?.7:planta*Math.min(1,14/(9+d))*(dentro?.4:1);
      cerca.push({t,d,vol,pan:clamp((dx*derecha[0]+dz*derecha[2])/Math.max(6,d),-1,1)*.8});
    }
    // Los que se mueven tienen preferencia sobre los que esperan.
    cerca.sort((a,b)=>(b.t.v>.1)-(a.t.v>.1)||a.d-b.d).splice(4);
    const siguen=new Set(cerca.map(q=>q.t.clave));
    for(const [k,x] of this.voces)if(!siguen.has(k)){x.voz.fin();this.voces.delete(k)}
    for(const {t,d,vol,pan} of cerca){
      let x=this.voces.get(t.clave);
      if(!x)this.voces.set(t.clave,x={voz:new VozTren(this.ctx,this.salida,t.modelo,t.electrico),puerta:t.puertas,panto:t.panto,falta:t.falta});
      const {voz}=x;
      voz.tick({v:t.v,a:t.a,tension:t.panto,llega:t.llega,falta:t.falta,ritmo,vol,pan,brillo:clamp(1.25-d/140,.15,1),dentro:dentro===t.clave});
      if(x.puerta<=0&&t.puertas>0)voz.puertas(true,ritmo);else if(x.puerta>=1&&t.puertas<1)voz.puertas(false,ritmo);
      if(t.panto>x.panto&&!x.subiendo){voz.pantografo(true,ritmo);x.subiendo=true}else if(t.panto<x.panto&&!x.bajando){voz.pantografo(false,ritmo);x.bajando=true}
      if(t.panto===x.panto)x.subiendo=x.bajando=false;
      if(x.falta>14&&t.falta<=14&&t.falta>9&&t.conPuertas)voz.aviso((t.falta-9.5)/ritmo);
      if(x.falta>1.2&&t.falta<=1.2&&t.falta>-3)voz.soltarFreno();
      Object.assign(x,{puerta:t.puertas,panto:t.panto,falta:t.falta});
    }
  }
}
