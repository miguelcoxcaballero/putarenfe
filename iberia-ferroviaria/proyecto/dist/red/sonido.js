import {Ambiente} from './ambiente.js';
import {GRANDES} from './ventanas.js';
import {Speaker,historicVoices} from './voces.js';
import {file} from './geo.js';
import {ib,icon,esc,field,options,notice,$,$$,web,setText} from './ui.js';
import {savePrefs} from './memoria.js';
import {Album,SONGS} from './album.js';
globalThis.IBERIA_SAMPLE_BASE=file('assets/');
globalThis.TENFE_MUSIC_ROOT=file('assets/musica/');
globalThis.TENFE_COMPLEMENTOS_ROOT=file('complementos/');
const mood=g=>!g.s||g.viewer?'estacion':g.s.minute<372||g.s.minute>=1270?'night':g.s.minute>=1120?'dusk':'day';
const stamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const current=g=>g.track?.current?.song||SONGS[0];
export function preload(g){
  if(g.track)return g.track;
  const t=g.track=new Album(()=>mood(g),()=>status(g),()=>position(g),message=>notice(message,'warn'));
  t.enabled=g.pref.sound;t.volume=g.pref.music;t.mode=g.pref.musicMode||'auto';
  setInterval(()=>place(g),180);
  return t;
}
// La primera pieza se pide antes que nada y suena en cuanto el navegador lo permite: al abrir la
// página si ya confía en ella, o con el primer toque o tecla en cualquier parte, sin buscar un botón.
export function arranque(g){
  const t=preload(g),gestos=['pointerdown','pointerup','touchend','click','keydown'];
  if(!t.enabled)t.prepara();else t.unlock();
  // Los botones de portada funcionan antes de que exista la simulación.
  // El mismo contexto y los mismos bancos se reutilizan al abrir la partida.
  mixAll(g);
  const suena=()=>t.current&&!t.current.media.paused&&t.ctx?.state!=='suspended';
  const toca=()=>{
    if(g.pref.sound&&!t.paused){if(!suena())t.unlock()}
    if(suena()||!g.pref.sound||t.paused)for(const n of gestos)removeEventListener(n,toca,true);
  };
  for(const n of gestos)addEventListener(n,toca,{capture:true,passive:true});
}
// Dónde está el jugador: cada sitio tiene su arreglo de la misma pieza.
function place(g){
  const t=g.track,now=performance.now();
  const where=g.modalName==='music'||!g.ready?'abierta':g.viewer?(document.documentElement.classList.contains('construyendo')?'menu':g.viewer.train?'tren':'estacion')
    :g.modalName||GRANDES.has(g.page?.kind)?'menu':'mapa';
  // Al pasar de un menú a otro no debe asomar la orquesta entera.
  if(where==='menu')g.menuAt=now;
  if(g.modalName==='loading'||where==='mapa'&&now-(g.menuAt||-1e4)<420)return;
  t.entorno(where);t.cede(g.audio?.announcing?.()?.34:1);
}
function position(g){
  if(g.modalName!=='music')return;
  const t=g.track.position,slider=$('#audio-seek');
  if(slider&&!slider.matches(':active'))slider.value=t;
  setText($('#audio-time'),stamp(t));
  const section=current(g).sections.findLast(([s])=>s<=t)||current(g).sections[0];
  setText($('#audio-section'),section?.[1]||'');
  for(const n of $$('.cue'))n.classList.toggle('here',Number(n.dataset.id)===section?.[0]);
}
function status(g){
  const cur=current(g),sound=g.pref.sound;
  for(const el of $$('.sound-trigger'))el.innerHTML=icon(sound?'volume-2':'volume-x',18);
  if(g.modalName!=='music')return;
  const playing=sound&&!g.track.paused&&!g.track.blocked&&!!g.track.current;
  for(const n of $$('[data-do=song]')){
    const selected=n.dataset.id===cur.id;
    n.classList.toggle('listening',selected);
    n.setAttribute('aria-pressed',String(selected&&playing));
    $('.song-symbol',n).innerHTML=icon(selected&&playing?'audio-lines':'play',15);
  }
  const deck=$('#audio-player');
  if(!deck)return;
  if(deck.dataset.id!==cur.id){
    deck.dataset.id=cur.id;
    setText($('#song-title'),cur.title);setText($('#song-copy'),cur.description);
    setText($('#audio-end'),stamp(cur.duration));$('#audio-seek').max=cur.duration;
    $('#audio-cues').innerHTML=cur.sections.map(([t,name],i)=>{
      const w=((cur.sections[i+1]?.[0]??cur.duration)-t)/cur.duration*100;
      return `<button type="button" class="cue" data-do="song-cue" data-id="${t}" style="width:${w}%" aria-label="${esc(name)}, ${stamp(t)}" title="${esc(name)}, ${stamp(t)}"></button>`;
    }).join('');
    setText($('#song-meter'),cur.bpm+' ppm, '+cur.meter+'/4');
  }
  const control=$('#audio-toggle');
  control.innerHTML=icon(playing?'pause':'play',18);
  control.title=playing?'Pausar música':'Reproducir música';
  control.setAttribute('aria-label',control.title);
  position(g);
}
function mixAll(g){
  const t=preload(g);
  if(g.pref.sound&&g.pref.effects&&!g.audio){
    const context=t.createContext();
    if(context)g.audio=new Ambiente(g,context);
  }
  g.audio?.mix(g.pref);g.speaker?.mix();
}
export function init(g){
  g.audioEnable=()=>refresh(g);
  mixAll(g);
}
export function dispose(g){
  g.speaker?.stop();g.audio?.stop();
}
export function leavePanel(g,last,next){
  if(g.speaker?.id&&last!==next)g.speaker.stop();
}
export function readVoice(g,key,auto=false){
  if(!key)return;
  g.speaker??=new Speaker(g);
  return g.speaker.speak(key,auto);
}
export function events(g,events){
  if(!g.pref.sound)return;
  const opened=events.find(e=>e.key==='public'&&historicVoices['public-'+e.record.id]);
  if(opened&&g.speed<5)readVoice(g,historicVoices['public-'+opened.record.id],true);
  if(events.some(e=>e.key==='scenario'))g.audio?.gesture('scenario-success');
}
function enable(g){
  const t=preload(g);t.enabled=true;
  if(!g.pref.sound){g.pref.sound=true;savePrefs(g.pref)}
  return t;
}
function toggle(g,on){
  if(on){const t=enable(g);t.paused=false;t.unlock()}
  else{const t=preload(g);t.enabled=g.pref.sound=false;t.silence()}
  savePrefs(g.pref);refresh(g);
}
export function refresh(g){
  const t=preload(g);
  if(t.enabled!==g.pref.sound)return toggle(g,g.pref.sound);
  t.setVolume(g.pref.music);mixAll(g);status(g);
}
export function gesture(g,key,id=''){
  if(!g.pref.sound)return;
  const t=preload(g);
  if(!t.paused&&(!t.current||t.blocked||t.ctx?.state==='suspended'))t.unlock();
  else if(t.paused&&t.ctx?.state==='suspended')t.createContext();
  g.audio?.gesture(key,false,id);
  if(g.speaker?.playing&&['close-modal','section','read','menu','title','music','trip-view','visit'].includes(key))g.speaker.stop();
}
export function visibility(g){
  if(document.hidden&&g.speaker?.playing)g.speaker.stop(false);
  g.track?.suspend(document.hidden);
}
export function premiere(g){
  const t=preload(g);
  if(t.live&&t.mode==='auto')t.unlock(SONGS.find(s=>s.id==='relevo'));
}
function screen(g){
  const t=preload(g);
  const premieres=SONGS.filter(s=>s.premiere).length;
  const total=SONGS.reduce((n,s)=>n+s.duration,0);
  g.modal('music','Banda sonora',`<div class="stack album">
    <div class="album-deck" id="audio-player">
      <div class="listening-controls">
        ${ib('prev-song','Pieza anterior','skip-back')}
        <button type="button" class="ib" data-do="audio-play" id="audio-toggle"></button>
        ${ib('next-song','Siguiente pieza','skip-forward')}
        <span class="fill"><small>BANDA Y ORQUESTA</small><b id="song-title" aria-live="polite"></b></span>
      </div>
      <p id="song-copy"></p>
      <div class="album-progress"><time id="audio-time"></time><input type="range" id="audio-seek" step=".1" min="0" aria-label="Posición en la pieza"><time id="audio-end"></time></div>
      <div id="audio-cues" aria-label="Secciones"></div>
      <div class="album-bar"><span id="audio-section"></span><span id="song-meter"></span></div>
    </div>
    <div class="two">${field('Volumen',`<input type="range" min="0" max="1" step=".01" value="${g.pref.music}" data-pref="music">`)}
      ${field('Reproducción',`<select data-music-mode>${options([['auto','Según la hora'],['list','En orden'],['repeat','Repetir pieza']],t.mode)}</select>`)}</div>
    <div><p class="album-count">${SONGS.length} piezas, ${premieres} estrenos, ${Math.floor(total/60)} min ${Math.floor(total%60)} s</p>
      ${SONGS.map((s,i)=>`<button class="song-entry" data-do="song" data-id="${esc(s.id)}"><span>${String(i+1).padStart(2,'0')}</span>
      <b>${esc(s.title)}</b>${s.premiere?'<small>Estreno</small>':''}<time>${stamp(s.duration)}</time><span class="song-symbol"></span></button>`).join('')}</div>
    <a class="btn" href="${web('dialogos.html')}">${icon('mic',18)}Auditorio de voces</a></div>`);
  status(g);
}
export function input(g,el,value,finished){
  if(el.dataset.musicMode!==undefined&&finished){
    g.track.setMode(value);g.pref.musicMode=value;savePrefs(g.pref);return true;
  }
  if(el.id==='audio-seek'){
    if(finished){if(!g.track.current)enable(g).unlock(current(g));g.track.seek(value)}
    else setText($('#audio-time'),stamp(value));
    return true;
  }
}
export function tick(g){if(g.speaker?.playing)g.speaker.showProgress()}
function select(g,song){
  const t=enable(g);
  t.unlock(song);refresh(g);
}
export const actions={
  'voice':(g,id)=>readVoice(g,id),
  'music':g=>{g.speaker?.stop();screen(g)},
  'sound':g=>toggle(g,!g.pref.sound),
  'audio-play':g=>{
    const t=enable(g);
    if(t.current&&!t.paused&&!t.blocked&&!t.current.media.paused){t.paused=true;t.silence()}
    else {t.paused=false;t.unlock(!t.current?current(g):null)}
    refresh(g);
  },
  'prev-song':g=>{const t=enable(g);t.back();if(t.paused){t.paused=false;t.unlock()}refresh(g)},
  'next-song':g=>{enable(g).next();refresh(g)},
  'song-cue':(g,id)=>{const t=enable(g);t.paused=false;t.unlock(!t.current?current(g):null);t.seek(Number(id));refresh(g)},
  'song':(g,id)=>{
    const song=SONGS.find(s=>s.id===id);if(!song)return;
    if(g.track?.current?.song===song)return actions['audio-play'](g);
    select(g,song);
  }
};
