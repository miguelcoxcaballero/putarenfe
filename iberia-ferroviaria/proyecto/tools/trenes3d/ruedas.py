"""Rehace solo los ejes montados sin hornear de nuevo los coches.

    python ruedas.py todos --carpeta /tmp/ruedas

El destino siempre es un directorio de trabajo. Los demás grupos de cada malla
conservan sus bytes: se comprueba antes de escribir.
"""
from pathlib import Path
import argparse
import contextlib
import io
import json
import shutil
import exportar
from fabricar import actualizar, serie, validar
from retapizar import empaquetar, leer_grupos
from taller import Tren


def ejes(id_, nivel, rayos):
    """Ejes de la serie, podados y con la sombra repartida en toda la vuelta."""
    t, generar, _, _ = serie(id_)
    t.nivel, t.vehiculos, t.piezas = nivel, {}, {}
    with contextlib.redirect_stdout(io.StringIO()):
        generar(t, nivel)
    solo = {i['pieza'] for v in t.vehiculos.values() for i in v.instancias if 'radio' in i}
    V = {k: dict(malla=v.malla, instancias=v.instancias, largo=v.largo, cabina=v.cabina) for k, v in t.vehiculos.items()}
    exportar.podar(V, t.piezas, avisa=None, solo=solo)
    exportar.hornear(V, t.piezas, rayos, solo=solo)
    return {n: exportar.agrupar(t.piezas[n], t.atlas, nivel) for n in sorted(solo)}


def rehacer(origen, destino, id_, rayos=64):
    base, carpeta = origen / id_, destino / id_
    ficha = json.loads((base / 'ficha.json').read_text(encoding='utf8'))
    shutil.copytree(base, carpeta, dirs_exist_ok=True)
    for nivel in ('cerca', 'medio'):
        cab, grupos = leer_grupos((base / (nivel + '.malla')).read_bytes())
        antes = {k: sum(g['nt'] for g in cab['mallas'][k]) for k in cab['mallas']}
        nuevas = {k: v for k, v in ejes(id_, nivel, rayos if nivel == 'cerca' else 40).items() if v}
        assert set(nuevas) <= set(grupos), (id_, nivel, set(nuevas) - set(grupos))
        actual = dict(grupos)
        for n, g in nuevas.items():
            c, b = leer_grupos(exportar.codificar({n: g}, {}))
            cab['mallas'][n], actual[n] = c['mallas'][n], b[n]
        datos = empaquetar(cab, actual)
        c, b = leer_grupos(datos)
        assert c == cab and all(v == b[k] for k, v in grupos.items() if k not in nuevas)
        (carpeta / (nivel + '.malla')).write_bytes(datos)
        nt = {k: sum(g['nt'] for g in c['mallas'][k]) for k in c['mallas']}
        for v in ficha['vehiculos']:
            v['triangulos'][nivel] = nt[v['id']] + sum(nt[p] for i in c['vehiculos'][v['id']]['instancias'] for p in exportar.piezas_de(i))
        print(id_, nivel, {n: (antes[n], nt[n]) for n in nuevas}, '%.0f kB' % (len(datos) / 1024), flush=True)
    actualizar(carpeta / 'ficha.json', ficha)
    validar(ficha, carpeta)


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('series', nargs='+')
    p.add_argument('--origen', type=Path, default=Path(exportar.SALIDA))
    p.add_argument('--carpeta', type=Path, required=True)
    o = p.parse_args()
    assert o.carpeta.resolve() != Path(exportar.SALIDA).resolve()
    todas = json.loads((o.origen / 'indice.json').read_text(encoding='utf8'))
    for id_ in (todas if 'todos' in o.series else o.series):
        rehacer(o.origen, o.carpeta, id_)
    Tren.indice(str(o.carpeta))
