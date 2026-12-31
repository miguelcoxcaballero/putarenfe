"""Versión calmada de cada pieza, para los menús: el mismo arreglo y el mismo compás que el máster.

  python3 calma.py <id>… [--desde s --hasta s]

Suena lo que sostiene la pieza (cuerda larga, teclas, guitarras y bajos), la melodía en segundo plano y casi nada
de percusión, metal ni golpes cortos. Donde el arreglo es solo pulso, se deja pasar algo más para que no se apague.
Escribe dist/assets/musica/calma/<id>.mp3, con la misma duración que <id>.mp3.
"""
import argparse, os, subprocess, sys, time
from render import cargar, AUDIO, MP3
import numpy as np, soundfile as sf
from scipy import signal
import motor, mezcla as M
SR = motor.SR


def nivel(x, seg=.4):
    n = int(seg * SR); k = len(x) // n + 1; y = np.pad((x ** 2).mean(axis=1), (0, k * n - len(x))).reshape(k, n).mean(axis=1)
    y = np.convolve(np.pad(y, 2, 'edge'), np.ones(5) / 5, 'valid'); return 10 * np.log10(y + 1e-10)


def calmar(res):
    c = res['capas']; audio = res['audio']
    mel = M.eq(c['mel'].copy(), [('agudos', 3200, -7., .7)])
    y = c['cuerpo'] + .52 * mel + .09 * c['pulso']
    falta = nivel(audio) - nivel(y) - 6.5                       # decibelios de más que cae la calma respecto al máster
    w = np.clip(falta / 9, 0, 1) * np.clip((nivel(audio) + 60) / 12, 0, 1)
    w = np.convolve(np.pad(w, 3, 'edge'), np.hanning(9)[1:-1] / np.hanning(9)[1:-1].sum(), 'valid')
    g = np.interp(np.arange(len(y)) / SR, (np.arange(len(w)) + .5) * .4, w).astype(np.float32)[:, None]
    y = y + g * (.4 * mel + .42 * M.eq(c['pulso'].copy(), [('agudos', 2600, -8., .7)]))
    f = min(len(y), int(1.2 * SR)); y[-f:] *= np.linspace(1, 0, f, dtype=np.float32)[:, None]
    return y, dict(caida=float(np.median(nivel(audio) - nivel(y))), relleno=float((w > .3).mean()))


if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('ids', nargs='+'); a.add_argument('--desde', type=float); a.add_argument('--hasta', type=float); o = a.parse_args()
    for i in o.ids:
        t = time.time(); p = cargar(i); res = p.renderizar(o.desde, o.hasta, hilos=2, capas=True); suma = sum(res['capas'].values()); n = min(len(suma), len(res['audio'])) - 2 * SR
        dif = 20 * np.log10(np.abs(suma[:n] - res['audio'][:n]).max() + 1e-9); y, inf = calmar(res); tramo = o.desde is not None
        ruta = os.path.join(AUDIO, 'capas', i + ('-tramo' if tramo else '')); os.makedirs(os.path.dirname(ruta), exist_ok=True); sf.write(ruta + '.calma.wav', y, SR)
        if tramo: sf.write(ruta + '.wav', res['audio'], SR)
        else:
            sf.write(ruta + '.wav', res['audio'], SR, subtype='PCM_16')
            d = os.path.join(MP3, 'calma'); os.makedirs(d, exist_ok=True)
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', ruta + '.calma.wav', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '112k', '-map_metadata', '-1', os.path.join(d, i + '.mp3')], check=True)
        print(f"{i}: {len(y) / SR:.1f} s · capas frente al máster {dif:.0f} dB · calma {-inf['caida']:.1f} dB · relleno {inf['relleno']:.0%} · {time.time() - t:.0f} s", flush=True)
