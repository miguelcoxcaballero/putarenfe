# Estaciones y objetos hiperrealistas · contrato común

> Leer también [AVISOS.md](AVISOS.md) y [FORMATO-VISOR.md](FORMATO-VISOR.md), que lo completan.

**Por qué existe.** Miguel, dueño del juego, ha visto el 3D y lo ha dicho claro
(02:08): los modelos de estaciones, trenes y objetos no le valen. *«Deben ser
hiperrealistas, con buenos gráficos y animaciones. Ahora mismo no son muy
accurate.»* Esto manda sobre cualquier otra prioridad.

**Listón.** Una captura del navegador, puesta al lado de una fotografía real desde
el mismo punto de vista, tiene que aguantar la comparación: misma arquitectura,
mismas proporciones, mismos materiales, luz creíble. Cajas lisas, cilindros de
pocos lados, colores planos de plástico, objetos flotando o sin espesor: rehacer.

**Cómo se consigue.**
1. Modelo en Blender contra planos y fotografías reales, con medidas anotadas.
2. Luz calculada con Cycles (trazado de rayos) y **horneada**: mapas de luz para
   el edificio y rejilla de sondas para trenes, personas y objetos.
3. Materiales físicos con textura a escala real.
4. Sol directo, sombras, reflejos y animaciones, en tiempo real en el navegador.

## 1. Rutas

| qué | dónde |
|---|---|
| Biblioteca de Blender | `tools/estaciones3d/taller_est.py`, `hornear.py`, `exportar_est.py`, `ver_est.py`, `GUIA.md` |
| Guion de cada estación | `tools/estaciones3d/estaciones/e<código>.py` (`e60000.py`) |
| Guion de cada familia de objetos | `tools/estaciones3d/objetos/<familia>.py` |
| Cargador de estaciones | `dist/complementos/estaciones3d/index.js` |
| Datos de una estación | `dist/complementos/estaciones3d/modelos/<código>/` (`geo.bin`, `luz-*.webp`, `sondas.bin`, `reflejo-*.webp`, `ficha.json`) |
| Cargador de objetos | `dist/complementos/objetos/index.js` |
| Datos de objetos | `dist/complementos/objetos/modelos/<id>.bin`, `texturas/` |
| Texturas de materiales, ya hechas | `dist/complementos/acabados/texturas/<material>_{c,n,o}.webp` (color, normal, oclusión-rugosidad) |
| Fotos, renders e intermedios | `/home/user/qa/e3d/<código o familia>/`, fuera del repositorio |

## 2. Ejes y medidas

Metros. Manda el **marco local del plano** `dist/estaciones/planos/<código>.json`,
que sale de planos publicados y OpenStreetMap: `+z` a lo largo de las vías, `+x`
a la izquierda mirando hacia `+z`, `y` hacia arriba, `y` del nivel = piso que se pisa.

- En Blender: **`(X, Y, Z) = (x, −z, y)`**. Función `P(x, y, z)` en `taller_est.py`.
- El navegador recibe ya `(x, y, z)`.
- El plano da la planta: vías (`x`, `z0`, `z1`), andenes, vestíbulos, cubiertas,
  escaleras, ascensores, controles. **Vías, andenes y comunicaciones verticales se
  respetan al centímetro**: por ahí circulan los trenes, las personas y la cámara.
  Vestíbulos y cubiertas son la envolvente; si la foto o el plano real demuestra
  que la forma es otra, manda la realidad y se anota en la ficha.
- Cabeza de carril a `y_andén − 0,68` en todas las estaciones. Correcciones posteriores: **`AVISOS.md`**.

## 3. Organización de la escena

Cada objeto de Blender lleva propiedades propias:

| propiedad | valores |
|---|---|
| `nivel` | id del nivel del plano (`P0`, `N1`…) |
| `parte` | `base` (suelos, pilares, muros interiores: se ve en sección) · `cover` (fachadas, forjados superiores y cubiertas: se ocultan al cortar) · `rails` (vía y andenes) · `services` (mobiliario y locales) |
| `material` | nombre de la tabla del apartado 5 |
| `tinte` | `[r,g,b]` lineal, opcional |
| `luz` | píxeles de mapa de luz por metro. Por defecto: suelos y paredes a la vista 5; techos y fachadas 3; lejano 1; `0` = sin mapa, usa sondas |
| `movil` | nombre de la animación, si se mueve. No entra en el mapa de luz |

Los objetos sueltos no se modelan dentro de la estación: se colocan con
`objeto('banco-adif', nivel, x, y, z, giro, variante)`. Blender los instancia para
los renders y para que den sombra en el horneado; el navegador los pinta con
instancias. Lo repetido de la arquitectura (pilares, cerchas, lucernarios,
ventanas) también va instanciado con `repetir(...)`.

## 4. `geo.bin`

`gzip( "TFE1" · uint32 LE largo_cabecera · cabecera JSON UTF-8 · datos alineados a 4 )`

```jsonc
{ "version": 1, "codigo": "60000", "huella": "…", 
  "mallas": [{ "nombre": "…", "nivel": "P0", "parte": "base", "material": "terrazo", "tinte": [1,1,1],
    "lamina": 0,                                  // índice de mapa de luz o -1
    "vertices": 5321, "indices": 21200, "caja": [x0,y0,z0,x1,y1,z1],
    "pos": {"en": 0, "escala": [..3], "origen": [..3]},   // int16 ×3 + relleno: p = v*escala + origen
    "nor": {"en": …},                             // int8 ×4 normalizado
    "uv0": {"en": …, "escala": [..2], "origen": [..2]},    // uint16 ×2, en METROS de material
    "uv1": {"en": …},                             // uint16 ×2 normalizado, mapa de luz
    "col": {"en": …} ,                            // uint8 ×4, opcional: oclusión y suciedad
    "idx": {"en": …, "tipo": "u16"|"u32"},
    "copias": {"en": …, "n": 40} }],              // opcional: n matrices 3×4 float32 (instancias)
  "objetos": [{ "id": "banco-adif", "nivel": "P0", "parte": "services", "variante": 0, "en": …, "n": 34 }], // n × [x,y,z,giro] float32
  "luces":   [{ "tipo": "panel"|"foco"|"farola", "nivel": "P0", "pos": [..], "color": [..], "lm": 4200, "medidas": [..] }],
  "moviles": [{ "tipo": "escalera"|"ascensor"|"puerta"|"torno"|"reloj"|"panel", … }],
  "vistas":  [{ "id": "vestibulo", "nombre": "…", "ojo": [..], "mira": [..], "fov": 60, "foto": "url de la foto comparada" }] }
```

Mallas troceadas a menos de 60 m por lado, para descartar lo que no se ve.

## 5. Materiales

`terrazo`, `granito`, `caliza`, `marmol-rojo`, `hormigon`, `ladrillo`, `ladrillo-claro`, `chapa`, `madera`, `asfalto`,
`podotactil`, `goma`, `balasto` (con textura en `acabados/`), y sin textura propia: `yeso`, `pintura` (usa
`tinte`), `acero-pintado`, `acero-inox`, `aluminio`, `bronce`, `vidrio`, `vidrio-mate`, `vidriera`, `ceramica`,
`lampara` (emisor), `pantalla` (la dibuja el juego), `rotulo`. Si falta uno, se añade a
`tools/estaciones3d/materiales.json` con color, rugosidad, metal, relieve y escala en metros.

## 6. Luz

- `luz-dia-<n>.webp`: cielo y rebotes del sol, **sin** el sol directo, que lo pone el navegador con sombras.
- `luz-art-<n>.webp`: solo la iluminación artificial.
- Irradiancia comprimida: `valor = (E / escala) ^ (1/2,2)`, con `escala` en la ficha por lámina. 2048×2048, calidad 88. Tres láminas por estación como mucho, cuatro en Atocha y Sants.
- El navegador suma `dia · k_dia(hora) · color_cielo + art · k_art(hora)`.
- `sondas.bin`: rejilla de cubos de ambiente (seis direcciones), cada 4 m en planta y a 0,6, 2 y 5 m sobre cada nivel, para `dia` y `art`. Truco barato: cubitos de 5 cm con un téxel por cara, horneados igual que el edificio.
- `reflejo-<vista>.webp`: panorama equirrectangular 1024×512 con Cycles desde el vestíbulo, los andenes y el exterior, comprimido igual, para los reflejos de suelos, cristales y trenes.

## 7. Presupuestos por estación

| | singular | genérica |
|---|---|---|
| Triángulos únicos | ≤ 600.000 | ≤ 120.000 |
| Triángulos a la vista con instancias | ≤ 2,2 millones | ≤ 600.000 |
| Llamadas de dibujo | ≤ 260 | ≤ 120 |
| Descarga total | ≤ 9 MB | ≤ 2,5 MB |

Objetos: ≤ 14.000 triángulos de cerca, 2.500 a media distancia y 300 lejos.

## 8. Máquina

Cuatro núcleos sin GPU para todos. **Cada segundo de CPU cuenta.**
- Vistas de forma: `turno-rapido.sh`, 640×360, 8 muestras con eliminación de ruido, menos de 25 s.
- Vistas buenas y horneados: `turno.sh`, 1280×720, 48 muestras como mucho. Hornear solo cuando el modelo esté aprobado.
- Nada de esperas activas ni renders de prueba a pantalla completa.

## 9. Exactitud

`ficha.json` incluye `exactitud`: lista de medidas reales con su fuente, la medida del
modelo y la diferencia. Mínimo doce por estación singular: luces, alturas, crujías, módulo de fachada,
diámetros, anchuras de andén. Y `vistas` con la foto comparada en cada una.
Las fotos ajenas no se suben: se enlazan.

## 10. Peso publicado

GitHub Pages admite 1 GB y ya hay 658 MB. Reparto máximo de lo nuevo: estaciones singulares 90 MB
en total, juego de piezas 12 MB, objetos 15 MB, trenes 35 MB. Todo se carga por partes y solo al
abrir una estación. Los `.bin`, `.webp` y `.blend` intermedios se quedan en `/home/user/qa/`. Cada versión
subida de un binario pesa para siempre en el historial: como mucho tres por estación.
