import {icons} from './iconos.js';
import {clamp,file,ASSETS} from './geo.js';
import {newBrand} from './material.js';

export const VERSION='8.3.4';
export const SITE=new URL('../../',ASSETS);
export const web=name=>new URL(name,SITE).href;
export const $=(selector,root=document)=>root.querySelector(selector);
export const $$=(selector,root=document)=>[...root.querySelectorAll(selector)];
export const esc=t=>String(t??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
export const attr=esc;
export const color=(x,fallback='#177987')=>/^#[0-9a-f]{6}$/i.test(x||'')?x:fallback;
export const classes=(...list)=>list.filter(Boolean).join(' ');
export const disabled=bool=>bool?' disabled aria-disabled="true"':'';
export const checked=bool=>bool?' checked':'';
export const yes=bool=>bool?'Sí':'No';
export const selected=bool=>bool?' selected':'';
export const icon=(name,size=18,cls='')=>name?`<svg aria-hidden="true" class="i i-${name} ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${icons[name]||icons.dot}</svg>`:'';
export const btn=(action,text,symbol='',v='',cls='',opts='')=>`<button type="button" class="btn ${cls}" data-do="${action}" data-id="${esc(v)}" ${opts}>${icon(symbol,17)}<span>${esc(text)}</span></button>`;
export const ib=(action,text,symbol,v='',cls='',opts='')=>`<button type="button" class="ib ${cls}" data-do="${action}" data-id="${esc(v)}" aria-label="${esc(text)}" title="${esc(text)}" ${opts}>${icon(symbol,19)}</button>`;
export const field=(label,content,cls='',subtitle='')=>`<label class="field ${cls}"><span>${esc(label)}</span>${content}${subtitle?' <small>'+esc(subtitle)+'</small>':''}</label>`;
export const options=(array,key)=>array.map(([id,text])=>`<option value="${esc(id)}"${selected(String(key)===String(id))}>${esc(text)}</option>`).join('');
export const metric=(label,value,helper='',cls='')=>`<div class="metric ${cls}"><span>${esc(label)}</span><b>${esc(value)}</b>${helper?'<small>'+esc(helper)+'</small>':''}</div>`;
export const pair=(label,value,cls='')=>`<div class="pair ${cls}"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`;
export const ratio=(n,cls='',label='')=>`<div class="meter ${cls}" role="progressbar" aria-label="${esc(label)}" aria-valuenow="${Math.round(clamp(n||0,0,1)*100)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${100*clamp(n||0,0,1)}%"></span></div>`;
export const sub=(title,extra='')=>`<header class="sub"><h3>${esc(title)}</h3>${extra}</header>`;
export const blurb=(text,symbol='info',cls='')=>`<p class="blurb ${cls}">${icon(symbol,16)}<span>${esc(text)}</span></p>`;
export const empty=(text,caption='',symbol='route',action='')=>`<div class="empty">${icon(symbol,30)}<h3>${esc(text)}</h3>${caption?'<p>'+esc(caption)+'</p>':''}${action}</div>`;
export const tabs=(key,choices,current,cls='')=>`<div class="tabs ${cls}" role="group">${choices.map(([id,title,symbol])=>`<button data-do="${key}" data-id="${esc(id)}" class="${String(current)===String(id)?'active':''}" aria-pressed="${String(current)===String(id)}">${icon(symbol,15)}${esc(title)}</button>`).join('')}</div>`;
export const row=(action,id,title,detail='',symbol='',suffix='',cls='')=>`<button class="row ${cls}" data-do="${action}" data-id="${esc(id)}">${icon(symbol,19)}<span><b>${esc(title)}</b>${detail?'<small>'+esc(detail)+'</small>':''}</span>${suffix}${icon('chevron-right',17)}</button>`;
export const toggle=(key,on,label,caption='',group='pref')=>`<label class="switch-row"><span><b>${esc(label)}</b>${caption?'<small>'+esc(caption)+'</small>':''}</span><input type="checkbox" class="switch" data-${group}="${key}"${checked(on)}></label>`;
export const pad=x=>String(x).padStart(2,'0');
export const clock=t=>!Number.isFinite(t)?'-':pad(Math.floor((((t+1e-8)%1440)+1440)%1440/60))+':'+pad(Math.floor((((t+1e-8)%60)+60)%60));
export const readTime=s=>/^\d\d:\d\d$/.test(s)?(Number(s.slice(0,2))*60+Number(s.slice(3))):NaN;
export const travelTime=min=>!Number.isFinite(min)?'-':min<60?Math.round(min)+' min':Math.floor(min/60)+' h'+(Math.round(min%60)?' '+pad(Math.round(min%60))+' min':'');
export const dateOf=iso=>new Date(String(iso).slice(0,10)+'T12:00Z');
const formats=new Map();
export const date=(iso,form='medium')=>{
  if(!iso)return '-';
  const d=dateOf(iso);
  if(!Number.isFinite(d.getTime()))return '-';
  if(!formats.has(form)){
    const o={medium:{day:'numeric',month:'short',year:'numeric'},long:{day:'numeric',month:'long',year:'numeric'},short:{day:'numeric',month:'short'},paper:{weekday:'long',day:'numeric',month:'long',year:'numeric'},
      wd:{weekday:'short'},week:{weekday:'long'},month:{month:'long',year:'numeric'},hud:{weekday:'short',day:'numeric',month:'short',year:'numeric'}};
    formats.set(form,new Intl.DateTimeFormat('es-ES',{timeZone:'UTC',...o[form]}));
  }
  return formats.get(form).format(d).replace(/\./g,'');
};
export const initial=t=>t?t[0].toLocaleUpperCase('es')+t.slice(1):'';
const measures=Array.from({length:5},(_,i)=>new Intl.NumberFormat('es-ES',{maximumFractionDigits:i,useGrouping:'always'}));
export const num=(x,d=0)=>!Number.isFinite(+x)?'-':measures[clamp(d,0,4)].format(+x).replace(/^-0$/,'0');
export const short=(n,d=1)=>!Number.isFinite(+n)?'-':Math.abs(n)>=1e6?num(n/1e6,d)+' M':Math.abs(n)>=1e4?num(n/1e3,d)+' mil':num(n);
export const money=(m,d=1)=>!Number.isFinite(+m)?'-':Math.abs(m)<1&&m!==0?num(m*1e6)+' €':num(+m,d)+' M€';
export const cash=(m,d=1)=>num(m,d)+' M€';
export const euro=(m,d=2)=>num(m,d)+' €';
export const signed=(n,fn=money)=>(n>0?'+':'')+fn(n);
export const distanceLabel=(km,d=1)=>km<1?num(km*1000)+' m':num(km,d)+' km';
export const pct=(n,d=0)=>num(n*100,d)+' %';
export const labelMonth=(n)=>n<12?n+' '+(n===1?'mes':'meses'):Math.floor(n/12)+' '+(n<24?'año':'años')+(n%12?' y '+n%12+' '+(n%12===1?'mes':'meses'):'');
export const signClass=n=>n<0?'negative':n>0?'positive':'';
// Los datos y las fichas unen partes con puntos medios y guiones largos. En pantalla
// se leen con comas y guiones normales, que es como se escribe un letrero.
export const prosa=t=>String(t??'').replace(/, /g,', ').replace(/ [–—] /g,' - ').replace(/(\w)[–—](?=\w)/g,'$1-');
export const setText=(el,value)=>{value=prosa(value);if(el&&el.textContent!==value)el.textContent=value};
export const escapeFile=s=>String(s||'').replace(/[^a-zA-Z0-9_.-]/g,'-');
export function saveFile(name,data,type='application/json'){
  const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');
  a.href=url;a.download=escapeFile(name);a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
export function csv(rows){
  return '\uFEFF'+rows.map(a=>a.map(v=>{
    const t=String(v??'');return '"'+(/^[=+@\-\t\r]/.test(t)?"'":'')+t.replaceAll('"','""')+'"';
  }).join(';')).join('\r\n');
}
export function enterImage(node){
  const href=node.dataset.alternative;
  if(href){delete node.dataset.alternative;node.src=href}
  else if(node.dataset.fallback){delete node.dataset.fallback;node.src=file('red/media/sierra.webp')}
  else node.hidden=true;
}
export class PhotoLibrary{
  constructor(){this.items=new Map()}
  async load(){
    try{
      const data=await fetch(file('fototeca/manifest.json')).then(r=>r.json());
      this.items=new Map(data.items.map(o=>[o.id,o]));
      this.ready=true;
    }catch{this.ready=false}
    return this;
  }
  url(id,day){
    const row=this.items.get(id);
    return row?file(newBrand(day)&&row.url2027?row.url2027:row.url):file('red/media/'+(id.includes('tren')?'anden':'sierra')+(newBrand(day)?'-2027':'')+'.webp');
  }
  image(id,day,alt,cls='',eager=false,card=false){
    const row=this.items.get(id),mini=row?.[newBrand(day)?'mini2027':'mini'];
    const src=card&&mini?file(mini.url):this.url(id,day);
    // El inventario ya incluye el primer encuadre. Así la tarjeta puede
    // ocupar su sitio antes de que llegue la lámina de la edición elegida.
    const preview=mini&&/^[a-zA-Z0-9+/=]+$/.test(mini.sample)?
      ` style="background:center/cover no-repeat url(data:image/webp;base64,${mini.sample})"`:'';
    return `<img class="${cls}" src="${esc(src)}" alt="${esc(alt)}" data-fallback="yes" loading="${eager?'eager':'lazy'}" decoding="async"${preview}>`;
  }
}
export function notice(text,kind='info',action='',caption='',time=4100){
  const area=$('#notices');
  if(!area)return;
  const n=document.createElement('div');n.className='toast toast-'+kind;
  const symbol=({ok:'circle-check',warn:'triangle-alert',info:'info',train:'train-front',news:'newspaper',save:'save',work:'construction'})[kind]||'info';
  n.innerHTML=icon(symbol,19)+'<span>'+esc(prosa(text))+'</span>'+(action?btn(action,caption||'Ver','','','tiny'):'')+ib('dismiss','Cerrar aviso','x','','small');
  area.append(n);
  while(area.children.length>3)area.firstElementChild.remove();
  const close=()=>{n.classList.add('vanish');setTimeout(()=>n.remove(),180)};
  // Con una noticia abierta en el centro el aviso espera detrás, sin gastar su tiempo.
  let id;const cuenta=()=>{id=document.querySelector('.titular')?setTimeout(cuenta,400):setTimeout(()=>document.querySelector('.titular')?cuenta():close(),time)};
  cuenta();
  n.addEventListener('click',()=>{clearTimeout(id);close()},{once:true});
}
export function progress(message='Preparando la red…',subtitle='',cancellable=false){
  return `<div class="loading"><div class="load-track"><i></i><i></i><i></i><i></i><i></i></div><b>${esc(message)}</b><span>${esc(subtitle)}</span>${cancellable?btn('cancel-load','Volver','arrow-left','','ghost'):''}</div>`;
}

// Cambia solo lo que es distinto: las fotos, el foco y la posición siguen en su sitio.
const clave=n=>n.nodeType===1?n.dataset.key||'':'';
export function funde(viejo,nuevo){
  // Tocar las medidas de un lienzo lo borra: las pone quien lo pinta.
  const suyo=viejo.localName==='canvas'?n=>n==='width'||n==='height':()=>false;
  for(const {name} of [...viejo.attributes])if(!nuevo.hasAttribute(name)&&!suyo(name))viejo.removeAttribute(name);
  for(const {name,value} of nuevo.attributes)if(viejo.getAttribute(name)!==value&&!suyo(name))viejo.setAttribute(name,value);
  if(viejo.localName==='input'&&viejo!==document.activeElement&&viejo.value!==nuevo.value)viejo.value=nuevo.value;
  const claves=new Map();
  for(const n of viejo.childNodes)if(clave(n))claves.set(clave(n),n);
  let sitio=viejo.firstChild;
  for(const n of [...nuevo.childNodes]){
    const k=clave(n);
    let igual=k?claves.get(k):sitio&&!clave(sitio)?sitio:null;
    if(igual&&(igual.nodeType!==n.nodeType||igual.nodeName!==n.nodeName))igual=null;
    if(!igual){viejo.insertBefore(n,sitio);continue}
    if(igual!==sitio)viejo.insertBefore(igual,sitio);else sitio=sitio.nextSibling;
    if(n.nodeType===1)funde(igual,n);else if(igual.nodeValue!==n.nodeValue)igual.nodeValue=n.nodeValue;
  }
  while(sitio){const n=sitio;sitio=sitio.nextSibling;n.remove()}
}
