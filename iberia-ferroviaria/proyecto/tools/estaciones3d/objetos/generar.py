"""Modelos compartidos por Blender y Three.js. Ejes del plano, metros, frente +Z.

    python generar.py --lamina             # atlas junto a las mallas
    python generar.py torno-paso --validar # también valida el binario que usa Blender
    python generar.py --solo-validar       # recorre todos los modelos publicados
"""
import argparse
import json
import os
from pathlib import Path
import tempfile
import time
import numpy as np
from _mob_lamina import TEXTURAS
from _mob_nucleo import Obra, ocluir, ensuciar, exportar, leer

RAIZ = Path(TEXTURAS).parent / 'modelos'
MODELOS = {}
FOLLETO = {}
LIBREAS = [dict(id='antes', hasta='2027-01-01'), dict(id='nueva', desde='2027-01-01')]
LAMINA = dict(tex=None, mapas='cno', color=[1, 1, 1], rug=[.4, .6], metal=0, relieve=1,
              macro=.02, sucio=0, pisado=.02, media=[.31, .315, .314])


def modelo(*nombres, lod=(14, 50), anima=None, variantes=None, suelo=True):
    """El punto de montaje es el centro a ras de suelo o el apoyo superior del soporte."""
    def registra(construir):
        for nombre in nombres:
            assert nombre not in MODELOS, nombre
            MODELOS[nombre] = (construir, lod, anima, variantes, suelo)
        return construir
    return registra


def guardar(archivo, datos):
    with tempfile.NamedTemporaryFile(dir=RAIZ, delete=False) as tmp:
        tmp.write(datos)
    os.chmod(tmp.name, 0o644)
    os.replace(tmp.name, archivo)


def salida(nombre, rayos):
    construir, lod, anima, variantes, suelo = MODELOS[nombre]
    ahora = time.monotonic()
    obras = []
    for detalle in range(3):
        o = Obra(nombre, detalle)
        construir(o)
        assert o.T and all(np.isfinite(t['P']).all() and np.isfinite(t['N']).all() for t in o.T), (nombre, detalle)
        ocluir(o, rayos=rayos, alcance=.75, suelo=suelo)
        ensuciar(o, altura=.12, fuerza=.42 if suelo else 0)
        obras.append(o)
    P = np.concatenate([t['P'] for t in obras[0].T])
    cabecera = dict(id=nombre, lod=lod, materiales=dict(lamina=LAMINA),
                    caja=np.concatenate([P.min(0), P.max(0)]).round(5).tolist())
    if anima:
        cabecera.update(anima=anima, piezas=obras[0].piezas)
    if variantes:
        cabecera['variantes'] = variantes
    with tempfile.TemporaryDirectory(dir=RAIZ) as d:
        tmp = Path(d) / 'modelo.bin'
        tam = exportar(tmp, obras, cabecera, None)
        tmp.replace(RAIZ / (nombre + '.bin'))
    print(f'{nombre:25} {tam/1024:8.1f} KiB   {time.monotonic()-ahora:5.1f} s   ' +
          ' · '.join(f'{o.triangulos:6d}' for o in obras))


def validar(nombre):
    cab, mallas = leer(RAIZ / (nombre + '.bin'))
    assert cab['id'] == nombre
    if nombre.startswith('taxi-'):
        x,y,z,X,Y,Z=cab['caja']
        assert -.01<y<.01 and 1.55<Y<1.78 and X-x<2.32 and Z-z<4.96, \
            (nombre,'puntos fuera del gálibo de la carrocería',cab['caja'])
    assert {m['lod'] for m, g in mallas} == {0, 1, 2}
    for m, g in mallas:
        assert all(np.isfinite(t).all() for t in g.values()), (nombre, 'valores no finitos')
        assert g['F'].max() < m['vertices'] == len(g['N']) == len(g['UV']) == len(g['C'])
        assert np.min(np.linalg.norm(g['N'], axis=1)) > .95, (nombre, 'normal')
        if m.get('textura'):
            assert (Path(TEXTURAS) / (m['textura'] + '.webp')).is_file()
            assert np.min(g['UV']) >= -.001 and np.max(g['UV']) <= 1.001, (nombre, 'coordenadas de textura')
        if m.get('variante'):
            assert any(q['id'] == m['variante'] for q in cab.get('variantes', []))
        if m.get('pieza'):
            assert cab.get('anima'), (nombre, 'falta la definición de movimiento')
        assert not m.get('pantalla') or m['material'] == 'pantalla'
    return sum(len(g['F']) for m, g in mallas)


def main():
    from _mob_lamina import pintar
    import letreros, mobiliario, accesos, vertical, exterior
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('modelos', nargs='*')
    cli.add_argument('--rayos', type=int, default=48)
    cli.add_argument('--lamina', action='store_true')
    cli.add_argument('--validar', action='store_true')
    cli.add_argument('--solo-validar', action='store_true')
    args = cli.parse_args()
    RAIZ.mkdir(exist_ok=True, parents=True)
    if args.lamina:
        if not args.modelos or any(not n.startswith('taxi-') for n in args.modelos):
            pintar('viajeros')
        if not args.modelos or any(n.startswith('taxi-') for n in args.modelos):
            pintar('taxi')
    lista = args.modelos or sorted(MODELOS)
    if not args.solo_validar:
        for nombre in lista:
            salida(nombre, args.rayos)
    publicados = sorted(p.stem for p in RAIZ.glob('*.bin'))
    if args.validar or args.solo_validar:
        total = sum(validar(n) for n in (args.modelos or publicados))
        print(f'{total:,} triángulos. Comprobados índices, variantes, animaciones, UV y normales')
    if not args.solo_validar:
        guardar(RAIZ / 'indice.json', (json.dumps(dict(objetos=publicados), ensure_ascii=False, indent=2) + '\n').encode())
    print(f'{len(publicados)} objetos · {sum(p.stat().st_size for p in RAIZ.glob("*.bin")) / 2**20:.2f} MiB')


if __name__ == '__main__':
    # Los decoradores importan el registro compartido al ejecutarlo como programa.
    import sys
    sys.modules['generar'] = sys.modules[__name__]
    main()
