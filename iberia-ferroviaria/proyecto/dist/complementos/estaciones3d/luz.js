// La luz horneada en el navegador: mapas de luz de día y artificial mezclados por hora,
// sondas de seis direcciones para lo que se mueve y panoramas de reflejo por zona.
//
// Unidades: las de la cadena de imagen (irradiancia; el sol fuera de la atmósfera vale 10).
// La ficha dice con qué sol y qué cielo se horneó, y de ahí sale cuánto vale cada mapa a
// otra hora: ver Luz.dia().
import {posicionPlano} from '../../estaciones/curva.js';
import * as T from '../../estaciones/vendor/three.js';
import {trae,octetos} from './lector.js';

const S=T.TSL,lum=c=>c[0]*.2126+c[1]*.7152+c[2]*.0722;
const limita=(v,a,b)=>Math.min(b,Math.max(a,v));
const padre=c=>Object.getPrototypeOf(c);
const NodoAnalitico=padre(T.HemisphereLight.prototype._lightNode),NodoDeLuz=padre(NodoAnalitico),LuzBase=T.Light||padre(T.DirectionalLight);
const CARAS=['+x','-x','+y','-y','+z','-z'],CAPAS=7;
const VACIO=()=>{const t=new (S.cubeTexture().value.constructor)();t.isRenderTargetTexture=true;return t};

function media16(v){                                       // número → coma flotante de 16 bits
  f32[0]=v;const x=i32[0],s=x>>16&0x8000,e=(x>>23&255)-112,m=x>>13&1023;
  if(e<=0)return e<-10?s:s|((m|1024)>>(1-e));
  return e>=31?s|31743:s|e<<10|m;
}
const f32=new Float32Array(1),i32=new Int32Array(f32.buffer);

// ---------------------------------------------------------------------------
// Sondas
// ---------------------------------------------------------------------------
export class Sondas{
  constructor(f){
    this.provisional=!!f.crudo;
    const c=this.cab=f.cab,{nx,nz}=c,nh=c.alturas.length,n=nx*nz*nh;
    this.nx=nx;this.nz=nz;this.nh=nh;this.origen=c.origen;this.paso=[].concat(c.paso,c.paso).slice(0,2);
    const lee=k=>{
      if(f.crudo)return f[k];                               // hechas aquí mismo (sondeo.js): ya vienen en claro
      if(!c[k])return null;
      const b=octetos(f,c[k].en,n*18),g=c.gamma||2.2,e=c['escala_'+k]??1,t=Float32Array.from({length:256},(_,i)=>Math.pow(i/255,g)*e),r=new Float32Array(n*18);
      for(let i=0;i<r.length;i++)r[i]=t[b[i]];
      return r;
    };
    this.dia=lee('dia')||new Float32Array(n*18);this.art=lee('art')||new Float32Array(n*18);
    // Orden de las caras del fichero → el nuestro.
    this.orden=(c.direcciones||CARAS).map(d=>CARAS.indexOf(d));
    const valida=this.valida=new Float32Array(n),v=f.crudo?f.valida.map(q=>q*255):c.valida?octetos(f,c.valida.en,n):null;
    for(let i=0;i<n;i++){
      let s=0;for(let k=0;k<18;k++)s+=this.dia[i*18+k]+this.art[i*18+k];
      valida[i]=(v?v[i]/255:1)*(s>1e-5?1:0);
    }
    this.rellena();this.capas();
  }
  // Una sonda metida en un muro no vale: toma la luz de sus vecinas libres, pero con un
  // peso mínimo, para que al interpolar manden las que sí ven la sala. Así no hay fugas.
  rellena(){
    const {nx,nz,nh,valida,dia,art}=this,lleno=Uint8Array.from(valida,v=>v>.05?1:0);
    this.peso=Float32Array.from(valida,v=>v>.05?Math.max(.1,v):.012);
    for(let vuelta=0;vuelta<6;vuelta++){
      const nuevos=[];
      for(let h=0;h<nh;h++)for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
        const i=(h*nz+z)*nx+x;if(lleno[i])continue;
        let k=0;const d=new Float32Array(18),a=new Float32Array(18);
        const suma=j=>{if(!lleno[j])return;k++;for(let c=0;c<18;c++){d[c]+=dia[j*18+c];a[c]+=art[j*18+c]}};
        if(x)suma(i-1);if(x<nx-1)suma(i+1);if(z)suma(i-nx);if(z<nz-1)suma(i+nx);
        const mismo=q=>this.cab.alturas[h+q]?.nivel===this.cab.alturas[h].nivel;
        if(h&&mismo(-1))suma(i-nx*nz);if(h<nh-1&&mismo(1))suma(i+nx*nz);
        if(k)nuevos.push([i,d.map(v=>v/k),a.map(v=>v/k)]);
      }
      if(!nuevos.length)break;
      for(const [i,d,a] of nuevos){dia.set(d,i*18);art.set(a,i*18);lleno[i]=1}
    }
  }
  // Pisos: tres alturas por nivel. Nunca se interpola a través de un forjado.
  capas(){
    const m=new Map();
    this.cab.alturas.forEach((a,i)=>{if(!m.has(a.nivel))m.set(a.nivel,[]);m.get(a.nivel).push([a.y,i])});
    this.niveles=[...m].map(([id,l])=>{
      l.sort((a,b)=>a[0]-b[0]);
      return {id,y:l.map(v=>v[0]),i:l.map(v=>v[1])};
    }).sort((a,b)=>a.y[0]-b.y[0]).slice(0,8);
  }
  // Siete capas por altura (seis caras y la dirección dominante). Una textura
  // 2D por capas permite interpolación horizontal por hardware y conserva el
  // corte vertical de cada planta, también en implementaciones antiguas de Dawn.
  textura(){
    if(this.tex)return this.tex;
    const {nx,nz,nh}=this,D=nh*CAPAS;
    this.datos=new Uint16Array(nx*nz*D*4);
    const t=this.tex=new T.DataArrayTexture(this.datos,nx,nz,D);
    t.format=T.RGBAFormat;t.type=T.HalfFloatType;t.magFilter=t.minFilter=T.LinearFilter;
    t.wrapS=t.wrapT=t.wrapR=T.ClampToEdgeWrapping;t.generateMipmaps=false;t.flipY=false;t.unpackAlignment=1;
    return t;
  }
  mezcla(kd,ka){
    this.textura();
    const {nx,nz,nh,dia,art,peso,orden,datos}=this,w=nx*nz,L=new Float32Array(6),v=[0,0,0];
    for(let h=0;h<nh;h++)for(let i=0;i<w;i++){
      const s=h*w+i,p=peso[s];let t=1e-6;
      for(let k=0;k<6;k++){
        const c=orden[k],o=((h*CAPAS+c)*w+i)*4,e=(s*6+k)*3;
        for(let j=0;j<3;j++){
          const a=art[e+j]*ka[j];
          v[j]=dia[e+j]*kd[j]+(this.provisional?.21+kd[j]*1.49+a/(1+a*.35):a);
          datos[o+j]=media16(v[j]*p);
        }
        datos[o+3]=media16(p);t+=L[c]=lum(v);
      }
      // Dirección dominante (contraste entre caras opuestas): da relieve a la sombra.
      const o=((h*CAPAS+6)*w+i)*4;
      for(let k=0;k<3;k++)datos[o+k]=media16(limita((L[k*2]-L[k*2+1])/(t/3),-1.6,1.6)*p);
      datos[o+3]=media16(p);
    }
    this.tex.needsUpdate=true;
  }
  // Lectura en la CPU: irradiancia media alrededor de un punto. Para la exposición.
  media(x,y,z){
    const {nx,nz}=this,i=limita(Math.round((x-this.origen[0])/this.paso[0]),0,nx-1),k=limita(Math.round((z-this.origen[1])/this.paso[1]),0,nz-1);
    const n=this.nivelDe(y);if(!n)return null;
    let h=0;for(let q=1;q<n.y.length;q++)if(Math.abs(n.y[q]-y)<Math.abs(n.y[h]-y))h=q;
    const s=(n.i[h]*nz+k)*nx+i,d=[0,0,0],a=[0,0,0];
    for(let c=0;c<6;c++)for(let j=0;j<3;j++){d[j]+=this.dia[(s*6+c)*3+j]/6;a[j]+=this.art[(s*6+c)*3+j]/6}
    return {dia:d,art:a,valida:this.valida[s]};
  }
  nivelDe(y){let n=null;for(const q of this.niveles)if(y>=q.y[0]-1)n=q;return n}
  // Luz que llega al suelo de las zonas iluminadas, calculada una sola vez.
  medianaArt(){
    const l=[],w=this.nx*this.nz,arriba=this.orden.indexOf(2);
    for(const n of this.niveles)for(let i=0;i<w;i++){
      const s=n.i[Math.min(1,n.i.length-1)]*w+i;if(this.valida[s]<.5)continue;
      const o=(s*6+arriba)*3,v=lum([this.art[o],this.art[o+1],this.art[o+2]]);if(v>1e-4)l.push(v);
    }
    l.sort((a,b)=>a-b);
    if(l.length<=12)return 0;
    // En recintos con mucha playa de vías, la penumbra del exterior domina
    // el muestreo. Si la cola de luz es muy larga, da más peso a las salas
    // ocupadas. El nivel no salta al cambiar de planta o mover la cámara.
    const q=t=>l[Math.floor(l.length*t)],base=q(.7);
    return base+(q(.9)-base)*limita((q(.95)/base-6)/4,0,1);
  }
  dispose(){this.tex?.dispose()}
}

// ---------------------------------------------------------------------------
// Zonas de reflejo
// ---------------------------------------------------------------------------
class Zona{
  constructor(d,i){
    this.id=d.id||'zona-'+i;this.d=d;this.nivel=d.nivel;
    const c=d.centro||[0,2,0],b=d.caja;
    this.centro=new T.Vector4(...c,0);
    this.caja0=new T.Vector4(...(b?b.slice(0,3):[0,0,0]),0);
    this.caja1=new T.Vector4(...(b?b.slice(3):[0,0,0]),b?1:0);
    this.b=b;this.pm=null;this.dia=this.art=null;
  }
  dentro(x,y,z,m=.5){const b=this.b;return !!b&&x>b[0]-m&&x<b[3]+m&&y>b[1]-m&&y<b[4]+m&&z>b[2]-m&&z<b[5]+m}
  get volumen(){const b=this.b;return b?(b[3]-b[0])*(b[4]-b[1])*(b[5]-b[2]):Infinity}
}
async function pixeles(url,ancho,signal){
  const r=await fetch(url,{signal});if(!r.ok)return null;
  const im=await createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none',resizeWidth:ancho,resizeHeight:ancho/2,resizeQuality:'medium'});
  const c=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(ancho,ancho/2):Object.assign(document.createElement('canvas'),{width:ancho,height:ancho/2});
  const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);im.close?.();
  return g.getImageData(0,0,ancho,ancho/2).data;
}

// ---------------------------------------------------------------------------
// Luz de una estación
// ---------------------------------------------------------------------------
export class Luz{
  constructor({ficha={},nivel=2,renderer=null,cadena=false}){
    this.ficha=ficha;this.nivel=nivel;this.renderer=renderer;this.cadena=cadena;
    const V=(...a)=>S.uniform(new T.Vector3(...a)),l=ficha.luz||{};
    this.unidad=l.unidad==='sobre_pi'?Math.PI:1;
    const r=l.referencia||{};
    this.ref={elevacion:(r.elevacion??45)*Math.PI/180,sol:r.sol||[7.6,7.1,6.2],cielo:r.cielo||[1.1,1.5,2.2]};
    this.u={
      kDia:V(1,1,1),kArt:V(1,1,1),cielo:V(.3,.4,.55),suelo:V(.3,.3,.28),encendido:S.uniform(1),
      rebote:V(0,0,0),
      origen:S.uniform(new T.Vector4(0,0,4,4)),talla:S.uniform(new T.Vector4(1,1,1,0)),reflejo:S.uniform(1),lod:S.uniform(5),hay:S.uniform(0)
    };
    this.sondas=null;this.zonas=[];this.vacio=VACIO();this.texEntorno=this.vacio;
    // Cada objeto trae su zona; quien no la tiene (trenes, viajeros) usa la de la cámara.
    this.entorno=S.cubeTexture(this.vacio);this.entorno.mergeable=false;
    this.entorno.onObjectUpdate(({material},yo)=>{yo.value=material?._p?.zona?.pm?.texture||this.texEntorno});
    this.clave='';this.kArt=1;
  }
  async abre(base,signal,ruta=a=>new URL(a,base).href){
    const f=this.ficha;
    const s=!f.sondas?null:await trae(ruta(typeof f.sondas==='string'?f.sondas:f.sondas?.archivo||'sondas.bin'),'TFS1',signal).catch(e=>{if(signal?.aborted)throw e;return null});
    if(s)this.pon(new Sondas(s));
    if(this.nivel===0)return;
    const lado=this.nivel>1?1024:512;
    this.zonas=(f.reflejos||[]).map((d,i)=>new Zona(d,i));
    await Promise.all(this.zonas.map(async z=>{
      const d=z.d,uno=a=>a?pixeles(ruta(a),lado,signal).catch(()=>null):null;
      [z.dia,z.art]=await Promise.all([uno(d.archivo||d.archivo_dia),uno(d.archivo_art)]);
    }));
    this.zonas=this.zonas.filter(z=>z.dia||z.art);
  }
  get conReflejo(){return this.zonas.length>0||!!this.ajeno}
  pon(s){
    this.sondas=s;this.tex3=S.texture(s.textura());
    this.u.origen.value.set(s.origen[0],s.origen[1],s.paso[0],s.paso[1]);
    this.u.talla.value.set(s.nx,s.nz,s.nh*CAPAS,0);this.u.hay.value=1;
    this.mediana=s.medianaArt();
  }
  aperturaInterior(zona,x,y,z){
    if(zona?.brillo&&this.lejos<2)return limita(Math.sqrt(.075/zona.brillo),1,2.7);
    // En calidad económica no se cargan los panoramas. Conservamos su caja
    // de referencia para abrir el diafragma solo dentro de la nave, sin
    // sobreexponer la calle, el vestíbulo iluminado o la vista de maqueta.
    const areas=this.ficha.reflejos;
    if(this.zonas.length||!this.sondas||!Array.isArray(areas))return 1;
    const dentro=areas.some(({id,caja:b})=>b&& !/exterior|fuera|calle|plaza/.test(id)&&
      x>=b[0]&&x<=b[3]&&y>=b[1]&&y<=b[4]&&z>=b[2]&&z<=b[5]);
    if(!dentro)return 1;
    const s=this.sondas.media(x,y,z);
    if(!s?.valida)return 1;
    const luz=lum(s.dia)*this.u.kDia.value.y+lum(s.art)*this.kArt;
    if(!Number.isFinite(luz)||luz<.005)return 1;
    return limita(Math.sqrt(.29/luz),1,2.18);
  }
  zonaDe(x,y,z,nivel){
    let m=null;
    for(const q of this.zonas)if(q.dentro(x,y,z)&&(!m||q.volumen<m.volumen))m=q;
    if(m){this.lejos=0;return m}
    const abiertas=this.zonas.filter(q=>!q.b||/exterior|fuera|calle|plaza/.test(q.id));
    // Sin caja que lo contenga: la zona del mismo nivel más cercana, o el exterior.
    let mejor=null,dm=Infinity;
    for(const q of this.zonas){
      const b=q.b,d=b?Math.hypot(Math.max(b[0]-x,0,x-b[3]),Math.max(b[1]-y,0,y-b[4])*2,Math.max(b[2]-z,0,z-b[5])):Math.hypot(q.centro.x-x,q.centro.z-z)*.5+12;
      if(d<dm){dm=d;mejor=q}
    }
    this.lejos=dm;
    return dm<8?mejor:abiertas[0]||mejor;
  }
  // ---- hora del día -------------------------------------------------------
  // La iluminación del atlas se midió con los forjados intactos. Al
  // retirarlos para leer una planta cenital, entra un relleno difuso. En
  // vistas interiores la contribución adicional siempre vuelve a cero.
  seccion(profundidad){
    const anterior=this.apertura||0;
    this.apertura=profundidad==null?0:profundidad<-.31?1.12:.393;
    if(anterior!==this.apertura)this.u.rebote.value.addScalar(this.apertura-anterior);
  }
  // cielo: radiancia media; sol: irradiancia directa (las de la cadena de imagen).
  dia({elevation=.8,daylight=1,gold=0,cielo=null,sol=null}={}){
    const seno=Math.max(0,Math.sin(elevation));
    if(!cielo){                                             // sin cadena de imagen: las luces del visor, en su escala
      const n=1-daylight;
      sol=[2.35*daylight,(2.2-gold*.7)*daylight,(1.95-gold*1.15)*daylight];
      cielo=[.10*daylight+.05*gold*daylight+.004,.135*daylight+.006+.0*n,.19*daylight-.04*gold*daylight+.010];
    }
    // Sin la adaptación de exposición de la cadena HDR, conserva el detalle
    // de los materiales oscuros bajo marquesinas y contraluces de la nave.
    const sencilla=!this.cadena&&this.sondas&&!this.sondas.provisional;
    const e=this.ref,seR=Math.max(.05,Math.sin(e.elevacion)),b=.35,u=this.u,k=[0,1,2].map(c=>
      (Math.PI*cielo[c]+b*sol[c]*seno)/Math.max(1e-6,e.cielo[c]+b*e.sol[c]*seR)*this.unidad*(sencilla?2.16:1));
    if(sencilla)u.rebote.value.set(.059+.139*daylight,.064+.154*daylight,.078+.174*daylight);
    else u.rebote.value.setScalar(0);
    if(this.apertura)u.rebote.value.addScalar(this.apertura);
    u.kDia.value.set(...k);
    u.cielo.value.set(...cielo);
    u.suelo.value.set(...[0,1,2].map(c=>(cielo[c]+sol[c]*seno/Math.PI)*.24+.006));
    // La luz artificial se ajusta por la que llega al suelo: cada casa mide sus vatios a su manera.
    const objetivo=this.cadena?.42:sencilla?1.42:.62,m=this.ficha.luz?.nivel_art||this.mediana*this.unidad||.35*this.unidad;
    const a=this.kArt=objetivo/m*this.unidad*(this.ficha.luz?.k_art??1);
    u.kArt.value.set(a,a,sencilla?a*1.052:a);
    const noche=limita((.10-elevation)/.22,0,1);
    u.encendido.value=this.cadena?1:.92+.08*noche;
    const clave=[...k,a].map(v=>v.toPrecision(2)).join();
    const cambia=clave!==this.clave;this.clave=clave;this.sucias||=cambia;
    if(cambia)this.sondas?.mezcla(k,u.kArt.value.toArray());
    return cambia;
  }
  // Reflejos: mezcla de los dos panoramas a la hora de ahora y filtrado por rugosidad.
  // Una zona por cuadro, la de la cámara primero.
  filtra(r=this.renderer,todas=false){
    if(!r||!this.zonas.length)return false;
    if(this.sucias){for(const z of this.zonas)z.viejo=true;this.sucias=false}
    const cola=this.zonas.filter(z=>z.viejo).sort((a,b)=>(b===this.actual)-(a===this.actual));
    if(!cola.length)return false;
    for(const z of todas?cola:cola.slice(0,1)){
      this.mezcla(z);
      const g=this.gen||=new T.PMREMGenerator(r),antes=r.getRenderTarget(),mrt=r.getMRT(),ctx=r.contextNode;
      // Antes de una toma HDR hay dos adjuntos activos. El filtrado de la
      // sonda solo necesita el color, y su propio contexto de materiales.
      try{
        r.setMRT(null);r.contextNode=this.contextoPMREM||=S.context({});
        z.pm=g.fromEquirectangular(this.equi,z.pm);
      }finally{
        r.setRenderTarget(antes||null);r.setMRT(mrt);r.contextNode=ctx;
      }
      z.viejo=false;
      this.u.lod.value=z.pm.texture.mipmaps.length-1;
    }
    if(!this.actual)this.elige(this.zonas[0]);else this.elige(this.actual);
    return cola.length>1;
  }
  elige(z){this.actual=z;if(z?.pm)this.texEntorno=z.pm.texture}
  mezcla(z){
    const n=z.dia?.length||z.art.length,w=Math.sqrt(n/4*2),h=w/2;
    if(!this.equi||this.equi.image.width!==w){
      this.equi?.dispose();
      const t=this.equi=new T.DataTexture(new Uint16Array(w*h*4),w,h,T.RGBAFormat,T.HalfFloatType);
      t.mapping=T.EquirectangularReflectionMapping;t.minFilter=t.magFilter=T.LinearFilter;t.wrapS=T.RepeatWrapping;t.flipY=false;
    }
    const d=this.equi.image.data,{escala=1,escala_art=escala}=z.d,kd=this.u.kDia.value.toArray(),ka=this.u.kArt.value.toArray();
    const tabla=(e,k)=>Float32Array.from({length:256},(_,i)=>Math.pow(i/255,2.2)*e*k);
    const td=[0,1,2].map(c=>tabla(escala,kd[c])),ta=[0,1,2].map(c=>tabla(escala_art,ka[c]));
    let suma=0,peso=0;
    // El fichero viene de arriba abajo; la textura de datos, de abajo arriba.
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=(y*w+x)*4,o=((h-1-y)*w+x)*4;
      let l=0;
      for(let c=0;c<3;c++){const v=(z.dia?td[c][z.dia[i+c]]:0)+(z.art?ta[c][z.art[i+c]]:0);l+=v*[.2126,.7152,.0722][c];d[o+c]=media16(v)}
      d[o+3]=15360;
      const p=Math.sin(Math.PI*(y+.5)/h);suma+=Math.log(l+.002)*p;peso+=p;
    }
    this.equi.needsUpdate=true;
    // Media logarítmica de lo que se ve desde el centro de la sala: la usa el modo sin exposición automática.
    z.brillo=Math.exp(suma/peso);
  }
  // ---- nodos --------------------------------------------------------------
  // Dónde cae una altura: dos capas y su mezcla, siempre dentro del mismo piso.
  capa(y){
    const {vec4,float}=S,v=vec4(0,0,0,0).toVar();
    this.sondas.niveles.forEach((n,k)=>{
      const [y0,y1=y0,y2=y1]=n.y,[i0,i1=i0,i2=i1]=n.i;
      const f1=y1>y0?y.sub(y0).div(y1-y0).clamp(0,1):float(0),f2=y2>y1?y.sub(y1).div(y2-y1).clamp(0,1):float(0);
      const q=S.select(y.lessThan(y1),vec4(i0,i1,f1,0),vec4(i1,i2,f2,0));
      if(!k)v.assign(q);else v.assign(S.select(y.greaterThan(y0-1),q,v));
    });
    return v;
  }
  lector(p){
    const {int,mix}=S,u=this.u,c=this.capa(p.y).toConst();
    const g=p.xz.sub(u.origen.xy).div(u.origen.zw).toConst(),q=g.add(.5).div(u.talla.xy).toConst();
    const una=(h,k)=>this.tex3.sample(q).depth(int(h.mul(CAPAS).add(k))).level(0);
    const lee=k=>mix(una(c.x,k),una(c.y,k),c.z);
    // Fuera de la rejilla, a cielo abierto.
    const e=S.max(S.max(g.x.negate(),g.x.sub(u.talla.x.sub(1))),S.max(g.y.negate(),g.y.sub(u.talla.y.sub(1))));
    return {lee,una,c,fuera:S.smoothstep(.25,2.5,e).toConst()};
  }
  // Los mapas se hornearon bajo un cielo muy azul. En cubiertas y plazas, donde no llega
  // ningún rebote, ese azul tiñe el suelo entero: se templa solo donde domina.
  templa(E){
    const l=E.dot(S.vec3(.2126,.7152,.0722)).max(1e-5).toConst();
    E.assign(S.mix(E,S.vec3(.97,1,1.06).mul(l),S.smoothstep(.06,.5,E.z.sub(E.x).div(l)).mul(.8)));
  }
  abierto(n){return S.mix(this.u.suelo,this.u.cielo,n.y.mul(.5).add(.5)).mul(Math.PI)}
  // Irradiancia de las sondas en un punto y una dirección.
  deSondas(p,n){
    const {vec3,float}=S,u=this.u;
    if(!this.sondas)return this.abierto(n);
    const L=this.lector(p),w=n.mul(n).toConst(),s=vec3(0).toVar(),k=float(0).toVar();
    [[w.x,n.x,0],[w.y,n.y,2],[w.z,n.z,4]].forEach(([peso,v,i])=>{
      const D=L.lee(float(i).add(S.select(v.lessThan(0),float(1),float(0))).toConst()).toConst();
      s.addAssign(D.rgb.mul(peso));k.addAssign(D.a.mul(peso));
    });
    return S.mix(s.div(k.max(.004)),this.abierto(n),L.fuera);
  }
  dominante(p){const L=this.lector(p),d=L.una(S.select(L.c.z.greaterThan(.5),L.c.y,L.c.x),6).toConst();return d.xyz.div(d.a.max(.004)).mul(L.fuera.oneMinus())}
  // Reflejo de la zona, con corrección de caja: un suelo refleja lo que tiene encima, no
  // lo que se vería desde el centro del panorama.
  deReflejo(d,rug,caja){
    const {vec3,float}=S,r=float(rug).clamp(0,1);let v=d;
    if(caja){
      const P=posicionPlano(),a=caja.caja0.xyz,b=caja.caja1.xyz;
      const inv=vec3(1).div(S.select(d.abs().lessThan(vec3(1e-4)),vec3(1e-4),d)).toConst(),t=S.max(b.sub(P).mul(inv),a.sub(P).mul(inv)).toConst();
      const m=S.min(S.min(t.x,t.y),t.z).max(.05),en=S.step(vec3(-.6),P.sub(a)).mul(S.step(vec3(-.6),b.sub(P))).toConst();
      const h=P.add(d.mul(m)).sub(caja.centro.xyz);
      v=S.mix(d,h.normalize(),en.x.mul(en.y).mul(en.z).mul(caja.caja1.w)).normalize();
    }
    return this.entorno.sample(v).level(this.u.lod.mul(r).mul(float(2).sub(r))).rgb;
  }
  // Muestra un mapa de luz: B-spline cúbica con cuatro tomas, sin dientes en las sombras.
  mapa(t,q,cubica){
    if(!cubica)return S.pow(t.sample(q).level(0).rgb,S.vec3(2.2));
    const {vec2}=S,n=vec2(S.textureSize(t,0)).toConst(),p=q.mul(n).sub(.5).toConst(),i=p.floor().toConst(),f=p.sub(i).toConst();
    const f2=f.mul(f).toConst(),f3=f2.mul(f).toConst();
    const w0=f2.mul(3).sub(f3).sub(f.mul(3)).add(1).div(6),w1=f3.mul(3).sub(f2.mul(6)).add(4).div(6).toConst(),w3=f3.div(6).toConst();
    const g0=w0.add(w1).toConst(),g1=g0.oneMinus().toConst(),h0=i.sub(.5).add(w1.div(g0)).div(n).toConst(),h1=i.add(1.5).add(w3.div(g1.max(1e-4))).div(n).toConst();
    const s=(x,y,a,b)=>t.sample(vec2(x,y)).level(0).rgb.mul(a.mul(b));
    return S.pow(s(h0.x,h0.y,g0.x,g0.y).add(s(h1.x,h0.y,g1.x,g0.y)).add(s(h0.x,h1.y,g0.x,g1.y)).add(s(h1.x,h1.y,g1.x,g1.y)),S.vec3(2.2));
  }
  // Nodo de luz de un material de obra.
  nodo(material,taller){return new LuzObra(this,material,taller)}
  dispose(){
    this.sondas?.dispose();this.equi?.dispose();this.gen?.dispose();this.vacio.dispose();
    for(const z of this.zonas){z.pm?.dispose();z.dia=z.art=null}
  }
}

class LuzObra extends NodoDeLuz{
  static get type(){return 'LuzObraTenfe'}
  constructor(luz,material,taller){super();this._luz=luz;this._m=material;this._t=taller}
  setup(b){
    const {vec3,float,mix}=S,L=this._luz,m=this._m,{u:P,t,nivel}=this._t,p=m._p,r=m._r,u=L.u,alto=nivel>1;
    const n=S.normalWorld,g=S.normalViewGeometry.mul(S.faceDirection).transformDirection(S.cameraWorldMatrix).toConst(),X=posicionPlano();
    const E=vec3(0).toVar();
    if(p.luz){
      const q=S.uv(1).toConst();
      E.assign(L.mapa(t.dia,q,alto).mul(P.escalas.x).mul(u.kDia).add(L.mapa(t.art,q,alto).mul(P.escalas.y).mul(u.kArt)));
      // El mapa se horneó con la cara lisa: el relieve se recupera con la dirección de donde viene la luz.
      if(alto&&L.sondas){
        const d=L.dominante(X.add(g.mul(.4))).toConst();
        E.mulAssign(d.dot(n).add(1).max(.25).div(d.dot(g).add(1).max(.35)).clamp(.45,1.7));
      }
    }else E.assign(L.deSondas(X.add(g.mul(.35)),n));
    L.templa(E);
    E.addAssign(u.rebote.div(E.mul(1.7).add(1)));
    b.context.irradiance.addAssign(E);
    // Lo translúcido deja pasar la luz del otro lado.
    if(r.clase==='vidrio'&&r.transmite<.7)b.context.irradiance.addAssign(L.deSondas(X.sub(g.mul(.8)),g.negate()).mul(P.brillo2.x));
    const lu=c=>c.dot(vec3(.2126,.7152,.0722)),simple=E.div(Math.PI);
    b.context.lightingModel.indirectRadiance?.((d,rug)=>{
      if(!nivel)return simple;
      // Sin panoramas: lo que llega de esa dirección según las sondas. Borroso, pero con su cielo y su penumbra.
      if(!L.conReflejo)return L.sondas?mix(L.deSondas(X.add(g.mul(.5)),d).div(Math.PI),simple,S.smoothstep(.35,.9,float(rug))):simple;
      const c=L.deReflejo(d,rug,P).toConst();
      if(!alto)return c;
      // Ajuste local: el panorama se tomó en un punto; aquí puede haber más o menos luz.
      const medio=L.deReflejo(g,float(.98),null).mul(Math.PI),k=lu(E).div(lu(medio).max(1e-4)).clamp(.12,3);
      return c.mul(mix(float(1),k,S.smoothstep(.02,.55,float(rug)).mul(r.clase==='vidrio'?.35:.8)));
    },b);
  }
}

// ---------------------------------------------------------------------------
// Luz de sondas para todo lo demás de la escena: trenes, viajeros, plantas, maqueta.
// ---------------------------------------------------------------------------
class NodoLuzSondas extends NodoAnalitico{
  static get type(){return 'LuzSondasTenfe'}
  setup(b){
    const {vec3,float}=S,L=this.light.datos,n=S.normalWorld,X=posicionPlano();
    const E=L.deSondas(X.add(n.mul(.45)),n).toVar();
    E.addAssign(L.u.rebote.mul(.59).div(E.mul(1.7).add(1)));
    b.context.irradiance.addAssign(E);
    b.context.lightingModel.indirectRadiance?.((d,rug)=>{
      if(!L.nivel)return E.div(Math.PI);
      if(!L.conReflejo)return L.sondas?S.mix(L.deSondas(X.add(n.mul(.5)),d).div(Math.PI),E.div(Math.PI),S.smoothstep(.35,.9,float(rug))):E.div(Math.PI);
      const c=L.deReflejo(d,rug,null).toConst(),m=L.deReflejo(n,float(.98),null).mul(Math.PI),lu=v=>v.dot(vec3(.2126,.7152,.0722));
      return c.mul(S.mix(float(1),lu(E).div(lu(m).max(1e-4)).clamp(.12,3),S.smoothstep(.0,.5,float(rug)).mul(.75)));
    },b);
  }
}
export class LuzSondas extends LuzBase{
  constructor(datos){super(0xffffff,1);this.type='LuzSondasTenfe';this.isLuzSondasTenfe=true;this.datos=datos;this.name='Sondas de la estación'}
}
LuzSondas.prototype._lightNode=NodoLuzSondas;
