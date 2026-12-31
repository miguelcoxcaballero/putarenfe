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
