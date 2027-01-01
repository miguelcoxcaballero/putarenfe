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
    if(espacio<.66)continue;
    const w=Math.min(.56,espacio-.18);
    const z=p.z+lado*(margen+w*.5+Math.min(.11,(espacio-w)*.5));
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
      const x=origen-lado*(d-.007);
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
function rotulo(g,serie,linea,destino,numero,nueva,comercial,comercialRival) {
  const tinta=nueva?'#d8fbff':'#ffb04e';
  const base=nueva?'#093358':'#30282b';
  const color=nueva?'#85d5f3':'#f3d9b8';
  const marca=comercialRival==='iryo'?'#94243b':comercialRival==='ouigo'?'#12769a':nueva?'#00538a':'#5d2857';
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
      rotulo(ctx,serie,limpiar(linea),limpiar(destino),numero,nueva,limpiar(op.producto),op.librea.split('-')[0]);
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

// El orden de cada fila se toma de la composición montada. Así los
// indicadores de plaza y la ficha de ventanilla coinciden también cuando
// se invierte un coche o una composición incluye dos unidades acopladas.
export function numerar(plazas) {
  const coches=new Map();
  for(const a of plazas) {
    let c=coches.get(a.coche);
    if(!c)coches.set(a.coche,c=new Map());
    const planta=a.y>2.64?1:0, clave=planta*1e7+Math.round(a.z*100);
    let fila=c.get(clave);
    if(!fila)c.set(clave,fila=[]);
    fila.push(a);
  }
  for(const c of coches.values()) {
    let n=0;
    for(const k of [...c.keys()].sort((a,b)=>a-b)) {
      n++;
      const fila=c.get(k).sort((a,b)=>a.x-b.x);
      for(const [j,a] of fila.entries()){
        a.fila=n;a.letra=String.fromCharCode(65+j);a.plaza=n+a.letra;
      }
    }
  }
  return plazas;
}

const baldas=new WeakMap();

// Las estanterías no están en todas las series. Buscamos el canto de
// aluminio de 35 mm de altura en la geometría final del coche. Los racks
// que lo llevan a ambos lados pueden tener posiciones distintas.
function estantes(g) {
  if(!g)return [];
  if(baldas.has(g))return baldas.get(g);
  const lista=[],p=g.pos,t=g.ind;
  for(let i=0;i<t.length;i+=3) {
    const a=3*t[i],b=3*t[i+1],c=3*t[i+2];
    const x=p[a];
    if(Math.abs(x)<.51||Math.abs(x)>1.199||Math.abs(x-p[b])>.002||Math.abs(x-p[c])>.002)continue;
    const z0=Math.min(p[a+2],p[b+2],p[c+2]), z1=Math.max(p[a+2],p[b+2],p[c+2]);
    if(z1-z0<.709)continue;
    const y0=Math.min(p[a+1],p[b+1],p[c+1]),y1=Math.max(p[a+1],p[b+1],p[c+1]);
    if(Math.abs(y1-y0-.035)>.002 || y0<1.635)continue;
    if(lista.some(r=>Math.abs(r.x-x)<.002&&Math.abs(r.z0-z0)<.002&&Math.abs(r.y-y0-.0175)<.002))continue;
    lista.push({x,y:(y1+y0)/2,z0,z1});
  }
  baldas.set(g,lista);return lista;
}

export function letreros(c,nivel,plazas) {
  const rack=estantes(nivel.mallas[c.v.id].find(g=>g.clase==='satinado'));
  const distribucion=new Map(),resultado=[];
  const origen=z=>c.girado?c.z1-z:z-c.z0;
  for(const p of plazas) {
    const x=c.girado?-p.x:p.x,z=origen(p.z),s=Math.sign(x);
    const estante=rack.find(b=>b.x*s>0 && z>b.z0+.09 && z<b.z1-.09 && b.y-p.y>.865 && b.y-p.y<1.617);
    if(!estante)continue;
    const clave=p.fila*s;
    let q=distribucion.get(clave);
    if(!q) {
      q={x:estante.x-.009*s,y:estante.y-.002,z,s,ancho:.209,alto:.054,fila:p.fila,letras:[]};
      distribucion.set(clave,q);resultado.push(q);
    }
    q.letras.push(p.letra);
  }
  const pasos=nivel.vehiculos[c.v.id].instancias.filter(i=>i.pieza==='paso-sala');
  const tapizado=nivel.mallas[c.v.id].find(g=>g.clase==='tapizado');
  for(const p of pasos) {
    const puerta=c.v.puertas.reduce((a,b)=>!a||Math.abs(a.z-p.z)>Math.abs(b.z-p.z)?b:a,null);
    if(!puerta||Math.abs(puerta.z-p.z)>2.211)continue;
    const n=Math.sign(puerta.z-p.z);
    const y=p.y+1.481,z=p.z+n*.028;
    for(const s of [-1,1]) {
      const x=n*s*.655;
      // Hay zonas con un hueco de paso lateral. La placa debe quedar
      // completamente apoyada sobre el tabique opaco.
      const puntos=[[-.125,.068],[.125,.068],[-.125,-.068],[.125,-.068]];
      const pared=puntos.every(([dx,dy])=>corte(tapizado,2,x+dx,y+dy,z+n*.063,-n)<.111);
      if(pared)resultado.push({x,y,z,n,s,ancho:.262,alto:.1417});
    }
  }
  return resultado;
}

const estilo={
  ave:'#005389',avant:'#2463a0',avlo:'#00695d',intercity:'#69204b',regional:'#aa3f1c',
  alvia:'#6d2755',iryo:'#901c36',ouigo:'#0573ab',cercanias:'#bc302b',
};
function escribirDirectorio(ctx,lista,datos,ancho,alto) {
  const {color,destino,linea,coche,filas}=datos;
  ctx.fillStyle='#182a37';ctx.fillRect(0,0,ancho,alto);
  function texto(t,x,y,tamano,limite,alinear='left',c='white') {
    ctx.fillStyle=c;ctx.font='bold '+tamano+'px Arial,sans-serif';
    ctx.textAlign=alinear;ctx.textBaseline='middle';ctx.fillText(t,x,y,limite);
  }
  for(let j=0;j<2;j++) {
    ctx.save();ctx.translate(j*512,0);
    ctx.fillStyle='#55595b';ctx.fillRect(0,0,512,276);
    ctx.fillStyle='#f8f6f1';ctx.fillRect(3,3,506,270);
    ctx.fillStyle=color;ctx.fillRect(8,8,496,59);
    texto(linea||'Coche '+coche,29,39,34,441);
    ctx.fillStyle='#1b2b3b';ctx.fillRect(8,67,496,201);
    texto('COCHE',27,105,24,124,'left','#cadbe8');
    texto(coche,80,182,112,111,'center');
    ctx.fillStyle='#648099';ctx.fillRect(157,92,3,147);
    const cabecera=destino?'DESTINO':'A BORDO';
    texto(cabecera,186,103,23,287,'left','#cadbe8');
    texto(destino||linea||'Viajeros',184,155,47,295);
    texto(filas>1?'Filas 1 – '+filas:'Salón de viajeros',185,219,32,292,'left','#d4e5e9');
    ctx.restore();
  }
  for(const item of lista)if(item.fila) {
    const [x,y,w,h]=item.uv;
    ctx.fillStyle='#121d26';ctx.fillRect(x,y,w,h);
    ctx.fillStyle=color;ctx.fillRect(x+4,y+3,45,h-6);
    texto(item.fila,x+26,y+h/2+1,28,40,'center');
    texto(item.letras.sort().join(' '),x+101,y+h/2+1,25,93,'center');
  }
}

// Un único pliego y una malla para el coche en el que está la cámara.
export function montarDirectorio(root,coches,op,asientos) {
  if(!op.niveles.includes('cerca')||op.ficha.mercancias)return;
  const cerca=op.m.niveles.cerca;
  const color=estilo[op.librea.split('-')[0]]||'#65415f';
  let actual,datos,lista,hoja,ctx,mapa,malla,plazas;
  let linea=op.linea||op.producto,destino=op.destino;
  function pintar() {
    escribirDirectorio(ctx,lista,{...datos,color,linea,destino},hoja.width,hoja.height);
    mapa.needsUpdate=true;
  }
  function retirar() {
    if(!malla)return;
    malla.removeFromParent();malla.geometry.dispose();malla.material.dispose();mapa.dispose();
    malla=mapa=hoja=ctx=null;
  }
  function acercar(c) {
    if(actual===c)return;
    if(!c) {if(malla)malla.visible=false;return;}
    retirar();actual=c;
    if(!c.v.puertas.length)return;
    const coche=coches.indexOf(c)+1;
    plazas??=asientos();
    const seleccion=plazas.filter(p=>p.coche===coche);
    lista=letreros(c,cerca,seleccion);
    if(!lista.length)return;
    datos={coche,filas:seleccion.reduce((n,a)=>Math.max(a.fila,n),0)};
    const nx=6,n=lista.filter(q=>q.fila).length;
    hoja=document.createElement('canvas');
    hoja.width=1024;hoja.height=288+Math.ceil(n/nx)*52;
    ctx=hoja.getContext('2d',{alpha:false});
    mapa=new T.CanvasTexture(hoja);mapa.colorSpace=T.SRGBColorSpace;
    mapa.anisotropy=4;mapa.name='Señales del coche '+coche;
    const pos=[],uv=[],ind=[];
    let i=0;
    for(const q of lista) {
      const {x,y,z,ancho,alto,s,n}=q;
      const rect=q.uv=q.fila?[3+i%nx*170,291+Math.floor(i/nx)*52,160,42]:[s<0?0:512,0,512,276];
      if(q.fila)i++;
      const [u,v,w,h]=rect, k=pos.length/3;
      for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
        const dx=(a-.5)*ancho,dy=(.5-b)*alto;
        if(q.fila)pos.push(x-dy*.22*s,y+dy,z+dx*s);
        else pos.push(x+dx*n,y+dy,z);
        uv.push((u+1+a*(w-2))/hoja.width,1-(v+1+b*(h-2))/hoja.height);
      }
      ind.push(k,k+2,k+1,k,k+3,k+2);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(ind);g.computeBoundingSphere();
    malla=new T.Mesh(g,new T.MeshBasicMaterial({map:mapa,color:0xdfdfdf,toneMapped:false}));
    malla.matrixAutoUpdate=false;malla.name='Directorio de plazas';root.add(malla);
    pintar();
  }
  return {
    acercar(c) {acercar(c);if(malla)malla.visible=!!c;},
    colocar(c,M) {
      if(malla&&malla.visible&&actual===c){malla.matrix.copy(M);malla.matrixWorldNeedsUpdate=true;}
    },
    rotular(l,d){linea=l||op.producto;destino=d;if(malla)pintar();},
    liberar:retirar
  };
}
