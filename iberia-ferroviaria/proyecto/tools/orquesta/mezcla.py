"""Proceso de mezcla y máster: ecualizadores, compresión con curva de ganancia explícita, sonoridad y limitador.

Las dinámicas devuelven su curva de ganancia (a 750 Hz) en vez de solo el audio: así las pistas separadas (melodía,
acompañamiento, familias) pasan por la misma ganancia que la mezcla y suman exactamente lo que se oye.
"""
import numpy as np
from scipy import signal
import nucleo as N
from biblioteca import filtro_k

SR = 48000
PASO = 64  # muestras por punto de control


# ---------------------------------------------------------------- ecualización
def biquad(tipo, f, g=0., q=.707):
    A = 10 ** (g / 40); w = 2 * np.pi * min(f, SR * .49) / SR; c, s = np.cos(w), np.sin(w); al = s / (2 * q)
    if tipo == 'pico': b, a = [1 + al * A, -2 * c, 1 - al * A], [1 + al / A, -2 * c, 1 - al / A]
    elif tipo == 'pa': b, a = [(1 + c) / 2, -1 - c, (1 + c) / 2], [1 + al, -2 * c, 1 - al]
    elif tipo == 'pb': b, a = [(1 - c) / 2, 1 - c, (1 - c) / 2], [1 + al, -2 * c, 1 - al]
    elif tipo == 'banda': b, a = [al, 0, -al], [1 + al, -2 * c, 1 - al]
    else:
        r = 2 * np.sqrt(A) * al; m = 1 if tipo == 'graves' else -1  # estantes
        b = [A * ((A + 1) - m * (A - 1) * c + r), m * 2 * A * ((A - 1) - m * (A + 1) * c), A * ((A + 1) - m * (A - 1) * c - r)]
        a = [(A + 1) + m * (A - 1) * c + r, -m * 2 * ((A - 1) + m * (A + 1) * c), (A + 1) + m * (A - 1) * c - r]
    return np.array(b + a) / a[0]


def eq(x, bandas):
    """bandas: lista de (tipo, Hz, dB, Q) con tipo pa, pb, pico, graves, agudos."""
    return N.filtrar(np.array([biquad(*b) for b in bandas]), x) if bandas else x


# ---------------------------------------------------------------- sonoridad (BS.1770-4 y EBU 3342)
def _k_bloques(x, paso=.1):
    y = N.filtrar(filtro_k(SR), x); n = int(SR * paso); m = len(y) // n
    return (y[:m * n].astype(np.float64) ** 2).reshape(m, n, -1).mean(axis=1).sum(axis=1)


def _db(p): return 10 * np.log10(np.maximum(p, 1e-12)) - .691


def sonoridad(x):
    """LUFS integrados, LRA y curvas momentánea (0,4 s) y a corto plazo (3 s), una por décima."""
    b = _k_bloques(x)
    if len(b) < 5: return dict(lufs=-99., lra=0., momentanea=np.array([-99.]), corta=np.array([-99.]))
    m = np.convolve(b, np.ones(4) / 4, 'valid'); u = m[_db(m) > -70]
    if not len(u): return dict(lufs=-99., lra=0., momentanea=_db(m), corta=_db(m))
    u = u[_db(u) > _db(u.mean()) - 10]; L = float(_db(u.mean()))
    c = np.convolve(b, np.ones(min(30, len(b))) / min(30, len(b)), 'valid'); v = c[_db(c) > -70]; lra = 0.
    if len(v) > 3:
        v = _db(v[_db(v) > _db(v.mean()) - 20]); lra = float(np.percentile(v, 95) - np.percentile(v, 10))
    return dict(lufs=L, lra=lra, momentanea=_db(m), corta=_db(c))


def pico_real(x):
    """Pico real en dBTP con sobremuestreo ×4 (solo se mira cerca de los picos de muestra, que es donde importa)."""
    a = np.abs(x).max(axis=1); u = a.max() * .7
    if u <= 0: return -120.
    b = len(a) // 512 + 1; blo = np.pad(a, (0, b * 512 - len(a))).reshape(b, 512).max(axis=1); mx = 0.
    for k in np.flatnonzero(blo > u):
        i = max(0, k * 512 - 64); z = signal.resample_poly(x[i:i + 640], 4, 1, axis=0); z = z[192 if i else 0:2368 if i + 640 < len(x) else None]; mx = max(mx, float(np.abs(z).max()))
    return 20 * np.log10(mx + 1e-12)


# ---------------------------------------------------------------- dinámica
def _nivel(x, rapido=True):
    n = len(x) // PASO + 1; p = np.pad((x.astype(np.float32) ** 2).max(axis=1) if not rapido else (x ** 2).mean(axis=1), (0, n * PASO - len(x)))
    return p.reshape(n, PASO).mean(axis=1).astype(np.float64)


def compresor(x, umbral, razon=2., ataque=.02, caida=.25, codo=6., lateral=None):
    """Curva de ganancia (lineal, a PASO muestras). umbral en dB RMS. Con filtro lateral que ignora los subgraves."""
    y = eq(x if lateral is None else lateral, [('pa', 110, 0, .6)])
    p = _nivel(y); fs = SR / PASO; p = signal.lfilter([1 - np.exp(-1 / (.01 * fs))], [1, -np.exp(-1 / (.01 * fs))], p)
    L = 10 * np.log10(p + 1e-12); e = L - umbral
    gr = np.where(e > codo / 2, e, np.where(e < -codo / 2, 0., (e + codo / 2) ** 2 / (2 * codo))) * (1 - 1 / razon)
    a, c = np.exp(-1 / (ataque * fs)), np.exp(-1 / (caida * fs)); out = np.empty_like(gr); s = 0.
    for i, v in enumerate(gr.tolist()):
        k = a if v > s else c; s = k * s + (1 - k) * v; out[i] = s
    return 10 ** (-out / 20)


def aplicar(x, g):
    """Multiplica por una curva de control interpolada linealmente."""
    return N.ganancia(x, g, PASO)


def nivelador(x, objetivo_lra=11.):
    """Ajuste lento (segundos) que acerca los pasajes extremos cuando la pieza es demasiado desigual para fondo de juego."""
    s = sonoridad(x)
    n = len(x) // PASO + 1
    if s['lra'] <= objetivo_lra: return np.ones(n)
    c = s['corta']; k = 1 - objetivo_lra / s['lra']; dif = np.clip((s['lufs'] - 1.5 - c) * k, -5, 7); dif[c < s['lufs'] - 28] = 0
    dif = np.convolve(np.pad(dif, 15, mode='edge'), np.hanning(31) / np.hanning(31).sum(), 'valid')
    return 10 ** (np.interp(np.arange(n) * PASO / SR, np.arange(len(dif)) * .1 + 1.5, dif) / 20)


def saturar(x, q=.12):
    """Saturación suave de tercer armónico: apenas se oye, pero redondea los picos."""
    return (x - q * x ** 3).astype(np.float32) if np.abs(x).max() < 1.2 else np.tanh(x)


def limitador(x, techo=-1.3, antic=.0025, caida=.12):
    """Curva de ganancia de un limitador con anticipación y detección de pico real (×4)."""
    T = 10 ** (techo / 20); n = len(x) // PASO + 1
    a = np.abs(x).max(axis=1); pk = np.pad(a, (0, n * PASO - len(a))).reshape(n, PASO).max(axis=1)
    for k in np.flatnonzero(pk > T * .8):  # pico real de los bloques que se acercan al techo
        i = max(0, k * PASO - 32); z = signal.resample_poly(x[i:i + PASO + 64], 4, 1, axis=0); pk[k] = max(pk[k], np.abs(z[128:128 + 4 * PASO]).max() if len(z) > 130 else 0)
    nec = np.minimum(1., T / np.maximum(pk, 1e-9)); m = int(np.ceil(antic * SR / PASO)) + 1
    from scipy.ndimage import minimum_filter1d
    g = minimum_filter1d(nec, 2 * m + 1); r = np.exp(-PASO / SR / caida); s = 1.; out = np.empty_like(g)
    for i, v in enumerate(g.tolist()):
        s = v if v < s else r * s + (1 - r) * v; out[i] = s
    v = np.hanning(2 * m + 1)[1:-1]; v /= v.sum()
    return np.minimum(np.convolve(np.pad(out, len(v) // 2, mode='edge'), v, 'valid')[:n], 1.)
