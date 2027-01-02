// Calendario: meses seguidos que se recorren desplazando, con obras, entregas y plazos dentro de cada día.
import {jobDate} from './obras.js';
import {STOCK} from './material.js';
import {addDays,daysBetween} from './catalogo.js';
import {nextMonth} from './partida.js';
import {esc,icon,date,initial,num} from './ui.js';

const ve=(id,dentro,cls='',mas='')=>`<button type="button" class="${cls}" data-do="tab-ve" data-id="${esc(id)}" ${mas}>${dentro}</button>`;
// Calendarios, cada uno con su color y lo que se abre desde él.
const TIPO={obra:['#2f6fd0','Obras'],entrega:['#1d8a55','Trenes'],plazo:['#d2591c','Encargos'],cierre:['#8a5a9c','Cuentas'],prensa:['#75757c','El Raíl']};
function citas(g){
  const {s,sim}=g,r=new Map(),pon=(d,x)=>{if(!d)return;(r.get(d)||r.set(d,[]).get(d)).push(x)},mail=sim.purpose.estado();
  const limpio=t=>String(t||'').replace(/\s+[–—]\s+/g,'-');
  for(const p of sim.public)pon(p.date,{k:'obra',t:limpio(p.name),n:'Inauguración',hace:'project',id:p.id});
  for(const j of sim.jobs)if(j.type!=='public'&&!j.done)pon(jobDate(s,j),{k:'obra',t:limpio(j.name),n:'Fin previsto de la obra',hace:'project',id:j.id});
  for(const o of s.orders)pon(o.due,{k:'entrega',t:(o.type==='maintenance'?'Revisión, ':'')+num(o.qty)+' × '+(STOCK[o.model]?.name||'tren'),n:o.type==='maintenance'?'Salen del taller':'Entrega de trenes',hace:'fleet'});
  for(const m of [mail.dilema,...mail.encargos].filter(Boolean))pon(m.hasta||nextMonth(s.date),{k:'plazo',t:m.titulo,n:m.fase==='curso'?'Plazo del encargo':'Último día para responder',hace:'tab-carta',id:m.id});
  for(const a of s.press){const l=r.get(a.date);if(!l?.some(x=>x.k==='prensa'))pon(a.date,{k:'prensa',t:a.title,n:'Publicado en El Raíl',hace:'read',id:a.id})}
  if(s.date<'2027-01-01')pon('2027-01-01',{k:'cierre',t:'Nueva imagen de ten fe',n:'Estreno de la marca'});
  return r;
}
const mes=(m,i)=>{const d=new Date(m+'-01T00:00Z');d.setUTCMonth(d.getUTCMonth()+i);return d.toISOString().slice(0,7)};
function pinta(g,v,t){
  const hoy=g.s.date,c=citas(g),dia=v.dia||hoy,cuantos=Math.min(60,3+Math.floor(((+v.n||18)-18)/18)*3),mini=t.lw<600,caben=mini?0:t.lh>t.lw?4:3;
  const dialogo=dia>hoy,dias=daysBetween(hoy,dia),suyas=c.get(dia)||[];
  const meses=Array.from({length:cuantos},(_,i)=>{
    const m=mes(hoy.slice(0,7),i),uno=m+'-01',hueco=(new Date(uno+'T00:00Z').getUTCDay()+6)%7,largo=daysBetween(uno,mes(m,1)+'-01');
    return `<section data-key="${m}"><h3>${esc(initial(date(uno,'month')))}</h3><div>${Array.from({length:hueco},()=>'<i></i>').join('')}${Array.from({length:largo},(_,k)=>{
      const d=addDays(uno,k),l=c.get(d)||[],ver=l.length>caben?caben-1:caben;
      return ve('dia='+d,`<b>${k+1}</b>${mini?l.slice(0,3).map(x=>`<u style="background:${TIPO[x.k][0]}"></u>`).join(''):l.slice(0,ver).map(x=>`<span style="--c:${TIPO[x.k][0]}">${esc(x.t)}</span>`).join('')+(l.length>ver?`<small>${l.length-ver} más</small>`:'')}`,(d===hoy?'hoy ':'')+(d<hoy?'ca-ido ':'')+((hueco+k)%7>4?'finde':''),`aria-pressed="${d===dia}" aria-label="${esc(date(d,'long')+(l.length?', '+l.map(x=>x.t).join(', '):''))}"`)}).join('')}</div></section>`}).join('');
  const salto=(d,n)=>ve('dia='+d,n,'',`aria-pressed="${d===dia}"`);
  return `<div class="tab-ca"><main><div class="ca-semana" aria-hidden="true">${['lun','mar','mié','jue','vie','sáb','dom'].map(x=>`<span>${x}</span>`).join('')}</div>
      <div class="ca-meses" data-sitio="meses" data-mas="${cuantos<60?1:''}">${meses}</div></main>
    <aside><header><b>${+dia.slice(8)}</b><div><strong>${esc(initial(date(dia,'week')))}</strong><small>${esc(date(dia,'month'))}</small></div></header>
      <ol>${suyas.map(x=>`<li style="--c:${TIPO[x.k][0]}"><button type="button" ${x.hace?`data-do="${x.hace}" data-id="${esc(x.id||'')}"`:'disabled'}><b>${esc(x.t)}</b><small>${esc(x.n)}</small></button></li>`).join('')||'<li class="nada">Sin citas</li>'}</ol>
      <footer><div>${salto(addDays(hoy,1),'Mañana')}${salto(addDays(hoy,7),'1 semana')}${salto(nextMonth(hoy),'1 mes')}</div>
        <input type="hidden" id="jump-to" value="${dialogo?dia:addDays(hoy,1)}"><button type="button" class="ca-va" data-do="jump"${dialogo?'':' disabled'}>${dialogo?(dias===1?'Avanzar a mañana':'Avanzar '+num(dias)+' días'):'Elige un día futuro'}</button></footer></aside></div>`;
}
export const vista={pinta,viva:5000};
