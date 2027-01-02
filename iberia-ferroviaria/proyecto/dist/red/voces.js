import {CAST,VOICES} from './reparto.js';
import {web,icon,esc,notice,$$} from './ui.js';
import {file,clamp} from './geo.js';
import {savePrefs} from './memoria.js';

export const actors=CAST;
export const voices=new Map(VOICES.map(q=>[q.id,q]));
const people=new Map(CAST.map(p=>[p.id,p]));
export const titleOf={president:'Presidencia',minister:'Ministerio',successor:'Ministerio',adif:'Infraestructuras',workshop:'Talleres',treasury:'Hacienda',riders:'Viajeros',mayor:'Alcaldía',rival:'Competencia'};
// El relevo en el ministerio llega el 21 de noviembre de 2023.
const jobTitle=(id,day)=>id==='minister'&&day>='2023-11-21'?'Exministra':id==='successor'&&day<'2023-11-21'?'Futuro ministro':titleOf[id];
export const historicVoices={'public-burgos-av':'1m5l3ed','public-murcia-av':'8zz5t7','public-pajares':'gdt4b2','public-ext-power':'sr9j8l'};
export const portrait=q=>file('fototeca/portraits/'+q.person+'/'+q.mood+'.webp');
const dialogues=VOICES.filter(q=>q.kind==='Situación');
export const subjects=[...new Set(dialogues.map(q=>q.title))];
export const situation=(who,subject,mood)=>dialogues.find(q=>q.person===who&&q.title===subjects[subject]&&q.mood===mood);
const playing=(g,id)=>g.speaker?.id===id&&g.speaker.playing;
const buttonText=(active,duration)=>active?'Pausar':'Escuchar, '+Math.ceil(duration)+' s';
const picture=(q,alt='')=>`<img loading="lazy" decoding="async" alt="${esc(alt)}" src="${esc(portrait(q))}">`;
/** Repetir y silenciar. El texto sigue corriendo aunque la voz esté en silencio. */
export const mandosVoz=(g,id)=>`<span class="voz-mandos"><button type="button" data-do="voz-repite" data-id="${esc(id)}" aria-label="Repetir" title="Repetir">${icon('rotate-ccw',18)}</button><button type="button" data-do="voz-muda" aria-pressed="${!!g.pref?.vozMuda}" aria-label="Silenciar la voz" title="Silenciar la voz">${icon(g.pref?.vozMuda?'volume-x':'volume-2',18)}</button></span>`;
export function interview(g,key,compact=false){
  const q=voices.get(key);if(!q)return '';
  const person=people.get(q.person),active=playing(g,key);
  const a=active?'pause':'play';
  return `<article class="actor-note${compact?' short-note':''}">
    <header>${picture(q)}<div><b>${esc(person.name)}</b><small>${esc(jobTitle(q.person,g.s?.date||''))}</small></div>
      <button type="button" class="listen" data-do="voice" data-id="${esc(q.id)}" aria-pressed="${!!active}">
        <i>${icon(a,14)}</i><span>${buttonText(active,q.duration)}</span>
        <em style="width:${g.speaker?.id===q.id?g.speaker.progress*100:0}%"></em>
      </button>${mandosVoz(g,q.id)}</header>
    <p data-voz="${esc(q.id)}">${esc(q.text)}</p>
  </article>`;
}
export class Speaker{
  constructor(g){
    this.g=g;
    this.media=new Audio();
    this.media.preload='none';
    this.media.addEventListener('ended',()=>this.stop());
    this.media.addEventListener('timeupdate',()=>this.showProgress());
    this.media.addEventListener('error',()=>{
      if(!this.id||!this.media.getAttribute('src'))return;
      notice('La grabación no está disponible. Puedes leer el texto completo.','warn');
      this.stop();
    });
    this.mix();
  }
  get progress(){
    const total=this.media.duration||voices.get(this.id)?.duration||1;
    return clamp(this.media.currentTime/total,0,1);
  }
  buttons(){return $$('[data-do="voice"]')}
  repite(key=this.id){
    if(!key)return;
    if(this.id===key&&this.media.getAttribute('src'))this.media.currentTime=0;
    if(!(this.id===key&&this.playing))return this.speak(key);
    this.showProgress();
  }
  calla(on){
    this.g.pref.vozMuda=!!on;savePrefs(this.g.pref);this.media.muted=!!on;
    this.g.track?.attenuate(this.playing&&!on?.22:undefined);this.update();
  }
  update(){
    for(const n of $$('[data-do="voz-muda"]')){
      const on=!!this.g.pref.vozMuda;n.setAttribute('aria-pressed',String(on));n.innerHTML=icon(on?'volume-x':'volume-2',18);
    }
    for(const n of this.buttons()){
      const q=voices.get(n.dataset.id);if(!q)continue;
      const active=playing(this.g,q.id);
      n.setAttribute('aria-pressed',String(!!active));
      n.querySelector('i').innerHTML=icon(active?'pause':'play',14);
      n.querySelector('span').textContent=buttonText(active,q.duration);
    }
    this.showProgress();
  }
  showProgress(){
    for(const n of this.buttons()){
      n.querySelector('em').style.width=(n.dataset.id===this.id?this.progress*100:0)+'%';
    }
  }
  mix(){
    this.media.volume=clamp(Number(this.g.pref.speech)||0,0,1);this.media.muted=!!this.g.pref.vozMuda;
    if(this.playing&&(!this.g.pref.sound||this.media.volume===0))this.stop();
  }
  stop(reset=true){
    this.epoch=(this.epoch||0)+1;
    this.playing=false;this.media.pause();
    if(reset){this.id=null;this.media.removeAttribute('src');this.media.load()}
    this.g.track?.attenuate();this.update();
  }
  async speak(key,auto=false){
    const q=voices.get(key),g=this.g;
    if(!q||document.hidden)return;
    if(auto&&(!g.pref.sound||!g.pref.speech||!g.pref.autoSpeech||this.playing))return;
    if(this.id===key&&this.playing){this.stop(false);return}
    if(!g.pref.sound||!g.pref.speech){
      g.pref.sound=true;g.pref.speech||=.82;savePrefs(g.pref);
      g.audioEnable?.();
    }
    if(this.id!==key){
      this.stop();this.id=key;
      this.media.src=web(q.url);
    }
    this.mix();this.playing=true;
    const token=++this.epoch;
    if(!g.pref.vozMuda)g.track?.attenuate(.22);
    this.update();
    try{await this.media.play()}
    catch(e){
      if(this.epoch!==token)return;
      this.stop();
      if(!auto)notice('Toca Escuchar para volver a intentar la reproducción.','warn');
    }
  }
}
