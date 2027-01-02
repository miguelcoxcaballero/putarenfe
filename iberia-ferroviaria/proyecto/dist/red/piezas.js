// Piezas visuales comunes de todos los menús. Regla de la casa: primero el dibujo, después la cifra
// y, solo si hace falta, una palabra. Lo que necesite explicarse va detrás de una «pista».
import {esc,icon,num,disabled} from './ui.js';
import {picto} from './pictos.js';
const media=ruta=>new URL('media/'+ruta,import.meta.url).href;
const lim=n=>Math.max(0,Math.min(1,Number.isFinite(+n)?+n:0));

// Pictograma de señalética, de un solo color. Con `titulo` se lee en voz alta; sin él es adorno.
export const obj=(nombre,lado=24,cls='',titulo='')=>picto(nombre,lado,'obj '+cls,esc(titulo));
// Objeto en 3D de ten fe (billete, tren, estación…), solo para usarlo en grande.
export const objeto3d=(nombre,lado=160,titulo='')=>`<img class="objeto3d" src="${media('objetos/'+nombre+'.webp')}" width="${lado}" height="${lado}" alt="${esc(titulo)}" decoding="async" draggable="false">`;
export const diorama=nombre=>media('dioramas/'+nombre+'.webp');

// Qué icono y qué maqueta lleva cada ventana.
const MARCOS={
  lines:['tren-av','lineas'],line:['tren-av','lineas'],editor:['via','lineas'],schedules:['reloj','horarios'],journey:['billete','horarios'],train:['tren-av','lineas'],connections:['reloj','horarios'],combination:['billete','horarios'],
  dispatch:['puesto','control'],'incident-train':['aviso','averia'],
  build:['excavadora','construir'],projects:['grua','construir'],project:['casco','construir'],infra:['catenaria','construir'],engineering:['plano','construir'],
  stations:['estacion','estaciones'],place:['estacion','estaciones'],management:['anden','estaciones'],slots:['anden','andenes'],rivals:['versus','competencia'],
  fleet:['tren-cercanias','trenes'],model:['tren-av','trenes'],finances:['monedas','finanzas'],
  goals:['trofeo','retos'],campaign:['bandera','retos'],achievements:['medalla','retos'],platform:['megafono','noticia'],annual:['grafica','finanzas'],direction:['estrella','retos'],
  policies:['balanza','direccion'],measure:['balanza','direccion'],territory:['pueblo','pueblos'],'request-line':['mano','pueblos'],town:['pueblo','pueblos'],
  boardroom:['viajeros','direccion'],commissions:['buzon','direccion'],assignment:['carta','direccion'],guide:['libro','ayuda'],cargo:['contenedor','mercancias'],
  layers:['mapa','pueblos'],lookup:['lupa','pueblos'],
  'game-menu':['cafe','partida'],saves:['archivador','partida'],duplicate:['archivador','partida'],scenarios:['mapa','lineas'],settings:['engranaje','ajustes'],help:['libro','ayuda'],calendar:['calendario','calendario'],
  music:['vinilo','musica'],areas:['brujula','pueblos'],'land-info':['suelo','construir'],sources:['mapa','pueblos'],credits:['estrella','musica'],failed:['aviso','averia'],confirm:['contrato','']
};
export const marcoDe=(clase)=>{const m=MARCOS[clase]||['estrella',''];return {objeto:m[0],escena:m[1]}};
// Cabecera común, sobria: título, fichas hermanas y botones, siempre en el mismo sitio.
// Una pantalla que sea una escena a sangre puede poner la suya: cabeceras.set('lines',(clase,titulo,
// {sobre,antes,botones,extra,plegar,cerrar,pestanas,id,g,p})=>html), con un <h2> y los botones que recibe.
export const cabeceras=new Map();
export const marquesina=(clase,titulo,{antes='',botones='',sobre='',id='',pestanas=''}={})=>
  `<header class="marquesina">${antes}<h2${id?` id="${id}"`:''}>${esc(titulo)}${sobre?`<small>${esc(sobre)}</small>`:''}</h2>${pestanas}<div class="marquesina-botones">${botones}</div></header>`;

// Cifra con su objeto. El nombre queda para quien pasa el ratón o usa lector de pantalla.
export const dato=({o,valor,nombre,nota='',tono='',accion='',id=''})=>{
  const dentro=`${obj(o,26)}<span><b>${esc(valor)}</b><small>${esc(nota||nombre)}</small></span>`,t=`title="${esc(nombre)}" aria-label="${esc(nombre+': '+valor)}"`;
  return accion?`<button type="button" class="dato ${tono}" data-do="${accion}" data-id="${esc(id)}" ${t}>${dentro}</button>`:`<div class="dato ${tono}" role="group" ${t}>${dentro}</div>`;
};
export const datos=lista=>`<div class="datos">${lista.filter(Boolean).join('')}</div>`;

// Proporción en una regla: marca fina, umbral y cifra. `alReves` cuando lo bueno es poco.
export function esfera(n,{o='',valor='',nombre='',alReves=false}={}){
  const v=lim(n),q=alReves?1-v:v,tono=q>=.8?'bien':q>=.5?'':'mal';
  return `<figure class="esfera ${tono}" title="${esc(nombre)}" role="meter" aria-label="${esc(nombre)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(v*100)}"><figcaption>${o?obj(o,22):''}<b>${esc(valor)}</b></figcaption><i style="--n:${(v*100).toFixed(1)}%"></i></figure>`;
}
// Avance sobre una vía: el trenecito está donde va la obra, el reto o el plazo.
export const recorrido=(n,{fin='bandera',nombre='',cls='',tren=''}={})=>`<div class="recorrido ${cls}" style="--n:${(lim(n)*100).toFixed(1)}" role="progressbar" aria-label="${esc(nombre)}" title="${esc(nombre)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(lim(n)*100)}">
  <i></i><span>${tren?`<img src="${tren}" alt="">`:''}</span>${fin?obj(fin,20,'fin'):''}</div>`;
// Filas de figuras: diez dibujos, los que toquen encendidos.
export const fila=(n,o='viajero',{de=10,nombre='',lado=26}={})=>`<span class="fila-figuras" title="${esc(nombre)}" role="img" aria-label="${esc(nombre)}">${Array.from({length:de},(_,i)=>obj(o,lado,i<Math.round(lim(n)*de)?'':'apagado')).join('')}</span>`;
export const cara=(n,lado=40,nombre='')=>obj(n>.72?'cara-feliz':n>.45?'cara-seria':'cara-triste',lado,'',nombre);
// Precio en monedas: el color y el signo bastan.
export const precio=(texto,{gratis=false,falta=false}={})=>`<span class="precio${gratis?' gratis':''}${falta?' falta':''}">${obj(gratis?'check':'moneda',18)}<b>${esc(texto)}</b></span>`;
// Botón grande con dibujo. `peso`: 'fuerte' (uno por pantalla), 'suave' o ''.
export const mando=({accion,id='',o='',texto,nota='',peso='',precio:p='',no=false,cls=''})=>`<button type="button" class="mando ${peso} ${cls}" data-do="${accion}" data-id="${esc(id)}"${disabled(no)}>${o?obj(o,26):''}<span><b>${esc(texto)}</b>${nota?`<small>${esc(nota)}</small>`:''}</span>${p}</button>`;
// Carta para elegir: dibujo arriba, nombre y las consecuencias en iconos.
export const carta=({accion,id='',imagen='',o='',titulo,efectos=[],precio:p='',elegida=false,no=false,cls=''})=>`<button type="button" class="naipe ${elegida?'elegida':''} ${cls}" data-do="${accion}" data-id="${esc(id)}"${elegida?' aria-pressed="true"':''}${disabled(no)}>
  <span class="naipe-dibujo">${imagen||obj(o,56)}</span><b>${esc(titulo)}</b>
  ${efectos.length?`<span class="efectos">${efectos.map(e=>efecto(...e)).join('')}</span>`:''}${p}</button>`;
// Consecuencia: dibujo y flechas. tono: 'bien', 'mal' o ''.
export const efecto=(o,texto,tono='',nombre='')=>`<span class="efecto ${tono}" title="${esc(nombre||texto)}">${obj(o,18)}<b>${esc(texto)}</b></span>`;
// Explicación a demanda: no ocupa hasta que se pide.
export const pista=(texto,cls='')=>`<details class="pista ${cls}"><summary aria-label="Más información">${icon('info',17)}</summary><p>${esc(texto)}</p></details>`;
// Fila de pestañas con dibujo. lista: [id, nombre, objeto, número pendiente]
export const fichero=(accion,lista,actual)=>`<div class="fichero" role="group">${lista.map(([id,nombre,o,n])=>`<button type="button" data-do="${accion}" data-id="${esc(id)}" aria-pressed="${String(id)===String(actual)}">${obj(o,20)}<span>${esc(nombre)}</span>${n?`<em>${num(n)}</em>`:''}</button>`).join('')}</div>`;
// Hueco sin nada que enseñar: un dibujo grande y cuatro palabras.
export const vacio=(o,texto,accion='')=>`<div class="vacio">${obj(o,64)}<b>${esc(texto)}</b>${accion}</div>`;
// Línea de viaje: origen, destino y horas, como un billete.
export const trayecto=({de,a,sale='',llega='',medio=''})=>`<div class="trayecto"><span><b>${esc(de)}</b>${sale?`<small>${esc(sale)}</small>`:''}</span><i>${medio}</i><span><b>${esc(a)}</b>${llega?`<small>${esc(llega)}</small>`:''}</span></div>`;
