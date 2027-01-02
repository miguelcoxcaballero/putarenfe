// Piezas de líneas y horarios: esquema de la red, malla espacio-tiempo, trenes de perfil y reglas.
import {esc,icon,num,clock,pad,color,short} from './ui.js';
import {obj} from './piezas.js';
import {STOCK} from './material.js';
import {perfil,recorte} from './perfiles.js';
import {addDays,referenceDay} from './catalogo.js';
import {resolveStation,simulateTraffic} from '../estaciones/layout.js';
import {LETRA} from '../complementos/pantallas/adif.js';

// Las líneas con que empieza la partida repiten rojos y verdes. Aquí cada una lleva su color.
const TINTES=['#4b3fa8','#55801a','#8a5a00','#1f2f5c','#c23a7a','#00707a'];
const lab=c=>{const [r,g,b]=[1,3,5].map(i=>{const v=parseInt(c.slice(i,i+2),16)/255;return v>.04045?((v+.055)/1.055)**2.4:v/12.92}),
  l=Math.cbrt(.4122*r+.5363*g+.0515*b),m=Math.cbrt(.2119*r+.6807*g+.1074*b),s=Math.cbrt(.0883*r+.2817*g+.63*b);return [.2105*l+.7936*m-.0041*s,1.978*l-2.4286*m+.4506*s,.0259*l+.7828*m-.8087*s]};
const lejos=(a,b)=>{const p=lab(a),q=lab(b);return Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])};
let reparto={};
export function tinte(g,l){
  const L=g.s.services,k=L.map(x=>x.id+x.color+!!x.original).join();
  if(reparto.k!==k){
    reparto={k};const fijos=L.filter(x=>!x.original).map(x=>color(x.color)),hechos=[];
    for(const x of L){
      let c=color(x.color);
      if(x.original&&hechos.some(q=>lejos(q,c)<.09))c=TINTES.find(t=>[...hechos,...fijos].every(q=>lejos(q,t)>.09))||c;
      hechos.push(c);reparto[x.id]=c;
    }
  }
  return reparto[l.id]||color(l.color);
}

// La fecha que se enseña: la de la partida, aunque el horario sea el de su día tipo.
export const fechaDe=(g,day)=>{
  const f=g.cat.feed;
  for(const iso of [g.s.date,g.schedule?.fecha])if(iso&&referenceDay(iso,f)===day)return iso;
  for(let i=1;i<8;i++){const iso=addDays(g.s.date,i);if(referenceDay(iso,f)===day)return iso}
  return f.dates[day];
};

// Vía de cada tren: la del reparto de la partida, la del plano de su estación o, en las paradas
// sin plano, la de su mano (los números impares suben y los pares bajan).
const planos=new Map(),mano=r=>String(1+((parseInt(String(r.number).replace(/\D/g,''),10)||0)+1)%2);
export function ponVias(g,filas,listo){
  const por=new Map();
  for(const r of filas){
    if(r.platform)continue;
    const mia=(!r.day||r.day===g.s.date)&&g.sim?.slots?.byTrain.get(r.id)?.via?.[r.station];
    if(mia){r.platform=String(mia);continue}
    const plan=g.cat.plan(r.station,g.s);
    if(!plan){r.platform=mano(r);continue}
    if(!por.has(plan.id))por.set(plan.id,[]);por.get(plan.id).push(r);
  }
  for(const [id,rs] of por){
    let q=planos.get(id);
    const pon=()=>{
      if(q.plano)try{
        const hay=simulateTraffic(q.plano,{minute:g.s.minute,departures:rs.filter(r=>!r.llega).map(r=>({...r,de:r})),arrivals:rs.filter(r=>r.llega).map(r=>({...r,de:r}))});
        for(const r of hay)r.de.platform=String(r.platform||'');
      }catch{/* sin reparto, la de su mano */}
      for(const r of rs)r.platform||=mano(r);
      listo?.();
    };
    if(!q){planos.set(id,q={espera:[]});resolveStation({station:id}).then(r=>{q.plano=r.layout}).catch(()=>{}).finally(()=>{q.hecho=true;for(const f of q.espera)f();q.espera=[]})}
    if(q.hecho)pon();else q.espera.push(pon);
  }
  listo?.();
}

// Las paradas que no caben se enseñan por tandas, y cambia una sola fila cada vez.
const carteles=new Map();let ritmo=0,pincel;
export function reparteParadas(clave,filas,ancho){
  pincel||=document.createElement('canvas').getContext('2d');pincel.font='600 25px '+LETRA;
  for(const r of filas){
    const t=[[]];
    for(const s of r.stops||[]){const u=t.at(-1);if(u.length&&pincel.measureText([...u,s].map(q=>q.n??q).join(' · ')).width>ancho*.95)t.push([s]);else u.push(s)}
    r.tandas=t;r.tanda=0;r.stops=t[0];
  }
  carteles.set(clave,{filas,i:0});
  if(!ritmo&&!globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches)ritmo=setInterval(()=>{
    let hay=false;
    for(const [k,q] of carteles){
      if(!document.querySelector(`canvas[data-pantalla="${CSS.escape(k)}"]`)){carteles.delete(k);continue}
      hay=true;
      for(let n=0;n<q.filas.length;n++){const r=q.filas[q.i++%q.filas.length];if(r.tandas.length>1){r.tanda=(r.tanda+1)%r.tandas.length;r.stops=r.tandas[r.tanda];break}}
    }
    if(!hay){clearInterval(ritmo);ritmo=0}
  },2400);
  return filas;
}

// Tren de perfil sobre su vía, como en el parque. La serie que aún no tiene perfil enseña su foto de taller.
export const lateral=(g,id)=>{
  const fecha=g.s.date,m=STOCK[id],u=perfil(id,fecha),f=!u&&m?g.photos.url('train-photos/'+m.photo,fecha):'';
  return u||f?`<span class="ln-lateral ancho-${m?.gauge||'std'}${u?'':' foto'}"><img src="${esc(u||f)}" alt="" decoding="async" draggable="false"></span>`:'';
};

// El tren en tres cuartos. Las series con letrero frontal llevan en él su destino: esquinas del cristal
// en el recorte de 960 × 540, en el orden de las agujas del reloj.
const LETRERO={r465:[742,210,860,225,869,247,746,234],s446:[726,88,820,109,824,126,729,107],s450:[730,111,823,129,827,149,732,131],s440:[761,86,854,108,857,125,762,106],s449:[666,67,777,91,785,106,677,84],
  r599:[616,59,736,87,745,97,632,75],s452:[612,62,714,81,733,98,629,78],s2400:[789,86,878,106,880,125,789,105],s2700:[795,119,862,137,867,155,801,137],s3600:[769,101,887,132,891,148,772,119]};
export function retrato(g,id,destino=''){
  const src=recorte(id,g.s.date),m=STOCK[id];if(!src)return m?g.photos.image('train-photos/'+m.photo,g.s.date,m.name,'',true):'';
  const q=LETRERO[id];let cartel='';
  if(q){
    const [a,b,c,d,,,e,f]=q,w=Math.hypot(c-a,d-b),t=corto40(destino).toUpperCase();
    cartel=`<polygon points="${q.join(' ')}" fill="#15120f"/><g transform="matrix(${[(c-a)/w,(d-b)/w,(e-a)/20,(f-b)/20,a,b].map(v=>v.toFixed(4)).join(' ')})"><text x="${(w/2).toFixed(1)}" y="15.400" text-anchor="middle"${t.length>9?` textLength="${(w*.9).toFixed(1)}" lengthAdjust="spacingAndGlyphs"`:''}>${esc(t)}</text></g>`;
  }
  return `<svg class="ln-retrato" viewBox="0 0 960 540" preserveAspectRatio="xMaxYMid meet" role="img" aria-label="${esc(m?.name||'')}"><image href="${esc(src)}" width="960" height="540"/>${cartel}</svg>`;
}
// Nombre de una parada con el ancho que tiene su hueco: se abrevia como en los letreros, nunca se corta ni corre.
const ABREVIA=[[/[ -]María Zambrano/,''],[/ J\. Sorolla/,''],[/San Sebastián de los Reyes/,'S. S. Reyes'],[/^Madrid-Puerta de Atocha/,'Madrid-Pta. Atocha'],[/-El Soto$| de Guadarrama$|-Campus.*$/,''],[/^(?:Madrid|Barcelona|Sevilla|València)[- ](?=.{4})/,''],[/Aeropuerto/,'Aerop.'],[/Santa /,'Sta. '],[/Estaci[oó]n?(?: de(?:l)?)? /,''],[/ \(.*\)$/,'']];
export function encaja(nombre,ancho,px=41){
  pincel||=document.createElement('canvas').getContext('2d');pincel.font='500 '+px+'px '+LETRA;
  const cabe=t=>pincel.measureText(t).width<=ancho;let t=String(nombre||'');
  for(const [a,b] of ABREVIA){if(cabe(t))return t;t=t.replace(a,b)}
  while(!cabe(t)&&/.[- \/]/.test(t))t=t.replace(/[- \/]+[^- \/]*$/,'');
  return t;
}
const corto40=t=>String(t||'').replace(/^(Madrid|Barcelona|Sevilla)[- ](?=.{3})/,'').replace(/San Sebastián de los Reyes/,'S. S. Reyes').split(/ - | \(|, /)[0].slice(0,20).trim();
// Hueco del destino en los tablones, con y sin la píldora de Cercanías.
export const hueco=(r,compacta)=>compacta?r.local?316:398:r.local?690:766;
// Colores oficiales de las líneas de Cercanías y Retardies, los mismos de las pantallas.
const OFICIAL={C1:'#66a1d2',C2:'#008c4a',C3:'#8e1d67',C4:'#2a256a',C5:'#f0a01e',C6:'#d5313b',C7:'#c7332b',C8:'#7d8287',C9:'#a65e1a',C10:'#8fae1b',R1:'#66a1d2',R2:'#009640',R3:'#e63027',R4:'#e8941a',R5:'#00a0a8',R6:'#8a8d8f',R7:'#b06fae',R8:'#8b1a6b',R11:'#0063a7',R12:'#e0b400',R13:'#c93d8c',R14:'#6256a3',R15:'#96836a',R16:'#a5005a'};
export const oficial=linea=>OFICIAL[/^([CR])-?(\d{1,2})/i.exec(linea||'')?.slice(1,3).join('').toUpperCase()];

// Dinero en corto, con su signo.
export const mil=m=>!Number.isFinite(+m)?'-':(m>0?'+':'')+short(m*1e6,Math.abs(m)>=1?1:0);
export const euros=m=>{const t=mil(m);return t+(t.endsWith('M')?'€':' €')};
export const tono=m=>m>0?'bien':m<0?'mal':'';
export const ganancia=(m,nombre='Resultado de un día')=>`<span class="ln-oro ${tono(m)}" title="${esc(nombre+': '+euros(m))}"><b>${esc(euros(m))}</b></span>`;
// Cifra con su nombre debajo.
export const cifra=(valor,nombre,{t='',o='',titulo='',accion='',id=''}={})=>{
  const d=`${o?obj(o,22):''}<b>${valor}</b><small>${esc(nombre)}</small>`;
  return accion?`<button type="button" class="ln-cifra ${t}" data-do="${accion}" data-id="${esc(id)}" title="${esc(titulo||nombre)}">${d}</button>`:`<span class="ln-cifra ${t}" title="${esc(titulo||nombre)}">${d}</span>`;
};
// Proporción: barra fina con su cifra.
export const barra=(n,nombre)=>{const v=Math.max(0,Math.min(1,n||0));return `<span class="ln-barra" role="img" aria-label="${esc(nombre+' '+Math.round(v*100)+' %')}" title="${esc(nombre)}"><i style="width:${(v*100).toFixed(0)}%"></i></span>`};

// Posición de cada parada en una recta: parte por kilómetros y parte repartidas, para que se lean todas.
export const escala=plan=>plan.stops.map((s,i,a)=>.6*i/Math.max(1,a.length-1)+.4*s.km/Math.max(.001,plan.km));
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

// Altura de cada rótulo: si dos se tocan, se apartan lo justo; solo falta alguno si no caben todos.
function rotula(y,junto){
  const v=y.map((_,i)=>i);
  while(v.length>2&&(v.length-1)*junto>100){let k=1;for(let j=1;j<v.length-1;j++)if(y[v[j+1]]-y[v[j-1]]<y[v[k+1]]-y[v[k-1]])k=j;v.splice(k,1)}
  const p=v.map(i=>y[i]);
  for(let j=1;j<p.length;j++)p[j]=Math.max(p[j],p[j-1]+junto);
  p[p.length-1]=Math.min(p.at(-1),100);
  for(let j=p.length-2;j>0;j--)p[j]=Math.min(p[j],p[j+1]-junto);
  return y.map((_,i)=>{const j=v.indexOf(i);return j<0?null:p[j]});
}

// Malla espacio-tiempo: las estaciones a la izquierda, las horas debajo y cada tren, una diagonal.
export function mallaLinea({plan,ida,vuelta,tinte,nombres,ahora=null,ids=null,vivos='',asas=null,borrador=false,junto=movil()?15:1750/Math.max(130,innerHeight-630)}){
  const y=escala(plan).map(v=>v*100),rot=rotula(y,junto),t0=Math.max(0,Math.floor((Math.min(...ida,...vuelta)-25)/60)*60),t1=Math.max(t0+360,Math.ceil((Math.max(...ida,...vuelta)+plan.minutes+15)/60)*60);
  const a=asas?0:t0,b=asas?Math.max(1440,t1):t1,x=t=>(t-a)/(b-a)*100,s=plan.stops,tot=plan.minutes;
  const d=(t,v)=>'M'+(v?[...s].reverse().map((q,i)=>[t+tot-q.departure,t+tot-q.arrival,y[s.length-1-i]]):s.map((q,i)=>[t+q.arrival,t+q.departure,y[i]])).flatMap(([p,q,h],i)=>i&&q>p&&i<s.length-1?[[p,h],[q,h]]:[[i?p:q,h]]).map(([t,h])=>(x(t)*10).toFixed(1)+' '+(h*10).toFixed(1)).join('L');
  const tren=(t,i,v)=>`<g class="ln-hilo ${v?'vuelta':'ida'}"${ids?` data-do="trip" data-id="${esc(ids(v,i))}"`:''}><title>${clock(t)}</title><path class="toque" d="${d(t,v)}"/><path d="${d(t,v)}"/></g>`;
  const paso=b-a>1080?180:b-a>600?120:60,horas=[];for(let h=Math.ceil(a/paso)*paso;h<=b;h+=paso)horas.push(h);
  return {x,html:`<div class="ln-malla${borrador?' borrador':''}" style="--lin:${color(tinte)}"><div class="ln-estaciones">${s.map((q,i)=>{const fin=!i||i===s.length-1,cabe=rot[i]!==null;
      const dentro=`<i></i>${cabe?`<b${Math.abs(rot[i]-y[i])>.05?` style="--d:${(rot[i]-y[i]).toFixed(2)}"`:''}>${esc(nombres[i])}</b>`:''}`;return borrador?`<span class="${fin?'fin':''}" style="top:${y[i].toFixed(2)}%">${dentro}</span>`:`<button type="button" class="${fin?'fin':''}" style="top:${y[i].toFixed(2)}%" data-do="place" data-id="${esc(q.id)}" title="${esc(nombres[i])}" aria-label="${esc(nombres[i])}">${dentro}</button>`}).join('')}</div>
    <div class="ln-plano"><svg viewBox="0 0 1000 1000" preserveAspectRatio="none" role="img" aria-label="${esc(num(ida.length)+' salidas de ida y '+num(vuelta.length)+' de vuelta, de '+clock(ida[0])+' a '+clock(ida.at(-1)))}">
      ${horas.map(h=>`<path class="hora" d="M${(x(h)*10).toFixed(1)} 0V1000"/>`).join('')}${y.map(v=>`<path class="via" d="M0 ${(v*10).toFixed(1)}H1000"/>`).join('')}
      ${vuelta.map((t,i)=>tren(t,i,true)).join('')}${ida.map((t,i)=>tren(t,i,false)).join('')}</svg>
      <div class="ln-vivos" data-vivos>${ahora!==null?vivos||'':''}</div>${asas?['first','last'].map((k,i)=>`<span class="ln-asa" data-asa="${k}" style="left:${x(asas[i]).toFixed(2)}%"><i></i></span>`).join(''):''}</div>
    <div class="ln-clave" aria-hidden="true"><span>Ida</span><span>Vuelta</span></div><div class="ln-eje">${horas.map(h=>`<span style="left:${x(h).toFixed(2)}%">${Math.floor(h/60)%24}</span>`).join('')}</div></div>`};
}

// Esquema de la red propia: tramos horizontales, verticales y a 45 grados, con las líneas en paralelo.
export function esquemaRed(lineas,W=600,H=470,letra=[19,16]){
  const nudos=[],cerca=(a,b)=>Math.hypot((a[0]-b[0])*84,(a[1]-b[1])*111)<14,lin=lineas.filter(l=>l.paradas.length>1);
  for(const l of lin)l.n=l.paradas.map(p=>{let k=nudos.findIndex(n=>cerca(n.c,p.c));if(k<0)k=nudos.push({c:p.c,nombre:p.nombre,l:new Set(),fin:0})-1;nudos[k].l.add(l.id);return k});
  if(!nudos.length)return '';
  for(const l of lin){nudos[l.n[0]].fin++;nudos[l.n.at(-1)].fin++}
  const X=nudos.map(n=>n.c[0]*.77),Y=nudos.map(n=>-n.c[1]),x0=Math.min(...X),x1=Math.max(...X),y0=Math.min(...Y),y1=Math.max(...Y),mx=W*.13,my=Math.min(48,H*.11);
  const a=(W-2*mx)/Math.max(.4,x1-x0),b=(H-2*my)/Math.max(.4,y1-y0),k=Math.min(a,b*1.5),v=Math.min(b,a*1.35),cx=(W-(x1-x0)*k)/2,cy=(H-(y1-y0)*v)/2,R=12;
  // Las cabeceras y los enlaces se colocan en el mapa. Las paradas de en medio se reparten luego por su tramo.
  const usados=[],aire=H<300?50:62,mayor=n=>n.fin>0||n.l.size>1;
  nudos.map((n,i)=>[n,i]).filter(([n])=>mayor(n)).sort((a,b)=>b[0].fin-a[0].fin||b[0].l.size-a[0].l.size).forEach(([n,i])=>{
    const rx=cx+(X[i]-x0)*k,ry=cy+(Y[i]-y0)*v,toca=q=>Math.hypot(q.x-n.x,q.y-n.y)<aire;n.x=Math.round(rx/R)*R;n.y=Math.round(ry/R)*R;
    // Dos cabeceras pegadas se separan en el rumbo que llevan en el mapa.
    const pega=usados.find(toca);if(pega){const r=Math.round(Math.atan2(ry-pega.y,rx-pega.x)/(Math.PI/4))*Math.PI/4,a=Math.round(Math.cos(r)),b=Math.round(Math.sin(r));for(let j=0;j<12&&usados.some(toca);j++){n.x+=a*R;n.y+=b*R}}
    usados.push(n)});
  const alto=Math.max(...usados.map(n=>n.y))+18,arriba=Math.min(0,Math.min(...usados.map(n=>n.y))-18);H=Math.max(H,alto);
  const codos=(a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,m=Math.min(Math.abs(dx),Math.abs(dy)),sx=Math.sign(dx),sy=Math.sign(dy),r=(Math.max(Math.abs(dx),Math.abs(dy))-m)/2,h=Math.abs(dx)>Math.abs(dy);
    const p=[[a.x,a.y],h?[a.x+sx*r,a.y]:[a.x,a.y+sy*r],h?[b.x-sx*r,b.y]:[b.x,b.y-sy*r],[b.x,b.y]];return p.filter((q,i)=>!i||Math.hypot(q[0]-p[i-1][0],q[1]-p[i-1][1])>.5)};
  // Las líneas que comparten tramo van en carriles contiguos.
  const tramos=new Map(),grandes=l=>l.n.map((_,i)=>i).filter(i=>mayor(nudos[l.n[i]])),par=(a,b)=>[a,b].sort((a,b)=>a-b);
  for(const l of lin)grandes(l).forEach((i,j,t)=>{if(!j)return;const q=par(l.n[t[j-1]],l.n[i]),c=q.join('|');if(q[0]===q[1])return;if(!tramos.has(c))tramos.set(c,[]);if(!tramos.get(c).includes(l.id))tramos.get(c).push(l.id)});
  const trozo=(p,a,b)=>{const s=[0];p.slice(1).forEach((q,i)=>s.push(s[i]+Math.hypot(q[0]-p[i][0],q[1]-p[i][1])));const L=s.at(-1)||1;return [enRuta(p,a),...p.filter((_,i)=>s[i]/L>a+.001&&s[i]/L<b-.001),enRuta(p,b)]};
  const desplaza=(p,d)=>{if(!d)return p;const v=p.slice(1).map((q,i)=>{const a=q[0]-p[i][0],b=q[1]-p[i][1],r=Math.hypot(a,b)||1;return [-b/r,a/r]});
    return p.map((q,i)=>{const a=v[i-1]||v[i],b=v[i]||v[i-1],m=[a[0]+b[0],a[1]+b[1]],r=Math.hypot(...m)||1,c=Math.max(.5,(m[0]*a[0]+m[1]*a[1])/r);return [q[0]+m[0]/r*d/c,q[1]+m[1]/r*d/c]})};
  const puntos=[],rutas={};
  let trazos='';
  for(const l of lin){
    let d='';rutas[l.id]=[];
    const t=grandes(l);
    for(let j=1;j<t.length;j++){
      const u=t[j-1],w=t[j],q=par(l.n[u],l.n[w]),c=tramos.get(q.join('|'));if(!c){for(let i=u;i<w;i++)rutas[l.id].push(null);continue}
      let p=desplaza(codos(nudos[q[0]],nudos[q[1]]),(c.indexOf(l.id)-(c.length-1)/2)*7.5);if(q[0]!==l.n[u])p=[...p].reverse();
      const lejos=[0];for(let i=u+1;i<=w;i++)lejos.push(lejos.at(-1)+Math.hypot(X[l.n[i]]-X[l.n[i-1]],Y[l.n[i]]-Y[l.n[i-1]]));
      const f=lejos.map((v,i)=>.5*i/(w-u)+.5*v/(lejos.at(-1)||1));
      for(let i=1;i<f.length;i++){rutas[l.id].push(trozo(p,f[i-1],f[i]));if(i<f.length-1)[nudos[l.n[u+i]].x,nudos[l.n[u+i]].y]=enRuta(p,f[i])}
      d+='M'+p.map(v=>v.map(n=>n.toFixed(1)).join(' ')).join('L');
      p.slice(1).forEach((b,j)=>{const a=p[j],n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/12));for(let f=0;f<=n*2;f++)puntos.push([a[0]+(b[0]-a[0])*f/n/2,a[1]+(b[1]-a[1])*f/n/2])});
    }
    trazos+=`<g class="ln-trazo${l.quieta?' quieta':''}" data-l="${esc(l.id)}" data-do="line" data-id="${esc(l.id)}"><title>${esc(l.nombre)}</title><path class="toque" d="${d}"/><path d="${d}" stroke="${color(l.color)}"/></g>`;
  }
  // Rótulos: primero los nudos importantes, en el hueco más limpio de alrededor. Se repasan dos veces
  // más para que los primeros se aparten de los que llegaron después.
  const vecinos=nudos.map(n=>n.l.size>1?[n.x-26,n.y-22,n.x+26,n.y+22]:[n.x-12,n.y-10,n.x+12,n.y+10]),marcas=nudos.map(n=>[n.x-9,n.y-9,n.x+9,n.y+9]),choca=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1],puestos=new Map();
  const orden=[...nudos].sort((a,b)=>(b.l.size*3+b.fin*2)-(a.l.size*3+a.fin*2));
  for(let vez=0;vez<5;vez++)for(const n of orden){
    const grande=n.fin>0||n.l.size>2,px=letra[grande?0:1],w=n.nombre.length*px*.58+4,h=px,g=13,d=h/2+7;let mejor=null;
    for(const [dx,dy,an] of [[g,0,'start'],[-g,0,'end'],[0,-g-h/2,'middle'],[0,g+h/2,'middle'],[g-5,-d,'start'],[g-5,d,'start'],[-g+5,-d,'end'],[-g+5,d,'end'],[g+10,0,'start'],[-g-10,0,'end'],[g+4,-g-10,'start'],[g+4,g+10,'start'],[-g-4,-g-10,'end'],[-g-4,g+10,'end'],[0,-g-12-h/2,'middle'],[0,g+12+h/2,'middle']]){
      const x=n.x+dx,y=n.y+dy,c=[an==='start'?x:an==='end'?x-w:x-w/2,y-h/2-1];c.push(c[0]+w,y+h/2+1);
      let coste=2.5*puntos.filter(p=>p[0]>c[0]-4&&p[0]<c[2]+4&&p[1]>c[1]-4&&p[1]<c[3]+4).length+40*marcas.filter((q,i)=>nudos[i]!==n&&choca(c,q)).length+34*vecinos.filter((q,i)=>nudos[i]!==n&&choca(c,q)).length+(c[0]<0||c[2]>W||c[1]<arriba||c[3]>H?90:0);
      for(const [m,q] of puestos)if(m!==n&&choca(c,q.c))coste+=q.grande||!grande?60:6;
      if(!mejor||coste<mejor.coste)mejor={coste,x,y,an,c,px,grande};
    }
    puestos.set(n,mejor);
  }
  const rotulos=[...puestos].filter(([n,q])=>q.grande||q.coste<60&&!vecinos.some((v,i)=>nudos[i]!==n&&nudos[i].l.size>2&&choca(q.c,v))).map(([n,q])=>`<text class="${q.grande?'grande':''}" x="${q.x}" y="${(q.y+q.px*.35).toFixed(1)}" text-anchor="${q.an}" font-size="${q.px}">${esc(n.nombre)}</text>`).join('');
  return {rutas,svg:`<svg class="ln-red" viewBox="0 ${arriba} ${W} ${H-arriba}" role="group" aria-label="Esquema de la red">${trazos}<g class="ln-nudos">${nudos.map(n=>`<circle cx="${n.x}" cy="${n.y}" r="${n.l.size>1?8.5:n.fin?7:5}"/>`).join('')}</g><g class="ln-moviles" data-moviles></g><g class="ln-nombres">${rotulos}</g></svg>`};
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

export const dura=min=>!Number.isFinite(min)?'-':min<60?Math.round(min)+' min':Math.floor(Math.round(min)/60)+' h '+pad(Math.round(min)%60);
// Páginas: lo que no cabe espera en la hoja siguiente, nunca detrás de una barra.
export const hoja=(lista,porHoja,n=0)=>{const total=Math.max(1,Math.ceil(lista.length/porHoja)),i=Math.max(0,Math.min(total-1,n));return {total,i,trozo:lista.slice(i*porHoja,(i+1)*porHoja)}};
export const pasahojas=(accion,{total,i},cls='')=>total<2?'':`<nav class="ln-hojas ${cls}" aria-label="Hoja ${i+1} de ${total}"><button type="button" data-do="${accion}" data-id="${i-1}" aria-label="Anterior"${i?'':' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 3 6 12l10 9z"/></svg></button>
  ${total<=9?`<span aria-hidden="true">${Array.from({length:total},(_,k)=>`<i class="${k===i?'es':''}"></i>`).join('')}</span>`:total>40?'':`<b>${num(i+1)}<small>/${num(total)}</small></b>`}<button type="button" data-do="${accion}" data-id="${i+1}" aria-label="Siguiente"${i<total-1?'':' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3l10 9-10 9z"/></svg></button></nav>`;
export const movil=()=>innerWidth<=720;
// Un lienzo nuevo nace negro hasta el siguiente cuadro. Al actualizar se conserva el que ya estaba pintado.
const LIENZO='canvas[data-pantalla]';
export function mideLienzos(viejo,nuevo){
  for(const c of nuevo.querySelectorAll(LIENZO)){
    const o=[...viejo.querySelectorAll(LIENZO)].find(o=>o.dataset.pantalla===c.dataset.pantalla);
    if(o){c.setAttribute('width',o.width);c.setAttribute('height',o.height)}
  }
}
export function repinta(g,...args){
  const antes=new Map([...document.querySelectorAll('#sheet '+LIENZO)].map(c=>[c.dataset.pantalla,c]));
  g.render(...args);
  for(const c of document.querySelectorAll('#sheet '+LIENZO)){
    const o=antes.get(c.dataset.pantalla);
    if(o&&!o.isConnected){o.setAttribute('aria-label',c.getAttribute('aria-label')||'');c.replaceWith(o)}
  }
}
