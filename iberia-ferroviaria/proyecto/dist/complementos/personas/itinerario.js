// La gente de una estación, de la calle al tren y del tren a la calle. Cada viajero tiene un
// itinerario propio calculado de una semilla (estación, tren, orden): a qué hora entra y por qué
// puerta, dónde se para, su turno en el control, en qué sitio del andén espera y por qué puerta
// del tren sube. Dónde está en un instante se lee de ese itinerario con el reloj de la estación,
// así que se puede saltar de hora, rebobinar o ir a x30 y siempre sale lo mismo.
import {clamp,propios,seeded,animationTrack,trackGauge,berthAt} from '../../estaciones/layout.js';
import {contains,worldPoint,localPoint} from '../../estaciones/structure.js';
import {dwellTime,clearanceAt} from '../../estaciones/replay.js';
import {stockFor} from '../../estaciones/train.js';
import {gatePoint} from '../../estaciones/seguridad.js';
import {gradasDe,adelanta} from '../../estaciones/gradas.js';
import {streetLevel} from '../../estaciones/subsuelo.js';
import {Guion,Camino} from './guion.js';
import {CIERRE} from './tripulacion.js';
import {LIBRE,SEGURA,MURO} from './rutas.js';

const {PI,round,floor,ceil,hypot,atan2,min,max,abs,sign,cos,sin,imul}=Math,rad=a=>a*PI/180;
export const TURNO=8.65;                         // cada cuánto pasa alguien por una cinta de rayos X
const COLA=1.07,DELANTE=-2.31,RECOGE=2.34,MARGEN=150;
const num=s=>{let h=2166136261;s=String(s);for(let i=0;i<s.length;i++)h=imul(h^s.charCodeAt(i),16777619);return h>>>0};
const mezcla=(a,b)=>{let h=imul(a^b>>>15^0x9e3779b9,2246822519)^imul(b,3266489917);h^=h>>>13;h=imul(h,1274126177);return (h^h>>>16)>>>0};
const TIENDA={ticket:'taquilla',info:'info',retail:'tienda',cafe:'cafe',lounge:'sala',wc:'aseo'};

export class Itinerarios{
  constructor({layout,rutas,vestuario,fleet,bancos,detalle,puertas,densidad=1}){
    Object.assign(this,{layout,rutas,v:vestuario,fleet,bancos,detalle,puertas,densidad});
    this.semilla=num(layout.id);this.filas=[];this.planes=new Map();this.gente=[];this.fichas=new Map();
    this.accesos=this.entradas();this.controles=rutas.pasos.filter(e=>e.tipo==='control');
    for(const e of this.controles)e.fondo=this.fondo(e);
    this.tramos=new Map();this.cuentas={planes:0,personas:0,sinSitio:0};
  }
  // --- accesos: por dónde se entra desde la calle ------------------------------------
  entradas(){
    const {layout,rutas}=this,L=[],calle=streetLevel(layout);
    for(const l of layout.levels){
      const pl=rutas.planta(l),gradas=new Map((propios.has(String(layout.id))?[]:adelanta(gradasDe(layout,l),l.pies)).map(g=>[g.puerta,g])),y=l.y+.012;
      const edificio=(x,z,m=0)=>l.halls.some(h=>contains(h,x,z,m))||l.platforms.some(h=>contains(h,x,z,m));
      for(const f of l.features){
        if(!['entry','metro'].includes(f.kind)||f.hidden||f.closed)continue;
        const lateral=f.d>f.w*1.377,ancho=lateral?f.d:f.w,giro=rad(f.angle||0)+(lateral?PI/2:0),g=gradas.get(f);
        let P,den,w;
        if(g){
          // Puerta con escalinata: se entra desde la acera, peldaño a peldaño.
          P=(x,z)=>({x:g.x+cos(g.giro)*x-sin(g.giro)*z,z:g.z-sin(g.giro)*x-cos(g.giro)*z});den=1;w=g.w-1.6;
        }else{
          P=(x,z)=>({x:f.x+cos(giro)*x+sin(giro)*z,z:f.z-sin(giro)*x+cos(giro)*z});w=ancho-1.3;
          const pisa=z=>{const q=P(0,z);return pl.en(q.x,q.z)<MURO};
          den=[1.2,2.4,4,-1.2,-2.4,-4].map(z=>pisa(z)?sign(z):0).find(Boolean);
          const dentro=[4,2.5,1.2].reduce((s,z)=>s+(pisa(z)?1:0)-(pisa(-z)?1:0),0);if(dentro)den=sign(dentro);
          if(!den)continue;
        }
        const p0=P(0,den*1.3),in0=pl.cerca(p0.x,p0.z,3.6,LIBRE)||pl.cerca(p0.x,p0.z,3.6);if(!in0)continue;
        // Cuánto se puede andar por fuera sin meterse en otra cosa.
        let lejos=f.kind==='metro'?1.6:1.4;const tope=f.kind==='metro'?1.6:g?9:11;
        if(!(f.kind==='metro'))for(let d=lejos+.6;d<=tope;d+=.6){
          const q=P(0,-den*d);
          if(d>1.9&&edificio(q.x,q.z,.2)||l.tracks.some(t=>abs(t.x-q.x)<2.4&&q.z>t.z0-1&&q.z<t.z1+1)||
            l.features.some(o=>o!==f&&!['taxi','bus','entry','check'].includes(o.kind)&&contains(o,q.x,q.z,.5)))break;
          lejos=d;
        }
        L.push({f,l,metro:f.kind==='metro',w:max(0,min(w,9)),P,den,g,lejos,y,calle:l.y-calle>0&&l.y-calle<.25?calle+.012:y,
          peso:(f.kind==='metro'?1.5:1)*min(3,1+ancho/6),id:'a'+(f.fid??L.length)});
      }
    }
    if(L.length)return L;
    // Sin puertas en el plano: se llega por las escaleras de la planta que no tiene andenes.
    for(const l of layout.levels){
      if(l.platforms.length)continue;
      for(const e of rutas.pasos)if(e.b.l===l&&e.tipo==='escalera')
        L.push({l,w:.5,P:(x,z)=>({x:e.b.x+x,z:e.b.z+z}),den:1,lejos:.1,y:l.y+.012,calle:l.y+.012,peso:1,id:'e'+e.id});
    }
    return L;
  }
  // Camino a pie por una puerta, de la calle hacia dentro.
  umbral(a,r){
    const {P,den,g,y}=a,x=(r()-.5)*a.w,d=a.lejos*(a.metro?1:.8+r()*.2),pl=this.rutas.planta(a.l),q=[];
    const pon=(p,h)=>q.push([p.x,h,p.z]);
    if(g){
      const A=(g.avance||0)+1.75,n=max(1,ceil(g.alto/.168)-1),b=A+n*.34,abajo=y-g.alto;
      pon(P(x+(r()-.5)*5,-(b+2+d*.6)),abajo);pon(P(x,-b-.25),abajo);pon(P(x,-A+.1),y);pon(P(x*.8,-.4),y);
    }else{
      if(a.lejos>2.2)pon(P(x*1.3+(r()-.5)*4*min(1,d/9),-den*d),a.calle);
      pon(P(x,-den*1.35),a.calle);pon(P(x,-den*.2),y);
    }
    const p=P(x*.8,den*1.3),c=pl.cerca(p.x,p.z,2.2,LIBRE)||pl.cerca(p.x,p.z,3.6);
    return c&&{q,dentro:{l:a.l,x:c.x,z:c.z}};
  }
  // Esquinas redondeadas mientras la curva no roce una pared o una mampara.
  redondea(P){
    for(const r of [1.1,.5]){
      const c=new Camino(P,r);if(P.length<3)return c;
      let bien=true;
      for(let i=1;i<c.p.length&&bien;i++){
        const a=c.p[i-1],b=c.p[i],pl=this.suelo(b[1]);if(!pl)continue;
        if(pl.mamparas&&!pl.zona.canMove({x:a[0],z:a[2]},{x:b[0],z:b[2]},.185))bien=false;
      }
      if(bien)return c;
    }
    return new Camino(P,.12);
  }
  suelo(y){for(const pl of this.rutas.plantas.values())if(abs(pl.l.y+.012-y)<.05)return pl;return null}
  fondo(e){
    const pl=this.rutas.planta(e.a.l);let n=0;
    for(let j=0;j<6;j++){const q=gatePoint(e.f,DELANTE-j*COLA);if(pl.en(q.x,q.z)!==LIBRE)break;n=j+1}
    return n;
  }
  // --- sitios donde pararse -------------------------------------------------------------
  // { l, x, z, a: hacia dónde se mira, tipo, lado, h: número propio para repartirlos }
  get sitios(){return this._sitios||(this._sitios=this.busca())}
  busca(){
    const {layout,rutas}=this,L=[];
    const pon=(tipo,l,x,z,a,mas={})=>{
      const pl=rutas.planta(l),c=pl.cerca(x,z,.55);if(!c)return null;
      const s={tipo,l,x:c.x,z:c.z,a,lado:pl.en(c.x,c.z),h:mezcla(this.semilla,num(tipo+l.id+round(x*10)+'|'+round(z*10))),...mas};L.push(s);return s;
    };
    const asiento=(l,x,z,a,anden)=>{
      const d={x:x+sin(a)*.72,z:z+cos(a)*.72},pl=rutas.planta(l),c=pl.cerca(d.x,d.z,.5);
      if(c&&pl.zona.canMove(c,{x,z},.19))pon('asiento',l,c.x,c.z,a,{silla:{x,z},anden});
    };
    for(const l of layout.levels){
      const pl=rutas.planta(l),rnd=seeded('sitios-'+layout.id+l.id);
      if(this.bancos){
        for(const b of this.bancos){
          if(b.stock?.retired||!/^banco-(vestibulo|anden)$/.test(b.id)||abs(b.y-l.y)>.15)continue;
          const p=l.platforms.find(p=>contains(p,b.x,b.z));
          for(let k=0;k<4;k++){const d=(k-1.5)*.527;asiento(l,b.x+cos(b.giro)*d,b.z-sin(b.giro)*d,b.giro,p)}
        }
      }else this.deSerie(l,asiento);
      const salas=l.halls.filter(h=>h.style!=='sants-hotel').sort((a,b)=>b.w*b.d-a.w*a.d);
      const q=salas[0];
      if(q&&q.h>4.17&&q.w>=14&&q.d>=10){
        // Mirando el panel de salidas, por las dos caras.
        const c=worldPoint(q,0,-q.d*.254);
        if(!l.features.some(f=>contains(f,c.x,c.z,2.7)))for(let i=0;i<16;i++){
          const s=i%3===2?-1:1,w=worldPoint(q,(i%8-3.5)*min(1.5,q.w*.05)+(rnd()-.5)*.5,-q.d*.254+s*(3.3+floor(i/8)*1.5+rnd()));
          pon('panel',l,w.x,w.z,atan2(c.x-w.x,c.z-w.z));
        }
      }
      for(const f of l.features){
        const tipo=TIENDA[f.kind];if(!tipo)continue;
        const lat=f.d>f.w*1.377,s=f.x<layout.bounds.x?-1:1,w=lat?f.d:f.w,d=lat?f.w:f.d;
        // El frente; y si da a una pared, el lado por el que se llegue.
        const lados=lat?[[-s,0],[s,0],[0,-1],[0,1]]:[[0,-1],[0,1],[-1,0],[1,0]];
        for(const [nx,nz] of lados){
          const hondo=nx?f.w/2:f.d/2,an=nx?f.d:f.w,n=clamp(floor(an/1.25),1,tipo==='aseo'?2:7);let m=0;
          for(let k=0;k<n;k++){
            const t=(k-(n-1)/2)*min(1.25,an/n)*(tipo==='aseo'?1.3:1),e=hondo+.62,q=worldPoint(f,nx?nx*e:t,nz?nz*e:t),c=worldPoint(f,nx?nx*(hondo-.5):t,nz?nz*(hondo-.5):t);
            if(pl.en(q.x,q.z)===MURO)continue;
            if(pon(tipo,l,q.x,q.z,atan2(c.x-q.x,c.z-q.z),{puerta:c,f}))m++;
          }
          if(m)break;
        }
      }
      // De pie por el vestíbulo, lejos de los sitios de paso.
      for(const h of salas){
        if(h.w*h.d<50)continue;
        const n=clamp(round(h.w*h.d/70),2,60);
        for(let i=0;i<n;i++){
          const w=worldPoint(h,(rnd()-.5)*h.w*.88,(rnd()-.5)*h.d*.88),k=pl.celda(w.x,w.z);
          if(!pl.holgada(k)||l.features.some(f=>contains(f,w.x,w.z,1.9))||L.some(s=>s.l===l&&hypot(s.x-w.x,s.z-w.z)<1.5))continue;
          pon('pie',l,w.x,w.z,rnd()*2*PI-PI);
        }
      }
    }
    return L;
  }
  // Asientos que dibuja el visor cuando la estación no trae su propio mobiliario.
  deSerie(l,asiento){
    const {layout}=this;
    l.halls.filter(h=>h.style!=='sants-hotel').sort((a,b)=>b.w*b.d-a.w*a.d).forEach((h,orden)=>{
      if(h.style==='atocha-historic'||h.w<14||h.d<10)return;
      const nx=min(6,floor(h.w/17)),nz=min(4,floor(h.d/16)),g=rad(h.angle||0);
      for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
        const x=h.w*((i+.5)/nx-.5),z=h.d*((j+.5)/nz-.5),q=worldPoint(h,x,z);
        if(l.features.some(f=>contains(f,q.x,q.z,3.71)))continue;
        if(!orden&&abs(z+h.d*.254)<5&&abs(x)<6.31)continue;
        const yaw=i%2?PI:0,fila=(z,yaw)=>{for(let k=0;k<5;k++){const w=worldPoint(h,x+cos(yaw)*(k-2)*.608,z-sin(yaw)*(k-2)*.608);asiento(l,w.x,w.z,yaw+g)}};
        fila(z,yaw);if(h.w>38)fila(z+(i%2?.791:-.791),yaw+PI);
      }
    });
    for(const p of l.platforms){
      if(p.w<4.5||p.d<=7)continue;
      const res=layout.features.filter(f=>f.level===p.level&&abs(f.x-p.x)<p.w*.5).map(f=>[f.z-p.z,max(f.d,f.w)*.5]);
      const abre=(z,m=2)=>res.every(([a,k])=>abs(a-z)>k+m),nb=max(1,floor(p.d/48)),a=-p.d/2,c=p.d/2;
      for(let i=0;i<nb;i++){
        const z0=a+min(p.d*.16,13.7)+i*(p.d-8.5)/nb;let z=z0;while(!abre(z)&&z<z0+19)z+=2.8;
        if(!abre(z)||z>c-2.8||z>=c-9.5||!abre(z+5.734,3)||!(this.detalle||i%2===0))continue;
        const n=clamp(floor((p.w-2.8)/.57),2,5);
        for(let k=0;k<n;k++)asiento(l,p.x,p.z+z+5.734-(k-(n-1)/2)*.608,PI/2,p);
        if(p.w>6.1&&this.detalle)for(let k=0;k<n;k++)asiento(l,p.x-.746,p.z+z+5.734+(k-(n-1)/2)*.608,-PI/2,p);
      }
    }
  }
  // --- trenes ------------------------------------------------------------------------------
  // Dónde para un tren del tablón, entre qué horas y por dónde se sube.
  tren(row,minuto){
    if(!row.track||row.paso||row.freight)return null;
    const {layout}=this,t=animationTrack(layout,row.track);if(t.projected)return null;
    const p=layout.platforms.find(p=>p.level===t.level&&p.tracks.includes(t.n));if(!p)return null;
    const l=layout.byId.get(p.level),libre=t.z1-t.z0,gauge=trackGauge(t,row),spec={...row,gauge},local=row.type==='cer'||!!row.local;
    if(!row.model&&gauge===1000)spec.model=t.electrified===false?'s2700':'s3600';
    const stock=stockFor(spec,this.fecha,libre-8);if(stock.length>libre+8)return null;
    const estancia=dwellTime(row,t),sale=clearanceAt(row,minuto,estancia)*60,llega=sale-estancia*60,s=sign(t.x-p.x)||1;
    const sube=!(row.last||row.arrivalOnly||row.occupancy===0),baja=!(row.first||row.arrivalOccupancy===0);
    const tarde=(Number(row.delay)||0)*60;
    return {row,t,p,l,s,stock,local,sube,baja,llega,sale,estancia:estancia*60,prevista:sale-tarde,z:berthAt(layout,t,stock.length),y:t.y-.68,
      h:mezcla(this.semilla,num(row.key)),key:row.key+'|'+t.n+'|'+round(llega)+'|'+round(sale)};
  }
  // Puertas del lado del andén, con su altura. La ficha del modelo se pide con tiempo.
  ficha(q){
    const {modelo,coches,producto}={modelo:q.stock.v.model,coches:q.stock.count,producto:q.row.product},k=modelo+'|'+coches+'|'+producto;
    let f=this.fichas.get(k);
    if(!f){
      this.fichas.set(k,f={lista:!this.fleet?.cargarTren?.puertas,dato:null});
      if(!f.lista){
        const fin=d=>{if(!f.lista){f.lista=true;f.dato=d?.derecho?d:null}};
        setTimeout(fin,6000);
        Promise.resolve(this.fleet.cargarTren.puertas({modelo,producto,fecha:this.fecha,coches})).then(fin,()=>fin());
      }
    }
    return f;
  }
  deTren(q){
    if(q.puertas)return q.puertas;
    const {p,s,l,z,y}=q,f=this.ficha(q).dato,y0=l.y+.012,pl=this.rutas.planta(l);
    const lista=f&&f.largo<=q.t.z1-q.t.z0+8?f[s>0?'izquierdo':'derecho'].map(d=>({z:z+d.z,cota:y+d.y+.012})):
      this.puertas({stock:q.stock},s).map(d=>({z:z+d,cota:y0+.02}));
    const x=p.x+s*(p.w/2-.5);
    return q.puertas=lista.filter(d=>{
      if(d.z<p.z-p.d/2+1||d.z>p.z+p.d/2-1)return false;
      for(const e of [0,.35])if(pl.en(x-s*e,d.z)<MURO){d.borde=x-s*e;d.lado=pl.en(d.borde,d.z);return true}
      return false;
    }).map(d=>({...d,bajan:0}));
  }
  // --- reparto sin orden: quien tiene el número más alto se queda el sitio ------------
  gana(h,yo,rivales){const a=mezcla(h,yo.h);for(const r of rivales)if(r!==yo&&mezcla(h,r.h)>a)return false;return true}
  marco(minuto){
    const c=[];
    for(const row of this.filas){const q=this.tren(row,minuto);if(q)c.push(q)}
    return c;
  }
  // --- planes -----------------------------------------------------------------------------
  cambia(rows,fecha){this.filas=rows||[];this.fecha=fecha;this.sucio=true}
  vacia(){this.planes.clear();this.gente.length=0;this.sucio=true}
  // Hace planes hasta gastar `ms`. Devuelve true si no queda nada pendiente para esta hora.
  avanza(minuto,ms=4){
    const t=minuto*60,salto=abs(t-(this.ultimo??t));
    if(this.ultimo===undefined||salto>40||this.sucio||abs(t-this.visto)>40)this.agenda(minuto);
    this.ultimo=t;this.ahora=t;
    const fin=performance.now()+ms;
    while(this.cola.length){
      const P=this.cola[0];
      if(P.q&&!P.visita&&!this.ficha(P.q).lista){
        // Mientras llega la ficha de este tren, se adelanta con otro.
        const k=this.cola.findIndex(o=>o.visita||this.ficha(o.q).lista);if(k<0)return false;
        this.cola.splice(0,0,...this.cola.splice(k,1));continue;
      }
      P.hilo||=P.visita?this.pasean(P):P.sube?this.suben(P):this.bajan(P);
      do{
        const r=P.hilo.next();
        if(r.done){P.hecho=true;P.hilo=null;this.cola.shift();this.cuentas.planes++;break}
        // Los que aún no han salido de casa se dejan para más tarde.
        if(r.value>t+240){P.duerme=r.value-200;this.cola.shift();break}
      }while(performance.now()<fin);
      if(performance.now()>=fin)break;
    }
    return !this.cola.length;
  }
  agenda(minuto){
    const t=minuto*60;this.visto=t;this.sucio=false;
    const todos=this.marco(minuto),vivos=new Set(),cola=[];
    this.todos=todos;this.largos=todos.filter(q=>q.sube&&!q.local);
    const pide=(key,desde,hasta,mas)=>{
      if(t<desde||t>hasta)return;vivos.add(key);
      let P=this.planes.get(key);
      if(!P)this.planes.set(key,P={key,gente:[],...mas});
      // Primero lo que se está viendo; luego lo que viene.
      P.prisa=abs(t-(desde+300));if(!P.hecho&&!(P.duerme>t))cola.push(P);
    };
    for(const q of todos){
      if(q.sube)pide('s|'+q.key,q.prevista-(q.local?20:66)*60,q.sale+2,{q,sube:true});
      if(q.baja)pide('b|'+q.key,q.llega-240,q.llega+660,{q});
    }
    const b0=floor((t-1500)/600),b1=floor((t+240)/600);
    for(let b=b0;b<=b1;b++)pide('v|'+b,b*600-240,b*600+2100,{visita:b,q:this.visita(b)});
    for(const [k,P] of this.planes)if(!vivos.has(k))this.planes.delete(k);
    cola.sort((a,b)=>a.prisa-b.prisa);this.cola=cola;
    this.junta();
  }
  visita(b){return {h:mezcla(this.semilla,num('visita'+b)),prevista:b*600+900,visita:true}}
  junta(){const g=this.gente;g.length=0;for(const P of this.planes.values())for(const p of P.gente)g.push(p)}
  alta(P,p,g,t0,mas={}){
    Object.assign(p,{g,t0,t1:t0+g.T,itinerario:true,...mas});
    P.gente.push(p);this.gente.push(p);this.cuentas.personas++;
  }
  // Cuánta gente lleva cada tren: la que indica su ocupación, hasta lo que aguanta el equipo.
  cuantos(q,carga){
    const tope=q.local?(this.detalle?12:5):this.detalle?30:12,c=Number.isFinite(carga)?carga:.6;
    return max(1,round(tope*(.35+.65*min(1,c))*(.85+.3*(q.h%97)/97)*this.densidad));
  }
  // Puertas de la calle desde las que se llega a este andén, con su control si lo hay.
  *llegadas(q){
    const k='s'+q.p.fid+'|'+q.p.x+'|'+q.p.z+'|'+q.l.id,hay=this.tramos.get(k);if(hay)return hay;
    const ds=this.deTren(q),m=ds[ds.length>>1],r=[];
    if(m){
      const fin={l:q.l,x:m.borde,z:m.z},sin=e=>e.tipo==='control'||e.socorro;
      for(const a of this.accesos){
        const p=a.P(0,a.den*1.3),c=this.rutas.planta(a.l).cerca(p.x,p.z,3.6,LIBRE)||this.rutas.planta(a.l).cerca(p.x,p.z,3.6);if(!c)continue;
        const ini={l:a.l,...c};
        if(m.lado===LIBRE){
          const u=this.rutas.ruta(ini,fin,{sena:'p',evita:sin});yield;
          if(u){r.push({a,ops:[{c:null,coste:u.coste}]});continue}
        }
        const ops=[];
        for(const e of this.controles){
          if(!e.fondo)continue;
          const u=this.rutas.ruta(ini,e.a,{sena:'p',evita:sin});yield;if(!u)continue;
          const v=this.rutas.ruta(e.b,fin,{sena:'p',evita:sin});yield;if(v)ops.push({c:e,coste:u.coste+v.coste});
        }
        ops.sort((a,b)=>a.coste-b.coste);
        if(ops.length)r.push({a,ops:ops.filter(o=>o.coste<ops[0].coste+60)});
      }
    }
    const t=min(...r.map(x=>x.ops[0].coste));
    for(const x of r)x.peso=x.a.peso*(40+t)/(40+x.ops[0].coste)*(x.ops[0].coste>t+240?.15:1);
    this.tramos.set(k,r);return r;
  }
  sortea(l,u){let s=0;for(const x of l)s+=x.peso;u*=s;for(const x of l)if((u-=x.peso)<0)return x;return l.at(-1)}
  // --- suben -------------------------------------------------------------------------------
  *suben(P){
    const q=P.q,ds=this.deTren(q);if(!ds.length)return;
    const entradas=yield* this.llegadas(q);if(!entradas.length)return;
    if(q.baja)this.repartoBaja(q);
    const n=this.cuantos(q,q.row.occupancy),usados=P.usados=new Map();P.turnos=new Map();
    P.vecinos=this.todos.filter(o=>o.p===q.p&&o.sube&&abs(o.sale-q.sale)<1500);
    P.rivales=this.largos.filter(o=>abs(o.prevista-q.prevista)<3720);
    // Cuándo se puede subir: al abrir, o en la última llamada si el tren lleva horas parado.
    const E=q.estancia,desde=q.llega+(E>36*60?E-22*60+4:0)+(q.row.estancia?min(150,E*.35):q.row.first?4:min(18,E*.2));
    q.embarque=desde;q.limite=q.sale-CIERRE-1.8;
    for(const d of ds)d.desde=max(desde,d.bajan?q.llega+3.6+d.bajan*1.75+.8:0);
    for(const d of ds)d.cola=[];
    // Del más madrugador al más justo de tiempo.
    for(let i=n-1;i>=0;i--){
      yield q.prevista-(q.local?17:13+52*((i+1)/n)**1.25)*60-120;
      const r=seeded(this.semilla+'|'+q.row.key+'|'+i),tarde=!q.local&&i%19===11||q.local&&i===7&&r()<.5;
      const p=this.v.persona(r,tarde?{vale:x=>!x.lento&&!x.baston&&x.ropa!=='gabardina'}:q.local?{sinMaleta:r()<.75}:{conMaleta:r()<.35,silla:i===9&&q.h%5===0});
      p.tren=q.row.key;p.papel=tarde?'corre':'sube';p.orden=i;
      const e=this.sortea(entradas,r()),op=e.ops[floor(r()*r()*e.ops.length)];
      for(let intento=tarde?2:0;intento<3;intento++){
        const u=this.sube(P,q,p,e.a,op.c,r,i,intento);yield;
        if(u)break;
        if(intento===2)this.cuentas.sinSitio++;
      }
    }
  }
  sube(P,q,p,a,control,r,i,intento){
    const ds=q.puertas,corre=p.papel==='corre',previsto=q.prevista;
    // A qué hora llega: repartida entre una hora y cinco minutos antes; en Cercanías, mucho más justa.
    const u=(i+r())/max(1,this.cuantos(q,q.row.occupancy)),h=new Hilo(this,p,r);
    if(!h.entra(a))return false;
    const T0=()=>h.t0+h.g.T;
    h.t0=0;
    const destino=ds[floor(r()*ds.length)%ds.length],sitio=this.espera(P,q,destino,r,i);
    const ida=op=>this.rutas.ruta(h.pos,op,{clase:h.clase,sena:'c',evita:sinControl});
    let pie=0;
    const A=ida(control?control.a:sitio);if(!A)return false;pie+=A.coste;
    let B=null;if(control){B=this.rutas.ruta(control.b,sitio,{clase:h.clase,sena:'c',evita:sinControl});if(!B)return false;pie+=B.coste+14}
    const base=q.local?60+u**1.15*15*60*.95:60*(6+52*(.08+.92*u)**1.25);
    let antes=corre?pie/2.3+9:max(base,pie*1.12+75+(intento?120:0));
    h.t0=(corre?q.limite:previsto)-antes-h.g.T;h.corre=corre;
    const sobra=()=>previsto-T0()-pie*1.1-MARGEN;
    const publico=LIBRE,llamada=previsto-(q.local?840:60*(8+6*r()));
    if(!corre&&!intento){
      if(q.local){
        if(r()<.3&&sobra()>40)this.parada(h,P,q,['taquilla'],publico,r,18+r()*22);
        else if(r()<.3&&sobra()>25)this.parada(h,P,q,['panel'],publico,r,6+r()*9);
      }else if(control){
        if(sobra()>260&&r()<.62)this.parada(h,P,q,r()<.45?['taquilla','info']:r()<.5?['panel','pie']:['cafe','tienda'],publico,r,min(sobra()*.3,25+r()*90));
      }
    }
    if(control&&!this.pasa(h,P,q,control,r))return false;
    if(!corre&&intento<2&&!q.local)this.rato(h,P,q,control?SEGURA:publico,r,max(llamada,q.llega>llamada?min(q.llega-60,previsto-360):0)-(B?B.coste:A.coste));
    // Al andén, a su sitio junto a la puerta que le toca.
    if(corre){
      const fin={l:q.l,x:destino.borde,z:destino.z+(r()-.5)*.3};if(!h.ve(fin))return false;h.suelta();
      const llega=T0(),hueco=q.limite-llega-1.4;
      if(hueco<-3)return false;h.t0+=min(0,hueco-.2);
      h.mas([p0(h,h.pos),[q.p.x+q.s*(q.p.w/2-.25),q.l.y+.012,destino.z],dentro(q,destino)]);h.sale=true;h.suelta();
      this.alta(P,p,h.g,h.t0,{row:q.row.key,puertaTren:destino.z,sube:h.g.T});return true;
    }
    if(!h.ve(sitio))return false;h.suelta();
    const Q=[destino.borde-q.s*.25,q.l.y+.012,destino.z],D=dentro(q,destino),largo=hypot(Q[0]-sitio.x,Q[2]-sitio.z);
    const paso=largo/(p.v*.92)+1.2,listo=max(T0()+paso,destino.desde),sep=p.maleta?2.5:1.9;
    // Turno en la puerta: el primero libre desde que puede subir.
    let t=listo+(q.estancia>200&&q.embarque<listo+1?0:r()*min(6,max(0,q.limite-listo)*.15));const C=destino.cola;
    for(let k=0;k<C.length;k++)if(abs(C[k]-t)<sep){t=C[k]+sep;k=-1}
    if(t>q.limite)return false;
    C.push(t);
    h.espera(t-paso-T0(),q.s*PI/2,true);
    h.mas([[sitio.x,q.l.y+.012,sitio.z],Q,D]);h.sale=true;h.suelta(.92*p.v);
    this.alta(P,p,h.g,h.t0,{row:q.row.key,puertaTren:destino.z,sitioAnden:sitio});
    P.primero=min(P.primero??1e12,t);
    return true;
  }
  // Un hueco libre del andén cerca de la puerta, sin quitárselo a quien espera otro tren.
  espera(P,q,d,r,i){
    const {p,s,l}=q,pl=this.rutas.planta(l),b=p.w/2-1.25;
    for(let k=0;k<14;k++){
      const z=d.z+(r()<.5?-1:1)*(1.15+r()*(3+k*.9)),x=p.x+s*(b-r()*min(max(0,p.w/2-1.1),1.1+k*.25)),c=pl.celda(x,z);
      if(z<p.z-p.d/2+1.2||z>p.z+p.d/2-1.2||pl.en(x,z)!==d.lado||P.usados.has('p'+c))continue;
      if(!this.gana(mezcla(this.semilla,c),q,P.vecinos))continue;
      if(!pl.recto({x,z},{x:d.borde,z:d.z},true,d.lado))continue;
      P.usados.set('p'+c,1);for(const o of [1,-1,pl.nx,-pl.nx])P.usados.set('p'+(c+o),1);
      return {l,x,z};
    }
    return {l,x:d.borde-s*.4*(i%3),z:d.z};
  }
  // Cola y paso del control, en un turno que es solo suyo.
  pasa(h,P,q,c,r){
    const f=c.f,fase=(mezcla(num(f.id),this.semilla)%1000)/1000*TURNO,hs=mezcla(this.semilla,num(f.id)),n=min(c.fondo,1+floor(r()*3.2)),yaw=rad(f.angle);
    const G=(z,u)=>{const q=gatePoint(f,z,u);return {l:c.a.l,x:q.x,z:q.z}},{p}=h;
    const atras=G(DELANTE-(n-1)*COLA);
    if(!h.ve(atras))return false;h.suelta();
    const t=h.t0+h.g.T,puestos=P.turnos.get(f.id)||P.turnos.set(f.id,new Set()).get(f.id);
    const k0=ceil((t+.4-fase)/TURNO)+n;let k=-1;
    const rival=(k)=>this.largos.filter(o=>o.prevista-k*TURNO>180&&o.prevista-k*TURNO<3540);
    const fin=h.corre?k0+1:k0+40;
    for(let j=k0;j<fin;j++)if(!puestos.has(j)&&this.gana(mezcla(hs,j),q,h.corre?[]:rival(j))){k=j;break}
    if(k<0)return false;
    puestos.add(k);
    const T=k*TURNO+fase,falta=(k-n)*TURNO+fase-t;
    // Llegar un poco antes o después a la estación cuadra el turno sin quedarse plantado.
    if(h.corre){if(falta>0)h.espera(falta,yaw)}else h.t0+=falta;
    const g=h.g,parado=p.silla?'rodarParado':p.maleta?'esperarMaleta':'esperar';
    for(let j=n-1;j>=0;j--){
      const s=G(DELANTE-j*COLA),d=(k-j)*TURNO+fase-(h.t0+g.T)+(j?j*.3:0);
      if(j)g.quieto(d,[s.x,h.y,s.z],yaw+(r()-.5)*.24,parado);
      else{g.quieto(max(.3,d-1.11),[s.x,h.y,s.z],yaw,parado);g.una(1.11,[s.x,h.y,s.z],yaw+.28,p.silla?'rodarParado':'bulto')}
      if(j){const o=G(DELANTE-(j-1)*COLA);g.anda([[s.x,h.y,s.z],[o.x,h.y,o.z]],1.1,p.andar)}
    }
    const a=G(DELANTE),b=G(RECOGE),inicio=g.T;
    g.anda([[a.x,h.y,a.z],[b.x,h.y,b.z]],.94,p.silla?'rodar':'pasear',{sinMaleta:true});
    p.control={id:f.id,inicio,tiempo:g.T-inicio};
    g.una(1.18,[b.x,h.y,b.z],yaw+.32,p.silla?'rodarParado':'bulto',{sinMaleta:true,reves:true});
    h.pts=[[b.x,h.y,b.z]];h.pos={...c.b};
    return abs(h.t0+inicio-T)<1.5;
  }
  // Para en uno de los sitios que tiene asignados este tren.
  parada(h,P,q,tipos,lado,r,seg,lejos=150){
    const L=this.propios(P,q,lado).filter(s=>tipos.includes(s.tipo)),t=h.t0+h.g.T;let mejor=null,d=1e9;
    for(let k=0;k<min(4,L.length);k++){
      const s=L[floor(r()*L.length)],w=(s.l===h.pos.l?0:45)+hypot(s.x-h.pos.x,s.z-h.pos.z);
      if(w>=d||w>lejos||(P.usados.get(s)||[]).some(([a,b])=>t-20<b&&t+seg+120>a))continue;
      d=w;mejor=s;
    }
    if(!mejor||!h.ve(mejor,mejor.silla?.5:0))return false;
    const a=h.t0+h.g.T;h.para(mejor,seg);
    if(!P.usados.has(mejor))P.usados.set(mejor,[]);P.usados.get(mejor).push([a-30,h.t0+h.g.T+30]);
    return true;
  }
  propios(P,q,lado){
    const k='L'+lado;if(P[k])return P[k];
    const visita=!!q.visita,R=P.rivales,S=this.sitios;
    return P[k]=S.filter(s=>{
      if(s.lado!==lado||s.anden&&s.anden!==q.p)return false;
      // Una parte de los sitios públicos es para quien no va a coger ningún tren.
      const suyo=s.h%100<(lado===LIBRE?38:0);if(!s.anden&&suyo!==visita)return false;
      return this.gana(s.h,q,R);
    });
  }
  // Entretiene a alguien en su zona hasta una hora: mira el panel, compra, va al aseo, se sienta.
  rato(h,P,q,lado,r,hasta,ruta=150){
    const falta=()=>hasta-(h.t0+h.g.T);let n=0;
    if(falta()>20&&r()<.7)this.parada(h,P,q,['panel'],lado,r,min(falta(),9+r()*16),ruta);
    while(falta()>45&&n++<6){
      const f=falta(),x=r();
      if(x<.17&&f>230&&!h.aseo&&!h.p.silla){h.aseo=this.parada(h,P,q,['aseo'],lado,r,70+r()*80,ruta);if(h.aseo)continue}
      if(x<.52&&f>150&&this.parada(h,P,q,r()<.5?['cafe']:['tienda','cafe','sala'],lado,r,min(f*.5,35+r()*110),ruta))continue;
      const seg=f>420?f*(.35+r()*.5):f-12;
      if(!h.p.silla&&this.parada(h,P,q,['asiento'],lado,r,seg,ruta))continue;
      if(this.parada(h,P,q,['pie'],lado,r,min(seg,60+r()*120),ruta))continue;
      if(n>2)break;
    }
  }
  // Lo que necesita saber el personal del tren: cuántos esperan en cada puerta y cuándo sube el primero.
  enPuertas(key){
    for(const P of this.planes.values())if(P.sube&&P.hecho&&P.q.row.key===key){
      const n=new Map();for(const p of P.gente)n.set(round(p.puertaTren*10),(n.get(round(p.puertaTren*10))||0)+1);
      return {n,primero:P.primero===undefined?null:P.primero-P.q.llega};
    }
    return null;
  }
  // --- bajan -------------------------------------------------------------------------------
  repartoBaja(q){
    if(q.reparto)return q.reparto;
    const ds=this.deTren(q),n=ds.length?min(this.cuantos(q,q.row.arrivalOccupancy??q.row.occupancy),ds.length*max(1,floor((q.estancia-CIERRE-5)/(q.local?3.6:2.4)))):0;
    const r=seeded('bajan'+q.h),l=[];
    for(let i=0;i<n;i++){const d=ds[floor(r()*ds.length)];l.push({d,k:d.bajan++})}
    return q.reparto=l;
  }
  *bajan(P){
    const q=P.q,ds=this.deTren(q);if(!ds.length)return;
    const L=this.repartoBaja(q),m=ds[ds.length>>1],ini={l:q.l,x:m.borde,z:m.z},k='b'+q.p.fid+'|'+q.p.x+'|'+q.p.z+'|'+q.l.id;
    let sal=this.tramos.get(k);
    if(!sal){
      sal=[];
      for(const a of this.accesos){
        const p=a.P(0,a.den*1.3),c=this.rutas.planta(a.l).cerca(p.x,p.z,3.6,LIBRE)||this.rutas.planta(a.l).cerca(p.x,p.z,3.6);if(!c)continue;
        const u=this.rutas.ruta(ini,{l:a.l,...c},{sena:'x',evita:soloSalida});yield;
        if(u)sal.push({a,coste:u.coste});
      }
      const t=min(...sal.map(x=>x.coste));for(const x of sal)x.peso=x.a.peso*((40+t)/(40+x.coste))**1.5*(x.coste>t+200?.1:1);
      this.tramos.set(k,sal);
    }
    if(!sal.length)return;
    for(let i=0;i<L.length;i++){
      const {d,k}=L[i],r=seeded(this.semilla+'|baja|'+q.row.key+'|'+i),p=this.v.persona(r,q.local?{sinMaleta:r()<.75}:{conMaleta:r()<.35});
      p.tren=q.row.key;p.papel='baja';p.orden=i;
      const t=q.llega+3.4+k*1.75;if(t>q.sale-CIERRE-2)continue;
      const h=new Hilo(this,p,r);h.t0=t;h.pos={l:q.l,x:d.borde-q.s*.3,z:d.z};h.y=q.l.y+.012;
      h.pts=[dentro(q,d),[q.p.x+q.s*(q.p.w/2-.28),h.y,d.z],[h.pos.x,h.y,h.pos.z]];h.abre=true;
      const a=this.sortea(sal,r()).a,u=this.umbral(a,r);if(!u)continue;
      if(!h.ve(u.dentro,0,'x',soloSalida)){yield;continue}
      h.fuera(u,a);this.alta(P,p,h.g,h.t0,{row:q.row.key,puertaTren:d.z});yield;
    }
  }
  // Gente que entra a comprar, a tomar algo o a informarse y se vuelve a la calle.
  *pasean(P){
    const {q}=P,b=P.visita;P.usados=new Map();P.rivales=[-2,-1,1,2].map(i=>this.visita(b+i));
    const S=this.propios(P,q,LIBRE);if(!S.length||!this.accesos.length)return;
    const m2=this._m2??=this.layout.levels.reduce((s,l)=>s+l.halls.reduce((a,h)=>a+h.w*h.d,0),0);
    const n=round(clamp(m2/(this.detalle?420:1100),1,this.detalle?26:7)*(this.afluencia?.(b*10+5)??1)*this.densidad);
    for(let i=0;i<n;i++){
      yield b*600+i/n*600;
      const r=seeded(this.semilla+'|visita|'+b+'|'+i),p=this.v.persona(r,{sinMaleta:r()<.7,carrito:i===5&&b%3===0}),h=new Hilo(this,p,r);p.papel='visita';p.tren='v'+b;p.orden=i;
      const a=this.accesos[floor(r()*this.accesos.length)];h.t0=b*600+(i+r())/n*600;
      if(!h.entra(a)){yield;continue}
      this.rato(h,P,q,LIBRE,r,h.t0+240+r()*700,110);yield;
      if(h.g.T<20)continue;
      const c=r()<.6?a:this.accesos[floor(r()*this.accesos.length)],u=this.umbral(c,r);
      if(u&&h.ve(u.dentro)){h.fuera(u,c);this.alta(P,p,h.g,h.t0)}
      yield;
    }
  }
}
const sinControl=e=>e.tipo==='control'||e.socorro,soloSalida=e=>e.tipo==='control';
const p0=(h,p)=>[p.x,h.y,p.z];
const dentro=(q,d)=>[q.p.x+q.s*(q.p.w/2+.95),d.cota,d.z];

// Va escribiendo el guion de una persona: encadena lo que se anda de un tirón y lleva la cuenta
// de dónde está y a qué hora.
class Hilo{
  constructor(I,p,r){Object.assign(this,{I,p,r,g:new Guion(),t0:0,pos:null,pts:[],y:0});
    this.desvio=(r()-.5)*1.5;this.clase=p.silla||p.carrito?'silla':p.maleta||p.baston?'maleta':'normal';this.gusto=floor(r()*3)}
  entra(a){
    const u=this.I.umbral(a,this.r);if(!u)return false;
    this.pts=u.q;this.pos=u.dentro;this.y=u.dentro.l.y+.012;this.pts.push(p0(this,this.pos));this.abre=true;this.acceso=a.id;return true;
  }
  fuera(u,a){
    for(const q of u.q.reverse())this.pts.push(q);this.sale=true;this.salida=a.id;this.suelta();
  }
  mas(P){for(const q of P){const a=this.pts.at(-1);if(!a||hypot(a[0]-q[0],a[1]-q[1],a[2]-q[2])>.04)this.pts.push(q)}}
  // Echa a andar todo lo acumulado.
  suelta(v,gesto){
    const P=this.pts;this.pts=[];if(P.length<2)return;
    const {p}=this,x={};if(this.abre)x.entra=1;if(this.sale)x.sale=1;this.abre=this.sale=false;
    const c=this.corre;this.g.anda(this.I.redondea(P),v||(c?p.vCorrer*.92:p.v),gesto||(c?p.correr:p.andar),x);
  }
  espera(seg,a,mira){
    const l=this.I.v.esperas(this.p,this.r,mira);let i=0;const s=p0(this,this.pos);
    while(seg>.1){const d=seg<14?seg:8+this.r()*11;this.g.quieto(d,s,a+(this.r()-.5)*.5,l[i++%l.length]);seg-=d}
  }
  // Camino por el suelo, con un poco de desvío propio para que nadie pise la raya del anterior.
  pisa(l,P){
    const pl=this.I.rutas.planta(l),lado=pl.en(P[0].x,P[0].z);let a=P[0];this.mas([[a.x,this.y,a.z]]);
    for(let i=1;i<P.length;i++){
      const b=P[i],d=hypot(b.x-a.x,b.z-a.z),n=min(4,floor(d/11));
      let u=a;
      for(let k=1;k<=n;k++){
        const f=k/(n+1),o=this.desvio*(.6+.8*this.r()),q={x:a.x+(b.x-a.x)*f+(b.z-a.z)/d*o,z:a.z+(b.z-a.z)*f-(b.x-a.x)/d*o};
        if(pl.recto(u,q,false,lado)&&pl.recto(q,b,false,lado)){this.mas([[q.x,this.y,q.z]]);u=q}
      }
      this.mas([[b.x,this.y,b.z]]);a=b;
    }
  }
  ve(destino,corta=0,sena='c',evita=sinControl){
    const R=this.I.rutas.ruta(this.pos,destino,{clase:this.corre?'corre':this.clase,gusto:this.gusto,sena,evita});if(!R)return false;
    if(!this.pts.length)this.pts.push(p0(this,this.pos));
    const {p,g}=this;
    for(const x of R.t){
      if(x.tipo==='pie'){this.pisa(x.l,x.P);continue}
      const {e}=x,b=e.b,y=b.l.y+.012;
      if(x.tipo==='torno')this.mas([...e.eje.map(q=>[q.x,this.y,q.z]),[b.x,y,b.z]]);
      else if(x.tipo==='salida')this.mas([-.69,.69].map(z=>{const q=gatePoint(e.f,e.socorro?-z:z);return [q.x,this.y,q.z]}).concat([[b.x,y,b.z]]));
      else if(x.tipo==='escalera'){
        this.suelta();
        const T=e.traza.map(([px,pz,h])=>[px,h+.012,pz]);
        this.pts=[[e.a.x,this.y,e.a.z],...T,[b.x,y,b.z]];
        this.suelta(this.corre?1.5:e.sube?.62:.7,p.silla?'rodar':p.maleta?'andarMaleta':'pasear');
      }else if(x.tipo==='mecanica'||x.tipo==='cinta'){
        this.mas([e.de]);this.suelta();
        g.monta(e.de,e.hasta,e.seg,p.silla?'rodarParado':p.maleta?'esperarMaleta':'escalera',{curva:e.curva});
        this.pts=[e.hasta,[b.x,y,b.z]];
      }else if(x.tipo==='ascensor'){
        this.suelta();const D=[e.dentro.x,this.y,e.dentro.z],a=atan2(D[0]-e.a.x,D[2]-e.a.z);
        g.quieto(3+this.r()*9,[e.a.x,this.y,e.a.z],a,p.silla?'rodarParado':p.maleta?'esperarMaleta':'esperar');
        g.anda([[e.a.x,this.y,e.a.z],D],.9,p.andar,{sale:1}).oculto(e.viaje);
        this.pts=[[D[0],y,D[2]],[b.x,y,b.z]];this.abre=true;
      }
      this.y=y;
    }
    this.pos={l:destino.l,x:destino.x,z:destino.z};this.y=destino.l.y+.012;return true;
  }
  para(s,seg){
    const {p,g,r}=this;
    if(s.silla){
      const k=p.cuerpo.kp*p.escala,f=[sin(s.a),cos(s.a)],q=[s.silla.x+f[0]*(.30*k-.015),this.y,s.silla.z+f[1]*(.30*k-.015)];
      this.mas([q]);this.suelta();const gs=p.movil?['movilSentado','movilSentado','sentado']:['sentado'];
      g.quieto(.7,q,s.a,'esperar').una(1.35,q,s.a,'sentarse');
      for(let t=max(8,seg-5);t>.1;){const d=t<22?t:9+r()*10;g.quieto(d,q,s.a,gs[floor(r()*gs.length)]);t-=d}
      g.una(1.3,q,s.a,'sentarse',{reves:1}).quieto(.5,q,s.a,'esperar');
      this.pts=[q,p0(this,this.pos)];return;
    }
    this.suelta();const q=p0(this,this.pos),a=s.a;
    if(s.tipo==='aseo'){
      const u=[s.puerta.x,this.y,s.puerta.z];
      g.anda([q,u],1,p.andar,{sale:1}).oculto(seg);this.pts=[u,q];this.abre=true;return;
    }
    if(p.silla||p.carrito){g.quieto(seg,q,a,p.silla?'rodarParado':'esperar');return}
    if(s.tipo==='panel'){for(let t=seg;t>.1;){const d=t<14?t:9+r()*4;g.quieto(d,q,a+(r()-.5)*.2,r()<.75?'panel':p.maleta?'esperarMaleta':'esperar');t-=d}return}
    if(s.tipo==='pie'){this.espera(seg,a,false);return}
    const l=s.tipo==='taquilla'||s.tipo==='tienda'?['bolsillos','esperar','indicar','esperar']:['hablar','escuchar','hablar','esperar'];let i=floor(r()*2);
    for(let t=seg;t>.1;){const d=t<11?t:5+r()*6;g.quieto(d,q,a+(r()-.5)*.3,p.maleta&&l[i%4]==='esperar'?'esperarMaleta':l[i%4]);i++;t-=d}
  }
}
