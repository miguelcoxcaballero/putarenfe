// Estación viva · lo que no estaba en el plan. Sucesos plausibles con decisiones de verdad.
// Cada decisión se puede consultar antes de tomarla: `previsionEvento` calcula la cola, el
// aforo y la satisfacción de esos días con el mismo modelo que el resto del juego.
import {acotar, completar, detallarEstacion, redondear, sorteo} from './modelo.js';

const talla = e => acotar((e.viajerosDia / 20000) ** .8, .004, 3.2);
const euros = (e, base) => Math.max(200, Math.round(base * talla(e) / 100) * 100);
const viajero = e => ['av', 'mixta', 'regional'].includes(e.tipo);

// mod: cambia el modelo esos días. demanda y salidas multiplican; retraso, carriles y estorbo suman.
// Lo demás es inmediato: caja (€), reputacion, vecinos y conservacion (puntos), obra (meses).
export const EVENTOS = [
  {id: 'puente-agosto', nombre: 'Puente de agosto', meses: [8], dias: 4, peso: 3, si: viajero,
    texto: 'Todo el país ha decidido salir el mismo viernes, a la misma hora y con sombrilla.', mod: {demanda: 1.55},
    decisiones: [
      {id: 'refuerzo', texto: 'Reforzar el control con personal de temporada', coste: e => euros(e, 26000), mod: {carriles: e => Math.max(1, Math.round(e.controles * .4))}, si: e => e.controles > 0, resultado: 'La cola avanza. Dos vigilantes nuevos ya saben decir «el portátil, en su funda».'},
      {id: 'valle', texto: 'Abaratar los billetes de las once', coste: e => euros(e, 15000), mod: {demanda: .8}, resultado: 'Una parte del puente se ha ido a las once. La otra ha preguntado si a las ocho también había descuento.'},
      {id: 'aguantar', texto: 'Aguantar el tirón', coste: () => 0, resultado: 'El puente ha pasado. Algunos viajeros, también, y sin despedirse.'}]},
  {id: 'semana-santa', nombre: 'Salida de Semana Santa', meses: [3, 4], dias: 6, peso: 2, si: viajero,
    texto: 'Media ciudad se va a ver procesiones. La otra media viene.', mod: {demanda: 1.38},
    decisiones: [
      {id: 'pasillos', texto: 'Separar llegadas y salidas con vallas', coste: e => euros(e, 9000), mod: {estorbo: .05, demanda: .94}, resultado: 'Dos corrientes, ningún choque y un capirote olvidado en consigna.'},
      {id: 'refuerzo', texto: 'Abrir más carriles de control', coste: e => euros(e, 24000), mod: {carriles: e => Math.max(1, Math.round(e.controles * .35))}, si: e => e.controles > 0, resultado: 'Los escáneres no han parado. El de los tambores, tampoco.'},
      {id: 'aguantar', texto: 'Lo de todos los años', coste: () => 0, resultado: 'Lo de todos los años.'}]},
  {id: 'final-copa', nombre: 'Final de Copa', meses: [4, 5], dias: 2, peso: 2, si: e => viajero(e) && e.viajerosDia > 4000,
    texto: 'Dos aficiones llegan en trenes distintos al mismo vestíbulo. Una de ellas va a volver enfadada.', mod: {demanda: 1.8, estorbo: .04},
    decisiones: [
      {id: 'pasillo', texto: 'Un vestíbulo para cada afición', coste: e => euros(e, 21000), mod: {estorbo: .1, demanda: .9}, conservacion: -1, resultado: 'No se han cruzado. Los de la cafetería del medio han vendido por duplicado.'},
      {id: 'charter', texto: 'Trenes especiales de madrugada', coste: e => euros(e, 34000), mod: {salidas: 1.3, demanda: .95}, reputacion: 1, conservacion: -2, resultado: 'A las tres de la mañana ya no quedaba nadie. Quedaban las bufandas.'},
      {id: 'cantar', texto: 'Dejar que canten', coste: () => 0, conservacion: -7, reputacion: -2, resultado: 'Han cantado. El eco del vestíbulo es excelente. Los bancos, no tanto.'}]},
  {id: 'huelga', nombre: 'Huelga de tres días', meses: null, dias: 3, peso: 1.1, si: e => e.salidasDia >= 10,
    texto: 'El comité pide lo que se firmó en el último acuerdo. Tienen la copia. Tú no la encuentras.', mod: {salidas: .55, retraso: 14},
    decisiones: [
      {id: 'firmar', texto: 'Cumplir el acuerdo', coste: e => euros(e, 95000), mod: {salidas: 1.75, retraso: -12}, reputacion: 1, resultado: 'Se desconvoca de madrugada. Aparece la copia: estaba en tu despacho.'},
      {id: 'informar', texto: 'Servicios mínimos y gente informando en el andén', coste: e => euros(e, 16000), mod: {demanda: .72, retraso: -4}, reputacion: -1, resultado: 'Quien ha venido sabía a lo que venía. Es más de lo que suele pasar.'},
      {id: 'esperar', texto: 'Esperar a que se cansen', coste: () => 0, reputacion: -4, resultado: 'Se ha cansado antes el viajero.'}]},
  {id: 'ola-calor', nombre: 'Ola de calor', meses: [6, 7, 8], dias: 9, peso: 3, si: () => true,
    texto: 'Aviso naranja: 41 grados a la sombra. En el andén, la sombra es una farola.', mod: {temperatura: 41},
    decisiones: [
      {id: 'agua', texto: 'Agua fría y ventiladores', coste: e => euros(e, 12000), mod: {temperatura: 34}, reputacion: 1, resultado: 'Tres palés de agua. El último botellín lo ha pedido el tren.'},
      {id: 'club', texto: 'Abrir la sala Club a todo el mundo', coste: e => euros(e, 5000), mod: {temperatura: 32}, si: e => e.salaClub > 0, reputacion: 2, resultado: 'Un señor de clase preferente ha compartido enchufe. Se recupera en su domicilio.'},
      {id: 'cartel', texto: 'Poner un cartel recomendando hidratarse', coste: () => 0, reputacion: -2, resultado: 'El cartel se ha combado.'}]},
  {id: 'nevada', nombre: 'Nevada', meses: [12, 1, 2], dias: 3, peso: 1.6, si: e => e.salidasDia > 0,
    texto: 'Nieva en media meseta. Los trenes llegan cuando llegan y nadie quiere esperar en la calle.', mod: {temperatura: -3, retraso: 38, salidas: .7},
    decisiones: [
      {id: 'caldo', texto: 'Mantas, caldo y enchufes', coste: e => euros(e, 14000), mod: {temperatura: 9}, reputacion: 3, resultado: 'El caldo ha salido en las noticias. El retraso, en letra pequeña.'},
      {id: 'autobuses', texto: 'Autobuses hasta donde se pueda', coste: e => euros(e, 38000), mod: {demanda: .7, retraso: -20}, reputacion: 1, resultado: 'Han llegado casi todos. El conductor del último bus pide que le llamen por su nombre.'},
      {id: 'megafonia', texto: 'Anunciar que se están evaluando alternativas', coste: () => 0, reputacion: -5, resultado: 'Las alternativas siguen en evaluación.'}]},
  {id: 'apagon', nombre: 'Apagón general', meses: null, dias: 1, peso: .25, si: () => true,
    texto: 'Se va la luz en toda la península. Los tornos se abren, los paneles callan y la gente se mira.', mod: {salidas: .08, retraso: 240, temperatura: 24},
    decisiones: [
      {id: 'noche', texto: 'Abrir toda la noche: mantas, agua y una radio', coste: e => euros(e, 30000), mod: {demanda: .8}, reputacion: 6, vecinos: 6, resultado: 'Doscientas personas han dormido aquí. Por la mañana han recogido ellas.'},
      {id: 'desalojar', texto: 'Desalojar y cerrar', coste: () => 0, mod: {demanda: .4}, reputacion: -6, vecinos: -5, resultado: 'Protocolo cumplido. En la acera de enfrente opinan otra cosa.'}]},
  {id: 'robo-cable', nombre: 'Robo de cable', meses: null, dias: 2, peso: 1.2, si: e => e.salidasDia > 4,
    texto: 'Faltan trescientos metros de cobre. El que se los llevó no necesitó billete.', mod: {retraso: 22, salidas: .85},
    decisiones: [
      {id: 'cuadrilla', texto: 'Cuadrilla de urgencia y vigilancia nocturna', coste: e => euros(e, 27000), mod: {retraso: -14}, resultado: 'Cable nuevo a las seis de la mañana. Esta vez, con alarma.'},
      {id: 'turno', texto: 'Esperar al turno de mañana', coste: () => 0, reputacion: -2, resultado: 'El turno de mañana ha llegado tarde: venía en tren.'}]},
  {id: 'goteras', nombre: 'Goteras', meses: [10, 11, 12, 1, 2, 3, 4], dias: 6, peso: 2.4, si: e => e.conservacion < 68,
    texto: 'Llueve fuera y, por solidaridad, también dentro.', mod: {estorbo: .12},
    decisiones: [
      {id: 'cubierta', texto: 'Reparar la cubierta', coste: e => Math.round(e.vestibuloM2 * 34 / 100) * 100, mod: {estorbo: -.06}, conservacion: 16, resultado: 'Tejado sano. Los cubos vuelven al cuarto de limpieza con honores.'},
      {id: 'cubos', texto: 'Cubos y suelo mojado', coste: () => 0, conservacion: -5, reputacion: -2, resultado: 'Una turista los ha fotografiado. Cree que es una instalación.'}]},
  {id: 'visita-ministerial', nombre: 'Visita del ministerio', meses: null, dias: 1, peso: 1.3, si: e => e.viajerosDia > 1500,
    texto: 'El ministerio quiere una foto cortando cinta. Traen la cinta. Preguntan qué se inaugura.', mod: {estorbo: .12},
    decisiones: [
      {id: 'cinta', texto: 'Cortar media estación para la foto', coste: () => 0, mod: {estorbo: .22}, caja: e => euros(e, 120000), reputacion: -3, resultado: 'Foto magnífica. Al fondo se distingue a cuatrocientas personas perdiendo un tren.'},
      {id: 'cola', texto: 'Que pasen por el control, como todos', coste: () => 0, si: e => e.controles > 0, reputacion: 3, resultado: 'Han hecho cola. Han preguntado si siempre es así. Se ha hecho un silencio muy útil.'},
      {id: 'obra', texto: 'Enseñarles la obra que va con retraso', coste: () => 0, si: e => (e.obras || []).length > 0, obra: -1, reputacion: 1, resultado: 'De pronto hay cuadrilla los sábados.'}]},
  {id: 'rodaje', nombre: 'Rodaje de una película', meses: null, dias: 3, peso: .9, si: e => e.nivel >= 1,
    texto: 'Una productora quiere rodar una despedida en tu andén. Necesita lluvia, vapor y que no pase ningún tren.', mod: {},
    decisiones: [
      {id: 'dia', texto: 'Cederles medio andén de día', coste: () => 0, mod: {estorbo: .14, retraso: 5}, caja: e => euros(e, 58000), reputacion: 1, resultado: 'Diecisiete tomas del mismo beso. En la quince se oye «próxima estación».'},
      {id: 'noche', texto: 'Solo de noche', coste: () => 0, caja: e => euros(e, 24000), resultado: 'Han rodado el amanecer a las tres. Nadie se ha enterado, que era la idea.'},
      {id: 'no', texto: 'Decir que no', coste: () => 0, vecinos: -1, resultado: 'La ruedan en otra estación. Ponen tu nombre en el cartel.'}]},
  {id: 'maleta-sola', nombre: 'Una maleta sola', meses: null, dias: 1, peso: 1.1, si: e => e.viajerosDia > 2500,
    texto: 'Hay una maleta sin dueño junto al panel. Se ha hecho un círculo a su alrededor. Hay quien le hace fotos.', mod: {retraso: 18},
    decisiones: [
      {id: 'protocolo', texto: 'Protocolo completo: desalojar esa zona', coste: e => euros(e, 6000), mod: {estorbo: .3}, reputacion: 1, resultado: 'Contenía tres camisas y un jamón. El dueño ha preguntado primero por el jamón.'},
      {id: 'megafono', texto: 'Preguntar tres veces por megafonía', coste: () => 0, mod: {retraso: 8}, reputacion: -1, resultado: 'Ha aparecido el dueño: estaba haciendo fotos a la maleta.'}]},
  {id: 'video-viral', nombre: 'Un vídeo de la cola', meses: null, dias: 5, peso: 2.2, si: (e, d) => d.ahora.cola > 7,
    texto: 'Alguien ha grabado la cola del control con música de documental. Lleva dos millones de reproducciones.', mod: {},
    decisiones: [
      {id: 'abrir', texto: 'Abrir más carriles esta semana y contarlo', coste: e => euros(e, 23000), mod: {carriles: e => Math.max(1, Math.round(e.controles * .3))}, reputacion: 2, resultado: 'Segunda parte del vídeo: «Pues han abierto otro». Menos visitas, mejores comentarios.'},
      {id: 'comunicado', texto: 'Un comunicado con la media anual', coste: () => 0, reputacion: -4, resultado: 'La media anual era correcta. La cola del vídeo, también.'}]},
  {id: 'escalera-parada', nombre: 'La escalera mecánica no sube', meses: null, dias: 12, peso: 1.7, si: e => e.mecanicas > 0 && e.conservacion < 78,
    texto: 'Lleva una pieza que solo se fabrica en agosto y en un país que en agosto cierra.', mod: {mecanicas: -1},
    decisiones: [
      {id: 'repuesto', texto: 'Traer la pieza por avión', coste: e => euros(e, 19000), mod: {mecanicas: 1}, conservacion: 3, resultado: 'Sube. La pieza ha viajado más rápido que cualquiera de tus viajeros.'},
      {id: 'cinta', texto: 'Precinto y un cartel de disculpas', coste: () => 0, reputacion: -2, resultado: 'Técnicamente sigue siendo una escalera.'}]},
  {id: 'mercadillo', nombre: 'Los vecinos piden la plaza', meses: [4, 5, 6, 9, 10, 12], dias: 4, peso: 1.1, si: e => !!e.barrio && e.viajerosDia > 200,
    texto: 'La asociación quiere un mercado de fin de semana en la puerta. Prometen recoger.', mod: {},
    decisiones: [
      {id: 'si', texto: 'Cederles la plaza', coste: () => 0, mod: {estorbo: .05, demanda: 1.04}, vecinos: 7, conservacion: -1, resultado: 'Han recogido. Ha sobrado un queso para la plantilla.'},
      {id: 'alquilar', texto: 'Cobrarles por metro', coste: () => 0, caja: e => euros(e, 14000), vecinos: -5, resultado: 'Hay mercado. Y una pancarta con la tarifa por metro.'},
      {id: 'no', texto: 'La plaza es de la estación', coste: () => 0, vecinos: -7, resultado: 'La plaza sigue vacía y siendo tuya.'}]},
  {id: 'palomas', nombre: 'Palomas', meses: null, dias: 7, peso: .9, si: e => e.vestibuloM2 > 300,
    texto: 'Han elegido la viga que da a la cafetería. No tienen billete ni intención de sacarlo.', mod: {},
    decisiones: [
      {id: 'halcon', texto: 'Contratar a un halconero', coste: e => euros(e, 7000), conservacion: 4, reputacion: 1, resultado: 'El halcón se llama Puntual. Es el primero que lo es.'},
      {id: 'pinchos', texto: 'Pinchos en las vigas', coste: e => euros(e, 2500), conservacion: 1, resultado: 'Las palomas los usan para sujetar el nido.'},
      {id: 'convivir', texto: 'Convivir', coste: () => 0, conservacion: -4, resultado: 'Hay café con leche y café con riesgo.'}]},
  {id: 'excursion', nombre: 'Excursión escolar', meses: [3, 4, 5, 6, 10, 11], dias: 1, peso: 1, si: e => ['regional', 'apeadero', 'cercanias'].includes(e.tipo),
    texto: 'Tres colegios vienen a ver trenes. Son noventa y han desayunado fuerte.', mod: {},
    decisiones: [
      {id: 'cabina', texto: 'Enseñarles una cabina', coste: e => euros(e, 3000), mod: {retraso: 4}, reputacion: 2, vecinos: 3, resultado: 'Noventa futuros maquinistas y una bocina que ha sonado noventa veces.'},
      {id: 'folleto', texto: 'Un folleto y al autobús', coste: () => 0, resultado: 'Con el folleto han hecho aviones. Volaban a su hora.'}]}
];
const PORID = new Map(EVENTOS.map(x => [x.id, x]));
const valor = (v, e) => typeof v === 'function' ? v(e) : v ?? 0;

/** Aplica a la estación lo que cambia durante el suceso (y, si se da, durante la decisión). */
export function conEvento(estado, evento, decision) {
  const e = completar(estado), m = {demanda: 1, salidas: 1, retraso: 0, carriles: 0, estorbo: 0, mecanicas: 0};
  for (const fuente of [evento?.mod, decision?.mod]) if (fuente) for (const [k, v] of Object.entries(fuente)) {
    const n = valor(v, e);
    if (k === 'demanda' || k === 'salidas') m[k] *= n; else if (k === 'temperatura') m.temperatura = n; else m[k] += n;
  }
  return {...estado, factorDemanda: e.factorDemanda * m.demanda, salidasDia: e.salidasDia * m.salidas, retraso: Math.max(0, e.retraso + m.retraso), controles: Math.max(0, e.controles + m.carriles),
    estorbo: acotar(e.estorbo + m.estorbo, 0, .8), mecanicas: Math.max(0, e.mecanicas + m.mecanicas), temperatura: m.temperatura ?? e.temperatura};
}

const opcionesDe = (ev, estado) => ev.decisiones.filter(x => !x.si || x.si(estado));
/** Ficha de un suceso para la interfaz, con lo que cuesta y lo que se espera de cada decisión. */
export function fichaEvento(estado, id) {
  const ev = PORID.get(id);
  if (!ev) throw Error('No existe el suceso «' + id + '».');
  const e = {...estado, ...completar(estado)};
  return {
    id, nombre: ev.nombre, texto: ev.texto, dias: ev.dias,
    decisiones: opcionesDe(ev, e).map(x => ({id: x.id, texto: x.texto, coste: valor(x.coste, e), ingreso: valor(x.caja, e), reputacion: x.reputacion || 0, vecinos: x.vecinos || 0, conservacion: x.conservacion || 0, prevision: previsionEvento(estado, id, x.id)}))
  };
}
/** Qué pasaría en la peor hora de esos días si eliges esto. */
export function previsionEvento(estado, id, decisionId) {
  const ev = PORID.get(id), x = ev?.decisiones.find(d => d.id === decisionId);
  if (!x) throw Error('Esa decisión no existe.');
  const d = detallarEstacion({...conEvento(estado, ev, x), hora: undefined, punta: undefined});
  return {colaMin: redondear(d.ahora.cola, 1), ocupacion: redondear(d.ahora.ocupacion, 2), satisfaccion: redondear(d.satisfaccionDia, 1), ingresosDia: Math.round(d.ingresos.total)};
}
/** El suceso de este mes, si toca. Determinista: depende de la semilla y de la fecha. */
export function eventoDelMes(estado) {
  const e = {...estado, ...completar(estado)}, mes = Number(String(estado.fecha || '2027-01').slice(5, 7)), n = estado.meses || 0, semilla = estado.semilla ?? e.nombre;
  if (sorteo(semilla, 'hay-suceso', n) > .42) return null;
  const d = detallarEstacion({...estado, hora: undefined, punta: 1.24}), recientes = estado.sucesos || {};
  const posibles = EVENTOS.filter(x => (!x.meses || x.meses.includes(mes)) && !(n - (recientes[x.id] ?? -99) < 11) && x.si(e, d) && opcionesDe(x, e).length > 1);
  let r = sorteo(semilla, 'suceso', n) * posibles.reduce((a, x) => a + x.peso, 0);
  for (const x of posibles) if ((r -= x.peso) < 0) return x.id;
  return null;
}
/** Resuelve un suceso: lo que se nota ya y lo que durará este mes. Sin decisión, la última: la de no hacer nada. */
export function decidirEvento(estado, decisionId) {
  const ev = PORID.get(estado.evento);
  if (!ev) throw Error('No hay ningún suceso pendiente.');
  const e = {...estado, ...completar(estado)}, lista = opcionesDe(ev, e), x = decisionId === undefined ? lista.at(-1) : lista.find(d => d.id === decisionId);
  if (!x) throw Error('Esa decisión no está disponible.');
  const coste = valor(x.coste, e), ingreso = valor(x.caja, e), estadoNuevo = {...estado, evento: null, sucesos: {...(estado.sucesos || {}), [ev.id]: estado.meses || 0}, efecto: {evento: ev.id, decision: x.id, dias: ev.dias}};
  estadoNuevo.caja = (estado.caja || 0) - coste + ingreso;
  estadoNuevo.reputacion = acotar((estado.reputacion ?? 60) + (x.reputacion || 0) * .6, 0, 100);
  estadoNuevo.conservacion = acotar(e.conservacion + (x.conservacion || 0), 0, 100);
  if (estado.barrio) estadoNuevo.barrio = {...estado.barrio, vecinos: acotar(estado.barrio.vecinos + (x.vecinos || 0), 0, 100)};
  if (x.obra && estado.obras?.length) estadoNuevo.obras = estado.obras.map((o, i) => i ? o : {...o, restan: Math.max(1, o.restan + x.obra)});
  return {estado: estadoNuevo, texto: x.resultado, coste, ingreso, evento: ev.id, decision: x.id};
}
export const eventoPorId = id => PORID.get(id) || null;
