// anden-test.mjs — Prueba de «El Andén».   node tools/proposito/anden-test.mjs [--ver [mensajes]] [--todo]
//   MESES=12 acorta las partidas largas (son de 360 meses).
//   --ver 80   imprime 80 mensajes seguidos de una partida simulada      --todo   imprime todas las frases rellenas con un ejemplo
import assert from 'node:assert/strict';
import * as A from '../../dist/complementos/proposito/anden.js';
import { PERSONAJES, GENTILICIOS, formas, plano } from '../../dist/complementos/proposito/anden-textos.js';
import { pulso } from '../../dist/complementos/proposito/pulso.js';
import { POLITICAS } from '../../dist/complementos/proposito/politicas.js';
import { fotoEjemplo } from '../../dist/complementos/proposito/ejemplo.js';
import { fotoReal, nomenclator } from './red-real.mjs';

const F = A.FRASES_LISTAS, args = process.argv.slice(2);
let hechas = 0;
const prueba = (nombre, f) => { const t = performance.now(), r = f(); hechas++; console.log('  ✓', nombre, `(${Math.round(performance.now() - t)} ms)`, r ? '— ' + r : ''); };
const congelar = x => { if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); for (const v of x instanceof Map ? x.values() : Object.values(x)) congelar(v); } return x; };
const mesDe = x => +x.fecha.slice(0, 4) * 12 + +x.fecha.slice(5, 7) - 1;

// ── lo que no puede salir nunca
const PROHIBIDO = /renfe|(?<!\p{L})(adif|ouigo|iryo|sncf|talgo|caf|siemens|alstom|bombardier|stadler|alsa|blablacar|ryanair|vueling|iberia|whatsapp|twitter|instagram|tiktok|facebook|google|youtube|spotify|netflix|amazon|mercadona|psoe|pp|vox|podemos (y|e) |sumar|claude|gpt|idiotas?|imb[eé]cil(es)?|gilipollas|put[ao]s?|mierda|coño|cabr[oó]n(es)?|subnormal(es)?|tont[oa]s?|est[uú]pid[oa]s?)(?!\p{L})/iu;
/** Fallos de juntura, de concordancia y de ortografía que se ven con una regla. */
const FALLOS = [
  [/[{}\[\]]|undefined|\bnull\b|NaN|\[object/, 'hueco sin rellenar'], [/ {2,}|^ | $/, 'espacios de más'], [/ [,.;:!?»]/, 'espacio antes de signo'], [/[^.]\.\.(?!\.)|,,|\.,/, 'puntuación doble'],
  [/(^|[^\p{L}])([Dd]e|[Aa]) el /u, 'de el / a el'], [/(^|[^\p{L}])(del|al) (El|La|Los|Las) /u, 'contracción con nombre propio'],
  [/(^|[^\d.,])1 (minutos|habitantes|kilómetros|vecinos|unidades|años|metros|trenes|meses)\b/, 'uno en plural'], [/\b(un|una) (trenes|horas|minutos|años|meses|convocatorias)\b/i, 'un + plural'],
  [/\b(dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce) (tren|hora|minuto|año|mes|convocatoria)\b/i, 'número + singular'],
  [/(^|\s)y ([iIíÍ]|[hH]i(?![ae]))\p{L}/u, 'y ante i'], [/(^|\s)o [hH]?[oOóÓ]\p{L}/u, 'o ante o'], [/[.!?…] \p{Ll}/u, 'minúscula tras punto'], [/^[\p{Ll}]/u, 'empieza en minúscula'],
  [/\b(el|los|un|del|al) (línea|estación|líneas)\b|\bla (cercanías|regional|AVE|AVLO|Avant|Intercity|mercancías)\b/i, 'artículo cambiado'], [/["“”]|(?<!\p{L})'|'(?!\p{L})/u, 'comillas que no son de aquí'],
];
const excepciones = t => t.replace(/ten fe/g, 'Ten fe');           // el nombre de la compañía va en minúscula hasta al empezar
function revisar(texto, quien = '') {
  const t = excepciones(texto);
  assert(t.length > 0 && t.length <= A.LARGO, `${t.length} letras: ${t}`);
  assert(!PROHIBIDO.test(t), 'palabra prohibida: ' + t);
  for (const [re, que] of FALLOS) assert(!re.test(t), `${que}: ${t}`);
  for (const [a, b] of ['«»', '¿?', '¡!', '()']) assert.equal(t.split(a).length, t.split(b).length, `${a}${b} sin pareja: ${t}`);
  assert(/[.!?…»]$/.test(t), 'sin punto final: ' + t);
}

console.log('la propia prueba');
prueba('las reglas cazan lo que tienen que cazar', () => {
  const escapan = []; for (const mal of ['Viene {min} tarde.', 'Vengo de el AVE a Madrid.', 'Voy al El Escorial.', 'Quedan 1 minutos.', 'Hay un trenes.', 'Hay tres tren al día.', 'Madrid y Irun.', 'Madrid o Oviedo.', 'Fin. ahora no.', 'hola.', 'La cercanías va llena.', 'Dijo «hola.', 'Viene tarde', 'Son undefined minutos.', 'Aquí manda Renfe.', 'Qué tonto.', 'Hola , adiós.', 'a'.repeat(221) + '.'])
    { let cazado = false; try { revisar(mal); } catch { cazado = true; } if (!cazado) escapan.push(mal); }
  assert.deepEqual(escapan, [], 'se le ha escapado');
  for (const bien of ['Vengo de El Escorial.', 'Voy a A Coruña y a L\'Hospitalet.', 'Soy O Barco.', 'ten fe responde.', 'Café y cono.', '¿Y Huesca? Bien.', 'Quedan 1,2 millones de años.']) revisar(bien);
});

console.log('personajes');
prueba('son cuarenta, con nombre, cuenta, ciudad, manía y horas', () => {
  const P = Object.entries(PERSONAJES); assert.equal(P.length, 40);
  assert.equal(new Set(P.map(([, p]) => p.cuenta)).size, 40); assert.equal(new Set(P.map(([, p]) => p.autor)).size, 40);
  const usos = {}; for (const f of F) usos[f.quien] = (usos[f.quien] ?? 0) + 1;
  for (const [id, p] of P) {
    for (const k of ['autor', 'nombre', 'cuenta', 'ciudad', 'oficio', 'mania']) assert(typeof p[k] === 'string' && p[k], id + '.' + k);
    assert(p.cuenta.startsWith('@') && p.horas.length && p.avatar.especie, id); assert(usos[id] >= 8, `${id} solo tiene ${usos[id]} frases`);
    assert(!PROHIBIDO.test([p.autor, p.cuenta, p.ciudad, p.oficio, p.mania].join(' ')), id);
  }
  const x = Object.entries(usos).sort((a, b) => a[1] - b[1]); return `de ${x[0][1]} (${x[0][0]}) a ${x.at(-1)[1]} frases (${x.at(-1)[0]})`;
});
prueba('todos tienen cara', () => {
  const caras = new Set();
  for (const id in PERSONAJES) for (const epoca of ['antigua', 'nueva']) {
    const s = A.avatarSVG(A.avatarDe(id, epoca), 48); assert(!/undefined|NaN|null/.test(s), id); assert(s.startsWith('<svg') && s.endsWith('</svg>'), id);
    const abre = (s.match(/<[a-z]/g) ?? []).length, cierra = (s.match(/\/>|<\/[a-z]/g) ?? []).length; assert.equal(abre, cierra, id); caras.add(s);
  }
  assert.equal(caras.size, 41, 'una por personaje y dos para la compañía'); assert.equal(A.avatarSVG(null), '');
});

console.log('gentilicios');
prueba('están todas las capitales y al menos 150 localidades más', () => {
  const capitales = ['Vitoria-Gasteiz', 'Albacete', 'Alacant/Alicante', 'Almería', 'Ávila', 'Badajoz', 'Palma', 'Barcelona', 'Burgos', 'Cáceres', 'Cádiz', 'Castelló de la Plana', 'Ciudad Real', 'Córdoba', 'A Coruña', 'Cuenca', 'Girona', 'Granada', 'Guadalajara',
    'Donostia/San Sebastián', 'Huelva', 'Huesca', 'Jaén', 'León', 'Lleida', 'Logroño', 'Lugo', 'Madrid', 'Málaga', 'Murcia', 'Pamplona/Iruña', 'Ourense', 'Oviedo', 'Palencia', 'Las Palmas de Gran Canaria', 'Pontevedra', 'Salamanca', 'Santa Cruz de Tenerife', 'Santander', 'Segovia',
    'Sevilla', 'Soria', 'Tarragona', 'Teruel', 'Toledo', 'València', 'Valladolid', 'Bilbao', 'Zamora', 'Zaragoza', 'Ceuta', 'Melilla'];
  assert.equal(capitales.length, 52);
  for (const c of capitales) assert(A.gentilicio(c) ?? A.gentilicio(A.dicho(c)), 'sin gentilicio: ' + c);
  const nombres = new Set([...GENTILICIOS.keys()]); for (const c of capitales) { nombres.delete(plano(c)); nombres.delete(plano(A.dicho(c))); }
  assert(nombres.size >= 150, 'solo ' + nombres.size); return `52 capitales y ${nombres.size} nombres más`;
});
prueba('las cuatro formas concuerdan', () => {
  const v = { madrileño: 'madrileña madrileños madrileñas', leonés: 'leonesa leoneses leonesas', donostiarra: 'donostiarra donostiarras donostiarras', abulense: 'abulense abulenses abulenses', ceutí: 'ceutí ceutíes ceutíes', alcalaíno: 'alcalaína alcalaínos alcalaínas', marbellí: 'marbellí marbellíes marbellíes' };
  for (const [g, r] of Object.entries(v)) { const f = formas(g); assert.equal([f.fs, f.mp, f.fp].join(' '), r); }
  for (const f of GENTILICIOS.values()) { assert(/s$/.test(f.mp) && /s$/.test(f.fp), f.ms); assert.equal((f.mp.match(/[áéíóú]/g) ?? []).length <= 1, true); }
});

console.log('frases');
const POLIS = POLITICAS.map(p => p.id), HUECO = Object.fromEntries(Object.entries({
  pueblo: 'El Escorial', habitantes: '4.321', provincia: 'Teruel', origen: 'Madrid', destino: 'A Coruña', eltren: 'el Intercity a A Coruña', lalinea: 'la línea El Escorial–Madrid', horaTren: '12:46', min: 25, puntualidad: 72, resto: 28, ocup: 94,
  trenes: 'tres trenes', antes: 'dos', km: '312', duracion: 'dos horas y media', obra: 'Huesca — Canfranc, vía nueva', avance: 47, falta: 53, kmObra: 112, anyosObra: 'cuatro años y medio', finObra: 2031, proyeccion: 2044, metros: 60, traviesas: '187.000', acceso: 21, mas: 120, menos: 34,
  cercana: 'Calatayud', kmCercana: 42, producto: 'Cercanías', pct: 12, tarifa: '9,40 euros', modelo: '449', edad: 27, unidades: 57, estadoMat: 41, estacion: 'la estación de Cuenca', satis: 38, encargo: 'Que no se apague Molina', politica: 'Coche en silencio', mesRecuerdo: 'noviembre', quien: 'Remedios',
  barra: 64, peticion: 'Cáceres–Badajoz, 1 tren al día', conTren: 61, sinTrenPct: 39, salvados: 'Siete', perdidos: 'Tres', co2: '820.000 toneladas', caja: '−3,2', ingresos: 214, gastos: 201, grados: 41, taper: 'las croquetas', tema: 43, intento: 'cuatro convocatorias', reclamacion: 238, excusa: 41, excusas: 40, faltanCandela: 'nueve',
  destinoDocente: 'Calatayud', mesLejano: 'abril' }));
const conHueco = (mas = {}) => h => { const [b, f] = h.split(':'), H = { ...HUECO, ...mas }; return f ? A.gentilicio(H[b])?.[f] ?? 'turolense' + (f[1] === 'p' ? 's' : '') : H[b]; };
prueba('hay más de 420 plantillas con huecos y ninguna repetida', () => {
  const con = F.filter(f => f.huecos.length); assert(con.length >= 420, con.length);
  assert.equal(new Set(F.map(f => f.texto)).size, F.length, 'texto repetido'); assert.equal(new Set(F.map(f => f.clave)).size, F.length, 'clave repetida');
  return `${F.length} frases, ${con.length} con huecos, ${F.filter(f => f.respuesta).length} respuestas propias, ${new Set(con.flatMap(f => f.huecos)).size} huecos distintos`;
});
prueba('están todas las situaciones pedidas', () => {
  const pedidas = 'retraso puntual lleno vacio estacionNueva obraEmpieza obraEterna inauguracion primerTren crece apaga tarifaSube tarifaBaja trenNuevo trenViejo imagenNueva calor nieve navidad verano puente examenes sanfermin fallas semanasanta feria cole politica encargoBien encargoMal competencia mercancias noche nada vacia'.split(' ');
  for (const g of pedidas) assert(A.GRUPOS[g] >= 4, `${g}: ${A.GRUPOS[g]}`);
  for (const p of POLIS) assert(A.GRUPOS['pol:' + p] >= 2, 'política sin frases: ' + p);
  for (const g in A.GRUPOS) if (g.startsWith('pol:')) assert(POLIS.includes(g.slice(4)), 'política que no existe: ' + g);
  return `${Object.keys(A.GRUPOS).length} grupos`;
});
prueba('con los huecos puestos, todas se leen bien', () => {
  const tab = [{}, { pueblo: 'Teruel', destino: 'Madrid', eltren: 'el cercanías a Huelva', lalinea: 'la línea C-4', trenes: 'un tren', anyosObra: 'un año', antes: 'uno' }, { pueblo: 'La Puebla de Valverde', origen: 'Irun', destino: 'Irun', eltren: 'el AVE a Irun', taper: 'el pisto', trenes: 'dos trenes', intento: 'dos convocatorias', quien: 'don Anselmo' }];
  for (const f of F) for (const mas of tab) {
    if (mas.trenes === 'un tren' && f.si.some(([k]) => k === 'trenes')) continue;
    const t = A.rellenar(f, conHueco(mas)); assert(t, 'hueco desconocido en: ' + f.texto); revisar(t);
    if (args.includes('--todo') && mas === tab[0]) console.log(`    [${f.grupo} ${f.animo}] ${f.quien}: ${t}`);
  }
});
prueba('artículos y contracciones', () => {
  const con = (texto, h) => A.rellenar({ quien: 'reme', partes: texto.split(/\{([^}]+)\}/) }, k => h[k]);
  const v = [['Vengo de {x}.', 'El Escorial', 'Vengo de El Escorial.'], ['Voy a {x}.', 'A Coruña', 'Voy a A Coruña.'], ['Voy a {x}.', 'El Puerto', 'Voy a El Puerto.'], ['Me bajo de {x}.', 'el AVE a Madrid', 'Me bajo del AVE a Madrid.'], ['Subo a {x}.', 'el regional a La Roda', 'Subo al regional a La Roda.'],
    ['Hoy. {x} no viene.', 'el Avant a Toledo', 'Hoy. El Avant a Toledo no viene.'], ['Madrid y {x}.', 'Irun', 'Madrid e Irun.'], ['Madrid o {x}.', 'Ourense', 'Madrid u Ourense.'], ['Madrid y {x}.', 'Huesca', 'Madrid y Huesca.'], ['Sin {x}.', null, null]];
  for (const [t, x, r] of v) assert.equal(con(t, { x }), r);
  assert.equal(A.dicho('Alacant/Alicante', '03014000101'), 'Alicante'); assert.equal(A.dicho('Elorrieta/Elorrieta'), 'Elorrieta'); assert.equal(A.cifra(33000), '33.000'); assert.equal(A.cifra(4321), '4321'); assert.equal(A.cifra(-3.2, 1), '−3,2');
});
prueba('el ánimo va con la noticia', () => {
  const BUENAS = ['puntual', 'inauguracion', 'primerTren', 'renace', 'crece', 'encargoBien', 'perdon', 'tarifaBaja', 'masTrenes', 'cajaVerde', 'estacionBien'], MALAS = ['retraso', 'sinTren', 'apaga', 'pideTren', 'menosTrenes', 'encargoMal', 'sigue', 'cajaRoja', 'estacionMal', 'obraEterna', 'demanda', 'sinMercancias'];
  for (const f of F) { if (f.respuesta) continue; if (BUENAS.includes(f.grupo)) assert(f.animo >= 1, f.texto); if (MALAS.includes(f.grupo)) assert(f.animo <= 0, f.texto); }
  const media = g => { const x = F.filter(f => f.grupo === g); return x.reduce((s, f) => s + f.animo, 0) / x.length; };
  for (const g of BUENAS) assert(media(g) >= 1, g); for (const g of MALAS) assert(media(g) <= -.8, g + media(g));
});

console.log('calendario');
prueba('Pascua, festivos y días de la semana', () => {
  const M = (a, m) => a * 12 + m - 1;
  assert.equal(A.diaSemana(M(2000, 1), 1), 5); assert.equal(A.diaSemana(M(2026, 1), 1), 3); assert.equal(A.diaSemana(M(2027, 1), 1), 4); assert.equal(A.diaSemana(M(2028, 2), 29), 1);
  for (let a = 2020; a <= 2060; a++) for (let m = 1; m <= 12; m++) assert.equal(A.diaSemana(M(a, m), 15), (new Date(Date.UTC(a, m - 1, 15)).getUTCDay() + 6) % 7);
  const santa = (a, m) => A.calendario(M(a, m)).find(x => x[0] === 'semanasanta')?.[1];
  assert.deepEqual(santa(2026, 4), [1, 6]); assert.deepEqual(santa(2026, 3), [27, 31]); assert.deepEqual(santa(2027, 3), [19, 29]); assert.equal(santa(2027, 4), undefined); assert.deepEqual(santa(2024, 3), [22, 31]); assert.deepEqual(santa(2025, 4), [11, 21]);
  assert(!A.calendario(M(2026, 12)).some(x => x[0] === 'imagenNueva')); assert(A.calendario(M(2027, 1)).some(x => x[0] === 'imagenNueva'));
});

console.log('partidas');
/** Juega `meses` y comprueba lo que no puede fallar en ninguna partida. */
function partida({ meses, n = 9, foto, previa, paso }) {
  let estado = previa ?? {}, ultimo = null, tiempo = 0, peor = 0, grande = 0; const todos = [], vistas = new Map();
  for (let m = 0; m < meses; m++) {
    const f = congelar(foto(m)); paso?.(estado, m);
    const antes = JSON.stringify({ ...estado, anden: 0 }), p = pulso(estado, f), medio = JSON.stringify({ ...estado, anden: 0 });
    const copia = JSON.parse(JSON.stringify(estado)), t0 = process.cpuUsage(), ms = A.mensajes(estado, f, p, n), u = process.cpuUsage(t0), t = (u.user + u.system) / 1000; tiempo += t; peor = Math.max(peor, t);
    assert.deepEqual(A.mensajes(copia, f, p, n), ms, 'no es determinista'); assert.equal(JSON.stringify(copia.anden), JSON.stringify(estado.anden));
    assert.equal(JSON.stringify({ ...estado, anden: 0 }), medio, 'ha escrito fuera de estado.anden'); assert(antes);
    grande = Math.max(grande, JSON.stringify(estado.anden).length); estado = JSON.parse(JSON.stringify(estado));
    assert(ms.length <= n); let hora = '', hilo = '';
    for (const x of ms) {
      revisar(x.texto); assert(Number.isInteger(x.animo) && Math.abs(x.animo) <= 2); assert(/^([01]\d|2[0-3]):[0-5]\d$/.test(x.hora), x.hora); assert(x.avatar?.especie && x.autor && x.cuenta && !/[{}]/.test(x.autor + x.cuenta), x.autor);
      assert.equal(x.fecha.slice(0, 7), f.fecha.slice(0, 7)); assert(!Number.isNaN(Date.parse(x.fecha)), x.fecha); const cuando = x.fecha + x.hora, tope = x.respuestaA ? hilo : hora; assert(cuando >= tope, 'desordenado'); hilo = cuando; if (!x.respuestaA) hora = cuando;
      assert.notEqual(x.autor, ultimo, `${x.autor} habla dos veces seguidas en ${x.fecha}`); ultimo = x.autor;
      if (x.lugar) assert(x.lugar.length === 2 && x.lugar.every(Number.isFinite)); if (x.respuestaA) assert(ms.some(y => y.id === x.respuestaA));
      todos.push(x);
    }
    assert.equal(new Set(ms.map(x => x.id)).size, ms.length);
    // Las frases gastadas quedan en estado.anden.f: ninguna puede volver en 18 meses.
    const M = mesDe({ fecha: f.fecha }), g = estado.anden.f[M] ?? '';
    for (let i = 0; i < g.length; i += 4) { const k = g.slice(i, i + 4), v = vistas.get(k); assert(v === undefined || M - v >= A.MEMORIA, `frase repetida a los ${M - v} meses`); vistas.set(k, M); }
  }
  assert.equal(new Set(todos.map(x => x.id)).size, todos.length);
  return { estado, todos, tiempo: tiempo / meses, peor, grande };
}
const resumen = r => `${r.todos.length} mensajes, ${r.tiempo.toFixed(1)} ms de procesador por mes (peor ${r.peor.toFixed(0)}), guardado ${(r.grande / 1024).toFixed(1)} KB`;
for (const estrategia of ['equilibrio', 'pueblos', 'abandono']) prueba(`treinta años de «${estrategia}»`, () => {
  const r = partida({ meses: +(process.env.MESES ?? 360), foto: m => fotoEjemplo(m, { estrategia }) }); assert(r.grande < 8192, r.grande); assert(r.todos.length > (process.env.MESES ?? 360) * 8, r.todos.length); return resumen(r);
});
prueba('un día de enero de 2027 cambia la imagen', () => {
  const r = partida({ meses: 2, foto: m => fotoEjemplo(m + 11) }), dic = r.todos.filter(x => x.fecha < '2027'), ene = r.todos.filter(x => x.fecha > '2027');
  assert(ene.some(x => x.tema === 'imagenDia' && x.fecha === '2027-01-01')); assert(ene.filter(x => x.tema.startsWith('imagen')).length >= 4); assert(!dic.some(x => /morad[oa]s?\b.*(estrena|nuev)/.test(x.texto) && x.personaje === 'tenfe'));
  assert.equal(A.avatarDe('tenfe').epoca, 'antigua'); for (const x of ene) if (x.personaje === 'tenfe') assert.equal(x.avatar.epoca, 'nueva');
});

console.log('hechos');
const EST = [['a', 'Cuenca', -2.13, 40.07, '16078000101'], ['b', 'Madrid-Chamartín', -3.68, 40.47, '28079000101'], ['c', 'El Escorial', -4.13, 40.59, '28054000201'], ['d', 'A Coruña', -8.4, 43.35, '15030000101']].map(([id, nombre, lon, lat, p]) => ({ id, nombre, lon, lat, pueblo: p, nivel: 1, viajerosDia: 900, satisfaccion: 60 }));
const S = (id, a, b, mas = {}) => ({ id, nombre: a + b, producto: 'Regional', paradas: [a, b], minutos: [0, 95], trenesDia: 6, ocupacion: .6, viajerosMes: 40000, tarifa: 12, puntualidad: 88, km: 180, ...mas });
const red = (fecha, servicios, mas = {}) => ({ fecha, semilla: 3, estaciones: EST, servicios, obras: [], material: [], ingresosMes: 10, gastosMes: 10, caja: 900, ...mas });
/** Pone una situación un mes y devuelve los temas del siguiente. */
const noticia = (antes, despues, mas = {}) => { const e = { ...mas.estado }; A.mensajes(e, red('2027-05-01', ...antes), mas.p0, 8); mas.cambia?.(e); return A.mensajes(e, red('2027-06-01', ...despues), mas.p1, 8, mas.opciones); };
prueba('cada cambio de la red tiene su comentario, y con los datos de verdad', () => {
  const base = [S('1', 'a', 'b')], hay = (ms, tema, re) => { const x = ms.filter(m => m.tema === tema); assert(x.length, `sin noticia de ${tema}: ${ms.map(m => m.tema)}`); if (re) assert(x.some(m => re.test(m.texto)), `${tema}: ${x.map(m => m.texto).join(' | ')}`); return x; };
  hay(noticia([base], [[...base, S('2', 'b', 'd')]]), 'servicioNuevo'); hay(noticia([base], [[S('1', 'a', 'b', { trenesDia: 10 })]]), 'masTrenes'); hay(noticia([base], [[S('1', 'a', 'b', { trenesDia: 2 })]]), 'menosTrenes');
  hay(noticia([base], [[S('1', 'a', 'b', { tarifa: 15 })]]), 'tarifaSube'); hay(noticia([base], [[S('1', 'a', 'b', { tarifa: 9 })]]), 'tarifaBaja');
  hay(noticia([[S('1', 'a', 'b', { puntualidad: 55 })]], [[S('1', 'a', 'b', { puntualidad: 55 })]]), 'retraso'); hay(noticia([base], [[S('1', 'a', 'b', { puntualidad: 98 })]]), 'puntual'); hay(noticia([base], [[S('1', 'a', 'b', { ocupacion: .97 })]]), 'lleno'); hay(noticia([base], [[S('1', 'a', 'b', { ocupacion: .1 })]]), 'vacio');
  const obra = (estado, avance, mas) => ({ obras: [{ id: 'o', nombre: 'Variante de prueba', tipo: 'linea', estado, avance, km: 40, paradas: ['a', 'b'], fin: '2030-01', ...mas }] });
  hay(noticia([base, obra('proyecto', 0)], [base, obra('obra', .01)]), 'obraEmpieza', /Variante de prueba/); hay(noticia([base, obra('obra', .98)], [base, obra('abierta', 1)]), 'inauguracion', /Variante de prueba/);
  hay(noticia([base, { material: [{ modelo: 's449', unidades: 5, edad: 12, estado: 80 }] }], [base, { material: [{ modelo: 's449', unidades: 5, edad: 12, estado: 80 }, { modelo: 's452', unidades: 8, edad: 0, estado: 100 }] }]), 'trenNuevo');
  hay(noticia([base], [[...base, S('9', 'b', 'c')]]), 'estacionNueva', /El Escorial|escurialense/);
  hay(noticia([base], [base], { cambia: e => { e.politicas = { activas: { 'asiento-silencio': 1 } }; } }), 'pol:asiento-silencio'); hay(noticia([base], [base], { opciones: { cumplidos: [{ id: 'x', titulo: 'Que no se apague Molina' }] } }), 'encargoBien', /Molina/); hay(noticia([base], [base], { opciones: { vencidos: [{ id: 'y', titulo: 'El expreso' }] } }), 'encargoMal');
  hay(noticia([base], [base], { estado: { encargos: { hechos: [] } }, opciones: { cumplidos: [], vencidos: [{ id: 'z', titulo: 'Otro' }] } }), 'encargoMal');
  const P = (hito, tendencia, acceso, poblacion, b) => ({ pueblos: new Map([['19190000101', { nombre: 'Molina de Aragón', lon: -1.89, lat: 40.84, base: b, poblacion, acceso, tendencia, nivel: 1, ...(hito && { hito }) }]]), pais: {}, demanda: {} });
  hay(noticia([base], [base], { p1: P('primer-tren', .5, 60, 3000, 2900) }), 'primerTren', /Molina/); hay(noticia([base], [base], { p1: P('sin-tren', -.5, 9, 3000, 3100) }), 'sinTren', /Molina/); // Lo que no es noticia de portada sale a sorteo: con varias partidas tiene que salir casi siempre.
  for (const [tema, p1] of [['crece', P(null, .7, 60, 3200, 2900)], ['apaga', P(null, -.7, 9, 2700, 2900)], ['pideTren', P(null, 0, 9, 9000, 9000)]]) {
    let veces = 0; for (let semilla = 0; semilla < 40; semilla++) if (A.mensajes({}, { ...red('2027-06-01', base), semilla }, p1, 8).some(x => x.tema === tema && x.lugar)) veces++;
    assert(veces >= 25, `${tema}: ${veces} de 40`);
  }
});
prueba('nadie se inventa nada: sin motivo no hay noticia', () => {
  const base = [S('1', 'a', 'b', { puntualidad: 88 })];
  for (const x of noticia([base], [base])) assert(!/^(retraso|puntual|lleno|vacio|crece|apaga|tarifa|obra|inaug|primer|sinTren|encargo|pol|servicioNuevo|masTrenes|menosTrenes|estacion|tren)/.test(x.tema), x.tema + ': ' + x.texto);
});
prueba('quien se quejó de una línea se acuerda', () => {
  const e = {}; let dijo = false;
  for (let m = 0; m < 30; m++) { const M = 2026 * 12 + m, fecha = `${Math.floor(M / 12)}-${String(M % 12 + 1).padStart(2, '0')}-01`; if (A.mensajes(e, red(fecha, [S('1', 'a', 'b', { puntualidad: m < 10 ? 60 : 97 })]), null, 8).some(x => x.tema === 'perdon')) dijo = true; }
  assert(dijo);
});

console.log('casos límite');
prueba('sin foto, sin pulso, sin trenes o con datos rotos', () => {
  for (const f of [undefined, null, {}, { fecha: '2026-03-01' }, { fecha: 'mañana' }, { fecha: '2026-03-01', semilla: 1, estaciones: [], servicios: [], obras: [], material: [], pueblos: [] },
    { fecha: '2026-03-01', servicios: [{}, null, { id: 1 }, { id: 2, paradas: ['no'], producto: 'AVE', puntualidad: 20, ocupacion: NaN }], estaciones: [null, {}, { id: 'x' }], obras: [null, { id: 1 }, { id: 2, nombre: 'Obra «rara».', estado: 'obra' }], material: [null, {}, { modelo: 'raro' }], pueblos: [null, [], ['Uno']] }]) {
    const e = {}, ms = A.mensajes(e, f, undefined, 8); assert(Array.isArray(ms)); for (const x of ms) revisar(x.texto); JSON.stringify(e);
    for (const x of A.mensajes(e, f, { pueblos: null, pais: null }, 8)) revisar(x.texto);
  }
  assert.deepEqual(A.mensajes({}, red('2026-03-01', []), null, 0), []); assert(A.mensajes({}, {}, null, 5).every(x => x.tema === 'vacia'));
});
prueba('un guardado viejo o estropeado no rompe nada', () => {
  for (const anden of [null, 7, 'x', [], {}, { v: 0 }, { v: 1, f: 3, p: null, q: { nerea: 4, nadie: ['x', 1] }, l: [], c: 'x', s: 9, e: {}, o: 3, m: 'x', w: 8, x: {}, u: 'ayer' }, { v: 1, s: 'ab', e: 'z', f: { x: 'corto', 24312: 'abc' } }]) {
    const e = { anden }; for (let m = 1; m < 5; m++) for (const x of A.mensajes(e, red(`2026-0${m}-01`, [S('1', 'a', 'b')]), null, 6)) revisar(x.texto); assert.equal(e.anden.v, 1);
  }
});
prueba('volver atrás en el tiempo y pedir dos veces el mismo mes', () => {
  const e = {}, a = A.mensajes(e, red('2027-05-01', [S('1', 'a', 'b')]), null, 6), b = A.mensajes(e, red('2027-05-01', [S('1', 'a', 'b')]), null, 6);
  assert(a.length && b.length); assert.equal(new Set([...a, ...b].map(x => x.texto)).size, a.length + b.length); assert.equal(new Set([...a, ...b].map(x => x.id)).size, a.length + b.length); assert.notEqual(a.at(-1).autor, b[0].autor);
  assert(A.mensajes(e, red('2026-02-01', [S('1', 'a', 'b')]), null, 6).length);
});
prueba('un solo servicio durante cinco años', () => { const r = partida({ meses: 60, n: 6, foto: m => red(`${2026 + Math.floor(m / 12)}-${String(m % 12 + 1).padStart(2, '0')}-01`, [S('1', 'a', 'b', { puntualidad: 60 + m % 40 })]) }); assert(r.todos.length > 120, r.todos.length); return resumen(r); });
const todos = nomenclator(), real = fotoReal({ minimo: 1 });
const grande = (k, filas) => m => ({ ...real, fecha: `${2026 + Math.floor(m / 12)}-${String(m % 12 + 1).padStart(2, '0')}-01`, pueblos: filas, servicios: real.servicios.slice(0, k).map((s, i) => ({ ...s, trenesDia: Math.max(1, Math.round(s.trenesDia)), puntualidad: 55 + (i * 37 + m * 11) % 45, ocupacion: (i * 13 + m * 7) % 100 / 100, tarifa: 5 + i % 40, viajerosMes: 1000 + i * 90 })) });
const filas9 = todos.slice(0, 9000), filasT = todos;
prueba('400 servicios y 9.000 núcleos', () => { const r = partida({ meses: 24, n: 12, foto: grande(400, filas9) }); assert(r.grande < 8192, r.grande); assert(r.tiempo < 60, r.tiempo); return resumen(r); });
prueba(`el nomenclátor entero (${filasT.length} núcleos)`, () => { const r = partida({ meses: 6, n: 12, foto: grande(400, filasT) }); assert(r.tiempo < 60, r.tiempo); return resumen(r); });
prueba('listas largas: 60 mensajes de un tirón', () => { const r = partida({ meses: 3, n: 60, foto: m => fotoEjemplo(m) }); assert(r.todos.length >= 100, r.todos.length); return resumen(r); });

console.log(`\n${hechas} pruebas superadas.`);
const i = args.indexOf('--ver');
if (i >= 0) {
  const quiero = +args[i + 1] || 80, e = { politicas: { activas: {} } }; let k = 0;
  for (let m = 10; k < quiero; m++) {
    if (m === 12) e.politicas.activas.cabras = 1; if (m === 14) e.politicas.activas['asiento-silencio'] = 1;
    const f = fotoEjemplo(m, { estrategia: 'equilibrio' });
    for (const x of A.mensajes(e, f, pulso(e, f), 9, m === 13 ? { cumplidos: [{ id: 'q', titulo: 'Que no se apague Molina' }] } : {})) if (k++ < quiero) console.log(`${x.fecha} ${x.hora}${x.respuestaA ? '   ↳' : ''} ${x.autor}: ${x.texto}`);
  }
}
