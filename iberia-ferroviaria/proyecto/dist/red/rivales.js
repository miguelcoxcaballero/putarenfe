// La competencia: OuiOui y YaIré con los horarios públicos de sus operadores reales
// (procedencia en tools/rivales). Aquí se convierten en circulaciones con la misma forma
// que las del calendario, se fecha su llegada y se calcula cuánta demanda se llevan.
import {clamp} from './geo.js';

export const MARCAS={
  ouigo:{id:'ouigo',nombre:'OuiOui',tren:'Malstom de dos pisos',color:'#0f9bd7',plazas:509,tarifa:.62},
  iryo:{id:'iryo',nombre:'YaIré',tren:'Caracol Rossa',color:'#e0322d',plazas:461,tarifa:.86}
};
// Inicio aproximado de cada operador en cada estación. Un tren circula desde que
// están abiertas todas las suyas.
const DESDE={
  ouigo:{71801:'2021-05-10','04040':'2021-05-10','04104':'2021-05-10','03216':'2022-10-07','03208':'2022-10-07',60911:'2023-04-27',60600:'2023-04-27',
    '08004':'2024-04-18',10600:'2024-04-18','03410':'2024-09-05',61200:'2024-09-05',50500:'2025-01-16',51003:'2025-01-16',54413:'2025-01-16'},
  iryo:{71801:'2022-11-25','04040':'2022-11-25','04104':'2022-11-25','03216':'2022-12-16','03208':'2022-12-16',50500:'2023-03-31',51003:'2023-03-31',
    54413:'2023-03-31',37200:'2023-03-31',37700:'2023-03-31',60911:'2023-06-02',60600:'2023-06-02'}
};
export const HITOS={
  '2022-10-07':['ouigo','OuiOui llega a València','Los trenes azules entran en Joaquín Sorolla con billetes de derribo. Comparten vías y andenes con ten fe.'],
  '2022-11-25':['iryo','YaIré estrena sus trenes rojos entre Madrid y Barcelona','El tercer operador de alta velocidad empieza a circular. En el corredor compiten desde hoy tres compañías.'],
  '2022-12-16':['iryo','YaIré suma Cuenca y València','La compañía roja abre su segunda línea en menos de un mes.'],
  '2023-03-31':['iryo','YaIré baja a Andalucía','Sevilla, Córdoba y Málaga tienen ya un segundo operador de alta velocidad.'],
  '2023-04-27':['ouigo','OuiOui se estrena en Albacete y Alicante','El tren de dos pisos llega a la costa a tiempo para el verano.'],
  '2023-06-02':['iryo','YaIré pone rumbo a Alicante','La competencia por los veraneantes empieza antes que el verano.'],
  '2024-04-18':['ouigo','OuiOui pone rumbo al norte','Segovia y Valladolid entran en el mapa del tren barato.'],
  '2024-09-05':['ouigo','OuiOui alcanza Elche y Murcia','El operador azul completa el eje del sureste.'],
  '2025-01-16':['ouigo','OuiOui llega a Andalucía','Madrid, Córdoba, Sevilla y Málaga tienen desde hoy tres operadores de alta velocidad.']
};
const diaSemana=iso=>new Date(iso+'T12:00Z').getUTCDay();
const bits=n=>{let c=0;for(;n;n&=n-1)c++;return c};
const par=(a,b)=>a<b?a+'|'+b:b+'|'+a;
const kmDe=(cat,a,b)=>cat.segment(a,b,2)?.km||0;

export class Competencia{
  constructor(cat,datos){
    this.cat=cat;this.vias=Object.fromEntries(Object.entries(datos.vias).map(([c,v])=>['st'+c,v]));
    this.semana=datos.semana;this.hoy=new Map();this.cargas=new Map();this.rows=[];
    for(const [i,t] of datos.trenes.entries()){
      const calls=[],ids=[];
      for(let j=0;j<t.c.length;j+=3){
        const n=cat.byCode[t.c[j]]||(t.c[j]==='37700'&&cat.stations.find(n=>/^Puertollano/.test(n.name)&&n.index>=0));
        if(!n||n.index<0)continue;
        calls.push(n.index,t.c[j+1],t.c[j+2],0);ids.push(n.id);
      }
      if(ids.length<2)continue;
      const D=DESDE[t.o],desde=t.c.filter((_,j)=>j%3===0).map(c=>D[c]||'2021-05-10').sort().at(-1);
      this.rows.push(this.fila({product:MARCAS[t.o].nombre,rival:t.o,number:t.n,dias:t.d,desde,ids,calls,id:'rv'+i,base:i}));
    }
    this.byId=new Map(this.rows.map(r=>[r.id,r]));
    this.enlaza();
  }
  fila(r){
    const c=r.calls;
    return {...r,local:0,kind:2,from:this.cat.byIndex[c[0]],to:this.cat.byIndex[c.at(-4)],dep:c[2],arr:c.at(-3),bus:false};
  }
  // El mismo tren unos minutos antes o después.
  mueve(row,min,extra={}){
    return this.fila({...row,...extra,calls:row.calls.map((v,i)=>i%4===1||i%4===2?v+min:v)});
  }
  // Los pocos tramos sin trazado directo en el calendario se unen por la red existente.
  enlaza(){
    const cat=this.cat,faltan=new Map();
    for(const r of this.rows)for(let i=0;i<r.calls.length-4;i+=4){
      const a=r.calls[i],b=r.calls[i+4];if(!cat.segment(a,b,2))faltan.set(Math.min(a,b)+'|'+Math.max(a,b),[Math.min(a,b),Math.max(a,b)]);
    }
    if(!faltan.size)return;
    const red=new Map();
    for(const e of cat.links.values()){
      const a=cat.indexes[e.a],b=cat.indexes[e.b];if(a===undefined||b===undefined||e.g==='met')continue;
      const w=e.km*(e.k===2?1:1.6);
      for(const [x,y] of [[a,b],[b,a]]){if(!red.has(x))red.set(x,[]);red.get(x).push([y,w,e])}
    }
    for(const [a,b] of faltan.values()){
      const d=new Map([[a,0]]),de=new Map(),listo=new Set();
      while(true){
        let u=null;for(const [k,v] of d)if(!listo.has(k)&&(u===null||v<d.get(u)))u=k;
        if(u===null||u===b||d.get(u)>900)break;
        listo.add(u);
        for(const [y,w,e] of red.get(u)||[])if(d.get(u)+w<(d.get(y)??1e9)){d.set(y,d.get(u)+w);de.set(y,[u,e])}
      }
      if(!de.has(b))continue;
      const tramos=[];for(let k=b;k!==a;k=de.get(k)[0])tramos.unshift([de.get(k)[0],k,de.get(k)[1]]);
      cat.une(a,b,tramos);
    }
  }
  activos(iso,extra=[]){
    const d=diaSemana(iso);
    const lista=this.rows.filter(r=>r.desde<=iso&&r.dias>>d&1);
    for(const [k,x] of extra.entries()){
      const b=this.rows[x.base];if(b&&x.desde<=iso)lista.push(this.mueve(b,x.mueve,{id:'rx'+x.n,number:String(9000+x.n),extra:k,puja:x.puja,dias:127}));
    }
    return lista;
  }
  journey(id){return this.hoy.get(id)||this.byId.get(id)||null}
  // Peso de cada rival por par de ciudades, comparable con la prioridad de tus líneas.
  carga(s){
    const extra=s.surcos?.extra||[],vivos=this.rows.filter(r=>r.desde<=s.date),k=vivos.length+'/'+extra.map(x=>x.n).join();
    if(this.cargas.has(k))return this.cargas.get(k);
    const cat=this.cat,tot={},ciudad=id=>{const n=cat.places[id];return n?.city||n?.metro||id};
    const suma=(r,peso)=>{
      const c=r.calls,L=c.length/4;let km=[0];
      for(let i=1;i<L;i++)km.push(km[i-1]+kmDe(cat,c[i*4-4],c[i*4]));
      for(let i=0;i<L-1;i++)for(let j=i+1;j<L;j++){
        const key=r.rival+'>'+par(ciudad(r.ids[i]),ciudad(r.ids[j])),q=tot[key]??={n:0,v:0};
        q.n+=peso;q.v+=peso*(km[j]-km[i])/Math.max(5,c[j*4+1]-c[i*4+2])*60;
      }
    };
    for(const r of vivos)suma(r,bits(r.dias)/7);
    for(const x of extra)if(this.rows[x.base])suma(this.rows[x.base],1);
    const m=new Map();m.marcas={};
    for(const [key,q] of Object.entries(tot)){
      const [op,k2]=key.split('>'),freq=clamp((q.n/2/5)**.41,.2,1.92),cal=clamp((q.v/q.n/132)**.75,.45,1.62);
      const peso=.34*freq*cal*Math.min(Math.exp(-.86*(MARCAS[op].tarifa-1)),1.78);
      m.set(k2,(m.get(k2)||0)+peso);(m.marcas[op]??=new Map()).set(k2,{peso,trenes:q.n});
    }
    if(this.cargas.size>12)this.cargas.clear();
    this.cargas.set(k,m);return m;
  }
}
