import {nearestTerminal} from './logistica.js';
import {ficha,galeria} from './ventanas.js';
import {avatarSVG,avatarDe} from '../complementos/proposito/anden.js';
import {VITALIDAD} from '../complementos/proposito/pulso.js';
import {meta} from './metas.js';
import {coaching} from './partida.js';
import {newLine} from './lineas.js';
import {distance,coordinates} from './geo.js';
import {newBrand} from './material.js';
import {esc,btn,icon,ib,blurb,metric,sub,ratio,empty,row,pair,tabs,toggle,disabled,date,money,initial,num,short,pct,signed,travelTime,signClass} from './ui.js';

const sections=[['goals','Retos'],['policies','Medidas'],['territory','Territorio'],['platform','El Andén']];
const heading=id=>tabs('direction-tab',sections,id,'direc-tabs');
const sheet=(title,content,options={})=>({title,cover:true,content:`<div class="stack director">${content}</div>`,...options});
const stamp=(str,plus='')=>`<span class="tag ${plus}">${esc(str)}</span>`;
const fecha=d=>d?date(d.length===7?d+'-01':d,d.length===7?'month':'medium'):'';
const valid=p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
const portada=(g,a,title,alt,action,id,foot='')=>`<button class="career-hero" data-do="${action}" data-id="${esc(id)}">
  ${g.photos.image('rescate/'+a,g.s.date,'','',true)}
  <span><small>${esc(alt)}</small><b>${esc(title)}</b>${foot}</span>${icon('chevron-right',22)}</button>`;
const artworks={today:'etapa-s1',history:'evento-tuneles',pajares:'territorio-cantabria',brand:'hito',basque:'etapa-s3',empty:'etapa-s2',free:'etapa-s5'};
const saldo=(n,tag='')=>`<strong class="${signClass(n)}">${esc(signed(n))}${esc(tag)}</strong>`;
function messageHeader(s){
  const a=avatarDe(s.personaje,newBrand(s.fecha)?'nueva':'antigua');
  return `<header>${a?avatarSVG(a,37):icon('user-round',28)}<span><b>${esc(s.autor)}</b><small>${esc(s.cuenta)}</small></span><time>${date(s.fecha,'short')} · ${esc(s.hora)}</time></header>`;
}
function timeline(c){
  return `<div class="level-line" aria-label="Nivel ${c.nivel} de 14">${Array.from({length:14},(_,i)=>
    `<i class="${i<c.nivel?'full':i===c.nivel?'now':''}"></i>`).join('')}</div>`;
}
function rank(c){
  return `<button type="button" data-do="direction" class="rank-line">
    <i>${icon('trophy',22)}<b>${c.nivel}</b></i>
    <div><small>${c.siguiente?'Nivel '+c.nivel+' · Siguiente objetivo':'Nivel máximo'}</small>
      <b>${esc(c.siguiente?.nombre||c.nombre)}</b>${timeline(c)}
      <span>${esc(c.falta||c.lema)}</span></div>${icon('chevron-right',19)}</button>`;
}
const item=(m)=>row('assignment',m.id,m.titulo,
  (m.pide?m.pide.quien:m.donde||'Consejo de dirección')+' · Hasta '+fecha(m.hasta),
  m.fase==='curso'?'flag':m.pide?'handshake':'messages-square',
  m.objetivo?.meta?stamp(pct(m.objetivo.progreso)):'');
const notices=d=>[d.dilema,...d.encargos].filter(Boolean);
const intro=(g,d)=>{
  const choices=notices(d);
  return `<div>${sub('Encargos y decisiones',btn('commissions','Buzón','arrow-right','','ghost tiny'))}
    ${choices.length?choices.slice(0,2).map(item).join(''):blurb('La oferta se revisa al cierre de mes. Conecta estaciones para que lleguen propuestas de los municipios.','calendar-days')}
    ${choices.length>2?btn('commissions','Ver los '+choices.length+' asuntos','list-checks','','wide'):''}</div>`;
};
function goals(g){
  const q=g.sim.insight(),d=q.estado(),s=g.s;
  const objetivo=meta(g.sim);
  const title=objetivo.final?'Reto superado · '+money(objetivo.premio):objetivo.tareas.length?'Campaña · +'+money(objetivo.premio):'Partida libre';
  return sheet('Mi compañía',`${heading('goals')}
    <div class="dos-tercios">${portada(g,objetivo.final?'fin-victoria':artworks[s.scenario]||'etapa-s1',objetivo.nombre,title,'campaign','',
      objetivo.tareas.length?ratio(objetivo.progreso,'','Avance de campaña'):'')}
      <div class="stack retos-lado"><div>${sub('Carrera',btn('achievements','Logros','medal','','tiny ghost'))}${rank(d.carrera)}</div>
      ${row('boardroom','','Consejo de dirección','Nueve voces sobre tu red','messages-square')}</div></div>
    <div>${sub('Primeros pasos',stamp(s.awards.length+' de '+coaching.length))}
      <div class="pasos">${coaching.map((q,i)=>{const ok=s.goals[q.id];return `<button type="button" data-do="guide" data-id="${q.id}" class="${ok?'hecho':''}"><span>${ok?icon('circle-check',22):i+1}<i>${ok?'Hecho':'+'+q.award+' M€'}</i></span><b>${esc(q.title)}</b><small>${esc(q.text)}</small></button>`}).join('')}</div></div>
    ${intro(g,d)}
    ${toggle('coach',s.coach,'Ver próximo objetivo en el mapa','','session')}`,
    {head:ib('annual','Informe y balance','book-open','','small'),footer:btn('annual',d.informe?'Anuario '+d.informe.anio:'Balance de gestión','chart-column','','wide')});
}
function campaign(g){
  const m=meta(g.sim),s=g.s,done=m.final;
  const jobs=m.tareas;
  return sheet(m.nombre,`${portada(g,done?'fin-victoria':artworks[m.id],done?'Reto superado':'Objetivo de la campaña',done?fecha(m.fecha):initial(date(s.start,'long')),'goals','')}
    <p class="lead-career">${esc(g.sim.aim.blurb)}</p>
    ${jobs.length?`<div class="requisitos">${sub(done?'Cumplido':'Requisitos',stamp(m.premio+' M€'))}${ratio(m.progreso,'','Avance de la campaña')}
      ${jobs.map(q=>row(q.accion,q.id,q.nombre,q.hecha?'Cumplido':'Pendiente',q.hecha?'circle-check':'target')).join('')}</div>`:''}
    ${blurb(done?'La recompensa ya está en la tesorería. Puedes seguir dirigiendo la red.':m.id==='free'?'Construye sin límite de inversión. Puedes completar tus obras privadas al instante.':'La recompensa se ingresa una sola vez cuando se cumplan los objetivos. Después podrás seguir jugando.',done?'badge-check':'coins')}`,
    {overline:'Campaña',footer:btn(done?'annual':m.propuesta?'propose-route':'new-line',done?'Ver balance':m.propuesta?'Preparar servicio':'Nueva línea',done?'book-open':'route',m.propuesta,'wide tall primary')});
}
function direction(g){
  const d=g.sim.insight().estado(),c=d.carrera,k=c.siguiente;
  const last=d.subida;
  return sheet('Carrera',`<div class="dos-tercios al-reves"><header class="rail-grade">
      <small>Nivel ${c.nivel} de 14</small><h3>${esc(c.nombre)}</h3><p>${esc(c.lema)}</p>${timeline(c)}</header>
    ${k?`<div>${sub('Próximo nivel',stamp(k.premio))}
      <p class="lead-career">${esc(k.nombre)}</p><p class="smallprint">${esc(c.regla)}</p>
      ${c.requisitos.map(q=>`<div class="requirement"><div>${icon(q.hecho?'circle-check':q.clave?'flag':'target',17)}
        <b>${q.clave&&!q.hecho?'Clave · ':''}${esc(q.texto)}</b><strong>${esc(q.marca)}</strong></div>
        ${ratio(q.fraccion,'',q.texto)}${q.hecho?'':`<span>${esc(q.consejo)}</span>`}</div>`).join('')}
      <p class="smallprint">${esc(c.falta)}</p></div>`:''}</div>
    ${last?`<blockquote>${esc(last.cita.texto)}<cite>${esc(last.cita.quien)} · ${fecha(last.fecha)}</cite></blockquote>`:''}
    <div>${sub('Trayectoria')}
    ${c.historia.length?c.historia.slice().reverse().map(v=>pair('N.º '+v.n+' · '+v.nombre,fecha(v.fecha?.slice(0,7)))).join(''):blurb('Las metas se comparan con la red que heredaste el primer día. Los ascensos se conceden al cierre de mes.','calendar-days')}</div>`,
    {overline:g.s.name,footer:`<div class="actions even">${btn('policies','Medidas','briefcase-business')}\n${btn('achievements','Logros','medal','','primary')}</div>`});
}
function commissions(g){
  const d=g.sim.insight().estado(),list=notices(d);
  return sheet('Buzón de dirección',`<div>${sub('Sobre la mesa',stamp(list.length))}
    ${list.map(item).join('')||empty('Todo al día','Revisa el buzón después del próximo cierre mensual.','badge-check')}</div>
    <div class="metrics">${metric('Cumplidos',d.cuenta.cumplidos)}${metric('Vencidos',d.cuenta.vencidos)}</div>
    <div>${sub('Últimas noticias')}
    ${d.avisos.map(v=>`<div class="sent-note"><small>${fecha(v.fecha?.slice(0,7))}</small><b>${esc(v.titulo)}</b><p>${esc(v.texto)}</p></div>`).join('')||blurb('Aquí aparecerán los cambios de la red, los avisos y las respuestas de los municipios.')}</div>
    ${d.historial.length?`<div>${sub('Archivo')}${d.historial.slice(0,18).map(x=>pair(x.titulo,initial(x.resultado))).join('')}</div>`:''}
    ${d.recuerdos.length?`<div>${sub('Recuerdos')}${d.recuerdos.map(r=>blurb(initial(r.nombre),'star')).join('')}</div>`:''}`,
    {footer:btn('territory','Ver demanda por territorio','map-pinned','','wide')});
}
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
function assignment(g,p){
  const m=mission(g,p.id);
  if(!m)return sheet('Asunto cerrado',blurb('Consulta el buzón para ver el resultado.'),{footer:btn('commissions','Buzón','briefcase','','wide')});
  const active=m.fase==='curso',name=m.pide?.quien||'Consejo de dirección';
  const geom=routeFocus(g,m);
  const deadline=m.hasta?fecha(m.hasta):'Último día del mes';
  return sheet(active?'Encargo en curso':m.pide?'Encargo':'Decisión',`<article class="brief">
      ${g.photos.image(freightMission(m)?'train-photos/333':'rescate/'+illustration(m),g.s.date,'','',true)}
      <small>${esc(m.donde||'España')} · ${esc(name)}</small><h3>${esc(m.titulo)}</h3>
      <p>${esc(m.texto)}</p>
      ${pair(active?'Entrega antes del':'Respuesta antes del',deadline)}
    </article>
    ${active?`<div>${sub('Compromiso',stamp(pct(m.objetivo?.progreso||0)))}${ratio(m.objetivo?.progreso,'','Progreso del encargo')}
      <p class="lead-career">${esc(m.objetivo?.texto)}</p>
      ${m.premio?blurb(m.premio,'coins','good'):''}${m.siFalla?blurb(m.siFalla,'flag','warn'):''}</div>
      ${btn('answer','Renunciar al encargo','x','renunciar','ghost tiny')}`:
      `<div>${sub('Tu respuesta')}
      ${m.opciones.map(o=>`<button class="motion" data-do="answer" data-id="${esc(o.id)}"><span>
        <b>${esc(o.texto)}</b><small>${esc(o.detalle)}</small></span>${icon('chevron-right',18)}</button>`).join('')}
      <p class="smallprint">Los cambios de caja se aplican al cierre mensual. El coste estimado de un servicio no incluye una orden automática de compra de trenes.</p></div>`}`,
    {overline:m.origen==='historico'?'Contexto histórico · Simulación':m.pide?'Petición de la red':'Mi compañía',...geom});
}
const familyIcon={tarifas:'coins',servicio:'train-front',personas:'users',territorio:'map-pinned',obra:'hard-hat'};
const laminas={'abono-gratis':'tech-abono','precio-dinamico':'tech-dinamico','devolucion-retraso':'viajeros-tirados','tarifa-rural':'territorio-teruel','billete-integrado':'tech-app','control-billetes':'evento-auditoria',
  'asiento-silencio':'tech-influencers',cafeteria:'evento-viral',bicis:'territorio-cantabria','trenes-noche':'evento-lowgo',mascotas:'etapa-s2',wifi:'tech-regulacion',limpieza:'mega-taller','seguridad-agil':'tech-cadenciados',
  maquinistas:'tech-ertms',formacion:'tech-contrato',taquilla:'mega-estacion',atencion:'tech-prensa',accesibilidad:'hito',autobus:'autobus-tenfe','parada-demanda':'territorio-soria',museo:'mega-monumento',arte:'tech-inauguraciones',
  musica:'evento-visita','estacion-viva':'etapa-s3','noche-via':'tech-bateadora',solar:'evento-calor',conduccion:'tech-predictivo',cabras:'territorio-extremadura'};
const fotoMedida=(g,id)=>g.photos.image(id==='mercancias-noche'?'train-photos/253':'rescate/'+(laminas[id]||'etapa-s5'),g.s.date,'');
function measures(g,p){
  const q=g.sim.insight(),a=q.politicas(),r=a.resumen;
  return sheet('Mi compañía',`${heading('policies')}
    <div>${sub('Atención de la dirección',stamp(a.usados+' / '+a.cupo))}
      <div class="slots-direct" aria-label="Quedan ${a.libres} puntos disponibles">${Array.from({length:a.cupo},(_,i)=>`<i class="${i<a.usados?'busy':''}"></i>`).join('')}</div>
      <p class="smallprint">Cada grado de una medida consume un punto. Al subir de nivel tendrás más capacidad.</p></div>
    ${a.dilema?item(a.dilema):''}
    <div class="brief-money"><span>${num(a.activas)} medidas activas</span>${saldo(r.netoMes,'/mes')}</div>
    ${r.lineas.length?`<div class="consequences">${effects(r.lineas)}</div>`:''}
    <div>${tabs('filter-policies',[['open','Disponibles'],['active','Activas'],['all','Todas']],p.filter||'open')}</div>
    ${a.familias.map(f=>{
      const choices=f.politicas.filter(m=>p.filter==='all'||(p.filter==='active'?m.nivel:m.abierta));
      return !choices.length?'':`<div>${sub(f.nombre)}${galeria(choices.map(m=>ficha({accion:'measure',id:m.id,titulo:m.nombre,cls:m.abierta?'':'cerrada',
        imagen:fotoMedida(g,m.id)+(m.abierta?'':icon('lock',30)),marca:m.nivel?'Grado '+m.nivel:m.abierta?'':'Nivel '+m.desde,nota:m.nivel?m.niveles[m.nivel-1].nombre:m.pequena||m.explica})),'chica')}</div>`;
    }).join('')}
    ${p.filter==='active'&&!a.activas?empty('No hay medidas activas','Puedes elegirlas en Disponibles.','list-checks'):''}
    <p class="smallprint">Los importes son estimaciones mensuales para el tamaño de tu red. Las nuevas medidas entran en las cuentas con el siguiente cierre.</p>`);
}
function effects(lines=[]){
  return lines.map(l=>`<p class="${signClass(l.signo)}">${esc(l.texto)}</p>`).join('');
}
function measure(g,p){
  const a=g.sim.insight().politicas(),f=a.familias.find(f=>f.politicas.some(m=>m.id===p.id));
  const m=f?.politicas.find(m=>m.id===p.id);
  if(!m)return;
  const intro=m.nivel?m.niveles[m.nivel-1].nombre:m.abierta?'Desactivada':'Se abre en el nivel '+m.desde;
  return sheet(m.nombre,`<div class="medida-alto"><span class="ficha-foto">${fotoMedida(g,m.id)}</span><div>${sub('Grado '+m.nivel,stamp(intro))}
    <p class="lead-career">${esc(m.explica)}</p>
    ${m.contra?blurb(m.contra,'info'):''}</div></div>
    ${m.bloqueo?blurb(m.bloqueo,'lock','warn'):''}
    <div class="grados">${sub('Opciones',stamp(a.libres+' puntos libres'))}
      ${m.niveles.map(v=>{
        const current=m.nivel===v.nivel;
        const enabled=v.abierto&&(a.libres>=v.nivel-m.nivel);
        const label=current?'En vigor':!v.abierto?'Nivel '+v.pide:!enabled?'Faltan puntos':m.nivel?'Cambiar':'Activar';
        return `<article class="policy ${current?'selected-policy':''}">
          <h3>${v.nivel} · ${esc(v.nombre)}</h3><p>${esc(v.detalle)}</p>
          <div class="consequences">${effects(v.lineas)}</div>
          <div class="policy-money"><span>${v.alta>0?`<small>Alta · ${money(v.alta)}</small>`:''}${saldo(v.netoMes,'/mes')}</span>
            ${btn('apply-policy',label,current?'circle-check':v.abierto?'check':'lock',v.nivel,current?'tiny':'tiny primary',disabled(current||!enabled))}</div></article>`;
      }).join('')}</div>
      ${m.sinergias?.length||m.choques?.length?`<div>${sub('Otras medidas')}
        ${[...m.sinergias,...m.choques].map(k=>row('measure',k.id,k.con,k.texto,k.incompatible?'lock':'info',k.ahora?stamp('Activa'):'')).join('')}</div>`:''}
      <p class="smallprint">La activación se liquida al final del mes. El coste fijo se descuenta una sola vez. Las subidas se pueden deshacer en el mismo mes.</p>`,
      {overline:f.nombre,footer:m.nivel?btn('apply-policy','Desactivar medida','x','0','wide') :''});
}
const familyColor=['#09786b','#d57432','#496baf','#80599c'];
function territory(g,p){
  const q=g.sim.insight(),world=q.region,u=world.pais;
  const words=['Cercanías','Regional','Larga distancia','Mercancías'];
  const chosen=p.product||words.slice().sort((a,b)=>world.demanda[b]-world.demanda[a])[0];
  const demand=world.peticiones[chosen]||[];
  const nodes=[...world.pueblos.values()].filter(c=>c.hito).slice(0,5);
  const c=g.atlas.style.layer;
  return sheet('Mi compañía',`${heading('territory')}
    <div class="metrics">${metric('Conexión útil',pct(u.conTren,1),'Cobertura de tu red')}\n${metric('CO₂ evitado',num(u.co2Evitado,1)+' kt','Estimación anual')}</div>
    <div>${sub('Demanda sin atender')}
      ${words.map((w,i)=>`<button data-do="demand-by" class="demand-index ${chosen===w?'selected':''}" data-id="${esc(w)}" aria-pressed="${chosen===w}" style="--column:${familyColor[i]}">
        <b>${esc(w)}</b>${ratio(world.demanda[w],'',w)}<em>${pct(world.demanda[w])}</em></button>`).join('')}
    </div>
    <div>${sub('Peticiones · '+chosen)}
      ${demand.map((r,i)=>row('request-line',r.id,r.texto,r.accion,'map-pin',r.enObra?stamp('En obras'):'')).join('')||blurb('No hay sugerencias para este servicio en la red actual.','badge-check')}</div>
    <div>${sub('Evolución local')}
      ${pair('En crecimiento',num(u.nucleos.crecen)+' núcleos')}
      ${pair('En retroceso',num(u.nucleos.menguan)+' núcleos')}
      ${pair('Pueblos que vuelven a crecer',num(u.vaciada.salvados),'positive')}
      ${pair('Pueblos que entran en declive',num(u.vaciada.perdidos),'negative')}
      ${nodes.map(a=>row('town',a.codigo,a.nombre,VITALIDAD[a.nivel]+' · '+num(a.poblacion)+' habitantes','map-pin')).join('')}
      <p class="smallprint">Simulación de ${num(world.pueblos.size)} núcleos habitados. Se mide el acceso con tus líneas. Los trenes de referencia del horario no se suman a esa cobertura.</p>
    </div>`,{footer:`<div>${tabs('direction-map',[['atlas','Relieve'],['people','Población'],['access','Acceso']],c)}</div>`});
}
function proposal(g,p){
  const data=g.sim.insight().region;
  const pair=Object.entries(data.peticiones).find(([,arr])=>arr.some(a=>a.id===p.id));
  const candidate=pair?.[1].find(a=>a.id===p.id);
  if(!candidate)return sheet('Petición atendida',blurb('La oferta ha cambiado. Consulta las peticiones actuales.'),{footer:btn('territory','Territorio','map-pinned','','wide')});
  const m=candidate;
  const geom=routeFocus(g,m);
  const from=nearestStation(g,m.lugar);
  const to=valid(m.hasta)?nearestStation(g,m.hasta):null;
  const freight=freightMission(m),nodes=freight?terminalsFor(g,m):[from,to];
  return sheet('Petición de servicio',`<article class="brief">
      ${g.photos.image(freight?'train-photos/253':'rescate/'+illustration({id:m.id,titulo:m.texto}),g.s.date,'','',true)}
      <small>${esc(pair[0])}</small><h3>${esc(m.texto)}</h3>
      <p>${esc(m.accion)}</p></article>
      <div>${sub(freight?'Puntos de carga':'Estaciones próximas')}
        ${nodes.filter(Boolean).map(n=>row('place',n.id,n.name,n.cargo?'Mercancías · ancho ibérico':g.cat.name(n.city||n.id,g.s),n.cargo?'container':'landmark')).join('')||blurb('La localidad necesita una estación nueva. Proyecta un trazado para dotarla de andenes.')}</div>
      ${m.enObra?blurb('Hay obras en el corredor. Puedes evaluar sus plazos en Obras.','hard-hat'):''}
      ${blurb('Esta sugerencia nace de la demanda de tu partida. Puedes trazar una vía o aprovechar las existentes si el material es compatible.','info')}`,
    {overline:'Territorio',...geom});
}
function platform(g){
  const d=g.sim.insight(),posts=d.dia({fecha:g.s.date},g.s.minute/60).mensajes;
  const sorted=posts.slice().sort((a,b)=>(b.fecha+b.hora).localeCompare(a.fecha+a.hora));
  return sheet('Mi compañía',`${heading('platform')}
    <div class="muro">${sub('Conversaciones de la red',stamp(posts.length))}
    ${sorted.map(m=>`<article class="platform-post">
      ${messageHeader(m)}<p>${esc(m.texto)}</p>
      <div>${valid(m.lugar)?btn('post-place','En el mapa','map-pin',m.id,'tiny ghost'):''}
        ${m.servicio&&g.sim.service(m.servicio)?btn('line',m.servicio,'route',m.servicio,'tiny ghost'):''}</div></article>`).join('')||
      empty('El andén está tranquilo','Aquí leerás reacciones cuando cambie la red.','message-circle')}</div>
    <small class="smallprint">Personajes ficticios. Sus comentarios reflejan los servicios, las obras y los cambios de población de la partida.</small>`);
}
function annual(g){
  const p=g.sim.insight(),d=p.estado(),a=d.informe,l=p.balance(),score=l.puntuacion;
  return sheet(a?'Anuario '+a.anio:'Balance de gestión',`
    ${a?`<div class="editorial"><small>Memoria anual de ten fe</small><h3>${esc(a.titular)}</h3>
      ${a.titulares.map(t=>`<p><b>${esc(t.titulo)}</b> ${esc(t.texto)}</p>`).join('')}</div>
      <div>${sub('Resultados',stamp(a.valoracion.calificacion))}
      ${a.cifras.map(c=>pair(c.nombre,c.texto+(c.cambio?' · '+c.cambio:''),signClass(c.sentido))).join('')}</div>
      <div>${sub('Nota del ejercicio',stamp(num(a.valoracion.nota,1)+' / 10'))}
        ${a.valoracion.notas.map(c=>`<div class="vote"><b>${esc(c.nombre)}</b>${ratio(c.nota/10,'',c.nombre)}<span>${num(c.nota,1)}</span></div>`).join('')}
        ${a.valoracion.texto.map(t=>`<p class="prose">${esc(t)}</p>`).join('')}</div>
      ${[a.pueblo,a.linea,a.patinazo].filter(Boolean).map(c=>`<article class="annual-item"><small>${esc(c.motivo||'Punto débil')}</small>
      <b>${esc(c.nombre||c.titulo)}</b><p>${esc(c.texto)}</p></article>`).join('')}`:blurb('El primer anuario saldrá cuando cierres un diciembre con al menos tres meses de partida. Puedes consultar tu puntuación desde hoy.','calendar-days')}
    <header class="rail-grade"><small>${esc(score.rango)} · ${num(score.total)} / 1.000</small><h3>${esc(l.estilo?.nombre||'La compañía')}</h3>
      <p>${esc(l.estilo?.lema||'')}</p>${ratio(score.total/1000,'','Balance de gestión')}</header>
    <div>${sub('Puntuación acumulada')}
      ${score.partes.map(v=>`<details><summary>${pair(v.nombre,v.puntos+' / '+v.maximo)}</summary><p class="smallprint">${esc(v.formula)}</p></details>`).join('')}</div>
    ${d.anios.length>1?`<div>${sub('Años anteriores')}${d.anios.slice().reverse().slice(0,20).map(y=>pair(String(y.anio),short(y.viajeros)+' viajeros · '+signed(y.resultado))).join('')}</div>`:''}`,
    {overline:g.s.name,footer:btn('achievements','Ver logros','medal','','wide')});
}
function achievements(g,p){
  const a=g.sim.insight().logros(),count=a.filter(x=>x.conseguido).length;
  return sheet('Logros',`<div>${sub('Colección',stamp(count+' / '+a.length))}${ratio(count/a.length,'','Colección')}</div>
    ${tabs('award-select',[['all','Todos'],['won','Conseguidos'],['next','Pendientes']],p.filter||'all')}
    <div class="vitrina">${a.filter(x=>p.filter==='won'?x.conseguido:p.filter==='next'?!x.conseguido:true).map(x=>
      `<article class="award-piece ${x.conseguido?'ganado':''}"><i>${icon(x.conseguido?'medal':x.secreto?'lock':'star',30)}</i>
        <div><b>${esc(x.nombre)}</b><p>${esc(x.texto||x.pista)}</p>
        ${x.conseguido?`<small>${fecha(x.conseguido)} · ${esc(x.dato)}</small>`:x.avance?ratio(x.avance,'',x.nombre):''}</div></article>`).join('')||
      empty('Aún no hay logros','Los logros se calculan al cerrar cada mes.','trophy')}</div>`,{overline:'Carrera'});
}
function town(g,page){
  const c=g.sim.insight().pueblo(page.id,true);
  if(!c)return sheet('Sin población censada',blurb('La simulación de población cubre los núcleos habitados del nomenclátor.','map-pin'));
  const delta=c.poblacion-c.base,id='in'+c.codigo;
  const station=nearestStation(g,[c.lon,c.lat],20);
  const links=c.destinos.map(target=>{
    const station2=nearestStation(g,target.lugar,20);
    const route=station&&station2&&station.id!==station2;
    const dest=closestTowns(g,[target.lugar])[0];
    const action=route?'propose-route':dest&&dest!==id?'example-work':'place';
    const where=route?[station.id,station2.id].join(','):action==='example-work'?[id,dest].join(','):id;
    const detail=(target.tren===null?'Sin enlace':travelTime(target.tren)+' en tren')+' · '+travelTime(target.coche)+' por carretera';
    return row(action,where,target.destino,detail,route?'route':dest?'train-track':'map-pin',target.trenesDia?stamp(target.trenesDia+'/día'):'');
  });
  return sheet(c.nombre,`<div class="metrics">${metric('Habitantes',num(c.poblacion),signed(delta,num)+' desde el inicio')}${metric('Tendencia',signed(c.anual,v=>num(v,2)+' %'),c.estado,signClass(c.anual))}</div>
    <div>${sub('Acceso al tren',stamp(c.acceso+' / 100'))}${ratio(c.acceso/100,'','Acceso al tren')}
      <p class="lead-career">${esc(c.texto)}</p></div>
    ${station?row('place',station.id,station.name,num(distance([c.lon,c.lat],coordinates(station)),1)+' km del núcleo','train-front'):''}
    ${links.length?`<div>${sub('Estudiar conexiones')}${links.join('')}</div>`:''}
    <p class="smallprint">La población de partida es la del nomenclátor. Las variaciones son una simulación anualizada. Los tiempos estimados hasta cada destino incluyen acceso y transbordos.</p>`,
    {overline:'Territorio',focus:{ids:[id]},fit:()=>g.atlas.fit([[c.lon,c.lat]],{maxScale:14}),footer:`<div class="actions even">${station?btn('new-line','Crear línea','route',station.id):''}${btn('build-from','Construir vía','train-track',id,'primary')}</div>`});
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
const filter=(g,id)=>{g.page.filter=id;g.render(false)};
export const panels={goals,campaign,direction,commissions,assignment,policies:measures,measure,territory,'request-line':proposal,platform,annual,achievements,town};
export const actions={
  'direction-tab':(g,id)=>g.open(id,'',{replace:true}),
  'propose-route':(g,id)=>newLine(g,id.split(',')),
  answer,'filter-policies':filter,'award-select':filter,
  'apply-policy':(g,id)=>{g.sim.policy(g.page.id,+id);g.changed()},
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
