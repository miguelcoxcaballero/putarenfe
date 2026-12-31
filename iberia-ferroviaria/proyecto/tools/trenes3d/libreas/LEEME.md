# Pintor de libreas

Pinta la lámina (atlas) de un tren a partir de sus medidas. Cumple `../CONTRATO-UV.md`.

```python
import sys; sys.path.insert(0, 'tools/trenes3d')
from libreas import guardar
for familia, epoca in (('ave', 'antigua'), ('ave', 'nueva')):
    guardar('dist/complementos/trenes/modelos/s103/ficha.json', familia, epoca,
            'dist/complementos/trenes/modelos/s103/libreas/%s-%s.webp' % (familia, epoca))
```

O por línea de órdenes: `python3 tools/trenes3d/libreas/pintor.py ficha.json ave nueva salida.webp`
(`--suciedad 0` recién pintado, `--k 2` al doble para revisar). Tarda 1–3 s y no usa Blender.

## Familias

| familia | `nueva` (desde el 1-1-2027) | `antigua` |
|---|---|---|
| `ave` | marino, palas de líneas turquesa, puertas azules | blanca, franja morada y filete gris |
| `avlo` | marino, manchas menta y rótulo gigante | magenta, cintas y puertas naranjas |
| `avant` | marino, círculos verdeazulados | blanca, naranja + morado y cornisa morada |
| `intercity` | morado, techo gris, círculos naranjas | blanca, dos líneas moradas |
| `regional` | morado, línea naranja, banda negra, puertas lila | blanca, naranja y morado (Media Distancia) |
| `cercanias` | rojo y blanco roto, grandes discos | blanca, rojo y morado, anillo rojo frontal |
| `alvia`, `euromed` | no existen: pasan a `intercity` / `ave` | blanca, dos líneas moradas |
| `rodalies`, `lottu`, `iryo`, `ouigo`, `mercancias` | igual que la antigua | propias |

## Qué necesita de la ficha

`largo`, `ancho`, `alto`, `alto_cornisa`, `cabina`, `largo_cabina`, `puertas`, `ventanas`, `bogies` (apartado 8
del contrato). Con cabina ayudan mucho, y se pueden añadir a la ficha o a `ajustes`:

- `parabrisas: {z0, z1}`: principio (morro) y fin (techo) de la luna, vista de lado. Coloca antifaz, anillo y rótulo del capó.
- `silueta: [(z, y), …]`: contorno del morro. `planta: [(z, semiancho), …]`: el morro visto desde arriba.

Con ellas el pintor da a FRENTE y TECHO el mismo color que COSTADO en cada punto del morro. Si el antifaz no
casa en la costura, usa `posiciones.py` (mapa exacto sacado del GLB; véase más abajo).

## Ajustes

`guardar(..., ajustes={'*': {...}, 'cabeza': {...}})`; también valen dentro de la ficha, en `vehiculos[i]['librea']`.
Todas las medidas en metros.

| clave | para qué |
|---|---|
| `y_techo`, `y_faldon`, `y_bajos` | fronteras costado/techo y costado/bajos |
| `banda: False` | no pintar la banda negra entre ventanas (si es cristal corrido) |
| `color_techo`, `colores: {...}` | cambiar colores de un vehículo |
| `numero`, `serie`, `unidad` | numeración |
| `clase`, `pictogramas: ['wifi','pmr','bici','silencio','familia','cafeteria']` | discos junto a las puertas; `False` los quita |
| `registros: [(z, y, ancho, alto)]`, `rejillas: [{z0,z1,y0,y1,vertical,lados}]` | tapas y rejillas pintadas |
| `mascara: [(z, y), …]` o `False` | antifaz del parabrisas a mano, o ninguno |
| `emblema_morro: (z, y)`, `y_frente`, `z_capo`, `alto_capo`, `frente: False`, `capo: False` | rótulos del morro |
| `y_rotulo`, `z_rotulo`, `alto_rotulo` | rótulo lateral (antiguas y motrices) |
| `fuerza_juntas` | 0–2, líneas de chapa |
| **AVE nueva** `z_palas: (delante, detrás)`, `y_palas0`, `n_lineas` | dónde van las palas |
| **línea y círculos** (`avant`, `intercity`, `regional`) `n_circulos`, `z_circulos: [...]`, `z_centro`, `y_linea0`, `y_linea1`, `grosor_linea`, `variante: 'circulos'\|'lineas'\|'extremo-morro'\|'extremo-cola'` | la cadena |
| **Avlo nueva** `variante: 'A'\|'B'\|'C'`, `gigante`, `z_letras`, `alto_letra`, `y_letras1` | manchas y rótulo gigante |
| **Cercanías nueva** `n_circulos`, `z_circulos`, `y_disco0`, `y_disco1`, `z_marca`, `arco` | discos |
| **antiguas** `y_franja`, `grosor_franja`, `y_franja_morro`, `producto: 'AVE'` | franjas y nombre |
| `epoca: 1992` (solo `ave` antigua) | S-100 de origen, con la franja azul |
| `extra(L, v, C)`, `extra_techo(T, v, C)`, `extra_frente(F, v, C)` | funciones propias que pintan encima |

En las funciones `extra`, `L.caja(z0, z1, y0, y1, color)`, `L.dibuja(trazado, color)` y
`L.rotulo(rotulos.ten_fe(), z, y, alto, color)` trabajan en metros; `z` desde el morro. Los textos salen
legibles en los dos costados sin hacer nada.

## Reglas de identidad

En los trenes se lee «ten fe», nunca otra cosa. La galleta (`rotulos.emblema()`) solo va en las libreas de 2027;
las antiguas y las de otros operadores no la llevan. No se espeja.

## Piezas

`trazos.py` geometría · `rotulos.py` letras y emblemas · `pictogramas.py` · `colores.py` · `vehiculo.py` medidas ·
`lienzo.py` zonas en metros · `nuevas.py` y `antiguas.py` libreas · `detalles.py` chapa, inscripciones y suciedad ·
`pintor.py` montaje · `alzados.py` y `muestra.py` comparación con los alzados oficiales ·
`exportar_identidad.py` SVG para la interfaz · `ESTUDIO.md` lo medido y sus fuentes. Tipografías de apoyo en
`tipos/`, con licencia OFL.
