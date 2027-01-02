// A bordo se anda igual que por la estación. El suelo del coche y el de la cabina del ascensor son un
// suelo más: se entra por una puerta abierta, se recorre y se sale por otra. Nada de esto mueve la
// cámara por su cuenta; solo la lleva consigo lo que de verdad se mueve, el tren o la cabina.
import {CUERPO} from '../complementos/trenes/andar.js';

const OJO=1.697,PASO=.1,ALCANCE=1.5,ABIERTA=.73;
const {abs,min,max,sin,cos,atan2,hypot,sign}=Math;
const limita=(v,a,b)=>max(a,min(b,v));
const norma=a=>atan2(sin(a),cos(a));

const abierto=item=>!!(item?.inScene&&item.side&&item.aperture>ABIERTA&&abs(item.offset)<.04&&item.group.visible&&item.group.userData.addon);
const admite=item=>!item.row.last&&!item.row.arrivalOnly&&!item.row.freight;

export class Abordo{
  constructor(nav){this.nav=nav;this.en=null;this.ascensor=null;this.alza=0;this._=[{},{},{}]}
  get curva(){return this.nav.rig.curva||null}
  get item(){return this.en?.item||null}

  // ---- del tren recto al plano de la estación, y vuelta --------------------
  andable(item){return item.group.userData.andable?.()||null}
  caja(item,c,x,z,r){
    const M=c.curva?.elements;
    r.x=M?M[0]*x+M[8]*z+M[12]:x;r.z=M?M[2]*x+M[10]*z+M[14]:z;r.giro=M?atan2(M[8],M[10]):0;return r;
  }
  // Paso entre dos coches. En una curva cada caja es rígida y el hueco real no mide lo que el del tren
  // recto: puede ser mayor o solaparse. Va de a (un coche) a b (el siguiente) y ocupa `real` metros.
  junta(item,z){
    const A=this.andable(item),C=A.coches,i=A.coche(z),c=C[i];
    for(const j of [i,i+1]){
      const p=C[j-1],n=C[j];if(!p||!n||!p.curva||!n.curva)continue;
      const medio=(p.z1+n.z0)/2;if(abs(z-medio)>12)continue;
      const u=this.caja(item,p,0,medio,this._[0]),x=u.x,w=u.z,g=u.giro,v=this.caja(item,n,0,medio,this._[1]);
      const abre=(v.x-x)*sin(g)+(v.z-w)*cos(g),sol=max(0,-abre)/2+.4,a=p.z1-sol,b=n.z0+sol;
      if(z>a&&z<b)return {p,n,a,b,real:max(.3,b-a+abre)};
    }
    return null;
  }
  situa(item,x,z,r={}){
    const j=this.junta(item,z);
    if(j){
      const w=(z-j.a)/(j.b-j.a),o=this.caja(item,j.n,x,j.b,this._[0]);this.caja(item,j.p,x,j.a,r);
      r.x+=(o.x-r.x)*w;r.z+=(o.z-r.z)*w;r.giro+=norma(o.giro-r.giro)*w;
    }else{const A=this.andable(item);this.caja(item,A.coches[A.coche(z)],x,z,r)}
    const g=item.group.position;r.x+=g.x;r.z+=g.z;
    if(this.curva){const q=this.curva.vuelve(r.x,r.z,this._[1]);r.x=q.x;r.z=q.z;r.giro=norma(r.giro-q.giro)}
    return r;
  }
  enTren(item,x,z){
    const A=this.andable(item);if(!A)return null;
    const g=item.group.position,q=this.curva?this.curva.va(x,z,this._[2]):{x,z},X=q.x-g.x,Z=q.z-g.z;
    let mejor=null,d=Infinity;
    for(const [i,c] of A.coches.entries()){
      let u=X,w=Z;if(c.curva){const M=c.inversa.elements;u=M[0]*X+M[8]*Z+M[12];w=M[2]*X+M[10]*Z+M[14]}
      const f=max(c.z0-w,w-c.z1,0);if(f<d){d=f;mejor={x:u,z:w,coche:i}}
    }
    return d<1.2?mejor:null;
  }
  anden(item,level){return (level||this.nav.level).y-item.group.position.y}

  // ---- andar ---------------------------------------------------------------
  // Del punto p a (x, z), en el plano. Devuelve dónde queda el ojo; null si esto no es cosa suya.
  mueve(x,z,p){
    const nav=this.nav,n=max(1,min(160,Math.ceil(hypot(x-p.x,z-p.z)/PASO)));
    const dx=(x-p.x)/n,dz=(z-p.z)/n,q={x:p.x,y:p.y,z:p.z};
    const puertas=this.en?null:this.puertasCerca(p);
    if(!this.en&&!puertas.length&&!this.ascensor)return null;
    let giro=p.yaw;
    for(let i=0;i<n;i++){
      // Lo andado se mide con el rumbo de quien mira: si el coche está girado, el paso también.
      const g=giro-p.yaw,c=cos(g),s=sin(g),a=dx*c+dz*s,b=dz*c-dx*s;
      if(this.en?.item)this.porTren(a,b,q);
      else if(this.en)this.porCabina(a,b,q);
      else if(!this.entra(a,b,q)){const w=nav.walkDelta(q.x+a,q.z+b,q);q.x=w.x;q.y=w.y;q.z=w.z}
      if(q.giro){giro+=q.giro;q.giro=0}
    }
    p.yaw=giro;
    return q;
  }
  puertasCerca(p){
    const nav=this.nav,r=[];
    for(const item of nav.model.fleet?.items||[]){
      if(item.level!==nav.level.id||!abierto(item))continue;
      const A=this.andable(item);if(!A)continue;
      const t=this.enTren(item,p.x,p.z);if(!t||abs(t.x)>5.5)continue;
      if(t.x*(item.side==='derecho'?1:-1)>0)r.push({item,A});
    }
    return r;
  }
  abre(item){const ok=abierto(item);return lado=>ok&&lado===(item.side==='derecho'?1:-1)}
  // Un paso en el andén o en la planta que acaba en el umbral de una puerta abierta.
  entra(a,b,q){
    const {nav}=this,x=q.x+a,z=q.z+b;
    for(const {item,A} of this.puertasCerca(q)){
      const t=this.enTren(item,x,z),o=this.enTren(item,q.x,q.z);if(!t||!o)continue;
      const medio=A.coches[t.coche].v.ancho/2,lado=sign(t.x),ax=abs(t.x),hacia=abs(o.x)-ax;
      if(ax>medio+ALCANCE||hacia<=0)continue;
      const d=A.puertas.reduce((m,k)=>k.lado===lado&&abs(k.z-t.z)<abs((m?.z??1e9)-t.z)?k:m,null),hueco=d&&d.medio-CUERPO;
      if(!d||abs(d.z-t.z)>hueco+.3)continue;
      if(nav.paths.surface(nav.level,x,z))continue;
      if(!admite(item)){this.avisa('Este tren termina aquí y no admite viajeros.');continue}
      // Quien llega rozando el marco se encarrila hacia el hueco.
      let zt=t.z;if(abs(d.z-zt)>hueco)zt=o.z+limita(d.z-o.z,-hacia*.9,hacia*.9);
      const xt=abs(d.z-zt)>hueco?o.x:t.x,y=this.anden(item);
      if(xt===o.x){
        const s=this.situa(item,xt,zt);if(!nav.paths.surface(nav.level,s.x,s.z))continue;
        q.x=s.x;q.z=s.z;return true;
      }
      const s=A.pisa(xt,zt,y,this.abre(item),y);if(!(s>-9))continue;
      this.en={item,x:xt,z:zt,y,giro:this.situa(item,xt,zt).giro};
      nav.model.fleet.focusKey=item.key;this.pon(q,s);return true;
    }
    return this.entraCabina(a,b,q);
  }
  // Lleva q al sitio que marca this.en y deja que la vista suba o baje el peldaño poco a poco.
  pon(q,y){
    const e=this.en,s=this.situa(e.item,e.x,e.z,this._r||={});
    const A=this.andable(e.item),antes=e.ojo??OJO,c=A.coches[A.coche(e.z)];
    e.ojo=abs(e.x)<c.v.ancho/2-.3?limita(A.techo(e.x,e.z,y)-y-.12,1.3,OJO):OJO;
    this.alza-=y-e.y+e.ojo-antes;e.y=y;
    q.giro=norma(s.giro-e.giro);e.giro=s.giro;
    q.x=s.x;q.z=s.z;q.y=e.item.group.position.y+y+e.ojo;
  }
  porTren(a,b,q){
    const e=this.en,A=this.andable(e.item);if(!A)return;
    const g=e.giro,c=cos(g),s=sin(g),f=this.junta(e.item,e.z),u=a*c-b*s,w=(b*c+a*s)*(f?min(8,(f.b-f.a)/f.real):1),abre=this.abre(e.item),anden=this.anden(e.item);
    const pisa=(x,z)=>A.pisa(x,z,e.y,abre,anden);
    let x=e.x+u,z=e.z+w,y=pisa(x,z);
    if(!(y>-9)&&u){x=e.x+u;z=e.z;y=pisa(x,z)}
    if(!(y>-9)&&w){x=e.x;z=e.z+w;y=pisa(x,z)}
    if(!(y>-9)){
      // Rozando una esquina (una butaca, el marco de una puerta) se resbala hacia el lado libre.
      const largo=abs(w)>abs(u),h=min(.06,hypot(u,w)*.7),pie=sign(largo?w:u)*.08;
      for(let o=.05;o<.32&&!(y>-9);o+=.05)for(const d of [o,-o]){
        if(!(pisa(largo?e.x+d:e.x+pie,largo?e.z+pie:e.z+d)>-9))continue;
        x=largo?e.x+sign(d)*h:e.x;z=largo?e.z:e.z+sign(d)*h;y=pisa(x,z);if(y>-9)break;
      }
      if(!(y>-9))return;
    }
    e.x=x;e.z=z;this.pon(q,y);
    const medio=A.coches[A.coche(z)].v.ancho/2;
    if(abs(x)>medio+.06&&abs(x)>abs(x-u)&&this.nav.paths.surface(this.nav.level,q.x,q.z))this.baja(q);
    else if(abs(x)>medio+ALCANCE){e.x-=u;this.pon(q,y)}
  }
  baja(q){
    const y=this.nav.level.y+OJO;this.alza-=y-q.y;q.y=y;
    this.en=null;this.nav.model.fleet.focusKey=null;
  }

  // ---- ascensor ------------------------------------------------------------
  // Medidas útiles de la cabina en ejes del sitio: la puerta mira a +Z.
  medidas(s,f){
    const d=s.datos,k=limita((d.ancho||2.2)/2.2,.6,3),v=limita((d.fondo||2.2)/2.2,.6,3);
    return {x:.86*k-CUERPO-.06,z0:-.88*v+CUERPO+.06,z1:.8*v-CUERPO,hueco:.5*k-CUERPO,fuera:(f?.d||d.fondo||2.2)/2+1.3};
  }
  // Por qué lado se sale en cada planta: por la puerta de la maqueta (1) o, si ahí no hay suelo, por la
  // de enfrente (-1). Cero si no hay salida posible.
  lado(s,m,level){
    for(const l of [1,-1])for(let z=m.z1+.15;z<m.fuera;z+=.15)for(let x=0;x<=m.hueco;x+=.1)for(const e of [x,-x]){
      const w=this.mundo(s,e,z*l);if(this.nav.paths.surface(level,w.x,w.z))return l;
    }
    return 0;
  }
  sitio(link){
    const f=link.feature,s=this.nav.model.lift?.(f);if(s?.est)return s;
    // Sin cabina animada en la maqueta, la misma maniobra con una de cuentas.
    const c=(this.propios||=new Map());let r=c.get(f);
    if(!r){
      const a=this.nav.layout.byId.get(f.level).y,b=this.nav.layout.byId.get(f.to).y,d=f.liftExit===1?1:-1;
      r={x:f.x,y:min(a,b),z:f.z,giro:(f.angle||0)*Math.PI/180+(d>0?0:Math.PI),datos:{alto:abs(b-a),ancho:max(1.41,f.w-.16),fondo:max(1.41,f.d-.16)},est:{parada:0,y:0,puerta:0}};
      c.set(f,r);
    }
    return r;
  }
  local(s,x,z){const c=cos(s.giro),n=sin(s.giro),a=x-s.x,b=z-s.z;return {x:a*c-b*n,z:b*c+a*n}}
  toma(link){
    if(this.ascensor?.link.feature===link.feature){this.ascensor.link=link;return this.ascensor}
    this.suelta();
    const s=this.sitio(link),P=s.datos.paradas?.length?s.datos.paradas:[0,s.datos.alto],e=s.est;
    const de=id=>{const y=this.nav.layout.byId.get(id).y-s.y;return P.reduce((m,v,i)=>abs(v-y)<abs(P[m]-y)?i:m,0)};
    const m=this.medidas(s,link.feature),L=id=>[de(id),this.lado(s,m,this.nav.layout.byId.get(id))];
    const a={link,s,P,de,m,lados:new Map([L(link.level),L(link.dest)]),pisos:new Map([[de(link.level),link.level],[de(link.dest),link.dest]]),v:0,espera:0};
    const y=e.y??P[e.parada||0];a.y=y;a.meta=P.reduce((m,v,i)=>abs(v-y)<abs(P[m]-y)?i:m,0);
    if(abs(P[a.meta]-y)>.02)e.fase='viaja';else e.fase='espera';
    e.parada=a.meta;e.y=y;e.puerta??=0;e.pasajero=true;
    return this.ascensor=a;
  }
  suelta(){
    const a=this.ascensor;if(!a)return;
    Object.assign(a.s.est,{pasajero:false,fase:'espera',parada:a.meta,y:a.P[a.meta],reloj:3.4});
    this.ascensor=null;
  }
  entraCabina(a,b,q){
    const A=this.ascensor;if(!A||A.s.est.puerta<.72||A.meta!==A.de(this.nav.level.id)||A.s.est.fase==='viaja')return false;
    const l=this.local(A.s,q.x+a,q.z+b),o=this.local(A.s,q.x,q.z),m=A.m,k=A.lados.get(A.meta);
    if(!k)return false;
    l.z*=k;o.z*=k;
    if(l.z>m.fuera||l.z>=o.z||abs(l.x)>m.hueco+.3)return false;
    if(this.nav.paths.surface(this.nav.level,q.x+a,q.z+b))return false;
    if(abs(l.x)>m.hueco){
      // Encarrilado hacia la puerta.
      const x=o.x+limita(0-o.x,-(o.z-l.z)*.9,(o.z-l.z)*.9),w=this.mundo(A.s,x,o.z*k);
      if(abs(x)>m.hueco){if(!this.nav.paths.surface(this.nav.level,w.x,w.z))return false;q.x=w.x;q.z=w.z;return true}
      l.x=x;
    }
    this.en={cabina:A,x:l.x,z:l.z*k};A.servido=false;A.espera=0;this.ponCabina(q);return true;
  }
  mundo(s,x,z){const c=cos(s.giro),n=sin(s.giro);return {x:s.x+x*c+z*n,z:s.z+z*c-x*n}}
  ponCabina(q){
    const {cabina:A,x,z}=this.en,w=this.mundo(A.s,x,z),y=A.s.y+A.s.est.y+OJO;
    q.x=w.x;q.z=w.z;q.y=y;
  }
  porCabina(a,b,q){
    const e=this.en,A=e.cabina,m=A.m,g=A.s.giro,c=cos(g),s=sin(g),u=a*c-b*s,w=b*c+a*s;
    const abre=A.s.est.puerta>.72&&A.s.est.fase!=='viaja';
    const k=A.lados.get(A.meta);
    const cabe=(x,z)=>z>=m.z0&&z<=m.z1?abs(x)<=m.x:abre&&z*k>0&&abs(z)<=m.fuera&&abs(x)<=m.hueco;
    let x=e.x+u,z=e.z+w;
    if(!cabe(x,z)){if(cabe(e.x,z)&&w)x=e.x;else if(cabe(x,e.z)&&u)z=e.z;else return}
    e.x=x;e.z=z;this.ponCabina(q);
    if(z*k>m.z1+.1&&w*k>0&&this.nav.paths.surface(this.nav.level,q.x,q.z)){
      this.alza-=this.nav.level.y+OJO-q.y;q.y=this.nav.level.y+OJO;this.en=null;A.fuera=.01;
    }
  }
  // La cabina acude cuando alguien se acerca, abre y espera; con él dentro cierra y va a la otra planta.
  cabina(dt){
    const nav=this.nav,rig=nav.rig;let A=this.ascensor;
    const dentro=this.en?.cabina===A&&A?this.en:null;
    if(!dentro){
      let link=null;
      if(!this.en&&rig.walk&&!rig.inside&&!rig.animation){
        const r=nav.paths.closest(nav.level,rig.pose,l=>l.lift);
        if(r.link&&r.d<(A?4.6:3.4)&&nav.paths.approach(r.link,rig.pose))link=r.link;
      }
      if(!link){if(A&&!(A.s.est.puerta>0)||A&&!rig.walk)this.suelta();else if(A){A.s.est.puerta=max(0,A.s.est.puerta-dt/1.6);return true}return false}
      A=this.toma(link);
      if([...A.lados.values()].includes(0)){this.suelta();return false}
    }
    const e=A.s.est,aqui=A.de(nav.level.id);let meta=A.meta,cierra=false;
    if(dentro){
      const umbral=dentro.z>A.m.z1||dentro.z<A.m.z0;
      if(!A.servido&&!umbral){
        A.espera+=dt;
        if(A.espera>.7){
          const sigue=A.elige??(aqui+1<A.P.length&&A.pisos.has(aqui+1)?aqui+1:[...A.pisos.keys()].find(i=>i!==aqui));
          cierra=true;if(e.puerta<=0&&sigue!==undefined){meta=sigue;A.servido=true;A.elige=null}
        }
      }else if(umbral)A.espera=0;
    }else if(aqui!==A.meta){cierra=true;if(e.puerta<=0)meta=aqui}
    if(meta!==A.meta){A.meta=meta;A.desde=e.y;A.t=0;e.fase='viaja'}
    if(e.fase==='viaja'){
      const a=A.desde??=e.y,b=A.P[A.meta],T=1.1+abs(b-a)/1.35;A.t=(A.t||0)+dt;
      const u=limita(A.t/T,0,1);e.y=a+(b-a)*u*u*u*(u*(u*6-15)+10);e.puerta=0;
      if(u>=1){e.fase='espera';e.parada=A.meta;e.y=b;A.desde=undefined;A.t=0}
      if(dentro){
        const cerca=[...A.pisos.keys()].reduce((m,i)=>abs(A.P[i]-e.y)<abs(A.P[m]-e.y)?i:m,aqui);
        if(cerca!==aqui)nav.planta(nav.layout.byId.get(A.pisos.get(cerca)));
      }
      return true;
    }
    const antes=e.puerta;e.puerta=limita(e.puerta+(cierra?-1:1)*dt/1.25,0,1);
    return antes!==e.puerta||!!dentro&&!A.servido;
  }

  // ---- cada cuadro, con el tren ya en su sitio -----------------------------
  tick(dt){
    const {nav}=this,{rig}=nav,anda=rig.walk&&!rig.inside;let vivo=false;
    if(!anda){if(this.en||this.ascensor)this.olvida();this.alza=rig.alza=0;return false}
    if(this.alza){
      const d=limita(this.alza*9*dt,-1.5*dt,1.5*dt);this.alza-=d;if(abs(this.alza)<.0015)this.alza=0;vivo=true;
    }
    if(this.cabina(dt))vivo=true;
    this.prepara();
    const e=this.en,p=rig.pose;
    if(e?.item){
      if(!nav.model.fleet.items.includes(e.item)||!this.andable(e.item))return this.pierde();
      if(this.umbral(dt,p))vivo=true;
      if(this.en){
        const q={x:p.x,y:p.y,z:p.z};this.pon(q,e.y);
        if(abs(q.x-p.x)+abs(q.y-p.y)+abs(q.z-p.z)+abs(q.giro||0)>1e-6){p.x=q.x;p.y=q.y;p.z=q.z;p.yaw+=q.giro||0;vivo=true}
        this.rotula();
        if(!e.item.inScene||e.item.offset>40&&!e.item.group.visible)return this.pierde();
      }
    }else if(e){const q={};this.ponCabina(q);if(q.y!==p.y){p.y=q.y;vivo=true}}
    else if(this.rotulo){this.rotulo=null;nav.room=nav.level.name;nav.handlers.change?.(nav.status)}
    rig.alza=this.alza;rig.suelto=!!this.en;
    if(vivo)rig.apply();
    return vivo;
  }
  // Las puertas se cierran: quien está en medio acaba dentro o fuera, por donde le falte menos.
  umbral(dt,p){
    const e=this.en,A=this.andable(e.item),c=A.coches[A.coche(e.z)],medio=c.v.ancho/2,a=abs(e.x),l=sign(e.x);
    if(a<=medio-.3||abierto(e.item))return false;
    const d=dt*1.3,q={x:p.x,y:p.y,z:p.z};
    if(a<medio+.3||e.item.offset>.05){
      e.x-=l*d;const s=A.pisa(e.x,e.z,max(e.y,.5),()=>true,this.anden(e.item));this.pon(q,s>-9?s:e.y);
    }else{
      e.x+=l*d;this.pon(q,this.anden(e.item));
      if(this.nav.paths.surface(this.nav.level,q.x,q.z))this.baja(q);
    }
    p.x=q.x;p.y=q.y;p.z=q.z;p.yaw+=q.giro||0;return true;
  }
  // Las plantas de los coches que están a mano se levantan antes de llegar a la puerta.
  prepara(){
    const {nav}=this,p=nav.rig.pose;let mejor=null,d=22;
    if(this.en?.item)mejor=this.en.item;
    else for(const i of nav.model.fleet?.items||[]){
      if(i.level!==nav.level.id||!i.group.visible||!i.group.userData.andable)continue;
      const g=i.group.position,k=hypot(g.x-p.x,max(0,g.z-p.z,p.z-g.z-(i.group.userData.length||0)));if(k<d){d=k;mejor=i}
    }
    const A=mejor&&this.andable(mejor);if(!A||A.listo)return;
    const t=this.en?this.en.z:this.enTren(mejor,p.x,p.z)?.z??0;
    A.prepara(t,nav.rig.moving?3:7);nav.rig.callbacks.invalidate?.();
  }
  rotula(){
    const e=this.en,i=this.andable(e.item).coche(e.z),r=e.item.key+'|'+i;if(r===this.rotulo)return;
    this.rotulo=r;const {nav}=this,w=e.item.row;
    nav.room=`Coche ${i+1}, ${w.product||'tren'}${w.destination?' a '+w.destination:''}`;nav.handlers.change?.(nav.status);
  }
  avisa(t){const a=performance.now();if(a-(this.aviso||-1e9)>6000){this.aviso=a;this.nav.handlers.note?.(t)}}
  // El tren ya ha salido de la estación con el viajero dentro: sigue el viaje.
  pierde(){
    const {nav}=this,{item}=this.en;if(this.ido===item)return false;
    const lugar=this.lugar();
    if(!item.row.freight&&nav.handlers.travel?.(item.row,lugar)){this.ido=item;return false}
    this.olvida();nav.focus('platforms',{},true);return true;
  }
  // Coche y punto en que va, para que el viaje siga exactamente ahí.
  lugar(){
    const e=this.en;if(!e?.item)return null;
    const A=this.andable(e.item),i=A.coche(e.z);return {coche:i,x:e.x,y:e.y,z:e.z-A.coches[i].z0,yaw:this.nav.rig.pose.yaw-e.giro,tilt:this.nav.rig.pose.tilt};
  }
  olvida(){
    this.suelta();this.en=null;this.alza=this.nav.rig.alza=0;this.nav.rig.suelto=false;this.rotulo=null;
    if(this.nav.mode==='walk')this.nav.model.fleet.focusKey=null;
  }
}
