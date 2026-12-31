"""Salas de concierto y colocación en el escenario.

Cada instrumento tiene un sitio (acimut y distancia) según la disposición sinfónica americana. De ese sitio salen su
panorama, el pequeño retardo entre oídos, el filtrado por distancia, sus primeras reflexiones (fuentes imagen de una
sala rectangular, difuminadas para que no suenen metálicas) y la proporción de reverberación. La cola es ruido denso
con decaimiento propio en cada banda, descorrelacionado entre canales salvo en los graves, con densidad creciente.
"""
import functools
import numpy as np
from scipy.fft import rfft, irfft, next_fast_len

SR = 48000
BANDAS = np.array([31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000])
SALAS = {
    # dimensiones (ancho, fondo, alto) en m · RT60 por banda · mezcla (s) · predelay de la cola (s) · parte de energía temprana · envío (dB)
    'gran_sala': dict(dim=(25., 44., 18.), rt=[2.5, 2.7, 2.6, 2.35, 2.2, 2.05, 1.8, 1.4, .95, .6], mezcla=.085, pre=.022, temprana=.34, envio=0.),
    'camara': dict(dim=(15., 22., 9.), rt=[1.3, 1.45, 1.45, 1.4, 1.35, 1.3, 1.15, .95, .7, .45], mezcla=.05, pre=.012, temprana=.42, envio=-1.),
    'estudio': dict(dim=(9., 12., 5.), rt=[.55, .6, .6, .58, .55, .52, .48, .42, .34, .25], mezcla=.028, pre=.005, temprana=.5, envio=-2.5),
}
# acimut en grados (negativo = izquierda del público), distancia en metros, anchura estéreo de la muestra (0 mono, 1 tal cual)
SITIOS = {
    'violines1': (-34, 5.5, .75), 'violines2': (-15, 7.0, .75), 'violas': (13, 7.0, .7), 'chelos': (31, 6.0, .65), 'contrabajos': (40, 8.5, .45),
    'violin_solo': (-12, 4.0, .35), 'violin_solo2': (-18, 4.4, .35), 'viola_sola': (10, 4.4, .35), 'chelo_solo': (14, 4.0, .35), 'contrabajo_solo': (26, 5.5, .3),
    'flauta': (-9, 9.0, .4), 'flauta2': (-13, 9.2, .4), 'flautas': (-11, 9.2, .5), 'flautin': (-15, 9.4, .3), 'flauta_alto': (-12, 9.2, .4), 'flauta_pico': (-8, 7, .3),
    'oboe': (6, 9.0, .35), 'oboes': (8, 9.2, .45), 'corno_ingles': (11, 9.2, .35), 'clarinete': (-7, 10.0, .4), 'clarinetes': (-9, 10.2, .5), 'clarinete_bajo': (-14, 10.4, .35),
    'fagot': (8, 10.0, .35), 'fagotes': (10, 10.2, .45), 'contrafagot': (15, 10.5, .3),
    'trompa': (-20, 11.5, .5), 'trompas': (-24, 12.0, .65), 'trompeta': (10, 12.0, .35), 'trompetas': (12, 12.5, .5), 'trombon': (22, 12.5, .4), 'trombones': (24, 12.8, .55),
    'trombon_bajo': (28, 13.0, .4), 'tuba': (31, 13.0, .4), 'saxo': (6, 4.5, .4), 'saxo_tenor': (10, 4.8, .4), 'armonica': (-6, 4.5, .4),
    'timbales': (-4, 13.5, .6), 'arpa': (-40, 8.0, .8), 'arpa_folk': (-30, 6.0, .8), 'celesta': (-32, 9.5, .5), 'piano': (-6, 5.0, .85), 'piano_vertical': (-6, 5.0, .8),
    'rhodes': (4, 4.5, .9), 'clave': (0, 5.5, .8), 'organo': (0, 14.0, 1.), 'guitarra': (12, 4.0, .5), 'bajo_electrico': (0, 4.0, .1), 'contrabajo_jazz': (-3, 4.2, .2),
    'glockenspiel': (-26, 11.5, .5), 'crotalos': (-26, 11.5, .5), 'xilofono': (-20, 11.5, .5), 'marimba': (-18, 10.0, .8), 'vibrafono': (18, 6.5, .9), 'campanas': (-30, 13.5, .5),
    'campanillas': (-22, 9.0, .6), 'copas': (0, 9.0, .8), 'kalimba': (16, 5.0, .6), 'coro_mujeres': (-12, 14.5, .95), 'coro_hombres': (12, 14.5, .95),
    'bombo': (-10, 13.5, .6), 'caja': (4, 12.8, .5), 'platos': (12, 13.2, .7), 'plato_susp': (16, 12.5, .8), 'gong': (20, 13.5, .8), 'triangulo': (-14, 12.0, .4),
    'pandereta': (-12, 11.5, .5), 'castanuelas': (9, 7.0, .5), 'palmas': (-14, 4.8, .8), 'cajon': (-3, 4.2, .5), 'congas': (-18, 5.0, .6), 'bongos': (18, 5.0, .6), 'darbuka': (14, 5.0, .5),
    'pandero': (-12, 6.0, .5), 'shaker': (-24, 5.5, .5), 'cabasa': (24, 5.5, .5), 'guiro': (22, 5.5, .5), 'claves': (18, 6.0, .4), 'caja_china': (15, 8.0, .4), 'cascabeles': (-18, 10.0, .5),
    'cortina': (-20, 9.0, .9), 'bell_tree': (-18, 9.5, .7), 'yunque': (20, 13.0, .4), 'freno': (20, 12.0, .4), 'silbato_tren': (-25, 12.0, .4), 'mar': (0, 9.0, 1.), 'latigo': (10, 12.0, .5),
    'bateria': (0, 5.0, .8), 'colchon': (0, 7.0, 1.), 'sub': (0, 4.0, 0.), 'pulso': (0, 6.0, 1.), 'granular': (0, 9.0, 1.), 'campana_sint': (0, 7.0, .9),
}


def sitio(inst, pan=None, dist=None):
    """Acimut (grados), distancia (m) y anchura. `pan` va de -1 (izquierda) a 1 (derecha); `dist`, en metros."""
    a, d, w = SITIOS.get(inst, (0, 8., .6))
    return (a if pan is None else float(pan) * 48., d if dist is None else float(dist), w)


def _semilla(*x):
    return np.random.default_rng(abs(hash_estable(repr(x))) % (2 ** 32))


def hash_estable(s):
    h = 2166136261
    for c in s.encode():
        h = ((h ^ c) * 16777619) & 0xffffffff
    return h


def _bandas(n):
    """Ventanas en frecuencia, de coseno en escala logarítmica, que suman uno."""
    f = np.maximum(np.arange(n // 2 + 1) * SR / n, 1.); o = np.log2(f / BANDAS[0]); W = []
    for k in range(len(BANDAS)):
        w = np.cos(np.clip(o - k, -1, 1) * np.pi / 2) ** 2
        if k == 0: w = np.where(o < 0, 1., w)
        if k == len(BANDAS) - 1: w = np.where(o > k, 1., w)
        W.append(w.astype(np.float32))
    return W


@functools.lru_cache(maxsize=8)
def cola(nombre):
    """Cola tardía estéreo (n, 2) de energía unidad."""
    s = SALAS[nombre]; rng = _semilla('cola', nombre); n = int(SR * max(s['rt']) * 1.12); N = next_fast_len(n + 4096)
    t = np.arange(n) / SR
    # densidad de ecos creciente: impulsos dispersos (ruido «velvet») que van llenándose hasta ser ruido denso
    dens = np.clip(700 + 60000 * (t / s['mezcla']) ** 2, 0, SR) / SR
    com = rng.standard_normal(n)
    canales = []
    for ch in range(2):
        prop = rng.standard_normal(n); puerta = (rng.random(n) < dens) / np.sqrt(dens)
        canales.append((prop * puerta, puerta))
    W = _bandas(N); salida = np.zeros((n, 2))
    for k, w in enumerate(W):
        co = [.75, .7, .55, .32, .16, .1, .08, .05, .05, .05][k]  # coherencia entre canales, alta solo en graves
        d = np.exp(-6.9078 * t / s['rt'][k])
        for ch in range(2):
            x = np.sqrt(1 - co) * canales[ch][0] + np.sqrt(co) * com * canales[ch][1]
            salida[:, ch] += irfft(rfft(x, N) * w, N)[:n] * d
    sube = 1 - np.exp(-(t / (s['mezcla'] * .55)) ** 1.5)  # la energía tardía crece, no arranca de golpe
    salida *= sube[:, None]; f = int(.06 * SR); salida[-f:] *= np.linspace(1, 0, f)[:, None] ** 2
    p = int(s['pre'] * SR); salida = np.vstack([np.zeros((p, 2)), salida])
    return (salida / np.sqrt((salida ** 2).sum() / 2)).astype(np.float32)


def _sinc(frac, taps=16):
    k = np.arange(taps) - taps // 2 + 1 - frac
    return np.sinc(k) * np.cos(np.clip(k / (taps / 2 + 1), -1, 1) * np.pi / 2) ** 2


@functools.lru_cache(maxsize=256)
def temprana(nombre, acimut, dist):
    """Primeras reflexiones (n, 2) desde un sitio del escenario, sin el sonido directo, de energía unidad."""
    s = SALAS[nombre]; A, F, H = s['dim']; esc = min(1., F * .55 / 14.); d = max(1.5, dist * esc)
    oy = F * .55 if F > 15 else F * .7                      # distancia del oyente a la pared del escenario
    fuente = np.array([np.sin(np.radians(acimut)) * d, np.cos(np.radians(acimut)) * d, 1.2 if dist < 9 else 1.7])
    n = int(SR * (.13 if F > 30 else .09 if F > 15 else .05)); rng = _semilla('temprana', nombre, round(acimut), round(dist, 1))
    ac = np.zeros((4, n + 64, 2))
    X = lambda i: (i * A + (fuente[0] if i % 2 == 0 else -fuente[0]))
    def Y(j):
        y0, y1 = -(F - oy), oy; L = y1 - y0; y = fuente[1] - y0
        return j * L + (y if j % 2 == 0 else L - y) + y0
    Z = lambda k: k * H + (fuente[2] if k % 2 == 0 else H - fuente[2]) - 1.35
    d0 = np.linalg.norm(fuente)
    for i in range(-3, 4):
        for j in range(-2, 3):
            for k in range(-2, 3):
                orden = abs(i) + abs(j) + abs(k)
                if not 1 <= orden <= 4: continue
                p = np.array([X(i), Y(j), Z(k)]); r = np.linalg.norm(p); t = (r - d0) / 343. * SR + rng.normal(0, 9)
                if not 60 < t < n - 40: continue
                g = d0 / r * .82 ** orden * (.75 if abs(k) and k % 2 else 1.) * rng.choice([1., -1.], p=[.72, .28])
                az = np.arctan2(p[0], p[1]); sen = np.sin(az); pan = (sen * .85 + 1) * np.pi / 4
                for ch, gc in enumerate((np.cos(pan), np.sin(pan))):
                    tc = t + (.00032 * SR * (sen if ch == 0 else -sen)); e = int(tc)
                    ac[min(orden, 4) - 1, e:e + 16, ch] += g * gc * _sinc(tc - e)
    N = next_fast_len(n + 64 + 1024); f = np.arange(N // 2 + 1) * SR / N; out = np.zeros((n + 64, 2))
    for o in range(4):
        lp = 1 / np.sqrt(1 + (f / [9000, 6500, 4800, 3600][o]) ** 2) * (1 - .35 * np.exp(-((np.log2(np.maximum(f, 1) / 180)) / .8) ** 2) * (o > 0))
        for ch in range(2):
            m = int(SR * (.0012 + .0016 * o)); dif = rng.standard_normal(m) * np.exp(-np.arange(m) / m * 3); dif[0] += 1.6 / (1 + o); dif /= np.sqrt((dif ** 2).sum())
            out[:, ch] += irfft(rfft(ac[o, :, ch], N) * rfft(dif, N) * lp, N)[:n + 64]
    return (out / np.sqrt((out ** 2).sum() / 2)).astype(np.float32)


@functools.lru_cache(maxsize=256)
def respuesta(nombre, acimut, dist):
    """Respuesta de sala completa para un sitio: reflexiones propias + cola común (más tardía cuanto más cerca)."""
    s = SALAS[nombre]; e, c = temprana(nombre, acimut, dist), cola(nombre); te = s['temprana'] * np.clip(1.25 - dist / 45, .6, 1.2)
    r = int(SR * max(0., (14 - dist)) * .0011)
    out = np.zeros((len(c) + r, 2), np.float32); out[r:] += np.sqrt(1 - te) * c; out[:len(e)] += np.sqrt(te) * e
    # panorama de la cola: ligeramente cargada hacia el lado de la fuente
    b = np.sin(np.radians(acimut)) * .22; out *= np.array([np.sqrt(1 - b), np.sqrt(1 + b)], np.float32)
    return out


def envio(nombre, dist):
    """Nivel de la reverberación respecto al directo, en dB."""
    return -11.5 + .52 * min(dist, 16.) + SALAS[nombre]['envio']
