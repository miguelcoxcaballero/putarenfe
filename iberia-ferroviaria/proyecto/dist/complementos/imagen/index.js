// Cadena de imagen del visor de estaciones. Sustituye a renderer.render(scene,camera).
//
//   const imagen=crearImagen({renderer,scene,camera,gpu,studio,layout,model});
//   imagen.dia({daylight,gold,elevation,yaw,night}); imagen.resize(w,h);
//   imagen.render(rig);   …mientras imagen.pendiente sea true, pide otro cuadro
//   imagen.calidad(0..3|'auto'); imagen.dispose();
//
// Devuelve null si el equipo no da para ello: el visor sigue como estaba.
import {respira,quieto} from '../turno.js';
import {T,TSL,hayNodos,limita,suave} from './nucleo.js';
import {Cielo} from './cielo.js';
import {Nubes} from './nubes.js';
import {Claridad} from './claridad.js';
import {SombraSol} from './sombras.js';
import {Pantalla} from './pantalla.js';
import {CAPA_GENTE} from './siluetas.js';
import {luzAmbiente,Sonda} from './ambiente.js';
import {Niveles} from './niveles.js';

const _v=new T.Vector3(),_d=new T.Vector3(),_m=new T.Matrix4(),_p=new T.Vector3();
const halton=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r};
// Luz artificial de cada casa: del ámbar de las naves históricas al blanco neutro.
const LAMPARA={
  'atocha-historic':[1,.80,.56],classic:[1,.82,.60],'valencia-nord':[1,.80,.57],franca:[1,.81,.58],abando:[1,.81,.58],
  toledo:[1,.79,.55],'campo-grande':[1,.82,.6],sants:[1,.93,.82],chamartin:[1,.96,.90],'atocha-av':[1,.92,.80],
  'santa-justa':[1,.90,.76],delicias:[.98,.97,.95]
};

const alRaso=o=>{for(;o;o=o.parent)if(/^(Maqueta de ciudad|Ciudad en planta|Arbolado)/.test(o.name||''))return true;return false};
export function crearImagen({renderer,scene,camera,gpu={},studio=false,layout=null,model=null,nivel}={}){
  if(!hayNodos||!renderer||gpu.software)return null;
  try{return new Imagen({renderer,scene,camera,gpu,studio,layout,model,nivel})}
  catch(error){console.warn('La cadena de imagen no ha podido arrancar; sigue la vista básica.',error?.stack||error);return null}
}

class Imagen{
  constructor(o){
    try{this.inicia(o)}
    catch(error){
      // Si falla al compilar un pase, el render directo debe conservar su
      // cielo, sus luces y la configuración original del dispositivo.
      this.dispose();throw error;
    }
  }
  inicia(o){
    const {renderer,scene,camera,gpu,studio,layout,model}=o;
    Object.assign(this,{renderer,scene,camera,gpu,studio,layout,model});
    this.muerta=false;this.antes={tono:renderer.toneMapping,espacio:renderer.outputColorSpace,contexto:renderer.contextNode,sombra:renderer.shadowMap.type,
      sombras:renderer.shadowMap.enabled,limpiar:renderer.autoClear,reset:renderer.info.autoReset,
      cerca:camera.near,niebla:scene.fog,nodo:scene.fogNode,ambiente:scene.environment,fondo:scene.background};
    this.niveles=new Niveles(gpu,o.nivel);
    // Lo que había de luces y cielo se aparta; se devuelve en dispose().
    this.apartadas=[];
    scene.traverse(q=>{if(q.isLight||q.renderOrder===-50&&q.isMesh){this.apartadas.push([q,q.visible,q.castShadow]);q.visible=false}});
    scene.background=null;scene.environment=null;           // scene.fog se queda: manda fogNode
    renderer.toneMapping=T.NoToneMapping;
    // Pantalla.revelado aplica la transferencia sRGB antes de la gradación
    // final. El pase de salida de Three debe conservar esos valores.
    renderer.outputColorSpace=T.LinearSRGBColorSpace;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.BasicShadowMap;
    this.cielo=new Cielo();
    scene.add(this.cielo.malla);
    if(!gpu.slow&&!studio)this.nubes=new Nubes(renderer,this.cielo,{compact:!!gpu.compact});
    const caja=this.caja=this.mide();
    const datos=this.datos={cielo:this.cielo,claridad:null,sonda:null,u:{
      lampara:TSL.uniform(new T.Color()),calle:TSL.uniform(new T.Color()),rebote:TSL.uniform(.85),sonda:TSL.uniform(1)}};
    this.sol=new T.DirectionalLight(0xffffff,1);this.sol.castShadow=true;
    scene.add(this.sol,this.sol.target);
    // La fase del ruido la da Pantalla, que se crea después: se resuelve al compilar.
    this.sombra=new SombraSol(this.sol,{tam:gpu.compact?1024:2048,muestras:gpu.compact?8:12,buscas:gpu.compact?5:7,
      ruido:()=>this.pantalla.fase()});
    // Salas de la calle: de noche su luz llena el volumen y se derrama a la acera, tengan muros o cristal.
    if(!studio&&!model?.building&&layout?.levels){
      datos.u.noche=TSL.uniform(0);
      datos.salas=layout.levels.filter(l=>l.y>-2).flatMap(l=>l.halls.map(r=>({r,y:l.y,h:r.h||5}))).filter(q=>q.r.w*q.r.d>60)
        .sort((a,b)=>b.r.w*b.r.d-a.r.w*a.r.d).slice(0,gpu.compact?4:7)
        .map(({r,y,h})=>({c:[r.x,y+h/2,r.z],m:[r.w/2,h/2+.3,r.d/2],a:(r.angle||0)*Math.PI/180}));
      // Las farolas de los andenes: cada andén ilumina su propia franja.
      datos.andenes=layout.levels.filter(l=>l.y>-2).flatMap(l=>l.platforms.map(r=>({r,y:l.y}))).sort((a,b)=>b.r.w*b.r.d-a.r.w*a.r.d).slice(0,gpu.compact?5:9)
        .map(({r,y})=>({c:[r.x,y+1.6,r.z],m:[Math.max(.6,r.w/2-.4),2.2,r.d/2],a:(r.angle||0)*Math.PI/180}));
    }
    if(!studio&&!model?.building)datos.claridad=this.claridad=new Claridad(renderer,scene,caja,{
      direcciones:gpu.slow?8:gpu.compact?16:28,mapa:gpu.slow?256:gpu.compact?512:1024});
    this.cielo.dia({elevation:.8,yaw:-.6});
    // Los edificios de taller ya tienen volúmenes de luz y panoramas por
    // sala. Su luz sustituye al ambiente genérico. Renderizar seis veces
    // la estación con otra cámara no añadiría nada a la imagen obtenida.
    if(!model?.building?.illumination)datos.sonda=this.sonda=new Sonda(renderer,this.cielo,gpu.compact?64:128);
    this.luz=luzAmbiente(datos);scene.add(this.luz);
    this.luz.visible=!!this.sonda;
    const p=this.pantalla=new Pantalla(renderer,{sombra:this.sombra,cielo:this.cielo,claridad:this.claridad});
    this.contexto=TSL.context({ao:p.oclusionMaterial(),indirectSpecular:p.reflejoMaterial()});
    this.adjuntos=this.creaAdjuntos();
    this.creaNiebla();this.retoca();
    this.vp=new T.Matrix4();this.vpAntes=new T.Matrix4();this.poseAntes=new T.Matrix4();
    this.restan=0;this.serie=0;this.foco=new T.Vector3();this.focoSonda=new T.Vector3(1e9,0,0);
    this.ojoAntes=new T.Vector3(1e9,0,0);this.salto=true;this.escenaSucia=true;this.instante=0;
    renderer.info.autoReset=false;
    this.tamano={w:0,h:0};
  }
  mide(){
    const b=this.layout?.bounds,l=this.layout;
    if(!b)return new T.Box3(new T.Vector3(-60,-2,-60),new T.Vector3(60,14,60));
    const m=9;
    return new T.Box3(new T.Vector3(b.x-b.w/2-m,l.bottom-.9,b.z-b.d/2-m),new T.Vector3(b.x+b.w/2+m,Math.max(l.top+5,l.bottom+12),b.z+b.d/2+m));
  }
  // Colores pensados para la luz plana de antes: con luz de sol de verdad, un suelo
  // de papel blanco quema la imagen. Se devuelven en dispose().
  retoca(){
    this.retocados=[];
    const g=this.scene.getObjectByName?.('Ciudad en planta');
    g?.traverse(q=>{const m=q.material;if(m?.color&&!this.retocados.some(r=>r[0]===m)){this.retocados.push([m,m.color.clone()]);m.color.multiplyScalar(.46)}});
  }
  creaAdjuntos(){
    const {Fn,vec4,float}=TSL;
    // Superficie: normal de vista y brillo. Lo transparente no escribe (alfa 0 con
    // mezcla normal) y lo que luce por sí mismo se marca con un 2.
    const nodo=Fn((e,b)=>{
      const m=(b||e).material;
      if(m.isSpriteNodeMaterial||m.transparent||m.name==='Cielo')return vec4(0);
      if(m.toneMapped===false)return vec4(TSL.normalView,m.name==='light'||m.userData?.luz?2:0);
      const liso=m.isMeshStandardNodeMaterial||m.isMeshStandardMaterial?TSL.roughness.oneMinus():float(0);
      return vec4(TSL.normalView,liso.clamp(0,1));
    })();
    const x=TSL.mrt({output:TSL.output,superficie:nodo});
    if(T.NormalBlending!==undefined&&x.setBlendMode)try{x.blendModes.superficie=x.blendModes.output}catch{}
    return x;
  }
  creaNiebla(){
    const {Fn,vec3,vec4,float}=TSL,p=this.pantalla,c=this.cielo;
    const n=this.nieblaU={densidad:TSL.uniform(.00022),alto:TSL.uniform(26),base:TSL.uniform(this.layout?.bottom??0),
      centro:TSL.uniform(new T.Vector2(this.layout?.bounds?.x||0,this.layout?.bounds?.z||0)),
      borde:TSL.uniform(new T.Vector2(1e5,2e5)),propia:TSL.uniform(new T.Vector3(.86,2.6,.8))};
    this.scene.fogNode=Fn((e,b)=>{
      const m=(b||e).material,W=TSL.positionWorld,v=W.sub(p.U.ojo).toConst(),d=v.length().toConst(),D=v.div(d.max(.001)).toConst();
      let color=TSL.output.rgb;
      // Con la luz del edificio ya calculada no hay ambiente general: la ciudad y los árboles
      // de alrededor se quedaban solo con el sol y sus sombras salían negras.
      if(!this.sonda&&!this.studio&&alRaso((b||e).object)){
        const y=TSL.normalWorld.y,u=c.u;
        // El cenit es azul puro: sin rebajarlo, las sombras del suelo salían como charcos.
        const azul=TSL.mix(u.arriba,u.horizonte,TSL.smoothstep(.75,-.1,y).mul(.42)),gris=azul.dot(TSL.vec3(.2126,.7152,.0722));
        const cielo=TSL.mix(TSL.vec3(gris).mul(TSL.vec3(.94,1,1.1)),azul,.22).mul(y.mul(.5).add(.5));
        color=color.add(TSL.diffuseColor.rgb.mul(cielo.add(u.suelo.mul(y.mul(-.5).add(.5)).mul(.85)).add(this.datos.u.calle)).mul(u.noche.mul(-.62).add(1)));
      }
      // Rótulos, pantallas y luminarias: su brillo se fija en pantalla, no en escena.
      if(m.toneMapped===false&&!m.isSpriteNodeMaterial){
        const k=m.name==='light'||m.userData?.luz?n.propia.y:m.map?n.propia.x:n.propia.z;
        color=color.mul(k).div(p.exposicion.sample(TSL.vec2(.5)).level(0).r.max(.001));
      }
      // Niebla exponencial con altura, integrada a lo largo de la visual.
      const y0=p.U.ojo.y.sub(n.base).max(0).div(n.alto).toConst(),k=v.y.div(n.alto).toConst();
      const a0=TSL.exp(y0.negate()).toConst(),a1=TSL.exp(y0.add(k).max(-.6).negate());
      const int=TSL.select(k.abs().greaterThan(.002),a0.sub(a1).div(k),a0);
      const f=float(1).sub(TSL.exp(d.mul(n.densidad).mul(int).negate())).clamp(0,1);
      const lejos=TSL.smoothstep(n.borde.x,n.borde.y,W.xz.sub(n.centro).length());
      const aire=c.aire(vec3(D.x,D.y.max(.035),D.z).normalize());
      return vec4(TSL.mix(color,aire,TSL.max(f,lejos)),TSL.output.a);
    })();
  }
  dia({elevation=.8,yaw=-.6,cloud=.25,fog=0,intensity=0}={}){
    const cambia=this.cielo.dia({elevation,yaw,cloud,fog});
    this.bruma=fog*fog*.00378+intensity*.00067;
    const u=this.cielo.u,noche=this.cielo.noche;
    // Luna: cuando no hay sol, una directa muy tenue desde el lado contrario y alta.
    const e=Math.max(u.sol.value.y,-1);
    if(noche>.6){
      _d.set(-u.sol.value.x,.95,-u.sol.value.z).normalize();
      this.sol.color.setRGB(.010,.0135,.021).multiplyScalar(noche);
    }else{
      _d.copy(u.sol.value);_d.y=Math.max(_d.y,.018);_d.normalize();
      // Con el sol en el horizonte la luz real es casi roja pura y la imagen se iba a neón.
      const c=this.sol.color.copy(u.colorSol.value),bajo=1-suave(.06,.38,e),y=c.r*.2126+c.g*.7152+c.b*.0722;
      c.r+=(y*1.16-c.r)*.7*bajo;c.g+=(y*.99-c.g)*.7*bajo;c.b+=(y*.82-c.b)*.7*bajo;
    }
    this.dir=_d.clone();
    this.sombra.u.angulo.value=noche>.6?.02:.0085+.01*(1-suave(.05,.5,e));
    const estilo=this.layout?.main?.style||this.layout?.style,l=LAMPARA[estilo]||[1,.93,.83];
    // Radiancia equivalente de las luminarias. De día quedan por debajo del cielo.
    const fuerza=.105+.21*noche;
    this.datos.u.lampara.value.setRGB(l[0]*fuerza,l[1]*fuerza,l[2]*fuerza);
    this.datos.u.calle.value.setRGB(.017,.0128,.0085).multiplyScalar(noche);
    if(this.datos.u.noche)this.datos.u.noche.value=noche;
    this.pantalla.U.expMin.value=.1;this.pantalla.U.expMax.value=noche>.5?4.2:5.2;
    this.pantalla.U.clave.value=.118-.012*noche;
    // Balance de blancos a medias, como haría una cámara: el amanecer sigue siendo
    // cálido, pero no naranja.
    const s=u.colorSol.value,a=u.arriba.value,k=Math.max(0,Math.sin(this.cielo.elevacion))/Math.PI,L=['r','g','b'].map(c=>s[c]*k+a[c]+1e-5);
    const lum=L[0]*.2126+L[1]*.7152+L[2]*.0722,b=L.map(v=>Math.pow(lum/v,(.5+.16*(1-suave(.06,.38,e)))*(1-noche)));
    this.pantalla.U.blanco.value.set(limita(b[0],.64,1.3),limita(b[1],.85,1.2),limita(b[2],.75,1.8));
    if(cambia){this.pideSonda=true;this.pide(24)}
    this.salto||=cambia;
  }
  resize(w,h){
    this.tamano={w,h};
    const k=this.niveles.escala(w,h);
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k)),false);
    if(this.pantalla.resize(w*k,h*k))this.pide(24);
  }
  calidad(n){const v=this.niveles.fija(n);if(this.tamano.w)this.resize(this.tamano.w,this.tamano.h);this.pide(24);return v}
  get nivel(){return this.niveles.n}
  get pendiente(){return !this.muerta&&!!(this.restan>0||this.sonda?.ocupada||this.nubes?.preparando||(this.claridad&&!this.claridad.lista))}
  pide(n){this.restan=Math.max(this.restan,n)}
  preparaPases(n=this.niveles.n){return this.pantalla.prepara(n,respira,()=>!this.muerta).catch(()=>{})}
  // La geometría visible ha cambiado (corte de planta, tren que entra…).
  cambia({fijo=false}={}){this.escenaSucia=true;if(fijo){this.pideSonda=true;this.pide(24)}}
  enEscena(fn){
    // Estado del renderizador para dibujar la escena en nuestros adjuntos.
    const r=this.renderer,c=r.contextNode,m=r.getMRT(),a=r.autoClear;
    r.contextNode=this.contexto;r.setMRT(this.adjuntos);r.autoClear=true;r.setClearColor(0,0);
    try{fn()}finally{r.contextNode=c;r.setMRT(m);r.autoClear=a}
  }
  // Mismo destino y contexto que el cuadro real, para compilar por adelantado.
  comoEscena(fn){
    const r=this.renderer,t=r.getRenderTarget();
    this.enEscena(()=>{r.setRenderTarget(this.pantalla.escena);try{fn()}finally{r.setRenderTarget(t)}});
  }
  sombraMovil(n){
    if(this.gpu.slow||n<1)return;
    const registros=this.trenesSombra||=new WeakMap();
    const ahora=performance.now();
    let cerca=false,medio=false;
    if(this.model?.journey?.playing){
      cerca=true;medio=true;
    }
    for(const t of this.model?.fleet?.items||[]){
      const {x,z}=t.group.position,anterior=registros.get(t.group);
      if(anterior&&Math.abs(z-anterior.z)<.06&&Math.abs((t.aperture||0)-anterior.apertura)<.08)continue;
      const longitud=t.stock.length;
      const distancia=Math.hypot(x-this.foco.x,Math.max(0,z-this.foco.z,this.foco.z-z-longitud));
      if(distancia<this.sombra.radio[0]+15)cerca=true;
      if(distancia<this.sombra.radio[1]+35)medio=true;
      registros.set(t.group,{z,apertura:t.aperture||0});
    }
    // Las sombras más próximas siguen a cada tren. Para las personas basta
    // con un refresco menos frecuente y únicamente en las vistas cercanas.
    const paso=n>1?110:260;
    if(this.cola?.length)return;
    if(cerca&&ahora-(this.ultimoPaso||0)>(n>2?15:n>1?30:62)||this.model?.crowd&&this.sombra.radio[0]<27&&ahora-(this.ultimoPaso||0)>paso){
      this.ultimoPaso=ahora;this.sombra.refresca(0);
    }else if(medio&&ahora-(this.ultimoTren||0)>(n>1?94:200)){
      this.ultimoTren=ahora;this.sombra.refresca(1);
    }
  }
  render(rig=null,selecciona=null){
    if(this.muerta)return;
    this.rigUltimo=rig;
    const r=this.renderer,{scene,camera}=this,U=this.pantalla.U;
    // Mientras la estación se viste no se gasta en efectos: entran cuando ya está entera.
    const n=this.revelado?.abierto===false?Math.min(1,this.niveles.n):this.niveles.n;
    r.info.reset();scene.background=null;
    this.niveles.empieza();
    if(!this.pantalla.w)this.resize(r.domElement.width,r.domElement.height);
    // Plano cercano a la medida de lo que se mira: con 7 cm fijos, las cubiertas
    // se mezclaban entre sí vistas desde el aire.
    const pose=rig?.pose,alcance=pose&&!rig.walk?Math.max(4,pose.range):16;
    const cerca=rig?.walk?.075:limita(alcance*.012,.075,12);
    if(Math.abs(cerca/camera.near-1)>.08){camera.near=cerca;camera.updateProjectionMatrix()}
    camera.updateMatrixWorld();
    if(camera.coordinateSystem!==r.coordinateSystem){camera.coordinateSystem=r.coordinateSystem;camera.updateProjectionMatrix()}
    const ojo=_v.setFromMatrixPosition(camera.matrixWorld);
    const mira=_d.set(0,0,-1).transformDirection(camera.matrixWorld);
    if(pose&&!rig.walk)this.foco.set(pose.x,pose.y,pose.z);else this.foco.copy(ojo).addScaledVector(mira,9);
    const corte=ojo.distanceTo(this.ojoAntes)>Math.max(6,alcance*.35);
    this.ojoAntes.copy(ojo);
    if(corte)this.salto=true;
    // Sombras: anillos alrededor del foco; el lejano abarca la estación entera.
    const ext=this.studio?60:Math.min(620,this.caja.max.distanceTo(this.caja.min)*.52);
    this.sombra.medio=this.caja.getCenter(this.medioCaja||=new T.Vector3());
    this.sombra.encuadra(this.dir||_p.set(.3,.8,.3).normalize(),this.foco,ojo,alcance,ext);
    // Con el tejado quitado para ver dentro, entra parte del cielo que el edificio taparía.
    if(this.claridad?.lista)this.claridad.u.mezcla.value=(this.model?.levels||[]).some(l=>l.container?.visible&&l.cover?.visible===false)?.42:1;
    // Un anillo por fotograma: el cercano primero.
    if(this.escenaSucia){this.cola=this.serie<2?null:[0,1,2];if(!this.cola)this.sombra.refresca();this.escenaSucia=false;this.pide(12)}
    if(this.cola?.length)this.sombra.refresca(this.cola.shift());
    this.sombraMovil(n);
    selecciona?.(this.sombra.luces,n);
    this.revelado?.sol(this.dir,.2+.22*(1-this.cielo.noche));
    this.niebla(alcance,ojo);
    // La iluminación progresiva se reparte entre varios fotogramas.
    if(this.claridad&&!this.claridad.lista){
      const techo=[];
      this.claridad.avanza(this.gpu.slow?1:this.serie?2:6,()=>{for(const l of this.model?.levels||[])techo.push([l.container,l.container.visible,l.cover,l.cover.visible]),l.container.visible=l.cover.visible=true;
        this.ocultos=[this.model?.fleet?.group,this.model?.crowd?.group].filter(Boolean).map(g=>[g,g.visible]);for(const [g] of this.ocultos)g.visible=false},
        ()=>{for(const [a,x,b,y] of techo){a.visible=x;b.visible=y}for(const [g,x] of this.ocultos)g.visible=x});
      if(this.claridad.lista)this.pideSonda=true;
      this.pide(24);
    }
    // Los reflejos del edificio se toman cuando ya lleva sus materiales; hasta entonces, el cielo.
    if(this.sonda&&(!this.revelado||this.revelado.todo)&&(this.sonda.ocupada||quieto()))this.sondea(alcance,ojo,corte);
    // Cámara con un desplazamiento de menos de un píxel, distinto en cada cuadro.
    const {w,h}=this.pantalla,quieta=this.poseAntes.equals(camera.matrixWorld)&&!corte;
    this.poseAntes.copy(camera.matrixWorld);
    this.vpAntes.copy(this.vp);
    this.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(!quieta){this.pide(this.niveles.muestras);this.quietos=0}else this.quietos=(this.quietos||0)+1;
    const i=this.serie%16+1;
    camera.setViewOffset(w,h,halton(i,2)-.5,halton(i,3)-.5,w,h);
    U.proy.value.copy(camera.projectionMatrix);U.inv.value.copy(camera.projectionMatrixInverse);
    U.vista.value.copy(camera.matrixWorldInverse);U.mundo.value.copy(camera.matrixWorld);
    U.vpPrevio.value.copy(this.vpAntes);U.vpActual.value.copy(this.vp);
    U.ojo.value.copy(ojo);U.cuadro.value=this.serie%64;
    // De día, tanto más cuanto más alto se mira: a pie de andén apenas se nota.
    const alto=suave(14,120,ojo.y-(this.layout?.top??0)),dia=1-(this.cielo.noche||0);
    U.sombras.value=dia*(.48+.52*alto);U.clave.value=(.118-.012*(this.cielo.noche||0))*(1+.42*alto*dia);
    const cortado=this.salto&&corte||this.serie===0;
    U.ao.value=n>=2&&!cortado&&this.conAO?1:0;
    U.reflejo.value=n>=2&&!cortado&&this.conAO?1:0;
    U.haces.value=n>=2&&!this.studio&&this.sombra.lista?this.interior(ojo,alcance):0;
    // Tras cambiar de tamaño la historia está vacía: mezclarla pintaba contornos negros.
    const nueva=this.pantalla.cuadros===0;if(nueva)this.quietos=0;
    U.mezcla.value=cortado||nueva?1:quieta?Math.max(1/(this.quietos+1.6),1/22):.11;
    U.gamma.value=quieta?1.9:1.05;
    U.adapta.value=this.salto||this.serie<2?1:quieta?.14:.07;
    this.nubes?.avanza();
    this.cielo.sigue(camera);
    this.enEscena(()=>{r.setRenderTarget(this.pantalla.escena);r.render(scene,camera)});
    let gente=false;
    if(!this.sinCapa)try{gente=this.dibujaGente()}catch(e){console.warn('Gente sin desenfoque.',e?.stack||e);this.sinCapa=true;this.sueltaGente()}
    U.vpAO.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    camera.clearViewOffset();
    this.estela();
    this.pantalla.compone(n,gente);this.conAO=n>=2;
    this.pantalla.revelar(null);
    r.setRenderTarget(null);
    this.salto=corte&&this.serie===0;
    this.serie++;if(this.restan>0)this.restan--;
    this.niveles.acaba(this,!quieta);
  }
  // Si la imagen se retira, la gente vuelve a la escena con su contorno propio.
  sueltaGente(){
    const k=this.model?.crowd;if(!k?.enCapa)return;
    k.enCapa=false;k.materiales.cuerpo.userData.encoge.value=k.materiales.cuerpo.userData.encoge.de;
    for(const l of k.lotes)l.malla.layers.set(0);
  }
  // La gente va en su propia capa. La cámara principal no la ve; las sombras sí.
  dibujaGente(){
    const k=this.model?.crowd,r=this.renderer,{scene,camera}=this,G=this.pantalla.gente;
    if(!k?.lotes||k.reserva)return false;
    if(!k.enCapa){
      k.enCapa=true;
      for(const l of k.lotes)if(l!==k.contacto)l.malla.layers.set(CAPA_GENTE);
      k.materiales.cuerpo.userData.encoge.value=0;
      for(const s of this.sombra.luces||[]){const c=(s.shadow||s).camera;c?.layers.enable(0);c?.layers.enable(CAPA_GENTE)}
      this.escenaSucia=true;
    }
    if(!k.cuenta?.personas||!k.group.visible)return false;
    // Las luces también tienen capa: se repasan de vez en cuando, por si entra alguna nueva.
    if(!(this.serie%40)||!this.lucesGente){this.lucesGente=true;scene.traverse(o=>{if(o.isLight)o.layers.enable(CAPA_GENTE)})}
    G.ajusta();
    const capas=camera.layers.mask,c=r.contextNode,m=r.getMRT(),a=r.autoClear,sol=scene.matrixWorldAutoUpdate;
    camera.layers.set(CAPA_GENTE);r.contextNode=this.antes.contexto;r.setMRT(null);r.autoClear=true;r.setClearColor(0,0);
    r.setRenderTarget(G.escena);scene.matrixWorldAutoUpdate=false;
    try{
      if(this.genteLista!==k){
        // La primera vez se traduce sin parar la imagen; mientras, todavía no hay nadie.
        if(this.gentePide!==k){this.gentePide=k;const listo=()=>{this.genteLista=k;if(!this.muerta)this.pide(8)};
          Promise.all([r.compileAsync(scene,camera),G.prepara()]).then(listo,listo)}
        return false;
      }
      r.render(scene,camera);
    }finally{camera.layers.mask=capas;r.contextNode=c;r.setMRT(m);r.autoClear=a;scene.matrixWorldAutoUpdate=sol}
    return true;
  }
  // Cuánto avanza cada tren visible en un cuadro: de ahí sale su estela, mayor cuanto más corre el reloj.
  estela(){
    const U=this.pantalla.U,vistos=this.marcha||=new WeakMap(),lista=[];
    for(const t of this.model?.fleet?.items||[]){
      const g=t.group,p=g.position,v=vistos.get(t)||{z:p.z,d:0},d=p.z-v.z;
      v.d=Math.abs(d)>60?0:v.d+(d-v.d)*.6;v.z=p.z;vistos.set(t,v);
      if(g.visible&&Math.abs(v.d)>.02)lista.push({p,d:limita(v.d*.85,-16,16),l:g.userData.length||t.stock.length,c:Math.hypot(p.x-U.ojo.value.x,Math.max(0,p.z-U.ojo.value.z,U.ojo.value.z-p.z-t.stock.length))});
    }
    lista.sort((a,b)=>a.c-b.c);
    U.estela.value=lista.length?1:0;
    U.trenes.forEach((u,i)=>{const t=lista[i];if(t){u.value.set(t.p.x,t.p.z,t.p.z+t.l,t.d);U.cotas.value.setComponent(i,t.p.y)}else u.value.set(0,0,0,0)});
  }
  niebla(alcance,ojo){
    const n=this.nieblaU,b=this.layout?.bounds;
    if(this.model?.journey?.active){
      n.densidad.value=.00058+(this.bruma||0);
      n.borde.value.set(412,1287);
      return;
    }
    // La nave no tiene un borde de mapa. Desde la cabecera de un mercancías,
    // su centro puede quedar a varios cientos de metros del observador.
    if(this.studio){n.densidad.value=.0006;n.borde.value.set(1e5,2e5);return}
    const radio=Math.hypot(b?.w||200,b?.d||200)*.5;
    n.borde.value.set(radio*1.15+60,radio*2+480);
    n.densidad.value=.00024+.0002*this.cielo.noche+(this.bruma||0)*limita(100/(alcance||1),.23,1);
  }
  // Cuánto polvo iluminado se ve: solo mirando desde dentro de un edificio.
  interior(ojo,alcance){
    let v=0;
    for(const h of [...(this.layout?.halls||[]),...(this.layout?.roofs||[])]){
      const a=(h.angle||0)*Math.PI/180,x=Math.cos(a)*(ojo.x-h.x)-Math.sin(a)*(ojo.z-h.z),z=Math.sin(a)*(ojo.x-h.x)+Math.cos(a)*(ojo.z-h.z);
      const f=Math.max(Math.abs(x)-h.w/2,Math.abs(z)-h.d/2,ojo.y-h.y-h.h,h.y-ojo.y-1);
      v=Math.max(v,suave(1.5,-2,f));
    }
    const s=this.cielo.elevacion;
    return v*suave(.02,.12,s)*(this.model?.levels?.some(l=>l.container.visible&&l.cover.visible)?1:.35);
  }
  sondea(alcance,ojo,corte){
    const lejos=alcance>75,q=_p;
    if(lejos)q.copy(this.foco).setY((this.layout?.top||12)+8);
    // Junto al ojo: ahí seguro que no hay una pared ni el interior de un tren.
    else{q.copy(this.foco).sub(ojo);q.multiplyScalar(Math.min(.18,2.4/Math.max(q.length(),.01))).add(ojo)}
    const d=q.distanceTo(this.focoSonda);
    if(!this.sonda.ocupada&&(this.pideSonda||d>(lejos?90:9))&&(this.serie===0||corte||(this.quietos||0)>2)){
      this.sonda.pide(q);this.focoSonda.copy(q);this.pideSonda=false;
    }
    if(!this.sonda.ocupada)return;
    const U=this.pantalla.U,ao=U.ao.value,re=U.reflejo.value,k=this.studio&&!this.gpu.slow&&this.serie===0?3:1;
    U.ao.value=U.reflejo.value=0;this.cielo.fino.value=0;
    for(let i=0;i<k&&this.sonda.ocupada;i++)this.sonda.avanza((cam,rt)=>{
      U.ojo.value.setFromMatrixPosition(cam.matrixWorld);this.cielo.sigue(cam);
      this.enEscena(()=>{this.renderer.setRenderTarget(rt);this.renderer.render(this.scene,cam)});
    });
    U.ao.value=ao;U.reflejo.value=re;this.cielo.fino.value=1;
    this.pide(16);
  }
  info(){
    const i=this.renderer.info.render;
    return {nivel:this.niveles.n,auto:this.niveles.auto,cuadros:this.serie,ms:this.niveles.ms,escala:this.niveles.k,ancho:this.pantalla.w,alto:this.pantalla.h,
      llamadas:i.drawCalls,triangulos:i.triangles,claridad:this.claridad?.n,pendiente:this.pendiente};
  }
  dispose(){
    this.sueltaGente();
    if(this.muerta)return;this.muerta=true;
    const r=this.renderer,s=this.scene,a=this.antes;
    if(!a)return;
    this.camera.near=a.cerca;this.camera.updateProjectionMatrix();
    r.contextNode=a.contexto;r.toneMapping=a.tono;r.outputColorSpace=a.espacio;r.shadowMap.type=a.sombra;r.setRenderTarget(null);
    r.shadowMap.enabled=a.sombras;r.info.autoReset=a.reset;r.autoClear=a.limpiar;
    s.fogNode=a.nodo;s.fog=a.niebla;s.environment=a.ambiente;s.background=a.fondo;
    for(const q of [this.cielo?.malla,this.sol,this.sol?.target,this.luz])q?.removeFromParent();
    for(const [m,c] of this.retocados||[])m.color.copy(c);
    for(const [q,v,c] of this.apartadas||[]){q.visible=v;q.castShadow=c}
    for(const x of [this.pantalla,this.sonda,this.claridad,this.sombra,this.nubes,this.cielo])x?.dispose();
  }
}
