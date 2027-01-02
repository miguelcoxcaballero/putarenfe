import {SCENARIOS,scenario} from './campanas.js';
import {poster,brandImage} from './material.js';
import {file} from './geo.js';
import {icon,ib,btn,esc,web,VERSION,date,clock,money,initial,tabs,options,field,checked,selected} from './ui.js';

// Fondos: escenas de las estaciones del juego. Las que llevan un 1 al final son vídeos
// trazados con rayos; las demás, imágenes. Se puede entrar en cada estación.
export const SCENES=[
  ['st03216','sorolla','València Joaquín Sorolla',1],
  ['st71801','sants','Barcelona Sants',1],
  ['st03216','sorolla-vestibulo','València Joaquín Sorolla',1],
  ['st79400','franca-vestibulo','Barcelona Estació de França',1],
  ['st60000','atocha','Madrid Puerta de Atocha'],
  ['st04040','delicias','Zaragoza Delicias',1],
  ['st71801','sants-vestibulo','Barcelona Sants',1],
  ['st65000','nord','València Estació del Nord',1],
  ['st13200','abando','Bilbao Abando',1],
  ['st17000','chamartin','Madrid Chamartín',1]
];
const media=(key,ext)=>file('red/media/portada/'+key+'.'+ext);
const sceneImage=key=>media(key,'webp');
const layer=()=>'<div class="capa"><img alt=""><video muted playsinline preload="none" tabindex="-1"></video></div>';
const option=(name,action,note='')=>`<button type="button" class="opening-choice" data-do="${action}"><b>${esc(name)}</b>${note?'<small>'+esc(note)+'</small>':''}</button>`;
let first=Math.floor(Math.random()*SCENES.length),coverTimer=0;
export function titleScreen({owned=null,day='2026-03-16',music=false}={}){
  const [id,key,name]=SCENES[first];
  return `<section class="opening" aria-label="Menú principal">
    <div class="opening-scene" aria-hidden="true">${layer().replace('capa"','capa on"').replace('<img','<img src="'+sceneImage(key)+'" fetchpriority="high"')}${layer()}</div>
    <div class="opening-shade"></div>
    <div class="opening-tools">
      ${ib('sound','Activar o silenciar el sonido',music?'volume-2':'volume-x','','sound-trigger')}
      ${ib('settings','Ajustes','settings-2')}
      ${ib('full','Pantalla completa','maximize','','fullscreen-trigger')}
    </div>
    <div class="opening-main">
      <div class="opening-title">
        <img src="${brandImage(day)}" alt="ten fe">
        <h1><span>Iberia</span> Ferroviaria</h1>
      </div>
      <nav class="opening-nav" aria-label="Jugar">
        <button type="button" class="opening-choice opening-play" data-do="${owned?'resume':'quick'}"><b>${owned?'Continuar':'Jugar'}</b>${owned?'<small>'+esc(initial(date(owned.date))+', '+clock(owned.minute))+'</small>':''}</button>
        ${option('Nueva partida','scenarios')}
        ${option('Cargar partida','saves')}
        ${option('Estaciones en 3D','explore')}
        ${option('Horarios','schedules')}
        ${option('Créditos','credits')}
      </nav>
    </div>
    <div class="opening-place">
      <button type="button" class="opening-enter" data-do="enter-scene" data-id="${id}" title="Entrar en esta estación"><b>${esc(name)}</b><span>Entrar en 3D</span></button>
      <div class="opening-ticks" role="group" aria-label="Fondo">${SCENES.map((x,n)=>`<button type="button" data-scene="${n}" aria-label="${esc(x[2])}"${n===first?' class="on"':''}><i></i></button>`).join('')}</div>
    </div>
  </section>`;
}
// Fondo que cambia solo, menú con flechas y un leve desplazamiento con el ratón.
export function liveCover(){
  const root=document.querySelector('.opening');clearTimeout(coverTimer);
  if(!root)return;
  const scene=root.querySelector('.opening-scene'),place=root.querySelector('.opening-enter'),ticks=[...root.querySelectorAll('[data-scene]')];
  const still=matchMedia('(prefers-reduced-motion:reduce)').matches,ligero=still||navigator.connection?.saveData;
  const calidad=Math.min(innerWidth,innerHeight)*Math.min(devicePixelRatio,2)<900?'-m':'';
  let turn=0,actual=scene.firstElementChild;
  // Al entrar en la partida, el vídeo suelta sus fotogramas: eran casi 90 MB.
  const fuera=new MutationObserver(()=>{
    if(root.isConnected)return;
    fuera.disconnect();clearTimeout(coverTimer);turn++;
    for(const v of root.querySelectorAll('video')){v.ontimeupdate=null;v.pause();v.removeAttribute('src');v.load()}
    for(const i of root.querySelectorAll('img'))i.removeAttribute('src');
  });
  fuera.observe(document.body,{childList:true,subtree:true});
  const later=ms=>{clearTimeout(coverTimer);if(!still)coverTimer=setTimeout(()=>show((first+1)%SCENES.length),ms)};
  // El vídeo empieza oculto sobre su primer fotograma y se destapa cuando ya se mueve.
  const pon=(capa,n)=>{
    const v=capa.lastElementChild,key=SCENES[n][1],mine=turn;
    v.classList.remove('on');capa.classList.toggle('fija',!SCENES[n][3]||ligero);
    if(!SCENES[n][3]||ligero){v.removeAttribute('src');v.load();return later(9000)}
    // Con vídeo manda su propio final; esto solo cuenta si la red no lo deja sonar.
    later(26000);
    v.src=media(key+calidad,'mp4');v.ontimeupdate=()=>{
      if(mine!==turn||capa!==actual)return;
      v.classList.add('on');
      if(v.duration-v.currentTime<1.9){v.ontimeupdate=null;later(0)}
    };
    v.play().catch(()=>{});
  };
  const show=async n=>{
    if(!root.isConnected)return;
    if(document.hidden)return later(3000);
    const mine=++turn,[id,key,name]=SCENES[n],now=actual,other=[...scene.children].find(x=>x!==now),img=other.firstElementChild;
    img.src=sceneImage(key);
    try{await img.decode()}catch{return later(6000)}
    if(mine!==turn||!root.isConnected)return;
    actual=other;first=n;pon(other,n);other.classList.add('on');now.classList.remove('on');
    setTimeout(()=>{if(actual!==now)now.lastElementChild.pause()},1700);
    place.dataset.id=id;place.firstElementChild.textContent=name;
    ticks.forEach((t,i)=>t.classList.toggle('on',i===n));
  };
  ticks.forEach((t,n)=>t.addEventListener('click',()=>show(n)));
  root.addEventListener('keydown',e=>{
    const list=[...root.querySelectorAll('.opening-choice')],i=list.indexOf(document.activeElement);
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();list[(i+(e.key==='ArrowDown'?1:-1)+list.length)%list.length].focus()}
  });
  if(!still)root.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse')return;
    scene.style.transform=`translate(${(.5-e.clientX/innerWidth)*18}px,${(.5-e.clientY/innerHeight)*10}px)`;
  },{passive:true});
  pon(actual,first);
}
export function scenarioPicker({id='today',difficulty='standard',startYear=2027,company='ten fe',teach=true}={}){
  const scene=scenario(id),day=scene.unlimited?startYear+'-01-01':scene.date;
  return `<div class="launch">
    <div class="launch-choices">
      <h3>Escenarios</h3>
      ${SCENARIOS.map(s=>`<button type="button" data-do="scenario" data-id="${s.id}" class="launch-item ${s.id===id?'active':''}" aria-pressed="${s.id===id}">
        <em>${s.unlimited?icon('infinity',22):s.date.slice(0,4)}</em>
        <span><b>${esc(s.name)}</b><small>${esc(s.route)}</small></span>${icon(s.id===id?'check':'chevron-right',17)}</button>`).join('')}
    </div>
    <div class="launch-view">
      <div class="launch-photo"><img src="${poster(day,scene.image)}" alt=""><div><small>${esc(date(day,'long'))}, ${clock(scene.minute)}</small><h3>${esc(scene.name)}</h3></div></div>
      <div class="launch-body"><p>${esc(scene.blurb)}</p>
      <div class="launch-tags">
        <span>${icon('train-front',15)}${scene.lines} servicios</span>
        <span>${icon('wallet',15)}${scene.unlimited?'Crédito libre':money(scene.funds*(difficulty==='easy'?1.5:difficulty==='hard'?.63:1),0)}</span>
        ${scene.forecast?'<span>Previsión simulada</span>':''}
      </div>
      <div class="launch-fields">
        ${field('Nombre de la partida',`<input type="text" name="company" data-start="company" maxlength="38" value="${esc(company)}" autocomplete="off">`)}
        ${scene.unlimited?field('Año inicial',`<select data-start="startYear">${options(Array.from({length:10},(_,i)=>[i+2022,i+2022]),startYear)}</select>`):
          field('Economía',`<select data-start="difficulty">${options([['easy','A tu ritmo'],['standard','Normal'],['hard','Exigente']],difficulty)}</select>`)}
      </div>
      <label class="launch-help"><input type="checkbox" class="switch" data-start="teach"${checked(teach)}>Consejos de inicio</label>
      ${btn('launch','Comenzar partida','play','','primary wide tall')}</div>
    </div>
  </div>`;
}
