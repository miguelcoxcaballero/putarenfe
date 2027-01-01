import {commodity} from './logistica.js';
import {planGeometry} from './red.js';
import {mapita,ficha,galeria} from './ventanas.js';
import {coordinates} from './geo.js';
import {STOCK} from './material.js';
import {esc,btn,icon,blurb,metric,sub,empty,row,tabs,money,num,travelTime,clock,distanceLabel} from './ui.js';

const tag=title=>`<span class="tag">${esc(title)}</span>`;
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
export function cargoPanel(g,p,search){
  const {sim,cat,s}=g,tab=p.tab||'offers';
  const lines=sim.ops.list.filter(l=>l.freight),serving=lines.filter(l=>!l.blocked&&!l.paused);
  const hubs=cat.terminals;
  const menu=tabs('freight-tab',[['offers','Corredores'],['hubs','Terminales'],['trains','Servicios']],tab);
  const body=[menu];
  if(tab==='offers'){
    body.push(`<button data-do="model" data-id="s253" class="career-hero freight-cover">
      ${g.photos.image('train-photos/253',s.date,'S-253 con plataformas','',true)}
      <span><small>12 plataformas · 36 TEU</small><b>Trenes de carga</b></span>${icon('box',21)}</button>`);
    body.push(`<div>${sub('Corredores propuestos')}
      ${suggest(g).length?galeria(suggest(g).map(q=>ficha({accion:'freight-line',id:q.key+'|'+q.kind+'|'+q.model.id,titulo:q.name,imagen:mapita(planGeometry(q.plan),{color:'#d8a24a'}),
        marca:distanceLabel(q.km,0),nota:commodity(q.kind).name+', '+travelTime(q.minutes)+', '+(q.model.id==='s253'?'eléctrico':'diésel')})),'chica'):
        empty('Faltan datos de la red','Vuelve a abrir la partida para descargar la cartografía de carga.','triangle-alert')}</div>`);
    body.push(blurb('El mercado, las tarifas y los horarios son simulados. Las vías proceden de cartografía ferroviaria. Algunas instalaciones se representan por el haz de vías más próximo.','info'));
  }else if(tab==='hubs'){
    body.push(search);
    body.push(`<div>${sub('Puntos de carga',tag(num(hubs.length)))}
      ${hubs.slice().sort((a,b)=>a.name.localeCompare(b.name,'es')).map(h=>row('place',h.id,h.name,
        h.linked?'Demanda de referencia · '+num(h.trains)+' trenes por sentido':'Pendiente de conexión','container',
        sim.ops.totals[h.id]?.tonnes?tag(num(sim.ops.totals[h.id].tonnes)+' t'):'' )).join('')}</div>`);
  }else{
    body.push(`<div class="metrics">${metric('En servicio',num(serving.length),'Líneas de carga')}
      ${metric('Hoy',num(sim.expected.tonnes)+' t','Estimación neta')}
      ${metric('Este mes',num(s.month.teu)+' TEU',num(s.month.tonnes)+' t netas')}
      ${metric('Portes',money(s.month.freight),'Este mes')}</div>`);
    body.push(`<div>${sub('Servicios de carga')}
      ${lines.map(l=>row('line',l.id,l.name,l.paused?'En pausa':l.blocked||num(l.stats.tonnes)+' t/día · '+num(l.count)+' por sentido',
        'route',tag(STOCK[l.model].name))).join('')||empty('No hay líneas de carga','Puedes probar un itinerario en Corredores y ajustar su horario.','container')}</div>`);
  }
  return {title:'Mercancías',cover:true,content:`<div class="stack">${body.join('')}</div>`,
    footer:btn('freight-line','Nuevo servicio de carga','plus','','primary tall wide'),focus:{freight:true}};
}
export function terminalSheet(g,n){
  const {sim,s}=g;
  const stats=sim.ops.totals[n.id];
  const lines=sim.ops.list.filter(l=>l.freight&&l.stations.includes(n.id));
  const jobs=sim.today.filter(t=>t.freight&&t.start+t.delay>=s.minute&&
    t.service.stations[t.back?t.service.stations.length-1:0]===n.id);
  const direct=sim.net.adjacent(n.id).filter(r=>r.to.startsWith('mg'));
  const connected=new Set(direct.map(q=>q.to));
  return {title:n.name,overline:'Terminal de mercancías',cover:true,focus:{ids:[n.id],freight:true},fit:()=>g.atlas.center(coordinates(n),42),
    content:`<div class="stack">
    <div class="metrics">${metric('Carga prevista',num(stats?.tonnes||0)+' t','Entradas y salidas por día')}
      ${metric('Demanda',num(n.trains)+' trenes','Por sentido · estimación')}</div>
    ${!sim.net.adjacent(n.id).length?blurb('No hay una vía de acceso disponible en el mapa. Puedes proyectar el enlace desde aquí.','train-track','warn'):''}
    ${lines.length?`<div>${sub('Servicios de carga')}${lines.map(l=>row('line',l.id,l.name,l.paused?'En pausa':l.blocked||commodity(l.cargo).name,'container')).join('')}</div>`:''}
    ${jobs.length?`<div>${sub('Salidas de hoy')}
      ${jobs.slice(0,10).map(t=>row('trip',t.id,clock(t.start)+' · '+g.cat.name(t.service.stations[t.back?0:t.service.stations.length-1],s),
        num(t.tonnes)+' t · '+num(t.teu)+' TEU','clock',t.delay?tag('+'+t.delay+' min'):'')).join('')}</div>`:''}
    ${connected.size?`<div>${sub('Estudiar un corredor')}\n${[...connected].map(id=>g.cat.node(id,s))
      .sort((a,b)=>b.weight-a.weight).slice(0,8).map(h=>row('freight-line',n.id+','+h.id,h.name,
      'Por vía ibérica · '+(direct.some(e=>e.to===h.id&&e.e.e==='3kv')?'3 kV':'diésel'),'route')).join('')}</div>`:''}
    <p class="smallprint">Punto de intercambio simulado sobre cartografía de la zona. La capacidad comercial es una estimación del juego. Las maniobras de tracción auxiliar se incluyen en el coste.</p></div>`,
    footer:`<div class="actions even">${btn('freight-line','Nuevo porte','container',n.id,'primary tall')}${btn('build-from','Construir vía','train-track',n.id,'tall')}</div>`};
}
