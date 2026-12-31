// Información de andén en las cajas con hueco suficiente junto a la puerta.
// Es un recurso de juego. Número y destino siguen la composición actual.
import * as T from '../../estaciones/vendor/three.js';
import {corte} from './salon.js';

const admisibles=new Set(['s100','s103','s104','s106','s112','s114','s120','s130','s730',
  's334','s449','r599','av2030','iryo','ouigo']);
const soportes=new WeakMap();

// Las ventanas son huecos de verdad. Una placa no puede cruzar una de
// ellas, el paso de la puerta, el extremo de la caja ni la nariz.
function paños(v) {
  const salida=[];
  for(const p of v.puertas) {
    const y=Math.min(p.y1-.26,Math.max(2.083,p.y0+1.461));
    const cerca=[...v.ventanas.filter(q=>q.y0<y+.16&&q.y1>y-.16),
      ...v.puertas.filter(q=>q!==p).map(q=>({z0:q.z-q.ancho/2,z1:q.z+q.ancho/2}))];
    let a=Math.max(.31,v.largo_cabina||0),b=v.largo-.31;
    for(const q of cerca) {
      if(q.z1<p.z)a=Math.max(a,q.z1);
      if(q.z0>p.z)b=Math.min(b,q.z0);
    }
    const margen=p.ancho/2;
    const izquierda=p.z-margen-a,derecha=b-(p.z+margen);
    const lado=derecha>=izquierda?1:-1;
    const espacio=Math.max(izquierda,derecha);
    if(espacio<.837)continue;
    const w=Math.min(.79,espacio-.18);
    const z=p.z+lado*(margen+w*.5+Math.min(.208,(espacio-w)*.5));
    if(salida.some(x=>Math.abs(x.z-z)<w+.198))continue;
    salida.push({y,z,w,lados:p.lados});
  }
  return salida;
}

function montar(v,casco) {
  if(soportes.has(v))return soportes.get(v);
  const pos=[],uv=[],ind=[];
  const nx=5,ny=3;
  for(const {z,y,w,lados} of paños(v))for(const lado of [-1,1]) {
    if((lado===1&&lados==='izquierdo')||(lado===-1&&lados==='derecho'))continue;
    const origen=lado*(v.ancho/2+.24), n=pos.length/3, puntos=[],coord=[];
    let xmin=Infinity,xmax=-Infinity;
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++) {
      const px=i/nx,py=j/ny;
      const a=z+lado*(.5-px)*w,b=y+(.5-py)*w*.218;
      const d=corte(casco,0,b,a,origen,-lado);
      const x=origen-lado*(d-.013);
      puntos.push(x,b,a);coord.push(px,py);
      xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);
    }
    if(!Number.isFinite(xmax-xmin) || xmax-xmin>.055 || Math.abs(xmin)<v.ancho/2-.117)continue;
    pos.push(...puntos);uv.push(...coord);
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++) {
      const a=n+j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;
      ind.push(a,c,b,b,c,d);
    }
  }
  const resultado=pos.length?{pos,uv,ind}:null;
  soportes.set(v,resultado);
  return resultado;
}

const W=576,H=124;
function rotulo(g,serie,linea,destino,numero,nueva,comercial) {
  const tinta=nueva?'#d8fbff':'#ffb04e';
  const base=nueva?'#093358':'#30282b';
  const color=nueva?'#85d5f3':'#f3d9b8';
  const marca=serie==='iryo'?'#94243b':serie==='ouigo'?'#12769a':nueva?'#00538a':'#5d2857';
  const texto=(t,x,y,tamano,c,ancho,alinear='left')=>{
    g.fillStyle=c;g.font='600 '+tamano+'px Arial,sans-serif';
    g.textBaseline='middle';g.textAlign=alinear;g.fillText(t,x,y,ancho);
  };
  g.fillStyle='#212424';g.fillRect(0,0,W,H);
  g.fillStyle='#777b7b';g.fillRect(4,4,W-8,H-8);
  g.fillStyle='#0a1116';g.fillRect(7,7,W-14,H-14);
  g.fillStyle=marca;g.fillRect(15,14,103,H-28);
  texto('COCHE',66,35,20,'#fff',90,'center');
  texto(numero,66,79,51,'white',85,'center');
  g.fillStyle=base;g.fillRect(126,14,W-141,34);
  texto(linea||comercial||serie.toUpperCase(),139,33,25,color,399);
  texto(destino||'EN PRUEBAS',139,80,40,tinta,403);
}

export function montarPaneles(root,coches,op) {
  const serie=op.m.ficha.id;
  if(!admisibles.has(serie)||!op.niveles.includes('cerca'))return;
  const aptos=coches.filter(c=>c.v.puertas?.length);
  if(!aptos.length)return;
  const filas=Math.min(14,aptos.length),columnas=Math.ceil(aptos.length/filas);
  const indice=new Map(aptos.map((c,i)=>[c,{fila:i%filas,col:Math.floor(i/filas),numero:coches.indexOf(c)+1}]));
  const nueva=op.librea.endsWith('-nueva');
  let linea=op.linea,destino=op.destino,ctx,map,material;
  const paneles=[];
  const limpiar=t=>String(t||'').trim().replace(/\s+/g,' ');
  function pintar() {
    for(const {fila,col,numero} of indice.values()){
      ctx.save();ctx.translate(col*W,fila*H);
      rotulo(ctx,serie,limpiar(linea),limpiar(destino),numero,nueva,limpiar(op.producto));
      ctx.restore();
    }
    map.needsUpdate=true;
  }
  function iniciar() {
    const panel=document.createElement('canvas');
    panel.width=columnas*W;panel.height=filas*H;
    ctx=panel.getContext('2d',{alpha:false});
    map=new T.CanvasTexture(panel);map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;map.name='Destino y número de coche';
    material=new T.MeshBasicMaterial({map,toneMapped:false});
    pintar();
  }
  return {
    acercar(c) {
      if(c.cartelera || !indice.has(c) || c.nivel!=='cerca')return;
      c.cartelera=true;
      const casco=op.m.niveles.cerca.mallas[c.v.id].find(g=>g.clase==='carroceria');
      const datos=casco&&montar(c.v,casco);
      if(!datos)return;
      if(!material)iniciar();
      const {fila,col}=indice.get(c),g=new T.BufferGeometry();
      const uv=datos.uv.map((v,i)=>i%2?1-(fila+v)/filas:(col+v)/columnas);
      g.setAttribute('position',new T.Float32BufferAttribute(datos.pos,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(datos.ind);g.computeBoundingSphere();
      const m=new T.Mesh(g,material);m.name='Identificador lateral';
      m.matrixAutoUpdate=false;m.userData.soloCerca=true;root.add(m);
      (c.pantallas||=[]).push(m);paneles.push(m);
    },
    rotular(l,d) {
      if(linea===l && destino===d)return;
      linea=l;destino=d;
      if(material)pintar();
    },
    liberar() {
      for(const m of paneles){m.removeFromParent();m.geometry.dispose();}
      material?.dispose();map?.dispose();paneles.length=0;
    }
  };
}
