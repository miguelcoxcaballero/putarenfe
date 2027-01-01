// Guion de la estación: qué avisos suenan, cuándo y a qué velocidad. Hay un solo
// altavoz, así que van en fila y nunca se pisan. Los trenes obedecen al guion: el que
// llega asoma cuando empieza su aviso, y el que sale cierra puertas cuando acaba el suyo.
import {dwellTime,clearanceAt,runIn} from '../../estaciones/replay.js';
import {lineaDe} from '../pantallas/adif.js';

export const clave=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const PRODUCTOS=[[/avlo|avmi/i,'avlo'],[/avant/i,'avant'],[/euromed/i,'euromed'],[/^ave/i,'ave'],[/alvia/i,'alvia'],[/intercity/i,'intercity'],[/ouigo|ouioui/i,'ouigo'],[/iryo|yair/i,'iryo'],[/media|^md/i,'md'],[/regional/i,'regional'],[/cercan|rodal|retard/i,'cercanias']];
export const pausa=k=>k[0]==='f'?.24:/^[hp]:/.test(k)?.03:.1;
const SINTONIA=2.1,ENTRE=.55;
// Del final del aviso a la salida: pitido, cierre de puertas y arranque, en segundos.
export const CIERRE=11.6/60;
// Con el reloj deprisa se habla más deprisa, sin cambiar el tono de la voz.
const VELOCIDAD=[[1,1],[2,1.14],[3,1.24],[5,1.38],[15,1.8],[30,2.1]];
export function velocidad(ritmo){
  for(let i=1;i<VELOCIDAD.length;i++){const [a,x]=VELOCIDAD[i-1],[b,y]=VELOCIDAD[i];if(ritmo<=b)return x+(y-x)*Math.max(0,ritmo-a)/(b-a)}
  return 2.1;
}
const unidad=r=>r.tren||r.key;
const base=r=>r.base||=(()=>{const sale=clearanceAt(r,r.at??0);return {sale,llega:sale-dwellTime(r)}})();

export class Guion{
  // indices: {es, en, propia}: duración de cada fragmento grabado.
  constructor(indices){this.indices=indices;this.avisos=[];this.hechos=new Map();this.desde=null}
  // Primera versión grabada de cada trozo; null si falta alguno imprescindible.
  lee(v,lista){
    const d=this.indices[v];if(!d||!lista)return null;const r=[];
    for(const k of lista){
      if(!k)continue;
      const L=Array.isArray(k)?k:[k],x=L.find(q=>q&&d[q]);
      if(x)r.push(x);else if(!Array.isArray(k))return null;
    }
    return r.length?r:null;
  }
  // nivel 0: todas las lenguas. 1: sin inglés. 2: una lengua. 3: solo lo esencial. 4: y más deprisa.
  monta(q,nivel,ritmo){
    const t=nivel>2?q.corto:q.texto,es=this.lee('es',t.es),en=this.lee('en',t.en),propia=this.lee('propia',t.es);
    if(!es)return null;
    const L=nivel===0?[['propia',propia],['es',es],['en',en]]:nivel===1?[['propia',propia],['es',es]]:propia&&q.turno?[['propia',propia]]:[['es',es]];
    const frases=L.filter(x=>x[1]),sintonia=nivel<3,vel=Math.min(2.4,velocidad(ritmo)*(nivel>3?1.22:1));
    let s=sintonia?SINTONIA/Math.min(1.5,vel):0;
    for(const [v,l] of frases)s+=l.reduce((n,k)=>n+this.indices[v][k][2]/vel+pausa(k)/vel,0)+ENTRE/vel;
    return {frases,sintonia,vel,dura:(s+.25)*ritmo/60,nivel};
  }
  textos(r,entra,via){
    const local=r.type==='cer'||r.local,l=lineaDe(r),fin=r.last||r.arrivalOnly;
    const pie=l&&('l:'+l.texto.replace('-','').replace(/[A-Z]$/,c=>/\d/.test(l.texto.at(-2)||'')?c.toLowerCase():c));
    const prod='p:'+(PRODUCTOS.find(([e])=>e.test(r.product))?.[1]||(local?'cercanias':'tren'));
    const dest=['d:'+clave(r.destination)],orig=['o:'+clave(r.origin||r.origen)];
    if(entra)return {texto:{es:fin?[[pie,prod],orig,'f:llegada',`v:${via}`,local?null:'f:fin']:local?['f:entra',[pie,prod],dest,`v:${via}`]:[prod,dest,'f:llegada',`v:${via}`],
      en:local?null:[prod,fin?orig:dest,'f:llegada',`w:${via}`,fin?'f:fin':null]},
      corto:{es:fin?[[pie,prod],orig,`v:${via}`]:[[pie,prod],dest,`v:${via}`]}};
    return {texto:{es:['f:atencion',prod,dest,`V:${via}`,'f:enbreve'],en:[prod,dest,`V:${via}`,'f:enbreve']},corto:{es:[prod,dest,'f:enbreve']},prod,dest};
  }
  // filas: trenes con vía. Cambia su «estancia» (llegada y salida exactas, en minutos).
  traza(filas,m,ritmo=1,dia=''){
    if(this.desde===null||dia!==this.dia||Math.abs(m-this.m)>3*Math.max(1,ritmo/10)||m<this.m-.05){
      this.hechos.clear();this.desde=m;this.avisos=[];this.general=m+1.2;this.dia=dia;
    }
    this.m=m;
    const vias=new Map(),trenes=new Map(),eventos=[];
    for(const r of filas){
      if(!r.track||r.freight)continue;
      const u=unidad(r),b=base(r);let t=trenes.get(u);
      if(!t)trenes.set(u,t={llega:b.llega,sale:b.sale,b,filas:[]});
      t.filas.push(r);
    }
    for(const t of trenes.values()){
      for(const r of t.filas){
        const via=/^\d+$/.test(r.platform)&&+r.platform<=40?+r.platform:null,local=r.type==='cer'||r.local,fin=r.last||r.arrivalOnly,asoma=runIn(r)/60;
        const tarde=t.b.sale<m-3||t.b.llega>m+22+ritmo;
        if(tarde||!via)continue;
        const turno=r.key.length%2;
        if(!r.first)eventos.push({clave:r.key+'e',t,r,entra:true,asoma,p:t.b.llega-asoma,turno,via});
        if(!fin&&!local)eventos.push({clave:r.key+'s',t,r,entra:false,p:t.b.sale-CIERRE-.25,turno,via});
      }
    }
    eventos.sort((a,b)=>a.p-b.p);
    let libre=-Infinity;const plan=[];
    for(const q of eventos){const h=this.hechos.get(q.clave);if(h){q.hecho=h;if(!h.mudo)libre=Math.max(libre,h.fin)}}
    const pend=eventos.filter(q=>!q.hecho);
    // Lo que dura cada aviso en cada nivel, para saber si caben los que vienen.
    for(const q of pend){Object.assign(q,this.textos(q.r,q.entra,q.via));q.v=[0,1,2,3,4].map(n=>this.monta(q,n,ritmo));if(!q.entra&&q.v[0])q.p=q.t.b.sale-CIERRE-q.v[ritmo>5?3:0].dura}
    pend.sort((a,b)=>a.p-b.p);
    for(const q of eventos)if(q.hecho)this.aplica(q,q.hecho);
    const W=4+ritmo*.22,margen=1.6+ritmo*.11;
    for(let i=0;i<pend.length;i++){
      const q=pend[i];
      if(!q.v[0]||q.p<this.desde-.02&&q.entra||q.t.b.sale<m){this.mudo(q);continue}
      let n=0;
      for(;n<4;n++){let s=0;for(let j=i;j<pend.length&&pend[j].p<q.p+W;j++)s+=pend[j].v[n]?.dura||0;if(s<=(q.p+W-Math.max(libre,q.p,m))*.93)break}
      const gap=.012*ritmo;let v,ini,tardio;
      // Si no llega a tiempo, antes se acorta que se calla.
      for(;;n++){
        v=q.v[n];
        ini=q.entra?Math.max(q.p,libre+gap,m):Math.max(q.t.b.sale-CIERRE-v.dura,libre+gap,q.t.llega+.12,m);
        tardio=q.entra?ini-q.p:ini+v.dura+CIERRE-q.t.b.sale;
        if(n>=4||tardio<=margen*.6)break;
      }
      if(tardio>margen){this.mudo(q);continue}
      const a={clave:q.clave,inicio:ini,fin:ini+v.dura,vel:v.vel,sintonia:v.sintonia,frases:v.frases,nivel:v.nivel,entra:q.entra,tren:unidad(q.r)};
      libre=a.fin;plan.push(a);this.aplica(q,a);
      if(ini<=m+1e-6)this.hechos.set(q.clave,a);
    }
    this.rellena(filas,plan,m,ritmo);
    for(const a of this.hechos.values())if(!a.mudo&&a.fin>m-1)plan.push(a);
    this.avisos=[...new Set(plan)].sort((a,b)=>a.inicio-b.inicio);
    if(this.hechos.size>500)for(const k of [...this.hechos.keys()].slice(0,200))this.hechos.delete(k);
    for(const t of trenes.values()){
      // Un tren de paso conserva su parada aunque haya entrado más tarde.
      const parada=t.b.sale-t.b.llega;if(!t.sale_)t.sale=Math.max(t.sale,t.llega+Math.min(parada,parada>12?6:parada));
      for(const r of t.filas){if(r.estancia)Object.assign(r.estancia,{llega:t.llega,sale:t.sale});else r.estancia={llega:t.llega,sale:t.sale}}
    }
    return this.avisos;
  }
  aplica(q,a){if(a.mudo)return;if(q.entra)q.t.llega=a.inicio+q.asoma;else{q.t.sale=a.fin+CIERRE;q.t.sale_=true}}
  mudo(q){if(q.p<=this.m)this.hechos.set(q.clave,{mudo:true,p:q.p})}
  // Retrasos, llamadas al control y avisos generales, solo en los huecos.
  rellena(filas,plan,m,ritmo){
    if(ritmo>5)return;
    plan.sort((a,b)=>a.inicio-b.inicio);
    const ya=[...this.hechos.values()].filter(a=>!a.mudo&&a.fin>m);
    const mete=(k,a,b,texto)=>{
      if(this.hechos.has(k)||b<m)return;
      for(const n of [0,1,2]){
        const v=this.monta({texto,turno:0},n,ritmo);if(!v)return;
        let t=Math.max(a,m);const L=[...ya,...plan].sort((x,y)=>x.inicio-y.inicio);
        for(const x of L)if(t+v.dura+.02>x.inicio&&t<x.fin+.02)t=x.fin+.03;
        if(t>b)continue;
        const q={clave:k,inicio:t,fin:t+v.dura,vel:v.vel,sintonia:true,frases:v.frases,nivel:n,relleno:true};
        plan.push(q);if(t<=m+1e-6)this.hechos.set(k,q);return;
      }
    };
    for(const r of filas){
      if(!r.track||r.last||r.arrivalOnly||r.type==='cer'||r.local||!r.estancia)continue;
      const via=/^\d+$/.test(r.platform)?+r.platform:null,{llega,sale}=r.estancia,falta=sale-m;if(!via||falta<1||falta>18)continue;
      const {prod,dest}=this.textos(r,false,via),hh=Math.floor((((r.dep%1440)+1440)%1440)/60),mm=Math.floor(((r.dep%60)+60)%60),retraso=Math.round(r.delay||0);
      if(retraso>=5){const n=`r:${Math.min(60,Math.round(retraso/5)*5)}`;mete(r.key+'r',sale-15,sale-5,{es:['f:atencion',prod,dest,n,'f:disculpas'],en:[prod,dest,n,'f:disculpas']})}
      const a=sale-llega>2.5?Math.max(llega+.3,sale-10):sale-5;
      mete(r.key+'a',a,sale-1.5,{es:[prod,dest,`h:${hh}`,mm?`m:${mm}`:null,`v:${via}`,'f:acceso'],en:[prod,dest,`h:${hh}`,`m:${mm}`,`v:${via}`,'f:acceso']});
    }
    if(m>this.general-1){
      const f=['equipaje','humo','abandono'][Math.floor(this.general)%3],k='g'+Math.round(this.general*10);
      mete(k,this.general,this.general+6,{es:[f==='equipaje'?null:'f:atencion','f:'+f,'f:gracias'],en:['f:'+f,'f:gracias']});
      if(this.hechos.has(k)||m>this.general+6)this.general=m+8+(this.hechos.size%4);
    }
  }
}
// Índices de duración de las voces de una estación.
const listas=new Map();
export function cargarIndices(lengua){
  const uno=l=>{if(!listas.has(l))listas.set(l,fetch(new URL('voz-'+l+'.json',import.meta.url)).then(r=>r.ok?r.json():{}).catch(()=>{listas.delete(l);return {}}));return listas.get(l)};
  return Promise.all([uno('es'),uno('en'),lengua?uno(lengua):null]).then(([es,en,propia])=>({es,en,propia}));
}
