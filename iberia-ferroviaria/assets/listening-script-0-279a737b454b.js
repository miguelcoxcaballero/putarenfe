
'use strict';
const data=JSON.parse(document.getElementById('dialogue-data').textContent);
const $=id=>document.getElementById(id), player=$('player');
let selected=null, playToken=0, filtered=[], ready=[], explicitlyStopped=false;
const normalize=value=>String(value).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const duration=seconds=>Math.floor(seconds/60)+':'+String(Math.round(seconds%60)).padStart(2,'0');
const esc=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const presented=row=>row.opener?'<span class="dialogue-opener">'+esc(row.opener)+'</span> <span class="dialogue-main">'+esc(row.main)+'</span>':esc(row.text);
for(const person of data.characters)$('person').add(new Option(person.name,person.id));
for(const [id,label]of Object.entries(data.emotions))$('emotion').add(new Option(label,id));
function status(text){$('play-status').textContent=text;}
function controls(){
 const index=ready.findIndex(row=>row.id===selected?.id);
 $('previous').disabled=!selected||index<=0;
 $('next').disabled=!ready.length||index>=ready.length-1;
 $('repeat').disabled=!selected?.available;
 $('stop').disabled=!selected?.available;
 $('download').hidden=!selected?.available;
 if(selected?.available){$('download').href=takeURL(selected.id);$('download').download=selected.name.replace(/\s+/g,'-')+'-'+selected.id+(raw.checked?'-origen':'')+'.mp3';}
}
function filter(){
 const query=normalize($('search').value),person=$('person').value,mood=$('emotion').value,all=$('show-pending').checked;
 filtered=data.rows.filter(row=>(all||row.available)&&(!person||row.person===person)&&(!mood||row.mood===mood)&&(!query||normalize(row.name+' '+row.title+' '+row.text).includes(query)));
 ready=filtered.filter(row=>row.available);
 $('match-count').textContent=filtered.length+' diálogos'+(all?' · '+ready.length+' grabados':' disponibles');
 $('empty').hidden=filtered.length>0;
 $('list').innerHTML=filtered.map(row=>'<li class="take '+(row.available?'':'pending')+(selected?.id===row.id?' selected':'')+'" data-id="'+row.id+'"><div class="take-meta"><span>'+esc(row.name)+'</span><span>'+esc(row.emotion)+'</span></div><h2>'+esc(row.title)+'</h2><p class="take-kind">'+esc(row.kind)+'</p><p class="take-text">'+presented(row)+'</p><div class="take-footer"><span>'+(row.available?duration(row.duration):'En producción')+'</span><button type="button" data-play="'+row.id+'" '+(row.available?'':'disabled')+' aria-label="Escuchar el diálogo completo de '+esc(row.name)+'">'+(row.available?'Escuchar':'Pendiente')+'</button></div></li>').join('');
 controls();
}
// Se integra en el reproductor de web-source al publicar ambas versiones.
// La columna 0 es la fuente y la 1 la interpretación dirigida, en centésimas.
const raw=$('raw-take'),phrase=$('phrase'),listenFrom=$('from-phrase');
const takeURL=id=>(raw.checked?data.originalAudio:data.audio)[id];
const column=()=>raw.checked?0:1;
let pendingCue=null,localAudio=null,loading=null;
function clearCue(){
 if(localAudio)URL.revokeObjectURL(localAudio);
 localAudio=loading=pendingCue=null;
}
// Algunos servidores locales entregan el MP3 entero y no admiten rangos.
// Chromium informa en ese caso de una ventana de búsqueda [0,0]. Abrimos
// en memoria solo la toma elegida y liberamos la copia al cambiar de voz.
async function seekFromFile(index){
 pendingCue=index;
 if(loading)return;
 const request=loading={play:!player.paused,token:playToken};
 player.pause();
 try{
  const response=await fetch(takeURL(selected.id));
  if(!response.ok)throw Error('HTTP '+response.status);
  const bytes=await response.blob();
  if(loading!==request||request.token!==playToken)return;
  localAudio=URL.createObjectURL(bytes);
  loading=null;
  player.src=localAudio;
  if(request.play)playCurrent();
 }catch{
  if(loading!==request)return;
  loading=pendingCue=null;
  status('No se pudo saltar a la frase. Puedes escuchar la toma desde el principio.');
 }
}
raw.checked=false;
function cueAt(col=column()){
 if(pendingCue!==null)return pendingCue;
 const t=Math.round(player.currentTime*100);
 const i=selected?.cues?.findIndex(pair=>pair[col]>t)??0;
 return Math.max(0,i===-1?selected.cues.length-1:i-1);
}
function setFragmentLink(index){
 if(!selected)return;
 const fragment='toma='+encodeURIComponent(selected.id)+'&frase='+(index+1);
 if(location.hash!=='#'+fragment)try{history.replaceState(null,'','#'+fragment)}catch{}
}
function choosePhrase(index,share=true){
 phrase.selectedIndex=index;
 if(share)setFragmentLink(index);
}
function seekCue(index){
 const mark=selected?.cues?.[index];
 if(!mark)return;
 choosePhrase(index);
 // Antes de loadedmetadata, currentTime fija la posición inicial en
 // navegadores compatibles. Al recibir los metadatos la confirmamos.
 const time=mark[column()]/100;
 if(time>.12&&player.readyState>=1&&!localAudio&&(!player.seekable.length||player.seekable.end(0)<time)){
  seekFromFile(index);return;
 }
 pendingCue=player.readyState<1?index:null;
 try{player.currentTime=time}catch{}
}
player.addEventListener('loadedmetadata',()=>{
 if(pendingCue===null)return;
 const i=pendingCue;pendingCue=null;
 seekCue(i);
});
function preparePhrases(row,index){
 pendingCue=null;
 const marks=row.cues||[];
 $('phrase-nav').hidden=marks.length<2;
 phrase.replaceChildren(...marks.map((_,i)=>new Option('Frase '+(i+1)+' de '+marks.length,String(i))));
 if(index>=0&&index<marks.length)seekCue(index);
 else choosePhrase(0);
}
function playCurrent(){
 if(loading){loading.play=true;return}
 const token=playToken;
 player.play().catch(()=>{if(token===playToken)status('Pulsa ▶ para escuchar la frase elegida.')});
}
phrase.addEventListener('change',()=>seekCue(phrase.selectedIndex));
listenFrom.addEventListener('click',()=>{
 if(!selected)return;
 explicitlyStopped=false;
 seekCue(phrase.selectedIndex);playCurrent();
});
player.addEventListener('timeupdate',()=>{
 if(!selected?.cues||pendingCue!==null||player.seeking)return;
 const i=cueAt();
 if(i!==phrase.selectedIndex)choosePhrase(i);
});
raw.addEventListener('change',()=>{
 if(!selected)return;
 const resume=!player.paused;
 const atStart=player.currentTime<.02&&pendingCue===null;
 const i=cueAt(1-column());
 ++playToken;
 player.pause();
 clearCue();
 player.src=takeURL(selected.id);
 if(!atStart)seekCue(i);
 controls();
 if(resume)playCurrent();
 else status(raw.checked?'Toma original. Pulsa reproducir para comparar.':'Toma con dirección vocal. Pulsa reproducir para escucharla.');
});
function readFragment(){
 const args=new URLSearchParams(location.hash.slice(1)),id=args.get('toma');
 if(!id)return;
 const n=Number(args.get('frase'));
 select(id,false,Number.isInteger(n)&&n>0?n-1:-1);
}
$('stop').addEventListener('click',()=>{loading=pendingCue=null});
window.addEventListener('hashchange',readFragment);

function select(id,autoplay=true,index=-1){
 const row=data.rows.find(row=>row.id===id);if(!row?.available)return;
 const token=++playToken;player.pause();selected=row;explicitlyStopped=false;
 clearCue();player.src=takeURL(id);player.defaultPlaybackRate=1;player.playbackRate=1;
 $('current-person').textContent=row.name+' · '+row.emotion;
 $('current-title').textContent=row.title;$('current-text').innerHTML=presented(row);
 $('current-empty').hidden=true;$('current').hidden=false;status('Preparando el diálogo completo…');
 filter();
 preparePhrases(row,index);
 if(!autoplay){status('Pulsa ▶ para escuchar esta toma.');return}
 player.play().catch(error=>{if(token!==playToken)return;status(error.name==='NotAllowedError'?'Pulsa ▶ en el reproductor para escucharlo.':'No se ha podido reproducir esta toma. Puedes repetir o elegir otra.');});
}
function next(){const index=ready.findIndex(row=>row.id===selected?.id),row=ready[index+1];if(row)select(row.id);}
$('list').addEventListener('click',event=>{const button=event.target.closest('[data-play]');if(button&&!button.disabled)select(button.dataset.play);});
$('previous').addEventListener('click',()=>{const index=ready.findIndex(row=>row.id===selected?.id);if(index>0)select(ready[index-1].id);});
$('next').addEventListener('click',next);$('repeat').addEventListener('click',()=>{if(selected)select(selected.id);});
$('stop').addEventListener('click',()=>{
 ++playToken;explicitlyStopped=true;$('continuous').checked=false;player.pause();
 try{player.currentTime=0;}catch{}
 status('Detenido. Puedes repetir este diálogo o elegir otro.');controls();
});
for(const id of ['person','emotion','show-pending'])$(id).addEventListener('change',filter);
$('search').addEventListener('input',filter);
player.addEventListener('playing',()=>{if(player.paused)return;explicitlyStopped=false;status('Escuchando · '+selected.name);});
player.addEventListener('pause',()=>{if(selected&&!player.ended&&!explicitlyStopped)status('En pausa. Puedes continuar desde el reproductor.');});
player.addEventListener('ended',()=>{if(explicitlyStopped||!player.ended)return;if($('continuous').checked&&ready.findIndex(row=>row.id===selected?.id)<ready.length-1)next();else status('Diálogo terminado. Puedes repetir o pasar al siguiente.');});
player.addEventListener('error',()=>status('No se ha podido abrir esta toma. Prueba a repetir o elige otra.'));
filter();

readFragment();
