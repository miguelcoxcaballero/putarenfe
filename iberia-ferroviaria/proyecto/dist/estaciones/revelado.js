// La estación aparece entera al momento, como una maqueta, y se va vistiendo con
// sus materiales mientras ya se puede recorrer. Ningún material se compila dentro
// de un fotograma: cada objeto espera su turno y entra cuando la gráfica lo tiene listo.
import * as T from './vendor/three.js';
import {respira} from '../complementos/turno.js';

const esfera=new T.Sphere(),ojo=new T.Vector3();
const MAPAS=['map','normalMap','roughnessMap','metalnessMap','aoMap','lightMap','emissiveMap','alphaMap'];
const LOTE=3,A_LA_VEZ=36,FAMILIA=24,MENUDO=.018;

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
    // three guarda esta función en el módulo de las sombras: al acabar se queda hueca para no arrastrar la estación.
    let yo=this;this.fn=(...a)=>yo?.dibuja(...a);this.ahueca=()=>{yo=null};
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
      this.urgentes.set(o,{o,m,t:this.medida(o)});nuevas=true;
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
  medida(o){try{return o.visible===false&&!o.isMesh?0:this.tamano(o,o.geometry,this.camera)}catch{return 0}}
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
  // Dos objetos con el mismo material y los mismos atributos usan el mismo programa.
  firma(o,m){
    const g=o.geometry,l=this.firmas||=new WeakMap();let a=l.get(g);
    if(!a)l.set(g,a=Object.keys(g.attributes).sort().join()+(g.index?'i':''));
    return m.id+'|'+a+(o.isInstancedMesh?'|n'+(o.instanceColor?'c':''):'')+(o.receiveShadow?'|s':'')+(o.isSkinnedMesh?'|h':'');
  }
  // En Windows cada programa nuevo pasa por DirectX y puede tardar medio segundo, pero la gráfica
  // traduce varios a la vez. Por eso se lanzan muchos sin esperar a los anteriores, uno por
  // programa: el resto de objetos que lo comparten entran de golpe cuando ya existe.
  async trabaja(propia=null,signal){
    const lista=propia?propia.sort((a,b)=>b.t-a.t):null,enCurso=new Map(),vivos=new Set(),sabidos=this.sabidos||=new Set();
    const sigue=()=>!this.muerto&&!signal?.aborted;
    while(sigue()){
      await respira(signal);if(!sigue())break;
      // La cola se vuelve a mirar en cada vuelta. Delante, lo que más pantalla ocupa; lo
      // pedido para un relevo cuenta por su tamaño real, no pasa por encima de lo que se ve.
      const turno=lista||[...new Map([...this.urgentes,...this.cola]).values()].sort((a,b)=>b.t-a.t);
      const lote=[];let nuevos=0;
      for(const q of turno){
        const {o,m}=q;
        if(enCurso.has(o)||this.tiene(o,m)&&!this.urgentes.has(o)&&!this.cola.has(o))continue;
        // Mientras esperaba puede haber cambiado de material o salir de escena.
        if(!o.parent||o.material!==m&&!(Array.isArray(o.material)&&o.material.includes(m))){this.cola.delete(o);this.urgentes.delete(o);enCurso.set(o,null);continue}
        const k=this.firma(o,m);
        if(sabidos.has(k)){lote.push({o,m,k});if(lote.length>=FAMILIA)break;continue}
        if(nuevos>=LOTE||vivos.size*LOTE>=A_LA_VEZ||[...enCurso.values()].includes(k))continue;
        nuevos++;lote.push({o,m,k});enCurso.set(o,k);
      }
      if(!lote.length){
        if(!vivos.size)break;
        await Promise.race(vivos);continue;
      }
      for(const {o,k} of lote)enCurso.set(o,k);
      const t=this.compila(lote).then(()=>{
        for(const {o,k} of lote){sabidos.add(k);if(lista)enCurso.set(o,null);else enCurso.delete(o)}
        vivos.delete(t);if(!this.muerto&&!propia)this.pide();
      });
      vivos.add(t);
    }
    if(!this.muerto)await Promise.all(vivos);
  }
  // Compilar sube también las texturas, y dos planos de 4096 juntos paraban la imagen. Las
  // grandes entran antes, soltando el hilo en cuanto se pasa de medio fotograma.
  async sube(lote){
    const ya=this.subidas||=new WeakMap();let t0=performance.now();
    for(const {o} of lote)for(const m of [o.material].flat())for(const t of [...MAPAS.map(k=>m?.[k]),...m?.userData?.texturas||[]]){
      const i=t?.image,lado=Math.max(i?.width||0,i?.height||0);
      if(!t?.isTexture||t.isRenderTargetTexture||lado<700||!t.version||i.complete===false||ya.get(t)===t.version)continue;
      if(performance.now()-t0>7){await respira();if(this.muerto)return;t0=performance.now()}
      ya.set(t,t.version);
      try{this.renderer.initTexture(t)}catch{}
    }
    if(performance.now()-t0>7)await respira();
  }
  async compila(lote){
    await this.sube(lote);if(this.muerto)return;
    const raiz=new T.Group();raiz.matrixWorldAutoUpdate=false;
    raiz.children=lote.map(q=>q.o);
    const antes=lote.map(({o})=>[o.visible,o.frustumCulled,o.children]);
    let tarea;
    for(const {o} of lote){o.visible=true;o.frustumCulled=false;o.children=[]}
    try{this.entorno(()=>{tarea=this.renderer.compileAsync(raiz,this.camera,this.scene)})}
    catch(e){tarea=Promise.reject(e)}
    finally{lote.forEach(({o},k)=>{[o.visible,o.frustumCulled,o.children]=antes[k]})}
    try{await tarea}catch(e){for(const {m} of lote)this.fallos.add(m)}
    for(const {o} of lote){
      for(const m of [o.material].flat())this.apunta(o,m);
      this.cola.delete(o);this.urgentes.delete(o);
    }
    this.vuelta++;this.n+=lote.length;
  }
  dispose(){
    if(this.muerto)return;
    this.muerto=true;this.cola.clear();this.urgentes.clear();
    if(this.renderer._renderObjectFunction===this.fn)this.renderer.setRenderObjectFunction(null);
    this.ahueca();
    this.boceto.liso.dispose();this.boceto.tinta.dispose();
  }
}
