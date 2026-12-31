# Avisos para todos los equipos de 3D

Lo último, arriba. Si contradice al contrato, manda esto.

## 07:13 · Morro de los trenes ya publicado (44a7bda)

El morro roto (forro de la carlinga en _casco.py) ya está arreglado y publicado en main: 44a7bda. No lo rehagas: parte de origin/main. Siguen libres las ruedas (podar en exportar.py), el azul rosa del AVE de 2027 (materials.js:306), los rótulos cortados, el 599 beis y el morro del Civia. Las estaciones de Blender (Sants, Abando, França, Santa Justa, Nord…) las publico yo hoy: no parchees su edificio antiguo. La ciudad encendida de serie: que la haga solo el área de estaciones.

## 02:32 · `65000` València Nord: medidas de la nave, pieza a pieza

Conseguido el estudio de la UPV. Resumen de medidas en **`/home/user/qa/e3d/65000/LEER-CUBIERTA-UPV.md`** y las figuras en `estudio-upv/paginas/`.
Lo que más cambia: 12 arcos **elípticos** cada 16 m con 42,85 m de luz y 20,75 m de altura; pie de alma llena solo hasta 3 m y **celosía** por encima; el lado de
la fachada se cierra con **media bóveda en rincón de claustro**, no con un testero plano; linternón corrido 2,30 m por encima.

## 02:31 · `60000` Atocha, `54413` Málaga y `65000` València Nord

Las coordenadas de los planos no se mueven; lo que cambia es adónde llega cada recorrido.

- `60000` Atocha: la escalera mecánica «Embarque en planta primera» (`features[8]`) y el «Ascensor de salidas» (`features[9]`) llegan al
  borde noroeste de `P1`, entre 10 y 20 m **antes** de la sala. Ahí hace falta suelo, barandilla y paso hasta la sala de embarque.
- `54413` Málaga: las dos escaleras mecánicas de Cercanías (`features[11]` y `[12]`) suben hacia `z` negativo y desembocan en `P0` cerca
  de `z = −122`. El hueco del forjado va ahí, con su barandilla.
- `65000` València Nord: hay un estudio de la UPV sobre la cubierta de la nave en `https://riunet.upv.es/handle/10251/240441`. Desde aquí la
  página no contesta (02:31); si a ti te abre, manda sobre las fotos para luz, flecha y perfiles de los arcos.

## 02:27 (3) · CARGADOR: tres cosas para `estaciones3d/materiales.js` e `index.js`

1. Material `lamina` (aviso siguiente). Hoy, si hay `pide.textura`, se ignoran `_n` y `_o` y el metal es constante. Cargarlos con
   `pide.base` cuando `mapas` lleve `n` u `o`; ahí `rug = orm.g` y `met = orm.b`, sin el rango `brillo`; descartar con alfa < 0,5 también en
   la pasada de sombras; `mapas` entra en la clave de la caché. Si falta un fichero: color y brillo medio, sin error.
2. ChatGPT ya tiene su adaptador y espera la forma de `dist/complementos/estaciones3d/INTEGRACION-CHATGPT.md`. Ofrecerla tal cual.
3. Raíz opcional `globalThis.TENFE_COMPLEMENTOS_ROOT`; si no existe, `import.meta.url`.

## 02:27 (2) · Objetos: una lámina de tres mapas por familia

Norma para las seis familias: material `"lamina"`, `"textura": "<familia>"`, `"mapas": "cno"`, `uv0` de 0 a 1, y en `dist/complementos/objetos/texturas/`:

- `<familia>.webp`: color sRGB; el alfa recorta agujeros (chapa perforada, rejillas) a 0,5.
- `<familia>_n.webp`: normal tangente, +Y arriba.
- `<familia>_o.webp`: R oclusión, G rugosidad directa, B metal.

Así cada objeto es una sola llamada de dibujo, más cristal, pantallas y piezas móviles. Quien ya exporte con los materiales
comunes no tiene que rehacer nada.

## 02:26 · `79400` França: planos acotados de verdad

La UPC publicó el levantamiento completo del edificio de viajeros: 57 láminas con plantas, alzados, secciones, solados,
techos y pilastras. Ya está descargado y ordenado en **`/home/user/qa/e3d/79400/levantamiento-upc/LEEME.md`**. Quien modele o
revise França ajusta a sus cotas lo que ya tenga hecho.

**Los demás: buscad lo mismo para vuestra estación** antes de dar por buenas las proporciones. Trabajos de fin de carrera y tesis en
UPCommons, Archivo Digital UPM, idUS (Sevilla), RiuNet (València), ADDI (País Vasco), Zaguan (Zaragoza) y RIUMA (Málaga);
revistas de arquitectura (*Arquitectura* del COAM, *Quaderns*, *Informes de la Construcción*), y expedientes de Adif. Diez minutos.

## 02:19 · Carril, planos y cuatro correcciones

- **Cabeza de carril: `y_andén − 0,68 m` en TODAS las estaciones**, también en alta velocidad. Así está la vía del
  visor y así ruedan los trenes. El 0,76 del contrato queda anulado.
- **Hilo de contacto: `y_andén + 4,60 m`**, es decir, 5,28 m sobre el carril. Medido en `infrastructure.js`. Los pantógrafos
  de los trenes y la catenaria del catálogo tienen que encontrarse ahí.
- Los planos de las diez estaciones están **congelados** desde las 02:18. Si leíste el tuyo antes, vuelve a leerlo.
  En `13200` han cambiado escaleras, ascensores y galerías; en `03216` y `65000`, servicios y accesos.
- `65000` València Nord: el andén de las vías 6 y 7 se puede ensanchar hacia `x−`, entre `z = −30` y `126`, hasta
  `x = −22,4`, para que la vía 7 tenga borde.
- `03216` Joaquín Sorolla: el andén de la vía 8 recorta su borde izquierdo a `x = 49,78` desde `z = −24,4`, para dejar
  paso a la vía 7.
- `54413` Málaga: el pasillo de Cercanías que cruza los ejes de las vías 10 y 11 se recorta; la vía manda.
- `79400` França: las fachadas de las alas respetan el paso a los andenes extremos.
- **Lo que lee el navegador está en `FORMATO-VISOR.md`**: animaciones, pantallas, sondas y reflejos. Léelo antes de exportar.
- **Peso:** apartado 10 del contrato, nuevo.
