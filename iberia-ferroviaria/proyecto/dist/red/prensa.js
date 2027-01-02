import {interview,historicVoices} from './voces.js';
import {file} from './geo.js';
import {initial,esc,ib,date,num,money,prosa,$} from './ui.js';
import {brandImage,poster,newBrand} from './material.js';

const sections=['Portada','Red','Obras','Economía','Material','Hemeroteca'];
const masthead=`<button class="masthead" data-do="section" data-id="Portada" aria-label="El Raíl, portada">EL RA<span>Í</span>L</button>`;
// Las partidas antiguas guardan «Inicio de la campaña» en su primera noticia.
const tag=a=>`<span class="byline">${esc(a.topic==='Inicio de la campaña'?'Red':a.topic||a.section)}</span>`;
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
    ${[['Trenes hoy',num(sim.today.length)],['Líneas activas',num(sim.serviceCount)],['Obras en curso',num(sim.jobs.filter(j=>!j.done).length)],['Viajeros<i> este mes</i>',num(s.month.riders)],['Puntualidad',num(s.month.trips?100*(1-s.month.delayed/s.month.trips):s.punctuality,1)+' %']].map(([n,v])=>`<div><span>${n}</span><b>${v}</b></div>`).join('')}
    <button data-do="news-panel" data-id="finances">Ver las cuentas</button></section>`;
}
// Cartas al director: contestan a lo que pasa en la partida y cambian cada semana.
function cartas(g){
  const {s,sim}=g,l=sim.ops.list.filter(x=>!x.paused&&!x.blocked&&x.stats),m=s.month,puntual=m.trips?100*(1-m.delayed/m.trips):s.punctuality,pierde=[...l].sort((a,b)=>a.stats.profit-b.stats.profit).find(x=>x.stats.profit<0),llena=l.find(x=>!x.freight&&x.stats.occupancy>.82),obra=sim.jobs.find(j=>!j.done);
  const C=[
    !l.length&&['Llevo una semana en el andén con el bocadillo. El andén, precioso. ¿Y el tren?','Remedios Paz','Calatayud'],
    pierde&&[`En la línea ${pierde.name} viajo como en casa: a solas. No la quiten, que ya he colgado un cuadro.`,'Casimiro Lobo','coche 3, asiento 7B'],
    llena&&['Hoy he hecho cinco amistades en el coche cuatro. No quedaba otra, compartíamos baldosa.','Amparo Sitio','de pie'],
    l.length&&puntual<92&&['Le pido a quien revisa los billetes que me firme los retrasos. Vamos por el segundo tomo.','Paciencia Mora','Medina del Campo'],
    l.length&&puntual>=92&&['El tren de las 8:05 salió a las 8:05. Exijo una explicación. Yo llegué a las 8:06.','Tomás Tardío','Ciudad Real'],
    obra&&[`Desde que empezó la obra de ${obra.name} no enciendo la tele. Me siento delante de la excavadora.`,'Jubilación Feliz','primera fila'],
    s.debt>300&&[`Leo que ten fe debe ${money(s.debt,0)}. Yo debía menos y se llevaron el coche. Aten los trenes.`,'Dolores Cuesta','Venta de Baños'],
    ['El enchufe de mi asiento no funciona desde 2019. Ya es de la familia. Que nadie lo arregle.','Justo Enchufado','Albacete'],
    ['Mi perro ladra a todos los trenes menos al regional. Creo que le da pena.','Milagros Ruiz','Monforte de Lemos']
  ].filter(Boolean);
  const semana=Math.floor(Date.parse(s.date)/6048e5),a=semana%C.length,b=(a+1+semana%Math.max(1,C.length-1))%C.length;
  return `<section class="news-cartas"><h3>Cartas al director</h3><div>${[...new Set([a,b])].map(i=>C[i]).map(([t,q,d])=>`<blockquote><p>${esc(t)}</p><footer><b>${esc(q)}</b>, ${esc(d)}</footer></blockquote>`).join('')}</div></section>`;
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
    ${all?cartas(g):''}${doble.length?`<div class="news-twos">${doble.map(a=>frontItem(g,a,'second',true)).join('')}</div>`:''}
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
