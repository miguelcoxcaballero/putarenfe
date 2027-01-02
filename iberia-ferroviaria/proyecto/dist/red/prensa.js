import {interview,historicVoices} from './voces.js';
import {file} from './geo.js';
import {initial,esc,ib,date,num,prosa,$} from './ui.js';
import {brandImage,poster,newBrand} from './material.js';

const sections=['Portada','Red','Obras','Economía','Material','Hemeroteca'];
const masthead=`<button class="masthead" data-do="section" data-id="Portada" aria-label="El Raíl, portada">EL RA<span>Í</span>L</button>`;
const tag=a=>`<span class="byline">${esc(a.topic||a.section)}</span>`;
const meta=a=>`<span class="press-meta">${esc(a.place)}, ${date(a.date)}</span>`;
export function photo(g,a,cls='',big=false){
  const key=a.image||'poster/sierra',era=a.date;
  if(key.startsWith('poster/'))return `<img src="${esc(poster(era,key.slice(7)))}" alt="Tren de ten fe" class="${cls}">`;
  return g.photos.image(key,era,a.caption||'Recreación de la red ferroviaria',cls,big);
}
function header(g,section,article){
  const s=g.s,day=article?.date||s.date;
  return `<header class="paper-top">
    <div class="paper-head"><span class="paper-dia">${initial(date(day,'paper'))}</span>${masthead}
      <div class="press-back"><button data-do="close-modal">Volver al mapa</button>${ib('close-modal','Cerrar el periódico','x')}</div></div>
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
function frontItem(g,a,style='short',image=false){
  return `<button data-do="read" data-id="${esc(a.id)}" class="press-entry news-${style}">
    ${image?photo(g,a,'',style==='lead'):''}<div>${tag(a)}<h3>${esc(a.title)}</h3>
      ${meta(a)}<p>${esc(a.lead)}</p></div></button>`;
}
function railNumbers(g){
  const {s,sim}=g;
  return `<section class="news-figures"><strong>La red en cifras</strong>
    ${[['Trenes programados hoy',num(sim.today.length)],['Líneas activas',num(sim.serviceCount)],['Obras en curso',num(sim.jobs.filter(j=>!j.done).length)],['Viajeros este mes',num(s.month.riders)],['Puntualidad',num(s.month.trips?100*(1-s.month.delayed/s.month.trips):s.punctuality,1)+' %']].map(([n,v])=>`<div><span>${n}</span><b>${v}</b></div>`).join('')}
    <button data-do="news-panel" data-id="finances">Ver las cuentas</button></section>`;
}
// Se lee de arriba abajo, como un diario: la noticia grande, las del día y el resto en tres columnas.
function front(g,section){
  const s=g.s,all=section==='Portada',library=section==='Hemeroteca';
  let items=s.press.filter(a=>all||library||a.section===section);
  if(library)items=[...items].sort((a,b)=>b.date.localeCompare(a.date));
  if(!items.length)return `<div class="press-blank"><h3>${section}</h3><p>Aún no hay noticias</p></div>`;
  if(library)return `<div class="press-index">${items.map(a=>`<button data-do="read" data-id="${esc(a.id)}">${photo(g,a)}<span><time>${date(a.date)}</time><b>${esc(a.title)}</b></span></button>`).join('')}</div>`;
  const [head,...rest]=items,side=rest.splice(0,2),doble=rest.length>1?rest.splice(0,2):[];
  return `<div class="news-grid">${frontItem(g,head,'lead',true)}<aside>${side.map(a=>frontItem(g,a,'short',true)).join('')}${side.length<2?railNumbers(g):''}</aside></div>${side.length>1?`<div class="news-tira">${railNumbers(g)}</div>`:''}
    ${doble.length?`<div class="news-twos">${doble.map(a=>frontItem(g,a,'second',true)).join('')}</div>`:''}
    ${rest.length?`<div class="news-resto">${rest.slice(0,24).map(a=>frontItem(g,a,'digest',true)).join('')}</div>`:''}`;
}
function article(g,a){
  const mas=g.s.press.filter(o=>o.id!==a.id).slice(0,3);
  return `<article class="news-article">
    <div class="article-title">${tag(a)}<h1>${esc(a.title)}</h1><p>${esc(a.lead)}</p></div>
    <figure>${photo(g,a,'article-photo',true)}</figure>
    <div class="article-text"><span class="article-credit">${esc(a.place)}, ${date(a.date,'long')}</span>
      ${a.paragraphs.map(p=>`<p>${esc(p)}</p>`).join('')}
      ${historicVoices[a.key]?interview(g,historicVoices[a.key],true):''}
      ${a.brand?`<div class="paper-identity"><img src="${brandImage(a.date)}" alt="ten fe"></div>`:''}
      ${canLink(g,a)?`<button class="story-link" data-do="story-link" data-id="${a.id}">${esc(a.link.caption)}</button>`:''}</div></article>
    ${mas.length?`<div class="news-resto">${mas.map(b=>frontItem(g,b,'digest',true)).join('')}</div>`:''}`;
}
function show(g,section='Portada',a=null){
  if(g.modalName!=='paper'){g.returnFocus=document.activeElement;g.closeFloat();g.root.inert=true}
  g.modalName='paper';g.section=section;
  g.overlay.innerHTML=prosa(`<div class="daily-paper" role="dialog" aria-modal="true" aria-label="El Raíl">
    <main class="paper-page">
      ${header(g,section,a)}${a?article(g,a):front(g,section)}
    </main></div>`);
  $('.press-back .ib')?.focus({preventScroll:true});
  // En el teléfono las secciones no caben: la abierta queda siempre a la vista.
  const nav=$('.paper-top nav'),en=$('.active',nav);if(en)nav.scrollLeft=en.offsetLeft-nav.offsetLeft-nav.clientWidth/2+en.offsetWidth/2;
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
