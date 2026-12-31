# Maqueta de ciudad: formato de los datos (versión 1)

Ficheros en `proyecto/dist/complementos/ciudad/datos/`:

- `indice.json`: qué estaciones tienen maqueta, en qué fichero y con qué procedencia.
- `<codigo>.bin`: una ciudad vista desde una estación. Es un binario propio **comprimido con gzip**
  (se abre con `DecompressionStream('gzip')`; no depende de cabeceras HTTP).

El formato es fijo. Si algún día cambia, cambiará la marca `TFC1`.

## 1. Sistema de coordenadas

Todo va en **metros este/norte respecto a un punto conocido** (`ref`, la parada de Renfe), no en el marco
local de la estación. Así, si el plano definitivo cambia de origen o de rumbo, los datos siguen valiendo:
el navegador aplica el `origin` y el `bearing` del plano que tenga delante.

`ref`, `kx` y `kz` son los mismos que usa `tools/planos/geometry.py`
(`kx = 111320·cos(lat)`, `kz = 111050`), de modo que la maqueta cae exactamente sobre el mapa de `urban.js`.

```js
// layout es el plano normalizado de estaciones/layout.js
const o = layout.origin || cab.marco.origen, b = (layout.bearing ?? cab.marco.rumbo) * Math.PI / 180;
const e0 = (o.lon - cab.ref.lon) * cab.kx, n0 = (o.lat - cab.ref.lat) * cab.kz;
const c = Math.cos(b), s = Math.sin(b);
const local = (e, n) => { e -= e0; n -= n0; return [-e * c + n * s, e * s + n * c]; };   // [x, z]
```

`+z` va según el rumbo, `+x` queda a la izquierda, `+y` arriba. El cambio es un giro sin espejo:
los anillos conservan su sentido visto desde arriba.

Las alturas se miden desde la rasante de la calle (cota 0). El terreno es plano, como la mesa de una maqueta.

## 2. Contenedor

Tras descomprimir:

| Bytes | Contenido |
| --- | --- |
| 0–3 | `TFC1` en ASCII |
| 4–7 | `L`, entero sin signo de 32 bits, little-endian |
| 8 … 8+L | cabecera JSON en UTF-8 |
| 8+L … fin | cuerpo: columnas de bytes, una detrás de otra |

`cab.columnas[nombre] = [desde, bytes]`, con `desde` contado **desde el principio del cuerpo**.
Una columna puede faltar o tener 0 bytes: trátalo como vacía.

Tipos usados en las columnas:

- **byte**: un byte por elemento.
- **varint**: entero sin signo LEB128 (7 bits por byte, el bit alto indica que sigue otro).
- **zigzag**: varint con signo, `v = (u >>> 1) ^ -(u & 1)`.

Unidad de longitud en todos los enteros: `cab.paso` = **0,25 m**.

**Regla única de las columnas `xy`:** pares (este, norte) en zigzag. Hay un solo cursor por columna, que empieza
en (0, 0) y **no se reinicia nunca**: cada vértice es la diferencia con el vértice leído justo antes, aunque
fuese de otro anillo o de otro edificio.

## 3. Cabecera

```jsonc
{
  "v": 1,
  "codigo": "60000", "ciudad": "mad", "nombre": "Madrid-Puerta de Atocha…",
  "ref": {"lon": -3.69089, "lat": 40.40644}, "kx": 84769.1, "kz": 111050,
  "paso": 0.25,
  "radio": 750,                       // m, alrededor de marco.origen
  "marco": {                          // origen y rumbo con los que se recortó la estación
    "origen": {"lon": -3.68934, "lat": 40.40508}, "rumbo": 139,
    "de": "plano"                     // "plano": sale de estaciones/planos; "osm": calculado, provisional
  },
  "n": {"edificios": 2140, "superficies": 61, "lineas": 320, "arboles": 1890},
  "columnas": {"ed.uso": [0, 2140], "…": [2140, 2140]},
  "alturaMaxima": 88,                 // m
  "marcas": [                         // edificios y monumentos para rotular, por orden de importancia
    {"nombre": "Museo Reina Sofía", "tipo": "museo", "e": -310.5, "n": 210.25,
     "alto": 24, "edificio": 812, "est": 0}   // edificio: índice en la tabla, o -1; est: 1 si el alto es estimado
  ],
  "fecha": "2026-12-31",
  "fuentes": ["catastro", "osm"]      // detalle y licencias en indice.json
}
```

`marcas[].tipo` ∈ `catedral`, `iglesia`, `torre`, `castillo`, `museo`, `teatro`, `estadio`, `mercado`,
`ayuntamiento`, `universidad`, `hospital`, `hotel`, `monumento`, `puente`, `plaza-toros`, `estacion`, `edificio`.
Trata cualquier otro valor como `edificio`.

## 4. Columnas

### Edificios (`N = n.edificios`)

| Columna | Tipo | Elementos | Significado |
| --- | --- | --- | --- |
| `ed.uso` | byte | N | bits 0–3 uso, bits 4–6 cubierta |
| `ed.marca` | byte | N | bit 0: altura estimada (no medida ni deducida de plantas reales) · bit 1: edificio señalado (tiene entrada en `marcas`) · bit 2: roza la huella de la estación (se ha recortado) |
| `ed.base` | varint | N | cota inferior; casi siempre 0. Distinta de 0 en volúmenes volados o cuerpos sobre un zócalo |
| `ed.alero` | varint | N | cota del alero, desde la rasante (incluye la base) |
| `ed.tejado` | varint | N | altura de la cubierta por encima del alero; 0 si es plana |
| `ed.anillos` | varint | N | número de anillos: 1 exterior + huecos (patios) |
| `ed.vertices` | varint | suma de `ed.anillos` | vértices del anillo, sin repetir el primero |
| `ed.xy` | zigzag | 2 × suma de `ed.vertices` | coordenadas |

Anillo exterior antihorario visto desde arriba con el norte arriba; patios en sentido horario.

**Uso:** 0 sin dato · 1 residencial · 2 oficinas · 3 comercial · 4 industrial · 5 equipamiento público ·
6 religioso · 7 cultural o monumento · 8 hotel · 9 transporte · 10 agrícola o auxiliar.

**Cubierta:** 0 plana · 1 dos aguas (cumbrera paralela al lado largo del rectángulo mínimo) ·
2 cuatro aguas o pabellón · 3 aguja o pirámide (vértice en el centro) · 4 cúpula · 5 bóveda de cañón (eje según el lado largo).
Las cubiertas 1, 2 y 5 solo se asignan a plantas casi rectangulares. Si no quieres modelarlas, extruye hasta
`alero + tejado/2` y no se nota.

### Superficies (`M = n.superficies`)

`sup.tipo` (byte, M), `sup.anillos` (varint, M), `sup.vertices` (varint), `sup.xy` (zigzag). Misma lógica que los edificios.

**Tipo:** 1 agua · 2 parque o jardín · 3 plaza o zona peatonal · 4 playa o arena.

### Líneas (`K = n.lineas`)

`lin.tipo` (byte, K), `lin.ancho` (varint, K, en pasos de 0,25 m), `lin.vertices` (varint, K), `lin.xy` (zigzag).

**Tipo:** 1 calle principal · 2 calle · 3 peatonal · 4 vía de tren en superficie · 5 tranvía o metro en superficie · 6 río o canal sin orillas dibujadas.

### Árboles (`A = n.arboles`)

`arb.xy` (zigzag, 2 × A) y `arb.forma` (byte, A): bits 0–5 alto en medios metros, bits 6–7 porte
(0 copa redonda · 1 cónico o columnar · 2 palmera · 3 arbusto).

## 5. Lector de referencia

```js
export async function leerCiudad(url) {
  const r = await fetch(url);
  if (!r.ok) return null;
  const flujo = r.body.pipeThrough(new DecompressionStream('gzip'));
  return descifrar(new Uint8Array(await new Response(flujo).arrayBuffer()));
}

export function descifrar(b) {
  if (b[0] !== 84 || b[1] !== 70 || b[2] !== 67 || b[3] !== 49) throw Error('No es una maqueta de ciudad.');
  const L = new DataView(b.buffer, b.byteOffset).getUint32(4, true);
  const cab = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + L)));
  const col = k => { const [d, n] = cab.columnas[k] || [0, 0]; return b.subarray(8 + L + d, 8 + L + d + n); };
  const varints = k => {
    const c = col(k), v = new Uint32Array(c.length); let n = 0, i = 0;
    while (i < c.length) { let x = 0, d = 0, y; do { y = c[i++]; x |= (y & 127) << d; d += 7; } while (y & 128); v[n++] = x >>> 0; }
    return v.subarray(0, n);
  };
  const coords = k => {                      // Float32Array [e0, n0, e1, n1…] en metros
    const u = varints(k), v = new Float32Array(u.length); let e = 0, n = 0;
    for (let i = 0; i < u.length; i += 2) {
      e += (u[i] >>> 1) ^ -(u[i] & 1); n += (u[i + 1] >>> 1) ^ -(u[i + 1] & 1);
      v[i] = e * cab.paso; v[i + 1] = n * cab.paso;
    }
    return v;
  };
  const poligonos = p => ({anillos: varints(p + '.anillos'), vertices: varints(p + '.vertices'), xy: coords(p + '.xy')});
  return {
    cab,
    edificios: {uso: col('ed.uso'), marca: col('ed.marca'), base: varints('ed.base'), alero: varints('ed.alero'),
      tejado: varints('ed.tejado'), ...poligonos('ed')},
    superficies: {tipo: col('sup.tipo'), ...poligonos('sup')},
    lineas: {tipo: col('lin.tipo'), ancho: varints('lin.ancho'), vertices: varints('lin.vertices'), xy: coords('lin.xy')},
    arboles: {forma: col('arb.forma'), xy: coords('arb.xy')}
  };
}

// Recorrido: a = anillo, p = vértice
let a = 0, p = 0;
for (let i = 0; i < cab.n.edificios; i++) {
  const anillos = [];
  for (let k = 0; k < ed.anillos[i]; k++) { const n = ed.vertices[a++]; anillos.push(ed.xy.subarray(2 * p, 2 * (p + n))); p += n; }
  const alero = ed.alero[i] * cab.paso, uso = ed.uso[i] & 15, cubierta = ed.uso[i] >> 4 & 7;
}
```

El mismo lector, probado en Node, está en `lector.mjs` en esta carpeta.

## 6. `indice.json`

```jsonc
{
  "v": 1, "fecha": "2026-12-31",
  "licencias": {"catastro": {"titulo": "…", "url": "…", "texto": "…"}, "osm": {}, "…": {}},
  "estaciones": {
    "60000": {"archivo": "60000.bin", "ciudad": "mad", "nombre": "…", "bytes": 71234,
              "edificios": 2140, "reales": 97,          // % de edificios con altura real (plantas o metros)
              "fuentes": {"catastro": 2010, "osm-altura": 4, "osm-plantas": 61, "estimada": 65}},
    "18000": {"archivo": "60000.bin", "igual": "60000"} // estación vecina: mismos datos, su propio origin
  }
}
```

Busca siempre por `estaciones[codigo].archivo`: las estaciones vecinas comparten fichero.

## 7. Consejos para el módulo

- Los edificios que pisan la estación ya están quitados con el plano publicado (`marco.de = "plano"`) o con la huella
  de OSM (`"osm"`). Si `layout` es más nuevo, descarta además los que caigan dentro de `halls`, `roofs`, `platforms` y `tracks`.
- Los edificios van ordenados por zonas (curva de Morton), así que un tramo contiguo de la tabla es un trozo contiguo de ciudad.
- Las superficies y las líneas duplican lo que ya pinta `urban.js` hasta unos 500 m; sirven para continuar el mapa más allá.
