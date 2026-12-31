// Trenes Pop: la aplicación de compraventa de trenes.
import {FAMILIES,STOCK,productName,gaugeName,traction} from './material.js';
import {saleValue} from './partida.js';
import {brandLogo} from '../brands.js';
import {anuncios,nuevos,busca,regatea,acepta,compra,presupuesto,precioDe,memoria} from './segunda.js';
import {$,icon,esc,date,money,num,notice,funde,prosa} from './ui.js';
const V=g=>g.pop||={vista:'inicio',cat:'',orden:'cerca',estado:'',texto:''};
const norma=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const accion=(k,id,cuerpo,cls='',extra='')=>`<button type="button" data-do="pop-${k}" data-id="${esc(id)}" class="${cls}" ${extra}>${cuerpo}</button>`;
const estrellas=n=>`<span class="tp-stars" aria-label="${num(n,1)} de 5">${[1,2,3,4,5].map(i=>`<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="${n>=i-.3?'#ffb239':'#dfe4e7'}" d="m12 2.5 2.9 6.1 6.6.9-4.8 4.6 1.2 6.7L12 17.6l-5.9 3.2 1.2-6.7L2.5 9.5l6.6-.9z"/></svg>`).join('')}</span>`;
const CATS=[['','Todo','layout-grid'],['ave','AVE','train-front'],['avant','Avant','train-front'],['intercity','','shuffle'],['regional','','train-track'],['local','Cercanías','tram-front'],['narrow','Vía estrecha','railway'],['freight','Mercancías','container']];
const titulo=a=>a.titulo||a.m.name;
const foto=(g,a,grande=false)=>a.foto?`<img src="../fototeca/${g.s.date>='2027'?'2027/':''}rescate/tren-${a.foto}.webp" alt="${esc(titulo(a))}" loading="lazy">`:g.photos.image('train-photos/'+a.m.photo,g.s.date,titulo(a),'',grande);
const estado=a=>a.usado?a.estado>78?'Como nuevo':a.estado>58?'En buen estado':'Lo ha dado todo':'Nuevo';
const corazon=(s,a)=>{const si=memoria(s).fav.includes(a.id);return accion('fav',a.id,icon('heart',19),'tp-heart'+(si?' on':''),`aria-pressed="${si}" aria-label="Guardar en favoritos"`)};
const tarjeta=(g,a)=>{
  const p=precioDe(g.s,a);
  return `<article class="tp-card" data-key="${esc(a.id)}">${accion('ver',a.id,`<span class="tp-photo">${foto(g,a)}${a.destacado?'<i class="tp-tag">Destacado</i>':''}</span>
    <b>${money(p,2)}${p<a.precio?`<s>${money(a.precio,2)}</s>`:''}</b><span class="tp-title">${esc(titulo(a))}</span>
    <small>${a.usado?esc(estado(a))+(a.quedan>1?', quedan '+a.quedan:''):a.disponible?'Nuevo, de '+esc(a.vendedor.nombre):'Disponible en '+a.m.year}</small>
    <small class="tp-ship">${icon('train-front',13)}${a.usado?'Entrega en '+a.dias+' días':'Entrega en '+Math.max(1,Math.round(a.dias/30))+' meses'}</small>`,'tp-open')}${corazon(g.s,a)}</article>`;
};
function resultado(g){
  const v=V(g),s=g.s,q=norma(v.texto.trim());
  let l=[...(v.estado==='nuevo'?[]:anuncios(s)),...(v.estado==='usado'?[]:nuevos(s))];
  if(v.vista==='favoritos'){const f=memoria(s).fav;l=[...anuncios(s),...nuevos(s)].filter(a=>f.includes(a.id))}
  else l=l.filter(a=>(!v.cat||a.m.family===v.cat||v.cat==='ave'&&a.m.family==='avlo')&&(!q||norma([titulo(a),productName(a.m,s.date),a.vendedor.nombre,a.vendedor.lugar,traction(a.m),FAMILIES[a.m.family].label].join(' ')).includes(q)));
  const o={barato:(a,b)=>precioDe(s,a)-precioDe(s,b),caro:(a,b)=>precioDe(s,b)-precioDe(s,a),estado:(a,b)=>b.estado-a.estado,cerca:(a,b)=>(b.usado-a.usado)||(!!b.destacado-!!a.destacado)||((a.disponible===false)-(b.disponible===false))}[v.orden];
  return l.sort(o);
}
const rejilla=g=>{
  const l=resultado(g),v=V(g);
  return l.length?`<div class="tp-grid">${l.map(a=>tarjeta(g,a)).join('')}</div>`:
    `<div class="tp-empty">${icon(v.vista==='favoritos'?'heart':'search',42)}<b>${v.vista==='favoritos'?'Aún no has guardado nada':'No hay trenes con esa búsqueda'}</b><p>${v.vista==='favoritos'?'Toca el corazón de un anuncio para encontrarlo aquí.':'Cada mes entran anuncios nuevos.'}</p></div>`;
};
const pildora=(k,id,t,on)=>accion(k,id,esc(t),'tp-pill'+(on?' on':''),`aria-pressed="${!!on}"`);
function inicio(g){
  const v=V(g),fav=v.vista==='favoritos';
  return `${fav?'<h3 class="tp-h">Tus favoritos</h3>':`<nav class="tp-cats" aria-label="Categorías">${CATS.map(([k,t,i])=>accion('cat',k,icon(i,24)+`<span>${esc(t||productName({family:k},g.s.date))}</span>`,v.cat===k?'on':'',`aria-pressed="${v.cat===k}"`)).join('')}</nav>
    <div class="tp-pills">${pildora('estado','usado','Segunda mano',v.estado==='usado')}${pildora('estado','nuevo','A estrenar',v.estado==='nuevo')}<i></i>${pildora('orden','barato','Más baratos',v.orden==='barato')}${pildora('orden','estado','Mejor estado',v.orden==='estado')}${pildora('orden','caro','Más caros',v.orden==='caro')}</div>`}
    <div id="tp-lista">${rejilla(g)}</div>`;
}
const vendedor=(a)=>`<div class="tp-seller"><span class="tp-face" style="--c:${['#d8f3ee','#ffe6c9','#e5dcff','#ffd9de','#d9ecff'][a.vendedor.nombre.length%5]}">${a.vendedor.fabrica?brandLogo(a.vendedor.nombre,{decorative:true}):esc(a.vendedor.nombre[0])}</span>
  <span><b>${esc(a.vendedor.nombre)}</b><small>${estrellas(a.vendedor.nota)} ${num(a.vendedor.ventas)} ventas</small></span>${a.vendedor.pro?'<i class="tp-pro">PRO</i>':''}</div>`;
function ficha(g,id){
  const a=busca(g.s,id);if(!a)return '<div class="tp-empty"><b>Este anuncio ya se ha vendido</b><p>Alguien ha sido más rápido.</p></div>';
  const p=precioDe(g.s,a),m=a.m,dato=(k,v)=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`;
  return `<div class="tp-detail"><figure class="tp-big">${foto(g,a,true)}${corazon(g.s,a)}</figure><div class="tp-info">
    <p class="tp-price">${money(p,2)}${p<a.precio?`<s>${money(a.precio,2)}</s>`:''}</p><h3>${esc(titulo(a))}</h3>
    <p class="tp-facts">${esc(estado(a))}${a.usado?', '+a.edad+' años, '+(a.quedan>1?'quedan '+a.quedan+' unidades':'última unidad'):''}</p>
    <p class="tp-text">${esc(a.texto)}</p>
    <dl>${a.usado?dato('Conservación',a.estado+' %'):''}${dato('Velocidad',num(m.speed)+' km/h')}${dato(m.freight?'Carga':'Plazas',m.freight?m.teu+' TEU':num(m.capacity))}${dato('Ancho',gaugeName(m.gauge))}${dato('Tracción',traction(m))}${dato('Entrega',date(presupuesto(g.s,a,1).fecha))}</dl>
    ${vendedor(a)}<p class="tp-place">${icon('map-pin',16)}${esc(a.vendedor.lugar)}</p>
    <p class="tp-seen">${esc(a.publicado)}${a.visto?`<span>${icon('eye',15)}${num(a.visto)}</span><span>${icon('heart',15)}${num(a.gusta)}</span>`:''}</p>
    ${accion('3d',a.model,icon('box',18)+'Verlo por dentro en 3D','tp-link')}</div></div>
    <footer class="tp-bar">${a.usado?accion('chat',a.id,'Chat','tp-btn line'):''}${accion('pagar',a.id,a.disponible===false?'Desde '+a.m.year:'Comprar','tp-btn',a.disponible===false?'disabled':'')}</footer>`;
}
function chat(g,id){
  const a=busca(g.s,id);if(!a)return ficha(g,id);
  const c=memoria(g.s).chats[id]||{turnos:[]},p=precioDe(g.s,a),abierto=!c.trato&&!c.fin;
  const ofertas=[.95,.9,.8].map(k=>Math.round(a.precio*k*100)/100);
  return `<div class="tp-chat"><div class="tp-mini">${accion('ver',a.id,`<span>${foto(g,a)}</span><b>${money(p,2)}<small>${esc(titulo(a))}</small></b>`,'')}</div>${vendedor(a)}
    <div class="tp-talk"><p>Hola, sigue disponible. ¿Te interesa?</p>${c.turnos.map(t=>t.yo?`<p class="me">Te ofrezco ${money(t.oferta,2)} por unidad${icon('check-check',14)}</p>`:`<p>${esc(t.texto)}${t.contra?` Lo mínimo, ${money(t.contra,2)}.`:''}</p>`).join('')}</div></div>
    <footer class="tp-bar wrap">${abierto?`${c.contra?accion('acepta',a.id,'Aceptar '+money(c.contra,2),'tp-btn'):''}<div class="tp-offers">${ofertas.filter(o=>!c.contra||o<c.contra).map(o=>accion('oferta',a.id+'|'+o,money(o,2),'tp-pill')).join('')}</div>`:accion('pagar',a.id,'Comprar por '+money(p,2),'tp-btn')}</footer>`;
}
function pago(g,id){
  const v=V(g),a=busca(g.s,id);if(!a)return ficha(g,id);
  v.n=Math.max(1,Math.min(a.quedan,v.n||1));
  const q=presupuesto(g.s,a,v.n,v.ya),falta=!g.s.unlimited&&q.total>g.s.cash;
  return `<div class="tp-pay"><div class="tp-mini">${accion('ver',a.id,`<span>${foto(g,a)}</span><b>${esc(titulo(a))}<small>${esc(a.vendedor.nombre)}</small></b>`,'')}</div>
    <div class="tp-step"><b>Unidades</b><span>${accion('n','-1',icon('minus',18),'','aria-label="Una menos"'+(v.n<=1?' disabled':''))}<output>${v.n}</output>${accion('n','1',icon('plus',18),'','aria-label="Una más"'+(v.n>=a.quedan?' disabled':''))}</span></div>
    ${a.usado?'':`<div class="tp-pills">${pildora('ya','','Entrega normal',!v.ya)}${pildora('ya','1','Hoy mismo, +19 %',v.ya)}</div>`}
    <dl class="tp-sum"><div><dt>Precio por unidad</dt><dd>${money(q.unidad,2)}</dd></div><div><dt>Llega el</dt><dd>${date(q.fecha)}</dd></div><div><dt>Saldo después</dt><dd>${g.s.unlimited?'Ilimitado':money(g.s.cash-q.total)}</dd></div><div class="all"><dt>Total</dt><dd>${money(q.total,2)}</dd></div></dl>
    <p class="tp-safe">${icon('shield-check',20)}Compra protegida: si el tren no arranca, te devolvemos un billete sencillo.</p></div>
    <footer class="tp-bar">${accion('compra',a.id,falta?'No te llega el saldo':'Pagar '+money(q.total,2),'tp-btn',falta?'disabled':'')}</footer>`;
}
function buzon(g){
  const c=memoria(g.s).chats,l=Object.keys(c).reverse().map(id=>[busca(g.s,id),c[id]]).filter(([a])=>a);
  return `<h3 class="tp-h">Buzón</h3>${l.length?l.map(([a,q])=>accion('chat',a.id,`<span>${foto(g,a)}</span><b>${esc(a.vendedor.nombre)}<small>${esc(titulo(a))}</small><small>${esc(q.turnos.at(-1)?.texto||'')}</small></b>`,'tp-row')).join(''):`<div class="tp-empty">${icon('message-circle',42)}<b>Sin mensajes</b><p>Regatea con un vendedor desde el chat de su anuncio.</p></div>`}`;
}
function vender(g){
  const {s,sim}=g,l=Object.values(STOCK).filter(m=>s.fleet[m.id]?.qty);
  return `<h3 class="tp-h">Vende lo que ya no usas</h3>${l.length?l.map(m=>{
    const f=s.fleet[m.id],libres=sim.ops.free[m.id]||0,no=libres<1||f.maintenance;
    return `<div class="tp-row"><span>${g.photos.image('train-photos/'+m.photo,s.date,m.name)}</span><b>${money(saleValue(m,f),2)}<small>${esc(m.name)}</small><small>${no?f.maintenance?'En el taller':'Todos en servicio':libres+(libres===1?' libre':' libres')}</small></b>${accion('vende',m.id,'Vender','tp-pill on',no?'disabled':'')}</div>`}).join(''):'<div class="tp-empty"><b>No tienes trenes que vender</b></div>'}`;
}
export function abre(g,cat=''){
  g.pop={vista:'inicio',id:'',cat,orden:'cerca',estado:'',texto:'',pila:[],pagina:'inicio/'};pinta(g);
}
function pinta(g,mantiene=false,sube=0){
  const v=V(g),dentro=['ficha','chat','pago'].includes(v.vista);
  const hijo={inicio,favoritos:inicio,ficha:()=>ficha(g,v.id),chat:()=>chat(g,v.id),pago:()=>pago(g,v.id),buzon,vender}[v.vista](g);
  const tab=(k,t,i)=>accion('ir',k,icon(i,22)+`<span>${t}</span>`,(v.vista===k?'on':'')+(k==='vender'?' up':''),v.vista===k?'aria-current="page"':'');
  const html=`<div class="tp">
    <header class="tp-top">${dentro?accion('atras','',icon('arrow-left',22),'tp-back','aria-label="Volver"'):''}${accion('ir','inicio',brandLogo('Trenespop'),'tp-logo','aria-label="Trenes Pop, inicio"')}
      ${dentro?'<i></i>':`<label class="tp-search">${icon('search',19)}<input type="search" data-pop="texto" value="${esc(v.texto)}" placeholder="Buscar en Trenes Pop" aria-label="Buscar en Trenes Pop"></label>`}
      <nav class="tp-tabs">${tab('inicio','Inicio','house')}${tab('favoritos','Favoritos','heart')}${tab('vender','Vender','circle-plus')}${tab('buzon','Buzón','message-circle')}</nav></header>
    <main class="tp-main v-${v.vista}">${hijo}</main></div>`;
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
    tp.querySelector('.tp-main').scrollTop=mantiene?0:sube;
  }
  v.pagina=v.vista+'/'+(v.id||'');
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
  'pop-3d':(g,id)=>{g.dismiss();return g.do('view-train',id)},
  'pop-compra':(g,id)=>{const v=V(g),q=compra(g.sim,id,v.n,v.ya);g.dismiss();g.changed();notice('Comprado por '+money(q.cost)+'. Llega el '+date(q.due)+'.','ok')},
  'pop-vende':(g,id)=>{const x=g.sim.sell(id);g.changed();pinta(g,true);notice('Vendido por '+money(x)+'.','ok')}
};
