// Estación viva · catálogo de inversiones. Cada una cuesta, tarda, estorba y se puede medir.
// Los costes son órdenes de magnitud de obra pública española: Chamartín pagó 560 M€ por
// 14.000 m² de vestíbulo, seis vías pasantes y dos años largos de obras (fuente [6] del modelo).
// Repetir una mejora sale cada vez más caro y rinde cada vez menos.
import {TIPOS, acotar, areaUtil, completar, detallarEstacion, redondear, vestibuloPorNivel} from './modelo.js';

const M = 1e6;
const grande = e => ['av', 'mixta'].includes(e.tipo);
/** Tamaño frente a una estación de 20.000 viajeros al día: la mitad de las cosas se compran por piezas. */
const talla = e => acotar((e.viajerosDia / 20000) ** .5, .12, 2.6);

// medida: qué número del jugador mueve; las de capacidad y dinero se miran en un día medio (`diaria`) y las de agobio, en un viernes. `mejor`: 1 si conviene que suba, −1 si conviene que baje.
export const MEDIDAS = {
  cola: {nombre: 'Cola en un viernes', unidad: 'min', mejor: -1, leer: d => d.ahora.cola},
  ocupacion: {nombre: 'Vestíbulo en un viernes', unidad: '%', mejor: -1, leer: d => d.ahora.ocupVestibulo * 100},
  anden: {nombre: 'Andén en un viernes', unidad: '%', mejor: -1, leer: d => d.ahora.ocupAnden * 100},
  capacidad: {diaria: true, nombre: 'Capacidad', unidad: 'viajeros/día', mejor: 1, leer: d => d.capacidadDia},
  trenes: {diaria: true, nombre: 'Trenes que caben', unidad: 'al día', mejor: 1, leer: d => d.capacidad.trenesMaximos},
  plazas: {diaria: true, nombre: 'Viajeros que caben en los trenes', unidad: 'al día', mejor: 1, leer: d => d.capacidad.trenes},
  comercio: {diaria: true, nombre: 'Ingresos de los locales', unidad: '€/día', mejor: 1, leer: d => d.ingresos.locales},
  canon: {diaria: true, nombre: 'Ingresos por viajero', unidad: '€/día', mejor: 1, leer: d => d.ingresos.canon},
  aparcamiento: {diaria: true, nombre: 'Ingresos del aparcamiento', unidad: '€/día', mejor: 1, leer: d => d.ingresos.aparcamiento},
  energia: {nombre: 'Factura de la luz', unidad: '€/día', mejor: -1, leer: d => d.costes.energia},
  confort: {nombre: 'Confort', unidad: 'puntos', mejor: 1, leer: d => d.notas.confort},
  acceso: {nombre: 'Accesibilidad', unidad: 'puntos', mejor: 1, leer: d => d.notas.acceso}
};

export const MEJORAS = [
  {id: 'carril-control', nombre: 'Un carril más de control', familia: 'flujo', medida: 'cola', maximo: 30,
    texto: 'Otro arco y otra cinta. Ocupa 55 m² de vestíbulo y dos vigilantes por turno.',
    coste: (e, n) => .42 * M * 1.06 ** n, plazo: () => 2, estorbo: .01,
    requisitos: e => [['Estación con control de equipajes', e.controles > 0 || grande(e)], ['55 m² libres en el vestíbulo', (e.controles + 1) * 55 <= e.vestibuloM2 * .16]],
    cambio: e => ({controles: e.controles + 1, vestibuloM2: e.vestibuloM2 - 55})},
  {id: 'escaner-rapido', nombre: 'Escáneres de bandeja continua', familia: 'flujo', medida: 'cola', maximo: 2,
    texto: 'Cada carril despacha un 28 % más. No hace falta ni un metro.',
    coste: (e, n) => (.5 + .46 * e.controles) * M * (1 + .35 * n), plazo: () => 5, estorbo: .02,
    requisitos: e => [['Al menos un carril de control', e.controles >= 1], ['Paneles de información', e.paneles >= .3]],
    cambio: e => ({ritmoControl: Math.round(e.ritmoControl * 1.28)})},
  {id: 'tornos', nombre: 'Línea de tornos', familia: 'flujo', medida: 'canon', maximo: 12,
    texto: 'Menos gente que se cuela. Con pocos tornos, la cola la hacen los que sí pagan.',
    coste: e => .034 * M * paqueteTornos(e), plazo: () => 3, estorbo: .02,
    requisitos: e => [['Servicio de Cercanías o regional', e.tipo !== 'av']],
    cambio: e => ({tornos: e.tornos + paqueteTornos(e)})},
  {id: 'vestibulo', nombre: 'Ampliar el vestíbulo', familia: 'espacio', medida: 'ocupacion', maximo: 6,
    texto: 'Un 25 % más de superficie. También más techo que limpiar, iluminar y calentar.',
    coste: (e, n) => e.vestibuloM2 * .25 * 8200 * 1.08 ** n, plazo: e => Math.round(acotar(7 + e.vestibuloM2 / 900, 7, 24)), estorbo: .16,
    requisitos: e => [], cambio: e => ({vestibuloM2: Math.round(e.vestibuloM2 * 1.25)})},
  {id: 'anden-largo', nombre: 'Alargar los andenes', familia: 'vias', medida: 'plazas', maximo: 3,
    texto: 'Caben trenes más largos: los mismos maquinistas y más gente.',
    coste: e => e.andenes * largoExtra(e) * e.anchoAnden * 1500, plazo: () => 9, estorbo: .04,
    requisitos: e => [['Andenes por debajo de ' + Math.round(TIPOS[e.tipo].largo) + ' m', largoExtra(e) >= 5]],
    cambio: e => ({largoAnden: e.largoAnden + largoExtra(e), plazasTren: Math.round(e.plazasTren * (1 + largoExtra(e) / e.largoAnden))})},
  {id: 'via-nueva', nombre: 'Andén nuevo con dos vías', familia: 'vias', medida: 'trenes', maximo: 5,
    texto: 'La obra que de verdad añade trenes. También la que más se retrasa.',
    coste: (e, n) => ({av: 42, mixta: 33, cercanias: 18, regional: 8, apeadero: 3}[e.tipo]) * M * 1.22 ** n, plazo: e => e.tipo === 'av' ? 28 : 22, estorbo: .07,
    requisitos: (e, n) => [['Vías por encima del 45 % de uso en punta', e.usoVias === undefined || e.usoVias >= .45]],
    cambio: e => ({andenes: e.andenes + 1, vias: e.vias + 2})},
  {id: 'marquesina', nombre: 'Marquesinas en los andenes', familia: 'confort', medida: 'confort', maximo: 2,
    texto: 'Sombra en agosto y techo en noviembre. En invierno se agradece; en verano, se reza.',
    coste: e => e.andenes * e.largoAnden * 620, plazo: () => 6, estorbo: .02,
    requisitos: e => [['Andenes sin cubrir del todo', e.marquesina < 1]],
    cambio: e => ({marquesina: Math.min(1, e.marquesina + .5)})},
  {id: 'ascensores', nombre: 'Ascensores a los andenes', familia: 'acceso', medida: 'acceso', maximo: 3,
    texto: 'Uno por andén. Bajan sillas, carritos y a quien lleva dos maletas y ninguna culpa.',
    coste: e => (.12 + Math.max(1, e.andenes) * .48) * M, plazo: () => 7, estorbo: .03,
    requisitos: e => [], cambio: e => ({ascensores: e.ascensores + 1})},
  {id: 'escaleras-mecanicas', nombre: 'Escaleras mecánicas', familia: 'acceso', medida: 'acceso', maximo: 3,
    texto: 'Vacían un andén en la mitad de tiempo. Cuando funcionan.',
    coste: e => (.1 + Math.max(1, e.andenes) * .62) * M, plazo: () => 8, estorbo: .03,
    requisitos: e => [['Al menos un ascensor por andén', e.ascensores >= 1]],
    cambio: e => ({mecanicas: e.mecanicas + 1})},
  {id: 'locales', nombre: 'Abrir más locales', familia: 'comercio', medida: 'comercio', maximo: 30,
    texto: 'Cada mostrador se come 18 m² de paso. Pasado un punto, abres persianas para cerrarlas.',
    coste: e => .085 * M * paqueteLocales(e), plazo: () => 3, estorbo: .02,
    requisitos: e => [['Sitio para el público delante de los mostradores', (e.locales + paqueteLocales(e)) * 18 <= e.vestibuloM2 * .26]],
    cambio: e => ({locales: e.locales + paqueteLocales(e)})},
  {id: 'sala-club', nombre: 'Sala Club', familia: 'comercio', medida: 'canon', maximo: 1,
    texto: 'Zumo, prensa y silencio. Sale del vestíbulo de los demás.',
    coste: () => 1.7 * M, plazo: () => 5, estorbo: .02,
    requisitos: e => [['Estación de larga distancia', grande(e)], ['300 m² que quitar al vestíbulo', e.vestibuloM2 >= 2200], ['Aún sin sala', !e.salaClub]],
    cambio: e => ({salaClub: 1, vestibuloM2: e.vestibuloM2 - 300})},
  {id: 'aparcamiento', nombre: 'Aparcamiento de coches', familia: 'comercio', medida: 'aparcamiento', maximo: 5,
    texto: 'Se paga solo en quince años. Al barrio le hace menos gracia que a ti.',
    coste: e => 15500 * plazasExtra(e), plazo: () => 11, estorbo: .02,
    requisitos: e => [], cambio: e => ({aparcamiento: e.aparcamiento + plazasExtra(e)})},
  {id: 'bicis', nombre: 'Aparcamiento de bicis vigilado', familia: 'barrio', medida: 'acceso', maximo: 3,
    texto: 'Barato y querido. La mitad de las bicis llevará allí desde 2019.',
    coste: e => 900 * bicisExtra(e), plazo: () => 2, estorbo: 0,
    requisitos: e => [], cambio: e => ({bicis: e.bicis + bicisExtra(e)})},
  {id: 'intercambiador', nombre: 'Intercambiador con metro y autobús', familia: 'barrio', medida: 'acceso', maximo: 1,
    texto: 'Del tren al autobús sin mojarse. Atrae viajeros y sube el suelo.',
    coste: e => 13 * M * talla(e), plazo: () => 18, estorbo: .1,
    requisitos: e => [['Ascensores', e.ascensores >= 1], ['Al menos 1.500 viajeros al día', e.viajerosDia >= 1500], ['Aún sin intercambiador', !e.intercambiador]],
    cambio: () => ({intercambiador: 1})},
  {id: 'fachada', nombre: 'Restaurar la fachada', familia: 'barrio', medida: 'confort', maximo: 1,
    texto: 'No mueve un tren. Mueve al barrio, a los hoteles y a los concejales.',
    coste: e => (.35 + 2.6 * talla(e)) * M, plazo: () => 10, estorbo: .03,
    requisitos: e => [['Aún por restaurar', !e.fachada]], cambio: () => ({fachada: 1})},
  {id: 'imagen-2027', nombre: 'Imagen 2027 de «ten fe»', familia: 'confort', medida: 'confort', maximo: 1,
    texto: 'Rótulos, bancos y mostradores nuevos. La galleta también viene.',
    coste: e => (.12 + 1.1 * talla(e)) * M, plazo: () => 3, estorbo: .02,
    requisitos: e => [['Desde enero de 2027', !e.fecha || e.fecha >= '2027-01'], ['Aún con la imagen antigua', !e.imagen2027]],
    cambio: () => ({imagen2027: 1})},
  {id: 'climatizacion', nombre: 'Climatización del vestíbulo', familia: 'confort', medida: 'confort', maximo: 1,
    texto: 'En julio es la mejor inversión de España. En la factura, también se nota.',
    coste: e => e.vestibuloM2 * 420, plazo: () => 6, estorbo: .04,
    requisitos: e => [['Aún sin climatizar', e.climatizacion < 1]], cambio: () => ({climatizacion: 1})},
  {id: 'paneles', nombre: 'Paneles y megafonía', familia: 'confort', medida: 'confort', maximo: 3,
    texto: 'La gente perdona un retraso. Lo que no perdona es enterarse por un señor.',
    coste: e => (.06 + .045 * e.andenes) * M, plazo: () => 3, estorbo: 0,
    requisitos: e => [['Queda información que dar', e.paneles < 1]], cambio: e => ({paneles: Math.min(1, redondear(e.paneles + .34, 2))})},
  {id: 'aseos', nombre: 'Aseos nuevos', familia: 'confort', medida: 'confort', maximo: 3,
    texto: 'Nadie inaugura unos aseos. Todos los usan.',
    coste: e => (.07 + .24 * talla(e)) * M, plazo: () => 3, estorbo: .02,
    requisitos: e => [['Aseos por renovar', e.aseos < 1]], cambio: e => ({aseos: Math.min(1, redondear(e.aseos + .25, 2))})},
  {id: 'solar', nombre: 'Placas en la cubierta', familia: 'energia', medida: 'energia', maximo: 1,
    texto: 'Un 27 % menos de luz. Se amortiza despacio y sin discursos.',
    coste: e => (e.vestibuloM2 + e.marquesina * e.andenes * e.largoAnden) * 330, plazo: () => 5, estorbo: 0,
    requisitos: e => [['Cubierta libre', !e.solar]], cambio: () => ({solar: 1})},
  {id: 'reforma', nombre: 'Reforma integral', familia: 'espacio', medida: 'ocupacion', maximo: 5,
    texto: 'Un nivel más de estación: espacio, instalaciones y una placa. Dos años viviendo entre vallas.',
    coste: e => Math.max(vestibuloPorNivel(e.andenes, e.nivel + 1) - e.vestibuloM2, e.vestibuloM2 * .1) * 8600 + e.vestibuloM2 * 1100, plazo: e => Math.round(acotar(16 + e.vestibuloM2 / 800, 14, 36)), estorbo: .26,
    requisitos: e => [['Nivel por debajo de 5', e.nivel < 5], ['Ascensores', e.ascensores >= 1 || e.nivel < 1]],
    cambio: e => ({nivel: Math.min(5, e.nivel + 1), vestibuloM2: Math.round(Math.max(vestibuloPorNivel(e.andenes, Math.min(5, e.nivel + 1)), e.vestibuloM2 * 1.1)), escaleras: e.escaleras + 1, aseos: Math.min(1, e.aseos + .25), paneles: Math.min(1, e.paneles + .34), conservacion: 100})}
];
/** Fondos europeos y autonómicos: pagan la accesibilidad de un regional, no la sala Club de Atocha. */
export function ayudaPublica(tipo, familia) {
  const s = TIPOS[tipo].servicioPublico;
  return redondear({acceso: .2 + .6 * s, energia: .3 + .3 * s, barrio: .15 + .5 * s, confort: .55 * s, espacio: .1 + .5 * s, vias: .25 + .45 * s, flujo: .3 * s, comercio: 0}[familia] ?? 0, 2);
}
const PORID = new Map(MEJORAS.map(m => [m.id, m]));
function paqueteTornos(e) { return Math.max(2, Math.ceil(e.viajerosDia * .17 / 60 / TIPOS[e.tipo].torno)); }
function paqueteLocales(e) { return Math.max(1, Math.min(8, Math.round(e.vestibuloM2 / 1100))); }
function plazasExtra(e) { return Math.round(acotar(e.viajerosDia / 160, 20, 300) / 10) * 10; }
function bicisExtra(e) { return Math.round(acotar(e.viajerosDia / 90, 20, 250) / 10) * 10; }
function largoExtra(e) { return Math.round(Math.max(0, Math.min(e.largoAnden * .22, TIPOS[e.tipo].largo - e.largoAnden))); }

const veces = (estado, id) => (estado?.hechas?.[id] || 0) + (estado?.obras || []).filter(o => o.id === id).length;

/** Lo que mide y pesa una estación, frente a lo que solo pasa hoy. */
export const FIJAS = ['tipo', 'nivel', 'controles', 'andenes', 'locales', 'vestibuloM2', 'vias', 'largoAnden', 'anchoAnden', 'm2Local', 'tornos', 'ritmoControl', 'escaleras', 'mecanicas', 'ascensores',
  'plazasTren', 'aparcamiento', 'bicis', 'climatizacion', 'marquesina', 'aseos', 'paneles', 'salaClub', 'fachada', 'imagen2027', 'intercambiador', 'solar'];
/** Cuánta demanda gana la estación, a la larga, por cada punto de satisfacción. */
export const TIRON = .009;
/** El intercambiador trae viajeros por sí mismo, guste o no la estación. */
export const TIRON_INTERCAMBIADOR = .07;

/** Deja la mejora hecha en una copia de la estación, sin caja ni plazos. */
export function aplicarMejora(estado, id) {
  const m = PORID.get(id);
  if (!m) throw Error('No existe la mejora «' + id + '».');
  const e = completar(estado), cambio = m.cambio(e);
  // Se fijan las medidas deducidas de `nivel`: si no, un andén nuevo traería vestíbulo de regalo.
  return {...estado, ...Object.fromEntries(FIJAS.map(k => [k, e[k]])), ...cambio, hechas: {...(estado.hechas || {}), [id]: (estado.hechas?.[id] || 0) + 1}};
}

/**
 * El catálogo para esta estación, con el efecto medido y no supuesto.
 * @returns {Array<{id, nombre, familia, texto, coste:number, plazo:number, hechas:number, maximo:number, disponible:boolean, requisitos:Array<{texto, cumplido}>,
 *   efecto:{medida, nombre, unidad, antes, despues, mejora}, satisfaccion:number, demanda:number, balanceInmediato:number, balanceDia:number, retornoMeses:number|null, estorbo:number}>}
 *   coste: euros que pones tú (costeTotal menos la ayuda pública). plazo: meses. satisfaccion: puntos que cambia un viernes.
 *   demanda: tanto por uno de viajeros que atraerá. balanceInmediato: €/día nada más abrir; balanceDia, cuando lleguen esos viajeros.
 */
export function mejoras(estado = {}) {
  const base = {...estado, hora: undefined, punta: undefined, dia: 'viernes', retraso: 0, estorbo: 0}, antes = detallarEstacion(base), diario = detallarEstacion({...base, dia: 'medio'});
  const e = {...completar(estado), fecha: estado?.fecha, usoVias: antes.ahora.usoVias};
  return MEJORAS.map(m => {
    const n = veces(estado, m.id), enCurso = (estado.obras || []).some(o => o.id === m.id);
    const requisitos = m.requisitos(e, n).map(([texto, cumplido]) => ({texto, cumplido: !!cumplido}));
    if (n >= m.maximo) requisitos.push({texto: 'Ya no caben más', cumplido: false});
    if (enCurso) requisitos.push({texto: 'Termina antes la obra en curso', cumplido: false});
    const nueva = aplicarMejora(base, m.id), despues = detallarEstacion(nueva), diarioDespues = detallarEstacion({...nueva, dia: 'medio'}), k = MEDIDAS[m.medida];
    const a = k.leer(k.diaria ? diario : antes), b = k.leer(k.diaria ? diarioDespues : despues), total = Math.round(m.coste(e, n) / 1000) * 1000, ayuda = ayudaPublica(e.tipo, m.familia), coste = Math.round(total * (1 - ayuda) / 1000) * 1000;
    const nota = despues.satisfaccionDia - antes.satisfaccionDia, demanda = nota * TIRON + (m.id === 'intercambiador' ? TIRON_INTERCAMBIADOR : 0);
    // Lo que deja un viajero más, siempre que quepa.
    const cabe = Math.max(0, Math.min(diario.viajeros * demanda, diarioDespues.capacidadDia - diario.viajeros)), porViajero = diario.servidos > 0 ? .8 * (diario.ingresos.canon + diario.ingresos.locales) / diario.servidos : 0;
    const directo = diarioDespues.balanceDia - diario.balanceDia, dinero = directo + (demanda > 0 ? cabe : diario.viajeros * demanda) * porViajero;
    return {
      id: m.id, nombre: m.nombre, familia: m.familia, texto: m.texto, coste, costeTotal: total, ayuda, plazo: m.plazo(e, n), hechas: n, maximo: m.maximo, enCurso,
      disponible: requisitos.every(r => r.cumplido), requisitos, estorbo: m.estorbo,
      efecto: {medida: m.medida, nombre: k.nombre, unidad: k.unidad, antes: redondear(a, 1), despues: redondear(b, 1), mejora: redondear((b - a) * k.mejor, 1)},
      satisfaccion: redondear(nota, 1), demanda: redondear(demanda, 4), balanceInmediato: Math.round(directo), balanceDia: Math.round(dinero), retornoMeses: dinero > 0 ? Math.ceil(coste / dinero / 30.4) : null
    };
  });
}
