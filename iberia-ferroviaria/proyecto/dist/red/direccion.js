// Retos, carrera, medidas, territorio, encargos, red social y anuario.
// Escena grande (foto o mapa) y datos en retícula; una sola acción principal por pantalla.
import {nearestTerminal} from './logistica.js';
import {NIVELES} from '../complementos/proposito/carrera.js';
import {meta,rachaVerde} from './metas.js';
import {coaching} from './partida.js';
import {newLine} from './lineas.js';
import {distance,coordinates,project} from './geo.js';
import {cabeceras,obj,diorama} from './piezas.js';
import {mapita} from './ventanas.js';
import {atajos,consejo} from './consejo.js';
import {esc,btn,icon,disabled,date,money,initial,num,short,pct,signed,travelTime} from './ui.js';

const fecha=d=>d?date(d.length===7?d+'-01':d,d.length===7?'month':'medium'):'';
const valid=p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
const lim=n=>Math.max(0,Math.min(1,Number.isFinite(+n)?+n:0));
const hoja=(title,content,opciones={})=>({title,cover:true,content,...opciones});
const notices=d=>[d.dilema,...d.encargos].filter(Boolean);
const SECCION=[['goals','Retos'],['direction','Carrera'],['policies','Medidas'],['territory','Pueblos'],['commissions','Encargos'],['boardroom','Consejo'],['achievements','Logros'],['platform','El Andén'],['annual','Anuario']];
const GRUPO={campaign:'goals',guide:'goals',measure:'policies',assignment:'commissions'};
// La cabecera común con las pestañas de dirección. Las fichas laterales usan la de todos sin cambios.
const cabeceraSeccion=(clase,titulo,{antes='',botones='',id='',g}={})=>{
  const n=g?.sim?notices(g.sim.purpose.estado()).length:0,actual=GRUPO[clase]||clase;
  return `<header class="marquesina">${antes}<h2${id?` id="${id}"`:''}>${esc(titulo)}</h2><nav class="group-tabs dx-secciones" aria-label="Dirección">${SECCION.map(([k,t])=>`<button type="button" data-do="direction-tab" data-id="${k}" aria-pressed="${k===actual}">${t}${k==='commissions'&&n?`<b>${n}</b>`:''}</button>`).join('')}</nav><div class="marquesina-botones">${botones}</div></header>`;
};
for(const k of ['goals','campaign','direction','achievements','policies','measure','platform','annual','commissions','boardroom','guide'])cabeceras.set(k,cabeceraSeccion);

const ya=(accion,texto,id='',no=false)=>`<button type="button" class="dx-ya" data-do="${accion}" data-id="${esc(id)}"${disabled(no)}>${esc(texto)}</button>`;
const otro=(accion,texto,id='')=>`<button type="button" class="dx-otro" data-do="${accion}" data-id="${esc(id)}">${esc(texto)}</button>`;
const barra=(n,cls='',nombre='')=>`<i class="dx-barra ${cls}" style="--n:${lim(n).toFixed(4)}"${nombre?` role="img" aria-label="${esc(nombre)}" title="${esc(nombre)}"`:''}></i>`;
const pasa=(h,n)=>n<2?'':`<nav class="dx-pasa"><button type="button" data-do="dx-page" data-id="${(h+n-1)%n}" aria-label="Página anterior">${icon('chevron-left',22)}</button><span>${h+1} / ${n}</span><button type="button" data-do="dx-page" data-id="${(h+1)%n}" aria-label="Página siguiente">${icon('chevron-right',22)}</button></nav>`;
const foto=(g,id,alt='')=>g.photos.image(id.includes('/')?id:'rescate/'+id,g.s.date,alt,'',true);
// Mapa en relieve con puntos numerados.
function plano(puntos,{prop=1.2,min=190,ruta=false}={}){
  const pts=puntos.filter(p=>valid(p.en));if(!pts.length)return '';
  const svg=mapita(ruta?[pts.map(p=>p.en)]:pts.map(p=>[p.en]),{prop,min,color:'#e14924'}),w=+svg.match(/viewBox="\S+ \S+ (\S+)/)[1],k=w/100;
  return svg.replace('</svg>',()=>pts.map(p=>{const [x,y]=project(p.en);return `<g class="dx-punto ${p.cls||''}" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${k.toFixed(4)})"${p.id?` data-do="${p.hace||'assignment'}" data-id="${esc(p.id)}"`:''}><circle r="${p.n?2.5:1.5}"/>${p.n?`<text y="1.050" text-anchor="middle">${p.n}</text>`:''}${p.nombre?`<text class="nombre" x="${p.izq?-3.6:3.6}" y="1" text-anchor="${p.izq?'end':'start'}">${esc(p.nombre)}</text>`:''}</g>`}).join('')+'</svg>');
}

// Lee las consecuencias de un texto: qué cambia, cuánto y si conviene.
const cant=t=>t.replace('-','−'),valor=t=>parseFloat(String(t).replace(/\./g,'').replace(',','.').replace('−','-'))||0;
const REGLAS=[
  [/([+−-]?[\d.,]+) M€/g,m=>['Caja',cant(m[1])+' M€',valor(m[1])]],
  [/([+−-][\d.,]+) %? ?de (?:viajeros|demanda)(?: en (los pueblos|Cercanías|Regional(?: y Avant)?|Larga distancia|Mercancías))?/g,m=>[m[2]?initial(m[2]):'Viajeros',cant(m[1])+' %',valor(m[1])]],
  [/([+−-][\d.,]+) (?:puntos? )?de satisfacción/g,m=>['Satisfacción',cant(m[1]),valor(m[1])]],
  [/([+−-][\d.,]+) (?:puntos? )?de puntualidad/g,m=>['Puntualidad',cant(m[1]),valor(m[1])]],
  [/avanzan un ([\d.,]+) % más deprisa/g,m=>['Ritmo de obra','+'+m[1]+' %',valor(m[1])]]
];
export function consecuencias(texto=''){
  const r=[],visto=new Set();
  for(const [re,f] of REGLAS)for(const m of String(texto).matchAll(re)){
    const [que,v,n]=f(m);if(visto.has(que+v))continue;visto.add(que+v);r.push({que,v,n,t:m[0]});
  }
  return r;
}
const SIGNO={Caja:'moneda',Viajeros:'viajeros','Los pueblos':'pueblo','Cercanías':'tren-cercanias',Regional:'metro','Regional y Avant':'metro','Larga distancia':'tren-av','Mercancías':'tren-carga','Satisfacción':'cara-feliz',Puntualidad:'puntualidad','Ritmo de obra':'excavadora',Coste:'gasto','Al mes':'moneda','Al empezar':'gasto',
  Resultado:'grafica','Resultado del mes':'grafica','Población con tren':'pueblo','Líneas':'via'};
const signo=(k,n=22)=>SIGNO[k]?obj(SIGNO[k],n):'';
const efectos=lista=>lista.map(e=>`<span class="dx-efecto ${e.n<0?'mal':'bien'}" title="${esc(e.que)}">${signo(e.que,20)}<b>${esc(e.v)}</b> <span>${esc(e.que)}</span></span>`).join('');
// Cada tarea lleva el pictograma del sitio donde se resuelve.
const SITIO={'new-line':'tren-av','propose-route':'tren-av',lines:'tren-av',line:'tren-av',stations:'estacion',management:'estacion',place:'estacion',build:'via',projects:'excavadora',project:'excavadora',finances:'grafica',territory:'pueblo',town:'pueblo',fleet:'taller',schedules:'puntualidad',commissions:'contrato',cargo:'tren-carga',rivals:'versus'};
const sitio=(a,n=34)=>obj(SITIO[a]||'bandera',n);

/* ——— Retos: una sola lista de objetivos. Cada uno se hace desde aquí, con la guía al lado ——— */
const PRACTICA={
  line:['tren-av','Primera línea',s=>[s.goals.line?1:0,1]],ridership:['viajeros','100.000 viajeros',s=>[s.goals.ridership?1e5:Math.min(1e5,s.all.riders),1e5]],
  station:['estacion','Mejorar una estación',s=>[s.goals.station?1:0,1]],route:['via','Primera obra',s=>[s.goals.route?1:0,1]],
  profit:['grafica','Tres meses en verde',s=>[s.goals.profit?3:rachaVerde(s),3]]
};
const hacer=(g,accion,id='',principal=false,otra=false)=>{const k=accion+'|'+(id||''),sigue=!otra&&g.senda?.clave===k;return `<button type="button" class="${principal?'dx-ya':'dx-otro'} dx-hacer" data-do="hacer" data-id="${esc(k)}">${sigue?'Seguir':'Hacer'}</button>`};
// Los cinco de la guía y los de la campaña, sin repetir el que pide lo mismo.
export function objetivos(g){
  const s=g.s,m=meta(g.sim),tareas=m.tareas.slice(),lista=coaching.map(c=>{
    const [dibujo,nombre,cuenta]=PRACTICA[c.id],[n,de]=cuenta(s),k=tareas.findIndex(q=>q.accion===c.action&&q.de===de),doble=k>=0;if(doble)tareas.splice(k,1);
    return {clave:c.id,dibujo,nombre,largo:c.title,n,de,hecha:!!s.goals[c.id],accion:c.action,id:'',premio:c.award,campana:doble};
  });
  for(const q of tareas){const k=lista.findLastIndex(x=>x.accion===q.accion);lista.splice(k<0?lista.length:k+1,0,{clave:'',dibujo:q.dibujo==='viajeros'?'viajeros':SITIO[q.accion]||'bandera',nombre:q.corto||q.nombre,largo:q.nombre,n:q.n||0,de:q.de||1,hecha:q.hecha,accion:q.accion,id:q.id,premio:0,campana:true})}
  return {lista,m};
}
export function retos(g,elegido=''){
  const {lista,m}=objetivos(g),ahora=lista.find(q=>elegido&&q.clave===elegido)||lista.find(q=>!q.hecha),resto=lista.filter(q=>q!==ahora).sort((a,b)=>a.hecha-b.hecha),hechas=m.tareas.filter(q=>q.hecha).length;
  const premio=q=>`<span class="dx-premia">${q.premio?`<b>${q.premio} M€</b><small>${q.hecha?'cobrado':'premio'}</small>`:`${obj('trofeo',24,'','Cuenta para el premio de la campaña')}`}</span>`;
  const fila=(q,grande)=>`<li class="${grande?'ahora':''} ${q.hecha?'hecha':''}" title="${esc(q.largo)}">${obj(q.hecha&&!grande?'check':q.dibujo,grande?64:32)}<div><b>${esc(q.nombre)}</b>${barra(q.n/q.de,q.hecha?'bien':'',num(q.n)+' de '+num(q.de))}</div><em>${short(q.n)} / ${short(q.de)}</em>${premio(q)}${q.hecha?`<span class="dx-hecho">${grande?obj('check',28):''}Hecho</span>`:hacer(g,q.accion,q.id,grande,q!==(ahora?.accion===q.accion&&ahora.id===q.id?ahora:lista.find(x=>!x.hecha&&x.accion===q.accion&&x.id===q.id)))}</li>`;
  return {title:'Retos',cover:true,overline:m.nombre,content:`<div class="dx dx-retos"><ol class="dx-objetivos ${resto.length>5?'muchas':''}">${ahora?fila(ahora,true):''}${resto.map(q=>fila(q)).join('')}</ol>
    <aside><div class="dx-maqueta"><img src="${diorama('lineas')}" alt="" decoding="async"></div>${m.tareas.length?`<div class="dx-campana"><small>Campaña</small><h3>${esc(m.nombre)}</h3><p><b>${hechas} / ${m.tareas.length}</b><b>${m.premio} M€</b></p>${barra(hechas/m.tareas.length,'',hechas+' de '+m.tareas.length)}${m.final?ya('annual','Ver balance'):''}</div>`:''}${ahora?.clave&&!ahora.hecha?atajos(g,ahora.clave):''}</aside></div>`,footer:consejo(g,ahora?.clave||'profit')};
}
const goals=g=>retos(g),campaign=goals;

/* ——— Carrera: catorce paradas ——— */
const DESTINO={trenes:'lines',lineas:'new-line',propios:'lines',propiosMes:'lines',pueblos:'territory',obras:'build',km:'build',estaciones:'stations',mercancias:'cargo',internacional:'new-line',crece:'lines',encargos:'commissions',co2:'territory',conTren:'territory',tiempo:'build',edad:'fleet',satisfaccion:'stations',puntual:'schedules',puntualMedia:'schedules',verdes:'finances'};
const AMBITO={obra:'Obra',estacion:'Estaciones',servicio:'Servicios',material:'Trenes',mercancias:'Mercancías',politica:'Medidas',honor:'Honores'};
function direction(g){
  const c=g.sim.insight().estado().carrera,k=c.siguiente,visto=new Map(c.historia.map(v=>[v.n,v]));
  return hoja('Carrera',`<div class="dx dx-carrera">
    <ol class="dx-paradas">${NIVELES.map((q,i)=>{const n=i+1,v=visto.get(n);return `<li title="${v?.fecha?esc(fecha(v.fecha.slice(0,7))):''}" class="${n<=c.nivel?'hecha':n===c.nivel+1?'ahora':''}"><i></i><span>${n}</span><b>${esc(q.nombre)}</b></li>`}).join('')}</ol>
    <section class="dx-ascenso"><div><small>Cargo actual, nivel ${c.nivel}</small><h3>${esc(c.nombre)}</h3></div>
      ${k?`<div class="dx-requisitos"><h4>Siguiente: ${esc(k.nombre)}</h4>${c.requisitos.map(q=>{const a=DESTINO[q.medida]||'goals';return `<div class="${q.hecho?'hecha':''}" title="${esc(q.consejo)}"><i class="dx-casilla">${q.hecho?obj('check',28):sitio(a,28)}</i><b>${esc(q.texto).replaceAll(' %','\u00a0%')}${q.clave?'<u title="Imprescindible">Imprescindible</u>':''}</b><em>${esc(q.hecho?q.marca.replace(/^[\d.,]+( \/ )(.+)$/,'$2$1$2'):q.marca)}</em>${q.hecho?'<span class="dx-hecho">Hecho</span>':hacer(g,a,'',q===c.requisitos.find(x=>!x.hecho))}${barra(q.hecho?1:q.fraccion,q.hecho?'bien':'',q.marca)}</div>`}).join('')}</div>`:`<p>${esc(c.lema)}</p>`}</section>
    <section class="dx-atribuciones"><div class="dx-escena">${foto(g,c.nivel<4?'tech-segunda':c.nivel<8?'etapa-s2':c.nivel<12?'mega-ctc':'fin-victoria')}</div>
      ${k?`<div><small>Nivel ${k.n}</small><p class="dx-premio"><b>${esc(k.premio)}</b> de premio</p>${k.desbloqueos.map(d=>`<dl title="${esc(d.permite)}"><dt>${obj({obra:'via',estacion:'estacion',servicio:'billete',material:'tren-av',mercancias:'tren-carga',politica:'contrato',honor:'medalla'}[d.categoria]||'estrella',22)}${esc(AMBITO[d.categoria]||d.categoria)}</dt><dd>${esc(d.nombre)}</dd></dl>`).join('')}</div>`:''}</section></div>`,{overline:g.s.name});
}

/* ——— Logros: retícula de señales ——— */
const PICTO={'primer-silbato':'tren-av',cuba:'escoba',amantes:'personas',numancia:'banco',canfranc:'estacion','ultimo-vecino':'viajero',cartel:'contrato',vuelven:'pueblo','media-hora':'cronometro','devolucion-reyes':'billete',
  'via-verde':'hoja','no-madrid':'desvio',plata:'moneda',cabos:'puerto','y-griega':'rama',topo:'tunel',engana:'excavadora',luz:'electrificacion',arco:'viaducto',palmeras:'puerta',suizo:'puntualidad','reloj-parado':'reloj','cinco-minutos':'retraso',sardinas:'viajeros',fantasma:'noche',
  botijo:'dia',lechero:'vaca',desayuno:'cafe',aduana:'maleta',lisboa:'mapa',bala:'velocidad','peso-pesado':'contenedor','todo-a-un-tren':'metro','fin-de-mes':'hucha',telaranas:'taller',camello:'ancho-via',sierra:'montana',traje:'vinilo',bodas:'medalla',bicentenario:'trofeo'};
const senal=(x,n)=>obj(x.secreto&&!x.conseguido?'candado':PICTO[x.id]||'medalla',n);
function achievements(g,p){
  const a=g.sim.insight().logros(),n=a.filter(x=>x.conseguido).length,f=p.filter||'all';
  const lista=a.filter(x=>f==='won'?x.conseguido:f==='next'?!x.conseguido:true).sort((x,y)=>!!y.conseguido-!!x.conseguido),por=g.mobile?20:40,hojas=Math.max(1,Math.ceil(lista.length/por)),h=Math.min(p.hoja||0,hojas-1),vistas=lista.slice(h*por,h*por+por);
  const sel=vistas.find(x=>x.id===p.sel)||vistas.slice().sort((x,y)=>(y.avance||0)-(x.avance||0))[0];
  return hoja('Logros',`<div class="dx dx-logros"><div class="dx-senales">${vistas.map(x=>`<button type="button" class="${x.conseguido?'ganado':''}" data-do="award-see" data-id="${esc(x.id)}" aria-pressed="${x===sel}" aria-label="${esc(x.nombre+(x.conseguido?', conseguido':', pendiente'))}">${senal(x,30)}${!x.conseguido&&x.avance?barra(x.avance):''}</button>`).join('')}</div>
    <section>${sel?`<span class="dx-senal ${sel.conseguido?'ganado':''}">${senal(sel,76)}</span><h3>${esc(sel.nombre)}</h3><p>${esc(sel.texto||sel.pista)}</p>${sel.conseguido?`<p class="dx-fecha"><b>${fecha(sel.conseguido)}</b>${sel.dato?' '+esc(sel.dato):''}</p>`:sel.avance?`<div class="dx-gran"><b>${pct(sel.avance)}</b></div>${barra(sel.avance)}`:''}`:'<h3>Ninguno todavía</h3>'}
      <footer><p><b>${n}</b> / ${a.length}</p>${pasa(h,hojas)}<div class="dx-segmentos" role="group" aria-label="Filtrar">${[['all','Todos'],['won','Logrados'],['next','Pendientes']].map(([id,t])=>`<button type="button" data-do="award-select" data-id="${id}" aria-pressed="${f===id}">${t}</button>`).join('')}</div></footer></section></div>`);
}

/* ——— Medidas: catálogo con foto ——— */
const FAMILIA={tarifas:'Tarifas',servicio:'Servicio a bordo',personas:'Personas',territorio:'Territorio',obra:'Vía y entorno'};
const laminas={'abono-gratis':'tech-abono','precio-dinamico':'tech-dinamico','devolucion-retraso':'viajeros-tirados','tarifa-rural':'territorio-teruel','billete-integrado':'tech-app','control-billetes':'evento-auditoria',
  'asiento-silencio':'tech-influencers',cafeteria:'evento-viral',bicis:'territorio-cantabria','trenes-noche':'evento-nevada',mascotas:'etapa-s2',wifi:'tech-regulacion',limpieza:'mega-taller','seguridad-agil':'tech-abono',
  maquinistas:'tech-ertms',formacion:'tech-contrato',taquilla:'mega-estacion',atencion:'tech-prensa',accesibilidad:'hito',autobus:'autobus-tenfe','parada-demanda':'territorio-soria',museo:'mega-monumento',arte:'tech-inauguraciones',
  musica:'evento-visita','estacion-viva':'etapa-s3','noche-via':'tech-bateadora',solar:'evento-calor',conduccion:'tech-predictivo',cabras:'territorio-extremadura'};
const fotoMedida=(g,id)=>g.photos.image(id==='mercancias-noche'?'train-photos/253':'rescate/'+(laminas[id]||'etapa-s5'),g.s.date,'');

const grados=(n,de,nombre='Grado')=>`<span class="dx-grados" role="img" aria-label="${nombre} ${n} de ${de}">${Array.from({length:de},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')}</span>`;
function measures(g,p){
  const a=g.sim.insight().politicas(),r=a.resumen,f=p.filter&&(FAMILIA[p.filter]||p.filter==='active')?p.filter:a.familias.find(x=>x.politicas.some(m=>m.nivel))?.id||'servicio';
  const todas=a.familias.flatMap(x=>x.politicas.filter(m=>f==='active'?m.nivel:x.id===f)).sort((x,y)=>y.abierta-x.abierta||y.nivel-x.nivel||x.desde-y.desde),por=g.mobile?4:8,hojas=Math.max(1,Math.ceil(todas.length/por)),h=Math.min(p.hoja||0,hojas-1),mano=todas.slice(h*por,h*por+por);
  return hoja('Medidas',`<div class="dx dx-medidas"><aside><div class="dx-cupo"><small>Puntos de dirección</small><p><b>${a.libres}</b> / ${a.cupo} libres</p>${grados(a.usados,a.cupo,'Puntos usados')}</div>
      <div class="dx-cupo"><small>Efecto al mes</small><p class="${r.netoMes<0?'mal':''}"><b>${esc(signed(r.netoMes))}</b></p></div>
      <div class="dx-indice" role="group" aria-label="Familias">${[...a.familias.map(x=>[x.id,FAMILIA[x.id]||x.nombre,x.politicas.filter(m=>m.nivel).length]),['active','En vigor',a.activas]].map(([id,t,on])=>`<button type="button" data-do="filter-policies" data-id="${id}" aria-pressed="${f===id}">${obj({tarifas:'billete',servicio:'maleta',personas:'personas',territorio:'pueblo',obra:'via'}[id]||'check',24)}<span>${esc(t)}</span>${on?`<b>${on}</b>`:''}</button>`).join('')}</div>
      ${a.dilema?`<button type="button" class="dx-aviso" data-do="assignment" data-id="${esc(a.dilema.id)}"><small>Decisión pendiente</small><b>${esc(a.dilema.titulo)}</b></button>`:''}${pasa(h,hojas)}</aside>
    <div class="dx-fichero" data-n="${mano.length}">${mano.map(m=>{const v=m.niveles[Math.max(0,m.nivel-1)];return `<button type="button" class="${m.abierta?'':'cerrada'} ${m.nivel?'activa':''}" data-do="measure" data-id="${esc(m.id)}" title="${esc(m.explica)}"><span class="dx-escena">${fotoMedida(g,m.id)}</span><b>${esc(m.nombre)}</b><span class="dx-pie">${m.abierta?`${grados(m.nivel,m.niveles.length)}<em>${esc(signed(v.netoMes))}<span> al mes</span></em>`:`${obj('candado',18)}<em>Nivel ${m.desde}</em>`}</span></button>`}).join('')||'<p class="dx-nada">No hay medidas en vigor.</p>'}</div></div>`);
}
/* ——— Una medida: los grados, comparados fila a fila ——— */
function measure(g,p){
  const a=g.sim.insight().politicas(),f=a.familias.find(f=>f.politicas.some(m=>m.id===p.id)),m=f?.politicas.find(m=>m.id===p.id);
  if(!m)return;
  const ef=m.niveles.map(v=>consecuencias(v.lineas.map(l=>l.texto).join('; ')).filter(e=>e.que!=='Caja')),filas=[...new Set(ef.flat().map(e=>e.que))].slice(0,5);
  const celda=(txt,n,max)=>`<td class="${n<0?'mal':n>0?'bien':'cero'}"><b>${esc(txt)}</b><i style="--n:${(Math.abs(n)/(max||1)).toFixed(3)}"></i></td>`;
  const fila=que=>{const v=ef.map(l=>l.find(e=>e.que===que)),max=Math.max(...v.map(e=>Math.abs(e?.n||0)),.001);return `<tr><th scope="row">${signo(que,26)}<span>${esc(que)}</span></th>${celda('0',0,max)}${v.map(e=>celda(e?.v||'0',e?.n||0,max)).join('')}</tr>`};
  const maxMes=Math.max(.0001,...m.niveles.map(v=>Math.abs(v.netoMes))),alta=m.niveles.some(v=>v.alta>0),maxAlta=Math.max(.0001,...m.niveles.map(v=>v.alta||0));
  const marca=k=>m.nivel===k?'class="puesta"':'';
  const mando=v=>{const actual=m.nivel===v.nivel,puede=v.abierto&&a.libres>=v.nivel-m.nivel;return `<td>${actual?'<span class="dx-vigor">En vigor</span>':`<button type="button" class="${puede&&v.nivel>m.nivel?'dx-ya':'dx-otro'}" data-do="apply-policy" data-id="${v.nivel}"${disabled(!puede)} aria-label="${esc('Aplicar '+v.nombre)}">${!v.abierto?'Nivel '+v.pide:!puede?'Faltan puntos':'Aplicar'}</button>`}</td>`};
  const primera=m.niveles.findIndex(v=>v.abierto&&a.libres>=v.nivel-m.nivel&&v.nivel>m.nivel);
  const otras=[...m.sinergias.map(k=>[k,1]),...m.choques.map(k=>[k,-1])].slice(0,3);
  return hoja(m.nombre,`<div class="dx dx-medida"><div class="dx-escena">${fotoMedida(g,m.id)}<div class="dx-texto"><p>${esc(m.explica)}</p></div></div>
    <section><div class="dx-cupo"><small>Puntos de dirección</small><p><b>${a.libres}</b> / ${a.cupo} libres</p>${grados(a.usados,a.cupo,'Puntos usados')}</div>
      <table style="--c:${m.niveles.length+1}" data-sel="${m.nivel}"><colgroup><col><col ${marca(0)}>${m.niveles.map(v=>`<col ${marca(v.nivel)}>`).join('')}</colgroup><thead><tr><td></td><th scope="col">Sin medida</th>${m.niveles.map(v=>`<th scope="col" title="${esc(v.detalle)}">${esc(v.nombre)}</th>`).join('')}</tr></thead>
        <tbody>${filas.map(fila).join('')}<tr class="dinero"><th scope="row">${signo('Al mes',26)}<span>Al mes</span></th>${celda('0 €',0,1)}${m.niveles.map(v=>celda(signed(v.netoMes),v.netoMes,maxMes)).join('')}</tr>${alta?`<tr><th scope="row">${signo('Al empezar',26)}<span>Al empezar</span></th>${celda('0 €',0,1)}${m.niveles.map(v=>celda(v.alta>0?'−'+money(v.alta):'0 €',-(v.alta||0),maxAlta)).join('')}</tr>`:''}</tbody>
        <tfoot><tr><td></td><td>${m.nivel?`<button type="button" class="dx-otro" data-do="apply-policy" data-id="0">Retirar</button>`:'<span class="dx-vigor">En vigor</span>'}</td>${m.niveles.map((v,i)=>i===primera?mando(v):mando(v).replace('dx-ya','dx-otro')).join('')}</tr></tfoot></table>
      ${otras.length?`<div class="dx-relacion">${otras.map(([k,s])=>`<button type="button" class="${s>0?'bien':'mal'}" data-do="measure" data-id="${esc(k.id)}" title="${esc(k.texto)}"><small>${s>0?'Combina con':k.incompatible?'Incompatible con':'Choca con'}</small><b>${esc(k.con)}</b></button>`).join('')}</div>`:''}</section></div>`,{overline:f.nombre});
}

/* ——— Pueblos: demanda sin atender, con el mapa al lado ——— */
const PRODUCTOS=[['Cercanías','#e14924'],['Regional','#b8730f'],['Larga distancia','#5b064b'],['Mercancías','#2f5f66']];
const carteles=t=>{const m=String(t).match(/^(.*?) sin (?:tren|cercanías)(?: de mercancías| directo)?(?: a[l]? (.*))?$/)||String(t).match(/^(.*?)[–-]([^:]+):/)||String(t).match(/^([^:]+):/);return m?[m[1],m[2]||'']:[t,'']};
function territory(g,p){
  const world=g.sim.insight().region,u=world.pais,c=g.atlas.style.layer,orden=PRODUCTOS.slice().sort((a,b)=>world.demanda[b[0]]-world.demanda[a[0]]),chosen=p.product||orden[0][0];
  const demanda=world.peticiones[chosen]||[],total=u.nucleos.crecen+u.nucleos.menguan||1;
  return hoja('Pueblos',`<div class="dx dx-pueblos">
    <div class="dx-segmentos" role="group" aria-label="Capa del mapa">${[['atlas','Relieve'],['people','Población'],['access','Acceso']].map(([id,t])=>`<button type="button" data-do="direction-map" data-id="${id}" aria-pressed="${c===id}">${t}</button>`).join('')}</div>
    <div class="dx-pais"><p><b>${pct(u.conTren)}</b><small>de la población con tren</small></p><p><b>${num(u.co2Evitado,1)} kt</b><small>de CO₂ evitado al año</small></p>
      <div title="Núcleos que crecen y que pierden vecinos"><span><i style="flex:${u.nucleos.crecen/total}"></i><i style="flex:${u.nucleos.menguan/total}"></i></span><small>${num(u.nucleos.crecen)} crecen</small><small>${num(u.nucleos.menguan)} menguan</small></div></div>
    <div class="dx-demanda" role="group" aria-label="Demanda sin atender"><h3>Demanda sin atender</h3>${PRODUCTOS.map(([w,col])=>`<button type="button" data-do="demand-by" data-id="${esc(w)}" aria-pressed="${chosen===w}" style="--c:${col}"><span>${signo(w,24)}${w}</span>${barra(world.demanda[w])}<b>${pct(world.demanda[w])}</b></button>`).join('')}</div>
    <div class="dx-peticiones"><h3>Piden tren</h3>${demanda.slice(0,4).map(r=>{const [de,a]=carteles(r.texto);return `<button type="button" data-do="request-line" data-id="${esc(r.id)}" title="${esc(r.texto)}"><b>${esc(de)}</b>${a?`${icon('arrow-right',16)}<b>${esc(initial(a))}</b>`:''}${r.enObra?'<small>En obra</small>':''}</button>`}).join('')||'<p class="dx-nada">Todo atendido.</p>'}</div></div>`);
}

/* ——— Cosas del mapa ——— */
function points(m){
  if(m.ruta?.length)return m.ruta.filter(valid);
  return [m.lugar,m.hasta].filter(valid);
}
function nearestStation(g,pt,max=15){
  // En una capital se propone la ciudad. El planificador elige después la
  // terminal con vía para el tren, no el apeadero más próximo al centro.
  const city=g.cat.cities.find(c=>c.primary&&distance(pt,coordinates(c))<3.5);
  if(city)return city;
  let best=null,penalty=max;
  for(const a of [...g.cat.stations,...Object.values(g.s.nodes)]){
    if(Math.abs(a.lat-pt[1])>.35)continue;
    const d=distance(pt,coordinates(a));
    const dist=d/(1+.075*Math.log1p(a.count||0));
    if(dist<penalty&&d<=max){best=a;penalty=dist}
  }
  return best;
}
function closestTowns(g,pts){
  return pts.map(p=>g.cat.towns.near(p,10)[0]?.row).map(r=>r?'in'+r[5]:'');
}
const freightMission=m=>m.mercancias||m.id.startsWith('mer-');
function terminalsFor(g,m){
  return points(m).map((p,i)=>{
    const place=!i&&m.id.startsWith('mer-')?g.cat.node('mg'+m.id.slice(4),g.s):null;
    return place||nearestTerminal(g.cat,g.s,p,25);
  });
}

function routeFocus(g,m){
  if(freightMission(m)){
    const stops=[...new Set(terminalsFor(g,m).filter(Boolean))],ids=stops.map(n=>n.id),pts=stops.map(coordinates);
    const focus={freight:true,ids,pins:pts.map((point,i)=>({point,label:i+1,node:stops[i],color:'#ffc36c',action:'place',id:ids[i]}))};
    const fit=()=>pts.length&&g.atlas.fit(pts,{maxScale:16,padding:55});
    const build=ids.length>1?btn('example-work','Estudiar vía','train-track',ids.join(','),'wide'):btn('cargo','Corredores','boxes','','wide');
    return {focus,fit,footer:`<div class="actions even">${btn('freight-line','Preparar porte','container',ids.join(','),'primary wide')}${build}</div>`};
  }
  const pts=points(m);
  const ids=[...new Set(pts.map(p=>nearestStation(g,p)?.id).filter(Boolean))];
  const towns=closestTowns(g,pts);
  const focus={ids,pins:pts.map((point,i)=>({point,label:pts.length>1?i+1:'●',color:'#f9ba52',id:towns[i]||ids[i],action:'place'}))};
  const fit=()=>pts.length&&g.atlas.fit(pts,{maxScale:pts.length===1?10:29,padding:55});
  const actions=[];
  if(ids.length>1)actions.push(btn('propose-route','Preparar línea','route',ids.join(','),'wide primary'));
  if(pts.length>1&&towns.every(Boolean)&&towns[0]!==towns[1])actions.push(btn('example-work','Estudiar vía','train-track',towns.join(','),'wide'));
  if(pts.length===1){
    const id=towns[0]||ids[0];
    if(id)actions.push(btn('place','Ver en el mapa','map-pin',id,'wide'));
    if(ids[0])actions.push(btn('new-line','Nueva línea','route',ids[0],'wide'));
  }
  return {focus,fit,footer:actions.length?`<div class="actions even">${actions.join('')}</div>`:''};
}

function illustration(m){
  const id=m.id.toLowerCase(),s=(id+' '+m.titulo).toLowerCase();
  const map=[[/nieve|norte|invierno/,'evento-nevada'],[/calor|verano/,'evento-calor'],[/catenaria/,'evento-cable'],
    [/tunel|túnel|pajares/,'evento-tuneles'],[/comunic|teléfono|app/,'tech-app'],[/pago|cuentas/,'evento-auditoria'],
    [/gandia|playa|mediterr/,'mega-mediterraneo'],[/teruel/,'mega-teruel'],[/taller|viejo/,'mega-taller'],
    [/abono|gratis|precio/,'tech-abono'],[/vía|ferroviari|350/,'tech-ertms'],[/extremadura|badajoz/,'territorio-extremadura'],
    [/autobús/,'autobus-tenfe'],[/empresa|contrato/,'tech-contrato']];
  return map.find(([r])=>r.test(s))?.[1]||'mega-estacion';
}
function mission(g,id){return notices(g.sim.purpose.estado()).find(r=>r.id===id)}

const nodo=n=>`<button type="button" data-do="place" data-id="${esc(n.id)}"><small>${n.cargo?'Terminal':'Estación'}</small><b>${esc(n.name)}</b></button>`;
function proposal(g,p){
  const data=g.sim.insight().region,par=Object.entries(data.peticiones).find(([,arr])=>arr.some(a=>a.id===p.id)),m=par?.[1].find(a=>a.id===p.id);
  if(!m)return hoja('Petición atendida',`<div class="dx dx-peticion"><div class="dx-escena">${foto(g,'hito')}</div><div class="dx-cuerpo"><p>Ya no hace falta.</p></div><div class="dx-acciones">${btn('territory','Ver pueblos','','','primary')}</div></div>`);
  const geom=routeFocus(g,m),from=nearestStation(g,m.lugar),to=valid(m.hasta)?nearestStation(g,m.hasta):null,freight=freightMission(m),nodes=(freight?terminalsFor(g,m):[from,to]).filter(Boolean),[de,a]=carteles(m.texto);
  return hoja(par[0],`<div class="dx dx-peticion"><div class="dx-escena">${foto(g,freight?'train-photos/253':illustration({id:m.id,titulo:m.texto}))}</div>
    <div class="dx-cuerpo"><h3>${esc(de)}${a?`<i></i>${esc(initial(a))}`:''}</h3><p>${esc(m.accion)}</p>${m.enObra?'<p class="dx-obra">Obra en curso</p>':''}<div class="dx-nodos">${nodes.slice(0,2).map(nodo).join('')}</div></div><div class="dx-acciones">${geom.footer}</div></div>`,{focus:geom.focus,fit:geom.fit});
}

/* ——— Un encargo o una decisión ——— */
// Dónde se resuelve un encargo aceptado, según lo que mide su objetivo.
function resuelve(m,geom){
  const u=(m.objetivo?.unidad||'')+' '+(m.objetivo?.texto||''),ids=geom.focus?.ids||[];
  if(freightMission(m))return ['cargo',''];
  for(const [re,a] of [[/puntual/,'schedules'],[/ocupaci/,'lines'],[/satisfacci/,'stations'],[/estaci[oó]n.*nivel|de nivel/,'stations'],[/obra|v[ií]a nueva|t[uú]nel/,'build'],[/de estado|tren(?:es)? nuevo/,'fleet'],[/benefici|verde|saldo|gast/,'finances'],[/poblaci/,'territory']])if(re.test(u))return [a,''];
  return ids.length>1?['propose-route',ids.join(',')]:['new-line',ids[0]||''];
}
function assignment(g,p){
  const m=mission(g,p.id);
  if(!m)return hoja('Asunto cerrado',`<div class="dx dx-encargo"><div class="dx-escena">${foto(g,'etapa-s3')}</div><div class="dx-cuerpo"><p>Este asunto ya está resuelto.</p></div><div class="dx-acciones">${btn('commissions','Ver encargos','','','primary')}</div></div>`);
  const active=m.fase==='curso',geom=routeFocus(g,m),quien=m.pide?.quien||'Consejo de dirección';
  const opcion=o=>`<button type="button" data-do="answer" data-id="${esc(o.id)}" title="${esc(o.detalle)}"><b>${esc(o.texto)}</b>${o.objetivo?`<small>${esc(o.objetivo)}</small>`:''}<span>${o.coste?`<span class="dx-efecto mal" title="Coste">${signo('Coste',20)}<b>−${o.coste} M€</b> <span>Coste</span></span>`:''}${efectos(consecuencias(o.objetivo?o.premio:o.detalle))}</span></button>`;
  return hoja(active?'Encargo en curso':m.pide?'Encargo':'Decisión',`<div class="dx dx-encargo"><div class="dx-escena">${foto(g,freightMission(m)?'train-photos/333':illustration(m))}<p class="dx-plazo"><small>${active?'Entrega':'Respuesta'}</small><b>${esc(m.hasta?date(m.hasta,'short'):'Fin de mes')}</b></p></div>
    <div class="dx-cuerpo"><h3>${esc(m.titulo)}</h3><small>${esc(quien)}${m.donde?', '+esc(m.donde):''}</small><p>${esc(m.texto)}</p>
    ${active?`<div class="dx-objetivo"><b>${esc(m.objetivo?.texto||'')}</b>${barra(m.objetivo?.progreso,'',pct(lim(m.objetivo?.progreso)))}<span>${efectos(consecuencias(m.premio||''))}</span></div>`:`<div class="dx-opciones">${m.opciones.map(opcion).join('')}</div>`}</div>
    ${active?`<div class="dx-acciones">${hacer(g,...resuelve(m,geom),true)}<button type="button" class="dx-otro" data-do="answer" data-id="renunciar">Renunciar</button></div>`:''}</div>`,{focus:geom.focus,fit:geom.fit});
}

/* ——— Encargos: lista, el elegido por dentro y el mapa ——— */
function commissions(g,p){
  const d=g.sim.insight().estado(),list=notices(d),por=g.mobile?4:5,hojas=Math.max(1,Math.ceil(list.length/por)),h=Math.min(p.hoja||0,hojas-1),vistas=list.slice(h*por,h*por+por);
  const dias=m=>m.hasta?Math.max(0,Math.round((Date.parse(m.hasta)-Date.parse(g.s.date))/864e5)):30;
  const fila=(m,i)=>{const q=dias(m),activa=m.fase==='curso',ef=consecuencias(m.premio||m.opciones?.[0]?.premio||m.opciones?.[0]?.detalle||'').slice(0,2);
    return `<li><button type="button" data-do="assignment" data-id="${esc(m.id)}"><i class="dx-num">${h*por+i+1}</i><b>${esc(m.titulo)}</b><small>${esc([m.donde,m.pide?.quien||'Consejo'].filter(Boolean)[0])}</small><span>${activa?barra(m.objetivo?.progreso,'',pct(lim(m.objetivo?.progreso))):efectos(ef)}</span><em class="${q<31?'mal':''}"><b>${q}</b> días</em></button></li>`};
  const pts=vistas.map((m,i)=>({en:points(m)[0],n:h*por+i+1,id:m.id,nombre:m.donde})).filter(q=>valid(q.en)),uno=vistas.length<4&&!g.mobile&&vistas[0];
  return hoja('Encargos',`<div class="dx dx-encargos"><section style="--n:${Math.max(1,vistas.length)}"><ol class="${uno?'corta':''}">${vistas.map(fila).join('')||'<li><p class="dx-nada">Nada pendiente. Los encargos llegan con el tiempo.</p></li>'}</ol>
      ${uno?`<div class="dx-carta"><div class="dx-escena">${foto(g,freightMission(uno)?'train-photos/333':illustration(uno))}</div><div><small>${esc(uno.pide?.quien||'Consejo de dirección')}</small><p>${esc(uno.texto)}</p>${ya('assignment',uno.fase==='curso'?'Ver el encargo':'Responder',uno.id)}</div></div>`:!vistas.length?`<div class="dx-escena">${foto(g,'etapa-s3')}</div>`:''}
      <footer><p><b>${d.cuenta.cumplidos}</b><small>cumplidos</small></p><p><b>${d.cuenta.vencidos+d.cuenta.caducados}</b><small>vencidos</small></p>${d.historial.length?`<ol>${d.historial.slice(0,2).map(x=>`<li><b>${esc(x.titulo)}</b><small>${esc(initial(x.resultado))}</small></li>`).join('')}</ol>`:''}${pasa(h,hojas)}</footer></section>
    <div class="dx-mapa">${plano(pts.length?pts:[{en:[-3.69,40.41],cls:'oculto'}],{min:g.mobile?700:1400,prop:1.12})}</div></div>`);
}

/* ——— El Andén ——— */
const FOTO_TEMA=[[/retraso|perdon/,'viajeros-tirados'],[/puntual/,'etapa-s1'],[/lleno|demanda/,'evento-calor'],[/vacio|nada/,'etapa-s4'],[/estacion|inaugur/,'mega-estacion'],[/obra/,'mega-teruel'],[/primerTren|servicioNuevo|masTrenes|renace/,'hito'],[/sinTren|apaga|pideTren|menosTrenes/,'territorio-soria'],[/crece/,'etapa-s2'],[/tarifa|precio|abono/,'tech-dinamico'],[/trenNuevo|imagen/,'fin-victoria'],[/trenViejo/,'tech-segunda'],
  [/calor|verano|hogueras/,'mega-mediterraneo'],[/nieve|reyes|navidad/,'evento-nevada'],[/otonyo|puente/,'territorio-cantabria'],[/noche/,'evento-nevada'],[/mercancias/i,'tech-bimodo'],[/competencia/,'evento-lowgo'],[/caja/,'tech-contabilidad'],[/fallas|feria|carnaval|pilar|semanasanta|sanfermin/,'tech-inauguraciones'],[/cole|examenes/,'etapa-s2']];
const TONO=['#5b064b','#2f5f66','#b8730f','#1b7a4b','#8c2b5a','#35062c'],iniciales=t=>String(t).split(/\s+/).filter(w=>/^[A-ZÁÉÍÓÚÑ]/.test(w)).slice(0,2).map(w=>w[0]).join('')||String(t)[0].toUpperCase();
const ANIMO=['Enfado','Queja','Neutral','Contento','Entusiasmo'];
function platform(g,p){
  const posts=g.sim.insight().dia({fecha:g.s.date},g.s.minute/60).mensajes.slice().sort((a,b)=>(b.fecha+b.hora).localeCompare(a.fecha+a.hora)),por=g.mobile?1:5,hojas=Math.max(1,Math.ceil(posts.length/por)),h=Math.min(p.hoja||0,hojas-1),grupo=posts.slice(h*por,h*por+por),m=grupo.find(x=>x.id===p.post)||grupo[0];
  const quien=x=>`<i class="dx-quien" style="--c:${TONO[[...x.autor].reduce((n,c)=>n+c.charCodeAt(0),0)%TONO.length]}">${esc(iniciales(x.autor))}</i>`,nivel=x=>Math.max(0,Math.min(4,(x.animo||0)+2)),cuenta=ANIMO.map((_,i)=>posts.filter(x=>nivel(x)===i).length),tot=posts.length||1;
  const img=m&&FOTO_TEMA.find(([r])=>r.test(m.tema||''))?.[1];
  return hoja('El Andén',`<div class="dx dx-anden"><section class="dx-hilo"><ol style="--n:${Math.max(1,grupo.length)}">${grupo.map(x=>`<li><button type="button" data-do="post-see" data-id="${esc(x.id)}" aria-pressed="${x===m}">${quien(x)}<b>${esc(x.autor)}</b><small>${date(x.fecha,'short')}</small><span>${esc(x.texto)}</span><u class="a${nivel(x)}" title="${ANIMO[nivel(x)]}"></u></button></li>`).join('')||'<li><p class="dx-nada">Sin mensajes.</p></li>'}</ol>
      <footer><div class="dx-animo" role="img" aria-label="${esc(ANIMO.map((t,i)=>t+' '+cuenta[i]).join(', '))}">${cuenta.map((n,i)=>n?`<i class="a${i}" style="flex:${n/tot}" title="${ANIMO[i]}: ${n}"></i>`:'').join('')}</div>${pasa(h,hojas)}</footer></section>
    ${m?`<article><div class="dx-escena">${foto(g,img||'etapa-s1')}</div><div class="dx-post">${quien(m)}<b>${esc(m.autor)}</b><small>${esc(m.cuenta||'')}${m.cuenta?', ':''}${date(m.fecha,'medium')}</small><p>${esc(m.texto)}</p></div>
      <div class="dx-acciones">${valid(m.lugar)?`<button type="button" class="dx-otro" data-do="post-place" data-id="${esc(m.id)}">Ver en el mapa</button>`:''}${m.servicio&&g.sim.service(m.servicio)?`<button type="button" class="dx-ya" data-do="line" data-id="${esc(m.servicio)}">Abrir ${esc(m.servicio)}</button>`:''}</div></article>`:`<div class="dx-escena">${foto(g,'etapa-s1')}</div>`}</div>`);
}

/* ——— Anuario ——— */
const CIFRAS={viajeros:'Viajeros',puntualidad:'Puntualidad',resultado:'Resultado',conTren:'Población con tren',satisfaccion:'Satisfacción',co2:'CO₂ evitado',pueblos:'Pueblos atendidos',km:'Obra terminada'};
// Doce meses: viajeros arriba y resultado abajo, cada uno en su escala.
function meses(s){
  const r=s.reports.slice(0,11).reverse().map(q=>({m:q.month,v:q.riders||0,b:q.profit||0}));r.push({m:s.date.slice(0,7),v:s.month.riders||0,b:s.month.income-s.month.expenses,ahora:true});
  const [y,m]=r[0].m.split('-').map(Number);for(let i=r.length;i<12;i++){const q=new Date(Date.UTC(y,m-1+i,1));r.push({m:q.toISOString().slice(0,7),vacio:true,v:0,b:0})}
  const V=Math.max(1,...r.map(q=>q.v)),B=Math.max(1,...r.map(q=>Math.abs(q.b)));
  return `<div class="dx-meses" role="img" aria-label="Viajeros y resultado por mes"><p><b>Viajeros al mes</b><small>máximo ${esc(short(V))}</small></p><p><b>Resultado</b><small>máximo ${esc(money(B))}</small></p>${r.map((q,i)=>`<div style="grid-column:${i+1}" class="${q.vacio?'vacio':q.ahora?'ahora':''}" title="${esc(date(q.m+'-01','month')+(q.vacio?'':': '+short(q.v)+' viajeros, '+signed(q.b)))}"><span><i style="--n:${(q.v/V).toFixed(3)}"></i></span><small>${esc(date(q.m+'-01','month').slice(0,3))}</small><span class="${q.b<0?'mal':'bien'}"><i style="--n:${(Math.abs(q.b)/B).toFixed(3)}"></i></span></div>`).join('')}</div>`;
}
function annual(g,p){
  const q=g.sim.insight(),d=q.estado(),a=d.informe,l=q.balance(),t=l.puntuacion,dorso=p.cara==='dorso',s=g.s,anio=a?a.anio:+s.date.slice(0,4);
  const cifras=a?['viajeros','puntualidad','resultado','conTren','satisfaccion'].map(k=>a.cifras.find(c=>c.id===k)).filter(Boolean).map(c=>[CIFRAS[c.id],c.texto.replace(/ \/ 100$/,''),c.sentido,c.cambio]):
    [['Viajeros',short(s.all.riders)],['Puntualidad',pct((s.punctuality||0)/100)],['Resultado del mes',signed(s.month.income-s.month.expenses)],['Población con tren',pct(d.pais.conTren)],['Líneas',num(s.services.length)]];
  const nota=a?a.valoracion.nota:t.total/100,cambia=`<div class="dx-segmentos" role="group" aria-label="Contenido">${[['cara',a?'Informe':'Este año'],['dorso','Puntuación']].map(([id,n])=>`<button type="button" data-do="annual-side" data-id="${id}" aria-pressed="${dorso===(id==='dorso')}">${n}</button>`).join('')}</div>`;
  const fotos=a?[a.pueblo,a.linea,a.patinazo?.gravedad?a.patinazo:null].filter(Boolean):[];
  return hoja('Anuario',`<div class="dx dx-anuario"><div class="dx-escena">${foto(g,a&&a.valoracion.nota>=7?'mega-mediterraneo':'etapa-s5')}<div class="dx-portada"><small>${a?'Informe anual':'Año en curso'}</small><b>${anio}</b></div></div>
    <section><div class="dx-alto">${cambia}<p title="${esc(a?a.valoracion.texto.join(' '):t.rango)}">${a?`<b>${num(nota,1)}</b> <small>/ 10 ${esc(a.valoracion.calificacion)}</small>`:`<b>${num(t.total)}</b> <small>/ ${num(t.maximo)} puntos</small>`}</p></div>
    ${dorso?`<div class="dx-partes">${t.partes.map(v=>`<div title="${esc(v.formula)}"><b>${esc(v.nombre)}</b>${barra(v.puntos/v.maximo)}<em>${num(v.puntos)}<small> / ${num(v.maximo)}</small></em></div>`).join('')}<p><b>${esc(t.rango)}</b></p></div>`:
      `<div class="dx-cifras">${cifras.map(([n,v,z,c],i)=>`<p>${signo(n,28)}<b>${esc(v)}</b><small>${esc(n)}${z?`<i class="${z>0?'sube':'baja'}">${icon(z>0?'arrow-up':'arrow-down',14)}</i>`:''}</small></p>`).join('')}</div>${meses(s)}${fotos.length?`<div class="dx-hechos">${fotos.map(c=>`<p title="${esc(c.texto)}"><small>${esc(c===a.pueblo?'Pueblo del año':c===a.linea?'Línea del año':'Lo peor')}</small><b>${esc((c.nombre||c.titulo).replace(/^Madrid-/,'Madrid '))}</b></p>`).join('')}</div>`:''}`}</section></div>`,{overline:a?.titular||''});
}

/* ——— Ficha de un pueblo ——— */
function town(g,page){
  const c=g.sim.insight().pueblo(page.id,true);
  if(!c)return hoja('Sin datos',`<div class="dx dx-pueblo"><p class="dx-nada">No hay población registrada aquí.</p></div>`);
  const delta=c.poblacion-c.base,id='in'+c.codigo,station=nearestStation(g,[c.lon,c.lat],20);
  const destinos=c.destinos.slice(0,3).map(t=>{
    const otra=nearestStation(g,t.lugar,20),ruta=station&&otra&&station.id!==otra.id,dest=closestTowns(g,[t.lugar])[0],accion=ruta?'propose-route':dest&&dest!==id?'example-work':'place';
    const donde=ruta?[station.id,otra.id].join(','):accion==='example-work'?[id,dest].join(','):id,max=Math.max(t.tren||0,t.coche)||1;
    return `<button type="button" data-do="${accion}" data-id="${esc(donde)}"><b>${esc(t.destino)}</b><span class="tren ${t.tren===null?'nada':t.tren<=t.coche?'gana':''}"><small>${obj('tren-av',22,'','Tren')}</small>${barra(t.tren===null?0:t.tren/max)}<em>${t.tren===null?'No hay':esc(travelTime(t.tren))}</em></span><span><small>Coche</small>${barra(t.coche/max)}<em>${esc(travelTime(t.coche))}</em></span></button>`}).join('');
  return hoja(c.nombre,`<div class="dx dx-pueblo"><div class="dx-vecinos"><p><b>${num(c.poblacion)}</b><small>habitantes</small></p><p class="${c.anual<0?'mal':'bien'}"><b>${c.anual<0?'−':'+'}${esc(num(Math.abs(c.anual),1))} %</b><small>al año, ${esc(signed(delta,num))} desde el inicio</small></p></div>
    <div class="dx-acceso"><p><b>Acceso al tren</b><em>${c.acceso}</em></p>${barra(c.acceso/100,c.acceso>=50?'bien':'',c.acceso+' de 100')}<small>${esc(initial(c.estado))}</small></div>
    ${station?`<button type="button" class="dx-estacion" data-do="place" data-id="${esc(station.id)}"><small>Estación más cercana</small><b>${esc(station.name)}</b><em>${num(distance([c.lon,c.lat],coordinates(station)),1)} km</em></button>`:''}
    <div class="dx-destinos">${destinos}</div><div class="dx-acciones">${station?`<button type="button" class="dx-otro" data-do="new-line" data-id="${esc(station.id)}">Nueva línea</button>`:''}${ya('build-from','Construir vía',id)}</div></div>`,
    {focus:{ids:[id]},fit:()=>g.atlas.fit([[c.lon,c.lat]],{maxScale:14})});
}
function answer(g,id){
  const topic=g.page.id;
  const submit=()=>{
    g.sim.decision(topic,id);
    g.changed(false);
    if(mission(g,topic))g.render(false,true);
    else if(g.history.at(-1)?.kind==='commissions')g.back();
    else g.open('commissions','',{replace:true});
  };
  if(id==='renunciar')g.ask('Renunciar al encargo','El compromiso se cerrará como fallido. Se aplicarán las consecuencias que aceptaste al firmarlo.','Renunciar',submit,true);
  else submit();
}

const filter=(g,id)=>{g.page.filter=id;g.page.hoja=0;g.render(false)};
export const panels={goals,campaign,direction,commissions,assignment,policies:measures,measure,territory,'request-line':proposal,platform,annual,achievements,town};
export const actions={
  'direction-tab':(g,id)=>g.open(id,'',{replace:true}),
  'award-see':(g,id)=>{g.page.sel=id;g.render(false)},
  'dx-page':(g,id)=>{g.page.hoja=+id;g.render(false)},
  'post-see':(g,id)=>{g.page.post=id;g.render(false)},
  'annual-side':(g,id)=>{g.page.cara=id;g.render(false)},
  'propose-route':(g,id)=>newLine(g,id.split(',')),
  answer,'filter-policies':filter,'award-select':filter,
  'apply-policy':(g,id)=>{
    const antes=g.page.nivel;
    g.page.antes=antes;g.sim.policy(g.page.id,+id);g.changed();
  },
  'demand-by':(g,id)=>{g.page.product=id;g.render()},
  'direction-map':(g,id)=>{g.setMap({layer:id});g.render()},
  'post-place':(g,id)=>{
    const m=g.sim.purpose.datos.muro.find(a=>a.id===id);
    if(!valid(m?.lugar))return;
    const code=closestTowns(g,[m.lugar])[0]||nearestStation(g,m.lugar)?.id;
    if(code)g.open('place',code);
    else{g.closePage();g.atlas.fit([m.lugar],{maxScale:16})}
  }
};
export function tick(g,newDay,plans){
  const p=g.page;
  if(!p||!Object.hasOwn(panels,p.kind))return;
  const now=g.s.date+'-'+Math.floor(g.s.minute/60);
  if(plans||newDay||p.kind==='platform'&&p.last!==now){p.last=now;g.render()}
}
