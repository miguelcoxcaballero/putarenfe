import assert from 'node:assert/strict';
import {existsSync, readdirSync, readFileSync} from 'node:fs';
import * as V from './dist/complementos/estacion-viva/index.js';

const ANUAL = millones => millones * 1e6 / 365;
// Viajeros de larga y media distancia en 2024 (Anuario del Ferrocarril 2026). Salidas, andenes y
// controles son aproximados: sirven para comprobar órdenes de magnitud, no para citarlos.
const REALES = {
  atocha: {nombre: 'Atocha', tipo: 'av', viajerosDia: ANUAL(23.42 + 3.28), salidasDia: 190, andenes: 8, controles: 9, locales: 55, nivel: 3, precioSuelo: 4100},
  sants: {nombre: 'Sants', tipo: 'mixta', viajerosDia: ANUAL(48), salidasDia: 480, andenes: 7, controles: 7, locales: 50, nivel: 3, tornos: 40, precioSuelo: 3900},
  santaJusta: {nombre: 'Santa Justa', tipo: 'av', viajerosDia: ANUAL(5.19 + 4.64), salidasDia: 110, andenes: 6, controles: 4, locales: 28, nivel: 3, precioSuelo: 2100},
  cordoba: {nombre: 'Córdoba', tipo: 'av', viajerosDia: ANUAL(2.85 + 2.71), salidasDia: 100, andenes: 4, controles: 2, locales: 8, nivel: 2, precioSuelo: 1700},
  cercanias: {nombre: 'Cercanías', tipo: 'cercanias', viajerosDia: 18000, salidasDia: 180, andenes: 2, controles: 0, locales: 3, nivel: 1, precioSuelo: 2600},
  regional: {nombre: 'Regional', tipo: 'regional', viajerosDia: 3000, salidasDia: 26, andenes: 2, controles: 0, locales: 2, nivel: 1, precioSuelo: 1200},
  pequena: {nombre: 'Pequeña', tipo: 'regional', viajerosDia: 220, salidasDia: 8, andenes: 2, controles: 0, locales: 1, nivel: 0, precioSuelo: 900},
  apeadero: {nombre: 'Apeadero', tipo: 'apeadero', viajerosDia: 20, salidasDia: 4, andenes: 1, controles: 0, locales: 0, nivel: 0, precioSuelo: 500}
};
const congelar = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(congelar); } return o; };
let semilla = 20270101; const azar = () => (semilla = Math.imul(semilla, 1664525) + 1013904223 >>> 0) / 4294967296;
const entre = (a, b) => a + (b - a) * azar(), uno = l => l[Math.floor(azar() * l.length)];
const cualquiera = () => ({viajerosDia: 10 ** entre(1, 5.3), salidasDia: Math.round(10 ** entre(.3, 2.7)), andenes: Math.round(entre(1, 14)), controles: Math.round(entre(0, 12)), locales: Math.round(entre(0, 80)), nivel: Math.round(entre(0, 5)), hora: entre(5.6, 23.4), ...(azar() < .6 ? {tipo: uno(Object.keys(V.TIPOS))} : {})});
const CLAVES = ['capacidadDia', 'colaMin', 'ocupacion', 'ingresosDia', 'satisfaccion'];
const sano = (r, donde) => {
  assert.deepEqual(Object.keys(r), CLAVES, donde);
  for (const k of CLAVES) assert(Number.isFinite(r[k]) && r[k] >= 0, `${donde}: ${k} = ${r[k]}`);
  assert(r.satisfaccion <= 100 && r.colaMin <= 180 && Number.isInteger(r.capacidadDia) && Number.isInteger(r.ingresosDia), donde);
};

// ── 1. Contrato, límites, determinismo y pureza ───────────────────────────────
for (let i = 0; i < 3000; i++) { const e = congelar(cualquiera()), a = V.evaluarEstacion(e); sano(a, JSON.stringify(e)); assert.deepEqual(a, V.evaluarEstacion({...e})); }
for (const raro of [undefined, {}, null, {viajerosDia: NaN, salidasDia: Infinity, andenes: -3, controles: 'dos', locales: null, nivel: 99, hora: 'x', punta: {}}, {viajerosDia: 1e9, salidasDia: 1, andenes: 1, controles: 1, locales: 1, nivel: 0}, {viajerosDia: '20000', salidasDia: '80', andenes: '5', controles: '3', locales: '12', nivel: '2'},
  {viajerosDia: 0, salidasDia: 0, andenes: 0, controles: 0, locales: 0, nivel: 0}, {viajerosDia: 5000, salidasDia: 0, andenes: 2}, {viajerosDia: 5000, salidasDia: 20, andenes: 0}, {tipo: 'constructor', dia: '__proto__', viajerosDia: 100}]) sano(V.evaluarEstacion(raro), 'caso raro ' + JSON.stringify(raro));
assert.equal(V.evaluarEstacion({viajerosDia: 5000, salidasDia: 0, andenes: 2, nivel: 1}).capacidadDia, 0, 'sin trenes no hay capacidad');
const carpeta = new URL('./dist/complementos/estacion-viva/', import.meta.url), fuentes = readdirSync(carpeta).filter(f => f.endsWith('.js'));
for (const f of fuentes) {
  const codigo = readFileSync(new URL(f, carpeta), 'utf8').replace(/^\s*\/\/.*$|\/\*[\s\S]*?\*\//gm, '');
  assert(!/Math\.random|Date\s*[.(]|new Date|\bdocument\b|\bwindow\b|\bfetch\b|localStorage|setTimeout|performance\./.test(codigo), f + ' debe ser puro');
  assert(!/\brenfe\b/i.test(codigo.replace(/https?:\S+/g, '')), f + ': la compañía es «ten fe»');
}

// ── 2. Monotonía ──────────────────────────────────────────────────────────────
const barrido = (e, clave, valores) => valores.map(v => V.evaluarEstacion({...e, [clave]: v}));
const sube = (l, k, nota, tol = 1e-9) => l.slice(1).forEach((x, i) => assert(x[k] >= l[i][k] - tol, `${nota}: ${k} baja de ${l[i][k]} a ${x[k]}`));
const baja = (l, k, nota, tol = 1e-9) => l.slice(1).forEach((x, i) => assert(x[k] <= l[i][k] + tol, `${nota}: ${k} sube de ${l[i][k]} a ${x[k]}`));
for (let i = 0; i < 250; i++) {
  const e = cualquiera(), nota = JSON.stringify(e); if (azar() < .5) { delete e.hora; if (azar() < .4) e.punta = true; }
  const v = [0, .2, .5, .8, 1, 1.3, 2, 4, 10].map(k => k * e.viajerosDia), porViajeros = barrido(e, 'viajerosDia', v);
  sube(porViajeros, 'colaMin', 'más viajeros ' + nota, .011); sube(porViajeros, 'ocupacion', 'más viajeros ' + nota, 2e-4); 
  // Con cuatro gatos no abre ni el quiosco: por debajo de unos 3.000 viajeros, más gente también trae tiendas.
  baja(porViajeros.filter((_, j) => v[j] >= 3000), 'satisfaccion', 'más viajeros ' + nota, .11);
  assert(porViajeros.every(x => x.capacidadDia === porViajeros[0].capacidadDia), 'la capacidad no depende de cuánta gente haya hoy');
  if (e.controles > 0) { const c = barrido(e, 'controles', [1, 2, 3, 5, 8, 13, 30]); baja(c, 'colaMin', 'más controles ' + nota, .011); sube(c, 'capacidadDia', 'más controles'); sube(c, 'satisfaccion', 'más controles ' + nota, .11); }
  const n = barrido({...e, controles: e.controles}, 'nivel', [0, 1, 2, 3, 4, 5]); sube(n, 'capacidadDia', 'más nivel ' + nota); sube(n, 'satisfaccion', 'más nivel ' + nota, .15);
  const p = [.5, 1, 1.3, 1.6, 2.5].map(punta => V.evaluarEstacion({...e, punta})); sube(p, 'colaMin', 'más punta', .011); sube(p, 'ocupacion', 'más punta', 2e-4);
}
{ // Los locales dan más, pero cada vez menos; y a partir de un punto estorban.
  const e = {...REALES.cordoba}, l = barrido(e, 'locales', [0, 4, 8, 12, 16, 20, 40, 80]); sube(l.slice(0, 6), 'ingresosDia', 'más locales');
  const pasos = l.slice(1, 6).map((x, i) => x.ingresosDia - l[i].ingresosDia); pasos.slice(1).forEach((x, i) => assert(x < pasos[i], 'rendimiento decreciente de los locales'));
  assert(l.at(-1).ocupacion > l[2].ocupacion && l.at(-1).satisfaccion < l[3].satisfaccion, 'demasiados locales quitan sitio');
  const c = barrido({...e, punta: 1.5}, 'controles', [2, 3, 4, 5, 6]).map(x => x.colaMin); assert(c[0] - c[1] > c[2] - c[3] && c[2] - c[3] >= c[3] - c[4], 'rendimiento decreciente de los controles');
}

// ── 3. Colas: contraste con la teoría ─────────────────────────────────────────
for (const puestos of [1, 2, 5, 9]) for (const rho of [.4, .6, .8, .9]) {
  const q = {porMinuto: rho * puestos * 8, ritmo: 8, puestos}, exacta = V.esperaErlangC(q), nuestra = V.esperaCola({...q, periodo: 6000});
  assert(Math.abs(nuestra - exacta) < .03 + .2 * exacta, `M/M/${puestos} con ρ = ${rho}: ${nuestra} frente a ${exacta}`);
}
assert(Math.abs(V.esperaCola({porMinuto: 24, ritmo: 8, puestos: 2}) - 15) < .5, 'con ρ = 1,5 durante una hora, la fila crece hasta 15 min de media');
assert.equal(V.esperaCola({porMinuto: 0, ritmo: 8, puestos: 2}), 0); assert.equal(V.esperaErlangC({porMinuto: 16, ritmo: 8, puestos: 2}), Infinity);

// ── 4. Unidades y órdenes de magnitud con estaciones reales ───────────────────
{
  const a = V.detallarEstacion(REALES.atocha), anio = 365 / 1e6;
  assert(a.capacidadDia > 65000 && a.capacidadDia < 140000, 'Atocha cabe en su tamaño'); assert(a.ahora.cola < 6 && a.ahora.ocupacion > .5 && a.ahora.ocupacion < .95, 'una punta corriente de Atocha va cargada, no colapsada');
  assert(a.ingresos.locales * anio > 8 && a.ingresos.locales * anio < 25, 'Atocha: entre 8 y 25 M€ al año de locales, frente a los 118,8 M€ de toda la red de alta velocidad');
  // El informe que cita la CNMC: 20 minutos de retraso en punta bastan para pasar a saturación.
  const tarde = V.detallarEstacion({...REALES.atocha, retraso: 20}); assert(a.ahora.situacion !== 'seguridad' && ['saturación', 'seguridad'].includes(tarde.ahora.situacion));
  const p = V.evaluarEstacion({...REALES.atocha, dia: 'puente'}); assert(p.colaMin > 8 && p.colaMin < 45 && p.ocupacion > 1 && p.satisfaccion < 60, 'Atocha en puente se desborda sin romperse');
  assert(V.evaluarEstacion({...REALES.atocha, punta: 1.55}).colaMin > 8);
  assert(Math.abs(V.vestibuloPorNivel(11, 1) - 4350) < 400 && Math.abs(V.vestibuloPorNivel(13, 5) - 27000) < 2000, 'Chamartín antes y después de la obra');
  const m = V.evaluarEstacion(REALES.apeadero); assert(m.colaMin === 0 && m.ocupacion < .1 && m.ingresosDia < 60 && m.satisfaccion > 30, 'un apeadero con 20 viajeros está vacío y no da dinero');
  assert(V.evaluarEstacion({...REALES.santaJusta, hora: 4}).colaMin === 0, 'de madrugada no hay cola'); assert(V.evaluarEstacion({...REALES.santaJusta, hora: 8}).colaMin > V.evaluarEstacion({...REALES.santaJusta, hora: 22.5}).colaMin);
  assert.deepEqual([1.3, 1, .7, .4, .2, .1].map(V.nivelFruin), ['A', 'B', 'C', 'D', 'E', 'F']); assert.deepEqual([.5, .75, 1, 1.01].map(V.situacion), ['fluido', 'precaución', 'saturación', 'seguridad']);
}

// ── 5. Perfil horario y día completo ──────────────────────────────────────────
for (const tipo of Object.keys(V.TIPOS)) for (const dia of Object.keys(V.DIAS)) {
  const p = V.perfilHorario(tipo, dia);
  for (const k of ['total', 'subidas', 'bajadas', 'trenes']) { assert.equal(p[k].length, 24); assert(Math.abs(p[k].reduce((a, b) => a + b, 0) - 1) < 1e-9); assert(p[k].every(x => x >= 0)); }
  assert(p.total[3] === 0 && p.horaPunta >= 5 && p.horaPunta <= 20);
}
{ const p = V.perfilHorario('av'); p.total[8] = 9; assert.notEqual(V.perfilHorario('av').total[8], 9, 'el perfil devuelto es una copia'); }
for (const [k, e] of Object.entries(REALES)) for (const dia of ['medio', 'viernes', 'puente']) {
  const estado = congelar({...e, dia}), d = V.simularDia(estado); assert.deepEqual(d, V.simularDia(estado), 'día repetible');
  assert.equal(d.serie.length, 96); assert.equal(d.serie[31].hora, '07:45'); assert(Math.abs(d.resumen.trenes - e.salidasDia) <= 1, k + ': salen los trenes que tienen que salir');
  const suma = c => d.serie.reduce((a, x) => a + x[c], 0), v = d.resumen.viajeros; for (const c of ['llegadas', 'suben', 'bajan']) assert(Math.abs(suma(c) - v / 2) <= 48 + v * .001, `${k}: ${c} suma ${suma(c)} de ${v / 2}`);
  for (const x of d.serie) for (const [c, n] of Object.entries(x)) assert(typeof n === 'string' || Number.isFinite(n) && n >= 0, c);
  for (const a of d.avisos) { assert.match(a.texto, /\d\d:\d\d/); assert.match(a.texto, /\.$/); assert(['aviso', 'serio', 'critico', 'bien'].includes(a.gravedad)); }
}
{
  const puente = V.simularDia({...REALES.atocha, dia: 'puente'}); assert(puente.avisos.some(a => /^La cola del control pasa de 12 min a las \d\d:\d\d\.$/.test(a.texto)), 'el aviso que se pedía');
  const normal = V.simularDia(REALES.atocha), averia = V.simularDia(REALES.atocha, {incidencias: [{tipo: 'control', desde: 420, hasta: 600, carriles: 4}]}), retraso = V.simularDia(REALES.atocha, {incidencias: [{tipo: 'retraso', desde: 450, hasta: 600, minutos: 20}]});
  assert(averia.resumen.colaMax > normal.resumen.colaMax + 8 && averia.resumen.enTierra >= normal.resumen.enTierra); assert(retraso.resumen.ocupacionMax > normal.resumen.ocupacionMax * 1.2);
  const cortado = V.simularDia(REALES.atocha, {incidencias: [{tipo: 'control', desde: 0, hasta: 1440, carriles: 99}]}); assert(cortado.serie.every(x => Number.isFinite(x.colaMin)) && cortado.resumen.enTierra > 0);
}
{ // La cifra rápida y el día cuarto a cuarto cuentan lo mismo.
  for (const k of ['atocha', 'sants', 'santaJusta', 'cordoba']) for (const dia of ['medio', 'viernes', 'puente']) for (const turnos of ['todos', 'medidos']) {
    const e = {...REALES[k], dia, turnos}, a = V.evaluarEstacion(e), d = V.simularDia(e).resumen; assert(Math.abs(d.ocupacionMax / a.ocupacion - 1) < .25, `${k} ${dia}: ocupación ${a.ocupacion} y ${d.ocupacionMax}`); assert(Math.abs(d.colaMax - a.colaMin) < 2.5 + .4 * a.colaMin, `${k} ${dia} ${turnos}: cola ${a.colaMin} y ${d.colaMax}`);
  }
}

// ── 6. Mejoras: coste, plazo, requisito y efecto medido ───────────────────────
assert.equal(new Set(V.MEJORAS.map(m => m.id)).size, V.MEJORAS.length); assert(V.MEJORAS.length >= 18);
for (const e of Object.values(REALES)) {
  const estado = congelar(V.crearEstacion(e)), lista = V.mejoras(estado); assert.deepEqual(lista, V.mejoras(estado)); assert(lista.some(m => m.disponible));
  for (const m of lista) {
    assert(m.coste >= 0 && m.coste <= m.costeTotal && m.plazo >= 1 && Number.isInteger(m.plazo) && Number.isInteger(m.coste), m.id); assert(Number.isFinite(m.efecto.antes) && Number.isFinite(m.efecto.despues), m.id);
    if (!m.disponible) { assert(m.requisitos.some(r => !r.cumplido)); assert.throws(() => V.encargarMejora(estado, m.id), /Falta algo/); }
    else if (!['vestibulo', 'tornos'].includes(m.id)) assert(m.efecto.mejora >= 0, `${e.nombre} · ${m.id}: el efecto anunciado no puede empeorar (${m.efecto.antes} → ${m.efecto.despues})`);
  }
}
{ // Con una punta seria, otro carril ayuda; el quinto, menos que el primero.
  let e = {...REALES.cordoba, dia: 'medio'}; const cola = x => V.detallarEstacion({...x, punta: 1.6}).ahora.cola, serie = [cola(e)];
  for (let i = 0; i < 5; i++) { e = V.aplicarMejora(e, 'carril-control'); serie.push(cola(e)); }
  assert(serie[0] - serie[1] > 3 && serie[0] - serie[1] > serie[3] - serie[4]); assert(e.vestibuloM2 < V.completar(REALES.cordoba).vestibuloM2, 'cada carril quita vestíbulo');
  assert.throws(() => V.aplicarMejora(e, 'teletransporte'), /No existe/);
}

// ── 7. Barrio ─────────────────────────────────────────────────────────────────
{
  const e = V.crearEstacion(REALES.cordoba), quieto = V.evolucionBarrio(e, 120), mejor = V.evolucionBarrio({...e, reputacion: 95, intercambiador: 1, fachada: 1, salidasDia: 150}, 120), peor = V.evolucionBarrio({...e, reputacion: 20, salidasDia: 15, viajerosDia: 3000}, 120);
  assert(mejor.densidad > quieto.densidad + .05 && peor.densidad < quieto.densidad - .03, 'el barrio responde al servicio'); assert(mejor.precioSuelo > quieto.precioSuelo && peor.precioSuelo < quieto.precioSuelo); assert(mejor.ingresosTotales > quieto.ingresosTotales);
  for (const x of [quieto, mejor, peor]) { assert.equal(x.serie.length, 120); assert(x.densidad >= 0 && x.densidad <= 1 && x.vecinos >= 0 && x.vecinos <= 100 && x.precioSuelo > 0); }
  assert(Math.abs(quieto.primaComercio / quieto.primaVivienda - 16.4 / 4.2) < .01); assert.deepEqual(V.evolucionBarrio(REALES.cordoba, 0).serie, []);
  assert(V.evolucionBarrio({...REALES.regional, densidad: .3}, 1).densidad < .35);
  const alzadas = b => Array.from({length: 400}, (_, i) => V.parcelaViva({id: i, distancia: i * 2, barrio: b})), a = alzadas(quieto), b = alzadas(mejor);
  assert(b.filter(x => x.nueva).length > a.filter(x => x.nueva).length); a.forEach((x, i) => { if (x.nueva) assert(b[i].nueva, 'un edificio levantado no desaparece al crecer más'); assert(x.altura > 0 && x.altura < 3); });
  assert(b.slice(0, 200).filter(x => x.nueva).length > b.slice(200).filter(x => x.nueva).length, 'primero crece lo cercano');
}

// ── 8. Sucesos, retos y valoraciones ──────────────────────────────────────────
for (const ev of V.EVENTOS) for (const base of [REALES.atocha, REALES.regional, REALES.apeadero]) {
  const e = congelar({...V.crearEstacion(base), evento: ev.id}), f = V.fichaEvento(e, ev.id); assert(f.decisiones.length >= 1 && f.texto.length > 20);
  for (const d of f.decisiones) {
    assert(Number.isFinite(d.coste) && d.coste >= 0 && d.prevision.satisfaccion >= 0 && d.prevision.satisfaccion <= 100, ev.id + ' ' + d.id);
    const r = V.decidirEvento(e, d.id); assert.equal(r.estado.evento, null); assert(Math.abs(r.estado.caja - (e.caja - d.coste + d.ingreso)) < 1e-6); assert(r.texto.length > 10);
  }
  assert.equal(V.decidirEvento(e).decision, f.decisiones.at(-1).id, 'sin decidir, la última'); assert.throws(() => V.decidirEvento(e, 'inexistente'));
}
{
  const e = V.crearEstacion({...REALES.atocha, imagen2027: 0}), abiertos = V.retos(e); assert.equal(abiertos.length, 4); const hecho = abiertos.find(r => r.cumplido); assert(hecho);
  const tras = V.cobrarReto(e, hecho.id); assert.equal(tras.caja, e.caja + hecho.recompensa.euros); assert(!V.retos(tras).some(r => r.id === hecho.id)); assert.throws(() => V.cobrarReto(tras, hecho.id)); const no = abiertos.find(r => !r.cumplido); if (no) assert.throws(() => V.cobrarReto(e, no.id), /Todavía no/);
}
for (const [k, base] of Object.entries(REALES)) for (const extra of [{}, {dia: 'puente'}, {temperatura: 41}, {temperatura: 1, conservacion: 20, limpieza: 0}, {renta: 1.7, retraso: 25}, {hora: 23.2}]) {
  const vistas = [];
  for (let i = 0; i < 12; i++) {
    const tanda = V.valoraciones({...base, ...extra}, {n: 5, semilla: i, anteriores: vistas.slice(-30)}); assert.equal(tanda.length, 5, k);
    for (const v of tanda) {
      const antes = vistas.at(-1); assert(!antes || antes.id !== v.id && antes.texto !== v.texto, 'dos seguidas iguales'); assert(!/[{}]|undefined|NaN|\b1 minutos/.test(v.texto), v.texto); assert(v.estrellas >= 1 && v.estrellas <= 5); assert.match(v.texto, /^[\p{Lu}\d«¿¡]/u);
      if (/cola del control|Sin cola en el control/i.test(v.texto)) assert(base.controles > 0, v.texto); if (v.tema === 'calor') assert(extra.temperatura > 30); vistas.push(v);
    }
  }
  assert(new Set(vistas.map(v => v.id)).size >= 12, `${k}: ${new Set(vistas.map(v => v.id)).size} frases distintas en 60`);
}
{ const media = e => { const l = V.valoraciones(e, {n: 25}); return l.reduce((a, v) => a + v.estrellas, 0) / l.length; }; assert(media({...REALES.santaJusta, imagen2027: 1}) > media({...REALES.santaJusta, controles: 1, punta: 1.6, retraso: 30}) + 1, 'las estrellas siguen a la estación'); }

// ── 9. Diez años: sin receta mágica y sin ruina escrita ───────────────────────
const intentar = (s, id) => { try { return V.encargarMejora(s, id); } catch { return s; } };
const cobrar = s => { for (const r of V.retos(s)) if (r.cumplido) s = V.cobrarReto(s, r.id); return s; };
const decidir = s => { if (!s.evento) return s; const f = V.fichaEvento(s, s.evento), nota = d => d.prevision.satisfaccion * .05 + d.reputacion - (d.coste - d.ingreso) / s.credito * 10; return V.decidirEvento(s, [...f.decisiones].sort((a, b) => nota(b) - nota(a))[0].id).estado; };
const ofertas = s => V.mejoras(s).filter(m => m.disponible && s.caja - m.coste > -s.credito * .3);
const PLANES = {
  nada: s => s,
  tacana: s => s.meses ? s : V.fijarPolitica(s, {limpieza: 0, turnos: 'justos', renta: 1.6, suelo: 'mercado'}),
  comercio: s => { for (const id of ['locales', 'sala-club', 'aparcamiento']) if (!s.obras.length) s = intentar(s, id); return s; },
  faraonica: s => { if (s.obras.length < 3) for (const m of V.mejoras(s).filter(m => m.disponible).sort((a, b) => b.coste - a.coste)) { const t = intentar(s, m.id); if (t !== s) return t; } return s; },
  rentable: s => { s = decidir(cobrar(s)); if (!s.obras.length) { const m = ofertas(s).filter(m => m.retornoMeses).sort((a, b) => a.retornoMeses - b.retornoMeses)[0]; if (m?.retornoMeses < 120) s = intentar(s, m.id); } return s; },
  querida: s => { s = decidir(cobrar(s)); if (!s.obras.length) { const m = ofertas(s).filter(m => m.satisfaccion > .3).sort((a, b) => b.satisfaccion / b.coste - a.satisfaccion / a.coste)[0]; if (m) s = intentar(s, m.id); } return s; }
};
const jugar = (base, plan, anios = 10) => { let s = V.crearEstacion(base); for (let i = 0; i < anios * 12; i++) s = V.avanzarMes(PLANES[plan](s)).estado; return s; };
const marcas = s => ({caja: s.caja, viajeros: s.viajerosDia, fama: s.reputacion, barrio: s.barrio.densidad});
const primeros = {};
for (const [k, base] of Object.entries(REALES)) {
  const fin = {}; for (const plan of Object.keys(PLANES)) {
    const s = fin[plan] = jugar(base, plan);
    for (const n of [s.caja, s.viajerosDia, s.salidasDia, s.reputacion, s.conservacion, s.barrio.densidad, s.barrio.precio]) assert(Number.isFinite(n), `${k} ${plan}`);
    assert(s.viajerosDia > 0 && s.reputacion >= 0 && s.reputacion <= 100 && s.conservacion >= 0 && s.conservacion <= 100);
  }
  assert.equal(fin.nada.intervenciones, 0, `${k}: heredar la estación y no tocarla no puede arruinarte sola`); assert.equal(fin.rentable.intervenciones, 0); assert.equal(fin.querida.intervenciones, 0);
  assert(fin.querida.reputacion > fin.nada.reputacion + 8 && fin.querida.viajerosDia > fin.nada.viajerosDia * 1.1, k + ': cuidar la estación se nota');
  assert(fin.faraonica.caja < fin.rentable.caja && fin.comercio.reputacion < fin.querida.reputacion && fin.tacana.barrio.densidad < fin.querida.barrio.densidad, k + ': los excesos pasan factura');
  const M = Object.fromEntries(Object.entries(fin).map(([p, s]) => [p, marcas(s)]));
  for (const c of ['caja', 'viajeros', 'fama', 'barrio']) { const p = Object.keys(M).reduce((a, b) => M[b][c] > M[a][c] ? b : a); (primeros[p] ||= new Set()).add(c); }
}
assert(Object.keys(primeros).length >= 2, 'ningún plan lo gana todo en todas partes'); assert(!Object.values(primeros).some(s => s.size === 4 && Object.keys(primeros).length === 1));
{ // Guardar y seguir da exactamente lo mismo, y avanzar no toca el estado recibido.
  let s = V.crearEstacion(REALES.regional); s = V.encargarMejora(s, 'paneles'); for (let i = 0; i < 14; i++) s = V.avanzarMes(congelar(s)).estado;
  const copia = JSON.parse(JSON.stringify(s)); assert.deepEqual(copia, s, 'el estado es JSON puro'); assert.deepEqual(V.avanzarMes(copia), V.avanzarMes(s)); assert(s.paneles > V.crearEstacion(REALES.regional).paneles); assert.equal(s.fecha, '2028-03'); assert(JSON.stringify(s).length < 12000);
  assert.throws(() => V.fijarPolitica(s, {turnos: 'eternos'})); assert.throws(() => V.fijarPolitica(s, {suelo: 'toString'})); assert.equal(V.fijarPolitica(s, {renta: 9}).renta, 1.8);
}

// ── 10. Consejos y planos del visor ───────────────────────────────────────────
for (const base of Object.values(REALES)) for (const extra of [{}, {conservacion: 20, limpieza: .5}, {renta: 1.7}, {controles: base.controles ? 1 : 0}, {vestibuloM2: 200}]) {
  const e = congelar(V.crearEstacion({...base, ...extra})), l = V.consejos(e, 20); assert.deepEqual(l, V.consejos(e, 20)); assert(V.consejos(e).length <= 3);
  for (const c of l) { assert(!/undefined|NaN|Infinity/.test(c.problema + c.consejo), c.problema); assert(c.mejora === null || V.MEJORAS.some(m => m.id === c.mejora)); assert(['critico', 'serio', 'aviso'].includes(c.gravedad)); }
  l.slice(1).forEach((c, i) => assert(c.peso <= l[i].peso));
}
{ // Lo que promete el consejo del control se cumple al hacerlo.
  const e = {...REALES.atocha, dia: 'viernes', turnos: 'todos'}, c = V.consejos(e, 20).find(x => x.zona === 'control'); assert(c && c.mejora === 'carril-control', 'Atocha en viernes pide carriles'); const n = c.consejo.match(/^Con (?:un|(\d+)) carril(?:es)? más bajaría a ([\d,]+) min/); assert(n, c.consejo);
  assert(Math.abs(V.detallarEstacion({...e, controles: e.controles + Number(n[1] || 1)}).ahora.colaControl - Number(n[2].replace(',', '.'))) < .06);
}
const planos = new URL('./dist/estaciones/planos/', import.meta.url); let leidos = 0;
if (existsSync(planos)) for (const f of readdirSync(planos)) {
  if (!f.endsWith('.json') || f === 'index.json') continue;
  const plano = JSON.parse(readFileSync(new URL(f, planos), 'utf8')); if (!Array.isArray(plano.platforms) || !Array.isArray(plano.tracks)) continue;
  const e = V.estacionDesdePlano(congelar(plano)); leidos++; assert.deepEqual(e, V.estacionDesdePlano(plano)); sano(V.evaluarEstacion(e), f);
  for (const k of ['viajerosDia', 'salidasDia', 'andenes', 'vias', 'controles', 'locales', 'tornos', 'nivel', 'vestibuloM2']) assert(Number.isInteger(e[k]) && e[k] >= 0, `${f}: ${k} = ${e[k]}`);
  assert.equal(V.estacionDesdePlano(plano, {viajerosDia: 1234, locales: 7}).viajerosDia, 1234); assert.equal(V.estacionDesdePlano(plano, {viajerosDia: 1234}).origen, 'partida');
  let s = V.crearEstacion(e); assert(s.reputacion > 25, `${e.nombre} arranca con ${s.reputacion}`); for (let i = 0; i < 120; i++) s = V.avanzarMes(s).estado;
  assert.equal(s.intervenciones, 0, e.nombre + ': no puede quebrar sola');
}
assert.equal(V.viajerosConocidos('60000'), 73151); assert.equal(V.viajerosConocidos('99999'), null);
console.log(`✓ Estación viva: contrato, monotonía, colas, ${V.MEJORAS.length} mejoras, ${V.EVENTOS.length} sucesos, ${V.CADENAS.flatMap(c => c.pasos).length} retos, ${V.TOTAL_FRASES} valoraciones, barrio, diez años de partida y ${leidos} planos del visor.`);
