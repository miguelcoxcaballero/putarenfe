import {SCENARIOS,scenario} from './campanas.js';
import {poster,MARCA} from './material.js';
import {file} from './geo.js';
import {ib,esc,date,clock,money,checked} from './ui.js';
import {pista,obj} from './piezas.js';

// Fondos: escenas de las estaciones del juego. Las que llevan un 1 al final son vídeos
// trazados con rayos; las demás, imágenes. Se puede entrar en cada estación.
export const SCENES=[
  ['st03216','sorolla','València Joaquín Sorolla',1],
  ['st71801','sants','Barcelona Sants',1],
  ['st03216','sorolla-vestibulo','València Joaquín Sorolla',1],
  ['st79400','franca-vestibulo','Barcelona Estació de França',1],
  ['st60000','atocha-fachada','Madrid Puerta de Atocha',1],
  ['st04040','delicias','Zaragoza Delicias',1],
  ['st71801','sants-vestibulo','Barcelona Sants',1],
  ['st65000','nord','València Estació del Nord',1],
  ['st13200','abando','Bilbao Abando',1],
  ['st17000','chamartin','Madrid Chamartín',1]
];
const media=(key,ext)=>file('red/media/portada/'+key+'.'+ext);
const sceneImage=key=>media(key,'webp');
const layer=()=>'<div class="capa"><img alt=""><video muted playsinline preload="none" tabindex="-1"></video></div>';
let first=Math.floor(Math.random()*SCENES.length),coverTimer=0;
// La foto que representa cada escenario: la misma en la partida nueva y en las guardadas.
const FOTOS={today:['anden'],history:['','estaciones/10600'],pajares:['sierra'],brand:['','portada/sants-vestibulo'],basque:['','portada/abando'],empty:['','portada/chamartin'],free:['','relieve-base']};
export const fotoPartida=(id,day='')=>{const [lamina,otra]=FOTOS[id]||FOTOS.today;return lamina?poster(day||scenario(id).date,lamina):file('red/media/'+otra+'.webp')};
export function titleScreen({owned=null,music=false}={}){
  const [id,key,name]=SCENES[first];
  const opcion=(texto,accion,o)=>`<button type="button" class="opening-choice" data-do="${accion}">${obj(o,28)}<span>${texto}</span></button>`;
  return `<section class="opening" aria-label="Menú principal">
    <div class="opening-scene" aria-hidden="true">${layer().replace('capa"','capa on"').replace('<img','<img src="'+sceneImage(key)+'" fetchpriority="high"')}${layer()}</div>
    <div class="opening-panel">
      <div class="opening-title"><img src="${MARCA}" alt="ten fe"><h1>Iberia <br>Ferroviaria</h1></div>
      <nav class="opening-nav" aria-label="Jugar">
        <button type="button" class="opening-choice opening-play" data-do="${owned?'resume':'quick'}">${owned?`<img src="${fotoPartida(owned.scenario,owned.date)}" alt="">`:obj('seguir',32)}<b>${owned?'Continuar':'Jugar'}</b>${owned?`<small>${esc(date(owned.date))}<br>${clock(owned.minute)}</small>`:''}</button>
        ${opcion('Nueva partida','scenarios','bandera')}${opcion('Partidas guardadas','saves','archivador')}${opcion('Estaciones','explore','estacion')}${opcion('Horarios','schedules','panel')}${opcion('Créditos','credits','libro')}
      </nav>
    </div>
    <div class="opening-tools">
      ${ib('sound','Activar o silenciar el sonido',music?'volume-2':'volume-x','','sound-trigger')}
      ${ib('settings','Ajustes','settings-2')}
      ${ib('full','Pantalla completa','maximize','','fullscreen-trigger')}
    </div>
    <div class="opening-place">
      <button type="button" class="opening-enter" data-do="enter-scene" data-id="${id}" title="Entrar en esta estación en 3D" aria-label="Entrar en esta estación en 3D"><b>${esc(name)}</b><span>3D</span></button>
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
    place.dataset.id=id;place.querySelector('b').textContent=name;
    ticks.forEach((t,i)=>t.classList.toggle('on',i===n));
  };
  ticks.forEach((t,n)=>t.addEventListener('click',()=>show(n)));
  root.addEventListener('keydown',e=>{
    const list=[...root.querySelectorAll('.opening-choice')],i=list.indexOf(document.activeElement);
    const paso={ArrowDown:1,ArrowRight:1,ArrowUp:-1,ArrowLeft:-1}[e.key];
    if(paso){e.preventDefault();list[i<0?0:(i+paso+list.length)%list.length].focus()}
  });
  if(!still)root.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse')return;
    scene.style.transform=`translate(${(.5-e.clientX/innerWidth)*18}px,${(.5-e.clientY/innerHeight)*10}px)`;
  },{passive:true});
  pon(actual,first);
}
// Nueva partida: siete fotos a toda altura. La elegida se abre y enseña fecha, caja y líneas.
const nivel=n=>`<svg viewBox="0 0 20 16" aria-hidden="true">${[0,1,2].map(i=>`<path d="M${i*7+1} ${11-i*5}h5V16h-5z"${i<n?'':' opacity=".3"'}/>`).join('')}</svg>`;
const segmento=(grupo,lista,valor,nombre)=>`<div class="cab-segmento" role="radiogroup" aria-label="${nombre}">${lista.map(([v,t])=>`<label><input type="radio" name="${grupo}" data-start="${grupo}" value="${v}"${checked(String(v)===String(valor))}><span>${t}</span></label>`).join('')}</div>`;
export function scenarioPicker({id='today',difficulty='standard',startYear=2027,company='ten fe',teach=true}={}){
  const elegido=scenario(id),caja=elegido.funds*(difficulty==='easy'?1.5:difficulty==='hard'?.63:1);
  const ficha=s=>{
    const dia=s.unlimited?startYear+'-01-01':s.date;
    return `<div class="cab-epoca on"><img src="${fotoPartida(s.id,dia)}" alt=""><div class="cab-epoca-pie"><h3>${esc(s.name)}</h3><p>${esc(date(dia,'long'))}, ${clock(s.minute)}</p>
      <dl><div>${obj('moneda',26)}<dt>Caja</dt><dd>${s.unlimited?'Sin límite':esc(money(caja))}</dd></div><div>${obj('desvio',26)}<dt>Líneas</dt><dd>${s.lines}</dd></div><div class="cab-epoca-lugar">${obj('estacion',26)}<dt>Salida</dt><dd>${esc(s.place)}</dd></div></dl>${pista((s.forecast?'Previsión simulada. ':'')+s.blurb,'dcha')}</div></div>`};
  return `<div class="cab-nueva"><div class="cab-epocas" role="group" aria-label="Escenarios">${[...SCENARIOS].sort((a,b)=>!!a.unlimited-!!b.unlimited||a.date.localeCompare(b.date)).map(s=>s.id===id?ficha(s):`<button type="button" class="cab-epoca" data-do="scenario" data-id="${s.id}" title="${esc(s.name)}" aria-label="${esc(s.name)}, ${s.unlimited?'año a elegir':s.date.slice(0,4)}"><img src="${fotoPartida(s.id,s.date)}" alt=""><b>${s.unlimited?'Libre':esc(date(s.date,'medium').split(' ').slice(1).join(' '))}</b></button>`).join('')}</div>
    <div class="cab-nueva-pie">
      <label class="cab-campo"><span>Compañía</span><input type="text" name="company" data-start="company" maxlength="38" value="${esc(company)}" autocomplete="off" spellcheck="false"></label>
      ${elegido.unlimited?`<label class="cab-campo cab-anio"><span>Año</span><select data-start="startYear">${Array.from({length:10},(_,i)=>`<option${2022+i===+startYear?' selected':''}>${2022+i}</option>`).join('')}</select></label>`:segmento('difficulty',[['easy',nivel(1)+'Fácil'],['standard',nivel(2)+'Normal'],['hard',nivel(3)+'Difícil']],difficulty,'Dificultad')}
      <label class="cab-marca"><input type="checkbox" role="switch" data-start="teach"${checked(teach)}><span>Guía inicial</span></label>
      <button type="button" class="btn primary cab-empezar" data-do="launch">Empezar</button>
    </div></div>`;
}
