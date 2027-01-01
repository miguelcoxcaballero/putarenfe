// Lectura de `viajeros.bin` y mallas instanciadas. Todos los cuerpos y objetos comparten
// un material, un atlas y la textura de movimiento: una llamada de dibujo por malla y nivel.
import * as T from '../../estaciones/vendor/three.js';
import {NH,FILAS,COLUMNAS} from './animacion.js';

const abrir=async(url,señal)=>{
  const r=await fetch(url,{signal:señal});
  if(!r.ok)throw Error('No se pudo leer '+url);
  const b=await r.arrayBuffer(),u=new Uint8Array(b);
  if(u[0]!==31||u[1]!==139)return b;                // el servidor ya lo descomprimió
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
};
const desplano=(u,o,n,comp)=>{
  const q=new Uint16Array(n*comp);
  for(let c=0;c<comp;c++){let a=0;const p=o+c*n*2;
    for(let i=0;i<n;i++){const z=u[p+i]|u[p+n+i]<<8;a=(a+((z>>>1)^-(z&1)))&65535;q[i*comp+c]=a}}
  return q;
};
const desplano8=(u,o,n,comp)=>{
  const q=new Uint8Array(n*comp);
  for(let c=0;c<comp;c++){let a=0;const p=o+c*n;for(let i=0;i<n;i++){a=(a+u[p+i])&255;q[i*comp+c]=a}}
  return q;
};
function leerMalla(u,m,lods){
  const n=m.n,[op,on,ou,oh,ow,oz,oi]=m.o;
  const P=desplano(u,op,n,3),N=desplano8(u,on,n,2),U=desplano(u,ou,n,2),H=desplano8(u,oh,n,3),W=desplano8(u,ow,n,2),Z=desplano8(u,oz,n,1);
  const pos=new Float32Array(n*3),nor=new Float32Array(n*3),uv=new Float32Array(n*2),hueso=new Uint8Array(n*4),peso=new Uint8Array(n*4);
  for(let i=0;i<n;i++){
    for(let k=0;k<3;k++)pos[i*3+k]=m.min[k]+(m.max[k]-m.min[k])*P[i*3+k]/4095;
    let x=N[i*2]/127.5-1,y=N[i*2+1]/127.5-1;const z=1-Math.abs(x)-Math.abs(y);
    if(z<0){const a=x;x=(1-Math.abs(y))*(a<0?-1:1);y=(1-Math.abs(a))*(y<0?-1:1)}
    const l=1/Math.hypot(x,y,z);nor[i*3]=x*l;nor[i*3+1]=y*l;nor[i*3+2]=z*l;
    uv[i*2]=U[i*2]/65535;uv[i*2+1]=U[i*2+1]/65535;
    hueso[i*4]=H[i*3];hueso[i*4+1]=H[i*3+1];hueso[i*4+2]=H[i*3+2];hueso[i*4+3]=Z[i];
    peso[i*4]=W[i*2];peso[i*4+1]=W[i*2+1];peso[i*4+2]=255-W[i*2]-W[i*2+1];
  }
  const total=m.lod.reduce((a,l)=>a+l[1],0),ix=new Uint16Array(total);let h=0;
  for(let i=0;i<total;i++){const d=u[oi+i]|u[oi+total+i]<<8;ix[i]=h-d;if(!d)h++}
  const at={position:new T.BufferAttribute(pos,3),normal:new T.BufferAttribute(nor,3),uv:new T.BufferAttribute(uv,2),
    hueso:new T.BufferAttribute(hueso,4,true),peso:new T.BufferAttribute(peso,4,true)};
  return m.lod.map(([a,c])=>({at,ix:ix.slice(a,a+c),tri:c/3}));
}
export async function cargarModelos(señal){
  const b=await abrir(new URL('./viajeros.bin',import.meta.url),señal);
  const l=new DataView(b).getUint32(0,true),cab=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,l)));
  const u=new Uint8Array(b,4+l);
  for(const c of cab.cuerpos)c.niveles=[...leerMalla(u,c),...leerMalla(u,c.lejos)];
  for(const c of cab.atrezo)c.niveles=leerMalla(u,c);
  return cab;
}

// Una malla con sus datos por instancia: sitio y giro, movimiento y colores.
export class Lote{
  constructor(nombre,nivel,material,sombra,capas=1){
    this.capas=capas;
    const g=this.g=new T.InstancedBufferGeometry();
    for(const [k,a] of Object.entries(nivel.at))g.setAttribute(k,a);
    g.setIndex(new T.BufferAttribute(nivel.ix,1));g.instanceCount=0;
    this.tri=nivel.tri;this.cap=0;this.n=0;
    this.malla=new T.Mesh(g,material);this.malla.name=nombre;this.malla.frustumCulled=false;
    this.malla.castShadow=sombra;this.malla.receiveShadow=true;this.malla.visible=false;
    this.crecer(8);
  }
  crecer(n){
    // Cuatro vec4 por persona en un único búfer. Con cinco atributos de
    // vértice, cuatro búferes separados superarían el límite básico de WebGPU.
    const a=new Float32Array(n*16);if(this.d)a.set(this.d.array);
    this.cap=n;this.d=new T.InstancedInterleavedBuffer(a,16);
    this.d.setUsage(T.DynamicDrawUsage);
    for(let i=0;i<4;i++)this.g.setAttribute('i'+i,new T.InterleavedBufferAttribute(this.d,4,i*4));
  }
  poner(E,p,acento,marcas){
   for(let capa=0;capa<this.capas;capa++){
    if(this.n===this.cap)this.crecer(this.cap*2);
    const o=this.n++*16,A=this.d.array;
    A[o]=E.x;A[o+1]=E.y;A[o+2]=E.z;A[o+3]=E.yaw;
    A[o+4]=E.f0+E.f1*2048;A[o+5]=E.m;A[o+6]=p.escala+capa*4;A[o+7]=p.columna;
    A[o+8]=p.piel;A[o+9]=p.pelo;A[o+10]=p.abrigo;A[o+11]=p.camisa;
    A[o+12]=p.pantalon;A[o+13]=p.zapato;A[o+14]=acento;A[o+15]=marcas*2+E.v;
   }
  }
  cerrar(){
    const g=this.g,n=this.n;
    this.malla.visible=n>0;g.instanceCount=n;
    if(n){this.d.clearUpdateRanges();this.d.addUpdateRange(0,n*16);this.d.needsUpdate=true}
    this.n=0;return n;
  }
}

// Sombra de contacto: tres manchas suaves, bajo el cuerpo y bajo cada pie.
export function mallaSombra(){
  const pos=[],uv=[],hu=[],pe=[],ix=[];
  [[27,.50,.42,1],[17,.17,.23,2],[21,.17,.23,2]].forEach(([h,a,b,z],k)=>{
    for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){pos.push(x*a,0,y*b);uv.push(x*.5+.5,y*.5+.5);hu.push(h,h,h,z);pe.push(255,0,0,0)}
    const o=k*4;ix.push(o,o+2,o+1,o,o+3,o+2);
  });
  const nor=new Float32Array(36);for(let i=1;i<36;i+=3)nor[i]=1;
  return {ix:new Uint16Array(ix),tri:6,at:{position:new T.BufferAttribute(new Float32Array(pos),3),normal:new T.BufferAttribute(nor,3),
    uv:new T.BufferAttribute(new Float32Array(uv),2),hueso:new T.BufferAttribute(new Uint8Array(hu),4,true),peso:new T.BufferAttribute(new Uint8Array(pe),4,true)}};
}

export function texturaMovimiento(cuerpos){
  const w=cuerpos*COLUMNAS,h=FILAS,d=new Float32Array(w*h*4),q=new Uint16Array(w*h*4);
  const t=new T.DataTexture(q,w,h,T.RGBAFormat,T.HalfFloatType);
  t.minFilter=t.magFilter=T.NearestFilter;t.generateMipmaps=false;t.colorSpace='';t.name='Viajeros · movimiento';
  return {t,d,w,h,q};
}
// Conversión a media precisión, en bloque.
const f32=new Float32Array(1),u32=new Uint32Array(f32.buffer);
export function aMedia(d,q){
  for(let i=0;i<d.length;i++){
    f32[0]=d[i];const x=u32[0],s=x>>>16&0x8000,e=(x>>>23&255)-112,m=x>>>13&1023;
    q[i]=e<=0?s:e>30?s|0x7bff:Math.min(s|0x7bff,(s|e<<10|m)+(x>>>12&1));
  }
}

const NODOS=['Fn','attribute','textureLoad','texture','uv','vec2','vec3','vec4','ivec2','int','float','mix','floor','mod','varying','normalLocal','cross','dot','normalize','select','sin','cos','sign','normalMap','screenCoordinate','fract','smoothstep','length','pow','max'];
export const compatible=()=>!!(T.TSL&&T.MeshStandardNodeMaterial&&T.MeshBasicNodeMaterial&&T.InstancedBufferGeometry&&T.InstancedInterleavedBuffer&&T.HalfFloatType!==undefined&&T.NearestFilter!==undefined&&
  NODOS.every(n=>n in T.TSL)&&typeof DecompressionStream==='function');

// Atlas de color: multiplica el tinte de cada zona. .3185 = blanco del atlas (0,6 en sRGB) en lineal.
const BLANCO=.3185;
// Suavidad de la gente: [metros que encoge el cuerpo macizo, metros que sobresale la última
// capa, número de capas, cuánto se ablanda la textura].
const SUAVIDAD=[[0,.0165,3,2.2],[.004,.018,4,2.6],[.008,.028,5,3.2],[.012,.042,6,3.8],[.016,.06,7,4.4]];
const [DENTRO,FUERA,CAPAS,BLANDO]=SUAVIDAD[(globalThis.iberiaSuavidad??2)-1];
export {CAPAS};
// Opacidad de cada capa para que, sumadas, el contorno caiga en curva suave de dentro afuera.
const CUBRE=i=>{const t=(CAPAS-i)/(CAPAS+1);return t*t*(3-2*t)};
const OPACA=Array.from({length:CAPAS},(_,i)=>1-(1-CUBRE(i))/(1-CUBRE(i+1)));
export function crearMateriales({movimiento,color,relieve,detalle}){
  const {Fn,attribute,textureLoad,texture,uv,vec2,vec3,vec4,ivec2,int,float,mix,floor,mod,varying,normalLocal,cross,dot,normalize,select,sin,cos,normalMap,screenCoordinate,fract,smoothstep,length,pow}=T.TSL;
  const i0=attribute('i0','vec4'),i1=attribute('i1','vec4'),i2=attribute('i2','vec4'),i3=attribute('i3','vec4');
  const hu=attribute('hueso','vec4'),pe=attribute('peso','vec4');
  const rota=(q,v)=>v.add(cross(q.xyz,cross(q.xyz,v).add(v.mul(q.w))).mul(2));
  // Esqueleto: tres huesos por vértice, dos fotogramas mezclados.
  // Con capa propia (imagen/siluetas.js) el cuerpo va entero: el desenfoque lo pone la imagen.
  const encoge=T.TSL.uniform(DENTRO);encoge.de=DENTRO;
  const mover=(sombra,capa)=>Fn(()=>{
    const f0=mod(i1.x,2048).add(.5).toInt().toVar(),f1=floor(i1.x.div(2048)).add(.5).toInt().toVar(),m=i1.y,col=i1.w.add(.5).toInt().toVar();
    const p=attribute('position','vec3'),n=attribute('normal','vec3'),P=vec3(0).toVar();
    let N=null;            // sin variable propia: el compilador de nodos descartaría sus sumas por «no leídas»
    for(const [h,w] of (sombra?[[hu.x,pe.x]]:[[hu.x,pe.x],[hu.y,pe.y],[hu.z,pe.z]])){
      const x=col.add(h.mul(255).add(.5).toInt().mul(2)).toVar();
      const qa=textureLoad(movimiento,ivec2(x,f0)),qb=textureLoad(movimiento,ivec2(x,f1)).toVar();
      const ta=textureLoad(movimiento,ivec2(x.add(1),f0)),tb=textureLoad(movimiento,ivec2(x.add(1),f1));
      const q=normalize(mix(qa,qb.mul(select(dot(qa,qb).lessThan(0),float(-1),float(1))),m)).toVar(),t=mix(ta,tb,m).toVar();
      if(sombra){
        // Solo interesa por dónde pisa el pie; el tobillo lleva el centro algo adelante.
        const pie=hu.w.mul(255).greaterThan(1.5);
        const c=select(pie,rota(q,vec3(select(h.mul(255).lessThan(19),.1,-.1),.03,.03)).add(t.xyz),vec3(0,0,0));
        P.assign(vec3(c.x,select(pie,c.y.max(0).mul(.02),0),c.z).add(p).add(vec3(0,.014,0)));
      }else{
        P.addAssign(rota(q,p.mul(t.w)).add(t.xyz).mul(w));const a=rota(q,n).mul(w);N=N?N.add(a):a;
      }
    }
    if(!sombra){
      // Correas de mochila (8) y bandolera (9): solo si esta persona las lleva.
      const z=hu.w.mul(255),k=floor(i3.w.div(2)).toVar();
      P.mulAssign(select(z.greaterThan(8.5),select(k.greaterThan(1.5),float(1),float(0)),select(z.greaterThan(7.5),select(mod(k,2).greaterThan(.5),float(1),float(0)),float(1))));
    }
    if(!sombra)P.addAssign(normalize(N).mul(capa?floor(i1.z.div(4)).add(1).mul((DENTRO+FUERA)/CAPAS).sub(DENTRO):encoge.negate()));
    const s=sin(i0.w),c=cos(i0.w),g=v=>vec3(v.x.mul(c).add(v.z.mul(s)),v.y,v.z.mul(c).sub(v.x.mul(s)));
    if(!sombra)normalLocal.assign(normalize(g(N)));
    return g(P.mul(mod(i1.z,4))).add(i0.xyz);
  })();
  const zona=hu.w.mul(255);
  const tinte=Fn(()=>{
    const z=zona,k=select(z.lessThan(1.5),i2.x,select(z.lessThan(2.5),i2.y,select(z.lessThan(3.5),i2.z,select(z.lessThan(4.5),i2.w,select(z.lessThan(5.5),i3.x,select(z.lessThan(6.5),i3.y,i3.z)))))).toVar();
    const c=vec3(floor(k.div(65536)),floor(mod(k.div(256),256)),mod(k,256)).div(255);
    return select(z.lessThan(.5),vec3(1),pow(c,vec3(2.2)));
  });
  const vT=varying(tinte(),'vTinte'),vR=varying(select(zona.lessThan(.5),.45,select(zona.lessThan(1.5),.52,select(zona.lessThan(2.5),.50,select(zona.lessThan(5.5),.86,select(zona.lessThan(6.5),.42,.62))))),'vRug');
  const fund=varying(mod(i3.w,2),'vFundido');
  // La gente es suave en sí misma: el cuerpo es macizo y alrededor lleva tres capas finas, cada
  // vez más transparentes, que funden el contorno con lo que haya detrás. Se comparan con la
  // profundidad de la escena, así que lo que pasa por delante ni se entera.
  const {normalViewGeometry,positionViewDirection}=T.TSL;
  const trama=fract(fract(dot(screenCoordinate.xy.floor(),vec2(.06711056,.00583715))).mul(52.9829189));
  const viste=(m,pos,blando)=>{
    m.positionNode=pos;m.roughnessNode=vR;
    m.colorNode=vec4(vT.mul(texture(color,uv()).bias(blando).rgb).div(BLANCO),1);
    return m;
  };
  const cuerpo=viste(new T.MeshStandardNodeMaterial({metalness:0,roughness:.8}),mover(false),BLANDO*.45);cuerpo.name='Viajeros';
  if(detalle&&relieve){const r=texture(relieve,uv()).xy.mul(2).sub(1);cuerpo.normalNode=normalMap(vec3(r,float(1).sub(dot(r,r)).max(.04).sqrt()).mul(.5).add(.5),vec2(.7,.7))}
  // Aparición y desaparición por tramado.
  cuerpo.maskNode=fund.greaterThan(trama.mul(.985));
  const borde=viste(new T.MeshStandardNodeMaterial({metalness:0,roughness:.8,transparent:true,depthWrite:false}),mover(false,true),BLANDO);borde.name='Viajeros · contorno';
  const filo=dot(normalize(normalViewGeometry),positionViewDirection).abs();
  borde.opacityNode=smoothstep(0,.5,filo).mul(varying(OPACA.reduceRight((q,a,i)=>select(floor(i1.z.div(4)).lessThan(i+.5),float(a),q),float(0)),'vCapa')).mul(fund);
  cuerpo.userData.borde=borde;cuerpo.userData.encoge=encoge;cuerpo.addEventListener('dispose',()=>borde.dispose());
  const s=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,color:0});
  s.name='Viajeros · contacto';s.polygonOffset=true;s.polygonOffsetFactor=-1;s.polygonOffsetUnits=-2;
  s.positionNode=mover(true);
  const r=length(uv().sub(.5)).mul(2),tipo=varying(zona,'vTipo');
  s.colorNode=vec3(.02,.02,.03);
  s.opacityNode=pow(smoothstep(1,0,r),1.5).mul(select(tipo.greaterThan(1.5),.50,.30)).mul(fund);
  return {cuerpo,sombra:s};
}

// Accesorio articulado en la misma ranura de mano que el teléfono.
function rigida(piezas,hueso){
  const pos=[],nor=[],uv=[],hu=[],pe=[],ix=[];
  for(const [g,zona] of piezas){
    const k=pos.length/3,a=g.attributes;
    pos.push(...a.position.array);nor.push(...a.normal.array);for(const i of g.index.array)ix.push(k+i);
    for(let i=0;i<a.position.count;i++){uv.push(.001,.001);hu.push(hueso,hueso,hueso,zona);pe.push(255,0,0,0)}
    g.dispose();
  }
  return {ix:new Uint16Array(ix),tri:ix.length/3,at:{
    position:new T.BufferAttribute(new Float32Array(pos),3),normal:new T.BufferAttribute(new Float32Array(nor),3),
    uv:new T.BufferAttribute(new Float32Array(uv),2),hueso:new T.BufferAttribute(new Uint8Array(hu),4,true),
    peso:new T.BufferAttribute(new Uint8Array(pe),4,true)}};
}
// Lector de billetes: carcasa, pantalla encendida, teclas y correa.
export function terminal(){
  const c=(x,y,z,w,h,d)=>new T.BoxGeometry(w,h,d).translate(x,y,z);
  return rigida([[c(0,.02,0,.078,.168,.019),6],[c(0,.045,.0102,.064,.092,.0016),7],[c(0,-.032,.0102,.05,.022,.0016),3],
    [c(0,.109,-.006,.066,.018,.032),6],[c(.041,.03,0,.004,.05,.012),7]],24);
}
// Gorra de plato a la medida de cada cabeza (reposo del propio cuerpo).
export function gorra(cuerpo){
  const a=cuerpo.niveles[0].at,P=a.position.array,Z=a.hueso.array,pts=[];let y1=-9;
  for(let i=0;i<P.length/3;i++)if(Z[i*4]===4&&P[i*3+1]>y1)y1=P[i*3+1];
  for(let i=0;i<P.length/3;i++)if(Z[i*4]===4&&P[i*3+1]>y1-.085&&P[i*3+1]<y1-.035)pts.push(i*3);
  let x0=9,x1=-9,z0=9,z1=-9;for(const i of pts){x0=Math.min(x0,P[i]);x1=Math.max(x1,P[i]);z0=Math.min(z0,P[i+2]);z1=Math.max(z1,P[i+2])}
  const rx=Math.max(.078,(x1-x0)*.5+.006),rz=Math.max(.095,(z1-z0)*.5+.006),cx=(x0+x1)*.5,cz=(z0+z1)*.5,y=y1-.062;
  const aro=(r0,r1,h,o)=>new T.CylinderGeometry(r1,r0,h,26,1).scale(rx,1,rz).rotateX(-.10).translate(cx,y+o,cz-o*.1);
  const visera=new T.CylinderGeometry(1,1,.005,20,1,false,-1.12,2.24).scale(rx*1.0,1,rz*1.34).rotateX(.34).translate(cx,y-.003,cz+.004);
  return rigida([[aro(1.02,1.03,.046,.018),7],[aro(1.035,1.24,.030,.056),3],[aro(1.24,1.10,.018,.080),3],[visera,6],
    [new T.BoxGeometry(.026,.022,.006).translate(cx,y+.022,cz+rz*1.045),4]],4);
}
export function detector(){
  const pos=[],nor=[],uv=[],hu=[],pe=[],ix=[];
  function pieza(x,y,z,w,h,d,color){
    const g=new T.BoxGeometry(w,h,d).translate(x,y,z),k=pos.length/3;
    pos.push(...g.attributes.position.array);nor.push(...g.attributes.normal.array);
    for(const i of g.index.array)ix.push(k+i);
    for(let i=0;i<g.attributes.position.count;i++){
      uv.push(.001,.001);hu.push(24,24,24,color);pe.push(255,0,0,0);
    }
    g.dispose();
  }
  pieza(0,0,0,.033,.171,.037,6);
  pieza(0,.085,0,.058,.027,.049,7);
  pieza(0,.225,0,.088,.26,.026,5);
  pieza(0,.357,0,.071,.013,.024,6);
  pieza(.045,.126,0,.005,.041,.013,7);
  for(const z of [-.014,.014])pieza(0,.198,z,.019,.084,.003,7);
  return {ix:new Uint16Array(ix),tri:ix.length/3,at:{
    position:new T.BufferAttribute(new Float32Array(pos),3),normal:new T.BufferAttribute(new Float32Array(nor),3),
    uv:new T.BufferAttribute(new Float32Array(uv),2),hueso:new T.BufferAttribute(new Uint8Array(hu),4,true),
    peso:new T.BufferAttribute(new Uint8Array(pe),4,true)}};
}
