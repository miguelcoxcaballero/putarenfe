# Iberia Ferroviaria · Banda y orquesta

El álbum dura 51 minutos y 44 segundos. Las catorce primeras partituras respetan el material del juego y las otras cinco son composiciones nuevas. El reproductor, el volumen y los saltos por sección se encuentran en **Banda sonora**. En modo automático, «Cambio de guardia» suena con la edición especial de *El Raíl* del 1 de enero de 2027, si la música está activada.

| Estreno | Escena musical |
| --- | --- |
| La llave del puerto | Siete pulsos en la variante de Pajares |
| Tres ramales | Cruce de motivos en Bergara |
| Marquesinas de cristal | El espacio de la nave y sus ecos |
| El último regional | El último servicio de la noche |
| Cambio de guardia | La entrada en 2027 |

## Interpretación y créditos

Los instrumentos se interpretan mediante muestras individuales. El motor y el taller de partituras proceden del trabajo conjunto de Claude y ChatGPT para este juego. Los catorce temas de partida proceden de `dist/music.js`. El taller guarda su transcripción en `melodias.json` y las partituras revisadas en `piezas/`. La prueba `verificar_album.py` comprueba cada una de las 648 notas originales de las secciones A y B, incluida su octava, posición y duración. Los arreglos suman introducciones, contrapuntos, cambios de instrumentación y codas.

- [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) y [Versilian Community Sample Library](https://github.com/sgossner/VCSL), Sam Gossner, Versilian Studios y colaboradores. Notas sueltas de dominio público bajo [CC0](https://creativecommons.org/publicdomain/zero/1.0/).
- [Salamander Grand Piano](https://sfzinstruments.github.io/pianos/salamander/), Alexander Holm. Piano del juego bajo [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments), Nick Brosowsky. Muestras de guitarra y bajo incluidas en el banco del juego, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- Virtuosity Drums y contrabajo de D. Smolken, muestras incluidas en el juego, CC0.

Las muestras de partida se convierten, afinan y ecualizan y se combinan con dinámica y reverberación de sala. Se publica la mezcla estéreo en MP3 a 44,1 kHz. El objetivo de nivel integrado es −17 LUFS. El análisis del máster de cada pista se conserva en `salida/`.

## Reproducir el proceso

La escucha normal solo necesita los MP3 de `dist/assets/musica/` y el índice `dist/red/repertorio.js`. El taller se ejecuta aparte con Python 3.13, ffmpeg con libmp3lame y un compilador C opcional. Desde esta carpeta, en un entorno virtual con varios gigabytes libres, se puede preparar una biblioteca fuera del repositorio y renderizar el álbum completo.

```sh
python -m pip install numpy scipy soundfile pyloudnorm librosa matplotlib
export ORQ_MUESTRAS="$HOME/iberia/muestras" ORQ_CACHE="$HOME/iberia/cache"
export ORQ_AUDIO="$HOME/iberia/audio" ORQ_MP3="$HOME/iberia/mp3"
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 ORQ_HILOS=2
python muestras_del_juego.py
python muestras_cc0.py
python biblioteca.py
python verificar_album.py
for pista in $(python -c 'from verificar_album import TODAS; print(" ".join(TODAS))'); do
    python render.py "$pista" --mp3 --sin-png || exit 1
done
python publicar.py
```

Para comprobar lo publicado sin descargar bancos de instrumentos, ejecutar `python verificar_album.py --audio ../../dist/assets/musica`. La prueba decodifica cada archivo y verifica dos canales, frecuencia, duración y nivel de pico. Los WAV completos y las bibliotecas se quedan fuera del repositorio.
