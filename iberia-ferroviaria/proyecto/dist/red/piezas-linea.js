// Piezas de líneas y horarios: esquema de la red, malla espacio-tiempo, trenes de perfil y reglas.
import {esc,icon,num,clock,pad,color,short} from './ui.js';
import {obj} from './piezas.js';
import {STOCK,trainColor,colorFor} from './material.js';
import {MARCAS} from './rivales.js';
import {brandLogo} from '../brands.js';
import {perfil} from './perfiles.js';

// Tren de perfil, mirando a la derecha. Sin retrato se dibuja su silueta.
export const lateral=(id,fecha,cls='')=>{const u=perfil(id,fecha);return `<span class="ln-lateral ${cls}">${u?`<img src="${esc(u)}" alt="" decoding="async" draggable="false">`:silueta(id,fecha)}</span>`};
function silueta(id,fecha){
  const m=STOCK[id],c=m?trainColor(m,fecha):MARCAS[id]?.color||'#5b064b',carga=m?.freight,av=!m||m.speed>=200,cer=m?.local;
  const rueda=x=>`<circle cx="${x}" cy="39" r="3.6" fill="#2a1524"/><circle cx="${x}" cy="39" r="1.5" fill="#8d7a86"/>`;
  const bogie=x=>`<rect x="${x-10}" y="35" width="20" height="3" rx="1" fill="#2a1524"/>${rueda(x-6)}${rueda(x+6)}`;
  if(carga){
    const cajas=['#b5452c','#1f6f8b','#d8a24a','#5b064b','#1b7a4b','#7d3b2a'];
    return `<svg viewBox="0 0 480 44" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">${[0,1,2].map(k=>`<rect x="${4+k*124}" y="31" width="118" height="4" fill="#3a2433"/>${[0,1].map(j=>`<g transform="translate(${6+k*124+j*58} 11)"><rect width="55" height="20" rx="1" fill="${cajas[(k*2+j)%6]}"/><path d="M4 2v16M10 2v16M16 2v16M22 2v16M28 2v16M34 2v16M40 2v16M46 2v16M51 2v16" stroke="#0002" stroke-width="2"/></g>`).join('')}${bogie(22+k*124)}${bogie(104+k*124)}`).join('')}
      <path d="M378 34V12q0-5 5-5h80q7 0 9 6l4 14v7z" fill="${c}"/><path d="M452 11h9q4 0 5 3l2 8h-16z" fill="#1d1120"/><path d="M378 27h98v3h-98z" fill="#fbf4e6"/>${bogie(398)}${bogie(456)}</svg>`;
  }
  const caja=(x,w)=>`<rect x="${x}" y="9" width="${w}" height="26" rx="2" fill="#fbf7f1"/><rect x="${x}" y="25" width="${w}" height="5" fill="${c}"/><rect x="${x+12}" y="14" width="${w-24}" height="7" rx="2" fill="#251626"/><rect x="${x+4}" y="13" width="6" height="18" rx="1" fill="${c}"/>`;
  const cola=av?'M322 35V9h84q34 0 58 15 12 8 12 11z':cer?'M322 35V9h130q12 0 16 10l4 16z':'M322 35V9h112q22 0 32 13l6 13z';
  return `<svg viewBox="0 0 480 44" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">${caja(0,156)}${caja(161,156)}<path d="${cola}" fill="#fbf7f1"/><path d="M322 25h${av?146:148}l8 5H322z" fill="${c}"/><rect x="334" y="14" width="${av?60:98}" height="7" rx="2" fill="#251626"/>
    <path d="${av?'M408 12q22 2 38 11h-34q-4 0-4-4z':cer?'M444 12h7q8 0 11 8l1 4h-19z':'M430 12h6q14 1 22 11h-28z'}" fill="#251626"/>${[22,134,183,295,345,av?438:450].map(bogie).join('')}</svg>`;
}

// Dinero en corto, con signo y flecha.
export const mil=m=>!Number.isFinite(+m)?'-':(m>0?'+':'')+short(m*1e6,Math.abs(m)>=1?1:0);
export const tono=m=>m>0?'bien':m<0?'mal':'';
export const ganancia=(m,nombre='Resultado de un día')=>`<span class="ln-oro ${tono(m)}" title="${esc(nombre+': '+mil(m)+' €')}"><b>${esc(mil(m))} €</b>${m?`<svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="${m>0?'M6 1 11.5 10H.5z':'M6 11 .5 2h11z'}" fill="currentColor"/></svg>`:''}</span>`;
// Cifra con su nombre debajo.
export const cifra=(valor,nombre,{t='',o='',titulo='',accion='',id=''}={})=>{
  const d=`${o?obj(o,22):''}<b>${valor}</b><small>${esc(nombre)}</small>`;
  return accion?`<button type="button" class="ln-cifra ${t}" data-do="${accion}" data-id="${esc(id)}" title="${esc(titulo||nombre)}">${d}</button>`:`<span class="ln-cifra ${t}" title="${esc(titulo||nombre)}">${d}</span>`;
};
// Proporción: barra fina con su cifra.
export const barra=(n,nombre)=>{const v=Math.max(0,Math.min(1,n||0));return `<span class="ln-barra" role="img" aria-label="${esc(nombre+' '+Math.round(v*100)+' %')}" title="${esc(nombre)}"><i style="width:${(v*100).toFixed(0)}%"></i></span>`};

// Posición de cada parada en una recta: mitad por kilómetros, mitad repartidas, para que se lean todas.
export const escala=plan=>plan.stops.map((s,i,a)=>.45*i/Math.max(1,a.length-1)+.55*s.km/Math.max(.001,plan.km));
// Devuelve [tramo, fracción] tras un tiempo de viaje.
export function tramoEn(plan,transcurrido,vuelta){
  const t=Math.max(0,Math.min(plan.minutes,vuelta?plan.minutes-transcurrido:transcurrido)),s=plan.stops;
  for(let i=1;i<s.length;i++)if(t<=s[i].arrival){
    const a=s[i-1].departure;
    return [i-1,Math.max(0,Math.min(1,(t-a)/Math.max(.01,s[i].arrival-a)))];
  }
  return [s.length-2,1];
}
export const avanceEn=(plan,pasos,min,vuelta)=>{const [i,f]=tramoEn(plan,min,vuelta);return pasos[i]+(pasos[i+1]-pasos[i])*f};
// Trenes de una línea que ahora mismo están entre la primera y la última parada.
export const enMarcha=(g,id)=>[...g.sim.nights,...g.sim.today].filter(t=>t.service.id===id).map(t=>({t,min:g.s.minute+(t.age||0)-t.start-t.delay}))
  .filter(({t,min})=>min>=0&&min<=t.arrival-t.start);

// La semana en siete letras: las de servicio, macizas.
const SEMANA={all:[1,1,1,1,1,1,1],work:[1,1,1,1,1,0,0],rest:[0,0,0,0,0,1,1],fri:[0,0,0,0,1,0,1]};
export const semana=(k,nombre='')=>`<span class="ln-semana" role="img" aria-label="${esc(nombre)}" title="${esc(nombre)}">${(SEMANA[k]||SEMANA.all).map((v,i)=>`<i class="${v?'si':''}">${'LMXJVSD'[i]}</i>`).join('')}</span>`;

// Malla espacio-tiempo: las estaciones a la izquierda, las horas debajo y cada tren, una diagonal.
export function mallaLinea({plan,ida,vuelta,tinte,nombres,ahora=null,ids=null,vivos='',asas=null,borrador=false,junto=movil()?15:1700/Math.max(150,innerHeight-600)}){
  const y=escala(plan).map(v=>v*100),t0=Math.max(0,Math.floor((Math.min(...ida,...vuelta)-25)/60)*60),t1=Math.max(t0+360,Math.ceil((Math.max(...ida,...vuelta)+plan.minutes+15)/60)*60);
  const a=asas?0:t0,b=asas?Math.max(1440,t1):t1,x=t=>(t-a)/(b-a)*100,s=plan.stops,tot=plan.minutes;
  const d=(t,v)=>'M'+(v?[...s].reverse().map((q,i)=>[t+tot-q.departure,t+tot-q.arrival,y[s.length-1-i]]):s.map((q,i)=>[t+q.arrival,t+q.departure,y[i]])).flatMap(([p,q,h],i)=>i&&q>p&&i<s.length-1?[[p,h],[q,h]]:[[i?p:q,h]]).map(([t,h])=>(x(t)*10).toFixed(1)+' '+(h*10).toFixed(1)).join('L');
  const tren=(t,i,v)=>`<g class="ln-hilo ${v?'vuelta':'ida'}"${ids?` data-do="trip" data-id="${esc(ids(v,i))}"`:''}><title>${clock(t)}</title><path class="toque" d="${d(t,v)}"/><path d="${d(t,v)}"/></g>`;
  const paso=b-a>1080?180:b-a>600?120:60,horas=[];for(let h=Math.ceil(a/paso)*paso;h<=b;h+=paso)horas.push(h);
  let libre=-99;
  return {x,html:`<div class="ln-malla${borrador?' borrador':''}" style="--lin:${color(tinte)}"><div class="ln-estaciones">${s.map((q,i)=>{const fin=!i||i===s.length-1,cabe=fin||y[i]-libre>junto&&100-y[i]>junto;if(cabe)libre=y[i];
      const dentro=`<i></i>${cabe?`<b>${esc(nombres[i])}</b>`:''}`;return borrador?`<span class="${fin?'fin':''}" style="top:${y[i].toFixed(2)}%">${dentro}</span>`:`<button type="button" class="${fin?'fin':''}" style="top:${y[i].toFixed(2)}%" data-do="place" data-id="${esc(q.id)}" title="${esc(nombres[i])}" aria-label="${esc(nombres[i])}">${dentro}</button>`}).join('')}</div>
    <div class="ln-plano"><svg viewBox="0 0 1000 1000" preserveAspectRatio="none" role="img" aria-label="${esc(num(ida.length)+' salidas de ida y '+num(vuelta.length)+' de vuelta, de '+clock(ida[0])+' a '+clock(ida.at(-1)))}">
      ${horas.map(h=>`<path class="hora" d="M${(x(h)*10).toFixed(1)} 0V1000"/>`).join('')}${y.map(v=>`<path class="via" d="M0 ${(v*10).toFixed(1)}H1000"/>`).join('')}
      ${vuelta.map((t,i)=>tren(t,i,true)).join('')}${ida.map((t,i)=>tren(t,i,false)).join('')}</svg>
      <div class="ln-vivos" data-vivos>${ahora!==null?vivos||'':''}</div>${asas?['first','last'].map((k,i)=>`<span class="ln-asa" data-asa="${k}" style="left:${x(asas[i]).toFixed(2)}%"><i></i></span>`).join(''):''}</div>
    <div class="ln-eje">${horas.map(h=>`<span style="left:${x(h).toFixed(2)}%">${Math.floor(h/60)%24}</span>`).join('')}</div></div>`};
}

// Esquema de la red propia: tramos horizontales, verticales y a 45 grados, con las líneas en paralelo.
export function esquemaRed(lineas,W=600,H=470){
  const nudos=[],cerca=(a,b)=>Math.hypot((a[0]-b[0])*84,(a[1]-b[1])*111)<14,lin=lineas.filter(l=>l.paradas.length>1);
  for(const l of lin)l.n=l.paradas.map(p=>{let k=nudos.findIndex(n=>cerca(n.c,p.c));if(k<0)k=nudos.push({c:p.c,nombre:p.nombre,l:new Set(),fin:0})-1;nudos[k].l.add(l.id);return k});
  if(!nudos.length)return '';
  for(const l of lin){nudos[l.n[0]].fin++;nudos[l.n.at(-1)].fin++}
  const X=nudos.map(n=>n.c[0]*.77),Y=nudos.map(n=>-n.c[1]),x0=Math.min(...X),x1=Math.max(...X),y0=Math.min(...Y),y1=Math.max(...Y),mx=78,my=40;
  const a=(W-2*mx)/Math.max(.4,x1-x0),b=(H-2*my)/Math.max(.4,y1-y0),k=Math.min(a,b*1.4),v=Math.min(b,a*1.4),cx=(W-(x1-x0)*k)/2,cy=(H-(y1-y0)*v)/2,R=12;
  const usados=new Set();
  nudos.forEach((n,i)=>{let x=Math.round((cx+(X[i]-x0)*k)/R)*R,y=Math.round((cy+(Y[i]-y0)*v)/R)*R;while(usados.has(x+','+y))y+=R*2;usados.add(x+','+y);n.x=x;n.y=y});
  const codos=(a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,m=Math.min(Math.abs(dx),Math.abs(dy)),sx=Math.sign(dx),sy=Math.sign(dy),r=(Math.max(Math.abs(dx),Math.abs(dy))-m)/2,h=Math.abs(dx)>Math.abs(dy);
    const p=[[a.x,a.y],h?[a.x+sx*r,a.y]:[a.x,a.y+sy*r],h?[b.x-sx*r,b.y]:[b.x,b.y-sy*r],[b.x,b.y]];return p.filter((q,i)=>!i||Math.hypot(q[0]-p[i-1][0],q[1]-p[i-1][1])>.5)};
  // Las líneas que comparten tramo van en carriles contiguos.
  const tramos=new Map();
  for(const l of lin)for(let i=1;i<l.n.length;i++){const q=[l.n[i-1],l.n[i]].sort((a,b)=>a-b);if(q[0]===q[1])continue;const c=q.join('|');if(!tramos.has(c))tramos.set(c,[]);if(!tramos.get(c).includes(l.id))tramos.get(c).push(l.id)}
  const desplaza=(p,d)=>{if(!d)return p;const v=p.slice(1).map((q,i)=>{const a=q[0]-p[i][0],b=q[1]-p[i][1],r=Math.hypot(a,b)||1;return [-b/r,a/r]});
    return p.map((q,i)=>{const a=v[i-1]||v[i],b=v[i]||v[i-1],m=[a[0]+b[0],a[1]+b[1]],r=Math.hypot(...m)||1,c=Math.max(.5,(m[0]*a[0]+m[1]*a[1])/r);return [q[0]+m[0]/r*d/c,q[1]+m[1]/r*d/c]})};
  const puntos=[],rutas={};
  let trazos='';
  for(const l of lin){
    let d='';rutas[l.id]=[];
    for(let i=1;i<l.n.length;i++){
      const q=[l.n[i-1],l.n[i]].sort((a,b)=>a-b),c=tramos.get(q.join('|'));if(!c){rutas[l.id].push(null);continue}
      const p=desplaza(codos(nudos[q[0]],nudos[q[1]]),(c.indexOf(l.id)-(c.length-1)/2)*7.5);
      rutas[l.id].push(q[0]===l.n[i-1]?p:[...p].reverse());
      d+='M'+p.map(v=>v.map(n=>n.toFixed(1)).join(' ')).join('L');
      p.slice(1).forEach((b,j)=>{const a=p[j],n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/12));for(let f=0;f<=n;f++)puntos.push([a[0]+(b[0]-a[0])*f/n,a[1]+(b[1]-a[1])*f/n])});
    }
    trazos+=`<g class="ln-trazo${l.quieta?' quieta':''}" data-l="${esc(l.id)}" data-do="line" data-id="${esc(l.id)}"><title>${esc(l.nombre)}</title><path class="toque" d="${d}"/><path d="${d}" stroke="${color(l.color)}"/></g>`;
  }
  // Rótulos: primero los nudos importantes, en el hueco más limpio de los ocho de alrededor.
  const cajas=nudos.map(n=>[n.x-9,n.y-9,n.x+9,n.y+9]),choca=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
  const rotulos=[...nudos].sort((a,b)=>(b.l.size*3+b.fin*2)-(a.l.size*3+a.fin*2)).map(n=>{
    const grande=n.fin>0||n.l.size>2,px=grande?17:14.5,w=n.nombre.length*px*.56+4,h=px,g=13;let mejor=null;
    for(const [dx,dy,an] of [[g,0,'start'],[-g,0,'end'],[0,-g-h/2,'middle'],[0,g+h/2,'middle'],[g-2,-g,'start'],[g-2,g,'start'],[-g+2,-g,'end'],[-g+2,g,'end']]){
      const x=n.x+dx,y=n.y+dy,c=[an==='start'?x:an==='end'?x-w:x-w/2,y-h/2-1];c.push(c[0]+w,y+h/2+1);
      const coste=puntos.filter(p=>p[0]>c[0]-4&&p[0]<c[2]+4&&p[1]>c[1]-4&&p[1]<c[3]+4).length+40*cajas.filter((q,i)=>nudos[i]!==n&&choca(c,q)).length+(c[0]<0||c[2]>W||c[1]<0||c[3]>H?60:0);
      if(!mejor||coste<mejor.coste)mejor={coste,x,y,an,c};
    }
    if(mejor.coste>=40&&!grande)return '';
    cajas.push(mejor.c);
    return `<text class="${grande?'grande':''}" x="${mejor.x}" y="${(mejor.y+px*.35).toFixed(1)}" text-anchor="${mejor.an}" font-size="${px}">${esc(n.nombre)}</text>`;
  }).join('');
  return {rutas,svg:`<svg class="ln-red" viewBox="0 0 ${W} ${H}" role="group" aria-label="Esquema de la red">${trazos}<g class="ln-nudos">${nudos.map(n=>`<circle cx="${n.x}" cy="${n.y}" r="${n.l.size>1?8.5:n.fin?7:5}"/>`).join('')}</g><g class="ln-moviles" data-moviles></g><g class="ln-nombres">${rotulos}</g></svg>`};
}
// Punto a una fracción de una quebrada.
export function enRuta(p,f){
  const l=p.slice(1).map((q,i)=>Math.hypot(q[0]-p[i][0],q[1]-p[i][1]));let d=f*l.reduce((a,b)=>a+b,0);
  for(let i=0;i<l.length;i++){if(d<=l[i]||i===l.length-1){const k=l[i]?Math.min(1,d/l[i]):0;return [p[i][0]+(p[i+1][0]-p[i][0])*k,p[i][1]+(p[i+1][1]-p[i][1])*k]}d-=l[i]}
  return p[0];
}

// Regla graduada con una marca y su cifra. Por dentro es un control de rango normal.
export const regla=({min,max,paso=1,valor,datos,nombre,marcas='',id,texto=''})=>{
  const n=(valor-min)/Math.max(1e-6,max-min);
  return `<label class="ln-regla" style="--n:${n.toFixed(4)}"><span class="ln-escala" aria-hidden="true">${marcas}</span><span class="ln-marca" aria-hidden="true"><b>${esc(texto)}</b></span>
    <input type="range" min="${min}" max="${max}" step="${paso}" value="${valor}" ${datos} id="${id}" aria-label="${esc(nombre)}"></label>`;
};
export const corre=(el,texto)=>{
  const r=el.closest('.ln-regla');if(!r)return;
  r.style.setProperty('--n',((el.valueAsNumber-el.min)/Math.max(1e-6,el.max-el.min)).toFixed(4));
  const b=r.querySelector('.ln-marca b');if(b&&texto!==undefined)b.textContent=texto;
};
// Varias opciones y una elegida. lista: [id, contenido, nombre completo]
export const opciones=(accion,lista,actual,nombre='')=>`<div class="ln-opciones" role="group" aria-label="${esc(nombre)}">${lista.map(([id,dentro,t])=>`<button type="button" data-do="${accion}" data-id="${esc(id)}" aria-pressed="${String(id)===String(actual)}" title="${esc(t||dentro)}"${t?` aria-label="${esc(t)}"`:''}>${dentro}</button>`).join('')}</div>`;

// Sello de la compañía o del producto. Cada marca conserva su dibujo.
export function sello(r,nombre,fecha,modelo){
  if(r.rival)return `<span class="ln-sello rival" style="--c:${MARCAS[r.rival].color}" title="${esc(MARCAS[r.rival].nombre)}">${brandLogo(MARCAS[r.rival].nombre,{variant:'white',decorative:true})}</span>`;
  if(/^[A-Z]{1,2}\d{1,2}[a-zA-Z]?$/.test(nombre))return `<span class="ln-sello nucleo" title="Cercanías ${esc(nombre)}">${esc(nombre)}</span>`;
  return `<span class="ln-sello" style="--c:${colorFor(modelo,fecha)}" title="${esc(nombre)}">${esc(nombre)}</span>`;
}
export const dura=min=>!Number.isFinite(min)?'-':min<60?Math.round(min)+' min':Math.floor(Math.round(min)/60)+' h '+pad(Math.round(min)%60);
// Páginas: lo que no cabe espera en la hoja siguiente, nunca detrás de una barra.
export const hoja=(lista,porHoja,n=0)=>{const total=Math.max(1,Math.ceil(lista.length/porHoja)),i=Math.max(0,Math.min(total-1,n));return {total,i,trozo:lista.slice(i*porHoja,(i+1)*porHoja)}};
export const pasahojas=(accion,{total,i},cls='')=>total<2?'':`<nav class="ln-hojas ${cls}" aria-label="Hoja ${i+1} de ${total}"><button type="button" data-do="${accion}" data-id="${i-1}" aria-label="Anterior"${i?'':' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 3 6 12l10 9z"/></svg></button>
  ${total<=9?`<span aria-hidden="true">${Array.from({length:total},(_,k)=>`<i class="${k===i?'es':''}"></i>`).join('')}</span>`:total>40?'':`<b>${num(i+1)}<small>/${num(total)}</small></b>`}<button type="button" data-do="${accion}" data-id="${i+1}" aria-label="Siguiente"${i<total-1?'':' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3l10 9-10 9z"/></svg></button></nav>`;
export const movil=()=>innerWidth<=720;
