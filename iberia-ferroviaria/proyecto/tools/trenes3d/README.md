# Taller de material rodante

El taller produce mallas físicas de los trenes de Iberia Ferroviaria para los andenes, la ficha de material y la cámara de viaje. La geometría se construye en metros con Python y se entrega en `dist/complementos/trenes`. Blender y el visor web leen las mismas mallas y libreas.

[Medidas y fuentes de las series](MEDIDAS.md) · [Distribución UV](CONTRATO-UV.md) · [Fototeca del juego](../../../docs/FOTOTECA.md)

## Qué reproduce

- El catálogo contiene 25 familias de viajeros y dos de mercancías. La serie 106 dispone de configuraciones AVE, AVE de ancho variable y Avlo con aforos diferenciados. Los trenes de dos pisos tienen cámaras y asientos en ambas alturas.
- La 253 eléctrica y la 333.3 diésel arrastran plataformas portacontenedores. Cada plataforma admite hasta tres TEU. El reparto de cajas de veinte y cuarenta pies se calcula al colocar la carga. Los pilotos traseros están en el último vagón.
- La pintura cambia el 1 de enero de 2027 para los productos del operador ficticio **ten fe**. Los colores de sus servicios se inspiran en [la presentación pública de las nuevas libreas](https://trenes.renfe.com/). Los detalles, la marca propia, la adaptación de la imagen a las dos locomotoras de carga y las configuraciones que aún no tienen equivalente comercial pertenecen al juego. Iryo y OUIGO conservan su propia identidad.
- El inventario separa las cotas nominales con fuente de las medidas estimadas. Las fotos y perfiles públicos ayudan a aproximar la forma de cada familia. Las alturas de ciertos equipos, el interior, el reparto de puertas y asientos, las botoneras y las cabinas son interpretaciones. El AV 2030 es un concepto. La 452 se ha representado según anuncios públicos y estimaciones. En la 3600 también se estima la longitud.
- Los instrumentos muestran velocidad, reloj, línea, destino y puertas de la partida. No implementan señalización, autorizaciones de marcha ni sistemas de seguridad de conducción. La adaptación gráfica de las ruedas al carril no certifica que un servicio pueda usar ese tramo.

## Generar y comprobar

Trabaja desde este directorio. Se necesitan Python con NumPy, SciPy, Pillow, Shapely, skia-python y embreex, y Node con Playwright y Chromium. El módulo `bpy` de Blender es opcional para la inspección y el render. El banco abre un servidor en la interfaz local durante la prueba.

```bash
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
python fabricar.py s103 --carpeta /tmp/taller
node banco.mjs s103 --pruebas --carpeta=/tmp/taller
node banco.mjs s103 --webgpu --carpeta=/tmp/taller --vistas=34,bogie,puerta,viaje,salon
python fabricar.py s103 --instalar --carpeta /tmp/taller
python medidas.py --escribir
```

`fabricar.py` hornea oclusión, calcula normales, suelda vértices, codifica cada nivel y pinta todas las ediciones de la serie. Sin `--instalar` deja la compilación en el directorio de trabajo. La instalación valida el formato, las piezas, las referencias móviles y las dimensiones de las texturas antes de actualizar el índice de la web. `--solo-libreas` requiere una compilación previa en ese directorio.

```bash
python fabricar.py todos --carpeta /tmp/flota
node banco.mjs todos --pruebas --carpeta=/tmp/flota
python fabricar.py todos --instalar --carpeta /tmp/flota
python medidas.py --escribir
python medidas.py --comprobar
```

Para cambiar únicamente el diseño de las butacas usa un directorio de trabajo vacío y `python retapizar.py todos --carpeta /tmp/tapizados`. El proceso comprueba que los grupos que no son butacas conservan el mismo contenido binario. El índice de este lote incluye sólo viajeros. Se valida e instala como el anterior.

## Escena editable en Blender

```bash
python ver.py s103 --librea ../../dist/complementos/trenes/modelos/s103/libreas/ave-nueva.webp \
    --coches 0 --blend /tmp/s103.blend --vistas ''
python ver.py s333 --coches 4 --carga .55 --blend /tmp/mercancias.blend \
    --vistas 34,lateral,bogie --muestras 8 --ancho 960 --salida /tmp/qa
```

`--coches 0` conserva la formación completa. Las cajas se organizan en colecciones con sus cámaras interiores. Se comparten los datos de las piezas repetidas y se incluye la textura en el archivo. La maqueta de Blender muestra una postura fija. Las pantallas en vivo, el clima, los ocupantes y la animación se calculan en el visor. Al actualizar las mallas se parte de las fuentes Python. La reconstrucción automática no incorpora los retoques manuales del archivo de inspección.

## Integración en el visor

```js
import {cargarTren} from './complementos/trenes/index.js';

const tren = await cargarTren({
  modelo: 's130', producto: 'Intercity', fecha: '2027-04-04',
  destino: 'Gijón', linea: 'IC', ocupacion: .57, calidad: 2,
  ancho: 1668, tension: 3000
});
if (tren) {
  escena.add(tren);
  const d = tren.userData;
  d.puertas('derecho', 1);
  d.cambiarVia({ancho: 1435, tension: 25000});
  d.tick(dt, {camara, velocidad: -16, distancia: -16 * dt, minuto: 540});
}
```

El origen está sobre el carril en el extremo delantero. La composición crece hacia +Z. Un tren que marcha hacia el morro delantero tiene velocidad negativa. Las coordenadas y distancias están en metros, el tiempo en segundos y la velocidad en metros por segundo.

| Método de `userData` | Uso |
| --- | --- |
| `tick(dt, estado)` | Anima ruedas, suspensión, rotor, iluminación y limpiaparabrisas. `distancia` es el incremento firmado del fotograma. `minuto` es la hora en minutos desde medianoche. Admite `lluvia`, `camara` y `trazado`. |
| `puertas(lado, f)` | Lado `derecho` (+X), `izquierdo` o `ambos`. La apertura 0…1 incluye las hojas y los estribos según cada caja. |
| `posicionesPuertas(lado)`, `posicionesPantos()` | Centros medidos desde el morro. Los pantógrafos indican además si están seleccionados para la tensión actual. |
| `cambiarVia({ancho,tension})` | Anchos 1000, 1435 y 1668 mm. Tensión en voltios, 0 para un tramo sin hilo. Mantiene cada dato omitido. Devuelve si hubo cambios. |
| `pantografo(f)`, `limpiar(f)` | Control manual de la elevación y del limpiaparabrisas, de 0 a 1. |
| `rotular(linea,destino)` | Actualiza el letrero exterior, el pupitre y la información al viajero. |
| `ocupacion(f)`, `viajerosListos()` | Fracción de plazas ocupadas y promesa de carga de las figuras al aproximarse. |
| `asientos()` | Posiciones de las butacas instaladas, incluso si una parte queda fuera del encuadre. |
| `cargarContenedores(f)` | Fracción del máximo de TEU en los trenes de carga. El recuento queda en `teu.usados` y `teu.capacidad`. |
| `vistasInteriores()`, `proyectarVista(v)` | Cámaras en coordenadas rectas y su transformación a la curva. Las cabinas incluyen un encuadre `viaje` con más paisaje. |
| `dispose()` | Libera materiales, instancias, texturas, viajeros y recursos de uso exclusivo. |

El trazado puede pasarse a `tick` como función de una distancia longitudinal local `z`. Debe devolver `{x,y,z,giro,pendiente}` con posición del eje y giros Y y X en radianes. Cada caja se orienta sobre la cuerda entre apoyos. Los ejes de rodadura se ajustan a la tangente local. Para recuperar la recta usa `trazado: null`.

## Pruebas de regresión

```bash
node banco.mjs todos --pruebas
node banco.mjs s103 --webgpu --lluvia --vistas=viaje,ventanilla,salon \
    --fecha=2027-06-03 --minuto=781 --velocidad=-47 --ocupacion=.6 \
    --destino=Barcelona --linea=AVE --salida=/tmp/qa
node banco.mjs s253 --producto=Mercancías --carga=.4 --vistas=34,plataforma,composicion
python medidas.py --comprobar
```

El banco comprueba posiciones y triángulos, ruedas, cambio de vía, recogida del pantógrafo, apertura por costado, cámaras, libreas, recorrido en curva, aforos y carga. La vista web usa tres niveles de detalle. En calidad alta se añaden la ondulación del barniz, el tejido de los asientos, el relieve de gotas y la huella de las escobillas.
