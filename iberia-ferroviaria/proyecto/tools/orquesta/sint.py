"""Sintetizadores cálidos y discretos para el toque moderno: colchón analógico, sub-bajo, pulso, campana y granular.

Las ondas se construyen por suma de armónicos hasta la mitad de la frecuencia de muestreo, así que no hay «aliasing»;
el filtro se aplica a los propios armónicos y su barrido es un fundido entre tablas.
"""
import functools
import numpy as np
from sala import _semilla

SR = 48000
TAB = 4096


@functools.lru_cache(maxsize=512)
def _tabla(onda, f0, corte, pend=24.):
    """Un ciclo con filtro pasa bajos de `pend` dB por octava ya aplicado."""
    H = max(1, min(int(20000 / f0), TAB // 2 - 1)); h = np.arange(1, H + 1)
    a = {'sierra': 1 / h, 'cuadrada': np.where(h % 2, 1 / h, 0.), 'triangulo': np.where(h % 2, 1. / h ** 2, 0.), 'pulso': np.abs(np.sin(np.pi * h * .3)) / h}[onda]
    a = a / np.sqrt(1 + (h * f0 / corte) ** (pend / 3.01)); a[0] *= 1.
    F = np.zeros(TAB // 2 + 1, complex); F[1:H + 1] = -1j * a * TAB / 2
    y = np.fft.irfft(F, TAB); return np.append(y, y[0]).astype(np.float32)


def _osc(tab, fase):
    p = (fase % 1.) * TAB; i = p.astype(np.int32); f = (p - i).astype(np.float32); return tab[i] * (1 - f) + tab[i + 1] * f


def _fase(f0, n, rng, deriva=1.6):
    """Fase con una deriva lentísima, como un oscilador analógico (en cents)."""
    k = np.interp(np.arange(n), np.linspace(0, n, max(3, n // 24000 + 2)), rng.normal(0, deriva, max(3, n // 24000 + 2)))
    return np.cumsum(f0 * 2 ** (k / 1200) / SR) + rng.random()


def _env(n, a, r, dur):
    t = np.arange(n) / SR; e = np.clip(t / a, 0, 1); e = np.sin(e * np.pi / 2) ** 2
    q = np.clip((t - dur) / r, 0, 1); return (e * np.cos(q * np.pi / 2) ** 2).astype(np.float32)


def colchon(midi, dur, e, semilla, brillo=.4, ataque=1.2, cola=2.2, **_):
    rng = _semilla('colchon', semilla, midi); n = int((dur + cola) * SR); f0 = 440 * 2 ** ((midi - 69) / 12); y = np.zeros((n, 2), np.float32)
    c0 = 350 + 2600 * brillo; lento = .5 - .5 * np.cos(2 * np.pi * (np.arange(n) / SR * rng.uniform(.05, .1) + rng.random()))
    abre = (np.clip(np.arange(n) / SR / (ataque * 1.6), 0, 1) * (.55 + .45 * lento)).astype(np.float32)
    for d, pan in ((-7, -.8), (-3, .5), (2.5, -.4), (7.5, .85), (0, 0)):
        fa = _fase(f0 * 2 ** (d / 1200), n, rng); t0, t1 = _tabla('sierra', round(f0, 3), c0 * .45), _tabla('sierra', round(f0, 3), c0 * 1.5)
        v = _osc(t0, fa) * (1 - abre) + _osc(t1, fa) * abre; p = (pan + 1) * np.pi / 4; y[:, 0] += v * np.cos(p); y[:, 1] += v * np.sin(p)
    y += (.35 * np.sin(2 * np.pi * _fase(f0 / 2 if midi > 48 else f0, n, rng)))[:, None].astype(np.float32)
    return y * (_env(n, ataque, cola, dur) * .16)[:, None]


def sub(midi, dur, e, semilla, **_):
    rng = _semilla('sub', semilla, midi); n = int((dur + .25) * SR); f0 = 440 * 2 ** ((midi - 69) / 12); fa = _fase(f0, n, rng, .3) * 2 * np.pi
    v = np.sin(fa) + .22 * np.sin(2 * fa) + .06 * np.sin(3 * fa)
    return np.repeat((v * _env(n, .03, .22, dur) * .32).astype(np.float32)[:, None], 2, axis=1)


def pulso(midi, dur, e, semilla, brillo=.5, **_):
    rng = _semilla('pulso', semilla, midi); n = int((max(dur, .12) + .5) * SR); f0 = 440 * 2 ** ((midi - 69) / 12); t = np.arange(n) / SR
    ab = np.exp(-t / .13).astype(np.float32); y = np.zeros((n, 2), np.float32); c = 500 + 3800 * brillo * (.4 + e)
    for d, pan in ((-5, -.55), (5, .55)):
        fa = _fase(f0 * 2 ** (d / 1200), n, rng, .5); v = _osc(_tabla('pulso', round(f0, 3), round(c * .3)), fa) * (1 - ab) + _osc(_tabla('pulso', round(f0, 3), round(c)), fa) * ab
        p = (pan + 1) * np.pi / 4; y[:, 0] += v * np.cos(p); y[:, 1] += v * np.sin(p)
    en = np.clip(t / .004, 0, 1) * np.exp(-t / (.18 + .25 * min(dur, 1.))); return y * (en * .4).astype(np.float32)[:, None]


def campana_sint(midi, dur, e, semilla, **_):
    """Campana de cristal por modulación de frecuencia, muy suave."""
    rng = _semilla('campana', semilla, midi); n = int(3.6 * SR); f0 = 440 * 2 ** ((midi - 69) / 12); t = np.arange(n) / SR; y = np.zeros((n, 2), np.float32)
    for k, (d, pan) in enumerate(((-3, -.5), (3, .5))):
        w = 2 * np.pi * f0 * 2 ** (d / 1200) * t + rng.random() * 6
        v = np.sin(w + (.5 + .9 * e) * np.exp(-t / .5) * np.sin(3.5 * w)) + .3 * np.sin(2 * w) * np.exp(-t / .8)
        p = (pan + 1) * np.pi / 4; y[:, 0] += v * np.cos(p); y[:, 1] += v * np.sin(p)
    f = np.clip((n / SR - t) / .4, 0, 1); return y * (np.clip(t / .003, 0, 1) * np.exp(-t / 1.1) * f * .22).astype(np.float32)[:, None]


def granular(midi, dur, e, semilla, fuente=None, densidad=16., **_):
    """Nube de granos de una muestra real (`fuente`: función midi → audio estéreo a esa altura)."""
    rng = _semilla('granular', semilla, midi); n = int((dur + 2.) * SR); y = np.zeros((n + SR, 2), np.float32)
    alt = {m: fuente(m) for m in (midi, midi + 12, midi + 7)}
    for _k in range(int(dur * densidad)):
        x = alt[rng.choice([midi, midi + 12, midi + 7], p=[.55, .33, .12])]; g = int(SR * rng.uniform(.09, .28)); i = int(rng.uniform(.03, .5) * max(1, len(x) - g - 1))
        z = x[i:i + g] * np.hanning(min(g, len(x) - i))[:, None].astype(np.float32); t = int(rng.uniform(0, dur) * SR); p = (rng.uniform(-.9, .9) + 1) * np.pi / 4
        m = z.mean(axis=1) * rng.uniform(.4, 1.); y[t:t + len(z), 0] += m * np.cos(p); y[t:t + len(z), 1] += m * np.sin(p)
    return y[:n] * _env(n, min(1.5, dur * .4), 1.6, dur)[:, None]


SINT = {'colchon': colchon, 'sub': sub, 'pulso': pulso, 'campana_sint': campana_sint, 'granular': granular}
