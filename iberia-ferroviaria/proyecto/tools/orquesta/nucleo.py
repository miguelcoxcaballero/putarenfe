"""Bucles rápidos: usa nucleo.c compilado al vuelo (libera el GIL, así los hilos rinden de verdad) o, si no hay compilador, numpy y scipy."""
import ctypes, hashlib, os, shutil, subprocess
import numpy as np
from scipy import signal

_AQUI = os.path.dirname(os.path.abspath(__file__)); _C = None
_F = np.ctypeslib.ndpointer(np.float32, flags='C_CONTIGUOUS'); _D = np.ctypeslib.ndpointer(np.float64, flags='C_CONTIGUOUS')


def _cargar():
    cc = shutil.which('gcc') or shutil.which('clang') or shutil.which('cc'); src = os.path.join(_AQUI, 'nucleo.c')
    if not cc or os.environ.get('ORQ_SIN_C'): return None
    d = os.path.join(os.environ.get('ORQ_CACHE', '/home/user/cache/orquesta')); os.makedirs(d, exist_ok=True); so = os.path.join(d, 'nucleo-' + hashlib.sha1(open(src, 'rb').read()).hexdigest()[:12] + '.so')
    if not os.path.exists(so):
        t = f'{so}.{os.getpid()}'
        if subprocess.run([cc, '-O3', '-march=native', '-ffast-math', '-shared', '-fPIC', src, '-o', t, '-lm'], capture_output=True).returncode: return None
        os.replace(t, so)
    c = ctypes.CDLL(so); L, I, V = ctypes.c_long, ctypes.c_int, ctypes.c_void_p
    c.biquads.argtypes = [V, V, L, _D, I]; c.sumar.argtypes = [V, V, V, L, _F, V, L, I, L]; c.ganancia.argtypes = [V, L, _D, L, I]; c.doblar.argtypes = [V, L, _F, L, V]
    for f in (c.biquads, c.sumar, c.ganancia, c.doblar, c.preparar_tabla): f.restype = None
    c.preparar_tabla(); return c


_C = _cargar()


def filtrar(sos, x, en_sitio=False):
    """Filtro sos sobre audio estéreo (n, 2) float32."""
    sos = np.atleast_2d(np.asarray(sos, float))
    if _C is None or x.ndim != 2 or x.shape[1] != 2 or len(sos) > 16: return signal.sosfilt(sos, x, axis=0).astype(np.float32)
    x = np.ascontiguousarray(x, np.float32); y = x if en_sitio else np.empty_like(x); _C.biquads(x.ctypes.data, y.ctypes.data, len(x), np.ascontiguousarray(sos[:, [0, 1, 2, 4, 5]]).ravel(), len(sos)); return y


def sumar(dst, i, x, d, env, s, pc, ini=0):
    """dst[i:] += (x + d·s)·env con las curvas dadas cada `pc` muestras."""
    if i < 0: x = x[-i:]; d = d[-i:] if d is not None else None; ini += -i; i = 0
    n = min(len(x), len(dst) - i)
    if n <= 0: return
    env = np.ascontiguousarray(env, np.float32); s = None if s is None or d is None else np.ascontiguousarray(s, np.float32)
    if s is None: d = None
    if _C is not None and x.flags.c_contiguous and (d is None or d.flags.c_contiguous):
        _C.sumar(dst[i:].ctypes.data, x.ctypes.data, None if d is None else d.ctypes.data, n, env, None if s is None else s.ctypes.data, len(env), pc, ini); return
    t = (np.arange(n) + ini) / pc; k = np.arange(len(env)); e = np.interp(t, k, env).astype(np.float32)[:, None]; dst[i:i + n] += x[:n] * e if d is None else (x[:n] + d[:n] * np.interp(t, k, s).astype(np.float32)[:, None]) * e


def ganancia(x, g, pc):
    g = np.ascontiguousarray(g, np.float64)
    if _C is not None and x.flags.c_contiguous and x.dtype == np.float32: _C.ganancia(x.ctypes.data, len(x), g, len(g), pc)
    else: x *= np.interp((np.arange(len(x)) - pc // 2) / pc, np.arange(len(g)), g).astype(np.float32)[:, None]
    return x


def doblar(x, bend):
    """Lee x con la afinación desviada `bend` semitonos (uno por muestra)."""
    x = np.ascontiguousarray(x, np.float32); b = np.ascontiguousarray(bend, np.float32); n = len(b); y = np.empty((n, 2), np.float32)
    if _C is not None: _C.doblar(x.ctypes.data, len(x), b, n, y.ctypes.data); return y
    p = np.concatenate([[0.], np.cumsum(2. ** (b.astype(float) / 12))[:-1]]); i = p.astype(np.int64); f = p - i; y[:] = 0; W = np.stack([np.sinc(k - f) * np.cos((k - f) / 9 * np.pi / 2) ** 2 for k in range(-7, 9)]); W /= W.sum(axis=0)
    for k, w in zip(range(-7, 9), W): y += x[np.clip(i + k, 0, len(x) - 1)] * w.astype(np.float32)[:, None]
    return y
