"""Arreglos tranquilos para menús y trenes, con el canto y el reloj del máster.

  python3 calma.py <id>… [--desde s --hasta s]

Canta la misma melodía sobre la cuerda larga, las teclas y los bajos, sin apenas percusión ni metal. Un punteado de
cuerda (pizzicato) la acompaña por debajo, como acento.
Escribe dist/assets/musica/calma/<id>.mp3, con la misma duración que <id>.mp3.
"""
import argparse, os, subprocess, time
from render import cargar, AUDIO, MP3
import numpy as np, soundfile as sf
import motor, mezcla as M
SR = motor.SR


def nivel(x, seg=.4):
    n = int(seg * SR); k = len(x) // n + 1; y = np.pad((x ** 2).mean(axis=1), (0, k * n - len(x))).reshape(k, n).mean(axis=1)
    y = np.convolve(np.pad(y, 2, 'edge'), np.ones(5) / 5, 'valid'); return 10 * np.log10(y + 1e-10)


# Quién puntea cada altura (nota MIDI mínima) y cuánto se abre en la escena.
PUNTEO = ((62, 'violines1'), (52, 'violas'), (38, 'chelos'), (24, 'contrabajos'))
CUERDA = {'violines1', 'violines2', 'violas', 'chelos', 'contrabajos', 'violin_solo', 'violin_solo2', 'viola_sola', 'chelo_solo', 'contrabajo_solo'}


def punteado(p):
    """La misma partitura en pizzicato: canta la melodía y la cuerda puntea su acorde donde antes lo sostenía."""
    ev, visto = [], set()
    for e in sorted(p.lista(), key=lambda e: (not e.get('mel'), e['t'])):
        m = e.get('midi')
        if m is None or e['vel'] <= .02: continue
        mel = bool(e.get('mel'))
        if not mel and e['inst'] not in CUERDA: continue
        m = float(m)
        while m > 88: m -= 12                                  # más arriba el punteado suena a madera, no a nota
        inst = next((n for lo, n in PUNTEO if m >= lo), 'contrabajos')
        llave = (round(e['t'] * 12), round(m))                 # dos voces al unísono puntean una sola vez
        if llave in visto: continue
        visto.add(llave)
        ev.append(dict(t=e['t'], dur=.5, midi=m, vel=min(.85, .3 + .55 * e['vel']) * (1. if mel else .72), inst=inst, art='pizz', mel=mel))
    return ev


def preparar(p):
    """Permite cambiar los acompañamientos sin desplazar el fundido entre pistas."""
    arreglo = getattr(p, 'arreglo_calma', None)
    if arreglo is None:
        return {}

    def referencia():
        compases = tuple(p.t(p.pulso(c)) for c in range(p.cursor + 1))
        melodia = tuple((e['t'], e['dur'], e['midi']) for e in p.lista() if e.get('mel'))
        return p.compas, p.largo, compases, melodia

    original = referencia()
    niveles = arreglo(p) or {}
    if referencia() != original:
        raise ValueError(f'{p.id} cambia el reloj o las notas de la melodía en el arreglo tranquilo')
    return niveles


def calmar(res, punta, *, pulso=.14, agudos=-3., nivel_db=-3., punteo_db=-15.):
    """La cuerda punteada acompaña el canto. Los niveles se miden frente a la grabación de referencia."""
    c = res['capas']; audio = res['audio']; n = len(audio)
    z = np.zeros((n, 2), np.float32); q = punta['audio'][:n]; z[:len(q)] = q
    mel = M.eq(c['mel'].copy(), [('agudos', 4200, agudos, .7)])
    y = c['cuerpo'] + .86 * mel + pulso * c['pulso']
    suena = lambda x: float(np.percentile(nivel(x), 75))
    # Donde el arreglo es casi solo ritmo entra más pulso, suavizado, para que no quede un hueco.
    w = np.clip((nivel(audio) - nivel(y) - 6.) / 9, 0, 1) * np.clip((nivel(audio) + 60) / 12, 0, 1)
    w = np.convolve(np.pad(w, 3, 'edge'), np.hanning(9)[1:-1] / np.hanning(9)[1:-1].sum(), 'valid')
    g = np.interp(np.arange(n) / SR, (np.arange(len(w)) + .5) * .4, w).astype(np.float32)[:, None]
    y = y + g * .42 * M.eq(c['pulso'].copy(), [('agudos', 2600, -8., .7)])
    y = y * 10 ** ((suena(audio) + nivel_db - suena(y)) / 20)
    y = (y + z * 10 ** ((suena(audio) + punteo_db - suena(z)) / 20)).astype(np.float32)
    y = np.tanh(y * .9) / .9
    f = min(n, int(1.2 * SR)); y[-f:] *= np.linspace(1, 0, f, dtype=np.float32)[:, None]
    return y, dict(caida=float(np.median(nivel(audio) - nivel(y))), pico=float(20 * np.log10(np.abs(y).max() + 1e-9)))


if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('ids', nargs='+'); a.add_argument('--desde', type=float); a.add_argument('--hasta', type=float); o = a.parse_args()
    for i in o.ids:
        t = time.time()
        p = cargar(i)
        niveles = preparar(p)
        hilos = int(os.environ.get('ORQ_HILOS', '2'))
        res = p.renderizar(o.desde, o.hasta, hilos=hilos, capas=True)
        suma = sum(res['capas'].values())
        n = max(1, min(len(suma), len(res['audio'])) - 2 * SR)
        dif = 20 * np.log10(np.abs(suma[:n] - res['audio'][:n]).max() + 1e-9)
        ev = punteado(p)
        mezcla = {**p.mezcla, 'rev': p.mezcla.get('rev', motor.MEZCLA['rev']) - 2}
        punta = motor.renderizar(ev, p.largo, p.id + '/punteado', mezcla, (),
                                 o.desde, o.hasta, hilos=hilos)
        y, inf = calmar(res, punta, **niveles)
        tramo = o.desde is not None or o.hasta is not None
        ruta = os.path.join(AUDIO, 'capas', i + ('-tramo' if tramo else '')); os.makedirs(os.path.dirname(ruta), exist_ok=True); sf.write(ruta + '.calma.wav', y, SR)
        if tramo: sf.write(ruta + '.wav', res['audio'], SR)
        else:
            sf.write(ruta + '.wav', res['audio'], SR, subtype='PCM_16')
            d = os.path.join(MP3, 'calma'); os.makedirs(d, exist_ok=True)
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', ruta + '.calma.wav', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '112k', '-map_metadata', '-1', os.path.join(d, i + '.mp3')], check=True)
        print(f"{i}: {len(y) / SR:.1f} s · capas frente al máster {dif:.0f} dB · calma {-inf['caida']:.1f} dB · pico {inf['pico']:.1f} dB · {len(ev)} notas punteadas · {time.time() - t:.0f} s", flush=True)
