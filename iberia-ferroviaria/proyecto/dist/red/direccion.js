// Retos, carrera, medidas, territorio, encargos, red social y anuario.
// Escena grande (foto o mapa) y datos en retícula; una sola acción principal por pantalla.
import {nearestTerminal} from './logistica.js';
import {NIVELES} from '../complementos/proposito/carrera.js';
import {meta,rachaVerde} from './metas.js';
import {coaching} from './partida.js';
import {newLine} from './lineas.js';
import {distance,coordinates,project} from './geo.js';
import {cabeceras,obj,diorama,objeto3d} from './piezas.js';
import {mapita} from './ventanas.js';
import {atajos,consejo,entry} from './consejo.js';
import {planGeometry} from './red.js';
import {esc,btn,icon,disabled,date,money,initial,num,short,pct,signed,travelTime} from './ui.js';

const fecha=d=>d?date(d.length===7?d+'-01':d,d.length===7?'month':'medium'):'';
const valid=p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
const lim=n=>Math.max(0,Math.min(1,Number.isFinite(+n)?+n:0));
// En el teléfono las pestañas corren de lado: la elegida queda siempre a la vista.
export function centra(){for(const e of document.querySelectorAll('#sheet :is(.dx-secciones,.dx-sub) [aria-pressed=true]')){const n=e.closest('.dx-secciones,.dx-tira');if(n&&n.scrollWidth>n.clientWidth)n.scrollLeft=e.offsetLeft-n.offsetLeft-(n.clientWidth-e.offsetWidth)/2}}
const hoja=(title,content,opciones={})=>({title,cover:true,content,after:centra,...opciones});
const notices=d=>[d.dilema,...d.encargos].filter(Boolean);
// Cinco secciones fijas. Las pantallas hermanas van en una segunda fila, dentro del contenido.
const SECCION=[['goals','Retos','trofeo'],['policies','Medidas','contrato'],['commissions','Encargos','buzon'],['boardroom','Consejo','personas'],['annual','Anuario','calendario']];
const GRUPO={campaign:'goals',guide:'goals',direction:'goals',achievements:'goals',measure:'policies',assignment:'commissions',territory:'commissions'};
const HERMANAS={goals:[['goals','Retos'],['direction','Carrera'],['achievements','Logros']],commissions:[['commissions','Encargos'],['territory','Pueblos']]};
// La cabecera: volver, las cinco secciones y cerrar. El título lo dice la pestaña; para el lector de pantalla, el h2.
const cabeceraSeccion=(clase,titulo,{antes='',botones='',id='',g}={})=>{
  const n=g?.sim?notices(g.sim.purpose.estado()).length:0,actual=GRUPO[clase]||clase;
  return `<header class="marquesina dx-alta"><span class="dx-vuelve">${antes}</span><h2${id?` id="${id}"`:''}>${esc(titulo)}</h2><nav class="group-tabs dx-secciones" aria-label="Dirección">${SECCION.map(([k,t,i])=>`<button type="button" data-do="direction-tab" data-id="${k}" aria-pressed="${k===actual}">${obj(i,22)}${t}${k==='commissions'&&n?`<b>${n}</b>`:''}</button>`).join('')}</nav><div class="marquesina-botones">${botones}</div></header>`;
};
/** Segunda fila: pestañas sobrias a la izquierda y, si hace falta, un dato a la derecha. */
export const tira=(botones,nombre,dato='')=>`<div class="dx-sub"><div class="dx-tira" role="group" aria-label="${nombre}">${botones}</div>${dato?`<div class="dx-dato">${dato}</div>`:''}</div>`;
const hermanas=(grupo,actual)=>tira(HERMANAS[grupo].map(([k,t])=>`<button type="button" data-do="direction-tab" data-id="${k}" aria-pressed="${k===actual}">${t}</button>`).join(''),grupo==='goals'?'Retos':'Encargos');
for(const k of ['goals','campaign','direction','achievements','policies','measure','platform','annual','commissions','boardroom','guide'])cabeceras.set(k,cabeceraSeccion);

const ya=(accion,texto,id='',no=false)=>`<button type="button" class="dx-ya" data-do="${accion}" data-id="${esc(id)}"${disabled(no)}>${esc(texto)}</button>`;
const otro=(accion,texto,id='')=>`<button type="button" class="dx-otro" data-do="${accion}" data-id="${esc(id)}">${esc(texto)}</button>`;
const barra=(n,cls='',nombre='')=>`<i class="dx-barra ${cls}" style="--n:${lim(n).toFixed(4)}"${nombre?` role="img" aria-label="${esc(nombre)}" title="${esc(nombre)}"`:''}></i>`;
const pasa=(h,n)=>n<2?'':`<nav class="dx-pasa"><button type="button" data-do="dx-page" data-id="${(h+n-1)%n}" aria-label="Página anterior">${icon('chevron-left',22)}</button><span>${h+1} / ${n}</span><button type="button" data-do="dx-page" data-id="${(h+1)%n}" aria-label="Página siguiente">${icon('chevron-right',22)}</button></nav>`;
const foto=(g,id,alt='')=>g.photos.image(id.includes('/')?id:'rescate/'+id,g.s.date,alt,'',true);
// Mapa en relieve con puntos numerados.
function plano(puntos,{prop=1.2,min=190,via=null}={}){
  const pts=puntos.filter(p=>valid(p.en));if(!pts.length)return '';
  const svg=mapita(via?.length?via:pts.map(p=>[p.en]),{prop,min,color:'#e14924'}),[,x0,w]=svg.match(/viewBox="(\S+) \S+ (\S+)/).map(Number),k=w/100;
  return svg.replace('</svg>',()=>pts.map(p=>{const [x,y]=project(p.en),izq=p.izq||(x-x0)/w>.66;return `<g class="dx-punto ${p.cls||''}" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${k.toFixed(4)})"${p.id?` data-do="${p.hace||'assignment'}" data-id="${esc(p.id)}"`:''}><circle r="${p.n?2.5:1.5}"/>${p.n?`<text y="1.050" text-anchor="middle">${p.n}</text>`:''}${p.nombre?`<text class="nombre" x="${izq?-3.6:3.6}" y="1" text-anchor="${izq?'end':'start'}">${esc(p.nombre)}</text>`:''}</g>`}).join('')+'</svg>');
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
const SIGNO={Caja:'moneda',Viajeros:'viajeros','Los pueblos':'pueblo','Cercanías':'tren-cercanias',Regional:'metro','Regional y Avant':'metro','Larga distancia':'tren-av','Mercancías':'tren-carga','Satisfacción':'estrella',Puntualidad:'puntualidad','Ritmo de obra':'excavadora',Coste:'gasto','Al mes':'moneda','Al empezar':'gasto',
  Resultado:'grafica','Resultado del mes':'grafica','Población con tren':'pueblo','Líneas':'via'};
const signo=(k,n=22)=>SIGNO[k]?obj(SIGNO[k],n):'';
// Flechas de uno a tres grados: hacia dónde va y cuánto. El color dice si conviene.
const CORTES={Satisfacción:[.5,1.5],Puntualidad:[.3,1],'Ritmo de obra':[5,15],'Al mes':[.05,.3],'Al empezar':[1,10],Caja:[5,15]};
const grado=(que,n)=>{const [a,b]=CORTES[que]||[.6,2.5],v=Math.abs(n);return v===0?0:v<a?1:v<b?2:3};
export const flechas=(que,n)=>{const k=grado(que,n);return k?`<span class="dx-fl ${n<0?'baja':'sube'}" role="img" aria-label="${n<0?'baja':'sube'} ${['','un poco','bastante','mucho'][k]}">${'<i></i>'.repeat(k)}</span>`:''};
export const mejoras=(lista,max=4)=>lista.slice(0,max).map(e=>`<span class="dx-mejora" title="${esc(e.que+' '+e.v)}">${signo(e.que,22)}${flechas(e.que,e.n)}<span class="solo-voz">${esc(e.que)}</span></span>`).join('');
export const delNivel=v=>consecuencias(v.lineas.map(l=>l.texto).join('; ')).filter(e=>e.que!=='Caja');
export const puntos=(n,texto=true)=>`<span class="dx-puntos" title="${n} ${n===1?'punto':'puntos'} de dirección">${'<i></i>'.repeat(n)}${texto?`<b>${n} ${n===1?'punto':'puntos'}</b>`:''}</span>`;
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
const hacer=(g,accion,id='',principal=false)=>{const k=accion+'|'+(id||''),sigue=g.senda?.clave===k;return `<button type="button" class="${principal?'dx-ya':'dx-otro'} dx-hacer" data-do="hacer" data-id="${esc(k)}">${sigue?'Seguir':'Hacer'}</button>`};
// Los cinco de la guía y los de la campaña, sin repetir el que pide lo mismo.
export function objetivos(g){
  const s=g.s,m=meta(g.sim),tareas=m.tareas.slice(),lista=coaching.map(c=>{
    const [dibujo,nombre,cuenta]=PRACTICA[c.id],[n,de]=cuenta(s),k=tareas.findIndex(q=>q.accion===c.action&&q.de===de),doble=k>=0;if(doble)tareas.splice(k,1);
    return {clave:c.id,dibujo,nombre,largo:c.title,n,de,hecha:!!s.goals[c.id],accion:c.action,id:'',premio:c.award,campana:doble};
  });
  for(const q of tareas){const k=lista.findLastIndex(x=>x.accion===q.accion);lista.splice(k<0?lista.length:k+1,0,{clave:'',dibujo:q.dibujo==='viajeros'?'viajeros':SITIO[q.accion]||'bandera',nombre:q.corto||q.nombre,largo:q.nombre,n:q.n||0,de:q.de||1,hecha:q.hecha,accion:q.accion,id:q.id,premio:0,campana:true})}
  return {lista,m};
}
const IDEA={line:'Une dos ciudades que hoy no tengan tren directo.',ridership:'Pon el reloj a 30× y deja correr los trenes.',station:'Empieza por la estación con más viajeros.',route:'Un tramo corto cuesta menos y se abre antes.',profit:'Refuerza los trenes llenos y recorta los que pierden.',
  'new-line':'Mira qué ciudades piden tren y únelas.','propose-route':'El recorrido ya está propuesto: elige tren y horas.',lines:'Añade salidas donde los trenes van llenos.',project:'Adelanta la apertura o avanza hasta ella.',calendar:'Avanza el calendario hasta la fecha.'};
export function retos(g,elegido=''){
  const {lista,m}=objetivos(g),ahora=lista.find(q=>elegido&&q.clave===elegido)||lista.find(q=>!q.hecha),resto=lista.filter(q=>q!==ahora).sort((a,b)=>a.hecha-b.hecha),hechas=m.tareas.filter(q=>q.hecha).length,hay=m.tareas.length;
  const campana=hay?resto.filter(q=>q.campana):resto,generales=hay?resto.filter(q=>!q.campana):[];
  const premio=q=>q.premio?`<b>${q.premio} M€</b><small>${q.hecha?'cobrado':'premio'}</small>`:`<b>${m.premio} M€</b><small>con ${hay===1?'este':'los '+hay}</small>`;
  const cuenta=q=>short(q.n)+' / '+short(q.de),avance=q=>barra(q.n/q.de,q.hecha?'bien':'',num(q.n)+' de '+num(q.de));
  // Toda la fila se pulsa; «Hacer» y la flecha dicen que se puede.
  const fila=q=>{
    const clave=q.accion+'|'+(q.id||''),sigue=g.senda?.clave===clave&&!(ahora&&ahora.accion===q.accion&&ahora.id===q.id)&&lista.find(x=>!x.hecha&&x.accion===q.accion&&x.id===q.id)===q;
    const dentro=`${obj(q.hecha?'check':q.dibujo,30)}<span class="dx-que"><b>${esc(q.nombre)}</b>${avance(q)}</span><em>${cuenta(q)}</em><span class="dx-premia">${premio(q)}</span>`;
    return q.hecha?`<li class="hecha" title="${esc(q.largo)}"><div>${dentro}<span class="dx-ir">Hecho</span></div></li>`:`<li title="${esc(q.largo)}"><button type="button" data-do="hacer" data-id="${esc(clave)}">${dentro}<span class="dx-ir">${sigue?'Seguir':'Hacer'}${icon('arrow-right',18)}</span></button></li>`};
  const grande=ahora?`<section class="dx-ahora ${ahora.hecha?'hecha':''}" title="${esc(ahora.largo)}">${obj(ahora.hecha?'check':ahora.dibujo,64)}<div><h3>${esc(ahora.nombre)}</h3>${avance(ahora)}<p><em>${cuenta(ahora)}</em><span class="dx-premia">${premio(ahora)}</span></p></div>${ahora.hecha?'<span class="dx-hecho">Hecho</span>':hacer(g,ahora.accion,ahora.id,true)}</section>`:`<section class="dx-ahora hecha">${obj('trofeo',64)}<div><h3>Todo hecho</h3></div>${ya('annual','Ver balance')}</section>`;
  return hoja('Retos',`${hermanas('goals','goals')}<div class="dx dx-retos"><section class="dx-tarea">${grande}${ahora?.clave&&!ahora.hecha?atajos(g,ahora.clave):''}
      ${hay?`<header class="dx-campana"><b>${esc(m.nombre)}</b>${barra(hechas/hay,'',hechas+' de '+hay)}<em>${hechas} / ${hay}</em><span class="dx-premia"><b>${m.premio} M€</b></span>${m.final?otro('annual','Ver balance'):''}</header>`:''}<ol class="dx-objetivos">${campana.map(fila).join('')}</ol></section>
    <aside><div class="dx-maqueta"><img src="${diorama('lineas')}" alt="" decoding="async"></div>${generales.length?`<h4>Generales</h4><ol class="dx-objetivos dx-generales">${generales.map(fila).join('')}</ol>`:''}</aside></div>`,
    {overline:m.nombre,footer:consejo(g,ahora?.clave||'profit',IDEA[ahora?.clave]||IDEA[ahora?.accion]||IDEA.profit)});
}
const goals=g=>retos(g),campaign=goals;

/* ——— Carrera: catorce paradas ——— */
const DESTINO={trenes:'lines',lineas:'new-line',propios:'lines',propiosMes:'lines',pueblos:'territory',obras:'build',km:'build',estaciones:'stations',mercancias:'cargo',internacional:'new-line',crece:'lines',encargos:'commissions',co2:'territory',conTren:'territory',tiempo:'build',edad:'fleet',satisfaccion:'stations',puntual:'schedules',puntualMedia:'schedules',verdes:'finances'};
const AMBITO={obra:'Obra',estacion:'Estaciones',servicio:'Servicios',material:'Trenes',mercancias:'Mercancías',politica:'Medidas',honor:'Honores'};
function direction(g){
  const c=g.sim.insight().estado().carrera,k=c.siguiente,visto=new Map(c.historia.map(v=>[v.n,v]));
  const todos=!!g.page?.todos,UNLOCK={obra:'via',estacion:'estacion',servicio:'billete',material:'tren-av',mercancias:'tren-carga',politica:'contrato',honor:'medalla'};
  const camino=todos?`<ol class="dx-paradas">${NIVELES.map((q,i)=>{const n=i+1,v=visto.get(n);return `<li title="${v?.fecha?esc(fecha(v.fecha.slice(0,7))):''}" class="${n<=c.nivel?'hecha':n===c.nivel+1?'ahora':''}"><i></i><span>${n}</span><b>${esc(q.nombre)}</b></li>`}).join('')}</ol>`:
    `<ol class="dx-proximos"><li class="hecha"><i>${c.nivel}</i><b>${esc(c.nombre)}</b><small>Cargo actual</small></li>${(c.proximos||[]).map((q,i)=>`<li class="${i?'':'ahora'}"><i>${q.n}</i><b>${esc(q.nombre)}</b><small>${esc(q.premio)}</small></li>`).join('')}</ol>`;
  return hoja('Carrera',`${hermanas('goals','direction')}<div class="dx dx-carrera"><section class="dx-escala">${camino}<button type="button" class="dx-pliega" data-do="career-all" aria-expanded="${todos}">${icon(todos?'chevron-up':'chevron-down',20)}${todos?'Solo los próximos':'Los '+NIVELES.length+' niveles'}</button></section>
    <section class="dx-ascenso">
      ${k?`<h3>${esc(k.nombre)}</h3><small>Nivel ${k.n}${c.basta&&c.basta<c.requisitos.length?', bastan '+c.basta+' de '+c.requisitos.length:''}</small><div class="dx-requisitos">${c.requisitos.map(q=>{const a=DESTINO[q.medida]||'goals';return `<div class="${q.hecho?'hecha':''}" title="${esc(q.texto+' '+q.consejo)}"><i class="dx-casilla">${q.hecho?obj('check',34):sitio(a,34)}</i><b>${esc(q.corto||q.texto)}${q.clave&&c.basta<c.requisitos.length?'<u>Obligatorio</u>':''}</b><em>${esc(q.hecho?q.marca.replace(/^[\d.,]+( \/ )(.+)$/,'$2$1$2'):q.marca)}</em>${q.hecho?'<span class="dx-hecho">Hecho</span>':hacer(g,a,'',q===c.requisitos.find(x=>!x.hecho))}${barra(q.hecho?1:q.fraccion,q.hecho?'bien':'',q.marca)}</div>`}).join('')}</div>`:`<h3>${esc(c.nombre)}</h3><p>${esc(c.lema)}</p>`}</section>
    <section class="dx-atribuciones"><div class="dx-escena">${foto(g,c.nivel<4?'tech-segunda':c.nivel<8?'tech-cadenciados':c.nivel<12?'tech-regulacion':'tech-inauguraciones')}</div>
      ${k?`<div><small>Al subir</small><p class="dx-premio">${obj('monedas',34)}<b>${esc(k.premio)}</b></p>${k.desbloqueos.map(d=>`<dl title="${esc(d.permite)}"><dt>${obj(UNLOCK[d.categoria]||'estrella',24)}<span class="solo-voz">${esc(AMBITO[d.categoria]||d.categoria)}</span></dt><dd>${esc(d.nombre)}</dd></dl>`).join('')}</div>`:''}</section></div>`,{overline:g.s.name});
}

/* ——— Logros: retícula de señales ——— */
const PICTO={'primer-silbato':'tren-av',cuba:'escoba',amantes:'personas',numancia:'banco',canfranc:'estacion','ultimo-vecino':'viajero',cartel:'contrato',vuelven:'pueblo','media-hora':'cronometro','devolucion-reyes':'billete',
  'via-verde':'hoja','no-madrid':'desvio',plata:'moneda',cabos:'puerto','y-griega':'rama',topo:'tunel',engana:'excavadora',luz:'electrificacion',arco:'viaducto',palmeras:'puerta',suizo:'puntualidad','reloj-parado':'reloj','cinco-minutos':'retraso',sardinas:'viajeros',fantasma:'noche',
  botijo:'dia',lechero:'vaca',desayuno:'cafe',aduana:'maleta',lisboa:'mapa',bala:'velocidad','peso-pesado':'contenedor','todo-a-un-tren':'metro','fin-de-mes':'hucha',telaranas:'taller',camello:'ancho-via',sierra:'montana',traje:'vinilo',bodas:'medalla',bicentenario:'trofeo'};
const senal=(x,n)=>obj(x.secreto&&!x.conseguido?'candado':PICTO[x.id]||'medalla',n);
// Lo ganado se ve a color: una foto o una maqueta por logro.
const PREMIO={'primer-silbato':'o:tren-av',cuba:'mega-mediterraneo',amantes:'mega-teruel',numancia:'territorio-soria',canfranc:'evento-nevada','ultimo-vecino':'o:anden',cartel:'territorio-teruel',vuelven:'territorio-extremadura','media-hora':'tech-cadenciados','devolucion-reyes':'o:billete',
  'via-verde':'etapa-s4','no-madrid':'territorio-cantabria',plata:'tech-segunda',cabos:'mega-mediterraneo','y-griega':'evento-tuneles',topo:'evento-tuneles',engana:'mega-teruel',luz:'tech-bateadora',arco:'etapa-s5',palmeras:'mega-estacion',suizo:'etapa-s2','reloj-parado':'viajeros-tirados','cinco-minutos':'fin-victoria',sardinas:'evento-calor',fantasma:'cloacas',
  botijo:'evento-calor',lechero:'tech-bimodo',desayuno:'portada-rescate',aduana:'tech-regulacion',lisboa:'etapa-s1',bala:'tren-bcbb','peso-pesado':'o:tren-carga','todo-a-un-tren':'train-photos/333','fin-de-mes':'tech-contabilidad',telaranas:'impago',camello:'mega-monumento',sierra:'territorio-cantabria',traje:'o:placa',bodas:'o:maquinista',bicentenario:'mega-monumento'};
const trofeo=(g,x,n)=>{const k=x.conseguido&&PREMIO[x.id];return !k?senal(x,n):k.startsWith('o:')?objeto3d(k.slice(2),n*2):foto(g,k)};
function achievements(g,p){
  const a=g.sim.insight().logros(),n=a.filter(x=>x.conseguido).length,f=p.filter||'all',oculto=x=>x.secreto&&!x.conseguido;
  const cerca=a.filter(x=>!x.conseguido&&!x.secreto).sort((x,y)=>(y.avance||0)-(x.avance||0)).slice(0,3),tres=f==='all'?cerca:[];
  const lista=a.filter(x=>!tres.includes(x)&&(f==='won'?x.conseguido:f==='next'?!x.conseguido:true)).sort((x,y)=>!!y.conseguido-!!x.conseguido||oculto(x)-oculto(y)),por=g.mobile?15:40,hojas=Math.max(1,Math.ceil(lista.length/por)),h=Math.min(p.hoja||0,hojas-1),vistas=lista.slice(h*por,h*por+por);
  const sel=a.find(x=>x.id===p.sel&&(tres.includes(x)||vistas.includes(x)))||tres[0]||vistas[0];
  return hoja('Logros',`${hermanas('goals','achievements')}<div class="dx dx-logros"><div class="dx-vitrina">${tres.length?`<div class="dx-cerca" role="group" aria-label="Los más cercanos">${tres.map(x=>`<button type="button" data-do="award-see" data-id="${esc(x.id)}" aria-pressed="${x===sel}">${senal(x,44)}<b>${esc(x.nombre)}</b><em>${pct(x.avance||0)}</em>${barra(x.avance||0)}</button>`).join('')}</div>`:''}
      <div class="dx-senales">${vistas.map(x=>`<button type="button" class="${x.conseguido?'ganado':oculto(x)?'oculto':''}" data-do="award-see" data-id="${esc(x.id)}" aria-pressed="${x===sel}" aria-label="${esc(x.nombre+(x.conseguido?', conseguido':', pendiente'))}">${trofeo(g,x,32)}${!x.conseguido&&x.avance?barra(x.avance):''}</button>`).join('')||'<p class="dx-nada">Ninguno todavía.</p>'}</div></div>
    <section>${sel?`<span class="dx-senal ${sel.conseguido?'ganado':''}">${trofeo(g,sel,76)}</span><h3>${esc(sel.nombre)}</h3><p>${esc(sel.texto||sel.pista)}</p>${sel.conseguido?`<p class="dx-fecha"><b>${fecha(sel.conseguido)}</b></p>`:sel.avance?`<div class="dx-gran"><b>${pct(sel.avance)}</b></div>${barra(sel.avance)}`:''}`:''}
      <footer><p>${obj('medalla',30)}<b>${n}</b> / ${a.length}</p>${pasa(h,hojas)}<div class="dx-segmentos" role="group" aria-label="Filtrar">${[['all','Todos'],['won','Logrados'],['next','Pendientes']].map(([id,t])=>`<button type="button" data-do="award-select" data-id="${id}" aria-pressed="${f===id}">${t}</button>`).join('')}</div></footer></section></div>`);
}

/* ——— Medidas: catálogo con foto ——— */
const FAMILIA={tarifas:'Tarifas',servicio:'Servicio a bordo',personas:'Personas',territorio:'Territorio',obra:'Vía y entorno'};
// Cada medida, con una foto que la cuente de verdad. Si no la hay, su pictograma en grande.
const LAMINA={'abono-gratis':'f:rescate/tech-abono','precio-dinamico':'f:rescate/tech-dinamico','devolucion-retraso':'f:rescate/viajeros-tirados','tarifa-rural':'f:rescate/territorio-teruel','billete-integrado':'o:billete','control-billetes':'interventor',
  'asiento-silencio':'f:interiores/s103-actual',cafeteria:'cafe',bicis:'i:bike','trenes-noche':'noche',mascotas:'i:dog',wifi:'wifi',limpieza:'escoba','seguridad-agil':'maleta',
  maquinistas:'o:maquinista',formacion:'f:rescate/tech-contrato',taquilla:'taquilla',atencion:'megafono',accesibilidad:'accesible',autobus:'f:rescate/autobus-tenfe','parada-demanda':'f:rescate/territorio-extremadura',museo:'f:rescate/mega-monumento',arte:'i:palette',
  musica:'i:music','estacion-viva':'f:rescate/portada-rescate','noche-via':'f:rescate/tech-bateadora',solar:'dia','mercancias-noche':'f:train-photos/253',conduccion:'f:rescate/tech-ertms',cabras:'hoja'};
const HUELLA='<svg class="obj" viewBox="0 0 48 48" aria-hidden="true"><g fill="currentColor"><ellipse cx="9.5" cy="21" rx="4.6" ry="6.2" transform="rotate(-18 9.5 21)"/><ellipse cx="18.5" cy="11.500" rx="4.800" ry="6.800" transform="rotate(-6 18.5 11.500)"/><ellipse cx="29.5" cy="11.500" rx="4.800" ry="6.800" transform="rotate(6 29.5 11.500)"/><ellipse cx="38.5" cy="21" rx="4.600" ry="6.200" transform="rotate(18 38.5 21)"/><path d="M24 22c6.200 0 13.500 8.800 13.500 14.800c0 4.200-3 6.200-6.300 6.200c-2.900 0-4.600-1.400-7.200-1.400s-4.300 1.400-7.200 1.400c-3.300 0-6.300-2-6.300-6.200c0-6 7.300-14.800 13.500-14.800z"/></g></svg>';
const BICI='<svg class="obj" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.400" stroke-linejoin="round" stroke-linecap="round"><circle cx="11" cy="32" r="8"/><circle cx="37" cy="32" r="8"/><path d="M11 32l7.500-14.500h13.500l-9.500 14.500zM22.500 32l-6-18.500M12.500 13.500h7.500M37 32l-6.500-20.500h6"/></svg>';
export const fotoMedida=(g,id)=>{
  const k=LAMINA[id]||'contrato';
  return k.startsWith('f:')?g.photos.image(k.slice(2),g.s.date,'','',true):`<span class="dx-dibujo">${k.startsWith('o:')?objeto3d(k.slice(2),220):k==='i:bike'?BICI:k==='i:dog'?HUELLA:k.startsWith('i:')?icon(k.slice(2),96):obj(k,110)}</span>`;
};
const grados=(n,de,nombre='Grado')=>`<span class="dx-grados" role="img" aria-label="${nombre} ${n} de ${de}">${Array.from({length:de},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')}</span>`;
const FAMICO={tarifas:'billete',servicio:'maleta',personas:'personas',territorio:'pueblo',obra:'via'};
const familias=(a,f)=>tira([...a.familias.map(x=>[x.id,FAMILIA[x.id]||x.nombre,x.politicas.filter(m=>m.nivel).length]),['active','En vigor',a.activas]].map(([id,t,on])=>`<button type="button" data-do="filter-policies" data-id="${id}" aria-pressed="${f===id}" aria-label="${esc(t)}" title="${esc(t)}">${obj(FAMICO[id]||'check',22)}<span>${esc(t)}</span>${on?`<b>${on}</b>`:''}</button>`).join(''),'Familias',
  `<span class="dx-puntos" title="Puntos de dirección libres">${Array.from({length:a.cupo},(_,i)=>`<i class="${i<a.libres?'':'gastado'}"></i>`).join('')}<b>${a.libres} de ${a.cupo} libres</b></span>`);
function measures(g,p){
  const a=g.sim.insight().politicas(),r=a.resumen,f=p.filter&&(FAMILIA[p.filter]||p.filter==='active')?p.filter:a.familias.find(x=>x.politicas.some(m=>m.nivel))?.id||'servicio';
  const todas=a.familias.flatMap(x=>x.politicas.filter(m=>f==='active'?m.nivel:x.id===f)),vivas=todas.filter(m=>m.abierta).sort((x,y)=>y.nivel-x.nivel||x.desde-y.desde),cerradas=todas.filter(m=>!m.abierta).sort((x,y)=>x.desde-y.desde);
  const por=g.mobile?4:8,hojas=Math.max(1,Math.ceil(vivas.length/por)),h=Math.min(p.hoja||0,hojas-1),mano=vivas.slice(h*por,h*por+por);
  const carta=m=>{const sube=m.niveles[m.nivel],v=m.nivel?m.niveles[m.nivel-1]:sube;return `<button type="button" class="${m.nivel?'activa':''}" data-do="measure" data-id="${esc(m.id)}" title="${esc(m.explica)}"><span class="dx-escena">${fotoMedida(g,m.id)}${m.nivel?`<span class="dx-sello">${obj('check',20)}En vigor</span>`:''}</span><b>${esc(m.nombre)}</b><span class="dx-mejoras">${mejoras(delNivel(v))}</span><span class="dx-pie">${puntos(m.nivel||v.nivel)}<em class="${v.netoMes<0?'mal':'bien'}">${esc(signed(v.netoMes))}<small> al mes</small></em></span></button>`};
  const cerrada=m=>`<button type="button" data-do="measure" data-id="${esc(m.id)}" title="${esc(m.explica)}"><b>${esc(m.nombre)}</b><span>${mejoras(delNivel(m.niveles[0]),3)}</span><em>${obj('candado',16)}Nivel ${m.desde}</em></button>`;
  return hoja('Medidas',`${familias(a,f)}<div class="dx dx-medidas">
    ${mano.length?`<div class="dx-fichero" data-n="${mano.length}">${mano.map(carta).join('')}</div>`:f==='active'?`<div class="dx-vacio">${obj('contrato',72)}<h3>Ninguna en vigor</h3><p>Tienes ${a.libres} ${a.libres===1?'punto':'puntos'} para gastar.</p></div>`:`<div class="dx-escena dx-pronto">${foto(g,f==='territorio'?'territorio-teruel':'tech-cadenciados')}<p>${obj('candado',26)}<b>Desde el nivel ${Math.min(...cerradas.map(m=>m.desde))}</b></p></div>`}
    ${cerradas.length||hojas>1||a.dilema||f==='active'&&a.activas?`<div class="dx-despues">${cerradas.length?`<div class="dx-cerradas" style="--k:${cerradas.length<5?cerradas.length:Math.ceil(cerradas.length/2)}">${cerradas.map(cerrada).join('')}</div>`:''}<footer>${a.activas?`<p>Todas juntas <b class="${r.netoMes<0?'mal':''}">${esc(signed(r.netoMes))}</b> al mes</p>`:''}${a.dilema?`<button type="button" class="dx-aviso" data-do="assignment" data-id="${esc(a.dilema.id)}">${obj('carta',22)}<b>${esc(a.dilema.titulo)}</b>${icon('arrow-right',18)}</button>`:''}${pasa(h,hojas)}</footer></div>`:''}</div>`);
}
/* ——— Una medida: los grados, comparados fila a fila ——— */
function measure(g,p){
  const a=g.sim.insight().politicas(),f=a.familias.find(f=>f.politicas.some(m=>m.id===p.id)),m=f?.politicas.find(m=>m.id===p.id);
  if(!m)return;
  const ef=m.niveles.map(delNivel),filas=[...new Set(ef.flat().map(e=>e.que))].slice(0,5),alta=m.niveles.some(v=>v.alta>0),nada='<td class="cero">=</td>';
  const celda=(que,txt,n)=>n?`<td class="${n<0?'mal':'bien'}"><span>${flechas(que,n)}<b>${esc(txt)}</b></span></td>`:nada;
  const marca=k=>m.nivel===k?'class="puesta"':'';
  const primera=m.niveles.findIndex(v=>v.abierto&&a.libres>=v.nivel-m.nivel&&v.nivel>m.nivel);
  const mando=(v,i)=>{const actual=m.nivel===v.nivel,puede=v.abierto&&a.libres>=v.nivel-m.nivel;return `<td>${actual?`<span class="dx-vigor">${obj('check',20)}En vigor</span>`:`<button type="button" class="${i===primera?'dx-ya':'dx-otro'}" data-do="apply-policy" data-id="${v.nivel}"${disabled(!puede)} aria-label="${esc('Aplicar '+v.nombre)}">${!v.abierto?obj('candado',18)+'Nivel '+v.pide:!puede?'Faltan puntos':'Aplicar'}</button>`}</td>`};
  const otras=[...m.sinergias.map(k=>[k,1]),...m.choques.map(k=>[k,-1])].slice(0,3);
  return hoja(m.nombre,`${familias(a,f.id)}<div class="dx dx-medida"><div class="dx-escena">${fotoMedida(g,m.id)}<div class="dx-texto"><h3>${esc(m.nombre)}</h3><p>${esc(m.explica)}</p></div></div>
    <section><table style="--c:${m.niveles.length+1}" data-sel="${m.nivel}"><colgroup><col><col ${marca(0)}>${m.niveles.map(v=>`<col ${marca(v.nivel)}>`).join('')}</colgroup><thead><tr><td></td><th scope="col">Sin medida</th>${m.niveles.map(v=>`<th scope="col" title="${esc(v.detalle)}">${esc(v.nombre)}</th>`).join('')}</tr></thead>
        <tbody><tr><th scope="row">${obj('maletin',26)}<span>Puntos</span></th><td class="cero">0</td>${m.niveles.map(v=>`<td>${puntos(v.nivel)}</td>`).join('')}</tr>${filas.map(que=>`<tr><th scope="row">${signo(que,26)}<span>${esc(que)}</span></th>${nada}${ef.map(l=>{const e=l.find(e=>e.que===que);return celda(que,e?.v||'',e?.n||0)}).join('')}</tr>`).join('')}<tr class="dinero"><th scope="row">${signo('Al mes',26)}<span>Al mes</span></th>${nada}${m.niveles.map(v=>celda('Al mes',signed(v.netoMes),v.netoMes)).join('')}</tr>${alta?`<tr class="dinero"><th scope="row">${signo('Al empezar',26)}<span>Al empezar</span></th>${nada}${m.niveles.map(v=>celda('Al empezar','−'+money(v.alta),-(v.alta||0))).join('')}</tr>`:''}</tbody>
        <tfoot><tr><td></td><td>${m.nivel?`<button type="button" class="dx-otro" data-do="apply-policy" data-id="0">Retirar</button>`:`<span class="dx-vigor">${obj('check',20)}Ahora</span>`}</td>${m.niveles.map(mando).join('')}</tr></tfoot></table>
      ${otras.length?`<div class="dx-relacion">${otras.map(([k,s])=>`<button type="button" class="${s>0?'bien':'mal'}" data-do="measure" data-id="${esc(k.id)}" title="${esc(k.texto)}">${obj(s>0?'plus':'cruz',22)}<span><small>${s>0?'Combina con':k.incompatible?'Incompatible con':'Choca con'}</small><b>${esc(k.con)}</b></span></button>`).join('')}</div>`:''}</section></div>`,{overline:f.nombre});
}

/* ——— Pueblos: demanda sin atender, con el mapa al lado ——— */
const PRODUCTOS=[['Cercanías','#e14924'],['Regional','#b8730f'],['Larga distancia','#5b064b'],['Mercancías','#2f5f66']];
const carteles=t=>{const m=String(t).match(/^(.*?) sin (?:tren|cercanías)(?: de mercancías| directo)?(?: a[l]? (.*))?$/)||String(t).match(/^(.*?)[–-]([^:]+):/)||String(t).match(/^([^:]+):/);return m?[m[1],m[2]||'']:[t,'']};
function territory(g,p){
  const world=g.sim.insight().region,u=world.pais,c=g.atlas.style.layer,orden=PRODUCTOS.slice().sort((a,b)=>world.demanda[b[0]]-world.demanda[a[0]]),chosen=p.product||orden[0][0];
  const demanda=world.peticiones[chosen]||[],total=u.nucleos.crecen+u.nucleos.menguan||1;
  return hoja('Pueblos',`${hermanas('commissions','territory')}<div class="dx dx-pueblos">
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
// La línea que se pide, por las vías que ya existen. Se calcula una vez por encargo y versión de la red.
const trazos=new Map(),llano=t=>String(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
// Muchos encargos solo dan un lugar, pero su objetivo nombra los dos extremos («la obra Sevilla–Huelva»): se sacan de ahí.
function extremos(g,m){
  const p=points(m);if(p.length>1)return p;
  const t=m.objetivo?.texto||m.opciones?.find(o=>o.objetivo)?.objetivo||'',N="\\p{Lu}[\\p{L}'’]+(?: (?:de |del |la |el )?\\p{Lu}[\\p{L}'’]+)*",x=t.match(new RegExp(`${N}(?:[–‑-]${N})+`,'u'));if(!x)return p;
  const todas=[...g.cat.cities.filter(c=>c.primary),...g.cat.stations,...Object.values(g.s.nodes)],nombre=e=>llano(e.name??e.nombre??'');
  const sitios=x[0].split(/[–‑-]/).map(llano).map(n=>todas.filter(e=>nombre(e)===n||nombre(e).startsWith(n+' ')||nombre(e).startsWith(n+'-')).sort((a,b)=>nombre(a).length-nombre(b).length)[0]).filter(Boolean);
  return sitios.length>1?sitios.map(coordinates):p;
}
function trazo(g,m){
  const ids=freightMission(m)?[]:[...new Set(extremos(g,m).map(p=>nearestStation(g,p)?.id).filter(Boolean))],k=m.id+'|'+ids+'|'+g.sim.revision;
  if(!trazos.has(k)){if(trazos.size>40)trazos.clear();let v=[];if(ids.length>1)try{v=planGeometry(entry(g,ids.join(' '))?.q.plan)}catch{}trazos.set(k,v)}
  return trazos.get(k);
}
function commissions(g,p){
  const d=g.sim.insight().estado(),list=notices(d).slice(0,5),sel=list.find(m=>m.id===p.sel)||list[0],pos=list.indexOf(sel);
  const dias=m=>m.hasta?Math.max(0,Math.round((Date.parse(m.hasta)-Date.parse(g.s.date))/864e5)):30,plazo=m=>`<em class="${dias(m)<31?'mal':''}"><b>${dias(m)}</b> días</em>`;
  const fila=(m,i)=>`<li><button type="button" data-do="mission-see" data-id="${esc(m.id)}" aria-pressed="${m===sel}"><i class="dx-num">${i+1}</i><b>${esc(m.titulo)}</b><small>${esc([m.donde,m.pide?.quien||'Consejo'].filter(Boolean)[0])}</small>${plazo(m)}</button></li>`;
  const carta=m=>{
    const curso=m.fase==='curso',o=m.opciones?.find(o=>o.objetivo)||m.opciones?.[0],meta=curso?m.objetivo?.texto:o?.objetivo,premio=consecuencias(curso?m.premio||'':o?.premio||o?.detalle||'').slice(0,3),geom=curso?routeFocus(g,m):null;
    return `<article class="dx-carta"><div class="dx-escena">${foto(g,freightMission(m)?'train-photos/333':illustration(m))}</div><div><small>${curso?'Objetivo':meta?'Te piden':'Decide'}</small><h3>${esc(meta||m.titulo)}</h3>${curso?barra(m.objetivo?.progreso,'',pct(lim(m.objetivo?.progreso))):''}
      ${premio.length?`<p class="dx-gana">${meta?obj('trofeo',24,'','Premio'):''}${efectos(premio)}</p>`:''}<div class="dx-dos">${curso?hacer(g,...resuelve(m,geom),true):hacer(g,'assignment',m.id,true)}${curso?otro('assignment','Leer la carta',m.id):''}</div></div></article>`};
  const dos=sel?extremos(g,sel):[],pts=dos.map((en,i)=>({en,nombre:dos.length>1&&dos.length>points(sel).length?nearestStation(g,en)?.name||'':i?carteles(sel.ruta?sel.titulo:'')[1]||'':sel.donde})),otros=list.filter(m=>m!==sel).map(m=>({en:points(m)[0],n:list.indexOf(m)+1,id:m.id,hace:'mission-see'}));
  if(pts.length)pts[0].n=pos+1;if(pts.length>1&&!pts[1].nombre)pts[1].nombre=nearestStation(g,pts[1].en)?.name||'';
  return hoja('Encargos',`${hermanas('commissions','commissions')}<div class="dx dx-encargos"><section>${list.length?`<ol>${list.map(fila).join('')}</ol>${carta(sel)}`:`<div class="dx-escena">${foto(g,'etapa-s3')}</div><div class="dx-vacio"><h3>Nada pendiente</h3><p>Los encargos llegan con el tiempo.</p></div>`}
      <footer><p>${obj('check',24)}<b>${d.cuenta.cumplidos}</b><small>cumplidos</small></p><p>${obj('cruz',24)}<b>${d.cuenta.vencidos+d.cuenta.caducados}</b><small>vencidos</small></p></footer></section>
    <div class="dx-mapa">${plano(pts.length?[...pts,...(pts.length>1?[]:otros)]:otros.some(o=>valid(o.en))?otros:[{en:[-3.69,40.41],cls:'oculto'}],{min:pts.length>1?150:g.mobile?500:700,prop:1.12,via:sel?trazo(g,sel):null})}</div></div>`);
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
  const nota=a?.valoracion.nota;
  const fotos=a?[a.pueblo,a.linea,a.patinazo?.gravedad?a.patinazo:null].filter(Boolean):[];
  const joven=!a&&s.reports.length<3;
  const metas=()=>{
    const c=d.carrera,k=c.siguiente,m=meta(g.sim),hechas=m.tareas.filter(q=>q.hecha).length,verde=s.goals.profit?3:rachaVerde(s),gente=Math.min(1e5,s.goals.ridership?1e5:s.all.riders);
    return `<div class="dx-metas"><h4>Objetivos de ${anio}</h4>${[
      k&&['direction-tab','direction','medalla',k.nombre,c.barra,pct(c.barra)],
      m.tareas.length&&['direction-tab','goals','trofeo',m.nombre,hechas/m.tareas.length,hechas+' / '+m.tareas.length],
      ['direction-tab','goals','viajeros','100.000 viajeros',gente/1e5,short(gente)+' / 100 mil'],
      ['finances','','grafica','Tres meses en verde',verde/3,verde+' / 3']
    ].filter(Boolean).map(([h,i,o,t,n,v])=>`<button type="button" data-do="${h}" data-id="${i}">${obj(o,34)}<span><b>${esc(t)}</b>${barra(n,n>=1?'bien':'',v)}</span><em>${esc(v)}</em>${icon('chevron-right',20)}</button>`).join('')}</div>`};
  const PARTE={territorio:'pueblo',viajeros:'viajeros',puntualidad:'puntualidad',cuentas:'moneda',obra:'via',futuro:'hoja',carrera:'medalla'};
  const suma=f=>esc(f).split('; ').map(x=>`<span>${x.replace(/ (\(hasta [^)]+\))/,' <u>$1</u>').replace(/ = (\S+)$/,' = <b>$1</b>')}</span>`).join('');
  return hoja('Anuario',`${tira([['cara',a?'Informe':'Este año'],['dorso','Puntuación']].map(([id,n])=>`<button type="button" data-do="annual-side" data-id="${id}" aria-pressed="${dorso===(id==='dorso')}">${n}</button>`).join(''),'Contenido',a?`<b>${num(nota,1)}</b> / 10, ${esc(a.valoracion.calificacion)}`:`<b>${num(t.total)}</b> / ${num(t.maximo)} puntos`)}
    <div class="dx dx-anuario ${dorso?'suma':''}"><div class="dx-escena">${foto(g,a&&a.valoracion.nota>=7?'mega-mediterraneo':'etapa-s5')}<div class="dx-portada"><small>${a?'Informe anual':'Año en curso'}</small><b>${anio}</b></div></div>
    <section>${dorso?`<div class="dx-partes">${t.partes.map(v=>`<div>${obj(PARTE[v.id]||'estrella',30)}<b>${esc(v.nombre)}</b>${barra(v.puntos/v.maximo,'',v.puntos+' de '+v.maximo)}<em>${num(v.puntos)}<small> / ${num(v.maximo)}</small></em><p>${suma(v.formula)}</p></div>`).join('')}<footer><b>${esc(t.rango)}</b><em>${num(t.total)}<small> / ${num(t.maximo)}</small></em></footer></div>`:
      `<div class="dx-cifras">${cifras.map(([n,v,z])=>`<p>${signo(n,28)}<b>${esc(v)}</b><small>${esc(n==='Población con tren'?'Con tren':n==='Resultado del mes'?'Este mes':n)}${z?`<i class="${z>0?'sube':'baja'}">${icon(z>0?'arrow-up':'arrow-down',14)}</i>`:''}</small></p>`).join('')}</div>${joven?metas():meses(s)}${fotos.length?`<div class="dx-hechos">${fotos.map(c=>`<p title="${esc(c.texto)}"><small>${esc(c===a.pueblo?'Pueblo del año':c===a.linea?'Línea del año':'Lo peor')}</small><b>${esc((c.nombre||c.titulo).replace(/^Madrid-/,'Madrid '))}</b></p>`).join('')}</div>`:''}`}</section></div>`,{overline:a?.titular||''});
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
  'mission-see':(g,id)=>{g.page.sel=id;g.render(false)},
  'career-all':g=>{g.page.todos=!g.page.todos;g.render(false)},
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
