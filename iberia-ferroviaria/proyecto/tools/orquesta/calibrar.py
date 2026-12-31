"""Calibración del motor: toca cada instrumento por todo su registro, mide y corrige.

  python3 calibrar.py medir [inst …]   → tabla de afinación (cents), nivel, retardo del ataque y clics; guarda cache/orquesta/calibracion_medida.json
  python3 calibrar.py ajustar          → escribe calibracion.json (dB por instrumento/articulación) para igualar la sonoridad percibida

Se mide lo que sale del motor (no la muestra): así se comprueban de una vez el índice, la preparación, los bucles y el remuestreo.
"""
import json, os, sys
from concurrent.futures import ProcessPoolExecutor
os.environ.setdefault('OMP_NUM_THREADS', '1')
import numpy as np
from scipy import signal
import biblioteca as B
import mezcla as M
import motor as O

SR = 48000
MEDIDA = os.path.join(B.CACHE, 'calibracion_medida.json')


def registro(inst, art):
    """(grave, aguda) MIDI utilizables: lo que cubren las grabaciones, con un margen de dos semitonos."""
    L = [e['midi'] for l in B.instrumentos()[inst][art].values() for e in l['muestras'] if e['midi'] is not None]
    return (int(np.ceil(min(L) - .5)), int(np.floor(max(L) + .5))) if L else (None, None)


def clics(x, umbral=9.):
    """Saltos bruscos: picos de la segunda derivada muy por encima de su entorno de 20 ms."""
    m = x.mean(axis=1) if x.ndim > 1 else x; d = np.abs(np.diff(m, 2)); w = int(.02 * SR)
    if len(d) < 3 * w: return []
    med = np.sqrt(signal.fftconvolve(d.astype(np.float64) ** 2, np.ones(w) / w, 'same').clip(1e-16)); r = d / (med + 1e-6 + .002 * np.abs(m).max())
    ks = np.flatnonzero(r > umbral); return [float(k / SR) for i, k in enumerate(ks) if i == 0 or k - ks[i - 1] > 480]


def medir_nota(inst, art, midi, vel, dur, semilla='cal'):
    n = dict(inst=inst, art=art, t=.6, dur=dur, midi=float(midi) if midi is not None else None, vel=vel)
    t0, y = O.render_pista(inst, [n], f'{semilla}{midi}{vel}'); x = np.zeros((max(int((dur + 2.5) * SR), t0 + len(y)), 2), np.float32); x[t0:t0 + len(y)] = y
    r = {'midi': midi, 'vel': vel}
    if np.abs(x).max() < 1e-6: r['mudo'] = True; return r
    s = signal.sosfilt(B.filtro_k(SR), x, axis=0); p = (s ** 2).sum(axis=1); w = int(.2 * SR); c = np.cumsum(np.concatenate([[0.], p])); q = (c[w:] - c[:-w]) / w
    r['nivel'] = float(10 * np.log10(q.max() + 1e-14) - .691)
    if dur > 1.: z = q[int(.6 * SR) + int(.3 * SR):int((.6 + dur - .3) * SR)]; r['sost'] = float(10 * np.log10(np.median(z) + 1e-14) - .691); r['ondula'] = float(10 * np.log10((np.percentile(z, 95) + 1e-14) / (np.percentile(z, 5) + 1e-14)))
    e = np.sqrt(np.convolve((x ** 2).mean(axis=1), np.ones(480) / 480, 'same')); ref = np.median(e[int(.75 * SR):int((.6 + min(dur, 2.)) * SR)]) if dur > 1. and 'sost' in r else e.max()
    k = np.flatnonzero(e > min(ref, e.max()) * .5); r['retardo'] = float(k[0] / SR - .6)
    if midi is not None:
        a, b = int((.68 if dur > .4 else .63) * SR), int((.6 + min(dur, 4.)) * SR)
        if dur < .4: b = max(a + int(.1 * SR), min(b, int(np.flatnonzero(e > e.max() * .2)[-1])))
        m = x[a:b].mean(axis=1) if np.abs(x[a:b].mean(axis=1)).max() > .3 * np.abs(x).max() else x[a:b, 0]
        h = B.altura(m, SR, midi, maza=inst in ('glockenspiel', 'crotalos', 'xilofono', 'marimba', 'vibrafono', 'celesta', 'campanillas', 'kalimba', 'copas'), parche=midi if inst == 'timbales' else 0.)
        if 0 in h: r['cents'] = float((h[0][0] - midi) * 100)
        # octava dominante: ¿la fundamental es la que decimos?
        r['octava'] = max(h, key=lambda k: h[k][1]) if h else 0
    r['clics'] = clics(x[int(.7 * SR):int((.55 + dur) * SR)]) if dur > 1. else []
    return r


def _tarea(t):
    inst, art = t; red = inst == 'timbales' and art == 'redoble'; A = B.instrumentos()[inst]['normal' if red else art]; tipo = 'sost' if red else next(iter(A.values()))['tipo']; g, a = registro(inst, 'normal' if red else art); dur = 3.4 if tipo == 'sost' else .9 if tipo in ('puls', 'golpe') else .3
    notas = [None] if g is None else sorted({int(round(v)) for v in np.linspace(g, a, min(9, a - g + 1))}); R = []
    for m in notas:
        for v in ((.3, .6, .9) if tipo != 'efecto' else (.6,)):
            try: R.append(medir_nota(inst, art, m, v, dur))
            except Exception as ex: R.append({'midi': m, 'vel': v, 'error': repr(ex)})
    if tipo == 'sost' and g is not None: R.append({**medir_nota(inst, art, (g + a) // 2, .6, 14., 'largo'), 'largo': True})
    return inst, art, tipo, R


def medir(solo=(), hilos=2):
    I = B.instrumentos(); ts = [(i, a) for i in I for a in list(I[i]) + (['redoble'] if i == 'timbales' else []) if not solo or i in solo]; D = json.load(open(MEDIDA)) if os.path.exists(MEDIDA) and solo else {}
    with ProcessPoolExecutor(hilos) as ex:
        for inst, art, tipo, R in ex.map(_tarea, ts, chunksize=2): D[f'{inst}/{art}'] = dict(tipo=tipo, r=R)
    json.dump(D, open(MEDIDA, 'w')); tabla(D if not solo else {k: v for k, v in D.items() if k.split('/')[0] in solo}); return D


def tabla(D):
    print(f"{'instrumento/art':32}{'cents med [min,max]':26}{'error de nivel a v .3/.6/.9':30}{'disp':>5} {'retardo ms':>14} {'ondula':>6} clics")
    for k, d in D.items():
        R = [r for r in d['r'] if 'nivel' in r and not r.get('largo')]; mal = [r for r in d['r'] if 'error' in r or r.get('mudo')]
        if not R: print(f'{k:32} SIN SONIDO {mal[:1]}'); continue
        cs = [r['cents'] for r in R if 'cents' in r]; dn = {v: [r.get('sost', r['nivel']) - (O.REF + 30 * np.log10(v)) for r in R if r['vel'] == v] for v in (.3, .6, .9)}
        n = ' '.join(f'{np.mean(v):+5.1f}' if v else '  -  ' for v in dn.values()); disp = max((np.std(v) for v in dn.values() if v), default=0)
        ret = [r['retardo'] * 1000 for r in R]; cl = sum(len(r.get('clics', [])) for r in d['r']); lar = [r for r in d['r'] if r.get('largo')]
        aviso = ' <<' if cs and max(map(abs, cs)) > 12 else ''; print(f"{k:32}{(f'{np.median(cs):+5.1f} [{min(cs):+6.1f},{max(cs):+6.1f}]' if cs else '-'):26}{n:30}{disp:5.1f} {np.median(ret):+5.0f} máx{max(ret):+5.0f} {np.mean([r.get('ondula', 0) for r in R]):6.1f} {cl}{' largo ond %.1f' % lar[0].get('ondula', 0) if lar else ''}{aviso}{' MAL:' + str(mal[:2]) if mal else ''}")


def ajustar():
    D = json.load(open(MEDIDA)); f = os.path.join(O.AQUI, 'calibracion.json'); C = O.calibracion()
    for k, d in D.items():
        R = [r for r in d['r'] if 'nivel' in r and not r.get('largo')]
        if not R: continue
        e = np.median([r.get('sost', r['nivel']) - (O.REF + 30 * np.log10(r['vel'])) for r in R]); C[k] = round(float(np.clip(C.get(k, 0.) - e, -12, 12)), 2)
    json.dump(C, open(f, 'w'), indent=0, sort_keys=True, ensure_ascii=False); print(len(C), 'correcciones en', f)


if __name__ == '__main__':
    a = sys.argv[1:] or ['medir']
    if a[0] == 'medir': medir(tuple(a[1:]))
    elif a[0] == 'tabla': tabla(json.load(open(MEDIDA)))
    else: ajustar()
