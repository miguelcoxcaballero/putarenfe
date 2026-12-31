"""Informe técnico y musical de una pieza ya renderizada. Lo que un oído notaría, en números; y un PNG para mirarla.

  informe(p, res)  → dict (lo llama render.py)      dibujar(p, res, inf, ruta.png)
"""
import collections
import numpy as np
from scipy import signal
from scipy.fft import rfft
import biblioteca as B
import mezcla as M
import partitura as P

SR = 48000
OCT = [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
# Reparto medio de energía por octavas de una banda sonora orquestal grabada en sala (dB respecto a la suma), con holgura.
REFERENCIA = np.array([-19., -10.5, -7., -6., -6.5, -9., -13.5, -19.5, -27.5, -38.])
HOLGURA = np.array([8., 5., 4., 3.5, 3.5, 3.5, 4., 5., 6., 8.])
NOTA = B.midi_a_nombre


def octavas(x):
    f, p = signal.welch(x.mean(axis=1), SR, nperseg=8192); e = np.array([p[(f >= c / 2 ** .5) & (f < c * 2 ** .5)].sum() for c in OCT]); return 10 * np.log10(e / e.sum() + 1e-9)


def _tiempos(p, res): return res.get('t0', 0.)


def _segmentos(p, res):
    """Compases dentro del audio: [(compás, ini s, fin s)]."""
    off, L = _tiempos(p, res), len(res['audio']) / SR; r = []
    for c in range(p.cursor):
        a, b = p.t(p.pulso(c)) - off, p.t(p.pulso(c + 1)) - off
        if a >= -.05 and b <= L + .05: r.append((c, max(0, a), b))
    return r


def presencia(p, res):
    """Melodía frente al resto en las bandas de la propia melodía, compás a compás (dB). Con menos de -3 dB queda tapada."""
    mel, resto = res['melodia'], res['resto']; out = []
    if np.abs(mel).max() == 0: return []
    for c, a, b in _segmentos(p, res):
        ns = p.melodia_en(p.pulso(c), p.pulso(c + 1))
        if sum(min(e['pulso'] + e['durp'], p.pulso(c + 1)) - max(e['pulso'], p.pulso(c)) for e in ns) < .3 * p.compas: continue
        i, j = int(a * SR), int(b * SR); n = max(8192, j - i); A, R = (np.abs(rfft(x[i:j].mean(axis=1), n)) ** 2 for x in (mel, resto)); f = np.arange(len(A)) * SR / n; pes = 0; val = 0
        for lo in 2 ** np.arange(np.log2(180), np.log2(6000), 1 / 3):   # tercios de octava, ponderados por lo que pesa la melodía en cada uno
            z = (f >= lo) & (f < lo * 2 ** (1 / 3)); am, ar = A[z].sum(), R[z].sum(); w = am ** .5; val += w * 10 * np.log10((am + 1e-12) / (ar + 1e-12)); pes += w
        out.append((c, round(float(val / max(pes, 1e-9)), 1)))
    return out


SINALTURA = {'timbales'}
def choques(p):
    """Segundas menores y novenas menores que suenan a la vez más de medio pulso, sin preparar (ninguna venía sonando) y que no son del acorde."""
    ev = sorted((e for e in p.eventos if e['midi'] is not None and e['inst'] not in SINALTURA and e['art'] not in ('spic', 'stac', 'pizz', 'legno') and e['durp'] >= .5), key=lambda e: e['pulso']); r = []
    for i, a in enumerate(ev):
        for b in ev[i + 1:]:
            if b['pulso'] >= a['pulso'] + a['durp'] - .5: 
                if b['pulso'] > a['pulso'] + 16: break
                continue
            d = abs(a['midi'] - b['midi']); sol = min(a['pulso'] + a['durp'], b['pulso'] + b['durp']) - b['pulso']
            if d not in (1, 13) or sol < .9: continue
            try: ac = p.acorde(b['pulso'])
            except ValueError: ac = None
            cl = ac.clases if ac else []; ra, rb = (int(x['midi']) % 12 in cl for x in (a, b)); grave = min(a['midi'], b['midi'])
            if ra and rb and d == 1 and grave >= 60: continue   # disonancia propia del acorde (7.ª mayor contra tónica, 9.ª menor) en registro claro
            if ra and rb and d == 13 and grave >= 48: continue
            r.append(dict(compas=round(b['pulso'] / p.compas, 2), notas=f"{a['inst']} {NOTA(a['midi'])} / {b['inst']} {NOTA(b['midi'])}", pulsos=round(float(sol), 1), acorde=str(ac), con_melodia=bool(a.get('mel') or b.get('mel')), grave=bool(grave < 55)))
    return r


def monotonia(p):
    """Compases cuyo acompañamiento repite exactamente otro cercano (mismas notas, ritmo e instrumentos)."""
    fir = collections.defaultdict(list); M_ = p.compas
    for e in p.eventos:
        if not e.get('mel'): fir[int(e['pulso'] // M_)].append((round(e['pulso'] % M_, 2), e['inst'], e['midi'], round(e['durp'], 2)))
    f = {c: frozenset(v) for c, v in fir.items() if len(v) > 3}; rep = [c for c in f if any(c - k in f and f[c - k] == f[c] for k in range(1, 9))]
    # repetición de secciones enteras: parecido entre compases separados por la longitud de una sección
    par = [];
    for i, a in enumerate(p.secciones):
        for b in p.secciones[i + 1:]:
            n = min(a.n, b.n); s = [len(f[a.ini + k] & f[b.ini + k]) / max(1, len(f[a.ini + k] | f[b.ini + k])) for k in range(n) if a.ini + k in f and b.ini + k in f]
            if len(s) > 2 and np.mean(s) > .75: par.append(f'{a.nombre} ≈ {b.nombre} ({np.mean(s):.0%})')
    return rep, par


def silencios(x):
    e = M._k_bloques(x, .1); d = 10 * np.log10(e + 1e-12); ref = np.percentile(d, 60); q = d < ref - 34; r = []; i = 0
    while i < len(q):
        if q[i]:
            j = i
            while j < len(q) and q[j]: j += 1
            if j - i >= 8 and i > 3 and j < len(q) - 25: r.append((round(i * .1, 1), round((j - i) * .1, 1)))
            i = j
        i += 1
    return r


def clics(x):
    """Chasquidos: una muestra suelta que se sale de la predicción lineal de sus vecinas muy por encima del entorno."""
    m = x.mean(axis=1).astype(np.float64); d = np.abs(m[2:-2] - (4 * (m[1:-3] + m[3:-1]) - (m[:-4] + m[4:])) / 6); w = 960; s = np.sqrt(signal.fftconvolve(d ** 2, np.ones(w) / w, 'same').clip(1e-18)); r = d / (s + 3e-5); k = np.flatnonzero(r > 14); out = []
    for i in k:
        if not out or i - out[-1] > 2400: out.append(int(i))
    return [round(i / SR, 3) for i in out]


def correlacion(x):
    a = x - x.mean(axis=0); g = signal.sosfilt(signal.butter(2, 120, 'lowpass', fs=SR, output='sos'), a, axis=0)
    c = lambda z: float((z[:, 0] * z[:, 1]).sum() / (np.sqrt((z[:, 0] ** 2).sum() * (z[:, 1] ** 2).sum()) + 1e-12)); return round(c(a), 2), round(c(g), 2)


def informe(p, res):
    x = res['audio']; s = M.sonoridad(x); off = _tiempos(p, res); inf = dict(id=p.id, duracion=round(len(x) / SR, 2), lufs=round(s['lufs'], 2), lra=round(s['lra'], 2), pico_real=round(M.pico_real(x), 2), notas=len(p.eventos))
    o = octavas(x); inf['octavas'] = {str(c): round(float(v), 1) for c, v in zip(OCT, o)}; dif = o - REFERENCIA; inf['desvio_octavas'] = {str(c): round(float(v), 1) for c, v in zip(OCT, dif)}
    inf['correlacion'], inf['correlacion_graves'] = correlacion(x); m = s['momentanea']; inf['secciones'] = []
    for q in p.secciones:
        a, b = p.t(p.pulso(q.ini)) - off, p.t(p.pulso(q.fin)) - off
        if b < 1 or a > len(x) / SR - 1: continue
        z = m[int(max(0, a) * 10):max(int(max(0, a) * 10) + 1, int(b * 10))]; z = 10 ** (z / 10); inf['secciones'].append(dict(nombre=q.nombre, inicio=round(max(0, a), 2), fin=round(b, 2), compases=q.n, lufs=round(float(10 * np.log10(z.mean() + 1e-12)), 1)))
    pr = presencia(p, res); inf['melodia'] = dict(media=round(float(np.mean([v for _, v in pr])), 1) if pr else None, tapada=[(c, v) for c, v in pr if v < -3], por_compas=pr)
    inf['choques'] = choques(p); inf['fuera_de_registro'] = list(p.avisos); inf['compases_repetidos'], inf['secciones_parecidas'] = monotonia(p); inf['silencios'] = silencios(x); inf['clics'] = clics(x)
    inf['instrumentos'] = dict(collections.Counter(e['inst'] for e in p.eventos).most_common()); inf['avisos'] = avisos(inf, dif, res); return inf


def avisos(i, dif, res):
    a = []; F = a.append
    if abs(i['lufs'] + 17) > .7: F(f"Sonoridad {i['lufs']} LUFS (objetivo -17 ±0,7)")
    if i['pico_real'] > -1.2: F(f"Pico real {i['pico_real']} dBTP (máximo -1,2)")
    if i['duracion'] > 60 and not 6 <= i['lra'] <= 14: F(f"LRA {i['lra']} (objetivo 6-14): {'pieza plana, da más contraste entre secciones' if i['lra'] < 6 else 'demasiada distancia entre lo suave y lo fuerte'}")
    for c, d, h in zip(OCT, dif, HOLGURA):
        if abs(d) > h: F(f"Banda de {c:g} Hz {d:+.1f} dB frente a la referencia ({'sobra' if d > 0 else 'falta'})")
    if i['correlacion'] < .1: F(f"Imagen estéreo muy abierta (correlación {i['correlacion']})")
    if i['correlacion'] > .92: F(f"Casi mono (correlación {i['correlacion']})")
    if i['correlacion_graves'] < .5: F(f"Graves poco centrados ({i['correlacion_graves']})")
    if i['melodia']['tapada']: F(f"Melodía tapada en {len(i['melodia']['tapada'])} compases: {', '.join(str(c) for c, _ in i['melodia']['tapada'][:12])}")
    if i['choques']: F(f"{len(i['choques'])} choques de semitono: " + '; '.join(f"c.{c['compas']} {c['notas']} ({c['acorde']})" for c in i['choques'][:5]))
    if i['fuera_de_registro']: F('Fuera de registro: ' + '; '.join(i['fuera_de_registro'][:5]))
    if len(i['compases_repetidos']) > 3: F(f"{len(i['compases_repetidos'])} compases de acompañamiento idénticos a uno cercano")
    if i['secciones_parecidas']: F('Secciones casi iguales: ' + ', '.join(i['secciones_parecidas'][:4]))
    if i['silencios']: F(f"Silencios internos: {i['silencios'][:4]}")
    if i['clics']: F(f"Posibles clics en {i['clics'][:6]} s ({len(i['clics'])})")
    if res['info'].get('limitacion', 0) < -4.5: F(f"El limitador recorta {-res['info']['limitacion']} dB: baja la percusión o los golpes")
    return a


# ------------------------------------------------------------------ dibujo
def espectrograma(x, ancho=1500, alto=520, fmin=30, fmax=18000, rango=78):
    """Matriz uint8 (alto, ancho) con eje de frecuencia logarítmico."""
    m = x.mean(axis=1) if x.ndim > 1 else x; n = 8192; paso = max(256, len(m) // ancho); v = np.hanning(n).astype(np.float32); T = max(1, len(m) // paso); f = np.geomspace(fmin, fmax, alto)[::-1] * n / SR; E = np.zeros((alto, T), np.float32); q = np.pad(m, (n // 2, n))
    for i in range(0, T, 256):
        idx = np.arange(i, min(T, i + 256)); S = np.abs(rfft(np.stack([q[k * paso:k * paso + n] * v for k in idx]), axis=1)); a = f.astype(int); w = (f - a)[None]; E[:, idx] = (S[:, a] * (1 - w) + S[:, np.minimum(a + 1, n // 2)] * w).T
    d = 20 * np.log10(E + 1e-9); return np.clip((d - d.max() + rango) / rango * 255, 0, 255).astype(np.uint8)


def _color(g):
    p = np.array([[6, 8, 20], [36, 20, 84], [120, 28, 109], [203, 65, 73], [248, 148, 65], [252, 232, 164]], float); u = g.astype(float) / 255 * 5; i = np.minimum(u.astype(int), 4); w = (u - i)[..., None]; return (p[i] * (1 - w) + p[i + 1] * w).astype(np.uint8)


def dibujar(p, res, inf, ruta):
    from PIL import Image, ImageDraw, ImageFont
    x = res['audio']; W, L = 1500, len(x) / SR; img = Image.new('RGB', (W + 90, 980), (16, 18, 26)); d = ImageDraw.Draw(img)
    try: fu = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
    except OSError: fu = ImageFont.load_default()
    e = Image.fromarray(_color(espectrograma(x))).resize((W, 520)); img.paste(e, (60, 40)); yf = lambda f: 40 + 520 * (1 - np.log(f / 30) / np.log(18000 / 30))
    for f in (50, 100, 200, 500, 1000, 2000, 5000, 10000): d.text((8, yf(f) - 8), f'{f if f < 1000 else str(f // 1000) + "k"}', font=fu, fill=(170, 175, 190)); d.line([(56, yf(f)), (60, yf(f))], fill=(170, 175, 190))
    n = len(x) // W; pk = np.abs(x[:n * W]).max(axis=1).reshape(W, n).max(axis=1); pm = np.abs(res['melodia'][:n * W]).max(axis=1).reshape(W, n).max(axis=1)
    for i in range(W): d.line([(60 + i, 640 - 70 * pk[i]), (60 + i, 640 + 70 * pk[i])], fill=(86, 140, 200)); d.line([(60 + i, 640 - 70 * min(1, pm[i])), (60 + i, 640 + 70 * min(1, pm[i]))], fill=(240, 180, 80))
    s = M.sonoridad(x)['corta']; X = lambda t: 60 + W * t / L; Y = lambda l: 730 + 100 * (-10 - max(-45, min(-10, l))) / 35
    for l in (-15, -20, -25, -30, -35, -40): d.line([(60, Y(l)), (60 + W, Y(l))], fill=(40, 44, 58)); d.text((22, Y(l) - 8), str(l), font=fu, fill=(130, 135, 150))
    if len(s) > 1: d.line([(X(i * .1 + 1.5), Y(v)) for i, v in enumerate(s)], fill=(120, 220, 160), width=2)
    for q in inf['secciones']: d.line([(X(q['inicio']), 36), (X(q['inicio']), 832)], fill=(235, 235, 245)); d.text((X(q['inicio']) + 4, 20), f"{q['nombre']} {q['lufs']}", font=fu, fill=(235, 235, 245))
    off = _tiempos(p, res)
    for c, v in inf['melodia']['por_compas']:
        a, b = X(p.t(p.pulso(c)) - off), X(p.t(p.pulso(c + 1)) - off); col = (220, 80, 80) if v < -3 else (220, 190, 80) if v < 1 else (90, 190, 120); h = np.clip(v, -10, 15) * 1.6; d.rectangle([a + 1, min(870, 870 - h), b - 1, max(870, 870 - h)], fill=col)
    d.text((62, 896), f"{p.meta.get('titulo', p.id)} · {inf['lufs']} LUFS · LRA {inf['lra']} · pico {inf['pico_real']} dBTP · corr {inf['correlacion']} · melodía {inf['melodia']['media']} dB · barras: presencia de la melodía por compás (rojo = tapada)", font=fu, fill=(235, 235, 245))
    for k, a in enumerate(inf['avisos'][:4]): d.text((62, 914 + 15 * k), '· ' + a[:210], font=fu, fill=(240, 170, 120))
    img.save(ruta)
