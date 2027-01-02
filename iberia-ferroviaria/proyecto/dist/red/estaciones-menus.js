// Las ventanas de estaciones: fototeca, ficha con la pantalla de salidas, maqueta en sección y buscador con mapa.
// Ninguna se desplaza en ordenador: lo que no cabe pasa de página.
import {GRANDES} from './ventanas.js';
import {obj,fichero,vacio} from './piezas.js';
import {coordinates,distance} from './geo.js';
import {shortName} from './catalogo.js';
import {compite} from './competencia.js';
import {terminalSheet} from './mercancias.js';
import {stationSnapshot} from './terminales.js';
import * as S from '../complementos/estacion-viva/index.js';
import {finder,planNode,stopBoard,weatherRow} from './paradas.js';
import {angosta,caben,paginado,corto,imagen,cifra,cifras,barra,estado,regla,grafica,mapaRed,trozo,MAQUETA} from './estaciones-dibujos.js';
import {esc,num,short,money,pct,btn,labelMonth,distanceLabel,color,disabled,icon,euro,ib} from './ui.js';
GRANDES.add('management');GRANDES.add('lookup');
const placas=(ls,max=6)=>ls.length?`<span class="es-placas">${ls.slice(0,max).map(l=>`<i style="--l:${color(l.color)}">${esc(l.id)}</i>`).join('')}</span>`:'';
const ciudadesDe=cat=>['mad','bcn','vlc','sev','zar','bil','mal','ovi','leo'].map(k=>cat.node(k)).filter(Boolean);

/* ------------------------------------------------ Buscar: fotos a la izquierda, el mapa a la derecha */
export const cromo=(accion,n)=>`<button type="button" class="es-foto" data-do="${accion}" data-id="${esc(n.id)}" title="${esc(n.name+(n.code?', '+n.code:''))}"><span>${imagen(n)}</span><b>${esc(corto(n).replace(/\s*·\s*/g,' '))}</b><small>${n.cargo?num(n.trains||0)+' trenes':n.kind==='city'||n.kind==='town'?short(n.population)+' hab.':''}</small></button>`;
export function lookup(g){
  const {cat}=g,ciudades=ciudadesDe(cat),por=angosta()?6:3*Math.min(4,caben(110,118,3));
  return {title:'Buscar',content:`<div class="es-buscar"><section>${finder('find-place',{id:'find-all',inline:true,limit:por,placeholder:'Ciudad, estación o código',label:'Buscar en el mapa'})}
      <div id="default-find" class="es-rejilla">${ciudades.slice(0,por).map(n=>cromo('find-place',n)).join('')}</div></section>
    <div class="es-lado-mapa">${mapaRed({puntos:ciudades.map(n=>({id:n.id,c:coordinates(n),nombre:n.name,rotulo:shortName(n.name),accion:'find-place',r:4+Math.sqrt(n.population/1e6)*5,izq:['ovi','bcn'].includes(n.id)}))})}</div></div>`,
    after:(_,__,entra)=>{if(entra&&!angosta())document.getElementById('find-all').focus({preventScroll:true})}};
}

/* ------------------------------------------------ Estaciones: la foto grande y el índice */
let detallada=()=>false;
export const ponDetalladas=f=>{detallada=f};
export function stations(g,p){
  const {cat,sim,s}=g,tab=p.tab||'plans',movil=angosta(),totales=sim.ops.totals;
  const own=Object.keys(s.stations).map(k=>cat.node(k,s)).filter(Boolean);
  const served=Object.keys(totales).map(k=>cat.node(k,s)).filter(n=>n&&!n.cargo).sort((a,b)=>totales[b.id].travelers-totales[a.id].travelers);
  let todas=[...new Map(cat.plans.map(plan=>planNode(cat,plan)).filter(Boolean).map(n=>[n.plan?.id,n])).values()];
  todas=[...todas.filter(n=>detallada(n)),...todas.filter(n=>!detallada(n))];
  const lista=tab==='plans'?todas:tab==='manage'?own:served;
  const sel=lista.find(n=>n.id===p.sel)||(tab==='manage'&&own.find(n=>s.stations[n.id].evento))||lista[0];
  const pestanas=fichero('station-tab',[['plans','En 3D','estacion'],['served','Con trenes','tren-av'],['manage','Mías','llave',own.filter(n=>s.stations[n.id].evento).length]],tab);
  let foto='',indice='';
  if(!sel){
    const gestion=tab==='manage',n=todas[0];
    foto=`<div class="es-foto-grande">${n?imagen(n):''}</div><div class="es-banda"><h3>${gestion?'Ninguna a tu cargo':'Sin servicio'}</h3><div class="es-acciones">${gestion?btn('station-tab','Elegir estación','','plans','primary'):btn('new-line','Crear línea','','','primary')}</div></div>`;
    indice=vacio(gestion?'llave':'tren-av',gestion?'Aún no gestionas estaciones':'Aún no paran tus trenes');
  }else{
    const stat=cat.stats[sel.plan?.id],e=s.stations[sel.id],t=totales[sel.id],lineas=sim.ops.list.filter(l=>l.plan.ok&&!l.freight&&l.plan.stops.some(q=>q.id===sel.id));
    const via=stat&&[cifra('via',stat[0],'Vías'),cifra('anden',stat[1],'Andenes'),cifra('plano',stat[2],'Plantas')];
    const datos=tab==='manage'?[cifra('moneda',money(e.caja/1e6),'Caja'),cifra('viajeros',short(e.viajerosDia),'Viajeros al día'),cifra('grua',e.obras.length,'Obras')]:
      tab==='served'?[cifra('viajeros',short(t?.travelers||0),'Viajeros al día'),cifra('tren-av',num(t?.trips||0),'Trenes al día'),...(via?[via[0]]:[])]:via||[];
    const acciones=tab==='manage'?btn('management',e.evento?'Decidir':'Gestionar','',sel.id,'primary')+(sel.plan?btn('visit','Entrar en 3D','',sel.id):''):
      tab==='served'?btn('place','Abrir ficha','',sel.id,'primary')+(sel.plan?btn('visit','Entrar en 3D','',sel.id):''):btn('visit','Entrar en 3D','',sel.id,'primary')+btn('place','Ficha','',sel.id);
    foto=`<div class="es-foto-grande">${imagen(sel)}</div><div class="es-banda"><h3 title="${esc(sel.name)}">${esc(shortName(sel.name))}</h3>${placas(lineas)}<hr>${cifras(datos)}<div class="es-acciones">${acciones}</div></div>`;
    const marca=n=>`type="button" data-do="elige-postal" data-id="${esc(n.id)}" aria-pressed="${n===sel}" title="${esc(n.name)}"`,max=Math.max(1,totales[served[0]?.id]?.travelers||1);
    const pinta=tab==='plans'?n=>`<button ${marca(n)} class="es-foto"><span>${imagen(n)}</span><b>${esc(corto(n))}</b></button>`:
      tab==='served'?n=>`<button ${marca(n)} class="es-fila"><span>${imagen(n)}</span><b>${esc(shortName(n.name))}</b>${barra(totales[n.id].travelers/max)}<em>${num(totales[n.id].travelers)}</em></button>`:
      n=>{const x=s.stations[n.id],q=S.evaluarEstacion(x).satisfaccion;return `<button ${marca(n)} class="es-fila"><span>${imagen(n)}</span><b>${esc(shortName(n.name))}</b>${barra(q/100,estado(q/100),'Satisfacción '+num(q)+' de 100')}<em>${x.evento?obj('aviso',22,'es-alerta','Decisión pendiente'):num(q)}</em></button>`};
    indice=paginado('est-'+tab,lista,tab==='plans'?2*caben(190,104,2,2):caben(190,48),pinta,tab==='plans'?'es-rejilla dos':'es-tabla');
  }
  return {title:'Estaciones',cover:true,content:`<div class="es-fototeca"><section class="es-vitrina">${foto}</section><section class="es-indice">${pestanas}
    ${finder('place',{filter:tab==='plans'?'plans':'station',inline:true,placeholder:'Nombre o código',label:'Buscar estación',limit:movil?4:2*caben(130,104,2)})}<div id="default-find">${indice}</div></section></div>`,
    footer:g.preview?`<div class="es-pie">${btn('title','Menú','arrow-left')}${btn('claim','Jugar','','','primary')}</div>`:''};
}

/* ------------------------------------------------ Ficha de estación: foto a sangre y su pantalla de salidas */
const util=(accion,id,o,nombre)=>`<button type="button" class="es-util" data-do="${accion}" data-id="${esc(id)}">${obj(o,24)}<span>${esc(nombre)}</span></button>`;
export function place(g,p){
  const {sim,cat,s}=g,n=cat.node(p.id,s);
  if(!n)return;
  if(n.cargo)return terminalSheet(g,n);
  const ids=cat.options(n.id,s),city=n.kind==='city',planes=n.stations?.filter(t=>t.plan)||[];
  const lines=sim.ops.list.filter(l=>l.plan.ok&&l.plan.stops.some(q=>ids.includes(q.id)));
  const traffic=ids.reduce((a,id)=>a+(sim.ops.totals[id]?.travelers||0),0),accessible=!['town','foreign'].includes(n.kind),stat=cat.stats[n.plan?.id];
  const andenes=city?n.stations.find(t=>compite(cat,t.id)):compite(cat,n.id)?n:null,pueblo=n.town&&sim.purpose.pueblo(n.town);
  const datos=city?[cifra('viajeros',short(n.population),'Habitantes'),cifra('estacion',ids.length,'Estaciones')]:
    stat?[cifra('via',stat[0],'Vías'),cifra('anden',stat[1],'Andenes'),cifra('plano',stat[2],'Plantas')]:
    accessible?[cifra('tren-av',num(sim.ops.totals[n.id]?.trips||0),'Trenes al día')]:[cifra('viajeros',short(n.population),'Habitantes'),Number.isFinite(n.altitude)&&cifra('montana',num(n.altitude)+' m','Altitud')];
  if(traffic)datos.push(cifra('viajero',short(traffic),'Viajeros al día en tus trenes','','Al día'));
  const utiles=[
    !city&&accessible&&util('management',n.id,'llave','Gestión'),
    accessible&&util('schedules',n.id,'reloj','Horario'),
    andenes&&sim.slots&&util('slots',andenes.id,'anden','Andenes'),
    pueblo&&util('town',n.town,'pueblo','Municipio'),
    !city&&n.city&&cat.node(n.city,s)&&util('place',n.city,'ciudad','Ciudad'),
    util('build-from',n.id,'via','Construir')
  ].filter(Boolean).join('');
  let centro='';
  if(city)centro=paginado('ciudad-'+n.id,n.stations,angosta()?4:6,t=>`<button type="button" class="es-foto" data-do="place" data-id="${esc(t.id)}" title="${esc(t.name)}"><span>${imagen(t)}</span><b>${esc(corto(t))}</b></button>`,'es-rejilla');
  else if(accessible)centro=`<div id="live-departures">${stopBoard(g,n.id)}</div>`;
  else{
    const cerca=cat.stations.map(t=>({n:t,d:distance(coordinates(n),coordinates(t))})).filter(o=>o.d<65).sort((a,b)=>a.d-b.d).slice(0,4);
    centro=`<div class="es-paginas es-rejilla dos"><div>${cerca.map(r=>`<button type="button" class="es-foto" data-do="place" data-id="${esc(r.n.id)}" title="${esc(r.n.name)}"><span>${imagen(r.n)}</span><b>${esc(corto(r.n))}</b><small>${distanceLabel(r.d)}</small></button>`).join('')}</div></div>`;
  }
  const lineas=lines.length?`<div class="es-lineas">${lines.slice(0,angosta()?5:8).map(l=>`<button type="button" data-do="line" data-id="${esc(l.id)}" style="--l:${color(l.color)}" title="${esc(l.name)}">${esc(l.id)}</button>`).join('')}</div>`:'';
  const nueva=accessible?btn('new-line','Crear línea','',n.id,n.plan?'':'primary'):'';
  return {title:shortName(n.name),overline:city?'':n.code||'',head:ib('focus-node','Centrar en el mapa','locate',n.id,'small'),
    content:`<div class="es-ficha ${city?'de-ciudad':accessible?'de-estacion':'de-pueblo'}"><section class="es-ficha-foto"><div class="es-foto-grande">${imagen(n)}</div><div class="es-banda">${cifras(datos)}${n.plan?`<div class="es-acciones">${btn('visit','Entrar en 3D','',n.id,'primary')}${btn('plan','Plantas','',n.id)}</div>`:''}</div></section>
      <section class="es-ficha-datos">${centro}<div class="es-tiempo-linea"><div id="weather-live">${weatherRow(g,n)}</div>${lineas}${nueva}</div><nav class="es-utiles">${utiles}</nav></section></div>`,
    focus:{ids:[n.id,...(city&&planes.length<12?planes.map(t=>t.id):[])]},fit:()=>g.atlas.focusNode(n)};
}

/* ------------------------------------------------ Gestión: la estación en sección, con sus zonas */
// r: recuadro sobre la imagen (x, y, ancho, alto en %); v: nota de 0 a 1; m: mejoras; z: zonas de los consejos; p: regla.
const TURNOS=[['justos','Mínimo'],['medidos','Según demanda'],['todos','Todos']],LIMPIA=[[.5,'Básica'],[1,'Normal'],[1.5,'Reforzada'],[2,'Intensiva']],RENTA=[.6,.8,1,1.2,1.5,1.8].map(x=>[x,pct(x)]);
const ZONAS={
  calle:{r:[2.4,46,16,20],n:'Accesos en calle',o:'aparcamiento',m:['bicis','aparcamiento','intercambiador'],v:e=>(Math.min(1,e.bicis/120)+Math.min(1,e.aparcamiento/300)+(e.intercambiador?1:0))/3,z:['barrio']},
  cubierta:{r:[18.9,33.5,20.7,11.5],n:'Cubierta',o:'rayo',m:['solar'],v:e=>e.solar?1:0,z:[]},
  control:{r:[18.9,47.3,10.6,18.5],n:'Control',o:'maleta',m:['carril-control','escaner-rapido'],v:(e,q,d)=>1-d.ahora.cola/14,t:(e,q)=>num(q.colaMin,1)+' min',si:e=>e.controles>0,z:['control'],p:e=>regla({clave:'turnos',nombre:'Turnos',pasos:TURNOS,valor:e.turnos})},
  tornos:{r:[29.9,47.3,9.5,18.5],n:'Tornos',o:'billete',m:['tornos'],v:(e,q,d)=>1-(d.ahora.colaTornos||0)/8,si:e=>e.tornos>0||e.tipo!=='av',z:['tornos']},
  pantallas:{r:[43.3,33.5,14.8,13.5],n:'Información',o:'panel',m:['paneles','imagen-2027'],v:e=>e.paneles,z:[]},
  vestibulo:{r:[39.9,49,21.5,17],n:'Vestíbulo',o:'viajeros',m:['vestibulo','climatizacion','reforma'],v:(e,q,d)=>1.15-d.ahora.ocupVestibulo*.7,t:(e,q,d)=>pct(d.ahora.ocupVestibulo),z:['vestibulo','confort']},
  club:{r:[62.2,29,18.9,17.5],n:'Sala Club',o:'plaza',m:['sala-club'],v:e=>e.salaClub?1:0,si:e=>['av','mixta'].includes(e.tipo),z:[]},
  tiendas:{r:[62.2,48,10.7,17.5],n:'Comercio',o:'tienda',m:['locales'],v:(e,q,d)=>d.comercio.cobertura,t:e=>num(e.locales),z:['locales','renta'],p:e=>regla({clave:'renta',nombre:'Alquiler',pasos:RENTA,valor:e.renta})},
  aseos:{r:[73.5,48,7.8,17.5],n:'Aseos y limpieza',o:'aseo',m:['aseos'],v:e=>(e.aseos+e.conservacion/100)/2,z:['conservacion'],p:e=>regla({clave:'limpieza',nombre:'Limpieza',pasos:LIMPIA,valor:e.limpieza})},
  anden:{r:[18.9,66.8,15.2,17.8],n:'Andenes',o:'anden',m:['marquesina','anden-largo','via-nueva'],v:(e,q,d)=>1.25-d.ahora.ocupAnden*.5-d.ahora.usoVias*.4,t:(e,q,d)=>pct(d.ahora.usoVias),z:['anden','vias','trenes']},
  acceso:{r:[51,61,11,24.5],n:'Accesibilidad',o:'accesible',m:['ascensores','escaleras-mecanicas'],v:(e,q,d)=>d.notas.acceso/100,z:['acceso']},
  fachada:{r:[85.5,7,8.2,57],n:'Fachada',o:'estacion',m:['fachada'],v:e=>e.fachada?1:.34,z:[]}
};
const MEJORA={'carril-control':['Carril de control','escaner'],'escaner-rapido':['Escáner continuo','escaner'],tornos:['Más tornos','tornos'],vestibulo:['Ampliar vestíbulo','sala'],climatizacion:['Climatización','clima'],reforma:['Reforma integral','boveda'],paneles:['Pantallas','panel'],'imagen-2027':['Imagen 2027','senal'],
  locales:['Abrir locales','tienda'],'sala-club':['Abrir sala','club'],aseos:['Renovar aseos','aseos'],marquesina:['Marquesinas','columnas'],'anden-largo':['Alargar andenes','anden'],'via-nueva':['Andén y dos vías','tren'],ascensores:['Ascensores','ascensor'],'escaleras-mecanicas':['Escaleras mecánicas','escalera'],
  bicis:['Bicicletas','bicis'],aparcamiento:['Aparcamiento','cars'],intercambiador:['Intercambiador','bus'],fachada:['Restaurar','torre'],solar:['Placas solares','solar']};
const UNIDAD={'puntos':'','viajeros/día':'','al día':'','€/día':' €','min':' min','%':' %'};
const millones=v=>money(v/1e6),plazo=m=>m<12?m+(m===1?' mes':' meses'):num(m/12,1)+(m<24?' año':' años');
function suceso(e){
  const ev=S.fichaEvento(e,e.evento),q=S.evaluarEstacion(e);
  const dif=(v,o,nombre,bueno=v>0)=>v?`<li class="${bueno?'bien':'mal'}" title="${esc(nombre)}">${obj(o,20)}<b>${v>0?'+':''}${num(v,Math.abs(v)<10&&v%1?1:0)}</b></li>`:'';
  return `<aside class="es-panel es-suceso"><header><h3>${obj('aviso',26)}${esc(ev.nombre)}</h3></header><p>${esc(ev.texto)}</p>${ev.decisiones.map(d=>`<button type="button" class="es-decision" data-do="incident" data-id="${esc(d.id)}"><b>${esc(d.texto)}</b><em>${d.ingreso?'+'+millones(d.ingreso):d.coste?'-'+millones(d.coste):'0 €'}</em>
      <ul>${dif(d.reputacion,'estrella','Reputación')}${dif(d.vecinos,'pueblo','Vecinos')}${dif(d.conservacion,'escoba','Conservación')}${Math.abs(d.prevision.colaMin-q.colaMin)>.3?dif(d.prevision.colaMin-q.colaMin,'reloj','Minutos de espera',d.prevision.colaMin<q.colaMin):''}</ul></button>`).join('')}</aside>`;
}
export function management(g,p){
  const {sim,cat,s}=g,snap=stationSnapshot(cat,s,sim.ops,p.id);
  if(!snap||snap.n.kind==='town')return;
  const {n,managed,state:e}=snap,q=S.evaluarEstacion(e),d=S.detallarEstacion(e),lim=v=>Math.max(0,Math.min(1,v));
  const tab=p.tab==='results'?'results':p.tab==='goals'?'goals':'desk',avisos=S.consejos(e,4),malos=new Map();
  for(const t of avisos){const k=Object.keys(ZONAS).find(k=>(t.mejora&&ZONAS[k].m.includes(t.mejora))||ZONAS[k].z.includes(t.zona));if(k&&!malos.has(k))malos.set(k,t)}
  const alto=`<div class="es-alto">${managed?fichero('station-mode',[['desk','Estación','estacion',e.evento?1:0],['results','Resultados','grafica'],['goals','Objetivos','bandera']],tab):''}
    ${cifras([cifra('medalla',num(q.satisfaccion),'Satisfacción sobre 100',estado(q.satisfaccion/100),'Satisfacción'),cifra('reloj',num(q.colaMin,1)+' min','Espera en el control',q.colaMin>8?'mal':'','Espera'),cifra('viajeros',short(e.viajerosDia),'Viajeros al día','','Al día'),managed&&cifra('moneda',millones(e.caja),'Caja de la estación','','Caja'),managed&&!!e.obras.length&&cifra('grua',e.obras.length+'/3','Obras a la vez','','Obras')])}
    ${managed?btn('cash-station','Aportar 1 M€','',n.id):btn('assume','Asumir la gestión','',n.id,'primary')}</div>`;
  let cuerpo='';
  if(tab==='desk'){
    const zonas=Object.entries(ZONAS).filter(([,z])=>!z.si||z.si(e)),sel=zonas.find(([k])=>k===p.zona),nota=z=>lim(z.v(e,q,d));
    const clase=k=>malos.has(k)?'mal':estado(nota(ZONAS[k])),obra=z=>e.obras.find(o=>z.m.includes(o.id));
    const mapa=zonas.map(([k,z])=>`<button type="button" class="es-zona ${clase(k)}" data-do="zona" data-id="${k}" aria-pressed="${p.zona===k}" style="left:${z.r[0]}%;top:${z.r[1]}%;width:${z.r[2]}%;height:${z.r[3]}%" aria-label="${esc(z.n)}"><span>${obj(obra(z)?'grua':z.o,20)}<em>${esc(z.n)}</em></span></button>`).join('');
    let panel='';
    if(managed&&e.evento&&p.suceso!==e.evento&&!sel)panel=suceso(e);
    else if(sel){
      const [k,z]=sel,todas=S.mejoras(e),t=malos.get(k);
      panel=`<aside class="es-panel" aria-label="${esc(z.n)}"><header><button type="button" class="ib" data-do="zona" data-id="" aria-label="Todas las zonas" title="Todas las zonas">${icon('arrow-left',20)}</button><h3>${esc(z.n)}</h3>${barra(nota(z),clase(k))}</header>
        ${t?`<p class="es-consejo" title="${esc(t.consejo)}">${obj('aviso',20)}${esc(t.problema)}</p>`:''}
        <div class="es-mejoras">${z.m.map(id=>{
          const m=todas.find(a=>a.id===id);if(!m)return '';
          const f=m.efecto,o=e.obras.find(o=>o.id===id),[nombre,dib]=MEJORA[id],falta=m.requisitos.filter(r=>!r.cumplido).map(r=>r.texto).join(', '),u=UNIDAD[f?.unidad]??'',dec=f&&Math.abs(f.antes)<100?1:0,lleno=m.maximo&&m.hechas>=m.maximo;
          return `<article id="option-${esc(id)}" title="${esc(m.nombre+'. '+m.texto)}"><span class="es-recorte">${trozo(dib)}</span><div><b>${esc(nombre)}</b>${f&&Math.abs(f.despues-f.antes)>.05?`<p title="${esc(f.nombre)}">${num(f.antes,dec)}<i></i><strong class="${f.mejora<0?'mal':'bien'}">${num(f.despues,dec)}${u}</strong></p>`:''}
            ${o?barra(1-o.restan/o.plazo,'','Faltan '+labelMonth(o.restan)):`<small>${esc(falta&&!lleno?falta:plazo(m.plazo))}</small>`}</div>
            ${o?`<em>${plazo(o.restan)}</em>`:lleno?`<em>${obj('check',24)}</em>`:btn('contract',millones(m.coste),'',id,t?.mejora===id?'primary':'',disabled(!managed||!m.disponible||e.obras.length>=3)+` aria-label="${esc(nombre+', '+millones(m.coste))}"`)}</article>`;
        }).join('')}</div>${managed&&z.p?z.p(e):''}</aside>`;
    }else panel=`<aside class="es-panel es-zonas"><header><h3>Zonas</h3></header><div>${zonas.slice().sort((a,b)=>malos.has(b[0])-malos.has(a[0])||nota(a[1])-nota(b[1])).map(([k,z])=>`<button type="button" data-do="zona" data-id="${k}" class="${clase(k)}">${obj(obra(z)?'grua':malos.has(k)?'aviso':z.o,20)}<b>${esc(z.n)}</b><em>${esc(z.t?z.t(e,q,d):'')}</em>${barra(nota(z),clase(k))}</button>`).join('')}</div></aside>`;
    cuerpo=`<div class="es-seccion"><div class="es-maqueta ${sel?'mira':''}"><div><img src="${MAQUETA}" alt="">${mapa}</div></div>${panel}</div>`;
  }else cuerpo=tab==='results'?resultados(g,e):objetivos(e);
  return {title:shortName(n.name),cover:true,content:`<div class="es-gestion">${alto}${cuerpo}</div>`,
    head:n.plan?ib('visit','Entrar en 3D','box',n.id):'',fit:()=>g.atlas.focusNode(n,48),focus:{ids:[n.id]}};
}
// Un día de la estación, el valor del suelo, los usos del barrio y lo que dice la gente.
function resultados(g,e){
  const dia=S.simularDia(e).serie,hora=g.s.minute/1440,f=S.evolucionBarrio(e,24),z=S.fichaBarrio(e.barrio),suelo=[z.precioSuelo,...f.serie.map(x=>x.precioSuelo)],usos=[['vivienda','#5b064b'],['oficinas','#a8650a'],['comercio','#e14924'],['hoteles','#75596b']].map(([k,c])=>[k,c,z.usos[k]]),total=Math.max(1,usos.reduce((a,u)=>a+u[2].m2,0)),lo=Math.min(...suelo),hi=Math.max(...suelo),margen=Math.max(20,(hi-lo)*.4);
  const voces=S.valoraciones(e,{n:3,hora:Math.floor(g.s.minute/60),semilla:g.s.seed+e.meses});
  return `<div class="es-resultados"><section><h3>Viajeros en el vestíbulo</h3>${grafica({series:[{v:dia.map(x=>x.dentro),color:'#5b064b',area:true}],x:[[0,'0 h'],[.25,'6 h'],[.5,'12 h'],[.75,'18 h'],[1,'24 h']],marca:hora,nombre:'Viajeros en el vestíbulo a lo largo del día'})}</section>
    <section><h3>Espera en el control <small>min</small></h3>${grafica({series:[{v:dia.map(x=>x.colaMin),color:'#1b7a4b',area:true}],x:[[0,'0 h'],[.25,'6 h'],[.5,'12 h'],[.75,'18 h'],[1,'24 h']],max:Math.max(6,...dia.map(x=>x.colaMin))*1.1,marca:hora,formato:v=>num(v,v<10&&v%1?1:0),nombre:'Minutos de espera a lo largo del día'})}</section>
    <section><h3>Suelo <small>€/m²</small></h3>${grafica({series:[{v:suelo,color:'#a8650a'}],min:lo-margen,max:hi+margen,x:[[0,'Hoy'],[.5,'1 año'],[1,'2 años']],nombre:'Precio del suelo en los próximos dos años'})}</section>
    <section><h3>Usos del barrio</h3><div class="es-usos">${usos.map(([k,c,u])=>`<i style="flex:${u.m2/total};background:${c}"></i>`).join('')}</div><ul class="es-leyenda">${usos.map(([k,c,u])=>`<li><i style="background:${c}"></i>${esc(u.nombre)}<b>${pct(u.m2/total)}</b></li>`).join('')}</ul>
      <ul class="es-voces">${voces.slice(0,2).map(o=>`<li><b>${num(o.estrellas)}<small>/5</small></b><p>${esc(o.texto)}</p></li>`).join('')}</ul></section></div>`;
}
function objetivos(e){
  const l=S.retos(e);
  if(!l.length)return vacio('bandera','Todos cumplidos');
  return `<div class="es-objetivos">${l.map(q=>`<article class="${q.cumplido?'listo':''}"><div><h3>${esc(q.titulo)}</h3><p>${esc(q.texto)}</p></div><ol aria-label="Paso ${q.paso} de ${q.pasos}">${Array.from({length:q.pasos},(_,i)=>`<li class="${i<q.paso-1?'hecho':i===q.paso-1?'ahora':''}"></li>`).join('')}</ol>
    <div class="es-meta"><b>${num(q.valor,q.valor%1?1:0)}</b><small>meta ${num(q.meta,q.meta%1?1:0)} ${esc(q.unidad)}</small>${barra(q.progreso,q.cumplido?'bien':'')}</div>${btn('claim-station','Cobrar '+millones(q.recompensa.euros),'',q.id,q.cumplido?'primary':'',disabled(!q.cumplido))}</article>`).join('')}</div>`;
}
