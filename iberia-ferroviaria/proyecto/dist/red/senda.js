// «Hacer»: lleva al menú de un objetivo y señala, uno a uno, los botones que hay que pulsar.
// Cada ruta es una lista de pasos ordenada de lo último a lo primero: manda el primero que se
// puede pulsar ahora, así la guía acierta aunque el jugador dé un rodeo o cierre la ficha.
import {esc,icon} from './ui.js';
import {coaching} from './partida.js';
import {meta} from './metas.js';

const hoja='#sheet:not([hidden]) ',boton=(accion,id)=>hoja+'[data-do="'+accion+'"]'+(id===undefined?'':'[data-id="'+id+'"]')+':not(:disabled)';
const barra=k=>'.dock-btn[data-do="'+k+'"]',abierta=(g,...k)=>k.includes(g.page?.kind);
// Un paso: [cuándo, qué botón, qué dice]. Sin condición vale siempre que el botón esté a la vista.
const pestana=(clave,accion,id,texto,cuando=()=>true)=>[g=>cuando(g)&&!g.senda.visto.has(clave),boton(accion,id),texto,clave];
const confirma=[g=>!!g.modalName,'.modal [data-do="confirm"]:not(:disabled),.modal .btn.primary:not(:disabled),.modal .ob-boton:not(:disabled)','Confirma'];
const paradas=g=>g.line?.draft?.stations?.length||0;
const RUTAS={
  'new-line':[confirma,
    [g=>paradas(g)<2,boton('example-line'),'Elige un recorrido'],
    [g=>paradas(g)<2,hoja+'#find-add-stop,'+hoja+'[data-do="find-add-stop"]','Busca dos ciudades'],
    pestana('horas','edit-tab','time','Mira las horas',g=>paradas(g)>1),
    pestana('tren','edit-tab','train','Elige el tren',g=>paradas(g)>1),
    [g=>paradas(g)>1,boton('save-line'),'Inaugura la línea'],
    [null,boton('new-line'),'Nueva línea'],[null,barra('lines'),'Líneas']],
  stations:[confirma,
    [null,boton('contract'),'Encarga una mejora'],
    [g=>abierta(g,'management')&&g.s.stations[g.page.id],hoja+'[data-do="zona"][data-id="control"]','Elige una zona'],
    [null,boton('assume'),'Asume la gestión'],
    [g=>abierta(g,'stations'),boton('place'),'Abre la ficha'],[null,boton('management'),'Gestiona la estación'],[null,barra('stations'),'Estaciones']],
  build:[confirma,
    [null,boton('contract-track'),'Contrata la obra'],
    pestana('coste','work-tab','cost','Mira el precio',g=>g.work?.phase==='report'),
    [g=>g.s.studies.some(t=>t.status==='ready'),boton('review-study'),'Abre el estudio'],
    [g=>abierta(g,'build')&&g.s.studies.some(t=>t.status==='pending'),boton('skip'),'Avanza a la entrega'],
    [g=>!(g.work?.nodes?.length>1),boton('example-work'),'Elige dos puntos'],
    pestana('velocidad','work-tab','speed','Ajusta la velocidad',g=>g.work?.nodes?.length>1),
    [null,boton('axis-open'),'Orienta el andén'],[null,boton('order-study'),'Encarga el estudio'],
    [g=>!abierta(g,'build'),boton('build'),'Vía nueva'],[null,barra('build'),'Construir']],
  ridership:[[g=>!g.speed,'.transport .pause-btn','Pon en marcha el reloj'],[g=>g.speed<3,'.cab-marcha [data-do="speed"][data-id="3"]','Acelera el tiempo'],[g=>g.speed<3,'.speed-menu [data-do="speed"][data-id="3"]','Acelera el tiempo'],[g=>g.speed<3,'#speed-cycle','Abre la velocidad']],
  finances:[[g=>!abierta(g,'finances'),barra('finances'),'Finanzas'],pestana('meses','money-tab','reports','Mira los meses'),[g=>!g.speed,'.transport .pause-btn','Pon en marcha el reloj'],[g=>g.speed<3,'.cab-marcha [data-do="speed"][data-id="3"]','Acelera el tiempo'],[g=>g.speed<3,'.speed-menu [data-do="speed"][data-id="3"]','Acelera el tiempo'],[g=>g.speed<3,'#speed-cycle','Abre la velocidad']],
  lines:[[g=>abierta(g,'line'),boton('edit-line'),'Añade salidas'],[g=>abierta(g,'lines'),boton('line'),'Elige una línea'],[null,barra('lines'),'Líneas']],
  cargo:[confirma,[null,boton('save-line'),'Inaugura el servicio'],[null,boton('freight-line'),'Crea el servicio'],[null,boton('elige-ruta'),'Elige un corredor']],
  fleet:[confirma,[null,boton('trenespop'),'Compra trenes'],[null,barra('fleet'),'Trenes']],
  territory:[confirma,[null,boton('save-line'),'Inaugura la línea'],[null,boton('request-line'),'Atiende una petición'],[null,barra('goals'),'Retos']],
  commissions:[confirma,[null,boton('answer'),'Responde'],[null,boton('assignment'),'Abre el encargo']],
  calendar:[[g=>g.modalName==='calendar','.modal .btn.primary:not(:disabled)','Avanza hasta ese día']],
  project:[confirma,[null,boton('advance-public'),'Adelanta la obra'],[null,boton('skip'),'Ve a la apertura']]
};
const IGUAL={'propose-route':'new-line',line:'lines','edit-line':'lines',place:'stations',management:'stations',projects:'build',assignment:'commissions','request-line':'territory',town:'territory',schedules:'lines'};
const rutaDe=accion=>RUTAS[accion]||RUTAS[IGUAL[accion]];

/** ¿Está hecho ya lo que pide esta guía? */
function hecho(g,q){
  const s=g.s,c=coaching.find(c=>c.id===q.reto);if(c&&s.goals[c.id])return true;
  if(q.tarea){const t=meta(g.sim).tareas.find(t=>t.accion===q.accion&&String(t.id)===q.id&&t.nombre.split(',')[0]===q.tarea);if(t?.hecha)return true}
  const clave=IGUAL[q.accion]||q.accion;
  return clave==='new-line'||clave==='cargo'?s.services.length>q.antes.lineas:clave==='build'?s.jobs.length>q.antes.obras:clave==='stations'?enObra(s)>q.antes.mejoras:false;
}
const enObra=s=>Object.values(s.stations).reduce((n,e)=>n+(e.obras?.length||0)+Object.keys(e.hechas||{}).length,0);
const visible=e=>{const r=e.getBoundingClientRect();if(r.width<2||r.height<2)return false;const x=r.left+r.width/2,y=r.top+r.height/2;if(x<0||y<0||x>innerWidth||y>innerHeight)return false;const t=document.elementFromPoint(x,y);return !!t&&(t===e||e.contains(t)||t.contains(e))};
function siguiente(g){
  for(const [si,sel,texto,clave] of g.senda.pasos){
    if(si&&!si(g))continue;
    const e=[...document.querySelectorAll(sel)].find(visible);
    if(e)return {e,texto,clave,sel};
  }
}

let marca,reloj=0;
function monta(){
  marca=document.createElement('div');marca.id='senda';marca.hidden=true;
  marca.innerHTML='<i></i><div><b></b><button type="button" aria-label="Dejar la guía">'+icon('x',16)+'</button></div>';
  document.body.append(marca);
}
function pinta(g){
  const q=g.senda;if(!q)return cierra(g);
  if(hecho(g,q)){return cierra(g)}
  const fuera=g.viewer||['goals','campaign','guide'].includes(g.page?.kind)||document.hidden||document.querySelector('.titular')||document.body.classList.contains('cargando');
  const p=fuera?null:siguiente(g);
  if(!p){marca.hidden=true;return}
  const r=p.e.getBoundingClientRect(),[aro,globo]=marca.children;
  marca.hidden=false;
  aro.style.cssText=`left:${r.left-5}px;top:${r.top-5}px;width:${r.width+10}px;height:${r.height+10}px`;
  const firma=p.sel+p.texto;
  if(q.firma!==firma){q.firma=firma;globo.firstChild.textContent=p.texto;marca.classList.remove('nuevo');void marca.offsetWidth;marca.classList.add('nuevo');q.e?.removeEventListener('click',q.oye);}
  if(q.e!==p.e){q.e=p.e;q.oye=()=>{if(p.clave)q.visto.add(p.clave);setTimeout(()=>g.senda===q&&pinta(g),60)};p.e.addEventListener('click',q.oye,{once:true})}
  const w=globo.offsetWidth,h=globo.offsetHeight,arriba=r.top>h+22,x=Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w/2)),y=arriba?r.top-h-16:Math.min(innerHeight-h-8,r.bottom+16);
  globo.style.left=x+'px';globo.style.top=y+'px';globo.className=arriba?'arriba':'abajo';globo.style.setProperty('--punta',Math.max(14,Math.min(w-14,r.left+r.width/2-x))+'px');
}
export function cierra(g){clearInterval(reloj);reloj=0;if(g.senda){g.senda.e?.removeEventListener('click',g.senda.oye);g.senda=null}if(marca)marca.hidden=true}
/** `clave` es «acción|id». Repetirla cuando ya está en marcha solo vuelve a abrir su menú. */
export async function hacer(g,clave){
  const [accion,...r]=String(clave).split('|'),id=r.join('|');
  const c=coaching.find(c=>c.id===accion||!g.s.goals[c.id]&&c.action===accion&&!id),t=meta(g.sim).tareas.find(t=>t.accion===accion&&String(t.id)===id&&!t.hecha);
  const real=c?.id===accion?c.action:accion,pasos=c?.id==='ridership'?RUTAS.ridership:rutaDe(real);
  if(!marca){monta();marca.querySelector('button').onclick=()=>cierra(g)}
  cierra(g);
  if(pasos)g.senda={clave,accion:real,id,reto:c?.id,tarea:t?.nombre.split(',')[0],pasos,visto:new Set(),antes:{lineas:g.s.services.length,obras:g.s.jobs.length,mejoras:enObra(g.s)}};
  if(c?.id==='ridership')g.closePage?.();else await g.do(real,id);
  if(g.senda){g.senda.visto=new Set();reloj=setInterval(()=>pinta(g),160);setTimeout(()=>pinta(g),260)}
}
export const actions={hacer,'deja-senda':cierra};
