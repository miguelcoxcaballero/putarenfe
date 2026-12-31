// Cielo: tabla de radiancia de atmosfera.js + sol, nubes ligeras, estrellas y el
// resplandor de la ciudad. La misma función pinta el fondo, da color a la bruma y
// alimenta la sonda de reflejos.
import {T,TSL,suave,limita} from './nucleo.js';
import {atmosfera,AZ,EL,SOL} from './atmosfera.js';

const mitad=v=>T.MathUtils.clamp(v,0,65000);
function aMedia(v){                                       // número → coma flotante de 16 bits
  f32[0]=v;const x=i32[0],s=x>>16&0x8000,e=(x>>23&255)-112,m=x>>13&1023;
  if(e<=0)return e<-10?s:s|((m|1024)>>(1-e));
  return e>=31?s|31743:s|e<<10|m;
}
const f32=new Float32Array(1),i32=new Int32Array(f32.buffer);

// Ruido de valor en mosaico, cuatro octavas sueltas (una por canal).
function ruido(n=128){
  const d=new Uint8Array(n*n*4);let s=9187;
  const azar=()=>(s=Math.imul(s^s>>>15,2246822519)+0x9e3779b9|0,((s^s>>>13)>>>0)/4294967296);
  for(let c=0;c<4;c++){
    const p=[8,16,32,64][c],g=Float32Array.from({length:p*p},azar);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const u=x/n*p,v=y/n*p,i=Math.floor(u),j=Math.floor(v);
      const a=u-i,b=v-j,A=a*a*a*(a*(a*6-15)+10),B=b*b*b*(b*(b*6-15)+10);
      const q=(k,l)=>g[(l%p)*p+k%p];
      d[(y*n+x)*4+c]=255*((q(i,j)*(1-A)+q(i+1,j)*A)*(1-B)+(q(i,j+1)*(1-A)+q(i+1,j+1)*A)*B);
    }
  }
  const t=new T.DataTexture(d,n,n,T.RGBAFormat,T.UnsignedByteType);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
  t.generateMipmaps=true;t.needsUpdate=true;
  return t;
}

export class Cielo{
  constructor(){
    const {uniform,texture,vec2,vec3,float,Fn}=TSL;
    this.lut=new T.DataTexture(new Uint16Array(AZ*EL*4),AZ,EL,T.RGBAFormat,T.HalfFloatType);
    this.lut.minFilter=this.lut.magFilter=T.LinearFilter;this.lut.wrapS=this.lut.wrapT=T.ClampToEdgeWrapping;
    this.ruido=ruido();
    this.u={
      sol:uniform(new T.Vector3(0,1,0)),                  // hacia el sol
      colorSol:uniform(new T.Color()),                    // irradiancia directa en el suelo
      arriba:uniform(new T.Color()),                      // radiancia media del cielo
      horizonte:uniform(new T.Color()),noche:uniform(0),resplandor:uniform(new T.Color()),
      suelo:uniform(new T.Color()),nubes:uniform(.42),volumen:uniform(0),fundido:uniform(new T.Vector3()),viento:uniform(new T.Vector2())
    };
    const u=this.u,L=texture(this.lut),N=texture(this.ruido);
    // Bóvedas de nubes. Hasta que estén pintadas, una textura vacía ocupa su sitio.
    const nada=this.nada=new T.DataTexture(new Uint8Array(4),1,1,T.RGBAFormat,T.UnsignedByteType);nada.needsUpdate=true;
    const V=this.bovedas=[0,1,2].map(()=>texture(nada));
    // Radiancia de la atmósfera limpia en una dirección (y≥0).
    this.aire=Fn(([d])=>{
      const el=TSL.asin(d.y.clamp(0,1));
      const plano=d.xz.div(d.xz.length().max(1e-4)),ps=u.sol.xz.div(u.sol.xz.length().max(1e-4));
      const az=TSL.acos(plano.dot(ps).clamp(-1,1)).div(Math.PI);
      const v=el.div(Math.PI*.5).sqrt();
      const c=L.sample(vec2(az,v)).level(0).rgb;
      const bajo=TSL.exp(d.y.max(0).mul(-5.5));
      return c.add(u.resplandor.mul(bajo.mul(.92).add(.08))).toVar();
    },{d:'vec3',return:'vec3'});
    // Cielo completo. `fino` añade disco solar y estrellas (el fondo; no la sonda).
    this.color=Fn(([d,fino])=>{
      const c=this.aire(d).toVar();
      const mu=d.dot(u.sol).toConst();
      // Nubes: un manto alto y fino y unos pocos cúmulos, proyectados en un plano.
      const alto=d.y.max(.012).toConst(),p=d.xz.div(alto.add(.09)).toConst();
      const a=N.sample(p.mul(.021).add(u.viento)).level(0).toConst();
      const b=N.sample(p.mul(.083).add(u.viento.mul(2.1)).add(vec2(.31,.17))).level(0).toConst();
      const forma=a.x.mul(.5).add(a.y.mul(.25)).add(b.x.mul(.15)).add(b.y.mul(.07)).add(b.z.mul(.045)).toConst();
      const cumulo=TSL.smoothstep(float(1).sub(u.nubes.mul(.62)).mul(.72),float(.71),forma).toVar();
      const hebra=N.sample(vec2(p.x.mul(.012).add(p.y.mul(.004)),p.y.mul(.055)).add(u.viento.mul(.6))).level(0);
      const cirro=TSL.smoothstep(.42,.95,hebra.x.mul(.55).add(hebra.y.mul(.3)).add(hebra.z.mul(.2))).mul(u.nubes).mul(.55);
      const lejos=TSL.smoothstep(.015,.2,d.y);
      // Volumétricas. El borde se recorta aquí, con ruido fino, a la resolución de la pantalla.
      const en=vec2(TSL.atan(d.x,d.z).div(Math.PI*2).add(1).fract(),TSL.asin(d.y.clamp(0,1)).div(Math.PI/2).sqrt()).toConst();
      const fina=N.sample(p.mul(.62).add(u.viento)).level(0).toConst(),en2=en.add(fina.xy.sub(.5).mul(vec2(.0014,.0036))).toConst();
      const v=V[0].sample(en2).level(0).mul(u.fundido.x).add(V[1].sample(en2).level(0).mul(u.fundido.y)).add(V[2].sample(en2).level(0).mul(u.fundido.z)).toConst();
      const corte=TSL.smoothstep(float(.05).add(fina.z.mul(.2)),.86,v.w).mul(TSL.smoothstep(.012,.07,d.y)).mul(u.volumen).toConst();
      const alfa=TSL.max(cumulo.mul(.86).mul(u.volumen.oneMinus()),cirro).mul(lejos).toVar();
      const g=float(.72),fase=float(1).sub(g.mul(g)).div(TSL.pow(float(1).add(g.mul(g)).sub(g.mul(2).mul(mu)),1.5)).mul(.07);
      const sombra=TSL.smoothstep(.45,.85,forma).mul(.45).oneMinus();
      const nube=u.colorSol.mul(fase.add(.052)).mul(sombra).add(u.arriba.mul(.82)).add(u.horizonte.mul(.2)).add(u.resplandor.mul(.75));
      const plata=float(.045).add(fase.mul(.62)).add(.062).toConst();
      const masa=u.colorSol.mul(plata).mul(v.x).mul(1.42).add(u.arriba.mul(v.y).mul(.78)).add(u.horizonte.mul(.12)).add(u.resplandor.mul(v.y.mul(-.45).add(.8)));
      c.assign(TSL.mix(c,nube,alfa));
      const limpio=c.toConst();
      c.assign(TSL.mix(c,TSL.mix(limpio,masa,v.z.clamp(.25,1)),corte));
      alfa.assign(TSL.max(alfa,corte));
      // Disco y aureola del sol. El disco es algo mayor que el real para que el
      // resplandor tenga de qué tirar sin parpadear.
      const disco=TSL.smoothstep(.99993,.99997,mu).mul(26).mul(fino);
      const halo=TSL.pow(mu.max(0),900).mul(.55);
      c.addAssign(u.colorSol.mul(disco.add(halo)).mul(alfa.mul(.93).oneMinus()).mul(TSL.smoothstep(-.01,.01,d.y)));
      // Estrellas: pocas, que esto es una ciudad.
      const q=d.xz.div(d.y.add(.35)).mul(95).toConst(),celda=q.floor().toConst();
      const h=TSL.fract(TSL.sin(celda.dot(vec2(127.1,311.7))).mul(43758.5453)).toConst();
      const punto=TSL.smoothstep(.12,.0,q.fract().sub(.5).length());
      c.addAssign(vec3(.75,.85,1).mul(punto).mul(TSL.smoothstep(.985,1,h)).mul(u.noche).mul(.05).mul(alfa.oneMinus()).mul(TSL.smoothstep(.12,.5,d.y)).mul(fino));
      // Bajo el horizonte: el suelo visto desde lejos, fundido con la bruma.
      const baja=TSL.smoothstep(0,-.16,d.y);
      return TSL.mix(c,TSL.mix(u.horizonte,u.suelo,.55),baja).max(0);
    },{d:'vec3',fino:'float',return:'vec3'});
    const m=this.material=new T.MeshBasicNodeMaterial({side:T.BackSide,depthWrite:false,fog:false});
    m.name='Cielo';m.toneMapped=true;
    this.fino=TSL.uniform(1);
    m.colorNode=this.color(TSL.positionLocal.normalize(),this.fino);
    this.malla=new T.Mesh(new T.IcosahedronGeometry(1,3),m);
    this.malla.name='Cielo';this.malla.frustumCulled=false;this.malla.renderOrder=-50;
    this.malla.castShadow=this.malla.receiveShadow=false;
    this.clave='';
  }
  // elevación y guiñada como en renderer.js: el sol está en (sen·cos, sen, cos·cos).
  dia({elevation,yaw,cloud=.25,fog=0}){
    const e=limita(elevation,-.35,1.5),clave=[e.toFixed(3),yaw.toFixed(3),cloud.toFixed(2),fog.toFixed(2)].join();
    if(clave===this.clave)return false;
    this.clave=clave;
    const a=this.datos=atmosfera({elevacion:e}),u=this.u,noche=suave(.03,-.14,e);
    const d=this.lut.image.data;
    for(let i=0;i<d.length;i++)d[i]=aMedia(mitad(a.datos[i]));
    this.lut.needsUpdate=true;
    u.sol.value.set(Math.sin(yaw)*Math.cos(e),Math.sin(e),Math.cos(yaw)*Math.cos(e));
    // De noche la luz directa es la luna: tenue y fría, desde donde quedó el sol.
    u.colorSol.value.setRGB(...a.sol);
    u.arriba.value.setRGB(...a.cielo);u.horizonte.value.setRGB(...a.horizonte);
    u.noche.value=noche;
    u.resplandor.value.setRGB(.030,.0245,.021).multiplyScalar(noche*1.15);
    const nocturno=[.0032,.0045,.0085].map(v=>v*noche);
    u.arriba.value.r+=nocturno[0]+.0035*noche;u.arriba.value.g+=nocturno[1]+.003*noche;u.arriba.value.b+=nocturno[2]+.0026*noche;
    u.horizonte.value.r+=.028*noche;u.horizonte.value.g+=.0235*noche;u.horizonte.value.b+=.021*noche;
    const directa=Math.max(0,Math.sin(e));
    const velo=limita((cloud-.25)*1.21+fog*.21,0,1);
    u.nubes.value=.105+1.141*cloud;
    // Parte de la luz interceptada por las nubes reilumina el suelo como
    // componente difusa, con menos contraste y sin apagar la estación.
    for(const k of ['r','g','b'])u.arriba.value[k]+=u.colorSol.value[k]*directa*velo*.43/Math.PI;
    u.horizonte.value.lerp(u.arriba.value,.5*velo);
    u.colorSol.value.multiplyScalar(1-.923*velo);
    const lumb=c=>(u.arriba.value[c]+u.colorSol.value[c]*directa/Math.PI)*.24;
    u.suelo.value.setRGB(lumb('r')*1.04,lumb('g'),lumb('b')*.94);
    this.noche=noche;this.elevacion=e;
    return true;
  }
  enlazaNubes(texturas){this.bovedas.forEach((n,i)=>{n.value=texturas[i]})}
  sigue(camera){
    this.malla.position.setFromMatrixPosition(camera.matrixWorld);
    this.malla.scale.setScalar(camera.far*.62);
    this.malla.updateMatrixWorld();
  }
  dispose(){this.nada.dispose();this.lut.dispose();this.ruido.dispose();this.material.dispose();this.malla.geometry.dispose()}
}
export {SOL};
