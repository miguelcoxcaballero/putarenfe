import {clamp} from './geo.js';
import {interestRate,liabilityLimit,workPayments,fundingLeft,saleValue,dividendDue,DIVIDEND} from './partida.js';
import {MODELS,STOCK,FAMILIES,trainName,traction,gaugeName,gaugeSize,productName} from './material.js';
import {newLine} from './lineas.js';
import {tinte} from './piezas-linea.js';
import {visit} from './paradas.js';
import {cabeceras,marquesina,pista,obj} from './piezas.js';
import {cabeza,conPerfil,tresCuartos,paginas,lim} from './dibujos-empresa.js';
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
  return `<div class="em-fila"><button type="button" class="em-via" data-do="model" data-id="${m.id}" aria-label="${esc(m.name)}: ${count(f.qty)}, ${num(libres)} libres, conservación ${num(f.condition)} %">
    <span class="em-via-nombre"><b>${esc(m.name)}</b><small>${esc(productName(m,s.date))}</small></span>
    <span class="em-via-tren ancho-${m.gauge}">${cabeza(g,m,s.date)}</span>
    <span class="em-via-cifra"><b>${num(f.qty)}</b></span>
    <span class="em-via-reparto">${tramos(r)}<span><b class="libre" title="Libres">${num(libres)}</b><b class="uso" title="En servicio">${num(uso)}</b>${taller?`<b class="taller" title="En el taller">${num(taller)}</b>`:''}</span></span>
    <span class="em-via-estado ${salud(f.condition)}"><b>${num(f.condition)} %</b><i style="--n:${num(f.condition)}%"></i></span></button>${libres?usar(m,libres):''}</div>`;
}
// Lleva a una línea nueva con esa serie ya elegida.
const usar=(m,libres)=>`<button type="button" class="btn em-usar" data-do="fleet-use" data-id="${m.id}" aria-label="Usar ${esc(m.name)}, ${num(libres)} libres">Usar</button>`;
// Cada pedido avanza de la fábrica, a la izquierda, a la fecha de entrega.
function enCamino(g,o){
  const {s}=g,m=STOCK[o.model],obra=o.type!=='stock',total=Math.max(1,dias(o.start||s.date,o.due)),queda=dias(s.date,o.due);
  return `<button type="button" class="em-via em-pedido" data-do="model" data-id="${m.id}" aria-label="${esc(m.name)}, ${count(o.qty)}, ${obra?'revisión hasta':'llega'} el ${date(o.due)}">
    <span class="em-via-nombre"><b>${esc(m.name)}</b><small>${obra?'Revisión':'Compra'}</small></span>
    <span class="em-via-tren ancho-${m.gauge}" style="--n:${(lim(1-queda/total)*100).toFixed(1)}%">${cabeza(g,m,o.due>s.date?o.due:s.date)}<i></i></span>
    <span class="em-via-cifra"><b>${num(o.qty)}</b></span>
    <span class="em-via-entrega"><b>${faltan(queda)}</b><small>${date(o.due,'short')}</small></span></button>`;
}
function fleet(g,p){
  const {s,sim}=g,pedidos=p.tab==='orders',lista=pedidos?s.orders:mios(g,p.family),de=Math.max(1,Math.ceil(lista.length/POR_PAGINA)),n=p.hoja=clamp(p.hoja||0,0,de-1),trozo=lista.slice(n*POR_PAGINA,(n+1)*POR_PAGINA);
  const suma=k=>mios(g,k).reduce((a,m)=>{const r=reparto(g,m);return {qty:a.qty+r.f.qty,libres:a.libres+r.libres,uso:a.uso+r.uso,taller:a.taller+r.taller}},{qty:0,libres:0,uso:0,taller:0}),t=suma(''),fuera=alquilados(g);
  const familia=k=>{const q=suma(k).qty;return `<button type="button" data-do="fleet-family" data-id="${k}" aria-pressed="${!pedidos&&(p.family||'')===k}"${disabled(!q)}><span>${esc(k?CORTO[k]||productName({family:k},s.date):'Todos')}</span><b>${num(q)}</b></button>`};
  const cabeza=pedidos?'<span>Serie</span><span></span><span>Trenes</span><span>Entrega</span>':'<span>Serie</span><span></span><span>Trenes</span><span class="em-clave"><i class="libre">Libres</i><i class="uso">En uso</i></span><span>Estado</span>';
  return {title:'Trenes',cover:true,content:`<div class="em-parque"><aside class="em-lado"><div class="em-total"><b>${num(t.qty)}</b><small>trenes</small>${tramos({f:t,...t})}<dl><div><dt>Libres</dt><dd>${num(t.libres)}</dd></div><div><dt>En servicio</dt><dd>${num(t.uso)}</dd></div>${t.taller?`<div><dt>En el taller</dt><dd>${num(t.taller)}</dd></div>`:''}${fuera?`<div><dt>Alquilados</dt><dd>${num(fuera)}</dd></div>`:''}</dl></div>
      <nav class="em-familias" aria-label="Familias">${['',...Object.keys(FAMILIES)].map(familia).join('')}</nav></aside>
    <section class="em-vias${pedidos?' pedidos':''}${trozo.length<5?' pocas':''}" style="--r:${trozo.length};--filas:${Math.max(3,trozo.length)}"><header>${cabeza}</header>${trozo.map(x=>pedidos?enCamino(g,x):via(g,x)).join('')||`<figure class="em-hueco">${g.photos.image(pedidos?'rescate/mega-taller':'rescate/mega-estacion',s.date,'','',true)}<figcaption>${pedidos?'No hay pedidos en curso':'No hay trenes de esta familia'}</figcaption></figure>`}
      ${trozo.length&&trozo.length<5?`<figure class="em-hueco em-resto">${g.photos.image('train-photos/'+STOCK[trozo[0].model||trozo[0].id].photo,s.date,'','',true)}</figure>`:''}<footer><label class="em-casilla" title="Revisa los trenes que bajan del 74 %"><input type="checkbox" data-session="autoMaintain"${s.autoMaintain?' checked':''}>Revisión automática</label><button type="button" class="btn" data-do="compare-fleet" data-id="${esc(trozo[0]?.model||trozo[0]?.id||'s103')}">Libreas</button><span></span>${paginas('fleet-page',n,de)}<button type="button" class="btn primary" data-do="trenespop" data-id="${pedidos?'':esc(p.family||'')}">Comprar trenes</button></footer></section></div>`};
}

/* La ficha técnica de una serie. */
cabeceras.set('model',(clase,titulo,{sobre,antes,cerrar})=>marquesina(clase,titulo,{sobre,antes,botones:cerrar}));
const chapa=(g,l)=>`<button type="button" class="em-linea" data-do="line" data-id="${esc(l.id)}" style="--l:${tinte(g,l)}" title="${esc(l.name)}${l.paused?', en pausa':''}"><span>${esc(l.name)}</span></button>`;
function model(g,p){
  const id=p.id,m=STOCK[id];if(!m)return;
  const {sim,s}=g,r=reparto(g,m),{f,libres,uso,taller}=r,lineas=sim.ops.list.filter(l=>l.model===id),pedido=s.orders.find(q=>q.model===id);
  const sale=m.year<=sim.year||s.unlimited,era=p.era||(s.date>='2027-01-01'?'2027':'2026'),dia=era+'-01-01';
  const llega=pedido?`<button type="button" class="em-llega" data-do="pedido"><b>${num(pedido.qty)}</b><small>${pedido.type==='stock'?'en camino':'en revisión'}, ${faltan(dias(s.date,pedido.due))}</small></button>`:'';
  const fila=(k,v,mas='')=>`<div><dt>${k}</dt><dd>${v}${mas?`<small>${mas}</small>`:''}</dd></div>`;
  return {title:m.name,overline:productName(m,dia),content:`<div class="em-ficha${conPerfil(m,dia)?'':' sin-alzado'}"><figure class="em-foto">${g.photos.image('train-photos/'+m.photo,dia,trainName(m,dia)+', '+era,'',true)}
      <div class="em-libreas" role="group" aria-label="Librea">${['2026','2027'].map(y=>`<button type="button" data-do="model-era" data-id="${y}" aria-pressed="${era===y}">${y}</button>`).join('')}</div><button type="button" class="em-entra em-compara" data-do="compare-fleet" data-id="${id}">Comparar</button>
      <button type="button" class="em-entra" data-do="view-train" data-id="${id}">${icon('box',20)}Ver en 3D</button></figure>
    ${conPerfil(m,dia)?`<div class="em-alzado"><div class="em-alzado-tren ancho-${m.gauge}">${cabeza(g,m,dia)}</div></div>`:''}
    <section class="em-tecnica"><dl>${fila('Velocidad',num(m.speed)+' km/h',`<i class="em-escala" style="--n:${(m.speed/3.6).toFixed(1)}%"></i>`)}${m.freight?fila('Carga',m.teu+' TEU'):fila('Plazas',num(m.seats),m.standing?num(m.standing)+' de pie':'')}${fila('Tracción',esc(traction(m)))}${fila('Ancho de vía',`<span class="em-ancho ancho-${m.gauge}">${esc(gaugeName(m.gauge))}</span>`,esc(gaugeSize(m.gauge)))}${fila('Longitud',num(m.length)+' m')}</dl>${pista(m.description,'dcha')}
      ${f.qty?`<div class="em-mios"><div class="em-mios-cifras"><span><b>${num(f.qty)}</b><small>en total</small></span><span><b class="libre">${num(libres)}</b><small>libres</small></span><span><b>${num(uso)}</b><small>en servicio</small></span>${taller?`<span><b class="taller">${num(taller)}</b><small>en el taller</small></span>`:''}${pedido?.type==='stock'||pedido&&!taller?llega:''}${libres?usar(m,libres):''}</div>${tramos(r)}
        <div class="em-mios-estado ${salud(f.condition)}"><span>Conservación</span><i style="--n:${num(f.condition)}%"></i><b>${num(f.condition)} %</b></div>
        ${lineas.length?`<div class="em-lineas">${lineas.slice(0,2).map(l=>chapa(g,l)).join('')}${lineas.length>2?`<button type="button" class="em-mas-lineas" data-do="lines" aria-label="Ver las ${num(lineas.length)} líneas">+${lineas.length-2}</button>`:''}</div>`:''}</div>`
        :`<div class="em-mios em-ninguno">${pedido?`<div class="em-mios-cifras">${llega}</div>`:''}</div>`}
      <div class="em-compra"><span><b>${sale?esc(money(m.price)):m.year}</b><small>${sale?'Entrega en '+esc(labelMonth(m.lead).replace(/ y .*/,'')):'Aún no está a la venta'}</small></span><div class="em-botones">${f.qty?`<button type="button" class="btn" data-do="overhaul" data-id="${id}"${disabled(f.maintenance||f.condition>=98)}>Revisar</button><button type="button" class="btn" data-do="sell" data-id="${id}"${disabled(!libres||f.maintenance)}>Vender</button>`:''}<button type="button" class="btn primary" data-do="pop-ver" data-id="n-${id}"${disabled(!sale)}>Comprar</button></div></div></section></div>`};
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
  g.modal('compare','Libreas',`<div class="catalogue em-taller" tabindex="-1" data-gallery="${mode}" data-train="${m.id}" data-split="${split}" aria-busy="false">
    <div class="plate-head"><div class="plate-controls">
      ${ib('plate-mode','Modelo anterior','chevron-left',next(-1)+'|'+mode)}
      <select aria-label="Modelo" data-compare>${options(MODELS.map(m=>[m.id,m.name]),m.id)}</select>
      ${ib('plate-mode','Modelo siguiente','chevron-right',next(1)+'|'+mode)}
    </div><div class="plate-modes" role="group" aria-label="Vista de las libreas">${modeButton('pair','Lado a lado')}${modeButton('slide','Superpuestas')}</div></div>
    ${slide?wipe():`<div class="compare-fleet">${photo(2026)}${photo(2027)}</div>`}
  </div>`,'gallery',{focus:focus||'.em-taller',keep:true});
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
const BREVE={'Intereses':'Intereses del crédito','Ayudas y primas':'Ayudas','Otros ingresos':'Otros','Operación de trenes':'Energía y vías','Financiación y ventas':'Crédito y ventas','Variación de caja':'Variación'};
const breve=k=>BREVE[k]||k;
const cifra=v=>num(v,Math.abs(v)<10?2:Math.abs(v)<100?1:0);
const redondo=v=>cash(v,Math.abs(v)<100?1:0);
const tono=v=>v<0?'mal':v>0?'bien':'';
// El mes en curso y los cerrados, del más nuevo al más antiguo.
const meses=s=>{const r=s.month;return [{...r,month:s.date.slice(0,7),vivo:true,profit:r.income-r.expenses,cash:s.cash,debt:s.debt,punctuality:r.trips?100*(1-r.delayed/r.trips):s.punctuality,satisfaction:s.satisfaction},...s.reports]};
const mesLargo=m=>esc(initial(date(period(m),'month')));
const mesCorto=m=>esc(initial(new Intl.DateTimeFormat('es',{month:'short',timeZone:'UTC'}).format(dateOf(period(m)))).replace('.',''));
// Conceptos en barras, de mayor a menor. El ancho es la parte del mayor concepto de los dos lados.
// En el resumen, lo que no llega a la vigésima parte de su lado va junto en «Otros».
function partidas(r,todo=false){
  const a=amounts(r),orden=(l,total,tope)=>{
    const v=l.map(([k,x])=>[breve(k),Math.abs(x)]).sort((p,q)=>q[1]-p[1]);
    if(todo)return v;
    const resto=v.slice(1).filter(([k,x],i)=>k==='Otros'||x<total*.05||i>=tope-1).filter(f=>f[1]>.005),fijos=v.filter(f=>f[1]>.005&&!resto.includes(f));
    if(!fijos.length)return v.slice(0,3);
    return resto.length>1?[...fijos,['Otros',resto.reduce((n,f)=>n+f[1],0),resto.map(f=>f[0]+', '+cash(f[1],2)).join('\n')]]:[...fijos,...resto];
  };
  const L=[orden(a.slice(0,5),r.income,4),orden(a.slice(5,12),r.expenses,5)],mayor=Math.max(1e-9,...L.flat().map(f=>f[1]));
  const grupo=(t,total,l,c)=>`<section class="em-partidas ${c}" style="--filas:${l.length+1}"><header><h3>${t}</h3><b>${redondo(total)}</b></header>${l.map(([k,v,mas])=>`<div class="em-partida" title="${esc(mas||k+', '+cash(v,2))}"><span>${esc(k)}</span><i style="--n:${(v/mayor*100).toFixed(1)}%"></i><b>${cifra(v)}</b></div>`).join('')}</section>`;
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
// Las tres líneas que más ganan y las tres que más pierden. Sin servicio todavía este mes, lo previsto para un día.
function lineas(g,junto=false){
  const {s,sim}=g,mes=sim.ops.list.map(l=>{const r=s.month.byLine?.[l.id];return r&&{l,v:r.income-r.expenses}}).filter(q=>q&&Math.abs(q.v)>=.005),dia=!mes.length;
  const todas=(dia?sim.ops.list.filter(l=>!l.paused&&!l.blocked&&l.stats).map(l=>({l,v:l.stats.profit})):mes).sort((a,b)=>b.v-a.v),bien=todas.filter(q=>q.v>0),mal=todas.filter(q=>q.v<0).reverse(),mas=n=>Math.max(3,junto&&n?3:6-n),ganan=bien.slice(0,mas(mal.length)),pierden=mal.slice(0,mas(bien.length)),mayor=Math.max(1e-9,...[...ganan,...pierden].map(q=>Math.abs(q.v)));
  const fila=({l,v})=>`<button type="button" class="em-rinde ${tono(v)}" data-do="line" data-id="${esc(l.id)}" style="--l:${tinte(g,l)};--n:${(Math.abs(v)/mayor*100).toFixed(1)}%"><span>${esc(l.name)}</span><i></i><b>${junto?(v>0?'+':'-')+num(Math.abs(v),Math.abs(v)<1?2:1):esc(signed(v,x=>cash(x,Math.abs(x)<1?2:1)))}</b></button>`;
  if(!todas.length)return '<button type="button" class="btn em-abre" data-do="new-line">Crear una línea</button>';
  const grupo=(t,q)=>q.length?`<section><h4>${t}</h4>${q.map(fila).join('')}</section>`:'';
  return `<div class="em-rinden${junto&&ganan.length&&pierden.length?' junto':''}" style="--filas:${ganan.length+pierden.length}">${grupo(dia?'Ganan, al día':'Ganan',ganan)}${grupo(dia?'Pierden, al día':'Pierden',pierden)}</div>`;
}
function hoy(g,p){
  const {s,sim}=g,r=s.month,q=sim.expected,manana=q.income-q.costs,obras=workPayments(s),neto=r.income-r.expenses,reparte=!s.unlimited?dividendDue(s,s.date.slice(0,4)):0;
  const pocos=meses(s).length<3;
  const fila=(k,v,c='',t='')=>`<div${t?` title="${esc(t)}"`:''}><dt>${k}</dt><dd class="${c}">${esc(v)}</dd></div>`;
  return `<div class="em-resumen${pocos?'':' con-meses'}"><aside class="em-caja">${vista(g,'hito','Viajeros suben a un tren')}<small>En caja</small><strong>${s.unlimited?'Sin límite':esc(money(s.cash,Math.abs(s.cash)<100?1:0))}</strong>
      <dl>${fila('Previsión diaria',diario(manana),tono(manana))}${fila('Deuda',s.debt>0?money(s.debt):r.interest>.005?'Saldada':'Ninguna','',s.debt>0?'Al '+pct(interestRate(s),1)+' anual':r.interest>.005?'Este mes se pagaron '+cash(r.interest,2)+' de intereses':'')}${obras>0?fila('Obras, 30 días',money(obras),'',fundingLeft(s)>0?'Pendiente en total, '+money(fundingLeft(s)):''):''}${reparte>=5?fila('Dividendo, 1 de enero',redondo(reparte),'','El Estado retira el '+pct(DIVIDEND)+' del beneficio anual que no hayas invertido'):''}</dl></aside>
    <section class="em-mes-hoy"><header><h3>${mesLargo(s.date.slice(0,7))}</h3></header>${partidas(r)}</section>
    <section class="em-evolucion"><header><h3>Resultado del mes</h3><strong class="${tono(neto)}">${esc(signed(neto,redondo))}</strong></header>${pocos?'':grafica(g,{...p,index:0},{cuantos:6}).html}${lineas(g,!pocos)}</section></div>`;
}
function historico(g,p){
  const {s}=g,todos=meses(s),i=p.index=clamp(p.index||0,0,todos.length-1),r=todos[i],c=amounts(r),{de,h,html}=grafica(g,p,{grande:true});
  const fila=(k,v,t='')=>`<div><dt>${k}</dt><dd class="${t}">${esc(v)}</dd></div>`;
  return `<div class="em-meses"><section class="em-historico"><header>${leyenda}<span></span>${paginas('money-month',de-1-h,de,{antes:'Meses anteriores',despues:'Meses siguientes',paso:k=>Math.min(todos.length-1,Math.max(0,(de-1-k)*MESES))})}${s.reports.length?`<button type="button" class="btn" data-do="money-csv">Exportar</button>`:''}</header>${html}</section>
    <section class="em-mes-hoy"><header><h3>${mesLargo(r.month)}</h3><strong class="${tono(r.profit)}">${esc(signed(r.profit,redondo))}</strong></header><div>${partidas(r,true)}</div></section>
    <aside class="em-mas"><dl>${fila('Viajeros',short(r.riders))}${fila('Trenes',short(r.trips))}${fila('Puntualidad',num(r.punctuality,0)+' %')}${r.teu?fila('Contenedores',short(r.teu)+' TEU'):fila('Satisfacción',num(r.satisfaction)+' / 100')}</dl><dl>${c.slice(13).map(([k,v])=>fila(breve(k),v?signed(v,redondo):'0 M€',tono(v))).join('')}</dl></aside></div>`;
}
const cuota=(s,n)=>money(n*interestRate(s)/12,n*interestRate(s)/12<10?2:1);
const previsto=g=>g.sim.expected.income-g.sim.expected.costs;
// Lo que cambia al mover la regla: deuda, intereses y lo que queda cada día.
function efecto(g,v){
  const {s}=g,pide=g.page.modo!=='devuelve',mueve=pide?v:-Math.min(v,s.debt),antes=previsto(g),dia=x=>x*interestRate(s)/365.25,queda=antes-dia(mueve),bruto=Math.max(antes+dia(s.debt),dia(s.debt+mueve),1e-9);
  return {deuda:money(s.debt+mueve,0),cuota:cuota(s,s.debt+mueve),queda,antes,parte:(lim(dia(s.debt+mueve)/bruto)*100).toFixed(1)+'%'};
}
const diario=v=>signed(v,x=>cash(x,Math.abs(x)<10?2:1));
function credito(g){
  const {s}=g,tope=liabilityLimit(s),queda=Math.max(0,Math.floor(tope-s.debt)),pide=g.page.modo!=='devuelve'||s.debt<=0;if(pide)g.page.modo='pide';
  const max=s.unlimited?1000:Math.max(1,Math.ceil(pide?queda:s.debt)),valor=clamp(g.page.credito??Math.min(250,max),1,max);g.page.credito=valor;
  const paso=max>800?50:max>200?10:1,salto=[1,2,5,10,20,50,100,200,500,1000,2000,5000].find(k=>max/k<=9)||1e4,marcas=Array.from({length:Math.floor(max/salto*5)+1},(_,i)=>i*salto/5),parte=n=>(lim(n/Math.max(1,tope))*100).toFixed(2)+'%',e=efecto(g,valor),faltaCaja=!pide&&s.cash<Math.min(valor,s.debt);
  const modo=(k,t,no)=>`<button type="button" data-do="credit-mode" data-id="${k}" aria-pressed="${(pide?'pide':'devuelve')===k}"${disabled(no)}>${t}</button>`;
  return `<div class="em-credito ${pide?'pide':'devuelve'}" style="--n:${(valor/max*100).toFixed(2)}%"><aside class="em-caja">${vista(g,'mega-mediterraneo','Un tren junto al mar')}<small>Deuda</small><strong>${esc(money(s.debt,0))}</strong><dl><div><dt>Intereses al mes</dt><dd>${esc(cuota(s,s.debt))}</dd></div><div><dt>Interés anual</dt><dd>${pct(interestRate(s),1)}</dd></div><div><dt>Disponible</dt><dd>${s.unlimited?'Sin límite':esc(money(queda,0))}</dd></div></dl></aside>
    <section class="em-simula"><header><div class="em-modo" role="group" aria-label="Operación">${modo('pide','Pedir')}${modo('devuelve','Devolver',s.debt<=0)}</div><div class="em-importe"><button type="button" data-do="credit-step" data-id="${-paso}" aria-label="${paso} millones menos">${icon('minus',26)}</button><label><input type="number" id="credit-number" min="1" max="${max}" step="1" value="${valor}" inputmode="numeric" aria-label="Importe en millones de euros"><span>M€</span></label><button type="button" data-do="credit-step" data-id="${paso}" aria-label="${paso} millones más">${icon('plus',26)}</button></div></header>
      <div class="em-regla"><div class="em-regla-marcas" aria-hidden="true">${marcas.map((v,i)=>`<i${i%5?'':' class="larga"'} style="left:${(v/max*100).toFixed(2)}%"></i>`).join('')}</div><span class="em-regla-cursor" aria-hidden="true"></span><input type="range" id="credit-amount" min="1" max="${max}" step="1" value="${valor}" data-max="${max}" aria-label="Importe" aria-valuetext="${num(valor)} millones de euros"><div class="em-regla-cifras" aria-hidden="true">${marcas.filter((v,i)=>i%5===0).map(v=>`<span style="left:${(v/max*100).toFixed(2)}%${v/max>.94?';translate:-100% 0':''}">${num(v)}</span>`).join('')}</div></div>
      ${s.unlimited?'':`<div class="em-capacidad" title="Parte del límite de ${esc(money(tope,0))}"><div><i class="deuda" style="width:${parte(pide?s.debt:Math.max(0,s.debt-valor))}"></i><i class="nueva" style="width:${parte(Math.min(pide?queda:s.debt,valor))}"></i></div><p><span><i class="deuda"></i>Deuda</span><span><i class="nueva"></i>${pide?'Nuevo crédito':'Se devuelve'}</span><b>${esc(money(tope,0))}</b></p></div>`}
      <div class="em-efecto"><dl><div><dt>Deuda</dt><dd id="credit-after">${esc(e.deuda)}</dd></div><div><dt>Intereses al mes</dt><dd id="credit-cost">${esc(e.cuota)}</dd></div><div><dt>Capital</dt><dd title="Se devuelve cuando quieras, entero o por partes">Sin plazo</dd></div></dl>
        <div class="em-dia ${e.queda<0?'mal':'bien'}" style="--parte:${e.parte}"><p><span>Previsión diaria</span><small>${esc(diario(e.antes))}</small>${icon('arrow-right',20)}<b id="credit-day">${esc(diario(e.queda))}</b></p><i title="Parte que se llevan los intereses"></i></div>
        <button type="button" class="btn primary" data-do="${pide?'loan':'repay'}"${disabled(pide?queda<1||s.unlimited:faltaCaja)}>${pide?'Pedir crédito':'Devolver'}</button></div></section></div>`;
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
  v=clamp(Math.round(v)||1,1,+r.max);
  // La regla suena al pasar por cada marca, como un trinquete.
  const marca=Math.floor(v/+r.max*40);if(!escrito&&marca!==g.page.marca&&performance.now()-(g.page.sono||0)>60){if(g.page.marca!==undefined&&g.pref.sound)g.audio?.gesture('credit-step',false,'');g.page.sono=performance.now()}g.page.marca=marca;
  g.page.credito=v;r.value=v;if(!escrito)n.value=v;
  $('.em-credito').style.setProperty('--n',(v/+r.max*100).toFixed(2)+'%');r.setAttribute('aria-valuetext',num(v)+' millones de euros');
  const pide=g.page.modo!=='devuelve',tope=liabilityLimit(s),ancho=n=>(lim(n/Math.max(1,tope))*100).toFixed(2)+'%',barra=$('.em-capacidad'),e=efecto(g,v),dia=$('.em-dia'),pon=(id,t)=>{$(id).textContent=prosa(t)};
  if(barra){$('.nueva',barra).style.width=ancho(Math.min(pide?tope-s.debt:s.debt,v));$('.deuda',barra).style.width=ancho(pide?s.debt:Math.max(0,s.debt-v))}
  pon('#credit-after',e.deuda);pon('#credit-cost',e.cuota);pon('#credit-day',diario(e.queda));
  dia.classList.toggle('mal',e.queda<0);dia.classList.toggle('bien',e.queda>=0);dia.style.setProperty('--parte',e.parte);
  if(!pide)$('[data-do=repay]').disabled=s.cash<Math.min(v,s.debt);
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
  g.modal('parte',titulo,`<div class="em-parte" tabindex="-1"><div class="em-parte-tren">${tresCuartos(g,m,g.s.date)}</div><dl>${filas.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><div class="em-parte-pie"><strong>${esc(monto)}</strong><button type="button" class="btn" data-do="close-modal">Cancelar</button><button type="button" class="btn primary" data-do="confirm">${firma}</button></div></div>`,'slim',{submit,focus:'.em-parte'});
}
export const actions={
  'fleet-tab':(g,id)=>{Object.assign(g.page,{tab:id,family:'',hoja:0});g.render(false)},
  'fleet-family':(g,id)=>{Object.assign(g.page,{tab:'mine',family:g.page.family===id?'':id,hoja:0});g.render(false)},
  'fleet-page':(g,id)=>{g.page.hoja=+id;g.render(false)},
  'fleet-use':(g,id)=>{
    if(STOCK[id].freight)return g.do('freight-line','|general|'+id);
    newLine(g,[],{...g.sim.draft([]),model:id});
  },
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
    parte(g,'Revisar '+m.name,m,[['Conservación',`<span class="em-mejora ${salud(f.condition)}" style="--a:${num(f.condition)}%"><i></i><small>${num(f.condition)}</small>${icon('arrow-right',18)}<b>98 %</b></span>`],['Plazo','35 días'],['Trenes parados',num(Math.max(1,Math.ceil(f.qty*.24)))+' de '+num(f.qty)]],money(cost),'Revisar',()=>{g.sim.overhaul(id);g.changed()});
  },
  'sell':(g,id)=>{
    const m=STOCK[id],f=g.s.fleet[id];
    parte(g,'Vender un '+m.name,m,[[f.qty===2?'Queda':'Quedan',num(f.qty-1)]],'+'+money(saleValue(m,f)),'Vender',()=>{g.sim.sell(id);g.changed()});
  },
  'money-tab':(g,id)=>{Object.assign(g.page,{tab:id,hoja:0,index:0,credito:undefined});g.render(false)},
  'money-month':(g,id)=>{g.page.index=+id;g.render(false)},
  'ledger-page':(g,id)=>{g.page.hoja=+id;g.render(false)},
  'credit-mode':(g,id)=>{Object.assign(g.page,{modo:id,credito:undefined});g.render(false)},
  'credit-step':(g,id)=>{const v=$('#credit-amount').valueAsNumber,p=Math.abs(+id);importe(g,(+id>0?Math.floor(v/p)+1:Math.ceil(v/p)-1)*p)},
  'loan':g=>{g.sim.loan($('#credit-amount').valueAsNumber);g.changed();notice('Crédito concedido.','ok')},
  'repay':g=>{g.sim.repay($('#credit-amount').valueAsNumber);g.changed();notice('Amortización registrada.','ok')},
  'money-csv':g=>{
    const report=g.s.reports.map(r=>[r.month,...amounts(r).map(([,v])=>num(v,4)),num(r.riders),num(r.tonnes||0),num(r.teu||0),num(r.tonneKm||0),num(r.trips),num(r.punctuality,2)]);
    saveFile('balances.csv',csv([['Mes',...amounts(g.s.month).map(([k])=>k+' (M€)'),'Viajeros','Carga neta (t)','TEU','t-km','Trenes','Puntualidad (%)'],...report]),'text/csv;charset=utf-8');
  }
};
