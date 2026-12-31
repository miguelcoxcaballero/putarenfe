// encargos-test.mjs — Prueba de dist/complementos/proposito/encargos.js
//
//   node tools/proposito/encargos-test.mjs            → comprueba y resume
//   node tools/proposito/encargos-test.mjs --ver      → además, imprime los encargos de una partida de diez años
//   node tools/proposito/encargos-test.mjs --ver 7    → …con otra semilla
//
// Juega partidas de diez años sobre la red de verdad (red-real.mjs) y sobre la de muestra (ejemplo.js) con un jugador
// que cumple gastando el dinero que tiene, uno que acepta todo y no hace nada y otro que no contesta jamás.
import assert from 'node:assert/strict';
import { azar } from '../../dist/complementos/proposito/azar.js';
import * as E from '../../dist/complementos/proposito/encargos.js';
import { pulso } from '../../dist/complementos/proposito/pulso.js';
import { fotoEjemplo } from '../../dist/complementos/proposito/ejemplo.js';
import { fotoReal, nomenclator } from './red-real.mjs';

const VER = process.argv.includes('--ver'), SEMILLA_VER = +process.argv[process.argv.indexOf('--ver') + 1] || 48213;
let pruebas = 0;
const prueba = (nombre, f) => { const t = performance.now(), r = f(); pruebas++; console.log(`✓ ${nombre}${r ? ` — ${r}` : ''} (${Math.round(performance.now() - t)} ms)`); };
const iso = n => `${Math.floor(n / 12)}-${String(n % 12 + 1).padStart(2, '0')}-01`, mes = t => +t.slice(0, 4) * 12 + +t.slice(5, 7) - 1;
const lim = (x, a, b) => Math.max(a, Math.min(b, x));
const km = (a, b, c, d) => { const r = Math.PI / 180, s = Math.sin((d - b) * r / 2), t = Math.sin((c - a) * r / 2); return 12742 * Math.asin(Math.sqrt(s * s + Math.cos(b * r) * Math.cos(d * r) * t * t)); };

// ------------------------------------------------------------------ una partida de mentira sobre una red de verdad

const PUEBLOS = nomenclator(), BASE = fotoReal({ fecha: '2022-01-01', minimo: 2 });
function partida(semilla, desde = '2022-01-01', { caja = 420, ingresos = 310, gastos = 300 } = {}) {
  const f = structuredClone({ ...BASE, pueblos: undefined }); f.pueblos = PUEBLOS;
  Object.assign(f, { semilla, fecha: desde, caja, ingresosMes: ingresos, gastosMes: gastos, inversionMes: 0, puntualidad: 88 });
  const paran = new Map();
  for (const s of f.servicios) {
    s.trenesDia = Math.max(1, Math.round(s.trenesDia));
    s.ocupacion = Math.round((0.28 + azar(semilla, 'o', s.id) * 0.7) * 100) / 100; s.puntualidad = Math.round(77 + azar(semilla, 'p', s.id) * 20); s.resultadoMes = Math.round((s.ocupacion - 0.5) * 60) / 10;
    for (const p of s.paradas) paran.set(p, (paran.get(p) ?? 0) + s.trenesDia);
  }
  for (const e of f.estaciones) { const n = paran.get(e.id) ?? 0; e.viajerosDia = Math.round(n * (30 + azar(semilla, 'v', e.id) * 500)); e.satisfaccion = Math.round(50 + azar(semilla, 's', e.id) * 35); e.nivel = lim(Math.round(Math.log10(1 + e.viajerosDia)) - 1, 1, 5); }
  f.servicios.push({ id: 'm1', nombre: 'Mercancías', producto: 'Mercancías', paradas: ['st04040', 'st71801'], minutos: [0, 330], trenesDia: 2, ocupacion: 0.8, puntualidad: 85 });
  f.material = fotoEjemplo(0).material.map(m => ({ ...m }));
  f.obras = fotoEjemplo(0).obras.map(o => ({ ...o, estado: 'proyecto', avance: 0 }));
  return f;
}
/** El mundo se mueve solo: la ocupación, la puntualidad y el dinero cambian cada mes. */
function pasaMes(f, n) {
  f.fecha = iso(n);
  let p = 0, w = 0;
  for (const s of f.servicios) { s.puntualidad = lim(s.puntualidad + (azar(f.semilla, n, 'dp', s.id) - 0.52) * 2, 70, 97); s.ocupacion = lim(s.ocupacion + (azar(f.semilla, n, 'do', s.id) - 0.48) * 0.03, 0.1, 1); p += s.puntualidad * s.trenesDia; w += s.trenesDia; }
  f.puntualidad = Math.round(p / w * 10) / 10;
  f.gastosMes = Math.round((f.ingresosMes - 12 + azar(f.semilla, n, 'g') * 40 - 14) * 10) / 10;
  f.caja += f.ingresosMes - f.gastosMes - f.inversionMes;
  for (const o of f.obras) if (o.estado === 'obra') { o.avance = Math.min(1, o.avance + 0.05); if (o.avance >= 1) o.estado = 'abierta'; else o.fin = iso(n + Math.ceil((1 - o.avance) / 0.05)).slice(0, 7); }
}

// ------------------------------------------------------------------ el jugador que cumple

const cerca = (f, s) => f.estaciones.filter(e => km(s[1], s[2], e.lon, e.lat) <= s[3]);
const casa = (s, prod) => { const g = { Avant: 'Regional', AVE: 'Larga distancia', AVLO: 'Larga distancia', Intercity: 'Larga distancia' }[s.producto] ?? s.producto; return prod ? g === prod || s.producto === prod : s.producto !== 'Mercancías'; };
const paran = (f, ids, prod) => f.servicios.filter(s => casa(s, prod) && s.paradas.some(p => ids.has(p)));
let serie = 0;
/** Hace lo que pide el objetivo, y nada más. Devuelve los M€ que se gasta según el propio encargo. */
function cumple(f, g, pr) {
  const nuevo = (paradas, minutos, producto, trenesDia) => f.servicios.push({ id: 'n' + ++serie, nombre: 'Nuevo', producto, paradas, minutos, trenesDia, ocupacion: 0.55, puntualidad: 92 });
  const punt = l => { for (const s of l) s.puntualidad = Math.max(s.puntualidad, Math.min(99, g.n + 1.5)); };
  switch (g.t) {
    case 'servicio': {
      const A = new Set(cerca(f, g.a).map(e => e.id)), B = new Set(cerca(f, g.b).map(e => e.id)), l = paran(f, A, g.prod).filter(s => s.paradas.some(p => B.has(p)));
      const t = s => { let m = Infinity; s.paradas.forEach((p, i) => { if (A.has(p)) s.paradas.forEach((q, j) => { if (B.has(q) && i !== j) m = Math.min(m, Math.abs(s.minutos[i] - s.minutos[j])); }); }); return m; };
      const vale = l.filter(s => !g.max || t(s) < g.max), falta = g.n - vale.reduce((n, s) => n + s.trenesDia, 0);
      if (falta <= 0) return;
      // Si ya hay un tren que valga, se repite; si no, un directo en el tiempo que la red permite, que es el que el encargo dice que se puede hacer.
      if (vale.length) vale[0].trenesDia += falta;
      else { const m = Math.min(tiempoRed(f, A, B), ...l.map(t)); assert.ok(Number.isFinite(m), `sin camino: ${g.a[0]}–${g.b[0]}`); assert.ok(!g.max || m < g.max, `tiempo imposible: ${g.a[0]}–${g.b[0]} en ${g.max}, la red da ${m}`); assert.ok(!g.antes || 405 + m <= g.antes); nuevo([[...A][0], [...B][0]], [0, m], g.prod ?? 'Regional', falta); }
      return;
    }
    case 'parada': {
      let e = cerca(f, g.en);
      if (!e.length) { e = [{ id: 'e' + ++serie, nombre: g.en[0], lon: g.en[1], lat: g.en[2], nivel: 1, viajerosDia: 50, satisfaccion: 70 }]; f.estaciones.push(e[0]); }
      const ids = new Set(e.map(x => x.id)), l = paran(f, ids, g.prod), falta = g.n - l.reduce((n, s) => n + s.trenesDia, 0);
      if (falta > 0) nuevo([e[0].id, f.estaciones.find(x => !ids.has(x.id) && km(x.lon, x.lat, g.en[1], g.en[2]) < 60)?.id ?? f.estaciones[0].id], [0, 40], g.prod ?? 'Regional', falta);
      return;
    }
    case 'puntualidad': {
      const A = g.a && new Set(cerca(f, g.a).map(e => e.id)), B = g.b && new Set(cerca(f, g.b).map(e => e.id)), en = g.en && new Set(cerca(f, g.en).map(e => e.id));
      punt(A ? paran(f, A, g.prod).filter(s => s.paradas.some(p => B.has(p))) : en ? paran(f, en, g.prod) : f.servicios.filter(s => casa(s, g.prod)));
      if (!A && !en && !g.prod) f.puntualidad = Math.max(f.puntualidad, g.n + 1);
      return;
    }
    case 'ocupacion': case 'llenar': {
      const A = new Set(cerca(f, g.a).map(e => e.id)), B = new Set(cerca(f, g.b).map(e => e.id));
      for (const s of paran(f, A, g.prod).filter(s => s.paradas.some(p => B.has(p)))) if (g.t === 'llenar') s.ocupacion = Math.max(s.ocupacion, g.min + 0.02); else if (s.ocupacion > g.max - 0.01) { s.trenesDia = Math.ceil(s.trenesDia * s.ocupacion / (g.max - 0.02)); s.ocupacion = g.max - 0.02; }
      return;
    }
    case 'satisfaccion': for (const e of cerca(f, g.en)) e.satisfaccion = Math.max(e.satisfaccion, g.n + 1); return;
    case 'nivel': { const e = cerca(f, g.en).sort((a, b) => b.nivel - a.nivel)[0]; e.nivel = Math.max(e.nivel, g.n); return; }
    case 'material': for (const m of f.material) if (!g.modelo || m.modelo === g.modelo) m.estado = Math.max(m.estado, g.n + 1); return;
    case 'red': { const l = f.servicios.filter(s => casa(s, g.prod)), falta = g.n - l.reduce((n, s) => n + s.trenesDia, 0); if (falta > 0) l[0].trenesDia += falta; return; }
    case 'cuentas': f.gastosMes = Math.min(f.gastosMes, f.ingresosMes - 1); return;
    case 'pais': pr.pais.conTren = Math.max(pr.pais.conTren, g.n + 0.002); return;
    case 'obra': {
      if (g.id) { const o = f.obras.find(o => o.id === g.id); return void o; }                       // ya está en marcha: solo hay que dejarla acabar
      const l = g.lugares.map(s => cerca(f, s)[0]?.id).filter(Boolean), o = { id: 'o' + ++serie, nombre: g.lugares.map(s => s[0]).join('–'), tipo: g.tipo ?? 'nueva', estado: (g.hasta ?? 'obra'), avance: 0.05, km: 60, paradas: l };
      f.obras.push(o); return;
    }
    default: assert.fail('objetivo desconocido: ' + g.t);
  }
}
/** Camino más corto sobre los servicios, calculado aquí aparte para no fiarse del que hace el módulo. */
function tiempoRed(f, A, B) {
  const d = new Map([...A].map(id => [id, 0])), aristas = [];
  for (const s of f.servicios) for (let i = 1; i < s.paradas.length; i++) { const m = Math.abs(s.minutos[i] - s.minutos[i - 1]); if (m > 0) aristas.push([s.paradas[i - 1], s.paradas[i], m]); }
  for (const o of f.obras ?? []) if (o.estado === 'abierta') for (let i = 1; i < o.paradas.length; i++) { const a = f.estaciones.find(e => e.id === o.paradas[i - 1]), b = f.estaciones.find(e => e.id === o.paradas[i]); if (a && b) aristas.push([a.id, b.id, km(a.lon, a.lat, b.lon, b.lat) * 1.1 / (o.tipo === 'nueva' ? 190 : 95) * 60]); }
  for (let cambia = true; cambia;) { cambia = false; for (const [a, b, m] of aristas) for (const [x, z] of [[a, b], [b, a]]) if (d.has(x) && d.get(x) + m < (d.get(z) ?? Infinity) - 1e-9) { d.set(z, d.get(x) + m); cambia = true; } }
  return Math.min(...[...B].map(id => d.get(id) ?? Infinity));
}

// ------------------------------------------------------------------ comprobaciones de cada encargo

const PROHIBIDO = /[Rr][Ee][Nn][Ff][Ee]|undefined|\bNaN\b|\[object|Infinity|\bnull\b|[{}$#]|\s{2}|\s[,.;:](?!\.)|[.,;:][.,;]|(?<!\p{L})(?:de|a) el(?!\p{L})| y [ií](?![aeou])| y hi(?!e)|\bun 1 |\b1 (trenes|puntos|meses|viajeros)\b/u;
function revisa(enc) {
  const textos = [enc.titulo, enc.texto, enc.pide.quien, enc.donde, enc.objetivo.texto, enc.premio, enc.siFalla, ...enc.opciones.flatMap(o => [o.texto, o.detalle, o.premio, o.siFalla, o.objetivo ?? ''])];
  for (const t of textos) { assert.equal(typeof t, 'string'); const m = t.match(PROHIBIDO); assert.ok(!m, `texto raro «${m?.[0]}» en ${enc.id}: ${t}`); }
  assert.ok(enc.titulo && enc.texto && enc.objetivo.texto && enc.pide.quien && enc.donde, enc.id);
  assert.ok(E.AVATARES[enc.pide.avatar], `avatar ${enc.pide.avatar}`);
  assert.ok(enc.opciones.length >= 2 && enc.opciones.length <= 3, `${enc.id}: ${enc.opciones.length} opciones`);
  assert.equal(new Set(enc.opciones.map(o => o.id)).size, enc.opciones.length); assert.equal(new Set(enc.opciones.map(o => o.detalle)).size, enc.opciones.length);
  assert.ok(enc.opciones.some(o => o.objetivo && o.plazo && o.premio && o.siFalla), enc.id);
  const [lon, lat] = enc.lugar; assert.ok(lon > -18.5 && lon < 4.6 && lat > 27.5 && lat < 44, `${enc.id}: fuera de España`);
  if (enc.ruta) assert.equal(enc.ruta.flat().filter(Number.isFinite).length, 4);
  assert.ok(enc.objetivo.progreso >= 0 && enc.objetivo.progreso <= 1 && Number.isFinite(enc.objetivo.meta), `${enc.id}: marcador`);
  assert.ok(mes(enc.hasta) > mes(enc.desde)); assert.ok(!Object.keys(enc).some(k => k[0] === '_'));
}
function revisaEfectos(e) {
  assert.deepEqual(Object.keys(e).sort(), Object.keys(E.NEUTRO()).sort());
  for (const k in e.demanda) assert.ok(e.demanda[k] >= 0.9 && e.demanda[k] <= 1.15); for (const k in e.demandaPueblo) assert.ok(/^\d{11}$/.test(k) && e.demandaPueblo[k] >= 0.85 && e.demandaPueblo[k] <= 1.25);
  for (const k of ['costeOperacion', 'satisfaccion', 'subvencionMes', 'ingresoUnico']) assert.ok(Number.isFinite(e[k]));
}

/** Juega `meses` meses. modo: 'cumple' | 'vago' (acepta y no hace nada) | 'mudo' (no contesta) | 'varia' (rechaza a veces). */
function juega(semilla, meses, { modo = 'cumple', foto, desde = '2022-01-01', ver = false, pulsoCada = 12, alCerrar } = {}) {
  let f = foto ? foto(mes(desde), null) : partida(semilla, desde), pr = null;
  const estado = { semilla }, reg = { todos: [], trim: new Map(), cumplidos: [], vencidos: [], ms: [], maxAbiertos: 0, dinero: 0, estado, vacios: 0 }, n0 = mes(desde), pend = [];
  for (let k = 0; k < meses; k++) {
    const n = n0 + k; if (foto) f = foto(n, f); else pasaMes(f, n);
    if (k % pulsoCada === 0 || !pr) pr = pulso(estado, f);
    // el jugador trabaja a mitad de cada encargo, no el primer día
    for (const p of pend) if (n >= p.cuando) { if (!p.hecho || ['puntualidad', 'cuentas', 'ocupacion', 'llenar', 'satisfaccion'].includes(p.g.t)) cumple(f, p.g, pr); p.hecho = true; }
    const t = performance.now(), r = E.evaluar(estado, f, pr), q = E.proponer(estado, f, pr); reg.ms.push(performance.now() - t);
    revisaEfectos(r.efectos); for (const a of [...r.avisos, ...q.avisos]) { assert.equal(a.tipo, 'encargo'); assert.ok(a.peso >= 0 && a.peso <= 3 && a.titulo && a.texto && a.lugar.length === 2); const mal = (a.titulo + '. ' + a.texto).match(PROHIBIDO); assert.ok(!mal, `«${mal?.[0]}» en: ${a.titulo} — ${a.texto}`); }
    reg.dinero += r.efectos.ingresoUnico; f.caja += r.efectos.ingresoUnico;
    for (const c of r.cumplidos) { reg.cumplidos.push(c); pend.splice(pend.findIndex(p => p.id === c.id), pend.some(p => p.id === c.id) ? 1 : 0); }
    for (const v of r.vencidos) reg.vencidos.push(v);
    const tr = Math.floor((n + 1) / 3); reg.trim.set(tr, (reg.trim.get(tr) ?? 0) + q.nuevos.length);
    const ab = E.abiertos(estado); assert.ok(ab.length <= 3, 'más de tres abiertos'); ab.forEach(revisa); reg.maxAbiertos = Math.max(reg.maxAbiertos, ab.length); if (!ab.length) reg.vacios++;
    for (const enc of q.nuevos) {
      reg.todos.push(enc);
      if (ver) { console.log(`\n── ${iso(n + 1).slice(0, 7)} · ${enc.origen} · ${enc.id} · ${enc.donde} (hasta ${enc.hasta.slice(0, 7)})\n   ${enc.titulo.toUpperCase()}\n   ${enc.pide.quien}: ${enc.texto}`); for (const o of enc.opciones) console.log(`   [${o.texto}] ${o.detalle}${o.coste ? ` (≈${o.coste} M€)` : ''}`); }
    }
    if (modo !== 'mudo') for (const enc of ab) if (enc.fase === 'oferta') {
      const con = enc.opciones.filter(o => o.objetivo), sinMeta = enc.opciones.filter(o => !o.objetivo);
      const o = modo === 'varia' && sinMeta.length && azar(semilla, 'r', enc.id) < 0.4 ? sinMeta[0] : con[Math.floor(azar(semilla, 'op', enc.id) * con.length)];
      const caja = f.caja, x = E.resolver(estado, enc.id, o.id); assert.ok(x.ok, x.motivo);
      if (modo === 'cumple' && o.objetivo) {
        assert.ok(o.coste <= caja * 0.7 + Math.max(0, 0.5 * (f.ingresosMes - f.gastosMes)) * 24 + 1, `${enc.id}: cuesta ${o.coste} y hay ${caja}`);
        const g = structuredClone(estado.encargos.abiertos.find(a => a.id === enc.id)._o[o.id].g); f.caja -= o.coste;
        pend.push({ id: enc.id, g, cuando: g.f1 ? mes(g.f1) : n + 2 });
        if (g.t === 'obra' && g.id) f.obras.find(o => o.id === g.id).estado = 'obra';
      }
      if (ver) console.log(`   → elige «${o.texto}»`);
    }
    if (ver) for (const a of r.avisos) console.log(`   ${iso(n + 1).slice(0, 7)} · ${a.titulo} — ${a.texto}`);
    alCerrar?.(n, estado, f, pr);
  }
  return reg;
}
const plantillaDe = enc => (enc.origen === 'historico' ? 'h' : enc.id.replace(/^r-/, '').replace(/-[^-]+$/, ''));

// ------------------------------------------------------------------ pruebas

prueba('catálogo', () => {
  assert.ok(E.HISTORICOS.length >= 34); assert.ok(E.PLANTILLAS.length >= 26);
  assert.equal(new Set(E.HISTORICOS.map(h => h.id)).size, E.HISTORICOS.length); assert.equal(new Set(E.PLANTILLAS.map(p => p.id)).size, E.PLANTILLAS.length);
  assert.equal(new Set(E.HISTORICOS.map(h => h.titulo)).size, E.HISTORICOS.length);
  for (const h of E.HISTORICOS) {
    assert.ok(mes(h.desde) <= mes(h.hasta), h.id); assert.ok(h.opciones.length >= 2 && h.opciones.length <= 3, h.id); assert.ok(h.opciones.filter(o => o.g).length >= 1, h.id); assert.ok(E.AVATARES[h.avatar], h.id);
    const t = [h.titulo, h.quien, typeof h.texto === 'function' ? h.texto({ ya: () => true }) + h.texto({ ya: () => false }) : h.texto, h.ok ?? '', ...h.opciones.flatMap(o => [o.texto, o.nota])].join(' '); assert.ok(!/renfe/i.test(t), h.id);
    for (const o of h.opciones) { assert.ok(o.texto && o.nota, `${h.id}/${o.id}`); if (o.g) { assert.ok(o.meses > 0 && o.premio && o.falla, `${h.id}/${o.id}`); if (o.ya?.c > 0) assert.ok(-(o.falla.c ?? 0) >= o.ya.c, `${h.id}/${o.id}: el adelanto no se devuelve`); if (o.g.f1) assert.ok(mes(o.g.f1) - mes(h.hasta) >= 2, `${h.id}/${o.id}: puede salir sin tiempo`); } }
  }
  return `${E.HISTORICOS.length} históricos y ${E.PLANTILLAS.length} plantillas`;
});

const SEMILLAS = [48213, 7, 2027];
const vistos = new Set(), plantillas = new Set();
for (const s of SEMILLAS) prueba(`diez años cumpliendo, semilla ${s}`, () => {
  const r = juega(s, 120, { ver: VER && s === SEMILLA_VER }), hist = r.todos.filter(e => e.origen === 'historico');
  assert.equal(new Set(r.todos.map(e => e.id)).size, r.todos.length, 'identificadores repetidos');
  assert.equal(new Set(r.todos.map(e => e.titulo + '|' + e.donde + '|' + e.texto)).size, r.todos.length, 'encargos repetidos');
  for (const [t, n] of r.trim) assert.ok(n <= 2, `trimestre ${t}: ${n} nuevos`);
  const llenos = [...r.trim.values()].filter(n => n > 0).length; assert.ok(llenos >= r.trim.size * 0.85, `${llenos} de ${r.trim.size} trimestres con algo nuevo`);
  assert.deepEqual(r.vencidos.map(v => `${v.id}: ${v.objetivo.texto} (${v.objetivo.valor} de ${v.objetivo.meta})`), [], 'incumplimientos de quien lo ha hecho todo');
  const red = r.todos.filter(e => e.origen === 'red').map(plantillaDe); red.forEach(p => plantillas.add(p)); hist.forEach(h => vistos.add(h.id));
  const maximo = Math.max(...[...new Set(red)].map(p => red.filter(x => x === p).length));
  assert.ok(new Set(red).size >= Math.min(16, red.length * 0.7), `poca variedad: ${new Set(red).size} plantillas en ${red.length}`); assert.ok(maximo <= 3, 'una plantilla sale demasiado');
  assert.ok(hist.length >= 20 && red.length >= 15, `${hist.length} históricos y ${red.length} de la red`);
  const kb = JSON.stringify(r.estado.encargos).length / 1024; assert.ok(kb < 25, `${kb} KB`);
  return `${r.todos.length} encargos (${hist.length} de la historia, ${red.length} de ${new Set(red).size} plantillas), ${r.cumplidos.length} cumplidos, ${kb.toFixed(1)} KB, media ${(r.ms.reduce((a, b) => a + b) / r.ms.length).toFixed(1)} ms, peor ${Math.max(...r.ms.slice(1)).toFixed(1)} ms`;
});

prueba('no hacer nada tiene consecuencias, pero no hunde', () => {
  const r = juega(5, 120, { modo: 'vago' }); assert.ok(r.vencidos.length > 10); assert.ok(r.cumplidos.length < r.vencidos.length); assert.ok(r.dinero > -400, `${r.dinero} M€`);
  return `${r.vencidos.length} vencidos, ${r.cumplidos.length} cumplidos de rebote, ${Math.round(r.dinero)} M€ en diez años`;
});
prueba('no contestar es gratis', () => {
  const r = juega(5, 120, { modo: 'mudo' }), c = E.cuenta(r.estado); assert.equal(r.vencidos.length, 0); assert.ok(r.dinero >= 0); assert.ok(c.caducados > 20);
  assert.equal(E.historial(r.estado).length, Object.values(c).reduce((a, b) => a + b)); return `${c.caducados} caducados`;
});
prueba('red de muestra, diez años desde 2026', () => {
  const e = E.HISTORICOS.length, r = juega(11, 120, { modo: 'varia', desde: '2026-01-01', foto: (n, previa) => fotoEjemplo(n - mes('2026-01-01'), previa ? { previa, semilla: 11 } : { semilla: 11 }), pulsoCada: 1 });
  assert.ok(r.todos.length >= 25, `${r.todos.length} de ${e}`); return `${r.todos.length} encargos, media ${(r.ms.reduce((a, b) => a + b) / r.ms.length).toFixed(1)} ms`;
});

prueba('mismo estado y misma foto, mismo resultado', () => {
  const a = juega(99, 40), b = juega(99, 40); assert.equal(JSON.stringify(a.todos), JSON.stringify(b.todos)); assert.equal(JSON.stringify(a.estado.encargos), JSON.stringify(b.estado.encargos));
  const c = juega(100, 40); assert.notEqual(JSON.stringify(a.todos), JSON.stringify(c.todos));
});
prueba('guardar y cargar cada mes no cambia nada; repetir el mes, tampoco', () => {
  const f = partida(3), g = partida(3), a = { semilla: 3 }; let b = { semilla: 3 }, pagos = 0;
  for (let n = mes('2022-01-01'), k = 0; k < 48; k++, n++) {
    pasaMes(f, n); pasaMes(g, n);
    const x = E.evaluar(a, f), xx = E.evaluar(a, f); assert.equal(xx.efectos.ingresoUnico, 0); assert.deepEqual({ ...xx.efectos, ingresoUnico: x.efectos.ingresoUnico }, x.efectos); assert.equal(xx.cumplidos.length + xx.vencidos.length + xx.avisos.length, 0);
    pagos += x.efectos.ingresoUnico; const p = E.proponer(a, f); assert.equal(E.proponer(a, f).nuevos.length, 0);
    b = JSON.parse(JSON.stringify(b)); const w = E.evaluar(b, g), v = E.proponer(b, g); assert.deepEqual(w, x); assert.deepEqual(v, p);
    for (const [e, z] of [[a, E.abiertos(a)], [b, E.abiertos(b)]]) for (const enc of z) if (enc.fase === 'oferta') E.resolver(e, enc.id, enc.opciones[enc.opciones.length - 1].id);
  }
  assert.equal(JSON.stringify(a), JSON.stringify(b)); assert.ok(pagos !== 0);
});
prueba('resolver: renuncias, ids falsos y opciones falsas', () => {
  const f = partida(48213), e = { semilla: 48213 }; pasaMes(f, mes('2022-01-01')); E.evaluar(e, f); E.proponer(e, f);
  const [enc] = E.abiertos(e); assert.ok(enc); assert.equal(E.resolver(e, 'no-existe', 'x').ok, false); assert.equal(E.resolver(e, enc.id, 'no-existe').ok, false);
  const o = enc.opciones.find(o => o.objetivo), r = E.resolver(e, enc.id, o.id); assert.ok(r.ok); assert.equal(r.encargo.fase, 'curso'); assert.equal(r.encargo.elegida, o.id); revisa(r.encargo);
  assert.equal(E.resolver(e, enc.id, o.id).ok, false); const d = E.resolver(e, enc.id, 'renunciar'); assert.ok(d.ok); assert.equal(E.abiertos(e).length, 0); assert.equal(E.historial(e)[0].resultado, 'vencido');
  pasaMes(f, mes('2022-02-01')); const x = E.evaluar(e, f); assert.ok(x.efectos.satisfaccion < 0 || x.efectos.ingresoUnico < 0 || x.efectos.demanda['Larga distancia'] < 1, 'la renuncia se paga al mes siguiente');
});
prueba('fotos vacías, rotas o mínimas', () => {
  for (const f of [undefined, null, {}, { fecha: '2026-03-01' }, { fecha: '2026-03-01', semilla: 1, estaciones: [], servicios: [], obras: [], material: [], pueblos: [] }, { fecha: 'ayer' }, { fecha: '2026-03-01', estaciones: [null, {}], servicios: [null, {}, { paradas: ['x'], trenesDia: 1 }], obras: [null], material: [null], pueblos: [null, [], ['x']] }]) {
    const e = {}; for (let i = 0; i < 4; i++) { const r = E.evaluar(e, f, null), q = E.proponer(e, f, undefined); revisaEfectos(r.efectos); assert.equal(q.nuevos.length, 0); if (f?.fecha?.length > 5) f.fecha = iso(mes(f.fecha) + 1); }
    assert.deepEqual(E.abiertos(e), []); assert.deepEqual(E.historial(e), []);
  }
  assert.deepEqual(E.abiertos(undefined), []); assert.deepEqual(E.historial(null), []); assert.equal(E.cuenta({}).cumplidos, 0);
});
prueba('un solo servicio', () => {
  const f = { semilla: 4, caja: 60, ingresosMes: 3, gastosMes: 2.9, puntualidad: 85, estaciones: [{ id: 'a', nombre: 'Madrid-Puerta de Atocha', lon: -3.69, lat: 40.406, nivel: 1, viajerosDia: 900, satisfaccion: 60 }, { id: 'b', nombre: 'Toledo', lon: -4.011, lat: 39.862, nivel: 1, viajerosDia: 800, satisfaccion: 55 }],
    servicios: [{ id: 's', nombre: 'Avant', producto: 'Avant', paradas: ['a', 'b'], minutos: [0, 33], trenesDia: 6, ocupacion: 0.9, puntualidad: 80 }], pueblos: PUEBLOS };
  const e = {}; let n = 0; for (let m = mes('2026-01-01'); m < mes('2030-01-01'); m++) { f.fecha = iso(m); E.evaluar(e, f); n += E.proponer(e, f).nuevos.length; E.abiertos(e).forEach(revisa); }
  assert.ok(n >= 2); return `${n} encargos en cuatro años`;
});
prueba('sin dinero no se pide nada que lo cueste', () => {
  const f = partida(8, '2023-01-01', { caja: 4, ingresos: 200, gastos: 204 }), e = {}; let n = 0;
  for (let m = mes('2023-01-01'); m < mes('2026-01-01'); m++) { f.fecha = iso(m); f.caja = 4; f.gastosMes = 204; E.evaluar(e, f); for (const x of E.proponer(e, f).nuevos) { n++; for (const o of x.opciones) assert.ok(o.coste <= 3, `${x.id}/${o.id}: ${o.coste} M€`); } }
  return `${n} encargos, todos baratos`;
});
prueba('partidas guardadas viejas o rotas', () => {
  const f = partida(6), bueno = juega(6, 20).estado.encargos;
  for (const x of [undefined, null, 5, 'x', [], {}, { v: 0 }, { abiertos: 'no' }, { abiertos: [null, {}, { id: 'z', opciones: [] }], hechos: [1, null], cuenta: null, vivos: [null], pend: [null], sitios: {} }, { ...bueno, cuenta: {} }, { ...bueno, abiertos: bueno.abiertos.map(a => ({ ...a, _o: undefined })) }]) {
    const e = { encargos: structuredClone(x) }; f.fecha = '2023-12-01'; const r = E.evaluar(e, f); revisaEfectos(r.efectos); E.proponer(e, f); E.abiertos(e).forEach(revisa); E.historial(e); JSON.stringify(e);
  }
});
prueba('la historia aparece en su sitio y en su fecha', () => {
  const sale = (desde, hasta) => { const s = new Set(); for (let k = 0; k < 12; k++) { const e = {}, f = partida(k, desde); for (let m = mes(desde); m < mes(hasta); m++) { f.fecha = iso(m); E.evaluar(e, f); for (const x of E.proponer(e, f).nuevos) if (x.origen === 'historico') s.add(x.id.slice(2)); } } return s; };
  const p = sale('2023-09-01', '2024-03-01'); assert.ok(p.has('pajares')); assert.ok(!p.has('imagen'));
  assert.ok(sale('2024-10-01', '2025-04-01').has('dana')); assert.ok(sale('2026-09-01', '2027-02-01').has('imagen'));
});
prueba('todas las plantillas y todos los históricos llegan a salir', () => {
  // Uno a uno, con la red de verdad: lo que no se pueda ofrecer nunca es letra muerta.
  const faltan = [];
  for (const h of E.HISTORICOS) {
    let ok = false;
    for (let m = mes(h.desde); m <= mes(h.hasta) && !ok; m++) { const f = partida(1, iso(m - 1)), e = {}; E.evaluar(e, f); e.encargos.hechos = E.HISTORICOS.filter(x => x !== h).map(x => [x.id, 0, 0, 'k']); e.encargos.ult = 'red'; for (let s = 0; s < 4 && !ok; s++) { f.semilla = s * 31 + m; e.encargos.prop = null; e.encargos.trim = null; e.encargos.abiertos = []; ok = E.proponer(e, f).nuevos.some(x => x.id === 'h-' + h.id); } }
    if (!ok) faltan.push(h.id);
  }
  const pr = pulso({}, { ...partida(1), fecha: '2025-01-01' }); let casos = 0;
  for (const p of E.PLANTILLAS) {
    let ok = false;
    for (let k = 0; k < 120 && !ok; k++) {
      const f = partida(k, iso(mes('2025-01-01') + k)); f.ingresosMes = 310; f.gastosMes = k % 2 ? 316 : 300; f.obras.push({ id: 'w', nombre: 'Línea de prueba', tipo: 'nueva', estado: 'abierta', avance: 1, km: 40, paradas: ['st82100', 'st74200'] }, { id: 'w2', nombre: 'Variante de prueba', tipo: 'nueva', estado: 'obra', avance: 0.6, km: 40, paradas: ['st82100', 'st74200'], fin: iso(mes(f.fecha) + 9).slice(0, 7) });
      const e = { encargos: { hechos: [...E.HISTORICOS.map(x => [x.id, 0, 0, 'k']), ...E.PLANTILLAS.filter(x => x !== p).map(x => [x.id, 'zz', mes(f.fecha), 'k', 'x'])] } };
      const [x] = E.proponer(e, f, pr).nuevos; if (x) { ok = true; casos++; revisa(x); if (VER) console.log(`   ${p.id}: ${x.titulo} — ${x.texto}`); }
    }
    if (!ok) faltan.push(p.id);
  }
  assert.deepEqual(faltan, []); return `${E.HISTORICOS.length} + ${casos}; en las tres partidas de diez años salieron ${vistos.size} y ${plantillas.size}`;
});
prueba('rendimiento: red entera y 37.497 núcleos', () => {
  const f = { ...fotoReal({ fecha: '2025-01-01' }), caja: 500, ingresosMes: 300, gastosMes: 290 }, pr = pulso({}, f), e = {}, t = [];
  for (let k = 0; k < 60; k++) { f.fecha = iso(mes('2025-01-01') + k); const a = performance.now(); E.evaluar(e, f, pr); E.proponer(e, f, pr); t.push(performance.now() - a); for (const x of E.abiertos(e)) if (x.fase === 'oferta') E.resolver(e, x.id, x.opciones.find(o => o.objetivo).id); }
  const resto = t.slice(1).sort((a, b) => a - b); return `${f.servicios.length} servicios: primera ${t[0].toFixed(0)} ms, mediana ${resto[resto.length >> 1].toFixed(1)}, percentil 95 ${resto[Math.floor(resto.length * 0.95)].toFixed(1)}, peor ${resto.at(-1).toFixed(1)}`;
});
prueba('400 servicios y 9.000 núcleos', () => {
  const f = { ...partida(2), pueblos: PUEBLOS.slice(0, 9000) }; f.servicios = f.servicios.slice(0, 400); const e = {}, t = [];
  for (let k = 0; k < 60; k++) { f.fecha = iso(mes('2022-01-01') + k); const a = performance.now(); E.evaluar(e, f); E.proponer(e, f); t.push(performance.now() - a); }
  const r = t.slice(1).sort((a, b) => a - b); return `primera ${t[0].toFixed(0)} ms, mediana ${r[r.length >> 1].toFixed(1)}, peor ${r.at(-1).toFixed(1)}`;
});
prueba('treinta años de partida guardada', () => {
  const r = juega(31, 360, { modo: 'varia' }), kb = JSON.stringify(r.estado.encargos).length / 1024; assert.ok(kb < 25, `${kb} KB`); return `${r.todos.length} encargos, ${kb.toFixed(1)} KB`;
});

console.log(`\n${pruebas} pruebas superadas.`);
