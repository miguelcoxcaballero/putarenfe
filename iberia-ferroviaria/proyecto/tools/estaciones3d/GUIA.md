# Taller de estaciones · guía

**Estado** (lo último, arriba)

- 01:28 · **Parte 1 utilizable**: `taller_est.py`, `materiales.json`, `ver_est.py`. Podéis modelar ya. La API que veis aquí no
  cambiará de nombre; si algo sale mal, avisad en `AVISOS.md` con el ejemplo.
- Pendiente: `hornear.py`, `exportar_est.py`, prueba de cabo a rabo.

## 1. Primer guion en un minuto

```python
# tools/estaciones3d/estaciones/e60000.py
from taller_est import *
E = estacion('60000')                                   # escena vacía + plano: E.y('P0'), E.vias['3'], E.andenes, E.vestibulos, E.elementos
with capa(nivel='P0', parte='base'):                    # nivel, parte, material, tinte y luz por defecto de lo que va dentro
    v = E.vestibulos[3]
    with en(v):                                         # ejes locales del vestíbulo: centro en (0,0,0), girado como en el plano
        solado(rect(0, 0, v['w'], v['d']), 0, losa=(.6, .6), material='granito-pulido')
        repetir(pilar(0, 0, 0, 6.3, .6, material='hormigon-liso'), [(x, 0, z) for x in range(-54, 60, 9) for z in (-18, 0, 18)])
vista('vestibulo', 'Vestíbulo de salidas', ojo=(20, 1.6, -150), mira=(-10, 3, -180), fov=55, foto='https://commons.wikimedia.org/…',
      foto_local='/home/user/qa/e3d/60000/fotos/vestibulo.jpg')
```

```
/home/user/herramientas/turno-rapido.sh python3 ver_est.py 60000 --vista vestibulo        # 640×360, 15–25 s con la máquina cargada: UNA vista por llamada (límite, 60 s)
/home/user/herramientas/turno.sh        python3 ver_est.py 60000 --vista vestibulo --buena
```

Salen en `/home/user/qa/e3d/60000/vestibulo.jpg` y, si hay `foto_local`, también `vestibulo-junto.jpg` (foto a la izquierda).
Opciones: `--hora 19`, `--luces si`, `--corte` (quita `cover`), `--arcilla`, `--solo parte=rails`, `--ojo x,y,z --mira x,y,z --fov 60`, `--exp 1`.
También vale una ruta suelta: `python3 ver_est.py /home/user/qa/e3d/prueba.py`.

## 2. Reglas de ejes

- Todo en ejes del plano: `(x, y, z)`, `+z` por las vías, `y` arriba. **Nunca** escribáis coordenadas de Blender.
- Giros en grados, los mismos del campo `angle` del plano.
- **Muros, molduras y muros cortina: la cara exterior queda a la DERECHA andando de `a` a `b`.** De `(-14,-10)` a `(14,-10)` mira a `+z`.
- `marco(x, z, giro, y)` y `en(registro)` abren ejes locales; se pueden anidar.
- `fov` es vertical, como en Three.

## 3. Piezas

Todas devuelven un `Grupo` (lista de objetos de Blender) y aceptan `nivel=, parte=, material=, tinte=, luz=, nombre=`.

| función | qué hace |
|---|---|
| `caja(x, y, z, w, h, d, giro, bisel, sin)` | apoyada en `y`. `sin='-y'` quita la cara apoyada: hacedlo siempre |
| `prisma(contorno, y0, y1, huecos, bisel, sin)` | planta cualquiera `[(x,z)…]`; `rect()`, `circulo()`, `arco()` ayudan |
| `solado(contorno, y, losa, junta, traba, giro, origen, huecos)` | pavimento con despiece y juntas |
| `techo(…)`, `techo_bandejas(contorno, y, modulo, luces=(4,3))`, `techo_lamas(contorno, y, ancho, hueco, giro)` | con luminarias empotradas o trasfondo negro |
| `forjado(contorno, y, canto, huecos, suelo, bajo)` | canto real también en los huecos de escalera |
| `muro(a, b, y0, y1, grueso, huecos=[ventana(…), puerta(…)], material, material_int, perfil_sup)` | jambas, alféizar, carpintería, vidrio, recercado; hastiales con `perfil_sup` |
| `pilar(x, z, y0, y1, seccion, basa, capitel)` | `.6` redondo · `(.5,.5)` · `'HEB300'`; `basa=True`, perfil propio o `('placa', .5, .03)` |
| `torno(perfil, x, z, y, n)`, `moldura(perfil, camino, cerrado)`, `viga(p, q, 'IPE300')` | revolución, cornisas a inglete, laminados |
| `perfil('IPE300' / 'HEB260' / 'UPN200' / 'L80x8' / '2L80x8' / 'T60x7' / 'tubo114x5' / 'tubo200:20' / 'caja200x100')` | secciones reales |
| `cercha(luz, canto, paneles, tipo, cordon, diagonal, flecha, forma, roblones)` | en el plano XY local, centrada: usadla con `repetir` |
| `arco_celosia(luz, flecha, canto, paneles, tipo, roblones, punta, canto_apoyo)` | ídem |
| `boveda`, `cupula`, `lucernario`, `faldon` (zinc de junta alzada), `cubierta_teja` | cubiertas con espesor |
| `arqueria(largo, vanos, alto, ancho_vano, y_arranque, …)` | dovelas talladas, clave e imposta |
| `muro_cortina(a, b, y0, y1, modulo, alturas, puertas, zocalo)` | montantes, travesaños y vidrio |
| `barandilla_vidrio(camino)`, `barandilla_acero(camino)`, `escalera(x, z, y0, y1, ancho, giro, descansillos, largo)` | |
| `anden(E.andenes[0], losa, huecos, z0, z1)`, `via(E.vias['1'], z0, z1, placa)` | exactos al plano; carril a −0,68 |
| `marquesina(largo, ancho, alto, paso)` | pórticos, ménsulas, correas, chapa y canalón |
| `luminaria(x, y, z, w, d, lm)`, `luz_panel(…)`, `luz_foco(…)` | luz artificial, en lúmenes de verdad |
| `repetir(grupo, [(x,y,z,giro,escala)…])` | instancias: **obligatorio** para lo repetido |
| `objeto('banco-adif', 'P0', x, y, z, giro, variante)` | mobiliario del catálogo; si aún no existe, sale un maniquí |
| `movil('escalera', 'P0', x, y, z, giro, ancho=1, alto=6.3)` | animados: ver `FORMATO-VISOR.md` |
| `medida('Luz de la nave', real, modelo, fuente)` | líneas de `exactitud` |

Lo que no salga con esto se hace con `Malla`: acumula caras y al final `.objeto('nombre', material=…)`.

```python
m = Malla('acero-pintado')
m.caja(x0, x1, y0, y1, z0, z1, bisel=.006, sin='-y')
m.extruir(perfil('L80x8')[0], [(0,0,0), (0,3,0), (2,5,0)])       # sección por un camino, a inglete
m.torno([(.2,0), (.2,.1), (.15,.15), (.15,3)], x, z, n=24)
m.rejilla(lambda u, v: (…), 24, 8)                                 # superficie paramétrica
m.cara([(…),(…),(…)])                                             # suelta, antihoraria vista desde fuera
m.mat = 'vidrio'                                                    # las siguientes caras, de otro material
m.objeto('pieza')
```

## 4. Materiales

`materiales.json` tiene los del contrato y más (`granito-pulido`, `granito-liso` sin juntas, `caliza-lisa`, `marmol-crema`, `techo-placa`, `zinc`,
`teja`, `fundicion`, `policarbonato`…). Los que llevan `losa` ya traen despiece; los `-liso/-lisa` no: usadlos en jambas, peldaños y molduras.
El color se ajusta con `tinte=(r,g,b)` lineal (multiplica) o con una variante propia, que viaja dentro de `geo.bin`:

```python
material_propio('suelo-atocha', 'granito-pulido', losa=[.9, .6], color=[1.1, 1.0, .92], junta=.004)
```

Las UV salen solas en metros. En suelos y techos, `u = x`, `v = −z`; `uv_giro=` las gira y `uv_origen=(u, v)` mueve el despiece.

## 5. Errores típicos

- Caras coplanares: no apoyéis una losa sobre otra a la misma cota; quitad con `sin=` las que se tocan.
- `solado` y `techo` son **una sola cara**: para que el forjado tenga canto, `forjado(…)` debajo.
- Un pilar repetido con un bucle `for` son 300 mallas; con `repetir`, una.
- `parte='cover'` para fachadas, forjados superiores y cubiertas, o el corte del visor no enseñará el interior.
