// Sombra del sol en tres anillos alrededor de lo que se mira: milimétrica cerca y
// amplia lejos. Cada mapa se redibuja solo cuando hace falta (cambia el encuadre, el
// sol o pasa un tren) y su origen se ajusta al texel, así que no tiembla. La
// penumbra crece con la distancia al objeto que tapa el sol, como en la realidad.
import {T,TSL,NodoSombra,NodoSombraBase,limita} from './nucleo.js';

const _a=new T.Vector3(),_b=new T.Vector3(),_c=new T.Vector3(),_m=new T.Matrix4(),_i=new T.Matrix4();
const ARRIBA=new T.Vector3(0,1,0);

let Anillos=null;
function clases(){
  if(Anillos)return Anillos;
  const Sombra=NodoSombra(),Base=NodoSombraBase();
  // Mapa propio: profundidad sin comparación por hardware, para poder medir la
  // distancia al obstáculo además de decidir luz o sombra.
  class Mapa extends Sombra{
    static get type(){return 'MapaSombraImagen'}
    setupRenderTarget(shadow,builder){
      const r=super.setupRenderTarget(shadow,builder);
      r.depthTexture.compareFunction=null;r.depthTexture.type=T.FloatType;
      return r;
    }
    setupShadow(builder){
      const n=super.setupShadow(builder),d=this.shadowMap.depthTexture;
      d.minFilter=d.magFilter=T.NearestFilter;
      return n;
    }
  }
  Anillos=class extends Base{
    static get type(){return 'SombraAnillos'}
    constructor(luz,datos){super(luz);this.datos=datos;this.nodos=datos.luces.map(l=>new Mapa(l,l.shadow))}
    setup(builder){
      const {Fn,If,float,vec4}=TSL,{luces,radios,centros}=this.datos;
      return Fn(()=>{
        this.setupShadowPosition(builder);
        const v=float(1).toVar('sombraSol'),p=TSL.positionWorld;
        const n=this.nodos;
        const dist=i=>{const d=p.sub(centros[i]).toConst();return d.sub(this.datos.eje.mul(d.dot(this.datos.eje))).length().div(radios[i])};
        const r0=dist(0).toConst(),r1=dist(1).toConst();
        If(r0.lessThan(.97),()=>{v.assign(n[0])}).ElseIf(r1.lessThan(.97),()=>{v.assign(n[1])}).Else(()=>{v.assign(n[2])});
        return v;
      })();
    }
    dispose(){for(const n of this.nodos)n.dispose();super.dispose()}
  };
  return Anillos;
}

export class SombraSol{
  constructor(luz,{tam=2048,muestras=12,buscas=7,ruido}){
    const {uniform,texture,Fn,float,vec2}=TSL;
    this.luz=luz;this.eje=new T.Vector3(0,1,0);
    this.u={eje:uniform(this.eje),angulo:uniform(.0075),muestras:uniform(muestras),fase:ruido,activa:uniform(1)};
    this.radio=[14,70,420];this.centro=[0,1,2].map(()=>new T.Vector3(1e9,0,0));
    this.luces=[];this.radios=[];this.centros=[];
    for(let i=0;i<3;i++){
      const l=new T.Object3D();l.target=new T.Object3D();l.castShadow=true;l.name='Sol · anillo '+i;
      l.isLight=true;l.color=luz.color;
      const s=l.shadow=luz.shadow.clone();
      s.mapSize=new T.Vector2(tam,tam);s.autoUpdate=false;s.needsUpdate=true;s.bias=0;s.normalBias=0;s.intensity=1;
      s.camera=new T.OrthographicCamera(-1,1,1,-1,.1,100);
      const rr=uniform(this.radio[i]),fondo=uniform(100),grano=uniform(.01);
      s._propios={rr,fondo,grano};
      this.radios.push(rr);this.centros.push(uniform(this.centro[i]));
      // Filtro con penumbra variable. shadowCoord.z crece al alejarse del sol.
      s.filterNode=Fn(({depthTexture,shadowCoord})=>{
        const D=texture(depthTexture),c=shadowCoord.toConst();
        const giro=this.u.fase().mul(6.2831853).toConst();
        const cs=TSL.cos(giro).toConst(),sn=TSL.sin(giro).toConst();
        const disco=(k,n)=>{                                // espiral de Vogel girada
          const r=Math.sqrt((k+.5)/n),a=k*2.39996323,x=r*Math.cos(a),y=r*Math.sin(a);
          return vec2(cs.mul(x).sub(sn.mul(y)),sn.mul(x).add(cs.mul(y)));
        };
        const tx=float(1/tam),porMetro=rr.mul(2).reciprocal();
        // La búsqueda abarca la penumbra de un obstáculo a 14 m.
        const busca=this.u.angulo.mul(14).mul(porMetro).max(tx.mul(2)).toConst();
        const z=c.z.toConst(),suma=float(0).toVar(),cuenta=float(0).toVar();
        for(let k=0;k<buscas;k++){
          const d=D.sample(c.xy.add(disco(k,buscas).mul(busca))).level(0).r.toConst();
          const tapa=TSL.step(d,z.sub(busca.mul(rr).mul(.6).div(fondo)));
          suma.addAssign(d.mul(tapa));cuenta.addAssign(tapa);
        }
        const hueco=z.sub(suma.div(cuenta.max(1))).mul(fondo).max(0);
        const pen=TSL.select(cuenta.greaterThan(.5),hueco.mul(this.u.angulo),float(0)).mul(porMetro).max(tx.mul(1.1)).min(busca.mul(1.4)).toConst();
        const luz=float(0).toVar();
        for(let k=0;k<muestras;k++){
          const o=disco(k,muestras).mul(pen).toConst();
          const d=D.sample(c.xy.add(o)).level(0).r;
          luz.addAssign(TSL.step(z.sub(o.length().mul(rr).mul(1.3).div(fondo)),d));
        }
        return luz.div(muestras);
      });
      this.luces.push(l);
    }
    const Clase=clases();
    this.nodo=new Clase(luz,{luces:this.luces,radios:this.radios,centros:this.centros,eje:this.u.eje});
    luz.shadow.shadowNode=this.nodo;
    this.clave='';
  }
  // Coloca los anillos. `foco` es lo que se mira; `alcance`, cuánto se ve.
  encuadra(sol,foco,ojo,alcance,extension){
    this.eje.copy(sol);
    const radios=[limita(alcance*.62,9,34),limita(alcance*1.9,46,190),extension];
    const clave=sol.toArray().map(v=>v.toFixed(3)).join();
    const cambiaSol=clave!==this.clave;this.clave=clave;
    for(let i=0;i<3;i++){
      const l=this.luces[i],s=l.shadow,q=s._propios;
      // El radio va a saltos para no redibujar con cada paso de la rueda.
      const r=i===2?radios[2]:Math.pow(1.35,Math.ceil(Math.log(radios[i])/Math.log(1.35)));
      _a.copy(foco);if(i===0&&alcance<60)_a.lerp(ojo,.35);
      if(i===2)_a.copy(this.medio||foco);
      const lejos=_b.copy(_a).sub(this.centro[i]).addScaledVector(sol,-_b.dot(sol)).length();
      if(!cambiaSol&&Math.abs(r-this.radio[i])<.01&&lejos<r*(i?.3:.22))continue;
      this.radio[i]=r;
      // Ajuste al texel en el plano del mapa.
      const txl=2*r/s.mapSize.x*4;
      _m.lookAt(sol,_c.set(0,0,0),Math.abs(sol.y)>.985?_b.set(1,0,0):ARRIBA);_i.copy(_m).invert();
      _a.applyMatrix4(_i);_a.x=Math.round(_a.x/txl)*txl;_a.y=Math.round(_a.y/txl)*txl;_a.applyMatrix4(_m);
      this.centro[i].copy(_a);
      const atras=i===2?r*1.15:Math.min(260,60+r);
      l.position.copy(_a).addScaledVector(sol,atras);l.target.position.copy(_a);
      l.up?.copy(Math.abs(sol.y)>.985?_b.set(1,0,0):ARRIBA);
      l.updateMatrixWorld();l.target.updateMatrixWorld();
      Object.assign(s.camera,{left:-r,right:r,top:r,bottom:-r,near:.1,far:atras*2});
      s.camera.up.copy(Math.abs(sol.y)>.985?_b.set(1,0,0):ARRIBA);
      s.camera.updateProjectionMatrix();
      q.rr.value=r;q.fondo.value=atras*2-.1;
      s.normalBias=2*r/s.mapSize.x*1.35+.004;
      s.bias=-(.012+2*r/s.mapSize.x*.55)/(atras*2);
      s.needsUpdate=true;
    }
  }
  // Sol directo en un punto cualquiera (una toma), para los haces. Solo vale
  // después de haber dibujado la escena una vez: antes no hay mapas.
  punto(X){
    const {texture,vec3,vec4,uniform,float}=TSL;
    const toma=i=>{
      const s=this.luces[i].shadow,D=texture(s.map.depthTexture),c=(s._mat||=uniform(s.matrix)).mul(vec4(X,1)).toConst();
      return TSL.step(c.z.sub(.0008),D.sample(TSL.vec2(c.x,c.y.oneMinus())).level(0).r);
    };
    const d=X.sub(this.centros[1]).toConst(),r=d.sub(this.u.eje.mul(d.dot(this.u.eje))).length().div(this.radios[1]);
    return TSL.select(r.lessThan(.97),toma(1),toma(2));
  }
  get lista(){return this.luces.every(l=>!!l.shadow.map?.depthTexture)}
  refresca(i=null){for(const [k,l] of this.luces.entries())if(i===null||k===i)l.shadow.needsUpdate=true}
  dispose(){this.nodo.dispose();for(const l of this.luces)l.shadow.dispose()}
}
