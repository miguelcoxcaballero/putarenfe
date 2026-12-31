"""Inventario y cotejo de las formaciones 3D instaladas.

python medidas.py --escribir
python medidas.py --comprobar
"""
import argparse
import gzip
import json
from pathlib import Path
import struct

AQUI = Path(__file__).resolve().parent
MODELOS = AQUI.parent.parent / 'dist' / 'complementos' / 'trenes' / 'modelos'
SALIDA = AQUI / 'MEDIDAS.md'


def numero(x):
    return '—' if x is None else f'{x:.3f}'.rstrip('0').rstrip('.').replace('.', ',')


def cabecera(ruta):
    """Sólo hace falta el índice. La geometría se verifica en banco.mjs."""
    with gzip.open(ruta, 'rb') as f:
        marca, v, n = struct.unpack('<4sII', f.read(12))
        if marca != b'TF3D' or v != 1:
            raise ValueError(f'Formato no reconocido en {ruta}')
        return json.loads(f.read(n))


def revisar(ficha, nivel):
    serie = ficha['id']
    vehiculos = {v['id']: v for v in ficha['vehiculos']}
    if set(vehiculos) != set(nivel['vehiculos']):
        raise ValueError(f'{serie} tiene alguna caja sin geometría')
    if len(vehiculos) != len(ficha['vehiculos']):
        raise ValueError(f'{serie} tiene claves de caja duplicadas')
    salidas = []
    for nombre, variante in [(serie, {}), *sorted(ficha.get('variantes', {}).items())]:
        f = {**ficha, **variante}
        largo = plazas = ejes = 0
        for j, coche in enumerate(f['formacion']):
            vid = coche['vehiculo']
            v = vehiculos[vid]
            ultimo = j == len(f['formacion'])-1
            largo += v['largo'] + (0 if ultimo else coche.get('hueco', f['separacion']))
            for i in nivel['vehiculos'][vid]['instancias']:
                if i.get('union') and (ultimo or coche.get('acople') or coche.get('sinRodal')):
                    continue
                if i['pieza'].startswith('butaca-'):
                    plazas += 1
                if i.get('radio'):
                    ejes += 1
        if abs(largo-f['largo_total']) > .002:
            raise ValueError(f'{nombre} longitud calculada {largo}, declarada {f["largo_total"]}')
        if f.get('plazas') is not None and f['plazas'] != plazas:
            raise ValueError(f'{nombre} asientos contados {plazas}, declarados {f["plazas"]}')
        if f.get('ejes') is not None and f['ejes'] != ejes:
            raise ValueError(f'{nombre} ejes contados {ejes}, declarados {f["ejes"]}')
        for dato in f.get('exactitud', ()):
            if abs(dato['diferencia']) >= .006:
                raise ValueError(f'{nombre} diferencia excesiva en {dato["que"]}')
        capacidad = f'{f["teu"]} TEU' if f.get('mercancias') else f'{plazas}'
        salidas.append([f'`{nombre}`', f['nombre'], len(f['formacion']), numero(largo),
                        f['ancho_via'], ejes, capacidad, f.get('de_pie', '—'), len(f.get('exactitud', ()))])
    return salidas


def tabla(lineas, nombres, filas):
    def fila(datos):
        return '| ' + ' | '.join(str(d).replace('|', '·') for d in datos) + ' |'
    lineas.extend((fila(nombres), fila(['---']*len(nombres))))
    lineas.extend(fila(r) for r in filas)
    lineas.append('')


def vehiculo(v, m):
    radios = sorted({2*i['radio'] for i in m['instancias'] if i.get('radio')})
    ruedas = ' / '.join(numero(x) for x in radios) or '—'
    def puerta(q):
        lado = {'izquierdo':'i', 'derecho':'d'}.get(q['lados'], '')
        return f"{numero(q['z'])}{lado} × {numero(q['ancho'])}"
    puertas = ' · '.join(puerta(q) for q in v.get('puertas', ())) or '—'
    ejes = ' · '.join(numero(b['z']) + ' × ' + numero(b.get('empate'))
                      for b in v.get('bogies', ())) or '—'
    triple = ' × '.join(numero(v.get(k)) for k in ('largo', 'ancho', 'alto'))
    banda = v.get('ventanas', ())
    huecos = sum(1 if q.get('lados') != 'ambos' else 2 for q in banda)
    return [v['id'], triple, ruedas, ejes, puertas, huecos, numero(v.get('largo_cabina') or None)]


def inventario(raiz):
    globales, detalles, total = [], [], 0
    for ruta in sorted(raiz.glob('*/ficha.json')):
        f = json.loads(ruta.read_text(encoding='utf-8'))
        nivel = cabecera(ruta.parent / 'cerca.malla')
        globales += revisar(f, nivel)
        detalles += [f"### {f['nombre']}", '', f['notas'].strip(), '']
        tabla(detalles, ['Caja', 'L × A × H', 'Ø rueda', 'Bogie × empate', 'Puerta × ancho', 'Huecos', 'Morro'],
              [vehiculo(v, nivel['vehiculos'][v['id']]) for v in f['vehiculos']])
        if f.get('exactitud'):
            datos = []
            for t in f['exactitud']:
                fuente = t['fuente']
                if fuente.startswith('https://'):
                    fuente = f"[{fuente.split('/')[2]}]({fuente})"
                datos.append([t['que'], numero(t['real']), numero(t['modelo']), numero(t['diferencia']), fuente])
            tabla(detalles, ['Cota contrastada', 'Referencia', 'Modelo', 'Diferencia', 'Fuente'], datos)
        else:
            detalles += ['No hay cotas exteriores contrastadas para este modelo.', '']
        total += 1
    if not total:
        raise ValueError(f'Faltan fichas en {raiz}')
    contenido = [
        '# Medidas de las composiciones 3D', '',
        f'Se incluyen {total} modelos y {len(globales)-total} variantes de capacidad. '
        'La capacidad cuenta los asientos físicos. Las plazas de pie adicionales siguen '
        'la configuración de la partida en [Aforos](../../../docs/AFOROS-8.md). '
        'En mercancías se indican unidades '
        'equivalentes a un contenedor de veinte pies (TEU). El ancho de vía está en '
        'milímetros y las demás longitudes en metros.', '',
        'La columna de cotejos cuenta dimensiones con valor de referencia documentado. '
        'El resto de las medidas describe la geometría del juego y puede diferir del '
        'material real. Una diferencia de cero indica ajuste a la dimensión nominal, '
        'sin medir el error del perfil completo.', '',
    ]
    tabla(contenido, ['Clave', 'Modelo', 'Cajas', 'Longitud', 'Vía', 'Ejes', 'Capacidad', 'De pie', 'Cotejos'], globales)
    contenido += [
        '## Despiece y referencias', '',
        'Cada tipo de caja aparece una vez. Los ejes de bogies y de puertas se miden desde '
        'el testero local antes de girar el coche. Las puertas son simétricas excepto si '
        'se marca «i» o «d». Los huecos se cuentan por cada costado según la ficha. Una '
        'banda continua puede incluir varias ventanas separadas por montantes. El morro '
        'es la longitud de transición hasta la sección constante.', '',
        'Las fichas JSON conservan la lista completa de fuentes, el piso, el perfil, las '
        'aberturas y el orden de cada composición cuando esos datos están disponibles. '
        'Este documento se regenera con `python medidas.py --escribir`.', '',
    ]
    return '\n'.join(contenido+detalles).rstrip()+'\n'


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('--carpeta', type=Path, default=MODELOS)
    args.add_argument('--salida', type=Path, default=SALIDA)
    grupo = args.add_mutually_exclusive_group()
    grupo.add_argument('--escribir', action='store_true')
    grupo.add_argument('--comprobar', action='store_true')
    a = args.parse_args()
    contenido = inventario(a.carpeta)
    if a.comprobar:
        if not a.salida.exists() or a.salida.read_text(encoding='utf-8') != contenido:
            raise SystemExit('El inventario ha quedado desfasado')
        print('Inventario correcto')
    elif a.escribir:
        a.salida.write_text(contenido, encoding='utf-8')
    else:
        print(contenido, end='')
