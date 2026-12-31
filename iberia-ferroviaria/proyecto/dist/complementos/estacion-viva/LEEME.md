# Estación viva

La lógica que convierte una estación en algo que se gestiona. ESM puro: sin DOM, sin red, sin reloj y sin azar. Con las mismas entradas sale siempre lo mismo. Nada de lo que recibe se modifica.

- **Ver funcionando:** `demo.html` (con cualquier servidor estático). Si `estaciones/planos/` está al lado, deja elegir cualquiera de sus planos.
- **Pruebas:** `node estacion-viva-test.mjs`, desde `proyecto/`. Tardan unos 20 segundos.

```js
import {evaluarEstacion} from '../complementos/estacion-viva/index.js';

evaluarEstacion({viajerosDia: 73151, salidasDia: 190, andenes: 8, controles: 9, locales: 55, nivel: 3});
// {capacidadDia: 82285, colaMin: 2.38, ocupacion: 0.7878, ingresosDia: 121752, satisfaccion: 78.8}
```

## La función que pediste

`evaluarEstacion({viajerosDia, salidasDia, andenes, controles, locales, nivel, hora, punta})` devuelve siempre esas cinco claves y siempre números finitos, aunque le llegue basura.

| Entra | Unidad | Nota |
|---|---|---|
| `viajerosDia` | personas al día | suben más bajan, como en las estadísticas |
| `salidasDia` | trenes al día | |
| `andenes` | andenes físicos | si no das `vias`, se suponen 1,85 por andén |
| `controles` | carriles de escáner | 0 si no hay control |
| `locales` | tiendas | de 95 m² |
| `nivel` | 0 a 5 | de apeadero a Chamartín reformada |
| `hora` | 0 a 24, decimal | sin ella, la peor hora del día |
| `punta` | `true` o multiplicador | `true`: la peor hora. `1.55`: un 55 % más de gente |

| Sale | Unidad | Nota |
|---|---|---|
| `capacidadDia` | personas al día | la de la pieza más estrecha. No depende de cuánta gente haya hoy |
| `colaMin` | minutos | control más tornos |
| `ocupacion` | 0 a 1 o más | 1 es el aforo de confort de Adif AV (0,5 personas/m²) o el del andén, el que esté peor |
| `ingresosDia` | euros al día | viajeros, locales, publicidad y aparcamiento. Sin ayudas públicas |
| `satisfaccion` | 0 a 100 | con `hora`, la de ese momento; sin ella, la del día |

Conviene pasar también `tipo`: `'av'`, `'mixta'`, `'cercanias'`, `'regional'` o `'apeadero'`. Si falta, con controles se supone `'av'` y sin ellos, `'regional'`. Una estación de Cercanías tratada como regional sale mal.

Todo lo demás es opcional y se deduce de `nivel` y `andenes`: `vestibuloM2`, `vias`, `largoAnden`, `tornos`, `ascensores`, `mecanicas`, `climatizacion`, `paneles`, `aseos`, `limpieza`, `renta`, `turnos`, `dia`, `temperatura`, `retraso`… La lista completa, con sus límites, está en `completar()`, en `modelo.js`.

## De tus planos a una estación

```js
import {estacionDesdePlano, evaluarEstacion} from '../complementos/estacion-viva/index.js';

const plano = await (await fetch('estaciones/planos/51003.json')).json();
const santaJusta = estacionDesdePlano(plano, {viajerosDia, salidasDia});   // lo que dé tu partida manda
```

Lee andenes, vías, vestíbulos, escaleras, ascensores, tornos, control y tiendas del plano. Si no le das viajeros, usa los de 2024 para las 41 estaciones de tus planos que salen en el anuario y estima las demás por sus vías. El campo `origen` dice cuál de las tres cosas ha hecho. La tabla está en `VIAJEROS_2024`.

## Una partida

```js
import * as E from '../complementos/estacion-viva/index.js';

let s = E.crearEstacion({...santaJusta, precioSuelo: 2100});   // JSON puro: se guarda tal cual, ocupa 1,5 KB
s = E.encargarMejora(s, 'carril-control');      // se paga al firmar; si falta algo, lanza Error con el motivo
s = E.fijarPolitica(s, {renta: 1.2, limpieza: 1.5, turnos: 'medidos', suelo: 'protegido'});
if (s.evento) s = E.decidirEvento(s, 'refuerzo').estado;
const {estado, informe} = E.avanzarMes(s);      // informe: euros, viajeros, cola, avisos y suceso del mes que entra
s = estado;
```

**Si tu partida ya lleva la caja y la demanda**, no uses `avanzarMes`: quédate con `evaluarEstacion`, `simularDia`, `mejoras`, `aplicarMejora` (sin caja ni plazos), `evolucionBarrio` y `valoraciones`, y pásales el estado que quieras.

| Función | Devuelve |
|---|---|
| `detallarEstacion(estado)` | todo lo que hay detrás de las cinco cifras: notas por apartado, costes, ventas, cuello de botella, nivel de Fruin |
| `perfilHorario(tipo, dia)` | 24 fracciones del día: `total`, `subidas`, `bajadas`, `trenes`. Suman 1 |
| `simularDia(estado, {incidencias})` | `serie` de 96 cuartos de hora, `avisos` y `resumen` |
| `mejoras(estado)` | 21 inversiones con coste, plazo, requisitos y efecto medido |
| `consejos(estado, n)` | lo que más duele y cuánto se arregla con qué |
| `evolucionBarrio(estado, meses)` | vivienda, oficinas, comercio y hoteles en m², `densidad` 0-1, €/m², vecinos y captura de valor |
| `retos(estado)`, `cobrarReto(estado, id)` | cuatro cadenas de cuatro pasos |
| `fichaEvento(estado, id)`, `decidirEvento(estado, id)` | 17 sucesos; cada decisión trae su coste y su previsión |
| `valoraciones(estado, {n, hora, semilla, anteriores})` | frases de viajeros con autor y estrellas |

### Un día

```js
const dia = E.simularDia({...s, dia: 'puente'}, {incidencias: [
  {tipo: 'retraso', desde: 480, hasta: 600, minutos: 20},     // minutos desde medianoche
  {tipo: 'control', desde: 420, hasta: 720, carriles: 2}]});
dia.serie[31];    // 07:45 → {llegadas, suben, bajan, trenes, carriles, cola, colaMin, dentro, enAnden, ocupVestibulo, ocupAnden, situacion…}
dia.avisos[3];    // {hora: '07:15', zona: 'control', gravedad: 'serio', texto: 'La cola del control pasa de 12 min a las 07:15.'}
```

`dentro`, `enAnden`, `cola` y `carriles` sirven para poblar el visor: son las personas que hay a esa hora y los carriles que tienen vigilante. `dia` puede ser `medio`, `laborable`, `viernes`, `sabado`, `domingo` o `puente`.

### Una mejora

```js
{id: 'carril-control', nombre: 'Un carril más de control', coste: 420000, plazo: 2, disponible: true,
 requisitos: [{texto: '55 m² libres en el vestíbulo', cumplido: true}],
 efecto: {nombre: 'Cola en un viernes', unidad: 'min', antes: 9.7, despues: 7.1, mejora: 2.6},
 satisfaccion: 2.2, balanceInmediato: -500, balanceDia: 1288, retornoMeses: 11}
```

`efecto` no está escrito a mano: se calcula con la estación antes y después. `coste` ya descuenta la ayuda pública (`costeTotal`, `ayuda`). `balanceDia` cuenta los viajeros que acabará atrayendo; `balanceInmediato`, no.

### El barrio en la maqueta

```js
const {nueva, altura, uso, plantas} = E.parcelaViva({id: idDeLaHuella, distancia: metrosALaEstacion, barrio: s.barrio});
```

`altura` multiplica la de hoy. Cada parcela tiene su turno fijo: al crecer el barrio aparecen siempre las mismas, primero las cercanas, y ninguna desaparece al crecer más.

### Lo que dicen

Guarda las últimas 30 y devuélvelas en `anteriores`: así no se repiten. Cada frase lleva su condición, así que nadie se queja de una cola que no existe.

```js
const nuevas = E.valoraciones(s, {n: 3, semilla: s.fecha, anteriores: vistas.slice(-30)});
```

## Qué decide el jugador

- **Carriles o tiendas.** Cada carril quita 55 m² y cada mostrador, 18. El vestíbulo es el mismo.
- **Turnos.** Todo abierto es cómodo y caro. Los justos ahorran un tercio de vigilancia y dejan 9 minutos de cola.
- **Renta.** Alta, ingresas más por metro y se bajan persianas.
- **Limpieza.** No se nota el mes que la quitas. Se nota a los dos años, en la satisfacción y en las reparaciones.
- **Suelo.** A precio de mercado entra dinero y se van los vecinos. Protegido, al revés.
- **Obras.** Dan espacio mañana y vallas hoy. Una de cada cuatro se retrasa; con los vecinos en contra, una de cada dos.
- **Ahorrar.** La central se lleva la mitad del beneficio y va barriendo lo que pase de dos años de gastos.

`contrato` es una ayuda diaria fija que se calcula al crear la estación y cubre las pérdidas heredadas, no las nuevas. Sin ella, 20 de los 78 primeros planos quebraban sin que nadie tocara nada.

Las pruebas juegan diez años con seis estrategias en ocho estaciones, y diez años sin tocar nada en todos los planos. Nadie quiebra por no hacer nada, y encargar siempre la obra más cara deja menos caja que elegir.

Aparte, con diez de tus planos comparé otras formas de jugar. Ninguna gana en todo:

- **Lo más rentable primero** es de lo que más caja deja.
- **Lo que más gusta por euro** atrae más viajeros y más fama que lo rentable y casi siempre deja peor a los vecinos. En ocho de los diez planos acaba con menos caja que lo rentable. En Sants y en Logroño acaba con más: ahí el único freno son los vecinos, y quizá convenga apretar.
- **No hacer obras y limpiar a fondo** deja a los vecinos más contentos y rinde bien en estaciones holgadas. En las que ya van llenas, como Valladolid, pierde viajeros.

## Lo que es dato y lo que no

**Con fuente**, citada en la cabecera de `modelo.js` y de `barrio.js`: viajeros por estación, aforo de las salas de embarque y sus cuatro situaciones, metros por persona en andén, paso por tornos y escaleras, ingresos por alquileres de Adif, coste y tamaño de la obra de Chamartín, ingresos por plaza de aparcamiento, prima de vivienda y locales cerca de una estación.

**Hipótesis o criterio de juego:**

- Los 480 viajeros por hora y carril de control. Adif no publica el dato.
- La forma de los perfiles horarios y los factores de viernes, domingo y puente.
- Los costes de cada mejora, salvo el orden de magnitud de las grandes obras.
- El peso de cada apartado en la satisfacción y cuántos viajeros atrae cada punto.
- La parte útil del vestíbulo de un plano (40 % de la huella) y las Cercanías por estación.
- El 10 % de captura de valor, dentro del 5 al 15 % de la Ley de Suelo.

## Rendimiento

Medido en una máquina compartida y sin GPU: `evaluarEstacion`, 0,1 ms; `avanzarMes`, 0,2 ms; `simularDia`, 0,8 ms; `mejoras` y `consejos`, 2 ms cada una. Estas dos, mejor al abrir la ficha que en cada fotograma.
