import {btn,ib,blurb,esc,empty,icon,num,date,clock,money,web} from './ui.js';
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
  screen(playing){
    const dt=new Intl.DateTimeFormat('es-ES',{dateStyle:'short',timeStyle:'short'});
    return `<div class="stack memory">${playing?`<div class="actions">${btn('save','Guardar ahora','save','','primary')}\n${btn('duplicate','Crear copia','copy-plus')}${btn('export','Descargar JSON','download')}</div>`:''}
      <div class="save-list">${this.list.map((r,i)=>`<div class="save-slot">
        <button data-do="load" data-id="${esc(r.id)}">${icon(r.manual?'bookmark':'history',21)}
        <span><b>${esc(r.title)} · ${date(r.date)} ${clock(r.minute)}</b><small>${esc(scenario(r.scenario).name)} · ${num(r.lines)} líneas · ${r.unlimited?'Crédito libre':money(r.cash)}</small>
        <small>${r.manual?'Copia':'Autoguardado'} · ${dt.format(r.modified)}</small></span></button>
        ${ib('export-slot','Descargar','download',r.id)}${ib('delete-slot','Borrar','trash-2',r.id,'danger')}</div>`).join('')||empty('Aún no hay partidas','Cada partida nueva se guarda por separado en este navegador.','folder-open')}</div>
      <div class="actions">${btn('import','Importar partida','upload')}<input type="file" id="import-file" accept=".json,application/json" hidden>
      <a class="btn" href="${web('clasico.html')}">${icon('archive',16)}Partidas 7.x</a></div>
      ${blurb('Guardado automático cada 30 segundos y al salir. Descarga una copia si vas a cambiar de navegador.')}</div>`;
  }
}
