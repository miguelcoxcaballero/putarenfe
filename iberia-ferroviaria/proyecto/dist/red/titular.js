// La noticia en el centro de la pantalla: cabecera de EL RAÍL, foto y titular. El reloj
// del juego espera mientras se lee. Se puede silenciar; entonces solo queda el aviso pequeño.
import {esc,ib,btn,date,initial,icon,notice,prosa} from './ui.js';
import {savePrefs} from './memoria.js';
import {photo} from './prensa.js';
import {gesture} from './sonido.js';
const cuenta=a=>+String(a.id).slice(1)||0,ESPERA=11000,SEGUIDAS=3;

export class Titulares {
  constructor(g){this.g=g;this.cola=[];this.visto=null;this.caja=null}
  // Al abrir una partida, lo ya publicado no vuelve a salir.
  empieza(s){this.cierra(true);this.cola=[];this.visto=s?.nextNews??0}
  recoge(){
    const g=this.g,s=g.s;if(!s)return;
    if(this.visto===null){this.visto=s.nextNews;return}
    if(s.nextNews<=this.visto)return;
    const nuevas=s.press.filter(a=>cuenta(a)>=this.visto&&!a.read&&!a.brand);this.visto=s.nextNews;
    if(!nuevas.length)return;
    if(!this.activo())return;
    // Si el calendario corre mucho se guardan las de más peso; el resto espera en el periódico.
    // Al saltar varios meses, de cada asunto sale solo lo último, y sin trenes no hay cuentas que dar.
    const asunto=a=>a.topic||a.section,ultima=new Map();
    for(const a of [...this.cola,...nuevas])if(asunto(a)!=='Resultados'||s.services?.length)ultima.set(asunto(a)==='Resultados'?'Resultados':a.id,a);
    this.cola=[...ultima.values()].sort((a,b)=>b.weight-a.weight).slice(0,SEGUIDAS).sort((a,b)=>cuenta(a)-cuenta(b));
    this.pasa();
  }
  activo(){return this.g.pref.titulares!==false}
  libre(){const g=this.g;return !g.modalName&&!g.viewer&&!g.skip&&!document.hidden&&!!g.ready}
  pasa(){
    clearTimeout(this.reintento);
    if(this.caja||!this.cola.length)return;
    if(!this.libre()){this.reintento=setTimeout(()=>this.pasa(),600);return}
    this.enseña(this.cola.shift());
  }
  enseña(a){
    const g=this.g,caja=document.createElement('div');
    this.velocidad=this.velocidad||g.speed;if(g.speed)g.setSpeed(0);
    this.foco=document.activeElement;
    caja.className='titular';caja.innerHTML=`<article class="titular-hoja" role="dialog" aria-modal="true" aria-labelledby="titular-t" tabindex="-1">
      <header><span class="titular-dia">${esc(initial(date(a.date,'paper')))}</span>${ib('titular-x','Cerrar la noticia','x')}</header>
      <div class="masthead">EL RA<span>Í</span>L</div>
      <figure>${photo(g,a,'',true)}</figure>
      <div class="titular-texto"><span class="byline">${esc(a.topic||a.section)}</span><h2 id="titular-t">${esc(prosa(a.title))}</h2><p>${esc(prosa(a.lead||''))}</p></div>
      <footer><button type="button" class="titular-calla" data-t="calla">${icon('bell-off',16)}<span>Silenciar noticias</span></button><span></span>
        <button type="button" data-t="sigue" class="titular-sigue">Seguir</button><button type="button" data-t="lee" class="titular-lee">Leer la noticia</button></footer>
      <i class="titular-tiempo" style="animation-duration:${ESPERA}ms"></i></article>`;
    const x=caja.querySelector('header button');x.dataset.t='sigue';x.removeAttribute('data-do');
    caja.addEventListener('click',e=>{
      e.stopPropagation();
      const t=e.target.closest('[data-t]')?.dataset.t||(e.target===caja?'sigue':'');
      if(!t)return;
      if(t==='calla'){
        g.pref.titulares=false;savePrefs(g.pref);this.cola=[];
        notice('Noticias silenciadas. Siguen llegando al periódico y puedes activarlas en Ajustes.','info','settings','Ajustes',6500);
      }
      const v=this.velocidad;this.cierra();
      if(t==='lee'){this.cola=[];this.velocidad=0;g.do('read',a.id)}
      else if(!this.cola.length){if(v&&!g.speed)g.setSpeed(v);this.velocidad=0}
      this.pasa();
    });
    caja.addEventListener('keydown',e=>{
      e.stopPropagation();
      if(e.key==='Escape'||e.key===' '&&e.target.localName!=='button'){e.preventDefault();caja.click()}
      if(e.key==='Tab'){
        const b=[...caja.querySelectorAll('button')],i=b.indexOf(document.activeElement);
        e.preventDefault();b[(i+(e.shiftKey?-1:1)+b.length)%b.length].focus();
      }
    });
    caja.querySelector('.titular-tiempo').addEventListener('animationend',()=>caja.click());
    document.body.append(caja);this.caja=caja;caja.querySelector('.titular-hoja').focus({preventScroll:true});
    try{gesture(g,'paper')}catch{}
  }
  cierra(ya){
    const c=this.caja;if(!c)return;this.caja=null;
    if(ya){c.remove();this.velocidad=0;return}
    c.classList.add('fuera');setTimeout(()=>c.remove(),220);
    if(this.foco?.isConnected)this.foco.focus?.({preventScroll:true});
  }
}
