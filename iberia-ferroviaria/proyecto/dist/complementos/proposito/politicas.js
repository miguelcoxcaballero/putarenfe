// politicas.js — Las 30 políticas de la compañía y el dilema del mes.
//
// Una política es una decisión que dura: cuesta dinero todos los meses, da algo y quita algo.
// No caben todas (la atención de la dirección es limitada y crece con la carrera) y sumar parecidas rinde cada vez menos, así que
// no hay una combinación que valga para cualquier red: depende de lo llenos que vayan los trenes,
// de lo puntuales que sean, de los pueblos que toque la compañía y de la caja que quede.
//
//   POLITICAS   → [{ id, familia, nombre, desde:0-14 (nivel de carrera), explica, contra, pequena, niveles:[{ nombre, detalle, … }] }]
//   FAMILIAS    → [{ id, nombre, lema }]            DILEMAS → [{ id, titulo, texto, opciones:[{ id, texto, detalle, … }] }]
//   cupo(nivelCarrera)                              → puntos de atención de la dirección: 3 al empezar, 14 al final. Cada nivel de una política ocupa uno
//   atencion(activas)                               → puntos ocupados
//   efectos(activas, foto, extras?)                 → los efectos del contrato y además
//        { puntualidad, pueblos, ingresos, costeMes, ingresoMes, ayudaMes, netoMes, co2Mes, ritmoObra, partes, sinergias, choques, anuladas }
//        activas: { id:nivel } | { id:{ nivel, desde:'2026-03' } } | [id, …] | [[id, nivel], …] | Map | estado.politicas
//   cerrarMes(estado, foto, { nivelCarrera })       → { avisos, efectos, dilema }   una vez al mes; escribe solo en estado.politicas
//   fijar(estado, id, nivel, { fecha, nivelCarrera, foto }) → { ok, motivo?, avisos }      desde p.politica(); nivel 0 la quita
//   decidir(estado, idDilema, idOpcion)             → { ok, motivo?, avisos }              desde p.elegir()
//   dilemaAbierto(estado)                           → null | { id, titulo, texto, donde, lugar, hasta, opciones:[{ id, texto, detalle }] }
//   verPoliticas(estado, foto?, { nivelCarrera })   → lo que pinta la interfaz, sin escribir nada:
//        { cupo, usados, libres, activas, resumen:{ costeMes, ingresoMes, ayudaMes, netoMes, lineas:[{ texto, signo }] }, familias:[{ id, nombre, lema, politicas:[ficha] }], dilema }
//   ficha = { id, nombre, familia, explica, contra, pequena, desde, abierta, nivel:0-3, desdeFecha, bloqueo:null|texto,
//             niveles:[{ nivel, nombre, detalle, abierto, costeMes, ingresoMes, ayudaMes, netoMes, alta, lineas:[{ texto, signo:-1|0|1 }], formula }],
//             sinergias:[{ con, texto }], choques:[{ con, texto, incompatible }] }
//
// CÓMO SE SUMAN LOS EFECTOS
//   · Lo bueno de cada eje se ordena de mayor a menor y cada medida siguiente cuenta un 70 % de la anterior; lo malo, un 92 %.
//   · Lo que ya va bien mejora poco: con la puntualidad en 97 o la satisfacción en 90 apenas queda margen.
//   · Si los trenes van llenos, la gente nueva no cabe y los de dentro se enfadan.
//   · Desde la cuarta política a la vez, coordinar encarece un 3 % cada una; desde la sexta, además se nota en el andén.
//   · Topes: demanda ±12 %, pueblos +16 %, satisfacción ±12, puntualidad +5/−6, ingresos propios 8 %.
// Importes de salida en millones de euros al mes, como en el contrato; dentro se calcula en euros.

import { azar, elegir, elegirPeso } from './azar.js';

export const GRUPOS = ['Cercanías', 'Regional', 'Larga distancia', 'Mercancías'];
const EJE_DE = { c: 'Cercanías', r: 'Regional', l: 'Larga distancia', m: 'Mercancías' };
const NOMBRE_EJE = { c: 'Cercanías', r: 'Regional y Avant', l: 'Larga distancia', m: 'Mercancías' };
const DEMANDA = ['c', 'r', 'l', 'm'];
const DIAS = 30.4;

const num = (x, si = 0) => (typeof x === 'number' && Number.isFinite(x) ? x : si);
const tope = (x, a, b) => Math.max(a, Math.min(b, x));
const red = (x, n = 4) => { const p = 10 ** n, y = Math.round(x * p) / p; return y === 0 ? 0 : y; };

// ── Fechas y textos ────────────────────────────────────────────────────────────────────────────
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const aMes = f => { const m = /^(\d{4})-(\d{2})/.exec(String(f ?? '')); return m ? +m[1] * 12 + +m[2] - 1 : null; };
const deMes = n => `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`;
const nombreMes = n => `${MESES[((n % 12) + 12) % 12]} de ${Math.floor(n / 12)}`;

/** Número a la española: coma decimal, punto de millar y signo menos de verdad. */
export function cifra(x, dec = 0) {
  const n = red(num(x), dec), [e, d] = Math.abs(n).toFixed(dec).split('.');
  const miles = e.length > 4 ? e.replace(/\B(?=(\d{3})+$)/g, '.') : e;
  const f = d ? d.replace(/0+$/, '') : '';
  return (n < 0 ? '−' : '') + miles + (f ? ',' + f : '');
}
/** Millones de euros en texto corto: «1,24 M€», «38.000 €». */
export function euros(m) {
  const a = Math.abs(num(m));
  if (a < .00005) return '0 €';
  if (a < .9995) return cifra(a < .01 ? Math.round(m * 1e4) * 100 : Math.round(m * 1e3) * 1000) + ' €';
  return cifra(m, a < 10 ? 2 : 1) + ' M€';
}
const conSigno = (x, dec) => (x > 0 ? '+' : '') + cifra(x, dec);

// ── Lectura de la foto ─────────────────────────────────────────────────────────────────────────
const grupoDe = p => p === 'Cercanías' ? 'c' : p === 'Regional' || p === 'Avant' ? 'r' : p === 'Mercancías' ? 'm' : 'l';
const PLAZAS = { AVE: 380, AVLO: 480, Avant: 237, Intercity: 280, Regional: 190, 'Cercanías': 900 };
const TARIFA = { AVE: 48, AVLO: 27, Avant: 12, Intercity: 30, Regional: 11, 'Cercanías': 1.5 };
const RAD = Math.PI / 180;
function distancia(a, b, c, d) {
  const x = Math.sin((d - b) * RAD / 2), y = Math.sin((c - a) * RAD / 2);
  return 12742.0176 * Math.asin(Math.min(1, Math.sqrt(x * x + Math.cos(b * RAD) * Math.cos(d * RAD) * y * y)));
}

// El nomenclátor es la misma matriz en todas las llamadas: se indexa una vez.
const indices = new WeakMap();
const codigoFila = f => String(f[5] ?? f[4] ?? '');
const celda = (lon, lat) => Math.floor(lon * 5) * 10000 + Math.floor(lat * 5);
function indice(filas) {
  if (!Array.isArray(filas) || !filas.length) return null;
  let ix = indices.get(filas);
  if (!ix) {
    const codigo = new Map(), rejilla = new Map();
    for (let i = 0; i < filas.length; i++) {
      const f = filas[i];
      if (!Array.isArray(f)) continue;
      const k = codigoFila(f), hab = num(f[3]);
      if (!codigo.has(k)) codigo.set(k, i);
      if (k.length > 5) { const m = k.slice(0, 5), j = codigo.get(m); if (j === undefined || num(filas[j][3]) < hab) codigo.set(m, i); }
      if (hab > 0) { const c = celda(f[1], f[2]), g = rejilla.get(c); if (g) g.push(i); else rejilla.set(c, [i]); }
    }
    indices.set(filas, ix = { filas, codigo, rejilla, cerca: new Map(), alcance: null });
  }
  return ix;
}
function cercanos(ix, lon, lat, radio, fn) {
  const a = radio / (111.2 * Math.cos(lat * RAD)), b = radio / 111.2;
  for (let x = Math.floor((lon - a) * 5); x <= Math.floor((lon + a) * 5); x++)
    for (let y = Math.floor((lat - b) * 5); y <= Math.floor((lat + b) * 5); y++) {
      const g = ix.rejilla.get(x * 10000 + y);
      if (g) for (const i of g) { const f = ix.filas[i], d = distancia(lon, lat, f[1], f[2]); if (d <= radio) fn(f, d); }
    }
}
/** Núcleo de una estación: el suyo o, si la foto no lo dice, el habitado más cercano. */
function nucleoDe(ix, e) {
  if (!ix) return null;
  const i = ix.codigo.get(String(e.pueblo ?? ''));
  if (i !== undefined) return ix.filas[i];
  if (e.pueblo || !Number.isFinite(e.lon) || !Number.isFinite(e.lat)) return null;
  const k = e.lon + ',' + e.lat;
  let mejor = ix.cerca.get(k);
  if (mejor === undefined) {
    let dm = Infinity; mejor = null;
    cercanos(ix, e.lon, e.lat, 12, (f, d) => { if (d < dm) { dm = d; mejor = f; } });
    ix.cerca.set(k, mejor);
  }
  return mejor;
}

const PUEBLO = 20000;

/** Magnitudes de la compañía que usan los costes y los efectos. Barato: se rehace cada vez que cambia la foto. */
export function contexto(foto) {
  if (foto?.esContexto) return foto;
  const f = foto ?? {}, servicios = Array.isArray(f.servicios) ? f.servicios : [], estaciones = Array.isArray(f.estaciones) ? f.estaciones : [];
  const c = { esContexto: true, foto: f, mes: aMes(f.fecha), fijo: 1, vC: 0, vR: 0, vL: 0, vM: 0, iC: 0, iR: 0, iL: 0, iM: 0, kC: 0, kR: 0, kL: 0, kM: 0,
    occ: { c: 0, r: 0, l: 0, m: 0 }, est: 0, estP: 0, estG: 0, estAV: 0, estB: 0, kmRed: 0, maq: 0, plant: 0, viaj: 0, gastos: 0, ingresos: 0 };
  const K = { c: 'C', r: 'R', l: 'L', m: 'M' }, sitio = new Map(), av = new Set(), pares = new Set();
  for (const e of estaciones) if (e && e.id !== undefined) sitio.set(e.id, e);
  c.sitio = sitio;
  let pesoP = 0, sumaP = 0, pesoL = 0, sumaL = 0;
  const pesoO = { c: 0, r: 0, l: 0, m: 0 };
  for (const s of servicios) {
    if (!s) continue;
    const g = grupoDe(s.producto), k = K[g], trenes = Math.max(0, num(s.trenesDia)), minutos = Array.isArray(s.minutos) ? num(s.minutos[s.minutos.length - 1]) : 0;
    const km = Math.max(0, num(s.km, minutos * 1.4)), tk = 2 * trenes * DIAS * km, occ = tope(num(s.ocupacion, .6), 0, 1.5);
    const v = g === 'm' ? 0 : Math.max(0, num(s.viajerosMes, 2 * trenes * DIAS * (PLAZAS[s.producto] ?? 280) * occ));
    const ingreso = g === 'm' ? tk * 18 : v * Math.max(0, num(s.tarifa, TARIFA[s.producto] ?? 20));
    c['v' + k] += v; c['i' + k] += ingreso; c['k' + k] += tk;
    c.occ[g] += occ * (v || tk); pesoO[g] += v || tk;
    if (Number.isFinite(s.puntualidad)) { pesoP += v; sumaP += v * s.puntualidad; if (g === 'l') { pesoL += v; sumaL += v * s.puntualidad; } }
    const p = Array.isArray(s.paradas) ? s.paradas : [];
    const rapido = s.producto === 'AVE' || s.producto === 'AVLO' || s.producto === 'Avant';
    for (let i = 0; i < p.length; i++) {
      if (rapido) av.add(p[i]);
      if (!i) continue;
      const par = p[i - 1] < p[i] ? p[i - 1] + '|' + p[i] : p[i] + '|' + p[i - 1];
      if (pares.has(par)) continue;
      pares.add(par);
      const a = sitio.get(p[i - 1]), b = sitio.get(p[i]);
      if (a && b && Number.isFinite(a.lon) && Number.isFinite(b.lon)) c.kmRed += distancia(a.lon, a.lat, b.lon, b.lat) * .95;
    }
  }
  c.kmRed = Math.min(16000, c.kmRed);
  for (const g of DEMANDA) c.occ[g] = pesoO[g] ? c.occ[g] / pesoO[g] : 0;
  c.viaj = c.vC + c.vR + c.vL;
  if (!servicios.length) {   // sin servicios en la foto: reparto típico de los totales, si los hay
    const v = Math.max(0, num(f.viajerosMes)), i = Math.max(0, num(f.ingresosMes)) * 1e6;
    c.viaj = v; c.vC = v * .86; c.vR = v * .08; c.vL = v * .06; c.iC = i * .15; c.iR = i * .12; c.iL = i * .7; c.iM = i * .03;
    c.kC = v / 9; c.kR = v / 15; c.kL = v / 11; c.occ = { c: v ? .5 : 0, r: v ? .5 : 0, l: v ? .65 : 0, m: 0 };
  }
  c.ingresos = c.iC + c.iR + c.iL + c.iM;
  c.trenKm = c.kC + c.kR + c.kL + c.kM;
  c.maq = c.trenKm / 2300;
  c.gastos = num(f.gastosMes) > 0 ? f.gastosMes * 1e6 : c.kC * 15 + c.kR * 11 + c.kL * 24 + c.kM * 15;
  const ix = c.ix = indice(f.pueblos);
  c.pueblos = [];   // estaciones de pueblo, con su núcleo
  let pesoS = 0, sumaS = 0;
  for (const e of estaciones) {
    if (!e) continue;
    c.est++;
    const nivel = num(e.nivel, 1), dia = Math.max(0, num(e.viajerosDia)), n = nucleoDe(ix, e);
    const chico = n ? num(n[3]) < PUEBLO : nivel <= 1 && dia < 500;
    if (nivel >= 2) c.estG++; else c.estB++;
    if (av.has(e.id)) c.estAV++;
    if (chico) { c.estP++; c.pueblos.push({ e, codigo: String(e.pueblo ?? (n ? codigoFila(n) : e.id)) }); }
    if (Number.isFinite(e.satisfaccion)) { const w = Math.sqrt(dia + 1); pesoS += w; sumaS += w * e.satisfaccion; }
  }
  c.plant = c.maq * 2.4 + c.est * 4;
  c.puntualidad = tope(num(f.puntualidad, pesoP ? sumaP / pesoP : 88), 0, 100);
  c.retraso = 1 - tope(pesoL ? sumaL / pesoL : c.puntualidad, 0, 100) / 100;
  c.iRet = c.iL * c.retraso;
  c.satisfaccion = tope(pesoS ? sumaS / pesoS : 65, 0, 100);
  c.pesoPueblos = c.est ? tope(c.estP / c.est / .3, 0, 1.2) : 0;
  const parte = k => c.trenKm ? tope(k / c.trenKm * 2.2, 0, 1) : 0;   // una medida de Larga distancia pesa poco en una red de Cercanías
  c.peso = { l: parte(c.kL), cr: parte(c.kC + c.kR), m: c.kM ? 1 : 0 };
  c.presencia = { c: c.vC > 0, r: c.vR > 0, l: c.vL > 0, m: c.kM > 0 };
  return c;
}

// ── Costes: siempre «tanto por algo que se puede contar» ───────────────────────────────────────
const UNIDADES = {
  fijo: ['al mes, fijo', 1], vC: ['por viajero de Cercanías', 1], vR: ['por viajero de Regional y Avant', 1], vL: ['por viajero de Larga distancia', 1],
  viaj: ['por viajero', 1], kC: ['por tren-km de Cercanías', 1], kR: ['por tren-km de Regional y Avant', 1], kL: ['por tren-km de Larga distancia', 1], kM: ['por tren-km de Mercancías', 1],
  est: ['por estación', 1], estP: ['por estación de pueblo', 1], estG: ['por estación grande', 1], estAV: ['por estación de alta velocidad', 1], estB: ['por estación pequeña o mediana', 1],
  kmRed: ['por km de línea', 1], maq: ['por maquinista en plantilla', 1], plant: ['por empleado', 1],
  iC: ['de lo que ingresa Cercanías', 0], iR: ['de lo que ingresan Regional y Avant', 0], iL: ['de lo que ingresa Larga distancia', 0],
  iRet: ['de los billetes de Larga distancia que llegan tarde', 0], gastos: ['de los gastos del mes', 0],
};
const suma = (partidas, c) => { let t = 0; if (partidas) for (const [u, x] of partidas) t += num(c[u]) * x; return t; };
function formula(partidas) {
  return (partidas ?? []).map(([u, x]) => {
    const [texto, enEuros] = UNIDADES[u];
    return (enEuros ? cifra(x, x < .1 ? 3 : x < 10 ? 2 : 0) + ' € ' : cifra(x * 100, x < .01 ? 2 : 1) + ' % ') + texto;
  }).join(' + ');
}

// ── Las políticas ──────────────────────────────────────────────────────────────────────────────
export const FAMILIAS = [
  { id: 'tarifas', nombre: 'Tarifas', lema: 'Cuánto se paga y quién lo paga.' },
  { id: 'servicio', nombre: 'Servicio', lema: 'Lo que pasa entre que te sientas y te bajas.' },
  { id: 'personas', nombre: 'Personas', lema: 'Un tren son doscientas toneladas y alguien que lo lleva.' },
  { id: 'territorio', nombre: 'Territorio', lema: 'El tren acaba en la estación. El viaje, no.' },
  { id: 'obra', nombre: 'Medio ambiente y obra', lema: 'Lo que no se ve hasta que falla.' },
];

// n(nombre, detalle, coste, efectos, { ingreso, alta })
//   efectos: c r l m = demanda (.01 = +1 %) · sat = satisfacción · pun = puntualidad · pue = viajeros en pueblos · obra = ritmo de obra
const n = (nombre, detalle, coste, e, mas) => ({ nombre, detalle, coste, e, ...mas });
const falta = (x, desde, ancho) => tope((desde - x) / ancho, .15, 1.15);   // cuánto margen de mejora queda

export const POLITICAS = [
  // ── Tarifas ──
  { id: 'abono-gratis', ambito: 'cr', familia: 'tarifas', nombre: 'Abonos gratuitos', desde: 3, ayuda: .5, quien: 'El Estado paga la mitad', rampa: 3,
    explica: 'Quien viaja a diario deja de pagar. Los trenes se llenan en un trimestre.',
    contra: 'Se llenan también los que ya iban llenos, las paradas se alargan y hay plazas reservadas por nadie.',
    pequena: 'Exige fianza y dieciséis viajes. El dieciséis suele ser para ir a por la fianza.',
    niveles: [
      n('Regional y Avant', 'Abono a cero euros en los trenes de media distancia.', [['iR', .5]], { r: .085, sat: 2.2, pun: -.6, pue: .025 }),
      n('También Cercanías', 'Y en los trenes de diario de las grandes ciudades.', [['iR', .5], ['iC', .6]], { r: .085, c: .075, sat: 3.4, pun: -1.5, pue: .025 }),
    ],
    resaca: { sat: -3, r: -.02, meses: 6, texto: 'Quitar los abonos gratuitos se nota: medio vagón saca la calculadora.' } },
  { id: 'precio-dinamico', ambito: 'l', familia: 'tarifas', nombre: 'Precio dinámico', desde: 2,
    explica: 'El billete de Larga distancia sube cuando el tren se llena y baja cuando va vacío.',
    contra: 'La misma butaca a tres precios. El del precio alto lo cuenta en las comidas familiares.',
    pequena: 'El precio que viste hace un minuto era correcto hace un minuto.',
    segun: c => ({ ing: tope((c.occ.l - .4) / .32, 0, 1.2) }),
    niveles: [
      n('Con tope', 'Nunca más del doble de la tarifa base.', [['fijo', 40000]], { l: .006, sat: -1.5 }, { ingreso: [['iL', .026]] }),
      n('Como las aerolíneas', 'Sin tope, con cuenta atrás y «quedan 2 plazas».', [['fijo', 90000]], { l: -.014, sat: -4 }, { ingreso: [['iL', .054]] }),
    ] },
  { id: 'devolucion-retraso', ambito: 'l', familia: 'tarifas', nombre: 'Devolución por retraso', desde: 0,
    explica: 'Si el tren llega tarde, se devuelve dinero. Sin preguntas y sin formulario de cuatro hojas.',
    contra: 'Cuesta poco si vas bien y una fortuna si vas mal: cobra justo cuando menos caja hay.',
    pequena: 'La devolución puede llegar con retraso. Ese retraso no se devuelve.',
    niveles: [
      n('Desde una hora', 'La mitad a los 60 minutos y todo a los 90.', [['iRet', .08]], { l: .004, sat: 1.2 }),
      n('Desde media hora', 'La mitad a los 30 minutos y todo a la hora.', [['iRet', .19]], { l: .009, sat: 2.2 }),
      n('Desde un cuarto de hora', 'La mitad a los 15 minutos y todo a los 30.', [['iRet', .42]], { l: .016, sat: 3.3 }),
    ],
    resaca: { sat: -2, l: -.006, meses: 5, texto: 'La compañía ya no devuelve el dinero por llegar tarde. Lo ha anunciado puntualmente.' } },
  { id: 'tarifa-rural', familia: 'tarifas', nombre: 'Tarifa rural', desde: 0, ayuda: .4, quien: 'Las comunidades ponen el 40 %',
    explica: 'Billete casi simbólico para subir y bajar en pueblos de menos de 20.000 habitantes.',
    contra: 'Cada viajero nuevo pierde dinero, y todos son nuevos.',
    pequena: 'A estos efectos es pueblo todo lugar donde el que vende el billete conoce a tu madre.',
    segun: c => ({ pue: tope(c.pesoPueblos * 1.6, 0, 1), sat: c.pesoPueblos, d: c.pesoPueblos }),
    niveles: [
      n('Dos euros', 'Dos euros por trayecto, vayas donde vayas.', [['iR', .045], ['estP', 1400]], { r: .014, pue: .045, sat: .9 }),
      n('Gratis hasta la capital', 'Al médico, al instituto y a la notaría, sin pagar.', [['iR', .1], ['estP', 3200]], { r: .026, pue: .08, sat: 1.4 }),
    ],
    resaca: { pue: -.03, meses: 6, texto: 'Vuelve la tarifa normal a los pueblos. En el bar no se habla de otra cosa.' } },
  { id: 'billete-integrado', ambito: 'cr', familia: 'tarifas', nombre: 'Un solo billete para todo', desde: 5, ayuda: .3, quien: 'Los consorcios ponen el 30 %', rampa: 5,
    explica: 'La misma tarjeta para el tren, el metro y el autobús. Transbordar deja de pagarse dos veces.',
    contra: 'Hay que repartir cada billete con todos y sentarse a discutir el reparto con todos.',
    pequena: 'Válido en diecisiete comunidades autónomas. Con diecisiete tarjetas.',
    niveles: [
      n('Tren y metro', 'Un transbordo incluido en la hora siguiente.', [['iC', .05], ['iR', .025], ['fijo', 110000]], { c: .028, r: .01, sat: 1 }),
      n('Tren, metro, autobús y bici', 'Un precio por zonas y a correr.', [['iC', .11], ['iR', .055], ['fijo', 240000]], { c: .05, r: .022, sat: 1.9, pun: -.3 }),
    ],
    resaca: { sat: -1.5, c: -.02, meses: 5, texto: 'Se acabó el billete único. Vuelven los tres monederos.' } },
  { id: 'control-billetes', ambito: 'cr', familia: 'tarifas', nombre: 'Billete, por favor', desde: 1,
    explica: 'Más interventores y tornos que cierran. Vuelve a pagar quien había dejado de hacerlo.',
    contra: 'El que siempre pagó también espera en el torno, y lo dice.',
    pequena: 'El interventor escucha todas las excusas. Las mejores se leen en la cena de Navidad.',
    segun: (c, k, tiene) => ({ ing: tiene('abono-gratis') === 2 ? .3 : tiene('abono-gratis') ? .75 : 1 }),
    niveles: [
      n('Más interventores', 'Una revisión en uno de cada tres trenes.', [['kC', .2], ['kR', .14]], { c: -.006, sat: -1.1 }, { ingreso: [['iC', .05], ['iR', .03]] }),
      n('Y tornos nuevos', 'Cierran en 0,4 segundos. Con mochila, en 0,3.', [['kC', .3], ['kR', .22], ['est', 500]], { c: -.014, sat: -2.4, pun: -.3 }, { ingreso: [['iC', .1], ['iR', .055]], alta: [['est', 9000]] }),
    ] },

  // ── Servicio ──
  { id: 'asiento-silencio', ambito: 'l', familia: 'servicio', nombre: 'Coche en silencio', desde: 0,
    explica: 'Un coche donde no se llama por teléfono, no se come crujiente y no se ve el fútbol sin auriculares.',
    contra: 'Son plazas más difíciles de vender: si el tren va lleno, alguien se queda en tierra.',
    pequena: 'El silencio termina con el primer “estoy en el tren”.',
    segun: c => ({ d: tope(1.6 - c.occ.l, .3, 1) }),
    niveles: [
      n('Un coche por tren', 'Con pegatina, luz tenue y buena voluntad.', [['kL', .03], ['iL', .001]], { l: .005, sat: 1.1 }),
      n('Y se hace cumplir', 'Una persona pasa cada media hora y mira. Solo mira.', [['kL', .13], ['iL', .003]], { l: .011, sat: 2.1 }),
    ] },
  { id: 'cafeteria', ambito: 'l', familia: 'servicio', nombre: 'Cafetería de verdad', desde: 4,
    explica: 'Café en taza, barra con gente y pan del día. El viaje empieza a parecer un plan.',
    contra: 'Un coche cafetería son setenta butacas que no se venden.',
    pequena: 'El menú incluye pan, bebida y una curva en Medinaceli.',
    niveles: [
      n('Café que sabe a café', 'Se cambia la máquina. Solo con eso ya hay cola.', [['kL', .2]], { l: .006, sat: .9 }, { ingreso: [['vL', .22]] }),
      n('Barra con taburetes', 'Bocadillos hechos hoy y alguien que los hace.', [['kL', .55], ['iL', .005]], { l: .014, sat: 2 }, { ingreso: [['vL', .48]] }),
      n('Menú del día con mantel', 'Primero, segundo, postre y sobremesa hasta Zaragoza.', [['kL', 1.15], ['iL', .014]], { l: .023, sat: 3.1, pun: -.2 }, { ingreso: [['vL', .8]] }),
    ] },
  { id: 'bicis', ambito: 'cr', familia: 'servicio', nombre: 'Bicicletas a bordo', desde: 2,
    explica: 'La bici sube al tren sin desmontar, sin funda y sin poner cara de culpa.',
    contra: 'Subirla y bajarla lleva su minuto, y en hora punta ese minuto es de todos.',
    pequena: 'La bicicleta estática también paga.',
    segun: c => ({ d: tope(1.7 - Math.max(c.occ.c, c.occ.r), .3, 1) }),
    niveles: [
      n('Cuatro ganchos por tren', 'Fuera de hora punta y por orden de llegada.', [['kC', .02], ['kR', .04]], { c: .004, r: .009, sat: .6, pun: -.3 }),
      n('Un coche con sitio', 'Veinte bicis por tren, a cualquier hora.', [['kC', .06], ['kR', .13], ['kL', .05]], { c: .011, r: .024, l: .004, sat: 1.4, pun: -.6 }),
    ] },
  { id: 'trenes-noche', ambito: 'l', familia: 'servicio', nombre: 'Trenes nocturnos', desde: 8, rampa: 4,
    explica: 'Te duermes en una ciudad y te despiertas en otra. Una noche de hotel que avanza.',
    contra: 'Caro de narices: el material trabaja una vez al día, y la vía se queda sin noche para arreglarse.',
    pequena: 'La litera de arriba tiene las mejores vistas del techo.',
    niveles: [
      n('Los fines de semana', 'Una relación, viernes y domingo, con butaca y litera.', [['fijo', 220000], ['kL', .3]], { l: .014, sat: 1.3, pun: -.2, pue: .006 }, { ingreso: [['vL', .2]], alta: [['fijo', 1800000]] }),
      n('Todas las noches, con camas', 'Coches cama, ducha y una puerta que cierra.', [['fijo', 600000], ['kL', 1]], { l: .034, sat: 2.6, pun: -.7, pue: .014 }, { ingreso: [['vL', .55]], alta: [['fijo', 7500000]] }),
    ],
    resaca: { sat: -1.5, meses: 6, texto: 'Se despide el tren nocturno. Lo despiden ochocientas personas que nunca lo cogieron.' } },
  { id: 'mascotas', ambito: 'l', familia: 'servicio', nombre: 'Mascotas a bordo', desde: 0,
    explica: 'Perros y gatos viajan con su familia, también en Larga distancia.',
    contra: 'Más limpieza, alguna alergia y un debate por tren sobre quién se sienta con quién.',
    pequena: 'El perro ha aceptado las condiciones. El gato las está leyendo.',
    niveles: [
      n('Hasta diez kilos', 'En su transportín, con billete y con paciencia.', [['vL', .05], ['kL', .03]], { l: .007, r: .004, sat: .6 }),
      n('También los grandes', 'Un coche para perros de cuarenta kilos y sus dueños.', [['vL', .16], ['kL', .1], ['kR', .04]], { l: .017, r: .009, sat: .7, pun: -.1 }),
    ] },
  { id: 'wifi', familia: 'servicio', nombre: 'Wifi que funciona', desde: 3,
    explica: 'Conexión que aguanta una videollamada entera, incluida la despedida.',
    contra: 'Antenas, contratos y obras en túneles. Y ahora te oyen trabajar cuatro filas.',
    pequena: '“Funciona” según se define en el anexo IV, que no carga.',
    niveles: [
      n('En Larga distancia', 'Antenas nuevas en el techo y capacidad para todos.', [['kL', .19]], { l: .007, sat: .9 }),
      n('En todos los trenes', 'También en el Cercanías de las 7.40.', [['kL', .19], ['kR', .2], ['kC', .14]], { l: .007, r: .008, c: .004, sat: 1.6 }),
      n('Incluso en los túneles', 'Cable radiante kilómetro a kilómetro.', [['kL', .22], ['kR', .23], ['kC', .16], ['kmRed', 170]], { l: .013, r: .013, c: .007, sat: 2.4, pun: -.2 }, { alta: [['kmRed', 900]] }),
    ] },
  { id: 'limpieza', familia: 'servicio', nombre: 'Limpieza doble', desde: 0,
    explica: 'El tren se limpia a la llegada y a mitad de jornada, no cuando toca.',
    contra: 'Son turnos caros y minutos de andén: el tren limpio sale un poco más tarde.',
    pequena: 'El vaso del asiento 7C se retirará tras un periodo razonable de duelo.',
    segun: c => ({ sat: tope(.7 + Math.max(c.occ.c, c.occ.r, c.occ.l) * .45, .7, 1.1) }),
    niveles: [
      n('Dos pasadas al día', 'Suelos, aseos y esa mesita que nadie mira.', [['kC', .17], ['kR', .13], ['kL', .16], ['est', 900]], { l: .003, r: .003, c: .003, sat: 1.6, pun: -.2 }),
      n('Y un equipo a bordo', 'Alguien entra en el aseo antes que tú. En los dos sentidos.', [['kC', .34], ['kR', .3], ['kL', .46], ['est', 2400]], { l: .007, r: .006, c: .006, sat: 2.8, pun: -.3 }),
    ] },
  { id: 'seguridad-agil', familia: 'servicio', nombre: 'Control de seguridad ágil', desde: 6,
    explica: 'Pasar la maleta por el arco deja de ser la mitad del viaje a Toledo.',
    contra: 'O pagas más arcos, o quitas la cola y asumes algún susto y algún tren parado.',
    pequena: 'La navaja del queso se estudia caso por caso. Depende del queso.',
    segun: c => ({ d: c.estAV ? 1 : 0, sat: c.estAV ? 1 : 0 }),
    niveles: [
      n('El doble de arcos', 'La misma cola, partida en dos.', [['estAV', 26000]], { l: .007, r: .003, sat: 1 }),
      n('Controles al azar', 'Sin cola: agentes y perros que eligen. El perro elige bocadillos.', [['estAV', 15000], ['vL', .06]], { l: .014, r: .006, sat: 1.3, pun: -.7 }),
    ] },

  // ── Personas ──
  { id: 'maquinistas', familia: 'personas', nombre: 'Contratar maquinistas', desde: 0, rampa: 9,
    explica: 'Más gente para llevar los trenes. Se acaban las supresiones por «causas organizativas».',
    contra: 'Cobran desde el primer día y conducen solos a los nueve meses.',
    pequena: 'El simulador incluye nieve, ciervos y un señor que pregunta si este para en Getafe.',
    madura: ['Los nuevos ya conducen', 'Nueve meses de academia después, la promoción lleva trenes sola. Las supresiones bajan y el café de la residencia se acaba antes.'],
    segun: c => ({ pun: falta(c.puntualidad, 96, 9) }),
    niveles: [
      n('Cubrir las bajas', 'Un 3 % más de plantilla.', [['maq', 165]], { pun: .9, sat: .3 }),
      n('Una promoción entera', 'Un 7 % más, con foto de grupo.', [['maq', 385]], { pun: 1.8, sat: .6 }),
      n('Que sobre gente', 'Un 12 % más: siempre hay alguien en reserva.', [['maq', 670]], { pun: 2.5, sat: .9, c: .004, r: .004 }),
    ],
    resaca: { pun: -.8, meses: 4, texto: 'Se cierra la convocatoria. Los turnos vuelven a cuadrarse con lápiz y goma.' } },
  { id: 'formacion', familia: 'personas', nombre: 'Escuela de oficio', desde: 4, rampa: 8, mientras: { pun: -.4 },
    explica: 'Mecánicos, interventores y jefes de circulación aprenden de quien lleva treinta años.',
    contra: 'Mientras están en clase no están en la vía, y al principio se nota.',
    pequena: 'Módulo 1: normativa. Módulo 2: lo que se hace de verdad.',
    madura: ['La escuela da frutos', 'Sale la primera hornada de la escuela de oficio. Las averías duran menos y se explican mejor.'],
    niveles: [
      n('Cursos de reciclaje', 'Una semana al año, con diploma y croqueta.', [['plant', 62]], { pun: .5, sat: .5 }),
      n('Escuela propia', 'Un centro con vía de prácticas, taller y residencia.', [['plant', 175]], { pun: 1, sat: 1.1, obra: .04 }, { alta: [['plant', 420]] }),
    ] },
  { id: 'taquilla', familia: 'personas', nombre: 'Taquilla atendida en cada pueblo', desde: 2,
    explica: 'Una persona en la estación. Vende billetes, enciende la estufa y sabe si viene con retraso.',
    contra: 'Hay taquillas que venderán once billetes al día. Cinco, en febrero.',
    pequena: 'Se incluye calendario de pared. No se admite cambio de calendario.',
    segun: c => ({ pue: tope(c.pesoPueblos * 1.6, 0, 1), sat: tope(c.pesoPueblos * 1.3, 0, 1), d: c.pesoPueblos }),
    niveles: [
      n('Por las mañanas', 'De siete a dos, que es cuando se va al médico.', [['estP', 3300]], { pue: .025, sat: 1.1, r: .004 }),
      n('Mañana, tarde y domingo', 'Mientras haya tren, hay alguien.', [['estP', 9800]], { pue: .05, sat: 2.2, r: .009 }),
    ],
    resaca: { pue: -.02, sat: -1, meses: 6, texto: 'Se cierran las taquillas de los pueblos. Queda la máquina, que no enciende la estufa.' } },
  { id: 'atencion', familia: 'personas', nombre: 'Personas que contestan', desde: 3,
    explica: 'Teléfono con gente al otro lado y avisos que dicen qué pasa, no que “está pasando algo”.',
    contra: 'Contar la verdad cuesta dinero y, a veces, algún viajero.',
    pequena: 'Su llamada es importante para nosotros. Esta vez lo dice Conchi, que está aquí al lado.',
    segun: c => ({ sat: tope(.45 + c.retraso * 5, .5, 1.25) }),
    niveles: [
      n('Teléfono con personas', 'Menos de dos minutos de espera y ninguna flauta.', [['viaj', .012], ['fijo', 60000]], { sat: 1.1 }),
      n('Y avisos sinceros', 'Megafonía, móvil y chaleco en el andén: causa, tiempo y alternativa.', [['viaj', .024], ['fijo', 90000], ['estG', 9500]], { sat: 2.4, l: -.006 }),
    ] },
  { id: 'accesibilidad', familia: 'personas', nombre: 'Andén para todos', desde: 6, ayuda: .3, quien: 'Los fondos de accesibilidad ponen el 30 %', rampa: 8, mientras: { pun: -.5 },
    explica: 'Que suba al tren quien quiera, también con silla, carrito, bastón o tres maletas.',
    contra: 'Obras largas en estaciones abiertas y ascensores que hay que mantener siempre.',
    pequena: 'El ascensor avisa cuando llega. Cuando no llega, también.',
    madura: ['Se sube sin escalón', 'Acaba la primera tanda de obras de accesibilidad. Los tiempos de parada bajan: subir era lo que tardaba.'],
    niveles: [
      n('Acompañamiento en toda la red', 'Se pide media hora antes y viene alguien.', [['est', 5200], ['viaj', .003]], { c: .003, r: .004, l: .004, sat: 1 }),
      n('Rampas y ascensores que suben', 'Y que bajan.', [['est', 21000], ['viaj', .004]], { c: .007, r: .009, l: .006, sat: 1.9 }, { alta: [['est', 45000]] }),
      n('Andenes a la altura del tren', 'Se acabó el salto. Y el «cuidado con el hueco».', [['est', 56000], ['viaj', .005]], { c: .013, r: .015, l: .009, sat: 2.8, pun: .4 }, { alta: [['est', 160000]] }),
    ] },

  // ── Territorio ──
  { id: 'autobus', familia: 'territorio', nombre: 'Autobús coordinado', desde: 3, ayuda: .45, quien: 'Las comunidades ponen el 45 %', rampa: 3,
    explica: 'Un autobús espera a la puerta de la estación y llega al pueblo donde no llega la vía.',
    contra: 'El autobús espera al tren y, por cortesía, el tren acaba esperando al autobús.',
    pequena: 'El conductor sabe dónde vives. No es una amenaza, es la ruta.',
    segun: c => ({ pue: tope(c.pesoPueblos * 1.5, .25, 1), d: tope(.4 + c.pesoPueblos, .4, 1) }),
    niveles: [
      n('El que ya pasaba, a su hora', 'Se mueve el horario diez minutos. Llevaba así desde 1987.', [['estB', 3800]], { r: .009, pue: .028, sat: .5, pun: -.2 }, { radio: 10 }),
      n('Una línea por comarca', 'Dos vueltas al día enlazadas con el tren.', [['estB', 14500]], { r: .021, pue: .06, sat: 1, pun: -.3 }, { radio: 18 }),
      n('A la carta', 'Se llama la víspera y para en tu puerta.', [['estB', 31000]], { r: .031, pue: .09, sat: 1.4, pun: -.4 }, { radio: 28 }),
    ],
    resaca: { pue: -.03, meses: 5, texto: 'El autobús de la estación deja de pasar. El último viajero se lleva el cartel de recuerdo.' } },
  { id: 'parada-demanda', familia: 'territorio', nombre: 'Parada a petición', desde: 1,
    explica: 'El regional para en apeaderos olvidados si alguien lo pide.',
    contra: 'Cada parada son cuatro minutos, y los paga quien va hasta el final.',
    pequena: 'Levante la mano con decisión. Saludar a un conocido cuenta como solicitud.',
    segun: c => ({ pue: c.kR ? tope(c.pesoPueblos * 1.5, .2, 1) : 0, d: c.kR ? 1 : 0, sat: c.pesoPueblos }),
    niveles: [
      n('Avisando el día antes', 'Un mensaje y el tren para.', [['kR', .05]], { pue: .045, r: .004, pun: -.5, sat: .4 }),
      n('Levantando la mano', 'Como toda la vida, que en este caso son noventa años.', [['kR', .14]], { pue: .085, r: -.002, pun: -1.2, sat: .5 }),
    ] },
  { id: 'museo', familia: 'territorio', nombre: 'Museo y trenes históricos', desde: 7, rampa: 4,
    explica: 'La vapor sale los domingos y un pueblo se llena de gente con cámara.',
    contra: 'Va a cuarenta por hora por la misma vía que todos los demás.',
    pequena: 'La locomotora de 1928 llega a su hora. A la de 1928.',
    segun: c => ({ pue: tope(.3 + c.pesoPueblos, .3, 1) }),
    niveles: [
      n('Un tren de fiesta', 'Doce salidas al año, con merienda.', [['fijo', 70000], ['kmRed', 12]], { r: .004, l: .002, pue: .02, sat: 1, pun: -.3 }, { ingreso: [['fijo', 28000]] }),
      n('Temporada y museo', 'De abril a octubre, y una nave con sesenta locomotoras.', [['fijo', 230000], ['kmRed', 32]], { r: .009, l: .005, pue: .045, sat: 1.9, pun: -.6 }, { ingreso: [['fijo', 95000]], alta: [['fijo', 2600000]] }),
    ] },
  { id: 'arte', familia: 'territorio', nombre: 'Arte en estaciones', desde: 1,
    explica: 'Exposiciones, murales y algo que mirar que no sea el panel.',
    contra: 'No mueve un tren. Y la mitad del pueblo prefería la pared como estaba.',
    pequena: 'La escultura del vestíbulo no es un banco. Lo del vestíbulo de abajo es un banco.',
    niveles: [
      n('Exposiciones de paso', 'Fotos del pueblo, en el pueblo.', [['est', 420], ['fijo', 12000]], { sat: .9, pue: .01 }),
      n('Un mural en cada estación', 'Lo pinta alguien de allí y lo critica alguien de allí.', [['est', 1300], ['fijo', 30000]], { sat: 1.6, pue: .022, pun: -.1 }),
    ] },
  { id: 'musica', familia: 'territorio', nombre: 'Música en los andenes', desde: 1,
    explica: 'Un piano abierto y músicos con contrato en vez de hilo musical.',
    contra: 'Cuando suena la música no se oye la megafonía, y viceversa, por desgracia.',
    pequena: 'Está permitido tocar esa que sabe todo el mundo. Una vez.',
    niveles: [
      n('Un piano en las grandes', 'Afinado los martes. Suena los lunes.', [['estG', 1100]], { sat: 1, pun: -.1 }),
      n('Músicos en toda la red', 'Dúos, dulzainas y un señor con acordeón que ya estaba.', [['est', 1500], ['estG', 1400]], { sat: 1.7, pue: .008, pun: -.3 }),
    ] },
  { id: 'estacion-viva', familia: 'territorio', nombre: 'Estaciones con vida', desde: 5, ayuda: .2, quien: 'Los ayuntamientos ponen el 20 %', rampa: 6,
    explica: 'El edificio vacío de la estación se cede a quien quiera abrir algo.',
    contra: 'Hay que arreglar tejados de estaciones que venderán más pan que billetes.',
    pequena: 'La sala de espera es ahora panadería. La espera ha mejorado.',
    madura: ['Vuelve a haber luz en la estación', 'Abren los primeros negocios en estaciones que llevaban años tapiadas. Hay quien va al andén solo a por el pan.'],
    segun: c => ({ pue: tope(c.pesoPueblos * 1.6, 0, 1), sat: tope(.2 + c.pesoPueblos, .2, 1) }),
    niveles: [
      n('Se cede el edificio', 'Llaves, plano y mucha suerte.', [['estP', 1700], ['fijo', 15000]], { pue: .025, sat: .6, r: .003 }, { ingreso: [['estP', 300]] }),
      n('Panadería, biblioteca y médico', 'La plaza del pueblo, con andén.', [['estP', 6200], ['fijo', 40000]], { pue: .052, sat: 1.1, r: .006 }, { ingreso: [['estP', 700]], alta: [['estP', 42000]] }),
    ] },

  // ── Medio ambiente y obra ──
  { id: 'noche-via', familia: 'obra', nombre: 'Trabajo nocturno en la vía', desde: 1, rampa: 3,
    explica: 'Las cuadrillas trabajan de madrugada. De día no hay obras, solo una vía mejor.',
    contra: 'La noche se paga doble, los vecinos oyen la bateadora y los mercantes se quedan sin hueco.',
    pequena: 'La luz que ha visto usted a las 3.40 es Manolo. Salude.',
    segun: c => ({ pun: falta(c.puntualidad, 97, 9) }),
    niveles: [
      n('Dos noches por semana', 'Cortes de tres horas y mucho café.', [['kmRed', 150]], { pun: 1, sat: -.3, m: -.025, obra: .08 }),
      n('Todas las noches', 'Ni una hora de vía parada.', [['kmRed', 390]], { pun: 2, sat: -.8, m: -.07, obra: .18 }),
    ] },
  { id: 'solar', familia: 'obra', nombre: 'Sol en las marquesinas', desde: 7, rampa: 10, mientras: { pun: -.2 }, amortiza: 96,
    explica: 'Placas en marquesinas y aparcamientos. El andén da sombra y la sombra da luz.',
    contra: 'Se paga ocho años antes de ahorrar un euro, y hay que levantar andenes para ponerlas.',
    pequena: 'De noche rinden menos. El departamento lo está estudiando.',
    madura: ['Las marquesinas dan corriente', 'Se conectan las placas de las estaciones. La factura baja un poco y el andén, en agosto, unos cuantos grados.'],
    niveles: [
      n('En las estaciones grandes', 'Mil placas por marquesina.', [['estG', 9000]], { sat: .7 }, { ingreso: [['estG', 6800]], co2: [['estG', 7]] }),
      n('En toda la red', 'También en el apeadero, que ahora por fin tiene marquesina.', [['estG', 9000], ['estB', 2600]], { sat: 1.4, pue: .012 }, { ingreso: [['estG', 6800], ['estB', 1900]], co2: [['estG', 7], ['estB', 1.6]] }),
    ] },
  { id: 'mercancias-noche', ambito: 'm', familia: 'obra', nombre: 'Mercancías primero, de noche', desde: 4,
    explica: 'De medianoche a las cinco manda el mercante. Cada uno quita cuarenta camiones.',
    contra: 'Si se retrasa uno a las cinco, el primer Cercanías lo paga. Y los vecinos lo oyen entero.',
    pequena: 'El tren de contenedores mide 740 metros. Sí, está pasando todavía.',
    segun: c => ({ d: c.kM ? 1 : .3 }),
    niveles: [
      n('Hueco reservado', 'Surcos fijos en los grandes corredores.', [['fijo', 50000], ['kM', .25]], { m: .045, pun: -.4, sat: -.3 }, { co2: [['kM', .0012]] }),
      n('Y preferencia en el cruce', 'De noche, el que se aparta es el otro.', [['fijo', 90000], ['kM', .4]], { m: .09, pun: -1.1, sat: -.9 }, { co2: [['kM', .0025]] }),
    ] },
  { id: 'conduccion', familia: 'obra', nombre: 'Conducción económica', desde: 0,
    explica: 'Se corta tracción antes y se llega rodando. La factura de la luz lo agradece.',
    contra: 'O se llega un poco tarde, o se alarga el horario para no llegar tarde.',
    pequena: 'El tren no va despacio. Está ahorrando.',
    niveles: [
      n('Rodar por inercia', 'Quince kilómetros antes de parar, manos quietas.', [['plant', 6]], { pun: -.7, sat: -.3 }, { ingreso: [['kL', .13], ['kC', .06], ['kR', .05]], co2: [['kL', .0002]] }),
      n('Horario con holgura', 'Cinco minutos más en el papel, ninguno en el reproche.', [['plant', 9]], { pun: .7, l: -.02, r: -.014, c: -.006, sat: -.8 }, { ingreso: [['kL', .28], ['kC', .12], ['kR', .1]], co2: [['kL', .0004]] }),
    ] },
  { id: 'cabras', familia: 'obra', nombre: 'Cabras desbrozadoras', desde: 2,
    explica: 'Un rebaño limpia los taludes. Menos ramas en la catenaria y menos fuegos en verano.',
    contra: 'Cobra el pastor, cobra el veterinario y de vez en cuando hay que esperar a que termine una cabra.',
    pequena: 'La cabra no lleva chaleco. Se probó. Se lo comió.',
    segun: c => { const m = c.mes === null ? 6 : c.mes % 12; return { pun: m >= 5 && m <= 10 ? 1.25 : .75, pue: tope(.3 + c.pesoPueblos, .3, 1) }; },
    niveles: [
      n('Dos rebaños de prueba', 'Cuatrocientas cabras y un pastor con chaleco.', [['kmRed', 24], ['fijo', 14000]], { pun: .25, sat: .3, pue: .006 }),
      n('Pastoreo en toda la red', 'Un convenio con cada comarca y un cencerro homologado.', [['kmRed', 70], ['fijo', 30000]], { pun: .5, sat: .4, pue: .014, l: -.002 }),
    ] },
];
const POR_ID = new Map(POLITICAS.map(p => [p.id, p]));

// Pares que no pueden convivir: [a, nivel mínimo, b, nivel mínimo, por qué].
export const INCOMPATIBLES = [
  ['abono-gratis', 1, 'tarifa-rural', 1, 'Si el regional ya es gratis, no hay tarifa rural que rebajar.'],
  ['trenes-noche', 2, 'noche-via', 2, 'De noche, o pasa el tren o trabaja la cuadrilla. Las dos cosas a la vez dan mal resultado.'],
  ['mercancias-noche', 2, 'noche-via', 2, 'La vía no puede estar cortada y llena de mercantes la misma noche.'],
  ['conduccion', 2, 'parada-demanda', 2, 'Parar donde levanten la mano y ahorrar frenadas no caben en el mismo regional.'],
];
// Pares que se ayudan o se estorban: [a, nivel, b, nivel, efectos, texto].
export const SINERGIAS = [
  ['tarifa-rural', 1, 'autobus', 1, { pue: .015, r: .004 }, 'El mismo billete vale para el autobús y para el tren: el pueblo de al lado también cuenta.'],
  ['billete-integrado', 2, 'autobus', 1, { c: .006, r: .006 }, 'Un transbordo, un billete y un solo sitio donde quejarse.'],
  ['billete-integrado', 2, 'bicis', 1, { c: .004, r: .003 }, 'La bici pública entra en la tarjeta y la tuya entra en el tren.'],
  ['taquilla', 1, 'estacion-viva', 1, { pue: .012, sat: .5 }, 'Quien vende el billete también guarda la llave de la biblioteca.'],
  ['maquinistas', 1, 'formacion', 1, { pun: .5 }, 'Hay a quién enseñar y quién enseñe.'],
  ['museo', 1, 'arte', 1, { sat: .5, pue: .004 }, 'El domingo de la vapor también se ve la exposición.'],
  ['cafeteria', 2, 'trenes-noche', 1, { l: .005, sat: .6 }, 'Cena a las diez, café a las siete, y entre medias Despeñaperros.'],
  ['wifi', 1, 'asiento-silencio', 1, { l: .005, sat: .3 }, 'Se puede trabajar. Hay quien lo considera un inconveniente.'],
  ['atencion', 1, 'devolucion-retraso', 1, { sat: .6 }, 'Te avisan del retraso y del dinero en la misma frase.'],
  ['cabras', 1, 'museo', 1, { sat: .2, pue: .004 }, 'Las cabras salen en todas las fotos de la locomotora.'],
];
export const CHOQUES = [
  ['asiento-silencio', 1, 'mascotas', 2, { sat: -.8 }, 'Un beagle no entiende de decibelios.'],
  ['abono-gratis', 1, 'bicis', 1, { sat: -.7, pun: -.2 }, 'Con el tren así de lleno no cabe ni la bomba de hinchar.'],
  ['abono-gratis', 1, 'precio-dinamico', 1, { sat: -.8 }, 'Unos viajan gratis y otros a 140 euros. En el mismo andén.'],
  ['abono-gratis', 1, 'control-billetes', 1, { sat: -.4 }, 'Se revisan con todo rigor billetes de cero euros.'],
  ['trenes-noche', 1, 'noche-via', 1, { pun: -.4 }, 'El tren nocturno da rodeos para no pisar a la cuadrilla.'],
  ['trenes-noche', 1, 'mercancias-noche', 1, { pun: -.5, m: -.01 }, 'A las tres de la mañana hay cola en Alcázar de San Juan.'],
  ['mercancias-noche', 1, 'noche-via', 1, { m: -.02, pun: -.2 }, 'El mercante espera a que acabe la obra. La obra, a que pase el mercante.'],
  ['musica', 1, 'atencion', 2, { sat: -.5 }, 'El aviso sincero coincide con el solo de acordeón.'],
  ['parada-demanda', 1, 'conduccion', 1, { pun: -.4 }, 'Frenar para una señora y ahorrar corriente son planes distintos.'],
  ['autobus', 2, 'parada-demanda', 1, { pue: -.015 }, 'El autobús y el regional recogen al mismo vecino. El vecino está encantado; la cuenta, no.'],
  ['seguridad-agil', 1, 'bicis', 2, { pun: -.2 }, 'La bicicleta no cabe por el arco. Se intenta todas las mañanas.'],
];

// ── El cupo de atención ────────────────────────────────────────────────────────────────────────
// Cada nivel de una política ocupa un punto de atención: una de nivel 3 pesa como tres de nivel 1.
/** Puntos de atención que tiene la dirección: 3 en el nivel 0 de carrera, 14 en el último. */
export const cupo = (nivelCarrera = 0) => 3 + Math.round(tope(num(nivelCarrera), 0, 14) * 11 / 14);
/** Puntos que ocupan las políticas activas. */
export const atencion = activas => { let t = 0; for (const { nivel } of leerActivas(activas).values()) t += nivel; return t; };
/** Nivel de carrera que pide cada nivel de una política: el segundo y el tercero llegan algo después. */
const pide = (p, nivel) => Math.min(14, p.desde + (nivel - 1) * 2);

// ── El cálculo ─────────────────────────────────────────────────────────────────────────────────
const EJES = ['c', 'r', 'l', 'm', 'sat', 'pun', 'pue'];
const TOPES = { c: [.12, .12], r: [.12, .12], l: [.12, .12], m: [.12, .12], sat: [12, 12], pun: [5, 6], pue: [.16, .1] };
const DECRECE = .7, ACUMULA = .92;

function leerActivas(activas) {
  const salida = new Map();
  let x = activas, desde = null;
  if (x && !(x instanceof Map) && !Array.isArray(x) && x.activas && typeof x.activas === 'object') { desde = x.desde; x = x.activas; }
  if (!x) return salida;
  const pares = x instanceof Map ? [...x] : Array.isArray(x) ? x.map(y => Array.isArray(y) ? y : y && typeof y === 'object' ? [y.id, y] : [y, 1]) : Object.entries(x);
  for (const [id, v] of pares) {
    const p = POR_ID.get(id);
    if (!p) continue;   // una política que ya no existe: se ignora
    const nivel = Math.min(p.niveles.length, Math.floor(num(typeof v === 'object' && v ? v.nivel : v === true ? 1 : +v)));
    if (nivel > 0) salida.set(id, { nivel, desde: aMes(typeof v === 'object' && v ? v.desde : desde?.[id]) });
  }
  return salida;
}

// Suma con rendimientos decrecientes (lo bueno) o con acumulación casi completa (lo malo).
function apilar(lista, razon) {
  lista.sort((a, b) => b - a);
  let t = 0, r = 1;
  for (const x of lista) { t += x * r; r *= razon; }
  return t;
}
// Hasta el 60 % del tope pasa entero; de ahí en adelante se acerca sin llegar.
const suave = (x, t) => x <= t * .6 ? x : t * (.6 + .4 * (1 - Math.exp(-(x / t - .6) / .4)));

const choca = (tiene, [a, na, b, nb]) => tiene(a) >= na && tiene(b) >= nb;

/**
 * Efecto conjunto de las políticas activas sobre la compañía de la foto.
 * `extras` son efectos sueltos con la misma forma (dilemas, resacas): [{ e, coste, ingreso }].
 */
export function efectos(activas, foto, extras = [], { sinPueblos = false } = {}) {
  const c = contexto(foto), lista = leerActivas(activas), anuladas = [];
  const tiene = id => lista.get(id)?.nivel ?? 0;
  for (const par of INCOMPATIBLES) if (choca(tiene, par)) {   // manda la que se firmó antes
    const A = lista.get(par[0]), B = lista.get(par[2]), fuera = (A.desde ?? 0) > (B.desde ?? 0) ? par[0] : par[2];
    lista.delete(fuera);
    anuladas.push({ id: fuera, por: fuera === par[0] ? par[2] : par[0], texto: par[4] });
  }
  const mas = Object.fromEntries(EJES.map(k => [k, []])), menos = Object.fromEntries(EJES.map(k => [k, []]));
  const poner = (k, x) => { if (x > 0) mas[k].push(x); else if (x < 0) menos[k].push(-x); };
  const partes = [], ingresos = [], costeCarga = 1 + .03 * Math.max(0, lista.size - 3);
  let coste = 0, ayuda = 0, co2 = 0, obra = 0, radio = 0;

  for (const [id, { nivel, desde }] of lista) {
    const p = POR_ID.get(id), q = p.niveles[nivel - 1], m = p.segun ? p.segun(c, nivel, tiene) : {}, peso = p.ambito ? c.peso[p.ambito] : 1;
    const meses = desde === null || c.mes === null ? null : Math.max(0, c.mes - desde);
    const madurez = p.rampa && meses !== null ? Math.min(1, (meses + 1) / p.rampa) : 1;
    for (const k of EJES) {
      const x = q.e[k];
      if (!x) continue;
      // Lo malo llega entero desde el primer día; lo bueno madura y depende de la red.
      poner(k, x < 0 ? x * peso : x * madurez * (DEMANDA.includes(k) ? m.d ?? 1 : (m[k] ?? 1) * peso));
    }
    if (p.mientras && madurez < 1) for (const k in p.mientras) poner(k, p.mientras[k]);
    const pagado = p.amortiza && meses !== null && meses >= p.amortiza ? .25 : 1;
    const g = suma(q.coste, c) * costeCarga * pagado, i = suma(q.ingreso, c) * (m.ing ?? 1) * madurez, a = g * (p.ayuda ?? 0);
    coste += g; ayuda += a; if (i > 0) ingresos.push(i);
    co2 += suma(q.co2, c) * madurez; obra += num(q.e.obra) * madurez; radio = Math.max(radio, num(q.radio));
    partes.push({ id, nivel, madurez: red(madurez, 2), costeMes: red(g / 1e6), ingresoMes: red(i / 1e6), ayudaMes: red(a / 1e6) });
  }
  const juntas = SINERGIAS.filter(s => choca(tiene, s)), estorban = CHOQUES.filter(s => choca(tiene, s));
  for (const s of [...juntas, ...estorban]) for (const k in s[4]) poner(k, s[4][k]);
  for (const x of extras ?? []) {
    for (const k of EJES) poner(k, num(x.e?.[k]));
    coste += Math.max(0, suma(x.coste, c)); const i = suma(x.ingreso, c); if (i > 0) ingresos.push(i);
  }
  if (lista.size > 5) { poner('pun', -.1 * (lista.size - 5)); poner('sat', -.15 * (lista.size - 5)); }   // demasiados frentes

  const margen = { sat: tope((100 - c.satisfaccion) / 32, .2, 1.1), pun: falta(c.puntualidad, 99.5, 10) }, neto = {};
  for (const k of EJES) {
    const [arriba, abajo] = TOPES[k], bueno = apilar(mas[k], DECRECE) * (margen[k] ?? 1), malo = apilar(menos[k], ACUMULA);
    neto[k] = bueno >= malo ? suave(bueno - malo, arriba) : -suave(malo - bueno, abajo);
  }
  // Trenes llenos: la demanda nueva no cabe y molesta a la que ya iba.
  const PESO = { c: .45, r: .3, l: .35 };
  for (const k in PESO) {
    if (!c.presencia[k]) { neto[k] = 0; continue; }
    const o = c.occ[k];
    if (neto[k] > 0 && o > .78) neto[k] *= tope(1 - (o - .78) * 3, .25, 1);
    const apreton = Math.max(0, o * (1 + neto[k]) - .8) - Math.max(0, o - .8);
    neto.sat -= 42 * PESO[k] * apreton; neto.pun -= 12 * PESO[k] * apreton;
  }
  if (!c.presencia.m) neto.m = 0;
  if (!c.presencia.r && !c.pueblos.length) neto.pue = 0;
  if (!c.trenKm && !c.viaj && !c.ingresos) neto.sat = neto.pun = 0;   // sin trenes no hay a quién contentar
  neto.sat = tope(neto.sat, -12, 12); neto.pun = tope(neto.pun, -6, 5);

  const propio = apilar(ingresos, .85), topeIngreso = c.ingresos * .08, ingreso = topeIngreso > 0 ? suave(propio, topeIngreso) : 0;
  const demanda = {};
  let billetes = 0;
  for (const k of DEMANDA) { demanda[EJE_DE[k]] = red(1 + neto[k]); billetes += neto[k] * c['i' + EJE_DE[k][0]]; }
  co2 += (neto.c * c.vC * 18 + neto.r * c.vR * 75 + neto.l * c.vL * 330) * .06 / 1000 + neto.m * c.kM * .012;   // t frente al coche y al camión

  const demandaPueblo = {};
  if (!sinPueblos && Math.abs(neto.pue) >= .0005) {
    for (const { codigo } of c.pueblos) demandaPueblo[codigo] = red(1 + neto.pue);
    if (radio && neto.pue > 0) alcanceAutobus(c, radio, neto.pue, demandaPueblo);
  }
  return {
    demanda, demandaPueblo,
    costeOperacion: c.gastos > 0 ? red(tope(1 + (coste - ingreso) / c.gastos, .92, 1.25)) : 1,
    satisfaccion: red(neto.sat, 2), subvencionMes: red(ayuda / 1e6), ingresoUnico: 0,
    puntualidad: red(neto.pun, 2), pueblos: red(neto.pue), ingresos: red(billetes / 1e6), ritmoObra: red(1 + Math.min(.25, obra), 3), co2Mes: red(co2, 1),
    costeMes: red(coste / 1e6), ingresoMes: red(ingreso / 1e6), ayudaMes: red(ayuda / 1e6), netoMes: red((ingreso + ayuda - coste) / 1e6),
    partes, anuladas,
    sinergias: juntas.map(s => ({ entre: [s[0], s[2]], texto: s[5] })), choques: estorban.map(s => ({ entre: [s[0], s[2]], texto: s[5] })),
  };
}

// El autobús coordinado lleva parte del efecto a los pueblos sin vía de alrededor: como mucho 600 núcleos, los que más gente suman.
function alcanceAutobus(c, radio, efecto, salida) {
  const ix = c.ix;
  if (!ix) return;
  const paradas = (c.foto.estaciones ?? []).filter(e => e && num(e.nivel, 1) < 2 && Number.isFinite(e.lon) && Number.isFinite(e.lat));
  const firma = radio + '|' + paradas.map(e => e.lon + ',' + e.lat).join(';');
  if (ix.alcance?.firma !== firma) {   // las estaciones cambian poco: se recuerda el último reparto
    const minimo = new Float64Array(ix.filas.length).fill(Infinity), tocados = [], b = radio / 111.2;
    for (const e of paradas) {
      const escala = 111.2 * Math.cos(e.lat * RAD), a = radio / escala;
      for (let x = Math.floor((e.lon - a) * 5); x <= Math.floor((e.lon + a) * 5); x++)
        for (let y = Math.floor((e.lat - b) * 5); y <= Math.floor((e.lat + b) * 5); y++)
          for (const i of ix.rejilla.get(x * 10000 + y) ?? []) {
            const f = ix.filas[i];
            if (f[3] >= PUEBLO || f[3] < 100) continue;
            const u = (f[1] - e.lon) * escala, v = (f[2] - e.lat) * 111.2, d = u * u + v * v;   // al cuadrado: la raíz, al final
            if (d > radio * radio) continue;
            if (minimo[i] === Infinity) tocados.push(i);
            if (d < minimo[i]) minimo[i] = d;
          }
    }
    const lista = tocados.map(i => { const parte = .7 * (1 - Math.sqrt(minimo[i]) / radio * .7); return { i, parte, peso: parte * ix.filas[i][3] }; });
    lista.sort((p, q) => q.peso - p.peso || p.i - q.i);
    ix.alcance = { firma, lista: lista.slice(0, 600).map(x => [codigoFila(ix.filas[x.i]), x.parte]) };
  }
  for (const [k, x] of ix.alcance.lista) if (!(k in salida) && efecto * x >= .001) salida[k] = red(1 + efecto * x);
}

// ── Los dilemas ────────────────────────────────────────────────────────────────────────────────
// Dos salidas, las dos defendibles, con consecuencias pequeñas durante unos meses. Aquí nadie tiene razón.
//   lugar: 'pueblo' (menos de 20.000 hab.) | 'chica' (nivel 0-1) | 'grande' | 'todas' | 'enlace' (con Larga distancia y Regional) · tren: 'l' | 'r' | 'c' | 'cr' | 'm'
//   meses: cuándo puede salir (0 = enero) · {est} estación, {pueblo} su localidad, {srv} servicio · en cada opción: lo que pasa, efectos y cuánto dura
const o = (id, texto, despues, e, dura, mas) => ({ id, texto, despues, e, dura, ...mas });
export const DILEMAS = [
  { id: 'dilema-gato', lugar: 'pueblo', titulo: 'El gato de {est}',
    texto: 'Un gato se ha instalado en la garita de {est}. Recibe a los viajeros, duerme en el buzón de sugerencias y ya sale en más fotos que el edificio.',
    opciones: [
      o('a', 'Nombrarlo jefe de estación', 'Toma posesión con gorra. Se la quita a los cuatro minutos.', { sat: .5, pue: .01, pun: -.1 }, 6, { coste: [['fijo', 600]] }),
      o('b', 'Buscarle una casa', 'Se lo queda la maestra. En el buzón aparecen once quejas, todas por lo del gato.', { sat: -.3, pun: .1 }, 3)] },
  { id: 'dilema-enlace', lugar: 'enlace', titulo: 'El último regional',
    texto: 'Un viernes de cada dos, la Larga distancia llega tarde a {est} y once personas pierden el último regional del día. ¿Las espera?',
    opciones: [
      o('a', 'Que espere doce minutos', 'Llegan corriendo y dan las gracias. Los que ya estaban sentados miran el reloj.', { sat: .7, r: .004, pun: -.5 }, 4),
      o('b', 'Que salga a su hora', 'Sale puntual. Desde el andén lo despiden once personas, no todas con la mano abierta.', { pun: .4, sat: -.5, r: -.003 }, 4)] },
  { id: 'dilema-boda', tren: 'l', titulo: 'Se conocieron en el coche 4',
    texto: 'Una pareja que se conoció en el {srv} quiere casarse a bordo, en marcha. Son sesenta invitados y una tuna.',
    opciones: [
      o('a', 'Reservarles un coche', 'El «sí» coincide con un túnel. Se repite a la salida.', { sat: .5, l: .003, pun: -.2 }, 2, { coste: [['gastos', .0002]] }),
      o('b', 'Ofrecerles el vestíbulo', 'Se casan entre los tornos y la floristería. La tuna pierde el tren y sigue allí.', { sat: -.2, pun: .1 }, 2)] },
  { id: 'dilema-festival', lugar: 'chica', tren: 'r', meses: [4, 5, 6, 7, 8], titulo: 'Cuarenta mil personas y un prado',
    texto: 'Un festival cerca de {pueblo} pide trenes de vuelta a las cinco de la mañana, tres noches seguidas.',
    opciones: [
      o('a', 'Poner trenes especiales', 'Vuelven todos. También vuelve el barro.', { r: .014, sat: -.3 }, 2, { coste: [['gastos', .0012]] }),
      o('b', 'Mantener el horario', 'Duermen en el andén hasta el primer tren, que sale lleno y en silencio absoluto.', { sat: -.5, r: -.003, pun: .2 }, 2)] },
  { id: 'dilema-romeria', lugar: 'pueblo', meses: [3, 4, 5, 8], titulo: 'La romería cruza la vía',
    texto: 'La romería de {pueblo} cruza por el paso a nivel desde antes de que hubiera tren. Este año son ciento veinte carretas.',
    opciones: [
      o('a', 'Cortar la línea dos horas', 'Pasan las carretas, los caballos y un tractor que no estaba invitado.', { pue: .02, sat: .2, pun: -.4 }, 2),
      o('b', 'Que crucen entre tren y tren', 'Cruzan en diecisiete turnos. La imagen llega el martes.', { pun: .1, pue: -.012, sat: -.2 }, 2)] },
  { id: 'dilema-nieve', tren: 'l', norte: true, meses: [11, 0, 1], titulo: 'Aviso de nieve',
    texto: 'Mañana nieva en el recorrido del {srv}. Puede ser un palmo o puede ser una rueda de prensa.',
    opciones: [
      o('a', 'Suprimir trenes la víspera', 'Nieva poco. Lo justo para que te lo digan.', { pun: .3, l: -.008, sat: -.5 }, 2),
      o('b', 'Salir y ver', 'Llegan casi todos. Uno llega detrás de un quitanieves y con trescientas mantas a bordo.', { pun: -.7, sat: .3, l: .004 }, 2)] },
  { id: 'dilema-calor', lugar: null, meses: [5, 6, 7], titulo: 'Cuarenta y un grados',
    texto: 'El aire acondicionado de una serie entera se rinde a partir de los cuarenta. Estamos a cuarenta y uno.',
    opciones: [
      o('a', 'Retirar los trenes y repararlos', 'Hay menos trenes y van más frescos. Los que no han cabido no lo han notado.', { l: -.008, r: -.006, sat: .5 }, 3, { coste: [['gastos', .0016]] }),
      o('b', 'Repartir agua y abanicos', 'El abanico lleva el logotipo. Se ha convertido en pieza de coleccionista.', { sat: -.8, l: .002, pun: .1 }, 3, { coste: [['gastos', .0002]] })] },
  { id: 'dilema-nombre', lugar: 'pueblo', titulo: 'Falta un nombre en el cartel',
    texto: 'El pueblo de al lado pide salir en el cartel de {est}. La vía pisa su término municipal durante cuarenta metros.',
    opciones: [
      o('a', 'Añadirlo', 'El cartel mide ahora once metros. Queda bien desde lejos.', { pue: .018, sat: -.1 }, 6, { coste: [['gastos', .0001]] }),
      o('b', 'Dejarlo como está', 'El pueblo de al lado coloca su propio cartel. En los cuarenta metros.', { pue: -.008, sat: .1 }, 6)] },
  { id: 'dilema-rodaje', lugar: 'grande', titulo: 'Silencio, se rueda',
    texto: 'Una productora quiere la estación de {est} dos semanas para una película en la que llueve mucho y nadie llega a tiempo.',
    opciones: [
      o('a', 'Cedérsela por las noches', 'Traen su propia lluvia. Se la dejan puesta.', { sat: -.4, l: .004, pun: -.1 }, 3, { ingreso: [['gastos', .0012]] }),
      o('b', 'Que busquen otra', 'La ruedan en un decorado. Dicen que quedó más realista.', { sat: .2, l: -.002 }, 3)] },
  { id: 'dilema-ciguena', lugar: 'chica', meses: [1, 2, 3, 4], titulo: 'Nido en la señal',
    texto: 'Una pareja de cigüeñas ha anidado encima de la señal de entrada de {est}. Buenas vistas, tren a la puerta y ni un vecino.',
    opciones: [
      o('a', 'Levantarles otra torre', 'Se mudan el jueves. El viernes hay otra pareja en la señal.', { sat: .3, pue: .006, pun: -.1 }, 4, { coste: [['gastos', .0004]] }),
      o('b', 'Pasar despacio hasta el verano', 'Nacen tres pollos. El mediano ya imita el cambio de agujas.', { sat: .4, pun: -.4 }, 4)] },
  { id: 'dilema-naranjas', lugar: 'pueblo', titulo: 'Fruta en el andén',
    texto: 'Una agricultora vende fruta en {est} desde una furgoneta, sin más permiso que el de su madre.',
    opciones: [
      o('a', 'Darle un puesto', 'Hay cola. Dos viajeros han perdido el tren por unas mandarinas y volverían a hacerlo.', { sat: .4, pue: .01, pun: -.15 }, 5),
      o('b', 'Pedirle que recoja', 'El andén queda despejado. La máquina de galletas sube el precio esa misma tarde.', { sat: -.3, pun: .1 }, 5, { ingreso: [['gastos', .0002]] })] },
  { id: 'dilema-equipo', lugar: 'todas', tren: 'l', titulo: 'Se juegan el ascenso',
    texto: 'El equipo de {pueblo} se juega el ascenso muy lejos de casa. Dos mil aficionados quieren ir en tren. Y volver, según.',
    opciones: [
      o('a', 'Un tren especial a precio de amigo', 'Ganan. El tren vuelve afónico y con una portería.', { l: .005, pue: .004, sat: -.4 }, 2, { ingreso: [['gastos', .0004]] }),
      o('b', 'Plazas normales, hasta agotar', 'Se agotan en cuatro minutos. El resto lo sigue por la radio del vestíbulo.', { l: .002, sat: -.2, r: -.002 }, 2)] },
  { id: 'dilema-reloj', lugar: 'pueblo', titulo: 'Cuatro minutos',
    texto: 'El reloj de {est} adelanta cuatro minutos desde hace décadas. Medio pueblo vive con esa hora y nunca ha perdido un tren.',
    opciones: [
      o('a', 'Ponerlo en hora', 'El primer lunes, catorce personas ven salir el tren. Puntual, eso sí.', { pun: .25, pue: -.008 }, 5),
      o('b', 'No tocarlo', 'El pueblo sigue cuatro minutos por delante del resto del país.', { sat: .4, pun: -.15 }, 5)] },
  { id: 'dilema-cuadrante', lugar: null, meses: [0, 1, 2, 3], titulo: 'El cuadrante de verano',
    texto: 'Los maquinistas piden conocer sus turnos con dos meses de antelación. Ahora los conocen con dos días.',
    opciones: [
      o('a', 'Cerrarlos en primavera', 'Por primera vez alguien reserva en abril las vacaciones de agosto. Y son en agosto.', { pun: .5, sat: .1 }, 5, { coste: [['gastos', .0015]] }),
      o('b', 'Seguir ajustando sobre la marcha', 'Cuadra todo menos los martes.', { pun: -.4 }, 5, { ingreso: [['gastos', .0007]] })] },
  { id: 'dilema-paraguas', lugar: 'grande', titulo: 'Mil cuatrocientos paraguas',
    texto: 'En objetos perdidos de {est} no cabe nada más: mil cuatrocientos paraguas, tres dentaduras y un trombón.',
    opciones: [
      o('a', 'Subastarlo todo', 'El trombón lo recupera su dueño, pujando. Las dentaduras quedan desiertas.', { sat: -.1 }, 3, { ingreso: [['gastos', .0006]] }),
      o('b', 'Prestar los paraguas cuando llueva', 'Vuelven seiscientos. Y ochenta que no eran nuestros.', { sat: .5 }, 3, { coste: [['gastos', .0003]] })] },
  { id: 'dilema-butaca', tren: 'l', titulo: 'La butaca nueva',
    texto: 'Toca renovar los asientos del {srv}. Una butaca abraza. La otra se limpia con un trapo y dura treinta años.',
    opciones: [
      o('a', 'La que abraza', 'Se duerme tan bien que cuatro viajeros al día se pasan de parada.', { sat: .7, l: .003, pun: -.1 }, 6, { coste: [['gastos', .0014]] }),
      o('b', 'La que dura', 'Está siempre limpia. Nadie se queda el tiempo suficiente para mancharla.', { sat: -.5 }, 6, { ingreso: [['gastos', .0006]] })] },
  { id: 'dilema-voz', lugar: 'todas', titulo: 'La voz de la estación',
    texto: 'La voz que anuncia los trenes en {est} se grabó en 1994 y dice «procedente» como nadie. La nueva se entiende mejor.',
    opciones: [
      o('a', 'Conservarla', 'Llegan cartas de agradecimiento. Una pregunta de qué vía sale, que no se entendió.', { sat: .4, pun: -.2 }, 4),
      o('b', 'Cambiarla', 'Se entiende todo. Hay quien baja al andén solo para decir que no es lo mismo.', { pun: .25, sat: -.3 }, 4, { coste: [['gastos', .0001]] })] },
  { id: 'dilema-anden', lugar: 'pueblo', titulo: 'Dos coches fuera',
    texto: 'El andén de {est} es más corto que el tren: los dos últimos coches paran en mitad de un trigal.',
    opciones: [
      o('a', 'Alargarlo con madera', 'Queda provisional. Como todo lo que dura.', { r: .004, pue: .006, sat: .2 }, 6, { coste: [['gastos', .0009]] }),
      o('b', 'Que avancen por dentro', 'Pasar maletas de mano en mano se convierte en la vida social del trayecto.', { sat: .1, pun: -.3 }, 6)] },
  { id: 'dilema-cerezas', lugar: null, tren: 'm', meses: [3, 4, 5], titulo: 'Las cerezas no esperan',
    texto: 'Un valle entero de cerezas pide un mercante nocturno para llegar al mercado. Tienen once días.',
    opciones: [
      o('a', 'Abrirles hueco', 'Llegan a la lonja antes que el camión. El maquinista, con una caja.', { m: .03, pun: -.25, sat: -.1 }, 3, { coste: [['gastos', .0003]] }),
      o('b', 'No tocar el programa', 'Van en camión. Las de arriba llegan cerezas; las de abajo, mermelada.', { pun: .15, m: -.01 }, 3)] },
  { id: 'dilema-coro', tren: 'cr', titulo: 'El coro de las 7.40',
    texto: 'Un coro ensaya todas las mañanas en el último coche del {srv}. Afinan bien. Son las 7.40.',
    opciones: [
      o('a', 'Dejarles el último coche', 'En diciembre ya hay público de pie. En enero, abonados.', { sat: .3, c: .002, r: .002, pun: -.15 }, 4),
      o('b', 'Pedir silencio', 'Ahora ensayan en el andén. La megafonía hace los bajos.', { sat: -.2, pun: .15 }, 4)] },
  { id: 'dilema-datos', lugar: null, titulo: 'El retraso, tren a tren',
    texto: 'Un grupo de informáticas pide los datos de puntualidad de cada tren. Ahora se publica una media anual, en un PDF, girado.',
    opciones: [
      o('a', 'Publicarlo todo', 'Aparece una web con un semáforo por tren. La consultan también en nuestras oficinas.', { sat: .7, l: -.006 }, 5),
      o('b', 'Seguir con la media', 'La media sale estupenda. Como todas las medias, no ha viajado.', { l: .003, sat: -.4 }, 5)] },
  { id: 'dilema-locomotora', lugar: 'pueblo', titulo: 'Algo grande bajo una lona',
    texto: 'En el depósito de {est} aparece una locomotora de vapor de 1943 con un nido de gorriones en la chimenea.',
    opciones: [
      o('a', 'Restaurarla', 'Funciona. Pita a las seis de la mañana, que es cuando puede el voluntario.', { sat: .5, pue: .006 }, 6, { coste: [['gastos', .0012]] }),
      o('b', 'Ponerla en la rotonda', 'Queda preciosa. Ahora la rotonda tiene atascos para hacerse la foto.', { pue: .014, sat: -.2 }, 6, { coste: [['gastos', .0002]] })] },
  { id: 'dilema-jabalies', lugar: 'chica', meses: [8, 9, 10, 11], titulo: 'Jabalíes con abono',
    texto: 'Una familia de jabalíes cruza la vía cerca de {est} todas las noches a la misma hora. Son lo más puntual del turno.',
    opciones: [
      o('a', 'Vallar el tramo', 'La valla funciona. Los jabalíes usan ahora la puerta.', { pun: .35, pue: -.004 }, 4, { coste: [['gastos', .001]] }),
      o('b', 'Pasar despacio de noche', 'Los viajeros ven jabalíes. Los jabalíes ven viajeros.', { sat: .1, pue: .005, pun: -.4 }, 4)] },
  { id: 'dilema-mercadillo', lugar: 'grande', meses: [10, 11], titulo: 'Casetas en el vestíbulo',
    texto: 'Treinta artesanos quieren montar el mercadillo de Navidad en el vestíbulo de {est}, justo donde se hace la cola.',
    opciones: [
      o('a', 'Abrirles el vestíbulo', 'Huele a almendra garrapiñada hasta en el último andén. Se pierden nueve trenes y ninguna venta.', { sat: .3, pun: -.35 }, 2, { ingreso: [['gastos', .0007]] }),
      o('b', 'Mantener el paso libre', 'Cabe todo el mundo. No hay nada que ver, pero cabe.', { pun: .2, sat: -.3 }, 2)] },
];
const DILEMA = new Map(DILEMAS.map(d => [d.id, d]));

// ── Textos de los efectos ──────────────────────────────────────────────────────────────────────
function lineasDe({ c = 0, r = 0, l = 0, m = 0, sat = 0, pun = 0, pue = 0, obra = 0 }) {
  const s = [], x = { c, r, l, m };
  const poner = (v, texto) => s.push({ texto, signo: v > 0 ? 1 : v < 0 ? -1 : 0 });
  for (const k of DEMANDA) if (Math.abs(x[k]) >= .0005) poner(x[k], `${conSigno(x[k] * 100, 1)} % de ${k === 'm' ? 'carga' : 'viajeros'} en ${NOMBRE_EJE[k]}`);
  if (Math.abs(pue) >= .0005) poner(pue, `${conSigno(pue * 100, 1)} % de viajeros en los pueblos`);
  if (Math.abs(sat) >= .05) poner(sat, `${conSigno(sat, 1)} de satisfacción`);
  if (Math.abs(pun) >= .05) poner(pun, `${conSigno(pun, 1)} de puntualidad`);
  if (obra >= .005) poner(obra, `Las obras avanzan un ${cifra(obra * 100)} % más deprisa`);
  return s;
}
const lineasResultado = r => lineasDe({ c: r.demanda['Cercanías'] - 1, r: r.demanda.Regional - 1, l: r.demanda['Larga distancia'] - 1, m: r.demanda['Mercancías'] - 1,
  pue: r.pueblos, sat: r.satisfaccion, pun: r.puntualidad, obra: r.ritmoObra - 1 });

/** Efectos en una línea: «+0,5 de satisfacción · −0,1 de puntualidad · cuesta 24.000 € al mes · 6 meses». */
function detalleOpcion(op, c) {
  const t = lineasDe(op.e).map(x => x.texto), g = c ? suma(op.coste, c) / 1e6 : 0, i = c ? suma(op.ingreso, c) / 1e6 : 0;
  if (g >= .00005) t.push(`cuesta ${euros(g)} al mes`);
  if (i >= .0005) t.push(`deja ${euros(i)} al mes`);
  return t.join(' · ') + ` · ${op.dura} meses`;
}

// ── El estado guardado: estado.politicas ───────────────────────────────────────────────────────
//   { v, activas:{ id:nivel }, desde:{ id:'2026-03' }, firma:{ id:'2026-05' }, alta:{ id:{ n, d, f } } (cómo estaba antes de tocarla este mes), ecos:[{ d, o, h } | { p, h }],
//     dil:null|{ id, mes, hasta, est, pueblo, srv, lugar, detalle }, vistos:{ idDilema:'2026-03' }, dicho:{ clave:'2026-03' }, mes }
const PERMANENCIA = 3;   // meses que dura como poco una política firmada
export const estadoInicial = () => ({ v: 1, activas: {}, desde: {}, firma: {}, alta: {}, ecos: [], dil: null, vistos: {}, dicho: {}, mes: null });

function rama(estado) {
  const p = estado.politicas && typeof estado.politicas === 'object' ? estado.politicas : (estado.politicas = {});
  const base = estadoInicial();
  for (const k in base) if (p[k] === undefined || (base[k] && typeof base[k] === 'object' && (!p[k] || typeof p[k] !== 'object' || Array.isArray(base[k]) !== Array.isArray(p[k])))) p[k] = base[k];   // ramas que falten o estén rotas
  for (const id of Object.keys(p.activas)) {   // partidas viejas: fuera lo que ya no exista
    const q = POR_ID.get(id), n = Math.floor(num(+p.activas[id]));
    if (!q || n < 1) { delete p.activas[id]; delete p.desde[id]; delete p.firma[id]; } else p.activas[id] = Math.min(n, q.niveles.length);
  }
  if (p.dil && !DILEMA.has(p.dil.id)) p.dil = null;
  p.ecos = p.ecos.filter(x => x && Number.isFinite(x.h));
  return p;
}
// Lectura sin tocar nada: vale también con un estado vacío.
const leer = estado => { const p = estado?.politicas; return rama({ politicas: p && typeof p === 'object' ? { ...p, activas: { ...p.activas }, desde: { ...p.desde }, firma: { ...p.firma } } : null }); };
const nivelDe = (estado, dado) => num(dado, num(estado?.carrera?.nivel, 14));

function extrasDe(p, mes) {
  const salida = [];
  for (const x of p.ecos ?? []) {
    if (mes !== null && x.h < mes) continue;
    if (x.p) { const q = POR_ID.get(x.p)?.resaca; if (q) salida.push({ e: q }); }
    else { const q = DILEMA.get(x.d)?.opciones.find(y => y.id === x.o); if (q) salida.push(q); }
  }
  return salida;
}

/**
 * Firmar, cambiar o quitar una política (nivel 0). Lo aplica el siguiente cierre de mes.
 * Lo firmado y deshecho dentro del mismo mes no deja rastro ni gasto.
 */
export function fijar(estado, id, nivel, { fecha, nivelCarrera, foto } = {}) {
  const q = POR_ID.get(id);
  if (!q) return { ok: false, motivo: 'Esa política no existe.', avisos: [] };
  const p = rama(estado), antes = p.activas[id] ?? 0, n = tope(Math.floor(num(+nivel)), 0, q.niveles.length);
  if (n === antes) return { ok: true, avisos: [] };
  const mes = aMes(fecha) ?? aMes(foto?.fecha) ?? (aMes(p.mes) === null ? null : aMes(p.mes) + 1);
  const carrera = nivelDe(estado, nivelCarrera), sello = mes === null ? undefined : deMes(mes), avisos = [], reciente = p.alta[id];
  const no = motivo => ({ ok: false, motivo, avisos: [] });
  if (n > antes) {
    if (carrera < pide(q, n)) return no(`Se abre en el nivel ${pide(q, n)} de la compañía.`);
    const faltan = n - antes - (cupo(carrera) - atencion(p.activas));
    if (faltan > 0) return no(`No queda atención para esto: ${faltan === 1 ? 'falta un punto' : `faltan ${faltan} puntos`}. Quita o rebaja otra política.`);
    const tiene = x => x === id ? n : p.activas[x] ?? 0, par = INCOMPATIBLES.find(s => (s[0] === id || s[2] === id) && choca(tiene, s));
    if (par) return no(`No es compatible con «${POR_ID.get(par[0] === id ? par[2] : par[0]).nombre}». ${par[4]}`);
    p.ecos = p.ecos.filter(x => x.p !== id);
    p.alta[id] ??= { n: antes, d: p.desde[id], f: p.firma[id] };   // la puesta en marcha se cobra al cerrar el mes
    if (sello) {   // subir de nivel conserva parte de lo aprendido
      const d = aMes(p.desde[id]);
      p.desde[id] = antes && d !== null ? deMes(Math.max(d, mes - Math.floor((mes - d) * antes / n))) : sello;
      p.firma[id] = sello;
    }
    p.activas[id] = n;
    avisos.push({ id: `politica-${id}-${n}-${sello ?? ''}`, tipo: 'politica', titulo: `En marcha: ${q.nombre}`, texto: `${q.niveles[n - 1].nombre}. ${q.niveles[n - 1].detalle} ${q.contra}`, peso: 1 });
    return { ok: true, avisos };
  }
  // Rebajar o quitar. Lo que se subió este mismo mes se deshace sin más.
  const suelo = reciente ? reciente.n : antes, firmada = aMes(reciente ? reciente.f : p.firma[id]);
  if (n < suelo && firmada !== null && mes !== null && mes - firmada < PERMANENCIA) return no(`Se firmó en ${nombreMes(firmada)}: hasta ${nombreMes(firmada + PERMANENCIA)} no se puede rebajar.`);
  if (reciente && n <= suelo) {
    for (const [k, v] of [['desde', reciente.d], ['firma', reciente.f]]) if (v === undefined) delete p[k][id]; else p[k][id] = v;
    delete p.alta[id];
  }
  if (n) p.activas[id] = n; else { delete p.activas[id]; delete p.desde[id]; delete p.firma[id]; }
  if (n >= suelo) return { ok: true, avisos };
  if (q.resaca && !n) {
    if (mes !== null) p.ecos.push({ p: id, h: mes + q.resaca.meses - 1 });
    avisos.push({ id: `politica-fin-${id}-${sello ?? ''}`, tipo: 'politica', titulo: `Se acaba: ${q.nombre}`, texto: q.resaca.texto, peso: 1 });
  } else avisos.push({ id: `politica-fin-${id}-${n}-${sello ?? ''}`, tipo: 'politica', titulo: `${n ? 'Se rebaja' : 'Se retira'}: ${q.nombre}`, texto: n ? `Queda en «${q.niveles[n - 1].nombre}».` : 'La circular que la retira ocupa cuatro líneas. La que la puso, once páginas.', peso: 0 });
  return { ok: true, avisos };
}

// Nombres oficiales larguísimos: en los textos cabe media estación.
const COLA = /[-\s](Puerta de Atocha.*|Clara Campoamor|Almudena Grandes|Fernando Zóbel|Julio Anguita|Intermod\..*|Daniel Castelao|Rosa Manzano|Sanz Crespo|Miguel Hernández|Los Llanos|Campo Grande|Terminal)$/;
const corto = nombre => String(nombre ?? '').replace(/-Almudena Grandes$/, '').replace(COLA, (t, x) => x.startsWith('Puerta') ? '-Puerta de Atocha' : '').trim();

// Un dilema necesita su sitio y su tren; si la red no los tiene, no sale.
function candidatos(d, c) {
  const f = c.foto, servicios = (f.servicios ?? []).filter(Boolean), estaciones = (f.estaciones ?? []).filter(e => e && e.nombre);
  let trenes = null, sitios = null;
  if (d.tren) {
    trenes = servicios.filter(s => d.tren.includes(grupoDe(s.producto)) && num(s.trenesDia) > 0 && (d.tren === 'm' || s.nombre));
    if (d.norte) trenes = trenes.filter(s => (s.paradas ?? []).some(x => c.sitio.get(x)?.lat > 41.5));   // que la nieve sea verosímil
    if (!trenes.length) return null;
  }
  if (d.lugar) {
    if (d.lugar === 'pueblo') sitios = c.pueblos.map(x => x.e).filter(e => e.nombre);
    else if (d.lugar === 'grande') sitios = estaciones.filter(e => num(e.nivel, 1) >= 2);
    else if (d.lugar === 'chica') sitios = estaciones.filter(e => num(e.nivel, 1) < 2);
    else if (d.lugar === 'enlace') {
      const l = new Set(), r = new Set();
      for (const s of servicios) { const g = grupoDe(s.producto), q = g === 'l' ? l : s.producto === 'Regional' ? r : null; if (q) for (const x of s.paradas ?? []) q.add(x); }
      sitios = estaciones.filter(e => l.has(e.id) && r.has(e.id));
    } else sitios = estaciones;
    if (!sitios.length) return null;
  }
  return { trenes, sitios };
}

function proponerDilema(p, c, semilla) {
  const mes = c.mes, sello = deMes(mes), DESCANSO = 30;
  const listos = [];
  let nuevos = 0;
  for (const d of DILEMAS) {
    if (d.meses && !d.meses.includes(mes % 12)) continue;
    const visto = aMes(p.vistos[d.id]);
    if (visto !== null && mes - visto < DESCANSO) continue;
    const q = candidatos(d, c);
    if (!q) continue;
    if (visto === null) nuevos++;
    // Lo no visto manda, y lo que solo sale en unos meses aprovecha los suyos.
    listos.push([{ d, q }, (visto === null ? 6 : 1) * (d.meses ? 12 / d.meses.length * .6 : 1)]);
  }
  if (!listos.length || azar(semilla, 'dilema', sello) > (nuevos ? .75 : .4)) return null;
  const { d, q } = elegirPeso(listos, azar(semilla, 'dilema-cual', sello));
  const e = q.sitios && elegir(q.sitios, azar(semilla, 'dilema-sitio', sello)), s = q.trenes && elegir(q.trenes, azar(semilla, 'dilema-tren', sello));
  const dil = { id: d.id, mes: sello, hasta: deMes(mes + 2) };
  if (e) {
    dil.est = corto(e.nombre);
    const n = nucleoDe(c.ix, e); dil.pueblo = n ? String(n[0]).split('/')[0] : dil.est;
    if (Number.isFinite(e.lon) && Number.isFinite(e.lat)) dil.lugar = [red(e.lon), red(e.lat)];
  }
  if (s?.nombre) dil.srv = String(s.nombre);
  dil.detalle = d.opciones.map(x => detalleOpcion(x, c));
  p.vistos[d.id] = sello;
  return dil;
}

const rellenar = (t, dil) => t.replaceAll('{est}', dil.est ?? 'la estación').replaceAll('{pueblo}', dil.pueblo ?? dil.est ?? 'aquí').replaceAll('{srv}', dil.srv ?? 'tren');
function vistaDilema(dil) {
  const d = dil && DILEMA.get(dil.id);
  if (!d) return null;
  return { id: d.id, titulo: rellenar(d.titulo, dil), texto: rellenar(d.texto, dil), donde: dil.est ?? null, lugar: dil.lugar ?? null, desde: dil.mes + '-01', hasta: dil.hasta + '-01',
    opciones: d.opciones.map((x, i) => ({ id: x.id, texto: x.texto, detalle: dil.detalle?.[i] ?? detalleOpcion(x) })) };
}
/** El dilema que espera respuesta, o null. */
export const dilemaAbierto = estado => vistaDilema(estado?.politicas?.dil);

/** Contestar al dilema abierto. Las consecuencias empiezan en el siguiente cierre de mes. */
export function decidir(estado, idDilema, idOpcion) {
  const p = rama(estado), dil = p.dil, d = dil && DILEMA.get(dil.id);
  if (!d || dil.id !== idDilema) return { ok: false, motivo: 'Ese dilema ya se resolvió.', avisos: [] };
  const op = d.opciones.find(x => x.id === idOpcion);
  if (!op) return { ok: false, motivo: 'Solo hay dos salidas, y esa no es ninguna.', avisos: [] };
  const mes = aMes(p.mes) ?? aMes(dil.mes);
  p.ecos.push({ d: d.id, o: op.id, h: mes + op.dura });
  p.dil = null;
  const aviso = { id: `${d.id}-${op.id}-${dil.mes}`, tipo: 'politica', titulo: op.texto, texto: rellenar(op.despues, dil), peso: 1 };
  if (dil.lugar) aviso.lugar = dil.lugar;
  return { ok: true, avisos: [aviso] };
}

/** Cierre de mes: efectos de lo firmado, de los dilemas y de lo que se quitó; propone el dilema siguiente. Repetir el mes no cobra nada dos veces. */
export function cerrarMes(estado, foto, { nivelCarrera } = {}) {
  const p = rama(estado), c = contexto(foto), mes = c.mes, avisos = [];
  const sello = mes === null ? null : deMes(mes), repetido = sello !== null && p.mes === sello;
  if (mes !== null) for (const id in p.activas) { p.desde[id] ??= sello; p.firma[id] ??= sello; }
  const r = efectos(p, c, extrasDe(p, mes));
  if (repetido || mes === null) return { avisos, efectos: r, dilema: vistaDilema(p.dil) };

  // Puestas en marcha
  let alta = 0;
  for (const id in p.alta) {
    const q = POR_ID.get(id), n = p.activas[id];
    const previo = num(p.alta[id]?.n);
    if (q && n) alta += Math.max(0, suma(q.niveles[n - 1].alta, c) - suma(q.niveles[previo - 1]?.alta, c));
  }
  p.alta = {};
  r.ingresoUnico = red(-alta / 1e6);

  // Lo que madura, lo que se amortiza y lo que se desmadra
  for (const id in p.activas) {
    const q = POR_ID.get(id), meses = mes - aMes(p.desde[id]);
    if (q.madura && meses + 1 === q.rampa) avisos.push({ id: `politica-madura-${id}-${sello}`, tipo: 'politica', titulo: q.madura[0], texto: q.madura[1], peso: 1 });
    if (q.amortiza && meses === q.amortiza) avisos.push({ id: `politica-pagada-${id}-${sello}`, tipo: 'politica', titulo: 'Las placas ya están pagadas', texto: 'Ocho años después, las marquesinas dejan de costar dinero y empiezan a darlo. Nadie recuerda quién lo prometió.', peso: 1 });
  }
  for (const x of r.anuladas) avisos.push({ id: `politica-anulada-${x.id}-${sello}`, tipo: 'politica', titulo: `Sin efecto: ${POR_ID.get(x.id).nombre}`, texto: x.texto, peso: 1 });
  const decir = (clave, cada, aviso) => { const d = aMes(p.dicho[clave]); if (d === null || mes - d >= cada) { p.dicho[clave] = sello; avisos.push({ id: `politica-${clave}-${sello}`, tipo: 'politica', peso: 1, ...aviso }); } };
  const peso = c.gastos ? -r.netoMes * 1e6 / c.gastos : 0;
  if (peso > .07) decir('caras', 12, { titulo: 'Las políticas pesan', texto: `Se llevan ya el ${cifra(peso * 100)} % de lo que gasta la compañía: ${euros(-r.netoMes)} al mes. Contabilidad ha dejado un papel encima de la mesa, boca arriba.` });
  if (p.activas['abono-gratis'] && Math.max(c.occ.r, p.activas['abono-gratis'] > 1 ? c.occ.c : 0) > .88) decir('llenos', 18, { titulo: 'Ya no cabe nadie más', texto: 'Los abonos gratuitos funcionan tan bien que en hora punta se viaja en contacto. Hacen falta más trenes o menos amigos.' });

  // El dilema del mes
  if (p.dil && mes >= aMes(p.dil.hasta)) {
    avisos.push({ id: `${p.dil.id}-nadie-${sello}`, tipo: 'politica', titulo: 'Se resolvió solo', texto: `Nadie contestó a «${vistaDilema(p.dil).titulo}» y la cosa siguió su curso.`, peso: 0 });
    p.dil = null;
  }
  p.ecos = p.ecos.filter(x => x.h > mes);
  p.mes = sello;
  if (!p.dil && (c.foto.servicios?.length || c.foto.estaciones?.length)) {
    p.dil = proponerDilema(p, c, foto?.semilla ?? estado.semilla ?? 0);
    if (p.dil) { const v = vistaDilema(p.dil), a = { id: `${v.id}-${sello}`, tipo: 'politica', titulo: v.titulo, texto: v.texto, peso: 2 }; if (v.lugar) a.lugar = v.lugar; avisos.push(a); }
  }
  return { avisos, efectos: r, dilema: vistaDilema(p.dil) };
}

// ── Para la interfaz ───────────────────────────────────────────────────────────────────────────
/** Ficha de una política: qué da y qué cuesta cada nivel en esta red, por sí sola y ya madura. */
function ficha(q, p, c, carrera, usados) {
  const nivel = p.activas[q.id] ?? 0, firmada = aMes(p.firma?.[q.id]);
  const niveles = q.niveles.map((x, i) => {
    const n = i + 1, r = efectos({ [q.id]: n }, c, [], { sinPueblos: true }), alta = suma(x.alta, c) / 1e6;
    const lineas = lineasResultado(r);
    if (r.costeMes) lineas.push({ texto: `Cuesta ${euros(r.costeMes)} al mes`, signo: -1 });
    if (r.ingresoMes) lineas.push({ texto: `Ingresa ${euros(r.ingresoMes)} al mes`, signo: 1 });
    if (q.ayuda && r.ayudaMes) lineas.push({ texto: `${q.quien}: ${euros(r.ayudaMes)}`, signo: 1 });
    if (alta >= .0005) lineas.push({ texto: `Ponerlo en marcha: ${euros(alta)}`, signo: -1 });
    return { nivel: n, nombre: x.nombre, detalle: x.detalle, abierto: carrera >= pide(q, n), pide: pide(q, n), costeMes: r.costeMes, ingresoMes: r.ingresoMes, ayudaMes: r.ayudaMes, netoMes: r.netoMes, alta: red(alta), lineas,
      formula: formula(x.coste) + (x.ingreso ? '. Ingresa ' + formula(x.ingreso) : '') };
  });
  const nombre = id => POR_ID.get(id).nombre, otro = s => s[0] === q.id ? s[2] : s[0], mia = s => s[0] === q.id || s[2] === q.id;
  let bloqueo = null;
  if (carrera < q.desde) bloqueo = `Se abre en el nivel ${q.desde} de la compañía.`;
  else if (!nivel) {
    const par = INCOMPATIBLES.find(s => mia(s) && (s[0] === q.id ? s[1] : s[3]) === 1 && (p.activas[otro(s)] ?? 0) >= (s[0] === q.id ? s[3] : s[1]));
    if (par) bloqueo = `No es compatible con «${nombre(otro(par))}». ${par[4]}`;
    else if (usados >= cupo(carrera)) bloqueo = 'No queda atención: quita o rebaja otra política.';
  }
  const hasta = nivel && firmada !== null && c.mes !== null && c.mes - firmada < PERMANENCIA && c.mes !== firmada ? deMes(firmada + PERMANENCIA) : null;
  return { id: q.id, nombre: q.nombre, familia: q.familia, explica: q.explica, contra: q.contra, pequena: q.pequena, desde: q.desde, abierta: carrera >= q.desde, nivel, desdeFecha: p.desde?.[q.id] ?? null, fijaHasta: hasta,
    rampa: q.rampa ?? 1, bloqueo, niveles,
    sinergias: SINERGIAS.filter(mia).map(s => ({ con: nombre(otro(s)), id: otro(s), texto: s[5], ahora: (p.activas[otro(s)] ?? 0) > 0 })),
    choques: [...INCOMPATIBLES.filter(mia).map(s => ({ con: nombre(otro(s)), id: otro(s), texto: s[4], incompatible: true, ahora: (p.activas[otro(s)] ?? 0) > 0 })),
      ...CHOQUES.filter(mia).map(s => ({ con: nombre(otro(s)), id: otro(s), texto: s[5], incompatible: false, ahora: (p.activas[otro(s)] ?? 0) > 0 }))] };
}

/** Todo lo que pinta la interfaz. No escribe nada y admite estado y foto vacíos. */
export function verPoliticas(estado, foto, { nivelCarrera } = {}) {
  const p = leer(estado), c = contexto(foto), carrera = nivelDe(estado, nivelCarrera), usados = atencion(p.activas), total = cupo(carrera);
  const r = efectos(p, c, extrasDe(p, c.mes), { sinPueblos: true }), lineas = lineasResultado(r);
  return {
    cupo: total, usados, libres: Math.max(0, total - usados), activas: Object.keys(p.activas).length,
    resumen: { costeMes: r.costeMes, ingresoMes: r.ingresoMes, ayudaMes: r.ayudaMes, netoMes: r.netoMes, lineas, sinergias: r.sinergias, choques: r.choques },
    familias: FAMILIAS.map(f => ({ ...f, politicas: POLITICAS.filter(q => q.familia === f.id).map(q => ficha(q, p, c, carrera, usados)) })),
    dilema: dilemaAbierto(estado),
  };
}
