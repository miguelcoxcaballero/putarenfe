import {savedGames} from './nueva-partida.js';

const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const menuPhotoCredit=()=>`<span class="menu-photo-credit">Paracuellos de la Ribera · <a href="https://commons.wikimedia.org/wiki/File:RENFE_Class_103_Paracuellos_de_la_Ribera.jpg" target="_blank" rel="noopener">David Gubler</a> · <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a></span>`;
const scenes=[
 ['El viaducto','Un tren de alta velocidad pasa junto a un pueblo entre olivos, al atardecer.'],
 ['La estación','Un tren sale de una estación de hierro y cristal al amanecer.'],
 ['Paracuellos de la Ribera','Fotografía de un AVE serie 103 cruzando el viaducto de Paracuellos de la Ribera.'],
];
let scene=0;
const backdrop=()=>`<div class="main-menu-art" role="img" aria-label="${scenes[scene][1]}"></div>`;
const paths={
  arrow:'M4 12h16m-6-6 6 6-6 6',
  play:'M6 4l13 8-13 8z',
  plus:'M12 4v16M4 12h16',
  load:'M2 7V5q0-1 1-1h6l3 3h9q1 0 1 1v10q0 2-2 2H4q-2 0-2-2V7zM2 10h20',
  settings:'M4 6h4m4 0h8M4 12h10m4 0h2M4 18h2m4 0h10M8 4h4v4H8zm6 6h4v4h-4zM6 16h4v4H6z',
  book:'M12 6C8 4 6 4 2 4v14q5 0 10 2 5-2 10-2V4q-5 0-10 2v14',
  train:'M5 15V7q0-4 4-4h6q4 0 4 4v8q0 3-3 3H8q-3 0-3-3zm0-4h14M8 18l-3 3m11-3 3 3M8 14h1m6 0h1M7 21h10M12 4v7',
  left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',
  audio:'M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6m3-9q6 6 0 12',
  phones:'M3 13a9 9 0 0 1 18 0M3 13h4v7H5q-2 0-2-2zm18 0h-4v7h2q2 0 2-2z',
};
const icon=name=>`<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
export const emblem=`<svg viewBox="0 0 64 38" width="54" height="32" fill="none" aria-hidden="true"><path d="M2 5h26c12 0 21 6 31 19 3 4 2 7-4 7H5M7 13h20c8 0 13 3 19 9H14" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"/><path d="M3 37h57" stroke="currentColor" stroke-width="2"/></svg>`;
const where=game=>game.date?`<time>${escapeHTML(game.where)}</time>`:escapeHTML(game.where);
function sceneCaption(){
 return `<span class="scene-number">0${scene+1} <i></i> 03</span><strong>${scenes[scene][0]}</strong>${scene===2?menuPhotoCredit():''}`;
}
export function changeScene(step){
 scene=(scene+step+scenes.length)%scenes.length;
 const home=document.querySelector('.menu-home');
 if(!home)return;
 home.dataset.scene=String(scene);
 home.querySelector('.main-menu-art').setAttribute('aria-label',scenes[scene][1]);
 home.querySelector('.scene-name').innerHTML=sceneCaption();
}
export function menuHTML(saved=null,savedError='',rescue=null){
 const [latest]=savedGames(saved);
 const item=(action,symbol,label)=>`<button class="menu-item" data-action="${action}">${icon(symbol)}<span>${label}</span>${icon('right')}</button>`;
 return `<main class="main-menu menu-home" data-scene="${scene}" aria-labelledby="menu-title">
 ${backdrop()}
 <div class="menu-home-body">
 <header class="menu-brand">
  <div class="rail-signature">${emblem} <b>Tenfe</b></div>
  <h1 id="menu-title"><span class="menu-wordmark">Iberia</span> <span class="menu-subtitle">Ferroviaria</span></h1>
 </header>
 <nav class="menu-navigation" aria-label="Menú principal">
 <button class="menu-item menu-continue menu-primary" data-action="continue" data-game="classic" ${latest?'autofocus':'disabled hidden'}>${icon('play')}<span>Continuar${latest?`<small>${where(latest)} · ${saved.routes.filter(r=>r.active).length} líneas activas</small>`:''}</span>${icon('arrow')}</button>
 <button class="menu-item ${latest?'':'menu-primary'}" data-action="new-game" ${latest?'':'autofocus'}>${icon('plus')}<span>Nueva partida</span>${icon(latest?'right':'arrow')}</button>
 ${item('menu-load','load','Cargar partida')}
 ${item('observe','train','Ver los trenes')}
 ${item('menu-guide','book','Cómo jugar')}
 ${item('menu-settings','settings','Opciones')}
 </nav>
 ${savedError?`<p class="menu-save-error" role="status">${escapeHTML(savedError)}</p>`:''}
 ${rescue?`<button class="menu-legacy" data-action="legacy-preview">Recuperar Rescate anterior · semana ${Number(rescue.week)||1}</button>`:''}
 </div>
 <aside class="scene-controls" aria-label="Paisaje de portada">
 <div class="scene-name" aria-live="polite">${sceneCaption()}</div>
 <button aria-label="Paisaje anterior" data-action="menu-scene" data-id="-1">${icon('left')}</button>
 <button aria-label="Paisaje siguiente" data-action="menu-scene" data-id="1">${icon('right')}</button>
 </aside>
 <footer class="menu-council">
 <button class="menu-audio-toggle" data-action="audio-activate">${icon('audio')}<span>Activar sonido</span></button>
 <a href="dialogos.html" target="_blank" rel="noopener">${icon('phones')}Auditorio</a>
 <span class="menu-version">v7.0.1</span>
 </footer>
 </main>`;
}
export function menuScreenHTML(content){
 return `<main class="main-menu menu-subscreen" data-scene="${scene}">${backdrop()}<div class="menu-sub-body"><button class="menu-back" data-action="menu-home" autofocus>${icon('left')} Menú principal</button>${content}</div>${scene===2?`<footer class="menu-screen-footer">${menuPhotoCredit()}</footer>`:''}</main>`;
}
export function menuLoadHTML(saved=null){
 const [latest]=savedGames(saved);
 return menuScreenHTML(`<div class="content menu-load-content"><div class="kicker">Partidas</div><h1>Cargar partida</h1>
 ${latest?`<section class="menu-local-save"><span>Guardado automático</span><strong>Tenfe · ${where(latest)}</strong><button class="btn primary" data-action="continue" data-game="classic">Continuar partida</button></section>`:'<p>No hay una partida guardada en este navegador.</p>'}
 <label class="menu-import" for="importSave">Importar una partida<input id="importSave" type="file" accept="application/json,.json"></label><p class="small">Selecciona tu copia .json para continuar en este equipo.</p><p id="menu-import-error" role="alert" hidden></p></div>`);
}
