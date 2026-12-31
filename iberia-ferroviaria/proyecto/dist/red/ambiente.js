// Paisaje sonoro en Web Audio. Señales, ruido aerodinámico, juntas y puertas
// se mezclan a partir del tráfico, el tiempo y la posición del observador.
import {unproject,clamp} from './geo.js';
import {localWeather} from './tiempo.js';
import {STOCK} from './material.js';
const smooth=(parameter,value,now,seconds=.08)=>{
  if(Number.isFinite(value))parameter.setTargetAtTime(value,now,seconds);
};
const random=(a,b)=>a+Math.random()*(b-a);
const wheel=['workshop','contract','build-line','build-from','approve-work','develop','improve','place-order'];
const lever=['speed','pause','speed-cycle','set-layer','apply-policy','pause-work','pause-line','answer','undo-build'];
const paper=['paper','article','commissions','assignment','campaign','annual','finances','schedule-csv'];
const neutral=['settings','lines','editor','projects','stations','fleet','schedules','goals','build','cargo','menu','home','help','close-modal','new-line'];
const skip=['song','audio-play','speech','music','sound','voice','prev-song','next-song','song-cue','close-notice'];
export class Ambiente{
  constructor(g,ctx){
    this.g=g;this.ctx=ctx;
    const out=this.out=ctx.createGain();out.gain.value=0;
    const limit=ctx.createDynamicsCompressor();
    Object.assign(limit.threshold,{value:-17});limit.knee.value=12;
    limit.ratio.value=5;limit.attack.value=.012;limit.release.value=.28;
    out.connect(limit);limit.connect(ctx.destination);
    this.layers={};this.time=0;this.joint=0;this.chatter=0;this.door=null;
    this.echo=ctx.createGain();this.echo.gain.value=0;
    this.dry=ctx.createGain();this.dry.connect(out);
    const reverb=ctx.createConvolver(),length=ctx.sampleRate*1.35|0;
    const ir=ctx.createBuffer(2,length,ctx.sampleRate);
    for(let i=0;i<2;i++){
      const channel=ir.getChannelData(i);
      for(let j=0;j<length;j++)channel[j]=(Math.random()*2-1)*Math.pow(1-j/length,3.8);
    }
    reverb.buffer=ir;this.dry.connect(this.echo);this.echo.connect(reverb);reverb.connect(out);
    const n=ctx.sampleRate*3|0;
    const noise=this.noise=ctx.createBuffer(1,n,ctx.sampleRate);
    for(let a=noise.getChannelData(0),j=0;j<n;j++)a[j]=Math.random()*2-1;
    this.mix(g.pref);
  }
  mix(pref){
    const t=this.ctx.currentTime;
    this.active=!!pref.sound&&pref.effects>0;
    smooth(this.out.gain,this.active?clamp(pref.effects,0,1)*.8:0,t,.024);
    if(!this.active)this.stop();
    else if(this.g.sim)this.start();
  }
  start(){
    if(!this.active||this.timer)return;
    const ctx=this.ctx;
    for(const [id,type,freq,q,pan] of [
      ['air','lowpass',550,.65,-.18],['bed','lowpass',112,.53,.2],
      ['street','bandpass',380,.85,.39],['rain','highpass',2000,.6,-.13],
      ['bogie','bandpass',1380,2.1,-.38],['flange','bandpass',3800,3.9,.37],
      ['hall','bandpass',680,1.66,-.32],['voice','bandpass',415,3.26,.24]
    ]){
      const o=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
      o.loop=true;o.buffer=this.noise;o.playbackRate.value=random(.78,1.05);
      filter.type=type;filter.frequency.value=freq;filter.Q.value=q;
      gain.gain.value=0;
      o.connect(filter);filter.connect(gain);this.stereo(gain,pan).connect(this.dry);
      o.start(0,Math.random()*2.9);
      this.layers[id]={o,filter,gain};
    }
    this.timer=setInterval(()=>this.update(),225);
    this.fast=setInterval(()=>this.trains(),70);
  }
  stop(){
    this.pa?.calla();
    clearInterval(this.timer);clearInterval(this.fast);this.timer=null;this.coro?.calla();
    for(const {o,gain} of Object.values(this.layers)){
      smooth(gain.gain,0,this.ctx.currentTime,.065);
      o.stop(this.ctx.currentTime+.37);
    }
    this.layers={};
  }
  stereo(out,pan){
    if(!this.ctx.createStereoPanner)return out;
    const p=this.ctx.createStereoPanner();p.pan.value=clamp(pan,-1,1);out.connect(p);return p;
  }
  layer(key,volume,freq=null,fade=.39){
    const v=this.layers[key];if(!v)return;
    const t=this.ctx.currentTime;
    smooth(v.gain.gain,volume,t,fade);
    if(freq)smooth(v.filter.frequency,freq,t,fade);
  }
  pulse(frequency,volume,duration,delay=0,pan=0,hiss=false,end=null,attack=.004){
    if(!this.active||!frequency||duration<=0)return;
    const c=this.ctx,t=c.currentTime+delay;
    const fade=c.createGain();let v;
    if(hiss){
      v=c.createBufferSource();v.buffer=this.noise;v.loop=true;
      const eq=c.createBiquadFilter();eq.type='bandpass';eq.frequency.value=frequency;
      eq.Q.value=.74;
      if(end)eq.frequency.exponentialRampToValueAtTime(end,t+duration);
      v.connect(eq);eq.connect(fade);
    }else{
      v=c.createOscillator();v.type='sine';v.frequency.setValueAtTime(frequency,t);
      if(end)v.frequency.exponentialRampToValueAtTime(end,t+duration);
      v.connect(fade);
    }
    this.stereo(fade,pan).connect(this.dry);
    fade.gain.setValueAtTime(.00001,t);
    fade.gain.linearRampToValueAtTime(volume,t+Math.min(duration*.58,attack));
    fade.gain.exponentialRampToValueAtTime(.00001,t+duration);
    v.start(t,hiss?random(0,2):0);v.stop(t+duration+.01);
  }
  // Dos impulsos con resonancia de caja. Se altera la altura por material,
  // no por la velocidad a la que se está reproduciendo la simulación.
  knock(freq=550,level=.22,offset=0,pan=0){
    this.pulse(freq,.36*level,.093,offset,pan,false,freq*.69);
    this.pulse(freq*2.7,.73*level,.056,offset,pan,true);
    this.pulse(freq*.42,.23*level,.082,offset,pan,false,freq*.32);
  }
  gesture(key){
    if(!this.active||skip.includes(key))return;
    if(key==='save-line'||key==='sign'||key==='scenario-success'){
      this.knock(218,.25);
      this.pulse(1584,.049,.76,.045,-.06);
      this.pulse(2460,.013,.32,.052,-.06);
    }else if(lever.includes(key)){
      this.knock(303,.19);this.knock(498,.152,.056);
    }else if(paper.includes(key)){
      this.pulse(730,.14,.245,.01,.14,true,1820,.076);
      this.pulse(2440,.043,.19,.09,-.04,true,1300,.046);
    }else if(wheel.includes(key)){
      this.knock(310,.22);this.knock(150,.14,.045);
      this.pulse(1140,.15,.25,.06,.12,true,210,.05);
    }else if(neutral.includes(key))this.knock(678,.109);
  }
  station(view){
    // La megafonía solo se carga al entrar en una estación.
    if(!this.speakers)this.speakers=import('../complementos/megafonia/index.js').then(m=>{this.pa=new m.Megafonia(this.ctx,this.out)}).catch(()=>{this.speakers=null});
    if(!this.engines&&this.realTrains)this.engines=import('../complementos/trenes/voz.js').then(m=>{this.coro=new m.CoroTrenes(this.ctx,this.dry,this.noise)}).catch(()=>{this.engines=null});
    this.door=null;this.lastTrain=null;this.view=view;this.chatter=0;this.start();this.update()}
  exitStation(){this.pa?.calla();this.coro?.calla();this.view=null;this.door=null;this.chatter=0;this.update()}
  // Cada tren suena según su serie, su velocidad y lo que está haciendo.
  trains(){
    const {coro,g}=this;if(!coro)return;
    const api=g.viewer?.api;
    if(!this.active||!api||g.modalName||document.hidden||this.ctx.state!=='running')return coro.calla();
    const scene=api.sounds?.();
    if(scene)return coro.tick(scene);
    const a=api.activity?.();
    if(a?.journey&&a.model)return coro.tick(null,{modelo:a.model,v:a.playing?a.speed||0:0,puertas:a.doors||0,dentro:!!a.inside,electrico:true});
    coro.calla();
  }
  update(){
    const {g,ctx}=this,now=ctx.currentTime;
    if(!this.active||!g.sim||!g.ready||ctx.state!=='running'||document.hidden)return;
    const scene=g.viewer?.api?.activity?.();
    const modal=g.modalName,quiet=modal?.length?.16:g.speaker?.playing?.29:1;
    smooth(this.dry.gain,quiet,now,.14);
    if(scene){this.interior(scene,now);this.pa?.tick(quiet<1&&modal?{...scene,playing:false}:scene,g.viewer.api.traffic,now)}
    else this.map(now);
    this.time=now;
  }
  map(now){
    const {g}=this,c=g.atlas?.cam;
    if(!c)return;
    const [lon,lat]=unproject([c.x,c.y]),altitude=g.atlas.surface.raw(c.x,c.y);
    const k=[lon.toFixed(2),lat.toFixed(2),g.s.date,Math.floor(g.s.minute/60)].join('/');
    if(this.cache?.k!==k){
      const weather=localWeather(g.cat,{lon,lat},g.s.date,g.s.minute,g.s.seed);
      const pop=g.cat.towns.near([lon,lat],7).reduce((n,t)=>n+t.row[3],0);
      this.cache={k,weather,pop};
    }
    const {weather,pop}=this.cache;
    const local=clamp(Math.log2(c.scale/1.6)/4,0,1);
    const urban=clamp(Math.log10(1+pop)/5.7,0,1);
    const sun=g.s.minute>395&&g.s.minute<1340?1:.35;
    const city=urban*sun*local;
    const wind=clamp((weather.wind||7)/30+altitude/2800,.3,1.25);
    smooth(this.echo.gain,.04,now,.3);
    this.layer('air',.09*(.3+.7*local)*wind,445+124*Math.sin(now*.33));
    this.layer('bed',.063*(.26+local),145);
    this.layer('street',.106*city,340+55*Math.cos(now*.48));
    this.layer('rain',weather.rain?local*clamp(weather.rain*.073,.008,.036):0,1550);
    for(const name of ['hall','voice','bogie','flange'])this.layer(name,0);
    if(local>.24&&g.speed&&now>this.chatter){
      const nearby=(g.atlas.units||[]).find(q=>q.position?.kmh>5&&q.position.point&&
        Math.abs(q.position.point[0]-lon)*82<22/c.scale&&Math.abs(q.position.point[1]-lat)*111<18/c.scale);
      if(nearby){
        const pan=clamp((nearby.position.point[0]-lon)*c.scale*2,-.8,.8);
        const vol=Math.max(.08,.27*local);
        this.pulse(132,vol,2.75,0,pan,true,85,.84);
        this.pulse(590,vol*.33,2.46,.16,pan,true,275,.62);
        if(Math.random()<.25)for(const h of [371,472])this.pulse(h,.014,.61,0,pan,false,h*.96,.094);
        this.chatter=now+random(7,15);
      }else this.chatter=now+.82;
    }
  }
  interior(a,now){
    const speed=Math.max(0,a.speed||0),v=clamp(speed/260,0,1.33);
    const inside=!!a.inside,tunnel=a.terrain===1,bridge=a.terrain===2;
    const train=!!a.journey;
    const idle=train&&!a.playing;
    const roll=idle||!speed?0:train?1:.39;
    const hall=train?.05:a.studio?.16:a.mode==='home'?.33:inside?.17:1;
    const traffic=a.minute>340&&a.minute<1330?1:.34;
    const busy=traffic*hall;
    const rumble=roll*(tunnel?1.39:bridge?1.17:1)*(inside?.78:1);
    const diesel=['diesel','hybrid'].includes(STOCK[a.model]?.power);
    smooth(this.echo.gain,train?tunnel?.49:.045:.44*hall,now,.19);
    this.layer('bed',.072+(v+.5)*.28*rumble+(diesel&&a.model?.048:0),67+v*80,.16);
    this.layer('air',inside?.04+roll*v*.128:.05+v*.083*rumble,tunnel?850:520);
    this.layer('bogie',.165*(v+.33)*rumble,(bridge?590:360)+v*880,.18);
    this.layer('flange',.058*Math.sqrt(v)*roll*(inside?.74:1.6),2060+160*Math.sin(now*1.87));
    this.layer('rain',a.rain&&!tunnel?(inside?.011:.032):0,3100);
    this.layer('street',a.studio?0:.052*hall,266);
    this.layer('hall',.098*busy,630+94*Math.sin(now*1.08));
    this.layer('voice',.088*busy,332+65*Math.cos(now*.92));
    if(roll&&speed>=8&&now>=this.joint){
      // Un bogie pasa sobre una junta. La separación de ejes condiciona
      // el repique y la distancia entre juntas el intervalo del grupo.
      const ms=speed/3.6,next=Math.max(.44,random(27,45)/ms);
      const vol=.105*(inside?.72:1)*(bridge?1.36:1);
      const pan=random(-.34,.34),freq=random(112,162);
      this.knock(freq,vol,.006,pan);this.knock(freq*.91,vol*.82,Math.max(.038,2.5/ms),pan);
      this.joint=now+next;
    }
    const door=(a.doors||0)>.03;
    if(this.door!==null&&this.door!==door&&a.model&&!this.coro){
      this.pulse(1650,.14,.74,.02,.1,true,900,.095);
      this.knock(172,.14,.36);
    }
    this.door=door;
    if(!train&&!a.studio&&now>this.chatter){
      if(this.lastTrain&&a.number!==this.lastTrain&&a.number){
        this.pulse(1170,.037,.46,0,.26);
        this.pulse(1660,.034,.64,.18,.26);
      }
      this.lastTrain=a.number;this.chatter=now+random(28,48);
    }
  }
}
