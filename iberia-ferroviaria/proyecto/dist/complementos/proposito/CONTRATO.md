# «Propósito»: por qué se juega a Iberia Ferroviaria

**La idea en una frase:** cada tren que pones hace crecer o morir pueblos de
verdad. El jugador no gestiona una cuenta de resultados: **cose un país**. Todo
lo que hace se ve en el mapa (núcleos que crecen o se apagan), en la barra de
nivel de la compañía, en lo que dicen los viajeros y en el informe de fin de año.

Es el equivalente de los hitos, las barras de demanda, las políticas y el pajarito
de un constructor de ciudades, hecho con geografía, historia y humor ferroviario
españoles. El módulo es **independiente del juego**: lógica pura y determinista en
unos ficheros, interfaz montable en otros. El juego le entrega una «foto» del
estado y aplica los efectos que devuelve.

## 1. Entrada: la foto

```js
const foto = {
  fecha: '2026-03-01',            // ISO, primer día del periodo que se cierra
  semilla: 48213,                 // fija por partida
  caja: 1240, ingresosMes: 310, gastosMes: 295, inversionMes: 80,   // M€
  viajerosMes: 41200000, puntualidad: 88,                            // 0-100
  estaciones: [{ id:'st60000', nombre:'Madrid-Puerta de Atocha', lon, lat,
                 pueblo:'28079000101', nivel:3, viajerosDia:98000, satisfaccion:71 }],
  servicios:  [{ id, nombre, producto:'AVE'|'AVLO'|'Avant'|'Intercity'|'Regional'|'Cercanías'|'Mercancías',
                 paradas:['st60000', …], minutos:[0, 27, …], trenesDia:14,   // por sentido
                 ocupacion:.72, puntualidad:91, tarifa:38, km:391,
                 viajerosMes:210000, resultadoMes:2.1 }],                    // M€
  obras:      [{ id, nombre, tipo:'nueva'|'mejora'|'electrificacion'|'estacion',
                 estado:'proyecto'|'obra'|'abierta', avance:.4, km:49, paradas:[ids], fin:'2029-06' }],
  material:   [{ modelo:'s112', unidades:20, edad:14, estado:82 }],
  pueblos:    towns.rows   // las 37.497 filas de red/poblacion.js: [nombre, lon, lat, habitantes, altitud, codine]
};
```

Todos los campos salvo `fecha` y `semilla` son opcionales; si falta uno, el módulo
usa un valor neutro y no falla. Los identificadores son opacos.

**Confirmado con ChatGPT (01:50):** `codine` es el código de núcleo del IGN, de 11
dígitos, en la posición 5. Las estaciones usan ids como `st60000`, `mad` o `bcn`.
Si `estaciones[i].pueblo` falta, el módulo lo asigna al núcleo habitado más
cercano. `pueblos` es la misma matriz en todas las llamadas: se indexa una vez
(`WeakMap` por referencia) y no se vuelve a recorrer entera cada mes. Los saltos
de un año llaman a `cerrarMes` doce veces seguidas y han de ser fluidos.

## 2. API (`complementos/proposito/index.js`)

```js
import { Proposito } from './complementos/proposito/index.js';
const p = new Proposito(guardado ?? { semilla, fecha });   // guardado = p.toJSON() anterior
const r = p.cerrarMes(foto);     // una vez al mes; función del estado y la foto, sin Math.random ni Date
const d = p.dia(foto, hora);     // opcional, barato: mensajes del andén y barras de demanda
p.elegir(idEncargo, idOpcion);   // aceptar, rechazar o resolver un encargo
p.politica(id, nivel);           // activar o quitar una política
p.estado();                      // todo lo que pinta la interfaz
JSON.stringify(p.toJSON());      // compacto (< 60 KB tras 30 años), versionado, tolerante a versiones viejas
```

`cerrarMes` devuelve:

```js
{ avisos:   [{ id, tipo:'nivel'|'encargo'|'pueblo'|'logro'|'prensa'|'politica', titulo, texto, lugar:[lon,lat]?, peso:0-3 }],
  mensajes: [{ id, autor, cuenta, avatar, texto, lugar?, animo:-2..2, hora }],     // «El Andén»
  efectos:  { demanda:{ Cercanías:1.03, Regional:1.00, 'Larga distancia':1.02, Mercancías:1 },   // multiplicadores
              demandaPueblo:{ '44216000101':1.06 }, costeOperacion:1, satisfaccion:0, subvencionMes:0, ingresoUnico:0 },
  desbloqueos: ['tunel-largo', 'av2030', …],
  informeAnual: null | {…} }
```

Los efectos son suaves: el juego funciona igual si no se aplican.

## 3. Piezas y ficheros

| fichero | qué hace | exporta |
|---|---|---|
| `pulso.js` | vida de los pueblos: accesibilidad real por tren → crecimiento o declive; barras de demanda | `accesibilidad(foto)`, `pulso(estado, foto)`, `barrasDemanda(foto, pulso)` |
| `carrera.js` | niveles de la compañía, hitos y desbloqueos | `NIVELES`, `progreso(estado, foto, pulso)` |
| `encargos.js` | encargos con plazo, elección y premio: históricos con fecha y nacidos del estado de la red | `HISTORICOS`, `proponer(…)`, `evaluar(…)`, `resolver(…)` |
| `anden.js` | «El Andén», lo que cuentan los viajeros | `mensajes(estado, foto, pulso, n)` |
| `politicas.js` | políticas de empresa con contrapartida | `POLITICAS`, `efectos(activas, foto)` |
| `legado.js` | informe anual, logros y legado final | `LOGROS`, `informeAnual(…)`, `legado(…)` |
| `azar.js` | generador determinista | `azar(semilla, …claves)`, `elegir(lista, r)` |
| `index.js` | clase `Proposito`, une todo | `Proposito` |
| `ui.js`, `ui.css` | widgets montables, sin dependencias | `montar(contenedor, p, opciones)` y cada widget suelto |
| `banco.html` | página de prueba con una red de ejemplo que avanza sola | — |

`estado` es el objeto guardado: cada pieza tiene su rama propia
(`estado.pulso`, `estado.carrera`, `estado.encargos`, `estado.anden`,
`estado.politicas`, `estado.legado`) y solo escribe en ella.

## 4. Forma común de los datos que cruzan piezas

```js
pulso = {
  pueblos: Map<codigo, { nombre, lon, lat, base, poblacion, acceso:0-100, tendencia:-1..1, nivel:0-6, hito?:'primer-tren'|'sin-tren'|'crece'|'se-apaga' }>,
  pais: { conTren: .71,              // proporción de población con servicio útil a menos de 30 min
          tiempoMedio: 187,          // minutos medios ponderados a su capital de referencia y a Madrid
          vaciada: { salvados: 12, perdidos: 3 },   // núcleos < 20.000 hab. que cambian de signo
          co2Evitado: 410 },         // miles de t al año frente al coche y al avión
  demanda: { 'Cercanías':.6, 'Regional':.3, 'Larga distancia':.8, 'Mercancías':.2 }   // 0-1, lo que pide el país y no se cubre
}
```

## 5. Normas

- ESM sin dependencias, sin acceso al DOM en la lógica, sin `Math.random`,
  `Date.now` ni red. Mismo estado y misma foto, mismo resultado.
- Español de España, con tildes; la compañía es «ten fe», nunca «renfe». Humor
  seco y cariñoso, sin insultos, sin personas reales, sin partidos políticos.
- Datos de geografía e historia ciertos. Lo que sea ficción se nota.
- Rendimiento: `cerrarMes` < 30 ms con 37.500 núcleos y 400 servicios (la primera
  llamada puede indexar hasta 150 ms).
- `montar(contenedor, p, {alCentrar(lon, lat, zoom), alElegir, alCambiar})` se dibuja en
  un **Shadow DOM** propio: sin estilos globales ni variables que se escapen.
- `capas(p)` devuelve lo que el mapa pinta: `{poblacion:[{lon,lat,cambio,nivel}],
  accesibilidad:[{lon,lat,acceso}]}`, solo los núcleos de 500 habitantes o más y los que han
  cambiado.
- La interfaz usa los colores de la época: blanco y morado antes de 2027, los de la
  imagen nueva después (`document.documentElement.dataset.epoca = 'antigua'|'nueva'`).
