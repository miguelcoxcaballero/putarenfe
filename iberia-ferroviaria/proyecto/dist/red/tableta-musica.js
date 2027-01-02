// Música: biblioteca a la izquierda, lista con su portada y reproductor fijo abajo.
// Toca el álbum del juego (album.js); aquí solo se añade la cola de la lista que está sonando.
import {SONGS} from './repertorio.js';
import {savePrefs} from './memoria.js';
import {esc,icon,setText,$,$$} from './ui.js';

const media=n=>new URL('media/'+n,import.meta.url).href;
const tiempo=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const llano=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const ve=(id,dentro,cls='',mas='')=>`<button type="button" class="${cls}" data-do="tab-ve" data-id="${esc(id)}" ${mas}>${dentro}</button>`;
const hace=(id,dentro,cls='',mas='')=>`<button type="button" class="${cls}" data-do="tab-musica" data-id="${esc(id)}" ${mas}>${dentro}</button>`;
// Cada pieza, con la foto de lo que cuenta.
const PORTADA={anden1:'*chamartin',primera:'etapa-s1',verano:'*sorolla',vialibre:'tech-ertms',tarifa:'evento-lowgo',medianoche:'evento-nevada',norte:'*nord',mediterraneo:'mega-mediterraneo',ancho:'mega-taller',meseta:'territorio-extremadura',pasajeros:'hito',
  obras:'tech-bateadora',despenaperros:'tech-bimodo',expreso:'*atocha-fachada',puerto:'territorio-cantabria',bergara:'mega-ctc',cristal:'*franca-vestibulo',regional:'portada-rescate',relevo:'fin-victoria',ronda:'etapa-s4',patios:'*sants-vestibulo'};
const tapa=(g,id)=>{const p=PORTADA[id]||'etapa-s5';return p[0]==='*'?media('portada/'+p.slice(1)+'.webp'):g.photos.url('rescate/'+p,g.s.date)};
const GENERO={estacion:'Estación',red:'Viaje'},HORA={day:'De día',dusk:'Al atardecer',night:'De noche',any:''};
const gustan=g=>new Set(g.pref.temas||[]);
const LISTAS=[
  {id:'banda',n:'Banda sonora',d:'Todas las piezas de la partida, en su orden.',c:'#6b2a5c',q:()=>true,tapa:'norte'},
  {id:'hora',n:'Según la hora',d:'Elige sola: de día, al atardecer o de noche, y según dónde estés.',c:'#2b5876',q:()=>true,tapa:'meseta',radio:true},
  {id:'estaciones',n:'Estaciones',d:'Bossa, vals y rumba para esperar en el andén.',c:'#8c4a1f',q:s=>s.family==='estacion',tapa:'anden1'},
  {id:'viaje',n:'En marcha',d:'Para mirar por la ventanilla.',c:'#1f5f54',q:s=>s.family==='red'&&s.bpm>=95,tapa:'mediterraneo'},
  {id:'menus',n:'Menús',d:'Piezas tranquilas para hacer cuentas y horarios.',c:'#4a4a78',q:s=>s.bpm<=92,tapa:'ancho'},
  {id:'noche',n:'Noche',d:'El último tren, las obras y los postes.',c:'#27355e',q:s=>s.mood==='night'||s.mood==='dusk',tapa:'medianoche'},
  {id:'gustan',n:'Temas que te gustan',d:'Los que has marcado con el corazón.',c:'#3d3aa0',q:(s,g)=>gustan(g).has(s.id)}
];
const lista=id=>LISTAS.find(l=>l.id===id)||LISTAS[0],temas=(g,l)=>SONGS.filter(s=>l.q(s,g));
const cara=(g,l,cls='')=>l.id==='gustan'?`<i class="mu-tapa mu-cora ${cls}">${icon('heart',28)}</i>`:`<img class="mu-tapa ${cls}" src="${esc(tapa(g,l.tapa))}" alt="" decoding="async">`;
const actual=g=>g.track?.current?.song||null;
const sonando=g=>!!g.track&&g.pref.sound&&!g.track.paused&&!g.track.blocked&&!!g.track.current;

/* La cola: al acabar una pieza suena la siguiente de la lista elegida. */
function encola(g,l){
  const t=g.track;if(!t)return;
  t.lista=l?.id||'';t.cola=l&&!l.radio?temas(g,l).map(s=>s.id):null;
  if(t.conCola)return;t.conCola=true;
  const sigue=t.next,atras=t.back,salta=(paso,manual)=>{
    const c=t.cola,i=c.indexOf(t.current?.song.id);if(t.mode==='repeat'&&!manual)return t.play(t.current.song);
    let j=(i+paso+c.length)%c.length;if(t.azar&&c.length>2)do j=Math.floor(Math.random()*c.length);while(j===i);
    t.play(SONGS.find(s=>s.id===c[j]));
  };
  t.next=(manual=true)=>t.cola?.length?salta(1,manual):sigue.call(t,manual);
  t.back=()=>t.cola?.length&&t.position<=4?salta(-1,true):atras.call(t);
}
export function toca(g,par,tab){
  const [k,a,b]=par.split('|'),t=g.track;if(!t)return;
  if(k==='gusta'){const s=gustan(g);s.has(a)?s.delete(a):s.add(a);g.pref.temas=[...s];savePrefs(g.pref);if(t.lista==='gustan')encola(g,lista('gustan'))}
  else if(k==='azar')t.azar=!t.azar;
  else if(k==='repite'){const m=t.mode==='repeat'?'auto':'repeat';t.setMode(m);g.pref.musicMode=m;savePrefs(g.pref)}
  else if(k==='mudo'){g.updatePreference('music',g.pref.music>0?0:t.antes||.4);if(g.pref.music>0)t.antes=g.pref.music}
  else if(k==='lista'){
    const l=lista(a);if(t.lista===a&&t.current)g.do('audio-play');
    else{encola(g,l);const q=temas(g,l);if(l.radio){t.setMode('auto');g.pref.musicMode='auto';savePrefs(g.pref);g.do('next-song')}else if(q.length){const s=q[t.azar?Math.floor(Math.random()*q.length):0];if(actual(g)===s){if(!sonando(g))g.do('audio-play')}else g.do('song',s.id)}}
  }else if(k==='tema'){if(t.lista!==a)encola(g,lista(a));g.do('song',b)}
  tab.pintaVista(true);
}

/* ---- Pantalla ---- */
const barras='<i class="mu-suena" aria-hidden="true"><u></u><u></u><u></u></i>';
const fila=(g,l,s,i)=>{const es=actual(g)===s,va=es&&sonando(g),me=gustan(g).has(s.id);
  return `<li class="${es?'es':''}" data-key="${s.id}">${hace('tema|'+l.id+'|'+s.id,`<span class="mu-n">${va?barras:`<b>${i+1}</b>`}${icon(va?'pause':'play',18)}</span><img src="${esc(tapa(g,s.id))}" alt="" loading="lazy" decoding="async"><span><b>${esc(s.title)}</b><small>${s.premiere?'<em>Estreno</em>':''}${esc(s.description.split('. ')[0].replace(/\.$/,''))}</small></span><small class="mu-g">${esc([GENERO[s.family],HORA[s.mood].toLowerCase()].filter(Boolean).join(', '))}</small>`,'mu-tema',`aria-label="${va?'Pausar':'Reproducir'} ${esc(s.title)}"`)}
    ${hace('gusta|'+s.id,icon('heart',20),'mu-me',`aria-pressed="${me}" aria-label="Me gusta ${esc(s.title)}"`)}<time>${tiempo(s.duration)}</time></li>`};
const fichas=(g,ls)=>`<div class="mu-fichas">${ls.map(l=>`<article data-key="${l.id}">${ve('lista='+l.id+'&parte=lista',`${cara(g,l)}<b>${esc(l.n)}</b><small>${esc(l.d)}</small>`)}${hace('lista|'+l.id,icon(g.track?.lista===l.id&&sonando(g)?'pause':'play',24),'mu-dale',`aria-label="Reproducir ${esc(l.n)}"`)}</article>`).join('')}</div>`;
function pinta(g,v,t){
  const parte=v.parte||'inicio',l=lista(v.lista),q=temas(g,l),cur=actual(g)||SONGS[0],va=sonando(g),me=gustan(g).has(cur.id),tr=g.track,m=g.s.minute;
  const lado=`<nav class="mu-lado"><section>${ve('parte=inicio',icon('house',26)+'<span>Inicio</span>','',`aria-pressed="${parte==='inicio'}"`)}${ve('parte=buscar',icon('search',26)+'<span>Buscar</span>','',`aria-pressed="${parte==='buscar'}"`)}</section>
    <section><h3>${icon('library',26)}<span>Tu biblioteca</span></h3><div>${LISTAS.map(x=>ve('lista='+x.id+'&parte=lista',`${cara(g,x)}<span><b>${esc(x.n)}</b><small>Lista, ${temas(g,x).length} temas</small></span>${tr?.lista===x.id&&va?barras:''}`,tr?.lista===x.id?'es':'',`aria-pressed="${parte==='lista'&&l===x}"`)).join('')}</div></section></nav>`;
  let cuerpo;
  if(parte==='lista'){
    const seg=q.reduce((n,s)=>n+s.duration,0),mia=tr?.lista===l.id&&va;
    cuerpo=`<header class="mu-alto" style="background:${l.c}">${cara(g,l,'g')}<div><small>Lista</small><h2>${esc(l.n)}</h2><p>${esc(l.d)}</p><p><b>Iberia Ferroviaria</b>, ${q.length} temas, ${Math.round(seg/60)} min</p></div></header>
      <div class="mu-mandos">${q.length?hace('lista|'+l.id,icon(mia?'pause':'play',28),'mu-dale',`aria-label="${mia?'Pausar':'Reproducir'} ${esc(l.n)}"`):''}${hace('azar',icon('shuffle',26),'mu-op',`aria-pressed="${!!tr?.azar}" aria-label="Aleatorio"`)}</div>
      ${q.length?`<div class="mu-cab" aria-hidden="true"><span>#</span><span>Título</span><span>Género</span>${icon('clock',18)}</div><ol class="mu-lista">${q.map((s,i)=>fila(g,l,s,i)).join('')}</ol>`:'<p class="mu-nada">Marca un tema con el corazón y aparecerá aquí</p>'}`;
  }else if(parte==='buscar'){
    const b=llano(v.busca||''),r=b?SONGS.filter(s=>llano(s.title+' '+s.description+' '+GENERO[s.family]).includes(b)):[];
    cuerpo=`<label class="mu-busca">${icon('search',24)}<input type="search" id="mu-busca" data-busca value="${esc(v.busca||'')}" placeholder="¿Qué quieres escuchar?" aria-label="Buscar música"></label>
      ${b?(r.length?`<ol class="mu-lista">${r.map((s,i)=>fila(g,LISTAS[0],s,i)).join('')}</ol>`:'<p class="mu-nada">No hay ninguna pieza así</p>'):`<h2 class="mu-t">Explorar</h2><div class="mu-generos">${LISTAS.slice(0,6).map(x=>ve('lista='+x.id+'&parte=lista',`<b>${esc(x.n)}</b><img src="${esc(tapa(g,x.tapa))}" alt="">`,'',`style="background:${x.c}"`)).join('')}</div>`}`;
  }else{
    cuerpo=`<h2 class="mu-t">${m<360||m>=1230?'Buenas noches':m<840?'Buenos días':'Buenas tardes'}</h2>
      <div class="mu-rapidas">${LISTAS.slice(0,6).map(x=>`<article>${ve('lista='+x.id+'&parte=lista',`${cara(g,x)}<b>${esc(x.n)}</b>`)}${hace('lista|'+x.id,icon(tr?.lista===x.id&&va?'pause':'play',20),'mu-dale',`aria-label="Reproducir ${esc(x.n)}"`)}</article>`).join('')}</div>
      <h2 class="mu-t">Hecho para tu viaje</h2>${fichas(g,[LISTAS[1],LISTAS[3],LISTAS[5],LISTAS[4]])}
      <h2 class="mu-t">Estrenos</h2><div class="mu-fichas">${SONGS.filter(s=>s.premiere).map(s=>`<article data-key="${s.id}">${hace('tema|banda|'+s.id,`<img class="mu-tapa" src="${esc(tapa(g,s.id))}" alt="" loading="lazy" decoding="async"><b>${esc(s.title)}</b><small>${esc(s.description.split('. ')[0])}</small>`)}<span class="mu-dale" aria-hidden="true">${icon(cur===s&&va?'pause':'play',24)}</span></article>`).join('')}</div>`;
  }
  return `<div class="tab-mu">${lado}<main data-sitio="${parte+(parte==='lista'?l.id:'')}">${cuerpo}</main>
    <footer class="mu-pie"><div class="mu-ahora"><img src="${esc(tapa(g,cur.id))}" alt=""><span><b>${esc(cur.title)}</b><small id="mu-sec"></small></span>${hace('gusta|'+cur.id,icon('heart',20),'mu-me',`aria-pressed="${me}" aria-label="Me gusta"`)}</div>
      <div class="mu-centro"><p>${hace('azar',icon('shuffle',21),'mu-op',`aria-pressed="${!!tr?.azar}" aria-label="Aleatorio"`)}<button type="button" data-do="prev-song" aria-label="Anterior">${icon('skip-back',24)}</button><button type="button" class="mu-play" data-do="audio-play" aria-label="${va?'Pausar':'Reproducir'}">${icon(va?'pause':'play',22)}</button><button type="button" data-do="next-song" aria-label="Siguiente">${icon('skip-forward',24)}</button>${hace('repite',icon('repeat',21),'mu-op',`aria-pressed="${tr?.mode==='repeat'}" aria-label="Repetir"`)}</p>
        <div><time id="audio-time">${tiempo(tr?.position||0)}</time><input type="range" id="audio-seek" class="mu-regla" min="0" max="${cur.duration}" step=".1" value="${(tr?.position||0).toFixed(1)}" style="--v:${((tr?.position||0)/cur.duration).toFixed(4)}" aria-label="Posición en la pieza"><time>${tiempo(cur.duration)}</time></div></div>
      <div class="mu-vol">${hace('mudo',icon(g.pref.music>0?'volume-2':'volume-x',22),'mu-op','aria-label="Silenciar"')}<input type="range" class="mu-regla" id="mu-vol" data-pref="music" min="0" max="1" step=".01" value="${g.pref.music}" style="--v:${g.pref.music}" aria-label="Volumen"></div></footer></div>`;
}
// Varias veces por segundo: la aguja, el tiempo y, si cambia la pieza o se para, toda la pantalla.
function late(g,t){
  const s=actual(g),n=t.vistaN,sello=(s?.id||'')+sonando(g)+g.pref.sound;if(t.ver.sello!==sello){t.ver.sello=sello;return t.pintaVista(true)}
  const p=g.track?.position||0,r=$('#audio-seek',n);
  if(r&&!r.matches(':active')){r.value=p;setText($('#audio-time',n),tiempo(p))}
  for(const q of $$('.mu-regla',n))q.style.setProperty('--v',(q.value/q.max).toFixed(4));
  if(s)setText($('#mu-sec',n),s.sections.findLast(([a])=>a<=p)?.[1]||s.sections[0]?.[1]||'');
}
export const vista={pinta,late,atras:v=>{if((v.parte||'inicio')==='inicio')return false;v.parte='inicio';return true}};
