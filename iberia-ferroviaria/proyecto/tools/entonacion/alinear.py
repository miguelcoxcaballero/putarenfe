"""Alinea los caracteres del texto leído con cada MP3. CPU, caché temporal externa.

El modelo CTC hace reconocimiento, nunca crea ni sustituye una voz.
"""
import argparse
import collections
from itertools import groupby
from pathlib import Path
import time

import numpy as np
import onnxruntime as rt
from scipy.special import log_softmax
import soundfile as sf
import soxr

from catalogo import leer, escribir, sha, tomas, palabras

PESOS = '1eb8a34dd7373b48b57c924db5c5a54c3bbf58f5cc8e9cf2631820e01e393244'
VOCAB = 'f73651195659898d08dbeda085d13b249701b83a6731a96213597457cf6cf53f'


class Reconocedor:
    def __init__(self, base, hilos):
        ruta = base/'model_int8.onnx'
        assert sha(ruta) == PESOS, ruta
        assert sha(base/'vocab.json') == VOCAB
        self.vocab = leer(base/'vocab.json')
        assert len(self.vocab)==41 and self.vocab['<pad>']==0
        self.letras = {v:k for k,v in self.vocab.items()}
        opt = rt.SessionOptions()
        opt.intra_op_num_threads = hilos
        opt.inter_op_num_threads = 1
        opt.add_session_config_entry('session.intra_op.allow_spinning', '0')
        opt.add_session_config_entry('session.inter_op.allow_spinning', '0')
        self.net = rt.InferenceSession(str(ruta), sess_options=opt, providers=['CPUExecutionProvider'])

    def inferir(self, fichero):
        y, sr = sf.read(fichero, dtype='float32')
        assert y.ndim == 1
        y = soxr.resample(y, sr, 16000, quality='HQ')
        y = (y-y.mean()) / np.sqrt(y.var()+1e-7)
        logits = self.net.run(None, {'input_values':y[None,:]})[0][0]
        return log_softmax(logits, axis=-1)

    def decodificar(self, logp):
        return ''.join(self.letras[k] for k,_ in groupby(logp.argmax(axis=1)) if k).replace('|', ' ').strip()


def viterbi(logp, ids):
    """CTC con repeticiones, silencios inicial y final y ventana acústica de 25 ms."""
    vacio = 0
    blancos = np.zeros(2*len(ids)+1, np.int32)
    blancos[1::2] = ids
    saltos = (blancos[2:]!=vacio)&(blancos[2:]!=blancos[:-2])
    estados = len(blancos)
    n = len(logp)
    score = np.full(estados, -np.inf)
    score[0] = 0.
    enlace = np.zeros((n, estados), np.uint8)
    for i, frame in enumerate(logp):
        # Un coste muy alto por una palabra mal pronunciada no debe arrastrar
        # al resto de la frase hasta una palabra lejana de sonido parecido.
        mas = np.maximum(frame[blancos], -14.)
        tmp = score.copy()
        pref = score[:-1] > tmp[1:]
        tmp[1:][pref] = score[:-1][pref]
        enlace[i,1:][pref] = 1
        salto = saltos & (score[:-2] > tmp[2:])
        tmp[2:][salto] = score[:-2][salto]
        enlace[i,2:][salto] = 2
        score = tmp + mas
    pos = estados - 2 + score[-2:].argmax()
    if not np.isfinite(score[pos]):
        raise ValueError(f'No caben {len(ids)} fonogramas en {n} cuadros')
    spans = [[] for _ in ids]
    for i in range(n-1,-1,-1):
        if pos%2:
            spans[pos//2].append(i)
        pos -= enlace[i,pos]
    assert pos==0 and all(spans)
    return [[round(.0125+.02*(f[0]+f[-1])*.5,4),round(float(np.exp(logp[f,k].max())),4)]
            for f,k in zip(spans,ids)]


def alinear(row,r,logp):
    tokens = palabras(row['text'])
    letras = '|'.join(t[0] for t in tokens)
    marcas = viterbi(logp, [r.vocab[c] for c in letras])
    words = []
    pos = 0
    for word, after in tokens:
        data = marcas[pos:pos+len(word)]
        words.append([word,after,[m[0] for m in data],round(sum(m[1] for m in data)/len(data),3)])
        pos += len(word)+1
    return {'id':row['id'], 'source':row['source'], 'words':words, 'hyp':r.decodificar(logp)}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--modelo', type=Path, required=True)
    p.add_argument('--cache', type=Path, required=True)
    p.add_argument('--originales', type=Path)
    p.add_argument('--hilos', type=int, default=1)
    p.add_argument('--inicio', type=int, default=1)
    p.add_argument('--fin', type=int, default=9999)
    p.add_argument('--seleccion', nargs='*')
    p.add_argument('--comprobar-ediciones', type=Path)
    p.add_argument('--seguir', action='store_true')
    a = p.parse_args()
    inicio = time.monotonic()
    rows = list(tomas(True,a.originales))
    r = Reconocedor(a.modelo,a.hilos)
    a.cache.mkdir(parents=True,exist_ok=True)
    cambios = {x['id']:x for x in leer(a.comprobar_ediciones)['takes']} if a.comprobar_ediciones else {}
    for row in rows:
        k = row['id']
        if not (a.inicio<=row['n']<=a.fin) or a.seleccion and k not in a.seleccion:
            continue
        if a.comprobar_ediciones:
            while a.seguir and k not in cambios:
                time.sleep(20)
                cambios = {x['id']:x for x in leer(a.comprobar_ediciones)['takes']}
            salida = cambios[k]
            row = {**row,'file':a.comprobar_ediciones.parent/salida['file'],'source':salida['sha256']}
        cache = a.cache / (k+'-'+row['source'][:12]+'.npy')
        if cache.exists():
            logp = np.load(cache,allow_pickle=False)
        else:
            logp = r.inferir(row['file'])
            tmp = cache.with_suffix('.tmp.npy')
            np.save(tmp,logp)
            tmp.replace(cache)
        q = alinear(row,r,logp)
        escribir(a.cache/(k+'.json'),q)
        print('%3d %18s %3d palabras %5.2f s %7.1f s'%(row['n'],k,len(q['words']),row['duration'],time.monotonic()-inicio),flush=True)


if __name__=='__main__':
    main()
