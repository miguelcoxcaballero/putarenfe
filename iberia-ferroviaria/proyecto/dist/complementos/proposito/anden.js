// anden.js — «El Andén»: lo que cuentan los viajeros de lo que pasa de verdad en la red.
//
//   mensajes(estado, foto, pulso, n = 8, opciones?) → [{ id, autor, cuenta, avatar, texto, lugar?, animo:-2..2, hora:'08:12',
//        fecha:'2026-03-14', personaje:'reme', ciudad, tema:'retraso', respuestaA?:id, servicio?:id }]   en orden de publicación;
//        las respuestas van justo detrás del mensaje al que contestan, aunque sean posteriores al hilo siguiente
//        opciones = { cumplidos:[encargo], vencidos:[encargo] }   lo que devuelve encargos.evaluar(); si falta, se busca en `estado`
//   avatarSVG(avatar, lado = 40) → texto SVG del avatar          avatarDe(personaje, epoca) → los datos del avatar
//   FRASES_LISTAS → las frases ya leídas, para pruebas           GRUPOS → cuántas hay de cada situación
//
// CÓMO DECIDE
//   1. Lee la foto y saca «casos»: hechos con datos (este tren va lleno, esta obra ha abierto, este pueblo se apaga).
//      Las novedades salen de comparar con lo que se vio el mes anterior, que se guarda muy comprimido.
//   2. Las novedades gordas se cuentan siempre; el resto se sortea con pesos, y cada tema repetido pesa menos.
//   3. De las frases de ese grupo quedan las que tienen todos los huecos con dato, cumplen sus condiciones, no han salido
//      en 18 meses y son de alguien que no ha hablado este mes. Si no queda ninguna, silencio: nunca se repite.
//   4. Algunas llevan respuesta. Quien se quejó de una línea lo recuerda y vuelve cuando mejora o cuando sigue igual.
//
// Mismo estado y misma foto, mismo resultado. Solo escribe en estado.anden (menos de 8 KB con 400 servicios y 30 años):
//   { v, u: último mes, k: tanda, a: último autor, f:{ mes:'claves de frases' }, p:{ quien: último mes }, q:{ quien:[servicio, mes] },
//     l:{ pueblo: mes }, c:{ contadores de manías }, s:'servicios', e:'estaciones', o:{ obra:[estado, desde, última mención] }, m:[material], w:[políticas], x:[encargos],
//     r:'pueblos de los que se ha hablado hace poco' }

import { azar, huella } from './azar.js';
import * as Politicas from './politicas.js';
import * as Encargos from './encargos.js';
import * as Galleta from '../../red/galleta.js';
import { PERSONAJES, FRASES, GENTILICIOS, DICHO, PROVINCIAS, TAPERES, plano as aplanar } from './anden-textos.js';

export const LARGO = 220;            // letras como mucho
export const MEMORIA = 18;           // meses sin repetir frase

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const num = (x, si = null) => (typeof x === 'number' && Number.isFinite(x) ? x : si);
const lista = x => (Array.isArray(x) ? x : []);
const tope = (x, a, b) => Math.max(a, Math.min(b, x));
/** Quitar tildes cuesta, y los nombres son siempre los mismos: se recuerda lo ya hecho. */
const LLANOS = new Map();
const plano = t => { let r = LLANOS.get(t); if (r === undefined) { if (LLANOS.size > 20000) LLANOS.clear(); LLANOS.set(t, r = aplanar(t)); } return r; };
const mayus = t => t.charAt(0).toUpperCase() + t.slice(1);

// ───────────────────────────────────────────────────────────── números y nombres dichos en español

const HASTA_VEINTE = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte'];
const letra = n => HASTA_VEINTE[n] ?? cifra(n);
/** 33000 → «33.000»; las de cuatro cifras, sin punto. */
export const cifra = (x, dec = 0) => {
  const [e, d] = Math.abs(x).toFixed(dec).split('.');
  return (x < 0 && +Math.abs(x).toFixed(dec) ? '−' : '') + (e.length > 4 ? e.replace(/\B(?=(\d{3})+$)/g, '.') : e) + (d && +d ? ',' + d : '');
};
/** contar(1, 'tren') → «un tren»; contar(3, 'hora', 'f') → «tres horas». */
const contar = (n, cosa, g = 'm') => (n === 1 ? (g === 'f' ? 'una ' : 'un ') + cosa : `${letra(n)} ${cosa}${/[aeiouáéíóú]$/.test(cosa) ? 's' : 'es'}`);
const duracion = min => {
  const h = Math.floor(min / 60), m = min % 60;
  return [h && contar(h, 'hora', 'f'), m && (m === 30 && h ? 'media' : contar(m, 'minuto'))].filter(Boolean).join(' y ');
};
const anyosDe = meses => {
  const a = Math.floor(meses / 12), medio = meses % 12 >= 6;
  return a < 1 ? contar(Math.max(1, meses), 'mes').replace('mess', 'mes') : contar(a, 'año') + (medio ? ' y medio' : '');
};

/** Nombre de un núcleo tal como lo dice la gente: una sola lengua, artículo con mayúscula y sin apellidos de sobra. */
export function dicho(nombre, codigo = '') {
  const n = String(nombre ?? '').trim();
  if (!n) return null;
  if (DICHO[n]) return DICHO[n];
  const p = n.split('/'), corto = mayus((p.length > 1 && /^(03|12|46)/.test(codigo) ? p[1] : p[0]).trim());
  return DICHO[corto] ?? corto;
}
export function gentilicio(nombre, codigo = '') {
  const k = plano(nombre);
  return GENTILICIOS.get(k + '@' + String(codigo).slice(0, 2)) ?? GENTILICIOS.get(k) ?? null;
}

// Las estaciones con nombre de persona se dicen sin la persona.
const PERSONA = /[\s\-–]*(Almudena Grandes|Clara Campoamor|Joaqu[ií]n Sorolla|Mar[ií]a Zambrano|Fernando Z[oó]bel|Rosa Manzano|Daniel Castelao|Sanz Crespo|Indalecio Prieto|Rosal[ií]a de Castro|Antonio Machado|Miguel Hern[aá]ndez)/giu;
const sinPersona = n => String(n ?? '').replace(PERSONA, '').trim();

// ───────────────────────────────────────────────────────────── las frases

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const clave = (h, letras) => { let r = ''; for (let i = 0; i < letras; i++) { r += B64[h & 63]; h >>>= 6; } return r; };
const marca = id => clave(huella('anden', String(id)), 3);
const VALOR = Object.fromEntries([...B64].map((c, i) => [c, i]));

const CLASES = /\b(clase|profesora?|biblioteca|bachiller|2\.º|alumnos?|ex[aá]men(es)?|instituto|semestre|facultad|prácticas)\b/iu;
function leerFrases(texto) {
  const todas = [], grupos = new Map();
  let grupo = null, madre = null;
  for (const cruda of texto.split('\n')) {
    const l = cruda.trim();
    if (!l) continue;
    if (l.startsWith('## ')) { grupos.set(grupo = l.slice(3).trim(), []); madre = null; continue; }
    const m = /^(>\s*)?(\w+) (-?[0-2]) (?:\[([^\]]+)\] )?(.+)$/.exec(l);
    if (!m || !PERSONAJES[m[2]] || !grupo) throw new Error('El Andén: frase mal escrita: ' + l);
    const f = { clave: clave(huella(m[5]), 4), grupo, quien: m[2], animo: +m[3], si: [], dias: null, horas: null, texto: m[5], hilo: [],
      partes: m[5].split(/\{([^}]+)\}/), huecos: [...m[5].matchAll(/\{([^}]+)\}/g)].map(x => x[1]) };
    for (const c of (m[4] ?? '').split(/\s+/).filter(Boolean)) {
      const [, k, op, v] = /^(\w+)(>=|<=|=|>|<)(.+)$/.exec(c) ?? [];
      if (!k) throw new Error('El Andén: condición mal escrita: ' + l);
      if (k === 'd' || k === 'h') { const [a, b = a] = v.split('-').map(Number); f[k === 'd' ? 'dias' : 'horas'] = [a, b]; } else f.si.push([k, op, v]);
    }
    // Quien habla de sus clases no lo hace en agosto ni en Navidad.
    f.lectivo = (f.quien === 'nerea' || f.quien === 'elena') && grupo !== 'verano' && CLASES.test(f.texto);
    todas.push(f);
    if (m[1]) { if (!madre) throw new Error('El Andén: respuesta sin frase: ' + l); f.respuesta = true; madre.hilo.push(f); } else { grupos.get(grupo).push(f); madre = f; }
  }
  return { todas, grupos };
}
const { todas: FRASES_LISTAS, grupos: POR_GRUPO } = leerFrases(FRASES);
export { FRASES_LISTAS };
export const GRUPOS = Object.fromEntries([...POR_GRUPO].map(([k, v]) => [k, v.length]));

const cumple = (n, [k, op, v]) => {
  const x = n[k];
  if (x === undefined || x === null) return false;
  if (op === '=') return v.split(',').includes(String(x));
  return op === '>=' ? x >= +v : op === '<=' ? x <= +v : op === '>' ? x > +v : x < +v;
};

/**
 * Rellena los huecos y arregla las junturas: contrae «de el» y «a el» (nunca con nombres propios), cambia «y» por «e»
 * y «o» por «u», y pone mayúscula al empezar frase. Devuelve null si a algún hueco le falta el dato.
 */
export function rellenar(frase, hueco) {
  let r = '';
  const P = frase.partes;
  for (let i = 0; i < P.length; i++) {
    if (i % 2 === 0) { r += P[i]; continue; }
    let v = hueco(P[i]);
    if (v === null || v === undefined || v === '') return null;
    v = String(v);
    if (v.startsWith('el ') && /(^|[^\p{L}])(de|a) $/iu.test(r)) { r = r.slice(0, -1) + 'l '; v = v.slice(3); }
    else if (/(^|\s)y $/.test(r) && /^(i|hi(?![ae]))/i.test(plano(v))) r = r.slice(0, -2) + 'e ';
    else if (/(^|\s)o $/.test(r) && /^h?o/i.test(plano(v))) r = r.slice(0, -2) + 'u ';
    if (/(^|[.!?…]»?\s)[¿¡«(]*$/.test(r)) v = mayus(v);
    // En los titulares, el nombre va en mayúsculas con el resto.
    if (frase.quien === 'voz' && (/^,? [A-ZÁÉÍÓÚÑ]{2,}/.test(P[i + 1] ?? '') || /[A-ZÁÉÍÓÚÑ]{2,}( A)? $/.test(r)) && !/\d/.test(v)) v = v.toUpperCase();
    r += v;
  }
  return r;
}

// ───────────────────────────────────────────────────────────── fechas

const aMes = f => { const m = /^(\d{4})-(\d{2})/.exec(String(f ?? '')); return m && +m[2] >= 1 && +m[2] <= 12 ? +m[1] * 12 + +m[2] - 1 : null; };
const diasDe = M => { const a = Math.floor(M / 12), m = M % 12; return m === 1 ? (a % 4 === 0 && (a % 100 !== 0 || a % 400 === 0) ? 29 : 28) : [3, 5, 8, 10].includes(m) ? 30 : 31; };
/** Día corrido desde 2000-01-01 (sábado). */
const corrido = (M, d) => { const a = Math.floor(M / 12), b = a - 1; let n = (a - 2000) * 365 + (Math.floor(b / 4) - Math.floor(b / 100) + Math.floor(b / 400)) - 484; for (let m = M - M % 12; m < M; m++) n += diasDe(m); return n + d - 1; };
/** 0 = lunes … 6 = domingo. */
export const diaSemana = (M, d) => (((corrido(M, d) + 5) % 7) + 7) % 7;
/** Domingo de Pascua, como día corrido. */
function pascua(a) {
  const g = a % 19, c = Math.floor(a / 100), h = (c - Math.floor(c / 4) - Math.floor((8 * c + 13) / 25) + 19 * g + 15) % 30;
  const i = h - Math.floor(h / 28) * (1 - Math.floor(29 / (h + 1)) * Math.floor((21 - g) / 11));
  const j = (a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7, l = i - j, mes = 3 + Math.floor((l + 40) / 44);
  return corrido(a * 12 + mes - 1, l + 28 - 31 * Math.floor(mes / 4));
}
/** Trozo del mes M que cae entre dos días corridos, o null. */
const ventana = (M, a, b) => { const c = corrido(M, 1), d1 = Math.max(1, a - c + 1), d2 = Math.min(diasDe(M), b - c + 1); return d1 <= d2 ? [d1, d2] : null; };

/** Lo que toca por el calendario: [grupo, [día, día], peso]. */
export function calendario(M) {
  const m = M % 12 + 1, a = Math.floor(M / 12), fin = diasDe(M), r = [], P = pascua(a);
  const pon = (g, v, p) => { if (v) r.push([g, v, p]); };
  if (m >= 6 && m <= 9) pon('calor', m === 6 ? [12, 30] : m === 9 ? [1, 12] : [1, fin], m === 7 || m === 8 ? 2.2 : 1.3);
  if (m === 12 || m <= 3) pon('nieve', m === 12 ? [6, 31] : m === 3 ? [1, 18] : [1, fin], m <= 2 ? 1.9 : 1);
  if (m === 10 || m === 11) pon('otonyo', [m === 10 ? 8 : 1, fin], 1.7);
  if (m === 12) pon('navidad', [10, 31], 3.4);
  if (m === 1) pon('reyes', [4, 20], 2.4);
  if (m === 7 || m === 8) pon('verano', [1, fin], 3);
  if (m === 6) pon('verano', [22, 30], .6);
  if (m === 1 || m === 5 || m === 6) pon('examenes', m === 1 ? [10, 31] : m === 5 ? [14, 31] : [1, 24], 2);
  if (m === 7) pon('sanfermin', [4, 15], 2.4);
  if (m === 3) pon('fallas', [1, 20], 2.4);
  pon('semanasanta', ventana(M, P - 9, P + 1), 3);
  pon('feria', ventana(M, P + 15, P + 21), 2.2);
  pon('carnaval', ventana(M, P - 52, P - 42), 1.3);
  if (m === 9) pon('cole', [4, 24], 3);
  if (m === 10) pon('pilar', [5, 15], 1.7);
  if (m === 6) pon('hogueras', [19, 25], 1.2);
  // Puentes: el festivo que cae en lunes, martes, jueves o viernes. El de diciembre, siempre.
  for (const [mm, d] of [[5, 1], [8, 15], [10, 12], [11, 1], [12, 7]]) {
    if (mm !== m) continue;
    const s = diaSemana(M, d);
    if (mm === 12 || [0, 1, 3, 4].includes(s)) pon('puente', [Math.max(1, d - (s <= 1 ? s + 3 : 1)), Math.min(fin, d + (s >= 3 ? 7 - s : 1))], 1.8);
  }
  if (a === 2026 && m >= 9) pon('imagenAntes', [1, fin], m === 12 ? 3 : 1.4);
  if (a === 2027 && m === 1) pon('imagenDia', [1, 1], 5);
  if (a === 2027) pon('imagenNueva', [m === 1 ? 2 : 1, fin], m === 1 ? 17 : m <= 6 ? 4.5 : 2);
  if (a === 2028) pon('imagenNueva', [1, fin], .7);
  return r;
}

// ───────────────────────────────────────────────────────────── lo guardado

const nueva = () => ({ v: 1, u: null, k: 0, a: null, f: {}, p: {}, q: {}, l: {}, c: {}, s: null, e: null, o: {}, m: null, w: null, x: [], r: '' });
function abrir(estado) {
  const g = estado.anden, r = nueva();
  if (g && typeof g === 'object' && g.v === 1) for (const k in r) {
    const x = g[k], base = r[k];
    if (x === undefined || x === null) continue;
    if (base === null || (typeof x === typeof base && Array.isArray(x) === Array.isArray(base))) r[k] = x;
  }
  for (const k of ['s', 'e', 'a']) if (typeof r[k] !== 'string') r[k] = null;
  for (const k of ['m', 'w']) if (!Array.isArray(r[k])) r[k] = null;
  if (num(r.u) === null) r.u = null;
  return estado.anden = r;
}

// Un servicio ocupa seis letras: tres de identidad, dos de tarifa (décimas de euro) y una de trenes al día.
const fichaServicio = s => { const t = tope(Math.round((num(s.tarifa, 0)) * 10), 0, 4095); return marca(s.id) + B64[t >> 6] + B64[t & 63] + B64[tope(Math.round(num(s.trenesDia, 0)), 0, 63)]; };
const leerServicios = t => { const r = new Map(); for (let i = 0; i + 6 <= (t?.length ?? 0); i += 6) r.set(t.slice(i, i + 3), { tarifa: (VALOR[t[i + 3]] * 64 + VALOR[t[i + 4]]) / 10, trenes: VALOR[t[i + 5]] }); return r; };
const leerMarcas = t => { const r = new Set(); for (let i = 0; i + 3 <= (t?.length ?? 0); i += 3) r.add(t.slice(i, i + 3)); return r; };

// ───────────────────────────────────────────────────────────── la foto

const INDICES = new WeakMap();
/** Municipio (cinco cifras) → fila de su núcleo mayor. La lista viene ordenada de más a menos gente. */
function municipios(filas) {
  let ix = INDICES.get(filas);
  if (!ix) {
    ix = new Map();
    for (let i = 0; i < filas.length; i++) {
      const f = filas[i];
      if (!Array.isArray(f)) continue;
      const c = String(f[5] ?? f[4] ?? '').slice(0, 5), y = ix.get(c);
      if (c.length === 5 && (y === undefined || (num(filas[y][3], 0)) < num(f[3], 0))) ix.set(c, i);
    }
    INDICES.set(filas, ix);
  }
  return ix;
}

const ISLAS = new Set(['07', '35', '38', '51', '52']);
// Núcleos del nomenclátor que nadie llamaría pueblo.
const RARO = /^(estaci[oó]n|urbanizaci[oó]n|barri(o|ada)|pol[ií]gono|apeadero|residencial|caser[ií]o|cortijo|colonia|parque|complejo|zona|camping)\s/iu;
const FRIO = new Set(['05', '09', '16', '19', '22', '24', '34', '40', '42', '44', '49']);
const HORNO = new Set(['02', '06', '10', '13', '14', '18', '21', '23', '28', '30', '41', '45', '50']);
const CAPITAL_RUIDO = 120000;        // a partir de aquí, un sitio ya no habla de sí mismo en primera persona
const RIVALES = { barcelona: '2021-05', zaragoza: '2021-05', tarragona: '2021-05', valencia: '2022-10', cordoba: '2023-03', sevilla: '2023-03', malaga: '2023-03', alicante: '2023-06', albacete: '2023-06', valladolid: '2024-04', murcia: '2024-09' };
const NOMBRE_TREN = { AVE: 'el AVE', AVLO: 'el AVLO', Avant: 'el Avant', Intercity: 'el Intercity', Regional: 'el regional', 'Cercanías': 'el cercanías', 'Mercancías': 'el mercancías' };
const km = (a, b) => { const R = Math.PI / 180, x = (b.lon - a.lon) * R * Math.cos((a.lat + b.lat) * R / 2), y = (b.lat - a.lat) * R; return 6371 * Math.sqrt(x * x + y * y); };

/** Todo lo que se puede preguntar de la red este mes. Lo caro se calcula solo para lo que se va a contar. */
class Red {
  constructor(foto, pulso, M, tira) {
    this.foto = foto; this.pulso = pulso ?? {}; this.M = M; this.tira = tira;
    this.est = new Map(); this.sitios = new Map();
    for (const e of lista(foto.estaciones)) if (e && e.id !== undefined && e.id !== null) this.est.set(e.id, e);
    this.servicios = lista(foto.servicios).filter(s => s && s.id !== undefined && s.id !== null);
    this.conTren = new Set(); this.unicas = null;
    for (const s of this.servicios) if (s.producto !== 'Mercancías') for (const p of lista(s.paradas)) this.conTren.add(p);
    this.pueblos = this.pulso.pueblos instanceof Map ? this.pulso.pueblos : new Map();
    this.filas = Array.isArray(foto.pueblos) ? foto.pueblos : null;
    const f = foto.puntualidad;
    this.general = { mes: M % 12 + 1, anyo: Math.floor(M / 12), pgen: num(f, undefined), candela: Math.floor(M / 12) - 2016 };
  }
  /** Ficha del núcleo de un código de cinco u once cifras. */
  ficha(codigo) {
    const c = String(codigo ?? '');
    if (!c) return null;
    let p = this.pueblos.get(c) ?? this.pueblos.get(codigo), cod = c, fila = null;
    if (!p && this.filas) {
      const i = municipios(this.filas).get(c.slice(0, 5));
      if (i !== undefined) { fila = this.filas[i]; cod = String(fila[5] ?? fila[4]); p = this.pueblos.get(cod); }
    }
    if (!p && !fila) return null;
    const nombre = dicho(p?.nombre ?? fila[0], cod);
    return nombre && { codigo: cod, nombre, oficial: p?.nombre ?? fila[0], lon: num(p?.lon ?? fila?.[1]), lat: num(p?.lat ?? fila?.[2]), hab: Math.round(num(p?.poblacion, num(fila?.[3], 0))), alt: fila && fila.length > 5 ? num(fila[4]) : null, p };
  }
  /** El sitio donde está una estación. Si la foto no dice el pueblo, sale del nombre. */
  sitio(id) {
    if (this.sitios.has(id)) return this.sitios.get(id);
    const e = this.est.get(id);
    let r = null;
    if (e) {
      r = this.ficha(e.pueblo);
      const est = sinPersona(e.nombre);
      if (!r && est) {
        const trozos = est.split(/\s*[-–]\s*|\s+(?=AV$|Ap\.|Apeadero)/), n = gentilicio(est) || trozos.length < 2 || !gentilicio(trozos[0]) ? est : trozos[0];
        r = { codigo: String(e.pueblo ?? 'est:' + id), nombre: dicho(n, String(e.pueblo ?? '')), oficial: n, hab: 0, alt: null, p: null };
      }
      if (r) r = { ...r, estacion: est || null, id, lon: num(e.lon, r.lon ?? null), lat: num(e.lat, r.lat ?? null), dato: e };
    }
    this.sitios.set(id, r);
    return r;
  }
  /** «la estación de Cuenca», o su nombre propio si en la ciudad hay varias. */
  nombreEstacion(s) {
    if (!this.unicas) { this.unicas = new Map(); for (const e of this.est.values()) { const c = String(e.pueblo ?? ''); if (c) this.unicas.set(c, (this.unicas.get(c) ?? 0) + 1); } }
    const varias = (this.unicas.get(String(s.dato?.pueblo ?? '')) ?? 0) > 1;
    return varias && s.estacion ? s.estacion : 'la estación de ' + s.nombre;
  }

  // ── contextos: { n: números para las condiciones, h: huecos, lugar, svc?, pueblo? }

  sitioEnHuecos(c, s) {
    if (!s) return c;
    const prov = String(s.codigo).slice(0, 2);
    c.pueblo = s; c.n.hab = s.hab || undefined; c.h.pueblo = s.nombre; c.g = gentilicio(s.oficial, s.codigo) ?? gentilicio(s.nombre, s.codigo);
    c.h.habitantes = s.hab > 0 ? cifra(s.hab) : null; c.h.provincia = /^\d{2}$/.test(prov) ? PROVINCIAS[prov] ?? PROVINCIAS[+prov] : null;
    if (s.p) { c.n.acceso = num(s.p.acceso, undefined); c.h.acceso = num(s.p.acceso) === null ? null : cifra(Math.round(s.p.acceso)); }
    if (num(s.lon) !== null && num(s.lat) !== null) c.lugar = [s.lon, s.lat];
    return c;
  }
  vacio() { return { n: { ...this.general }, h: {}, lugar: null, g: null }; }
  deSitio(s, extra = {}) { const c = this.sitioEnHuecos(this.vacio(), s); Object.assign(c.n, extra.n); Object.assign(c.h, extra.h); return c; }

  /** Un servicio, dicho en el sentido que toque. */
  deServicio(s, extra = {}) {
    const c = this.vacio(), id = String(s.id), P = lista(s.paradas).map(x => this.sitio(x)).filter(Boolean);
    let a = P[0], b = P.length > 1 ? P[P.length - 1] : null, na = a?.nombre, nb = b?.nombre;
    if (a && b && na === nb) { na = a.estacion; nb = b.estacion; }
    if (!b || na === nb) {
      const t = String(s.nombre ?? '').split(/\s+[-–—]\s+|–|—/).map(x => x.trim()).filter(Boolean);
      if (t.length >= 2 && !b) { na = dicho(t[0]); nb = dicho(t[t.length - 1]); } else if (na === nb) na = nb = null;
    }
    const cod = /^(C|R|RG|RT|RL|L|T|MD)[- ]?\d{1,3}[a-z]?$/i.test(String(s.nombre ?? '').trim()) ? String(s.nombre).trim() : null;
    c.linea = nb ? `la línea ${na}–${nb}` : null;
    if (nb && this.tira(id, 'sentido') < .5) { [a, b] = [b, a]; [na, nb] = [nb, na]; }
    const p = num(s.puntualidad), o = num(s.ocupacion), t = num(s.trenesDia), mins = lista(s.minutos).filter(x => num(x) !== null), T = t === null ? null : Math.max(1, Math.round(t));
    const falta = p === null ? null : 100 - p, corto = s.producto === 'Cercanías' ? .6 : 1;
    const min = falta === null ? null : Math.max(5, Math.round(corto * (6 + falta * (.5 + .55 * this.tira(id, 'min')))));
    const dur = mins.length ? Math.round(mins[mins.length - 1]) : null;
    Object.assign(c.n, { min, punt: p === null ? undefined : Math.round(p), ocup: o === null ? undefined : Math.round(o * 100), trenes: T ?? undefined, km: num(s.km, undefined), prod: s.producto }, extra.n);
    Object.assign(c.h, { origen: na, destino: nb, eltren: nb && NOMBRE_TREN[s.producto] ? `${NOMBRE_TREN[s.producto]} a ${nb}` : null, lalinea: cod ? 'la línea ' + cod : c.linea,
      min, puntualidad: p === null ? null : cifra(Math.round(p)), resto: p === null ? null : cifra(100 - Math.round(p)), ocup: o === null ? null : cifra(Math.round(o * 100)),
      trenes: T === null ? null : contar(T, 'tren'), km: num(s.km) > 0 ? cifra(Math.round(s.km)) : null, duracion: dur > 0 ? duracion(dur) : null }, extra.h);
    c.gDestino = b ? gentilicio(b.oficial, b.codigo) ?? gentilicio(b.nombre, b.codigo) : null;
    c.svc = s; c.ciudades = P.map(x => x.nombre);
    if (b && num(b.lon) !== null && num(b.lat) !== null) c.lugar = [b.lon, b.lat];
    // El pueblo de la frase es la parada con menos gente: es la que tiene algo que contar.
    let menor = null;
    for (const x of P) if (x.hab > 0 && (!menor || x.hab < menor.hab)) menor = x;
    if (menor) { const l = c.lugar; this.sitioEnHuecos(c, menor); c.lugarPueblo = c.lugar; c.lugar = l ?? c.lugar; }
    return c;
  }
  deObra(o, desde, extra = {}) {
    const c = this.vacio(), M = this.M, s = lista(o.paradas).map(x => this.sitio(x)).filter(Boolean).sort((a, b) => (a.hab || 1e9) - (b.hab || 1e9))[0];
    if (s) this.sitioEnHuecos(c, s);
    const av = num(o.avance), k = num(o.km), fin = aMes(o.fin), meses = desde === null ? null : M - desde, A = av === null ? null : tope(Math.round(av * 100), 0, 100);
    let fecha = null;
    if (av > .05 && meses >= 6) { const f = desde + meses / av; if (f > M && f < M + 12 * 60) fecha = Math.floor(f / 12); }
    Object.assign(c.n, { metros: k > 0 && fin > M + 2 ? Math.round(k * 1000 / ((fin - M) * 30.4)) : undefined, avance: A ?? undefined, anyosObra: meses === null ? undefined : meses / 12, kmObra: k ?? undefined, tipo: o.tipo }, extra.n);
    Object.assign(c.h, { obra: String(o.nombre ?? '').replace(/[«»]/g, '').trim() || null, avance: A, falta: A === null ? null : 100 - A, kmObra: k > 0 ? cifra(Math.round(k)) : null, anyosObra: meses >= 1 ? anyosDe(meses) : null,
      finObra: fin > M + 2 ? String(Math.floor(fin / 12)) : null, proyeccion: fecha, metros: k > 0 && fin > M + 2 ? cifra(Math.max(1, Math.round(k * 1000 / ((fin - M) * 30.4)))) : null,
      traviesas: k > 0 ? cifra(Math.round(k * 1000 / .6 / 1000) * 1000) : null }, extra.h);
    return c;
  }
  /** La estación con trenes más cercana a un sitio. */
  cercana(s) {
    let d = Infinity, r = null;
    if (num(s.lon) === null) return null;
    for (const id of this.conTren) { const e = this.est.get(id); if (e && num(e.lon) !== null && num(e.lat) !== null) { const x = km(s, e); if (x < d) { d = x; r = id; } } }
    return r === null ? null : { sitio: this.sitio(r), km: d };
  }
}

// ───────────────────────────────────────────────────────────── manías con memoria

const escolar = (M) => (M % 12 >= 8 ? Math.floor(M / 12) : Math.floor(M / 12) - 1);
/** Huecos que dependen de quien habla. El segundo valor dice qué contador avanza al usarlo. */
function manias(quien, hueco, rama, red) {
  const c = rama.c, a = red.general.anyo;
  switch (hueco) {
    case 'taper': return [TAPERES[(c.t ?? 0) % TAPERES.length], 't'];
    case 'tema': return [String(((c.y ?? 0) * 7 + 43 - 1) % 90 + 1), 'y'];
    case 'intento': return [contar(Math.max(2, a - 2022), 'convocatoria', 'f'), null];
    case 'reclamacion': return [cifra(212 + (c.r ?? 0)), 'r'];
    case 'excusa': return [cifra(38 + (c.e ?? 0)), 'e'];
    case 'excusas': return [cifra(37 + (c.e ?? 0)), null];
    case 'faltanCandela': { const f = 21 - red.general.candela; return [f >= 2 ? letra(f) : null, null]; }
    case 'destinoDocente': return [red.destinoDocente(escolar(red.M)), null];
    case 'mesLejano': return [nombreMes(red.M - 5 - Math.floor(red.tira('lejano') * 6), red.M), null];
    default: return [null, null];
  }
}
const nombreMes = (m, M) => MESES[((m % 12) + 12) % 12] + (Math.floor(m / 12) === Math.floor(M / 12) || M - m < 11 ? '' : ' de ' + Math.floor(m / 12));
/** El destino del curso: un pueblo de la red, el mismo de septiembre a junio. */
Red.prototype.destinoDocente = function (curso) {
  let mejor = null, x = Infinity;
  for (const id of this.conTren) { const r = azar(this.semilla, 'docente', curso, id); if (r < x) { const s = this.sitio(id); if (s && s.hab > 0 && s.hab < 60000) { x = r; mejor = s; } } }
  return mejor?.nombre ?? null;
};

// ───────────────────────────────────────────────────────────── de la foto a los casos

/**
 * Lista de temas: { g: grupo, peso, urgente?, casos:[() => contexto], dias? }.
 * `peso` es lo que importa el tema este mes; `urgente`, que se cuenta seguro.
 */
function temas(red, rama, estado, opciones, alAcabar) {
  const { M, foto, tira, raiz } = red, T = [], primera = rama.u === null, S = red.servicios;
  const pon = (g, peso, casos, mas = {}) => { if (casos.length && peso > 0) T.push({ g, peso, casos, usos: 0, ...mas }); };
  /** Los k mejores según puntuación por azar: sin ordenar listas de miles. */
  const revuelto = (sal, i) => { let h = Math.imul((i + 1) ^ sal, 0x9e3779b1); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
  const mejores = (xs, k, f, nombre, sal = huella(raiz, nombre)) => xs.map((x, i) => [f(x) * (.35 + revuelto(sal, i)), x]).sort((a, b) => b[0] - a[0]).slice(0, k).map(p => p[1]);
  const viajeros = s => Math.sqrt(1 + num(s.viajerosMes, 20000) / 1000);

  // Trenes: cómo van.
  const tarde = [], pronto = [], llenos = [], vacios = [], carga = [];
  for (const s of S) {
    if (s.producto === 'Mercancías') { carga.push(s); continue; }
    const p = num(s.puntualidad), o = num(s.ocupacion);
    if (p !== null && p < 80) tarde.push(s);
    if (p !== null && p >= 94) pronto.push(s);
    if (o !== null && o >= .87) llenos.push(s);
    if (o !== null && o <= .28) vacios.push(s);
  }
  const N = Math.max(1, S.length - carga.length), parte = x => Math.sqrt(x / N), de = xs => xs.map(s => () => red.deServicio(s));
  pon('retraso', tarde.length ? 1.6 + 6 * parte(tarde.length) : 0, de(mejores(tarde, 6, s => (84 - s.puntualidad) * viajeros(s), 'tarde')));
  pon('puntual', pronto.length ? 1 + 3.4 * parte(pronto.length) : 0, de(mejores(pronto, 6, s => (s.puntualidad - 90) * viajeros(s), 'pronto')));
  pon('lleno', llenos.length ? 1.2 + 4.4 * parte(llenos.length) : 0, de(mejores(llenos, 6, s => s.ocupacion * viajeros(s), 'llenos')));
  pon('vacio', vacios.length ? 1 + 4 * parte(vacios.length) : 0, de(mejores(vacios, 6, s => 1.1 - s.ocupacion, 'vacios')));
  if (carga.length) pon('mercancias', 1.7, de(mejores(carga, 4, s => 1 + num(s.trenesDia, 1), 'carga')));
  else if (S.length >= 4) pon('sinMercancias', .8, [() => red.vacio()]);

  // Trenes: qué ha cambiado desde el mes pasado.
  const antes = leerServicios(rama.s), hay = new Map(), nuevos = [], mas = [], menos = [], tarifas = {};
  for (const s of S) {
    const k = marca(s.id), v = antes.get(k); hay.set(k, s);
    if (!v) { nuevos.push(s); continue; }
    const t = Math.min(63, Math.round(num(s.trenesDia, v.trenes)));
    if (t > v.trenes && v.trenes > 0 && t >= v.trenes * 1.12) mas.push([s, v.trenes]);
    if (t < v.trenes && t > 0 && t <= v.trenes * .9) menos.push([s, v.trenes]);
    const f = num(s.tarifa);
    if (f > 0 && v.tarifa > 0 && s.producto !== 'Mercancías') { const r = tarifas[s.producto] ??= { a: 0, b: 0, n: 0 }; r.a += v.tarifa; r.b += Math.round(f * 10) / 10; r.n++; }
  }
  // Si de golpe aparece media red es que antes no había foto, no que se haya inaugurado todo hoy.
  const deGolpe = primera || (antes.size === 0 && S.length > 12);
  if (!deGolpe) {
    const x = nuevos.filter(s => s.producto !== 'Mercancías');
    pon('servicioNuevo', 3 + x.length, de(mejores(x, 4, viajeros, 'nuevos')), { urgente: 5 });
    const cambio = xs => mejores(xs, 4, ([s, v]) => Math.abs(num(s.trenesDia, 0) - v) * viajeros(s), 'cambio').map(([s, v]) => () => red.deServicio(s, { h: { antes: letra(v) } }));
    pon('masTrenes', 2 + mas.length * .5, cambio(mas), { urgente: mas.length > 1 ? 3 : 2 });
    pon('menosTrenes', 2.5 + menos.length * .5, cambio(menos), { urgente: 4 });
    let sube = null, baja = null;
    for (const [producto, r] of Object.entries(tarifas)) {
      const pct = (r.b / r.a - 1) * 100;
      if (pct >= 2.5 && (!sube || pct * r.n > sube.pct * sube.n)) sube = { producto, pct, n: r.n, media: r.b / r.n };
      if (pct <= -2.5 && (!baja || pct * r.n < baja.pct * baja.n)) baja = { producto, pct, n: r.n, media: r.b / r.n };
    }
    const tarifa = x => () => { const c = red.vacio(); c.n.pct = Math.abs(Math.round(x.pct)); Object.assign(c.h, { producto: x.producto, pct: cifra(c.n.pct), tarifa: x.media === 1 ? 'un euro' : cifra(x.media, x.media < 10 ? 2 : 0) + ' euros' }); return c; };
    if (sube) pon('tarifaSube', 4, [tarifa(sube)], { urgente: 5, max: 3 });
    if (baja) pon('tarifaBaja', 4, [tarifa(baja)], { urgente: 5, max: 3 });
  }
  alAcabar(() => { rama.s = S.map(fichaServicio).join(''); });

  // Estaciones.
  const vistas = leerMarcas(rama.e), estNuevas = [], ahora = new Set(), mal = [], bien = [], perdidas = [];
  for (const [id, e] of red.est) {
    const con = red.conTren.has(id), k = marca(id);
    if (con) { ahora.add(k); if (!vistas.has(k)) estNuevas.push(id); } else if (vistas.has(k)) perdidas.push(id);
    const q = num(e.satisfaccion);
    if (con && q !== null) { if (q < 45) mal.push(id); else if (q >= 82) bien.push(id); }
  }
  const contados = new Set();          // un pueblo no estrena dos veces el mismo mes
  const pueblosCon = { primero: [], sin: [] };
  if (!primera && !(vistas.size === 0 && estNuevas.length > 25)) pueblosCon.nuevas = estNuevas;
  const satis = xs => mejores(xs, 4, id => Math.sqrt(1 + num(red.est.get(id).viajerosDia, 100)), 'satis').map(id => () => { const s = red.sitio(id); if (!s) return null; const c = red.deSitio(s); c.h.estacion = red.nombreEstacion(s); c.h.satis = cifra(Math.round(red.est.get(id).satisfaccion)); return c; });
  pon('estacionMal', mal.length ? 1 + 2.4 * Math.sqrt(mal.length / Math.max(1, ahora.size)) : 0, satis(mal));
  pon('estacionBien', bien.length ? .7 + 1.5 * Math.sqrt(bien.length / Math.max(1, ahora.size)) : 0, satis(bien));
  alAcabar(() => { rama.e = [...ahora].join(''); });

  // Pueblos: una sola vuelta a la lista.
  const crecen = [], menguan = [], piden = [], renacen = [], hablados = leerMarcas(rama.r);
  let i = 0;
  const guarda = (xs, k, x, p) => { if (xs.length < k) { xs.push([p, x]); if (xs.length === k) xs.sort((a, b) => a[0] - b[0]); } else if (p > xs[0][0]) { xs[0] = [p, x]; for (let j = 0; j + 1 < k && xs[j][0] > xs[j + 1][0]; j++) { const t = xs[j]; xs[j] = xs[j + 1]; xs[j + 1] = t; } } };
  const sal = huella(red.semilla, M, rama.k, 'pueblos');
  for (const [cod, p] of red.pueblos) {
    i++;
    if (!p) continue;
    const pob = p.poblacion ?? 0, t = p.tendencia ?? 0, mas = pob - (p.base ?? pob);
    if (p.hito === 'primer-tren' && !RARO.test(p.nombre)) pueblosCon.primero.push(cod);
    else if (p.hito === 'sin-tren') pueblosCon.sin.push(cod);
    const sube = p.hito === 'crece' || (t >= .3 && mas >= 15), baja = p.hito === 'se-apaga' || (t <= -.3 && mas <= -12), pide = pob >= 4000 && p.acceso < 34;
    if (!sube && !baja && !pide) continue;
    const r = .3 + ((Math.imul(i ^ sal, 0x9e3779b1) >>> 8) & 1023) / 1023, peso = p.hito ? 4 : 1;
    if (sube && !RARO.test(p.nombre)) { if (rama.l[cod] !== undefined && M - rama.l[cod] >= 3) renacen.push(cod); if (pob < 60000) guarda(crecen, 14, cod, r * peso * (1 + t)); }
    if (baja && pob >= 25 && pob < 15000 && !RARO.test(p.nombre)) guarda(menguan, 14, cod, r * peso * (1 - t));
    if (pide && !RARO.test(p.nombre) && !ISLAS.has(String(cod).slice(0, 2))) guarda(piden, 14, cod, r * Math.sqrt(pob) * (1.1 - (p.acceso ?? 0) / 100));
  }
  // Primero, los que hace tiempo que no salen.
  const delReves = xs => { const o = xs.sort((a, b) => b[0] - a[0]).map(x => x[1]), z = o.filter(c => !hablados.has(marca(c))); return z.length ? z : o.slice(0, 1); };
  const dePueblo = (cod, fn) => () => {
    const s = red.ficha(cod);
    if (!s) return null;
    const c = red.deSitio(s), dif = Math.round((s.p?.poblacion ?? 0) - (s.p?.base ?? s.p?.poblacion ?? 0));
    if (dif >= 2) { c.h.mas = cifra(dif); c.n.mas = dif; } else if (dif <= -2) { c.h.menos = cifra(-dif); c.n.menos = -dif; }
    c.n.contren = 0; for (const id of red.conTren) if (String(red.est.get(id)?.pueblo ?? '-').slice(0, 5) === s.codigo.slice(0, 5)) { c.n.contren = 1; break; }
    if (fn) fn(c, s);
    c.dicho = marca(cod);
    return c;
  };
  const grandes = xs => xs.slice().sort((a, b) => (red.pueblos.get(b)?.poblacion ?? 0) - (red.pueblos.get(a)?.poblacion ?? 0)).slice(0, 12);
  // «Primer tren» es del mes en que el pueblo estrena; lo demás son paradas nuevas en sitios que ya tenían.
  const primeros = primera ? [] : mejores(grandes(pueblosCon.primero), 4, () => 1, 'primeros');
  for (const c of primeros) contados.add(String(c).slice(0, 5));
  pon('primerTren', 7, primeros.map(c => dePueblo(c)), { urgente: 10, max: 4 });
  const estrenos = [];
  for (const id of mejores(pueblosCon.nuevas ?? [], 14, id => 1 + num(red.est.get(id).viajerosDia, 0) / 1000, 'estrenos')) {
    const c = String(red.est.get(id).pueblo ?? id).slice(0, 5);
    if (contados.has(c) || estrenos.length >= 4) continue;
    contados.add(c); estrenos.push(() => { const s = red.sitio(id); return s && red.deSitio(s); });
  }
  pon('estacionNueva', 5, estrenos, { urgente: 8, max: 4 });
  const sin = pueblosCon.sin.length ? grandes(pueblosCon.sin).map(c => dePueblo(c, (x, s) => { rama.l[s.codigo] = M; }))
    : primera || !S.length ? [] : perdidas.slice(0, 40).map(id => () => { const s = red.sitio(id); return s && red.deSitio(s); });
  pon('sinTren', primera ? 0 : 6, mejores(sin, 4, () => 1, 'sin'), { urgente: 9, max: 4 });
  const apagar = (c, s) => { rama.l[s.codigo] = M; };
  pon('crece', crecen.length ? 1.6 + crecen.length * .2 : 0, delReves(crecen).map(c => dePueblo(c)));
  pon('apaga', menguan.length ? 1.6 + menguan.length * .2 : 0, delReves(menguan).map(c => dePueblo(c, apagar)));
  pon('renace', 3, renacen.slice(0, 3).map(cod => dePueblo(cod, (c, s) => { c.h.mesRecuerdo = nombreMes(rama.l[cod], M); c.alUsar = () => { delete rama.l[cod]; }; })), { urgente: 6, max: 1 });
  pon('pideTren', piden.length ? 1.9 : 0, delReves(piden).map(c => dePueblo(c, (x, s) => { const e = red.cercana(s); if (e?.sitio && e.sitio.nombre !== s.nombre) { x.h.cercana = e.sitio.nombre; x.h.kmCercana = cifra(Math.max(1, Math.round(e.km))); x.n.kmCercana = e.km; } })));

  // Obras.
  const obras = {}, empieza = [], sigue = [], eterna = [], abre = [];
  for (const o of lista(foto.obras)) {
    if (!o || o.id === undefined || !o.nombre) continue;
    const k = marca(o.id), v = rama.o[k], est = { proyecto: 'p', obra: 'o', abierta: 'a' }[o.estado] ?? 'p', av = num(o.avance, 0), fin = aMes(o.fin);
    let desde = v?.[1] ?? null;
    if (est === 'o' && (!v || v[0] === 'p')) {
      // Obra heredada: el comienzo se deduce de lo que lleva hecho y de lo que le falta.
      desde = av > .08 && fin > M ? Math.max(M - 120, Math.round(M - (fin - M) * av / Math.max(.05, 1 - av))) : M;
      if (!primera && av <= .3) empieza.push(() => red.deObra(o, null));
    } else if (est === 'o') {
      const meses = M - (desde ?? M);
      const hace = M - (v?.[2] ?? -99), caso = () => { const c = red.deObra(o, desde); c.alUsar = () => { obras[k][2] = M; }; return c; };
      if (hace < 6) { /* ya se habló de ella hace poco */ } else if (meses >= 30 || (fin !== null && fin < M && av < 1) || (meses >= 18 && av < .2)) eterna.push(caso);
      else if (meses >= 3 && av >= .15 && av < .98) sigue.push(caso);
    } else if (est === 'a' && !primera && v?.[0] !== 'a') abre.push(() => red.deObra(o, desde));
    obras[k] = v?.[2] !== undefined ? [est, desde ?? M, v[2]] : [est, desde ?? M];
  }
  pon('inauguracion', 7, abre, { urgente: 10, max: 4 });
  pon('obraEmpieza', 4, empieza, { urgente: 6, max: 3 });
  pon('obraEterna', eterna.length ? 2 : 0, mejores(eterna, 5, () => 1, 'eterna'));
  pon('obraAvanza', sigue.length ? 1.1 : 0, mejores(sigue, 5, () => 1, 'sigue'));
  alAcabar(() => { rama.o = obras; });

  // Material.
  const modelos = [], estrenados = [], viejos = [];
  for (const m of lista(foto.material)) {
    if (!m || !m.modelo || !(num(m.unidades, 1) > 0)) continue;
    const id = String(m.modelo), cifras = /\d{3,4}/.exec(id)?.[0], nombre = /^av/i.test(id) && cifras ? 'AV ' + cifras : cifras;
    modelos.push(id);
    if (!nombre) continue;
    const caso = () => { const c = red.vacio(), e = num(m.edad); c.n.edad = e ?? undefined; c.n.serie = +cifras; c.n.estadoMat = num(m.estado, undefined); Object.assign(c.h, { modelo: nombre, edad: e >= 2 ? cifra(Math.round(e)) : null, unidades: num(m.unidades) >= 2 ? cifra(m.unidades) : null, estadoMat: num(m.estado) === null ? null : cifra(Math.round(m.estado)) }); return c; };
    if (rama.m && !rama.m.includes(id) && num(m.edad, 0) < 6) estrenados.push(caso);
    if (num(m.edad, 0) >= 24) viejos.push(caso);
  }
  pon('trenNuevo', 4, estrenados.slice(0, 3), { urgente: 6, max: 3 });
  pon('trenViejo', viejos.length ? 1.3 : 0, mejores(viejos, 4, () => 1, 'viejos'));
  alAcabar(() => { rama.m = [...new Set([...(rama.m ?? []), ...modelos])].slice(-80); });

  // Lo que pide el país y cómo va.
  const D = red.pulso.demanda ?? {}, pet = red.pulso.peticiones ?? {}, faltan = [];
  for (const [eje, corto] of [['Cercanías', 'Cercanías'], ['Regional', 'Regional'], ['Larga distancia', 'Larga'], ['Mercancías', 'Mercancías']]) {
    const x = num(D[eje]);
    if (x === null || x < .5) continue;
    const p = lista(pet[eje])[0];
    faltan.push([x, () => { const c = red.vacio(); Object.assign(c.n, { falta: corto, barra: Math.round(x * 100) }); c.h.barra = cifra(Math.round(x * 100)); if (p?.texto) { c.h.peticion = String(p.texto).replace(/\.$/, '').replace(/:\s*/g, ', '); if (Array.isArray(p.lugar)) c.lugar = p.lugar.slice(0, 2); } return c; }]);
  }
  pon('demanda', faltan.length ? 1.5 : 0, faltan.sort((a, b) => b[0] - a[0]).map(x => x[1]));
  const P = red.pulso.pais;
  if (P && S.length) pon('pais', 1.1, [() => {
    const c = red.vacio(), t = num(P.conTren), a = num(P.vaciada?.salvados), b = num(P.vaciada?.perdidos), g = num(P.co2Evitado);
    const pct = t === null ? null : Math.round(t * 100);
    Object.assign(c.n, { conTren: pct ?? undefined, salvados: a ?? undefined, perdidos: b ?? undefined, saldo: a === null || b === null ? undefined : a - b, co2: g ?? undefined });
    Object.assign(c.h, { conTren: pct === null ? null : cifra(pct), sinTrenPct: pct === null || pct > 99 ? null : cifra(100 - pct), salvados: a === null ? null : mayus(letra(a)), perdidos: b === null ? null : mayus(letra(b)), co2: g === null ? null : g >= 1000 ? `${Math.round(g / 100) === 10 ? 'un millón' : cifra(g / 1000, 1) + ' millones'} de toneladas` : `${cifra(Math.round(g) * 1000)} toneladas` });
    return c;
  }], { max: 1 });

  // Dinero.
  const ing = num(foto.ingresosMes), gas = num(foto.gastosMes);
  if (ing !== null && gas !== null && ing + gas > 0) {
    const r = ing - gas, dinero = () => { const c = red.vacio(); Object.assign(c.h, { caja: cifra(r, Math.abs(r) < 10 ? 1 : 0), ingresos: cifra(ing, ing < 10 ? 1 : 0), gastos: cifra(gas, gas < 10 ? 1 : 0) }); return c; };
    if (r < 0 && (num(foto.caja, 0) < 300 || -r > ing * .1)) pon('cajaRoja', num(foto.caja, 1) < 0 ? 2.2 : 1.1, [dinero], { max: 1 });
    else if (r > ing * .04 && r >= .1) pon('cajaVerde', .7, [dinero], { max: 1 });
  }

  // Políticas: la recién puesta es noticia; las demás salen de vez en cuando.
  const activas = politicasActivas(estado), conocidas = rama.w;
  const dePolitica = id => () => { const c = red.vacio(); c.h.politica = lista(Politicas.POLITICAS).find(p => p.id === id)?.nombre ?? null; return c; };
  const viejas = [];
  for (const id of activas) {
    const esNueva = conocidas ? !conocidas.includes(id) : !primera;
    if (esNueva) { if (POR_GRUPO.has('pol:' + id)) pon('pol:' + id, 5, [dePolitica(id)], { urgente: 7, max: 2 }); pon('politica', 1.5, [dePolitica(id)], { max: 1 }); } else if (POR_GRUPO.has('pol:' + id)) viejas.push(id);
  }
  for (const id of mejores(viejas, 2, () => 1, 'politicas')) pon('pol:' + id, .8, [dePolitica(id)], { max: 1 });
  alAcabar(() => { rama.w = activas; });

  // Encargos.
  const [hechos, fallidos] = encargosDelMes(estado, opciones, M), dichos = new Set(rama.x);
  const deEncargo = e => () => { const c = red.vacio(); c.h.encargo = String(e.titulo ?? '').replace(/[«».]/g, '').trim() || null; if (Array.isArray(e.lugar) && num(e.lugar[0]) !== null) c.lugar = e.lugar.slice(0, 2); return c; };
  const sinContar = xs => xs.filter(e => e?.titulo && !dichos.has(marca(e.id ?? e.titulo)));
  pon('encargoBien', 6, sinContar(hechos).map(deEncargo), { urgente: 9, max: 2 });
  pon('encargoMal', 6, sinContar(fallidos).map(deEncargo), { urgente: 8, max: 2 });
  alAcabar(() => { rama.x = [...rama.x, ...[...hechos, ...fallidos].filter(e => e?.titulo).map(e => marca(e.id ?? e.titulo))].slice(-40); });

  // Lo que cada uno recuerda.
  const contentos = [], hartos = [];
  for (const [quien, q] of Object.entries(rama.q)) {
    if (!PERSONAJES[quien] || !Array.isArray(q)) { delete rama.q[quien]; continue; }
    const s = hay.get(q[0]), p = num(s?.puntualidad), hace = M - q[1];
    if (!s || hace > 60) { if (hace > 24) delete rama.q[quien]; continue; }
    const caso = () => { const c = red.deServicio(s, { h: { mesRecuerdo: nombreMes(q[1], M) } }); c.solo = quien; c.alUsar = () => { if (p >= 90) delete rama.q[quien]; else q[1] = M; }; return c; };
    if (p >= 90 && hace >= 2) contentos.push(caso); else if (p < 79 && hace >= 4) hartos.push(caso);
  }
  pon('perdon', 2.6, mejores(contentos, 5, () => 1, 'perdon'), { max: 2 });
  pon('sigue', 2, mejores(hartos, 5, () => 1, 'sigue'), { max: 2 });

  // Calendario.
  const conTrenes = S.length > 0, toca = (nombres, sal) => {
    const xs = S.filter(s => s.producto !== 'Mercancías' && lista(s.paradas).some(id => nombres.has(plano(red.sitio(id)?.nombre))));
    return xs.length ? mejores(xs, 1, viajeros, sal)[0] : null;
  };
  const enSitio = (provs, sal, alt) => {              // un pueblo de esas provincias con un tren que pare en él
    const xs = [];
    for (let j = 0, z = Math.floor(tira(sal) * S.length); j < S.length && xs.length < 5; j++) {
      const s = S[(j + z) % S.length];
      if (s.producto === 'Mercancías') continue;
      const x = lista(s.paradas).map(id => red.sitio(id)).filter(q => q && (provs.has(String(q.codigo).slice(0, 2)) || (alt && q.alt >= alt)));
      if (x.length) xs.push([s, x[Math.floor(tira(sal, j) * x.length)]]);
    }
    return xs;
  };
  const DONDE = { sanfermin: 'pamplona', fallas: 'valencia', feria: 'sevilla', pilar: 'zaragoza', carnaval: 'cadiz', hogueras: 'alicante' };
  for (const [g, dias, peso] of calendario(M)) {
    if (!conTrenes) continue;
    let casos;
    if (DONDE[g]) { const s = toca(new Set([DONDE[g]]), g); casos = [() => { const c = s ? red.deServicio(s) : red.vacio(); c.n.con = s ? 1 : 0; if (s) { const id = lista(s.paradas).find(x => plano(red.sitio(x)?.nombre) === DONDE[g]), a = red.sitio(id); c.h.eltren = `${NOMBRE_TREN[s.producto] ?? 'el tren'} a ${a.nombre}`; c.lugar = num(a.lon) === null ? null : [a.lon, a.lat]; } return c; }]; }
    else if (g === 'calor' || g === 'nieve') casos = enSitio(g === 'calor' ? HORNO : FRIO, g, g === 'nieve' ? 850 : 0).map(([s, x], j) => () => {
      const c = red.deServicio(s); c.svc = null; red.sitioEnHuecos(c, x);
      c.h.eltren = `${NOMBRE_TREN[s.producto] ?? 'el tren'} a ${x.nombre}`;
      const m = red.general.mes; c.h.grados = cifra((m === 7 || m === 8 ? 38 : 36) + Math.floor(tira('grados', j) * (m === 7 || m === 8 ? 6 : 4)));
      return c;
    });
    else casos = mejores(S.filter(s => s.producto !== 'Mercancías'), 4, viajeros, g).map(s => () => red.deServicio(s));
    // El 1 de enero de 2027 no se habla de otra cosa.
    const estreno = red.general.anyo === 2027 && red.general.mes === 1;
    pon(g, peso, casos, { dias, max: g === 'imagenDia' ? 1 : g === 'imagenNueva' && estreno ? 5 : 3, decae: estreno ? .8 : undefined,
      urgente: (estreno && { imagenDia: 12, imagenNueva: 7 }[g]) || (FIESTAS.has(g) ? 1 : undefined) });
  }

  // Y la vida, que sigue.
  if (!conTrenes) pon('vacia', 6, [() => red.vacio()], { max: 9 });
  else {
    const normales = S.filter(s => s.producto !== 'Mercancías'), xs = mejores(normales.length ? normales : S, 6, () => 1, 'normales');
    pon('nada', 2, de(xs), { max: 6 });
    pon('noche', 1.1, de(xs), { max: 2 });
    const rivales = normales.filter(s => /^AV/.test(s.producto) && lista(s.paradas).length > 1).map(s => {
      const P = [s.paradas[0], s.paradas[s.paradas.length - 1]].map(id => red.sitio(id)), k = P.findIndex(x => x && RIVALES[plano(x.nombre)] && aMes(RIVALES[plano(x.nombre)]) <= M);
      return k >= 0 && P.some(x => x && plano(x.nombre) === 'madrid') ? [s, P[k]] : null;
    }).filter(Boolean);
    pon('competencia', rivales.length ? 1.2 : 0, mejores(rivales, 4, () => 1, 'rivales').map(([s, x]) => () => { const c = red.deServicio(s); c.h.destino = x.nombre; c.h.eltren = `${NOMBRE_TREN[s.producto]} a ${x.nombre}`; return c; }), { max: 2 });
  }
  return T;
}
const FIESTAS = new Set(['navidad', 'reyes', 'sanfermin', 'fallas', 'semanasanta', 'feria', 'cole', 'pilar', 'imagenAntes']);      // cada año, al menos una vez

function politicasActivas(estado) {
  const a = estado?.politicas?.activas ?? null, nivel = v => (v && typeof v === 'object' ? num(v.nivel, 1) : v === true ? 1 : num(v, 0));
  if (Array.isArray(a)) return a.map(x => (Array.isArray(x) ? (nivel(x[1]) > 0 ? x[0] : null) : typeof x === 'string' ? x : x?.id)).filter(Boolean);
  return a && typeof a === 'object' ? Object.keys(a).filter(k => nivel(a[k]) > 0) : [];
}
/** [cumplidos, fallidos] de este mes: los que pasa quien llama o, si no, los del historial guardado. */
function encargosDelMes(estado, opciones, M) {
  if (opciones.cumplidos || opciones.vencidos) return [lista(opciones.cumplidos), lista(opciones.vencidos)];
  const bien = [], mal = [];
  let h = [];
  try { h = Encargos.historial?.(estado); } catch { /* un guardado viejo no puede dejar mudo el andén */ }
  for (const e of lista(h)) {
    if (!e || typeof e !== 'object' || Array.isArray(e)) continue;
    const m = aMes(e.fecha);
    if (m === null || M - m > 1 || m - M > 1) continue;
    if (e.resultado === 'cumplido') bien.push(e); else if (e.resultado === 'vencido' || e.resultado === 'fallido') mal.push(e);
  }
  return [bien, mal];
}

// ───────────────────────────────────────────────────────────── elegir, rellenar y firmar

const MALAS = new Set(['retraso', 'menosTrenes']);          // de esto se acuerda quien lo escribe
const LABORABLES = new Set(['nerea', 'pau', 'elena', 'inigo', 'lucia']);

export function mensajes(estado, foto, pulso, n = 8, opciones = {}) {
  estado ??= {}; foto ??= {}; opciones ??= {};
  n = Math.max(0, Math.floor(num(n, 8)));
  const rama = abrir(estado), semilla = foto.semilla ?? estado.semilla ?? 0;
  const M = aMes(foto.fecha) ?? (rama.u === null ? 2026 * 12 : rama.u + 1);
  if (rama.u !== null && M < rama.u) { rama.f = {}; rama.p = {}; rama.q = {}; rama.l = {}; }      // partida rebobinada
  rama.k = M === rama.u ? rama.k + 1 : 0;
  const tanda = rama.k, raiz = huella(semilla, 'anden', M, tanda), tira = (...c) => azar(raiz, ...c);
  const red = new Red(foto, pulso, M, tira); red.semilla = semilla; red.raiz = raiz;

  const gastadas = new Set();
  for (const k of Object.keys(rama.f)) {
    if (!(M - k < MEMORIA)) { delete rama.f[k]; continue; }
    const t = rama.f[k]; for (let i = 0; i + 4 <= t.length; i += 4) gastadas.add(t.slice(i, i + 4));
  }
  const alCierre = [], T = temas(red, rama, estado, opciones, f => alCierre.push(f));
  const hilos = [], hablan = new Map();          // quién ha hablado y cuántas veces
  const fin = diasDe(M), cabeza = Object.keys(PERSONAJES).length;
  let total = 0, tirada = 0;
  const veces = () => Math.floor(total / (cabeza * .7));         // con listas largas se permite volver a hablar

  /** Una frase con todo puesto, o null. No cambia nada hasta que se acepta. */
  function componer(f, c, padre) {
    const quien = PERSONAJES[f.quien];
    if (gastadas.has(f.clave) || !f.si.every(x => cumple(c.n, x))) return null;
    if (quien.hasta && red.general.anyo > quien.hasta && !f.si.some(([k, op]) => k === 'anyo' && op === '>=')) return null;
    if ((f.quien === 'pueblo' || f.quien === 'alcaldia') && !(c.pueblo && c.pueblo.hab > 0 && c.pueblo.hab < CAPITAL_RUIDO)) return null;
    const suma = [], hueco = h => {
      const [b, forma] = h.split(':');
      if (forma) return (b === 'pueblo' ? c.g : b === 'destino' ? c.gDestino : null)?.[forma];
      if (h === 'quien') return padre?.quien;
      if (h === 'horaTren') return padre?.horaTren ?? c.horaTren;
      if (h in c.h) return c.h[h];
      const [v, cuenta] = manias(f.quien, h, rama, red);
      if (v !== null && cuenta) suma.push(cuenta);
      return v;
    };
    const texto = rellenar(f, hueco);
    if (texto === null || texto.length > LARGO) return null;
    const slug = c.h.pueblo ? plano(c.h.pueblo).replace(/ /g, '').slice(0, 18) : null, firma = t => t.replace('{pueblo}', c.h.pueblo ?? '').replace('{slug}', slug ?? '');
    return { f, texto, suma, autor: firma(quien.autor), cuenta: firma(quien.cuenta), nombre: firma(quien.nombre), ciudad: f.quien === 'pueblo' || f.quien === 'alcaldia' ? c.h.pueblo : quien.ciudad };
  }
  function aceptar(m) {
    gastadas.add(m.f.clave); rama.f[M] = (rama.f[M] ?? '') + m.f.clave;
    for (const k of new Set(m.suma)) rama.c[k] = (rama.c[k] ?? 0) + 1;
    hablan.set(m.f.quien, (hablan.get(m.f.quien) ?? 0) + 1); rama.p[m.f.quien] = M; total++;
  }

  /** Intenta contar algo de un tema. true si ha salido. */
  function contarTema(t) {
    const frases = POR_GRUPO.get(t.g) ?? [], z = tirada++, orden = t.orden ??= t.casos.map((x, i) => i);
    while (orden.length) {
      const ic = orden[0], c = t.hechos?.[ic] ?? t.casos[ic]?.();
      (t.hechos ??= {})[ic] = c;
      if (!c) { orden.shift(); continue; }
      const lim = veces(), dias = t.dias ?? [1, fin], cand = [];
      for (const f of frases) {
        if (gastadas.has(f.clave) || (hablan.get(f.quien) ?? 0) > lim || (c.solo && c.solo !== f.quien)) continue;
        const v = f.dias ? [Math.max(dias[0], f.dias[0]), Math.min(dias[1], f.dias[1])] : dias.slice();
        if (f.lectivo) { const m = red.general.mes; if (m === 7 || m === 8) continue; if (m === 12) v[1] = Math.min(v[1], 21); else if (m === 1 && !f.dias) v[0] = Math.max(v[0], 8); }
        if (v[0] > v[1]) continue;
        const hace = rama.p[f.quien] === undefined ? 9 : M - rama.p[f.quien], suya = c.ciudades?.includes(PERSONAJES[f.quien].ciudad);
        cand.push([(hace <= 0 ? .1 : hace === 1 ? .35 : hace === 2 ? .7 : 1) * (suya ? 2.5 : 1) * (f.si.length ? 1.5 : 1) * (f.huecos.length ? 1.25 : 1), f, v]);
      }
      while (cand.length) {
        let s = 0; for (const x of cand) s += x[0];
        let r = tira('frase', z, ic, cand.length) * s, i = 0;
        while (i < cand.length - 1 && (r -= cand[i][0]) >= 0) i++;
        const [, f, v] = cand.splice(i, 1)[0];
        const cuando = fijarHora(f, v, z);
        c.horaTren = reloj(cuando.min - (t.g === 'retraso' ? num(c.h.min, 0) : 0) - 2 - Math.floor(tira('tren', z) * 5));
        const m = componer(f, c, null);
        if (!m) continue;
        aceptar(m); t.usos++; c.alUsar?.(); if (c.dicho) rama.r = (rama.r + c.dicho).slice(-90);
        if (c.svc && MALAS.has(t.g) && f.quien !== 'pueblo') rama.q[f.quien] = [marca(c.svc.id), M];
        const hilo = { g: t.g, c, cuando, ventana: v, ms: [m] };
        hilos.push(hilo); responder(hilo, z);
        orden.push(orden.shift());                 // el siguiente mensaje del tema, de otro caso
        return true;
      }
      orden.shift();
    }
    return false;
  }
  function fijarHora(f, v, z) {
    let d = v[0] + Math.floor(tira('dia', z) * (v[1] - v[0] + 1));
    if (LABORABLES.has(f.quien) && !f.dias) { const s = diaSemana(M, d); if (s >= 5) d = d + 7 - s <= v[1] ? d + 7 - s : Math.max(v[0], d - s + 4); }
    const H = f.horas ? [f.horas] : PERSONAJES[f.quien].horas, h = H[Math.floor(tira('franja', z) * H.length)];
    // Solo el reloj escribe siempre a las y diez.
    let min = f.quien === 'reloj' && h[0] === h[1] ? h[0] * 60 + 10 : Math.floor((h[0] + tira('hora', z) * (h[1] > h[0] ? h[1] - h[0] : .9)) * 60);
    if (min >= 1440) { min -= 1440; if (d < fin) d++; }
    return { d, min };
  }
  function responder(hilo, z) {
    const madre = hilo.ms[0], c = hilo.c, propias = madre.f.hilo;
    const pon = (f, i) => {
      const previo = hilo.ms[hilo.ms.length - 1];
      if (total >= n || f.quien === previo.f.quien || (f.quien !== madre.f.quien && f.quien !== 'tenfe' && (hablan.get(f.quien) ?? 0) > veces())) return false;
      if (f.quien === 'tenfe' && (hablan.get('tenfe') ?? 0) >= 1 + total / 5) return false;
      const m = componer(f, c, { quien: previo.nombre, horaTren: c.horaTren });
      if (!m) return false;
      m.pausa = Math.round((f.quien === 'tenfe' ? 35 : 3) + tira('pausa', z, i) * (f.quien === 'tenfe' ? 160 : 40));
      aceptar(m); hilo.ms.push(m);
      return true;
    };
    if (propias.length) { if (tira('hilo', z) < .8) for (let i = 0; i < propias.length; i++) if (!pon(propias[i], i)) break; return; }
    const g = POR_GRUPO.get('r:' + hilo.g) ?? null;
    if (!g || tira('hilo', z) > .42) return;
    const j = Math.floor(tira('cual', z) * g.length);
    for (let i = 0; i < g.length; i++) if (pon(g[(i + j) % g.length], i)) return;
  }

  // Primero lo que no se puede callar; después, a sorteo.
  for (const t of T.filter(t => t.urgente).sort((a, b) => b.urgente - a.urgente)) { if (total >= Math.max(1, n * .7)) break; contarTema(t); }
  const vivos = T.slice();
  while (total < n && vivos.length) {
    const p = vivos.map(t => (t.usos >= (t.max ?? 5) + veces() * 4 ? 0 : t.peso * (t.decae ?? .42) ** t.usos)), s = p.reduce((a, b) => a + b, 0);
    if (!(s > 0)) break;
    let r = tira('tema', tirada) * s, i = 0;
    while (i < vivos.length - 1 && (r -= p[i]) >= 0) i++;
    if (p[i] <= 0 || !contarTema(vivos[i])) vivos.splice(i, 1);
  }
  for (const f of alCierre) f();

  const salida = publicar(hilos, rama, M, fin, tira);
  rama.u = M;
  if (salida.length) rama.a = salida[salida.length - 1].personaje;
  const pl = Object.entries(rama.l); if (pl.length > 40) rama.l = Object.fromEntries(pl.sort((a, b) => b[1] - a[1]).slice(0, 40));
  return salida;
}

const reloj = min => { const m = ((Math.round(min) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

/** Ordena los hilos por fecha y evita que alguien hable dos veces seguidas. */
function publicar(hilos, rama, M, fin, tira) {
  const orden = h => h.cuando.d * 1440 + h.cuando.min, primero = h => h.ms[0].f.quien, ultimo = h => h.ms[h.ms.length - 1].f.quien;
  hilos.sort((a, b) => orden(a) - orden(b));
  const cola = hilos.slice(), puestos = [];
  let previo = rama.a;
  // Un hilo se puede adelantar si no es de una fecha ni de una hora señaladas.
  const cabe = (h, d) => !h.ms[0].f.dias && !h.ms[0].f.horas && d >= h.ventana[0] && d <= h.ventana[1];
  while (cola.length) {
    let h = cola[0];
    if (primero(h) !== previo) cola.shift();
    else {
      const i = cola.findIndex((x, j) => j && primero(x) !== previo && cabe(x, h.cuando.d)), u = puestos[puestos.length - 1];
      if (i > 0) { const [x] = cola.splice(i, 1); x.cuando = h.cuando; h = x; }
      else if (u && u.ms.length > 1 && primero(u) !== previo) {      // sobra la última respuesta del hilo anterior
        do u.ms.pop(); while (u.ms.length > 1 && ultimo(u) === primero(h));
        previo = ultimo(u); continue;
      } else { cola.shift(); continue; }
    }
    puestos.push(h); previo = ultimo(h);
  }
  const r = [], a = Math.floor(M / 12), m = String(M % 12 + 1).padStart(2, '0'), nueva = a >= 2027;
  let k = 0, reciente = -1;
  for (const h of puestos) {
    // Nadie escribe antes que el de arriba.
    let t = Math.max(orden(h), Math.min(reciente + 1, fin * 1440 + 1439)); reciente = t;
    let id0 = null;
    h.ms.forEach((x, j) => {
      if (j) t = Math.min(t + x.pausa, Math.floor(t / 1440) * 1440 + 1439);
      const id = `anden-${a}-${m}-${rama.k}-${k++}`, lugar = x.f.quien === 'pueblo' || x.f.quien === 'alcaldia' ? h.c.lugarPueblo ?? h.c.lugar : h.c.lugar;
      const msg = { id, autor: x.autor, cuenta: x.cuenta, avatar: avatarDe(x.f.quien, nueva ? 'nueva' : 'antigua'), texto: x.texto, animo: x.f.animo, hora: reloj(t % 1440),
        fecha: `${a}-${m}-${String(Math.floor(t / 1440)).padStart(2, '0')}`, personaje: x.f.quien, ciudad: x.ciudad, tema: h.g };
      if (lugar && num(lugar[0]) !== null && num(lugar[1]) !== null) msg.lugar = [lugar[0], lugar[1]];
      if (h.c.svc) msg.servicio = h.c.svc.id;
      if (j) msg.respuestaA = id0; else id0 = id;
      r.push(msg);
    });
  }
  return r;
}

// ───────────────────────────────────────────────────────────── caras

/** Los datos del avatar de un personaje; el de la compañía cambia con la imagen de 2027. */
export function avatarDe(personaje, epoca = 'antigua') {
  const a = PERSONAJES[personaje]?.avatar;
  if (!a) return null;
  if (a.especie !== 'galleta') return a;
  return { especie: 'galleta', fondo: epoca === 'nueva' ? a.fondoNuevo : a.fondo, trazo: a.trazo, epoca };
}

const oscuro = (c, k = .8) => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
function persona(a) {
  const { piel, pelo, ropa } = a, som = oscuro(piel, .86), tinta = '#2a2320', atras = [], delante = [];
  const casco = `<path d="M20.5 27C20 15 26 11.500 32 11.500S44 15 43.500 27C41 22 38 20.500 32 20.500S23 22 20.500 27Z" fill="${pelo}"/>`;
  switch (a.peinado) {
    case 'largo': case 'melena': atras.push(`<path d="M19 27C18 13 25 10 32 10S46 13 45 27L${a.peinado === 'largo' ? '47 48H17' : '45.500 40H18.500'}Z" fill="${pelo}"/>`); delante.push(casco); break;
    case 'rizado': atras.push([[22, 21, 6], [26, 15, 6], [33, 13, 6.5], [40, 16, 6], [43, 22, 5.5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${pelo}"/>`).join('')); break;
    case 'moño': atras.push(`<circle cx="32" cy="9.500" r="5" fill="${pelo}"/>`); delante.push(casco); break;
    case 'coleta': atras.push(`<path d="M42 18C51 20 50 34 46 42C44 36 43 30 40 24Z" fill="${pelo}"/>`); delante.push(casco); break;
    case 'flequillo': delante.push(`<path d="M20.500 29C19.500 15 25 11 32 11S44.500 15 43.500 29L42 22.500C36 24.500 30 24.500 22 22.500Z" fill="${pelo}"/>`); break;
    case 'calvo': delante.push(`<path d="M20.800 29C20 26 20.500 23 21.500 21.500L23 28ZM43.200 29C44 26 43.500 23 42.500 21.500L41 28Z" fill="${pelo}"/>`); break;
    case 'toca': atras.push(`<path d="M15 50C13 20 22 9 32 9S51 20 49 50Z" fill="${ropa}"/>`); delante.push(`<path d="M20 34C18 17 25 13 32 13S46 17 44 34C44 21 38 18.500 32 18.500S20 21 20 34Z" fill="#fff"/>`); break;
    default: delante.push(casco);
  }
  if (a.barba) delante.push(`<path d="M21.800 29C22 40 27 43.500 32 43.500S42 40 42.200 29C40 34.500 36 34 32 34S24 34.500 21.800 29Z" fill="${pelo}"/><path d="M29 37.300Q32 39 35 37.300" stroke="${som}" stroke-width="1.200" fill="none" stroke-linecap="round"/>`);
  else delante.push(`<path d="M28.500 35.500Q32 38 35.500 35.500" stroke="${oscuro(piel, .6)}" stroke-width="1.400" fill="none" stroke-linecap="round"/>`);
  if (a.bigote) delante.push(`<path d="M26.500 34.300C29 31.700 31 32.300 32 33.200C33 32.300 35 31.700 37.500 34.300C35 35 33 34.800 32 34.300C31 34.800 29 35 26.500 34.300Z" fill="${pelo}"/>`);
  delante.push(`<circle cx="27.500" cy="28.500" r="1.350" fill="${tinta}"/><circle cx="36.500" cy="28.500" r="1.350" fill="${tinta}"/>`);
  if (a.gafas) delante.push(`<g fill="none" stroke="${tinta}" stroke-width="1.200"><circle cx="27.500" cy="28.500" r="3.700"/><circle cx="36.500" cy="28.500" r="3.700"/><path d="M31.200 28.500H32.800"/></g>`);
  const G = { casco: ['#ffb000', 'M18 22C18 11 25 7.500 32 7.500S46 11 46 22Z', 'M15.500 21.500H48.500V24H15.500Z'], bici: ['#2e9e6b', 'M18.500 21C19 10 26 7.500 32 7.500S45 10 45.500 21L40 19H24Z', 'M25 9L24 19M32 7.500V18.500M39 9L40 19'], gorra: [oscuro(ropa, .75), 'M19.500 21.500C19.500 11.500 26 9.500 32 9.500S44.500 11.500 44.500 21.500Z', 'M19.500 20H51C51 23 45 23.500 40 22.800H19.500Z'], boina: ['#2f2a28', 'M16.500 20C16 11 27 8.500 36 9.500S48 16 46 20.500C38 18.500 26 18.500 16.500 20Z', ''], ferroviaria: ['#26324a', 'M19 18C17 10 26 8 32 8S47 10 45 18Z', 'M19.500 17.500H44.500V21.500H19.500Z'] }[a.gorro];
  if (G) delante.push(`<path d="${G[1]}" fill="${G[0]}"/>` + (a.gorro === 'bici' ? `<path d="${G[2]}" stroke="#1c6b48" stroke-width="1.500" fill="none"/>` : `<path d="${G[2]}" fill="${oscuro(G[0], .72)}"/>`) + (a.gorro === 'ferroviaria' ? '<circle cx="32" cy="13.500" r="2" fill="#e0b03c"/>' : ''));
  return `${atras.join('')}<path d="M27.500 37H36.500V47H27.500Z" fill="${som}"/><path d="M12 57C13 47.500 20 45 27 44.500Q32 49 37 44.500C44 45 51 47.500 52 57A32 32 0 0 1 12 57Z" fill="${ropa}"/><ellipse cx="32" cy="28" rx="10.800" ry="12.600" fill="${piel}"/>${delante.join('')}`;
}
/** Dibuja un avatar como texto SVG, sin tocar el documento. Vale para cualquier objeto `avatar` de los mensajes. */
export function avatarSVG(a, lado = 40) {
  if (!a) return '';
  let d = '';
  switch (a.especie) {
    case 'galleta': d = a.epoca === 'nueva'
      ? `<path transform="translate(9 9) scale(.46)" fill="${a.trazo}" fill-rule="evenodd" d="${Galleta.GALLETA_MINI ?? 'M50 5a45 45 0 1 0 .1 0ZM50 15a35 35 0 1 1-.1 0Z'}"/>`
      : `<text x="32" y="38" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="19" letter-spacing="-1" fill="${a.trazo}">ten fe</text>`; break;
    case 'paloma': d = `<path d="M9 45C14 30 24 27 33 28C35 18 41 13 47 15C52 17 52 23 50 27C49 41 41 50 27 50C20 50 13 48 9 45Z" fill="${a.plumas}"/><path d="M34 28C36 19 41 14 46.500 15C51 17 51.500 23 49.500 28C45 33 38 33 34 28Z" fill="${a.cuello}"/><path d="M51 20L57 22.500L50.800 24.500Z" fill="${a.pico}"/><circle cx="46.500" cy="20.500" r="2.200" fill="#f28c38"/><circle cx="46.500" cy="20.500" r="1" fill="#1b1b1b"/><path d="M16 42C23 33 33 34 39 38C35 44 25 46 16 42Z" fill="${oscuro(a.plumas, .78)}"/><path d="M28 50V56M34 49V55" stroke="#d9705a" stroke-width="2" stroke-linecap="round"/>`; break;
    case 'escudo': d = `<path d="M17 20H47V36C47 46 40 51 32 54C24 51 17 46 17 36Z" fill="${a.campo}" stroke="${a.faja}" stroke-width="2.500"/><path d="M18 31H46V37H18Z" fill="${a.faja}"/><path d="M20 17L18 9L25 13L32 7L39 13L46 9L44 17Z" fill="${a.faja}"/>`; break;
    case 'casas': d = `<path d="M4 46C16 38 30 41 60 46A32 32 0 0 1 4 46Z" fill="#8fb573"/><path d="M27 18H37V46H27Z" fill="${a.torre}"/><path d="M25 19L32 9L39 19Z" fill="${a.tejado}"/><circle cx="32" cy="24" r="2.300" fill="#5b4a3a"/><path d="M11 33H26V47H11ZM38 31H53V47H38Z" fill="${a.pared}"/><path d="M9 34L18.500 26L28 34ZM36 32L45.500 24L55 32Z" fill="${a.tejado}"/><path d="M16 38H20V42H16ZM43 36H47V40H43Z" fill="#f7c948"/>`; break;
    case 'periodico': d = `<path d="M15 15H49V50H15Z" fill="${a.papel}" stroke="${a.tinta}" stroke-width="1.500"/><path d="M19 20H45" stroke="${a.tinta}" stroke-width="4"/><path d="M19 27H31V38H19Z" fill="${a.tinta}" opacity=".75"/><path d="M34 28H45M34 32H45M34 36H45M19 42H45M19 46H39" stroke="${a.tinta}" stroke-width="1.600"/>`; break;
    case 'pantalla': d = `<rect x="11" y="19" width="42" height="24" rx="4" fill="${a.marco}"/><path d="M31 43V51M22 51H42" stroke="${a.marco}" stroke-width="3" stroke-linecap="round"/><path d="M17 26H31M17 31H27M17 36H35M40 26H47M40 31H47M42 36H47" stroke="${a.luz}" stroke-width="2.400" stroke-linecap="round" stroke-dasharray="1.500 2.600"/>`; break;
    case 'reloj': d = `<circle cx="32" cy="32" r="20" fill="${a.esfera}" stroke="${a.aro}" stroke-width="4"/><path d="M32 15V19M32 45V49M15 32H19M45 32H49" stroke="${a.aro}" stroke-width="2.500"/><path d="M32 32L23.300 27M32 32L42.500 26" stroke="${a.agujas}" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="32" r="2.300" fill="#c0392b"/>`; break;
    case 'grupo': d = [[16, 36, 0], [48, 36, 2], [32, 33, 1]].map(([x, y, i]) => `<path d="M${x - 11} 57C${x - 11} ${y + 10} ${x + 11} ${y + 10} ${x + 11} 57A32 32 0 0 1 ${x - 11} 57Z" fill="${a.colores[i]}"/><circle cx="${x}" cy="${y - 7}" r="8.500" fill="${a.pelo}"/><ellipse cx="${x}" cy="${y - 4}" rx="6" ry="7" fill="${a.piel}"/><circle cx="${x - 2.400}" cy="${y - 4.500}" r=".9" fill="#2a2320"/><circle cx="${x + 2.400}" cy="${y - 4.500}" r=".9" fill="#2a2320"/><path d="M${x - 2} ${y - .5}Q${x} ${y + 1} ${x + 2} ${y - .5}" stroke="#8a4b3a" stroke-width="1.100" fill="none"/>`).join(''); break;
    default: d = persona(a);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="${a.fondo}"/>${d}</svg>`;
}
