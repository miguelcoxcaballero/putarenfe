#!/usr/bin/env python3
"""Exporta mallas y libreas de una serie en una única operación.

    python fabricar.py s103 --carpeta /tmp/taller
    python fabricar.py s103 --carpeta /tmp/taller --solo-libreas
    python fabricar.py s103 --carpeta /tmp/taller --instalar
    python fabricar.py todos --carpeta /tmp/taller

Se escribe primero en el directorio de trabajo. --instalar valida que la
edición esté completa y copia solo sus productos finales al directorio web.
"""
import argparse
import gzip
import importlib
import json
import os
from pathlib import Path
import tempfile
import struct
import shutil

from PIL import Image

from taller import Tren, NIVELES
from exportar import SALIDA
from libreas import guardar


def actualizar(ruta, datos):
    temp = ruta.with_name('.%s.%d' % (ruta.name, os.getpid()))
    temp.write_text(json.dumps(datos, ensure_ascii=False, indent=1) + '\n', encoding='utf8')
    temp.replace(ruta)


def construir(t, generar, ediciones, directorio, ajustes=None, resolver=False,
              solo_libreas=False, calidad=90, rayos=64, suciedad=.30):
    """Genera en un directorio de trabajo sin exponer ficheros incompletos."""
    base = directorio / t.id
    ficha = base / 'ficha.json'
    if not resolver:
        if not solo_libreas:
            t.construir(generar, carpeta=str(directorio), rayos=rayos)
        f = json.loads(ficha.read_text(encoding='utf8'))
        assert f['id'] == t.id and tuple(f['niveles']) == NIVELES
        f['libreas'] = list(ediciones)
        for nombre in ediciones:
            salida = base / 'libreas' / (nombre + '.webp')
            familia, epoca = nombre.rsplit('-', 1)
            ajuste = ajustes(familia, epoca) if callable(ajustes) else ajustes
            guardar(str(ficha), familia, epoca, str(salida), calidad=calidad, ajustes=ajuste, suciedad=suciedad)
            print('  %s %s %.1f kB' % (t.id, nombre, salida.stat().st_size/1024))
        actualizar(ficha, f)
        Tren.indice(str(directorio))
    else:
        f = json.loads(ficha.read_text(encoding='utf8'))
    validar(f, base)
    return f


def validar(f, base):
    assert f['id'] == base.name, f['id']
    al = {v['id']:v for v in f['vehiculos']}
    assert all(c['vehiculo'] in al for c in f['formacion'])
    assert tuple(f['niveles']) == NIVELES
    for nivel in f['niveles']:
        datos = gzip.decompress((base / (nivel + '.malla')).read_bytes())
        magia, version, n = struct.unpack('<4sII', datos[:12])
        assert magia == b'TF3D' and version == 1
        cab = json.loads(datos[12:12+n])
        assert set(cab['vehiculos']) == set(al) and cab['nivel'] == nivel
        for id_v, v in cab['vehiculos'].items():
            assert cab['mallas'][id_v]
            for i in v['instancias']:
                for p in (i['partes'] if 'partes' in i else ['']):
                    clave = i['pieza'] + ('-' + p if p else '')
                    assert clave in cab['mallas'], clave
                if 'movil' in i:
                    assert 0 <= i['movil'] < len(v['moviles'])
    assert f['libreas']
    for nombre in f['libreas']:
        with Image.open(base / 'libreas' / (nombre + '.webp')) as im:
            assert list(im.size) == f['lamina']
            im.verify()


def instalar(f, directorio, salida=Path(SALIDA)):
    """Actualiza el índice solo después de comprobar y copiar todos los recursos."""
    id_ = f['id']
    base = directorio / id_
    archivos = [nivel + '.malla' for nivel in f['niveles']]
    archivos += ['libreas/' + l + '.webp' for l in f['libreas']]
    archivos += ['ficha.json']
    for nombre in archivos:
        dest = salida / id_ / nombre
        dest.parent.mkdir(parents=True, exist_ok=True)
        tmp = dest.with_name('.%s.%s' % (dest.name, os.getpid()))
        shutil.copyfile(base / nombre, tmp)
        tmp.replace(dest)
    Tren.indice(str(salida))
    print('%s instalado (%d kB)' % (id_, sum((base / a).stat().st_size for a in archivos) // 1024))


def serie(id_):
    if id_ == 's103':
        mod = importlib.import_module('series.' + id_)
        return mod.TREN, mod.construir, mod.LIBREAS, mod.ajustes
    from series.flotas import serie as otra
    return otra(id_)


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('modelos', nargs='+')
    p.add_argument('--carpeta', type=Path, default=Path(tempfile.gettempdir()) / 'tenfe-trenes')
    p.add_argument('--rayos', type=int, default=64)
    p.add_argument('--calidad', type=int, default=90)
    p.add_argument('--suciedad', type=float, default=.30)
    p.add_argument('--solo-libreas', action='store_true')
    p.add_argument('--instalar', action='store_true', help='valida y copia un lote ya generado')
    args = p.parse_args()
    modelos=args.modelos
    if 'todos' in modelos:
        if len(modelos)>1:
            p.error('Usa todos por sí solo o enumera las series')
        # Para instalar un lote parcial (p. ej. retapizar), se usa el
        # inventario de ese lote. Al fabricar se usa el catálogo del juego.
        raiz=args.carpeta if args.instalar else Path(SALIDA)
        indice=raiz/'indice.json'
        if not indice.is_file():
            p.error(f'No se encuentra el catálogo en {raiz}')
        modelos=sorted(json.loads(indice.read_text(encoding='utf8')))
        if not modelos:
            p.error(f'El catálogo de {raiz} está vacío')
    for nombre in modelos:
        t, formar, ediciones, ajustes = serie(nombre)
        f = construir(t, formar, ediciones, args.carpeta, ajustes, args.instalar,
                      args.solo_libreas, args.calidad, args.rayos, args.suciedad)
        if args.instalar:
            instalar(f, args.carpeta)
