// encargos.js — Los encargos de «Propósito»: misiones con plazo, elección y premio.
//
// Dan dirección mes a mes sin obligar a nada. Salen de dos sitios: de la historia real del
// ferrocarril español (HISTORICOS, con sus fechas) y del estado de la partida (PLANTILLAS:
// el pueblo sin tren, la línea a reventar, el instituto de las 8:15…).
//
// CÓMO SE USA
//
//   evaluar(estado, foto, pulso)   → { avisos, efectos, desbloqueos, cumplidos, vencidos }   1.º en cerrarMes
//   proponer(estado, foto, pulso)  → { avisos, nuevos }                                      2.º en cerrarMes
//   resolver(estado, idEncargo, idOpcion) → { ok, motivo?, encargo?, avisos }                desde p.elegir()
//        idOpcion puede ser 'renunciar' cuando el encargo ya está en curso: cuenta como incumplido.
//   abiertos(estado)               → [ encargo, … ]   lo que pinta la interfaz (como mucho 3), datos planos
//   historial(estado)              → [ { id, titulo, fecha:'2027-05', origen, resultado }, … ]  del más nuevo al más viejo
//        resultado: 'cumplido' | 'vencido' | 'rechazado' | 'resuelto' (sin objetivo) | 'caducado' (nadie contestó)
//   cuenta(estado)                 → { cumplidos, vencidos, rechazados, resueltos, caducados }
//   recuerdos(estado)              → [ { id, nombre } ]   adornos ganados; los mismos id salen en `desbloqueos` al ganarlos
//
// `estado` es el objeto guardado completo: esta pieza solo escribe en `estado.encargos`.
// `efectos` tiene la forma del contrato y es NEUTRO salvo lo que toque. Lo que promete una opción
// al elegirla se entrega en el siguiente evaluar(): resolver() no devuelve efectos y así nadie los
// cobra dos veces. Llamar dos veces con el mismo mes no paga ni cuenta nada dos veces.
//
//   encargo = { id, origen:'historico'|'red', titulo, texto, pide:{ quien, avatar }, lugar:[lon,lat], donde:'Teruel',
//     ruta:null|[[lon,lat],[lon,lat]], serio:bool,
//     fase:'oferta'|'curso', desde:'2026-04-01', hasta:'2026-07-01',        // hasta: fin de la oferta o plazo del encargo
//     opciones:[{ id, texto, detalle, coste, plazo:null|'2026-12-01', objetivo:null|texto, premio, siFalla }], elegida:null|id,
//     objetivo:{ texto, valor:número|null, meta, unidad, progreso:0-1, meses?, deMeses? }, premio:'…', siFalla:'…' }
//   `detalle` ya lo cuenta todo (nota, meta, plazo, premio y castigo); objetivo, premio y siFalla van sueltos por si la interfaz
//   prefiere maquetarlos. `coste` es una estimación en M€ de lo que habrá que gastarse. `serio`: sin bromas alrededor, por favor.
//   Los de `cumplidos` y `vencidos` llevan además `resultado`. Los avisos llevan `encargo`: el id del que hablan.
//   (los campos que empiezan por «_» son de uso interno)
//
// Un encargo nunca pide lo imposible: antes de ofrecerlo se comprueba en la foto que hay estaciones,
// que la red une los dos extremos, que el tiempo pedido se puede hacer y que el dinero llega.
// «Trenes diarios» es siempre por sentido, como en la foto.

import { azar, elegir, barajar, huella } from './azar.js';

const MAX_ABIERTOS = 3, MAX_TRIMESTRE = 2, MESES_OFERTA = 3;
const PRODUCTOS = { C: 'Cercanías', R: 'Regional', L: 'Larga distancia', M: 'Mercancías' };

/** Colectivos que piden cosas. La interfaz decide cómo dibuja cada uno. */
export const AVATARES = {
  alcaldia: 'Alcaldía', vecinos: 'Vecindario', viajeros: 'Viajeros', estudiantes: 'Estudiantes', sanidad: 'Sanidad',
  empresa: 'Empresa', puerto: 'Puerto', campo: 'Campo', fiestas: 'Fiestas', camino: 'Peregrinos', ciencia: 'Ciencia',
  taller: 'Taller', plantilla: 'Plantilla', despacho: 'Despacho', hacienda: 'Intervención', cultura: 'Cultura',
  deporte: 'Deporte', turismo: 'Turismo', memoria: 'Jubilados del tren',
};

/** Recuerdos que dejan algunos encargos. Son de adorno: ninguno bloquea nada. */
export const RECUERDOS = {
  'librea-conmemorativa': 'una librea conmemorativa',
  'placa-canfranc': 'la placa del centenario de Canfranc',
  'tren-historico': 'un tren histórico para los domingos',
  'sello-camino': 'el sello del Camino en tus estaciones',
};

export const NEUTRO = () => ({
  demanda: { 'Cercanías': 1, 'Regional': 1, 'Larga distancia': 1, 'Mercancías': 1 },
  demandaPueblo: {}, costeOperacion: 1, satisfaccion: 0, subvencionMes: 0, ingresoUnico: 0,
});

// ------------------------------------------------------------------ fechas, números y textos

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** '2026-03-01' o '2026-03' → número de mes corrido. */
const nMes = t => { const a = +String(t ?? '').slice(0, 4), m = +String(t ?? '').slice(5, 7); return a && m ? a * 12 + m - 1 : NaN; };
const isoMes = n => `${Math.floor(n / 12)}-${String(n % 12 + 1).padStart(2, '0')}`;
const isoDia = n => isoMes(n) + '-01';
const mesDe = n => n % 12 + 1;
const enMes = n => `${MESES[n % 12]} de ${Math.floor(n / 12)}`;
const antesDe = n => `antes del 1 de ${enMes(n)}`;
/** Próximo mes natural `m` (1-12) a partir del mes `n`, incluido. */
const proximo = (n, m) => n + ((m - 1 - n % 12) + 12) % 12;

const lim = (x, a, b) => Math.max(a, Math.min(b, x));
const num = (x, d) => (Number.isFinite(x) ? x : d);
const miles = x => String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const dec = (x, d = 1) => { const r = Math.round(x * 10 ** d) / 10 ** d; return String(r).replace('.', ','); };
const tiempo = m => { m = Math.round(m); if (m < 90) return `${m} minutos`; const h = Math.floor(m / 60), r = m % 60; return r ? `${h} h ${String(r).padStart(2, '0')} min` : `${h} horas`; };
const y = b => (/^h?[ií](?![aeou])/i.test(b) ? 'e ' : 'y ') + b;
const trenes = n => { const v = Math.round(n); return n > 0 && v < 1 ? 'menos de un tren diario' : v === 1 ? '1 tren diario' : `${miles(v)} trenes diarios`; };
const uTrenes = n => (n === 1 ? 'tren diario' : 'trenes diarios');
const lista = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' ' + y(a.at(-1)));
const redondo1 = x => Math.round(x * 10) / 10;
const arriba5 = x => Math.ceil(x / 5) * 5;
const may = t => t.charAt(0).toUpperCase() + t.slice(1);

const RAD = Math.PI / 180;
function km(lon1, lat1, lon2, lat2) {
  const a = Math.sin((lat2 - lat1) * RAD / 2), b = Math.sin((lon2 - lon1) * RAD / 2);
  return 12742.0176 * Math.asin(Math.min(1, Math.sqrt(a * a + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * b * b)));
}
/** Distancia de un punto a un segmento y posición sobre él, en plano local (km). */
function aSegmento(p, a, b) {
  const kx = 111.32 * Math.cos(p[1] * RAD), ky = 110.57;
  const ax = (a[0] - p[0]) * kx, ay = (a[1] - p[1]) * ky, dx = (b[0] - a[0]) * kx, dy = (b[1] - a[1]) * ky;
  const t = lim(-(ax * dx + ay * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(ax + t * dx, ay + t * dy);
}

// ------------------------------------------------------------------ sitios
// clave: [nombre, lon, lat, radio en km en el que una estación «es» de ese sitio]. Las de alta velocidad
// que quedan a las afueras (Camp de Tarragona, Guadalajara-Yebes…) obligan a radios generosos.

const L = {
  madrid: ['Madrid', -3.692, 40.43, 11], barcelona: ['Barcelona', 2.155, 41.392, 9], valencia: ['València', -0.377, 39.466, 7],
  sevilla: ['Sevilla', -5.985, 37.389, 8], malaga: ['Málaga', -4.42, 36.717, 7], zaragoza: ['Zaragoza', -0.889, 41.65, 8],
  bilbao: ['Bilbao', -2.93, 43.262, 7], vitoria: ['Vitoria', -2.673, 42.844, 7], donostia: ['Donostia', -1.981, 43.316, 6],
  pamplona: ['Pamplona', -1.652, 42.817, 7], logrono: ['Logroño', -2.445, 42.463, 7], burgos: ['Burgos', -3.68, 42.354, 9],
  leon: ['León', -5.573, 42.597, 7], oviedo: ['Oviedo', -5.85, 43.363, 6], gijon: ['Gijón', -5.675, 43.537, 6],
  santander: ['Santander', -3.81, 43.46, 6], coruna: ['A Coruña', -8.411, 43.353, 7], santiago: ['Santiago de Compostela', -8.545, 42.875, 7],
  lugo: ['Lugo', -7.552, 43.012, 6], ourense: ['Ourense', -7.866, 42.344, 7], pontevedra: ['Pontevedra', -8.637, 42.424, 6],
  vigo: ['Vigo', -8.713, 42.234, 7], zamora: ['Zamora', -5.74, 41.51, 7], salamanca: ['Salamanca', -5.652, 40.969, 7],
  valladolid: ['Valladolid', -4.727, 41.643, 7], palencia: ['Palencia', -4.533, 42.014, 6], segovia: ['Segovia', -4.11, 40.93, 9],
  avila: ['Ávila', -4.69, 40.657, 6], soria: ['Soria', -2.468, 41.76, 6], teruel: ['Teruel', -1.108, 40.342, 6],
  huesca: ['Huesca', -0.41, 42.137, 6], lleida: ['Lleida', 0.63, 41.62, 7], girona: ['Girona', 2.818, 41.98, 6],
  tarragona: ['Tarragona', 1.252, 41.14, 12], castello: ['Castelló', -0.052, 39.986, 7], alicante: ['Alicante', -0.495, 38.345, 7],
  murcia: ['Murcia', -1.13, 37.98, 7], almeria: ['Almería', -2.455, 36.84, 9], granada: ['Granada', -3.609, 37.184, 7],
  jaen: ['Jaén', -3.785, 37.782, 7], cordoba: ['Córdoba', -4.79, 37.888, 7], cadiz: ['Cádiz', -6.288, 36.528, 5],
  huelva: ['Huelva', -6.95, 37.265, 7], badajoz: ['Badajoz', -6.98, 38.888, 7], caceres: ['Cáceres', -6.385, 39.462, 7],
  toledo: ['Toledo', -4.01, 39.862, 6], ciudadreal: ['Ciudad Real', -3.915, 38.985, 7], cuenca: ['Cuenca', -2.14, 40.055, 7],
  albacete: ['Albacete', -1.85, 38.999, 7], guadalajara: ['Guadalajara', -3.15, 40.63, 10],
  // Otros sitios con historia ferroviaria
  algeciras: ['Algeciras', -5.45, 36.13, 7], alar: ['Alar del Rey', -4.311, 42.659, 5], aldaia: ['Aldaia', -0.461, 39.465, 4],
  aranda: ['Aranda de Duero', -3.69, 41.67, 7], aranjuez: ['Aranjuez', -3.617, 40.035, 5], astorga: ['Astorga', -6.06, 42.455, 5],
  atocha: ['Madrid-Atocha', -3.69, 40.405, 2], bejar: ['Béjar', -5.773, 40.388, 7], bunol: ['Buñol', -0.79, 39.418, 6],
  canfranc: ['Canfranc', -0.515, 42.751, 7], cartagena: ['Cartagena', -0.975, 37.605, 6], chamartin: ['Madrid-Chamartín', -3.683, 40.472, 2],
  denia: ['Dénia', 0.103, 38.839, 7], donbenito: ['Don Benito', -5.862, 38.958, 7], ferrol: ['Ferrol', -8.232, 43.488, 7],
  fuengirola: ['Fuengirola', -4.624, 36.54, 5], gandia: ['Gandia', -0.18, 38.967, 6], granollers: ['Granollers', 2.286, 41.603, 5],
  irun: ['Irun', -1.80, 43.34, 5], jerez: ['Jerez de la Frontera', -6.127, 36.68, 6], lena: ['Pola de Lena', -5.829, 43.158, 6],
  lorca: ['Lorca', -1.70, 37.676, 7], marbella: ['Marbella', -4.885, 36.511, 8], mataro: ['Mataró', 2.445, 41.535, 5],
  merida: ['Mérida', -6.345, 38.922, 7], miranda: ['Miranda de Ebro', -2.946, 42.686, 6], monforte: ['Monforte de Lemos', -7.51, 42.523, 6],
  montcada: ['Montcada i Reixac', 2.187, 41.485, 4], plasencia: ['Plasencia', -6.09, 40.02, 9], ponferrada: ['Ponferrada', -6.59, 42.55, 7],
  puertollano: ['Puertollano', -4.111, 38.689, 6], reinosa: ['Reinosa', -4.138, 43.001, 5], ronda: ['Ronda', -5.165, 36.745, 6],
  sagrera: ['Barcelona-La Sagrera', 2.191, 41.424, 1.6], sagunt: ['Sagunt', -0.272, 39.676, 5], sanfernando: ['San Fernando', -6.198, 36.463, 6],
  sarria: ['Sarria', -7.414, 42.778, 6], talavera: ['Talavera de la Reina', -4.827, 39.965, 6], tarancon: ['Tarancón', -3.004, 40.013, 6],
  tui: ['Tui', -8.644, 42.05, 7], xativa: ['Xàtiva', -0.523, 38.99, 6], zafra: ['Zafra', -6.409, 38.42, 6], elche: ['Elche', -0.71, 38.25, 9],
  utiel: ['Utiel', -1.206, 39.567, 5], sants: ['Barcelona-Sants', 2.14, 41.379, 1.5], matallana: ['León (centro)', -5.566, 42.603, 0.9],
};
const CAPITALES = Object.keys(L).slice(0, 48);
const sitio = x => (typeof x === 'string' ? L[x] : x);

// ------------------------------------------------------------------ la red, vista para los encargos

const GRUPO = {
  'Cercanías': 'Cercanías', 'Rodalies': 'Cercanías', 'Retardies': 'Cercanías', 'Regional': 'Regional', 'Avant': 'Regional', 'Media Distancia': 'Regional', 'Regional Exprés': 'Regional',
  'Proximidad': 'Regional', 'Mercancías': 'Mercancías',
};
const grupo = p => GRUPO[p] ?? 'Larga distancia';
const PRECIO = { 'Cercanías': 8, 'Regional': 7, 'Larga distancia': 22, 'Mercancías': 5 };   // M€ por composición, a ojo de buen cubero
const JORNADA = 960;                                                                        // minutos útiles de un tren al día

/** Índice del nomenclátor: décimas de grado → filas, y municipio (5 cifras) → su núcleo mayor. Se hace una vez por matriz. */
const INDICES = new WeakMap();
const codigo = f => (typeof f[5] === 'string' ? f[5] : typeof f[4] === 'string' ? f[4] : '');   // en la sexta columna; en listas viejas, en la quinta
function indice(filas) {
  let x = INDICES.get(filas);
  if (x && x.n === filas.length) return x;
  x = { n: filas.length, celdas: new Map(), municipios: new Map(), estaciones: new Map() };
  for (const f of filas) {
    if (!Array.isArray(f) || !Number.isFinite(f[1]) || !Number.isFinite(f[2]) || !(f[3] >= 0)) continue;
    const k = Math.floor(f[1] * 10) * 10000 + Math.floor(f[2] * 10), l = x.celdas.get(k); if (l) l.push(f); else x.celdas.set(k, [f]);
    const c = codigo(f).slice(0, 5), v = x.municipios.get(c); if (c && (!v || f[3] > v[3])) x.municipios.set(c, f);
  }
  INDICES.set(filas, x);
  return x;
}

/** Coordenadas de una estación → capital en la que está. Es geografía: no cambia de una partida a otra. */
const DE_QUIEN = new Map();

/** Lectura perezosa de la foto. Entre llamadas solo se conserva el índice del nomenclátor: la foto puede cambiar por dentro. */
class Red {
  constructor(foto, pulso) {
    this.f = foto ?? {}; this.p = pulso ?? null;
    this.semilla = this.f.semilla ?? 0;
    this.hoy = nMes(this.f.fecha) + 1;                       // el mes que empieza al cerrar el de la foto
    this.est = (Array.isArray(this.f.estaciones) ? this.f.estaciones : []).filter(e => e && Number.isFinite(e.lon) && Number.isFinite(e.lat));
    this.hayEst = Array.isArray(this.f.estaciones); this.haySrv = Array.isArray(this.f.servicios);
    this.id = new Map(this.est.map(e => [e.id, e]));
    this.srv = [];
    this.porEst = new Map();
    for (const s of this.haySrv ? this.f.servicios : []) {
      if (!s || !Array.isArray(s.paradas) || !(s.trenesDia > 0)) continue;
      const i = this.srv.push({ s, ids: s.paradas, min: Array.isArray(s.minutos) ? s.minutos : null, n: s.trenesDia, g: grupo(s.producto), prod: s.producto }) - 1;
      for (const id of new Set(s.paradas)) { const l = this.porEst.get(id); if (l) l.push(i); else this.porEst.set(id, [i]); }
    }
    this.visto = new Uint32Array(this.srv.length); this.turno = 0;
    this.memo = new Map();
    this.deuda = 0;                                          // M€ ya comprometidos en encargos en curso
  }
  una(clave, f) { if (!this.memo.has(clave)) this.memo.set(clave, f()); return this.memo.get(clave); }
  azar(...k) { return azar(this.semilla, 'encargos', ...k); }

  /** Rejilla de estaciones de décima de grado. */
  get rejilla() {
    return this.una('rejilla', () => {
      const m = new Map();
      for (const e of this.est) { const k = Math.floor(e.lon * 10) * 10000 + Math.floor(e.lat * 10); const l = m.get(k); if (l) l.push(e); else m.set(k, [e]); }
      return m;
    });
  }
  /** Identificadores de las estaciones a menos de r km. */
  cerca(s) {
    const [, lon, lat, r] = sitio(s);
    return this.una(`c${lon},${lat},${r}`, () => {
      const dx = r / (111.2 * Math.cos(lat * RAD)), dy = r / 111.2, ids = new Set();
      for (let x = Math.floor((lon - dx) * 10); x <= Math.floor((lon + dx) * 10); x++)
        for (let v = Math.floor((lat - dy) * 10); v <= Math.floor((lat + dy) * 10); v++)
          for (const e of this.rejilla.get(x * 10000 + v) ?? []) if (km(lon, lat, e.lon, e.lat) <= r) ids.add(e.id);
      return ids;
    });
  }
  vale(sv, prod) { return prod ? sv.g === prod || sv.prod === prod : sv.g !== 'Mercancías'; }
  /** Servicios que paran cerca de un sitio. */
  enSitio(s, prod) {
    const l = [], turno = ++this.turno;
    for (const id of this.cerca(s)) for (const i of this.porEst.get(id) ?? []) if (this.visto[i] !== turno) { this.visto[i] = turno; if (this.vale(this.srv[i], prod)) l.push(this.srv[i]); }
    return l;
  }
  minutosEntre(sv, A, B) {
    let mejor = Infinity;
    const ia = [], ib = [];
    sv.ids.forEach((id, i) => { if (A.has(id)) ia.push(i); if (B.has(id)) ib.push(i); });
    for (const i of ia) for (const j of ib) {
      if (i === j) continue;
      let m = sv.min ? Math.abs(sv.min[i] - sv.min[j]) : NaN;
      if (!Number.isFinite(m)) { const a = this.id.get(sv.ids[i]), b = this.id.get(sv.ids[j]); m = a && b ? km(a.lon, a.lat, b.lon, b.lat) * 0.75 : Infinity; }
      if (m < mejor) mejor = m;
    }
    return mejor;
  }
  /** Trenes directos entre dos sitios: { n: los que bajan de `max`, todos, mejor: minutos del más rápido, aTiempo: alguno llega antes de `antes`, lista }. */
  entre(a, b, { prod, max, antes } = {}) {
    const A = this.cerca(a), B = this.cerca(b), r = { n: 0, todos: 0, mejor: Infinity, aTiempo: false, lista: [] };
    for (const sv of this.enSitio(a, prod)) {
      if (!sv.ids.some(id => B.has(id))) continue;
      const m = this.minutosEntre(sv, A, B);
      if (m === Infinity) continue;
      r.todos += sv.n; r.lista.push(sv); if (m < r.mejor) r.mejor = m;
      if (!max || m < max) r.n += sv.n;
      if (antes && this.llegaAntes(sv, m, antes, A, B)) r.aTiempo = true;
    }
    return r;
  }
  /** ¿Llega un tren a clase? Con `salidas` en el servicio (minutos o 'HH:MM') se mira; si no, se supone el primero a las 6:45. */
  llegaAntes(sv, m, antes, A, B) {
    // Para en B a la hora publicada desde la cabecera de ese sentido. Restar
    // solo el tiempo entre los dos pueblos ignoraría las paradas anteriores.
    if (sv.s.horarios && A && B) {
      if (sv.s.dias === 'rest') return false;
      return sv.s.horarios.some(t => t.paradas.some((id,j) => B.has(id) && t.paradas.slice(0,j).some(a => A.has(a)) &&
        t.salidas.some(h => h + t.llegadas[j] <= antes && h + t.llegadas[j] > antes - 75)));
    }
    const h = sv.s.salidas;
    if (Array.isArray(h) && h.length) return h.some(x => { const v = typeof x === 'number' ? x : +String(x).slice(0, 2) * 60 + +String(x).slice(3, 5); return v + m <= antes && v + m > antes - 75; });
    return 405 + m <= antes;
  }
  paran(s, prod) { return this.enSitio(s, prod).reduce((n, sv) => n + sv.n, 0); }

  /** Grafo de tiempos entre paradas seguidas, con las obras ya abiertas. */
  get grafo() {
    return this.una('grafo', () => {
      const g = new Map(), une = (a, b, m) => {
        if (!(m > 0) || a === b) return;
        for (const [x, z] of [[a, b], [b, a]]) { let l = g.get(x); if (!l) g.set(x, l = new Map()); if (!(l.get(z) <= m)) l.set(z, m); }
      };
      for (const sv of this.srv) for (let i = 1; i < sv.ids.length; i++) {
        let m = sv.min ? Math.abs(sv.min[i] - sv.min[i - 1]) : NaN;
        if (!Number.isFinite(m)) { const a = this.id.get(sv.ids[i - 1]), b = this.id.get(sv.ids[i]); m = a && b ? km(a.lon, a.lat, b.lon, b.lat) * 0.75 : NaN; }
        une(sv.ids[i - 1], sv.ids[i], m);
      }
      for (const o of this.obras) if (o.estado === 'abierta' && o.paradas.length > 1) for (let i = 1; i < o.paradas.length; i++) {
        const a = this.id.get(o.paradas[i - 1]), b = this.id.get(o.paradas[i]);
        if (a && b) une(a.id, b.id, km(a.lon, a.lat, b.lon, b.lat) * 1.1 / (o.tipo === 'nueva' ? 190 : 95) * 60);
      }
      return g;
    });
  }
  /** Minutos sobre la red desde un sitio a todas las estaciones (Dijkstra con montículo). */
  desde(s) {
    const [n, lon, lat] = sitio(s);
    return this.una(`d${n}${lon},${lat}`, () => {
      const d = new Map(), q = [], g = this.grafo;
      const mete = (id, v) => { if (v >= (d.get(id) ?? Infinity)) return; d.set(id, v); q.push([v, id]); let i = q.length - 1; while (i && q[(i - 1) >> 1][0] > q[i][0]) { const k = (i - 1) >> 1; [q[i], q[k]] = [q[k], q[i]]; i = k; } };
      const saca = () => { const r = q[0], u = q.pop(); if (q.length) { q[0] = u; let i = 0; for (;;) { let k = 2 * i + 1; if (k >= q.length) break; if (k + 1 < q.length && q[k + 1][0] < q[k][0]) k++; if (q[k][0] >= q[i][0]) break; [q[i], q[k]] = [q[k], q[i]]; i = k; } } return r; };
      for (const id of this.cerca(s)) mete(id, 0);
      while (q.length) { const [v, id] = saca(); if (v > d.get(id)) continue; for (const [z, m] of g.get(id) ?? []) mete(z, v + m); }
      return d;
    });
  }
  enlace(a, b) { const d = this.desde(a); let m = Infinity; for (const id of this.cerca(b)) m = Math.min(m, d.get(id) ?? Infinity); return m; }

  get obras() { return this.una('obras', () => (Array.isArray(this.f.obras) ? this.f.obras : []).filter(Boolean).map(o => ({ ...o, paradas: Array.isArray(o.paradas) ? o.paradas : [] }))); }
  get filas() { return Array.isArray(this.f.pueblos) ? this.f.pueblos : []; }
  /** Núcleos dentro de un rectángulo. */
  *dentro(x0, y0, x1, y1) {
    if (!this.filas.length) return;
    const c = indice(this.filas).celdas;
    for (let i = Math.floor(x0 * 10); i <= Math.floor(x1 * 10); i++) for (let j = Math.floor(y0 * 10); j <= Math.floor(y1 * 10); j++)
      for (const f of c.get(i * 10000 + j) ?? []) if (f[1] >= x0 && f[1] <= x1 && f[2] >= y0 && f[2] <= y1) yield f;
  }
  codigo(fila) { return codigo(fila); }
  altura(fila) { return typeof fila[4] === 'number' ? fila[4] : null; }
  /** Núcleo al que «pertenece» un punto: el que más pesa entre lo grande y lo cercano, a menos de r km. */
  nucleo(lon, lat, r = 5) {
    let mejor = null, m = 0;
    const dy = r / 110, dx = dy / Math.cos(lat * RAD);
    for (const f of this.dentro(lon - dx, lat - dy, lon + dx, lat + dy)) { const d = km(lon, lat, f[1], f[2]), v = f[3] / (0.7 + d) ** 2.5; if (d <= r && v > m) { m = v; mejor = f; } }
    return mejor;
  }
  /** Núcleo de una estación: el que diga la foto o, si no dice o no casa, el que le toca por cercanía. */
  puebloDe(e) {
    if (!this.filas.length) return null;
    const x = indice(this.filas), k = `${e.pueblo ?? ''}|${e.lon}|${e.lat}`;
    if (!x.estaciones.has(k)) { const r = e.pueblo && x.municipios.get(String(e.pueblo).slice(0, 5)); x.estaciones.set(k, r && km(e.lon, e.lat, r[1], r[2]) < 12 ? r : this.nucleo(e.lon, e.lat, 4)); }
    return x.estaciones.get(k);
  }
  ficha(fila) { const c = this.codigo(fila), m = this.p?.pueblos; return m?.get ? m.get(c) ?? m.get(c.slice(0, 5)) ?? null : null; }
  /** Nombre corto de una estación: la capital si está en una; si no, el suyo. */
  nombre(e) { const c = this.capital(e); return c ? L[c][0] : limpio(e.nombre); }
  capital(e) {
    const k = e.lon * 1e4 + e.lat; let c = DE_QUIEN.get(k);
    if (c === undefined) { if (DE_QUIEN.size > 6000) DE_QUIEN.clear(); DE_QUIEN.set(k, c = CAPITALES.find(c => Math.abs(e.lat - L[c][2]) < 0.11 && km(e.lon, e.lat, L[c][1], L[c][2]) <= L[c][3]) ?? null); }
    return c;
  }
  /** Provincia (dos cifras) de una capital, según el nomenclátor. */
  provincia(c) { return this.una('pv' + c, () => { const f = this.nucleo(L[c][1], L[c][2], 6); return f ? codigo(f).slice(0, 2) : ''; }); }
  /** Sitio (nombre, lon, lat, radio) de una estación. */
  punto(e) { const c = this.capital(e); return c ? L[c] : [this.nombre(e), e.lon, e.lat, 2.5]; }

  get saldo() { return num(this.f.ingresosMes, 0) - num(this.f.gastosMes, 0); }
  /** Dinero con el que se puede contar de aquí a unos meses, siendo prudentes. */
  dinero(meses) {
    const libre = this.saldo - num(this.f.inversionMes, 0);
    return Math.max(0, num(this.f.caja, 300) * 0.7 + (libre > 0 ? libre * 0.5 : libre) * meses - this.deuda);
  }
  /** Los premios se miden con el tamaño de la compañía. */
  get escala() { const i = this.f.ingresosMes; return Number.isFinite(i) ? lim(Math.sqrt(Math.max(i, 0) / 300), 0.35, 1.6) : 1; }
  media(l, campo) { let a = 0, b = 0; for (const sv of l) { const v = sv.s[campo]; if (Number.isFinite(v)) { a += v * sv.n; b += sv.n; } } return b ? a / b : NaN; }
}
/** Nombre de estación para hablar de ella: sin paréntesis y sin el apellido de homenaje, que en el andén no usa nadie. */
const HOMENAJES = /[- ](Clara Campoamor|Almudena Grandes|Indalecio Prieto|Daniel Castelao|Rosa Manzano|Julio Anguita|Miguel Hernández|Fernando Zóbel|Joaquín Sorolla|María Zambrano|Paco de Lucía|Emilia Pardo Bazán)$/i;
const limpio = n => String(n ?? 'la estación').replace(/\s*\((.*?)\)\s*/g, ' ').replace(/^Estaci[oó]n( de)? /i, '').replace('Intermod. ', '').trim().replace(HOMENAJES, '');

// ------------------------------------------------------------------ objetivos
// Cada objetivo se escribe en abstracto (lo que se querría), se concreta al ofrecerlo (lo que es posible con
// esta red y este dinero) y se mide cada mes. Concretado es JSON puro: va dentro de la partida guardada.
//   concretar → objetivo con `n` definitivo y `coste` en M€, o null si no procede (imposible, o ya está hecho)
//   medir     → { ok, valor, meta, unidad, progreso } o null si la foto no trae con qué medirlo

const composiciones = (extra, min) => Math.max(1, Math.ceil(extra * 2 * (min + 20) / JORNADA));
/** Reparte ambición y dinero: cuántos trenes más se pueden pedir. */
function alcance(red, quiere, min, prod, meses, base = 0) {
  const precio = PRECIO[prod] ?? 10, caben = Math.min(4, Math.floor((red.dinero(meses) * 0.6 - base) / precio));
  if (caben < 1) return null;
  const extra = Math.min(Math.ceil(quiere), Math.floor(caben * JORNADA / (2 * (min + 20))));
  return extra < 1 ? null : { extra, coste: composiciones(extra, min) * precio + base };
}

const TIPOS = {
  /** a, b, n (deseado), mas (como poco, sobre lo que hay), tope, max (minutos), prod, antes (minuto del día) */
  servicio: {
    concretar(g, red, meses) {
      if (!red.hayEst || !red.haySrv) return null;
      const a = sitio(g.a), b = sitio(g.b);
      if (!red.cerca(a).size || !red.cerca(b).size) return null;
      const directo = red.entre(a, b, { prod: g.prod }).mejor, mejor = directo < (g.max ?? Infinity) / 1.03 ? directo : Math.min(directo, red.enlace(a, b));
      if (!Number.isFinite(mejor)) return null;
      let max = g.max;
      if (max && mejor * 1.03 >= max) { max = arriba5(mejor * 1.06 + 2); if (max > g.max * 1.5) max = undefined; }
      if (g.antes && 405 + mejor > g.antes) return null;
      const hay = red.entre(a, b, { prod: g.prod, max }).n;
      if (g.tope && hay >= g.tope) return null;
      const quiere = Math.max(g.n ?? 0, hay + (g.mas ?? 2)) - hay;
      const largo = km(a[1], a[2], b[1], b[2]);
      const p = alcance(red, quiere, mejor, g.prod ? (PRECIO[g.prod] ? g.prod : grupo(g.prod)) : largo > 200 ? 'Larga distancia' : 'Regional', meses);
      return p && { ...g, a, b, max, n: Math.ceil(hay) + p.extra, hay, coste: p.coste };
    },
    medir(g, red) {
      if (!red.hayEst || !red.haySrv) return null;
      const r = red.entre(g.a, g.b, g);
      const medio = r.n < g.n && r.todos > r.n && g.max ? 0.4 * Math.min(1, g.max / r.mejor) * Math.min(1, (r.todos - r.n) / g.n) : 0;
      const tarde = g.antes && !r.aTiempo;
      return { ok: r.n >= g.n && !tarde, valor: redondo1(r.n), meta: g.n, unidad: uTrenes(g.n), progreso: Math.min(1, r.n / g.n + medio * (1 - r.n / g.n)) * (tarde ? 0.7 : 1) };
    },
    texto: g => `${trenes(g.n)}${g.prod ? ` de ${g.prod}` : ''} entre ${g.a[0]} ${y(g.b[0])}${g.max ? ` en menos de ${tiempo(g.max)}` : ''}${g.antes ? `, y que el primero llegue antes de las ${Math.floor(g.antes / 60)}:${String(g.antes % 60).padStart(2, '0')}` : ''}`,
  },
  /** en, n, mas, pct, tope, prod, nueva (permite que aún no haya estación) */
  parada: {
    concretar(g, red, meses) {
      if (!red.hayEst || !red.haySrv) return null;
      const en = sitio(g.en), hayEst = red.cerca(en).size > 0;
      if (!hayEst && !g.nueva) return null;
      const hay = red.paran(en, g.prod);
      if (g.tope && hay >= g.tope) return null;
      if (!hay && hayEst && !g.nueva && !g.desdeCero) return null;
      const quiere = Math.max(g.n ?? 0, hay + (g.mas ?? 2), Math.ceil(hay * (1 + (g.pct ?? 0)))) - hay;
      const p = alcance(red, quiere, 55, g.prod === 'Mercancías' ? 'Mercancías' : 'Regional', meses, hayEst ? 0 : 15);
      return p && { ...g, en, n: Math.ceil(hay) + p.extra, hay, coste: p.coste };
    },
    medir(g, red) {
      if (!red.hayEst || !red.haySrv) return null;
      const v = red.paran(g.en, g.prod);
      return { ok: v >= g.n, valor: redondo1(v), meta: g.n, unidad: uTrenes(g.n), progreso: Math.min(1, v / g.n) };
    },
    texto: g => `${trenes(g.n)}${g.prod ? ` de ${g.prod}` : ''} con parada en ${g.en[0]}`,
  },
  /** v (deseada), a-b | en | prod | nada (toda la red); mantener: basta con no bajar de lo que hay */
  puntualidad: {
    quienes(g, red) { return g.a ? red.entre(g.a, g.b, { prod: g.prod }).lista : g.en ? red.enSitio(g.en, g.prod) : g.prod ? red.srv.filter(sv => red.vale(sv, g.prod)) : null; },
    valor(g, red) { const l = this.quienes(g, red); return l ? red.media(l, 'puntualidad') : num(red.f.puntualidad, NaN); },
    concretar(g, red) {
      const c = { ...g, a: g.a && sitio(g.a), b: g.b && sitio(g.b), en: g.en && sitio(g.en) };
      const p = this.valor(c, red);
      if (!Number.isFinite(p) || !g.mantener && p > 94) return null;              // a quien ya va como un reloj no se le pide la perfección
      const n = g.mantener ? Math.floor(lim(p - 1, 60, g.v ?? 95)) : Math.round(lim(Math.max(g.v ?? 0, p + 2), p + 1, Math.min(p + 5, 95)));
      return { ...c, n, coste: Math.round(4 * red.escala) };
    },
    medir(g, red) { const v = this.valor(g, red); return Number.isFinite(v) ? { ok: v >= g.n - 0.05, valor: Math.round(v * 10) / 10, meta: g.n, unidad: '% puntual', progreso: lim(1 - (g.n - v) / 15, 0, 1) } : null; },
    texto: g => `${g.mantener ? 'que la puntualidad no baje' : 'una puntualidad'} del ${g.n} % ${g.a ? `en los trenes entre ${g.a[0]} ${y(g.b[0])}` : g.en ? `en los trenes que paran en ${g.en[0]}` : g.prod ? `en ${g.prod}` : 'en toda la red'}`,
  },
  /** a-b: bajar la ocupación media a `max` (0-1) sin quitar trenes */
  ocupacion: {
    concretar(g, red, meses) {
      const a = sitio(g.a), b = sitio(g.b), r = red.entre(a, b, { prod: g.prod }), o = red.media(r.lista, 'ocupacion');
      if (!Number.isFinite(o) || o <= g.max + 0.03) return null;
      const p = alcance(red, Math.ceil(r.todos * (o / g.max - 1)), r.mejor, r.lista[0].g, meses);
      return p && p.extra >= Math.ceil(r.todos * (o / g.max - 1)) ? { ...g, a, b, n: r.todos, coste: p.coste } : null;
    },
    medir(g, red) {
      const r = red.entre(g.a, g.b, { prod: g.prod }), o = red.media(r.lista, 'ocupacion');
      return Number.isFinite(o) ? { ok: o <= g.max + 0.004 && r.todos >= g.n, valor: Math.round(o * 100), meta: Math.round(g.max * 100), unidad: '% de ocupación', progreso: lim(1 - (o - g.max) / 0.3, 0, 1) } : null;
    },
    texto: g => `que los trenes entre ${g.a[0]} ${y(g.b[0])} vayan por debajo del ${Math.round(g.max * 100)} % de ocupación, sin quitar ninguno`,
  },
  /** a-b: subir la ocupación a `min` */
  llenar: {
    concretar(g, red) {
      const a = sitio(g.a), b = sitio(g.b), r = red.entre(a, b, { prod: g.prod }), o = red.media(r.lista, 'ocupacion');
      return Number.isFinite(o) && o < 0.5 ? { ...g, a, b, min: Math.round(Math.min(o * 1.25 + 0.03, o + 0.12) * 100) / 100, coste: 2 } : null;
    },
    medir(g, red) {
      const o = red.media(red.entre(g.a, g.b, { prod: g.prod }).lista, 'ocupacion');
      return Number.isFinite(o) ? { ok: o >= g.min - 0.004, valor: Math.round(o * 100), meta: Math.round(g.min * 100), unidad: '% de ocupación', progreso: lim(o / g.min, 0, 1) } : { ok: false, valor: 0, meta: Math.round(g.min * 100), unidad: '% de ocupación', progreso: 0 };
    },
    texto: g => `una ocupación del ${Math.round(g.min * 100)} % entre ${g.a[0]} ${y(g.b[0])}`,
  },
  /** en: subir la satisfacción de sus estaciones `sube` puntos */
  satisfaccion: {
    valor(g, red) { let a = 0, b = 0; for (const id of red.cerca(g.en)) { const e = red.id.get(id), w = Math.max(1, num(e.viajerosDia, 1)); if (Number.isFinite(e.satisfaccion)) { a += e.satisfaccion * w; b += w; } } return b ? a / b : NaN; },
    concretar(g, red) { const c = { ...g, en: sitio(g.en) }, v = this.valor(c, red); return Number.isFinite(v) && v < 82 ? { ...c, n: Math.round(Math.min(v + (g.sube ?? 8), 88)), coste: Math.round(8 * red.escala) } : null; },
    medir(g, red) { const v = this.valor(g, red); return Number.isFinite(v) ? { ok: v >= g.n - 0.05, valor: Math.round(v), meta: g.n, unidad: 'de satisfacción', progreso: lim(1 - (g.n - v) / 20, 0, 1) } : null; },
    texto: g => `una satisfacción de ${g.n} sobre 100 en la estación de ${g.en[0]}`,
  },
  /** id | lugares + claves: que una obra llegue a 'proyecto', 'obra' o 'abierta' */
  obra: {
    casa(g, o, red) {
      if (g.id) return o.id === g.id;
      if (g.tipo && o.tipo !== g.tipo) return false;
      const toca = g.lugares.filter(l => { const c = red.cerca(l); return o.paradas.some(id => c.has(id)); }).length;
      if (toca >= Math.min(g.basta ?? 2, g.lugares.length)) return true;
      const t = sinTildes(o.nombre);
      return g.lugares.filter(l => t.includes(sinTildes(l[0]).split(' (')[0])).length + toca >= Math.min(g.basta ?? 2, g.lugares.length);
    },
    avance(g, red) {
      let v = 0;
      for (const o of red.obras) if (this.casa(g, o, red)) v = Math.max(v, o.estado === 'abierta' ? 1 : o.estado === 'obra' ? 0.3 + 0.69 * lim(num(o.avance, 0), 0, 1) : 0.15);
      return v;
    },
    concretar(g, red, meses) {
      const c = { ...g, lugares: g.lugares?.map(sitio) }, v = this.avance(c, red), n = ETAPA[c.hasta ?? 'obra'];
      if (v >= n || !Array.isArray(red.f.obras)) return null;
      if (!g.id && !c.lugares.some(l => red.cerca(l).size)) return null;
      const coste = v ? 0 : Math.round((g.coste ?? 60) * red.escala);
      return coste <= red.dinero(meses) * 0.6 ? { ...c, n, coste } : null;
    },
    medir(g, red) { const v = this.avance(g, red); return { ok: v >= g.n, valor: Math.round(v * 100), meta: Math.round(g.n * 100), unidad: '% de la obra', progreso: Math.min(1, v / g.n) }; },
    texto: g => (g.que ? g.que : `la obra ${g.lugares.map(l => l[0]).join('–')} ${{ proyecto: 'en proyecto', obra: 'con las máquinas dentro', abierta: 'abierta' }[g.hasta ?? 'obra']}`),
  },
  /** en: ampliar la estación un nivel (o tener en marcha una obra de estación allí) */
  nivel: {
    valor(g, red) { let v = NaN; for (const id of red.cerca(g.en)) { const n = red.id.get(id).nivel; if (Number.isFinite(n)) v = Number.isFinite(v) ? Math.max(v, n) : n; } return v; },
    concretar(g, red, meses) { const c = { ...g, en: sitio(g.en) }, v = this.valor(c, red), coste = Math.round((g.coste ?? 25) * red.escala); return Number.isFinite(v) && v < 6 && coste <= red.dinero(meses) * 0.6 ? { ...c, n: v + 1, coste } : null; },
    medir(g, red) { const v = this.valor(g, red); return Number.isFinite(v) ? { ok: v >= g.n, valor: v, meta: g.n, unidad: 'de nivel', progreso: Math.min(1, v / g.n) } : null; },
    texto: g => `la estación de ${g.en[0]} en el nivel ${g.n}`,
  },
  /** modelo (o toda la flota): subir el estado medio; retirarla también vale */
  material: {
    quienes: (g, red) => (Array.isArray(red.f.material) ? red.f.material : []).filter(m => m && m.unidades > 0 && (!g.modelo || m.modelo === g.modelo)),
    valor(g, red) { let a = 0, b = 0; for (const m of this.quienes(g, red)) if (Number.isFinite(m.estado)) { a += m.estado * m.unidades; b += m.unidades; } return b ? a / b : NaN; },
    concretar(g, red, meses) {
      const v = this.valor(g, red); if (!Number.isFinite(v) || v > 90) return null;
      const n = Math.round(Math.min(v + (g.sube ?? 10), 95)), u = this.quienes(g, red).reduce((s, m) => s + m.unidades, 0);
      const coste = Math.max(2, Math.round(Math.min(u * (n - v) * 0.02, 60)));
      return coste <= red.dinero(meses) * 0.6 ? { ...g, n, coste } : null;
    },
    medir(g, red) {
      if (!Array.isArray(red.f.material)) return null;
      const v = this.valor(g, red);
      return Number.isFinite(v) ? { ok: v >= g.n - 0.05, valor: Math.round(v), meta: g.n, unidad: '% de estado', progreso: lim(1 - (g.n - v) / 30, 0, 1) } : { ok: !!g.modelo, valor: g.modelo ? g.n : 0, meta: g.n, unidad: '% de estado', progreso: g.modelo ? 1 : 0 };
    },
    texto: g => `${g.modelo ? `los trenes de la ${serie(g.modelo)}` : 'la flota'} con un estado medio del ${g.n} %${g.modelo ? ', o retirados con honores' : ''}`,
  },
  /** prod: subir los trenes diarios de toda la red un `pct` */
  red: {
    valor: (g, red) => red.srv.reduce((n, sv) => n + (red.vale(sv, g.prod) ? sv.n : 0), 0),
    concretar(g, red, meses) {
      const hay = this.valor(g, red); if (!hay) return null;
      const p = alcance(red, Math.max(g.mas ?? 2, Math.ceil(hay * g.pct)), g.prod === 'Larga distancia' ? 150 : 50, g.prod, meses);
      return p && { ...g, n: Math.ceil(hay) + p.extra, hay: Math.round(hay), coste: p.coste };
    },
    medir(g, red) { if (!red.haySrv) return null; const v = this.valor(g, red); return { ok: v >= g.n, valor: redondo1(v), meta: g.n, unidad: uTrenes(g.n), progreso: g.hay < g.n ? lim((v - g.hay) / (g.n - g.hay), 0, 1) : 1 }; },
    texto: g => `${g.n} trenes diarios de ${g.prod} en toda la red (al pedírtelo, ${g.hay})`,
  },
  /** cerrar meses sin pérdidas */
  cuentas: {
    concretar: (g, red) => (Number.isFinite(red.f.ingresosMes) && Number.isFinite(red.f.gastosMes) ? { ...g, coste: 0 } : null),
    medir(g, red) { if (!Number.isFinite(red.f.ingresosMes) || !Number.isFinite(red.f.gastosMes)) return null; const v = red.saldo; return { ok: v >= 0, valor: Math.round(v * 10) / 10, meta: 0, unidad: 'M€ al mes', progreso: v >= 0 ? 1 : lim(1 + v / (red.f.ingresosMes * 0.2 || 1), 0, 1) }; },
    texto: () => 'ingresos por encima de los gastos',
  },
  /** población con tren útil, del pulso del país */
  pais: {
    concretar(g, red) { const v = red.p?.pais?.conTren; return v > 0 && v < 0.93 && red.dinero(12) > 40 ? { ...g, n: Math.floor((v + 0.006) * 1000 + 1e-6) / 1000, hay: v, coste: 30 } : null; },
    medir(g, red) { const v = red.p?.pais?.conTren; return Number.isFinite(v) ? { ok: v >= g.n, valor: Math.round(v * 1000) / 10, meta: Math.round(g.n * 1000) / 10, unidad: '% de la población', progreso: lim((v - g.hay) / (g.n - g.hay), 0, 1) } : null; },
    texto: g => `que el ${dec(g.n * 100)} % de la población tenga un tren útil cerca (hoy, el ${dec(g.hay * 100)} %)`,
  },
};
const ETAPA = { proyecto: 0.1, obra: 0.3, abierta: 1 };
const sinTildes = t => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const serie = m => (/^s?\d+[a-z]?$/i.test(m) ? `serie ${String(m).replace(/^s/i, '')}` : `serie ${m}`);

/** Objetivo abstracto → concreto, con plazo coherente. */
function concretar(g, red, meses) {
  if (!g) return null;
  const c = TIPOS[g.t].concretar(g, red, meses);
  if (!c || !(c.coste <= red.dinero(meses))) return null;
  for (const k in c) if (c[k] === undefined) delete c[k];
  return c;
}
/** Mide un objetivo. Con ventana de meses (f1..f2) solo cuenta dentro de ella; con `meses`, seguidos. */
function medir(g, red) { return TIPOS[g.t]?.medir(g, red) ?? null; }
function textoObjetivo(g) {
  let t = TIPOS[g.t].texto(g);
  if (g.f1) t += g.f1 === g.f2 ? ` en ${enMes(nMes(g.f1))}` : ` ${g.meses > 1 ? `durante ${g.meses} meses` : ''} entre ${MESES[nMes(g.f1) % 12]} ${y(enMes(nMes(g.f2)))}`;
  else if (g.meses > 1) t += ` durante ${g.meses} meses seguidos`;
  return t.replace(/ {2,}/g, ' ');
}

// ------------------------------------------------------------------ premios y castigos
// Notación corta de los datos: c dinero (M€, a escala), s satisfacción, d demanda por producto {C,R,L,M},
// p [sitio, factor] demanda de un pueblo, k factor de coste, u subvención mensual, m meses que dura, x recuerdo.

const redondo = v => { const a = Math.abs(v), r = a >= 20 ? Math.round(a / 5) * 5 : Math.max(1, Math.round(a)); return Math.sign(v) * r; };
function fijarEfecto(ef, red) {
  if (!ef) return null;
  const o = {};
  if (ef.c) o.c = redondo(ef.c * red.escala);
  if (ef.u) o.u = Math.round(ef.u * red.escala * 10) / 10 || Math.sign(ef.u) * 0.1;
  if (ef.s) o.s = ef.s;
  if (ef.d) o.d = Object.fromEntries(Object.entries(ef.d).map(([k, v]) => [PRODUCTOS[k] ?? k, v]));
  if (ef.k) o.k = ef.k;
  if (ef.x) o.x = ef.x;
  if (ef.p) {                                                // [sitio, factor, fila del nomenclátor si ya se sabe]
    const [x, factor, sabida] = ef.p, s = sitio(x), fila = sabida ?? red.nucleo(s[1], s[2], Math.min(6, Math.max(3, s[3])));
    if (fila && codigo(fila)) o.p = [codigo(fila), factor, s[0]];
  }
  if (o.s || o.d || o.k || o.p || o.u) o.m = ef.m ?? 6;
  return Object.keys(o).length ? o : null;
}
const signo = v => (v > 0 ? '+' : '−') + dec(Math.abs(v));
const pct = f => (f >= 1 ? '+' : '−') + dec(Math.abs(f - 1) * 100) + ' %';
function describir(ef) {
  if (!ef) return '';
  const a = [];
  if (ef.s) a.push(`${signo(ef.s)} ${Math.abs(ef.s) === 1 ? 'punto' : 'puntos'} de satisfacción`);
  for (const k in ef.d ?? {}) a.push(`${pct(ef.d[k])} de demanda en ${k}`);
  if (ef.p) a.push(`${pct(ef.p[1])} de viajeros en ${ef.p[2]}`);
  if (ef.k) a.push(`${pct(ef.k)} de coste de operación`);
  if (ef.u) a.push(`${signo(ef.u)} M€ al mes`);
  const b = a.length ? [`${lista(a)}, durante ${ef.m} meses`] : [];
  if (ef.c) b.unshift(`${signo(ef.c)} M€`);
  if (ef.x) b.push(RECUERDOS[ef.x] ?? ef.x);
  return b.join('; ');
}

// ------------------------------------------------------------------ atajos para escribir encargos

const S = (a, b, n, o) => ({ t: 'servicio', a, b, n, ...o });            // trenes directos entre dos sitios
const P = (en, n, o) => ({ t: 'parada', en, n, ...o });                  // trenes que paran en un sitio
const PU = (v, o) => ({ t: 'puntualidad', v, meses: 3, ...o });          // puntualidad sostenida
const OB = (lugares, o) => ({ t: 'obra', lugares, ...o });               // una obra que avanza
const SA = (en, sube, o) => ({ t: 'satisfaccion', en, sube, ...o });
const RE = (prod, pct, o) => ({ t: 'red', prod, pct, ...o });
/** Opción con objetivo: id, rótulo, letra pequeña, objetivo, meses de plazo, premio, castigo y lo que pasa ya. */
const op = (id, texto, nota, g, meses, premio, falla, ya) => ({ id, texto, nota, g, meses, premio, falla, ya });
/** Opción que se resuelve al momento. */
const sin = (id, texto, nota, ya) => ({ id, texto, nota, ya, cierra: 'resuelto' });
const no = (texto, nota, ya) => ({ id: 'no', texto, nota, ya, cierra: 'rechazado' });

// ------------------------------------------------------------------ encargos históricos
// desde y hasta: meses en que puede aparecer (el mes que empieza al cerrar). Fechas y cifras contrastadas en
// prensa y notas oficiales hasta diciembre de 2026; de ahí en adelante, los plazos que se han anunciado, dichos
// como lo que son. Quien pide es siempre un colectivo o un cargo inventado. `serio`: sin una sola broma.
// `pronto`: sale en cuanto hay hueco. `urge`: no se deja pasar su último mes. `w`: peso en el sorteo.
// Los accidentes con víctimas no son encargos y no están aquí a propósito.

const H = (id, desde, hasta, lugar, titulo, avatar, quien, texto, opciones, extra) => ({ id, desde, hasta, lugar, titulo, avatar, quien, texto, opciones, ...extra });

export const HISTORICOS = [
  H('ave-30', '2022-02', '2022-04', 'sevilla', 'Treinta años y ni una arruga', 'memoria', 'Peña de jubilados del taller de La Sagra',
    'El 21 de abril de 1992 salió el primer AVE con viajeros de pago entre Madrid y Sevilla. Cumple treinta años y nosotros algunos más. No queremos discurso ni canapés: queremos que ese mes el tren llegue a su hora, que es como se celebran las cosas en el ferrocarril.', [
      op('hora', 'Regalarle puntualidad', 'Sin titulares, pero con el reloj en la mano.', PU(94, { a: 'madrid', b: 'sevilla', meses: 2 }), 7, { c: 20, s: 2, x: 'librea-conmemorativa' }, { s: -1, m: 3 }),
      op('mas', 'Regalarle trenes', 'Más circulaciones sobre la línea que lo empezó todo.', S('madrid', 'sevilla', 0, { mas: 2, max: 170 }), 8, { c: 25, d: { L: 1.02 } }, { s: -1, m: 3 }),
      no('Una placa y a otra cosa', 'La placa la descubre el jefe de estación, que pasaba por allí.', { c: -1 }),
    ], { urge: true, ok: 'La peña lo apunta en el libro de incidencias: «Sin novedad». Es el mayor elogio que conocen.' }),

  H('tunel-madrid', '2022-06', '2022-11', 'chamartin', 'El tercer túnel de la risa', 'viajeros', 'Asociación de viajeros de Levante',
    c => `Siete kilómetros bajo Madrid, excavados en 2011 y vacíos desde entonces. ${c.ya('2022-07-01') ? 'Desde el 1 de julio' : 'El 1 de julio'} Chamartín y Atocha quedan unidas en ancho estándar y los trenes de Levante cambian de estación. Llevamos once años esperando: si nos mudáis de casa, que sea para tener más trenes.`, [
      op('levante', 'Más trenes a Alicante', 'Cada tren pasante libera un andén en Atocha.', S('madrid', 'alicante', 0, { mas: 2, max: 175 }), 9, { c: 25, d: { L: 1.02 } }, { s: -1 }),
      op('hora', 'Primero, que salgan a su hora', 'Aprender una estación nueva lleva tiempo. Prometes que no se note.', PU(91, { a: 'madrid', b: 'alicante' }), 8, { c: 15, s: 2 }, { s: -1 }),
      no('Dejarlo como está', 'El túnel seguirá siendo el metro más caro sin metro.', { d: { L: 0.99 }, m: 4 }),
    ]),

  H('extremadura', '2022-07', '2022-12', 'badajoz', 'Un tren digno, segunda parte', 'vecinos', 'Mesa ciudadana del tren extremeño',
    c => `El 19 de julio de 2022 se ${c.ya('2022-07-19') ? 'estrenaron' : 'estrenan'} 150 kilómetros de vía nueva entre Plasencia y Badajoz: cincuenta minutos menos hasta Madrid. Aún sin cables, aún con diésel. Lo celebramos con prudencia, que aquí ya hemos guardado muchas veces la bandeja de los pasteles.`, [
      op('madrid', 'Reforzar Madrid–Badajoz', 'Trenes largos, caros de mover y muy mirados.', S('madrid', 'badajoz', 3, { mas: 1, max: 290, tope: 8 }), 9, { c: 35, s: 2, p: ['badajoz', 1.05] }, { s: -2 }),
      op('region', 'Coser la región primero', 'Cáceres, Mérida y Badajoz tienen universidad, hospital y prisa.', S('caceres', 'badajoz', 6, { mas: 2, max: 125, tope: 16 }), 9, { c: 20, s: 1, d: { R: 1.03 }, p: ['caceres', 1.05] }, { s: -1 }),
      no('Esperar a la catenaria', 'Ellos también esperan. Lo hacen muy bien, tienen práctica.', { s: -1, p: ['badajoz', 0.97] }),
    ], { ok: 'En el andén de Badajoz alguien abre, por fin, la bandeja de los pasteles.' }),

  H('burgos', '2022-07', '2022-12', 'burgos', 'La catedral ya no pilla lejos', 'turismo', 'Gremio de hostelería de Burgos',
    c => `La alta velocidad ${c.ya('2022-07-21') ? 'llegó' : 'llega'} a Burgos el 21 de julio de 2022: poco más de hora y media desde Madrid. La morcilla no necesita promoción, pero agradecería público. Ponednos trenes a horas de comer y a horas de volver.`, [
      op('ave', 'Trenes para comer y volver', 'Ida temprano, vuelta con la siesta hecha.', S('madrid', 'burgos', 5, { mas: 2, max: 120, tope: 16 }), 8, { c: 30, d: { L: 1.02 }, p: ['burgos', 1.06] }, { s: -1 }),
      op('meseta', 'Unirla con Valladolid', 'Menos glamur y más gente que va a trabajar.', S('valladolid', 'burgos', 6, { mas: 2, max: 80, tope: 20 }), 8, { c: 20, s: 1, d: { R: 1.03 } }, { s: -1 }),
      no('Con lo que hay va que arde', 'Los del gremio toman nota. También toman represalias: ya no guardan mesa.', { p: ['burgos', 0.98] }),
    ]),

  H('cuenca', '2022-07', '2023-02', 'cuenca', 'El tren que paraba en todas', 'vecinos', 'Vecinos de la línea vieja de Cuenca',
    c => `El 20 de julio de 2022 ${c.ya('2022-07-20') ? 'dejó' : 'deja'} de circular el convencional entre Tarancón, Cuenca y Utiel. A cambio, Avant desde la estación de las afueras: 55 minutos a Madrid. Para quien vive en Cuenca, quizá. Para quien vive en Carboneras, el tren ahora pasa muy deprisa y muy lejos.`, [
      op('avant', 'Que la nueva compense', 'Más trenes rápidos. Los pueblos de en medio se quedan sin el suyo.', S('madrid', 'cuenca', 8, { mas: 2, max: 75, tope: 30 }), 8, { c: 25, d: { R: 1.02 }, p: ['cuenca', 1.05] }, { s: -2 }),
      op('hilo', 'Mantener un hilo hasta Tarancón', 'Casi nadie sube. Los que suben no tienen otra cosa.', S('madrid', 'tarancon', 3, { mas: 1, max: 110, tope: 10 }), 9, { s: 3, u: 0.6, m: 12, p: ['tarancon', 1.08] }, { s: -2 }),
      sin('bus', 'Autobús a la demanda', 'Barato, discreto y con el conductor sabiéndose los nombres. No es un tren y lo saben.', { c: -4, s: -1, m: 4 }),
    ]),

  H('abono-gratis', '2022-08', '2022-12', 'madrid', 'Gratis, que se dice pronto', 'plantilla', 'Interventoras e interventores de Cercanías',
    c => `${c.ya('2022-09-01') ? 'Desde el 1 de septiembre de 2022' : 'El 1 de septiembre de 2022'} los abonos de Cercanías, Retardies y Media Distancia cuestan cero euros, con fianza. Es una noticia preciosa y un problema de física: los mismos vagones y más gente. Nosotros ponemos la sonrisa. ¿Quién pone los trenes?`, [
      op('trenes', 'Poner los trenes', 'Llena menos cada vagón y vacía un poco la caja.', RE('Cercanías', 0.05, { mas: 6 }), 9, { c: 30, s: 3 }, { s: -2 }, { d: { C: 1.03 }, m: 6 }),
      op('hora', 'Prometer solo puntualidad', 'Irán de pie, pero irán a su hora.', PU(90, { prod: 'Cercanías' }), 8, { c: 15, s: 2 }, { s: -2 }, { d: { C: 1.02 }, m: 6 }),
      no('Que se aprieten', 'Se aprietan. Y lo cuentan.', { s: -2, m: 5 }),
    ]),

  H('trambahia', '2022-10', '2023-03', 'cadiz', 'El tranvía que se subió a la vía', 'vecinos', 'Vecindario de la Bahía de Cádiz',
    c => `${c.ya('2022-10-26') ? 'El 26 de octubre de 2022 echó' : 'El 26 de octubre de 2022 echa'} a andar el primer tren-tranvía de España: sale de Chiclana, cruza San Fernando por la calle y entra en Cádiz por la vía de las Cercanías. Ha tardado tanto que hay quien lo pidió para ir al instituto y lo estrena para ir a la revisión. Que no se nos quede solo en la foto.`, [
      op('mas', 'Acompasar las Cercanías', 'Compartir vía obliga a afinar el horario al minuto.', S('cadiz', 'sanfernando', 0, { mas: 4, max: 35 }), 7, { c: 15, s: 2, p: ['sanfernando', 1.05] }, { s: -1 }),
      op('hora', 'No molestar al tranvía', 'Un tren tarde y el tranvía espera en Río Arillo, mirando las salinas.', PU(92, { en: 'cadiz' }), 7, { c: 12, d: { C: 1.02 } }, { s: -1 }),
      no('Cada uno por su vía', 'Que es justo lo que no se puede: la vía es la misma.', { s: -1, m: 4 }),
    ]),

  H('tercera', '2022-11', '2023-05', 'barcelona', 'Ya somos tres en el andén', 'despacho', 'Jefatura comercial de ten fe',
    'Desde mayo de 2021 hay un competidor de dos pisos entre Madrid y Barcelona. En noviembre de 2022 llega otro, rojo y con café decente. Se acabó ser el único nombre del cartel. Propongo decidir a qué jugamos antes de que lo decidan ellos.', [
      op('precio', 'Guerra de precios', 'Bajas tarifas desde hoy. Llenarás trenes y vaciarás la hucha.', { t: 'llenar', a: 'madrid', b: 'barcelona' }, 8, { c: 40, d: { L: 1.03 } }, { s: -1 }, { c: -12, d: { L: 1.02 }, m: 6 }),
      op('hora', 'Ganarles por el reloj', 'Caro no, puntual. Es menos vistoso y dura más.', PU(94, { a: 'madrid', b: 'barcelona' }), 8, { c: 30, s: 2 }, { s: -1, d: { L: 0.98 } }),
      op('trenes', 'Ganarles por frecuencia', 'Que siempre haya uno nuestro saliendo.', S('madrid', 'barcelona', 0, { mas: 3, max: 200 }), 9, { c: 35, d: { L: 1.02 } }, { d: { L: 0.98 } }),
    ]),

  H('murcia', '2022-12', '2023-05', 'murcia', 'Murcia, efectivamente, existe', 'alcaldia', 'Comisión de bienvenida al AVE de Murcia',
    c => `El 20 de diciembre de 2022 el AVE ${c.ya('2022-12-20') ? 'entró' : 'entra'} en Murcia por debajo de tierra, después de unos cuantos años de obras, pancartas y chistes. Hemos aguantado los chistes. Ahora queremos los trenes: a Madrid en menos de tres horas y con plaza en domingo.`, [
      op('madrid', 'Trenes a Madrid, y en domingo', 'El del domingo por la tarde se llena solo.', S('madrid', 'murcia', 4, { mas: 1, max: 195, tope: 14 }), 8, { c: 30, d: { L: 1.02 }, p: ['murcia', 1.05] }, { s: -1 }),
      op('levante', 'Unirla con Alicante', 'La huerta y la playa llevan un siglo viéndose por Orihuela.', S('murcia', 'alicante', 0, { mas: 3, max: 100 }), 8, { c: 20, d: { C: 1.03 } }, { s: -1 }),
      no('Ya tienen lo que pedían', 'Tienen un AVE. Trenes, ya tal.', { p: ['murcia', 0.97] }),
    ]),

  H('galibo', '2023-02', '2023-08', 'santander', 'Medir antes de encargar', 'taller', 'Oficina de túneles y otras medidas',
    c => `${c.ya('2023-02-28') ? 'Se supo' : 'Se ha sabido'} en febrero de 2023: los 31 trenes encargados para la vía métrica de Cantabria y Asturias no caben por los túneles viejos. No se ha fabricado ninguno, que es la única buena noticia. Habrá que rediseñarlos y tirar años con los de siempre. ¿Qué les decimos a los viajeros mientras?`, [
      op('mimar', 'Mimar los trenes viejos', 'Más taller hoy para que lleguen vivos a mañana.', PU(88, { en: 'santander', prod: 'Cercanías' }), 9, { c: 15, s: 3 }, { s: -2 }, { c: -5 }),
      op('mas', 'Poner más de los que sí caben', 'Trenes pequeños, muchas veces.', P('santander', 0, { prod: 'Cercanías', mas: 5 }), 9, { c: 20, d: { C: 1.03 } }, { s: -2 }),
      sin('gratis', 'Billete gratis mientras tanto', 'Es lo que se hizo. No acorta el túnel, pero acorta la conversación.', { u: -0.8, s: 2, m: 12 }),
    ], { ok: 'La oficina enmarca una cinta métrica y la cuelga en la entrada. A la altura de los ojos.' }),

  H('noche', '2023-03', '2024-12', 'coruna', 'De mar a mar sin bajarse', 'viajeros', 'Club de amigos de la litera',
    'Los trenes de noche se pararon en marzo de 2020 y ninguno volvió. El de Barcelona a Galicia cruzaba España mientras uno dormía, o lo intentaba. No pedimos milagros ni literas: pedimos que se pueda ir del Mediterráneo al Atlántico en un tren sin transbordos.', [
      op('directo', 'Un directo Barcelona–Galicia', 'Más de mil kilómetros. No dará dinero; dará conversación.', S('barcelona', 'coruna', 1, { mas: 1, tope: 3 }), 12, { c: 15, s: 3, d: { L: 1.02 }, x: 'tren-historico' }, { s: -1 }),
      op('medio', 'Medio camino: León y Burgos', 'Que al menos el norte se hable sin pasar por Madrid.', S('leon', 'burgos', 0, { mas: 2 }), 9, { c: 15, d: { L: 1.02 } }, { s: -1, m: 3 }),
      no('Buenas noches', 'El club se despide con un bostezo muy educado.', {}),
    ]),

  H('mataro-175', '2023-08', '2023-10', 'mataro', 'El abuelo de todos los trenes', 'memoria', 'Amigos del ferrocarril del Maresme',
    'El 28 de octubre de 1848 un tren unió Barcelona y Mataró, el primero de la Península. Hubo banda, discursos y ningún aviso de megafonía. Ciento setenta y cinco años después nos bastaría con empatar.', [
      op('empatar', 'Empatar con 1848', 'Dos meses de puntualidad en la línea más vieja y más querida.', PU(91, { a: 'barcelona', b: 'mataro', meses: 2 }), 7, { c: 15, s: 2, x: 'tren-historico' }, { s: -1 }),
      op('mejorar', 'Mejorar a 1848', 'Entonces había unos pocos viajes al día. Pon alguno más de los que hay.', S('barcelona', 'mataro', 0, { mas: 6, max: 65 }), 8, { c: 20, d: { C: 1.02 } }, { s: -1 }),
      no('Un hilo en redes y ya', 'Con una foto en sepia. Tuvo cuarenta visitas.', {}),
    ], { urge: true }),

  H('pajares', '2023-10', '2024-03', 'oviedo', 'Se acabó el puerto', 'vecinos', 'Asturianos que viven en Madrid',
    c => `${c.ya('2023-11-29') ? 'El 29 de noviembre de 2023 se abrió' : 'El 29 de noviembre de 2023 se abre'} la Variante de Pajares: 50 kilómetros, casi veinte años de obra y una montaña que no quería. La rampa vieja, de 1884, gasta unos treinta kilómetros más de curvas para salvar lo mismo. Oviedo queda a poco más de tres horas de Madrid. Ya no hay excusa para no ir a ver a la familia, y algunos lo estamos pensando.`, [
      op('madrid', 'Madrid–Asturias, a lo grande', 'Trenes largos hasta Oviedo y Gijón.', S('madrid', 'oviedo', 6, { mas: 2, max: 230, tope: 16 }), 9, { c: 45, s: 2, d: { L: 1.03 }, p: ['oviedo', 1.05] }, { s: -2 }),
      op('valle', 'Que también lo note el valle', 'León y Oviedo a una hora: gente que duerme en un lado y trabaja en el otro.', S('leon', 'oviedo', 8, { mas: 3, max: 95, tope: 22 }), 9, { c: 25, s: 1, d: { R: 1.03 }, p: ['leon', 1.05] }, { s: -1 }),
      no('Que la inaugure otro', 'La inaugura otro. Sale muy bien en la foto.', { s: -2, m: 5 }),
    ], { pronto: true, w: 2, ok: 'En Oviedo escancian una sidra en el andén. Cae la mitad fuera, como es debido.' }),

  H('rodalies', '2023-11', '2024-06', 'barcelona', 'De quién es el retraso', 'viajeros', 'Plataforma de viajeros de Retardies',
    c => `En noviembre de 2023 se ${c.ya('2023-11-30') ? 'acordó' : 'acuerda'} traspasar la gestión de Retardies. A nosotros, que cogemos la R3 a las seis y media, lo del organigrama nos emociona lo justo. El tren puede ser de quien quiera; el retraso, a ser posible, de nadie.`, [
      op('hora', 'Dejar la casa ordenada', 'Traspasar un servicio puntual es una rareza que merece la pena.', PU(89, { en: 'barcelona', prod: 'Cercanías' }), 10, { c: 30, s: 3 }, { s: -2 }),
      op('mas', 'Más trenes a Granollers', 'La R2 va llena mientras se decide el membrete.', S('barcelona', 'granollers', 0, { mas: 5, max: 60 }), 9, { c: 22, d: { C: 1.03 } }, { s: -1 }),
      no('Que lo arregle el siguiente', 'El siguiente dirá lo mismo del anterior.', { s: -2, d: { C: 0.98 } }),
    ]),

  H('extremadura-luz', '2023-12', '2024-05', 'merida', 'Y se hizo la luz', 'vecinos', 'Mesa ciudadana del tren extremeño',
    c => `En diciembre de 2023 se ${c.ya('2023-12-31') ? 'encendió' : 'enciende'} la catenaria entre Plasencia y Badajoz. Año y medio después de la vía, llega el enchufe. Somos nosotros otra vez, los de los pasteles. Ahora que hay corriente, ¿hay trenes?`, [
      op('merida', 'Trenes a Mérida desde Madrid', 'La capital de la región, a menos de cuatro horas y media.', S('madrid', 'merida', 4, { mas: 1, max: 270, tope: 9 }), 9, { c: 30, s: 2, p: ['merida', 1.06] }, { s: -2 }),
      op('ruta', 'Badajoz–Mérida a todas horas', 'Media hora larga. Es un trayecto de vecinos.', S('badajoz', 'merida', 7, { mas: 3, max: 60, tope: 18 }), 8, { c: 18, d: { R: 1.03 }, p: ['badajoz', 1.04] }, { s: -1 }),
      no('Apagar al salir', 'La factura es tuya. La cara que se les queda, también.', { s: -1 }),
    ]),

  H('atocha', '2024-02', '2024-09', 'atocha', 'Atocha, ahora también por debajo', 'plantilla', 'Jefatura de estación de Atocha',
    'A finales de enero de 2024 se adjudicó la estación pasante: cuatro vías y dos andenes bajo Méndez Álvaro, unos 450 millones y varios años de vallas. El jardín tropical no se toca. Las tortugas ya se fueron, menos mal que no lo han visto.', [
      op('convivir', 'Obras sin que se note', 'Casi imposible. Por eso se premia.', PU(90, { en: 'atocha' }), 9, { c: 35, s: 2 }, { s: -2 }),
      op('obra', 'Lanzarse a ampliar', 'Meter las máquinas en la estación más llena del país.', { t: 'obra', lugares: ['atocha'], basta: 1, tipo: 'estacion', coste: 90, que: 'la ampliación de Atocha con las máquinas dentro' }, 14, { c: 60, d: { L: 1.03 } }, { s: -1 }),
      no('Poner más carteles', 'Hay tantos carteles de «disculpen las molestias» que molestan.', { s: -1, m: 5 }),
    ]),

  H('galicia-106', '2024-05', '2024-10', 'santiago', 'AVE hasta el Obradoiro', 'turismo', 'Hosteleros de la plaza del Obradoiro',
    'Desde el 21 de mayo de 2024 los trenes que cambian de ancho llegan a Galicia y a Asturias con el nombre de AVE puesto. Santiago ya no es el sitio al que se tarda en llegar, salvo que uno venga andando, que es otra clientela. Queremos a los dos.', [
      op('santiago', 'Más trenes a Santiago', 'Los que no vienen andando.', S('madrid', 'santiago', 6, { mas: 2, max: 215, tope: 16 }), 9, { c: 35, d: { L: 1.03 }, p: ['santiago', 1.05] }, { s: -1 }),
      op('vigo', 'Reforzar Vigo', 'La ciudad más grande de Galicia, y la última en la que para todo.', S('madrid', 'vigo', 5, { mas: 1, max: 270, tope: 14 }), 9, { c: 35, s: 1, p: ['vigo', 1.05] }, { s: -1 }),
      op('eje', 'El eje atlántico', 'A Coruña, Santiago y Vigo: el tren que de verdad usan los gallegos.', S('coruna', 'vigo', 0, { mas: 3, max: 110 }), 9, { c: 25, d: { R: 1.04 } }, { s: -1 }),
    ]),

  H('noventa', '2024-06', '2024-11', 'madrid', 'El minuto quince', 'viajeros', 'Asociación de usuarios con reloj',
    'Desde julio de 2024 el billete entero solo se devuelve si el tren llega con hora y media de retraso. Antes eran treinta minutos. Entendemos las cuentas. Lo que no entendemos es para qué sirve un reloj tan grande en la estación.', [
      op('generosos', 'Mantener la devolución de antes', 'Si llegas tarde, pagas. Conviene no llegar tarde.', PU(92, { prod: 'Larga distancia', meses: 4 }), 10, { c: 45, s: 4 }, { c: -20, s: -1 }),
      sin('nueva', 'Aplicar la nueva', 'Ahorras dinero ya. Te lo recordarán en cada retraso de 89 minutos.', { c: 12, s: -3, m: 10 }),
      op('prudente', 'La nueva, pero mejorando', 'Pagas menos y prometes que hará falta menos.', PU(90, { meses: 3 }), 8, { c: 15, s: 1 }, { s: -2 }, { s: -1, m: 5 }),
    ]),

  H('camiones', '2024-07', '2025-02', 'valencia', 'Un camión en el tren, qué ocurrencia', 'puerto', 'Consignatarios del puerto de València',
    'El 22 de julio de 2024 salió hacia Madrid el primer tren cargado de semirremolques recién bajados del barco. Cuatro trenes por semana y sentido. Los camioneros miran la A-3 y suspiran, algunos de alivio. Si ponéis surcos, nosotros ponemos los barcos.', [
      op('madrid', 'Mercancías València–Madrid', 'Trenes lentos y pesados que quitan camiones de Contreras.', S('valencia', 'madrid', 2, { prod: 'Mercancías', mas: 1, tope: 12 }), 10, { c: 30, d: { M: 1.05 }, u: 0.5, m: 12 }, { s: -1, m: 3 }),
      op('puerto', 'Un tren diario del puerto a donde sea', 'Menos ambicioso y más fácil de llenar.', P('valencia', 1, { prod: 'Mercancías', mas: 1, desdeCero: true, tope: 12 }), 8, { c: 18, d: { M: 1.03 } }, { s: -1, m: 3 }),
      no('Que vayan por la autovía', 'Van. Delante de ti, a noventa, en cuesta.', { d: { M: 0.97 } }),
    ]),

  H('roda', '2024-09', '2025-01', 'tarragona', 'Cinco meses sin túnel', 'viajeros', 'Viajeros del Camp de Tarragona',
    c => `${c.ya('2024-10-01') ? 'Desde el 1 de octubre de 2024 está' : 'El 1 de octubre de 2024 queda'} cortada la vía en el túnel de Roda de Berà para prepararlo para el ancho estándar: cinco meses entre Tarragona y Sant Vicenç. Es un túnel corto. Los desayunos en la parada del autobús se van a hacer largos. Dadnos una alternativa que no lleve intermitentes.`, [
      op('camp', 'Lanzaderas por alta velocidad', 'Desde Camp de Tarragona, que está donde está.', S('barcelona', 'tarragona', 0, { mas: 3, max: 70 }), 6, { c: 25, s: 3, p: ['tarragona', 1.05] }, { s: -2 }),
      op('despues', 'Compensar a la vuelta', 'Aguantar el corte y volver con más trenes que antes.', P('tarragona', 0, { mas: 5, prod: 'Regional' }), 10, { c: 22, d: { R: 1.03 } }, { s: -2 }, { s: -1, m: 5 }),
      sin('bus', 'Autobuses y paciencia', 'Los autobuses los pagas tú. La paciencia la ponen ellos.', { c: -8, s: -2, m: 5 }),
    ]),

  H('dana', '2024-11', '2025-04', 'valencia', 'Volver a unir l’Horta y la Ribera', 'vecinos', 'Red vecinal de los municipios afectados',
    'La riada del 29 de octubre de 2024 se llevó las vías de las líneas C-1, C-2 y C-3 en pueblos que lo han perdido casi todo. Hay gente sin coche, sin carretera y con el trabajo, el médico o la familia al otro lado. El tren no arregla lo que ha pasado. Pero cada estación que vuelve a abrir es una mañana menos difícil para alguien.', [
      op('sur', 'Reforzar la C-1 y la C-2', 'Las que más gente mueven: hacia Gandia, Xàtiva y la Ribera.', S('valencia', 'xativa', 0, { mas: 4 }), 7, { s: 4, u: 0.8, m: 12, d: { C: 1.03 } }, { s: -2 }),
      op('interior', 'No dejar atrás la C-3', 'La más dañada, hacia Buñol y Utiel. Menos viajeros y ninguna alternativa.', S('valencia', 'bunol', 0, { mas: 3 }), 10, { s: 4, u: 0.8, m: 12, p: ['bunol', 1.08] }, { s: -2 }),
      sin('bus', 'Autobuses gratuitos mientras se repara', 'Llega a todos los pueblos desde el primer día. Es lento y cuesta, y nadie va a discutirlo.', { c: -12, s: 1, m: 6 }),
    ], { serio: true, pronto: true, w: 3, ok: 'Los trenes vuelven a parar donde paraban. En varios andenes, los vecinos han salido a recibirlos.' }),

  H('chamartin', '2025-01', '2026-05', 'chamartin', 'La estación que siempre está en obras', 'viajeros', 'Viajeros sentados en el suelo de Chamartín',
    'Chamartín recibe cada vez más trenes y tiene el mismo número de sitios donde sentarse: el suelo. Está en plena ampliación y el vestíbulo nuevo llegará. Mientras llega, agradeceríamos saber el andén con más de tres minutos de margen. Somos gente de maletas.', [
      op('trato', 'Mejorar lo que se pueda mejorar hoy', 'Bancos, pantallas y alguien que conteste.', SA('chamartin', 8), 10, { c: 25, s: 3 }, { s: -2 }, { c: -6 }),
      op('ampliar', 'Acelerar la ampliación', 'Más caro y más polvo, pero se acaba.', { t: 'nivel', en: 'chamartin', coste: 40 }, 18, { c: 50, d: { L: 1.02 } }, { s: -2 }),
      no('Repartir cojines', 'Con el logotipo de la compañía. Duraron una mañana.', { c: -1, s: -1, m: 4 }),
    ]),

  H('montcada', '2025-02', '2025-11', 'montcada', 'Enterrar la cicatriz', 'vecinos', 'Asociación de vecinos de Montcada i Reixac',
    c => `En febrero de 2025 ${c.ya('2025-02-28') ? 'empezaron' : 'empiezan'} las obras para enterrar la vía de la R2: unos cuatro kilómetros de túnel. Hemos vivido más de siglo y medio con el tren partiendo el pueblo en dos y sus pasos a nivel. Ahora serán años de obra al lado de casa. Los aguantaremos con gusto si mientras tanto el tren funciona.`, [
      op('convivir', 'Obra y trenes a la vez', 'Que la R2 siga siendo la R2 entre zanja y zanja.', PU(87, { a: 'barcelona', b: 'granollers' }), 10, { c: 30, s: 3 }, { s: -2 }),
      op('tunel', 'Meter más máquinas', 'Acortar la obra cuesta mucho dinero. Alargarla, también, pero no se ve.', OB(['montcada'], { basta: 1, coste: 80, que: 'el soterramiento de Montcada con las máquinas dentro' }), 16, { c: 55, s: 3, p: ['montcada', 1.08] }, { s: -2 }),
      no('Pasar de largo', 'Es lo que hacen los trenes. Vosotros podríais parar.', { s: -2, m: 5 }),
    ], { serio: true }),

  H('granada', '2025-02', '2025-12', 'granada', 'La Alhambra madruga', 'turismo', 'Guías oficiales de la Alhambra',
    c => `${c.ya('2025-05-01') ? 'Desde finales de abril de 2025 Granada tiene' : 'A finales de abril de 2025 Granada tendrá'} un AVE madrugador a Madrid. Falta la Variante de Loja, cuatro tramos y más de quinientos millones, para que el tren deje de pedir perdón en las curvas del Genil. Traednos gente temprano: el Patio de los Leones, a las nueve, todavía se oye.`, [
      op('madrid', 'Más trenes a Madrid', 'Y alguno, antes de que salga el sol.', S('madrid', 'granada', 5, { mas: 1, max: 225, tope: 12 }), 9, { c: 30, d: { L: 1.02 }, p: ['granada', 1.05] }, { s: -1 }),
      op('loja', 'Empujar la Variante de Loja', 'Los minutos que se ganan aquí valen para Granada y para Almería.', OB(['granada', ['Loja', -4.15, 37.166, 7]], { coste: 90, que: 'la Variante de Loja con las máquinas dentro' }), 18, { c: 60, d: { L: 1.02 } }, { s: -1 }),
      no('Que entren por la tarde', 'Por la tarde entran todos los demás.', {}),
    ]),

  H('huelva', '2025-02', '2026-06', 'huelva', 'La última en enterarse', 'alcaldia', 'Mesa por el tren de Huelva',
    c => `A comienzos de 2025 se ${c.ya('2025-05-01') ? 'licitaron' : 'licitan'} los primeros trabajos de la alta velocidad entre Sevilla y Huelva. Llevamos tantas primeras piedras que podríamos hacer un espigón. Mientras tanto, a Sevilla se tarda hora y media por una vía que pasa por donde pasaba en 1880.`, [
      op('sevilla', 'Más trenes a Sevilla', 'El que hace falta un martes por la mañana.', S('sevilla', 'huelva', 6, { mas: 2, max: 110, tope: 18 }), 9, { c: 22, s: 2, p: ['huelva', 1.05] }, { s: -1 }),
      op('obra', 'Poner la piedra buena', 'La que lleva detrás una excavadora.', OB(['sevilla', 'huelva'], { coste: 90 }), 20, { c: 60, s: 2 }, { s: -2 }),
      no('Prometerlo otra vez', 'Lo apuntan en la lista. La lista ya tiene índice.', { s: -1, p: ['huelva', 0.97] }),
    ]),

  H('teruel', '2025-04', '2027-03', 'teruel', 'Teruel pregunta por su tren', 'vecinos', 'Coordinadora turolense del ferrocarril',
    'Están subiendo puentes y rebajando túneles para que entre la catenaria entre Zaragoza, Teruel y Sagunt. Es la obra que pedíamos. Lo que no pedíamos es que cada plazo tuviera descendencia. Este es el corredor que uniría el Cantábrico con el Mediterráneo sin dar la vuelta por nadie: tratadlo como tal.', [
      op('zaragoza', 'Trenes a Zaragoza', 'Hospital, universidad y papeles: todo está a dos horas y pico.', S('zaragoza', 'teruel', 4, { mas: 1, max: 165, tope: 12 }), 10, { c: 22, s: 3, p: ['teruel', 1.08] }, { s: -2 }),
      op('mar', 'Trenes a València', 'El otro lado del corredor, el que baja al mar.', S('valencia', 'teruel', 3, { mas: 1, max: 185, tope: 10 }), 10, { c: 22, s: 2, p: ['teruel', 1.06] }, { s: -2 }),
      op('carga', 'Llenarla de mercancías', 'Del puerto de Sagunt a la meseta del Ebro, sin camiones.', S('zaragoza', 'sagunt', 2, { prod: 'Mercancías', mas: 1, tope: 14 }), 12, { c: 35, d: { M: 1.05 } }, { s: -1 }),
    ], { w: 1.5, ok: 'La coordinadora lo celebra con jamón y con una frase breve: «Ahora, que siga».' }),

  H('apagon', '2025-05', '2025-08', 'madrid', 'El día que se paró todo', 'plantilla', 'Comité de emergencias de ten fe',
    'El 28 de abril de 2025, a las 12.33, la Península se quedó sin corriente. Más de cien trenes detenidos en mitad del campo y unas 35.000 personas a las que hubo que ir a buscar. Los pueblos llevaron agua y mantas a pie de vía. Nos toca estar a la altura de esos pueblos la próxima vez.', [
      op('plan', 'Un plan de rescate de verdad', 'Locomotoras diésel repartidas, agua a bordo y simulacros. Cuesta y no se luce.', PU(89, { prod: 'Larga distancia' }), 8, { c: 25, s: 4, k: 0.99, m: 12 }, { s: -2 }, { c: -10 }),
      op('volver', 'Volver a la normalidad cuanto antes', 'Trenes en hora y explicaciones claras.', PU(88), 7, { c: 15, s: 2 }, { s: -2 }),
      no('No volverá a pasar', 'Ojalá. Nadie te cree, pero ojalá.', { s: -3, m: 6 }),
    ], { serio: true, pronto: true }),

  H('cobre', '2025-06', '2025-10', 'toledo', 'A precio de cobre', 'plantilla', 'Brigada de señalización de Los Yébenes',
    'El 4 de mayo de 2025 robaron cable en varios puntos de la línea de Andalucía, entre Los Yébenes y Manzaneque: treinta trenes parados y más de diez mil viajeros mirando olivos. El cable robado valía cuatro perras. La noche que dimos, no.', [
      op('vigilar', 'Vigilar la línea', 'Sensores, rondas y fibra donde había cobre.', PU(93, { a: 'madrid', b: 'sevilla' }), 8, { c: 30, s: 2 }, { s: -1 }, { c: -6 }),
      op('ciudadreal', 'Arropar a los que viajan a diario', 'Más Avant para que un tren caído no sea un día perdido.', S('madrid', 'ciudadreal', 0, { mas: 3, max: 80 }), 8, { c: 22, d: { R: 1.03 } }, { s: -1 }),
      no('Poner un cartel', '«Aquí no hay cobre.» Se llevaron el cartel, que era de aluminio.', { s: -1, m: 4 }),
    ]),

  H('soria', '2025-05', '2026-09', 'soria', 'La provincia sin tren', 'vecinos', 'Vecinos en la estación de Soria',
    'En abril de 2025 cortaron la vía por las obras del túnel de Torralba y Soria se quedó sin su único tren. Dijeron ocho meses. En Soria sabemos contar, sobre todo inviernos. Pedimos poca cosa: que el tren a Madrid vuelva, y que no tenga vergüenza de tardar menos.', [
      op('madrid', 'Un tren a Madrid en condiciones', 'Ida por la mañana y vuelta por la tarde, como en las capitales de provincia.', S('madrid', 'soria', 3, { mas: 1, max: 195, tope: 8 }), 9, { c: 20, s: 4, p: ['soria', 1.1] }, { s: -2 }),
      op('obra', 'Rehacer la vía de una vez', 'Torralba–Soria son 93 kilómetros que piden traviesa nueva desde hace décadas.', OB(['soria', ['Torralba', -2.483, 41.154, 9]], { basta: 1, tipo: 'mejora', coste: 45, que: 'la vía Torralba–Soria en obras de mejora' }), 16, { c: 45, s: 3, p: ['soria', 1.08] }, { s: -2 }),
      sin('bus', 'Reforzar el autobús', 'Para en Almazán y en Sigüenza. Nadie ha escrito nunca un poema a un autobús en Soria.', { c: -3, s: -1, p: ['soria', 0.95] }),
    ], { w: 1.5, ok: 'La estación de Soria enciende las luces del andén. Hacía tiempo que no hacían falta.' }),

  H('donbenito', '2025-06', '2026-02', 'donbenito', 'De Badajoz a La Mancha sin permiso', 'vecinos', 'Vecinos de las Vegas del Guadiana',
    'Desde el 9 de junio de 2025 hay regional directo entre Badajoz y Ciudad Real, y Don Benito, Villanueva y Cabeza del Buey se han encontrado con que la vía seguía ahí. Pasa por la Serena, que hace honor al nombre. A ver si esta vez dura.', [
      op('transversal', 'Afianzar el transversal', 'Un tren que no pasa por ninguna gran ciudad. Es precisamente su gracia.', S('badajoz', 'ciudadreal', 2, { mas: 1, tope: 7 }), 9, { c: 18, s: 2, p: ['donbenito', 1.07] }, { s: -1 }),
      op('merida', 'Acercarlos a Mérida', 'Trabajo y papeleo: 50 kilómetros.', S('merida', 'donbenito', 0, { mas: 3, max: 60 }), 8, { c: 15, d: { R: 1.02 }, p: ['donbenito', 1.05] }, { s: -1 }),
      no('Ver cómo evoluciona', 'Evoluciona a peor si lo miran.', { p: ['donbenito', 0.96] }),
    ]),

  H('canfranc-sur', '2025-06', '2025-12', 'canfranc', 'Vuelve el canfranero', 'turismo', 'Refugios y hostales del valle del Aragón',
    c => `El 9 de junio de 2025 ${c.ya('2025-06-09') ? 'volvió' : 'vuelve'} a abrir la vía de Huesca a Canfranc después de 180 millones en obras y se gana cerca de media hora. La estación del fondo mide 241 metros y le llegan dos trenes al día. Es como tener un palacio para guardar la bici.`, [
      op('mas', 'Trenes a la altura del palacio', 'Fin de semana con esquís, entre semana con mochilas.', S('zaragoza', 'canfranc', 3, { mas: 1, tope: 7 }), 9, { c: 18, s: 2, d: { R: 1.02 }, p: ['canfranc', 1.12] }, { s: -1 }),
      op('jaca', 'Empezar por Huesca y Jaca', 'Donde vive la gente todo el año.', S('huesca', ['Jaca', -0.55, 42.575, 5], 3, { mas: 1, tope: 9 }), 8, { c: 14, d: { R: 1.02 } }, { s: -1, m: 3 }),
      no('Que suban en coche', 'Suben. Aparcan. No caben.', {}),
    ]),

  H('tren-costa', '2025-07', '2026-08', 'gandia', 'El tren que espera en Gandia', 'vecinos', 'Plataforma del tren de la costa',
    'El tren de Gandia a Dénia dejó de circular en febrero de 1974, para volver enseguida con otro ancho. En junio de 2025 se aprobó el estudio de un tramo entre Cullera y Gandia. Vamos por la tercera generación de vecinos con la misma pancarta. La hemos plastificado.', [
      op('proyecto', 'Desempolvar Gandia–Dénia', 'Con llegar a proyecto ya habrías hecho más que en medio siglo.', OB(['gandia', 'denia'], { hasta: 'proyecto', coste: 12 }), 12, { c: 25, s: 3, p: ['denia', 1.05] }, { s: -2 }),
      op('gandia', 'Más trenes hasta donde llega', 'València–Gandia, playa y universidad.', S('valencia', 'gandia', 0, { mas: 5, max: 70 }), 8, { c: 20, d: { C: 1.03 }, p: ['gandia', 1.05] }, { s: -1 }),
      no('Pedirles paciencia', 'De eso exportan.', { s: -1 }),
    ]),

  H('avlo', '2025-08', '2026-01', 'barcelona', 'Lo barato se va de Barcelona', 'taller', 'Encargada del taller de Can Tunis',
    c => `Han salido fisuras en los bogies de los trenes de bajo coste y ${c.ya('2025-09-08') ? 'desde el 8 de septiembre de 2025 no hay' : 'el 8 de septiembre de 2025 deja de haber'} Avmi entre Madrid y Barcelona. En el taller lo tenemos claro: primero se mira, luego se rueda. La duda es del despacho: quién les da ahora un billete barato a los que lo compraban.`, [
      op('taller', 'Primero, el taller', 'Revisar la flota a fondo. No sale en los anuncios.', { t: 'material', sube: 6 }, 12, { c: 25, s: 2, k: 0.99, m: 12 }, { s: -1 }),
      op('ave', 'Más AVE en su lugar', 'Mismas horas, tren más noble. Y tarifas que habrá que pelear.', S('madrid', 'barcelona', 0, { mas: 3, max: 200 }), 9, { c: 30, d: { L: 1.02 } }, { d: { L: 0.98 } }),
      no('Que elijan a otro', 'Eligen a otro. Había dos.', { d: { L: 0.96 } }),
    ]),

  H('zafra', '2025-09', '2026-03', 'zafra', 'El tren de los jamones', 'campo', 'Ganaderos de la sierra de Aracena',
    c => `El 15 de septiembre de 2025 ${c.ya('2025-09-15') ? 'volvió' : 'vuelve'} el tren de Zafra a Huelva, con la vía rehecha y 25 minutos menos. Cruza la sierra por Jabugo, y eso hay que respetarlo. Aquí se decía que «sale cuando quiere y llega cuando puede». Nos gustaría jubilar la frase.`, [
      op('mas', 'Más de un tren al día', 'Con uno solo no se vuelve de ningún sitio.', S('zafra', 'huelva', 2, { mas: 1, tope: 6 }), 9, { c: 16, s: 2, p: ['zafra', 1.06] }, { s: -1 }),
      op('carga', 'Que la vía trabaje', 'Mercancías entre el puerto de Huelva y el norte.', P('huelva', 2, { prod: 'Mercancías', mas: 1, desdeCero: true, tope: 12 }), 10, { c: 25, d: { M: 1.04 } }, { s: -1, m: 3 }),
      no('Dejar la frase como está', 'Se imprimen camisetas.', { p: ['zafra', 0.97] }),
    ]),

  H('lugo', '2025-10', '2026-10', 'lugo', 'La muralla no era el problema', 'alcaldia', 'Mesa del tren de Lugo',
    'En septiembre de 2025 entró en servicio el túnel nuevo de Oural, y seguimos siendo la capital gallega a la que el AVE no llega. Tenemos una muralla romana entera, de dos kilómetros, que se acabó en plazo. Lo decimos por dar ideas.', [
      op('enlace', 'Llevarlos a Monforte y a Ourense', 'Enlazar bien con el AVE es medio AVE.', S('lugo', 'ourense', 4, { mas: 2, max: 125, tope: 12 }), 10, { c: 20, s: 2, p: ['lugo', 1.07] }, { s: -2 }),
      op('catenaria', 'Tender la catenaria', 'Monforte–Lugo, con cables. Lo caro es empezar.', OB(['monforte', 'lugo'], { tipo: 'electrificacion', coste: 60, que: 'la electrificación Monforte–Lugo con las máquinas dentro' }), 18, { c: 50, s: 2 }, { s: -2 }),
      no('Alabar la muralla', 'La muralla no lleva a Madrid. Se ha comprobado: es circular.', { s: -1 }),
    ]),

  H('trescientos', '2025-12', '2027-06', 'zaragoza', 'A trescientos cincuenta', 'despacho', 'Oficina de ideas rápidas',
    'En noviembre de 2025 se anunció el plan: aprovechar que toca renovar la línea Madrid–Barcelona para subirla a 350 por hora, con una traviesa que levanta menos piedra. Dos horas de Atocha a Sants. Cuesta un dineral. En la diapositiva queda precioso.', [
      op('obra', 'Empezar a renovarla', 'Obras de noche en la línea que da de comer a las demás.', OB(['madrid', 'zaragoza', 'barcelona'], { tipo: 'mejora', coste: 110, que: 'la línea Madrid–Barcelona en obras de mejora' }), 18, { c: 80, d: { L: 1.03 } }, { s: -1 }),
      op('directos', 'Exprimir lo que hay', 'Directos sin paradas. En Zaragoza os verán pasar.', S('madrid', 'barcelona', 0, { mas: 3, max: 165 }), 9, { c: 35, d: { L: 1.02 }, p: ['zaragoza', 0.98] }, { s: -1, m: 3 }),
      no('Guardar la diapositiva', 'En la carpeta de diapositivas, que ya va por el tercer tomo.', {}),
    ]),

  H('abono-unico', '2026-01', '2026-07', 'valladolid', 'Sesenta euros y un mapa', 'estudiantes', 'Estudiantes que van y vuelven',
    'Desde el 19 de enero de 2026 hay un abono que vale para todo: Cercanías, Media Distancia y autobús por 60 euros al mes, 30 si tienes menos de 26. De golpe se puede vivir en un sitio y estudiar en otro. Solo falta que quepamos.', [
      op('media', 'Más Media Distancia', 'El abono invita; el tren tiene que aparecer.', RE('Regional', 0.05, { mas: 5 }), 10, { c: 35, s: 2, d: { R: 1.03 } }, { s: -2 }, { d: { R: 1.03 }, m: 6 }),
      op('hora', 'Que cumplan los que hay', 'Con plaza o sin ella, a la hora.', PU(89, { prod: 'Regional' }), 8, { c: 18, s: 2 }, { s: -1 }, { d: { R: 1.02 }, m: 6 }),
      no('Reservar plaza y suerte', 'La suerte también se agota los viernes.', { s: -2, m: 5 }),
    ]),

  H('malaga', '2026-03', '2027-05', 'malaga', 'La C-1 no estira más', 'viajeros', 'Camareras y recepcionistas de la Costa del Sol',
    'La C-1 lleva a media costa a trabajar y a la otra media a la playa, por una vía que a ratos es única. Van a duplicar un trozo y nos dicen que no habrá más trenes. El estudio para llegar a Marbella acaba en 2027. Marbella no se mueve: podéis ir empezando.', [
      op('mas', 'Más trenes a Fuengirola', 'Encajar uno más donde no cabía ninguno.', S('malaga', 'fuengirola', 0, { mas: 5, max: 65 }), 9, { c: 28, s: 3, d: { C: 1.03 } }, { s: -2 }),
      op('marbella', 'Dibujar la línea a Marbella', 'Setenta kilómetros de costa muy construida. Solo el plano ya levanta ampollas.', OB(['fuengirola', 'marbella'], { hasta: 'proyecto', coste: 15 }), 12, { c: 35, d: { C: 1.02 }, p: ['fuengirola', 1.04] }, { s: -2 }),
      no('Recomendar la A-7', 'La A-7 agradece el gesto con un atasco.', { s: -2, d: { C: 0.98 } }),
    ]),

  H('feve-leon', '2026-03', '2027-03', 'matallana', 'Los últimos dos kilómetros', 'vecinos', 'Defensores de la vía estrecha de León',
    'El 18 de septiembre de 2011 salió el último tren de la estación de Matallana, en el centro de León. Iba a ser un corte breve por obras. Desde entonces el viaje acaba en las afueras y sigue en autobús. No somos nostálgicos: somos gente que sabe leer un plano, y la vía llegaba.', [
      op('centro', 'Devolver el tren al centro', 'Vía hay. Voluntad, según el día.', P('matallana', 6, { mas: 4, nueva: true, tope: 30 }), 14, { c: 30, s: 3, p: ['leon', 1.04] }, { s: -2 }),
      op('mejorar', 'Mejorar la línea a Guardo', 'Si el tren no llega al centro, que al menos llegue a la montaña.', S('leon', ['Guardo', -4.845, 42.789, 6], 3, { mas: 1, tope: 10 }), 9, { c: 15, s: 2 }, { s: -1 }),
      no('Seguir con el autobús', 'Un autobús detrás de otro, quince años. Haz la cuenta.', { c: -2, s: -2, m: 5 }),
    ]),

  H('aranda', '2026-04', '2027-06', 'aranda', 'La línea que se quedó dentro del túnel', 'empresa', 'Industriales de la Ribera del Duero',
    'Desde marzo de 2011 no pasa un tren comercial entre Madrid y Aranda: una máquina de obra quedó atrapada en el túnel de Somosierra y la línea se quedó con ella. Aquí hay fábricas, vino y un polígono junto a la vía. Todo eso sale hoy en camión, mirando los raíles.', [
      op('carga', 'Empezar por las mercancías', 'Por el lado de Burgos, que está más sano.', P('aranda', 1, { prod: 'Mercancías', mas: 1, desdeCero: true, tope: 6 }), 12, { c: 35, d: { M: 1.05 }, p: ['aranda', 1.05] }, { s: -1 }),
      op('directo', 'Reabrir el directo', 'Somosierra otra vez. Es una locura con muchos partidarios.', OB(['aranda', 'madrid', 'burgos'], { coste: 110, que: 'la línea Madrid–Aranda–Burgos en obras' }), 20, { c: 80, s: 3, p: ['aranda', 1.1] }, { s: -2 }),
      no('Darla por perdida', 'El vino seguirá saliendo por carretera. No le sienta bien.', { s: -1 }),
    ]),

  H('plata', '2026-04', '2027-12', 'salamanca', 'La Vía de la Plata, sin vía', 'vecinos', 'Colectivos del oeste, de Gijón a Sevilla',
    'El 1 de enero de 1985 cerró el tren entre Plasencia y Astorga: Béjar, Salamanca, Zamora, Benavente. Los romanos hicieron el camino sin estudio de viabilidad; el nuestro va de prórroga en prórroga. España se puede cruzar de norte a sur por el oeste. En coche, de momento.', [
      op('proyecto', 'Convertirlo en proyecto', 'De Plasencia a Astorga hay 1.900 millones de distancia. Se empieza por un plano.', OB(['plasencia', 'bejar', 'salamanca', 'zamora', ['Benavente', -5.678, 42.003, 6], 'astorga'], { hasta: 'proyecto', coste: 18, que: 'un tramo de la Ruta de la Plata, al menos en proyecto' }), 14, { c: 40, s: 4 }, { s: -2 }),
      op('zamora', 'Coser Salamanca y Zamora', 'Sesenta kilómetros. Hoy, el tren da un rodeo que da apuro contar.', S('salamanca', 'zamora', 3, { mas: 1, tope: 10 }), 12, { c: 25, s: 2, p: ['zamora', 1.05] }, { s: -1 }),
      no('Otra prórroga', 'Y van… hemos dejado de contar.', { s: -2, m: 5 }),
    ]),

  H('eclipse-26', '2026-04', '2026-06', 'burgos', 'Dos minutos de noche', 'ciencia', 'Agrupaciones astronómicas del norte',
    'El 12 de agosto de 2026, a la hora de la cena, la Luna tapará el Sol desde A Coruña hasta València: el primer eclipse total que se ve en la Península en más de un siglo. Burgos y León estarán en mitad de la sombra. Vendrá todo el mundo, el mismo día, con gafas de cartón. Y luego querrá volver a casa.', [
      op('burgos', 'Trenes para la sombra: Burgos', 'Llenos de ida y, lo difícil, llenos de vuelta.', P('burgos', 0, { mas: 4, f1: '2026-08', f2: '2026-08' }), 4, { c: 25, s: 3 }, { s: -2 }, { d: { L: 1.02 }, m: 3 }),
      op('leon', 'Trenes para la sombra: León', 'Con la catedral a oscuras a las ocho y media de la tarde.', P('leon', 0, { mas: 4, f1: '2026-08', f2: '2026-08' }), 4, { c: 25, s: 3 }, { s: -2 }, { d: { L: 1.02 }, m: 3 }),
      no('Se ve también por la tele', 'Por la tele también se ve gente en Burgos.', { s: -1, m: 3 }),
    ], { urge: true, w: 2, ok: 'Dos minutos de silencio en los andenes. Luego, aplausos. Nadie sabe muy bien a quién, pero el tren salió a su hora.' }),

  H('algeciras', '2026-05', '2027-03', 'algeciras', 'El puerto y la vía de los ingleses', 'puerto', 'Operadores del puerto de Algeciras',
    c => `Uno de los mayores puertos de Europa sale al mundo por una vía única de 1892 que sube a Ronda a su aire. En mayo de 2026 se ${c.ya('2026-05-31') ? 'licitó' : 'licita'} la catenaria entre Ronda y Algeciras: 34 meses de plazo. En ese tiempo nos entran más barcos que días tiene un siglo. Id adelantando trenes.`, [
      op('carga', 'Trenes de contenedores', 'Pocos, pesados y bastante más limpios que una fila de camiones.', P('algeciras', 2, { prod: 'Mercancías', mas: 1, desdeCero: true, tope: 14 }), 10, { c: 35, d: { M: 1.06 } }, { s: -1 }),
      op('cable', 'Meter prisa a la catenaria', 'Ronda no se asusta: ya tiene un puente que da vértigo.', OB(['ronda', 'algeciras'], { tipo: 'electrificacion', coste: 60, que: 'la electrificación Ronda–Algeciras con las máquinas dentro' }), 16, { c: 60, d: { M: 1.04 } }, { s: -1 }),
      op('gente', 'Acordarse de los viajeros', 'Es de las líneas más bonitas de Europa. Tiene sitio de sobra, por desgracia.', S('algeciras', 'ronda', 5, { mas: 2, max: 120, tope: 14 }), 9, { c: 18, s: 2, p: ['ronda', 1.06] }, { s: -1 }),
    ]),

  H('santander', '2026-05', '2027-12', 'santander', 'A Santander, y no de paso', 'alcaldia', 'Cámara de los que veranean en su casa',
    'Hay cinco tramos en obras entre Palencia y Alar del Rey: 78 kilómetros de alta velocidad que terminan donde empieza lo difícil. Hasta que lleguen, más de cuatro horas a Madrid para hacer 460 kilómetros. En cuatro horas y pico se cuece un cocido montañés, y sabemos a qué dedicarlas.', [
      op('trenes', 'Más trenes a Madrid', 'Mejor cuatro horas a menudo que cuatro horas de vez en cuando.', S('madrid', 'santander', 5, { mas: 1, max: 270, tope: 12 }), 10, { c: 30, d: { L: 1.02 }, p: ['santander', 1.05] }, { s: -1 }),
      op('obra', 'Empujar hasta Alar y más allá', 'Reinosa está cerca. La cordillera, también.', OB(['palencia', 'alar', 'reinosa', 'santander'], { coste: 110, que: 'la alta velocidad Palencia–Cantabria con las máquinas dentro' }), 20, { c: 80, s: 2 }, { s: -2 }),
      op('reinosa', 'El tren de los valles', 'Reinosa y Santander, que también es Cantabria.', S('santander', 'reinosa', 0, { mas: 2, max: 110 }), 8, { c: 15, s: 1, p: ['reinosa', 1.07] }, { s: -1 }),
    ]),

  H('navarra', '2026-07', '2027-12', 'pamplona', 'Pamplona, fin de trayecto', 'empresa', 'Mesa del tren de Navarra',
    c => `La plataforma entre Castejón y Campanas está hecha o en obras, y en julio de 2026 se ${c.ya('2026-07-31') ? 'adjudicó' : 'adjudica'} el proyecto para entrar en Pamplona con estación nueva. Son buenas noticias, de las que se cuentan en futuro. En presente, a Zaragoza se tardan casi dos horas. El encierro dura tres minutos y también corta la circulación.`, [
      op('zaragoza', 'Pamplona–Zaragoza de verdad', 'La puerta del AVE, del Ebro y del Mediterráneo.', S('pamplona', 'zaragoza', 6, { mas: 2, max: 125, tope: 14 }), 9, { c: 24, d: { R: 1.03 }, p: ['pamplona', 1.05] }, { s: -1 }),
      op('madrid', 'Reforzar Madrid', 'Tres horas largas. Bien llevadas.', S('madrid', 'pamplona', 5, { mas: 1, max: 205, tope: 12 }), 9, { c: 28, d: { L: 1.02 } }, { s: -1 }),
      op('obra', 'Acabar la entrada', 'Lo caro de una línea son los últimos cinco kilómetros.', OB(['pamplona', ['Castejón', -1.69, 42.17, 6]], { coste: 100, que: 'la alta velocidad Castejón–Pamplona con las máquinas dentro' }), 20, { c: 75, s: 2 }, { s: -2 }),
    ]),

  H('almeria', '2026-09', '2028-06', 'almeria', 'Almería, próxima estación', 'campo', 'Cooperativas del poniente almeriense',
    'La integración de las vías en Almería se acaba y la línea a Murcia sigue avanzando, con 2027 en los carteles y 2029 en los corrillos. Hoy a Madrid se tardan más de seis horas. Un tomate nuestro llega antes a Róterdam, y sin tarjeta dorada.', [
      op('madrid', 'Más trenes a Madrid ya', 'Seis horas son seis horas, pero al menos que haya a qué hora elegirlas.', S('madrid', 'almeria', 3, { mas: 1, max: 400, tope: 8 }), 10, { c: 28, s: 2, p: ['almeria', 1.06] }, { s: -2 }),
      op('obra', 'Rematar Murcia–Almería', 'Vía, catenaria, señales. Lo aburrido, que es lo que la abre.', OB(['murcia', 'lorca', 'almeria'], { coste: 100, que: 'la línea Murcia–Almería con las máquinas dentro' }), 20, { c: 80, s: 2 }, { s: -2 }),
      op('granada', 'Mirar también a Granada', 'Dos capitales vecinas a las que separa un desierto de película.', S('almeria', 'granada', 0, { mas: 2, max: 190 }), 9, { c: 20, d: { R: 1.03 } }, { s: -1 }),
    ]),

  H('imagen', '2026-10', '2027-01', 'madrid', 'Cambiar de camisa', 'despacho', 'Departamento de imagen de ten fe',
    c => `${c.ya('2027-01-01') ? 'Desde el 1 de enero de 2027 estrenamos' : 'El 1 de enero de 2027 estrenamos'} imagen: colores, letras y uniformes. La presentación tiene 140 diapositivas y la palabra «experiencia» en 90. En los talleres preguntan cuánta pintura hace falta, y en los andenes, si los trenes serán los mismos. Son dos buenas preguntas.`, [
      op('todo', 'Pintarlo todo de una vez', 'El día 1 estará impecable. La caja, menos.', { t: 'material', sube: 5 }, 9, { c: 35, d: { L: 1.03, C: 1.02 }, x: 'librea-conmemorativa' }, { s: -1 }, { c: -25, s: 2, m: 6 }),
      op('hechos', 'Que la marca la hagan los trenes', 'Primero la hora, luego el logotipo.', PU(91, { meses: 3 }), 8, { c: 40, s: 3 }, { s: -2 }),
      sin('poco', 'Pintar lo que pase por el taller', 'Durante años convivirán dos compañías en el mismo andén. Los aficionados, encantados.', { c: -6, s: -1, m: 4 }),
    ], { pronto: true, w: 3, ok: 'Una señora de Aranjuez resume el cambio de imagen: «Ah, pues llega antes». El departamento lo pone en la diapositiva 141.' }),

  H('corredor', '2026-11', '2027-12', 'castello', 'El corredor que corre poco', 'empresa', 'Exportadores del arco mediterráneo',
    'El cambio de ancho entre Castelló y Tarragona se espera para 2027: por primera vez se quitará el ibérico y quedará solo el europeo. València y Barcelona, la tercera y la segunda ciudad del país, llevan toda la vida viéndose a través de una vía única. Es momento de presentarlas.', [
      op('viajeros', 'València–Barcelona como toca', 'Menos de tres horas y con sitio.', S('valencia', 'barcelona', 9, { mas: 2, max: 185, tope: 24 }), 10, { c: 40, d: { L: 1.03 } }, { s: -1 }),
      op('carga', 'Las naranjas, en tren', 'Azulejo, coche y cítrico hacia la frontera.', S('valencia', 'barcelona', 3, { prod: 'Mercancías', mas: 1, tope: 20 }), 10, { c: 40, d: { M: 1.06 } }, { s: -1 }),
      op('tarragona', 'Cuidar los regionales', 'Que el corredor no pase por encima de quien vive en él.', S('barcelona', 'tarragona', 0, { mas: 4, prod: 'Regional' }), 9, { c: 22, s: 2, d: { R: 1.03 } }, { s: -1 }),
    ]),

  H('xacobeo', '2026-12', '2027-04', 'santiago', 'Año Santo, tren lleno', 'camino', 'Albergues del Camino Francés',
    c => `La Puerta Santa se ${c.ya('2026-12-31') ? 'abrió' : 'abre'} el 31 de diciembre de 2026 y en 2027 el 25 de julio cae en domingo: es Año Santo. Se esperan más de medio millón de peregrinos. Llegan a pie, sí, pero nadie se vuelve a pie. Y la mitad empieza en Sarria, adonde también hay que llegar.`, [
      op('santiago', 'El tren de vuelta: Santiago', 'Reforzar julio, que es cuando se junta el cansancio.', P('santiago', 0, { mas: 5, f1: '2027-07', f2: '2027-07' }), 9, { c: 30, s: 3, x: 'sello-camino' }, { s: -2 }),
      op('sarria', 'El tren de ida: Sarria', 'Trenes a una villa pequeña que en julio tiene cola para desayunar.', P('sarria', 0, { mas: 2, f1: '2027-06', f2: '2027-08', meses: 2 }), 9, { c: 20, s: 2, p: ['sarria', 1.1] }, { s: -1 }),
      no('Caminar es sano', 'Lo es. Volver en taxi desde Santiago, menos.', { s: -1 }),
    ], { w: 2 }),

  H('rodalies-trenes', '2027-01', '2027-08', 'mataro', 'Los trenes nuevos huelen a nuevo', 'viajeros', 'Viajeros de la R1',
    'Los primeros trenes nuevos de Retardies salen a probar por la vía en 2027. Son 72 y caben hasta un 20 % más de personas, que calculadas a las ocho de la mañana son muchas. Los hemos visto pasar vacíos por el Maresme. Ha sido bonito y cruel.', [
      op('flota', 'Poner la flota al día', 'Entran los nuevos, se jubilan los que ya pedían silla.', { t: 'material', sube: 7 }, 14, { c: 40, s: 3, d: { C: 1.03 } }, { s: -2 }),
      op('maresme', 'Estrenarlos con más trenes', 'De Barcelona a Mataró, y llenos no: cómodos.', S('barcelona', 'mataro', 0, { mas: 6, max: 65 }), 10, { c: 28, d: { C: 1.03 } }, { s: -1 }),
      no('Enseñarlos en una feria', 'En la feria no llueve ni es lunes.', { s: -1 }),
    ]),

  H('cartagena', '2027-02', '2028-08', 'cartagena', 'Tres mil años de puerto y un tren', 'alcaldia', 'Mesa del tren de Cartagena',
    'Los cartagineses llegaron por mar y vista la alternativa no nos extraña. Las obras para traer la alta velocidad desde Murcia van tramo a tramo. Entre tanto hay 65 kilómetros hasta Murcia y muchísima gente que los hace dos veces al día.', [
      op('murcia', 'Un cercano a Murcia', 'Universidades, hospital y astilleros.', S('cartagena', 'murcia', 8, { mas: 3, max: 65, tope: 22 }), 9, { c: 22, s: 2, d: { R: 1.03 }, p: ['cartagena', 1.05] }, { s: -1 }),
      op('madrid', 'Trenes a Madrid', 'Con el puerto a la espalda y el Mar Menor de lejos.', S('madrid', 'cartagena', 4, { mas: 1, max: 270, tope: 10 }), 10, { c: 28, d: { L: 1.02 }, p: ['cartagena', 1.05] }, { s: -1 }),
      op('obra', 'Alta velocidad hasta el puerto', 'Los últimos tramos, que son los que cuentan.', OB(['murcia', 'cartagena'], { coste: 90 }), 20, { c: 70, s: 2 }, { s: -2 }),
    ]),

  H('jaen', '2027-03', '2028-12', 'jaen', 'Sesenta millones de olivos', 'campo', 'Aceituneros y opositores de Jaén',
    'Sesenta millones de olivos y cuatro trenes al día a Madrid, que tardan más de cuatro horas. El AVE pasa por Córdoba, a cien kilómetros, y se le oye. No pedimos que pare en cada olivo. En uno, por escoger.', [
      op('madrid', 'Bajar de cuatro horas y cuarto', 'O, si no se puede, que haya más donde elegir.', S('madrid', 'jaen', 5, { mas: 1, max: 255, tope: 10 }), 10, { c: 24, s: 2, p: ['jaen', 1.07] }, { s: -2 }),
      op('cordoba', 'Enlazar con el AVE en Córdoba', 'Llegar al AVE también es llegar.', S('jaen', 'cordoba', 5, { mas: 2, max: 125, tope: 14 }), 9, { c: 20, d: { R: 1.03 }, p: ['jaen', 1.05] }, { s: -1 }),
      no('Mandar una cesta de Navidad', 'Con aceite. De Jaén. Te lo devuelven con una nota.', { s: -1, p: ['jaen', 0.96] }),
    ]),

  H('eclipse-27', '2027-04', '2027-06', 'cadiz', 'El Sol se pone a las once de la mañana', 'ciencia', 'Observatorio aficionado del Estrecho',
    'El 2 de agosto de 2027, a media mañana, se apaga el Sol en Cádiz durante casi tres minutos y en Málaga algo menos de dos. Playa, agosto, buen tiempo casi asegurado y medio país mirando arriba a la vez. Del eclipse del año pasado aprendimos una cosa: lo difícil no es llegar, es volver.', [
      op('cadiz', 'Trenes a Cádiz', 'Tres minutos de noche y luego, pescaíto.', P('cadiz', 0, { mas: 5, f1: '2027-08', f2: '2027-08' }), 5, { c: 28, s: 3 }, { s: -2 }, { d: { L: 1.02 }, m: 3 }),
      op('malaga', 'Trenes a Málaga', 'Menos sombra y más andenes.', P('malaga', 0, { mas: 6, f1: '2027-08', f2: '2027-08' }), 5, { c: 28, s: 3 }, { s: -2 }, { d: { L: 1.02 }, m: 3 }),
      no('Repartir gafas y rezar', 'Las gafas, bien. Lo otro, a oscuras.', { c: -1, s: -1, m: 3 }),
    ], { urge: true, w: 2 }),

  H('y-vasca', '2027-06', '2029-12', 'bilbao', 'La Y griega', 'empresa', 'Foro del eje atlántico',
    'Las obras de la Y vasca empezaron en 2006 y el horizonte es 2030. Hay niños que han hecho con ella todos los trabajos del colegio. Une Vitoria, Bilbao y Donostia, tres ciudades que se llevan bien por separado. Falta poco, dicen. Lo decían también en segundo de primaria.', [
      op('obra', 'Echar el resto', 'Bergara, catenaria y entradas a las ciudades.', OB(['vitoria', 'bilbao', 'donostia'], { coste: 120, que: 'la Y vasca con las máquinas dentro' }), 20, { c: 90, d: { L: 1.03 } }, { s: -2 }),
      op('madrid', 'Más trenes por la vía de siempre', 'Orduña es preciosa. Se ve despacio.', S('madrid', 'bilbao', 4, { mas: 1, max: 315, tope: 12 }), 10, { c: 28, d: { L: 1.02 }, p: ['bilbao', 1.03] }, { s: -1 }),
      op('irun', 'Vitoria–Donostia a menudo', 'La letra que hoy ya existe, aunque dé curvas.', S('vitoria', 'donostia', 0, { mas: 3, max: 130 }), 9, { c: 20, d: { R: 1.03 } }, { s: -1 }),
    ]),

  H('segunda-fase', '2027-09', '2028-12', 'ourense', 'Llaman a la puerta del norte', 'despacho', 'Jefatura comercial de ten fe',
    'La competencia mira ahora a Galicia, Asturias y Cantabria: los horarios están sobre la mesa y hay quien ya se ha sentado. El cambio de ancho les da pereza, y ese es nuestro foso con cocodrilos. Los fosos se secan. ¿Qué hacemos mientras quede agua?', [
      op('ourense', 'Ocupar el sitio', 'Más trenes a Ourense y a Galicia antes que nadie.', S('madrid', 'ourense', 0, { mas: 3, max: 165 }), 10, { c: 40, d: { L: 1.03 } }, { d: { L: 0.98 } }),
      op('hora', 'Ser difíciles de mejorar', 'Puntualidad de relojero en el noroeste.', PU(94, { en: 'ourense' }), 9, { c: 35, s: 2 }, { d: { L: 0.98 } }),
      no('Alquilarles los cocodrilos', 'Son buenos clientes. Y luego, mejores rivales.', { c: 15, d: { L: 0.96 }, m: 10 }),
    ]),

  H('anillo', '2027-09', '2027-11', 'valencia', 'Un anillo sobre el mar', 'ciencia', 'Observadores de la Albufera',
    'Tercer eclipse en año y medio, y último en mucho tiempo: el 26 de enero de 2028, con el Sol ya a ras de horizonte, València verá durante unos siete minutos un anillo de fuego. Es miércoles, por la tarde, en invierno. Vendrá menos gente que en agosto. Que venga bien.', [
      op('valencia', 'Reforzar la tarde de València', 'Cercanías a la playa en enero: hay días para todo.', P('valencia', 0, { mas: 5, f1: '2028-01', f2: '2028-01' }), 4, { c: 22, s: 2 }, { s: -1 }),
      op('cordoba', 'Reforzar Córdoba', 'Casi en el centro de la sombra, y con la Mezquita delante.', P('cordoba', 0, { mas: 4, f1: '2028-01', f2: '2028-01' }), 4, { c: 22, s: 2 }, { s: -1 }),
      no('Ya vimos los otros dos', 'Como quien ya ha visto el mar.', {}),
    ], { urge: true }),

  H('talavera', '2028-01', '2029-12', 'talavera', 'Un AVE con azulejos', 'alcaldia', 'Alfareros y otros impacientes de Talavera',
    'La alta velocidad a Extremadura tiene que cruzar la provincia de Toledo, y a eso se le han dado casi tantas vueltas como a un torno. Talavera tiene ochenta mil habitantes y una vía de las de antes. Hemos cocido ya los azulejos de la estación. Están embalados. Desde hace tiempo.', [
      op('madrid', 'Más trenes con Madrid', 'Una hora y pico que cunde.', S('madrid', 'talavera', 7, { mas: 2, max: 110, tope: 18 }), 9, { c: 22, s: 2, d: { R: 1.03 }, p: ['talavera', 1.06] }, { s: -1 }),
      op('obra', 'Abrir la zanja', 'Madrid–Talavera–Plasencia, por donde diga el papel.', OB(['madrid', 'toledo', 'talavera', 'plasencia'], { coste: 120, que: 'la alta velocidad por Talavera con las máquinas dentro' }), 20, { c: 90, s: 3 }, { s: -2 }),
      no('Pedir otro informe', 'El informe lleva una portada de cerámica. Es lo único terminado.', { s: -2, m: 5 }),
    ]),

  H('canfranc-100', '2028-02', '2028-05', 'canfranc', 'Cien años en mitad de la nada', 'cultura', 'Comisión del centenario de Canfranc',
    'El 18 de julio de 1928 se inauguró en un valle del Pirineo una estación de 241 metros para un tren que casi no tuvo quien lo cogiera. Ha sido frontera, escondite, ruina y hotel. En julio cumple cien años. Lo único que le falta en la fiesta son trenes.', [
      op('fiesta', 'Llenarle el andén', 'Que en julio haya más trenes que discursos.', P('canfranc', 4, { mas: 2, f1: '2028-07', f2: '2028-07' }), 6, { c: 25, s: 3, x: 'placa-canfranc', p: ['canfranc', 1.12] }, { s: -2 }),
      op('casa', 'Arreglarle la casa', 'Que quien llegue quiera volver.', SA('canfranc', 9), 7, { c: 18, s: 2, x: 'placa-canfranc' }, { s: -1 }),
      no('Mandar una corona de flores', 'Se la han tomado por donde no era.', { s: -1 }),
    ], { urge: true, w: 2 }),

  H('somport', '2029-03', '2031-06', 'huesca', 'Al otro lado no hay nadie', 'empresa', 'Plataforma logística del Ebro',
    'El tren internacional por el Somport dejó de pasar el 27 de marzo de 1970, cuando un mercancías se llevó por delante un puente en el lado francés. Desde entonces a este lado hay vía y al otro, planes: 2032, luego 2035. Si esperamos a que esté el túnel para tener trenes, tendremos un túnel.', [
      op('carga', 'Mercancías a pie de puerto', 'Que cuando abran encuentren cola.', P('huesca', 1, { prod: 'Mercancías', mas: 1, desdeCero: true, tope: 8 }), 12, { c: 30, d: { M: 1.05 } }, { s: -1, m: 3 }),
      op('obra', 'Llegar primero a la frontera', 'Poner al día la vía hasta la boca del túnel.', OB(['huesca', ['Jaca', -0.55, 42.575, 5], 'canfranc'], { coste: 70, que: 'la línea Huesca–Canfranc con las máquinas dentro' }), 18, { c: 60, s: 2, p: ['canfranc', 1.08] }, { s: -1 }),
      no('Esperar a Francia', 'Con un libro. Gordo.', {}),
    ]),

  H('mundial', '2029-12', '2030-04', 'madrid', 'Un país lleno de bufandas', 'deporte', 'Comité de movilidad del Mundial',
    'Entre junio y julio de 2030 se juega el Mundial en España, Portugal y Marruecos. Son miles de personas que no conocen el país, que no saben qué es una Media Distancia y que tienen que estar en otra ciudad en tres días. El árbitro añade cuatro minutos. Tú no puedes.', [
      op('trenes', 'Más trenes de largo recorrido', 'Durante el campeonato y con la afición cantando en el coche cinco.', RE('Larga distancia', 0.07, { mas: 6, f1: '2030-06', f2: '2030-07' }), 8, { c: 80, s: 3, d: { L: 1.03 } }, { s: -3 }),
      op('hora', 'Llegar antes del himno', 'Los mismos trenes, sin un fallo.', PU(93, { prod: 'Larga distancia', meses: 2, f1: '2030-06', f2: '2030-07' }), 8, { c: 60, s: 3 }, { s: -2 }),
      no('Aprender a decir «lo siento» en doce idiomas', 'En finés suena casi bien.', { s: -2 }),
    ], { urge: true, w: 3 }),

  H('lisboa', '2030-07', '2031-12', 'badajoz', 'Dos capitales de espaldas', 'despacho', 'Oficina ibérica del ferrocarril',
    'Madrid y Lisboa, dos capitales vecinas, se quedaron sin tren directo en 2020. El plan europeo hablaba de cinco horas para 2030 y tres para 2034. En la frontera del Caia hay cigüeñas que hacen el viaje sin transbordo. Badajoz se ofrece de puente, como lleva haciendo desde los romanos.', [
      op('puente', 'Hacer de Badajoz una puerta', 'Más trenes hasta la raya. El resto lo ponen al otro lado.', S('madrid', 'badajoz', 5, { mas: 2, max: 260, tope: 14 }), 10, { c: 45, s: 2, d: { L: 1.03 }, p: ['badajoz', 1.07] }, { s: -1 }),
      op('obra', 'Quitar los años que sobran', 'Obra nueva entre Madrid y Plasencia.', OB(['madrid', 'toledo', 'talavera', 'plasencia'], { coste: 130, que: 'la alta velocidad Madrid–Plasencia con las máquinas dentro' }), 20, { c: 100, s: 2 }, { s: -2 }),
      no('Saludar con la mano', 'Desde el lado de acá. Devuelven el saludo.', { s: -1 }),
    ]),

  H('oporto', '2031-01', '2033-06', 'vigo', 'El Celta, pero deprisa', 'empresa', 'Eurociudades del Miño',
    'El tren de Vigo a Oporto tarda unas dos horas y veinte minutos para 150 kilómetros. En el Miño hay más vida entre las dos orillas que en muchas provincias enteras. Portugal ha puesto la línea nueva entre sus prioridades. Sería una pena que llegara a Tui y se encontrara un jardín.', [
      op('obra', 'Salir a su encuentro', 'Vigo–Tui, con salida al sur.', OB(['vigo', 'tui'], { coste: 110 }), 20, { c: 90, d: { L: 1.03 } }, { s: -2 }),
      op('tui', 'Trenes a la raya', 'Cercano y transfronterizo, que no es lo mismo que pequeño.', S('vigo', 'tui', 4, { mas: 2, max: 65, tope: 14 }), 9, { c: 20, s: 2, p: ['tui', 1.08] }, { s: -1 }),
      no('Seguir con el tren turístico', 'No es turístico. Es que va así.', { s: -1 }),
    ]),

  H('sagrera', '2031-06', '2033-06', 'sagrera', 'La estación de las tres generaciones', 'vecinos', 'Vecinos con vistas a La Sagrera',
    'Cuando empezaron, el balcón daba a un descampado. Luego a un agujero, luego a una losa y ahora a una cosa que se parece bastante a una estación. Abrirá, dicen, por estos años. Mi abuelo la dibujaba con vapor. No vamos a exigir nada: solo queremos ver bajarse a alguien.', [
      op('abrir', 'Que paren trenes', 'Retardies primero. Los de colores bonitos, después.', P('sagrera', 20, { mas: 10, nueva: true, tope: 120 }), 16, { c: 60, s: 3, d: { C: 1.03 } }, { s: -2 }),
      op('ampliar', 'Rematar el edificio', 'Lo que falta es lo que se ve.', { t: 'obra', lugares: ['sagrera'], basta: 1, tipo: 'estacion', coste: 110, que: 'la estación de La Sagrera con las máquinas dentro' }, 18, { c: 80, d: { L: 1.02 } }, { s: -2 }),
      no('Organizar visitas guiadas', 'A la losa. Tienen buena acogida.', { s: -1 }),
    ]),

  H('xacobeo-32', '2031-12', '2032-05', 'santiago', 'Otro Año Santo, otras ampollas', 'camino', 'Albergues del Camino Portugués',
    'En 2032 el 25 de julio vuelve a caer en domingo: segundo Año Santo de la década y no habrá otro hasta 2038. En el de 2027 se durmió hasta en la sala de espera. Con cariño, pero en el suelo. ¿Ensayamos algo mejor?', [
      op('santiago', 'Que nadie duerma en la estación', 'Trenes de vuelta hasta que se acaben los peregrinos.', P('santiago', 0, { mas: 6, f1: '2032-07', f2: '2032-07' }), 9, { c: 35, s: 3, x: 'sello-camino' }, { s: -2 }),
      op('eje', 'Reforzar el eje atlántico', 'Tui, Pontevedra, Padrón: medio camino va por al lado de la vía.', S('vigo', 'santiago', 0, { mas: 4, max: 90, f1: '2032-07', f2: '2032-07' }), 9, { c: 28, d: { R: 1.03 } }, { s: -1 }),
      no('Colchonetas', 'Con el logotipo. Hay precedentes.', { c: -2, s: -1 }),
    ], { w: 1.5 }),

  H('ave-40', '2032-01', '2032-03', 'cordoba', 'Cuarenta años de alta velocidad', 'memoria', 'Peña de jubilados del taller de La Sagra',
    'Otra vez nosotros. El 21 de abril de 2032 el AVE a Sevilla cumple cuarenta. Los trenes del primer día siguen, algunos, en danza, con más kilómetros que la Luna de ida y vuelta varias veces. Nos queda menos cuerda que a ellos. Hacednos el favor de siempre: que llegue a su hora.', [
      op('hora', 'El favor de siempre', 'Ya sabes cómo se celebran aquí las cosas.', PU(95, { a: 'madrid', b: 'sevilla', meses: 2 }), 7, { c: 30, s: 3, x: 'tren-historico' }, { s: -1 }),
      op('cordoba', 'Que lo note Córdoba', 'La parada de en medio, que nunca sale en los aniversarios.', S('madrid', 'cordoba', 0, { mas: 2, max: 130 }), 8, { c: 28, d: { L: 1.02 }, p: ['cordoba', 1.04] }, { s: -1 }),
      no('Otra placa', 'Van a tener que ampliar la pared.', { c: -1 }),
    ], { urge: true }),

  H('habana-200', '2037-06', '2037-10', 'madrid', 'El primer tren español no salió de España', 'cultura', 'Biblioteca del ferrocarril',
    'El 19 de noviembre de 1837 echó a andar el tren de La Habana a Bejucal, en la Cuba española: once años antes que el de Barcelona a Mataró. Hacía falta para llevar azúcar. Doscientos años después quisiéramos recordarlo entero, también a quienes tendieron aquella vía sin haberlo elegido.', [
      op('viaje', 'Un tren histórico y puntual', 'Con la exposición a bordo y el reglamento de 1837 en la mesa.', PU(93, { meses: 2 }), 7, { c: 25, s: 3, x: 'tren-historico' }, { s: -1 }),
      op('carga', 'Recordarlo como nació: cargando', 'Más mercancías. Era un tren de trabajo.', RE('Mercancías', 0.08, { mas: 2 }), 9, { c: 30, d: { M: 1.04 } }, { s: -1 }),
      no('Una nota al pie', 'La biblioteca la redacta. Larga.', {}),
    ], { urge: true }),

  H('mataro-200', '2048-06', '2048-09', 'mataro', 'Doscientos años esperando en Mataró', 'memoria', 'Bisnietos de los amigos del ferrocarril del Maresme',
    'El 28 de octubre de 2048 se cumplen doscientos años del primer tren de la Península. Hemos encontrado una carta de nuestros bisabuelos pidiendo «empatar con 1848». No sabemos qué se les contestó. ¿Cómo va el marcador?', [
      op('ganar', 'Ganar por fin a 1848', 'Dos meses perfectos en la línea que lo empezó todo.', PU(95, { a: 'barcelona', b: 'mataro', meses: 2 }), 7, { c: 40, s: 4, x: 'tren-historico' }, { s: -1 }),
      op('trenes', 'Regalarles trenes', 'Doscientos años y sigue haciendo falta uno más a las ocho.', S('barcelona', 'mataro', 0, { mas: 8, max: 65 }), 8, { c: 35, d: { C: 1.03 } }, { s: -1 }),
      no('Contestar a la carta', 'Con letra bonita. Dentro de cien años la leerá alguien.', {}),
    ], { urge: true, w: 3 }),
];

// ------------------------------------------------------------------ encargos nacidos de la partida
// Cada plantilla mira la foto y devuelve candidatos { k: clave única, w: peso, lugar, …datos }; `hacer` escribe el
// encargo con sus nombres y sus números, o devuelve null si mirándolo de cerca no procede. Una pareja plantilla-clave no se
// repite jamás en una partida. `barata`: tiene salida sin comprar trenes, así que vale para cuando no hay un euro.

/** Mes en que cae el día que va `dias` después (o antes) del Domingo de Pascua más próximo desde el mes `hoy`. */
function mesDePascua(hoy, dias) {
  for (let a = Math.floor(hoy / 12); ; a++) {
    const g = a % 19, c = Math.floor(a / 100), h = (c - (c >> 2) - Math.floor((8 * c + 13) / 25) + 19 * g + 15) % 30, i = h - (h > 27 ? 1 : 0), j = (a + (a >> 2) + i + 2 - c + (c >> 2)) % 7;
    const f = new Date(Date.UTC(a, 2, 28 + i - j + dias)), n = a * 12 + f.getUTCMonth();
    if (n >= hoy) return n;
  }
}
const FIESTAS = [ // [clave, mes 1-12 (o días desde el Domingo de Pascua si es móvil: ver MOVILES), sitio, qué, detalle]
  ['fallas', 3, 'valencia', 'las Fallas', 'Del 15 al 19 de marzo, con la ciudad cortada al tráfico y el metro cantando el himno.'],
  ['carnaval', -50, 'cadiz', 'el Carnaval', 'Media provincia baja disfrazada. El revisor, también, pero él va de uniforme.'],
  ['magdalena', -28, 'castello', 'la Magdalena', 'Gaiatas, romería y cañas de vuelta en el tren.'],
  ['abril', 16, 'sevilla', 'la Feria', 'Vuelven de madrugada, contentos, y con los volantes ocupando dos asientos.'],
  ['caballo', 5, 'jerez', 'la Feria del Caballo', 'El caballo va en remolque. La gente, preferiblemente, no.'],
  ['patios', 5, 'cordoba', 'los Patios', 'Todo el mundo quiere entrar en la misma casa a la misma hora.'],
  ['hogueras', 6, 'alicante', 'las Hogueras', 'La noche de San Juan no hay quien aparque. Ni quien lo intente.'],
  ['vaquilla', 7, 'teruel', 'la Vaquilla del Ángel', 'Se multiplica la ciudad por varias veces y se reza por el agua fría.'],
  ['sanfermin', 7, 'pamplona', 'los Sanfermines', 'Del 6 al 14 de julio, un millón de pañuelos y ningún sitio para dormir.'],
  ['aste', 8, 'bilbao', 'la Aste Nagusia', 'Nueve días en agosto. El último tren sale siempre demasiado pronto.'],
  ['malaga', 8, 'malaga', 'la Feria de Agosto', 'De día en el centro y de noche en el Real. En ninguno cabe un coche.'],
  ['sonido', 8, 'aranda', 'el festival de música', 'Miles de personas con tienda de campaña y muchísimo optimismo.'],
  ['tomate', 8, ['Buñol', -0.79, 39.418, 6], 'la Tomatina', 'El último miércoles de agosto. Recomendamos asientos lavables.'],
  ['sella', 8, ['Ribadesella', -5.06, 43.46, 5], 'el Descenso del Sella', 'Un millar de piraguas y un tren que las sigue por la orilla. Es así desde hace décadas y no pensamos explicarlo.'],
  ['albacete', 9, 'albacete', 'la Feria', 'Del 7 al 17 de septiembre. Cuentan los días desde el 18.'],
  ['mateo', 9, 'logrono', 'San Mateo', 'Se pisa la uva, se cata el resultado y nadie coge el coche.'],
  ['pilar', 10, 'zaragoza', 'el Pilar', 'Una montaña de flores que no se hace sola: hay que traer a la gente que las trae.'],
  ['froilan', 10, 'lugo', 'San Froilán', 'Pulpo en caseta. No admite discusión ni reserva.'],
  ['semana', -3, 'zamora', 'la Semana Santa', 'Una ciudad en silencio con las aceras llenas. Se agradecen trenes discretos.'],
  ['magosto', 11, 'ourense', 'el Magosto', 'Castañas, vino nuevo y monte. La vuelta, sentados.'],
  ['tamborrada', 1, 'donostia', 'la Tamborrada', 'El 20 de enero, veinticuatro horas de tambor. Los de ida van nerviosos y los de vuelta, sordos.'],
];
const MOVILES = new Set(['carnaval', 'magdalena', 'abril', 'semana']);
const INDUSTRIA = [
  ['martorell', ['Martorell', 1.925, 41.48, 6], 'coches', 'los coches'], ['almussafes', ['Almussafes', -0.40, 39.29, 6], 'piezas de automóvil', 'las piezas'],
  ['figueruelas', ['Grisén-Figueruelas', -1.17, 41.75, 8], 'coches', 'los coches'], ['vigo', 'vigo', 'coches y conservas', 'todo eso'],
  ['palencia', 'palencia', 'coches y galletas', 'todo eso'], ['sagunt', 'sagunt', 'bobinas de acero', 'las bobinas'],
  ['aviles', ['Avilés', -5.922, 43.556, 6], 'chapa y zinc', 'la chapa'], ['puertollano', 'puertollano', 'productos químicos', 'las cisternas'],
  ['miranda', 'miranda', 'productos químicos', 'las cisternas'], ['azuqueca', ['Azuqueca de Henares', -3.268, 40.563, 5], 'vidrio', 'el vidrio'],
  ['tarragona', 'tarragona', 'plástico en granza', 'la granza'], ['huelva', 'huelva', 'concentrado de cobre', 'el cobre'],
  ['cartagena', 'cartagena', 'combustible y plásticos', 'todo eso'], ['monzon', ['Monzón', 0.192, 41.91, 6], 'productos químicos y pienso', 'las cisternas'],
  ['reinosa', 'reinosa', 'acero forjado', 'el acero'], ['aranda', 'aranda', 'neumáticos y leche', 'los palés'],
  ['linares', ['Linares-Baeza', -3.60, 38.07, 8], 'aceite y piezas metálicas', 'los palés'], ['burgos', 'burgos', 'neumáticos y morcilla', 'los palés'],
  ['valladolid', 'valladolid', 'coches y furgonetas', 'los coches'], ['zaragoza', 'zaragoza', 'ropa, coches y lavavajillas', 'todo eso'],
  ['santander', 'santander', 'acero y cable', 'todo eso'], ['gijon', 'gijon', 'acero y cemento', 'todo eso'],
];
const VINOS = [ // [clave, sitio, vino]
  ['haro', ['Haro', -2.846, 42.585, 5], 'rioja'], ['jerez', 'jerez', 'jerez'], ['valdepenas', ['Valdepeñas', -3.385, 38.76, 5], 'valdepeñas'],
  ['requena', ['Requena', -1.10, 39.487, 6], 'bobal'], ['penedes', ['Vilafranca del Penedès', 1.70, 41.346, 5], 'cava'], ['logrono', 'logrono', 'rioja'],
  ['carinena', ['Cariñena', -1.22, 41.34, 6], 'cariñena'], ['valdeorras', ['O Barco de Valdeorras', -6.98, 42.415, 6], 'godello'], ['ponferrada', 'ponferrada', 'mencía'],
  ['monforte', 'monforte', 'ribeira sacra'], ['alcazar', ['Alcázar de San Juan', -3.21, 39.39, 6], 'manchego de los que se beben'], ['ourense', 'ourense', 'ribeiro'],
];
const HUERTA = [ // [clave, sitio, qué, meses de campaña]
  ['lleida', 'lleida', 'peras y melocotones', 'verano'], ['murcia', 'murcia', 'lechugas y limones', 'invierno'], ['almeria', 'almeria', 'tomates y pimientos', 'invierno'],
  ['huelva', 'huelva', 'fresas', 'primavera'], ['valencia', 'valencia', 'naranjas', 'invierno'], ['castello', 'castello', 'mandarinas', 'otoño'],
  ['lorca', 'lorca', 'brócoli', 'invierno'], ['plasencia', 'plasencia', 'cerezas', 'primavera'], ['calatayud', ['Calatayud', -1.638, 41.347, 6], 'fruta de hueso', 'verano'],
  ['badajoz', 'badajoz', 'tomate de industria', 'verano'], ['gandia', 'gandia', 'naranjas', 'invierno'], ['tortosa', ['Tortosa', 0.525, 40.807, 6], 'arroz y clementinas', 'otoño'],
];
const PLAYAS = [
  ['madrid', 'valencia'], ['madrid', 'alicante'], ['valladolid', 'santander'], ['leon', 'gijon'], ['zaragoza', 'tarragona'], ['sevilla', 'cadiz'], ['cordoba', 'malaga'],
  ['albacete', 'alicante'], ['ourense', 'vigo'], ['lleida', 'tarragona'], ['madrid', 'malaga'], ['madrid', 'santander'], ['badajoz', 'huelva'], ['burgos', 'santander'], ['madrid', 'cadiz'], ['sevilla', 'huelva'],
];
const EXCURSIONES = [
  ['aranjuez', 'aranjuez', 'El Tren de la Fresa', 'Vapor, palacio y una bandeja de fresas. Las fresas no llegan nunca a Atocha.'],
  ['siguenza', ['Sigüenza', -2.64, 41.065, 5], 'El tren medieval', 'Con juglares a bordo. El revisor ya ha pedido traslado.'],
  ['criptana', ['Campo de Criptana', -3.125, 39.40, 5], 'El tren de los molinos', 'Gigantes no hay. Selfis, los que quieras.'],
  ['avila', 'avila', 'El tren de la muralla', 'Dos kilómetros y medio de piedra y yemas para el camino.'], ['toledo', 'toledo', 'El tren de las tres culturas', 'Suben con mapa y bajan sin saber por dónde han ido.'],
  ['segovia', 'segovia', 'El tren del acueducto', 'Dos mil años en pie sin una sola parada técnica.'], ['cuenca', 'cuenca', 'El tren de las casas colgadas', 'Se ven mejor si uno no mira abajo.'],
  ['merida', 'merida', 'El tren del teatro romano', 'La función empieza tarde. La vuelta, no debería.'], ['astorga', 'astorga', 'El tren del chocolate', 'Y del cocido, que se come al revés. El chocolate, también.'],
  ['girona', 'girona', 'El tren de las flores', 'Una semana de mayo y toda la ciudad oliendo a primavera.'], ['zamora', 'zamora', 'El tren del románico', 'Más iglesias románicas que semáforos.'],
  ['ronda', 'ronda', 'El tren del Tajo', 'Cien metros de caída libre y muy buenas vistas.'],
];
const RODAJES = [
  ['guadix', ['Guadix', -3.12, 37.31, 6], 'un wéstern', 'Aquí se ha rodado medio Oeste. La vía hace de Kansas sin pedir caché.'], ['almeria', 'almeria', 'una de aventuras', 'El desierto lo pone Tabernas; el tren, tú.'],
  ['canfranc', 'canfranc', 'una de espías', 'Doscientos cuarenta metros de niebla y contraluces.'], ['toledo', 'toledo', 'una de época', 'La estación es neomudéjar y no hay que tocar nada.'],
  ['zamora', 'zamora', 'una de conventos', 'La estación parece un palacio. Lo dice el guion y lo dice la fachada.'], ['valencia', 'valencia', 'un musical', 'La Estació del Nord ya viene con naranjas en la pared.'],
  ['soria', 'soria', 'un drama rural', 'El director busca silencio. Lo ha encontrado.'], ['bilbao', 'bilbao', 'una de atracos', 'Van a robar un tren que sale en hora. Es ciencia ficción, dicen.'],
];
const CAMINO = ['leon', 'burgos', 'ponferrada', 'sarria', 'astorga', 'logrono', 'pamplona', 'santiago', 'tui', 'pontevedra', 'irun', 'oviedo'];
const UNIVERSIDADES = [['salamanca', 'madrid'], ['santiago', 'ourense'], ['granada', 'sevilla'], ['valladolid', 'leon'], ['caceres', 'badajoz'], ['jaen', 'cordoba'], ['cadiz', 'sevilla'],
  ['zaragoza', 'huesca'], ['oviedo', 'leon'], ['murcia', 'cartagena'], ['castello', 'valencia'], ['girona', 'barcelona'], ['lleida', 'zaragoza'], ['ciudadreal', 'madrid'], ['pamplona', 'logrono'], ['vigo', 'coruna'], ['burgos', 'palencia'], ['malaga', 'cordoba'], ['alicante', 'murcia'], ['albacete', 'valencia']];

/** Primera y última parada conocidas de un servicio, como sitios. */
function extremos(red, sv) {
  const a = red.id.get(sv.ids[0]), b = red.id.get(sv.ids.at(-1));
  if (!a || !b || a === b) return null;
  const A = red.punto(a), B = red.punto(b);
  return A[0] === B[0] || km(A[1], A[2], B[1], B[2]) < 4 ? null : [A, B];
}
const clave2 = (a, b) => [a[0], b[0]].sort().join('–');
const medio = (a, b) => [(a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const entreDos = p => `${p[0][0]}–${p[1][0]}`;
/** Núcleos con estación cerca, con su ficha y sus trenes. */
function pueblosConEstacion(red) {
  return red.una('pce', () => {
    const m = new Map();
    for (const e of red.est) {
      if (red.capital(e)) continue;
      const f = red.puebloDe(e); if (!f || m.has(f) || /estación/i.test(f[0])) continue;      // «La Estación» es un nombre de núcleo muy común y muy confuso
      const s = [corto(f[0]), f[1], f[2], Math.max(2.5, Math.min(9, km(f[1], f[2], e.lon, e.lat) + 0.8))];
      const n = red.paran(s);
      if (n > 0) m.set(f, { f, e, s, n, hab: f[3], v: red.ficha(f) });
    }
    return [...m.values()];
  });
}
/** «Alacant/Alicante» → «Alicante»; «Almunia de Doña Godina, La» → «La Almunia de Doña Godina». */
function corto(n) { n = String(n).split('/').at(-1).trim(); const m = n.match(/^(.*), (L[aeo]s?|El|A|O|As|Os|Les?|Els|L')$/i); return m ? m[2] + (m[2].endsWith("'") ? '' : ' ') + m[1] : n; }
/** Parejas pueblo → ciudad mayor de su misma provincia sobre un mismo servicio de proximidad. */
function parejas(red, minHab, maxHab, ciudad, maxMin) {
  const porId = new Map(); for (const p of pueblosConEstacion(red)) for (const id of red.cerca(p.s)) porId.set(id, p);
  const m = new Map();
  for (const sv of reparto(red, red.srv.filter(sv => (sv.g === 'Regional' || sv.g === 'Cercanías') && sv.min), 90, 'par')) {
    for (let i = 0; i < sv.ids.length; i++) {
      const p = porId.get(sv.ids[i]); if (!p || p.hab < minHab || p.hab > maxHab) continue;
      for (let j = Math.max(0, i - 12); j < Math.min(sv.ids.length, i + 13); j++) {
        if (i === j) continue;
        const t = Math.abs(sv.min[i] - sv.min[j]); if (!(t >= 8 && t <= maxMin)) continue;
        const e = red.id.get(sv.ids[j]); if (!e) continue;
        const c = red.capital(e), q = c ? { s: L[c], hab: 90000, cap: true, prov: red.provincia(c) } : porId.get(e.id);
        if (!q || q.hab < ciudad || q.hab < p.hab * 3 || q.s[0] === p.s[0] || red.codigo(p.f).slice(0, 2) !== (q.prov ?? red.codigo(q.f).slice(0, 2))) continue;
        const k = p.s[0] + '>' + q.s[0], v = m.get(k);
        if (!v || t < v.t) m.set(k, { k, p, q, t });
      }
    }
  }
  return [...m.values()];
}
const reparto = (red, l, n, ...c) => barajar(l, red.semilla, 'encargos', red.hoy, ...c).slice(0, n);
const siSe = (cond, x) => (cond ? [x] : []);

export const PLANTILLAS = [
  { id: 'sin-tren', w: 1.4,
    candidatos(red) {
      if (!red.filas.length || !red.srv.length) return [];
      const seg = red.una('seg', () => {
        const m = new Map();
        for (const sv of red.srv) if (sv.g === 'Regional' || sv.g === 'Cercanías' || sv.prod === 'Intercity') for (let i = 1; i < sv.ids.length; i++) {
          const a = red.id.get(sv.ids[i - 1]), b = red.id.get(sv.ids[i]); if (!a || !b) continue;
          const d = km(a.lon, a.lat, b.lon, b.lat), t = sv.min ? Math.abs(sv.min[i] - sv.min[i - 1]) : NaN;
          if (d > 8 && d < 38 && !(d / t * 60 > 150)) m.set(sv.ids[i - 1] < sv.ids[i] ? sv.ids[i - 1] + '|' + sv.ids[i] : sv.ids[i] + '|' + sv.ids[i - 1], [[a.lon, a.lat], [b.lon, b.lat], a, b]);
        }
        return [...m.values()];
      });
      const l = [];
      for (const s of reparto(red, seg, 80, 'seg')) {
        const [a, b] = s, x0 = Math.min(a[0], b[0]) - 0.03, x1 = Math.max(a[0], b[0]) + 0.03, y0 = Math.min(a[1], b[1]) - 0.03, y1 = Math.max(a[1], b[1]) + 0.03;
        let m = null;
        for (const f of red.dentro(x0, y0, x1, y1)) if (f[3] >= 1500 && f[3] <= 40000 && (!m || f[3] > m[3]) && aSegmento([f[1], f[2]], a, b) < 2.6 && !red.cerca(['', f[1], f[2], 5]).size) m = f;
        if (m) l.push({ k: red.codigo(m) || m[0], w: Math.sqrt(m[3]), f: m, a: s[2], b: s[3] });
      }
      return l;
    },
    hacer(red, { f, a, b }) {
      const n = corto(f[0]), s = [n, f[1], f[2], 3.5];
      return { lugar: s, titulo: `${n} ve pasar los trenes`, avatar: 'alcaldia', quien: `Alcaldía de ${n}`,
        texto: elegir([
          `Somos ${miles(f[3])} habitantes y el tren entre ${red.nombre(a)} ${y(red.nombre(b))} nos pasa por delante sin aflojar. Los críos le saludan. El maquinista saluda también, que es buena gente, pero no para. Un apeadero. No hace falta ni cafetería.`,
          `En ${n} hay ${miles(f[3])} personas, una farmacia, dos peñas que no se hablan y ninguna estación. La vía de ${red.nombre(a)} a ${red.nombre(b)} está ahí mismo: se oye desde la plaza. Oírlo no es cogerlo.`], red.azar('t', n)),
        opciones: [
          op('parada', 'Abrir un apeadero', 'Andén, marquesina y trenes que frenen. A los del rápido no les hará gracia.', P(s, 4, { mas: 4, nueva: true }), 14, { c: 25, s: 2, p: [s, 1.12, f], m: 12 }, { s: -2 }),
          sin('bus', 'Autobús hasta la estación más cercana', 'Con horario de tren. Al principio.', { c: -2, p: [s, 1.03, f] }),
          no('Que saluden más fuerte', 'Lo hacen. Con las dos manos.', { s: -1, m: 4 })],
        ok: `Para el primer tren en ${n}. Bajan tres personas y las reciben doscientas.` };
    } },

  { id: 'saturada', w: 1.3,
    candidatos: red => red.srv.filter(sv => sv.g !== 'Mercancías' && sv.s.ocupacion >= 0.85).map(sv => ({ sv, e: extremos(red, sv) })).filter(x => x.e).map(({ sv, e }) => ({ k: clave2(...e), w: sv.s.ocupacion * Math.sqrt(sv.n), sv, e })),
    hacer(red, { sv, e }) {
      const o = Math.round(red.media(red.entre(e[0], e[1]).lista, 'ocupacion') * 100);
      return { lugar: e[0], ruta: e, titulo: `De pie hasta ${e[1][0]}`, avatar: 'viajeros', quien: `Viajeros de la línea ${entreDos(e)}`,
        texto: elegir([
          `Entre ${e[0][0]} ${y(e[1][0])} los trenes van al ${o} %. Dicho así parece un éxito. Desde dentro parece un ascensor. Ya nos conocemos todos: ayer felicitamos el cumpleaños a un señor cuya mochila llevábamos en la cara.`,
          `Un ${o} % de ocupación entre ${e[0][0]} ${y(e[1][0])}. El dato lo ponéis en verde en vuestros informes; nosotros lo vemos más bien morado. O más trenes o más oxígeno.`], red.azar('t', e[0][0], e[1][0])),
        opciones: [
          op('trenes', 'Poner más trenes', 'Se vacían los vagones y se encarece la línea.', { t: 'ocupacion', a: e[0], b: e[1], max: Math.round(Math.max(0.74, o / 100 - 0.12) * 100) / 100 }, 9, { c: 28, s: 3, d: { [letra(sv.g)]: 1.02 } }, { s: -2 }),
          op('alguno', 'Al menos uno en hora punta', 'No arregla el problema. Lo reparte.', S(e[0], e[1], 0, { mas: 1 }), 7, { c: 12, s: 1 }, { s: -1 }),
          sin('subir', 'Subir la tarifa hasta que quepan', 'Funciona: los que no pueden pagar dejan de molestar.', { c: 10, s: -3, m: 8 })] };
    } },

  { id: 'mal-unidas', w: 1.4,
    candidatos(red) {
      const l = [], con = CAPITALES.filter(c => red.cerca(c).size);
      for (const a of reparto(red, con, 7, 'cap')) {
        const d = red.desde(a);
        for (const b of con) {
          const t = Math.min(...[...red.cerca(b)].map(id => d.get(id) ?? Infinity)), r = km(L[a][1], L[a][2], L[b][1], L[b][2]);
          if (a === b || !Number.isFinite(t) || r < 60 || r > 420 || t > r * 1.5) continue;
          l.push({ k: clave2(L[a], L[b]), w: 200 / (r + 60), a, b, t, r });
        }
      }
      return l;
    },
    hacer(red, { a, b, t, r }) {
      const n = red.entre(a, b).todos; if (n > 2) return null;
      const A = L[a], B = L[b], max = arriba5(t * 1.12 + 6);
      return { lugar: A, ruta: [A, B], titulo: `${A[0]} ${y(B[0])} no se hablan`, avatar: 'empresa', quien: `Cámaras de comercio de ${A[0]} ${y(B[0])}`,
        texto: elegir([
          `Hay ${Math.round(r)} kilómetros en línea recta entre ${A[0]} ${y(B[0])} y ${n ? `${n === 1 ? 'un solo tren directo' : 'dos trenes directos'} al día` : 'ningún tren directo'}. La vía existe: se puede ir, cambiando de tren y de humor. Nosotros nos vemos una vez al año, en Madrid.`,
          `De ${A[0]} a ${B[0]} en tren ${n ? 'casi no se va' : 'no se va: se peregrina'}. Son dos capitales, ${Math.round(r)} kilómetros y vías de sobra. Falta alguien que ponga las dos en el mismo cartel.`], red.azar('t', a, b)),
        opciones: [
          op('rapido', 'Un directo de verdad', 'Rápido y sin transbordos.', S(A, B, n + 3, { mas: 3, max }), 10, { c: 32, s: 2, d: { [r > 200 ? 'L' : 'R']: 1.02 } }, { s: -1 }),
          op('modesto', 'Uno al día y ya veremos', 'Lo justo para firmar un contrato y volver a cenar.', S(A, B, n + 1, { mas: 1 }), 8, { c: 14, s: 1 }, { s: -1, m: 3 }),
          no('Que sigan viéndose en Madrid', 'Madrid, encantada.', {})] };
    } },

  { id: 'fiesta', w: 1.6,
    candidatos: red => FIESTAS.map(([k, m, s, q, d]) => ({ k, w: 1, m: MOVILES.has(k) ? mesDePascua(red.hoy, m) : proximo(red.hoy, m), s: sitio(s), q, d })).filter(f => f.m - red.hoy >= 2 && f.m - red.hoy <= 5 && red.cerca(f.s).size && red.paran(f.s)),
    hacer(red, { s, q, d, m }) {
      const hay = red.paran(s), mas = Math.min(8, Math.max(2, Math.round(hay * 0.12))), f1 = isoMes(m);
      return { lugar: s, titulo: `${s[0]} está de fiesta`, avatar: 'fiestas', quien: `Comisión de fiestas de ${s[0]}`,
        texto: `En ${enMes(m)} ${/^(las|los)/.test(q) ? 'llegan' : 'llega'} ${q}. ${d} Hoy paran en ${s[0]} ${trenes(hay)}: para un martes, bien. Para ese día, ni de broma.`,
        opciones: [
          op('especiales', 'Trenes especiales', 'De ida, alegres. De vuelta, agradecidos.', P(s, 0, { mas, f1, f2: f1 }), 0, { c: 20, s: 3, p: [s, 1.06] }, { s: -2 }),
          op('hora', 'Los de siempre, en hora', 'No caben más, pero que no falle ninguno.', PU(90, { en: s, meses: 1, f1, f2: f1 }), 0, { c: 10, s: 1 }, { s: -1, m: 3 }),
          no('No sabíamos que era fiesta', 'Es la misma fecha desde hace siglos.', { s: -1, m: 3 })],
        ok: `El último tren de vuelta sale de ${s[0]} cantando. El primero de la mañana sale barriendo confeti.` };
    } },

  { id: 'fabrica', w: 1.2,
    candidatos: red => INDUSTRIA.map(([k, s, q, r]) => ({ k, w: 1 + (red.p?.demanda?.['Mercancías'] ?? 0), s: sitio(s), q, r })).filter(f => red.cerca(f.s).size && red.paran(f.s, 'Mercancías') < 3),
    hacer(red, { s, q, r }) {
      const n = red.paran(s, 'Mercancías'), a = miles(20 + Math.floor(red.azar('cam', s[0]) * 60));
      return { lugar: s, titulo: `Los camiones de ${s[0]}`, avatar: 'empresa', quien: `Dirección de logística de una fábrica de ${s[0]}`,
        texto: `Fabricamos ${q} y sacamos ${a} camiones al día. Desde la ventana de mi despacho se ven dos cosas: el atasco y la vía, ${n ? `con ${trenes(n)} de mercancías` : 'vacía'}. Llevo tiempo mirando de una a otra. Si ponéis un tren, ${r} ${/^(el|la|todo) /.test(r) ? 'sale' : 'salen'} por raíl.`,
        opciones: [
          op('diario', 'Un mercancías cada día laborable', 'Va despacio, va de noche y no lo ve nadie. Así es el buen trabajo.', P(s, n + 1, { prod: 'Mercancías', mas: 1, desdeCero: true }), 9, { c: 24, d: { M: 1.04 } }, { d: { M: 0.99 }, m: 4 }),
          op('dos', 'Dos trenes y contrato largo', 'Más compromiso y más dinero. Si fallas, vuelven los camiones y no se van.', P(s, n + 2, { prod: 'Mercancías', mas: 2, desdeCero: true }), 11, { c: 36, d: { M: 1.05 }, u: 0.4, m: 12 }, { c: -6, d: { M: 0.97 } }),
          no('Que sigan en camión', 'El de la ventana ha pedido otra ventana.', {})] };
    } },

  { id: 'calor', barata: true, w: 1.6, enfria: 34,
    candidatos: red => siSe([3, 4, 5].includes(mesDe(red.hoy)) && red.srv.length > 3, { k: 'v' + Math.floor(red.hoy / 12), w: 1, a: Math.floor(red.hoy / 12) }),
    hacer(red, { a }) {
      const e = [...red.est].sort((p, q) => num(q.viajerosDia, 0) - num(p.viajerosDia, 0) || (String(p.id) < String(q.id) ? -1 : 1)).find(x => ['cordoba', 'sevilla', 'badajoz', 'jaen', 'murcia', 'zaragoza', 'madrid'].includes(red.capital(x))) ?? red.est[0];
      const s = red.punto(e), f1 = `${a}-07`, f2 = `${a}-08`;
      return { lugar: s, titulo: 'Plan de verano para julio y agosto', avatar: 'taller', quien: 'Brigada de catenaria y aire acondicionado',
        texto: elegir([
          `El taller de ${s[0]} quiere adelantar las revisiones de verano. En julio y agosto el carril se dilata y el aire acondicionado de los trenes viejos suele presentar la dimisión. Si empezamos ahora, llegaremos a tiempo.`,
          `En la brigada de ${s[0]} estamos preparando los turnos de verano. Si el carril se calienta demasiado tendremos que limitar la velocidad. Podemos reforzar el mantenimiento ahora o pedir perdón en agosto.`], red.azar('t', a)),
        opciones: [
          op('preparar', 'Preparar la red ahora', 'Tensar cables, revisar máquinas y repartir agua.', PU(92, { mantener: true, meses: 2, f1, f2 }), 0, { c: 24, s: 3 }, { s: -2 }, { c: -5 }),
          op('viejos', 'Centrarse en los trenes', 'Un tren sin aire en Despeñaperros es una experiencia que no se olvida.', { t: 'material', sube: 4 }, 6, { c: 15, s: 2 }, { s: -1 }, { c: -3 }),
          no('Repartir abanicos', 'Con el logotipo. Funcionan mejor que el aire del coche tres.', { c: -1, s: -1, m: 3 })] };
    } },

  { id: 'instituto', w: 1.5,
    candidatos: red => parejas(red, 700, 20000, 15000, 62).map(x => ({ k: x.k, w: 10 / Math.sqrt(x.t), ...x })),
    hacer(red, { p, q, t }) {
      const r = red.entre(p.s, q.s, { antes: 495 }), n = r.todos;
      if (n > 7 || r.aTiempo && r.lista.some(sv => sv.s.salidas)) return null;
      return { lugar: p.s, ruta: [p.s, q.s], titulo: 'A clase antes de las 8:15', avatar: 'estudiantes', quien: `Alumnado de ${p.s[0]} que estudia en ${q.s[0]}`,
        texto: elegir([
          `El instituto de ${q.s[0]} abre a las 8:15 y nosotros vivimos en ${p.s[0]}, a ${Math.round(t)} minutos en tren. Hay ${trenes(n)}, y ninguno parece haber estudiado nuestro horario. El de Matemáticas dice que lo planteemos como un problema. Pues aquí está el problema.`,
          `Somos de ${p.s[0]} (${miles(p.hab)} habitantes) y vamos a clase a ${q.s[0]}. O llegamos una hora antes o llegamos tarde. La hora de antes la pasamos con el conserje, que ya nos invita a churros. Sale caro para el conserje.`], red.azar('t', p.s[0])),
        opciones: [
          op('tren', 'Un tren que llegue a tiempo', 'Madrugar un tren obliga a madrugar a una plantilla.', S(p.s, q.s, Math.max(4, n + 1), { mas: 1, antes: 495 }), 8, { c: 14, s: 3, p: [p.s, 1.08, p.f], m: 12 }, { s: -2 }),
          sin('bus', 'Un autobús escolar', 'Llega a la hora. No es lo mismo y lo saben: son adolescentes.', { c: -2, s: -1, m: 3 }),
          no('Hablar con el instituto', 'El instituto habla con el tren. El tren no contesta.', { s: -1, m: 4 })],
        ok: `A las 8:12 bajan del tren en ${q.s[0]}. Hay examen a primera. Nadie es perfecto.` };
    } },

  { id: 'consulta', w: 1.1,
    candidatos: red => parejas(red, 300, 9000, 60000, 110).filter(x => x.q.cap && x.t > 20).map(x => ({ k: x.k, w: 1 + x.t / 60, ...x })),
    hacer(red, { p, q, t }) {
      const n = red.entre(p.s, q.s).todos;
      if (n > 6) return null;
      return { lugar: p.s, ruta: [p.s, q.s], titulo: 'La consulta de las once', avatar: 'sanidad', quien: `Centro de salud de ${p.s[0]}`,
        texto: `En ${p.s[0]} quedan ${miles(p.hab)} vecinos y bastantes van al especialista a ${q.s[0]}: ${tiempo(t)} de ida. Con ${trenes(n)}, una consulta de once a once y diez ocupa la jornada entera. Hay quien deja de ir. Eso no sale en vuestras estadísticas, pero en las nuestras sí.`,
        opciones: [
          op('mas', 'Más trenes para ir y volver', 'No llenarán. No es para llenar.', S(p.s, q.s, n + 2, { mas: 2 }), 9, { c: 12, s: 3, u: 0.3, p: [p.s, 1.08, p.f], m: 12 }, { s: -2 }),
          op('uno', 'Un tren más a media mañana', 'Uno bien puesto vale por dos.', S(p.s, q.s, n + 1, { mas: 1 }), 7, { c: 8, s: 1 }, { s: -1 }),
          no('Proponer la videoconsulta', 'La cobertura llega hasta la estación. Es algo.', { s: -2, m: 4 })],
        ok: `La enfermera de ${p.s[0]} reparte citas con el horario del tren grapado.`, serio: false };
    } },

  { id: 'universidad', w: 1.1,
    candidatos: red => siSe([7, 8, 9, 10, 1, 2].includes(mesDe(red.hoy)), 0).flatMap(() => UNIVERSIDADES.filter(([a, b]) => red.cerca(a).size && red.cerca(b).size && red.entre(a, b).todos > 0).map(([a, b]) => ({ k: a + b, w: 1, a: L[a], b: L[b] }))),
    hacer(red, { a, b }) {
      const n = red.entre(a, b).todos;
      return { lugar: a, ruta: [a, b], titulo: `El viernes a las tres en ${a[0]}`, avatar: 'estudiantes', quien: `Delegación de estudiantes de ${a[0]}`,
        texto: elegir([
          `Los viernes a las tres salimos todos a la vez hacia ${b[0]} con la maleta de la ropa sucia. Hay ${trenes(n)} y uno solo a esa hora. El domingo es igual, pero con táperes. Un tren con cien táperes de lentejas es una responsabilidad.`,
          `Entre ${a[0]} ${y(b[0])} hay ${trenes(n)} y media facultad. La otra media comparte coche con desconocidos que ponen su música. Tenemos exámenes: bastante sufrimos ya.`], red.azar('t', a[0])),
        opciones: [
          op('refuerzo', 'Reforzar la línea', 'Los martes sobrarán plazas. Los viernes, no.', S(a, b, n + 3, { mas: 3 }), 8, { c: 22, s: 2, d: { R: 1.02 } }, { s: -1 }),
          op('uno', 'Un tren más y con enchufes', 'Los enchufes son lo que piden de verdad.', S(a, b, n + 1, { mas: 1 }), 7, { c: 10, s: 1 }, { s: -1, m: 3 }),
          sin('joven', 'Descuento joven', 'Mismos trenes, más baratos y más llenos.', { c: -5, s: 1, d: { R: 1.02 }, m: 6 })] };
    } },

  { id: 'tarde', barata: true, w: 1.3,
    candidatos: red => red.srv.filter(sv => sv.g !== 'Mercancías' && sv.n >= 3 && sv.s.puntualidad < Math.min(86, num(red.f.puntualidad, 90) - 2)).map(sv => ({ sv, e: extremos(red, sv) })).filter(x => x.e).map(({ sv, e }) => ({ k: clave2(...e), w: (100 - sv.s.puntualidad) * Math.sqrt(sv.n), sv, e })),
    hacer(red, { e }) {
      const p = Math.round(red.media(red.entre(e[0], e[1]).lista, 'puntualidad')); if (p > 87) return null;      // un tren malo no hace mala una línea
      return { lugar: e[1], ruta: e, titulo: `«Próximamente» en ${e[1][0]}`, avatar: 'viajeros', quien: `Quienes esperan en el andén de ${e[1][0]}`,
        texto: elegir([
          `La línea ${entreDos(e)} llega a su hora el ${p} % de las veces. Las otras veces, la pantalla pone «Próximamente», que no es una hora: es un género literario. Ya no preguntamos cuándo llega. Preguntamos cuál es este.`,
          `Un ${p} % de puntualidad entre ${e[0][0]} ${y(e[1][0])}. En mi casa ponemos la mesa cuando el tren sale, no cuando dice que llega. Funciona mejor que vuestra aplicación.`], red.azar('t', e[0][0], e[1][0])),
        opciones: [
          op('arreglar', 'Arreglar la línea', 'Holguras, vía y material de reserva.', PU(p + 5, { a: e[0], b: e[1] }), 9, { c: 25, s: 3 }, { s: -2 }, { c: -4 }),
          op('horario', 'Alargar el horario', 'Llegarán a su hora porque la hora será otra. Es legal y un poco triste.', PU(p + 2, { a: e[0], b: e[1], meses: 2 }), 6, { c: 8, s: 1 }, { s: -1 }, { d: { R: 0.99, L: 0.99 }, m: 6 }),
          no('Mejorar la megafonía', 'Ahora se entiende perfectamente que el tren viene tarde.', { c: -1, s: -1, m: 4 })],
        ok: `En ${e[1][0]} una mujer pierde el tren porque ha salido a su hora. Se queja, y con razón: nadie avisó.` };
    } },

  { id: 'estacion-triste', barata: true, w: 1.1,
    candidatos: red => red.est.filter(e => e.satisfaccion < 62 && e.viajerosDia > 300 && red.porEst.has(e.id)).map(e => ({ k: String(e.id), w: (70 - e.satisfaccion) * Math.log(e.viajerosDia), e })),
    hacer(red, { e }) {
      const s = [limpio(e.nombre), e.lon, e.lat, 0.6];
      return { lugar: s, titulo: `El reloj de ${s[0]}`, avatar: 'vecinos', quien: `Usuarios de la estación de ${s[0]}`,
        texto: elegir([
          `Pasamos ${miles(e.viajerosDia)} personas al día por la estación de ${s[0]} y le ponemos un ${Math.round(e.satisfaccion / 10)}. El reloj lleva parado desde un martes. No sabemos cuál. Hay una gotera con nombre propio: le hemos puesto Encarni.`,
          `Un ${Math.round(e.satisfaccion)} sobre 100 de satisfacción, y porque preguntasteis en verano. En ${s[0]} hay tres bancos: uno roto, uno mojado y uno con señor. ${miles(e.viajerosDia)} viajeros diarios merecen elegir.`], red.azar('t', e.id)),
        opciones: [
          op('arreglo', 'Arreglo a fondo', 'Goteras, luz, aseos y el reloj.', SA(s, 12), 10, { c: 20, s: 2 }, { s: -2 }, { c: -4 }),
          op('gente', 'Poner a alguien en taquilla', 'Una persona que contesta vale por tres pantallas.', SA(s, 7), 8, { c: 10, s: 2 }, { s: -1 }, { c: -2 }),
          no('Pintar la fachada', 'La gotera sigue. Ahora sobre blanco roto.', { c: -1, s: -1, m: 4 })],
        ok: `Vuelve a andar el reloj de ${s[0]}. Marca la hora con un minuto de retraso, por costumbre.` };
    } },

  { id: 'estacion-pequena', w: 0.9,
    candidatos: red => red.est.filter(e => Number.isFinite(e.nivel) && e.nivel < 5 && e.viajerosDia > 3500 * Math.max(1, e.nivel) ** 1.7).map(e => ({ k: String(e.id), w: e.viajerosDia / (1 + e.nivel) / 1000, e })),
    hacer(red, { e }) {
      const s = [limpio(e.nombre), e.lon, e.lat, 0.6];
      return { lugar: s, titulo: `${s[0]} se ha quedado pequeña`, avatar: 'plantilla', quien: `Jefatura de estación de ${s[0]}`,
        texto: `${miles(e.viajerosDia)} viajeros al día en una estación de nivel ${e.nivel}. A las ocho hay cola para la escalera, para el torno y para la cola. He tenido que poner sentido único en el vestíbulo. Alguien intentó aparcar.`,
        opciones: [
          op('ampliar', 'Ampliar la estación', 'Obra cara, con vallas y con recompensa.', { t: 'nivel', en: s, coste: 22 }, 16, { c: 45, s: 2 }, { s: -2 }),
          op('ordenar', 'Ordenar lo que hay', 'Señales, accesos y sentido común.', SA(s, 6), 8, { c: 12, s: 1 }, { s: -1 }, { c: -2 }),
          no('Animar a venir a otra hora', '«Venga usted a las once», dice el cartel. A las once dice «venga usted a las ocho».', { s: -1, m: 4 })] };
    } },

  { id: 'tren-cansado', w: 1,
    candidatos: red => (Array.isArray(red.f.material) ? red.f.material : []).filter(m => m && m.unidades > 1 && (m.edad >= 28 || m.estado < 68) && m.estado < 88).map(m => ({ k: String(m.modelo), w: num(m.edad, 20) / 20 + (90 - m.estado) / 20, m })),
    hacer(red, { m }) {
      const base = red.est.find(e => red.capital(e) === elegir(['madrid', 'barcelona', 'valencia', 'malaga', 'zaragoza', 'valladolid'], red.azar('base', m.modelo))) ?? red.est[0], s = base ? red.punto(base) : L.madrid;
      return { lugar: s, titulo: `La ${serie(m.modelo)} pide una silla`, avatar: 'taller', quien: `Jefa de taller de ${s[0]}`,
        texto: `Tenemos ${m.unidades} trenes de la ${serie(m.modelo)}${m.edad ? ` con ${Math.round(m.edad)} ${m.edad >= 2 ? 'años' : 'año'} encima` : ''} y un estado del ${Math.round(m.estado)} %. Les hablo por las mañanas y alguno contesta, cosa que preocupa. O los arreglamos en serio o les hacemos un homenaje. Ir tirando también es una decisión: la peor.`,
        opciones: [
          op('reforma', 'Gran reforma', 'Meses de taller y trenes para otros diez años.', { t: 'material', modelo: m.modelo, sube: 14 }, 14, { c: 32, s: 2, k: 0.985, m: 12 }, { s: -1 }, { c: -6 }),
          op('repaso', 'Un repaso honrado', 'Frenos, puertas y asientos. Lo que se nota.', { t: 'material', modelo: m.modelo, sube: 6 }, 8, { c: 14, s: 1 }, { s: -1, m: 4 }),
          no('Cinta americana', 'Aguanta más de lo que el manual admite.', { k: 1.01, m: 8 })],
        ok: `Sale del taller el primero de la ${serie(m.modelo)}. La jefa le da una palmada en el testero, como a un caballo.` };
    } },

  { id: 'se-apaga', w: 1.7,
    candidatos: red => pueblosConEstacion(red).filter(p => p.hab >= 300 && p.hab <= 14000 && p.n <= 12 && (p.v ? p.v.hito === 'se-apaga' || p.v.tendencia < -0.12 : p.n <= 4)).map(p => ({ k: red.codigo(p.f) || p.s[0], w: (p.v ? 1 - p.v.tendencia * 3 : 1) * 40 / (p.n + 4), p })),
    hacer(red, { p }) {
      const v = p.v, antes = v && v.base > v.poblacion + 1 ? Math.round(v.base - v.poblacion) : 0, hab = v?.poblacion ?? p.hab;
      return { lugar: p.s, titulo: `Que no se apague ${p.s[0]}`, avatar: 'vecinos', quien: `Maestra de ${p.s[0]}`,
        texto: elegir([
          `${antes > 2 ? `En ${p.s[0]} éramos ${miles(v.base)} y somos ${miles(hab)}.` : `En ${p.s[0]} somos ${miles(hab)}, y cada septiembre cuento uno menos en clase.`} Paran ${trenes(p.n)}. Cuando se va el tren no se va nadie ese día; se van poco a poco, y siempre dicen que es por otra cosa. Yo doy clase a los que quedan. Me gustaría seguir teniendo trabajo.`,
          `Tenemos escuela, bar y ${trenes(p.n)}, en ese orden de fragilidad. ${p.s[0]} no pide un milagro: pide poder trabajar fuera y dormir aquí. ${miles(hab)} personas pendientes de un horario.`], red.azar('t', p.s[0])),
        opciones: [
          op('trenes', 'Más paradas', 'Alargan el viaje a los demás. Unos minutos por un pueblo.', P(p.s, p.n + 3, { mas: 3 }), 10, { c: 14, s: 3, u: 0.2, p: [p.s, 1.12, p.f], m: 18 }, { s: -2 }),
          op('uno', 'Una parada más, bien puesta', 'Por la mañana. Lo demás lo ponen ellos.', P(p.s, p.n + 1, { mas: 1 }), 7, { c: 8, s: 1, p: [p.s, 1.05, p.f], m: 12 }, { s: -1 }),
          no('No salen las cuentas', 'No salen. A ellos tampoco.', { s: -1, p: [p.s, 0.95, p.f], m: 12 })],
        ok: `En ${p.s[0]} se matricula una familia nueva. La maestra pide otra silla.` };
    } },

  { id: 'crece', w: 1,
    candidatos: red => pueblosConEstacion(red).filter(p => p.v && p.hab >= 2500 && (p.v.hito === 'crece' || p.v.tendencia > 0.2)).map(p => ({ k: red.codigo(p.f) || p.s[0], w: p.v.tendencia * 40 / (p.n + 8), p })),
    hacer(red, { p }) {
      return { lugar: p.s, titulo: `${p.s[0]} da el estirón`, avatar: 'alcaldia', quien: `Concejalía de urbanismo de ${p.s[0]}`,
        texto: `Buenas noticias, que también las damos: ${p.s[0]} crece. Somos ${miles(p.v.poblacion ?? p.hab)} y este año hemos abierto un aula. Vienen porque hay tren, y el tren empieza a venir lleno porque vienen. Con ${trenes(p.n)} ya no llega.`,
        opciones: [
          op('mas', 'Crecer con ellos', 'Antes de que se compren el segundo coche.', P(p.s, 0, { mas: 4, pct: 0.12 }), 9, { c: 22, s: 2, p: [p.s, 1.08, p.f], m: 12 }, { s: -1 }),
          op('casa', 'Arreglar la estación', 'Es lo primero que se ve al llegar a vivir.', SA(p.s, 8), 9, { c: 12, s: 1 }, { s: -1, m: 4 }),
          no('Felicitarles', 'Una carta preciosa. No tiene ruedas.', {})] };
    } },

  { id: 'nieve', barata: true, w: 1.5, enfria: 30,
    candidatos: red => ![9, 10, 11].includes(mesDe(red.hoy)) ? [] : pueblosConEstacion(red).filter(p => red.altura(p.f) >= 780 && p.hab > 400).map(p => ({ k: red.codigo(p.f) || p.s[0], w: red.altura(p.f) / 100 * Math.sqrt(p.n), p, a: red.altura(p.f) })),
    hacer(red, { p, a }) {
      const m1 = mesDe(red.hoy) === 11 ? red.hoy + 2 : proximo(red.hoy, 12), f1 = isoMes(m1), f2 = isoMes(proximo(m1, 2));
      return { lugar: p.s, titulo: `Invierno a ${miles(a)} metros`, avatar: 'plantilla', quien: `Brigada de vía de ${p.s[0]}`,
        texto: `${p.s[0]} está a ${miles(a)} metros. Aquí la nieve no es una postal: es un turno de noche. Tenemos una pala, un quitanieves con más años que el puerto y un termo. Con lo segundo renovado y sal de sobra, los trenes pasan. Sin eso, pasamos nosotros a pie a contarlo.`,
        opciones: [
          op('sal', 'Sal, quitanieves y turnos', 'Se paga en noviembre y se agradece en enero.', PU(90, { en: p.s, mantener: true, meses: 2, f1, f2 }), 0, { c: 16, s: 2, p: [p.s, 1.05, p.f] }, { s: -2 }, { c: -3 }),
          sin('bus', 'Autobús los días malos', 'El puerto de carretera está al lado y tiene la misma nieve.', { c: -2, s: -1, m: 4 }),
          no('Confiar en el cambio climático', 'Muy despacio y en la dirección equivocada.', { s: -1, m: 4 })],
        ok: `Nieva tres días sobre ${p.s[0]} y pasan todos los trenes. La brigada duerme hasta el jueves.` };
    } },

  { id: 'vendimia', w: 1.2,
    candidatos: red => ![5, 6, 7].includes(mesDe(red.hoy)) ? [] : VINOS.map(([k, s, v]) => ({ k, w: 1, s: sitio(s), v })).filter(x => red.paran(x.s)),
    hacer(red, { s, v }) {
      const a = Math.floor(red.hoy / 12), f1 = `${a}-09`, f2 = `${a}-10`, n = red.paran(s);
      return { lugar: s, titulo: `Vendimia en ${s[0]}`, avatar: 'campo', quien: `Cooperativa vinícola de ${s[0]}`,
        texto: `En septiembre y octubre se vendimia. Hacen falta manos que lleguen temprano y visitantes que se vayan sin conducir, porque aquí se cata ${v} y se cata en serio. Hoy paran ${trenes(n)}. La uva no espera; el que ha catado, tampoco debería.`,
        opciones: [
          op('gente', 'Trenes para vendimiar y para catar', 'Los de las siete van serios. Los de las siete de la tarde, no.', P(s, 0, { mas: 2, meses: 2, f1, f2 }), 0, { c: 18, s: 2, p: [s, 1.07] }, { s: -1 }),
          op('botella', 'Sacar el vino en tren', 'Viaja despacio y a la sombra. Le sienta bien.', P(s, 1, { prod: 'Mercancías', mas: 1, desdeCero: true, tope: 8 }), 9, { c: 22, d: { M: 1.03 } }, { s: -1, m: 3 }),
          no('Brindar a distancia', 'Con agua. Se nota.', {})] };
    } },

  { id: 'huerta', w: 1.1,
    candidatos: red => HUERTA.map(([k, s, q, c]) => ({ k, w: 1 + (red.p?.demanda?.['Mercancías'] ?? 0), s: sitio(s), q, c })).filter(x => red.cerca(x.s).size && red.paran(x.s, 'Mercancías') < 4),
    hacer(red, { s, q, c }) {
      const n = red.paran(s, 'Mercancías');
      return { lugar: s, titulo: `El tren de la fruta de ${s[0]}`, avatar: 'campo', quien: `Cooperativa hortofrutícola de ${s[0]}`,
        texto: `Nuestra campaña es la de ${c}: ${q}, miles de toneladas y una fila de camiones que se ve desde el espacio, o al menos desde la gasolinera. Antes todo esto salía en tren. ${n ? `Ahora hay ${trenes(n)} de mercancías y se quedan cortos.` : 'Aún se ve el muelle, con sus rosales.'} Un vagón frigorífico no se queja del tacógrafo.`,
        opciones: [
          op('tren', 'Recuperar el tren de la fruta', 'Tiene que salir a su hora: la fruta es muy suya.', P(s, n + 1, { prod: 'Mercancías', mas: 1, desdeCero: true }), 9, { c: 24, d: { M: 1.04 }, p: [s, 1.03] }, { d: { M: 0.99 }, m: 4 }),
          op('dos', 'Dos trenes y un muelle nuevo', 'Se arrancan los rosales. Habrá quien proteste.', P(s, n + 2, { prod: 'Mercancías', mas: 2, desdeCero: true }), 12, { c: 36, d: { M: 1.05 } }, { s: -1 }),
          no('Regar los rosales', 'Están preciosos.', {})] };
    } },

  { id: 'domingo', w: 1,
    candidatos: red => CAPITALES.filter(c => c !== 'madrid' && c !== 'barcelona').flatMap(c => ['madrid', 'barcelona'].map(g => [c, g])).filter(([c, g]) => red.cerca(c).size && red.cerca(g).size).map(([c, g]) => ({ c, g, n: red.entre(c, g).todos })).filter(x => x.n >= 1 && x.n <= 7).map(x => ({ k: x.c + x.g, w: 1 / x.n + 0.3, ...x })),
    hacer(red, { c, g, n }) {
      const a = L[c], b = L[g];
      return { lugar: a, ruta: [a, b], titulo: `El último tren de ${a[0]}`, avatar: 'viajeros', quien: `Hijos de ${a[0]} que trabajan en ${b[0]}`,
        texto: elegir([
          `Entre semana estamos en ${b[0]} y los domingos comemos en ${a[0]}. Con ${trenes(n)}, el último sale cuando nuestra madre está sacando el postre. Lleva años envolviéndolo en papel de aluminio. No queremos papel de aluminio: queremos el postre.`,
          `De ${a[0]} se va la gente a ${b[0]}, y vuelve si puede. Con ${trenes(n)} se puede poco. Cada tren de más son unos cuantos domingos. No sabemos cómo se pone eso en un Excel.`], red.azar('t', c, g)),
        opciones: [
          op('mas', 'Un par de trenes más', 'Uno de ellos, después del postre.', S(a, b, n + 2, { mas: 2 }), 9, { c: 26, s: 2, p: [a, 1.05] }, { s: -1 }),
          op('uno', 'Uno solo, tarde', 'El de después del postre.', S(a, b, n + 1, { mas: 1 }), 8, { c: 14, s: 2 }, { s: -1, m: 4 }),
          no('Recomendar comer antes', 'No conoces a esa madre.', { s: -1, m: 3 })] };
    } },

  { id: 'vacio', barata: true, w: 1,
    candidatos: red => red.srv.filter(sv => sv.g !== 'Mercancías' && sv.n >= 2 && sv.s.ocupacion < 0.36).map(sv => ({ sv, e: extremos(red, sv) })).filter(x => x.e && red.media(red.entre(x.e[0], x.e[1]).lista, 'ocupacion') < 0.4).map(({ sv, e }) => ({ k: clave2(...e), w: 1 - sv.s.ocupacion, sv, e })),
    hacer(red, { sv, e }) {
      const o = Math.round(red.media(red.entre(e[0], e[1]).lista, 'ocupacion') * 100), d = sv.s.resultadoMes;
      return { lugar: e[0], ruta: e, titulo: `Un tren para doce personas`, avatar: 'hacienda', quien: 'Intervención de ten fe',
        texto: `La línea ${entreDos(e)} va al ${o} %${d < 0 ? ` y pierde ${dec(-d)} M€ al mes` : ''}. He ido en persona: doce viajeros, y uno era yo. Se puede llenar, se puede declarar servicio público o se puede suprimir. Lo que no se puede es seguir poniéndola en «Otros».`,
        opciones: [
          op('llenar', 'Llenarla', 'Horarios mejores, enlaces y un precio que apetezca.', { t: 'llenar', a: e[0], b: e[1] }, 10, { c: 20, d: { [letra(sv.g)]: 1.02 } }, { s: -1 }, { c: -3 }),
          sin('osp', 'Declararla servicio público', 'Te ayudan a pagarla. A cambio, no la tocas y viene un inspector.', { u: 0.4, s: 1, m: 12 }),
          sin('recorte', 'Preparar el recorte', 'Las doce personas se enteran por el periódico.', { c: 6, s: -3, m: 6 })] };
    } },

  { id: 'playa', w: 1.4,
    candidatos: red => ![2, 3, 4, 5].includes(mesDe(red.hoy)) ? [] : PLAYAS.map(([a, b]) => ({ k: a + b, w: 1, a: L[a], b: L[b] })).filter(x => red.cerca(x.a).size && red.cerca(x.b).size),
    hacer(red, { a, b }) {
      const n = red.entre(a, b).todos, ano = Math.floor(red.hoy / 12), f1 = `${ano}-07`, f2 = `${ano}-08`;
      return { lugar: b, ruta: [a, b], titulo: `De ${a[0]} a la playa`, avatar: 'turismo', quien: `Familias con sombrilla de ${a[0]}`,
        texto: elegir([
          `En ${a[0]} no hay playa y en agosto no hay ${a[0]}. Nos vamos todos a ${b[0]}, y hoy hay ${n ? trenes(n) : 'cero trenes directos'} para una ciudad entera con neveras. La abuela ocupa asiento; la sombrilla, pasillo.`,
          `Julio y agosto, ${a[0]}–${b[0]}: ${n ? trenes(n) : 'ni un tren directo'}. En la carretera los niños preguntan «cuánto falta» cada once minutos. Está medido. En el tren también lo preguntan, pero hay cafetería.`], red.azar('t', a[0], b[0])),
        opciones: [
          op('verano', 'Trenes de verano', 'Dos meses llenos de arena en los asientos.', S(a, b, 0, { mas: 2, meses: 2, f1, f2 }), 0, { c: 26, s: 3, d: { L: 1.02 } }, { s: -2 }),
          op('todo', 'Uno más, y todo el año', 'La playa en febrero también existe.', S(a, b, 0, { mas: 1, meses: 3 }), 10, { c: 20, s: 1, p: [b, 1.03] }, { s: -1 }),
          no('Recomendar la piscina municipal', 'Hay cola desde las diez.', { s: -1, m: 3 })] };
    } },

  { id: 'excursion', w: 1,
    candidatos: red => ![1, 2, 6, 7].includes(mesDe(red.hoy)) ? [] : EXCURSIONES.map(([k, s, t, d]) => ({ k, w: 1, s: sitio(s), t, d })).filter(x => red.paran(x.s)),
    hacer(red, { s, t, d }) {
      const pr = mesDe(red.hoy) < 5, a = Math.floor(red.hoy / 12), f1 = pr ? `${a}-04` : `${a}-09`, f2 = pr ? `${a}-05` : `${a}-10`, n = red.paran(s);
      return { lugar: s, titulo: t, avatar: 'turismo', quien: `Oficina de turismo de ${s[0]}`,
        texto: `Proponemos trenes de fin de semana a ${s[0]} esta ${pr ? 'primavera' : 'temporada de otoño'}. ${d} Ahora paran ${trenes(n)} y casi todos los que bajan van a trabajar, con esa cara. Nos gustaría ver otras.`,
        opciones: [
          op('tematico', 'Ponerlo en marcha', 'Un tren que se coge por gusto. Es una rareza.', P(s, 0, { mas: 2, meses: 2, f1, f2 }), 0, { c: 16, s: 3, p: [s, 1.07] }, { s: -1 }),
          sin('coche', 'Reservarles un coche en el tren normal', 'Conviven el juglar y la señora que va al notario.', { c: -1, s: 1, m: 3 }),
          no('No somos un parque temático', 'En agosto lo discutiríamos.', {})] };
    } },

  { id: 'rodaje', barata: true, w: 0.8, enfria: 30,
    candidatos: red => RODAJES.map(([k, s, p, d]) => ({ k, w: 1, s: sitio(s), p, d })).filter(x => red.paran(x.s)),
    hacer(red, { s, p, d }) {
      return { lugar: s, titulo: `Silencio, se rueda en ${s[0]}`, avatar: 'cultura', quien: `Productora de cine de ${s[0]}`,
        texto: `Queremos rodar ${p} en la estación de ${s[0]}. ${d} Necesitamos el andén de madrugada, un tren que se deje filmar y que los demás no salgan con media hora de retraso en mitad de la escena del beso.`,
        opciones: [
          op('si', 'Que rueden, y los trenes en hora', 'Pagan bien. El raccord del reloj, lo primero.', PU(89, { en: s, meses: 2 }), 6, { c: 18, s: 2, p: [s, 1.05] }, { c: -6, s: -1 }, { c: 6 }),
          op('estacion', 'A cambio, que arreglen la estación', 'El decorado se queda.', SA(s, 7), 8, { c: 10, s: 2 }, { s: -1 }),
          no('Que usen un croma', 'El tren de ordenador llega puntual. No hacía falta señalar.', {})] };
    } },

  { id: 'reloj-nacional', barata: true, w: 0.9, enfria: 36,
    candidatos: red => siSe(red.f.puntualidad < 91 && red.srv.length > 3, { k: 'p' + Math.floor(red.hoy / 12), w: (100 - red.f.puntualidad) / 10 }),
    hacer: red => ({ lugar: L.madrid, titulo: 'La hora de España', avatar: 'despacho', quien: 'Gabinete del ministerio',
      texto: `La puntualidad del conjunto está en el ${dec(red.f.puntualidad)} %. En el Consejo han preguntado y he dicho que estamos en ello. ¿Estamos en ello? Convendría que estuviéramos. No hay que ser suizos; con que los suizos dejen de contarlo en las cenas, basta.`,
      opciones: [
        op('subir', 'Subir la nota del país', 'Tres meses seguidos. No vale un buen martes.', PU(num(red.f.puntualidad, 85) + 3), 10, { c: 45, s: 3 }, { s: -2 }),
        op('cerca', 'Empezar por las Cercanías', 'Donde un retraso de seis minutos se cuenta por miles.', PU(90, { prod: 'Cercanías' }), 9, { c: 30, s: 2 }, { s: -1 }),
        no('Redefinir «puntual»', 'Se intentó. Salió en portada.', { s: -2, m: 5 })] }) },

  { id: 'cuentas', barata: true, w: 1.6, enfria: 24,
    candidatos: red => siSe(red.saldo < 0 && red.saldo > -0.14 * num(red.f.ingresosMes, 0), { k: 'c' + red.hoy, w: 2 }),
    hacer: red => ({ lugar: L.madrid, titulo: 'El mes que no cuadra', avatar: 'hacienda', quien: 'Intervención de ten fe',
      texto: `Gastamos ${dec(num(red.f.gastosMes, 0), 0)} millones al mes e ingresamos ${dec(num(red.f.ingresosMes, 0), 0)}. He repasado la resta tres veces, una de ellas con papel. No es dramático, todavía. El adverbio es mío y lo subrayo.`,
      opciones: [
        op('cuadrar', 'Cuadrar las cuentas', 'Tres meses seguidos sin pérdidas. Algo dolerá.', { t: 'cuentas', meses: 3 }, 10, { c: 45, s: 1 }, { s: -1 }),
        op('credito', 'Un anticipo mientras se arregla', 'Dinero ahora y la misma promesa. Si fallas, se devuelve con recargo.', { t: 'cuentas', meses: 3 }, 12, { s: 1, m: 6 }, { c: -36, s: -1 }, { c: 30 }),
        sin('subir', 'Subir las tarifas', 'Cuadra enseguida. Se nota enseguida.', { c: 20, s: -3, d: { R: 0.98, L: 0.98, C: 0.98 }, m: 8 })] }) },

  { id: 'via-sin-tren', w: 1.8,
    candidatos: red => red.obras.filter(o => o.estado === 'abierta' && o.paradas.length > 1).map(o => ({ o, a: red.id.get(o.paradas[0]), b: red.id.get(o.paradas.at(-1)) })).filter(x => x.a && x.b && red.entre(red.punto(x.a), red.punto(x.b)).todos < 5).map(x => ({ k: String(x.o.id), w: 2, ...x })),
    hacer(red, { o, a, b }) {
      const A = red.punto(a), B = red.punto(b), n = red.entre(A, B).todos;
      return { lugar: A, ruta: [A, B], titulo: `Una vía por estrenar`, avatar: 'vecinos', quien: `Vecinos con vistas a ${o.nombre ?? 'la obra'}`,
        texto: `Ya está abierta «${o.nombre ?? 'la línea nueva'}». Hubo cinta, tijeras y canapés. Desde entonces pasan ${n ? trenes(n) + ' y muchos' : 'sobre todo'} conejos, que están encantados con el balasto. Nosotros habíamos entendido otra cosa.`,
        opciones: [
          op('usarla', 'Usarla como merece', 'Una línea vacía cuesta casi lo mismo que una llena.', S(A, B, n + 5, { mas: 4 }), 9, { c: 32, s: 3 }, { s: -2 }),
          op('algo', 'Que pase algo', 'Con dos trenes más deja de ser una pista de footing.', S(A, B, n + 2, { mas: 2 }), 7, { c: 15, s: 1 }, { s: -1 }),
          no('Protegerla como paisaje', 'Los conejos, reconocidos especie ferroviaria.', { s: -2, m: 5 })] };
    } },

  { id: 'obra-prometida', barata: true, w: 1.3,
    candidatos: red => red.obras.filter(o => o.estado === 'obra' && o.avance >= 0.4 && Number.isFinite(nMes(o.fin)) && nMes(o.fin) - red.hoy >= 2 && nMes(o.fin) - red.hoy <= 20).map(o => ({ k: String(o.id), w: 1 + o.avance, o })),
    hacer(red, { o }) {
      const e = o.paradas.map(id => red.id.get(id)).find(Boolean), s = e ? red.punto(e) : L.madrid, n = o.nombre ?? 'la obra', plazo = nMes(o.fin) - red.hoy + 4;
      return { lugar: s, titulo: `¿Y ${n}, para cuándo?`, avatar: 'alcaldia', quien: `Alcaldías de la línea ${n}`,
        texto: `La obra de ${n} va por el ${Math.round(o.avance * 100)} % y en el cartel pone ${enMes(nMes(o.fin))}. Ya tenemos comprada la tijera de la cinta. Es buena, de las que no se devuelven. Solo queremos saber si la fecha del cartel es una fecha o un estado de ánimo.`,
        opciones: [
          op('cumplir', 'Prometer la fecha', 'Con cuatro meses de margen, que somos amigos.', { t: 'obra', id: o.id, hasta: 'abierta', que: `${n}, abierta` }, plazo, { c: 40, s: 3 }, { s: -3 }),
          op('informar', 'Prometer solo buenos trenes', 'Mientras tanto, que no falle lo que ya hay.', PU(88, { en: s }), 8, { c: 14, s: 1 }, { s: -1 }),
          no('Quitar la fecha del cartel', 'Ahora pone «Obras». Es más honesto y gusta menos.', { s: -2, m: 5 })],
        ok: `Se corta la cinta de ${n}. La tijera funcionó a la primera.` };
    } },

  { id: 'copa', w: 0.9,
    candidatos: red => ![8, 9, 10, 11].includes(mesDe(red.hoy)) ? [] : pueblosConEstacion(red).filter(p => p.hab >= 4000 && p.hab <= 60000 && p.n >= 2 && p.n <= 20).map(p => ({ k: red.codigo(p.f) || p.s[0], w: 1, p })),
    hacer(red, { p }) {
      const m = red.hoy + 2 + Math.floor(red.azar('copa', p.s[0], red.hoy) * 2), f1 = isoMes(m), rival = elegir(['un equipo de Primera', 'el campeón de Liga', 'el eterno segundo de Primera'], red.azar('rival', p.s[0]));
      return { lugar: p.s, titulo: `Un grande juega en ${p.s[0]}`, avatar: 'deporte', quien: `Peña del equipo de ${p.s[0]}`,
        texto: `Nos ha tocado ${rival} en la Copa, en casa, en ${enMes(m)}. El campo tiene grada en un lado y huerto en el otro. Vendrán de toda la comarca, y con ${trenes(p.n)} vendrán a pie. No vamos a ganar. O sí. Por si acaso, que haya testigos.`,
        opciones: [
          op('trenes', 'Trenes para la afición', 'Con prórroga y penaltis contemplados.', P(p.s, 0, { mas: 3, f1, f2: f1 }), 0, { c: 14, s: 3, p: [p.s, 1.05, p.f] }, { s: -2 }),
          sin('uno', 'Retrasar el último tren', 'Media hora. El maquinista es del rival y no ha protestado.', { c: -1, s: 1, m: 3 }),
          no('Que lo vean en el bar', 'El bar tiene cuarenta sillas y treinta y nueve dueños.', { s: -1, m: 3 })],
        ok: 'Perdieron 1-2. El gol se canta todavía en el tren de vuelta.' };
    } },

  { id: 'camino', w: 1.1,
    candidatos: red => ![1, 2, 3, 4].includes(mesDe(red.hoy)) ? [] : CAMINO.map(c => ({ k: c, w: 1, s: L[c] })).filter(x => red.paran(x.s)),
    hacer(red, { s }) {
      const a = Math.floor(red.hoy / 12), f1 = `${a}-06`, f2 = `${a}-09`, n = red.paran(s);
      return { lugar: s, titulo: `Ampollas en ${s[0]}`, avatar: 'camino', quien: `Hospitaleros de ${s[0]}`,
        texto: `De junio a septiembre pasan por ${s[0]} miles de peregrinos. La mitad viene a empezar y la otra mitad, a dejarlo. Los dos grupos necesitan tren, y se reconocen: unos huelen a crema solar y otros a árnica. Hoy paran ${trenes(n)}.`,
        opciones: [
          op('verano', 'Reforzar el verano', 'Con sitio para mochilas del tamaño de un tercero.', P(s, 0, { mas: 2, meses: 3, f1, f2 }), 0, { c: 18, s: 2, p: [s, 1.05], x: 'sello-camino' }, { s: -1 }),
          sin('mochila', 'Un coche para mochilas y bicis', 'Quitas asientos. Ganas una fama excelente en foros alemanes.', { c: -2, s: 1, m: 5 }),
          no('El Camino es a pie', 'Dicho desde un despacho con ascensor.', { s: -1, m: 3 })] };
    } },

  { id: 'teletrabajo', w: 1,
    candidatos: red => ['madrid', 'barcelona', 'valencia', 'sevilla', 'bilbao', 'zaragoza', 'malaga'].filter(c => red.cerca(c).size).flatMap(c => pueblosConEstacion(red).filter(p => p.hab < 60000).map(p => ({ p, c, d: km(p.s[1], p.s[2], L[c][1], L[c][2]) })).filter(x => x.d > 38 && x.d < 130)).map(x => ({ k: x.p.s[0] + x.c, w: 60 / x.d, ...x })),
    hacer(red, { p, c }) {
      const r = red.entre(p.s, c); if (r.todos < 1 || r.todos > 9 || r.mejor > 100) return null;
      const b = L[c], max = arriba5(r.mejor * 1.08 + 4);
      return { lugar: p.s, ruta: [p.s, b], titulo: `Dos días en ${b[0]}, cinco en ${p.s[0]}`, avatar: 'vecinos', quien: `Recién llegados a ${p.s[0]}`,
        texto: `Nos hemos mudado de ${b[0]} a ${p.s[0]} con dos ordenadores, un gato y la esperanza de ir a la oficina martes y jueves: ${tiempo(r.mejor)} en tren. Con ${trenes(r.todos)} la cosa va justa. El gato está felicísimo. Nosotros también lo estaríamos con uno a primera hora y otro después de la última reunión.`,
        opciones: [
          op('punta', 'Reforzar las puntas', 'Una hora de tren es oficina. Una hora de coche es una hora.', S(p.s, b, r.todos + 3, { mas: 2, max }), 9, { c: 20, s: 2, p: [p.s, 1.1, p.f], m: 12 }, { s: -1 }),
          op('uno', 'Uno más al día', 'El de primera hora. Las reuniones, que se acorten.', S(p.s, b, r.todos + 1, { mas: 1 }), 7, { c: 10, s: 1, p: [p.s, 1.04, p.f] }, { s: -1, m: 4 }),
          no('Recomendar mejor wifi', 'El gato se sienta encima del rúter.', { p: [p.s, 0.98, p.f] })] };
    } },

  { id: 'mapa-en-blanco', w: 1, enfria: 40,
    candidatos: red => siSe(red.p?.pais?.conTren > 0.05 && red.p.pais.conTren < 0.93 && red.filas.length > 50, { k: 'm' + Math.floor(red.hoy / 12), w: 1 }),
    hacer(red) {
      const v = red.p.pais.conTren, h = [...(red.p.pueblos?.values?.() ?? [])].filter(p => p.acceso < 25 && p.poblacion > 4000 && p.lon > -9.4 && p.lon < 3.35 && p.lat > 36)   // sin islas, Ceuta ni Melilla: ahí no llega el tren
        .filter(p => !(p.lon > 1.1 && p.lat < 40.2)).sort((a, b) => b.poblacion - a.poblacion).slice(0, 12), p = elegir(h, red.azar('blanco', red.hoy));
      return { lugar: p ? [corto(p.nombre), p.lon, p.lat, 6] : L.madrid, titulo: 'El mapa tiene huecos', avatar: 'ciencia', quien: 'Departamento de Geografía de una universidad pequeña',
        texto: `Hemos coloreado el mapa: morado donde hay un tren útil cerca, blanco donde no. Un ${dec((1 - v) * 100)} % de la población vive en lo blanco${p ? `, incluidos los ${miles(p.poblacion)} vecinos de ${corto(p.nombre)}` : ''}. Los alumnos preguntan si es un error de impresión. No sabemos qué decirles.`,
        opciones: [
          op('colorear', 'Colorear un trozo', 'Estaciones, paradas y enlaces donde nadie los ha puesto.', { t: 'pais' }, 16, { c: 50, s: 3 }, { s: -1 }),
          op('regional', 'Más regionales, que es por donde se empieza', 'Los trenes que sí paran.', RE('Regional', 0.05, { mas: 4 }), 11, { c: 28, s: 2, d: { R: 1.02 } }, { s: -1 }),
          no('Cambiar la leyenda', 'Ahora lo blanco significa «tranquilidad».', { s: -1 })] };
    } },

  { id: 'carga-nacional', w: 0.8, enfria: 36,
    candidatos: red => siSe(red.srv.some(sv => sv.g === 'Mercancías'), { k: 'n' + Math.floor(red.hoy / 12), w: 1 + (red.p?.demanda?.['Mercancías'] ?? 0) }),
    hacer(red) {
      const n = TIPOS.red.valor({ prod: 'Mercancías' }, red), sv = red.srv.find(v => v.g === 'Mercancías'), e = red.id.get(sv.ids[0]);
      return { lugar: e ? red.punto(e) : L.zaragoza, titulo: 'Cuatro de cada cien', avatar: 'empresa', quien: 'Asociación de cargadores por ferrocarril',
        texto: `En España el tren mueve en torno al 4 % de las mercancías; en el conjunto de la Unión Europea, alrededor del 17 %. Tú tienes ${trenes(n)} de mercancías. No hace falta alcanzar a los suizos este año: basta con dejar de perder contra uno mismo.`,
        opciones: [
          op('subir', 'Más trenes de mercancías', 'De noche, largos y sin que nadie los fotografíe.', RE('Mercancías', 0.12, { mas: 2 }), 11, { c: 35, d: { M: 1.05 } }, { s: -1, m: 4 }),
          sin('canon', 'Rebajarles el paso', 'Cobras menos por tren y confías en que vengan más.', { c: -6, d: { M: 1.03 }, m: 12 }),
          no('Dejarlo en cuatro', 'Es un número bonito.', { d: { M: 0.99 } })] };
    } },

  { id: 'navidad', w: 1.4, enfria: 24,
    candidatos: red => siSe([8, 9, 10].includes(mesDe(red.hoy)) && red.srv.some(sv => sv.g === 'Larga distancia'), { k: 'n' + Math.floor(red.hoy / 12), w: 1.5 }),
    hacer(red) {
      const f1 = `${Math.floor(red.hoy / 12)}-12`, n = TIPOS.red.valor({ prod: 'Larga distancia' }, red);
      return { lugar: L.madrid, titulo: 'Vuelve a casa por Navidad', avatar: 'plantilla', quien: 'Jefatura de Puerta de Atocha',
        texto: `En diciembre viaja todo el que tiene madre. Hoy circulan ${trenes(n)} de larga distancia y el 23 por la tarde haría falta el doble y un equipo de psicólogos. Hay quien intenta facturar un jamón. Facturar no se puede; sentarlo al lado, si paga billete, estamos mirándolo.`,
        opciones: [
          op('mas', 'Reforzar diciembre', 'Trenes extra y nadie de vacaciones. La plantilla te lo recordará en Reyes.', RE('Larga distancia', 0.05, { mas: 4, f1, f2: f1 }), 0, { c: 35, s: 3 }, { s: -2 }),
          op('hora', 'Que lleguen a la cena', 'A las nueve se sirve la sopa.', PU(92, { prod: 'Larga distancia', meses: 1, f1, f2: f1 }), 0, { c: 20, s: 2 }, { s: -2, m: 4 }),
          sin('precio', 'Subir precios esa semana', 'Pagan. Lo contarán en la cena, con tu nombre.', { c: 15, s: -3, m: 5 })],
        ok: 'El jamón llegó a tiempo. Viajó en ventanilla.' };
    } },

  { id: 'mercado', w: 0.9,
    candidatos: red => pueblosConEstacion(red).filter(p => p.hab >= 1500 && p.hab <= 30000 && p.n >= 1 && p.n <= 9).map(p => ({ k: red.codigo(p.f) || p.s[0], w: 6 / (p.n + 2), p })),
    hacer(red, { p }) {
      const d = elegir(['los lunes', 'los martes', 'los jueves', 'los sábados'], red.azar('dia', p.s[0]));
      return { lugar: p.s, titulo: `Mercado ${d.replace('los ', 'de los ')} en ${p.s[0]}`, avatar: 'campo', quien: `Puestos del mercado de ${p.s[0]}`,
        texto: `En ${p.s[0]} hay mercado ${d}: quesos, bragas de algodón y noticias frescas. Antes la gente venía en tren de toda la línea. Con ${trenes(p.n)}, viene una vez y vuelve al día siguiente, que es demasiado mercado. Pedimos poco y pagamos en género.`,
        opciones: [
          op('parar', 'Que paren un par más', 'Tres minutos por parada. A cambio, queso.', P(p.s, p.n + 2, { mas: 2 }), 8, { c: 12, s: 2, p: [p.s, 1.06, p.f] }, { s: -1 }),
          sin('oferta', 'Billete de ida y vuelta a precio de mercado', 'Mismo tren, más bolsas.', { c: -1, p: [p.s, 1.03, p.f], m: 6 }),
          no('Pedir el queso igualmente', 'Te lo dan. Con la corteza.', {})] };
    } },
];
/** Producto → su letra en los efectos cortos. */
const letra = g => Object.keys(PRODUCTOS).find(k => PRODUCTOS[k] === g) ?? 'R';

// ------------------------------------------------------------------ de la idea al encargo

const NACIONALES = new Set(['calor', 'reloj-nacional', 'cuentas', 'mapa-en-blanco', 'carga-nacional', 'navidad', 'tren-cansado']);   // no «gastan» el sitio donde se dibujan
const GENERICA = () => no('Esta vez no', 'Sin promesas y sin reproches. Bueno, con alguno.', { s: -1, m: 3 });
const marca = k => huella(0, k).toString(36);

/** Meses de plazo de una opción si se acepta en el mes `hoy`. Con ventana de fechas, manda la ventana. */
const plazoDe = (o, hoy) => (o.g?.f2 ? nMes(o.g.f2) + 1 - hoy : o.meses);

/** Escribe un encargo completo a partir de una definición, o null si con esta partida no se puede cumplir. */
function montar(red, d, id, tipo, clave) {
  const hoy = red.hoy, privadas = {}, opciones = [], metas = new Set();
  let fin = hoy + MESES_OFERTA;
  for (const o of d.opciones) {
    const ya = fijarEfecto(o.ya, red), alContado = -(ya?.c ?? 0);
    if (alContado > 0 && Number.isFinite(red.f.caja) && alContado > red.dinero(1) * 0.8) continue;
    if (!o.g) {
      opciones.push({ id: o.id, texto: o.texto, detalle: [o.nota, may(describir(ya))].filter(Boolean).join(' ') + (ya ? '.' : ''), coste: 0, plazo: null, objetivo: null, premio: '', siFalla: '' });
      privadas[o.id] = { ya, cierra: o.cierra };
      continue;
    }
    if (o.g.f1 && nMes(o.g.f1) - hoy < 2) continue;                       // llegaría sin tiempo de preparar nada
    const meses = plazoDe(o, hoy), g = concretar(o.g, red, meses);
    if (!g || g.coste + alContado > red.dinero(meses)) continue;
    const meta = textoObjetivo(g); if (metas.has(meta)) continue; metas.add(meta);
    if (g.f1) fin = Math.min(fin, Math.max(hoy + 1, nMes(g.f1) - 1));
    const premio = fijarEfecto(o.premio, red), falla = fijarEfecto(o.falla, red), F = may(describir(falla)) || 'Nada más que el mal sabor de boca';
    if (premio?.c && premio.c < g.coste * 0.35) premio.c = redondo(g.coste * 0.35);
    opciones.push({ id: o.id, texto: o.texto, objetivo: may(meta), coste: g.coste, plazo: isoDia(hoy + meses), premio: may(describir(premio)), siFalla: F,
      detalle: `${o.nota} Meta: ${meta}. ${g.f1 ? '' : `Plazo: ${meses} meses. `}${ya ? `Al aceptar: ${describir(ya)}. ` : ''}Premio: ${describir(premio)}. Si no llegas: ${F.charAt(0).toLowerCase() + F.slice(1)}.` });
    privadas[o.id] = { g, meses, premio, falla, ya, m: medida(g, red, 0) };
  }
  if (!metas.size) return null;
  if (opciones.length < 2) { const o = GENERICA(), ya = fijarEfecto(o.ya, red); opciones.push({ id: o.id, texto: o.texto, detalle: `${o.nota} ${may(describir(ya))}.`, coste: 0, plazo: null, objetivo: null, premio: '', siFalla: '' }); privadas[o.id] = { ya, cierra: o.cierra }; }
  const textoDe = typeof d.texto === 'function' ? d.texto({ red, ya: f => nMes(f) < hoy || nMes(f) === hoy && +f.slice(8) === 1 }) : d.texto;
  const uno = opciones.find(o => o.objetivo), { g, m } = privadas[uno.id];
  const s = Array.isArray(g.en) ? g.en : sitio(d.lugar);
  const ruta = d.ruta ? d.ruta.map(sitio) : g.a && g.b ? [g.a, g.b] : null;
  return {
    id, origen: tipo === 'h' ? 'historico' : 'red', titulo: d.titulo, texto: textoDe, pide: { quien: d.quien, avatar: d.avatar },
    lugar: [grado(s[1]), grado(s[2])], donde: s[0], ruta: ruta && ruta.map(p => [grado(p[1]), grado(p[2])]), serio: !!d.serio,
    fase: 'oferta', desde: isoDia(hoy), hasta: isoDia(fin), opciones, elegida: null,
    mercancias: g.prod === 'Mercancías', objetivo: { texto: uno.objetivo, ...m }, premio: uno.premio, siFalla: uno.siFalla,
    _t: d.id, _k: clave, _o: privadas, _ok: d.ok ?? '',
  };
}
const grado = x => Math.round(x * 1e4) / 1e4;
/** Marcador de un objetivo: siempre hay algo que pintar, aunque la foto no traiga con qué medirlo. */
function medida(g, red, llevo) {
  const m = medir(g, red) ?? { ok: false, valor: null, meta: g.n ?? 0, unidad: '', progreso: 0 }, total = g.meses ?? 1;
  const p = total > 1 ? Math.min(1, (llevo + (m.ok ? 0 : m.progreso * 0.9)) / total) : m.progreso;
  const r = { valor: m.valor, meta: m.meta, unidad: m.unidad, progreso: Math.round(lim(p, 0, 1) * 1000) / 1000 };
  if (total > 1) { r.meses = llevo; r.deMeses = total; }
  return r;
}

// ------------------------------------------------------------------ la partida guardada

const RAMA = () => ({ v: 1, mes: null, prop: null, trim: null, nuevos: 0, cupo: 1, ult: '', abiertos: [], hechos: [], vivos: [], pend: [], sitios: [], rec: [],
  cuenta: { cumplidos: 0, vencidos: 0, rechazados: 0, resueltos: 0, caducados: 0 } });
const RESULTADO = { c: 'cumplido', v: 'vencido', r: 'rechazado', s: 'resuelto', k: 'caducado' };
const CUENTA = { c: 'cumplidos', v: 'vencidos', r: 'rechazados', s: 'resueltos', k: 'caducados' };
const sano = x => {
  if (!x || typeof x !== 'object' || typeof x.id !== 'string' || !Array.isArray(x.opciones) || !x._o || typeof x._o !== 'object' || !Number.isFinite(nMes(x.hasta))) return false;
  if (x.fase === 'oferta') return x.opciones.every(o => o && x._o[o.id]);
  const g = x._o[x.elegida]?.g; return x.fase === 'curso' && !!g && !!TIPOS[g.t] && !!x.objetivo;
};
/** Rama propia del guardado, reparada si viene de una versión vieja o rota. */
function rama(estado) {
  let e = estado.encargos;
  if (!e || typeof e !== 'object' || Array.isArray(e)) return (estado.encargos = RAMA());
  const b = RAMA();
  for (const k in b) if (e[k] === undefined || e[k] === null && b[k] !== null || Array.isArray(b[k]) !== Array.isArray(e[k]) || b[k] && typeof b[k] !== typeof e[k]) e[k] = b[k];
  for (const k in b.cuenta) if (!Number.isFinite(e.cuenta[k])) e.cuenta[k] = 0;
  if (!e.abiertos.every(sano)) e.abiertos = e.abiertos.filter(sano);
  if (e.abiertos.length > MAX_ABIERTOS) e.abiertos.length = MAX_ABIERTOS;
  if (!e.hechos.every(Array.isArray)) e.hechos = e.hechos.filter(Array.isArray);
  e.v = 1;
  return e;
}
const TITULOS = new Map(HISTORICOS.map(h => [h.id, h.titulo])), SERIOS = new Set(HISTORICOS.filter(h => h.serio).map(h => h.id));
/** Archiva un encargo y lo quita de los abiertos. Los históricos no repiten el título: ya está en HISTORICOS. */
function archivar(e, enc, r, hoy) {
  e.abiertos = e.abiertos.filter(x => x !== enc);
  const h = enc.origen === 'historico';
  e.hechos.push(h ? [enc._t, 0, hoy, r] : [enc._t, enc._k, hoy, r, enc.titulo]);
  if (e.hechos.length > 150) { const v = e.hechos[e.hechos.length - 151]; if (v.length > 4) v.length = 4; }     // del título de los muy viejos no se acuerda nadie
  e.cuenta[CUENTA[r]]++;
}
/** Pone en marcha un efecto: el dinero, de una vez; lo demás, durante sus meses. */
function aplicar(e, ef, hoy, out) {
  if (!ef) return;
  if (ef.c) out.efectos.ingresoUnico += ef.c;
  if (ef.x && !e.rec.includes(ef.x)) { e.rec.push(ef.x); out.desbloqueos.push(ef.x); }
  if (ef.m) { const { c, x, m, ...resto } = ef; e.vivos.push({ h: hoy + m - 1, ...resto }); }
}
const aviso = (enc, que, titulo, texto, peso) => ({ id: `encargo-${enc.id}-${que}`, tipo: 'encargo', titulo, texto, lugar: enc.lugar, peso, encargo: enc.id });
/** Copia sin los campos internos: lo único que sale de aquí hacia la interfaz. */
const plano = enc => Object.fromEntries(Object.entries(enc).filter(([k]) => k[0] !== '_'));

// ------------------------------------------------------------------ API

/** evaluar() y proponer() van seguidas y con la misma foto: la segunda aprovecha la lectura de la primera, una sola vez. */
let leida = null;
function leer(foto, pulso) {
  const r = leida; leida = null;
  return r && r.f === foto && r.p === (pulso ?? null) && r.hoy === nMes(foto.fecha) + 1 && r.cuantos === cuantos(foto) ? r : new Red(foto, pulso);
}
const cuantos = f => `${f?.servicios?.length} ${f?.estaciones?.length} ${f?.obras?.length}`;

export function evaluar(estado, foto, pulso) {
  const e = rama(estado), red = new Red(foto, pulso), hoy = red.hoy, out = { avisos: [], efectos: NEUTRO(), desbloqueos: [], cumplidos: [], vencidos: [] };
  if (!Number.isFinite(hoy)) return out;
  const nuevo = e.mes === null || hoy > e.mes, cerrado = hoy - 1;
  if (nuevo) {
    e.mes = hoy;
    for (const ef of e.pend) aplicar(e, ef, hoy, out);
    e.pend = [];
    for (const enc of [...e.abiertos]) (enc.fase === 'oferta' ? mirarOferta : mirarCurso)(e, enc, red, cerrado, out);
    e.vivos = e.vivos.filter(v => v && v.h >= hoy);
    if (e.sitios.length) e.sitios = e.sitios.filter(s => hoy - s[1] < 15);
  }
  const f = out.efectos;
  for (const v of e.vivos) {
    f.satisfaccion += v.s ?? 0; f.subvencionMes += v.u ?? 0; f.costeOperacion *= v.k ?? 1;
    for (const k in v.d ?? {}) if (k in f.demanda) f.demanda[k] *= v.d[k];
    if (v.p) f.demandaPueblo[v.p[0]] = (f.demandaPueblo[v.p[0]] ?? 1) * v.p[1];
  }
  f.satisfaccion = lim(f.satisfaccion, -8, 8); f.costeOperacion = tres(lim(f.costeOperacion, 0.95, 1.05)); f.subvencionMes = redondo1(f.subvencionMes); f.ingresoUnico = redondo1(f.ingresoUnico);
  for (const k in f.demanda) f.demanda[k] = tres(lim(f.demanda[k], 0.9, 1.15));
  for (const k in f.demandaPueblo) f.demandaPueblo[k] = tres(lim(f.demandaPueblo[k], 0.85, 1.25));
  red.cuantos = cuantos(foto); leida = red;
  return out;
}
const tres = x => Math.round(x * 1000) / 1000;

function mirarOferta(e, enc, red, cerrado, out) {
  const hoy = cerrado + 1;
  // Si el jugador ya ha hecho lo que se pedía sin contestar siquiera, se le da por cumplido.
  for (const o of enc.opciones) {
    const p = enc._o[o.id]; if (!p.g || p.g.f1 || p.g.meses > 1 || p.ya?.c < 0) continue;
    const m = medir(p.g, red);
    if (m?.ok) { enc.elegida = o.id; enc.objetivo = { texto: o.objetivo, ...medida(p.g, red, 0) }; return cumplir(e, enc, p, hoy, out, 'Ni contestaste: directamente lo hiciste. '); }
  }
  const metas = enc.opciones.filter(o => enc._o[o.id].g);
  if (hoy >= nMes(enc.hasta) || metas.every(o => o.coste > red.dinero(plazoDe({ g: enc._o[o.id].g, meses: enc._o[o.id].meses }, hoy)))) {
    archivar(e, enc, 'k', hoy);
    out.avisos.push(aviso(enc, 'caduca', `Sin respuesta: ${enc.titulo}`, `Han dejado de esperar: ${enc.pide.quien}. No pasa nada, pero lo han apuntado.`, 0));
    return;
  }
  for (const o of metas) enc._o[o.id].m = medida(enc._o[o.id].g, red, 0);
  enc.objetivo = { texto: metas[0].objetivo, ...enc._o[metas[0].id].m };
}

function mirarCurso(e, enc, red, cerrado, out) {
  const hoy = cerrado + 1, p = enc._o[enc.elegida], g = p.g, m = medir(g, red), total = g.meses ?? 1;
  const cuenta = !g.f1 || cerrado >= nMes(g.f1) && cerrado <= nMes(g.f2);
  if (cuenta && m) enc._llevo = m.ok ? (enc._llevo ?? 0) + 1 : g.f1 ? enc._llevo ?? 0 : 0;
  const llevo = Math.min(enc._llevo ?? 0, total);
  enc.objetivo = { texto: enc.objetivo.texto, ...medida(g, red, llevo) };
  if (llevo >= total) return cumplir(e, enc, p, hoy, out, '');
  if (g.f1 && !cuenta && cerrado < nMes(g.f1) && enc.objetivo.progreso >= 1) enc.objetivo.progreso = 0.95;     // listo, pero falta que llegue el día
  const quedan = nMes(enc.hasta) - hoy;
  if (quedan <= 0) {
    if (!m && (enc._gracia = (enc._gracia ?? 0) + 1) <= 6) { enc.hasta = isoDia(hoy + 1); return; }              // sin con qué medir no se suspende a nadie
    if (!m) { archivar(e, enc, 'k', hoy); return; }
    return incumplir(e, enc, p, hoy, out, false);
  }
  if (quedan === 2 && !(g.f1 && enc.objetivo.progreso >= 0.95)) out.avisos.push(aviso(enc, 'plazo', `Quedan dos meses: ${enc.titulo}`, `${enc.objetivo.texto}. Vas por ${marcador(enc.objetivo)}.`, 1));
}
const marcador = o => (o.deMeses ? `${o.meses} de ${o.deMeses} meses` : o.valor === null ? 'donde ibas' : `${dec(o.valor)} de ${dec(o.meta)}${/^%/.test(o.unidad) ? ' ' : ' '}${o.unidad}`);

function cumplir(e, enc, p, hoy, out, antes) {
  archivar(e, enc, 'c', hoy);
  aplicar(e, p.premio, hoy, out);
  enc.objetivo.progreso = 1;
  out.cumplidos.push({ ...plano(enc), resultado: 'cumplido' });
  out.avisos.push(aviso(enc, 'cumplido', `Cumplido: ${enc.titulo}`, `${antes}${enc._ok || GRACIAS[Math.floor(azar(0, enc.id) * GRACIAS.length)].replace('#', enc.pide.quien)} ${may(describir(p.premio))}.`.trim(), 2));
}
function incumplir(e, enc, p, hoy, out, renuncia) {
  archivar(e, enc, 'v', hoy);
  if (renuncia) e.pend.push(p.falla); else aplicar(e, p.falla, hoy, out);
  const v = { ...plano(enc), resultado: 'vencido' };
  out.vencidos?.push(v);
  out.avisos.push(aviso(enc, 'vencido', `${renuncia ? 'Renuncia' : 'No ha podido ser'}: ${enc.titulo}`,
    `${enc.serio ? `Esperaban otra cosa: ${enc.pide.quien}.` : renuncia ? `Al menos has llamado, y eso se agradece. Firma: ${enc.pide.quien}.` : PESAMES[Math.floor(azar(0, enc.id) * PESAMES.length)].replace('#', enc.pide.quien)} ${may(describir(p.falla)) || 'No hay más consecuencia'}.`, enc.serio ? 2 : 1));
  return v;
}
// «#» es quien lo pidió. Va siempre fuera de la frase, como firma: así concuerda lo mismo una alcaldía que unas familias con sombrilla.
const GRACIAS = ['Llega una carta de agradecimiento, por escrito, que hoy en día es mucho. Firma: #.', 'Se celebra sin hacer ruido, como se celebran las cosas que funcionan. Avisa: #.', 'Han retirado la pancarta. La guardan, por si acaso. Remite: #.',
  '«Ya no tenemos de qué quejarnos. Estamos buscando otra cosa.» Firma: #.', 'En el andén alguien dice «mira, pues era verdad». Toma nota: #.', 'Llega a la oficina una caja de dulces medio vacía: ha venido en tren. Remite: #.'];
const PESAMES = ['Han tachado la fecha del calendario. Ya había varias tachadas. Firma: #.', 'No se han enfadado. Es peor: no se han sorprendido. Firma: #.', 'Devuelven el ejemplar de la promesa, muy bien conservado. Remite: #.', 'Han cambiado el tiempo verbal: de «vendrá» a «iba a venir». Firma: #.', 'Se acabó el plazo. Se guardan el cartel, que era reutilizable. Firma: #.'];

export function proponer(estado, foto, pulso) {
  const e = rama(estado), red = leer(foto, pulso), hoy = red.hoy, out = { avisos: [], nuevos: [] };
  if (!Number.isFinite(hoy) || e.prop !== null && hoy <= e.prop) return out;
  e.prop = hoy;
  const trim = Math.floor(hoy / 3), quedan = 2 - hoy % 3;                    // meses que le quedan al trimestre tras este
  if (trim !== e.trim) { e.trim = trim; e.nuevos = 0; e.cupo = red.azar('cupo', trim) < 0.4 ? 1 : MAX_TRIMESTRE; }
  if (e.abiertos.length >= MAX_ABIERTOS || e.nuevos >= MAX_TRIMESTRE || !red.srv.length || !red.est.length) return out;

  for (const enc of e.abiertos) if (enc.fase === 'curso') red.deuda += (enc._o[enc.elegida].g.coste ?? 0) * (1 - enc.objetivo.progreso);
  const usados = new Set(e.hechos.map(h => h[0] + '|' + h[1]));
  for (const enc of e.abiertos) usados.add(enc._t + '|' + (enc.origen === 'historico' ? 0 : enc._k));

  const historicos = HISTORICOS.filter(h => hoy >= nMes(h.desde) && hoy <= nMes(h.hasta) && !usados.has(h.id + '|0'));
  const urgentes = historicos.filter(h => h.pronto || h.urge && nMes(h.hasta) - hoy <= 1);
  const falta = e.cupo - e.nuevos, toca = !e.abiertos.length || falta > 0 && (quedan === 0 || red.azar('toca', hoy) < 0.5);
  if (!toca && !urgentes.length) return out;

  const muchos = e.abiertos.filter(x => x.origen === 'historico').length >= 2;
  const primero = historicos.length && (urgentes.length || !muchos && red.azar('fuente', hoy) < (e.ult === 'historico' ? 0.35 : 0.75));
  const enc = primero ? deHistoria(e, red, urgentes.length ? urgentes : historicos) ?? deRed(e, red, usados) : deRed(e, red, usados) ?? deHistoria(e, red, historicos);
  if (!enc) return out;
  e.abiertos.push(enc); e.nuevos++; e.ult = enc.origen; if (!NACIONALES.has(enc._t)) e.sitios.push([enc.donde, hoy]);
  out.nuevos.push(plano(enc));
  out.avisos.push(aviso(enc, 'nuevo', enc.titulo, `${enc.pide.quien}: ${enc.texto.match(/^.*?[.?!](?=\s|$)/)?.[0] ?? enc.texto}`, enc.origen === 'historico' ? 2 : 1));
  return out;
}
/** Orden al azar en el que lo que más pesa suele salir antes. */
const sorteo = (l, peso, dado) => l.map(x => [Math.log(Math.max(1e-9, dado(x))) / Math.max(1e-6, peso(x)), x]).sort((a, b) => b[0] - a[0]).map(x => x[1]);

function deHistoria(e, red, lista) {
  const peso = h => (h.w ?? 1) * (h.urge ? 2 : 1) * (1 + 4 / (nMes(h.hasta) - red.hoy + 1)) * (e.sitios.some(s => s[0] === sitio(h.lugar)[0]) ? 0.3 : 1);
  for (const h of sorteo(lista, peso, h => red.azar('h', red.hoy, h.id))) { const enc = montar(red, h, 'h-' + h.id, 'h', 0); if (enc) return enc; }
  return null;
}
function deRed(e, red, usados) {
  const veces = new Map(), ultima = new Map();
  for (const h of e.hechos) if (h[1]) { veces.set(h[0], (veces.get(h[0]) ?? 0) + 1); ultima.set(h[0], h[2]); }
  const pobre = red.dinero(12) * 0.6 < PRECIO['Mercancías'];
  const libres = PLANTILLAS.filter(p => (!pobre || p.barata) && !e.abiertos.some(x => x._t === p.id) && !(red.hoy - ultima.get(p.id) < (p.enfria ?? 26)));
  let miradas = 0;
  for (const p of sorteo(libres, p => p.w * 0.3 ** (veces.get(p.id) ?? 0), p => red.azar('p', red.hoy, p.id))) {
    const c = p.candidatos(red).filter(c => !usados.has(p.id + '|' + marca(c.k)));
    if (c.length && ++miradas > 10) break;                               // el mes que viene se miran otras
    let intentos = 0;
    for (const v of sorteo(c, c => c.w, c => red.azar('c', red.hoy, p.id, c.k))) {
      if (++intentos > 12) break;
      const d = p.hacer(red, v); if (!d) { intentos -= 0.7; continue; }
      const nombre = sitio(d.lugar)[0];
      if (!NACIONALES.has(p.id) && (e.sitios.some(s => s[0] === nombre) || e.abiertos.some(x => x.donde === nombre))) { intentos -= 0.8; continue; }
      const enc = montar(red, { ...d, id: p.id }, `r-${p.id}-${red.hoy.toString(36)}`, 'r', marca(v.k));
      if (enc) return enc;
    }
  }
  return null;
}

export function resolver(estado, id, opcion) {
  const e = rama(estado), enc = e.abiertos.find(x => x.id === id), hoy = e.mes ?? nMes(enc?.desde);
  if (!enc) return { ok: false, motivo: 'Ese encargo ya no está abierto.', avisos: [] };
  if (enc.fase === 'curso') {
    if (opcion !== 'renunciar') return { ok: false, motivo: 'Ese encargo ya está en marcha.', encargo: plano(enc), avisos: [] };
    const out = { avisos: [] }, v = incumplir(e, enc, enc._o[enc.elegida], hoy, out, true);
    return { ok: true, encargo: v, avisos: out.avisos };
  }
  const o = enc.opciones.find(x => x.id === opcion), p = o && enc._o[opcion];
  if (!p) return { ok: false, motivo: 'Esa opción no existe en este encargo.', encargo: plano(enc), avisos: [] };
  if (p.ya) e.pend.push(p.ya);
  enc.elegida = opcion;
  if (!p.g) {
    archivar(e, enc, p.cierra === 'rechazado' ? 'r' : 's', hoy);
    return { ok: true, encargo: { ...plano(enc), resultado: p.cierra }, avisos: [aviso(enc, 'cerrado', enc.titulo, o.detalle, 0)] };
  }
  enc.fase = 'curso'; enc.desde = isoDia(hoy); enc.hasta = isoDia(hoy + plazoDe(p, hoy)); o.plazo = enc.hasta;
  enc._o = { [opcion]: { g: p.g, premio: p.premio, falla: p.falla } }; enc._llevo = 0;
  const g = p.g;
  if (Array.isArray(g.en)) {
    enc.donde = g.en[0]; enc.lugar = [grado(g.en[1]), grado(g.en[2])];
    enc.ruta = null;
  }
  if (g.a && g.b) enc.ruta = [[grado(g.a[1]), grado(g.a[2])], [grado(g.b[1]), grado(g.b[2])]];
  enc.mercancias = g.prod === 'Mercancías';
  enc.objetivo = { texto: o.objetivo, ...p.m };
  enc.premio = o.premio; enc.siFalla = o.siFalla;
  return { ok: true, encargo: plano(enc), avisos: [aviso(enc, 'aceptado', `En marcha: ${enc.titulo}`, `${o.objetivo}${p.g.f1 ? '' : `, ${antesDe(nMes(enc.hasta))}`}.`, 0)] };
}

export const abiertos = estado => (Array.isArray(estado?.encargos?.abiertos) ? estado.encargos.abiertos : []).filter(sano).map(plano);
export function historial(estado) {
  return (Array.isArray(estado?.encargos?.hechos) ? estado.encargos.hechos : []).filter(Array.isArray).map(([t, k, mes, r, titulo]) => ({
    id: k ? `r-${t}-${k}` : `h-${t}`, titulo: titulo ?? TITULOS.get(t) ?? 'Un encargo de hace mucho', fecha: Number.isFinite(mes) ? isoMes(mes) : '', origen: k ? 'red' : 'historico', resultado: RESULTADO[r] ?? 'caducado', ...(SERIOS.has(t) && { serio: true }),
  })).reverse();
}
export const cuenta = estado => ({ ...RAMA().cuenta, ...estado?.encargos?.cuenta });
/** Recuerdos ganados, con su nombre: [{ id, nombre }]. */
export const recuerdos = estado => (Array.isArray(estado?.encargos?.rec) ? estado.encargos.rec : []).map(id => ({ id, nombre: RECUERDOS[id] ?? id }));
export const _interno = { Red, TIPOS, L, CAPITALES, montar };
