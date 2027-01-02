// Informe de obra: una ficha técnica a dos columnas con una pestaña por apartado.
import {FASES,NOMBRE_FASE} from './obras.js';
import {esc,gaugeKind,gaugeColors,gaugeNames} from './layout.js';
export const APARTADOS=[['portada','Resumen'],['fases','Fases'],['vias','Vías'],['datos','Datos'],['fuentes','Fuentes']];
const corta={antes:'Antes',durante:'Durante',despues:'Después'},mes=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const fecha=iso=>{const [a,m]=iso.split('-');return mes[m-1]+' '+a};

// Planta de vías y andenes, con el norte de la estación a la izquierda y una franja por nivel.
export function esquemaVias(plano,futuro){
  const W=860,izq=86,niveles=[...plano.levels].sort((a,b)=>b.y-a.y);
  const zs=plano.platforms.flatMap(p=>[p.z-p.d/2,p.z+p.d/2]),z0=Math.min(...zs)-45,z1=Math.max(...zs)+45,Z=z=>izq+Math.max(0,Math.min(1,(z-z0)/(z1-z0)))*(W-izq-10);
  const usados=new Set();let y=0,o='';
  for(const l of niveles){
    const vias=plano.tracks.filter(t=>t.level===l.id),esperan=(futuro?.tracks||[]).filter(t=>t.level===l.id&&!plano.tracks.some(q=>q.level===t.level&&Math.abs(q.x-t.x)<2.6)&&t.nueva!==false);
    const todas=[...vias,...esperan];if(!todas.length)continue;
    const and=plano.platforms.filter(p=>p.level===l.id),xs=[...todas.map(t=>t.x),...and.flatMap(p=>[p.x-p.w/2,p.x+p.w/2])],a=Math.min(...xs),b=Math.max(...xs);
    const k=Math.min(8,Math.max(2.4,(niveles.length>1&&niveles.filter(q=>plano.tracks.some(t=>t.level===q.id)).length+(futuro?1:0)>1?200:360)/Math.max(1,b-a))),alto=Math.max(26,(b-a)*k),Y=x=>y+30+(x-a)*k;
    o+=`<text x="4" y="${y+13}" class="nivel">${esc(l.y<-1?'Bajo tierra':l.y>3?'Nivel superior':'En superficie')}</text>`;
    for(const p of and)o+=`<rect x="${Z(p.z-p.d/2).toFixed(1)}" y="${Y(p.x-p.w/2).toFixed(1)}" width="${(Z(p.z+p.d/2)-Z(p.z-p.d/2)).toFixed(1)}" height="${Math.max(3,p.w*k).toFixed(1)}" rx="2" class="anden"/>`;
    const puesto=[-99,-99,-99];
    for(const t of [...todas].sort((p,q)=>p.x-q.x)){
      const c=gaugeKind(t),nueva=esperan.includes(t);usados.add(c);
      o+=`<path d="M${Z(t.z0).toFixed(1)} ${Y(t.x).toFixed(1)}H${Z(t.z1).toFixed(1)}" stroke="${gaugeColors[c]}" ${nueva?'class="nueva"':''}/>`;
      // El número va a la izquierda de su vía; si pisa al anterior, en otra columna.
      if(!nueva){const v=Y(t.x),q=Math.max(0,puesto.findIndex(u=>v-u>=21));puesto[q]=v;const X=Z(t.z0)-16-q*29;
        o+=`<path d="M${X.toFixed(1)} ${v.toFixed(1)}H${Z(t.z0).toFixed(1)}" stroke="${gaugeColors[c]}" class="guia"/><rect x="${(X-13).toFixed(1)}" y="${(v-10).toFixed(1)}" width="26" height="20" rx="2" fill="${gaugeColors[c]}"/><text x="${X.toFixed(1)}" y="${(v+6).toFixed(1)}" class="num">${esc(t.n)}</text>`}
    }
    y+=alto+46;
  }
  const esperan=o.includes('class="nueva"');
  return `<div class="esquema-caja"><svg class="esquema" viewBox="0 0 ${W} ${Math.ceil(y)}" role="img" aria-label="Esquema de vías y andenes">${o}</svg></div>
    <ul class="leyenda">${['std','ib','mixto','met'].filter(k=>usados.has(k)).map(k=>`<li><i style="background:${gaugeColors[k]}"></i>${gaugeNames[k]}</li>`).join('')}${esperan?'<li><i class="puntos"></i>En construcción</li>':''}<li><i class="gris"></i>Andén</li></ul>`;
}

const mesN=iso=>{const [a,m,d]=iso.split('-').map(Number);return a*12+m-1+(d||1)/31};
const miles=n=>Math.round(n).toLocaleString('es-ES');

// Plan de obra: cada fase es una barra, cada hito un rombo y hoy, una raya roja.
function planObra(o,dia){
  const hay=FASES.filter(k=>o.fases[k]),H=[...o.hitos].sort((a,b)=>a[0]<b[0]?-1:1),hoy=mesN(dia);
  const desde=o.fases.durante?.desde||H[0][0],fin=o.fases.despues?.desde||H.at(-1)[0];
  const a0=Math.max(Math.floor(Math.min(mesN(H[0][0]),mesN(desde)-18)/12),Math.floor(mesN(desde)/12)-5),a1=Math.ceil((Math.max(mesN(H.at(-1)[0]),mesN(fin),hoy)+3)/12);
  const W=620,izq=innerWidth<820?108:76,X=m=>izq+(m/12-a0)/(a1-a0)*(W-izq-12),paso=Math.max(1,Math.ceil((a1-a0)/9));let g='';
  for(let a=a0;a<=a1;a+=paso)g+=`<path d="M${X(a*12).toFixed(1)} 24V${92+hay.length*46}" class="anyo"/>${a<a1?`<text x="${(X(a*12)+4).toFixed(1)}" y="17">${a}</text>`:''}`;
  const tramo={antes:[a0*12,mesN(desde)],durante:[mesN(desde),mesN(fin)],despues:[mesN(fin),a1*12]};
  hay.forEach((k,i)=>{
    const [x,y]=tramo[k].map(X),Y=40+i*46,hecho=Math.min(y,X(hoy));
    g+=`<text x="0" y="${Y+19}" class="fila">${corta[k]}</text><rect x="${x.toFixed(1)}" y="${Y}" width="${Math.max(2,y-x).toFixed(1)}" height="28" class="previsto"/>`;
    if(hecho>x)g+=`<rect x="${x.toFixed(1)}" y="${Y}" width="${(hecho-x).toFixed(1)}" height="28" class="hecho"/>`;
  });
  const Y=70+hay.length*46;g+=`<text x="0" y="${Y+5}" class="fila">Hitos</text>`;
  H.forEach(([d],i)=>{if(mesN(d)<a0*12)return;const x=X(mesN(d)).toFixed(1);g+=`<path d="M${x} ${Y-6}l6 6-6 6-6-6z" class="${d<=dia?'rombo':'rombo vacio'}"/><text x="${x}" y="${Y+21}" class="num">${i+1}</text>`});
  g+=`<path d="M${X(hoy).toFixed(1)} 22V${Y-6}" class="hoy"/><text x="${(X(hoy)+6).toFixed(1)}" y="36" class="hoy">Hoy</text>`;
  return `<div class="esquema-caja"><svg class="plan-obra" viewBox="0 -2 ${W} ${Y+30}" role="img" aria-label="Plan de obra por años">${g}</svg></div>`;
}
// Cuántas vías de cada ancho, arriba y abajo, y metros de andén en cada fase.
function cuadroVias(layout,hay,aqui){
  const P=Object.fromEntries(hay.map(k=>[k,layout.planoDe(k)])),filas=[];
  const cuenta=(k,f)=>P[k].tracks.filter(t=>t.passenger!==false&&!t.projected&&f(t)).length;
  for(const c of ['std','ib','mixto','met'])if(hay.some(k=>cuenta(k,t=>gaugeKind(t)===c)))filas.push([`<i style="background:${gaugeColors[c]}"></i>${gaugeNames[c]}`,hay.map(k=>cuenta(k,t=>gaugeKind(t)===c))]);
  const y=k=>Object.fromEntries(P[k].levels.map(l=>[l.id,l.y]));
  if(hay.some(k=>cuenta(k,t=>y(k)[t.level]<-1)))filas.push(['Bajo tierra',hay.map(k=>cuenta(k,t=>y(k)[t.level]<-1))]);
  filas.push(['<b>Vías con andén</b>',hay.map(k=>`<b>${cuenta(k,()=>true)}</b>`)],['Andenes',hay.map(k=>P[k].platforms.length)],['Andén más largo',hay.map(k=>miles(Math.max(0,...P[k].platforms.map(p=>p.d)))+' m')]);
  return `<table class="cuadro"><thead><tr><th>Concepto</th>${hay.map(k=>`<th${k===aqui?' class="aqui"':''}>${corta[k]}</th>`).join('')}</tr></thead><tbody>${filas.map(([n,v])=>`<tr><th>${n}</th>${v.map(x=>`<td>${x||'0'}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
export function fichaObra(layout,fase,dia,icon,apartado='portada'){
  const o=layout.obra,f=o.fases[fase],aqui=layout.fase,hay=FASES.filter(k=>o.fases[k]),foto=k=>new URL(`./obras/${layout.id}-${k}.webp`,import.meta.url).href;
  const hechos=o.hitos.filter(h=>h[0]<=dia),sigue=o.hitos.find(h=>h[0]>dia);
  const acabada=aqui==='despues',sello=acabada?'Recibida':aqui==='antes'?'En proyecto':'En ejecución';
  const cuando=k=>{const q=o.fases[k];return k==='antes'?'Hasta '+(o.fases.durante?.desde||o.hitos[0][0]).slice(0,4):(q.previsto?'Prevista: ':'Desde ')+(q.aprox?q.desde.slice(0,4):q.previsto?fecha(q.desde):fecha(q.desde))};
  const imagen=(k,pie='')=>`<figure class="foto"><img src="${foto(k)}" alt="${esc(layout.name+'. '+NOMBRE_FASE[k])}" width="1200" height="620" decoding="async" onerror="this.parentNode.remove()">${pie?`<figcaption>${pie}</figcaption>`:''}</figure>`;
  const lamina=(k,pie='')=>`<div class="obra-lamina"><img src="${foto(k)}" alt="${esc(layout.name+'. '+NOMBRE_FASE[k])}" width="1200" height="620" decoding="async">${pie}</div>`;
  const fases=`<div class="obra-fases" role="group" aria-label="Fase">${hay.map(k=>`<button type="button" data-action="obra-fase" data-id="${k}" aria-pressed="${k===fase}">${corta[k]}</button>`).join('')}</div>`;
  const recorrer=k=>k===aqui?`<p class="aqui-estas">Fase actual</p>`:`<button type="button" class="obra-ver" data-action="obra-ver" data-id="${k}">${icon('overview',17)} Recorrer en 3D</button>`;
  const hojas={
    portada:()=>[`<h3 class="obra-titulo">${esc(o.titulo)}</h3>
      <ul class="obra-cifras"><li><b>${sello}</b><small>Estado</small></li>${o.avance&&aqui==='durante'?`<li><b>${Math.round(o.avance*100)} %</b><small>Avance</small><i style="--n:${Math.round(o.avance*100)}%"></i></li>`:''}${o.coste?`<li><b>${esc(o.coste)}</b><small>Presupuesto</small></li>`:''}<li><b>${esc(o.promotor)}</b><small>Promotor</small></li></ul>${planObra(o,dia)}<ol class="obra-hitos">${o.hitos.map(([d,t])=>`<li class="${d<=dia?'hecho':''}"><time>${fecha(d)}</time><span>${esc(t)}</span><em>${icon(d<=dia?'hecho':'clock',20)}</em></li>`).join('')}</ol>`,
      lamina(aqui,`<ul class="obra-pasos">${hechos.length?`<li><small>${fecha(hechos.at(-1)[0])}</small><b>${esc(hechos.at(-1)[1])}</b></li>`:''}${sigue?`<li><small>${fecha(sigue[0])}</small><b>${esc(sigue[1])}</b></li>`:''}</ul>`)],
    fases:()=>[`<h3 class="obra-titulo">${esc(NOMBRE_FASE[fase])}</h3><p class="cuando">${cuando(fase)}</p><p class="cuerpo">${esc(f.texto)}</p>${recorrer(fase)}
      <div class="obra-tira" role="group" aria-label="Fase">${hay.map(k=>`<button type="button" data-action="obra-fase" data-id="${k}" aria-pressed="${k===fase}"><img src="${foto(k)}" alt="" width="1200" height="620" decoding="async"><b>${corta[k]}</b></button>`).join('')}</div>`,lamina(fase)],
    vias:()=>[`<div class="vias-alto">${fases}</div>${esquemaVias(layout.planoDe(fase),fase==='durante'&&o.fases.despues?layout.planoDe('despues'):null)}<p class="nota">${esc(f.esquema||'')}</p>`,
      `${cuadroVias(layout,hay,fase)}<p class="nota">Solo cuentan las vías con servicio de viajeros.</p>`],
    datos:()=>[`<table class="cuadro datos"><tbody>${[['Promotor',o.promotor],['Presupuesto',o.coste],...o.datos].filter(d=>d[1]).map(([a,b])=>`<tr><th>${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</tbody></table>
      <p class="cuerpo">${esc(o.resumen)}</p>${o.fases.despues?`<p class="cuerpo">${esc(o.fases.despues.texto)}</p>`:''}`,lamina(o.fases.despues?'despues':aqui)],
    fuentes:()=>[`<h3>Documentación consultada</h3><ol class="fuentes">${o.fuentes.map(t=>`<li>${esc(t)}</li>`).join('')}</ol>`,
      `<h3>Advertencias</h3><p class="cuerpo">Las láminas son del modelo del juego, levantado con los planos, las fotografías y los datos publicados de cada proyecto.</p><p class="cuerpo">Las fechas futuras son previsiones publicadas y pueden cambiar. </p>`]
  };
  const i=Math.max(0,APARTADOS.findIndex(a=>a[0]===apartado)),H=hojas[APARTADOS[i][0]]();
  return `<div class="carpeta"><header class="obra-alto"><h2>Obra</h2><nav class="pestanas" aria-label="Apartados del informe">${APARTADOS.map(([k,n],j)=>`<button type="button" data-action="obra-apartado" data-id="${k}" aria-current="${j===i?'page':'false'}">${n}</button>`).join('')}</nav>
    <button type="button" class="cerrar-carpeta" data-action="dismiss" aria-label="Cerrar el informe" title="Cerrar el informe">${icon('close',22)}</button></header>
    <div class="hojas ${H.length<2?'una':''}" data-apartado="${APARTADOS[i][0]}">${H.map(h=>h.startsWith('<div class="obra-lamina"')?`<section class="hoja">${h}</section>`:`<section class="hoja"><div class="texto">${h}</div></section>`).join('')}</div></div>`;
}
