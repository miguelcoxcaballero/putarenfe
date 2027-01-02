// Viajeros de las estaciones. Mismo contrato que `Crowd` de estaciones/people.js:
//   const crowd = new Crowd(layout, look, {fleet, options}?);
//   crowd.group · crowd.people · crowd.level · crowd.refresh(tiempo, posiciónDeCámara, forzar, cámara?)
// Lo que va con «?» es optativo: sin `fleet` nadie sube a los trenes y sin cámara no se
// descarta a quien queda fuera de plano. Si el navegador no puede, pinta la multitud de siempre.
import {ajusta,ladoGente} from '../memoria.js';
import * as T from '../../estaciones/vendor/three.js';
import {respira} from '../turno.js';
import {medir,hornear,GESTO} from './animacion.js';
import {CAPAS,cargarModelos,detector,terminal,gorra,Lote,mallaSombra,texturaMovimiento,aMedia,crearMateriales,compatible} from './malla.js';
import {Vestuario} from './reparto.js';
import {Conducta,afluencia} from './conducta.js';
import {Crowd as Sencilla} from '../../estaciones/people.js';

const {hypot,tan,PI,max,min,abs}=Math;
let modelos;                                     // una sola lectura para todas las estaciones


export class Crowd{
  constructor(layout,look,{fleet=null,options={},densidad=1,sombras,Reserva=Sencilla,decks,benches,inclines,walkways,levels,rows}={}){
    this.layout=layout;this.look=look;this.fleet=fleet;this.options=options;this.Reserva=Reserva;
    this.decks=decks;this.benches=benches;this.inclines=inclines;this.walkways=walkways;this.levels=levels;this.rows=rows;
    this.densidad=densidad;this.sombras=sombras??look.detailed;
    this.group=new T.Group();this.group.name='Viajeros';
    this.actual=[];this.people=[];this.level=null;this.last=-1e6;this.E={x:0,y:0,z:0,yaw:0,f0:0,f1:0,m:0,v:1};
    this.cuenta={personas:0,triangulos:0,llamadas:0};
    this.tronco=new T.Frustum();this.esfera=new T.Sphere();this.mat=new T.Matrix4();
    this.umbrales=look.software?[.42,.15,.012]:look.detailed?[.155,.050,.0036]:[.26,.075,.0055];
    this.tope=look.software?4:look.detailed?30:10;this.ajuste=1;
    this.listo=this.preparar().catch(e=>{console.warn('Viajeros: vuelvo a las figuras sencillas.',e?.message||e);this.respaldo()});
    look.pending?.push(this.listo);
  }
  respaldo(){
    if(this.cerrada||!this.Reserva||this.reserva)return;
    this.reserva=new this.Reserva(this.layout,this.look);this.group.add(this.reserva.group);
    this.people=this.reserva.people;this.look.invalidate?.();
  }
  async preparar(){
    if(!compatible())throw Error('faltan TSL o DecompressionStream');
    const {look}=this,cargador=new T.TextureLoader(),tex=(n,srgb)=>new Promise((ok,mal)=>cargador.load(new URL('./'+n,import.meta.url).href,t=>{
      t.colorSpace=srgb?T.SRGBColorSpace:'';ajusta(t,ladoGente());t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.anisotropy=look.detailed?4:1;ok(t)},undefined,()=>mal(Error('textura '+n))));
    const detalle=!look.software;
    let m,color,relieve;
    [m,color,relieve]=await Promise.all([modelos||(modelos=cargarModelos().catch(e=>{modelos=null;throw e})),tex('viajeros-color.webp',true),detalle?tex('viajeros-relieve.jpg',false):null]);
    if(this.cerrada){color.dispose();relieve?.dispose();return}
    this.modelos=m;
    // Movimiento: cada cuerpo tarda unos milisegundos; se reparte para no congelar la página.
    const a=this.mov=texturaMovimiento(m.cuerpos.length);
    for(const [i,c] of m.cuerpos.entries()){
      if(!c.med){c.med=Object.assign(medir(c.juntas,c.fin),{espalda:c.espalda,busto:c.busto,flanco:c.flanco});c.kp=c.med.kp}
      hornear(c.med,a.d,a.w,i*56);
      await respira();if(this.cerrada)return;
    }
    aMedia(a.d,a.q);a.d=null;a.t.needsUpdate=true;
    const mats=this.materiales=crearMateriales({movimiento:a.t,color,relieve,detalle});
    this.texturas=[a.t,color,relieve];
    mats.cuerpo.addEventListener('dispose',()=>{for(const x of this.texturas)x?.dispose();this.cerrada=true});
    const lote=(n,q,s)=>{const l=new Lote(n,q,mats.cuerpo,s&&this.sombras);this.group.add(l.malla);return l};
    this.cuerpos=m.cuerpos.map(c=>c.niveles.map((q,i)=>lote('Viajeros · '+c.nombre+' '+i,q,i<2)));
    // El contorno suave, solo para quien se ve con cierto tamaño.
    this.contornos=look.software?null:m.cuerpos.map(c=>c.niveles.slice(0,2).map((q,i)=>{
      const l=new Lote('Viajeros · '+c.nombre+' contorno '+i,q,mats.cuerpo.userData.borde,false,CAPAS);l.malla.renderOrder=-1;this.group.add(l.malla);return l}));
    this.atrezo=Object.fromEntries(m.atrezo.map(c=>[c.nombre,c.niveles.map((q,i)=>lote('Viajeros · '+c.nombre+' '+i,q,i<2))]));
    this.atrezo.detector=[lote('Detector manual',detector(),true)];
    this.atrezo.terminal=[lote('Lector de billetes',terminal(),false)];
    this.gorras=new Map(m.cuerpos.flatMap((c,i)=>/^(azafata|ejecutivo)$/.test(c.nombre)?[[i,lote('Gorra · '+c.nombre,gorra(c),this.sombras)]]:[]));
    this.contacto=new Lote('Viajeros · contacto',mallaSombra(),mats.sombra,false);
    this.contacto.malla.receiveShadow=false;this.contacto.malla.renderOrder=2;this.group.add(this.contacto.malla);
    this.lotes=[...this.cuerpos.flat(),...(this.contornos||[]).flat(),...Object.values(this.atrezo).flat(),...this.gorras.values(),this.contacto];
    this.replan();
  }
  posiciones(){return this.reserva?.posiciones()||this.actual}
  replan(){
    this.actual.length=0;
    if(this.reserva){this.reserva.replan();this.people=this.reserva.people;return}
    if(!this.lotes)return;
    const {look,modelos:m}=this;
    this.conducta=new Conducta(this.layout,new Vestuario(m,this.options.date),look.detailed,this.fleet,this.decks,this.benches,this.inclines,this.walkways,
      {levels:this.levels,rows:this.rows,densidad:this.densidad});
    this.people=[...this.conducta.gente,...this.conducta.tren];
    this.deprisa=true;
    this.last=-1e6;look.invalidate?.();
  }
  // Cambio de hora o de fecha sin rehacer la estación.
  actualizar(options,rows){
    this.options={...this.options,...options};
    if(rows){this.rows=rows;this.conducta?.viajeros?.cambia(rows,this.options.date)}
  }
  // Los itinerarios se escriben a ratos sueltos, unos minutos antes de hacer falta. Solo al entrar
  // en la estación o al saltar de hora se les da más tiempo por cuadro, hasta ponerse al día.
  planifica(){
    const q=this.conducta.viajeros,m=this.fleet?.minute;if(!q||!Number.isFinite(m))return;
    // Los muebles de la estación llegan un poco después que el edificio, y por ellos no se pasa:
    // se espera a que estén todos, y si aparece alguno más tarde se rehacen los caminos.
    const n=this.conducta.rutas.muebles,t=performance.now(),cuadro=min(900,t-(this.antes??t));this.antes=t;
    if(n!==this.muebles){const nuevo=this.muebles!==undefined;this.muebles=n;this.quietos=t;if(nuevo&&q.gente.length)this.rehacer=true}
    if(t-this.quietos<450){this.look.invalidate?.();return}
    if(this.rehacer){this.rehacer=false;this.replan();return}
    if(abs(m-(this.minuto??m))>3)this.deprisa=true;
    this.minuto=m;
    // Donde se pintan pocos cuadros, la parte de cada uno crece con lo que dura: así no tarda de más.
    if(q.avanza(m,this.deprisa?max(this.look.detailed?24:12,cuadro*.3):this.look.detailed?2.5:1.5))this.deprisa=false;
    else if(this.deprisa){this.look.invalidate?.();this.apura()}
  }
  // Mientras se pone al día aprovecha también los huecos entre cuadros: en un móvil, o cuando quien
  // va justa es la gráfica, casi todo el tiempo libre está ahí.
  apura(){
    if(this.apurando)return;this.apurando=true;
    const libre=globalThis.requestIdleCallback,sigue=()=>libre?libre(paso,{timeout:120}):setTimeout(paso,1);
    const paso=d=>{
      const q=this.conducta?.viajeros,m=this.fleet?.minute;
      if(this.cerrada||!this.deprisa||this.rehacer||!q||!Number.isFinite(m)){this.apurando=false;return}
      if(q.avanza(m,d?max(5,min(24,d.timeRemaining())):9)){this.deprisa=this.apurando=false;this.look.invalidate?.();return}
      sigue();
    };
    sigue();
  }
  dispose(){this.cerrada=true;this.materiales?.cuerpo.dispose();this.materiales?.sombra.dispose()}
  refresh(tiempo,ojo,forzar=false,camara=null){
    if(this.reserva){this.reserva.level=this.level;return this.reserva.refresh(tiempo,ojo,forzar)}
    if(!this.conducta||!forzar&&tiempo-this.last<(this.look.detailed?.024:.09)&&tiempo>=this.last)return false;
    this.last=tiempo;
    this.planifica();this.conducta.trenes();
    const {E,umbrales:U,ajuste:K,cuerpos,atrezo,esfera,tronco}=this,cuanta=afluencia(this.options.minute)*this.densidad;
    const plano=camara?.isPerspectiveCamera?2*tan(camara.fov*PI/360)/(camara.zoom||1):.83;
    if(camara){this.mat.multiplyMatrices(camara.projectionMatrix,camara.matrixWorldInverse);tronco.setFromProjectionMatrix(this.mat,camara.coordinateSystem,camara.reversedDepth)}
    this.actual.length=0;
    let vistos=0,cerca=0;
    const ahora=this.conducta.ahora,viajeros=this.conducta.viajeros?.gente||[],fijos=this.people.length;
    for(let i=fijos+viajeros.length-1;i>=0;i--){
      const p=i<fijos?this.people[i]:viajeros[i-fijos];
      if(p.itinerario){if(ahora<p.t0||ahora>=p.t1)continue}
      else if(p.umbral>cuanta||this.level&&p.y>=this.level.y+.015)continue;
      if(!this.conducta.estado(p,tiempo,E)||this.level&&p.itinerario&&E.y>=this.level.y+.35)continue;
      if(this.level&&E.y>this.level.y+2.2)continue;
      const pos=p.posicion||={};
      pos.x=E.x;pos.y=E.y;pos.z=E.z;
      if(p.control){
        pos.canal=p.control.id;pos.maleta=!!p.maleta;
        pos.progreso=((p.itinerario?ahora-p.t0:(tiempo+p.desfase)%p.g.T)-p.control.inicio)/p.control.tiempo;
      }
      this.actual.push(pos);
      const d=max(.3,hypot(E.x-ojo.x,E.y+.9-ojo.y,E.z-ojo.z)),h=1.72*p.escala/(d*plano);
      if(h<U[2]||d>(this.maxDistance||900))continue;
      // A pie, quien queda pegado a la cara no tapa la vista.
      if(d<1.9&&abs(ojo.y-E.y-.9)<1.2&&hypot(E.x-ojo.x,E.z-ojo.z)<1.2)continue;
      if(camara){
        esfera.center.set(E.x,E.y+.9,E.z);esfera.radius=this.sombras&&h>.05?3.2:1.5;
        if(!tronco.intersectsSphere(esfera))continue;
      }
      const n=h>U[0]*K?0:h>U[1]*K?1:2;
      if(!n)cerca++;
      vistos++;
      cuerpos[p.i][n].poner(E,p,p.acento,p.marcas);
      if(n<2&&h>.07&&!this.enCapa)this.contornos?.[p.i][n].poner(E,p,p.acento,p.marcas);
      if(p.maleta&&E.equipaje)atrezo[p.maleta][n].poner(E,p,p.tMaleta,0);
      if(p.mochila)atrezo.mochila[n].poner(E,p,p.tBolsa,0);
      if(p.bolso)atrezo.bolso[n].poner(E,p,p.tBolsa,0);
      if(p.silla)atrezo.silla[n].poner(E,p,p.acento,0);
      if(p.carrito)atrezo.carrito[n].poner(E,p,p.acento,0);
      if(n<2){
        if(p.detector)atrezo.detector[0].poner(E,p,0xf3b332,0);
        if(p.terminal&&E.gesto==='escanear')atrezo.terminal[0].poner(E,p,0x8fe3f2,0);
        if(p.gorra)this.gorras.get(p.i)?.poner(E,{...p,abrigo:p.tGorra},p.acento,0);
        if(p.baston)atrezo.baston[n].poner(E,p,p.acento,0);
        else if(E.gesto==='movil'||E.gesto==='movilSentado')atrezo.movil[n].poner(E,p,p.acento,0);
        if(h>.035)this.contacto.poner(E,p,0,0);
      }
    }
    // Si se juntan demasiados en primer plano, el detalle máximo se reserva a los más cercanos.
    this.ajuste=cerca>this.tope?min(4,K*1.12):max(1,K*(cerca<this.tope*.8?.96:1));
    const c=this.cuenta;c.personas=vistos;c.triangulos=0;c.llamadas=0;
    for(const l of this.lotes){const n=l.cerrar();if(n){c.llamadas++;c.triangulos+=n*l.tri}}
    return true;
  }
}
export {GESTO,afluencia};
