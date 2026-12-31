// Estación viva · la partida mes a mes: caja, obras, demanda, barrio, retos y sucesos.
// Todas las funciones devuelven un estado nuevo; el que reciben no se toca. El estado es
// JSON puro: se guarda con JSON.stringify y se recupera igual.
import {DIAS, acotar, capacidades, completar, detallarEstacion, redondear, sorteo} from './modelo.js';
import {FIJAS, TIRON, TIRON_INTERCAMBIADOR, aplicarMejora, mejoras} from './mejoras.js';
import {SUELO, crearBarrio, fichaBarrio, pasoBarrio} from './barrio.js';
import {conEvento, decidirEvento, eventoDelMes, eventoPorId} from './eventos.js';

const DIAS_MES = 30.4;
const INTERES = .065;            // anual, sobre lo que se deba
// Los viajeros-km de larga distancia crecieron un 41 % entre 2019 y 2024, un 7 % al año (fuente [1]
// del modelo). La estación recibe algo más de la mitad de ese tirón sin hacer nada.
const CRECIMIENTO = .04;
const siguiente = f => { let [a, m] = f.split('-').map(Number); if (++m > 12) { m = 1; a++; } return a + '-' + String(m).padStart(2, '0'); };
const mediaSemanal = tipo => ['laborable', 'laborable', 'laborable', 'laborable', 'viernes', 'sabado', 'domingo'].reduce((a, d) => a + DIAS[d][tipo], 0) / 7;

/**
 * Una estación jugable a partir de los mismos campos que `evaluarEstacion`.
 * @param {object} x  Además: nombre, ciudad, semilla, fecha ('2027-01'), caja, precioSuelo (€/m²), densidad (0-1) y suelo.
 */
export function crearEstacion(x = {}) {
  const e = completar({conservacion: 72, ...x}), s = {version: 1, id: x.id ?? e.nombre, nombre: e.nombre, ciudad: x.ciudad ?? '', semilla: x.semilla ?? x.id ?? e.nombre, fecha: /^\d{4}-(0[1-9]|1[0-2])$/.test(x.fecha) ? x.fecha : '2027-01', meses: 0};
  for (const k of FIJAS) s[k] = e[k];
  Object.assign(s, {viajerosDia: e.viajerosDia, salidasDia: e.salidasDia, puntualidad: e.puntualidad, conservacion: e.conservacion, limpieza: e.limpieza, renta: e.renta, turnos: x.turnos ?? 'medidos',
    viajeros0: e.viajerosDia, salidas0: e.salidasDia, potencial: e.viajerosDia, obras: [], hechas: {}, evento: null, efecto: null, sucesos: {}, cobrados: [], rachas: {contentos: 0, beneficio: 0, deuda: 0}, historial: [], intervenciones: 0});
  const d = detallarEstacion(s), mes = d.costes.total * DIAS_MES;
  s.aportacion = acotar(x.aportacion ?? .5, 0, 1);      // parte del beneficio que se lleva la caja común de «ten fe»
  s.barrido = acotar(x.barrido ?? .06, 0, 1);           // parte del dinero parado que barre cada mes
  s.caja = Math.round(x.caja ?? Math.max(9e4, mes * 7)); s.credito = Math.round(x.credito ?? Math.max(1.2e5, mes * 9));
  s.reputacion = redondear(d.satisfaccionDia, 1);
  // Contrato con la central: cubre las pérdidas que heredas (y un poco más), no las que añadas tú.
  s.contrato = Math.round(x.contrato ?? Math.max(0, d.costes.total * 1.05 - d.ingresos.total - d.compensacion));
  s.barrio = crearBarrio({tipo: s.tipo, viajerosDia: s.viajerosDia, salidasDia: s.salidasDia, precioBase: x.precioSuelo ?? 2300, densidad: x.densidad, suelo: x.suelo, contexto: contexto(s, d)});
  s.fama0 = s.reputacion;
  return s;
}

const contexto = (e, d) => ({
  calidad: e.reputacion ?? d.satisfaccionDia, salidas: e.salidasDia, viajeros: e.viajerosDia, ocupacion: d.ahora.ocupacion, obras: Math.min(.5, (e.obras || []).reduce((a, o) => a + o.estorbo, 0)),
  intercambiador: e.intercambiador || 0, bicis: Math.min(1, (e.bicis || 0) / 200), fachada: e.fachada || 0, imagen: e.imagen2027 || 0, tiendas: d.comercio.cobertura
});

/**
 * El barrio dentro de `meses` meses si la estación sigue como está. No avanza la partida.
 * @returns ficha final (vivienda, oficinas, comercio, hoteles en m²; densidad 0-1; precioSuelo €/m²; vecinos 0-100…),
 *   más `serie` (una ficha por mes), `ingresosTotales` (€) y `barrio` (el estado interno, por si quieres seguir desde ahí).
 */
export function evolucionBarrio(estado = {}, meses = 12) {
  const d = detallarEstacion({...estado, hora: undefined, punta: undefined}), e = {...estado, ...d.estacion}, c = contexto({...e, reputacion: estado.reputacion, obras: estado.obras}, d);
  let b = estado.barrio ?? crearBarrio({tipo: e.tipo, viajerosDia: e.viajerosDia, salidasDia: e.salidasDia, precioBase: estado.precioSuelo, densidad: estado.densidad, suelo: estado.suelo, contexto: {...c, calidad: 60}});
  const serie = [], n = Math.round(acotar(Number(meses) || 0, 0, 1200));
  let total = 0;
  for (let i = 1; i <= n; i++) { b = pasoBarrio(b, c); total += b.captura; serie.push({mes: i, ...fichaBarrio(b)}); }
  return {...fichaBarrio(b), serie, ingresosTotales: Math.round(total), barrio: b};
}

/** Encarga una obra. Se paga al firmar; se puede usar el crédito, que cobra intereses. */
export function encargarMejora(estado, id) {
  const m = mejoras(estado).find(x => x.id === id);
  if (!m) throw Error('No existe la mejora «' + id + '».');
  if (!m.disponible) throw Error('Falta algo: ' + m.requisitos.filter(r => !r.cumplido).map(r => r.texto.toLowerCase()).join(', ') + '.');
  if (estado.caja - m.coste < -estado.credito) throw Error('No hay caja ni crédito para tanto.');
  if ((estado.obras || []).length >= 3) throw Error('Con tres obras a la vez ya no queda sitio para los viajeros.');
  return {...estado, caja: estado.caja - m.coste, obras: [...estado.obras, {id, nombre: m.nombre, restan: m.plazo, plazo: m.plazo, coste: m.coste, estorbo: m.estorbo, retrasada: false}]};
}
/** Palancas sin obra: renta de los locales (0,6-1,8), limpieza (0-2), turnos del control y suelo. */
export function fijarPolitica(estado, {renta, limpieza, turnos, suelo} = {}) {
  const s = {...estado};
  if (renta !== undefined) s.renta = acotar(Number(renta) || 1, .6, 1.8);
  if (limpieza !== undefined) s.limpieza = acotar(Number.isFinite(+limpieza) ? +limpieza : 1, 0, 2);
  if (turnos !== undefined) { if (!['todos', 'medidos', 'justos'].includes(turnos)) throw Error('Turnos desconocidos.'); s.turnos = turnos; }
  if (suelo !== undefined) { if (!Object.hasOwn(SUELO, suelo)) throw Error('Política de suelo desconocida.'); s.barrio = {...s.barrio, suelo}; }
  return s;
}

const MOTIVOS = ['ha aparecido una tubería que no estaba en los planos', 'ha aparecido un plano que no estaba en la tubería', 'el andamio está en otra provincia', 'han salido restos romanos: tres piedras y un concejal', 'la pieza ha llegado, pero para el otro lado', 'la subcontrata ha subcontratado', 'llueve, y nadie había contado con noviembre'];
/**
 * Un mes de partida. Los sucesos sin decidir se resuelven solos con la opción de no hacer nada.
 * @returns {{estado:object, informe:{fecha, viajerosMes, viajerosDia, satisfaccion, reputacion, colaViernes, ocupacionViernes, ingresos, costes, compensacion, aportacion, captura, intereses, resultado, caja, avisos:Array<{tipo, texto}>, evento:string|null}}}
 */
export function avanzarMes(estado) {
  let s = {...estado, obras: estado.obras.map(o => ({...o})), rachas: {...estado.rachas}, historial: [...estado.historial]};
  const avisos = [], n = s.meses;
  if (s.evento) { const r = decidirEvento(s); s = r.estado; avisos.push({tipo: 'suceso', texto: r.texto}); }
  // Mes normal, viernes y, si lo hubo, los días del suceso.
  s.estorbo = Math.min(.6, s.obras.reduce((a, o) => a + o.estorbo, 0));
  const estorbando = {...s, dia: 'medio'}, normal = detallarEstacion(estorbando), viernes = detallarEstacion({...s, dia: 'viernes'});
  const ev = s.efecto && eventoPorId(s.efecto.evento), dias = ev ? Math.min(28, s.efecto.dias) : 0;
  const raro = ev ? detallarEstacion(conEvento(estorbando, ev, ev.decisiones.find(x => x.id === s.efecto.decision))) : null;
  const mezcla = f => ((DIAS_MES - dias) * f(normal) + (raro ? dias * f(raro) : 0));
  const semana = mediaSemanal(s.tipo), ingresos = mezcla(d => d.ingresos.total) * semana, costes = mezcla(d => d.costes.total), compensacion = mezcla(d => d.compensacion) + (s.contrato || 0) * DIAS_MES;
  const sat = (.72 * normal.satisfaccionDia + .28 * viernes.satisfaccionDia) * (1 - Math.min(.6, dias / 12)) + (raro ? raro.satisfaccionDia * Math.min(.6, dias / 12) : 0);
  // Barrio.
  s.barrio = pasoBarrio(s.barrio, contexto({...s, reputacion: s.reputacion}, normal));
  const captura = s.barrio.captura, intereses = Math.max(0, -s.caja) * INTERES / 12, bruto = ingresos + compensacion - costes;
  // La central se lleva su parte y, además, barre el dinero parado: o se invierte o vuela.
  const parado = Math.max(0, s.caja - normal.costes.total * 365 * 2);
  const aportacion = Math.max(0, bruto) * s.aportacion + parado * s.barrido, resultado = bruto - aportacion + captura - intereses;
  s.caja += resultado;
  // Obras: una de cada cuatro se tuerce; con los vecinos en contra, más.
  const terminadas = [];
  for (const o of s.obras) {
    if (!o.retrasada && o.restan === Math.ceil(o.plazo / 2) && o.plazo > 2 && sorteo(s.semilla, 'obra', o.id, n) < (s.barrio.vecinos < 35 ? .5 : .25)) {
      const mas = Math.max(1, Math.round(o.plazo * (.12 + .28 * sorteo(s.semilla, 'cuanto', o.id, n)))), extra = Math.round(o.coste * .09 * sorteo(s.semilla, 'extra', o.id, n) / 100) * 100;
      o.retrasada = true; o.restan += mas; s.caja -= extra;
      avisos.push({tipo: 'obra', texto: `${o.nombre}: ${mas === 1 ? 'un mes más' : mas + ' meses más'} y ${extra.toLocaleString('es-ES')} €. ${MOTIVOS[Math.floor(sorteo(s.semilla, 'motivo', o.id, n) * MOTIVOS.length)].replace(/^./, c => c.toUpperCase())}.`});
    }
    if (--o.restan <= 0) terminadas.push(o);
  }
  s.obras = s.obras.filter(o => o.restan > 0);
  for (const o of terminadas) { s = aplicarMejora(s, o.id); avisos.push({tipo: 'obra', texto: `${o.nombre}: obra terminada.`}); }
  // Conservación: la gasta el uso y la devuelve la limpieza.
  const trote = s.viajerosDia / Math.max(1, s.vestibuloM2) / 9;
  s.conservacion = acotar(s.conservacion - .2 - .2 * Math.min(1.6, trote) + (s.limpieza - .55) * .4, 5, 100);
  // La fama tarda en llegar y en irse.
  s.reputacion = redondear(s.reputacion + (sat - s.reputacion) * (sat < s.reputacion ? .16 : .1), 3);
  // Demanda: tendencia, fama, barrio e intercambiador. Los trenes se ajustan si hay vía.
  s.potencial *= 1 + CRECIMIENTO / 12;
  const fama = 1 + TIRON * (s.reputacion - s.fama0), tope = capacidades({...s, dia: 'medio'});
  const meta = Math.max(0, s.potencial * fama * (1 + TIRON_INTERCAMBIADOR * s.intercambiador) + Math.max(0, s.barrio.viajeros) * .8 + Math.min(0, s.barrio.viajeros));
  s.viajerosDia += (Math.min(meta, tope.total * 1.04) - s.viajerosDia) * .07;
  const pide = s.salidas0 * (s.viajerosDia / Math.max(1, s.viajeros0)) ** .85, cabe = Math.max(tope.trenesMaximos, 0);
  s.salidasDia += (Math.min(pide, cabe) - s.salidasDia) * .1;
  if (pide > cabe * 1.02) avisos.push({tipo: 'vias', texto: 'Hay viajeros para más trenes, pero no vías donde ponerlos.'});
  if (tope.total < meta * .97) avisos.push({tipo: 'capacidad', texto: {control: 'El control de equipajes frena el crecimiento.', tornos: 'Los tornos frenan el crecimiento.', vestibulo: 'No cabe más gente en el vestíbulo.', anden: 'Los andenes se han quedado pequeños.', trenes: 'Los trenes salen llenos: hacen falta más o más largos.'}[tope.cuello]});
  // Rachas, crédito e intervención.
  s.rachas.contentos = sat >= 75 ? s.rachas.contentos + 1 : 0;
  s.rachas.beneficio = bruto + captura > 0 ? s.rachas.beneficio + 1 : 0;
  s.rachas.deuda = s.caja < -s.credito ? s.rachas.deuda + 1 : 0;
  if (s.rachas.deuda >= 3) {
    s.intervenciones++; s.rachas.deuda = 0; s.caja = Math.round(-s.credito * .25); s.obras = []; s.limpieza = .5; s.turnos = 'justos'; s.reputacion = Math.max(0, s.reputacion - 8);
    avisos.push({tipo: 'intervencion', texto: 'La central interviene la estación. Llega un señor con su propia silla y apaga la mitad de las luces.'});
  }
  s.efecto = null; s.estorbo = Math.min(.6, s.obras.reduce((a, o) => a + o.estorbo, 0));
  s.meses = n + 1; const fecha = s.fecha; s.fecha = siguiente(s.fecha);
  s.evento = eventoDelMes(s);
  const informe = {fecha, viajerosMes: Math.round(mezcla(d => d.servidos) * semana), viajerosDia: Math.round(s.viajerosDia), satisfaccion: redondear(sat, 1), reputacion: redondear(s.reputacion, 1), colaViernes: redondear(viernes.ahora.cola, 1), ocupacionViernes: redondear(viernes.ahora.ocupacion, 2),
    ingresos: Math.round(ingresos), costes: Math.round(costes), compensacion: Math.round(compensacion), aportacion: Math.round(aportacion), captura: Math.round(captura), intereses: Math.round(intereses), resultado: Math.round(resultado), caja: Math.round(s.caja), densidad: redondear(s.barrio.densidad, 4), avisos, evento: s.evento};
  s.historial.push({f: fecha, v: informe.viajerosDia, s: informe.satisfaccion, c: informe.caja}); if (s.historial.length > 36) s.historial = s.historial.slice(-36);
  return {estado: s, informe};
}

// ───────────────────────────────────────────────────────────────────────── retos
const premio = (e, base) => Math.round(base * acotar(((e.viajeros0 ?? e.viajerosDia) || 1) / 20000, .008, 4) ** .75 / 1000) * 1000;
/** Cuatro cadenas. Cada paso abre el siguiente; el premio es dinero de la central y fama. */
export const CADENAS = [
  {id: 'nadie-lo-pierde', nombre: 'Que nadie lo pierda', pasos: [
    {titulo: 'La cola, a raya', texto: 'Baja de 6 minutos la espera en la hora punta de un viernes.', meta: 6, menor: true, unidad: 'min', valor: x => x.viernes.ahora.cola, euros: 6e5, fama: 2},
    {titulo: 'Sitio para el equipaje', texto: 'Deja el vestíbulo por debajo del 75 % del aforo un viernes.', meta: 75, menor: true, unidad: '%', valor: x => x.viernes.ahora.ocupVestibulo * 100, euros: 9e5, fama: 2},
    {titulo: 'Sobrevivir al puente', texto: 'Con la afluencia de un puente, menos de 12 minutos de cola.', meta: 12, menor: true, unidad: 'min', valor: x => x.puente.ahora.cola, euros: 1.6e6, fama: 3},
    {titulo: 'Puntual y sin apreturas', texto: 'Con la afluencia de un puente, el vestíbulo dentro de su aforo.', meta: 100, menor: true, unidad: '%', valor: x => x.puente.ahora.ocupVestibulo * 100, euros: 2.6e6, fama: 4}]},
  {id: 'andar-por-casa', nombre: 'Como en casa', pasos: [
    {titulo: 'Un sitio decente', texto: 'Llega a 50 puntos de confort.', meta: 50, unidad: 'puntos', valor: x => x.normal.notas.confort, euros: 4e5, fama: 2},
    {titulo: 'Para todo el mundo', texto: 'Llega a 65 puntos de accesibilidad.', meta: 65, unidad: 'puntos', valor: x => x.normal.notas.acceso, euros: 9e5, fama: 3},
    {titulo: 'Medio año sin quejas', texto: 'Seis meses seguidos con la satisfacción en 75 o más.', meta: 6, unidad: 'meses', valor: x => x.e.rachas?.contentos ?? 0, euros: 1.5e6, fama: 3},
    {titulo: 'La estación que se enseña', texto: 'Llega a 88 de reputación.', meta: 88, unidad: 'puntos', valor: x => x.e.reputacion ?? x.normal.satisfaccionDia, euros: 3e6, fama: 4}]},
  {id: 'cuentas-claras', nombre: 'Cuentas claras', pasos: [
    {titulo: 'Persianas arriba', texto: 'Cubre el 70 % de lo que quieren comprar tus viajeros, sin locales vacíos.', meta: 70, unidad: '%', valor: x => x.normal.comercio.cobertura * Math.min(1, x.normal.comercio.abiertos / .9) * 100, euros: 5e5, fama: 1},
    {titulo: 'Un año en verde', texto: 'Doce meses seguidos sin perder dinero.', meta: 12, unidad: 'meses', valor: x => x.e.rachas?.beneficio ?? 0, euros: 8e5, fama: 1},
    {titulo: 'Casi se paga sola', texto: 'Que los ingresos cubran el 130 % de los costes, ayudas incluidas.', meta: 130, unidad: '%', valor: x => 100 * (x.normal.ingresos.total + x.normal.compensacion + (x.e.contrato || 0)) / x.normal.costes.total, euros: 1.6e6, fama: 2},
    {titulo: 'Sin deber nada', texto: 'Reúne en caja un año entero de gastos.', meta: 100, unidad: '%', valor: x => 100 * (x.e.caja ?? 0) / (x.normal.costes.total * 365), euros: 2e6, fama: 2}]},
  {id: 'barrio', nombre: 'Barrio de estación', pasos: [
    {titulo: 'Buenos vecinos', texto: 'Que el barrio te aprecie: 60 de 100.', meta: 60, unidad: 'puntos', valor: x => x.e.barrio?.vecinos ?? 50, euros: 3e5, fama: 1},
    {titulo: 'Las primeras grúas', texto: 'Haz crecer el barrio 3 puntos de densidad.', meta: 3, unidad: 'puntos', valor: x => x.e.barrio ? (x.e.barrio.densidad - x.e.barrio.densidad0) * 100 : 0, euros: 9e5, fama: 2},
    {titulo: 'Vienen a quedarse', texto: 'Un 12 % más de viajeros que cuando llegaste.', meta: 12, unidad: '%', valor: x => 100 * (x.e.viajerosDia / Math.max(1, x.e.viajeros0 ?? x.e.viajerosDia) - 1), euros: 1.6e6, fama: 2},
    {titulo: 'Una ciudad nueva', texto: 'Haz crecer el barrio 10 puntos sin perder a los vecinos.', meta: 10, unidad: 'puntos', valor: x => x.e.barrio && x.e.barrio.vecinos >= 45 ? (x.e.barrio.densidad - x.e.barrio.densidad0) * 100 : 0, euros: 3.2e6, fama: 4}]}
];
/**
 * El paso vivo de cada cadena.
 * @returns {Array<{id, cadena, paso, pasos, titulo, texto, unidad, meta, valor, progreso:number, cumplido:boolean, recompensa:{euros:number, reputacion:number}, siguiente:string|null}>}
 */
export function retos(estado) {
  const base = {...estado, hora: undefined, punta: undefined, dia: 'medio'}, x = {e: estado, normal: detallarEstacion(base), viernes: detallarEstacion({...base, dia: 'viernes'}), puente: detallarEstacion({...base, dia: 'puente'})};
  const conControl = x.normal.estacion.controles > 0 || x.normal.estacion.tornos > 0, cobrados = new Set(estado.cobrados || []), lista = [];
  for (const c of CADENAS) {
    const pasos = c.pasos.map((p, i) => ({...p, i})).filter(p => conControl || p.unidad !== 'min'), p = pasos.find(q => !cobrados.has(c.id + '-' + (q.i + 1)));
    if (!p) continue;
    const valor = p.valor(x), cumplido = p.menor ? valor <= p.meta : valor >= p.meta, k = pasos.indexOf(p);
    lista.push({id: c.id + '-' + (p.i + 1), cadena: c.nombre, paso: k + 1, pasos: pasos.length, titulo: p.titulo, texto: p.texto, unidad: p.unidad, meta: p.meta, valor: redondear(valor, 1), progreso: cumplido ? 1 : redondear(acotar(p.menor ? p.meta / Math.max(1e-6, valor) : valor / p.meta, 0, .99), 3), cumplido,
      recompensa: {euros: premio(estado, p.euros), reputacion: p.fama}, siguiente: pasos[k + 1]?.titulo ?? null});
  }
  return lista;
}
/** Cobra un reto cumplido y abre el siguiente de su cadena. */
export function cobrarReto(estado, id) {
  const r = retos(estado).find(x => x.id === id);
  if (!r) throw Error('Ese reto no está abierto.');
  if (!r.cumplido) throw Error('Todavía no: ' + r.valor.toLocaleString('es-ES') + ' de ' + r.meta.toLocaleString('es-ES') + ' ' + r.unidad + '.');
  return {...estado, caja: (estado.caja || 0) + r.recompensa.euros, reputacion: acotar((estado.reputacion ?? 60) + r.recompensa.reputacion * .5, 0, 100), cobrados: [...(estado.cobrados || []), id]};
}
