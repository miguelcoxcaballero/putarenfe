// carrera.js — Los 14 niveles de la compañía: de una vía muerta al orgullo nacional.
//
// Una partida empieza con miles de trenes heredados, así que aquí no puntúa el tamaño: puntúa lo que
// CAMBIA desde que llegas. El primer mes se guarda una huella de la red (trenes por relación y producto,
// niveles de estación, puntualidad…) y todo se mide contra ella.
//
//   progreso(estado, foto, pulso, extra)  → una vez al mes en cerrarMes, DESPUÉS de pulso() y de encargos.evaluar().
//        extra = { cumplidos: evaluar().cumplidos }   opcional: encargos cumplidos este mes (lista o número)
//        → { avisos, desbloqueos:[ids nuevos], efectos:{ ingresoUnico, satisfaccion }, subida:null|ceremonia, vista }
//        Repetir el mismo mes no suma nada. Solo escribe en estado.carrera.
//   verCarrera(estado, foto?, pulso?)     → la vista para la interfaz, sin escribir nada. Con la foto del momento,
//        la barra se mueve en directo; sin ella, enseña el último cierre:
//        { nivel:0-14, nombre, lema, barra:0-1, falta:'Te faltan 2 trenes diarios.', basta:3, cumplidos:1, regla,
//          requisitos:[{ id, texto, valor, meta, unidad, marca:'2 / 4', fraccion:0-1, hecho, clave, falta, consejo }],
//          siguiente:null|{ n, nombre, lema, premio:'15 M€', desbloqueos:[…] },
//          desbloqueos:[{ id, nombre, permite, categoria, nivel, abierto, mientras, da }], historia:[{ n, nombre, fecha }] }
//   ceremonia = { n, nombre, lema, titulo, texto, cita:{ quien, texto }, placa, premio:{ ingresoUnico, texto },
//                 desbloqueos:[…], lugar:[lon,lat]|null, fecha }
//   iniciar(estado, foto, pulso)          → opcional pero recomendable al crear la partida: fija el punto de partida.
//                                           Si no se llama, el punto de partida es el primer mes que se cierra.
//   puede(estado, idDesbloqueo)           → ¿está abierto? Un id desconocido siempre vale true: aquí nada bloquea lo básico
//   abrirTodo(estado)                     → modo libre: abre el catálogo entero, sin ceremonias
//   medidas(estado, foto, pulso)          → lo que se ha mejorado respecto a lo heredado; `undefined` = la foto no lo dice
//
// Cada nivel pide «N de M» requisitos y uno de ellos, la `clave`, es obligatorio. Así caben estilos distintos:
// quien no quiere mercancías puede llegar por puntualidad. Un requisito cumplido queda sellado hasta subir de nivel.
// Si la foto no trae un dato, los requisitos que dependen de él no se piden.
//
// Campos opcionales que la foto puede añadir a un servicio: `heredado:true` (cambio de horario que no es mérito del
// jugador). No hace falta si los cambios los hace siempre él.

import { huella } from './azar.js';
import { cuenta, historial } from './encargos.js';

/* ───────── utilidades que comparte legado.js ───────── */

export const esNum = Number.isFinite;
export const entre = (x, a, b) => Math.max(a, Math.min(b, x));
export const suma = (lista, f) => { let s = 0; for (const x of lista) s += f(x) || 0; return s; };
export const media = lista => lista.length ? suma(lista, x => x) / lista.length : undefined;
export const redondea = (x, d = 0) => { const k = 10 ** d; return Math.round((x + Number.EPSILON) * k) / k; };
const lista = x => Array.isArray(x) ? x : null;

/** Número en español: 12.345,6 */
export function cifra(x, d = 0) {
  if (!esNum(x)) return '—';
  const r = Math.abs(redondea(x, d)), s = r.toFixed(d).split('.');
  const dec = d ? s[1].replace(/0+$/, '') : '';
  return (redondea(x, d) < 0 ? '−' : '') + s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (dec ? ',' + dec : '');
}
export const plural = (n, uno, varios) => `${cifra(n)} ${n === 1 ? uno : varios}`;
/** «350.000 viajeros», «1,2 millones de viajeros» */
export function personas(n, uno = 'viajero', varios = 'viajeros') {
  if (!esNum(n)) return '—';
  if (n >= 999500) { const m = redondea(n / 1e6, n < 2e7 ? 1 : 0); return `${cifra(m, 1)} ${m === 1 ? 'millón' : 'millones'} de ${varios}`; }
  const r = n >= 10000 ? Math.round(n / 1000) * 1000 : n >= 1000 ? Math.round(n / 100) * 100 : Math.round(n);
  return `${cifra(r)} ${r === 1 ? uno : varios}`;
}
export const dinero = x => `${cifra(x, Math.abs(x) < 10 ? 1 : 0)} M€`;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const nombreMes = m => MESES[m - 1] ?? '';
/** '2026-03-01' → { clave:'2026-03', anio:2026, mes:3, n:24315 } o null */
export function mesDe(fecha) {
  const m = /^(\d{4})-(\d{2})/.exec(String(fecha ?? ''));
  if (!m || +m[2] < 1 || +m[2] > 12) return null;
  return { clave: `${m[1]}-${m[2]}`, anio: +m[1], mes: +m[2], n: +m[1] * 12 + +m[2] - 1 };
}
export const fechaLarga = clave => { const m = mesDe(clave); return m ? `${nombreMes(m.mes)} de ${m.anio}` : ''; };
export const marca = (...claves) => huella(0, ...claves).toString(36);

/* ───────── geografía mínima ───────── */

const FUERA = /\b(lisboa|lisbon|porto|oporto|coimbra|faro|braga|vilar formoso|valenca|elvas|entroncamento|hendaya|hendaye|cerbere|perpi[nñ]an|perpignan|narbonne|narbona|montpellier|nimes|avignon|aviñon|marseille|marsella|toulouse|bordeaux|burdeos|bayonne|bayona sncf|biarritz|dax|pau|lyon|paris|latour|la tour|milan|ginebra|geneve|zurich)\b/;
const RAYA = [[-9.6, 41.87], [-8.87, 41.87], [-8.55, 42.04], [-8.2, 42.13], [-8.1, 41.81], [-7.2, 41.88], [-6.6, 41.95], [-6.2, 41.58], [-6.93, 41.03], [-6.8, 40.3], [-7.02, 39.67], [-7.5, 39.65], [-7.03, 38.98], [-7.05, 38.85], [-7.3, 38.45], [-7, 38.2], [-7.1, 38], [-7.5, 37.55], [-7.42, 37.1], [-9.6, 36.9]];
const PIRINEO = [[-1.79, 43.37], [-1.4, 43.1], [-.7, 42.96], [0, 42.74], [.7, 42.87], [1.4, 42.62], [1.75, 42.5], [2, 42.46], [2.5, 42.36], [3.2, 42.435]];
export const plano = t => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** ¿La estación está fuera de España? Por código de municipio, por nombre o, en último caso, por coordenadas. */
export function extranjera(e) {
  if (!e) return false;
  if (e.lon > -6.1 && e.lat < 42.2) return false;                         // casi todas: el centro, el sur y el Mediterráneo
  if (/^(0[1-9]|[1-4]\d|5[0-2])\d{3}/.test(String(e.pueblo ?? ''))) return false;
  if (FUERA.test(plano(e.nombre))) return true;
  const { lon, lat } = e;
  if (!esNum(lon) || !esNum(lat)) return false;
  let dentro = false;
  for (let i = 0, j = RAYA.length - 1; i < RAYA.length; j = i++) {
    const [xi, yi] = RAYA[i], [xj, yj] = RAYA[j];
    if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) dentro = !dentro;
  }
  if (dentro) return true;
  if (lon <= PIRINEO[0][0] || lon > 9) return lat > 44.2;
  for (let i = 1; i < PIRINEO.length; i++) {
    const [x0, y0] = PIRINEO[i - 1], [x1, y1] = PIRINEO[i];
    if (lon <= x1) return lat > y0 + (y1 - y0) * (lon - x0) / (x1 - x0);
  }
  return lat > 42.44;
}
/** Kilómetros entre dos puntos, por el camino corto y sin senos de más. */
export function kmEntre(lon0, lat0, lon1, lat1) {
  const x = (lon1 - lon0) * 111.32 * Math.cos((lat0 + lat1) * Math.PI / 360), y = (lat1 - lat0) * 110.57;
  return Math.sqrt(x * x + y * y);
}

/* ───────── huella de la red ───────── */

const alias = p => /^mercanc/i.test(p ?? '') ? 'Mercancías' : /^cercan|^rodal/i.test(p ?? '') ? 'Cercanías' : String(p ?? '');
/** Una relación es un producto y dos extremos, en cualquier orden: sobrevive a que el juego cambie los ids. */
export function relacion(s) {
  const p = lista(s?.paradas) ?? [];
  if (p.length < 2) return marca(alias(s?.producto), 'id', s?.id).slice(-5);
  const a = String(p[0]), b = String(p[p.length - 1]);
  return marca(alias(s?.producto), ...(a < b ? [a, b] : [b, a])).slice(-5);
}
function agrupa(foto) {
  const red = new Map();
  for (const s of lista(foto?.servicios) ?? []) {
    if (!s) continue;
    const t = esNum(s.trenesDia) ? Math.max(0, s.trenesDia) : 1;
    if (!(t > 0)) continue;
    const k = relacion(s);
    let g = red.get(k);
    if (!g) red.set(k, g = { k, t: 0, h: 0, v: 0, conV: false, r: 0, producto: alias(s.producto), servicio: s });
    g.t += t; g.r += s.resultadoMes || 0;
    if (s.heredado === true) g.h += t;
    if (esNum(s.viajerosMes)) { g.v += s.viajerosMes; g.conV = true; }
    if (t > (g.servicio.trenesDia ?? 0)) g.servicio = s;
  }
  return red;
}
const guardaRed = red => [...red.values()].map(g => g.k + ':' + redondea(g.t, 1)).join(' ');
function leeRed(texto) {
  const m = new Map();
  if (texto) for (const par of texto.split(' ')) { const i = par.indexOf(':'); m.set(par.slice(0, i), +par.slice(i + 1)); }
  return m;
}
const cacheRed = { texto: null, mapa: null };          // solo evita releer el mismo texto; no cambia ningún resultado
function redBase(base) {
  if (!base || base.red == null) return null;
  if (cacheRed.texto !== base.red) { cacheRed.texto = base.red; cacheRed.mapa = leeRed(base.red); }
  return cacheRed.mapa;
}

/* ───────── fotografía de partida ───────── */

function lectura(foto, pulso) {
  const est = lista(foto?.estaciones), ser = lista(foto?.servicios), mat = lista(foto?.material);
  const conPulso = pulso?.pueblos?.size > 0 && pulso.pais;
  const unidades = mat ? suma(mat, m => m?.unidades) : 0, peso = est ? suma(est, e => esNum(e?.satisfaccion) ? e.viajerosDia ?? 1 : 0) : 0;
  return {
    v: esNum(foto?.viajerosMes) ? foto.viajerosMes : undefined,
    p: esNum(foto?.puntualidad) ? foto.puntualidad : undefined,
    r: esNum(foto?.ingresosMes) && esNum(foto?.gastosMes) ? foto.ingresosMes - foto.gastosMes : undefined,
    g: esNum(foto?.gastosMes) ? foto.gastosMes : undefined,
    caja: esNum(foto?.caja) ? foto.caja : undefined,
    n: ser ? ser.length : undefined,
    est: est?.length ? suma(est, e => e?.nivel) : undefined,
    sat: peso > 0 ? suma(est, e => esNum(e?.satisfaccion) ? e.satisfaccion * (e.viajerosDia ?? 1) : 0) / peso : undefined,
    edad: unidades > 0 ? suma(mat, m => (m?.edad ?? 0) * (m?.unidades ?? 0)) / unidades : undefined,
    con: conPulso && esNum(pulso.pais.conTren) ? pulso.pais.conTren * 100 : undefined,
    tie: conPulso && pulso.pais.tiempoMedio > 0 ? pulso.pais.tiempoMedio : undefined,
    sal: conPulso ? pulso.pais.vaciada?.salvados ?? 0 : undefined,
    co2: conPulso && esNum(pulso.pais.co2Evitado) ? pulso.pais.co2Evitado : undefined
  };
}
const idObra = o => marca('obra', o?.id ?? o?.nombre);

function ramaNueva(m) {
  return { v: 1, nivel: 0, desde: m.clave, ult: '', meses: 0, base: {}, hist: { p: [], r: [] },
    ac: { prop: 0, co2: 0, enc: 0, tren: 0, obras: 0, km: 0, luz: 0, mayor: 0 }, nuevas: {}, curso: {}, hechas: '', anio: null, crece: 0,
    hechos: [], logrado: [], val: {}, fiesta: 0, casi: 0, salvos: [] };
}
/** Rellena lo que aún falte del punto de partida: la primera vez que un dato aparece, ese es el heredado. */
function completaBase(c, foto, pulso, l = lectura(foto, pulso)) {
  const b = c.base;
  for (const k in l) if (b[k] === undefined && l[k] !== undefined) b[k] = redondea(l[k], 2);
  if (b.red === undefined && lista(foto?.servicios)) b.red = guardaRed(agrupa(foto));
  if (b.obr === undefined && lista(foto?.obras)) b.obr = foto.obras.filter(o => o?.estado === 'abierta').map(idObra).join(' ');
  return l;
}
function rama(estado, foto, pulso) {
  const m = mesDe(foto?.fecha);
  if (!estado.carrera && m) { estado.carrera = ramaNueva(m); completaBase(estado.carrera, foto, pulso); }
  return estado.carrera;
}
/** Fija el punto de partida con la red tal y como se hereda. */
export function iniciar(estado, foto, pulso) { if (estado) rama(estado, foto, pulso); }

/* ───────── medidas: qué ha cambiado gracias al jugador ───────── */

const racha = (h, f) => { let n = 0; for (let i = h.length - 1; i >= 0 && f(h[i]); i--) n++; return n; };

export function medidas(estado, foto, pulso, l = lectura(foto, pulso), red = null) {
  const c = estado?.carrera, b = c?.base ?? {}, ac = c?.ac ?? {};
  const m = { meses: c?.meses ?? 0, base: b, ahora: l, hist: c?.hist ?? { p: [], r: [] }, nuevas: [], refuerzos: [] };
  const antes = redBase(b);
  if (lista(foto?.servicios) && antes) {
    red ??= agrupa(foto);
    const total = suma(red.values(), g => g.t), sinV = ![...red.values()].some(g => g.conV);
    let trenes = 0, propios = 0, merc = 0, inter = 0, lineas = 0, porId = null;
    for (const g of red.values()) {
      const base = Math.max(antes.get(g.k) ?? 0, g.h), gana = Math.max(0, g.t - base);
      if (gana < .5) continue;
      const v = sinV ? (l.v ?? 0) * g.t / (total || 1) : g.v, nueva = !antes.has(g.k) && g.h === 0;
      trenes += gana; propios += v * gana / g.t;
      if (g.producto === 'Mercancías') merc += gana;
      (nueva ? m.nuevas : m.refuerzos).push({ servicio: g.servicio, producto: g.producto, trenes: gana, viajeros: v * gana / g.t, resultado: g.r });
      if (!nueva) continue;
      if ((c.nuevas?.[g.k] ?? 0) >= 2) lineas++;
      porId ??= new Map((lista(foto.estaciones) ?? []).map(e => [e?.id, e]));
      if ((g.servicio.paradas ?? []).some(id => extranjera(porId.get(id)))) inter++;
    }
    Object.assign(m, { trenes: redondea(trenes, 1), lineas, propiosMes: Math.round(propios), mercancias: redondea(merc, 1), internacional: inter });
  }
  if (b.red != null) m.propios = ac.prop ?? 0;
  if (b.obr != null) { m.obras = ac.obras ?? 0; m.km = redondea(ac.km ?? 0, 1); m.electrificado = ac.luz ?? 0; m.mayorObra = ac.mayor ?? 0; }
  const dif = (k, signo = 1) => l[k] !== undefined && b[k] !== undefined ? signo * (l[k] - b[k]) : undefined;
  m.estaciones = dif('est'); m.satisfaccion = l.sat; m.puntualidad = l.p;
  m.conTren = dif('con'); m.tiempo = dif('tie', -1); m.salvados = dif('sal'); m.estrenos = Math.max(0, ac.tren ?? 0);
  m.pueblos = m.salvados === undefined ? undefined : m.salvados + m.estrenos; m.edad = dif('edad', -1);
  if (b.co2 !== undefined) m.co2 = redondea(ac.co2 ?? 0, 1);
  if (b.v !== undefined) m.crece = c.crece ?? 0;
  if (c?.encOk) m.encargos = ac.enc ?? 0;
  m.resultado = l.r;
  return m;
}

/* ───────── requisitos ───────── */

const REDONDOS = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
/** Redondea a una cifra que se pueda decir en voz alta. */
export function redondo(x) {
  if (!(x > 0)) return 0;
  const k = 10 ** Math.floor(Math.log10(x)), y = x / k;
  let mejor = 1;
  for (const r of REDONDOS) if (Math.abs(r - y) < Math.abs(mejor - y)) mejor = r;
  return Math.round(mejor * k);
}
/** Viajeros al mes de una línea corriente de esta partida: la vara de medir, para que valga con redes de cualquier tamaño. */
const vara = b => entre(b.v > 0 && b.n > 0 ? b.v / b.n : 60000, 15000, 400000);
const liston = (b, k, techo = 95) => Math.min(techo, Math.round((b.p ?? 88) + k));

// Cada medida sabe decirse: `texto` (el requisito), `falta` (lo que queda) y `consejo` (qué tocar para conseguirlo).
const M = {
  trenes: { unidad: 'trenes', valor: m => m.trenes, texto: x => `Añade ${plural(x, 'tren diario', 'trenes diarios')} por sentido a los que heredaste`,
    falta: d => `${plural(Math.ceil(d), 'tren diario más', 'trenes diarios más')} por sentido`, consejo: 'Sube la frecuencia donde los trenes van llenos o abre una línea.' },
  lineas: { unidad: 'líneas', valor: m => m.lineas, texto: x => x === 1 ? 'Abre una línea que no existía y mantenla dos meses' : `Ten en marcha ${cifra(x)} líneas que no existían`,
    falta: d => plural(Math.ceil(d), 'línea nueva que aguante dos meses', 'líneas nuevas que aguanten dos meses'), consejo: 'Une dos estaciones que hoy no tengan tren directo. Las barras de demanda dicen dónde.' },
  propios: { unidad: 'viajeros', valor: m => m.propios, meta: (k, b) => redondo(k * vara(b)), texto: x => `Sube a ${personas(x)} a trenes que has puesto tú`,
    falta: d => `${personas(d)} en trenes puestos por ti`, consejo: 'Cuentan las líneas nuevas y los refuerzos, desde el primer día.' },
  propiosMes: { unidad: 'viajeros al mes', valor: m => m.propiosMes, meta: (k, b) => redondo(k * vara(b)), texto: x => `Que ${personas(x)} al mes elijan trenes que has puesto tú`,
    falta: d => `${personas(d)} más al mes en tus trenes`, consejo: 'Refuerza las líneas nuevas que se llenan y revisa la tarifa de las que no.' },
  pueblos: { unidad: 'pueblos', valor: m => m.pueblos, texto: x => `Consigue que ${plural(x, 'pueblo estrene tren o deje', 'pueblos estrenen tren o dejen')} de apagarse`,
    falta: d => plural(Math.ceil(d), 'pueblo más al que le cambie la vida', 'pueblos más a los que les cambie la vida'), consejo: 'Abre estaciones donde no llega nadie y da varios trenes al día a las que ya existen: un pueblo tarda en creérselo, pero se lo cree.' },
  obras: { unidad: 'obras', valor: m => m.obras, texto: x => x === 1 ? 'Termina una obra' : `Termina ${cifra(x)} obras`,
    falta: d => plural(Math.ceil(d), 'obra terminada', 'obras terminadas'), consejo: 'Vale cualquier obra: una línea, una mejora, una electrificación o una estación.' },
  km: { unidad: 'km', valor: m => m.km, texto: x => `Abre ${cifra(x)} km de línea nueva, mejorada o electrificada`,
    falta: d => `${plural(Math.ceil(d), 'kilómetro', 'kilómetros')} de obra abierta`, consejo: 'Cuentan los kilómetros de cada obra el mes en que se abre.' },
  estaciones: { unidad: 'niveles', valor: m => m.estaciones, texto: x => `Sube ${plural(x, 'nivel', 'niveles')} de estación, sumando todas`,
    falta: d => plural(Math.ceil(d), 'ampliación de estación', 'ampliaciones de estación'), consejo: 'Amplía las estaciones que van justas; las pequeñas son las más baratas.' },
  mercancias: { unidad: 'trenes', valor: m => m.mercancias, texto: x => `Pon ${plural(x, 'tren diario', 'trenes diarios')} de mercancías que antes no había`,
    falta: d => `${plural(Math.ceil(d), 'tren', 'trenes')} de mercancías al día`, consejo: 'Los concursos de puertos y fábricas son la vía rápida.' },
  internacional: { unidad: 'líneas', valor: m => m.internacional, texto: () => 'Abre una línea que cruce la frontera',
    falta: () => 'una línea nueva con parada en Portugal o en Francia', consejo: 'Lisboa, Oporto y Perpiñán son buenos primeros destinos.' },
  crece: { unidad: 'años', valor: m => m.crece, texto: x => `Cierra ${plural(x, 'año', 'años')} con más viajeros que el anterior`,
    falta: d => plural(Math.ceil(d), 'año más de crecimiento', 'años más de crecimiento'), consejo: 'Se cuenta cada diciembre y no hace falta que sean seguidos.' },
  encargos: { unidad: 'encargos', valor: m => m.encargos, texto: x => `Cumple ${plural(x, 'encargo', 'encargos')}`,
    falta: d => plural(Math.ceil(d), 'encargo cumplido', 'encargos cumplidos'), consejo: 'Acepta los que encajen con lo que ya pensabas construir.' },
  co2: { unidad: 'mil t', valor: m => m.co2, texto: x => `Ahorra ${cifra(x)}.000 toneladas de CO₂ más que la red heredada`,
    falta: d => `${cifra(Math.ceil(d))}.000 toneladas de CO₂`, consejo: 'Cada viajero que deja el coche o el avión suma.' },
  conTren: { unidad: 'puntos', valor: m => m.conTren, meta: (k, b) => Math.max(.1, redondea((100 - (b.con ?? 80)) * k / 100, 1)), texto: x => `Lleva el tren útil a otro ${cifra(x, 1)} % de la población`, dec: 1,
    falta: d => `un ${cifra(Math.max(.1, d), 1)} % más de población con tren a mano`, consejo: 'Cuenta quien tiene un servicio útil a menos de media hora.' },
  tiempo: { unidad: 'minutos', valor: m => m.tiempo, texto: x => `Acorta en ${plural(x, 'minuto', 'minutos')} el viaje medio a la capital`, dec: 1,
    falta: d => `${cifra(Math.max(.1, d), 1)} minutos menos de viaje medio`, consejo: 'Lo mueven las líneas nuevas, las mejoras de vía y quitar transbordos.' },
  edad: { unidad: 'años', valor: m => m.edad, texto: x => `Rejuvenece el parque de trenes ${plural(x, 'año', 'años')} de media`, dec: 1,
    falta: d => `${cifra(Math.max(.1, d), 1)} años menos de edad media`, consejo: 'Compra trenes nuevos, reforma los viejos y jubila a los que ya han cumplido.' },
  satisfaccion: { unidad: 'puntos', valor: m => m.satisfaccion, meta: (k, b) => Math.min(88, Math.round((b.sat ?? 65) + k)), suelo: b => (b.sat ?? 65) - 4,
    texto: x => `Lleva la satisfacción de los viajeros a ${cifra(x)} puntos`, dec: 1,
    falta: d => `${cifra(Math.max(.1, d), 1)} puntos de satisfacción`, consejo: 'Estaciones holgadas, trenes con sitio y puntualidad.' },
  puntual: { unidad: 'meses', valor: (m, q, b) => m.puntualidad === undefined && !m.hist.p.length ? undefined : racha(m.hist.p, x => x >= liston(b, q.k)),
    texto: (x, q, b) => q.meses === 1 ? `Cierra un mes con la puntualidad en el ${liston(b, q.k)} % o más` : `Encadena ${cifra(q.meses)} meses con la puntualidad en el ${liston(b, q.k)} % o más`,
    falta: (d, x, q, b) => `${plural(Math.ceil(d), 'mes', 'meses')} seguidos al ${liston(b, q.k)} %`.replace('1 mes seguidos', '1 mes'), consejo: 'Deja margen en los horarios, mantén los trenes jóvenes y no satures las vías únicas.' },
  puntualMedia: { unidad: '%', valor: (m, q) => m.puntualidad === undefined && !m.hist.p.length ? undefined : m.hist.p.length < q.meses ? null : media(m.hist.p.slice(-q.meses)),
    meta: (k, b) => liston(b, k), suelo: b => (b.p ?? 88) - 3, dec: 1,
    texto: (x, q) => `Mantén una puntualidad media del ${cifra(x)} % durante ${q.meses === 12 ? 'un año' : 'dos años'}`,
    falta: (d, x, q) => esNum(d) ? `${cifra(Math.max(.1, d), 1)} puntos de puntualidad media` : `${q.meses === 12 ? 'un año' : 'dos años'} de historial de puntualidad`, consejo: 'Se mira la media, así que un mes malo se compensa con los buenos.' },
  verdes: { unidad: 'meses', valor: (m, q) => m.resultado === undefined && !m.hist.r.length ? undefined : q.de ? m.hist.r.slice(-q.de).filter(x => x >= 0).length : racha(m.hist.r, x => x >= 0),
    texto: (x, q) => q.meses === 1 ? 'Cierra un mes ingresando más de lo que gastas' : q.de ? `Cierra en verde ${cifra(q.meses)} de los últimos ${cifra(q.de)} meses` : `Encadena ${cifra(q.meses)} meses en verde`,
    falta: d => plural(Math.ceil(d), 'mes más en verde', 'meses más en verde'), consejo: 'Mira qué líneas pierden dinero y decide cuáles lo merecen: no todas tienen que ganarlo.' }
};

// Lo mismo que `texto`, en tres o cuatro palabras: es lo que se lee en la ficha de la carrera.
const CORTO = {
  trenes: x => `${plural(x, 'tren', 'trenes')} más al día`, lineas: x => plural(x, 'línea nueva', 'líneas nuevas'),
  propios: x => `${personas(x)} en tus trenes`, propiosMes: x => `${personas(x)} al mes en tus trenes`,
  pueblos: x => plural(x, 'pueblo que revive', 'pueblos que reviven'), obras: x => plural(x, 'obra terminada', 'obras terminadas'), km: x => `${cifra(x)} km de obra`,
  estaciones: x => plural(x, 'mejora de estación', 'mejoras de estación'), mercancias: x => `${plural(x, 'mercancías', 'mercancías')} más al día`, internacional: () => 'Una línea al extranjero',
  crece: x => `${plural(x, 'año', 'años')} con más viajeros`, encargos: x => plural(x, 'encargo cumplido', 'encargos cumplidos'), co2: x => `${cifra(x)}.000 t de CO₂ menos`,
  conTren: x => `${cifra(x, 1)} % más de población con tren`, tiempo: x => `${plural(x, 'minuto', 'minutos')} menos de viaje`, edad: x => `Trenes ${plural(x, 'año', 'años')} más jóvenes`,
  satisfaccion: x => `Satisfacción ${cifra(x)}`, puntual: (x, q, b) => `Puntualidad ${liston(b, q.k)} %${q.meses > 1 ? `, ${q.meses} meses` : ''}`, puntualMedia: (x, q) => `Puntualidad ${cifra(x)} %, ${q.meses === 12 ? 'un año' : 'dos años'}`,
  verdes: (x, q) => q.meses === 1 ? 'Un mes con beneficio' : q.de ? `${cifra(q.meses)} de ${cifra(q.de)} meses con beneficio` : `${cifra(q.meses)} meses con beneficio`
};

// [medida, cantidad] o [medida, { meses, k|de }]. El primero de cada lista es la clave.
const pide = (...qs) => qs.map(([tipo, q], i) => ({ tipo, clave: i === 0, ...(typeof q === 'object' ? { ...q, x: q.x ?? (tipo === 'puntualMedia' ? q.k : q.meses) } : { x: q }) }));

/* ───────── desbloqueos ───────── */

export const CATEGORIAS = { obra: 'Obra', estacion: 'Estaciones', servicio: 'Servicios', material: 'Trenes', mercancias: 'Mercancías', politica: 'Políticas', honor: 'Honores' };

// `da` es lo mismo que `permite`, pero para que lo lea el juego. `mientras` recuerda que nada básico está cerrado.
export const DESBLOQUEOS = [
  { id: 'macetas', nivel: 1, categoria: 'estacion', nombre: 'Pintura y macetas', permite: 'Arreglo exprés de apeaderos: un mes, poco dinero y viajeros más contentos donde menos se lo esperan.', mientras: 'Las ampliaciones de estación de siempre están abiertas desde el primer día.', da: { reformaExpres: true } },
  { id: 'politicas-anden', nivel: 1, categoria: 'politica', nombre: 'Políticas de andén', permite: 'Se abre otra hoja del catálogo de políticas: medidas pequeñas que se notan en el andén. Todas tienen algo bueno y algo que te echarán en cara.', mientras: 'Las políticas básicas están abiertas desde el primer día.', da: { politicas: 'anden' } },
  { id: 'apartaderos', nivel: 2, categoria: 'obra', nombre: 'Apartaderos de cruce', permite: 'En vía única, un tren espera al otro sin que nadie se enfade: más frecuencia sin duplicar la línea.', mientras: 'Duplicar la vía entera también se puede; sale más caro.', da: { apartaderos: true } },
  { id: 'trenes-de-fiesta', nivel: 2, categoria: 'servicio', nombre: 'Trenes de fiesta', permite: 'Refuerzos de unos días para las Fallas, San Fermín, la Feria de Abril o el Pilar.', mientras: 'Las frecuencias normales se pueden subir en cualquier momento.', da: { refuerzosFiesta: true } },
  { id: 'catenaria-expres', nivel: 3, categoria: 'obra', nombre: 'Catenaria exprés', permite: 'Dos trenes de tendido trabajando a la vez: electrificar tarda una quinta parte menos.', mientras: 'Electrificar se puede desde el principio, al ritmo de toda la vida.', da: { plazoElectrificacion: .8 } },
  { id: 'concurso-mercancias', nivel: 3, categoria: 'mercancias', nombre: 'Concursos de mercancías', permite: 'Puertos, acerías y fábricas de coches sacan su carga a concurso: contratos de varios años con precio cerrado.', mientras: 'Los mercancías sueltos se programan como cualquier otro tren.', da: { concursos: true } },
  { id: 'tunel-largo', nivel: 4, categoria: 'obra', nombre: 'Túneles largos', permite: 'Perfora hasta 20 km de una vez. La sierra deja de decidir por ti.', mientras: 'Hasta 8 km, los túneles están disponibles desde el primer día.', da: { tunelMaxKm: 20 } },
  { id: 'cantina', nivel: 4, categoria: 'estacion', nombre: 'Cantina y locales', permite: 'Alquila locales en el vestíbulo: ingresos fijos y esperas con croquetas.', mientras: 'Las estaciones funcionan igual sin locales.', da: { locales: true } },
  { id: 'cadencia', nivel: 5, categoria: 'servicio', nombre: 'Horario cadenciado', permite: 'Trenes al mismo minuto de cada hora, todo el día. Un horario que se aprende sin mirarlo atrae a quien no miraba horarios.', mientras: 'Los horarios se pueden ajustar a mano, tren a tren.', da: { cadencia: true } },
  { id: 'politicas-red', nivel: 5, categoria: 'politica', nombre: 'Políticas de red', permite: 'Medidas que cambian la compañía entera, no una estación. Cuestan más y se notan en todas partes.', mientras: 'Las políticas que ya tenías siguen donde estaban.', da: { politicas: 'red' } },
  { id: 'viaducto-singular', nivel: 6, categoria: 'obra', nombre: 'Viaductos singulares', permite: 'Arcos de cientos de metros para cruzar el embalse por donde querías y no por donde se podía.', mientras: 'Los viaductos de pilares normales están abiertos desde el principio.', da: { vanoMaxM: 400 } },
  { id: 'av2030', nivel: 6, categoria: 'material', nombre: 'Trenes AV 2030', permite: 'Encarga la nueva generación de alta velocidad: más plazas, menos consumo y olor a nuevo.', mientras: 'El resto del catálogo está disponible en su fecha.', da: { modelos: ['av2030'] } },
  { id: 'autopista-ferroviaria', nivel: 7, categoria: 'mercancias', nombre: 'Autopista ferroviaria', permite: 'Camiones enteros encima del tren, con el conductor durmiendo. Exige gálibo y vías de 750 metros.', mientras: 'El resto de mercancías no cambia.', da: { autopista: true } },
  { id: 'intercambiador', nivel: 7, categoria: 'estacion', nombre: 'Intercambiadores', permite: 'Metro, autobús y bici bajo el mismo techo: la estación llega a barrios que antes le quedaban lejos.', mientras: 'Cada estación atrae a su entorno como siempre.', da: { radioEstacion: 1.35 } },
  { id: 'tren-nocturno', nivel: 8, categoria: 'servicio', nombre: 'Trenes nocturnos', permite: 'Coches cama y literas entre las costas: el viaje largo deja de costar un día.', mientras: 'De día se puede llegar a los mismos sitios.', da: { nocturnos: true } },
  { id: 'coche-restaurante', nivel: 8, categoria: 'servicio', nombre: 'Coche restaurante', permite: 'Mantel, cubierto de metal y menú de la tierra por la que se pasa. Sube la tarifa que la gente acepta.', mientras: 'La cafetería y el bocadillo siguen a bordo.', da: { restaurante: true } },
  { id: 'estacion-de-autor', nivel: 9, categoria: 'estacion', nombre: 'Estaciones de autor', permite: 'Concurso de arquitectura para una estación que salga en las guías. Atrae turismo, orgullo y, casi seguro, un sobrecoste.', mientras: 'Las ampliaciones normales llegan hasta el último nivel.', da: { estacionAutor: true } },
  { id: 'barrio-estacion', nivel: 9, categoria: 'estacion', nombre: 'Barrio de la estación', permite: 'Urbaniza los terrenos ferroviarios que sobran: vivienda, parque y viajeros a pie. El soterramiento que pedirán los vecinos no está incluido.', mientras: 'La ciudad crece sola alrededor de una buena estación, solo que más despacio.', da: { barrio: true } },
  { id: 'taller-propio', nivel: 10, categoria: 'material', nombre: 'Gran reforma en taller propio', permite: 'Rejuvenece un tren veterano por una fracción de lo que cuesta uno nuevo.', mientras: 'Comprar trenes y mantenerlos se puede siempre.', da: { granReforma: true } },
  { id: 'librea-historica', nivel: 10, categoria: 'material', nombre: 'Libreas de época', permite: 'Pinta una composición con los colores de otros tiempos. No corre más, pero la fotografían más.', mientras: 'La librea oficial se aplica sola.', da: { libreas: true } },
  { id: 'tunel-base', nivel: 11, categoria: 'obra', nombre: 'Túneles de base', permite: 'Cruza una cordillera entera por debajo, sin límite de longitud. Diez años de obra y veinte minutos de radio sin cobertura.', mientras: 'Hasta 20 km se perfora desde el nivel 4.', da: { tunelMaxKm: 60 } },
  { id: 'via-350', nivel: 11, categoria: 'obra', nombre: 'Líneas a 350 km/h', permite: 'Trazado, catenaria y señalización para ir más deprisa que nadie en Europa.', mientras: 'Hasta 300 km/h se construye desde el principio.', da: { velocidadMax: 350 } },
  { id: 'apertura-internacional', nivel: 12, categoria: 'servicio', nombre: 'Acuerdos internacionales', permite: 'Reparte ingresos y horarios con Portugal y Francia: las líneas que cruzan la frontera llenan más y cuestan menos.', mientras: 'Cruzar la frontera ya se puede; sin acuerdo, el peaje lo pagas entero.', da: { internacional: true } },
  { id: 'tren-crucero', nivel: 12, categoria: 'servicio', nombre: 'Tren crucero', permite: 'Una semana, pocas camas y paradas en pueblos que no tienen prisa. Deja dinero donde no llega el turismo.', mientras: 'Los trenes corrientes también llevan turistas.', da: { crucero: true } },
  { id: 'tren-bateria', nivel: 13, categoria: 'material', nombre: 'Trenes de batería', permite: 'Circulan sin humo donde no llega la catenaria y se recargan al volver bajo ella.', mientras: 'Los híbridos y los diésel siguen llegando a todas partes.', da: { modelos: ['bateria'] } },
  { id: 'mando-nacional', nivel: 13, categoria: 'obra', nombre: 'Puesto de mando nacional', permite: 'Toda la red en una sala: los retrasos se frenan antes de contagiarse.', mientras: 'Cada zona regula lo suyo, como siempre.', da: { recuperaRetrasos: 1.25 } },
  { id: 'linea-con-nombre', nivel: 14, categoria: 'honor', nombre: 'Una línea con tu nombre', permite: 'Bautiza una línea. Saldrá así en los paneles y lo dirá la megafonía, con su acento.', mientras: 'Las líneas se pueden renombrar siempre; esta, con placa.', da: { lineaConNombre: true } },
  { id: 'dia-del-tren', nivel: 14, categoria: 'honor', nombre: 'Día del tren', permite: 'Una jornada al año de puertas abiertas: banda de música, cabinas llenas de niños y tortilla, como el primer día.', mientras: 'Los trenes se dejan querer el resto del año.', da: { diaDelTren: true } }
].map(d => ({ ...d, grupo: CATEGORIAS[d.categoria] }));
const POR_ID = new Map(DESBLOQUEOS.map(d => [d.id, d]));

/* ───────── los 14 niveles ───────── */

export const INICIO = { n: 0, id: 'via-muerta', nombre: 'Vía muerta', lema: 'Heredas una red enorme y la fama de un andén sin marquesina.' };

export const NIVELES = [
  { id: 'apeadero', nombre: 'Apeadero con encanto', lema: 'Un banco, una marquesina y alguien que ya te espera.', premio: 10, basta: 2,
    pide: pide(['trenes', 4], ['puntual', { meses: 1, k: -2 }], ['verdes', { meses: 1 }]),
    titulo: 'Alguien ha venido a verte llegar',
    texto: 'El primer tren que has puesto se ha estrenado como se estrenan las cosas importantes: con una tortilla y sin cortar ninguna cinta, porque nadie encontró las tijeras. En {lugar} han subido cuatro viajeros, un perro y una maceta. Los cuatro han dicho que mañana vuelven. El perro no ha querido hacer declaraciones.',
    cita: ['El jefe de estación', 'Llevo veinte años anunciando supresiones. Hoy he anunciado un tren más y me ha temblado la voz.'],
    placa: 'Aquí paró un tren de más' },
  { id: 'apartadero', nombre: 'Apartadero con aspiraciones', lema: 'Dos vías: una para pasar y otra para soñar.', premio: 15, basta: 3,
    pide: pide(['lineas', 1], ['propios', 3], ['puntual', { meses: 2, k: -1 }], ['encargos', 1]),
    titulo: 'Los importantes, a esperar',
    texto: 'Un apartadero es el sitio donde un tren espera a que pase otro más importante. Has tenido la descortesía de abrir {linea}, y ahora los que esperan son los importantes. En el bar se ha debatido si esto es progreso. Ha ganado el sí por siete votos a uno, y el uno era del taxista.',
    cita: ['Una viajera con dos bolsas', 'Antes el horario cabía en una servilleta. Ahora hay que darle la vuelta.'],
    placa: 'Primera línea nueva' },
  { id: 'tercera', nombre: 'Estación de tercera', lema: 'Billete barato, asiento duro y conversación incluida.', premio: 20, basta: 3,
    pide: pide(['trenes', 20], ['pueblos', 5], ['verdes', { meses: 3 }], ['puntual', { meses: 3, k: 0 }]),
    titulo: 'Se vuelve a encender la luz del andén',
    texto: 'La tercera clase desapareció hace décadas, pero el título se da por méritos: es la primera estación en la que nadie pregunta si el tren va a venir, sino cuál. En {pueblo} han vuelto a encender la farola del andén. Había un nido de golondrinas dentro y se ha decidido, por unanimidad, alumbrar con la de al lado.',
    cita: ['Una vecina de {pueblo}', 'Pedimos un tren. Nos han puesto un tren. Estamos buscando la trampa.'],
    placa: 'Aquí ya no se pregunta si viene, sino cuál' },
  { id: 'cantina', nombre: 'Estación con cantina', lema: 'Café de puchero y la primera obra con la valla devuelta.', premio: 25, basta: 3,
    pide: pide(['obras', 1], ['propios', 25], ['satisfaccion', 2], ['lineas', 3]),
    titulo: 'Terminada quiere decir terminada',
    texto: 'Has acabado {obra}. No «avanza a buen ritmo», no «entra en su fase final»: acabada, con los operarios en casa y la valla devuelta. Para celebrarlo reabre la cantina. El café sabe a caldera y el bocadillo tiene la edad de la concesión, pero hay cola, y donde hay cola hay estación.',
    cita: ['La capataz de la obra', 'Me piden que explique por qué hemos acabado. No tengo precedentes.'],
    placa: 'Primera obra terminada' },
  { id: 'empalme', nombre: 'Estación de empalme', lema: 'Si hay que hacer transbordo, que sea contigo.', premio: 30, basta: 3,
    pide: pide(['lineas', 5], ['trenes', 60], ['conTren', 3], ['verdes', { meses: 6, de: 12 }], ['estaciones', 5]),
    titulo: 'El arte de llegar a la vez',
    texto: 'Empalmar es lo más difícil del ferrocarril: que dos trenes que no se conocen lleguen a la misma hora al mismo sitio. Con {lineas} líneas nuevas en marcha ya hay quien hace transbordo por gusto. Venta de Baños nació así, alrededor de un cruce de vías donde no había pueblo. Tú, de momento, has conseguido que en {lugar} el bar abra los domingos.',
    cita: ['Un viajero con enlace de siete minutos', 'He llegado con tiempo. Me he sentado. No sabía qué hacer con las manos.'],
    placa: 'Cinco líneas donde no había' },
  { id: 'cabecera', nombre: 'Cabeza de línea', lema: 'Donde los demás dan la vuelta, tú empiezas.', premio: 40, basta: 3,
    pide: pide(['propiosMes', 13], ['pueblos', 45], ['obras', 3], ['puntual', { meses: 6, k: 1 }], ['encargos', 5]),
    titulo: 'Más bancos, por favor',
    texto: 'En una cabeza de línea se hacen tres cosas: limpiar el tren, girar los asientos y decidir adónde se va mañana. {viajeros} han subido ya a trenes que no existían antes de ti. Puestos en fila ocuparían {cola} km de andén, con una sola máquina de café, probablemente fuera de servicio.',
    cita: ['La encargada de los andenes', 'Es la primera vez que ponemos bancos. Lo normal era quitarlos para pasar la pulidora.'],
    placa: 'Aquí empieza la línea' },
  { id: 'nudo', nombre: 'Nudo ferroviario', lema: 'Todos los trenes pasan por aquí, y algunos hasta a su hora.', premio: 50, basta: 3,
    pide: pide(['trenes', 180], ['mercancias', 6], ['lineas', 10], ['tiempo', 1], ['verdes', { meses: 9, de: 12 }]),
    titulo: 'La pantalla se ha quedado pequeña',
    texto: 'Un nudo se mide por lo que pasa cuando falla: si {nudo} estornuda, media España llega tarde. Has añadido {trenes} trenes diarios por sentido a una red que ya se quejaba antes de ti. El puesto de mando ha pedido una pantalla más grande y una silla con reposacabezas. Se les han concedido las dos cosas y todavía no se fían.',
    cita: ['El regulador del turno de noche', 'Hay tantas luces en mi pantalla que mi hija cree que trabajo en la feria.'],
    placa: 'Cruce de caminos de hierro' },
  { id: 'expreso', nombre: 'Expreso de medianoche', lema: 'Literas, revisor con linterna y amanecer con mar.', premio: 60, basta: 3,
    pide: pide(['propiosMes', 25], ['satisfaccion', 5], ['edad', 1.5], ['estaciones', 20], ['mercancias', 12]),
    titulo: 'La compañía que no duerme',
    texto: 'Cada mes, {viajerosMes} eligen trenes que pusiste tú. Y a cierta hora la red se queda vacía, con la luna en los carriles y cara de oportunidad. Los últimos trenes nocturnos españoles dejaron de circular en 2020. Los tuyos todavía no tienen sábanas, pero ya tienen quien discuta por la litera de abajo.',
    cita: ['Un revisor jubilado, voluntario', 'Yo despertaba a la gente con una frase: “Buenos días, hay mar”. La tengo guardada.'],
    placa: 'Prohibido roncar en la litera de arriba' },
  { id: 'primera', nombre: 'Estación de primera', lema: 'Mármol, reloj de dos caras y una placa que alguien tendrá que limpiar.', premio: 75, basta: 4,
    pide: pide(['pueblos', 110], ['crece', 5], ['puntualMedia', { meses: 12, k: 2 }], ['lineas', 18], ['encargos', 12]),
    titulo: 'Una mesa más en la escuela',
    texto: 'Las estaciones de primera se reconocían por el reloj, la marquesina y la sala de espera con estufa. Tú has llegado por otro camino: a {pueblos} pueblos les ha cambiado la suerte. En {pueblo} vuelve a haber lista de espera en la guardería, aunque la lista sea de dos. Los vecinos han propuesto dedicarte una calle. De momento es un callejón, pero con mucha luz.',
    cita: ['La maestra de {pueblo}', 'Este curso hemos tenido que pedir otra mesa. Una. Pero la hemos pedido.'],
    placa: 'Primera clase para todos' },
  { id: 'deposito', nombre: 'Casa con depósito', lema: 'Placa giratoria, olor a grasa y trenes que salen mejor de lo que entraron.', premio: 90, basta: 4,
    pide: pide(['km', 300], ['verdes', { meses: 20, de: 24 }], ['conTren', 7], ['co2', 1500], ['obras', 8]),
    titulo: 'Detrás de la taquilla estaba el manual',
    texto: 'Toda compañía seria tiene un depósito: el sitio donde los trenes duermen, se curan y oyen hablar mal de otros trenes. Con {km} km de obra abiertos, el tuyo ya no improvisa. El torno de ruedas funciona, el foso está seco y ha aparecido, detrás de una taquilla, el manual que llevaban dieciséis años buscando. Estaba en alemán. Ahora hay clases los jueves.',
    cita: ['La jefa del taller', 'Nos han comprado herramienta nueva. La vieja la hemos enmarcado.'],
    placa: 'Aquí duermen los trenes' },
  { id: 'general', nombre: 'Línea general', lema: 'Vía doble, traviesa nueva y nadie que se atreva a llamarla ramal.', premio: 110, basta: 4,
    pide: pide(['km', 600], ['tiempo', 3], ['crece', 9], ['obras', 15], ['satisfaccion', 8]),
    titulo: 'Esta semana se ha gastado tinta',
    texto: '«Línea general» es el nombre que los ferroviarios reservan para la vía por la que pasa lo que importa. {km} km de obra tuya la han ensanchado. En los pueblos se vuelve a quedar «cuando pase el tren», que es como se quedaba antes de tener reloj y como se queda cuando uno se fía. El mapa de la sala de reuniones ha tenido que imprimirse en una hoja más grande.',
    cita: ['La cartógrafa de la casa', 'Llevo toda la vida borrando líneas. Esta semana he dibujado.'],
    placa: 'Por aquí pasa lo que importa' },
  { id: 'internacional', nombre: 'Término internacional', lema: 'Bocadillo, frontera y un cambio de ancho sin despertarse.', premio: 130, basta: 4,
    pide: pide(['propios', 7000], ['pueblos', 190], ['puntualMedia', { meses: 12, k: 3 }], ['estaciones', 50], ['lineas', 35]),
    titulo: 'Carta de Lisboa, con receta',
    texto: 'El ancho de vía español se decidió en 1844, y desde entonces la frontera ha sido el sitio donde todo el mundo se bajaba. {viajeros} después, al otro lado del Pirineo y de la Raya preguntan por tus horarios. Han llegado cartas de Perpiñán y de Lisboa. Una trae un plano de vías; la otra, una receta de bacalao. Se han contestado las dos el mismo día.',
    cita: ['La intérprete de la estación', '“Transbordo” se dice igual en portugués. “Perdonen las molestias”, casi, y hay que ver cuánto se entiende.'],
    placa: 'Fin de trayecto, principio de otro' },
  { id: 'columna', nombre: 'Columna vertebral', lema: 'Quítala del mapa y el país se cae de lado.', premio: 160, basta: 4,
    pide: pide(['pueblos', 250], ['internacional', 1], ['conTren', 10], ['mercancias', 25], ['encargos', 30]),
    titulo: 'Un país que se tiene en pie',
    texto: 'Hay un experimento que se hace con los mapas: borrar una red y mirar si el país se sigue entendiendo. Con la tuya, no. A {pueblos} pueblos les ha cambiado el rumbo desde que llegaste. En {pueblo} se presentó en fiestas una pareja que no era de allí y que ahora lo es. Las estadísticas no tienen casilla para eso. El tren sí: solo ida.',
    cita: ['Un geógrafo con los dedos manchados', 'He retirado la palabra “vaciada” de tres mapas. El cuarto lo estoy negociando.'],
    placa: 'Lo que sostiene no se ve' },
  { id: 'orgullo', nombre: 'Orgullo nacional', lema: 'El tren del que presumen hasta los que van en coche.', premio: 250, basta: 5,
    pide: pide(['crece', 18], ['propiosMes', 100], ['km', 900], ['pueblos', 320], ['puntualMedia', { meses: 24, k: 4 }], ['verdes', { meses: 30, de: 36 }]),
    titulo: 'Fue un martes, en un andén pequeño',
    texto: 'Han pasado {anios} desde la vía muerta. La gente dice «nuestros trenes» sin bajar la voz, los niños se saben los números de serie y en las comidas de Navidad se discute de frecuencias en lugar de discutir. Nadie sabe decir cuándo ocurrió. Probablemente un martes, en un andén pequeño, el día que un tren llegó a su hora y no le extrañó a nadie.',
    cita: ['La dueña del bisnieto de aquel perro', 'Sube solo. Se sienta junto a la ventana. Ya no se marea.'],
    placa: 'ten fe. Y la tuvieron' }
].map((n, i) => ({ n: i + 1, ...n, desbloqueos: DESBLOQUEOS.filter(d => d.nivel === i + 1).map(d => d.id) }));
/** Meses de reposo entre ceremonias: para que cada nivel se disfrute y dé tiempo a probar lo que abre. */
export const reposo = n => n <= 5 ? 2 : 6;
export const nivelDe = n => n > 0 ? NIVELES[Math.min(n, NIVELES.length) - 1] : INICIO;
/** Los premios se ajustan al tamaño de la compañía heredada. */
const importe = (nivel, base) => redondo(nivel.premio * entre((base.g ?? 295) / 295, .25, 2));

/* ───────── evaluación ───────── */

const idReq = q => q.tipo + (q.meses ? '-' + q.meses : '-' + q.x);

function requisitos(nivel, m, c) {
  const b = c.base, salida = [];
  for (const q of nivel.pide) {
    const def = M[q.tipo], id = idReq(q), meta = def.meta ? def.meta(q.x, b) : q.x;
    const bruto = m ? def.valor(m, q, b) : c.val[id];
    if (bruto === undefined) continue;                                   // la foto no lo dice: no se pide
    const hay = bruto !== null, valor = hay ? Math.max(def.suelo ? -Infinity : 0, bruto) : 0;
    const suelo = def.suelo ? Math.min(def.suelo(b), meta - 1) : 0;
    const sellado = c.hechos.includes(id), hecho = sellado || hay && valor >= meta - 1e-9;
    const fraccion = hecho ? 1 : hay ? entre((valor - suelo) / (meta - suelo), 0, .99) : entre((c.hist.p.length || 0) / q.meses * .5, 0, .5);
    const v = redondea(valor, def.dec ?? 0);
    const enseña = x => q.tipo === 'propios' || q.tipo === 'propiosMes' ? personas(x).replace(/ (de )?viajeros?$/, '') : cifra(x, def.dec ?? 0);
    salida.push({
      id, medida: q.tipo, clave: q.clave, texto: def.texto(meta, q, b) + '.', corto: CORTO[q.tipo](meta, q, b), valor: v, meta, unidad: def.unidad,
      marca: hecho && !hay ? 'hecho' : `${enseña(hecho ? Math.max(valor, sellado ? meta : 0) : valor)} / ${enseña(meta)}`,
      fraccion: redondea(fraccion, 3), hecho,
      falta: hecho ? '' : def.falta(hay ? meta - valor : NaN, meta, q, b), consejo: def.consejo, bruto
    });
  }
  return salida;
}
const unir = l => l.length < 2 ? l[0] ?? '' : l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1];

function juzga(nivel, reqs, espera = 0) {
  const basta = Math.min(nivel.basta, reqs.length), cumplidos = reqs.filter(r => r.hecho).length;
  const clave = reqs.find(r => r.clave), claveOk = !clave || clave.hecho;
  const pasa = reqs.length >= 2 && claveOk && cumplidos >= basta;
  // La barra suma la clave y los mejores de los demás, que es justo lo que hace falta para pasar.
  const resto = reqs.filter(r => r !== clave).sort((a, b) => b.fraccion - a.fraccion);
  const cuentan = clave ? [clave, ...resto.slice(0, Math.max(0, basta - 1))] : resto.slice(0, basta);
  const pendientes = cuentan.filter(r => !r.hecho).sort((a, b) => b.clave - a.clave || b.fraccion - a.fraccion);
  const barra = reqs.length < 2 ? 0 : pasa ? 1 : Math.min(.99, suma(cuentan, r => r.fraccion) / (cuentan.length || 1));
  let falta = '';
  if (reqs.length < 2) falta = 'La carrera avanzará cuando haya datos de la red.';
  else if (pasa) falta = espera > 0 ? `Todo listo. La placa está en el grabador: ceremonia dentro de ${plural(espera, 'mes', 'meses')}.` : 'Todo listo: el nivel se celebra al cerrar el mes.';
  else if (pendientes.length === 1) falta = `Solo te falta esto: ${pendientes[0].falta}.`;
  else falta = `Te faltan ${pendientes.length} cosas. La más cercana: ${[...pendientes].sort((a, b) => b.fraccion - a.fraccion)[0].falta}.`;
  return { basta, cumplidos, pasa, barra: redondea(barra, 3), falta, pendientes };
}

/** Meses que faltan para la siguiente ceremonia, si ya está todo cumplido. */
function espera(c) {
  const u = mesDe(c.logrado.at(-1)?.[1]), hoy = mesDe(c.ult);
  return u && hoy ? Math.max(0, u.n + reposo(c.nivel + 1) - hoy.n) : 0;
}
function monta(c, m) {
  const actual = nivelDe(c.nivel), prox = NIVELES[c.nivel], libre = !!c.libre;
  const vista = {
    nivel: c.nivel, nombre: actual.nombre, lema: actual.lema, barra: 1, falta: 'No queda nivel por subir. Queda seguir mereciéndolo.', basta: 0, cumplidos: 0, regla: '', requisitos: [], siguiente: null,
    desbloqueos: DESBLOQUEOS.map(d => ({ ...d, abierto: libre || d.nivel <= c.nivel })),
    historia: c.logrado.map(([n, fecha]) => ({ n, nombre: nivelDe(n).nombre, fecha }))
  };
  if (!prox) return vista;
  const reqs = requisitos(prox, m, c), j = juzga(prox, reqs, espera(c));
  Object.assign(vista, { barra: j.barra, falta: j.falta, basta: j.basta, cumplidos: j.cumplidos, requisitos: reqs.map(({ bruto, ...r }) => r),
    regla: j.basta >= reqs.length ? 'Hacen falta todos.' : `Basta con cumplir ${j.basta} de ${reqs.length}; el marcado como clave es obligatorio.`,
    proximos: NIVELES.slice(c.nivel, c.nivel + 3).map(q => ({ n: q.n, nombre: q.nombre, premio: dinero(importe(q, c.base)) })),
    siguiente: { n: prox.n, nombre: prox.nombre, lema: prox.lema, premio: dinero(importe(prox, c.base)), desbloqueos: prox.desbloqueos.map(id => POR_ID.get(id)) } });
  return Object.defineProperty(vista, 'juicio', { value: { ...j, reqs }, enumerable: false });
}
const VACIA = () => { const carrera = ramaNueva({ clave: '' }); return monta(carrera, medidas({ carrera }, null, null)); };

/** Lo que pinta la interfaz. No escribe nada. */
export function verCarrera(estado, foto, pulso) {
  const c = estado?.carrera;
  if (!c) return VACIA();
  return monta(c, foto ? medidas(estado, foto, pulso) : null);
}
export function puede(estado, id) {
  const d = POR_ID.get(id);
  return !d || !!estado?.carrera?.libre || (estado?.carrera?.nivel ?? 0) >= d.nivel;
}
export function abrirTodo(estado) { (estado.carrera ??= ramaNueva({ clave: '' })).libre = true; }

/* ───────── escenario para las ceremonias ───────── */

const sinArticulo = /^(estación de |estacion de )/i;
/** Un pueblo pequeño al que le va bien ahora mismo. */
export function puebloVivo(pulso, evitar) {
  const mayores = new Map();                             // el núcleo que mejor va de cada municipio no vale si es una urbanización
  for (const [codigo, p] of pulso?.pueblos ?? []) { const k = String(codigo).slice(0, 5); if (p && p.base > (mayores.get(k) ?? 0)) mayores.set(k, p.base); }
  let mejor = null, nota = -Infinity;
  for (const [codigo, p] of pulso?.pueblos ?? []) {
    if (!p || !(p.base > 0) || p.base > 20000 || !(p.tendencia > 0) || evitar?.has(codigo)) continue;
    const x = p.tendencia * 3 - Math.max(0, p.base - 5000) / 5000 + (p.hito === 'crece' || p.hito === 'primer-tren' ? 2 : 0) + Math.min(1, p.base / 3000) + (p.acceso ?? 0) / 100 + (p.base >= mayores.get(String(codigo).slice(0, 5)) ? 2 : 0);
    if (x > nota) { nota = x; mejor = { codigo, ...p }; }
  }
  return mejor;
}
/** De una lista de códigos, los que son el núcleo principal de su municipio: el pueblo, no la urbanización de al lado. */
export function cabezas(pulso, codigos) {
  const m = new Map(codigos.map(k => [String(k).slice(0, 5), null]));
  for (const [codigo, p] of pulso?.pueblos ?? []) { const k = String(codigo).slice(0, 5); if (m.has(k) && p && !(m.get(k)?.[1] >= p.base)) m.set(k, [codigo, p.base]); }
  return new Set([...m.values()].filter(Boolean).map(x => x[0]));
}
/** Uno de los que dejaron de apagarse contigo, y que lo siga haciendo; si no hay, el que mejor vaya. */
function rescatado(c, pulso) {
  const todos = c.salvos.map(k => ({ codigo: k, ...pulso?.pueblos?.get(k) })).filter(p => p.tendencia > 0), son = cabezas(pulso, todos.map(p => p.codigo));
  const l = todos.filter(p => son.has(p.codigo));
  return l.sort((a, b) => Math.abs(a.base - 1500) - Math.abs(b.base - 1500))[c.nivel % Math.max(1, Math.min(3, l.length))] ?? puebloVivo(pulso) ?? todos[0];
}
function escenario(c, m, foto, pulso, mes) {
  const est = new Map((lista(foto?.estaciones) ?? []).map(e => [e?.id, e]));
  // Cada ceremonia mira a una línea distinta de entre las que más gente llevan.
  const turno = l => l.sort((a, b) => b.viajeros - a.viajeros || b.trenes - a.trenes)[c.nivel % Math.max(1, Math.min(5, l.length))];
  const estrella = turno([...m.nuevas]) ?? turno([...m.refuerzos]);
  const pasan = new Map();
  for (const x of [...m.nuevas, ...m.refuerzos]) for (const id of x.servicio.paradas ?? []) pasan.set(id, (pasan.get(id) ?? 0) + x.trenes);
  const nudo = [...pasan].filter(([id]) => est.has(id)).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
  const paradas = (estrella?.servicio.paradas ?? []).map(id => est.get(id)).filter(Boolean);
  const humilde = paradas.sort((a, b) => (a.viajerosDia ?? 0) - (b.viajerosDia ?? 0))[0];
  const p = rescatado(c, pulso), anios = Math.max(1, Math.round(c.meses / 12));
  const viajeros = m.propios ?? 0;
  return {
    lugar: humilde ? [humilde.lon, humilde.lat] : p ? [p.lon, p.lat] : null,
    datos: {
      lugar: humilde?.nombre?.replace(sinArticulo, '') || p?.nombre || 'una estación que prefiere no dar su nombre',
      nudo: est.get(nudo?.[0])?.nombre ?? 'Chamartín',
      linea: estrella ? `la línea «${estrella.servicio.nombre ?? 'sin nombre'}»` : 'una línea nueva',
      obra: c.ultimaObra ? `«${c.ultimaObra}»` : 'la obra',
      pueblo: p?.nombre || 'un pueblo que no quiere salir en la prensa',
      pueblos: cifra(m.pueblos ?? 0), lineas: cifra(m.lineas ?? 0), trenes: cifra(m.trenes ?? 0), km: cifra(m.km ?? 0),
      viajeros: mayus(personas(viajeros)), viajerosMes: personas(m.propiosMes ?? 0), cola: cifra(Math.max(1, viajeros * .0005)),
      anios: plural(anios, 'año', 'años'), mes: fechaLarga(mes.clave)
    }
  };
}
export const mayus = t => t ? t[0].toUpperCase() + t.slice(1) : t;
export const rellena = (t, d) => t.replace(/\{(\w+)\}/g, (_, k) => d[k] ?? '');

/* ───────── cierre de mes ───────── */

function anota(c, m, foto, pulso, l, mes, extra, estado) {
  // Rachas: solo hacen falta los últimos 36 meses.
  const mete = (h, x, d) => { if (x === undefined) return; h.push(redondea(x, d)); if (h.length > 36) h.splice(0, h.length - 36); };
  mete(c.hist.p, l.p, 1); mete(c.hist.r, l.r, 1);
  // Líneas nuevas: meses seguidos en marcha.
  if (lista(foto?.servicios)) {
    const vivas = {};
    for (const x of m.nuevas) { const k = relacion(x.servicio); vivas[k] = Math.min(2, (c.nuevas[k] ?? 0) + 1); }
    c.nuevas = vivas;
  }
  c.ac.prop += m.propiosMes ?? 0;
  if (l.co2 !== undefined && c.base.co2 !== undefined) c.ac.co2 = redondea(c.ac.co2 + Math.max(0, l.co2 - c.base.co2) / 12, 3);
  c.salvos ??= [];
  // Pueblos que estrenan tren útil, menos los que lo pierden. El primer mes no cuenta: es lo que había.
  if (c.meses > 0) for (const codigo of lista(pulso?.hitos) ?? []) { const x = pulso.pueblos?.get(codigo)?.hito; if (x === 'primer-tren') c.ac.tren++; else if (x === 'sin-tren') c.ac.tren--; else if (x === 'crece' && pulso.pueblos.get(codigo).base < 8000) c.salvos.push(codigo); }
  if (c.salvos.length > 20) c.salvos.splice(0, c.salvos.length - 20);
  // Obras: se cuentan una vez, al abrirse; también las que el juego borra de la lista nada más terminarlas.
  const obras = lista(foto?.obras), hoy = mes.clave;
  if (obras) {
    const hechas = new Set((c.base.obr + ' ' + c.hechas).split(' ')), curso = {};
    const termina = (k, km, nombre, tipo) => {
      if (hechas.has(k)) return;
      hechas.add(k); c.hechas += (c.hechas ? ' ' : '') + k; c.ac.obras++;
      if (tipo !== 'estacion' && km > 0) c.ac.km = redondea(c.ac.km + km, 1);
      if (tipo === 'electrificacion') c.ac.luz = redondea(c.ac.luz + (km || 0), 1);
      if (tipo === 'nueva') c.ac.mayor = Math.max(c.ac.mayor, km || 0);
      if (nombre) c.ultimaObra = String(nombre).slice(0, 80);
    };
    for (const o of obras) {
      if (!o) continue;
      const k = idObra(o);
      if (o.estado === 'abierta') termina(k, o.km, o.nombre, o.tipo);
      else if (o.estado === 'obra') curso[k] = [redondea(o.avance ?? 0, 2), o.km ?? 0, String(o.fin ?? ''), String(o.nombre ?? '').slice(0, 60), o.tipo];
    }
    const presentes = new Set(obras.map(idObra));
    for (const k in c.curso) { const [av, km, fin, nombre, tipo] = c.curso[k]; if (!presentes.has(k) && (av >= .95 || fin && fin <= hoy)) termina(k, km, nombre, tipo); }
    c.curso = curso;
  }
  // Encargos: los que nos cuentan este mes o, si no, los del archivo.
  const nuevos = Array.isArray(extra?.cumplidos) ? extra.cumplidos.length : extra?.cumplidos;
  if (esNum(nuevos)) { c.ac.enc += nuevos; c.encOk = 1; }
  if (estado.encargos) {
    let n = 0; try { n = Math.max(cuenta(estado)?.cumplidos ?? 0, historial(estado).filter(e => e?.resultado === 'cumplido').length); } catch { /* el archivo de encargos es de otra pieza */ }
    c.ac.enc = Math.max(c.ac.enc, n); c.encOk = 1;
  }
  // Años con más viajeros que el anterior, en media mensual para que un primer año corto no haga trampa.
  if (l.v !== undefined) {
    if (!c.anio || c.anio.a !== mes.anio) c.anio = { a: mes.anio, n: 0, v: 0, ant: c.anio && c.anio.n >= 6 && c.anio.a === mes.anio - 1 ? Math.round(c.anio.v / c.anio.n) : null };
    c.anio.n++; c.anio.v += l.v;
    if (mes.mes === 12) {
      const vara = c.anio.ant ?? (c.anio.n >= 6 ? c.base.v : null);
      if (vara != null && c.anio.v / c.anio.n > vara * 1.002) c.crece++;
    }
  }
  c.meses++; c.ult = mes.clave;
}

export function progreso(estado, foto, pulso, extra) {
  const vacio = { avisos: [], desbloqueos: [], efectos: { ingresoUnico: 0, satisfaccion: 0 }, subida: null };
  const mes = mesDe(foto?.fecha);
  if (!estado || !mes) return { ...vacio, vista: verCarrera(estado) };
  const estreno = !estado.carrera, c = rama(estado, foto, pulso);
  if (c.ult && mes.clave <= c.ult) return { ...vacio, vista: verCarrera(estado) };
  const avisos = [], l = completaBase(c, foto, pulso);
  const red = lista(foto.servicios) ? agrupa(foto) : null;
  anota(c, medidas(estado, foto, pulso, l, red), foto, pulso, l, mes, extra, estado);
  const m = medidas(estado, foto, pulso, l, red);
  let subida = null; const abiertos = [], efectos = { ingresoUnico: 0, satisfaccion: 0 };
  if (c.fiesta > 0) { efectos.satisfaccion = 1; c.fiesta--; }

  if (estreno || c.meses === 1) avisos.push({ id: 'carrera-inicio', tipo: 'nivel', titulo: 'Esto es lo que heredas', peso: 1,
    texto: `${m.base.n ? plural(m.base.n, 'servicio', 'servicios') + ', ' : ''}${m.base.v > 0 ? personas(m.base.v) + ' al mes y ' : ''}una fama regular. A partir de ahora solo cuenta lo que cambies tú. Primer objetivo: ${NIVELES[0].nombre.toLowerCase()}.` });

  let v = monta(c, m);
  const prox = NIVELES[c.nivel];
  if (prox) {
    const { reqs, pasa } = v.juicio;
    const tachados = reqs.filter(r => r.hecho && !c.hechos.includes(r.id));
    c.hechos.push(...tachados.map(r => r.id));
    if (tachados.length && !pasa) avisos.push({ id: `requisito-${prox.n}-${mes.clave}`, tipo: 'nivel', titulo: `Un paso más hacia «${prox.nombre}»`, peso: tachados.some(r => r.clave) ? 1 : 0,
      texto: `Tachado de la lista: ${unir(tachados.map(r => '«' + r.texto.slice(0, -1) + '»'))}. ${v.falta}` });
    if (pasa && espera(c) > 0) {
      if (c.casi !== prox.n) { c.casi = prox.n; avisos.push({ id: `casi-${prox.n}`, tipo: 'nivel', titulo: `«${prox.nombre}», a la vista`, texto: v.falta, peso: 1 }); }
    } else if (pasa) {
      const { datos, lugar } = escenario(c, m, foto, pulso, mes), premio = importe(prox, c.base);
      c.nivel = prox.n; c.logrado.push([prox.n, mes.clave]); c.hechos = []; c.fiesta = 3; c.casi = 0;
      efectos.ingresoUnico = premio; efectos.satisfaccion = 1;
      abiertos.push(...prox.desbloqueos);
      subida = { n: prox.n, id: prox.id, nombre: prox.nombre, lema: prox.lema, titulo: prox.titulo, texto: rellena(prox.texto, datos),
        cita: { quien: rellena(prox.cita[0], datos), texto: rellena(prox.cita[1], datos) }, placa: `${prox.placa}. ${mayus(fechaLarga(mes.clave))}.`,
        premio: { ingresoUnico: premio, satisfaccion: 1, meses: 3, texto: `${dinero(premio)} para la caja y tres meses de buen humor en los andenes.` },
        desbloqueos: prox.desbloqueos.map(id => POR_ID.get(id)), lugar, fecha: mes.clave };
      avisos.push({ id: `nivel-${prox.n}`, tipo: 'nivel', titulo: `Nivel ${prox.n}: ${prox.nombre}`, texto: subida.texto, peso: 3, nivel: prox.n, ...(lugar ? { lugar } : {}) });
      v = monta(c, m);
    } else if (v.barra >= .85 && c.casi !== prox.n) {
      c.casi = prox.n;
      if (!tachados.length) avisos.push({ id: `casi-${prox.n}`, tipo: 'nivel', titulo: `«${prox.nombre}», a la vista`, texto: v.falta, peso: 1 });
    }
  }
  c.val = Object.fromEntries((v.juicio?.reqs ?? []).map(r => [r.id, r.bruto === null ? null : redondea(r.bruto, 2)]));
  return { avisos, desbloqueos: abiertos, efectos, subida, vista: v };
}
