"""Recupera instrumentos aislados que ya se distribuyen en las muestras del juego.

Ninguna descarga y ninguna interpretación completa. Créditos en BANDA_SONORA.md.
Las tomas locales usan un subdirectorio propio para no alterar una biblioteca previa.
"""
import base64, json, io
from pathlib import Path
import soundfile as sf
from biblioteca import MUESTRAS, midi_a_nombre

TECLAS = {'piano': 'piano', 'guitar': 'guitarra', 'upright': 'contrabajo_jazz', 'ebass': 'bajo_electrico'}
BATERIA = ('kick', 'snare', 'ghost', 'xstick', 'hat', 'hatopen', 'hatpedal', 'ride', 'ridebell', 'crash', 'shaker')


def leer(grupo):
    archivo = Path(__file__).absolute().parents[2] / 'dist' / 'assets' / f'muestras-{grupo}.js'
    datos = archivo.read_text().split('Object.assign(globalThis.IBERIA_SAMPLES, ', 1)[1]
    return json.JSONDecoder().raw_decode(datos)[0]


def grabar(nombre, codigo):
    x, sr = sf.read(io.BytesIO(base64.b64decode(codigo)), dtype='float32')
    sf.write(Path(MUESTRAS) / 'iberia' / (nombre + '.flac'), x, sr, subtype='PCM_24')


if __name__ == '__main__':
    (Path(MUESTRAS) / 'iberia').mkdir(parents=True, exist_ok=True)
    teclas = leer('teclas')
    for clave, inst in TECLAS.items():
        entrada = teclas[clave]
        for c, capa in enumerate(entrada['layers']):
            for n, audio in zip(entrada['notes'], capa):
                grabar(f'{inst}_{midi_a_nombre(n)}_{c}', audio)
    kit = leer('percusion')
    for voz in BATERIA:
        for i, audio in enumerate(kit[voz]['data']):
            grabar(f'{voz}_{i}', audio)
