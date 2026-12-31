# Plazas y ocupación en Iberia Ferroviaria

La capacidad de un convoy cambia con el lote, las reformas del interior y la densidad de viajeros de pie. El juego asigna una composición de referencia a cada serie.

| Serie | Asientos | De pie | Total | Configuración |
|---|---:|---:|---:|---|
| Civia 465 | 277 | 720 | 997 | Cinco coches. Se toma la opción de cuatro viajeros por metro cuadrado. [Ficha del operador](https://www.renfe.com/es/es/cercanias/cercanias-madrid/rodajes/unidad-465). |
| 446 | 240 | 519 | 759 | Tres coches. El [operador](https://www.renfe.com/es/es/cercanias/cercanias-madrid/rodajes/unidad-446) indica más de 700 plazas y varias distribuciones. Se adopta el reparto de la [ficha de la serie](https://es.wikipedia.org/wiki/Serie_446_de_Renfe). |
| 450 | 1.008 | 836 | 1.844 | Seis coches de dos pisos. El [operador](https://www.renfe.com/es/es/cercanias/cercanias-madrid/rodajes/unidad-450) da 128 asientos por motriz y 188 por remolque. Se calculan dos motrices y cuatro remolques. El total sigue la [ficha de la serie](https://es.wikipedia.org/wiki/Serie_450_de_Renfe). |
| 452 | 250 | 677 | 927 | Configuración prevista para la simulación. [Alstom](https://www.alstom.com/es/press-releases-news/2021/3/alstom-fabricara-152-trenes-de-cercanias-xtrapolis-de-gran-capacidad) confirma más de 900 viajeros y 100 m. El reparto de la [fuente secundaria](https://es.wikipedia.org/wiki/Serie_452_de_Renfe) es orientativo. |
| 2400 | 101 | 249 | 350 | Apolo de tres coches tras la reforma. [Ficha de la serie](https://es.wikipedia.org/wiki/Serie_2400_de_Renfe). |
| 2700 | 90 | 0 | 90 | Dos coches. La [ficha de la serie](https://es.wikipedia.org/wiki/Serie_2700_de_Renfe) da 90 plazas y el reparto de asientos es ambiguo. En el juego se utilizan como plazas reservables. |
| 3600 | 99 | 145 | 244 | Unidad eléctrica de dos coches. [Ficha de la serie](https://es.wikipedia.org/wiki/Serie_3600_de_Renfe). |

Los trenes de media y larga distancia operan con plaza sentada. Los importes de compra y alquiler, la fecha de entrega y el consumo dependen del equilibrio del juego.

## Cómo se obtiene la ocupación

La partida calcula la demanda para cada par de estaciones y descuenta las personas sin plaza en el tramo más cargado. Cada viajero ocupa una plaza en los tramos entre su origen y su destino. Los billetes vendidos a lo largo de un viaje pueden superar las plazas que hay a bordo si los viajeros se relevan.

Para cada circulación se aplica la variación de demanda según hora, día, temporada y semilla de la partida. Se redondea una vez por tramo y se limita al aforo. El diagrama de la línea usa la media diaria. La ficha de viaje, la estación y el visor del tren comparten el dato de la circulación en ese tramo.

En los servicios de referencia, el horario publicado solo permite conocer las paradas y horas. Cualquier pasaje visible en estos trenes es una ambientación.
