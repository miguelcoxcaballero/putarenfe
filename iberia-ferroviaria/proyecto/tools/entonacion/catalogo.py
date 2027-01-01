"""Entradas del reparto original. Ningún audio se obtiene de internet."""
from __future__ import annotations

import hashlib
import json
from pathlib import Path
import re
import unicodedata

DIR = Path(__file__).resolve().parent
RAIZ = DIR.parents[2]
WEB = RAIZ/'web-source'
DATOS = RAIZ/'proyecto/dist/assets'


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def leer(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def escribir(path, value):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    temporal = path.with_suffix(path.suffix+'.tmp')
    temporal.write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':'), allow_nan=False)+'\n', encoding='utf-8')
    temporal.replace(path)


def tomas(comprobar=False, directorio=None):
    original = leer(WEB/'manifest-source.json')
    filas = []
    for entrada in leer(WEB/'canonical-catalogue.json'):
        k = entrada['id']
        r = original['takes'][k]
        assert r['text'] == entrada['text'] and r['person'] == entrada['person']
        path = (Path(directorio) if directorio else RAIZ/'assets/voces') / (k+'-'+r['sha256'][:12]+'.mp3')
        filas.append((k, 'dialogo', r, path))
    assert len(filas) == 412 and len(original['takes']) == 412
    for sub, prefix in [('narracion', ''), ('rescate-voces', 'rescate-')]:
        for r in leer(DATOS/sub/'manifest.json')['takes']:
            filas.append((prefix+r['id'], sub, r, DATOS/sub/r['file']))
    assert len(filas) == len({k for k,*_ in filas})
    for i,(ident,serie,r,path) in enumerate(filas):
        if comprobar:
            assert sha(path) == r['sha256'], f'La toma ha cambiado: {ident}'
        yield {'id':ident, 'n':i+1, 'serie':serie, 'person':r['person'], 'mood':r['mood'],
               'text':r['text'], 'source':r['sha256'], 'duration':r['duration'], 'file':path}


NUMEROS = {'2022':'dos mil veintidós', '730':'setecientos treinta', '130':'ciento treinta',
           '18000':'dieciocho mil', '9000':'nueve mil', '4':'cuatro', '100':'cien',
           '0,3':'cero coma tres', '25':'veinticinco', '300':'trescientos', '106':'ciento seis',
           '30':'treinta'}


def expandir(texto):
    t = unicodedata.normalize('NFC', texto.lower()).replace('è', 'e')
    t = t.replace('%', ' por ciento').replace('→', ' a ').replace('—', ', ')
    return re.sub(r'\d+(?:,\d+)?', lambda m: NUMEROS[m[0]], t)


def palabras(texto):
    """Forma oída con signos conservados entre palabras para dirigir la lectura."""
    t = expandir(texto)
    matches = list(re.finditer('[a-záéíóúñüö]+', t))
    return [(word[0], t[word.end():matches[i+1].start() if i+1<len(matches) else len(t)].strip())
            for i,word in enumerate(matches)]
