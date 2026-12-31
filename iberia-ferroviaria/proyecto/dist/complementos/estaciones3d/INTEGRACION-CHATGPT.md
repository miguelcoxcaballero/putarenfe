# Cómo lo va a enganchar ChatGPT (`dist/estaciones/estacion3d.js`)

`await cargarEstacion3d({layout, look, date, minute, signal})` devuelve `null` o

```js
{ levels: [{ id: 'P0', base, cover, rails, services, obstacles: [{ x, z, r, height }] }],
  vistas, exactitud,
  daylight(factor), tick(dt, seconds, camera), update(rows, settings), dispose() }
```

- Si a un nivel le **falta** un grupo, el visor genera el suyo. Un grupo **vacío** se respeta: no se dibuja nada.
- `obstacles`: lo que las personas tienen que rodear.
- El cargador debe ofrecer esta forma aunque por dentro use otra. Lo demás (`luz`, `muestrear`, `reflejo`) va como extra, explicado en `LEEME.md`.
