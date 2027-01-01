// La estación aparece entera al momento, como una maqueta, y se va vistiendo con
// sus materiales mientras ya se puede recorrer. Ningún material se compila dentro
// de un fotograma: cada objeto espera su turno y entra cuando la gráfica lo tiene listo.
import * as T from './vendor/three.js';
import {respira} from '../complementos/turno.js';

const esfera=new T.Sphere(),ojo=new T.Vector3();
const LOTE=4,MENUDO=.018;

function bocetos(){
  const S=T.TSL,sol=S.uniform(new T.Vector3(.35,.8,.45)),brillo=S.uniform(.62);
  const pintura=S.uniform(new T.Color(1,1,1)).onObjectUpdate(({object},u)=>{
    const m=object?.material;
    // Arcilla clara con un eco del color propio de cada pieza.
    if(m?.color)u.value.copy(m.color).lerp(blanco,.45);else u.value.copy(blanco);
  });
  const blanco=new T.Color(.93,.89,.82);
  const crea=tinta=>{
    const m=new T.MeshBasicNodeMaterial({side:T.DoubleSide});
    const n=S.normalWorld,luz=n.dot(sol.normalize()).mul(.5).add(.5).toVar();
    let c=S.vec3(pintura).mul(luz.mul(luz).mul(.9).add(n.y.mul(.5).add(.5).mul(.35)).add(.12));
    if(tinta)c=c.mul(S.mix(S.vec3(1),S.attribute('color','vec3'),.55));
    m.colorNode=c.mul(brillo);m.name='Boceto';m.userData.boceto=true;
    return m;
  };
  return {liso:crea(false),tinta:crea(true),sol,brillo};
}

export class Revelado{
  // entorno(fn) prepara destino y contexto como en el cuadro real, y ejecuta fn.
  constructor({renderer,scene,camera,entorno=fn=>fn(),pide=()=>{},listo,compacto=false}){
    Object.assign(this,{renderer,scene,camera,entorno,pide});
    this.hechos=new WeakMap();this.cola=new Map();this.urgentes=new Map();this.sueltos=new WeakSet();this.vuelta=this.n=0;this.fallos=new WeakSet();
    this.alAcabar=listo;this.abierto=this.todo=false;this.compacto=compacto;this.trabajando=false;this.muerto=false;this.vistos=0;
    this.boceto=bocetos();
    this.fn=(...a)=>this.dibuja(...a);
    renderer.setRenderObjectFunction(this.fn);
  }
  // En la aproximación ya se ven el pavimento, la playa y los volúmenes del
  // barrio. No los sustituyas por arcilla mientras se compilan los materiales
  // de las superficies grandes. Los objetos pequeños sí pueden entrar después.
  get estructura(){
    for(const {o,t} of this.cola.values())
      if(t>.06||o.name==='Volúmenes urbanos'||o.name==='Entorno cartográfico · OpenStreetMap')return false;
    return true;
  }
  // Parte vestida de lo que se está viendo, de 0 a 1. Llega a 1 con los efectos ya encendidos.
  get avance(){return this.muerto||this.abierto?1:Math.min(.97,this.n/Math.max(1,this.n+this.cola.size)*.97)}
  get pendiente(){return !this.muerto&&(this.cola.size>0||this.urgentes.size>0||this.trabajando)}
  sol(dir,brillo){if(dir)this.boceto.sol.value.copy(dir);if(brillo)this.boceto.brillo.value=brillo}
  tiene(o,m){const h=this.hechos.get(o);return h===m||h instanceof Set&&h.has(m)}
  // Relevos. Quien tenga una versión mejor pregunta aquí si ya se puede dibujar y, mientras
  // no, deja puesta la que se ve. Nunca se quita una pieza sin tener lista la que la sustituye.
  lista(o){
    if(this.muerto||!o.material)return true;
    for(const m of [o.material].flat())if(!this.tiene(o,m)&&!m.userData?.directo&&!this.fallos.has(m))return false;
    return true;
  }
  listas(os){for(const o of os)if(!this.lista(o))return false;return true}
  urge(os){
    let nuevas=false;
    for(const o of os)if(!this.lista(o)&&!this.urgentes.has(o)){
      const m=[o.material].flat().find(q=>!this.tiene(o,q));
      this.urgentes.set(o,{o,m,t:1e3});nuevas=true;
    }
    if(nuevas)this.pide();
  }
  // Se cumple cuando todo lo que cuelga de un grupo está listo para dibujarse.
  async prontos(grupo,tope=15000){
    const t0=performance.now();
    while(!this.muerto&&performance.now()-t0<tope){
      const faltan=[];
      grupo.traverse(o=>{if((o.isMesh||o.isSprite||o.isLine)&&o.material&&!this.lista(o))faltan.push(o)});
      if(!faltan.length)return;
      this.urge(faltan);await new Promise(r=>setTimeout(r,40));
    }
  }
  apunta(o,m){
    if(!this.sueltos.has(m)){this.sueltos.add(m);m.addEventListener('dispose',()=>{m.userData.suelto=true})}
    const h=this.hechos.get(o);
    if(!h)this.hechos.set(o,m);
    else if(h instanceof Set)h.add(m);
    else if(h!==m)this.hechos.set(o,new Set([h,m]));
  }
  tamano(o,g,camera){
    if(!o.isMesh)return 0;
    if(o.isInstancedMesh){if(!o.boundingSphere)o.computeBoundingSphere();esfera.copy(o.boundingSphere)}
    else{if(!g.boundingSphere)g.computeBoundingSphere();esfera.copy(g.boundingSphere)}
    esfera.applyMatrix4(o.matrixWorld);
    return esfera.radius/Math.max(1,ojo.setFromMatrixPosition(camera.matrixWorld).distanceTo(esfera.center)-esfera.radius*.5);
  }
  dibuja(o,scene,camera,g,m,grupo,luces,corte,pase){
    const r=this.renderer;
    if(this.muerto||scene!==this.scene||scene.overrideMaterial||this.tiene(o,m)||m.userData?.directo||this.fallos.has(m))
      return r.renderObject(o,scene,camera,g,m,grupo,luces,corte,pase);
    // Si solo ha cambiado de material, sigue con el de antes hasta que el nuevo esté.
    const h=this.hechos.get(o),previo=h instanceof Set?[...h].at(-1):h;
    const t=this.tamano(o,g,camera);
    if(camera===this.camera&&!this.cola.has(o))this.cola.set(o,{o,m,t});
    if(previo&&!previo.userData.suelto&&!Array.isArray(o.material))return r.renderObject(o,scene,camera,g,previo,grupo,luces,corte,pase);
    // Lo que llega con la visita ya abierta (un tren, un viajero) entra hecho, sin pasar por el boceto.
    if(this.abierto||t<MENUDO||m.transparent||m.positionNode||m.maskNode||o.isSkinnedMesh||!o.isMesh||!g.attributes.normal)return;
    r.renderObject(o,scene,camera,g,g.attributes.color?this.boceto.tinta:this.boceto.liso,grupo,luces,corte,pase);
  }
  // Después de cada cuadro: lanza el lote siguiente, de lo más grande a lo más menudo.
  avanza(){
    if(this.muerto||this.trabajando||!this.cola.size&&!this.urgentes.size){
      if(this.muerto||this.trabajando||this.todo)return;
      if(!this.abierto){
        // Antes de encender los efectos, sus pases tienen que estar compilados.
        if(++this.vistos>2&&!this.abriendo){
          this.abriendo=true;
          Promise.resolve(this.alAbrir?.()).catch(()=>{}).then(()=>{if(!this.muerto){this.abierto=true;this.alAcabar?.();this.pide()}});
        }
        return;
      }
      // Con la vista ya completa se prepara el resto del edificio, para que al girar
      // no haya huecos. En una tableta no: cada sala sube sus texturas al entrar.
      this.todo=true;
      // Las versiones de cerca que aún no se ven también se preparan, para que el relevo sea inmediato.
      const repasa=(o,f)=>{const pieza=o.isMesh||o.isSprite||o.isLine;if(!o.visible&&!pieza)return;f(o);for(const c of o.children)repasa(c,f)};
      if(!this.compacto)repasa(this.scene,o=>{
        if(!(o.isMesh||o.isSprite||o.isLine)||!o.material||!o.layers.test(this.camera.layers))return;
        for(const m of [o.material].flat())if(!this.tiene(o,m)&&!this.fallos.has(m)){
          this.cola.set(o,{o,m,t:o.isMesh?this.tamano(o,o.geometry,this.camera):0});break;
        }
      });
      if(!this.cola.size)return;
    }
    this.vistos=0;this.trabajando=true;
    this.trabaja().catch(()=>{}).finally(()=>{this.trabajando=false;if(!this.muerto)this.pide()});
  }
  // Antes del primer cuadro: deja listo lo que llena el encuadre, para que la
  // estación sustituya a la maqueta ya con sus materiales.
  async prepara(minimo=.06,signal){
    const {scene,camera}=this;
    scene.updateMatrixWorld();camera.updateMatrixWorld();
    const marco=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem);
    const lista=[];
    scene.traverseVisible(o=>{
      if(!o.isMesh||!o.material||!o.geometry?.attributes.position||!o.layers.test(camera.layers))return;
      const t=this.tamano(o,o.geometry,camera);
      if(t<minimo||o.frustumCulled&&!marco.intersectsSphere(esfera))return;
      for(const m of [o.material].flat())if(!m.userData?.directo&&!this.tiene(o,m)){lista.push({o,m,t});break}
    });
    this.trabajando=true;
    try{await this.trabaja(lista,signal)}finally{this.trabajando=false}
  }
  async trabaja(propia=null,signal){
    const lista=propia?propia.sort((a,b)=>b.t-a.t):null;
    for(let i=0;(lista?i<lista.length:this.urgentes.size||this.cola.size)&&!this.muerto&&!signal?.aborted;i+=LOTE){
      await respira(signal);if(this.muerto||signal?.aborted)return;
      // La cola se vuelve a mirar en cada lote: lo que acaba de pedirse va delante.
      const turno=lista?lista.slice(i,i+LOTE):this.urgentes.size?[...this.urgentes.values()].slice(0,LOTE)
        :[...this.cola.values()].sort((a,b)=>b.t-a.t).slice(0,LOTE);
      const lote=turno.filter(({o,m})=>{
        // Mientras esperaba puede haber cambiado de material o salir de escena.
        const vale=o.parent&&(o.material===m||Array.isArray(o.material)&&o.material.includes(m));
        if(!vale){this.cola.delete(o);this.urgentes.delete(o)}
        return vale;
      });
      if(!lote.length)continue;
      const raiz=new T.Group();raiz.matrixWorldAutoUpdate=false;
      raiz.children=lote.map(q=>q.o);
      const antes=lote.map(({o})=>[o.visible,o.frustumCulled,o.children]);
      let tarea;
      for(const {o} of lote){o.visible=true;o.frustumCulled=false;o.children=[]}
      try{this.entorno(()=>{tarea=this.renderer.compileAsync(raiz,this.camera,this.scene)})}
      finally{lote.forEach(({o},k)=>{[o.visible,o.frustumCulled,o.children]=antes[k]})}
      try{await tarea}catch(e){for(const {m} of lote)this.fallos.add(m)}
      for(const {o} of lote){
        for(const m of [o.material].flat())this.apunta(o,m);
        this.cola.delete(o);this.urgentes.delete(o);
      }
      this.vuelta++;this.n+=lote.length;
      if(!this.muerto&&!propia)this.pide();
    }
  }
  dispose(){
    if(this.muerto)return;
    this.muerto=true;this.cola.clear();this.urgentes.clear();
    if(this.renderer._renderObjectFunction===this.fn)this.renderer.setRenderObjectFunction(null);
    this.boceto.liso.dispose();this.boceto.tinta.dispose();
  }
}
