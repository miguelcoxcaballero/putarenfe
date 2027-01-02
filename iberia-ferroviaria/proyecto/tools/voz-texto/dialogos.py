"""Hora de cada palabra en los diálogos de los personajes. Solo lee los audios, nunca los toca.

  python dialogos.py --modelo ASR --cache TRABAJO [--salida ../../dist/red/voz-tiempos.json]

Usa el alineador CTC de ../entonacion (mismo modelo y vocabulario) sobre las tomas publicadas.
El resultado es {id: [comienzo de cada palabra…, final]} en centésimas de segundo, en incrementos.
Las palabras son las del texto partido por espacios normales (no los duros), como las pinta voz-texto.js.
"""
import argparse, json, subprocess, sys
from pathlib import Path
import numpy as np
AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent/'entonacion'))
from alinear import Reconocedor, viterbi
from catalogo import expandir
import re
DIST = AQUI.parents[1]/'dist'; WEB = AQUI.parents[2]
LETRAS = re.compile('[a-záéíóúñüö]+')


def voces():
    js = "import('"+str(DIST/'red/reparto.js')+"').then(m=>console.log(JSON.stringify(m.VOICES)))"
    return json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True).stdout)


def alinea(r, logp, fichas):
    """fichas: por cada palabra visible, las que se oyen. Devuelve [comienzo, final, confianza] de cada una."""
    dichas = [(i, w) for i, f in enumerate(fichas) for w in f]
    marcas = viterbi(logp, [r.vocab[c] for c in '|'.join(w for _, w in dichas)])
    sale = [None]*len(fichas); p = 0
    for i, w in dichas:
        m = marcas[p:p+len(w)]; p += len(w)+1
        a, b, c = m[0][0], m[-1][0], sum(x[1] for x in m)/len(m)
        sale[i] = [a, b, c] if sale[i] is None else [sale[i][0], b, min(sale[i][2], c)]
    for i, s in enumerate(sale):
        if s is None: sale[i] = [sale[i-1][1]]*2+[1.] if i else [0., 0., 1.]
    return sale


if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('--modelo', type=Path, required=True); p.add_argument('--cache', type=Path, required=True)
    p.add_argument('--salida', type=Path, default=DIST/'red/voz-tiempos.json'); p.add_argument('--adelanto', type=float, default=.06); p.add_argument('--hilos', type=int, default=2)
    a = p.parse_args(); a.cache.mkdir(parents=True, exist_ok=True); r = Reconocedor(a.modelo, a.hilos); todo = {}; detalle = {}
    for n, q in enumerate(voces()):
        c = a.cache/(Path(q['url']).stem+'.npy')
        if c.exists(): logp = np.load(c)
        else: logp = r.inferir(WEB/q['url']); np.save(c, logp.astype(np.float32))
        fichas = [LETRAS.findall(expandir(re.sub(r'(?<=\d)[\u00a0\u202f.](?=\d{3})', '', t))) for t in re.split('[ \n\r\t]+', q['text'].strip())]
        s = alinea(r, logp, fichas); detalle[q['id']] = s
        t = [max(0, x[0]-a.adelanto) for x in s]+[min(q['duration'], s[-1][1]+.18)]
        k = [round(x*100) for x in np.maximum.accumulate(t)]
        todo[q['id']] = [k[0]]+[y-x for x, y in zip(k, k[1:])]
        if n % 20 == 0: print(n, q['id'], round(min(x[2] for x in s), 2), flush=True)
    a.salida.write_text(json.dumps(todo, separators=(',', ':'))); (a.cache/'detalle.json').write_text(json.dumps(detalle))
    print('hecho', len(todo), a.salida.stat().st_size)
