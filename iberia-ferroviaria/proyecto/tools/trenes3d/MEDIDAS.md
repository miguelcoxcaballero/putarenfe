# Medidas de las composiciones 3D

Se incluyen 27 modelos y 2 variantes de capacidad. La capacidad cuenta los asientos físicos. Las plazas de pie adicionales siguen la configuración de la partida en [Aforos](../../../docs/AFOROS-8.md). En mercancías se indican unidades equivalentes a un contenedor de veinte pies (TEU). El ancho de vía está en milímetros y las demás longitudes en metros.

La columna de cotejos cuenta dimensiones con valor de referencia documentado. El resto de las medidas describe la geometría del juego y puede diferir del material real. Una diferencia de cero indica ajuste a la dimensión nominal, sin medir el error del perfil completo.

| Clave | Modelo | Cajas | Longitud | Vía | Ejes | Capacidad | De pie | Cotejos |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `av2030` | AV 2030 · Concepto | 8 | 200 | 1435 | 32 | 540 | — | 0 |
| `iryo` | Frecciarrosa · YaIré | 8 | 202 | 1435 | 32 | 419 | — | 3 |
| `ouigo` | Malstom de dos pisos · OuiOui | 10 | 200,19 | 1435 | 26 | 509 | — | 7 |
| `r465` | Serie 465 · Civia | 5 | 98,05 | 1668 | 12 | 277 | 720 | 4 |
| `r592` | Serie 592 · Camello | 3 | 70,214 | 1668 | 12 | 220 | — | 3 |
| `r599` | Serie 599 · Media Distancia | 3 | 75,93 | 1668 | 12 | 187 | — | 1 |
| `s100` | Serie 100 · AVE | 10 | 200,15 | 1435 | 26 | 329 | — | 7 |
| `s103` | Serie 103 · Velaro E | 8 | 200,32 | 1435 | 32 | 404 | — | 5 |
| `s104` | Serie 104 · Avant | 4 | 107,1 | 1435 | 16 | 237 | — | 3 |
| `s106` | Serie 106 · Talgo Avril | 14 | 201,8 | 1435 | 21 | 521 | — | 3 |
| `s106avlo` | Serie 106 · Talgo Avril | 14 | 201,8 | 1435 | 21 | 581 | — | 3 |
| `s106v` | Serie 106 · Talgo Avril | 14 | 201,8 | 1435 | 21 | 507 | — | 3 |
| `s112` | Serie 112 · Talgo 350 | 14 | 200,244 | 1435 | 21 | 365 | — | 4 |
| `s114` | Serie 114 · Avant | 4 | 107,9 | 1435 | 16 | 236 | — | 3 |
| `s120` | Serie 120 · CAF | 4 | 106,96 | 1435 | 16 | 238 | — | 3 |
| `s130` | Serie 130 · Talgo 250 | 13 | 180 | 1668 | 20 | 299 | — | 4 |
| `s2400` | Serie 2400 · Apolo | 3 | 51,246 | 1000 | 12 | 101 | 249 | 3 |
| `s253` | Serie 253 · TRAXX F140 DC con portacontenedores | 13 | 255,78 | 1668 | 52 | 36 TEU | — | 3 |
| `s2700` | Serie 2700 · Vía métrica | 2 | 35 | 1000 | 8 | 90 | — | 3 |
| `s333` | Serie 333.3 · Prima diésel con portacontenedores | 13 | 259,21 | 1668 | 54 | 36 TEU | — | 3 |
| `s334` | Serie 334 · Locomotora diésel y Talgo | 14 | 190,46 | 1668 | 18 | 290 | — | 2 |
| `s3600` | Serie 3600 · Eléctrica de vía métrica | 2 | 34,8 | 1000 | 8 | 99 | 145 | 0 |
| `s440` | Serie 440R · Regional | 3 | 80,164 | 1668 | 12 | 244 | — | 3 |
| `s446` | Serie 446 · Cercanías | 3 | 75,993 | 1668 | 12 | 240 | 519 | 4 |
| `s449` | Serie 449 · Media Distancia | 5 | 98,06 | 1668 | 12 | 263 | — | 3 |
| `s450` | Serie 450 · Dos pisos | 6 | 159,4 | 1668 | 24 | 1008 | 836 | 6 |
| `s452` | Serie 452 · Gran capacidad | 6 | 100 | 1668 | 14 | 250 | 677 | 1 |
| `s594` | Serie 594 · Tren Regional Diésel | 2 | 47,348 | 1668 | 8 | 126 | — | 3 |
| `s730` | Serie 730 · Talgo 250 Dual | 13 | 186 | 1668 | 22 | 265 | — | 4 |

## Despiece y referencias

Cada tipo de caja aparece una vez. Los ejes de bogies y de puertas se miden desde el testero local antes de girar el coche. Las puertas son simétricas excepto si se marca «i» o «d». Los huecos se cuentan por cada costado según la ficha. Una banda continua puede incluir varias ventanas separadas por montantes. El morro es la longitud de transición hasta la sección constante.

Las fichas JSON conservan la lista completa de fuentes, el piso, el perfil, las aberturas y el orden de cada composición cuando esos datos están disponibles. Este documento se regenera con `python medidas.py --escribir`.

### AV 2030 · Concepto

Diseño ficticio sugerido por la fotografía conceptual de la partida. Sin cotas de un tren real.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 26,951 × 3,15 × 4,014 | 0,896 | 7,918 × 2,679 · 23,849 × 2,679 | 9,357 × 1,083 · 25,39 × 1,083 | 6 | 9,886 |
| panto | 23,736 × 3,15 × 4,014 | 0,896 | 3,102 × 2,679 · 20,634 × 2,679 | 1,559 × 1,083 · 22,175 × 1,083 | 2 | — |
| salon | 23,736 × 3,15 × 4,014 | 0,896 | 3,102 × 2,679 · 20,634 × 2,679 | 1,559 × 1,083 · 22,175 × 1,083 | 2 | — |
| cafeteria | 23,736 × 3,15 × 4,014 | 0,896 | 3,102 × 2,679 · 20,634 × 2,679 | 1,559 × 1,083 · 22,175 × 1,083 | 2 | — |
| preferente | 23,736 × 3,15 × 4,014 | 0,896 | 3,102 × 2,679 · 20,634 × 2,679 | 1,559 × 1,083 · 22,175 × 1,083 | 2 | — |

No hay cotas exteriores contrastadas para este modelo.

### Frecciarrosa · YaIré

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. La altura del equipo fijo se modela con carenas, ventilación y cubierta. Los dos bogies de cada coche comparten geometría, sin distinguir ejes motores y portadores.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 26,682 × 2,924 × 4,017 | 0,896 | 6,387 × 2,679 · 23,58 × 2,679 | 7,902 × 0,907 · 25,121 × 0,907 | 4 | 8,522 |
| panto | 24,159 × 2,924 × 4,017 | 0,896 | 3,102 × 2,679 · 21,057 × 2,679 | 1,559 × 0,907 · 22,598 × 0,907 | 2 | — |
| salon | 24,159 × 2,924 × 4,017 | 0,896 | 3,102 × 2,679 · 21,057 × 2,679 | 1,559 × 0,907 · 22,598 × 0,907 | 2 | — |
| cafeteria | 24,159 × 2,924 × 4,017 | 0,896 | 3,102 × 2,679 · 21,057 × 2,679 | 1,559 × 0,907 · 22,598 × 0,907 | 2 | — |
| preferente | 24,159 × 2,924 × 4,017 | 0,896 | 3,102 × 2,679 · 21,057 × 2,679 | 1,559 × 0,907 · 22,598 × 0,907 | 2 | — |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud total | 202 | 202 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Frecciarossa_1000) |
| anchura de caja | 2,924 | 2,924 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Frecciarossa_1000) |
| altura fija sobre el carril | 4,08 | 4,08 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Frecciarossa_1000) |

### Malstom de dos pisos · OuiOui

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. La longitud de cada vehículo incluye el medio hueco de su acoplamiento. Los dos bogies extremos y los siete compartidos pertenecen a los ocho remolques. Diseño de cafetería inspirado en las fotografías de los coches bar.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 21,883 × 2,904 × 4,01 | 0,92 | 5,464 × 3 · 18,842 × 3 | — | 2 | 7,46 |
| extremo | 21,311 × 2,904 × 4,32 | 0,92 | 3,137 × 3 | 3,815 × 0,903 | 28 | — |
| remolque | 18,166 × 2,904 × 4,32 | 0,92 | — | 2,998 × 0,903 | 28 | — |
| cafeteria | 18,166 × 2,904 × 4,32 | 0,92 | — | 2,998 × 0,903 | 28 | — |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud total | 200,19 | 200,19 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/TGV_Duplex) |
| ancho de cabeza tractora | 2,904 | 2,904 | 0 | [en.wikipedia.org](https://en.wikipedia.org/wiki/TGV_2N2) |
| paso de cabeza tractora | 22,15 | 22,15 | 0 | [en.wikipedia.org](https://en.wikipedia.org/wiki/TGV_2N2) |
| paso de coche extremo | 21,845 | 21,845 | 0 | [en.wikipedia.org](https://en.wikipedia.org/wiki/TGV_2N2) |
| paso de coche intermedio | 18,7 | 18,7 | 0 | [en.wikipedia.org](https://en.wikipedia.org/wiki/TGV_2N2) |
| ancho de remolque | 2,904 | 2,904 | 0 | [en.wikipedia.org](https://en.wikipedia.org/wiki/TGV_2N2) |
| altura de caja de los coches de dos pisos | 4,32 | 4,32 | 0 | [en.wikipedia.org](https://en.wikipedia.org/wiki/TGV_2N2) |

### Serie 465 · Civia

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. La pieza de acceso central y su rampa representan la zona para viajeros con movilidad reducida. Bogies compartidos y equipos de cubierta. Los remates de ventilación completan la altura fija indicada.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 22,15 × 2,94 × 3,817 | 0,842 | 3,63 × 2,475 | 6,852 × 1,3 · 18,765 × 1,3 | 8 | 3,28 |
| accesible | 17,25 × 2,94 × 3,817 | 0,842 | — | 3,398 × 1,3 · 13,852 × 1,3 | 6 | — |
| remolque | 17,25 × 2,94 × 3,817 | 0,842 | — | 3,398 × 1,3 · 13,852 × 1,3 | 6 | — |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud total | 98,05 | 98,05 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Civia) |
| anchura de caja | 2,94 | 2,94 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Civia) |
| altura fija sobre el carril | 4,265 | 4,265 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Civia) |
| paso libre de puerta | 1,3 | 1,3 | 0 | [www.renfe.com](https://www.renfe.com/es/es/cercanias/cercanias-madrid/rodajes/unidad-465) |

### Serie 592 · Camello

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. La subserie 592.0 tiene el testero original de tres lunas y dos acondicionadores de techo por coche.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 23,271 × 2,86 × 3,693 | 0,864 | 3,192 × 2,46 · 20,239 × 2,46 | 7,418 × 0,817 · 17,929 × 0,817 | 24 | 2,139 |
| remolque | 22,584 × 2,86 × 3,693 | 0,864 | 2,965 × 2,46 · 19,552 × 2,46 | 5,211 × 0,817 · 17,373 × 0,817 | 24 | — |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud total | 70,214 | 70,214 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_592_de_Renfe) |
| anchura de caja | 2,86 | 2,86 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_592_de_Renfe) |
| altura fija sobre el carril | 3,965 | 3,965 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_592_de_Renfe) |

### Serie 599 · Media Distancia

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. La pieza de acceso central y su rampa representan la zona para viajeros con movilidad reducida. La anchura y la altura del 599 se estiman a partir de las fotografías.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 25,544 × 2,94 × 3,914 | 0,876 | 4,638 × 2,475 · 22,25 × 2,475 | 9,325 × 1,027 | 6 | 4,01 |
| accesible | 23,572 × 2,94 × 3,914 | 0,876 | 3,294 × 2,475 · 20,278 × 2,475 | 11,786 × 1,027 | 4 | — |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud total | 75,93 | 75,93 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_599_de_Renfe) |

### Serie 100 · AVE

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. La longitud de cada vehículo incluye el medio hueco de su acoplamiento. Los dos bogies extremos y los siete compartidos pertenecen a los ocho remolques. Diseño de cafetería inspirado en las fotografías de los coches bar.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 21,863 × 2,814 × 4,01 | 0,92 | 5,464 × 3 · 18,822 × 3 | — | 2 | 6,963 |
| extremo | 21,311 × 2,904 × 3,873 | 0,92 | 3,137 × 3 | 3,731 × 0,868 | 18 | — |
| remolque | 18,166 × 2,904 × 3,873 | 0,92 | — | 2,408 × 0,868 | 16 | — |
| cafeteria | 18,166 × 2,904 × 3,873 | 0,92 | — | 2,408 × 0,868 | 20 | — |
| preferente | 18,166 × 2,904 × 3,873 | 0,92 | — | 2,408 × 0,868 | 16 | — |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud total | 200,15 | 200,15 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_100_de_Renfe) |
| ancho de cabeza tractora | 2,814 | 2,814 | 0 | [en.wikipedia.org](https://en.wikipedia.org/wiki/Renfe_Class_100) |
| paso de cabeza tractora | 22,13 | 22,13 | 0 | [en.wikipedia.org](https://en.wikipedia.org/wiki/Renfe_Class_100) |
| paso de coche extremo | 21,845 | 21,845 | 0 | [en.wikipedia.org](https://en.wikipedia.org/wiki/Renfe_Class_100) |
| paso de coche intermedio | 18,7 | 18,7 | 0 | [en.wikipedia.org](https://en.wikipedia.org/wiki/Renfe_Class_100) |
| ancho de remolque | 2,904 | 2,904 | 0 | [en.wikipedia.org](https://en.wikipedia.org/wiki/Renfe_Class_100) |
| empate de bogie | 3 | 3 | 0 | [en.wikipedia.org](https://en.wikipedia.org/wiki/Renfe_Class_100) |

### Serie 103 · Velaro E

Dimensiones nominales y perfil ajustado a fotografías. Las cotas del interior y de las puertas son estimaciones visuales. La posición del pantógrafo sigue el hilo virtual de las estaciones a 5,28 m.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 25,585 × 2,95 × 3,89 | 0,92 | 4,76 × 2,5 · 22,135 × 2,5 | 8,51 × 1,1 | 4 | 8,3 |
| remolque | 24,275 × 2,95 × 3,89 | 0,92 | 3,45 × 2,5 · 20,825 × 2,5 | 0,92 × 1,1 · 23,355 × 1,1 | 2 | — |
| panto | 24,275 × 2,95 × 3,89 | 0,92 | 3,45 × 2,5 · 20,825 × 2,5 | 0,92 × 1,1 · 23,355 × 1,1 | 2 | — |
| cola | 25,585 × 2,95 × 3,89 | 0,92 | 4,76 × 2,5 · 22,135 × 2,5 | 8,51 × 1,1 | 4 | 8,3 |
| primera | 24,275 × 2,95 × 3,89 | 0,92 | 3,45 × 2,5 · 20,825 × 2,5 | 0,92 × 1,1 · 23,355 × 1,1 | 2 | — |
| panto-preferente | 24,275 × 2,95 × 3,89 | 0,92 | 3,45 × 2,5 · 20,825 × 2,5 | 0,92 × 1,1 · 23,355 × 1,1 | 2 | — |
| cafeteria | 24,275 × 2,95 × 3,89 | 0,92 | 3,45 × 2,5 · 20,825 × 2,5 | 0,92 × 1,1 · 23,355 × 1,1 | 2 | — |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud total | 200,32 | 200,32 | 0 | ficha Siemens (incluye enganches) |
| anchura | 2,95 | 2,95 | 0 | ficha Siemens |
| altura | 3,89 | 3,89 | 0 | ficha Siemens |
| empate del bogie | 2,5 | 2,5 | 0 | ficha Siemens |
| diámetro de rueda | 0,92 | 0,92 | 0 | ficha Siemens |

### Serie 104 · Avant

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. La altura del equipo fijo se modela con carenas, ventilación y cubierta. Los dos bogies de cada coche comparten geometría, sin distinguir ejes motores y portadores.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 27,158 × 2,92 × 4,101 | 0,896 | 5,447 × 2,679 · 24,056 × 2,679 | 8,527 × 0,907 · 25,461 × 0,907 | 22 | 6,552 |
| panto | 25,603 × 2,92 × 4,101 | 0,896 | 3,102 × 2,679 · 22,501 × 2,679 | 1,559 × 0,907 · 24,042 × 0,907 | 24 | — |
| cola | 27,158 × 2,92 × 4,101 | 0,896 | 5,447 × 2,679 · 24,056 × 2,679 | 8,527 × 0,907 · 25,461 × 0,907 | 22 | 6,552 |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud total | 107,1 | 107,1 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_104_de_Renfe) |
| anchura de caja | 2,92 | 2,92 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_104_de_Renfe) |
| altura fija sobre el carril | 4,2 | 4,2 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_104_de_Renfe) |

### Serie 106 · Talgo Avril

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. Las ramas de ancho fijo y variable comparten la carrocería. Se adapta el rodaje al carril.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 20,86 × 3 × 3,88 | 0,88 / 0,96 | 4,93 × 2,68 · 18,01 × 2,68 | — | 2 | 6,88 |
| extremo | 13,71 × 3,2 × 3,33 | 0,88 | — | 1,357 × 0,962 | 2 | — |
| remolque | 12,72 × 3,2 × 3,33 | 0,88 | — | 1,357 × 0,962 | 2 | — |
| cafeteria | 12,72 × 3,2 × 3,33 | 0,88 | — | 1,357 × 0,962 | 2 | — |
| remolque-avlo | 12,72 × 3,2 × 3,33 | 0,88 | — | 1,357 × 0,962 | 2 | — |
| remolque-variable | 12,72 × 3,2 × 3,33 | 0,88 | — | 1,357 × 0,962 | 2 | — |
| remolque-snack | 12,72 × 3,2 × 3,33 | 0,88 | — | 1,357 × 0,962 | 2 | — |
| extremo-avlo | 13,71 × 3,2 × 3,33 | 0,88 | — | 1,357 × 0,962 | 2 | — |
| extremo-variable | 13,71 × 3,2 × 3,33 | 0,88 | — | 1,357 × 0,962 | 2 | — |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud total | 201,8 | 201,8 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Talgo_AVRIL) |
| altura del remolque | 3,33 | 3,33 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Talgo_AVRIL) |
| anchura del remolque | 3,2 | 3,2 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Talgo_AVRIL) |

### Serie 112 · Talgo 350

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. Las tripletas de clase preferente se representan en los dos extremos de la rama de viajeros.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 20,25 × 2,942 × 4 | 0,88 / 0,96 | 6,12 × 2,68 · 17,4 × 2,68 | — | 2 | 7,7 |
| extremo | 13,542 × 2,942 × 3,365 | 0,88 | — | 1,428 × 0,839 | 2 | — |
| remolque | 12,72 × 2,942 × 3,365 | 0,88 | — | 1,428 × 0,839 | 2 | — |
| cafeteria | 12,72 × 2,942 × 3,365 | 0,88 | — | 1,428 × 0,839 | 2 | — |
| preferente | 12,72 × 2,942 × 3,365 | 0,88 | — | 1,428 × 0,839 | 2 | — |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud total | 200,244 | 200,244 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_112_de_Renfe) |
| anchura de caja | 2,942 | 2,942 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_112_de_Renfe) |
| altura de caja | 4 | 4 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_112_de_Renfe) |
| altura del remolque | 3,365 | 3,365 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_112_de_Renfe) |

### Serie 114 · Avant

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. La altura del equipo fijo se modela con carenas, ventilación y cubierta. Los dos bogies de cada coche comparten geometría, sin distinguir ejes motores y portadores.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 27,455 × 2,92 × 4,036 | 0,896 | 5,901 × 2,679 · 24,353 × 2,679 | 7,236 × 0,907 · 25,758 × 0,907 | 22 | 7,21 |
| panto | 25,706 × 2,92 × 4,036 | 0,896 | 3,102 × 2,679 · 22,604 × 2,679 | 1,559 × 0,907 · 24,145 × 0,907 | 24 | — |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud total | 107,9 | 107,9 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_114_de_Renfe) |
| anchura de caja | 2,92 | 2,92 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_114_de_Renfe) |
| altura fija sobre el carril | 4,123 | 4,123 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_114_de_Renfe) |

### Serie 120 · CAF

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. La altura del equipo fijo se modela con carenas, ventilación y cubierta. Los dos bogies de cada coche comparten geometría, sin distinguir ejes motores y portadores.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 27,282 × 2,92 × 4,101 | 0,914 | 4,536 × 2,679 · 24,18 × 2,679 | 9,151 × 0,907 | 6 | 5,827 |
| panto | 25,409 × 2,92 × 4,101 | 0,914 | 3,102 × 2,679 · 22,307 × 2,679 | 3,207 × 0,907 · 22,202 × 0,907 | 6 | — |
| cola | 27,282 × 2,92 × 4,101 | 0,914 | 4,536 × 2,679 · 24,18 × 2,679 | 9,151 × 0,907 | 6 | 5,827 |
| primera | 25,409 × 2,92 × 4,101 | 0,914 | 3,102 × 2,679 · 22,307 × 2,679 | 3,207 × 0,907 · 22,202 × 0,907 | 6 | — |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud total | 106,96 | 106,96 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_120_de_Renfe) |
| anchura de caja | 2,92 | 2,92 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_120_de_Renfe) |
| altura fija sobre el carril | 4,23 | 4,23 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_120_de_Renfe) |

### Serie 130 · Talgo 250

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. Las tripletas de clase preferente se representan en los dos extremos de la rama de viajeros.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 17,174 × 2,96 × 4,03 | 0,88 / 0,96 | 4,51 × 2,68 · 14,324 × 2,68 | — | 2 | 5,77 |
| extremo | 13,066 × 2,942 × 3,365 | 0,88 | — | 1,428 × 0,839 | 2 | — |
| remolque | 12,72 × 2,942 × 3,365 | 0,88 | — | 1,428 × 0,839 | 2 | — |
| cafeteria | 12,72 × 2,942 × 3,365 | 0,88 | — | 1,428 × 0,839 | 2 | — |
| preferente | 12,72 × 2,942 × 3,365 | 0,88 | — | 1,428 × 0,839 | 2 | — |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud total | 180 | 180 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_130_de_Renfe) |
| anchura de caja | 2,96 | 2,96 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_130_de_Renfe) |
| altura de caja | 4,03 | 4,03 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_130_de_Renfe) |
| altura del remolque | 3,365 | 3,365 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_130_de_Renfe) |

### Serie 2400 · Apolo

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. La rama de tres coches representa el Apolo. Al pedir dos coches se monta el Miniapolo de 34,300 m.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 16,913 × 2,55 × 3,6 | 0,738 | 2,768 × 2,044 · 14,584 × 2,044 | 4,066 × 0,942 | 6 | 1,874 |
| remolque | 16,472 × 2,55 × 3,6 | 0,738 | 2,362 × 2,044 · 14,143 × 2,044 | 2,361 × 0,942 | 4 | — |
| cola | 16,913 × 2,55 × 3,6 | 0,738 | 2,768 × 2,044 · 14,584 × 2,044 | 4,066 × 0,942 | 6 | 1,874 |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud total | 51,246 | 51,246 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_2400_de_Renfe) |
| anchura de caja | 2,55 | 2,55 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_2400_de_Renfe) |
| altura de caja | 3,6 | 3,6 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_2400_de_Renfe) |

### Serie 253 · TRAXX F140 DC con portacontenedores

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. La rama de ejemplo tiene doce plataformas portacontenedores de 60 pies y 19,74 metros entre topes. Es una interpretación visual de una Sgnss de dos bogies con capacidad de tres TEU. El número de plataformas y el grado de carga varían en la simulación. La pintura de 2027 de Mercancías es una propuesta para el juego.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 18,9 × 2,977 × 4,225 | 1,25 | 4,25 × 2,6 · 14,65 × 2,6 | — | 4 | 3,606 |
| plataforma | 19,74 × 2,74 × 3,746 | 0,92 | 2,77 × 1,8 · 16,97 × 1,8 | — | 0 | — |
| triple | 19,74 × 2,74 × 3,746 | 0,92 | 2,77 × 1,8 · 16,97 × 1,8 | — | 0 | — |
| frigo | 19,74 × 2,74 × 3,746 | 0,92 | 2,77 × 1,8 · 16,97 × 1,8 | — | 0 | — |
| azul | 19,74 × 2,74 × 3,746 | 0,92 | 2,77 × 1,8 · 16,97 × 1,8 | — | 0 | — |
| cola | 19,74 × 2,74 × 3,746 | 0,92 | 2,77 × 1,8 · 16,97 × 1,8 | — | 0 | — |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud de la locomotora | 18,9 | 18,9 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_253_de_Renfe) |
| anchura de la locomotora | 2,977 | 2,977 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_253_de_Renfe) |
| altura de la locomotora | 4,225 | 4,225 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_253_de_Renfe) |

### Serie 2700 · Vía métrica

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. La distribución de las 90 plazas y la rampa de acceso se interpretan a partir de las vistas públicas.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 17,263 × 2,55 × 3,74 | 0,738 | 2,768 × 2,044 · 14,934 × 2,044 | 5,156 × 0,987 | 6 | 3,441 |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud total | 35 | 35 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_2700_de_Renfe) |
| anchura de caja | 2,55 | 2,55 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_2700_de_Renfe) |
| altura de caja | 3,74 | 3,74 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_2700_de_Renfe) |

### Serie 333.3 · Prima diésel con portacontenedores

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. Se representa la 333.3 reconstruida por Alstom, de mercancías y dos bogies de tres ejes motores. Los valores del motor corresponden a su potencia bruta. La rama de ejemplo tiene doce plataformas portacontenedores de 60 pies y 19,74 metros entre topes. Es una interpretación visual de una Sgnss de dos bogies con capacidad de tres TEU. El número de plataformas y el grado de carga varían en la simulación. La pintura de 2027 de Mercancías es una propuesta para el juego.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 22,33 × 3,16 × 4,167 | 1,016 | 4,604 × 3,82 · 17,726 × 3,82 | — | 4 | 3,676 |
| plataforma | 19,74 × 2,74 × 3,746 | 0,92 | 2,77 × 1,8 · 16,97 × 1,8 | — | 0 | — |
| triple | 19,74 × 2,74 × 3,746 | 0,92 | 2,77 × 1,8 · 16,97 × 1,8 | — | 0 | — |
| frigo | 19,74 × 2,74 × 3,746 | 0,92 | 2,77 × 1,8 · 16,97 × 1,8 | — | 0 | — |
| azul | 19,74 × 2,74 × 3,746 | 0,92 | 2,77 × 1,8 · 16,97 × 1,8 | — | 0 | — |
| cola | 19,74 × 2,74 × 3,746 | 0,92 | 2,77 × 1,8 · 16,97 × 1,8 | — | 0 | — |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud de la locomotora | 22,33 | 22,33 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_333_de_Renfe) |
| anchura de la locomotora | 3,16 | 3,16 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_333_de_Renfe) |
| altura sobre la vía | 4,307 | 4,307 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_333_de_Renfe) |

### Serie 334 · Locomotora diésel y Talgo

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. La rama de 13 remolques es una composición de ejemplo para 290 plazas con dos furgones y cafetería. Se toman las cotas del Euro 3000 de viajeros. Ancho de caja y altura de la locomotora estimados.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 21,5 × 2,97 × 4,236 | 0,965 | 3,831 × 2,737 · 17,669 × 2,737 | — | 4 | 3,722 |
| furgon | 11,77 × 2,942 × 3,365 | 0,88 | — | — | 2 | 2,211 |
| remolque | 12,7 × 2,942 × 3,365 | 0,88 | — | 1,428 × 0,839 | 2 | — |
| preferente | 12,7 × 2,942 × 3,365 | 0,88 | — | 1,428 × 0,839 | 2 | — |
| cafeteria | 12,7 × 2,942 × 3,365 | 0,88 | — | 1,428 × 0,839 | 2 | — |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud de la locomotora | 21,5 | 21,5 | 0 | [en.wikipedia.org](https://en.wikipedia.org/wiki/Stadler_Euro) |
| diámetro de rueda | 0,965 | 0,965 | 0 | [en.wikipedia.org](https://en.wikipedia.org/wiki/Stadler_Euro) |

### Serie 3600 · Eléctrica de vía métrica

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. Un pantógrafo y un bogie motor por coche. Las dimensiones de la serie 3600 son estimadas.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 17,163 × 2,54 × 3,615 | 0,738 | 2,768 × 2,044 · 14,834 × 2,044 | 4,437 × 1,005 · 15,851 × 1,005 | 6 | 2,917 |
| cola | 17,163 × 2,54 × 3,615 | 0,738 | 2,768 × 2,044 · 14,834 × 2,044 | 4,437 × 1,005 · 15,851 × 1,005 | 6 | 2,917 |

No hay cotas exteriores contrastadas para este modelo.

### Serie 440R · Regional

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. Versión posterior a la reforma de la serie original, sin puerta de intercomunicación en el frontal.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 26,497 × 2,9 × 3,916 | 0,894 | 3,558 × 2,531 · 23,555 × 2,531 | 6,311 × 1,304 · 20,39 × 1,304 | 8 | 2,273 |
| remolque | 26,17 × 2,9 × 3,916 | 0,894 | 2,943 × 2,531 · 23,228 × 2,531 | 6,071 × 1,304 · 20,099 × 1,304 | 6 | — |
| cola | 26,497 × 2,9 × 3,916 | 0,894 | 3,558 × 2,531 · 23,555 × 2,531 | 6,311 × 1,304 · 20,39 × 1,304 | 8 | 2,273 |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud total | 80,164 | 80,164 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_440_de_Renfe) |
| anchura de caja | 2,9 | 2,9 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_440_de_Renfe) |
| altura fija sobre el carril | 4,26 | 4,26 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_440_de_Renfe) |

### Serie 446 · Cercanías

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. Captación mediante dos pantógrafos situados en la cubierta del remolque central.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 25,476 × 2,94 × 3,916 | 0,894 | 3,558 × 2,531 · 22,534 × 2,531 | 5,657 × 1,3 · 13,349 × 1,3 · 21,239 × 1,3 | 10 | 2,473 |
| remolque | 24,041 × 2,94 × 3,916 | 0,894 | 2,943 × 2,531 · 21,099 × 2,531 | 4,257 × 1,3 · 12,021 × 1,3 · 19,784 × 1,3 | 8 | — |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud total | 75,993 | 75,993 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_446_de_Renfe) |
| anchura de caja | 2,94 | 2,94 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_446_de_Renfe) |
| altura fija sobre el carril | 4,185 | 4,185 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_446_de_Renfe) |
| paso libre | 1,3 | 1,3 | 0 | [www.renfe.com](https://www.renfe.com/es/es/cercanias/cercanias-madrid/rodajes/unidad-446) |

### Serie 449 · Media Distancia

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. La pieza de acceso central y su rampa representan la zona para viajeros con movilidad reducida. Bogies compartidos y equipos de cubierta. Los remates de ventilación completan la altura fija indicada.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 22,155 × 2,94 × 3,914 | 0,842 | 4,302 × 2,475 | 10,963 × 1,051 | 6 | 3,53 |
| accesible | 17,25 × 2,94 × 3,914 | 0,842 | — | 8,625 × 1,051 | 4 | — |
| remolque | 17,25 × 2,94 × 3,914 | 0,842 | — | 8,625 × 1,051 | 4 | — |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud total | 98,06 | 98,06 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_449_de_Renfe) |
| anchura de caja | 2,94 | 2,94 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_449_de_Renfe) |
| altura fija sobre el carril | 4,265 | 4,265 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_449_de_Renfe) |

### Serie 450 · Dos pisos

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. Para las plazas se toma el reparto por pisos de la sección Equipos de la ficha del operador, 76+52 en la motriz y 96+92 en el remolque. La sección Prestaciones menciona otra configuración.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 26,836 × 2,919 × 4,3 | 0,894 | 3,558 × 2,531 · 23,894 × 2,531 | 6,362 × 1,3 · 23,58 × 1,3 | 8 | 2,608 |
| remolque | 25,807 × 2,919 × 4,3 | 0,894 | 2,943 × 2,531 · 22,865 × 2,531 | 3,018 × 1,8 · 22,789 × 1,8 | 4 | — |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud total | 159,4 | 159,4 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_450_de_Renfe) |
| anchura de caja | 2,92 | 2,919 | -0,001 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_450_de_Renfe) |
| altura de caja | 4,3 | 4,3 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_450_de_Renfe) |
| paso libre de la motriz | 1,3 | 1,3 | 0 | [www.renfe.com](https://www.renfe.com/es/es/cercanias/cercanias-madrid/rodajes/unidad-450) |
| paso libre del remolque | 1,8 | 1,8 | 0 | [www.renfe.com](https://www.renfe.com/es/es/cercanias/cercanias-madrid/rodajes/unidad-450) |
| altura de los dos salones | 1,905 | 1,905 | 0 | [www.renfe.com](https://www.renfe.com/es/es/cercanias/cercanias-madrid/rodajes/unidad-450) |

### Serie 452 · Gran capacidad

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. El reparto de los dos coches de dos pisos, anchura, altura y 250 plazas sentadas son hipótesis visuales. Alstom anuncia más de 900 plazas totales y doce puertas por costado.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 18,513 × 2,953 × 4,088 | 0,838 | 4,568 × 2,417 | 7,789 × 1,462 · 16,072 × 1,462 | 8 | 4,898 |
| doble | 18,136 × 2,919 × 4,3 | 0,838 | — | 2,592 × 1,462 · 15,544 × 1,462 | 4 | — |
| central | 12,251 × 2,953 × 4,088 | 0,838 | — | 2,568 × 1,462 · 9,683 × 1,462 | 6 | — |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud total | 100 | 100 | 0 | [www.alstom.com](https://www.alstom.com/es/press-releases-news/2021/3/alstom-fabricara-152-trenes-de-cercanias-xtrapolis-de-gran-capacidad) |

### Serie 594 · Tren Regional Diésel

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. Testero de fibra posterior a la reforma de 2007-2008.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 23,402 × 2,937 × 3,888 | 0,85 | 3,192 × 2,51 · 20,37 × 2,51 | 13,756 × 1,306 | 4 | 2,649 |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud total | 47,348 | 47,348 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_594_de_Renfe) |
| anchura de caja | 2,937 | 2,937 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_594_de_Renfe) |
| altura de caja | 3,888 | 3,888 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_594_de_Renfe) |

### Serie 730 · Talgo 250 Dual

El reparto de longitudes entre cajas, la posición de las ventanas y ejes, los perfiles de cabina, el equipo eléctrico y los interiores son aproximaciones visuales. Los huecos se incluyen en la longitud total. Dos coches extremos técnicos con generador y bogie convencional y nueve remolques.

| Caja | L × A × H | Ø rueda | Bogie × empate | Puerta × ancho | Huecos | Morro |
| --- | --- | --- | --- | --- | --- | --- |
| cabeza | 17,174 × 2,96 × 4,03 | 0,96 | 4,51 × 2,68 · 14,324 × 2,68 | — | 2 | 5,77 |
| cet | 16,066 × 2,957 × 3,82 | 0,88 / 0,96 | 2,694 × 2,68 | — | 0 | — |
| remolque | 12,72 × 2,942 × 3,365 | 0,88 | — | 1,428 × 0,839 | 2 | — |
| cafeteria | 12,72 × 2,942 × 3,365 | 0,88 | — | 1,428 × 0,839 | 2 | — |
| preferente | 12,72 × 2,942 × 3,365 | 0,88 | — | 1,428 × 0,839 | 2 | — |

| Cota contrastada | Referencia | Modelo | Diferencia | Fuente |
| --- | --- | --- | --- | --- |
| longitud total | 186 | 186 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_730_de_Renfe) |
| anchura de caja | 2,96 | 2,96 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_730_de_Renfe) |
| altura de caja | 4,03 | 4,03 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_730_de_Renfe) |
| anchura del remolque | 2,942 | 2,942 | 0 | [es.wikipedia.org](https://es.wikipedia.org/wiki/Serie_730_de_Renfe) |
