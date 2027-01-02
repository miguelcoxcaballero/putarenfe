// Trenes Pop: la aplicación de compraventa de trenes.
import {FAMILIES,MODELS,STOCK,productName,gaugeName,traction} from './material.js';
import {saleValue} from './partida.js';
import {brandLogo} from '../brands.js';
import {anuncios,nuevos,busca,regatea,acepta,compra,presupuesto,precioDe,memoria} from './segunda.js';
import {$,icon,esc,date,money,num,notice,funde,prosa} from './ui.js';
import {perfil,conPerfil} from './dibujos-empresa.js';
import {recorte} from './perfiles.js';
const V=g=>g.pop||={vista:'inicio',cat:'',orden:'cerca',estado:'',texto:''};
const norma=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const accion=(k,id,cuerpo,cls='',extra='')=>`<button type="button" data-do="pop-${k}" data-id="${esc(id)}" class="${cls}" ${extra}>${cuerpo}</button>`;
const estrellas=n=>`<span class="tp-stars" aria-label="${num(n,1)} de 5">${[1,2,3,4,5].map(i=>`<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="${n>=i-.3?'#ffb239':'#dfe4e7'}" d="m12 2.5 2.9 6.1 6.6.9-4.8 4.6 1.2 6.7L12 17.6l-5.9 3.2 1.2-6.7L2.5 9.5l6.6-.9z"/></svg>`).join('')}</span>`;
// Cada familia se reconoce por un tren suyo.
const CATS=[['','Todo'],['ave','AVE'],['avant','Avant'],['intercity',''],['regional',''],['local','Cercanías'],['narrow','Vía estrecha'],['freight','Mercancías']];
const deFamilia=(k,dia)=>{const l=MODELS.filter(m=>m.family===k);return l.find(m=>conPerfil(m,dia))||l[0]};
const titulo=a=>a.titulo||a.m.name;
const mini=()=>($('.modal.pop')?.clientWidth||innerWidth)<=600;
const foto=(g,a,grande=false)=>g.photos.image(a.foto?'rescate/tren-'+a.foto:'train-photos/'+a.m.photo,
  g.s.date,titulo(a),'',grande,!grande);
const estado=a=>a.usado?a.estado>78?'Como nuevo':a.estado>58?'En buen estado':'Lo ha dado todo':'Nuevo';
const corazon=(s,a)=>{const si=memoria(s).fav.includes(a.id);return accion('fav',a.id,icon('heart',19),'tp-heart'+(si?' on':''),`aria-pressed="${si}" aria-label="Guardar en favoritos"`)};
// El polvo y los chorretones de la foto van con el estado del tren.
const uso=a=>!a.usado||a.foto||a.estado>78?'':a.estado>58?' usado':' ajado';
const trato=(s,a)=>memoria(s).chats[a.id]?.trato;
const envio=a=>a.disponible===false?'Disponible en '+a.m.year:'Envío en '+(a.usado?a.dias+' días':Math.max(1,Math.round(a.dias/30))+' meses');
const precio=(s,a)=>{const p=precioDe(s,a);return `${money(p,2)}${p<a.precio?`<s>${money(a.precio,2)}</s>`:''}`};
const tarjeta=(g,a)=>`<article class="tp-card" data-key="${esc(a.id)}">${accion('ver',a.id,`<span class="tp-photo${uso(a)}">${foto(g,a)}${trato(g.s,a)?`<i class="tp-tag reservado">${icon('bookmark',16)}Reservado</i>`:a.destacado?'<i class="tp-tag">Destacado</i>':''}</span>
    <b>${precio(g.s,a)}</b><span class="tp-title">${esc(titulo(a))}</span><small>${esc(estado(a))}</small>
    <small class="tp-ship">${icon('train-front',17)}${envio(a)}</small>`,'tp-open')}${corazon(g.s,a)}</article>`;
function resultado(g){
  const v=V(g),s=g.s,q=norma(v.texto.trim());
  let l=[...(v.estado==='nuevo'?[]:anuncios(s)),...(v.estado==='usado'?[]:nuevos(s))];
  if(v.vista==='favoritos'){const f=memoria(s).fav;l=[...anuncios(s),...nuevos(s)].filter(a=>f.includes(a.id))}
  else l=l.filter(a=>(!v.cat||a.m.family===v.cat||v.cat==='ave'&&a.m.family==='avlo')&&(!q||norma([titulo(a),productName(a.m,s.date),a.vendedor.nombre,a.vendedor.lugar,traction(a.m),FAMILIES[a.m.family].label].join(' ')).includes(q)));
  const o={barato:(a,b)=>precioDe(s,a)-precioDe(s,b),caro:(a,b)=>precioDe(s,b)-precioDe(s,a),estado:(a,b)=>b.estado-a.estado,cerca:(a,b)=>(b.usado-a.usado)||(!!b.destacado-!!a.destacado)||((a.disponible===false)-(b.disponible===false))}[v.orden];
  return l.sort(o);
}
const nada=(i,t,p='')=>`<div class="tp-empty">${icon(i,46)}<b>${t}</b>${p?`<p>${p}</p>`:''}</div>`;
const rejilla=g=>{
  const l=resultado(g),fav=V(g).vista==='favoritos';
  return l.length?`<div class="tp-grid">${l.map(a=>tarjeta(g,a)).join('')}</div>`:nada(fav?'heart':'search',fav?'Aún no has guardado nada':'No hay trenes con esa búsqueda');
};
const pildora=(k,id,t,on)=>accion(k,id,esc(t),'tp-pill'+(on?' on':''),`aria-pressed="${!!on}"`);
function inicio(g){
  const v=V(g),dia=g.s.date,fav=v.vista==='favoritos';
  if(fav)return `<h3 class="tp-h">Favoritos</h3><div id="tp-lista">${rejilla(g)}</div>`;
  const portada=!v.cat&&!v.texto&&!v.estado,tren=recorte('s103',dia);
  return `<nav class="tp-cats" aria-label="Categorías">${CATS.map(([k,t])=>accion('cat',k,`<i>${k?perfil(g,deFamilia(k,dia),dia):icon('layout-grid',28)}</i><span>${esc(t||productName({family:k},dia))}</span>`,v.cat===k?'on':'',`aria-pressed="${v.cat===k}"`)).join('')}</nav>
    ${portada?`<section class="tp-promo"><b>Lo que no circula, circula</b>${tren?`<img src="${tren}" width="960" height="540" alt="">`:''}</section>`:''}
    <div class="tp-pills">${pildora('estado','usado','Segunda mano',v.estado==='usado')}${pildora('estado','nuevo','A estrenar',v.estado==='nuevo')}<i></i>${pildora('orden','barato','Más baratos',v.orden==='barato')}${pildora('orden','estado','Mejor estado',v.orden==='estado')}${pildora('orden','caro','Más caros',v.orden==='caro')}</div>
    <div id="tp-lista">${rejilla(g)}</div>`;
}
const cara=a=>`<span class="tp-face" style="--c:${['#d8f3ee','#ffe6c9','#e5dcff','#ffd9de','#d9ecff'][a.vendedor.nombre.length%5]}">${a.vendedor.fabrica?brandLogo(a.vendedor.nombre,{decorative:true}):esc(a.vendedor.nombre[0])}</span>`;
const vendedor=(a,mas='')=>`<div class="tp-seller">${cara(a)}<span><b>${esc(a.vendedor.nombre)}${a.vendedor.pro?'<i class="tp-pro">PRO</i>':''}</b><small>${estrellas(a.vendedor.nota)}${num(a.vendedor.nota,1)}</small> <small>${num(a.vendedor.ventas)} ventas</small></span>${mas}</div>`;
const vendido=()=>nada('lock','Este tren ya se ha vendido','Alguien ha sido más rápido.');
// Las fotos del anuncio pasan de lado: taller, interior y el tren entero.
function galeria(g,a){
  const s=g.s,dia=s.date,dentro=['actual','reformado'].map(k=>'interiores/'+a.model+'-'+k).filter(k=>g.photos.items.has(k)),sala=a.foto?'':dentro[a.usado?0:dentro.length-1];
  const l=[foto(g,a,true),sala&&g.photos.image(sala,dia,'Interior de '+titulo(a),'',true),!a.foto&&recorte(a.model,dia)&&`<span class="tp-suelto"><img src="${recorte(a.model,dia)}" width="960" height="540" alt=""></span>`].filter(Boolean);
  return `<figure class="tp-big"><div class="tp-carro" tabindex="0" aria-label="${l.length} fotos">${l.map((f,i)=>`<div${i?'':` class="${uso(a).trim()}"`}>${f}</div>`).join('')}</div>${l.length>1?`<nav>${l.map((_,i)=>accion('foto',String(i),'',i?'':'on',`aria-label="Foto ${i+1}"`)).join('')}</nav>`:''}${accion('3d',a.model,icon('box',20)+'Ver en 3D','tp-3d')}${trato(s,a)?`<i class="tp-tag reservado">${icon('bookmark',16)}Reservado</i>`:''}${corazon(s,a)}</figure>`;
}
function ficha(g,id){
  const a=busca(g.s,id);if(!a)return vendido();
  const m=a.m,v=V(g),dato=(k,t)=>`<div><dt>${k}</dt><dd>${esc(t)}</dd></div>`;
  const cerca=[...anuncios(g.s),...nuevos(g.s)].filter(o=>o.id!==id&&o.disponible!==false),mas=[...cerca.filter(o=>o.m.family===m.family),...cerca.filter(o=>o.m.family!==m.family)].slice(0,6);
  return `<div class="tp-detail"><div>${galeria(g,a)}</div><div class="tp-info">${vendedor(a)}
      <p class="tp-price">${precio(g.s,a)}</p><h3>${esc(titulo(a))}</h3>
      <p class="tp-text">${esc(a.texto)}</p>
      <p class="tp-ship">${icon('train-front',20)}${envio(a)}</p>
      <dl>${dato('Estado',a.usado?a.estado+' %':'Nuevo')}${a.usado?dato('Edad',a.edad+' años')+dato('Quedan',num(a.quedan)):''}${dato('Velocidad',num(m.speed)+' km/h')}${dato(m.freight?'Carga':'Plazas',m.freight?m.teu+' TEU':num(m.capacity))}${dato('Ancho',gaugeName(m.gauge))}${dato('Tracción',traction(m))}</dl>
      <p class="tp-seen"><span>${icon('map-pin',18)}${esc(a.vendedor.lugar)}</span>${a.visto?`<span>${icon('eye',18)}${num(a.visto)}</span><span>${icon('heart',18)}${num(a.gusta)}</span>`:''}</p></div></div>
    <h3 class="tp-h">También te puede gustar</h3><div class="tp-grid">${mas.map(o=>tarjeta(g,o)).join('')}</div>
    <footer class="tp-bar"><span><b>${money(precioDe(g.s,a),2)}</b>${esc(titulo(a))}</span>${a.usado?accion('chat',a.id,icon('message-circle',20)+'Chat','tp-btn line'):''}${accion('pagar',a.id,a.disponible===false?'Desde '+a.m.year:'Comprar','tp-btn',a.disponible===false?'disabled':'')}</footer>`;
}
// Mensajes: la lista a un lado y la conversación abierta al otro. En pequeño, de una en una.
const abiertos=(g,id)=>{const c=memoria(g.s).chats,l=Object.keys(c).reverse();if(id&&!c[id])l.unshift(id);return l.map(k=>[busca(g.s,k),c[k]||{turnos:[]}]).filter(([a])=>a)};
const lista=(g,id)=>`<div class="tp-hilos"><h3 class="tp-h">Mensajes</h3>${abiertos(g,id).map(([a,q])=>accion('chat',a.id,`<span class="tp-mini">${foto(g,a)}</span><span><b>${esc(a.vendedor.nombre)}</b><small>${esc(titulo(a))}</small><small>${esc(q.turnos.at(-1)?.texto||'Hola, sigue disponible.')}</small></span>`,'tp-row'+(a.id===id?' on':''),a.id===id?'aria-current="true"':'')).join('')}</div>`;
function hilo(g,id){
  const a=busca(g.s,id),c=memoria(g.s).chats[id]||{turnos:[]},p=precioDe(g.s,a),abierto=!c.trato&&!c.fin;
  const ofertas=[5,10,20].map(k=>[Math.round(a.precio*(100-k))/100,k]).filter(([o])=>!c.contra||o<c.contra);
  return `<div class="tp-chat">${accion('ver',a.id,`<span class="tp-mini">${foto(g,a)}</span><span><b>${precio(g.s,a)}</b><small>${esc(titulo(a))}</small></span>${c.trato?`<i class="tp-tag reservado">${icon('bookmark',16)}Reservado</i>`:''}`,'tp-cosa')}
    <div class="tp-talk">${vendedor(a)}<p>Hola, sigue disponible. ¿Te interesa?</p>${c.turnos.map(t=>t.yo?`<p class="me">Te ofrezco ${money(t.oferta,2)}${icon('check-check',18)}</p>`:`<p>${esc(t.texto)}${t.contra?` Lo mínimo, ${money(t.contra,2)}.`:''}</p>`).join('')}</div>
    <footer class="tp-bar">${abierto?`<div class="tp-offers">${ofertas.map(([o,k])=>accion('oferta',a.id+'|'+o,`<b>${money(o,2)}</b><small>-${k} %</small>`,'tp-pill')).join('')}</div>${c.contra?accion('acepta',a.id,'Aceptar '+money(c.contra,2),'tp-btn'):''}`:accion('pagar',a.id,'Comprar por '+money(p,2),'tp-btn')}</footer></div>`;
}
const chat=(g,id)=>busca(g.s,id)?`${lista(g,id)}${hilo(g,id)}`:vendido();
function buzon(g){
  const l=abiertos(g);
  return l.length?mini()?lista(g):chat(g,l[0][0].id):nada('message-circle','Sin mensajes','Regatea con un vendedor desde su anuncio.');
}
function pago(g,id){
  const v=V(g),a=busca(g.s,id);if(!a)return vendido();
  v.n=Math.max(1,Math.min(a.quedan,v.n||1));
  const s=g.s,q=presupuesto(s,a,v.n,v.ya),falta=!s.unlimited&&q.total>s.cash,via=(k,t,d,on)=>accion('ya',k,`<i></i><span><b>${t}</b><small>${d}</small></span>`,'tp-via'+(on?' on':''),`aria-pressed="${!!on}"`);
  return `<div class="tp-pay"><div class="tp-cosa"><span class="tp-mini">${foto(g,a)}</span><span><b>${esc(titulo(a))}</b><small>${esc(a.vendedor.nombre)}</small></span></div>
    <div class="tp-step"><b>Unidades</b><span>${accion('n','-1',icon('minus',22),'','aria-label="Una menos"'+(v.n<=1?' disabled':''))}<output>${v.n}</output>${accion('n','1',icon('plus',22),'','aria-label="Una más"'+(v.n>=a.quedan?' disabled':''))}</span></div>
    <div class="tp-vias">${a.usado?`<div class="tp-via on"><i></i><span><b>Envío en tren</b><small>${date(q.fecha)}</small></span></div>`:via('','Envío normal',date(presupuesto(s,a,v.n,false).fecha),!v.ya)+via('1','Hoy mismo','+19 %',v.ya)}</div>
    <dl class="tp-sum"><div><dt>${v.n} × ${money(q.unidad,2)}</dt><dd>${money(q.total,2)}</dd></div><div><dt>Tu saldo después</dt><dd class="${falta?'mal':''}">${s.unlimited?'Ilimitado':money(s.cash-q.total)}</dd></div><div class="all"><dt>Total</dt><dd>${money(q.total,2)}</dd></div></dl>
    <p class="tp-safe">${icon('shield-check',24)}Compra protegida: si el tren no arranca, te devolvemos un billete sencillo.</p></div>
    <footer class="tp-bar">${accion('compra',a.id,falta?'No te llega el saldo':'Pagar '+money(q.total,2),'tp-btn',falta?'disabled':'')}</footer>`;
}
function vender(g){
  const {s,sim}=g,l=Object.values(STOCK).filter(m=>s.fleet[m.id]?.qty);
  return `<h3 class="tp-h">¿Qué quieres vender?</h3>${l.length?`<div class="tp-grid">${l.map(m=>{
    const f=s.fleet[m.id],libres=sim.ops.free[m.id]||0,no=libres<1||f.maintenance;
    return `<article class="tp-card tp-vendo" data-key="${m.id}"><span class="tp-photo">${g.photos.image('train-photos/'+m.photo,s.date,m.name,'',false,true)}</span><b>${money(saleValue(m,f),2)}</b><span class="tp-title">${esc(m.name)}</span><small>${f.maintenance?'En el taller':libres?libres+(libres===1?' libre':' libres'):'Todos en servicio'}</small>${accion('vende',m.id,'Vender','tp-btn line',(no?'disabled ':'')+`aria-label="Vender ${esc(m.name)}"`)}</article>`}).join('')}</div>`:nada('train-front','No tienes trenes que vender')}`;
}
export function abre(g,cat=''){
  g.pop={vista:'inicio',id:'',cat,orden:'cerca',estado:'',texto:'',pila:[],pagina:'inicio/'};pinta(g);
}
// La conversación empieza siempre por lo último que se ha dicho.
const alFinal=()=>{const t=$('.tp-talk');if(t)t.scrollTop=t.scrollHeight};
function pinta(g,mantiene=false,sube=0){
  const v=V(g),dentro=['ficha','chat','pago'].includes(v.vista);
  const hijo={inicio,favoritos:inicio,ficha:()=>ficha(g,v.id),chat:()=>chat(g,v.id),pago:()=>pago(g,v.id),buzon,vender}[v.vista](g);
  const tab=(k,t,i)=>accion('ir',k,icon(i,22)+`<span>${t}</span>`,(v.vista===k?'on':''),v.vista===k?'aria-current="page"':'');
  const html=`<div class="tp">
    <header class="tp-top">${dentro?accion('atras','',icon('arrow-left',22),'tp-back','aria-label="Volver"'):''}${accion('ir','inicio',brandLogo('Trenespop'),'tp-logo','aria-label="Trenes Pop, inicio"')}
      ${dentro?'<i></i>':`<label class="tp-search">${icon('search',19)}<input type="search" data-pop="texto" value="${esc(v.texto)}" placeholder="Buscar en Trenes Pop" aria-label="Buscar en Trenes Pop"></label>`}
      <nav class="tp-tabs">${tab('inicio','Inicio','house')}${tab('favoritos','Favoritos','heart')}${tab('vender','Vender','plus').replace('class="','class="tp-mas ')}${tab('buzon','Buzón','message-circle')}</nav></header>
    <main class="tp-main v-${v.vista}">${hijo}</main>${['inicio','favoritos'].includes(v.vista)?accion('ir','vender',icon('plus',24)+'Vender','tp-sube'):''}</div>`;
  // La ventana se abre una vez. Después funciona como un navegador: solo cambia la página de dentro.
  const tp=g.modalName==='trenespop'?$('.modal-body>.tp'):null;
  if(!tp)return g.modal('trenespop','Trenes Pop',html,'pop',{focus:'.modal-header .close'});
  const molde=document.createElement('template');molde.innerHTML=prosa(html);
  const nuevo=molde.content.firstElementChild,misma=v.pagina===v.vista+'/'+(v.id||'');
  for(const i of nuevo.querySelectorAll('img')){i.decoding='sync';i.loading='eager'}
  const tenia=tp.contains(document.activeElement);
  if(misma)funde(tp,nuevo);
  else{
    funde(tp.querySelector('.tp-top'),nuevo.querySelector('.tp-top'));
    tp.querySelector('.tp-main').replaceWith(nuevo.querySelector('.tp-main'));
    tp.querySelector('.tp-sube')?.remove();const mas=nuevo.querySelector('.tp-sube');if(mas)tp.append(mas);
    tp.querySelector('.tp-main').scrollTop=mantiene?0:sube;
  }
  v.pagina=v.vista+'/'+(v.id||'');alFinal();
  if(tenia&&!tp.contains(document.activeElement)){const m=tp.querySelector('.tp-main');m.tabIndex=-1;m.focus({preventScroll:true})}
}
const ve=(g,vista,id='')=>{const v=V(g);(v.pila||=[]).push([v.vista,v.id,$('.tp-main')?.scrollTop||0]);Object.assign(v,{vista,id});pinta(g)};
export function input(g,el,value){
  if(el.dataset.pop!=='texto')return;
  const v=V(g);v.texto=String(value);
  if(v.vista!=='inicio'){v.vista='inicio';pinta(g);const i=$('.tp-search input');i?.focus();i?.setSelectionRange(v.texto.length,v.texto.length)}
  else $('#tp-lista').innerHTML=rejilla(g);
  return true;
}
const alterna=k=>(g,id)=>{const v=V(g);v[k]=v[k]===id?(k==='orden'?'cerca':''):id;pinta(g,true)};
export const actions={
  'trenespop':(g,id)=>abre(g,id),
  'pop-ir':(g,id)=>{const v=V(g);v.pila=[];Object.assign(v,{vista:id,id:'',...(id==='inicio'?{texto:'',cat:''}:{})});pinta(g)},
  'pop-atras':g=>{const v=V(g),[a,b,y]=(v.pila||[]).pop()||['inicio','',0];Object.assign(v,{vista:a,id:b});pinta(g,false,y)},
  'pop-cat':alterna('cat'),'pop-estado':alterna('estado'),'pop-orden':alterna('orden'),
  'pop-ver':(g,id)=>ve(g,'ficha',id),'pop-chat':(g,id)=>ve(g,'chat',id),'pop-pagar':(g,id)=>{Object.assign(V(g),{n:1,ya:false});ve(g,'pago',id)},
  'pop-fav':(g,id)=>{const f=memoria(g.s).fav,i=f.indexOf(id);if(i<0){f.push(id);if(f.length>120)f.shift()}else f.splice(i,1);pinta(g,true)},
  'pop-oferta':(g,id)=>{const [k,o]=id.split('|');regatea(g.s,k,+o);pinta(g)},
  'pop-acepta':(g,id)=>{acepta(g.s,id);pinta(g)},
  'pop-n':(g,id)=>{V(g).n+=+id;pinta(g,true)},'pop-ya':(g,id)=>{V(g).ya=!!id;pinta(g,true)},
  'pop-foto':(g,i)=>{const c=$('.tp-carro');c?.scrollTo({left:c.children[+i].offsetLeft-c.offsetLeft,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});document.querySelectorAll('.tp-big nav button').forEach((b,n)=>b.classList.toggle('on',n===+i))},
  'pop-3d':(g,id)=>{g.dismiss();return g.do('view-train',id)},
  'pop-compra':(g,id)=>{const v=V(g),q=compra(g.sim,id,v.n,v.ya);g.dismiss();g.changed();notice('Comprado por '+money(q.cost)+'. Llega el '+date(q.due)+'.','ok')},
  'pop-vende':(g,id)=>{const x=g.sim.sell(id);g.changed();pinta(g,true);notice('Vendido por '+money(x)+'.','ok')}
};

// El botón flotante se aparta al bajar y vuelve al subir, como en cualquier aplicación.
let antes=0;
document.addEventListener('scroll',e=>{const c=e.target;if(c.classList?.contains('tp-main')){const y=c.scrollTop;if(Math.abs(y-antes)>6){c.parentElement.querySelector('.tp-sube')?.classList.toggle('fuera',y>antes&&y>60);antes=y}return}
  if(!c.classList?.contains('tp-carro'))return;const n=Math.round(c.scrollLeft/(c.clientWidth+16));c.parentElement.querySelectorAll('nav button').forEach((b,i)=>b.classList.toggle('on',i===n))},{capture:true,passive:true});
