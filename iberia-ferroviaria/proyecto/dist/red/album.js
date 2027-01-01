import {SONGS} from './repertorio.js';
import {clamp,file} from './geo.js';
export {SONGS};

export function nextSong(current,mode,mood,history=[],manual=false){
  if(current&&mode==='repeat'&&!manual)return current;
  if(mode==='list'||mode==='repeat')return SONGS[(SONGS.indexOf(current)+1)%SONGS.length];
  // Dentro de una estación, las piezas con más pulso.
  if(!current&&mood==='estacion')return SONGS.find(t=>t.id==='anden1');
  // Un tema nocturno tiene preferencia de noche. Cuando se acaban, alternan
  // los del vestíbulo en vez de repetir siempre las mismas dos piezas.
  const unplayed=SONGS.filter(t=>!history.slice(-7).includes(t.id)&&t!==current);
  const preferred=unplayed.filter(t=>t.mood===mood||t.family===mood&&(mood!=='estacion'||t.bpm>=100));
  const general=unplayed.filter(t=>t.mood==='any');
  const pool=preferred.length?preferred:general.length?general:unplayed;
  return pool[Math.floor(Math.random()*pool.length)]||SONGS[0];
}

function release(channel){
  if(!channel)return;
  const {media}=channel;
  media.onended=media.onseeked=media.ontimeupdate=media.onplaying=media.onerror=media.onloadedmetadata=null;
  channel.released=true;channel.request?.abort();if(channel.url)URL.revokeObjectURL(channel.url);
  media.pause();media.removeAttribute('src');media.load();
  channel.source?.disconnect();channel.gain?.disconnect();
  channel.lleno?.disconnect();hush(channel);
}
// Suelta la versión calmada de una pieza.
function hush(c){
  const s=c.suave;c.suave=null;if(!s)return;
  s.request.abort();s.media.pause();s.media.removeAttribute('src');s.media.load();
  s.source?.disconnect();s.gain?.disconnect();if(s.url)URL.revokeObjectURL(s.url);
}
// Cómo suena la misma pieza en cada sitio. «calma» elige el arreglo de menú (sin batería ni metal, con un punteado leve de cuerda y la
// melodía entera); el resto es el filtro que lo aparta y el nivel. El compás nunca se pierde al cambiar.
const AMBIENTES={
  mapa:{calma:false,corte:20000,graves:0,brillo:0,nivel:.94},
  abierta:{calma:false,corte:20000,graves:0,brillo:0,nivel:1},
  menu:{calma:true,corte:5200,graves:.8,brillo:0,nivel:.9},
  estacion:{calma:false,corte:20000,graves:1.6,brillo:1.8,nivel:1.04},
  tren:{calma:true,corte:7200,graves:.6,brillo:0,nivel:.92}
};

export class Album{
  constructor(mood,change,progress,error){
    this.mood=mood;this.change=change;this.progress=progress;this.error=error;
    this.mode='auto';this.history=[];this.enabled=false;this.paused=false;
    this.duck=1;this.aviso=1;this.lugar='abierta';this.volume=.47;this.blocked=false;this.hidden=false;
    globalThis.addEventListener?.('online',()=>{if(this.lost){this.paused=false;this.unlock()}});
  }
  get position(){return this.current?.media.currentTime||0}
  get live(){return this.enabled&&!this.paused&&!this.hidden}
  createContext(){
    if(!this.ctx){
      const Engine=globalThis.AudioContext||globalThis.webkitAudioContext;
      if(Engine)try{
        this.ctx=new Engine({latencyHint:'playback'});
        this.master=this.ctx.createGain();this.master.connect(this.ctx.destination);
        this.master.gain.value=this.volume*this.duck;
        const f=(type,frequency,Q)=>{const n=this.ctx.createBiquadFilter();n.type=type;n.frequency.value=frequency;if(Q)n.Q.value=Q;return n};
        this.sala={graves:f('lowshelf',120),brillo:f('highshelf',4200),corte:f('lowpass',20000,.5),nivel:this.ctx.createGain()};
        const s=this.sala;s.graves.connect(s.brillo).connect(s.corte).connect(s.nivel).connect(this.master);
        this.tono(.01);
      }catch{this.ctx=null}
    }
    if(this.ctx?.state==='suspended')this.ctx.resume().catch(()=>{});
    return this.ctx;
  }
  channel(song){
    const src=new URL(song.id+'.mp3?v='+song.version,globalThis.TENFE_MUSIC_ROOT||file('assets/musica/')).href;
    // La página ya ha empezado a pedir (y quizá a tocar) la primera pieza antes de cargar el juego.
    const temprana=globalThis.TENFE_PRIMERA,media=temprana?.src===src?temprana:new Audio();
    if(media===temprana){globalThis.TENFE_PRIMERA=null;media.volume=1}
    else{media.preload='auto';media.src=src}
    const c={song,media};
    if(this.ctx)try{
      c.gain=this.ctx.createGain();c.gain.gain.value=0;
      c.source=this.ctx.createMediaElementSource(media);
      c.lleno=this.ctx.createGain();
      c.source.connect(c.lleno).connect(c.gain).connect(this.sala.graves);
    }catch{c.gain=null}
    if(!c.gain)media.volume=this.volume*this.duck;
    return c;
  }
  setVolume(value){
    this.volume=clamp(Number(value)||0,0,1);
    const v=this.volume*this.duck;
    if(this.master)this.master.gain.setTargetAtTime(v,this.ctx.currentTime,.065);
    for(const c of [this.current,this.tail])if(c&&!c.gain)c.media.volume=v;
  }
  // Deja sitio a la megafonía de la estación.
  cede(factor){if(this.aviso!==factor){this.aviso=factor;this.tono(factor<1?.18:.7)}}
  entorno(nombre){
    if(!AMBIENTES[nombre]||nombre===this.lugar)return;
    const salir=this.lugar==='menu'&&nombre!=='menu';
    this.lugar=nombre;this.tono(salir?.42:.22);this.mezcla(this.current);
  }
  tono(k){
    if(!this.sala)return;
    const a=AMBIENTES[this.lugar],s=this.sala,t=this.ctx.currentTime,va=(p,v)=>{p.cancelScheduledValues(t);p.setTargetAtTime(v,t,k)};
    va(s.corte.frequency,a.corte);va(s.graves.gain,a.graves);va(s.brillo.gain,a.brillo);va(s.nivel.gain,a.nivel*this.aviso);
  }
  // Pasa de un arreglo al otro sin perder el compás. La versión calmada se pide la primera vez que hace falta.
  async mezcla(c){
    if(!c?.lleno||c.released)return;
    const quiere=AMBIENTES[this.lugar].calma;
    if(!quiere){
      this.cruza(c,false);
      clearTimeout(c.descansa);
      c.descansa=setTimeout(()=>{if(!AMBIENTES[this.lugar].calma||this.current!==c)hush(c)},25000);
      return;
    }
    clearTimeout(c.descansa);
    if(c.media.paused||c.casando)return;
    c.casando=true;
    try{
      let s=c.suave;
      if(!s){
        s=c.suave={media:new Audio(),request:new AbortController(),adelanto:.03};
        s.gain=this.ctx.createGain();s.gain.gain.value=0;
        s.source=this.ctx.createMediaElementSource(s.media);s.source.connect(s.gain).connect(c.gain);
        // Entera en memoria (unos 2 MB): así el salto al compás es inmediato.
        const r=await fetch(new URL('calma/'+c.song.id+'.mp3?v=acento-'+c.song.version,globalThis.TENFE_MUSIC_ROOT||file('assets/musica/')).href,{signal:s.request.signal});
        if(!r.ok)throw Error();
        const b=await r.blob();if(c.suave!==s)return;
        s.media.src=s.url=URL.createObjectURL(b);
      }
      if(!s.media.paused&&Math.abs(s.media.currentTime-c.media.currentTime)<.03)return this.cruza(c,true);
      for(let i=0;i<5;i++){
        s.media.currentTime=Math.min(c.song.duration-.05,c.media.currentTime+s.adelanto);
        await s.media.play();
        await new Promise(ok=>setTimeout(ok,170));
        if(c.suave!==s||c.media.paused)return;
        const d=s.media.currentTime-c.media.currentTime;
        if(Math.abs(d)<.018)break;
        s.adelanto=clamp(s.adelanto-d,-.1,.5);
      }
      if(AMBIENTES[this.lugar].calma)this.cruza(c,true);
    }catch{
      // Si falla la segunda toma durante una búsqueda, recupera también su nivel.
      if(!c.released){this.cruza(c,false);if(c.suave)hush(c)}
    }
    finally{c.casando=false}
  }
  cruza(c,calma){
    // Los dos másteres comparten ataques. Mantener la suma de ganancias en uno
    // al invertir el fundido y terminar de silenciar la otra capa en 1,2 s.
    const t=this.ctx.currentTime,va=(g,v)=>{
      if(!g)return;
      const a=g.gain,inicio=a.value;
      if(a.cancelAndHoldAtTime)a.cancelAndHoldAtTime(t);
      else a.cancelScheduledValues(t);
      a.setValueAtTime(inicio,t);
      a.linearRampToValueAtTime(v,t+1.2);
    };
    va(c.lleno,calma?0:1);va(c.suave?.gain,calma?1:0);
  }
  attenuate(factor=1){this.duck=factor;this.setVolume(this.volume)}
  fade(c,target,seconds){
    if(!c?.gain)return;
    const gain=c.gain.gain,t=this.ctx.currentTime;
    gain.cancelScheduledValues(t);
    gain.setValueAtTime(gain.value,t);
    gain.linearRampToValueAtTime(target,t+seconds);
  }
  silence(){
    clearTimeout(this.timer);
    release(this.tail);this.tail=null;
    this.current?.media.pause();this.current?.suave?.media.pause();this.change();
  }
  setMode(mode){
    this.mode=mode;release(this.queue);this.queue=null;
  }
  suspend(hidden){
    this.hidden=hidden;
    if(hidden){this.silence();this.ctx?.suspend().catch(()=>{})}
    else if(this.live)this.unlock();
  }
  // Va descargando la primera pieza aunque todavía no pueda sonar.
  prepara(){
    if(this.current||this.queue)return;
    this.createContext();this.queue=this.channel(nextSong(null,this.mode,this.mood()));
  }
  unlock(song=null){
    if(!this.enabled)return;
    this.createContext();
    if(song)this.paused=false;
    if(!this.live)return;
    if(song||!this.current)this.play(song||this.queue?.song||nextSong(null,this.mode,this.mood()));
    else if(this.current.media.paused||this.blocked||this.current.espera)this.start(this.current);
  }
  seek(seconds){
    if(!this.current)return;
    const c=this.current;
    const t=clamp(Number(seconds)||0,0,c.song.duration);
    const seek=()=>{
      const a=c.media;
      if(c.released||this.current!==c)return;
      if(c.url||t===0||a.seekable.length&&a.seekable.end(a.seekable.length-1)>=t){
        a.currentTime=t;return;
      }
      // Los servidores locales sin HTTP Range devuelven un intervalo 0..0
      // aunque el MP3 ya esté completo. Convertir solo en el primer salto.
      c.destination=t;
      if(c.request)return;
      c.request=new AbortController();
      fetch(a.src,{signal:c.request.signal}).then(response=>{
        if(!response.ok)throw Error();return response.blob();
      }).then(blob=>{
        if(c.released||this.current!==c)return;
        c.url=URL.createObjectURL(blob);
        a.onloadedmetadata=()=>{a.onloadedmetadata=null;a.currentTime=c.destination};
        a.src=c.url;
        if(this.live)this.start(c);
      }).catch(e=>{if(e.name!=='AbortError'&&this.current===c){c.request=null;this.error('No se pudo saltar de sección.')}});
    };
    if(c.media.readyState)seek();else c.media.onloadedmetadata=seek;
    this.progress();
  }
  next(manual=true){
    if(!manual&&this.queue)this.play(this.queue.song);
    else this.play(nextSong(this.current?.song,this.mode,this.mood(),this.history,manual));
  }
  back(){
    if(this.position>4){this.seek(0);return}
    const id=this.history.at(-2);
    const s=SONGS.find(t=>t.id===id)||SONGS[(SONGS.indexOf(this.current?.song)+SONGS.length-1)%SONGS.length];
    this.history.splice(-2);this.play(s);
  }
  play(song){
    if(!song)return;
    this.createContext();this.paused=false;
    const last=this.current;
    clearTimeout(this.timer);
    if(this.tail)release(this.tail);
    if(last&&!last.media.paused)this.tail=last;
    else{release(last);this.tail=null}
    if(this.queue&&this.queue.song!==song){release(this.queue);this.queue=null}
    const c=this.current=this.queue||this.channel(song);
    this.queue=null;this.history.push(song.id);this.history=this.history.slice(-40);
    c.media.ontimeupdate=()=>{
      if(this.current!==c)return;
      this.progress();
      if(!this.live||c.media.paused)return;
      const left=c.media.duration-c.media.currentTime;
      if(left>0&&left<7&&!this.queue)this.queue=this.channel(nextSong(song,this.mode,this.mood(),this.history));
      // El máster incluye la cola de la sala. Conservamos el último acorde entero.
      if(left>0&&left<1.15&&this.queue?.media.readyState>=2)this.next(false);
    };
    c.media.onseeked=()=>{if(this.current===c&&c.suave)this.mezcla(c)};
    c.media.onended=()=>{if(this.live&&this.current===c)this.next(false)};
    c.media.onplaying=()=>{
      if(this.current!==c)return;
      this.blocked=false;
      this.fade(c,1,this.tail?.gain ? 1.05 : .075);
      this.mezcla(c);
      if(this.tail){
        const tail=this.tail;
        this.fade(tail,0,1);
        if(!tail.gain)tail.media.pause();
        this.timer=setTimeout(()=>{if(this.tail===tail){release(tail);this.tail=null}},1100);
      }
      this.change();
    };
    this.change();
    if(this.live)this.start(c);
    if(!c.media.paused)c.media.onplaying();
  }
  start(c){
    this.blocked=this.lost=false;
    // Tras un corte de red el elemento queda en error: hay que pedir la pista otra vez.
    if(c.media.error){const t=c.media.currentTime;c.media.load();if(t>1)this.seek(t)}
    c.espera=true;
    c.media.play().then(()=>{c.espera=false}).catch(e=>{
      c.espera=false;
      if(this.current!==c||e.name==='AbortError')return;
      if(e.name==='NotAllowedError'){this.blocked=true;this.change();return}
      this.paused=this.lost=true;this.silence();
      this.error('No se pudo reproducir «'+c.song.title+'». Comprueba la conexión o elige otra pista.');
    });
  }
}
