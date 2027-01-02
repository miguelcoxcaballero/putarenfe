// Por dónde se anda en una estación. Cada planta es una rejilla de medio metro que se va
// descubriendo según hace falta, con el mismo suelo que pisa el jugador a pie (paths.js), y las
// plantas y zonas se unen por lo que de verdad las une: escaleras, mecánicas, ascensores, cintas,
// tornos y pasos de control. Todo camino queda en caché: nadie busca rutas en un fotograma.
import {Paths} from '../../estaciones/paths.js';
import {liftDoor,seeded} from '../../estaciones/layout.js';
import {contains,worldPoint,localPoint} from '../../estaciones/structure.js';
import {gatePoint,securityPlan} from '../../estaciones/seguridad.js';

const {hypot,min,max,abs,round,floor,ceil,sign}=Math;
const H=.5,LIBRE=1,SEGURA=2,MURO=3;
export const PASO=1.2;                                  // m/s con los que se echan las cuentas
const caja=(r,m=0)=>{
  const a=(r.angle||0)*Math.PI/180,c=abs(Math.cos(a)),s=abs(Math.sin(a)),w=(c*r.w+s*r.d)/2+m,d=(s*r.w+c*r.d)/2+m;
  return [r.x-w,r.x+w,r.z-d,r.z+d];
};

// Una planta: qué celdas se pisan y a qué lado del control queda cada una.
class Planta{
  constructor(l,P,seguridad,rutas){
    Object.assign(this,{l,P,rutas});this.zona=seguridad.level(l);this.mamparas=this.zona.zones.length+this.zona.solids.length+this.zona.gates.length>0;
    let a=1e9,b=-1e9,c=1e9,d=-1e9;
    for(const r of [...l.halls,...l.platforms,...l.aprons||[]]){const q=caja(r);a=min(a,q[0]);b=max(b,q[1]);c=min(c,q[2]);d=max(d,q[3])}
    if(!(b>a)){a=c=0;b=d=.5}
    this.x0=floor(a/H)*H-H;this.z0=floor(c/H)*H-H;this.nx=ceil((b-this.x0)/H)+3;this.nz=ceil((d-this.z0)/H)+3;
    this.e=new Uint8Array(this.nx*this.nz);this.isla=new Uint16Array(this.nx*this.nz);
    this.tramos=new Map();this.baldosas=new Map();this.vias=l.tracks.filter(t=>!t.projected);
    // Se pasa por los tornos, no por encima ni rozándolos.
    this.tornos=l.features.filter(f=>f.kind==='gate').map(f=>({...f,w:f.w+1.6,d:f.d+.2}));
    this.cintas=P.available.get(l.id)?.walkways||[];
  }
  celda(x,z){
    const i=round((x-this.x0)/H),j=round((z-this.z0)/H);
    return i<0||j<0||i>=this.nx||j>=this.nz?-1:j*this.nx+i;
  }
  punto(k){return {x:this.x0+(k%this.nx)*H,z:this.z0+floor(k/this.nx)*H}}
  // La planta troceada en baldosas de ocho metros: para saber si se pisa un punto basta con mirar
  // las salas, muebles y servicios de su baldosa, no los de toda la estación.
  baldosa(x,z){
    const i=floor(x/8),j=floor(z/8),k=i*65536+j;let b=this.baldosas.get(k);if(b)return b;
    const {l,P}=this,cx=i*8+4,cz=j*8+4,q=P.available.get(l.id);
    const cerca=r=>{
      if(!(r.w>=0&&r.d>=0)){const m=(r.r??0)*1.5+5.5;return abs(r.x-cx)<m&&abs(r.z-cz)<m}
      const a=(r.angle||0)*Math.PI/180,c=abs(Math.cos(a)),s=abs(Math.sin(a));
      return abs(r.x-cx)<(c*r.w+s*r.d)/2+5.5&&abs(r.z-cz)<(s*r.w+c*r.d)/2+5.5;
    };
    const p=Object.create(P);
    p.available=new Map([[l.id,{...q,objects:q.objects.filter(cerca),obstacles:q.obstacles.filter(cerca),slopes:q.slopes.filter(cerca)}]]);
    b={P:p,l:{...l,halls:l.halls.filter(cerca),platforms:l.platforms.filter(cerca),aprons:l.aprons?.filter(cerca),rooms:l.rooms?.filter(cerca)}};
    this.baldosas.set(k,b);return b;
  }
  // Suelo de verdad bajo un punto cualquiera, sin redondear a la celda.
  pisable(x,z){
    const {l,P}=this;
    if(this.zona.blocked(x,z,.2))return MURO;
    const b=this.baldosa(x,z);if(!b.P.surface(b.l,x,z))return MURO;
    for(const t of this.vias)if(abs(x-t.x)<1.45&&z>t.z0-.5&&z<t.z1+.5)return MURO;
    for(const f of this.tornos)if(contains(f,x,z))return MURO;
    for(const c of this.cintas){
      const dx=x-c.x,dz=z-c.z;
      if(abs(dx*c.cos-dz*c.sin)<.95&&abs(dx*c.sin+dz*c.cos)<c.half+.35)return MURO;
    }
    const q=P.available.get(l.id);
    if(q.deck?.blocked(x,z,.3)||q.clearance?.blocked(x,l.y+1.1,z,.24))return MURO;
    return this.zona.secure(x,z)?SEGURA:LIBRE;
  }
  // 0 por descubrir, 1 pública, 2 tras el control, 3 no se pisa.
  estado(k){
    if(k<0)return MURO;
    return this.e[k]||(this.e[k]=this.pisable(this.x0+(k%this.nx)*H,this.z0+floor(k/this.nx)*H));
  }
  en(x,z){return this.estado(this.celda(x,z))}
  holgada(k){
    const s=this.estado(k),n=this.nx;
    return s<MURO&&this.estado(k-1)===s&&this.estado(k+1)===s&&this.estado(k-n)===s&&this.estado(k+n)===s;
  }
  // El punto pisable más cercano, del lado pedido si se pide.
  cerca(x,z,radio=1.6,lado=0){
    const vale=(a,b)=>{const s=this.en(a,b);return s<MURO&&(!lado||s===lado)};
    if(vale(x,z))return {x,z};
    for(let r=H;r<=radio;r+=H*.7){
      const n=max(8,ceil(r*7));
      for(let i=0;i<n;i++){const a=i/n*6.2832,u=x+Math.sin(a)*r,v=z+Math.cos(a)*r;if(vale(u,v))return {x:u,z:v}}
    }
    return null;
  }
  // ¿Se va en línea recta? Con `justo` se admite pasar pegado a una pared.
  recto(a,b,justo=false,lado=0){
    const d=hypot(b.x-a.x,b.z-a.z),n=ceil(d/(H*.45))||1;let s=lado,antes=-1;
    for(let i=0;i<=n;i++){
      const u=i/n,k=this.celda(a.x+(b.x-a.x)*u,a.z+(b.z-a.z)*u);if(k===antes)continue;antes=k;
      const e=this.estado(k);if(e===MURO||s&&e!==s)return false;s=e;
      if(!justo&&u*d>1.2&&(1-u)*d>1.2&&!this.holgada(k))return false;
    }
    return !this.mamparas||this.zona.canMove(a,b,.185);
  }
  explora(k0,k1,s,m){
    const n=this.nx,R=this.rutas,{g,de,marca,hecha,cola}=R.mesa(this.e.length),v=++R.vuelta,x1=k1%n,z1=floor(k1/n);
    const h=k=>{const q=floor(k/n),x=abs(k-q*n-x1),z=abs(q-z1);return (x>z?x+.4142*z:z+.4142*x)*1.55};
    g[k0]=0;de[k0]=-1;marca[k0]=v;cola.vacia();cola.mete(h(k0),k0);
    let hechas=0,fin=-1;
    while(cola.n){
      const k=cola.saca();if(k===k1){fin=k;break}
      if(m>1){const q=floor(k/n),x=x1-(k-q*n),z=z1-q;if(abs(x)<2&&abs(z)<2&&this.estado(k+x)===s&&this.estado(k+z*n)===s){fin=k;break}}
      if(hecha[k]===v)continue;
      hecha[k]=v;hechas++;const gk=g[k];
      for(let i=0;i<8;i++){
        const dx=VX[i],dz=VZ[i]*n,a=k+dx+dz;if(this.estado(a)!==s)continue;
        if(i>3&&(this.estado(k+dx)!==s||this.estado(k+dz)!==s))continue;
        let q=a;
        if(m>1){q=a+dx+dz;if(this.estado(q)!==s||i>3&&(this.estado(a+dx)!==s||this.estado(a+dz)!==s))continue}
        if(hecha[q]===v)continue;
        const w=gk+m*(i>3?1.4142:1)*(this.holgada(q)?1:1.9);
        if(marca[q]===v&&w>=g[q])continue;
        g[q]=w;de[q]=k;marca[q]=v;cola.mete(w+h(q),q);
      }
    }
    R.cuentas.celdas+=hechas;
    if(fin<0){if(m===1){const t=++R.islas;for(let k=0;k<this.e.length;k++)if(marca[k]===v)this.isla[k]=t}return null}
    const c=[];for(let k=fin;k>=0;k=de[k])c.push(k);c.reverse();if(fin!==k1)c.push(k1);return c;
  }
  // Camino más corto entre dos puntos del mismo lado del control, ya con las esquinas tensadas.
  camino(a,b){
    const s=this.en(a.x,a.z);if(s===MURO||this.en(b.x,b.z)!==s)return null;
    if(this.recto(a,b))return [a,b];
    const k0=this.celda(a.x,a.z),k1=this.celda(b.x,b.z);
    // Islas ya conocidas: si no se tocan, no hay nada que buscar.
    if(this.isla[k0]&&this.isla[k1]!==this.isla[k0]||this.isla[k1]&&this.isla[k0]!==this.isla[k1])return null;
    // De lejos se busca de metro en metro, que cuesta la cuarta parte; por un paso estrecho, celda a celda.
    const c=hypot(a.x-b.x,a.z-b.z)>14&&this.explora(k0,k1,s,2)||this.explora(k0,k1,s,1);if(!c)return null;
    const P=c.map(k=>this.punto(k));P[0]=a;P[P.length-1]=b;
    const apuro=[0];for(const k of c)apuro.push(apuro.at(-1)+(this.holgada(k)?0:1));
    // Cuerda tensa: se salta hasta el último punto al que se llega de frente.
    const r=[a];let i=0;
    while(i<P.length-1){
      let j=min(P.length-1,i+2),paso=2,bueno=i+1;
      const va=j=>this.recto(P[i],P[j],apuro[j]-apuro[i]>1);
      while(j>bueno&&va(j)){bueno=j;paso*=2;j=min(P.length-1,i+paso);if(j===bueno)break}
      for(let lo=bueno,hi=j;hi-lo>1;){const m=lo+hi>>1;if(va(m))lo=bueno=m;else hi=m}
      r.push(P[bueno]);i=bueno;
    }
    return r;
  }
}
const VX=[1,-1,0,0,1,1,-1,-1],VZ=[0,0,1,-1,1,-1,1,-1];
// Montón binario sin basura: se reutiliza en todas las búsquedas.
class Cola{
  constructor(){this.f=new Float32Array(4096);this.k=new Int32Array(4096);this.n=0}
  vacia(){this.n=0}
  mete(f,k){
    if(this.n===this.f.length){const a=new Float32Array(2*this.n),b=new Int32Array(2*this.n);a.set(this.f);b.set(this.k);this.f=a;this.k=b}
    const F=this.f,K=this.k;let i=this.n++;
    while(i){const p=i-1>>1;if(F[p]<=f)break;F[i]=F[p];K[i]=K[p];i=p}
    F[i]=f;K[i]=k;
  }
  saca(){
    const F=this.f,K=this.k,r=K[0],n=--this.n,f=F[n],k=K[n];let i=0;
    for(;;){let j=2*i+1;if(j>=n)break;if(j+1<n&&F[j+1]<F[j])j++;if(F[j]>=f)break;F[i]=F[j];K[i]=K[j];i=j}
    F[i]=f;K[i]=k;return r;
  }
}
export const largo=P=>{let d=0;for(let i=1;i<P.length;i++)d+=hypot(P[i].x-P[i-1].x,P[i].z-P[i-1].z);return d};

export class Rutas{
  constructor(layout,{levels,inclines,walkways}={}){
    this.layout=layout;this.inclines=inclines;this.seguridad=securityPlan(layout);
    this.P=new Paths(layout,{inclines,building:{walkways:walkways||[]},
      levels:levels||layout.levels.map(level=>({level,lighting:{obstacles:[]}}))});
    this.plantas=new Map(layout.levels.map(l=>[l.id,new Planta(l,this.P,this.seguridad,this)]));
    this.rutas=new Map();this.vuelta=this.islas=0;this.cuentas={celdas:0,tramos:0,rutas:0,fallos:0};
  }
  get muebles(){let n=0;for(const q of this.P.available.values())n+=q.obstacles.length;return n}
  mesa(n){
    if(!this._m||this._m.g.length<n)this._m={g:new Float32Array(n),de:new Int32Array(n),marca:new Uint32Array(n),hecha:new Uint32Array(n),cola:new Cola()};
    return this._m;
  }
  planta(l){return this.plantas.get(l?.id??l)}
  lado(p){return this.planta(p.l).en(p.x,p.z)}
  // --- uniones entre plantas y zonas ------------------------------------------------
  get pasos(){return this._pasos||(this._pasos=this.une())}
  une(){
    const {layout}=this,L=[];
    const pon=(tipo,f,a,b,coste,x={})=>{
      for(const q of [a,b]){const p=this.planta(q.l),c=p.cerca(q.x,q.z,1.1);if(!c)return;q.x=c.x;q.z=c.z;q.lado=p.en(c.x,c.z)}
      if(tipo!=='control'&&tipo!=='salida'&&a.lado!==b.lado)return;
      L.push({id:L.length,tipo,f,a,b,coste,...x});
    };
    for(const f of layout.features){
      const A=layout.byId.get(f.level),B=f.to&&layout.byId.get(f.to);
      if(f.kind==='gate'){
        const w=max(1.231,f.w),n=max(1,floor(w/.92)),m=min(3,ceil(w/5));
        for(let k=0;k<2*m;k++){
          // Carriles repartidos a lo ancho, unos para entrar y otros para salir.
          const j=min(n-1,round((k+.5)*n/(2*m)-.5)),x=n<2?0:(j-(n-1)/2)*.92,s=k%2?-1:1,z=f.d/2+.75;
          for(const q of n<2?[1,-1]:[s]){
            const a=worldPoint(f,x,-q*z),b=worldPoint(f,x,q*z);
            const ga={l:A,...a},gb={l:A,...b};
            // Si el sitio se corre, deja de estar frente al carril: no sirve.
            const pa=this.planta(A).cerca(a.x,a.z,.45),pb=this.planta(A).cerca(b.x,b.z,.45);
            if(pa&&pb)pon('torno',f,ga,gb,3.4,{eje:[worldPoint(f,x,-q*(f.d/2+.1)),worldPoint(f,x,q*(f.d/2+.1))]});
          }
        }
        continue;
      }
      if(!B||A===B||!this.P.has(A)||!this.P.has(B))continue;
      const alto=B.y-A.y,run=min(.966*f.d,max(f.d-2.161,f.d*.713)),perfil=this.inclines?.get(f);
      if(f.kind==='lift'){
        const s=liftDoor(f);
        for(const k of [s,-s]){
          const a=worldPoint(f,0,k*(f.d/2+1.15)),pa=this.planta(A).cerca(a.x,a.z,.6),pb=this.planta(B).cerca(a.x,a.z,.6);
          if(!pa||!pb)continue;
          const dentro=worldPoint(f,0,k*f.d*.12),t=16+abs(alto)*1.1;
          pon('ascensor',f,{l:A,...a},{l:B,...a},t+22,{dentro,viaje:t});
          pon('ascensor',f,{l:B,...a},{l:A,...a},t+22,{dentro,viaje:t});
          break;
        }
        continue;
      }
      if(!['stairs','escalator'].includes(f.kind))continue;
      const baja=(x,z,l)=>({l,...worldPoint(f,x,z)});
      if(f.kind==='stairs'){
        const x=min(f.w/2-.42,max(.3,f.w*.25));
        for(const s of f.w<1.3?[1,-1]:[1,-1]){
          // Cada cual por su derecha.
          const u=f.w<1.3?0:-s*x,a=baja(u,-s*(f.d/2+.6),s>0?A:B),b=baja(u,s*(f.d/2+.6),s>0?B:A);
          pon('escalera',f,a,b,(hypot(run,alto)+f.d-run)/.62,{sube:s>0?alto>0:alto<0,
            traza:[[...Object.values(worldPoint(f,u,-s*run/2)),s>0?A.y:B.y],[...Object.values(worldPoint(f,u,s*run/2)),s>0?B.y:A.y]]});
        }
      }else{
        const n=perfil?.lanes||max(1,min(4,round(f.w/1.843))),w=f.w/n,az=seeded('mecanica-'+layout.id+f.fid);
        for(let i=0;i<n;i++){
          const c=(i-(n-1)/2)*w,ida=perfil?perfil.lane(c).dir*alto>0:n===1?az()<.5:i%2===0,s=ida?1:-1;
          const px=c-s*(perfil?perfil.width*.2:max(0,w/2-.49));
          const ya=A.y+.025,yb=B.y+.025,za=perfil?.start.z??-run/2-.15,zb=perfil?.end.z??run/2+.15;
          const p=worldPoint(f,px,za),q=worldPoint(f,px,zb),e0=[p.x,ya,p.z],e1=[q.x,yb,q.z],liso=f.ramp||!perfil&&run>abs(alto)*2.621;
          const seg=perfil?perfil.length/.5:hypot(run,alto)/.55;
          const curva=perfil?(t,E)=>{
            const u=perfil.sample((ida===(alto>0)?t:1-t)*perfil.length),q=worldPoint(f,px,u.z);
            E.x=q.x;E.z=q.z;E.y=u.y+(liso?.012:.038);
          }:null;
          const a=baja(px,-s*(f.d/2+.7),ida?A:B),b=baja(px,s*(f.d/2+.7),ida?B:A);
          pon('mecanica',f,a,b,seg+2,{de:ida?e0:e1,hasta:ida?e1:e0,seg,curva,sube:ida?alto>0:alto<0});
        }
      }
    }
    for(const z of this.seguridad.levels){
      const l=layout.byId.get(z.id);
      for(const g of z.gates)if(g.active)
{
        pon(g.kind==='check'?'control':'salida',g,{l,...gatePoint(g,-2.62)},{l,...gatePoint(g,2.62)},g.kind==='check'?16:4.5);
        // Último recurso para salir de un andén sin puerta de salida: por el pasillo del control.
        if(g.kind==='check')pon('salida',g,{l,...gatePoint(g,2.62)},{l,...gatePoint(g,-2.62)},600,{socorro:true});
      }
    }
    for(const l of layout.levels)for(const c of this.plantas.get(l.id).cintas){
      if(!c.speed)continue;
      const s=sign(c.speed),p=k=>({x:c.x+c.sin*k,z:c.z+c.cos*k}),a=p(-s*(c.half+.8)),b=p(s*(c.half+.8));
      const u=p(-s*c.half),v=p(s*c.half);
      pon('cinta',c,{l,...a},{l,...b},2*c.half/abs(c.speed),{de:[u.x,c.y+.027,u.z],hasta:[v.x,c.y+.027,v.z],seg:2*c.half/abs(c.speed)});
    }
    return L;
  }
  // --- tramos a pie por una planta ---------------------------------------------------
  // Siempre de centro a centro de celda y en el mismo orden: así el camino no depende de quién
  // lo pidió primero, y dos equipos (o una hora rebobinada) ven pasar a la gente por el mismo sitio.
  tramo(l,a,b){
    const p=this.planta(l),ka=p.celda(a.x,a.z),kb=p.celda(b.x,b.z),n=p.e.length,k=ka*n+kb;
    let r=p.tramos.get(k);
    if(r===undefined){
      const P=p.camino(p.punto(min(ka,kb)),p.punto(max(ka,kb))),L=P&&largo(P),v=P&&{P:P.slice().reverse(),L};
      const u=P&&{P,L};this.cuentas.tramos++;
      p.tramos.set(min(ka,kb)*n+max(ka,kb),u);p.tramos.set(max(ka,kb)*n+min(ka,kb),v);r=ka<=kb?u:v;
    }
    return r;
  }
  sabido(l,a,b){const p=this.planta(l);return p.tramos.size?p.tramos.get(p.celda(a.x,a.z)*p.e.length+p.celda(b.x,b.z)):undefined}
  // Lleva las puntas de un tramo de los centros de celda a los sitios exactos.
  puntas(l,P,a,b){
    const p=this.planta(l),r=[a];
    if(P.length>2){
      if(!p.recto(a,P[1],true))r.push(P[0]);
      for(let i=1;i<P.length-1;i++)r.push(P[i]);
      if(!p.recto(P.at(-2),b,true))r.push(P.at(-1));
    }else if(!p.recto(a,b,true))r.push(P[0],P[1]);
    r.push(b);return r;
  }
  // Ruta completa entre dos puntos {l,x,z}. `clase`: normal, maleta, silla o corre.
  // `evita(paso)` descarta pasos; lleva su propia `seña` para la caché.
  ruta(a,b,{clase='normal',gusto=0,sena='',evita}={}){
    const A=this.planta(a.l),B=this.planta(b.l),clave=[A.l.id,A.celda(a.x,a.z),B.l.id,B.celda(b.x,b.z),clase,gusto,sena].join('|');
    let r=this.rutas.get(clave);if(r!==undefined)return r&&this.ajusta(r,a,b);
    r=this.busca(a,b,clase,gusto,evita);this.rutas.set(clave,r);this.cuentas.rutas++;if(!r)this.cuentas.fallos++;
    return r&&this.ajusta(r,a,b);
  }
  // La caché redondea a la celda: las puntas se llevan al sitio exacto.
  ajusta(r,a,b){
    const t=r.t.slice(),n=t.length-1;
    for(const i of n?[0,n]:[0])if(t[i].P){
      const {P,l}=t[i];t[i]={...t[i],P:this.puntas(l,P,i?P[0]:a,i===n?b:P.at(-1))};
    }
    return {...r,t};
  }
  peso(e,clase,gusto){
    let c=e.coste;
    if(clase==='silla'){if(e.tipo==='escalera'||e.tipo==='mecanica')return Infinity}
    else if(e.tipo==='escalera')c*=clase==='maleta'?2.6:clase==='corre'?.7:e.sube?1.5:1.1;
    else if(e.tipo==='ascensor')c*=clase==='maleta'?1.15:clase==='corre'?3:2.1;
    else if(e.tipo==='mecanica'&&clase==='corre')c*=.8;
    return gusto?c*(.75+.6*((e.id*37+gusto*53)%19)/19):c;
  }
  busca(a,b,clase,gusto,evita){
    const A=this.planta(a.l),B=this.planta(b.l),sa=A.en(a.x,a.z),sb=B.en(b.x,b.z);
    if(sa===MURO||sb===MURO)return null;
    a={l:a.l,...A.punto(A.celda(a.x,a.z))};b={l:b.l,...B.punto(B.celda(b.x,b.z))};
    const E=this.pasos,n=E.length,por=this._por||(this._por=(()=>{const m=new Map();for(const e of E){const k=e.a.l.id+'|'+e.a.lado;if(!m.has(k))m.set(k,[]);m.get(k).push(e)}return m})());
    const d=new Float64Array(n),de=new Int32Array(n),hecho=new Uint8Array(n),M=this._M||(this._M=new Float32Array(n*n).fill(-1));
    // Lo que aún no se ha andado se supone en línea recta, que nunca es más largo que lo real: al
    // repetir hasta que el camino elegido esté medido entero, sale siempre el mejor, lo pida quien lo pida.
    const recta=(p,q)=>hypot(p.x-q.x,p.z-q.z)/PASO,sabe=(l,p,q)=>{const r=this.sabido(l,p,q);return r===undefined?recta(p,q):r?r.L/PASO:Infinity};
    const de0=new Float64Array(n+1).fill(-1),a1=new Float64Array(n).fill(-1);
    const coste=(i,j)=>{
      if(i===n)return de0[j]<0?de0[j]=sabe(a.l,a,j===n?b:E[j].a):de0[j];
      if(j===n)return a1[i]<0?a1[i]=sabe(b.l,E[i].b,b):a1[i];
      const k=i*n+j,c=M[k];return c<0?M[k]=sabe(E[i].b.l,E[i].b,E[j].a):c;
    };
    const apunta=(i,j,c)=>{if(i===n)de0[j]=c;else if(j===n)a1[i]=c;else M[i*n+j]=c};
    for(let vuelta=0;vuelta<300;vuelta++){
      d.fill(Infinity);hecho.fill(0);de.fill(-1);
      let mejor=A===B&&sa===sb?coste(n,n):Infinity,ultimo=-1;
      const abre=(l,lado,p,base,desde)=>{
        for(const e of por.get(l.id+'|'+lado)||[]){
          if(hecho[e.id]||evita?.(e))continue;
          // Dos pasos seguidos de la misma pieza serían dar media vuelta.
          if(desde>=0&&E[desde].f===e.f)continue;
          const w=base+coste(desde<0?n:desde,e.id)+this.peso(e,clase,gusto);if(w<d[e.id]){d[e.id]=w;de[e.id]=desde}
        }
      };
      abre(A.l,sa,a,0,-1);
      for(;;){
        let k=-1,m=mejor;for(let i=0;i<n;i++)if(!hecho[i]&&d[i]<m){m=d[i];k=i}
        if(k<0)break;
        hecho[k]=1;const e=E[k];
        if(e.b.l===B.l&&e.b.lado===sb){const w=m+coste(k,n);if(w<mejor){mejor=w;ultimo=k}}
        abre(e.b.l,e.b.lado,e.b,m,k);
      }
      if(mejor===Infinity)return null;
      const S=[];for(let k=ultimo;k>=0;k=de[k])S.unshift(E[k]);
      // Se comprueban a pie los tramos elegidos; si alguno era más largo de lo que parecía, se repite.
      let repite=false,p=a,l=A.l,antes=-1;const t=[];
      for(const e of [...S,null]){
        const q=e?e.a:b;
        if(hypot(p.x-q.x,p.z-q.z)>.05||!e&&!t.length){
          const i=antes<0?n:antes,j=e?e.id:n,r=this.tramo(l,p,q),c=r?r.L/PASO:Infinity;
          if(c>coste(i,j)+.02)repite=true;
          apunta(i,j,c);
          if(!r){repite=true;break}
          t.push({tipo:'pie',l,P:this.puntas(l,r.P,p,q),L:r.L});
        }
        if(e){t.push({tipo:e.tipo,e});p=e.b;l=e.b.l;antes=e.id}
      }
      if(repite)continue;
      return {t,coste:mejor,metros:t.reduce((s,x)=>s+(x.L||0),0)};
    }
    return null;
  }
}
export {LIBRE,SEGURA,MURO,localPoint};
