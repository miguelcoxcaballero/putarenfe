# Construir en una estación

Abre una estación y pulsa **Construir** junto a la brújula. La vista de reforma funciona con o sin aceleración 3D. Puedes cambiar de planta sin perder el borrador. En móvil, desliza la bandeja inferior para llegar a los controles.

1. Dibuja un tabique o ventanal entre dos puntos. El trazado se ajusta cada 15 grados. Mantén Mayús para usar otro ángulo. Coloca un paso sobre el tabique para abrir el hueco. Al moverlo se recompone el tabique. Un paso libre no habilita el acceso a la zona segura.
2. Arrastra para pavimentar una superficie con terrazo, pizarra o roble. Coloca asientos, jardineras, relojes y paneles de salidas. Las pantallas usan los trenes de la visita. Una pieza roja sobre un hueco, escalera o ascensor indica que debes situarla en suelo libre. No se cobra el intento.
3. Pinta una zona segura sin cerrar su perímetro. Verde significa acceso controlado. La herramienta de zona pública también recorta un área pintada antes. Sobre el límite se generan los cierres que falten.
4. Coloca el escáner de equipajes o la puerta de salida sobre el borde verde. La herramienta orienta la flecha según el lado seguro. Los puestos sin espacio suficiente quedan fuera de servicio. Un borde sin paso sigue cortando el tránsito. Puedes guardar y continuar la obra aunque haya avisos.
5. Con **Mover**, arrastra una pieza o selecciónala y pulsa **Girar**. **Mover** y **Borrar** también actúan sobre los controles y los bancos que tienen su propio modelo en la estación. Retirar un banco deja libre el paso y los viajeros dejan de sentarse en él. Las vías, pilares, paredes portantes, losas del edificio y elementos integrados en la malla original se conservan. Se pueden deshacer y rehacer cambios antes de aplicar. **Restaurar planta** devuelve ese nivel a su distribución de partida.
6. Comprueba el coste antes de aplicar. El ensayo y el presupuesto ilimitado permiten construir sin cargo. En la partida normal se descuenta el importe de la caja de la compañía. Se guarda la reforma por estación y partida. El visor independiente usa el almacenamiento local del navegador.

## Visita de prueba

Capturas del juego bajo WebGPU. Los equipos y la disposición de acceso pertenecen a la simulación.

| [Málaga María Zambrano · vestíbulo](capturas-8/malaga-vestibulo.jpg) | [Madrid Chamartín · embarque](capturas-8/chamartin-acceso.jpg) |
| --- | --- |
| ![Paneles de llegadas y salidas con los servicios de la estación](capturas-8/malaga-vestibulo.jpg) | ![Controles y puerta automática en el límite del área](capturas-8/chamartin-acceso.jpg) |
| [Málaga María Zambrano · Cercanías](capturas-8/malaga-cercanias.jpg) | [Barcelona Passeig de Gràcia · vía 2](capturas-8/passeig-anden.jpg) |
| ![Andén de la planta inferior de Málaga](capturas-8/malaga-cercanias.jpg) | ![Acceso al tren bajo el forjado de la calle](capturas-8/passeig-anden.jpg) |

Para comparar los dos modos de cámara, selecciona una planta subterránea y después elige una vía. El primer encuadre abre una sección del terreno. El segundo te coloca bajo el techo del andén.

## Cotas

La superficie permanece a la altura de la calle. La planta de andenes usa como referencia el piso de viajeros y reserva altura para carriles y balasto. La vista exterior mantiene bajo el terreno las plantas negativas. La vista de corte solo abre la huella de la planta, con suelo de fondo, muros y zócalo de borde. Las trincheras abiertas siguen visibles en superficie. En cinco planos totalmente enterrados de Barcelona y en Elche-Carrús se representan accesos esquemáticos a partir de las entradas públicas. Las puertas de calle y la sección constructiva son interpretaciones del juego.

### Accesos bajo la calle

Los [reportajes de TrensCat y el inventario por estación](FOTOS-ESTACIONES.md) permiten distinguir las soluciones constructivas. La altura de los vestíbulos se ha limitado al espacio libre bajo el pavimento. El replanteo y los acabados aproximan cada lugar. Las fotos de distintas fechas no describen necesariamente el estado actual.

| Estación | Detalles usados en la visita |
| --- | --- |
| Passeig de Gràcia | Escaleras mecánicas en el lado de montaña, barandilla acristalada y focos empotrados |
| Plaça de Catalunya | Muretes de piedra, torres de señalización y vestíbulo de baldosas claras |
| Arc de Triomf | Lamas rojas en la salida de Vilanova, iluminación lineal y pavimento gris |
| El Clot | Accesos acristalados, enlace con el metro y revestimiento de tonos cálidos |
| La Sagrera-Meridiana | Acceso de Martí Molins y luminarias circulares sobre suelo oscuro |

Los accesos exteriores señalan la bajada a cada vestíbulo. El paseo comienza en el interior. La geometría de los escalones de calle es escénica.

Las franjas laterales entre vestíbulo y andén en Requena-Utiel, Medina del Campo AV, Antequera-Santa Ana, Calatayud y Albacete completan discontinuidades entre polígonos de los planos. Son ajustes de escala local para el paso de personas. Los ejes ferroviarios se mantienen donde estaban.

El encuadre se ajusta al primer muro que intersecaría la visual desde el punto de mira. Al girar o ampliar, la vista de corte sigue la abertura del nivel seleccionado.

Las pruebas `node tools/estaciones/encuadres.test.mjs`, `node tools/estaciones/reformas.test.mjs` y `node tools/estaciones/seguridad.test.mjs`, desde `proyecto`, verifican la geometría, los sentidos de cruce, las guías de viajeros y la persistencia del diseño.
