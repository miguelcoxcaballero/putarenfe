import {SONGS} from './repertorio.js';
import {clamp,file} from './geo.js';
export {SONGS};

export function nextSong(current,mode,mood,history=[],manual=false){
  if(current&&mode==='repeat'&&!manual)return current;
  if(mode==='list'||mode==='repeat')return SONGS[(SONGS.indexOf(current)+1)%SONGS.length];
  if(!current&&mood==='estacion')return SONGS.find(t=>t.id==='anden1');
  // Un tema nocturno tiene preferencia de noche. Cuando se acaban, alternan
  // los del vestíbulo en vez de repetir siempre las mismas dos piezas.
  const unplayed=SONGS.filter(t=>!history.slice(-7).includes(t.id)&&t!==current);
  const preferred=unplayed.filter(t=>t.mood===mood||t.family===mood);
  const general=unplayed.filter(t=>t.mood==='any');
  const pool=preferred.length?preferred:general.length?general:unplayed;
  return pool[Math.floor(Math.random()*pool.length)]||SONGS[0];
}

function release(channel){
  if(!channel)return;
  const {media}=channel;
  media.onended=media.ontimeupdate=media.onplaying=media.onerror=media.onloadedmetadata=null;
  channel.released=true;channel.request?.abort();if(channel.url)URL.revokeObjectURL(channel.url);
  media.pause();media.removeAttribute('src');media.load();
  channel.source?.disconnect();channel.gain?.disconnect();
}

export class Album{
  constructor(mood,change,progress,error){
    this.mood=mood;this.change=change;this.progress=progress;this.error=error;
    this.mode='auto';this.history=[];this.enabled=false;this.paused=false;
    this.duck=1;this.volume=.47;this.blocked=false;this.hidden=false;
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
      }catch{this.ctx=null}
    }
    if(this.ctx?.state==='suspended')this.ctx.resume().catch(()=>{});
    return this.ctx;
  }
  channel(song){
    const media=new Audio();
    media.preload='auto';
    media.src=new URL(song.id+'.mp3?v='+song.version,globalThis.TENFE_MUSIC_ROOT||file('assets/musica/')).href;
    const c={song,media};
    if(this.ctx)try{
      c.gain=this.ctx.createGain();c.gain.gain.value=0;
      c.source=this.ctx.createMediaElementSource(media);
      c.source.connect(c.gain);c.gain.connect(this.master);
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
    this.current?.media.pause();this.change();
  }
  setMode(mode){
    this.mode=mode;release(this.queue);this.queue=null;
  }
  suspend(hidden){
    this.hidden=hidden;
    if(hidden){this.silence();this.ctx?.suspend().catch(()=>{})}
    else if(this.live)this.unlock();
  }
  unlock(song=null){
    if(!this.enabled)return;
    this.createContext();
    if(song)this.paused=false;
    if(!this.live)return;
    if(song||!this.current)this.play(song||nextSong(null,this.mode,this.mood()));
    else if(this.current.media.paused||this.blocked)this.start(this.current);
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
    c.media.onended=()=>{if(this.live&&this.current===c)this.next(false)};
    c.media.onplaying=()=>{
      if(this.current!==c)return;
      this.blocked=false;
      this.fade(c,1,this.tail?.gain ? 1.05 : .075);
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
  }
  start(c){
    this.blocked=this.lost=false;
    // Tras un corte de red el elemento queda en error: hay que pedir la pista otra vez.
    if(c.media.error){const t=c.media.currentTime;c.media.load();if(t>1)this.seek(t)}
    c.media.play().catch(e=>{
      if(this.current!==c||e.name==='AbortError')return;
      if(e.name==='NotAllowedError'){this.blocked=true;this.change();return}
      this.paused=this.lost=true;this.silence();
      this.error('No se pudo reproducir «'+c.song.title+'». Comprueba la conexión o elige otra pista.');
    });
  }
}
