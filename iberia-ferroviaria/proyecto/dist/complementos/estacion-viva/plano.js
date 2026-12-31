// Estación viva · de los planos del visor (estaciones/planos/*.json) a una estación que se gestiona.
// Recibe el plano ya leído: aquí no se abre ningún fichero.
import {TIPOS, acotar, capacidades, detallarEstacion, redondear} from './modelo.js';

/**
 * Viajeros subidos y bajados en 2024, [larga distancia y alta velocidad, media distancia].
 * Fuente [1] del modelo: el anuario solo publica las 30 primeras de cada lista, así que `null`
 * significa «no está entre las 30», no cero. Cercanías no se publica por estaciones y no está.
 */
export const VIAJEROS_2024 = {
  '60000': [23421986, 3278007], '17000': [14073915, 3735586], '71801': [13895002, 7074908], '03216': [6610938, null], '51003': [5191757, 4638759], '04040': [4113786, 1394349], '54413': [3831572, 1295303],
  '60911': [3463389, null], '50500': [2847873, 2710002], '04104': [1171065, null], '78400': [1026512, 1064463], '10600': [997315, 3694824], '15100': [803981, null], '15211': [562261, null], '61200': [531035, null],
  '31400': [495474, 3955419], '79300': [403386, 3588968], '65000': [399660, 1175862], '65300': [362836, null], '15410': [340691, null], '31412': [298861, 3499352], '08223': [293680, 1780044], '18000': [258055, 1947174],
  '92102': [null, 2036083], '10000': [null, 1893152], '71500': [null, 1700047], '71802': [null, 1645816], '08004': [null, 1191389], '79309': [null, 1148835],
  '22100': [888180, 1204604], '80100': [711757, null], '60600': [693514, 939384], '05000': [692021, null], '03208': [451517, null], '37200': [297297, 1477513], '11014': [269158, null], '23004': [null, 1534005],
  '30100': [null, 1432218], '10400': [null, 1182818], '51100': [null, 1125480], '60400': [null, 948326]
};
/** Viajeros al día que constan en esa tabla, o null. */
export function viajerosConocidos(codigo) {
  const v = VIAJEROS_2024[codigo];
  return v ? Math.round((v[0] + v[1]) / 365) : null;
}

// Lo que ocupa el edificio no es lo que ocupa el viajero: hay oficinas, muros, patios y mostradores.
const PARTE_UTIL = .4;
const OCUPACION = {av: .6, mixta: .35, cercanias: .15, regional: .25, apeadero: .06};
// Trenes por vía y día donde no hay datos. Las Cercanías de Madrid y Barcelona juegan en otra liga.
const TRENES_VIA = {av: 7, mixta: 11, cercanias: 45, regional: 7, apeadero: 6}, CERCANIAS_VIA = {mad: 45, bcn: 45, vlc: 22}, RESTO = 9;
const suma = (l, f) => l.reduce((a, x) => a + f(x), 0), media = (l, f, si) => l.length ? suma(l, f) / l.length : si;

/** Tipo de servicio según las vías del plano. */
export function tipoDePlano(plano) {
  const v = plano.tracks || [], n = t => v.filter(x => x.type === t).length;
  if (n('av') && n('av') * 2 >= v.length) return 'av';
  if (n('av') || n('ld')) return 'mixta';
  if (n('cer') >= n('md')) return !(plano.halls || []).length && (plano.platforms || []).length <= 1 ? 'apeadero' : 'cercanias';
  return 'regional';
}

/**
 * Prepara los campos de `evaluarEstacion` y `crearEstacion` a partir de un plano del visor.
 * @param {object} plano  Un JSON de estaciones/planos.
 * @param {object} [datos]  Lo que tu partida sepa mejor (viajerosDia, salidasDia, controles, locales…). Manda siempre.
 * @returns {object} Campos de una estación y `origen`: 'partida', 'anuario', 'anuario y estimación' (Cercanías estimadas) o 'estimación', según de dónde salgan los viajeros.
 */
export function estacionDesdePlano(plano, datos = {}) {
  const codigo = String(plano.id ?? ''), tipo = Object.hasOwn(TIPOS, datos.tipo) ? datos.tipo : tipoDePlano(plano), t = TIPOS[tipo];
  const andenes = plano.platforms || [], piezas = plano.features || [], cuantas = k => piezas.filter(f => f.kind === k).length, largo = f => Math.max(f.w || 0, f.d || 0), area = f => (f.w || 0) * (f.d || 0);
  const nAndenes = Math.max(1, andenes.length), vias = Math.max(1, new Set(andenes.flatMap(p => p.tracks || [])).size || (plano.tracks || []).length);
  // Hay planos con la misma sala repetida; los hoteles y las oficinas no son vestíbulo.
  const vistas = new Set(), salas = (plano.halls || []).filter(h => {
    const clave = [h.level, Math.round(h.x), Math.round(h.z), h.w, h.d].join();
    if (vistas.has(clave) || /hotel|oficina/i.test(h.name || '')) return false;
    vistas.add(clave); return true;
  });
  const vestibuloM2 = Math.round(Math.max(18 + 14 * nAndenes, suma(salas, area) * PARTE_UTIL)), niveles = new Set(salas.map(h => h.level));
  const cota = andenes[0]?.level, aPie = plano.kind === 'terminus' && niveles.has(cota);
  const nivel = acotar(Math.round((vestibuloM2 / (110 * nAndenes ** 1.1)) ** (2 / 3) - 1), 0, 5), porAnden = k => redondear(cuantas(k) / nAndenes, 2);
  const largoAnden = Math.round(acotar(media(andenes, largo, t.largo), 40, 640)), anchoAnden = redondear(acotar(media(andenes, p => Math.min(p.w, p.d), t.ancho), 2.5, 16), 1);
  const plazasTren = Math.round(t.plazas * acotar(largoAnden / t.largo, .4, 1.25)), conocidos = viajerosConocidos(codigo);
  const propios = Number.isFinite(datos.viajerosDia), trenesVia = CERCANIAS_VIA[plano.city] ?? RESTO;
  const cercanas = (plano.tracks || []).filter(x => x.type === 'cer').length * TIPOS.cercanias.plazas * 2 * OCUPACION.cercanias * trenesVia, conCercanias = ['mixta', 'cercanias'].includes(tipo) && cercanas > 0;
  const cabida = capacidades({tipo, andenes: nAndenes, vias, nivel, vestibuloM2, largoAnden, anchoAnden, salidasDia: 100}).vestibulo * .62;
  // Lo que no consta se estima por las vías, sin llenar más de dos tercios del edificio.
  const otras = (vias - (plano.tracks || []).filter(x => x.type === 'cer').length) * plazasTren * 2 * OCUPACION[tipo] * TRENES_VIA[tipo];
  const estimados = Math.round(Math.max(20, Math.min(cabida, tipo === 'cercanias' ? cercanas : conCercanias ? Math.max(0, otras) + cercanas : vias * plazasTren * 2 * OCUPACION[tipo] * TRENES_VIA[tipo])));
  const viajerosDia = propios ? datos.viajerosDia : conocidos !== null ? Math.round(conocidos + (conCercanias ? cercanas : 0)) : estimados;
  const salidasDia = Math.max(2, Math.round(viajerosDia / 2 / (plazasTren * OCUPACION[tipo])));
  // Control: si el plano lo tiene, los carriles justos para un día corriente. El viernes ya aprieta.
  const conControl = piezas.some(f => f.kind === 'check'); let controles = 0;
  if (conControl) do controles++; while (controles < 40 && detallarEstacion({tipo, viajerosDia, salidasDia, andenes: nAndenes, vias, nivel, vestibuloM2, largoAnden, controles}).ahora.colaControl > 3.5);
  const tiendas = piezas.filter(f => f.kind === 'retail' || f.kind === 'cafe');
  const e = {
    id: 'st' + codigo, codigo, nombre: plano.name || 'Estación', ciudad: plano.city || '', tipo, viajerosDia, salidasDia, andenes: nAndenes, vias, largoAnden, anchoAnden, plazasTren, nivel, vestibuloM2, controles,
    // El visor dibuja una muestra de las tiendas, no todas.
    locales: tiendas.length ? Math.max(tiendas.length, Math.round(Math.min(vestibuloM2 / 260, viajerosDia / 900))) : viajerosDia > 3000 && vestibuloM2 > 400 ? 1 : 0,
    tornos: tipo === 'av' ? 0 : Math.round(suma(piezas.filter(f => f.kind === 'gate'), largo) / 1.1),
    // En una terminal a pie de vía no hay escalones que valgan.
    escaleras: aPie ? 4 : Math.max(1, porAnden('stairs')), mecanicas: aPie ? 0 : porAnden('escalator'), ascensores: aPie ? 1.5 : porAnden('lift'),
    aseos: redondear(acotar(.35 + .3 * cuantas('wc'), .35, .95), 2), paneles: redondear(acotar(.2 + .3 * cuantas('info') + .1 * nivel, 0, 1), 2), salaClub: cuantas('lounge') ? 1 : 0,
    intercambiador: cuantas('metro') || cuantas('bus') ? redondear(Math.min(1, .5 * (cuantas('metro') > 0) + .3 * (cuantas('bus') > 0) + .2 * (cuantas('taxi') > 0)), 2) : 0,
    ...datos
  };
  return {...e, origen: propios ? 'partida' : conocidos === null ? 'estimación' : conCercanias ? 'anuario y estimación' : 'anuario'};
}
