# Qué lee el navegador · complemento del contrato

Lo escribe quien hace `dist/complementos/estaciones3d/index.js` y `dist/complementos/objetos/index.js`.
Completa los huecos del contrato (apartados 3, 4 y 6) para que taller, estaciones y objetos encajen a la
primera. Todo lo marcado *opcional* tiene un valor por defecto razonable. Si el taller ya escribió otra cosa,
manda su `GUIA.md` y el cargador se adapta. Para comprobar un fichero: `node tools/estaciones3d/banco.mjs comprobar <código|objeto>`.

## `geo.bin`, además de lo del contrato

- `mallas[].doble` *opcional*: `false` descarta la cara de atrás. Por defecto se pintan las dos, como en Blender.
- `mallas[].movil` *opcional*: índice en `moviles` de la animación a la que pertenece. `mallas[].pieza`: nombre de la pieza que se mueve.
- `mallas[].sombra` *opcional*: `false` si no debe dar sombra del sol.
- `moviles[]`: `{tipo, nivel, x, y, z, giro, ancho, largo, alto, …}` en metros y radianes, `giro` como en `objetos`.
- `giro`: radianes alrededor de `y`; con `giro = 0` el **frente** del objeto mira a `+z` (la cara que ve quien lo usa).
- Color de vértice `col`: `rgb` multiplica al color del material (suciedad, tono); `a` es oclusión de contacto (255 = libre).

## `ficha.json`

```jsonc
"luz": {
  "laminas": [{ "dia": "luz-dia-0.webp", "art": "luz-art-0.webp", "escala_dia": 3.1, "escala_art": 1.2 }],
  // La luz del exterior con la que se horneó, en las mismas unidades que las láminas. Con esto el navegador sabe
  // cuánto vale cada lámina a otra hora:
  "referencia": { "elevacion": 50, "azimut": 200,          // grados
                  "sol": [r,g,b],                           // irradiancia directa sobre un plano perpendicular al sol
                  "cielo": [r,g,b] }                        // irradiancia horizontal del cielo, a campo abierto, sin sol
},
"sondas": "sondas.bin",
"reflejos": [{ "id": "vestibulo", "nivel": "P0", "archivo": "reflejo-vestibulo.webp",           // día
               "archivo_art": "reflejo-vestibulo-art.webp",                                        // opcional, muy recomendable
               "escala": 2.0, "escala_art": 0.8, "centro": [x,y,z], "caja": [x0,y0,z0,x1,y1,z1] }] // caja = paredes, suelo y techo de esa zona
```

- `E` es **irradiancia** (la de un pase *Diffuse* con directa e indirecta y sin *Color*, multiplicada por π). Si horneas ese pase tal cual, pon
  `"unidad": "sobre_pi"` en `luz` y el navegador multiplica.
- El **sol directo no va** en `luz-dia`; sus rebotes, sí. En los reflejos sí puede verse el sol en el suelo.
- Panoramas: centro de la imagen hacia `+x`, y la derecha hacia `+z` (en Blender, cámara equirrectangular con giro `(90°, 0, −90°)`). Valor = radiancia.
- Láminas con al menos 4 píxeles de margen entre islas y relleno hacia fuera; origen de `uv1` abajo a la izquierda, como en Blender.

## `sondas.bin`

`gzip( "TFS1" · uint32 LE largo_cabecera · cabecera JSON · datos )`

```jsonc
{ "version": 1, "origen": [x0, z0], "paso": [4, 4], "nx": 40, "nz": 70,
  "alturas": [{ "nivel": "P0", "y": 0.6 }, { "nivel": "P0", "y": 2 }, { "nivel": "P0", "y": 5 }, …],    // y absoluta
  "direcciones": ["+x","-x","+y","-y","+z","-z"],     // normal de la cara
  "gamma": 2.2, "escala_dia": 3.1, "escala_art": 1.2,
  "dia": { "en": 0 }, "art": { "en": 0 },              // uint8, orden: altura · z · x · dirección · rgb
  "valida": { "en": 0 } }                              // uint8 por sonda: 0 = dentro de un muro o forjado; 255 = libre
```

## `objetos/modelos/<id>.bin`

Mismo `TFE1` con `mallas` en ejes propios: origen en el centro de la huella, a ras de suelo (colgados: en el punto de anclaje), frente hacia `+z`.

```jsonc
{ "version": 1, "id": "torno-paso", "mallas": [{ …, "lod": 0, "variante": null, "pieza": null }],
  "lod": [12, 45],                 // metros a los que se pasa a lod 1 y a lod 2 (opcional)
  "variantes": [{ "id": "adif", "hasta": "2027-01-01" }, { "id": "tenfe", "desde": "2027-01-01" }],
  "anima": { "tipo": "torno" },    // ver la tabla
  "piezas": { "hoja-izq": { "pivote": [x,y,z], "eje": [0,1,0], "mueve": "giro"|"desliza", "recorrido": 1.4 } } }
```

`variante: null` = la malla sale siempre. Si una variante lleva `desde`/`hasta` se elige sola por la fecha; si no, por el número de variante colocado.
Cada pieza que se mueve va en su propia malla, con `pieza` y su pivote; lo demás del objeto, en mallas sin `pieza`.

### Animaciones que hace el navegador

| `anima.tipo` | piezas (`pieza`) | qué hace |
|---|---|---|
| `escalera` | `peldano` (**uno solo**, en el origen, huella hacia `+z`), `pasamanos` (malla fija con `uv0.x` a lo largo) | reparte peldaños por el recorrido y los aplana en los embarques. Datos: `ancho`, `alto` (desnivel), `angulo` (30° o 35°), `plano` (metros llanos arriba y abajo) |
| `pasillo` | `paleta`, `pasamanos` | pasillo rodante |
| `ascensor` | `cabina`, `hoja-izq`, `hoja-der`, `cabina-hoja-izq`, `cabina-hoja-der` | sube y baja entre `paradas: [y0, y1…]` con puertas |
| `puerta` | `hoja-izq`, `hoja-der` (o `hoja`) | se abre al acercarse gente |
| `torno` | `hoja-izq`, `hoja-der` o `tripode` | paso de una persona |
| `rayosx` | `cinta` (uv a lo largo), `maleta` y `bandeja` (una de cada), `cortina` | las maletas entran y salen del túnel. Datos: `cinta: {z0, z1, y}` |
| `reloj` | `aguja-hora`, `aguja-minuto`, `aguja-segundo` (a las 12, pivote en el eje) | salto de minuto |
| `gira` | cualquiera | giro continuo, `vueltas` por segundo (ventiladores, radares) |
| `bandera` | `tela` (rejilla fina, uv 0-1 desde el mástil) | ondea |

Material `pantalla`: malla con `uv0` **de 0 a 1** (origen abajo a la izquierda) y `mallas[].pantalla = {"uso": "salidas"|"llegadas"|"anden"|"coche"|"hora"|"anuncio"|"plano", "ancho": m, "alto": m}`;
el navegador dibuja ahí los trenes reales. `anden` necesita además `via` en `objetos[].datos` o la deduce del andén más próximo.
Material `rotulo`: igual, con `mallas[].rotulo = {"texto": "…", "fondo": "#…", "letra": "#…"}`; si el rótulo ya va modelado o con textura, no hace falta.
Texturas propias de un objeto: `texturas/<nombre>.webp` y `mallas[].textura = "<nombre>"`, con `uv0` de 0 a 1.
