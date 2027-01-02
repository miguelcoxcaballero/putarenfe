// Viajeros de los trenes. Comparten vestuario, huesos, mallas y texturas con
// el vestíbulo. Un atlas común reúne las posturas de asiento y de pie.
// El módulo se importa al acercarse a una composición que transporta viajeros.
import {ajusta,ladoGente} from '../memoria.js';
import * as T from '../../estaciones/vendor/three.js';
import {medir, posturaDe, HUESOS, CUERPO, COLUMNAS} from '../personas/animacion.js';
import {cargarModelos, Lote, aMedia, crearMateriales, compatible, mallaSombra} from '../personas/malla.js';
import {Vestuario} from '../personas/reparto.js';
import {espaciosDePie,reparto} from './pasillo.js';
import {corte} from './salon.js';

const FOTOGRAMAS=18;
const POSTURAS=['sentado','movilSentado','esperar','bolsillos','cruzados','movil','cabina'];
const DURACION=[8.4,6.2,7.4,8.1,7.8,7.1,10.7];
let recursos=null, vivos=0;
function conducir(med,t) {
  // La vista recorre un arco pequeño entre la vía y los indicadores.
  // Las manos descansan en el pupitre, con los codos junto al torso.
  const u=t*2*Math.PI;
  const p=posturaDe(med,'sentado',.836+.032*Math.sin(u)+.016*Math.sin(u*2));
  p.mano('I',[.324,.802,.266],[.08,-.43,.87],[-.65,-.72,-.15],.39,[.71,-.41,-.93]);
  p.mano('D',[-.327,.807+.014*Math.sin(u),.274+.017*Math.cos(u)],[-.11,-.52,.83],
    [.61,-.74,-.08],.51,[-.72,-.45,-.91]);
  return p;
}

function puesto(c,op,vestuario,r) {
  const cam=c.v.interiores?.find(a=>a.id==='cabina');
  if(!cam)return null;
  const p=vestuario.persona(r,{cuerpo:r()<.5?'ejecutivo':'azafata',sinMaleta:true,sinMochila:true});
  Object.assign(p,{escala:.995,movil:false,abrigo:0x233145,camisa:0xe4eff7,
    pantalon:0x273342,zapato:0x1a2028,acento:0x7099b1});
  const [x,y,z]=cam.ojo, dir=c.girado?1:-1;
  const piso=op.m.niveles.cerca.mallas[c.v.id].find(g=>g.clase==='mate');
  const d=corte(piso,1,x+(x>.2?-.365:.365),z+.061,y-.105,-1)+.105;
  const suelo=y-(d>1.073&&d<1.486?d:1.194);
  const E={x:c.girado?-x:x,y:suelo+.418-.492*p.escala,
    z:(c.girado?c.z1-z-.062:c.z0+z+.062)+dir*.299*p.cuerpo.kp*p.escala,
    yaw:dir>0?0:Math.PI,v:1};
  return {p,E,coche:c,suelo,fase:r(),gesto:6,personal:true};
}

function movimientos(modelos) {
  const ancho=modelos.cuerpos.length*COLUMNAS, alto=FOTOGRAMAS*POSTURAS.length;
  const datos=new Float32Array(ancho*alto*4), medias=new Uint16Array(datos.length);
  const a=new T.Vector3(), b=new T.Vector3(), giro=new T.Quaternion();
  for (const [i,c] of modelos.cuerpos.entries()) {
    const med=Object.assign(medir(c.juntas,c.fin),{espalda:c.espalda,busto:c.busto,flanco:c.flanco});
    c.kp=med.kp;
    const juntar = (n,fila) => {
      const t=(fila%FOTOGRAMAS)/FOTOGRAMAS;
      const p=n==='cabina'?conducir(med,t):posturaDe(med,n,t);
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
    for(let f=0;f<alto;f++)juntar(POSTURAS[Math.floor(f/FOTOGRAMAS)],f);
  }
  aMedia(datos,medias);
  const t=new T.DataTexture(medias,ancho,alto,T.RGBAFormat,T.HalfFloatType);
  t.name='Tren · viajeros a bordo';t.magFilter=t.minFilter=T.NearestFilter;
  t.generateMipmaps=false;t.needsUpdate=true;
  return t;
}

async function cargar() {
  if(!compatible()) throw new Error('Las figuras requieren materiales de nodos.');
  const modelos=await cargarModelos();
  const color=await new T.TextureLoader().loadAsync(new URL('../personas/viajeros-color.webp',import.meta.url).href);
  color.colorSpace=T.SRGBColorSpace;color.anisotropy=4;ajusta(color,ladoGente());
  const movimiento=movimientos(modelos);
  const {cuerpo,sombra}=crearMateriales({movimiento,color,detalle:false});
  cuerpo.name='Viajeros en tren';
  const contacto={nombre:'Apoyo de los pies',niveles:[mallaSombra()]};
  return {modelos,cuerpo,contacto,sombra,liberar(){cuerpo.dispose();sombra.dispose();color.dispose();movimiento.dispose();}};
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
    const {modelos,cuerpo,contacto,sombra}=await (recursos||=cargar());
    const vestuario=new Vestuario(modelos,op.fecha), aleatorio=azar(op);
    const plazas=asientos.map(a=>{
      const p=vestuario.persona(aleatorio,{sinMaleta:true,sinMochila:true,vale:x=>!x.baston});
      // Ocupación estable al cambiar de cámara y sentido de circulación.
      const escala=p.escala=Math.min(1.0,p.escala*.98);
      const dir=a.giro===180?1:-1;
      const E={x:a.x,y:a.y-.492*escala,z:a.z+.299*dir*escala*p.cuerpo.kp,
               yaw:dir>0?0:Math.PI,v:1};
      return {p,E,coche:coches?.[a.coche-1],suelo:a.y-.46,umbral:aleatorio(),fase:aleatorio(),gesto:p.movil?1:0};
    });
    const huecos=op.ficha.de_pie?espaciosDePie(coches,op.m.niveles.cerca):[];
    const pie=huecos.map(({x,y,z,h,coche,plataforma})=>{
      const p=vestuario.persona(aleatorio,{sinMaleta:true,sinMochila:true,vale:x=>!x.baston});
      p.escala=Math.min((h-.043)/1.905,p.escala);
      const yaw=(plataforma?-Math.sign(x)*Math.PI*.5:(aleatorio()>.5?0:Math.PI))+(aleatorio()-.5)*.873;
      const E={x,y,z,yaw,v:1};
      const gesto=p.movil?5:2+Math.floor(aleatorio()*3);
      return {p,E,coche,pie:true,plataforma,umbral:aleatorio(),fase:aleatorio(),gesto};
    });
    // El orden se mantiene al cambiar la ocupación. Los asientos se llenan
    // de uno en uno en lugar de aproximar el aforo con una probabilidad.
    for(const lista of [plazas,pie])lista.sort((a,b)=>a.umbral-b.umbral);
    const puestos=new Map();
    for(const c of coches)if((c.delante||c.detras)&&c.v.pupitre)puestos.set(c,puesto(c,op,vestuario,aleatorio));
    const movil=modelos.atrezo.find(a=>a.nombre==='movil');
    const lotes=new Map(),todos=[],porCaja=new Map();
    function lote(modelo,nivel,coche) {
      const nivel_=modelo.niveles[Math.min(modelo.niveles.length-1,nivel)];
      let familia=lotes.get(nivel_);
      if(!familia)lotes.set(nivel_,familia=new Map());
      const caja=coche?.curva?coche:null;
      let l=familia.get(caja);
      if(!l){
        l=new Lote('Viajero · '+modelo.nombre,nivel_,modelo===contacto?sombra:cuerpo,false);
        familia.set(caja,l);todos.push(l);
        l.malla.matrixAutoUpdate=false;
        grupo.add(l.malla);
        if(caja){
          if(!porCaja.has(caja))porCaja.set(caja,{inversa:caja.base.clone().invert(),lotes:[]});
          porCaja.get(caja).lotes.push(l);
        }
      }
      if(caja && l.n===0) {
        l.malla.matrix.copy(caja.curva);
        l.malla.matrixWorldNeedsUpdate=true;
      }
      return l;
    }
    let ultimo=-Infinity;
    return {
      mostrar(ojo,segundos,ocupacion,forzar=false,encuadre,cabina) {
        if(!forzar && segundos-ultimo<.076)return;
        ultimo=segundos;
        const q=reparto(op.ficha,plazas.length,ocupacion);
        const nPie=q.dePie?Math.min(q.enPie,Math.round(pie.length*Math.sqrt(q.enPie/q.dePie))):0;
        const conductor=puestos.get(cabina);
        for(let i=conductor?-1:0;ojo && i<q.sentados+nPie;i++){
          const a=i<0?conductor:i<q.sentados?plazas[i]:pie[i-q.sentados];
          const {p,E,fase,gesto,coche}=a;
          if(Math.abs(E.z-ojo.z)>21 || coche?.oculto)continue;
          if(a.personal && encuadre?.interior===coche && Math.abs(E.z-ojo.z)<1.22)continue;
          // La fila del pasillo se aparta al recorrer a pie ese coche.
          if(a.pie && !a.plataforma && encuadre?.interior===coche)continue;
          const d=Math.hypot(E.x-ojo.x,E.y+.98-ojo.y,E.z-ojo.z);
          // La cámara sentada sustituye al ocupante de esa misma plaza.
          if(d<(a.pie?1.294:.398) || d>20 || encuadre && !encuadre.visible(E.x,E.y+.981,E.z,coche))continue;
          const n=d<3.4?0:d<7.8?1:2;
          const f=((segundos/DURACION[gesto]+fase)%1)*FOTOGRAMAS;
          E.f0=gesto*FOTOGRAMAS+Math.floor(f);
          E.f1=gesto*FOTOGRAMAS+((Math.floor(f)+1)%FOTOGRAMAS);
          E.m=f%1;
          E.v=Math.min(1,(20-d)/2);
          lote(p.cuerpo,n,coche).poner(E,p,p.acento,0);
          if(p.movil&&movil&&d<8.2)lote(movil,n,coche).poner(E,p,p.acento,0);
          if(d<9.5&&(a.pie||encuadre?.interior===coche)){
            const apoyo={...E,y:(a.pie?E.y-.008:a.suelo)-.006,v:E.v*(a.pie?.89:.62)*Math.min(1,9.5-d)};
            lote(contacto,0,coche).poner(apoyo,p,0,0);
          }
        }
        for(const l of todos)l.cerrar();
      },
      colocar(c,M){
        const q=porCaja.get(c);
        if(!q||!c.curva)return;
        for(const {malla} of q.lotes)if(malla.visible){
          malla.matrix.multiplyMatrices(M,q.inversa);
          malla.matrixWorldNeedsUpdate=true;
        }
      },
      liberar() {
        for(const l of todos){l.malla.removeFromParent();l.g.dispose();}
        todos.length=0;lotes.clear();porCaja.clear();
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
