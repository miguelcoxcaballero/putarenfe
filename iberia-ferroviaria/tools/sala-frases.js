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
