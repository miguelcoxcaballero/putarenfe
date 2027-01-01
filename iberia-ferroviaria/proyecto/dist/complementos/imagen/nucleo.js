// Piezas comunes. El paquete de Three del visor no exporta todas las clases base,
// pero todas están dentro: se recuperan por su cadena de prototipos, de modo que
// solo hay UNA copia de Three y no hace falta tocar el vendor.
import * as T from '../../estaciones/vendor/three.js';
export {T};
export const TSL=T.TSL;
export const hayNodos=!!(TSL&&T.RenderTarget&&T.NodeMaterial&&T.MeshBasicNodeMaterial&&T.DepthTexture);
const padre=c=>c&&Object.getPrototypeOf(c);
export const Luz=T.Light||padre(T.DirectionalLight);
export const NodoLuz=()=>T.AnalyticLightNode||padre(T.HemisphereLight.prototype._lightNode);
export const NodoSombra=()=>T.ShadowNode||TSL.shadow(new T.DirectionalLight()).constructor;
export const NodoSombraBase=()=>T.ShadowBaseNode||padre(NodoSombra());
export const SIN_MEZCLA=0,MEZCLA_PROPIA=5,SUMA=100,UNO=201,ENTERO_SIN_SIGNO=1014;

// Un triángulo que cubre la pantalla con un material de nodos.
let geometria=null;const camara=new T.OrthographicCamera(-1,1,1,-1,0,1);
export function triangulo(){
  if(!geometria){
    geometria=new T.BufferGeometry();
    geometria.setAttribute('position',new T.Float32BufferAttribute([-1,3,0,-1,-1,0,3,-1,0],3));
    geometria.setAttribute('uv',new T.Float32BufferAttribute([0,-1,0,1,2,1],2));
  }
  return geometria;
}
export class Pase{
  constructor(renderer,nombre,nodo,opciones={}){
    this.renderer=renderer;
    const m=this.material=new T.NodeMaterial();
    m.name='Imagen · '+nombre;m.depthTest=m.depthWrite=false;m.fog=false;m.lights=false;m.toneMapped=false;
    m.blending=opciones.suma?MEZCLA_PROPIA:SIN_MEZCLA;
    if(opciones.suma){
      m.blendEquation=m.blendEquationAlpha=SUMA;m.blendSrc=m.blendDst=m.blendSrcAlpha=m.blendDstAlpha=UNO;m.transparent=true;
    }
    m.vertexNode=TSL.vec4(TSL.positionGeometry.xy,0,1);
    m.fragmentNode=nodo;
    this.malla=new T.Mesh(triangulo(),m);
    this.malla.frustumCulled=false;this.malla.name=m.name;
    this.suma=!!opciones.suma;
  }
  // destino null: el lienzo. No borra salvo que se pida: el triángulo lo cubre todo.
  dibuja(destino,nivel=0,cara=0){
    const r=this.renderer;
    r.setRenderTarget(destino,cara,nivel);
    r.autoClear=false;
    r.render(this.malla,camara);
  }
  // Compila el pase para ese destino sin dibujarlo ni parar la página.
  prepara(destino){
    const r=this.renderer,t=r.getRenderTarget(),m=r.getMRT?.()??null;
    r.setRenderTarget(destino);r.setMRT?.(null);
    try{return r.compileAsync(this.malla,camara).catch(()=>{})}
    finally{r.setRenderTarget(t);r.setMRT?.(m)}
  }
  dispose(){this.material.dispose()}
}
export function lienzoMedio(w,h,opciones={}){
  const rt=new T.RenderTarget(w,h,{type:T.HalfFloatType,format:T.RGBAFormat,depthBuffer:false,
    minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,...opciones});
  return rt;
}
export const limita=(v,a,b)=>Math.min(b,Math.max(a,v));
export const suave=(a,b,v)=>{const t=limita((v-a)/(b-a),0,1);return t*t*(3-2*t)};
