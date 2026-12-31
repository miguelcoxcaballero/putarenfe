// carrera-test.mjs — Prueba de carrera.js y legado.js.
//   node tools/proposito/carrera-test.mjs            todo (un par de minutos)
//   node tools/proposito/carrera-test.mjs rapido     sin las partidas largas
//   node tools/proposito/carrera-test.mjs ritmo      además, tabla de cuándo cae cada nivel en cada partida
// Juega partidas enteras sobre la red de verdad (el horario oficial que trae el juego) y el nomenclátor del IGN, con un
// jugador simulado que abre líneas, refuerza trenes, amplía estaciones y termina obras.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { performance } from 'node:perf_hooks';

const DIST = new URL('../../dist/', import.meta.url), P = new URL('complementos/proposito/', DIST);
const C = await import(new URL('carrera.js', P)), L = await import(new URL('legado.js', P));
const { pulso } = await import(new URL('pulso.js', P)), { azar } = await import(new URL('azar.js', P));
const rapido = process.argv.includes('rapido'), conTabla = process.argv.includes('ritmo');

let bien = 0; const mal = [];
const ok = (c, que, extra = '') => { if (c) bien++; else { mal.push(que); console.log('  FALLA', que, extra); } };
const parte = t => console.log(`\n${t}`);
const clon = x => JSON.parse(JSON.stringify(x));

/* ───── la red de partida ───── */

const NUCLEOS = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('red/atlas/nucleos.bin', DIST))));
const HORARIO = JSON.parse(fs.readFileSync(new URL('assets/renfe.json', DIST)));
const km2 = (a, b) => Math.hypot((a.lon - b.lon) * 85, (a.lat - b.lat) * 111);
const PLAZAS = { AVE: 260, AVLO: 300, Avant: 150, Intercity: 180, Cercanías: 330, Regional: 70 };
const producto = l => /^AVE/.test(l) ? 'AVE' : /^AVLO/.test(l) ? 'AVLO' : /^AVANT/i.test(l) ? 'Avant' : /^(C|R)\d/.test(l) ? 'Cercanías' : /^(Intercity|Alvia|Euromed|Talgo)/i.test(l) ? 'Intercity' : 'Regional';
function redReal() {
  const grupos = new Map();
  for (const [linea, , , t] of HORARIO.journeys[0]) {
    let q = []; for (let i = 0; i < t.length; i += 4) q.push([t[i], t[i + 1], t[i + 2]]);
    if (q.length < 2) continue;
    const a = q[0][0], b = q.at(-1)[0];
    if (a > b) { const fin = q.at(-1)[1]; q = q.reverse().map(e => [e[0], fin - e[2], fin - e[1]]); }
    const k = [linea, Math.min(a, b), Math.max(a, b)].join('|'), g = grupos.get(k) ?? { linea, n: 0, q };
    g.n++; if (q.length > g.q.length) g.q = q; grupos.set(k, g);
  }
  const est = HORARIO.stations.map(s => ({ id: 'st' + s[0], nombre: s[1], lon: s[2], lat: s[3], nivel: 1, viajerosDia: 0, satisfaccion: 66 }));
  const ser = [...grupos.values()].map((g, i) => {
    const t0 = g.q[0][2], p = producto(g.linea), t = Math.max(1, Math.round(g.n / 2));
    let km = 0; for (let k = 1; k < g.q.length; k++) km += km2(est[g.q[k - 1][0]], est[g.q[k][0]]) * 1.1;
    return { id: 's' + i, nombre: `${g.linea} ${est[g.q[0][0]].nombre} — ${est[g.q.at(-1)[0]].nombre}`, producto: p, paradas: g.q.map(x => est[x[0]].id), minutos: g.q.map((x, k) => k ? Math.max(1, x[1] - t0) : 0),
      trenesDia: t, ocupacion: .35 + (i * 7 % 50) / 100, puntualidad: 84 + (i * 5 % 13), tarifa: 20, km: Math.round(km), viajerosMes: t * 60 * PLAZAS[p], resultadoMes: ((i * 13 % 17) - 8) / 10 };
  });
  return { est, ser };
}

/* ───── el jugador simulado ───── */

const ACTIVA = { refuerza: .75, abre: .3, mercancias: .09, obra: .12, amplia: .4, puntual: .035, joven: .02, contento: .05, margen: 8, cierra: 0, radial: false, dura: 1 };
const ESTILOS_DE_JUEGO = {
  activa: {}, tranquila: { refuerza: .28, abre: .1, mercancias: .03, obra: .05, amplia: .14, puntual: .015, joven: .008, contento: .02 },
  frenetica: { refuerza: 1, abre: .7, mercancias: .2, obra: .28, amplia: .9, puntual: .08, joven: .05, contento: .1 },
  constructora: { refuerza: .1, abre: .04, mercancias: 0, obra: .7, amplia: .3, puntual: 0, contento: .02, margen: 1, dura: .6 },
  contable: { refuerza: .06, abre: .02, mercancias: 0, obra: .03, amplia: .3, puntual: 0, joven: 0, margen: 22 },
  manirrota: { refuerza: .2, abre: .1, mercancias: 0, obra: .1, amplia: .2, puntual: -.02, joven: 0, contento: 0, margen: -45 },
  tijera: { refuerza: 0, abre: 0, mercancias: 0, obra: 0, amplia: 0, puntual: -.02, joven: -.05, contento: -.05, margen: 3, cierra: .8 },
  vitrina: { refuerza: 0, abre: 0, mercancias: 0, obra: 0, amplia: 0, puntual: 0, joven: 0, contento: 0, margen: 3 },
  relojera: { refuerza: .15, abre: .04, mercancias: 0, obra: .03, amplia: .3, puntual: .16, joven: .01, margen: 2 },
  radial: { refuerza: .1, abre: .4, mercancias: 0, obra: .03, amplia: .1, puntual: 0, joven: 0, margen: -2, radial: true }
};
function partida({ estilo = 'activa', semilla = 1, meses = 348, inicio = 2022, pueblos = NUCLEOS, cada, estado = { semilla }, sinPulso = false, corte } = {}) {
  const j = { ...ACTIVA, ...ESTILOS_DE_JUEGO[estilo] }, { est, ser } = redReal(), A = (...k) => azar(semilla, 'jugador', ...k), obras = [];
  let id = 0, puntualidad = 86, caja = 1240, edad = 17, contento = 66; const total = est.length, madrid = est.findIndex(e => /Atocha/.test(e.nombre));
  est.push({ id: 'lisboa', nombre: 'Lisboa Oriente', lon: -9.099, lat: 38.768, nivel: 2, viajerosDia: 20000, satisfaccion: 70 });
  const alta = (a, b, p, t) => {
    const X = est[a], Y = est[b], d = km2(X, Y), medio = est.slice(0, total).filter((e, i) => i !== a && i !== b && km2(e, X) + km2(e, Y) < d * 1.04).sort((x, y) => km2(x, X) - km2(y, X)).slice(0, 14), par = [X, ...medio, Y];
    let m = 0; const minutos = par.map((e, i) => i ? Math.round(m += km2(e, par[i - 1]) * 1.2 / (p === 'AVE' ? 3.5 : 1.6) + 1) : 0);
    ser.push({ id: 'n' + id++, nombre: `${p} ${X.nombre} — ${Y.nombre}`, producto: p, paradas: par.map(e => e.id), minutos, trenesDia: t, ocupacion: .5, puntualidad: 92, km: Math.round(d * 1.2), viajerosMes: p === 'Mercancías' ? 0 : t * 60 * (p === 'AVE' ? 230 : 90), resultadoMes: -.2 });
  };
  for (let i = 0; i < meses; i++) {
    const fecha = `${inicio + Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}-01`;
    if (i) {
      for (let k = 0; k < 2; k++) if (A(i, 'r', k) < j.refuerza) {
        const c = ser.filter(s => s.producto !== 'Mercancías' && s.trenesDia < (s.producto === 'Regional' ? 14 : 60)), s = c[Math.floor(A(i, 'r2', k) * c.length)], v = s.viajerosMes / s.trenesDia;
        s.trenesDia += 1 + Math.floor(A(i, 'r3', k) * 3); s.viajerosMes = Math.round(v * .92 * s.trenesDia);
      }
      if (A(i, 'l') < j.abre) {
        const a = j.radial ? madrid : Math.floor(A(i, 'a') * total);
        for (let t = 0; t < 200; t++) { const b = Math.floor(A(i, 'b', t) * total), d = km2(est[a], est[b]); if (d > 40 && d < 260 && est[b].lat > 35.5 && est[a].lon > -10) { alta(a, b, A(i, 'p') < .15 ? 'AVE' : 'Regional', 4 + Math.floor(A(i, 't') * 7)); break; } }
      }
      if (i > 8 && A(i, 'm') < j.mercancias) alta(Math.floor(A(i, 'c') * total), Math.floor(A(i, 'd') * total), 'Mercancías', 1 + Math.floor(A(i, 'e') * 3));
      if (i === 150 && j.abre >= .3) alta(est.findIndex(e => /Badajoz/.test(e.nombre)), total, 'Intercity', 3);
      if (A(i, 'o') < j.obra) { const x = A(i, 'q'), tipo = x < .3 ? 'estacion' : x < .6 ? 'mejora' : x < .85 ? 'electrificacion' : 'nueva'; obras.push({ id: 'o' + i, nombre: { estacion: 'Estación de Zuera', mejora: 'Vía doble de Ariza', electrificacion: 'Catenaria de Monforte', nueva: 'Variante de Lubián' }[tipo], tipo, estado: 'obra', avance: 0, km: tipo === 'estacion' ? 0 : Math.round(20 + A(i, 's') * 70), ini: i, dura: Math.round({ estacion: 7, mejora: 14, electrificacion: 20, nueva: 44 }[tipo] * j.dura) }); }
      if (A(i, 'u') < j.amplia) { const e = est[Math.floor(A(i, 'v') ** 3 * total)]; if (e.nivel < 3) e.nivel++; }
      if (A(i, 'z') < j.cierra) { const r = ser.map((s, k) => [s, k]).filter(([s]) => s.producto === 'Regional' || s.producto === 'Intercity'); if (r.length > 12) for (let k = 0; k < 2; k++) ser.splice(ser.indexOf(r[Math.floor(A(i, 'y', k) * r.length)][0]), 1); }
      puntualidad = Math.max(60, Math.min(96, puntualidad + j.puntual)); edad -= j.joven; contento = Math.max(30, Math.min(90, contento + j.contento));
    }
    for (const o of obras) if (o.estado === 'obra') { o.avance = Math.min(1, (i - o.ini) / o.dura); if (o.avance >= 1) o.estado = 'abierta'; }
    const viajerosMes = Math.round(ser.reduce((s, x) => s + x.viajerosMes, 0) * (1 + Math.sin(i * Math.PI / 6) * .05) * (1 + i * .0006)), r = j.margen + Math.sin(i) * 14 + (A(i, 'n') - .5) * 10; caja += r - 3;
    for (const e of est) e.satisfaccion = contento;
    const foto = { fecha, semilla, caja, ingresosMes: 300 + r, gastosMes: 300, inversionMes: 40, viajerosMes, puntualidad: Math.max(40, Math.min(99, puntualidad + (A(i, 'w') - .5) * 5)), estaciones: est, servicios: ser, obras, material: [{ modelo: 's592', unidades: 300, edad, estado: 80 }], pueblos };
    const p = sinPulso ? null : pulso(estado, foto), t1 = performance.now(); if (!i) C.iniciar(estado, foto, p);
    const c = C.progreso(estado, foto, p), t2 = performance.now(), l = L.cerrarMes(estado, foto, p), t3 = performance.now();
    cada?.({ i, foto, p, c, l, estado, carrera: t2 - t1, legado: t3 - t2 });
    if (corte === i) estado = clon(estado);
  }
  return estado;
}

/* ───── vigilancia de textos ───── */

const textos = new Set(), RAROS = /undefined|NaN|Infinity|\[object|\{\w+\}|null|[Rr]enfe|RENFE|\s{2,}|\s[.,;:](?!\d)|(?<!\.)\.\.(?!\.)|¿[^?]*$|\+ ?\+|[\u{1F000}-\u{1FFFF}\u2600-\u27BF]/u;
const recoge = x => { if (typeof x === 'string') { if (/\s/.test(x)) textos.add(x); } else if (x && typeof x === 'object') for (const v of Array.isArray(x) ? x : Object.values(x)) recoge(v); };

/* ═════ 1. Estructura ═════ */
parte('1. Estructura');
ok(C.NIVELES.length === 14, 'son 14 niveles');
ok(C.NIVELES.every((n, i) => n.n === i + 1 && n.nombre && n.lema && n.titulo && n.texto.length > 120 && n.cita.length === 2 && n.placa), 'cada nivel trae nombre, lema, ceremonia, cita y placa');
ok(C.NIVELES.every(n => n.desbloqueos.length >= 1 && n.premio > 0), 'cada nivel premia y abre algo');
ok(C.NIVELES.every(n => n.pide.length > n.basta && new Set(n.pide.map(q => q.tipo)).size >= 3), 'requisitos variados y con margen para elegir');
ok(new Set(C.NIVELES.map(n => n.nombre)).size === 14 && new Set(C.NIVELES.map(n => n.id)).size === 14, 'nombres de nivel sin repetir');
ok(new Set(C.DESBLOQUEOS.map(d => d.id)).size === C.DESBLOQUEOS.length, 'desbloqueos sin repetir');
ok(C.DESBLOQUEOS.every(d => d.nombre && d.permite && d.mientras && C.CATEGORIAS[d.categoria] && C.NIVELES[d.nivel - 1].desbloqueos.includes(d.id)), 'cada desbloqueo dice qué permite, qué hay mientras tanto y su categoría');
for (const id of ['tunel-largo', 'av2030', 'viaducto-singular', 'tren-nocturno', 'concurso-mercancias', 'apertura-internacional', 'estacion-de-autor']) ok(C.DESBLOQUEOS.some(d => d.id === id), `existe el desbloqueo ${id}`);
ok(L.LOGROS.length === 40, 'son 40 logros');
ok(L.LOGROS.filter(l => l.secreto).length >= 5, 'hay logros secretos');
ok(L.LOGROS.every(l => l.nombre && l.pista && l.texto && l.dato.length > 40 && (l.prueba || l.cuenta)), 'cada logro tiene nombre, pista, condición y dato');
ok(new Set(L.LOGROS.map(l => l.id)).size === 40 && new Set(L.LOGROS.map(l => l.nombre)).size === 40, 'logros sin repetir');
recoge(C.NIVELES.map(n => ({ ...n, texto: C.rellena(n.texto, new Proxy({}, { get: () => 'X' })), cita: n.cita.map(t => C.rellena(t, new Proxy({}, { get: () => 'X' }))) }))); recoge(C.DESBLOQUEOS); recoge(L.LOGROS.map(({ nombre, pista, texto, dato }) => [nombre, pista, texto, dato]));

/* ═════ 2. Casos límite ═════ */
parte('2. Casos límite');
const red = redReal(), casos = {
  'sin foto': null, 'foto vacía': {}, 'solo fecha': { fecha: '2026-01-01' }, 'fecha imposible': { fecha: 'ayer' }, 'solo fecha y semilla': { fecha: '2026-12-01', semilla: 3 },
  'listas vacías': { fecha: '2026-12-01', semilla: 3, servicios: [], estaciones: [], obras: [], material: [], pueblos: [] },
  'un servicio': { fecha: '2026-12-01', semilla: 3, caja: 5, ingresosMes: 1, gastosMes: 1, viajerosMes: 900, puntualidad: 90, estaciones: red.est.slice(0, 40), servicios: red.ser.slice(0, 1), pueblos: NUCLEOS.slice(0, 200) },
  'servicio pelado': { fecha: '2026-12-01', servicios: [{ id: 1 }, {}, null, { paradas: [] }] }, 'huecos dentro': { fecha: '2026-12-01', servicios: [null], estaciones: [null, {}], obras: [null, {}], material: [null, {}], puntualidad: null, caja: 'x' },
  '400 servicios': { fecha: '2026-12-01', semilla: 3, caja: 500, ingresosMes: 300, gastosMes: 290, viajerosMes: 4e7, puntualidad: 88, estaciones: red.est, servicios: red.ser.slice(0, 400), pueblos: NUCLEOS.slice(0, 9000) }
};
for (const [nombre, foto] of Object.entries(casos)) {
  try {
    const e = { semilla: 3 }, p = foto?.fecha && /^\d{4}/.test(foto.fecha) ? (() => { try { return pulso(e, foto); } catch { return null; } })() : null;
    const c = C.progreso(e, foto, p), l = L.cerrarMes(e, foto, p), v = C.verCarrera(e, foto, p), g = L.legado(e, foto, p), o = L.verLogros(e, foto, p);
    recoge([c, l, v, g, o]);
    ok(Array.isArray(c.avisos) && Array.isArray(l.avisos) && v.nivel === 0 && g.puntuacion.total >= 0 && g.puntuacion.total <= 1000 && o.length === 40, `aguanta: ${nombre}`);
    ok(JSON.stringify(clon(e)) === JSON.stringify(e), `se guarda bien: ${nombre}`);
  } catch (err) { ok(false, `aguanta: ${nombre}`, err.stack.split('\n').slice(0, 3).join(' ')); }
}
for (const e of [undefined, null, {}, { carrera: null, legado: null }]) try { recoge([C.verCarrera(e), L.legado(e), L.verLogros(e), L.verAnios(e)]); ok(true, 'vista sin estado'); } catch (err) { ok(false, 'vista sin estado', err.message); }
{ // Sin pulso y sin obras se puede seguir subiendo: lo que no se puede medir no se pide.
  let n = 0; partida({ sinPulso: true, meses: 60, cada: ({ estado }) => { n = estado.carrera.nivel; } }); ok(n >= 4, `sin pulso también se progresa (nivel ${n} en cinco años)`);
}

/* ═════ 3. Determinismo, pureza y repetición ═════ */
parte('3. Determinismo, pureza y repetición');
const POCOS = NUCLEOS.filter((_, i) => i % 4 === 0);
{
  const a = partida({ meses: 40, pueblos: POCOS }), b = partida({ meses: 40, pueblos: POCOS }), c = partida({ meses: 40, pueblos: POCOS, corte: 17 });
  ok(JSON.stringify(a) === JSON.stringify(b), 'misma partida, mismo estado');
  ok(JSON.stringify(a.carrera) === JSON.stringify(c.carrera) && JSON.stringify(a.legado) === JSON.stringify(c.legado), 'guardar y cargar a mitad no cambia nada');
  let limpio = true, repetido = true, vistas = true, foto1 = true;
  partida({ meses: 26, pueblos: POCOS, cada: ({ i, foto, p, estado }) => {
    if (i % 6 !== 1 && foto.fecha.slice(5, 7) !== '12') return;
    const antes = JSON.stringify(estado), f = JSON.stringify({ ...foto, pueblos: 0 });
    const c = C.progreso(estado, foto, p), l = L.cerrarMes(estado, foto, p), inf = L.informeAnual(estado, foto, p);
    if (JSON.stringify(estado) !== antes || c.avisos.length || c.efectos.ingresoUnico || l.avisos.length || l.informeAnual || inf) repetido = false;
    C.verCarrera(estado, foto, p); L.legado(estado, foto, p); L.verLogros(estado, foto, p); L.verAnios(estado); if (JSON.stringify(estado) !== antes) vistas = false;
    if (JSON.stringify({ ...foto, pueblos: 0 }) !== f) foto1 = false;
    const otro = clon(estado), sinMias = e => JSON.stringify({ ...e, carrera: 0, legado: 0 }), s = sinMias(otro), sig = { ...foto, fecha: '2090-12-01' };
    C.progreso(otro, sig, p); L.cerrarMes(otro, sig, p); if (sinMias(otro) !== s) limpio = false;
  } });
  ok(repetido, 'repetir un mes no suma nada'); ok(vistas, 'las vistas no escriben'); ok(foto1, 'la foto no se toca'); ok(limpio, 'solo se escribe en las ramas propias');
}

/* ═════ 4. Ritmo ═════ */
const tabla = [], informes = {}, finales = {};
function mide(estilo, opciones = {}) {
  const cuando = [], infs = [], t = [], logros = [];
  const e = partida({ estilo, ...opciones, cada: ({ i, c, l, p, foto, estado, carrera, legado }) => {
    if (c.subida) { cuando.push(i); recoge(c.subida); } recoge([c.avisos, c.vista, l.avisos]); if (l.informeAnual) { infs.push(l.informeAnual); recoge(l.informeAnual); }
    logros.push(...l.logros); if (i > 2) t.push(carrera + legado); if (i % 60 === 59) recoge([L.legado(estado, foto, p), L.verLogros(estado, foto, p)]);
  } });
  tabla.push({ partida: `${estilo} ${opciones.semilla ?? 1} (${opciones.inicio ?? 2022})`, niveles: cuando }); informes[estilo] = infs; finales[estilo] = L.legado(e); recoge(finales[estilo]);
  t.sort((a, b) => a - b);
  return { cuando, infs, logros, estado: e, mediana: t[t.length >> 1], p95: t[Math.floor(t.length * .95)] };
}
if (!rapido) {
  parte('4. Ritmo: partidas largas sobre la red de verdad');
  for (const [semilla, inicio] of [[1, 2022], [2, 2022], [7, 2026], [11, 2026]]) {
    const { cuando, logros, estado, mediana, p95 } = mide('activa', { semilla, inicio, meses: 348 }), q = `activa ${semilla}/${inicio}`;
    ok(cuando[0] <= 6, `${q}: el primer nivel cae en los seis primeros meses`, cuando[0]);
    ok(cuando[4] <= 36, `${q}: los cinco primeros, en los tres primeros años`, cuando[4]);
    ok(cuando.length >= 12 && !(cuando[13] < 180), `${q}: el último tarda décadas`, cuando.join(' '));
    ok(cuando.every((x, i) => !i || x - cuando[i - 1] >= C.reposo(i + 1)), `${q}: las ceremonias no se amontonan`);
    ok(logros.length >= 12 && logros.length <= 36, `${q}: logros repartidos (${logros.length})`);
    const n = [estado.carrera, estado.legado].map(x => JSON.stringify(x).length);
    ok(n[0] + n[1] < 24000, `${q}: estado compacto (${n.join(' + ')} bytes tras 29 años)`);
    console.log(`  ${q}: mediana ${mediana.toFixed(1)} ms, p95 ${p95.toFixed(1)} ms por mes (carrera + legado)`);
  }
  const t = mide('tranquila', { semilla: 3, meses: 240 }).cuando, f = mide('frenetica', { semilla: 4, meses: 240 }).cuando;
  ok(t[0] <= 14 && t.length >= 4 && t.length < 14, 'jugar sin prisa también da niveles, pero no todos', t.join(' '));
  ok(f.length >= 11 && !(f[13] < 120), 'jugar a toda máquina no se come la partida en dos ratos', f.join(' '));
}

/* ═════ 5. Estilos e informes ═════ */
parte('5. Estilos de gestión e informes');
const espera = { constructora: ['constructor'], contable: ['contable'], manirrota: ['manirroto'], tijera: ['liquidador'], vitrina: ['conservador'], relojera: ['relojero'], radial: ['kilometro-cero'] };
for (const [estilo, vale] of Object.entries(espera)) {
  mide(estilo, { semilla: 5, meses: rapido ? 60 : 120, pueblos: POCOS });
  const f = finales[estilo]; ok(vale.includes(f.estilo.id), `quien juega de «${estilo}» acaba de «${f.estilo.nombre}» (${f.puntuacion.total} puntos)`, f.estilos.slice(0, 4).map(x => `${x.id} ${x.afinidad}`).join(', '));
}
for (const [k, f] of Object.entries(finales)) {
  ok(f.puntuacion.partes.reduce((s, p) => s + p.maximo, 0) === 1000 && f.puntuacion.partes.reduce((s, p) => s + p.puntos, 0) === f.puntuacion.total && f.puntuacion.partes.every(p => p.puntos >= 0 && p.puntos <= p.maximo && p.formula), `${k}: la puntuación suma lo que dice`);
}
const nota = k => informes[k].at(-1).valoracion.nota;
ok(nota('vitrina') < 6.5 && nota('tijera') < nota('vitrina') && nota('manirrota') < nota('contable'), 'la nota distingue una buena gestión de una mala', ['vitrina', 'tijera', 'manirrota', 'contable'].map(k => `${k} ${nota(k)}`).join(', '));
for (const [k, l] of Object.entries(informes)) {
  ok(l.length >= 5 && l.every(i => i.titulares.length && i.cifras.length > 5 && i.linea && i.patinazo.titulo && i.valoracion.texto.length >= 3 && i.efemeride), `${k}: informes completos`);
  let iguales = 0, copia = 0; for (let i = 1; i < l.length; i++) { if (l[i].titular === l[i - 1].titular) iguales++; if (l[i].valoracion.texto[0] === l[i - 1].valoracion.texto[0] || l[i].patinazo.titulo === l[i - 1].patinazo.titulo) copia++; }
  ok(iguales <= 1 && copia === 0, `${k}: un año no copia al anterior`, `${iguales} portadas, ${copia} textos`);
}
{ // El mismo diciembre con un desastre dentro cuenta otra cosa.
  const base = partida({ meses: 23, semilla: 9, pueblos: POCOS }), cierra = cambia => { const e = clon(base); let r; partida({ meses: 24, semilla: 9, pueblos: POCOS, cada: ({ i, foto }) => { if (i === 23) { const f = { ...foto, ...cambia(foto) }, p = pulso(e, f); C.progreso(e, f, p); r = L.cerrarMes(e, f, p).informeAnual; } } }); return r; };
  const normal = cierra(() => ({})), ruina = cierra(() => ({ caja: -300, ingresosMes: 100, gastosMes: 700 })), lleno = cierra(f => ({ servicios: f.servicios.map((s, i) => i === 40 ? { ...s, ocupacion: 1.4 } : s) }));
  ok(ruina.patinazo.tipo === 'sin-caja' && ruina.valoracion.nota < normal.valoracion.nota && ruina.titular !== normal.titular, 'una ruina en diciembre cambia nota, portada y patinazo', `${normal.valoracion.nota} → ${ruina.valoracion.nota}`);
  ok(lleno.patinazo.tipo === 'lleno', 'un tren abarrotado sale en el patinazo', lleno.patinazo.tipo); recoge([normal, ruina, lleno]);
}

/* ═════ 6. Tiempo ═════ */
parte('6. Tiempo: diciembre con 37.497 núcleos y toda la red');
{
  let e, f, p; const t = [], base = partida({ meses: 11, semilla: 4 }); partida({ meses: 12, semilla: 4, cada: x => { if (x.i === 11) { f = x.foto; } } }); e = clon(base); p = pulso(e, f);
  for (let i = 0; i < 60; i++) { const x = clon(e), a = performance.now(); C.progreso(x, f, p); L.cerrarMes(x, f, p); t.push(performance.now() - a); }
  t.sort((a, b) => a - b); ok(t[30] < 20, `mediana ${t[30].toFixed(1)} ms`); console.log(`  ${f.servicios.length} servicios, ${f.estaciones.length} estaciones, ${p.pueblos.size} pueblos seguidos: mediana ${t[30].toFixed(1)} ms, máximo ${t[59].toFixed(1)} ms`);
}

/* ═════ 7. Textos ═════ */
parte(`7. Textos (${textos.size} distintos)`);
const raros = [...textos].filter(t => RAROS.test(t)); ok(!raros.length, 'sin huecos, emojis, dobles espacios ni nombres prohibidos', '\n   ' + raros.slice(0, 12).join('\n   '));

if (conTabla) { parte('Mes en que cae cada nivel'); for (const f of tabla) console.log(' ', f.partida.padEnd(22), f.niveles.map(x => String(x).padStart(4)).join('')); for (const [k, f] of Object.entries(finales)) console.log(' ', k.padEnd(14), String(f.puntuacion.total).padStart(4), f.puntuacion.rango, '·', f.estilo.nombre, f.segundo ? `y ${f.segundo.nombre}` : ''); }
console.log(`\n${bien} comprobaciones bien, ${mal.length} mal.`);
process.exit(mal.length ? 1 : 0);
