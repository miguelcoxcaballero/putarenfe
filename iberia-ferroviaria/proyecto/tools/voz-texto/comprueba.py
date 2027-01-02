"""Error de los tiempos en diez diálogos repartidos por todo el reparto.

  python comprueba.py --es ASR_ES --mms ALINEADOR --cache CACHE_DE_dialogos

1. Pausas: el instante en que vuelve la voz tras un silencio de 0,2 s o más, medido en la energía del
   audio, frente al comienzo de la palabra que le toca. No depende de ningún modelo.
2. Otro modelo (MMS multilingüe, otra arquitectura de letras) alinea las mismas tomas; diferencia por palabra.
"""
import argparse, json, re, unicodedata
from pathlib import Path
import numpy as np, onnxruntime as rt, soundfile as sf, soxr
from scipy.special import log_softmax
from dialogos import voces, WEB, LETRAS, expandir, viterbi
p = argparse.ArgumentParser()
for k in ('mms', 'cache'): p.add_argument('--'+k, type=Path, required=True)
p.add_argument('--n', type=int, default=10); a = p.parse_args()
det = json.loads((a.cache/'detalle.json').read_text()); V = [q for q in voces() if q['id'] in det]; V = V[len(V)//(2*a.n)::len(V)//a.n][:a.n]
voc = json.loads((a.mms/'vocab.json').read_text()); o = rt.SessionOptions(); o.intra_op_num_threads = 3
net = rt.InferenceSession(str(a.mms/'model_int8.onnx'), sess_options=o, providers=['CPUExecutionProvider'])
plano = lambda s: re.sub('[^a-z]', '', unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode())
P = []; D = []
for q in V:
    y, sr = sf.read(WEB/q['url'], dtype='float32'); y = soxr.resample(y, sr, 16000); ini = np.array([x[0] for x in det[q['id']]])
    e = np.sqrt(np.convolve(y*y, np.ones(160)/160, 'same'))[::80]; voz = e > max(.006, .05*np.percentile(e, 95))
    pausas = []; n = 0
    for i, v in enumerate(voz):
        if not v: n += 1; continue
        if n >= 40 and i*.005 > .3: pausas.append(i*.005)
        n = 0
    err = [float((ini-t)[np.abs(ini-t).argmin()]) for t in pausas]; P += err
    fs = [[plano(w) for w in LETRAS.findall(expandir(re.sub(r'(?<=\d)[\u00a0\u202f.](?=\d{3})', '', t)))] for t in re.split('[ \n\r\t]+', q['text'].strip())]
    z = (y-y.mean())/np.sqrt(y.var()+1e-7); lp = log_softmax(net.run(None, {net.get_inputs()[0].name: z[None]})[0][0], axis=-1)
    m = viterbi(lp, [voc[c] for f in fs for w in f for c in w]); j = 0; d = []
    for i, f in enumerate(fs):
        if f: d.append(float(m[j][0]-ini[i]))
        j += sum(map(len, f))
    D += d; print(q['id'], q['person'], len(fs), 'palabras; pausas', [round(x, 2) for x in err], '| modelo 2: mediana %.3f p90 %.3f' % (np.median(np.abs(d)), np.percentile(np.abs(d), 90)), flush=True)
for n, x in (('pausas', P), ('segundo modelo', D)):
    x = np.abs(x); print(n, len(x), 'media %.3f mediana %.3f p90 %.3f máx %.3f s; por debajo de 0,1 s: %.0f %%' % (x.mean(), np.median(x), np.percentile(x, 90), x.max(), 100*(x < .1).mean()))
