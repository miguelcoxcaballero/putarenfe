// Cámaras e instrumentos del material rodante. Los centros ópticos, las
// mamparas y las pantallas se definen en el sistema local de cada caja.
import * as T from '../../estaciones/vendor/three.js';
import {vistaDeViaje,horaLlegada} from './salon.js';
import {pasillo} from './pasillo.js';
import {marco} from './marcos.js';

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
      if(nivel)Object.assign(datos,pasillo(c,v,nivel,punto));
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

function mercancias(c,teu,diesel) {
  const {usados,capacidad}=teu;
  const texto=(t,x,y,tam,color='#d2e6ee',alinea='left')=>{
    c.font='bold '+tam+'px Arial,sans-serif';
    c.fillStyle=color;c.textAlign=alinea;
    c.fillText(t,x,y,268);
  };
  c.fillStyle='#283e52';c.fillRect(587,0,309,42);
  texto('MERCANCÍAS',606,23,18,'#80b7ce');
  texto(usados+' / '+capacidad+' TEU',741,92,38,'#f3d9a1','center');
  const vagones=capacidad/3, paso=266/Math.max(1,vagones);
  for(let i=0;i<vagones;i++) {
    const n=Math.round(usados*(i+1)/vagones)-Math.round(usados*i/vagones);
    for(let j=0;j<3;j++) {
      c.fillStyle=n>j?'#7cd4bf':'#2b4051';
      c.fillRect(607+paso*i,165-j*16,Math.max(1,paso-3),13);
    }
  }
  c.fillStyle='#203044';c.fillRect(587,191,309,65);
  texto(vagones+' PLAT.',606,224,22);
  texto(diesel?'DIÉSEL':'ELÉCTRICA',874,224,18,'#9cc8da','right');
}

// Instrumentación de los automotores clásicos. Aguja física con escala
// impresa, indicadores de puertas y una pequeña pantalla de servicio.
function cuadroClasico(c,{velocidad,puertas,minuto,destino,linea,modelo,vmax,proxima,llegada,noche}) {
  const circulo=(x,y,r,color)=>{
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
  };
  const rotulo=(t,x,y,h,color,ancho=240,fuente='Arial,sans-serif')=>{
    c.font='bold '+h+'px '+fuente;c.fillStyle=color;
    c.textAlign='center';c.textBaseline='middle';c.fillText(String(t),x,y,ancho);
  };
  c.fillStyle=noche?'#121619':'#30363a';c.fillRect(0,0,896,256);
  for(const x of [10,274,644,884])for(const y of [10,245]){
    circulo(x,y,5,'#141617');circulo(x,y-1,4,'#73868d');
    c.fillStyle='#212527';c.fillRect(x-4,y-2,8,2);
  }
  circulo(142,128,124,'#090d0d');
  circulo(142,128,120,'#687273');
  circulo(142,128,116,'#101418');
  circulo(142,128,110,noche?'#19221c':'#242625');
  const clara=noche?'#cbec9d':'#fff7dd';
  const max=vmax<=80?120:vmax<=120?160:200;
  const punto=(k,r)=>{
    const a=(-222+264*Math.min(1,k/max))*Math.PI/180;
    return [142+Math.cos(a)*r,128+Math.sin(a)*r];
  };
  c.strokeStyle=clara;
  for(let k=0;k<=max;k+=5) {
    const mayor=k%20===0;
    c.beginPath();c.lineWidth=mayor?3:1.75;
    c.moveTo(...punto(k,mayor?86:97));c.lineTo(...punto(k,106));c.stroke();
    if(mayor)rotulo(k,...punto(k,71),17,clara);
  }
  rotulo('km/h',142,165,15,clara);
  c.fillStyle='#0a0c0b';c.fillRect(108,186,68,31);
  rotulo(velocidad,142,202,23,'#d7e5b3',65,'monospace');
  c.strokeStyle='#ff5a37';c.lineWidth=4;c.beginPath();c.moveTo(142,128);c.lineTo(...punto(velocidad,104));c.stroke();
  circulo(142,128,9,'#92938a');circulo(142,128,6,'#151616');
  const reloj=Number.isFinite(minuto)?dos(Math.floor(minuto/60))+':'+dos(minuto%60):'—:—';
  c.fillStyle='#161819';c.fillRect(284,16,349,224);
  c.fillStyle='#0e1e19';c.fillRect(296,28,325,200);
  const lcd=noche?'#efad52':'#f6c471';
  rotulo(texto(linea||modelo),370,64,30,lcd,136,'monospace');
  rotulo(reloj,544,64,30,lcd,134,'monospace');
  c.fillStyle='#586243';c.fillRect(310,92,296,2);
  rotulo(proxima?(Number.isFinite(llegada)?'PRÓXIMA PARADA':'ESTACIÓN'):'DESTINO',458,122,16,'#a4b797');
  rotulo(texto(proxima||destino)||'EN PRUEBAS',458,162,28,lcd,294,'monospace');
  rotulo(horaLlegada(llegada)||texto(modelo),458,202,19,'#b3cfa3',294,'monospace');
  rotulo('PUERTAS',762,39,20,clara);
  for (const [j,lado] of ['izquierdo','derecho'].entries()){
    const x=705+j*113, abiertas=puertas[lado]>.005;
    circulo(x,114,42,'#171817');circulo(x,114,36,'#657370');
    circulo(x,114,33,'#101712');
    const luz=c.createRadialGradient(x-7,105,4,x,114,30);
    luz.addColorStop(0,abiertas?'#fff5b4':'#e6ffcb');
    luz.addColorStop(.52,abiertas?'#efaa43':'#5bc87a');
    luz.addColorStop(1,abiertas?'#954d1d':'#276238');
    circulo(x,114,29,luz);
    rotulo(j?'DERECHA':'IZQUIERDA',x,190,17,clara,106);
  }
}

// Esquema visual propio. Sin indicaciones ficticias de señalización,
// autorizaciones de movimiento ni límites de velocidad de la infraestructura.
function cuadro(ctx, {velocidad, puertas, minuto, destino, linea, modelo, vmax, proxima, llegada, teu, diesel}) {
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
  if(proxima) {
    letra(texto(linea||modelo),337,23,18,'#80b7ce','left',76);
    letra(texto(destino),560,23,18,'#d4ebf3','right',139);
    const hora=horaLlegada(llegada);
    letra(hora?'PRÓXIMA PARADA':'ESTACIÓN',450,68,17,'#87d5ea','center',220);
    letra(texto(proxima),450,105,24,'#e4f3fc','center',222);
    letra(hora||'EN ANDÉN',450,156,30,'#f3d9a1','center',212);
  } else {
    letra('SERVICIO',338,23,18,'#80b7ce');
    letra(texto(linea || modelo),450,90,42,'#c7e4f2','center',224);
    letra(texto(destino) || 'EN PRUEBAS',450,142,24,'#dfecf2','center',222);
  }
  caja(321,191,256,65,'#203044');
  const reloj = Number.isFinite(minuto) ? dos(Math.floor(minuto/60))+':'+dos(Math.floor(minuto%60)) : '—:—';
  letra(reloj,450,225,38,'#f6df9f','center');
  if(teu){mercancias(c,teu,diesel);return;}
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
  const marcos=new Map();
  let junta;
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
      if(op.calidad>0) {
        if(!marcos.has(c.v))marcos.set(c.v,marco(c.v,op.m.niveles.cerca));
        const geometria=marcos.get(c.v);
        if(geometria) {
          junta??=new T.MeshStandardMaterial({vertexColors:true,roughness:.708,metalness:.083,side:T.DoubleSide});
          const borde=new T.Mesh(geometria,junta);
          borde.name='Perfil interior de la luna';m.add(borde);
        }
      }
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
      const puertas=estado.invertido?{izquierdo:estado.puertas.derecho,derecho:estado.puertas.izquierdo}:estado.puertas;
      const izq=Math.round(puertas.izquierdo*10), der=Math.round(puertas.derecho*10);
      const {proxima,llegada}=estado;
      const {teu}=root.userData;
      const clave=[velocidad,minuto,izq,der,proxima,llegada,estado.noche,teu?.usados].join('/');
      if(clave===ultimaClave)return false;
      ultimaClave=clave;
      const ficha=op.m.ficha;
      const pintar=['s440','s446','s450','r592','s2400','s3600'].includes(ficha.id)?cuadroClasico:cuadro;
      pintar(ctx, {velocidad, puertas, minuto, destino:textoDestino, proxima,llegada,teu,
        diesel:ficha.diesel,noche:estado.noche,
        linea:textoLinea, modelo:op.modelo, vmax:op.m.ficha.vmax||(/^(s10[036]|s112|iryo|ouigo|av2030)/.test(op.modelo)?350:220)});
      mapa.needsUpdate=true;
      return true;
    },
    liberar() {
      if(!panel)return;
      for(const c of extremos) {c.instrumentos.removeFromParent();c.instrumentos.geometry.dispose();}
      for(const g of marcos.values())g?.dispose();
      marcos.clear();junta?.dispose();
      mapa.dispose();material.dispose();
    }
  };
}
