# Edificios singulares: guía del banco

> **Qué lugar ocupa esto.** Las diez estaciones principales se están rehaciendo en Blender con luz horneada (`tools/estaciones3d/CONTRATO.md`). Estos módulos pesan unos 20 KB, no necesitan horneado y sirven para las demás y como respaldo mientras un modelo no esté o no cargue. El banco sirve igual para comparar contra la foto.

Cada edificio es **un fichero**: `dist/complementos/estaciones/edificios/<estilo>.js`. No hace falta tocar nada más.

```js
import * as S from '../superficies.js';
import {paired} from '../../../estaciones/structure.js';

export const codigos=['14223'];      // estaciones que lo usan aunque su plano diga «modern» o «classic»
// export const borrador=true;       // mientras no quieras que llegue al juego; el banco lo carga igual

export function hall(base,cover,layout,r,minuto){      // un rectángulo de layout.halls
  const piedra=S.acabado(base.look,'sillar',{color:'#d9cdb2'});
  paired(base,cover,r,()=>{                            // desde aquí, coordenadas locales de r
    S.porCaras(cover,r,(ancho,cara)=>{                 // y en cada cara: x a lo largo, y arriba, +z hacia fuera
      S.muro(cover,{largo:ancho,alto:r.h,mat:piedra,huecos:S.fila(7,{largo:ancho,y:1,w:1.6,h:2.6,arco:'medio'})});
    });
  });
  return true;                                         // false: que lo dibuje la reserva de ChatGPT
}
export function roof(base,cover,layout,r,minuto){return false}   // un rectángulo de layout.roofs
export const vistas=layout=>({portada:[[0,2,-60],[0,8,-20],50]}); // opcional: [ojo, objetivo, campo]
```

`edificios/delicias.js` es el ejemplo completo: 79.500 triángulos, medido sobre la planta y la sección del estudio. `estaciones/historic.js` es el que propuso ChatGPT.

## Banco

```sh
cd /home/user/putarenfe/iberia-ferroviaria/proyecto/tools/complementos
node banco.mjs 04040                              # rápido: una vista, unos 5 s
node banco.mjs 04040 --vistas=fachada,vestibulo   # las que digas; salen en hoja.jpg todas juntas
node banco.mjs 04040 --camara=40,3,-90/0,8,-20/50 # ojo / objetivo / campo; varias separadas por «;»
node banco.mjs 04040 --solo --vistas=tres-cuartos # sin gente, trenes ni muebles: para volúmenes
node banco.mjs 04040 --completo                   # todo, de día y de noche. Antes de entregar
node banco.mjs 04040 --reserva                    # lo que se vería sin tu módulo
node banco.mjs 04040 --visor                      # el visor definitivo del juego, con su interfaz
node banco.mjs muestrario --vistas=acabados,huecos,arcos,bovedas,cerchas,cubiertas,detalles
```

- Vale el código de la estación, el estilo (`santander`) o la ruta de un plano JSON. Coge siempre el motor y los planos **últimos de `origin/main`** (en `/home/user/cache/chatgpt/motor-…`), no los del árbol.
- Pide turno solo; no antepongas `turno.sh`. Guarda en `/home/user/qa/estaciones/<id>/`.
- Imprime triángulos por pieza, llamadas, materiales y cualquier error del módulo con su traza. Si pone `RESERVA`, tu función ha devuelto `false` o ha fallado.
- La luz es la del visor: sol real según latitud, `bearing`, fecha y hora. `--minuto=1100` da la tarde; `--sol=200` lo fuerza.
- **Busca primero los planos del arquitecto.** En su web suele haber planta, sección y fotos de obra; con eso Delicias salió a la primera, y las fotos de Commons solo sirvieron para comprobar.
- `python3 fotos.py lista|busca|baja|hoja` trae fotos de Commons a `/home/user/qa/estaciones/<id>/ref`. Commons nos limita a todos: baja pocas y elegidas.
- ChatGPT ya ha publicado 156 planos, con todos nuestros estilos. Si te faltara uno, `python3 plano_provisional.py --id NOMBRE --lat … --lon … --estilo …` lo saca de OpenStreetMap: rumbo, vías, andenes y huella reales; alturas y accesos inventados.

## Ejes, base y cubierta

- Metros, Y arriba. `r.x, r.y, r.z` es el centro del rectángulo en el suelo; `r.w` va en x, `r.d` en z, `r.angle` en grados. Los andenes son paralelos a z y su superficie es el nivel; el carril está a −0,68.
- La fachada principal del plano suele ser la cara `-z` (`frente`). Compruébalo con `layout.features` de tipo `entry` y con la foto.
- **`base`**: pilares y lo que deba seguir a la vista en sección. **`cover`**: cubierta, fachadas y cerchas altas; se oculta al cortar.
- La losa del suelo, los andenes, las vías, la gente, los controles y los rótulos interiores ya los pone el visor. No los repitas ni tapes los accesos (`entry`, `gate`, `escalator`, `lift`): deja hueco en el muro.
- Un nivel puede tener varios `halls`: `hall` se llama una vez por cada uno. Si modelas todo el edificio de una vez, hazlo en el mayor y en los demás devuelve `true` sin dibujar.
- No pongas pilares en las vías: `layout.platforms` dice dónde caben.

## Ayudas de `superficies.js`

| Para | Función |
| --- | --- |
| Superficie cualquiera, suave o con cantos vivos (`arista` en grados) | `rejilla`, `superficie(b,(u,v)=>[x,y,z],{grosor})`, `reglada`, `facetada`, `revolucion` |
| Bóvedas y cúpulas | `boveda({tipo:'medio'\|'rebajado'\|'eliptico'\|'apuntado'…})`, `cupula`, `casquete`, `cono` |
| Muro con huecos recortados, jambas, carpintería, vidrio, recercado, reja, puerta | `muro`, `hueco`, `fila`, `contornoHueco`, `caraConHuecos` |
| Arcos y arquerías: medio, rebajado, eliptico, carpanel, parabolico, catenaria, apuntado, herradura, herradura-apuntada, lobulado, conopial | `perfilArco`, `arco({dovelas,color,color2,clave})`, `arqueria`, `soporte({orden})` |
| Cornisas, impostas, zócalos, aleros, canalones | `cornisa(b,camino,{perfil,vuelo,alto,y})`, `moldura` con perfil propio, `denticulos`, `planta(w,d)` |
| Estructura metálica | `viga` (`forma:'perfilI'`), `tubo`, `cercha`, `celosia`, `cuchillo`, `arcoCelosia`, `arcoDeDion`, `mallaEspacial` |
| Cubiertas | `tejado({tipo:'dos'\|'cuatro'\|'mansarda'\|'pabellon'\|'una'})`, `pano`, `lucernario`, `marquesina` |
| Cerramientos | `muroCortina`, `lamas`, `bloque` (caja con UV en metros), `extruir`, `balaustrada` |
| Detalle | `reloj` (hora del juego), `letras` (corpóreas), `relieve`, `vidriera` + `emplomado` |
| Repetir una pieza cientos de veces en una sola llamada | `registrar(look,'mi-pieza',()=>geometría)` y luego `b.solid('mi-pieza',x,y,z,w,h,d,color,mat)` |

Acabados: `S.acabado(look,nombre,opciones)` con `ladrillo sillar mamposteria azulejo teja pizarra zinc hormigon estuco terrazo marmol hidraulico losa madera chapa celosia adoquin`. Las opciones de cada uno están en su línea de `acabados.js`. Para un dibujo tuyo, `materialPropio`. Pásales color `0xffffff`: otro color los tiñe. Los nombres del visor (`steel metal aluminium glass skylight window paint concrete granite brick corrugated light`) siguen valiendo.

## Presupuesto

- **120.000 triángulos** por edificio, sumando todas sus piezas. Un `box` son 12, un `column` 48, una `barra` 10, un `tube` 24.
- Una llamada de dibujo por pareja forma-material y Batch. Con unos 10 materiales por edificio va bien; no crees un acabado por color, tiñe el que tengas.
- Como mucho 6 acabados propios de 1024 px. `look.detailed` es `false` en móviles: reduce repeticiones con `b.detailed`.
- Los materiales de `acabado`, `vidriera` y `registrar` se liberan con el Look. No crees materiales sueltos.

## Entregar

```sh
node registrar.mjs     # comprueba que cada módulo se importa y reescribe registro.js; nadie lo edita a mano
/home/user/herramientas/subir.sh "Santander: fachada y cubierta reales" iberia-ferroviaria/proyecto/dist/complementos/estaciones
```

De `dist/complementos/estaciones` se sube **la carpeta entera**, para que el registro y los módulos casen. De `tools/complementos`, en cambio, solo tus ficheros: hay carpetas de otros a medio hacer. Si tu módulo aún no está presentable, `export const borrador=true`.

## Errores ya encontrados

- **Pon la cámara donde estaba el fotógrafo.** Con `vistas` y el mismo encuadre que la foto, los errores de proporción saltan solos: así se vio que los lucernarios de Delicias llegaban hasta la punta este.
- Lo que tape las vías al cortar va en `cover`, aunque sea un suelo: una galería en `base` ocultaba la vía 1 en la vista «Andenes» del visor. Míralo con `--visor --vistas=platforms,cut`.
- Un forjado que acaba en el mismo plano que la fachada asoma por delante de ella. Retranquéalo 1 m.
- Los volados sobre andén, a más de 2 m del eje de la vía y sin pilares en el borde.
- En las vistas interiores de naves de 400 m aparecen puntos blancos en línea recta. Salen igual con `--reserva`, así que no son de tu módulo; la causa no está comprobada.

- `b.box` con un acabado estira la textura: los UV de la caja van de 0 a 1. Usa `bloque`, `muro`, `b.wall` o `b.floor`.
- `b.beam` no controla el giro de la sección. Para perfiles rectangulares inclinados usa `viga`, que orienta el canto hacia arriba.
- Dos caras a la misma cota parpadean. Separa al menos 1 cm de cerca y 5 cm en cubiertas que se ven a 400 m.
- Los `BoxGeometry` finos (menos de 4 cm) desaparecen en las vistas aéreas; allí manda la silueta.
- `light` no ilumina, solo brilla. De noche `muro` ya enciende parte de las ventanas (`encendido:0…1`).
- Todo lo transparente va sin escribir en profundidad: no apiles más de dos vidrios.
- El sol del visor deja en sombra las fachadas a norte. Es así de verdad: gana contraste con relieve, no aclarando colores.
