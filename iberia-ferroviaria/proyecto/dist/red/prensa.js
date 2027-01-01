import {interview,historicVoices} from './voces.js';
import {file} from './geo.js';
import {initial,icon,esc,ib,btn,date,clock,money,num,pct,notice,$} from './ui.js';
import {brandImage,poster,newBrand} from './material.js';
import {daysBetween} from './catalogo.js';

const sections=['Portada','Red','Obras','Economía','Material','Hemeroteca'];
const masthead=`<button class="masthead" data-do="section" data-id="Portada" aria-label="El Raíl, portada">EL RA<span>Í</span>L</button>`;
const tag=a=>`<span class="byline">${esc(a.topic||a.section)}</span>`;
const meta=a=>`<span class="press-meta"><b>EL RAÍL</b> <span> | </span> ${esc(a.place)}, ${date(a.date)}</span>`;
export function photo(g,a,cls='',big=false){
  const key=a.image||'poster/sierra',era=a.date;
  if(key.startsWith('poster/'))return `<img src="${esc(poster(era,key.slice(7)))}" alt="${a.brand?'Serie 103 azul en el andén de Sevilla Santa Justa':'Tren de ten fe'}" class="${cls}">`;
  return g.photos.image(key,era,a.caption||'Recreación de la red ferroviaria',cls,big);
}
function header(g,section,article){
  const s=g.s,day=article?.date||s.date;
  return `<header class="paper-top">
    <div class="paper-time"><span>${initial(date(day,'paper'))}</span><b>EDICIÓN ESPAÑA</b></div>
    <div class="paper-head">
      <div class="press-icons">${ib('section','Portada','menu','Portada')}${ib('section','Hemeroteca','history','Hemeroteca')}</div>
      ${masthead}
      <div class="press-back"><button data-do="close-modal">Volver al mapa</button>${ib('close-modal','Cerrar el periódico','x')}</div>
    </div>
    <nav aria-label="Secciones de EL RAÍL">${sections.map(k=>`<button data-do="section" data-id="${k}" class="${k===section?'active':''}">${k}</button>`).join('')}</nav>
  </header>`;
}
const canLink=(g,a)=>{
  const l=a.link;
  if(!l)return false;
  if(l.type==='line')return !!g.sim.service(l.id);
  if(l.type==='study')return !!g.s.studies?.some(t=>t.id===l.id);
  if(l.type==='job')return !!g.sim.jobs.find(j=>j.id===l.id);
  return true;
};
const kind=k=>({simulation:'Partida',forecast:'Previsión del juego',scenario:'Escenario',history:'Historia'})[k]||'Simulación';
function frontItem(g,a,style='short',image=false){
  return `<button data-do="read" data-id="${esc(a.id)}" class="press-entry news-${style}">
    ${image?photo(g,a,'',style==='lead'):''}<div>${tag(a)}<h3>${esc(a.title)}</h3>
      ${meta(a)}<p>${esc(a.lead)}</p></div></button>`;
}
function railNumbers(g){
  const {s,sim}=g;
  return `<section class="news-figures"><strong>La red en cifras</strong>
    ${[['Trenes programados hoy',num(sim.today.length)],['Líneas activas',num(sim.serviceCount)],['Obras en curso',num(sim.jobs.filter(j=>!j.done).length)],['Viajeros este mes',num(s.month.riders)],['Puntualidad',num(s.month.trips?100*(1-s.month.delayed/s.month.trips):s.punctuality,1)+' %']].map(([n,v])=>`<div><span>${n}</span><b>${v}</b></div>`).join('')}
    <button data-do="news-panel" data-id="finances">Ver los balances ${icon('arrow-right',14)}</button></section>`;
}
function front(g,section){
  const s=g.s,all=section==='Portada',library=section==='Hemeroteca';
  let items=s.press.filter(a=>all||library||a.section===section);
  if(library)items=[...items].sort((a,b)=>b.date.localeCompare(a.date));
  if(!items.length)return `<div class="press-blank"><h3>${section}</h3><p>El diario publicará aquí las noticias que genere tu partida.</p><button data-do="section" data-id="Portada">Ir a portada →</button></div>`;
  if(library)return `<div class="press-index"><h2>Hemeroteca</h2>${items.map(a=>`<button data-do="read" data-id="${esc(a.id)}"><time>${date(a.date)}</time><span>${esc(a.title)}</span>${icon('arrow-right',17)}</button>`).join('')}</div>`;
  const [head,...rest]=items;
  const side=rest.splice(0,2);
  return `<div class="news-grid">
    <div class="news-lead">${frontItem(g,head,'lead',true)}
      <div class="news-twos">${rest.splice(0,2).map(a=>frontItem(g,a,'second',true)).join('')}</div></div>
    <aside>${side.map(a=>frontItem(g,a,'short')).join('')}
      ${railNumbers(g)}
      <button class="archive-link" data-do="section" data-id="Hemeroteca">Consultar la hemeroteca ${icon('arrow-right',15)}</button>
    </aside>
    </div>
    <div class="news-digest">${rest.slice(0,12).map(a=>frontItem(g,a,'digest',true)).join('')}</div>`;
}
function article(g,a){
  const related=g.s.press.filter(o=>o.id!==a.id).slice(0,4);
  return `<article class="news-article">
    <div class="article-title">${tag(a)}<h1>${esc(a.title)}</h1><p>${esc(a.lead)}</p></div>
    <div class="article-main">
      <div>
        <figure>${photo(g,a,'article-photo',true)}
        <figcaption>${esc(a.caption||'Imagen recreada para EL RAÍL.')}</figcaption></figure>
        <div class="article-text">
          <div class="article-credit"><b>REDACCIÓN</b><span>${esc(a.place)}, ${date(a.date,'long')}, ${kind(a.kind)}</span></div>
          ${a.paragraphs.map(p=>`<p>${esc(p)}</p>`).join('')}
          ${historicVoices[a.key]?interview(g,historicVoices[a.key],true):''}
          ${a.brand?`<div class="paper-identity"><img src="${brandImage(a.date)}" alt="ten fe"><em>La vía partida, emblema de la nueva etapa.</em></div>`:''}
          ${canLink(g,a)?`<button class="story-link" data-do="story-link" data-id="${a.id}">${esc(a.link.caption)}${icon('arrow-up-right',17)}</button>`:''}
        </div>
      </div>
      <aside>${related.length?'<h2>Más noticias</h2>':''}${related.map((b,i)=>frontItem(g,b,'aside',i===0)).join('')}${railNumbers(g)}</aside>
    </div></article>`;
}
function show(g,section='Portada',a=null){
  if(g.modalName!=='paper'){g.returnFocus=document.activeElement;g.closeFloat();g.root.inert=true}
  g.modalName='paper';g.section=section;
  g.overlay.innerHTML=`<div class="daily-paper" role="dialog" aria-modal="true" aria-label="El Raíl">
    <main class="paper-page">
      ${header(g,section,a)}${a?article(g,a):front(g,section)}
      <footer>${masthead}<span>EL RAÍL, diario ferroviario de Iberia Ferroviaria</span><button data-do="close-modal">Volver al mapa</button></footer>
    </main></div>`;
  $('.press-back .ib')?.focus({preventScroll:true});
  if(section==='Portada'&&!a){for(const b of g.s.press.slice(0,5))b.read=true;g.laterSave()}
}
export function read(g,id){
  const a=g.s.press.find(n=>n.id===id);
  if(!a)return;
  a.read=true;show(g,a.section,a);g.laterSave();
}
export const actions={
  'paper':g=>show(g),
  'section':(g,id)=>show(g,id),
  'read':read,
  'news-panel':(g,id)=>{g.dismiss();g.do(id)},
  'story-link':(g,id)=>{
    const a=g.s.press.find(n=>n.id===id);if(!a?.link)return;
    const l=a.link;
    g.dismiss();
    if(l.type==='fleet')return g.do('compare-fleet','s103');
    return g.do(({direction:'direction',annual:'annual',commissions:'commissions',goals:'goals',line:'line',job:'project',study:'review-study',station:'management',finances:'finances','new-line':'new-line'})[l.type],l.id);
  }
};
