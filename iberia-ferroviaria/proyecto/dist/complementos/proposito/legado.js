// legado.js — Lo que queda: 40 logros, el informe de cada diciembre y el balance final.
//
//   cerrarMes(estado, foto, pulso, extra) → { avisos, logros:[nuevos], informeAnual:null|informe }
//        una vez al mes, DESPUÉS de carrera.progreso(). Hace todo lo de abajo. Repetir el mes no suma nada.
//        extra = { cumplidos: encargos cumplidos este mes (lista o número) }, opcional
//   informeAnual(estado, foto, pulso)     → null, o el informe si la foto es de diciembre (anota el mes si aún no lo está)
//   verLogros(estado, foto?, pulso?)      → [{ id, nombre, pista, texto, dato, secreto, conseguido:null|'2026-05', avance:null|0-1 }]
//        Los secretos sin conseguir salen como «Secreto», sin pista de más. Con foto, los contables dicen cuánto llevan.
//   legado(estado, foto?, pulso?)         → el balance final; se puede pedir en cualquier momento, sin escribir nada
//   verAnios(estado)                      → [{ anio, meses, viajeros, puntualidad, resultado, … }] para las gráficas
//
//   informe = { anio, titular, titulares:[{ seccion, titulo, texto }],
//               cifras:[{ id, nombre, valor, anterior, texto, cambio, sentido:-1|0|1 }],     sentido: si es buena noticia
//               pueblo:null|{ codigo, nombre, motivo, texto, lugar }, linea:null|{ id, nombre, motivo, texto },
//               patinazo:{ tipo, titulo, texto, gravedad:0-3, lugar? }, efemeride,
//               valoracion:{ nota:0-10, calificacion, notas:[{ id, nombre, nota }], texto:[párrafos] } }
//   legado  = { estilo:{ id, nombre, lema, texto }, segundo:null|{ id, nombre }, estilos:[{ id, nombre, afinidad:0-100, porque }],
//               puntuacion:{ total:0-1000, rango, partes:[{ id, nombre, puntos, maximo, formula }] },
//               resumen, momentos:[{ fecha, texto }], anios, placa }
//
// Los logros que la red heredada ya cumplía el primer mes no se regalan: hay que perderlos y recuperarlos, o
// conservarlos un año entero.

import { azar, elegir } from './azar.js';
import { historial } from './encargos.js';
import { esNum, entre, suma, media, redondea, cifra, plural, personas, dinero, mesDe, nombreMes, fechaLarga, marca, plano, extranjera, kmEntre,
  medidas, relacion, puebloVivo, cabezas, mayus, rellena, nivelDe, NIVELES } from './carrera.js';

const lista = x => Array.isArray(x) ? x : [];
const firma = (x, d = 0) => (x > 0 ? '+' : '') + cifra(x, d);

/* ═════════ contexto: la foto, ya masticada ═════════ */

const SITIO = { madrid: [-3.6906, 40.4247, 14], teruel: [-1.107, 40.341, 6], soria: [-2.477, 41.757, 6], canfranc: [-.516, 42.751, 4], bilbao: [-2.935, 43.263, 8], donostia: [-1.976, 43.318, 7],
  almeria: [-2.455, 36.834, 7], barcelona: [2.14, 41.38, 14], girona: [2.817, 41.979, 7], figueres: [2.943, 42.265, 9], plasencia: [-6.095, 40.025, 8], caceres: [-6.385, 39.461, 8], merida: [-6.342, 38.922, 7],
  salamanca: [-5.647, 40.972, 8], zamora: [-5.74, 41.515, 8], astorga: [-6.046, 42.453, 7], leon: [-5.583, 42.596, 9], lisboa: [-9.13, 38.74, 22] };

function contexto(estado, foto, pulso, m = medidas(estado, foto, pulso)) {
  const c = { estado, foto, pulso, m, h: estado.legado, mes: mesDe(foto?.fecha), servicios: lista(foto?.servicios).filter(Boolean) };
  const cache = {};
  const perezoso = (k, f) => Object.defineProperty(c, k, { get: () => cache[k] ??= f(), enumerable: true });
  perezoso('estacion', () => new Map(lista(foto?.estaciones).map(e => [e?.id, e])));
  c.sitio = nombre => {
    if (cache['s-' + nombre]) return cache['s-' + nombre];
    const ids = new Set(), [x, y, r] = SITIO[nombre], margen = r / 80;
    for (const e of lista(foto?.estaciones)) if (e && Math.abs(e.lat - y) < margen && Math.abs(e.lon - x) < margen && kmEntre(e.lon, e.lat, x, y) <= r) ids.add(e.id);
    return cache['s-' + nombre] = ids;
  };
  c.para = (s, ...nombres) => nombres.some(n => { const ids = c.sitio(n); return ids.size > 0 && lista(s.paradas).some(id => ids.has(id)); });
  c.trenesEn = nombre => suma(c.servicios, s => c.para(s, nombre) ? s.trenesDia : 0);
  perezoso('propios', () => c.m.nuevas.map(x => x.servicio));
  c.minutosEntre = (s, a, b) => {
    const p = lista(s.paradas), t = lista(s.minutos), i = p.findIndex(id => c.sitio(a).has(id)), j = p.findIndex(id => c.sitio(b).has(id));
    return i < 0 || j < 0 || !esNum(t[i]) || !esNum(t[j]) ? Infinity : Math.abs(t[i] - t[j]);
  };
  c.habitantes = e => { const f = e?.pueblo != null ? pulso?.pueblos?.get(String(e.pueblo)) : null; return f?.poblacion; };
  return c;
}
const duracion = s => { const t = lista(s.minutos); return t.length > 1 ? Math.abs(t[t.length - 1] - t[0]) : 0; };
const enRacha = (h, n, f) => h.length >= n && h.slice(-n).every(f);

/* ═════════ los 40 logros ═════════ */

// `prueba` mira la foto, el pulso o las medidas de carrera.js; `cuenta` devuelve [llevas, hacen falta].
export const LOGROS = [
  // ── El país
  { id: 'primer-silbato', nombre: 'Primer silbato', pista: 'Abre una línea que no existía.', texto: 'Has abierto tu primera línea.', cuenta: c => [c.m.nuevas.length, 1],
    dato: 'El primer tren de la Península salió de Barcelona hacia Mataró el 28 de octubre de 1848.' },
  { id: 'cuba', nombre: 'Más se perdió en Cuba', pista: 'Ten diez líneas nuevas en marcha.', texto: 'Diez líneas nuevas en marcha a la vez.', cuenta: c => [c.m.lineas, 10],
    dato: 'El primer ferrocarril español no estaba en la Península: fue La Habana–Bejucal, en 1837, once años antes que el de Mataró.' },
  { id: 'amantes', nombre: 'Los amantes ya no esperan', pista: 'Lleva doce trenes diarios por sentido a Teruel.', texto: 'Teruel tiene doce trenes diarios por sentido.', cuenta: c => [c.trenesEn('teruel'), 12],
    dato: 'Teruel ha pasado décadas como la única capital de provincia de la Península sin tren directo a Madrid.' },
  { id: 'numancia', nombre: 'Numancia no se rinde', pista: 'Lleva ocho trenes diarios por sentido a Soria.', texto: 'Soria tiene ocho trenes diarios por sentido.', cuenta: c => [c.trenesEn('soria'), 8],
    dato: 'Soria llegó a ser un cruce de líneas hacia Torralba, Calatayud, Burgos y Castejón. Solo ha sobrevivido la primera.' },
  { id: 'canfranc', nombre: 'La estación más grande que su pueblo', pista: 'Pon seis trenes diarios por sentido en Canfranc.', texto: 'Seis trenes diarios suben hasta Canfranc.', cuenta: c => [c.trenesEn('canfranc'), 6],
    dato: 'La estación de Canfranc mide 241 metros de largo. Se inauguró en 1928 y perdió el tren a Francia en 1970, cuando un mercancías descarriló y se llevó por delante el puente de L’Estanguet.' },
  { id: 'ultimo-vecino', nombre: 'Hasta el último vecino', pista: 'Que una línea nueva pare en un pueblo de menos de 200 habitantes.', texto: 'Una línea tuya para donde viven menos de 200 personas.',
    prueba: c => c.propios.some(s => lista(s.paradas).some(id => { const n = c.habitantes(c.estacion.get(id)); return n > 0 && n < 200; })),
    dato: 'Otero de Sanabria, en Zamora, estrenó estación de alta velocidad en 2021 con unos 25 vecinos censados.' },
  { id: 'cartel', nombre: 'Se vende pueblo (retirado)', pista: 'Saca del declive a diez pueblos.', texto: 'Diez pueblos que se apagaban vuelven a crecer.', cuenta: c => [c.m.salvados, 10],
    dato: 'Seis de cada diez municipios españoles tienen menos de mil vecinos. En todos ellos juntos vive menos del 3 % de la población.' },
  { id: 'vuelven', nombre: 'La España que vuelve', pista: 'Saca del declive a cien pueblos.', texto: 'Cien pueblos han cambiado de rumbo.', cuenta: c => [c.m.salvados, 100],
    dato: 'Tras décadas de caída, la población rural española encadenó siete años seguidos de crecimiento entre 2018 y 2025.' },
  { id: 'media-hora', nombre: 'A media hora de todo', pista: 'Que nueve de cada diez personas tengan tren útil a menos de media hora.', texto: 'Nueve de cada diez personas tienen el tren a mano.', cuenta: c => [c.pulso?.pueblos?.size ? (c.pulso.pais?.conTren ?? 0) * 100 : 0, 90],
    dato: 'El 1 de enero de 1985 se cerraron de golpe 914 km de vía y otros 933 se quedaron solo para mercancías.' },
  { id: 'devolucion-reyes', secreto: true, nombre: 'Devolución de Reyes', pista: 'Algo que se quitó un enero.', texto: 'Has estrenado una línea en enero, el mes en que en 1985 se cerraron tantas.', prueba: c => c.mes.mes === 1 && c.h.meses > 1 && c.h.estrenos > 0,
    dato: 'Entre los cierres de aquel enero estuvo la línea de Guadix a Almendricos: 161 km que unían Granada con Murcia.' },
  { id: 'via-verde', secreto: true, nombre: 'Vía verde', pista: 'Hay ausencias que se pasean en bici.', texto: 'Diez pueblos se han quedado sin tren contigo al mando.', cuenta: c => [c.h.sinTren, 10],
    dato: 'Más de 3.000 kilómetros de vías abandonadas son hoy vías verdes. Se pasea muy bien por ellas. El tren pasaba mejor.' },
  { id: 'no-madrid', nombre: 'No todo pasa por Madrid', pista: 'Abre diez líneas que no paren en Madrid.', texto: 'Diez líneas nuevas que no pisan Madrid.', cuenta: c => [c.propios.filter(s => !c.para(s, 'madrid')).length, 10],
    dato: 'La ley de ferrocarriles de 1855 ya llamaba «de primer orden» a las líneas que salían de Madrid hacia las costas y las fronteras.' },
  { id: 'plata', nombre: 'La Ruta de la Plata ataca de nuevo', pista: 'Une Extremadura con Salamanca, Zamora o León sin pasar por Madrid.', texto: 'Vuelve a haber tren por la Ruta de la Plata.', prueba: c => c.propios.some(s => c.para(s, 'plasencia', 'caceres', 'merida') && c.para(s, 'salamanca', 'zamora', 'astorga', 'leon') && !c.para(s, 'madrid')),
    dato: 'El tren de Plasencia a Astorga dejó de llevar viajeros el 1 de enero de 1985. La carretera se quedó con todo el trabajo.' },
  { id: 'cabos', nombre: 'Del cabo de Gata al cabo de Creus', pista: 'Une Almería con Barcelona, Girona o Figueres sin transbordo.', texto: 'Un tren directo recorre el Mediterráneo de punta a punta.', prueba: c => c.propios.some(s => c.para(s, 'almeria') && c.para(s, 'barcelona', 'girona', 'figueres')),
    dato: 'En 2022, para ir en tren de Almería a Murcia, que por carretera son poco más de 200 km, había que subir hasta La Mancha.' },
  { id: 'y-griega', nombre: 'La Y, por fin', pista: 'Une Bilbao y Donostia en menos de una hora.', texto: 'De Bilbao a Donostia, en menos de una hora.', prueba: c => c.propios.some(s => c.minutosEntre(s, 'bilbao', 'donostia') < 60),
    dato: 'Las obras de la Y vasca empezaron en 2006. Hay quien nació con la primera piedra y votó antes de que pasara el primer tren.' },
  // ── La obra
  { id: 'topo', nombre: 'Oficio de topo', pista: 'Abre 100 km de obra.', texto: 'Cien kilómetros de obra abiertos.', cuenta: c => [c.m.km, 100],
    dato: 'El túnel ferroviario más largo de España es el de Guadarrama: 28,4 km por debajo de la sierra, abierto en 2007.' },
  { id: 'engana', nombre: 'La Engaña, nunca más', pista: 'Termina diez obras y no dejes ninguna fuera de plazo.', texto: 'Diez obras terminadas y ninguna olvidada.', prueba: c => c.m.obras >= 10 && !lista(c.foto?.obras).some(o => atraso(o, c.mes) > 0),
    dato: 'El túnel de La Engaña, entre Burgos y Cantabria, se acabó de perforar en 1959. Medía casi siete kilómetros, fue el más largo del país y nunca lo cruzó un tren.' },
  { id: 'luz', nombre: 'Hágase la luz', pista: 'Electrifica 200 km.', texto: 'Doscientos kilómetros nuevos bajo catenaria.', cuenta: c => [c.m.electrificado, 200],
    dato: 'La primera catenaria de vía ancha se encendió en Almería, entre Gérgal y Santa Fe, en 1911. Servía para bajar mineral.' },
  { id: 'arco', nombre: 'Arco de triunfo', pista: 'Abre una sola línea nueva de 100 km o más.', texto: 'Una obra tuya, de una sentada, pasa de los 100 km.', cuenta: c => [c.m.mayorObra, 100],
    dato: 'El viaducto del Almonte, en Cáceres, salva el río con un arco de hormigón de 384 metros, récord mundial en alta velocidad cuando se terminó.' },
  { id: 'palmeras', nombre: 'Vestíbulo con palmeras', pista: 'Sube diez niveles de estación entre todas.', texto: 'Diez ampliaciones de estación.', cuenta: c => [c.m.estaciones, 10],
    dato: 'En la nave antigua de Atocha hay un jardín tropical de 4.000 m² con más de 7.000 plantas. Se plantó en 1992.' },
  // ── El servicio
  { id: 'suizo', nombre: 'Más puntual que un suizo', pista: 'Encadena doce meses con el 95 % de puntualidad.', texto: 'Un año entero al 95 %.', cuenta: c => { const h = c.m.hist.p; let n = 0; for (let i = h.length - 1; i >= 0 && h[i] >= 95; i--) n++; return [n, 12]; },
    dato: 'En Suiza un tren solo es puntual si llega con menos de tres minutos de retraso. En 2024 lo fue el 93 %, su mejor año.' },
  { id: 'reloj-parado', secreto: true, nombre: 'El reloj parado también acierta', pista: 'Dos veces al día, por lo menos.', texto: 'Un mes con menos del 60 % de puntualidad.', prueba: c => c.m.puntualidad < 60,
    dato: 'Hasta el 31 de diciembre de 1900 España no tuvo una hora oficial única. El decreto que la trajo se pensó para los ferrocarriles y los servicios públicos.' },
  { id: 'cinco-minutos', nombre: 'Cinco minutos y te devuelvo el dinero', pista: 'Que un AVE nuevo llegue al 97 % de puntualidad.', texto: 'Un AVE tuyo cumple el 97 % de las veces.', prueba: c => c.propios.some(s => /^AV/i.test(s.producto ?? '') && s.puntualidad >= 97),
    dato: 'El primer AVE, el de Sevilla, llegó a devolver el billete entero con solo cinco minutos de retraso.' },
  { id: 'sardinas', secreto: true, nombre: 'Lata de sardinas', pista: 'Donde caben dos, caben tres.', texto: 'Una línea tuya va con más gente que asientos.', prueba: c => c.propios.some(s => s.ocupacion >= 1),
    dato: 'En las estaciones de Tokio llegó a haber empleados con guante blanco cuyo trabajo era empujar a los viajeros para que cerrasen las puertas.' },
  { id: 'fantasma', secreto: true, nombre: 'El tren fantasma', pista: 'Va, vuelve y nadie lo ha visto.', texto: 'Una línea tuya circula casi vacía.', prueba: c => c.propios.some(s => s.ocupacion <= .05 && s.trenesDia >= 1),
    dato: 'La línea de Lleida a La Pobla de Segur iba a ser un trozo de un Baeza–Saint-Girons de 850 km. Se quedó en 89.' },
  { id: 'botijo', nombre: 'Tren botijo', pista: 'Bate el récord de viajeros en pleno verano.', texto: 'El mejor mes de tu historia ha sido en verano.', prueba: c => c.h.meses > 12 && (c.mes.mes === 7 || c.mes.mes === 8) && c.h.rec.v?.[1] === c.mes.clave,
    dato: 'Desde 1893, los madrileños bajaban a Alicante en trenes baratos de verano. Los llamaban «botijo» por lo que llevaba cada viajero para no pasar sed.' },
  { id: 'lechero', nombre: 'El lechero', pista: 'Abre una línea con 25 paradas o más.', texto: 'Una línea tuya para en 25 sitios y saluda en todos.', prueba: c => c.propios.some(s => lista(s.paradas).length >= 25),
    dato: 'El ferrocarril de La Robla, de 1894, une León y Bilbao por 335 km de vía estrecha. Nació para bajar carbón y acabó siendo el autobús de la montaña.' },
  { id: 'desayuno', nombre: 'Cena, cama y desayuno', pista: 'Abre una línea de ocho horas o más.', texto: 'En una línea tuya da tiempo a cenar, dormir y arrepentirse del café.', prueba: c => c.propios.some(s => s.producto !== 'Mercancías' && duracion(s) >= 480),
    dato: 'El Lusitania unió Madrid y Lisboa de noche desde 1943. Dejó de circular en marzo de 2020, con el resto de trenes nocturnos.' },
  { id: 'aduana', nombre: 'Nada que declarar', pista: 'Abre una línea que cruce la frontera.', texto: 'Una línea tuya sale de España y vuelve.', cuenta: c => [c.m.internacional, 1],
    dato: 'El Catalán Talgo unió Barcelona y Ginebra en 1969 sin que nadie se bajara en la frontera: el tren cambiaba solo el ancho de sus ruedas.' },
  { id: 'lisboa', nombre: 'Lisboa antes de comer', pista: 'Une Madrid y Lisboa en menos de cinco horas.', texto: 'De Madrid a Lisboa por la mañana, con hambre y sin transbordo.', prueba: c => c.propios.some(s => c.minutosEntre(s, 'madrid', 'lisboa') < 300),
    dato: 'En 1887 el Sud Expreso tardaba unas 45 horas en unir Lisboa, Madrid y París. Con vagón restaurante, eso sí.' },
  { id: 'bala', nombre: 'Cuatrocientos tres coma siete', pista: 'Abre una línea con 230 km/h de media.', texto: 'Una línea tuya hace 230 km/h de media, paradas incluidas.', prueba: c => c.propios.some(s => duracion(s) >= 20 && s.km / duracion(s) * 60 >= 230),
    dato: 'El récord español de velocidad sobre raíles es de 403,7 km/h. Lo hizo un S103 una noche de julio de 2006, entre Guadalajara y Calatayud.' },
  // ── La carga y la caja
  { id: 'peso-pesado', nombre: 'Peso pesado', pista: 'Añade diez trenes diarios de mercancías.', texto: 'Diez mercancías diarios que antes iban por carretera.', cuenta: c => [c.m.mercancias, 10],
    dato: 'En España el tren mueve menos del 5 % de la mercancía que va por tierra. La media europea ronda el 18 %.' },
  { id: 'todo-a-un-tren', secreto: true, nombre: 'Todo a un tren', pista: 'Lejos. Más lejos.', texto: 'Un mercancías tuyo recorre más de mil kilómetros.', prueba: c => c.propios.some(s => /^mercanc/i.test(s.producto ?? '') && s.km >= 1000),
    dato: 'En diciembre de 2014 llegó a Madrid el primer tren de contenedores desde Yiwu, en China: 13.000 km en 21 días.' },
  { id: 'fin-de-mes', nombre: 'A fin de mes se llega', pista: 'Encadena doce meses en verde.', texto: 'Un año entero ingresando más de lo que gastas.', cuenta: c => { const h = c.m.hist.r; let n = 0; for (let i = h.length - 1; i >= 0 && h[i] >= 0; i--) n++; return [n, 12]; },
    dato: 'En 1866 las compañías ferroviarias españolas estaban en quiebra técnica: habían construido la red y se les había olvidado calcular cuánta gente iba a subirse.' },
  { id: 'telaranas', secreto: true, nombre: 'Telarañas en la caja', pista: 'Se oye el eco.', texto: 'La caja ha bajado de cero.', prueba: c => c.foto?.caja < 0,
    dato: 'En 1941 el Estado se quedó con toda la vía ancha del país. Las compañías privadas ya no podían ni con las traviesas.' },
  { id: 'camello', secreto: true, nombre: 'El camello no tiene sed', pista: 'Los hay que no se jubilan.', texto: 'Un tren de más de 50 años sigue de servicio.', prueba: c => lista(c.foto?.material).some(x => x?.edad >= 50 && x.unidades > 0),
    dato: 'A los automotores 592, de 1981, los llaman «camellos» por las jorobas que llevan en el techo.' },
  { id: 'sierra', nombre: 'Aire de la sierra', pista: 'Ahorra un millón de toneladas de CO₂ más que la red heredada.', texto: 'Un millón de toneladas de CO₂ que no han salido de ningún tubo de escape.', cuenta: c => [c.m.co2, 1000],
    dato: 'Según la Agencia Europea de Medio Ambiente, el tren es la forma motorizada de viajar por tierra o aire que menos emite por kilómetro.' },
  // ── El tiempo
  { id: 'traje', nombre: 'Traje nuevo', pista: 'Llega con la compañía al 1 de enero de 2027.', texto: 'Has visto cambiar de color todos los trenes en una noche.', prueba: c => c.mes.clave >= '2027-01' && c.h.desde < '2027-01',
    dato: 'El blanco y el morado llegaron en 2005, el mismo año en que las vías y los trenes pasaron a ser empresas distintas.' },
  { id: 'bodas', nombre: 'Bodas de plata', pista: 'Cumple 25 años al frente.', texto: 'Veinticinco años. Ya hay maquinistas que nacieron contigo aquí.', cuenta: c => [c.h.meses / 12, 25],
    dato: 'La línea de alta velocidad Madrid–Sevilla se estrenó en abril de 1992, a tiempo para la Exposición Universal.' },
  { id: 'bicentenario', secreto: true, nombre: 'Doscientos años y un transbordo', pista: 'Hay que saber esperar un tren.', texto: 'Has llegado al bicentenario del primer tren peninsular: octubre de 2048.', prueba: c => c.mes.clave === '2048-10',
    dato: 'La línea de Barcelona a Mataró sigue abierta, forma parte de Cercanías y mueve unos 40 millones de viajeros al año.' }
];
const LOGRO = new Map(LOGROS.map(l => [l.id, l]));
const conseguido = (l, c) => { try { if (l.cuenta) { const [v, meta] = l.cuenta(c); return v >= meta; } return !!l.prueba(c); } catch { return false; } };

/** Meses que lleva una obra fuera de plazo. */
function atraso(o, mes) {
  const f = mesDe(String(o?.fin ?? '') + '-01') ?? mesDe(o?.fin);
  return o && o.estado === 'obra' && f && mes ? Math.max(0, mes.n - f.n) : 0;
}

/* ═════════ anotar el mes ═════════ */

const COL = ['anio', 'meses', 'viajeros', 'puntualidad', 'resultado', 'inversion', 'gasto', 'conTren', 'tiempoMedio', 'salvados', 'perdidos', 'co2', 'trenes', 'lineas', 'km', 'obras', 'niveles', 'satisfaccion', 'caja', 'nota', 'nivel', 'propios', 'pueblo', 'linea'];
const ficha = fila => Object.fromEntries(COL.map((k, i) => [k, fila[i] ?? undefined]));
const cursoNuevo = anio => ({ a: anio, n: 0, v: 0, vn: 0, p: 0, pn: 0, r: 0, rn: 0, i: 0, g: 0, sube: [], pu: {}, li: {}, nac: [], pat: null, mejor: null, peor: null });

function rama(estado, mes) {
  return estado.legado ??= { v: 1, desde: mes.clave, ult: '', meses: 0, curso: cursoNuevo(mes.anio), anios: [], logros: [], aqui: {}, rec: {}, sinTren: 0, estrenos: 0, antes: '', nServ: null, obraLinea: null, premiados: { p: [], l: [] }, dicho: {}, informe: '' };
}
/** Elige una variante sin repetir las últimas que se usaron para lo mismo: el informe de un año no copia el del anterior. */
function turno(h, textos, r, clave) {
  const usados = (h.dicho ??= {})[clave] ??= [], libres = textos.map((_, i) => i).filter(i => !usados.includes(i));
  const i = elegir(libres.length ? libres : [0], r);
  usados.push(i);
  while (usados.length > Math.min(4, textos.length - 1)) usados.shift();
  return textos[i];
}
const poda = (o, n) => { const k = Object.keys(o); if (k.length <= n) return o; return Object.fromEntries(k.sort((a, b) => o[b][0] - o[a][0] || (a < b ? -1 : 1)).slice(0, n).map(x => [x, o[x]])); };

function anota(estado, c) {
  const { foto, pulso, m, mes } = c, h = rama(estado, mes); c.h = h;
  if (h.ult && mes.clave <= h.ult) return false;
  if (h.curso.a !== mes.anio) h.curso = cursoNuevo(mes.anio);
  const k = h.curso, l = m.ahora, semilla = estado.semilla ?? foto.semilla ?? 0;
  h.meses++; h.ult = mes.clave; k.n++;
  if (l.v !== undefined) {
    k.v += l.v; k.vn++;
    if (!k.mejor || l.v > k.mejor[1]) k.mejor = [mes.mes, l.v];
    if (!h.rec.v || l.v > h.rec.v[0]) h.rec.v = [l.v, mes.clave];
  }
  if (l.p !== undefined) { k.p += l.p; k.pn++; if (!k.peor || l.p < k.peor[1]) k.peor = [mes.mes, l.p]; }
  if (l.r !== undefined) { k.r += l.r; k.rn++; k.g += l.g; }
  k.i += foto.inversionMes || 0;
  const nivel = estado.carrera?.nivel ?? 0, ult = estado.carrera?.logrado?.at(-1);
  if (ult && ult[1] === mes.clave) k.sube.push([nivel, mes.mes]);
  // Líneas que se estrenan este mes.
  const vivas = new Set(m.nuevas.map(x => relacion(x.servicio))), previas = new Set(h.antes ? h.antes.split(' ') : []);
  const recien = h.meses > 1 ? [...vivas].filter(x => !previas.has(x)) : [];
  h.estrenos = recien.length; k.nac.push(...recien.filter(x => !k.nac.includes(x)));
  h.antes = [...vivas].join(' ');

  // Candidatos a pueblo del año: los que dan una alegría.
  let perdidos = 0, mayorPerdido = null;
  for (const codigo of lista(pulso?.hitos)) {
    const p = pulso.pueblos?.get(codigo);
    if (!p) continue;
    if (p.hito === 'sin-tren') { perdidos++; if (!mayorPerdido || p.base > mayorPerdido.base) mayorPerdido = p; continue; }
    if (p.hito !== 'primer-tren' && p.hito !== 'crece' || p.base > 20000 || h.meses < 2) continue;
    const pt = (p.hito === 'primer-tren' ? 3 : 2) + (p.base < 400 ? .4 : p.base <= 5000 ? 1.4 : -Math.min(3, p.base / 5000)) - (p.acceso ?? 0) / 90 + azar(semilla, 'pueblo', codigo);
    const ya = k.pu[codigo];
    k.pu[codigo] = [redondea((ya?.[0] ?? 0) + pt, 2), ya?.[1] === 'primer-tren' ? ya[1] : p.hito, mes.mes];
  }
  k.pu = poda(k.pu, 24);
  if (h.meses > 1) h.sinTren += perdidos;

  // Candidatas a línea del año.
  const nuevas = new Set(m.nuevas.map(x => x.servicio)), frescas = new Set(m.nuevas.filter(x => k.nac.includes(relacion(x.servicio))).map(x => x.servicio)), notas = [];
  for (const s of c.servicios) {
    if (s.nombre == null && s.id == null) continue;
    const oc = esNum(s.ocupacion) ? s.ocupacion : .5, llena = oc > 1 ? 1.6 - oc * .6 : oc;
    const x = llena * 40 + (esNum(s.puntualidad) ? s.puntualidad : 85) * .35 + (frescas.has(s) ? 22 : nuevas.has(s) ? 8 : 0) + (s.resultadoMes > 0 ? 7 : 0) + Math.min(10, Math.log10(1 + (s.viajerosMes || 0)) * 1.6) + azar(semilla, 'linea', mes.anio, s.id) * 9;
    notas.push([x, s]);
  }
  notas.sort((a, b) => b[0] - a[0]);
  for (const [x, s] of notas.slice(0, 6)) { const id = String(s.id ?? s.nombre); k.li[id] = [redondea((k.li[id]?.[0] ?? 0) + x, 1), String(s.nombre ?? s.id).slice(0, 60), frescas.has(s) ? 1 : 0, redondea(s.ocupacion ?? 0, 2), Math.round(s.puntualidad ?? 0), redondea(s.resultadoMes ?? 0, 1), Math.round(s.viajerosMes ?? 0), s.producto ?? '']; }
  k.li = poda(k.li, 8);

  // El patinazo: el peor momento de cada mes; al final del año queda el peor de todos.
  const previo = h.ultPat;
  for (const [grav, tipo, datos] of tropiezos(c, h, perdidos, mayorPerdido)) {
    const g = grav - (tipo === previo ? .8 : 0) + azar(semilla, 'patinazo', mes.clave, tipo) * .15;
    if (g > 0 && (!k.pat || g > k.pat[0])) k.pat = [redondea(g, 2), tipo, mes.mes, datos];
  }
  h.nServ = c.servicios.length || h.nServ;
  if (l.r !== undefined) { h.nr = (h.nr ?? 0) + 1; if (l.r >= 0) h.verdes = (h.verdes ?? 0) + 1; }
  h.fin = instantanea(c);
  return true;
}

function tropiezos(c, h, perdidos, mayor) {
  const { foto, m, mes } = c, l = m.ahora, t = [];
  if (h.meses < 2) return t;
  const ref = h.anios.length ? h.anios.at(-1)[3] : m.base.p;
  if (l.p !== undefined && esNum(ref) && ref - l.p >= 5) t.push([1 + (ref - l.p - 5) / 8, 'retrasos', { p: Math.round(l.p), ref: Math.round(ref) }]);
  if (perdidos > 0 && mayor) t.push([1.8 + Math.min(1, perdidos / 40), 'sin-tren', { n: perdidos, pueblo: mayor.nombre, lugar: [redondea(mayor.lon, 3), redondea(mayor.lat, 3)] }]);
  if (foto.caja < 0) t.push([2.9, 'sin-caja', { caja: Math.round(foto.caja) }]);
  else if (l.r !== undefined && l.g > 0 && -l.r > l.g * .1) t.push([1.2 + Math.min(1.2, -l.r / l.g * 2), 'numeros', { r: redondea(-l.r, 1) }]);
  let vacio = null, lleno = null;
  for (const s of c.servicios) {
    if (/^mercanc/i.test(s.producto ?? '') || !esNum(s.ocupacion) || !(s.trenesDia >= 2)) continue;
    if (s.ocupacion < .12 && (!vacio || s.ocupacion < vacio.ocupacion)) vacio = s;
    if (s.ocupacion >= 1.05 && (!lleno || s.ocupacion > lleno.ocupacion)) lleno = s;
  }
  if (vacio) t.push([.9 + (.12 - vacio.ocupacion) * 3, 'vacio', { s: vacio.nombre ?? vacio.id, o: Math.round(vacio.ocupacion * 100), t: Math.round(vacio.trenesDia) }]);
  if (lleno) t.push([1 + Math.min(1, (lleno.ocupacion - 1) * 2), 'lleno', { s: lleno.nombre ?? lleno.id, o: Math.round(lleno.ocupacion * 100) }]);
  let obra = null, peor = 0;
  for (const o of lista(foto.obras)) { const a = atraso(o, mes); if (a > peor) { peor = a; obra = o; } }
  if (obra && peor >= 2) t.push([1.1 + Math.min(1.4, peor / 14), 'obra', { o: obra.nombre ?? 'una obra', n: peor }]);
  let est = null;
  for (const e of lista(foto.estaciones)) if (esNum(e?.satisfaccion) && e.satisfaccion < 38 && (e.viajerosDia ?? 0) > 200 && (!est || e.satisfaccion < est.satisfaccion)) est = e;
  if (est) t.push([1 + (38 - est.satisfaccion) / 30, 'estacion', { e: est.nombre, s: Math.round(est.satisfaccion), ...(esNum(est.lon) ? { lugar: [redondea(est.lon, 3), redondea(est.lat, 3)] } : {}) }]);
  const quita = (h.nServ ?? 0) - c.servicios.length;
  if (h.nServ > 9 && quita >= Math.max(3, h.nServ * .06)) t.push([1.6 + Math.min(1.2, quita / h.nServ * 3), 'recorte', { n: quita }]);
  return t;
}

/* ═════════ informe anual ═════════ */

const NOMBRE = { viajeros: 'Viajeros', puntualidad: 'Puntualidad', cuentas: 'Cuentas', territorio: 'Territorio', obra: 'Obra' };
const PESO = { viajeros: .25, puntualidad: .2, cuentas: .2, territorio: .25, obra: .1 };
const CALIFICACION = [[3, 'Para olvidar'], [4.5, 'Suspenso con recuperación'], [5.5, 'Aprobado raspado'], [6.6, 'Bien'], [7.8, 'Notable'], [9, 'Sobresaliente'], [99, 'Matrícula de honor']];
export const calificacion = n => CALIFICACION.find(([t]) => n < t)[1];
const tramo = (x, puntos) => {                         // interpolación lineal entre pares [x, y]
  if (x <= puntos[0][0]) return puntos[0][1];
  for (let i = 1; i < puntos.length; i++) if (x <= puntos[i][0]) { const [a, p] = puntos[i - 1], [b, q] = puntos[i]; return p + (q - p) * (x - a) / (b - a); }
  return puntos[puntos.length - 1][1];
};

function cierreDeAnio(estado, c) {
  const { m, h } = c, k = h.curso, l = m.ahora, b = m.base, ant = h.anios.length ? ficha(h.anios.at(-1)) : null;
  const a = { anio: k.a, meses: k.n, viajeros: k.vn ? k.v : undefined, puntualidad: k.pn ? k.p / k.pn : undefined, resultado: k.rn ? k.r : undefined, inversion: k.i, gasto: k.rn ? k.g : undefined,
    conTren: l.con, tiempoMedio: l.tie, salvados: m.salvados, perdidos: c.pulso?.pueblos?.size ? c.pulso.pais?.vaciada?.perdidos ?? 0 : undefined, co2: l.co2, trenes: m.trenes, lineas: m.lineas, km: m.km, obras: m.obras, niveles: m.estaciones,
    satisfaccion: l.sat, caja: l.caja, nivel: estado.carrera?.nivel ?? 0, propios: m.propiosMes };
  // Contra qué se compara: el año anterior o, en el primero, lo heredado.
  const ref = ant ?? { meses: 1, viajeros: b.v, puntualidad: b.p, conTren: b.con, tiempoMedio: b.tie, salvados: 0, perdidos: 0, trenes: 0, lineas: 0, km: 0, obras: 0, niveles: 0, satisfaccion: b.sat, caja: b.caja, co2: b.co2 };
  const d = {
    viajeros: a.viajeros !== undefined && ref.viajeros > 0 ? (a.viajeros / Math.max(1, k.vn)) / (ref.viajeros / Math.max(1, ref.meses)) * 100 - 100 : undefined,
    puntualidad: a.puntualidad !== undefined && ref.puntualidad !== undefined ? a.puntualidad - ref.puntualidad : undefined,
    margen: a.resultado !== undefined && a.gasto > 0 ? a.resultado / a.gasto * 100 : undefined,
    pueblos: a.salvados !== undefined ? a.salvados - (ref.salvados ?? 0) - ((a.perdidos ?? 0) - (ref.perdidos ?? 0)) : undefined,
    conTren: a.conTren !== undefined && ref.conTren !== undefined ? a.conTren - ref.conTren : undefined,
    tiempo: a.tiempoMedio !== undefined && ref.tiempoMedio !== undefined ? ref.tiempoMedio - a.tiempoMedio : undefined,
    km: a.km !== undefined ? a.km - (ref.km ?? 0) : undefined, obras: a.obras !== undefined ? a.obras - (ref.obras ?? 0) : undefined,
    niveles: a.niveles !== undefined ? a.niveles - (ref.niveles ?? 0) : undefined, lineas: a.lineas !== undefined ? a.lineas - (ref.lineas ?? 0) : undefined,
    trenes: a.trenes !== undefined ? a.trenes - (ref.trenes ?? 0) : undefined, satisfaccion: a.satisfaccion !== undefined && ref.satisfaccion !== undefined ? a.satisfaccion - ref.satisfaccion : undefined
  };
  const n = {};
  if (d.viajeros !== undefined) n.viajeros = tramo(d.viajeros, [[-15, 0], [-5, 3], [0, 5.5], [3, 7.5], [8, 9.3], [15, 10]]);
  if (a.puntualidad !== undefined) n.puntualidad = entre(tramo(a.puntualidad, [[60, 0], [75, 3.5], [85, 6], [90, 7.5], [95, 9.4], [98, 10]]) + entre((d.puntualidad ?? 0) * .3, -1.5, 1.5), 0, 10);
  if (d.margen !== undefined) n.cuentas = entre(tramo(d.margen, [[-30, 0], [-10, 3], [0, 6], [6, 8], [15, 10]]) - (a.caja < 0 ? 3 : 0), 0, 10);
  if (d.pueblos !== undefined) n.territorio = entre(5.2 + Math.sign(d.pueblos) * Math.min(3.6, Math.sqrt(Math.abs(d.pueblos)) * .55) + entre((d.conTren ?? 0) * 1.6, -2, 2), 0, 10);
  if (d.obras !== undefined) {
    const enMarcha = lista(c.foto.obras).filter(o => o?.estado === 'obra').length;
    n.obra = entre(3.6 + Math.min(1.6, enMarcha * .5) + Math.min(2.4, d.obras * .8) + Math.min(2.4, d.km / 30) + Math.min(1, Math.max(0, d.niveles ?? 0) * .2), 0, 10);
  }
  const ids = Object.keys(n), pesos = suma(ids, i => PESO[i]);
  a.nota = pesos > 0 ? redondea(suma(ids, i => n[i] * PESO[i]) / pesos, 1) : undefined;
  return { a, d, n, ant, ref };
}

// Frases del balance. Cada una se elige por lo que ha pasado y lleva dentro la cifra que la justifica.
const FRASES = {
  viajeros: {
    alto: ['Ha subido al tren más gente que nunca se había molestado en mirar el horario: {viajeros}, un {dv} % más.', 'Los viajeros crecen un {dv} %. Eso no lo hace la publicidad; lo hace que el tren esté cuando se le necesita.', '{Viajeros} en doce meses, un {dv} % más. En algunas estaciones ya no se saluda por el nombre: no da tiempo.'],
    medio: ['Los viajeros se mueven poco: un {dv} % respecto {aRef}. Nadie se ha ido dando un portazo y nadie ha llegado corriendo.', '{Viajeros}, un {dv} % respecto {aRef}. Es la clase de cifra que se lee, se asiente y se guarda.', 'Con {viajeros}, la demanda aguanta: un {dv} % de diferencia. Aguantar está bien si se está cogiendo impulso.'],
    bajo: ['Se han bajado viajeros: un {dva} % menos. Cada uno tenía un motivo y casi ninguno lo ha puesto en el libro de reclamaciones; simplemente han vuelto al coche.', 'La cifra que duele es la de viajeros: un {dva} % menos. Los andenes no se vacían de golpe, se vacían de martes en martes.', 'Quedan {viajeros}, un {dva} % menos. Los que se han ido no están enfadados. Eso es lo preocupante: los enfadados vuelven.'] },
  puntualidad: {
    alto: ['La puntualidad cierra en el {p} %. Hay gente que ha dejado de salir de casa con media hora de margen, y esa media hora se la has regalado tú.', 'Un {p} % de trenes en hora. Los relojes de los andenes han pasado de adorno a herramienta.', 'Con un {p} % de puntualidad, el chiste de siempre ya no hace gracia en las bodas. Se echa de menos un poco.'],
    medio: ['La puntualidad se queda en el {p} %: suficiente para no salir en las noticias, corta para que presuma nadie.', 'Un {p} % de trenes puntuales. El viajero habitual ha aprendido a restar; preferiría no saber.', 'Un {p} % en hora: para casi todo el mundo es un número; para quien tenía un enlace, es una noche en Medina del Campo.'],
    bajo: ['La puntualidad, en el {p} %, es el agujero por el que se escapa todo lo demás. De nada sirve abrir líneas si no se sabe a qué hora llegan.', 'Solo el {p} % de los trenes ha llegado en hora. La megafonía ha pedido perdón tantas veces que ya lo hace con tono de despedida.', 'Un {p} % de puntualidad. En los andenes se han formado amistades, tertulias y al menos un equipo de mus.'] },
  cuentas: {
    alto: ['Las cuentas cierran con {r} a favor. El dinero no es el fin, pero hay que ver lo que ayuda a llegar a él.', 'Sobran {r}. En la planta de Finanzas han comprado una planta. De las de verdad, con maceta.', 'Quedan {r} de beneficio. Conviene gastarlos en vías antes de que alguien proponga un logotipo.'],
    medio: ['Las cuentas quedan en {r}, que es la manera contable de encogerse de hombros.', 'El año cierra casi en tablas: {r}. Ni para tirar cohetes ni para apagar la luz del pasillo.', 'Resultado: {r}. El departamento de cuentas lo llama equilibrio; el de obras, falta de ambición.'],
    bajo: ['Faltan {rAbs}. Perder dinero por un pueblo es una política; perderlo sin saber dónde es un descuido, y conviene averiguar cuál de los dos ha sido.', 'El agujero es de {rAbs}. Puede tener sentido, porque un servicio público no es un quiosco, pero en algún cajón debería estar escrito por qué.', 'El año deja {rAbs} de menos. Las líneas que de verdad hacen falta no se discuten. Las otras habría que ir mirándolas.'] },
  territorio: {
    alto: ['{dp} pueblos más han cambiado de rumbo. No es una estadística: son persianas subidas, y suenan.', 'El mapa tiene {dp} puntos menos apagándose que hace un año. Es lo único de este informe que se ve desde un avión de noche.', 'Lo mejor del año no está en Madrid: {dp} pueblos que menguaban han empezado a crecer.'],
    medio: ['En los pueblos, el año ha sido de aguantar: el balance entre los que despiertan y los que se apagan es de {dpS}.', 'El territorio, en tablas ({dpS}). Los pueblos no piden milagros. Piden un tren a las siete y otro para volver.', 'Saldo de pueblos: {dpS}. En los mapas del despacho no se nota. En la plaza, sí: se cuentan los coches aparcados.'],
    bajo: ['{dpN} pueblos han empezado a apagarse este año. No protestan mucho; ese es precisamente el problema.', 'El saldo de pueblos es negativo: {dpS}. Un pueblo sin tren no desaparece del mapa. Desaparece de los planes de la gente.', '{dpN} pueblos más en cuesta abajo. Lo primero que cierra es la ferretería. Lo último, el bar, y para entonces ya da igual.'] },
  obra: {
    alto: ['En obra ha sido un año de cortar cintas: {obras}, y {km} km abiertos. Se ha agotado el raso.', 'Se han abierto {km} km y terminado {nObras}. En un país que inaugura maquetas, no es poca cosa.', '{km} km más de vía en servicio. Los de topografía han vuelto a sonreír, que era una cosa que no se les conocía.'],
    medio: ['La obra avanza: {obras}. Las vallas tienen fecha de retirada y hay quien se la cree.', 'Año de zanja y paciencia: {obras}. Lo que se empieza ahora lo inaugurará alguien; con suerte, tú.', 'En obra, {obras}. El jubilado que supervisa desde la valla lo ve lento, pero reconoce que mejor que en su época.', 'Balance de obra: {obras}. Hay más planos que hormigón. Los planos, eso sí, están muy bien doblados.'],
    bajo: ['No se ha terminado ni una obra. El cemento ha descansado muchísimo.', 'Ni una cinta cortada en doce meses. Las tijeras de protocolo se están usando para abrir sobres.', 'Este año no se ha abierto nada que no fuera una ventana.'] }
};
const CONSEJO = {
  viajeros: ['Para el año que viene: menos mapas y más frecuencias. La gente no elige el tren más rápido, elige el que sale ahora.', 'Para el año que viene: mira las tres líneas más llenas y las tres más vacías. La respuesta suele estar en pasar trenes de unas a otras.', 'Para el año que viene: una línea cada dos horas la usa quien no tiene coche; cada hora, la usa todo el mundo.'],
  puntualidad: ['Para el año que viene: dos minutos de margen en el horario valen más que diez disculpas.', 'Para el año que viene: antes de añadir un tren, asegúrate de que caben los que ya hay.', 'Para el año que viene: menos vía única o menos trenes en ella. Las dos cosas a la vez es pedirle mucho a un cruce.'],
  cuentas: ['Para el año que viene: decide qué líneas pierden dinero a propósito y arregla las demás.', 'Para el año que viene: gasta como si la caja fuera tuya. Ingresa como si fuera de todos.', 'Para el año que viene: un tren que va lleno y pierde dinero tiene el precio mal puesto. Uno que va vacío, el horario.'],
  territorio: ['Para el año que viene: busca en el mapa un pueblo a media hora de una vía y ponle un tren para ir y otro para volver. Con eso empieza todo.', 'Para el año que viene: menos kilómetros nuevos y más paradas en los que ya existen.', 'Para el año que viene: en un pueblo pequeño, el tercer tren del día vale más que el primero. Con el tercero ya se puede volver.'],
  obra: ['Para el año que viene: empieza algo que tarde en verse. Las redes buenas las paga una generación y las disfruta la siguiente.', 'Para el año que viene: una obra pequeña terminada vence a una grande anunciada.', 'Para el año que viene: abre una obra que se pueda ver desde la ventanilla. A la gente le gusta saber en qué se le va el dinero.', 'Para el año que viene: electrifica algo. Es la única obra que mejora la vía, el aire y la conversación de los maquinistas.']
};
const APERTURAS = {
  primero: ['Primer año al frente, y ya hay de qué hablar.', 'Un año es poco para una red que se hizo en siglo y medio, pero da para dejar huella.'],
  mejor: ['Es el mejor año desde que llegaste, y no por poco.', 'De todos tus informes, este es el que se enmarcaría.', 'Nunca habías cerrado un año así: un {n}.'],
  peor: ['Es el peor año desde que llegaste. Mejor decirlo en la primera línea que en la última.', 'Este informe no lo vas a colgar en el despacho.'],
  sube: ['La compañía va a más: de un {na} a un {n}.', 'Mejor que el año pasado, que era de lo que se trataba.', 'Sube la nota: {n}, cuando venía de un {na}. No hace falta decirlo en voz alta; basta con dejar el informe abierto en la mesa.'],
  baja: ['La compañía pierde fuelle: de un {na} a un {n}.', 'El año pasado fue mejor. Se nota en los números y en las caras.', 'Un {n}, cuando el año pasado fue un {na}. No es una caída; es un escalón, pero conviene mirar dónde se pisa.'],
  igual: ['Un año muy parecido al anterior. En ferrocarril la rutina es un mérito, siempre que sea buena.', 'Pocas sorpresas: la compañía repite nota casi al decimal.', 'Un {n}, como quien dice lo de siempre. La estabilidad no sale en las portadas, pero deja dormir.', 'El año se parece tanto al anterior que alguien ha pedido comprobar la fecha.'],
  remonta: ['Después de un año malo, la compañía se ha levantado, se ha sacudido el balasto y ha seguido.', 'Se tocó fondo el año pasado. Este ya se ve la salida del túnel, y esta vez no es otro tren.']
};

function valora(estado, c, x) {
  const { a, d, n, ant } = x, h = c.h, sem = estado.semilla ?? c.foto.semilla ?? 0, tira = (l, clave) => turno(h, l, azar(sem, 'informe', a.anio, clave), clave);
  const notas = Object.keys(n).map(id => ({ id, nombre: NOMBRE[id], nota: redondea(n[id], 1) })).sort((p, q) => q.nota - p.nota);
  if (!notas.length) return { nota: null, calificacion: 'Sin datos', notas: [], texto: ['Este año no hay cifras con las que hacer un informe. Que tampoco haya quejas es sospechoso.'] };
  const datos = { viajeros: a.viajeros ? personas(a.viajeros) : '', Viajeros: a.viajeros ? mayus(personas(a.viajeros)) : '', dv: firma(d.viajeros ?? 0, 1).replace('+', ''), dva: cifra(Math.abs(d.viajeros ?? 0), 1), aRef: ant ? 'al año anterior' : 'a lo que había', p: cifra(a.puntualidad ?? 0), r: dinero(a.resultado ?? 0), rAbs: dinero(Math.abs(a.resultado ?? 0)),
    dp: cifra(Math.max(0, d.pueblos ?? 0)), dpS: firma(d.pueblos ?? 0), dpN: cifra(Math.abs(Math.min(0, d.pueblos ?? 0))), obras: d.obras > 0 ? plural(d.obras, 'obra terminada', 'obras terminadas') : 'ninguna obra terminada, pero hay tajo', nObras: plural(d.obras ?? 0, 'obra', 'obras'), km: cifra(d.km ?? 0), n: cifra(a.nota, 1), na: cifra(ant?.nota ?? 0, 1) };
  const nivelTexto = ({ id, nota }) => {
    if (id === 'territorio') return d.pueblos >= 4 ? 'alto' : d.pueblos <= -4 ? 'bajo' : 'medio';
    if (id === 'viajeros') return d.viajeros >= 2.5 ? 'alto' : d.viajeros <= -2 ? 'bajo' : 'medio';
    if (id === 'obra') return d.obras > 0 && d.km >= 1 && nota >= 7 ? 'alto' : d.obras > 0 || lista(c.foto.obras).some(o => o?.estado === 'obra') ? 'medio' : 'bajo';
    if (id === 'cuentas') return d.margen >= 3 ? 'alto' : d.margen <= -3 ? 'bajo' : 'medio';
    return nota >= 7.4 ? 'alto' : nota < 5 ? 'bajo' : 'medio';
  };
  const frase = q => rellena(tira(FRASES[q.id][nivelTexto(q)], q.id + '-' + nivelTexto(q)), datos);
  const previas = h.anios.map(f => ficha(f).nota).filter(esNum);
  const tono = !ant || !esNum(ant.nota) ? 'primero' : previas.length > 1 && a.nota > Math.max(...previas) + .3 ? 'mejor' : previas.length > 1 && a.nota < Math.min(...previas) - .3 ? 'peor'
    : ant.nota < 5 && a.nota - ant.nota > .8 ? 'remonta' : a.nota - ant.nota > .3 ? 'sube' : a.nota - ant.nota < -.3 ? 'baja' : 'igual';
  const mejor = notas[0], peor = notas.at(-1), medios = notas.slice(1, -1), parrafos = [];
  parrafos.push(rellena(tira(APERTURAS[tono], tono), datos) + ' ' + frase(mejor));
  if (peor !== mejor) {
    const nexo = peor.nota < 5 ? tira(mejor.nota >= 6.5 ? ['Ahora, la otra cara. ', 'El reverso de la moneda. '] : ['Y no es lo único. ', 'Hay más, y no mejora. '], 'nexo') : peor.nota < 6.6 ? tira(['Donde queda margen es aquí. ', 'Toca hablar de lo mejorable. ', 'Queda una asignatura pendiente. '], 'nexo') : tira(['Hasta lo más flojo se sostiene. ', 'Lo menos brillante tampoco está mal. '], 'nexo-b');
    parrafos.push(nexo + frase(peor));
  }
  // Tercer párrafo: lo que ha pasado este año y no otro.
  const hechos = [], k = h.curso;
  if (k.sube.length) hechos.push(k.sube.length === 1 ? `En ${nombreMes(k.sube[0][1])} la compañía pasó a ser «${nivelDe(k.sube[0][0]).nombre}».` : `La compañía ha subido ${k.sube.length} niveles, hasta «${nivelDe(k.sube.at(-1)[0]).nombre}».`);
  if (d.lineas >= 1) hechos.push(`Hay ${plural(d.lineas, 'línea nueva', 'líneas nuevas')} en los paneles.`); else if (d.lineas <= -1) hechos.push(`Han desaparecido ${plural(-d.lineas, 'línea que habías abierto', 'líneas que habías abierto')}.`);
  if (d.tiempo >= .5) hechos.push(`El viaje medio a la capital se ha acortado ${plural(Math.max(1, Math.round(d.tiempo)), 'minuto', 'minutos')}.`);
  if (k.mejor && k.vn >= 10 && h.rec.v?.[1] === `${a.anio}-${String(k.mejor[0]).padStart(2, '0')}` && ant && a.anio - (h.dijoRecord ?? 0) > 2) { hechos.push(`${mayus(nombreMes(k.mejor[0]))} fue el mes con más viajeros de tu historia: ${personas(k.mejor[1]).replace(/ (de )?viajeros?$/, '')}.`); h.dijoRecord = a.anio; }
  if (k.peor && a.puntualidad - k.peor[1] >= 4) hechos.push(`El peor mes para mirar el reloj fue ${nombreMes(k.peor[0])}, con un ${cifra(k.peor[1])} %.`);
  if (d.satisfaccion >= 2) hechos.push('Los viajeros están más contentos y no saben muy bien a quién decírselo.'); else if (d.satisfaccion <= -2) hechos.push('Los viajeros están más hartos y saben perfectamente a quién decírselo.');
  if (a.caja < 0) hechos.push(`La caja termina en ${dinero(a.caja)}: así no se llega a la próxima estación.`);
  if (medios.length && hechos.length < 2) hechos.push(frase(medios[0]));
  if (hechos.length) parrafos.push(hechos.slice(0, 4).join(' '));
  parrafos.push(peor.nota >= 8 ? tira(['Para el año que viene: no lo toques demasiado.', 'Para el año que viene: vacaciones. Cortas.'], 'consejo') : tira(CONSEJO[peor.id], 'c-' + peor.id));
  return { nota: a.nota, calificacion: calificacion(a.nota), notas, texto: parrafos };
}

const PUEBLO = {
  'primer-tren': ['{p} ha estrenado tren en {mes}. {hab} y, desde entonces, un horario pegado en la puerta del bar. Hay quien lo lee en voz alta.', 'En {mes} paró el primer tren útil para {p}. Bajaron pocos viajeros, pero subió la autoestima. {Hab} ya saben a qué hora se llega a la ciudad.', 'Hasta {mes}, en {p} «voy a coger el tren» era el principio de un chiste. Ahora {hab} lo dicen sin reírse.'],
  crece: ['{p} llevaba años restando y en {mes} empezó a sumar. {Hab}. La cifra la ha comprobado el Ayuntamiento dos veces, por si acaso.', 'En {p} se ha vuelto a dar de alta más gente de la que se da de baja. Fue en {mes}; {hab} y una discusión nueva: dónde aparcar.', 'La curva de {p} se ha dado la vuelta en {mes}. {Hab}, la panadería abre también los lunes y nadie se atreve a decirlo muy alto.', '{Hab} en {p}, y por primera vez en mucho tiempo hay más cunas que mudanzas. El cambio de signo llegó en {mes}. El cartel de «Se vende» de la plaza ha durado una semana.', 'En {mes}, {p} dejó de perder gente. {Hab}. En la peluquería ya se pide hora, que es como se mide aquí el progreso.'],
  aguanta: ['Ningún pueblo ha dado la campanada, así que el premio es para uno que aguanta: {p}, {hab}, el tren cerca y las persianas arriba.', '{p} no ha crecido, pero tampoco se ha rendido. {Hab} y un banco en el andén que siempre está ocupado.']
};
function puebloDelAnio(estado, c) {
  const h = c.h, k = h.curso, ya = new Set(h.premiados.p), sem = estado.semilla ?? c.foto.semilla ?? 0;
  let mejor = null;
  const son = cabezas(c.pulso, Object.keys(k.pu));
  for (const [codigo, [pt, motivo, mes]] of Object.entries(k.pu)) {
    const p = c.pulso?.pueblos?.get(codigo);
    if (!p || ya.has(codigo) || !(p.tendencia > -.2)) continue;
    const x = pt + p.tendencia + (son.has(codigo) ? 3 : 0);
    if (!mejor || x > mejor.x) mejor = { x, codigo, p, motivo, mes };
  }
  if (!mejor) { const p = puebloVivo(c.pulso, ya); if (p) mejor = { codigo: p.codigo, p, motivo: 'crece', mes: 12, sinFecha: true }; }
  if (!mejor) {
    let x = -Infinity;
    for (const [codigo, p] of c.pulso?.pueblos ?? []) { if (!(p.base > 300 && p.base < 5000) || ya.has(codigo)) continue; const y = (p.tendencia ?? 0) * 2 + (p.acceso ?? 0) / 100; if (y > x) { x = y; mejor = { codigo, p, motivo: 'aguanta', mes: 12 }; } }
  }
  if (!mejor) return null;
  const { codigo, p, motivo } = mejor, hab = plural(Math.round(p.poblacion ?? p.base), 'vecino', 'vecinos');
  const textos = PUEBLO[motivo];
  const texto = mejor.sinFecha ? `${p.nombre} es, hoy por hoy, el pueblo pequeño que más tira: ${hab} y la cuesta, por fin, hacia arriba.` : rellena(turno(h, textos, azar(sem, 'pueblo-anio', c.mes.anio), 'pu-' + motivo), { p: p.nombre, mes: nombreMes(mejor.mes), hab, Hab: mayus(hab) });
  h.premiados.p.push(codigo); if (h.premiados.p.length > 40) h.premiados.p.shift();
  return { codigo, nombre: p.nombre, motivo, texto, lugar: [p.lon, p.lat], habitantes: Math.round(p.poblacion ?? p.base), acceso: Math.round(p.acceso ?? 0) };
}

function lineaDelAnio(estado, c) {
  const h = c.h, k = h.curso, ya = new Set(h.premiados.l), orden = Object.entries(k.li).sort((a, b) => b[1][0] - a[1][0] || (a[0] < b[0] ? -1 : 1));
  const [id, x] = orden.find(([i]) => !ya.has(marca(i))) ?? orden[0] ?? [];
  if (!x) return null;
  const [, nombre, nueva, oc, punt, res, viaj, prod] = x, n = `«${nombre}»`;
  const verdad = [nueva && 'nueva', /^mercanc/i.test(prod) && 'carga', oc >= .8 && 'llena', punt >= 94 && 'puntual', res > 0 && 'rentable'].filter(Boolean);
  if (res <= 0 || !verdad.length) verdad.push('necesaria');
  // El primero que sea verdad y no se haya dicho en los dos últimos años.
  const dichos = h.dicho['li'] ??= [], motivo = verdad.find(q => !dichos.includes(q)) ?? verdad[0];
  dichos.push(motivo); if (dichos.length > 2) dichos.shift();
  const van = viaj > 0 ? personas(viaj) + ' al mes' : 'viajeros que repiten';
  const texto = turno(h, {
    nueva: [`${n} no existía el año pasado y ya tiene ${van}. Las líneas nuevas suelen necesitar tres años para que la gente se las crea. A esta le han bastado unos meses.`,
      `${n} se estrenó este año y lleva ${van}. Hay quien se ha cambiado de piso. Hay quien, sencillamente, se ha comprado un libro.`,
      `Nació este año: ${n}, con ${van}. El primer día subieron los curiosos; el segundo, los que tenían que ir a trabajar. Ahí se supo que iba en serio.`],
    carga: [`La línea del año no lleva viajeros: ${n}. Nadie le hace fotos, nadie la aplaude y cada noche quita de la carretera una fila de camiones.`,
      `${n} no tiene ventanillas ni falta que le hacen. Es la línea del año porque lo que carga llega, y nadie ha tenido que madrugar detrás de un tráiler.`],
    llena: [`${n} va al ${cifra(oc * 100)} % de ocupación. Quien consigue ventanilla lo cuenta. Va siendo hora de ponerle más trenes antes de que empiece a caer mal.`,
      `Un ${cifra(oc * 100)} % de asientos ocupados en ${n}. La maleta en el regazo es incómoda, pero es la mejor encuesta que existe.`,
      `En ${n} ya no se pregunta «¿está libre?», se pregunta «¿se baja en la próxima?». Va al ${cifra(oc * 100)} % y pide refuerzos.`],
    puntual: [`${n} ha llegado en hora el ${cifra(punt)} % de las veces, con ${van}. Es la línea que ponen de ejemplo en las reuniones, y las demás ya no la soportan.`,
      `${n}: un ${cifra(punt)} % de puntualidad. En un pueblo del recorrido han dejado de dar cuerda al reloj de la torre y miran al tren.`,
      `Un ${cifra(punt)} % de trenes en hora y ${van}. ${n} no hace nada especial: sale cuando dice y llega cuando promete.`],
    rentable: [`${n} suma ${van} y deja ${dinero(res)} de beneficio. Paga su vía, su tren y, sin decirlo, algún que otro regional.`,
      `Con ${van}, ${n} gana ${dinero(res)}. Es la hermana mayor que invita siempre y luego dice que no ha sido nada.`],
    necesaria: [`${n} no gana titulares. Lleva ${van} que sin ella tendrían que explicarle a alguien por qué no van. La línea del año es esa.`,
      `${n}: ${van}. No sale en los folletos. Sale en las conversaciones: «Cojo ese y llego».`,
      `Si se midiera el tren por lo que se le echaría de menos, ganaría siempre ${n}. Este año, con ${van}, ha ganado.`]
  }[motivo], azar(estado.semilla ?? c.foto.semilla ?? 0, 'linea-anio', c.mes.anio), 'li-' + motivo);
  h.premiados.l.push(marca(id)); if (h.premiados.l.length > 8) h.premiados.l.shift();
  return { id, nombre, motivo, texto };
}

const PATINAZO = {
  retrasos: x => [[`${mayus(x.mes)}, el mes en que nadie llegó`, `La puntualidad se hundió hasta el ${x.p} %, cuando lo normal era un ${x.ref} %. En algunos andenes se empezó a preguntar la fecha en lugar de la hora.`],
    [`Un ${x.mes} con el reloj parado`, `Solo llegó en hora el ${x.p} % de los trenes; lo habitual era un ${x.ref} %. La disculpa grabada tuvo que regrabarse: se había gastado la cinta.`]],
  'sin-tren': x => [[x.n === 1 ? `${x.pueblo} se queda sin tren` : `${x.pueblo} y otros ${cifra(x.n - 1)} se quedan sin tren`.replace('otros 1 se', 'otro pueblo se'), `En ${x.mes} dejó de haber servicio útil para ${x.n === 1 ? 'el pueblo' : plural(x.n, 'pueblo', 'pueblos')}. El cartel de la estación sigue ahí; los niños creen que es el nombre de la casa.`],
    [`Último tren en ${x.pueblo}`, `Fue en ${x.mes}${x.n > 1 ? `, y no fue el único: ${cifra(x.n)} pueblos perdieron el tren ese mes` : ''}. Hubo quien fue a despedirlo con un bocadillo, por si el maquinista tenía hambre.`]],
  'sin-caja': x => [['La caja bajó de cero', `En ${x.mes} había ${dinero(x.caja)}. La máquina de café del consejo se devolvió esa misma tarde.`],
    ['La caja, bajo mínimos y con eco', `El saldo de ${x.mes} fue de ${dinero(x.caja)}. Se ha pedido a los empleados que devuelvan los bolígrafos. Han aparecido cuatrocientos.`],
    ['El banco ya llama por el nombre de pila', `Fueron ${dinero(x.caja)} en ${x.mes}. La relación con el banco es ahora tan estrecha que preguntan por la familia antes de preguntar por el dinero.`]],
  numeros: x => [[`Un ${x.mes} para no abrir el correo`, `Se perdieron ${dinero(x.r)} en un solo mes. Hubo una reunión para averiguar el motivo y otra para averiguar cuánto había costado la primera.`],
    [`Lo de ${x.mes} no tiene nombre, pero tiene cifra`, `Exactamente ${dinero(x.r)} de pérdidas en un mes. El informe que lo explica tiene ciento doce páginas y ninguna es la primera.`],
    [`${dinero(x.r)} que salieron en ${x.mes} y no han vuelto`, 'Se sabe de dónde salieron y adónde fueron. Lo que se discute es quién sujetaba la puerta.']],
  vacio: x => [[`«${x.s}»: mucho tren y poca gente`, `${plural(x.t, 'tren', 'trenes')} al día por sentido con un ${x.o} % de ocupación. El revisor y la viajera ya se felicitan los cumpleaños.`],
    [`«${x.s}», con sitio de sobra`, `Un ${x.o} % de asientos ocupados. Alguien ha escrito en la web que es «el mejor sitio para leer de toda la provincia», y no le falta razón.`]],
  lleno: x => [[`«${x.s}», de pie y sin aire`, `Llegó al ${x.o} % de ocupación en ${x.mes}. Dos desconocidos salieron del tren con la misma bufanda y ninguno sabe de quién era.`],
    [`«${x.s}» ya no admite ni suspiros`, `Un ${x.o} % de ocupación en ${x.mes}. Quien consigue sentarse se siente culpable tres paradas y luego se le pasa.`]],
  obra: x => [[`«${x.o}» llega tarde a su propia inauguración`, `La obra lleva ${plural(x.n, 'mes', 'meses')} fuera de plazo. La placa ya está hecha, con la fecha grabada. Se estudia añadirle «aproximadamente».`],
    [`«${x.o}», ${plural(x.n, 'mes', 'meses')} después`, 'La valla informativa ha perdido el color. El jubilado que la vigilaba ha formado ya a un sustituto.']],
  estacion: x => [[`${x.e}, la sala de espera más larga del año`, `La satisfacción cayó al ${x.s} % en ${x.mes}. Alguien escribió «paciencia» en el buzón de sugerencias. No se sabe si era una queja o una firma.`],
    [`En ${x.e} no queda ni el eco de buen humor`, `Un ${x.s} % de satisfacción en ${x.mes}. La única silla libre está debajo de la gotera, y tiene lista de espera.`]],
  recorte: x => [[`${plural(x.n, 'línea menos', 'líneas menos')} de un mes para otro`, `Fue en ${x.mes}. En los paneles quedaron los huecos, y durante semanas hubo quien se paraba a leerlos.`],
    [`${mayus(x.mes)}: ${plural(x.n, 'línea', 'líneas')} a la papelera`, 'El horario nuevo cabía en media hoja. La otra media se ha usado para apuntar las llamadas.']]
};
// Cuando no ha pasado nada grave. Son inventadas, y se nota.
const PATINAZO_LEVE = [
  ['El tren que saludó dos veces', 'No hay desastre que contar. Lo más grave ha sido un maquinista que, por ir en hora, llegó antes que su relevo y tuvo que presentarse a sí mismo.'],
  ['La megafonía que se enamoró', 'Lo peor del año: una megafonía estropeada deseó «feliz viaje» a un andén vacío durante once noches. Los vecinos han pedido que se quede.'],
  ['Un paraguas con más kilómetros que el presidente', 'Un año limpio. El mayor escándalo es un paraguas olvidado que ha dado la vuelta a España cuatro veces y ya tiene tarjeta de cliente.'],
  ['La máquina de café del andén 2', 'Sin accidentes que lamentar, salvo que se considere accidente el café del andén 2. Se considera. Hay comisión.'],
  ['Una cigüeña con derecho a parada', 'El incidente del año lo firma una cigüeña que anidó sobre un semáforo. Se ha movido el semáforo.'],
  ['Dos semanas anunciando el andén 0', 'Un error de programa mandó a los viajeros al andén 0 durante dos semanas. No existe. Aun así, algunos dicen que lo encontraron y que estaba muy limpio.'],
  ['El concurso de la croqueta', 'El conflicto más grave del año enfrentó a dos cantinas por la mejor croqueta de la red. Se declaró empate para evitar males mayores.'],
  ['Una maleta que solo quería ver mundo', 'Una maleta sin dueño hizo once veces el trayecto completo antes de que alguien la abriera. Dentro había otra maleta.']
];
function patinazoDelAnio(estado, c, x) {
  const p = c.h.curso.pat, sem = estado.semilla ?? c.foto.semilla ?? 0;
  if (!p && x.d.pueblos <= -5) {                          // nadie cerró nada de golpe, pero el mapa se ha ido apagando
    const n = cifra(-x.d.pueblos), [titulo, texto] = turno(c.h, [[`${n} pueblos que se apagaron sin hacer ruido`, 'No hubo un día malo al que echarle la culpa. Hubo trescientos sesenta y cinco regulares.'],
      ['El patinazo que nadie vio venir porque nadie miraba', `${n} pueblos han pasado de crecer a menguar. Ninguno salió en el orden del día; salieron todos en el padrón.`],
      ['La luz del andén se funde de dentro afuera', `Son ${n} pueblos menos tirando del mapa. Se ha encargado un estudio. El estudio irá en coche, porque en tren ya no llega.`]], azar(sem, 'apaga', c.mes.anio), 'pa-pueblos');
    c.h.ultPat = null; return { tipo: 'pueblos', titulo, texto, gravedad: -x.d.pueblos >= 25 ? 2 : 1 };
  }
  if (!p || !PATINAZO[p[1]]) { c.h.ultPat = null; const [titulo, texto] = turno(c.h, PATINAZO_LEVE, azar(sem, 'leve', c.mes.anio), 'leve'); return { tipo: 'ninguno', titulo, texto, gravedad: 0 }; }
  c.h.ultPat = p[1];
  const [titulo, texto] = turno(c.h, PATINAZO[p[1]]({ ...p[3], mes: nombreMes(p[2]) }), azar(sem, 'grave', c.mes.anio), 'pa-' + p[1]);
  return { tipo: p[1], titulo, texto, gravedad: entre(Math.round(p[0]), 1, 3), ...(p[3].lugar ? { lugar: p[3].lugar } : {}) };
}

// Aniversarios de verdad: año y qué pasó.
const HITOS_REALES = [[1837, 'se abrió La Habana–Bejucal, el primer ferrocarril español'], [1844, 'se decidió el ancho de vía español, más ancho que el del resto de Europa'], [1848, 'salió el primer tren de la Península, de Barcelona a Mataró'],
  [1851, 'llegó el ferrocarril a Madrid, con la línea de Aranjuez'], [1887, 'empezó a circular el Sud Expreso entre Lisboa, Madrid y París'], [1893, 'salió hacia Alicante el primer tren botijo'], [1901, 'los trenes españoles empezaron a regirse por una hora única'],
  [1911, 'se electrificó la primera línea de vía ancha, en Almería'], [1919, 'abrió el metro de Madrid'], [1928, 'se inauguró la estación internacional de Canfranc'], [1942, 'se terminó el viaducto Martín Gil, sobre el Esla, entonces el mayor arco de hormigón del mundo'],
  [1959, 'se encontraron los dos extremos del túnel de La Engaña, por el que nunca pasó un tren'], [1967, 'se inauguró en Madrid el túnel de la risa, entre Atocha y Chamartín'], [1969, 'el Catalán Talgo cruzó la frontera cambiando de ancho sin que se bajara nadie'],
  [1975, 'se apagó en Vicálvaro la última locomotora de vapor de la red'], [1985, 'se cerraron en un solo día 914 km de líneas'], [1992, 'se estrenó la alta velocidad entre Madrid y Sevilla'], [2007, 'se abrió el túnel de Guadarrama, el más largo de España'],
  [2008, 'la alta velocidad unió Madrid y Barcelona'], [2023, 'se abrió la variante de Pajares, tras casi veinte años de obras']];
export function efemeride(anio) {
  let mejor = null;
  for (const [a, que] of HITOS_REALES) {
    const n = anio - a; if (n < 5) continue;
    const x = (n % 100 === 0 ? 60 : n % 50 === 0 ? 40 : n % 25 === 0 ? 30 : n % 10 === 0 ? 20 : n % 5 === 0 ? 10 : 0) + (a * 7 + anio) % 5;
    if (!mejor || x > mejor[0]) mejor = [x, `En ${anio} se cumplieron ${n} años desde que ${que}.`];
  }
  return mejor?.[1] ?? '';
}

function titulares(estado, c, x, pueblo, linea, patinazo) {
  const { a, d } = x, h = c.h, k = h.curso, sem = estado.semilla ?? c.foto.semilla ?? 0, t = [];
  const uno = (clave, ...l) => turno(h, l, azar(sem, 't', clave, a.anio), 't-' + clave);
  const pon = (peso, seccion, titulo, texto) => t.push({ peso: peso + azar(sem, 'portada', a.anio, seccion) * 4 - (h.portada === seccion && seccion !== 'Compañía' ? 14 : 0),   // la portada del año pasado cede el sitio
    seccion, titulo, texto });
  if (k.sube.length) { const [n, mes] = k.sube.at(-1), v = NIVELES[n - 1]; pon(56 + n * 1.5, 'Compañía', n === 14 ? 'Orgullo nacional' : `ten fe ya es «${v.nombre}»`, `${v.lema} Ocurrió en ${nombreMes(mes)}.`); }
  if (d.viajeros >= 5) pon(48 + Math.min(20, d.viajeros), 'Viajeros', uno('v+', 'No cabe un alfiler, y qué bien', 'España vuelve al tren', 'El coche se queda en casa'), `Un ${cifra(d.viajeros, 1)} % más de viajeros que ${x.ant ? 'el año anterior' : 'al empezar'}.`);
  else if (d.viajeros <= -4) pon(54 + Math.min(20, -d.viajeros), 'Viajeros', uno('v-', 'Se busca viajero', 'Los andenes tienen eco', 'Sobran asientos y faltan motivos'), `La red pierde un ${cifra(-d.viajeros, 1)} % de viajeros.`);
  else if (d.viajeros !== undefined) pon(22, 'Viajeros', `${mayus(personas(a.viajeros))} en un año`, Math.abs(d.viajeros) < .05 ? 'Los mismos que el año anterior, uno arriba, uno abajo.' : `Un ${cifra(Math.abs(d.viajeros), 1)} % ${d.viajeros > 0 ? 'más' : 'menos'} que ${x.ant ? 'el año anterior' : 'al empezar'}.`);
  if (d.puntualidad >= 2.5) pon(46 + d.puntualidad, 'Puntualidad', uno('p+', 'El reloj de la estación recupera el prestigio', 'Los trenes llegan y la gente no se lo explica'), `La puntualidad sube ${cifra(d.puntualidad, 1)} puntos y se queda en el ${cifra(a.puntualidad)} %.`);
  else if (d.puntualidad <= -2.5) pon(52 - d.puntualidad, 'Puntualidad', uno('p-', 'Llegará, llegará', 'La hora prevista, solo orientativa'), `La puntualidad cae ${cifra(-d.puntualidad, 1)} puntos, hasta el ${cifra(a.puntualidad)} %.`);
  if (a.caja < 0) pon(82, 'Economía', uno('caja', 'La caja está en números rojos y en silencio', 'Se busca dinero; se gratificará', 'La hucha suena a hueco'), `El año se cierra con ${dinero(a.caja)}.`);
  else if (d.margen >= 5) pon(38 + d.margen / 2, 'Economía', uno('e+', 'Sobra dinero y nadie sabe dónde mirar', 'Las cuentas salen, y se ha comprobado dos veces', 'ten fe gana dinero sin pedir perdón', 'Beneficios: ahora hay que decidir en qué pueblo se notan'), `Resultado del año: ${dinero(a.resultado)}.`);
  else if (d.margen <= -5) pon(44 - d.margen / 2, 'Economía', uno('e-', 'Gastar es fácil; el año lo demuestra', 'El presupuesto se fue por la vía rápida', 'Un año caro, con vistas'), `Resultado del año: ${dinero(a.resultado)}.`);
  if (d.pueblos >= 4) pon(47 + Math.min(18, d.pueblos / 4), 'Territorio', `${cifra(d.pueblos)} pueblos cambian de rumbo`, uno('t+', 'Son los que han dejado de perder vecinos, descontados los que han empezado a perderlos.', 'En el padrón se ve como un signo que cambia. En la plaza, como una terraza con dos mesas más.', 'No salen en los carteles de la autovía. Van a tener que ponerlos.'));
  else if (d.pueblos <= -4) pon(53 + Math.min(18, -d.pueblos / 4), 'Territorio', `Se apagan ${cifra(-d.pueblos)} pueblos más`, uno('t-', 'La mayoría no ha llamado para quejarse. Ha llamado para pedir el horario del autobús.', 'El último en irse ha dejado las llaves en el bar. El bar también cierra.'));
  if (d.km >= 5) pon(45 + Math.min(20, d.km / 8), 'Obras', uno('km', '{k} km nuevos, y se puede pasar', '{k} km más de vía y ninguna excusa', 'Abren {k} km y no se ha perdido nadie').replace('{k}', cifra(d.km)), `${mayus(plural(d.obras, 'obra terminada', 'obras terminadas'))} en doce meses.`);
  else if (d.obras > 0) pon(30, 'Obras', uno('valla', 'Se retira la valla', 'Obra terminada: hay testigos', 'Los obreros se despiden de la vecina del quinto'), `${mayus(plural(d.obras, 'obra terminada', 'obras terminadas'))} este año.`);
  if (a.anio === 2026) pon(41, 'Imagen', 'Mañana los trenes amanecen de otro color', 'El 1 de enero de 2027 la compañía estrena imagen. Se han agotado los botes de morado para la última foto.');
  if (a.anio === 2027) pon(35, 'Imagen', 'Un año con la cara nueva', 'La imagen de la compañía ha cumplido doce meses. Los nostálgicos ya venden pegatinas de la anterior.');
  if (pueblo) pon(34, 'Pueblo del año', `${pueblo.nombre}, pueblo del año`, pueblo.texto);
  if (linea) pon(32, 'Línea del año', `«${linea.nombre}», línea del año`, linea.texto);
  if (patinazo.gravedad > 0) pon(28 + patinazo.gravedad * 7, 'El patinazo', patinazo.titulo, patinazo.texto);
  if (!t.length) pon(1, 'Compañía', 'Un año tranquilo, que en esta casa es noticia', 'No ha pasado nada digno de portada. Se ha comprobado dos veces.');
  t.sort((p, q) => q.peso - p.peso);
  h.portada = t[0].seccion;
  return t.slice(0, 6).map(({ peso, ...r }) => r);
}

function cifras(x) {
  const { a, ref, ant, d } = x, t = [];
  const pon = (id, nombre, valor, antes, texto, cambio, bueno) => { if (valor !== undefined && esNum(valor)) t.push({ id, nombre, valor: redondea(valor, 2), anterior: esNum(antes) ? redondea(antes, 2) : null, texto, cambio: cambio ?? (ant ? 'igual' : 'primer año'), sentido: Math.sign(bueno || 0) }); };
  const dif = (v, dec, u) => esNum(v) && Math.abs(redondea(v, dec)) > 0 ? firma(v, dec) + u : 'igual';
  const mensual = ref.viajeros > 0 ? ref.viajeros / Math.max(1, ref.meses) * a.meses : undefined;
  pon('viajeros', 'Viajeros', a.viajeros, mensual, a.viajeros ? personas(a.viajeros).replace(/ (de )?viajeros?$/, '') : '0', dif(d.viajeros, 1, ' %'), Math.abs(d.viajeros ?? 0) < .05 ? 0 : d.viajeros);
  pon('puntualidad', 'Puntualidad', a.puntualidad, ref.puntualidad, cifra(a.puntualidad, 1) + ' %', dif(d.puntualidad, 1, ' puntos'), Math.abs(d.puntualidad ?? 0) < .05 ? 0 : d.puntualidad);
  pon('resultado', 'Resultado', a.resultado, ant?.resultado, dinero(a.resultado), ant?.resultado !== undefined ? dif(a.resultado - ant.resultado, 0, ' M€') : 'primer año', a.resultado < 0 || ant?.resultado === undefined ? a.resultado : Math.round(a.resultado - ant.resultado));
  pon('caja', 'Caja', a.caja, ref.caja, dinero(a.caja), dif(a.caja - ref.caja, 0, ' M€'), a.caja < 0 ? -1 : a.caja - ref.caja);
  pon('inversion', 'Inversión', a.inversion || undefined, ant?.inversion, dinero(a.inversion), ant?.inversion !== undefined ? dif(a.inversion - ant.inversion, 0, ' M€') : 'primer año', 0);
  pon('pueblos', 'Pueblos rescatados', a.salvados, ref.salvados, cifra(a.salvados), dif(a.salvados - (ref.salvados ?? 0), 0, ''), a.salvados - (ref.salvados ?? 0));
  pon('perdidos', 'Pueblos que se apagan', a.perdidos, ref.perdidos, cifra(a.perdidos), dif(a.perdidos - (ref.perdidos ?? 0), 0, ''), (ref.perdidos ?? 0) - a.perdidos);
  pon('conTren', 'Población con tren útil', a.conTren, ref.conTren, cifra(a.conTren, 1) + ' %', dif(d.conTren, 1, ' puntos'), Math.abs(d.conTren ?? 0) < .05 ? 0 : d.conTren);
  pon('tiempo', 'Viaje medio a la capital', a.tiempoMedio, ref.tiempoMedio, cifra(a.tiempoMedio) + ' min', dif(-(d.tiempo ?? 0), 1, ' min'), Math.abs(d.tiempo ?? 0) < .05 ? 0 : d.tiempo);
  pon('trenes', 'Trenes diarios añadidos', a.trenes, ref.trenes, cifra(a.trenes), dif(d.trenes, 0, ''), d.trenes);
  pon('km', 'Obra abierta', a.km, ref.km, cifra(a.km) + ' km', dif(d.km, 0, ' km'), d.km);
  pon('satisfaccion', 'Satisfacción', a.satisfaccion, ref.satisfaccion, cifra(a.satisfaccion) + ' / 100', dif(d.satisfaccion, 1, ' puntos'), Math.abs(d.satisfaccion ?? 0) < .05 ? 0 : d.satisfaccion);
  pon('co2', 'CO₂ evitado', a.co2, ref.co2, cifra(a.co2) + '.000 t', dif(a.co2 - ref.co2, 0, '.000 t'), a.co2 - ref.co2);
  return t;
}

function redacta(estado, c) {
  const h = c.h, x = cierreDeAnio(estado, c);
  const pueblo = puebloDelAnio(estado, c), linea = lineaDelAnio(estado, c), patinazo = patinazoDelAnio(estado, c, x), valoracion = valora(estado, c, x);
  const t = titulares(estado, c, x, pueblo, linea, patinazo);
  const informe = { anio: x.a.anio, titular: t[0].titulo, titulares: t, cifras: cifras(x), pueblo, linea, patinazo, valoracion, efemeride: efemeride(x.a.anio), nivel: { n: x.a.nivel, nombre: nivelDe(x.a.nivel).nombre } };
  const f = { ...x.a, pueblo: pueblo?.nombre, linea: linea?.nombre };
  h.anios.push(COL.map(k => typeof f[k] === 'string' ? f[k].slice(0, 40) : esNum(f[k]) ? redondea(f[k], ['viajeros', 'propios'].includes(k) ? 0 : 1) : null));
  h.informe = h.ult;
  return informe;
}

/** El informe de diciembre, o null. Anota el mes si nadie lo ha hecho todavía. */
export function informeAnual(estado, foto, pulso) {
  const mes = mesDe(foto?.fecha);
  if (!estado || !mes) return null;
  const c = contexto(estado, foto, pulso);
  anota(estado, c);
  if (mes.mes !== 12 || c.h.ult !== mes.clave || c.h.informe === mes.clave) return null;
  return redacta(estado, c);
}

/* ═════════ logros: revisión y vista ═════════ */

export function cerrarMes(estado, foto, pulso, extra) {
  const mes = mesDe(foto?.fecha), nada = { avisos: [], logros: [], informeAnual: null };
  if (!estado || !mes) return nada;
  const c = contexto(estado, foto, pulso);
  if (!anota(estado, c)) return nada;
  const h = c.h, ya = new Set(h.logros.map(l => l[0])), avisos = [], nuevos = [];
  for (const l of LOGROS) {
    if (ya.has(l.id)) continue;
    const ok = conseguido(l, c);
    if (h.meses === 1) { if (ok) h.aqui[l.id] = 1; continue; }         // venía de herencia
    if (h.aqui[l.id]) { if (!ok) delete h.aqui[l.id]; else if (h.meses <= 12) continue; }
    if (!ok) continue;
    delete h.aqui[l.id];
    h.logros.push([l.id, mes.clave]); nuevos.push({ id: l.id, nombre: l.nombre, texto: l.texto, dato: l.dato, secreto: !!l.secreto, conseguido: mes.clave });
    avisos.push({ id: `logro-${l.id}`, tipo: 'logro', titulo: l.nombre, texto: `${l.texto} ${l.dato}`, peso: l.secreto ? 2 : 1 });
  }
  let informe = null;
  if (mes.mes === 12 && h.curso.n >= 3) {          // con menos de tres meses de partida no hay año del que hablar
    informe = redacta(estado, c);
    avisos.push({ id: `informe-${informe.anio}`, tipo: 'prensa', titulo: informe.titular, texto: `Ya está el informe de ${informe.anio}: ${informe.valoracion.calificacion.toLowerCase()}${esNum(informe.valoracion.nota) ? `, un ${cifra(informe.valoracion.nota, 1)}` : ''}.`, peso: 2 });
  }
  return { avisos, logros: nuevos, informeAnual: informe };
}

export function verLogros(estado, foto, pulso) {
  const fechas = new Map((estado?.legado?.logros ?? []).map(l => [l[0], l[1]]));
  const c = foto && mesDe(foto.fecha) && estado?.legado ? contexto(estado, foto, pulso) : null;
  return LOGROS.map(l => {
    const f = fechas.get(l.id) ?? null, oculto = l.secreto && !f;
    let avance = f ? 1 : null;
    if (!f && !oculto && c && l.cuenta) { try { const [v, meta] = l.cuenta(c); avance = esNum(v) ? redondea(entre(v / meta, 0, .99), 2) : null; } catch { avance = null; } }
    return { id: l.id, nombre: oculto ? 'Secreto' : l.nombre, pista: l.pista, texto: f ? l.texto : '', dato: f ? l.dato : '', secreto: !!l.secreto, conseguido: f, avance };
  });
}
export const verAnios = estado => (estado?.legado?.anios ?? []).map(ficha);

/* ═════════ legado final ═════════ */

/** Lo que hay que recordar del último mes para poder escribir el balance sin foto delante. */
function instantanea(c) {
  const { m, pulso } = c, l = m.ahora, b = m.base, r = x => esNum(x) ? redondea(x, 2) : undefined, conPulso = pulso?.pueblos?.size > 0;
  const nuevas = c.propios.filter(s => !/^mercanc/i.test(s.producto ?? ''));
  return { pueblos: m.salvados, estrenos: m.estrenos, perdidos: conPulso ? pulso.pais?.vaciada?.perdidos ?? 0 : undefined, conTren: r(m.conTren), tiempo: r(m.tiempo), trenes: m.trenes, lineas: m.lineas, propiosMes: m.propiosMes, propios: m.propios,
    mercancias: m.mercancias, internacional: m.internacional, km: m.km, obras: m.obras, mayor: m.mayorObra, niveles: m.estaciones, edad: r(m.edad), co2: m.co2, v: l.v, p: l.p, caja: r(l.caja), n: c.servicios.length || undefined, v0: b.v, p0: b.p, n0: b.n, caja0: b.caja,
    radial: nuevas.length ? redondea(nuevas.filter(s => c.para(s, 'madrid')).length / nuevas.length, 2) : undefined };
}

const deCien = (x, que, todos, ninguno) => x >= 99.5 ? todos : x < 1 ? ninguno : `${cifra(x)} de cada cien ${que}`;
const RANGO = [[120, 'Aspirante a factor'], [250, 'Factor de circulación'], [400, 'Jefatura de estación'], [550, 'Jefatura de línea'], [700, 'Inspección general'], [850, 'Dirección de la compañía'], [9999, 'Leyenda del andén']];

export const ESTILOS = [
  { id: 'vertebrador', nombre: 'Vertebrador', con: 'corazón de vertebrador', lema: 'Donde otros veían un punto en el mapa, tú viste una parada.',
    texto: 'Gobernaste la red mirando el mapa de lejos y los pueblos de cerca. {pueblos} núcleos que se apagaban crecen hoy porque un día decidiste que un tren medio vacío también puede ir en la dirección correcta. No todo el mundo lo entendió. En {pueblo} sí, y allí el andén tiene flores que nadie ha encargado.' },
  { id: 'contable', nombre: 'Contable', con: 'alma de contable', lema: 'Cada euro, con su billete y su sello.',
    texto: 'Otros dejan estaciones; tú dejas las cuentas cuadradas, que es más raro y luce menos. {verdesT} cerraron en verde. En los pasillos se decía que apagabas la luz al salir, y era verdad. Lo que no se decía es que por eso había luz al volver.' },
  { id: 'constructor', nombre: 'Constructor', con: 'manos de constructor', lema: 'Si no hay camino, se hace; y si hay monte, se perfora.',
    texto: 'Fuiste feliz con casco. {km} km de obra llevan tu firma y {obras} vallas se retiraron contigo delante. Hay montes que no te perdonan y valles a los que les has dado una sombra nueva con forma de arco. Dentro de cien años nadie sabrá tu nombre, pero todos pasarán por encima de él.' },
  { id: 'relojero', nombre: 'Relojero', con: 'pulso de relojero', lema: 'Un minuto es un minuto, y es de otro.',
    texto: 'No te hacía falta el tren más rápido: te bastaba con que llegara. Con un {p} % de puntualidad, la compañía dejó de pedir perdón y empezó a dar la hora. Hay gente que organizó su vida alrededor de un tren de las siete y doce. El mejor elogio que te hicieron fue no mirar el panel.' },
  { id: 'multitudes', nombre: 'Llenaandenes', con: 'don de gentes', lema: 'Un tren vacío es solo un pasillo que se mueve.',
    texto: 'Entendiste antes que nadie que el tren es la gente que lleva. Cada mes, {propiosMes} suben a trenes que no existían antes de ti. Se quejan del aire, del vecino y del precio del café, que es lo que hace la gente cuando algo ya es suyo. Dejas los andenes llenos y los atascos, un poco menos.' },
  { id: 'visionario', nombre: 'Visionario', con: 'mirada de visionario', lema: 'El futuro llega a las 8:15, vía 3.',
    texto: 'Tenías la costumbre de llegar pronto a las ideas y esperar allí a los demás. Trenes nuevos, fronteras que se cruzan durmiendo, aire que no huele a nada. La mitad de lo que hiciste pareció un capricho durante cinco años y una obviedad a partir del sexto. A los visionarios se les reconoce porque sus planos envejecen bien.' },
  { id: 'mercader', nombre: 'Mercader', con: 'olfato de mercader', lema: 'Un país se mueve de noche y en contenedores.',
    texto: 'Mientras los demás se hacían fotos con la alta velocidad, tú mirabas los mercancías. {mercancias} trenes diarios que antes eran una fila de camiones cruzan ahora la meseta sin que nadie los salude. Las fábricas te mandan jamón por Navidad. Los camioneros también: han vuelto a cenar en casa.' },
  { id: 'kilometro-cero', nombre: 'Kilómetro cero', con: 'querencia por el kilómetro cero', lema: 'Todos los caminos llevan a Atocha, y algunos a Chamartín.',
    texto: 'Tu red tiene forma de rueda y tú pusiste el eje. {radialT} pasan por Madrid. Llegar a la capital nunca fue tan fácil; ir de Cáceres a León, según el día. Es un estilo con siglo y medio de tradición. La tradición también pregunta a veces por los demás.' },
  { id: 'equilibrista', nombre: 'Equilibrista', con: 'sentido del equilibrio', lema: 'Ni un paso en falso, ni un pueblo de más, ni un euro de menos.',
    texto: 'No destacaste en nada, que es la forma educada de decir que lo hiciste bien todo. Pueblos, cuentas, obra y relojes subieron juntos, como en una de esas fotos de familia en las que por fin nadie cierra los ojos. A los equilibristas no se les hacen estatuas, porque nadie se acuerda del día en que no se cayeron.' },
  { id: 'manirroto', nombre: 'Manirroto', con: 'mano suelta con la chequera', lema: 'El dinero va y viene. Sobre todo, va.',
    texto: 'Tu paso por la compañía se estudia en dos facultades: en la de Caminos, con admiración; en la de Económicas, con las persianas bajadas. {rojosT} se cerraron en rojo. Quedan cosas en pie que nadie más se habría atrevido a pagar, y una factura que alguien encontrará al abrir ese cajón.' },
  { id: 'conservador', nombre: 'Guardián de la vitrina', con: 'respeto por la vitrina', lema: 'Si funciona, no lo mires.',
    texto: 'Recibiste una red y devuelves la misma red, con el precinto puesto. No es poca cosa: hay quien recibió un jarrón y devolvió un sobre. Pero los trenes, a diferencia de los jarrones, se estropean de no moverse, y hay pueblos que todavía esperan que alguien toque algo.' },
  { id: 'liquidador', nombre: 'El de los cierres', con: 'tijera en el bolsillo', lema: 'Último tren. Se ruega apagar las luces.',
    texto: 'Alguien tenía que hacer las cuentas de lo que sobraba, y te ofreciste. {cierres} Las vías verdes que deja tu gestión son preciosas en primavera. En los andenes, si se escucha bien, todavía se oye al último jefe de estación preguntando si queda alguien.' },
  { id: 'promesa', nombre: 'Promesa del andén', con: 'todo por delante', lema: 'Todavía no ha salido el tren y ya hay gente mirando.',
    texto: 'Es pronto para escribir un legado: apenas has colgado el abrigo. La red es la que era, la gente te mira con curiosidad y hay un café servido que ya está frío. Vuelve cuando haya cumplido un año el primero de tus trenes.' }
];
const ESTILO = new Map(ESTILOS.map(e => [e.id, e]));

export function legado(estado, foto, pulso) {
  const h = estado?.legado, c = foto && mesDe(foto.fecha) && h ? contexto(estado, foto, pulso) : null;
  const f = { ...(h?.fin ?? {}), ...(c ? Object.fromEntries(Object.entries(instantanea(c)).filter(([, v]) => v !== undefined)) : {}) };
  const meses = h?.meses ?? 0, anios = verAnios(estado), nivel = estado?.carrera?.nivel ?? 0, logros = h?.logros ?? [];
  const z = x => esNum(x) ? x : 0, hay = x => esNum(x);
  const crece = f.v0 > 0 && hay(f.v) ? f.v / f.v0 * 100 - 100 : 0, cuota = f.v > 0 ? z(f.propiosMes) / f.v * 100 : 0;
  // La media reciente dice más que el último mes; y con años cerrados, el crecimiento se mide de año a año.
  const ult = anios.slice(-3), punt = ult.length ? media(ult.map(a => a.puntualidad).filter(esNum)) ?? f.p : f.p, mejoraP = hay(punt) && hay(f.p0) ? punt - f.p0 : 0;
  const crecimiento = ult.length && ult.at(-1).viajeros && f.v0 > 0 ? ult.at(-1).viajeros / ult.at(-1).meses / f.v0 * 100 - 100 : crece;
  const verdes = h?.nr ? z(h.verdes) / h.nr * 100 : 0, neto = z(f.pueblos) - z(f.perdidos);

  /* Puntuación: sumas sencillas, con la cuenta a la vista. */
  const partes = [];
  const parte = (id, nombre, maximo, ...sumandos) => {
    const puntos = Math.round(suma(sumandos, s => s[0]));
    partes.push({ id, nombre, puntos, maximo, formula: sumandos.map(([p, , t]) => `${t} = ${cifra(Math.round(p))}`).join('; ') });
    return puntos / maximo * 100;
  };
  const s = (x, por, max, texto) => [entre(z(x) * por, 0, max), max, `${texto} (hasta ${max})`];
  const T = parte('territorio', 'Territorio', 250, s(neto, .5, 175, `${firma(neto)} pueblos de saldo × 0,5`), s(f.conTren, 25, 75, `${firma(z(f.conTren), 1)} puntos de población con tren × 25`));
  const V = parte('viajeros', 'Viajeros', 200, s(crecimiento, 2, 120, `${firma(crecimiento, 1)} % de viajeros × 2`), s(cuota, 3, 80, `${cifra(cuota, 1)} % del total en trenes tuyos × 3`));
  const P = parte('puntualidad', 'Puntualidad', 150, s(z(punt) - 75, 5, 110, `${cifra(Math.max(0, z(punt) - 75), 1)} puntos por encima de 75 × 5`), s(mejoraP, 8, 40, `${firma(mejoraP, 1)} puntos de mejora × 8`));
  const C = parte('cuentas', 'Cuentas', 150, s(verdes, 1.1, 110, `${cifra(verdes)} % de meses en verde × 1,1`), s(f.caja > 0 && f.caja0 > 0 ? f.caja / f.caja0 : 0, 20, 40, `caja al ${cifra(f.caja0 > 0 ? Math.max(0, z(f.caja)) / f.caja0 * 100 : 0)} % de la heredada × 0,2`));
  const O = parte('obra', 'Obra', 100, s(f.km, .035, 70, `${cifra(z(f.km))} km abiertos × 0,035`), s(f.obras, .5, 30, `${plural(z(f.obras), 'obra', 'obras')} × 0,5`));
  const F = parte('futuro', 'Futuro', 75, s(f.edad, 4, 35, `${cifra(Math.max(0, z(f.edad)), 1)} años menos de edad media × 4`), s(z(f.co2) / 1000, 1.5, 40, `${cifra(z(f.co2) / 1000, 1)} millones de t de CO₂ ahorradas × 1,5`));
  parte('carrera', 'Carrera y logros', 75, s(nivel, 3, 42, `nivel ${nivel} × 3`), s(logros.length, .825, 33, `${plural(logros.length, 'logro', 'logros')} × 0,825`));
  const total = suma(partes, p => p.puntos);

  /* Estilo: a qué se parece más lo que has hecho. */
  const actividad = entre(z(f.trenes) * .4 + z(f.lineas) * 4 + z(f.km) * .3 + z(f.obras) * 4 + z(f.niveles) * 2.5, 0, 100), rojos = h?.nr ? 100 - verdes : 0;
  const recorte = f.n0 > 9 && f.n > 0 ? entre((1 - f.n / f.n0) * 100 - z(f.trenes) * .3, 0, 100) : 0;   // servicios suprimidos y no repuestos
  const cinco = [T, V, P, C, O], flojo = Math.min(...cinco), aire = actividad;
  const af = {
    vertebrador: [T * .85 + (1 - (f.radial ?? .5)) * 15 * (z(f.lineas) > 2 ? 1 : 0), `${firma(neto)} pueblos de saldo y ${firma(z(f.conTren), 1)} puntos de población con tren`],
    contable: [verdes * .6 + entre((f.caja0 > 0 ? z(f.caja) / f.caja0 : 0) * 12, 0, 30) - z(f.km) * .02, `${cifra(verdes)} % de meses en verde`],
    constructor: [O * 1.05 + entre(z(f.mayor) / 20, 0, 8), `${cifra(z(f.km))} km y ${plural(z(f.obras), 'obra terminada', 'obras terminadas')}`],
    relojero: [entre((z(punt) - 84) * 5, 0, 60) + entre(mejoraP * 6, 0, 40), `${cifra(z(punt), 1)} % de puntualidad, ${firma(mejoraP, 1)} puntos sobre lo heredado`],
    multitudes: [V * .95, `${firma(crecimiento, 1)} % de viajeros y ${cifra(cuota, 1)} % en trenes tuyos`],
    visionario: [F * .55 + entre(z(f.internacional) * 9, 0, 27) + entre(z(f.mayor) / 10, 0, 18), `${cifra(Math.max(0, z(f.edad)), 1)} años menos de edad media y ${plural(z(f.internacional), 'línea internacional', 'líneas internacionales')}`],
    mercader: [entre(z(f.mercancias) * 2.2, 0, 96), `${plural(Math.round(z(f.mercancias)), 'tren de mercancías diario nuevo', 'trenes de mercancías diarios nuevos')}`],
    'kilometro-cero': [f.radial > .55 ? entre((f.radial - .4) * 130, 0, 78) * entre(z(f.lineas) / 8, 0, 1) : 0, `${cifra(z(f.radial) * 100)} % de las líneas nuevas pasan por Madrid`],
    equilibrista: [flojo >= 40 ? 48 + flojo * .5 : flojo * .6, `lo más flojo es un ${cifra(flojo)} % del máximo`],
    manirroto: [rojos * .75 + (z(f.caja) < 0 ? 22 : 0), `${cifra(rojos)} % de meses en rojo`],
    conservador: [meses >= 12 ? entre(82 - aire * 1.1 - Math.max(0, -neto) * .6 - recorte * 1.5, 0, 82) : 0, recorte > 4 ? 'has cambiado la red, pero quitando' : actividad < 40 ? 'casi nada ha cambiado desde que llegaste' : 'has tocado bastantes cosas'],
    liquidador: [neto < 0 || recorte > 4 ? entre(28 - Math.min(0, neto) * .4 + recorte * 1.6 - Math.max(0, neto), 0, 94) : 0, neto < 0 ? `${plural(z(f.perdidos), 'pueblo apagado', 'pueblos apagados')} y un ${cifra(recorte)} % de servicios suprimidos` : `un ${cifra(recorte)} % de servicios suprimidos`]
  };
  let estilos = Object.entries(af).map(([id, [x, porque]]) => ({ id, nombre: ESTILO.get(id).nombre, afinidad: Math.round(entre(x, 0, 100)), porque })).sort((a, b) => b.afinidad - a.afinidad || (a.id < b.id ? -1 : 1));
  const verde = meses < 12, primero = verde ? ESTILO.get('promesa') : ESTILO.get(estilos[0].id);
  const segundo = !verde && estilos[1].afinidad >= 35 && estilos[1].afinidad >= estilos[0].afinidad * .55 ? ESTILO.get(estilos[1].id) : null;
  const pueblo = anios.map(a => a.pueblo).filter(Boolean).at(-1) ?? 'más de un pueblo';
  const datos = { pueblos: cifra(z(f.pueblos)), perdidos: cifra(z(f.perdidos)), pueblo, verdesT: deCien(verdes, 'meses', 'Todos los meses', 'Casi ningún mes'), rojosT: deCien(rojos, 'meses', 'Todos los meses', 'Casi ningún mes'), km: cifra(z(f.km)), obras: cifra(z(f.obras)), p: cifra(z(punt), 1), propiosMes: personas(z(f.propiosMes)), cierres: z(f.perdidos) > 0 ? `${mayus(plural(f.perdidos, 'pueblo se apagó', 'pueblos se apagaron'))} durante tu mandato.` : 'Los paneles tienen hoy más huecos que destinos.', mercancias: cifra(z(f.mercancias)), radialT: deCien(z(f.radial) * 100, 'líneas nuevas', 'Todas las líneas nuevas', 'Casi ninguna línea nueva') };
  const cola = segundo ? ` Y todo, con ${segundo.con}: ${af[segundo.id][1]}.` : '';

  /* Momentos: lo que se contará. */
  const momentos = [];
  for (const [n, fecha] of estado?.carrera?.logrado ?? []) if (n === 1 || n % 3 === 0 || n === 14 || n === nivel) momentos.push({ fecha, texto: `La compañía llega a «${nivelDe(n).nombre}».` });
  const conNota = anios.filter(a => esNum(a.nota));
  if (conNota.length > 1) {
    const o = [...conNota].sort((a, b) => b.nota - a.nota || a.anio - b.anio), alto = o[0], bajo = o.at(-1);
    momentos.push({ fecha: `${alto.anio}-12`, texto: `El mejor año: un ${cifra(alto.nota, 1)}, ${calificacion(alto.nota).toLowerCase()}.` });
    if (alto.nota - bajo.nota > .5) momentos.push({ fecha: `${bajo.anio}-12`, texto: `El peor año: un ${cifra(bajo.nota, 1)}. De ese también se aprendió.` });
  }
  if (h?.rec?.v && meses > 12) momentos.push({ fecha: h.rec.v[1], texto: `Récord: ${personas(h.rec.v[0])} en un mes.` });
  for (const a of anios) if (a.pueblo && (a.anio === anios[0].anio || a.anio % 5 === 0)) momentos.push({ fecha: `${a.anio}-12`, texto: `Pueblo del año: ${a.pueblo}.` });
  momentos.sort((a, b) => a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0);

  const tiempo = meses >= 24 ? plural(Math.floor(meses / 12), 'año', 'años') : plural(meses, 'mes', 'meses');
  const saldo = neto > 0 ? `${plural(neto, 'pueblo crece', 'pueblos crecen')} donde antes se apagaban` : neto < 0 ? `${plural(-neto, 'pueblo se apaga', 'pueblos se apagan')} más que cuando llegaste` : 'los pueblos siguen como estaban';
  return {
    estilo: { id: primero.id, nombre: primero.nombre, lema: primero.lema, texto: rellena(primero.texto, datos) + cola },
    segundo: segundo ? { id: segundo.id, nombre: segundo.nombre } : null, estilos,
    puntuacion: { total, maximo: 1000, rango: RANGO.find(([t]) => total < t)[1], partes },
    resumen: meses ? `En ${tiempo}, ${saldo}, ${z(f.propiosMes) > 0 ? `${personas(f.propiosMes)} al mes suben a trenes que has puesto tú` : 'los trenes son los que heredaste'} y la red tiene ${z(f.km) > 0 ? `${cifra(f.km)} km de obra con tu firma` : 'los mismos kilómetros que el primer día'}.` : 'La partida no ha empezado: todo está por hacer.',
    momentos, anios,
    placa: `${meses ? `${mayus(fechaLarga(h.desde))} – ${fechaLarga(h.ult)}. ` : ''}${primero.lema}`
  };
}
