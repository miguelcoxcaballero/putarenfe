// La estación se levanta sobre el propio mapa mientras se carga: primero las vías,
// luego los andenes y por último las salas, planta por planta. Son capas que mueve
// el compositor, así que no se detienen aunque el hilo principal esté ocupado.
import {file} from './geo.js';
import {esc,ib} from './ui.js';
const plans=new Map();
const read=id=>{if(!plans.has(id))plans.set(id,fetch(file('estaciones/planos/'+id+'.json')).then(r=>r.ok?r.json():null).catch(()=>null));return plans.get(id)};
const r1=v=>Math.round(v*10)/10;
const box=(q,extra='')=>`<rect x="${r1(-q.w/2)}" y="${r1(-q.d/2)}" width="${r1(q.w)}" height="${r1(q.d)}" transform="translate(${r1(q.x)} ${r1(q.z)}) rotate(${-(q.angle||0)})"${extra}/>`;
// Trae el visor y el edificio antes de que hagan falta: basta con acercarse.
const warmed=new Set();
let pack=null;
export const engine=()=>pack||=Promise.all(['complementos/estaciones3d','estaciones','complementos/objetos','complementos/imagen','complementos/personas','complementos/acabados',
  'complementos/trenes','complementos/ciudad','complementos/estaciones','complementos/jardin'].map(f=>import(file(f+'/index.js'))).concat(import(file('estaciones/renderer.js')))).catch(()=>{pack=null});
// Con la partida ya en marcha se trae el visor en un rato muerto: así la primera visita no lo espera.
export const precalienta=()=>{if(!navigator.connection?.saveData)setTimeout(()=>(window.requestIdleCallback||setTimeout)(()=>engine().then(m=>{
  m?.[0].materialesComunes?.().catch(()=>{});
  for(const id of ['banco-anden','banco-vestibulo','papelera','monitor-colgado','teleindicador','reloj-doble','escalera-mecanica','ascensor','torno-paso','expendedora-tenfe'])m?.[2].modelo?.(id);
}),{timeout:4000}),5000)};
export function warm(id){
  if(!id||warmed.has(id)||navigator.connection?.saveData)return;warmed.add(id);
  const go=()=>{read(id);engine().then(m=>m?.[0].precarga(id)).catch(()=>warmed.delete(id))};
  (window.requestIdleCallback||setTimeout)(go,{timeout:500});
}
export function rise(mount,plan){
  const root=document.createElement('div');root.className='rise';
  root.innerHTML=`<div class="rise-stage"></div><div class="rise-name"><b>${esc(plan.name.replace(/^(Madrid|Barcelona|Sevilla|València|Zaragoza|Bilbao|Málaga)-/,'$1 '))}</b><i></i></div>${ib('close-rise','Volver al mapa','arrow-left')}`;
  mount.append(root);
  read(plan.id).then(d=>{
    if(!d||!root.isConnected)return;
    const all=[...d.platforms||[],...d.halls||[]],xs=all.flatMap(q=>[q.x-q.w/2,q.x+q.w/2]),zs=all.flatMap(q=>[q.z-q.d/2,q.z+q.d/2]);
    if(!all.length)return;
    const x0=Math.min(...xs)-6,x1=Math.max(...xs)+6,z0=Math.min(...zs)-6,z1=Math.max(...zs)+6,w=x1-x0,h=z1-z0;
    const k=Math.min(innerWidth*1.15,innerHeight*1.5)/Math.hypot(w,h),level=Object.fromEntries((d.levels||[]).map(l=>[l.id,l.y||0]));
    const svg=(inner,y,n,kind)=>`<svg class="${kind}" viewBox="${r1(x0)} ${r1(z0)} ${r1(w)} ${r1(h)}" width="${r1(w*k)}" height="${r1(h*k)}" style="--z:${r1(y*k*1.5)}px;--n:${n}">${inner}</svg>`;
    let n=0,out='';
    const levels=[...new Set([...(d.tracks||[]),...all].map(q=>q.level))].sort((a,b)=>(level[a]||0)-(level[b]||0));
    for(const l of levels){
      const y=level[l]||0,on=list=>(list||[]).filter(q=>q.level===l);
      const tracks=on(d.tracks),platforms=on(d.platforms),halls=on(d.halls);
      if(tracks.length)out+=svg(tracks.map(t=>`<path d="M${t.x} ${t.z0}V${t.z1}"/>`).join(''),y,n++,'t');
      if(platforms.length)out+=svg(platforms.map(q=>box(q)).join(''),y+.8,n++,'p');
      if(halls.length){const top=Math.max(...halls.map(q=>q.h||6));out+=svg(halls.map(q=>box(q)).join(''),y+1,n++,'h')+svg(halls.map(q=>box(q)).join(''),y+Math.min(top,24),n++,'r')}
    }
    root.querySelector('.rise-stage').innerHTML=`<div class="rise-plan" style="width:${r1(w*k)}px;height:${r1(h*k)}px">${out}</div>`;
  });
  return {root,done(){root.classList.add('gone');setTimeout(()=>root.remove(),900)}};
}
