# Fotografiar el material en el taller

Las dos ediciones del catálogo se renderizan en Cycles con el modelo, la formación y el atlas de pintura que utiliza el visor. Se reconstruyen las piezas con `exportar.leer` y `exportar.matrices` a partir de `cerca.malla`. `escena.mjs` consulta las fichas de venta de `dist/red/material.js` y obtiene de `dist/estaciones/taller.js` los mismos lotes de sólidos y paneles que dibuja el juego. El modo de fotografía de esa nave deja a Cycles calcular las sombras y reflejos y permite ver el patio 3D tras el portón.

## Reproducción

Ejecutar desde `proyecto/tools/trenes3d/fotografia/` con Node y Python 3.13. La generación se ha probado con Node 24, bpy 5.3.1, NumPy 2.6.0, SciPy 1.18.1, Shapely 2.2.0, embreex 4.4.0.post1 y Pillow 13.0.0. Se requiere una versión de Blender con Cycles y OpenImageDenoise en CPU. El módulo `bpy` ejecuta la escena sin interfaz ni GPU.

```sh
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=3 OIDN_NUM_THREADS=3
python -B catalogo.py
nice -n 10 python -B fotografiar.py 103 446 etr1000 --epoca antigua --ancho 720 --muestras 8 --salida /tmp/ensayo
nice -n 10 python -B fotografiar.py todos --ancho 1536 --muestras 24 --hilos 3 --salida /tmp/fototeca --lineal /tmp/originales --continuar --verificar
python -B catalogo.py --salida /tmp/fototeca
```

- El selector acepta las claves de foto del catálogo. `106`, `106v` y `106avlo` seleccionan respectivamente el Avril fijo, el de rodadura variable en ancho ibérico y el Avmi de alta densidad. `future` selecciona el concepto AV 2030. Las ofertas `bcbb` y `dorfler` se leen de `dist/red/segunda.js` y fotografían el S-103 y el S-120 desde el andén contrario.
- `--epoca` admite `antigua`, `nueva` o `ambas`. La formación, el trípode, las luces y la semilla se mantienen al cambiar la lámina de pintura. Los operadores rivales quedan fuera del catálogo de venta de ten fe.
- `--lineal /tmp/originales` conserva los EXR de media precisión antes de exponerlos y comprimirlos. Sin esa opción el EXR es temporal. Las salidas son WebP 3:2, con un límite predeterminado de 160 000 bytes, y un `catalogo.json` de procedencia con fuentes, huellas, formación, cámara y parámetros de cada foto.
- `--continuar` reanuda una tanda que conserva sus archivos y manifiesto válidos. Si se cambia la geometría, la iluminación de la escena o los materiales, repetir las fotos afectadas sin esta opción. Si sólo se cambia el revelado, se pueden reprocesar los EXR sin repetir Cycles mediante `python -B fotografiar.py todos --salida /tmp/fototeca --lineal /tmp/originales --revelar`. El comando comprueba la procedencia de los WebP y la resolución de los originales antes de usarlos.
- `--verificar` comprueba la colección completa de 58 fotos de serie y cuatro de ofertas. Los originales de trabajo y las pruebas quedan fuera del repositorio.

## Cámara y postura

La cámara de 54 mm se ajusta al contorno de la cabecera con verticales paralelas. El origen es el extremo de la composición. Los ejes están en metros, con Y sobre el carril y Z hacia la cola. Las cámaras del visor se obtienen del mismo cálculo. Si se rehace una carrocería o cambia el encuadre, regenerar y comparar la tabla antes de renderizar.

```sh
python -B rodaje.py --camaras /tmp/taller-vistas.js
diff -u ../../../dist/estaciones/taller-vistas.js /tmp/taller-vistas.js
```

El plano de catálogo utiliza un tramo de nave de 96 m, con el portón trasero en Z = 77 m. Las composiciones largas continúan por la vía exterior. Las puertas quedan cerradas, los pantógrafos recogidos y las plataformas cargadas. Donde hay teleindicador, el panel curvo utiliza las coordenadas de la ficha y muestra «EN PRUEBAS», como el visor sin destino asignado.

El barniz tiene un reflejo más tenue en los fondos oscuros. El ETR 1000, la S-114 y la S-104 conservan las coordenadas de sus rótulos y franjas y funden dos proyecciones del mismo atlas en el retorno inferior del capó para evitar triángulos de distinto tono en una sola pieza. Las calcas que genera `libreas/parche.py` mantienen sus triángulos y quedan transparentes fuera de la tinta para que el soporte no arroje sombra sobre la chapa. La S-253 de 2027 ajusta las UV de los dos hombros blancos al marco físico del parabrisas, que es algo más estrecho que el rectángulo del atlas. Estos ajustes se registran en la procedencia de las fotos afectadas. Ninguno altera los archivos del material rodante.

## Luz y acabado

Cycles usa muestreo adaptativo con un máximo de 24 muestras por píxel en la colección publicada, cinco rebotes, vidrio con transmisión y reflejo Fresnel, un cielo difuso y trece luces de apoyo, además de las luminarias de la nave. OpenImageDenoise reduce el ruido con los pases de color, albedo y normales.

Sobre ese EXR, `luz.py` traza rayos con Embree desde la misma cámara contra los triángulos del taller y de la formación. La profundidad y el material en cada píxel permiten calcular la luz rasante del hormigón pulido con una distribución GGX de reflejos, la rugosidad de las zonas desgastadas, la suciedad de los bajos, la calidez de los faros y la perspectiva atmosférica. El relieve, el polvo y los reflejos se sitúan en metros en la escena. El mapa de superficies se comparte entre ambas libreas.

Por último, `revelado.py` aplica una curva de exposición, el halo de las luces y un grano fino al resultado lineal. El campo `motor` distingue el render ya revelado de una toma de Cycles pendiente de este paso.

