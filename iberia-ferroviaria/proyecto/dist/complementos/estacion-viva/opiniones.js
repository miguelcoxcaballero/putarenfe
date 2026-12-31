// Estación viva · lo que dicen los viajeros. Cada frase tiene su condición: solo sale si es
// verdad en ese momento. Humor seco y con cariño; sin insultos ni personas reales.
import {acotar, detallarEstacion, redondear, reloj, sorteo} from './modelo.js';

const AUTORES = ['Maribel, con tres maletas', 'Un opositor', 'Fermín, jubilado y puntual', 'Nuria, vuelve los domingos', 'Dos Erasmus', 'Chencho, de pueblo y a gusto', 'Quique, siempre justo', 'La abuela de Lucas', 'Viajante de tornillos',
  'Grupo de ocho (somos siete)', 'Pilar, de Cercanías de toda la vida', 'Joaquín, solo bajó a estirar', 'Reme, primera vez en alta velocidad', 'Un señor que ha estado en Japón', 'Iñaki, con bici', 'Vero, teletrabaja aquí', 'Padre de gemelos',
  'Rosa, hace transbordo', 'Turista de Utrecht', 'Una violonchelista', 'Tere, con el gato', 'Comercial con dos móviles', 'Chus, viene a despedir', 'Manolo, no viaja, mira', 'Una arquitecta', 'Residente de primer año', 'Paco, taxista de la parada',
  'Olalla, asiento de pasillo', 'Alumno de Caminos', 'Lola, 82 años', 'Un cuñado', 'Bea, con prisa y sin billete', 'Entrenador de alevines', 'Marta, del turno de noche', 'Tuno en activo', 'Socio de una peña', 'Amparo, trae paella', 'Ximo, ventanilla'];

// [estrellas, texto, {si, voz}]. {llaves}: datos del momento; `si`, una condición más; `voz`, género de quien habla.
// Dentro de cada tema se eligen sin repetir.
const TEMAS = [
  {tema: 'cola', si: x => x.cola >= 6 && x.control, peso: x => 1.5 + x.cola / 6, textos: [
    [1, 'Llevo {cola} minutos en la cola del control. Ya sé cómo se llaman los de delante.'],
    [2, 'He enseñado el neceser a más gente en {cola} minutos que en toda mi vida.'],
    [1, 'La cola del control tiene {cola} minutos y su propio microclima.'],
    [2, 'Hay {carriles} y una sola conversación: esta cola.', {si: x => x.nControles >= 2}],
    [1, 'Entré con bufanda y llego a la cinta en manga corta. De tiempo, no de calor.'],
    [2, '{cola} minutos de cola. El señor de atrás ya me ha pasado una receta.'],
    [1, 'Me he visto en la pantalla del escáner. He envejecido.'],
    [2, 'La maleta ha pasado el control sola. Yo sigo {cola} minutos por detrás.'],
    [1, 'Si la cola del control tuviera cafetería, sería la mejor zona de la estación.'],
    [2, 'Pregunté si era la cola del control. Me dijeron: «De momento, sí».'],
    [3, 'Mucha cola, pero ordenadísima. Se nota que hemos entrenado.'],
    [1, 'Llegué con media hora de margen. Se lo ha quedado la cola.']]},
  {tema: 'cola-grave', si: x => x.cola >= 20 && x.control, peso: x => 3, textos: [
    [1, 'He visto salir mi tren desde la cola. Iba muy bonito.'],
    [1, '{cola} minutos de control. Mi equipaje de mano ha pasado a ser equipaje de vida.'],
    [1, 'Perdí el tren haciendo cola para cogerlo. Tiene mérito.'],
    [1, 'Alguien ha preguntado si esto era para vacunarse. Nadie ha sabido decirle que no.'],
    [1, 'El de los churros ya sirve por turnos a los de la cola. Por fin alguien con visión.']]},
  {tema: 'cola-bien', si: x => x.cola < 2.5 && x.control && x.gente > 60, peso: x => 1.1, textos: [
    [5, 'Control pasado en nada. No me ha dado tiempo ni a dudar del cinturón.'],
    [5, 'Sin cola en el control. He mirado dos veces por si era una trampa.'],
    [4, 'He pasado el control tan rápido que me sobra media hora. Ahora, ¿qué hago yo con ella?'],
    [5, 'Maleta, arco, gracias, adiós. Así, sí.'],
    [4, 'El vigilante me ha dado los buenos días. Me he sentido sospechosa de algo bueno.', {voz: 'f'}]]},
  {tema: 'cola-media', si: x => x.cola >= 2.5 && x.cola < 6 && x.control, peso: () => 1.2, textos: [
    [3, 'Un poco de cola en el control. Lo justo para arrepentirse de las botas.'],
    [4, 'La cola avanza. Me ha dado tiempo a un mensaje y a medio audio.'],
    [3, '{cola} minutos de control. He pasado más tiempo eligiendo yogur.'],
    [3, 'En el control, delante de mí, un jamón. Ha pasado antes que yo y con más respeto.'],
    [3, 'Cola razonable. El del cinturón con hebilla, no.']]},
  {tema: 'tornos', si: x => !x.control && x.cola >= 3, peso: x => 2.2, textos: [
    [2, 'Pocos tornos y mucha fe. El que se cuela va más rápido que yo, que pago.'],
    [1, 'El torno me ha dicho que no. Los de detrás, también, pero con palabras.'],
    [2, '{cola} minutos para salir de la estación. Entrar fue más fácil.'],
    [2, 'Un torno para la maleta, otro para el carrito y ninguno para los dos.']]},
  {tema: 'apretura', si: x => x.vestibulo > .85, peso: x => 1.2 + 2 * x.vestibulo, textos: [
    [2, 'El vestíbulo está tan lleno que me he sentado en mi maleta y alguien me ha preguntado si era la fila.'],
    [1, 'No cabe un trolley más. Lo sé porque lo he intentado yo.'],
    [2, 'He encontrado sitio para esperar: de pie y de perfil.'],
    [2, 'Cada vez que anuncian vía, el vestíbulo entero se inclina.'],
    [1, 'Hay más gente mirando la pantalla que en un cine de estreno. Y la película es peor.'],
    [2, 'Me he despedido de mi hermana tres veces. La marea nos devolvía.'],
    [1, 'Un niño ha perdido un guante. Lo damos por perdido hasta febrero.'],
    [3, 'Llenísimo. Ambiente, desde luego, no falta.']]},
  {tema: 'medio-lleno', si: x => x.vestibulo >= .3 && x.vestibulo <= .85, peso: () => .9, textos: [
    [3, 'Hay sitio si no te importa elegir silla con la mirada.'],
    [4, 'Buen ambiente: ni vacío ni verbena.'],
    [4, 'He encontrado un enchufe libre. No diré dónde.'],
    [3, 'Los asientos buenos vuelan. Los otros también son asientos.'],
    [3, 'Me he sentado junto a la columna. La columna no ha puesto pegas.']]},
  {tema: 'amplio', si: x => x.vestibulo < .3 && x.m2 > 1500, peso: () => .8, textos: [
    [4, 'Hay sitio para esperar, sentarse y hasta pensar. No venía preparado.', {voz: 'm'}],
    [5, 'Vestíbulo amplio. Mi hijo ha corrido hasta cansarse. Se lo agradezco a la obra pública.'],
    [4, 'Tanto espacio que he dejado la maleta en una silla. Para ella sola.'],
    [3, 'Muy amplio. Se oye el eco de quien decidió hacerlo tan amplio.']]},
  {tema: 'anden', si: x => x.anden > .9, peso: x => 2 + x.anden, textos: [
    [1, 'En el andén cabemos todos si nadie respira a la vez.'],
    [2, 'Se ha abierto la puerta delante de mí. Y delante de otros cuarenta.'],
    [1, 'He subido al tren sin mover los pies.'],
    [2, 'Andén estrecho, viajeros anchos. Y mochila.'],
    [2, 'La línea amarilla ya no es una advertencia, es donde vivimos.']]},
  {tema: 'retraso', si: x => x.retraso >= 8, peso: x => 1.6 + x.retraso / 14, textos: [
    [2, 'Mi tren lleva {retraso} minutos de retraso. El panel, en cambio, va perfecto.'],
    [1, 'Retraso «por causas ajenas». Ajenas a mí, eso seguro.'],
    [2, '{retraso} minutos tarde. He tenido tiempo de reconciliarme con mi cuñado.'],
    [1, 'Me dijeron «en breve». Voy por el segundo «en breve».'],
    [2, 'El tren llegará cuando llegue. Eso, al menos, lo han cumplido.'],
    [3, 'Tarde, pero han avisado y pedido perdón. En mi casa no pasa ni lo uno ni lo otro.'],
    [1, 'Reservé asiento de ventanilla y llevo {retraso} minutos viendo la misma columna.'],
    [2, 'El retraso va muy bien. Crece a su ritmo.']]},
  {tema: 'puntual', si: x => x.retraso < 3 && x.puntualidad > 91, peso: () => 1, textos: [
    [5, 'Ha salido en punto. He mirado mal al reloj por la falta de costumbre.'],
    [5, 'En hora. Un señor ha aplaudido y nadie le ha mandado callar.'],
    [4, 'Puntual como un suegro. Repetiré.'],
    [5, 'El tren ha salido a su hora y yo dentro. Se han alineado cosas.']]},
  {tema: 'frecuencia', si: x => x.servicio < 48, peso: () => 1.7, textos: [
    [2, '{salidas}. Si pierdes uno, haces amigos.'],
    [1, 'El próximo sale mañana. He preguntado dos veces por si me lo decían de otra forma.', {si: x => x.nSalidas <= 2.5}],
    [2, 'El horario cabe en la palma de la mano. Lo llevo escrito ahí.'],
    [2, 'Pocos trenes, pero uno los quiere a todos por igual.'],
    [3, 'Hay {salidas} y me sé los nombres de los maquinistas. Eso tiene su encanto.', {si: x => x.nSalidas <= 12}],
    [1, 'He venido con dos horas de margen y me han dicho que me sobran cinco.', {si: x => x.nSalidas <= 6}]]},
  {tema: 'sin-tiendas', si: x => x.cobertura < .38, peso: () => 1.5, textos: [
    [2, 'La oferta gastronómica es una máquina y no da cambio. Tampoco esperanza.'],
    [2, 'Buscaba un café. He encontrado un cartel que dice «Próxima apertura» y tiene polvo.'],
    [2, 'He cenado un paquete de pipas. Con vistas a la vía 2.', {si: x => x.nAndenes >= 2}],
    [3, 'No hay tiendas, así que he ahorrado. Lo cuento como descuento.'],
    [1, 'Un solo bocadillo en la vitrina. Nos hemos mirado los dos y hemos decidido no hacernos daño.', {si: x => x.nLocales >= 1}]]},
  {tema: 'tiendas', si: x => x.cobertura > .72 && x.renta <= 1.15, peso: () => 1, textos: [
    [4, 'Entré a por agua y salgo con un libro, un imán y un jersey. Agua no queda.', {si: x => x.nLocales >= 6}],
    [5, 'El bocadillo de tortilla, templado y con cebolla. Alguien aquí se preocupa.'],
    [4, 'Hay {locales} y en ninguna saben nada de mi tren, pero son simpatiquísimos.', {si: x => x.nLocales >= 4}],
    [4, 'La librería me ha salvado el viaje. Y el retraso ya casi me venía bien.', {si: x => x.nLocales >= 5 && x.retraso >= 4}],
    [5, 'Café decente en una estación. Lo pongo por escrito porque mi padre no me cree.'],
    [3, 'Tanta tienda que he tardado en encontrar el tren. Estaba al fondo, detrás de las colonias.', {si: x => x.nLocales >= 18}]]},
  {tema: 'algo-de-tiendas', si: x => x.cobertura >= .38 && x.cobertura <= .72, peso: () => .9, textos: [
    [3, 'Hay donde tomar algo. El algo es café.'],
    [3, 'Quedaban dos bocadillos. El otro lo quería una señora con más carácter.'],
    [3, 'La tienda tiene lo que hace falta y seis modelos de imán.'],
    [3, 'Quince personas para un camarero. Las ha atendido a todas y de memoria.']]},
  {tema: 'caro', si: x => x.renta > 1.25 && x.cobertura > .15, peso: x => 1.8 * x.renta, textos: [
    [2, 'El café cuesta lo que el billete. El billete, por lo menos, te lleva a algún sitio.'],
    [1, 'Una botella de agua, 3,80. La he puesto en el asiento de al lado con el cinturón.'],
    [2, 'Pagué el bocadillo a plazos y me sobraron plazos.'],
    [2, 'Precios de aeropuerto. Me ha faltado el avión.'],
    [2, 'He preguntado si el cruasán incluía la vajilla.']]},
  {tema: 'calor', si: x => x.temperatura > 31 && x.clima < .5, peso: x => 2 + (x.temperatura - 30) / 4, textos: [
    [1, '{temp} grados. El reloj del vestíbulo ha pedido agua.'],
    [2, 'He seguido una sombra durante veinte minutos. Era de una paloma.'],
    [1, 'El vestíbulo está climatizado: hace el mismo clima que fuera.'],
    [2, 'Se me ha derretido la merienda, el ánimo y una suela.'],
    [1, 'El aire del andén viene ya usado.'],
    [2, 'Me he abanicado con el billete. Por fin un motivo para llevarlo en papel.']]},
  {tema: 'fresco', si: x => x.temperatura > 31 && x.clima >= .5, peso: () => 2, textos: [
    [5, 'Fuera, {temp} grados. Dentro, una rebeca. No pienso coger el tren.'],
    [5, 'Aquí se está mejor que en mi casa. He avisado de que llegaré mañana.'],
    [4, 'Aire acondicionado y bancos. Medio barrio ha venido «a despedir a alguien».']]},
  {tema: 'frio', si: x => x.temperatura < 6, peso: x => 2 - x.clima, textos: [
    [2, 'En el andén hace {temp} grados. El maquinista va en camiseta y nos mira con pena.'],
    [2, 'La corriente del vestíbulo es la única que aquí nunca falla.'],
    [1, 'He esperado el tren abrazada a una máquina de café. No daba café, daba calor.', {voz: 'f'}],
    [3, 'Pondría cinco estrellas si notara los dedos.']]},
  {tema: 'aseos', si: x => x.aseos < .6, peso: () => 1.2, textos: [
    [2, 'El aseo tiene personalidad. Demasiada.'],
    [1, 'Tres lavabos, un grifo, ninguna certeza.'],
    [2, 'El secador de manos sopla como quien suspira.'],
    [2, 'He preguntado por el baño y me han dicho «suerte».']]},
  {tema: 'aseos-bien', si: x => x.aseos >= .95, peso: () => .6, textos: [
    [5, 'Aseos limpios y con percha. No sé quién ha sido, pero gracias.'],
    [5, 'Vengo a esta estación a hacer transbordo por los baños. No tengo que dar más explicaciones.']]},
  {tema: 'paneles', si: x => x.paneles < .4, peso: () => 1.3, textos: [
    [2, 'La información de vías me la ha dado un señor con un transistor. Acertó.'],
    [1, 'La megafonía ha dicho «prrrt, vía, grrrs». He ido al andén de enfrente por intuición.'],
    [2, 'El panel dice «Consulte a nuestro personal». El personal dice que mire el panel.'],
    [2, 'Han cambiado la vía. Nos hemos enterado porque una señora ha echado a correr.']]},
  {tema: 'paneles-bien', si: x => x.paneles >= .95, peso: () => .6, textos: [
    [5, 'El panel dice vía, coche y hasta por dónde subir. Me he quedado sin tema de conversación.'],
    [4, 'Se entiende la megafonía. He oído mi pueblo pronunciado con respeto.']]},
  {tema: 'ascensor', si: x => x.ascensores < 1, peso: () => 1.5, textos: [
    [1, 'Sin ascensor. He bajado el carrito con ayuda de dos desconocidos y un cura.'],
    [1, 'Treinta y ocho escalones con la rodilla nueva. La estrené aquí.'],
    [2, 'La rampa existe. Está en el proyecto.'],
    [1, 'Voy en silla y me han dicho que llame con 48 horas. Les he dicho que el tren sale en diez minutos.']]},
  {tema: 'acceso-bien', si: x => x.acceso > 74, peso: () => .8, textos: [
    [5, 'Del taxi al asiento sin un escalón. Mi cadera les manda un abrazo.'],
    [4, 'Ascensor, señal y alguien que ayuda sin que se lo pidas. Casi me emociono en pleno andén.'],
    [5, 'Del metro al tren en cuatro minutos y con el carrito. Lo he cronometrado de pura desconfianza.', {si: x => x.intercambiador > 0}]]},
  {tema: 'sucio', si: x => x.conservacion < 42 || x.limpieza < .4, peso: x => 1.2 + Math.max(0, 50 - x.conservacion) / 25, textos: [
    [2, 'El banco estaba pegajoso. Ahora viajo con un trozo de estación.'],
    [1, 'Una papelera ha pedido el traslado.'],
    [2, 'Hay una baldosa suelta que salpica. Los de aquí la esquivan y nos miran.'],
    [2, 'Los cristales dejan pasar la luz que buenamente pueden.'],
    [1, 'Gotera en el andén 1. Lleva tanto tiempo que ya le han puesto maceta.']]},
  {tema: 'limpio', si: x => x.conservacion > 82 && x.limpieza >= 1, peso: () => .8, textos: [
    [5, 'Se podría comer en el suelo. No lo he hecho, pero lo he pensado.'],
    [4, 'Suelo tan brillante que me he saludado.'],
    [5, 'He visto a una persona limpiando y a tres dándole las gracias. Bien todo.']]},
  {tema: 'obras', si: x => x.estorbo > .02, peso: x => 1.6 + x.estorbo * 5, textos: [
    [2, 'Siga las flechas, decían. Las flechas me han devuelto a la calle.'],
    [2, 'Obras. He pasado dos veces por la misma valla y ya nos tuteamos.'],
    [3, 'Mucho ruido, pero en el cartel queda precioso.'],
    [2, 'El cartel de fin de obra lleva una pegatina encima. Y encima, otra.'],
    [3, 'Me he quedado mirando la obra con las manos detrás. Ya tengo una edad.']]},
  {tema: 'fachada', si: x => x.fachada > 0, peso: () => .6, textos: [
    [5, 'Han limpiado la fachada y resulta que había una estación preciosa debajo.'],
    [4, 'Le he hecho más fotos a la fachada que a mi sobrino. Que se arregle él también.']]},
  {tema: 'imagen', si: x => x.imagen > 0, peso: () => .8, textos: [
    [4, 'Los carteles nuevos, muy bien. El carril del dibujo está roto. Espero que solo sea el del dibujo.'],
    [4, 'Imagen nueva de «ten fe». El tren es el mismo, pero va más contento.'],
    [3, 'Me gusta la galleta nueva. Pregunté si se podía comer. No.']]},
  {tema: 'club', si: x => x.club > 0, peso: () => .5, textos: [
    [5, 'La sala Club, un oasis. He contado los frutos secos: siete.'],
    [2, 'Detrás de esa puerta hay zumo y sofás. A este lado, una columna y yo.'],
    [4, 'En la sala Club nadie habla. Es como mi casa, pero con periódicos.']]},
  {tema: 'bicis', si: x => x.bicis > 0, peso: () => .5, textos: [
    [5, 'Aparcamiento de bicis con vigilante. Mi bici está mejor cuidada que yo.'],
    [4, 'He dejado la bici y al volver seguía ahí. Entera. He llorado un poco.']]},
  {tema: 'barrio-crece', si: x => x.barrio > .03, peso: x => .8 + x.barrio * 6, textos: [
    [4, 'Vivo enfrente. Antes veía vías; ahora veo grúas viendo vías.'],
    [3, 'Han abierto tres cafeterías de especialidad en mi calle. Yo solo quería la ferretería.'],
    [5, 'Me mudé por la estación. Bajo en zapatillas y a las nueve estoy en otra provincia.']]},
  {tema: 'barrio-caro', si: x => x.precio > .16 && x.vecinos < 48, peso: () => 1.6, textos: [
    [2, 'La estación ha quedado de lujo. Mi alquiler, también.'],
    [2, 'Desde que vienen trenes mejores, el casero me saluda en inglés.'],
    [1, 'Quieren que coja el tren a diario. A este precio, ya vivo a dos paradas.']]},
  {tema: 'barrio-apagado', si: x => x.barrio < -.03, peso: () => 1.2, textos: [
    [2, 'Cerró el bar de la plaza. Ahora el que espera el tren, espera solo.'],
    [2, 'En mi calle quedan cuatro luces. Una es la del semáforo.']]},
  {tema: 'apeadero', si: x => x.viajerosDia < 120, peso: () => 2, textos: [
    [4, 'Somos cuatro en el andén y ya nos hemos dado la hora.'],
    [3, 'El tren para si levantas la mano. Yo levanto las dos, por si acaso.'],
    [5, 'Silencio, un almendro y el tren a lo lejos. No le pongan nada más.'],
    [2, 'La sala de espera es una silla. Está ocupada: la silla y la sala.'],
    [4, 'El maquinista me ha preguntado por mi madre. En los grandes eso no pasa.'],
    [3, 'Estación pequeña, reloj grande, ninguna prisa.'],
    [4, 'He subido yo sola. El tren entero para mí. Me he sentado en tres sitios.', {voz: 'f'}]]},
  {tema: 'noche', si: x => x.hora >= 22.5 || x.hora < 5.5, peso: () => 1.2, textos: [
    [3, 'De noche la estación cruje. Dicen que es la dilatación. Lo dice el fantasma.'],
    [4, 'Último tren. Quedamos un guardia, una fregona y yo. Hay respeto mutuo.']]},
  // Lo que se ve en cualquier estación, vaya como vaya.
  {tema: 'gente', si: () => true, peso: () => .75, textos: [
    [4, 'He venido a despedir a mi hijo y casi me despide él a mí.'],
    [4, 'En los bancos se oyen mejores historias que en la radio.'],
    [3, 'He visto un reencuentro, una despedida y una mudanza. Todo en el mismo andén.'],
    [4, 'Un señor ha corrido, lo ha cogido y ha saludado por la ventanilla. Nos ha arreglado el día.'],
    [3, 'He comprado una revista para no leerla. Es tradición.', {si: x => x.nLocales >= 1 && x.cobertura > .2}],
    [4, 'Mi hija dice que los trenes respiran. No pienso corregirla.'],
    [3, 'Todo el mundo mira la hora del tren como si fuera a cambiar de opinión.'],
    [4, 'El reloj de la estación va bien. El mío, según parece, no.'],
    [3, 'He llegado cuarenta minutos antes. Mi padre, una hora. Nos hemos esperado.'],
    [4, 'Viajo poco y todavía me pongo guapa para coger el tren.', {voz: 'f'}],
    [4, 'He bajado del tren y estaban todos. Con pancarta. Son así.'],
    [3, 'Alguien se ha dejado un paraguas. Llevamos media hora negociando de quién es.']]},
  {tema: 'encantado', si: x => x.satisfaccion >= 82, peso: x => (x.satisfaccion - 74) / 6, textos: [
    [5, 'Vengo de estaciones de media Europa y aquí me he sentado sin mirar la silla.'],
    [5, 'Todo bien. Lo escribo despacio porque no tengo práctica.'],
    [5, 'Mi suegra no ha encontrado ninguna pega. Está preocupada.'],
    [5, 'He llegado pronto solo para estar aquí. Que no se entere nadie.'],
    [5, 'Enhorabuena a quien lleve esto. Que no lo asciendan.']]},
  {tema: 'normal', si: x => x.satisfaccion >= 45 && x.satisfaccion < 82, peso: () => .7, textos: [
    [3, 'Una estación. Entras, esperas, te vas. Cumple.'],
    [3, 'Ni bien ni mal. Es decir, bien.'],
    [4, 'Correcta. He estado en bodas peor organizadas.'],
    [3, 'He llegado, he salido y no tengo anécdota. A mi edad se valora.'],
    [3, 'Pues mira, tampoco está tan mal. Pero que no se relajen.']]},
  {tema: 'desastre', si: x => x.satisfaccion < 45, peso: x => 2 + (45 - x.satisfaccion) / 12, textos: [
    [1, 'Le pongo una estrella porque la necesito para orientarme.'],
    [1, 'He pedido la hoja de reclamaciones. Hay cola.'],
    [1, 'La próxima vez voy andando. Al menos el retraso será mío.'],
    [1, 'El lema es «ten fe». Empiezo a entender que era una instrucción.'],
    [1, 'Lo mejor de la estación es que tiene salida.']]},
  {tema: 'lleno-puente', si: x => x.puente, peso: () => 2, textos: [
    [2, 'Puente. Media España aquí y la otra media, guardándole el sitio.'],
    [2, 'He contado once sombrillas. En el control, la mía ha dado positivo en arena del año pasado.', {si: x => x.control && x.temperatura >= 20}],
    [3, 'Un puente es esto: todos con la misma idea y una sola puerta.']]}
];
const FRASES = TEMAS.flatMap(t => t.textos.map(([estrellas, texto, extra = {}], i) => ({id: t.tema + '-' + (i + 1), tema: t.tema, estrellas, texto, t, voz: extra.voz, si: extra.si})));
const cuenta = (n, uno, varios) => n === 1 ? uno : n + ' ' + varios;

/** Datos del momento que miran las condiciones y las llaves de las frases. */
function momento(estado, hora) {
  const conHora = Number.isFinite(hora), d = detallarEstacion({...estado, hora: conHora ? hora : estado.hora}), e = d.estacion, a = d.ahora, b = estado.barrio, control = e.controles > 0;
  return {
    cola: a.cola, control, nControles: e.controles, nSalidas: e.salidasDia, nAndenes: e.andenes, nLocales: e.locales, intercambiador: e.intercambiador, gente: a.suben + a.bajan, carriles: control ? cuenta(Math.round(e.controles), 'un carril de control', 'carriles de control') : '', vestibulo: a.ocupVestibulo, m2: e.vestibuloM2, anden: a.ocupAnden,
    retraso: a.retraso, puntualidad: e.puntualidad, servicio: d.notas.servicio, salidas: e.salidasDia < 1.5 ? 'un tren al día' : Math.round(e.salidasDia) + ' trenes al día', cobertura: d.comercio.cobertura, renta: e.renta,
    locales: cuenta(Math.round(e.locales), 'una tienda', 'tiendas'), temperatura: e.temperatura, temp: Math.round(e.temperatura), clima: e.climatizacion, aseos: e.aseos, paneles: e.paneles, ascensores: e.ascensores, acceso: d.notas.acceso,
    conservacion: e.conservacion, limpieza: e.limpieza, estorbo: e.estorbo, fachada: e.fachada, imagen: e.imagen2027, club: e.salaClub, bicis: e.bicis, viajerosDia: e.viajerosDia, hora: d.hora, satisfaccion: d.satisfaccion,
    puente: e.dia === 'puente' || estado.punta >= 1.45, barrio: b ? b.densidad - b.densidad0 : 0, precio: b ? b.precio / b.precioBase - 1 : 0, vecinos: b ? b.vecinos : 60
  };
}
// Con frases en primera persona marcadas, el autor tiene que concordar.
const MUJERES = /^(Maribel|Nuria|La |Pilar|Reme|Vero|Rosa|Una |Tere|Chus|Olalla|Lola|Bea|Marta|Amparo)/, HOMBRES = /^(Un |Fermín|Chencho|Quique|Joaquín|Iñaki|Padre|Manolo|Paco|Alumno|Entrenador|Tuno|Socio|Ximo)/;
const vozDe = a => MUJERES.test(a) ? 'f' : HOMBRES.test(a) ? 'm' : 'n';
const mayuscula = t => t.replace(/^\p{Ll}/u, c => c.toUpperCase());
/**
 * Valoraciones de viajeros, atadas a lo que pasa de verdad y sin repetirse.
 * @param {object} estado  La estación.
 * @param {{n?:number, hora?:number, semilla?:string|number, anteriores?:Array<string|{id:string, autor?:string, tema?:string}>}} [opciones]
 *   `anteriores`: las últimas que ya has enseñado (sus fichas o sus id), para no repetirlas. Con unas 30 basta.
 * @returns {Array<{id:string, autor:string, estrellas:number, texto:string, tema:string, hora:string}>}
 */
export function valoraciones(estado = {}, {n = 5, hora, semilla = 0, anteriores = []} = {}) {
  const x = momento(estado, hora), usadas = new Map(), autores = new Set(), lista = [], total = Math.round(acotar(n, 0, 60));
  anteriores.forEach((a, i) => { usadas.set(typeof a === 'string' ? a : a?.id, i); if (a?.autor && i >= anteriores.length - 12) autores.add(a.autor); });
  const vivas = FRASES.filter(f => f.t.si(x) && (!f.si || f.si(x))), veces = {};
  let anterior = (typeof anteriores.at(-1) === 'object' ? anteriores.at(-1)?.tema : String(anteriores.at(-1) ?? '').replace(/-\d+$/, '')) || null;
  for (let i = 0; i < total && vivas.length; i++) {
    let libres = vivas.filter(f => !usadas.has(f.id) && f.tema !== anterior);
    // Si se acaban las nuevas, vuelven las más antiguas; nunca la última que se vio.
    if (!libres.length) { const orden = [...vivas].sort((a, b) => (usadas.get(a.id) ?? -1) - (usadas.get(b.id) ?? -1)); libres = orden.slice(0, Math.max(1, Math.ceil(orden.length / 2))); const otras = libres.filter(f => f.tema !== anterior); if (otras.length) libres = otras; }
    const peso = f => Math.max(.05, f.t.peso(x)) / f.t.textos.length / (1 + 1.6 * (veces[f.tema] || 0));
    let r = sorteo('voz', semilla, i, estado.nombre ?? '', lista.at(-1)?.id ?? '') * libres.reduce((a, f) => a + peso(f), 0), f = libres.at(-1);
    for (const c of libres) if ((r -= peso(c)) < 0) { f = c; break; }
    let k = Math.floor(sorteo('autor', semilla, i, f.id) * AUTORES.length);
    for (let j = 0; j < AUTORES.length && (autores.has(AUTORES[k]) || (f.voz && vozDe(AUTORES[k]) !== f.voz)); j++) k = (k + 1) % AUTORES.length;
    autores.add(AUTORES[k]); if (autores.size > 24) autores.delete(autores.values().next().value);
    const texto = mayuscula(f.texto.replace(/\{(\w+)\}/g, (_, c) => ({cola: Math.round(x.cola), retraso: Math.round(x.retraso)})[c] ?? x[c] ?? ''));
    lista.push({id: f.id, autor: AUTORES[k], estrellas: f.estrellas, texto, tema: f.tema, hora: reloj(x.hora * 60 + Math.floor(sorteo('minuto', semilla, f.id, estado.nombre ?? '') * 50))});
    usadas.set(f.id, 1e6 + i); veces[f.tema] = (veces[f.tema] || 0) + 1; anterior = f.tema;
  }
  return lista;
}
/** Estrellas medias que casan con la satisfacción, para el rótulo de la ficha. */
export const estrellas = satisfaccion => redondear(1 + 4 * acotar(satisfaccion, 0, 100) / 100, 1);
export const TOTAL_FRASES = FRASES.length;
