// Estación viva · el barrio de alrededor. Crece o decae según el servicio.
//
// Prima por cercanía: 4,2 % en vivienda y 16,4 % en locales de media frente a la zona
// sin estación (Debrezion, Pels y Rietveld, «The Impact of Railway Stations on Residential
// and Commercial Property Value: A Meta-analysis», J. Real Estate Finan. Econ. 35, 2007,
// https://doi.org/10.1007/s11146-007-9032-z). Aquí esa media corresponde a un servicio
// normal (calidad 60) y sube o baja con él.
// Captura de valor: la Ley de Suelo española (RDL 7/2015, art. 18.1.b) reserva al
// municipio entre el 5 % y el 15 % de la edificabilidad nueva. El juego supone un
// convenio que deja el equivalente al 10 % del suelo para la estación.
// Lo demás (velocidad de obra, viajes que genera cada uso) es criterio de diseño.
import {acotar, redondear, sorteo} from './modelo.js';

export const USOS = {
  vivienda: {nombre: 'Vivienda', parte: .58, viajes: 5, inicio: .72},
  oficinas: {nombre: 'Oficinas', parte: .24, viajes: 14, inicio: .46},
  comercio: {nombre: 'Comercio', parte: .09, viajes: 10, inicio: .6},
  hoteles: {nombre: 'Hoteles', parte: .09, viajes: 16, inicio: .4}
};
const EDIFICABLE = {av: 9e5, mixta: 1.35e6, cercanias: 7e5, regional: 2.4e5, apeadero: 4e4};
/** Tres maneras de vender el suelo. Más ingresos hoy o vecinos contentos y viajeros mañana. */
export const SUELO = {
  mercado: {nombre: 'A precio de mercado', texto: 'Ingresas más y el barrio se encarece antes.', captura: 1.15, vivienda: .94, vecinos: -7, precio: 1.05},
  mixto: {nombre: 'Un tercio protegido', texto: 'Menos caja y un barrio con vecinos dentro.', captura: .85, vivienda: 1, vecinos: 2, precio: 1},
  protegido: {nombre: 'Mitad protegida y alquiler', texto: 'Apenas da dinero. Da viajeros de diario.', captura: .45, vivienda: 1.1, vecinos: 10, precio: .95}
};

/** Lo que tira cada uso de la estación, de 0 a 1. `c` es el contexto que da la partida. */
function atractivo(c) {
  const calidad = acotar(c.calidad / 100, 0, 1), acceso = 1 - Math.exp(-c.salidas / c.salidasBuenas), flujo = 1 - Math.exp(-c.viajeros / c.viajerosBuenos);
  const agobio = Math.max(0, c.ocupacion - .85) * .35 + c.obras * .4;
  return {
    vivienda: .4 * calidad + .3 * acceso + .16 * c.intercambiador + .06 * c.bicis + .08 * c.fachada - agobio,
    oficinas: .34 * calidad + .38 * acceso + .16 * c.fachada + .12 * c.intercambiador - agobio * .7,
    // Si dentro ya hay de todo, la calle vende menos cafés.
    comercio: .3 * calidad + .52 * flujo + .1 * c.fachada + .08 * c.intercambiador - .14 * c.tiendas - agobio * .4,
    hoteles: .36 * calidad + .3 * flujo + .18 * acceso + .16 * c.imagen - agobio * .5
  };
}
/** Completa el contexto; los umbrales dependen de lo grande que sea la estación al empezar. */
const contextoDe = (c, b) => ({
  calidad: 60, salidas: 0, viajeros: 0, ocupacion: .5, obras: 0, intercambiador: 0, bicis: 0, fachada: 0, imagen: 0, tiendas: .5, salidasBuenas: b.salidas0 * 1.3 + 4, viajerosBuenos: b.viajeros0 * 1.3 + 30, ...c
});

/** Barrio recién heredado: ni vacío ni lleno, en equilibrio con la estación que recibes. */
export function crearBarrio({tipo = 'av', viajerosDia = 0, salidasDia = 0, precioBase = 2300, densidad, suelo = 'mixto', edificable, contexto = {}} = {}) {
  const b = {
    edificable: Math.round(edificable ?? (EDIFICABLE[tipo] ?? 2.4e5) * acotar(viajerosDia / 20000, .02, 8) ** .25),
    viajeros0: viajerosDia, salidas0: salidasDia, precioBase, suelo: Object.hasOwn(SUELO, suelo) ? suelo : 'mixto', vecinos: 58
  };
  const tira = atractivo(contextoDe({salidas: salidasDia, viajeros: viajerosDia, ...contexto}, b)), pide = typeof densidad === 'number' ? acotar(densidad, .02, .98) : null;
  const media = Object.entries(USOS).reduce((a, [k, u]) => a + u.parte * u.inicio, 0);
  b.sesgo = {}; b.usos = {};
  for (const [k, u] of Object.entries(USOS)) {
    b.usos[k] = pide === null ? u.inicio : acotar(u.inicio * pide / media, .02, .98);
    b.sesgo[k] = b.usos[k] - tira[k];                 // lo que pone la ciudad y no la estación
  }
  b.densidad0 = densidadDe(b); b.densidad = b.densidad0; b.precio = precioBase; b.viajes0 = viajesDe(b);
  b.nuevosM2 = 0; b.captura = 0; b.viajeros = 0; b.primaVivienda = .042; b.primaComercio = .164;
  return b;
}
const densidadDe = b => Object.entries(USOS).reduce((a, [k, u]) => a + u.parte * b.usos[k], 0);
const viajesDe = b => Object.entries(USOS).reduce((a, [k, u]) => a + b.usos[k] * u.parte * b.edificable / 1000 * u.viajes, 0);

/** Un mes de barrio. Construir cuesta seis años; vaciarse, el doble. */
export function pasoBarrio(barrio, contexto = {}) {
  const b = {...barrio, usos: {...barrio.usos}}, c = contextoDe(contexto, b), tira = atractivo(c), s = SUELO[b.suelo];
  const encarecido = Math.max(0, b.precio / b.precioBase - 1);
  let nuevos = 0, valor = 0;
  for (const [k, u] of Object.entries(USOS)) {
    let meta = b.sesgo[k] + tira[k];
    if (k === 'vivienda') meta = meta * s.vivienda - .22 * encarecido;
    if (k === 'oficinas' || k === 'comercio') meta -= .06 * encarecido;
    meta = acotar(meta, .03, .99);
    const paso = (meta - b.usos[k]) * (meta > b.usos[k] ? 1 / 46 : 1 / 110), m2 = paso * u.parte * b.edificable;
    b.usos[k] = acotar(b.usos[k] + paso, 0, 1);
    if (m2 > 0) { nuevos += m2; valor += m2 * b.precio * (k === 'vivienda' ? 1 : k === 'oficinas' ? 1.1 : 1.35); }
  }
  b.densidad = densidadDe(b);
  b.primaVivienda = .042 * c.calidad / 60; b.primaComercio = .164 * c.calidad / 60;
  const prima = (.68 * b.primaVivienda + .32 * b.primaComercio) - (.68 * .042 + .32 * .164);
  const metaPrecio = b.precioBase * (1 + prima * 1.6 + 1.15 * (b.densidad - b.densidad0) + .05 * c.fachada + .04 * c.intercambiador) * s.precio;
  b.precio += (metaPrecio - b.precio) * .05;
  b.captura = valor * .3 * .1 * s.captura;
  b.nuevosM2 = nuevos;
  b.viajeros = viajesDe(b) - b.viajes0;
  const metaVecinos = acotar(46 + .3 * (c.calidad - 50) + s.vecinos - 95 * Math.max(0, b.precio / b.precioBase - 1.04) - 26 * c.obras + 8 * c.intercambiador + 4 * c.bicis - 12 * Math.max(0, c.ocupacion - 1) + 40 * Math.min(.2, b.densidad - b.densidad0), 0, 100);
  b.vecinos += (metaVecinos - b.vecinos) * .09;
  return b;
}

/** Ficha legible para la interfaz y la maqueta. */
export function fichaBarrio(b) {
  const usos = {};
  for (const [k, u] of Object.entries(USOS)) usos[k] = {nombre: u.nombre, m2: Math.round(b.usos[k] * u.parte * b.edificable), ocupado: redondear(b.usos[k], 3)};
  return {
    vivienda: usos.vivienda.m2, oficinas: usos.oficinas.m2, comercio: usos.comercio.m2, hoteles: usos.hoteles.m2, usos,
    densidad: redondear(b.densidad, 4), crecimiento: redondear(b.densidad - b.densidad0, 4), precioSuelo: Math.round(b.precio), variacionPrecio: redondear(b.precio / b.precioBase - 1, 4),
    primaVivienda: redondear(b.primaVivienda, 4), primaComercio: redondear(b.primaComercio, 4), ingresosCaptura: Math.round(b.captura), viajerosDia: Math.round(b.viajeros), vecinos: Math.round(b.vecinos), suelo: b.suelo
  };
}

/**
 * Para la maqueta de la ciudad: qué le pasa a una parcela concreta con esta densidad.
 * Cada parcela tiene su turno fijo, así que al crecer el barrio siempre aparecen las
 * mismas y en el mismo orden, y las cercanas a la estación van primero.
 * @param {{id:string|number, distancia:number, barrio:object}} p  distancia en metros; `barrio`, el del estado o su ficha.
 * @returns {{nueva:boolean, altura:number, uso:string, plantas:number, avance:number}} altura: multiplicador (1 = la de hoy).
 */
export function parcelaViva({id, distancia = 200, barrio}) {
  const crecimiento = barrio.crecimiento ?? barrio.densidad - barrio.densidad0, r = sorteo('parcela', id), cerca = Math.exp(-Math.max(0, distancia) / 420);
  const turno = r * .3 / (.25 + cerca), avance = acotar((crecimiento - turno * .55) / .05, 0, 1), nueva = avance > 0;
  const u = sorteo('uso', id), pesos = [['vivienda', .58], ['oficinas', .24 + .3 * cerca], ['comercio', .09], ['hoteles', .05 + .16 * cerca]], total = pesos.reduce((a, x) => a + x[1], 0);
  let s = 0, uso = 'vivienda';
  for (const [k, w] of pesos) { s += w / total; if (u < s) { uso = k; break; } }
  const plantas = nueva ? Math.round((uso === 'comercio' ? 2 : uso === 'vivienda' ? 6 : 9) + 9 * cerca * sorteo('alto', id)) : 0;
  return {nueva, avance: redondear(avance, 2), altura: redondear(nueva ? 1 + avance * (.25 + .9 * cerca * sorteo('alto', id)) : crecimiento < -.05 && r < -crecimiento ? .96 : 1, 3), uso, plantas};
}
