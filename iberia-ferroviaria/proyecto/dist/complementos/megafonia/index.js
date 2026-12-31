// Megafonía de estación en español e inglés con los trenes de la partida.
//
// Los avisos se montan con fragmentos grabados (tools/megafonia/voces.py): producto,
// destino, hora y vía. Solo se descargan los que hacen falta. La sala añade el altavoz,
// una segunda bocina algo más lejos y una cola de eco corta, para que se entienda.
import {departureAt,arrivalAt} from '../../estaciones/layout.js';
import {lineaDe} from '../pantallas/adif.js';

const clave=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const limita=(v,a,b)=>Math.min(b,Math.max(a,v));
const PRODUCTOS=[[/avlo/i,'avlo'],[/avant/i,'avant'],[/euromed/i,'euromed'],[/^ave/i,'ave'],[/alvia/i,'alvia'],[/intercity/i,'intercity'],[/ouigo/i,'ouigo'],[/iryo/i,'iryo'],[/media|^md/i,'md'],[/regional/i,'regional'],[/cercan|rodal/i,'cercanias']];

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
// El MP3 añade silencio a los lados: sin quitarlo, la frase sonaría a trompicones.
function recorta(ctx,b){
  const d=b.getChannelData(0),u=.006;let i=0,j=d.length-1;
  while(i<j&&Math.abs(d[i])<u)i++;while(j>i&&Math.abs(d[j])<u)j--;
  i=Math.max(0,i-220);j=Math.min(d.length,j+660);
  const q=ctx.createBuffer(1,Math.max(1,j-i),b.sampleRate);q.copyToChannel(d.subarray(i,j),0);return q;
}

export class Megafonia{
  constructor(ctx,salida){
    this.ctx=ctx;this.es=new Voz(ctx,'es');this.en=new Voz(ctx,'en');
    this.cola=[];this.dichos=new Map();this.sonando=false;this.vivo=true;this.vez=0;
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
    this.nivel.gain.setTargetAtTime(a.playing?v:0,t,.25);
    this.lejos.frequency.setTargetAtTime(tren&&a.doors<=.3?750:fuera?2600:9000,t,.25);
    this.eco.gain.setTargetAtTime(m==='platforms'||m==='track'?.13:.22,t,.3);
  }
  tick(a,filas,ahora){
    if(!this.vivo||!a||a.studio||a.journey){this.calla();return}
    this.mezcla(a);
    if(!a.playing)return;
    const m=a.minute,antes=this.minuto;this.minuto=m;
    if(antes===undefined||a.date!==this.dia||Math.abs(m-antes)>3){   // al entrar o cambiar de hora no se recita lo pasado
      this.dia=a.date;this.cola=[];this.inicio=m;this.general=m+1.2;
      if(antes!==undefined)this.corta();
    }
    this.busca(filas||[],m);
    if(m>this.general&&!this.cola.length&&!this.sonando){
      this.general=m+7+Math.random()*4;
      const f=['equipaje','humo','abandono'][this.vez++%3];
      this.pide({clave:'g'+m,caduca:m+3,peso:0,es:[f==='equipaje'?null:'f:atencion','f:'+f,'f:gracias'],en:['f:'+f,'f:gracias']});
    }
    this.sigue(m);
  }
  busca(filas,m){
    for(const r of filas){
      if(!r.platform||r.freight)continue;
      const via=/^\d+$/.test(r.platform)&&+r.platform<=40?+r.platform:null;
      if(!via)continue;
      const local=r.type==='cer'||r.local,l=lineaDe(r),k=r.key||r.id;
      const pie=l&&('l:'+l.texto.replace('-','').replace(/[A-Z]$/,c=>/\d/.test(l.texto.at(-2)||'')?c.toLowerCase():c));
      const prod='p:'+(PRODUCTOS.find(([e])=>e.test(r.product))?.[1]||(local?'cercanias':'tren'));
      const dest=['d:'+clave(r.destination)],orig=['o:'+clave(r.origin||r.origen)],fin=r.last||r.arrivalOnly;
      const sale=fin?null:departureAt(r,m)-m,llega=r.arrival!=null&&!r.first?arrivalAt(r,m)-m:null,retraso=Math.round(r.delay||0);
      if(fin){
        if(llega>.7&&llega<2.2)this.pide({clave:k+'e',caduca:m+llega+.4,peso:2,
          es:[[pie,prod],orig,'f:llegada',`v:${via}`,local?null:'f:fin'],en:local?null:[prod,orig,'f:llegada',`w:${via}`,'f:fin']});
        continue;
      }
      if(local){
        if(sale>.35&&sale<2.1)this.pide({clave:k+'l',caduca:m+sale,peso:1,es:['f:entra',[pie,prod],dest,`v:${via}`]});
        continue;
      }
      const hh=Math.floor((((r.dep%1440)+1440)%1440)/60),mm=Math.floor(((r.dep%60)+60)%60);
      const hora=[`h:${hh}`,mm?`m:${mm}`:null],horaEn=[`h:${hh}`,`m:${mm}`];
      if(retraso>=5&&sale>4&&sale<16)this.pide({clave:k+'r',caduca:m+sale-3,peso:1,
        es:['f:atencion',prod,dest,`r:${Math.min(60,Math.round(retraso/5)*5)}`,'f:disculpas'],en:[prod,dest,`r:${Math.min(60,Math.round(retraso/5)*5)}`,'f:disculpas']});
      if(sale>5.5&&sale<=12)this.pide({clave:k+'a',caduca:m+sale-4,peso:2,
        es:[prod,dest,...hora,`v:${via}`,'f:acceso'],en:[prod,dest,...horaEn,`v:${via}`,'f:acceso']});
      if(sale>.7&&sale<=3)this.pide({clave:k+'s',caduca:m+sale-.1,peso:3,
        es:['f:atencion',prod,dest,`V:${via}`,'f:enbreve'],en:[prod,dest,`V:${via}`,'f:enbreve']});
    }
  }
  pide(q){
    if(this.dichos.has(q.clave))return;
    this.dichos.set(q.clave,1);if(this.dichos.size>400)this.dichos.delete(this.dichos.keys().next().value);
    this.cola.push(q);this.cola.sort((a,b)=>b.peso-a.peso);
    if(this.cola.length>3)this.cola.length=3;       // nadie quiere oír avisos atrasados
  }
  async sigue(m){
    if(this.sonando)return;
    this.cola=this.cola.filter(q=>q.caduca>m);
    const q=this.cola.shift();if(!q)return;
    this.sonando=true;const turno=this.turno=(this.turno||0)+1;
    try{
      // Una lista son alternativas: vale la primera grabada y, si no hay ninguna, se omite.
      const uno=async(v,k)=>{
        for(const x of Array.isArray(k)?k:[k]){const b=x&&await v.trozo(x);if(b)return {k:x,b}}
        return Array.isArray(k)?null:{k,b:null};
      };
      const lee=async(v,l)=>l?(await Promise.all(l.filter(Boolean).map(k=>uno(v,k)))).filter(Boolean):[];
      const [es,en]=await Promise.all([lee(this.es,q.es),lee(this.en,q.en)]);
      if(!this.vivo||turno!==this.turno)return;
      const entero=l=>l.length&&l.every(x=>x.b);
      if(!entero(es))return;
      let t=this.ctx.currentTime+.1;t=this.sintonia(t)+.35;
      this.texto=es.map(x=>x.k);
      t=this.frase(es,t);
      if(entero(en))t=this.frase(en,t+.55);
      const fin=(t-this.ctx.currentTime+1.6)*1000;
      await new Promise(r=>{this.despierta=r;this.espera=setTimeout(r,fin)});
    }finally{if(turno===this.turno){this.sonando=false;this.fuentes=[]}}
  }
  frase(l,t){
    for(const {k,b} of l){
      const f=this.ctx.createBufferSource();f.buffer=b;f.connect(this.entrada);f.start(t);(this.fuentes||=[]).push(f);
      t+=b.duration+(k[0]==='f'?.24:/^[hp]:/.test(k)?.03:.1);
    }
    return t;
  }
  // Cuatro notas propias, de lámina, con la caída larga.
  sintonia(t){
    const c=this.ctx;
    [[659.3,0],[830.6,.24],[987.8,.48],[1318.5,.76]].forEach(([f,d],i)=>{
      for(const [n,v] of [[1,.16],[2,.05],[3.93,.018]]){
        const o=c.createOscillator(),g=c.createGain();o.frequency.value=f*n;
        g.gain.setValueAtTime(0,t+d);g.gain.linearRampToValueAtTime(v,t+d+.008);g.gain.exponentialRampToValueAtTime(.0004,t+d+(i===3?1.5:.95)/Math.sqrt(n));
        o.connect(g);g.connect(this.entrada);o.start(t+d);o.stop(t+d+1.7);(this.fuentes||=[]).push(o);
      }
    });
    return t+1.75;
  }
  corta(){
    for(const f of this.fuentes||[])try{f.stop()}catch{/* ya había acabado */}
    this.fuentes=[];this.turno=(this.turno||0)+1;clearTimeout(this.espera);this.despierta?.();this.sonando=false;
  }
  calla(){if(this.sonando||this.cola.length)this.corta();this.cola=[];this.minuto=undefined;this.nivel.gain.setTargetAtTime(0,this.ctx.currentTime,.1)}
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
