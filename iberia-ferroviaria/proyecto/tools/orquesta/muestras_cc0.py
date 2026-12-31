"""Descarga opcional del instrumental del álbum. Solo notas aisladas de dos bibliotecas CC0.

Ejecutar en el taller, nunca en el navegador. ORQ_MUESTRAS selecciona el directorio
externo a Git. Se fijan versiones y se valida cada grabación contra el árbol publicado.
"""
from concurrent.futures import ThreadPoolExecutor
from collections import defaultdict
from pathlib import Path
import hashlib, json, os, re, sys, time
from http.client import HTTPException
from urllib.parse import quote
from urllib.request import urlopen
import biblioteca

FUENTES = [
    ('vsco', biblioteca.VS, 'VSCO-2-CE', '52ceb8232052f43e60090dbdccc6eff7d0252ac2'),
    ('vcsl', biblioteca.VC, 'VCSL', '7f9e4b50cf48d03092cbcb8091c77bc67cd81409')
]


def notas():
    for lib, directorio, repo, revision in FUENTES:
        raiz = Path(biblioteca.MUESTRAS) / directorio
        raiz.mkdir(parents=True, exist_ok=True)
        arbol = raiz / '.indice.json'
        if not arbol.exists():
            with urlopen(f'https://api.github.com/repos/sgossner/{repo}/git/trees/{revision}?recursive=1', timeout=60) as f:
                arbol.write_bytes(f.read())
        tabla = json.loads(arbol.read_bytes())
        if tabla['sha'] != revision or tabla.get('truncated'):
            raise RuntimeError('El árbol de muestras ha cambiado o está incompleto.')
        patrones = defaultdict(list)
        for fuente in biblioteca.CATALOGO:
            if fuente['lib'] == lib:
                patrones[fuente['carpeta']].append(re.compile(fuente['patron']))
        for fila in tabla['tree']:
            ruta = Path(fila['path'])
            if ruta.is_absolute() or '..' in ruta.parts: continue
            if ruta.suffix.lower() != '.wav' or not any(p.fullmatch(ruta.name) for p in patrones[directorio + str(ruta.parent)]):
                continue
            yield raiz / ruta, fila['sha'], repo, revision, quote(str(ruta))


def obtener(datos):
    destino, sha, repo, revision, fichero = datos
    def verificar(b):
        return hashlib.sha1(f'blob {len(b)}\0'.encode() + b).hexdigest() == sha
    if destino.is_file() and verificar(destino.read_bytes()): return True
    destino.parent.mkdir(parents=True, exist_ok=True)
    for intento, ref in enumerate(('master', revision, revision)):
        try:
            with urlopen(f'https://raw.githubusercontent.com/sgossner/{repo}/{ref}/{fichero}', timeout=45) as f:
                contenido = f.read()
            if verificar(contenido) and contenido[:4] == b'RIFF':
                destino.write_bytes(contenido)
                return True
            error = 'muestra no válida'
        except (OSError, HTTPException) as e:
            error = str(e)
        if intento < 2: time.sleep(1 + intento)
    print('Falta', destino.name, error, flush=True)
    return False


if __name__ == '__main__':
    lista = list(notas())
    print(len(lista), 'grabaciones individuales', flush=True)
    bien = 0
    with ThreadPoolExecutor(int(os.environ.get('ORQ_CONEXIONES', '5'))) as pool:
        for i, ok in enumerate(pool.map(obtener, lista), 1):
            bien += ok
            if i % 100 == 0: print('Verificadas', bien, 'de', i, flush=True)
    print('Total', bien, 'de', len(lista), flush=True)
    sys.exit(int(bien != len(lista)))
