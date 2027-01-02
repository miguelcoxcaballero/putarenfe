// Trenes Pop: la aplicación de compraventa de trenes.
import {FAMILIES,STOCK,productName,gaugeName,traction} from './material.js';
import {saleValue} from './partida.js';
import {brandLogo} from '../brands.js';
import {anuncios,nuevos,busca,regatea,acepta,compra,presupuesto,precioDe,memoria} from './segunda.js';
import {$,icon,esc,date,money,num,notice,funde,prosa} from './ui.js';
import {perfil,paginas} from './dibujos-empresa.js';
const V=g=>g.pop||={vista:'inicio',cat:'',orden:'cerca',estado:'',texto:''};
const norma=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const accion=(k,id,cuerpo,cls='',extra='')=>`<button type="button" data-do="pop-${k}" data-id="${esc(id)}" class="${cls}" ${extra}>${cuerpo}</button>`;
const estrellas=n=>`<span class="tp-stars" aria-label="${num(n,1)} de 5">${[1,2,3,4,5].map(i=>`<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="${n>=i-.3?'#253238':'#cfd8dd'}" d="m12 2.5 2.9 6.1 6.6.9-4.8 4.6 1.2 6.7L12 17.6l-5.9 3.2 1.2-6.7L2.5 9.5l6.6-.9z"/></svg>`).join('')}</span>`;
// Cada familia se reconoce por su tren.
const CATS=[['','Todo',''],['ave','AVE','s103'],['avant','Avant','s104'],['intercity','','s130'],['regional','','s449'],['local','Cercanías','r465'],['narrow','Vía estrecha','s3600'],['freight','Mercancías','s253']];
const titulo=a=>a.titulo||a.m.name;
// Nada se desplaza: lo que no cabe pasa a la página siguiente.
const mini=()=>($('.modal.pop')?.clientWidth||innerWidth)<=600;
const trozo=(v,l,ancho,estrecho)=>{const n=mini()?estrecho:ancho,de=Math.max(1,Math.ceil(l.length/n));v.hoja=Math.max(0,Math.min(de-1,v.hoja||0));return [l.slice(v.hoja*n,(v.hoja+1)*n),paginas('pop-hoja',v.hoja,de)]};
const plazo=a=>a.disponible===false?'Desde '+a.m.year:a.usado?a.dias+' días':Math.max(1,Math.round(a.dias/30))+' meses';
const foto=(g,a,grande=false)=>g.photos.image(a.foto?'rescate/tren-'+a.foto:'train-photos/'+a.m.photo,
  g.s.date,titulo(a),'',grande,!grande);
const estado=a=>a.usado?a.estado>78?'Como nuevo':a.estado>58?'En buen estado':'Lo ha dado todo':'Nuevo';
const corazon=(s,a)=>{const si=memoria(s).fav.includes(a.id);return accion('fav',a.id,icon('heart',19),'tp-heart'+(si?' on':''),`aria-pressed="${si}" aria-label="Guardar en favoritos"`)};
// Estado: nuevo o el porcentaje de conservación sobre su barra.
const salud=a=>`<span class="tp-salud ${!a.usado||a.estado>78?'bien':a.estado>58?'medio':'mal'}" title="${esc(estado(a))}"><i style="--n:${a.usado?a.estado:100}%"></i>${a.usado?a.estado+' %':'Nuevo'}</span>`;
const tarjeta=(g,a)=>{
  const p=precioDe(g.s,a);
  return `<article class="tp-card" data-key="${esc(a.id)}">${accion('ver',a.id,`<span class="tp-photo">${foto(g,a)}${a.destacado?'<i class="tp-tag">Destacado</i>':''}</span>
    <span class="tp-pie"><b>${money(p,2)}${p<a.precio?`<s>${money(a.precio,2)}</s>`:''}</b><small>${plazo(a)}</small><span class="tp-title">${esc(titulo(a))}</span>${salud(a)}</span>`,'tp-open')}${corazon(g.s,a)}</article>`;
};
function resultado(g){
  const v=V(g),s=g.s,q=norma(v.texto.trim());
  let l=[...(v.estado==='nuevo'?[]:anuncios(s)),...(v.estado==='usado'?[]:nuevos(s))];
  if(v.vista==='favoritos'){const f=memoria(s).fav;l=[...anuncios(s),...nuevos(s)].filter(a=>f.includes(a.id))}
  else l=l.filter(a=>(!v.cat||a.m.family===v.cat||v.cat==='ave'&&a.m.family==='avlo')&&(!q||norma([titulo(a),productName(a.m,s.date),a.vendedor.nombre,a.vendedor.lugar,traction(a.m),FAMILIES[a.m.family].label].join(' ')).includes(q)));
  const o={barato:(a,b)=>precioDe(s,a)-precioDe(s,b),caro:(a,b)=>precioDe(s,b)-precioDe(s,a),estado:(a,b)=>b.estado-a.estado,cerca:(a,b)=>(b.usado-a.usado)||(!!b.destacado-!!a.destacado)||((a.disponible===false)-(b.disponible===false))}[v.orden];
  return l.sort(o);
}
const nada=(i,t)=>`<div class="tp-empty">${icon(i,42)}<b>${t}</b></div>`;
const rejilla=g=>{
  const v=V(g),[l,nav]=trozo(v,resultado(g),6,4),fav=v.vista==='favoritos';
  return l.length?`<div class="tp-grid">${l.map(a=>tarjeta(g,a)).join('')}</div>${nav}`:nada(fav?'heart':'search',fav?'Sin favoritos':'No hay trenes así');
};
const pildora=(k,id,t,on)=>accion(k,id,esc(t),on?'on':'',`aria-pressed="${!!on}"`);
function inicio(g){
  const v=V(g),dia=g.s.date;
  if(v.vista==='favoritos')return `<div id="tp-lista" class="tp-lista">${rejilla(g)}</div>`;
  return `<nav class="tp-cats" aria-label="Categorías">${CATS.map(([k,t,m])=>accion('cat',k,`<b>${esc(t||productName({family:k},dia))}</b>${m?perfil(STOCK[m],dia):''}`,v.cat===k?'on':'',`aria-pressed="${v.cat===k}"`)).join('')}</nav>
    <div class="tp-escaparate"><div class="tp-filtros"><span>${pildora('estado','usado','Segunda mano',v.estado==='usado')}${pildora('estado','nuevo','A estrenar',v.estado==='nuevo')}</span><span>${pildora('orden','barato','Precio más bajo',v.orden==='barato')}${pildora('orden','caro','Precio más alto',v.orden==='caro')}${pildora('orden','estado','Mejor estado',v.orden==='estado')}</span></div>
    <div id="tp-lista" class="tp-lista">${rejilla(g)}</div></div>`;
}
const inicial=a=>`<span class="tp-face" aria-hidden="true">${a.vendedor.fabrica?brandLogo(a.vendedor.nombre,{decorative:true}):esc(a.vendedor.nombre[0])}</span>`;
const vendedor=a=>`<div class="tp-seller">${inicial(a)}<span><b>${esc(a.vendedor.nombre)}</b><small>${estrellas(a.vendedor.nota)}${num(a.vendedor.ventas)} ventas</small></span></div>`;
const figura=(g,a,mas='')=>`<figure class="tp-big">${foto(g,a,true)}${corazon(g.s,a)}${mas}</figure>`;
const pie=(g,a)=>`<figcaption><b>${esc(titulo(a))}</b><strong>${money(precioDe(g.s,a),2)}</strong></figcaption>`;
function ficha(g,id){
  const a=busca(g.s,id);if(!a)return nada('lock','Este tren ya se ha vendido');
  const p=precioDe(g.s,a),m=a.m,dato=(k,v)=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`;
  return `<div class="tp-dos">${figura(g,a,accion('3d',a.model,icon('box',20)+'Ver en 3D','tp-3d'))}<div class="tp-info">
    <div><h3>${esc(titulo(a))}</h3><p class="tp-price">${money(p,2)}${p<a.precio?`<s>${money(a.precio,2)}</s>`:''}</p>${salud(a)}</div>
    <dl>${dato('Velocidad',num(m.speed)+' km/h')}${dato(m.freight?'Carga':'Plazas',m.freight?m.teu+' TEU':num(m.capacity))}${dato('Ancho de vía',gaugeName(m.gauge))}${dato('Tracción',traction(m))}${a.usado?dato('Edad',a.edad+' años')+dato('Unidades',num(a.quedan)):''}${dato('Entrega',date(presupuesto(g.s,a,1).fecha))}</dl>
    <div class="tp-dice">${vendedor(a)}<p>${esc(a.texto)}</p></div>
    <footer class="tp-bar">${a.usado?accion('chat',a.id,'Negociar','tp-btn line'):''}${accion('pagar',a.id,a.disponible===false?'Desde '+a.m.year:'Comprar','tp-btn',a.disponible===false?'disabled':'')}</footer></div></div>`;
}
function chat(g,id){
  const a=busca(g.s,id);if(!a)return ficha(g,id);
  const c=memoria(g.s).chats[id]||{turnos:[]},p=precioDe(g.s,a),abierto=!c.trato&&!c.fin;
  const ofertas=[5,10,20].map(k=>[Math.round(a.precio*(100-k))/100,k]);
  return `<div class="tp-dos tp-charla">${figura(g,a,pie(g,a))}<div class="tp-info">${vendedor(a)}
    <div class="tp-talk"><p>Hola, sigue disponible.</p>${c.turnos.slice(-4).map(t=>t.yo?`<p class="me"><b>${money(t.oferta,2)}</b></p>`:`<p>${esc(t.texto)}${t.contra?` <b>${money(t.contra,2)}</b>`:''}</p>`).join('')}</div>
    <footer class="tp-bar">${abierto?`<div class="tp-offers">${ofertas.filter(([o])=>!c.contra||o<c.contra).map(([o,k])=>accion('oferta',a.id+'|'+o,`<b>${money(o,2)}</b><small>-${k} %</small>`)).join('')}</div>${c.contra?accion('acepta',a.id,'Aceptar '+money(c.contra,2),'tp-btn'):''}`:accion('pagar',a.id,'Comprar por '+money(p,2),'tp-btn')}</footer></div></div>`;
}
function pago(g,id){
  const v=V(g),a=busca(g.s,id);if(!a)return ficha(g,id);
  v.n=Math.max(1,Math.min(a.quedan,v.n||1));
  const q=presupuesto(g.s,a,v.n,v.ya),sin=g.s.unlimited,falta=!sin&&q.total>g.s.cash,gasto=sin?0:Math.min(1,q.total/Math.max(.01,g.s.cash));
  return `<div class="tp-dos tp-pay">${figura(g,a,pie(g,a))}<div class="tp-info">
    <div class="tp-step"><b>Unidades</b><span>${accion('n','-1',icon('minus',24),'','aria-label="Una menos"'+(v.n<=1?' disabled':''))}<output>${v.n}</output>${accion('n','1',icon('plus',24),'','aria-label="Una más"'+(v.n>=a.quedan?' disabled':''))}</span></div>
    ${a.usado?`<div class="tp-step"><b>Entrega</b><strong>${date(q.fecha)}</strong></div>`:`<div class="tp-envio">${accion('ya','',`<small>Entrega normal</small><b>${date(presupuesto(g.s,a,v.n,false).fecha)}</b>`,v.ya?'':'on',`aria-pressed="${!v.ya}"`)}${accion('ya','1','<small>Hoy mismo</small><b>+19 %</b>',v.ya?'on':'',`aria-pressed="${!!v.ya}"`)}</div>`}
    <div class="tp-saldo${falta?' falta':''}" style="--p:${(gasto*100).toFixed(1)}%"><div><span>Saldo<b>${sin?'Sin límite':money(g.s.cash)}</b></span><span>Después<b>${sin?'Sin límite':money(g.s.cash-q.total)}</b></span></div><i></i></div>
    <div class="tp-step total"><b>Total</b><strong>${money(q.total,2)}</strong></div>
    <footer class="tp-bar">${accion('compra',a.id,falta?'No te llega el saldo':'Pagar','tp-btn',falta?'disabled':'')}</footer></div></div>`;
}
function buzon(g){
  const v=V(g),c=memoria(g.s).chats,[l,nav]=trozo(v,Object.keys(c).reverse().map(id=>[busca(g.s,id),c[id]]).filter(([a])=>a),6,4);
  return l.length?`<div class="tp-buzon">${l.map(([a,q])=>accion('chat',a.id,`<span class="tp-mini">${foto(g,a)}</span><span><b>${esc(a.vendedor.nombre)}</b><small>${esc(titulo(a))}</small></span><strong class="${q.trato?'hecho':q.fin?'roto':''}">${money(precioDe(g.s,a),2)}<small>${q.trato?'Trato hecho':q.fin?'Sin rebaja':'Negociando'}</small></strong>`,'tp-row')).join('')}</div>${nav}`:nada('message-circle','Sin mensajes');
}
function vender(g){
  const {s,sim}=g,v=V(g),[l,nav]=trozo(v,Object.values(STOCK).filter(m=>s.fleet[m.id]?.qty),6,4);
  return l.length?`<div class="tp-grid">${l.map(m=>{
    const f=s.fleet[m.id],libres=sim.ops.free[m.id]||0,no=libres<1||f.maintenance;
    return `<article class="tp-card tp-vendo"><span class="tp-photo">${g.photos.image('train-photos/'+m.photo,s.date,m.name,'',false,true)}</span><span class="tp-pie"><span class="tp-title">${esc(m.name)}</span><small>${f.maintenance?'En el taller':libres?libres+(libres===1?' libre':' libres'):'En servicio'}</small></span>${accion('vende',m.id,'Vender por '+money(saleValue(m,f),2),'tp-btn',no?'disabled':`aria-label="Vender ${esc(m.name)}"`)}</article>`}).join('')}</div>${nav}`:nada('train-front','No tienes trenes');
}
export function abre(g,cat=''){
  g.pop={vista:'inicio',id:'',cat,orden:'cerca',estado:'',texto:'',hoja:0,pila:[],pagina:'inicio/'};pinta(g);
}
function pinta(g){
  const v=V(g),dentro=['ficha','chat','pago'].includes(v.vista);
  const hijo={inicio,favoritos:inicio,ficha:()=>ficha(g,v.id),chat:()=>chat(g,v.id),pago:()=>pago(g,v.id),buzon,vender}[v.vista](g);
  const tab=(k,t,i)=>accion('ir',k,icon(i,22)+`<span>${t}</span>`,(v.vista===k?'on':''),v.vista===k?'aria-current="page"':'');
  const html=`<div class="tp">
    <header class="tp-top">${dentro?accion('atras','',icon('arrow-left',22),'tp-back','aria-label="Volver"'):''}${accion('ir','inicio',brandLogo('Trenespop'),'tp-logo','aria-label="Trenes Pop, inicio"')}
      ${dentro?'<i></i>':`<label class="tp-search">${icon('search',19)}<input type="search" data-pop="texto" value="${esc(v.texto)}" placeholder="Buscar" aria-label="Buscar en Trenes Pop"></label>`}
      <nav class="tp-tabs">${tab('inicio','Comprar','house')}${tab('vender','Vender','circle-plus')}${tab('favoritos','Favoritos','heart')}${tab('buzon','Buzón','message-circle')}</nav></header>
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
  }
  v.pagina=v.vista+'/'+(v.id||'');
  if(tenia&&!tp.contains(document.activeElement)){const m=tp.querySelector('.tp-main');m.tabIndex=-1;m.focus({preventScroll:true})}
}
const ve=(g,vista,id='')=>{const v=V(g);(v.pila||=[]).push([v.vista,v.id,v.hoja||0]);Object.assign(v,{vista,id});pinta(g)};
export function input(g,el,value){
  if(el.dataset.pop!=='texto')return;
  const v=V(g);v.texto=String(value);v.hoja=0;
  if(v.vista!=='inicio'){v.vista='inicio';pinta(g);const i=$('.tp-search input');i?.focus();i?.setSelectionRange(v.texto.length,v.texto.length)}
  else $('#tp-lista').innerHTML=rejilla(g);
  return true;
}
const alterna=k=>(g,id)=>{const v=V(g);v[k]=v[k]===id?(k==='orden'?'cerca':''):id;v.hoja=0;pinta(g)};
export const actions={
  'trenespop':(g,id)=>abre(g,id),
  'pop-ir':(g,id)=>{const v=V(g);v.pila=[];Object.assign(v,{vista:id,id:'',hoja:0,...(id==='inicio'?{texto:'',cat:''}:{})});pinta(g)},
  'pop-atras':g=>{const v=V(g),[a,b,y]=(v.pila||[]).pop()||['inicio','',0];Object.assign(v,{vista:a,id:b,hoja:y});pinta(g)},
  'pop-hoja':(g,n)=>{V(g).hoja=+n;pinta(g)},
  'pop-cat':alterna('cat'),'pop-estado':alterna('estado'),'pop-orden':alterna('orden'),
  'pop-ver':(g,id)=>ve(g,'ficha',id),'pop-chat':(g,id)=>ve(g,'chat',id),'pop-pagar':(g,id)=>{Object.assign(V(g),{n:1,ya:false});ve(g,'pago',id)},
  'pop-fav':(g,id)=>{const f=memoria(g.s).fav,i=f.indexOf(id);if(i<0){f.push(id);if(f.length>120)f.shift()}else f.splice(i,1);pinta(g)},
  'pop-oferta':(g,id)=>{const [k,o]=id.split('|');regatea(g.s,k,+o);pinta(g)},
  'pop-acepta':(g,id)=>{acepta(g.s,id);pinta(g)},
  'pop-n':(g,id)=>{V(g).n+=+id;pinta(g)},'pop-ya':(g,id)=>{V(g).ya=!!id;pinta(g)},
  'pop-3d':(g,id)=>{g.dismiss();return g.do('view-train',id)},
  'pop-compra':(g,id)=>{const v=V(g),q=compra(g.sim,id,v.n,v.ya);g.dismiss();g.changed();notice('Comprado por '+money(q.cost)+'. Llega el '+date(q.due)+'.','ok')},
  'pop-vende':(g,id)=>{const x=g.sim.sell(id);g.changed();pinta(g);notice('Vendido por '+money(x)+'.','ok')}
};
