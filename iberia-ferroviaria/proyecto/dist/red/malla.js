import {departuresOf,timetableFor} from './horas.js';
import {coordinate} from './coordinacion.js';
import {clamp} from './geo.js';
import {shortName} from './catalogo.js';
import {$,esc,ib,btn,disabled,clock,readTime,num,signed,metric,signClass,options,notice,icon} from './ui.js';

const stamp=t=>clock(t)+(t>=1440?' +'+Math.floor(t/1440):t<0?' −'+Math.ceil(-t/1440):'');
const schedules=line=>({out:departuresOf(line,false).slice(),back:departuresOf(line,true).slice()});
const key=(back,i)=>(back?'b':'a')+i;
const slot=m=>m.back?'backSlots':'out';
const force=(m,start)=>clamp(Math.round(start),m.i?m[slot(m)][m.i-1]+3:0,(m[slot(m)][m.i+1]??1442)-3);
const time=m=>m[slot(m)][m.i];
const selection=m=>key(m.back,m.i);
const nameAt=(g,id)=>shortName(g.cat.name(id,g.s));
const newLine=m=>({...m.base,explicit:true,out:m.out,back:m.backSlots});
function calculate(g,m){
  m.line=g.sim.quote(newLine(m));
}
function graph(g,m){
  const l=m.line,p=l.plan,stop=p.stops;
  const mobile=innerWidth<580;
  const width=mobile?535:834,left=mobile?94:126,right=width-24,top=30;
  const height=Math.min(395,Math.max(mobile?185:154,stop.length*27+50)),bottom=height-22;
  const windowSize=m.zoom?Math.max(180,p.minutes+80):Math.max(1440,Math.ceil((Math.max(m.out.at(-1),m.backSlots.at(-1))+p.minutes)/60)*60);
  const from=m.zoom?Math.max(0,Math.floor((time(m)-(windowSize-p.minutes)/2)/30)*30):0;
  const end=from+windowSize;
  const x=t=>left+(t-from)/windowSize*(right-left);
  const y=km=>top+km/p.km*(bottom-top);
  const chart=[],labels=[],paths=[],times=[];
  const interval=m.zoom?(windowSize<300?30:60):(mobile?240:120);
  for(let t=Math.ceil(from/interval)*interval;t<=end;t+=interval){
    chart.push(`<line class="${t%1440?'':'midnight'}" x1="${x(t)}" y1="${top-8}" x2="${x(t)}" y2="${bottom+8}"/>`);
    labels.push(`<text x="${x(t)}" y="13" text-anchor="middle">${clock(t)}${t>=1440?'⁺':''}</text>`);
  }
  let last=-15;
  for(let i=0;i<stop.length;i++){
    const s=stop[i],cy=y(s.km),edge=!i||i===stop.length-1;
    chart.push(`<line x1="${left}" y1="${cy}" x2="${right}" y2="${cy}" class="${edge?'edge':''}"/>`);
    if(!edge&&(cy-last<15||bottom-cy<15))continue;
    last=cy;
    const label=nameAt(g,s.id).replace(/^Madrid\s*[-–·]\s*(Puerta de )?/,'').replace(/^Barcelona\s*[-–·]\s*/,''),limit=mobile?10:16;
    labels.push(`<text x="${left-12}" text-anchor="end" y="${cy+4}" class="${edge?'strong':''}"><title>${esc(label)}</title>${esc(label.length>limit?label.slice(0,limit-1)+'…':label)}</text>`);
  }
  for(const back of [false,true]){
    const table=timetableFor(l,back);
    departuresOf(l,back).forEach((t,i)=>{
      const id=key(back,i),active=id===selection(m);
      const text=(back?'Vuelta':'Ida')+' · '+stamp(t)+' → '+stamp(t+p.minutes);
      times.push([id,text]);
      if(t>end||t+p.minutes<from)return;
      const coords=table.map((s,j)=>({x:x(t+s.arrival),dep:x(t+s.departure),y:y(back?p.km-s.km:s.km)}));
      const d=coords.map(a=>`${a.x.toFixed(2)},${a.y.toFixed(2)} ${a.dep.toFixed(2)},${a.y.toFixed(2)}`).join(' ');
      const line=`<g class="run ${back?'back':''} ${active?'active':''}" data-slot="${id}" aria-label="${esc(text)}">
        <title>${esc(text)}</title><polyline points="${d}" class="string"/><polyline points="${d}" class="handle"/>
        ${active?coords.map((a,j)=>`<circle cx="${a.x}" cy="${a.y}" r="${j&&j<coords.length-1?2.9:4.7}"/>`).join(''):''}</g>`;
      if(active)paths.push(line);else paths.unshift(line);
    });
  }
  const shade=(a,b)=>a<end&&b>from?`<rect x="${x(Math.max(a,from))}" y="${top}" width="${x(Math.min(b,end))-x(Math.max(a,from))}" height="${bottom-top}" fill="#17344f" opacity=".045"/>`:'';
  const dim=[0,1440,2880].map(t=>shade(t-120,t+360)).join('');
  const now=g.s.minute;
  m.area={width,left,right,windowSize};
  return {times,content:`<svg id="mesh" aria-label="Gráfico de tiempo y distancia. Mueve las líneas para cambiar las salidas." viewBox="0 0 ${width} ${height}" role="img">
    <defs><clipPath id="gridclip"><rect x="${left-6}" y="${top-8}" width="${right-left+12}" height="${bottom-top+16}"/></clipPath></defs>
    ${dim}<g class="lines">${chart.join('')}</g>${labels.join('')}
    <g clip-path="url(#gridclip)">${paths.join('')}${now>from&&now<end?`<line x1="${x(now)}" y1="${top-10}" x2="${x(now)}" y2="${bottom+10}" class="present"/>`:''}</g>
    </svg>`};
}
function linked(g,m){
  const link=m.line.coordination?.items||[];
  const items=link.filter(r=>r.back===m.back&&r.i===m.i).sort((a,b)=>a.arrival-b.arrival);
  const times=timetableFor(m.line,m.back),t=time(m);
  const calls=times.map((s,j)=>`<li><b>${esc(nameAt(g,s.id))}</b><span>${j?stamp(s.arrival+t):'—'}</span><span>${j===times.length-1?'—':stamp(s.departure+t)}</span></li>`);
  const table=`<ul class="mesh-list"><li class="mesh-label"><b>Parada</b><span>Llegada</span><span>Salida</span></li>${calls.join('')}</ul>`;
  if(m.line.freight)return table;
  const list=items.map(o=>{
    const route=o.incoming?'De '+nameAt(g,o.origin):'Hacia '+nameAt(g,o.to);
    const day=['L','M','X','J','V','S','D'].filter((_,i)=>o.days&(1<<i)).join('');
    return `<li><b>${esc(nameAt(g,o.stop))}<small>${esc(route)} · ${esc(o.id)} · ${day}</small></b><span>${stamp(o.arrival)} → ${stamp(o.departure)}</span>
      <span class="${o.wait-o.minimum<3?'warn':'positive'}">${o.wait} min</span></li>`;
  });
  const links=list.length?`<ul class="mesh-list links"><li class="mesh-label"><b>Cambio en</b><span>Llegada y salida</span><span>Margen</span></li>${list.join('')}</ul>`:
    `<p class="smallprint">Esta salida no enlaza con otras líneas tuyas en menos de una hora. Prueba otro tren o ajusta la hora.</p>`;
  return `<div class="mesh-tables">${table}<div>${links}</div></div>`;
}
const count=l=>l.coordination?.items?.length||0;
function summary(g,m){
  const q=m.line,was=m.initial;
  const n=count(q),delta=n-count(was);
  const diff=q.stats.profit-was.stats.profit;
  const level=delta>0?'+'+delta:String(delta);
  const same=m.out.every((t,i)=>m.original.out[i]===t)&&m.backSlots.every((t,i)=>m.original.back[i]===t);
  const tip=q.blocked||m.message;
  const number=delta===0?'Sin cambios':level+' en la línea';
  const volume=q.freight?metric('Carga diaria',num(q.stats.tonnes)+' t'):metric('Enlaces posibles',num(n),number,delta?signClass(delta):'');
  return `<div class="mesh-metrics">
    ${volume}
    ${q.freight?'':metric('Demanda diaria',num(q.stats.potential),num(q.stats.passengers)+' con plaza')}
    ${metric('Trenes necesarios',num(q.need),q.rented?num(q.rented)+' en alquiler':'En propiedad')}
    ${metric('Resultado diario',signed(q.stats.profit),Math.abs(diff)<1e-8?'Sin cambios':signed(diff)+' de variación',signClass(q.stats.profit))}
    </div>
    ${tip?`<div role="status" class="mesh-state ${q.blocked?'warn':''}">${esc(tip)}</div>`:''}
    <div class="mesh-footer"><div class="actions">
      ${q.freight?'':btn('mesh-auto','Coordinar salidas','git-branch','','soft','title="Mover cada salida hasta media hora para facilitar las conexiones"')}
      ${ib('mesh-undo','Deshacer el último cambio','undo-2','','small',disabled(!m.undo.length))}
    </div>
    ${btn('mesh-apply','Aplicar al horario','check','','primary',disabled(!!q.blocked||same))}
    </div>`;
}
function display(g,m,first=false,focus=''){
  const {content,times}=graph(g,m);
  const title=nameAt(g,m.line.plan.stops[0].id)+' – '+nameAt(g,m.line.plan.stops.at(-1).id);
  const html=`<div class="mesh-view">
    <div class="mesh-head">
      <div class="mesh-legend"><b>${esc(title)}</b><span>Ida</span><span>Vuelta</span></div>
      ${btn('mesh-zoom',m.zoom?'Día completo':'Acercar','scan','','tiny')}
    </div>
    ${content}
    <div class="mesh-control">
      <select aria-label="Circulación para ajustar" id="mesh-train">${options(times,selection(m))}</select>
      <div>${ib('mesh-step','Adelantar cinco minutos','minus',-5,'small')}
        <input type="time" aria-label="Hora de salida del tren" id="mesh-time" lang="es-ES" value="${clock(time(m))}">
        ${ib('mesh-step','Retrasar cinco minutos','plus',5,'small')}</div>
    </div>
    <div class="mesh-stats">${summary(g,m)}</div>
    ${linked(g,m)}
    <small class="smallprint">Arrastra un tren o escribe su hora. ${m.line.freight?'':"Coordinar prueba desplazamientos de hasta 30 minutos y prefiere enlaces con holgura. Se exige la misma estación, días compatibles y entre 6 y 60 min para el cambio (10 min como mínimo en grandes estaciones). El cálculo de demanda pondera los días y la espera."} Las horas con +1 corresponden a la madrugada siguiente. Los cambios se guardan al confirmar la línea.</small>
    </div>`;
  if(first)g.modal('mesh','Malla horaria',html,'wide mesh-modal',{cancel:()=>{g.mesh=null}});
  else{
    const body=$('.mesh-modal .modal-body'),scroll=body.scrollTop;
    body.innerHTML=html;body.scrollTop=scroll;
    if(focus)$(focus,body)?.focus({preventScroll:true});
  }
  $('#mesh-time').onchange=e=>{
    const t=readTime(e.target.value);
    if(Number.isFinite(t))shift(g,m,t,'#mesh-time');
    else e.target.value=clock(time(m));
  };
  $('#mesh-train').onchange=e=>choose(g,m,e.target.value,'#mesh-train');
  const svg=$('#mesh');
  svg.onpointerdown=e=>{
    const el=e.target.closest('[data-slot]');
    if(!el||e.button!==0||!e.isPrimary)return;
    const rect=svg.getBoundingClientRect(),area=m.area;
    const pxPerMin=rect.width*(area.right-area.left)/area.width/area.windowSize;
    const k=el.dataset.slot;
    m.back=k[0]==='b';m.i=+k.slice(1);
    const start=time(m),x0=e.clientX;
    let t=start;
    svg.setPointerCapture(e.pointerId);
    svg.querySelector('.run.active')?.classList.remove('active');el.classList.add('active');
    el.parentElement.append(el);
    $('#mesh-train').value=k;$('#mesh-time').value=clock(t);
    svg.onpointermove=ev=>{
      if(ev.pointerId!==e.pointerId)return;
      const delta=ev.clientX-x0;
      t=force(m,start+(Math.abs(delta)>3?delta/pxPerMin:0));
      el.setAttribute('transform',`translate(${(t-start)*(area.right-area.left)/area.windowSize} 0)`);
      $('#mesh-time').value=clock(t);
    };
    svg.onpointerup=ev=>{if(ev.pointerId===e.pointerId)shift(g,m,t)};
    svg.onpointercancel=()=>display(g,m);
    e.preventDefault();
  };
}
function choose(g,m,k,focus=''){
  m.back=k[0]==='b';m.i=+k.slice(1);
  display(g,m,false,focus);
}
function history(m){
  m.undo.push({...schedules(m.line),i:m.i,way:m.back});
  if(m.undo.length>100)m.undo.shift();
}
function shift(g,m,t,focus=''){
  const to=force(m,t);
  m.message=to!==t?'Se ha respetado la separación mínima de tres minutos y el cambio de día.':'';
  if(time(m)!==to){
    history(m);m[slot(m)][m.i]=to;calculate(g,m);
  }
  display(g,m,false,focus);
}
export function meshButton(q,invalid){
  const n=count(q);
  const label=q.freight?'Mueve cada circulación en el gráfico':n?n+' enlaces posibles con tu red':'Ver el gráfico y buscar transbordos';
  return `<button type="button" class="mesh-btn" data-do="mesh-open" ${disabled(!!invalid||!!q.blocked||!q.plan.ok)}>
    ${icon('chart-line',21)}<span><b>Malla horaria</b><small>${esc(label)}</small></span>${icon('chevron-right',17)}
  </button>`;
}
export function meshActions(update){
  return {
    'mesh-open':g=>{
      const a=g.line,l=a.snapshot;
      if(a.invalid||l.blocked||!l.plan.ok)return;
      const m=g.mesh={initial:l,line:l,base:a.draft,out:departuresOf(l).slice(),backSlots:departuresOf(l,true).slice(),original:schedules(l),i:0,back:false,zoom:false,undo:[]};
      display(g,m,true);
    },
    'mesh-step':(g,id)=>shift(g,g.mesh,time(g.mesh)+Number(id),`[data-do="mesh-step"][data-id="${id}"]`),
    'mesh-zoom':g=>{const m=g.mesh;m.zoom=!m.zoom;display(g,m,false,'[data-do="mesh-zoom"]')},
    'mesh-auto':g=>{
      const m=g.mesh,q=coordinate(m.line,g.sim.ops.index);
      if(q.changes){
        history(m);
        const first=m.out.findIndex((t,i)=>t!==q.out[i]);
        m.back=first<0;m.i=first<0?m.backSlots.findIndex((t,i)=>t!==q.back[i]):first;
        m.out=q.out;m.backSlots=q.back;calculate(g,m);
      }
      m.message=q.changes?num(q.changes)+' '+(q.changes===1?'salida ajustada':'salidas ajustadas')+' · '+num(q.minutes/q.changes,1)+' min de cambio medio.':'Ningún ajuste de hasta 30 min mejora las conexiones.';
      display(g,m,false,'[data-do="mesh-auto"]');
    },
    'mesh-undo':g=>{
      const m=g.mesh,prev=m.undo.pop();if(!prev)return;
      m.out=prev.out;m.backSlots=prev.back;m.i=prev.i;m.back=prev.way;m.message='';
      calculate(g,m);display(g,m,false,'[data-do="mesh-undo"]');
    },
    'mesh-apply':g=>{
      const m=g.mesh;if(!m||m.line.blocked)return;
      const a=g.line;
      Object.assign(a.draft,{explicit:true,out:m.out,back:m.backSlots,count:m.out.length});
      a.invalid=false;g.dismiss();g.mesh=null;update(g);
      notice('Horas actualizadas. Confirma la línea para guardarlas.','ok');
    }
  };
}
