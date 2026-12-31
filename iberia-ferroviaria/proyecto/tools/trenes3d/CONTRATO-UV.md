# Contrato UV de las libreas (fijo: no se cambia)

> **Leer también [AVISO-REALISMO.md](AVISO-REALISMO.md)**: exactitud, piezas móviles y superficie.

> **Pintor y agentes de series:** las libreas de 2027 llevan la «galleta» de ten fe
> (petición expresa de Miguel). Dibujo y función ya hechos: véase
> [AVISO-GALLETA.md](AVISO-GALLETA.md) y `galleta.py`.

Lo comparten el taller de modelado (`taller.py`, `exportar.py`), el visor del
navegador (`dist/complementos/trenes/`) y el pintor de libreas (`libreas/`).
La implementación de referencia es **`atlas.py`** (Python puro, sin
dependencias): quien pinte o modele llama a sus funciones y no vuelve a
escribir las fórmulas.

La lámina es un **plano acotado a escala constante**: 128 píxeles = 1 metro, en
horizontal y en vertical. Un círculo de 1 m se pinta como un círculo de 128 px.
Los alzados oficiales de `/home/user/refs/libreas/` son proyecciones laterales
ortográficas y casan directamente con la zona COSTADO, sin deformarlos.

## 1. Ejes del vehículo (metros)

| eje | sentido |
|---|---|
| `z` | 0 en el extremo delantero del vehículo (la punta del morro si lleva cabina; la cara del testero si es un remolque) y crece hacia la cola del tren |
| `y` | 0 en la cabeza del carril, hacia arriba |
| `x` | 0 en el eje; **x < 0 = costado izquierdo** en el sentido de la marcha, **x > 0 = costado derecho** |

`L` = longitud de la caja del vehículo (sin fuelles ni enganches), campo `largo`
de la ficha. El último coche del tren es el mismo vehículo girado 180°: no tiene
zona propia y los textos salen derechos.

## 2. Tamaño de la lámina

- Ancho: **4096 px** siempre.
- Alto: `1024 × parejas + 256 × filas_de_techo` (máximo 4096).
- Escala COSTADO y FRENTE: `E = 128 px/m`. Escala TECHO: `Et = 64 px/m`.
- Origen de píxeles: esquina **superior izquierda**, `py` hacia abajo.
- `u = px / 4096`, `v = py / alto`, con **v = 0 arriba** (el visor carga la
  imagen con `flipY = false`). En Blender se usa `1 − v`; lo hace el taller.
- WebP sRGB sin transparencia, calidad 90 o superior:
  `dist/complementos/trenes/modelos/<id>/libreas/<familia>-<antigua|nueva>.webp`.
- Se puede pintar a escala `k` (k = 2 para revisar), pero lo que se publica es
  k = 1. El visor reduce la imagen a la mitad para los trenes alejados.

## 3. Reparto en huecos

Los vehículos van **en el orden de la lista `vehiculos` de `ficha.json`**.

- `L > 14,00 m` → hueco **entero** (3584 px = 28,00 m). Ocupa una pareja de filas.
- `L ≤ 14,00 m` → hueco **medio** (1792 px = 14,00 m). Dos medios comparten pareja:
  el primero en la columna 0 y el siguiente medio en la columna 1792, aunque
  haya vehículos enteros por medio.

Pareja `p` (0, 1, 2…), `Y0 = 1024·p`, `X0 = 0` o `1792`:

```
        X0                                      3584          4096
Y0      ┌───────────────────────────────────────┬─────────────┐
        │ COSTADO IZQUIERDO (morro a la izquierda)│ FRENTE     │  512 px = 4,00 m
Y0+512  ├───────────────────────────────────────┼─────────────┤
        │ COSTADO DERECHO  (morro a la derecha)  │ PALETA (p=0)│  512 px
Y0+1024 └───────────────────────────────────────┴─────────────┘
```

Debajo de todas las parejas (`YT = 1024·parejas`), los techos: se colocan de
izquierda a derecha en el mismo orden de la lista, con ancho 1792 px (entero) o
896 px (medio) y alto 256 px; si uno no cabe en 4096 px, baja a la fila de
techo siguiente. Su esquina es `(XT, YTf)`.

Ejemplo con dos vehículos de más de 14 m (cabeza + remolque): 4096 × 2304;
cabeza en `Y0 = 0`, remolque en `Y0 = 1024`, techos en `(0, 2048)` y `(1792, 2048)`.

## 4. Fórmulas exactas (metros → píxeles)

La ventana vertical de COSTADO y FRENTE va de **y = 0,30 m** (abajo) a
**y = 4,30 m** (arriba). Lo que quede fuera se recorta al borde.

```
COSTADO IZQUIERDO (x<0)   px = X0 + z·128           py = Y0       + (4,30 − y)·128
COSTADO DERECHO   (x>0)   px = X0 + (L − z)·128     py = Y0 + 512 + (4,30 − y)·128
FRENTE   (solo cabinas)   px = 3584 + (2,00 − x)·128  py = Y0     + (4,30 − y)·128
TECHO                     px = XT + z·64            py = YTf + (2,00 − x)·64
```

Todas las zonas se ven **desde fuera y sin espejo**: lo que se pinta con texto
normal se lee normal.

- Izquierdo: morro a la izquierda. Derecho: morro a la derecha, la cola del
  vehículo en `px = X0` y la punta en `px = X0 + L·128`.
- Frente: visto de cara; a la izquierda de la imagen queda x = +2,00.
- Techo: visto desde arriba con el morro a la izquierda; arriba x = +2,00
  (costado derecho), abajo x = −2,00.

Inversas: `z = (px − X0)/128`; `y = 4,30 − (py − Y0)/128`; etc.

| medida | píxeles |
|---|---|
| letra de 0,25 m | 32 px |
| costado de y = 0,30 a y = 3,60 (cornisa habitual) | filas 90 a 512 |
| y = 1,00 m | fila 422 de la zona |
| y = 2,00 m | fila 294 |
| y = 3,00 m | fila 166 |

## 5. Qué superficie va a cada zona

El taller decide cara a cara por la normal exterior `n` (unitaria), solo en el
material `carroceria`:

```
frente  si el vehículo tiene cabina, z < largo_cabina y |nz| > 0,80 y |nz| ≥ |nx|, nz<0
techo   si ny > 0,82                     (a menos de 35° de la horizontal)
costado en el resto, izquierdo o derecho según el signo de x
```

Por tanto en la sección corriente el cambio COSTADO → TECHO cae arriba, en la
cornisa, donde la chapa ya está casi tumbada. La altura exacta queda en la ficha
como `alto_cornisa`. **Las tres zonas describen la misma caja, así que el color
tiene que coincidir en la costura**: si el techo es gris y el costado morado,
la frontera entre colores se pinta en COSTADO (a su altura `y`), y TECHO se
rellena de gris. En la cabina, un punto (x, y, z) del morro ha de tener el mismo
color en COSTADO, TECHO y FRENTE.

Reglas para que no asomen bordes:

- Se pinta **el rectángulo entero** de cada zona, también lo que cae fuera de la
  silueta (delante del morro, encima de la cornisa, debajo del faldón). Nada de
  fondo blanco ni transparencia.
- Lo que haya por encima de la cornisa en COSTADO se pinta del color del techo.
- Testeros (paredes de los extremos de cada coche), jambas y cantos de los
  huecos: no tienen zona. El taller les da el color del costado a la misma
  altura `y`, 6 cm hacia dentro del borde.

## 6. Qué pinta el pintor y qué es geometría

Geometría del modelo (**no se pinta**): cristales, junta de goma, marcos,
faros, limpiaparabrisas, rejillas grandes, tiradores, pulsadores, peldaños,
bogies, equipos bajo bastidor, juntas entre coches, equipos de techo.

Se pinta en la librea: colores de fondo, franjas, bandas, círculos, degradados,
logotipos y nombres (en los trenes se lee «ten fe», nunca «renfe»), color de las
hojas de puerta, numeración UIC y rótulos pequeños, líneas finas de junta de
paneles y registros. **Sin sombras ni brillos pintados**: la luz la pone el motor
y la oclusión va horneada en los vértices.

La banda oscura entre ventanas se pinta solo si el vehículo declara
`banda_pintada` en la ficha. Si la banda es de cristal corrido, la pone el modelo.

## 7. Paleta de la librea

Zona de 512 × 512 px en `(3584, 512)` (siempre en la pareja 0): 8 × 8 celdas de
64 px, color liso por celda. Sirve para piezas sueltas cuyo color cambia con la
librea. Celda `n`: columna `n mod 8`, fila `n div 8`; centro en
`px = 3584 + 32 + 64·(n mod 8)`, `py = 512 + 32 + 64·(n div 8)`.

| n | nombre | uso |
|---|---|---|
| 0 | `caja` | color base de la caja (carcasas pintadas como la caja) |
| 1 | `techo` | techo y carenados de los equipos de techo |
| 2 | `faldon` | faldones y carenados de bogie |
| 3 | `puerta` | cantos y jambas de puerta |
| 4 | `testero` | pared del extremo del coche |
| 5 | `enganche` | tapa o carenado del enganche |
| 6 | `acento` | color vivo de la librea |
| 7 | `mascara` | máscara o antifaz de la cabina |
| 8 | `asiento` | tapicería de los asientos |
| 9 | `asiento2` | cabezal o segunda tapicería |
| 10 | `mesa` | mesitas y testeros interiores |
| 11 | `pared` | paredes interiores |
| 12 | `suelo` | suelo interior |
| 13 | `pasamanos` | barras de agarre |
| 14 | `equipo` | equipos de techo a la vista |
| 15 | `fuelle` | fuelle de intercirculación |
| 16–63 | libres | se rellenan con el color de `caja` |

## 8. Datos de la ficha que lee el pintor

`exportar.py` los escribe solo, a partir de lo que se construye con el taller:

```json
"vehiculos": [{
  "id": "cabeza", "largo": 25.675, "ancho": 2.95, "alto": 3.89,
  "alto_cornisa": 3.55, "cabina": true, "largo_cabina": 8.2,
  "puertas":  [{"z": 9.6, "ancho": 0.9, "y0": 1.0, "y1": 3.1, "lados": "ambos"}],
  "ventanas": [{"z0": 10.8, "z1": 21.4, "y0": 1.95, "y1": 2.75, "radio": 0.1, "lados": "ambos"}],
  "banda_pintada": null,
  "bogies": [{"z": 4.9, "empate": 2.5}]
}]
```

`z` de una puerta es su centro. `lados`: `ambos`, `izquierdo` o `derecho`.
Mientras un tren no tenga ficha, el pintor puede trabajar con las medidas de
`spec` en `dist/estaciones/liveries.js`; cuando la ficha exista, manda la ficha.

## 9. Comprobación

`python3 atlas.py` imprime el reparto de un ejemplo y ejecuta las pruebas.
`python3 atlas.py ruta/ficha.json salida.png` dibuja la plantilla acotada del
tren (zonas, puertas, ventanas y silueta) para pintar encima (necesita Pillow).
