// Avisos: una avería, la carta de un personaje, un encargo o una noticia hacen salir la tableta.
// Si el jugador está ocupado, el aviso espera en la cola y el globo lo cuenta. Nunca salen dos
// seguidas: pasan al menos PAUSA milisegundos, y mientras tanto lo que llega se agrupa.
import {$,esc,icon,num,clock} from './ui.js';
import {savePrefs} from './memoria.js';
import {risks,cause} from './regulacion.js';
import {ciudad} from './tableta-vistas.js';
import {icono} from './tableta-iconos.js';
import {llega,asuntoDe} from './tableta-correo.js';
import {voices,actors} from './voces.js';

const CALMA=1200,PAUSA=45000,ENTRE_AVERIAS=120000,VIBRA=110,ESPERA=12000,CINTA=6000;
const ESCRIBE='input:not([type=range],[type=checkbox],[type=radio]),textarea,select,[contenteditable]';
export const trayecto=(g,t)=>{const p=t.service.plan.stops,q=[ciudad(g,p[0].id),ciudad(g,p.at(-1).id)];return (t.back?q.reverse():q).join(' - ')};
export const graves=g=>risks(g.sim).filter(t=>t.delay>=20&&t.start>=g.s.minute&&t.start-g.s.minute<=90).sort((a,b)=>b.delay-a.delay);

export class Avisos{
  constructor(tab){
    this.tab=tab;this.g=tab.g;this.cola=[];this.tocado=performance.now();this.salida=-PAUSA;this.vistos=new Set();
    this.toca=e=>{this.tocado=performance.now();if(e.type==='pointerdown')this.pulsado=true;else if(e.type!=='wheel'&&e.type!=='keydown')this.pulsado=false;if(this.solo&&tab.nodo.contains(e.target))this.queda()};
    for(const n of ['pointerdown','pointerup','pointercancel','keydown','wheel'])addEventListener(n,this.toca,{capture:true,passive:true});
  }
  fuera(){clearTimeout(this.reloj);clearTimeout(this.vuelta);for(const n of ['pointerdown','pointerup','pointercancel','keydown','wheel'])removeEventListener(n,this.toca,true)}
  // {clave, app, abre(), titulo, texto}. Lo repetido sustituye a lo anterior.
  pide(a){
    this.cola=this.cola.filter(x=>x.clave!==a.clave);this.cola.push(a);if(this.cola.length>6)this.cola.shift();
    if(this.tab.abierta){this.hasta=performance.now()+CINTA;this.cinta()}
  }
  libre(){
    const {g,tab}=this,t=performance.now();
    return g.ready&&!tab.abierta&&!tab.ocupada&&!g.modalName&&!g.viewer&&!g.skip&&!g.page&&!g.senda&&!g.playback&&!g.follow&&!document.hidden&&!this.pulsado&&!$('#floater')?.firstChild
      &&!document.activeElement?.matches?.(ESCRIBE)&&t-this.tocado>CALMA&&t-this.salida>PAUSA;
  }
  // Se llama varias veces por segundo desde la tableta.
  late(){
    const {g,tab}=this,s=g.s,hora=s.date+Math.floor(s.minute/60);
    if(hora!==this.hora){
      this.hora=hora;const c=llega(g);
      if(c){const q=voices.get(c.v);g.laterSave();tab.sello='';this.pide({clave:'carta',app:'correo',titulo:actors.find(a=>a.id===q.person)?.name||'Correo',texto:asuntoDe(c),
        abre:()=>{tab.lanza('correo',{id:'c:'+c.v+c.f});if(g.pref.autoSpeech&&g.pref.sound)g.do('voice',c.v)}})}
    }
    const diez=s.date+Math.floor(s.minute/10);
    if(diez!==this.diez){
      this.diez=diez;const l=graves(g),nuevas=l.filter(t=>!this.vistos.has(s.date+t.id));
      if(nuevas.length&&g.speed<4&&performance.now()-(this.averia||-ENTRE_AVERIAS)>=ENTRE_AVERIAS){
        this.averia=performance.now();
        for(const t of l)this.vistos.add(s.date+t.id);if(this.vistos.size>300)this.vistos=new Set([...this.vistos].slice(-100));
        const t=nuevas[0];this.pide({clave:'averia',app:'averias',titulo:l.length>1?num(l.length)+' trenes con problemas':trayecto(g,t),texto:cause(s,t)+', '+num(t.delay)+' minutos',caduca:()=>!graves(g).length,abre:()=>tab.lanza('averias',{id:t.id})});
      }
    }
    const antes=this.cola.length,pasada=tab.abierta&&performance.now()>this.hasta;
    // Con la tableta en la mano el aviso es una cinta que se va sola; el globo de su icono lo recuerda.
    this.cola=this.cola.filter(a=>!a.caduca?.()&&!pasada&&!(tab.abierta&&tab.app===a.app));if(tab.abierta&&antes!==this.cola.length)this.cinta();
    if(this.solo&&!tab.abierta)this.acaba();
    if(this.cola.length&&this.libre())this.saca(this.cola.shift());
  }
  saca(a){
    const {g,tab}=this;this.salida=performance.now();this.velocidad=g.speed;
    tab.suena([['campanilla',1.3,0,.4],['campanilla',1.64,.11,.4]]);
    const quieta=matchMedia('(prefers-reduced-motion:reduce)').matches;if(!quieta)tab.nodo.classList.add('tab-vibra');
    this.reloj=setTimeout(()=>{
      tab.nodo.classList.remove('tab-vibra');if(tab.abierta||g.modalName||g.viewer)return this.pide(a);
      if(g.speed)g.setSpeed(0);this.solo=a;this.hasta=performance.now()+CINTA;a.abre();this.cinta();this.cuenta();
    },quieta?0:VIBRA);
  }
  // Sin tocarla vuelve sola a la barra; lo que se está oyendo se termina.
  cuenta(){clearTimeout(this.vuelta);this.vuelta=setTimeout(()=>{if(!this.solo)return;if(this.g.speaker?.playing)return this.cuenta();this.tab.cierra()},ESPERA)}
  queda(){clearTimeout(this.vuelta)}
  acaba(){clearTimeout(this.vuelta);this.solo=null;this.salida=performance.now();const g=this.g;if(this.velocidad&&!g.speed&&g.ready&&!g.viewer)g.setSpeed(this.velocidad);this.velocidad=0;this.cinta()}
  // La cinta de arriba: el aviso siguiente, o silenciar las noticias cuando sale el periódico.
  cinta(){
    const n=this.tab.cintaN,a=this.cola[0];
    n.hidden=!a&&this.solo?.app!=='rail';if(n.hidden){n.replaceChildren();return}
    n.innerHTML=a?`<button type="button" data-do="tab-aviso">${icono(a.app,this.g)}<span><b>${esc(a.titulo)}</b><small>${esc(a.texto)}</small></span>${this.cola.length>1?`<em>${this.cola.length}</em>`:''}</button>`
      :`<button type="button" class="tab-calla" data-do="tab-calla">${icon('bell-off',20)}<span><b>Silenciar noticias</b></span></button>`;
  }
  siguiente(){const a=this.cola.shift();if(!a)return;this.queda();this.tab.cambia(()=>a.abre());this.cinta()}
  calla(){const g=this.g;g.pref.titulares=false;savePrefs(g.pref);this.cola=this.cola.filter(a=>a.app!=='rail');this.solo&&(this.solo={...this.solo,app:''});this.cinta();this.tab.cierra()}
}

/* ---- Aplicación de averías ---- */
export function vistaAverias(paneles){
  return {viva:2500,pinta(g,v,t){
    const l=risks(g.sim).filter(x=>x.delay>5&&x.start+x.delay>=g.s.minute).sort((a,b)=>b.delay-a.delay).slice(0,40);
    const x=g.sim.byDuty.get(v.id)||l[0];if(x&&!v.id)v.id=x.id;
    const filas=x&&!l.includes(x)?[x,...l]:l,ficha=x?paneles['incident-train'](g,{kind:'incident-train',id:x.id}):null;
    if(!x)return `<div class="tab-nada">${icon('circle-check',60)}<b>Todo sale a su hora</b><span>Sin averías que atender</span></div>`;
    return `<div class="tab-av"><nav aria-label="Trenes con problemas"><h2>Averías</h2><ol>${filas.map(q=>`<li data-key="${esc(q.id)}"><button type="button" data-do="tab-ve" data-id="id=${esc(q.id)}" aria-pressed="${q===x}"><time>${clock(q.start)}</time><b>${esc(trayecto(g,q))}</b><small>${esc(q.reply?'Atendida':cause(g.s,q))}</small><em class="${q.reply?'bien':''}">${q.delay?'+'+num(q.delay)+' min':'En hora'}</em></button></li>`).join('')}</ol></nav>
      <section><h3>${esc(ficha.title)}</h3><div class="tab-ficha">${ficha.content.replaceAll('data-do="dispatch-action" data-id="',()=>`data-do="tab-remedio" data-id="${esc(x.id)}|`)}</div></section></div>`;
  }};
}
