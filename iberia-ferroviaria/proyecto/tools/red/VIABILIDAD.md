# Propuestas de línea

En Construir, elige las cabeceras, añade localidades intermedias y confirma en el mapa cada emplazamiento nuevo. El azimut de un andén pasante se mide desde el norte y la orientación se puede fijar con el deslizador o tocando el mapa. Los fondos de saco admiten salida y llegada exclusivamente por la garganta abierta.

El encargo se abona al registrarlo. La duración en meses naturales, el coste y la demanda son estimaciones de juego. El Raíl anuncia la entrega y Obras conserva los expedientes. En el informe puedes comparar cuatro alternativas por velocidad, revisar el perfil LiDAR, ponderar suelo y estructuras o mantener la red actual. Los proyectos adjudicados simulan treinta días hábiles de información pública antes de la ejecución. El calendario excluye sábados, domingos y festivos nacionales de fecha fija.

En **Ver en el mapa**, elige una referencia para comparar dos corredores. La línea discontinua es la referencia. Las diferencias del panel corresponden a la elegida menos la referencia. Al pulsar la otra línea, se intercambian y se invierte el signo. Solo la alternativa seleccionada aparece en el contrato de obra.

## Datos y geometría

Ejecuta `node tools/red/empalmes.mjs` desde proyecto al actualizar el atlas de vías, las estaciones o los planos. Los ejes de referencia se proyectan sobre los segmentos de vía compatibles en las proximidades de las estaciones. Se utiliza el grafo ferroviario cuando falta cartografía. La geometría es una aproximación lúdica y no sustituye un proyecto de construcción.

El optimizador resuelve cada pareja de estaciones sin desplazar las demás. Dos transiciones de curvatura lineal rodean cada arco circular. Los enlaces pueden tener velocidades inferiores a la de diseño. Se verifican radios, cruces, pendientes y rasantes horizontales en las estaciones. Al inaugurarse, el grafo conserva las paradas solicitadas, sus puntos kilométricos, las restricciones de velocidad y las conexiones de ancho y tracción compatibles. Las estaciones construidas conservan el azimut para futuras ampliaciones.

En tramos tan cortos que las curvas de acceso ocupan todo el recorrido, el estudio ensaya varios radios y prolonga las tangentes de salida o entrada. Las soluciones con una separación superior a 35 m en alguna de las 21 muestras equidistantes se consideran distintas. Si la geometría las fuerza a coincidir, se conserva la solución admisible. Al pasar al tramo de un servicio histórico, la animación busca una curva tangente a las vías de ese tramo. Si los datos GTFS son demasiado esquemáticos se interpolan las tangentes para el dibujo del tren. Este ajuste visual queda fuera de las comprobaciones de viabilidad.

Pruebas reproducibles con `node --test --test-concurrency=1 tools/red/pruebas/{viabilidad,trazado,mercancias,recorrido,obras,consejo}.test.mjs`. Las partidas de versión 8 anteriores reciben una lista vacía de estudios al cargar.

Con la página servida localmente, `node tools/red/estudio-ui.mjs` recorre la partida a 1366 y 390 píxeles. La prueba admite `GAME_URL` y `CHROMIUM_PATH`. Comprueba el encargo, la orientación de Segovia, los cuatro trazados, que comparar no modifique el saldo y que al terminar la obra se conserven las paradas.
