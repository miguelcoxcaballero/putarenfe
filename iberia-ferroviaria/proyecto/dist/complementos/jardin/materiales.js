// Materiales del jardín. Parten de MeshStandardMaterial, así que valen en WebGPU y WebGL2.
// Si vendor/three.js exporta TSL se añaden balanceo y translucidez; si no, quedan quietos y opacos.
import * as T from '../../estaciones/vendor/three.js';
import {atlas,tierra} from './texturas.js';

const N=T.TSL||(T.positionLocal&&T.attribute?T:null);
export const conNodos=!!N;
export const modesto=()=>typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches;

function guarda(look,clave,crea){
  let m=look.materials.get(clave);
  if(!m){m=crea();m.name=clave;look.materials.set(clave,m)}
  return m;
}
// Balanceo: ola lenta que recorre el jardín más un temblor propio de cada hoja. En metros.
function balanceo(amplitud){
  const {positionLocal:p,attribute,time,vec3,sin}=N,v=attribute('viento','vec3'),t=time;
  const ola=sin(t.mul(.83).add(p.x.mul(.31)).add(p.z.mul(.23))).add(sin(t.mul(1.37).add(p.z.mul(.41)).add(v.y.mul(5)))).mul(.5);
  const temblor=sin(t.mul(2.9).add(v.y.mul(37)).add(p.y.mul(1.9))).mul(.34);
  const k=v.x.mul(amplitud);
  return p.add(vec3(ola.add(temblor).mul(k),temblor.sub(ola.abs().mul(.5)).mul(k).mul(.6),ola.mul(.6).sub(temblor).mul(k)));
}
// Luz que atraviesa la lámina: parte difusa por la cara opuesta y un brillo al mirar hacia el sol.
function translucida(m,fuerza){
  const {normalView,positionViewDirection,diffuseColor,vec3,texture,uv,attribute}=N;
  const paso=texture(m.roughnessMap,uv()).r;
  m.setupLightingModel=function(b){
    const modelo=Object.getPrototypeOf(this).setupLightingModel.call(this,b),directo=modelo.direct;
    modelo.direct=function(e,bb){
      const {lightDirection:l,lightColor:c,reflectedLight:r}=e;
      const detras=normalView.dot(l).negate().clamp(),mira=positionViewDirection.dot(l.negate()).clamp().pow(3);
      const verde=diffuseColor.rgb.mul(vec3(1.35,1.5,.42));
      r.directDiffuse.addAssign(verde.mul(c).mul(detras.mul(mira.mul(.9).add(.62)).mul(paso).mul(fuerza/Math.PI)));
      return directo.call(this,e,bb);
    };
    return modelo;
  };
  m.aoNode=attribute('viento','vec3').z;
  m.customProgramCacheKey=()=>'jardin-'+fuerza+(m.alphaTest>0?'-recorte':'');
}
export function follaje(look,{recorte=false,calle=false}={}){
  const clave='jardin-'+(calle?'calle':'hoja')+(recorte?'-recorte':'');
  return guarda(look,clave,()=>{
    const pobre=look.software||!look.detailed,lado=pobre||calle?512:1024;   // el jardín se crea antes que la calle
    const t=(look.jardinAtlas||=atlas(lado,pobre?1:4));
    const base={color:0xffffff,vertexColors:true,side:T.DoubleSide,map:t.map};
    if(recorte){
      base.alphaTest=.45;
      // El recorte suavizado sale por el canal alfa; se conserva el alfa del fondo para que
      // la conversión final a pantalla no oscurezca los contornos.
      if(look.detailed)Object.assign(base,{alphaToCoverage:true,blending:T.CustomBlending??5,blendSrc:201,blendDst:200,blendSrcAlpha:200,blendDstAlpha:201});
    }
    if(look.software)return new T.MeshLambertMaterial(base);
    const m=new T.MeshStandardMaterial({...base,roughness:1,metalness:0,roughnessMap:t.roughnessMap,envMapIntensity:1.1});
    m.color.setScalar(calle?1.38:1.16);
    if(look.detailed&&!modesto()){m.normalMap=t.normalMap;m.normalScale.setScalar(.8)}
    if(N){m.positionNode=balanceo(calle?.05:.022);translucida(m,calle?.9:1.15)}
    return m;
  });
}
export function mantillo(look){
  return guarda(look,'jardin-tierra',()=>{
    const t=tierra(look.detailed?4:1),base={color:0xffffff,vertexColors:true,map:t.map};
    t.map.repeat.set(1/1.6,1/1.6);t.normalMap.repeat.set(1/1.6,1/1.6);
    if(look.software)return new T.MeshLambertMaterial(base);
    const m=new T.MeshStandardMaterial({...base,roughness:.93,metalness:0,envMapIntensity:.6});
    if(look.detailed){m.normalMap=t.normalMap;m.normalScale.setScalar(.9)}
    return m;
  });
}
export function agua(look){
  return guarda(look,'jardin-agua',()=>{
    if(look.software)return new T.MeshLambertMaterial({color:0x26352b});
    const m=new T.MeshStandardMaterial({color:0x2f3b17,roughness:.06,metalness:.0,envMapIntensity:1.5});
    if(N&&N.normalView){
      const {positionWorld:p,time:t,sin,cos,vec3,transformNormalToView}=N;
      // Ondas cruzadas muy suaves: basta para que el reflejo se rompa.
      const a=sin(p.x.mul(5.1).add(t.mul(.9))).add(sin(p.z.mul(7.3).sub(t.mul(1.1)).add(p.x.mul(2.2)))).add(sin(p.x.mul(-11).add(p.z.mul(9)).add(t.mul(1.7))).mul(.5));
      const b=cos(p.z.mul(5.7).sub(t.mul(.8))).add(cos(p.x.mul(6.4).add(t).add(p.z.mul(3.1)))).add(cos(p.x.mul(9).add(p.z.mul(12)).sub(t.mul(1.5))).mul(.5));
      m.normalNode=transformNormalToView(vec3(a.mul(.0065),1,b.mul(.0065)).normalize());
    }
    return m;
  });
}
