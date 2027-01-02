// Recorridos de viajeros en las zonas públicas del plano de cada estación.
import {clamp,seeded} from '../../estaciones/layout.js';
import {contains,worldPoint,localPoint} from '../../estaciones/structure.js';
import {Guion,recorridoValido,pisaVia} from './guion.js';
import {uniformeDe,puestosDe,ratos,reparto,conversacion,servicio,uniforma,embarca,abreEmbarque,cuerpoDe,CIERRE} from './tripulacion.js';
import {gatePoint,securityPlan} from '../../estaciones/seguridad.js';
import {Rutas} from './rutas.js';
import {Itinerarios} from './itinerario.js';

const {PI,round,floor,hypot,atan2,min,max,abs,sign,cos,sin}=Math,rad=a=>a*PI/180;
const PASO=['check','entry','taxi','bus','gate','metro'];
const elige=(r,l)=>l[floor(r()*l.length)];
const rumbo=(a,b)=>atan2(b[0]-a[0],b[2]-a[2]);

export class Conducta{
  constructor(layout,vestuario,detalle,fleet,decks,benches,inclines,walkways=[],{levels,rows,densidad=1}={}){
    this.layout=layout;this.v=vestuario;this.detalle=detalle;this.fleet=fleet;
    this.seguridad=securityPlan(layout);
    this.decks=decks;this.bancos=benches;this.ocupados=new Set();
    this.inclines=inclines;
    this.cintas=new Map(layout.levels.map(l=>[l,walkways.filter(w=>w.level===l.id)]));
    // Las escaleras pertenecen a la planta de la que salen; en la de llegada solo dejan un hueco en el suelo.
    this.pozos=new Map(layout.levels.map(l=>[l,layout.features.filter(f=>(f.kind==='escalator'||f.kind==='stairs')&&f.to===l.id&&f.level!==l.id)]));
    this.r=seeded('viajeros-'+layout.id);this.gente=[];this.tren=[];
    for(const l of layout.levels){
      const ref={y:l.y,level:l,suelo:l.y+.012};
      this.quita=[];                         // sitios ocupados: nadie se planta encima de otro
      if(fleet?.boardingPlatform){
        const target=fleet.boardingPlatform;
        if(l.id===target.level)for(const p of l.platforms)if(abs(p.x-target.x)<39)this.anden(ref,p);
        continue;
      }
      for(const f of this.seguridad.level(l).checks)if(f.active)this.vigila(ref,f);
      for(const f of l.features){
        if(f.kind==='gate')this.atiende(ref,f);
        else if(f.kind==='garden'&&f.w>=16&&f.d>=35)this.jardin(ref,f);
      }
      for(const p of l.platforms){this.deGuardia(ref,p);this.tripula(ref,p)}
    }
    if(fleet?.boardingPlatform)return;
    // El resto de la gente va de la calle al tren y del tren a la calle, cada cual con su itinerario.
    this.rutas=new Rutas(layout,{levels,inclines,walkways});
    this.viajeros=new Itinerarios({layout,rutas:this.rutas,vestuario,fleet,bancos:benches,detalle,densidad,puertas:(it,s)=>this.puertas(it,s)});
    this.viajeros.afluencia=afluencia;
    if(rows)this.viajeros.cambia(rows,vestuario.fecha);
  }
  // --- utilidades --------------------------------------------------------------
  pozo(l,x,z,m=.35){
    return (this.pozos.get(l)||[]).some(f=>contains(f,x,z,m)&&localPoint(f,x,z).z<.5*min(.966*f.d,max(f.d-2.161,f.d*.713))+m);
  }
  libre(l,x,z,m=.35){
    if(this.pozo(l,x,z,m)||this.seguridad.level(l).blocked(x,z,m))return false;
    const planta=this.decks?.get(l.id);
    if(planta&&(!planta.supports(x,z,.13)||planta.blocked(x,z,m*.76)))return false;
    for(const c of this.cintas.get(l)||[]){
      const dx=x-c.x,dz=z-c.z;
      if(abs(dx*c.cos-dz*c.sin)<.786+m&&abs(dx*c.sin+dz*c.cos)<c.half+.53+m)return false;
    }
    return !l.features.some(f=>!PASO.includes(f.kind)&&contains(f,x,z,m));
  }
  suelo(l,x,z,m=-.3){return l.halls.some(h=>contains(h,x,z,m))||l.platforms.some(p=>contains(p,x,z,m))}
  recto(l,a,b,m=.35,firme=true){
    if(!this.seguridad.level(l).canMove({x:a[0],z:a[2]},{x:b[0],z:b[2]},m))return false;
    const n=Math.ceil(hypot(a[0]-b[0],a[2]-b[2])/.9);
    for(let i=0;i<=n;i++){const u=n?i/n:0,x=a[0]+(b[0]-a[0])*u,z=a[2]+(b[2]-a[2])*u;
      if(!this.libre(l,x,z,m)||firme&&!this.suelo(l,x,z,-.25))return false}
    return true;
  }
  hueco(x,z,d){for(const q of this.quita)if(hypot(q[0]-x,q[1]-z)<d+q[2])return false;return true}
  ocupa(x,z,d=.45){this.quita.push([x,z,d])}
  alta(ref,p,g,{desfase=0,tren=false,umbral}={}){
    if(!g.T||!recorridoValido(this.layout,this.seguridad,ref.level,g))return null;
    if(!tren&&pisaVia(ref.level,g))return null;
    Object.assign(p,{g,desfase,level:ref.level,y:ref.y});if(umbral!==undefined)p.umbral=umbral;
    (tren?this.tren:this.gente).push(p);return p;
  }
  // Rato de pie alternando gestos.
  espera(g,p,sitio,a,seg,mira=false){
    const r=this.r,l=this.v.esperas(p,r,mira);let i=0;
    while(seg>.5){const d=min(seg,8+r()*11);g.quieto(d<4?seg:d,sitio,a+(r()-.5)*.5,l[i++%l.length]);seg-=d<4?seg:d}
    return g;
  }
  // --- vestíbulo ----------------------------------------------------------------
  jardin(ref,f){
    const r=seeded('jardin-viajeros-'+this.layout.id),v=this.v;
    const P=(x,z)=>{const q=worldPoint(f,x,z);return [q.x,ref.suelo+.013,q.z]};
    const n=this.detalle?20:9;
    for(let i=0;i<n;i++){
      const p=v.persona(r,{vale:o=>!o.baston}),g=new Guion();
      const lado=i%2?-1:1;
      const k=lado*(.36+r()*.84),primero=P(k,-lado*f.d*(.35+r()*.084)),ultimo=P(k,lado*f.d*(.31+r()*.105));
      const salida=P(1.74*lado,-f.d*.087),cruce=P(-1.82*lado,f.d*.195);
      const ida=[primero,lado===1?salida:cruce,ultimo];
      g.anda(ida,p.v,p.andar);
      this.espera(g,p,ultimo,rumbo(ultimo,primero)-.7,3+r()*7);
      g.anda([ultimo,lado===1?cruce:salida,primero],p.v*.91,p.andar);
      this.espera(g,p,primero,rumbo(primero,ultimo)+.45,3+r()*6);
      const q=this.alta(ref,p,g,{desfase:(i+r()*.62)*g.T/n});
      if(q)q.jardin=true;
    }
    // At the pond there is a clear strip beside the granite seat wall.
    for(let i=0;i<(this.detalle?5:3);i++){
      const z=f.d*(.25+i*.042),w=P(-f.w*.074,z);
      const p=v.persona(r,{vale:o=>!o.baston}),g=new Guion();
      this.espera(g,p,w,rad(f.angle||0)-PI/2+(r()-.5)*.8,45,true);
      const q=this.alta(ref,p,g,{desfase:r()*g.T});
      if(q)q.jardin=true;
    }
  }
  sienta(ref,q,a,entra,punto){
    const {r,v}=this,p=v.persona(r,{sinMochila:true,vale:x=>x.ropa!=='gabardina'&&x.ropa!=='abrigo'&&!x.baston}),k=p.cuerpo.kp*p.escala;
    // La pelvis queda 0,30 m detrás de los pies.
    const f=[sin(a),cos(a)],s=[q.x+f[0]*(.30*k-.015),ref.suelo,q.z+f[1]*(.30*k-.015)],g=new Guion();
    const gs=p.movil?['movilSentado','movilSentado','sentado']:['sentado'];
    const delante=[s[0]+f[0]*.55,s[1],s[2]+f[1]*.55],lejos=entra&&punto?.();
    if(lejos&&this.recto(ref.level,delante,lejos,.3)){
      g.quieto(5,lejos,rumbo(delante,lejos),'esperar',{entra:1}).anda([lejos,delante,s],p.v,p.andar);
      g.quieto(.9,s,a,'esperar').una(1.35,s,a,'sentarse');
      for(let i=0;i<3;i++)g.quieto(9+r()*9,s,a,elige(r,gs));
      g.una(1.3,s,a,'sentarse',{reves:1}).quieto(.5,s,a,'esperar').anda([s,delante,lejos],p.v,p.andar);
    }else for(let i=0;i<3;i++)g.quieto(12+r()*12,s,a,elige(r,gs));
    this.alta(ref,p,g,{desfase:r()*g.T});
  }
  // --- personal de la estación ------------------------------------------------------
  vigila(ref,f){
    const {r,v}=this,l=ref.level,y=ref.suelo;
    const L=(z,u=0)=>{const q=gatePoint(f,z,u);return [q.x,y,q.z]};
    const libre=(z,u=0)=>{
      const [x,,worldZ]=L(z,u);
      return this.suelo(l,x,worldZ,-.09)&&this.libre(l,x,worldZ,.186);
    };
    const observa=rad(f.angle)-PI*.5,turno=8.65,fase=r()*turno;
    // The operator stands beside the delivery table. The sensor is on
    // the animated right hand and has no collision volume of its own.
    for(const [z,u] of [[2.74,1.14],[2.65,.91],[2.81,1.52],[2.68,.78]]){
      if(!libre(z,u))continue;
      const s=L(z,u),vigilante=v.persona(r,{cuerpo:'vigilante'}),postura=new Guion();
      vigilante.detector=true;vigilante.puesto=f.id;vigilante.fase=0;
      postura.quieto(turno,s,observa-.2,'inspeccion');
      this.alta(ref,vigilante,postura,{desfase:fase,umbral:0});
      this.ocupa(s[0],s[2],.37);
      break;
    }
  }
  atiende(ref,f){
    const {r,v}=this,l=ref.level,y=ref.suelo,w=max(1.231,f.w);
    const L=(x,z)=>{const q=worldPoint(f,x,z);return [q.x,y,q.z]};
    if(this.detalle&&f.w>6){
      const p=v.persona(r,{cuerpo:'azafata'}),s=L(w/2+.75,-1.1);
      if(this.libre(l,s[0],s[2],.15)&&this.suelo(l,s[0],s[2],-.2)){
        const a=rad(f.angle||0)+PI+.5,g=new Guion();
        g.quieto(12,s,a,'esperar').quieto(8.4,s,a,'indicar').quieto(9,s,a,'escuchar').quieto(8.4,s,a,'indicar');
        this.alta(ref,p,g,{desfase:r()*30,umbral:0});
      }
    }
  }
  // --- andenes ---------------------------------------------------------------------------
  anden(ref,p){
    const {r,v,layout}=this,l=ref.level,y=ref.suelo,activo=this.fleet?.boardingPlatform===p;
    const n=activo?clamp(round(p.d/7),7,36):clamp(round(p.d/(this.detalle?31:85)),2,this.detalle?15:5);
    const L=(x,z)=>[p.x+x,y,p.z+z],tk=l.tracks.find(t=>p.tracks.includes(t.n)),borde=p.w/2-.98;
    const via=s=>l.tracks.filter(t=>sign(t.x-p.x)===s&&abs(t.x-p.x)<p.w/2+3.2).sort((a,b)=>abs(a.x-p.x)-abs(b.x-p.x))[0];
    const ini=tk?.through?-min(63,p.d*.35):clamp((tk?.z0??p.z-p.d*.5)+9-p.z,-p.d/2+3,p.d/2-8);
    const zo=()=>clamp(ini+r()*min(149,p.d*.477),-p.d/2+3,p.d/2-8);
    let q=n;
    // Sentados: mismos bancos que `platform`.
    if(this.bancos){
      for(const b of this.bancos){
        if(b.stock?.retired||b.id!=='banco-anden'||this.ocupados.has(b)||abs(b.y-l.y)>.15||!contains(p,b.x,b.z))continue;
        this.ocupados.add(b);this.ocupa(b.x,b.z,1.3);
        for(let k=0;k<4&&q>2;k++)if(r()<(this.detalle?.31:.17)){
          const d=(k-1.5)*.527;
          this.sienta(ref,{x:b.x+cos(b.giro)*d,z:b.z-sin(b.giro)*d},b.giro,false);q--;
        }
      }
    }else if(p.w>=4.5&&p.d>7){
      const res=layout.features.filter(f=>f.level===p.level&&abs(f.x-p.x)<p.w*.5).map(f=>[f.z-p.z,max(f.d,f.w)*.5]);
      const abre=(z,m=2)=>res.every(([a,k])=>abs(a-z)>k+m),nb=max(1,floor(p.d/48)),a=-p.d/2,c=p.d/2;
      for(let i=0;i<nb&&q>2;i++){
        const z0=a+min(p.d*.16,13.7)+i*(p.d-8.5)/nb;let z=z0;while(!abre(z)&&z<z0+19)z+=2.8;
        if(!abre(z)||z>c-2.8||z>=c-9.5||!abre(z+5.734,3)||!(this.detalle||i%2===0))continue;
        const cnt=clamp(floor((p.w-2.8)/.57),2,5);
        for(let k=0;k<cnt;k++)if(r()<.34){const w=L(0,z+5.734-(k-(cnt-1)/2)*.608);this.sienta(ref,{x:w[0],z:w[2]},PI/2,false);q--}
        if(p.w>6.1&&this.detalle)for(let k=0;k<cnt;k++)if(r()<.22){const w=L(-.746,z+5.734+(k-(cnt-1)/2)*.608);this.sienta(ref,{x:w[0],z:w[2]},-PI/2,false);q--}
        this.ocupa(p.x,p.z+z+5.734,1.3);
      }
    }
    this.deGuardia(ref,p);
    for(let j=0;j<q;j++){
      const s=j%2?1:-1,x=s*max(.38,borde-.35-r()*.75),z=j>=q*.72?(r()-.5)*p.d*.81:zo(),w=L(x,z);
      if(!this.libre(l,w[0],w[2],.15))continue;
      const t=via(s),espera=r()<.55;
      if(espera){
        if(!this.hueco(w[0],w[2],.35))continue;
        this.ocupa(w[0],w[2],.35);
        const e=v.persona(r);e.sitio={w,s,t,p,borde};
        if(t&&this.fleet&&r()<.62){e.papel='sube';this.alta(ref,e,this.espera(new Guion(),e,w,s*PI/2,60),{desfase:r()*60,tren:true})}
        else this.alta(ref,e,this.espera(new Guion(),e,w,s*PI/2+(r()-.5)*.8,50),{desfase:r()*50});
      }else{
        const b=[w[0]+(r()-.5)*.24,y,min(w[2]+9+r()*30,p.z+p.d/2-2)];
        if(!this.recto(l,w,b,.15))continue;
        const e=v.persona(r,{carrito:j%23===9&&p.w>5}),g=new Guion();
        g.anda([w,b],e.v,e.andar);this.espera(g,e,b,s*PI/2,5+r()*8);g.anda([b,w],e.v,e.andar);this.espera(g,e,w,s*PI/2,5+r()*8);
        this.alta(ref,e,g,{desfase:r()*g.T});
      }
    }
    this.tripula(ref,p);
    if(this.fleet)for(const s of [-1,1]){
      const t=via(s);if(!t)continue;
      for(let i=0;i<(this.detalle?7:3);i++){
        const e=v.persona(r,{vale:x=>!x.baston&&!x.lento});e.sitio={s,t,p,borde};e.papel='embarca';e.puesto=i;
        this.alta(ref,e,new Guion().oculto(9),{tren:true,umbral:e.umbral*.72});
      }
      const k=activo?min(17,4+round(p.d/21)):this.detalle?min(8,2+round(p.d/65)):2;
      for(let i=0;i<k;i++){const e=v.persona(r);e.sitio={s,t,p,borde};e.papel='baja';this.alta(ref,e,new Guion().oculto(9),{desfase:r()*60,tren:true})}
      const e=v.persona(r,{vale:x=>!x.lento&&!x.baston&&x.ropa!=='gabardina',conMaleta:r()<.4});e.sitio={s,t,p,borde};e.papel='corre';
      this.alta(ref,e,new Guion().oculto(9),{desfase:r()*60,tren:true,umbral:.3});
    }
  }
  deGuardia(ref,p){
    const {r,v,layout}=this,l=ref.level,y=ref.suelo,borde=p.w/2-.98,tk=l.tracks.find(t=>p.tracks.includes(t.n));
    const L=(x,z)=>[p.x+x,y,p.z+z];
    const ini=tk?.through?-min(63,p.d*.35):clamp((tk?.z0??p.z-p.d*.5)+9-p.z,-p.d/2+3,p.d/2-8);
    const zo=()=>clamp(ini+r()*min(149,p.d*.477),-p.d/2+3,p.d/2-8);
    // Personal: de acompañamiento o de mantenimiento, uno por andén como mucho.
    if(r()<.55){
      const s=r()<.5?1:-1,obra=r()<.38,w=L(s*max(.3,borde-.35),zo());
      if(this.libre(l,w[0],w[2],.2)){
        const e=v.persona(r,{cuerpo:obra?'operario':'azafata'}),g=new Guion(),a=s*PI/2;
        g.quieto(14,w,a-s*.8,'esperar').quieto(8.4,w,a+s*1.2,'indicar').quieto(10,w,a,obra?'bolsillos':'cruzados');
        const w2=[w[0],y,w[2]+7+r()*8];if(this.recto(l,w,w2,.15))g.anda([w,w2],1.05,'pasear').quieto(12,w2,a,'indicar').anda([w2,w],1.05,'pasear');
        this.alta(ref,e,g,{desfase:r()*g.T,umbral:0});this.ocupa(w[0],w[2]);
      }
    }
  }
  // El personal que llega dentro de cada tren: cuatro puestos por vía, vacíos hasta que hay tren.
  tripula(ref,p){
    if(!this.fleet)return;
    const {r,v}=this,l=ref.level,borde=p.w/2-.98;
    for(const s of [-1,1]){
      const t=l.tracks.filter(t=>sign(t.x-p.x)===s&&abs(t.x-p.x)<p.w/2+3.2).sort((a,b)=>abs(a.x-p.x)-abs(b.x-p.x))[0];if(!t)continue;
      for(let i=0;i<4;i++){
        const e=v.persona(r,{cuerpo:'azafata'});e.sitio={s,t,p,borde};e.papel='personal';e.puesto=i;
        this.alta(ref,e,new Guion().oculto(9),{tren:true,umbral:0});
      }
    }
  }
  // Puertas del tren que hay en una vía, en coordenadas de estación. Mismas cuentas que train.js.
  puertas(it,s=0){
    const d=it.group?.userData,ficha=!d?.addon&&!it.noFit&&it.puertasFicha?.[it.side||(s>0?'izquierdo':'derecho')];
    if(ficha?.length){
      if(!it.puertasReales){
        it.puertasReales=ficha.map(p=>p.z);it.cotaPuertas=new Map(ficha.map(p=>[p.z,it.group.position.y+p.y]));
      }
      return it.puertasReales;
    }
    if(d?.addon&&d.posicionesPuertas){
      if(!it.puertasReales){
        const lista=d.posicionesPuertas(it.side);
        it.puertasReales=lista.map(p=>p.z);
        it.cotaPuertas=new Map(lista.map(p=>[p.z,it.group.position.y+p.y]));
      }
      return it.puertasReales;
    }
    if(it.puertas)return it.puertas;
    const {v,count}=it.stock,r=[],sep=.32;let o=0;
    for(let i=0;i<count;i++){
      const fin=i===count-1,ex=!i||fin,L=ex?v.head:v.car,a=ex?v.cab+.48:.42,local=v.local;
      const d=local?[a+1.6,L-2.1]:v.car<15.5?[(i%2?L-1.01:a+.74)]:ex?[a+1.08,L-1.41]:[1.448,L-1.428];
      if(local&&L-a>18.6)d.splice(1,0,(a+L)*.5);
      for(const z of d)r.push(o+(fin?L-z:z));
      o+=L+sep;
    }
    return it.puertas=r;
  }
  // Rehace los guiones de quien sube, baja o llega corriendo cuando cambian los trenes.
  trenes(){
    const its=this.fleet?.items||[];
    const quieto=new Map(),parados=new Map(),planes=new Map();let firma='';
    for(const i of its){
      const modelo=i.group?.userData.addon;
      const sube=!i.track.projected&&abs(i.offset)<.05&&
        (modelo?i.aperture>.64:i.minutes*60>3.1&&(i.stay-i.minutes)*60>2.2);
      firma+=i.key+':'+(sube?modelo?2:1:0)+(i.puertasFicha?'f':'')+'|';
      if(i.puertasFicha&&!i.conFicha){i.conFicha=true;delete i.puertasReales;delete i.cotaPuertas}
      if(sube)quieto.set(i.track,i);
      if(!i.track.projected&&i.stay>.45&&abs(i.offset)<.05&&(!modelo||i.side)){parados.set(i.track,i);firma+='='+(this.viajeros?.enPuertas((i.sale||i.row).key)?'v':'')}
    }
    if(firma===this.firma)return;this.firma=firma;
    const llenas=new Map();
    for(const e of this.tren)if(e.papel==='personal'||e.papel==='embarca')this.planea(e,parados.get(e.sitio.t),planes);
    for(const e of this.tren){
      if(e.papel==='personal'||e.papel==='embarca')continue;
      const {w,s,t,p,borde}=e.sitio,it=quieto.get(t),y=e.level.y+.012,r=seeded(e.fase+'|'+(it?.key||''));
      const libreT=e.guionLibre||(e.guionLibre=e.papel==='sube'?e.g:new Guion().oculto(9));
      e.g=libreT;e.yBase=e.level.y;e.turno=null;
      if(!it||it.side&&it.side!==(s>0?'izquierdo':'derecho'))continue;
      if(e.papel==='baja'&&(it.row.first||it.row.arrivalOccupancy===0))continue;
      if(e.papel!=='baja'&&(it.row.last||it.row.arrivalOnly||it.row.occupancy===0))continue;
      const d=this.puertas(it,s).map(z=>it.z+z).filter(z=>z>p.z-p.d/2+1&&z<p.z+p.d/2-1&&this.libre(e.level,p.x+s*(borde-.2),z,.1));
      if(!d.length)continue;
      const xb=p.x+s*(p.w/2),dentro=p.x+s*(p.w/2+.95),fuera=p.x+s*max(.3,borde-.25),g=new Guion();
      // Ajuste de la pisada al umbral propio de cada vehículo.
      const cota=z=>{
        if(!it.cotaPuertas)return y+.02;
        const u=it.puertasReales.find(k=>abs(z-it.z-k)<.001);
        return (it.cotaPuertas.get(u)??y)+.012;
      };
      if(e.papel==='sube'){
        const z=d.reduce((a,b)=>abs(b-w[2])<abs(a-w[2])?b:a);
        if(abs(z-w[2])>34){continue}
        const c=llenas.get(z)||0;llenas.set(z,c+1);
        const q=[fuera-s*.75*c,y,z+(c%2?.35:-.35)*min(1,c)],b=[xb-s*.25,y,z],f=[dentro,cota(z),z];
        const an=e.andar;
        const plan=planes.get(t.n+'|'+s),S=plan?.puestos.atiende[0];
        let charla=null;
        // Alguno pregunta antes al personal y sube después.
        if(S&&plan.charlas.length<(it.stay>6?9:it.stay>2?3:1)&&abs(w[2]-S.z)<15&&it.stay>1&&
          this.recto(e.level,w,[S.x-s*.95,y,S.z+.12],.05,false)&&this.recto(e.level,[S.x-s*.95,y,S.z+.12],q,.05,false))charla=conversacion(g,e,w,q,S,y,s);
        else{
          this.espera(g,e,w,s*PI/2,2+r()*4);
          if(this.recto(e.level,w,q,.05,false))g.anda([w,q],e.v,an);else continue;
        }
        e.charla=charla;
        // Con el billete en la mano: en la pantalla del teléfono, o de pie junto a la maleta.
        g.quieto(3+c*3.4+r()*2,q,s*PI/2,e.maleta?'esperarMaleta':'movil');
        g.anda([q,b,f],.95,e.maleta?'andarMaleta':'pasear',{sale:1}).oculto(8+r()*12).quieto(2,w,s*PI/2,e.maleta?'esperarMaleta':'esperar',{entra:1});
      }else if(e.papel==='baja'){
        const z=d[floor(r()*d.length)],haciaSalida=t.through?(r()<.5?-1:1):-1,lz=clamp(z+haciaSalida*(18+r()*26),p.z-p.d/2+1.5,p.z+p.d/2-1.5),xl=p.x+s*max(.3,borde-.5-r()*.6);
        const A=[dentro,cota(z),z],B=[xb-s*.9,y,z],C=[xl,y,z+haciaSalida*1.8],D=[xl,y,lz];
        if(!this.recto(e.level,C,D,.1,false))continue;
        g.anda([A,B,C,D],e.v,e.andar,{entra:1,sale:1}).oculto(6+r()*24);
      }else{
        const z=d[floor(r()*min(d.length,4))],o=t.through?(r()<.5?-1:1):-1,lz=clamp(z+o*(26+r()*16),p.z-p.d/2+1.5,p.z+p.d/2-1.5),xl=p.x+s*max(.3,borde-.45);
        if(abs(lz-z)<9)continue;
        const A=[xl,y,lz],B=[xl,y,z+o*1.6],C=[xb-s*.2,y,z],D=[dentro,cota(z),z];
        if(!this.recto(e.level,A,B,.1,false))continue;
        g.anda([A,B,C,D],e.vCorrer,e.correr,{entra:1,sale:1}).oculto(16+r()*26);
      }
      // Reproducir la misma parada conserva el orden de bajada y embarque.
      // Los guiones que acabarían con la puerta cerrada no se programan.
      const duracion=it.stay*60,recorrido=g.t.find(u=>u.q===9)?.t0??g.T;
      const limite=duracion-CIERRE-1.6-recorrido;
      const entra=e.papel!=='baja';
      // Con una espera larga se sube en la última llamada, cuando vuelven a abrir las puertas.
      const desde=entra?(it.stay>36?(it.stay-22)*60+4:0)+(it.row.first?3.5:min(18,duracion*.24)):2.4;
      if(limite<desde)continue;
      let inicio=desde+r()*(limite-desde);
      if(e.papel==='baja')inicio=min(limite,desde+r()*min(21,duracion*.16));
      if(e.papel==='corre')inicio=max(desde,limite-r()*4.1);
      const plan=planes.get(t.n+'|'+s),charla=entra&&e.charla;e.charla=null;
      if(charla&&plan){
        inicio=max(desde,(plan.charlas.at(-1)?.[1]??0)+1.5-charla[0]);if(inicio>limite)continue;
        plan.charlas.push([inicio+charla[0],inicio+charla[1]-1]);
      }
      if(entra&&plan)plan.embarque=min(plan.embarque,inicio+max(0,recorrido-6));
      if(!recorridoValido(this.layout,this.seguridad,e.level,g))continue;
      e.turno={tren:it,inicio,recorrido};
      e.g=g;
    }
    for(const plan of planes.values())if(plan)this.guardia(plan);
  }
  // Puertas que atiende el personal de un tren y quién se acerca a preguntar.
  planea(e,it,planes){
    const {s,t,p,borde}=e.sitio,k=t.n+'|'+s;e.turnos=null;e.turno=null;
    if(!it||it.side&&it.side!==(s>0?'izquierdo':'derecho'))return;
    if(!planes.has(k)){
      const d=this.puertas(it,s).map(z=>it.z+z).filter(z=>z>p.z-p.d/2+1.5&&z<p.z+p.d/2-1.5),x=p.x+s*(p.w/2-.78);
      const vale=(a,b)=>this.libre(e.level,a,b,.12);
      planes.set(k,d.length?{...reparto({it,puertas:d,cuenta:this.esperan(t,s,d,it),x,s,vale,r:seeded(it.key+'|puestos')}),charlas:[],embarque:1e9,gente:[]}:null);
      const q=this.viajeros?.enPuertas((it.sale||it.row).key),plan=planes.get(k);if(q&&plan&&q.primero!==null)plan.embarque=q.primero-4;
    }
    planes.get(k)?.gente.push(e);
  }
  // Reparte puestos y uniforme y escribe el guion de cada uno.
  guardia(plan){
    const {it,s}=plan,x=uniformeDe(it.row,it.stock?.v?.model||it.stock?.v?.style,this.v.fecha),puestos=puestosDe(x.familia),n={},r0=seeded(it.key+'|reparto')();
    const sale=!(it.row.last||it.row.arrivalOnly||it.row.occupancy===0),abre=abreEmbarque(it);
    if(sale)plan.embarque=min(plan.embarque,abre+6);
    for(const e of plan.gente){
      if(e.papel==='embarca'){if(sale)this.acude(e,plan,abre);continue}
      const puesto=puestos[e.puesto];if(!puesto)continue;
      const S=plan.puestos[puesto]?.[n[puesto]=(n[puesto]??-1)+1];if(!S)continue;
      const {p}=e.sitio,y=e.level.y+.012,r=seeded(e.fase+'|'+it.key),xb=p.x+s*(p.w/2),lista=[];
      const cota=this.cotaDe(it,S.puerta,y);
      uniforma(e,this.v,cuerpoDe(e.puesto,r0),x);e.gorra=puesto==='jefe'&&x.gorra!==null;
      if(e.gorra)e.tGorra=x.gorra;
      const tarea={recto:(a,b)=>this.recto(e.level,a,b,.05,false)};
      for(const rato of ratos(it)){
        if(rato[1]-rato[0]<14)continue;
        const inicio=rato[0]+(puesto==='jefe'?0:.5+e.puesto*.55);
        const g=servicio({e:tarea,puesto,S,rato:[inicio,rato[1]],sube:min(plan.embarque,rato[1]-12),cota,xb,dentro:p.x+s*(p.w/2+.95),s,y,
          charlas:plan.charlas.filter(c=>c[0]>rato[0]&&c[1]<rato[1]-4),r,ultimo:puesto==='jefe'?0:.4+e.puesto*.7});
        if(recorridoValido(this.layout,this.seguridad,e.level,g))lista.push({inicio,g});
      }
      if(lista.length)e.turnos={tren:it,lista};
    }
  }
  cotaDe(it,z,y){const q=it.cotaPuertas&&it.puertasReales.find(k=>abs(z-it.z-k)<.001);return (q===undefined||!it.cotaPuertas?y+.008:it.cotaPuertas.get(q)??y)+.012}
  // Viajero que llega andando a una puerta atendida; con una espera larga, el hueco se repite.
  acude(e,plan,abre){
    const {it,s}=plan,{p,t,borde}=e.sitio,S=plan.puestos.puerta[e.puesto%2]||plan.puestos.puerta[0]||plan.puestos.puerta[1];if(!S)return;
    const y=e.level.y+.012,r=seeded(e.fase+'|'+it.key),xb=p.x+s*(p.w/2);
    for(let n=0;n<5;n++){
      const o=t.through?(r()<.5?-1:1):-1,z=clamp(S.z+o*(13+r()*22),p.z-p.d/2+1.5,p.z+p.d/2-1.5),x=p.x+s*max(.25,borde-.6-r()*min(1.5,max(0,borde-.9)));
      if(abs(z-S.z)<5)continue;
      const desde=[x,y,z],Q=[S.x-s*1.02,y,S.z+(z>S.z?1:-1)*.9];
      if(!this.recto(e.level,desde,Q,.08,false))continue;
      const g=embarca({e,S,cota:this.cotaDe(it,S.puerta,y),xb,dentro:p.x+s*(p.w/2+.95),s,y,desde});
      const fin=it.stay*60-CIERRE-1.8,libre=fin-abre-g.T;if(libre<0||!recorridoValido(this.layout,this.seguridad,e.level,g))continue;
      const periodo=max(g.T+6,62+r()*20),inicio=abre+min(libre,(e.puesto+.2+r()*.5)*min(periodo,max(libre,1))/(this.detalle?7:3));
      e.turnos={tren:it,lista:[{inicio,g,periodo,veces:1+floor(max(0,fin-g.T-inicio)/periodo)}]};return;
    }
  }
  esperan(t,s,d,it){
    const n=new Map(),q=this.viajeros&&it&&this.viajeros.enPuertas((it.sale||it.row).key);
    if(q){for(const z of d){const c=q.n.get(round(z*10));if(c)n.set(z,c)}return n}
    for(const e of this.tren)if(e.papel==='sube'&&e.sitio.t===t&&e.sitio.s===s){
      const z=d.reduce((a,b)=>abs(b-e.sitio.w[2])<abs(a-e.sitio.w[2])?b:a);if(abs(z-e.sitio.w[2])<34)n.set(z,(n.get(z)||0)+1)}
    return n;
  }
  // Segundos del reloj de la estación; los itinerarios se leen con él, no con el de la imagen.
  get ahora(){return (this.fleet?.minute??0)*60}
  estado(p,tiempo,E){
    if(p.itinerario){const t=this.ahora-p.t0;return t>=0&&t<p.g.T&&p.g.en(t,E,p.zancada,p.fase,tiempo+p.fase*60)}
    if(p.papel==='embarca'){
      if(!p.turnos)return false;
      const q=p.turnos.lista[0],it=p.turnos.tren,t=(this.fleet.visiting||this.fleet.replayKey?(it.stay-it.minutes)*60:q.inicio+tiempo%(q.periodo*q.veces))-q.inicio;
      if(t<0||t>=q.veces*q.periodo)return false;
      const k=t%q.periodo;return k<q.g.T&&q.g.en(k,E,p.zancada,p.fase);
    }
    if(p.papel==='personal'){
      if(!p.turnos)return false;
      const it=p.turnos.tren,viva=this.fleet.visiting||this.fleet.replayKey;
      let t=(it.stay-it.minutes)*60;
      // Con el reloj de la estación parado, siguen con lo suyo junto al tren.
      if(!viva){const q=p.turnos.lista.at(-1),a=8,b=q.g.T-8;if(b>a+4)return q.g.en(a+(tiempo+p.desfase)%(b-a),E,p.zancada,p.fase)}
      for(const q of p.turnos.lista)if(t>=q.inicio&&t<q.inicio+q.g.T)return q.g.en(t-q.inicio,E,p.zancada,p.fase);
      return false;
    }
    const q=p.turno;
    if(q&&(this.fleet.visiting||this.fleet.replayKey)){
      const t=(q.tren.stay-q.tren.minutes)*60-q.inicio;
      if(t<0)return p.papel==='sube'&&p.guionLibre.en(tiempo+p.desfase,E,p.zancada,p.fase);
      return t<q.recorrido&&p.g.en(t,E,p.zancada,p.fase);
    }
    return p.g.en(tiempo+p.desfase,E,p.zancada,p.fase);
  }
}
// Cuánta gente hay según la hora: valle de madrugada, puntas de mañana, comida y tarde.
export function afluencia(minuto){
  if(!Number.isFinite(+minuto))return 1;
  const h=((minuto/60)%24+24)%24,g=(c,a)=>Math.exp(-((((h-c+36)%24-12)/a)**2));
  return clamp(.10+.90*g(8.3,1.9)+.52*g(11.5,3)+.80*g(14.7,2)+.98*g(18.8,2.6)+.30*g(22,1.6),.10,1);
}
