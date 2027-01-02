// Relieve cartográfico de una sola malla. La cartografía en planta sigue
// siendo la base del visor y la única capa obligatoria. TFC1 se documenta
// en tools/complementos/ciudad/FORMATO.md.
import * as T from '../../estaciones/vendor/three.js';
import {descomprime} from '../estaciones3d/lector.js';
import {respira} from '../turno.js';

const raiz=globalThis.TENFE_COMPLEMENTOS_ROOT?
  new URL('ciudad/datos/',new URL(globalThis.TENFE_COMPLEMENTOS_ROOT.replace(/\/?$/,'/'),location.href)):
  new URL('datos/',import.meta.url);
let indice;
const catalogo=()=>indice??=fetch(new URL('indice.json',raiz)).then(r=>r.ok?r.json():null).catch(()=>null);

function enteros(bytes){
  const v=new Uint32Array(bytes.length);
  let i=0,total=0;
  while(i<bytes.length){
    let x=0,b,k=0;
    do{
      if(i>=bytes.length||k>28)throw Error('Columna de relieve incompleta');
      b=bytes[i++];x|=(b&127)<<k;k+=7;
    }while(b&128);
    v[total++]=x>>>0;
  }
  return v.subarray(0,total);
}
const delta=u=>(u>>>1)^-(u&1);
export function leerRelieve(buf,layout){
  const vista=new DataView(buf);
  if(vista.getUint32(0)!==0x54464331)throw Error('No es una capa de relieve TFC1');
  const n=vista.getUint32(4,true),cab=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,8,n)));
  const columna=(nombre,prefix='ed.')=>{
    const [offset,size]=cab.columnas[prefix+nombre]||[0,0];
    return new Uint8Array(buf,8+n+offset,size);
  };
  const contornos=enteros(columna('anillos')),vertices=enteros(columna('vertices'));
  const base=enteros(columna('base')),alero=enteros(columna('alero')),tejado=enteros(columna('tejado'));
  const marca=columna('marca'),xy=enteros(columna('xy'));
  const origen=layout.origin||cab.marco.origen,rad=(layout.bearing??cab.marco.rumbo)*Math.PI/180;
  const e0=(origen.lon-cab.ref.lon)*cab.kx,n0=(origen.lat-cab.ref.lat)*cab.kz;
  const c=Math.cos(rad),s=Math.sin(rad),paso=cab.paso;
  function local(e,n){
    const E=e-e0,N=n-n0;
    return new T.Vector2(-E*c+N*s,E*s+N*c);
  }
  const edificios=[];
  let t=0,j=0,e=0,norte=0;
  for(let i=0;i<contornos.length;i++){
    const anillos=[];
    for(let k=0;k<contornos[i];k++){
      const anillo=[],m=vertices[j++];
      for(let q=0;q<m;q++){
        e+=delta(xy[t++]);norte+=delta(xy[t++]);
        anillo.push(local(e*paso,norte*paso));
      }
      if(anillo.length>=3)anillos.push(anillo);
    }
    const abajo=base[i]*paso,arriba=(alero[i]+tejado[i]*.5)*paso;
    if(anillos.length&&arriba>abajo)edificios.push({anillos,abajo,arriba,marca:marca[i]});
  }
  if(t!==xy.length||j!==vertices.length)throw Error('Longitudes de anillo inconsistentes');
  const hitos=(cab.marcas||[]).map(h=>{
    const v=local(h.e,h.n);
    return {x:v.x,y:h.alto,z:v.y,nombre:h.nombre,tipo:h.tipo};
  });
  // El arbolado comparte la referencia y la compresión de la manzana.
  // Guardar las posiciones evita volver a descargar el TFC1 al abrirla.
  const forma=columna('forma','arb.'),arboles=[];
  if(forma.length>40){
    const pares=enteros(columna('xy','arb.'));
    let e=0,n=0;
    for(let i=0;i<forma.length&&i*2+1<pares.length;i++){
      e+=delta(pares[i*2]);n+=delta(pares[i*2+1]);
      const {x,y}=local(e*paso,n*paso);
      arboles.push({x,z:y,alto:(forma[i]&63)/2,porte:forma[i]>>6});
    }
  }
  return {edificios,hitos,cab,arboles:arboles.length>40?arboles:null};
}

function desdePlanta(layout){
  const edificios=[];
  for(const poly of layout.urban?.blocks||[]){
    if(poly.length<3)continue;
    const anillo=poly.map(([x,z])=>new T.Vector2(x,z));
    if(anillo[0].equals(anillo.at(-1)))anillo.pop();
    if(anillo.length<3)continue;
    if(!T.ShapeUtils.isClockWise(anillo))anillo.reverse();
    // Altura simbólica uniforme. No se asignan plantas ficticias a una manzana.
    edificios.push({anillos:[anillo],abajo:0,arriba:1.75,marca:1});
  }
  return {edificios,hitos:[],cab:null};
}

function zonaEstacion(layout){
  const huellas=[...layout.halls,...layout.roofs,...layout.platforms,
    ...layout.tracks.map(t=>({x:t.x,z:(t.z0+t.z1)*.5,w:3.71,d:t.z1-t.z0}))]
    .map(r=>{
      const a=(r.angle||0)*Math.PI/180;
      return {...r,c:Math.cos(a),s:Math.sin(a),w:r.w*.5+.28,d:r.d*.5+.28};
    });
  const {x,z,w,d}=layout.bounds;
  return (X,Z)=>{
    if(Math.abs(X-x)>w*.5+3||Math.abs(Z-z)>d*.5+3)return false;
    for(const f of huellas){
      const u=X-f.x,v=Z-f.z;
      if(Math.abs(f.c*u-f.s*v)<f.w&&Math.abs(f.s*u+f.c*v)<f.d)return true;
    }
    return false;
  };
}

async function extruir(datos,layout,look,excluir,signal,turno){
  const posiciones=[],normales=[],tintas=[],caras=[],bloque=[],dentro=zonaEstacion(layout);
  const techo=new T.Color(0xe4e3d9),muro=new T.Color(0xdcd7cd),hito=new T.Color(0xdedbc9);
  const {x:ox,z:oz}=layout.bounds,radio=look.software?438:790;
  let contador=0;
  const vertice=(x,h,z,nx,ny,nz,col,luz)=>{
    posiciones.push(x,h,z);
    normales.push(Math.round(127*nx),Math.round(127*ny),Math.round(127*nz),0);
    const a=255*luz;
    tintas.push(Math.round(col.r*a),Math.round(col.g*a),Math.round(col.b*a),255);
  };
  let vuelta=0;
  for(const f of datos.edificios){
    if(++vuelta%48===0){await turno(signal);if(signal?.aborted)return null}
    const contorno=f.anillos[0],base=f.abajo,h=f.arriba;
    let x=0,z=0;
    for(const p of contorno){x+=p.x;z+=p.y}
    x/=contorno.length;z/=contorno.length;
    const distancia=Math.hypot(x-ox,z-oz);
    if(distancia>radio||dentro(x,z))continue;
    if(excluir?.(x,z,contorno))continue;
    if(!datos.cab&&contorno.some(p=>dentro(p.x,p.y)))continue;
    if(look.software&&distancia>247&&Math.abs(T.ShapeUtils.area(contorno))<19)continue;
    // Triangulate in the same precision used by the GPU. An older ring can
    // contain several collinear points along the same wall.
    for(const a of f.anillos)for(const p of a){p.x=Math.fround(p.x);p.y=Math.fround(p.y)}
    const triangulos=T.ShapeUtils.triangulateShape(contorno,f.anillos.slice(1));
    if(!triangulos.length)continue;
    const t=posiciones.length/3,tono=f.marca&2?hito:techo;
    const gris=.897+Math.abs(Math.sin(x*.2925+z*2.9))*.079;
    for(const anillo of f.anillos)for(const p of anillo)vertice(p.x,h,p.y,0,1,0,tono,gris);
    // Earcut orienta en XY. En un lienzo XZ la normal visible es +Y.
    for(const [a,b,c] of triangulos)caras.push(t+a,t+c,t+b);
    for(const anillo of f.anillos){
      for(let a=anillo.at(-1),i=0;i<anillo.length;i++){
        const b=anillo[i],dx=b.x-a.x,dz=b.y-a.y,len=Math.hypot(dx,dz);
        if(len>.025){
          const k=posiciones.length/3,nx=-dz/len,nz=dx/len;
          const luz=gris*(.885+.117*nx-.03*nz);
          vertice(a.x,base,a.y,nx,0,nz,muro,luz*.684);
          vertice(b.x,base,b.y,nx,0,nz,muro,luz*.684);
          vertice(b.x,h,b.y,nx,0,nz,muro,luz);
          vertice(a.x,h,a.y,nx,0,nz,muro,luz);
          caras.push(k,k+1,k+2,k,k+2,k+3);
        }
        a=b;
      }
    }
    // Centro, radio y altura del edificio en cada vértice: con eso se aparta entero.
    let r=0;for(const p of contorno)r=Math.max(r,Math.hypot(p.x-x,p.y-z));
    for(let k=posiciones.length/3-t;k--;)bloque.push(x,z,Math.min(r,70),h);
    contador++;
  }
  if(!contador)return null;
  const index=posiciones.length/3>=65535?new Uint32Array(caras):new Uint16Array(caras);
  return {contador,index,p:new Float32Array(posiciones),n:new Int8Array(normales),
    color:new Uint8Array(tintas),bloque:new Float32Array(bloque)};
}

// Los dos motores comparten sólo los datos de posición, color e índices.
// Cada uno crea y libera sus propios recursos, materiales y cámara.
function montar(buf,datos,y){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(buf.p,3));
  g.setAttribute('normal',new T.BufferAttribute(buf.n,4,true));
  g.setAttribute('color',new T.BufferAttribute(buf.color,4,true));
  g.setAttribute('bloque',new T.BufferAttribute(buf.bloque,4));
  g.setIndex(new T.BufferAttribute(buf.index,1));g.computeBoundingBox();g.computeBoundingSphere();
  const material=new (T.MeshStandardNodeMaterial||T.MeshStandardMaterial)({roughness:1,metalness:0,vertexColors:true});
  material.name='Cartografía de relieve';
  const malla=new T.Mesh(g,material);
  malla.name='Volúmenes urbanos';malla.position.y=y;malla.receiveShadow=true;
  // El relieve circundante no debe ocultar la estación en el mapa de sombras.
  malla.castShadow=false;
  if(T.TSL&&T.MeshStandardNodeMaterial)aparta(malla,material,y);
  const grupo=new T.Group();
  grupo.name='Maqueta de ciudad';grupo.add(malla);
  grupo.userData.cantidad=buf.contador;grupo.userData.hitos=datos.hitos;
  return grupo;
}

// Los edificios que quedan entre la cámara y lo que se mira bajan hasta el suelo.
function aparta(malla,material,suelo){
  const {uniform,attribute,positionLocal,smoothstep,mix,vec3,float}=T.TSL;
  const ojo=uniform(new T.Vector3()),mira=uniform(new T.Vector3()),activo=uniform(0),resto=uniform(.5);
  const b=attribute('bloque','vec4'),v=mira.xz.sub(ojo.xz),L=v.length().max(1),d=v.div(L),q=b.xy.sub(ojo.xz);
  const largo=q.dot(d),t=largo.div(L),lado=q.x.mul(d.y).sub(q.y.mul(d.x)).abs().sub(b.z);
  // La franja se abre hacia el objetivo, como el propio encuadre.
  const ancho=t.clamp(0,1).mul(38).add(7),visual=mix(ojo.y,mira.y,t.clamp(0,1));
  const estorba=smoothstep(ancho.add(16),ancho,lado).mul(smoothstep(b.z.negate().sub(12),b.z.negate(),largo)).mul(smoothstep(.93,.8,t))
    .mul(smoothstep(visual.sub(9),visual.sub(2),b.w)).mul(activo);
  material.positionNode=vec3(positionLocal.x,mix(positionLocal.y,positionLocal.y.min(resto),estorba),positionLocal.z);
  const f=new T.Vector3(),centro=malla.geometry.boundingSphere.center;
  malla.onBeforeRender=(r,s,camara)=>{
    if(!camara.isPerspectiveCamera||camara.fov===90)return;
    ojo.value.setFromMatrixPosition(camara.matrixWorld);ojo.value.y-=suelo;
    f.set(0,0,-1).transformDirection(camara.matrixWorld);
    const hasta=Math.hypot(ojo.value.x-centro.x,ojo.value.z-centro.z);
    const k=f.y<-.02?Math.min(Math.max(ojo.value.y-6,30)/-f.y,hasta*1.1+40):hasta;
    mira.value.copy(ojo.value).addScaledVector(f,Math.max(k,5));
    // A pie de calle la ciudad se queda como está.
    activo.value=ojo.value.y>3.4?1:0;
    // Desde el aire queda la huella en el plano; de cerca, ni eso.
    resto.value=ojo.value.y>14?.5:-.5;
  };
}

// El atlas y la visita comparten la lectura de la manzana. La geometría de
// cada motor se libera por separado, sin retener la escena ni la cámara.
export async function leerCiudad(layout,signal,conservar=false){
  const idx=await catalogo(),fila=idx?.estaciones?.[layout.id];
  if(signal?.aborted)return null;
  let datos,raw;
  if(fila?.archivo){
    try{
      const res=await fetch(new URL(fila.archivo,raiz),{signal});
      if(res.ok){
        const bytes=await descomprime(res);
        datos=leerRelieve(bytes,layout);
        if(conservar)raw=bytes;
      }
    }catch(error){if(!signal?.aborted)console.warn('Relieve urbano de reserva',error)}
  }
  if(signal?.aborted)return null;
  datos??=desdePlanta(layout);
  return {datos,idx,fila,raw};
}

const trazados=new WeakMap();
// La visita recibe los mismos búferes ya triangulados en el asistente del
// mapa. Sólo si cambia el radio de detalle necesita volver a leer los anillos.
// Evita copiar decenas de miles de Vector2 sin sus métodos entre hilos.
export function recibirCiudad(layout,corto,{datos,idx,fila,raw,buf}){
  const capa={datos,idx,fila};
  Object.defineProperty(datos,'edificios',{configurable:true,get(){
    const {edificios}=raw?leerRelieve(raw,layout):desdePlanta(layout);
    Object.defineProperty(datos,'edificios',{value:edificios});
    return edificios;
  }});
  if(buf)trazados.set(capa,{layout,corto,task:Promise.resolve(buf)});
  return capa;
}

export async function trazarCiudad(capa,{layout,look,signal,excluir,compartir=false,turno=respira}){
  if(!capa||signal?.aborted)return null;
  const {datos}=capa;
  // Sólo la pareja atlas/visita usa la misma exclusión de bocas. Un cambio
  // de planta, de fase o de radio obliga a levantar los polígonos de nuevo.
  const prev=compartir&&trazados.get(capa),corto=!!look.software;
  let buf;
  if(prev&&prev.layout===layout&&prev.corto===corto)buf=await prev.task;
  if(!buf&&!signal?.aborted){
    const task=extruir(datos,layout,look,excluir,signal,turno);
    if(compartir)trazados.set(capa,{layout,corto,task});
    buf=await task;
  }
  return signal?.aborted?null:buf;
}

export async function crearCiudad(opts={}){
  const {layout,y=layout.bottom-1.025,signal,relieve}=opts;
  const capa=await relieve||await leerCiudad(layout,signal);
  const buf=await trazarCiudad(capa,opts);
  if(!buf||signal?.aborted)return null;
  const {datos,idx,fila}=capa;
  const grupo=montar(buf,datos,y);
  const fuentes=datos.cab?[...datos.cab.fuentes,'conjunto']:['osm'];
  grupo.userData.fuentes=fuentes.filter(n=>n!=='osm').map(n=>idx?.licencias?.[n]).filter(Boolean)
    .map(d=>({title:d.titulo,url:d.url,scope:d.texto}));
  grupo.userData.reales=datos.cab?(idx.estaciones[fila.igual]||fila).reales:null;
  grupo.userData.procedencia=datos.cab?'volumen':'planta';
  return grupo;
}
