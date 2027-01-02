import {clamp} from './geo.js';
import {interestRate,liabilityLimit,workPayments,fundingLeft,saleValue,dividendDue,DIVIDEND} from './partida.js';
import {MODELS,STOCK,FAMILIES,trainName,traction,gaugeName,gaugeSize,productName} from './material.js';
import {visit} from './paradas.js';
import {cabeceras,marquesina,pista,obj} from './piezas.js';
import {perfil,conPerfil,tresCuartos,paginas,lim} from './dibujos-empresa.js';
import {$,icon,esc,ib,options,date,dateOf,money,cash,signed,pct,num,notice,disabled,labelMonth,initial,short,color,funde,prosa,saveFile,csv} from './ui.js';

const POR_PAGINA=5;
const count=n=>num(n)+(n===1?' unidad':' unidades');
const dias=(a,b)=>Math.max(0,Math.round((dateOf(b)-dateOf(a))/864e5));
const faltan=n=>n<45?num(n)+(n===1?' día':' días'):num(Math.round(n/30.4))+' meses';
// Fichas de la cabecera: las mismas en el parque y en las cuentas.
const fichas=(accion,lista,actual)=>`<div class="group-tabs" role="group">${lista.map(([id,t,n])=>`<button type="button" data-do="${accion}" data-id="${id}" aria-pressed="${actual===id}">${t}${n?` <em>${num(n)}</em>`:''}</button>`).join('')}</div>`;

/* El parque: cada serie en su vía, a la misma escala. */
const CORTO={freight:'Mercancías',regional:'Regional'};
const mios=(g,familia='')=>MODELS.filter(m=>g.s.fleet[m.id].qty&&(!familia||m.family===familia));
const alquilados=g=>g.sim.ops.list.reduce((a,l)=>a+(l.paused||l.blocked?0:l.rented),0);
cabeceras.set('fleet',(clase,titulo,{antes,cerrar,g,p})=>marquesina(clase,titulo,{antes,botones:cerrar,pestanas:fichas('fleet-tab',[['mine','En propiedad'],['orders','Pedidos',g.s.orders.length]],p.tab==='orders'?'orders':'mine')}));
const salud=c=>c>=74?'bien':c>=50?'regular':'mal';
const reparto=(g,m)=>{const f=g.s.fleet[m.id],libres=g.sim.ops.free[m.id]||0,taller=f.maintenance||0;return {f,libres,taller,uso:Math.max(0,f.qty-libres-taller)}};
// Barra partida: libres, en servicio y en el taller, sobre el total de la serie.
const tramos=({f,libres,uso,taller})=>`<span class="em-tramos" aria-hidden="true">${[[libres,'libre'],[uso,'uso'],[taller,'taller']].filter(t=>t[0]).map(([n,c])=>`<i class="${c}" style="flex:${n}"></i>`).join('')}</span>`;
function via(g,m){
  const r=reparto(g,m),{f,libres,uso,taller}=r,{s}=g;
  return `<button type="button" class="em-via" data-do="model" data-id="${m.id}" aria-label="${esc(m.name)}: ${count(f.qty)}, ${num(libres)} libres, conservación ${num(f.condition)} %">
    <span class="em-via-nombre"><b>${esc(m.name)}</b><small>${esc(productName(m,s.date))}</small></span>
    <span class="em-via-tren ancho-${m.gauge}">${perfil(g,m,s.date)}</span>
    <span class="em-via-cifra"><b>${num(f.qty)}</b></span>
    <span class="em-via-reparto">${tramos(r)}<span><b class="libre" title="Libres">${num(libres)}</b><b class="uso" title="En servicio">${num(uso)}</b>${taller?`<b class="taller" title="En el taller">${num(taller)}</b>`:''}</span></span>
    <span class="em-via-estado ${salud(f.condition)}"><b>${num(f.condition)} %</b><i style="--n:${num(f.condition)}%"></i></span></button>`;
}
// Cada pedido avanza de la fábrica, a la izquierda, a la fecha de entrega.
function enCamino(g,o){
  const {s}=g,m=STOCK[o.model],obra=o.type!=='stock',total=Math.max(1,dias(o.start||s.date,o.due)),queda=dias(s.date,o.due);
  return `<button type="button" class="em-via em-pedido" data-do="model" data-id="${m.id}" aria-label="${esc(m.name)}, ${count(o.qty)}, ${obra?'revisión hasta':'llega'} el ${date(o.due)}">
    <span class="em-via-nombre"><b>${esc(m.name)}</b><small>${obra?'Revisión':'Compra'}</small></span>
    <span class="em-via-tren ancho-${m.gauge}" style="--n:${(lim(1-queda/total)*100).toFixed(1)}%">${perfil(g,m,o.due>s.date?o.due:s.date)}<i></i></span>
    <span class="em-via-cifra"><b>${num(o.qty)}</b></span>
    <span class="em-via-entrega"><b>${faltan(queda)}</b><small>${date(o.due,'short')}</small></span></button>`;
}
function fleet(g,p){
  const {s,sim}=g,pedidos=p.tab==='orders',lista=pedidos?s.orders:mios(g,p.family),de=Math.max(1,Math.ceil(lista.length/POR_PAGINA)),n=p.hoja=clamp(p.hoja||0,0,de-1),trozo=lista.slice(n*POR_PAGINA,(n+1)*POR_PAGINA);
  const suma=k=>mios(g,k).reduce((a,m)=>{const r=reparto(g,m);return {qty:a.qty+r.f.qty,libres:a.libres+r.libres,uso:a.uso+r.uso,taller:a.taller+r.taller}},{qty:0,libres:0,uso:0,taller:0}),t=suma(''),fuera=alquilados(g);
  const familia=k=>{const q=suma(k).qty;return `<button type="button" data-do="fleet-family" data-id="${k}" aria-pressed="${!pedidos&&(p.family||'')===k}"${disabled(!q)}><span>${esc(k?CORTO[k]||productName({family:k},s.date):'Todos')}</span><b>${num(q)}</b></button>`};
  const cabeza=pedidos?'<span>Serie</span><span></span><span>Trenes</span><span>Entrega</span>':'<span>Serie</span><span></span><span>Trenes</span><span class="em-clave"><i class="libre">Libres</i><i class="uso">En servicio</i></span><span>Conservación</span>';
  return {title:'Trenes',cover:true,content:`<div class="em-parque"><aside class="em-lado"><div class="em-total"><b>${num(t.qty)}</b><small>trenes</small>${tramos({f:t,...t})}<dl><div><dt>Libres</dt><dd>${num(t.libres)}</dd></div><div><dt>En servicio</dt><dd>${num(t.uso)}</dd></div>${t.taller?`<div><dt>En el taller</dt><dd>${num(t.taller)}</dd></div>`:''}${fuera?`<div><dt>Alquilados</dt><dd>${num(fuera)}</dd></div>`:''}</dl></div>
      <nav class="em-familias" aria-label="Familias">${['',...Object.keys(FAMILIES)].map(familia).join('')}</nav></aside>
    <section class="em-vias${pedidos?' pedidos':''}${trozo.length<5?' pocas':''}" style="--r:${trozo.length};--filas:${Math.max(3,trozo.length)}"><header>${cabeza}</header>${trozo.map(x=>pedidos?enCamino(g,x):via(g,x)).join('')||`<figure class="em-hueco">${g.photos.image(pedidos?'rescate/mega-taller':'rescate/mega-estacion',s.date,'','',true)}<figcaption>${pedidos?'No hay pedidos en curso':'No hay trenes de esta familia'}</figcaption></figure>`}
      ${trozo.length&&trozo.length<5?`<figure class="em-hueco em-resto">${g.photos.image('train-photos/'+STOCK[trozo[0].model||trozo[0].id].photo,s.date,'','',true)}</figure>`:''}<footer><label class="em-casilla" title="Revisa los trenes que bajan del 74 %"><input type="checkbox" data-session="autoMaintain"${s.autoMaintain?' checked':''}>Revisión automática</label><button type="button" class="btn" data-do="compare-fleet" data-id="${esc(trozo[0]?.model||trozo[0]?.id||'s103')}">Libreas</button><span></span>${paginas('fleet-page',n,de)}<button type="button" class="btn primary" data-do="trenespop" data-id="${pedidos?'':esc(p.family||'')}">Comprar trenes</button></footer></section></div>`};
}

/* La ficha técnica de una serie. */
cabeceras.set('model',(clase,titulo,{sobre,antes,cerrar})=>marquesina(clase,titulo,{sobre,antes,botones:cerrar}));
const chapa=l=>`<button type="button" class="em-linea" data-do="line" data-id="${esc(l.id)}" style="--l:${color(l.color)}" title="${esc(l.name)}${l.paused?', en pausa':''}">${esc(l.id)}</button>`;
function model(g,p){
  const id=p.id,m=STOCK[id];if(!m)return;
  const {sim,s}=g,r=reparto(g,m),{f,libres,uso,taller}=r,lineas=sim.ops.list.filter(l=>l.model===id),pedido=s.orders.find(q=>q.model===id);
  const sale=m.year<=sim.year||s.unlimited,era=p.era||(s.date>='2027-01-01'?'2027':'2026'),dia=era+'-01-01';
  const llega=pedido?`<button type="button" class="em-llega" data-do="pedido"><b>${num(pedido.qty)}</b><small>${pedido.type==='stock'?'en camino':'en revisión'}, ${faltan(dias(s.date,pedido.due))}</small></button>`:'';
  const fila=(k,v,mas='')=>`<div><dt>${k}</dt><dd>${v}${mas?`<small>${mas}</small>`:''}</dd></div>`;
  return {title:m.name,overline:productName(m,dia),content:`<div class="em-ficha${conPerfil(m,dia)?'':' sin-alzado'}"><figure class="em-foto">${g.photos.image('train-photos/'+m.photo,dia,trainName(m,dia)+', '+era,'',true)}
      <div class="em-libreas" role="group" aria-label="Librea">${['2026','2027'].map(y=>`<button type="button" data-do="model-era" data-id="${y}" aria-pressed="${era===y}">${y}</button>`).join('')}</div><button type="button" class="em-entra em-compara" data-do="compare-fleet" data-id="${id}">Comparar</button>
      <button type="button" class="em-entra" data-do="view-train" data-id="${id}">${icon('box',20)}Ver en 3D</button></figure>
    ${conPerfil(m,dia)?`<div class="em-alzado"><div class="em-alzado-tren ancho-${m.gauge}">${perfil(g,m,dia)}</div><div class="em-cota"><span>${num(m.length)} m</span></div></div>`:''}
    <section class="em-tecnica"><dl>${fila('Velocidad',num(m.speed)+' km/h',`<i class="em-escala" style="--n:${(m.speed/3.6).toFixed(1)}%"></i>`)}${m.freight?fila('Carga',m.teu+' TEU'):fila('Plazas',num(m.seats),m.standing?num(m.standing)+' de pie':'')}${fila('Tracción',esc(traction(m)))}${fila('Ancho de vía',`<span class="em-ancho ancho-${m.gauge}">${esc(gaugeName(m.gauge))}</span>`,esc(gaugeSize(m.gauge)))}${conPerfil(m,dia)?'':fila('Longitud',num(m.length)+' m')}${fila('En servicio desde',m.year)}</dl>${pista(m.description,'dcha')}
      ${f.qty?`<div class="em-mios"><div class="em-mios-cifras"><span><b>${num(f.qty)}</b><small>en total</small></span><span><b class="libre">${num(libres)}</b><small>libres</small></span><span><b>${num(uso)}</b><small>en servicio</small></span>${taller?`<span><b class="taller">${num(taller)}</b><small>en el taller</small></span>`:''}${pedido?.type==='stock'||pedido&&!taller?llega:''}</div>${tramos(r)}
        <div class="em-mios-estado ${salud(f.condition)}"><span>Conservación</span><i style="--n:${num(f.condition)}%"></i><b>${num(f.condition)} %</b></div>
        ${lineas.length?`<div class="em-lineas">${lineas.slice(0,9).map(chapa).join('')}${lineas.length>9?`<span>+${lineas.length-9}</span>`:''}</div>`:''}
        <div class="em-mios-pie"><button type="button" class="btn" data-do="overhaul" data-id="${id}"${disabled(f.maintenance||f.condition>=98)}>Revisar</button><button type="button" class="btn" data-do="sell" data-id="${id}"${disabled(!libres||f.maintenance)}>Vender</button>${m.freight?`<button type="button" class="btn" data-do="freight-line" data-id="|general|${id}">Crear servicio</button>`:''}</div></div>`
        :`<div class="em-mios em-ninguno">${pedido?`<div class="em-mios-cifras">${llega}</div>`:''}${m.freight?`<button type="button" class="btn" data-do="freight-line" data-id="|general|${id}">Crear servicio</button>`:''}</div>`}
      <div class="em-compra"><span><b>${sale?esc(money(m.price)):m.year}</b><small>${sale?'Entrega en '+esc(labelMonth(m.lead).replace(/ y .*/,'')):'Aún no está a la venta'}</small></span><button type="button" class="btn primary" data-do="pop-ver" data-id="n-${id}"${disabled(!sale)}>Comprar</button></div></section></div>`};
}
// Se conservan las dos tomas anteriores hasta que las nuevas estén listas.
// Las imágenes están en la propia fototeca y nunca se guardan en la partida.
async function workshopPair(g,id,priority){
  const key='train-photos/'+STOCK[id].photo;
  await Promise.all(['2026-01-01','2027-01-01'].map(day=>{
    const img=new Image();
    img.decoding='async';img.fetchPriority=priority;
    img.src=g.photos.url(key,day);
    return img.decode().catch(()=>{});
  }));
}
async function compare(g,id,mode='pair'){
  const m=STOCK[id]||STOCK.s103;
  const n=MODELS.indexOf(m),next=d=>MODELS[(n+d+MODELS.length)%MODELS.length].id;
  const slide=mode==='slide',prior=$('[data-gallery]');
  const wanted=document.activeElement;
  const focus=wanted?.matches('[data-compare]')?'[data-compare]':
    wanted?.closest('.plate-modes')?'.plate-modes [aria-pressed=true]':
    wanted?.closest('.plate-controls')?'.plate-controls button:'+(wanted===wanted.parentElement.firstElementChild?'first':'last')+'-child':null;
  if(prior&&prior.dataset.train!==m.id){
    const token=prior.pending=Symbol();
    prior.setAttribute('aria-busy','true');
    const select=prior.querySelector('select');
    select.value=m.id;
    await workshopPair(g,m.id,'high');
    if(!prior.isConnected||prior.pending!==token)return;
  }
  const split=prior?.querySelector('[data-curtain]')?.valueAsNumber??Number(prior?.dataset.split||50);
  const picture=(year,cls='')=>{
    const day=year+'-01-01';
    return g.photos.image('train-photos/'+m.photo,day,trainName(m,day)+', '+year,cls,true);
  };
  const button=year=>{
    const day=year+'-01-01';
    return `<div class="plate-caption"><b>${year}</b><span>${esc(productName(m,day))}</span><button type="button" class="btn" data-do="era-train" data-id="${m.id}|${day}" aria-label="Visita 3D de ${year}">Ver en 3D</button></div>`;
  };
  const photo=year=>`<figure>${picture(year)}<figcaption>${button(year)}</figcaption></figure>`;
  const wipe=()=>`<div class="plate-split"><div class="plate-lens" style="--cut:${split}%">${picture(2027)}${picture(2026,'before')}
      <span class="cut" aria-hidden="true"></span>
      <input type="range" min="0" max="100" step="1" value="${split}" aria-label="Comparar las pinturas de 2026 y 2027" aria-valuetext="${split} % de 2026 y ${100-split} % de 2027" data-curtain>
    </div><div class="plate-visits">${button(2026)}${button(2027)}</div></div>`;
  const modeButton=(key,title)=>`<button type="button" data-do="plate-mode" data-id="${m.id}|${key}" aria-pressed="${mode===key}">${title}</button>`;
  g.modal('compare','Libreas',`<div class="catalogue em-taller" data-gallery="${mode}" data-train="${m.id}" data-split="${split}" aria-busy="false">
    <div class="plate-head"><div class="plate-controls">
      ${ib('plate-mode','Modelo anterior','chevron-left',next(-1)+'|'+mode)}
      <select aria-label="Modelo" data-compare>${options(MODELS.map(m=>[m.id,m.name]),m.id)}</select>
      ${ib('plate-mode','Modelo siguiente','chevron-right',next(1)+'|'+mode)}
    </div><div class="plate-modes" role="group" aria-label="Vista de las libreas">${modeButton('pair','Lado a lado')}${modeButton('slide','Superpuestas')}</div></div>
    ${slide?wipe():`<div class="compare-fleet">${photo(2026)}${photo(2027)}</div>`}
  </div>`,'gallery',{focus,keep:true});
  if(navigator.connection?.saveData||/^(2g|slow-2g)$/.test(navigator.connection?.effectiveType))return;
  const panel=$('[data-gallery]');
  setTimeout(()=>{
    if(!panel?.isConnected||panel.pending)return;
    const other=next(1);
    if(g.photos.items.get('train-photos/'+STOCK[other].photo)?.modelo3d)workshopPair(g,other,'low');
  },410);
}

/* Las cuentas. Todas las barras de una hoja salen de la misma base y usan la misma escala. */
cabeceras.set('finances',(clase,titulo,{antes,cerrar,p})=>marquesina(clase,titulo,{antes,botones:cerrar,pestanas:fichas('money-tab',[['today','Resumen'],['reports','Meses'],['loans','Crédito'],['ledger','Movimientos']],p.tab||'today')}));
const period=month=>month+'-01';
const amounts=r=>[['Billetes',r.fares],['Portes',r.freight||0],['Ayudas y primas',r.assistance],['Estaciones',r.station],['Otros ingresos',r.income-r.fares-r.assistance-r.station-(r.freight||0)],
  ['Operación de trenes',-r.operations],['Incidencias',-(r.incidents||0)],['Plantilla',-r.payroll],['Alquileres',-r.rentals],['Dirección',-r.management],['Mantenimiento',-r.maintenance],['Intereses',-r.interest],
  ['Resultado operativo',r.income-r.expenses],['Inversión',-r.invested],['Financiación y ventas',r.finances],['Variación de caja',r.income-r.expenses-r.invested+r.finances]];
const BREVE={'Ayudas y primas':'Ayudas','Otros ingresos':'Otros','Operación de trenes':'Energía y vías','Financiación y ventas':'Crédito y ventas','Variación de caja':'Variación'};
const breve=k=>BREVE[k]||k;
const cifra=v=>num(v,Math.abs(v)<10?2:Math.abs(v)<100?1:0);
const redondo=v=>cash(v,Math.abs(v)<100?1:0);
const tono=v=>v<0?'mal':v>0?'bien':'';
// El mes en curso y los cerrados, del más nuevo al más antiguo.
const meses=s=>{const r=s.month;return [{...r,month:s.date.slice(0,7),vivo:true,profit:r.income-r.expenses,cash:s.cash,debt:s.debt,punctuality:r.trips?100*(1-r.delayed/r.trips):s.punctuality,satisfaction:s.satisfaction},...s.reports]};
const mesLargo=m=>esc(initial(date(period(m),'month')));
const mesCorto=m=>esc(initial(new Intl.DateTimeFormat('es',{month:'short',timeZone:'UTC'}).format(dateOf(period(m)))).replace('.',''));
// Conceptos en barras. El ancho es la parte del mayor concepto de los dos lados.
function partidas(r){
  const a=amounts(r),L=[a.slice(0,5),a.slice(5,12)].map(l=>l.map(([k,v])=>[k,Math.abs(v)])),mayor=Math.max(1e-9,...L.flat().map(f=>f[1]));
  const grupo=(t,total,l,c)=>`<section class="em-partidas ${c}"><header><h3>${t}</h3><b>${redondo(total)}</b></header>${l.map(([k,v])=>`<div class="em-partida" title="${esc(k+', '+cash(v,2))}"><span>${esc(breve(k))}</span><i style="--n:${(v/mayor*100).toFixed(1)}%"></i><b>${cifra(v)}</b></div>`).join('')}</section>`;
  return grupo('Ingresos',r.income,L[0],'ingreso')+grupo('Gastos',r.expenses,L[1],'gasto');
}
// Columnas de ingresos y gastos por mes con una escala redonda a la izquierda.
const MESES=12;
function grafica(g,p,{grande=false,cuantos=12}={}){
  const MESES=cuantos;
  const todos=meses(g.s),de=Math.max(1,Math.ceil(todos.length/MESES)),h=clamp(Math.floor((p.index||0)/MESES),0,de-1),l=todos.slice(h*MESES,(h+1)*MESES).map((r,i)=>[r,h*MESES+i]).reverse();
  const mayor=Math.max(1,...todos.flatMap(r=>[r.income,r.expenses])),orden=10**Math.floor(Math.log10(mayor)),tope=[1,1.2,1.6,2,2.4,3.2,4,4.8,6,8,10].map(k=>k*orden).find(k=>k>=mayor)||mayor,y=v=>(lim(v/tope)*100).toFixed(1);
  const sigue=i=>{const [a,m]=g.s.date.split('-').map(Number),n=m+i;return `${a+Math.floor((n)/12)}-${String(n%12+1).padStart(2,'0')}`};
  const vacios=Array.from({length:MESES-l.length},(_,i)=>`<span class="em-mes"><span></span><small>${todos.length>MESES?'':mesCorto(sigue(i))}</small></span>`);
  return {de,h,html:`<div class="em-grafica ${grande?'grande':''}" role="group" aria-label="Ingresos y gastos por mes"><div class="em-eje" aria-hidden="true">${[1,.75,.5,.25,0].map(k=>`<span style="bottom:${k*100}%">${num(tope*k,tope<8?1:0)}</span>`).join('')}</div>
    <div class="em-columnas">${todos.length>MESES?vacios.join(''):''}${l.map(([r,i])=>`<button type="button" class="em-mes" data-do="money-month" data-id="${i}" aria-pressed="${grande&&i===p.index}" title="${mesLargo(r.month)}: ${esc(signed(r.profit,redondo))}" aria-label="${mesLargo(r.month)}, ingresos ${esc(redondo(r.income))}, gastos ${esc(redondo(r.expenses))}"><span><i class="ingreso" style="height:${y(r.income)}%"></i><i class="gasto" style="height:${y(r.expenses)}%"></i></span><small>${mesCorto(r.month)}</small></button>`).join('')}${todos.length>MESES?'':vacios.join('')}</div></div>`};
}
const leyenda='<span class="em-clave"><i class="ingreso">Ingresos</i><i class="gasto">Gastos</i></span>';
const vista=(g,k,t)=>`<figure class="em-vista">${g.photos.image('rescate/'+k,g.s.date,t,'',true)}</figure>`;
// Con uno o dos meses no hay evolución que enseñar: sale el tren con más servicio.
const estrella=g=>mios(g).sort((a,b)=>reparto(g,b).uso-reparto(g,a).uso||b.capacity-a.capacity)[0];
function hoy(g,p){
  const {s,sim}=g,r=s.month,q=sim.expected,manana=q.income-q.costs,obras=workPayments(s),neto=r.income-r.expenses,reparte=!s.unlimited?dividendDue(s,s.date.slice(0,4)):0;
  const pocos=meses(s).length<3,tren=pocos&&estrella(g);
  const fila=(k,v,c='',t='')=>`<div${t?` title="${esc(t)}"`:''}><dt>${k}</dt><dd class="${c}">${esc(v)}</dd></div>`;
  return `<div class="em-resumen"><aside class="em-caja">${vista(g,'hito','Viajeros suben a un tren')}<small>En caja</small><strong>${s.unlimited?'Sin límite':esc(money(s.cash,Math.abs(s.cash)<100?1:0))}</strong>
      <dl>${fila('Previsión diaria',signed(manana),tono(manana))}${fila('Deuda',s.debt>0?money(s.debt):'Ninguna','',s.debt>0?'Al '+pct(interestRate(s),1)+' anual':'')}${obras>0?fila('Obras, 30 días',money(obras),'',fundingLeft(s)>0?'Pendiente en total, '+money(fundingLeft(s)):''):''}${reparte>=5?fila('Dividendo, 1 de enero',redondo(reparte),'','El Estado retira el '+pct(DIVIDEND)+' del beneficio anual que no hayas invertido'):''}</dl></aside>
    <section class="em-mes-hoy"><header><h3>${mesLargo(s.date.slice(0,7))}</h3></header>${partidas(r)}</section>
    <section class="em-evolucion"><header><h3>Resultado del mes</h3><strong class="${tono(neto)}">${esc(signed(neto,redondo))}</strong></header>${tren?`<button type="button" class="em-estrella" data-do="model" data-id="${tren.id}">${tresCuartos(g,tren,s.date)}<span><b>${esc(tren.name)}</b>${num(reparto(g,tren).uso)} en servicio</span></button>`:grafica(g,{...p,index:0},{cuantos:6}).html}<footer>${tren?'<span></span>':leyenda}<button type="button" class="btn" data-do="money-tab" data-id="reports">Ver los meses</button></footer></section></div>`;
}
function historico(g,p){
  const {s}=g,todos=meses(s),i=p.index=clamp(p.index||0,0,todos.length-1),r=todos[i],c=amounts(r),{de,h,html}=grafica(g,p,{grande:true});
  const fila=(k,v,t='')=>`<div><dt>${k}</dt><dd class="${t}">${esc(v)}</dd></div>`;
  return `<div class="em-meses"><section class="em-historico"><header>${leyenda}<span></span>${paginas('money-month',de-1-h,de,{antes:'Meses anteriores',despues:'Meses siguientes',paso:k=>Math.min(todos.length-1,Math.max(0,(de-1-k)*MESES))})}${s.reports.length?`<button type="button" class="btn" data-do="money-csv">Exportar</button>`:''}</header>${html}</section>
    <section class="em-mes-hoy"><header><h3>${mesLargo(r.month)}</h3><strong class="${tono(r.profit)}">${esc(signed(r.profit,redondo))}</strong></header><div>${partidas(r)}</div></section>
    <aside class="em-mas"><dl>${fila('Viajeros',short(r.riders))}${fila('Trenes',short(r.trips))}${fila('Puntualidad',num(r.punctuality,0)+' %')}${r.teu?fila('Contenedores',short(r.teu)+' TEU'):fila('Satisfacción',num(r.satisfaction)+' / 100')}</dl><dl>${c.slice(13).map(([k,v])=>fila(breve(k),v?signed(v,redondo):'0 M€',tono(v))).join('')}</dl></aside></div>`;
}
const cuota=(s,n)=>money(n*interestRate(s)/12,n*interestRate(s)/12<10?2:1);
function credito(g){
  const {s}=g,tope=liabilityLimit(s),queda=Math.max(0,Math.floor(tope-s.debt)),max=s.unlimited?1000:Math.max(1,Math.round(Math.max(queda,s.debt))),valor=clamp(g.page.credito??Math.min(250,Math.max(1,queda)),1,max);g.page.credito=valor;
  const paso=max>800?50:max>200?10:1,salto=[1,2,5,10,20,50,100,200,500,1000,2000,5000].find(k=>max/k<=9)||1e4,marcas=Array.from({length:Math.floor(max/salto*5)+1},(_,i)=>i*salto/5),parte=n=>(lim(n/Math.max(1,tope))*100).toFixed(2)+'%';
  return `<div class="em-credito" style="--n:${(valor/max*100).toFixed(2)}%"><aside class="em-caja">${vista(g,'mega-mediterraneo','Un tren junto al mar')}<small>Deuda</small><strong>${esc(money(s.debt,0))}</strong><dl><div><dt>Cuota al mes</dt><dd>${esc(cuota(s,s.debt))}</dd></div><div><dt>Interés anual</dt><dd>${pct(interestRate(s),1)}</dd></div><div><dt>Disponible</dt><dd>${s.unlimited?'Sin límite':esc(money(queda,0))}</dd></div></dl></aside>
    <section class="em-simula"><header><h3>Importe</h3><div class="em-importe"><button type="button" data-do="credit-step" data-id="${-paso}" aria-label="${paso} millones menos">${icon('minus',26)}</button><label><input type="number" id="credit-number" min="1" max="${max}" step="1" value="${valor}" inputmode="numeric" aria-label="Importe en millones de euros"><span>M€</span></label><button type="button" data-do="credit-step" data-id="${paso}" aria-label="${paso} millones más">${icon('plus',26)}</button></div></header>
      <div class="em-regla"><div class="em-regla-marcas" aria-hidden="true">${marcas.map((v,i)=>`<i${i%5?'':' class="larga"'} style="left:${(v/max*100).toFixed(2)}%"></i>`).join('')}</div><span class="em-regla-cursor" aria-hidden="true"></span><input type="range" id="credit-amount" min="1" max="${max}" step="1" value="${valor}" data-max="${max}" aria-label="Importe del crédito" aria-valuetext="${num(valor)} millones de euros"><div class="em-regla-cifras" aria-hidden="true">${marcas.filter((v,i)=>i%5===0).map(v=>`<span style="left:${(v/max*100).toFixed(2)}%${v/max>.94?';translate:-100% 0':''}">${num(v)}</span>`).join('')}</div></div>
      ${s.unlimited?'':`<div class="em-capacidad" title="Parte del límite de ${esc(money(tope,0))}"><div><i class="deuda" style="width:${parte(s.debt)}"></i><i class="nueva" style="width:${parte(Math.min(queda,valor))}"></i></div><p><span><i class="deuda"></i>Deuda</span><span><i class="nueva"></i>Nuevo crédito</span><b>${esc(money(tope,0))}</b></p></div>`}
      <div class="em-opciones"><div><h4>Pedir</h4><dl><div><dt>Cuota al mes</dt><dd>+<b id="credit-cost">${esc(cuota(s,valor))}</b></dd></div><div><dt>Deuda</dt><dd id="credit-after">${esc(money(s.debt+valor,0))}</dd></div></dl><button type="button" class="btn primary" data-do="loan"${disabled(queda<1||s.unlimited)}>Pedir crédito</button></div>
        <div><h4>Devolver</h4><dl><div><dt>Cuota al mes</dt><dd>-<b id="credit-save">${esc(cuota(s,Math.min(valor,s.debt)))}</b></dd></div><div><dt>Deuda</dt><dd id="credit-less">${esc(money(Math.max(0,s.debt-valor),0))}</dd></div></dl><button type="button" class="btn" data-do="repay"${disabled(s.debt<=0)}>Devolver</button></div></div></section></div>`;
}
const SIGNO={loan:'banco',investment:'excavadora',service:'llave',incident:'averia',finance:'billete',award:'medalla',direction:'maletin'};
const POR_COLUMNA=8;
function movimientos(g,p){
  const l=g.s.ledger,dos=innerWidth>720?2:1,porHoja=POR_COLUMNA*dos,de=Math.max(1,Math.ceil(l.length/porHoja)),h=p.hoja=clamp(p.hoja||0,0,de-1),t=l.slice(h*porHoja,(h+1)*porHoja);
  if(!l.length)return '<div class="em-diario"><p class="em-nada">Aún no hay movimientos</p></div>';
  return `<div class="em-diario"><div class="em-asientos">${[t.slice(0,POR_COLUMNA),t.slice(POR_COLUMNA)].filter(c=>c.length).map(c=>`<ol>${c.map(e=>`<li><time>${date(e.day,'short')}</time>${obj(SIGNO[e.family]||'billete',22)}<span title="${esc(e.label)}">${esc(e.label)}</span><b class="${tono(e.amount)}">${esc(signed(e.amount,v=>money(v,Math.abs(v)<100?1:0)))}</b></li>`).join('')}</ol>`).join('')}</div><footer>${paginas('ledger-page',h,de,{antes:'Más recientes',despues:'Más antiguos'})}</footer></div>`;
}
function finances(g,p){
  const tab=p.tab=p.tab||'today';
  return {title:'Finanzas',cover:true,content:`<div class="em-cuentas de-${tab}">${({today:hoy,reports:historico,loans:credito,ledger:movimientos}[tab]||hoy)(g,p)}</div>`};
}
function importe(g,v,escrito=false){
  const r=$('#credit-amount'),n=$('#credit-number'),s=g.s;if(!r)return;
  v=clamp(Math.round(v)||1,1,+r.max);g.page.credito=v;r.value=v;if(!escrito)n.value=v;
  $('.em-credito').style.setProperty('--n',(v/+r.max*100).toFixed(2)+'%');r.setAttribute('aria-valuetext',num(v)+' millones de euros');
  const tope=liabilityLimit(s),nueva=$('.em-capacidad .nueva'),pon=(id,t)=>{$(id).textContent=prosa(t)};
  if(nueva)nueva.style.width=(lim(Math.min(tope-s.debt,v)/Math.max(1,tope))*100).toFixed(2)+'%';
  pon('#credit-cost',cuota(s,v));pon('#credit-after',money(s.debt+v,0));pon('#credit-save',cuota(s,Math.min(v,s.debt)));pon('#credit-less',money(Math.max(0,s.debt-v),0));
}
export function input(g,el,value,finished){
  if(el.id==='credit-amount'){importe(g,el.valueAsNumber);return true}
  if(el.id==='credit-number'){importe(g,el.valueAsNumber,!finished);return true}
  if(el.dataset.curtain!==undefined){
    const value=clamp(Number(el.value),0,100);
    el.parentElement.style.setProperty('--cut',value+'%');
    el.setAttribute('aria-valuetext',`${value} % de 2026 y ${100-value} % de 2027`);
    return true;
  }
  if(!finished)return;
  if(el.dataset.compare!==undefined){
    const mode=el.closest('[data-gallery]')?.dataset.gallery;
    compare(g,value,mode);return true;
  }
}
export function tick(g,newDay,plans){
  if(g.page.kind==='finances'&&g.page.tab!=='loans'&&(newDay||Math.floor(g.s.minute/15)!==g.page.tick)){
    g.page.tick=Math.floor(g.s.minute/15);
    // Las barras se mueven desde donde estaban; la hoja no se vuelve a montar.
    const viejo=$('#sheet .em-cuentas'),molde=document.createElement('template');
    molde.innerHTML=prosa(finances(g,g.page).content);
    if(viejo)funde(viejo,molde.content.querySelector('.em-cuentas'));
  }
  if(plans&&['model','fleet'].includes(g.page.kind))g.render();
}
export const panels={fleet,model,finances};
// Antes de gastar o vender, lo que va a pasar y su precio.
function parte(g,titulo,m,filas,monto,firma,submit){
  g.modal('parte',titulo,`<div class="em-parte"><div class="em-parte-tren">${tresCuartos(g,m,g.s.date)}</div><dl>${filas.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><div class="em-parte-pie"><strong>${esc(monto)}</strong><button type="button" class="btn" data-do="close-modal">Cancelar</button><button type="button" class="btn primary" data-do="confirm">${firma}</button></div></div>`,'slim',{submit});
}
export const actions={
  'fleet-tab':(g,id)=>{Object.assign(g.page,{tab:id,family:'',hoja:0});g.render(false)},
  'fleet-family':(g,id)=>{Object.assign(g.page,{tab:'mine',family:g.page.family===id?'':id,hoja:0});g.render(false)},
  'fleet-page':(g,id)=>{g.page.hoja=+id;g.render(false)},
  'pedido':g=>g.open('fleet','',{tab:'orders'}),
  'model-era':(g,id)=>{g.page.era=id;g.render(false)},
  'plate-mode':(g,key)=>{
    const [id,mode]=key.split('|');compare(g,id,mode);
  },
  'compare-fleet':(g,id)=>compare(g,id),
  'era-train':(g,id)=>{
    const [model,day]=id.split('|');
    const mode=$('[data-gallery]')?.dataset.gallery||'pair';
    const split=$('[data-curtain]')?.valueAsNumber??50;
    return visit(g,'','home',{model,date:day,backToGallery:()=>{
      compare(g,model,mode);
      const curtain=$('[data-curtain]');
      if(curtain){curtain.value=split;curtain.dispatchEvent(new Event('input',{bubbles:true}))}
    },product:productName(STOCK[model],day),...(STOCK[model].freight?{freight:true,teu:27,tonnes:351,occupancy:.75,coches:13}:{})});
  },
  'buy':(g,id)=>g.do('pop-ver','n-'+id),
  'overhaul':(g,id)=>{
    const f=g.s.fleet[id],m=STOCK[id],cost=m.price*f.qty*.046;
    parte(g,'Revisión general',m,[['Serie',esc(m.name)],['Conservación',num(f.condition)+' % a 98 %'],['Plazo','35 días'],['Trenes parados',num(Math.max(1,Math.ceil(f.qty*.24)))+' de '+num(f.qty)]],money(cost),'Revisar',()=>{g.sim.overhaul(id);g.changed()});
  },
  'sell':(g,id)=>{
    const m=STOCK[id],f=g.s.fleet[id];
    parte(g,'Vender un tren',m,[['Serie',esc(m.name)],['Quedarán',count(f.qty-1)]],'+'+money(saleValue(m,f)),'Vender',()=>{g.sim.sell(id);g.changed()});
  },
  'money-tab':(g,id)=>{Object.assign(g.page,{tab:id,hoja:0,index:0,credito:undefined});g.render(false)},
  'money-month':(g,id)=>{g.page.index=+id;g.render(false)},
  'ledger-page':(g,id)=>{g.page.hoja=+id;g.render(false)},
  'credit-step':(g,id)=>{const v=$('#credit-amount').valueAsNumber,p=Math.abs(+id);importe(g,(+id>0?Math.floor(v/p)+1:Math.ceil(v/p)-1)*p)},
  'loan':g=>{g.sim.loan($('#credit-amount').valueAsNumber);g.changed();notice('Crédito concedido.','ok')},
  'repay':g=>{g.sim.repay($('#credit-amount').valueAsNumber);g.changed();notice('Amortización registrada.','ok')},
  'money-csv':g=>{
    const report=g.s.reports.map(r=>[r.month,...amounts(r).map(([,v])=>num(v,4)),num(r.riders),num(r.tonnes||0),num(r.teu||0),num(r.tonneKm||0),num(r.trips),num(r.punctuality,2)]);
    saveFile('balances.csv',csv([['Mes',...amounts(g.s.month).map(([k])=>k+' (M€)'),'Viajeros','Carga neta (t)','TEU','t-km','Trenes','Puntualidad (%)'],...report]),'text/csv;charset=utf-8');
  }
};
