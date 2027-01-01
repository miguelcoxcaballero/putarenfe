# Atlas y visitas 3D

## Qué ve el jugador

La rueda, dos dedos y las teclas de zoom gobiernan la misma cámara. El atlas mantiene la última imagen útil mientras llegan el relieve, el trazado ferroviario y las calles. En un desplazamiento corto mueve esa imagen con la cámara. En uno largo calcula las posiciones de estaciones y líneas principales sobre el terreno de reserva. El detalle se incorpora en cuanto cubre el nuevo encuadre.

Al acercarse a una estación, el origen topográfico y el rumbo del plano determinan la posición de las vías y la fachada. Las coordenadas de la ficha comercial pueden corresponder a una puerta distinta. `dist/red/enlace.js` convierte la cámara entre el mapa y la estación y calcula la intersección del puntero con la calle.

La aproximación usa las vías de `estaciones/playas`, las fases de obra, el horario de la partida y los dos edificios cuando el plano tiene estación contigua. Al salir se interrumpen las peticiones pendientes. El plano completo y su geometría de trabajo permanecen disponibles si se invierte el gesto de salida antes de volver al mapa.

## Carga durante un gesto

El mapa prepara el plano de detalle del barrio y las vías en segundo plano. La previsión del final de la rueda sirve para elegir el encuadre de las vías. Los rótulos conservan sus posiciones geográficas y el destino del gesto se mantiene aunque cambie la distribución de los nombres.

`preparador-worker.js` recibe un plano por aproximación. Produce la playa de vías, la fachada, las obras y los edificios por separado. El visor reutiliza los índices y las posiciones del barrio cuando coincide el radio de detalle. Si cambia, vuelve a leer los contornos conservados en memoria. Una cancelación aborta las descargas, libera las tareas pendientes y descarta las imágenes que lleguen después. La ejecución local de reserva cede tiempo a la cámara sin esperar al final del gesto.

En equipos sin aceleración, el exterior del barrio es transparente durante la vista ortográfica. El trabajador de la maqueta calcula el rectángulo de la zona visible y comparte su posición con el compositor. Al pasar a perspectiva vuelve a utilizar el encuadre completo.

## Datos de edición

Desde `proyecto`, `npm run web:build` actualiza las siluetas de estaciones, las fachadas generadas a partir de los planos y los elementos visibles de las obras que hayan cambiado. La malla de acceso tiene menos caras que la del interior. En los apeaderos se aprovechan las cubiertas y el mobiliario de andén. En las estaciones subterráneas se conserva la posición de los accesos en la superficie.

Las manzanas y los árboles cercanos proceden de las mismas capas urbanas que utiliza la visita. El arbolado puede proceder de inventarios o de la distribución estimada del juego. A mayor distancia aparece una representación plana y atenuada de las calles, las huellas de edificios, parques, agua, vías y dependencias ferroviarias. La cartografía de fondo es contemporánea. Las fases históricas corresponden a los planos de estación y a las obras, sin reconstruir todas las calles de cada época.

Los extractos de [OpenStreetMap y sus colaboradores](https://www.openstreetmap.org/copyright) se identifican en `dist/red/atlas/fuentes-vias.json`. Para rehacer la cartografía al cambiar los datos de OSM o los centros, usa Python 3.11 o posterior con el paquete `osmium` y los ficheros `*.osm.pbf` de Geofabrik indicados allí. Las rutas de datos y caché del ejemplo son externas al repositorio.

```sh
node tools/red/anticipo.mjs
python3 tools/red/manzanas.py /datos/osm /cache/manzanas
node tools/red/periferia.mjs --manzanas /cache/manzanas
node --test tools/red/pruebas/{arbolado-atlas,enlace,mapa-fluido,movimiento,periferia,sombras-urbanas}.test.mjs
```

La primera orden construye el anticipo para el mapa general. Las siguientes generan el papel exterior, centrado y girado en los ejes locales de cada estación. Para ensayar un cambio puntual se puede añadir un código de estación a la última orden de generación. La ejecución completa actualiza el índice de versiones y procedencias.

## Pruebas de interacción

Sirve la carpeta padre con `python3 -m http.server 8271 --bind 127.0.0.1 --directory ..`. En otra terminal, desde `proyecto`, ejecuta las pruebas con Playwright. La variable `PRUEBAS` admite una carpeta para las capturas y mediciones. Para otra instancia local, `GAME_URL` debe apuntar a la ruta de desarrollo `/proyecto/dist/red/`.

```sh
VUELO=1 PRUEBAS=/tmp/atlas node tools/red/fluidez-ui.mjs
PRUEBAS=/tmp/continuidad node tools/red/continuidad-ui.mjs
SIN_PREPARADOR=1 ESTACION=71801 node tools/red/continuidad-ui.mjs
PAPEL_TARDE=1 CAMBIAR_FASE=1 PRUEBAS=/tmp/acceso node tools/red/zoom-ui.mjs
SALIDA_TARDE=1 ESTACION=17000 PRUEBAS=/tmp/vuelta node tools/red/zoom-ui.mjs
MOTOR=webgl GL_URBANO=1 ESTACION=17000 PRUEBAS=/tmp/visita-gl node tools/red/zoom-ui.mjs
MOTOR=webgpu ESTACION=17000 PRUEBAS=/tmp/visita-gpu node tools/red/zoom-ui.mjs
```

El primer recorrido aplica 36 desplazamientos y 36 impulsos de rueda a tres escalas. El informe separa tiempo de respuesta del gesto, coste de dibujo e intervalo real entre fotogramas. Conviene repetir la medición en el mismo equipo, con la misma carga y alternando el orden de las versiones.

`continuidad-ui.mjs` envía un impulso de rueda por fotograma desde el barrio hasta la estación. Verifica qué aparece sin soltar la rueda, cuenta los cambios de destino y exige que al volver no quede ningún trabajo de esa aproximación. `SIN_PREPARADOR` fuerza la ruta local de reserva.

`SALIDA_TARDE` retiene el primer fotograma de vuelta en la versión por software. El mapa debe recuperar las vías y los indicadores y disolver el contorno de la vista anterior antes de recibir el nuevo fotograma de la estación.

`VUELO` retiene el callejero detallado durante la entrada en Barcelona. `PAPEL_TARDE` difiere la imagen exterior hasta terminar el vuelo. La prueba de visita también retiene un plano, cancela la descarga con un gesto inverso, comprueba los controles al volver y permite cambiar de fase. Los motores 3D en Chromium sin tarjeta gráfica usan SwiftShader. Sus tiempos sirven para detectar bloqueos, pero dependen mucho del procesador.
