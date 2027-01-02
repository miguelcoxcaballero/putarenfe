import {clamp} from './geo.js';
import {addDays} from './catalogo.js';
import {interestRate,liabilityLimit,workPayments,fundingLeft,saleValue,dividendDue,DIVIDEND} from './partida.js';
import {MODELS,STOCK,FAMILIES,trainName,traction,gaugeName,gaugeSize,productName} from './material.js';
import {visit} from './paradas.js';
import {brandLogo} from '../brands.js';
import {ficha,galeria,barras} from './ventanas.js';
import {$,icon,esc,ib,btn,row,tabs,sub,blurb,field,options,clock,date,money,cash,signed,pct,num,notice,metric,ratio,pair,empty,disabled,labelMonth,distanceLabel,euro,initial,signClass,toggle,saveFile,csv} from './ui.js';

const count=n=>num(n)+(n===1?' unidad':' unidades');
const families=day=>[['','Todas las familias'],...Object.keys(FAMILIES).map(k=>[k,productName({family:k},day)])];
const trainCards=(g,list)=>galeria(list.map((m,i)=>{
  const q=g.s.fleet[m.id].qty,libres=g.sim.ops.free[m.id],puntos=Math.min(q,40);
  return ficha({accion:'model',id:m.id,titulo:m.name,imagen:g.photos.image('train-photos/'+m.photo,g.s.date,m.name,'',i<4,true),marca:num(m.speed)+' km/h',
    nota:(m.freight?m.teu+' TEU':num(m.capacity)+' plazas')+', '+gaugeName(m.gauge).toLowerCase(),
    pie:`<span class="plazas" aria-hidden="true">${Array.from({length:puntos},(_,i)=>`<i class="${i<Math.round(puntos*(q-libres)/q)?'uso':'libre'}"></i>`).join('')}</span><small>${count(q)}, ${num(libres)+(libres===1?' libre':' libres')}</small>`});
}));
const orderRow=(g,order)=>row('model',order.model,STOCK[order.model].name,order.type==='stock'?count(order.qty)+', '+date(order.due):'Revisión hasta el '+date(order.due),'calendar-clock');
function fleet(g,p){
  const {s,sim}=g;
  const tab=p.tab||'mine',q=Object.values(s.fleet).reduce((a,f)=>a+f.qty,0);
  const rented=sim.ops.list.reduce((a,l)=>a+(l.paused||l.blocked?0:l.rented),0);
  const list=MODELS.filter(m=>(!p.family||m.family===p.family)&&s.fleet[m.id].qty);
  const content=[tabs('fleet-tab',[['mine','En parque'],['orders','Pedidos']],tab)];
  content.push(`<button type="button" class="tp-banner" data-do="trenespop">${brandLogo('Trenespop',{decorative:true})}<span>Trenes de segunda mano y a estrenar. Regatea antes de comprar.</span></button>`);
  if(tab==='mine')content.push(`<div class="flota-alto"><div class="cifras">${[['En propiedad',q],['Libres',Object.values(sim.ops.free).reduce((a,b)=>a+b,0)],['Alquilados',rented]].map(([k,v])=>`<div><b>${num(v)}</b><span>${k}</span></div>`).join('')}</div><select aria-label="Filtrar por familia" data-fleet="family">${options(families(s.date),p.family||'')}</select></div>`);
  if(tab==='orders'){
    content.push(`<div>${s.orders.map(q=>orderRow(g,q)).join('')||empty('Sin entregas pendientes','Compra trenes en Trenes Pop o lleva los tuyos al taller.','clipboard-list',btn('trenespop','Abrir Trenes Pop','shopping-bag','','primary'))}</div>`);
    content.push(toggle('autoMaintain',s.autoMaintain,'Mantenimiento preventivo','Revisar las unidades con menos del 74 % de conservación.','session'));
  }else{
    content.push(`<div>${list.length?trainCards(g,list):empty('Sin trenes de esta familia','Búscalos en Trenes Pop.','train-front',btn('trenespop','Abrir Trenes Pop','shopping-bag'))}</div>`);
  }
  return {title:'Material rodante',cover:true,content:`<div class="stack">${content.join('')}</div>`,
    footer:`<div class="actions even">${btn('compare-fleet','Taller 3D','box','s103')}${btn('trenespop','Comprar trenes','shopping-bag','','primary tall')}</div>`};
}
function model(g,p){
  const id=p.id,m=STOCK[id];if(!m)return;
  const {sim,s}=g,f=s.fleet[id],free=sim.ops.free[id];
  const lines=sim.ops.list.filter(l=>l.model===id),orders=s.orders.filter(q=>q.model===id);
  const eligible=m.year<=sim.year||s.unlimited;
  const content=[`<button class="train-strip" data-do="view-train" data-id="${m.id}">
    ${g.photos.image('train-photos/'+m.photo,s.date,m.name,'',true)}<i>${icon('box',16)} 3D</i>
    <span><b>${esc(productName(m,s.date))}</b><small>${num(m.speed)} km/h, ${m.freight?m.teu+' TEU':num(m.capacity)+' plazas'}</small></span></button>
    <p>${esc(m.description)}</p>`];
  content.push(`<div class="metrics three">${metric('En parque',num(f.qty))}${metric('Libres',num(free))}${metric('Estado',f.qty?num(f.condition,1)+' %':'-')}</div>
    <div>${pair('Ancho',gaugeSize(m.gauge))}${pair('Tracción',traction(m))}${pair('Longitud',num(m.length,1)+' m')}
      ${m.freight?pair('Capacidad de carga',m.teu+' TEU, 12 Sgnss'):pair('Plazas sentadas',num(m.seats))}${m.standing?pair('De pie',num(m.standing)):''}\n${pair('Año de referencia',m.year)}${pair('Precio',money(m.price))}${pair('Plazo de entrega',labelMonth(m.lead))}</div>
    `);
  if(m.freight)content.push(btn('freight-line','Crear servicio de mercancías','container','|general|'+m.id,'wide'));
  if(orders.length)content.push(`<div>${sub('Pedidos y revisiones')}${orders.map(o=>orderRow(g,o)).join('')}</div>`);
  if(f.qty)content.push(`<div class="stack tight">
      ${sub('Mantenimiento')}\n${ratio(f.condition/100,f.condition<75?'gold':'','Estado del parque')}
      ${pair('Edad técnica tras reformas',num(f.age,1)+' años')}
      <div class="actions even">${btn('overhaul','Revisar','wrench',id,'',disabled(f.maintenance||f.condition>=98))}${btn('sell','Vender una','coins',id,'',disabled(!free||f.maintenance))}</div></div>`);
  if(lines.length)content.push(`<div>${sub('Líneas asignadas')}${lines.map(l=>row('line',l.id,l.name,l.paused?'En pausa':count(l.need)+', '+l.rented+' en alquiler','route')).join('')}</div>`);
  return {title:m.name,overline:productName(m,s.date),content:`<div class="model-layout">
      <div class="stack model-feature">${content[0]}${btn('compare-fleet','Comparar libreas de 2026 y 2027','palette',id,'wide')}</div>
      <div class="stack">${content.slice(1).join('')}</div>
    </div>`,
    footer:`<div class="actions even">${btn('view-train','Visitar 3D','box',id)}${btn('pop-ver',eligible?'Comprar':'Desde '+m.year,'plus','n-'+id,'primary tall',disabled(!eligible))}</div>`};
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
    return g.photos.image('train-photos/'+m.photo,day,trainName(m,day)+' · '+year,cls,true);
  };
  const button=(year)=>{
    const day=year+'-01-01';
    return `<div class="plate-caption"><b>${year} · ${esc(productName(m,day))}</b>
      ${btn('era-train','Visita 3D','box',m.id+'|'+day,'tiny','aria-label="Visita 3D de '+year+'"')}</div>`;
  };
  const photo=year=>`<figure>${picture(year)}<figcaption>${button(year)}</figcaption></figure>`;
  const wipe=()=>`<div class="plate-split">
    <div class="plate-lens" style="--cut:${split}%">${picture(2027)}${picture(2026,'before')}
      <span class="plate-year first">2026</span><span class="plate-year last">2027</span>
      <span class="cut" aria-hidden="true"><i>${icon('chevron-left',15)}${icon('chevron-right',15)}</i></span>
      <input type="range" min="0" max="100" step="1" value="${split}" aria-label="Comparar las pinturas de 2026 y 2027" aria-valuetext="${split} % de 2026 y ${100-split} % de 2027" data-curtain>
    </div>
    <div class="plate-visits">${button(2026)}${button(2027)}</div>
  </div>`;
  const modeButton=(key,title,symbol)=>btn('plate-mode',title,symbol,m.id+'|'+key,'tiny','aria-pressed="'+(mode===key)+'"');
  g.modal('compare','Taller de material rodante',`<div class="stack catalogue" data-gallery="${mode}" data-train="${m.id}" data-split="${split}" aria-busy="false">
    <div class="plate-head"><div class="plate-controls">
      ${ib('plate-mode','Modelo anterior','chevron-left',next(-1)+'|'+mode,'small')}
      <select aria-label="Modelo" data-compare>${options(MODELS.map(m=>[m.id,m.name]),m.id)}</select>
      ${ib('plate-mode','Modelo siguiente','chevron-right',next(1)+'|'+mode,'small')}
    </div><div class="plate-modes" role="group" aria-label="Vista de las libreas">
      ${modeButton('pair','En paralelo','columns-2') }${modeButton('slide','Superponer','layers')}
    </div></div>
    ${slide?wipe():`<div class="compare-fleet">${photo(2026)}${photo(2027)}</div>`}
    <div class="plate-spec"><span>${esc(gaugeSize(m.gauge))}</span><span>${num(m.speed)} km/h</span><span>${num(m.length,1)} m</span><span>${m.freight?m.teu+' TEU':num(m.seats)+' plazas sentadas'}</span></div>
    ${m.freight?blurb('La decoración de 2027 para mercancías es una adaptación de ten fe. La identidad presentada para viajeros no incluye estas locomotoras.','palette'):''}
  </div>`,'wide gallery',{focus,keep:true});
  if(navigator.connection?.saveData||/^(2g|slow-2g)$/.test(navigator.connection?.effectiveType))return;
  const panel=$('[data-gallery]');
  setTimeout(()=>{
    if(!panel?.isConnected||panel.pending)return;
    const other=next(1);
    if(g.photos.items.get('train-photos/'+STOCK[other].photo)?.modelo3d)workshopPair(g,other,'low');
  },410);
}
function buy(g,id){
  const m=STOCK[id];g.purchase={id,n:1,now:g.s.unlimited};
  g.modal('order','Comprar '+m.name,`<div class="stack">
    <div class="two">${field('Unidades',`<input type="number" value="1" min="1" max="50" data-order="n" id="order-n">`)}
    ${field('Entrega',`<select data-order="now">${options([['no',labelMonth(m.lead)],['yes','Inmediata'+(g.s.unlimited?'':', +19 %')]],g.s.unlimited?'yes':'no')}</select>`)}</div>
    <section id="buy-estimate"></section>
    ${btn('sign-purchase','Confirmar compra','check',id,'primary tall wide')}</div>`);
  quote(g);
}
function quote(g){
  const {id,n,now}=g.purchase,m=STOCK[id];
  const amount=m.price*n*(now&&!g.s.unlimited?1.19:1);
  $('#buy-estimate').innerHTML=pair('Importe',money(amount))+pair('Entrega',now?'Hoy':date(addDays(g.s.date,Math.ceil(m.lead*30.4375))))+
    pair('Saldo restante',g.s.unlimited?'Ilimitado':money(g.s.cash-amount));
  $('[data-do=sign-purchase]').disabled=!Number.isInteger(n)||n<1||n>50||!g.s.unlimited&&amount>g.s.cash;
}
const period=month=>month+'-01';
const amounts=r=>[['Billetes',r.fares],['Portes',r.freight||0],['Ayudas y primas',r.assistance],['Estaciones',r.station],['Otros ingresos',r.income-r.fares-r.assistance-r.station-(r.freight||0)],
  ['Operación de trenes',-r.operations],['Incidencias',-(r.incidents||0)],['Plantilla',-r.payroll],['Alquileres',-r.rentals],['Dirección',-r.management],['Mantenimiento',-r.maintenance],['Intereses',-r.interest],
  ['Resultado operativo',r.income-r.expenses],['Inversión',-r.invested],['Financiación y ventas',r.finances],['Variación de caja',r.income-r.expenses-r.invested+r.finances]];
const statement=r=>`<div class="statement">${amounts(r).map(([k,value],i)=>pair(k,cash(value,2),k==='Resultado operativo'||k==='Variación de caja'?'subtotal '+signClass(value):'')).join('')}</div>`;
function graph(rows){
  const data=rows.slice(0,12).reverse();
  if(!data.length)return '';
  const range=Math.max(1,...data.flatMap(r=>[r.income,r.expenses]));
  return `<figure class="evolution"><div class="bars">${data.map(r=>`<div title="${date(period(r.month),'month')}, ${money(r.profit)}"><i style="height:${100*r.income/range}%"></i><i style="height:${100*r.expenses/range}%"></i>
    <small>${initial(date(period(r.month),'month')).slice(0,1)}</small></div>`).join('')}</div><figcaption><span>Ingresos</span><span>Gastos</span></figcaption></figure>`;
}
function finances(g,p){
  const {sim,s}=g,tab=p.tab||'today',r=s.month,q=sim.expected;
  const alpha=liabilityLimit(s)-s.debt,beta=workPayments(s),forecast=q.income-q.costs;
  const blocks=[tabs('money-tab',[['today','Resumen'],['reports','Balances'],['loans','Crédito'],['ledger','Caja']],tab)];
  if(tab==='today'){
    const filas=amounts(r).slice(0,12).map(([k,v])=>[k,Math.abs(v)]),entra=filas.slice(0,5).filter(f=>f[1]),sale=filas.slice(5).filter(f=>f[1]),f=v=>cash(v,2);
    blocks.push(`<div class="cifras">${[['Tesorería',s.unlimited?'Ilimitada':money(s.cash),'Saldo disponible'],['Resultado diario',signed(forecast),'Estimación con tus líneas',signClass(forecast)],['Deuda',money(s.debt),'Al '+pct(interestRate(s),1)+' anual'],['Pagos por obras',money(beta),'Próximos 30 días']]
      .map(([k,v,n,c=''])=>`<div><span>${k}</span><b class="${c}">${esc(v)}</b><small>${esc(n)}</small></div>`).join('')}</div>
      <div class="mitades"><section>${sub('Entra en '+date(s.date,'month'),'<strong class="total">'+esc(f(r.income))+'</strong>')}${entra.length?barras(entra,'#3987e5',f):'<p class="smallprint">Todavía no hay ingresos este mes.</p>'}</section>
      <section>${sub('Sale en '+date(s.date,'month'),'<strong class="total">'+esc(f(r.expenses))+'</strong>')}${sale.length?barras(sale,'#d95926',f):'<p class="smallprint">Todavía no hay gastos este mes.</p>'}</section></div>`);
    blocks.push(graph(s.reports));
    blocks.push(`<details class="cuenta"><summary>Cuenta completa del mes</summary>${statement(r)}</details>`);
    if(!s.unlimited)blocks.push(`<div>${pair('Dividendo al Estado previsto',cash(dividendDue(s,s.date.slice(0,4)),2))}</div>
      ${blurb('El 1 de enero el Estado retira el '+pct(DIVIDEND)+' del beneficio anual que no hayas invertido en obras, trenes o estaciones. No toca la caja que cubre tu deuda.','landmark')}`);
    blocks.push(`<div>${sub('Actividad')}\n${pair('Viajeros este mes',num(r.riders))}${r.teu?pair('Mercancías',num(r.tonnes)+' t, '+num(r.teu)+' TEU'):''}${pair('Circulaciones',num(r.trips))}${pair('Retrasos de más de 5 min',num(r.delayed))}
      ${pair('Kilómetros recorridos',distanceLabel(r.trainKm,0))}${pair('Satisfacción',num(s.satisfaction,1)+' / 100')}\n${pair('Viajeros desde el inicio',num(s.all.riders))}</div>`);
  }else if(tab==='reports'){
    if(s.reports.length){
      const index=clamp(p.index||0,0,s.reports.length-1),report=s.reports[index];
      blocks.push(graph(s.reports),`<select aria-label="Balance del mes" data-report>${options(s.reports.map((r,i)=>[i,initial(date(period(r.month),'month'))]),index)}</select>
        ${statement(report)}
        <div>${pair('Viajeros',num(report.riders))}${report.teu?pair('Carga neta',num(report.tonnes)+' t, '+num(report.teu)+' TEU')+pair('Trabajo de transporte',num(report.tonneKm)+' t-km'):''}${pair('Trenes',num(report.trips))}${pair('Puntualidad',num(report.punctuality,1)+' %')}\n${pair('Línea más utilizada',report.top?.name||'-')}</div>
        ${btn('money-csv','Exportar balances','download','','wide')}`);
    }else blocks.push(empty('Falta el primer cierre','Cada mes se guarda el balance de la empresa y un informe de circulación.','chart-line',btn('calendar','Avanzar el calendario','calendar-clock','','primary')));
  }else if(tab==='loans'){
    blocks.push(`<div>${pair('Límite de crédito',money(liabilityLimit(s)))}${pair('Deuda',money(s.debt))}${pair('Crédito disponible',money(alpha))}${ratio(s.debt/liabilityLimit(s))}</div>
      <div>${pair('Tipo anual',pct(interestRate(s),1))}${pair('Intereses al mes',money(s.debt*interestRate(s)/12))}\n${pair('Obras pendientes de pago',money(fundingLeft(s)))}</div>
      ${field('Importe en millones de euros',`<input type="number" id="credit-amount" value="${Math.min(250,Math.max(1,Math.floor(alpha)))}" min="1" step="1">`)}
      <div class="actions even">${btn('loan','Pedir préstamo','banknote','','primary',disabled(alpha<1||s.unlimited))}${btn('repay','Amortizar','coins','','',disabled(s.debt<=0))}</div>
      ${blurb('Los intereses se cargan cada día. Si se agota la tesorería, se emplea el crédito disponible. Agotado también el crédito, se pausan las obras privadas y el banco suspende las líneas en pérdidas.','wallet')}`);
  }else{
    blocks.push(`<div>${s.ledger.map(e=>`<div class="journal-item">${pair(e.label,signed(e.amount),signClass(e.amount))}<small>${date(e.day)}, ${clock(e.minute)}</small></div>`).join('')||empty('Sin movimientos extraordinarios','Aquí verás inversiones, premios, ventas y préstamos.','receipt')}</div>`);
  }
  return {title:'Finanzas',content:`<div class="stack">${blocks.join('')}</div>`,cover:true,footer:tab==='today'?btn('money-tab','Financiación y préstamos','wallet','loans','wide'):''};
}
export function input(g,el,value,finished){
  if(el.dataset.order){
    g.purchase[el.dataset.order]=el.dataset.order==='n'?value:value==='yes';quote(g);return true;
  }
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
  if(el.dataset.fleet){g.page.family=value;g.render(false);return true}
  if(el.dataset.report!==undefined){g.page.index=+value;g.render(true);return true}
}
export function tick(g,newDay,plans){
  if(g.page.kind==='finances'&&g.page.tab!=='loans'&&(newDay||Math.floor(g.s.minute/15)!==g.page.tick)){
    g.page.tick=Math.floor(g.s.minute/15);g.render(true);
  }
  if(plans&&['model','fleet'].includes(g.page.kind))g.render();
}
export const panels={fleet,model,finances};
export const actions={
  'fleet-tab':(g,id)=>{g.page.tab=id;g.page.family='';g.render(false)},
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
  'buy':buy,
  'sign-purchase':(g,id)=>{
    const {n,now}=g.purchase;
    const purchase=g.sim.order(id,n,now);
    g.dismiss();g.changed();notice('Compra por '+money(purchase.cost)+', '+date(purchase.due),'ok');
  },
  'overhaul':(g,id)=>{
    const f=g.s.fleet[id],cost=STOCK[id].price*f.qty*.046;
    g.ask('Revisión general','El taller revisará '+count(f.qty)+' en 35 días por '+money(cost)+'. Parte del parque quedará temporalmente fuera de servicio.','Encargar',()=>{
      g.sim.overhaul(id);g.changed();
    });
  },
  'sell':(g,id)=>{
    const m=STOCK[id],f=g.s.fleet[id];
    g.ask('Vender una unidad','Recibirás '+money(saleValue(m,f))+' por una unidad de '+m.name+'.','Vender',()=>{
      g.sim.sell(id);g.changed();
    });
  },
  'money-tab':(g,id)=>{g.page.tab=id;g.render(false)},
  'loan':g=>{g.sim.loan($('#credit-amount').valueAsNumber);g.changed();notice('Crédito concedido.','ok')},
  'repay':g=>{g.sim.repay($('#credit-amount').valueAsNumber);g.changed();notice('Amortización registrada.','ok')},
  'money-csv':g=>{
    const report=g.s.reports.map(r=>[r.month,...amounts(r).map(([,v])=>num(v,4)),num(r.riders),num(r.tonnes||0),num(r.teu||0),num(r.tonneKm||0),num(r.trips),num(r.punctuality,2)]);
    saveFile('balances.csv',csv([['Mes',...amounts(g.s.month).map(([k])=>k+' (M€)'),'Viajeros','Carga neta (t)','TEU','t-km','Trenes','Puntualidad (%)'],...report]),'text/csv;charset=utf-8');
  }
};
