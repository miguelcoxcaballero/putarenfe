# Fototeca de Iberia Ferroviaria

Las fichas del taller y de Trenes Pop proceden del visor 3D del juego. Para los retratos y las ilustraciones de la campaña se ha usado `image_gen.imagegen`. Los personajes, los incidentes y los resultados de las decisiones son ficticios. La arquitectura, el material rodante y las propuestas de reforma ilustran una partida. El operador y el gestor de infraestructuras publican las medidas y los calendarios reales.

## Catálogo

El [plan de sustitución](../proyecto/tools/fototeca/plan.json) vincula cada recurso previo con una clave estable, su huella SHA-256, el destino nuevo y la eventual variante de 2027. El [manifiesto para el juego](../proyecto/dist/fototeca/manifest.json) registra la resolución, el peso, la calidad de codificación, las huellas y el origen de cada WebP. La ruta `url` es relativa al directorio del juego. A partir del **1 de enero de 2027** se usa `url2027` cuando existe. El juego conserva el resto de los recursos sin cambio de fecha.

| Grupo | Claves | Variantes de 2027 | Contenido |
| --- | ---: | ---: | --- |
| `portraits` | 63 | 7 | Nueve personajes, siete estados de ánimo y el cambio de tren al fondo del taller |
| `train-photos` | 30 | 30 | Las 29 series y variantes de la partida y la ficha de archivo de la 402 |
| `rescate` | 67 | 27 | Campaña, desafíos, incidentes, obras, tecnologías, dos trenes conceptuales y vehículos de sustitución |
| `interiores` | 28 | 0 | Catorce parejas de salón de origen y reforma |
| `logos` | 6 | 0 | Fabricantes ficticios con transparencia |
| `vias` | 3 | 0 | Atlas de combinaciones de vía y electrificación |
| **Total** | **197** | **64** | **261 WebP en tamaño completo** |

El juego añade 62 miniaturas para las listas de trenes. Cada retrato mide 380 × 508 px y las escenas miden 1088 × 612 px, con una portada de campaña de 1600 × 900 px y fichas de tecnología de 912 × 608 px. Las parejas de interiores miden 1296 × 864 px. Los logotipos miden 1024 px de ancho y los atlas de nueve vías, 1536 × 1024 px.

## Taller y Trenes Pop

En el taller se pueden comparar las 29 series y variantes en paralelo o superpuestas. Las 58 imágenes proceden de las mallas del juego. Hay cuatro vistas más para las ofertas de Dörfler y BCBB, que usan las series 120 y 103. Cada pareja mantiene el mismo punto de vista y el mismo material rodante al cambiar de época. El Avril de ancho fijo y el de rodadura desplazable tienen fichas distintas. La serie 402 se conserva para el archivo histórico.

El [registro del estudio](../proyecto/tools/fototeca/taller.json) identifica la composición, la cámara, la textura, el modelo de cerca, la versión del taller y las huellas SHA-256 de cada toma. La [guía de fotografía](../proyecto/tools/trenes3d/fotografia/README.md) explica cómo reproducir la sesión de Blender Cycles. El juego abre cada ficha a 1536 × 1024 px. En la lista sirve un WebP de 648 × 432 px y muestra un adelanto de 36 × 24 px incluido en el manifiesto mientras llega la imagen.


Las ilustraciones generales de portada y los recursos de la vista tridimensional se gestionan por separado. La imagen de apertura de la campaña de rescate sí pertenece a este catálogo.

## Cambio de librea

La [asignación por imagen](../proyecto/tools/fototeca/libreas.mjs) utiliza como guía de color las seis familias presentadas en [Trenes de Renfe](https://trenes.renfe.com/). La adaptación gráfica usa la identidad ficticia **ten fe**. El calendario de transición simultánea de la flota es una regla de la partida. Los diagramas usados para estudiar la pintura se mantienen fuera del repositorio. La posición de los grafismos, las líneas de pintura, el emblema del carril roto y la rotulación de cada unidad son adaptaciones para el simulador. Hay unidades históricas y conceptos a los que se ha aplicado una librea hipotética.

| Familia de 2027 | Series o modelos representados |
| --- | --- |
| AVE | 100, 103, 106 en sus dos anchos, 112, AV 2030, ETR 1000, Euroduplex y BCBB |
| Avmi | 106 de bajo coste, clave `106avlo` |
| Avant | 104, 114 |
| Intercity | 120, 130, 334, 730 y la oferta de Dörfler |
| Regional | 2400, 2700, 3600, 440, 449, 592, 594 y 599 |
| Cercanías | 446, 450, 452, 465 y la ficha de archivo de la 402 |
| Mercancías | 253 y 333.3, con una propuesta propia para el simulador |

Las fichas genéricas se organizan por serie. Una 452 de este catálogo representa el acabado general de Cercanías. Las particularidades territoriales de Rodalies y Lottu se tratan en la simulación. Para los autobuses de sustitución propios se propone una adaptación del acabado Regional. En la escena del autobús de la competencia, la librea del tren sí cambia. Las firmas ajenas, la escultura de vapor, las máquinas de obras y los interiores sin librea exterior visible mantienen sus colores. También se ha renovado la pintura de los trenes que aparecen al fondo de las escenas de derrota, impago y regulación de tráfico. La tapicería de un interior cambia al adquirir la reforma.

## Referencias y procedencia

Las cuatro imágenes de mercancías se crearon para esta edición. Las fichas `train-photos/253` y `train-photos/333` carecen de antecedente, con los campos `original` y `sourceSha256` nulos. Para estudiar el diseño de las locomotoras se consultaron fotografías de la [253.053 en Castellbisbal](https://commons.wikimedia.org/wiki/File:253.053_Castellbisbal.jpg), la [333.325](https://commons.wikimedia.org/wiki/File:RN333-025.JPG), la [333.368 en Mollet](https://commons.wikimedia.org/wiki/File:Mollet-StaRosa_071rr_26-03-2009.jpg) y la [333.363 en Almería](https://commons.wikimedia.org/wiki/File:Renfe_333-363_Almer%C3%ADa.JPG). Las escenas de taller y la decoración de 2027 de Mercancías son ficticias.

El [manifiesto histórico](../proyecto/dist/assets/train-photos/manifest.json) documenta 25 fichas anteriores de generación de imágenes. El catálogo del taller utiliza la formación de cada variante en el visor. Por ejemplo, la 730 incorpora el furgón generador detrás de la tractora y la 130 enlaza directamente con los coches de viajeros.

* Los [créditos de las series](train-photo-credits.md) identifican las fotografías consultadas originalmente, con enlaces, atribución y licencia.
* La [investigación de los salones](../investigacion/interiores-referenciados-6.4.md) y el [manifiesto de interiores previo](../proyecto/dist/assets/interiores/source-manifest.json) documentan la procedencia de las referencias y sus condiciones. Los interiores se inspiran en ellas a través del material del juego.
* El [registro previo de fabricantes](../proyecto/dist/assets/logos/generated-manufacturer-provenance.json) conserva las referencias gráficas originales. Los otros cinco distintivos del conjunto inicial tenían ilustración vectorial propia y su [licencia anterior](../proyecto/dist/assets/logos/README.md) permanece vigente.
* Las escenas se han vuelto a componer a partir de sus fichas de [campaña](PROMPT-FOTOS.md) y [averías](PROMPT-AVERIAS-IMAGENES.md). Los retratos corresponden a adultos ficticios creados para la trama, con siete tomas de cada personaje extraídas de una sesión de ocho expresiones.
* Las fotografías auténticas del proyecto y las condiciones de sus autores se conservan. Los créditos enlazados identifican las referencias originales. Las proporciones y los detalles históricos de cada recreación pueden diferir de esas fuentes.

## Empaquetado y comprobación

Las [recetas de edición](../proyecto/tools/fototeca/edicion.json) documentan los encargos y las huellas de los originales de generación. Los PNG maestros permanecen fuera del repositorio. `sharp` interviene en la separación de las tomas de los retratos, el encuadre y la codificación de distribución. El empaquetador conserva las imágenes de las series ya instaladas desde Cycles.

Desde `proyecto/`, con las dependencias instaladas, la comprobación de los recursos publicados en el paquete se ejecuta con este comando.

```sh
node tools/fototeca/audit.mjs
```

Para verificar también los originales de generación o reconstruir los WebP cuando se dispone de esos PNG, se puede indicar el directorio correspondiente.

```sh
node tools/fototeca/audit.mjs --masters=/ruta/a/los/png
node tools/fototeca/pack.mjs /ruta/a/los/png
node tools/fototeca/audit.mjs
```

Para incorporar una sesión del taller, primero comprueba las imágenes disponibles. La instalación exige las 62 tomas y crea las miniaturas a partir de los originales aprobados.

```sh
node tools/fototeca/taller.mjs /ruta/a/la/sesion --verificar
node tools/fototeca/taller.mjs /ruta/a/la/sesion
node tools/fototeca/audit.mjs
node --test tools/red/pruebas/epocas.test.mjs
```

El control comprueba la cobertura de las claves y variantes, la decodificación de todos los archivos, sus dimensiones y huellas, la transparencia de los logotipos, la correspondencia con los originales y la ausencia de duplicados binarios. La revisión de imagen permite comprobar además las siluetas y la continuidad visual, con las limitaciones propias de la recreación fotográfica.

