# Accesos de juego

Los recintos de `dist/estaciones/recintos.js` son propuestas jugables sobre las coordenadas del juego. No describen restricciones reales. Las referencias visuales para los rótulos, postes, acabados metálicos y cintas incluyen [la planta baja de Atocha](https://www.seat61.com/images2/madrid-atocha-planta-baja.jpg) y [el vestíbulo de Barcelona Sants](https://commons.wikimedia.org/wiki/File:Barcelona_Sants_concourse.png). Las puertas, mamparas y equipos son interpretaciones originales.

`node tools/estaciones/seguridad.test.mjs` prueba todos los planos, ambos sentidos de los pasos, trayectorias redondeadas, cambios de pintura, mamparas y el movimiento de las hojas de salida. La prueba usa las superficies del plano. El visor añade las colisiones propias de cada edificio 3D.

En una planta sin conexión continua documentada, la guía identifica el destino sin trazar una ruta por el vacío. La cámara libre permite inspeccionar cualquier zona. El paseo comienza en el lado público y usa el mismo plano de circulación que los viajeros.
