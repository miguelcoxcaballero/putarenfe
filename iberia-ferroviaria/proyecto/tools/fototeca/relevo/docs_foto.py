from pathlib import Path
import os,json
p=Path(os.environ['R']).parent/'docs/FOTOTECA.md'
s=p.read_text()
def sustituir(inicio,valor):
 global s
 line=next(l for l in s.splitlines() if l.startswith(inicio))
 s=s.replace(line,valor,1)
if '## Taller y Trenes Pop' in s:raise SystemExit('Ya está preparado')
sustituir('Las imágenes de esta edición','''Las fichas del taller y de Trenes Pop proceden del visor 3D del juego. Para los retratos y las ilustraciones de la campaña se ha usado `image_gen.imagegen`. Los personajes, los incidentes y los resultados de las decisiones son ficticios. La arquitectura, el material rodante y las propuestas de reforma ilustran una partida. El operador y el gestor de infraestructuras publican las medidas y los calendarios reales.''')
sustituir('| `train-photos`','| `train-photos` | 30 | 30 | Las 29 series y variantes de la partida y la ficha de archivo de la 402 |')
sustituir('| **Total**','| **Total** | **197** | **64** | **261 WebP en tamaño completo** |')
sustituir('La edición se distribuye','''El juego añade 62 miniaturas para las listas de trenes. Cada retrato mide 380 × 508 px y las escenas miden 1088 × 612 px, con una portada de campaña de 1600 × 900 px y fichas de tecnología de 912 × 608 px. Las parejas de interiores miden 1296 × 864 px. Los logotipos miden 1024 px de ancho y los atlas de nueve vías, 1536 × 1024 px.

## Taller y Trenes Pop

En el taller se pueden comparar las 29 series y variantes en paralelo o superpuestas. Las 58 imágenes proceden de las mallas del juego. Hay cuatro vistas más para las ofertas de Dörfler y BCBB, que usan las series 120 y 103. Cada pareja mantiene el mismo punto de vista y el mismo material rodante al cambiar de época. El Avril de ancho fijo y el de rodadura desplazable tienen fichas distintas. La serie 402 se conserva para el archivo histórico.

El [registro del estudio](../proyecto/tools/fototeca/taller.json) identifica la composición, la cámara, la textura, el modelo de cerca, la versión del taller y las huellas SHA-256 de cada toma. La [guía de fotografía](../proyecto/tools/trenes3d/fotografia/README.md) explica cómo reproducir la sesión de Blender Cycles. El juego abre cada ficha a 1536 × 1024 px. En la lista sirve un WebP de 648 × 432 px y muestra un adelanto de 36 × 24 px incluido en el manifiesto mientras llega la imagen.

En el diario de Año Nuevo, la imagen de Santa Justa usa la serie 103 de la partida y los andenes del modelo de Sevilla. Se distribuye entre las portadas del diario, fuera del inventario de la fototeca.''')
sustituir('| AVE |','| AVE | 100, 103, 106 en sus dos anchos, 112, AV 2030, ETR 1000, Euroduplex y BCBB |')
sustituir('| Avlo |','| Avmi | 106 de bajo coste, clave `106avlo` |')
sustituir('| Intercity |','| Intercity | 120, 130, 334, 730 y la oferta de Dörfler |')
sustituir('| Regional |','| Regional | 2400, 2700, 3600, 440, 449, 592, 594 y 599 |')
sustituir('| Cercanías |','| Cercanías | 446, 450, 452, 465 y la ficha de archivo de la 402 |')
s=s.replace('la galleta circular','el emblema del carril roto').replace('aproximaciones fotográficas','adaptaciones para el simulador')
sustituir('Las 25 fichas del catálogo previo','''El [manifiesto histórico](../proyecto/dist/assets/train-photos/manifest.json) documenta 25 fichas anteriores de generación de imágenes. El catálogo del taller utiliza la formación de cada variante en el visor. Por ejemplo, la 730 incorpora el furgón generador detrás de la tractora y la 130 enlaza directamente con los coches de viajeros.''')
sustituir('Las [recetas de edición]','''Las [recetas de edición](../proyecto/tools/fototeca/edicion.json) documentan los encargos y las huellas de los originales de generación. Los PNG maestros permanecen fuera del repositorio. `sharp` interviene en la separación de las tomas de los retratos, el encuadre y la codificación de distribución. El empaquetador conserva las imágenes de las series ya instaladas desde Cycles.''')
s=s.replace('El control comprueba la cobertura', '''Para incorporar una sesión del taller, primero comprueba las imágenes disponibles. La instalación exige las 62 tomas y crea las miniaturas a partir de los originales aprobados.

```sh
node tools/fototeca/taller.mjs /ruta/a/la/sesion --verificar
node tools/fototeca/taller.mjs /ruta/a/la/sesion
node tools/fototeca/audit.mjs
node --test tools/red/pruebas/epocas.test.mjs
```

El control comprueba la cobertura''')
out=p if '--instalar' in __import__('sys').argv else Path('FOTOTECA.md')
out.write_text(s)
