"""Texto legible y hora de cada palabra en la megafonía. Solo lee los audios, nunca los toca.

  python megafonia.py --nombres nombres.json --es ASR_ES --mms ALINEADOR_MMS --cache TRABAJO

Los textos salen de los mismos guiones con los que se grabaron las voces (../megafonia), con una marca
«visible|oído» en cada cifra: se lee «vía 4» y se oye «vía cuatro». Las frases fijas se alinean una a una.
Las familias (hora, vía, destino…) comparten plantilla: se miden unas pocas y se guardan el comienzo de las
palabras de delante, contado desde el principio, y el de las de detrás, contado desde el final.
Los nombres de estación los reparte texto.js por sílabas entre una cosa y la otra.
"""
import argparse, io, json, re, subprocess, sys, unicodedata
from pathlib import Path
import numpy as np, onnxruntime as rt, soxr
from scipy.special import log_softmax
AQUI = Path(__file__).resolve().parent
sys.path[:0] = [str(AQUI.parent/'entonacion'), str(AQUI.parent/'megafonia')]
import regionales as R
from alinear import Reconocedor, viterbi
MEGA = AQUI.parents[1]/'dist/complementos/megafonia'; SR = 22050
p = argparse.ArgumentParser()
for k in ('nombres', 'es', 'mms', 'cache'): p.add_argument('--'+k, type=Path, required=True)
p.add_argument('--salida', type=Path, default=MEGA/'textos.json'); p.add_argument('--hilos', type=int, default=2); p.add_argument('--seco', action='store_true')
a = p.parse_args(); a.cache.mkdir(parents=True, exist_ok=True)

# ---- Textos con marca «visible|oído» ----
M = lambda v, o: '⟦%s|%s⟧' % (v, o.replace(' ', '_'))
_nca, _ngl, _neu, _oeu = R.nca, R.ngl, R.neu, R.oeu
# Los guiones se llaman a sí mismos: las cifras se calculan antes de poner las marcas.
ORD = {n: _oeu(n) for n in range(1, 61)}; EUS = {n: _neu(n) for n in range(61)}
CAT = {(n, g, v): _nca(n, g, v).replace('-', ' ') for n in range(61) for g in 'mf' for v in (False, True)}; GAL = {(n, f): _ngl(n, f) for n in range(61) for f in (False, True)}
R.nca = lambda n, g='m', va=False: M(n, CAT[n, g, va])
R.ngl = lambda n, f=False: M(n, GAL[n, f])
R.neu = lambda n: M(n, EUS[n])
R.oeu = lambda n: M('%d.' % n, ORD[n])
R.llano = lambda n: '§'
fuente = (AQUI.parent/'megafonia/voces.py').read_text()
trozo = fuente[fuente.index("UN='cero"):fuente.index("if MUESTRA:")].replace("d=json.load(open(NOMBRES));fin=[n for n,_ in d['fin']];todas=d['todas']", '')
def textos(l):
    e = dict(LANG=l, fin=['§'], todas=['§'], re=re, textos=R.textos, clave=lambda s: '', dicho=lambda n: '§')
    # Las cifras de los guiones español e inglés también llevan marca.
    t = trozo.replace('\ndef letra(l)', '\n_nes=nes\ndef nes(n,f=False): return M(n,_nes(n,f))\ndef letra(l)').replace('\nd=json', '\nd=json')
    t = re.sub(r"(def nen\(n\): return )(.*)", r"_nen=lambda n: \2\ndef nen(n): return M(n,_nen(n))", t).replace("' '+EU[n%10]", "' '+EU[n%10]")
    e['M'] = M; exec(t, e); return e['c']
PROD = dict(ave='AVE', avlo='Avmi', avant='Avant', alvia='Alvia', intercity='Intercity', euromed='Euromed', ouigo='OuiOui', iryo='YaIré')
def limpia(l, k, t):
    if isinstance(t, tuple):
        if k in ('d:', 'o:'): return t[0]+' §,'
        t = ' '.join(['the', {'avlo': 'avmi', 'ouigo': 'wi wi', 'iryo': 'ya ire'}.get(k[2:], k[2:]), 'train'])
    fam, q = k.split(':', 1)
    if fam == 'p' and q in PROD:
        o = {'ouigo': 'ui ui', 'iryo': 'ya ire', 'avlo': 'avmi', 'intercity': 'intersiti'}.get(q, q)
        if l == 'en': return 'The '+M(PROD[q], o.replace('ui ui', 'wi wi'))+' train'
        return M(PROD[q], o)+' trena,' if l == 'eu' else 'Tren '+M(PROD[q], o)+','
    if fam == 'l':
        # Las letras de la línea y su número se leen como en el cartel: «C4a».
        return re.sub(r'\b((?:ce|ze|te|erra|erre)(?: (?:ge|te|ela|ele))?) (?:⟦\d+\|([^⟧]+)⟧|(un?)\b)((?: (?:a|be|b))?)(?=,| linea)', lambda m: M(q, (m[1]+' '+(m[2] or m[3])+m[4]).replace('_', ' ')), t).replace('Retardíes', 'Retardies')
    if k == 'm:1' and l == 'es': return 'y '+M(1, 'un')+' minuto,'
    if fam in 'vV' and q == '1' and l in ('ca', 'va'): return re.sub(r'\bu([.,])$', lambda m: M(1, 'u')+m[1], t)
    if l == 'en' and fam == 'h': return re.sub(r' (⟦.*⟧|zero hours)$', lambda m: ' '+M('%02d' % int(q), m[1].split('|')[-1].strip('⟧').replace('_', ' ')), t)
    if l == 'en' and fam == 'm': return M(':%02d' % int(q), re.sub(r'[⟦⟧,]|\d+\|', '', t).replace('_', ' '))+','
    return t
def fichas(t):
    """[visible, [oídas]] por palabra; «§» es el nombre de la estación."""
    r = []
    for x in t.split():
        v = re.sub(r'⟦([^|]+)\|[^⟧]+⟧', r'\1', x); o = re.sub(r'⟦[^|]+\|([^⟧]+)⟧', r'\1', x).replace('_', ' ')
        r.append([v, [w for w in re.findall(r"[a-záéíóúàèìòùïüñç·'-]+", o.lower().replace('-', ' '))]])
    return r
ascii_ = lambda s: re.sub("[^a-z']", '', unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode())

# ---- Audio y alineación ----
class Mms:
    def __init__(s, base, hilos):
        s.vocab = json.loads((base/'vocab.json').read_text()); o = rt.SessionOptions(); o.intra_op_num_threads = hilos
        o.add_session_config_entry('session.intra_op.allow_spinning', '0')
        s.net = rt.InferenceSession(str(base/'model_int8.onnx'), sess_options=o, providers=['CPUExecutionProvider'])
def red(r, y):
    y = (y-y.mean())/np.sqrt(y.var()+1e-7); y = np.pad(y, (1600, 1600))
    return log_softmax(r.net.run(None, {r.net.get_inputs()[0].name: y[None].astype(np.float32)})[0][0], axis=-1)
def onda(l, idx, k):
    i = idx[k]
    with open(MEGA/f'voz-{l}.bin', 'rb') as f: f.seek(i[0]); m = f.read(i[1])
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-f', 'mp3', '-i', '-', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-'], input=m, capture_output=True, check=True).stdout, np.float32)
    w = np.where(np.abs(x) >= .006)[0]; return x[max(0, w[0]-220):min(len(x), w[-1]+660)]   # mismo recorte que index.js
def mide(r, l, idx, k, fs):
    y = onda(l, idx, k); c = a.cache/f'{l}-{"es" if r is ES else "mms"}-{re.sub("[^a-zA-Z0-9]", "_", k)}-{idx[k][0]}.npy'
    if c.exists(): logp = np.load(c)
    else: logp = red(r, soxr.resample(y, SR, 16000)); np.save(c, logp.astype(np.float32))
    es = r is ES; w = [(i, (re.sub('[^a-záéíóúñü]', '', re.sub('[àèìòù]', lambda m: 'áéíóú'['àèìòù'.index(m[0])], o)) if es else ascii_(o))) for i, f in enumerate(fs) for o in f[1]]; w = [x for x in w if x[1]]
    cad = ('|' if es else '').join(x[1] for x in w); ids = [r.vocab[ch] for ch in cad]; m = viterbi(logp, ids); s = [None]*len(fs); j = 0
    for i, o in w:
        q = m[j:j+len(o)]; j += len(o)+(1 if es else 0)
        v = [q[0][0]-.1, q[-1][0]-.1, float(np.mean([z[1] for z in q]))]; s[i] = v if s[i] is None else [s[i][0], v[1], min(s[i][2], v[2])]
    return s, len(y)/SR
ES = None
if __name__ == '__main__':
    nombres = json.loads(a.nombres.read_text()); _l = __import__('importlib').util
    spec = _l.spec_from_file_location('reg2', AQUI.parent/'megafonia/regionales.py'); R2 = _l.module_from_spec(spec); spec.loader.exec_module(R2)
    nom = {R2.clave(n): R2.llano(n) for n in nombres['todas']+[x[0] for x in nombres['fin']]}
    if not a.seco: ES = Reconocedor(a.es, a.hilos); MMS = Mms(a.mms, a.hilos)
    sale = {'nombres': nom}; informe = {}
    for l in ('es', 'en', 'ca', 'va', 'gl', 'eu'):
        idx = json.loads((MEGA/f'voz-{l}.json').read_text()); T = {k: limpia(l, k, t) for k, t in textos(l).items()}; r = ES if l == 'es' else None if a.seco else MMS
        q = {}; falta = [k for k in idx if k not in T and k[:2] not in ('d:', 'o:')]; sobra = [k for k in idx if k[:2] in ('d:', 'o:') and k[2:] not in nom]
        if falta or sobra: print(l, 'sin texto:', falta[:9], sobra[:9])
        fam = {}
        for k in idx:
            f = k.split(':')[0]
            if f in 'pf': fam[k] = [k]
            else:
                t = T[k] if f not in 'do' else T[f+':']; pl = re.sub(r'⟦[^⟧]+⟧', '{}', t).replace('§', '{}')
                if f == 'l': pl += '#'+str(k[2] == 'C')
                fam.setdefault((f, pl), []).append(k)
        if a.seco:
            print(l, [(x if isinstance(x, str) else ':'.join(x)+' ×%d' % len(ks), ' '.join(v for v, _ in fichas(T.get(ks[0], T.get(ks[0][:2])))), fichas(T.get(ks[0], T.get(ks[0][:2])))[-2:]) for x, ks in fam.items()]); continue
        for x, ks in fam.items():
            n = 1 if isinstance(x, str) else min(len(ks), 6); mues = [ks[i*(len(ks)-1)//max(1, n-1)] for i in range(n)]; A = []
            for k in mues:
                f = k[:2] if k[0] in 'do' else k
                fs = fichas(T[f]); corte = next((i for i, z in enumerate(fs) if '§' in z[0]), None)
                if corte is not None: fs = fs[:corte]+[[w, [R2.clave(w).replace(' ', '')] if R2.clave(w) else []] for w in nom[k[2:]].split()]+fs[corte+1:]
                s, d = mide(r, l, idx, k, fs); A.append((k, fs, s, d, corte))
            if isinstance(x, str):
                k, fs, s, d, _ = A[0]; q[k] = [' '.join(z[0] for z in fs), [round(100*max(0, z[0])) for z in s]]; conf = [z[2] for z in s]; disp = 0
            else:
                fs0 = fichas(T[ks[0][:2] if x[0] in 'do' else ks[0]]); hueco = next(i for i, z in enumerate(fs0) if '{' in re.sub(r'⟦[^⟧]+⟧', '{', T[ks[0][:2] if x[0] in 'do' else ks[0]].split()[i]) or '§' in z[0]); cola = len(fs0)-hueco-1
                pre = np.array([[z[0] for z in s[:hueco+1]] for _, _, s, _, _ in A]); post = np.array([[d-z[0] for z in s[len(s)-cola:]] for _, _, s, d, _ in A]) if cola else np.zeros((len(A), 0))
                g = lambda m: [round(100*max(0, v)) for v in np.median(m, 0)]
                disp = float(max([np.abs(pre-np.median(pre, 0)).max()]+([np.abs(post-np.median(post, 0)).max()] if cola else []))); conf = [z[2] for _, _, s, _, _ in A for z in s]
                t = x[1].split('#')[0]; clave = x[0]
                if len([1 for y in fam if y[0] == x[0]]) > 1: clave = ks[0] if len(ks) == 1 else 'l'+ks[0][2] if x[0] == 'l' else x[0]
                q[clave] = [t, g(pre), g(post)]
            informe[l, x if isinstance(x, str) else ':'.join(x)] = (round(disp, 3), round(min(conf), 2))
        sale[l] = q; print(l, len(q), 'dispersión máx', max((v[0], k) for k, v in informe.items() if k[0] == l), 'confianza mín', sorted((v[1], k[1]) for k, v in informe.items() if k[0] == l)[:5], flush=True)
    if not a.seco: a.salida.write_text(json.dumps(sale, ensure_ascii=False, separators=(',', ':'))); print('hecho', a.salida.stat().st_size)
