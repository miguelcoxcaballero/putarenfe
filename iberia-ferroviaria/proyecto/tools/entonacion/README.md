# Dirección vocal

Se trabaja siempre con la toma completa del reparto existente. Las ediciones mantienen palabras, voces e identificadores. No se descargan modelos al abrir el juego. La pista original sigue vinculada por su SHA-256 a la edición instalada en `assets/entonacion`.

El alineador reconoce la pista en castellano y hace coincidir las letras con el guion mediante CTC. La transcripción de contraste se obtiene sin imponer las palabras. `dirigir.py` identifica las vocales tónicas, da a cada oración uno o varios focos y distingue preguntas abiertas, preguntas cerradas, enumeraciones y remates. Tiene indicaciones individuales para los cierres de las primeras 97 escenas y reglas de intención y personaje para el resto. Ajusta cada curva a lo que ya dice el locutor. Se modifica por PSOLA la entonación y duración, se espacian frases en valles de energía y se mezcla un fondo del mismo audio. Las decisiones por cláusula y las pausas están en el manifiesto.

Las notas automáticas son un control de calidad. La semejanza de una transcripción no mide si una interpretación convence.

## Escuchar y comprobar

En la [sala de escucha](../../../dialogos.html), selecciona un personaje y una frase. **Comparar con la toma original** cambia de pista sin modificar la partida.

El [informe de control por toma](../../../docs/control-voz.tsv) contiene 412 diálogos, 130 narraciones y tres intervenciones de Rescate. La columna `id` enlaza cada fila con su entrada en el [manifiesto de edición](../../../assets/entonacion/manifest.json). Los 2.327 grupos de palabras se oyen en 80 minutos y 12 segundos. En 62 grabaciones se han reducido las esperas exteriores, 34,17 segundos en conjunto.

- `variacion_st` mide en semitonos cuánto varía el ajuste de entonación dentro de la frase. `mediana_st` mide el cambio de registro entre pistas.
- `pico_db` indica el pico con sobremuestreo y `cambio_db` la diferencia de nivel RMS entre tomas.
- `antes` y `despues` comparan las letras de la transcripción automática con el guion tras normalizar acentos y puntuación. No puntúan la naturalidad.
- Las dos columnas siguientes registran los recortes de los extremos en segundos. `control` indica si la toma supera las comprobaciones automáticas.

## Repetir el proceso

Se necesitan Python 3, FFmpeg con libmp3lame, NumPy, SciPy, SoundFile, soxr, onnxruntime y praat-parselmouth. El directorio `ASR` debe contener el modelo cuantizado de reconocimiento y el vocabulario que verifica `alinear.py`. Proceden de [XDcobra/wav2vec2-large-xlsr-53-spanish-ONNX](https://huggingface.co/XDcobra/wav2vec2-large-xlsr-53-spanish-ONNX/tree/ce8c6ded2261a6dd5b902cbbcd46d330f7e92c37). El reconocedor no genera audio. Los pesos, el caché y las pistas de trabajo quedan fuera del repositorio.

Desde `proyecto/tools/entonacion`, con `TRABAJO` en un directorio temporal nuevo, ejecuta

```sh
python alinear.py --modelo "$ASR" --cache "$TRABAJO/alineadas"
python dirigir.py --cache "$TRABAJO/alineadas" --salida "$TRABAJO/final"
python alinear.py --modelo "$ASR" --cache "$TRABAJO/verificadas" --comprobar-ediciones "$TRABAJO/final/manifest.json"
python acabado.py "$TRABAJO" --modelo "$ASR"
python entradas.py "$TRABAJO" --modelo "$ASR"
python verificar.py "$TRABAJO/alineadas" "$TRABAJO/audicion" "$TRABAJO/publicacion" > "$TRABAJO/resultados.tsv"
python frases.py "$TRABAJO/publicacion/manifest.json" "$TRABAJO/alineadas" "$TRABAJO/audicion"
```

`acabado.py` conserva las tomas que pasan el control a la primera. Si falla alguna medida, ensaya una combinación distinta de intensidad, dinámica y ritmo, y transcribe de nuevo cada variante. Da prioridad a evitar saturación y preservar palabras. En `master` queda la toma elegida y en `control` su transcripción de contraste.

`entradas.py` revisa las esperas iniciales y finales. Cuando detecta un margen largo vuelve a editar desde el original y transcribe el nuevo montaje. Conserva el ataque y deja que se extinga el sonido antes del corte. Solo acepta el cambio si supera de nuevo todas las pruebas.

El validador comprueba duración, pico, registro, nivel, foco, cobertura de los textos e identidad de cada toma. Revisa las alertas antes de publicar. Copia únicamente los MP3 verificados de `publicacion` y su manifiesto a `iberia-ferroviaria/assets/entonacion`. Ejecuta `npm run web:build` desde `proyecto` para actualizar el reparto, la sala y los índices de publicación. Para volver a dirigir una toma, emplea una carpeta de salida nueva. Si existe una edición en el destino se reutiliza por huella del original.

## Comparar la entonación

`frases.py` coteja el identificador, la transcripción alineada y la huella de cada archivo de audio con la toma correspondiente. El campo `cues` contiene parejas de tiempos en centésimas de segundo. El primer valor corresponde al audio de origen y el segundo, a la versión dirigida. Cada marca se adelanta 60 ms al primer fonema reconocido para conservar el ataque. Así se puede saltar al mismo pasaje aunque las dos grabaciones difieran en duración o tengan pausas distintas.

El selector de la sala recoge 2.327 grupos de entonación en 545 intervenciones. Cada grupo puede ser una oración completa o una parte de ella. Los enlaces a una toma y una frase concreta se abren en pausa. Desde `proyecto`, con la web servida, `node tools/red/frases-ui.mjs` comprueba el cambio de toma en dos anchos de pantalla y con una locución en la que se recortaron más de seis segundos de espera.
