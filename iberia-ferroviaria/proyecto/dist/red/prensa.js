import {interview,historicVoices} from './voces.js';
import {file} from './geo.js';
import {initial,esc,ib,date,num,prosa,$} from './ui.js';
import {brandImage,poster,newBrand} from './material.js';
import {paginas} from './dibujos-empresa.js';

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
// La portada cabe en una pantalla: la noticia grande, dos al lado y el resto al pasar página.
const mini=()=>(g=>g?g.clientWidth:innerWidth)($('.daily-paper'))<=600;
function front(g,section){
  const s=g.s,all=section==='Portada',library=section==='Hemeroteca',m=mini();
  let items=s.press.filter(a=>all||library||a.section===section);
  if(library)items=[...items].sort((a,b)=>b.date.localeCompare(a.date));
  if(!items.length)return `<div class="press-blank"><h3>${section}</h3><p>Aún no hay noticias</p></div>`;
  const pon=(contenido,de)=>contenido+(de>1?`<footer>${paginas('paper-page',g.hojaPrensa,de)}</footer>`:'');
  const hoja=de=>g.hojaPrensa=Math.max(0,Math.min(de-1,g.hojaPrensa||0));
  if(library){
    const n=m?5:8,de=Math.ceil(items.length/n),h=hoja(de);
    return pon(`<div class="press-index">${items.slice(h*n,(h+1)*n).map(a=>`<button data-do="read" data-id="${esc(a.id)}"><time>${date(a.date)}</time><span>${esc(a.title)}</span></button>`).join('')}</div>`,de);
  }
  const primera=m?1:3,n=m?2:6,de=1+Math.ceil(Math.max(0,items.length-primera)/n),h=hoja(de);
  if(h)return pon(`<div class="news-digest">${items.slice(primera+(h-1)*n,primera+h*n).map(a=>frontItem(g,a,'digest',true)).join('')}</div>`,de);
  const [head,...side]=items.slice(0,primera);
  return pon(`<div class="news-grid">${frontItem(g,head,'lead',true)}<aside>${side.map(a=>frontItem(g,a,'short',true)).join('')}${side.length<2?railNumbers(g):''}</aside></div>`,de);
}
function article(g,a){
  return `<article class="news-article">
    <div class="article-cara"><figure>${photo(g,a,'article-photo',true)}</figure></div>
    <div class="article-text">${tag(a)}<h1>${esc(a.title)}</h1><span class="article-credit">${esc(a.place)}, ${date(a.date,'long')}</span>
      <p class="article-lead">${esc(a.lead)}</p>
      ${a.paragraphs.map(p=>`<p>${esc(p)}</p>`).join('')}
      ${historicVoices[a.key]?interview(g,historicVoices[a.key],true):''}
      ${a.brand?`<div class="paper-identity"><img src="${brandImage(a.date)}" alt="ten fe"></div>`:''}
      ${canLink(g,a)?`<button class="story-link" data-do="story-link" data-id="${a.id}">${esc(a.link.caption)}</button>`:''}</div></article>`;
}
function show(g,section='Portada',a=null){
  if(g.modalName!=='paper'){g.returnFocus=document.activeElement;g.closeFloat();g.root.inert=true}
  g.modalName='paper';g.section=section;
  g.overlay.innerHTML=prosa(`<div class="daily-paper" role="dialog" aria-modal="true" aria-label="El Raíl">
    <main class="paper-page${a?' de-noticia':''}">
      ${header(g,section,a)}${a?article(g,a):front(g,section)}
    </main></div>`);
  $('.press-back .ib')?.focus({preventScroll:true});
  if(section==='Portada'&&!a){for(const b of g.s.press.slice(0,5))b.read=true;g.laterSave()}
}
export function read(g,id){
  const a=g.s.press.find(n=>n.id===id);
  if(!a)return;
  a.read=true;show(g,a.section,a);g.laterSave();
}
export const actions={
  'paper':g=>{g.hojaPrensa=0;show(g)},
  'section':(g,id)=>{g.hojaPrensa=0;show(g,id)},
  'paper-page':(g,id)=>{g.hojaPrensa=+id;show(g,g.section)},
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
