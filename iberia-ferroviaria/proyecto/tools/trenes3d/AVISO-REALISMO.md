# Aviso para el taller y para todas las series (31-12, 02:15)

Miguel ha visto los trenes 3D actuales del juego: *«son una puta mierda. Deben ser
hiperrealistas, con buenos gráficos y animaciones. Ahora mismo no son muy
accurate.»* El listón es **aguantar al lado de una fotografía**.

**Exactitud.** `ficha.json` lleva `exactitud`: medida real, fuente, medida del modelo y
diferencia. Como mínimo longitud de cada coche, empates, diámetro de rueda, anchura, altura,
altura de piso, posición y ancho de puertas, número y paso de ventanas, longitud del morro y
altura del parabrisas. El morro se ajusta por superposición en tres vistas.

**Piezas móviles.** No se funden con la caja. `ficha.json` → `moviles`:

```json
"moviles": [
  {"tipo": "puerta", "vehiculo": 1, "malla": "puerta-izq-1", "lado": "izquierdo", "z": 9.6,
   "recorrido": [{"hasta": 0.25, "mueve": [-0.09, 0, 0]}, {"hasta": 1, "mueve": [0, 0, 0.92]}], "dura": 2.6},
  {"tipo": "estribo", "malla": "estribo-1", "mueve": [-0.24, 0, 0], "dura": 1.2},
  {"tipo": "pantografo", "articulaciones": ["brazo", "antebrazo", "mesilla"], "plegado": [..], "alto": [..]},
  {"tipo": "rueda", "eje": [x, y, z], "radio": 0.46},
  {"tipo": "limpia", "eje": [..], "arco": 78}
]
```

Detrás de la puerta abierta hay un vestíbulo de verdad: suelo, tabiques, luz, pasamanos.
El pantógrafo en `alto` toca el hilo a **5,28 m sobre el carril**. En parado, el estribo sale hacia un andén que está a
**0,68 m sobre el carril**.

El cargador da `userData.puertas(lado, 0..1)`, `pantografo(0..1)`, `avanzar(m)`,
`luces({cabeza, cola, interior, cabina})` y `limpiar(0..1)`. El tren se balancea un poco al andar y
cabecea al frenar.

**Superficie.** Pintura con barniz (clearcoat), chapa con ondulación apenas visible en los reflejos,
juntas y registros en mapa de normales, tornillería, polvo de freno en bajos y testeros, cristales con
tinte real y reflejo, goma mate. Morro sin facetas: superficie suave y normales exactas.

**CPU.** Vistas de forma con `/home/user/herramientas/turno-rapido.sh` (640×360, 8 muestras,
menos de 25 s). `turno.sh` solo para las buenas.
