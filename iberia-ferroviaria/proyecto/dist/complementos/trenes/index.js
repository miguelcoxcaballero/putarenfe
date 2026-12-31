// Trenes 3D de «ten fe» modelados en tools/trenes3d. Sustituyen de cerca a los
// de makeTrain y respetan su contrato: morro en z = 0, el tren crece hacia +Z,
// cabeza del carril en y = 0 y último coche girado.
//
//   const tren = await cargarTren({modelo: 's103', producto: 'AVE', fecha: '2027-03-01', coches: 8, look});
//   escena.add(tren);
//   tren.userData.avanzar(metros, segundos);  // gira ruedas y balancea la caja
//   tren.userData.puertas('derecho', .5);     // 0 cerradas, 1 abiertas
//   tren.userData.pantografo(0..1); .luces({cabeza, cola, interior, cabina}); .limpiar(0..1); .noche(si)
//   tren.userData.liberar();
import * as T from '../../estaciones/vendor/three.js';
import {familyOf, newLook} from '../../estaciones/liveries.js';
import {leerMalla, unir} from './malla.js';

const BASE = new URL('./modelos/', import.meta.url);
const NIVELES = ['cerca', 'medio', 'lejano'];
// Distancia (m, para un campo de visión de 50°) hasta la que se usa cada nivel.
const ALCANCE = {2: [75, 380], 1: [42, 260], 0: [0, 160]};
const LAMINA = {2: 4096, 1: 2048, 0: 1024};

let indice = {};
export const listo = fetch(new URL('indice.json', BASE)).then(r => r.ok ? r.json() : {}, () => ({})).then(i => indice = i);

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
  if (!nueva && /alvia/.test(p)) propias.push('alvia-antigua');
  if (!nueva && /euromed/.test(p)) propias.push('euromed-antigua');
  for (const l of [...propias, `${familia}-${epoca}`, `${familia}-${otra}`]) if (hay.has(l)) return l;
  return ficha.libreas.find(l => l.endsWith(epoca)) || ficha.libreas[0] || null;
}

// --- carga --------------------------------------------------------------------
function modeloDe(id) {
  if (!modelos.has(id)) modelos.set(id, {id, ficha: null, niveles: {}, geometrias: new Map(), laminas: new Map(), esperas: new Map(), usos: 0});
  return modelos.get(id);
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
  prepararMatrices(d);
  return m.niveles[nivel] = d;
});
const cargarLamina = (m, librea, ancho) => unaVez(m, `${librea}@${ancho}`, async () => {
  const r = await fetch(new URL(`${m.id}/libreas/${librea}.webp`, BASE));
  if (!r.ok) throw new Error(`${m.id}: sin librea ${librea}`);
  const [w, h] = m.ficha.lamina, k = Math.min(1, ancho / w);
  const b = await createImageBitmap(await r.blob(), {resizeWidth: Math.round(w * k), resizeHeight: Math.round(h * k), resizeQuality: 'high',
    premultiplyAlpha: 'none', colorSpaceConversion: 'none'});
  const t = new T.CanvasTexture(b);
  t.flipY = false;                       // v = 0 es la primera fila de la lámina
  t.colorSpace = T.SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.anisotropy = 8;
  t.name = `${m.id} ${librea}`;
  const l = {clave: `${librea}@${ancho}`, textura: t, usos: 0, materiales: null};
  m.laminas.set(l.clave, l);
  return l;
});

// --- materiales -----------------------------------------------------------------
// Mismos valores que CLASES en tools/trenes3d/_malla.py.
function materialesDe(textura, calidad) {
  const base = {vertexColors: true};
  const rico = calidad > 0;
  const M = {
    carroceria: rico ? new T.MeshPhysicalMaterial({...base, map: textura, roughness: .36, metalness: 0, clearcoat: .85, clearcoatRoughness: .07})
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
  for (const [k, m] of Object.entries(M)) m.name = 'Tren ' + k;
  return M;
}
const DIA = {faro: 2.6, piloto: 1.6, interior_luz: .55, tapizado: .04, vidrio: .68};
const NOCHE = {faro: 7, piloto: 3.2, interior_luz: 1.9, tapizado: .42, vidrio: .42};

// --- geometría ------------------------------------------------------------------
function geometria(g) {
  const b = new T.BufferGeometry();
  b.setAttribute('position', new T.BufferAttribute(g.pos, 3));
  b.setAttribute('normal', new T.BufferAttribute(g.nor, 3));
  b.setAttribute('color', new T.BufferAttribute(g.col, 4, true));
  if (g.uv) b.setAttribute('uv', new T.BufferAttribute(g.uv, 2));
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
    m.geometrias.set(clave, (grupos || []).map(g => ({clase: g.clase, geometria: geometria(g)})));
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
    : i && !j ? {...c, acople: true} : c)).flat();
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
    this.mats = lamina.materiales ||= materialesDe(lamina.textura, this.calidad);
    lamina.usos++;
    m.usos++;
    const f = m.ficha, porId = new Map(f.vehiculos.map(v => [v.id, v]));
    let z = 0;
    this.coches = op.formacion.map((c, i, F) => {
      const v = porId.get(c.vehiculo), L = v.largo;
      const M = c.girado ? giroY(180).setPosition(0, 0, z + L) : new T.Matrix4().setPosition(0, 0, z);
      const r = {v, c, M, z0: z, z1: z + L, girado: !!c.girado, nivel: null, delante: i === 0, detras: i === F.length - 1};
      z += L + (i < F.length - 1 ? c.hueco ?? f.separacion ?? .5 : 0);
      return r;
    });
    this.largo = z;
    this.esfera = new T.Sphere(new T.Vector3(0, 2.2, z / 2), z / 2 + 4);
    this.niveles = NIVELES.filter(n => m.niveles[n]);
    this.vigia();
    this.fijarNivel(this.coches.map(() => this.niveles[this.niveles.length > 1 && this.calidad < 1 ? 1 : 0]));
    this.luces();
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
    m.onBeforeRender = (_, __, camara) => this.actualizar(camara);
    this.grupo.add(m);
    this.centinela = m;
  }
  actualizar(camara) {
    if (!camara?.isPerspectiveCamera || this.op.nivel || this.libre) return false;
    const p = new T.Vector3().setFromMatrixPosition(camara.matrixWorld).applyMatrix4(new T.Matrix4().copy(this.grupo.matrixWorld).invert());
    const k = Math.tan(camara.fov * Math.PI / 360) / Math.tan(25 * Math.PI / 180), A = ALCANCE[this.calidad];
    let cambia = false;
    const n = this.coches.map(c => {
      const d = Math.hypot(p.x, p.y - 2, Math.max(c.z0 - p.z, 0, p.z - c.z1)) * k;
      const antes = NIVELES.indexOf(c.nivel);
      // un 12 % de margen para que no parpadee en la frontera
      let i = d < A[0] * (antes === 0 ? 1.12 : 1) ? 0 : d < A[1] * (antes <= 1 ? 1.12 : 1) ? 1 : 2;
      while (i < 2 && !this.niveles.includes(NIVELES[i])) i++;
      if (!this.niveles.includes(NIVELES[i])) i = NIVELES.indexOf(this.niveles.at(-1));
      cambia ||= NIVELES[i] !== c.nivel;
      return NIVELES[i];
    });
    if (cambia) {
      this.fijarNivel(n);
      this.op.look?.invalidate?.();
    }
    return cambia;
  }
  fijarNivel(n) {
    this.coches.forEach((c, i) => { c.nivel = n[i]; });
    this.recolocar();
  }

  lote(nivel, malla, sufijo) {
    const clave = nivel + '|' + malla + '|' + sufijo;
    let l = this.lotes.get(clave);
    if (!l) {
      const tope = this.coches.length * 4 + 4;
      l = geometriasDe(this.m, nivel, malla).map(({clase, geometria}) => {
        const mat = clase === 'faro' && !sufijo.includes('D') ? 'faro_apagado' : clase === 'piloto' && !sufijo.includes('T') ? 'piloto_apagado' : clase;
        const o = new T.InstancedMesh(geometria, this.mats[mat], tope);
        o.instanceMatrix.setUsage(T.DynamicDrawUsage);
        o.name = malla + ' ' + clase;
        o.count = 0;
        o.boundingSphere = this.esfera;
        o.castShadow = nivel !== 'lejano' && !/vidrio|luz|faro|piloto|tapizado/.test(clase);
        o.receiveShadow = !/vidrio|luz|faro|piloto/.test(clase);
        if (/^vidrio/.test(clase)) o.renderOrder = clase === 'vidrio' ? 2 : 1;
        this.grupo.add(o);
        return o;
      });
      this.lotes.set(clave, l);
    }
    return l;
  }
  pon(nivel, malla, M, sufijo = '') {
    for (const o of this.lote(nivel, malla, sufijo)) o.setMatrixAt(o.count++, M);
  }

  // Rehace todas las matrices: son unas cien, cuesta menos que llevar la cuenta.
  recolocar() {
    for (const l of this.lotes.values()) for (const o of l) o.count = 0;
    const e = this.estado, A = new T.Matrix4(), B = new T.Matrix4(), R = new T.Matrix4();
    this.coches.forEach((c, n) => {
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
      const luces = c.delante ? 'D' : c.detras ? 'T' : '';
      const abiertas = v.moviles?.length && (e.puertas.derecho > 0 || e.puertas.izquierdo > 0);
      this.pon(c.nivel, c.v.id + (v.moviles?.some(x => /puerta|estribo/.test(x.tipo)) && !abiertas ? '#' : ''), caja, luces);
      for (const i of v.instancias) {
        if (i.partes) {
          const f = (c.c.pantos?.[i.panto] === 'arriba') ? e.panto : 0;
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
            this.pon(c.nivel, i.pieza, B.multiplyMatrices(caja, R.makeTranslation(...t)));
          }
          continue;
        }
        A.multiplyMatrices(i.bogie || i.radio ? c.M : caja, i.M);
        if (i.radio) A.multiply(R.makeRotationX(-sentido * e.giro / i.radio));
        this.pon(c.nivel, i.pieza, A);
      }
    });
    for (const l of this.lotes.values()) for (const o of l) {
      o.visible = o.count > 0;
      if (o.count) o.instanceMatrix.needsUpdate = true;
    }
  }

  luces(l = {}) {
    const e = this.estado;
    Object.assign(e.luces, l);
    const V = e.noche ? NOCHE : DIA, M = this.mats;
    M.faro.emissiveIntensity = V.faro * e.luces.cabeza;
    M.piloto.emissiveIntensity = V.piloto * e.luces.cola;
    M.interior_luz.emissiveIntensity = V.interior_luz * e.luces.interior;
    M.tapizado.emissiveIntensity = V.tapizado * e.luces.interior;
    M.vidrio.opacity = V.vidrio + (1 - e.luces.interior) * .2;
  }
  avanzar(metros, segundos) {
    const e = this.estado;
    e.giro = (e.giro + metros) % 1e5;
    e.via += metros;
    if (segundos > 0) {
      const v = metros / segundos, a = Math.max(-1.5, Math.min(1.5, (v - (this.v ?? v)) / segundos));
      this.v = v;
      e.balanceo = .0034 * Math.min(1, Math.abs(v) / 28);
      e.cabeceo += (a * .0016 - e.cabeceo) * Math.min(1, segundos * 3);
      if (Math.abs(e.cabeceo) < 1e-6) e.cabeceo = 0;
    }
    this.recolocar();
  }
  liberar() {
    if (this.libre) return;
    this.libre = true;
    for (const l of this.lotes.values()) for (const o of l) { o.removeFromParent(); o.dispose(); }
    this.lotes.clear();
    this.centinela.geometry.dispose();
    this.centinela.material.dispose();
    this.grupo.removeFromParent();
    const {m, lamina} = this;
    if (!--lamina.usos) {
      for (const x of Object.values(lamina.materiales)) x.dispose();
      lamina.materiales = null;
      lamina.textura.dispose();
      lamina.textura.image?.close?.();
      m.laminas.delete(lamina.clave);
      m.esperas.delete(lamina.clave);
    }
    if (!--m.usos) {
      for (const l of m.geometrias.values()) for (const g of l) g.geometria.dispose();
      m.geometrias.clear();
    }
  }
}

function preparar({modelo, producto, fecha, coches, calidad = 2, look, nivel}) {
  const id = idDe(modelo, producto);
  if (!id) return null;
  const m = modeloDe(id);
  if (!m.ficha) return {m};
  const librea = libreaDe(m.ficha, producto, modelo, fecha);
  calidad = Math.max(0, Math.min(2, calidad));
  const niveles = nivel ? [nivel] : NIVELES.filter((n, i) => m.ficha.niveles.includes(n) && (i || calidad > 0));
  return {m, librea, calidad, ancho: LAMINA[look && look.detailed === false ? Math.min(1, calidad) : calidad], niveles, formacion: formacionDe(m.ficha, coches), look, nivel, producto, modelo};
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
    length: c.largo, family: familia, model: opciones.modelo, count: c.coches.length, quality: p.calidad, livery: p.librea, ficha: p.m.ficha,
    avanzar: (m, s) => c.avanzar(m, s),
    puertas: (lado, f) => { for (const l of lado === 'ambos' ? ['derecho', 'izquierdo'] : [lado]) c.estado.puertas[l] = Math.max(0, Math.min(1, f)); c.recolocar(); },
    pantografo: f => { c.estado.panto = Math.max(0, Math.min(1, f)); c.recolocar(); },
    limpiar: f => { c.estado.limpia = Math.max(0, Math.min(1, f)); c.recolocar(); },
    luces: l => c.luces(l),
    noche: si => { c.estado.noche = !!si; c.luces(); },
    actualizar: camara => c.actualizar(camara),
    liberar: () => c.liberar(),
    // Dónde quedan las puertas de cada costado, en metros desde el morro.
    posicionesPuertas: lado => c.coches.flatMap(k => k.v.puertas.filter(q => q.lados === 'ambos' || !lado || (k.girado ? {derecho: 'izquierdo', izquierdo: 'derecho'}[lado] : lado) === q.lados)
      .map(q => ({z: k.girado ? k.z1 - q.z : k.z0 + q.z, ancho: q.ancho, y: q.y0}))).sort((a, b) => a.z - b.z),
  });
  // El motor de estaciones retira los trenes con removeFromParent: si nadie lo
  // vuelve a colgar enseguida, se suelta la memoria.
  g.addEventListener('removed', () => setTimeout(() => { if (!g.parent) c.liberar(); }, 4000));
  return g;
}

export async function cargarTren(opciones) {
  await listo;
  let p = preparar(opciones);
  if (!p) return null;
  try {
    if (!p.m.ficha) {
      await cargarFicha(p.m);
      p = preparar(opciones);
    }
    if (!p.librea || !p.niveles.length) return null;
    await Promise.all([cargarLamina(p.m, p.librea, p.ancho), ...p.niveles.map(n => cargarNivel(p.m, n))]);
    return crearTren(opciones);
  } catch (e) {
    console.warn('Tren 3D no disponible:', e.message);
    return null;
  }
}

// Trae a memoria lo que haga falta sin crear objetos. lista = opciones de cargarTren.
export async function precargar(lista) {
  await listo;
  return Promise.all(lista.map(async o => {
    let p = preparar(o);
    if (!p) return false;
    try {
      await cargarFicha(p.m);
      p = preparar(o);
      await Promise.all([p.librea && cargarLamina(p.m, p.librea, p.ancho), ...p.niveles.map(n => cargarNivel(p.m, n))]);
      return true;
    } catch { return false; }
  }));
}
