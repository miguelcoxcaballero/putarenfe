# Fototeca de Iberia Ferroviaria

Las imágenes de esta edición son recreaciones para el simulador generadas con `image_gen.imagegen`. Los personajes, los incidentes y los resultados de las decisiones son ficticios. La arquitectura, el material rodante y las propuestas de reforma ilustran una partida. Para consultar detalles de explotación, planos, medidas o calendarios reales hay que acudir a la documentación del operador y del gestor de infraestructuras.

## Catálogo

El [plan de sustitución](../proyecto/tools/fototeca/plan.json) vincula cada recurso previo con una clave estable, su huella SHA-256, el destino nuevo y la eventual variante de 2027. El [manifiesto para el juego](../proyecto/dist/fototeca/manifest.json) registra la resolución, el peso, la calidad de codificación, las huellas y el origen de cada WebP. La ruta `url` es relativa al directorio del juego. A partir del **1 de enero de 2027** se usa `url2027` cuando existe. El juego conserva el resto de los recursos sin cambio de fecha.

| Grupo | Claves | Variantes de 2027 | Contenido |
| --- | ---: | ---: | --- |
| `portraits` | 63 | 7 | Nueve personajes, siete estados de ánimo y el cambio de tren al fondo del taller |
| `train-photos` | 27 | 27 | Fichas en el depósito común, con los dos acabados de pintura |
| `rescate` | 67 | 27 | Campaña, desafíos, incidentes, obras, tecnologías, dos trenes conceptuales y vehículos de sustitución |
| `interiores` | 28 | 0 | Catorce parejas de salón de origen y reforma |
| `logos` | 6 | 0 | Fabricantes ficticios con transparencia |
| `vias` | 3 | 0 | Atlas de combinaciones de vía y electrificación |
| **Total** | **194** | **61** | **255 archivos WebP** |

La edición se distribuye en 255 WebP a partir de 195 originales de generación. Cada retrato mide 380 × 508 px. Las escenas miden 1088 × 612 px, con una portada de campaña de 1600 × 900 px, fichas de tecnología de 912 × 608 px y vehículos de 1296 × 864 px. Las tomas en el depósito y las parejas de interiores miden 1296 × 864 px. Los logotipos miden 1024 px de ancho y los atlas de nueve vías, 1536 × 1024 px.

Las ilustraciones generales de portada y los recursos de la vista tridimensional se gestionan por separado. La imagen de apertura de la campaña de rescate sí pertenece a este catálogo.

## Cambio de librea

La [asignación por imagen](../proyecto/tools/fototeca/libreas.mjs) utiliza como guía de color las seis familias presentadas en [Trenes de Renfe](https://trenes.renfe.com/). La adaptación gráfica usa la identidad ficticia **ten fe**. El calendario de transición simultánea de la flota es una regla de la partida. Los diagramas usados para estudiar la pintura se mantienen fuera del repositorio. La posición de los grafismos, las líneas de pintura, la galleta circular y la rotulación de cada unidad son aproximaciones fotográficas. Hay unidades históricas y conceptos a los que se ha aplicado una librea hipotética.

| Familia de 2027 | Series o modelos representados |
| --- | --- |
| AVE | 100, 103, 106, 112, AV 2030, BCBB |
| Avlo | 106 de bajo coste, clave `106avlo` |
| Avant | 104, 114 |
| Intercity | 120, 130, 334, 730 |
| Regional | 2400, 2700, 449, 592, 594, 599, Dörfler |
| Cercanías | 3600, 402, 440, 446, 450, 452, 465 |
| Mercancías | 253 y 333.3, con una propuesta propia para el simulador |

Las fichas genéricas se organizan por serie. Una 452 de este catálogo representa el acabado general de Cercanías. Las particularidades territoriales de Rodalies y Lottu se tratan en la simulación. Para los autobuses de sustitución propios se propone una adaptación del acabado Regional. En la escena del autobús de la competencia, la librea del tren sí cambia. Las firmas ajenas, la escultura de vapor, las máquinas de obras y los interiores sin librea exterior visible mantienen sus colores. También se ha renovado la pintura de los trenes que aparecen al fondo de las escenas de derrota, impago y regulación de tráfico. La tapicería de un interior cambia al adquirir la reforma.

## Referencias y procedencia

Las cuatro imágenes de mercancías se crearon para esta edición. Las fichas `train-photos/253` y `train-photos/333` carecen de antecedente, con los campos `original` y `sourceSha256` nulos. Para estudiar el diseño de las locomotoras se consultaron fotografías de la [253.053 en Castellbisbal](https://commons.wikimedia.org/wiki/File:253.053_Castellbisbal.jpg), la [333.325](https://commons.wikimedia.org/wiki/File:RN333-025.JPG), la [333.368 en Mollet](https://commons.wikimedia.org/wiki/File:Mollet-StaRosa_071rr_26-03-2009.jpg) y la [333.363 en Almería](https://commons.wikimedia.org/wiki/File:Renfe_333-363_Almer%C3%ADa.JPG). Las escenas de taller y la decoración de 2027 de Mercancías son ficticias.

Las 25 fichas del catálogo previo procedían de generación de imágenes, según su [manifiesto histórico](../proyecto/dist/assets/train-photos/manifest.json). Se han usado para estudiar la forma de cada cabina, faros, rejillas, puertas, proporciones y composiciones. La nueva sesión sitúa los vehículos con el testero a la derecha en un taller con luz lateral. La serie 730 muestra el furgón generador detrás de la tractora. La 130 conecta la tractora directamente con los coches de viajeros.

* Los [créditos de las series](train-photo-credits.md) identifican las fotografías consultadas originalmente, con enlaces, atribución y licencia.
* La [investigación de los salones](../investigacion/interiores-referenciados-6.4.md) y el [manifiesto de interiores previo](../proyecto/dist/assets/interiores/source-manifest.json) documentan la procedencia de las referencias y sus condiciones. Los interiores se inspiran en ellas a través del material del juego.
* El [registro previo de fabricantes](../proyecto/dist/assets/logos/generated-manufacturer-provenance.json) conserva las referencias gráficas originales. Los otros cinco distintivos del conjunto inicial tenían ilustración vectorial propia y su [licencia anterior](../proyecto/dist/assets/logos/README.md) permanece vigente.
* Las escenas se han vuelto a componer a partir de sus fichas de [campaña](PROMPT-FOTOS.md) y [averías](PROMPT-AVERIAS-IMAGENES.md). Los retratos corresponden a adultos ficticios creados para la trama, con siete tomas de cada personaje extraídas de una sesión de ocho expresiones.
* Las fotografías auténticas del proyecto y las condiciones de sus autores se conservan. Los créditos enlazados identifican las referencias originales. Las proporciones y los detalles históricos de cada recreación pueden diferir de esas fuentes.

## Empaquetado y comprobación

Las [recetas de edición](../proyecto/tools/fototeca/edicion.json) recogen el encargo de cada toma, las referencias utilizadas, el archivo maestro de generación y su huella. Los PNG maestros permanecen fuera del repositorio. `sharp` interviene en la separación de las tomas de los retratos, el encuadre y la codificación de distribución. Las nuevas imágenes y las variaciones de pintura se han generado con el modelo de imagen.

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

El control comprueba la cobertura de las claves y variantes, la decodificación de todos los archivos, sus dimensiones y huellas, la transparencia de los logotipos, la correspondencia con los originales y la ausencia de duplicados binarios. La revisión de imagen permite comprobar además las siluetas y la continuidad visual, con las limitaciones propias de la recreación fotográfica.

