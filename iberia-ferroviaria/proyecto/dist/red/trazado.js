import {file,clamp,coordinates,distance,lengths,pointAt,regionFor,project,mix,indexAt} from './geo.js';
import {planPoints,lineSlice} from './red.js';
import {ALTERNATIVES,COLORS,TYPES,standard} from './alineacion.js';
import {stationPlans,proposalNode,isNew,offset,bearing} from './accesos.js';
import {reportOf,openStudy,studyOptions,studyQuote,constraints,timeUsed} from './estudios.js';
import {budget} from './obras.js';
import {finder} from './paradas.js';
import {gaugeName,gaugeSize,powerName} from './material.js';
import {$,$$,icon,esc,ib,btn,row,tabs,sub,blurb,field,checked,selected,options,clock,readTime,date,money,signed,pct,num,short,setText,notice,progress,metric,ratio,pair,empty,color,disabled,labelMonth,distanceLabel,euro,initial,travelTime,signClass,toggle,saveFile} from './ui.js';

const letters='ABCDEFGHIJKLMNOP';
const keyName=id=>ALTERNATIVES.find(o=>o.id===id);
export const summaryName=r=>keyName(r.purpose)?.name||'Estudio';
const fresh=()=>({phase:'proposal',landMode:'auto',nodes:[],serial:0,stops:[],name:'',study:false,accelerate:false,speed:250,gauge:'std',power:'25kv',tracks:2,mixed:false,
  routes:[],chosen:0,stage:'start',progress:0,candidate:null,message:'',tab:'path',precision:false,adding:'end',overlay:'all',order:0});
const routeOf=w=>w.routes[w.chosen]||w.candidate;
const name=w=>w.name||w.nodes[0]?.name+' – '+w.nodes.at(-1)?.name;
function stopCount(w,route){
  return w.nodes.filter(isNew).length;
}
export function dispose(g){clearTimeout(g.workTimer);g.solver?.terminate();g.solver=null;g.work=null}
const recalc=(g,fit=false,precision=false,delay=35)=>{
  const w=g.work;if(!w)return;
  g.atlas.marker=null;
  clearTimeout(g.workTimer);g.solver?.postMessage({type:'cancel'});
  w.order=(g.orderId=(g.orderId||0)+1);
  if(!precision){w.routes=[];w.candidate=null}
  w.message='';w.precision=precision;w.progress=0;
  if(w.nodes.length<2){w.stage='start';return}
  w.stage='loading';
  if(fit)focus(g);
  const stations=stationPlans(g.sim.net,w.nodes,w),coordinatesList=stations.map(t=>t.point);
  const region=regionFor(coordinatesList[0]);
  if(!g.solver){
    g.solver=new Worker(file('red/obra-worker.js'),{type:'module'});
    g.solver.onmessage=({data})=>g.run(()=>received(g,data));
    g.solver.onerror=()=>{if(g.work)received(g,{id:g.work.order,stage:'error',message:'No se pudo iniciar el cálculo. Revisa la conexión y vuelve a intentarlo.'});
      g.solver?.terminate();g.solver=null};
  }
  g.workTimer=setTimeout(()=>{
    if(w!==g.work)return;
    const ground=g.atlas.surface.sheet?.ground;
    const preview=ground?.region===region?ground.info():null;
    const opts=standard(w);
    opts.stations=stations;
    g.solver.postMessage({id:w.order,points:coordinatesList,region,options:opts,preview,online:g.pref.online,precision,selected:w.chosen});
  },delay);
};
// Se propone la equilibrada salvo que otra alternativa cueste y tarde menos.
function recommended(routes){
  const valid=routes.filter(q=>q.valid),first=routes[0]?.valid?routes[0]:valid[0];
  if(!first)return 0;
  const better=valid.filter(q=>q.cost<first.cost&&q.minutes<=first.minutes);
  const value=q=>q.cost/first.cost+q.minutes/first.minutes;
  return routes.indexOf(better.sort((a,b)=>value(a)-value(b))[0]||first);
}
function received(g,data){
  const w=g.work;
  if(!w||w.order!==data.id)return;
  const stage=data.stage;
  if(data.warning)notice(data.warning,'warn');
  if(stage==='error'){
    w.message=data.message||'No se puede calcular esta combinación.';
  }
  if(data.routes){
    w.routes=data.routes;
    if(data.stage==='done'&&!w.manual)selectRoute(w,recommended(w.routes));
    w.stops=w.stops.filter(id=>routeOf(w)?.catchment?.stops.some(n=>n.id===id));
  }
  if(data.route)w.candidate=data.route;
  if(stage==='tiles'||stage==='profile')w.progress=data.done+' / '+data.total;
  w.stage=stage;if(stage==='done')keep(g);
  // Con las alternativas calculadas, la cámara se inclina para ver puentes y túneles sobre el monte.
  if(stage==='done'&&w.routes?.length&&!w.visto&&g.page?.kind==='build'){w.visto=true;focus(g)}
  if(g.page?.kind!=='build')return;
  if(stage==='tiles'||stage==='profile'||stage==='loading'){
    const el=$('#build-status');if(el)el.innerHTML=statusLine(g,w);
  }else if(!document.activeElement?.matches('[data-track=speed]:active'))g.render(true);
}
function focus(g){
  const w=g.work,r=routeOf(w);
  g.atlas.marker=null;
  const pts=w.routes?.length?w.routes.flatMap(o=>o.pts):r?r.pts:w.nodes.map(coordinates);
  if(!pts.length)return g.atlas.home();
  g.atlas.fit(pts,{maxScale:106,padding:g.mobile?27:74,pitch:w.routes?.length?.95:.6});
}
function focusData(g,w){
  const chosen=routeOf(w);
  const routes=w.routes.length?w.routes:chosen?[chosen]:[];
  const paths=routes.filter(r=>w.overlay==='all'||r===chosen||r.purpose===w.overlay).map(r=>{
    const i=ALTERNATIVES.findIndex(a=>a.id===r.purpose),main=r===chosen;
    return {main,reference:!main&&w.overlay===r.purpose,color:ALTERNATIVES[i]?.color||COLORS[0],paths:[r.pts],action:'alt',id:i,civil:main?r:null,dash:!r.valid?[4,4]:null};
  });
  const pins=w.nodes.map((node,i)=>({node,point:chosen?.markers?.[i]?chosen.pts[chosen.markers[i].index]:null,action:'waypoint',id:i,label:letters[i],color:i===0?'#62edd2':i===w.nodes.length-1?'#ffc069':'#fff7dd'}));
  if(chosen){
    const len=lengths(chosen.pts);
    for(const n of chosen.catchment?.stops||[]){
      if(!w.stops.includes(n.id))continue;
      pins.push({point:pointAt(chosen.pts,len,n.km/chosen.km*len.at(-1)),name:n.name,action:'station-work',id:n.id,soft:true,color:'#58b49a'});
    }
  }
  return {paths,pins,planning:true,freight:w.nodes.some(n=>n.cargo),ids:w.nodes.map(n=>n.id)};
}
const source=r=>{
  if(!r)return '';
  const s=r.survey||{};
  if(s.level==='native')return 'IGN, LiDAR 2 m, '+num(s.coverage,1)+' %';
  if(s.level==='mdt05')return 'IGN, perfil 5 m, '+num(s.coverage)+' %';
  if(s.level==='mdt02')return 'IGN MDT02, '+num(s.coverage||0)+' % del eje';
  return 'Atlas, malla de '+num(s.step||230)+' m';
};
function statusLine(g,w){
  if(w.nodes.length<2)return '';
  const r=routeOf(w),ready=w.stage==='done',error=w.stage==='error';
  const stage=({loading:'Leyendo el relieve…',coarse:'Primer cálculo del trazado…',sketch:'Comparando corredores…',atlas:'Afinando con datos del IGN…',tiles:'Terreno IGN, '+w.progress,
    detail:'Perfil IGN a '+(w.precision===2?'2':'5')+' m…',profile:(w.precision===2?'LiDAR 2 m':'Perfil 5 m')+', '+w.progress,done:source(r),error:'No se pudo calcular'})[w.stage];
  return `<span class="survey ${ready?'ready':error?'problem':'busy'}">${icon(ready?r?.survey.offline?'wifi-off':'circle-check':error?'triangle-alert':'loader-circle',15)}${esc(stage)}</span>
    ${r&&ready?ib('source-info','Detalle y resolución de los datos','info','','small'):''}`;
}
const studySpeed=w=>{
  const norm=standard(w);
  return `<div class="speed-study">
    <div class="flex split"><label for="design-speed"><b>Velocidad de diseño</b></label><output id="design-value">${num(w.speed)} km/h</output></div>
    <input type="range" min="60" max="350" value="${num(w.speed)}" step="5" data-track="speed" id="design-speed">
    <div class="speed-ticks">${[60,90,120,160,200,250,300,320,350].map(v=>`<button data-do="design-at" data-id="${v}" class="${v===w.speed?'active':''}">${v}</button>`).join('')}</div>
    <div class="smallprint" id="engineering">Radio objetivo ${num(norm.radius)} m, pendiente ≤ ${num(norm.grade)} ‰</div>
  </div>`;
};
const ordered=(w,g)=>`<ol class="order-stops design-nodes" style="--ink-line:#1a675f">${w.nodes.map((n,i)=>`<li class="order-stop"><i>${letters[i]}</i><span>
  <b>${esc(n.name)}</b><small>${i===0?'Origen':i===w.nodes.length-1?'Destino':'Paso obligado'}, ${isNew(n)?(n.confirmed?'Andén '+n.bearing+'°':'Nueva estación'):'red existente'}</small></span>
  ${stationPlans(g.sim.net,w.nodes,w)[i].editable?ib('axis-open','Orientar estación','compass',i,'small'):''}${i>0?ib('move-node','Colocar antes','arrow-up',i,'small'):''}${ib('drop-node','Quitar punto','x',i,'small')}</li>`).join('')}</ol>`;
// La referencia es solo una vista. Cambiarla no encarga otro cálculo, no
// altera las paradas y no asigna gasto. Al pulsar la línea de puntos se
// intercambian ambas propuestas y se mantiene el mismo par en el mapa.
function selectRoute(w,index){
  if(w.overlay===ALTERNATIVES[index]?.id&&w.chosen!==index)
    w.overlay=ALTERNATIVES[w.chosen].id;
  w.chosen=index;
}
function compareRoutes(g,w){
  const r=routeOf(w),ref=w.routes.find(t=>t.purpose===w.overlay&&t!==r);
  const items=[['all','Las cuatro alternativas'],['single','Solo la elegida'],
    ...ALTERNATIVES.filter(a=>a.id!==r.purpose).map(a=>[a.id,'Comparar con '+a.name])];
  const control=field('Ver en el mapa',`<select data-track="overlay">${options(items,w.overlay)}</select>`,'ev-map');
  if(!ref)return control;
  const price=p=>budget(g.s,p,w,stopCount(w,p));
  const a=price(r),b=price(ref);
  const key=p=>`<b style="--route-color:${keyName(p.purpose).color}">${esc(summaryName(p))}</b>`;
  const delta=(x,unit,n=1)=>signed(+x.toFixed(n),v=>num(v,n)+' '+unit);
  return `${control}<section class="ev-diff" aria-live="polite">
    <strong>${key(r)} frente a ${key(ref)}</strong>
    <div><span>Inversión</span><span>Trayecto</span><span>Riesgo</span>
      <b>${signed(+((a.total-b.total).toFixed(3)))}</b>
      <b>${delta(Math.round(r.minutes)-Math.round(ref.minutes),'min',0)}</b>
      <b>${delta((a.probability-b.probability)*100,'p. p.')}</b>
      <span>Longitud</span><span>Túnel</span><span>Viaducto</span>
      <b>${delta(r.km-ref.km,'km')}</b><b>${delta(r.tunnels-ref.tunnels,'km')}</b><b>${delta(r.bridges-ref.bridges,'km')}</b>
    </div>
    ${r.valid&&ref.valid?'':'<small>Al menos un trazado necesita revisión.</small>'}
  </section>`;
}
function routeCards(g,w){
  if(!w.routes.length)return '';
  return `<div class="alt-list">
    <div class="flex alt-head"><b>Alternativa</b><span>Viaje</span><span>Inversión</span><span>Entorno</span></div>
    ${w.routes.map((r,i)=>{
      const a=ALTERNATIVES[i],b=budget(g.s,r,w,stopCount(w,r));
      return `<button type="button" class="alt-choice ${w.chosen===i?'current':''}" data-do="alt" data-id="${i}" aria-pressed="${i===w.chosen}" title="${esc(a.description)}" style="--route-color:${a.color}">
        <span><b>${esc(a.name)}</b><small>${distanceLabel(r.km)}</small></span>
        <span>${travelTime(r.minutes)}<small>${num(r.tunnels)} km túnel</small></span><span>${money(b.total,0)}<small>${r.valid?'Riesgo '+pct(b.probability):'Revisar'}</small></span><span>${short(r.catchment.residents)}<small>hab.</small></span></button>`;
    }).join('')}
  </div>`;
}
export function profile(r,details=true){
  if(!r?.profile?.length)return '';
  const points=r.profile,w=328,h=100,x=k=>7+(k/r.km)*(w-14);
  const low=Math.min(r.min,...points.map(a=>a[2])),high=Math.max(r.max,...points.map(a=>a[2]));
  const range=Math.max(15,high-low),y=z=>h-13-(z-low)/range*(h-28);
  const path=axis=>points.map(([k,a,b],i)=>(i?'L':'M')+x(k).toFixed(1)+' '+y(axis===1?a:b).toFixed(1)).join('');
  const rails=['','',''];
  for(let i=1;i<points.length;i++){
    const [k,,z,t]=points[i],p=points[i-1];
    if(rails[t]!==undefined)rails[t]+='M'+x(p[0]).toFixed(1)+' '+y(p[2]).toFixed(1)+'L'+x(k).toFixed(1)+' '+y(z).toFixed(1);
  }
  return `<figure class="elevation"><svg class="profile-svg" viewBox="0 0 ${w} ${h}" ${details?`role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="${r.km}" aria-valuenow="0"`:'role="img"'} aria-label="Perfil de ${num(r.km)} kilómetros. Cotas entre ${num(low)} y ${num(high)} metros">
      ${[0,.25,.5,.75,1].map(f=>`<path d="M${x(f*r.km)} 12 V${h-10}" stroke="#cbd9d2" stroke-width=".7"/>`).join('')}
      <path d="${path(1)}L${w-7} ${h-12} L7 ${h-12}Z" fill="#c6d5bd" stroke="#68866e" stroke-width=".7" stroke-linejoin="round"/>
      <path d="${path(2)}" fill="none" stroke="#223743" stroke-linejoin="round" stroke-width="2.9"/>
      ${rails.map((d,i)=>d?`<path d="${d}" fill="none" stroke="${COLORS[i]}" stroke-linejoin="round" stroke-width="1.7"/>`:'').join('')}
      <text x="7" y="10">${num(high)} m</text><text x="7" y="${h-1}">${num(low)} m</text>
      <text x="${w-7}" y="${h-1}" text-anchor="end">${distanceLabel(r.km)}</text>
      <path id="profile-cursor" d="M0 6V${h-10}" stroke="#081e29" stroke-width="1.3" opacity="0"/>
    </svg>
    <figcaption class="legend-path">${['Superficie','Túnel','Viaducto'].map((t,i)=>`<span><i style="background:${COLORS[i]}"></i>${t} <b>${num([r.surface,r.tunnels,r.bridges][i],1)} km</b></span>`).join('')}</figcaption>
    ${details?'<output id="profile-report">Toca el perfil para ir al mapa. Usa las flechas para recorrer la vía.</output>':''}
    </figure>`;
}
const engineering=r=>`<div>${pair('Radio en planta',r.minRadius?num(r.minRadius)+' m':'Sin curva medible')}\n${pair('Pendiente máxima',num(r.maxGrade,1)+' ‰')}
  ${pair('Pendiente límite',num(r.grade)+' ‰')}\n${pair('Cota del terreno',num(r.min)+' – '+num(r.max)+' m')}
  ${pair('Superficie urbana',distanceLabel(r.urban))}${r.urbanBore?pair('Túnel urbano',distanceLabel(r.urbanBore)):''}\n${pair('Cobertura máxima de túnel',num(r.depth)+' m')}\n${pair('Viaducto más alto',num(r.height)+' m')}</div>`;
function structures(r){
  const list=r.structures.slice().sort((a,b)=>b.length-a.length);
  return list.length?`<div>${sub('Estructuras, '+list.length)}
    ${list.slice(0,40).map(s=>row('structure',r.structures.indexOf(s),initial(TYPES[s.type])+', '+distanceLabel(s.length,2),'PK '+num(s.from,2)+' – '+num(s.to,2)+', '+num(s.max)+' m de '+(s.type===1?'cobertura':'altura'),s.type===1?'tunnel':'milestone')).join('')}</div>`:'';
}
export const riskDetail=calc=>`<div class="stack tight">
  ${sub('Riesgo de sobrecoste',`<b class="warn">${pct(calc.probability,1)}</b>`)}
  ${calc.hazards.filter(h=>h.p>0).map(h=>`<div class="risk-slot"><span>${esc(h.name)}</span>${ratio(h.p,'gold',h.name)}<b>${pct(h.p,1)}</b></div>`).join('')}
  ${pair('Reserva orientativa',money(calc.riskReserve))}
  <small class="smallprint">Probabilidad simulada de uno o más imprevistos. Cada incidencia tiene una fase de obra y puede añadir costes y días de retraso.</small></div>`;
export const budgetDetail=calc=>`<div class="stack tight">
  ${sub('Plan de financiación')}
  <div>${pair('Presupuesto completo',money(calc.gross))}${pair('Aportación pública',pct(calc.subsidy))}${pair('Coste para la compañía',money(calc.total))}
    ${pair('Anticipo al firmar, 12 %',money(calc.deposit))}${pair('Pago mensual previsto',money(calc.monthly))}
    ${pair('Duración prevista',labelMonth(calc.duration))}${pair('Apertura estimada',date(calc.due,'month'))}</div></div>`;
function controls(w){
  return `<div class="stack">
    <div class="two">${field('Ancho de vía',`<select data-track="gauge">${options([['std','Internacional'],['ib','Ibérico'],['mixto','Mixto']],w.gauge)}</select>`)}
      ${field('Electrificación',`<select data-track="power">${options([['25kv','25 kV CA'],['3kv','3 kV CC'],['no','Sin catenaria']],w.power)}</select>`)}</div>
    ${tabs('n-tracks',[[1,'Vía única'],[2,'Vía doble']],w.tracks)}${toggle('mixed',w.mixed,'Viajeros y mercancías','Reduce la pendiente máxima a 15 ‰.','track')}
  </div>`;
}
function newStops(g,w,r){
  return '<div>'+sub('Estaciones y accesos')+r.markers.map(s=>pair(s.name+', PK '+num(s.km,1),num(s.bearing%180,1)+'°')).join('')+
    r.limits.filter(t=>t.limit<r.speed).map(t=>pair('PK '+num(t.from,1)+' – '+num(t.to,1),'R '+num(t.radius)+' m, '+t.limit+' km/h')).join('')+
    pair('Radio mínimo en plena vía',r.cruiseRadius?num(r.cruiseRadius)+' m':'Sin curva')+'</div>';
}
function sourceInfo(g){
  const w=g.work,r=routeOf(w);if(!r)return;
  const s=r.survey;
  g.modal('source-calc','Lectura del terreno',`<div class="stack">
    <b>${source(r)}</b>
    <p>La red se calcula con el modelo de elevación del atlas. Si hay conexión, se solicitan teselas del MDT02 del IGN, derivado del vuelo LiDAR del PNOA, a lo largo del corredor.</p>
    ${s.level==='mdt02'?`<div>${pair('Teselas disponibles',num(s.patches))}${pair('Paso más fino',num(s.finest)+' m')}\n${pair('Cobertura del eje',num(s.coverage)+' %')}</div>`:''}
    ${['native','mdt05'].includes(s.level)?pair('Muestras en el perfil',num(s.count)):''}
    ${s.level==='native'?`<div>${pair('Recortes de MDT02',num(s.patches))}${pair('Muestras sin dato fino',num(s.missing))}</div>`:''}
    ${!g.pref.online||s.offline?blurb('No se pudo completar el detalle en línea. Las zonas sin datos finos usan la malla local del atlas.','wifi-off','warn'):''}
    ${blurb('En corredores largos, la resolución varía con la extensión. Se refuerzan las zonas de túneles y viaductos con ventanas de 2 m. Puedes pedir el perfil MDT05 a 5 m o recorrer el eje entero con recortes del MDT02 a 2 m. Si faltan muestras, se usa el mejor relieve disponible en cada punto.','mountain')}
    <p class="smallprint">Son cálculos de simulación. El diseño no sustituye un proyecto de ingeniería ni un estudio geotécnico.</p></div>`);
}
const settings=w=>({...studyOptions(w),nodes:w.nodes.map(proposalNode),serial:w.serial,name:w.name});
function keep(g){
  const w=g.work;
  if(!w.studyId)g.s.proposal=w.nodes.length?settings(w):null;
  else{
    const t=reportOf(g.s,w.studyId);
    if(t)t.choice=studyOptions(w);
  }
  g.laterSave();
}
function updateProposal(g,fit=false){
  const w=g.work;
  w.phase='proposal';w.adding='end';w.tab='path';w.routes=[];w.candidate=null;
  keep(g);g.render(false);
  if(fit)focus(g);
}
function review(g,id){
  const item=reportOf(g.s,id);
  if(!item)throw Error('No se encuentra el estudio.');
  if(item.jobId)return g.do('project',item.jobId);
  dispose(g);
  g.work={...fresh(),...item.choice,nodes:item.nodes.map(proposalNode),name:item.name,studyId:id,phase:'waiting'};
  g.open('build');
}
export function dossiers(s){
  const list=s.studies.filter(t=>!t.jobId).reverse();
  if(!list.length)return '';
  const rowOf=t=>row('review-study',t.id,t.name,t.status==='pending'?'Entrega el '+date(t.due):t.status==='ready'?'Informe disponible, comparar trazados':'Alternativa cero, archivado',t.status==='pending'?'calendar-clock':'file-text');
  const inactive=list.filter(t=>!openStudy(t));
  return '<div>'+sub('Estudios de viabilidad')+list.filter(openStudy).map(rowOf).join('')+
    (inactive.length?'<details><summary>Archivados ('+inactive.length+')</summary>'+inactive.map(rowOf).join('')+'</details>':'')+'</div>';
}
const stepper=i=>`<div class="ev-steps">${['Propuesta','Estaciones','Estudio','Trazado'].map((t,j)=>`<span class="${i===j?'here':i>j?'past':''}"><b>${j+1}</b>${t}</span>`).join('')}</div>`;
function locate(g,index){
  const w=g.work,n=w.nodes[index],s=stationPlans(g.sim.net,w.nodes,w)[index];
  w.phase='sites';w.site=index;w.tool='move';n.bearing??=s.suggestion;
  g.folded=false;g.render(false);g.atlas.center(coordinates(n),g.mobile?173:260);
}
function axisFocus(w,s){
  const a=offset(s.point,s.bearing,-s.half),b=offset(s.point,s.bearing,s.half);
  return {planning:true,pins:[{point:s.point,name:s.name,label:letters[w.site],color:'#ffc069'}],
    paths:[{paths:[[offset(a,s.bearing,-400),offset(b,s.bearing,400)]],color:'#d68630',dash:[6,5]},
      {main:true,paths:[[a,b]],color:'#055e55'}]};
}
function rotate(g,deg,finish=true){
  const w=g.work,n=w.nodes[w.site];
  n.bearing=(Math.round(deg)+360)%180;n.confirmed=false;
  if(finish){keep(g);g.render(true)}
  else{
    setText($('#axis-angle'),n.bearing+'°');
    g.focus=axisFocus(w,stationPlans(g.sim.net,w.nodes,w)[w.site]);g.data();
  }
}
function planning(g,w){
  const t=reportOf(g.s,w.studyId);
  if(t?.status==='ready'){
    w.phase='report';recalc(g,true);return;
  }
  const slots=stationPlans(g.sim.net,w.nodes,w),sites=slots.filter(s=>s.editable);
  const fit=()=>w.nodes.length>1?focus(g):w.nodes.length?g.atlas.center(coordinates(w.nodes[0])):g.atlas.home();
  const base={cover:true,editing:true,overline:'Nueva infraestructura',head:ib('fit-work','Encuadrar propuesta','scan','','small'),fit,focus:focusData(g,w)};
  if(t){
    const archived=t.status==='archived';
    return {...base,title:archived?'Mantener la red actual':'Estudio en curso',
      content:`<div class="stack">${stepper(2)}<div class="ev-note"><b>${esc(t.name)}</b>${pair('Registro',date(t.start))}${pair('Estudio abonado',money(t.fee,3))}
        ${archived?pair('Expediente archivado',date(t.decision)):pair('Entrega',date(t.due,'long'))+ratio(timeUsed(g.s,t))}</div>
        ${blurb(archived?'No se ha reservado dinero para la obra. Puedes volver a consultar el informe.':'El Raíl publicará la entrega. Puedes seguir gestionando la red y recuperar este expediente en Obras.','calendar')}
        <div>${slots.map(s=>pair(s.name,num(s.bearing%180,1)+'°')).join('')}</div>
        ${btn('work-reset','Otra propuesta','plus','','wide')}</div>`,
      footer:archived?btn('reopen-study','Reabrir informe','file-text',t.id,'primary wide tall'):btn('skip','Avanzar a la entrega','calendar-clock',t.due,'primary wide tall')};
  }
  if(w.phase==='sites'){
    const s=slots[w.site],n=w.nodes[w.site];
    return {...base,title:'Emplazar estación',focus:axisFocus(w,s),fit:()=>g.atlas.center(s.point,210),
      content:`<div class="stack">${stepper(1)}<div class="ev-note"><b>${letters[w.site]}, ${esc(n.name)}</b>
        <small>${num(n.lat,4)}° N, ${num(Math.abs(n.lon),4)}° ${n.lon<0?'O':'E'}, ${s.half*2} m de andén</small></div>
        ${tabs('axis-tool',[['move','Mover','map-pin'],['turn','Orientar','rotate-cw']],w.tool)}
        <small>${w.tool==='move'?'Pulsa en el mapa para situar el centro del andén.':'Pulsa hacia donde debe apuntar la vía o ajusta el ángulo.'}</small>
        <div class="ev-axis"><div class="flex split"><label for="axis-slider">Azimut desde el norte</label><b id="axis-angle">${s.bearing}°</b></div>
        <input id="axis-slider" aria-label="Orientación del andén" type="range" min="0" max="179" value="${s.bearing}" data-track="bearing">
        <div class="flex split">${btn('axis-offset','−5°','','-5','tiny')}${btn('axis-auto','Alinear, '+s.suggestion+'°','compass','','tiny')}${btn('axis-offset','+5°','','5','tiny')}</div></div>
        ${pair('Giro de acceso',num(Math.max(s.angleIn,s.angleOut))+'°')+btn('axis-center','Centrar estación','crosshair','','wide')}</div>`,
      footer:`<div class="actions even">${btn('proposal','Volver','arrow-left')}${btn('axis-confirm','Fijar andén','check','','primary tall')}</div>`};
  }
  const valid=w.nodes.length>=2,problem=valid?constraints(slots):'';
  const missing=slots.findIndex(s=>s.editable&&!s.confirmed);
  const offer=studyQuote(g.s,w.nodes);
  let suggestions='';
  if(valid&&w.nodes.length<14){
    const key=JSON.stringify(w.nodes.map(coordinates));
    if(w.suggestionKey!==key){
      w.suggestionKey=key;
      w.nearby=g.cat.towns.catchment(w.nodes.map(coordinates)).stops.filter(q=>!w.nodes.some(n=>n.town===q.id)).slice(0,4);
    }
    if(w.nearby.length)suggestions=`<details><summary>Localidades intermedias</summary>${w.nearby.map(t=>row('work-point','in'+t.id,t.name,num(t.population)+' habitantes','circle-plus')).join('')}</details>`;
  }
  return {...base,title:'Propuesta de línea',
    content:`<div class="stack">${stepper(0)}${!w.nodes.length?dossiers(g.s):''}
      <div>${ordered(w,g)}${valid?`<div class="flex split work-toolbar">${btn('add-via',w.adding==='via'?'Marcando paso':'Añadir paso','map-pin-plus','','tiny')}${ib('work-reverse','Invertir sentido','arrow-up-down','','small')}${ib('work-reset','Limpiar propuesta','trash-2','','small')}</div>`:''}
      ${finder('work-point',{placeholder:!w.nodes.length?'Busca el origen…':w.nodes.length===1?'Busca el destino…':'Añade una localidad intermedia…'})}</div>
      ${!valid?blurb('Elige las cabeceras en el mapa o búscalas por nombre. En terreno libre puedes fundar una estación.','map-pin-plus'):''}
      ${suggestions}${problem?blurb(problem,'triangle-alert','warn'):''}
      ${valid?`<div class="ev-note">${pair('Distancia entre localidades',distanceLabel(offer.km))}${pair('Entrega estimada',date(offer.due))}${pair('Coste del estudio',money(offer.fee,3))}
        <small>${sites.length?'Orienta cada andén nuevo antes de encargar el estudio.':'Las cabeceras se enlazarán con las vías existentes.'}</small></div>`:''}
      ${studySpeed(w)}<details><summary>Vía y electrificación</summary>${controls(w)}</details>
      ${!valid?'<div>'+sub('Corredores de prueba')+[['leo,ovi','León – Oviedo'],['mad,vll','Madrid – Valladolid'],['sev,hue','Sevilla – Huelva']].map(([ids,title])=>row('example-work',ids,title,'Preparar propuesta','mountain')).join('')+'</div>':''}</div>`,
    footer:btn(missing>=0?'axis-open':'order-study',missing>=0?'Orientar estaciones':'Encargar estudio'+(valid?', '+money(offer.fee,3):''),missing>=0?'compass':'file-text',missing,'primary wide tall',disabled(!valid||!!problem))};
}
function order(g){
  const w=g.work,issue=constraints(stationPlans(g.sim.net,w.nodes,w),true);
  if(issue)throw Error(issue);
  const q=studyQuote(g.s,w.nodes);
  g.ask('Estudio de viabilidad','Se abonarán '+money(q.fee,3)+' por el estudio de '+name(w)+'. Entrega prevista el '+date(q.due,'long')+'. La obra se contratará por separado.','Encargar',()=>{
    const item=g.sim.requestStudy(w);
    g.changed(false);review(g,item.id);
  },false,'study');
}
function landPanel(r){
  const l=r.land;
  if(!l)return '';
  return `<details><summary>Suelo urbano, ${money(l.acquisition+l.protection)}</summary>
    ${pair('Ocupación permanente',num(l.area)+' m²')}${pair('Ocupación temporal',num(l.tempArea)+' m²')}${pair('Servidumbres',num(l.easement)+' m²')}
    ${pair('Adquisición e indemnizaciones',money(l.acquisition))}${pair('Protección y reposición',money(l.protection))}
    ${pair('Túnel urbano / falso túnel',distanceLabel(l.deepBore)+' / '+distanceLabel(l.openCut))}
    ${pair('Bocas urbanas',l.portals)}${pair('Plazo adicional incluido',labelMonth(l.months))}${pair('Riesgo urbano',pct(l.risk))}
    ${btn('land-info','Cómo se valora el suelo','info','','wide')}</details>`;
}
function benefit(w,r,calc){
  const residents=w.nodes.reduce((v,n)=>v+(n.population||0),0)+.16*r.catchment.residents;
  const riders=Math.round(residents*clamp(3-r.minutes/135,.35,2.4));
  const benefit=riders*r.km*.075/1e6*18.39;
  return `<details><summary>Demanda y alternativa cero</summary>
    ${pair('Viajes potenciales al año',num(riders))}${pair('Beneficio / inversión',num(benefit/calc.gross,2))}
    <small>Simulación de viajeros a 30 años, descontada al 3,5 %. Se estiman viajes según población y duración, con 0,075 € de beneficio social por viajero y km. Mantener la red evita esta inversión. El estudio ya está pagado.</small>
    ${btn('archive-study','Mantener la red actual','archive',w.studyId,'wide')}</details>`;
}
function build(g,p){
  const w=g.work??={...fresh(),...(g.s.proposal||{}),nodes:g.s.proposal?.nodes.map(proposalNode)||[]};
  if(w.phase!=='report'){
    const view=planning(g,w);
    if(view)return view;
  }
  const r=routeOf(w),ready=!!r&&w.routes.length===4;
  const choices=[['path','Trazado'],['details','Perfil y vía'],['cost','Presupuesto']];
  const body=[];
  body.push(tabs('work-tab',choices,w.tab));
  if(w.tab==='path'){
    body.push(studySpeed(w),field('Paso por zonas pobladas',`<select data-track="landMode">${options([['auto','Automático, coste y riesgo'],['acquire','Superficie, adquirir terrenos'],['tunnel','Priorizar soterramiento'],['avoid','Rodear núcleos urbanos']],w.landMode)}</select>`));
  }else if(w.tab==='details'){
    body.push(controls(w));
  }
  if(w.nodes.length>1)body.push(`<div class="flex split" id="build-status">${statusLine(g,w)}</div>`);
  if(w.message)body.push(blurb(w.message,'triangle-alert','warn'));
  if(w.tab==='path'&&ready)body.push(routeCards(g,w),compareRoutes(g,w),landPanel(r),benefit(w,r,budget(g.s,r,w,stopCount(w,r))));
  if(ready){
    const calc=budget(g.s,r,w,stopCount(w,r));
    if(!r.valid)body.push(...r.errors.map(e=>blurb(e,'triangle-alert','warn')));
    if(w.tab==='path'){
      body.push(`<div class="stack tight">
        <small class="smallprint">${esc(ALTERNATIVES[w.chosen].description)}</small>
        ${profile(r)}
        ${btn('work-tab','Vía, viaductos y paradas','layers-3','details','wide')}</div>`);
    }else if(w.tab==='details'){
      body.push(`<div>${sub(summaryName(r)+', '+distanceLabel(r.km))}${profile(r)}</div>`);
      body.push(engineering(r));
      body.push(...r.warnings.map(x=>blurb(x,'triangle-alert','warn')));
      if(g.pref.online){
        const plan=r.survey.native;
        if(w.precision&&['loading','detail','profile'].includes(w.stage)){
          body.push(btn('stop-refine','Cancelar estudio','x','','wide'));
        }else body.push(`<div class="stack tight">
          ${sub('Estudiar el eje elegido')}
          <div class="actions even">${btn('refine','Perfil a 5 m','mountain','','',disabled(w.stage!=='done'||r.survey.level==='mdt05'))}
            ${btn('native','LiDAR a 2 m','scan','','soft',disabled(w.stage!=='done'||r.survey.level==='native'&&r.survey.coverage===100))}</div>
          ${plan?`<small class="smallprint">El perfil LiDAR de 2 m consultará ${num(plan.tiles)} teselas del IGN, unos ${num(plan.bytes/1000000,1)} MB antes de usar la caché.</small>`:''}
          ${r.survey.level==='native'?`<small>${num(r.survey.count)} cotas a 2 m, cobertura del ${num(r.survey.coverage,1)} %</small>`:''}
        </div>`);
      }
      body.push(newStops(g,w,r),structures(r));
    }else{
      body.push(field('Nombre del proyecto',`<input type="text" data-work-name id="work-name" maxlength="72" value="${esc(w.name)}" placeholder="${esc(name(w))}">`));
      body.push(`<div>${sub('Coste de '+summaryName(r).toLocaleLowerCase('es'))}
        ${['Plataforma y vía','Energía y señalización','Túneles y viaductos','Suelo y movimiento de tierras','Proyecto y dirección'].map((title,i)=>pair(title,money(r.breakdown[i]))).join('')}
        ${pair('Estaciones y apeaderos',money(calc.stations))}</div>`);
      body.push(`<div>${toggle('study',w.study,'Sondeos geotécnicos','+2,5 % y dos meses más a cambio de menor riesgo.','track')}
        ${toggle('accelerate',w.accelerate,'Turnos adicionales','+13 % para reducir el plazo un 24 %. Aumenta el riesgo.','track')}</div>`);
      body.push(landPanel(r),benefit(w,r,calc),pair('Información pública hasta',date(calc.consultation)),budgetDetail(calc),riskDetail(calc));
      if(calc.adaptations)body.push(blurb('Se incluye '+money(calc.connections)+' para adaptar los andenes. Los trenes solo podrán continuar por vías de ancho compatible.'));
    }
  }else if(!r&&w.tab!=='path'&&w.nodes.length<2)body.push(btn('work-tab','Elegir cabeceras','arrow-left','path','wide primary'));
  const calc=ready?budget(g.s,r,w,stopCount(w,r)):null;
  const locked=!ready||!r.valid;
  const footer=`<div class="flex split build-actions">
    ${ib('revise-study','Nueva propuesta desde este estudio','pencil','','small')}
    ${calc?`<span class="cost-total"><small>${w.tab==='cost'?'Anticipo':'Tu inversión'}</small><b>${money(w.tab==='cost'?calc.deposit:calc.total,1)}</b></span>`:''}
    ${w.tab==='cost'?btn('contract-track','Contratar','hammer','','primary tall',disabled(locked)):btn('work-tab','Presupuesto','arrow-right','cost','primary tall',disabled(!ready))}
    </div>`;
  return {title:'Estudio de viabilidad',overline:w.nodes.length>1?num(w.speed)+' km/h, '+gaugeName(w.gauge)+', '+powerName(w.power):'Proyecto de infraestructura',
    head:ib('fit-work','Encuadrar trazados','scan','','small'),cover:true,editing:true,content:`<div class="stack">${body.join('')}</div>`,
    focus:focusData(g,w),footer,fit:()=>{if(w.nodes.length>1)focus(g);else if(!w.nodes.length&&g.atlas.cam.scale>3.7)g.atlas.home()},
    after:()=>bindProfile(g,r)};
}
export function bindProfile(g,r){
  const svg=$('.profile-svg');
  if(!svg||!r)return;
  const target=$('#profile-cursor'),report=$('#profile-report');
  const at=e=>clamp(((e.clientX-svg.getBoundingClientRect().left)/svg.getBoundingClientRect().width*328-7)/314,0,1);
  const cum=lengths(r.pts),indices=r.profile.map(p=>p[0]);
  const locate=v=>pointAt(r.pts,cum,v*cum.at(-1));
  let pos=0,keyboard=false;
  const show=v=>{
    pos=clamp(v,0,1);
    const km=r.km*pos,i=indexAt(indices,km),left=r.profile[i],right=r.profile[i+1];
    const t=clamp((km-left[0])/(right[0]-left[0]||1),0,1);
    const reportAt=k=>num(mix(left[k],right[k],t));
    const message='PK '+num(km,2)+', suelo '+reportAt(1)+' m, vía '+reportAt(2)+' m, '+TYPES[right[3]];
    target.setAttribute('transform','translate('+(7+314*pos)+' 0)');target.setAttribute('opacity','1');
    svg.setAttribute('aria-valuenow',String(+km.toFixed(3)));
    svg.setAttribute('aria-valuetext',message);
    setText(report,message);
    g.atlas.crosshair=locate(pos);g.atlas.trainFrame();
  };
  const clear=()=>{target.setAttribute('opacity','0');g.atlas.crosshair=null;g.atlas.trainFrame()};
  svg.addEventListener('pointermove',e=>{keyboard=false;show(at(e))});
  svg.addEventListener('pointerleave',()=>{if(!keyboard)clear()});
  svg.addEventListener('focus',()=>show(pos));
  svg.addEventListener('blur',()=>{keyboard=false;clear()});
  const zoom=()=>g.atlas.center(locate(pos),Math.max(14,g.atlas.cam.scale));
  svg.addEventListener('click',e=>{if(e.detail)show(at(e));zoom()});
  svg.addEventListener('keydown',e=>{
    const d=Math.min(.01,.1/r.km),keys={ArrowLeft:pos-d,ArrowRight:pos+d,ArrowUp:pos+d,ArrowDown:pos-d,Home:0,End:1,PageUp:pos+.1,PageDown:pos-.1};
    if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();zoom();return}
    if(!Object.hasOwn(keys,e.key))return;
    e.preventDefault();e.stopPropagation();keyboard=true;show(keys[e.key]);
  });
}
function nodeFor(g,id){
  const n=g.cat.node(id,g.s);
  if(!n)throw Error('No se ha encontrado esa ubicación.');
  return g.cat.terminal(n,g.s)||n;
}
function newNode(g,pt){
  const [lon,lat]=pt,w=g.work;
  if(lon< -19.1||lon>5||lat<26.8||lat>44.9||lat<34&&lat>30.1)throw Error('Marca un punto dentro del área de juego.');
  const ground=g.atlas.surface.sheet.ground;
  if(ground.flags(lon,lat)&4)throw Error('La estación debe estar en tierra. Acerca el mapa si estás en la costa.');
  const nearest=g.cat.towns.near(pt,9,1)[0],n=nearest?.row;
  const id='pt'+(++w.serial);
  return {id,kind:'site',name:n?n[0]+', nueva':'Estación '+w.serial,lon,lat,town:n?.[5],population:n?.[3]||1200};
}
function addNode(g,n){
  const w=g.work,points=w.nodes;
  if(points.length>=14)throw Error('Admite hasta doce estaciones intermedias.');
  n=proposalNode(n);
  if(points.some(q=>q.id===n.id||distance(coordinates(n),coordinates(q))<.21))throw Error('Separa los puntos de paso al menos 210 m.');
  if(points.length&&regionFor(coordinates(n))!==regionFor(coordinates(points[0])))throw Error('Elige dos cabeceras en la misma región.');
  const via=points.length>1;
  if(!points.length&&n.cargo)Object.assign(w,{power:'3kv',gauge:'ib',speed:120,tracks:1});
  if(via){
    const candidates=points.slice(0,-1).map((a,i)=>({i,dist:distance(coordinates(n),coordinates(a))+distance(coordinates(n),coordinates(points[i+1]))-distance(coordinates(a),coordinates(points[i+1]))}));
    const k=candidates.sort((a,b)=>a.dist-b.dist)[0].i;
    points.splice(k+1,0,n);
  }else points.push(n);
  w.adding='end';w.stops=[];w.tab='path';g.folded=false;
  updateProposal(g,points.length===2);
}
function openFrom(g,nodes=[]){
  if(g.work)g.solver?.postMessage({type:'cancel'});
  g.work=fresh();g.work.nodes=nodes.slice(0,14).map(proposalNode);
  if(nodes.some(n=>n.cargo))Object.assign(g.work,{power:'3kv',gauge:'ib',speed:120,tracks:1});
  keep(g);g.open('build');
}
export function tap(g,item,point){
  const w=g.work;
  if(w.phase==='sites'){
    const n=w.nodes[w.site];
    if(w.tool==='turn')rotate(g,bearing(coordinates(n),point));
    else{
      if(g.atlas.surface.sheet?.ground.flags(...point)&4)throw Error('Sitúa el andén en tierra.');
      n.home??=coordinates(n);
      if(distance(n.home,point)>12)throw Error('Sitúa la estación a menos de 12 km de la localidad.');
      [n.lon,n.lat]=point;n.confirmed=false;keep(g);g.render(true);
    }
    return;
  }
  if(w.phase==='waiting')return;
  if(item?.type==='alt'&&w.adding!=='via'){choose(g,item.id);return}
  if(item?.type==='station-work'){toggleStation(g,item.id);return}
  if(item?.type==='waypoint'){
    const n=w.nodes[+item.id];if(n)g.atlas.center(coordinates(n));return;
  }
  if(w.phase==='report')return;
  if(w.nodes.length>=2&&w.adding!=='via'&&!item?.node){
    notice('Para obligar al trazado a pasar por otro punto, elige «Añadir paso».','info','add-via','Añadir paso');
    return;
  }
  const n=item?.node?nodeFor(g,item.node.id):newNode(g,point);
  addNode(g,n);
}
export function tooltip(g,point){
  const w=g.work;
  if(!w)return '';
  if(w.nodes.length>=2&&w.adding!=='via')return '';
  const z=g.atlas.surface.raw(...project(point));
  return 'Nueva ubicación, '+num(z)+' m';
}
function changeSpeed(g,speed){
  const w=g.work;w.speed=clamp(speed,60,350);
  if(w.speed>200)w.power='25kv';
  if(w.speed>250&&w.gauge==='ib')w.gauge='std';
  keep(g);if(w.phase==='report')recalc(g,false,false,165);
}
export function input(g,el,value,finished){
  if(!g.work||g.page?.kind!=='build')return;
  const d=el.dataset,w=g.work;
  if(d.workName!==undefined){w.name=value;return true}
  if(!d.track)return;
  if(d.track==='bearing'){rotate(g,+value,finished);return true}
  if(d.track==='speed'){
    if(!finished){
      changeSpeed(g,value);
      const n=standard(w);setText($('#design-value'),num(n.speed)+' km/h');
      setText($('#engineering'),'Radio objetivo '+num(n.radius)+' m, pendiente ≤ '+num(n.grade)+' ‰');
      if($('#build-status'))$('#build-status').innerHTML=statusLine(g,w);
    }else{if(w.speed!==+value)changeSpeed(g,value);g.render()}
    return true;
  }
  if(finished){
    if(d.track==='overlay'){w.overlay=value;g.render(true);return true}
    w[d.track]=value;
    keep(g);if(w.phase==='report'&&!['study','accelerate'].includes(d.track))recalc(g);
    g.render();
  }
  return true;
}
function choose(g,index){
  const w=g.work;
  if(!w.routes[+index])return;
  if(+index!==w.chosen){
    if(w.precision&&w.stage!=='done')actions['stop-refine'](g);
    g.atlas.marker=null;w.stops=[];selectRoute(w,+index);w.manual=true;keep(g)}
  g.render();
}
function toggleStation(g,id){
  const w=g.work,n=routeOf(w)?.catchment?.stops.find(q=>String(q.id)===String(id));if(!n)return;
  if(w.stops.includes(n.id))w.stops=w.stops.filter(k=>k!==n.id);
  else{
    if(w.stops.length>=20)throw Error('Límite de veinte paradas intermedias.');
    w.stops.push(n.id);
  }
  g.render();
}
function authorize(g){
  const w=g.work,r=routeOf(w);
  if(!r?.valid||!w.routes.length)throw Error('Revisa el cálculo del trazado.');
  const calc=budget(g.s,r,w,stopCount(w,r));
  if(!g.s.unlimited&&calc.deposit>g.s.cash)throw Error('No hay saldo para el anticipo. Prueba otra alternativa o solicita crédito.');
  const incomplete=w.stage!=='done';
  const label=incomplete?'Tomar esta estimación':'Contratar obra';
  g.ask(label,'Aportarás '+money(calc.deposit)+' ahora y unos '+money(calc.monthly)+' al mes. Apertura prevista en '+date(calc.due,'month')+'. Probabilidad de sobrecoste del '+pct(calc.probability)+'. '+(incomplete?'Se fijará el cálculo actual del atlas sin esperar al resto de datos del IGN.':'Datos de terreno, '+source(r)+'.'),'Firmar',()=>{
    const job=g.sim.build(w,r);
    clearTimeout(g.workTimer);g.solver?.postMessage({type:'cancel'});g.work=null;
    g.changed(false);g.open('project',job.id,{reset:true});
    notice('Obra contratada. Avanza el calendario para ver las fases.','work','calendar','Calendario');
  },false,'works');
}
export function leavePanel(g,kind){
  if(kind==='build'&&g.atlas)g.atlas.crosshair=null;
}
export function tick(g,newDay){
  if(newDay&&g.page?.kind==='build'&&g.work?.phase==='waiting')g.render(true);
}
export const panels={build};
export const actions={
  'review-study':review,
  'order-study':order,
  'proposal':g=>updateProposal(g,true),
  'axis-open':(g,id)=>locate(g,+id),
  'axis-offset':(g,id)=>rotate(g,g.work.nodes[g.work.site].bearing+Number(id)),
  'axis-auto':g=>rotate(g,stationPlans(g.sim.net,g.work.nodes,g.work)[g.work.site].suggestion),
  'axis-center':g=>g.atlas.center(coordinates(g.work.nodes[g.work.site]),210),
  'axis-tool':(g,id)=>{g.work.tool=id;g.render()},
  'axis-confirm':g=>{
    const w=g.work,n=w.nodes[w.site];n.confirmed=true;
    const slots=stationPlans(g.sim.net,w.nodes,w),next=slots.findIndex(s=>!s.confirmed);
    if(next>=0){keep(g);locate(g,next);return}
    const issue=constraints(slots,true);
    if(issue){n.confirmed=false;throw Error(issue)}
    updateProposal(g,true);
  },
  'archive-study':(g,id)=>{g.sim.archiveStudy(id);g.changed(false);review(g,id)},
  'reopen-study':(g,id)=>{g.sim.archiveStudy(id,true);g.changed(false);review(g,id)},
  'revise-study':g=>openFrom(g,g.work.nodes),
  'build-from':(g,id)=>openFrom(g,[nodeFor(g,id)]),
  'build-line':g=>openFrom(g,g.line.draft.stations.map(k=>nodeFor(g,k))),
  'work-point':(g,id)=>addNode(g,nodeFor(g,id)),
  'example-work':(g,id)=>openFrom(g,id.split(',').map(k=>nodeFor(g,k))),
  'work-tab':(g,id)=>{g.work.tab=id;g.render(false)},
  'fit-work':focus,
  'source-info':sourceInfo,
  'work-reset':g=>openFrom(g),
  'design-at':(g,id)=>{changeSpeed(g,+id);g.render()},
  'add-via':g=>{const w=g.work;if(!w)return;w.adding=w.adding==='via'?'end':'via';w.tab='path';g.render(false)},
  'move-node':(g,id)=>{const a=g.work.nodes,n=a.splice(+id,1)[0];a.splice(+id-1,0,n);updateProposal(g)},
  'drop-node':(g,id)=>{g.work.nodes.splice(+id,1);updateProposal(g)},
  'undo-build':g=>{g.work.nodes.pop();updateProposal(g)},
  'work-reverse':g=>{g.work.nodes.reverse();updateProposal(g)},
  'n-tracks':(g,id)=>{g.work.tracks=+id;keep(g);if(g.work.phase==='report')recalc(g);g.render()},
  'station-work':(g,id)=>toggleStation(g,id),
  'refine':g=>{recalc(g,false,1);g.render()},
  'native':g=>{recalc(g,false,2);g.render()},
  'stop-refine':g=>{
    clearTimeout(g.workTimer);g.solver?.postMessage({type:'cancel'});
    const w=g.work;w.order=g.orderId=1+(g.orderId||0);
    w.stage='done';w.precision=false;w.progress=0;g.render();
  },
  'alt':(g,id)=>choose(g,id),
  'structure':(g,id)=>{
    const r=g.page.kind==='build'?routeOf(g.work):g.s.jobs.find(j=>j.id===g.page.id)?.route;
    const bridge=r?.structures[Number(id)];if(bridge)g.showWork(lineSlice(r,bridge.from,bridge.to),bridge);
  },
  'contract-track':authorize
};
