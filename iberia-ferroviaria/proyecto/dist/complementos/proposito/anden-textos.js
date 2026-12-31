// anden-textos.js — La gente de «El Andén» y todo lo que sabe decir.
//
// Aquí no hay lógica: solo personajes, gentilicios y frases. La máquina que las elige y rellena está en anden.js.
//
// CÓMO SE ESCRIBE UNA FRASE NUEVA
//
//   ## grupo                                     la situación que la dispara (ver «grupos» en anden.js)
//   personaje ánimo [condiciones] Texto con {huecos}.
//   > otro ánimo Respuesta a la frase de arriba.  Varias seguidas forman un hilo.
//
//   · ánimo: de -2 a 2. Es lo que la noticia significa para la red, no el humor de quien habla: que la paloma
//     proteste porque hay pocas migas en un tren puntual es una buena noticia.
//   · condiciones, separadas por espacios: min>=20  trenes>1  avance<60  anyo<=2033  prod=AVE,Avant  d=22  d=6-14  h=22-26
//     (d fija el día del mes y h la hora; h puede pasar de 24 para la madrugada).
//   · Una frase solo sale si todos sus huecos tienen dato. No hace falta comprobarlo a mano.
//   · «de {eltren}» se convierte solo en «del AVE a Cuenca»; «de {pueblo}» nunca se contrae: «de El Escorial».
//   · {pueblo:mp} es el gentilicio (ms, fs, mp, fp): «los {pueblo:mp}» → «los turolenses».
//   · Las frases se recuerdan por su texto: cambiar una coma la convierte en frase nueva; cambiarla de sitio, no.
//
// NORMAS DE LA CASA: humor seco y cariñoso. Sin insultos, sin partidos, sin personas reales, sin marcas de otros,
// sin bromas con accidentes. La compañía es «ten fe». Lo que se afirme de la red tiene que estar en los datos.

// ───────────────────────────────────────────────────────────── personajes
//
// avatar: especie 'persona' | 'paloma' | 'galleta' | 'escudo' | 'casas' | 'periodico' | 'pantalla' | 'reloj' | 'grupo'
//   piel, pelo, ropa, fondo: colores. peinado: corto|largo|melena|rizado|moño|calvo|coleta|toca|flequillo.
//   gafas, barba, bigote: booleanos. gorro: null|casco|gorra|boina|ferroviaria|bici. detalle: lo que lo distingue.
// horas: a qué horas suele escribir. hasta: último año en que su papel tiene sentido (las frases con anyo>= lo saltan).

const av = (piel, pelo, ropa, fondo, peinado, mas = {}) =>
  ({ especie: 'persona', piel, pelo, ropa, fondo, peinado, gafas: false, barba: false, bigote: false, gorro: null, detalle: null, ...mas });
const CLARA = '#f3cdb0', MEDIA = '#dda882', MORENA = '#b97f58', OSCURA = '#8a5a3c';

export const PERSONAJES = {
  nerea:   { autor: 'Nerea Pastor', nombre: 'Nerea', cuenta: '@nerea_llega_tarde', ciudad: 'Cuenca', oficio: 'Estudia Enfermería y baja a clase en tren', mania: 'mide su carrera en trenes perdidos', horas: [[7, 9], [15, 20]], hasta: 2033, avatar: av(CLARA, '#5b3a29', '#e2725b', '#f6e3c5', 'coleta', { detalle: 'mochila' }) },
  inigo:   { autor: 'Íñigo Larrauri', nombre: 'Íñigo', cuenta: '@inigo_tornilleria', ciudad: 'Bilbao', oficio: 'Comercial de tornillería, siempre en la preferente', mania: 'intenta vender tornillos a quien se le siente enfrente', horas: [[7, 10], [17, 21]], avatar: av(CLARA, '#3b2f2a', '#27405e', '#d9e4ee', 'corto', { detalle: 'corbata' }) },
  reme:    { autor: 'Remedios Cano', nombre: 'Remedios', cuenta: '@reme_y_el_taper', ciudad: 'Jaén', oficio: 'Abuela. Sube a ver al nieto', mania: 'nunca viaja sin táper y siempre recuerda qué llevaba', horas: [[9, 13], [16, 20]], avatar: av(MEDIA, '#e6e2dc', '#7a4b8c', '#f3e1ea', 'moño', { gafas: true, detalle: 'táper' }) },
  jacinto: { autor: 'Jacinto Bielas', nombre: 'Jacinto', cuenta: '@ancho_1668', ciudad: 'Miranda de Ebro', oficio: 'Aficionado. Lleva libreta', mania: 'corrige el número de serie y distingue coche de vagón', horas: [[8, 14], [16, 22]], avatar: av(CLARA, '#6e4b33', '#4b6b3c', '#e3ead6', 'corto', { gafas: true, barba: true, gorro: 'gorra', detalle: 'cámara' }) },
  eutimio: { autor: 'Eutimio Sanz', nombre: 'Eutimio', cuenta: '@eutimio_dos_al_dia', ciudad: 'Caminreal', oficio: 'Vive en un pueblo con dos trenes al día', mania: 'cuenta los trenes como otros cuentan los nietos', horas: [[7, 12], [18, 21]], avatar: av(MORENA, '#cfcac2', '#6b5a45', '#ece2cf', 'calvo', { bigote: true, gorro: 'boina' }) },
  aurelio: { autor: 'Aurelio Bermejo', nombre: 'Aurelio', cuenta: '@aurelio_cabina', ciudad: 'Venta de Baños', oficio: 'Maquinista jubilado en 2019', mania: 'mira las obras desde la valla y frena con el pie derecho en el sofá', horas: [[8, 13], [17, 21]], avatar: av(MEDIA, '#b9b4ac', '#2f4a63', '#dfe6ea', 'corto', { bigote: true, gorro: 'ferroviaria' }) },
  sonia:   { autor: 'Sonia Quiles', nombre: 'Sonia', cuenta: '@sonia_con_carrito', ciudad: 'Getafe', oficio: 'Madre, con carrito', mania: 'puntúa rampas y ascensores', horas: [[8, 10], [16, 20]], hasta: 2033, avatar: av(MEDIA, '#2f2320', '#e9a23b', '#fbeed2', 'melena', { detalle: 'carrito' }) },
  rodri:   { autor: 'Rodrigo Cuesta', nombre: 'Rodrigo', cuenta: '@rodri_tema_a_tema', ciudad: 'Ciudad Real', oficio: 'Opositor', mania: 'canta temas en voz alta en el tren', horas: [[7, 9], [21, 25]], avatar: av(CLARA, '#8a6239', '#5d7a8c', '#e4edf0', 'flequillo', { gafas: true, barba: true, detalle: 'apuntes' }) },
  joost:   { autor: 'Joost van der Veen', nombre: 'Joost', cuenta: '@joost_se_queda', ciudad: 'Utrecht (de paso)', oficio: 'Turista. Vino una semana', mania: 'apunta palabras españolas que no salen en su libro', horas: [[9, 14], [17, 23]], avatar: av(CLARA, '#e8c46a', '#2e86ab', '#e1f0f6', 'corto', { detalle: 'mochila' }) },
  tenfe:   { autor: 'ten fe', nombre: 'ten fe', cuenta: '@tenfe_responde', ciudad: 'Madrid', oficio: 'Cuenta oficial', mania: 'contesta a todo con una educación desesperante', horas: [[8, 21]], avatar: { especie: 'galleta', fondo: '#7d1d54', fondoNuevo: '#57054b', trazo: '#ffffff' } },
  paloma:  { autor: 'Paloma del andén 4', nombre: 'Paloma', cuenta: '@paloma_anden4', ciudad: 'Madrid', oficio: 'Paloma de estación', mania: 'mide la red en migas', horas: [[6, 20]], avatar: { especie: 'paloma', plumas: '#8d97a5', cuello: '#5aa08a', pico: '#e0a458', fondo: '#e7ebef' } },
  alcaldia:{ autor: 'Alcaldía de {pueblo}', nombre: 'Alcaldía', cuenta: '@alcaldia_{slug}', ciudad: 'donde toque', oficio: 'El alcalde o la alcaldesa de turno', mania: 'corta cintas y se alarga en los discursos', horas: [[10, 14], [17, 20]], avatar: { especie: 'escudo', campo: '#a33b3b', faja: '#e0b03c', fondo: '#f2ead8' } },
  pueblo:  { autor: '{pueblo}', nombre: '{pueblo}', cuenta: '@soy_{slug}', ciudad: 'él mismo', oficio: 'Pueblo', mania: 'habla de sí mismo en primera persona', horas: [[7, 9], [20, 24]], avatar: { especie: 'casas', tejado: '#b5563a', pared: '#f2e4c9', torre: '#c9b28c', fondo: '#bcd8e6' } },
  mila:    { autor: 'Milagros Rey', nombre: 'Milagros', cuenta: '@mila_factora', ciudad: 'Monforte de Lemos', oficio: 'Jefa de circulación', mania: 'defiende el gráfico de trenes como quien defiende un poema', horas: [[6, 14]], avatar: av(CLARA, '#a0522d', '#7a1f2b', '#f1dfe0', 'corto', { gorro: 'ferroviaria', detalle: 'banderín' }) },
  tomas:   { autor: 'Tomás Ibarra', nombre: 'Tomás', cuenta: '@tomas_el_revisor', ciudad: 'Córdoba', oficio: 'Interventor', mania: 'colecciona excusas de viajeros sin billete', horas: [[8, 21]], avatar: av(MORENA, '#241c19', '#2b2f4a', '#e0e0ec', 'corto', { bigote: true, gorro: 'ferroviaria' }) },
  yoli:    { autor: 'Yolanda Prieto', nombre: 'Yolanda', cuenta: '@yoli_coche_cafeteria', ciudad: 'Valladolid', oficio: 'Lleva la barra del coche cafetería', mania: 'sirve sin derramar a 300 por hora', horas: [[8, 20]], avatar: av(MEDIA, '#c0392b', '#1f1f2b', '#f7e0dc', 'coleta', { detalle: 'taza' }) },
  fatima:  { autor: 'Fátima Haddad', nombre: 'Fátima', cuenta: '@fatima_turno_noche', ciudad: 'Málaga', oficio: 'Enfermera de noche', mania: 'se duerme de pie', horas: [[8, 9], [21, 28]], avatar: av(MORENA, '#1d1512', '#3aa6a0', '#d8efed', 'rizado', { detalle: 'ojeras' }) },
  pau:     { autor: 'Pau Ferrer', nombre: 'Pau', cuenta: '@pau_via_2', ciudad: 'Mataró', oficio: 'Coge el cercanías todos los días', mania: 'numera las excusas que le da a su jefe', horas: [[7, 9], [18, 20]], avatar: av(CLARA, '#4a3427', '#c65d3b', '#f5dfd4', 'rizado', { barba: true, detalle: 'auriculares' }) },
  lucia:   { autor: 'Lucía Aranda', nombre: 'Lucía', cuenta: '@lucia_se_me_oye', ciudad: 'Toledo', oficio: 'Teletrabaja desde el tren', mania: 'pregunta si se la oye', horas: [[8, 14], [16, 19]], avatar: av(CLARA, '#2a2a33', '#5c6bc0', '#e3e5f5', 'melena', { gafas: true, detalle: 'auriculares' }) },
  dani:    { autor: 'Dani Compás', nombre: 'Dani', cuenta: '@dani_y_el_contrabajo', ciudad: 'Granada', oficio: 'Contrabajista', mania: 'viaja con el contrabajo como quien viaja con un primo', horas: [[11, 15], [18, 25]], avatar: av(MEDIA, '#3a2618', '#1c1c1c', '#efe2d2', 'largo', { barba: true, detalle: 'contrabajo' }) },
  marta:   { autor: 'Marta Piñón', nombre: 'Marta', cuenta: '@marta_y_la_bici', ciudad: 'Vitoria-Gasteiz', oficio: 'Va con la bici a todas partes', mania: 'compara todo con ir pedaleando', horas: [[7, 10], [17, 21]], avatar: av(CLARA, '#b5651d', '#2e9e6b', '#ddf1e6', 'coleta', { gorro: 'bici' }) },
  vicent:  { autor: 'Vicent Roig', nombre: 'Vicent', cuenta: '@vicent_no_es_paella', ciudad: 'València', oficio: 'Fallero mayor de su portal', mania: 'vigila los arroces ajenos', horas: [[10, 15], [19, 23]], avatar: av(MEDIA, '#50372a', '#f0c808', '#fdf3c6', 'corto', { barba: true, detalle: 'pañuelo' }) },
  maca:    { autor: 'Macarena Lobo', nombre: 'Macarena', cuenta: '@maca_en_el_anden', ciudad: 'Sevilla', oficio: 'Va y viene', mania: 'mide el calor con ejemplos', horas: [[9, 14], [19, 24]], avatar: av(MORENA, '#17110f', '#d7263d', '#fbdfe2', 'moño', { detalle: 'abanico' }) },
  suso:    { autor: 'Suso Fandiño', nombre: 'Suso', cuenta: '@suso_depende', ciudad: 'Ourense', oficio: 'Depende', mania: 'depende', horas: [[9, 14], [17, 23]], avatar: av(CLARA, '#7b7066', '#3f6d5b', '#dcebe4', 'corto', { barba: true, detalle: 'paraguas' }) },
  chicas:  { autor: 'Las Chicas del Vagón 7', nombre: 'Pilar', cuenta: '@chicasdelvagon7', ciudad: 'Zaragoza', oficio: 'Doce jubiladas con baraja', mania: 'arreglan la vida de Pilar', horas: [[10, 14], [16, 21]], avatar: { especie: 'grupo', colores: ['#e07a9b', '#8e6bbf', '#f0b45a'], piel: MEDIA, pelo: '#d9d4cc', fondo: '#fce7ee' } },
  elena:   { autor: 'Elena Robledo', nombre: 'Elena', cuenta: '@elena_interina', ciudad: 'Soria', oficio: 'Profesora de Geografía, interina', mania: 'cada curso le toca un sitio distinto', horas: [[7, 9], [15, 21]], avatar: av(CLARA, '#6b4423', '#8e5572', '#efe0e8', 'melena', { gafas: true, detalle: 'mapa' }) },
  carmen:  { autor: 'Carmen Zapata', nombre: 'Carmen', cuenta: '@carmen_balasto', ciudad: 'Antequera', oficio: 'Ingeniera de vía', mania: 'mira las vías y no el paisaje', horas: [[6, 8], [14, 20]], avatar: av(MEDIA, '#33211a', '#ff7a1a', '#ffe8d6', 'coleta', { gorro: 'casco' }) },
  fulgen:  { autor: 'Fulgencio Marín', nombre: 'Fulgencio', cuenta: '@fulgen_lechugas', ciudad: 'Totana', oficio: 'Cultiva lechugas para media Europa', mania: 'todo lo compara con la huerta', horas: [[6, 9], [19, 22]], avatar: av(MORENA, '#4b4b4b', '#5a8f3c', '#e4f0d8', 'corto', { gorro: 'gorra', detalle: 'lechuga' }) },
  ramon:   { autor: 'Ramón Salgado', nombre: 'Ramón', cuenta: '@ramon_kilometros', ciudad: 'Lleida', oficio: 'Camionero', mania: 'adelanta trenes con la mirada', horas: [[5, 9], [20, 25]], avatar: av(MEDIA, '#2d2622', '#8c2f39', '#efdcdc', 'calvo', { barba: true, detalle: 'volante' }) },
  voz:     { autor: 'La Voz del Apeadero', nombre: 'redacción', cuenta: '@vozdelapeadero', ciudad: 'Medina del Campo', oficio: 'Diario local. Tirada: la que haga falta', mania: 'titula en mayúsculas', horas: [[7, 13], [18, 21]], avatar: { especie: 'periodico', papel: '#fbf7ec', tinta: '#22201c', fondo: '#e8dfc9' } },
  dato:    { autor: 'Dato ferroviario', nombre: 'Dato', cuenta: '@undatoferroviario', ciudad: 'un servidor', oficio: 'Cuenta automática', mania: 'no sabe callarse a tiempo', horas: [[8, 22]], avatar: { especie: 'pantalla', marco: '#23303f', luz: '#ffb52e', fondo: '#d3dce5' } },
  reloj:   { autor: 'Reloj de la estación', nombre: 'Reloj', cuenta: '@reloj_1010', ciudad: 'Aranjuez', oficio: 'Parado a las 10:10 desde 1987', mania: 'acierta dos veces al día', horas: [[9, 23]], avatar: { especie: 'reloj', esfera: '#fdfaf0', aro: '#2c2c34', agujas: '#2c2c34', fondo: '#dcd7e6' } },
  candela: { autor: 'Candela Rubio (y su madre)', nombre: 'Candela', cuenta: '@candela_maquinista', ciudad: 'Badajoz', oficio: 'De mayor, maquinista. Nació en 2016', mania: 'saluda a todas las cabinas', horas: [[16, 20]], hasta: 2031, avatar: av(MEDIA, '#4a2c1a', '#f4d35e', '#e6f2fb', 'flequillo', { gorro: 'ferroviaria', detalle: 'tren de juguete' }) },
  alex:    { autor: 'Álex Ferrándiz', nombre: 'Álex', cuenta: '@alex_a_distancia', ciudad: 'Alicante', oficio: 'Tiene a Noa a dos trenes de distancia', mania: 'mide el amor en transbordos', horas: [[15, 24]], avatar: av(MEDIA, '#1f1a17', '#c94f7c', '#f9e1ea', 'rizado', { detalle: 'ramo' }) },
  aitana:  { autor: 'Aitana Buil', nombre: 'Aitana', cuenta: '@aitana_pirineo', ciudad: 'Huesca', oficio: 'Guía de montaña', mania: 'mira al norte y suspira', horas: [[7, 10], [18, 22]], avatar: av(CLARA, '#d9a441', '#3b6ea5', '#deebf7', 'largo', { detalle: 'piolet' }) },
  xuacu:   { autor: 'Xuacu Llaneza', nombre: 'Xuacu', cuenta: '@xuacu_via_estrecha', ciudad: 'Oviedo', oficio: 'Viaja en vía métrica', mania: 'todo le parece ancho', horas: [[7, 10], [17, 22]], avatar: av(CLARA, '#a4552a', '#2d6a4f', '#dceee3', 'corto', { barba: true, gorro: 'boina' }) },
  loli:    { autor: 'Loli Requena', nombre: 'Loli', cuenta: '@cantina_loli', ciudad: 'Alcázar de San Juan', oficio: 'Lleva la cantina de la estación', mania: 'mide el tráfico en cafés', horas: [[6, 12], [16, 21]], avatar: av(MEDIA, '#7b2d26', '#4f7d8c', '#f5e6d3', 'moño', { detalle: 'delantal' }) },
  anselmo: { autor: 'Anselmo de la Torre', nombre: 'don Anselmo', cuenta: '@anselmo_expone_y_solicita', ciudad: 'Salamanca', oficio: 'Reclama. Con buena letra', mania: 'numera las reclamaciones', horas: [[9, 14]], avatar: av(CLARA, '#a9a39a', '#5b3b2c', '#ebe3dc', 'corto', { gafas: true, bigote: true, detalle: 'pluma' }) },
  carla:   { autor: 'Carla en ruta', nombre: 'Carla', cuenta: '@carlaenruta', ciudad: 'Castelló', oficio: 'Enseña rincones con encanto', mania: 'todo tiene encanto', horas: [[11, 15], [19, 23]], avatar: av(CLARA, '#e3b778', '#f29ca3', '#fdeeea', 'largo', { detalle: 'móvil' }) },
  sor:     { autor: 'Sor Asunción', nombre: 'sor Asunción', cuenta: '@convento_junto_a_la_via', ciudad: 'Ávila', oficio: 'Monja. El convento da a la vía', mania: 'encuentra el lado bueno, y si no, lo borda', horas: [[7, 9], [13, 19]], avatar: av(CLARA, '#ffffff', '#4a3b32', '#f1ece4', 'toca', { gafas: true }) },
};

// ───────────────────────────────────────────────────────────── gentilicios
//
// Forma masculina singular; las otras tres salen por regla. Los nombres se buscan sin tildes ni mayúsculas.
// Comprobados en el Diccionario de la lengua española o en Wikidata, salvo los de la última tanda, que son los de uso local.

const G = `
Vitoria:vitoriano;Vitoria-Gasteiz:vitoriano;Albacete:albaceteño;Alicante:alicantino;Almería:almeriense;Ávila:abulense;Badajoz:pacense;Palma:palmesano;
Barcelona:barcelonés;Burgos:burgalés;Cáceres:cacereño;Cádiz:gaditano;Castelló:castellonense;Castelló de la Plana:castellonense;Castellón:castellonense;Ciudad Real:ciudadrealeño;
Córdoba:cordobés;A Coruña:coruñés;Cuenca:conquense;Girona:gerundense;Granada:granadino;Guadalajara:guadalajareño;Donostia:donostiarra;San Sebastián:donostiarra;
Huelva:onubense;Huesca:oscense;Jaén:jiennense;León:leonés;Lleida:leridano;Logroño:logroñés;Lugo:lucense;Madrid:madrileño;Málaga:malagueño;Murcia:murciano;
Pamplona:pamplonés;Ourense:orensano;Oviedo:ovetense;Palencia:palentino;Las Palmas de Gran Canaria:palmense;Las Palmas:palmense;Pontevedra:pontevedrés;Salamanca:salmantino;
Santa Cruz de Tenerife:santacrucero;Santander:santanderino;Segovia:segoviano;Sevilla:sevillano;Soria:soriano;Tarragona:tarraconense;Teruel:turolense;Toledo:toledano;
València:valenciano;Valencia:valenciano;Valladolid:vallisoletano;Bilbao:bilbaíno;Zamora:zamorano;Zaragoza:zaragozano;Ceuta:ceutí;Melilla:melillense;
Santiago:compostelano;Santiago de Compostela:compostelano;Mérida:emeritense;
Jerez:jerezano;Jerez de la Frontera:jerezano;Algeciras:algecireño;San Fernando@11:isleño;El Puerto de Santa María:portuense;Chiclana de la Frontera:chiclanero;
Sanlúcar de Barrameda:sanluqueño;La Línea de la Concepción:linense;Puerto Real:portorrealeño;Arcos de la Frontera:arcense;Ubrique:ubriqueño;Tarifa:tarifeño;
Ronda:rondeño;Antequera:antequerano;Marbella:marbellí;Vélez-Málaga:veleño;Linares:linarense;Úbeda:ubetense;Baeza:baezano;Andújar:andujareño;Bailén:bailenense;
Lucena:lucentino;Montilla:montillano;Cabra:egabrense;Palma del Río:palmeño;Écija:ecijano;Utrera:utrerano;Dos Hermanas:nazareno;Alcalá de Guadaíra:alcalareño;
Lebrija:lebrijano;Guadix:accitano;Baza:bastetano;Loja:lojeño;Moguer:moguereño;Osuna:ursaonense;Cartagena:cartagenero;Lorca:lorquino;Yecla:yeclano;
Molina de Segura:molinense;Elche:ilicitano;Alcoy:alcoyano;Alcoi:alcoyano;Orihuela:oriolano;Villena:villenense;Dénia:dianense;Sagunt:saguntino;Sagunto:saguntino;
Gandia:gandiense;Xàtiva:setabense;Alzira:alcireño;Requena:requenense;Segorbe:segorbino;Figueres:figuerense;Reus:reusense;Tortosa:tortosino;Manresa:manresano;
Sabadell:sabadellense;Terrassa:egarense;Mataró:mataronés;Vic:vigitano;Badalona:badalonés;L'Hospitalet de Llobregat:hospitalense;Igualada:igualadino;Olot:olotense;
Blanes:blandense;Granollers:granollerense;Cervera:cervariense;Calatayud:bilbilitano;Monzón:montisonense;Barbastro:barbastrense;Jaca:jacetano;Fraga:fragatino;
Alcañiz:alcañizano;Tarazona:turiasonense;Caspe:caspolino;Ejea de los Caballeros:ejeano;Canfranc:canfranqués;Tudela:tudelano;Estella-Lizarra:estellés;Estella:estellés;
Tafalla:tafallés;Calahorra:calagurritano;Irun:irunés;Irún:irunés;Eibar:eibarrés;Barakaldo:baracaldés;San Vicente de Barakaldo:baracaldés;Durango:durangués;Portugalete:portugalujo;Tolosa:tolosano;
Castro-Urdiales:castreño;Santoña:santoñés;Gijón:gijonés;Avilés:avilesino;Llanes:llanisco;Vigo:vigués;Ferrol:ferrolano;Monforte de Lemos:monfortino;Ribadeo:ribadense;
Viveiro:vivariense;Ponferrada:ponferradino;Astorga:astorgano;La Bañeza:bañezano;Miranda de Ebro:mirandés;Aranda de Duero:arandino;Medina del Campo:medinense;
Benavente:benaventano;Toro:toresano;Béjar:bejarano;Ciudad Rodrigo:mirobrigense;Venta de Baños:venteño;Briviesca:briviescano;Puebla de Sanabria:sanabrés;
Peñaranda de Bracamonte:peñarandino;Plasencia:placentino;Don Benito:dombenitense;Villanueva de la Serena:villanovense;Trujillo:trujillano;Montijo:montijano;
Talavera de la Reina:talaverano;Alcázar de San Juan:alcazareño;Valdepeñas:valdepeñero;Manzanares:manzanareño;Almagro:almagreño;Sigüenza:seguntino;Ocaña:ocañense;
Alcalá de Henares:alcalaíno;Getafe:getafense;Móstoles:mostoleño;Pinto:pinteño;El Escorial:escurialense;Manacor:manacorense;Eivissa:ibicenco;Ibiza:ibicenco;Maó:mahonés;
Telde:teldense;San Cristóbal de La Laguna:lagunero;Arrecife:arrecifeño;

Rota:roteño;Barbate:barbateño;Fuengirola:fuengiroleño;Nerja:nerjeño;Estepona:esteponero;Martos:marteño;Puente Genil:pontanés;Priego de Córdoba:prieguense;
Carmona:carmonense;Motril:motrileño;Almonte:almonteño;Ayamonte:ayamontino;Isla Cristina:isleño;Lepe:lepero;La Palma del Condado:palmerino;Roquetas de Mar:roquetero;Huércal-Overa:huercalense;
Pozoblanco:pozoalbense;Águilas:aguileño;Cieza:ciezano;Jumilla:jumillano;Caravaca de la Cruz:caravaqueño;Totana:totanero;Alhama de Murcia:alhameño;Hellín:hellinero;Almansa:almanseño;
Villarrobledo:villarrobletano;La Roda:rodense;Caudete:caudetano;Elda:eldense;Benidorm:benidormense;Torrevieja:torrevejense;Utiel:utielano;Vila-real:villarrealense;
Vinaròs:vinarocense;Crevillent:crevillentino;Novelda:noveldense;Sitges:sitgetano;Ripoll:ripollés;Haro:jarrero;Torrelavega:torrelaveguense;Reinosa:reinosano;Laredo:laredano;
Mieres:mierense;Mieres del Camín:mierense;Langreo:langreano;Betanzos:brigantino;Vilagarcía:vilagarciano;Sarria:sarriano;Arévalo:arevalense;Aguilar de Campoo:aguilarense;
Almazán:adnamantino;El Burgo de Osma:burgense;Sahagún:sahagunense;Almendralejo:almendralejense;Zafra:zafrense;Navalmoral de la Mata:moralo;Puertollano:puertollanense;Tomelloso:tomellosero;
Daimiel:daimieleño;Tarancón:taranconero;Villacañas:villacañero;Campo de Criptana:criptanense;Illescas:illescano;Leganés:leganense;Fuenlabrada:fuenlabreño;
Alcorcón:alcorconero;Parla:parleño;Aranjuez:ribereño;Torrejón de Ardoz:torrejonero;Valdemoro:valdemoreño;San Lorenzo de El Escorial:gurriato;Colmenar Viejo:colmenareño;
Majadahonda:majariego;Pozuelo de Alarcón:pozuelero;Alcobendas:alcobendense;Coslada:cosladeño;Ciutadella:ciudadelano;Calamocha:calamochino`;

const sinTilde = t => t.replace(/[áéíóú](?=[^áéíóú]*$)/, c => 'aeiou'['áéíóú'.indexOf(c)]);
/** Las cuatro formas de un gentilicio: { ms, fs, mp, fp }. */
export function formas(g) {
  if (g.endsWith('o')) { const r = g.slice(0, -1); return { ms: g, fs: r + 'a', mp: g + 's', fp: r + 'as' }; }
  if (/[éíóáú][sn]$/.test(g)) { const r = sinTilde(g); return { ms: g, fs: r + 'a', mp: r + 'es', fp: r + 'as' }; }
  const p = g + (/í$/.test(g) ? 'es' : 's');
  return { ms: g, fs: g, mp: p, fp: p };
}
export const plano = t => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** Map<nombre llano (o nombre@provincia), { ms, fs, mp, fp }> */
export const GENTILICIOS = new Map(G.split(';').map(x => x.trim()).filter(Boolean).map(x => {
  const [n, g] = x.split(':'), [lugar, prov] = n.split('@');
  return [plano(lugar) + (prov ? '@' + prov : ''), formas(g)];
}));

/** Cómo se dice un sitio en el andén: nadie espera el tren de «San Cristóbal de La Laguna». */
export const DICHO = {
  'Jerez de la Frontera': 'Jerez', 'Santiago de Compostela': 'Santiago', 'Castelló de la Plana': 'Castelló', 'Vitoria-Gasteiz': 'Vitoria', 'Pamplona/Iruña': 'Pamplona',
  'Donostia/San Sebastián': 'Donostia', 'San Sebastián': 'Donostia', 'Alacant/Alicante': 'Alicante', 'Alacant': 'Alicante', 'Elx/Elche': 'Elche', 'Elx': 'Elche', 'Oviedo/Uviéu': 'Oviedo',
  'Gijón/Xixón': 'Gijón', 'Valencia': 'València', "L'Hospitalet de Llobregat": "L'Hospitalet", 'San Vicente de Barakaldo': 'Barakaldo', 'Talavera de la Reina': 'Talavera',
  'Chiclana de la Frontera': 'Chiclana', 'La Línea de la Concepción': 'La Línea', 'San Cristóbal de La Laguna': 'La Laguna', 'Mieres del Camín': 'Mieres', 'Llangréu/Langreo': 'Langreo', 'Llangréu': 'Langreo',
  'Caravaca de la Cruz': 'Caravaca', 'Ejea de los Caballeros': 'Ejea', 'Alcalá de Henares': 'Alcalá', 'Torrejón de Ardoz': 'Torrejón', 'Estella-Lizarra': 'Estella',
};

export const PROVINCIAS = { '01': 'Álava', '02': 'Albacete', '03': 'Alicante', '04': 'Almería', '05': 'Ávila', '06': 'Badajoz', '07': 'Illes Balears', '08': 'Barcelona', '09': 'Burgos', 10: 'Cáceres', 11: 'Cádiz', 12: 'Castelló', 13: 'Ciudad Real', 14: 'Córdoba', 15: 'A Coruña', 16: 'Cuenca', 17: 'Girona', 18: 'Granada', 19: 'Guadalajara', 20: 'Gipuzkoa', 21: 'Huelva', 22: 'Huesca', 23: 'Jaén', 24: 'León', 25: 'Lleida', 26: 'La Rioja', 27: 'Lugo', 28: 'Madrid', 29: 'Málaga', 30: 'Murcia', 31: 'Navarra', 32: 'Ourense', 33: 'Asturias', 34: 'Palencia', 35: 'Las Palmas', 36: 'Pontevedra', 37: 'Salamanca', 38: 'Santa Cruz de Tenerife', 39: 'Cantabria', 40: 'Segovia', 41: 'Sevilla', 42: 'Soria', 43: 'Tarragona', 44: 'Teruel', 45: 'Toledo', 46: 'València', 47: 'Valladolid', 48: 'Bizkaia', 49: 'Zamora', 50: 'Zaragoza', 51: 'Ceuta', 52: 'Melilla' };

/** Lo que lleva Remedios en el táper, por riguroso turno. */
export const TAPERES = ['las croquetas', 'el pisto', 'las lentejas', 'la tortilla', 'las albóndigas', 'los pimientos rellenos', 'el arroz con leche', 'las empanadillas', 'el conejo al ajillo', 'la pipirrana', 'las torrijas', 'el bacalao con tomate', 'los garbanzos con espinacas', 'las berenjenas rellenas'];

// ───────────────────────────────────────────────────────────── frases

export const FRASES = `
## retraso
nerea -1 [h=7-8 prod=AVE,AVLO,Avant,Intercity] {eltren} de las {horaTren} viene con {min} minutos. El profesor de las ocho ya no me pregunta por qué llego tarde. Me pregunta en qué vía.
> tenfe -1 Hola, {quien}: sentimos las molestias. ¿Nos indica número de tren, coche, plaza y por qué considera usted que {min} minutos son un retraso?
> nerea -1 Coche 3, plaza 7A y porque tengo reloj.
nerea -1 {min} minutos parados antes de {destino}. He estudiado más en esta vía que en la biblioteca. Si apruebo, invito al semáforo.
inigo -1 [h=9-10] Reunión en {destino} a las diez. El tren lleva {min} minutos de retraso. He cerrado la venta por teléfono, la posventa y la cena de Navidad.
inigo -1 Llevo {min} minutos diciéndole «estoy llegando» al cliente de {destino}. Técnicamente, desde que salí de {origen}, es verdad.
reme -1 {min} minutos de retraso y yo con {taper} en el regazo. Todo era para mi nieto. Ahora es del vagón.
> nerea 0 Confirmo. Gracias, Remedios. Si se repite el retraso, avise con tiempo.
jacinto 0 Para los que decís «el tren va tarde»: va tarde la circulación. El tren, como tren, está estupendo. {min} minutos, por cierto.
eutimio -1 {eltren}, con {min} minutos de retraso. En mi pueblo a eso lo llamamos «horario de verano».
aurelio -1 {min} minutos. Antes también nos retrasábamos, pero bajábamos a la cantina y volvíamos con la vía libre y medio queso.
aurelio -2 [min>=40] Con {min} minutos, en mis tiempos el jefe de estación salía a dar la cara. Y la traía lavada.
sonia -2 {min} minutos de retraso con la niña, el carrito, la bolsa y un globo de helio. El globo es el único que ha estado a la altura.
rodri -1 {min} minutos de retraso, justo lo que tardo en cantar el tema {tema}. Se lo he cantado al vagón. Una señora ha pedido silencio administrativo.
joost -1 En Utrecht, con {min} minutos de retraso, alguien sale a dar explicaciones. Aquí ha salido un señor a fumar. También ayuda.
paloma -1 {min} minutos de retraso. Vosotros lo llamáis incidencia. Yo lo llamo merienda: la gente nerviosa suelta más miga.
tomas -1 [prod=AVE,AVLO,Avant,Intercity,Regional] He pasado por los coches anunciando {min} minutos de retraso. En el 1 me han dado las gracias. En el 3, un suspiro. En el 5, una clase de Derecho.
yoli -1 [prod=AVE,Intercity] Con el retraso se acaba primero el café, luego la tortilla y después la educación. Llevamos {min} minutos: vamos por la tortilla.
yoli -1 [min>=30 prod=AVE,Intercity] {min} minutos de retraso. Ya no queda tortilla.
pau -1 Excusa número {excusa} para mi jefe: el tren. Es verdad, pero después de las otras {excusas} ya no me cree ni con foto del panel.
lucia -1 {min} minutos parados. En la reunión creen que se me ha congelado la cámara. No: me he congelado yo, mirando el mismo almendro.
dani -1 {min} minutos de retraso. El contrabajo y yo hemos improvisado en el andén. Hemos sacado tres euros con veinte y una tarjeta de transporte caducada.
maca -1 Dice la pantalla que {min} minutos. La misma pantalla que lleva desde Reyes diciendo que hoy es martes. Le creo lo primero.
suso -1 ¿Viene tarde {eltren}? Depende. Si es el de las {horaTren}, {min} minutos. Si es el de ayer, bastante más.
chicas -1 {min} minutos de retraso. En el vagón 7 hemos arreglado ya dos matrimonios y roto uno. Que no corra.
anselmo -1 Reclamación n.º {reclamacion}. Expone: que {eltren} llegó {min} minutos tarde. Solicita: que se los devuelvan. No el dinero: los minutos.
> tenfe -1 Estimado {quien}: hemos recibido su reclamación. Le responderemos en un plazo de 30 días, contados desde que la encontremos.
sor -1 {min} minutos de espera. He rezado por el maquinista, por el del puesto de mando y por quien diseñó estos bancos. Por ese, dos veces.
voz -1 ÚLTIMA HORA. {eltren} llega {min} minutos tarde. Testigos presenciales declaran que «bueno, ya está aquí».
voz -1 {lalinea}, al {puntualidad} % de puntualidad. Los vecinos han dejado de mirar el reloj y han empezado a mirar el calendario.
dato -1 Dato: en {lalinea} llega a su hora el {puntualidad} % de los trenes. El resto llega a la hora de otro.
dato -2 [punt<60] Dato: {lalinea}, {puntualidad} % de puntualidad. Tirando una moneda se acierta casi igual, y la moneda no pide que disculpe las molestias.
reloj -1 Anuncian {min} minutos de retraso. Yo llevo parado a las 10:10 desde 1987. Os falta perspectiva.
candela -1 Mi madre dice que {min} minutos no es nada. Cuando tardo {min} minutos en ponerme los zapatos no dice eso.
alex -1 Relación a distancia: {km} kilómetros. Retraso de hoy: {min} minutos. Me ha dado tiempo a discutir, a disculparme y a volver a discutir. Todo por el chat.
> alex -1 Actualización: Noa dice que en el segundo asalto tenía yo razón. Que no corra el tren.
xuacu -1 ¿{min} minutos? En la vía estrecha eso es llegar con tiempo de echar un culín.
loli -1 Retraso de {min} minutos: cuarenta cafés, doce pinchos de tortilla y un señor que quería hablar con el responsable. Le he puesto un café.
carla -1 Iba a enseñaros el atardecer llegando a {destino}. Con {min} minutos de retraso, os enseño una farola. Tiene su encanto.
fatima -1 [h=8-9] Salgo de guardia y {eltren} trae {min} minutos. He visto esperas más cortas en urgencias. No muchas, no nos vengamos arriba.
marta -1 {min} minutos de retraso. En bici habría tardado más, pero llegaría sudada y con la razón.
vicent -1 [min>=15 min<=22] {min} minutos de retraso. Justo lo que tarda el arroz. No digo que alguien ahí dentro esté cocinando. Digo que huelo el sofrito.
elena -1 {min} minutos parados. He señalado por la ventana y he dicho «eso es un páramo». Ya tengo siete alumnos y uno me ha pedido los apuntes.
fulgen -1 Cuarenta años en el campo y sé cuándo va a llover. Cuándo llega {eltren} no lo sabe ni el que lo conduce. Hoy, {min} minutos.
mila -1 Un retraso de {min} minutos no es culpa de nadie: es un cruce, una aguja y un tren que espera a otro. Vamos, como una familia.
ramon -1 He visto {eltren} parado en mitad del campo. Me ha dado las largas. {min} minutos llevaba ahí. Le he pitado por compañerismo.
pueblo -1 Soy {pueblo}. {eltren} trae {min} minutos. Aquí lo esperamos igual, que a esta hora no tenemos otra cosa.
joost -1 {min} minutos de retraso. He preguntado a un {destino:ms} si esto es normal. Me ha dicho que no, y se ha sentado con mucha práctica.
maca -1 {min} minutos de retraso. Los {destino:mp} del vagón ya se han organizado: uno lleva la cuenta de los minutos y otro, el chorizo.
aitana -1 {min} minutos de retraso. En la montaña, si llegas tarde, te espera la niebla. Aquí te espera un panel. La niebla informa mejor.
xuacu -1 Dicen que {min} minutos. En la vía estrecha preguntas «¿viene?» y te contestan «venir, viene». Es una información muy completa.

## r:retraso
tenfe -1 Hola, {quien}: su tren no llega tarde. Está disfrutando usted de {min} minutos de viaje adicionales y sin coste.
tenfe -1 Hola, {quien}: trasladamos su comentario al departamento correspondiente. El departamento correspondiente también viaja en ese tren.
tenfe -1 Hola, {quien}: el retraso se debe a causas ajenas. En cuanto sepamos ajenas a quién, se lo decimos.
tenfe -1 Hola, {quien}: gracias por su paciencia. No nos consta que la haya ofrecido, pero la hemos tomado.
tenfe -1 Hola, {quien}: el servicio se presta con normalidad. La normalidad lleva hoy {min} minutos.
tenfe -1 Hola, {quien}: puede solicitar la indemnización en la web, en la aplicación o en ventanilla, de 9:00 a 9:20.
eutimio -1 ¿Con {min} minutos te quejas, {quien}? El mío pasa mañana.
reme 0 ¿Has comido, {quien}? Que tengo aquí {taper} y hay para dos.
suso 0 ¿Y si no llega él tarde, {quien}, sino que saliste tú temprano?
joost 0 Anoto: «{min} minutos» en español se dice «ahora mismo».
paloma 0 {quien}, ¿ese bocadillo te lo vas a comer entero?
tomas -1 {quien}, estoy dos coches más atrás. A mí tampoco me lo han dicho.

## puntual
nerea 2 {eltren} ha llegado a su hora. A la suya, a la del panel y a la de mi móvil. Llevaban desde primero sin ponerse de acuerdo.
inigo 1 He llegado puntual a {destino} y no tenía preparada la reunión. Contaba con media hora de retraso. Estas cosas se avisan.
reme 1 Hemos llegado tan puntuales a {destino} que mi nieto no estaba. Ya no falla el tren. Ahora falla la familia.
> suso 0 El nieto llegó a la hora de siempre, Remedios. La que corre es usted.
jacinto 1 {puntualidad} % de puntualidad en {lalinea}. Lo he apuntado en la libreta a boli. A boli solo apunto lo que me creo.
aurelio 2 {eltren}, en hora. Eso no lo hace la máquina, lo hace la mano. Mi saludo al compañero: ha frenado como quien posa un vaso.
sonia 1 El tren ha sido puntual y me ha pillado cerrando el carrito con el pie. Por una vez, la que llegaba tarde era yo.
rodri 1 {eltren} ha sido tan puntual que no me ha dado tiempo a repasar el tema {tema}. Voy a impugnarlo.
joost 2 {eltren} ha salido al minuto exacto. He mirado mi reloj, he mirado al señor de al lado y nos hemos dado la mano. En mi país no tocamos a nadie.
paloma 1 {eltren}, en hora. Andén vacío. Cero migas. La puntualidad está acabando con mi comunidad.
tomas 1 Ni una queja hoy en {eltren}. He pasado dos veces por si acaso. Un señor me ha preguntado si ocurría algo.
yoli 1 [prod=AVE,Intercity] Un {puntualidad} % en hora: menos cafés, más propinas. No sé hacer la cuenta, pero duermo mejor.
pau 2 Excusa número {excusa}: no tengo. El tren ha llegado a su hora. He subido a la oficina despacio, por no sentar precedente.
lucia 1 Llego a {destino} antes de que acabe la videollamada. He tenido que fingir un túnel para poder bajarme.
> tomas 1 En ese tramo no hay túneles, Lucía. No he dicho nada.
maca 2 Ha llegado {eltren} a su hora y una señora ha empezado a aplaudir. Yo no he sido. Yo he seguido el compás.
suso 1 Llegó a la hora. Ahora bien, a la hora de quién, eso ya es otra conversación.
chicas 1 Tan puntual ha sido {eltren} que nos hemos quedado sin saber cómo acabó lo de la cuñada de Pilar. Más despacio, por favor.
anselmo 2 Reclamación n.º {reclamacion}. Expone: que {eltren} llegó en punto y el firmante no estaba preparado. Solicita: aviso previo si piensan reincidir.
> tenfe 1 Estimado {quien}: lamentamos la puntualidad. Estudiaremos las causas.
sor 2 {eltren}, a su hora. No lo llamo milagro porque luego hay que rellenar un expediente larguísimo.
voz 2 INSÓLITO. {eltren} llega a la hora anunciada. La redacción no tenía plantilla para este titular.
dato 2 Dato: {puntualidad} % de puntualidad en {lalinea}. Mejor que el pan, que el fontanero y que la primavera.
reloj 2 [h=10] Son las 10:10. {eltren} ha entrado en punto y yo también. Llevaba años preparándome para esto.
candela 2 Hoy el tren ha sido puntual y he saludado al maquinista. Me ha contestado con la bocina. ME HA CONTESTADO CON LA BOCINA.
> aurelio 2 Eso no se hace por cumplir, Candela. Eso se hace cuando se ve a un compañero.
alex 1 El tren, en hora. Noa, en el andén. Yo, sin el discurso preparado, porque contaba con quince minutos más.
xuacu 1 {eltren}, puntual. Por si alguien de la vía estrecha lo está leyendo: se puede, eh.
loli 1 {lalinea}, al {puntualidad} % de puntualidad. Ya nadie se queda a hacer tiempo con un café. Me alegro por el país. Por la caja, menos.
eutimio 1 {lalinea} va al {puntualidad} % de puntualidad. No sé a qué viene tanta prisa, pero se agradece.
mila 2 {puntualidad} % en hora en {lalinea}. Nadie felicita nunca al gráfico de trenes. Felicidades, gráfico.
fatima 1 [h=8-9] Salgo de guardia, piso el andén y {eltren} entra a la vez que yo. Casi lloro. Llevo catorce horas despierta, pero casi lloro.
carla 1 He llegado tan puntual a {destino} que no me ha dado tiempo ni a peinarme. Contenido real, sin filtros y en hora.
tenfe 1 [punt<100] El {puntualidad} % de los trenes de {lalinea} llega a su hora. Al {resto} % restante le mandamos un abrazo y un formulario.
dani 1 {eltren}, a tempo. Ni adelantado ni arrastrado. He tocado con baterías que ya quisieran.
elena 1 Hoy {eltren} ha llegado a la hora y yo también a clase. Los alumnos lo han vivido como una traición.
carla 1 {eltren}, en hora. Los {destino:mp} ni se han inmutado. Dicen que ya iba siendo hora. Nunca mejor dicho.
tenfe 1 Los {destino:mp} han llegado hoy a su hora. Rogamos que no cunda el pánico.
aitana 1 {eltren}, en hora. He llegado con tanta luz que se veía el camino entero. No sé si subirlo o quedarme mirándolo.

## r:puntual
tenfe 1 Hola, {quien}: gracias por su mensaje. Lo hemos imprimido.
tenfe 1 Hola, {quien}: nos alegra que le haya gustado. No se acostumbre: es una recomendación, no una amenaza.
eutimio 0 {quien}, no lo digas muy alto, que se enteran.
jacinto 1 {quien}, ¿a qué hora exacta? Es para la libreta. Con segundos, si puede ser.
reloj 1 No es para tanto, {quien}. Yo acierto dos veces todos los días.

## lleno
nerea -1 {eltren}, al {ocup} %. He viajado de pie, abrazada a la mochila y al codo de un desconocido. Ya nos felicitamos los cumpleaños.
inigo 0 [prod=AVE,Intercity] Tren completo a {destino}. En la preferente también. He compartido mesa con un señor que vende tuercas. Yo vendo tornillos. Esto es el destino.
reme 0 Va tan lleno {eltren} que el táper lo lleva un muchacho, el bolso otro y a mí me lleva la corriente.
jacinto -1 [trenes>1] {ocup} % de ocupación en {lalinea}. Con {trenes} por sentido no da. Esto no lo digo yo, lo dice la división.
sonia -2 He intentado subir el carrito a {eltren}. Imposible. Nos hemos quedado en el andén diciendo adiós, como si despidiéramos a un barco.
rodri -1 {eltren}, al {ocup} %. Es más fácil sacar plaza en la Administración. Y llevo {intento}.
joost -1 En mi país, cuando un tren va lleno, ponen otro. Se lo he contado al señor de al lado. Muy al lado.
paloma 0 Andén lleno para {destino}. Ochocientos zapatos y ni una miga sin pisar. Así no se puede trabajar.
tomas -1 Para revisar {eltren} he tenido que pedir permiso, perdón y paso, por ese orden. Y en el coche 3, auxilio.
yoli -1 [prod=AVE,Intercity] Va tan lleno que nadie llega al coche cafetería. Me mandan los pedidos de boca en boca. Me ha llegado «un cura con leche».
> sor 0 Si es el que yo pienso, lo toma solo.
pau -1 [prod=Cercanías] La megafonía dice que cabemos todos. Cabemos si soltamos el aire a la vez.
lucia -1 Reunión importante, de pie y en el pasillo de {eltren}. He compartido pantalla con once personas. Ninguna era de mi empresa.
dani 0 {eltren}, al {ocup} % y yo con el contrabajo. Una señora me ha preguntado si no podía tocar la flauta. Todas las semanas, la misma señora.
marta -1 {eltren} va lleno y la bici no entra. He propuesto plegarme yo.
maca -1 Que no cabe un alfiler en {eltren}. He visto la Madrugá con más sitio.
suso -1 ¿Va lleno {eltren}? Depende de si respiras.
chicas 0 Tren completo. Tenemos el vagón 7 entero menos un asiento, y en ese hay un señor. No sabe dónde se ha metido.
> chicas 1 Actualización: el señor lleva dos manos ganadas y sabe lo de la cuñada de Pilar.
elena -1 Densidad de {eltren}: cuatro personas por metro cuadrado. Densidad de la provincia de Soria: nueve por kilómetro cuadrado. Redistribuyamos.
anselmo -1 Reclamación n.º {reclamacion}. Expone: que compró un asiento para {destino} y recibió una experiencia. Solicita: el asiento.
sor 0 Con {eltren} al {ocup} %, hoy he amado al prójimo como a mí misma. No se distinguía dónde acababa cada uno.
voz -1 DEMANDA HISTÓRICA. {eltren} va al {ocup} %. Los que van de pie piden más trenes. Los que van sentados, más discreción.
dato -1 [trenes>1] Dato: {lalinea} va al {ocup} % con {trenes} por sentido. Uno más al día bajaría la ocupación y la tensión arterial.
dato -1 [trenes=1] Dato: {lalinea} va al {ocup} % con un solo tren al día. Lo contrario de «uno» se llama «dos» y está al alcance de cualquiera.
candela 0 En {eltren} no había sitio y un señor me ha dejado sentarme en su maleta. La maleta era cómoda. El señor, regular.
alex 0 [prod=AVE,AVLO,Avant,Intercity] Último billete a {destino}: junto al baño, de espaldas y al lado de una despedida de soltero. Si esto no es amor, que me lo expliquen.
loli 1 Con {eltren} a reventar vendo el triple. No digo que no pongan más trenes. Digo que no hay prisa.
fatima -1 Me he dormido de pie en {eltren}. No me he caído. No había hacia dónde.
carla -1 Rincón con encanto: el hueco entre dos coches de {eltren}. Íntimo, ventilado y con aforo para nueve.
aurelio 1 Un tren lleno pesa distinto, frena distinto y huele distinto. Pero da gusto llevarlo. Lo otro es pasear asientos.
alcaldia 1 Desde la Alcaldía celebramos que {eltren} vaya al {ocup} %. Lo celebraríamos más con otro detrás.
eutimio 0 ¿Que {eltren} va lleno? Mandadnos lo que os sobre. Aquí cabemos todos y quedan dos vagones para los abrigos.
mila -1 {lalinea}, al {ocup} %. Meter otro tren ahí es como meter otra silla en Nochebuena: parece imposible hasta que llega la prima.
tomas 0 {eltren}, al {ocup} %. Un {destino:ms} me ha ofrecido su asiento para que descansara. En doce años es la primera vez. No he sabido qué decir y le he pedido el billete.
aitana -1 [prod=Regional,Intercity] {eltren} va hasta arriba. Dieciséis mochilas de setenta litros. Cada vez que alguien se gira, cambia el paisaje.
vicent -1 {eltren} al {ocup} %. Apretados y a fuego lento. Un cuarto de hora más y hacemos socarrat.

## r:lleno
tenfe -1 Hola, {quien}: le recordamos que ir de pie favorece la circulación. La suya. La del tren la llevamos nosotros.
tenfe 0 Hola, {quien}: nos encanta que nos elija tanta gente. A la vez no lo habíamos previsto.
tenfe -1 Hola, {quien}: hemos tomado nota. La ha tomado un compañero que iba en el pasillo.
reme 0 {quien}, cuando llegues a la puerta, pregunta por la señora del táper. Te guardo medio asiento.
paloma 0 {quien}, si vais tan apretados, que alguien suelte el bocadillo. Por espacio.
eutimio 0 Qué bonito, {quien}. Gente.

## vacio
nerea 0 Voy sola en el vagón hasta {destino}. He estrenado los cuatro asientos, la mesa y la voz. Muy buena acústica.
inigo -1 {eltren}, vacío. He puesto la chaqueta en un asiento, el maletín en otro y las previsiones de venta en un tercero, tumbadas.
reme 0 Íbamos tres en {eltren}. Les he dado de comer a los otros dos. Uno era el revisor.
> tomas 0 Que conste en acta: excelente. Que no conste en acta: repetí.
jacinto -1 {eltren}, al {ocup} %. Antes de que nadie diga «quitadlo»: mirad a qué hora pasa. A lo mejor lo que sobra es el horario.
eutimio -1 Dicen que {eltren} va vacío. A esa hora también está vacía la plaza y a nadie se le ha ocurrido suprimirla.
aurelio -1 Un tren vacío pesa poco y entristece mucho. {eltren} va al {ocup} %. Yo tocaba la bocina igual.
joost 0 Vagón entero para mí hasta {destino}. En mi país esto se cobra aparte. Aquí me ha saludado hasta el aire acondicionado.
paloma -1 Cuatro viajeros para {destino} y ninguno con bocadillo. Exijo saber qué estrategia comercial es esta.
tomas -1 He revisado {eltren} en dos minutos. He vuelto a pasar por hacer ejercicio. El señor del coche 2 ya me tutea.
yoli -1 [prod=AVE,Intercity] Hoy en la barra: dos cafés y una conversación de ochenta kilómetros. El margen es malo. La clienta, estupenda.
lucia 0 [prod=AVE,AVLO,Avant,Intercity] {eltren}, casi vacío: silencio, enchufe y cobertura. He trabajado tanto que me he asustado y he puesto música.
dani 0 Por fin: el contrabajo, sentado y con ventanilla. {eltren} iba vacío. Está insoportable desde entonces.
marta 0 Nadie en {eltren}. La bici ha ido donde ha querido. Yo, donde me ha dejado ella.
suso 0 Íbamos dos en el vagón. El otro se bajó. Desde entonces hay tensión.
chicas 0 {eltren} iba vacío. Ya no: somos doce, traemos baraja y vamos hasta el final.
elena 0 Yo sola en {eltren}. He explicado los climas de España al respaldo de delante. Ha atendido mejor que 2.º B.
anselmo -1 Reclamación n.º {reclamacion}. Expone: que viajó solo en {eltren} y nadie le cedió el paso. Solicita: público.
sor 0 Vagón vacío hasta {destino}. He guardado silencio por costumbre y por no despertar a los asientos.
voz -1 {eltren} circula al {ocup} %. Preguntado por la situación, el único viajero responde que está ocupado. Él. El asiento, no.
dato -1 Dato: {lalinea} va al {ocup} %. Hay tres remedios: tren más corto, mejor hora o mejor precio. El cuarto, quitarlo, no tiene marcha atrás.
candela 1 Éramos tan pocos en {eltren} que el revisor me ha dejado anunciar las paradas. He dicho «próxima estación» con voz de mayor.
loli -1 Hoy de {eltren} se ha bajado uno. Le he hecho un bocadillo como para cuarenta. La inercia.
alex 0 [prod=AVE,AVLO,Avant,Intercity] Vagón vacío hasta {destino}. He ensayado lo que le voy a decir a Noa. El asiento 12A opina que es sincero, pero largo.
ramon -1 He visto pasar {eltren} con más ventanillas que gente. Yo llevo veinticuatro toneladas de yogur. Alguien tendría que presentarnos.
alcaldia -1 Vecinas, vecinos: {eltren} viene al {ocup} %. Si no lo usamos, nos lo quitan. Yo mañana lo cojo dos veces, y eso que en {origen} no tengo nada que hacer.
pueblo -1 Soy {pueblo}. {eltren} llega casi vacío, pero llega. Que no cuenten solo los que trae. Que cuenten las luces que no se apagan.
carla 0 Tip de viaje: {eltren} va tan vacío que puedes elegir ventanilla según de dónde te dé la luz. Yo he usado cuatro.
fatima 1 {eltren} iba vacío. He dormido en tres asientos, con el abrigo de manta. Mejor que en casa. No se lo digáis a mi casa.
mila -1 Un tren al {ocup} % ocupa la misma vía que uno lleno. Lo sé yo, lo sabe el gráfico y lo sabe el mercancías que espera detrás.
joost 0 En {eltren} íbamos dos: un {destino:ms} y yo. Al llegar ya éramos compadres y yo tenía invitación para una boda.
aitana -1 [prod=Regional] Íbamos dos en {eltren}: yo y un perro de rescate. Él viajaba en acto de servicio. Yo también debería haber dicho eso.
xuacu -1 {eltren}, al {ocup} %. Aquí a un tren así lo llamamos «de confianza»: al que falta se le guarda el sitio.

## r:vacio
tenfe -1 Hola, {quien}: gracias por viajar con nosotros. Lo decimos de una en una, porque se puede.
tenfe 0 Hola, {quien}: a los trenes vacíos los llamamos «trenes con potencial». Este tiene muchísimo.
eutimio -1 No lo digas muy alto, {quien}, que nos lo quitan.
inigo 0 {quien}, ¿ese asiento de enfrente está libre? Es por comentarte un asunto de tornillería.

## estacionNueva
reme 1 Estación nueva en {pueblo}. Ya tengo dónde esperar sentada a que venga alguien a verme. El que venga o no, eso ya no es cosa de ten fe.
jacinto 1 Estrenada la parada de {pueblo}. He ido solo a bajarme, mirar el cartel y volver a subir. No tengo que dar explicaciones.
> tomas 1 Me las dio durante cuarenta minutos.
aurelio 1 Parada nueva en {pueblo}. Una curva de frenado más que aprenderse. A los jubilados no nos llama nadie para probarla. Yo tengo libre el jueves. Y el resto.
joost 1 En el mapa de la red ahora hay un puntito que pone {pueblo}. He ido. El puntito, al natural, es más grande.
paloma 2 Inauguran estación en {pueblo}. He mandado a mi prima de avanzadilla. Informa: vigas buenas, gente confiada, bollería por determinar.
alcaldia 2 Hoy {pueblo} tiene parada. He cortado la cinta a la tercera, que las tijeras eran las de la peluquería. Gracias, Conchi.
pueblo 2 Soy {pueblo} y desde hoy salgo en los paneles. Me han escrito bien y todo.
mila 1 Estación nueva en {pueblo}. Consejo de factora: lo primero, un banco al sol. Lo segundo, un reloj que ande. Lo tercero, aprenderse los nombres.
> reloj 0 Lo segundo lo he leído.
voz 2 HISTÓRICO. {pueblo} estrena parada. Los vecinos, divididos entre la emoción y dónde se aparca.
dato 1 [hab>1] Nueva parada en el mapa: {pueblo}, {habitantes} habitantes. Uno de ellos, seguro, la habría puesto más cerca.
eutimio 1 Parada nueva en {pueblo}. Enhorabuena, de corazón. Un consejo: el horario, miradlo poco y con cariño.
candela 1 Han puesto estación en {pueblo}. Cuando yo sea maquinista pararé ahí muy suave, para que no se despierten los bebés.
carla 1 Rincón secreto: la estación nueva de {pueblo}. Lo acabo de publicar, así que secreto ya no es. Perdón a los {pueblo:mp}.
loli 1 Estación nueva en {pueblo}. A quien ponga la cantina: el secreto es el pan, y no fiar antes de las nueve.
suso 1 ¿Hacía falta una estación en {pueblo}? Depende. ¿Usted vive en {pueblo}?
elena 1 Pregunta de examen: ¿dónde está {pueblo}? Respuesta: provincia de {provincia}. Desde hoy también vale «donde para el tren».
sor 1 Estación nueva en {pueblo}. Donde hay un banco, una sombra y alguien que espera, ya hay media ermita.
tenfe 1 Bienvenidos a la red, {pueblo}. Recuerden: antes de entrar, dejen salir. Y antes de salir, dejen de grabar.
chicas 1 Estación nueva en {pueblo}: ya tenemos excursión para el jueves. No sabemos qué hay. Algo habrá. Y si no, llevamos la baraja.
nerea 1 Tren nuevo en el tablón: ahora para en {pueblo}. Una de mi clase es de allí. Hoy ha llegado antes que la profesora y no sabía dónde meterse.
reme 2 Estación nueva en {pueblo}. Las {pueblo:fp} han llevado bizcocho y yo {taper}. Ha habido intercambio. He salido ganando.
voz 2 Los {pueblo:mp} estrenan estación. El primer billete lo ha comprado una {pueblo:fs} de 84 años. Solo ida. «La vuelta, ya veremos».
tenfe 1 Saludamos a los {pueblo:mp}. Desde hoy pueden quejarse como todo el mundo: con número de tren.

## r:estacionNueva
tenfe 1 Hola, {quien}: gracias. La estación está nueva. Por favor, no apoyen el pie en la pared hasta el lunes.
paloma 1 {quien}, ¿hay panadería cerca? Pregunto por una amiga.
jacinto 1 {quien}, ¿alguien ha apuntado el punto kilométrico? Es importante. Para mí.

## obraEmpieza
carmen 1 Empezamos en «{obra}». Primer día: casco, botas y un señor jubilado en la valla con las manos atrás. Ya está el equipo completo.
> aurelio 1 El de la valla soy yo. La zanja va torcida.
aurelio 1 Han empezado «{obra}». Ya he elegido valla. Da sombra hasta las once.
voz 1 ARRANCAN LAS OBRAS de «{obra}». Fecha de fin prevista: {finObra}. La redacción ha recortado el titular para mirarlo entonces.
nerea 1 Empieza «{obra}» y terminará en {finObra}. Yo también espero terminar en {finObra}. A ver quién cumple.
jacinto 1 [kmObra>=2] «{obra}»: {kmObra} kilómetros. He pedido el plano, el perfil longitudinal y, si puede ser, un póster.
eutimio 0 Dicen que empieza «{obra}». Yo me lo creeré cuando vea la hormigonera. Y a la hormigonera, cuando la vea girar.
sor 1 Comienza «{obra}». Encomendada queda. Lo último que encomendamos así fue una catedral: quedó preciosa, pero tardó.
paloma 1 Andamios en «{obra}». Por fin alguien construye vivienda para jóvenes.
joost 1 He buscado «obra» en el diccionario: puede ser una construcción o un teatro. He ido a ver «{obra}». Seis señores mirando. Teatro.
ramon 1 Primeras tierras de «{obra}». Ya he hecho tres viajes con zahorra. Un camionero haciendo vía. Si me viera mi padre.
suso 0 ¿Cuándo acaba «{obra}»? La pregunta no es cuándo. La pregunta es si lo veremos juntos.
tenfe 1 Iniciamos «{obra}». Disculpen las molestias: las de hoy y las que ya tenemos planificadas.
rodri 1 Hoy empieza «{obra}». Plazo: {finObra}. Me lo pongo de límite para sacar la plaza. Que se den prisa, pero sin presionarme.
fulgen 1 Van a hacer «{obra}». Con que luego quepa un vagón de lechugas, yo le llevo el almuerzo a la cuadrilla.
loli 1 Empieza «{obra}»: sesenta bocadillos de lomo al día. Yo de ancho de vía no sé, pero de desarrollo regional entiendo bastante.
candela 1 Van a construir «{obra}». He ofrecido mi excavadora. Es pequeña, pero es de metal.
> carmen 2 Candela, tu excavadora está contratada. Trae casco.
dato 1 [kmObra>=5 metros>=2] Empieza «{obra}»: {kmObra} kilómetros. Para llegar a tiempo tocan unos {metros} metros al día. Que nadie pestañee.
alcaldia 1 Empieza «{obra}». He puesto la primera piedra. La segunda, tercera y siguientes las pondrá gente que sabe.
xuacu 0 Empieza «{obra}». Que alguien mida el túnel antes de encargar el tren. O el tren antes de encargar el túnel. Pero que alguien mida algo.

## r:obraEmpieza
tenfe 1 Hola, {quien}: la obra durará lo previsto. Lo previsto se prevé de nuevo cada trimestre.
suso 0 {quien}, empezar, empiezan todas.
aurelio 1 {quien}, si vienes a la valla, trae silla. Las buenas ya están cogidas.

## obraAvanza
carmen 1 «{obra}», al {avance} %. Hoy hemos echado balasto. No es vistoso, pero prueba tú a dormir sin colchón.
aurelio 1 Parte desde la valla: «{obra}», al {avance} %. Hoy han traído una grúa nueva. Hemos aplaudido los tres.
dato 1 «{obra}», al {avance} %. Por comparar: mi actualización del sistema lleva desde el lunes al 99.
eutimio 1 He ido a ver «{obra}». Van al {avance} %. Lo he comprobado yo: he contado traviesas hasta que me han llamado a comer.
voz 1 «{obra}» alcanza el {avance} %. El {falta} % que falta está, según fuentes de la obra, «ahí mismo».
sor 1 «{obra}» va al {avance} %. Desde la ventana del coro se ve la grúa. Hemos cambiado de sitio en el coro.
mila 1 «{obra}», al {avance} %. Ya le he hecho hueco en el gráfico. A lápiz, que una tiene años de oficio.
paloma 0 «{obra}», al {avance} %. Le estamos cogiendo cariño al andamio. Que no corran.
loli 1 «{obra}», al {avance} %. Lo sé por los bocadillos: al principio los piden de lomo y al final, de jamón. Vamos por el queso.
candela 1 He pasado por «{obra}» y he saludado a una señora con casco. Me ha saludado con una llave inglesa. Va al {avance} %, me ha dicho.
rodri 0 «{obra}» va al {avance} % y yo voy por el tema {tema} de 90. Hago el cálculo en el tren, para no estar solo con él.

## obraEterna
nerea -1 «{obra}» y mi carrera empezaron más o menos a la vez. Vamos las dos al {avance} %.
aurelio -1 Llevo {anyosObra} en la valla de «{obra}». El capataz ya me pregunta las dudas a mí.
sor -1 En el convento no tenemos prisa para nada. Con «{obra}» estamos empezando a entender a la gente que sí.
eutimio -1 {anyosObra} de «{obra}». Ya la usamos para dar indicaciones: «la obra, y luego a la derecha». Cuando acabe nos vamos a perder todos.
paloma -1 «{obra}» lleva {anyosObra}. En ese andamio he criado a nueve generaciones. Si ahora lo quitan, es un desahucio.
joost -1 Vine a España una semana, a ver acabada «{obra}». Eso fue hace {anyosObra}. Ya soy socio de una peña.
suso -1 ¿Está acabada «{obra}»? Está empezada con muchísima convicción.
voz -1 ANIVERSARIO. «{obra}» cumple {anyosObra} en obras. Habrá tarta para los que sigan en la cuadrilla.
dato -1 «{obra}», al {avance} % tras {anyosObra}. A este ritmo acabaría en {proyeccion}. No es una opinión, es una regla de tres.
jacinto -1 El plano que guardo de «{obra}» ya es pieza de coleccionista. La obra, no: la obra sigue en catálogo.
rodri -1 «{obra}» y yo nos tomamos las cosas con calma. Ella, {anyosObra}. Yo, {intento}. Ya casi nos saludamos.
sonia -1 [anyosObra>=2] Cuando empezó «{obra}» la niña iba en carrito. Hoy ha pasado por delante en patinete y ha dicho: «¿Otra vez?».
loli -1 {anyosObra} dando de comer a la cuadrilla de «{obra}». Se han casado dos. Entre ellos. Preciosa boda, casco blanco.
anselmo -1 Reclamación n.º {reclamacion}. Expone: que «{obra}» lleva {anyosObra}. Solicita: verla. Firma: con pulso todavía firme, pero no por mucho tiempo.
tenfe -1 «{obra}» avanza según el calendario previsto. El calendario previsto se actualizará próximamente.
carmen -1 Me preguntáis por qué tarda «{obra}». Hemos encontrado agua, roca, un yacimiento y un recurso. El yacimiento es lo que menos ha tardado: solo tiene dos mil años.
candela -1 [anyosObra<=3] «{obra}» lleva {anyosObra}. En ese tiempo he crecido un palmo. Alguien no se está esforzando.
carla -1 Os enseño el antes y el después de «{obra}». Antes: foto de hace {anyosObra}. Después: próximamente.
alcaldia -1 Sobre «{obra}»: sigue. Lo decimos en cada pleno, y en cada pleno el señor de la última fila se ríe un segundo antes.
pueblo -1 Soy {pueblo}. Llevo {anyosObra} con las vallas de «{obra}». En Navidad ya les ponemos luces.
ramon -1 {anyosObra} llevando tierra a «{obra}». He gastado dos juegos de ruedas y una emisora. El monte, ya lo conozco por dentro.

## r:obraEterna
tenfe -1 Hola, {quien}: la obra está en su fase final. Las fases son siete. Final es el nombre de la cuarta.
suso -1 {quien}, prisa, lo que se dice prisa, la vía tampoco tiene.
paloma 0 {quien}, vota por el andamio. Vota por las familias.
carmen -1 {quien}, venid un día con casco y os lo enseño. En serio. Pero traed botas y no preguntéis fechas.

## inauguracion
carmen 2 «{obra}», abierta. Ha pasado el primer tren y yo miraba el balasto como quien mira a un hijo en el escenario. Ni se ha movido.
aurelio 2 Han abierto «{obra}». El primer maquinista ha tocado la bocina al pasar por mi valla. Ahora tengo que buscarme otra obra.
> carmen 2 Mañana empezamos otra a dos kilómetros. Le he guardado la sombra buena.
voz 2 INAUGURADA «{obra}». Discursos: cuatro. Minutos de discurso: cincuenta. Minutos de viaje inaugural: bastantes menos.
jacinto 2 He ido en el primer tren de «{obra}». Ventanilla, libreta y boli de repuesto. No he hablado con nadie. El día más bonito del año.
reme 2 En la inauguración de «{obra}» daban unos canapés de esos de uno. Menos mal que yo llevaba {taper}. Ha comido hasta la banda.
paloma 1 Han inaugurado «{obra}». Cinta, música, discurso y canapés. Del discurso no me acuerdo. De los canapés, uno por uno.
joost 2 Inauguración de «{obra}». En mi país se abre y ya. Aquí hay banda, cinta, jamón y un señor que llora. Me quedo.
sor 2 Abierta «{obra}». La encomendamos en su día y ahí está. Ahora toca dar las gracias, que es la parte que se olvida.
eutimio 2 Han inaugurado «{obra}». He ido a tocarla. Está. Retiro lo de la hormigonera.
alcaldia 2 Hoy abre «{obra}». He prometido no alargarme en el discurso. Lo he prometido durante veinte minutos.
candela 2 ¡Han abierto «{obra}»! He ido en el segundo tren, porque en el primero iban los de la corbata.
tenfe 2 «{obra}» ya está en servicio. Retiramos las disculpas por las molestias y las guardamos para la próxima.
ramon 1 Abren «{obra}». Yo llevé las primeras piedras y ahora me va a quitar viajes. Enhorabuena, y lo digo de verdad, que la autovía a las seis no se la deseo a nadie.
dato 2 [kmObra>=5] «{obra}», abierta: {kmObra} kilómetros. Eso son unas {traviesas} traviesas. Las he contado dos veces, que para eso soy una máquina.
loli 2 Se acabó «{obra}». La cuadrilla ha venido a despedirse. Les he puesto lo de siempre. Nadie ha dicho nada. Panda de sentimentales.
suso 2 Han abierto «{obra}». Yo dije que no lo veríamos. Depende de lo que uno entienda por ver. Lo estoy viendo.
anselmo 2 Reclamación n.º {reclamacion}. Expone: que «{obra}» se ha inaugurado y funciona. Solicita: tiempo para asimilarlo.
pueblo 2 Soy {pueblo}. Han abierto «{obra}» y han quitado las vallas. No sabía que detrás tenía estas vistas.
mila 2 «{obra}», en servicio. He pasado a tinta lo que tenía a lápiz. Me ha temblado un poco la mano.
aurelio 2 [tipo=electrificacion] Catenaria nueva en «{obra}». El gasóleo se jubila en esa línea. Le he guardado sitio en la valla.
jacinto 2 [tipo=electrificacion] Hay tensión en «{obra}». Eléctrica. Despido al diésel como merece: con respeto y desde barlovento.
fulgen 2 Abierta «{obra}». Medio kilómetro de discurso y los demás de vía. Ya tengo a los nietos pidiendo ir a verla en vez de al centro comercial.
aitana 2 «{obra}», abierta. He traído un grupo a verla. Llevaban toda la mañana pidiéndome una cascada y se han emocionado con un viaducto.
vicent 2 Han abierto «{obra}». He hecho paella para la cuadrilla. Han repetido todos y nadie ha pedido guisantes. Un país serio.

## r:inauguracion
tenfe 2 Hola, {quien}: gracias. Hemos leído su mensaje en voz alta. Dos veces. Una con lágrima.
suso 1 Vaya, {quien}. Y ahora, ¿de qué hablamos?
reloj 1 Puntual, {quien}. Dentro de lo que cabe. Yo no soy quién para hablar.

## primerTren
pueblo 2 Soy {pueblo}. Esta mañana ha parado aquí un tren. He tocado las campanas, no fuera a pasar de largo.
eutimio 2 El tren ha llegado a {pueblo}. Bienvenidos. Ahora viene lo difícil, que es saber a qué hora vuelve.
reme 2 Primer tren a {pueblo} y yo dentro, con {taper}. En el andén esperaban doscientos. Hemos tocado a poco, pero hemos comido todos.
voz 2 {pueblo} TIENE TREN. A esta hora sigue la discusión sobre quién lo vio primero: si Eusebio o su perra.
aurelio 2 Primer tren en {pueblo}. Yo entré una vez así en un pueblo, en el 84: despacio, con la bocina y la gente saludando. Eso no viene en la nómina.
alcaldia 2 Ha llegado el tren a {pueblo}. He abrazado al maquinista, al revisor y a una señora que solo venía a preguntar por el autobús.
sor 2 Hoy ha parado un tren en {pueblo}. Dicen que cuando se fue nadie se movió del andén. Eso también es rezar.
candela 2 Ha llegado el tren a {pueblo} y los niños han salido de clase para verlo. Yo quiero un pueblo sin tren solo para que llegue.
paloma 2 Primer tren en {pueblo}. Las palomas de allí no saben lo que es un andén. Voy a darles un cursillo. Se paga en migas.
elena 2 Tacho {pueblo} de mi lista de «pueblos sin tren». Hay apuntes que mejoran cuando se tachan.
jacinto 2 Primera circulación en {pueblo}. He firmado en el libro de visitas. No había libro de visitas. Lo he llevado yo.
> alcaldia 2 Lo hemos puesto en una vitrina. Solo tiene una firma, pero ocupa media página.
fatima 2 A {pueblo} ya llega el tren. Una compañera de planta es de allí. Hoy ha ido a ver a su madre y ha vuelto a dormir a casa. Ya está. Esa es la noticia.
dato 2 [hab>1 hab<=4000] {pueblo}, {habitantes} habitantes: primer tren. Población del andén a la llegada: casi la misma.
carla 2 Nadie me creía cuando dije que iría a {pueblo} en tren. Nadie. Ni la aplicación.
tenfe 2 Hoy hemos llegado por primera vez a {pueblo}. Pedimos disculpas por el retraso. Este no lo hemos podido medir en minutos.
chicas 2 Hemos ido a {pueblo} en el primer tren. Nos han recibido con flores. Eran para la compañía, pero ya nos las habíamos puesto.
loli 2 Primer tren en {pueblo}. En el bar se han quedado sin vasos. Es el mejor problema que se puede tener en un bar.
suso 2 ¿Que si es mucho un tren en {pueblo}? Depende. ¿Mucho comparado con nada?
mila 2 Hoy he dado vía a un tren para {pueblo}. En el gráfico es una rayita. Vista de cerca lleva gente saludando.
joost 2 Primer tren a {pueblo}. Una {pueblo:fs} me ha abrazado por error. Luego ha visto que no me conocía y me ha abrazado otra vez.
anselmo 2 Reclamación n.º {reclamacion}. Expone: que los {pueblo:mp} ya tienen tren. Solicita: nada. Es que le hacía ilusión escribirlo.

## r:primerTren
tenfe 2 Hola, {quien}: volveremos mañana. Lo ponemos por escrito para que conste.
eutimio 2 {quien}, me he emocionado y eso que yo a este pueblo no le tenía simpatía. Cosas del fútbol.

## sinTren
pueblo -2 Soy {pueblo}. Hoy no ha parado ninguno. Habrá sido un despiste. Mañana me asomo otra vez.
eutimio -2 Le han quitado el tren a {pueblo}. Dicen que no lo cogía nadie. Yo era alguien.
anselmo -2 Reclamación n.º {reclamacion}. Expone: que en {pueblo} ya no para el tren. Solicita: que pare.
alcaldia -2 {pueblo} se queda sin tren. La marquesina se la quedan los jóvenes. Los demás nos quedamos con el horario viejo, por si acaso.
aurelio -2 Quitar una parada cuesta un minuto de despacho. Volver a ponerla, treinta años y una pancarta. Siento lo de {pueblo}.
jacinto -2 {pueblo}, sin servicio. En la libreta no tacho la parada. La repaso a lápiz.
voz -2 {pueblo} SE QUEDA SIN TREN. Concentración el sábado. Se ruega compartir coche, porque otra cosa no hay.
tenfe -2 El servicio en {pueblo} se ha optimizado. Por «optimizado» entiéndase lo que usted se está temiendo.
> eutimio -2 Aquí también nos optimizaron la escuela, el médico y la panadería. Estamos ya que no cabemos de óptimos.
dato -2 [hab>1] {pueblo}, {habitantes} habitantes: cero trenes desde este mes. El transporte más cercano es un cuñado.
sor -2 Ya no se oye el tren en {pueblo}. Hay silencios que elegimos y silencios que nos ponen. Este no lo ha elegido nadie.
paloma -2 {pueblo} ya no tiene tren. La estación entera para nosotras. Os sorprenderá, pero no lo celebramos.
elena -2 Vuelvo a escribir {pueblo} en la lista de «pueblos sin tren». Lo había tachado con tantas ganas que ahora no cabe.
mila -2 Hoy he borrado {pueblo} del gráfico. Con goma, no con típex. La raya se sigue viendo si le da la luz.
reme -2 Ya no hay tren en {pueblo}. En el último, una {pueblo:fs} me dio recuerdos para todo el vagón. He tardado dos paradas en repartirlos.

## crece
pueblo 2 [hab<7000] Soy {pueblo}. Han abierto una panadería. Otra. Tengo dos panaderías. Ya no sé quién soy.
alcaldia 2 {pueblo} crece: {mas} vecinos más. He tenido que pedir otra caja de calendarios municipales.
elena 2 En el colegio de {pueblo} abren otra línea. No de tren: de 1.º A y 1.º B. Pero la primera trajo a la segunda.
dato 2 {pueblo}: {habitantes} habitantes, {mas} más que cuando empecé a contar. Correlación no es causalidad, pero para en la vía 1.
loli 1 Me cuentan que en {pueblo} han abierto otra cafetería en la plaza. Yo la competencia la respeto mucho, sobre todo si está en {pueblo}.
eutimio 2 [hab<9000] En {pueblo} hay otra vez cola en el médico. La gente protesta. A mí me ha sonado a música.
paloma 2 En {pueblo} vuelve a haber terrazas llenas. Cambio de domicilio.
joost 1 He mirado casa en {pueblo}. El de la inmobiliaria dice que «ahora, con el tren, ya no son esos precios». Llego tarde hasta a los pueblos.
voz 2 [hab<6000] {pueblo} gana {mas} vecinos. El bar repone la mesa que había retirado en 2009.
sonia 2 Hemos mirado piso en {pueblo}. Tiene tren, tiene parque y no hay nadie abajo que toque la batería. De momento.
lucia 2 Trabajo tres días desde {pueblo} y dos voy en tren. Mi jefe pregunta qué se ve por la ventana. Le he dicho que reuniones.
carla 1 [hab<9000] Lo de {pueblo} lo dije yo primero, cuando tenía una sola cafetería con leche de avena. Ahora tiene dos y me siento mayor.
reme 2 [hab<3000] En {pueblo} han nacido tres niños este año. A los tres les he hecho patucos. No conozco a nadie allí.
suso 1 ¿Crece {pueblo}? Depende de cuándo cuentes. En la verbena, muchísimo.
nerea 1 Una de mi clase se ha ido a vivir a {pueblo} «porque está a un tren». Hace dos años decía «está a tomar viento». Es el mismo sitio.
marta 2 He pasado en bici por {pueblo}. Tres grúas, dos parques nuevos y uno que me ha pitado. Ya es una ciudad.
sor 2 En {pueblo} han tenido que añadir bancos en la iglesia. No todo va a ser alta velocidad, pero que se note que alguien los trae.
ramon 1 Reparto en {pueblo} desde hace años. Antes dejaba el camión donde quería. Ahora hay cola, dos plazas de carga y descarga, y una es mentira.
jacinto 1 [contren=1] En {pueblo} ya no consigo una foto del andén sin gente. Llevaba veinte años quejándome de lo contrario. No pienso reconocerlo.
mila 2 En {pueblo} se nota en las maletas. Antes solo salían. Este mes he visto entrar tres, y una señora traía una planta. Quien trae una planta se queda.
fatima 2 En el centro de salud de {pueblo} piden otra matrona. La última plaza nueva que vi allí era de aparcamiento.
candela 2 [hab<9000] En {pueblo} hay cola en el columpio. He esperado once minutos. Estoy muy contenta y muy enfadada.
fulgen 1 [hab<9000] En {pueblo} han vuelto a abrir la ferretería. Un pueblo con ferretería es un pueblo que piensa arreglar cosas.
anselmo 1 Reclamación n.º {reclamacion}. Expone: que en {pueblo} ya no encuentra sitio en el banco de la plaza. Solicita: otro banco. Observaciones: qué alegría.
chicas 2 [hab<9000] Excursión a {pueblo}. En la mesa de siempre había una familia. Una familia ENTERA, con abuelos. Hemos merendado de pie y encantadas.
rodri 1 [hab<20000] Sale una plaza en el ayuntamiento de {pueblo}: el padrón ya no les cabe en una tarde. Nos presentamos cuatrocientos. Casi compensa empadronarse.
inigo 1 En {pueblo} van a levantar una nave nueva. Las naves llevan tornillos. No quiero adelantar acontecimientos, pero me he comprado una corbata.
tomas 1 [contren=1 hab<5000] Antes en {pueblo} abría las puertas por educación. Hoy han subido nueve y una bicicleta. He pedido los billetes despacio, para que durara.
vicent 1 [hab<5000] En {pueblo} han encargado una paella para noventa. La última fue para treinta. A los del censo: contad los platos, que es más rápido.
voz 2 {pueblo} ya tiene {habitantes} habitantes. El último en llegar lleva dos semanas y ya dice «los {pueblo:mp} somos así».
aitana 2 [hab<5000] En {pueblo} el refugio ya abre entre semana. Le he preguntado al guarda si viene gente. Me ha dicho «gente, no: vecinos».
xuacu 2 En {pueblo} hay obras en tres tejados. Cuando la gente arregla el tejado es que piensa pasar allí la lluvia.

## apaga
pueblo -2 Soy {pueblo}. Este invierno se han apagado otras cuatro ventanas. Las cuento por la noche, como quien cuenta ovejas.
eutimio -2 [hab<2000] En {pueblo} ha cerrado el bar. Cuando cierra la escuela, se nota. Cuando cierra el bar, se acaba.
alcaldia -2 [hab<2000] Pleno en {pueblo}. Asistentes: tres. El orden del día cabía en una servilleta. Hemos votado dónde comprar servilletas, porque el bar cierra.
dato -2 {pueblo}: {menos} habitantes menos. Acceso en tren: {acceso} sobre 100. Un tren a buena hora no es un gasto. Es un empadronamiento.
elena -2 [hab<1500] Este curso no abre la escuela de {pueblo}. Quedaban tres niños: dos eran hermanos y el tercero hacía de público.
voz -1 La banda de música de {pueblo} se queda en dúo. Ofrecen pasodobles a domicilio y descuento a quien traiga trombón.
aurelio -2 [contren=1 hab<8000] En {pueblo} subían treinta. Luego, diez. Luego, el jefe de estación, a saludar. Un tren se va por el horario mucho antes que por la vía.
reme -2 [hab<600] He llamado a mi prima de {pueblo}. Quedan ella, el cura los domingos y uno que vuelve en agosto. Y el de agosto está mirando apartamento en la playa.
paloma -2 En {pueblo} sobran tejados y faltan migas. Hasta nosotras nos lo estamos pensando.
joost -1 [acceso<45] En {pueblo} he visto veinte casas en venta y un banco al sol con vistas increíbles. En mi país eso sería carísimo. He preguntado por el tren y se han reído bajito.
ramon -2 [hab<8000] Paso de noche con el camión por {pueblo}. Antes había que bajar las luces. Ahora dan ganas de dejárselas.
fatima -2 [acceso<45 h=21-24] Mi paciente de la 12 es de {pueblo}. Le dieron el alta a mediodía y se fue a las ocho. Antes no había cómo volver.
candela -1 [hab<4000] En {pueblo} hay columpios y nunca hay cola. Al principio mola. Luego no.
sor -2 [hab<2000] En {pueblo} tocan a misa y contesta el eco. El eco es muy cumplidor, pero no se queda a barrer.
jacinto -1 {pueblo}, {habitantes} habitantes y bajando. Lo apunto en la última página de la libreta, donde pongo lo que me gustaría estar equivocándome.
carla -1 {pueblo} tiene encanto, silencio y luz bonita. Le falta gente. La gente no se puede poner con un filtro. Lo he intentado.
loli -2 [hab<3000] Ha cerrado el bar de {pueblo}. Me han ofrecido la cafetera a buen precio. La he comprado, la he limpiado y no soy capaz de encenderla.
tomas -2 [contren=1 hab<4000] En {pueblo} subía siempre la misma señora. Hoy no ha subido. He tenido las puertas abiertas un poco más de lo que marca el reglamento.
mila -2 En {pueblo} las maletas solo salen. Las que entran vienen vacías, a por lo que quedaba.
fulgen -2 [hab<2000] En {pueblo} había seis tractores. Quedan dos, y uno lo usa su dueño para ir a por el pan. A otro pueblo.
chicas -1 [hab<1500] Hemos merendado en {pueblo}. Éramos doce y hemos doblado la gente de la plaza. Nos han pedido que volvamos el jueves. Y que nos quedemos.
nerea -1 Una de mi curso es de {pueblo}. Dice que volverá cuando haya algo. Su madre dice que habrá algo cuando vuelva ella.
anselmo -2 [hab<3000] Reclamación n.º {reclamacion}. Expone: que en {pueblo} han cerrado la escuela, el consultorio y el bar, por ese orden. Solicita: que alguien mire el orden.
marta -1 [hab<2000] He pasado en bici por {pueblo}. Ni un coche, ni un perro, ni un «buenos días». Para la bici, perfecto. Yo me he bajado y he ido andando un rato.
suso -1 ¿Se está vaciando {pueblo}? Depende. ¿Las persianas cuentan como vecinos?
dato -2 [hab<3000] Quedan {habitantes} {pueblo:mp}. Se conocen todos. Ese es justo el problema.
aitana -2 [hab<2000] En {pueblo} guardan las llaves de once casas en un bote de galletas. Riegan las plantas de todos. De momento, vuelven las plantas.
dani -1 [hab<3000] Fiestas de {pueblo}: hemos tocado para nueve personas y las nueve han bailado. Porcentualmente, el mejor concierto de mi vida.

## renace
pueblo 2 Soy {pueblo}. En {mesRecuerdo} escribí que se me apagaban las ventanas. Fe de erratas: han vuelto a encender cinco y una tiene cortinas.
eutimio 2 De {pueblo} dije en {mesRecuerdo} que se acababa. Me alegro mucho de no tener ni idea.
voz 2 RECTIFICACIÓN. En {mesRecuerdo} esta redacción dio a {pueblo} por perdido. {pueblo} ha llamado para quejarse. Había cola en el teléfono.
dato 2 Actualizo mi previsión de {mesRecuerdo} sobre {pueblo}: donde decía «baja», léase «sube». Nunca me ha gustado tanto fallar.

## pideTren
pueblo -1 Soy {pueblo}. {habitantes} habitantes, buen pan y ningún tren útil. No es por insistir. Es el cuarto mensaje de hoy.
alcaldia -1 [kmCercana>=6] En {pueblo} somos {habitantes} y la estación más cercana está en {cercana}, a {kmCercana} kilómetros. Lo llevamos con dignidad y en el coche de un primo.
dato -1 Sitios sin tren útil: {pueblo}, {habitantes} habitantes. Lo dejo aquí por si lo lee alguien con un presupuesto y un lápiz.
eutimio -1 En {pueblo} son {habitantes} y no tienen un tren en condiciones. Nosotros somos cuatro y tenemos dos. No lo digáis muy alto.
nerea -1 Mi compañera de prácticas es de {pueblo}. Para llegar a clase coge un autobús, otro autobús y aire.
joost -1 He intentado ir a {pueblo} en tren. La aplicación me ha preguntado si quería decir otra cosa.
lucia -1 Me encantaría teletrabajar desde {pueblo}. Pero dos días hay que ir. Y para ir hay que poder.
voz -1 {pueblo} PIDE TREN. Ya hay {habitantes} firmas. Se investiga si también firmó el ficus del ayuntamiento.
jacinto -1 [kmCercana>=6] {pueblo}: {habitantes} habitantes y la vía más útil, a {kmCercana} kilómetros. He trazado tres alternativas en una servilleta. Dos son buenas.
ramon -1 Todas las mañanas veo salir de {pueblo} una fila de coches con una persona dentro de cada uno. Eso es un tren, pero mal montado.
reme -1 Mi cuñada vive en {pueblo}. Nos queremos mucho y nos vemos poco. No es por ella. Es por el transbordo.
elena -1 Un alumno de {pueblo} me ha preguntado qué es una traviesa. Le he dicho que mirara por la ventana. Traviesas no había. Ventana, sí.
sor -1 {habitantes} almas en {pueblo} y ninguna llega en tren. Lo digo por si alguien en ten fe tiene la tarde libre y el corazón blando.
fatima -1 Media plantilla vive en {pueblo}. Media plantilla llega de noche, en coche y sola. Un tren a las siete y otro a las diez. No pedimos luces de colores.
loli -1 En {pueblo} hay {habitantes} personas y ningún andén que valga. O sea, {habitantes} cafés que se están perdiendo todos los días.
chicas -1 Queríamos ir de excursión a {pueblo}. En tren no se puede. Se puede en coche, en autobús y con fe. Pilar se marea en las tres cosas.
carla -1 Rincón con encanto: {pueblo}. Cómo llegar: eso ya no tiene tanto encanto.
anselmo -1 Reclamación n.º {reclamacion}. Expone: que pidió un billete a {pueblo} y la máquina se quedó pensando. Solicita: tren. Acepta mientras tanto: una silla.
alex -1 Noa está mirando pisos en {pueblo}. He buscado tren. No hay. Llevo una hora diciendo «qué luz tiene, qué luz».
tomas -1 Un señor me ha preguntado a qué hora llegamos a {pueblo}. Le he dicho que eso mismo se pregunta {pueblo}.
marta -1 [kmCercana>=6 kmCercana<=30] De {pueblo} a la estación más útil hay {kmCercana} kilómetros. En bici se hacen. Con la abuela en el manillar, regular.
tenfe -1 Entendemos el malestar de los {pueblo:mp}. Lo entendemos desde aquí, porque ir hasta allí, de momento, nos viene mal.
joost -1 Una {pueblo:fs} me ha explicado cómo se llega a {pueblo} sin coche. Hemos usado dos servilletas, por las dos caras.

## r:pideTren
tenfe -1 Hola, {quien}: {pueblo} figura en nuestros planes. En la página de «otros».
tenfe -1 Hola, {quien}: estudiamos todas las peticiones. Esta la estamos estudiando con una lupa muy buena.
eutimio -1 {quien}, paciencia. A nosotros nos lo prometieron cuando mi abuelo hizo la comunión. Y cumplieron cuando la hice yo.

## servicioNuevo
jacinto 2 Estreno de {lalinea}: {km} kilómetros. Libreta nueva, boli nuevo. La ventanilla la he limpiado yo, que uno tiene sus límites.
nerea 2 Hay tren nuevo a {destino}: {trenes} al día. Lo he mirado cuatro veces por si se lo pensaban mejor.
inigo 1 [prod=AVE,AVLO,Avant,Intercity] {eltren}, primera semana. He repartido tarjetas en el coche 1. En {destino} aún no saben que necesitan tornillos.
eutimio 1 Estrenan {lalinea}. Que lo disfruten. Y que lo usen los martes, que es cuando los quitan.
mila 1 He metido {lalinea} en el gráfico. Ha cabido. No preguntéis cómo. Hay un mercancías que ahora desayuna más tarde.
voz 2 NUEVO SERVICIO entre {origen} y {destino}. En {destino} preparan un recibimiento. En {origen}, también, por no quedar mal.
alex 2 Tren directo a {destino}. Noa vive a veinte minutos de allí. Acabo de quedarme sin mi mejor excusa.
chicas 1 Que hay tren nuevo a {destino}. Pilar dice que tiene una prima. Pilar tiene primas en toda la red: ya no sabemos si es familia o franquicia.
tenfe 1 Presentamos {lalinea}. Hemos tardado {duracion} en recorrerla y bastante más en anunciarla.
suso 1 ¿A {destino} en tren? Depende. ¿Tiene vuelta?
carla 1 Tres cosas que hacer en {destino} ahora que hay tren: ir, quedarse un rato y volver. La tercera es opcional.
dato 1 {origen}–{destino}: {duracion} en tren, {trenes} por sentido. Tiempo en coche: más, contando lo que se tarda en aparcar y en reconocerlo.
paloma 1 Línea nueva a {destino}. Bocadillos de otra provincia. Abro expediente de cata.
loli 1 Tren nuevo a {destino}. Primer día: treinta cafés y uno que quería un té. Bienvenidos todos.
candela 2 Hay un tren nuevo a {destino} y mi madre dice que ya veremos. «Ya veremos» es que sí, pero cansada.
loli 2 Tren nuevo a {destino}. Ha venido un {destino:ms} y dice que el café de allí es mejor. Me ha dolido. El jueves voy a comprobarlo. Ahora se puede.

## masTrenes
nerea 2 [trenes>1] Ahora hay {trenes} al día a {destino}. Esta mañana he perdido uno y no ha pasado nada. NADA. Me he sentido rica.
eutimio 2 Han puesto más trenes en {lalinea}. Así se empieza: te ponen uno más y acabas teniendo planes.
jacinto 1 [trenes>1] {lalinea} pasa a {trenes} por sentido. He tenido que añadir una columna a la tabla. La he hecho con regla.
tenfe 1 [trenes>1] Reforzamos {lalinea}: {trenes} por sentido y día. Si aun así pierde el tren, consúltenos y buscamos juntos el motivo.
sonia 2 Más trenes a {destino}. He perdido el primero buscando un chupete y al rato había otro. El chupete, no.
paloma 1 Más trenes a {destino}: más gente, más prisa, más cruasán en el suelo. Que siga el progreso.
alcaldia 2 [mes>=6] Más trenes en {lalinea}. Es una reivindicación histórica. La historia empezó en abril, pero la hemos llevado con mucha intensidad.
voz 1 [trenes>1] {trenes} al día entre {origen} y {destino}. Los horarios ya no caben en la nevera.
fatima 2 Han puesto más trenes en {lalinea} y uno encaja con mi turno. Es la primera vez que algo encaja con mi turno.
dato 1 [trenes>1] {lalinea}: de {antes} a {trenes} por sentido. La espera media baja. La esperanza media, lo contrario.
loli 1 Más trenes a {destino}. He contratado a mi sobrino. Rompe un vaso al día, pero trata muy bien a la gente.
mila 1 {lalinea}, reforzada. El gráfico parece ahora un jersey de ochos. Precioso, si no tiene que ponérselo una.
eutimio 2 Más trenes a {destino}. Los {destino:mp} vienen más y nosotros vamos más. Ya nos hemos prestado una escalera. Así empezó la civilización.

## menosTrenes
eutimio -2 Han quitado trenes en {lalinea}. Primero te quitan el que perdías siempre. Luego, el que no perdías nunca.
nerea -2 [trenes>1] Nos quedan {trenes} al día a {destino}. Hoy he perdido uno y he visto pasar el semestre por delante.
nerea -2 [trenes=1] Queda un tren al día a {destino}. Uno. Ya no madrugo para cogerlo. Madrugo para no tener que mudarme.
jacinto -1 {lalinea} baja de {antes} a {trenes} por sentido. He borrado una columna de la tabla. La goma pesa más que el boli.
dato -2 {lalinea}: de {antes} a {trenes} por sentido. Dato relacionado: el viajero que deja de venir no rellena la encuesta.
aurelio -1 Menos trenes en {lalinea}. Primero dicen que no hay viajeros, y luego quitan los trenes hasta que tienen razón.
pueblo -2 Soy {pueblo}. Ahora paran menos. Entre uno y otro me da tiempo a pensar, y no me conviene.
tenfe -1 Ajustamos la oferta de {lalinea} a la demanda. A la demanda no le hemos podido preguntar: iba en el que hemos quitado.
loli -1 Menos trenes a {destino}. He guardado seis tazas. Las tazas no protestan, pero se les nota.
suso -1 ¿Son pocos trenes a {destino}? Depende. ¿Usted tiene que volver?
voz -1 RECORTE en {lalinea}. La plataforma vecinal convoca una reunión. No ha podido ir nadie: era en la otra punta.
alex -2 Menos trenes a {destino}. Noa y yo hemos hecho un calendario para vernos. Se parece al de la recogida de muebles viejos.
sonia -2 Han quitado trenes en {lalinea}. El que nos venía bien, claro. Siempre quitan el que nos venía bien. Tendrá hasta un nombre técnico.
reme -2 Menos trenes a {destino}. A mi nieto le he dicho que iré menos y que cada vez le llevaré más comida. No ha sabido si alegrarse.
mila -2 He quitado rayas del gráfico de {lalinea}. Queda más limpio. También queda más limpia la mesa cuando no viene nadie a cenar.

## tarifaSube
nerea -1 Sube el billete un {pct} %. He echado cuentas: o voy a clase o como. He elegido ir a clase a dormir, que eso es gratis.
inigo 0 Suben las tarifas un {pct} %. Como lo paga la empresa, me parece un escándalo moderado.
reme -1 Ha subido el billete un {pct} %. Antes le llevaba a mi nieto {taper} y veinte euros. Ahora le llevo {taper}.
anselmo -1 Reclamación n.º {reclamacion}. Expone: que el billete sube un {pct} % y el asiento mide lo mismo. Solicita: un {pct} % más de asiento.
> tenfe -1 Estimado {quien}: el asiento mide lo mismo, pero ahora vale más. Enhorabuena.
joost -1 El billete ha subido un {pct} %. En mi país también suben, pero avisan en tres idiomas. Aquí me lo ha dicho el camarero, con la mirada.
suso -1 ¿Es caro el billete? Depende de adónde vayas. Y de si quieres volver.
tenfe -1 Actualizamos las tarifas de {producto} un {pct} %. Decimos «actualizamos» porque la otra palabra empieza por ese.
loli -1 Han subido el billete un {pct} %. El café sigue igual. Lo digo para que se sepa quién sostiene este país.
paloma -1 Suben los billetes. Ahora el bocadillo viene de casa y envuelto en papel de aluminio. Un desastre para la miga.
dato -1 Billete medio de {producto}: {tarifa}, un {pct} % más que el mes pasado. La gasolina tampoco es gratis, pero no se lo digas así a nadie en una taquilla.
chicas -1 Sube el billete un {pct} %. Pilar ha propuesto dejar de viajar. La hemos sentado, le hemos dado agua y ya se le ha pasado.
alex -1 Ver a Noa cuesta un {pct} % más. Le he preguntado si lo vale. Ha tardado en contestar. Ese retraso no era de la compañía.
rodri -1 Sube el billete un {pct} %. El temario ya había subido. Lo único que no sube en mi vida es la nota.
voz -1 SUBE EL TREN. {producto}, un {pct} % más caro. Un viajero lo resume así: «Pues nada». Otro añade: «Pues eso».
sor -1 Sube el billete un {pct} %. Nosotras hicimos voto de pobreza antes, así que esta vez nos pilla entrenadas.
pau -1 El billete sube un {pct} %. Mi sueldo sigue en vía muerta. Excusa número {excusa}: vengo andando.
candela -1 Mi madre dice que el billete ha subido. Le he ofrecido mi hucha. Se ha reído y luego la ha mirado otra vez.

## tarifaBaja
nerea 2 Baja el billete un {pct} %. Con lo que ahorro al mes me compro el manual de Farmacología. El índice del manual.
inigo 1 Bajan las tarifas un {pct} %. Mi empresa me ha felicitado, como si lo hubiera negociado yo. No los he sacado del error.
reme 2 Con el billete más barato voy a ver a mi nieto dos veces al mes. Él dice que con una vale. Yo ya tengo los billetes.
tenfe 2 Bajamos las tarifas de {producto} un {pct} %. No, no hay letra pequeña. Sí, nosotros también la hemos buscado.
suso 1 Baja el precio. ¿Dónde está la trampa? No digo que la haya. Digo que dónde.
anselmo 2 Reclamación n.º {reclamacion}. Expone: que el billete baja un {pct} % y el firmante se queda sin motivo. Solicita: otro motivo.
chicas 2 Un {pct} % menos por billete. Hemos hecho cuentas: nos sale lo mismo ir a merendar a otra provincia. Ya estamos en otra provincia.
alex 2 Billetes un {pct} % más baratos. Noa dice que ahora no tengo excusa. He mirado. No la tengo.
dato 1 Billete medio de {producto}: {tarifa}, un {pct} % menos. Cuando baja el precio sube la gente. Cuando sube la gente, hacen falta trenes. Aviso.
voz 1 BAJA EL TREN un {pct} %. El sector del «ya si eso voy en coche» pide una reunión urgente.
eutimio 1 Que ha bajado el billete. He ido a la capital por estrenar el precio. Está todo como lo dejé, un poco más ruidoso.
joost 2 El billete cuesta un {pct} % menos. He mirado la fecha por si era una broma. Luego he comprado cuatro.
sonia 2 Baja el billete un {pct} %. Con dos niños, un {pct} % es una merienda entera. Con patatas.
rodri 1 Billete un {pct} % más barato. Lo destino a fotocopias. La vida del opositor es un trasvase.
loli 1 Han bajado el billete. La gente llega contenta y se pide media ración más. Economía aplicada: la media ración.

## r:tarifaSube
tenfe -1 Hola, {quien}: el precio incluye asiento, transporte y esta respuesta.
tenfe -1 Hola, {quien}: entendemos su malestar. Ofrecemos pago a plazos y una sonrisa, por ese orden.
suso 0 {quien}, míralo así: el paisaje no lo han subido.

## trenNuevo
jacinto 2 Llega la serie {modelo}. No es «un tren nuevo»: es la serie {modelo}. Un poco de respeto, que hay niños delante.
aurelio 1 Me han dejado subir a la cabina de la {modelo}. Todo pantallas. He preguntado dónde se cuelga la gorra. Se han mirado entre ellos.
paloma 0 La serie {modelo} trae los cristales tan limpios que no se ven. Mi cuñado tampoco los vio. Está bien, pero ahora vuela con opinión.
sonia 2 En la serie {modelo} el carrito entra, gira y aparca. Me he quedado un rato en el espacio reservado, simplemente estando.
inigo 1 Tren nuevo, serie {modelo}. He revisado la tornillería. No es mía. Pero es buena, y me ha dolido reconocerlo.
lucia 1 La serie {modelo} trae enchufe, mesa y wifi. El wifi también es nuevo: aún no habla.
reme 1 Tren nuevo. Muy bonito y muy limpio. No sé cómo se abre la ventanilla. Dicen que no se abre. ¿Y por dónde saludo?
tomas 1 Primer día en la serie {modelo}. He tardado un rato en encontrar los baños y otro en salir de uno. Las puertas ahora piensan.
yoli 1 [serie<140] La barra de la {modelo} tiene un sitio para cada taza. Cada taza en su sitio. He tenido que sentarme.
chicas 1 [serie<140] Viajamos en la serie {modelo}. Los asientos giran. Pilar, no. Pilar se ha mareado de pensarlo.
tenfe 2 Damos la bienvenida a la serie {modelo}. Tiene {unidades} unidades y todas huelen a coche nuevo. Pronto olerán a bocadillo, como debe ser.
suso 1 ¿Es mejor el tren nuevo? Depende. ¿Para ir o para que te vean?
candela 2 ¡He visto la serie {modelo}! La he visto YO. Mi padre estaba mirando el móvil y no la ha visto.
> jacinto 2 Candela, apunta fecha, hora y sentido de la marcha. Bienvenida al oficio.
xuacu 0 Serie {modelo}, dicen. Muy guapa. ¿La han medido con un túnel? Pregunto. En mi tierra ya aprendimos a preguntar.
dani 1 El contrabajo cabe de pie en la serie {modelo}. Hemos viajado mirando los dos por la ventanilla. Apenas hemos hablado. No hacía falta.

## trenViejo
jacinto 0 La serie {modelo} tiene {edad} años y sigue dando servicio. Viejo no se dice. Se dice «histórico en acto de servicio».
nerea -1 [edad>=26] El tren de hoy tiene {edad} años. Yo, menos. Me ha dado apuro no cederle el asiento.
aurelio 0 La {modelo} y yo nos conocemos: {edad} años tiene ya. Cuando frena hace el mismo ruido que yo al sentarme.
joost -1 En mi país este tren, con {edad} años, estaría en un museo. Aquí me ha llevado a comer y ha vuelto a por mí.
pau -1 Viajo en un tren de {edad} años. El aire acondicionado funciona cuando sopla. Fuera.
anselmo -1 Reclamación n.º {reclamacion}. Expone: que la serie {modelo} tiene {edad} años y la han repintado dos veces. El firmante tiene más y nadie se ha ofrecido. Solicita: igualdad.
suso 0 ¿Es viejo un tren de {edad} años? Depende. Para vino, estupendo.
paloma 0 La serie {modelo} huele a hierro, a tapicería y a bocadillo de 1994. Patrimonio, lo llamo yo.
carmen -1 {edad} años lleva rodando la serie {modelo}. La vía la reconoce por los pasos.
tomas -1 En la {modelo} hay una puerta que no cierra, otra que no abre y una que hace lo que quiere. A esa la llamamos Maribel.
yoli -1 [serie<140] La nevera de la serie {modelo} tiene dos posiciones: tibio y apagado. Pedid café.
dato -1 Serie {modelo}: {edad} años de media. Si fuera persona, ya estaría preguntando por la hipoteca.
voz -1 LA SERIE {modelo} CUMPLE {edad} AÑOS. Se niega a soplar las velas hasta que le miren el compresor.
maca 0 {edad} años tiene el tren en el que voy. Suena por todas partes, pero lleva el compás. Peores los he visto en una boda.
rodri 0 Voy en una serie {modelo}, de hace {edad} años. Los dos llevamos el traqueteo por dentro y esperamos una resolución.
mila -1 [estadoMat<50] La serie {modelo} está al {estadoMat} %. Hoy ha salido porque se lo hemos pedido por favor. El favor se acaba.
lucia -1 Tren de {edad} años. Enchufes: no. Wifi: no. Ceniceros: sí. He hecho la reunión mirando el cenicero.
sonia -1 Tren de {edad} años: tres escalones, puerta estrecha y carrito de ahora. Hemos subido por partes. Primero la niña, luego las ruedas y al final la moral.
candela 1 El tren de hoy tiene {edad} años. Más que mi primo el que tiene moto. El tren conduce mejor.

## imagenAntes
tenfe 1 El 1 de enero estrenamos imagen. No podemos enseñarla todavía. Solo diremos que es redonda.
jacinto 0 Se rumorea imagen nueva para enero. Estoy fotografiando todo lo blanco que se mueve. Ayer, una furgoneta de reparto.
paloma 1 Rumor de andén: en enero ponen una galleta en cada tren. Estoy avisando a toda la familia.
voz 0 LA COMPAÑÍA CAMBIA DE IMAGEN EN ENERO. Fuentes próximas a un bote de pintura hablan de morado.
aurelio 0 Que en enero cambian los colores. A mí ya me han cambiado de color siete veces. Yo por dentro sigo de verde y amarillo.
eutimio 0 Dicen que en enero cambian la imagen de la compañía. Aquí la imagen de la compañía es un poste. Que lo pinten, si quieren.
suso 0 ¿Hacía falta otra imagen? Depende. ¿Ya se veía la anterior?

## imagenDia
tenfe 1 [h=9] Estrenamos imagen. Somos los mismos, pero con círculos.
> jacinto 0 Han dibujado el carril roto. ROTO. Me he sentado en el andén. Una señora me ha dado agua.
> tenfe 1 Hola, {quien}: gracias por fijarse. Contábamos con que no.
voz 1 [h=8] AÑO NUEVO, TREN NUEVO DE COLOR. ten fe amanece morada y con círculos. El primer viajero lo ha visto y ha preguntado si seguía durmiendo.
> aurelio 0 Yo lo he visto pasar desde la valla. Morado entero. He saludado igual, por si acaso era de los nuestros.

## imagenNueva
jacinto 0 A la insignia del frontal se la llama «galleta» desde antes de que naciera quien ha dibujado esta. La nueva lleva un carril roto. Aposta. Llevo tres noches sin dormir.
carmen 0 ¿Quién ha dibujado una galleta con el carril roto? En mi tajo, si veo eso, paro la circulación y llamo a tres personas.
> tenfe 1 Hola, {quien}: es un símbolo. Simboliza que lo sabemos.
paloma 0 Han puesto una galleta en el frontal de los trenes. He ido. No se come. Esto es publicidad engañosa.
reme 1 Han pintado los trenes de morado. Es un color muy sufrido. Las manchas de tomate no se van a ver.
sor 1 Trenes morados. Si nos lo llegan a decir, les prestamos los paños de Cuaresma y se ahorran la agencia.
maca 1 Trenes morados, en fila y despacito. Eso en Sevilla no es una imagen corporativa. Eso tiene hermano mayor.
suso 0 El color nuevo, ¿es morado o es berenjena? Depende de la luz. Y del enfado.
candela 2 He dibujado el tren nuevo. He gastado el rotulador morado, el morado de repuesto y el de mi prima.
voz 1 LA NUEVA IMAGEN, A DEBATE. Un 40 % la ve moderna. Otro 40 %, redonda. El resto pregunta por el de las 9:15.
aurelio 0 He llevado trenes verdes, azules, amarillos y de tres colores a la vez. Ahora morados. Lo importante, muchachos, es que frenen.
anselmo 0 Reclamación n.º {reclamacion}. Expone: que la insignia nueva de los trenes lleva un carril roto. Solicita: que lo arreglen antes de pintarlo.
eutimio 0 Ha venido uno a cambiar el cartel de la parada por el nuevo, con círculos. Le hemos sacado una silla. Es la primera inversión desde el banco.
loli 0 Los carteles nuevos llevan unos círculos morados. Un señor los ha usado de posavasos. No le he dicho nada, porque encajaba.
pau -1 [pgen<85] Han pintado mi tren de morado. Sigue llegando tarde, pero ahora lo veo venir desde más lejos.
nerea 1 [pgen>=88] Trenes nuevos de color y puntuales. Mi compañera dice que es sugestión. Que me sugestionen todos los días.
tomas 0 Uniforme nuevo para la imagen nueva. Hoy me han pedido dos cervezas y la carta.
carla 1 Me preguntáis por la paleta de los trenes nuevos: berenjena, ciruela, mora y un toque de «reunión de seis horas».
dani 1 Círculos por todas partes. Por fin alguien pinta un tren en redondas.
xuacu 0 A la vía estrecha la pintura nueva llegará cuando se gaste la vieja. Y la vieja es muy buena.
chicas 1 Trenes morados. Es exactamente el tinte de Pilar. Dice que quiere cobrar derechos.
joost 1 El tren nuevo es morado y con círculos. En mi país habrían hecho cuatro informes. Aquí he oído a un hombre decir «pues muy bien» y ya está aprobado.
inigo 0 Imagen nueva: círculos. Yo a los círculos los llamo arandelas. Tengo de todos los diámetros. Que me llamen.
mila 0 La imagen nueva me parece bien. La vía sigue siendo de color vía. A esa no la cambia nadie el nombre.
vicent 1 Morado, círculos y una galleta con el carril roto. En mi falla eso se planta el 15 y se quema el 19. Lo digo como elogio.
dato 0 Dato: una insignia de tren se llama «galleta». La nueva tiene un carril roto. Mi corrector me lo señala como error. Le he dicho que es diseño.
fatima 1 Con los trenes en morado, el de las siete parece que también sale de guardia. Me siento acompañada.
marta 0 He visto la imagen nueva: dos círculos. Por un momento pensé que era una bici. Por un momento fui muy feliz.
alex 1 Noa dice que el tren morado es romántico. Es lo primero que le parece romántico desde que la conozco. Estoy hablando con el taller para que me pinten.
elena 1 Un alumno ha preguntado por qué el tren lleva una vía rota dibujada. Hemos hablado de ironía durante cincuenta minutos. La mejor clase del trimestre.
reloj 0 Han cambiado los colores, los carteles, los uniformes y las tazas. A mí me han pasado un trapo. Sigo a las 10:10.

## calor
maca -1 {grados} grados en {pueblo}. El carril se dilata, el tren se lo piensa y yo me he pegado al banco. Id sin mí.
aurelio -1 Con {grados} grados el carril se estira y hay que ir más despacio. No es dejadez: es física. La física también suda.
paloma -1 {grados} grados en {pueblo}. He andado por el andén a saltitos. No es un baile. Dejad de grabarme.
sor 0 {grados} grados. El hábito es de lana y tiene tres capas. El que se queje del aire acondicionado, que venga a hablar conmigo.
nerea -1 [mes=6,7] Aire acondicionado del tren: o Siberia o Écija. Hoy, Écija. He repasado el sudor: tiene sales, y entra en el examen.
suso 0 ¿Hace calor? Depende. En Ourense a esto lo llamamos martes.
loli -1 {grados} grados en el andén. Me han pedido un café con hielo, un hielo con café y, el último, solo sentarse en la cámara.
joost -1 {grados} grados. He preguntado dónde está la sombra. Me han dicho: «Era de cuatro a cinco». La he perdido.
carmen -1 Hoy hemos medido el carril a 58 grados. La cuadrilla empieza a las cinco de la mañana. Si vais tarde por el calor, pensad en quien está agachado encima.
tomas -1 {grados} grados fuera y 19 dentro. En el coche 2 piden manta y en el 4, ventilador. Es el mismo mando. Lo llevo en el bolsillo y no pienso decirlo.
reme 0 Con este calor no se puede llevar mayonesa. {taper} y mucha agua. Al muchacho de enfrente le he dado agua, que estaba muy colorado y era inglés.
chicas 0 {grados} grados en {pueblo}. Doce abanicos en el vagón 7. El tren ha ganado velocidad.
dato -1 {grados} grados en {pueblo}. Con el carril tan caliente se circula más despacio. Coste: unos minutos. La alternativa: una vía con forma de churro.
fulgen -1 {grados} grados. La lechuga, a la sombra. El tomate aguanta. El tren va despacio porque es de hierro, no de tomate.
reloj 0 {grados} grados. Me han señalado para ver la temperatura. Yo doy la hora. Y ni eso.
candela 0 Hace tanto calor que el tren tiene espejismo delante. He visto dos trenes. Uno era de agua.

## nieve
aurelio -1 Nieve en {pueblo}. Agujas con calefacción, areneros llenos y termo de caldo. Lo tercero no viene en el reglamento, pero debería.
eutimio 0 Ha nevado. La carretera, cortada. El autobús, cortado. {eltren}, subiendo. Luego que si para qué queremos el tren.
elena 0 Nieva en {pueblo}. Suspendida la clase, no la de Geografía: hoy la daba la ventana.
voz -1 LA NIEVE LLEGA A {pueblo}. Se recomienda no salir. Los vecinos han salido a comprobarlo.
carmen -1 [h=6-8] Nieve sobre la vía en {pueblo}. La cuadrilla lleva palas desde las cuatro. Si vuestro tren llega hoy, ha llegado a mano.
aitana 2 [h=7-8 prod=Regional] Nieve en {pueblo} y {eltren} subiendo despacio entre los pinos. Tengo que guiar a un grupo a las ocho y ya me he dejado las palabras en el tren.
suso 0 ¿Es mucha nieve? Depende. ¿Es usted de Burgos?
joost 0 Nieva en {pueblo}. En mi país el tren para con tres hojas en la vía. Aquí han salido dos señores con una pala y un puro. Ha funcionado.
reme 0 Nieva y llevo {taper}, bufanda, otra bufanda y la bufanda de mi nieto, que se la olvidó «sin querer». La lleva puesta desde el andén.
paloma -1 Nieva. Las migas se ven muy bien sobre el blanco. Es lo único bueno que tengo que decir.
nerea -1 [mes=1,2] Nieva en {pueblo} y el examen no se suspende. {eltren}, tampoco. Conspiración.
candela 2 Ha nevado y el tren lleva nieve en la nariz. LA NARIZ DEL TREN. Se dice testero, me ha dicho un señor con libreta.
> jacinto 1 Buenas tardes, soy el señor de la libreta. Muy bien dicho.
marta 0 Nieve en {pueblo}. La bici se queda en casa. La he tapado con una manta. No me miréis así.
mila -1 Con nieve, el gráfico se convierte en una lista de deseos. Hoy {eltren} tiene preferencia porque lleva médicos. Lo demás espera.
fatima -1 [h=20-22] Nieva, el turno empieza a las diez y el coche no arranca. {eltren}, sí. Hay noches en que un tren es un compañero.
aitana 1 [prod=Regional,Intercity] Nieve en {pueblo}. En {eltren} van esquís, trineos y un señor con zapatos de ciudad que ha dicho «será un momento».

## otonyo
suso 0 [mes=10,11] Llueve. ¿Mucho? Depende. ¿Para quién?
aurelio 0 Hojas en la vía. La gente se ríe cuando se dice por megafonía. Prueba tú a frenar cuatrocientas toneladas encima de una ensalada.
fulgen 0 Lo de «hojas en la vía» es verdad. Yo de hojas entiendo. Resbalan más que una promesa en un pleno.
reloj 0 [mes=10 d=24-31] Que cambia la hora, dicen. A las tres serán las dos. Aquí seguirán siendo las 10:10. Yo ya hice mi elección.
elena 0 Llueve en {pueblo}. Los alumnos preguntan si «ciclo del agua» incluye esperar el tren sin marquesina. Incluye.
paloma 0 Llueve. Bajo la marquesina somos treinta personas, cuatro palomas y un paraguas que gotea sobre todos. Nadie se ha presentado.
marta 0 Llueve y he llegado al andén empapada. El tren tiene aire acondicionado. Ahora soy una escultura.
carla 0 [prod=Regional,Intercity,AVE,Avant] Paisaje de otoño desde {eltren}: ocres, rojos y un señor dormido reflejado en el cristal. He dejado al señor. Compone muy bien.
aitana 1 [prod=Regional,Intercity] Hayas rojas desde {eltren}. He avisado al vagón y se han levantado todos a mirar por el mismo lado. Creo que lo ha notado el tren.
loli 0 Primer día de caldo en la cantina. Lo sé por las gafas: entra la gente, se le empañan y sonríe sin ver nada.

## navidad
reme 1 [d=20-24] Voy a ver a mi nieto con {taper}, el turrón, el cordero y un jersey. El jersey es para el cordero, que lo llevo congelado. Bueno, y para el nieto.
yoli 1 [d=20-31 prod=AVE,Intercity] En la barra de {eltren} han brindado seis desconocidos con café de máquina. Uno iba a pasar la Nochebuena solo. Iba, he dicho.
tomas 1 [d=18-24] Hoy no he pedido el billete a nadie que llevara un niño dormido encima. Que me lo descuenten.
voz 0 [d=22] SORTEO DE NAVIDAD. El gordo, otra vez muy repartido. En el andén de {pueblo} han tocado cuarenta minutos de conversación con el de al lado.
loli 0 [d=22] El décimo de la cantina, ni el reintegro. Pero me han comprado café hasta los que venían a preguntar. Salud, que es lo que toca siempre.
paloma 1 [d=20-31] Polvorones. Un producto que se deshace solo, al aire libre y en manos de gente mayor. La Navidad la inventó una de las nuestras.
aurelio 0 [d=24 h=19-21] Nochebuena. Yo conduje once. A las diez, en cada casa hay luz, y tú pasas por delante de todas. No se está mal. Pero se mira mucho.
> reme 1 [d=24] Aurelio, el año que viene, te bajas en la mía.
fatima 0 [d=24 h=21-23] Nochebuena de guardia. He cogido el último tren y el maquinista ha dicho por megafonía: «Feliz noche a las tres». Éramos tres. Éramos nosotras.
nerea 1 [d=18-23] Vuelvo a casa por Navidad. Maleta: ropa sucia, apuntes que no voy a abrir y un regalo comprado en la estación. No se lo digáis a mi madre.
jacinto 1 [d=10-31] He puesto el belén con el tren alrededor. Escala H0. El portal está fuera de gálibo, pero este año no digo nada.
sor 1 [d=15-24] Hemos hecho mazapán para el andén. Se acaba antes que el sermón, y eso que el sermón lo habíamos acortado.
maca 1 [d=26-31] El vagón entero cantando villancicos. Yo venía dormida. Me he despertado haciendo la segunda voz.
alex 1 [d=26-31] Las uvas las tomaremos en {destino}. He mirado los horarios tres veces, las uvas una. Que no sea al revés: son doce y hay que pelarlas.
tenfe 0 [d=24-31] Felices fiestas. Recuerden que el tren sale a su hora aunque falte un cuñado. Sobre todo si falta un cuñado.
chicas 1 [d=12-23] Cena de Navidad del vagón 7. Hemos reservado mesa para doce. En el tren. La hemos reservado sentándonos.
suso 0 [d=15-31] ¿Estoy en Navidad más a gusto en casa o en el tren? Depende de quién haya venido a casa.
inigo 0 [d=14-23] Regalo de empresa: una caja de tornillos con lazo. La ha abierto un niño en {eltren} creyendo que eran bombones. Cliente nuevo.
dani 1 [d=15-30] Me han contratado para tocar villancicos en la estación con el contrabajo. «Los peces en el río» suena a persecución policial. Gusta mucho.
reloj 1 [d=31 h=23] Última noche del año. Todos me miran. Lo siento muchísimo. Las 10:10.

## reyes
candela 2 [d=5] He pedido a los Reyes una gorra de maquinista y que vengan en tren, que los camellos no tienen calefacción.
candela 2 [d=6 h=19-21] ME HAN TRAÍDO LA GORRA. Es de verdad. La llevo puesta. Voy a dormir con ella. Buenas noches a todas las estaciones.
reme 1 [d=5-7] Roscón en {eltren}. Lo he partido en veintidós trozos. El haba le ha tocado al revisor y la ha pagado con mucha elegancia.
paloma 1 [d=6-7] Roscón. Azúcar escarchado. Migas de primera categoría. No me habléis hasta que se acabe la bandeja.
eutimio 1 [d=5] La cabalgata de aquí son tres vecinos y una burra. Este año han venido en el tren de la tarde. La burra, no. La burra los esperaba en el andén.
nerea 0 [d=7-14] Vuelvo a clase con la maleta llena de comida y cero apuntes abiertos. Han viajado mucho, los apuntes. Conocen más mundo que yo.
anselmo 0 [d=7-14] Reclamación n.º {reclamacion}, primera del año. Expone: que ya es enero. Solicita: que alguien haga algo.
voz 0 [d=7-20] VUELTA A LA NORMALIDAD. {pueblo} despide a los que vinieron por fiestas. En el andén, más táperes que maletas.

## verano
reme 1 Voy con mi nieto a la playa. Llevo {taper}, dos sillas, la sombrilla y al niño. El niño tiene 24 años, pero sin crema se quema igual.
pueblo 2 [mes=8] Soy {pueblo}. En agosto me lleno. Han bajado del tren cuarenta y tres. Al panadero le tiembla el labio.
eutimio 1 [mes=8] Agosto. En el pueblo hay gente. He tenido que saludar a tantos que me he metido en casa a descansar de ser simpático.
sonia 0 [mes=7,8] Tren a la playa: cubo, pala, flotador, toalla, la otra toalla y «¿cuánto falta?» cada cuatro minutos. Hasta el cubo lo preguntaba.
tenfe 0 [mes=7,8] Este verano, recuerden: el equipaje permitido es de tres bultos. Un flotador hinchado es un bulto. Un flamenco hinchado es una conversación.
tomas 0 [mes=7,8] Hoy ha subido a {eltren} un flamenco hinchable de dos metros. Billete no llevaba. Ha viajado con dignidad en el pasillo.
joost 1 [mes=7,8] Mis padres han venido de visita. Les he dicho «ahora venimos» y han mirado el reloj. Qué lejos me quedan ya.
paloma 0 [mes=8] Agosto en la ciudad. Andén vacío. Quedamos el reloj y yo. Él no es de hablar.
> reloj 0 A las diez y diez pensaba decirte algo.
maca 0 [mes=7,8] Media Sevilla está en la playa y la otra media en el tren hacia la playa. Quedo yo, cuidando la persiana.
yoli 1 [mes=7,8 prod=AVE,Intercity] Operación verano en la barra: 90 refrescos, 60 cafés con hielo y un niño que ha pedido «lo mismo que mi padre». Le he puesto un zumo con mucha ceremonia.
voz 1 [mes=8] {pueblo}, EN FIESTAS. El programa incluye verbena, misa, paella y despedir en el andén a los que dijeron que se quedaban.
dato 0 [mes=8] Dato: en agosto hay pueblos que multiplican por cinco su población. El resto del año hacen la división.
ramon 0 [mes=7,8 h=10-11] Autovía de la costa, diez de la mañana. Llevo hora y media viendo la misma matrícula. Ha pasado un tren. Nos ha mirado a todos.
carla 1 [mes=7,8] Verano, ventanilla y {destino} al fondo. No voy a decir «sin filtros» porque el cristal está como está.
aitana 1 [mes=7,8 prod=Regional] Suben a {eltren} con chanclas para hacer un tresmil. Les he dado un mapa, agua y una charla. Se han quedado en el lago. Yo también.
xuacu 1 [mes=8] Veraneantes en la vía estrecha: van a ver el mar y se pasan el viaje diciendo «qué verde». Sí. Por eso traemos paraguas.
chicas 1 [mes=7,8 h=20-21] Doce señoras, una playa y el tren de vuelta a las ocho. Nos hemos traído la arena. Toda. Miradlo por la costa.
fulgen 0 [mes=7,8] Vosotros vais a la playa y yo a regar a las cinco. Al pasar {eltren} me saludan los niños. Me quito la gorra. Eso son mis vacaciones.
pueblo 1 [mes=8] Soy {pueblo}. Han vuelto los {pueblo:mp} de fuera. Dicen que todo sigue igual. No sé si es un piropo. Me lo quedo.

## puente
voz 0 OPERACIÓN SALIDA. Se prevén cientos de miles de desplazamientos y una sola pregunta: «¿Has cerrado el gas?».
nerea 0 Puente. Me vuelvo a casa con la lavadora puesta en la maleta. Mi madre no me espera en el andén. Espera a la maleta.
inigo 0 Puente. {eltren}, lleno de gente feliz. Yo voy a trabajar. Nadie se me sienta enfrente: se huele la corbata.
joost 1 He aprendido otra palabra: «puente». En mi país un puente es para cruzar un canal. Aquí es para no ir el lunes. La ingeniería española es superior.
ramon 0 Puente: ocho kilómetros de cola en la salida. Yo voy en dirección contraria, con la radio alta y la conciencia tranquila.
suso 0 ¿Hago puente? Depende. El puente me hace a mí.
paloma 1 Puente. Triple de maletas, triple de bocadillos. Hoy no atiendo consultas.
tomas 0 Puente en {eltren}: cuatro asientos ocupados por abrigos. Los he revisado. Ninguno llevaba billete.
chicas 1 Puente. Nosotras estamos jubiladas y hacemos puente igual, por solidaridad.
loli 1 Puente: he hecho más cafés que en toda la quincena. La máquina ha pedido hablar con el sindicato.
tenfe 0 Con motivo del puente, reforzamos el servicio. Se ruega puntualidad. A ustedes. Nosotros haremos lo que se pueda.
elena 0 Puente. Cojo {eltren} con cuarenta exámenes sin corregir. Han viajado conmigo a tres comunidades autónomas y siguen sin corregir.

## examenes
nerea 0 Época de exámenes. En {eltren} vamos todos con apuntes. Una señora me ha preguntado la lección. Me la sabía ella.
nerea -1 [pgen<85] Época de exámenes: si el tren llega tarde hoy, me examina el maquinista. De Farmacología. Y apruebo.
rodri 0 El vagón, lleno de estudiantes. «Yo me quité de encima los exámenes», les he dicho. Luego me he acordado de que no.
reme 0 Exámenes. He repartido {taper} entre los del vagón, que están en los huesos. Uno ha dicho que hoy aprobaba. Por estómago, desde luego.
sor 0 En época de exámenes nos llegan veinte velas al día. Ponemos las que podemos. A Estadística le ponemos dos.
tomas 0 Le he pedido el billete a una chica con apuntes. Me ha dado el tema 6. Se lo he picado.
elena 0 Vigilo exámenes. Un alumno ha escrito que el Ebro «desemboca con retraso». Se nota que coge el tren.
paloma 0 Estudiantes en el andén, nerviosos, comiendo sin mirar. Junio y enero son mis dos cosechas.
fatima 0 A los que vais a examen de Enfermería en {eltren}: dormid. Es lo único que no os van a dejar repetir.
lucia 0 [mes=5,6] Mi hija hace la selectividad. He estudiado con ella en {eltren}. A mí me ha caído la Restauración. A ella, no sé.
dato 0 Dato: en época de exámenes sube el consumo de café y baja el volumen del vagón. En el gráfico se cruzan a las 7:40.

## sanfermin
nerea 1 [con=1 d=5-8] {eltren} va de blanco y rojo. He subido yo de verde y me han mirado como a un semáforo.
tomas 1 [con=1 d=6-14] He revisado {eltren} con cuarenta pañuelos rojos y una charanga. El trombón llevaba billete. El que lo tocaba, no.
joost 1 [con=1 d=6-14] Voy a Pamplona en {eltren}. Mi seguro me ha llamado él a mí.
jacinto 1 [con=1 d=6-14] La gente corre delante de los toros. Yo he corrido para fotografiar un refuerzo de San Fermín. A cada cual, lo suyo.
sor 0 [con=1 d=12-15] «Pobre de mí», cantan en el tren de vuelta de Pamplona. Van hechos un cromo. Les hemos dejado agua en el andén.
yoli 1 [con=1 d=6-14 prod=AVE,Intercity] Barra de {eltren}: he servido 200 cafés a la vuelta. A la ida no pidieron café.
eutimio 0 [con=0 d=6-14] San Fermín. A Pamplona, en tren, no llego. Lo veo por la tele, con el pañuelo puesto y el volumen alto, por ambiente.
joost -1 [con=0 d=5-14] Quería ir a San Fermín en tren. No hay. Un señor me ha ofrecido sitio con las vacas. Creo que era una broma.
chicas 1 [con=1 d=7-13 h=10-11] Encierro a las ocho, churros a las nueve, tren a las diez. Pilar corrió. Hacia los churros.

## fallas
vicent 2 [con=1 d=10-14] Que nadie me hable hasta el 19. Y si venís a la mascletà en {eltren}, traed tapones y hambre.
vicent 1 [d=15-19] He visto en el tren a un señor comiendo «paella» con guisantes. Es Fallas: he respirado, he contado hasta cinco y he llamado a mi madre.
paloma -1 [con=1 d=1-19] Mascletà a las dos. Lo digo como paloma: no hay palabras. No hay palabras porque no nos oímos.
reme 1 [con=1 d=15-19] He ido a las Fallas en {eltren}. He llevado {taper}. He vuelto con buñuelos. Hay que saber cuándo rendirse.
dani 1 [con=1 d=15-19 h=14-16] València en Fallas. Me he puesto a tocar el contrabajo a las dos en punto. Nadie ha notado nada. Yo tampoco.
suso 0 [d=16-20] ¿Tiene sentido hacer una cosa todo el año para quemarla en una noche? Depende. ¿Usted ha trabajado en una oficina?
joost 1 [con=1 d=17-20] En València queman estatuas de tres pisos delante de los bomberos. Los bomberos miran con un bocadillo. No tengo palabras en mi idioma.
fatima 0 [con=1 d=19-20] Tren de vuelta de Fallas: huele a pólvora, a chocolate y a zapato nuevo. Medio vagón duerme con la boca abierta y cara de niño.
vicent -1 [con=0 d=5-18] Fallas, y sin un tren en condiciones a València. Mi primo viene de fuera y me ha dicho «ya llegaré a la cremà». A la de qué año.

## semanasanta
maca 2 Semana Santa. En {eltren} van tres trombones, dos cirios y un señor que lleva desde el lunes sin apoyar el talón. El paso, al compás.
sor 2 Semana Santa. El tren pasa por la noche y baja el ruido al pasar por la procesión. Nadie se lo ha pedido. Gracias.
reme 2 Torrijas. No digo más. Bueno, sí: cuarenta y ocho. Y llegarán al andén unas treinta, que me conozco el vagón.
aurelio 1 Una vez paré doce minutos para que cruzara un paso por las vías. En el parte puse «obstáculo de categoría».
joost 1 Primera Semana Santa en {pueblo}. He preguntado si llovería y se han callado cuarenta personas. Algo he hecho mal.
> maca 1 Todo, Joost. Eso no se dice en voz alta hasta el lunes.
paloma 0 Cera en el suelo, incienso y silencio. La única semana en que nadie me echa de ningún sitio.
tomas 1 Un capirote mide unos ochenta centímetros. El portaequipajes, cincuenta. Hemos llegado a un acuerdo.
voz 0 SE MIRA AL CIELO en {pueblo}. {eltren} llega completo. El hombre del tiempo, custodiado.
elena 0 Semana Santa. Los alumnos dicen «vacaciones», la agencia dice «escapada» y mi madre dice «potaje». Las tres cosas en {eltren}.
suso 0 ¿Llueve en Semana Santa? Depende. ¿Has comprado billete?
yoli 1 [prod=AVE,Intercity] Semana Santa en la barra: un nazareno me ha pedido una pajita. Por el capirote. Nunca me había sentido tan útil.
eutimio 1 Semana Santa en el pueblo. Vuelven los que se fueron, preguntan qué ha cambiado y les enseñamos la farola.
alex 1 Noa viene por Semana Santa. Cuatro días. Le he hecho un horario. Me ha dicho que le quite las paradas intermedias.

## feria
maca 2 [con=1] Feria. {eltren} trae más volantes que asientos. He ayudado a doblar tres vestidos y a uno le ha hecho falta billete propio.
> tomas 2 Lo confirmo. Plaza 4B. Buen comportamiento.
maca 0 [con=0] Feria en Sevilla y yo explicándole a mi primo que en tren, de momento, no. Dice que viene andando. Lo peor es que lo conozco.
joost 1 [con=1] En la Feria me han dado un vino que se llama rebujito. He bebido como si fuera limonada. He conocido a toda la caseta. No recuerdo mi caseta.
paloma 2 [con=1] Feria de Sevilla. Pescaíto frito. Mi hermana vive allí y no contesta a los mensajes. Normal.
inigo 1 [con=1] Reunión de trabajo en la Feria. El cliente ha dicho «luego lo vemos». Eso fue el martes. Hemos vendido cero tornillos y nos queremos muchísimo.
aurelio 1 [con=1] A la Feria se llevaba el tren con cuidado: los trajes ocupan, y arrugar uno es falta grave.
chicas 2 [con=1] Doce trajes de lunares en {eltren}. Desde fuera se debía de ver borroso.
dato 1 [con=1] Dato: un traje de flamenca ocupa lo que dos viajeros sentados. No existe tarifa. Se sugiere aplauso.

## cole
sonia 1 [d=5-16] Vuelta al cole. Mochila de cinco kilos, niña de quince. El tren ha arrancado y se ha sentado sola. De golpe. Bien.
elena 0 Vuelta al cole. Este curso me ha tocado {destinoDocente}. He mirado el horario del tren antes que el del instituto. Cada una tiene sus prioridades.
elena 1 Primer día de clase en {destinoDocente}. Los alumnos: «¿Y usted cómo ha venido?». En tren. He ganado autoridad.
nerea 0 Vuelvo a clase. {eltren}, el mismo asiento, la misma señora. «Te veo más mayor», me ha dicho. Llevamos tres años y no sé cómo se llama.
candela 1 Vuelta al cole. «¿Qué quieres ser de mayor?». Maquinista. «¿Y si no?». Maquinista de otra línea.
reme 0 Mi nieto vuelve a la ciudad. Le he llenado la mochila con {taper}. En el andén me ha dicho «abuela, que te vas a quedar sin nada». Pues eso.
paloma 1 Septiembre: vuelven los niños y vuelve el bocadillo de media mañana. Feliz año nuevo.
pau 0 Septiembre. En el andén estamos los mismos, un poco más morenos y en el mismo orden. Nos hemos saludado con la ceja.
rodri 0 Vuelta al cole. Los niños estrenan lápices y yo estreno convocatoria. Llevo {intento}. Los lápices me hacen la misma ilusión.
voz 0 VUELTA A LA RUTINA. {eltren} recupera a sus viajeros de siempre. Se recupera también el que habla alto.

## carnaval
maca 2 [con=1] Carnaval en Cádiz. En {eltren} van seis sotas, una fregona y un señor de traje que resultó no ir disfrazado. Qué apuro.
tomas 1 He revisado hoy a tres piratas, a un semáforo y a otro revisor. El otro revisor iba de broma, pero cobraba con más soltura que yo.
paloma 0 Un señor se ha disfrazado de paloma. Le hemos hecho sitio en la viga. No ha sabido subir.
sor 0 Una muchacha del tren iba disfrazada de monja. La hemos saludado como a una más. Se ha puesto muy recta. Todavía estamos a tiempo.
jacinto 0 He ido al carnaval de maquinista de vapor. Me han dicho «¡qué bien, un minero!». He vuelto a casa andando.

## pilar
chicas 2 [con=1 d=5-15] ¡Pilares! Llega {eltren} y nosotras ya estamos en el andén. Santo de Pilar: que nadie haga planes hasta el 14.
jacinto 1 [con=1 d=10-13] Zaragoza en fiestas. Todos van a la ofrenda de flores. Yo iré luego. Es que entra un refuerzo por la vía 5.
reme 1 [con=1 d=10-13] He ido al Pilar en {eltren}. He llevado flores y {taper}. A la Virgen le he dejado las flores, aunque dudé.

## hogueras
alex 1 [con=1 d=19-25] Hogueras en Alicante y Noa llega en {eltren}. Le he dicho que la espero junto al fuego. Hay ochenta y siete fuegos. No lo pensé.
joost 1 [d=22-24] Noche de San Juan. He saltado una hoguera pidiendo un deseo. El deseo era caer al otro lado.
sor 0 [d=23-24] San Juan. En el huerto hemos quemado los papeles del año. Nos hemos dejado un horario viejo de trenes, por cariño.

## mercancias
fulgen 2 Mis lechugas van en tren: {eltren}. Salen de noche y llegan frescas. Yo salí una vez de noche y no llegué ni parecido.
ramon 1 {lalinea} lleva mercancías: {trenes} al día. Me quita kilómetros malos y me deja los buenos: de la vía a la tienda. Por mí, firmado.
dato 1 Dato: un tren de mercancías quita unos cuarenta camiones de la carretera. Entre {origen} y {destino} hay {trenes} por sentido. Multiplique usted.
jacinto 2 He visto pasar {eltren}. Veintidós vagones. ESTOS sí se llaman vagones. Llevo toda la vida esperando poder decirlo.
> dato 1 He archivado este mensaje en «momentos de plenitud».
mila 1 {eltren} no protesta, no pide café y no pregunta si llega. El viajero perfecto pesa mil toneladas y viene de {origen}.
aurelio 1 Llevar un mercante es otra cosa: empiezas a frenar en un pueblo y acabas en el siguiente. Buen servicio al que lleve hoy {eltren}.
candela 1 He contado los vagones del mercancías: veintiuno. Mi abuelo dice veintidós. Hemos quedado mañana para el desempate.
paloma 1 Ha pasado un tren con cereal. A GRANEL. Me he tenido que agarrar a la viga.
inigo 2 Mi tornillería viaja en {eltren}. He ido al andén a despedirla. No me avergüenza decirlo.
pueblo 1 Soy {pueblo}. De noche pasa el mercancías y tiemblan un poco los vasos. Me gusta. Es como si alguien roncara en casa.
voz 1 {trenes} de mercancías por sentido entre {origen} y {destino}. La autovía, aliviada, prefiere no hacer declaraciones.
loli 1 Los del mercancías paran a las cuatro de la mañana y piden huevos fritos. A las cuatro. Con ellos no hay «¿tienes algo ligero?».
suso 1 ¿Es bonito un mercancías? Depende. ¿Usted ha esperado alguna vez un paquete?
vicent 1 Me dicen que el arroz viaja en {eltren}. Bien. Mientras nadie lo cocine por el camino.
marta 1 Un mercancías cargado y ni un camión pegado a mi rueda trasera. Hoy la carretera olía a campo.
carmen 1 Cuando pasa {eltren}, la vía baja unos milímetros y vuelve a subir. Esos milímetros son mi trabajo. No los ve nadie. Mejor.
nerea 0 Se ha parado a nuestro lado un mercancías lleno de contenedores. Una señora ha dicho: «Ahí va lo mío». Lo suyo era una freidora.
tomas 1 El mercancías no lleva interventor. Allí nadie se ha dejado el billete en la otra chaqueta. A veces los veo pasar y suspiro.
xuacu 1 En la vía estrecha llevamos carbón, acero y paraguas olvidados. Lo tercero es lo que más ocupa.
eutimio 1 El mercancías no para en mi pueblo, pero pita al pasar. Tengo familia que no llega a tanto.

## sinMercancias
ramon -1 Otra noche en la autovía, detrás de treinta y siete camiones como el mío. Hay una vía al lado. Vacía. Nos miramos las dos cosas y no decimos nada.
fulgen -1 Cuarenta camiones de lechuga salen hoy de la comarca. En fila, de noche. A eso, con raíles debajo, se le llama tren.
dato -1 Trenes de mercancías en la red: ninguno. Camiones en la autovía: haga usted la suma mientras adelanta.
marta -1 Me han pasado once camiones en un kilómetro. Con cariño les digo: tenéis una vía ahí al lado. Pedídsela a alguien.
inigo -1 Un pedido de dos toneladas de tornillo, por carretera. Ha llegado bien. El conductor, regular: se ha dormido en la nave, abrazado al albarán.
voz -1 SIN TRENES DE CARGA. La mercancía va por carretera y la carretera, por lo que se ve, no va.

## competencia
aurelio 0 Me ha adelantado por la otra vía un tren de otra compañía, muy lustroso. Le he saludado. En la vía somos todos vecinos.
inigo 0 A {destino} también se puede ir con la competencia. He probado. Me senté enfrente de un comercial. Era yo dentro de quince años. He vuelto a ten fe.
suso 0 ¿Con cuál voy a {destino}? Depende. ¿Quiere llegar barato, quiere llegar pronto o quiere quejarse a gusto?
tenfe 0 Nos preguntan por la competencia en la línea de {destino}. La respetamos mucho. Sale a la misma hora por la vía de al lado y hace muchísimo ruido.
joost 1 Ahora puedo elegir entre varias compañías para ir a {destino}. He tardado más en elegir que en llegar.
nerea 1 Desde que hay competencia a {destino}, mi abuela viaja más barato que yo en el autobús de la facultad. Mi abuela ha estudiado mucho el asunto.
paloma 1 Otra compañía en el andén 6. Bollería francesa. Estoy valorando ofertas.
jacinto 0 A los que preguntáis si engaño a ten fe con los trenes de la competencia: solo los fotografío. Y con teleobjetivo.
tomas 0 Un viajero me ha enseñado un billete de otra compañía. Le he dicho que su tren era el de al lado. Ha mirado los dos. Se ha quedado con cara de boda.
chicas 1 Hemos ido a {destino} con los otros. Muy majos. Pero no caben doce alrededor de una mesa y así no se puede hablar de nadie.
dato 0 Con varias compañías en el corredor de {destino} bajan los precios y suben los trenes. Los que no suben son los ascensores.
anselmo 0 Reclamación n.º {reclamacion}, dirigida por primera vez a otra compañía. No me contestan. Con ten fe al menos era una relación.
loli 0 Los de la otra compañía también paran en mi barra. Aquí no pregunto a nadie con quién viaja. Pregunto si con leche.
alex 1 Con tanta compañía a {destino}, el billete me ha salido a precio de bocadillo. El bocadillo me ha salido a precio de billete.
sonia 0 A {destino} se puede ir con varias compañías. En todas pregunto si cabe el carrito. En una me han dicho que sí antes de verlo. Novatos.
eutimio 0 Varias compañías se pelean por llevar gente a {destino}. Aquí, si quieren, también se pueden pelear. Hay sitio y no molestan a nadie.

## noche
fatima 0 [h=27-27.3] Tres de la mañana. En la planta duermen todos. A lo lejos pasa un tren y la de la 8 dice, sin abrir los ojos: «El de mi pueblo».
aurelio 1 [h=22-25] De noche, desde la cabina, España son luces sueltas y perros. Lo echo de menos. A los perros, sobre todo.
rodri 0 [h=24.45-24.7] Las doce y media y voy por el tema {tema}. El vecino de arriba ha empezado a contestar bien a las preguntas.
paloma 0 [h=22-24] Estación cerrada. Barren, apagan y se van. No sabéis lo bonito que es esto cuando no hay nadie arrastrando una maleta.
dani 1 [h=24-26] Vuelvo de tocar. En el andén, un borracho muy educado me ha pedido «algo de alegría». Con el contrabajo. Lo hemos intentado los dos.
ramon 0 [h=24-28] Cuatro cafés, luna llena y un mercancías que va en paralelo. Llevamos así veinte minutos. No sé cómo se llama, pero le tengo aprecio.
reloj 0 [h=22] Son las 10:10 de la noche. Dos veces al día, señores. Constancia.
alex 0 [h=23-25] Último tren perdido. El siguiente, a las 6:05. Noa me ha mandado una foto de su sofá. Está muy bien el sofá.
carmen 1 [h=26-26.4] Las dos de la mañana en la vía. Frío, focos y una liebre que viene todas las noches a ver cómo va la obra. La hemos puesto en el parte.
suso 0 [h=23-25] ¿Pasa el último tren a las doce o a las doce y pico? Depende del pico.
eutimio 0 [h=21-24] Desde la cama se oye el tren de la noche. Si pasa, me duermo. Si no pasa, también, pero preocupado.
lucia 0 [h=22-22.3] Las diez de la noche y sigo en una llamada desde {eltren}. «¿Se oye un tren?». Se oye un tren, sí. Es lo único que funciona de esta reunión.
tenfe 0 [h=21-23] Buenas noches. Cerramos la atención por esta cuenta hasta mañana a las ocho. Si su tren es ahora, le deseamos lo mejor.
sor 0 [h=21-23] Pasa el último y apagamos el patio. Nunca hemos sabido quién va dentro. Le deseamos buenas noches igual, a todos en general.
joost 0 [h=23-24.5] A esta hora, en mi país, se duerme. Aquí me han preguntado en el andén si ya había cenado. En futuro: «¿Cenaremos?».
tomas 0 [h=22.5-24] Último servicio del día. En el último coche dormía un señor. Tenía que haberse bajado en el viaje de ida.
maca 0 [h=22-24.5] Andén en silencio. Un señor ha silbado por soleá, bajito. Le han contestado desde el de enfrente. Ha llegado el tren y cada uno a lo suyo.
pueblo 0 [h=22-24] Soy {pueblo}. Ha pasado el último. Cuento las ventanillas encendidas y a veces alguien saluda. Yo dejo la farola puesta, por contestar.

## nada
reloj 0 [h=10] Las 10:10. Sin novedad.
paloma 0 Hoy no ha pasado nada. He andado de la columna 3 a la 7 y he vuelto. Mañana, al revés.
suso 0 ¿Ha pasado algo hoy? Depende de lo que esperases.
eutimio 1 Hoy el tren ha venido, ha parado y se ha ido. Lo digo porque nadie lo cuenta cuando va bien.
voz 0 SIN INCIDENCIAS. Redacción desolada. Se buscan testigos de cualquier cosa.
sor 1 Día sin nada que contar. De esos se hacen las vidas buenas.
jacinto 0 Para quien lo haya llamado «vagón»: es un coche. Los vagones llevan carbón. Los coches llevan gente como usted, que los llama vagones.
inigo 0 El señor de enfrente lleva desde {origen} diciendo «te dejo, que entro en un túnel». En esta línea no hay ningún túnel.
reme 1 Hoy solo he ido a ver pasar el tren. He llevado silla. Y {taper}, por si paraba.
mila 1 {eltren} ha salido a su hora y nadie ha aplaudido. Es lo bonito de este oficio: si lo haces bien, no se nota.
aurelio 0 He soñado que llegaba tarde a tomar el servicio. Me jubilé en 2019. El subconsciente no firma finiquitos.
tomas 0 Un viajero me ha enseñado el billete de otro día, de otro tren y de otra señora. Le he deseado buen viaje. Hay que saber perder.
tomas 0 «Es que el billete lo lleva mi marido». El marido iba en otro tren. Les he deseado suerte a los dos.
yoli 0 [prod=AVE,Intercity] Me han pedido un café «sin nada». Sin azúcar, sin leche, sin tapa. Le he dado el vaso vacío. Nos hemos mirado. Me ha dado las gracias.
yoli 0 [prod=AVE,Intercity] En la barra de {eltren} hay dos tipos de persona: la que recoge su taza y la que cree que la taza se jubila.
pau 0 Me han preguntado si este es el tren del aeropuerto. No lo era. Hemos mirado los dos el mapa con mucho respeto y seguimos sin saberlo.
lucia 0 «¿Se me oye?». «Se te oye». «¿Se me ve?». «Se te ve». Cuatro personas, un tren y doce minutos de mi única vida.
dani 0 «¿Eso es una guitarra grande?». He dicho que sí. El viaje era largo y yo ya no soy joven.
marta 0 He subido con casco, chubasquero y una pernera remangada. Me han hecho sitio enseguida. No creo que fuera por educación.
vicent 0 [prod=AVE,AVLO,Avant,Intercity] Señora del asiento 4C de {eltren}: lo que lleva en el táper es arroz con cosas. Buen viaje, y sin rencor.
> reme 0 Es arroz con lo que me da la gana, guapo. Tenedor hay de sobra.
> vicent 1 Rectifico. Está buenísimo. Sigue sin ser paella.
elena 0 Un alumno ha escrito que el primer tren fue de Barcelona a Mataró «y luego volvió, porque era mi pueblo». Le he puesto un nueve.
carmen 0 La gente mira por la ventanilla. Yo miro la junta, la brida y el tirafondo. No lo recomiendo: ya no se puede viajar tranquila.
fulgen 1 Hoy {eltren} ha pasado mientras almorzaba. Los de dentro miraban mi bocadillo y yo su aire acondicionado. Empate.
dato 0 Dato: entre las tres y las cuatro de la madrugada no me ha preguntado nadie nada. La hora más feliz de una cuenta automática.
candela 1 He jugado a los trenes con mi abuelo. Él hacía de retraso.
alex 0 Salgo pasado mañana. Tengo la maleta hecha desde el puente anterior. No estoy nervioso.
xuacu 0 Vía estrecha: menos ancho, misma opinión.
loli 0 Un cliente me ha pedido «lo de siempre». No lo había visto en mi vida. Le he puesto un lomo con queso. Ha dicho: «Eso».
anselmo 0 Hoy no tengo nada que reclamar. He ido a la ventanilla igualmente, por si se preocupaban.
> tenfe 0 Estimado {quien}: le echábamos de menos. No es una respuesta oficial.
carla 0 Un café, una ventanilla y {destino} al fondo. El vaso es de papel, la mesa cojea y hay migas. El encanto lo pongo yo.
joost 0 Hoy he aprendido «ahora mismito». Contiene mucha menos prisa de la que parece.
joost 1 El señor de al lado me ha dado chorizo sin presentarse. En mi país eso sería un contrato.
rodri 0 He repasado el tema {tema} en voz baja en {eltren}. La señora de enfrente se ha santiguado.
nerea 1 Me he dormido y me he bajado dos paradas después. He descubierto un sitio precioso. No pienso volver.
tenfe 0 Buenos días. Hoy no tenemos nada que lamentar. Lo lamentamos.
tenfe 0 En respuesta a su mensaje de {mesLejano}: sí.
tenfe 0 Atendemos ahora los mensajes de {mesLejano}. Aquel tren ya ha llegado. Esperamos haberle sido de ayuda.
fatima 0 Una señora me ha tomado el pulso en el tren mientras me dormía. «Es que tenía usted mala cara». Era ginecóloga. Estoy bien.
maca 0 Me ha tocado al lado uno que da los buenos días al vagón entero. Al principio da cosa. Al tercer día lo echas en falta.
ramon 0 Hoy he hecho noche al lado de una estación. Cada tren es como una ola. He dormido como un niño con peaje pagado.
chicas 0 Hoy no viajamos. Hemos quedado en la estación igualmente. Pilar dice que las sillas de aquí le sientan mejor.
pueblo 0 Soy {pueblo}. Hoy ha refrescado. Eso es todo.
pueblo 1 [h=20-22] Soy {pueblo}. Se ha bajado una chica del tren, ha mirado alrededor y ha dicho «qué bien huele». Llevo todo el día sin saber qué hacer con las manos.
alcaldia 0 Comunicado: en {pueblo} no hay novedad. Lo comunicamos porque hay quien pregunta y porque el folio ya estaba en la impresora.
aitana 0 [prod=Regional,Intercity,AVE] He mirado al norte desde {eltren}. Ahí siguen. Uno se queda más tranquilo cuando comprueba las montañas.
marta 0 Me preguntan por qué llevo la bici en el tren si puedo ir pedaleando. Por qué no elegir. Por qué no tenerlo todo. Por qué hay viento en contra.
joost 1 Un {destino:ms} me ha contado su vida entera entre dos paradas. Cuando me ha preguntado por la mía, me bajaba. Se la debo.
chicas 0 Se ha sentado con nosotras una {destino:fs}. En media hora sabíamos lo de su yerno, lo de su rodilla y lo del terreno. Vuelve el jueves.
vicent 0 Una {destino:fs} me ha dicho que su arroz sale mejor que el mío. No he contestado. Me he bajado en la siguiente a que me diera el aire.
aitana 0 He dado los buenos días a un señor en el tren y me ha dado conversación, queso y las coordenadas de un mirador. Por ese orden.
aitana 0 El vagón entero mirando el móvil y fuera un quebrantahuesos. No he dicho nada. Uno de los dos tenía que disfrutarlo tranquilo.
xuacu 0 Hoy ha llovido por los dos lados del tren. En la vía estrecha a eso lo llamamos simetría.

## r:nada
suso 0 Depende, {quien}.
tenfe 0 Hola, {quien}: gracias por su mensaje. No requiere respuesta. Esta es la respuesta.
paloma 0 {quien}, ¿todo esto lo has escrito sin soltar una miga?
reloj 0 A las 10:10 me pasó algo parecido, {quien}.
sor 0 Qué bien contado, {quien}. Lo leeré esta noche en el refectorio. Con las eses en su sitio.
eutimio 0 {quien}, eso lo pones en un pueblo y es noticia hasta Navidad.

## demanda
dato -1 [falta=Cercanías] El país pide Cercanías: la barra va por el {barra} %. Cada mañana hay un millón de personas buscando sitio en la misma rotonda.
pau -1 [falta=Cercanías] Faltan cercanías. Lo digo desde una parada de autobús, viendo pasar otros autobuses. Excusa número {excusa}: la geografía.
sonia -1 [falta=Cercanías] Tres cuartos de hora en coche para nueve kilómetros. La niña ya sabe decir «atasco». «Agua» todavía no la pronuncia bien.
dato -1 [falta=Regional] Faltan regionales: la demanda sin cubrir va por el {barra} %. Entre la gran velocidad y la nada debería haber algo. Se llamaba «el tren de toda la vida».
eutimio -1 [falta=Regional] Mucho tren a trescientos por hora y de mi pueblo al de al lado no hay manera. Yo no quiero ir rápido. Quiero ir.
elena -1 [falta=Regional] Mapa mudo: que coloquen los trenes regionales. Los alumnos preguntan si falta tinta. No, chicos. Faltan trenes.
dato -1 [falta=Larga] La Larga distancia se queda corta: {barra} % de demanda sin cubrir. La gente quiere ir lejos. No juzguemos los motivos.
inigo -1 [falta=Larga] He pedido billete para mañana y no queda. Para pasado, tampoco. Me han ofrecido el jueves de pie. En sentido figurado. Creo.
alex -1 [falta=Larga] Faltan trenes largos. Hay amores que no caben en un autobús de seis horas con una película de coches.
dato -1 [falta=Mercancías] Las fábricas piden trenes de mercancías: {barra} % de demanda sin cubrir. Los camiones también. No lo dicen, pero se les ve cansados.
fulgen -1 [falta=Mercancías] El puerto está a tres horas y el tren, a un «ya veremos». Tengo cuarenta palés de lechuga que no entienden de «ya veremos».
dato -1 [barra>=40] Lo que más se pide hoy en la red: «{peticion}». Yo solo paso el recado.
voz -1 [barra>=40] CARTAS AL DIRECTOR. «{peticion}», escriben los vecinos. Es la cuarta carta esta semana. Han empezado a venir con dibujo.
nerea -1 [falta=Cercanías] Salgo de casa a las seis para entrar a las ocho. Con un tren cada veinte minutos me saco la carrera y otra de regalo.
reme -1 [falta=Regional] Mi hermana vive a cuarenta kilómetros. Para ir en tren hay que pasar por la capital y volver. Cuando llego con {taper}, ya es la hora de cenar.
joost -1 [falta=Larga] He querido comprar un billete para lejos y me han puesto en lista de espera. En la lista ya tengo amigos.
ramon -1 [falta=Mercancías] Otra fábrica que pide tren y le mandan camiones. Yo vivo de esto, no me quejo. Pero me gustaría vivir de esto y, además, en mi casa.
inigo -1 [falta=Mercancías] Me piden tornillos desde tres puertos y no hay tren que los lleve. He probado con la maleta. En el control ya me llaman por mi nombre.

## pais
dato 1 [conTren>=40] El {conTren} % de la gente tiene ya un tren útil cerca de casa. El resto tiene un mapa y mucha paciencia.
dato -1 [conTren<40] Solo el {conTren} % de la gente tiene un tren útil cerca. El resto tiene un mapa, un coche y una opinión.
elena 1 [salvados>=2] {salvados} pueblos que se apagaban han vuelto a crecer. Los he puesto en el mapa con chinchetas verdes. He tenido que ir a por más chinchetas.
eutimio 2 [salvados>=2] {salvados} pueblos se han dado la vuelta. No es que el tren haga milagros. Es que pasa a una hora decente.
elena -2 [perdidos>=2 saldo<0] {perdidos} pueblos que aguantaban han empezado a vaciarse. En el mapa no cambia nada. Ese es el problema de los mapas.
dato 1 [co2>=20] CO₂ que se ahorra al año por ir en tren: {co2}. No sé cuántos árboles son, pero me han dado las gracias dos encinas.
marta 1 [co2>=20] {co2} de CO₂ menos al año gracias al tren. Y a mi bici, que no sale en el informe, pero ella lo sabe.
tenfe 1 [conTren>=55] El {conTren} % del país tiene tren a mano. Seguimos trabajando para el otro {sinTrenPct} %, que nos escribe muchísimo.

## estacionMal
sonia -2 Ascensor de {estacion}: averiado. Cartel del ascensor: impecable. He subido el carrito a pulso con dos chicos que no conocía. Ya son familia.
anselmo -1 Reclamación n.º {reclamacion}. Expone: que en {estacion} hay un solo banco y es de los que no se pueden usar de banco. Solicita: un banco.
paloma -1 {estacion}: charcos, corriente y una papelera sin fondo. Yo estoy a gusto. Eso debería preocuparos.
joost -1 En {estacion} he visto un baño cerrado con un cartel que dice «use el otro baño». El otro cartel dice lo mismo. Es arte.
carla -1 {estacion}: fluorescentes, eco y un gotelé con historia. Hasta yo tengo un límite, y es este.
dato -1 {estacion}: satisfacción de {satis} sobre 100. En las encuestas alguien ha escrito «frío» en el apartado de sugerencias.
reme -1 En {estacion} hay una corriente que te cambia las ideas de sitio. He dejado una rebeca en el banco por si a alguien le hace falta.
nerea -1 [h=7] {estacion}, siete de la mañana: luz verde de acuario y máquina de café que solo da cambio. Al menos da algo.
suso -1 ¿Está mal {estacion}? Depende. ¿Tiene usted techo en casa?
rodri -1 He esperado una hora en {estacion}. Una luz parpadeaba cada tres segundos. Me sé el tema {tema} en morse.
fatima -1 He visto habitaciones más alegres que {estacion}. Y yo trabajo en un hospital.
mila -1 A {estacion} le hacen falta pintura, bombillas y que alguien diga buenos días. Lo tercero es barato.
loli -1 En {estacion} no hay ni un café. Una estación sin café es un pasillo con corriente.

## estacionBien
paloma 1 {estacion} está limpísima. Bancos nuevos, plantas y luz. He tenido que limpiarme las patas antes de entrar. Yo.
chicas 2 {estacion} se ha quedado preciosa. Hemos merendado allí y se nos ha escapado el tren. Los dos trenes.
dato 2 {estacion}: satisfacción de {satis} sobre 100. Un viajero ha escrito «bien» y lo ha subrayado. Enmarcado queda.
sonia 2 {estacion}: ascensor que sube, rampa que llega y baño con cambiador. No me voy. Que me traigan el correo aquí.
reme 2 Qué gusto da esperar en {estacion}. Tan gusto que he dejado pasar uno. A mi nieto le he dicho que venía lleno.
carla 2 {estacion}: luz natural, bancos de madera y un señor leyendo el periódico en papel. Os juro que no es un montaje.
joost 1 He enseñado {estacion} a mis padres. Mi padre ha dicho «hm». En Utrecht eso es una ovación.
sor 2 Han puesto flores en {estacion}. Alguien las riega. No sabemos quién. Que siga sin saberse.

## cajaRoja
dato -1 La compañía cierra el mes en números rojos: {caja} M€. Por ahora los trenes no lo saben. Que nadie se lo diga.
loli -1 Que la compañía va justa de dinero, dicen. Yo fío, pero esto no me cabe en la libreta.
inigo -1 Cuentas de ten fe en rojo: {caja} M€. Les he hecho un descuento en tornillería. Hoy por ti, mañana por el eje delantero.
suso -1 ¿Está arruinada la compañía? Depende. ¿Cuándo miró usted la suya por última vez?
tenfe -1 Nuestra situación financiera es sólida. Como todo lo sólido, pesa y tiende a ir hacia abajo.
aurelio -1 Dicen que no hay dinero. En el 93 tampoco. Llegábamos igual, pero con las rodillas juntas.
jacinto -1 La compañía pierde dinero. Se empieza por no pintar y se acaba por no engrasar. Lo primero se ve. Lo segundo se oye.
reme -1 Que la compañía va mal de dinero. Yo he criado a cuatro con menos. Que me llamen: lo primero que se quita es la moqueta del despacho.

## cajaVerde
dato 1 Ingresos del mes: {ingresos} M€. Gastos: {gastos} M€. Por una vez, la resta va en el buen sentido de la marcha.
voz 1 ten fe GANA DINERO este mes. En la sede han pedido que se repita la frase, más despacio.
suso 1 ¿Gana dinero la compañía? Pues mire, este mes, sí. Me he quedado sin mi respuesta.
rodri 1 La compañía ha ganado dinero este mes. Si convocan plazas, que avisen en voz alta. Voy en el coche 3.
eutimio 1 Que hay beneficios, dicen. Pues ya saben dónde vivimos. Somos los del poste.
loli 1 La compañía ha ganado dinero. Uno de los despachos ha venido a desayunar y ha dejado propina. Once céntimos, pero con intención.
anselmo 1 Reclamación n.º {reclamacion}. Expone: que la compañía tiene beneficios. Solicita: un banco con respaldo en cada andén. Que luego se lo gastan en círculos.
paloma 1 La compañía gana dinero. Yo pido poco: vigas sin pinchos y cruasanes de los que se deshacen.

## perdon
nerea 2 En {mesRecuerdo} me quejé de {lalinea}. Hoy: {puntualidad} % en hora. Retiro lo dicho. Lo guardo en un cajón, pero lo retiro.
anselmo 2 Reclamación n.º {reclamacion}. Expone: que en {mesRecuerdo} reclamó por {lalinea} y ya funciona. Solicita: que conste que fue por él.
pau 2 En {mesRecuerdo} puse verde a {lalinea}. Hoy va al {puntualidad} %. Le debo una disculpa y a mi jefe, varias.
jacinto 2 {lalinea}: en {mesRecuerdo} la apunté a lápiz. Hoy, {puntualidad} % en hora. La he pasado a boli. Me ha costado, no por ella: por el boli.
suso 1 En {mesRecuerdo} dije que {lalinea} no tenía arreglo. Dependía.
aurelio 2 De {lalinea} dije cosas en {mesRecuerdo}. Hoy va al {puntualidad} %. Al compañero que lo lleva: aquí tienes un café pagado.
voz 2 FE DE ERRATAS. Donde en {mesRecuerdo} dijimos «{lalinea} es un caos», debe decir «{lalinea} va al {puntualidad} %». Lamentamos la alegría.
loli 1 En {mesRecuerdo} vendía yo cuarenta cafés con cada retraso de {lalinea}. Hoy, cuatro. Me alegro tanto que casi me lo creo.
inigo 2 En {mesRecuerdo} perdí un cliente por culpa de {lalinea}. Hoy he llegado en hora y lo he recuperado. Sigue sin necesitar tornillos, pero con mejor cara.
sonia 2 Me quejé de {lalinea} en {mesRecuerdo}, con razón y con carrito. Hoy ha ido bien. Lo digo con la misma letra de grande.
joost 2 En {mesRecuerdo} escribí a mis padres sobre {lalinea}. Hoy va al {puntualidad} % y no me creen. Me han pedido una foto con el reloj.
reme 2 En {mesRecuerdo} la comida llegaba fría por culpa de {lalinea}. Hoy ha llegado templada. Eso es ir en hora, y no hace falta ningún porcentaje.
rodri 1 De {lalinea} me quejé en {mesRecuerdo}. Ahora va en hora y me faltan ratos para estudiar. No hay quien me entienda. Yo tampoco.
lucia 2 En {mesRecuerdo} me perdí media reunión en {lalinea}. Hoy he llegado antes que el compañero que vive enfrente. Vive ENFRENTE.
eutimio 2 Lo que dije de {lalinea} en {mesRecuerdo} ya no vale: va al {puntualidad} %. Me he quedado sin conversación para todo el mes.

## sigue
nerea -2 En {mesRecuerdo} escribí que {lalinea} iba fatal. Lo vuelvo a escribir hoy para que no se diga que falta constancia.
anselmo -2 Reclamación n.º {reclamacion}. Expone: lo mismo que en {mesRecuerdo} sobre {lalinea}. Solicita: lo mismo. Adjunta: canas.
pau -2 Excusa número {excusa}: {lalinea}. En {mesRecuerdo} ya la usé. Mi jefe dice que al menos sea original. Que se lo diga a la catenaria.
jacinto -2 {lalinea} sigue al {puntualidad} %. En {mesRecuerdo} apunté lo mismo. Ya no gasto tinta: he puesto comillas.
inigo -2 {lalinea} sigue igual que en {mesRecuerdo}. El cliente ya me espera con el café frío, por si acierta.
voz -2 {lalinea}: {puntualidad} % de puntualidad. Reproducimos el titular de {mesRecuerdo} por ahorrar papel.
suso -2 En {mesRecuerdo} pregunté si {lalinea} iba a mejorar. Nadie me contestó. Voy entendiendo la respuesta.
sonia -2 En {mesRecuerdo} me quejé de {lalinea}. Sigue igual. La que ha crecido es la niña, que ya se queja sola.
> tenfe -2 Hola, {quien}: enhorabuena a la niña.
aurelio -2 {lalinea} va como en {mesRecuerdo}: al {puntualidad} %. Cuando una cosa tarda tanto en arreglarse es que alguien se ha acostumbrado.
reme -1 En {mesRecuerdo} os conté lo de {lalinea}. Sigue igual. Ya no llevo solo {taper}: llevo también la silla.
lucia -2 {lalinea}, como en {mesRecuerdo}. En el trabajo ya no me preguntan por qué llego tarde. Han movido la reunión a «cuando llegue Lucía».
rodri -2 En {mesRecuerdo} protesté por {lalinea}. Sigue al {puntualidad} %. Esperando me he aprendido dos temas enteros. No sé si dar las gracias.
marta -2 {lalinea} sigue como en {mesRecuerdo}. He calculado hasta dónde me compensa ir pedaleando. Cada mes sale más lejos.
joost -2 En {mesRecuerdo} me sorprendía lo de {lalinea}. Sigue igual y ya no me sorprende. Me dicen que con eso se consigue la nacionalidad.
fatima -2 Lo que dije de {lalinea} en {mesRecuerdo} vale para hoy. He llegado a la guardia tarde y dormida. Dormida iba a llegar igual.
eutimio -2 {lalinea} sigue como en {mesRecuerdo}. No me quejo: informo. La queja la puse en otoño del 98 y está en curso.

## encargoBien
voz 2 ENCARGO CUMPLIDO: «{encargo}». Se buscaban pesimistas para este reportaje y no han querido hacer declaraciones.
tenfe 2 «{encargo}»: hecho. Rogamos a quienes apostaron en contra que pasen por ventanilla.
suso 2 «{encargo}», cumplido. Yo dije «depende». Pues dependía de hacerlo.
alcaldia 2 Prometieron «{encargo}» y lo han hecho. Nos han pillado sin discurso para este caso. Gracias. Ya está. Gracias.
sor 2 «{encargo}», cumplido. Lo teníamos apuntado en la pizarra del refectorio. Lo hemos borrado entre todas, con el mismo trapo.
eutimio 2 Lo de «{encargo}» lo han hecho. He ido al bar a decirlo y no se lo ha creído nadie. He tenido que invitar.
jacinto 2 «{encargo}»: hecho. Página 40 de la libreta. Le he puesto una pegatina. Tengo cuatro pegatinas para toda la vida, conste.
dato 2 «{encargo}», cumplido en plazo. Mi base de datos no tenía esa casilla. La he creado hoy.
anselmo 2 Reclamación n.º {reclamacion}. Expone: que se prometió «{encargo}» y se ha hecho. Solicita: que se deje copia en un sitio visible.

## encargoMal
voz -2 «{encargo}»: NO SE LLEGÓ. La compañía habla de «aprendizaje». Los vecinos hablan de otras cosas, en la calle y bastante alto.
tenfe -2 «{encargo}» no se ha completado en el plazo. El plazo, en cambio, se ha completado perfectamente.
suso -2 «{encargo}» no salió. ¿Se podía haber hecho? Depende. ¿Se empezó?
eutimio -2 Lo de «{encargo}» se quedó en nada. Aquí ni nos hemos enfadado. Eso es lo que me preocupa.
alcaldia -2 «{encargo}» no se ha cumplido. Teníamos la cinta comprada. La hemos guardado con las otras.
anselmo -2 Reclamación n.º {reclamacion}. Expone: que se prometió «{encargo}». Solicita: que la próxima vez se prometa en voz más baja.
aurelio -2 No llegaron a tiempo con «{encargo}». Pasa. Lo malo no es llegar tarde: es no avisar por megafonía.
jacinto -1 «{encargo}», fuera de plazo. Lo dejo a lápiz. He visto cosas más tarde y en peor estado llegar a su sitio.
dato -2 «{encargo}», sin cumplir. Promesas ferroviarias incumplidas desde que hay registro: el registro también está sin acabar.

## politica
voz 0 Entra en vigor «{politica}». La mitad del andén está a favor, la otra mitad pregunta si afecta al de las 8:20.
suso 0 «{politica}». ¿Es buena idea? Depende de quién la pague y de quién la cuente.
tenfe 1 Ponemos en marcha «{politica}». Si nota algún cambio, díganoslo. Si no lo nota, también, pero con más tacto.
anselmo 0 Reclamación n.º {reclamacion}. Expone: que se ha enterado de «{politica}» por un cartel. Solicita: leer la parte que tapa la papelera.
chicas 0 Nos han explicado «{politica}» en el andén. Hemos votado a mano alzada en el vagón 7: siete a favor, cuatro en contra y Pilar, que quería ir al baño.
joost 0 He leído lo de «{politica}» con el diccionario. He entendido las palabras. El resto me lo ha explicado un señor con las manos.
eutimio 0 «{politica}», dice el cartel. Aquí todavía estamos con lo de la política anterior, que era tener techo.

## pol:abono-gratis
nerea 2 El abono es gratis. He ido a clase, he vuelto, he ido otra vez y he vuelto. No tenía clase por la tarde. Era por la sensación.
reme 2 Con el abono gratis subo a ver a mi nieto los martes. Y los miércoles, a ver qué ha hecho con {taper}.
pau 0 Abono gratis y andén lleno. Somos riquísimos en todo menos en metros cuadrados.

## pol:precio-dinamico
anselmo -1 Reclamación n.º {reclamacion}. Expone: que el billete costaba 38 euros, fue a por las gafas y al volver costaba 51. Solicita: gafas más rápidas.
suso -1 ¿Cuánto cuesta el billete? Depende de la hora, del día y de la cara de necesidad.
inigo -1 Precio dinámico. He negociado con acereros, con constructores y con mi suegra. Con esto no he podido.

## pol:devolucion-retraso
anselmo 1 Ahora devuelven el dinero por los retrasos sin formulario. Treinta años perfeccionando mi letra de reclamar. ¿Y yo ahora qué soy?
tenfe 1 Desde hoy devolvemos el importe si llegamos tarde. Contabilidad nos pide que lleguemos pronto. Operaciones nos pide que no miremos.
paloma 0 Devuelven el dinero si el tren llega tarde. La gente ya no se enfada: mira el reloj con ilusión. Se me hunde el negocio de la miga nerviosa.

## pol:tarifa-rural
eutimio 2 Billete a dos euros en mi línea. He ido a la capital a no comprar nada. Qué lujo, ir y no tener que aprovechar.
fulgen 1 Con la tarifa rural sale más barato ir al médico en tren que quejarse de las lumbares en casa. He ido. Son las lumbares.
sor 2 Dos euros el billete del pueblo a la capital. Hemos ido todas. La superiora ha comprado hilo. Ha sido un desenfreno.

## pol:billete-integrado
pau 2 Un solo billete para tren, metro y autobús. He vaciado la cartera: once tarjetas. Una era de un videoclub.
joost 2 Un billete para todo, como en Utrecht. Me ha dado nostalgia. Me he pedido una tortilla y se me ha pasado.

## pol:control-billetes
tomas 0 Ahora somos más interventores. Ayer revisé a otro interventor. Llevaba billete. Nos emocionamos los dos.
paloma 0 Han puesto tornos nuevos. Paso por encima. Siguiente.
dato 0 Con más control suben los billetes vendidos y las frases que empiezan por «es que». Hoy, 214. De las segundas.

## pol:asiento-silencio
sor 2 Un coche en silencio. Por fin alguien entiende el negocio.
tomas 1 Coche en silencio. He pedido silencio tan bajito que nadie se ha enterado. Estamos en un bucle.
chicas 0 Nos sentaron por error en el coche del silencio. Aguantamos once minutos. Fue precioso y no se va a repetir.

## pol:cafeteria
yoli 2 Ahora servimos el café en taza y con cucharilla. Un señor se ha puesto de pie.
loli 1 Dicen que el café del tren ahora sabe a café. He subido, lo he probado y me he bajado en la siguiente. Nada que objetar. Eso es lo que me preocupa.
inigo 2 Han puesto barra con taburetes. He cerrado dos pedidos y un aperitivo. El aperitivo ha sido más difícil.

## pol:bicis
marta 2 Hay ganchos para la bici en el tren. La he colgado, me he sentado y la he mirado todo el viaje, como quien mira dormir a un hijo.
dani 0 Ponen ganchos para las bicis. He preguntado si el contrabajo cuenta como bici. Han ido a consultarlo. Eso fue el martes.

## pol:trenes-noche
alex 2 Tren nocturno: me duermo echando de menos a Noa y me despierto en su ciudad. Quien lo inventó tenía a alguien lejos.
jacinto 2 He dormido en un coche de literas. «Dormido» es un decir: he estado despierto toda la noche escuchando las juntas.
fatima 1 Vuelve el tren nocturno. Un tren que trabaja de noche y duerme de día. Por fin alguien con mi cara.

## pol:mascotas
paloma 0 Dejan subir mascotas al tren. Un gato me ha mirado desde la ventanilla del coche 3. Con billete. No tengo nada más que decir.
sonia 1 Un perro enorme en el coche 2. La niña quería un hermanito. Ahora quiere eso.
reme 1 Suben perros al tren. Uno me ha estado mirando {taper} desde que salimos. Era el que mejor se portaba del vagón. Ha merendado.

## pol:wifi
lucia 1 El wifi funciona hasta en los túneles. Se acabó lo de «te pierdo, te pierdo». Ahora tengo que oír las reuniones enteras.
eutimio 1 Hay wifi en el tren. Uno de mi pueblo sube solo a hacer la declaración de la renta y se baja en el siguiente.
rodri 1 Wifi que funciona. He mirado las notas en mitad del campo. Prefería cuando había que esperar a la siguiente estación.

## pol:limpieza
paloma 0 Limpieza doble. Han declarado la guerra a la miga. Convoco asamblea en la viga de siempre.
sonia 2 Han limpiado el tren dos veces hoy. A la niña le han bastado catorce segundos. Al equipo de limpieza: mis respetos y mis disculpas.

## pol:seguridad-agil
dani 1 El control de equipajes va más rápido. Han pasado el contrabajo por el arco en dos minutos. Antes lo interrogaban.
joost 1 Ya no tengo que quitarme el cinturón para coger un tren. Era un momento demasiado íntimo para las ocho de la mañana.

## pol:maquinistas
aurelio 2 Contratan maquinistas. Ha venido uno joven a la cantina a preguntar cosas. Nos hemos quitado la palabra once jubilados.
candela 2 [candela<=15] Buscan maquinistas. He mandado una carta. Les digo que ahora tengo mates, pero que en {faltanCandela} años puedo.

## pol:formacion
mila 2 Escuela de oficio. He enseñado a seis chavales a escuchar un cambio de agujas. Decían que no oían nada. Exacto: así suena cuando está bien.
carmen 1 En la escuela de vía he pasado una llave de tirafondos de mano en mano. Han tardado un minuto en levantarla. Y en querer quedarse, dos.

## pol:taquilla
eutimio 2 Hay una persona en la taquilla. Una persona. He comprado un billete que no necesitaba por oír «buen viaje».
mila 2 Vuelve a haber taquillera en la estación del pueblo. Hoy ha vendido tres billetes, ha cuidado un perro y ha resuelto una herencia.

## pol:atencion
anselmo 2 He llamado a atención al viajero y ha contestado una persona. He colgado del susto. He vuelto a llamar para disculparme.
tenfe 1 Desde hoy nuestros avisos dicen la verdad. Primer aviso: no sabemos qué pasa. Estamos en ello. Gracias.

## pol:accesibilidad
sonia 2 Rampa y andén a la altura del tren. He subido el carrito con una mano. En la otra llevaba un café. UN CAFÉ. ¿Entendéis lo que os digo?
chicas 2 El ascensor sube. Y baja. Lo hemos probado las doce, por turnos y con merienda arriba.

## pol:autobus
eutimio 2 El autobús me espera en la puerta de la estación. Me ESPERA. El conductor dice que es su trabajo. Le he llevado un melón.
elena 1 Tren y autobús coordinados. He llegado al instituto antes que el conserje. Me ha dejado las llaves y se ha ido a desayunar.

## pol:parada-demanda
eutimio 1 Ahora el tren para si levantas la mano. Ayer la levanté para espantar una avispa. Perdón a todos.
aurelio 1 Paradas a petición. Un señor levantó la mano, paré, y era para saludar. Eso fue en el 91. Subió igual, por educación.

## pol:museo
jacinto 2 El domingo ha salido la de vapor. He ido con camisa blanca. Fue un error y lo volvería a cometer.
candela 2 He montado en el tren de vapor. Tengo carbonilla en la oreja. No me la pienso lavar hasta el lunes.

## pol:arte
paloma 1 Me han hecho un mural de seis metros en la estación. Salgo de perfil bueno. Que conste que posé gratis.
suso 0 Hay arte en la estación. ¿Eso es una escultura o un tubo del aire? Depende de si tiene cartelito.

## pol:musica
dani 2 Hay un piano en la estación. Me he puesto al lado con el contrabajo. A la tercera pieza, un señor ha perdido su tren adrede.
pau 0 [h=7] Piano en la estación, siete de la mañana, «Para Elisa» por novena vez. El niño mejora. Nosotros, no.

## pol:estacion-viva
loli 1 Panadería en la estación, médico en la estación. Hay gente que viene y se le olvida coger el tren. Así empezó mi negocio.
elena 2 Han puesto una biblioteca en la estación vieja. Cada dos horas pasa un regional y nadie chista. Es el único que puede.

## pol:noche-via
fatima 1 [h=5-7] Salgo de guardia y veo los focos de la cuadrilla en la vía. Nos saludamos de lejos. El sindicato de las ojeras.
carmen 1 Trabajamos la vía de noche para que nadie lo note. Si esta mañana no has notado nada, de nada.

## pol:solar
fulgen 1 Placas en las marquesinas. El mismo sol que me quema la nuca mueve ahora la megafonía. Algo es algo.
suso 1 Placas solares en las estaciones. En Ourense, ¿funcionan? Depende de abril.

## pol:mercancias-noche
fulgen 2 De noche mandan los mercancías. Mis lechugas duermen en el tren y yo en mi cama. Cuarenta años para llegar a esto.
ramon 1 Dan preferencia a los mercancías por la noche. Ayer me tocó camión hasta la estación y a casa. He cenado con platos.

## pol:conduccion
aurelio 1 «Conducción económica», lo llaman: cortar tracción antes y llegar rodando. Nosotros lo llamábamos «no seas bruto».
dato 1 Conducción económica: el tren corta tracción y llega por inercia. Mi técnica con los lunes, pero con catenaria.

## pol:cabras
paloma 0 Han contratado cabras. Con nómina, supongo. Llevo once años manteniendo este andén y ni un contrato de prácticas.
fulgen 1 Cabras desbrozando el talud. No cogen la baja y no paran a almorzar, porque el trabajo es el almuerzo.
carmen 1 Las cabras han dejado limpios dos kilómetros de talud y un cono de señalización. El cono lo damos por bueno.

## vacia
eutimio -1 Buenos días. Hoy no hay trenes. Me lo sé de memoria porque ayer tampoco.
paloma -1 No hay trenes. No hay viajeros. No hay migas. Esto no es una estación, es un tejado con pretensiones.
reloj -1 Ni un tren. Al menos ya no soy el único que está parado.
suso -1 ¿Cuándo empieza a haber trenes? Depende. ¿Quién lleva esto?
jacinto -1 Libreta nueva, boli nuevo, cero circulaciones. He apuntado un pájaro.
tenfe 0 Todos nuestros trenes circulan con puntualidad. No circula ninguno. Las dos frases son ciertas.
voz -1 EL PAÍS ESPERA EL PRIMER TREN. Hay un hombre en el andén desde ayer. Dice que él por si acaso.
candela 0 Hoy no había trenes, así que he hecho yo de tren. He parado en la cocina, en el pasillo y en el baño. Con puntualidad.
sor 0 Vía vacía. También hay una belleza en eso, pero tampoco hace falta recrearse.
aurelio -1 Una vía sin trenes cría herrumbre en quince días. Y en la gente, algo parecido. Que alguien arranque algo.
nerea -1 No hay tren. Voy a clase con mi tío, en la furgoneta de los melones. El profesor dice que huelo a verano.
dato -1 Trenes en servicio: 0. Puntualidad: no definida. Estoy dividiendo entre cero y empiezo a notar calor.
loli -1 He abierto la cantina por costumbre. Ha venido uno a preguntar cuándo hay trenes. Le he puesto un café. A mí otro.
anselmo -1 Reclamación n.º {reclamacion}. Expone: que no hay trenes. Solicita: uno. Para empezar, y sin exigir color.
joost -1 He preguntado por el tren. Me han dicho «aún no». En mi libro «aún» quiere decir «todavía». Y «todavía», «aún». Estoy atrapado.
fulgen -1 Ni un tren todavía. En la huerta a esto lo llamamos febrero: parece que no hay nada, pero alguien tiene que sembrar.
`;
