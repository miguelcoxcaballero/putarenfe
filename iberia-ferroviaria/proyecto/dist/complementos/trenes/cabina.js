// Cámaras e instrumentos del material rodante. Los centros ópticos, las
// mamparas y las pantallas se definen en el sistema local de cada caja.
import * as T from '../../estaciones/vendor/three.js';
import {vistaDeViaje} from './salon.js';

export function vistasInteriores(coches,nivel) {
  const vistas = new Map(), fondo = new Map();
  for (const c of coches) {
    // En doble tracción sólo interesan las cabinas de los dos extremos.
    const punto = ([x,y,z]) => c.girado ? [-x,y,c.z1-z] : [x,y,c.z0+z];
    for (const v of c.v.interiores || []) {
      const ext = Math.abs(v.ojo[2] - v.mira[2]);
      let {id,nombre} = v;
      if (id === 'cabina') {
        if (!c.delante && !c.detras) continue;
        if (c.girado) { id = 'cabina-cola'; nombre = 'Cabina de cola'; }
      }
      if ((fondo.get(id) || -1) >= ext) continue;
      const datos={id,nombre,ojo:punto(v.ojo),mira:punto(v.mira),fov:v.fov};
      if(v.id==='cabina' && nivel) {
        const cristal=nivel.mallas[c.v.id].find(g=>g.clase==='vidrio');
        datos.viaje=c.viaje??=vistaDeViaje(v,cristal,punto);
      }
      vistas.set(id,datos);
      fondo.set(id,ext);
    }
  }
  return [...vistas.values()];
}

const texto = x => String(x || '').replace(/\s+/g,' ').trim().toLocaleUpperCase('es-ES');
const dos = n => String(n).padStart(2,'0');

// Esquema visual propio. Sin indicaciones ficticias de señalización,
// autorizaciones de movimiento ni límites de velocidad de la infraestructura.
function cuadro(ctx, {velocidad, puertas, minuto, destino, linea, modelo, vmax}) {
  const c = ctx;
  const caja = (x,y,w,h,color) => { c.fillStyle=color; c.fillRect(x,y,w,h); };
  const letra = (t,x,y,tam,color='#d8e6e9',alinear='left',max=450) => {
    c.font = 'bold ' + tam + 'px Arial,sans-serif'; c.fillStyle=color;
    c.textAlign=alinear;c.textBaseline='middle';c.fillText(String(t),x,y,max);
  };
  const trazo = (a,b,color='#d6dbe2',g=2) => {
    c.strokeStyle=color; c.lineWidth=g;
    c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke();
  };
  caja(0,0,896,256,'#121a22');
  caja(0,0,310,256,'#152237');
  caja(311,0,10,256,'#060a10'); caja(577,0,10,256,'#060a10');
  const sobre = vmax > 240 ? 400 : vmax > 160 ? 250 : 180;
  const pos = (vel,r) => {
    const a = (-142 + 284 * Math.min(1,vel / sobre)) * Math.PI / 180;
    return [155+r*Math.sin(a),134-r*Math.cos(a)];
  };
  const marca = sobre>180 ? 50 : 20;
  for(let t=0;t<=sobre;t+=marca/5) {
    const grande = !(t % marca);
    trazo(pos(t,grande ? 92 : 102),pos(t,111),'#b2cdd8',grande?3:1.75);
    if(grande)letra(t,...pos(t,75),17,'#e1eaf2','center');
  }
  trazo(pos(velocidad,0),pos(velocidad,108),'#ffc766',6);
  caja(117,111,76,45,'#0a1422');
  letra(velocidad,155,136,35,'#f1f5f8','center');
  letra('km/h',155,194,17,'#b2cdd8','center');
  caja(321,0,256,42,'#263848');
  letra('SERVICIO',338,23,18,'#80b7ce');
  letra(texto(linea || modelo),450,90,42,'#c7e4f2','center',224);
  letra(texto(destino) || 'EN PRUEBAS',450,142,24,'#dfecf2','center',222);
  caja(321,191,256,65,'#203044');
  const reloj = Number.isFinite(minuto) ? dos(Math.floor(minuto/60))+':'+dos(Math.floor(minuto%60)) : '—:—';
  letra(reloj,450,225,38,'#f6df9f','center');
  caja(587,0,309,42,'#263848');
  letra('PUERTAS',606,23,18,'#80b7ce');
  for(const [i,lado] of ['izquierdo','derecho'].entries()) {
    const t = puertas[lado], x = 611 + i*143;
    const color=t>0 ? '#ffc266' : '#71ceb6';
    caja(x,63,116,123,'#233040');
    for(let k=0;k<2;k++) {
      const a=x+23+k*37+(k?1:-1)*t*19;
      caja(a,73,34,102,color); caja(a+6,84,22,32,'#223448');
    }
    letra(i?'DERECHA':'IZQUIERDA',x+58,218,17,color,'center');
  }
}

export function montarCabinas(root,coches,op) {
  const extremos=coches.filter(c=>(c.delante||c.detras) && c.v.pupitre);
  let textoLinea=op.linea, textoDestino=op.destino, ultimaClave='', panel, ctx, mapa, material;
  function iniciar() {
    if(panel || !extremos.length)return;
    panel=document.createElement('canvas');
    panel.width=896;panel.height=256;
    ctx=panel.getContext('2d',{alpha:false});
    mapa=new T.CanvasTexture(panel);mapa.colorSpace=T.SRGBColorSpace;
    mapa.name='Puesto de conducción';
    material=new T.MeshBasicMaterial({map:mapa, toneMapped:false});
    for(const c of extremos) {
      const p=c.v.pupitre;
      const g=new T.PlaneGeometry(p.ancho,p.alto);
      g.rotateX(p.giro*Math.PI/180);
      g.translate(p.x,p.y,p.z);
      const m=new T.Mesh(g,material);
      m.name='Instrumentos';m.matrixAutoUpdate=false;m.visible=false;
      root.add(m);c.instrumentos=m;
    }
  }
  return {
    acercar(p){
      if(extremos.some(c=>Math.hypot(p.x,p.y-2.5,p.z-(c.girado ? c.z1-c.v.pupitre.z : c.z0+c.v.pupitre.z))<9.5)) iniciar();
    },
    iniciar,
    rotular(linea,destino) {textoLinea=linea;textoDestino=destino;ultimaClave='';},
    actualizar(estado,vel) {
      if(!panel || !extremos.some(c=>c.instrumentos.visible))return false;
      const velocidad=Math.round(Math.abs(vel||0)*3.6), minuto=Math.floor(estado.minuto);
      const izq=Math.round(estado.puertas.izquierdo*10), der=Math.round(estado.puertas.derecho*10);
      const clave=[velocidad,minuto,izq,der].join('/');
      if(clave===ultimaClave)return false;
      ultimaClave=clave;
      cuadro(ctx, {velocidad, puertas:estado.puertas, minuto, destino:textoDestino,
        linea:textoLinea, modelo:op.modelo, vmax:op.m.ficha.vmax||(/^(s10[036]|s112|iryo|ouigo|av2030)/.test(op.modelo)?350:220)});
      mapa.needsUpdate=true;
      return true;
    },
    liberar() {
      if(!panel)return;
      for(const c of extremos) {c.instrumentos.removeFromParent();c.instrumentos.geometry.dispose();}
      mapa.dispose();material.dispose();
    }
  };
}
