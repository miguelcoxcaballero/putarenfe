import {findConnections,sortOptions} from './enlaces.js';
import {coordinates,distance,clamp} from './geo.js';
import {MARCAS} from './rivales.js';
import {brandLogo} from '../brands.js';
import {getGeometry} from './catalogo.js';
import {newLine,vuelve} from './lineas.js';
import {cabeceras,marquesina,pista} from './piezas.js';
import {salidas} from './pantalla.js';
import {dura,opciones,cifra,hoja,pasahojas,movil,fechaDe,ponVias} from './piezas-linea.js';
import {fromSchedule,rowProduct,STOCK,FAMILIES,fareFor} from './material.js';
import {shortName} from './catalogo.js';
import {icon,esc,clock,date,num,color,notice} from './ui.js';

const hour=n=>clock(n)+(n>=1440?' +1':'');
const station=(g,i)=>shortName(g.cat.name(g.cat.byIndex[i].id,g.s));
const label=x=>x.changes?x.changes===1?'1 cambio':x.changes+' cambios':'Directo';
const marginOf=p=>p.margin||12;
const maxChanges=p=>p.maxChanges??1;
const diaDe=fechaDe;
const tren=(g,l)=>{const r=g.cat.journey(l.id),d=diaDe(g,l.day);return r?{r,d,m:fromSchedule(r,g.cat,d),marca:rowProduct(r,d)}:{r:{},d,m:'',marca:l.product}};

function calculation(g,p){
  const q=p.query;
  if(!q)return [];
  const key=maxChanges(p)+'-'+marginOf(p);
  if(p.computed!==key){
    p.results=findConnections(g.cat,{...q,margin:marginOf(p),changes:maxChanges(p)});
    p.computed=key;
  }
  return p.results;
}
// El color dice qué clase de tren es, siempre el mismo. Los rivales llevan el suyo.
const CLASE={alta:'#5b064b',larga:'#1f6a86',cerca:'#c0303a',bus:'#6d5a66'};
const claseDe=t=>t.r.bus?'bus':/^(ave|avlo|avant)$/.test(STOCK[t.m]?.family)?'alta':t.r.local||STOCK[t.m]?.local?'cerca':'larga';
const tonoDe=t=>t.r.rival?MARCAS[t.r.rival].color:CLASE[claseDe(t)];
// Billete estimado: kilómetros recorridos por la tarifa de su clase, como en las líneas propias.
function precio(g,v){
  return v.precio??=v.legs.reduce((total,l)=>{
    const t=tren(g,l),c=t.r.calls;let km=0;if(!c)return NaN;
    for(let j=l.j;j<l.k;j+=4){
      const a=g.cat.byIndex[c[j]],b=g.cat.byIndex[c[j+4]];
      km+=g.cat.segment(c[j],c[j+4],t.r.kind)?.km??1.2*distance(coordinates(a),coordinates(b));
    }
    return total+(t.r.rival?Math.max(9,km*FAMILIES.ave.fare*MARCAS[t.r.rival].tarifa):STOCK[t.m]?fareFor(STOCK[t.m],km):km*.08+1.3);
  },0);
}
const nombre=(t,tinta)=>t.r.rival?`<span class="ln-marca-tren" title="${esc(t.marca)}">${brandLogo(MARCAS[t.r.rival].nombre,{decorative:true})}</span>`:
  t.r.local?`<span class="ln-pildora" style="--c:${tinta}">${esc(t.marca.replace(/^C-?(?=\d)/,'C-'))}</span>`:`<b>${esc(t.marca)}</b>`;
const largo=t=>t.r.rival?58:t.r.local?t.marca.length*10+20:t.marca.length*8.6;
// Cada viaje, una barra sobre la misma escala de horas: se ve cuál llega antes y dónde se espera.
// Encima, el nombre de cada tren. Si un tramo es corto, su nombre se corre lo justo para no pisar al anterior.
function tira(g,v,a,b,ancho){
  const x=m=>100*(m-a)/(b-a);let libre=0;
  return v.legs.map((l,i)=>{
    const t=tren(g,l),c=tonoDe(t),espera=i?l.dep-v.legs[i-1].arr:0,de=Math.max(x(l.dep)*ancho/100,libre),sig=v.legs[i+1],cabe=de+largo(t)<=(sig?x(sig.arr)*ancho/100:ancho)+4;
    if(cabe)libre=de+largo(t)+8;
    return (i?`<u style="left:${x(v.legs[i-1].arr).toFixed(2)}%;width:${(100*espera/(b-a)).toFixed(2)}%" title="${esc(station(g,l.from)+', '+dura(espera))}"></u>`:'')+`<i style="left:${x(l.dep).toFixed(2)}%;width:${(100*(l.arr-l.dep)/(b-a)).toFixed(2)}%;--c:${c}" title="${esc(t.marca+' '+l.number)}"></i>${cabe?`<span class="ln-tramo" style="left:${(100*de/ancho).toFixed(2)}%">${nombre(t,c)}</span>`:''}`}).join('');
}
function alternatives(g,p){
  const q=p.query;if(!q)return;
  const sort=p.sort||'arrival',results=sortOptions(calculation(g,p),sort),A=g.cat.node(q.station,g.s),B=g.cat.node(q.to,g.s);
  const caben=movil()?4:Math.max(4,Math.min(10,Math.floor((innerHeight-360)/74))),h=hoja(results,caben,p.hoja||0);
  const a=Math.floor((Math.min(...h.trozo.map(v=>v.dep))-5)/60)*60,b=Math.ceil((Math.max(...h.trozo.map(v=>v.arr))+5)/60)*60,paso=b-a>900?180:b-a>420?120:60,horas=[];
  for(let t=Math.ceil(a/paso)*paso;t<=b;t+=paso)horas.push(t);
  const ancho=movil()?innerWidth-164:clamp(innerWidth*.58,700,940)-292,rapido=Math.min(...results.map(v=>v.minutes)),varios=results.some(v=>v.minutes>rapido);
  const fila=v=>{const mejor=varios&&v.minutes===rapido,coste=precio(g,v);return `<button type="button" class="ln-opcion" data-do="combination" data-id="${p.results.indexOf(v)}" aria-label="${esc(hour(v.dep)+' a '+hour(v.arr)+', '+dura(v.minutes)+', '+label(v)+(mejor?', el más rápido':'')+(coste?', unos '+Math.round(coste)+' euros':''))}">
      <span class="ln-tiempo"><b>${clock(v.dep)}</b><b>${clock(v.arr)}</b></span><span class="ln-gantt">${tira(g,v,a,b,ancho)}</span><span class="ln-coste${mejor?' mejor':''}"><em>${dura(v.minutes)}</em>${mejor?`<small>${movil()?'Rápido':'Más rápido'}</small>`:''}</span><b class="ln-billete" title="Billete estimado">${coste?num(Math.round(coste))+' €':''}</b></button>`};
  const via=n=>`<svg viewBox="0 0 54 14" aria-hidden="true"><path d="M6 7h42"/>${Array.from({length:n+2},(_,i)=>`<circle cx="${6+42*i/(n+1)}" cy="7" r="4.500"/>`).join('')}</svg>`;
  return {title:shortName(A.name)+' – '+shortName(B.name),overline:date(q.fecha||diaDe(g,q.day),'short'),cover:true,
    content:`<div class="ln-enlaces"><div class="ln-barra-filtros">${opciones('connect-changes',[[0,via(0),'Directo'],[1,via(1),'Un cambio'],[2,via(2),'Dos cambios']],maxChanges(p),'Cambios')}
        ${opciones('connect-sort',[['arrival','Llega antes'],['duration','Más corto'],['departure','Sale antes']],sort,'Orden')}
        ${maxChanges(p)?opciones('connect-margin',[8,12,20,30].map(n=>[n,n+"'",n+' minutos para cambiar']),marginOf(p),'Tiempo para cambiar'):''}</div>
      ${h.trozo.length?`<div class="ln-horas-eje">${pista('Trenes publicados ese día desde las '+clock(q.from)+'. Se descartan esperas de más de tres horas y viajes de más de 18. Los enlaces son estimaciones.')}<span>${horas.map(t=>`<i style="left:${(100*(t-a)/(b-a)).toFixed(2)}%">${Math.floor(t/60)%24}</i>`).join('')}</span></div><div class="ln-lista" style="--filas:${h.total>1?caben:Math.max(movil()?3:4,h.trozo.length)}">${h.trozo.map(fila).join('')}</div>`:`<div class="ln-nada"><p>${icon('route',40)}<b>Sin viajes posibles</b></p>${maxChanges(p)<2?`<button type="button" class="btn primary" data-do="connect-changes" data-id="${maxChanges(p)+1}">Probar con ${maxChanges(p)?'dos cambios':'un cambio'}</button>`:''}</div>`}</div>`,
    footer:h.total>1?`<div class="ln-pie"><span class="ln-hueco"></span>${pasahojas('connect-hoja',h)}</div>`:'',
    focus:{ids:[q.station,q.to]},fit:()=>g.atlas.fit([coordinates(A),coordinates(B)],{maxScale:44})};
}
function combination(g,p){
  const v=p.option;
  if(!v)return;
  const pins=[],ids=[],paths=[],points=[],filas=[],cambios=[];
  let incomplete=0;
  for(let i=0;i<v.legs.length;i++){
    const l=v.legs[i],row=g.cat.journey(l.id);
    if(!row)return;
    const c=row.calls,tracks=[],t=tren(g,l),shade=tonoDe(t);
    for(let j=l.j;j<l.k;j+=4){
      const e=g.cat.segment(c[j],c[j+4],row.kind);
      if(!e){incomplete++;continue}
      const path=getGeometry(e);
      if(path?.length){tracks.push(path);points.push(path[0],path.at(-1))}
    }
    const a=g.cat.byIndex[l.from],b=g.cat.byIndex[l.to];
    paths.push({main:true,paths:tracks,color:shade});
    if(i===0||l.walk){
      ids.push(a.id);points.push(coordinates(a));
      pins.push({node:a,id:a.id,soft:i!==0,label:'A',endpoint:i===0,color:shade});
    }
    ids.push(b.id);points.push(coordinates(b));
    pins.push({node:b,id:b.id,label:String.fromCharCode(66+i),endpoint:i===v.legs.length-1,color:shade});
    filas.push({id:l.id,ref:l.id,station:a.id,day:t.d,model:t.m,dep:l.dep,arrival:l.arr,delay:0,product:t.marca,number:l.number,line:t.r.local?t.marca:'',local:!!t.r.local,destination:station(g,l.to),stops:[{n:'Desde '+station(g,l.from)},{n:'llega '+clock(l.arr)}]});
    if(i)cambios.push(`<div class="ln-cambio">${icon(l.walk?'footprints':'arrow-left-right',20)}<b>${esc(station(g,l.from))}</b><em>${dura(l.dep-v.legs[i-1].arr)}</em>${a.plan?`<button type="button" class="btn" data-do="visit" data-id="${esc(a.id)}">Entrar</button>`:''}</div>`);
  }
  ponVias(g,filas);
  const coste=precio(g,v);
  pins.sort((a,b)=>Number(!!b.endpoint)-Number(!!a.endpoint));
  const express=[v.legs[0].from,...v.legs.map(l=>l.to)].map(i=>g.cat.byIndex[i].id);
  const idea=!v.legs.some(l=>l.walk)&&v.changes>0;
  return {title:station(g,v.legs[0].from)+' – '+station(g,v.legs.at(-1).to),cover:true,
    content:`<div class="ln-combina"><div class="ln-cifras">${cifra(dura(v.minutes),'viaje')}${cifra(num(v.changes),v.changes===1?'cambio':'cambios')}${v.changes?cifra(dura(v.legs.slice(1).reduce((n,l,i)=>n+l.dep-v.legs[i].arr,0)),'de espera'):''}${coste?cifra(num(Math.round(coste))+' €','billete'):''}</div>
      <div class="ln-gantt grande">${tira(g,v,v.dep,v.arr,movil()?innerWidth-28:clamp(innerWidth*.38,460,620)-44)}</div>
      ${salidas({filas,filasVisibles:filas.length,compacta:true,minuto:()=>g.time,fecha:()=>diaDe(g,v.legs[0].day),estacion:station(g,v.legs[0].from),accion:'trip',clave:'combina',cuenta:()=>999})}${cambios.join('')}</div>`,
    footer:idea?`<div class="ln-pie">${incomplete?pista('El mapa deja sin dibujar los tramos sin trazado documentado.','sube'):''}<span class="ln-hueco"></span><button type="button" class="btn primary" data-do="direct-route" data-id="${esc(express.join(','))}">Crear línea directa</button></div>`:'',
    focus:{ids,paths,pins,compactPins:true},fit:()=>g.atlas.fit(points,{maxScale:54})};
}
for(const k of ['connections','combination'])cabeceras.set(k,(c,titulo,o)=>marquesina(c,titulo,{...o,antes:vuelve(o,'schedules')}));
const change=(key,number=true)=>(g,id)=>{g.page[key]=number?+id:id;g.page.hoja=0;g.render(false)};
export const panels={connections:alternatives,combination};
export const actions={
  'connect-search':g=>{
    const q={...g.schedule};
    if(q.arrivals)[q.station,q.to]=[q.to,q.station];
    if(!q.station||!q.to)return;
    g.open('connections','',{query:q});
  },
  'connect-hoja':(g,id)=>{g.page.hoja=+id;g.render()},
  'connect-margin':change('margin'),'connect-changes':change('maxChanges'),'connect-sort':change('sort',false),
  'combination':(g,id)=>g.open('combination',id,{option:g.page.results[+id],margin:marginOf(g.page),day:g.page.query.day}),
  'direct-route':(g,id)=>{
    newLine(g,id.split(','));
    notice('Comprueba qué tren puede cubrir el trayecto completo y ajusta el horario.','info');
  }
};
