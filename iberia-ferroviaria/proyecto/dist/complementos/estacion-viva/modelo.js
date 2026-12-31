// Estación viva · el modelo físico. Colas, densidad, vías, ventas y satisfacción.
// ESM puro y determinista: ni DOM, ni red, ni reloj, ni azar. Todo se calcula en
// viajeros, metros cuadrados, minutos y euros. Un viajero es una persona que sube
// o baja; un transbordo cuenta dos veces, como en las estadísticas del sector.
//
// ── De dónde salen los números ────────────────────────────────────────────────
// [1] Anuario del Ferrocarril 2026 (Vía Libre / FFE), «Viajeros subidos y bajados
//     por estaciones», larga y media distancia, 2024:
//     https://vialibre-ffe.com/pdf/Anuario2026/2026_OFE_03.pdf (págs. 40 y 41)
//     https://vialibre-ffe.com/pdf/Anuario2026/2026_OFE_04.pdf (págs. 54 y 55)
//     Atocha 23,42 + 3,28 M · Sants 13,90 + 7,07 M · Chamartín 14,07 + 3,74 M
//     Santa Justa 5,19 + 4,64 M · Sorolla 6,61 M · Delicias 4,11 M · Córdoba 2,85 + 2,71 M
// [2] CNMC, STP/DTSP/063/24, instrucción de capacidad en estaciones, notas 5 a 9:
//     https://cnmc.es/sites/default/files/5713909.pdf (págs. 13 a 15)
//     Adif AV toma 0,5 personas/m² como el 100 % del aforo de una sala de embarque.
//     Fluido hasta el 50 %, precaución hasta el 75 %, saturación hasta el 100 % y
//     seguridad por encima. Con 20 minutos de retraso en punta, las salas de Atocha y
//     Chamartín pasan de cómodas a saturadas: aquí ocurre igual, porque el retraso
//     alarga la estancia (ley de Little).
// [3] Network Rail, NR/GN/CIV/100/03 «Station Capacity Planning», tablas 1.2 y 3.4:
//     https://www.networkrail.co.uk/wp-content/uploads/2023/12/NR-GN-CIV-100-03-Station-Capacity-Planning-guidance.pdf
//     Espera en andén, 0,93 m² por persona. Tornos, 25 personas/min, 12 con maleta.
//     Escaleras, 35 personas/min y metro de ancho. Mecánicas, 100 personas/min y metro.
// [4] J. J. Fruin, «Pedestrian Planning and Design» (1971): niveles A a F en espera.
// [5] Adif y Adif AV, convenios 2026-2030, «Alquileres y servicios» previstos en 2026:
//     78,7 M€ y 118,8 M€. BOE-A-2026-26555 y BOE-A-2026-26554 (18-12-2026).
//     Entre las redes, unos 197 M€ al año de locales, publicidad, suelo y aparcamiento.
// [6] Chamartín, junio de 2026: 560 M€, de unos 4.000 a 18.000 m² de vestíbulo principal,
//     de 6 a 12 vías de alta velocidad y 46,2 M de viajeros en 2025 con Cercanías:
//     https://www.lamoncloa.gob.es/serviciosdeprensa/notasprensa/transportes-movilidad-sostenible/paginas/2026/010626-lopez-sanchez-fin-obras-chamartin.aspx
// [7] Aparcamientos: 55 estaciones, unas 22.000 plazas, 246 M€ en diez años
//     (https://forbes.es/?p=387814): unos 1.100 € por plaza y año.
// [8] Tiempo y gasto: con 30 a 60 min libres se gasta un 118 % más que con menos de 30
//     (Pragma, https://pragmauk.squarespace.com/insights-news/2022/04/30/spending-pennies).
//     Network Rail mide 19 minutos de estancia media en sus estaciones.
// [9] Control de equipajes: un carril de aeropuerto despacha unas 150 personas/h (objetivo
//     de 230 de la TSA). En el tren no hay líquidos, ni abrigos, ni zapatos. NO hay dato
//     público de Adif: los 480 por carril y hora son una hipótesis, calibrada para que
//     Atocha funcione con entre 8 y 10 carriles en una punta corriente.
// Lo que no lleva número entre corchetes es criterio de diseño, no un dato.
//
// ── Fórmulas ──────────────────────────────────────────────────────────────────
// Cola M/G/c: aproximación de Sakasegawa con la corrección de Allen y Cunneen, más la
// transformación de coordenadas de Kimber y Hollis (la del Highway Capacity Manual) para
// que siga siendo finita cuando llega más gente de la que cabe:
//     W = T/4 · [ (ρ−1) + √( (ρ−1)² + 8A/T ) ],   A = τ·V·ρ^(√(2c+2)−1) / c
// Con ρ pequeña es la cola estacionaria; con ρ > 1, la fila crece de forma lineal.
// Lo que no se atiende en una hora pasa a la siguiente: por eso un puente se tuerce poco a poco.

export const VERSION = 1;

export const acotar = (n, a, b) => Math.max(a, Math.min(b, n));
export const redondear = (n, d = 0) => { const k = 10 ** d; return Math.round(n * k) / k; };
const finito = (v, porDefecto, a = 0, b = 1e12) => {
  const n = typeof v === 'boolean' ? Number(v) : typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) ? acotar(n, a, b) : porDefecto;
};
/** 465 → «07:45». */
export const reloj = minuto => {
  const t = ((Math.floor(minuto) % 1440) + 1440) % 1440;
  return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
};
/** Número estable entre 0 y 1 a partir de cualquier lista de claves. Sustituye al azar. */
export function sorteo(...claves) {
  let h = 0x811c9dc5;
  for (const c of claves.join('·')) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

// ───────────────────────────────────────────────────────────── tipos de estación
// control: parte de quienes suben que pasa por el escáner, si lo hay.
// antelacion: minutos que se llega antes. transito: minutos que tarda en irse quien baja.
// sala: parte de esa espera que se hace en el vestíbulo y no en el andén.
// gasto: € por viajero que compra, con tiendas de sobra. canon: € que deja cada viajero servido.
// fraude: viajeros que se cuelan si no hay tornos. plazas: por salida. via: minutos que un tren ocupa la vía. torno: personas/min.
export const TIPOS = {
  av: {nombre: 'Alta velocidad', control: 1, antelacion: 27, sala: .95, transito: 5, gasto: 9, canon: 1.02, plazas: 370, via: 24, largo: 400, ancho: 9, torno: 12, anden: .8, servicioPublico: 0, frecuencia: 38, fraude: .005},
  mixta: {nombre: 'Larga distancia y Cercanías', control: .42, antelacion: 16, sala: .8, transito: 4.5, gasto: 5.4, canon: .5, plazas: 420, via: 11, largo: 320, ancho: 8, torno: 16, anden: .9, servicioPublico: .18, frecuencia: 95, fraude: .05},
  cercanias: {nombre: 'Cercanías', control: .3, antelacion: 7, sala: .4, transito: 3, gasto: 2.6, canon: .17, plazas: 700, via: 2.6, largo: 205, ancho: 7, torno: 25, anden: 1, servicioPublico: .55, frecuencia: 90, fraude: .11},
  regional: {nombre: 'Regional', control: .4, antelacion: 14, sala: .7, transito: 4, gasto: 3.4, canon: .36, plazas: 230, via: 9, largo: 210, ancho: 6, torno: 16, anden: 1, servicioPublico: .7, frecuencia: 16, fraude: .05},
  apeadero: {nombre: 'Apeadero', control: .3, antelacion: 9, sala: .4, transito: 2, gasto: 1.2, canon: .3, plazas: 180, via: 4, largo: 110, ancho: 4, torno: 16, anden: 1, servicioPublico: .95, frecuencia: 9, fraude: .12}
};

/** Aforo de confort que usa Adif AV en las salas de embarque, en personas por m² [2]. */
export const AFORO_EMBARQUE = .5;
/** Metros cuadrados por persona en espera de andén [3]. */
export const AREA_ANDEN = .93;
/** Viajeros por hora y carril de control. Hipótesis calibrada [9]. */
export const RITMO_CONTROL = 480;
const HORAS_SERVICIO = 18;

/** Nivel de servicio de Fruin en zonas de espera, por m² disponibles para cada persona [4]. */
export function nivelFruin(m2PorPersona) {
  const m = m2PorPersona;
  return m >= 1.21 ? 'A' : m >= .93 ? 'B' : m >= .65 ? 'C' : m >= .28 ? 'D' : m >= .19 ? 'E' : 'F';
}
/** Las cuatro situaciones que distingue Adif AV [2]. */
export function situacion(ocupacion) {
  return ocupacion <= .5 ? 'fluido' : ocupacion <= .75 ? 'precaución' : ocupacion <= 1 ? 'saturación' : 'seguridad';
}

// ─────────────────────────────────────────────────────────────── perfil horario
// Reparto de los viajes por horas (de 0 a 23), en tanto por mil. La forma es verosímil,
// no oficial: doble punta suave en alta velocidad, triple y afilada en Cercanías.
const CURVAS = {
  av: {
    subidas: [0, 0, 0, 0, 0, 6, 52, 84, 82, 66, 57, 58, 60, 56, 62, 66, 69, 76, 84, 70, 38, 12, 2, 0],
    bajadas: [4, 0, 0, 0, 0, 0, 6, 32, 62, 78, 70, 62, 58, 60, 58, 60, 60, 66, 74, 80, 72, 58, 32, 8]
  },
  mixta: {
    subidas: [1, 0, 0, 0, 0, 10, 54, 88, 80, 58, 50, 50, 52, 58, 68, 66, 62, 74, 80, 66, 46, 24, 10, 3],
    bajadas: [4, 0, 0, 0, 0, 4, 26, 76, 92, 68, 54, 50, 50, 54, 66, 64, 58, 66, 76, 72, 56, 38, 19, 7]
  },
  cercanias: {
    subidas: [2, 0, 0, 0, 0, 16, 72, 112, 86, 48, 38, 38, 42, 54, 82, 72, 54, 76, 88, 58, 34, 18, 7, 3],
    bajadas: [5, 0, 0, 0, 0, 6, 50, 108, 104, 56, 40, 38, 40, 50, 80, 76, 56, 70, 86, 64, 37, 20, 9, 5]
  },
  regional: {
    subidas: [0, 0, 0, 0, 0, 6, 62, 104, 70, 54, 52, 46, 50, 62, 90, 82, 62, 72, 86, 56, 32, 11, 3, 0],
    bajadas: [2, 0, 0, 0, 0, 0, 24, 88, 104, 66, 54, 50, 50, 58, 84, 78, 58, 66, 80, 68, 42, 20, 7, 1]
  },
  apeadero: {
    subidas: [0, 0, 0, 0, 0, 0, 90, 160, 110, 60, 50, 40, 40, 60, 90, 80, 50, 60, 70, 40, 0, 0, 0, 0],
    bajadas: [0, 0, 0, 0, 0, 0, 30, 70, 80, 60, 50, 50, 60, 70, 110, 100, 60, 80, 90, 60, 30, 0, 0, 0]
  }
};
/** Cuánta gente viaja según el día, frente a la media diaria del año. */
export const DIAS = {
  medio: {nombre: 'Día medio del año', av: 1, mixta: 1, cercanias: 1, regional: 1, apeadero: 1},
  laborable: {nombre: 'Laborable', av: 1, mixta: 1.06, cercanias: 1.18, regional: 1.1, apeadero: 1.05},
  viernes: {nombre: 'Viernes', av: 1.24, mixta: 1.18, cercanias: 1.2, regional: 1.25, apeadero: 1.2},
  sabado: {nombre: 'Sábado', av: .82, mixta: .72, cercanias: .58, regional: .75, apeadero: .8},
  domingo: {nombre: 'Domingo', av: 1.12, mixta: .82, cercanias: .5, regional: .95, apeadero: .95},
  puente: {nombre: 'Salida de puente', av: 1.55, mixta: 1.36, cercanias: .82, regional: 1.4, apeadero: 1.5}
};
const normal = lista => { const s = lista.reduce((a, b) => a + b, 0) || 1; return lista.map(x => x / s); };
const cachePerfil = new Map();
/**
 * Las 24 horas de una estación: tanto por uno del día en cada hora.
 * @returns {{tipo:string, dia:string, factor:number, total:number[], subidas:number[], bajadas:number[], trenes:number[], horaPunta:number, fraccionPunta:number}}
 */
export function perfilHorario(tipo = 'av', dia = 'medio') {
  const t = Object.hasOwn(CURVAS, tipo) ? tipo : 'av', d = Object.hasOwn(DIAS, dia) ? dia : 'medio', clave = t + '/' + d;
  if (!cachePerfil.has(clave)) {
    // En puente, la salida se adelanta a media mañana; en domingo, la vuelta es por la tarde.
    const giro = (h, peso) => d === 'puente' ? peso * (1 + .55 * Math.exp(-(((h - 15.5) / 3) ** 2)))
      : d === 'domingo' ? peso * (h < 10 ? .45 : 1 + .5 * Math.exp(-(((h - 18.5) / 2.6) ** 2)))
      : d === 'sabado' ? peso * (h < 9 ? .5 : 1) : d === 'viernes' ? peso * (1 + .35 * Math.exp(-(((h - 17) / 2.4) ** 2))) : peso;
    const subidas = normal(CURVAS[t].subidas.map((p, h) => giro(h, p))), bajadas = normal(CURVAS[t].bajadas.map((p, h) => giro(h, p)));
    const total = subidas.map((x, h) => (x + bajadas[h]) / 2);
    // Los trenes se reparten algo mejor que la gente: hay valle, pero no se vacía el horario.
    const trenes = normal(total.map((x, h) => x > 0 ? .6 * x + .4 / HORAS_SERVICIO : 0));
    const horaPunta = subidas.indexOf(Math.max(...subidas));
    cachePerfil.set(clave, {tipo: t, dia: d, factor: DIAS[d][t], total, subidas, bajadas, trenes, horaPunta, fraccionPunta: total[horaPunta]});
  }
  const p = cachePerfil.get(clave);
  return {...p, total: [...p.total], subidas: [...p.subidas], bajadas: [...p.bajadas], trenes: [...p.trenes]};
}
const perfilDe = (tipo, dia) => { if (!cachePerfil.has(tipo + '/' + dia)) perfilHorario(tipo, dia); return cachePerfil.get(tipo + '/' + dia); };
/** Interpola una curva de 24 horas en una hora decimal; cada valor manda en su media hora. */
const enHora = (curva, hora) => {
  const h = (((hora - .5) % 24) + 24) % 24, i = Math.floor(h), f = h - i;
  return curva[i] * (1 - f) + curva[(i + 1) % 24] * f;
};

// ─────────────────────────────────────────────────────────── estado de la estación
/** Vestíbulo útil para viajeros según andenes y nivel (0-5). Da 4.100 m² para el Chamartín
 *  de 2022 (11 andenes, nivel 1), 26.000 para el de 2026 (nivel 5) y 8.700 para Atocha. */
export const vestibuloPorNivel = (andenes, nivel) => 110 * Math.max(1, andenes) ** 1.1 * (1 + nivel) ** 1.5;

/**
 * Completa y sanea una estación. Basta con los campos de `evaluarEstacion`; lo que falte
 * se deduce de `nivel` y `andenes`. Nunca modifica lo que recibe.
 */
export function completar(x = {}) {
  x = x && typeof x === 'object' ? x : {};
  const nivel = finito(x.nivel, 1, 0, 5), controles = finito(x.controles, 0, 0, 200);
  const tipo = Object.hasOwn(TIPOS, x.tipo) ? x.tipo : controles > 0 ? 'av' : 'regional', t = TIPOS[tipo];
  const andenes = finito(x.andenes, 1, 0, 60), locales = finito(x.locales, 0, 0, 2000);
  const largo = finito(x.largoAnden, Math.round(t.largo * Math.min(1.1, .7 + .1 * nivel)), 20, 800);
  const vestibuloM2 = finito(x.vestibuloM2, vestibuloPorNivel(andenes, nivel), 12, 5e5);
  return {
    nombre: typeof x.nombre === 'string' ? x.nombre : 'Estación', tipo, nivel, controles, andenes, locales, vestibuloM2,
    viajerosDia: finito(x.viajerosDia, 0, 0, 1e9), salidasDia: finito(x.salidasDia, 0, 0, 1e5),
    vias: finito(x.vias, andenes ? Math.max(1, andenes * 1.85) : 0, 0, 120),
    largoAnden: largo, anchoAnden: finito(x.anchoAnden, t.ancho + .5 * nivel, 2, 30),
    m2Local: finito(x.m2Local, 95, 5, 5000),
    tornos: finito(x.tornos, 0, 0, 500),
    ritmoControl: finito(x.ritmoControl, RITMO_CONTROL, 30, 3000),
    escaleras: finito(x.escaleras, Math.floor(1 + nivel / 2), 0, 40), mecanicas: finito(x.mecanicas, nivel >= 2 ? Math.floor(nivel) - 1 : 0, 0, 40),
    ascensores: finito(x.ascensores, nivel >= 1 ? 1 : 0, 0, 40),
    plazasTren: finito(x.plazasTren, Math.round(t.plazas * acotar(largo / t.largo, .4, 1.25)), 20, 2000),
    aparcamiento: finito(x.aparcamiento, Math.round(vestibuloM2 * [.02, .06, .1, .13, .15, .16][Math.round(nivel)]), 0, 20000),
    bicis: finito(x.bicis, 0, 0, 20000),
    climatizacion: finito(x.climatizacion, nivel >= 2 ? 1 : 0, 0, 1), marquesina: finito(x.marquesina, nivel >= 1 ? 1 : 0, 0, 1),
    aseos: finito(x.aseos, Math.min(1, .35 + nivel * .2), 0, 1), paneles: finito(x.paneles, Math.min(1, nivel * .34), 0, 1),
    salaClub: finito(x.salaClub, 0, 0, 1), fachada: finito(x.fachada, 0, 0, 1), imagen2027: finito(x.imagen2027, 0, 0, 1),
    intercambiador: finito(x.intercambiador, 0, 0, 1), solar: finito(x.solar, 0, 0, 1),
    limpieza: finito(x.limpieza, 1, 0, 2), conservacion: finito(x.conservacion, 85, 0, 100),
    puntualidad: finito(x.puntualidad, 88, 0, 100), renta: finito(x.renta, 1, .3, 3),
    turnos: ['todos', 'medidos', 'justos'].includes(x.turnos) ? x.turnos : 'todos',
    dia: Object.hasOwn(DIAS, x.dia) ? x.dia : 'medio', temperatura: finito(x.temperatura, 20, -30, 50),
    retraso: finito(x.retraso, 0, 0, 600), estorbo: finito(x.estorbo, 0, 0, .9), factorDemanda: finito(x.factorDemanda, 1, 0, 20)
  };
}

// ──────────────────────────────────────────────────────────────────────── colas
/**
 * Espera media de una cola M/G/c durante un periodo, en minutos. Finita siempre.
 * @param {{porMinuto:number, ritmo:number, puestos:number, periodo?:number, variabilidad?:number}} q
 *   porMinuto: llegadas/min. ritmo: servicio/min de cada puesto. variabilidad: (Ca²+Cs²)/2.
 */
export function esperaCola({porMinuto, ritmo, puestos, periodo = 60, variabilidad = 1}) {
  if (!(porMinuto > 0) || !(puestos > 0) || !(ritmo > 0)) return 0;
  const rho = porMinuto / (ritmo * puestos), A = variabilidad / ritmo * Math.min(1, rho) ** (Math.sqrt(2 * puestos + 2) - 1) / puestos;
  return periodo / 4 * (rho - 1 + Math.sqrt((rho - 1) ** 2 + 8 * A / periodo));
}
/** Espera exacta M/M/c (Erlang C), en minutos. Sirve para contrastar la aproximación. */
export function esperaErlangC({porMinuto, ritmo, puestos}) {
  const a = porMinuto / ritmo;
  if (a >= puestos) return Infinity;
  let suma = 1, termino = 1;
  for (let k = 1; k < puestos; k++) { termino *= a / k; suma += termino; }
  const ultimo = termino * a / puestos * puestos / (puestos - a);
  return ultimo / (suma + ultimo) / (puestos * ritmo - porMinuto);
}
const COLA_MAXIMA = 180;       // A partir de tres horas, la gente ya ha llamado a su cuñado.
const PICO = 1.15;             // El peor cuarto de hora frente a la media de su hora.
// La gente no llega al control de una en una, sino por trenes: 200 viajeros del de las ocho
// son una oleada. El índice de dispersión de las llegadas crece con la carga de cada tren.
const variabilidadControl = porTren => 1.1 + .3 * porTren;

/** Carriles abiertos según los turnos: abrirlos todos siempre es cómodo y caro. */
export function carrilesAbiertos(e, porMinuto, variabilidad = 2) {
  if (e.turnos === 'todos' || e.controles <= 1) return e.controles;
  // Se abre el siguiente cuando la espera prevista pasa de 4 minutos, o de 9 si se va justo.
  const limite = e.turnos === 'justos' ? 9 : 4, ritmo = e.ritmoControl / 60;
  let n = Math.min(e.controles, 1); while (n < e.controles && esperaCola({porMinuto, ritmo, puestos: n, variabilidad}) > limite) n = Math.min(e.controles, n + 1);
  return n;
}
/** Minutos que añade la fila que ya había al empezar un periodo de `horas`, mientras se va o crece. */
function herencia(fila, llegan, cabe, horas = 1) {
  if (!(fila > 0) || !(cabe > 0)) return 0;
  const baja = (cabe - llegan) * horas, queda = baja <= 0 ? fila : baja >= fila ? fila * fila / baja / 2 : fila - baja / 2;
  return queda / cabe * 60;
}

// ──────────────────────────────────────────────────────── una hora de la estación
/** Minutos para vaciar un andén tras la llegada de un tren [3]. El factor .8 es por las maletas. */
function desalojo(e, bajan) {
  const flujo = .8 * (e.escaleras * 1.8 * 35 + e.mecanicas * 100) + e.ascensores * 9 + 25;
  return bajan / flujo;
}
/** m² de vestíbulo donde de verdad se puede estar: ni mostradores, ni pasos, ni colas de café. */
export const areaUtil = e => Math.max(e.vestibuloM2 * .28, e.vestibuloM2 * .62 - e.locales * 18) * (1 - e.estorbo);
const areaAnden = e => Math.max(6, e.largoAnden * Math.max(.8, e.anchoAnden - 1) * .7);
const personasAnden = (e, t, suben, bajan, trenesHora) => {
  if (!(e.andenes > 0) || !(trenesHora > 0)) return 0;
  const juntos = 1 + Math.min(1, trenesHora / e.andenes * (t.via + 2) / 60);
  return (suben * t.anden + bajan * .7) / trenesHora * juntos;
};

/** Todo lo que pasa en una hora: el corazón del modelo. `s` son las fracciones del día. */
function hora(e, s, factor, opciones = {}) {
  const t = TIPOS[e.tipo], v = e.viajerosDia * e.factorDemanda * factor;
  const suben = v * .5 * s.subidas, bajan = v * .5 * s.bajadas, trenesHora = e.salidasDia * s.trenes;
  const control = e.controles > 0 ? t.control : 0;
  const llegan = suben * control / 60 * PICO, variabilidad = variabilidadControl(trenesHora > 0 ? suben * control / trenesHora : 0), fila = opciones.fila || 0;
  // La fila que dejó la hora anterior sigue ahí: se atiende primero.
  const abiertos = carrilesAbiertos(e, llegan + fila / 60, variabilidad), cabe = abiertos * e.ritmoControl, quedan = control ? Math.max(0, fila + suben * control - cabe) : 0;
  const colaControl = Math.min(COLA_MAXIMA, esperaCola({porMinuto: llegan, ritmo: e.ritmoControl / 60, puestos: abiertos, variabilidad}) + herencia(fila, suben * control, cabe));
  // Los tornos reciben a quien sube y, sobre todo, a los trenes enteros que bajan.
  const porTorno = (suben + bajan) / 60 * PICO;
  const colaTornos = Math.min(COLA_MAXIMA, esperaCola({porMinuto: porTorno, ritmo: t.torno, puestos: e.tornos, periodo: 60, variabilidad: 2.2}));
  // Vías: cada tren es un cliente que ocupa la suya; el horario reduce la variabilidad.
  const porTren = trenesHora > 0 ? bajan / trenesHora : 0, desalojoMin = e.andenes > 0 ? desalojo(e, porTren) : 0;
  const ocupaVia = t.via + desalojoMin + 3, usoVias = e.vias > 0 ? trenesHora * ocupaVia / 60 / e.vias : trenesHora > 0 ? 9 : 0;
  const esperaVia = Math.min(60, esperaCola({porMinuto: trenesHora / 60, ritmo: 1 / ocupaVia, puestos: e.vias, variabilidad: .3}));
  const retraso = e.retraso + esperaVia + (100 - e.puntualidad) * .09;
  const cola = Math.min(COLA_MAXIMA, colaControl + colaTornos);
  // Ley de Little. Quien teme la cola sale antes de casa; el retraso deja a todos dentro.
  const estancia = Math.min(300, t.antelacion + .6 * cola + e.retraso + .5 * esperaVia);
  const dentro = (suben / 60 * estancia * t.sala + bajan / 60 * t.transito) * 1.08;
  const util = areaUtil(e), densidad = dentro / util, enAnden = personasAnden(e, t, suben, bajan, trenesHora), aAnden = areaAnden(e);
  const ocupVestibulo = densidad / AFORO_EMBARQUE, ocupAnden = enAnden * AREA_ANDEN / aAnden;
  return {
    suben, bajan, trenesHora, abiertos, quedan, cola, colaControl, colaTornos, enCola: suben * control / 60 * colaControl, usoControl: abiertos > 0 ? llegan / (abiertos * e.ritmoControl / 60) : 0,
    estancia, libre: Math.max(0, t.antelacion - .4 * cola - 5 + Math.min(40, e.retraso) * .6), dentro, densidad,
    enAnden, ocupVestibulo, ocupAnden, m2Vestibulo: dentro > 0 ? util / dentro : 99, m2Anden: enAnden > 0 ? aAnden / enAnden : 99,
    ocupacion: Math.max(ocupVestibulo, ocupAnden), desalojoMin, usoVias, esperaVia, retraso
  };
}

// ──────────────────────────────────────────────────────────────────────── ventas
/** Parte de los viajeros-gasto que se convierte en compra con `libre` minutos [8]. */
export const conversion = libre => 1 - Math.exp(-((Math.max(0, libre) / 28) ** 1.2));
const NECESARIOS = 45;         // m² comerciales por cada mil viajeros diarios para cubrir dos tercios de la demanda.
const VENTA_MINIMA = 10;       // € por m² y día por debajo de los cuales un local no aguanta abierto.
/** Oferta comercial: parte de la demanda cubierta y locales que siguen con la persiana subida. */
function comercio(e, viajeros) {
  const t = TIPOS[e.tipo], m2 = e.locales * e.m2Local, demanda = viajeros * t.gasto * .28;
  if (!(m2 > 0) || !(viajeros > 0)) return {m2, abiertos: m2 > 0 ? .1 : 0, cobertura: 0};
  const abiertos = acotar(Math.sqrt(demanda / m2 / (VENTA_MINIMA * e.renta)), .1, 1);
  // Con menos de unos 140 € de demanda al día no abre ni el quiosco.
  const mercado = 1 - Math.exp(-demanda / 140);
  return {m2, abiertos, cobertura: mercado * (1 - Math.exp(-m2 * abiertos / (NECESARIOS * viajeros / 1000)))};
}

// ────────────────────────────────────────────────────────────────── satisfacción
// Cada nota va de 0 a 100. El peor de los dos agobios (cola y apretura) pesa aparte:
// nadie recuerda lo bonito que era el techo si perdió el tren.
const PESOS = {espera: .25, espacio: .19, servicio: .2, confort: .2, comercio: .07, acceso: .09};
function notas(e, h, cobertura) {
  const t = TIPOS[e.tipo];
  const calor = Math.max(0, e.temperatura - 27) * 3.4, frio = Math.max(0, 9 - e.temperatura) * 2.2;
  const intemperie = Math.min(60, (calor + frio) * (1 - .85 * e.climatizacion));
  const confort = 4 + 2.5 * e.nivel + 9 * e.climatizacion + 7 * e.marquesina + 8 * e.aseos + 9 * e.paneles + 8 * e.limpieza ** .6 + 4 * e.salaClub
    + 7 * e.fachada + 6 * e.imagen2027 + .16 * e.conservacion - intemperie - 6 * Math.max(0, e.renta - 1) - 28 * e.estorbo;
  return {
    espera: 100 * Math.exp(-((h.cola / 16) ** 1.4)),
    espacio: 100 / (1 + (h.ocupacion / 1.08) ** 3.6),
    servicio: Math.max(0, (18 + 82 * (1 - Math.exp(-e.salidasDia / t.frecuencia))) * (e.salidasDia > 0 ? 1 : 0) * (.35 + .65 * e.puntualidad / 100) - 1.6 * Math.max(0, h.retraso - 2)),
    confort: acotar(confort, 0, 100),
    comercio: 22 + 78 * cobertura,
    acceso: acotar(26 + 34 * (1 - Math.exp(-e.ascensores)) + 14 * (1 - Math.exp(-e.mecanicas * .7)) + 14 * e.intercambiador + 6 * Math.min(1, e.bicis / 200) + 6 * Math.min(1, e.aparcamiento / 400), 0, 100)
  };
}
function puntuar(n) {
  let s = 0;
  for (const k in PESOS) s += PESOS[k] * n[k];
  // La escala final se estira: un 70 es una buena estación y un 90, una para enseñar fuera.
  return 100 * acotar((.82 * s + .18 * Math.min(n.espera, n.espacio) - 18) / 80, 0, 1) ** 1.2;
}

// ───────────────────────────────────────────────────────────── capacidad y cuello
/** Viajeros al día que admite cada pieza en la peor hora. No depende de cuántos haya hoy. */
export function capacidades(estado) {
  const e = completar(estado), t = TIPOS[e.tipo], p = perfilDe(e.tipo, e.dia), sin = {...e, retraso: 0};
  const sube = Math.max(...p.subidas), control = e.controles > 0 ? t.control : 0;
  const r = {
    control: control ? e.controles * e.ritmoControl * .92 / (.5 * sube * control * PICO) : Infinity,
    tornos: e.tornos > 0 ? e.tornos * t.torno * 60 * .92 / (Math.max(...p.total) * PICO) : Infinity,
    vestibulo: Infinity, anden: e.andenes > 0 ? Infinity : 0, trenes: 0
  };
  const util = areaUtil(sin), aAnden = areaAnden(e);
  for (let h = 0; h < 24; h++) {
    const dentro = .5 * (p.subidas[h] * t.antelacion * t.sala + p.bajadas[h] * t.transito) / 60 * 1.08;
    if (dentro > 0) r.vestibulo = Math.min(r.vestibulo, util * AFORO_EMBARQUE / dentro);
    const enAnden = personasAnden(e, t, .5 * p.subidas[h], .5 * p.bajadas[h], e.salidasDia * p.trenes[h]);
    if (enAnden > 0) r.anden = Math.min(r.anden, aAnden / AREA_ANDEN / enAnden);
  }
  // Trenes que caben al 75 % de uso de las vías en la punta (criterio habitual de adjudicación).
  const trenesMaximos = e.vias * 60 * .75 / (t.via + 4) / Math.max(...p.trenes);
  r.trenes = Math.min(e.salidasDia, trenesMaximos) * e.plazasTren * 2 * .92;
  if (!(e.salidasDia > 0)) r.anden = 0;
  const cuello = Object.keys(r).reduce((a, b) => r[b] < r[a] ? b : a, 'trenes');
  return {...r, trenesMaximos: Math.floor(trenesMaximos), total: Math.floor(r[cuello] + 1e-9), cuello};
}

// ─────────────────────────────────────────────────────────────── cuentas del día
/** Coste diario de tener la estación abierta, por conceptos, en euros. */
export function costesDia(estado) {
  // Un edificio grande sale más barato por metro: el conserje de noche es el mismo.
  const e = completar(estado), turno = {todos: 1, medidos: .8, justos: .66}[e.turnos], anden = e.andenes * e.largoAnden * e.anchoAnden;
  const m2 = e.vestibuloM2 * (e.vestibuloM2 / 1000) ** -.12;
  const c = {
    personal: 95 + m2 * .95 + e.andenes * 60,
    vigilancia: m2 * .32 + e.controles * 780 * turno,
    limpieza: (m2 * .62 + anden * .09) * (.5 + .5 * e.limpieza ** 1.7),
    energia: (m2 * (.42 + .5 * e.climatizacion) + anden * .1) * (1 - .27 * e.solar),
    mantenimiento: m2 * .5 + anden * .22 + (e.ascensores * 38 + e.mecanicas * 46) * Math.max(1, e.andenes) + e.tornos * 14 + e.locales * 22 + e.salaClub * 900 + e.bicis * .25
  };
  // Lo que no se cuida se repara de urgencia.
  c.mantenimiento *= 1 + Math.max(0, 60 - e.conservacion) / 60;
  c.total = Object.values(c).reduce((a, b) => a + b, 0);
  return c;
}

/**
 * Radiografía completa. Con `hora` mira ese momento; con `punta` (o sin nada), la peor hora.
 * `punta: true` fuerza la hora punta; `punta: 1.6` multiplica la afluencia (1 = un día normal).
 */
export function detallarEstacion(estado = {}, opciones = {}) {
  const e = completar(estado), t = TIPOS[e.tipo], p = perfilDe(e.tipo, e.dia), crudo = {...estado, ...opciones};
  const conHora = crudo.hora !== undefined && crudo.hora !== null && Number.isFinite(Number(crudo.hora));
  const factor = typeof crudo.punta === 'number' && Number.isFinite(crudo.punta) ? acotar(crudo.punta, 0, 20) : 1;
  const enPunta = crudo.punta === true || !conHora;
  const cap = capacidades(e), dia = p.factor * factor, porHoras = [];
  for (let h = 0, fila = 0; h < 24; h++) { const x = hora(e, {subidas: p.subidas[h], bajadas: p.bajadas[h], trenes: p.trenes[h]}, dia, {fila}); porHoras.push(x); fila = x.quedan; }
  // En punta se junta lo peor de cada cosa: la hora con más cola y la hora con más gente, que no siempre coinciden.
  const laPeor = f => { let m = p.horaPunta; for (let h = 0; h < 24; h++) if (f(porHoras[h]) > f(porHoras[m])) m = h; return m; };
  const horaCola = laPeor(x => x.cola), horaGente = laPeor(x => x.ocupacion);
  const cuando = enPunta ? horaGente : ((Number(crudo.hora) % 24) + 24) % 24;
  let ahora;
  if (enPunta) { const c = porHoras[horaCola]; ahora = {...porHoras[horaGente], cola: c.cola, colaControl: c.colaControl, colaTornos: c.colaTornos, enCola: c.enCola, abiertos: c.abiertos, usoControl: c.usoControl}; }
  else { const h = Math.floor(cuando), f = cuando - h, antes = h ? porHoras[h - 1].quedan : 0; ahora = hora(e, {subidas: enHora(p.subidas, cuando), bajadas: enHora(p.bajadas, cuando), trenes: enHora(p.trenes, cuando)}, dia, {fila: antes * (1 - f) + porHoras[h].quedan * f}); }
  const viajeros = e.viajerosDia * e.factorDemanda * dia, servidos = Math.min(viajeros, cap.total || 0), tiendas = comercio(e, viajeros);
  // Ventas y satisfacción, hora a hora y ponderadas por la gente que hay.
  let compra = 0, media = 0, peorNota = 100, peso = 0, colaMedia = 0;
  for (let h = 0; h < 24; h++) {
    const x = porHoras[h], g = x.suben + x.bajan;
    if (!(g > 0)) continue;
    const nota = puntuar(notas(e, x, tiendas.cobertura));
    peso += g; media += nota * g; colaMedia += x.cola * x.suben; peorNota = Math.min(peorNota, nota);
    compra += x.suben * conversion(x.libre) + x.bajan * .16;
  }
  const suben = porHoras.reduce((a, x) => a + x.suben, 0);
  const notaAhora = notas(e, ahora, tiendas.cobertura);
  const satisfaccionDia = peso ? .7 * media / peso + .3 * peorNota : puntuar(notaAhora);
  const atendidos = viajeros > 0 ? servidos / viajeros : 0;
  const ventas = compra * atendidos * t.gasto * tiendas.cobertura * Math.exp(-.55 * (e.renta - 1)) * (1 + .05 * e.climatizacion + .04 * e.imagen2027);
  const ingresos = {
    canon: servidos * t.canon * (1 + .06 * e.salaClub) * (1 - t.fraude * (e.tornos > 0 ? .12 : 1)),
    locales: ventas * .22 * e.renta,
    publicidad: servidos * (.028 + .012 * e.paneles + .008 * e.imagen2027),
    aparcamiento: e.aparcamiento * 3.05 * Math.min(1, viajeros * Math.min(1, t.antelacion / 20) / Math.max(1, e.aparcamiento) / 12)
  };
  ingresos.total = ingresos.canon + ingresos.locales + ingresos.publicidad + ingresos.aparcamiento;
  const costes = costesDia(e), satisfaccion = conHora && !enPunta ? puntuar(notaAhora) : satisfaccionDia;
  // Servicio público: se cobra por tener abierta la estación, y más si funciona.
  // Donde hay poca gente se paga una parte mayor: para eso está.
  const compensacion = costes.total * Math.min(.97, t.servicioPublico * (1 + .3 * Math.exp(-viajeros / 1500))) * acotar(.55 + satisfaccionDia / 130, .55, 1.12);
  const peores = {control: ahora.usoControl, vestibulo: ahora.ocupVestibulo, anden: ahora.ocupAnden, vias: ahora.usoVias / .75};
  return {
    estacion: e, hora: cuando, horaCola: enPunta ? horaCola : cuando, punta: enPunta, viajeros, servidos, capacidad: cap, capacidadDia: cap.total, cuello: cap.cuello,
    ahora: {
      ...ahora, masCargado: Object.keys(peores).reduce((a, b) => peores[b] > peores[a] ? b : a, 'control'),
      situacion: situacion(ahora.ocupacion), fruinVestibulo: nivelFruin(ahora.m2Vestibulo), fruinAnden: nivelFruin(ahora.m2Anden)
    },
    comercio: {...tiendas, ventasDia: ventas, ventasM2: tiendas.m2 ? ventas / tiendas.m2 : 0, porViajero: viajeros ? ventas / viajeros : 0},
    ingresos, costes, compensacion, balanceDia: ingresos.total + compensacion - costes.total,
    notas: notaAhora, satisfaccion, satisfaccionDia, colaMedia: suben ? colaMedia / suben : 0
  };
}

/**
 * La función que pide el juego.
 * @param {{viajerosDia:number, salidasDia:number, andenes:number, controles:number, locales:number, nivel:number, hora?:number, punta?:boolean|number}} estado
 *   Personas al día (suben + bajan), salidas al día, andenes físicos, carriles de control, tiendas,
 *   nivel de la estación (0-5), hora decimal (0-24) y punta (true, o un multiplicador: 1.6 en un puente).
 * @returns {{capacidadDia:number, colaMin:number, ocupacion:number, ingresosDia:number, satisfaccion:number}}
 *   Personas al día, minutos de espera, 0-1 o más, euros al día y 0-100.
 */
export function evaluarEstacion(estado = {}) {
  const d = detallarEstacion(estado);
  return {
    capacidadDia: d.capacidadDia, colaMin: redondear(d.ahora.cola, 2), ocupacion: redondear(d.ahora.ocupacion, 4),
    ingresosDia: Math.round(d.ingresos.total), satisfaccion: redondear(d.satisfaccion, 1)
  };
}

// ─────────────────────────────────────────────────────────────── un día completo
const PASO = 15;
const PICO_CUARTO = 1.12;     // Dentro de cada cuarto también hay oleadas.
const UMBRALES = [
  {zona: 'control', clave: 'colaMin', avisos: [
    [6, 'aviso', (h, x) => `La cola ${x.sitio} pasa de 6 min a las ${h}`], [12, 'serio', (h, x) => `La cola ${x.sitio} pasa de 12 min a las ${h}`],
    [25, 'critico', (h, x) => `A las ${h} hay 25 min de cola: empiezan a perderse trenes`]],
    fin: (h, x) => `La cola ${x.sitio} vuelve a ser corta a las ${h}`},
  {zona: 'vestibulo', clave: 'ocupVestibulo', avisos: [
    [.75, 'serio', h => `El vestíbulo entra en saturación a las ${h}`], [1, 'critico', h => `Vestíbulo por encima del aforo a las ${h}: habría que cortar el acceso`]],
    fin: h => `El vestíbulo respira de nuevo a las ${h}`},
  {zona: 'anden', clave: 'ocupAnden', avisos: [
    [1, 'serio', h => `Andén apretado a las ${h}: menos de un metro cuadrado por persona`], [2, 'critico', h => `Andén peligroso a las ${h}: hay que regular la bajada`]],
    fin: h => `Los andenes se despejan a las ${h}`},
  {zona: 'vias', clave: 'esperaVia', avisos: [
    [4, 'serio', h => `Faltan vías a las ${h}: hay trenes esperando fuera`], [12, 'critico', h => `A las ${h} los trenes hacen cola antes que los viajeros`]],
    fin: h => `Vuelve a haber vía libre a las ${h}`}
];

/**
 * Un día cuarto a cuarto, con colas que se heredan de un cuarto al siguiente.
 * @param {object} estado  Estación. Acepta `dia`, `temperatura`, `punta` numérica y `semilla`.
 * @param {{incidencias?:Array<{tipo:'retraso'|'control'|'via', desde:number, hasta:number, minutos?:number, carriles?:number, vias?:number}>, semilla?:string|number}} [opciones]
 *   Las incidencias van en minutos desde medianoche: un retraso de 20 min de 480 a 600, dos carriles averiados…
 */
export function simularDia(estado = {}, opciones = {}) {
  const e = completar(estado), t = TIPOS[e.tipo], p = perfilDe(e.tipo, e.dia), d = detallarEstacion({...estado, hora: undefined, punta: typeof estado.punta === 'number' ? estado.punta : undefined});
  const semilla = opciones.semilla ?? estado.semilla ?? e.nombre, incidencias = Array.isArray(opciones.incidencias) ? opciones.incidencias : [];
  const viajeros = d.viajeros, control = e.controles > 0 ? t.control : 0, N = 1440 / PASO;
  const curva = (c, ruido) => {
    const v = Array.from({length: N}, (_, i) => Math.max(0, enHora(c, (i + .5) * PASO / 60)) * (1 + (sorteo(semilla, ruido, i) - .5) * .22));
    return normal(v);
  };
  const sSuben = curva(p.subidas, 'sube'), sBajan = curva(p.bajadas, 'baja'), sTren = curva(p.trenes, 'tren'), adelanto = t.antelacion / PASO;
  // Quien sale a las 8:00 entra en la estación `antelacion` minutos antes, repartido en un abanico.
  const sLlegan = new Array(N).fill(0);
  for (let i = 0; i < N; i++) for (const [k, w] of [[.5, .25], [1, .5], [1.5, .25]]) {
    const j = i - adelanto * k, a = Math.floor(j), f = j - a;
    sLlegan[acotar(a, 0, N - 1)] += sSuben[i] * w * (1 - f); sLlegan[acotar(a + 1, 0, N - 1)] += sSuben[i] * w * f;
  }
  const serie = [], avisos = [], nivel = {control: 0, vestibulo: 0, anden: 0, vias: 0};
  let fila = 0, restoTren = 0, espera = 0, perdidos = 0, colaMax = 0, colaMinuto = 0, ocupMax = 0, ocupMinuto = 0, saturado = 0;
  const util = areaUtil(e), sitio = e.controles > 0 ? 'del control' : 'de los tornos', aAnden = areaAnden(e);
  for (let i = 0; i < N; i++) {
    const minuto = i * PASO, activas = incidencias.filter(x => minuto >= x.desde && minuto < x.hasta);
    const retraso = e.retraso + activas.reduce((a, x) => a + (x.tipo === 'retraso' ? finito(x.minutos, 0) : 0), 0);
    const averiados = activas.reduce((a, x) => a + (x.tipo === 'control' ? finito(x.carriles, 1) : 0), 0);
    const cortadas = activas.reduce((a, x) => a + (x.tipo === 'via' ? finito(x.vias, 1) : 0), 0);
    const llegan = viajeros * .5 * sLlegan[i], suben = viajeros * .5 * sSuben[i], bajan = viajeros * .5 * sBajan[i];
    // Control: la fila del cuarto anterior sigue ahí.
    const porMin = llegan * control / PASO, variabilidad = variabilidadControl(sTren[i] > 0 && e.salidasDia > 0 ? suben * control / (e.salidasDia * sTren[i]) : 0), abiertos = Math.max(0, carrilesAbiertos(e, porMin * PICO_CUARTO + fila / 60, variabilidad) - averiados), ritmo = e.ritmoControl / 60;
    let cola = 0;
    if (control) {
      const cap = abiertos * ritmo, antes = fila;
      fila = Math.max(0, fila + (porMin - cap) * PASO);
      cola = cap > 0 ? (antes + fila) / 2 / cap + esperaCola({porMinuto: Math.min(porMin * PICO_CUARTO, cap * .97), ritmo, puestos: abiertos, variabilidad}) : fila > 0 ? COLA_MAXIMA : 0;
    }
    if (e.tornos > 0) cola += esperaCola({porMinuto: (suben + bajan) / PASO, ritmo: t.torno, puestos: e.tornos, periodo: PASO, variabilidad: 2.2});
    cola = Math.min(COLA_MAXIMA, cola);
    // Trenes enteros, no fracciones.
    restoTren += e.salidasDia * sTren[i];
    const trenes = Math.floor(restoTren + 1e-9); restoTren -= trenes;
    const trenesHora = e.salidasDia * sTren[i] * 60 / PASO, vias = Math.max(0, e.vias - cortadas), porTren = trenesHora > 0 ? bajan * 60 / PASO / trenesHora : 0;
    const desalojoMin = desalojo(e, porTren), ocupaVia = t.via + desalojoMin + 3;
    const esperaVia = vias > 0 ? Math.min(60, esperaCola({porMinuto: trenesHora / 60, ritmo: 1 / ocupaVia, puestos: vias, variabilidad: .3})) : trenesHora > 0 ? 60 : 0;
    // Personas dentro: quien espera (Little) más quien cruza hacia la calle.
    const estancia = t.antelacion + retraso + .5 * esperaVia + .6 * Math.min(60, cola);
    const dentro = ((llegan + suben) / 2 / PASO * estancia * t.sala + bajan / PASO * t.transito) * 1.08;
    const enAnden = personasAnden(e, t, suben * 60 / PASO, bajan * 60 / PASO, trenesHora) * (1 + Math.min(1, retraso / 60));
    const ocupVestibulo = dentro / util / AFORO_EMBARQUE, ocupAnden = enAnden * AREA_ANDEN / aAnden, ocupacion = Math.max(ocupVestibulo, ocupAnden);
    // Quien espera más de lo que traía de margen se queda en tierra. La mitad de la cola ya se la esperaba.
    const enTierra = control * suben * (1 - 1 / (1 + Math.exp((.5 * cola - t.antelacion * .8) / 2.5)));
    const libre = Math.max(0, t.antelacion - .4 * cola - 5 + Math.min(40, retraso) * .6);
    const ventas = (suben * conversion(libre) + bajan * .16) * t.gasto * d.comercio.cobertura * Math.exp(-.55 * (e.renta - 1));
    const x = {
      minuto, hora: reloj(minuto), llegadas: Math.round(llegan), suben: Math.round(suben), bajan: Math.round(bajan), trenes, carriles: abiertos,
      cola: Math.round(fila > 1 ? fila : porMin * cola), colaMin: redondear(cola, 1), dentro: Math.round(dentro), enAnden: Math.round(enAnden),
      ocupVestibulo: redondear(ocupVestibulo, 3), ocupAnden: redondear(ocupAnden, 3), ocupacion: redondear(ocupacion, 3), situacion: situacion(ocupacion),
      esperaVia: redondear(esperaVia, 1), desalojoMin: redondear(desalojoMin, 1), ventas: Math.round(ventas), retraso: Math.round(retraso)
    };
    serie.push(x); perdidos += enTierra; espera += cola * suben;
    if (cola > colaMax) { colaMax = cola; colaMinuto = minuto; }
    if (ocupacion > ocupMax) { ocupMax = ocupacion; ocupMinuto = minuto; }
    if (ocupacion > .75) saturado += PASO;
    for (const u of UMBRALES) {
      const v = x[u.clave]; let ahora = 0;
      u.avisos.forEach(([limite], k) => { if (v >= limite) ahora = k + 1; });
      if (ahora > nivel[u.zona]) { const [limite, gravedad, texto] = u.avisos[ahora - 1]; avisos.push({minuto, hora: x.hora, zona: u.zona, gravedad, valor: v, limite, texto: texto(x.hora, {sitio}) + '.'}); nivel[u.zona] = ahora; }
      else if (nivel[u.zona] && v < u.avisos[0][0] * .7) { avisos.push({minuto, hora: x.hora, zona: u.zona, gravedad: 'bien', valor: v, limite: u.avisos[0][0], texto: u.fin(x.hora, {sitio}) + '.'}); nivel[u.zona] = 0; }
    }
  }
  const suben = viajeros * .5;
  return {
    paso: PASO, serie, avisos,
    resumen: {
      viajeros: Math.round(viajeros), trenes: serie.reduce((a, x) => a + x.trenes, 0), colaMedia: suben ? redondear(espera / suben, 1) : 0,
      colaMax: redondear(colaMax, 1), colaMaxHora: reloj(colaMinuto), ocupacionMax: redondear(ocupMax, 3), ocupacionMaxHora: reloj(ocupMinuto), situacion: situacion(ocupMax),
      minutosSaturados: saturado, enTierra: Math.round(perdidos), ventas: serie.reduce((a, x) => a + x.ventas, 0),
      ingresosDia: Math.round(d.ingresos.total), costesDia: Math.round(d.costes.total), compensacion: Math.round(d.compensacion), balanceDia: Math.round(d.balanceDia), satisfaccion: redondear(d.satisfaccionDia, 1)
    }
  };
}
