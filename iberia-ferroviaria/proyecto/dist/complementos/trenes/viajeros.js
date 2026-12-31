// Viajeros de los trenes. Comparten vestuario, huesos, mallas y texturas con
// el vestíbulo. Se hornean sólo las dos posturas de asiento en un atlas común.
// El módulo se importa al acercarse a una composición que transporta viajeros.
import * as T from '../../estaciones/vendor/three.js';
import {medir, posturaDe, HUESOS, CUERPO, COLUMNAS} from '../personas/animacion.js';
import {cargarModelos, Lote, aMedia, crearMateriales, compatible} from '../personas/malla.js';
import {Vestuario} from '../personas/reparto.js';

const FOTOGRAMAS=18, DURACION=8.4;
let recursos=null, vivos=0;
function movimientos(modelos) {
  const ancho=modelos.cuerpos.length*COLUMNAS, alto=FOTOGRAMAS*2;
  const datos=new Float32Array(ancho*alto*4), medias=new Uint16Array(datos.length);
  const a=new T.Vector3(), b=new T.Vector3(), giro=new T.Quaternion();
  for (const [i,c] of modelos.cuerpos.entries()) {
    const med=Object.assign(medir(c.juntas,c.fin),{espalda:c.espalda,busto:c.busto,flanco:c.flanco});
    c.kp=med.kp;
    const juntar = (n,fila) => {
      const p=posturaDe(med,n,(fila%FOTOGRAMAS)/FOTOGRAMAS);
      let offset=(fila*ancho+i*COLUMNAS)*4;
      for(let j=0;j<HUESOS.length;j++) {
        let q,escala=1;
        if(j<CUERPO){
          q=p.G[j];
          a.fromArray(p.P[j]).sub(b.fromArray(med.J[j]).applyQuaternion(giro.fromArray(q)));
        }else{
          const obj=p.ob[HUESOS[j]];
          a.fromArray(obj[0]);q=obj[1];escala=obj[2];
        }
        datos.set(q,offset);a.toArray(datos,offset+4);datos[offset+7]=escala;
        offset+=8;
      }
    };
    for(let f=0;f<FOTOGRAMAS;f++){
      juntar('sentado',f);juntar('movilSentado',f+FOTOGRAMAS);
    }
  }
  aMedia(datos,medias);
  const t=new T.DataTexture(medias,ancho,alto,T.RGBAFormat,T.HalfFloatType);
  t.name='Tren · posturas de asiento';t.magFilter=t.minFilter=T.NearestFilter;
  t.generateMipmaps=false;t.needsUpdate=true;
  return t;
}

async function cargar() {
  if(!compatible()) throw new Error('Las figuras requieren materiales de nodos.');
  const modelos=await cargarModelos();
  const color=await new T.TextureLoader().loadAsync(new URL('../personas/viajeros-color.webp',import.meta.url).href);
  color.colorSpace=T.SRGBColorSpace;color.anisotropy=4;
  const movimiento=movimientos(modelos);
  const {cuerpo,sombra}=crearMateriales({movimiento,color,detalle:false});
  sombra.dispose();cuerpo.name='Viajeros en tren';
  return {modelos,cuerpo,liberar(){cuerpo.dispose();color.dispose();movimiento.dispose();}};
}

function azar(op) {
  let n=31;
  for(const a of [op.modelo,op.linea,op.destino,op.fecha].join('/')) n=(Math.imul(n,33)+a.charCodeAt(0))>>>0;
  return ()=>{
    n=(Math.imul(1664525,n)+1013904223)>>>0;
    return n/4294967296;
  };
}

export async function sentar(grupo,asientos,op,coches) {
  vivos++;
  try {
    const {modelos,cuerpo}=await (recursos||=cargar());
    const vestuario=new Vestuario(modelos,op.fecha), aleatorio=azar(op);
    const plazas=asientos.map(a=>{
      const p=vestuario.persona(aleatorio,{sinMaleta:true,sinMochila:true,vale:x=>!x.baston});
      // Ocupación estable al cambiar de cámara y sentido de circulación.
      const escala=p.escala=Math.min(1.0,p.escala*.98);
      const dir=a.giro===180?1:-1;
      const E={x:a.x,y:a.y-.492*escala,z:a.z+.299*dir*escala*p.cuerpo.kp,
               yaw:dir>0?0:Math.PI,v:1};
      return {p,E,coche:coches?.[a.coche-1],umbral:aleatorio(),fase:aleatorio(),gesto:p.movil?FOTOGRAMAS:0};
    });
    const movil=modelos.atrezo.find(a=>a.nombre==='movil');
    const lotes=new Map(),todos=[];
    function lote(modelo,nivel,coche) {
      const nivel_=modelo.niveles[Math.min(modelo.niveles.length-1,nivel)];
      let familia=lotes.get(nivel_);
      if(!familia)lotes.set(nivel_,familia=new Map());
      const caja=coche?.curva?coche:null;
      let l=familia.get(caja);
      if(!l){
        l=new Lote('Viajero sentado · '+modelo.nombre,nivel_,cuerpo,false);
        familia.set(caja,l);todos.push(l);
        l.malla.matrixAutoUpdate=false;
        grupo.add(l.malla);
      }
      if(caja && l.n===0) {
        l.malla.matrix.copy(caja.curva);
        l.malla.matrixWorldNeedsUpdate=true;
      }
      return l;
    }
    let ultimo=-Infinity;
    return {
      mostrar(ojo,segundos,ocupacion,forzar=false,encuadre) {
        if(!forzar && segundos-ultimo<.076)return;
        ultimo=segundos;
        for(const {p,E,umbral,fase,gesto,coche} of plazas){
          if(umbral>ocupacion || !ojo || Math.abs(E.z-ojo.z)>21)continue;
          const d=Math.hypot(E.x-ojo.x,E.y+.98-ojo.y,E.z-ojo.z);
          // La cámara sentada sustituye al ocupante de esa misma plaza.
          if(d<.381 || d>20 || encuadre && !encuadre.visible(E.x,E.y+.981,E.z,coche))continue;
          const n=d<3.4?0:d<7.8?1:2;
          const f=((segundos/(gesto?6.2:DURACION)+fase)%1)*FOTOGRAMAS;
          E.f0=gesto+Math.floor(f);
          E.f1=gesto+((Math.floor(f)+1)%FOTOGRAMAS);
          E.m=f%1;
          E.v=Math.min(1,(20-d)/2);
          lote(p.cuerpo,n,coche).poner(E,p,p.acento,0);
          if(gesto&&movil&&d<8.2)lote(movil,n,coche).poner(E,p,p.acento,0);
        }
        for(const l of todos)l.cerrar();
      },
      liberar() {
        for(const l of todos){l.malla.removeFromParent();l.g.dispose();}
        todos.length=0;lotes.clear();
        if(!--vivos){
          const r=recursos;
          recursos=null;r.then(o=>o.liberar());
        }
      }
    };
  } catch(e) {
    if(!--vivos)recursos=null;
    throw e;
  }
}
