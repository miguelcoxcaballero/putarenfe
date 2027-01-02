// Luz ambiente con sitio: cada punto recibe el cielo que de verdad ve (claridad.js),
// el rebote del suelo y, donde no llega el día, la iluminación artificial. Los
// reflejos salen de una sonda que se captura en lo que se está mirando.
import {posicionPlano} from '../../estaciones/curva.js';
import {T,TSL,Luz,NodoLuz,Pase} from './nucleo.js';

let ClaseLuz=null;
function clase(){
  if(ClaseLuz)return ClaseLuz;
  const Nodo=NodoLuz();
  class NodoAmbiente extends Nodo{
    static get type(){return 'NodoAmbienteImagen'}
    setup(builder){
      const {vec3,vec4,float}=TSL,{cielo,claridad,sonda,u,salas,andenes}=this.light.datos,c=cielo.u;
      const n=TSL.normalWorld,p=posicionPlano();
      const s=(claridad?claridad.lee(p.add(n.mul(vec3(1.7,1.05,1.9)))):vec4(1,0,.5,0)).toVar();
      const abierto=s.x.clamp(0,1).toConst();
      const ve=TSL.max(s.x.mul(.5).add(s.yzw.dot(n)),s.x.mul(.1)).toConst();         // E/π de un cielo uniforme
      const color=TSL.mix(c.arriba,c.horizonte,TSL.smoothstep(.75,-.1,n.y).mul(.42)).toConst();
      // El cenit es azul puro. La luz que llega a las cosas va rebajada, como la vería una cámara:
      // sin esto las sombras del suelo parecían charcos de tinta.
      const suave=q=>TSL.mix(vec3(q.dot(vec3(.2126,.7152,.0722))).mul(vec3(.94,1,1.1)),q,.24);
      const E=suave(color).mul(ve).toVar();
      // Rebote del suelo exterior y de la propia luz que entra.
      E.addAssign(c.suelo.mul(n.y.mul(-.5).add(.5)).mul(abierto.mul(abierto)).mul(u.rebote));
      E.addAssign(suave(c.arriba).add(c.suelo.mul(.6)).mul(abierto).mul(abierto.oneMinus().mul(.55).add(.06)).mul(vec3(1.05,1,.93)));
      // Luminarias: donde el edificio tapa el cielo.
      let dentro=TSL.smoothstep(.93,.42,abierto).toConst();
      if(salas?.length){
        const q=p.add(n.mul(.55)).toConst();
        const lejos=cajas=>{
          const d=float(1e3).toVar();
          for(const {c,m,a} of cajas){
            const e=q.sub(vec3(...c)),g=a?vec3(e.x.mul(Math.cos(a)).sub(e.z.mul(Math.sin(a))),e.y,e.x.mul(Math.sin(a)).add(e.z.mul(Math.cos(a)))):e;
            d.assign(TSL.min(d,TSL.max(g.abs().sub(vec3(...m)),vec3(0)).length()));
          }
          return d;
        };
        const cerca=lejos(salas);
        dentro=TSL.max(dentro,TSL.smoothstep(.3,.02,cerca).mul(u.noche)).toConst();
        E.addAssign(u.lampara.mul(u.noche).mul(dentro.oneMinus()).mul(TSL.exp(cerca.mul(-.22))).mul(n.y.mul(.5).add(.5)).mul(.15));
        if(andenes?.length)E.addAssign(u.lampara.mul(u.noche).mul(dentro.oneMinus()).mul(TSL.exp(lejos(andenes).mul(-.55))).mul(n.y.mul(.4).add(.6)).mul(.34));
      }
      const reparto=TSL.mix(float(.52),float(1),n.y.mul(.5).add(.5));
      E.addAssign(u.lampara.mul(dentro).mul(reparto));
      // De noche, el alumbrado de la calle.
      E.addAssign(u.calle.mul(dentro.oneMinus()).mul(n.y.mul(.35).add(.65)));
      builder.context.irradiance.addAssign(E.mul(Math.PI));
      builder.context.lightingModel.indirectRadiance?.((d,rug)=>{
        const r=TSL.pmremTexture(sonda.textura,d,rug);
        const simple=color.mul(TSL.max(s.x.mul(.5).add(s.yzw.dot(d)),float(.05))).add(u.lampara.mul(dentro).mul(.6));
        return TSL.mix(simple,r,u.sonda);
      },builder);
    }
  }
  ClaseLuz=class LuzAmbiente extends Luz{
    constructor(datos){super(0xffffff,1);this.type='LuzAmbienteImagen';this.isLuzAmbienteImagen=true;this.datos=datos}
  };
  ClaseLuz.prototype._lightNode=NodoAmbiente;
  return ClaseLuz;
}
export function luzAmbiente(datos){return new (clase())(datos)}

const EJES=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]].map(v=>new T.Vector3(...v));
const UPS=[[0,1,0],[0,1,0],[0,0,-1],[0,0,1],[0,1,0],[0,1,0]].map(v=>new T.Vector3(...v));
export class Sonda{
  constructor(renderer,cielo,lado=128){
    this.renderer=renderer;this.lado=lado;
    const op={type:T.HalfFloatType,format:T.RGBAFormat,depthBuffer:true,minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false};
    this.caras=EJES.map(()=>{
      // Mismos adjuntos que la imagen principal: reutiliza todos los programas.
      const r=new T.RenderTarget(lado,lado,{...op,count:2,samples:0});
      r.textures[0].name='output';r.textures[1].name='superficie';
      r.depthTexture=new T.DepthTexture(lado,lado);r.depthTexture.type=T.FloatType;
      return r;
    });
    this.equi=new T.RenderTarget(lado*4,lado*2,{...op,depthBuffer:false});
    this.equi.texture.mapping=T.EquirectangularReflectionMapping;
    this.equi.texture.wrapS=T.RepeatWrapping;
    this.camara=new T.PerspectiveCamera(90,1,.12,4200);
    const {Fn,uv,vec2,vec3,vec4,texture}=TSL;
    // Dirección de cada texel del panorama, con el mismo convenio que equirectUV.
    const direccion=q=>{
      const a=q.x.sub(.5).mul(Math.PI*2),b=q.y.sub(.5).mul(Math.PI),c=TSL.cos(b);
      return vec3(c.mul(TSL.cos(a)),TSL.sin(b),c.mul(TSL.sin(a)));
    };
    this.paseCielo=new Pase(renderer,'sonda de cielo',Fn(()=>vec4(cielo.color(direccion(uv()),TSL.float(0)),1))());
    this.pase=new Pase(renderer,'sonda',Fn(()=>{
      const D=direccion(uv()).toConst(),s=vec4(0).toVar(),mejor=TSL.float(-1).toVar();
      EJES.forEach((f,i)=>{
        const F=vec3(...f.toArray()),U=vec3(...UPS[i].toArray()),R=vec3(...f.clone().cross(UPS[i]).toArray());
        const k=D.dot(F).toConst(),q=vec2(D.dot(R),D.dot(U).negate()).div(k.max(1e-4)).mul(.5).add(.5).clamp(.003,.997);
        const c=texture(this.caras[i].texture).sample(q).level(0);
        s.assign(TSL.select(k.greaterThan(mejor),c,s));mejor.assign(TSL.max(mejor,k));
      });
      return vec4(s.rgb.min(60),1);
    })());
    this.pm=null;this.cara=6;this.lugar=new T.Vector3(1e9,0,0);
    this.soloCielo();
  }
  // Provisional (y para las vistas aéreas): el cielo sin edificio.
  soloCielo(){this.paseCielo.dibuja(this.equi);this.filtra();this.cara=6}
  filtra(){
    this.renderer.setRenderTarget(null);
    const g=this.gen||=(this.renderer.getPMREMGenerator?.()||new T.PMREMGenerator(this.renderer));
    // Siempre el mismo destino: los materiales no se recompilan al cambiarlo.
    this.pm=g.fromEquirectangular(this.equi.texture,this.pm);
    this.textura=this.pm.texture;
  }
  pide(p){this.lugar.copy(p);this.cara=0}
  get ocupada(){return this.cara<6}
  // Dibuja una cara; al completar las seis, filtra el mapa de reflejos.
  avanza(dibuja){
    if(this.cara>=6)return false;
    const c=this.camara,i=this.cara++;
    c.position.copy(this.lugar);c.up.copy(UPS[i]);
    c.lookAt(this.lugar.x+EJES[i].x,this.lugar.y+EJES[i].y,this.lugar.z+EJES[i].z);
    c.updateMatrixWorld();c.coordinateSystem=this.renderer.coordinateSystem;c.updateProjectionMatrix();
    dibuja(c,this.caras[i]);
    if(this.cara<6)return true;
    this.pase.dibuja(this.equi);
    this.filtra();
    return false;
  }
  dispose(){for(const r of this.caras){r.depthTexture?.dispose();r.dispose()}this.equi.dispose();this.pm?.dispose();this.pase.dispose();this.paseCielo.dispose()}
}
