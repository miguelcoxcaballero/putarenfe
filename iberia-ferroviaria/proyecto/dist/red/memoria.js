import {btn,ib,esc,num,date,clock,money,web} from './ui.js';
import {hoja,pasa} from './cabina.js';
import {fotoPartida} from './portada.js';
import {scenario} from './campanas.js';

const key='iberia-8-',catalog=key+'index';
export const getLocal=(name,fallback=null)=>{try{return JSON.parse(localStorage.getItem(name))??fallback}catch{return fallback}};
const store=(name,value)=>{try{localStorage.setItem(name,JSON.stringify(value));return true}catch{return false}};
export const oldSave=()=>!!getLocal('iberia-ferroviaria-v2')||!!getLocal('tenfe-rescate-v1');
// Antes el ordenador arrancaba clavado en «Alto». Ahora todos empiezan en automático.
const afina=o=>o.fluido?o:{...o,quality:o.quality==='high'?'auto':o.quality||'auto',fluido:1};
export const prefs=()=>({sound:true,music:.34,effects:.55,speech:.82,autoSpeech:true,quality:'auto',online:true,graphics:'auto',reference:false,map:{},...afina(getLocal(key+'options',{}))});
export const savePrefs=p=>store(key+'options',p);
export const makeId=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);
const metadata=r=>{const {data,...short}=r;return short};
const summarize=(id,s,data,title,manual=false)=>({id,data,modified:Date.now(),date:s.date,minute:s.minute,scenario:s.scenario,
  cash:s.cash,name:s.name,lines:s.services.length,unlimited:s.unlimited,start:s.start,manual,title:title||s.name});
const request=q=>new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});
export class Archive{
  constructor(){
    const rows=getLocal(catalog,[]);
    this.list=Array.isArray(rows)?rows:[];
    this.pending=this.init();
  }
  get latest(){return this.list[0]}
  async init(){
    try{
      const open=indexedDB.open('iberia-ferroviaria-8',1);
      open.onupgradeneeded=()=>{
        open.result.createObjectStore('partidas',{keyPath:'id'});
        open.result.createObjectStore('fichas',{keyPath:'id'});
      };
      this.db=await request(open);
      this.db.onversionchange=()=>this.db.close();
      const fromDisk=await request(this.db.transaction('fichas').objectStore('fichas').getAll());
      const fallbacks=this.list.filter(row=>row.local&&!fromDisk.some(r=>r.id===row.id&&r.modified>=row.modified));
      this.list=[...fallbacks,...fromDisk.filter(r=>!fallbacks.some(t=>t.id===r.id))].sort((a,b)=>b.modified-a.modified);
      store(catalog,this.list);
    }catch{this.db=null}
  }
  async commit(row,remove=false){
    await this.pending;
    if(!this.db)throw Error('No hay almacenamiento persistente');
    const t=this.db.transaction(['partidas','fichas'],'readwrite');
    return new Promise((ok,fail)=>{
      t.oncomplete=ok;t.onabort=t.onerror=()=>fail(t.error);
      if(remove)for(const name of t.objectStoreNames)t.objectStore(name).delete(row.id);
      else{
        t.objectStore('partidas').put(row);
        t.objectStore('fichas').put(metadata(row));
      }
    });
  }
  async write(id,s,title,manual=false){
    const row=summarize(id,s,JSON.stringify(s),title,manual);
    try{
      await this.commit(row);
      try{localStorage.removeItem(key+id)}catch{}
    }catch{
      if(!store(key+id,row.data))throw Error('El navegador no ha podido guardar. Descarga una copia en Partidas.');
      row.local=true;
    }
    this.list=[metadata(row),...this.list.filter(r=>r.id!==id)];
    store(catalog,this.list);
    return id;
  }
  async read(id){
    await this.pending;
    const fallback=getLocal(key+id);
    if(fallback)return fallback;
    if(this.db){
      const row=await request(this.db.transaction('partidas').objectStore('partidas').get(id));
      if(row)return row.data;
    }
    throw Error('Esta partida ya no está en este navegador.');
  }
  async remove(id){
    await this.pending;
    if(this.db)await this.commit({id},true);
    try{localStorage.removeItem(key+id)}catch{}
    this.list=this.list.filter(r=>r.id!==id);
    store(catalog,this.list);
  }
  // La última partida, a sangre; las demás, en lista. Pasa de página, nunca se desplaza.
  screen(playing){
    const dt=new Intl.DateTimeFormat('es-ES',{dateStyle:'short',timeStyle:'short'}),movil=globalThis.innerWidth<=720||globalThis.innerHeight<640;
    const [ultima,...resto]=this.list,de=movil?4:Math.min(9,Math.max(5,Math.floor((Math.min(innerHeight-52,900)-130)/80)));
    const total=Math.max(1,Math.ceil(resto.length/de)),aqui=Math.min(hoja('guardadas'),total-1);
    const nota=r=>`${r.manual?'Copia':'Autoguardado'}, ${dt.format(r.modified)}`,llaves=r=>ib('export-slot','Descargar','download',r.id)+ib('delete-slot','Borrar','trash-2',r.id),caja=r=>r.unlimited?'Sin límite':money(r.cash);
    const fila=r=>`<li><button type="button" class="cab-partida" data-do="load" data-id="${esc(r.id)}" title="${nota(r)}"><img src="${fotoPartida(r.scenario,r.date)}" alt=""><span><b>${esc(r.title)}</b><small>${esc(scenario(r.scenario).name)}</small></span><span><b>${date(r.date)}</b><small>${clock(r.minute)}</small></span><span><b>${caja(r)}</b><small>${num(r.lines)} líneas</small></span></button>${llaves(r)}</li>`;
    const grande=r=>`<section class="cab-ultima"><img src="${fotoPartida(r.scenario,r.date)}" alt=""><div><h3>${esc(r.title)}</h3><p>${esc(scenario(r.scenario).name)}</p>
      <dl><div><dt>${clock(r.minute)}</dt><dd>${date(r.date)}</dd></div><div><dt>Caja</dt><dd>${caja(r)}</dd></div><div><dt>Líneas</dt><dd>${num(r.lines)}</dd></div></dl>
      <div class="cab-ultima-pie"><button type="button" class="btn primary" data-do="load" data-id="${esc(r.id)}" title="${nota(r)}">Cargar</button>${llaves(r)}</div></div></section>`;
    const lista=Array.from({length:total},(_,p)=>`<ul${p===aqui?'':' hidden'}>${resto.slice(p*de,p*de+de).map(fila).join('')}</ul>`).join('');
    return `<div class="cab-guardadas"><div class="cab-guardadas-cuerpo${resto.length?'':' sola'}">${ultima?grande(ultima):'<div class="vacio"><b>Aún no hay partidas</b></div>'}${resto.length?`<div data-paginas="guardadas" class="cab-partidas">${lista}</div>`:''}</div>
      <footer>${playing?`${btn('save','Guardar ahora')}${btn('duplicate','Crear copia')}${btn('export','Descargar')}`:''}${btn('import','Importar')}<input type="file" id="import-file" accept=".json,application/json" hidden><a class="btn" href="${web('clasico.html')}">Partidas 7.x</a>${pasa('guardadas',total,aqui)}</footer></div>`;
  }
}
