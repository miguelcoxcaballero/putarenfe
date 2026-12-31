"""Renderiza una pieza y mide el resultado.

  python3 render.py <id> [--desde s] [--hasta s] [--stems] [--mp3] [--sin-png]

Escribe /home/user/audio/<id>.wav (y <id>.png con el espectrograma), salida/<id>.json y, solo con --mp3, el MP3 del juego.
Con --desde/--hasta renderiza un tramo a <id>-tramo.wav: es lo rápido para probar un pasaje.
"""
import argparse, importlib.util, json, os, subprocess, sys, time
os.environ.setdefault('OMP_NUM_THREADS', '2')
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
import numpy as np
import soundfile as sf

AUDIO = os.environ.get('ORQ_AUDIO', '/home/user/audio')
MP3 = os.environ.get('ORQ_MP3', os.path.normpath(os.path.join(AQUI, '../../dist/assets/musica')))   # destino de los MP3 del juego


def cargar(pid):
    """Importa piezas/<id>.py y la compone. Devuelve la Pieza ya escrita."""
    import partitura
    ruta = os.path.join(AQUI, 'piezas', pid + '.py'); esp = importlib.util.spec_from_file_location('pieza_' + pid, ruta); mod = importlib.util.module_from_spec(esp); esp.loader.exec_module(mod)
    p = partitura.Pieza(mod.META)
    mod.componer(p)
    if pid != 'demo':
        from atriles import espaciar
        espaciar(p)
    return p


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); a.add_argument('id'); a.add_argument('--desde', type=float); a.add_argument('--hasta', type=float)
    a.add_argument('--stems', action='store_true'); a.add_argument('--mp3', action='store_true'); a.add_argument('--sin-png', action='store_true'); o = a.parse_args(); import medir
    t = time.time(); p = cargar(o.id); print(f'{p.id}: {len(p.eventos)} notas, {p.largo:.1f} s, {len(p.secciones)} secciones'); tramo = o.desde is not None or o.hasta is not None
    res = p.renderizar(o.desde, o.hasta, hilos=int(os.environ.get('ORQ_HILOS', '2')), stems=o.stems, registro=print if o.stems else None); res['t0'] = (o.desde or 0.) - res['desfase']; base = os.path.join(AUDIO, o.id + ('-tramo' if tramo else '')); os.makedirs(AUDIO, exist_ok=True)
    sf.write(base + '.wav', res['audio'], 48000, subtype='PCM_24')
    if o.stems:
        for k, x in [('melodia', res['melodia']), ('resto', res['resto']), *res['familias'].items()]: sf.write(f'{base}.{k}.wav', x, 48000, subtype='PCM_24')
    inf = medir.informe(p, res)
    if not o.sin_png: medir.dibujar(p, res, inf, base + '.png')
    print(f"  {inf['lufs']} LUFS · LRA {inf['lra']} · pico {inf['pico_real']} dBTP · correlación {inf['correlacion']} · melodía {inf['melodia']['media']} dB · render {res['info']['segundos_render']} s (total {time.time() - t:.0f} s) · limitador {res['info']['limitacion']} dB")
    print('  secciones: ' + '  '.join(f"{s['nombre']} {s['inicio']:.0f}s {s['lufs']}" for s in inf['secciones'])); print('  octavas frente a referencia: ' + ' '.join(f'{k}:{v:+.0f}' for k, v in inf['desvio_octavas'].items()))
    for x in inf['avisos'] or ['sin avisos']: print('  ·', x)
    if not tramo:
        s = {k: inf[k] for k in ('id', 'duracion', 'lufs', 'lra', 'pico_real', 'secciones', 'instrumentos', 'notas', 'octavas', 'correlacion', 'avisos')}; s = {**{k: p.meta.get(k) for k in ('titulo', 'familia', 'animo', 'bpm', 'compas', 'descripcion')}, **s, 'melodia_media_db': inf['melodia']['media']}
        os.makedirs(os.path.join(AQUI, 'salida'), exist_ok=True); json.dump(s, open(os.path.join(AQUI, 'salida', o.id + '.json'), 'w'), ensure_ascii=False, indent=1, default=float)
        if o.mp3:
            os.makedirs(MP3, exist_ok=True); m = p.meta
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', base + '.wav', '-ar', '44100', '-c:a', 'libmp3lame', '-q:a', '3', '-id3v2_version', '3', '-metadata', f"title={m['titulo']}", '-metadata', 'artist=Banda y orquesta de ten fe', '-metadata', 'album=Iberia Ferroviaria', '-metadata', f"genre={'Banda sonora'}", '-metadata', f"comment={m.get('descripcion', '')}", os.path.join(MP3, o.id + '.mp3')], check=True); print('  MP3:', os.path.join(MP3, o.id + '.mp3'), os.path.getsize(os.path.join(MP3, o.id + '.mp3')) // 1024, 'KB')


if __name__ == '__main__': main()
