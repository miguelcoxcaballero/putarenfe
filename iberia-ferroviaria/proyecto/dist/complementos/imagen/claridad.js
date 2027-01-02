// Claridad: cuánto cielo ve cada punto de la estación. Se dibuja el edificio en
// profundidad desde un puñado de direcciones del cielo y se acumula, celda a celda,
// en una rejilla 3D (armónicos esféricos de orden 1). Con eso la luz natural entra
// por fachadas y lucernarios y se apaga hacia el fondo de los vestíbulos.
//
// La rejilla va en un atlas 2D porque así vale igual en WebGL2 que en WebGPU.
import {T,TSL,Pase,NodoSombra,limita} from './nucleo.js';

const _m=new T.Matrix4(),_v=new T.Vector3();

export class Claridad{
  constructor(renderer,scene,caja,{direcciones=28,mapa=1024}={}){
    this.renderer=renderer;this.scene=scene;
    const {uniform,texture,vec2,vec3,vec4,float,Fn,ivec2,uv}=TSL;
    const lado=caja.max.clone().sub(caja.min);
    const nx=limita(Math.ceil(lado.x/3.6),12,144),nz=limita(Math.ceil(lado.z/4.2),12,208),ny=limita(Math.ceil(lado.y/2.3),6,16);
    const cols=Math.max(1,Math.min(ny,Math.floor(2048/nx))),filas=Math.ceil(ny/cols);
    this.n=[nx,ny,nz];this.caja=caja;
    const rt=()=>new T.RenderTarget(nx*cols,nz*filas,{type:T.HalfFloatType,format:T.RGBAFormat,depthBuffer:false,
      minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false});
    this.acum=rt();this.final=rt();
    this.mapa=new T.RenderTarget(mapa,mapa,{depthBuffer:true,count:1,type:T.UnsignedByteType});
    this.mapa.depthTexture=new T.DepthTexture(mapa,mapa);
    this.camara=new T.OrthographicCamera(-1,1,1,-1,.1,10);
    this.u={
      min:uniform(caja.min.clone()),lado:uniform(lado),matriz:uniform(new T.Matrix4()),
      dir:uniform(new T.Vector3()),peso:uniform(1),sol:uniform(0),mezcla:uniform(1)
    };
    const u=this.u,N=vec3(nx,ny,nz),total=vec2(nx*cols,nz*filas);
    const prof=texture(this.mapa.depthTexture);
    // Acumula una dirección: ¿ve la celda esa porción de cielo?
    const nodo=Fn(()=>{
      const t=uv().mul(total).floor().toConst();
      const celda=vec2(t.x.mod(nx),t.y.mod(nz)).toConst();
      const capa=t.y.div(nz).floor().mul(cols).add(t.x.div(nx).floor()).toConst();
      const p=u.min.add(u.lado.mul(vec3(celda.x.add(.5),capa.add(.5),celda.y.add(.5)).div(N))).toConst();
      const s=TSL.float(0).toVar();
      // Cuatro muestras repartidas por la celda: bordes suaves sin más pasadas.
      for(const [a,b,c] of [[-.3,-.2,.25],[.3,.2,-.25],[-.2,.3,.3],[.2,-.3,-.3]]){
        const q=p.add(u.lado.div(N).mul(vec3(a,b,c)));
        const cl=u.matriz.mul(vec4(q,1)).toConst();
        const w=vec3(cl.x,cl.y.oneMinus(),cl.z);
        s.addAssign(TSL.step(w.z,prof.sample(w.xy).level(0).r.add(.0006)));
      }
      const v=s.mul(.25).mul(u.peso);
      return vec4(v,v.mul(u.dir));
    })();
    this.paseAcum=new Pase(renderer,'claridad',nodo,{suma:true});
    // Copia suavizada (3×3 en planta) al atlas que leen los materiales.
    const A=texture(this.acum.texture);
    this.paseFinal=new Pase(renderer,'claridad lista',Fn(()=>{
      const t=uv().mul(total).floor().toConst(),base=vec2(t.x.div(nx).floor().mul(nx),t.y.div(nz).floor().mul(nz)).toConst();
      const s=vec4(0).toVar(),k=float(0).toVar();
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        const w=(i?.55:1)*(j?.55:1),c=t.sub(base).add(vec2(i,j)).clamp(vec2(0),vec2(nx-1,nz-1)).add(base).add(.5).div(total);
        s.addAssign(A.sample(c).level(0).mul(w));k.addAssign(w);
      }
      return s.div(k);
    })());
    // Lectura con interpolación en las tres direcciones (dos consultas).
    const F=texture(this.final.texture);
    this.lee=Fn(([p])=>{
      const g=p.sub(u.min).div(u.lado).toConst(),h=g.mul(N).sub(.5).toConst();
      const xz=h.xz.clamp(vec2(0),vec2(nx-1,nz-1)).add(.5).toConst();
      const y=h.y.clamp(0,ny-1.001).toConst(),y0=y.floor().toConst(),f=y.sub(y0);
      const at=k=>F.sample(xz.add(vec2(k.mod(cols).mul(nx),k.div(cols).floor().mul(nz))).div(total)).level(0);
      const v=TSL.mix(at(y0),at(y0.add(1)),f).toVar();
      // Fuera de la caja, cielo abierto; también mientras se calcula.
      const e=TSL.max(TSL.max(g.x.negate(),g.x.sub(1)).mul(u.lado.x),TSL.max(g.z.negate(),g.z.sub(1)).mul(u.lado.z)).max(g.y.sub(1).mul(u.lado.y));
      return TSL.mix(v,vec4(1,0,.5,0),TSL.max(TSL.smoothstep(-2,8,e),u.mezcla.oneMinus()));
    },{p:'vec3',return:'vec4'});
    // Direcciones en espiral sobre la semiesfera, uniformes en ángulo sólido.
    this.dirs=[];
    for(let i=0;i<direcciones;i++){
      const y=(i+.5)/direcciones,a=i*2.399963,r=Math.sqrt(1-y*y);
      this.dirs.push(new T.Vector3(Math.cos(a)*r,Math.max(y,.06),Math.sin(a)*r).normalize());
    }
    // Orden repartido: los resultados parciales ya son razonables.
    this.orden=[...this.dirs.keys()].sort((a,b)=>(a*7%direcciones)-(b*7%direcciones));
    this.paso=0;this.lista=false;this.u.mezcla.value=0;
    const mat=this.material=new T.NodeMaterial();
    mat.colorNode=vec4(1);mat.name='Claridad · profundidad';mat.side=T.DoubleSide;mat.fog=false;mat.lights=false;mat.isShadowPassMaterial=true;
    this.filtro=(objeto,escena,camara,geo,material,grupo,luces,recorte,pase)=>{
      if(objeto.castShadow===true)renderer.renderObject(objeto,escena,camara,geo,material,grupo,luces,recorte,pase);
    };
  }
  reinicia(){this.paso=0;this.lista=false}
  coloca(d){
    const c=this.camara,centro=this.caja.getCenter(_v),r=this.caja.max.distanceTo(this.caja.min)*.5+3;
    c.position.copy(centro).addScaledVector(d,r+5);c.up.set(Math.abs(d.y)>.97?1:0,Math.abs(d.y)>.97?0:1,0);
    c.lookAt(centro);
    c.updateMatrixWorld();
    // Encaja el rectángulo a la caja vista desde esa dirección.
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,z0=1e9,z1=-1e9;
    for(let i=0;i<8;i++){
      const q=new T.Vector3(i&1?this.caja.max.x:this.caja.min.x,i&2?this.caja.max.y:this.caja.min.y,i&4?this.caja.max.z:this.caja.min.z).applyMatrix4(c.matrixWorldInverse);
      x0=Math.min(x0,q.x);x1=Math.max(x1,q.x);y0=Math.min(y0,q.y);y1=Math.max(y1,q.y);z0=Math.min(z0,-q.z);z1=Math.max(z1,-q.z);
    }
    Object.assign(c,{left:x0,right:x1,bottom:y0,top:y1,near:Math.max(.05,z0-30),far:z1+2});
    c.coordinateSystem=this.renderer.coordinateSystem;c.updateProjectionMatrix();
    _m.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);
    // De coordenadas normalizadas a [0,1]; la profundidad depende del motor.
    const gl=this.renderer.coordinateSystem===T.WebGLCoordinateSystem||this.renderer.coordinateSystem===2000;
    const b=new T.Matrix4().set(.5,0,0,.5, 0,.5,0,.5, 0,0,gl?.5:1,gl?.5:0, 0,0,0,1);
    this.u.matriz.value.multiplyMatrices(b,_m);
  }
  // Dibuja `n` direcciones más. Devuelve true mientras quede trabajo.
  avanza(n=1,prepara=null,recoge=null){
    if(this.lista)return false;
    const r=this.renderer,s=this.scene;
    prepara?.();
    const fondo=s.background,niebla=s.fogNode;s.background=null;s.fogNode=null;
    for(let i=0;i<n&&this.paso<this.orden.length;i++,this.paso++){
      const d=this.dirs[this.orden[this.paso]];
      this.coloca(d);
      s.overrideMaterial=this.material;
      const propia=r.getRenderObjectFunction();r.setRenderObjectFunction(this.filtro);
      r.setRenderTarget(this.mapa);r.autoClear=true;
      r.render(s,this.camara);
      r.setRenderObjectFunction(propia);s.overrideMaterial=null;
      if(this.paso===0){r.setRenderTarget(this.acum);r.setClearColor(0,0);r.clear(true,false,false)}
      this.u.dir.value.copy(d);this.u.peso.value=1/this.orden.length;
      this.paseAcum.dibuja(this.acum);
    }
    s.background=fondo;s.fogNode=niebla;
    recoge?.();
    if(this.paso>=this.orden.length){
      this.paseFinal.dibuja(this.final);this.lista=true;this.u.mezcla.value=1;
    }
    r.setRenderTarget(null);
    // Lo de trabajo ya no hace falta: se devuelve esa memoria y se recrea sola si hay que repetir.
    if(this.lista){this.acum.dispose();this.mapa.dispose()}
    return !this.lista;
  }
  dispose(){
    for(const x of [this.acum,this.final,this.mapa,this.paseAcum,this.paseFinal,this.material])x.dispose();
    this.mapa.depthTexture?.dispose();
  }
}
