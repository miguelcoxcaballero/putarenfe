# Jardín tropical de Atocha y arbolado urbano

Sustituye los volúmenes facetados de `estaciones/garden.js` por plantas modeladas. Todo se genera en el navegador, con semilla: **no se descarga ninguna textura ni modelo**.

## Enganche

`parche-jardin.diff` se aplica desde la raíz del repositorio:

```sh
git apply iberia-ferroviaria/proyecto/dist/complementos/jardin/parche-jardin.diff
```

Toca tres archivos de `estaciones/`: `extensions.js` (carga el módulo, activado por defecto), `interiors.js` (llama a `tropicalGarden(b, f)` del complemento y, si devuelve `false` o no está, a la de siempre) y `architecture.js` (pasa las extensiones a `fittings` y planta el arbolado).

```js
import {tropicalGarden} from '../complementos/jardin/index.js';
tropicalGarden(batch, rect);   // misma llamada que garden.js; true si ha plantado, false si hay que usar el respaldo
```

Se desactiva con `openStation(mount, {extensions: {jardin: false}})`.
