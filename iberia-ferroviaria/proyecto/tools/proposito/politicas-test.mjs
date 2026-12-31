// Prueba de las políticas, los dilemas y la partida de ejemplo de «Propósito».
//   node tools/proposito/politicas-test.mjs            todo (unos 10 s: busca combinaciones dominantes)
//   node tools/proposito/politicas-test.mjs --rapido   sin la búsqueda
//   node tools/proposito/politicas-test.mjs --tabla    además, imprime qué hace cada política y qué combinación gana en cada caso
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';

const D = new URL('../../dist/', import.meta.url);
const P = await import(new URL('complementos/proposito/politicas.js', D));
const { fotoEjemplo, ESTRATEGIAS, NUCLEOS } = await import(new URL('complementos/proposito/ejemplo.js', D));
const { azar } = await import(new URL('complementos/proposito/azar.js', D));
const { POLITICAS, FAMILIAS, DILEMAS, INCOMPATIBLES, SINERGIAS, CHOQUES, efectos, contexto, cupo, atencion } = P;
const rapido = process.argv.includes('--rapido'), tabla = process.argv.includes('--tabla');

const pruebas = [];
const prueba = (nombre, fn) => pruebas.push([nombre, fn]);
const IGN = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('red/atlas/nucleos.bin', D))));
const congelar = x => { if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); for (const k in x) congelar(x[k]); } return x; };
const finitos = (x, donde = '') => { if (typeof x === 'number') assert(Number.isFinite(x), `número roto en ${donde}`); else if (x && typeof x === 'object') for (const k in x) finitos(x[k], donde + '.' + k); };
const OPCIONES = POLITICAS.flatMap(p => p.niveles.map((_, i) => [p.id, i + 1]));
const puntos = a => { let t = 0; for (const k in a) t += a[k]; return t; };

// ── Catálogo ──
prueba('catálogo: 30 políticas en 5 familias, con textos y desbloqueo', () => {
  assert.equal(POLITICAS.length, 30); assert.equal(FAMILIAS.length, 5); assert.equal(new Set(POLITICAS.map(p => p.id)).size, 30);
  for (const f of FAMILIAS) assert(POLITICAS.filter(p => p.familia === f.id).length >= 5, f.id);
  for (const p of POLITICAS) {
    assert(p.niveles.length >= 1 && p.niveles.length <= 3, p.id);
    assert(Number.isInteger(p.desde) && p.desde >= 0 && p.desde + (p.niveles.length - 1) * 2 <= 14, p.id + ' desde');
    for (const k of ['nombre', 'explica', 'contra', 'pequena']) assert(p[k]?.length > 5, `${p.id}.${k}`);
    if (p.ayuda) assert(p.quien, p.id + ' sin pagador');
    p.niveles.forEach((n, i) => { assert(n.nombre && n.detalle && n.coste.length, p.id); if (i) assert(n.nombre !== p.niveles[i - 1].nombre); });
  }
  assert(POLITICAS.filter(p => p.desde === 0).length >= 5, 'hay donde elegir desde el principio');
});
prueba('textos: español cuidado, sin nombres vetados', () => {
  const textos = [];
  const recoger = x => { if (typeof x === 'string') textos.push(x); else if (Array.isArray(x)) x.forEach(recoger); else if (x && typeof x === 'object') Object.values(x).forEach(recoger); };
  recoger([POLITICAS, FAMILIAS, DILEMAS, INCOMPATIBLES, SINERGIAS, CHOQUES]);
  for (const t of textos) {
    assert(!/renfe/i.test(t), t); assert(!/ {2}|"|\s[,.;:]|\.\.\./.test(t), t); assert(!/\b(gpt|claude|openai)\b/i.test(t), t);
    if (/\s/.test(t)) { assert(!/[?!]/.test(t) || /[¿¡]/.test(t), 'signo de apertura: ' + t); assert(t.length < 190, 'largo: ' + t); }
  }
});
prueba('relaciones: apuntan a políticas y niveles que existen', () => {
  const N = Object.fromEntries(POLITICAS.map(p => [p.id, p.niveles.length]));
  for (const [a, na, b, nb] of [...INCOMPATIBLES, ...SINERGIAS, ...CHOQUES]) { assert(N[a] >= na && N[b] >= nb && a !== b, a + '/' + b); }
});
prueba('contrapartida: ningún nivel sale gratis ni es pura pérdida', () => {
  const c = contexto(fotoEjemplo(5));
  for (const [id, n] of OPCIONES) {
    const r = efectos({ [id]: n }, c), ejes = [...Object.values(r.demanda).map(x => x - 1), r.satisfaccion, r.puntualidad, r.pueblos];
    assert(r.netoMes < 0 || ejes.some(x => x < 0), `${id} ${n} no cuesta nada`);
    assert(r.netoMes > 0 || ejes.some(x => x > 0), `${id} ${n} no da nada`);
    assert(r.costeMes > 0, `${id} ${n} sin coste`);
  }
  for (const p of POLITICAS) for (let i = 2; i <= p.niveles.length; i++) assert(efectos({ [p.id]: i }, c).costeMes > efectos({ [p.id]: i - 1 }, c).costeMes || p.id === 'seguridad-agil', p.id + ' cuesta más por nivel');
});

// ── Cálculo ──
prueba('cupo: crece con la carrera', () => {
  assert.equal(cupo(0), 3); assert.equal(cupo(14), 14); assert.equal(cupo(99), 14); assert.equal(cupo(undefined), 3);
  for (let i = 1; i <= 14; i++) assert(cupo(i) >= cupo(i - 1));
  assert.equal(atencion({ wifi: 3, arte: 1 }), 4);
});
prueba('casos límite: foto vacía, rota o mínima', () => {
  const todas = Object.fromEntries(POLITICAS.map(p => [p.id, 9]));
  const fotos = [undefined, null, {}, { fecha: '2026-03-01', semilla: 1 }, { fecha: 'ayer', servicios: null, estaciones: 'x', pueblos: 7 }, { servicios: [null, {}], estaciones: [null, {}], pueblos: [] },
    { fecha: '2026-03-01', semilla: 1, viajerosMes: 41200000, ingresosMes: 310, gastosMes: 295 },
    { servicios: [{ id: 'a', producto: 'AVE', trenesDia: NaN, km: Infinity, viajerosMes: -5, tarifa: 'x', paradas: ['z', 'z'] }], estaciones: [{ id: 'z', lon: NaN, lat: 40 }], pueblos: [[], null, ['x', 1, 2, 3, 4, '1']] },
    { fecha: '2026-03-01', servicios: [{ id: 'a', nombre: 'Regional', producto: 'Regional', paradas: ['s1', 's2'], minutos: [0, 60], trenesDia: 3 }], estaciones: [{ id: 's1', lon: -1.1, lat: 40.3 }, { id: 's2', lon: -.9, lat: 41.6, nivel: 3 }], pueblos: IGN }];
  for (const f of fotos) for (const a of [undefined, null, {}, [], ['wifi'], [['wifi', 2]], new Map([['wifi', 2]]), { 'no-existe': 3 }, { wifi: NaN }, { wifi: { nivel: 2, desde: '2026-01' } }, todas]) {
    const r = efectos(a, f); finitos(r); assert.equal(Object.keys(r.demanda).length, 4); assert(r.costeOperacion >= .92 && r.costeOperacion <= 1.25);
  }
  for (const f of fotos) { const e = {}; finitos(P.cerrarMes(e, f, {}).efectos); finitos(P.verPoliticas(e, f)); finitos(P.verPoliticas({}, f, { nivelCarrera: 3 })); assert.equal(P.dilemaAbierto({}), null); }
  assert.equal(P.dilemaAbierto(undefined), null);
  for (const f of [undefined, {}, { fecha: '2026-03-01', semilla: 1 }]) { const r = efectos({ maquinistas: 2, limpieza: 2, wifi: 1, autobus: 3 }, f); assert.deepEqual([r.satisfaccion, r.puntualidad, r.costeOperacion], [0, 0, 1], 'sin trenes, nada que repartir'); }
  const nada = efectos({}, fotoEjemplo(3));
  assert.deepEqual([nada.satisfaccion, nada.puntualidad, nada.pueblos, nada.netoMes, nada.costeOperacion, ...Object.values(nada.demanda)], [0, 0, 0, 0, 1, 1, 1, 1, 1]);
});
prueba('las cinco maneras de escribir las activas dan lo mismo', () => {
  const f = fotoEjemplo(5), r = JSON.stringify(efectos({ wifi: 2, arte: 1 }, f));
  for (const a of [[['wifi', 2], ['arte', 1]], new Map([['wifi', 2], ['arte', 1]]), [{ id: 'wifi', nivel: 2 }, 'arte'], { activas: { wifi: 2, arte: 1 } }, { wifi: { nivel: 2 }, arte: true }]) assert.equal(JSON.stringify(efectos(a, f)), r);
});
prueba('estación sin núcleo: se le asigna el habitado más cercano', () => {
  const f = { fecha: '2026-01-01', pueblos: IGN, estaciones: [{ id: 't', lon: -.5146, lat: 42.7515 }], servicios: [{ id: 'r', producto: 'Regional', paradas: ['t'], trenesDia: 2, km: 100 }] };
  assert.deepEqual(Object.keys(efectos({ taquilla: 2 }, f).demandaPueblo), ['22078000201']);   // Canfranc-Estación
});
prueba('topes y pureza: 4.000 combinaciones al azar en 6 redes', () => {
  const fotos = [fotoEjemplo(5), ...Object.values(redes())].slice(0, 6).map(congelar), cs = fotos.map(contexto);
  for (let i = 0; i < 4000; i++) {
    const a = {}; for (const p of POLITICAS) if (azar(i, p.id) < .15 + .85 * azar(i, 'k')) a[p.id] = 1 + Math.floor(azar(i, p.id, 'n') * p.niveles.length);
    const r = efectos(a, cs[i % cs.length]), d = Object.values(r.demanda);
    assert(d.every(x => x >= .88 && x <= 1.12) && Math.abs(r.satisfaccion) <= 12 && r.puntualidad <= 5 && r.puntualidad >= -6 && r.pueblos <= .16 && r.pueblos >= -.1);
    if (i % 400 === 0) { assert.equal(JSON.stringify(efectos(a, fotos[i % cs.length])), JSON.stringify(r)); finitos(r); }
  }
});
prueba('rendimientos decrecientes: cada medida parecida suma menos', () => {
  const c = contexto(fotoEjemplo(5)), sola = id => efectos({ [id]: 2 }, c).satisfaccion, orden = ['atencion', 'limpieza', 'accesibilidad', 'formacion', 'arte'].sort((x, y) => sola(y) - sola(x)), a = {};
  let antes = 0, salto = Infinity;
  for (const id of orden) { a[id] = 2; const s = efectos(a, c).satisfaccion, x = s - antes; assert(x < salto, id); salto = x; antes = s; }
  const suma = orden.reduce((t, id) => t + sola(id), 0);
  assert(antes < suma * .75, `juntas ${antes} frente a ${suma}`);
});
prueba('la red manda: la misma política rinde distinto', () => {
  const r = redes(), v = (a, f) => efectos(a, f);
  assert(v({ maquinistas: 3 }, r.crisis).puntualidad > 2.5 * v({ maquinistas: 3 }, r.excelente).puntualidad);
  assert(v({ 'precio-dinamico': 2 }, r.velocidad).ingresoMes / contexto(r.velocidad).iL > 3 * Math.max(1e-12, v({ 'precio-dinamico': 2 }, r.vacia).ingresoMes / contexto(r.vacia).iL));
  assert(v({ 'devolucion-retraso': 3 }, r.crisis).costeMes / contexto(r.crisis).iL > 2 * v({ 'devolucion-retraso': 3 }, r.excelente).costeMes / contexto(r.excelente).iL);
  assert(v({ taquilla: 2 }, r.rural).pueblos > 0 && v({ taquilla: 2 }, r.cercanias).pueblos === 0);
  assert(v({ 'abono-gratis': 2 }, r.cercanias).demanda['Cercanías'] < v({ 'abono-gratis': 2 }, r.base).demanda['Cercanías'], 'si no cabe nadie, no viene nadie');
  assert.equal(v({ cafeteria: 3 }, r.rural).satisfaccion, 0);
});
prueba('maduración, amortización e incompatibles', () => {
  const f = fotoEjemplo(100), v = desde => efectos({ activas: { maquinistas: 3 }, desde: { maquinistas: desde } }, f);
  assert(v('2034-05').puntualidad < v('2034-01').puntualidad); assert.equal(v('2034-05').costeMes, v('2030-01').costeMes); assert.equal(v('2033-06').puntualidad, v('2030-01').puntualidad);
  const s = d => efectos({ activas: { solar: 2 }, desde: { solar: d } }, f).netoMes;
  assert(s('2033-01') < 0 && s('2026-01') > 0, 'las placas se pagan a los ocho años');
  const x = efectos({ activas: { 'trenes-noche': 2, 'noche-via': 2 }, desde: { 'trenes-noche': '2030-01', 'noche-via': '2027-01' } }, f);
  assert.deepEqual(x.anuladas.map(y => y.id), ['trenes-noche']); assert.deepEqual(x.partes.map(y => y.id), ['noche-via']);
});
prueba('velocidad: 400 servicios, 1.500 estaciones y 37.497 núcleos', () => {
  const f = grande(400, 1500, IGN), c0 = performance.now(); contexto(f); const primera = performance.now() - c0;
  const e = {}; for (const id of ['autobus', 'tarifa-rural', 'wifi', 'maquinistas', 'museo']) P.fijar(e, id, 9, { fecha: '2026-01-01' });
  // El primer mes calcula y guarda el reparto por núcleos; lo que importa es el mes corriente, y con la mediana no molesta el ruido de una máquina compartida.
  let arranque = 0; const mide = (n, fn) => { const t = Array.from({ length: n }, (_, i) => { const a = performance.now(); fn(i); return performance.now() - a; }); arranque = Math.max(arranque, t[0]); return t.sort((x, y) => x - y)[n >> 1]; };
  const mes = mide(12, i => P.cerrarMes(e, { ...f, fecha: `2026-${String(i + 1).padStart(2, '0')}-01` })), ver = mide(5, () => P.verPoliticas(e, f));
  const f9 = grande(400, 700, IGN.slice(0, 9000)); contexto(f9); const nueve = mide(10, () => efectos({ autobus: 3 }, f9)), claves = Object.keys(efectos({ autobus: 3 }, f9).demandaPueblo).length;
  console.log(`      indexar ${primera.toFixed(0)} ms · cerrarMes ${mes.toFixed(1)} ms (el primero, ${arranque.toFixed(0)}) · verPoliticas ${ver.toFixed(1)} ms · 9.000 núcleos ${nueve.toFixed(1)} ms (${claves} núcleos tocados)`);
  assert(mes < 30 && ver < 90 && primera < 600 && arranque < 900);
});

// ── Estado ──
prueba('fijar: cupo, carrera, incompatibles, permanencia y deshacer', () => {
  const e = {}, q = (id, n, fecha, nivelCarrera = 14) => P.fijar(e, id, n, { fecha, nivelCarrera });
  assert(!q('nada', 1, '2026-01-01').ok); assert(!q('wifi', 1, '2026-01-01', 0).ok); assert(q('maquinistas', 1, '2026-01-05', 0).ok);
  assert(!q('limpieza', 2, '2026-01-05', 1).ok, 'el nivel 2 llega después'); assert(q('limpieza', 1, '2026-01-05', 0).ok); assert(q('mascotas', 1, '2026-01-05', 0).ok);
  const lleno = q('conduccion', 1, '2026-01-05', 0); assert(!lleno.ok && /atención/.test(lleno.motivo));
  assert(q('abono-gratis', 1, '2026-01-05').ok); const inc = q('tarifa-rural', 1, '2026-01-05'); assert(!inc.ok && /compatible/.test(inc.motivo));
  assert(q('abono-gratis', 0, '2026-01-20').ok); assert.equal(e.politicas.ecos.length, 0, 'deshacer en el mismo mes no deja resaca');
  assert(q('abono-gratis', 1, '2026-01-21').ok);
  const m = P.cerrarMes(e, fotoEjemplo(0), { nivelCarrera: 14 }); assert.equal(m.efectos.ingresoUnico, 0);
  assert(!q('abono-gratis', 0, '2026-02-10').ok); assert(!q('abono-gratis', 0, '2026-03-10').ok);
  const fin = q('abono-gratis', 0, '2026-04-10'); assert(fin.ok && fin.avisos[0].titulo.startsWith('Se acaba')); assert.equal(e.politicas.ecos.length, 1);
  const con = P.cerrarMes(e, fotoEjemplo(3)).efectos.satisfaccion, sin = efectos({ maquinistas: 1, limpieza: 1, mascotas: 1 }, fotoEjemplo(3)).satisfaccion; assert(con < sin - 1.5, 'la resaca se nota');
  // Subir y volver atrás en el mismo mes deja las cosas como estaban
  const antes = JSON.stringify([e.politicas.activas, e.politicas.desde, e.politicas.firma]);
  assert(q('maquinistas', 3, '2026-05-02').ok); assert(q('maquinistas', 1, '2026-05-03').ok); assert.equal(JSON.stringify([e.politicas.activas, e.politicas.desde, e.politicas.firma]), antes);
});
prueba('puesta en marcha: se cobra una vez, y repetir el mes no cobra nada', () => {
  const e = {}; assert(P.fijar(e, 'trenes-noche', 2, { fecha: '2026-01-01' }).ok);
  const f = fotoEjemplo(0), a = P.cerrarMes(e, f), estado = JSON.stringify(e), b = P.cerrarMes(e, f), c = P.cerrarMes(e, fotoEjemplo(1));
  assert.equal(a.efectos.ingresoUnico, -7.5); assert.equal(b.efectos.ingresoUnico, 0); assert.equal(b.avisos.length, 0); assert.equal(c.efectos.ingresoUnico, 0);
  assert.equal(JSON.parse(estado).politicas.mes, '2026-01');
});
prueba('partidas viejas o rotas: se arreglan solas', () => {
  for (const x of [null, 7, [], { activas: { wifi: 99, fantasma: 2, arte: 0 }, ecos: {}, dil: { id: 'dilema-que-no-existe' } }, { activas: 'x', vistos: 3 }]) {
    const e = { politicas: x, semilla: 4 }; finitos(P.verPoliticas(x && typeof x === 'object' && !Array.isArray(x) && typeof x.activas === 'object' ? e : {}, fotoEjemplo(2)));
    finitos(P.cerrarMes(e, fotoEjemplo(2)).efectos); assert(!('fantasma' in e.politicas.activas)); if (x?.activas?.wifi) assert.equal(e.politicas.activas.wifi, 3);
  }
});

// ── Dilemas ──
prueba('dilemas: 24, de dos salidas, y ninguna mejor que la otra en todo', () => {
  assert.equal(DILEMAS.length, 24); assert.equal(new Set(DILEMAS.map(d => d.id)).size, 24);
  const c = contexto(fotoEjemplo(5)), g = (o, k) => (o[k] ?? []).reduce((t, [u, x]) => t + c[u] * x, 0);
  for (const d of DILEMAS) {
    assert.equal(d.opciones.length, 2, d.id); assert(d.titulo && d.texto && (!d.meses || d.meses.every(m => m >= 0 && m < 12)));
    const [a, b] = d.opciones.map(o => { assert(o.dura >= 1 && o.dura <= 6 && o.despues, d.id); return [...['c', 'r', 'l', 'm', 'sat', 'pun', 'pue'].map(k => o.e[k] ?? 0), g(o, 'ingreso') - g(o, 'coste')]; });
    assert(a.some((x, i) => x > b[i]) && b.some((x, i) => x > a[i]), d.id + ' tiene una respuesta correcta');
    for (const x of [a, b]) { assert(x.slice(0, 4).every(y => Math.abs(y) <= .03) && Math.abs(x[4]) <= 1 && Math.abs(x[5]) <= .8 && Math.abs(x[6]) <= .03, d.id + ' es demasiado grande'); assert(Math.abs(x[7]) < c.gastos * .003, d.id + ' cuesta demasiado'); }
  }
});
prueba('dilemas: 30 años de partida, con guardado cada mes', () => {
  let e = { semilla: 48213 }, n = 0, previa = null; const vistos = new Map(), otra = { semilla: 48213 };
  P.fijar(e, 'maquinistas', 2, { fecha: '2026-01-01' }); P.fijar(otra, 'maquinistas', 2, { fecha: '2026-01-01' });
  for (let t = 0; t < 360; t++) {
    const f = previa = fotoEjemplo(t, { estrategia: 'pueblos', previa });
    const r = P.cerrarMes(e, f), r2 = P.cerrarMes(otra, f); e = JSON.parse(JSON.stringify(e));
    assert.equal(JSON.stringify(r), JSON.stringify(r2), 'mismo estado, mismo resultado');
    for (const a of r.avisos) { assert(a.id && a.tipo === 'politica' && a.titulo && a.texto && !/\{|undefined|NaN/.test(a.titulo + a.texto), JSON.stringify(a)); }
    if (r.dilema && r.dilema.desde === f.fecha) {
      n++; const u = vistos.get(r.dilema.id); assert(u === undefined || t - u >= 30, 'se repite pronto'); vistos.set(r.dilema.id, t);
      assert(r.dilema.opciones.every(o => /meses$/.test(o.detalle)));
      if (azar(1, 'contesta', t) < .8) for (const x of [e, otra]) { const o = r.dilema.opciones[t % 2].id; assert(!P.decidir(x, 'dilema-otro', o).ok); assert(!P.decidir(x, r.dilema.id, 'z').ok); assert(P.decidir(x, r.dilema.id, o).ok); assert(!P.decidir(x, r.dilema.id, o).ok); }
    }
  }
  const kb = JSON.stringify(e.politicas).length / 1024;
  console.log(`      ${n} dilemas en 30 años (${vistos.size} distintos), estado de ${kb.toFixed(1)} KB`);
  assert.equal(vistos.size, 24); assert(n > 90 && n < 220); assert(kb < 3);
});
prueba('la interfaz tiene todo lo que pinta', () => {
  const e = {}; P.fijar(e, 'abono-gratis', 1, { fecha: '2026-01-01' }); const antes = JSON.stringify(e), v = P.verPoliticas(e, fotoEjemplo(1), { nivelCarrera: 4 });
  assert.equal(JSON.stringify(e), antes, 'mirar no escribe'); assert.equal(v.cupo, cupo(4)); assert.equal(v.libres, v.cupo - 1); assert.equal(v.familias.flatMap(f => f.politicas).length, 30);
  const rural = v.familias[0].politicas.find(p => p.id === 'tarifa-rural'); assert(/compatible/.test(rural.bloqueo)); assert(v.familias.flatMap(f => f.politicas).some(p => !p.abierta && /nivel/.test(p.bloqueo)));
  for (const p of v.familias.flatMap(f => f.politicas)) for (const n of p.niveles) assert(n.lineas.length >= 2 && n.formula && n.lineas.every(l => l.texto && !/NaN|undefined/.test(l.texto)), p.id);
  assert.equal(P.cifra(-1234567.891, 1), '−1.234.567,9'); assert.equal(P.cifra(1400), '1400'); assert.equal(P.euros(.038), '38.000 €'); assert.equal(P.euros(1.236), '1,24 M€'); assert.equal(P.cifra(-.0001, 1), '0');
});

// ── Ejemplo ──
prueba('ejemplo: 60 estaciones, 45 servicios, datos ciertos', () => {
  const f = fotoEjemplo(0), porCodigo = new Map(IGN.map(r => [r[5], r])), ids = new Set(f.estaciones.map(e => e.id));
  assert.equal(f.estaciones.length, 60); assert.equal(f.servicios.length, 45); assert.equal(f.fecha, '2026-01-01'); assert.equal(ids.size, 60); assert.equal(new Set(f.servicios.map(s => s.id)).size, 45);
  for (const r of NUCLEOS) { const x = porCodigo.get(r[5]); assert(x && x[0] === r[0] && x[3] === r[3] && x[4] === r[4] && Math.abs(x[1] - r[1]) < .001 && Math.abs(x[2] - r[2]) < .001, r[0]); }
  const oficial = new Map(JSON.parse(fs.readFileSync(new URL('assets/renfe.json', D))).stations.map(s => ['st' + s[0], s])), lejos = [];
  for (const e of f.estaciones) {
    const n = porCodigo.get(e.pueblo), o = oficial.get(e.id); assert(n && o, e.nombre); assert.equal(e.lon, o[2]); assert.equal(e.lat, o[3]);
    const km = Math.hypot((e.lon - n[1]) * 111.3 * Math.cos(e.lat * Math.PI / 180), (e.lat - n[2]) * 111.2); if (km > 6) lejos.push(e.nombre); assert(e.satisfaccion >= 0 && e.satisfaccion <= 100);
  }
  assert.deepEqual(lejos, []);
  for (const s of f.servicios) { assert(s.paradas.length >= 2 && s.paradas.length === s.minutos.length && s.paradas.every(p => ids.has(p)), s.nombre); assert.equal(s.minutos[0], 0); for (let i = 1; i < s.minutos.length; i++) assert(s.minutos[i] > s.minutos[i - 1]); assert(s.km / s.minutos.at(-1) * 60 < 320, s.nombre + ' vuela'); }
  for (const e of f.estaciones) assert(f.servicios.some(s => s.paradas.includes(e.id)), e.nombre + ' sin tren');
  assert(f.viajerosMes > 1.5e7 && f.viajerosMes < 3e7);
});
prueba('ejemplo: treinta años de seis estrategias', () => {
  const fin = {};
  for (const k in ESTRATEGIAS) {
    for (const t of [0, 7, 60, 200, 359]) { const f = fotoEjemplo(t, { estrategia: k }); finitos({ ...f, pueblos: 0 }); assert(f.puntualidad > 40 && f.puntualidad < 99 && f.servicios.length > 20); for (const s of f.servicios) assert(s.paradas.every(p => f.estaciones.some(e => e.id === p))); fin[k] = f; }
    const a = fotoEjemplo(30, { estrategia: k }); let b = null; for (let t = 0; t <= 30; t++) b = fotoEjemplo(t, { estrategia: k, previa: b });
    assert.equal(b.caja, a.caja, k + ': mes a mes y de golpe'); assert.equal(b.puntualidad, a.puntualidad);
  }
  const trenes = f => f.servicios.filter(s => s.producto === 'Regional').reduce((t, s) => t + s.trenesDia, 0);
  assert(trenes(fin.pueblos) > 1.5 * trenes(fin.equilibrio) || trenes(fin.pueblos) > 150); assert(trenes(fin.abandono) < .2 * trenes(fin.equilibrio)); assert(fin.pueblos.estaciones.length > fin.abandono.estaciones.length + 15);
  assert(fin.pueblos.caja < fin.abandono.caja, 'coser el país cuesta dinero'); assert.equal(fotoEjemplo('2027-04').fecha, '2027-04-01'); assert.equal(fotoEjemplo(-3).fecha, '2026-01-01'); assert.equal(fotoEjemplo(undefined, null).servicios.length, 45);
});
prueba('ejemplo: las decisiones se notan', () => {
  const a = fotoEjemplo(24), b = fotoEjemplo(24, { politicas: { 'abono-gratis': 2 } }), d = { cerrar: [['st74217', 3]], abrir: [['st71204', '2026-05']], servicios: { 's-r-teruel': { trenesDia: 12 } } }, x = fotoEjemplo(24, d);
  assert(b.viajerosMes > a.viajerosMes * 1.02 && b.gastosMes > a.gastosMes + 5); assert(!x.estaciones.some(e => e.id === 'st74217') && x.estaciones.some(e => e.id === 'st71204')); assert.equal(x.servicios.find(s => s.id === 's-r-teruel').trenesDia, 12);
});

// ── ¿Hay una combinación que gane siempre? ──
function red(f, { solo = () => true, serv = () => ({}), punt, sat }) {
  const servicios = f.servicios.filter(solo).map(s => ({ ...s, ...serv(s) })), usa = new Set(servicios.flatMap(s => s.paradas));
  return { ...f, servicios, estaciones: f.estaciones.filter(e => usa.has(e.id)).map(e => ({ ...e, satisfaccion: sat ?? e.satisfaccion })), puntualidad: punt ?? f.puntualidad, gastosMes: undefined };
}
function redes() {
  const base = fotoEjemplo(5), pueblos = fotoEjemplo(65, { estrategia: 'pueblos' });
  return {
    base, rural: red(pueblos, { solo: s => s.producto === 'Regional' }),
    cercanias: red(base, { solo: s => s.producto === 'Cercanías', serv: () => ({ ocupacion: .88 }) }),
    velocidad: red(base, { solo: s => /AVE|AVLO|Avant/.test(s.producto), serv: () => ({ ocupacion: .84, puntualidad: 94 }), punt: 94 }),
    crisis: red(base, { punt: 74, sat: 42, serv: s => ({ puntualidad: s.puntualidad - 14, ocupacion: s.ocupacion * .7 }) }),
    excelente: red(base, { punt: 97, sat: 86, serv: () => ({ puntualidad: 97 }) }),
    vacia: red(base, { serv: s => ({ ocupacion: .35, viajerosMes: s.viajerosMes * .5 }) }),
    grande: fotoEjemplo(150, { estrategia: 'pueblos' }),
  };
}
function grande(ns, ne, pueblos) {
  const PR = ['AVE', 'Avant', 'Intercity', 'Regional', 'Cercanías', 'Mercancías'], ch = pueblos.filter((_, i) => i % Math.max(1, Math.floor(Math.min(9000, pueblos.length) / ne)) === 0).slice(0, ne);
  const estaciones = ch.map((r, i) => ({ id: 'e' + i, nombre: r[0], lon: r[1], lat: r[2], pueblo: i % 3 ? r[5] : undefined, nivel: r[3] > 1e5 ? 3 : r[3] > 3e4 ? 2 : 1, viajerosDia: Math.round(r[3] / 30), satisfaccion: 60 + i % 20 }));
  const servicios = Array.from({ length: ns }, (_, i) => { const p = Array.from({ length: 12 }, (_, k) => 'e' + Math.floor(azar(3, i, k) * estaciones.length)); return { id: 's' + i, nombre: 'Servicio ' + i, producto: PR[i % 6], paradas: p, minutos: p.map((_, k) => k * 14), trenesDia: 1 + i % 20, ocupacion: .3 + azar(3, i) * .6, puntualidad: 75 + i % 20, tarifa: 5 + i % 40, km: 60 + i % 500, viajerosMes: 5000 + i * 300, resultadoMes: 0 }; });
  return { fecha: '2026-03-01', semilla: 9, estaciones, servicios, puntualidad: 85, gastosMes: 900, pueblos };
}
// Lo que cada jugador persigue: [dinero en % del gasto, satisfacción, puntualidad, % en los pueblos, % de viajeros, miles de t de CO2].
const METAS = { caja: [1, .05, .05, .02, 0, 0], viajeros: [.15, 1, .25, .1, .1, 0], reloj: [.15, .2, 2, .05, 0, 0], pueblos: [.15, .15, .1, 1, .1, 0], crecer: [.15, .1, .1, .1, 1, 0], verde: [.25, .1, .1, .1, .1, 1], equilibrio: [.7, .45, .8, .3, .35, .02] };
function valor(a, c, w) {
  const e = efectos(a, c, [], { sinPueblos: true }), v = [(e.netoMes + e.ingresos * .7) * 1e6 / c.gastos * 100, e.satisfaccion, e.puntualidad, e.pueblos * 100 * Math.min(1.2, Math.max(.1, c.estP / 12)),
    100 * ((e.demanda['Cercanías'] - 1) * .4 + (e.demanda.Regional - 1) * .5 + (e.demanda['Larga distancia'] - 1) * .8 + (e.demanda['Mercancías'] - 1) * .2), e.co2Mes / 1000];
  return v.reduce((t, x, i) => t + x * w[i], 0);
}
// Subida con vecinos (cambiar de nivel, añadir, quitar y sustituir) desde varios arranques. No es exhaustiva: es la que haría un jugador muy terco.
function mejor(c, w, n, fija = null) {
  let gana = null;
  for (let r = 0; r < (fija ? 1 : 3); r++) {
    let a = { ...fija };
    if (r) for (let k = 0; k < n; k++) { const [id, l] = OPCIONES[Math.floor(azar(7, r, k) * OPCIONES.length)]; if (puntos({ ...a, [id]: l }) <= n) a[id] = l; }
    let u = valor(a, c, w);
    for (;;) {
      let m = null; const probar = b => { if (puntos(b) > n) return; const x = valor(b, c, w); if (x > u + 1e-6 && (!m || x > m[0])) m = [x, b]; };
      for (const [id, l] of OPCIONES) { if (a[id] === l || (fija && id in fija)) continue; probar({ ...a, [id]: l }); for (const q in a) if (q !== id && !(fija && q in fija)) { const b = { ...a, [id]: l }; delete b[q]; probar(b); } }
      for (const q in a) if (!(fija && q in fija)) { const b = { ...a }; delete b[q]; probar(b); }
      if (!m) break;
      [u, a] = m;
    }
    if (!gana || u > gana.u) gana = { u, a };
  }
  return gana;
}
if (!rapido) prueba('búsqueda: ninguna combinación gana siempre y ninguna política sobra', () => {
  const cs = Object.fromEntries(Object.entries(redes()).map(([k, f]) => [k, contexto(f)])), casos = [], N = 9;
  for (const k in cs) for (const m in METAS) casos.push({ k, m, ...mejor(cs[k], METAS[m], N) });
  const firma = a => Object.keys(a).sort().map(k => k + a[k]).join(' '), distintas = new Set(casos.map(x => firma(x.a)));
  if (tabla) for (const x of casos) console.log(`      ${x.k.padEnd(10)} ${x.m.padEnd(10)} ${x.u.toFixed(2).padStart(6)}  ${firma(x.a)}`);
  assert(distintas.size > casos.length * .6, `solo ${distintas.size} combinaciones distintas`);
  // 1. Ninguna de las ganadoras aguanta fuera de su sitio: en algún caso no llega a la mitad de lo posible.
  let universal = null;
  for (const { a } of casos) { let peor = Infinity, donde; for (const x of casos) { if (x.u < 1) continue; const q = valor(a, cs[x.k], METAS[x.m]) / x.u; if (q < peor) { peor = q; donde = x.k + '/' + x.m; } } if (!universal || peor > universal.peor) universal = { peor, donde, a }; }
  assert(universal.peor < .5, `«${firma(universal.a)}» vale para todo (${universal.peor.toFixed(2)})`);
  // 2. Con la misma meta (un poco de todo), cada red pide lo suyo.
  const eq = casos.filter(x => x.m === 'equilibrio'); assert(new Set(eq.map(x => firma(x.a))).size >= 7, 'la red no cambia la respuesta');
  let mejorEq = null; for (const { a } of eq) { const q = Math.min(...eq.map(x => valor(a, cs[x.k], METAS.equilibrio) / x.u)); if (!mejorEq || q > mejorEq.q) mejorEq = { q, a }; }
  assert(mejorEq.q < .8, `«${firma(mejorEq.a)}» sirve en cualquier red (${mejorEq.q.toFixed(2)})`);
  // 3. Ninguna política está en casi todas, y todas tienen su momento (o se quedan a un 7 % del óptimo).
  const uso = Object.fromEntries(POLITICAS.map(p => [p.id, casos.filter(x => p.id in x.a).length / casos.length])), masUsada = Object.entries(uso).sort((a, b) => b[1] - a[1]);
  assert(masUsada[0][1] <= .45, `${masUsada[0][0]} sale en el ${Math.round(masUsada[0][1] * 100)} %`);
  const sobran = [];
  for (const [id, x] of masUsada) if (!x) { const q = Math.max(...casos.filter(y => y.u >= 1.5).flatMap(y => POLITICAS.find(p => p.id === id).niveles.map((_, i) => mejor(cs[y.k], METAS[y.m], N, { [id]: i + 1 }).u / y.u))); if (q < .93) sobran.push(`${id} ${q.toFixed(2)}`); }
  assert.deepEqual(sobran, []);
  // 4. Más atención, más resultado, pero cada vez menos.
  const curva = [3, 6, 9, 12, 14].map(n => mejor(cs.base, METAS.equilibrio, n).u); for (let i = 1; i < curva.length; i++) assert(curva[i] >= curva[i - 1] - 1e-9);
  assert((curva[4] - curva[2]) / 5 < curva[0] / 3, 'los últimos puntos rinden menos que los primeros');
  // 5. Activarlo todo es mala idea en cualquier red.
  const todo = Object.fromEntries(POLITICAS.map(p => [p.id, p.niveles.length])); for (const k in cs) assert(valor(todo, cs[k], METAS.equilibrio) < 0, 'todo a la vez funciona en ' + k);
  console.log(`      ${casos.length} casos, ${distintas.size} combinaciones ganadoras distintas · la más universal se queda en ${universal.peor.toFixed(2)} (${universal.donde}) · con una sola meta, ${mejorEq.q.toFixed(2)}`);
  console.log(`      las más usadas: ${masUsada.slice(0, 6).map(([k, x]) => `${k} ${Math.round(x * 100)} %`).join(', ')} · curva de atención ${curva.map(x => x.toFixed(1)).join(' → ')}`);
});

if (tabla) {
  const c = contexto(fotoEjemplo(5));
  console.table(Object.fromEntries(OPCIONES.map(([id, n]) => { const r = efectos({ [id]: n }, c); return [`${id} ${n}`, { coste: r.costeMes, ingreso: r.ingresoMes, ayuda: r.ayudaMes, C: +((r.demanda['Cercanías'] - 1) * 100).toFixed(1), R: +((r.demanda.Regional - 1) * 100).toFixed(1), L: +((r.demanda['Larga distancia'] - 1) * 100).toFixed(1), M: +((r.demanda['Mercancías'] - 1) * 100).toFixed(1), sat: r.satisfaccion, pun: r.puntualidad, pue: +(r.pueblos * 100).toFixed(1), co2: r.co2Mes }]; })));
}
let fallos = 0;
for (const [nombre, fn] of pruebas) {
  const t = performance.now();
  try { fn(); console.log(`  ✓ ${nombre} (${(performance.now() - t).toFixed(0)} ms)`); } catch (e) { fallos++; console.log(`  ✗ ${nombre}\n      ${String(e.stack).split('\n').slice(0, 6).join('\n      ')}`); }
}
console.log(fallos ? `${fallos} de ${pruebas.length} pruebas fallan` : `${pruebas.length} pruebas, todo bien`);
process.exit(fallos ? 1 : 0);
