# Cartografía, obra civil y relieve de Iberia Ferroviaria

Los datos se muestran a escala de simulación. Los trazados y presupuestos son estimaciones para el juego. Los resultados no constituyen levantamientos de campo ni proyectos de ingeniería.

## Procedencia

- **Elevación en España**. Obra derivada de MDT02 del [Plan Nacional de Ortofotografía Aérea, PNOA-LiDAR](https://servicios.idee.es/wcs-inspire/mdt?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCapabilities) © Instituto Geográfico Nacional y comunidades autónomas, [CC BY 4.0, Sistema Cartográfico Nacional](https://www.scne.es/productos.html). Cobertura de partida `Elevacion4258_2`. La malla de origen es de 2 m. Los atlas nacionales se generan remuestreando el servicio WCS a 512 × 512 por tesela de nivel 8, con un paso en el suelo de unos 230 m en Madrid, y cuantizando las cotas a 4 m. El archivo de vista previa usa uno de cada cuatro puntos en cada dirección. Hay atlas para la Península y Baleares y para Canarias.
- **Color del terreno**. Derivado de [WMTS PNOA máxima actualidad](https://www.ign.es/wmts/pnoa-ma?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetCapabilities), CC BY 4.0, scne.es. En el nivel 8 el servicio proporciona imágenes Sentinel-2 del programa Copernicus. Se combinan con sombreado multiescala, tintas hipsométricas, una máscara urbana y batimetría. Las marcas de agua, fechas y resoluciones aplicables a las ortofotos de detalle se describen en las capacidades del servicio.
- **Terreno complementario y mar**. [Mapzen Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md), AWS Open Data. Incluye datos de elevación SRTM de NASA, EU-DEM de la Agencia Europea de Medio Ambiente, GMTED2010 y ETOPO1 según área y resolución. Conserva información fuera de las coberturas del IGN.
- **Costa, ríos, lagos, divisiones administrativas y áreas urbanizadas**. [Natural Earth](https://www.naturalearthdata.com/), escala 1:10 millones, dominio público. Estas máscaras tienen menor precisión que las cotas locales y pueden omitir ríos menores.
- **Geometría ferroviaria**. © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Fuentes, licencias y simplificaciones en `proyecto/SOURCES-CARTOGRAFIA.json`, `proyecto/LICENSE-GEODATA.txt` y `proyecto/LICENSE-OSM.txt`.

## Reproducción del atlas

Desde `proyecto/`, con Node 22+, sharp, las herramientas de GDAL, Python 3, NumPy y SciPy instalados, elige una carpeta de caché fuera del repositorio y ejecuta estos comandos. La generación es independiente del inicio del juego y del montaje web. Los proveedores pueden actualizar sus mosaicos.

```sh
python tools/red/relieve.py /ruta/cache
node tools/red/material.mjs /ruta/cache
```

El juego usa las coordenadas geográficas de las estaciones y la proyección Web Mercator para su representación. Las distancias viajeras se calculan sobre la esfera y las de proyecto por secciones sobre el terreno. El relieve vertical está exagerado en las vistas de conjunto para que se lean las sierras.

## Alternativas, altura y población

- El [nomenclátor de núcleos del IGN](https://api-features.ign.es/collections/nuc?f=json) aporta coordenadas, cota y habitantes de 37.497 núcleos definidos por el INE. Obra derivada de IGR Poblaciones, © IGN, CC BY 4.0. El recuento en un corredor excluye los dos entornos terminales, agrega una vez cada núcleo y representa habitantes próximos, no una previsión de billetes. Se reproduce con `python tools/red/poblaciones.py /ruta/cache`.
- El editor explora secciones transversales mediante programación dinámica. Considera el rumbo de entrada a cada celda, desvío, relieve, suelo urbano y agua. Los cuatro criterios cambian esos pesos. Se aplican curvas B-spline, una relajación de curvatura y una comprobación final del radio. Los puntos manuales guían el corredor y las dos cabeceras quedan fijas. Los extremos toman como referencia la orientación de los primeros 410 m de las vías conectadas. En terrenos llanos o cuando varios itinerarios confluyen sobre la misma celda se comparan arcos a ambos lados de la planta, con un control adicional del radio.
- La rasante usa otra optimización por posición y altura con las pendientes limitadas por el proyecto. El tipo de obra se estima en función de la diferencia entre terreno y rasante. Las transiciones verticales se suavizan. En zonas urbanas continuas de al menos 1,55 km el cálculo penaliza la ocupación de superficie e incluye protección de edificios y servicios en el coste del túnel. Es una regla de juego. El atlas delimita zonas urbanas aproximadas y carece de datos sobre la cimentación de cada manzana. La unidad de presupuesto es el millón de euros, a precios ficticios. La probabilidad de desvío depende de roca, agua, cimentaciones, urbanización, suministros y pruebas. Los parámetros no son tasas de siniestro observadas.
- La malla nacional permite el cálculo inmediato. Con conexión, se recortan ventanas del [WCS MDT02](https://servicios.idee.es/wcs-inspire/mdt?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCapabilities) alrededor del corredor y se solicitan teselas a paso nativo de 2 m en lugares críticos. El resto de la banda se muestrea con paso variable según extensión. La opción de perfil detallado consulta además [el proceso elevationProfile](https://api-processes.idee.es/processes/elevationProfile) sobre MDT05 en intervalos nominales de 5 m a lo largo del eje. La opción «LiDAR a 2 m» recorre la alternativa elegida con recortes del MDT02 de hasta 1.024 × 1.024 celdas, 6 m de margen y un máximo de dos consultas simultáneas. Muestra el tamaño estimado antes de empezar. Ambos modos conservan el eje horizontal y las otras tres alternativas. Al repetir un estudio se puede cancelar y conservar el anterior. El cálculo vertical remuestrea el perfil y recalcula las obras y su presupuesto. El visor muestra la resolución de origen, el paso tratado y la cobertura disponible. Ninguna descarga de puntos LiDAR brutos es necesaria.
- Las consultas se realizan solo al estudiar una obra o inspeccionar el mapa en detalle. Se envían las coordenadas del ámbito al servicio público del IGN. Los datos de la partida no se envían. Si falla el servicio o se selecciona el modo local, se usa el atlas integrado. Las áreas externas a España se apoyan en el modelo complementario.

## Cartografía de las circulaciones

El [horario GTFS de Renfe](https://data.renfe.com/) reúne los 27 días consecutivos del 29 de diciembre de 2026 al 24 de enero de 2027, ambos incluidos. Contiene 155.498 servicios con 1.503 paradas distintas en el catálogo. Las 154.784 circulaciones por ferrocarril se reparten entre 116.518 de Cercanías y 38.266 de alta velocidad, media y larga distancia. Las otras 714 están marcadas como autobús de sustitución. Son consultables en la tabla. El mapa y los transbordos ferroviarios las excluyen. La exportación conserva las horas de llegada, salida, restricciones de subida y bajada y servicios posteriores a medianoche. Las fuentes y sus huellas están registradas en `calendario.bin`. El recuento incluye las circulaciones de las publicaciones originales, incluidas las que aparecen como combinaciones comerciales en el horario.

El juego busca primero la fecha publicada exacta. Para campañas de otros años emplea el mismo día semanal de la semana del 11 al 17 de enero de 2027. El 31 de diciembre y los días 1, 5 y 6 de enero se emparejan por día y mes. El 25 y 26 de enero de 2027 solo cuentan con tres servicios diarios en el lote de media y larga distancia y se omiten. Las posiciones se calculan con las horas de cada parada. No se conectan a un GPS de trenes en marcha.

El buscador contrasta servicios directos y viajes de hasta tres trenes. Permite indicar el margen mínimo de enlace, de 8 a 30 minutos, y ordenarlos por llegada, duración o salida. Solo enlaza paradas con subida y bajada permitidas y espera máxima de tres horas. La ventana total es de 18 horas. Un cambio de estación requiere uno de los pares peatonales explícitos de `enlaces.js`. Por ejemplo, Atocha Cercanías y Puerta de Atocha usan códigos diferentes y se reservan al menos 24 minutos para desplazarse y pasar el control. Estos márgenes son hipótesis de la simulación. Consultar el horario en el juego no garantiza la venta de un billete combinado.

Los trazados de horario se aproximan mediante el grafo ferroviario físico de los [extractos regionales de Geofabrik](https://download.geofabrik.de/europe/spain.html) © OpenStreetMap contributors. Los ficheros y sus huellas se detallan en `proyecto/dist/red/atlas/fuentes-vias.json`. La máscara de ancho, alimentación y velocidad se estima según los segmentos y etiquetas predominantes. Los recorridos no pretenden identificar el itinerario de agujas de cada tren. Donde faltaba conectividad se han contrastado las geometrías GTFS y las líneas OSM de ediciones anteriores. Las 2.220 combinaciones de estaciones consecutivas y familia de vía tienen 2.215 enlaces y cinco puntos de control sin desplazamiento. Los códigos turísticos de Ourense, Pontevedra y Santiago de Compostela se conservan en el horario y no añaden kilómetros.

Los doce tramos internacionales añadidos se obtienen de los extractos de [Portugal](https://download.geofabrik.de/europe/portugal.html) y [Francia](https://download.geofabrik.de/europe/france.html) de Geofabrik. La ampliación incluye 1.608 vías utilizadas en estos recorridos. Los puntos de parada 03412 y 77003 se sitúan en los andenes de Callosa de Segura–Cox y Santa Perpètua de Mogoda La Florida mediante los nodos OSM 11393157285, 11393157286 y 1734683183. Se mantiene la identificación GTFS.

Nueve tramos de horario, correspondientes a ocho pares geográficos sin continuidad en las otras capas, usan la [IGR de Transportes del IGN](https://api-features.idee.es/collections/railwaylink?f=json). © IGN, CC BY 4.0, obra derivada. Incluyen enlaces generalizados INSPIRE. Son ejes de referencia y no acreditan el estado actual de las obras, el itinerario de sustitución por carretera ni la vía exacta de circulación. Se etiquetan como tales al reproducir el viaje. En `trayectos.bin` quedan las consultas, las huellas SHA-256 de los resultados y la longitud de los enlaces marcados como `fictitious`. Las velocidades, alimentación y ancho de esos ocho pares son hipótesis de la simulación.

Los recorridos de juego emplean una red independiente con cambiadores, terminales y aperturas por fecha.

Para reproducir la capa se necesitan los extractos regionales, `osmium` de Python y los archivos oficiales AV/LD/MD y Cercanías de la versión descrita en `dist/assets/renfe.json`. El marco exterior se crea con la misma caché del atlas.

```sh
python tools/red/marco.py /ruta/cache
node tools/red/marco.mjs /ruta/cache
python tools/red/ferrocarriles.py /ruta/extractos /ruta/cache
python tools/red/calendario.py /ruta/google_transit.zip /ruta/fomento_transit.zip
python tools/red/itinerarios.py /ruta/cache
python tools/red/servicios.py /ruta/fomento_transit.zip
```

## Dibujo del atlas

Las isolíneas de costa y profundidad se obtienen mediante `python tools/red/costas.py /ruta/cache` con ContourPy. El sombreado local, el contraste de la red, el tamaño de los signos y la rotulación varían con la distancia de la cámara. Las referencias de altitud representan terreno. No indican la cota exacta del carril de una línea ya construida.

Para regenerar calles y manzanas próximas a estaciones, usa `python tools/red/calles.py /ruta/extractos /ruta/cache` tras la preparación de las fichas de estaciones. Los datos se recortan por áreas de interés y se simplifican según la distancia. Los trazos se cargan por teselas al acercarse. Son vectores planos © OpenStreetMap contributors, ODbL. Fuera de las áreas preparadas la ortofoto mantiene la referencia local. Comprueba los metadatos de cada estación para distinguir un plano de viajeros de un esquema topológico de vías.

Se utilizan fuentes Archivo, Inter, Manrope y la tipografía de texto y titulares con los permisos de `dist/red/fonts/*-OFL.txt`, e iconos Lucide con licencia ISC/MIT, en `dist/red/LICENCIA-ICONOS.txt`. Los símbolos se compilan con `node tools/red/iconos.mjs /ruta/node_modules/lucide` a partir de lucide 1.97.0.

## El tiempo durante la partida

El juego interpola las [normales climatológicas de AEMET](https://www.aemet.es/es/serviciosclimaticos/datosclimatologicos/valoresclimatologicos) de 85 observatorios, publicadas por la Agencia Estatal de Meteorología. Los periodos terminan en 2010. La serie más habitual empieza en 1981. Cada previsión accesible desde la ficha de ciudad o estación enlaza los cuatro observatorios que participan y muestra sus periodos de referencia.

La distancia y la diferencia de altitud ponderan los datos. Cuando hay cota del núcleo de población se aplica un gradiente térmico de 5,9 °C por kilómetro. Las series de máximas, mínimas, días de precipitación, tormenta, nieve y niebla y volumen de precipitación modulan la simulación. El tiempo meteorológico de cada partida se genera con su semilla y campos continuos que se desplazan lentamente por la península. La hora, la fecha y la ubicación determinan la previsión. No se consultan predicciones en directo ni se atribuye tiempo histórico a una fecha concreta.

Las incidencias por calor, niebla, lluvia, tormenta o nieve afectan a la regularidad de las circulaciones de la empresa del jugador. La consulta de horarios oficiales mantiene las horas publicadas. El riesgo y la penalización son reglas de juego.

Para renovar las tablas, usa `python tools/red/clima.py /ruta/cache/observatorios` desde `proyecto/`. El programa comprueba el identificador de cada observatorio y la disponibilidad de los doce meses. La caché permanece fuera de la publicación.
