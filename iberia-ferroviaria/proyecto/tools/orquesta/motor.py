"""Motor de render orquestal sin conexión: 48 kHz estéreo en coma flotante.

Evento (dict):  inst, art, t (s), dur (s), midi, vel (0..1)
  opcionales:   expr (curva de expresión: «cresc», «dim», «arco», «fp», «sfz», «crece_cae» o [(fracción, factor), …])
                mel (es la melodía), leg (ligada a la anterior), voz (para separar líneas del mismo instrumento)
                pan (-1..1), dist (m), ataque (s), cola (s), porta (0..1), g (dB), afina (semitonos, percusión), vib (cents, Hz)

Cómo suena una nota: se eligen las grabaciones más cercanas de cada biblioteca, se corrige su afinación medida, se funden
sus capas dinámicas según la expresión instante a instante (y un filtro inclinado rellena lo que falta entre capas),
se alarga con bucles de igual potencia si hace falta y se encadena con la anterior con un fundido cruzado y un deslizamiento
mínimo de afinación si va ligada. Cada «atril» (biblioteca) tiene su propio tiempo, afinación y turno de tomas.
"""
import hashlib, json, os, threading, time
from concurrent.futures import ThreadPoolExecutor

os.environ.setdefault('OMP_NUM_THREADS', '2')
import numpy as np
from scipy import signal
from scipy.fft import rfft, irfft

import biblioteca as B
import mezcla as M
import nucleo as N
import sala as S
import sint

try:
    import soxr
    def _remuestrear(x, de, a): return soxr.resample(x, de, a, quality='HQ')
except ImportError:                                     # sin soxr: polifásico de scipy, igual de limpio pero más lento
    from fractions import Fraction
    def _remuestrear(x, de, a):
        f = Fraction(a / de).limit_denominator(1200); return signal.resample_poly(x, f.numerator, f.denominator, axis=0).astype(np.float32)

SR = 48000
PC = 32            # muestras por punto de control de las envolventes
MARGEN = .35       # silencio inicial para que quepan los ataques adelantados
REF = -23.         # sonoridad (LUFS) de una nota a expresión 1
AQUI = os.path.dirname(os.path.abspath(__file__))
PREP = os.path.join(B.CACHE, 'prep')
VERSION_PREP = 5


# ------------------------------------------------------------------ fichas de los instrumentos
def _i(fam, **k):
    d = dict(fam=fam, solo=False, atq=.05, leg=.08, porta=.12, sigma=.006, rel=.18, dbinc=-12., cents=2.5, arts={}, respira=.0)
    d.update(k); return d


def _seccion(**k): return _i('cuerda', **{**dict(atq=.085, leg=.11, porta=.3, sigma=.009, rel=.24, dbinc=-10., cents=3.), **k})
def _solista(**k): return _i('solista', solo=True, atq=.06, leg=.095, porta=.38, sigma=.007, rel=.2, dbinc=-11., cents=1.5, **k)
def _madera(**k): return _i('madera', solo=True, atq=.038, leg=.065, porta=.1, sigma=.006, rel=.12, dbinc=-12., cents=1.5, respira=.05, **k)
def _metal(**k): return _i('metal', atq=.04, leg=.075, porta=.14, sigma=.006, rel=.17, dbinc=-17., cents=2., respira=.05, **k)
def _tecla(fam='tecla', **k):
    d = dict(sigma=.004, rel=.2, dbinc=-11., cents=0., leg=0., porta=0., solo=True); d.update(k); return _i(fam, **d)
def _perc(fam='percusion', **k): return _i(fam, **{**dict(sigma=.004, rel=.2, dbinc=-9., cents=8., solo=True), **k})


CORTAS = {'spic': (('spic', 'vsco', 1.), ('stac', 'sso', .55)), 'stac': (('stac', 'sso', 1.), ('spic', 'vsco', .6))}
FICHAS = {
    'violines1': _seccion(arts=CORTAS), 'violines2': _seccion(arts=CORTAS, vecina=True), 'violas': _seccion(arts=CORTAS), 'chelos': _seccion(arts=CORTAS),
    'contrabajos': _seccion(cents=1.2, arts={**CORTAS, 'sus': (('sus', 'sso', 1.), ('sus', 'smolken', .8), ('sus', 'vsco', .6))}),
    'violin_solo': _solista(), 'violin_solo2': _solista(), 'viola_sola': _solista(), 'chelo_solo': _solista(), 'contrabajo_solo': _solista(),
    'flauta': _madera(), 'flauta2': _madera(), 'flautas': _madera(), 'flautin': _madera(), 'flauta_alto': _madera(), 'flauta_pico': _madera(), 'oboe': _madera(), 'oboes': _madera(),
    'corno_ingles': _madera(), 'clarinete': _madera(), 'clarinetes': _madera(), 'clarinete_bajo': _madera(), 'fagot': _madera(), 'fagotes': _madera(), 'contrafagot': _madera(),
    'trompa': _metal(solo=True), 'trompas': _metal(arts={'sus': (('sus', 'sso', 1.), ('sus', 'vsco', .55))}), 'trompeta': _metal(solo=True),
    'trompetas': _metal(arts={'sus': (('sus', 'sso', 1.), ('sus', 'vsco', .6))}), 'trombon': _metal(solo=True), 'trombones': _metal(arts={'sus': (('sus', 'sso', 1.), ('sus', 'vsco', .6))}),
    'trombon_bajo': _metal(solo=True), 'tuba': _metal(solo=True), 'saxo': _i('solista', solo=True, atq=.03, leg=.06, porta=.15, rel=.12, dbinc=-13., cents=1.5, respira=.05),
    'saxo_tenor': _i('solista', solo=True, atq=.03, leg=.06, porta=.15, rel=.12, dbinc=-13., cents=1.5, respira=.05), 'armonica': _i('solista', solo=True, atq=.04, leg=.05, rel=.12),
    'coro_mujeres': _i('coro', atq=.12, leg=.16, porta=.2, sigma=.012, rel=.35, dbinc=-10.), 'coro_hombres': _i('coro', atq=.12, leg=.16, porta=.2, sigma=.012, rel=.35, dbinc=-10.),
    'organo': _i('tecla', atq=.03, leg=0., rel=.2, dbinc=0., cents=0., solo=True), 'copas': _i('afinada', atq=.2, rel=1., solo=True),
    'piano': _tecla(rel=.16, capas_finas=True), 'piano_vertical': _tecla(rel=.16), 'rhodes': _tecla(rel=.14), 'clave': _tecla(rel=.12, dbinc=0.),
    'guitarra': _tecla('guitarra', rel=.22, suena=.25, dbinc=-13.), 'arpa': _tecla('afinada', rel=.7, suena=2.2, dbinc=-14.), 'arpa_folk': _tecla('afinada', rel=.6, suena=1.6),
    'bajo_electrico': _tecla('bajo', rel=.1), 'contrabajo_jazz': _tecla('bajo', rel=.11, cents=3., suena=.05),
    'celesta': _tecla('afinada', rel=.5, suena=1.2), 'glockenspiel': _tecla('afinada', rel=.6, suena=3.), 'crotalos': _tecla('afinada', rel=.6, suena=4.), 'xilofono': _tecla('afinada', suena=2., rel=.3),
    'marimba': _tecla('afinada', suena=2., rel=.4, atq=.02), 'vibrafono': _tecla('afinada', rel=.5, suena=.3, atq=.05), 'campanas': _tecla('afinada', rel=.8, suena=6.), 'campanillas': _tecla('afinada', rel=.6, suena=3.),
    'kalimba': _tecla('afinada', suena=1.5, rel=.3), 'timbales': _tecla('percusion', suena=4., rel=.5, cents=3., atq=.02),
    **{k: _perc() for k in ('bombo', 'caja', 'platos', 'plato_susp', 'gong', 'triangulo', 'pandereta', 'castanuelas', 'caja_china', 'cascabeles', 'cortina', 'bell_tree', 'yunque', 'freno', 'silbato_tren', 'mar', 'latigo')},
    **{k: _perc('ritmo') for k in ('palmas', 'cajon', 'congas', 'bongos', 'darbuka', 'pandero', 'shaker', 'cabasa', 'guiro', 'claves', 'bateria')},
    **{k: _i('sinte', sigma=0.) for k in sint.SINT},
}
ALIAS = {'violines': 'violines1', 'piccolo': 'flautin', 'cello': 'chelo_solo', 'violin': 'violin_solo', 'viola': 'viola_sola', 'vibes': 'vibrafono', 'contrabajo': 'contrabajo_solo', 'saxofon': 'saxo', 'glock': 'glockenspiel', 'coro': 'coro_mujeres'}
# si falta una articulación, se busca en este orden
SUPLENTES = {'stac': ('stac', 'spic', 'sus'), 'spic': ('spic', 'stac', 'sus'), 'nv': ('nv', 'sus'), 'exp': ('exp', 'sus'), 'sus': ('sus', 'normal'), 'marc': ('sus',), 'trem': ('trem', 'sus'), 'pizz': ('pizz',), 'arm': ('arm', 'sus'),
             'legno': ('legno', 'spic'), 'sord': ('sord', 'sus'), 'harmon': ('harmon', 'sord', 'sus'), 'redoble': ('redoble', 'trem', 'normal'), 'redoble_cresc': ('redoble_cresc', 'redoble', 'normal')}
# ecualización por familia: limpia graves que no son de la nota, suaviza asperezas y da aire
EQ_FAM = {
    'cuerda': [('pa', 38, 0, .7), ('pico', 260, -1.2, .8), ('pico', 2900, -1.6, .9), ('agudos', 9000, 1.2, .7)],
    'solista': [('pa', 45, 0, .7), ('pico', 3200, -1., 1.), ('agudos', 10000, .8, .7)],
    'madera': [('pa', 70, 0, .7), ('pico', 1500, -.8, .8), ('agudos', 9000, 1., .7)],
    'metal': [('pa', 38, 0, .7), ('pico', 380, -1., .8), ('pico', 2600, -1.2, .9)],
    'coro': [('pa', 90, 0, .7), ('pico', 2800, -1.5, .9), ('agudos', 9000, 1.5, .7)],
    'afinada': [('pa', 40, 0, .7), ('pico', 3500, -1., .8)],
    'tecla': [('pa', 32, 0, .7), ('pico', 280, -1.2, .8), ('agudos', 8500, .8, .7)],
    'guitarra': [('pa', 70, 0, .7), ('pico', 220, -1., .9), ('pico', 3400, -1., .9), ('agudos', 9000, 1.5, .7)],
    'bajo': [('pa', 30, 0, .7), ('pico', 240, -1.5, .9)],
    'percusion': [('pa', 28, 0, .7), ('pico', 400, -1.5, .8)],
    'ritmo': [('pa', 34, 0, .7), ('pico', 420, -1.5, .8), ('agudos', 9000, -1., .7)],
    'sinte': [('pa', 28, 0, .7), ('pico', 300, -1.5, .7)],
}
# compresión por familia: (umbral sobre su propia sonoridad en dB, razón, ataque, caída)
COMP_FAM = {'cuerda': (3, 1.5, .04, .35), 'solista': (1, 1.8, .025, .25), 'madera': (2, 1.6, .03, .25), 'metal': (2, 1.7, .025, .3), 'tecla': (2, 1.8, .02, .25), 'guitarra': (1, 2., .012, .18), 'bajo': (0, 2.4, .02, .2),
            'percusion': (5, 1.6, .012, .3), 'ritmo': (3, 1.9, .012, .14), 'coro': (2, 1.5, .04, .35), 'afinada': (3, 1.6, .015, .25), 'sinte': (2, 1.6, .03, .3)}
MEZCLA = dict(sala='gran_sala', rev=0., cerca=0., realce_mel=2., hueco_mel=2.5, niveles={}, lufs=-17., techo=-1.4, lra_max=11.5, brillo=0., calor=0., rev_fam={})


def calibracion():
    f = os.path.join(AQUI, 'calibracion.json')
    return json.load(open(f)) if os.path.exists(f) else {}


_CAL = calibracion()


# ------------------------------------------------------------------ preparación de cada grabación
class Muestra:
    __slots__ = ('x', 'sr', 'est', 'ata', 'lazos', 'cima', 'tipo', 'n')


def _rms_env(x, sr, ms, h):
    p = (x ** 2).mean(axis=1); nb = len(p) // h
    if nb < 2: return np.sqrt(np.array([p.mean(), p.mean()]) + 1e-14)
    e = p[:nb * h].reshape(nb, h).mean(axis=1); return np.sqrt(B._suave(e, max(1, ms / 1000 * sr / h)) + 1e-14)


def _lazos(m, sr, a, b):
    """Puntos de bucle: pares (salida, entrada, ancho, correlación) cuyo tramo de fundido se parece más."""
    out = []; D = b - a
    if D < .45 * sr: return out
    W = int(min(.32 * sr, D * .28)); fin = b
    for intento in range(3):
        if fin - a < 2 * W + .3 * sr: break
        ref = m[fin - W:fin]; lim = fin - max(int(.4 * D), W + int(.25 * sr)); zona = m[a:lim]
        if len(zona) < W + 64: break
        cc = signal.fftconvolve(zona, ref[::-1], 'valid'); ac = np.cumsum(np.concatenate([[0.], zona.astype(np.float64) ** 2])); en = np.sqrt(np.maximum(ac[W:] - ac[:-W], 1e-9)) * np.sqrt((ref.astype(np.float64) ** 2).sum() + 1e-9)
        r = cc / en[:len(cc)]; k = int(np.argmax(r - .12 * np.arange(len(r)) / len(r))); out.append((int(fin), int(a + k + W), int(W), float(np.clip(r[k], 0, .98))))
        fin = int(fin - max(.17 * D, .2 * sr))
    return out


def _preparar(e, atq_obj):
    x, sr = B.leer(e['ruta'], e.get('mics') or ())
    i = max(0, int((e['ini'] - .001) * sr)); f = min(len(x), int((e['fin'] + .05) * sr)); x = x[i:f].copy(); o = i / sr
    f0 = 440 * 2 ** ((e['midi'] - 69) / 12) if e['midi'] is not None else None
    x = signal.sosfilt(signal.butter(2, max(22., f0 * .55) if f0 else 24., 'highpass', fs=sr, output='sos'), x, axis=0).astype(np.float32)
    q = Muestra(); q.sr = sr; q.tipo = e['tipo']; q.lazos = []; q.est = 0; q.cima = 0
    h = max(1, int(sr * .004)); K = B.filtro_k(sr)
    if e['tipo'] == 'sost':
        a, b = max(0., e['est0'] - o), e['est1'] - o; lenta = _rms_env(x, sr, 420, h); rap = _rms_env(x, sr, 45, h); nb = len(lenta)
        ia, ib = int(a * sr / h), max(int(b * sr / h), int(a * sr / h) + 3); med = float(np.median(lenta[ia:ib]))
        t = np.arange(nb) * h / sr
        ga = np.clip(med * np.minimum(1, (t + .004) / atq_obj) ** .7 / np.maximum(rap, 1e-9), 1., 5.)   # el arco lento llega antes a su sonido
        gl = np.clip((med / np.maximum(lenta, 1e-9)) ** .85, .4, 3.2); mz = np.clip((t - a * .6) / max(.12, a * .4 + .15), 0, 1)
        g = ga * (1 - mz) + gl * mz; g[min(ib, nb - 1):] = g[min(ib, nb - 1)]; g = B._suave(g, .03 * sr / h)
        x *= np.interp(np.arange(len(x)), (np.arange(nb) + .5) * h, g).astype(np.float32)[:, None]
        rap = _rms_env(x, sr, 20, h); q.ata = float(np.argmax(rap > med * .5)) * h / sr; q.est = float(max(.05, np.argmax(rap > med * .85) * h / sr))
        A, Z = int((max(q.est, min(a, 1.2)) + .04) * sr), int((b - .06) * sr)
        q.lazos = _lazos(x.mean(axis=1) if abs(x.mean(axis=1)).max() > .3 * abs(x).max() else x[:, 0], sr, A, min(Z, len(x) - 8))
        y = signal.sosfilt(K, x[:min(len(x), int(b * sr) + 1)], axis=0); s = _rms_env(y, sr, 200, h); niv = 20 * np.log10(np.median(s[int(q.est * sr / h):]) + 1e-9) + 3.01 - .691
    else:
        rap = _rms_env(x, sr, 12, h); q.ata = float(np.argmax(rap > rap.max() * .5)) * h / sr if e['tipo'] != 'efecto' else 0.
        y = signal.sosfilt(K, np.pad(x, ((0, int(.25 * sr)), (0, 0))), axis=0); s = _rms_env(y, sr, 200, h); q.cima = float(np.argmax(s)) * h / sr; niv = 20 * np.log10(s.max() + 1e-9) + 3.01 - .691
        fu = min(len(x), int(.03 * sr)); x[-fu:] *= np.linspace(1, 0, fu)[:, None].astype(np.float32)
    x[:int(.001 * sr) + 1] *= np.linspace(0, 1, int(.001 * sr) + 1)[:, None].astype(np.float32)
    x *= np.float32(10 ** ((REF - niv) / 20)); q.x = x; q.n = len(x); return q


def preparar(e, atq_obj=.06):
    """Grabación recortada, sin graves ajenos, con el sostenido allanado, normalizada en sonoridad y con sus bucles (en caché de disco)."""
    k = hashlib.sha1(json.dumps([VERSION_PREP, e['ruta'], e['tipo'], round(e['midi'] or 0, 3), e['ini'], e['fin'], e.get('est0'), e.get('est1'), bool(e.get('mics')), round(atq_obj, 3)]).encode()).hexdigest()[:20]
    f = os.path.join(PREP, k[:2], k + '.npz')
    if os.path.exists(f):
        try:
            z = np.load(f); q = Muestra(); q.x = z['x'].astype(np.float32) * np.float32(z['esc']); q.sr, q.est, q.ata, q.cima = int(z['m'][0]), float(z['m'][1]), float(z['m'][2]), float(z['m'][3])
            q.lazos = [(int(a), int(b), int(c), float(d)) for a, b, c, d in z['lz']]; q.tipo = e['tipo']; q.n = len(q.x); return q
        except Exception:
            pass
    q = _preparar(e, atq_obj); os.makedirs(os.path.dirname(f), exist_ok=True); esc = float(np.abs(q.x).max() / 32700) or 1.
    tmp = f'{f}.{os.getpid()}.{threading.get_ident()}.npz'
    np.savez(tmp, x=np.round(q.x / esc).astype(np.int16), esc=esc, m=np.array([q.sr, q.est, q.ata, q.cima]), lz=np.array(q.lazos, dtype=np.float64).reshape(-1, 4)); os.replace(tmp, f)
    return q


def _alargar(q, n):
    """Extiende una nota tenida hasta n muestras encadenando bucles con fundido de potencia constante según su correlación."""
    if n <= q.n or not q.lazos: return q.x[:n]
    trozos, cur, hecho, k = [], 0, 0, 0; x = q.x
    while hecho < n:
        b, a, W, r = q.lazos[k % len(q.lazos)]; k += 1
        if b - W <= cur + 32: b, a, W, r = q.lazos[0]
        if b - W <= cur + 32: break
        trozos.append(x[cur:b - W]); hecho += b - W - cur
        th = np.linspace(0, np.pi / 2, W, dtype=np.float32); c, s = np.cos(th), np.sin(th); nor = 1 / np.sqrt(1 + 2 * r * c * s)
        trozos.append(x[b - W:b] * (c * nor)[:, None] + x[a - W:a] * (s * nor)[:, None]); hecho += W; cur = a
    if hecho < n: trozos.append(x[cur:])
    return np.concatenate(trozos)[:n]


class Fuentes:
    """Caché en memoria de grabaciones ya afinadas a una altura (vive lo que dura el render de un instrumento)."""
    LARGOS = (1.3, 2.6, 5.2, 10.4, 20.8, 41.6)

    def __init__(self, ficha):
        self.f, self.prep, self.listas, self.sonor = ficha, {}, {}, {}

    def muestra(self, e):
        if e['ruta'] not in self.prep: self.prep[e['ruta']] = preparar(e, self.f['atq'])
        return self.prep[e['ruta']]

    def afinada(self, e, midi, largo):
        """(x, d) a 48 kHz: la nota y su diferencia con la versión oscura, con al menos `largo` segundos si se puede."""
        q = self.muestra(e); r = 2 ** ((midi - e['midi']) / 12) if e['midi'] is not None else 2 ** (midi / 12)
        L = next((l for l in self.LARGOS if l >= largo), largo); k = (e['ruta'], int(round(1200 * np.log2(r)))); v = self.listas.get(k)
        if v is not None and (v[0] >= L or v[3]): return v[1], v[2]
        n = int(L * q.sr * r) + 64; x = _alargar(q, n) if q.lazos else q.x[:n]; entera = not q.lazos and n >= q.n
        x = _remuestrear(np.ascontiguousarray(x), q.sr * r, SR)
        f0 = 440 * 2 ** ((midi - 69) / 12) if e['midi'] is not None else 900.; fc = float(np.clip(2.2 * f0, 500, 4200))
        d = N.filtrar(M.biquad('agudos', fc, self.f['dbinc'], .6), x) - x if self.f['dbinc'] else (np.zeros_like(x) if q.tipo == 'sost' else None)
        self.listas[k] = (L, x, d, entera)
        if d is not None and k not in self.sonor:
            a = x[:SR * 3 // 2]; K = B.filtro_k(SR); ka, kd = N.filtrar(K, a), N.filtrar(K, d[:len(a)]); self.sonor[k] = (float((ka * ka).sum()) + 1e-12, float((ka * kd).sum()), float((kd * kd).sum()))
        return x, d

    def compensa(self, e, midi, s):
        """Ganancia que mantiene la sonoridad al inclinar el timbre: así «suave» es más oscuro, pero su nivel lo decide solo la dinámica."""
        r = 2 ** ((midi - e['midi']) / 12) if e['midi'] is not None else 2 ** (midi / 12); v = self.sonor.get((e['ruta'], int(round(1200 * np.log2(r)))))
        return np.ones_like(s) if v is None else np.clip(np.sqrt(v[0] / np.maximum(v[0] + 2 * s * v[1] + s * s * v[2], 1e-12)), .5, 2.2)


# ------------------------------------------------------------------ expresión
CURVAS = {'cresc': [(0, .45), (1, 1.12)], 'dim': [(0, 1.05), (1, .42)], 'arco': [(0, .82), (.42, 1.06), (1, .78)], 'fp': [(0, 1.25), (.12, .6), (1, .55)], 'sfz': [(0, 1.3), (.1, .8), (1, .75)],
          'crece_cae': [(0, .4), (.55, 1.1), (1, .4)], 'plana': [(0, 1), (1, 1)], 'nace': [(0, .15), (1, 1.)], 'muere': [(0, 1.), (1, .12)]}


def _curva(expr, x):
    if expr is None: return np.ones_like(x)
    p = CURVAS[expr] if isinstance(expr, str) else expr; a = np.array([q[0] for q in p], float); b = np.array([q[1] for q in p], float)
    u = np.clip(np.searchsorted(a, x, 'right') - 1, 0, len(a) - 2) if len(a) > 1 else np.zeros(len(x), int)
    if len(a) == 1: return np.full_like(x, b[0])
    w = np.clip((x - a[u]) / np.maximum(a[u + 1] - a[u], 1e-9), 0, 1); w = w * w * (3 - 2 * w) * .5 + w * .5  # entre lineal y suave
    return b[u] + (b[u + 1] - b[u]) * w


# ------------------------------------------------------------------ elección de grabaciones
def _centros(K):
    return {1: [.6], 2: [.36, .84], 3: [.24, .54, .88]}.get(K) or [(k + .5) / K for k in range(K)]


class Atril:
    """Una biblioteca tocando un instrumento: elige capas y tomas sin repetir."""

    def __init__(self, L, art, rng, ficha, vecina=False):
        self.K, self.tipo, self.art, self.rng, self.f, self.vecina = L['capas'], L['tipo'], art, rng, ficha, vecina
        self.capas = [[e for e in L['muestras'] if e['capa'] == k] for k in range(self.K)]
        self.c = _centros(self.K); self.ultimas = []
        self.notas = [sorted({round(e['midi']) for e in c if e['midi'] is not None}) for c in self.capas]
        self.todas = L['muestras']

    def _turno(self, cand, clave=None):
        """La menos reciente de las candidatas (la primera vez, al azar)."""
        libres = [e for e in cand if e['ruta'] not in self.ultimas] or [e for e in cand if e['ruta'] != (self.ultimas or [None])[-1]] or cand
        e = libres[int(self.rng.integers(len(libres)))]; self.ultimas.append(e['ruta']); del self.ultimas[:-6]; return e

    def cubre(self, midi, largo):
        """Capas con una grabación cercana a esa nota y lo bastante larga."""
        if midi is None: return [k for k in range(self.K) if self.capas[k]]
        def dist(k, est):
            v = [abs(e['midi'] - midi) for e in self.capas[k] if e['midi'] is not None and (self.tipo != 'sost' or e['est1'] - e['est0'] > est)]; return min(v) if v else 99.
        for est in ((1., .5, 0.) if largo > 1.1 else (.4, 0.) if largo > .5 else (0.,)):
            d = [dist(k, est) for k in range(self.K)]; ks = [k for k in range(self.K) if d[k] <= max(4.6, min(d) + 1.2)]
            if min(d) < 8: return ks
        return [int(np.argmin(d))]

    def elegir(self, k, midi, largo):
        cs = self.capas[k]
        if not cs: return None
        if cs[0]['midi'] is None: return self._turno(cs)
        d = sorted(self.notas[k], key=lambda n: abs(n - midi) + (.3 if n < midi - 2 else 0)); n0 = d[0]
        if self.vecina and len(d) > 1 and abs(d[1] - midi) <= 3.2: n0 = d[1]
        cand = [e for e in cs if round(e['midi']) == n0]
        if len(cand) < 2 and len(d) > 1 and abs(d[1] - midi) <= 2.6 and self.f['fam'] != 'tecla': cand = cand + [e for e in cs if round(e['midi']) == (d[1] if n0 == d[0] else d[0])]
        if self.tipo == 'sost' and largo > 1.2:   # para notas largas, mejor las tomas con zona estable amplia
            buenas = [e for e in cand if e['est1'] - e['est0'] > 1.] or [e for e in cs if e['est1'] - e['est0'] > 1. and abs(e['midi'] - midi) < 4.5]
            cand = buenas or cand
        return self._turno(cand)

    def por_golpe(self, e, midi):
        """Para percusión y tecla: la capa más cercana a la fuerza del golpe, alternando con las vecinas."""
        if midi is not None and self.todas[0]['midi'] is not None:
            ns = sorted({round(q['midi']) for q in self.todas}, key=lambda n: abs(n - midi)); cs = [q for q in self.todas if round(q['midi']) == ns[0]]
        else: cs = self.todas
        ks = sorted({q['capa'] for q in cs}, key=lambda k: abs(self.c[k] - e)); cand = [q for q in cs if q['capa'] == ks[0]]
        for k in ks[1:3]:
            if len(cand) < 3 and abs(self.c[k] - e) < max(.12, 1.6 / self.K) and self.K > 3: cand += [q for q in cs if q['capa'] == k]
        return self._turno(cand)


def _resolver(inst, art, ficha):
    """Lista de (articulación, biblioteca, peso) que suenan a la vez."""
    A = B.instrumentos()[inst]
    if art in ficha['arts']:
        v = [(a, l, w) for a, l, w in ficha['arts'][art] if l in A.get(a, {}) and A[a][l]['muestras']]
        if v: return v
    for a in SUPLENTES.get(art, (art,)):
        if a in A:
            v = ficha['arts'].get(a) or [(a, l, 1.) for l in A[a]]; return [x for x in v if x[1] in A[x[0]] and A[x[0]][x[1]]['muestras']]
    if art in ('sus', 'normal', 'auto', 'marc'):
        a = next(iter(A)) if 'normal' not in A else 'normal'; return [(a, l, 1.) for l in A[a]]
    raise KeyError(f'{inst} no tiene la articulación «{art}»; tiene: {", ".join(A)}')


# ------------------------------------------------------------------ render de un instrumento
def _ligaduras(ns, ficha):
    """Para cada nota ligada, busca su anterior y anota el enlace en ambas."""
    for n in ns: n['_ant'] = n['_sig'] = None
    if not ficha['leg']: return
    voces = {}
    for i, n in enumerate(ns): voces.setdefault(n.get('voz'), []).append(i)
    for v in voces.values():
        for j, i in enumerate(v):
            n = ns[i]
            if not n.get('leg') or n['midi'] is None: continue
            mejor, c = None, 1e9
            for k in v[max(0, j - 12):j]:
                p = ns[k]; hueco = n['t'] - (p['t'] + p['dur'])
                if p['midi'] is None or p['_sig'] is not None or p['t'] > n['t'] - .03 or not -.12 < hueco < .14: continue
                d = abs(p['midi'] - n['midi']) + abs(hueco) * 20
                if d < c: mejor, c = k, d
            if mejor is not None: n['_ant'] = mejor; ns[mejor]['_sig'] = i


def render_pista(inst, notas, semilla, curvas=()):
    """Toca todas las notas de un instrumento. Devuelve (muestra inicial, búfer estéreo)."""
    ficha = FICHAS[inst]; notas = sorted(notas, key=lambda n: (n['t'], n['midi'] or 0))
    fin = max(n['t'] + max(n['dur'], .05) for n in notas) + (14. if ficha['fam'] in ('percusion', 'ritmo', 'afinada') else 5.)
    t0 = max(0, int((min(n['t'] for n in notas) - .3) * SR)); buf = np.zeros((int(fin * SR) - t0, 2), np.float32)
    if inst == 'timbales': notas = _redobles(notas, semilla)
    _ligaduras(notas, ficha)
    if inst in sint.SINT: _sintetizar(inst, notas, semilla, curvas, buf, t0); return t0, _recortar(buf)
    fu = Fuentes(ficha); atriles = {}
    orden_atril = 0
    rng0 = S._semilla(semilla, inst)
    for n in notas:
        arts = [(n['art'], 1.)] if n['art'] != 'marc' else [('sus', .85), ('stac', .75)]
        n['_dt'] = {}; n['_v'] = float(np.clip(n['vel'] * (1 + rng0.normal(0, .025)), .02, 1.15)) if not n.get('mel') else n['vel']
        n['_voces'] = []
        for art, pa in arts:
            try: rs = _resolver(inst, art, ficha)
            except KeyError:
                if n['art'] == 'marc': continue
                raise
            tot = np.sqrt(sum(w * w for *_, w in rs))
            for a, lib, w in rs:
                k = (a, lib)
                if k not in atriles:
                    r = S._semilla(semilla, inst, a, lib); atriles[k] = (Atril(B.instrumentos()[inst][a][lib], a, r, ficha, ficha.get('vecina') and lib == 'vsco'), r.normal(0, .4) * ficha['cents'], r.normal(0, .0035) if not ficha['solo'] else 0.)
                n['_dt'][k] = float(np.clip(atriles[k][1 + 1] + atriles[k][0].rng.normal(0, ficha['sigma'] * (.6 if n.get('mel') and ficha['solo'] else 1.)), -.02, .022))
                n['_voces'].append((k, pa * w / tot * 10 ** (_CAL.get(f'{inst}/{a}/{lib}', _CAL.get(f'{inst}/{a}', 0.)) / 20)))
    for n in notas:
        for k, peso in n['_voces']: _nota(n, notas, k, peso, atriles[k], fu, ficha, curvas, buf, t0)
    return t0, _recortar(buf)


def _redobles(notas, semilla):
    """Los redobles de timbal se tocan golpe a golpe (11-15 por segundo, mano a mano): afinados, sin bucles y con crescendo auténtico."""
    out = []
    for j, n in enumerate(notas):
        if n['art'] not in ('redoble', 'redoble_cresc', 'trem'): out.append(n); continue
        rng = S._semilla(semilla, 'redoble', j, n['midi']); paso = 1 / (11.5 + .16 * max(0, (n['midi'] or 45) - 40)); t, i, d = 0., 0, n['dur']
        ex = n.get('expr') or ('cresc' if n['art'] == 'redoble_cresc' else None)
        while t < d - paso * .6:
            v = n['vel'] * float(_curva(ex, np.array([t / d]))[0]) * (1 + rng.normal(0, .05)) * (.93 if i % 2 else 1.)
            out.append({**n, 'art': 'normal', 'expr': None, 't': n['t'] + t + rng.normal(0, .0035), 'dur': paso * 2.2, 'vel': v, 'g': n.get('g', 0.) - 4.5, 'midi': n['midi'] - .32 * max(0., v - .45), 'ataque': .011, 'suena': .25, 'cola': .4 if t < d - paso * 1.6 else .9})
            t += paso * (1 + rng.normal(0, .05)); i += 1
    return sorted(out, key=lambda n: n['t'])


def _recortar(b):
    n = len(b)
    while n > 4800 and np.abs(b[n - 4800:n]).max() < 2e-6: n -= 4800
    return b[:n]


def _nota(n, notas, k, peso, at, fu, F, curvas, buf, t0):
    A, desaf, _ = at; rng = A.rng; art = A.art; dur = max(.02, n['dur']); midi = n['midi']; tipo = A.tipo; g0 = peso * 10 ** (n.get('g', 0.) / 20)
    cents = 3. * round((desaf + rng.normal(0, F['cents'] * .5)) / 3)   # de 3 en 3: así las notas repetidas comparten remuestreo
    T = n['t'] + n['_dt'][k]
    factor = lambda t: np.prod([np.interp(t, c[0], c[1]) for c in curvas], axis=0) if curvas else 1.
    ant, sig = (notas[i] if i is not None else None for i in (n['_ant'], n['_sig'])) if tipo == 'sost' else (None, None)
    if tipo in ('golpe', 'puls', 'corta', 'efecto'):
        e = float(np.clip(n['_v'] * _curva(n.get('expr'), np.zeros(1))[0] * factor(n['t']), .02, 1.1)) if n.get('expr') not in ('cresc', 'nace', 'crece_cae') else float(np.clip(n['_v'] * factor(n['t']), .02, 1.1))
        if tipo == 'efecto' and n['art'] in ('cresc', 'redoble_cresc'):
            cs = [q for q in A.todas if midi is None or q['midi'] is None or abs(q['midi'] - midi) < 6] or A.todas
            m = min(cs, key=lambda q: abs(fu.muestra(q).cima - dur) + (.4 if fu.muestra(q).cima < dur else 0))
        elif tipo in ('golpe', 'efecto') or F.get('capas_finas') or A.K > 3 or inst_toma(A): m = A.por_golpe(e, midi)
        else:
            d = [abs(c - e) for c in A.c]; ks = sorted(A.cubre(midi, .3), key=lambda q: d[q])
            if len(ks) > 1 and rng.random() < .5 and abs(d[ks[0]] - d[ks[1]]) < .14: ks[0] = ks[1]
            m = next((x for x in (A.elegir(q, midi, dur) for q in ks) if x), None)
        if m is None: return
        q = fu.muestra(m); suena = n.get('suena', F.get('suena', 0.)) + (.6 if art == 'pizz' and F['fam'] in ('cuerda', 'solista') else 0.)
        libre = tipo in ('golpe', 'efecto', 'corta') or (F['fam'] == 'tecla' and midi is not None and midi > 90)
        R = n.get('cola', F['rel']) * (1.6 if tipo == 'puls' and midi is not None and midi < 48 else 1.); largo = 30. if libre else dur + suena + R * 1.3
        afin = (midi + cents / 100) if m['midi'] is not None else n.get('afina', 0.) + cents / 100 + (midi or 0) * 0
        x, d = fu.afinada(m, afin, min(largo, 30.)); r = 2 ** ((afin - m['midi']) / 12) if m['midi'] is not None else 2 ** (afin / 12)
        tope = .05 if tipo != 'corta' else .085; salto = max(0., q.ata / r - tope) if tipo not in ('efecto', 'golpe') else 0.; pre = min(q.ata / r, tope); i = int((T - pre) * SR) - t0
        if salto > .004:   # arranque tardío: se entra más cerca del golpe
            z = int(salto * SR); x = x[z:].copy(); f = min(len(x), int(.012 * SR)); x[:f] *= np.linspace(0, 1, f, dtype=np.float32)[:, None]
            if d is not None: d = d[z:].copy(); d[:f] *= np.linspace(0, 1, f, dtype=np.float32)[:, None]
        if tipo == 'efecto' and n['art'] in ('cresc', 'redoble_cresc'):
            i = int((n['t'] + dur - q.cima) * SR) - t0; s0 = max(0, int((q.cima - dur - .05) * SR)); x = x[s0:]; d = d[s0:] if d is not None else None; i += s0
        ah = n.get('ahogar')
        if ah is not None: largo = ah + .12; R = .08; libre = False; suena = 0.; dur = ah
        n_ = min(len(x), int(largo * SR)) if not libre else len(x)
        if n_ < 32: return
        s = float(np.clip((A.c[m['capa']] - e) / .45, -.55, 1.)); env = np.ones(n_, np.float32) * np.float32(g0 * e ** 1.5)
        if not libre:
            a = int((dur + suena + pre) * SR)
            if a < n_: rl = max(1, int(R * SR)); z = np.clip((np.arange(a, n_) - a) / rl, 0, 1); env[a:] *= (np.cos(z * np.pi / 2) ** 2 * (1 - z * .3)).astype(np.float32)
            env[-min(n_, 96):] *= np.linspace(1, 0, min(n_, 96), dtype=np.float32)
        if n.get('ataque') or (tipo == 'efecto' and n['art'] in ('cresc', 'redoble_cresc')):
            f = min(n_, int(n.get('ataque', min(.5, dur * .5)) * SR)); env[:f] *= np.sin(np.linspace(0, np.pi / 2, f)) ** 2
        if d is not None: env *= np.float32(fu.compensa(m, afin, np.array(s)))
        _golpe(buf, i, x[:n_], d[:n_] if d is not None else None, env, s)
        return
    # ---------------- notas tenidas
    e_m = n['_v']; X = F['leg'] * n.get('ligado', 1.); rel = n.get('cola', F['rel'])
    if ant is not None: X = min(X, .5 * dur, .5 * ant['dur'])
    Xs = min(F['leg'] * sig.get('ligado', 1.), .5 * dur, .5 * sig['dur']) if sig is not None else 0.
    fin_nota = (sig['t'] + sig['_dt'].get(k, 0.)) if sig is not None else T + dur
    if sig is None and F['respira'] and not n.get('pegada'): fin_nota -= min(.06, dur * .1)
    corto = dur < .33 and ant is None
    ini = T - (X * .55 if ant is not None else 0.); fin = fin_nota + (Xs * .45 if sig is not None else rel); total = max(.04, fin - ini)
    nx = int(total * SR); nc = nx // PC + 2; tc = ini + np.arange(nc) * PC / SR; u = np.clip((tc - n['t']) / dur, 0, 1)
    ex = n.get('expr'); c = _curva(ex if ex is not None else ('plana' if dur < .9 else [(0, .93), (.4, 1.02), (1, .9 if sig is None else .97)]), u) * e_m * factor(tc)
    if dur > .7: c = c * (1 + .035 * np.sin(2 * np.pi * (tc * rng.uniform(.25, .6) + rng.random())))
    c = np.clip(c, .015, 1.1); emed = float(np.median(c))
    # pesos de las capas
    disp = A.cubre(midi, total); cen = [A.c[z] for z in disp]; K = len(cen)
    if K == 1: pesos = [np.ones(nc)]
    elif F['solo'] and (c.max() - c.min() < .2 * max(emed, .3) or dur < .5):
        kk = int(np.argmin([abs(z - emed) for z in cen])); pesos = [np.ones(nc) if z == kk else None for z in range(K)]
    else:
        pesos = []; an = .16 if F['solo'] else None
        for z in range(K):
            w = np.ones(nc)
            if z > 0:
                a, b = (cen[z - 1], cen[z]) if an is None else ((cen[z - 1] + cen[z]) / 2 - an / 2, (cen[z - 1] + cen[z]) / 2 + an / 2); w = w * np.sin(np.clip((c - a) / (b - a), 0, 1) * np.pi / 2)
            if z < K - 1:
                a, b = (cen[z], cen[z + 1]) if an is None else ((cen[z] + cen[z + 1]) / 2 - an / 2, (cen[z] + cen[z + 1]) / 2 + an / 2); w = w * np.cos(np.clip((c - a) / (b - a), 0, 1) * np.pi / 2)
            pesos.append(w if w.max() > .02 else None)
    ce = sum((p if p is not None else 0) ** 2 * z for p, z in zip(pesos, cen)); s = np.clip((ce - c) / .45, -.6, 1.); amp = g0 * c ** 1.5
    # envolvente
    en = np.ones(nc)
    if ant is not None: en *= np.sin(np.clip((tc - ini) / max(X, .004), 0, 1) * np.pi / 2)
    elif n.get('ataque'): en *= np.sin(np.clip((tc - ini) / n['ataque'], 0, 1) * np.pi / 2) ** 1.3
    if sig is not None: q = np.clip((tc - (fin - Xs)) / max(Xs, .004), 0, 1); en *= np.cos(q * np.pi / 2)
    else:
        q = np.clip((tc - fin_nota) / rel, 0, 1); en *= np.cos(q * np.pi / 2) ** 2 * (1 - .35 * q); s = np.clip(s + q * .8, -.6, 1.)
    en[-1] = 0.; en[-2] *= .5
    pre = 0.
    for z, w in enumerate(pesos):
        if w is None: continue
        m = A.elegir(disp[z], midi, total)
        if m is None: continue
        con = m['midi'] is not None and midi is not None; af = (midi if con else n.get('afina', 0.)) + cents / 100
        Q = fu.muestra(m); r = 2 ** ((af - m['midi']) / 12) if con else 2 ** (af / 12)
        if ant is not None: o = Q.est / r + rng.uniform(.0, .22)
        elif corto: o = max(0., Q.ata / r - .025)
        else: o = max(0., Q.ata / r - .075)   # arranques muy lentos: se entra ya cerca del sonido
        x, d = fu.afinada(m, af, total + o + .3); i0 = int(o * SR); pre = min(Q.ata / r - o, .07) if ant is None and not n.get('ataque') else 0.; pre = max(0., pre)
        nd = min(nx + int(pre * SR), len(x) - i0 - 8)
        if nd < 64: i0 = max(0, len(x) - nx - 16); nd = min(nx, len(x) - i0 - 8)
        if nd < 64: continue
        xx, dd = x[i0:i0 + nd], d[i0:i0 + nd]
        # deslizamiento de afinación en los enlaces y vibrato añadido
        por = n.get('porta', F['porta']); bend = None
        if ant is not None and ant['midi'] is not None and por:
            D = float(np.clip(ant['midi'] - midi, -2.4, 2.4)) * por * (1. if dur > .28 else .5)
            if abs(D) > .02: L = min(nd, int(X * 1.7 * SR)); bend = np.zeros(L); v = np.arange(L) / L; bend[:] = D * (1 - v) ** 2.2
        if bend is not None:
            # La lectura de un portamento acumula una deriva de fase. Anclamos
            # el último fotograma en la onda estable y retrocedemos hasta el
            # inicio, ya cruzado con la nota anterior. Empalmar en sentido
            # directo saltaba varias decenas de muestras al final del ligado.
            L = len(bend)
            xx = xx.copy(); dd = dd.copy()
            base = slice(max(0, i0 - 512), i0 + L)
            xx[:L] = N.doblar(x[base][::-1], bend[::-1])[::-1]
            dd[:L] = N.doblar(d[base][::-1], bend[::-1])[::-1]
        if n.get('vib'):
            pr, hz = n['vib']; tt = np.arange(nd) / SR; b = pr / 100 * np.sin(2 * np.pi * hz * tt + rng.random() * 6) * np.clip((tt - .25) / .5, 0, 1); xx, dd = N.doblar(x[i0:i0 + nd + 256], b), N.doblar(d[i0:i0 + nd + 256], b)
        if sig is not None and sig['midi'] is not None and por:
            D = float(np.clip(sig['midi'] - midi, -2.4, 2.4)) * por * .55; L = min(nd, int(Xs * SR))
            if abs(D) > .02 and L > 200: b = D * (np.arange(L) / L) ** 2; a = nd - L; xx = xx.copy(); dd = dd.copy(); xx[a:], dd[a:] = N.doblar(xx[a:], b), N.doblar(dd[a:], b)
        env = (amp * w * en * fu.compensa(m, af, s)).astype(np.float32); f = 0
        if ant is None and not n.get('ataque'): f = min(nd, int((.004 if o == 0 else .012 if corto else .03) * SR))
        if nd < nx: tk = (np.arange(nc) * PC - (nd - int(pre * SR) - 2400)) / 2400; env *= np.cos(np.clip(tk, 0, 1) * np.pi / 2).astype(np.float32) ** 2
        if f: xx = xx.copy(); g = np.linspace(0, 1, f, dtype=np.float32)[:, None]; xx[:f] *= g; dd = dd.copy(); dd[:f] *= g
        N.sumar(buf, int((ini - pre) * SR) - t0, xx, dd, env, s, PC, -int(pre * SR))


def inst_toma(A): return A.tipo == 'puls' and A.todas[0]['r'] and len(A.capas[0]) and A.K * len(A.capas[0]) > 3 * len(A.notas[0]) and A.K >= 3


def _golpe(buf, i, x, d, env, s):
    if i < 0: x, env = x[-i:], env[-i:]; d = d[-i:] if d is not None else None; i = 0
    n = min(len(x), len(buf) - i)
    if n > 0: buf[i:i + n] += (x[:n] if d is None or abs(s) < .03 else x[:n] + d[:n] * np.float32(s)) * env[:n, None]


def _sintetizar(inst, notas, semilla, curvas, buf, t0):
    fuente = None
    if inst == 'granular':
        fs = {}; arpa = Fuentes(FICHAS['arpa']); L = B.instrumentos()['vibrafono']['normal']['vcsl']['muestras']
        def fuente(m):
            if m not in fs: fs[m] = arpa.afinada(min(L, key=lambda e: abs(e['midi'] - m)), m, 3.)[0]
            return fs[m]
    for j, n in enumerate(notas):
        e = float(np.clip(n['vel'], .02, 1.1)); k = {a: n[a] for a in ('brillo', 'ataque', 'cola', 'densidad') if a in n}
        y = sint.SINT[inst](n['midi'], n['dur'], e, f'{semilla}/{inst}/{j}', **({'fuente': fuente} if fuente else {}), **k)
        nc = len(y) // PC + 2; tc = n['t'] + np.arange(nc) * PC / SR; c = e * _curva(n.get('expr'), np.clip((tc - n['t']) / max(n['dur'], .01), 0, 1))
        for q in curvas: c = c * np.interp(tc, q[0], q[1])
        env = (c ** 1.5 * 10 ** ((_CAL.get(inst, 0.) + n.get('g', 0.)) / 20)).astype(np.float32); N.sumar(buf, int(n['t'] * SR) - t0, y, None, env, None, PC)


# ------------------------------------------------------------------ escenario
def colocar(x, inst, pan, dist, cerca=0.):
    """Sonido directo: anchura, panorama de potencia constante, retardo entre oídos y aire según la distancia."""
    az, d, w = S.sitio(inst, pan, dist); d = max(2., d * (1 - .3 * cerca)); sen = np.sin(np.radians(az)); m, l = x.mean(axis=1), (x[:, 0] - x[:, 1]) * .5 * w
    p = (np.clip(sen * 1.12, -.92, .92) + 1) * np.pi / 4; gi, gd = np.cos(p) * np.sqrt(2), np.sin(p) * np.sqrt(2); k = int(round(abs(sen) * .00042 * SR)); y = np.empty_like(x)
    mi = np.concatenate([np.zeros(k, np.float32), m[:len(m) - k]]) if k and sen > 0 else m; md = np.concatenate([np.zeros(k, np.float32), m[:len(m) - k]]) if k and sen < 0 else m
    y[:, 0] = mi * gi + l; y[:, 1] = md * gd - l
    fc = 19000 * np.exp(-d / 17.)
    return N.filtrar(M.biquad('agudos', fc * .8, -.32 * d, .5), y, True), d, az


class Reverberador:
    """Convolución por bloques compartida: cada instrumento usa la respuesta de su sitio y solo se invierte una vez por grupo."""

    def __init__(self, sala, n, grupos):
        self.sala, self.N = sala, 2 ** 18; self.L = self.N - 150000 if sala == 'gran_sala' else self.N - 82000; self.nb = n // self.L + 1; self.n = n
        self.ac = {g: np.zeros((self.nb, 2, self.N // 2 + 1), np.complex64) for g in grupos}; self.cerrojo = threading.Lock(); self.ir = {}

    def enviar(self, x, ini, az, d, g, db):
        k = (round(az), round(d, 1))
        if k not in self.ir:
            r = S.respuesta(self.sala, *k)[:self.N - self.L]; self.ir[k] = np.stack([rfft(r[:, c], self.N) for c in range(2)]).astype(np.complex64)
        H = self.ir[k] * np.float32(10 ** ((S.envio(self.sala, d) + db) / 20)); m = (x.mean(axis=1)).astype(np.float32)
        for b in range(ini // self.L, min(self.nb, (ini + len(m)) // self.L + 1)):
            z = np.zeros(self.L, np.float32); a0 = b * self.L - ini; i, j = max(0, a0), min(len(m), a0 + self.L)
            if j <= i: continue
            z[i - a0:j - a0] = m[i:j]
            if not np.any(z): continue
            Z = rfft(z, self.N)
            with self.cerrojo: self.ac[g][b] += Z * H

    def salida(self, g):
        y = np.zeros((self.n + self.N, 2), np.float32)
        for b in range(self.nb):
            if np.any(self.ac[g][b]): y[b * self.L:b * self.L + self.N] += irfft(self.ac[g][b], self.N, axis=1).T
        return M.eq(y[:self.n], [('pa', 95, 0, .6), ('pico', 350, -1.5, .7), ('agudos', 7000, -1.5, .6)])


# ------------------------------------------------------------------ render de una pieza
def normalizar(ev):
    e = dict(ev); e['inst'] = ALIAS.get(e['inst'], e['inst'])
    if e['inst'] not in FICHAS: raise KeyError(f"Instrumento desconocido: {ev['inst']!r}. Hay: {', '.join(sorted(FICHAS))}")
    e.setdefault('art', 'sus'); e.setdefault('midi', None)
    e['t'] = float(e['t']) + MARGEN; e['dur'] = float(e['dur']); e['vel'] = float(e['vel'])
    if e['art'] in ('sus', 'auto') and e['inst'] not in sint.SINT:
        A = B.instrumentos()[e['inst']]
        if 'sus' not in A: e['art'] = 'normal' if 'normal' in A else next(iter(A))
    if e['midi'] is not None: e['midi'] = float(e['midi'])
    return e


CORTAS_VIVAS = {'spic', 'stac', 'marc', 'trem'}
def capa(e):
    """Capa de la versión calmada: melodía, cuerpo (lo que sostiene) o pulso (percusión, metal y golpes cortos)."""
    fam = FICHAS[e['inst']]['fam']
    if e.get('mel'): return 'mel'
    return 'pulso' if fam in ('percusion', 'ritmo', 'metal') or e['art'] in CORTAS_VIVAS else 'cuerpo'


def renderizar(eventos, largo, semilla='pieza', mezcla=None, curvas=(), desde=None, hasta=None, stems=False, hilos=2, registro=None, crudo=False, capas=False):
    """Renderiza los eventos. Devuelve dict(audio, melodia, resto, familias, info). curvas: [(filtro(ev) → bool, tiempos, valores), …]"""
    mz = {**MEZCLA, **(mezcla or {})}; ini = time.time(); di = registro or (lambda *_: None)
    evs = [normalizar(e) for e in eventos if e['vel'] > .005 and e['dur'] > 0]
    base = 0.
    if desde is not None or hasta is not None:
        base = max(0., (desde or 0.) - 3.5); tope = (hasta if hasta is not None else largo) + MARGEN; evs = [e for e in evs if e['t'] < tope and e['t'] + e['dur'] + 1.5 > base + MARGEN]
        for e in evs: e['t'] -= base
        largo = min(largo, (hasta if hasta is not None else largo)) - base
    n = int((largo + MARGEN) * SR); pistas = {}
    fcurvas = [(f, np.asarray(t, float) + MARGEN - base, np.asarray(v, float)) for f, t, v in curvas]
    for e in evs:
        cu = tuple(i for i, c in enumerate(fcurvas) if c[0](e))
        pistas.setdefault((FICHAS[e['inst']]['fam'], e['inst'], e.get('pan'), e.get('dist'), bool(e.get('mel')), cu, capa(e) if capas else 'mel' if e.get('mel') else 'resto'), []).append(e)
    grupos = ('mel', 'cuerpo', 'pulso') if capas else ('mel', 'resto')
    rev = Reverberador(mz['sala'], n, grupos); tot = {g: np.zeros((n, 2), np.float32) for g in grupos}; fams = {}; tiempos = {}
    def una(k):
        fam, inst, pan, dist, mel, cu, g = k; a = time.time(); t0, x = render_pista(inst, pistas[k], f'{semilla}/{mel}/{pan}/{dist}', [fcurvas[i][1:] for i in cu])
        x = x[:max(1, n - t0)]; x = M.eq(x, EQ_FAM.get(fam)); niv = mz['niveles'].get(inst, 0.) + mz['niveles'].get(fam, 0.) + (mz['realce_mel'] if mel else 0.)
        if niv: x *= np.float32(10 ** (niv / 20))
        y, d, az = colocar(x, inst, pan, dist, mz['cerca']); rev.enviar(x, t0, az, d, g, mz['rev'] + mz['rev_fam'].get(fam, 0.) + mz['rev_fam'].get(inst, 0.) - (1.5 if mel else 0.)); tiempos[f'{inst}{"*" if mel else ""}'] = round(time.time() - a, 2)
        return g, t0, y
    with ThreadPoolExecutor(hilos) as ex:
        for fam in sorted({k[0] for k in pistas}):
            fb = dict.fromkeys(grupos)
            for g, t0, y in ex.map(una, sorted((k for k in pistas if k[0] == fam), key=lambda k: -len(pistas[k]))):
                if fb[g] is None: fb[g] = np.zeros((n, 2), np.float32)
                fb[g][t0:t0 + len(y)] += y
            su = sum(v for v in fb.values() if v is not None)
            if not crudo and np.abs(su).max() > 0:
                u, r, a, c = COMP_FAM.get(fam, (2, 1.6, .03, .25)); L = M.sonoridad(su)['lufs']
                if L > -90:
                    gc = M.compresor(su, L + u, r, a, c)
                    for v in fb.values():
                        if v is not None: M.aplicar(v, gc)
            if stems: fams[fam] = sum(v for v in fb.values() if v is not None).copy()
            for g, v in fb.items():
                if v is not None: tot[g] += v
            di(f'  {fam}: {round(time.time() - ini, 1)} s')
    for g in tot: tot[g] += rev.salida(g)
    del rev
    if capas: tot['resto'] = tot['cuerpo'] + tot['pulso']
    res = masterizar(tot['mel'], tot['resto'], mz, fams, crudo, {g: tot[g] for g in ('cuerpo', 'pulso')} if capas else None); corte = int((MARGEN - .03 if base == 0 else 3.5 + MARGEN if desde and desde >= 3.5 else (desde or 0) + MARGEN) * SR)
    for k in ('audio', 'melodia', 'resto'): res[k] = res[k][corte:]
    res['familias'] = {k: v[corte:] for k, v in res['familias'].items()}
    if capas: res['capas'] = {k: v[corte:] for k, v in res['capas'].items()}
    f = min(len(res['audio']), int(1.2 * SR))
    if hasta is None: res['audio'][-f:] *= np.linspace(1, 0, f, dtype=np.float32)[:, None]
    res['info'].update(notas=len(evs), segundos_render=round(time.time() - ini, 1), tiempos=tiempos); res['desfase'] = .03 if base == 0 and not desde else 0.
    return res


def masterizar(mel, resto, mz, fams, crudo=False, capas=None):
    """Máster: hueco dinámico para la melodía, ecualización, nivelado lento, pegamento, saturación y limitador."""
    def todas(f):
        nonlocal mel, resto
        mel, resto = f(mel), f(resto)
        for d in (fams, capas or {}):
            for k in d: d[k] = f(d[k])
    hay = np.abs(mel).max() > 0 and np.abs(resto).max() > 0
    if hay and mz['hueco_mel'] and not crudo:   # el acompañamiento cede un poco en la zona de la melodía solo cuando suena
        nm = M._nivel(M.eq(mel, [('pa', 300, 0, .7)])); nm = 10 * np.log10(signal.lfilter([.02], [1, -.98], nm) + 1e-12); ref = np.percentile(nm, 70)
        act = np.clip((nm - ref + 14) / 12, 0, 1); act = signal.lfilter([.01], [1, -.99], act); g = 10 ** (-mz['hueco_mel'] * act / 20) - 1
        hueco = lambda x: x + M.aplicar(M.eq(x, [('banda', 1500, 0, .55)]), g)
        resto = hueco(resto); capas = capas and {k: hueco(v) for k, v in capas.items()}
    L = M.sonoridad(mel + resto)['lufs']; g0 = np.float32(10 ** ((-20. - L) / 20)) if L > -90 else np.float32(1.); todas(lambda x: x * g0)
    if not crudo:
        b = [('pa', 27, 0, .7), ('graves', 110, .3 + mz['calor'], .7), ('pico', 300, -.8, .7), ('pico', 3000, -.6, .8), ('agudos', 9500, 1.2 + mz['brillo'], .7)]; todas(lambda x: M.eq(x, b))
        # Centro grave estable al plegar a mono en un móvil. Solo filtramos
        # el componente lateral, conservando el panorama de la sala.
        def centrar(x):
            medio = (x[:, 0] + x[:, 1]) * np.float32(.5)
            lado = (x[:, 0] - x[:, 1]) * np.float32(.5)
            lado = signal.sosfilt(signal.butter(2, 102, 'highpass', fs=SR, output='sos').astype(np.float32), lado)
            x[:, 0] = medio + lado; x[:, 1] = medio - lado
            return x
        todas(centrar)
        g = M.nivelador(mel + resto, mz['lra_max']); todas(lambda x: M.aplicar(x, g)); s = mel + resto; L = M.sonoridad(s)['lufs']
        g = M.compresor(s, L + 1.5, 1.6, .03, .28, 8.); todas(lambda x: M.aplicar(x, g))
    s = mel + resto; L = M.sonoridad(s)['lufs']; gan = 10 ** ((mz['lufs'] - L) / 20) if L > -90 else 1.; todas(lambda x: x * np.float32(gan)); s = mel + resto
    if not crudo: s = M.saturar(s)
    audio = s; info = {}
    for _ in range(3):
        g = M.limitador(audio if _ else s, mz['techo']); audio = M.aplicar(s.copy(), g); L = M.sonoridad(audio)['lufs']
        if abs(L - mz['lufs']) < .15 or L < -90: break
        s = s * np.float32(10 ** ((mz['lufs'] - L) / 20)); audio = s
    r = M.sonoridad(audio); info.update(lufs=round(r['lufs'], 2), lra=round(r['lra'], 2), pico=round(M.pico_real(audio), 2), limitacion=round(float(20 * np.log10(g.min())), 2))
    if capas is not None:                       # saturación y limitador son ganancias: se reparten igual entre las capas
        base = mel + resto; g = np.where(np.abs(base) > 1e-5, audio / np.where(np.abs(base) > 1e-5, base, 1), 1).clip(.3, 1.6).astype(np.float32)
        capas = {'mel': mel * g, **{k: v * g for k, v in capas.items()}}
    return dict(capas=capas, audio=audio, melodia=mel, resto=resto, familias=fams, info=info)
