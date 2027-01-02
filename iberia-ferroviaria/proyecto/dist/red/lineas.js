import {meshActions} from './malla.js';
import {boardAt,nextDeparture} from './embarque.js';
import {projectServices,linePreferences} from './obras.js';
import {FREIGHT,commodity,cargoDraft,nearestTerminal,freightRate} from './logistica.js';
import {clamp,coordinates,distance,project} from './geo.js';
import {shortName,addDays} from './catalogo.js';
import {perfil} from './perfiles.js';
import {mapita} from './ventanas.js';
import {meta} from './metas.js';
import {planGeometry,planPoints} from './red.js';
import {patterns,departuresOf,departureNo,duty,runs,leaseEntry,TRACK_EASY,TRACK_LIMIT} from './operaciones.js';
import {productName,STOCK,MODELS,palette,traction,fareFor,gaugeSize} from './material.js';
import {finder,visit} from './paradas.js';
import {cabeceras,marquesina,pista,diorama} from './piezas.js';
import {salidas as tableroSalidas} from './pantalla.js';
import {serviceDepartures} from './circulacion.js';
import {lateral,retrato,encaja,hueco,euros,tono,ganancia,cifra,barra,escala,tramoEn,avanceEn,enMarcha,semana,mallaLinea,esquemaRed,enRuta,regla,corre,opciones,dura,hoja,pasahojas,movil,tinte,ponVias,reparteParadas,repinta} from './piezas-linea.js';
import {$,$$,icon,esc,field,checked,options,clock,readTime,date,money,pct,num,notice,color,disabled,distanceLabel,euro,saveFile,csv,funde,ib} from './ui.js';

export const chip=l=>`<i class="line-chip" style="--ink-line:${color(l.color)}">${esc(l.id)}</i>`;
export const lineName=(g,stations)=>stations.length>1?g.cat.name(stations[0],g.s)+' – '+g.cat.name(stations.at(-1),g.s):'Mi nueva línea';
const pin=(g,id,i,shade='#f3b04a',soft=false)=>({id,node:g.cat.node(id,g.s),label:i+1,color:shade,soft});
const corto=(g,id)=>shortName(g.cat.name(id,g.s));
const extremos=(g,l)=>[corto(g,l.stations[0]),corto(g,l.stations.at(-1))];
// La flecha de volver está siempre: si no hay de dónde se vino, lleva a la pantalla de arriba.
export const vuelve=(o,accion,id='')=>o.antes||ib(accion,'Atrás','arrow-left',id,'before');
const unidades=n=>num(n)+(n===1?' tren':' trenes');

const corta=t=>t.replace(/^(Madrid|Barcelona)[-\s].*/,'$1').replace(/ · /g,', ');

/* ---------- Todas las líneas: esquema de la red y cuadro de servicio ---------- */
const marcha=g=>{
  const q=g.page.esquema;if(!q)return '';
  return g.sim.ops.list.flatMap(l=>!l.plan.ok||!q.rutas[l.id]?[]:enMarcha(g,l.id).map(({t,min})=>{
    const [i,f]=tramoEn(l.plan,min,t.back),r=q.rutas[l.id][i];if(!r)return '';
    const [x,y]=enRuta(r,f);return `<circle data-key="${esc(t.id)}" r="4.5" class="${t.delay>5?'tarde':''}" style="transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px)"/>`})).join('');
};
function filaLinea(g,l){
  const q=l.stats,viva=q&&!l.paused&&!l.blocked,[a,b]=extremos(g,l).map(corta),n=q?.freight?q.regularity:(q?.satisfaction||0)/100;
  const estado=l.blocked?'Requiere atención: '+l.blocked:l.paused?'En pausa':'En servicio';
  return `<button type="button" class="ln-fila ${viva?'':'quieta'}" data-do="line" data-id="${esc(l.id)}" data-key="${esc(l.id)}" data-l="${esc(l.id)}" style="--lin:${tinte(g,l)}" aria-label="${esc(l.name+', '+estado+(viva?', '+num(l.count)+' salidas por sentido con '+unidades(l.need)+', resultado '+euros(q.profit)+', ocupación '+pct(q.occupancy):''))}">
    <b class="ln-num">${esc(l.id.replace(/^L/,''))}</b><span class="ln-par"><b>${esc(a)}</b><b>${esc(b)}</b></span>${lateral(g,l.model)}
    ${viva?`<span class="ln-dat ln-doble">${num(l.count)}<small>${unidades(l.need)}</small></span><span class="ln-dat ${q.occupancy>.95?'mal':''}">${pct(q.occupancy)}${barra(q.occupancy,'Ocupación')}</span><span class="ln-dat ${n>=.72?'bien':n<.45?'mal':''}">${pct(n)}${barra(n,'Satisfacción')}</span>${ganancia(q.profit)}`:
      `<span class="ln-parada ${l.blocked?'mal':''}">${icon(l.blocked?'triangle-alert':'pause',20)}${esc(l.blocked||'En pausa')}</span>`}</button>`;
}
function lines(g,p){
  const {sim}=g,sort=p.tab||'all',todas=sim.ops.list,paradas=todas.filter(l=>l.blocked||l.paused).length;
  const list=todas.filter(l=>sort==='all'||(sort==='running')===(!l.blocked&&!l.paused));
  const saldo=todas.reduce((n,l)=>n+(l.paused||l.blocked?0:l.stats?.profit||0),0),anchoEsq=Math.min(1800,innerWidth-67)*.36-17,letra=600/anchoEsq,caben=movil()?Math.max(2,Math.floor((innerHeight-484)/84)):Math.max(5,Math.min(12,Math.floor((innerHeight-366)/48))),h=hoja(list,caben,p.hoja);
  const q=p.esquema=esquemaRed(todas.map(l=>({id:l.id,nombre:l.name,color:tinte(g,l),quieta:l.paused||!!l.blocked,paradas:l.stations.map(id=>{const n=g.cat.node(id,g.s);return n&&{c:coordinates(n),nombre:corta(corto(g,id))}}).filter(Boolean)})),...(movil()?[600,262,[25,20]]:[600,Math.round(letra*(innerHeight-266)),[Math.max(19,16*letra),Math.max(17,14.5*letra)]]));
  const nueva=`<button type="button" class="btn primary" data-do="new-line">Nueva línea</button>`;
  if(!todas.length)return {title:'Líneas',cover:true,content:`<div class="ln-vacia"><img src="${diorama('lineas')}" alt=""><button type="button" class="btn primary" data-do="first-line">Madrid – Sevilla</button><button type="button" class="btn" data-do="new-line">Otra línea</button></div>`,
    footer:''};
  return {title:'Líneas',cover:true,
    content:`<div class="ln-dos-partes"><figure class="ln-esquema">${q?.svg||''}</figure>
      <div class="ln-cuadro">${paradas||sort!=='all'?opciones('lines-filter',[['all',`Todas ${todas.length}`],['running',`En marcha ${todas.length-paradas}`],['paused',`Detenidas ${paradas}`]],sort,'Filtro'):''}
        <div class="ln-cabeza" aria-hidden="true"><span>Línea</span><span>Tren</span><span>Por sentido</span><span>Ocupación</span><span>Agrado</span><span>Al día</span></div>
        <div class="ln-filas" style="--filas:${h.total>1?caben:Math.max(4,h.trozo.length)}">${h.trozo.map(l=>filaLinea(g,l)).join('')}</div>${h.total>1?pasahojas('lines-hoja',h):''}</div></div>`,
    footer:`<div class="ln-pie">${cifra(num(sim.expected.riders),'viajeros al día')}${cifra(num(sim.today.length),'salidas al día')}${sim.expected.tonnes?cifra(num(sim.expected.tonnes)+' t','mercancía al día'):''}${cifra(euros(saldo),'al día',{t:tono(saldo),titulo:'Suma de las líneas en un día completo'})}
      <span class="ln-hueco"></span><button type="button" class="btn" data-do="cargo">Mercancías</button>${nueva}</div>`,
    after:()=>{
      const m=$('#sheet [data-moviles]');if(m)m.innerHTML=marcha(g);
      const caja=$('#sheet .ln-dos-partes');if(!caja)return;
      caja.onpointerover=e=>{const id=e.target.closest('[data-l]')?.dataset.l||'';caja.classList.toggle('mira',!!id);for(const n of $$('[data-l]',caja))n.classList.toggle('es',n.dataset.l===id)};
      caja.onpointerleave=()=>{caja.classList.remove('mira');for(const n of $$('.es[data-l]',caja))n.classList.remove('es')};
    }};
}

/* ---------- Una línea: malla de trenes, pantalla de salidas y cuentas ---------- */
const vivosDe=(g,l,x)=>{
  const pasos=escala(l.plan);
  return `<i class="ln-ahora" style="left:${clamp(x(g.s.minute),0,100).toFixed(2)}%"></i>`+enMarcha(g,l.id).map(({t,min})=>{const r=x(g.s.minute+(t.age||0));
    return `<button type="button" class="ln-punto ${t.delay>5?'tarde':''}" data-key="${esc(t.id)}" data-do="trip" data-id="${esc(t.id)}" style="left:${r.toFixed(2)}%;top:${(100*avanceEn(l.plan,pasos,min,t.back)).toFixed(2)}%" aria-label="${esc('Tren '+departureNo(l,t.back,t.index)+(t.delay?', '+t.delay+' min de demora':', en hora'))}" title="${esc(departureNo(l,t.back,t.index))}${t.delay?' +'+t.delay+' min':''}"></button>`}).join('');
};
function malla(g,l,p){
  const ida=departuresOf(l),vuelta=departuresOf(l,true),hoy=runs(g.s.date,l.days)&&!l.paused&&!l.blocked;
  const m=mallaLinea({plan:l.plan,ida,vuelta,tinte:tinte(g,l),nombres:l.plan.stops.map((s,i)=>corto(g,l.stations[i]??s.id)),ahora:g.s.minute,ids:(v,i)=>l.id+(v?'.v.':'.i.')+i});
  p.x=hoy?m.x:null;return m.html;
}
function pantallaLinea(g,l,p){
  const [a,b]=extremos(g,l),hoy=runs(g.s.date,l.days)&&!l.paused&&!l.blocked,hueco=movil()?Math.min(640,innerHeight-150)-176:innerHeight-308,alto=movil()?6:Math.max(6,Math.round((hueco-56)/(clamp(innerWidth*.54,640,900)/16)));
  const de=v=>l.stations[v?l.stations.length-1:0],filas=v=>hoy?serviceDepartures(g.sim,de(v),0,4000).filter(r=>r.service===l.id).map(r=>({...r,destination:encaja(r.destination,hueco(r,movil()))})):[];
  const salidos=q=>q.filter(r=>r.dep+r.delay<g.s.minute).length;
  const tablon=(v,lista,n)=>`<div class="ln-pantalla" style="--n:${n+1}">${ponVias(g,lista)||tableroSalidas({filas:reparteParadas('linea'+v,lista,movil()?406:778),ahora:salidos(lista),filasVisibles:n,minuto:()=>g.time,fecha:()=>g.s.date,estacion:g.cat.name(de(v),g.s),accion:'trip',clave:'linea'+v,compacta:movil(),ajusta:true})}</div>`;
  const ida=filas(false),vuelta=filas(true),baja=extra=>`<div class="ln-bajo">${extra}<span class="ln-hueco"></span>`;
  // Si caben los dos sentidos, una pantalla por cabecera; si no, una con su selector y sus hojas.
  if((ida.length+vuelta.length+2)*(movil()?36:43)<=hueco)return `<div class="ln-torre">${tablon(false,ida,Math.max(2,ida.length))}${tablon(true,vuelta,Math.max(2,vuelta.length))}</div>`;
  const todas=p.back?vuelta:ida,n=alto-1,sig=todas.findIndex(r=>r.dep+r.delay>=g.s.minute),h=hoja(todas,n,p.hoja??Math.floor(Math.max(0,sig)/n));
  return tablon(!!p.back,h.trozo,n)+baja(opciones('line-sentido',[['ida',esc(a)],['vuelta',esc(b)]],p.back?'vuelta':'ida','Salidas desde'))+pasahojas('line-hoja',h)+'</div>';
}
// Cuentas de un día tipo: de los ingresos se van restando los gastos hasta el resultado.
function cuentas(g,l){
  const q=l.stats,r=g.s.month.byLine[l.id],carga=q.freight,resto=q.costs-q.energy-q.access-q.lease-(carga?q.loading+q.shunting+(q.wagons||0):0);
  const filas=[[carga?'Portes':'Billetes',q.income,1],['Servicio público',q.grant,1],['Energía',q.energy],['Canon de vía',q.access],['Alquiler',q.lease],
    ...(carga?[['Grúas',q.loading],['Maniobras',q.shunting],['Vagones',q.wagons]]:[]),['Taller y personal',resto]].filter(f=>f[1]>1e-7);
  const max=filas.filter(f=>f[2]).reduce((a,f)=>a+f[1],0)||1,tope=Math.max(max,q.costs);let nivel=0;
  const barras=filas.map(([n,v,e])=>{const a=e?nivel:nivel-v;nivel=e?nivel+v:a;return [n,v,e?'entra':'sale',Math.max(0,a),v]});
  // El mes va por donde va el calendario: lo hecho hasta hoy y lo que dejará si sigue igual.
  const mes=g.s.date.slice(0,7),nueva=(l.started||'')>mes+'-01',hecho=(r?.income||0)-(r?.expenses||0);let quedan=runs(g.s.date,l.days)?1-g.s.minute/1440:0;
  for(let d=addDays(g.s.date,1);d.startsWith(mes);d=addDays(d,1))if(runs(d,l.days))quedan++;
  const previsto=hecho+(l.paused||l.blocked?0:q.profit*quedan);
  return `<div class="ln-cuentas"><table><tbody>${barras.map(([n,v,c,a,w])=>`<tr class="${c}"><th>${esc(n)}</th><td class="ln-tira"><i style="left:${(100*a/tope).toFixed(1)}%;width:${Math.max(.5,100*w/tope).toFixed(1)}%"></i></td><td>${c==='sale'?'−':''}${esc(euros(v).replace('+',''))}</td></tr>`).join('')}
      <tr class="saldo ${tono(q.profit)}"><th>Resultado</th><td class="ln-tira"><i style="left:0;width:${Math.max(.5,100*Math.abs(q.profit)/tope).toFixed(1)}%"></i></td><td>${esc(euros(q.profit))}</td></tr></tbody></table>
    <div class="ln-mes"><b>${nueva?'Desde el '+esc(date(l.started,'short')):esc(date(g.s.date,'month').replace(/^./,c=>c.toUpperCase()).replace(/ de \d+$/,''))}</b>${cifra(num(r?.trips||0),'salidas')}${carga?cifra(num(r?.teu||0),'contenedores'):cifra(num(r?.riders||0),'viajeros')}${cifra(euros(hecho),'hasta hoy',{t:tono(hecho)})}${cifra(euros(previsto),'a fin de mes',{t:tono(previsto)})}</div></div>`;
}
function avisos(g,q,l){
  const a=[],mas=q?.denied>0?`<button type="button" class="ln-aviso" data-do="line-mas" data-id="${esc(l.id)}" title="Añadir salidas">${icon('users',18)}<b>${num(q.denied)} ${q.freight?'contenedores sin sitio':'sin plaza'}</b><span>${icon('plus',16)}${q.freight?'Salidas':'Trenes'}</span></button>`:'';
  if(l.crowd>TRACK_EASY)a.push([`Vía ${l.crowd}/${TRACK_LIMIT}`,`En el tramo más cargado coinciden ${l.crowd} trenes por hora y sentido. Caben ${TRACK_LIMIT}, pero desde ${TRACK_EASY} cada uno resta puntualidad.`]);
  if(q?.freight&&q.balance<.9)a.push(['Retorno '+pct(q.balance),'Una punta carga bastante más que la otra y parte de los vagones vuelve vacía.']);
  const s=g.sim.slots,mios=s&&!l.freight?s.trenes.filter(t=>t.linea?.id===l.id&&s.waits.has(t.id)):[];
  const donde=mios[0]&&s.waits.get(mios[0].id).station;
  const vias=mios.length?`<button type="button" class="ln-aviso" data-do="slots" data-id="${esc(donde)}">${icon('triangle-alert',18)}<b>${num(mios.length)} ${mios.length>1?'esperan':'espera'} andén en ${esc(corta(corto(g,donde)))}</b></button>`:'';
  return a.length||vias||mas?`<div class="ln-avisos">${mas}${a.slice(0,2).map(([v,t])=>`<span class="ln-aviso">${icon('triangle-alert',18)}<b>${esc(v)}</b>${pista(t,'sube')}</span>`).join('')}${vias}</div>`:'';
}
function line(g,p){
  const l=g.sim.service(p.id);if(!l)return;
  const q=l.stats,plan=l.plan,m=STOCK[l.model],tab=plan.ok?p.tab||'detail':'detail',viva=!l.paused&&!l.blocked&&!!q,ids=plan.ok?plan.stops.map(t=>t.id):l.stations;
  p.validUntil=1440;
  for(const t of [...g.sim.nights,...g.sim.today]){
    if(t.service.id!==l.id)continue;
    const d=t.delay-(t.age||0);
    for(const k of [t.start,t.start+d,t.arrival+d])if(k>=g.s.minute)p.validUntil=Math.min(p.validUntil,k+1);
  }
  const sig=viva?nextDeparture(g.sim,l):null,ajusta=t=>({accion:'line-ajusta',id:l.id+'|'+t}),n=q?.freight?q.regularity:(q?.satisfaction||0)/100;
  const ficha=`<div class="ln-resumen"><button type="button" class="ln-foto" data-do="view-train" data-id="${esc(l.model)}" title="Ver el tren en 3D">${retrato(g,l.model,corto(g,l.stations.at(-1)))}<span><em>${esc(m.name)}</em><em>${unidades(l.need)}</em></span></button>
      <div class="ln-cifras">${viva?cifra(euros(q.profit),'al día',{t:tono(q.profit)})+cifra(pct(q.occupancy),'ocupación',{t:q.occupancy>.95?'mal':''})+cifra(pct(n),q.freight?'puntualidad':'agrado',{t:n>=.72?'bien':n<.45?'mal':''}):`<span class="ln-parada ${l.blocked?'mal':''}">${icon(l.blocked?'triangle-alert':'pause',22)}${esc(l.blocked||'En pausa')}</span>`}
        ${cifra(num(l.count),'por sentido',{...ajusta('time'),titulo:num(l.count)+' salidas por sentido con '+unidades(l.need)+(l.rented?', '+num(l.rented)+' en alquiler':'')})}${cifra(euro(l.fare,m.freight?0:l.fare%1?1:0),m.freight?'contenedor':'billete',ajusta('train'))}${cifra(plan.ok?dura(plan.minutes):'-',plan.ok?distanceLabel(plan.km,0):'viaje')}</div></div>`;
  return {title:l.name,cover:true,content:`<div class="ln-linea ${tab}" style="--lin:${tinte(g,l)}">${tab==='detail'?ficha+(viva?avisos(g,q,l):''):''}
      <div class="ln-vista">${!plan.ok?'':tab==='times'?pantallaLinea(g,l,p):tab==='numbers'&&q?cuentas(g,l):malla(g,l,p)}</div></div>`,
    footer:`<div class="ln-pie"><button type="button" class="btn" data-do="pause-line" data-id="${esc(p.id)}" title="${l.paused?'Reanudar':'Pausar'}" aria-label="${l.paused?'Reanudar':'Pausar'}">${icon(l.paused?'play':'pause',20)}</button><button type="button" class="btn" data-do="clone-line" data-id="${esc(l.id)}" title="Duplicar" aria-label="Duplicar">${icon('copy',20)}</button><button type="button" class="btn danger" data-do="remove-line" data-id="${esc(l.id)}" title="Retirar" aria-label="Retirar">${icon('trash-2',20)}</button>
      <span class="ln-hueco">${tab==='times'&&!movil()?semana(l.days,patterns[l.days]):''}</span>${sig?`<button type="button" class="btn board-at" data-do="board-at" data-id="${esc(sig.day+'|'+sig.id)}" title="${sig.decision?'Revisar esta salida':'Avanzar a la próxima salida'}">${icon('skip-forward',20)}${sig.day===g.s.date?'':esc(date(sig.day,'short'))+' '}${clock(sig.minute)}</button>`:''}<button type="button" class="btn primary" data-do="edit-line" data-id="${esc(l.id)}">Editar</button></div>`,
    after:()=>mueveVivos(g),
    focus:{id:l.id,ids,paths:[{main:true,paths:planGeometry(plan),color:tinte(g,l)}],pins:ids.map((k,i)=>pin(g,k,i,tinte(g,l),true))},
    fit:()=>g.atlas.fit(planPoints(plan),{maxScale:54})};
}
const fichas=(accion,lista,actual)=>`<div class="group-tabs">${lista.map(([i,t,v])=>`<button type="button" data-do="${accion}" data-id="${i}" aria-pressed="${actual===i}">${t}${v?icon('check',17):''}</button>`).join('')}</div>`;
cabeceras.set('line',(k,titulo,o)=>{
  const l=o.g.sim.service(o.p.id),tab=l.plan.ok?o.p.tab||'detail':'detail';
  return marquesina(k,titulo,{...o,antes:vuelve(o,'lines')+`<b class="ln-num" style="--lin:${tinte(o.g,l)}">${esc(l.id.replace(/^L/,''))}</b>`,botones:(tab==='times'?ib('export-schedule','Descargar horario','download',l.id):'')+`<button type="button" class="ib" data-do="fit-line" data-id="${esc(l.id)}" title="Ver en el mapa" aria-label="Ver en el mapa">${icon('scan',22)}</button>`+o.botones,pestanas:l.plan.ok?fichas('line-tab',[['detail','Malla'],['times','Salidas'],['numbers','Cuentas']],tab):''});
});

/* ---------- Crear o cambiar una línea: la mesa de trazar ---------- */
export function newLine(g,stations=[],base=null,{prefer=null,reset=false,manual=false}={}){
  const draft=base?structuredClone(base):g.sim.draft(stations);
  if(base?.id)draft.color=tinte(g,base);
  if(prefer)draft.prefer=prefer;
  g.line={draft,manual:manual||!!base,tab:'route',automatic:!base?.fare,choices:[],snapshot:null};
  refreshDraft(g,true);
  g.line.opened=JSON.stringify(draft);
  g.open('editor',draft.id||'',{reset});
}
// Cerrar la ficha no guarda el borrador, pero deja volver a él.
export function leavePanel(g,kind,next){
  const a=g.line;
  if(kind==='editor'&&(!next||/^lines?$/.test(next))&&a?.draft.stations.length>1&&JSON.stringify(a.draft)!==a.opened)
    notice(a.draft.id?'Has cerrado la línea sin guardar los cambios.':'Has cerrado la línea nueva sin inaugurarla.','info','resume-line','Recuperar',9000);
}
function refreshDraft(g,routing=false){
  const a=g.line,d=a.draft;
  if(routing){
    const max=g.s.unlimited?2500:g.sim.year;
    a.choices=g.sim.net.suggest(d.stations,max,d.prefer,!!STOCK[d.model]?.freight);
    const first=a.choices[0];
    if(first&&(!a.manual||!a.choices.some(item=>item.model.id===d.model)))d.model=first.model.id;
  }
  if(a.automatic)d.fare=null;
  a.snapshot=g.sim.quote(d);
}
const listo=a=>!a.invalid&&!a.snapshot.blocked&&a.snapshot.plan.ok;
const entrada=(g,a)=>g.s.unlimited||!listo(a)?0:leaseEntry(a.snapshot,g.sim.service(a.snapshot.id));
const servicePreview=(g,a)=>{
  const q=a.snapshot;
  if(a.invalid)return `<p class="ln-falta mal">${icon('triangle-alert',20)}06:45, 10:30</p>`;
  if(q.stations.length<2)return g.senda?'':`<p class="ln-falta">${icon('map-pin',20)}Toca ${q.stations.length?'el destino':'el origen'} en el mapa</p>`;
  if(q.blocked||!q.plan.ok)return `<p class="ln-falta mal">${icon('triangle-alert',20)}${esc(q.blocked||q.plan.reason)}${!q.plan.ok?`<button type="button" class="btn" data-do="build-line">Construir vía</button>`:''}</p>`;
  const s=q.stats;
  return `<div class="ln-cifras">${q.freight?cifra(num(s.teu),'contenedores al día'):cifra(num(s.passengers),'viajeros al día')}${cifra(dura(q.plan.minutes),distanceLabel(q.plan.km,0))}${cifra(num(q.need),q.rented?num(q.rented)+' en alquiler':q.need===1?'tren':'trenes',{titulo:q.rented?'Alquiler: '+money(s.lease)+' al día':''})}${cifra(euros(s.profit),'al día',{t:tono(s.profit)})}</div>`;
};
const ticks=(n,cada)=>`<svg viewBox="0 0 400 20" preserveAspectRatio="none">${Array.from({length:n+1},(_,i)=>`<path d="M${(400*i/n).toFixed(2)} 20v-${i%cada?i%(cada/2)?6:10:20}"/>`).join('')}</svg>`;
const lista=ts=>ts.map(clock).join(', ');
const TARIFA=(g,d,q)=>{const m=STOCK[d.model],base=q.plan.ok?(m.freight?freightRate(m,q.plan.km,d.cargo):fareFor(m,q.plan.km)):m.freight?300:30;
  return {base,min:m.freight?Math.max(1,Math.round(base*.3)):Math.max(.5,Math.round(base*3)/10),max:Math.max(Math.round(base*2.2),Math.ceil(q.fare||0))}};
// Resultado del día según el precio: la curva enseña dónde se gana más.
function curva(g,a){
  const {fare,...resto}=a.draft,t=TARIFA(g,a.draft,a.snapshot),k=JSON.stringify(resto)+t.max;if(a.curva?.k===k)return a.curva;
  const n=14,p=Array.from({length:n+1},(_,i)=>{const f=t.min+(t.max-t.min)*i/n;return [f,g.sim.quote({...a.draft,fare:Math.round(f*10)/10}).stats?.profit??0]});
  const v=p.map(q=>q[1]),hi=Math.max(...v,0),lo=Math.min(...v,0),y=m=>94-88*(m-lo)/Math.max(1e-9,hi-lo);
  return a.curva={k,t,y,lo,hi,mejor:p.reduce((x,q)=>q[1]>x[1]?q:x),d:'M'+p.map(([f,m])=>((f-t.min)/(t.max-t.min)*100).toFixed(2)+' '+y(m).toFixed(2)).join('L')};
}
const enEuros=v=>v?num(v,v%1?2:0).replace(/,(\d)$/,',$10'):'';
function tarifa(g,a){
  const m=STOCK[a.draft.model],q=a.snapshot,c=listo(a)?curva(g,a):null,t=c?.t||TARIFA(g,a.draft,q),f=clamp(q.fare||t.base,t.min,t.max),n=(f-t.min)/(t.max-t.min),mx=c?100*(c.mejor[0]-t.min)/(t.max-t.min):0;
  return `<div class="ln-tarifa"><label class="ln-precio"><span>${m.freight?'Contenedor':'Billete'}</span><input type="text" inputmode="decimal" autocomplete="off" maxlength="7" data-line="fare" id="line-fare" aria-label="Precio en euros" value="${enEuros(q.fare)}"><b>€</b>${a.automatic?'':`<button type="button" data-do="reset-price" title="Precio sugerido, ${euro(t.base,m.freight?0:1)}" aria-label="Precio sugerido">${icon('rotate-ccw',20)}</button>`}</label>
    <label class="ln-curva ln-regla" style="--n:${n.toFixed(4)}">${c?`<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="area" d="${c.d}L100 ${c.y(0).toFixed(1)}L0 ${c.y(0).toFixed(1)}z"/><path class="cero" d="M0 ${c.y(0).toFixed(1)}H100"/><path class="trazo" d="${c.d}"/></svg><i style="left:${mx.toFixed(1)}%;top:${c.y(c.mejor[1]).toFixed(1)}%"></i><b class="${mx>50?'antes':''}" style="left:${mx.toFixed(1)}%;top:${c.y(c.mejor[1]).toFixed(1)}%" title="Precio con mejor resultado">máx. ${esc(euros(c.mejor[1]))}</b>`:''}<span class="ln-marca" aria-hidden="true"></span>
      <input type="range" min="${t.min}" max="${t.max}" step="${m.freight?1:.1}" value="${f}" data-line="fare" id="line-fare-regla" aria-label="Precio, con el resultado de cada valor"></label>
    <div class="ln-ejes" aria-hidden="true"><span>${euro(t.min,0)}</span><span>${euro(t.max,0)}</span></div></div>`;
}
// El pie de las tres hojas es el mismo: a la izquierda el ajuste fino y a la derecha lo propio de cada una.
const bajo=(a,dentro='')=>`<div class="ln-bajo"><button type="button" class="ln-enlace" data-do="line-cajon" aria-expanded="${!!a.cajon}">${icon(a.cajon?'arrow-left':'sliders-horizontal',18)}${a.cajon?'Volver':'Ajuste fino'}</button><span class="ln-hueco"></span>${dentro}</div>`;
const campoHora=(k,t,v)=>`<div class="field"><span>${t}</span><div class="ln-paso hora"><button type="button" data-do="line-hora" data-id="${k}|-5" aria-label="${t}, cinco minutos antes">−</button><input type="text" inputmode="numeric" autocomplete="off" maxlength="5" data-line="${k}" id="line-${k}" value="${clock(v)}" aria-label="${t} salida, de 00:00 a 23:59"><button type="button" data-do="line-hora" data-id="${k}|5" aria-label="${t}, cinco minutos después">+</button></div></div>`;
// Una hora escrita de cualquier forma: 6, 625, 06:25 o 6.25.
const lee24=v=>{const m=/^\s*(\d{1,2})\D+(\d{1,2})\s*$/.exec(v)||/^\s*(\d{1,2}?)(\d\d)?\s*$/.exec(v);if(!m)return NaN;const h=+m[1],n=+(m[2]||0);return h<24&&n<60?h*60+n:NaN};
function timeForm(g,a){
  const d=a.draft,manual=d.explicit,q=a.snapshot;
  if(a.cajon)return `<div class="ln-fina">${opciones('line-mode',[['regular','Repartidas'],['manual','Hora a hora']],manual?'manual':'regular','Salidas')}
      ${manual?`<label class="field"><span>Ida</span><textarea id="line-out" rows="3" data-line="out" spellcheck="false">${lista(d.out)}</textarea></label><label class="field"><span>Vuelta</span><textarea id="line-back" rows="3" data-line="back" spellcheck="false">${lista(d.back)}</textarea></label>`:
        `<div class="ln-par-campos">${field('La vuelta sale después',`<input type="number" step="1" min="-180" max="180" value="${d.offset}" data-line="offset" id="line-offset">`,'','min')}${field('En cada parada',`<input type="number" min="1" max="20" value="${d.dwell}" data-line="dwell" id="line-dwell">`,'','min')}</div>`}
      ${bajo(a,`<span id="mesh-launch">${enlaces(a)}</span>`)}</div>`;
  return `<div class="ln-horas"><div id="ln-reloj">${mallaEditor(g,a)}</div>
    <div class="ln-par-campos tres">${manual?'':`${campoHora('first','Primera',d.first)}${campoHora('last','Última',d.last)}
      <div class="field${a.resalta?' ln-aqui':''}"><span>Salidas</span><div class="ln-paso"><button type="button" data-do="delta-count" data-id="-1" aria-label="Quitar una salida">−</button><b id="count-view">${num(d.count)}</b><button type="button" data-do="delta-count" data-id="1" aria-label="Añadir una salida">+</button></div></div>`}</div>
    <div class="ln-dias" role="radiogroup" aria-label="Días de servicio">${Object.entries(patterns).map(([k,t])=>`<label title="${esc(t)}"><input type="radio" name="ln-dias" id="dias-${k}" data-line="days" value="${k}"${checked(d.days===k)}>${semana(k,t)}</label>`).join('')}</div>${bajo(a)}</div>`;
}
const enlaces=a=>`<button type="button" class="btn" data-do="mesh-open"${disabled(!listo(a))}>Malla completa${a.snapshot.coordination?.items?.length?`, ${num(a.snapshot.coordination.items.length)} ${a.snapshot.coordination.items.length===1?'enlace':'enlaces'}`:''}</button>`;
function mallaEditor(g,a){
  const d=a.draft,q=a.snapshot,ida=departuresOf(d).filter(Number.isFinite),vuelta=departuresOf(d,true).filter(Number.isFinite);
  if(!q.plan.ok||!ida.length)return `<div class="ln-sin-malla">${icon('route',40)}</div>`;
  return mallaLinea({plan:q.plan,ida,vuelta:vuelta.length?vuelta:ida,tinte:d.color,nombres:q.plan.stops.map((s,i)=>corta(corto(g,d.stations[i]??s.id))),asas:d.explicit?null:[d.first,d.last],borrador:true,junto:movil()?22:1700/Math.max(90,innerHeight-610)}).html;
}
// La primera y la última salida se mueven tirando de su marca sobre la malla.
function agarra(g){
  const caja=$('#ln-reloj');if(!caja)return;
  caja.onpointerdown=e=>{
    const asa=e.target.closest('[data-asa]');if(!asa)return;
    e.preventDefault();caja.setPointerCapture(e.pointerId);
    const k=asa.dataset.asa,d=g.line.draft,r=$('.ln-plano',caja).getBoundingClientRect(),fin=Math.max(1440,Math.ceil((d.last+g.line.snapshot.plan.minutes+15)/60)*60);
    caja.onpointermove=ev=>{
      let t=Math.round((ev.clientX-r.x)/r.width*fin/5)*5;
      t=k==='first'?Math.max(0,Math.min(t,d.last-3*d.count)):Math.min(1435,Math.max(t,d.first+3*d.count));
      if(t===d[k])return;
      d[k]=t;$('#line-'+k).value=clock(t);vivo(g);
    };
    caja.onpointerup=caja.onpointercancel=()=>{caja.onpointermove=null;updateDraft(g)};
  };
}
function trainPicker(g,a){
  const {draft:d,choices}=a,m=STOCK[d.model];
  if(a.cajon)return `<div class="ln-fina"><label class="ln-tilde"><input type="checkbox" id="line-lease" data-line="lease"${checked(d.lease)}><span>Alquilar los trenes que falten</span></label>${bajo(a)}</div>`;
  const todos=choices?.length?choices.map(c=>({m:c.model,min:c.plan.minutes})):MODELS.filter(t=>t.freight===m.freight&&(g.s.unlimited||t.year<=g.sim.year)).map(m=>({m}));
  const caben=movil()?3:Math.max(2,Math.min(5,Math.floor((innerHeight-(m.freight?570:518))/80))),h=hoja(todos,caben,a.hojaTren??Math.floor(Math.max(0,todos.findIndex(c=>c.m.id===m.id))/caben));
  return `<div class="ln-tren">${m.freight?cargoSelector(d):''}
    <div class="ln-modelos" role="radiogroup" aria-label="Tren" style="--filas:${caben}">${h.trozo.map(({m:x,min})=>`<label title="${esc(x.name+', '+gaugeSize(x.gauge)+', '+traction(x))}"><input type="radio" name="ln-modelo" id="modelo-${x.id}" data-line="model" value="${x.id}"${checked(x.id===m.id)}>
      ${lateral(g,x.id)}<b>${esc(x.name)}</b><em title="Duración">${min?dura(min):''}</em><em title="${x.freight?'Contenedores':'Plazas'}">${icon(x.freight?'container':'users',17)}${num(x.freight?x.teu:x.capacity)}</em></label>`).join('')}</div>
    ${a.snapshot.plan.ok&&d.stations.length>1?tarifa(g,a):''}${bajo(a,pasahojas('line-hoja-tren',h))}</div>`;
}
const cargoSelector=d=>`<div class="ln-opciones" role="radiogroup" aria-label="Tipo de mercancía">${Object.entries(FREIGHT).map(([k,v])=>`<label title="${esc(v.from+', '+v.mass+' t por contenedor')}"><input type="radio" name="ln-carga" id="carga-${k}" data-line="cargo" value="${k}"${checked((d.cargo||'general')===k)}>${esc(v.name.replace('Carga ','').replace(/^./,c=>c.toUpperCase()))}</label>`).join('')}</div>`;
// Recorridos que todavía no tiene la compañía. Los de Retos van primero, con su mismo tren y sus mismas salidas.
const IDEAS=[['mad,sal','s130',4],['bcn,gir','s104',6],['sev,mal','s112'],['mad,mal'],['mad,bur'],['zar,bil'],['vlc,mur'],['mad,gra'],['mad,zar,bcn','s103',8]];
const IDEAS_CARGA=['mg1,mg23','mg2,mg22','mg0,mg22','mg1,mg22','mg2,mg23'];
const lugarDe=(g,id)=>{const n=g.cat.node(id,g.s);return n?.kind==='city'?id:n?.city||id};
function hayServicio(g,ids,carga){
  const k=ids.map(id=>lugarDe(g,id));
  return g.s.services.some(l=>!!STOCK[l.model]?.freight===carga&&(v=>k.every(x=>v.includes(x)))(l.stations.map(id=>lugarDe(g,id))));
}
function idea(g,d,ids,model,count){
  const q=structuredClone(d),trenes=g.sim.net.suggest(ids,g.s.unlimited?2500:g.sim.year,d.prefer,!!STOCK[d.model]?.freight);
  if(!trenes.length)return null;
  q.stations=ids;q.fare=null;q.model=(trenes.find(t=>t.model.id===model)||trenes[0]).model.id;if(count)q.count=count;
  const r=g.sim.quote(q);
  return r.blocked||!r.plan?.ok||!r.stats?null:{id:ids.join(','),ids,model:q.model,count:q.count,plan:r.plan,gana:r.stats.profit};
}
function buscaIdeas(g,a){
  const d=a.draft,uno=d.stations[0]||'',carga=!!STOCK[d.model]?.freight,caben=movil()?3:clamp(Math.floor((innerHeight-510)/(innerHeight>900?92:80)),3,5)-(uno?1:0),k=[uno,carga,d.cargo,g.s.date,g.s.services.length,caben].join('|');
  if(a.ideas?.k===k)return a.ideas.l;
  const todas=uno?(carga?['mg1','mg23','mg2','mg22','mg3']:['mad','bcn','sev','vlc','zar','vll','mal','bil']).filter(x=>lugarDe(g,uno)!==x).map(x=>[uno+','+x]):
    carga?IDEAS_CARGA.map(x=>[x]):[...meta(g.sim).tareas.filter(t=>t.accion==='propose-route'&&!t.hecha&&t.id).map(t=>[t.id]),...IDEAS];
  const l=[],vistos=new Set();
  for(const [x,model,count] of todas){
    if(l.length===caben)break;
    const ids=x.split(',');if(vistos.has(x)||hayServicio(g,ids,carga))continue;vistos.add(x);
    const r=idea(g,d,ids,model,count);if(r&&r.gana>0)l.push(r);
  }
  a.ideas={k,l};return l;
}
// La miniatura marca los dos extremos del viaje: punto lleno al salir y anillo al llegar.
const conPuntas=(plan,svg)=>{
  const p=planPoints(plan),r=(+/viewBox="\S+ \S+ (\S+)/.exec(svg)?.[1]||100)/34;
  return svg.replace('</svg>',[p[0],p.at(-1)].map((q,i)=>{const [x,y]=project(q);return `<circle class="${i?'llega':'sale'}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" stroke-width="${(r*.7).toFixed(2)}"/>`}).join('')+'</svg>');
};
const ideas=(g,a)=>{
  const n=a.draft.stations.length,l=buscaIdeas(g,a);
  return `<div class="ln-ejemplos" style="--lin:${color(a.draft.color)}">${l.map(r=>`<button type="button" data-do="${n?'add-stop':'example-line'}" data-id="${esc(n?r.ids[1]:r.id)}">${conPuntas(r.plan,mapita(planGeometry(r.plan),{color:color(a.draft.color),prop:1.6,min:120}))}
    <b>${r.ids.map(x=>esc(corta(corto(g,x)).split(', ')[0])).join('<br>')}</b><span class="ln-gana">${ganancia(r.gana)}${STOCK[r.model].freight?`<i class="ln-vagon" style="background-image:url('${esc(perfil('s253',g.s.date))}')" title="Contenedores"></i>`:''}</span></button>`).join('')}</div>`;
};
function routeForm(g,a){
  const d=a.draft,q=a.snapshot,n=d.stations.length;
  if(a.cajon){const prefs=linePreferences(g.sim);return `<div class="ln-fina"><div class="field"><span>Itinerario</span><div class="ln-opciones" role="radiogroup" aria-label="Itinerario">${[['time','Más rápido'],['distance','Más corto']].map(([k,t])=>`<label><input type="radio" name="ln-prioridad" id="prioridad-${k}" data-line="priority" value="${k}"${checked((d.priority||'time')===k)}>${t}</label>`).join('')}</div></div>
      ${prefs.length?field('Vía preferente',`<select data-line="prefer" id="line-prefer">${options([['','Toda la red'],...prefs],d.prefer||'')}</select>`):''}${bajo(a)}</div>`}
  const caben=movil()?3:Math.max(5,Math.floor((innerHeight-500)/46)),h=hoja(d.stations.map((id,i)=>[id,i]),caben,a.hojaRuta??99);
  if(h.total>1&&h.i===h.total-1)h.trozo=d.stations.map((id,i)=>[id,i]).slice(-caben);
  const boton=(que,i,ic,t)=>`<button type="button" data-do="${que}" data-id="${i}" aria-label="${esc(t)}" title="${esc(t)}">${icon(ic,18)}</button>`;
  const paradas=h.trozo.map(([id,i])=>{
    const s=q.plan.ok?q.plan.stops[i]:null,t=g.cat.node(s?s.id:id,g.s),nombre=corto(g,id);
    return `<li><i></i><b title="${esc(t?.name||nombre)}">${esc(nombre)}</b><small>${s&&i?dura(s.arrival):''}</small>
      ${i?boton('move-up',i,'chevron-up','Subir '+nombre):'<u></u>'}${i<n-1?boton('move-down',i,'chevron-down','Bajar '+nombre):'<u></u>'}${boton('remove-stop',i,'x','Quitar '+nombre)}</li>`}).join('');
  return `<div class="ln-ruta">${n<22?finder('add-stop',{filter:q.freight?'freight':'service',limit:innerHeight<820?4:6,placeholder:q.freight?'Terminal':'Ciudad o estación'}):''}
    ${n?`<ol class="ln-paradas" style="--lin:${color(d.color)}">${paradas}</ol>`:''}
    ${n<2?ideas(g,a):
      bajo(a,pasahojas('line-hoja-ruta',h)+ib('undo-stop','Quitar la última parada','undo-2')+ib('invert-line','Invertir el recorrido','arrow-up-down'))}</div>`;
}
function editor(g,p){
  if(!g.line)return;
  const a=g.line,d=a.draft,q=a.snapshot,tab=a.tab;
  const ids=q.plan.ok?q.plan.stops.map(t=>t.id):d.stations,paths=q.plan.ok?planGeometry(q.plan):[],coste=entrada(g,a);
  return {title:d.id?'Cambiar línea '+d.id.replace(/^L/,''):STOCK[d.model]?.freight?'Línea de mercancías':'Nueva línea',editing:true,cover:true,
    content:`<div class="ln-ficha" data-paso="${tab}">${tab==='route'?`<div class="ln-nombre" style="--lin:${color(d.color)}"><label title="Color"><input id="line-color" type="color" data-line="color" value="${color(d.color)}" aria-label="Color de la línea"><b class="ln-num">${esc((d.id||'L'+(g.s.next||'')).replace(/^L/,''))}</b></label>
        <input id="line-name" type="text" data-line="name" autocomplete="off" maxlength="58" aria-label="Nombre de la línea" placeholder="${esc(lineName(g,d.stations).replace(' – ',' - '))}" value="${esc(d.name)}"></div>`:''}
      ${tab==='route'?routeForm(g,a):tab==='time'?timeForm(g,a):trainPicker(g,a)}</div>`,
    footer:`<section id="service-preview">${servicePreview(g,a)}</section><button type="button" class="btn primary ln-guarda" data-do="save-line"${disabled(!listo(a))}>${d.id?'Guardar':'Inaugurar'}${coste>.01?`<small title="Entrada del alquiler">${esc(money(coste))}</small>`:''}</button>`,
    focus:{planning:true,freight:q.freight,id:d.id,ids,pins:ids.map((id,i)=>pin(g,id,i,'#e14924')),paths:paths.length?[{main:true,color:color(d.color),paths}]:[]},
    after:()=>agarra(g),
    fit:()=>{if(d.stations.length>1)fitDraft(g);else if(!d.stations.length&&g.atlas.cam.scale>5)g.atlas.home()}};
}
cabeceras.set('editor',(k,titulo,o)=>{
  const a=o.g.line,q=a.snapshot;
  return marquesina(k,titulo,{...o,antes:vuelve(o,a.draft.id?'editor-sale':'lines',a.draft.id||''),botones:`<button type="button" class="ib" data-do="fit-draft" title="Ver en el mapa" aria-label="Ver en el mapa">${icon('scan',22)}</button>`+o.botones,
    pestanas:fichas('edit-tab',[['route','Paradas',q.plan.ok],['time','Horas',q.plan.ok&&!a.invalid],['train','Tren',listo(a)]],a.tab)});
});
// Lo que cambia mientras se arrastra, sin rehacer la ficha.
function vivo(g){
  const a=g.line;if(!a.invalid)refreshDraft(g);
  const pon=(s,f)=>{const n=$(s);if(n)n.innerHTML=f()};
  pon('#ln-reloj',()=>mallaEditor(g,a));pon('#service-preview',()=>servicePreview(g,a));pon('#mesh-launch',()=>enlaces(a));
  const b=$('[data-do=save-line]');if(b)b.disabled=!listo(a);
}
function fitDraft(g){
  const a=g.line;
  if(!a)return;
  const points=a.snapshot.plan.ok?planPoints(a.snapshot.plan):a.draft.stations.map(k=>coordinates(g.cat.node(k,g.s)));
  if(points.length)g.atlas.fit(points,{maxScale:25,padding:55});else g.atlas.home();
}
function updateDraft(g,routing=false,fit=false){
  refreshDraft(g,routing);g.render(true);
  if(fit)fitDraft(g);
}
function reorder(g,id,step){
  const a=g.line.draft.stations,i=Number(id);
  if(i<0||i>=a.length)return;
  const [k]=a.splice(i,1);
  if(step)a.splice(clamp(i+step,0,a.length),0,k);
  updateDraft(g,true);
}
function add(g,n){
  if(!n)return;
  if(STOCK[g.line.draft.model].freight&&!n.cargo&&n.kind!=='new'){
    n=nearestTerminal(g.cat,g.s,coordinates(n));
    if(!n){notice('Busca una terminal de carga o crea un apartadero en tu red.','info');return}
  }
  if(['foreign','town'].includes(n.kind)){
    const near=g.cat.stations.map(s=>({id:s.id,d:distance(coordinates(n),coordinates(s))})).sort((a,b)=>a.d-b.d)[0];
    if(near?.d<=2.4)n=g.cat.node(near.id,g.s);
    else{notice(n.name+' no tiene una estación disponible. Puedes construir una vía hasta allí.','work','build','Construir');return}
  }
  const a=g.line.draft.stations;
  if(a.length>=22)throw Error('Admite hasta 22 paradas por línea.');
  if(a.at(-1)===n.id)throw Error('Elige otra estación para continuar.');
  a.push(n.id);g.line.tab='route';g.line.hojaRuta=undefined;g.folded=false;
  updateDraft(g,true);
  if(g.mobile&&a.length>2)$('#find-add-stop')?.scrollIntoView({block:'nearest'});
}
export function tap(g,item,point){
  if(item?.node)return add(g,item.node);
  const c=g.atlas.cam;
  const tolerance=clamp(17*c.kmPerPixel,.09,6);
  const near=(STOCK[g.line.draft.model].freight?g.cat.terminals:g.cat.stations).concat(Object.values(g.s.nodes)).map(n=>({n,d:distance(point,coordinates(n))})).sort((a,b)=>a.d-b.d)[0];
  if(near?.d<tolerance)return add(g,near.n);
  notice(STOCK[g.line.draft.model].freight?'Pulsa una de las terminales de mercancías.':'Pulsa sobre una ciudad o una estación de la red.','info');
}
function save(g){
  if(g.line.invalid)throw Error('Revisa las salidas en los dos sentidos.');
  const edit=g.line.draft.id;
  const service=g.sim.saveService(g.line.draft);
  g.line=null;g.history=g.history.filter(p=>p.kind!=='editor'&&p.kind!=='line');
  g.changed(false);g.open('line',service.id,{replace:true});
  notice((edit?'Cambios guardados en ':'Inaugurada ')+service.name+'.','train');
}
function csvSchedule(g,l){
  const table=[['Línea','Tren','Sentido','Orden','Estación','Código','Llegada','Salida','km','Calendario']];
  for(const back of [false,true])departuresOf(l,back).forEach((_,i)=>{
    const train=duty(l,!back,i,g.s.date);
    for(const [k,c] of train.calls.entries()){
      const n=g.cat.node(c.id,g.s);
      table.push([l.name,train.number,back?'Vuelta':'Ida',k+1,n.name,n.code||'',k?clock(c.arrival):'',k===train.calls.length-1?'':clock(c.departure),num(c.km,2),patterns[l.days]]);
    }
  });
  saveFile('horarios-'+l.id+'.csv',csv(table),'text/csv;charset=utf-8');
}
// La primera nunca queda después de la última, con sitio para todas las salidas.
const fija=(d,k,t)=>{if(d.count===1){d[k]=clamp(t,0,1435);if(d.last<d.first)d[k==='first'?'last':'first']=d[k];return}d[k]=k==='first'?Math.max(0,Math.min(t,Math.max(0,d.last-3*d.count))):Math.min(1435,Math.max(t,d.first+3*d.count))};
const parseTimes=t=>t.trim().split(/[,; \n]+/).filter(Boolean).map(k=>readTime(k.padStart(5,'0')));
export function input(g,el,value,finished){
  if(!g.line||g.page?.kind!=='editor'||!el.dataset.line)return;
  const field=el.dataset.line,a=g.line,d=a.draft;
  if(field==='name'){d.name=value;return true}
  if(field==='color'){
    d.color=color(value);
    for(const el of $$('.ln-nombre,.ln-paradas,.ln-ficha .ln-malla'))el.style.setProperty('--lin',d.color);
    for(const r of g.focus.paths||[])r.color=d.color;
    g.atlas.schedule();return true;
  }
  if(field==='count'){
    d.count=value;vivo(g);return true;
  }
  if(field==='fare'&&el.type==='range'){
    const carga=STOCK[d.model].freight;
    a.automatic=false;d.fare=clamp(Math.round(value*10)/10,carga?1:.5,carga?2500:500);
    corre(el);$('#line-fare').value=enEuros(d.fare);
    if(finished)updateDraft(g);else vivo(g);
    return true;
  }
  if(['out','back'].includes(field)){
    d[field]=parseTimes(value);
    a.invalid=d.out.concat(d.back).some(n=>!Number.isInteger(n));
    vivo(g);return true;
  }
  if(!finished)return true;
  if(field==='first'||field==='last'){
    const t=lee24(value);if(!Number.isFinite(t)){el.value=clock(d[field]);return true}
    fija(d,field,t);
  }else if(field==='fare'){
    if(typeof value==='string')value=parseFloat(value.replace(/\.(?=\d{3}$)/,'').replace(',','.'));
    a.automatic=!Number.isFinite(value)||!value;
    d.fare=a.automatic?null:STOCK[d.model].freight?clamp(value,1,2500):clamp(value,.5,500);
  }else if(field==='offset'||field==='dwell'){
    d[field]=clamp(Math.round(value||0),field==='dwell'?1:-180,field==='dwell'?20:180);
  }else{
    if(field==='model')a.manual=true;
    if(field==='cargo')a.automatic=true;
    d[field]=value;
  }
  updateDraft(g,['prefer','model','priority'].includes(field));return true;
}
// Los trenes avanzan por el esquema y por la malla al ritmo del reloj.
function pon(el,html){const n=el.cloneNode(false);n.innerHTML=html;funde(el,n)}
function mueveVivos(g){
  const el=$('#sheet [data-vivos]'),l=g.page.kind==='line'&&g.sim.service(g.page.id);
  if(el&&l?.plan.ok&&g.page.x)pon(el,vivosDe(g,l,g.page.x));
}
export function tick(g,newDay,plans){
  if(g.page.kind==='line'){
    // Actualizar únicamente al pasar una salida o llegada, sin reconstruir
    // el panel en cada fotograma ni interrumpir una pulsación.
    const changed=g.page.validUntil<=g.s.minute;
    if(newDay||plans||changed)repinta(g);
  }
  if(g.page.kind==='lines'){if(newDay)g.render();else{const m=$('#sheet [data-moviles]');if(m)pon(m,marcha(g))}}
  if(g.page.kind==='line'&&!newDay&&!plans)mueveVivos(g);
  if(g.page.kind==='editor'&&plans&&g.line&&!document.activeElement?.matches('input,textarea,select'))updateDraft(g,true);
}
export function template(g,stations,model,reference,at){
  const list=stations.length>22?stations.filter((_,i)=>Math.round(i*21/(stations.length-1))!==Math.round((i-1)*21/(stations.length-1))||i===0):stations;
  const draft=g.sim.draft(list.slice(0,22));
  if(STOCK[model])draft.model=model;
  draft.reference=reference;draft.first=clamp(at%1440,0,1420);draft.last=draft.first;draft.offset=0;draft.count=1;
  newLine(g,[],draft);
  g.line.automatic=true;
  notice(stations.length>22?'Se han tomado 22 paradas representativas. Ajusta la frecuencia.':'Paradas y hora de origen copiadas. El tiempo de viaje se calcula para tu tren.','info');
}
export const panels={editor,line,lines};
export const actions={
  ...meshActions(updateDraft),
  'board-at':boardAt,
  'resume-line':g=>{if(g.line)g.open('editor',g.line.draft.id||'')},
  'new-line':(g,id)=>newLine(g,id?[id]:[]),
  'freight-line':(g,id)=>{
    const [ids,kind,model]=id.split('|');
    const d=cargoDraft(g.sim,ids?ids.split(','):[],model,kind||'general');
    newLine(g,[],d);g.line.manual=!!model;
  },
  'first-line':g=>newLine(g,['mad','sev']),
  'example-line':(g,id)=>{
    const a=g.line,r=a.ideas?.l.find(x=>x.id===id);
    a.draft.stations=id.split(',');
    // El borrador sale con el tren y las salidas con que se calculó la ganancia anunciada.
    if(r){a.draft.model=r.model;a.draft.count=r.count;a.manual=true}
    updateDraft(g,true,true);
  },
  'lines-filter':(g,id)=>{g.page.tab=id;g.page.hoja=0;g.render(false)},
  'lines-hoja':(g,id)=>{g.page.hoja=+id;g.render()},
  'line-hoja':(g,id)=>{g.page.hoja=+id;repinta(g)},
  'line-hoja-ruta':(g,id)=>{g.line.hojaRuta=+id;g.render()},
  'line-hoja-tren':(g,id)=>{g.line.hojaTren=+id;g.render()},
  'line-cajon':g=>{g.line.cajon=!g.line.cajon;g.render()},
  'line-hora':(g,id)=>{const [k,n]=id.split('|'),d=g.line.draft;fija(d,k,Math.round((d[k]+ +n)/5)*5);updateDraft(g)},
  'line-mas':(g,id)=>{newLine(g,[],g.s.services.find(x=>x.id===id));g.line.tab='time';g.line.resalta=true;g.render(false)},
  'editor-sale':(g,id)=>g.open('line',id,{replace:true}),
  'line-ajusta':(g,id)=>{const [l,t]=id.split('|');newLine(g,[],g.s.services.find(x=>x.id===l));g.line.tab=t;g.render(false)},
  'line-tab':(g,id)=>{g.page.tab=id;g.page.hoja=undefined;g.render(false)},
  'fit-line':(g,id)=>g.atlas.fit(planPoints(g.sim.service(id)?.plan),{maxScale:52}),
  'fit-draft':g=>fitDraft(g),
  'pause-line':(g,id)=>{g.sim.pauseService(id);g.changed()},
  'clone-line':(g,id)=>{
    const l=structuredClone(g.s.services.find(l=>l.id===id));l.id=null;l.name+=', 2';l.color=palette[g.s.services.length%palette.length];l.paused=false;
    newLine(g,[],l);
  },
  'remove-line':(g,id)=>{
    const l=g.sim.service(id);g.ask('Retirar '+l.name,'Se cancelarán todas sus salidas y los trenes volverán al parque. La infraestructura seguirá disponible.','Retirar',()=>{
      g.sim.removeService(id);g.changed(false);g.open('lines','',{reset:true});
    },true);
  },
  'line-sentido':(g,id)=>{g.page.back=id==='vuelta';g.page.hoja=undefined;g.render(true)},
  'reverse-table':g=>{g.page.back=!g.page.back;g.page.hoja=undefined;g.render(true)},
  'edit-line':(g,id)=>newLine(g,[],g.s.services.find(l=>l.id===id)),
  'edit-tab':(g,id)=>{g.line.tab=id;g.line.cajon=false;g.render(false)},
  'line-mode':(g,id)=>{
    const d=g.line.draft;g.line.invalid=false;
    if(id==='manual'&&!d.explicit){d.out=departuresOf(d);d.back=departuresOf(d,true);d.explicit=true}
    if(id==='regular')d.explicit=false;
    updateDraft(g);
  },
  'add-stop':(g,id)=>add(g,g.cat.node(id,g.s)),
  'move-up':(g,id)=>reorder(g,id,-1),
  'move-down':(g,id)=>reorder(g,id,1),
  'remove-stop':(g,id)=>reorder(g,id,0),
  'undo-stop':g=>{g.line.draft.stations.pop();updateDraft(g,true)},
  'invert-line':g=>{g.line.draft.stations.reverse();updateDraft(g,true)},
  'delta-count':(g,id)=>{g.line.resalta=false;g.line.draft.count=clamp(g.line.draft.count+Number(id),1,64);updateDraft(g)},
  'reset-price':g=>{g.line.automatic=true;updateDraft(g)},
  'save-line':g=>save(g),
  'export-schedule':(g,id)=>csvSchedule(g,g.sim.service(id)),
  'view-train':(g,id)=>visit(g,'','home',{model:id,product:productName(STOCK[id],g.s.date),...(STOCK[id].freight?{freight:true,teu:27,tonnes:351,occupancy:.75,coches:13}:{})}),
  'open-service':(g,id)=>{
    const [key,which]=id.split('|');
    const job=g.sim.jobs.find(j=>j.id===key);
    const option=projectServices(g.sim,job)[Number(which)||0];
    if(!option)return newLine(g);
    const {stations,prefer,freight}=option;
    newLine(g,stations,freight?cargoDraft(g.sim,stations):null,{prefer});
  }
};
