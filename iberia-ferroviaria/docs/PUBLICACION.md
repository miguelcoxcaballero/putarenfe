# Publicación en GitHub Pages

## Entrega 8.1

`index.html` sirve el simulador de la carpeta `proyecto/dist/red/`. La ruta relativa base de la portada mantiene la resolución de módulos, datos y texturas desde el subdirectorio de GitHub Pages. `clasico.html` conserva el juego por turnos y `dialogos.html` comparte las tomas dirigidas con ambas ediciones.

Desde `proyecto`, ejecuta `npm test`, `node --test --test-concurrency=1 tools/red/pruebas/*.test.mjs` y `node estaciones-ui-test.mjs --packs`. Para validar las estaciones también están las pruebas de [recorridos y reformas](REFORMAS.md). La [preparación de voces](../proyecto/tools/entonacion/README.md) se hace por separado. El juego se abre sin modelos de reconocimiento ni herramientas de generación.

`npm run web:build` valida los originales y sus ediciones, actualiza el reparto, genera las páginas y registra las huellas en `release.json`. `live` y `liveFiles` identifican la portada y los recursos de la edición actual. `game` identifica la edición clásica, `listening` la sala y `recordings` identifica las 412 tomas que suenan en la partida. En cada edición, `original` conserva la URL, el tamaño, la duración y la huella de la toma de origen. Se aplica el mismo criterio a `narration.recordings` y `rescue.recordings`. Las ediciones se distinguen en `assets` por el tipo `voice-edit` y por la huella de su original. Los cuatro bancos de muestras se leen directamente de `proyecto/dist/assets` y la versión pública se conserva en `assets`. Al exportar un directorio de fuentes independiente se incluyen las muestras.

Para comprobar el mando de construcción, sirve la web en local y ejecuta `node tools/red/estudio-ui.mjs` con `GAME_URL` apuntando a la portada. Las pruebas de distancia de los trenes se ejecutan con `node tools/estaciones/distancia-tren.test.mjs`. La prueba con navegador de `node tools/estaciones/lamina-ui.mjs` carga dos veces el mismo tren con cada librea y libera primero la copia de la imagen en memoria. `node tools/estaciones/exposicion.test.mjs` comprueba la adaptación de la luz con y sin panoramas. El inventario fotográfico se valida con `python3 tools/planos/fotos.py --check`.

Para verificar la sala, `node tools/red/ediciones-ui.mjs` decodifica las 545 grabaciones en Chromium. Compara los enlaces de cada toma con su original y comprueba su intérprete, duración, tamaño, huella y nivel de señal. Admite la misma variable `GAME_URL`. `node tools/red/frases-ui.mjs` prueba además el enlace directo y el cambio de toma en la misma frase. Las pruebas de ambas ediciones se ejecutan sin modificar las partidas del jugador.

Después de publicar, `node ../tools/verify-pages.mjs` comprueba la respuesta HTTP, longitud y SHA-256 de las rutas registradas. El comprobador también acepta la dirección base y la ruta de un informe JSON. Espera al despliegue de la revisión que se quiere verificar.

## Entrega 7.0 · Iberia Ferroviaria

Desde `proyecto/`, ejecuta `npm test` y `npm run web:build`. Con Playwright y Chromium instalados, ejecuta `npm run director-ui`, `npm run menu-ui`, `npm run conexiones-ui` y `node mapa-voces-ui-test.mjs` sobre la publicación generada. El constructor solo comprueba los ficheros y la sintaxis. Las pruebas de navegador se ejecutan por separado.

Se publica el catálogo GTFS comprimido en formato JSON mediante una URL con huella de contenido. Los datos locales ya permiten reconstruir la web. Para renovar el catálogo con nuevos ZIP de Renfe ejecuta `python3 tools/import_renfe.py google_transit.zip fomento_transit.zip --dates AAAA-MM-DD AAAA-MM-DD AAAA-MM-DD` desde `proyecto/`, actualiza las fechas de referencia y verifica el resultado con `node service-game-test.mjs`. Conserva los ZIP fuera de Git. El manifiesto identifica la fuente, la fecha y la huella de cada archivo original.

El juego carga los horarios y las muestras musicales bajo demanda. Las ilustraciones externas se guardan con su huella en `assets/arte/`. Se conserva la colección de voces compartida con el auditorio. Para comprobar el mando de construcción, sirve la web en local y ejecuta `node tools/red/estudio-ui.mjs` con `GAME_URL` apuntando a la portada. Las pruebas de distancia de los trenes se ejecutan con `node tools/estaciones/distancia-tren.test.mjs`. El inventario fotográfico se valida con `python3 tools/planos/fotos.py --check`.

Después de publicar, comprueba que el `release.json` remoto coincide con el local y ejecuta `node ../tools/verify-pages.mjs` desde `proyecto/`.

La [verificación de la 7.0.0](pages-700-https-proof.json) recoge las 837 rutas comprobadas tras su despliegue. La 7.0.1 incorpora los paneles de salidas de cada ciudad y separa los avisos de la partida del mapa de horarios.

## Historial

### Entrega 4.0 · Rescate de Tenfe

La 4.0 añade el modo Rescate de Tenfe sin tocar el catálogo de 412 diálogos ni su manifiesto aceptado. `tools/build-web.mjs` copia además `proyecto/dist/assets/rescate/` (imágenes con nombre fijo) y `proyecto/dist/assets/rescate-voces/` (una grabación entera por diálogo del rescate), comprueba que cada nombre lleva el principio de su SHA-256, los registra en `release.json` (`rescue` y `assets`) y añade esos diálogos a la sala de escucha con las mismas URL que usa el juego. Las fotos de BCBB y Dörfler son `assets/rescate/tren-bcbb.webp` y `tren-dorfler.webp`; mientras falten, Trenespop enseña las series 103 y 120.

Orden de trabajo: grabar con `proyecto/tools/build_rescate_voices.py --model … --stage …` (fuera de Git), publicar las tomas validadas con `--package`, subir las imágenes con los nombres de `docs/PROMPT-FOTOS.md` a `proyecto/dist/assets/rescate/` y `assets/rescate/`, reconstruir con `node tools/build-web.mjs`, probar con `proyecto/rescate-ui-test.mjs`, hacer commit en `main` y verificar con `node tools/verify-pages.mjs URL docs/pages-400-https-proof.json`.

El juego utiliza <https://miguelcoxcaballero.github.io/putarenfe/iberia-ferroviaria/> y el auditorio <https://miguelcoxcaballero.github.io/putarenfe/iberia-ferroviaria/dialogos.html>. Pages publica desde `main`, carpeta raíz `/`, con HTTPS y sin CNAME. La aplicación de Renfe continúa en la raíz; Iberia Ferroviaria ocupa `iberia-ferroviaria/`.

La versión completa está publicada y verificada: commit `90247a3a130ac13d65a3d3b41ba713815fcada24`, 496 rutas HTTPS correctas y 412 MP3, sin repeticiones dirigidas tras completarse el despliegue. La [prueba actual](./final412-qa-index.json) enlaza los resultados, sus SHA y los archivos exactos que verifican; las pruebas históricas conservan el alcance de su propia entrega.

La construcción contiene **412/412 grabaciones enteras**, cero cuerpos pendientes, 50 audios de la guía y **47 diálogos de Paco** generados con la muestra real de Torrente interpretado por Santiago Segura. Suman **4097,976 segundos: 68 minutos y 18 segundos**. Juego y auditorio comparten las mismas tomas completas, sin encadenar fragmentos ni usar síntesis del navegador como sustitución. Incluye Trenespop, las 25 fotos del taller, AVArato, los seis logos de fabricantes, 315 intervenciones de situaciones y la campaña de cinco capítulos de 2022 a 2050.

La construcción revisable está fuera de Git, en `/workspace/onboarding/final412-web-stage-001`. Sus huellas son:

| Archivo o entrada | SHA256 |
| --- | --- |
| `release.json` | `37446ca2d267dc3fcc92ce9650fa731f683b12d3762a0508bafca0f1042832e3` |
| `index.html` | `adb5deb55865b7766b889868edf5deb3a38fcb3fb259df375bc8c054a810930c` |
| `dialogos.html` | `226d6dac2f509bee1d25f0099ed8da9d243238a546e3732488f17f346afb4799` |
| Manifiesto de voces C6 completo | `c88ba4b445d5d474060035fc7453c76b495dc42854d6d889a72733bdbca49cac` |
| Catálogo C6 | `6348984c61499234ecf0965f976591250f106948968b600bc4325c514884098f` |
| Referencias actuales | `46ba5d81fc8a6f657f5f1cdab3951a39956bfd86a7fcc0798006ea8fa9c470bd` |

El release enumera **412 MP3, 39 assets actuales y 41 assets conservados**, además de las dos páginas. Las 492 entradas de esos tres grupos no son el recuento final de peticiones HTTPS: el verificador añade las páginas, `release.json` y el alias del directorio. El recuento real se obtiene del informe de la ejecución actual.

La integridad física y la revisión del texto/ASR de las 412 tomas han sido aceptadas para validar el producto. Se conservan las diferencias de reconocimiento y las pruebas BASE/SMALL originales. La reconexión interrumpió al supervisor de TTS: su resultado de espera es desconocido y queda representado mediante cierre observado y validación física independiente, sin inventar una salida cero. BASE y SMALL conservan sus esperas propias reales. Nada de ello acredita escucha humana, parecido, acento, sarcasmo o naturalidad de todas las interpretaciones.

Las invariantes de la materialización completa y la campaña legal tienen salida cero registrada. Las pruebas actuales han pasado: 24 intervenciones y 57 acciones reales del tutorial; nueve personajes dentro del juego y nueve muestras de dos párrafos en el auditorio; reproducción de MP3 en la web y compras, entregas, filtros y guardado de Trenespop. Se comprobaron pantallas de 1440, 390 y 320 píxeles y se conservaron los intentos de prueba fallidos y sus correcciones. Las pruebas usan las mismas 412 tomas completas; la cobertura nativa es la muestra descrita, no una escucha de las 412. La comprobación de archivos abarca las 25 fotos; el informe nativo identifica cuáles aparecieron efectivamente en pantalla. Ninguna prueba automatizada constituye una escucha humana de todas las voces.

Reconstruye únicamente con manifiesto, catálogo y MP3 físicos congelados aceptados, desde la raíz de `putarenfe`:

```sh
node iberia-ferroviaria/tools/build-web.mjs \
  --manifest /workspace/onboarding/spoken-brand-final-c6-stage/manifest.json \
  --audio-stage /workspace/onboarding/spoken-brand-final-c6-stage
```

El constructor extrae el último `proyecto/dist`, verifica catálogo, referencias y SHA de audio, y escribe páginas, assets y `release.json`. La construcción completa muestra `412/412 diálogos grabados`. Sus inputs aceptados se guardan como default de reconstrucción; desde `proyecto`, `npm run web:build` usa esos mismos inputs. El constructor no genera voces ni descarga modelos. Conserva assets de páginas antiguas para atender cachés. Los HTML autónomos y mapas D grandes permanecen en una carpeta de pruebas propia fuera de Git; los MP3 publicados se sirven como archivos individuales, inferiores al límite de GitHub.

Después de revisar los resultados actuales y los cambios de esta carpeta, publica un commit mediante actualización normal de `main`. Conserva el contenido de la raíz y no fuerces el historial. Pages se reconstruye desde ese commit. Comprueba el estado de la construcción y verifica por HTTPS las páginas, `release.json`, todos los assets actuales, los 412 MP3 y los assets conservados, contrastando estado HTTP, bytes y SHA.

La comprobación preparada utiliza `verify-pages-release.py` con `--count 412` y el commit final real. Si aparece un fallo temporal, conserva la respuesta inicial y realiza una repetición dirigida solo después de diagnosticarla. Mantén el resultado inicial, la repetición y el informe consolidado; nunca reescribas una prueba fallida como si hubiera pasado en el primer intento. Los enlaces de esta entrega utilizan `?v=v363-412` después de la verificación pública.

La [prueba histórica de los logos de 339 voces](./pages-manufacturer-logos-339-https-proof.json) corresponde al commit `3901721634b9e37996f0dd75c8bf2e184700986e`: verificó 389 rutas mediante 388 comparaciones iniciales y una repetición dirigida del único HTTP503. La [prueba nativa histórica de Trenespop](./trenespop-native-339-proof.json) ejercitó la versión con 17 fotos. Estas pruebas se conservan y no certifican esta construcción completa. [train-photo-credits.md](./train-photo-credits.md) documenta las imágenes y sus referencias.
