import {file,clamp,coordinates,distance,lengths,pointAt,regionFor,project,mix,indexAt} from './geo.js';
import {planPoints,lineSlice} from './red.js';
import {ALTERNATIVES,COLORS,TYPES,standard} from './alineacion.js';
import {stationPlans,proposalNode,isNew,offset,bearing} from './accesos.js';
import {reportOf,openStudy,studyOptions,studyQuote,constraints,timeUsed} from './estudios.js';
import {budget} from './obras.js';
import {obj,fichero} from './piezas.js';
import {mapita} from './ventanas.js';
import {fotoVia,seccion,regla,posicion,trenPara,animaBrujula,brujula,reparto,cifra,boton,hojas,contrato,fotoFase,mes,dura,corto} from './dibujos-obra.js';
import {finder} from './paradas.js';
import {gaugeName,gaugeSize,powerName} from './material.js';
import {$,$$,icon,esc,ib,btn,row,tabs,sub,blurb,field,checked,selected,options,clock,readTime,date,money,signed,pct,num,short,setText,notice,progress,metric,ratio,pair,empty,color,disabled,labelMonth,distanceLabel,euro,initial,travelTime,signClass,toggle,saveFile} from './ui.js';

const letters='ABCDEFGHIJKLMNOP';
const keyName=id=>ALTERNATIVES.find(o=>o.id===id);
export const summaryName=r=>keyName(r.purpose)?.name||'Estudio';
const fresh=()=>({phase:'proposal',landMode:'auto',nodes:[],serial:0,stops:[],name:'',study:false,accelerate:false,speed:250,gauge:'std',power:'25kv',tracks:2,mixed:false,
  routes:[],chosen:0,stage:'start',progress:0,candidate:null,message:'',tab:'path',precision:false,adding:'end',overlay:'all',order:0});
const routeOf=w=>w.routes[w.chosen]||w.candidate;
const name=w=>w.name||corto(w.nodes[0]?.name)+' - '+corto(w.nodes.at(-1)?.name);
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
  const paths=routes.filter(r=>w.overlay!=='single'||r===chosen).map(r=>{
    const i=ALTERNATIVES.findIndex(a=>a.id===r.purpose),main=r===chosen;
    return {main,color:ALTERNATIVES[i]?.color||COLORS[0],paths:[r.pts],action:'alt',id:i,civil:main?r:null,dash:!r.valid?[4,4]:null};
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
  return ready?'':`<span class="survey ${error?'problem':'busy'}">${esc(stage)}</span>`;
}
// Coste por kilómetro de plataforma y vía, el mismo que aplica el cálculo del trazado.
const porKm=q=>(3.25+(q.speed/130)**2*.82+(q.power==='no'?.62:q.power==='3kv'?1.24:1.75)+(q.gauge==='mixto'?1.15:0)+(q.speed>200?1.18:.45))*(+q.tracks===1?.68:1);
// Viaje y coste a la velocidad elegida. Con informe se parte del trazado calculado. Sin él, de la distancia en línea recta.
function estima(g,w){
  if(w.nodes.length<2)return null;
  const n=standard(w),viaje=km=>km/(n.speed*.7)*60+n.speed/90,r=routeOf(w);
  if(r&&w.routes.length===4)w.ultimo={...standard(r),km:r.km,minutos:r.minutes,coste:budget(g.s,r,w,stopCount(w,r)).gross};
  const u=w.phase==='report'&&w.ultimo;
  if(u)return {min:u.minutos+viaje(u.km)-(u.km/(u.speed*.7)*60+u.speed/90),coste:Math.max(1,u.coste+1.14*u.km*(porKm(n)-porKm(u)))};
  const km=studyQuote(g.s,w.nodes).km*1.13;return {min:viaje(km),coste:1.14*km*(porKm(n)+.52+5.5*n.speed/250)};
}
const efecto=e=>e?`<span title="Tiempo de viaje">${obj('cronometro',24)}<b>${travelTime(e.min)}</b></span><span title="Coste total aproximado">${obj('moneda',24)}<b>${money(Math.round(e.coste/10)*10,0)}</b></span>`:'';
const studySpeed=(w,g)=>{
  const carga=w.nodes.some(q=>q.cargo);
  return `<section class="ob-velocidad speed-study"><div class="ob-tren-foto" id="ob-tren-veloz">${g.photos.image(trenPara(w.speed,carga),g.s.date,'')}</div>
    <div class="ob-valor"><output id="design-value" for="design-speed">${num(w.speed)}</output><small>km/h</small><div class="ob-efecto" id="engineering">${efecto(estima(g,w))}</div></div>${regla(w.speed)}</section>`;
};
const FILAS=5;
// El recorrido como esquema de línea: círculos en orden, distancia entre ellos y andén por orientar.
function ordered(w,g){
  const planes=stationPlans(g.sim.net,w.nodes,w),n=w.nodes.length,total=Math.ceil(n/FILAS),h=w.lista=clamp(w.lista||0,0,Math.max(0,total-1)),c=w.nodes.map(coordinates);
  return `<ol class="ob-puntos design-nodes">${w.nodes.map((q,i)=>i<h*FILAS||i>=(h+1)*FILAS?'':`<li class="${i===0||i===n-1?'extremo':''}" title="${isNew(q)?'Estación nueva':'Estación existente'}"><i>${letters[i]}</i><b>${esc(corto(q.name))}</b>
    ${planes[i].editable?`<button type="button" class="ob-orientar ${q.confirmed?'listo':''}" data-do="axis-open" data-id="${i}" aria-label="Orientar el andén de ${esc(q.name)}">${q.confirmed?num(planes[i].bearing)+'°':'Orientar'}</button>`:''}
    ${i>0&&n>2?ib('move-node','Colocar antes','arrow-up',i,'small'):''}${ib('drop-node','Quitar punto','x',i,'small')}${i<n-1?`<small>${distanceLabel(distance(c[i],c[i+1]),0)}</small>`:''}</li>`).join('')}</ol>${hojas('ob-lista',h,total)}`;
}
// El mapa enseña los cuatro trazados o solo el elegido. Es una vista: no encarga
// otro cálculo ni altera las paradas.
function selectRoute(w,index){w.chosen=index}
// Tiempo frente a coste: cada trazado es un punto. Abajo a la izquierda está lo mejor.
function nube(w,planes){
  const R=w.routes,X=R.map(r=>r.minutes),Y=planes.map(b=>b.gross),rango=v=>{const a=Math.min(...v),b=Math.max(...v),m=Math.max((b-a)*.22,b*.02,1);return [a-m,b+m]};
  const [x0,x1]=rango(X),[y0,y1]=rango(Y),x=v=>52+(v-x0)/(x1-x0)*240,y=v=>266-(v-y0)/(y1-y0)*240;
  const tic=(a,b,n)=>{const p=(b-a)/n,e=10**Math.floor(Math.log10(p)),q=[1,2,5,10].map(k=>k*e).find(k=>k>=p),l=[];for(let v=Math.ceil(a/q)*q;v<=b;v+=q)l.push(v);return l};
  return `<svg class="ob-nube" viewBox="0 0 300 300" role="img" aria-label="Coste y tiempo de los cuatro trazados">
    ${tic(y0,y1,5).map(v=>`<path d="M52 ${y(v).toFixed(1)}H292" class="g"/><text x="45" y="${(y(v)+5).toFixed(1)}" text-anchor="end">${num(v)}</text>`).join('')}${tic(x0,x1,4).map(v=>`<path d="M${x(v).toFixed(1)} 266v5" class="e"/><text x="${x(v).toFixed(1)}" y="287" text-anchor="middle">${num(v)}</text>`).join('')}
    <path d="M52 14V266H292" class="e"/><text x="292" y="258" text-anchor="end" class="u">minutos</text><text x="59" y="24" class="u">M€</text>
    ${R.map((r,i)=>[i,`<circle cx="${x(X[i]).toFixed(1)}" cy="${y(Y[i]).toFixed(1)}" r="${i===w.chosen?11:8}" fill="${ALTERNATIVES[i].color}" ${i===w.chosen?'stroke="#35062c" stroke-width="3"':''}/>`]).sort((a,b)=>(a[0]===w.chosen)-(b[0]===w.chosen)).map(q=>q[1]).join('')}</svg>`;
}
// Los cuatro trazados en una tabla. El mejor de cada columna va en verde. «Tu parte» es lo que no paga el Estado.
function routeCards(g,w){
  if(!w.routes.length)return '';
  const planes=w.routes.map(r=>budget(g.s,r,w,stopCount(w,r))),val=w.routes.map((r,i)=>[Math.round(r.minutes),planes[i].gross,planes[i].total]),ok=w.routes.map(r=>r.valid);
  const mejor=[0,1,2].map(k=>Math.min(...val.filter((_,i)=>ok[i]).map(v=>v[k])));
  return `<div class="alt-list ob-tabla"><div class="cab" aria-hidden="true"><span></span><span>Viaje</span><span>Coste total</span><span>Tu parte</span></div>${w.routes.map((r,i)=>{
    const a=ALTERNATIVES[i],yo=i===w.chosen,c=(k,t,u)=>`<span class="${ok[i]&&val[i][k]===mejor[k]?'mejor':''}"><strong>${t}</strong> <small>${u}</small></span>`;
    return `<button type="button" class="alt-choice ${yo?'current':''} ${r.valid?'':'mala'}" data-do="alt" data-id="${i}" aria-pressed="${yo}" title="${esc(r.valid?a.description:r.errors[0]||'Hay que revisarla')}" aria-label="${esc(a.name+', '+travelTime(r.minutes)+', '+money(val[i][1],0)+', tu parte '+money(val[i][2],0)+(r.valid?'':', hay que revisarla'))}" style="--c:${a.color}"><b>${esc(a.name)}</b>${c(0,num(val[i][0]),'min')}${c(1,num(val[i][1]),'M€')}${c(2,num(val[i][2]),'M€')}</button>`}).join('')}</div>`;
}
// Perfil longitudinal: terreno, rasante, túneles por debajo y pilas bajo los viaductos.
const PX0=44,PH=190;
// Las tres obras mayores llevan número, el mismo en el perfil y en la tabla.
export function nombra(g,r,l){
  const cum=lengths(r.pts);
  return l.map(q=>({...q,nombre:(q.type===1?'Túnel de ':'Viaducto de ')+(g.cat.towns.near(pointAt(r.pts,cum,(q.from+q.to)/2/r.km*cum.at(-1)),30,1)[0]?.row[0]||'paso')}));
}
export const mayores=(r,n=3)=>(r?.structures||[]).map((q,i)=>({...q,i})).sort((a,b)=>b.length-a.length).slice(0,n);
export function profile(r,details=true,PW=420,marcas=[],E=0){
  const PX1=PW-8;
  if(!r?.profile?.length)return '';
  const pts=r.profile,x=k=>PX0+(k/r.km)*(PX1-PX0),low=Math.min(r.min,...pts.map(a=>a[2])),high=Math.max(r.max,...pts.map(a=>a[2])),range=Math.max(15,high-low),y=z=>138+E-(z-low)/range*(118+E);
  const f=v=>v.toFixed(1),linea=eje=>pts.map((p,i)=>(i?'L':'M')+f(x(p[0]))+' '+f(y(p[eje]))).join(''),tramos=[];
  for(let i=1;i<pts.length;i++){const t=pts[i][3]||0,u=tramos.at(-1);if(u&&u.t===t)u.p.push(pts[i]);else tramos.push({t,p:[pts[i-1],pts[i]]})}
  const via=q=>q.p.map((p,i)=>(i?'L':'M')+f(x(p[0]))+' '+f(y(p[2]))).join(''),cum=pts.map(p=>p[0]);
  const en=k=>{const i=indexAt(cum,k),a=pts[i],b=pts[i+1]||a,t=clamp((k-a[0])/(b[0]-a[0]||1),0,1);return [mix(a[1],b[1],t),mix(a[2],b[2],t)]};
  const pilas=q=>{const a=x(q.p[0][0]),b=x(q.p.at(-1)[0]),n=Math.max(1,Math.round((b-a)/7));let d='';for(let i=0;i<n;i++){const px=a+(i+.5)*(b-a)/n,[s,v]=en((px-PX0)/(PX1-PX0)*r.km);if(y(s)-y(v)>1.5)d+=`M${f(px)} ${f(y(v))}V${f(y(s)+1)}`}return d};
  const paso=[1,2,5,10,20,25,50,100,200].find(k=>r.km/k<=PW/68)||500,cotas=[low,(low+high)/2,high],km=Array.from({length:Math.floor(r.km/paso)+1},(_,i)=>i*paso).filter(k=>x(k)<PX1-26||k===0);
  // Los números vecinos se apartan para no montarse.
  const sitios=marcas.map((m,i)=>({m,i,mx:(m.from+m.to)/2,px:clamp(x((m.from+m.to)/2),PX0+12,PX1-12)})).sort((a,b)=>a.px-b.px);
  sitios.forEach((q,i)=>{if(i&&q.px<sitios[i-1].px+25)q.px=sitios[i-1].px+25});
  for(let i=sitios.length-1,t=PX1-12;i>=0;t=sitios[i--].px-25)sitios[i].px=Math.min(sitios[i].px,t);
  return `<figure class="elevation ob-perfil"><svg class="profile-svg" viewBox="0 0 ${PW} ${PH+E}" ${details?`role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="${r.km}" aria-valuenow="0"`:'role="img"'} aria-label="Perfil longitudinal, ${num(r.km)} kilómetros, entre ${num(low)} y ${num(high)} metros">
      ${cotas.map(z=>`<path d="M${PX0} ${f(y(z))}H${PX1}" class="g"/><text x="${PX0-6}" y="${f(y(z)+5)}" text-anchor="end">${num(z)}</text>`).join('')}
      <path d="${linea(1)}V${152+E}H${PX0}Z" fill="#d3c3a8"/><path d="${linea(1)}" fill="none" stroke="#8b7556" stroke-width="1.2"/>
      <path d="${tramos.filter(q=>q.t===2).map(pilas).join('')}" stroke="#a8650a" stroke-width="1.6"/>
      <path d="${tramos.filter(q=>q.t===1).map(via).join('')}" fill="none" stroke="#2a0c25" stroke-width="6"/><path d="${linea(2)}" fill="none" stroke="#e14924" stroke-width="2"/>
      <g class="bandas">${tramos.map(q=>`<path d="M${f(x(q.p[0][0]))} ${158+E}H${f(x(q.p.at(-1)[0]))}" stroke="${q.t===1?'#2a0c25':q.t===2?'#a8650a':'#d3c3a8'}"/>`).join('')}</g>
      ${km.map(k=>`<path d="M${f(x(k))} ${163+E}v5" class="e"/><text x="${f(x(k))}" y="${183+E}" text-anchor="middle">${num(k)}</text>`).join('')}<text x="${PX1}" y="${183+E}" text-anchor="end">km</text>
      ${(r.markers||[]).map((m,i)=>`<path d="M${f(x(m.km))} ${f(y(en(m.km)[1]))}V${f(y(en(m.km)[1])-15)}" stroke="#35062c" stroke-width="1.4"/><text x="${f(clamp(x(m.km),PX0+5,PX1-5))}" y="${f(Math.max(13,y(en(m.km)[1])-19))}" text-anchor="middle" class="letra">${letters[i]||''}</text>`).join('')}
      <path id="profile-pieza" d="M0 12V${163+E}H1V12z" fill="#e14924" opacity="0"/>
      ${sitios.map(({m,px,mx,i})=>{const [s,v]=en(mx),abajo=m.type===1,py=abajo?Math.min(148+E,y(v)+27):Math.max(14,y(v)-24);return `<g class="marca"><path d="M${f(px)} ${f(py)}L${f(x(mx))} ${f(y(v))}" stroke="${abajo?'#2a0c25':'#a8650a'}" stroke-width="1.4"/><circle cx="${f(px)}" cy="${f(py)}" r="11" fill="${abajo?'#2a0c25':'#a8650a'}"/><text x="${f(px)}" y="${f(py+5)}" text-anchor="middle">${m.num||i+1}</text></g>`}).join('')}
      <path id="profile-cursor" d="M0 10V${163+E}" stroke="#35062c" stroke-width="1.4" opacity="0"/></svg>
    <figcaption>${[['#d3c3a8','Superficie',r.surface],['#2a0c25','Túnel',r.tunnels],['#a8650a','Viaducto',r.bridges]].map(([c,t,v])=>`<span><i style="background:${c}"></i>${t}<b>${num(v,v<10?1:0)} km</b></span>`).join('')}</figcaption>
    ${details?'<output id="profile-report" aria-live="off"></output>':''}</figure>`;
}
// Tabla de obras con cabecera. Al pasar por una fila se señala en el perfil y en el mapa.
export const piezas=(lista,accion,numero=true)=>`<div class="ob-tabla piezas"><div class="cab" aria-hidden="true"><span></span><span></span><span>largo</span><span>alto o fondo</span></div>${lista.map((q,i)=>`<button type="button" data-do="${accion}" data-id="${q.i}" data-pieza="${q.i}" title="Ver en el mapa" style="--c:${q.type===1?'#2a0c25':'#a8650a'}">${numero?`<i>${q.num||i+1}</i>`:obj(q.type===1?'tunel':'viaducto',22)}<b>${esc(q.nombre||(q.type===1?'Túnel':'Viaducto'))}</b><span>${distanceLabel(q.length,1)}</span><span>${num(q.max)} m</span></button>`).join('')}</div>`;
// Riesgo de sobrecoste: la cifra grande y lo que aporta cada causa.
export const riskDetail=calc=>{const max=Math.max(.01,...calc.hazards.map(h=>h.p));
  return `<div class="ob-riesgo"><div class="ob-total"><b>${pct(calc.probability)}</b><small>riesgo de sobrecoste</small></div><div class="ob-barras">${[...calc.hazards].sort((a,b)=>b.p-a.p).map(h=>`<div><span>${esc(h.name)}</span><i><u style="width:${(h.p/max*100).toFixed(1)}%"></u></i><b>${pct(h.p)}</b></div>`).join('')}</div></div>`};
export const budgetDetail=calc=>`<div class="ob-paga">${reparto([['#b9a6b4',calc.subsidy,'Estado',pct(calc.subsidy)],['#5b064b',1-calc.subsidy,'ten fe',money(calc.total,0)]])}
  <div class="ob-hechos"><span><b>${money(calc.deposit)}</b><small>al firmar</small></span><span><b>${money(calc.monthly)}</b><small>cada mes</small></span><span><b>${mes(calc.due)}</b><small>apertura</small></span></div></div>`;
const opcion=(campo,valor,rotulo,actual,tinta='')=>`<label><input type="radio" name="ob-${campo}" id="ob-${campo}-${valor}" value="${valor}" data-track="${campo}"${checked(valor===actual)}><span${tinta?` style="--c:${tinta}"`:''}>${rotulo}</span></label>`;
const fila3=(titulo,dentro)=>`<fieldset class="ob-opciones"><legend>${titulo}</legend>${dentro}</fieldset>`;
// La vía que se contrata: fotografía, sección acotada y las cuatro decisiones.
const ancho=(t,n)=>`<b>${t}</b><small>${n}</small>`;
function controls(w){
  return `<div class="ob-via-ficha">${fotoVia(w,gaugeName(w.gauge)+', '+powerName(w.power))}${seccion(w)}
    ${fila3('Ancho',opcion('gauge','std',ancho('Internacional','1.435 mm'),w.gauge,'#1464d2')+opcion('gauge','ib',ancho('Ibérico','1.668 mm'),w.gauge,'#d21f2e')+opcion('gauge','mixto',ancho('Mixto','tres carriles'),w.gauge,'#12954a')).replace('ob-opciones','ob-opciones ob-anchos')}
    ${fila3('Energía',opcion('power','25kv','25 kV',w.power)+opcion('power','3kv','3 kV',w.power)+opcion('power','no','Diésel',w.power))}
    ${fila3('Vías',[1,2].map(i=>`<button type="button" data-do="n-tracks" data-id="${i}" aria-pressed="${w.tracks===i}" aria-label="${i===1?'Vía única':'Vía doble'}">${i}</button>`).join('')+`<label title="Apta para mercancías. La pendiente máxima baja a 15 por mil"><input type="checkbox" id="ob-mixed" data-track="mixed"${checked(w.mixed)}><span>Mercancías</span></label>`)}</div>`;
}
const zonas=w=>fila3('En zona poblada',[['auto','Automático'],['acquire','Superficie'],['tunnel','Túnel'],['avoid','Rodear']].map(([v,t])=>opcion('landMode',v,t,w.landMode)).join(''));
function sourceInfo(g){
  const w=g.work,r=routeOf(w);if(!r)return;
  const s=r.survey;
  g.modal('source-calc','Terreno',`<div class="ob-terreno">${profile(r,false)}<div class="ob-hechos"><span><b>${esc(source(r))}</b><small>origen de las cotas</small></span></div>
    ${!g.pref.online||s.offline?'<p class="ob-aviso">Sin conexión. Se usa el relieve local.</p>':''}</div>${g.pref.online?`<div class="ob-contrato-pie">${medir(g,w,r)}</div>`:''}`);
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
export function dossiers(s,max=99){
  const list=s.studies.filter(t=>!t.jobId).sort((a,b)=>openStudy(b)-openStudy(a)||(b.status==='ready')-(a.status==='ready')).slice(0,max);
  return list.length?`<div class="ob-estudios">${list.map(t=>`<button type="button" class="${t.status}" data-do="review-study" data-id="${esc(t.id)}">${obj('plano',22)}<b>${esc(corto(t.name))}</b><small>${t.status==='pending'?date(t.due,'short'):t.status==='ready'?'Informe listo':'Archivado'}</small></button>`).join('')}</div>`:'';
}
const PASOS=[['path','Puntos'],['speed','Velocidad'],['details','Vía'],['','Estudio']];
// Los pasos son la única navegación: los tres primeros se tocan y el cuarto llega con el encargo.
const stepper=(i,libre=false)=>`<ol class="ev-steps ob-pasos" aria-label="Paso ${i+1} de 4">${PASOS.map(([id,t],j)=>`<li class="${i===j?'here':''}"${i===j?' aria-current="step"':''}>${libre&&id?`<button type="button" data-do="work-tab" data-id="${id}">${j+1}<b>${t}</b></button>`:`<span>${j+1}<b>${t}</b></span>`}</li>`).join('')}</ol>`;
const ficha=(paso,cuerpo,cls='',libre=false)=>`<div class="ob-ficha ${cls}">${paso<0?'':stepper(paso,libre)}${cuerpo}</div>`;
const aviso=t=>`<p class="ob-aviso">${esc(t)}</p>`;
const paginas=(lista,tab)=>fichero('work-tab',lista,tab);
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
    setText($('#axis-angle'),n.bearing+'°');const a=$('#ob-anden');if(a)a.style.transform='rotate('+n.bearing+'deg)';
    g.focus=axisFocus(w,stationPlans(g.sim.net,w.nodes,w)[w.site]);g.data();
  }
}
// Parejas de ciudades donde una vía nueva gana más minutos al tren más rápido de hoy.
const PARES=['sev,hue','zar,ter','alm,gra','vll,sal','bur,lgo','mad,tol','pam,zar','vit,bil','mur,gra','bad,sev','cas,tgn','san,bil'];
let cacheIdeas=null;
function ideas(g){
  if(cacheIdeas?.dia===g.s.date)return cacheIdeas.l;
  const l=[];
  for(const ids of PARES){
    const n=ids.split(',').map(k=>{try{return g.cat.node(k,g.s)}catch{return null}});if(!n[0]||!n[1])continue;
    let hoy=1e9;
    for(const d of g.cat.departures(n[0].id,0,{destination:n[1].id}))hoy=Math.min(hoy,d.otherTime-d.minute);
    const km=distance(...n.map(coordinates)),sera=km*1.13/(250*.7)*60+3;
    if(hoy<900&&hoy-sera>12)l.push({ids,hoy,sera,p:n.map(coordinates),n:n.map(q=>corto(g.cat.name(q.id,g.s)).replace(/[ -](Santa Justa|Delicias|Abando|Intermodal|Campo Grande).*/,''))});
  }
  cacheIdeas={dia:g.s.date,l:l.sort((a,b)=>(b.hoy-b.sera)-(a.hoy-a.sera)).slice(0,3)};return cacheIdeas.l;
}
// Relieve a su resolución con las dos ciudades rotuladas hacia fuera, lejos de la línea.
// La proporción del hueco, para que ningún nombre quede cortado.
const prop=()=>innerWidth<700?2.9:clamp((innerWidth>=1500&&innerHeight>=900?335:240)/(83+(innerHeight-760)/3),1.5,2.9);
function croquis({p,n}){
  const svg=mapita([p],{color:'#ff8a5c',prop:prop(),min:260}),u=+(svg.match(/--grueso:([\d.]+)/)?.[1]||4),q=p.map(project),izq=q[0][0]<=q[1][0]?0:1;
  return svg.replace('</svg>',q.map(([x,y],i)=>`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${u*1.25}" fill="#fff" stroke="#2a0c25" stroke-width="${u*.45}"/><text x="${(x+(i===izq?-2.4:2.4)*u).toFixed(1)}" y="${(y+1.3*u).toFixed(1)}" font-size="${(4*u).toFixed(1)}" text-anchor="${i===izq?'end':'start'}">${esc(n[i])}</text>`).join('')+'</svg>');
}
function planning(g,w){
  const t=reportOf(g.s,w.studyId);
  if(t?.status==='ready'){
    w.phase='report';recalc(g,true);return;
  }
  const slots=stationPlans(g.sim.net,w.nodes,w),sites=slots.filter(s=>s.editable);
  const fit=()=>w.nodes.length>1?focus(g):w.nodes.length?g.atlas.center(coordinates(w.nodes[0])):g.atlas.home();
  const base={cover:true,editing:true,title:'Vía nueva',head:ib('fit-work','Encuadrar propuesta','scan','','small'),fit,focus:focusData(g,w),after:()=>animaBrujula()};
  if(t){
    const archived=t.status==='archived',n=archived?1:timeUsed(g.s,t);
    return {...base,content:ficha(3,`<div class="ob-pagina"><div class="ob-foto-ancha">${g.photos.image('rescate/tech-ultrasonidos',g.s.date,'')}</div><h3>${esc(corto(t.name))}</h3>
        <div class="ob-plazo ${archived?'cerrado':''}" role="progressbar" aria-label="Estudio" aria-valuenow="${Math.round(n*100)}"><i style="width:${(100*n).toFixed(1)}%"></i><span>${date(t.start,'short')}</span><span>${archived?'Archivado':date(t.due,'short')}</span></div>
        <div class="ob-hechos"><span><b>${money(t.fee,2)}</b><small>pagado</small></span><span><b>${slots.length}</b><small>paradas</small></span><span><b>${archived?'0':num(Math.max(0,Math.round((Date.parse(t.due)-Date.parse(g.s.date))/864e5)))}</b><small>días</small></span></div>
        <button type="button" class="btn" data-do="work-reset">Otra propuesta</button></div>`),
      footer:archived?boton({accion:'reopen-study',id:t.id,texto:'Reabrir'}):boton({accion:'skip',id:t.due,texto:'Avanzar hasta la entrega'})};
  }
  if(w.phase==='sites'){
    const s=slots[w.site],n=w.nodes[w.site];
    return {...base,focus:axisFocus(w,s),fit:()=>g.atlas.center(s.point,210),
      content:ficha(0,`<div class="ob-pagina ob-orienta"><h3>${esc(n.name)}</h3><div class="ob-opciones dos" role="group" aria-label="Qué hace un toque en el mapa"><button type="button" data-do="axis-tool" data-id="move" aria-pressed="${w.tool==='move'}">Mover</button><button type="button" data-do="axis-tool" data-id="turn" aria-pressed="${w.tool!=='move'}">Girar</button></div>
        <div class="ob-compas ev-axis">${brujula(s.bearing,s.suggestion)}<input id="axis-slider" aria-label="Orientación del andén, en grados desde el norte" type="range" min="0" max="179" value="${s.bearing}" data-track="bearing"></div>
        <div class="ob-ajuste"><button type="button" data-do="axis-offset" data-id="-5" aria-label="Girar 5 grados a la izquierda">−5</button><b id="axis-angle">${s.bearing}°</b><button type="button" data-do="axis-offset" data-id="5" aria-label="Girar 5 grados a la derecha">+5</button><button type="button" class="ob-alinear" data-do="axis-auto" title="Alinear con la línea">${s.suggestion}°</button></div></div>`,'',true),
      footer:`<div class="ob-pie">${ib('proposal','Volver al plano','arrow-left')}${ib('axis-center','Centrar en el mapa','crosshair')}${boton({accion:'axis-confirm',texto:'Fijar andén'})}</div>`};
  }
  const valid=w.nodes.length>=2,problem=valid?constraints(slots):'';
  const missing=slots.findIndex(s=>s.editable&&!s.confirmed);
  const offer=studyQuote(g.s,w.nodes),tab=['path','speed','details'].includes(w.tab)?w.tab:'path';
  let suggestions='';
  if(valid&&w.nodes.length<14){
    const key=JSON.stringify(w.nodes.map(coordinates));
    if(w.suggestionKey!==key){
      w.suggestionKey=key;
      w.nearby=g.cat.towns.catchment(w.nodes.map(coordinates)).stops.filter(q=>!w.nodes.some(n=>n.town===q.id)).slice(0,4);
    }
    if(w.nearby.length)suggestions=w.nodes.length<3?`<div class="ob-camino">${w.nearby.slice(0,innerHeight<840?2:4).map(t=>`<button type="button" data-do="work-point" data-id="in${t.id}" aria-label="Añadir ${esc(t.name)}"><i aria-hidden="true">+</i><b>${esc(t.name)}</b></button>`).join('')}</div>`:`<details class="ob-cerca"><summary>De camino<em>${w.nearby.length}</em></summary><div>${w.nearby.map(t=>`<button type="button" data-do="work-point" data-id="in${t.id}" aria-label="Añadir ${esc(t.name)}"><b>${esc(t.name)}</b><small>${short(t.population)} hab.</small></button>`).join('')}</div></details>`;
  }
  const busca=finder('work-point',{placeholder:!w.nodes.length?'Origen':w.nodes.length===1?'Destino':'Añadir parada'});
  const puntos=!w.nodes.length?`<div class="ob-pagina ob-inicio">${busca}<div class="ob-ejemplos">${ideas(g).map(q=>`<button type="button" data-do="example-work" data-id="${q.ids}" aria-label="Probar ${esc(q.n.join(' y '))}, de ${travelTime(q.hoy)} a ${travelTime(q.sera)}">${croquis(q)}<span>${obj('cronometro',24)}<s>${travelTime(q.hoy)}</s><b>${travelTime(q.sera)}</b></span></button>`).join('')}</div>${dossiers(g.s,2)}</div>`:
    `<div class="ob-pagina">${ordered(w,g)}${busca}${w.nodes.length<3?suggestions:''}<div class="ob-utiles">${w.nodes.length<3?'':suggestions}${valid?`<button type="button" data-do="add-via" aria-pressed="${w.adding==='via'}" title="Marcar un paso en el mapa">Paso</button><button type="button" data-do="work-reverse">Invertir</button>`:''}<button type="button" data-do="work-reset">Borrar</button></div>
      ${problem?aviso(problem):''}${innerHeight>900&&innerWidth>720&&w.nodes.length<5?`<div class="ob-relleno">${g.photos.image('rescate/mega-mediterraneo',g.s.date,'')}</div>`:''}${valid?`<div class="ob-hechos abajo"><span><b>${distanceLabel(offer.km,0)}</b><small>en línea recta</small></span><span><b>${mes(offer.due)}</b><small>entrega</small></span></div>`:''}</div>`;
  return {...base,
    content:ficha(['path','speed','details'].indexOf(tab),(tab==='speed'?`<div class="ob-pagina">${studySpeed(w,g)}</div>`:tab==='details'?`<div class="ob-pagina">${controls(w)}</div>`:puntos),'',true),
    footer:missing>=0&&valid?boton({accion:'axis-open',id:missing,texto:'Orientar andén',no:!!problem}):boton({accion:'order-study',id:missing,texto:'Encargar estudio',dato:valid?money(offer.fee,2):'',no:!valid||!!problem})};
}
function order(g){
  const w=g.work,issue=constraints(stationPlans(g.sim.net,w.nodes,w),true);
  if(issue)throw Error(issue);
  const q=studyQuote(g.s,w.nodes);
  contrato(g,{titulo:corto(name(w)),imagen:mapita([w.nodes.map(coordinates)],{color:'#e14924',prop:2.6}),datos:[['moneda',money(q.fee,2),'precio'],['reloj',dura(q.months),'duración'],['calendario',date(q.due,'medium'),'entrega']],texto:'Encargar',sonido:'study',accion:()=>{
    const item=g.sim.requestStudy(w);
    g.changed(false);review(g,item.id);
  }});
}
function landDetail(g){
  const l=routeOf(g.work)?.land;if(!l)return;
  g.modal('ob-suelo','Suelo',`<div class="ob-tabla suelo"><div><b>Terreno comprado</b><span>${num(l.area)} m²</span><span>${money(l.acquisition)}</span></div><div><b>Obra bajo ciudad</b><span>${distanceLabel(l.deepBore+l.openCut)}</span><span>${money(l.protection)}</span></div><div><b>Plazo añadido</b><span>${pct(l.risk)} de riesgo</span><span>${dura(l.months)}</span></div></div>
    <div class="ob-contrato-pie"><button type="button" class="btn" data-do="land-info">Cómo se valora</button></div>`,'slim');
}
// Lo que devuelve cada euro, con un veredicto.
function benefit(w,r,calc){
  const residents=w.nodes.reduce((v,n)=>v+(n.population||0),0)+.16*r.catchment.residents;
  const riders=Math.round(residents*clamp(3-r.minutes/135,.35,2.4)),b=riders*r.km*.075/1e6*18.39/calc.gross,[cara,texto,tono]=b>=1.15?['cara-feliz','Compensa','bien']:b>=.85?['cara-seria','Va justa','medio']:['cara-triste','No compensa','mal'];
  return `<div class="ob-veredicto ${tono}">${obj(cara,46)}<span><b>${texto}</b><small>${num(b,2)} € de utilidad por cada euro</small></span></div>`;
}
const PARTIDAS=['Plataforma y vía','Energía y señales','Túneles y puentes','Suelo','Proyecto','Estaciones'];
// Presupuesto: barras desde una misma base, de mayor a menor.
function partidas(r,calc){
  const v=[...r.breakdown,calc.stations].map((x,i)=>[PARTIDAS[i],x,i===3&&r.land]),max=Math.max(...v.map(q=>q[1]),.001);
  return `<div class="ob-barras">${v.sort((a,b)=>b[1]-a[1]).map(([n,x,suelo])=>{const c=`<span>${n}</span><i><u style="width:${(x/max*100).toFixed(1)}%"></u></i><b>${num(x,x<10?1:0)}</b>`;return suelo?`<button type="button" data-do="ob-suelo" title="Detalle del suelo">${c}</button>`:`<div>${c}</div>`}).join('')}</div>`;
}
const tecnica=(campo,si,texto,efectos)=>`<label class="ob-tecnica"><input type="checkbox" id="ob-${campo}" data-track="${campo}"${checked(si)}><b>${texto}</b>${efectos.map(([t,c])=>`<span class="${c}">${t}</span>`).join('')}</label>`;
const HOJAS=[['path','Trazado','mapa'],['ground','Perfil','montana'],['speed','Velocidad','cronometro'],['details','Vía','via'],['cost','Precio','moneda'],['risk','Riesgo','aviso']];
const medir=(g,w,r)=>!g.pref.online?'':w.precision&&['loading','detail','profile'].includes(w.stage)?'<button type="button" class="btn" data-do="stop-refine">Parar medición</button>':
      `<button type="button" class="btn" data-do="refine" title="Modelo del terreno de 5 metros"${disabled(w.stage!=='done'||r.survey.level==='mdt05')}>Medir cada 5 m</button><button type="button" class="btn" data-do="native" title="LiDAR de 2 metros${r.survey.native?', descarga unos '+num(r.survey.native.bytes/1e6,1)+' MB':''}"${disabled(w.stage!=='done'||r.survey.level==='native'&&r.survey.coverage===100)}>Medir cada 2 m</button>`;
function build(g,p){
  const w=g.work??={...fresh(),...(g.s.proposal||{}),nodes:g.s.proposal?.nodes.map(proposalNode)||[]};
  if(w.phase!=='report'){
    const view=planning(g,w);
    if(view)return view;
  }
  const r=routeOf(w),ready=!!r&&w.routes.length===4,calc=ready?budget(g.s,r,w,stopCount(w,r)):null,locked=!ready||!r.valid;
  const tab=HOJAS.some(h=>h[0]===w.tab)?w.tab:'path',partes=[];
  if(tab==='speed')partes.push(studySpeed(w,g)+zonas(w));
  else if(tab==='details')partes.push(controls(w));
  else if(!ready)partes.push(w.message?'':`<div class="ob-foto-ancha">${g.photos.image(fotoFase(0),g.s.date,'')}</div><h3>Calculando trazados</h3>`);
  else if(tab==='path')partes.push(`<div>${routeCards(g,w)}</div>`,nube(w,w.routes.map(r=>budget(g.s,r,w,stopCount(w,r)))));
  else if(tab==='ground'){
    const tres=nombra(g,r,mayores(r));
    partes.push(profile(r,true,innerWidth<700?420:780,tres,innerWidth>=1500&&innerHeight>=900?120:0),`<div class="ob-hechos"><span><b>${r.minRadius?num(r.minRadius)+' m':'Recta'}</b><small>curva mínima</small></span><span><b>${num(r.maxGrade,1)} ‰</b><small>pendiente</small></span><span><b>${num(r.km,0)} km</b><small>longitud</small></span></div>`,tres.length?piezas(tres,'structure'):'');
  }else if(tab==='cost')partes.push(`<div class="ob-precio"><span class="ob-gordo"><b>${money(calc.gross,0)}</b><small>coste total</small></span><span class="ob-gordo tuya"><b>${money(calc.total,0)}</b><small>tu parte, un ${pct(1-calc.subsidy)}</small></span>${benefit(w,r,calc)}</div>`,`<div><h3>En qué se gasta</h3>${partidas(r,calc)}</div>`,`<div><h3>Cómo lo pagas</h3><div class="ob-pagos">${[['contrato',money(calc.deposit),'al firmar'],['calendario',money(calc.monthly),'cada mes'],['bandera',mes(calc.due),'apertura']].map(([o,v,t])=>`<span>${obj(o,30)}<b>${v}</b><small>${t}</small></span>`).join('')}</div>
    <div class="ob-nombrar"><label class="ob-nombre"><input type="text" data-work-name id="work-name" maxlength="72" aria-label="Nombre de la línea" value="${esc(corto(w.name))}" placeholder="${esc(name(w))}"></label><button type="button" class="ob-enlace" data-do="archive-study" data-id="${esc(w.studyId)}">No construir</button></div></div>`);
  else partes.push(riskDetail(calc),`<div class="ob-tecnicas"><div class="ob-foto-sonda">${g.photos.image(w.accelerate?'rescate/tech-bateadora':'rescate/tech-ultrasonidos',g.s.date,'')}</div>${tecnica('study',w.study,'Sondeos',[['− riesgo','bien'],['+2,5 % coste','mal'],['+2 meses','mal']])}${tecnica('accelerate',w.accelerate,'Turnos de noche',[['−24 % plazo','bien'],['+13 % coste','mal'],['+ riesgo','mal']])}</div>`);
  const problemas=[w.message,...(ready&&!r.valid?r.errors:[]),].filter(Boolean);
  if(problemas.length)partes.unshift(aviso(problemas[0]));
  return {title:'Vía nueva',head:(tab==='ground'&&ready?ib('source-info','Datos del terreno','layers-3','','small'):'')+(ready?ib('route-solo',w.overlay==='single'?'Ver los cuatro en el mapa':'Ver solo este en el mapa',w.overlay==='single'?'eye-off':'eye','','small '+(w.overlay==='single'?'on':'')):'')+ib('fit-work','Encuadrar trazados','scan','','small'),cover:true,editing:true,
    content:ficha(-1,`${paginas(HOJAS,tab)}<div class="ob-pagina de-${tab}">${partes.join('')}<div id="build-status" class="ob-estado">${w.nodes.length>1&&w.stage!=='done'?statusLine(g,w):''}</div></div>`,'informe'),
    focus:focusData(g,w),footer:`<div class="ob-pie">${ib('revise-study','Nueva propuesta desde este estudio','pencil')}${tab==='cost'||tab==='risk'?boton({accion:'contract-track',texto:'Contratar',dato:calc?money(calc.deposit):'',no:locked,nombre:'Contratar'+(calc?', anticipo de '+money(calc.deposit):'')}):boton({accion:'work-tab',id:'cost',texto:'Ver precio',no:!ready})}</div>`,
    fit:()=>{if(w.nodes.length>1)focus(g);else if(!w.nodes.length&&g.atlas.cam.scale>3.7)g.atlas.home()},
    after:()=>bindProfile(g,r)};
}
export function bindProfile(g,r){
  const PW=$('.profile-svg')?.viewBox.baseVal.width||420,PX1=PW-8;
  const svg=$('.profile-svg');
  if(!svg||!r)return;
  const target=$('#profile-cursor'),report=$('#profile-report');
  const at=e=>clamp(((e.clientX-svg.getBoundingClientRect().left)/svg.getBoundingClientRect().width*PW-PX0)/(PX1-PX0),0,1);
  const cum=lengths(r.pts),indices=r.profile.map(p=>p[0]);
  const locate=v=>pointAt(r.pts,cum,v*cum.at(-1));
  let pos=0,keyboard=false;
  const show=v=>{
    pos=clamp(v,0,1);
    const km=r.km*pos,i=indexAt(indices,km),left=r.profile[i],right=r.profile[i+1];
    const t=clamp((km-left[0])/(right[0]-left[0]||1),0,1);
    const reportAt=k=>num(mix(left[k],right[k],t));
    const message='km '+num(km,1)+', terreno '+reportAt(1)+' m, vía '+reportAt(2)+' m';
    target.setAttribute('transform','translate('+(PX0+(PX1-PX0)*pos)+' 0)');target.setAttribute('opacity','1');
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
  // Una fila de la tabla señala su tramo en el perfil y su centro en el mapa.
  const franja=$('#profile-pieza'),X=k=>PX0+(PX1-PX0)*clamp(k/r.km,0,1);
  for(const b of $$('[data-pieza]')){
    const q=r.structures[+b.dataset.pieza];if(!q)continue;
    const ve=()=>{const a=X(q.from),z=Math.max(a+3,X(q.to));franja.setAttribute('d',`M${a} 12H${z}V163H${a}z`);franja.setAttribute('opacity','.28');g.atlas.crosshair=locate((q.from+q.to)/2/r.km);g.atlas.trainFrame()};
    const va=()=>{franja.setAttribute('opacity','0');g.atlas.crosshair=null;g.atlas.trainFrame()};
    b.addEventListener('pointerenter',ve);b.addEventListener('focus',ve);b.addEventListener('pointerleave',va);b.addEventListener('blur',va);
  }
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
      const n=standard(w),t=trenPara(n.speed,w.nodes.some(q=>q.cargo));setText($('#design-value'),num(n.speed));
      const eje=$('#engineering');if(eje)eje.innerHTML=efecto(estima(g,w));
      $('#ob-regla')?.style.setProperty('--v',posicion(n.speed)+'%');
      if(w.foto!==t){w.foto=t;const v=$('#ob-tren-veloz');if(v)v.innerHTML=g.photos.image(t,g.s.date,'')}
      if($('#build-status'))$('#build-status').innerHTML=statusLine(g,w);
    }else{if(w.speed!==+value)changeSpeed(g,value);g.render()}
    return true;
  }
  if(finished){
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
  contrato(g,{titulo:corto(name(w)),imagen:g.photos.image(fotoFase(1),g.s.date,''),datos:[['moneda',money(calc.deposit),'al firmar'],['banco',money(calc.monthly),'cada mes'],['aviso',pct(calc.probability),'riesgo',calc.probability>.5?'mal':''],['calendario',mes(calc.due),'apertura']],texto:incomplete?'Firmar sin esperar':'Firmar',sonido:'works',accion:()=>{
    const job=g.sim.build(w,r);
    clearTimeout(g.workTimer);g.solver?.postMessage({type:'cancel'});g.work=null;
    g.changed(false);g.open('project',job.id,{reset:true});
    notice('Obra contratada. Avanza el calendario para ver las fases.','work','calendar','Calendario');
  }});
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
  'work-tab':(g,id)=>{const w=g.work;if(w.phase==='sites'){w.phase='proposal';keep(g)}w.tab=id;g.render(false)},
  'ob-lista':(g,id)=>{g.work.lista=+id;g.render(false)},
  'ob-suelo':landDetail,
  'fit-work':focus,
  'route-solo':g=>{const w=g.work;w.overlay=w.overlay==='single'?'all':'single';g.render(true)},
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
  'refine':g=>{g.do('close-modal');recalc(g,false,1);g.render()},
  'native':g=>{g.do('close-modal');recalc(g,false,2);g.render()},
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
