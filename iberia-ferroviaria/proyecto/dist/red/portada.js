import {SCENARIOS,scenario} from './campanas.js';
import {poster,brandImage,newBrand} from './material.js';
import {icon,ib,btn,esc,web,VERSION,date,clock,money,initial,tabs,options,field,checked,selected} from './ui.js';

const mainOption=(iconName,name,action,value='',meta='',cls='')=>`<button type="button" class="opening-choice ${cls}" data-do="${action}" data-id="${esc(value)}">${icon(iconName,21)}<span>${esc(name)}</span>${meta?'<small>'+esc(meta)+'</small>':''}${icon('arrow-right',19)}</button>`;
export function titleScreen({owned=null,day='2026-03-16',music=false,hadLegacy=false}={}){
  const modern=newBrand(day),isNew=!owned;
  const time=owned?initial(date(owned.date))+' · '+clock(owned.minute):'';
  const audio=music?'volume-2':'volume-x';
  return `<section class="opening" data-era="${modern?'new':'original'}" aria-label="Menú principal">
    <div class="opening-scene" aria-hidden="true"><img src="${poster(day)}" alt="" fetchpriority="high" decoding="sync"></div>
    <div class="opening-shade"></div>
    <header class="opening-top"><div class="opening-mark"><img src="${brandImage(day)}" alt="ten fe"></div>
      <div class="opening-tools">
        ${ib('music','Banda sonora','music','','cover-ic')}
        ${ib('sound','Activar o silenciar el sonido',audio,'','cover-ic sound-trigger')}
        ${ib('settings','Ajustes','settings-2','','cover-ic')}
        ${ib('full','Pantalla completa','maximize','','cover-ic fullscreen-trigger')}
      </div>
    </header>
    <div class="opening-main">
      <div class="opening-title">
        <h1>Iberia<span>Ferroviaria</span></h1>
        <div class="opening-caption"><i></i><span>Simulador de gestión ferroviaria</span></div>
      </div>
      <nav class="opening-nav" aria-label="Jugar">
        <button class="opening-play" data-do="${isNew?'quick':'resume'}">
          ${icon('play',21)}<span><b>${isNew?'Jugar':'Continuar'}</b>${owned?'<small>'+esc(time)+'</small>':''}</span>${icon('arrow-right',22)}
        </button>
        ${mainOption('map','Nueva partida','scenarios')}
        ${mainOption('folder-open','Partidas guardadas','saves','',hadLegacy?'7.x':'')}
        <div class="opening-rule"></div>
        ${mainOption('box','Visitar estaciones','explore','','3D')}
        ${mainOption('clock','Horarios reales','schedules')}
      </nav>
    </div>
    <div class="opening-view">
      <span class="opening-year-note">Librea del tren</span>
      <div class="edition" role="group" aria-label="Librea de portada">
        <button type="button" data-do="poster" data-id="2026" aria-pressed="${!modern}">2026</button>
        <button type="button" data-do="poster" data-id="2027" aria-pressed="${modern}">2027</button>
      </div>
    </div>
    <footer class="opening-footer">
      <button data-do="credits">Créditos</button><i></i><a href="${web('dialogos.html')}">Auditorio</a><i></i>
      <a href="${web('clasico.html')}" title="Abrir la interfaz clásica y las partidas anteriores">Modo clásico</a>
      <span>v${VERSION}</span>
    </footer>
  </section>`;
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
      <div class="launch-photo"><img src="${poster(day,scene.image)}" alt=""><div><small>${esc(date(day,'long'))} · ${clock(scene.minute)}</small><h3>${esc(scene.name)}</h3></div></div>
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
