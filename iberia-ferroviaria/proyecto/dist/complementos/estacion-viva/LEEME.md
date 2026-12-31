# Estación viva

Primera entrega: `evaluarEstacion`, `detallarEstacion`, `perfilHorario`, `simularDia` y `mejoras` ya funcionan.
La documentación completa, la partida mes a mes, los retos, los eventos y las valoraciones llegan en la siguiente subida.

```js
import {evaluarEstacion} from './complementos/estacion-viva/index.js';
evaluarEstacion({viajerosDia: 20000, salidasDia: 80, andenes: 5, controles: 3, locales: 12, nivel: 2, hora: 8.5});
// → {capacidadDia, colaMin, ocupacion, ingresosDia, satisfaccion}
```
