# Relevo de producción · Iberia Ferroviaria

Miguel encarga a Claude todos los pendientes. En Drive privado, «promoción Iberia ferroviaria» contiene los 53 vídeos ya verificados y su índice. Hay 14 montajes distintos con las variantes y el archivo. No dupliques las entregas. Sin locución. El antiguo avance en 1080p tiene también una copia 2K. Los nuevos vídeos se editan a 2560 × 1440, H.264, 24 fps y AAC 48 kHz. Algunas tomas de Blender se reescalan. Conserva los originales de los sonidos.

Los dos cortos de 30 s ya se han empezado. Reanuda el montaje con las tomas que falten. Los ZIP de producción son material privado. No incluyas sus ficheros en Pages. El primer directorio es trailers, el segundo fotos (taller). El código del juego va en putarenfe/iberia-ferroviaria, rama codex/relevo-claude. En la máquina de origen están dentro de /workspace. El script rodar usa Python, NumPy, OpenCV, Pillow, FFmpeg y ffprobe. Los pases de Cycles usan el venv /workspace/central/taller/venv con bpy 5.3, SciPy y las herramientas de portada del repo. Adapta las rutas y los núcleos de taskset si usas otro equipo. Antes de continuar mira los registros, procesos y archivos que se hayan completado para no recalcularlos.

## Del andén a la ciudad

Listos los fragmentos 0, 1, 2, 3, 5 y 8 en clips. Pendientes las tomas de jardín, Málaga y Sevilla, de 96 cuadros cada una. Consulta jardin y estaciones. Los archivos finales que necesita la edición son jardin/tropical.mp4, estaciones/zambrano.mp4 y estaciones/pasarela.mp4.

    ./rodar edicion/itinerario.py p4 p6 p7
    ./rodar edicion/itinerario.py 4 6 7 unir
    ./viajes 30

Comprueba pruebas/itinerario-*.jpg antes de unir. Las tres músicas ya mezcladas de 30 s son mezcla/estaciones-{A,B,C}.wav. El resultado va en entrega/estaciones. La carpeta de Drive es «30 segundos / Viaje por las estaciones».

## Un día en las estaciones

Plano 0, distribuidor inferior de Madrid Chamartín, interpretado a partir del dictado «San Martín». Plano 1, Delicias, terminado. Plano 2, Santa Justa, en producción. Plano 3, vestíbulo de Nord. Plano 4, vidriera de Abando. Plano 5, jardín de Atocha. Plano 6, fachada al anochecer en Nord y firma sobre el cielo a los 28 s. Los seis primeros tienen 96 cuadros y el último 144. Las cámaras usan fondos de Cycles y personas animadas en 3D con profundidad, reflejo, reloj y desenfoque temporal.

Comandos desde trailers para los pasos que falten, en orden por cada toma. Los registros horas/luz.log, horas/mosaico.log, horas/vitral.log y horas/{nord,azul,noche}.log corresponden a trabajos ya lanzados. Ejecuta las órdenes de render únicamente si faltan al recuperar el trabajo. Comprueba primero que no esté corriendo el proceso. Si falta el rasterizador, compila con g++ -std=c++17 -O3 -march=native -ffast-math -fPIC -shared horas/viajeros.cpp -o horas/viajeros.so. horas/gente.bin es un enlace a ../estaciones/gente.bin.

    ./horas/run central.py 2048 16 hora
    ./horas/run placa.py 2048 hora
    SUB=17 ./rodar edicion/mareas.py p0 0
    ANCHO=1920 SUB=14 ./rodar edicion/mareas.py 2
    ./horas/foto mosaico 1920 16
    SUB=16 ./rodar edicion/mareas.py p3 3
    ./horas/foto vitral 1920 14
    SUB=16 ./rodar edicion/mareas.py p4 4
    ./horas/run prepara_extra.py jardin
    ANCHO=1920 SUB=14 ./rodar edicion/mareas.py p5 5
    ./horas/atardecer
    SUB=13 ./rodar edicion/mareas.py p6 6
    ./rodar edicion/mareas.py unir
    ./viajet

El pase 5 necesita jardin/reloj-dia.npz y jardin/reloj-azul.npz. Las muestras quedan en pruebas/jornada-*.jpg. Las mezclas están en mezcla/timelapse-{A,B,C}.wav. El resultado va en entrega/timelapse, en «30 segundos / Timelapse de estaciones» en Drive. Cada orden final comprueba duración, niveles e identidad de vídeo con audio distinto y escribe pruebas/cuadros-*.json. Verifica los 720 fotogramas y escucha la sincronía. Sube las seis variantes nuevas sin tocar los 53 anteriores. No cuentes cada fragmento de montaje como un vídeo terminado.

## Sala y paquete de revisión

El índice PDF actual enlaza las 53 versiones. Los enlaces privados por ruta y carpeta están en pruebas/enlaces.json. Actualiza files con las seis rutas entrega/... y sus enlaces verificados de Drive. Reúne también el contenido del ZIP sin conexión de Miguel en entrega. Ejecuta edicion/actualizar-sala con R apuntando al proyecto, python3 edicion/programa.py para generar el índice definitivo de 59, copia el PDF definitivo a entrega y ejecuta python3 edicion/empaquetar.py. El script valida el catálogo y comprueba todos los SHA-256 al leer el ZIP. Para regenerar la edición de 53 usa python3 edicion/programa.py relevo. El PDF requiere reportlab y pypdf. El reproductor funciona aparte de Drive con index.html y el resto de la carpeta.

## Referencias

La rama de relevo conserva 5774 referencias, 5768 revisadas y seis dudosas. Los planos más recientes cambiaron el nombre de salas y añadieron niveles. Ejecuta python3 tools/planos/fotos.py --check desde proyecto. En el equipo original /workspace/enero/referencias/seleccion-2 contiene la selección hasta 2240 inclusive. Si continúas el repaso comienza en 2241. No atribuyas a una zona una foto de otra. Prosigue las referencias faltantes y la revisión del juego que pide Miguel.
