// Trenes 3D de «ten fe» modelados en tools/trenes3d. Sustituyen de cerca a los
// de makeTrain y respetan su contrato: morro en z = 0, el tren crece hacia +Z,
// cabeza del carril en y = 0 y último coche girado.
//
//   const tren = await cargarTren({modelo: 's103', producto: 'AVE', fecha: '2027-03-01', coches: 8, look});
//   escena.add(tren);
//   tren.userData.avanzar(metros, segundos);  // gira ruedas y balancea la caja
//   tren.userData.puertas('derecho', .5);     // 0 cerradas, 1 abiertas
//   tren.userData.cambiarVia({ancho:1435, tension:25000});  // mm y V, 0 sin catenaria
//   tren.userData.pantografo(0..1); .luces({cabeza, cola, interior, cabina}); .limpiar(0..1); .noche(si)
//   tren.userData.liberar();
import {aprieto,justa,ladoMax,suelta} from '../memoria.js';
import {admite,comprimida} from './bc7.js';
import * as T from '../../estaciones/vendor/three.js';
import {familyOf, newLook} from '../../estaciones/liveries.js';
import {leerMalla, unir, encajarMarco} from './malla.js';
import {montarCabinas, vistasInteriores} from './cabina.js';
import {montarIndicadores} from './teleindicador.js';
import {montarPaneles,montarDirectorio,numerar} from './paneles.js';
import {montarInformacion, ventanillas} from './salon.js';
import {acabados, coordenadas,paletaInterior,revestimientos,zonasInteriores} from './superficies.js';
import {Trazado} from './trazado.js';
import {entradas,reparto} from './pasillo.js';
import {Andable} from './andar.js';

// Modelos bajo demanda. El paquete puede residir en la web del juego o en
// un segundo origen (manual de instalación en tools/trenes3d).
const raiz = globalThis.TENFE_COMPLEMENTOS_ROOT;
const BASE = raiz ? new URL('trenes/modelos/', new URL(String(raiz).replace(/\/?$/, '/'), globalThis.location.href))
  : new URL('./modelos/', import.meta.url);
const NIVELES = ['cerca', 'medio', 'lejano'];
// Distancia (m, para un campo de visión de 50°) hasta la que se usa cada nivel.
const ALCANCE = {2: [33, 176], 1: [20, 118], 0: [0, 96]};
const LAMINA = {2: 4096, 1: 2048, 0: 1024};
// Una librea a 4096 ocupa 140 MB entre copia y gráfica: con seis trenes en los andenes, una tableta se cierra.
// Solo dos trenes a la vez la llevan entera; los demás, a la mitad, que a unos metros no se distingue.
const enteras = () => {let n=0;for(const m of modelos.values())for(const k of m.esperas.keys())if(k.endsWith('@4096'))n++;return n};
const anchoLamina = (c, m, librea) => {
  // Comprimida ocupa 20 MB: va entera siempre, salvo con la memoria al mínimo.
  if (c && admite()) return aprieto() > 2 ? 2048 : 4096;
  // Sin compresión, la pintura de un tren no baja de 2048: a 1024 se ve borrosa desde el andén.
  const w = Math.min(LAMINA[c], Math.max(ladoMax(), aprieto() > 2 ? 1024 : 2048));
  if (w < 4096 || m.esperas.has(`${librea}@4096`)) return w;
  return m.esperas.has(`${librea}@2048`) || enteras() > 1 ? 2048 : w;
};

let indice = {};
export const listo = fetch(new URL('indice.json', BASE)).then(r => r.ok ? r.json() : {}, () => ({})).then(i => indice = i).catch(() => ({}));

const modelos = new Map();      // id → {ficha, niveles, geometrias, laminas, usos}

const limpio = m => String(m || '').toLowerCase().replace(/[^a-z0-9]/g, '');

function idDe(modelo, producto) {
  const m = limpio(modelo);
  if (indice[m]) return m;
  for (const [id, d] of Object.entries(indice)) if (d.alias?.includes(m)) return id;
  const p = limpio(producto);
  if (/ouigo|iryo/.test(p)) for (const [id, d] of Object.entries(indice)) if (d.alias?.some(a => p.includes(a))) return id;
  return null;
}

// ¿Hay modelo 3D para esto? Responde al momento; antes de `listo`, no.
export function disponible(modelo, producto) {
  const id = idDe(modelo, producto);
  return !!id && indice[id].niveles.length > 0 && indice[id].libreas.length > 0;
}

export function libreaDe(ficha, producto, modelo, fecha) {
  const hay = new Set(ficha.libreas), nueva = newLook(fecha), p = String(producto || '').toLowerCase();
  const familia = familyOf(producto, limpio(modelo)), epoca = nueva ? 'nueva' : 'antigua', otra = nueva ? 'antigua' : 'nueva';
  const propias = [];
  if (!nueva && (/alvia/.test(p) || (familia === 'intercity' && !/intercity|euromed/.test(p)))) propias.push('alvia-antigua');
  if (/euromed/.test(p)) propias.push(nueva ? 'ave-nueva' : 'euromed-antigua');
  propias.push(`${familia}-${epoca}`);
  // El cambio se decide por fecha, incluso si cambia el nombre comercial.
  // Las marcas territoriales y los competidores mantienen su propia pintura.
  if (/^(rodalies|lottu|ouigo|iryo)$/.test(familia)) propias.push(`${familia}-${otra}`);
  for (const l of propias) if (hay.has(l)) return l;
  const principal = ficha.libreas.find(l => l.endsWith(epoca) && !/^(rodalies|lottu|avlo)-/.test(l));
  return principal || ficha.libreas.find(l => l.endsWith(epoca)) || ficha.libreas[0] || null;
}

// --- carga --------------------------------------------------------------------
function modeloDe(id) {
  if (!modelos.has(id)) modelos.set(id, {id, ficha: null, niveles: {}, geometrias: new Map(), laminas: new Map(), esperas: new Map(), usos: 0, pendientes:0});
  return modelos.get(id);
}
// Visitar sucesivamente toda la flota no debe retener las 27 series
// descomprimidas. Sólo se limita la caché ya inactiva. Las reservas
// explícitas de precargar() permanecen listas para crearTren().
const inactivos=new Map(), limite=(justa()?8:28)*1024*1024;
let memoria=0;
function retener(m) {
  const n=inactivos.get(m);
  if(n!==undefined){memoria-=n;inactivos.delete(m);}
}
function descansar(m) {
  if(m.pendientes)return;
  for(const [k,l] of m.laminas) {
    if(l.usos || l.reservada)continue;
    l.textura.dispose();l.textura.image?.close?.();
    m.laminas.delete(k);m.esperas.delete(k);
  }
  if(m.usos || m.laminas.size || inactivos.has(m))return;
  let bytes=0;
  for(const d of Object.values(m.niveles))for(const grupos of Object.values(d.mallas))
    for(const g of grupos)bytes+=g.pos.byteLength+g.nor.byteLength+(g.uv?.byteLength||0)+g.col.byteLength+g.ind.byteLength;
  inactivos.set(m,bytes);memoria+=bytes;
  while(memoria>limite && inactivos.size) {
    const antiguo=inactivos.keys().next().value;
    retener(antiguo);
    for(const n of Object.keys(antiguo.niveles))antiguo.esperas.delete(n);
    antiguo.niveles={};
  }
}
function unaVez(m, clave, f) {
  if (!m.esperas.has(clave)) m.esperas.set(clave, f().catch(e => { m.esperas.delete(clave); throw e; }));
  return m.esperas.get(clave);
}
const cargarFicha = m => unaVez(m, 'ficha', async () => {
  const r = await fetch(new URL(`${m.id}/ficha.json`, BASE));
  if (!r.ok) throw new Error(`${m.id}: sin ficha`);
  return m.ficha = await r.json();
});
const cargarNivel = (m, nivel) => unaVez(m, nivel, async () => {
  const d = await leerMalla(new URL(`${m.id}/${nivel}.malla`, BASE));
  encajarMarco(m.ficha,d);
  prepararMatrices(d);
  return m.niveles[nivel] = d;
});
async function imagen(blob,w,h) {
  if(typeof createImageBitmap==='function') {
    try {
      return await createImageBitmap(blob,{resizeWidth:w,resizeHeight:h,resizeQuality:'high',
        premultiplyAlpha:'none',colorSpaceConversion:'none'});
    } catch { /* Algunos navegadores no admiten el escalado de WebP al decodificar. */ }
  }
  const url=URL.createObjectURL(blob);
  try {
    const img=new Image();
    const lista=new Promise((res,rej)=>{img.onload=res;img.onerror=()=>rej(new Error('Librea ilegible'));});
    img.src=url;await lista;
    if(img.naturalWidth===w&&img.naturalHeight===h)return img;
    const panel=document.createElement('canvas');
    panel.width=w;panel.height=h;
    const ctx=panel.getContext('2d',{alpha:false});
    ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,w,h);
    return panel;
  } finally {URL.revokeObjectURL(url);}
}
const cargarLamina = (m, librea, ancho) => unaVez(m, `${librea}@${ancho}`, async () => {
  const r = await fetch(new URL(`${m.id}/libreas/${librea}.webp`, BASE));
  if (!r.ok) throw new Error(`${m.id}: sin librea ${librea}`);
  const [w, h] = m.ficha.lamina, k = Math.min(1, ancho / w);
  const b = await imagen(await r.blob(), Math.round(w*k), Math.round(h*k));
  const junta = ancho > 1024 ? await comprimida(b) : null, t = junta || new T.CanvasTexture(b);
  t.flipY = false;                       // v = 0 es la primera fila de la lámina
  t.colorSpace = T.SRGBColorSpace;
  t.generateMipmaps = !junta;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.anisotropy = 16;
  t.name = `${m.id} ${librea}`;
  paletaInterior(t,m.ficha,b);
  // Lo que ya está en la gráfica no se guarda dos veces.
  if (junta) {b.close?.();t.onUpdate=()=>{t.onUpdate=null;for(const q of t.mipmaps)q.data=null;}}
  else suelta(t);
  const l = {clave: `${librea}@${ancho}`, textura: t, usos: 0};
  m.laminas.set(l.clave, l);
  return l;
});

// --- materiales -----------------------------------------------------------------
// Ondulación de la chapa pintada. Mapa local, repetible y compartido por la
// composición. La amplitud queda por debajo de un grado en las crestas.
function chapa() {
  const N = 192, pixels = new Uint8Array(N * N * 4);
  const a = 2 * Math.PI / N;
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k += 4) {
    const x = i * a, y = j * a;
    pixels[k] = 128 + Math.round(41 * Math.cos(2*x - y) + 22 * Math.sin(4*x + 3*y) + 6 * Math.cos(11*x + y));
    pixels[k+1] = 128 + Math.round(20 * Math.sin(2*y + x) + 18 * Math.sin(6*y - 3*x) + 7 * Math.cos(13*y + x));
    pixels[k+2] = pixels[k+3] = 255;
  }
  const mapa = new T.DataTexture(pixels, N, N, T.RGBAFormat);
  mapa.wrapS = mapa.wrapT = T.RepeatWrapping;
  mapa.repeat.set(10, 8);
  mapa.minFilter = T.LinearMipmapLinearFilter;
  mapa.magFilter = T.LinearFilter;
  mapa.generateMipmaps = true;
  mapa.needsUpdate = true;
  return mapa;
}
// Mismos valores que CLASES en tools/trenes3d/_malla.py.
function materialesDe(textura, calidad, ficha) {
  const base = {vertexColors: true};
  const rico = calidad > 0;
  const M = {
    carroceria: rico ? new T.MeshPhysicalMaterial({...base, map: textura, roughness: .46, metalness: 0, specularIntensity: .55, clearcoat: .34, clearcoatRoughness: .2,
      ...(calidad >= 2 && {clearcoatNormalMap: chapa(), clearcoatNormalScale: new T.Vector2(.023, .017)})})
      : new T.MeshStandardMaterial({...base, map: textura, roughness: .3}),
    tapizado: new T.MeshStandardMaterial({...base, map: textura, roughness: .86, emissive: 0xfff0dc, emissiveMap: textura, emissiveIntensity: 0}),
    mate: new T.MeshStandardMaterial({...base, roughness: .88}),
    satinado: new T.MeshStandardMaterial({...base, roughness: .5, metalness: .25}),
    metal: new T.MeshStandardMaterial({...base, roughness: .36, metalness: .92}),
    vidrio: new T.MeshStandardMaterial({...base, roughness: .05, metalness: 0, transparent: true, opacity: .68, depthWrite: false}),
    vidrio_claro: new T.MeshStandardMaterial({...base, roughness: .04, metalness: 0, transparent: true, opacity: .2, depthWrite: false}),
    interior_luz: new T.MeshStandardMaterial({...base, roughness: .6, emissive: 0xffe6bd}),
    luz_puerta: new T.MeshStandardMaterial({...base, roughness: .4, emissive: 0x40ff80, emissiveIntensity: .8}),
    faro: new T.MeshStandardMaterial({...base, roughness: .2, emissive: 0xffedcc}),
    faro_apagado: new T.MeshStandardMaterial({...base, roughness: .15}),
    piloto: new T.MeshStandardMaterial({...base, roughness: .3, emissive: 0xff0d08}),
    piloto_apagado: new T.MeshStandardMaterial({...base, roughness: .2}),
  };
  Object.assign(M,revestimientos(textura,ficha,calidad));
  M.luz_opuesta=M.luz_puerta.clone();
  for (const [k, m] of Object.entries(M)) m.name = 'Tren ' + k;
  return M;
}
const DIA = {faro: 2.6, piloto: 1.6, interior_luz: .55, tapizado: .175, vidrio: .80};
const NOCHE = {faro: 7, piloto: 3.2, interior_luz: 1.9, tapizado: .36, vidrio: .50};

// --- geometría ------------------------------------------------------------------
function geometria(g,pieza) {
  const b = new T.BufferGeometry();
  b.setAttribute('position', new T.BufferAttribute(g.pos, 3));
  b.setAttribute('normal', new T.BufferAttribute(g.nor, 3));
  b.setAttribute('color', new T.BufferAttribute(g.col, 4, true));
  if (g.uv) b.setAttribute('uv', new T.BufferAttribute(g.uv, 2));
  coordenadas(b,g,pieza);
  b.setIndex(new T.BufferAttribute(g.ind, 1));
  b.computeBoundingBox();
  b.computeBoundingSphere();
  return b;
}
// «coche» = caja sola; «coche#» = caja con las puertas cerradas soldadas.
function geometriasDe(m, nivel, malla) {
  const clave = nivel + '|' + malla;
  if (!m.geometrias.has(clave)) {
    const d = m.niveles[nivel];
    let grupos = d.mallas[malla];
    if (malla.endsWith('#')) {
      const v = malla.slice(0, -1);
      grupos = unir([{grupos: d.mallas[v]}, ...d.vehiculos[v].instancias.filter(i => esPuerta(d.vehiculos[v], i)).map(i => ({grupos: d.mallas[i.pieza]}))]);
    }
    m.geometrias.set(clave, (grupos || []).flatMap(g => {
      // Suelo, paredes y techo tienen cada uno su acabado. Comparten vértices.
      if(g.clase==='tapizado'&&nivel==='cerca'&&g.uv&&!malla.startsWith('butaca-')) {
        const todo=geometria(g,malla);
        return zonasInteriores(g,m.ficha.lamina[1]).map(({clase,ind})=>{
          const b=new T.BufferGeometry();
          for(const k in todo.attributes)b.setAttribute(k,todo.attributes[k]);
          b.setIndex(new T.BufferAttribute(ind,1));
          b.boundingBox=todo.boundingBox;b.boundingSphere=todo.boundingSphere;
          return {clase,geometria:b};
        });
      }
      if(g.clase!=='luz_puerta')return [{clase:g.clase,geometria:geometria(g,malla)}];
      // Los aros luminosos se suministran con la caja o con las hojas.
      // Un único par de materiales por composición sirve a ambos costados.
      const luces=[];
      for (const lado of [1,-1]) {
        const ind=g.ind.filter(i=>g.pos[i*3]*lado>0);
        if(ind.length)luces.push({clase:g.clase,lado,geometria:geometria({...g,ind},malla)});
      }
      return luces;
    }));
  }
  return m.geometrias.get(clave);
}
const esPuerta = (v, i) => i.movil !== undefined && /puerta|estribo/.test(v.moviles[i.movil].tipo);

const giroY = g => new T.Matrix4().makeRotationY(g * Math.PI / 180);
function prepararMatrices(d) {
  for (const v of Object.values(d.vehiculos)) for (const i of v.instancias)
    i.M = giroY(i.giro || 0).setPosition(i.x || 0, i.y || 0, i.z || 0);
}

// Postura del pantógrafo: la misma cuenta que panto_postura en _techo.py.
function postura(d, f) {
  const [bz, by] = d.plegado, [az, ay] = d.arriba, [Az, Ay] = d.A;
  const Hz = bz + (az - bz) * Math.sin(f * Math.PI / 2) ** 1.5, Hy = by + (ay - by) * f;
  const D = Math.hypot(Hz - Az, Hy - Ay), c = (d.L1 ** 2 + D * D - d.L2 ** 2) / (2 * d.L1 * D);
  const al = Math.acos(Math.min(1, Math.max(-1, c))), th = Math.atan2(Hy - Ay, Hz - Az);
  const [p, q] = [1, -1].map(e => [Az + d.L1 * Math.cos(th + e * al), Ay + d.L1 * Math.sin(th + e * al)]);
  const [Kz, Ky] = p[0] * d.sentido > q[0] * d.sentido ? p : q;
  return {base: [0, 0, 0], brazo: [Math.atan2(Ky - Ay, Kz - Az), Az, Ay], antebrazo: [Math.atan2(Hy - Ky, Hz - Kz), Kz, Ky], mesilla: [0, Hz, Hy]};
}

// --- formación --------------------------------------------------------------------
function formacionDe(ficha, coches) {
  let F = ficha.formacion;
  const n = Math.round(coches || 0);
  if (ficha.mercancias && n) {
    // Un único tractor, con una o más plataformas. Las dos señales de cola
    // deben viajar siempre en el último bastidor de la composición.
    const centro = F.slice(1,-1), vagones = Math.min(24, Math.max(1,n-1));
    return [F[0], ...Array.from({length:vagones-1},(_,i)=>centro[i%centro.length]), F.at(-1)];
  }
  if (ficha.formaciones && n) {
    const k = Object.keys(ficha.formaciones).map(Number).sort((a, b) => Math.abs(a - n) - Math.abs(b - n) || b - a)[0];
    if (Math.abs(k - n) < Math.abs(F.length - n)) F = ficha.formaciones[k];
  }
  if (!n || n === F.length) return F;
  if (n < F.length) {                              // andén corto: se quitan coches del centro
    const a = Math.ceil(n / 2), b = n - a;
    return [...F.slice(0, a), ...(b ? F.slice(-b) : [])];
  }
  const k = ficha.acoplable === false ? 1 : Math.min(3, Math.max(1, Math.round(n / F.length)));
  return Array.from({length: k}, (_, i) => F.map((c, j) => i < k - 1 && j === F.length - 1 ? {...c, hueco: ficha.hueco_acople ?? .8, acople: true}
    : c)).flat();
}

// La ficha usa texto (p. ej. '1,5 kV CC') y el atlas de líneas, voltios.
// 'Sin dato' y 'sin electrificación' no son el mismo estado.
function voltios(valor) {
  if (valor == null) return;
  const m = /^(0|1[,.]5|1500|3|3000|25|25000)(?:$|\s|k|v)/i.exec(String(valor).trim());
  if (!m) return;
  const v=Number(m[1].replace(',','.'));
  return v<1000 ? v*1000 : v;
}

class Composicion {
  constructor(m, lamina, op) {
    this.m = m;
    this.lamina = lamina;
    this.op = op;
    this.calidad = op.calidad ?? 2;
    this.estado = {giro: 0, puertas: {derecho: 0, izquierdo: 0}, panto: 1, limpia: 0, balanceo: 0, cabeceo: 0, via: 0, luces: {cabeza: 1, cola: 1, interior: 1, cabina: 0}, noche: !!op.look?.night};
    this.grupo = new T.Group();
    this.lotes = new Map();
    this.objetos = new Map();
    this.entradas = new Map();
    // Geometría y textura se comparten. Las luces y sus intensidades son propias.
    this.mats = materialesDe(lamina.textura, this.calidad, m.ficha);
    this.acabados = acabados(this.grupo,this.mats,this.calidad);
    retener(m);
    lamina.reservada=false;
    lamina.usos++;
    m.usos++;
    const f = m.ficha, porId = new Map(f.vehiculos.map(v => [v.id, v]));
    let z = 0;
    this.coches = op.formacion.map((c, i, F) => {
      const v = porId.get(c.vehiculo), L = v.largo;
      const M = c.girado ? giroY(180).setPosition(0, 0, z + L) : new T.Matrix4().setPosition(0, 0, z);
      const r = {v, c, M, z0: z, z1: z + L, girado: !!c.girado, nivel: null, delante: i === 0, detras: i === F.length - 1, pantos:c.pantos};
      z += L + (i < F.length - 1 ? c.hueco ?? f.separacion ?? .5 : 0);
      return r;
    });
    this.largo = z;
    this.reversible=!!(this.coches.at(-1)?.girado&&this.coches.at(-1)?.v.cabina);
    this.trazado = new Trazado(this.coches,z);
    if (f.mercancias) this.cargarContenedores(op.carga ?? 1, false);
    this.indicadores = montarIndicadores(this.grupo,this.coches,op);
    this.paneles = montarPaneles(this.grupo,this.coches,op);
    this.directorio = montarDirectorio(this.grupo,this.coches,op,()=>this.asientos());
    this.cabinas = montarCabinas(this.grupo,this.coches,op);
    this.informacion = montarInformacion(this.grupo,op);
    this.segundos=0;
    this.ocupacion=Math.max(0,Math.min(1,Number(op.ocupacion)||0));
    this.servicio=op.servicio??(this.ocupacion>0);
    this.estado.invertido=this.reversible&&!!op.cabinaCola;
    const nominal=op.ficha;
    this.plazas=m.niveles.cerca?this.coches.reduce((s,c)=>s+m.niveles.cerca.vehiculos[c.v.id].instancias
      .filter(j=>j.pieza?.startsWith('butaca-')).length,0):
      Math.round((nominal.plazas||0)*this.coches.length/nominal.formacion.length);
    if (op.nivel === 'cerca') this.cabinas.iniciar();
    this.niveles = op.niveles.filter(n => m.niveles[n]);
    this.vigia();
    this.escala = new T.Vector3(1,1,1);
    this.cambiarVia({ancho:op.anchoVia, tension:op.tension}, false);
    this.fijarNivel(this.coches.map(() => this.niveles.includes('medio') ? 'medio' : this.niveles[0]));
    this.luces();
  }

  cambiarVia({ancho, tension, animar=false}={}, repintar=true) {
    if (this.libre) return false;
    const f=this.op.ficha, galga=f.ancho_via || 1435;
    const via=[1000,1435,1668].includes(ancho) ? ancho : this.ancho ?? galga;
    const dual=f.tensiones?.[1]==='3 kV CC';
    const v=voltios(tension) ?? this.tension ??
      (dual && via===1668 ? 3000 : voltios(f.tensiones?.[0]) ?? 0);
    if (via===this.ancho && v===this.tension) return false;
    // 73 mm de anchura de cabeza de carril. Sólo se ajusta la distancia
    // entre centros de contacto. Caja y diámetro de rueda no cambian.
    this.escala.x = (via + 73) / (galga + 73);
    this.grupo.userData.trackGauge = this.ancho = via;
    this.grupo.userData.tension = this.tension = v;
    // Cada composición conserva su selección, independiente de las demás
    // instancias de una misma serie y del mando manual de plegado.
    this.intercambio=false;
    for (const k of this.coches) {
      const p = k.c.pantos;
      if (!p)continue;
      k.pantos = v===0 ? p.map(()=>'abajo') : dual && v===3000 && p.length===2 ? [p[1],p[0]] : p;
      const meta=k.pantos.map(s=>s==='arriba'?1:0);
      if (!animar || !k.elevacion) k.elevacion=meta;
      else if(k.elevacion.some((x,j)=>x!==meta[j]))this.intercambio=true;
    }
    if (repintar) { this.recalcular=true; this.recolocar(); }
    return true;
  }

  // El nuevo captador sólo se eleva después de recoger el anterior. Un
  // segundo cambio a mitad de recorrido conserva la altura alcanzada.
  intercambioPantos(dt) {
    if(!this.intercambio || dt<=0)return false;
    const recogiendo=this.coches.some(c=>c.elevacion?.some((x,j)=>x>0 && c.pantos[j]!=='arriba'));
    this.intercambio=false;
    for(const c of this.coches) {
      if(!c.elevacion)continue;
      for(let j=0;j<c.elevacion.length;j++) {
        const x=c.elevacion[j], arriba=c.pantos[j]==='arriba';
        c.elevacion[j]=arriba ? (recogiendo ? x : Math.min(1,x+dt/1.26)) : Math.max(0,x-dt/.81);
        if(c.elevacion[j] !== Number(arriba))this.intercambio=true;
      }
    }
    return true;
  }

  // Un objeto invisible que cada fotograma mide la distancia a la cámara.
  vigia() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(9), 3));
    const m = new T.Mesh(g, new T.MeshBasicMaterial({colorWrite: false, depthWrite: false}));
    m.name = 'Nivel de detalle';
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = false;
    m.raycast = () => {};
    // Si el anfitrión no pasa la cámara en tick, se miden las distancias
    // al terminar el fotograma. Nunca cambiamos el árbol durante render().
    m.onBeforeRender = (_, __, camara) => {
      if (!camara?.isPerspectiveCamera || this.externa || this.diferido || this.libre || this.op.nivel) return;
      this.diferido = true;
      queueMicrotask(() => { this.diferido = false; this.actualizar(camara); });
    };
    this.grupo.add(m);
    this.centinela = m;
  }
  cargarContenedores(fraccion, repintar = true) {
    if (!this.m.ficha.mercancias) return;
    const n = this.coches.length-1, capacidad = n*3;
    const usados = Math.max(0, Math.min(capacidad, Math.round((Number(fraccion)||0)*capacidad)));
    let colocados = 0;
    for (let i=1;i<=n;i++) {
      const total = Math.round(usados*i/n);
      this.coches[i].teu = total-colocados;
      colocados = total;
    }
    this.grupo.userData.teu = {usados, capacidad};
    if(repintar) {this.recalcular=true; this.recolocar();}
  }

  asientos() {
    if (!this.m.niveles.cerca) return [];
    this.butacas??=numerar(this.coches.flatMap((c,i) => this.m.niveles.cerca.vehiculos[c.v.id].instancias
      .filter(j=>j.pieza?.startsWith('butaca-'))
      .map(j=>({coche:i+1,x:c.girado?-j.x:j.x,y:j.y+.46,z:c.girado?c.z1-j.z:c.z0+j.z,
                giro:((j.giro||0)+(c.girado?180:0))%360}))));
    return this.butacas.map(p=>({...p}));
  }
  vistasInteriores() {
    if(!this.niveles.includes('cerca'))return [];
    this.vistas??=[...vistasInteriores(this.coches,this.m.niveles.cerca),
      ...ventanillas(this.coches,this.asientos(),this.m.niveles.cerca)];
    return this.vistas.map(v=>({...v}));
  }
  puesto() {
    if(!this.servicio)return null;
    return this.coches[this.estado.invertido?this.coches.length-1:0];
  }
  poblar() {
    if((this.ocupacion>0||this.servicio) && !this.cargaViajeros && this.niveles.includes('cerca')){
      const asientos=this.asientos();
      if(!asientos.length&&!this.servicio)return;
      this.cargaViajeros=import('./viajeros.js').then(m=>this.libre?null:m.sentar(this.grupo,asientos,this.op,this.coches))
        .then(v=>{
          if(this.libre || !v){v?.liberar();return}
          this.viajeros=v;
          v.mostrar(this.ojo,this.segundos,this.ocupacion,true,this.encuadre,this.puesto());
          this.op.look?.invalidate?.();
        }).catch(e=>console.warn('Viajeros del tren:',e.message));
    }
    return this.cargaViajeros;
  }
  // El salón tiene cientos de butacas independientes y un ocupante por
  // plaza utilizada. El frustum está en metros locales del tren, igual que
  // los centros de los asientos, incluso si se mueve por la estación.
  comprobarEncuadre(camara, ojo) {
    const angulo = camara.fov/camara.zoom;
    const antes = this.encuadre;
    const direccion = new T.Vector3(0,0,-1).transformDirection(camara.matrixWorld)
      .transformDirection(new T.Matrix4().copy(this.grupo.matrixWorld).invert());
    if (antes && antes.version===this.trazado.version && antes.ojo.distanceToSquared(ojo)<.072 &&
        antes.direccion.dot(direccion)>.99973 && Math.abs(antes.angulo-angulo)<.22 &&
        Math.abs(antes.aspecto-camara.aspect)<.006) return false;
    const vp = new T.Matrix4().multiplyMatrices(camara.projectionMatrix,camara.matrixWorldInverse)
      .multiply(this.grupo.matrixWorld);
    const frustum = new T.Frustum().setFromProjectionMatrix(vp,camara.coordinateSystem);
    const interior = this.coches.find(c =>
      !c.v.contenedores && ojo.z>c.z0+.008 && ojo.z<c.z1-.008 &&
      Math.abs(ojo.x)<(c.v.ancho||2.8)/2-.141 && ojo.y>.65 && ojo.y<(c.v.alto||4)-.14);
    // Los lotes de una composición larga contienen varios coches. En una
    // curva el volumen que encierra el lote entero puede cruzar el frustum
    // incluso si las otras cajas ya quedan a la espalda del viajero.
    // No ocultamos cajas en vistas exteriores para conservar sus sombras.
    const caja=new T.Box3();
    for (const c of this.coches) {
      c.oculto=false;
      if (!interior || interior===c) continue;
      const w=(c.v.ancho||3)/2+.64;
      caja.min.set(-w,-.28,c.z0-1.08);
      caja.max.set(w,5.83,c.z1+1.08);
      if (c.curva) caja.applyMatrix4(c.curva);
      c.oculto=!frustum.intersectsBox(caja);
    }
    const esfera = new T.Sphere(new T.Vector3(),1.14);
    this.encuadre = {frustum, direccion, ojo, interior, angulo, aspecto:camara.aspect,version:this.trazado.version,
      visible(x,y,z,c) {
        if(c?.oculto || Math.abs(ojo.z-z)>(interior ? 32 : 20)) return false;
        if(!interior && ojo.y>5.86 && Math.abs(ojo.x)<3.15) return false;
        esfera.center.set(x,y,z);
        if(c?.curva)esfera.center.applyMatrix4(c.curva);
        return frustum.intersectsSphere(esfera);
      }
    };
    return true;
  }
  actualizar(camara, aplazar = false) {
    if (!camara?.isPerspectiveCamera || this.op.nivel || this.libre) return false;
    this.grupo.updateWorldMatrix(true, false);
    camara.updateWorldMatrix(true, false);
    const local = new T.Vector3().setFromMatrixPosition(camara.matrixWorld).applyMatrix4(new T.Matrix4().copy(this.grupo.matrixWorld).invert());
    const p = this.trazado.observador(local);
    const k = Math.tan(camara.fov * Math.PI / 360) / Math.max(1e-4,camara.zoom) / Math.tan(25 * Math.PI / 180), A = ALCANCE[this.calidad];
    this.proyeccion=k;
    const cerca = this.niveles.includes('cerca');
    const encuadrado = cerca && this.comprobarEncuadre(camara,p);
    if (encuadrado) {
      this.informacion.acercar(this.encuadre.interior,p);
      this.directorio?.acercar(this.encuadre.interior);
      this.acabados?.acercar(this.encuadre.interior);
    }
    const puesto=this.puesto();
    const verPuesto=puesto && Math.max(puesto.z0-p.z,p.z-puesto.z1)<21;
    const cercaViajeros = (this.ocupacion>0||verPuesto) && Math.hypot(p.x,p.y-2,Math.max(-p.z,p.z-this.largo,0))<21;
    const movida = cercaViajeros ? !this.ojo || p.distanceToSquared(this.ojo)>.056 : !!this.ojo;
    if (movida) {
      this.ojo=cercaViajeros?p:null;
      if(cercaViajeros)this.poblar();
    }
    this.viajeros?.mostrar(this.ojo,this.segundos,this.ocupacion,movida || encuadrado || this.ultimoPuesto!==puesto,this.encuadre,puesto);
    this.ultimoPuesto=puesto;
    let cambia = encuadrado && !!this.encuadre.interior;
    if (cerca) this.cabinas.acercar(p);
    const n = this.coches.map(c => {
      const o=c.curva?c.ojo:p;
      const d = Math.hypot(o.x, o.y - 2, Math.max(c.z0 - o.z, 0, o.z - c.z1)) * k;
      const antes = NIVELES.indexOf(c.nivel);
      // un 12 % de margen para que no parpadee en la frontera
      let i = d < A[0] * (antes === 0 ? 1.12 : 1) ? 0 : d < A[1] * (antes <= 1 ? 1.12 : 1) ? 1 : 2;
      const interior = this.encuadre?.interior;
      // Desde el interior sólo los coches pegados al punto de vista se
      // ven a través del paso de intercirculación o los cristales.
      if (interior && interior!==c && Math.max(c.z0-p.z,p.z-c.z1)>3.4) i=Math.max(1,i);
      while (i < 2 && !this.niveles.includes(NIVELES[i])) i++;
      if (!this.niveles.includes(NIVELES[i])) i = NIVELES.indexOf(this.niveles.at(-1));
      cambia ||= NIVELES[i] !== c.nivel || (NIVELES[i] === 'cerca' &&
                  (encuadrado || (!c.oculto && c.instrumentos && !c.instrumentos.visible)));
      return NIVELES[i];
    });
    const R=this.op.look?.revelado,antes=this.coches.map(c=>c.nivel);
    if(R&&!R.muerto&&antes.some((q,i)=>q!==n[i])){
      // El coche sigue con el nivel que se ve hasta que el nuevo se pueda dibujar entero.
      if(this.espera&&this.espera.clave===n.join()&&!R.listas(this.espera.piezas))n.splice(0,n.length,...antes);
      else{
        const clave=n.join();
        this.fijarNivel(n);
        const piezas=[...this.objetos.values()].filter(o=>o.visible&&!R.lista(o));
        if(piezas.length){R.urge(piezas);this.espera={clave,piezas};n.splice(0,n.length,...antes)}else this.espera=null;
      }
    }
    if(this.puertasEnEspera&&R?.listas(this.puertasEnEspera)){this.puertasEnEspera=null;cambia=true}
    if (cambia) {
      this.fijarNivel(n,aplazar);
      this.op.look?.invalidate?.();
    }
    return cambia;
  }
  fijarNivel(n, aplazar = false) {
    this.coches.forEach((c, i) => { c.nivel = n[i]; });
    this.recalcular = true;
    if(!aplazar) this.recolocar();
  }

  lote(nivel, malla, sufijo) {
    const clave = nivel + '|' + malla + '|' + sufijo;
    let l = this.lotes.get(clave);
    if (!l) {
      const tope = malla.startsWith('butaca-') || malla==='paso-sala'
        ? this.coches.reduce((s,c) => s + this.m.niveles[nivel].vehiculos[c.v.id].instancias.filter(i => i.pieza === malla).length,0)
        : this.coches.length * 4 + 4;
      l = geometriasDe(this.m, nivel, malla).map(({clase, geometria, lado}) => {
        const mat = clase === 'faro' && !sufijo.includes('D') ? 'faro_apagado' :
          clase === 'piloto' && !sufijo.includes('T') ? 'piloto_apagado' :
          clase === 'luz_puerta' && lado*(sufijo.includes('G')?-1:1)<0 ? 'luz_opuesta' :
          clase === 'tapizado' && this.mats.asiento && malla.startsWith('butaca-') ? 'asiento' : clase;
        // En una composición de dos ramas los faros no comparten estado.
        // Las demás superficies sí admiten una sola llamada de dibujo.
        const id = nivel + '|' + malla + '|' + mat+(lado||'');
        if (this.objetos.has(id)) return this.objetos.get(id);
        const o = new T.InstancedMesh(geometria, this.mats[mat], tope);
        this.objetos.set(id, o);
        o.instanceMatrix.setUsage(T.DynamicDrawUsage);
        o.name = malla + ' ' + clase;
        o.count = 0;
        o.boundingSphere = new T.Sphere();
        o.castShadow = nivel !== 'lejano' && /^(carroceria|satinado)$/.test(clase) && !malla.includes('~');
        o.receiveShadow = !/vidrio|luz|faro|piloto/.test(clase);
        if (/^vidrio/.test(clase)) o.renderOrder = clase === 'vidrio' ? 2 : 1;
        this.grupo.add(o);
        return o;
      });
      this.lotes.set(clave, l);
    }
    return l;
  }
  // Con las puertas en movimiento la caja se dibuja con otra pieza, que ha de estar lista antes de
  // soltar la de puertas cerradas. Se va pidiendo desde que el coche se ve de cerca.
  cajaAbierta(c,v,luces){
    const R=this.op.look?.revelado;if(!R||R.muerto)return true;
    const G=c.girado?'G':'',k=c.nivel+G+luces;
    const l=(c.hojas??={})[k]??=[...this.lote(c.nivel,c.v.id,luces+G),
      ...v.instancias.filter(i=>i.movil!==undefined&&v.moviles[i.movil].tipo!=='limpia').flatMap(i=>this.lote(c.nivel,i.pieza,G))];
    if(R.listas(l))return true;
    R.urge(l);this.puertasEnEspera=l;return false;
  }
  pon(nivel, malla, M, sufijo = '') {
    for (const o of this.lote(nivel, malla, sufijo)) o.setMatrixAt(o.count++, M);
  }

  // El bogie opuesto de una misma caja puede quedar a más de veinte
  // metros del observador aunque el inmediato esté en primer plano.
  // No hace falta enviar arandelas y cabezas de perno al rasterizador
  // si su proyección ya es de un píxel. Las ruedas siguen girando.
  nivelRodaje(c,i) {
    if(c.nivel!=='cerca' || !this.encuadre || !this.niveles.includes('medio') ||
        !this.m.niveles.medio.mallas[i.pieza])return c.nivel;
    const ojo=c.curva?c.ojo:this.encuadre.ojo;
    const z=i.union || !c.girado?c.z0+(i.z||0):c.z1-(i.z||0);
    const d=Math.hypot(ojo.x,ojo.y-.66,ojo.z-z)*this.proyeccion;
    c.rodaje??=new Set();
    const limite=(this.calidad===2?15.7:11.2)*(c.rodaje.has(i)?1.1:.945);
    if(d<=limite){c.rodaje.add(i);return 'cerca';}
    c.rodaje.delete(i);
    return 'medio';
  }

  // Rehace todas las matrices: son unas cien, cuesta menos que llevar la cuenta.
  recolocar() {
    if (this.libre) return;
    for (const o of this.objetos.values()) o.count = 0;
    const e = this.estado, A = new T.Matrix4(), B = new T.Matrix4(), R = new T.Matrix4();
    this.botones();
    this.coches.forEach((c, n) => {
      if(c.oculto) {
        if(c.instrumentos)c.instrumentos.visible=false;
        for(const panel of c.pantallas || [])panel.visible=false;
        return;
      }
      const d = this.m.niveles[c.nivel], v = d.vehiculos[c.v.id], sentido = c.girado ? -1 : 1;
      // balanceo de la caja sobre la suspensión, distinto en cada coche
      const caja = new T.Matrix4().copy(c.M);
      if (e.balanceo || e.cabeceo) {
        const f = e.via * .19 - n * 1.7;
        R.makeRotationZ(e.balanceo * (Math.sin(f) + .4 * Math.sin(f * 2.3)));
        A.makeTranslation(0, .9 + Math.abs(e.balanceo) * 1.2 * Math.sin(f * 1.31), 0).multiply(R).multiply(B.makeRotationX(e.cabeceo * sentido));
        const zc = (c.z1 - c.z0) / 2;
        caja.multiply(B.makeTranslation(0, 0, zc)).multiply(A).multiply(B.makeTranslation(0, -.9, -zc));
      }
      if (c.instrumentos) {
        c.instrumentos.visible = c.nivel === 'cerca';
        c.instrumentos.matrix.copy(caja);
        c.instrumentos.matrixWorldNeedsUpdate = true;
      }
      this.informacion.colocar(c,caja);
      this.directorio?.colocar(c,caja);
      this.viajeros?.colocar(c,caja);
      if(this.acabados && this.encuadre?.interior===c)
        this.acabados.colocar(c,caja,()=>geometriasDe(this.m,c.nivel,c.v.id));
      this.paneles?.acercar(c);
      for(const panel of c.pantallas || []){
        panel.visible = panel.userData.soloCerca ? c.nivel==='cerca' : c.nivel!=='lejano';
        if(panel.visible){
          panel.matrix.copy(caja);
          panel.matrixWorldNeedsUpdate = true;
        }
      }
      // Al invertir en una estación terminal, el puesto de conducción de
      // cola pasa a ser cabeza. Las luces cambian sin girar la composición.
      const luces = c.delante ? (e.invertido?'T':'D') : c.detras ? (e.invertido?'D':'T') : '';
      const conHojas = v.moviles?.some(x => /puerta|estribo/.test(x.tipo));
      const hojas = !conHojas || c.nivel === 'lejano' || this.cajaAbierta(c,v,luces);
      const abiertas = v.moviles?.length && (e.puertas.derecho > 0 || e.puertas.izquierdo > 0) && hojas;
      this.pon(c.nivel, c.v.id + (conHojas && !abiertas ? '#' : ''), caja, luces+(c.girado?'G':''));
      for (const i of v.instancias) {
        if (i.cupo && !(i.cupo & (1 << (c.teu-1)))) continue;
        if (this.encuadre) {
          if (i.pieza.startsWith('butaca-') &&
              !this.encuadre.visible(i.x*sentido,i.y+.62,c.girado?c.z1-i.z:c.z0+i.z,c)) continue;
          if (this.encuadre.interior === c && (i.bogie || i.radio)) continue;
        }
        if (i.union) {
          if (c.detras || c.c.acople || (c.c.sinRodal && (i.bogie || i.radio))) continue;
          // Los fuelles y rodales compartidos ocupan el hueco siguiente,
          // siempre orientados en el sentido de la formación completa.
          A.copy(i.M); A.elements[14] += c.z0;
          this.trazado.apoyar(A);
          if (i.bogie || i.radio) A.scale(this.escala);
          if (i.radio) A.multiply(R.makeRotationX(e.giro / i.radio));
          this.pon(i.bogie||i.radio?this.nivelRodaje(c,i):c.nivel, i.pieza, A);
          continue;
        }
        if (i.partes) {
          const x=c.elevacion?.[i.panto]||0;
          const f=e.panto*x*x*(3-2*x);
          const q = postura(i.datos, f);
          A.multiplyMatrices(caja, i.M);
          for (const p of i.partes) {
            const [a, z, y] = q[p];
            R.makeRotationX(-a).setPosition(0, y, z);
            this.pon(c.nivel, i.pieza + '-' + p, B.multiplyMatrices(A, R));
          }
          continue;
        }
        if (i.movil !== undefined) {
          const mv = v.moviles[i.movil];
          if (mv.tipo === 'limpia') {
            const P = mv.posturas, s = Math.min(P.length - 1.0001, Math.max(0, e.limpia * (P.length - 1))), k = Math.floor(s), h = s - k;
            const w = P[k].map((x, j) => x + (P[k + 1][j] - x) * h);
            R.set(...w, 0, 0, 0, 1);
            this.acabados?.limpiar(c,mv,R,d.mallas[i.pieza]);
            this.pon(c.nivel, i.pieza, B.multiplyMatrices(caja, R));
          } else if (abiertas) {
            const lado = c.girado ? {derecho: 'izquierdo', izquierdo: 'derecho'}[mv.lado] : mv.lado;
            const f = e.puertas[lado], t = [0, 0, 0];
            let a0 = 0;
            for (const r of mv.recorrido) {
              const h = Math.min(1, Math.max(0, (f - a0) / (r.hasta - a0)));
              const s = h * h * (3 - 2 * h);
              r.mueve.forEach((x, j) => { t[j] += x * s; });
              a0 = r.hasta;
            }
            this.pon(c.nivel, i.pieza, B.multiplyMatrices(caja, R.makeTranslation(...t)),c.girado?'G':'');
          }
          continue;
        }
        if (i.bogie || i.radio) {
          A.multiplyMatrices(c.base || c.M,i.M);
          this.trazado.apoyar(A);
          A.scale(this.escala);
        } else A.multiplyMatrices(caja,i.M);
        if (i.radio) A.multiply(R.makeRotationX(sentido * e.giro / i.radio));
        if (i.rotor) A.multiply(R.makeRotationY(i.rotor * (e.ventilador || 0)));
        this.pon(i.bogie||i.radio?this.nivelRodaje(c,i):c.nivel, i.pieza, A);
      }
    });
    for (const o of this.objetos.values()) {
      o.visible = o.count > 0;
      if (!o.count) continue;
      o.instanceMatrix.clearUpdateRanges();
      if(o.count<o.instanceMatrix.count*.6)o.instanceMatrix.addUpdateRange(0,o.count*16);
      o.instanceMatrix.needsUpdate = true;
      if (this.recalcular || o.userData.ultimo !== o.count) {
        o.computeBoundingSphere();
        // Basta un solo recálculo por cambio de coche, puerta o nivel.
        // Este margen incluye carrera de hojas, cabeceo y pantógrafo.
        o.boundingSphere.radius += 2.2;
        o.userData.ultimo = o.count;
      }
    }
    this.acabados?.cerrar();
    this.cabinas.actualizar(e, this.v);
    this.informacion.actualizar(e, this.v);
    this.recalcular = false;
  }

  botones() {
    const p=this.estado.puertas;
    const ajustar=(m,f)=>{
      if(f<=.002) {
        m.emissive.setHex(0x295940);m.emissiveIntensity=.08;
      } else if(f>=.998) {
        m.emissive.setHex(0x40ff80);m.emissiveIntensity=1.28;
      } else {
        m.emissive.setHex(0xff912e);
        m.emissiveIntensity=1.29+.79*Math.sin(this.segundos*10.47);
      }
    };
    ajustar(this.mats.luz_puerta,p.derecho);
    ajustar(this.mats.luz_opuesta,p.izquierdo);
  }
  luces(l = {}) {
    const e = this.estado;
    Object.assign(e.luces, l);
    const V = e.noche ? NOCHE : DIA, M = this.mats;
    this.acabados?.noche(e.noche);
    M.faro.emissiveIntensity = V.faro * e.luces.cabeza;
    M.piloto.emissiveIntensity = V.piloto * e.luces.cola;
    M.interior_luz.emissiveIntensity = V.interior_luz * e.luces.interior;
    M.tapizado.emissiveIntensity = V.tapizado * e.luces.interior;
    if(M.asiento)M.asiento.emissiveIntensity=M.tapizado.emissiveIntensity;
    // El techo no ve el cielo ni el suelo iluminado: lo bañan las luminarias.
    M.cielo.emissiveIntensity=(e.noche?.62:.50)*e.luces.interior;
    M.pared.emissiveIntensity=(e.noche?.44:.26)*e.luces.interior;
    M.suelo.emissiveIntensity=(e.noche?.30:.16)*e.luces.interior;
    M.vidrio.opacity = V.vidrio + (1 - e.luces.interior) * .2;
  }
  // 'distancia' es el incremento firmado hacia +Z, en metros. Se separa
  // de la velocidad porque la escala de tiempo de la partida puede variar.
  tick(dt, {velocidad, distancia = 0, minuto, camara, lluvia = false, trazado, proxima, llegada, servicio, cabinaCola} = {}) {
    if (this.libre) return false;
    this.segundos+=Number.isFinite(dt)?Math.max(0,Math.min(.25,dt)):0;
    const e = this.estado;
    let cambio = false;
    if(typeof servicio==='boolean')this.servicio=servicio;
    if(this.reversible && typeof cabinaCola==='boolean' && e.invertido!==cabinaCola) {
      e.invertido=cabinaCola;this.recalcular=true;cambio=true;
    }
    if(proxima!==undefined) {
      e.proxima=String(proxima||'').replace(/\s+/g,' ').trim();
      e.llegada=Number.isFinite(llegada)?Math.floor(llegada):null;
    } else if(llegada!==undefined)e.llegada=Number.isFinite(llegada)?Math.floor(llegada):null;
    if(trazado!==undefined && this.trazado.situar(trazado)) {
      this.recalcular=true;
      cambio=true;
    }
    if (camara) {
      this.externa = true;
      cambio = this.actualizar(camara,true)||cambio;
    }
    if (Number.isFinite(minuto)) {
      const t = (minuto % 1440 + 1440) % 1440;
      e.minuto = t;
      const noche = t < 415 || t >= 1220;
      if (e.noche !== noche) { e.noche = noche; this.luces(); cambio = true; }
    }
    const s = Number.isFinite(dt) ? Math.min(.25, Math.max(0, dt)) : 0;
    const d = Number.isFinite(distancia) ? distancia : 0;
    const v = Number.isFinite(velocidad) ? velocidad : (s ? d / s : 0);
    if(this.intercambioPantos(s))cambio=true;
    if(this.acabados?.actualizar(lluvia,s,v))cambio=true;
    if (lluvia || this.barrido) {
      const f = (this.barrido || 0) + s / (Math.abs(v) > 20 ? 1.48 : 2.45);
      this.barrido = !lluvia && f >= 1 ? 0 : f % 1;
      e.limpia = Math.sin(this.barrido * Math.PI) ** 2;
      cambio = true;
    }
    if (!d && !s) {
      // Puede consultarse una composición con el reloj de viaje detenido.
      // La velocidad mostrada sigue siendo la del instante seleccionado.
      if(Number.isFinite(velocidad))this.v=v;
    } else if (d || v || this.v || e.balanceo || e.cabeceo) {
      this.avanzar(d, s, v, cabinaCola);
      return true;
    }
    if (cambio) this.recolocar();
    else {
      cambio = this.cabinas.actualizar(e, this.v??v);
      cambio = this.informacion.actualizar(e, this.v??v) || cambio;
    }
    return cambio;
  }
  avanzar(metros, segundos, velocidad, cabinaCola) {
    const e = this.estado;
    const sentido=velocidad??metros;
    if(typeof cabinaCola!=='boolean' && this.reversible && Math.abs(sentido)>.002 && !!e.invertido!==(sentido>0)) {
      e.invertido=sentido>0;
      this.recalcular=true;
    }
    e.giro += metros;
    e.via += metros;
    if (segundos > 0) {
      const v = velocidad ?? metros / segundos, a = Math.max(-1.5, Math.min(1.5, (v - (this.v ?? v)) / segundos));
      this.v = v;
      if (this.m.ficha.diesel && Math.abs(v) > .05) {
        e.ventilador = ((e.ventilador || 0) + segundos * (6 + Math.min(Math.abs(v), 32) * .55)) % (Math.PI * 2);
      }
      e.balanceo = .0034 * Math.min(1, Math.abs(v) / 28);
      e.cabeceo += (a * .0016 - e.cabeceo) * Math.min(1, segundos * 3);
      if (Math.abs(e.cabeceo) < 1e-6) e.cabeceo = 0;
    }
    this.recolocar();
  }
  liberar() {
    if (this.libre) return;
    this.libre = true;
    for (const o of this.objetos.values()) { o.removeFromParent(); o.dispose(); }
    this.lotes.clear();
    this.objetos.clear();
    this.indicadores.liberar();
    this.paneles?.liberar();
    this.directorio?.liberar();
    this.cabinas.liberar();
    this.informacion.liberar();
    this.acabados?.liberar();
    this.viajeros?.liberar();
    this.centinela.geometry.dispose();
    this.centinela.material.dispose();
    this.grupo.removeFromParent();
    const {m, lamina} = this;
    this.mats.carroceria.clearcoatNormalMap?.dispose();
    for (const x of Object.values(this.mats)) x.dispose();
    lamina.usos--;
    if (!--m.usos) {
      for (const l of m.geometrias.values()) for (const g of l) g.geometria.dispose();
      m.geometrias.clear();
    }
    descansar(m);
  }
}

function preparar({modelo, producto, fecha, coches, calidad = 2, look, nivel, ancho: anchoVia, destino, linea, tension, ocupacion, carga, servicio, cabinaCola}) {
  const id = idDe(modelo, producto);
  if (!id) return null;
  const m = modeloDe(id);
  if (!m.ficha) return {m};
  const librea = libreaDe(m.ficha, producto, modelo, fecha);
  calidad = Math.round(Math.max(0, Math.min(2, calidad)));
  const niveles = nivel ? [nivel] : NIVELES.filter((n, i) => m.ficha.niveles.includes(n) && (i || calidad > 0));
  const clave = /avlo/i.test(librea) ? 's106avlo' : limpio(modelo).replace(/^106/,'s106');
  const variante = m.ficha.variantes?.[clave];
  const ficha = variante ? {...m.ficha,...variante} : m.ficha;
  const formacion = formacionDe(ficha, coches);
  return {m, ficha, librea, calidad, anchoVia, tension, linea, destino, fecha, ocupacion, carga, servicio, cabinaCola,
    ancho: anchoLamina(look && look.detailed === false ? Math.min(1, calidad) : calidad, m, librea), niveles, formacion, look, nivel, producto, modelo};
}

// Sincrónico: devuelve el tren si todo está ya en memoria; si no, null.
export function crearTren(opciones) {
  const p = preparar(opciones);
  const lamina = p?.librea && p.m.laminas.get(`${p.librea}@${p.ancho}`);
  if (!lamina || !p.niveles.every(n => p.m.niveles[n])) return null;
  const c = new Composicion(p.m, lamina, p), g = c.grupo;
  g.name = 'Tren ' + p.m.ficha.nombre;
  const familia = p.librea.replace(/-(antigua|nueva)$/, '');
  Object.assign(g.userData, {
    length: c.largo, trackGauge: c.ancho, family: familia, model: opciones.modelo, count: c.coches.length, quality: p.calidad, livery: p.librea, ficha: p.ficha,
    avanzar: (m, s) => c.avanzar(m, s),
    tick: (dt, estado) => c.tick(dt, estado),
    cambiarVia: tramo => c.cambiarVia(tramo),
    proyectarVista: v => c.trazado.proyectarVista(v),
    dispose: () => c.liberar(),
    puertas: (lado, f) => {
      if (!['derecho','izquierdo','ambos'].includes(lado) || !Number.isFinite(f)) return;
      const x = Math.max(0, Math.min(1, f));
      let cambio = false;
      for (const l of lado === 'ambos' ? ['derecho', 'izquierdo'] : [lado]) {
        cambio ||= c.estado.puertas[l] !== x;
        c.estado.puertas[l] = x;
      }
      if (cambio) c.recolocar();
    },
    pantografo: f => { c.estado.panto = Math.max(0, Math.min(1, f)); c.recolocar(); },
    rotular: (linea,destino) => {
      c.indicadores.rotular(linea,destino);
      c.paneles?.rotular(linea,destino);
      c.directorio?.rotular(linea,destino);
      c.cabinas.rotular(linea,destino);
      c.cabinas.actualizar(c.estado,c.v);
      c.informacion.rotular(linea,destino);
      c.informacion.actualizar(c.estado,c.v);
    },
    asientos: () => c.asientos(),
    aforo: () => reparto(p.ficha,c.plazas,c.ocupacion),
    cargarContenedores: fraccion => c.cargarContenedores(fraccion),
    ocupacion: valor => {
      if(Number.isFinite(valor)){
        c.ocupacion=Math.max(0,Math.min(1,valor));
        if(c.ojo)c.poblar();
        c.viajeros?.mostrar(c.ojo,c.segundos,c.ocupacion,true,c.encuadre,c.puesto());
      }
      return c.ocupacion;
    },
    viajerosListos: () => c.cargaViajeros,
    vistasInteriores: () => c.vistasInteriores(),
    limpiar: f => { c.estado.limpia = Math.max(0, Math.min(1, f)); c.recolocar(); },
    luces: l => c.luces(l),
    noche: si => { c.estado.noche = !!si; c.luces(); },
    actualizar: camara => { c.externa = !!camara; return c.actualizar(camara); },
    liberar: () => c.liberar(),
    posicionesPantos: () => c.coches.flatMap(k => c.m.niveles[k.nivel].vehiculos[k.v.id].instancias
      .filter(i => i.panto !== undefined)
      .map(i => {
        const x=k.elevacion?.[i.panto]||0;
        return {z: k.girado ? k.z1 - i.z : k.z0 + i.z, y: i.y, activo: k.pantos?.[i.panto] === 'arriba',
          elevacion:c.estado.panto*x*x*(3-2*x)};
      }))
      .sort((a,b) => a.z - b.z),
    // Dónde quedan las puertas de cada costado, en metros desde el morro.
    // Por dónde se pisa dentro, para recorrerlo andando. Solo con el modelo de cerca en memoria.
    andable: () => c.niveles.includes('cerca')&&c.m.niveles.cerca ? c.andar??=new Andable(c.coches,c.m.niveles.cerca,c.m.ficha.id) : null,
    posicionesPuertas: lado => {
      if(!c.entradas.has(lado))c.entradas.set(lado,entradas(c.coches,lado,c.m.niveles.cerca));
      return c.entradas.get(lado).slice();
    },
  });
  // El motor de estaciones retira los trenes con removeFromParent: si nadie lo
  // vuelve a colgar enseguida, se suelta la memoria.
  g.addEventListener('removed', () => setTimeout(() => { if (!g.parent) c.liberar(); }, 4000));
  return g;
}

async function traer(p) {
  // Si una petición falla, se esperan las que están en curso antes de
  // soltar la referencia. Así una lámina tardía no queda huérfana.
  const resultados=await Promise.allSettled([cargarLamina(p.m,p.librea,p.ancho),
    ...p.niveles.map(n=>cargarNivel(p.m,n))]);
  const fallo=resultados.find(r=>r.status==='rejected');
  if(fallo)throw fallo.reason;
  return resultados[0].value;
}

export async function cargarTren(opciones) {
  await listo;
  let p = preparar(opciones);
  if (!p) return null;
  const m=p.m;
  m.pendientes++;retener(m);
  try {
    if (!p.m.ficha) {
      await cargarFicha(p.m);
      p = preparar(opciones);
    }
    if (!p.librea || !p.niveles.length) return null;
    await traer(p);
    return crearTren(opciones);
  } catch (e) {
    console.warn('Tren 3D no disponible:', e.message);
    return null;
  } finally {m.pendientes--;descansar(m);}
}

// Puertas de una composición con solo su ficha, antes de traer el modelo: así quien
// espera en el andén ya se coloca en el sitio exacto.
const puertasFicha=new Map();
cargarTren.puertas=async opciones=>{
  await listo;
  const clave=[opciones.modelo,opciones.producto,opciones.coches].join('|');
  if(!puertasFicha.has(clave))puertasFicha.set(clave,(async()=>{
    let p=preparar(opciones);if(!p)return null;
    if(!p.m.ficha){await cargarFicha(p.m);p=preparar(opciones)}
    const f=p.ficha,porId=new Map(f.vehiculos.map(v=>[v.id,v]));let z=0;
    const coches=p.formacion.map((c,i,F)=>{
      const v=porId.get(c.vehiculo),r={v,z0:z,z1:z+v.largo,girado:!!c.girado};
      z=r.z1+(i<F.length-1?c.hueco??f.separacion??.5:0);return r;
    });
    const lado=l=>entradas(coches,l).map(q=>({z:q.z,y:q.y}));
    return {derecho:lado('derecho'),izquierdo:lado('izquierdo'),largo:z};
  })().catch(()=>null));
  return puertasFicha.get(clave);
};

// Trae a memoria lo que haga falta sin crear objetos. lista = opciones de cargarTren.
export async function precargar(lista) {
  await listo;
  return Promise.all(lista.map(async o => {
    let p = preparar(o);
    if (!p) return false;
    const m=p.m;
    m.pendientes++;retener(m);
    try {
      await cargarFicha(p.m);
      p = preparar(o);
      if(!p.librea || !p.niveles.length)return false;
      const lamina=await traer(p);
      lamina.reservada=true;
      return true;
    } catch { return false; }
    finally {m.pendientes--;descansar(m);}
  }));
}
