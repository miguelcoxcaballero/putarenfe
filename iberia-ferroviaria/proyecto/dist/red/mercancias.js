import {commodity} from './logistica.js';
import {planGeometry} from './red.js';
import {obj,fichero,vacio} from './piezas.js';
import {salidas} from './pantalla.js';
import {coordinates} from './geo.js';
import {STOCK} from './material.js';
import {angosta,caben,paginado,mapaRed,situacion,cifra,cifras,barra} from './estaciones-dibujos.js';
import {esc,btn,ib,money,num,short,color,travelTime,distanceLabel} from './ui.js';

const industries=[
  ['mg1,mg23','València – Coslada','general'],
  ['mg2,mg22','Morrot – Zaragoza PLAZA','general'],
  ['mg0,mg22','Algeciras – Zaragoza PLAZA','cold'],
  ['mg3,mg44','Bilbao – Vicálvaro','heavy'],
  ['mg35,mg44','Martorell – Vicálvaro','auto'],
  ['mg14,mg49','El Musel – León','heavy'],
  ['mg38,mg16','Valladolid – Santander','auto'],
  ['mg27,mg1','Bobadilla – València','cold'],
  ['mg68,mg23','La Llagosta – Coslada','general']
];
const presets=new WeakMap();
function suggest(g){
  const sim=g.sim;
  const cached=presets.get(sim);
  if(cached?.version===sim.net.version)return cached.items;
  const items=[];
  for(const [key,name,kind] of industries){
    const choices=sim.net.suggest(key.split(','),sim.year,null,true);
    const option=choices.find(a=>a.model.id==='s253'&&a.plan.minutes<choices[0].plan.minutes*1.12)||choices[0];
    if(!option)continue;
    const {plan:p,model:m}=option;
    items.push({key,name,kind,model:m,minutes:p.minutes,km:p.km,plan:p});
  }
  presets.set(sim,{items,version:sim.net.version});
  return items;
}

/* ------------------------------------------------ Mercancías: el mapa de corredores y terminales */
const CARGA={general:'carga-contenedor',cold:'carga-frio',auto:'carga-automovil',heavy:'carga-siderurgia'};
const signoCarga=r=>/^mg14,/.test(r.key)?'carga-granel':CARGA[r.kind];
const hacia=n=>{const q=extremos(n);return q.length===2?`<span>${esc(limpio(q[0]))}</span>${obj('carga-hacia',18)}<span>${esc(limpio(q[1]))}</span>`:`<span>${esc(n)}</span>`};
const pueblo=h=>h.name.split(/\s*[·-]\s*|\s/)[0];
const limpio=n=>n.replace(/\s*·\s*/g,' ');
const extremos=n=>n.split(/\s+[–-]\s+/);
export function cargoPanel(g,p,search){
  const {sim,cat,s}=g,tab=p.tab||'offers',movil=angosta(),lines=sim.ops.list.filter(l=>l.freight),hubs=cat.terminals;
  const pestanas=fichero('freight-tab',[['offers','Corredores','mapa'],['hubs','Terminales','puerto'],['trains','Servicios','tren-carga',lines.filter(l=>l.blocked).length]],tab);
  const grandes=hubs.slice().sort((a,b)=>(b.trains||0)-(a.trains||0)),max=Math.max(1,grandes[0]?.trains||1);
  let rutas=[],puntos=[],lista='',pie='';
  if(tab==='offers'){
    const q=suggest(g),clave=r=>r.key+'|'+r.kind+'|'+r.model.id,sel=q.find(r=>clave(r)===p.ruta)||q[0];
    rutas=q.filter(r=>r!==sel).concat(sel||[]).map(r=>({id:clave(r),accion:'elige-ruta',nombre:extremos(r.name).join(' a '),g:planGeometry(r.plan),elegida:r===sel,ancho:r===sel?5:3.5}));
    if(sel){const ids=sel.key.split(','),[a,b]=extremos(sel.name);puntos=[[ids[0],a],[ids.at(-1),b]].map(([id,t])=>{const n=cat.node(id,s);return n&&{c:coordinates(n),nombre:n.name,rotulo:t,r:7,cls:'fin'}}).filter(Boolean);if(puntos.length===2)puntos[puntos[0].c[0]<puntos[1].c[0]?0:1].izq=true}
    lista=q.length?paginado('rutas',q,caben(190,44),r=>{return `<button type="button" class="es-corredor" data-do="elige-ruta" data-id="${esc(clave(r))}" aria-pressed="${r===sel}" title="${esc(extremos(r.name).join(' a ')+', '+commodity(r.kind).name+', '+(r.model.id==='s253'?'eléctrico':'diésel'))}">${obj(signoCarga(r),26)}<b>${hacia(r.name)}</b><em>${distanceLabel(r.km,0)}</em><em>${travelTime(r.minutes)}</em></button>`},'es-tabla'):vacio('via','Sin vías de carga');
    pie=`${btn('freight-line','Otra ruta','','')}${sel?btn('freight-line','Crear servicio','',clave(sel),'primary'):''}`;
  }else if(tab==='hubs'){
    puntos=grandes.slice().reverse().map(h=>({id:h.id,accion:'place',c:coordinates(h),nombre:h.name+(h.linked?', '+num(h.trains)+' trenes por sentido':', sin conexión'),r:h.linked?4+Math.sqrt((h.trains||0)/max)*13:3.5,cls:h.linked?'':'suelto',rotulo:!movil&&grandes.indexOf(h)<11&&grandes.findIndex(q=>pueblo(q)===pueblo(h))===grandes.indexOf(h)?h.name.split(/\s*[·-]\s*/)[0]:'',izq:/^Barcelona/.test(h.name)}));
    lista=search+`<div id="default-find">${paginado('terminales',grandes,caben(258,44,3,4),h=>`<button type="button" class="es-corredor terminal" data-do="place" data-id="${esc(h.id)}"><b>${esc(limpio(h.name))}</b>${h.linked?barra((h.trains||0)/max)+`<em>${num(h.trains)}</em>`:`<em class="mal">Sin vía</em>`}</button>`,'es-tabla')}</div>`;
    pie=btn('freight-line','Crear servicio','','','primary');
  }else{
    if(!lines.length)puntos=grandes.filter(h=>h.linked).map(h=>({c:coordinates(h),nombre:h.name,r:4}));
    const mayor=Math.max(1,...lines.map(l=>l.stats?.tonnes||0));
    rutas=lines.filter(l=>l.plan?.ok).map(l=>({id:l.id,accion:'line',nombre:l.name,g:planGeometry(l.plan),elegida:!l.paused&&!l.blocked,ancho:3+5*(l.stats?.tonnes||0)/mayor}));
    lista=cifras([cifra('carga-toneladas',num(sim.expected.tonnes)+' t','Hoy'),cifra('contenedor',num(s.month.teu),'TEU este mes'),cifra('moneda',money(s.month.freight),'Portes este mes','','Portes')])+
      (lines.length?paginado('cargueros',lines,caben(262,48),l=>`<button type="button" class="es-corredor" data-do="line" data-id="${esc(l.id)}" title="${esc(l.paused?'En pausa':l.blocked||'En servicio')}">${obj(l.paused||l.blocked?'semaforo-rojo':'semaforo-verde',22,l.paused||l.blocked?'mal':'bien')}<b>${hacia(l.name)}</b><em>${num(l.stats?.tonnes||0)} t</em><em>${num(l.count)}</em></button>`,'es-tabla'):vacio('tren-carga','Aún no hay trenes'));
    pie=btn('freight-line','Crear servicio','','','primary');
  }
  return {title:'Mercancías',cover:true,content:`<div class="es-carga"><div class="es-lado-mapa">${mapaRed({rutas,puntos})}</div><section>${pestanas}<div class="es-carga-lista">${lista}</div><div class="es-acciones">${pie}</div></section></div>`,focus:{freight:true}};
}
// Una terminal: dónde está, cuánto mueve, a dónde llega y los trenes que salen hoy.
export function terminalSheet(g,n){
  const {sim,s}=g,stats=sim.ops.totals[n.id],lines=sim.ops.list.filter(l=>l.freight&&l.stations.includes(n.id));
  const jobs=sim.today.filter(t=>t.freight&&t.start+t.delay>=s.minute&&t.service.stations[t.back?t.service.stations.length-1:0]===n.id);
  const ady=sim.net.adjacent(n.id),direct=ady.filter(r=>r.to.startsWith('mg')),destinos=[...new Set(direct.map(q=>q.to))].map(id=>g.cat.node(id,s)).filter(Boolean).sort((a,b)=>(b.trains||0)-(a.trains||0));
  const nombre=t=>g.cat.name(t.service.stations[t.back?0:t.service.stations.length-1],s),max=Math.max(1,...destinos.map(h=>h.trains||0));
  const filas=jobs.slice(0,5).map(t=>({id:t.id,dep:t.start,delay:t.delay,destination:nombre(t),product:'Mercancías',number:t.number||t.service.id||'',platform:''}));
  return {title:limpio(n.name),overline:'',head:ib('focus-node','Centrar en el mapa','locate',n.id,'small'),focus:{ids:[n.id],freight:true},fit:()=>g.atlas.center(coordinates(n),42),
    content:`<div class="es-ficha de-terminal"><section class="es-ficha-foto"><div class="es-foto-grande">${situacion(n,700,destinos)}</div><div class="es-banda">${cifras([cifra('tren-carga',num(n.trains||0),'Demanda, en trenes por sentido','','Trenes al día'),cifra('carga-toneladas',num(stats?.tonnes||0)+' t','Toneladas al día en tus trenes','','Al día')])}<div class="es-acciones">${btn('freight-line','Crear servicio','',n.id,'primary')}${btn('build-from','Construir vía','',n.id)}</div></div></section>
      <section class="es-ficha-datos">${filas.length?`<div>${salidas({filas,filasVisibles:5,compacta:true,minuto:()=>g.s.minute,fecha:s.date,estacion:n.name,accion:'trip',clave:'carga-'+n.id})}</div>`:''}
      ${lines.length?`<div class="es-lineas">${lines.slice(0,8).map(l=>`<button type="button" data-do="line" data-id="${esc(l.id)}" style="--l:${color(l.color)}" title="${esc(l.name)}">${esc(l.id)}</button>`).join('')}</div>`:''}
      ${destinos.length?`<h3>Destinos posibles</h3><div class="es-tabla-sola">${paginado('destinos-'+n.id,destinos,filas.length||angosta()?4:8,h=>`<button type="button" class="es-corredor terminal" data-do="freight-line" data-id="${esc(n.id+','+h.id)}" title="${esc('Estudiar la ruta a '+h.name)}"><b>${esc(limpio(h.name))}</b>${barra((h.trains||0)/max)}<em>${num(h.trains||0)}</em></button>`,'es-tabla')}</div>`:vacio('via',ady.length?'Sin destinos directos':'Sin vía de acceso')}</section></div>`};
}
