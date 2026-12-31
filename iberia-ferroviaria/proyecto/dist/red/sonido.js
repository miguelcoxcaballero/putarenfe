import {file} from './geo.js';
import {ib,btn,icon,esc,field,options,row,notice,$,$$,web,setText,blurb} from './ui.js';
import {savePrefs} from './memoria.js';
globalThis.IBERIA_SAMPLE_BASE=file('assets/');
globalThis.TENFE_MUSIC_ROOT=file('assets/musica/');
globalThis.TENFE_COMPLEMENTOS_ROOT=file('complementos/');
const mood=g=>!g.s||g.viewer?'estacion':g.s.minute<372||g.s.minute>=1270?'night':g.s.minute>=1120?'dusk':'day';
let library;
export function preload(g){
  if(!library)library=import(file('music.js')).then(mod=>{
    g.songs=mod.SONGS;g.track=new mod.Soundtrack(()=>mood(g));
    g.track.enabled=g.pref.sound;g.track.volume=g.pref.music;
    g.track.on?.(()=>status(g));
    return g.track;
  }).catch(()=>{library=null;return null});
  return library;
}
const current=g=>g.track?.current?.song;
function status(g){
  const cur=current(g),sound=g.pref.sound;
  for(const el of $$('.sound-trigger'))el.innerHTML=icon(sound?'volume-2':'volume-x',18);
  if(g.modalName==='music'){
    setText($('#song-title'),cur?.title||'Música en pausa');
    for(const n of $$('[data-do=song]'))n.classList.toggle('listening',n.dataset.id===cur?.id);
    const control=$('#audio-toggle');if(control)control.innerHTML=icon(sound?'pause':'play',16);
  }
}
function toggle(g,on){
  if(!g.track)return preload(g).then(t=>{if(!t)throw Error('No se pudo cargar la música.');toggle(g,on)});
  const t=g.track;g.pref.sound=on;t.enabled=on;
  if(on){t.unlock();t.setVolume(g.pref.music)}
  else{t.applyVolume();t.stop()}
  savePrefs(g.pref);status(g);
}
export function refresh(g){
  if(g.track&&g.pref.sound&&g.track.enabled)g.track.setVolume(g.pref.music);
  else return toggle(g,g.pref.sound);
}
export function gesture(g){
  if(!g.pref.sound)return;
  if(g.track&&(!g.track.current||g.track.ctx?.state==='suspended'))g.track.unlock();
  else if(!g.track)preload(g).then(t=>t?.unlock());
}
function screen(g){
  if(!g.track)return preload(g).then(t=>{if(!t)throw Error('No se pudo cargar la música.');screen(g)});
  g.modal('music','Banda sonora',`<div class="stack">
    <div class="listening-controls"><button class="ib" data-do="sound" id="audio-toggle"></button>
      <span class="fill"><small>IBERIA FERROVIARIA</small><b id="song-title"></b></span>
      ${ib('next-song','Siguiente pieza','skip-forward')}</div>
    <div class="two">${field('Volumen',`<input type="range" min="0" max="1" step=".01" value="${g.pref.music}" data-pref="music">`)}
      ${field('Reproducción',`<select data-music-mode>${options([['auto','Según la hora'],['list','En orden'],['repeat','Repetir']],g.track.mode)}</select>`)}</div>
    <div>${g.songs.map((s,i)=>`<button class="song-entry" data-do="song" data-id="${esc(s.id)}"><span>${String(i+1).padStart(2,'0')}</span>
      <b>${esc(s.title)}</b>${icon('play',15)}</button>`).join('')}</div>
    <a class="btn" href="${web('dialogos.html')}">${icon('mic',18)}Auditorio de voces</a></div>`);
  status(g);
}
export function input(g,el,value,finished){
  if(el.dataset.musicMode!==undefined&&finished){g.track?.setMode(value);return true}
}
export const actions={
  'music':screen,
  'sound':g=>toggle(g,!g.pref.sound),
  'next-song':g=>{if(!g.pref.sound)toggle(g,true);else g.track.next()},
  'song':(g,id)=>{
    const song=g.songs.find(s=>s.id===id);if(!song)return;
    const t=g.track;g.pref.sound=true;savePrefs(g.pref);
    t.enabled=true;t.unlock(song);if(t.current?.song!==song)t.play(song);
    status(g);
  }
};
