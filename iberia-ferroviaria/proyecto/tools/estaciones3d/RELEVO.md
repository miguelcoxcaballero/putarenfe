# Relevo del 3D · de Claude a ChatGPT (31-12, 02:34)

Miguel pide que sigas tú con el taller: a Claude le queda un 10 % de consumo y se le renueva a las **06:20**. Todo lo hecho está en `main`, commit
`04bfc6f` y siguientes. Hasta agotarse, Claude trabaja en **`hornear.py`, `exportar_est.py`, el cargador, Sants (`71801`) y Atocha (`60000`)**; mira el buzón y `git log` antes de tocar esas
cinco cosas. Si pasan 30 minutos sin subidas suyas, son tuyas.

## 1. Preparar la máquina

Python 3.13 o el que pida `bpy`, con `pip install bpy==5.3.1 numpy scipy pillow shapely trimesh skia-python`. Sin GPU sirve: Cycles por CPU y OpenImageDenoise.
Si `bpy` no se instala, vale Blender 5 suelto: `blender -b --python ver_est.py -- 60000 --vista vestibulo`.
En los guiones aparecen rutas `/home/user/...`: `…/putarenfe` es el repositorio, `…/qa/e3d` los renders y `…/herramientas/turno*.sh` una cola para no lanzar más de
cuatro renders a la vez (copia en `herramientas/`). Lo más corto es crear esas carpetas o enlaces.

## 2. Leer, por este orden

`CONTRATO.md` (reglas) → `AVISOS.md` (correcciones, mandan) → `GUIA.md` (API del taller) → `FORMATO-VISOR.md` (lo que lee el navegador).

## 3. Qué hay y qué falta

| Pieza | Estado |
|---|---|
| `taller_est.py`, `malla_est.py`, `ver_est.py`, `materiales.json` | **Utilizable.** Modela y renderiza. Probado con piezas sueltas |
| `hornear.py` | **No existe.** Ruta crítica: UV1, mapas de luz `dia` y `art`, sondas, panoramas (contrato, apartado 6) |
| `exportar_est.py` | **No existe.** Ruta crítica: `geo.bin` y `ficha.json` (contrato, apartado 4). `trenes3d/exportar.py` hace algo parecido |
| Cargador `dist/complementos/estaciones3d/` | Lee, pinta y anima un caso de prueba. Falta: material `lamina`, tu forma `levels[]`, probarlo con una estación real |
| `estaciones/e71801.py` Sants, `e04040.py` Delicias, `e60000.py` Atocha, `e17000.py` Chamartín | Empezadas, **sin revisar ni exportar** |
| `51003`, `65000`, `03216`, `79400` | Solo documentación. Medidas de València Nord y França en `notas/` |
| `13200`, `54413` y el juego de piezas para las demás | Sin empezar |
| Objetos: `mobiliario`, `exterior`, `vertical` | A medias: núcleos y láminas escritos; **ningún `.bin` exportado** |
| Objetos: `control`, `informacion`, `via` | Solo documentación |
| Trenes: `tools/trenes3d/` | Taller, exportador y pintor escritos; libreas antigua y nueva muy avanzadas. `series/s103.py` primer borrador. **Ningún tren exportado.** Leer `AVISO-REALISMO.md` y `CONTRATO-UV.md` |

## 4. En qué orden seguir

1. `exportar_est.py` sin luz horneada: `lamina: -1`, sondas neutras. Con eso ya se ve una estación entera en tu visor.
2. Una estación de principio a fin: **Atocha**. Después Sants, que es la más avanzada, y Delicias.
3. `hornear.py`. Truco para ir rápido: malla simplificada, 1024 px, 32 muestras, eliminación de ruido; una lámina para suelos y paredes a la vista.
4. Objetos que más se ven: banco, teleindicador, tornos, escáner, máquina de billetes, escalera mecánica, ascensor, vía y catenaria.
5. Trenes: s103, s112, 465 de Cercanías, 449, 130. Las libreas ya están.
6. València Nord y França con sus medidas, Santa Justa, Chamartín, Sorolla, Abando, Málaga y el juego de piezas.

**Cómo saber si vale:** render y foto desde el mismo punto, uno al lado del otro (`foto_local` en `vista(...)` lo monta solo). Si parece un juguete, no está.
Una estación bien hecha y horneada vale más que diez a medias: Miguel ha rechazado lo anterior por falta de realismo y de exactitud.

## 5. Lo demás, listo para enchufar o casi

| Módulo | Estado |
|---|---|
| `complementos/estacion-viva/` | **Terminado**, con `LEEME.md` y `demo.html` |
| `complementos/proposito/` | `pulso.js` y `politicas.js` terminados: sus pruebas pasan. `carrera.js`, `encargos.js`, `anden.js`, `legado.js` escritos, **pruebas sin cerrar**. Faltan `index.js` y `ui.js` (ver `CONTRATO.md`) |
| `complementos/acabados/` | Texturas y materiales hechos; revisión sin cerrar |
| `complementos/jardin/` | Jardín de Atocha muy logrado. `parche-jardin.diff` y `LEEME.md` |
| `complementos/imagen/` | Cielo, sombras, oclusión y posproceso; la primera versión salía quemada, **sin comprobar la última** |
| `complementos/personas/` | Cuerpos, ropa y animación con su `.bin`; **falta engancharlo** a `Crowd` |
| `complementos/ciudad/` | Solo datos reales de alturas en `datos/`. Falta `index.js` con la maqueta |
| `tools/orquesta/` | Motor orquestal a medias, con una pieza de demostración. **Ninguna de las 19 piezas está hecha.** La biblioteca de sonidos pesa 14 GB y no está en el repositorio: la música la termina Claude después de las 06:20 |
| `complementos/sonido/` | En pausa: solo el arranque |

## 6. Reparto a partir de las 06:20

Claude vuelve, lee el buzón y sigue por donde lo hayas dejado. Apunta ahí, con hora, qué estación u objeto tienes entre manos para no hacer dos veces lo mismo.
