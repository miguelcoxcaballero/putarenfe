// pulso-test.mjs — Prueba de azar.js y pulso.js.   node tools/proposito/pulso-test.mjs [--ver]
// Usa la red de viajeros y los núcleos de verdad que ya trae el juego (véase red-real.mjs). No necesita internet.
import assert from 'node:assert/strict';
import * as azar from '../../dist/complementos/proposito/azar.js';
import * as P from '../../dist/complementos/proposito/pulso.js';
import { fotoReal, nomenclator } from './red-real.mjs';

const VER = process.argv.includes('--ver');
let hechas = 0;
const prueba = (nombre, f) => { const t = performance.now(), r = f(); hechas++; console.log('  ✓', nombre, `(${Math.round(performance.now() - t)} ms)`, r ? '— ' + r : ''); };
const fecha = m => { const k = 2026 * 12 + 2 + m; return Math.floor(k / 12) + '-' + String(k % 12 + 1).padStart(2, '0') + '-01'; };
const BARRAS = ['Cercanías', 'Regional', 'Larga distancia', 'Mercancías'];
const pueblo = (p, n) => [...p.pueblos.values()].find(v => v.nombre === n);
const media = (l, f = x => x) => l.reduce((s, x) => s + f(x), 0) / l.length;
const real = fotoReal(), todos = real.pueblos, est = n => { const e = real.estaciones.find(e => e.nombre.startsWith(n)); assert(e, n); return e; };
const plano = p => JSON.stringify([...p.pueblos.values()]) + JSON.stringify([p.pais, p.demanda, p.peticiones, p.hitos]);
const congelar = x => { if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); for (const v of Object.values(x)) congelar(v); } return x; };
function sana(p) {
  for (const v of p.pueblos.values()) {
    assert(v.acceso >= 0 && v.acceso <= 100 && Number.isInteger(v.acceso), v.nombre + ' acceso ' + v.acceso);
    assert(v.nivel >= 0 && v.nivel <= 6 && Number.isInteger(v.nivel)); assert(v.tendencia >= -1 && v.tendencia <= 1); assert(v.poblacion >= 1 && Number.isInteger(v.poblacion));
  }
  assert(p.pais.conTren >= 0 && p.pais.conTren <= 1); assert(Number.isFinite(p.pais.tiempoMedio) && Number.isFinite(p.pais.co2Evitado));
  assert.deepEqual(Object.keys(p.demanda), BARRAS); assert.deepEqual(Object.keys(p.peticiones), BARRAS);
  for (const b of BARRAS) {
    assert(p.demanda[b] >= 0 && p.demanda[b] <= 1, b); assert(p.peticiones[b].length <= 3);
    for (const x of p.peticiones[b]) {
      assert(x.texto && x.accion && !/undefined|null|NaN|renfe/i.test(x.texto + x.accion), x.texto + ' / ' + x.accion); assert.match(x.texto, /^\p{Lu}/u);
      for (const [lon, lat] of [x.lugar, x.hasta ?? x.lugar]) assert(lon > -19 && lon < 5 && lat > 27 && lat < 44.2, x.texto);
      assert(x.peso > 0 && x.peso <= 1);
    }
  }
}

console.log('azar.js');
prueba('reparte por igual y no depende del orden', () => {
  const n = 40000, c = new Array(10).fill(0); for (let i = 0; i < n; i++) c[Math.floor(azar.azar(48213, 'x', i) * 10)]++;
  for (const k of c) assert(Math.abs(k - n / 10) < 260, 'casilla con ' + k);
  assert.equal(azar.azar(1, 'a', 2), azar.azar(1, 'a', '2')); assert.notEqual(azar.azar(1, 'ab', 'c'), azar.azar(1, 'a', 'bc')); assert.notEqual(azar.azar(1, 'a'), azar.azar(2, 'a'));
  assert.equal(azar.elegir([], .5), undefined); assert.equal(azar.elegir(['a', 'b'], .99), 'b'); assert.equal(azar.elegir(['a', 'b'], 1), 'b');
  assert.equal(azar.elegirPeso([['a', 0], ['b', 1]], 0), 'b'); assert.equal(new Set(azar.muestra([1, 2, 3, 4, 5], 4, 9)).size, 4);
  const g = azar.generador(5, 'z'), h = azar.generador(5, 'z'); assert.equal(g(), h()); assert.notEqual(g(), g());
});

console.log('pulso.js: casos límite');
prueba('sin nada, con basura y con campos a medias', () => {
  for (const f of [undefined, null, {}, { fecha: '2026-03-01', semilla: 1 }, { fecha: 'ayer', pueblos: 'no', servicios: 3 }, { pueblos: [], estaciones: [], servicios: [], obras: [], material: [] },
    { fecha: '2026-03-01', pueblos: [null, ['X'], ['Y', NaN, 1, 5, '1'], ['Z', -3, 40, 0, '2']], servicios: [null, {}, { paradas: ['no', 'existe'] }], estaciones: [null, { id: 'a' }], obras: [null, { paradas: ['a'] }] }]) {
    const p = P.pulso({}, f); sana(p); assert.equal(p.pueblos.size, 0); assert.equal(P.accesibilidad(f).size, 0); assert.deepEqual(Object.keys(P.barrasDemanda(f, p)), BARRAS);
  }
  sana(P.pulso(null, { ...real, servicios: undefined }));
});
prueba('la fila del contrato (código en la quinta columna) también vale', () => {
  const p = P.pulso({}, { fecha: '2026-03-01', pueblos: [['Teruel', -1.107, 40.344, 33000, '44216'], ['Cella', -1.286, 40.454, 2600, '44076']] });
  sana(p); assert.equal(p.pueblos.get('44216').nombre, 'Teruel'); assert(p.pueblos.get('44216').tendencia < 0);
});
const A = est('Soria'), Z = est('Zaragoza Delicias'), C = est('Calatayud');
prueba('un solo servicio: solo mejora quien lo tiene cerca', () => {
  const f = { fecha: '2026-03-01', estaciones: [A, Z], pueblos: todos, servicios: [{ id: 1, producto: 'Regional', paradas: [A.id, Z.id], minutos: [0, 95], trenesDia: 8 }] }, p = P.pulso({}, f); sana(p);
  assert(pueblo(p, 'Soria').acceso > 25); assert.equal(pueblo(p, 'Cáceres').acceso, 0); assert.equal(pueblo(p, 'Las Palmas de Gran Canaria').acceso, 0);
  const s = P.porque(f, '42173'); assert.match(s.texto, /Soria/); assert(s.destinos.find(d => d.destino === 'Zaragoza').trenesDia === 8);
  return s.texto;
});
prueba('servicios raros: minutos desordenados, paradas repetidas o desconocidas, 0 trenes', () => {
  const b = { id: 1, producto: 'Regional', paradas: [A.id, C.id, Z.id], trenesDia: 8 };
  for (const x of [{ ...b, minutos: [0, 50, 20] }, { ...b, minutos: null }, { ...b, minutos: [0, NaN, 90] }, { ...b, paradas: [A.id, A.id, 'nada', Z.id], minutos: [0, 1, 2, 90] }, { ...b, producto: '¿?' }, { ...b, trenesDia: undefined, puntualidad: 900, ocupacion: -3 }, { ...b, ocupacion: 7 }]) {
    const p = P.pulso({}, { fecha: '2026-03-01', estaciones: [A, C, Z], pueblos: todos, servicios: [x] }); sana(p); assert(pueblo(p, 'Soria').acceso > 10, JSON.stringify(x));
  }
  const p = P.pulso({}, { fecha: '2026-03-01', estaciones: [A, Z], pueblos: todos, servicios: [{ ...b, trenesDia: 0 }] }); assert.equal(pueblo(p, 'Soria').acceso, 0);
});

console.log('pulso.js: la España real');
const e0 = {}, p0 = P.pulso(e0, congelar({ ...real })), sin = P.pulso({}, { ...real, servicios: [] }); sana(p0); sana(sin);
prueba('nadie nace ni muere en la primera foto', () => { for (const v of p0.pueblos.values()) assert(v.poblacion === v.base && !v.hito); assert.deepEqual(p0.pais.vaciada, { salvados: 0, perdidos: 0 }); return `${p0.pueblos.size} núcleos, ${real.servicios.length} servicios, ${Math.round(p0.pais.conTren * 100)} % con tren útil, ${p0.pais.tiempoMedio} min de media, ${p0.pais.co2Evitado} mil t de CO2`; });
prueba('orden de lo conocido: quien está bien unido saca más nota', () => {
  const ac = n => pueblo(p0, n).acceso;
  for (const [a, b] of [['Calatayud', 'Soria'], ['Cuenca', 'Teruel'], ['Getafe', 'Arganda del Rey'], ['Puertollano', 'Úbeda'], ['Segovia', 'Béjar'], ['Zaragoza', 'Logroño']]) assert(ac(a) > ac(b) + 15, `${a} ${ac(a)} y ${b} ${ac(b)}`);
  assert.equal(ac('Aranda de Duero'), 0); assert.equal(ac('Béjar'), 0);
});
prueba('sin tren, la España vaciada pierde entre un 0,5 y un 1,5 % al año a ritmo real', () => {
  const l = [...sin.pueblos.values()].filter(v => /^(42|44|49|16|34|24|05|37|40|10)/.test(v.codigo) && v.base < 10000), m = l.map(v => v.anual / P.RITMO);
  assert(media(m) < -.8 && media(m) > -1.5, 'media ' + media(m)); assert(Math.max(...m) < -.2); assert(Math.min(...m) >= -1.51);
  return `media ${media(m).toFixed(2)} %, entre ${Math.min(...m).toFixed(2)} y ${Math.max(...m).toFixed(2)} (${l.length} núcleos)`;
});
prueba('con la red de hoy, cada tamaño de pueblo va entre lo que hizo en 2011-2021 y lo que hizo en 2021-2025', () => {
  // Media simple de la variación anual de los municipios de cada tamaño en esos dos periodos (INE, cifras oficiales de población).
  const INE = [[500, -1.34, .20], [1000, -.88, .19], [2000, -.65, .32], [5000, -.23, .64], [10000, .10, .81], [20000, .18, .86], [50000, .34, 1]], mun = new Map(), r = [];
  for (const v of p0.pueblos.values()) { const c = v.codigo.slice(0, 5), m = mun.get(c) ?? { b: 0, s: 0 }; m.b += v.base; m.s += v.base * v.anual / P.RITMO; mun.set(c, m); }
  let desde = 0;
  for (const [hasta, a, b] of INE) { const x = media([...mun.values()].filter(m => m.b >= desde && m.b < hasta), m => m.s / m.b); r.push(`<${hasta}: ${x.toFixed(2)} (${a} y ${b})`); assert(x > a - .05 && x < b + .05 && x - a < .35, `hasta ${hasta}: ${x} frente a ${a} y ${b}`); desde = hasta; }
  return r.join(', ');
});
prueba('el mejor tren suma entre 1 y 3 puntos al año a ritmo real, nunca más', () => {
  let mas = 0, quien; for (const [c, v] of p0.pueblos) { const d = (v.anual - sin.pueblos.get(c).anual) / P.RITMO; assert(d > -.02, v.nombre + ' ' + d); if (d > mas) { mas = d; quien = v.nombre; } }
  assert(mas > 1 && mas < 3); return `${quien}: +${mas.toFixed(2)}`;
});
prueba('hay de todo en el mapa', () => { const n = new Array(7).fill(0); for (const v of p0.pueblos.values()) n[v.nivel]++; for (const k of n) assert(k > 150, n.join(' ')); return P.VITALIDAD.map((v, i) => v + ' ' + n[i]).join(', '); });
prueba('añadir un servicio nunca empeora a nadie', () => {
  const con = P.accesibilidad({ ...real, servicios: [...real.servicios, { id: 'n', producto: 'Regional', paradas: [A.id, C.id, Z.id], minutos: [0, 50, 95], trenesDia: 8, puntualidad: 88 }] }), antes = P.accesibilidad(real);
  let mejoran = 0; for (const [c, v] of antes) { const d = con.get(c).acceso - v.acceso; assert(d >= -1, c + ' ' + d); if (d > 5) mejoran++; }
  assert(mejoran > 5); return mejoran + ' núcleos mejoran más de 5 puntos';
});

console.log('pulso.js: el paso del tiempo');
const avant = [{ id: 'x1', producto: 'Avant', paradas: [A.id, C.id, Z.id], minutos: [0, 35, 65], trenesDia: 12, puntualidad: 90 }, { id: 'x2', producto: 'Intercity', paradas: [A.id, est('Guadalajara').id, est('Madrid-Chamart').id], minutos: [0, 65, 95], trenesDia: 8, puntualidad: 90 }];
const vida = (meses, servicios, e = {}, cada = 1, desde = 0) => { let p; for (let m = desde; m <= meses; m += cada) p = P.pulso(e, { ...real, fecha: fecha(m), servicios: servicios(m) }); return { p, e }; };
prueba('guardar y cargar a medias no cambia nada; mirar otra red entre medias, tampoco', () => {
  const s = m => m < 6 ? real.servicios : [...real.servicios, ...avant], a = vida(30, s);
  let e = {}, p; for (let m = 0; m <= 30; m++) { e = JSON.parse(JSON.stringify(e)); p = P.pulso(e, { ...real, fecha: fecha(m), servicios: s(m) }); if (m % 7 === 0) P.pulso({}, { ...real, servicios: real.servicios.slice(m) }); }
  assert.equal(plano(p), plano(a.p)); assert.deepEqual(e, a.e);
});
prueba('repetir el mes no lo avanza; saltarse meses los recupera', () => {
  const e = {}; P.pulso(e, real); const a = P.pulso(e, { ...real, fecha: fecha(5) }), g = JSON.stringify(e), b = P.pulso(e, { ...real, fecha: fecha(5) }); assert.equal(JSON.stringify(e), g); assert.equal(pueblo(a, 'Soria').poblacion, pueblo(b, 'Soria').poblacion);
  const c = vida(24, () => real.servicios).p, d = vida(24, () => real.servicios, {}, 24).p; for (const [k, v] of c.pueblos) assert.equal(v.poblacion, d.pueblos.get(k).poblacion, v.nombre);
  P.pulso(e, { ...real, fecha: '2020-01-01' }); assert.equal(e.pulso.mes, fecha(5).slice(0, 7), 'una fecha anterior no hace retroceder la partida');
});
prueba('un buen tren para Soria: se nota en cinco años, cambia de signo y no la convierte en Zaragoza', () => {
  const hitos = [], e = {}; let p; const S = [];
  for (let m = 0; m <= 420; m++) {
    p = P.pulso(e, { ...real, fecha: fecha(m), servicios: m < 12 ? real.servicios : [...real.servicios, ...avant] });
    const v = pueblo(p, 'Soria'); if (v.hito) hitos.push(fecha(m).slice(0, 7) + ' ' + v.hito); if ([0, 11, 60, 120, 420].includes(m)) S.push(v.poblacion);
    if (m === 60) assert(v.tendencia > 0, 'a los cuatro años ya crece'); if (m === 13) assert(v.tendencia < 0, 'pero no de un mes para otro');
  }
  assert(S[1] < S[0]); assert(S[3] > S[2]); assert(S[4] < S[0] * (1 + P.TECHO)); assert(hitos.some(h => h.endsWith('crece')));
  for (const v of p.pueblos.values()) assert(v.poblacion <= v.base * (1 + P.TECHO) + 1 && v.poblacion > v.base * .25, v.nombre);
  return S.join(' → ') + '; ' + hitos.join(', ');
});
prueba('estrenar y cerrar una línea deja sus hitos y sus cuentas', () => {
  const linea = [{ id: 'a', producto: 'Regional', paradas: ['bu', 'le', 'ar', 'st'], minutos: [0, 22, 48, 125], trenesDia: 12, puntualidad: 92 }];
  const f = { ...real, estaciones: [...real.estaciones, { id: 'ar', nombre: 'Aranda de Duero', lon: -3.689, lat: 41.67 }, { id: 'st', nombre: 'Madrid', lon: -3.683, lat: 40.471 }, { id: 'le', nombre: 'Lerma', lon: -3.757, lat: 42.027 }, { id: 'bu', nombre: 'Burgos', lon: -3.667, lat: 42.371 }] }, e = {}, visto = [];
  let mejor = 0, p;
  for (let m = 0; m < 170; m++) { p = P.pulso(e, { ...f, fecha: fecha(m), servicios: m < 3 || m > 80 ? real.servicios : [...real.servicios, ...linea] }); const v = pueblo(p, 'Lerma'); if (v.hito) visto.push(m + ' ' + v.hito); mejor = Math.max(mejor, p.pais.vaciada.salvados); if (v.hito) assert(p.hitos.includes(v.codigo)); }
  assert.equal(visto[0], '3 primer-tren'); assert(visto.includes('81 sin-tren')); assert(visto.some(x => x.endsWith(' crece')) && visto.some(x => x.endsWith('se-apaga')), visto.join()); assert(mejor >= 1); assert.equal(p.pais.vaciada.salvados, 0);
  return visto.join(', ') + `; salvó ${mejor} núcleos pequeños`;
});
prueba('sin tocar nada, nadie cambia de signo en treinta años, y lo guardado no engorda', () => {
  const { p, e } = vida(360, () => real.servicios), t = JSON.stringify(e.pulso).length; sana(p);
  assert(p.pais.vaciada.salvados + p.pais.vaciada.perdidos < 12, JSON.stringify(p.pais.vaciada)); assert(t < 3.2 * p.pueblos.size + 400, `${t} bytes para ${p.pueblos.size} núcleos`); return `${t} bytes; salvados ${p.pais.vaciada.salvados}, perdidos ${p.pais.vaciada.perdidos}`;
});
prueba('estado roto, de otra versión o de otra lista de pueblos', () => {
  const { e } = vida(40, () => real.servicios), g = e.pulso;
  for (const x of [null, 7, 'x', {}, { v: 9 }, { ...g, datos: 'ñ!' }, { ...g, datos: g.datos.slice(0, 101) }, { ...g, quien: 5 }, { ...g, marcas: null }, { ...g, marcas: [[1e9, 1]] }, { ...g, desde: null }]) sana(P.pulso({ pulso: x }, { ...real, fecha: fecha(41) }));
  const entera = P.pulso(JSON.parse(JSON.stringify(e)), { ...real, fecha: fecha(41) }), corta = P.pulso(JSON.parse(JSON.stringify(e)), { ...real, fecha: fecha(41), pueblos: todos.filter(r => r[3] >= 700) });
  assert.equal(pueblo(corta, 'Calatayud').poblacion, pueblo(entera, 'Calatayud').poblacion, 'con una lista recortada por abajo se conserva lo ganado');
  assert.equal(P.buscarPueblo(entera, '50067').nombre, 'Calatayud'); assert.equal(P.buscarPueblo(entera, 'nada'), undefined); assert.equal(P.buscarPueblo(null, '1'), undefined);
});

prueba('un mes sin lista de pueblos no borra la partida', () => {
  const { e } = vida(20, () => real.servicios), antes = JSON.stringify(e.pulso); P.pulso(e, { fecha: fecha(21) }); assert.equal(JSON.stringify(e.pulso), antes);
});

console.log('pulso.js: barras de demanda');
prueba('sin trenes las cuatro están arriba y piden cosas concretas', () => { for (const b of BARRAS) { assert(sin.demanda[b] > .95, b); assert.equal(sin.peticiones[b].length, 3); } return BARRAS.map(b => sin.peticiones[b][0].texto).join(' · '); });
prueba('atender la primera petición baja la barra y la petición desaparece', () => {
  const vel = { 'Cercanías': 50, Regional: 95, 'Larga distancia': 220, 'Mercancías': 60 }, n = { 'Cercanías': 45, Regional: 10, 'Larga distancia': 18, 'Mercancías': 12 }, prod = { 'Larga distancia': 'AVE' };
  for (const [nombre, base] of [['vacía', []], ['real', real.servicios]]) for (const b of BARRAS) {
    let f = { ...real, servicios: base }, r = P.barrasDemanda(f);
    for (let k = 0; k < 4; k++) {
      const x = r.peticiones[b][0], d = Math.hypot((x.lugar[0] - x.hasta[0]) * 85, (x.lugar[1] - x.hasta[1]) * 111) * 1.2, i = 'n' + k;
      f = { ...f, estaciones: [...f.estaciones, { id: i, nombre: i, lon: x.lugar[0], lat: x.lugar[1] }, { id: i + 'z', nombre: i, lon: x.hasta[0], lat: x.hasta[1] }], servicios: [...f.servicios, { id: i, producto: prod[b] ?? b, paradas: [i, i + 'z'], minutos: [0, d / vel[b] * 60], trenesDia: n[b], puntualidad: 95 }] };
      const s = P.barrasDemanda(f); assert(s[b] <= r[b], `${nombre} ${b}: ${r[b]} → ${s[b]} con «${x.texto}»`); assert(!s.peticiones[b].some(y => y.id === x.id && y.peso > .45), `sigue pidiendo «${s.peticiones[b].find(y => y.id === x.id)?.texto}»`); r = s;
    }
    assert(r[b] < P.barrasDemanda({ ...real, servicios: base })[b], nombre + ' ' + b);
  }
});
prueba('lo que ya está en obras pesa menos y lo dice', () => {
  const x = sin.peticiones.Regional[0], ids = ['oa', 'ob'], f = { ...real, servicios: [], estaciones: [{ id: 'oa', lon: x.lugar[0], lat: x.lugar[1] }, { id: 'ob', lon: x.hasta[0], lat: x.hasta[1] }], obras: [{ id: 1, estado: 'obra', paradas: ids }] };
  const y = P.barrasDemanda(f).peticiones.Regional.find(y => y.id === x.id); assert(!y || y.enObra);
});
if (VER) for (const b of BARRAS) for (const x of p0.peticiones[b]) console.log(`      ${b}: ${x.texto} → ${x.accion}`);

console.log('Tiempos');
prueba('un mes corriente y un mes con cambios de red, 400 servicios', () => {
  const ser = real.servicios.filter(s => s.trenesDia >= 1).slice(0, 400).map(s => ({ ...s })), f = { ...real, servicios: ser }, e = {}, L = { 'corriente': [], 'con cambios': [] };
  for (let m = 0; m < 60; m++) {
    const cambia = m % 2, s = ser.map((x, i) => ({ ...x, puntualidad: 70 + (m * 7 + i) % 28, minutos: cambia && i === 3 ? x.minutos.map((t, j) => t + j * m) : x.minutos }));
    if (!cambia) P.pulso({}, { ...f, servicios: s, fecha: fecha(0) });              // que la red de este mes ya se conozca, como en la partida
    const g = { ...f, servicios: s.map((x, i) => ({ ...x, puntualidad: Math.max(60, x.puntualidad - i % 9) })), fecha: fecha(m) }, t = performance.now(); P.pulso(e, g); L[cambia ? 'con cambios' : 'corriente'].push(performance.now() - t);
  }
  const med = l => l.slice(8).sort((a, b) => a - b)[Math.floor((l.length - 8) / 2)], r = Object.entries(L).map(([k, l]) => `${k} ${med(l).toFixed(1)} ms`).join(', ');
  assert(med(L.corriente) < 60 && med(L['con cambios']) < 90, r + ' (el margen es ancho porque la máquina se comparte)'); return r + ` (${ser.length} servicios, ${todos.length} filas)`;
});
prueba('primera llamada con el nomenclátor entero sin nada calculado', () => { const f = { ...real, pueblos: nomenclator().map(r => [...r]) }; f.pueblos[0][3]++; const t = performance.now(); P.pulso({}, f); return (performance.now() - t).toFixed(0) + ' ms'; });

console.log(`\n${hechas} pruebas, todas bien.`);
