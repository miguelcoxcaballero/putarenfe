# Iberia Ferroviaria · Ten fe 8.3.4

[Jugar](https://miguelcoxcaballero.github.io/putarenfe/iberia-ferroviaria/) · [Sala de diálogos](https://miguelcoxcaballero.github.io/putarenfe/iberia-ferroviaria/dialogos.html) · [Edición clásica](https://miguelcoxcaballero.github.io/putarenfe/iberia-ferroviaria/clasico.html)

## Música y efectos

En **Banda sonora** puedes escuchar las 21 piezas de la partida. «La última luz de Ronda» acompaña el atardecer en la red y «Patios de Córdoba» suena en las estaciones. Al volver al menú, el arreglo tranquilo entra en el mismo compás. El [cuaderno de orquesta](proyecto/tools/orquesta/BANDA_SONORA.md) recoge los instrumentos y las versiones.

En **Ajustes** puedes regular los efectos por separado. La firma de una obra, los sondeos, los horarios y las compras de trenes tienen sonidos propios. En la estación se oye el cambio de planta y también se distingue entre escoger un objeto, colocarlo y aprobar el presupuesto.

## Moverse por el mapa

Arrastra para recorrer la red. Puedes soltar con impulso y volver a tocar para parar. La rueda y los gestos de dos dedos mantienen el lugar señalado bajo el cursor. Con **Mayús** y la rueda inclinas el mapa. **N** recupera el norte y **Inicio** vuelve a la vista general. Al pasar de una ciudad a otra, la cámara sube para mostrar la distancia que las separa.

El mapa conserva el encuadre mientras prepara calles, relieve y vías. Si acercas varias escalas de golpe, las líneas principales y los nombres siguen legibles. Las hojas de acceso a las estaciones proceden del callejero de OpenStreetMap incluido en el juego. La vista de detalle las sustituye al llegar. Con ahorro de datos se omite la descarga anticipada.

Puedes mantener la rueda en movimiento mientras se levantan las manzanas de la estación. En complejos con dos edificios, como Atocha, apunta al rótulo que quieras visitar. El destino se mantiene aunque los nombres se recoloquen durante el gesto. Gira la rueda en sentido contrario para volver al mapa en cualquier momento.

## Construir una vía

En **Construir**, elige el origen y el destino. Pulsa **Añadir paso** para incluir localidades intermedias. Cuando falta una estación, el mapa permite colocar el andén y girar su eje. La propuesta incluye un importe y una fecha de entrega. Una vez encargado el estudio, puedes seguir gestionando la compañía hasta recibir el informe en **Obras** y la noticia en **El Raíl**.

Prueba el corredor Madrid–Valladolid con una parada en Segovia. Con el eje de Segovia girado cinco grados y la velocidad de diseño en 250 km/h, estas son dos de las cuatro alternativas obtenidas en la simulación.

| Alternativa | Longitud | Túneles | Trayecto | Inversión de Ten fe |
| --- | ---: | ---: | ---: | ---: |
| [Equilibrada](docs/capturas-8/equilibrada.jpg) | 172,8 km | 27 km | 71 min | 1.394,3 M€ |
| [Directa](docs/capturas-8/directa.jpg) | 167,4 km | 36 km | 68 min | 1.566,9 M€ |

En **Ver en el mapa**, elige **Comparar con Directa**. La equilibrada va en naranja y la directa en azul discontinuo. El viaje por la primera dura tres minutos más, ahorra 172,6 M€ y evita 8,8 km de túnel y 7,3 km de viaducto. Al pulsar la línea de puntos se intercambian ambas. También se puede [comparar en móvil sin la parada intermedia](docs/capturas-8/comparacion-movil.jpg).

[![Mapa de las alternativas entre Madrid, Segovia y Valladolid](docs/capturas-8/comparacion.jpg)](docs/capturas-8/comparacion.jpg)

En **Trazado** se puede dar prioridad a adquirir suelo, soterrar la línea o rodear los núcleos. **Perfil y vía** muestra la geometría y los límites de velocidad. En **Presupuesto** se contrata la obra, con su anticipo y el riesgo de sobrecostes. Consulta la [metodología de suelo y expropiaciones](docs/SUELO.md) y el [cálculo de los empalmes](proyecto/tools/red/VIABILIDAD.md).

## Visitar y reformar estaciones

Las calles, parques, cursos de agua y vías de superficie continúan alrededor de cada estación mediante cartografía de OpenStreetMap. El juego trae solo la hoja del barrio al que te acercas y la reutiliza al entrar. Si tienes activado el ahorro de datos en el navegador, conserva el plano local de la estación. Consulta los [datos y pruebas del atlas](proyecto/tools/red/ATLAS.md).

El exterior del atlas parte de los mismos planos y piezas que se abren al llegar. En los edificios con malla propia se conserva una versión reducida de la fachada. En las estaciones subterráneas aparecen las bocas de calle y los ascensores. En los apeaderos al aire libre se ven el andén y su alumbrado. El grado de detalle depende de cada plano.

Acerca el mapa con la rueda o separa dos dedos sobre una estación con el distintivo **3D**. Primero se dibujan las calles y la playa de vías, con sus curvas y desvíos. A continuación aparecen el barrio y las cubiertas. Puedes mover la cámara o alejarte durante todo el recorrido. Si ya estás dentro, sigue alejándote tras rebasar la vista general para volver al mapa. La flecha superior y la tecla **Esc** también permiten salir.

El zoom automático se puede desactivar en **Ajustes**. Al trazar una línea, el mapa permanece en modo de edición. En equipos sin aceleración gráfica puedes explorar el exterior y pulsar **Ver plano** para consultar las plantas.

En las estaciones con obras históricas, el plano, la playa de vías y las piezas de obra del acercamiento corresponden a la fecha de la partida. Abre la ficha de obra, elige **Fases** y pulsa **Recorrer esta fase** para ver el proyecto en otra fecha sin adelantar la simulación.

Abre una estación y elige una planta. **Construir** permite modificar el espacio, sustituir mobiliario y pintar una zona segura sin cerrar primero el recinto. En el paseo, los viajeros entran por el control de equipajes y salen por una puerta automática de sentido único. La cámara de inspección conserva libertad de movimiento. Hay [instrucciones de reforma](docs/REFORMAS.md) y un [inventario de referencias por estación](docs/FOTOS-ESTACIONES.md).

Al colocar un banco, la sombra y el modelo deben coincidir con la huella verde desde el primer toque. Si giras la pieza mientras carga, el modelo adopta la última orientación. Si deshaces la operación o cierras el editor antes de que termine, la pieza pendiente se descarta.

[![Vestíbulo de Málaga María Zambrano en el juego](docs/capturas-8/malaga-vestibulo.jpg)](docs/REFORMAS.md#visita-de-prueba)

## Visitar el taller

En **Trenes** elige una serie y pulsa **Visitar 3D**. La nave tiene un foso de inspección, dos pasillos de servicio, cerchas, lucernarios y puentes grúa. Las paredes y la cubierta se retiran por secciones al girar la cámara o ver el tren entero. En **Trenes → Taller 3D**, cambia de modelo con las flechas o el selector. Elige **En paralelo** para ver las dos épocas o **Superponer** para deslizar la frontera entre 2026 y 2027. Con el cursor en el separador puedes moverlo con las flechas del teclado. **Visita 3D** abre el modelo con esa pintura. Al volver, el separador se queda donde lo dejaste.

La [fototeca](docs/FOTOTECA.md) incluye 29 parejas del parque y dos de las ofertas de Trenes Pop. Para cada pareja se han usado la misma cámara y el mismo taller.

## Comparar voces

Hay 545 tomas dirigidas con las nueve voces del juego. Se pueden consultar el [proceso y los controles](proyecto/tools/entonacion/README.md) y el [registro por frase](assets/entonacion/manifest.json). La [sala de escucha](https://miguelcoxcaballero.github.io/putarenfe/iberia-ferroviaria/dialogos.html) comparte con el juego las tomas dirigidas. Selecciona una frase y activa **Comparar con la toma original** para escuchar la misma grabación antes de la edición. El selector solo afecta a la sala. El [proceso de dirección vocal](proyecto/tools/entonacion/README.md) conserva la procedencia de las voces.

Abre [la tercera frase de «Tu primera decisión»](https://miguelcoxcaballero.github.io/putarenfe/iberia-ferroviaria/dialogos.html#toma=1gmofqu&frase=3) y pulsa **Oír desde aquí**. Al marcar **Comparar con la toma original** vuelves a la misma frase. Copia la dirección del navegador para compartir ese pasaje.

## Edición clásica 7.0.1

Las reglas de turnos, atajos y capturas que siguen corresponden a [la edición clásica](https://miguelcoxcaballero.github.io/putarenfe/iberia-ferroviaria/clasico.html). También se puede consultar su [guía del mapa](docs/CONEXIONES.md).

Dirige una compañía ferroviaria española desde **enero de 2022** u **octubre de 2026**. Cada turno es un mes. «A tu ritmo» permite seguir construyendo aunque pierdas las elecciones. «Con desafío» exige renovar el mandato.

[![Mapa y centro de control en enero de 2022](docs/capturas-7/red.jpg)](https://miguelcoxcaballero.github.io/putarenfe/iberia-ferroviaria/clasico.html)

## Tu primera línea

1. En el mapa, pulsa **Crear línea** o la tecla **L**. Marca Madrid, Segovia y Valladolid en ese orden, o utiliza el ejemplo del editor.
2. Elige trenes, nombre, color, precio, primera y última salida y frecuencia. Comprueba el margen previsto y las unidades libres. Abrir el servicio cuesta 4 M€.
3. Usa la vista previa para ver los trenes sin gastar días. **Operar día** abre una jornada con incidencias. **Delegar** simula hasta doce meses y devuelve las decisiones, las cuentas y las aperturas.
4. Consulta **Obras** para seguir Pajares y la Y vasca. En **Proyectos** puedes financiar corredores o marcar los dos extremos de una vía nueva. Los megaproyectos admiten continuidad automática.

**Horarios** busca trenes directos en 1.502 estaciones de Renfe. Son 16.045 circulaciones en tres fechas de referencia, con detalle de paradas. Los recorridos compatibles se pueden usar como plantilla. El menú **Ver los trenes** abre directamente el mapa de AVE y Alvia sin consumir turnos. [Consulta las fechas y el alcance de los datos](docs/CONEXIONES.md#horarios-y-realismo).

En **Ver los trenes**, pulsa una ciudad para ver sus próximas salidas. Toca un servicio para ir a la estación a la hora de partida y pulsa **Seguir en el mapa**. Para volver a la partida, pulsa **Menú** y después **Continuar**.

[Editor de líneas](docs/capturas-7/editor.jpg) · [Trazado de vía en móvil](docs/capturas-7/trazado.jpg) · [Salidas de Madrid](docs/capturas-7/salidas.jpg)

## Objetivos

Completa cinco retos de fiabilidad, cobertura, rentabilidad, compromisos y construcción; gana dos mandatos para completar la partida. Después puedes continuar ampliando la red. Tres cuadrillas, dos pactos y recursos de investigación limitan qué puedes encargar a la vez.

Las **67 ilustraciones de Rescate** participan en sucesos, 18 investigaciones, seis megaproyectos de cuatro fases, objetivos, elecciones, bienvenida y resultados. Las fotos de material, ciudades y personajes de La herencia permanecen. Se conservan sin modificación los **412 textos y grabaciones canónicos**. Las conversaciones del consejo aparecen antes de los sucesos en Despacho → Agenda y se escuchan al abrirlas, con retrato, resaltado, detener y repetir. Las condiciones de cada encuentro siguen dependiendo del estado real de la compañía.

**Trenes Pop sigue siendo Trenespop**, con fotografías, filtros, favoritos, segunda mano, pedidos y pagos del 30 % / 70 %. El material respeta ancho, tensión y tracción.

El taller visual de vías compara la configuración actual y la propuesta con franjas amarillas animadas. Ofrece **27 combinaciones**: ibérico/estándar/mixto, ninguna/3 kV/25 kV y vía única/doble/triple. La preview no gasta dinero; la obra valida coste, plazo, cuadrillas y cortes antes de contratar.

La guía resalta los paneles y controles reales, desenfocando el resto. Se puede pausar y reanudar; la bienvenida entra sobre el mapa sin encadenar avisos de producción ni decisiones ajenas a la guía.

## Partidas anteriores

La campaña clásica continúa en la interfaz unificada. «Recuperar Rescate anterior» muestra la conversión antes de sustituir la partida activa: caja y deuda se escalan ×30, material y corredores pasan a vías reales, y se conservan los votos y las tecnologías equivalentes. Los horarios se replantean con una salida diaria; obras, pactos y expedientes antiguos quedan documentados en la copia original. Esa copia se conserva íntegra y se puede exportar; la clave antigua del navegador no se borra.

El progreso se guarda en el navegador y origen actuales. Exporta desde Guardar para moverlo a otro dispositivo.

## Desarrollo y comprobación

La fuente editable vive en `proyecto/dist/`. `conexiones.js` define las reglas nuevas; `tenfe.js` conecta la progresión al motor común; `partidas-anteriores.js` convierte guardados. Los datos e imágenes de Rescate se usan en Conexiones. Sus antiguos motor e interfaz independientes se conservan para migración y pruebas.

Ejecuta estas comprobaciones desde `proyecto/`.

```sh
npm install --no-save --package-lock=false playwright@1.56.1
npm test
npm run web:build
npx playwright install --with-deps chromium
npm run director-ui
npm run menu-ui
node mapa-voces-ui-test.mjs
npm run conexiones-ui
```

El recorrido de dirección prueba la selección de paradas sobre el mapa, la edición, el guardado, el uso de horarios, las obras, la delegación y la operación diaria a 1440 y 390 píxeles. Para guardar capturas, define `GAME_QA_OUT`. El fichero `release.json` identifica cada recurso de la versión por su SHA-256.

La aplicación de Renfe sigue en la raíz del repositorio.

### Reforma de trenes

En **Flota → Reformas** puedes comparar el interior de serie y reformado de cada uno de los 14 modelos, elegir unidades libres y consultar el coste antes de enviarlas al taller. El catálogo reúne 28 imágenes creadas con IA a partir de referencias de interiores ferroviarios, enlazadas en cada comparador. Los modelos ficticios están marcados como conceptos. Los lotes reformados vuelven a los cinco turnos con interior renovado y 98 % de estado; se conserva el descuento por investigación y el guardado admite reformas anteriores.

Las fotografías seleccionadas y sus autores están en [interiores-referenciados-6.4.md](investigacion/interiores-referenciados-6.4.md). Cada interior se ha generado individualmente adjuntando la fotografía real; su reforma utiliza como entrada la imagen de serie aceptada para conservar cámara y geometría. Hay 26 originales de 1536 × 1024 y 28 vistas: ambos anchos del Avril comparten el salón Estándar. El proceso verifica los originales, exporta WebP completos y publica su procedencia y SHA-256. Chromium comprueba las 14 parejas, el comparador y una reforma completa en escritorio y móvil, tanto localmente como en Pages. Se mantienen Trenes Pop, las 63 fotografías de eventos, las 27 configuraciones de vía y las 412 grabaciones canónicas.

### Menú de inicio

Las flechas de la portada alternan dos paisajes ilustrados y una fotografía del AVE serie 103 en Paracuellos de la Ribera, de David Gubler (CC BY-SA 3.0). La atribución se muestra al seleccionar la fotografía. Su procedencia está registrada en `proyecto/dist/assets/menu-paracuellos-provenance.json`.

`npm run menu-ui` comprueba la portada, carga, ajustes, dificultad, confirmación y continuidad de las partidas en escritorio y móvil, y guarda capturas en el artefacto de Actions.

### Fotografías de fabricantes

Dörfler LIRIO 4 y BCBB Fuxing usan nuevas ediciones con IA sobre la fotografía de la serie 112: se conservan la cámara, el taller, la grúa, el foso y la iluminación. Cada tren conserva su propio frontal y librea. Las miniaturas y las fichas de Trenes Pop utilizan la misma imagen corregida, con una URL de versión para renovar la caché.

Las dos imágenes finales editables y su procedencia están en `proyecto/dist/assets/fabricantes/`. `tools/build-manufacturer-photos.mjs` verifica esos originales y la referencia, exporta los WebP completos de 1536 × 1024 y publica sus SHA-256. `npm run fabricantes-ui` comprueba los cuatro anuncios de ambas marcas y sus fichas en escritorio y móvil.
