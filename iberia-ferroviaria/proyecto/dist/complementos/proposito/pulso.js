// pulso.js — La vida de los pueblos.
//
// De la foto del juego (estaciones, servicios, núcleos) a tres respuestas:
//   1. ¿A cuánto está cada pueblo, en tren y puerta a puerta, de los sitios que le importan?
//   2. ¿Crece o se apaga por ello, y a qué ritmo?
//   3. ¿Qué le falta al país y dónde? (las cuatro barras de demanda, con peticiones concretas)
//
//   accesibilidad(foto)          → Map<codigo, { acceso:0-100, minutos:[{destino, tren, coche, trenesDia}], trenesDia, estacion, util }>
//   pulso(estado, foto)          → el objeto `pulso` del contrato; escribe solo en estado.pulso. Avanza un mes por cada
//                                  mes que haya pasado desde la última foto: repetir la misma fecha no avanza nada.
//   barrasDemanda(foto, pulso)   → { 'Cercanías':0-1, 'Regional':0-1, 'Larga distancia':0-1, 'Mercancías':0-1 }
//                                  con una propiedad no enumerable `.peticiones` (la misma que pulso.peticiones)
//   porque(foto, codigo)         → { nombre, acceso, texto, destinos:[…] } para la ficha del pueblo
//   buscarPueblo(pulso, codigo)  → ficha por código de núcleo (11 cifras) o de municipio (5 cifras: su núcleo mayor)
//   VITALIDAD                    → nombres de los niveles 0-6
//
// Además de lo del contrato, el objeto `pulso` lleva:
//   pulso.peticiones = { 'Cercanías':[petición ×3 como mucho], 'Regional':[…], 'Larga distancia':[…], 'Mercancías':[…] }
//   petición = { id, texto:'Cáceres–Badajoz: 1 tren al día', accion:'Pon 8 trenes al día por sentido…',
//                lugar:[lon,lat], hasta:[lon,lat]|null, peso:0-1, enObra:bool }
//   pulso.hitos = [codigo, …]  núcleos con `hito` este mes, de mayor a menor población
//   pulso.pais.nucleos = { crecen, menguan }; pulso.pais.poblacion = habitantes de los núcleos seguidos
//   cada pueblo lleva también `codigo` y `anual` (% de variación anual a la que va ahora mismo en la partida)
//
// Todo es determinista. Lo que se guarda entre llamadas en variables del módulo son solo cálculos ya hechos
// (la misma red da siempre el mismo resultado), nunca estado de la partida.

// ───────────────────────────────────────────────────────────── constantes que se pueden tocar

/** Cuánto corre el juego respecto a la España real. 1 = ritmo real; con 2, cinco años de partida cuentan como diez. */
export const RITMO = 2;
/**
 * Lo más que puede sumar un tren excelente a un pueblo de tamaño medio, en % anual a ritmo real. En los datos del INE,
 * a igualdad de tamaño, provincia y corona metropolitana, estar bien comunicado por tren va de la mano de unos 0,4 puntos
 * más al año (y comparando a secas los pueblos pequeños con y sin tren, de un punto o algo más). Es una coincidencia, no
 * una causa demostrada; el juego la sube a propósito, porque aquí manda el tren.
 */
export const EFECTO_MAX = 2;
/** Un pueblo nunca pasa de un 35 % sobre su población de partida: el tren reanima, no funda ciudades. */
export const TECHO = 0.35;
/** El declive también se cansa: por muchos años que pasen, un pueblo no baja de un tercio de su población de partida. */
const SUELO = 1.2;
/** Meses que tarda la gente en creerse una mejora (o en rendirse ante un cierre). */
export const INERCIA = 14;
/** Meses que tarda en deshacerse lo ganado cuando el tren se va. */
const OLVIDO = 140;
/** Con listas largas (el nomenclátor entero tiene 37.497 filas) solo se siguen los núcleos desde esta población. */
export const MIN_HABITANTES = 250;
const MAX_NUCLEOS = 12000;

export const VITALIDAD = ['Se apaga', 'En declive', 'Se resiente', 'Aguanta', 'Despierta', 'Crece', 'En ebullición'];
const CORTES = [-0.9, -0.5, -0.12, 0.12, 0.45, 0.9];     // % anual a ritmo real que separa los niveles
const PRODUCTOS = ['Cercanías', 'Regional', 'Larga distancia', 'Mercancías'];

// Emisiones, en gramos de CO2 equivalente por viajero-km y por tonelada-km, del pozo a la rueda, UE-27, año 2018.
// Fuente: Fraunhofer ISI y CE Delft para la Agencia Europea de Medio Ambiente, «Methodology for GHG Efficiency of
// Transport Modes» (2020), tablas 12.2 (coche y autobús), 12.3 (camión), 12.9 y 12.10 (tren) y 12.13 (avión, vuelos
// dentro de la UE). Son la base del informe de la AEMA «Rail and waterborne — best for low-carbon motorised transport».
const CO2 = { ave: 15.8, tren: 41.2, coche: 143, autobus: 80, avion: 101, camion: 137, trenCarga: 24 };
/** Toneladas netas de un tren de mercancías medio y parte de los trenes que va cargada (supuestos del juego). */
const TONELADAS = 450, CARGADO = 0.7;

// Variación anual media de la población de cada provincia, 2011-2021, en %. Fuente: INE, cifras oficiales de
// población de los municipios (padrón), tabla 2852. Recoge ya todo lo que no es tren: empleo, edad, clima, costa.
const PROVINCIA = { '01': .44, '02': -.40, '03': -.27, '04': .40, '05': -.86, '06': -.35, '07': .53, '08': .33, '09': -.53,
  '10': -.64, '11': .02, '12': -.29, '13': -.73, '14': -.37, '15': -.24, '16': -1.13, '17': .39, '18': -.03, '19': .35,
  '20': .23, '21': .07, '22': -.18, '23': -.67, '24': -.97, '25': -.06, '26': -.10, '27': -.75, '28': .40, '29': .42,
  '30': .32, '31': .30, '32': -.87, '33': -.66, '34': -.76, '35': .28, '36': -.20, '37': -.75, '38': .14, '39': -.15,
  '40': -.66, '41': .10, '42': -.70, '43': .13, '44': -.72, '45': .03, '46': .04, '47': -.29, '48': -.01, '49': -1.35,
  '50': -.06, '51': .14, '52': .95 };

// Destinos: [código, nombre, lon, lat, área urbana en miles, provincia de la que es capital, corona metropolitana en km].
// Las 50 capitales de provincia, Ceuta, Melilla y las ciudades que, sin serlo, mandan en su comarca.
const DESTINOS = [
  ['28079', 'Madrid', -3.7038, 40.4168, 6700, '28', 50], ['08019', 'Barcelona', 2.1734, 41.3851, 5600, '08', 45],
  ['46250', 'València', -.3763, 39.4699, 1600, '46', 30], ['41091', 'Sevilla', -5.9845, 37.3891, 1500, '41', 28],
  ['48020', 'Bilbao', -2.935, 43.263, 1000, '48', 24], ['29067', 'Málaga', -4.4214, 36.7213, 1000, '29', 32],
  ['50297', 'Zaragoza', -.8891, 41.6488, 760, '50', 22], ['03014', 'Alicante', -.4907, 38.3452, 760, '03', 26],
  ['30030', 'Murcia', -1.1307, 37.9922, 700, '30', 25], ['18087', 'Granada', -3.5986, 37.1773, 530, '18', 18],
  ['36057', 'Vigo', -8.7207, 42.2406, 480, '', 20], ['20069', 'Donostia', -1.981, 43.318, 440, '20', 22],
  ['47186', 'Valladolid', -4.7245, 41.6523, 420, '47', 18], ['15030', 'A Coruña', -8.4115, 43.3623, 420, '15', 20],
  ['11012', 'Cádiz', -6.2886, 36.5271, 400, '11', 24], ['31201', 'Pamplona', -1.644, 42.813, 370, '31', 15],
  ['14021', 'Córdoba', -4.7794, 37.8882, 320, '14', 18], ['39075', 'Santander', -3.8098, 43.4623, 300, '39', 24],
  ['12040', 'Castelló', -.051, 39.986, 300, '12', 18], ['43148', 'Tarragona', 1.2445, 41.1189, 300, '43', 18],
  ['33024', 'Gijón', -5.6615, 43.5322, 270, '', 15], ['11004', 'Algeciras', -5.4537, 36.1408, 260, '', 15],
  ['01059', 'Vitoria', -2.673, 42.847, 255, '01', 0], ['33044', 'Oviedo', -5.8494, 43.3614, 220, '33', 22],
  ['30016', 'Cartagena', -.9845, 37.605, 215, '', 15], ['11020', 'Jerez', -6.1372, 36.685, 213, '', 15],
  ['24089', 'León', -5.5671, 42.5987, 200, '24', 12], ['04013', 'Almería', -2.464, 36.834, 200, '04', 18],
  ['17079', 'Girona', 2.8214, 41.9794, 200, '17', 15], ['09059', 'Burgos', -3.6969, 42.3439, 175, '09', 0],
  ['02003', 'Albacete', -1.8585, 38.9943, 173, '02', 0], ['06015', 'Badajoz', -6.9707, 38.8794, 150, '06', 0],
  ['26089', 'Logroño', -2.4457, 42.4627, 150, '26', 12], ['37274', 'Salamanca', -5.6635, 40.9701, 150, '37', 0],
  ['21041', 'Huelva', -6.9447, 37.2614, 145, '21', 15], ['25120', 'Lleida', .62, 41.6176, 140, '25', 15],
  ['15036', 'Ferrol', -8.232, 43.484, 130, '', 0], ['23050', 'Jaén', -3.79, 37.779, 112, '23', 0],
  ['32054', 'Ourense', -7.8639, 42.3358, 105, '32', 0], ['27028', 'Lugo', -7.5558, 43.0097, 98, '27', 0],
  ['15078', 'Santiago', -8.5448, 42.8782, 98, '', 12], ['10037', 'Cáceres', -6.3708, 39.4753, 96, '10', 0],
  ['19130', 'Guadalajara', -3.166, 40.633, 87, '19', 0], ['45168', 'Toledo', -4.0273, 39.8628, 85, '45', 0],
  ['36038', 'Pontevedra', -8.645, 42.431, 83, '36', 12], ['34120', 'Palencia', -4.527, 42.01, 78, '34', 0],
  ['13034', 'Ciudad Real', -3.929, 38.986, 75, '13', 0], ['24115', 'Ponferrada', -6.598, 42.546, 64, '', 0],
  ['49275', 'Zamora', -5.7446, 41.5034, 60, '49', 0], ['06083', 'Mérida', -6.338, 38.916, 60, '', 0],
  ['05019', 'Ávila', -4.699, 40.656, 57, '05', 0], ['16078', 'Cuenca', -2.1374, 40.0704, 54, '16', 0],
  ['22125', 'Huesca', -.4089, 42.14, 53, '22', 0], ['40194', 'Segovia', -4.118, 40.949, 52, '40', 0],
  ['42173', 'Soria', -2.468, 41.764, 40, '42', 0], ['44216', 'Teruel', -1.106, 40.345, 36, '44', 0],
  ['07040', 'Palma', 2.6502, 39.5696, 450, '07', 0], ['35016', 'Las Palmas de Gran Canaria', -15.4285, 28.1249, 620, '35', 0],
  ['38038', 'Santa Cruz de Tenerife', -16.2545, 28.47, 500, '38', 0], ['51001', 'Ceuta', -5.3068, 35.8881, 83, '51', 0],
  ['52001', 'Melilla', -2.9368, 35.2923, 86, '52', 0]
].map(([codigo, nombre, lon, lat, area, capitalDe, corona], i) => ({ i, codigo, nombre, lon, lat, area, capitalDe, corona,
  sistema: sistemaDe(lon, lat), grande: area >= 255 && lat > 36 && codigo !== '07040' || codigo === '28079' }));
const ND = DESTINOS.length, MADRID = 0;
const GRANDES = DESTINOS.filter(d => d.grande), CORONAS = DESTINOS.filter(d => d.corona > 0);
const CAPITAL = new Map(DESTINOS.filter(d => d.capitalDe).map(d => [d.capitalDe, d.i]));

// Puertos, puertos secos, plataformas y fábricas de verdad que piden mercancías por tren:
// [nombre, lon, lat, peso, trenes al día por sentido que llenaría, [destino natural, lon, lat]].
// Las fábricas van por su lugar, no por su marca. Pesos y necesidades son una escala del juego, no una estadística.
const CARGA = [
  ['el puerto de Algeciras', -5.4400, 36.1400, 10, 10, ['Zaragoza', -.99, 41.64]], ['el puerto de València', -.3260, 39.4470, 10, 12, ['Madrid', -3.55, 40.43]],
  ['el puerto de Barcelona', 2.1500, 41.3400, 9, 12, ['Zaragoza', -.99, 41.64]], ['el puerto de Bilbao', -3.0700, 43.3500, 6, 8, ['Madrid', -3.55, 40.43]],
  ['el puerto de Sagunto', -.2230, 39.6470, 4, 4, ['Teruel', -1.106, 40.345]], ['el puerto de Castelló', .0200, 39.9670, 4, 4, ['Tarragona', 1.21, 41.10]],
  ['el puerto de Tarragona', 1.2200, 41.0950, 5, 6, ['Lleida', .62, 41.62]], ['el puerto de Cartagena', -.9650, 37.5700, 5, 5, ['Madrid', -3.55, 40.43]],
  ['el puerto de Huelva', -6.8900, 37.1900, 5, 5, ['Mérida', -6.338, 38.916]], ['el puerto de Sevilla', -6.0050, 37.3300, 3, 4, ['Madrid', -3.55, 40.43]],
  ['el puerto de la Bahía de Cádiz', -6.2500, 36.5500, 2, 2, ['Córdoba', -4.85, 37.87]], ['el puerto de Málaga', -4.4150, 36.7080, 2, 2, ['Córdoba', -4.85, 37.87]],
  ['el puerto de Motril', -3.5170, 36.7200, 2, 2, ['Granada', -3.61, 37.19]], ['el puerto de Almería', -2.4750, 36.8300, 2, 2, ['Granada', -3.61, 37.19]],
  ['el puerto de Gijón', -5.6950, 43.5600, 6, 8, ['León', -5.55, 42.58]], ['el puerto de Avilés', -5.9200, 43.5750, 3, 4, ['León', -5.55, 42.58]],
  ['el puerto de Santander', -3.8100, 43.4400, 4, 5, ['Palencia', -4.53, 42.00]], ['el puerto de Pasaia', -1.9250, 43.3230, 2, 3, ['Vitoria', -2.73, 42.85]],
  ['el puerto de Vigo', -8.7300, 42.2350, 4, 4, ['Monforte', -7.51, 42.52]], ['el puerto de Marín', -8.6950, 42.4020, 2, 2, ['Monforte', -7.51, 42.52]],
  ['el puerto exterior de A Coruña', -8.5000, 43.3450, 3, 3, ['Monforte', -7.51, 42.52]], ['el puerto de Ferrol', -8.3300, 43.4630, 2, 2, ['Lugo', -7.55, 43.01]],
  ['la plataforma logística de Zaragoza', -.9900, 41.6400, 7, 8, ['Barcelona', 2.15, 41.34]], ['el puerto seco de Coslada', -3.5500, 40.4300, 7, 8, ['València', -.326, 39.447]],
  ['el puerto seco de Azuqueca', -3.2700, 40.5650, 3, 3, ['Barcelona', 2.15, 41.34]], ['la plataforma de Júndiz, en Vitoria', -2.7300, 42.8500, 4, 5, ['Bilbao', -3.07, 43.35]],
  ['la plataforma logística de Badajoz', -7.0100, 38.8900, 3, 3, ['Madrid', -3.55, 40.43]], ['el puerto seco de Antequera', -4.5200, 37.0700, 3, 3, ['Algeciras', -5.44, 36.14]],
  ['las naves de Illescas', -3.8400, 40.1300, 3, 3, ['Algeciras', -5.44, 36.14]], ['el nudo de Miranda de Ebro', -2.9470, 42.6860, 3, 4, ['Bilbao', -3.07, 43.35]],
  ['el nudo de Venta de Baños', -4.4930, 41.9190, 2, 4, ['Santander', -3.81, 43.44]], ['el nudo de Monforte', -7.5100, 42.5200, 2, 3, ['León', -5.55, 42.58]],
  ['la terminal de El Higuerón, en Córdoba', -4.8500, 37.8700, 2, 3, ['Algeciras', -5.44, 36.14]], ['la estación de Vadollano, en Linares', -3.5900, 38.1200, 2, 2, ['Madrid', -3.55, 40.43]],
  ['la fábrica de coches de Figueruelas', -1.1700, 41.7750, 4, 4, ['Barcelona', 2.15, 41.34]], ['la fábrica de coches de Martorell', 1.9150, 41.4950, 5, 5, ['el puerto de Barcelona', 2.15, 41.34]],
  ['la fábrica de coches de Almussafes', -.4000, 39.3150, 3, 4, ['el puerto de València', -.326, 39.447]], ['la fábrica de coches de Landaben, en Pamplona', -1.6900, 42.8100, 3, 3, ['Pasaia', -1.925, 43.323]],
  ['la fábrica de coches de Valladolid', -4.7400, 41.6150, 3, 3, ['Santander', -3.81, 43.44]], ['la fábrica de coches de Villamuriel, en Palencia', -4.5000, 41.9550, 3, 3, ['Santander', -3.81, 43.44]],
  ['la siderurgia de Veriña, en Gijón', -5.7350, 43.5450, 4, 5, ['Sagunto', -.223, 39.647]], ['el complejo petroquímico de Puertollano', -4.0500, 38.6700, 3, 3, ['Cartagena', -.965, 37.57]],
  ['la azulejera de Castelló, en Vila-real', -.1000, 39.9400, 2, 2, ['el puerto de Castelló', .02, 39.967]], ['la papelera de Zaragoza, en El Burgo', -.7600, 41.5800, 2, 2, ['el puerto de Barcelona', 2.15, 41.34]]
].map(([nombre, lon, lat, peso, trenes, [destino, dlon, dlat]], i) => ({ i, nombre, lon, lat, peso, trenes, destino, dlon, dlat }));

// ───────────────────────────────────────────────────────────── utilidades

const RAD = Math.PI / 180, KLON = 111.32, KLAT = 110.9;
const topar = (x, a, b) => x < a ? a : x > b ? b : x;
const num = (x, neutro) => typeof x === 'number' && Number.isFinite(x) ? x : neutro;
const redondo = (x, paso) => Math.round(x / paso) * paso;
/** Rampa suave de 0 a 1 entre a y b. */
const rampa = (x, a, b) => { const t = topar((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function km(lon1, lat1, lon2, lat2) {
  const dx = (lon2 - lon1) * KLON * Math.cos((lat1 + lat2) / 2 * RAD), dy = (lat2 - lat1) * KLAT;
  return Math.sqrt(dx * dx + dy * dy);
}

/** Territorio ferroviario al que pertenece un punto: 'P' (península) o la isla o ciudad autónoma. Entre ellos no hay vía. */
function sistemaDe(lon, lat) {
  if (lat < 30) {
    if (lon > -14) return lat > 28.78 ? 'LZ' : 'FV';
    if (lon > -14.7) return 'FV';
    if (lon > -15.95) return 'GC';
    if (lon > -16.98) return 'TF';
    if (lat > 28.4) return 'LP';
    return lat < 27.9 ? 'HI' : 'GO';
  }
  if (lat < 35.95) return lon < -4 ? 'CE' : 'ML';
  if (lon > 1.05 && lat < 40.2) return lon > 3.6 ? 'ME' : lon > 2 ? 'MA' : lat < 38.8 ? 'FO' : 'IB';
  return 'P';
}

// Resumen numérico de 53 bits para saber si dos fotos llevan la misma red.
class Firma {
  constructor() { this.a = 0x811c9dc5 | 0; this.b = 0x1b873593 | 0; }
  n(x) {
    x |= 0;
    this.a = Math.imul(this.a ^ x, 0x01000193); this.a ^= this.a >>> 15;
    this.b = Math.imul(this.b ^ x, 0x5bd1e995); this.b ^= this.b >>> 13;
  }
  t(s) { s = String(s ?? ''); for (let i = 0; i < s.length; i++) this.n(s.charCodeAt(i)); this.n(-7); }
  valor() { return (this.a >>> 0) * 2097152 + ((this.b >>> 0) & 0x1fffff); }
}

/** Memoria de los últimos cálculos: solo evita repetir cuentas. */
class Memoria {
  constructor(n) { this.n = n; this.m = new Map(); }
  dame(clave, hacer) {
    let v = this.m.get(clave);
    if (v === undefined) {
      v = hacer(); this.m.set(clave, v);
      if (this.m.size > this.n) this.m.delete(this.m.keys().next().value);
    }
    return v;
  }
}

const reloj = min => { const m = Math.max(1, Math.round(min)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : ''); };
const trenes = n => { const k = Math.max(1, Math.round(n)); return k === 1 ? '1 tren al día' : k + ' trenes al día'; };
const mayuscula = s => s ? s[0].toUpperCase() + s.slice(1) : s;
/** «a el puerto» → «al puerto». Los topónimos con artículo en mayúscula («a El Escorial») no se contraen. */
const a = s => s.startsWith('el ') ? 'al ' + s.slice(3) : 'a ' + s;
/** Nombre de una sola pieza para los textos: «Alacant/Alicante» → «Alicante», «Pamplona/Iruña» → «Pamplona». */
function nombreCorto(nombre, codigo) {
  const p = String(nombre ?? '').split('/');
  return mayuscula((p.length > 1 && /^(03|12|46)/.test(codigo) ? p[1] : p[0]).trim());
}

// ───────────────────────────────────────────────────────────── tiempos

/** Minutos de casa al andén (o del andén al destino) según los kilómetros en línea recta: a pie si está cerca, en coche o autobús si no. */
const alAnden = d => Math.min(4 + d * 13, 7 + d * 1.3 / (.55 + .6 * (1 - Math.exp(-d / 15))));
/** Lo mismo dentro de una ciudad grande, en metro o autobús. */
const urbano = d => 3 + 2.6 * d;
/** Minutos en coche, puerta a puerta. Los últimos kilómetros de una gran ciudad se pagan en atascos. */
const enCoche = (d, area) => (8 + d * 1.25 / (.7 + 1 * (1 - Math.exp(-d / 60)))) * (1 + .35 * Math.min(1, area / 3000) * Math.exp(-d / 40));
/** Lo que se tarda sin tren, en autocar de línea. */
const enAutocar = coche => coche * 1.35 + 35;

/**
 * Espera media equivalente, en minutos, con n trenes al día por sentido (jornada de 16 h). Hasta un tren cada media hora
 * se llega sin mirar el reloj y se espera medio intervalo; con menos, se mira el horario, pero hay que amoldarse a él.
 */
function espera(n) {
  const h = 960 / Math.max(n, .25);
  return h <= 30 ? h / 2 : Math.min(15 + (h - 30) * .16, 240);
}
const TRANSBORDO = 8;    // minutos que «cuesta» cambiar de tren, además de esperar al siguiente
const RONDAS = 3;        // hasta tres trenes seguidos: dos transbordos

// Cada producto: velocidad comercial si no hay minutos, radio en km al que atrae viajeros y clase.
const PRODUCTO = {
  AVE: { v: 190, r: 45, clase: 'ld' }, AVLO: { v: 190, r: 45, clase: 'ld' }, Alvia: { v: 125, r: 38, clase: 'ld' }, Intercity: { v: 110, r: 32, clase: 'ld' },
  Avant: { v: 160, r: 32, clase: 'md' }, Regional: { v: 75, r: 20, clase: 'md' }, 'Cercanías': { v: 45, r: 9, clase: 'cer' }, 'Mercancías': { v: 60, r: 0, clase: 'mer' }
};
const sinTilde = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const ALIAS = { ave: 'AVE', avlo: 'AVLO', alvia: 'Alvia', intercity: 'Intercity', avant: 'Avant', regional: 'Regional', cercanias: 'Cercanías',
  rodalies: 'Cercanías', mercancias: 'Mercancías', 'media distancia': 'Regional', 'larga distancia': 'Intercity', euromed: 'Intercity', 'tren hotel': 'Intercity' };
const productoDe = s => ALIAS[sinTilde(s.producto)] ?? 'Regional';

// ───────────────────────────────────────────────────────────── núcleos

/**
 * Crecimiento propio, en % anual real, si el tren no existiera: tamaño + provincia + corona metropolitana.
 * Los números salen de un ajuste por mínimos cuadrados sobre unos 4.600 municipios peninsulares del INE (población de
 * 2011 y de 2021, con la red real de viajeros puesta en `efecto`), redondeados a mano y recortados a −1,5 %. Se acerca a
 * la media de cada tamaño, pero de pueblo a pueblo hay mucho más que esto: explica una sexta parte de las diferencias.
 */
const TAMANO = [[2, -2], [2.6, -1.25], [3, -.95], [3.5, -.62], [4, -.42], [4.7, -.42], [5.5, -.55], [6.6, -.55]];   // log10 de habitantes → %
function vegetativo(pob, prov, corona) {
  const l = topar(Math.log10(pob), 2, 6.6);
  let k = 1; while (l > TAMANO[k][0]) k++;
  const [x0, y0] = TAMANO[k - 1], [x1, y1] = TAMANO[k];
  return topar(.63 * (PROVINCIA[prov] ?? -.2) + y0 + (y1 - y0) * (l - x0) / (x1 - x0) + .68 * corona, -1.5, .8);
}

/** Núcleos que el IGN llama por el nombre de un barrio y todo el mundo por el del municipio. */
const DE_SIEMPRE = { 28123: 'Rivas-Vaciamadrid', 28047: 'Collado Villalba', 28015: 'Arroyomolinos', 29070: 'Las Lagunas de Mijas', 48044: 'Getxo',
  48015: 'Basauri', 48036: 'Galdakao', 48902: 'Erandio', 48085: 'Sopela', 48029: 'Etxebarri', 32009: 'O Barco de Valdeorras', 15005: 'Arteixo',
  '08041': 'Canovelles', '08159': 'Parets del Vallès', '08086': 'Les Franqueses del Vallès', '03113': 'Ciudad Quesada', 33033: 'Pola de Lena' };

const nucleosPorLista = new WeakMap(), nucleosPorFirma = new Memoria(3);
const VACIO = [];
/** Prepara una vez la lista de núcleos: orden, celdas, destinos que le importan a cada uno y crecimiento propio. */
function prepararNucleos(filas) {
  if (!Array.isArray(filas)) filas = VACIO;
  let n = nucleosPorLista.get(filas);
  if (n) return n;
  // Primero se descartan las aldeas: con el nomenclátor entero, tres de cada cuatro filas.
  const vale = r => Array.isArray(r) && Number.isFinite(r[1]) && Number.isFinite(r[2]) && r[3] > 0;
  let l = filas.filter(vale);
  if (l.length > MAX_NUCLEOS) l = l.filter(r => r[3] >= MIN_HABITANTES);
  l = l.map(r => ({ r, c: codigoDe(r) }));
  const f = new Firma(); f.n(l.length);
  for (const { r, c } of l) { f.n(r[1] * 1e6); f.n(r[2] * 1e6); f.n(r[3]); f.t(c); f.t(r[0]); }
  n = nucleosPorFirma.dame(f.valor(), () => montarNucleos(l));
  nucleosPorLista.set(filas, n);
  return n;
}
// En el nomenclátor real la quinta columna es la altitud y la sexta el código; el contrato admite que falte la altitud.
const codigoDe = r => String(typeof r[5] === 'string' ? r[5] : typeof r[4] === 'string' ? r[4] : r[5] ?? r[4] ?? r[0]);
const DEST = 4;          // destinos por núcleo, como mucho

function montarNucleos(l) {
  // De mayor a menor: si otra versión del juego pasa una lista más corta por abajo, los índices guardados siguen valiendo.
  l.sort((p, q) => q.r[3] - p.r[3] || (p.c < q.c ? -1 : p.c > q.c ? 1 : 0));
  const vistos = new Set(); l = l.filter(x => !vistos.has(x.c) && vistos.add(x.c));
  if (l.length > MAX_NUCLEOS) l.length = MAX_NUCLEOS;
  const n = l.length;
  const N = { n, codigo: new Array(n), nombre: new Array(n), lon: new Float64Array(n), lat: new Float64Array(n), pob: new Float64Array(n),
    prov: new Array(n), sistema: new Array(n), dest: new Int16Array(n * DEST).fill(-1), peso: new Float32Array(n * DEST), coche: new Float32Array(n * DEST), recta: new Float32Array(n * DEST),
    capital: new Int16Array(n).fill(-1), metro: new Int16Array(n).fill(-1), corona: new Float32Array(n), propio: new Int16Array(n).fill(-1),
    veg: new Float64Array(n), efecto: new Float32Array(n), alcance: new Float32Array(n), celda: new Map(), vecinos: new Map(), huellas: new Map(), indice: null };
  const mayor = new Set();
  for (let i = 0; i < n; i++) {
    const { r, c } = l[i], lon = r[1], lat = r[2], pob = r[3];
    N.codigo[i] = c; N.nombre[i] = !mayor.has(c.slice(0, 5)) && DE_SIEMPRE[c.slice(0, 5)] || String(r[0] ?? ''); mayor.add(c.slice(0, 5)); N.lon[i] = lon; N.lat[i] = lat; N.pob[i] = pob;
    const s = N.sistema[i] = sistemaDe(lon, lat);
    const k = Math.floor(lon * 10) * 10000 + Math.floor(lat * 10);
    const cel = N.celda.get(k); if (cel) cel.push(i); else N.celda.set(k, [i]);
    // Distancias a los destinos de su territorio.
    let cap = CAPITAL.get(/^\d{5}/.test(c) ? c.slice(0, 2) : '') ?? -1, dProxima = 1e9, proxima = -1, propio = -1;
    let grande = -1, tiron = 0, dMadrid = 1e9, metro = -1, dentro = 1;
    const urbe = pob > 150000, kx = KLON * Math.cos(lat * RAD);
    for (const d of DESTINOS) {
      if (d.sistema !== s) continue;
      const dx = (d.lon - lon) * kx, dy = (d.lat - lat) * KLAT, D = Math.sqrt(dx * dx + dy * dy);
      if (d.capitalDe && D < dProxima) { dProxima = D; proxima = d.i; }
      if (D < 3.5 && pob > 5000) propio = d.i;
      if (d.grande) {
        if (d.i === MADRID) dMadrid = D;
        else if (D > 3.5) { const t = (urbe ? d.area : Math.sqrt(d.area)) / Math.max(D, 8); if (t > tiron) { tiron = t; grande = d.i; } }
      }
      if (d.corona && D / d.corona < dentro && D > 3.5) { dentro = D / d.corona; metro = d.i; }
    }
    if (cap < 0 || DESTINOS[cap].sistema !== s) cap = proxima;
    if (grande >= 0 && propio !== MADRID && dMadrid < .8 * km(lon, lat, DESTINOS[grande].lon, DESTINOS[grande].lat)) grande = MADRID;
    N.prov[i] = cap >= 0 ? DESTINOS[cap].capitalDe : ''; N.capital[i] = cap; N.metro[i] = metro; N.propio[i] = propio;
    N.corona[i] = metro >= 0 || propio >= 0 && DESTINOS[propio].corona ? 1 - Math.pow(metro >= 0 ? dentro : 0, 3) : 0;
    // A quién mira este pueblo y cuánto: su capital, la gran ciudad que más tira de él y Madrid.
    const mira = new Map(), suma = (d, p) => { if (d >= 0 && d !== propio) mira.set(d, (mira.get(d) ?? 0) + p); };
    if (s !== 'P') suma(cap, 1);
    else if (propio === MADRID) { suma(1, .34); suma(2, .33); suma(3, .33); }
    else if (propio >= 0 && propio === cap) { suma(grande, .5); suma(MADRID, .5); }
    else { suma(cap, .45); suma(grande, .3); suma(MADRID, .25); if (metro >= 0 && !mira.has(metro)) suma(metro, .3); }
    let j = 0, total = 0;
    for (const p of mira.values()) total += p;
    for (const [d, p] of mira) {
      if (j === DEST) break;
      N.dest[i * DEST + j] = d; N.peso[i * DEST + j] = p / total;
      const D = N.recta[i * DEST + j] = km(lon, lat, DESTINOS[d].lon, DESTINOS[d].lat);
      N.coche[i * DEST + j] = enCoche(D, DESTINOS[d].area); j++;
    }
    N.veg[i] = vegetativo(pob, N.prov[i], s === 'P' ? N.corona[i] : .7);
    // Cuánto puede hacer el tren por él: mucho por una cabecera de comarca, poco por una aldea y casi nada por una gran ciudad.
    const lg = Math.log10(pob);
    N.alcance[i] = topar(.8 + .14 * (lg - 2.4), .75, 1.35);        // un pueblo grande tiene autobuses y taxis hasta la estación; una aldea, no
    const t = lg < 3 ? .7 + .3 * topar((lg - 2) / 1, 0, 1) : lg < 4.4 ? 1 : Math.max(.12, 1 - .46 * (lg - 4.4));
    N.efecto[i] = EFECTO_MAX * t * (1 - .62 * N.corona[i]);
  }
  return N;
}

// ───────────────────────────────────────────────────────────── red

const redes = new Memoria(4);
/** Lee la foto y devuelve la red de viajeros con los tiempos a cada destino. Misma red, mismo objeto. */
function leerRed(foto) {
  const est = Array.isArray(foto?.estaciones) ? foto.estaciones : VACIO, ser = Array.isArray(foto?.servicios) ? foto.servicios : VACIO;
  const donde = new Map();
  est.forEach(e => { if (e && Number.isFinite(e.lon) && Number.isFinite(e.lat) && !donde.has(e.id)) donde.set(e.id, e); });
  // Solo entra en la firma lo que cambia el resultado, y redondeado igual que en el cálculo.
  const f = new Firma(), g = new Firma(), usados = [], ids = new Map(), estaciones = [];
  const indice = id => {
    let k = ids.get(id);
    if (k === undefined) {
      const e = donde.get(id); if (!e) return -1;
      k = estaciones.length; ids.set(id, k); estaciones.push(e); f.t(id); f.t(e.nombre); f.n(e.lon * 1e6); f.n(e.lat * 1e6);
    }
    return k;
  };
  for (const s of ser) {
    if (!s || !Array.isArray(s.paradas)) continue;
    const n = num(s.trenesDia, 4), producto = productoDe(s);
    if (!(n > 0) || producto === 'Mercancías') continue;
    const p = [], m = [];
    let ok = Array.isArray(s.minutos) && s.minutos.length === s.paradas.length;
    for (let i = 0; i < s.paradas.length; i++) {
      const k = indice(s.paradas[i]);
      if (k < 0 || k === p[p.length - 1]) continue;
      const t = ok ? s.minutos[i] : 0;
      if (!Number.isFinite(t) || m.length && ok && t <= m[m.length - 1] - 1e-9) ok = false;
      p.push(k); m.push(t);
    }
    if (p.length < 2) continue;
    if (!ok) {                                     // sin minutos fiables: a la velocidad comercial de su producto
      m[0] = 0;
      for (let i = 1; i < p.length; i++) {
        const A = estaciones[p[i - 1]], B = estaciones[p[i]];
        m[i] = m[i - 1] + 2 + km(A.lon, A.lat, B.lon, B.lat) * 1.2 / PRODUCTO[producto].v * 60;
      }
    }
    const punt = redondo(topar(num(s.puntualidad, num(foto.puntualidad, 85)), 0, 100), 5), ocup = redondo(topar(num(s.ocupacion, .6), 0, 1.5), .05);
    // En un tren lleno hasta la puerta no cabe todo el mundo: por encima del 95 % se pierden plazas útiles.
    const utiles = Math.round(n * (1 - topar((ocup - .95) * 1.5, 0, .5)) * 100) / 100;
    f.t(producto); f.n(utiles * 100); g.n(punt); for (let i = 0; i < p.length; i++) { f.n(p[i]); f.n(m[i] * 1000); } f.n(-9);
    usados.push({ p, m, n: utiles, producto, punt });
  }
  // El trazado y los horarios cambian poco; la puntualidad, cada mes. Por eso van aparte: lo caro solo se calcula al cambiar la red.
  const base = redes.dame(f.valor(), () => tenderRed(estaciones, usados));
  return base.variantes.dame(g.valor(), () => {
    const suma = new Float64Array(base.S), retraso = new Float32Array(base.S);
    for (const s of usados) for (const k of s.p) suma[k] += s.n * (100 - s.punt);
    for (let k = 0; k < base.S; k++) retraso[k] = suma[k] / base.diarios[k] * .3;     // un 90 % de puntualidad se paga con 3 minutos de colchón; un 60 %, con 12
    return { ...base, retraso, porNucleos: new WeakMap(), barras: new Map() };
  });
}

const distancias = new Map();
/** Kilómetros de un punto a cada destino (se guardan: ni las estaciones ni las ciudades se mueven). */
function aDestinos(lon, lat) {
  const clave = lon + '/' + lat; let v = distancias.get(clave);
  if (!v) {
    v = new Float32Array(ND); for (const d of DESTINOS) v[d.i] = km(lon, lat, d.lon, d.lat);
    if (distancias.size > 6000) distancias.clear();
    distancias.set(clave, v);
  }
  return v;
}

function tenderRed(est, ser) {
  const S = est.length;
  const lon = new Float64Array(S), lat = new Float64Array(S), radio = new Float32Array(S), diarios = new Float32Array(S), clase = new Uint8Array(S);
  est.forEach((e, i) => { lon[i] = e.lon; lat[i] = e.lat; });
  for (const s of ser) {
    const P = PRODUCTO[s.producto];
    for (const k of s.p) { radio[k] = Math.max(radio[k], P.r); diarios[k] += s.n; clase[k] |= P.clase === 'ld' ? 4 : P.clase === 'md' ? 2 : 1; }
  }
  // Qué estaciones sirven a cada destino: hasta 8 km del centro, o 16 si es una estación de alta velocidad a las afueras.
  const tramos = est.map(e => aDestinos(e.lon, e.lat)), sirve = Array.from({ length: S }, () => []), activos = [], columna = new Int16Array(ND).fill(-1), puertas = [];
  for (const d of DESTINOS) {
    const l = [];
    for (let i = 0; i < S; i++) {
      const D = tramos[i][d.i];
      if (D <= 8 || D <= 16 && radio[i] >= 32) l.push([i, D]);
    }
    if (!l.length) continue;
    columna[d.i] = activos.length; activos.push(d.i);
    puertas.push(l.map(([i, D]) => [i, urbano(D)]));
    for (const [i, D] of l) sirve[i].push([d.i, D]);
  }
  const A = activos.length, INF = 9999, T = new Float64Array(S * A).fill(INF);
  // Trenes al día entre paradas vecinas: quien viaja de una a otra coge el primero que pase, sea de la línea que sea.
  const par = new Map();
  for (const s of ser) for (let i = 1; i < s.p.length; i++) {
    const x = s.p[i - 1], y = s.p[i], k = x < y ? x * 65536 + y : y * 65536 + x;
    par.set(k, (par.get(k) ?? 0) + s.n);
  }
  for (const s of ser) {
    const L = s.p.length; s.ida = new Float32Array(L); s.vuelta = new Float32Array(L);
    for (let i = 1; i < L; i++) {
      const x = s.p[i - 1], y = s.p[i], junto = par.get(x < y ? x * 65536 + y : y * 65536 + x);
      const c = espera(s.n + .6 * (junto - s.n)) + TRANSBORDO;
      s.ida[i - 1] = c; s.vuelta[i] = c;
    }
  }
  // Transbordos a pie entre estaciones vecinas (la vieja y la del AVE, la de vía ancha y la estrecha).
  const orden = Array.from({ length: S }, (_, i) => i).sort((p, q) => lat[p] - lat[q]), aPie = [];
  for (let u = 0; u < S; u++) for (let v = u + 1; v < S && lat[orden[v]] - lat[orden[u]] < .011; v++) {
    const D = km(lon[orden[u]], lat[orden[u]], lon[orden[v]], lat[orden[v]]);
    if (D < 1.1) aPie.push([orden[u], orden[v], 3 + 13 * D]);
  }
  // Tiempos mínimos desde cada destino a cada estación, por rondas: cada una añade un tren más. Es un Dijkstra acotado
  // que avanza por servicios enteros y con todos los destinos a la vez; ida y vuelta duran lo mismo, así que vale para los dos sentidos.
  for (let a = 0; a < A; a++) for (const [i, t] of puertas[a]) T[i * A + a] = Math.min(T[i * A + a], t - TRANSBORDO);
  let tocada = new Uint8Array(S).fill(1);
  const abordo = new Float64Array(A), paso = new Float64Array(A);
  const recorrer = (s, dir, nueva) => {
    const L = s.p.length, coste = dir > 0 ? s.ida : s.vuelta;
    abordo.fill(INF);
    for (let q = 0, i = dir > 0 ? 0 : L - 1; q < L; q++, i += dir) {
      const o = s.p[i] * A, dt = q ? Math.abs(s.m[i] - s.m[i - dir]) : 0, c = coste[i];
      let mejora = 0;
      for (let a = 0; a < A; a++) {
        const v = abordo[a] + dt, t = T[o + a], e = t + c;
        abordo[a] = v < e ? v : e;
        if (v < t) { mejora = t - v > mejora ? t - v : mejora; T[o + a] = v; }
      }
      if (mejora > 1) nueva[s.p[i]] = 1;                    // por menos de un minuto no se vuelve a mirar
    }
  };
  for (let ronda = 0; ronda < RONDAS; ronda++) {
    const nueva = new Uint8Array(S);
    for (const s of ser) {
      let hay = false;
      for (const k of s.p) if (tocada[k]) { hay = true; break; }
      if (!hay) continue;
      recorrer(s, 1, nueva); recorrer(s, -1, nueva);
    }
    if (ronda === RONDAS - 1) break;
    for (const [x, y, t] of aPie) for (let a = 0; a < A; a++) {
      const p = T[x * A + a], q = T[y * A + a];
      if (p + t < q) { T[y * A + a] = p + t; nueva[y] = 1; } else if (q + t < p) { T[x * A + a] = q + t; nueva[x] = 1; }
    }
    // Cruzar una ciudad de una estación a otra en metro o autobús.
    for (let c = 0; c < A; c++) {
      if (puertas[c].length < 2) continue;
      paso.fill(INF);
      for (const [i, t] of puertas[c]) for (let a = 0; a < A; a++) paso[a] = Math.min(paso[a], T[i * A + a] + t);
      for (const [i, t] of puertas[c]) for (let a = 0; a < A; a++) if (paso[a] + t < T[i * A + a]) { T[i * A + a] = paso[a] + t; nueva[i] = 1; }
    }
    tocada = nueva;
  }
  // Trenes directos al día de cada estación a cada destino, y entre destinos.
  const directos = new Float32Array(S * A), entre = new Float32Array(ND * ND), viaje = new Float32Array(ND * ND).fill(INF);
  const pos = new Int32Array(ND), lista = [];
  for (const s of ser) {
    lista.length = 0;
    for (let i = 0; i < s.p.length; i++) for (const [d, D] of sirve[s.p[i]]) {
      const v = lista.find(x => x.d === d);
      if (!v) lista.push({ d, D, i }); else if (D < v.D) { v.D = D; v.i = i; }
    }
    for (const u of lista) {
      const a = columna[u.d]; pos[u.d] = u.i;
      for (let i = 0; i < s.p.length; i++) if (s.p.indexOf(s.p[i]) === i) directos[s.p[i] * A + a] += s.n;
      for (const v of lista) if (u.d !== v.d && u.i !== v.i) {
        const k = u.d * ND + v.d; entre[k] += s.n; viaje[k] = Math.min(viaje[k], Math.abs(s.m[u.i] - s.m[v.i]));
      }
    }
  }
  const sistemas = new Set(); for (let i = 0; i < S; i++) sistemas.add(sistemaDe(lon[i], lat[i]));
  return { S, A, est, lon, lat, radio, diarios, clase, columna, T, tramos, directos, entre, viaje, puertas, sistemas, INF, variantes: new Memoria(3) };
}

/** Tiempo puerta a puerta entre los centros de dos destinos (INF si no hay forma). */
function entreCiudades(R, a, b) {
  const c = R.columna[b], p = R.columna[a];
  if (c < 0 || p < 0) return R.INF;
  let t = R.INF;
  for (const [i, u] of R.puertas[p]) t = Math.min(t, u + R.T[i * R.A + c] + R.retraso[i]);
  return t;
}

// ───────────────────────────────────────────────────────────── accesibilidad de cada núcleo

/** Nota de 0 a 1 de un viaje: sobre todo, cómo compara con el coche; en parte, lo que se tarda. */
const nota = (tren, coche) => { const r = tren / coche / 1.6, u = tren / 150; return .7 / (1 + r * r * r * r) + .3 * Math.exp(-u * Math.sqrt(u)); };

/** Pueblos al alcance de una estación, por celdas de una décima de grado. Se guarda: las estaciones no se mueven. */
function vecindario(N, lo, la, r0) {
  const clave = lo + '/' + la + '/' + r0;
  let v = N.vecinos.get(clave);
  if (v) return v;
  const quien = [], a = [], ta = [], pena = [];
  const r1 = r0 * 1.35, kx = KLON * Math.cos(la * RAD);
  const x0 = Math.floor((lo - r1 / kx) * 10), x1 = Math.floor((lo + r1 / kx) * 10), y0 = Math.floor((la - r1 / KLAT) * 10), y1 = Math.floor((la + r1 / KLAT) * 10);
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
    const celda = N.celda.get(x * 10000 + y);
    if (!celda) continue;
    for (const i of celda) {
      const dx = (N.lon[i] - lo) * kx, dy = (N.lat[i] - la) * KLAT, d = Math.sqrt(dx * dx + dy * dy);
      if (d > r0 * N.alcance[i]) continue;
      const w = alAnden(d);
      quien.push(i); a.push(d); ta.push(w); pena.push(Math.max(0, w - 12) * .8);   // conducir hasta un andén lejano cansa más que ir sentado en el tren
    }
  }
  v = { quien: Int32Array.from(quien), a: Float32Array.from(a), ta: Float32Array.from(ta), pena: Float32Array.from(pena) };
  if (N.vecinos.size > 6000) N.vecinos.clear();
  N.vecinos.set(clave, v);
  return v;
}

function medir(R, N) {
  let M = R.porNucleos.get(N);
  if (M) return M;
  const n = N.n, A = R.A;
  M = { t: new Float32Array(n * DEST).fill(R.INF), pena: new Float32Array(n * DEST), por: new Int32Array(n * DEST).fill(-1), directos: new Float32Array(n * DEST),
    acceso: new Float32Array(n), util: new Uint8Array(n), diarios: new Float32Array(n), cerca: new Float32Array(n).fill(999), cercana: new Int32Array(n).fill(-1) };
  // Cada estación con servicio reparte lo suyo entre los pueblos de su radio.
  const { t: Mt, por, pena: Mpena, directos, diarios, util, cerca, cercana } = M, { dest, recta } = N, { T, columna, INF } = R;
  for (let s = 0; s < R.S; s++) {
    const { quien, a, ta, pena } = vecindario(N, R.lon[s], R.lat[s], R.radio[s]), dia = R.diarios[s], tarde = R.retraso[s], o = s * A, tramos = R.tramos[s];
    for (let q = 0; q < quien.length; q++) {
      const i = quien[q], w = ta[q], p = pena[q];
      if (a[q] < cerca[i]) { cerca[i] = a[q]; cercana[i] = s; }
      if (w <= 30) { if (dia > diarios[i]) diarios[i] = dia; if (dia >= 4) util[i] = 1; }
      for (let j = i * DEST, z = j + DEST; j < z; j++) {
        const d = dest[j]; if (d < 0) break;
        const c = columna[d]; if (c < 0) continue;
        // El tren tiene que hacer una parte de verdad del camino: ir en coche hasta la estación de destino no es ir en tren.
        if (tramos[d] < .4 * recta[j]) continue;
        const t = w + p + tarde + T[o + c];
        if (t < Mt[j]) { Mt[j] = t; por[j] = s; Mpena[j] = p; }
        if (w <= 24 && R.directos[o + c] > directos[j]) directos[j] = R.directos[o + c];
      }
    }
  }
  for (let i = 0; i < n; i++) {
    let v = 0;
    for (let j = i * DEST, z = j + DEST; j < z && N.dest[j] >= 0; j++) if (M.t[j] < 900) v += N.peso[j] * nota(M.t[j], N.coche[j]);
    M.acceso[i] = Math.min(100, 100 * v);
    if (M.acceso[i] < 12) M.util[i] = 0;                 // un andén del que no se llega a ningún sitio no es un servicio
  }
  R.porNucleos.set(N, M);
  return M;
}

/** Accesibilidad por tren de cada núcleo. Devuelve un Map por código. */
export function accesibilidad(foto) {
  const N = prepararNucleos(foto?.pueblos), R = leerRed(foto), M = medir(R, N), r = new Map();
  for (let i = 0; i < N.n; i++) {
    const minutos = [];
    for (let j = i * DEST, z = j + DEST; j < z && N.dest[j] >= 0; j++)
      minutos.push({ destino: DESTINOS[N.dest[j]].nombre, tren: M.t[j] < 900 ? Math.round(M.t[j] - M.pena[j]) : null, coche: Math.round(N.coche[j]), trenesDia: Math.round(M.directos[j]) });
    r.set(N.codigo[i], { acceso: Math.round(M.acceso[i]), minutos, trenesDia: Math.round(M.diarios[i]),
      estacion: M.cercana[i] < 0 ? null : R.est[M.cercana[i]].id, util: !!M.util[i] });
  }
  return r;
}

/** Por qué un pueblo está como está: tiempos en tren y en coche y una frase para su ficha. */
export function porque(foto, codigo) {
  const N = prepararNucleos(foto?.pueblos), i = indiceDe(N, codigo);
  if (i < 0) return { nombre: '', acceso: 0, texto: '', destinos: [] };
  const R = leerRed(foto), M = medir(R, N), nombre = nombreCorto(N.nombre[i], N.codigo[i]), destinos = [];
  for (let j = i * DEST, z = j + DEST; j < z && N.dest[j] >= 0; j++) {
    const d = DESTINOS[N.dest[j]], hay = M.t[j] < 900;
    destinos.push({ destino: d.nombre, lugar: [d.lon, d.lat], tren: hay ? Math.round(M.t[j] - M.pena[j]) : null, coche: Math.round(N.coche[j]),
      trenesDia: Math.round(M.directos[j]), estacion: hay ? nombreEstacion(R, M.por[j]) : null });
  }
  const c = destinos[0];
  let texto;
  if (!c) texto = `${nombre} no tiene a dónde ir en tren.`;
  else if (M.cercana[i] < 0) texto = `Por ${nombre} no pasa ningún tren. ${mayuscula(c.destino)} está a ${reloj(c.coche)} en coche.`;
  else if (c.tren === null) texto = `Desde ${nombre} no se llega a ${c.destino} en tren.`;
  else {
    texto = `De ${nombre} a ${c.destino}, puerta a puerta: ${reloj(c.tren)} en tren y ${reloj(c.coche)} en coche. `;
    texto += c.tren <= c.coche * 1.1 ? 'El tren gana.'
      : c.trenesDia < 1 ? 'Hay que hacer transbordo.'
      : c.trenesDia < 6 ? `Solo hay ${trenes(c.trenesDia)}: se pierde más esperando que viajando.`
      : M.cerca[i] > 5 ? `La estación queda a ${Math.round(M.cerca[i])} km.` : 'Falta velocidad.';
  }
  return { nombre, acceso: Math.round(M.acceso[i]), texto, destinos };
}
const nombreEstacion = (R, s) => s < 0 ? null : String(R.est[s].nombre ?? R.est[s].id);
function indiceDe(N, codigo) {
  if (!N.indice) { N.indice = new Map(); for (let i = N.n - 1; i >= 0; i--) { N.indice.set(N.codigo[i].slice(0, 5), i); } for (let i = 0; i < N.n; i++) N.indice.set(N.codigo[i], i); }
  return N.indice.get(String(codigo)) ?? -1;
}
/** Ficha de un pueblo por código de núcleo o de municipio (en ese caso, su núcleo mayor). */
export function buscarPueblo(p, codigo) {
  const l = p?.pueblos; if (!l) return undefined;
  const c = String(codigo), directo = l.get(c);
  if (directo || c.length !== 5) return directo;
  for (const [k, v] of l) if (k.startsWith(c)) return v;   // van de mayor a menor
  return undefined;
}

// ───────────────────────────────────────────────────────────── estado guardado
//
// estado.pulso = { v:1, desde:'2026-03', mes:'2026-08', marcas:[[256,…],…], quien:'…', datos:'…' }
// Solo se guardan los núcleos que se separan de lo que harían sin tren. `quien` es un mapa de bits (seis núcleos por letra)
// y `datos` lleva cuatro letras por núcleo guardado, 24 bits: ganancia acumulada (14), empuje actual (7) y tres banderas
// (con tren, crece, crecía al empezar). El orden es el de la lista, de mayor a menor población; `marcas` comprueba que la
// lista sigue siendo la misma, al menos hasta cierto punto.

const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const VALOR = new Int8Array(128).fill(-1); for (let i = 0; i < 64; i++) VALOR[LETRAS.charCodeAt(i)] = i;
const XQ = 1.3 / 16383, RQ = 3 / 127;                 // paso de la ganancia (logaritmo) y del empuje (% anual)
const CON_TREN = 1, CRECE = 2, CRECIA = 4;

function leerEstado(e, N) {
  const X = new Uint16Array(N.n), R = new Uint8Array(N.n), B = new Uint8Array(N.n);
  for (let i = 0; i < N.n; i++) B[i] = N.veg[i] >= 0 ? CRECE | CRECIA : 0;
  if (!e || e.v !== 1 || typeof e.quien !== 'string' || typeof e.datos !== 'string' || !Array.isArray(e.marcas)) return { X, R, B, valido: 0 };
  let valido = 0;
  for (const x of e.marcas) if (Array.isArray(x) && x[0] > valido && x[0] <= N.n && huellaHasta(N, x[0]) === x[1]) valido = x[0];
  const letra = (t, k) => { const c = t.charCodeAt(k); return c < 128 ? VALOR[c] : -1; };
  for (let i = 0, p = 0; i < e.quien.length * 6; i++) {
    const fila = letra(e.quien, Math.floor(i / 6));
    if (fila < 0) break;
    if (!(fila >> i % 6 & 1)) continue;
    const w = letra(e.datos, p) << 18 | letra(e.datos, p + 1) << 12 | letra(e.datos, p + 2) << 6 | letra(e.datos, p + 3);
    p += 4;
    if (i >= valido || w < 0) { valido = Math.min(valido, i); break; }
    X[i] = w >>> 10; R[i] = w >>> 3 & 127; B[i] ^= w & 7;
  }
  return { X, R, B, valido };
}

function guardarEstado(N, G) {
  const { X, R, B } = G, quien = new Uint8Array(Math.ceil(N.n / 6)), t = [];
  for (let i = 0; i < N.n; i++) {
    const b = B[i] ^ (N.veg[i] >= 0 ? CRECE | CRECIA : 0);
    if (!X[i] && !R[i] && !b) continue;
    quien[Math.floor(i / 6)] |= 1 << i % 6;
    const w = X[i] * 1024 + R[i] * 8 + b;
    t.push(LETRAS[w >>> 18], LETRAS[w >>> 12 & 63], LETRAS[w >>> 6 & 63], LETRAS[w & 63]);
  }
  return { quien: Array.from(quien, k => LETRAS[k]).join('').replace(/A+$/, ''), datos: t.join('') };
}
/** Huella de los n primeros códigos de la lista. */
function huellaHasta(N, n) {
  let h = N.huellas.get(n);
  if (h === undefined) { const f = new Firma(); for (let i = 0; i < n; i++) f.t(N.codigo[i]); N.huellas.set(n, h = f.valor()); }
  return h;
}

const indiceMes = f => { const m = /^(\d{4})-(\d{2})/.exec(String(f ?? '')); return m ? +m[1] * 12 + +m[2] - 1 : null; };
const textoMes = k => String(Math.floor(k / 12)).padStart(4, '0') + '-' + String(k % 12 + 1).padStart(2, '0');

// ───────────────────────────────────────────────────────────── población mes a mes

const TOPE = Math.log(1 + TECHO);
/**
 * Camino de un pueblo sin tren tras m meses: `ido` es la parte ya recorrida (0-1). El logaritmo de su población sobre la
 * de partida es ±L·ido, y su ritmo de ahora, el propio por (1 − ido). A los pueblos que menguan se les frena igual el
 * tren que el declive: así, sin tocar nada, ninguno cambia de signo solo porque pasen los años.
 */
const largo = v => v < 0 ? -SUELO : TOPE;
const ido = (v, m) => 1 - Math.exp(-Math.abs(v) * RITMO / 1200 * m / (v < 0 ? SUELO : TOPE));

/**
 * Un mes (o los que hayan pasado) en la vida de los pueblos. `estado` es el objeto guardado completo; aquí solo se toca
 * estado.pulso. La primera foto fija el punto de partida: nadie crece ni cae de golpe por empezar a mirar.
 */
export function pulso(estado, foto) {
  estado = estado && typeof estado === 'object' ? estado : {};
  foto = foto && typeof foto === 'object' ? foto : {};
  const N = prepararNucleos(foto.pueblos), R = leerRed(foto), M = medir(R, N), n = N.n;
  const g = estado.pulso && typeof estado.pulso === 'object' && estado.pulso.v === 1 ? estado.pulso : null;
  const desde0 = indiceMes(g?.desde), antes0 = indiceMes(g?.mes);
  const hoy = indiceMes(foto.fecha) ?? antes0 ?? indiceMes(estado.fecha) ?? 2022 * 12;
  const desde = desde0 ?? hoy, antes = Math.max(antes0 ?? hoy, desde), meses = topar(hoy - antes, 0, 1200), m = Math.max(antes, hoy) - desde;
  const G = leerEstado(g, N), { X, R: E, B, valido } = G;

  const pueblos = new Map(), hitos = [];
  let salvados = 0, perdidos = 0, crecen = 0, menguan = 0, habitantes = 0, territorio = 0, cubierta = 0, sumaT = 0, pesoT = 0;
  for (let i = 0; i < n; i++) {
    const v = N.veg[i], efecto = N.efecto[i], ac = M.acceso[i], meta = efecto * rampa(ac, 15, 76) / RQ, nuevo = i >= valido;
    let x = X[i], r = E[i], b = B[i];
    // Lo que se guarda va a saltos; el resto se reparte con una trama fija para que redondear cada mes no frene a nadie.
    const trama = i * .6180339887;
    if (nuevo) r = Math.round(meta);
    const L = largo(v), capaz = Math.max(.3 * efecto, .05);
    for (let k = 1; k <= meses && !nuevo; k++) {
      const t = (trama + (antes - desde + k) * .7548776662) % 1;
      r = Math.min(127, Math.floor(r + (meta - r) / INERCIA + t));
      if (!r && !x) continue;
      const h = ido(v, antes - desde + k), V = L * h, z = V + x * XQ, freno = z > 0 ? Math.max(0, 1 - (z / TOPE) * (z / TOPE)) : 1;
      let y = x * XQ + r * RQ * RITMO / 1200 * freno * (v < 0 ? 1 - h : 1);
      const sostiene = Math.max(0, TOPE - V) * Math.min(1, r * RQ / capaz);
      if (y > sostiene) y -= (y - sostiene) / OLVIDO;
      x = topar(Math.floor(y / XQ + t), 0, Math.min(16383, Math.floor((TOPE - V) / XQ)));
    }
    const h = ido(v, m), V = L * h, z = V + x * XQ, freno = z > 0 ? Math.max(0, 1 - (z / TOPE) * (z / TOPE)) : 1;
    const sostiene = Math.max(0, TOPE - V) * Math.min(1, r * RQ / capaz);
    const alMes = Math.min(Math.max(0, TOPE - z), (v * (1 - h) + r * RQ * freno * (v < 0 ? 1 - h : 1)) * RITMO / 1200 - Math.max(0, x * XQ - sostiene) / OLVIDO);
    const real = alMes * 1200 / RITMO;                       // % anual a ritmo de la España de verdad
    // Banderas, con holgura para que nadie cambie de signo cada mes.
    const teniaTren = !!(b & CON_TREN), crecia = !!(b & CRECE);
    const tren = nuevo || !teniaTren ? M.cerca[i] <= 6 && ac >= 12 : M.cerca[i] <= 8 && ac >= 8;
    const crece = nuevo ? real >= 0 : real > .06 ? true : real < -.06 ? false : crecia;
    let hito;
    if (!nuevo) {
      if (tren !== teniaTren) hito = tren ? 'primer-tren' : 'sin-tren';
      else if (crece !== crecia) hito = crece ? 'crece' : 'se-apaga';
    }
    b = (tren ? CON_TREN : 0) | (crece ? CRECE : 0) | (nuevo ? crece ? CRECIA : 0 : b & CRECIA);
    X[i] = x; E[i] = r; B[i] = b;

    const base = N.pob[i], poblacion = Math.max(1, Math.round(base * Math.exp(z)));
    let nivel = 0; while (nivel < 6 && real + 2 * z >= CORTES[nivel]) nivel++;   // cuenta cómo va y también lo que lleva ganado o perdido
    const ficha = { codigo: N.codigo[i], nombre: N.nombre[i], lon: N.lon[i], lat: N.lat[i], base, poblacion, acceso: Math.round(ac),
      tendencia: Math.round(topar(real / 1.5, -1, 1) * 100) / 100, nivel, anual: Math.round(real * RITMO * 100) / 100 };
    if (hito) { ficha.hito = hito; hitos.push(ficha.codigo); }
    pueblos.set(ficha.codigo, ficha);

    habitantes += poblacion;
    if (crece) crecen++; else menguan++;
    if (base < 20000 && !!(b & CRECIA) !== crece) { if (crece) salvados++; else perdidos++; }
    if (N.sistema[i] === 'P' || R.sistemas.has(N.sistema[i])) { territorio += base; if (M.util[i]) cubierta += base; }
    if (N.sistema[i] === 'P') {
      let s = 0, k = 0;
      for (let j = i * DEST, zz = j + DEST; j < zz && N.dest[j] >= 0; j++) {
        if (N.dest[j] !== N.capital[i] && N.dest[j] !== MADRID) continue;
        s += Math.min(M.t[j], enAutocar(N.coche[j])); k++;
      }
      if (k) { sumaT += base * s / k; pesoT += base; }
    }
  }
  // Una foto sin pueblos no borra lo que ya se sabía de ellos.
  if (n || !g) estado.pulso = { v: 1, desde: textoMes(desde), mes: textoMes(Math.max(antes, hoy)), marcas: [256, 1024, 4096, n].filter(k => k && k <= n).map(k => [k, huellaHasta(N, k)]), ...guardarEstado(N, G) };

  const p = { fecha: textoMes(hoy), pueblos,
    pais: { conTren: territorio ? Math.round(cubierta / territorio * 1000) / 1000 : 0, tiempoMedio: pesoT ? Math.round(sumaT / pesoT) : 0,
      vaciada: { salvados, perdidos }, co2Evitado: co2Evitado(foto), nucleos: { crecen, menguan }, poblacion: habitantes },
    demanda: null, peticiones: null, hitos };
  const barras = barrasDemanda(foto, p);
  p.demanda = { ...barras }; p.peticiones = barras.peticiones;
  return p;
}

// ───────────────────────────────────────────────────────────── CO2

/** Miles de toneladas de CO2 al año que ahorran los trenes de la foto frente al coche, el autobús, el avión y el camión. */
export function co2Evitado(foto) {
  let g = 0;                                                // gramos al mes
  for (const s of Array.isArray(foto?.servicios) ? foto.servicios : VACIO) {
    if (!s) continue;
    const P = productoDe(s), k = topar(num(s.km, 0), 0, 3000), n = topar(num(s.trenesDia, 4), 0, 500);
    if (!(k > 0)) continue;
    if (P === 'Mercancías') { g += n * 2 * 26 * k * TONELADAS * CARGADO * (CO2.camion - CO2.trenCarga); continue; }
    // No todo el mundo va de punta a punta: recorrido medio de cada viajero según el producto.
    const medio = P === 'Cercanías' ? Math.min(k * .45, 22) : k * (P === 'Regional' ? .5 : .68);
    const viajeros = Math.max(0, num(s.viajerosMes, n * 60 * 250 * num(s.ocupacion, .6)));
    // De dónde vienen esos viajeros (supuesto del juego): del avión solo en trayectos largos; una parte no viajaría sin tren.
    const avion = .45 * rampa(medio, 250, 600), autobus = P === 'Cercanías' ? .25 : .15, inducido = .15;
    const antes = avion * CO2.avion + (1 - avion) * (autobus * CO2.autobus + (1 - autobus) * CO2.coche);
    const ahora = P === 'AVE' || P === 'AVLO' || P === 'Avant' ? CO2.ave : CO2.tren;
    g += viajeros * medio * Math.max(0, antes * (1 - inducido) - ahora);
  }
  const kt = g * 12 / 1e9;
  return kt >= 10 ? Math.round(kt) : Math.round(kt * 10) / 10;
}

// ───────────────────────────────────────────────────────────── barras de demanda
//
// Cada barra es la parte sin cubrir de una lista de necesidades con peso: 0, el país no pide más; 1, no hay nada.
// Las necesidades mejor servidas dejan de pesar, así que la barra baja donde el jugador actúa y las peticiones cambian solas.

const PENINSULARES = DESTINOS.filter(d => d.sistema === 'P');
/** Ciudades que deberían estar unidas por trenes regionales: cada una con sus cuatro vecinas a menos de 240 km. */
const VECINAS = (() => {
  const l = new Map();
  for (const A of PENINSULARES) {
    const c = PENINSULARES.filter(B => B !== A).map(B => ({ B, d: km(A.lon, A.lat, B.lon, B.lat) })).filter(x => x.d < 240 && x.d > 14).sort((p, q) => p.d - q.d).slice(0, 4);
    for (const { B, d } of c) {
      const [x, y] = A.area < B.area ? [A, B] : [B, A];     // la pequeña primero: «Soria sin tren a Zaragoza»
      l.set(x.i * ND + y.i, { x, y, d, w: Math.pow(x.area * y.area, .42) / (1 + (d / 150) * (d / 150)) });
    }
  }
  return [...l.values()];
})();
/** Pares de grandes ciudades a distancia de larga distancia. */
const LARGAS = (() => {
  const l = [], g = GRANDES.filter(d => d.sistema === 'P');
  for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) {
    const d = km(g[i].lon, g[i].lat, g[j].lon, g[j].lat);
    if (d > 170) l.push({ x: g[i], y: g[j], d, w: Math.pow(g[i].area * g[j].area, .62) / (1 + d / 450), nec: topar(Math.sqrt(g[i].area * g[j].area) / 170 / (1 + d / 600), 2, 18) });
  }
  return l;
})();

/** Las cuatro barras de demanda, con las tres peticiones que más suben cada una en `.peticiones`. */
export function barrasDemanda(foto, _pulso) {
  const N = prepararNucleos(foto?.pueblos), R = leerRed(foto), M = medir(R, N);
  // Lo demás que cambia el resultado: las obras en marcha y los mercancías.
  const est = new Map(), f = new Firma(), obras = [], carga = [];
  for (const e of Array.isArray(foto?.estaciones) ? foto.estaciones : VACIO) if (e && Number.isFinite(e.lon) && Number.isFinite(e.lat)) est.set(e.id, e);
  for (const o of Array.isArray(foto?.obras) ? foto.obras : VACIO) {
    if (!o || o.estado === 'abierta' || !Array.isArray(o.paradas)) continue;
    const p = o.paradas.map(k => est.get(k)).filter(Boolean);
    if (p.length) { obras.push(p); for (const e of p) { f.n(e.lon * 1e6); f.n(e.lat * 1e6); } f.n(-3); }
  }
  for (const s of Array.isArray(foto?.servicios) ? foto.servicios : VACIO) {
    if (!s || !Array.isArray(s.paradas) || productoDe(s) !== 'Mercancías') continue;
    const n = num(s.trenesDia, 2), p = s.paradas.map(k => est.get(k)).filter(Boolean);
    if (n > 0 && p.length) { carga.push({ n, p }); f.n(n * 100); for (const e of p) { f.n(e.lon * 1e6); f.n(e.lat * 1e6); } f.n(-4); }
  }
  const m = R.barras;
  let porN = m.get(f.valor()); if (!porN) { if (m.size > 6) m.clear(); m.set(f.valor(), porN = new WeakMap()); }
  let r = porN.get(N);
  if (!r) porN.set(N, r = calcularBarras(R, N, M, obras, carga));
  const barras = {}, peticiones = {};
  for (const p of PRODUCTOS) { barras[p] = r[p].valor; peticiones[p] = r[p].peticiones.map(x => ({ ...x })); }
  return Object.defineProperty(barras, 'peticiones', { value: peticiones });
}

function calcularBarras(R, N, M, obras, carga) {
  const cerca = (o, lon, lat, r) => o.some(e => Math.abs(e.lat - lat) < .3 && km(e.lon, e.lat, lon, lat) < r);
  const enObra = (x, y, r) => obras.some(o => cerca(o, x.lon, x.lat, r) && (!y || cerca(o, y.lon, y.lat, r)));
  const punto = d => [d.lon, d.lat];
  return { 'Cercanías': cercanias(), 'Regional': regional(), 'Larga distancia': larga(), 'Mercancías': mercancias() };

  /** Suma necesidades y elige las tres peticiones de más peso, variadas: `grupos` son las etiquetas que no se deben repetir y `fijo`, la que tiene sitio reservado. */
  function barra(l, neutro, fijo) {
    if (!l.length) return { valor: neutro, peticiones: [] };
    let falta = 0, total = 0;
    for (const x of l) { x.f = topar(1 - x.c, 0, 1); falta += x.w * x.f; total += x.w; x.obra = enObra(x.x, x.y, x.r); x.p = x.w * x.f * (x.obra ? .4 : 1); }
    l.sort((p, q) => q.p - p.p || (p.id < q.id ? -1 : 1));
    const fuera = new Map(), salen = [];
    if (fijo) { const x = l.find(x => x.f >= .12 && x.grupos.includes(fijo)); if (x) { salen.push(x); for (const k of x.grupos) fuera.set(k, 1); } }
    for (let vuelta = 1; vuelta <= 3 && salen.length < 3; vuelta++) for (const x of l) {
      if (salen.length === 3) break;
      if (x.f < .12 || salen.includes(x) || x.grupos.some(k => (fuera.get(k) ?? 0) >= vuelta)) continue;
      salen.push(x); for (const k of x.grupos) fuera.set(k, (fuera.get(k) ?? 0) + 1);
    }
    salen.sort((p, q) => q.p - p.p);
    return { valor: Math.round(falta / total * 100) / 100, peticiones: salen.map(x => ({ id: x.id, ...x.decir(), lugar: punto(x.x), hasta: x.y ? punto(x.y) : null, peso: Math.round(x.f * 100) / 100, enObra: x.obra })) };
  }

  /** Coronas metropolitanas: pueblos de más de 3.000 habitantes que miran a una ciudad grande sin trenes seguidos. */
  function cercanias() {
    const l = [], CADA = 36;                                // trenes al día por sentido de un buen cercanías: cada 25 minutos
    for (let i = 0; i < N.n && N.pob[i] >= 3000; i++) {
      if (N.metro[i] < 0 || N.propio[i] >= 0 && N.pob[i] > 60000) continue;
      const c = DESTINOS[N.metro[i]]; if (c.sistema !== 'P') continue;
      let j = i * DEST; const z = j + DEST; while (j < z && N.dest[j] !== c.i) j++;
      if (j === z) continue;
      const n = M.directos[j], d = M.cerca[i], t = M.t[j], hay = t < 900, D = km(N.lon[i], N.lat[i], c.lon, c.lat);
      const cf = n >= 1 ? Math.min(1, Math.pow(n / CADA, .6)) : hay ? .15 : 0, cd = d <= 2 ? 1 : topar(1 - (d - 2) * .13, .1, 1);
      const cv = hay ? topar((2.7 - t / N.coche[j]) / 1.2, .3, 1) : 0, nom = nombreCorto(N.nombre[i], N.codigo[i]);
      l.push({ id: 'cer-' + N.codigo[i], x: { lon: N.lon[i], lat: N.lat[i] }, y: c, r: 5, w: N.pob[i] / (1 + (D / 45) * (D / 45)) * (.4 + .6 * Math.min(1, c.area / 1500)), c: cf * cd * cv, grupos: ['m' + c.i], decir() {
        if (d > 6 || !hay) return { texto: `${nom} sin cercanías a ${c.nombre}`, accion: `Lleva una línea de Cercanías hasta ${nom}: está a ${Math.round(D)} km de ${c.nombre} y viven allí ${miles(N.pob[i])} personas.` };
        if (n < 1) return { texto: `${nom}–${c.nombre}: sin tren directo`, accion: `Une ${nom} con ${c.nombre} sin transbordo.` };
        if (cd < cf && cd < cv) return { texto: `${nom}: la estación más cercana, a ${reales(d)} km`, accion: `Abre una estación en ${nom} o acércale la línea.` };
        if (cf <= cv) return { texto: `${nom}–${c.nombre}: ${trenes(n)}`, accion: `Sube la frecuencia hasta un tren cada media hora: unos ${CADA - 4} al día por sentido.` };
        return { texto: `${nom}–${c.nombre}: ${reloj(t)} para ${Math.round(D)} km`, accion: 'Quita paradas a algunos trenes o renueva la vía.' };
      } });
    }
    return barra(l, .5);
  }

  /** Capitales vecinas mal unidas y cabeceras de comarca sin tren a su capital. */
  function regional() {
    const l = [];
    for (const { x, y, d, w } of VECINAS) {
      const n = R.entre[x.i * ND + y.i], t = entreCiudades(R, x.i, y.i), coche = enCoche(d, y.area), hay = t < 900;
      const cf = n >= .5 ? Math.min(1, Math.pow(n / 8, .6)) : hay ? .12 : 0, cv = hay ? topar((2.7 - t / coche) / 1.4, .25, 1) : 0;
      l.push({ id: `reg-${x.codigo}-${y.codigo}`, x, y, r: 14, w, c: cf * cv, grupos: ['c' + x.i, 'c' + y.i], decir: () => frase(x, y, n, t, coche, hay, cf, cv) });
    }
    for (const i of cabeceras(N)) {
      const y = DESTINOS[N.capital[i]], j = i * DEST, n = M.directos[j], t = M.t[j], hay = t < 900 && M.cerca[i] < 14;
      const x = { lon: N.lon[i], lat: N.lat[i], nombre: nombreCorto(N.nombre[i], N.codigo[i]) };
      const cf = n >= .5 ? Math.min(1, Math.pow(n / 6, .6)) : hay ? .12 : 0, cv = hay ? topar((2.7 - t / N.coche[j]) / 1.4, .25, 1) : 0;
      l.push({ id: 'cab-' + N.codigo[i], x, y, r: 10, w: Math.pow(N.pob[i] / 1000 * Math.min(y.area, 400), .42) * .4, c: cf * cv, grupos: ['cabecera', 'c' + y.i], decir: () => frase(x, y, n, t, N.coche[j], hay, cf, cv) });
    }
    return barra(l, .5, 'cabecera');
    function frase(x, y, n, t, coche, hay, cf, cv) {
      const par = `${x.nombre}–${y.nombre}`, sube = `Pon ${n < 4 ? 6 : 8} regionales al día por sentido entre ${x.nombre} y ${y.nombre}.`;
      if (!hay) return { texto: `${x.nombre} sin tren a ${y.nombre}`, accion: `Une ${x.nombre} con ${y.nombre}: en coche se tarda ${reloj(coche)}.` };
      if (n < .5) return { texto: `${par}: sin tren directo`, accion: sube };
      if (cf <= cv) return { texto: `${par}: ${trenes(n)}`, accion: sube };
      return { texto: `${par}: ${reloj(t)} puerta a puerta, ${reloj(coche)} en coche`, accion: 'Mejora la vía, electrifícala o quita paradas a algún tren.' };
    }
  }

  /** Pares de ciudades grandes: cuánto se tarda frente a lo que tardaría una línea de alta velocidad. */
  function larga() {
    const l = [];
    for (const { x, y, d, w, nec } of LARGAS) {
      const k = x.i * ND + y.i, n = R.entre[k], t = entreCiudades(R, x.i, y.i), hay = t < 900, via = d * 1.22, ideal = via / 205 * 60 + 10;
      const cf = n >= .5 ? Math.min(1, Math.pow(n / nec, .45)) : hay ? .3 : 0, cv = hay ? Math.min(1, Math.pow((ideal + 55) / t, 1.5)) : 0;
      l.push({ id: `ld-${x.codigo}-${y.codigo}`, x, y, r: 20, w, c: cf * cv, grupos: ['c' + (x.i === MADRID ? y.i : x.i), 'c' + (x.i === MADRID ? 'mad' : y.i)], decir() {
        const par = `${x.nombre}–${y.nombre}`;
        if (!hay) return { texto: `${x.nombre} sin tren a ${y.nombre}`, accion: `Un tren que una ${x.nombre} con ${y.nombre} cambiaría el mapa: son ${Math.round(via)} km.` };
        if (n < .5) return { texto: `${par}: sin tren directo`, accion: `Pon un directo: hoy se tarda ${reloj(t)} con transbordo.` };
        if (cv <= cf) return { texto: `${par}: ${reloj(R.viaje[k])} de viaje`, accion: `Con alta velocidad se haría en ${reloj(redondo(ideal, 5))}.` };
        return { texto: `${par}: ${trenes(n)}`, accion: `Hay viajeros para ${Math.round(nec)} trenes al día por sentido.` };
      } });
    }
    return barra(l, .5);
  }

  /** Puertos, puertos secos y fábricas sin mercancías. */
  function mercancias() {
    const l = [];
    for (const q of CARGA) {
      let n = 0, enlazado = false;
      for (const s of carga) if (cerca(s.p, q.lon, q.lat, 14)) { n += s.n; if (cerca(s.p, q.dlon, q.dlat, 25)) enlazado = true; }
      const nom = q.nombre.replace(/^(el|la|las|los) /, ''), y = { lon: q.dlon, lat: q.dlat };
      l.push({ id: 'mer-' + q.i, x: q, y, r: 18, w: q.peso, c: Math.min(1, Math.pow(n / q.trenes, .6)) * (enlazado ? 1 : .8), grupos: ['d' + q.destino], decir() {
        if (n < .5) return { texto: `${mayuscula(nom)} sin tren de mercancías`, accion: `Pon ${Math.min(4, q.trenes)} mercancías al día desde ${q.nombre} hasta ${q.destino}.` };
        if (!enlazado && n >= q.trenes * .7) return { texto: `${mayuscula(nom)} sin tren ${a(q.destino)}`, accion: `Su salida natural es ${q.destino}: llévale algún tren.` };
        return { texto: `${mayuscula(nom)}: ${n < 1.5 ? '1 mercancías' : Math.round(n) + ' mercancías'} al día`, accion: `Tiene carga para ${q.trenes} trenes al día por sentido.` };
      } });
    }
    return barra(l, .5);
  }
}

/** Cabeceras de comarca: el núcleo mayor en 16 km a la redonda, fuera de las coronas metropolitanas. */
function cabeceras(N) {
  if (N.cabeceras) return N.cabeceras;
  const l = [];
  for (let i = 0; i < N.n && N.pob[i] >= 4000; i++) {
    if (N.sistema[i] !== 'P' || N.metro[i] >= 0 || N.propio[i] >= 0 || N.capital[i] < 0 || N.dest[i * DEST] !== N.capital[i]) continue;
    const lo = N.lon[i], la = N.lat[i];
    if (l.some(k => Math.abs(N.lat[k] - la) < .15 && km(N.lon[k], N.lat[k], lo, la) < 16) || PENINSULARES.some(d => Math.abs(d.lat - la) < .15 && km(d.lon, d.lat, lo, la) < 12)) continue;
    l.push(i);
  }
  return N.cabeceras = l;
}
const miles = n => n < 1e4 ? String(Math.round(n)) : String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.');
const reales = d => d < 10 ? String(Math.round(d * 10) / 10).replace('.', ',') : String(Math.round(d));

/** Tripas para las pruebas y la calibración; el juego no debe usarlas. */
export const _interno = { DESTINOS, CARGA, PROVINCIA, prepararNucleos, leerRed, medir, cabeceras, espera, sistemaDe };
